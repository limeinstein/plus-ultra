/* 한양 거리와 항해 미리보기를 떠난 뒤 제독 만들기에 이전 그림이 남지 않아야 한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 950, height: 452 }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('pu.lang', 'ko'));
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded' });
    const title = () => page.waitForFunction(() => G.Game.sceneName === 'title' &&
      document.querySelector('.title-wrap .loading.done') && !G.Loader.busy() && !document.querySelector('.fade-black.on'));
    const newVoyage = page.getByRole('button', { name: 'New Voyage', exact: true });
    const background = () => page.evaluate(() => {
      const ctx = G.Game.sceneCtx(), { width, height } = ctx.canvas;
      const data = ctx.getImageData(0, 0, width, height).data;
      return { width, height, empty: !new Uint32Array(data.buffer).some(Boolean), still: !!G.Game._sceneSrc };
    });
    await title();
    await newVoyage.click();
    const fresh = await background();
    assert(fresh.empty && !fresh.still);
    await page.locator('.create #back').click();
    await title();
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '한양', nation: 'PT', job: 'explorer', age: 22,
        birth: { m: 4, d: 12 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.settings.res = 0.35;
      s.flags.prologue = true;
      s.wangMoon = { met: 1, korea: 0, cool: s.day + 1 }; // 입항 사건을 이미 본 일지로 설정을 바로 연다.
      G.Game.go('city', { cityId: G.CITY_DATA.find(c => c.name === '한양').id, load: true });
    });
    await page.waitForFunction(() => G.Town.active() && !G.Town.hidden() && !G.Scenes.city.isBusy() && !G.UI.busy());
    const street = await background();
    assert(!street.empty && street.width > fresh.width, '넓은 창에 한양 거리를 그린다');
    await page.locator('.bar-settings:visible').click();
    await page.locator('[data-act="title"]').click();
    await page.getByRole('button', { name: '예', exact: true }).click();
    await title();
    const returned = await background();
    await newVoyage.click();
    await page.locator('.create').waitFor();
    const created = await background();
    assert.deepEqual(created, fresh, '거리에서 돌아온 뒤에도 첫 제독 만들기와 배경이 같아야 한다');
    assert.deepEqual(returned, fresh, '타이틀에 도착하면 거리 그림을 비운다');

    await page.locator('.create #back').click();
    await title();
    await page.locator('.title-preview').click();
    assert(!(await background()).empty, '항해 미리보기는 장면에 그린다');
    await page.locator('.title-preview').click();
    await newVoyage.click();
    await page.evaluate(() => G.Game.canvases().scene.dispatchEvent(new Event('contextrestored')));
    assert.deepEqual(await background(), fresh, '미리보기와 그림 장치 복구 뒤에도 제독 만들기는 깨끗하다');
    assert.deepEqual(errors, []);
    console.log('한양 → 설정 → 타이틀 → 제독 만들기, 미리보기 복귀 및 그림 장치 복구 통과. 페이지·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
