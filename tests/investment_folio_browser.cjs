/* 교역소의 투자 단추에서 장부를 열고 출자·공사·배당을 확인한다. */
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
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, locale: 'ko-KR' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text() + ' ' + message.location().url); });
    await page.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => {
        const body = String(callback);
        const gameLoop = callback.name === 'loop' || (body.includes('.frameDue(') && body.includes('.scene.update('));
        return window.__freezeInvestmentTest && gameLoop ? 0 : raf(callback);
      };
      localStorage.setItem('pu.lang', 'ko');
    });
    const url = process.env.LOGH_GAME_URL || pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 120000, polling: 100 });
    const build = await page.evaluate(() => ({ version: G.Scenes.title.version, channel: window.PU_WEB_CHANNEL || 'stable' }));
    if (process.env.LOGH_VERSION) assert.equal(build.version, process.env.LOGH_VERSION);
    assert.equal(build.channel, process.env.LOGH_CHANNEL || 'stable');

    await page.evaluate(async () => {
      window.__freezeInvestmentTest = true;
      await G.Game.ensureGeo();
      const state = G.Game.state = G.State.newGame({
        name: '투자 장부 시험', nation: 'PT', job: 'merchant', age: 30, birth: { m: 1, d: 1 },
        st: { str: 65, int: 65, mar: 65, cha: 65 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal'
      });
      const city = G.CITY_DATA[0];
      state.loc = { mode: 'city', city: city.id, lon: city.lon, lat: city.lat };
      state.player.gold = 500000;
      state.settings.res = 0.35;
      state.settings.autosave = false;
      await Promise.all(['ui/notebook/folio', 'ui/dialogue/nameplate'].map(key => G.Img.load(key)));
      G.Game.go('city', { cityId: city.id, load: true });
    });
    await page.waitForFunction(() => G.Game.sceneName === 'city' && !G.Scenes.city.isBusy() && !G.UI.busy(), null, { timeout: 60000, polling: 100 });
    await page.evaluate(() => { G.Scenes.city.visit('trade'); });
    const trade = page.locator('.cmdmenu .cmd', { hasText: '투자' }).first();
    for (let step = 0; step < 240 && !await trade.isVisible(); step++) {
      await page.evaluate(() => G.Scenes.city.update(1 / 30));
      if (await page.locator('.dlg').isVisible()) await page.keyboard.press('Enter');
      await page.waitForTimeout(80);
    }
    await trade.click({ timeout: 10000 });

    const book = page.locator('.invest-book');
    const foot = label => book.getByRole('button', { name: label, exact: true });
    const project = key => book.locator('[data-invest-project="' + key + '"]');
    const cash = () => page.evaluate(() => G.Game.state.player.gold);
    await book.waitFor();
    const images = await book.locator('.nb-paper img, .nb-plaque-art img').evaluateAll(async elements => {
      await Promise.all(elements.map(image => image.decode()));
      return elements.map(image => [image.naturalWidth, image.src]);
    });
    assert.deepEqual(images.map(image => image[0]), [1585, 2172]);
    if (process.env.LOGH_COMMIT) for (const [, src] of images) {
      assert.ok(src.startsWith('https://raw.githubusercontent.com/limeinstein/plus-ultra/' + process.env.LOGH_COMMIT + '/images/'), src);
    }
    assert.equal(await book.locator('.invest-works li').count(), 3);
    assert.equal(await book.locator('[data-invest-project]:disabled').count(), 3);
    assert.ok(await book.getByText('품목 확장 계획', { exact: true }).isVisible());

    const before = await cash();
    await foot('출자한다').click();
    const payment = page.locator('.nfield');
    await payment.waitFor();
    const amount = Number(await payment.inputValue());
    await page.getByRole('button', { name: '결정', exact: true }).click();
    await book.waitFor();
    assert.equal(await cash(), before - amount);
    assert.equal(await page.evaluate(() => G.R.investLv(0)), 1);
    assert.equal(await book.locator('[data-invest-project]:disabled').count(), 0);

    for (const key of ['production', 'warehouse', 'distribution']) {
      const cost = await page.evaluate(key => G.R.projectCost(G.CITY_DATA[0], key), key);
      const balance = await cash();
      await project(key).click();
      await page.getByRole('button', { name: '그만둔다', exact: true }).click();
      await book.waitFor();
      assert.equal(await cash(), balance);
      await project(key).click();
      await page.getByRole('button', { name: '확장한다', exact: true }).click();
      await book.waitFor();
      assert.equal(await cash(), balance - cost);
      assert.equal(await page.evaluate(key => G.R.projectLv(G.CITY_DATA[0], key), key), 1);
    }
    await foot('돌아간다').click();
    await page.evaluate(() => { G.R.invest(0).div = 480.5; });
    await trade.click();
    let balance = await cash();
    await foot('배당을 받는다').click();
    await book.waitFor();
    assert.equal(await cash(), balance + 480);
    assert.equal(await page.evaluate(() => G.R.invest(0).div), 0.5);
    balance = await cash();
    await foot('배당을 받는다').click();
    await book.waitFor();
    assert.equal(await cash(), balance);

    const screens = [];
    for (const [width, height, columns] of [[960, 540, 2], [390, 640, 1]]) {
      await page.setViewportSize({ width, height });
      const layout = await book.evaluate(el => {
        const content = el.querySelector('.content');
        const spread = el.querySelector('.invest-spread');
        return {
          columns: getComputedStyle(spread).gridTemplateColumns.split(' ').length,
          width: content.clientWidth, scroll: content.scrollWidth, right: el.getBoundingClientRect().right
        };
      });
      assert.equal(layout.columns, columns, JSON.stringify(layout));
      assert.ok(layout.scroll <= layout.width + 1 && layout.right <= width, JSON.stringify(layout));
      screens.push(width);
      if (process.env.LOGH_SHOT) {
        await page.waitForFunction(() => !G.Img.busy(), null, { timeout: 60000, polling: 100 });
        const missing = await page.evaluate(() =>
          G.Img.list('').filter(key => !G.Img.has(key) && !(G.PORTRAIT_REJECTED_HALVES || {})[key]).map(key => G.Img.file(key)));
        assert.equal(missing.length, 0, JSON.stringify(missing.slice(0, 12)));
        await page.screenshot({ path: process.env.LOGH_SHOT + '-' + width + '.png' });
      }
    }
    await book.locator('[data-invest-page="works"]').click();
    assert.ok(await book.locator('.content').evaluate(el => el.scrollTop > 0));
    await page.keyboard.press('Escape');
    await book.waitFor({ state: 'hidden' });
    await page.setViewportSize({ width: 960, height: 540 });
    await page.locator('.bld-notebook').click();
    const ordinary = page.locator('.notebook-win:not(.invest-book)');
    await ordinary.waitFor();
    assert.ok(await ordinary.getByText('항해 수첩', { exact: true }).isVisible());
    assert.equal(await ordinary.locator('.nb-titleplate svg').count(), 2);
    await page.keyboard.press('Escape');
    await ordinary.waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ ...build, screens, images: images.map(image => image[1]), checks: '출자·시설 3종·공사 취소·배당·일반 수첩·콘솔 오류 0' }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
