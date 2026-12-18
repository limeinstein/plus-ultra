/* 돌아오는 배의 값의 실제 진행기와 영어 화면을 파일판에서 검사한다. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

const untranslated = /[가-힣]|⟦|⟧|\$\d|\{\w+\}/;

async function run() {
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
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : raf(callback);
    });
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Scenes.title.bootPending, null, { polling: 100, timeout: 120000 });
    await page.evaluate(() => { G.StorySelect.open(); });
    await page.locator('.ss-card[data-story="arslan"]').click();
    const story = page.locator('.ss-info');
    await story.getByText('The Price of Passage Home', { exact: true }).waitFor();
    assert.doesNotMatch(await story.innerText(), untranslated);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');

    const results = await page.evaluate(async () => {
      const d = G.ARSLAN, arslan = G.Arslan, ui = G.UI;
      const missing = new Set();
      const names = new Set();
      const counts = { pages: 0, prompts: 0, options: 0, speakers: 0, resources: 0, leads: 0, crossings: 0 };
      const bad = /[가-힣]|⟦|⟧|\$\d|\{\w+\}/;
      const check = (source, translated) => {
        if (!translated || bad.test(translated)) missing.add(source);
      };
      const text = source => check(source, G.I18N.tx(source));
      const name = source => check(source, G.N(source));
      const resource = source => { if (source) { text(source); counts.resources++; } };
      const speakers = speaker => {
        for (const who of [speaker, speaker.partner]) {
          if (who?.name) { names.add(who.name); counts.speakers++; }
        }
      };
      const s = await arslan.start();
      s.settings.res = 0.35;
      s.mates = d.crew.map(id => ({ id, role: 'none', loyal: 88, joined: G.U.dateNum(s.date) }));
      const [say, ask] = [ui.say, ui.ask];
      const [line, end] = [G.StoryArt.line, G.StoryArt.end];
      let pick = 0;
      const pages = source => {
        for (const part of source.split('\f')) { text(part); counts.pages++; }
      };
      ui.say = async (source, speaker) => { pages(source); speakers(speaker); };
      ui.ask = async (source, options, speaker) => {
        counts.prompts++;
        pages(source);
        speakers(speaker);
        options.forEach(option => { text(option.label); counts.options++; });
        return Math.min(pick, options.length - 1);
      };
      // 화면 연출을 건너뛰고, 진행기의 화자와 선택 분기를 그대로 실행한다.
      G.StoryArt.line = G.StoryArt.end = async () => {};
      try {
        for (const stage of d.prologue.stages) await arslan.play(stage.lines, 'pro_' + stage.id);
        await arslan.play([d.prologue.notYet.depart]);
        await arslan.play(d.refuse.after);
        for (const beat of d.beats) {
          const choices = Math.max(1, ...beat.lines.map(entry => entry.opts?.length || 0));
          for (pick = 0; pick < choices; pick++) await arslan.play(beat.lines, beat.id);
        }
      } finally {
        [ui.say, ui.ask] = [say, ask];
        [G.StoryArt.line, G.StoryArt.end] = [line, end];
      }
      names.forEach(name);
      for (const [label, detail] of Object.values(d.tavern)) { resource(label); resource(detail); }
      for (const [label, detail] of Object.values(d.items)) { name(label); resource(detail); }
      for (const mate of d.mates) { name(mate.name); name(mate.short); resource(mate.desc); }
      for (const beat of d.beats) {
        resource(beat.guide);
        resource(d.titles[beat.id]);
        if (beat.then?.battle) {
          name(beat.then.battle.label);
          beat.then.battle.names.forEach(resource);
        }
      }
      for (const shot of [...G.STORY_ART.arslan.gallery, ...G.STORY_ART.arslan.portraits]) resource(shot.title);
      for (const [mode, scenes] of Object.entries(G.STORY_CROSSINGS)) {
        for (const scene of scenes.filter(scene => mode === 'arslan' || scene.with === 'arslan')) {
          resource(scene.title);
          const checkLines = lines => {
            for (const entry of lines) {
              if (Array.isArray(entry)) entry[1].split('\f').forEach(resource);
              else {
                resource(entry.ask);
                for (const [label, branch] of entry.opts) { resource(label); checkLines(branch); }
              }
            }
          };
          checkLines(scene.lines);
          counts.crossings++;
        }
      }
      const t = s.arslan, home = G.CITY_DATA[d.home], now = G.U.dayIndex(s.date);
      const checkLead = lead => {
        if (!lead) throw new Error('술집 단서가 없습니다.');
        [lead.label, lead.right, ...lead.text.split('\f')].forEach(text);
        counts.leads++;
      };
      for (let i = 0; i < d.prologue.stages.length; i++) {
        t.pro = i;
        checkLead(arslan.tavernLeads(home)[0]);
      }
      t.prologue = 1;
      const guideBeats = d.beats.filter(beat => beat.guide);
      for (const beat of guideBeats) {
        const prior = d.beats.slice(0, d.beats.indexOf(beat));
        t.beats = Object.fromEntries(['start', ...prior.map(x => x.id)].map(id => [id, now]));
        t.wed = beat.id === 'w_table' ? { ar_firuze: now, ar_gulizar: now } : {};
        t.battleWins = { [beat.after[0]]: now };
        checkLead(arslan.tavernLeads(home).find(lead => lead.id === beat.id));
      }
      t.beats = { a5_cairo: now, a4_guild: now };
      t.flags.guild = now;
      t.battleWins = {};
      return { counts, missing: [...missing], beats: d.beats.length, speakers: names.size };
    });
    assert.deepEqual(results.missing, []);

    await page.evaluate(() => {
      G.Scenes.title.exit();
      G.Game.sceneName = 'city';
      G.Game.showLayers(false, false, true);
      G.UI.clearScreen();
      G.UI.hud.hide();
      G.Loader.hide();
      G.Info.open('arslan');
    });
    const notebook = page.locator('.notebook-win');
    await notebook.getByText('The Price of Passage Home', { exact: true }).waitFor();
    assert.doesNotMatch(await notebook.innerText(), untranslated);
    await notebook.getByText('The Man Who Dropped Anchor First', { exact: true }).waitFor();
    await notebook.getByRole('button', { name: /Story Illustrations/ }).click();
    const gallery = page.locator('.story-art-gallery');
    await gallery.getByText("Mother's Long Final Stroke", { exact: true }).waitFor();
    assert.doesNotMatch(await gallery.innerText(), untranslated);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');

    await page.evaluate(() => {
      const beat = G.ARSLAN.beats.find(entry => entry.id === 'a5_storm');
      G.Arslan.play(beat.lines.filter(entry => entry.ask));
    });
    const choice = page.locator('.askrow');
    await choice.getByRole('button', { name: 'Give Mah command' }).waitFor();
    assert.doesNotMatch(await page.locator('.dialog-speech').innerText(), untranslated);
    assert.doesNotMatch(await choice.innerText(), untranslated);
    await choice.getByRole('button', { name: 'Give Mah command' }).click();
    const reply = page.locator('.dialog-speech');
    await reply.waitFor();
    assert.match(await reply.innerText(), /I'll take the helm\./);
    const advanceMs = await page.evaluate(() => G.FX.dialogPanel?.advanceMs || 220);
    for (let i = 0; i < 5 && await page.evaluate(() => G.UI.busy()); i++) {
      await page.waitForTimeout(advanceMs + 20);
      await page.keyboard.press('Enter');
    }
    await page.waitForFunction(() => !G.UI.busy());

    await page.evaluate(() => {
      const t = G.Game.state.arslan;
      t.titles = ['돌아오는 배의 선장'];
      t.wed = { ar_firuze: t.startDay };
      G.Arslan.apply({ finale: true });
    });
    const ending = page.getByText('The Price of Passage Home — The End', { exact: true });
    await ending.waitFor();
    const finale = page.locator('.win').filter({ has: ending });
    assert.doesNotMatch(await finale.innerText(), untranslated);
    await finale.getByRole('button', { name: 'Continue the voyage' }).click();
    assert.deepEqual(errors, []);
    console.log(JSON.stringify(results));
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
