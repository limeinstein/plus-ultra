/* 항해·육상 탐험의 휠 잠금과 시야 단추, 설정 창, 새로고침 뒤 복원을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    const journal = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '시야', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35;
      s.flags.prologue = true;
      return G.State.serialize();
    });
    const field = page.locator('.zoom-lock input');
    const setting = page.locator('#display-wheel-lock');
    async function preview(name) {
      if (!process.env.WHEEL_LOCK_OUT) return;
      await page.waitForFunction(() => !G.Img.busy());
      await page.evaluate(() => { for (let i = 0; i < 6; i++) G.Game.scene.update(0); });
      await page.waitForFunction(() => !G.Img.busy());
      const missing = await page.evaluate(() => G.Img.list('').filter(k =>
        !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
      await page.screenshot({ path: path.join(process.env.WHEEL_LOCK_OUT, name + '.png') });
    }
    const target = () => page.evaluate(() => {
      const c = G.Game.scene.runtime().cam;
      return c.zoomT || c.zoom;
    });
    async function wheel(...moves) {
      const prevented = await page.locator('.mapcatch').evaluate((el, moves) => moves.every(([deltaX, deltaY, deltaMode = 0]) =>
        !el.dispatchEvent(new WheelEvent('wheel', { deltaX, deltaY, deltaMode, bubbles: true, cancelable: true }))), moves);
      assert.ok(prevented);
      return target();
    }
    async function mouseWheel(deltaY) {
      await page.mouse.move(480, 270);
      await page.locator('.mapcatch').evaluate(el => {
        delete el.dataset.wheelSeen;
        el.addEventListener('wheel', e => { el.dataset.wheelSeen = String(e.isTrusted && e.defaultPrevented); }, { once: true });
      });
      await page.mouse.wheel(0, deltaY);
      await page.locator('.mapcatch[data-wheel-seen="true"]').waitFor();
      return target();
    }
    async function enter(scene) {
      await page.evaluate(scene => {
        G.Game.go(scene, scene === 'sea' ? { depart: 0 } : { from: 0 });
        for (let i = 0; i < 4; i++) G.Game.scene.update(1 / 30);
      }, scene);
      await page.waitForFunction(() => !G.Loader.busy() && !G.UI.busy() && !G.Game.scene.runtime().busy);
      await field.waitFor({ state: 'attached' });
    }
    for (const scene of ['sea', 'land']) {
      if (scene === 'land') await page.evaluate(() => G.Game.setUiSize('max'));
      await enter(scene);
      const start = await target();
      assert.equal(await field.isChecked(), scene === 'land');
      if (scene === 'sea') {
        assert.equal(await wheel([40, 0], [-50, 1], [0, 0]), start);
        assert.ok(Math.abs(await wheel([0, -100]) - start * 1.15) < .001);
        assert.ok(Math.abs(await wheel([0, 100]) - start) < .001);
        await field.check();
      }
      assert.ok(await field.evaluate(el => el.parentNode.scrollWidth <= el.parentNode.clientWidth + 1));
      await page.mouse.move(480, 270);
      await preview(scene);
      const locked = await target();
      assert.equal(await mouseWheel(-120), locked);
      assert.equal(await wheel([0, -.5], [0, -100], [0, -1, 1], [2, -10]), locked);
      assert.equal(await wheel([0, 120], [0, 4], [0, .25]), locked);
      const buttons = scene === 'sea' ? ['[data-zoom-action="in"]', '[data-zoom-action="out"]']
        : ['[data-land-action="zoomIn"]', '[data-land-action="zoomOut"]'];
      await page.locator(buttons[0]).click();
      assert.ok(await target() > locked);
      await page.locator(buttons[1]).click();
      assert.ok(Math.abs(await target() - locked) < .001);
      await page.keyboard.press('Equal');
      assert.ok(await target() > locked);
      await page.keyboard.press('Minus');
      assert.ok(Math.abs(await target() - locked) < .001);
      await page.locator('.mapcatch').evaluate(el => {
        const finger = (identifier, clientX) => new Touch({ identifier, clientX, clientY: 200, target: el });
        for (const [type, x] of [['touchstart', 300], ['touchmove', 320], ['touchend', 0]]) {
          const touches = x ? [finger(1, 200), finger(2, x)] : [];
          el.dispatchEvent(new TouchEvent(type, { touches, cancelable: true }));
        }
      });
      assert.ok(Math.abs(await target() - locked * 1.2) < .001);
      await page.locator('.bar-settings').click();
      assert.ok(await setting.isChecked());
      if (scene === 'sea') await preview('settings');
      await setting.uncheck();
      assert.equal(await field.isChecked(), false);
      await page.keyboard.press('Escape');
      assert.ok(await mouseWheel(120) < locked * 1.2);
      await field.press('Space');
      assert.ok(await field.isChecked());
    }
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title' && !G.Loader.busy());
    await page.getByRole('button', { name: 'Display & Fonts' }).click();
    assert.ok(await setting.isChecked());
    await page.keyboard.press('Escape');
    await setting.waitFor({ state: 'detached' });
    await page.evaluate(async raw => { await G.Game.ensureGeo(); G.Game.state = G.State.deserialize(raw); }, journal);
    await enter('sea');
    assert.ok(await field.isChecked());
    const before = await target();
    assert.equal(await wheel([0, -120]), before);
    await field.uncheck();
    assert.ok(await wheel([0, -120]) > before);
    assert.deepEqual(errors, []);
    console.log('항해·탐험 휠 잠금, 단추·키·두 손가락, 설정과 일지 복원 통과. 페이지·콘솔 오류 0건.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
