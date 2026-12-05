/* 교역 보급 안내와 항구 대기·첫 항해의 식량과 물 회귀 시험 */
'use strict';
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto((process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : pathToFileURL(path.resolve(__dirname, '../index.html')).href), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Scenes.city.B.trade, null, { polling: 100, timeout: 120000 });
    const result = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.State.newGame({ name: '보급 시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const s = G.Game.state, C = G.Scenes.city, T = C.B.trade, H = C.B.harbor, R = G.R, c = G.CITY_DATA[0];
      s.settings.res = .35; G.State.save = () => true;
      let prompts = [], supplies = 0, accept = true, purser = null;
      C.mateAsk = async (text, choices, role) => { prompts.push({ text, role }); return accept; };
      C.mate = async () => {}; G.UI.say = async () => {}; G.UI.toast = () => {};
      const supply = H.supply, originalPurser = R.purser;
      H.supply = async () => { supplies++; }; R.purser = () => purser;
      const use = R.dailyUse();
      const checks = [];
      for (const [food, water, who, yes] of [[10, 20, null, true], [20, 3, {}, true], [11, 11, null, true], [1, 1, null, false]]) {
        s.fleet.food = use * food; s.fleet.water = use * water; purser = who; accept = yes;
        const before = prompts.length, count = supplies;
        await T.checkSupply(c);
        checks.push({ prompted: prompts.length > before, supplied: supplies > count, role: prompts.length > before ? prompts[prompts.length - 1].role : null });
      }
      H.supply = supply; R.purser = originalPurser;
      // 실제 출항 명령과 날짜 처리를 실행하되, 마지막 바다 화면 전환만 가로챈다.
      const go = G.Game.go, refreshHud = G.Game.refreshHud;
      G.UI.fade = async fn => fn(); G.Game.go = () => {}; G.Game.refreshHud = () => {};
      if (G.CrewAuto) G.CrewAuto.refresh = () => {};
      R.portDays = () => delay;
      R.skill = () => 1;
      accept = true; let delay = 0; const days = [];
      for (delay of [1, 3, 5, 10]) {
        s.fleet.crew = Math.max(100, R.crewMin());
        s.fleet.food = R.dailyUse() * 40; s.fleet.water = R.dailyUse() * 40;
        const before = { day: s.day, food: s.fleet.food, water: s.fleet.water };
        await H.depart(c);
        days.push({ delay, elapsed: s.day - before.day, food: s.fleet.food === before.food, water: s.fleet.water === before.water });
      }
      G.Game.go = go; G.Game.refreshHud = refreshHud;
      G.UI.ask = async () => null; G.UI.confirm = async () => false;
      G.U.chance = () => false;
      const SEA = G.Scenes.sea, f = s.fleet;
      const advance = async frames => {
        for (let i = 0; i < frames; i++) {
          SEA.update(0.0625); // ×1에서는 20번마다 하루가 흐른다.
          for (let wait = 0; SEA.runtime().busy && wait < 100; wait++) await new Promise(resolve => setTimeout(resolve, 0));
          if (SEA.runtime().busy || G.Game.scene !== SEA) throw Error('항해 시험 중 장면이 멈췄다.');
        }
      };
      const stock = () => ({ food: f.food, water: f.water });
      const useSince = before => ({ food: before.food - f.food, water: before.water - f.water });
      delay = 3;
      await H.depart(c);
      const st = SEA.runtime(), beforeSail = stock(), startDay = s.day, startDistance = s.stats.distance;
      await advance(30); // 해상 화면에서 침로 없이 하루 반을 기다린다.
      st.paused = true;
      await advance(20); // 바다에 들어간 뒤 처음 닻을 내려도 아직 배급을 쓰지 않는다.
      const waiting = { day: s.day - startDay, moved: s.stats.distance - startDistance, use: useSince(beforeSail) };
      const expectedFirst = R.dailyUse() * (1 - st.dayAcc);
      SEA.takeCourse(Math.PI);
      await advance(11);
      const first = { expected: expectedFirst, use: useSince(beforeSail), moved: s.stats.distance - startDistance };
      st.paused = true; st.vel = [0, 0];
      const beforeAnchor = stock(), expectedDaily = R.dailyUse();
      await advance(20);
      const anchored = useSince(beforeAnchor);
      delete s.voyage.underway; // 이전 일지에는 이 값이 없다.
      G.Game.go('sea', { fresh: true });
      const beforeOld = stock();
      await advance(21);
      const old = useSince(beforeOld);
      // 새 출항에서 자동항해를 택해도 출항 준비가 끝난 뒤 첫 이동부터 센다.
      const target = G.CITY_DATA.find(city => city.name === '카디스');
      if (s.known.indexOf(target.id) < 0) s.known.push(target.id);
      G.Routes.record(c.id, target.id, 8);
      C.mateAsk = async () => 'auto';
      const beforeAuto = stock(), autoDistance = s.stats.distance, autoDay = s.day;
      const autoDeparture = H.depart(c);
      await new Promise(resolve => setTimeout(resolve, 0));
      const row = [...document.querySelectorAll('.autodest .choice')].find(option => option.textContent.startsWith(target.name));
      if (!row) throw Error('자동항해 목록에 ' + target.name + ' 항구가 없다.');
      row.click();
      await autoDeparture;
      const auto = { prepared: s.day - autoDay, target: SEA.runtime().target?.city?.id, expectedTarget: target.id, beforeMove: useSince(beforeAuto) };
      await advance(6); // ×4에서는 다섯 번마다 하루가 흐른다.
      auto.moved = s.stats.distance - autoDistance;
      auto.use = useSince(beforeAuto);
      return { checks, days, waiting, first, expectedDaily, anchored, old, auto };
    });
    assert.deepStrictEqual(result.checks, [
      { prompted: true, supplied: true, role: 'first' },
      { prompted: true, supplied: true, role: 'purser' },
      { prompted: false, supplied: false, role: null },
      { prompted: true, supplied: false, role: 'first' }
    ]);
    for (const d of result.days) assert(d.elapsed === d.delay && d.food && d.water, JSON.stringify(d));
    const verifyUse = (use, expected) => {
      for (const type of ['food', 'water']) assert(Math.abs(use[type] - expected) < 1e-6, JSON.stringify({ use, expected }));
    };
    assert.strictEqual(result.waiting.day, 2);
    assert.strictEqual(result.waiting.moved, 0);
    verifyUse(result.waiting.use, 0);
    assert(result.first.moved > 0 && result.first.expected > 0 && result.first.expected < result.expectedDaily);
    verifyUse(result.first.use, result.first.expected);
    verifyUse(result.anchored, result.expectedDaily);
    verifyUse(result.old, result.expectedDaily);
    assert(result.auto.prepared === 3 && result.auto.target === result.auto.expectedTarget && result.auto.moved > 0, JSON.stringify(result.auto));
    verifyUse(result.auto.beforeMove, 0);
    verifyUse(result.auto.use, result.expectedDaily);
    assert.deepStrictEqual(errors, []);
    console.log('통과 · 교역 보급 안내, 항구 준비 1·3·5·10일, 첫 이동 전 해상 대기, 침로·자동항해 첫 배급, 항해 중 정박, 옛 일지, 콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
