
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
    await page.waitForFunction(() => G.I18N.lang === 'en' && document.querySelector('.card[data-uid^="discoveries:"]'), null, { polling: 100, timeout: 120000 });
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
      try {
        const uid = await (await page.waitForFunction(title => Array.from(document.querySelectorAll('#grid .card .name'))
          .find(el => el.textContent === title)?.closest('.card').dataset.uid, title, { polling: 100, timeout: 120000 })).jsonValue();
        await page.locator('#grid .card[data-uid=' + JSON.stringify(uid) + ']').click({ timeout: 120000 });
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
    await page.goto(file + '?view=assets&all=1#discoveries', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => G.I18N.lang === 'en' && document.querySelector('.card[data-uid^="discoveries:"]'), null, { polling: 100, timeout: 120000 });
    await page.locator('#grid .card').filter({ has: page.getByText('Tulum', { exact: true }) }).click({ timeout: 120000 });
    const artCommand = page.locator('#dBody .d-text code').filter({ hasText: 'python tools/images.py' });
    assert.equal(await artCommand.count(), 1);
    assert.equal(await artCommand.locator('..').innerText(), 'The game checks the paths in order from top to bottom. Add your file, then run python tools/images.py.');

    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && G.I18N.lang === 'en', null, { polling: 100, timeout: 120000 });
    const game = await auditDiscoveries(page, '게임 자료');
    const observations = await page.evaluate(() => {
      const missing = [];
      const counts = {};
      for (const [key, table] of Object.entries({ facts: G.DISC_FACTS, family: G.DISC_FAM, kin: G.DISC_KIN })) {
        counts[key] = 0;
        for (const [id, rows] of Object.entries(table)) {
          for (const text of key === 'family' ? rows : rows.flatMap(row => row.slice(1))) {
            if (typeof text !== 'string' || !text) continue;
            counts[key]++;
            if (/[가-힣⟦⟧]/.test(G.I18N.tx(text))) missing.push([key, id, text]);
          }
        }
      }
      const littleOne = G.FamVoice.line(G.DISC.antpeople, { kind: 'kid', age: 3 });
      const penguinFact = G.DISC_FACTS.antpeople.find(row => row[0] === 'ops');
      const naturalist = G.DiscVoice.conv(penguinFact.slice(1), 'sp');
      return { missing, counts, littleOne, naturalist };
    });
    assert.deepEqual(observations.missing, [], '특기 관찰·동행 가족·인연 대사');
    assert.match(observations.littleOne, /^Daddy, the birds are waddling/);
    assert.match(observations.naturalist, /slide down on their bellies/);

    const sightings = await page.evaluate(() => {
      const s = G.Game.state = G.State.newGame({
        name: 'Mara', nation: 'PT', job: 'explorer', age: 26, birth: { m: 4, d: 2 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal'
      });
      const port = G.CITY_DATA.find(c => G.cityName(c) === 'Lisbon');
      s.seaMonsters = { v: 1, checked: G.U.dateNum(s.date), entries: {} };
      return Object.keys(G.SEA_MONSTERS).map((id, i) => {
        const angle = Math.PI * i / 4;
        const e = { id, active: true, lon: port.lon + Math.cos(angle) * 0.2, lat: port.lat + Math.sin(angle) * 0.2 };
        const inactive = G.Disc.hintText(G.DISC[id]);
        s.seaMonsters.entries[id] = e;
        return { inactive, active: G.Disc.hintText(G.DISC[id]), news: G.SeaMonsters.newsText(port, e) };
      });
    });
    const directions = ['east', 'northeast', 'north', 'northwest', 'west', 'southwest', 'south', 'southeast'];
    for (const [i, sighting] of sightings.entries()) {
      for (const line of Object.values(sighting)) assert.doesNotMatch(line, /[가-힣⟦⟧]|\{\w+\}/);
      assert.match(sighting.inactive, /No recent sightings/);
      assert.match(sighting.active, /Current sightings:.*Last seen in the waters.*\(\d+\.\d°[NS], \d+\.\d°[EW]\)/);
      assert(sighting.news.includes('the waters ' + directions[i % 8] + ' of this port'));
    }
    assert.deepEqual(errors, []);
    console.log('발견 자료 게임 ' + game + '종 · 도감 ' + catalog + '종 · 도감 상세 ' + samples.length +
      '곳과 그림 경로 안내 · 실시간 목격 단서 ' + sightings.length + '종 · 콘솔 오류 0');
    console.log('특기 관찰 ' + observations.counts.facts + '줄 · 동행 가족 ' + observations.counts.family + '줄 · 인연 ' + observations.counts.kin + '줄');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

