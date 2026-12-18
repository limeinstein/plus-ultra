/* 비자고스 제도 안팎의 항해와 아프리카 대서양 연안의 조선소를 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']
  });
  try {
    const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    p.on('pageerror', e => errors.push(e.stack));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
    await p.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await p.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader?.shown?.(), null, { timeout: 100000 });
    await p.evaluate(async () => {
      const s = G.State.newGame({ name: '항해 시험', nation: 'PT', job: 'explorer', age: 25, birth: { m: 1, d: 1 },
        st: { str: 60, int: 62, mar: 58, cha: 64 }, sk: { nav: 2, survey: 2, ops: 1 }, lg: G.LANGS.map(() => 3), diff: 'normal' });
      Object.assign(s.settings, { res: .35, autosave: false, music: 0, sound: 0 });
      s.date = { y: 1502, m: 7, d: 8 };
      s.player.gold = 100000;
      s.fleet.ships = ['물결', '등대', '갈매기', '바람', '바다'].map(name => G.R.newShip('carrack', name));
      s.fleet.crew = 330;
      await G.Game.ensureGeo();
      // 바다에서 저장한 일지를 읽고, 전에는 남쪽으로 돌아가던 물길에서 서쪽으로 나간다.
      Object.assign(s.loc, { mode: 'sea', lon: -15.63, lat: 11.35, heading: Math.PI });
      G.Game.state = G.State.deserialize(G.State.serialize());
      G.Game.go('sea', { fresh: true });
      G.Game.scene.update(1 / 30);
    });
    // 반복 시험은 그리기만 생략한다.
    const sea = fs.readFileSync(path.join(root, 'js/scenes/sea.js'), 'utf8');
    await p.addScriptTag({ content: sea.replace('    render(dt);', '') });
    const voyages = await p.evaluate(async () => {
      const { Game, Geo, Hydro, Scenes: { sea } } = G, s = Game.state;
      if (Geo.dist(s.loc.lon, s.loc.lat, -15.63, 11.35) > .001) throw Error('승선 위치 변경');
      for (const pos of [[-16, 11.55], [-16.13, 11.13], [-15.78, 11.21]]) {
        if (!Geo.isLand(...pos) || Hydro.canSail(...pos)) throw Error('섬을 통과함 ' + pos);
      }
      let count = 0;
      async function sail(a, b, speed, mode) {
        const heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
        Object.assign(s.loc, { lon: a[0], lat: a[1], heading });
        Game.go('sea', { fresh: true });
        const st = sea.runtime();
        st.speed = speed;
        st.dayAcc = -1e6;  // 항해 중 무작위로 일어나는 사건은 제외한다.
        if (mode === '항구') {
          if (!s.known.includes(91)) s.known.push(91);
          await sea.goCity(91);
        } else if (mode === '직진') sea.takeCourse(heading);
        else if (!await sea.setTarget(...b, null) || st.direct || st.path.length !== 2) throw Error('우회 ' + JSON.stringify(st.path));
        let closest = Infinity;
        for (let i = 0; i < 1200 && !st.paused && (st.path || st.dirCrs != null); i++) {
          st.npcs = []; st.frame = 0;
          sea.update(1 / 30);
          if (!Hydro.canSail(s.loc.lon, s.loc.lat)) throw Error('좌초 ' + JSON.stringify(s.loc));
          closest = Math.min(closest, Geo.dist(s.loc.lon, s.loc.lat, ...b));
          if (mode === '직진' && closest < .05) break;
        }
        if (mode === '항구' ? st.pendingPort !== G.CITY_DATA[91] : closest >= .1) {
          throw Error('미도착 ' + JSON.stringify({ a, b, speed, mode, closest, loc: s.loc }));
        }
        count++;
      }
      const passages = [
        [[-15.63, 11.35], [-16.35, 11.35]],  // 섬 사이
        [[-16.35, 11.70], [-15.70, 11.70]],  // 북쪽
        [[-15.54, 11.70], [-15.54, 10.90]]   // 동쪽
      ];
      for (const [a, b] of passages) {
        if (!Hydro.clear(a, b)) throw Error('막힌 물길 ' + a);
        for (const [from, to] of [[a, b], [b, a]]) {
          await sail(from, to, 1, '직진');
          await sail(from, to, 4, '목적지');
        }
      }
      for (const a of [[-16.09, 11.66], [-15.95, 11.31], [-15.55, 11]]) {
        await sail(a, G.CITY_DATA[91].dock.slice().reverse(), 4, '항구');
      }
      return count;
    });
    console.log('비자고스 제도 통과와 시에라리온 입항', voyages, '회');
    await p.evaluate(() => {
      const { UI, Town, R, CITY_DATA: cities } = G;
      UI.say = UI.talk = async () => {};
      Town.focusOn = async () => {};
      for (const id of [89, 90, 92, 99, 102, 103]) {
        if (R.facilities(cities[id]).shipyard) throw Error('뜻하지 않은 조선소 ' + cities[id].name);
      }
      if (R.cityExists(cities[97], { y: 1481 }) || !R.cityExists(cities[97], { y: 1482 })) throw Error('산호르헤 개항 시점');
    });
    for (const id of [91, 97, 100, 101]) {
      const expected = await p.evaluate(id => {
        const { Game, R, Ships, Scenes: { city: C } } = G, s = Game.state, c = G.CITY_DATA[id], yard = C.B.shipyard;
        if (!R.facilities(c).shipyard || Ships.tech(c) !== 1 || !yard.types(c).includes('barca') || yard.locked(c, 'barca')) {
          throw Error(c.name + ' 조선소 및 건조 목록');
        }
        s.fleet.ships[0].hp -= 8;
        s.fleet.ships[1].hp -= 4;
        Game.go('city', { cityId: id, load: true, arrivalHour: 12 });
        return s.player.gold - s.fleet.ships.reduce((sum, sh) => sum + yard.repairCost(sh, c), 0);
      }, id);
      await p.waitForFunction(() => G.Town.active() && !G.Scenes.city.isBusy() && !G.UI.busy());
      await p.evaluate(() => G.Scenes.city.update(0));
      await p.locator('.town-menu .items > *').filter({ hasText: '조선소' }).click();
      await p.locator('.building-menu .items > *').filter({ hasText: '수리' }).click();
      await p.locator('.win .choice').filter({ hasText: '전부 수리' }).click();
      await p.waitForFunction(() => !G.Scenes.city.isBusy() && G.Game.state.fleet.ships.every(sh => sh.hp === sh.maxHp));
      assert.equal(await p.evaluate(() => G.Game.state.player.gold), expected);
      console.log(await p.evaluate(() => G.Scenes.city.city().name), '수리 및 결제 통과');
    }
    assert.deepEqual(errors, []);
    console.log('콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
