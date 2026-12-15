/* 조선소의 표시 수치와 해전 판정을 같은 배·선원·거리에서 비교한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--allow-file-access-from-files',
    '--use-angle=d3d11', '--enable-gpu'] });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 450 } }), errors = [];
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      const request = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : request(cb);
    });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title');
    const egg = await require('../tools/qa_longrun/ganghui.cjs')(page, { nation: 'PT', job: 'explorer', seed: 31415 });
    const report = await page.evaluate(async () => {
      const { Game, R, U } = G, s = Game.state, B = G.Scenes.battle;
      const check = (condition, text) => { if (!condition) throw Error(text); };
      const near = (x, y, text) => check(Math.abs(x - y) < 1e-7, text + ' ' + x + ' ≠ ' + y);
      s.settings.res = .35;
      s.fleet.ships = [R.newShip('lgalleon')];
      s.fleet.crew = s.fleet.ships[0].crewMax;
      // 지역마다 목록이 다르다. 각 장비가 처음 나오는 항구에서 일괄 변경 창의 문구를 읽는다.
      const yard = G.Scenes.city.B.shipyard, choose = G.UI.choose, labels = new Map();
      try {
        for (const city of G.CITY_DATA) {
          if (!city?.port || !yard._gunList(city).some(g => !labels.has(g.id))) continue;
          G.UI.choose = async (title, choices) => {
            for (const x of choices) if (!labels.has(x.value)) labels.set(x.value, { city: city.name, desc: x.desc, right: x.right });
            return null;
          };
          await yard._batch.guns(city, s.fleet.ships);
        }
      } finally { G.UI.choose = choose; }
      s.loc = { mode: 'sea', lon: -30, lat: 30, heading: 0 };
      await Game.prepareRenderer();
      Game.go('battle', { npc: { kind: 'pirate', n: 1, ships: ['lgalleon'] } });
      B.noRender = true;
      const st = B.runtime(), b = st.myFlag, e = st.enFlag;
      B.speed(1);
      function sample(gun, distance, n, ammo, direction) {
        st.fx = []; st.balls = [];
        st.hitstop = st.busy = st.impactSoundAt = 0;
        st.paused = st.holdFire = false;
        for (const ship of [b, e]) {
          Object.assign(ship, { hp: ship.maxHp, crew: ship.crew0, halt: true, vel: [0, 0], spd: 0, x: 0, y: 0,
            heading: Math.PI / 2, steer: null, target: null, moveTo: null, board: null, boardIntent: false,
            salvoPressure: 0, ramCd: 1000, reload: [1000, 1000, 1000] });
        }
        e.x = direction ? -distance : distance;
        e.guns.n = 0;
        b.guns = { type: gun.id, n, ammo }; b.reload[direction] = 0;
        B.update(.001);
        near(Math.hypot(e.x - b.x, e.y - b.y), distance, '정지 위치');
        return st.balls.filter(k => k.from === b);
      }
      // 명중 여부는 게임의 난수에 맡긴다. 위력 편차만 중간값으로 통일한다.
      const original = U.rf;
      U.rf = (lo, hi) => lo === .6 && hi === 1.2 ? .9 : original(lo, hi);
      const rows = [], cfg = G.BALANCE.navalGunnery;
      function impact(g, ammo) {
        for (let i = 0; i < 60; i++) {
          const [ball] = sample(g, 170, 2, ammo, 0);
          check(ball?.gun === g.id && ball.ammo === ammo, g.id + ' 장비 전달');
          if (!ball.hit) continue;
          check(!ball.rearCritical, g.id + ' 방향 조건');
          const before = e.hp;
          for (let j = 0; j < 25 && st.balls.length; j++) B.update(.05);
          check(!st.balls.length && before > e.hp, g.id + ' 명중 피해 누락');
          const loss = before - e.hp;
          near(loss, ball.dmg * 1.1 * cfg.damage * G.NAVAL_AMMO[ammo].hull, g.id + ' 내구력');
          return { power: ball.dmg, loss };
        }
        throw Error(g.id + ' 명중 없음');
      }
      try {
        for (const g of G.CANNONS) {
          const range = R.navalGunRange(g), sides = [];
          const label = labels.get(g.id);
          check(label?.desc.includes('사거리 ' + g.range + ' (' + range + ') · 위력 ' + g.dmg + ' ·'), g.id + ' 조선소 설명');
          if (label.right.includes('사정 ')) check(label.right.includes('사정 ' + g.range + ' · 위력 ' + g.dmg + ' ·'), g.id + ' 목록');
          near(range, cfg.rangeBase + g.range * cfg.rangeStep, g.id + ' 표시 거리');
          for (const side of [0, 1]) {
            const counts = [-1, 0, 1].map(d => sample(g, range + d, 54, 'round', side).length);
            check(counts.join() === '27,27,0', g.id + ' 경계 ' + side + ' ' + counts);
            sides.push(counts);
          }
          const round = impact(g, 'round');
          const recommended = g.id === 'hcannon' ? impact(g, g.ammo) : undefined;
          rows.push({ id: g.id, name: g.name, tier: g.range, range, base: g.dmg, label, sides, round, recommended });
        }
      } finally { U.rf = original; }
      const scale = rows[0].round.loss / rows[0].base;
      for (const r of rows) near(r.round.loss / r.base, scale, r.id + ' 기본 위력 비례');
      const h = rows.find(r => r.id === 'hcannon');
      near(h.recommended.loss / h.round.loss, G.NAVAL_AMMO.heavy.hull, '강화탄 효과');
      return { count: rows.length, boundaries: rows.length * 6, scale, rows };
    });
    assert.deepEqual(errors, []);
    console.log(report.count, report.boundaries, report.rows.find(r => r.id === 'hcannon'));
    if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify({ egg, ...report, errors }, null, 2));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
