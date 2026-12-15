const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let playwright;
try { playwright = require('playwright'); } catch (_) { playwright = require('../tools/procedural_art/node_modules/playwright-core'); }

(async function () {
  const launch = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'];
  const browser = await playwright.chromium.launch({ executablePath: process.env.BROWSER_EXE, args: ['--no-sandbox', ...launch] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title', null, { timeout: 120000 });

    const reports = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.State.save = () => false;
      G.State.saveAsync = async () => ({ ok: false });
      window.newPirateTest = (year, port) => {
        const s = G.State.newGame({ name: '시험 제독', nation: 'PT', job: 'explorer', age: 24, birth: { m: 3, d: 9 }, st: { str: 65, int: 65, mar: 65, cha: 65 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
        const now = { y: year, m: 5, d: 1 };
        s.day += G.U.dayIndex(now) - G.U.dayIndex(s.date);
        s.date = now;
        s.player.born.y = year - 24;
        s.flags.prologue = true;
        s.settings.res = 0.35;
        s.settings.autosave = false;
        s.loc = { mode: 'city', city: port.id, lon: port.lon, lat: port.lat };
        return s;
      };

      const c = G.CITY_DATA[G.PIRATE_LAIR.atl.ref];
      const s = newPirateTest(1487, c);
      const { Lair, Wanted, Captains, Ships, MaidTip, U } = G;
      const local = Captains.namedFree('atl');
      const target = local.at(-1);
      Lair.st().kills.atl = local.slice(0, -1).map(p => p.id);
      Wanted.st().due[target.id] = 50000;   // 다른 바다에서 현상금을 얻었어도 대서양 소굴에는 아직 세지 않았다
      const original = { chance: U.chance, say: G.Scenes.city.say };
      const lines = [];
      G.Scenes.city.say = async (_, text) => { lines.push(text); };
      U.chance = () => true;
      const gossip = async () => {
        delete Wanted.st().rest[c.id];
        s.maidTips = [];
        await Wanted.gossip(c);
        return s.maidTips[0];
      };
      const localTips = [];
      let detour, known, talk, note;
      try {
        for (let i = 1; i <= 24; i++) {
          U.rng = U.makeRng(i);
          const tip = await gossip();
          localTips.push({ zone: Ships.zone(tip.lon, tip.lat), cap: tip.cap });
        }
        Lair.st().kills.atl.push(target.id);
        detour = await gossip();
        talk = lines.at(-1);
        note = MaidTip.text(detour);
        Lair._reveal('med');
        known = MaidTip.text(detour);
      } finally {
        U.chance = original.chance;
        G.Scenes.city.say = original.say;
      }
      return { target: target.id, localTips, detour: Ships.zone(detour.lon, detour.lat), talk, note, known };
    });
    assert.equal(reports.localTips.length, 24);
    assert(reports.localTips.every(tip => tip.zone === 'atl' && tip.cap === reports.target), JSON.stringify(reports.localTips));
    assert.equal(reports.detour, 'med');
    assert.match(reports.talk, /지중해 해적 소굴/);
    assert.match(reports.note, /지중해 해적 소굴/);
    assert.doesNotMatch(reports.note, /제르바 섬/);
    assert.match(reports.known, /지중해 해적 소굴 \(제르바 섬\)/);
    console.log('통과: 카사블랑카의 미격파 해적 우선, 다른 해역 소굴 안내');

    const fleets = await page.evaluate(() => {
      const c = G.CITY_DATA[G.PIRATE_LAIR.med.ref], s = newPirateTest(1600, c);
      const { Lair, Wanted, Captains, MaidTip, Ships, Game } = G;
      const local = Captains.namedFree('med');
      const target = local[0];
      const defeated = local.slice(1, 3).map(p => p.id);
      Lair.st().kills.med = local.slice(1).map(p => p.id);
      const tip = MaidTip.make('named', c, { id: 'restaurant' }, { aff: 40 });
      if (!tip || tip.cap !== target.id) throw Error('지중해의 시험 해적 소문이 생기지 않았습니다.');
      s.loc = { mode: 'sea', lon: tip.lon, lat: tip.lat, heading: 0 };
      Game.go('sea', { fresh: true });

      const sizes = [];
      for (let k = 0; k <= 2; k++) {
        Wanted.st().abs[target.id] = defeated.slice(0, k);
        const npc = MaidTip.spawn([]);
        sizes.push({ k, base: tip.n, n: npc.n, actual: npc.ships.length, text: MaidTip.text(tip), speech: MaidTip.speech(tip), note: npc.tacticNote || '' });
      }
      const expected = tip.n + Wanted.reinforcementShips(tip.cap);
      const raw = G.State.serialize(), restored = G.State.deserialize(raw);
      Game.state = restored;
      const loadedTip = restored.maidTips.find(t => t.id === tip.id);
      const loaded = MaidTip.spawn([]);
      const opposite = { id: 'far', kind: 'pirate', zone: 'atl', cap: loaded.cap, n: loaded.n, ships: loaded.ships.slice() };
      const deferred = !MaidTip.spawn([opposite]) && !opposite.wantedRumor;
      const ordinary = { id: 'near', kind: 'pirate', zone: 'med', cap: loaded.cap, n: 3, ships: Ships.enemyTypes('pirate', 'med', null, 3, 0.5, restored.date.y), K: 0.5 };
      const reused = !MaidTip.spawn([ordinary]) && ordinary.tip === tip.id && ordinary.wantedRumor && ordinary.ships.length === expected;
      const fresh = G.Scenes.sea.runtime();
      fresh.npcs.push(loaded);
      loaded.wantedSeen = true;
      window.pirateEncounter = G.Scenes.sea.encounterForTest(loaded, true);
      return { sizes, expected, loaded: loaded.ships.length, savedBase: loadedTip.n, deferred, reused };
    });
    for (const check of fleets.sizes) {
      assert.equal(check.n, check.base + check.k);
      assert.equal(check.actual, check.n);
      assert(check.text.includes(check.n + '척') && check.speech.includes(check.n + '척'));
      if (check.k) assert(check.note.includes('배가 ' + check.k + '척 늘고'));
    }
    assert.equal(fleets.savedBase, fleets.sizes[0].base);
    assert.equal(fleets.loaded, fleets.expected);
    assert(fleets.deferred && fleets.reused);
    const fight = page.getByRole('button', { name: '싸운다', exact: true });
    await fight.waitFor({ state: 'visible' });
    assert.match(await page.locator('.dlg').last().innerText(), new RegExp(fleets.expected + '척'));
    await fight.click();
    await page.waitForFunction(() => G.Game.sceneName === 'battle');
    assert.equal(await page.evaluate(() => G.Scenes.battle.runtime().ships.filter(ship => ship.side === 'en').length), fleets.expected);
    console.log('통과: 흡수 0·1·2회와 저장 복원, 조우와 해전에서 척수 일치');

    for (const held of [0, 6, 7]) {
      await page.evaluate(held => {
        const c = G.CITY_DATA[0], s = newPirateTest(1700, c);
        G.Lair.list().slice(0, held).forEach(d => G.Lair._hold(d.zone));
        G.Achieve.check();
        const date = { y: 1700, m: 12, d: 31 };
        s.day += G.U.dayIndex(date) - G.U.dayIndex(s.date);
        s.date = date;
        G.Game.state = G.State.deserialize(G.State.serialize());
        G.Lair.apply();
        G.Game.go('city', { cityId: c.id });
        G.Game.passDays(1);
        G.EraEnd.fast = true;
      }, held);
      // 자동 진행을 끈 시험에서도 입항 처리가 끝난 뒤 종막이 시작되도록 한다.
      await page.waitForFunction(() => { G.EraEnd.tick(); return !!G.EraEnd.running; });
      const ending = page.locator('.win').filter({ hasText: '대항해시대가 막을 내리다' });
      await ending.waitFor({ state: 'visible' });
      const table = await ending.locator('.kv').innerText();
      assert.match(table, /칭호/);
      if (held) assert.match(table, new RegExp('해적의 소굴\\s+' + held + ' / 7'));
      else assert.doesNotMatch(table, /해적의 소굴/);
      if (held === 7) assert.match(table, /해적왕\s+1700년 5월 1일/);
      else assert.doesNotMatch(table, /해적왕/);
      await ending.getByRole('button', { name: '타이틀로' }).click();
      await page.waitForFunction(() => G.Game.sceneName === 'title' && !G.EraEnd.running);
    }
    assert.deepEqual(errors, []);
    console.log('통과: 시대 종료 결산에서 0·6·7곳의 점령 상태와 해적왕 달성일 확인');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
