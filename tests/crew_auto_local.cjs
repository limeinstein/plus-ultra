/* 자동 배치의 함대 합계와 현지 통역. 실행은 node tests/crew_auto_local.cjs */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.CrewAuto && G.CabinView && G.Game, null, { polling: 100 });
    const checks = await page.evaluate(async () => {
      const checks = [], CA = G.CrewAuto, CB = G.Cabins, R = G.R, tavern = G.Scenes.city.B.tavern;
      function check(v, message) { if (!v) throw Error(message); checks.push(message); }
      G.Tutorial.active = () => false;
      let s = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 26, birth: { m: 1, d: 1 },
        st: { str: 50, int: 50, mar: 50, cha: 50 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = 0.35; s.settings.autosave = false;
      const ids = G.MATES.filter(d => d.wage && !d.noWander && !d.pirateRecruit).slice(0, 80).map(d => d.id);
      // 실제 동료의 모국어에 배운 말을 섞어, 여러 통역실의 중복 판정과 자동 채우기까지 반복한다.
      let seed = 2764;
      function rand(n) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * n); }
      for (let i = 0; i < 5000; i++) {
        const n = 1 + rand(16), k = rand(5);
        setup([...Array(k).fill('interp'), 'galley', 'rig', 'hold', 'chart'], 190, 'galleon');
        if (i % 2) s.fleet.ships.push(R.newShip('caravel', '둘째'));
        for (let j = 0; j < n; j++) {
          const lgx = {};
          for (let q = 0; q < rand(6); q++) lgx[rand(G.LANGS.length)] = rand(3) + 1;
          const loyal = 50 + rand(30);
          mate(lgx, Object.fromEntries(G.SKILLS.map(t => [t.id, rand(4)]))).loyal = loyal;
        }
        CA.autoAll();
        const once = positions();
        if (!R.lang(14) && s.mates.some(m => R.mateLang(m, 14))) throw Error('통역 누락 ' + i);
        CA.autoAll();
        if (positions() !== once) throw Error('반복 배치에서 자리 바뀜 ' + i);
        CA.refresh();
        if (positions() !== once) throw Error('빈자리 채우기에서 자리 바뀜 ' + i);
      }
      checks.push('5,000가지 함대에서 통역 누락과 반복 배치 후 자리 변동 없음');
      // 이 시험 탭에서만 고유 언어를 비워, 배운 말과 특기를 정확히 지정한다.
      ids.forEach(id => { G.MATE[id] = { ...G.MATE[id], lg: {} }; });
      function setup(rooms, city = 190, type = 'caravel') {
        s.date = { y: 1520, m: 6, d: 1 };
        s.loc = { mode: 'city', city };
        s.player.lg = G.LANGS.map((_, li) => li === 1 ? 3 : 0);
        s.fleet.ships = [R.newShip(type, '기함')];
        s.mates = [];
        const cabins = CB.rooms();
        cabins.fill('store', 1);
        rooms.forEach((type, i) => { cabins[i + 1] = type; });
      }
      function mate(lgx = {}, sk = {}, role = 'none') {
        const m = { id: ids[s.mates.length], loyal: 80, lgx, role, sk: Object.fromEntries(G.SKILLS.map(k => [k.id, sk[k.id] || 0])) };
        s.mates.push(m);
        return m;
      }
      function positions() { return JSON.stringify(s.mates.map(m => [m.id, m.role, m.ship, m.room, m.post, m.autoInterp])); }
      setup(['galley'], 0);
      const both = mate({}, { cook: 3, ops: 2 }), cook = mate({}, { cook: 2 });
      CB.place(both, 1); CB.place(cook, 0);
      CA.autoAll();
      check(both.room === 0 && cook.room === 1, '두 일을 잘하는 사람은 갑판, 요리 전문가는 요리실');
      // 작은 배는 모든 조합을 직접 계산한다. 사람이 더 많을 때와 자리가 더 많을 때를 모두 검사한다.
      seed = 1234;
      function skill() { return rand(4); }
      for (let trial = 0; trial < 60; trial++) {
        setup(['galley', 'rig', 'chart'], 0);
        const types = CB.rooms().filter(t => t !== 'store');
        for (let i = 0; i < 1 + trial % 6; i++) mate({}, { cook: skill(), nav: skill(), ops: skill(), sword: skill(), survey: skill(), art: skill() });
        const scores = s.mates.map(m => types.map(t => CA.roomFit(m, t)));
        function brute(i, mask) {
          if (i === scores.length) return 0;
          let best = brute(i + 1, mask);
          scores[i].forEach((v, j) => { if (!(mask & (1 << j))) best = Math.max(best, v + brute(i + 1, mask | (1 << j))); });
          return best;
        }
        const plan = CA.plan('all'), total = plan.reduce((v, p) => v + CA.roomFit(p.m, p.st.type), 0);
        if (plan.length !== Math.min(s.mates.length, types.length) || Math.abs(total - brute(0, 0)) > 1e-7) throw Error('배치 합계 불일치 ' + trial);
        CA.autoAll();
        const once = positions();
        CA.autoAll();
        if (positions() !== once) throw Error('같은 점수에서 자리 바뀜 ' + trial);
      }
      checks.push('60가지 인원 조합 모두 전수 검사 최고점과 일치, 반복 배치 안정');

      setup(['interp', 'galley']);
      const polyglot = mate({ 0: 3, 2: 3, 3: 3, 5: 3, 6: 3 }), far = mate({ 14: 3, 0: 3, 3: 3, 5: 3 });
      const local = mate({ 14: 1, 7: 2, 13: 1 }, { cook: 3 }), hidden = mate({ 14: 3, 7: 3, 13: 3, 8: 3 });
      hidden.hidden = 190;
      CB.place(polyglot, 1);
      const initial = positions();
      CA.plan('all');
      check(positions() === initial, '배치안 계산만으로 자리가 바뀌지 않음');
      CA.autoAll();
      check(local.room === 1 && R.cityLang(G.CITY_DATA[190]).lv === 1 && G.Tongues.situation({ li: 14 }).mate.id === local.id,
        '한양에서 현지어와 주변 2개 언어를 새로 옮길 수 있는 동료를 선택하고 실제 대화에 적용');
      check(CA.idle(hidden) && far.room !== 1 && polyglot.room !== 1, '숨어 있는 동료, 먼 곳의 말만 많은 동료 제외');
      s.loc = { mode: 'city', city: 0 };
      s.player.lg[1] = 0; polyglot.lgx[1] = 3;
      CA.autoAll();
      check(polyglot.room === 1 && local.room === 2, '리스본에서 다시 배치하면 포르투갈어 통역과 요리사가 교대');

      setup(['interp', 'interp']);
      const ko = mate({ 14: 2, 7: 3 }), duplicate = mate({ 14: 2, 7: 3 }), extra = mate({ 13: 2, 5: 2 });
      CA.autoAll();
      check(extra.roomType === 'interp' && [ko, duplicate].some(m => m.roomType === 'interp') && R.lang(13) && R.lang(14), '통역실 두 칸에 중복되지 않는 말 배치');
      const settled = positions();
      CA.autoAll(); CA.refresh();
      check(positions() === settled, '같은 말을 하는 두 명이 있어도 다시 누르면 제자리 유지');
      setup(['interp']);
      const nearby = mate({ 7: 2, 13: 2 });
      mate({ 2: 3, 3: 3, 4: 3, 5: 3 });
      CA.autoAll();
      check(nearby.room === 1 && !R.lang(14), '현지어가 없으면 주변 말을 준비하고 현지어가 통한다고 표시하지 않음');
      setup([]);
      const kr = mate({ 14: 3 }), jp = mate({ 13: 2 });
      mate({ 3: 3 });
      CA.refresh();
      check(!CB.roleMate('interp'), '평소 빈자리 채우기는 통역을 임명하지 않음');
      CA.autoAll();
      check(kr.autoInterp && kr.role === 'interp' && R.lang(14) === 3, '통역실이 없을 때 빈 통역 역할로 현지 대화 가능');
      s = G.Game.state = G.State.deserialize(G.State.serialize());
      check(CB.roleMate('interp').autoInterp && R.lang(14) === 3, '일지를 다시 열어도 자동 통역 유지');
      const port = G.CITY_DATA[191];
      s.loc = { mode: 'sea', lon: port.dock[1], lat: port.dock[0], from: 190 };
      CA.autoAll();
      check(CB.roleMate('interp').id === jp.id && R.lang(13) === 2, '항해 중에는 출발지가 아닌 가까운 나가사키 부두 기준');
      s.loc = { mode: 'land', lon: G.CITY_DATA[190].lon, lat: G.CITY_DATA[190].lat };
      CA.autoAll();
      check(CB.roleMate('interp').id === kr.id, '육지에서는 탐험대에 가까운 도시 기준');
      const manual = CB.roleMate('interp');
      tavern.assign(manual, 'interp');
      s.loc = { mode: 'city', city: 191 };
      CA.autoAll();
      check(CB.roleMate('interp') === manual && !manual.autoInterp && !R.lang(13), '직접 재임명한 통역은 다른 지역에서도 보존');
      setup([], 191); s.date.y = 1580;
      mate({ 13: 3 });
      CA.autoAll();
      check(R.cityLang(port).alt && !CB.roleMate('interp'), '포르투갈어로 통하는 항구에서는 불필요한 통역 임명 없음');
      setup([], 191); s.date.y = 1580; s.player.lg = {};
      const pt = mate({ 1: 2 });
      CA.autoAll();
      check(pt.autoInterp && R.cityLang(port).lv === 2, '옛 언어 자료와 항구에서 통하는 대체 언어 적용');
      setup(['galley']);
      const first = mate({ 14: 1 }, {}, 'first'), specialist = mate({ 14: 3 }, { cook: 3 });
      CA.autoAll();
      check(!CB.roleMate('interp') && first.role === 'first' && specialist.room === 1, '부관이 말할 수 있으면 기함 특기 보존');
      setup(['interp']);
      const chief = mate({ 2: 2 }, {}, 'interp'), source = mate({ 14: 3 }, { nav: 3, gun: 3, sword: 3 });
      CB.place(chief, 1);
      s.fleet.ships.push(R.newShip('caravel', '둘째'));
      CA.autoAll(); CA.refresh();
      check(CB.chiefInterp() === chief && CB.langEntry(14).src === source.id && R.lang(14) === 3, '통역관이 현지 말을 물어볼 사람을 기함에 유지');
      setup(['interp']);
      const locked = mate({ 14: 3 }), other = mate({ 14: 1 });
      s.fleet.ships.push(R.newShip('caravel', '둘째'));
      CA.setCaptain(s.fleet.ships[1].uid, locked);
      CA.autoAll();
      check(CA.locked(locked) && other.room === 1 && R.lang(14) === 1, '손으로 정한 선장을 제외하고 현지 통역 우선');
      setup(['galley']);
      const chef = mate({ 14: 3 }, { cook: 3 }), spare = mate({ 14: 3 });
      s.fleet.ships.push(R.newShip('caravel', '둘째'));
      CA.autoAll();
      check(chef.room === 1 && chef.autoInterp && spare.role === 'captain', '통역실이 없을 때 통역과 요리를 겸하고 다른 배 선장 유지');

      setup(['interp', 'galley']);
      const old = mate({ 0: 3, 3: 2, 13: 3 }), next = mate({ 14: 3, 7: 2 }, { cook: 3 });
      CB.place(old, 1); CB.place(next, 2);
      window.checkCrew = { old, next };
      await G.Loader.hide();
      window.crewPanel = G.CabinView.open();
      return checks;
    });
    checks.forEach(s => console.log('통과', s));
    const click = async selector => {
      await page.waitForFunction(sel => document.querySelector(sel), selector, { polling: 50 });
      await page.evaluate(sel => document.querySelector(sel).click(), selector);
    };
    await click('.cb-auto');
    await page.waitForFunction(() => [...document.querySelectorAll('.win')].some(w => w.textContent.includes('한양')), null, { polling: 50 });
    await click('.win .foot button.navy');
    await page.waitForFunction(() => document.querySelector('.cb-auto') && G.Cabins.occupant(1) === checkCrew.next, null, { polling: 50 });
    assert.equal(await page.evaluate(() => G.R.cityLang(G.CITY_DATA[190]).lv), 3);
    assert(await page.evaluate(() => G.UI.recentNotices().some(x => x.text.includes('조선어 통역 ' + G.MATE[checkCrew.next.id].name))));
    console.log('통과 기함 선실에서 자동 배치 확인 후 통역 교대');
    await page.evaluate(async () => {
      [...document.querySelectorAll('.win .foot button')].find(b => b.textContent.includes('닫는다')).click();
      await window.crewPanel;
      G.Game.state.loc = { mode: 'city', city: 191 };
      window.tavernPanel = G.Scenes.city.B.tavern.organize();
    });
    await page.locator('.choice').filter({ hasText: '자동 배치' }).click();
    await page.waitForFunction(() => [...document.querySelectorAll('.win')].some(w => w.textContent.includes('나가사키')), null, { polling: 50 });
    await click('.win .foot button.navy');
    await page.waitForFunction(() => document.querySelector('.choice') && G.Cabins.occupant(1) === checkCrew.old, null, { polling: 50 });
    assert.equal(await page.evaluate(() => G.Scenes.city.langLv(G.CITY_DATA[191])), 3);
    console.log('통과 술집 부하편성에서 지역에 맞춰 통역 교대');
    assert.deepEqual(errors, []);
    console.log('페이지·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
