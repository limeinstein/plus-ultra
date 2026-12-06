
/* 실제 도감에서 갱신한 발견물 이름·설명·단서·증거품의 영어 표시를 확인한다. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

async function auditDiscoveries(page, label) {
  const result = await page.evaluate(() => {
    const missing = [];
    for (const disc of G.DISCOVERIES) {
      for (const field of ['name', 'desc', 'hint', 'evidence']) {
        if (disc[field] && /[가-힣⟦⟧]/.test(G.I18N.tx(disc[field]))) {
          missing.push([disc.id, field, disc[field]]);
        }
      }
    }
    return { count: G.DISCOVERIES.length, missing };
  });
  assert.deepEqual(result.missing, [], label);
  return result.count;
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => { localStorage.setItem('pu.lang', 'en'); });
    const file = pathToFileURL(path.join(__dirname, '..', 'catalog.html')).href;
    await page.goto(file + '?view=player&all=1#discoveries', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => G.I18N.lang === 'en' && document.querySelector('.card[data-uid^="discoveries:"]'), null, { timeout: 120000 });
    const catalog = await auditDiscoveries(page, '도감 자료');
    const samples = [
      ['Antarctic Icebirds'],
      ['Lake Pergusa'],
      ['Rock-Hewn Churches of Lalibela', 'Lalibela Church Survey Sketches'],
      ['Geirangerfjord', 'Geirangerfjord Terrain Notes'],
      ['Baltic Ice Roads', 'Chart of the Baltic Ice Roads'],
      ['Santa Claus Village'],
      ['Gwanggaeto Stele', 'Gwanggaeto Stele Survey Sketches'],
      ['Kiyomizu-dera', 'Kiyomizu-dera Survey Sketches'],
      ['Jikji'],
      ['Tulum', 'Tulum Survey Sketches'],
      ['Port Royal', 'Chart of Port Royal'],
      ['Cinchona Bark'],
      ['Mosque–Cathedral of Córdoba', 'Mosque–Cathedral of Córdoba Survey Sketches'],
      ['Wieliczka Salt Mine', 'Wieliczka Salt Mine Survey Sketches'],
      ['Rialto Bridge', 'Rialto Bridge Survey Sketches'],
      ['Fort Jesus', 'Fort Jesus Survey Sketches'],
      ['Danakil Depression', 'Danakil Depression Terrain Notes'],
      ['Imam Square', 'Imam Square Survey Sketches'],
      ['Dambulla Cave Temple', 'Dambulla Cave Temple Survey Sketches'],
      ['Registan Square', 'Registan Square Survey Sketches'],
      ['Bagan', 'Bagan Survey Sketches']
    ];
    for (const [title, evidence] of samples) {
      await page.locator('#q').fill(title);
      const card = page.locator('#grid .card').filter({ has: page.getByText(title, { exact: true }) });
      try {
        await page.waitForFunction(title => Array.from(document.querySelectorAll('#grid .card .name')).some(el => el.textContent === title), title, { polling: 100, timeout: 120000 });
        await card.click();
      } catch (error) {
        const state = await page.evaluate(() => ({ query: document.querySelector('#q').value, results: document.querySelector('#resultCount').textContent, titles: Array.from(document.querySelectorAll('#grid .name')).slice(0, 5).map(el => el.textContent) }));
        throw new Error(title + ' · ' + JSON.stringify(state) + '\n' + errors.join('\n'), { cause: error });
      }
      assert.equal(await page.locator('#dTitle').innerText(), title);
      const sections = await page.locator('#dBody .d-text').allTextContents();
      assert(sections.length >= 2, title + ' 설명과 단서');
      for (const section of sections) assert.doesNotMatch(section, /[가-힣⟦⟧]/, title);
      if (evidence) assert((await page.locator('#dBody').innerText()).includes(evidence), title + ' 증거품');
      await page.keyboard.press('Escape');
    }
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && G.I18N.lang === 'en', null, { timeout: 120000 });
    const game = await auditDiscoveries(page, '게임 자료');
    assert.deepEqual(errors, []);
    console.log('발견 자료 게임 ' + game + '종 · 도감 ' + catalog + '종 · 도감 상세 ' + samples.length + '곳 · 콘솔 오류 0');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

