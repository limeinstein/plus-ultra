/* 현상수배 해적의 나포·술집 고용·능력치·일지 복원 시험. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async function () {
  const graphics = process.platform === 'win32' ? '--use-angle=swiftshader' : '--use-gl=swiftshader';
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', graphics, '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const schedule = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : schedule(callback);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title', null, { polling: 100, timeout: 90000 });

    const first = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const { Game, State, Captains, Wanted, MateMove, Scenes, U } = G;
      State.save = () => false;
      State.saveAsync = async () => ({ ok: false });
      const tavern = Scenes.city.B.tavern;
      function fresh() {
        const s = State.newGame({ name: '나포 시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 },
          st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal', gold: 100000 });
        s.date.y = 1515;
        s.flags.prologue = true;
        s.settings.res = 0.35;
        s.settings.autosave = false;
        s.loc = { mode: 'sea', lon: 15, lat: 36, heading: 0 };
        U.rng = U.makeRng(1515);
        return s;
      }
      function settle(p, captured) {
        const lines = [];
        Captains.afterBattle({ kind: 'pirate', zone: p.zones[0], cap: { id: p.id, name: p.name, mate: p.mate, src: 'hist' } },
          'win', [{ side: 'en', flag: true, captured, sunk: !captured }], lines);
        return lines;
      }
      const target = Captains.pirates().find(p => p.id === 'pr_kurtoglu');
      const s = fresh(), expected = 'pirate_' + target.id;
      Captains.ensure();
      const before = !G.MATE[expected];
      settle(target, false);
      const sunk = !G.MATE[expected] && !!Wanted.st().due[target.id] && !s.capRoster.out[target.id];
      // 나포 전 회피·재조우로 같은 해적이 다시 바다에 나온 경우도 포상과 고용을 따로 처리한다.
      delete Wanted.st().gone[target.id];
      const gold = s.player.gold;
      const lines = settle(target, true);
      settle(target, true);
      const id = s.wanted.recruits[target.id].id, m = G.MATE[id], city = MateMove.where(id);
      const bonus = s.player.gold - gold;
      const rosterSize = G.MATES.filter(mate => mate.id === id).length;
      const shore = tavern.candidates(city).includes(m) && G.MateKnow.wanderers().includes(m);
      const stay = MateMove.rumorStayLeft(id);
      s.mates = [];    // 공통 언어 없이도 고용할 수 있는지 본다.
      s.loc = { mode: 'city', city: city.id, lon: city.lon, lat: city.lat, via: 'sea' };
      Scenes.city.say = async () => {};
      await Wanted.claim(city);
      const paid = s.wanted.paid[target.id] != null && tavern.candidates(city).includes(m);
      const keys = G.Art.portraitKeys(G.Art.mateSpec(id));
      const portrait = G.Img.pick(keys);
      const img = new Image();
      img.src = G.Img.src(portrait);
      await img.decode();
      window.recruitTest = { fresh, settle, city, id, target, tavern };
      window.recruitCard = tavern.showCard(city, m);
      return { before, sunk, bonus, rosterSize, shore, stay, paid, portrait, portraitWidth: img.naturalWidth,
        skills: m.sk, strength: m.st[2], name: m.name, noCommonLanguage: !tavern.comm(m).lv, lines };
    });
    assert(first.before && first.sunk && first.shore && first.paid && first.noCommonLanguage);
    assert.equal(first.rosterSize, 1);
    assert.equal(first.bonus, 2500);
    assert(first.stay > 0 && first.strength >= 80 && first.portraitWidth > 0);
    assert.equal(first.portrait, 'wanted/pr_kurtoglu');
    assert(first.skills.ops === 3 && first.skills.gun >= 2 && first.skills.sword >= 2 && first.skills.shoot >= 2);
    assert(first.lines.some(line => /술집으로/.test(line)));
    const card = page.locator('.mcard-solo');
    await card.waitFor();
    assert((await card.innerText()).includes(first.name));
    assert.equal(await card.getByRole('button', { name: '부하로 고용한다', exact: true }).isEnabled(), true);
    await card.getByRole('button', { name: '부하로 고용한다', exact: true }).click();
    await page.evaluate(() => {
      const { city, tavern, id } = window.recruitTest;
      G.UI.say = async () => {};
      window.recruitHire = tavern.hireMate(city, G.MATE[id]);
    });
    await page.getByRole('button', { name: '고용한다', exact: true }).click();
    assert.equal(await page.evaluate(() => window.recruitHire), true);

    const restored = await page.evaluate(async () => {
      const { fresh, settle, city, id, tavern } = window.recruitTest;
      const { Game, State, Captains, Wanted, R } = G;
      const raw = State.serialize(), originalSkills = { ...G.MATE[id].sk };
      fresh();
      const cleared = !G.MATE[id];
      Game.state = State.deserialize(raw);
      const launch = Game.launch;
      Game.launch = async () => {};   // 일지 복원 순서는 그대로 돌리고 장면 전환만 건너뛴다.
      try { await Game.resume(); } finally { Game.launch = launch; }
      const hired = Game.state.mates.find(m => m.id === id);
      const atSea = !tavern.candidates(city).some(m => m.id === id);
      const again = hired && R.mateSkill(hired, 'ops') === originalSkills.ops && R.mateStats(hired).base[2] >= 80;
      const flagship = Game.state.fleet.ships[0];
      const combat = R.shipSkill(flagship, 'gun') >= 2 && R.shipSkill(flagship, 'sword') >= 2;

      let s = fresh();
      Captains.ensure();
      s.capRoster.out.pr_kurtoglu = 1;   // 옛 저장의 나포 기록
      G.Lair._hold('med');
      Wanted.applyRecruits();
      const legacy = !!G.MATE[id] && G.MateMove.where(id)?.id === s.player.home &&
        !Object.keys(s.wanted.recruits).some(p => Wanted.pirate(p).lair === 'med');

      s = fresh();
      const base = G.MATE.barbarossa, roster = Captains.pirates();
      for (const p of roster) {
        s.date.y = p.y[0];
        settle(p, true);
      }
      const count = Object.keys(s.wanted.recruits).length;
      const missing = roster.filter(p => {
        const entry = s.wanted.recruits[p.id], m = entry && G.MATE[entry.id];
        return !(m && m.st[2] >= 80 && m.sk.ops >= 3 && s.mateLoc[entry.id] != null && s.capRoster.out[p.id]);
      }).map(p => p.id);
      const reused = s.wanted.recruits.pr_hayreddin.id === 'barbarossa' &&
        G.MATES.filter(m => m.id === 'barbarossa').length === 1 && G.MATE.barbarossa.st.every((stat, i) => stat >= base.st[i]);
      fresh();
      return { cleared, atSea, again, combat, legacy, count, expected: roster.length, missing, reused, baseRestored: G.MATE.barbarossa === base };
    });
    assert(restored.cleared && restored.atSea && restored.again && restored.combat && restored.legacy && restored.reused && restored.baseRestored, JSON.stringify(restored));
    assert.deepEqual(restored.missing, []);
    assert.equal(restored.count, restored.expected);
    assert.deepEqual(errors, []);
    console.log('통과: 현상수배 해적 ' + restored.count + '명 나포·등용, 실내 인물 카드와 고용, 능력·현상금·옛 일지 복원');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
