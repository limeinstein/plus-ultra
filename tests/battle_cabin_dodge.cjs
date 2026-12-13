/* 기함의 선실 배치에서 함포 발사·착탄·해전 일지 복원까지 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files', '--no-sandbox',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 120000 });
    const rates = await page.evaluate(async () => {
      const s = G.Game.state = G.State.newGame({ name: '포격 회피 시험', nation: 'PT', job: 'explorer', age: 25,
        birth: { m: 1, d: 1 }, st: { str: 60, mar: 60, int: 60, cha: 60 }, sk: { nav: 3 }, lg: [], diff: 'normal' });
      s.settings.res = 0.35;
      s.settings.battleSpeed = 1;
      s.loc = { mode: 'sea', lon: -30, lat: 30, heading: 0 };
      s.fleet.ships = [G.R.newShip('galleon')]; s.fleet.crew = 100; s.mates = [];
      const cb = G.Cabins, rooms = cb.rooms();
      const people = G.MATES.filter(m => !m.pirateRecruit).slice(0, 7)
        .map(m => ({ id: m.id, sk: { nav: 3, ops: 0 }, loyal: 90, role: 'none' }));
      cb.remodel(1, 'rig');
      const empty = cb.cannonDodge();
      s.mates.push(people[0]); people[0].role = 'nav'; people[0].sk.nav = 0;
      const novice = cb.cannonDodge();
      people[0].sk.nav = 3;
      const helm = cb.cannonDodge();
      s.mates.push(people[1]); cb.place(people[1], 1);
      const both = cb.cannonDodge();
      for (let i = 2; i < people.length && i < rooms.length; i++) {
        cb.remodel(i, 'rig'); s.mates.push(people[i]); cb.place(people[i], i);
      }
      const cap = cb.cannonDodge();
      s.mates = people.slice(0, 2);
      await G.Game.ensureGeo();
      G.CabinView.open();
      return { empty, novice, helm, both, cap };
    });
    assert.deepEqual(rates, { empty: 0, novice: .02, helm: .08, both: .12, cap: .25 });
    assert.match(await page.locator('.cb-totals').innerText(), /함대 포격 회피\s*12%/);
    await page.locator('.win .foot button').filter({ hasText: '닫는다' }).click();
    const rows = await page.evaluate(() => {
      const B = G.Scenes.battle;
      G.Game.go('battle', { npc: { kind: 'navy', n: 1, ships: ['galleon'], gun: 'saker' } });
      B.noRender = true;
      function volley(roll, restore, alternate) {
        let st = B.runtime(), ship = st.myFlag, foe = st.enFlag;
        for (const b of [ship, foe]) {
          Object.assign(b, { y: 0, heading: Math.PI / 2, hp: 250, maxHp: 250, crew: 100, crew0: 100,
            halt: true, vel: [0, 0], reload: [999, 999, 999], ramCd: 999, fireBurn: null, rigDrag: 0 });
        }
        ship.x = 60; foe.x = -60; foe.reload[0] = 0;
        foe.guns = { type: 'saker', n: 6, ammo: 'chain' };
        Object.assign(st, { holdFire: true, paused: false, hitstop: 0, balls: [], fx: [] });
        const rng = G.U.rng, chance = G.U.chance, rate = G.Cabins.cannonDodge();
        let rolls = 0;
        try {
          G.U.rng = () => roll;
          if (alternate) G.U.chance = p => p === rate ? rolls++ % 2 === 0 : chance(p);
          B.update(.001);
        } finally { G.U.rng = rng; G.U.chance = chance; }
        const shots = st.balls.map(k => [k.hit, k.dodged]);
        if (restore) {
          G.Game.go('battle', { battle: B.snapshot() });
          st = B.runtime(); ship = st.myFlag;
        }
        st.balls.forEach(k => { k.t = k.dur; });
        B.update(.001);
        if (restore) { B.noRender = false; B.update(0); B.noRender = true; }
        return { shots, hp: ship.hp, crew: ship.crew, rig: ship.rigDrag || 0, labels: st.fx.filter(f => f.text === '회피').length,
          sprays: st.fx.filter(f => f.kind === 'powderSpray').length };
      }
      return [volley(.119, true), volley(.12, false), volley(.999, false), volley(.119, false, true)];
    });
    const [dodge, hit, miss, mixed] = rows;
    assert.deepEqual(dodge, { shots: Array(3).fill([false, true]), hp: 250, crew: 100, rig: 0, labels: 1, sprays: 3 });
    assert.deepEqual(hit.shots, Array(3).fill([true, false]));
    assert(hit.hp < 250 && hit.rig > 0 && hit.labels === 0);
    assert.deepEqual(miss, { shots: Array(3).fill([false, false]), hp: 250, crew: 100, rig: 0, labels: 0, sprays: 3 });
    assert.deepEqual(mixed.shots, [[false, true], [true, false], [false, true]]);
    assert(mixed.hp < 250 && mixed.labels === 1 && mixed.sprays === 2);
    assert.deepEqual(errors, []);
    console.log('통과: 선실 배치·항해술·상한·선실 화면, 포탄 회피·명중·빗나감, 착탄 전 일지 복원, 콘솔 오류 0');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
