/* 항주 동쪽 섬을 끼고 방향을 바꿀 때, 섬을 한 바퀴 돌아오거나 안쪽에 갇히지 않는지 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { timeout: 120000 });
    const result = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({ name: '항주 항해', nation: 'KR', job: 'explorer', age: 22, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      Object.assign(s.settings, { res: .35, music: 0, sound: 0, tackMode: 'off' });
      s.date = { y: 1650, m: 7, d: 1 };
      const sea = G.Scenes.sea, hangzhou = G.CITY_DATA[177], rows = [];
      if (!s.known.includes(hangzhou.id)) s.known.push(hangzhou.id);
      // 첫 자리는 정지 상태에서 반대로 돌 때, 둘째는 남서쪽으로 달리다 항주를 찍을 때다.
      const starts = [[122.65, 30.1, 5.9, false], [122.6231, 29.9154, 4.332, true]];
      for (const [lon, lat, heading, moving] of starts) for (const type of ['lgalleon', 'frigate']) {
        for (const speed of [1, 4, 8]) for (const wind of [0, 135, 225, 315]) {
          s.fleet.ships = [G.R.newShip(type)]; s.fleet.crew = 190;
          const origin = 191;
          s.routes = speed === 4 ? { [G.Routes.key(origin, hangzhou.id)]: { n: 1 } } : {};
          G.Game.go('sea', { depart: origin });
          const st = sea.runtime();
          Object.assign(s.loc, { lon, lat, heading });
          Object.assign(st.cam, { lon, lat });
          // 날마다 바뀌는 바람과 사건을 고정하고, 첫 장면만 그린다.
          Object.assign(st, { wind: { dir: wind * Math.PI / 180, spd: .95 }, dayAcc: -1e6, tipScan: Infinity, npcs: [] });
          if (moving) {
            const v = G.R.fleetMotion(heading, st.wind).vmg;
            st.vel = [v * Math.cos(heading), v * Math.sin(heading)];
          }
          await sea.goCity(hangzhou.id);
          if (!st.path || st.direct || !!st.autoOn !== (speed === 4)) throw Error('항주 항로 설정 실패');
          if (!st.autoOn) st.speed = speed;
          const course = st.path, length = G.Nav.length(course), start = s.stats.distance;
          let turn = 0;
          for (let frame = 0; frame < 1500 && st.path && !st.paused; frame++) {
            const h = s.loc.heading;
            st.frame = 0; sea.update(.05);
            sea.noRender = true;
            turn += Math.abs(G.U.angDiff(h, s.loc.heading));
            if (!G.Hydro.canSail(s.loc.lon, s.loc.lat)) throw Error('통행할 수 없는 위치로 이동');
            if (st.path && st.path !== course) throw Error(JSON.stringify({ lon, lat, type, speed, wind, error: '항로 이탈' }));
          }
          rows.push({ lon, lat, type, speed, wind, arrived: st.pendingPort === hangzhou,
            turn, length, sailed: s.stats.distance - start });
        }
      }
      return rows;
    });
    for (const row of result) {
      assert(row.arrived && row.turn < Math.PI * 2 && row.sailed < row.length * 1.2, JSON.stringify(row));
    }
    assert.deepEqual(errors, []);
    console.log('항주 입항 ' + result.length + '건 통과 · 한 바퀴 선회, 항로 이탈, 콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
