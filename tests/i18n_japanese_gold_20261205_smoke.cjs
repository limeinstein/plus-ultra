/* 황금의 바다 서장부터 결말까지 일본어 대사·선택·수첩을 로컬 게임에서 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

const home = path.resolve(__dirname, '..');
const untranslated = /[가-힣]|\{(?:city|name|year|age|elapsed|goal|worth)\}|⟦|⟧|\$\d/;

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ locale: 'ja-JP', viewport: { width: 1280, height: 900 } });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ja');
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : frame(callback);
    });
    await page.goto(pathToFileURL(path.join(home, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Scenes.title.bootPending, null, { polling: 100, timeout: 120000 });
    assert.equal(await page.evaluate(() => G.I18N.lang), 'ja');
    await page.evaluate(() => { G.Scenes.title.exit(); G.StorySelect.open(); });
    await page.locator('.ss-card').filter({ hasText: 'アドリアーン・ファン・デル・フェルデ' }).click();
    const introduction = await page.locator('.ss-info').innerText();
    assert.match(introduction, /黄金の海/);
    assert.match(introduction, /アドリアーン・ファン・デル・フェルデ/);
    assert.doesNotMatch(introduction, untranslated);
    await page.keyboard.press('Escape');

    await page.evaluate(() => {
      const data = G.GOLD;
      const state = G.State.newGame({ name: data.name, given: data.given, nation: 'PT', job: 'merchant', age: 22,
        birth: { m: 2, d: 20 }, st: { str: 58, int: 82, mar: 52, cha: 86 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      G.Game.state = state;
      state.date = { ...data.start };
      state.player.nation = data.nation;
      state.player.born = { ...data.born };
      state.loc = { mode: 'city', city: data.home };
      const today = G.U.dayIndex(state.date);
      state.gold = { act: 1, prologue: 1, beats: { start: today }, flags: {}, titles: [], startDay: today };
      state.mates = data.mates.map(mate => ({ id: mate.id, role: 'none', loyal: 88, joined: G.U.dateNum(state.date) }));
      state.settings.res = 0.35;
      G.Game.sceneName = 'city';
      G.Game.showLayers(false, false, true);
      G.UI.clearScreen();
      G.UI.hud.hide();
      G.Loader.hide();
    });

    const report = await page.evaluate(async ({ source }) => {
      const data = G.GOLD;
      const state = G.Game.state;
      const rejects = new RegExp(source);
      const missing = new Set();
      const lines = new Set();
      const speakers = new Set();
      const branches = new Map();
      let choices = 0;
      let pages = 0;
      function check(value) {
        for (const original of String(value).split('\f')) {
          const translated = G.I18N.tx(original);
          if (rejects.test(translated)) missing.add(original);
        }
      }
      function dialogue(text, speaker) {
        check(text);
        for (const line of text.split('\f')) { lines.add(line); pages++; }
        if (speaker?.name) { check(speaker.name); speakers.add(speaker.name); }
      }
      const { say, ask } = G.UI;
      try {
        G.UI.say = async (text, speaker) => dialogue(text, speaker);
        for (const [city, year] of [[0, 1630], [177, 1634], [null, 1638]]) {
          state.loc.mode = city === null ? 'sea' : 'city';
          state.loc.city = city;
          state.date = { y: year, m: 5, d: 15 };
          for (const option of [0, 1, 2]) {
            G.UI.ask = async (text, options, speaker) => {
              dialogue(text, speaker);
              options.forEach(({ label }) => check(label));
              const selected = Math.min(option, options.length - 1);
              const picked = branches.get(text) || new Set();
              picked.add(selected);
              branches.set(text, picked);
              choices++;
              return selected;
            };
            await G.GoldSea.play(data.prologue.pro);
            for (const beat of data.beats) await G.GoldSea.play(beat.lines);
          }
        }
      } finally {
        G.UI.say = say;
        G.UI.ask = ask;
        state.loc.mode = 'city';
        state.loc.city = data.home;
        state.date = { ...data.start };
      }

      check(data.title);
      check(data.synopsis);
      for (const mate of data.mates) [mate.name, mate.short, mate.desc].forEach(check);
      for (const [name, description] of Object.values(data.items)) [name, description].forEach(check);
      for (const [name] of Object.values(data.npcs)) check(name);
      for (const beat of data.beats) {
        if (beat.guide) check(beat.guide);
        check(data.titles[beat.id]);
        if (beat.then?.title) check(beat.then.title);
      }
      G.STORY_ART.gold.gallery.forEach(({ title }) => check(title));
      const finaleReadings = [...lines].filter(line => line.startsWith('1634年、アムステルダム。') ||
        line.includes('58歳になった') || line.includes('航海を共にして36年'));
      return { beats: data.beats.length, choices, branches: [...branches.values()].map(set => set.size), pages,
        lines: lines.size, speakers: speakers.size, finaleReadings: finaleReadings.length, missing: [...missing] };
    }, { source: untranslated.source });
    assert.deepEqual(report.missing, []);
    assert.equal(report.beats, 62);
    assert.equal(report.choices, 54);
    assert.deepEqual(report.branches, [2, 2, 2, 2, 3, 2]);
    assert.equal(report.finaleReadings, 3, '결말의 연도·나이·항해 연수');
    console.log('일본어 대사·화자·선택 분기 확인');

    await page.evaluate(() => { G.Info.open('gold'); });
    const notebook = page.locator('.notebook-win');
    const notes = await notebook.innerText();
    assert.match(notes, /純資産/);
    assert.match(notes, /最初の積み荷/);
    const minimum = await page.evaluate(() => G.U.num(G.BALANCE.tradeDeals.min));
    assert(notes.includes(`金貨${minimum}枚以上`));
    assert.doesNotMatch(notes, untranslated);
    await notebook.getByRole('button', { name: /特別イラスト/ }).click();
    const gallery = page.locator('.story-art-gallery');
    assert.match(await gallery.innerText(), /窓辺の約束/);
    assert.doesNotMatch(await gallery.innerText(), untranslated);
    await page.keyboard.press('Escape');
    await notebook.locator('.x').click();
    console.log('일본어 수첩·원화 제목 확인');

    await page.setViewportSize({ width: 960, height: 540 });
    await page.waitForFunction(() => innerWidth === 960 && innerHeight === 540);
    await page.evaluate(() => {
      G.Game.fit();
      const choice = G.GOLD.beats.find(beat => beat.id === 'a13_niels').lines.find(line => line.ask);
      window.goldChoice = G.UI.ask(choice.ask, choice.opts.map(([label], value) => ({ label, value })), G.GoldSea.who('P'));
    });
    const answers = page.locator('.askrow button');
    assert.match(await page.locator('.dialog-speech').innerText(), /奪われた同盟港をどう取り戻すか/);
    assert.equal(await answers.count(), 3);
    assert.match(await answers.nth(0).innerText(), /独占をやめ、自治権を広げる/);
    assert.match(await answers.nth(1).innerText(), /金貨−15,000/);
    assert.match(await answers.nth(2).innerText(), /デンマーク船を締め出す/);
    for (const button of await answers.all()) {
      const box = await button.boundingBox();
      assert(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 960 && box.y + box.height <= 540,
        `${await button.innerText()} ${JSON.stringify(box)}`);
    }
    await answers.last().click();
    assert.equal(await page.evaluate(() => window.goldChoice), 2);
    console.log('960×540에서 세 선택지와 선택 결과 확인');

    for (const titles of [[], ['계약서를 쓴 연인', '교역왕']]) {
      await page.evaluate(titles => {
        G.Game.state.date = { y: 1634, m: 5, d: 15 };
        G.Game.state.gold.titles = titles;
        G.GoldSea.apply({ finale: true }, {});
      }, titles);
      const finale = page.locator('.win').last();
      const ending = await finale.innerText();
      assert.match(ending, /1634年、アムステルダム/);
      assert.match(ending, /黄金の海 — 世界をつなぐ商人/);
      if (titles.length) assert.match(ending, /契約書を交わした恋人たち.*交易王/);
      assert.doesNotMatch(ending, untranslated);
      await finale.getByRole('button', { name: '航海を続ける' }).click();
    }
    const korean = await page.evaluate(() => {
      G.I18N.set('ko', false);
      return G.I18N.tx(G.GOLD.prologue.pro[2][1]);
    });
    assert.match(korean, /뚱뚱하면/);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ ...report, errors }));
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
