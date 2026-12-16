/* 지도 셰이더 준비 완료 신호를 늦춘다. 새 게임과 이어하기는 도시를 열고 탐험대는 신호를 기다려야 한다.
   node tests/city_start.cjs */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox',
    '--allow-file-access-from-files', '--use-angle=d3d11', '--enable-gpu'] });
  try {
    const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    p.setDefaultTimeout(120000);
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await p.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype, get = proto.getProgramParameter;
      window.pendingMap = 0;
      proto.getProgramParameter = function (program, key) {
        // KHR_parallel_shader_compile의 COMPLETION_STATUS_KHR만 가로챈다.
        if (this.canvas.id === 'world' && key === 0x91B1) { pendingMap++; return false; }
        return get.apply(this, arguments);
      };
      window.finishMap = () => { proto.getProgramParameter = get; };
    });
    await p.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.busy());
    await p.evaluate(async () => {
      await G.Game.ensureGeo();
      G.State.markIntroSeen();
      G.Game.go('create');
      document.querySelector('[data-g="nat"][data-v="PT"]').click();
    });
    await p.fill('#nm', '이강희');
    await p.press('#nm', 'Enter');
    await p.waitForFunction(() => G.Game.sceneName === 'city' && !G.Loader.busy());
    const city = await p.evaluate(async () => {
      const { Game, State } = G, s = Game.state;
      const newCity = s.loc.city;
      const data = State.serialize();
      Game.go('title');
      Game.state = State.deserialize(data);
      await Game.resume();
      return { newCity, home: s.player.home, scene: Game.sceneName, restored: Game.state.loc.city,
        waiting: pendingMap > 0 && !Game.renderer, loading: G.Loader.busy(), geo: Game.geoReady };
    });
    assert(city.waiting && city.geo && !city.loading);
    assert.equal(city.scene, 'city');
    assert.equal(city.newCity, city.home);
    assert.equal(city.restored, city.home);
    const land = await p.evaluate(async () => {
      const { Game, Scenes } = G;
      const args = { from: Game.state.loc.city, mount: { id: 'walk' } };
      const entering = Scenes.city.leaveForLand(args);
      await new Promise(r => setTimeout(r, 100));
      const waited = Game.sceneName === 'city' && !Game.renderer;
      finishMap();
      await entering;
      await Game.sceneShown();
      return { waited, scene: Game.sceneName, mode: Game.state.loc.mode, base: Game.state.loc.base.city,
        warmed: Game.renderer._warmed, lost: Game.renderer.lost, gl: Game.renderer.gl.getError() };
    });
    assert(land.waited && land.warmed && !land.lost && land.gl === 0);
    assert.equal(land.scene, 'land');
    assert.equal(land.mode, 'land');
    assert.equal(land.base, city.home);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ city, land, errors }));
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
