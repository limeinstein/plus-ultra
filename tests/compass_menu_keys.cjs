/* 타이틀 원화와 바늘, 상태·설정에 따른 메뉴 단축키를 실제 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '나침반', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35; s.flags.prologue = true;
      G.Game.go('sea', { depart: 0 });
      const r = G.Scenes.sea.runtime();
      s.loc.lon = -11; s.loc.lat = 38; s.loc.heading = Math.PI;
      r.cam.lon = s.loc.lon; r.cam.lat = s.loc.lat;
      r.wind = { dir: .5, spd: .6 }; r.windVis = { ...r.wind };
      if (r.vfx) r.vfx.sendoff = null;
      await G.Img.load('title-sand');
      window.tick = () => { for (let i = 0; i < 12; i++) G.Game.scene.update(.0001); };
      window.tick();
    });
    const hint = selector => page.locator(selector).getAttribute('data-key-hint');
    const badge = selector => page.locator(selector).evaluate(el => getComputedStyle(el, '::after').content);
    const sea = id => '[data-sea-action="' + id + '"]';
    assert.equal(await hint(sea('pause')), 'SPACE');
    assert.equal(await hint(sea('port')), 'ENTER');
    assert.equal(await hint(sea('settings')), null);
    assert.equal(await hint(sea('follow')), 'Shift');
    assert.deepEqual(await page.locator('.sb-speed-dial .opt').evaluateAll(bs => bs.map(b => b.dataset.keyHint)), ['`', '1', '2', '3']);
    const compass = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = c.height = 260;
      const ctx = c.getContext('2d'), calls = [], bearing = [];
      const draw = ctx.drawImage.bind(ctx), print = ctx.fillText.bind(ctx);
      ctx.drawImage = (image, ...args) => {
        const m = ctx.getTransform();
        calls.push([image === G.Img.get('title-sand') ? '원화' : image.className, Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI)]);
        draw(image, ...args);
      };
      ctx.fillText = (s, ...args) => { bearing.push(s); print(s, ...args); };
      G.SeaInstruments.compass(c, Math.PI / 2, Math.PI);
      return { calls, bearing };
    });
    assert.deepEqual(compass.calls, [['원화', 0], ['title-hand title-hand-minute', 0], ['title-hand title-hand-hour', -90], ['원화', 0]]);
    assert.deepEqual(compass.bearing, ['270°']);
    if (process.env.COMPASS_PREVIEW) {
      await page.waitForFunction(() => !G.Img.busy());
      assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k])), []);
      await page.screenshot({ path: process.env.COMPASS_PREVIEW });
    }
    await page.waitForFunction(() => !G.Loader.busy() && !G.UI.busy());
    const zoomTarget = () => page.evaluate(() => {
      const cam = G.Scenes.sea.runtime().cam;
      return cam.zoomT || cam.zoom;
    });
    for (const action of ['in', 'out']) assert.equal(await hint('[data-zoom-action="' + action + '"]'), null);
    const zoomStart = await zoomTarget();
    await page.locator('[data-zoom-action="in"]').click();
    assert.ok(await zoomTarget() > zoomStart);
    await page.locator('[data-zoom-action="out"]').click();
    assert.ok(Math.abs(await zoomTarget() - zoomStart) < .0001);
    await page.keyboard.press('=');
    assert.ok(await zoomTarget() > zoomStart);
    await page.keyboard.press('-');
    assert.ok(Math.abs(await zoomTarget() - zoomStart) < .0001);
    await page.locator(sea('settings')).click();
    const showKeys = page.getByRole('checkbox', { name: '단축키 표시' });
    assert.ok(await showKeys.isChecked());
    assert.match(await badge(sea('chart')), /M/);
    await showKeys.uncheck();
    assert.equal(await badge(sea('chart')), 'none');
    assert.equal(await page.locator(sea('chart')).getAttribute('aria-keyshortcuts'), 'M');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Digit3');
    assert.equal(await page.evaluate(() => G.Scenes.sea.runtime().speed), 4);
    await page.keyboard.press('Shift');
    assert.equal(await page.evaluate(() => G.Ctrl.follow()), true);
    assert.equal(await hint(sea('follow')), 'Shift');
    await page.keyboard.press('n'); await page.locator('.notebook-win').waitFor();
    assert.equal(await page.locator('.nb-key').isVisible(), false);
    await page.keyboard.press('n'); await page.locator('.notebook-win').waitFor({ state: 'detached' });
    await page.evaluate(() => {
      const s = G.Game.state.settings;
      G.Keys.bind(s, 'notebook', 'KeyJ'); G.Keys.bind(s, 'nb_fleet', 'KeyK');
      G.Keys.bind(s, 'speed3', 'Digit4'); G.Keys.clear(s, 'seaLand');
    });
    assert.equal(await hint(sea('notebook')), 'J');
    assert.equal(await hint(sea('land')), null);
    assert.equal(await hint('.opt[data-speed="4"]'), '4');
    await page.keyboard.press('k'); await page.locator('.notebook-win[data-tab="fleet"]').waitFor();
    assert.equal(await hint('.tabs [data-k="fleet"]'), 'K');
    await page.keyboard.press('j'); await page.locator('.notebook-win').waitFor({ state: 'detached' });
    await page.evaluate(() => { G.Keys.reset(G.Game.state.settings); G.Scenes.sea.halt(); window.tick(); });
    assert.equal(await hint(sea('land')), 'L');
    assert.equal(await hint(sea('pause')), null);
    await page.keyboard.press('f'); await page.locator('.mg-fishing').waitFor();
    assert.equal(await hint('.modal-back .foot .navy'), 'SPACE / ENTER');
    await page.keyboard.press('Escape'); await page.locator('.mg-fishing').waitFor({ state: 'detached' });
    await page.evaluate(() => G.Game.go('land', { from: 0 }));
    await page.locator('.land-command-bridge').waitFor();
    for (const action of ['zoomIn', 'zoomOut']) assert.equal(await hint('[data-land-action="' + action + '"]'), null);
    assert.equal(await badge('[data-land-action="chart"]'), 'none');
    assert.equal(await hint('[data-land-action="chart"]'), 'M');
    assert.equal(await hint('[data-land-action="notebook"]'), 'N');
    assert.equal(await hint('[data-land-action="camp"]'), null);
    await page.evaluate(() => { G.UI.number({ title: '수량', max: 10 }); });
    await page.locator('input.nfield').focus();
    assert.equal(await hint('.modal-back .foot .navy'), 'ENTER');
    await page.keyboard.press('Enter'); await page.locator('input.nfield').waitFor({ state: 'detached' });
    await page.evaluate(() => { G.Guidebook.open(); });
    await page.locator('.gb-win').waitFor();
    assert.equal(await hint('.gb-win .foot [data-key-actions="right"]'), '→');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { G.StorySelect.open(); });
    await page.locator('.ss-atlas').waitFor();
    assert.equal(await hint('.ss-next'), 'PageDown');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { G.Games.pz.cube({}, 1); });
    await page.locator('.cube-win').waitFor();
    assert.equal(await hint('.cube-win .foot button:first-child'), 'Z / Backspace');
    await page.locator('.cube-win .foot button:last-child').click();
    await page.evaluate(() => { G.OlympianApostles.melody(); });
    assert.deepEqual(await page.locator('.olympian-notes button').evaluateAll(bs => bs.map(b => b.dataset.keyHint)), ['1', '2', '3', '4', '5']);
    await page.locator('.modal-back .foot button').click();
    await page.evaluate(() => { G.Games.landWar({ enemy: { kind: 'bandit', n: 30 }, party: 35, terr: 'grass' }); });
    assert.equal(await hint('.lw-main .lw-go'), 'ENTER / SPACE');
    await page.evaluate(() => G.Games._landDebug.close());
    await page.evaluate(() => G.Game.go('battle', { npc: { kind: 'pirate', n: 2 } }));
    const pause = '.sailbar [data-key-actions="KeyP"]';
    assert.equal(await hint(pause), 'P');
    await page.keyboard.press('p');
    assert.equal(await hint(pause), 'P');
    await page.evaluate(() => { G.Games.duel({ name: '검객', look: 'pirate', skill: 1, mar: 50 }, { place: 'tavern' }); });
    await page.locator('.rd-moves').waitFor({ state: 'attached' });
    assert.match(await page.locator('.rd-moves button').first().textContent(), /^0 /);
    assert.equal(await page.locator('.st-btn .shortcut-label').first().isVisible(), false);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    await page.evaluate(() => { G.Display.open(); });
    assert.equal(await showKeys.isChecked(), false);
    assert.equal(await badge('.modal-back .foot .navy'), 'none');
    await showKeys.check();
    assert.match(await badge('.modal-back .foot .navy'), /ENTER/);
    assert.deepEqual(errors, []);
    console.log('통과: 나침반·메뉴 단축키·시야 조작, 표기 켜기·끄기와 재실행 뒤 복원, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
