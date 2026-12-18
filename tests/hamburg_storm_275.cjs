/* 제보 275. 함부르크 앞에서 겨울로 넘어가 폭풍을 겪고, 실제로 바다를 눌러 빠져나간다. */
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
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, locale: 'ko-KR' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 90000 });
    const target = [7.65, 54.4];
    const hp = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '함부르크 시험', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 2, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.flags.prologue = true;
      Object.assign(s.settings, { res: .35, music: 0, sound: 0 });
      s.date = { y: 1500, m: 11, d: 30 };
      G.BALANCE.disaster.random = 0;
      G.U.chance = () => false;
      G.Explore.sense = () => [];
      G.Explore.milestones = async () => {};
      G.Pace.ok = () => false;
      G.Game.go('sea', { depart: 44 });
      s.rain.asked = true;
      const scene = G.Scenes.sea, st = scene.runtime();
      const [lon, lat] = G.Hydro.routes().find(r => r.id === 'elbe').pts[2];
      Object.assign(s.loc, { lon, lat, heading: Math.PI });
      Object.assign(st.cam, { lon, lat, zoom: 160 });
      Object.assign(st, { tipScan: Infinity, stormPending: true });
      s.voyage.underway = true;
      if (!await scene.setTarget(7, 54.2, null)) throw Error('11월 항로를 찾지 못했다.');
      scene.update(0);
      const before = s.fleet.ships[0].hp;
      scene.runDay();
      return before;
    });
    for (const words of ['폭풍입니다', '폭풍이 지나갔다']) {
      const dialog = page.locator('.dialog-speech').filter({ hasText: words });
      await dialog.waitFor({ state: 'visible', timeout: 15000 });
      await page.waitForTimeout(await page.evaluate(() => G.FX.dialogPanel.advanceMs + 80));
      await dialog.click();
    }
    await page.waitForFunction(() => !G.UI.busy() && !G.Scenes.sea.runtime().busy);
    const click = await page.evaluate(target => {
      const s = G.Game.state, scene = G.Scenes.sea, st = scene.runtime();
      if (s.date.m !== 12 || !st.storm) throw Error('겨울 폭풍이 발생하지 않았다.');
      st.dayAcc = -1e6;
      scene.update(1 / 30);
      const [x, y] = scene.toScreen(...target), r = G.Game.canvases().overlay.getBoundingClientRect();
      return { hp: s.fleet.ships[0].hp, x: r.left + x * r.width / G.Viewport.width, y: r.top + y * r.height / G.Viewport.height };
    }, target);
    assert(click.hp < hp, '폭풍 피해');
    // 마지막 번개가 대화 뒤까지 남는 순간과 같은 조건에서, 이전 목적지와 다른 지점을 누른다.
    const flash = await page.waitForFunction(({ x, y }) => {
      G.EventFx.flashScreen();
      if (document.querySelector('.eventfx-flash')) return document.elementFromPoint(x, y).className;
    }, click);
    assert.equal(await flash.jsonValue(), 'mapcatch', '번개가 바다 클릭을 가리지 않는다.');
    await page.mouse.click(click.x, click.y);
    await page.waitForFunction(() => !G.Scenes.sea.planningRoute());
    const trip = await page.evaluate(target => {
      const scene = G.Scenes.sea, st = scene.runtime(), l = G.Game.state.loc;
      if (st.navigationBlocked || !st.path || st.paused || st.direct ||
          G.Geo.dist(st.target.lon, st.target.lat, ...target) > .03) {
        throw Error('폭풍 뒤 북해 클릭 실패 ' + JSON.stringify([G.Hydro.lastReason, st.target, st.navigationBlocked]));
      }
      scene.noRender = true;
      let frames = 0;
      while (st.path && !st.paused && ++frames < 1200) {
        const prev = [l.lon, l.lat];
        st.npcs = [];
        scene.update(1 / 30);
        if (!G.Hydro.clear(prev, [l.lon, l.lat])) throw Error('지날 수 없는 곳으로 이동했다.');
      }
      scene.noRender = false;
      scene.update(0);
      return { frames, blocked: st.navigationBlocked, left: G.Geo.dist(l.lon, l.lat, ...target) };
    }, target);
    assert(!trip.blocked && trip.left < .1, JSON.stringify(trip));
    await page.evaluate(async target => {
      const { Game, Hydro, Nav, State, Scenes } = G;
      const elbe = Hydro.routes().find(r => r.id === 'elbe').pts;
      const north = Hydro.routes().find(r => r.id === 'northerndvina').pts[2];
      for (const m of [12, 1, 2, 7]) {
        Game.state.date.m = m;
        if (Hydro.canSail(...north) !== (m === 7)) throw Error('북드비나강 내륙 결빙 ' + m);
        for (const [a, b] of [[elbe[2], target], [target, elbe[2]]]) {
          const line = Nav.seaPath(...a, ...b);
          if (!line || line.slice(1).some((p, i) => !Hydro.clear(line[i], p))) throw Error('엘베강 왕복 ' + m);
        }
      }
      // 겨울 하구 한가운데서 저장한 배도 자리를 옮기지 않고 다시 출발한다.
      Game.state.date.m = 1;
      [Game.state.loc.lon, Game.state.loc.lat] = elbe[0];
      Game.state = State.deserialize(State.serialize());
      Game.go('sea', { fresh: true });
      const l = Game.state.loc;
      if (G.Geo.dist(l.lon, l.lat, ...elbe[0]) > .0001 || !await Scenes.sea.setTarget(...target, null)) {
        throw Error('일지 복원 뒤 엘베강 하구 출발');
      }
    }, target);
    assert.deepEqual(errors, []);
    console.log('겨울 폭풍 뒤 북해 클릭·항해, 엘베강 왕복, 내륙 결빙과 일지 복원 통과', trip);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
