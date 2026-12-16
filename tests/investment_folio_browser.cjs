/* 교역소의 투자 단추에서 장부를 열고 출자·공사·배당을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const lang = process.env.LOGH_INVEST_LANG || 'ko';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, locale: lang === 'ko' ? 'ko-KR' : lang });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text() + ' ' + message.location().url); });
    if (lang !== 'ko') await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(lang => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => {
        const body = String(callback);
        const gameLoop = callback.name === 'loop' || (body.includes('.frameDue(') && body.includes('.scene.update('));
        return window.__freezeInvestmentTest && gameLoop ? 0 : raf(callback);
      };
      localStorage.setItem('pu.lang', lang);
    }, lang);
    const url = process.env.LOGH_GAME_URL || pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 120000, polling: 100 })
      .catch(error => { throw new Error([error.message, ...errors].join('\n')); });
    assert.equal(await page.evaluate(() => G.I18N.lang), lang);
    const labels = await page.evaluate(() => Object.fromEntries([
      '투자', '품목 확장 계획', '출자한다', '결정', '그만둔다', '확장한다', '돌아간다', '배당을 받는다', '항해 수첩'
    ].map(text => [text, G.T(text)])));
    const build = await page.evaluate(() => ({ version: G.Scenes.title.version, channel: window.PU_WEB_CHANNEL || 'stable' }));
    if (process.env.LOGH_VERSION) assert.equal(build.version, process.env.LOGH_VERSION);
    assert.equal(build.channel, process.env.LOGH_CHANNEL || 'stable');

    await page.evaluate(async () => {
      window.__freezeInvestmentTest = true;
      await G.Game.ensureGeo();
      const state = G.Game.state = G.State.newGame({
        name: 'Admiral Silva', nation: 'PT', job: 'merchant', age: 30, birth: { m: 1, d: 1 },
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
    const trade = page.locator('.cmdmenu .cmd', { hasText: labels['투자'] }).first();
    for (let step = 0; step < 240 && !await trade.isVisible(); step++) {
      await page.evaluate(() => G.Scenes.city.update(1 / 30));
      if (await page.locator('.dlg').isVisible()) await page.keyboard.press('Enter');
      await page.waitForTimeout(80);
    }
    await trade.click({ timeout: 10000 });

    const book = page.locator('.invest-book');
    const foot = label => book.locator('.foot').getByRole('button', { name: labels[label], exact: true });
    const button = label => page.getByRole('button', { name: labels[label], exact: true });
    const untranslated = new Set();
    async function checkTranslation(panel) {
      if (lang === 'ko') return;
      const strings = await panel.evaluate(el => [el.innerText, ...Array.from(el.querySelectorAll('[aria-label]'), item => item.getAttribute('aria-label'))]);
      for (const text of strings.flatMap(text => text.split('\n'))) {
        if (/[가-힣⟦⟧]/.test(text)) untranslated.add(text);
      }
    }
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
    assert.ok(await book.getByText(labels['품목 확장 계획'], { exact: true }).isVisible());
    await checkTranslation(book);

    const before = await cash();
    await foot('출자한다').click();
    const payment = page.locator('.nfield');
    await payment.waitFor();
    const amount = Number(await payment.inputValue());
    if (lang !== 'ko') await checkTranslation(page.locator('.win').filter({ has: payment }));
    await button('결정').click();
    await book.waitFor();
    assert.equal(await cash(), before - amount);
    assert.equal(await page.evaluate(() => G.R.investLv(0)), 1);
    assert.equal(await book.locator('[data-invest-project]:disabled').count(), 0);

    for (const key of ['production', 'warehouse', 'distribution']) {
      const cost = await page.evaluate(key => G.R.projectCost(G.CITY_DATA[0], key), key);
      const balance = await cash();
      await project(key).click();
      await button('그만둔다').waitFor();
      if (lang !== 'ko') await checkTranslation(page.locator('.win').filter({ has: button('그만둔다') }));
      await button('그만둔다').click();
      await book.waitFor();
      assert.equal(await cash(), balance);
      await project(key).click();
      await button('확장한다').click();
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
    await checkTranslation(book);

    const screens = [];
    for (const [width, height, columns] of [[960, 540, 2], [390, 640, 1]]) {
      await page.setViewportSize({ width, height });
      // 창 크기를 바꾸면 다음 화면에서 장부의 축척을 다시 맞춘다.
      await page.waitForFunction(() => document.querySelector('.invest-book').getBoundingClientRect().right <= innerWidth,
        null, { timeout: 5000 });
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
    // 창 전체가 축소되어 한 화면에 들어오면 스크롤 없이도 도시 사업이 보인다.
    const works = book.locator('[data-invest-section="works"]');
    await page.waitForFunction(() => {
      const content = document.querySelector('.invest-book .content');
      const section = content.querySelector('[data-invest-section="works"]').getBoundingClientRect();
      const box = content.getBoundingClientRect();
      return section.top >= box.top - 1 && section.bottom <= box.bottom + 1;
    }, null, { timeout: 5000 });
    assert.ok(await works.isVisible());
    await page.keyboard.press('Escape');
    await book.waitFor({ state: 'hidden' });
    await page.setViewportSize({ width: 960, height: 540 });
    await page.locator('.bld-notebook').click();
    const ordinary = page.locator('.notebook-win:not(.invest-book)');
    await ordinary.waitFor();
    assert.ok(await ordinary.getByText(labels['항해 수첩'], { exact: true }).isVisible());
    assert.equal(await ordinary.locator('.nb-titleplate svg').count(), 2);
    await page.keyboard.press('Escape');
    await ordinary.waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
    assert.deepEqual([...untranslated], [], '투자 장부에 남은 한국어');
    console.log(JSON.stringify({ ...build, lang, screens, images: images.map(image => image[1]), checks: '출자·시설 3종·공사 취소·배당·일반 수첩·콘솔 오류 0' }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
