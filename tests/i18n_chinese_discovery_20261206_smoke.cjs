/* 중국어 발견물 도감의 자료와 상세 화면을 확인한다. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

const catalog = pathToFileURL(path.resolve(__dirname, '../catalog.html')).href + '?view=player&all=1#discoveries';
const locales = ['zh-Hans', 'zh-Hant'];
const ids = ['ds_083', 'azoresridge', 'santa_village', 'ds_669', 'ds_803', 'mu', 'ds_730'];

async function checkCatalog(browser, lang) {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(lang => localStorage.setItem('pu.lang', lang), lang);
    await page.goto(catalog, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(lang => G.I18N.lang === lang && G.DISCOVERIES.length, lang);
    await page.locator('#tab-discoveries').click();

    const registry = await page.evaluate(() => {
      const missing = [];
      for (const discovery of G.DISCOVERIES) {
        for (const field of ['name', 'desc', 'hint', 'evidence']) {
          if (/[가-힣⟦⟧]/.test(G.I18N.tx(discovery[field]))) missing.push([discovery.id, field]);
        }
      }
      return { count: G.DISCOVERIES.length, missing };
    });
    assert.ok(registry.count > 1600, '발견물 자료가 모두 등록되어야 한다');
    assert.deepEqual(registry.missing, [], lang + ' 발견물 자료 누락');

    for (const id of ids) {
      const expected = await page.evaluate(id => {
        const d = G.DISC[id];
        const desc = G.I18N.tx(d.desc);
        return { name: G.I18N.tx(d.name), desc, query: desc.split(/[。！？]/)[0] };
      }, id);
      const count = await page.locator('#resultCount').textContent();
      await page.locator('#q').fill(expected.query);
      await page.waitForFunction(count => document.querySelector('#resultCount').textContent !== count, count);
      await page.locator('#grid .card').filter({ hasText: expected.name }).first().click();

      const detail = page.locator('#detail[open]');
      assert.equal(await detail.locator('#dTitle').textContent(), expected.name);
      assert.equal(await detail.locator('.d-text').first().textContent(), expected.desc);
      assert.doesNotMatch(await detail.locator('#dBody').innerText(), /[가-힣⟦⟧]/, lang + ' ' + id);
      await page.evaluate(() => document.querySelector('#detail').close());
      await page.locator('#q').fill('');
      await page.waitForFunction(count => document.querySelector('#resultCount').textContent === count, count);
    }
    assert.deepEqual(errors, [], lang + ' 콘솔 오류');
    console.log(lang + ' · 발견물 ' + registry.count + '개 · 설명 검색·상세 ' + ids.length + '곳 · 콘솔 오류 0');
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    for (const locale of locales) await checkCatalog(browser, locale);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
