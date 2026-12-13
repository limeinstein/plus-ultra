/* 상륙한 배의 해도 표식을 마을 방문과 일지 복원 뒤에도 같은 정박 좌표에서 찾는다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({channel: 'chrome', executablePath: process.env.BROWSER_EXE,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']});
  try {
    const page = await browser.newPage({viewport: {width: 960, height: 540}});
    page.setDefaultTimeout(120000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Scenes.title.bootPending && !G.Loader.shown());
    const ship = await page.evaluate(async () => {
      const s = G.State.newGame({name: '정박지 시험', nation: 'PT', job: 'explorer', age: 24,
        birth: {m: 1, d: 1}, st: {str: 60, int: 60, mar: 60, cha: 60}, sk: {}, lg: [], diff: 'easy'});
      Object.assign(s.settings, {res: .35, sound: 0, music: 0});
      s.flags.prologue = true;
      await G.Game.ensureGeo(); await G.Game.prepareRenderer();
      const base = G.Nav.nearestSea(-9.46, 38.71, 12);
      const shore = G.Scenes.land.landPoint(...base);
      G.Game.go('land', {landing: {lon: shore[0], lat: shore[1], shipLon: base[0], shipLat: base[1], shipHeading: 1}});
      return base;
    });
    const chart = page.locator('.chartview');
    const button = chart.getByRole('button', {name: '내 배'});
    async function openLandChart() {
      await page.waitForFunction(() => G.Game.sceneName === 'land' && !G.Scenes.land.runtime().busy && !G.UI.busy());
      await page.keyboard.press('m');
      await chart.waitFor();
    }
    async function checkMark() {
      assert(await chart.evaluate((el, ship) => {
        const {view} = el._cv, cv = el.querySelector('.cv-map'), ctx = cv.getContext('2d');
        const scale = cv.width / view.span, x = cv.width / 2 + (ship[0] - view.lon) * scale;
        const y = cv.height / 2 - (ship[1] - view.lat) * scale;
        const {radius, tip} = G.FX.chart.mooredShip;
        const pixels = ctx.getImageData(Math.round(x - radius), Math.round(y - tip - 2 * radius), 2 * radius, 2 * radius).data;
        let navy = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] < 40 && pixels[i+2] > pixels[i] + 45 && pixels[i+3] > 240) navy++;
        }
        return navy > 200;
      }, ship), '정박 좌표에 진한 남색 배가 그려진다');
    }
    await openLandChart();
    await checkMark();
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      const s = G.Game.state, town = G.CITY_DATA[s.player.home];
      [s.loc.lon, s.loc.lat] = G.Scenes.land.landPoint(town.lon, town.lat);
      // 도시 입장 뒤에 차례로 열리는 소식 대화만 넘긴다.
      G.UI.say = async () => {};
      G.Scenes.land.refreshBar();
    });
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => G.Game.state.loc.mode === 'city' && G.Game.state.loc.via === 'land' && !G.Scenes.city.isBusy());
    await page.evaluate(() => { G.Info.open('map'); });
    await button.click();
    await checkMark();
    await page.keyboard.press('Escape');
    await page.evaluate(async () => {
      if (!(await G.State.saveAsync(1)).ok) throw Error('도시 일지 기록 실패');
      const s = G.Game.state = await G.State.loadAsync(1);
      G.Game.go('land', {resumeFrom: s.loc.city});
    });
    await openLandChart();
    await checkMark();
    await chart.evaluate(el => { el._cv.view.lon = 75; el._cv.redraw(); });
    await button.click();
    assert.deepEqual(await chart.evaluate(el => [el._cv.view.lon, el._cv.view.lat]), ship);
    await checkMark();
    await page.keyboard.press('Escape');
    await page.evaluate(ship => {
      const l = G.Game.state.loc;
      [l.lon, l.lat] = G.Scenes.land.landPoint(...ship);
      G.Scenes.land.refreshBar();
    }, ship);
    await page.getByRole('button', {name: '배에 승선'}).click();
    await page.waitForFunction(() => G.Game.sceneName === 'sea');
    await page.evaluate(() => { G.Info.open('map'); });
    await chart.waitFor();
    assert.equal(await button.count(), 0, '다시 승선하면 정박 표식이 사라진다');
    await page.keyboard.press('Escape');
    await page.evaluate(() => G.Game.go('land', {from: G.Game.state.player.home}));
    await openLandChart();
    assert.equal(await button.count(), 0, '성문에서 출발한 새 탐험에 지난 상륙 지점이 남지 않는다');
    assert.deepEqual(errors, []);
    console.log('통과 · M키 해도의 정박 표식, 마을 방문·저장 복원, 내 배로 이동, 재승선과 새 탐험, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
