/* 로컬 게임의 영어 수첩, 달성 장면, 인물과 소지품 자료를 확인한다. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

const root = path.resolve(__dirname, '..');
const leftover = /[가-힣⟦⟧]/;
const items = [
  ['regional_medicine_2', 'Chongmyeongtang Decoction', 'restore 40 health'],
  ['tr_polarbear', 'Mounted Polar Bear Head', 'the mother died defending her young'],
  ['r_sasindo', 'Four Guardians Painting', 'four walls of the Great Tomb of Gangseo'],
  ['r_ds_549_proof', "The Ghost Ship's Rusty Compass", 'Compass effect: displays bearing and wind direction.']
];

async function auditGame(page) {
  return await page.evaluate(() => {
    const missing = [];
    function check(id, field, source) {
      if (typeof source !== 'string') return;
      if (/[가-힣⟦⟧]/.test(G.I18N.tx(source))) missing.push([id, field, source]);
    }
    const state = G.Game.state = G.State.newGame({
      name: 'Mara', nation: 'PT', job: 'explorer', age: 22,
      birth: { m: 4, d: 2 }, st: { str: 60, int: 60, mar: 60, cha: 60 },
      sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal'
    });
    state.settings.sound = 0;
    state.settings.music = 0;
    state.settings.autosave = false;
    const groups = [
      [G.MATES, ['name', 'desc']],
      [Object.values(G.HIST_FIG), ['name', 'title', 'desc', 'bio', 'look']],
      [G.BOOKS, ['title', 'desc', 'sample']],
      [G.ACHIEVEMENTS, ['name', 'desc', 'title']],
      [G.ITEMS, ['name', 'desc']],
      [G.DiscoveryProofs.rows, ['name', 'desc']],
      [G.DISCOVERIES, ['proofDesc']]
    ];
    for (const [rows, fields] of groups) {
      for (const row of rows) for (const field of fields) check(row.id, field, row[field]);
    }
    const sceneLines = Object.entries(G.ACHV_EVENTS).flatMap(([id, scene]) =>
      [scene.n, scene.m, scene.p, scene.picTitle, scene.after, scene.cast?.map(row => row[1])]
        .flat().filter(s => typeof s === 'string').map(s => [id, s]));
    for (const [id, line] of sceneLines) check(id, '대사', line);

    const marriage = G.I18N.tx(G.Achieve.get('casanova').desc);
    const config = G.BALANCE.marriageAchievements;
    const cap = G.Wives.maxSpouses();
    const manuscript = G.BOOKS.find(b => b.id === 'b_cook');
    const earlyTitle = G.I18N.tx(manuscript.title);
    const year = state.date.y;
    state.date.y = manuscript.y;
    const printedTitle = G.I18N.tx(manuscript.title);
    state.date.y = year;
    G.Info.open('achv');
    return {
      missing, counts: groups.map(([rows]) => rows.length), scenes: sceneLines.length,
      marriage, config, cap, earlyTitle, printedTitle
    };
  });
}

async function checkItems(page) {
  await page.evaluate(ids => {
    G.Game.state.player.items = ids.map(id => ({ id, n: 1 }));
    G.Info.open('items');
  }, items.map(([id]) => id));
  const inventory = page.locator('.notebook-win[data-tab="items"]');
  for (const [, name, description] of items) {
    const row = inventory.locator('tr').filter({ has: page.getByText(name, { exact: true }) });
    await row.waitFor();
    const text = await row.innerText();
    assert(text.includes(description), name);
    assert.doesNotMatch(text, leftover, name);
  }
  await inventory.locator('.title .x').click();
}

async function checkCatalog(page) {
  const catalog = pathToFileURL(path.join(root, 'catalog.html')).href;
  const samples = [
    ['people', 'Mamadou Ndao', 'winds and currents off the African coast'],
    ['people', 'Shen Heng', 'A chartmaker from Quanzhou'],
    ['people', 'Yun Seo-ha', 'A navigator from Hanyang'],
    ['people', 'Choi Mi-su', 'embassy'],
    ['items', ...items[0].slice(1)],
    ['items', ...items[1].slice(1)],
    ['relics', ...items[2].slice(1)],
    ['relics', ...items[3].slice(1)],
    ['relics', 'Marula Seed Necklace', 'Women of the village wear these on feast days']
  ];
  await page.goto(catalog + '?view=assets#people', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.locator('#tab-people').waitFor({ timeout: 120000 });
  await page.waitForFunction(() => G.I18N.lang === 'en' && document.querySelector('#grid .card'), null, { timeout: 120000 });
  let activeTab = 'people';
  for (const [tab, name, description] of samples) {
    if (activeTab !== tab) {
      await page.locator('#q').fill('');
      if (!await page.locator('#tab-' + tab).isVisible()) {
        await page.locator('#extraCatalog > summary').click();
      }
      await page.locator('#tab-' + tab).click();
      activeTab = tab;
    }
    await page.locator('#q').fill(name);
    const card = page.locator('#grid .card').filter({ has: page.getByText(name, { exact: true }) }).first();
    try {
      await card.click({ timeout: 30000 });
    } catch (error) {
      const state = await page.evaluate(() => ({
        lang: G.I18N.lang,
        selected: document.querySelector('[aria-selected="true"]')?.id,
        query: document.querySelector('#q').value,
        titles: Array.from(document.querySelectorAll('#grid .name')).slice(0, 5).map(el => el.textContent)
      }));
      throw new Error(name + ' · ' + JSON.stringify(state), { cause: error });
    }
    assert.equal(await page.locator('#dTitle').innerText(), name);
    const text = await page.locator('#dBody .d-text').first().innerText();
    assert(text.includes(description), name + ' · ' + text);
    assert.doesNotMatch(text, leftover, name);
    await page.keyboard.press('Escape');
  }
  return samples.length;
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
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'en');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href, {
      waitUntil: 'domcontentloaded', timeout: 120000
    });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && G.I18N.lang === 'en', null, { timeout: 120000 });
    const report = await auditGame(page);
    assert.deepEqual(report.missing, [], '게임 자료');
    assert(report.marriage.includes('ages ' + report.config.youngMin + ' and ' + report.config.youngMax));
    assert(report.marriage.includes('cap of ' + report.cap + ' wives'));
    assert(report.marriage.includes('within ' + report.config.years + ' years'));
    assert.equal(report.earlyTitle, 'Unknown Navigator, Voyages in the Pacific');
    assert.equal(report.printedTitle, 'James Cook, Voyages in the Pacific');

    const notebook = page.locator('.notebook-win[data-tab="achv"] .achv-page');
    const cards = notebook.locator('.market-collections .ac-card');
    assert.equal(await cards.count(), 9);
    for (const card of await cards.all()) await card.locator('summary').click();
    const notebookText = await notebook.innerText();
    assert.doesNotMatch(notebookText, leftover);
    assert.match(notebookText, /Iberian Gold Cross/);
    assert.match(notebookText, /Chongmyeongtang Decoction/);
    assert.match(notebookText, /Confirmed marriage dates/);
    const untranslated = (await notebook.locator('[title], [aria-label]').evaluateAll(els =>
      els.flatMap(el => [el.title, el.getAttribute('aria-label')]).filter(Boolean)))
      .filter(text => leftover.test(text));
    assert.deepEqual(untranslated, [], '수첩 도움말과 접근성 이름');
    await page.locator('.notebook-win .title .x').click();

    await page.evaluate(() => {
      G.Achieve.scene(G.Achieve.get('collect_jewel10')).catch(error => console.error(error));
    });
    const award = page.locator('.achv-pop');
    const speech = page.locator('.dlg .dialog-speech').last();
    await speech.waitFor();
    const lines = [];
    while (!await award.count()) {
      const line = await speech.innerText();
      assert.doesNotMatch(line, leftover);
      lines.push(line);
      assert(lines.length < 24, '수집 업적 장면을 끝까지 넘길 수 있다');
      // 실제 쪽 넘김의 연속 클릭 제한을 지난 뒤 다음 쪽을 연다.
      const pause = await page.evaluate(() => G.FX.dialogPanel.advanceMs || 220);
      await page.waitForTimeout(pause + 40);
      await speech.click();
      await page.waitForFunction(previous => {
        const current = Array.from(document.querySelectorAll('.dlg .dialog-speech')).pop();
        return document.querySelector('.achv-pop') || (current && current.textContent.trim() !== previous.trim());
      }, line);
    }
    for (const line of [
      'Ten different ornaments', 'The accountant closed', "I'm starting to tell", "Let's remember each one"
    ]) assert(lines.join(' ').includes(line), line);
    await award.waitFor();
    assert.doesNotMatch(await award.innerText(), leftover);
    assert.match(await award.innerText(), /First Gleam in the Jewel Box/);
    const accept = await page.evaluate(() => G.I18N.tx('좋다'));
    await page.locator('.win').filter({ has: award }).getByRole('button', { name: accept, exact: true }).click();
    await checkItems(page);
    const catalog = await checkCatalog(page);
    assert.deepEqual(errors, []);
    console.log('동료·인물·책·업적·소지품·증거품 자료·발견물 증거 설명 ' + report.counts.join(' / ') +
      ' · 업적 대사 ' + report.scenes + ' · 수첩 카드 9곳과 달성 창 · 소지품 ' + items.length +
      '칸 · 도감 상세 ' + catalog + '곳 · 콘솔 오류 0');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
