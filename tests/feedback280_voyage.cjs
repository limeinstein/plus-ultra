/* 제보 280. 먼 항구를 거쳐 익힌 발트해·북해 항로와 보급 경고를 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Scenes?.sea, null, { polling: 100 });
    const result = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.State.newGame({ name: '북해 시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const s = G.Game.state, R = G.R, RT = G.Routes, C = G.Scenes.city, H = C.B.harbor, SEA = G.Scenes.sea;
      const ports = [58, 57, 56, 45, 67, 46], checks = [], warnings = [];
      s.settings.res = .35; s.settings.autosave = false; s.flags.prologue = true;
      G.State.save = () => true;
      // 리스본을 거쳐 익혔다. 한 구간은 탐사로 길어진 직접 항해 기록도 남겼다.
      s.routes = {};
      ports.forEach((id, i) => RT.record(id, 0, 60 + i));
      RT.record(57, 56, 120);
      const history = JSON.stringify(s.routes);
      const supply = (food, water) => { s.fleet.food = food * R.dailyUse(); s.fleet.water = water * R.dailyUse(); };
      G.UI.toast = () => {};
      G.UI.say = async t => { if (/떨어질 수 있습니다|남지 않았습니다/.test(t)) warnings.push(t); };
      C.mateAsk = async t => { warnings.push(t); return false; };
      G.UI.ask = async (t, opts) => opts.at(-1)?.value;
      G.UI.confirm = async () => false; G.UI.alert = async () => {};
      G.U.chance = () => false;
      G.SEA_RISK.pirate = G.SEA_RISK.storm = 0;
      G.Disc.find = G.Disc.pickupLeft = G.Explore.report = G.Explore.milestones = async () => {};
      let arrival;
      C.handleEntry = async c => { arrival = c.id; return false; };
      for (let i = 1; i < ports.length; i++) {
        const a = ports[i - 1], b = ports[i], from = G.CITY_DATA[a], to = G.CITY_DATA[b];
        s.fleet.fatigue = 0;
        supply(40, 40);
        const list = H.autoDests(from), estimate = list.find(x => x.c.id === b).days;
        const picking = H.pickAutoDest(from, list, 40);
        const row = [...document.querySelectorAll('.autodest .choice')].find(x => x.dataset.summaryLabel === to.name);
        if (!row || row.querySelector('.warn-text')) throw Error('목적지 목록 오류 ' + to.name + ' ' + row?.textContent);
        row.click();
        if (await picking !== b) throw Error('출항 실패 ' + to.name + ' ' + warnings);
        const exact = RT.estDays(a, b);
        s.date = G.U.addDays(s.date, R.portDays());
        arrival = null;
        await G.Game.go('sea', { depart: a, autoTo: b });
        const st = SEA.runtime(), start = SEA.eta();
        if (!st.autoOn) throw Error('자동항해가 켜지지 않음 ' + to.name);
        for (let tick = 0; tick < 400 && arrival == null; tick++) {
          if (st.busy || G.UI.busy()) { await new Promise(resolve => setTimeout(resolve, 10)); continue; }
          st.npcs = [];
          SEA.update(.1);
          await Promise.resolve();
        }
        checks.push({ port: to.name, estimate, exact, start, arrived: arrival === b, days: s.fleet.daysOut });
      }
      if (history !== JSON.stringify(s.routes)) throw Error('옛 기록 변경');
      if (warnings.length) throw Error('40일분인데 경고 ' + warnings);

      // 배급 뒤 남은 날수만 바꿔 경계를 비교한다. 일시적인 강풍·전진 거리의 영향을 받지 않게 한다.
      R.sailingDays = () => 7;
      const boundary = [];
      for (const [food, water] of [[8, 8], [9, 9], [7, 8], [8, 7], [7, 7]]) {
        await G.Game.go('sea', { depart: 58, autoTo: 57 });
        supply(food + 1, water + 1);
        s.voyage.underway = true;
        await SEA.runDay();
        boundary.push({ food: R.daysOfFood(), water: R.daysOfWater(), text: warnings.splice(0) });
      }
      return { checks, boundary };
    });
    console.table(result.checks);
    for (const x of result.checks) {
      assert(x.arrived && [x.estimate, x.exact, x.start, x.days].every(n => n > 0 && n < 40), JSON.stringify(x));
      assert.equal(x.estimate, x.exact, x.port + '의 목록과 출항 전 예상이 다름');
    }
    assert.deepEqual(result.boundary.map(x => [x.food, x.water, x.text.length]), [[8,8,0], [9,9,0], [7,8,1], [8,7,1], [7,7,1]]);
    for (const [i, item] of ['식량이', '물이', '식량과 물이'].entries()) {
      assert(result.boundary[i + 2].text[0].includes('전에 ' + item + ' 떨어질'));
    }
    assert.deepEqual(errors, []);
    console.log('통과 · 5구간의 목록·출항·입항, 보급 경계 5건, 콘솔·페이지 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
