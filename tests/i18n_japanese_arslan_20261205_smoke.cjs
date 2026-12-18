/* 돌아오는 배의 값의 일본어 본편·교차 이야기·수첩·술집 단서를 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

const untranslated = /[가-힣⟦⟧]|\$\d|\{\w+\}/;

async function finishDialogue(page) {
  const speech = page.locator('.dialog-speech').last();
  const advanceMs = await page.evaluate(() => G.FX.dialogPanel?.advanceMs || 220);
  for (let step = 0; step < 8 && await speech.isVisible(); step++) {
    await page.waitForTimeout(advanceMs + 40);
    await page.keyboard.press('Enter');
  }
  await speech.waitFor({ state: 'hidden' });
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ locale: 'ja-JP', viewport: { width: 960, height: 540 } });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ja');
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => (callback.name === 'loop' || String(callback).includes('.frameDue(') && String(callback).includes('.scene.update(')) ? 0 : frame(callback);
    });
    const entry = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
    await page.goto(entry, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Scenes.title.bootPending, null, { timeout: 120000 });
    assert.equal(await page.evaluate(() => G.I18N.lang), 'ja');
    const version = await page.evaluate(() => G.Scenes.title.version);
    await page.evaluate(() => { G.Scenes.title.exit(); G.StorySelect.open(); });
    await page.waitForSelector('.ss-stage', { timeout: 120000 });
    await page.locator('.ss-card[data-story="arslan"]').dispatchEvent('click');
    const intro = await page.locator('.ss-info').innerText();
    assert.match(intro, /帰る船の代価/);
    assert.match(intro, /アルスラン・ジェムオール/);
    assert.doesNotMatch(intro, untranslated);
    await page.keyboard.press('Escape');
    console.log('일본어 이야기 선택 확인');

    const summary = await page.evaluate(async source => {
      const { Arslan, ARSLAN: data, StoryArt, UI } = G;
      const state = await Arslan.start();
      state.settings.res = 0.35;
      const story = state.arslan;
      const home = G.CITY_DATA[data.home];
      const invalid = new RegExp(source);
      const missing = new Set(), speakers = new Set();
      const branches = new Map();
      let pages = 0, mainPages = 0, clues = 0, crossings = 0, crossingBranches = 0;
      function check(original, translated = G.I18N.tx(original)) {
        if (original && (!translated || invalid.test(translated))) missing.add(original);
      }
      function checkSpeech(text, who) {
        for (const part of text.split('\f')) { check(part); pages++; }
        for (const speaker of [who, who?.partner]) {
          if (!speaker?.name) continue;
          speakers.add(speaker.name);
          check(speaker.name, G.N(speaker.name));
        }
      }
      function checkClue(lead, id) {
        if (!lead) throw Error('술집 단서 누락: ' + id);
        [lead.label, lead.right, ...lead.text.split('\f')].forEach(value => check(value));
        clues++;
      }
      const { say, ask } = UI;
      const { line, show, end } = StoryArt;
      let pick = 0, crossing = false;
      try {
        UI.say = async (text, who) => checkSpeech(text, who);
        UI.ask = async (text, options, who) => {
          checkSpeech(text, who);
          options.forEach(option => check(option.label));
          const selected = Math.min(pick, options.length - 1);
          if (crossing) crossingBranches++;
          else {
            if (!branches.has(text)) branches.set(text, new Set());
            branches.get(text).add(selected);
          }
          return selected;
        };
        StoryArt.line = StoryArt.end = async () => {};
        StoryArt.show = async () => false;
        for (const [index, stage] of data.prologue.stages.entries()) {
          story.pro = index;
          checkClue(Arslan.tavernLeads(home)[0], stage.id);
          if (stage.next) check('다음 — ' + stage.next);
          check('「' + data.short + '」 — ' + stage.log);
          await Arslan.play(stage.lines, 'pro_' + stage.id);
        }
        await Arslan.play([data.prologue.notYet.depart]);
        state.mates = data.crew.map(id => ({ id, role: 'none', loyal: 88, joined: G.U.dateNum(state.date) }));
        for (const beat of data.beats) {
          const count = Math.max(1, ...beat.lines.map(entry => entry.opts?.length || 0));
          for (pick = 0; pick < count; pick++) await Arslan.play(beat.lines, beat.id);
        }
        await Arslan.play([['P', data.refuse.line], ...data.refuse.after]);
        mainPages = pages;

        crossing = true;
        for (const [mode, scenes] of Object.entries(G.STORY_CROSSINGS)) {
          const previous = state[mode];
          state[mode] = { prologue: true, end: 'done', finale: 1,
            beats: Object.fromEntries(scenes.filter(scene => scene.beat).map(scene => [scene.beat, 1])),
            found: scenes.filter(scene => scene.trace).map(scene => scene.trace),
            crossings: Object.fromEntries(scenes.filter(scene => scene.after).map(scene => [scene.after, true])) };
          try {
            for (pick = 0; pick < 2; pick++) {
              const host = document.createElement('div');
              G.StoryCrossings.page(host, mode);
              for (const cell of host.querySelectorAll('h4, td')) check(cell.textContent);
              for (const scene of scenes) {
                const button = host.querySelector('[data-crossing="' + scene.id + '"]');
                if (!button) throw Error('교차 이야기 누락: ' + scene.id);
                check(button.textContent);
                await button.onclick();
                if (!state[mode].crossings[scene.id]) throw Error('교차 이야기 읽기 기록 누락: ' + scene.id);
              }
            }
            crossings += scenes.length;
          } finally {
            if (previous) state[mode] = previous;
            else delete state[mode];
          }
        }
      } finally {
        UI.say = say;
        UI.ask = ask;
        StoryArt.line = line;
        StoryArt.show = show;
        StoryArt.end = end;
      }
      const now = G.U.dayIndex(state.date);
      story.prologue = 1;
      for (const beat of data.beats.filter(beat => beat.guide)) {
        const prior = data.beats.slice(0, data.beats.indexOf(beat));
        story.beats = Object.fromEntries(['start', ...prior.map(x => x.id)].map(id => [id, now]));
        story.wed = beat.id === 'w_table' ? { ar_firuze: now, ar_gulizar: now } : {};
        story.battleWins = { ...story.beats };
        checkClue(Arslan.tavernLeads(home).find(lead => lead.id === beat.id), beat.id);
      }
      delete story.prologue;
      story.pro = 0;
      story.beats = {};
      story.battleWins = {};

      for (const text of [data.title, data.synopsis, ...Object.values(data.titles), ...Object.values(data.acts),
        ...Object.values(data.items).flat(), ...Object.values(data.tavern).flat(), ...data.mates.map(mate => mate.desc)]) check(text);
      const pictures = G.STORY_ART.arslan;
      [...pictures.gallery, ...pictures.portraits].forEach(picture => check(picture.title));
      for (const beat of data.beats) {
        check(beat.guide);
        if (beat.then?.battle) [beat.then.battle.label, ...beat.then.battle.names].forEach(value => check(value));
      }
      return { stages: data.prologue.stages.length, beats: data.beats.length, pages: mainPages, speakers: speakers.size, clues,
        branches: [...branches.values()].map(set => set.size), crossings, crossingBranches, crossingPages: pages - mainPages,
        missing: [...missing] };
    }, untranslated.source);
    assert.deepEqual(summary.missing, []);
    assert.equal(summary.stages, 4);
    assert.equal(summary.beats, 72);
    assert.deepEqual(summary.branches, [2, 2, 2, 2, 2, 2]);
    assert.equal(summary.crossings, 22);
    assert.equal(summary.crossingBranches, 44);
    console.log('일본어 본편·교차 이야기 대사와 술집 단서 확인');

    await page.evaluate(() => {
      G.Game.sceneName = 'city';
      G.Game.showLayers(false, false, true);
      G.UI.clearScreen();
      G.UI.hud.hide();
      G.Loader.hide();
      G.Info.open('arslan');
    });
    const notebook = page.locator('.notebook-win');
    const notes = await notebook.innerText();
    assert.match(notes, /帰る船の代価/);
    assert.match(notes, /四十人分のパン/);
    assert.doesNotMatch(notes, untranslated);
    await notebook.getByRole('button', { name: /特別イラスト/ }).click();
    const illustrations = await page.locator('.story-art-gallery').innerText();
    assert.match(illustrations, /母の字の長い最後の線/);
    assert.doesNotMatch(illustrations, untranslated);
    await page.keyboard.press('Escape');
    await notebook.locator('.x').click();

    await page.evaluate(() => { G.Arslan.play([G.ARSLAN.prologue.stages[0].lines[0]]); });
    assert.match(await page.locator('.dialog-speech').innerText(), /1491年の冬。イスタンブール、ガラタの借り部屋/);
    await finishDialogue(page);

    for (const [index, response] of [/では一緒に読みましょう/, /司書は預かった文章を正確に読みます/].entries()) {
      await page.evaluate(() => {
        const proposal = G.ARSLAN.beats.find(beat => beat.id === 'w_gulizar').lines.find(line => line.ask);
        G.Arslan.play([proposal]);
      });
      const choices = page.locator('.askrow button');
      await choices.first().waitFor();
      assert.equal(await choices.count(), 2);
      if (index === 1) assert.equal(await page.locator('.askrow .prevtag').innerText(), '前回');
      assert.doesNotMatch((await choices.allInnerTexts()).join(' '), untranslated);
      assert.doesNotMatch(await page.locator('.dialog-speech').innerText(), untranslated);
      await choices.nth(index).click();
      assert.match(await page.locator('.dialog-speech').last().innerText(), response);
      await finishDialogue(page);
    }

    await page.evaluate(() => {
      const state = G.Game.state;
      state.arslan.prologue = 1;
      state.arslan.beats = Object.fromEntries(G.ARSLAN.beats.map(beat => [beat.id, 1]));
      state.arslan.wed = { ar_gulizar: 1 };
      state.arslan.titles = ['노예들의 왕', '돌아오는 배의 선장'];
      state.loc.mode = 'sea';
      G.Arslan.atSea();
    });
    const ending = page.locator('.win').last();
    const finale = await ending.innerText();
    assert.match(finale, /帰る船の代価.*完/);
    assert.match(finale, /1494年.*十九人の仲間/);
    assert.match(finale, /婚約：ニサイ/);
    assert.doesNotMatch(finale, untranslated);
    await ending.getByRole('button', { name: '航海を続ける' }).click();
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ version, ...summary, errors }));
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
