/* 간체·번체로 아르슬란의 대사와 선택지, 도시 후견인, 새 항해 문구를 확인한다. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

const root = path.resolve(__dirname, '..');
const game = pathToFileURL(path.join(root, 'index.html')).href;
const catalog = pathToFileURL(path.join(root, 'catalog.html')).href;

async function open(context, url, errors) {
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  return page;
}

async function finishDialogue(page) {
  const speech = page.locator('.dialog-speech').last();
  for (let pageNumber = 0; pageNumber < 10 && await speech.isVisible(); pageNumber++) {
    await page.waitForTimeout(280); // 게임의 대사 넘김 간격이 지난 다음에 입력한다.
    await page.keyboard.press('Enter');
  }
  await speech.waitFor({ state: 'hidden', timeout: 3000 });
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    for (const [lang, title, hanja] of [
      ['zh-Hans', '归船的代价', '汉阳财税赞助人'],
      ['zh-Hant', '歸船的代價', '漢陽財稅贊助人']
    ]) {
      const errors = [];
      const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
      await context.addInitScript(lang => {
        localStorage.setItem('pu.lang', lang);
        const frame = requestAnimationFrame.bind(window);
        window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : frame(cb);
      }, lang);
      const page = await open(context, game, errors);
      await page.waitForFunction(() => G.Game.sceneName === 'title' && !G.Scenes.title.bootPending, null, { polling: 100, timeout: 120000 });
      assert.equal(await page.evaluate(lang => G.I18N.lang === lang && G.I18N.ready(lang), lang), true);

      await page.evaluate(() => { G.StorySelect.open(); });
      await page.locator('.ss-card[data-story=arslan]').click();
      const info = page.locator('.ss-synopsis');
      await info.waitFor();
      assert.equal(await page.locator('.ss-heading h3').innerText(), title);
      assert.doesNotMatch(await info.innerText(), /[가-힣]/);
      assert.doesNotMatch(await page.locator('.ss-party').innerText(), /[가-힣]/);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');

      const checked = await page.evaluate(() => {
        const D = G.ARSLAN, I = G.I18N;
        const readings = [];
        function check(text) {
          if (!/[가-힣]/.test(text)) return;
          const translated = I.tr(text, true);
          if (!translated || /[가-힣⟦⟧]/.test(translated)) readings.push(text);
        }
        let choices = 0;
        function checkLines(lines) {
          for (const line of lines) {
            if (Array.isArray(line)) {
              const [speaker, text] = line;
              const who = speaker.replace(/^\?/, '');
              if (who !== 'N') check(G.Arslan.who(who).name);
              text.split('\f').forEach(check);
            } else {
              check(line.ask);
              for (const [label, next] of line.opts) {
                choices++;
                check(label);
                if (next) checkLines(next);
              }
            }
          }
        }
        const stages = D.prologue.stages;
        for (const section of [...stages, ...D.beats]) {
          for (const text of [section.guide, section.next, section.log].filter(Boolean)) check(text);
          checkLines(section.lines);
          if (section.then?.title) check(section.then.title);
          if (section.then?.battle) {
            const battle = section.then.battle;
            [battle.label, ...(battle.names || [])].filter(Boolean).forEach(check);
          }
        }
        const shots = G.STORY_ART.arslan;
        const checklist = [
          ...Object.values(D.titles), ...Object.values(D.acts), ...Object.values(D.items).flat(),
          ...Object.values(D.tavern).flat(), ...D.mates.map(m => m.desc),
          ...[...shots.gallery, ...shots.portraits].map(shot => shot.title)
        ];
        checklist.forEach(check);
        const patrons = G.SPONSORS.filter(sp => sp.cityPatron);
        for (const sp of patrons) [sp.title, sp.place, ...sp.holders.map(h => h[2])].forEach(check);
        [
          '이 도시의 말과 제독 일행이 하는 수준 — 제독 본인 모름 · 일행 보통 (루카 카타네오가 통역 — 황동색 점)',
          '교역왕 집계 권역 · 유럽 · 한 번의 매각에서 이익 777,777닢 이상 필요',
          '항해 배속 ×5',
          '西南풍',
          '동경 30.3∼36.4도, 북위 35.4∼37도 범위의 바다에서 항해하며 하루를 넘겨 보게.',
          '서경 128∼180도, 남위 4∼26도 또는 동경 150∼180도, 남위 4∼26도 범위의 바다에서 항해하며 하루를 넘겨 보게.',
          '시의회에서 맡길 일이 있습니다. 시 참사회 접견실로 와 주십시오.',
          '아드리안, 암스테르담 시의회에서 그대에게 맡길 일이 있소. 그 일을 해내면 그대에게 항해 부관(Luitenant)의 직함을 드리겠소.',
          '시의회에 후추 10통 납품 (10/20).',
          '시의회에서 그대의 공을 인정했소. 오늘부로 그대를 함대 총제독으로 임명하오. 이 임명장을 받으시오.'
        ].forEach(check);
        return { missing: [...new Set(readings)], stages: stages.length, beats: D.beats.length, choices, patrons: patrons.length,
          title: G.N(G.SPONSOR.local_hanyang_treasury.title) };
      });
      assert.deepEqual(checked, { missing: [], stages: 4, beats: 72, choices: 12, patrons: 42, title: hanja }, lang);

      await page.evaluate(async () => {
        await G.Arslan.start();
        G.Scenes.title.exit();
        G.Arslan.play([G.ARSLAN.prologue.stages[0].lines[0]]);
      });
      const firstLine = page.locator('.dialog-speech').last();
      await firstLine.waitFor();
      assert.match(await firstLine.innerText(), /^1491年冬/);
      await finishDialogue(page);

      for (const pick of [0, 1]) {
        await page.evaluate(() => {
          const proposal = G.ARSLAN.beats.find(b => b.id === 'w_gulizar').lines.find(line => line.ask);
          window.testProposal = G.Arslan.play([proposal]);
        });
        const options = page.locator('.askrow button');
        await options.first().waitFor();
        assert.equal(await options.count(), 2);
        assert.doesNotMatch((await options.allInnerTexts()).join(' '), /[가-힣]/);
        await options.nth(pick).click();
        const speech = page.locator('.dialog-speech').last();
        await speech.waitFor();
        const response = await speech.innerText();
        assert.doesNotMatch(response, /[가-힣]/);
        assert.match(response, pick === 0 ? /一起[读讀]/ : /管理[员員]/);
        await finishDialogue(page);
        await page.evaluate(() => window.testProposal);
      }

      const crossings = await page.evaluate(async () => {
        const state = G.Game.state;
        const { say, ask } = G.UI;
        const { show, end } = G.StoryArt;
        const missing = new Set();
        let scenes = 0, choices = 0, pages = 0, pick = 0;
        function check(text) {
          if (text && /[가-힣⟦⟧]/.test(G.I18N.tx(text))) missing.add(text);
        }
        function checkSpeech(text, who) {
          for (const part of text.split('\f')) { check(part); pages++; }
          check(who?.name);
        }
        try {
          G.UI.say = async (text, who) => checkSpeech(text, who);
          G.UI.ask = async (text, options, who) => {
            checkSpeech(text, who);
            for (const option of options) check(option.label);
            choices++;
            return pick;
          };
          G.StoryArt.show = async () => false;
          G.StoryArt.end = async () => {};
          for (const [mode, list] of Object.entries(G.STORY_CROSSINGS)) {
            const before = state[mode];
            state[mode] = {
              prologue: true, end: 'done', finale: 1,
              beats: Object.fromEntries(list.filter(scene => scene.beat).map(scene => [scene.beat, 1])),
              found: list.filter(scene => scene.trace).map(scene => scene.trace),
              crossings: Object.fromEntries(list.filter(scene => scene.after).map(scene => [scene.after, true]))
            };
            try {
              for (pick = 0; pick < 2; pick++) {
                const host = document.createElement('div');
                G.StoryCrossings.page(host, mode);
                for (const el of host.querySelectorAll('h4, td')) check(el.textContent);
                for (const scene of list) {
                  const button = host.querySelector('[data-crossing="' + scene.id + '"]');
                  if (!button) throw Error('교차 이야기 누락: ' + scene.id);
                  check(button.textContent);
                  await button.onclick();
                  if (!state[mode].crossings[scene.id]) throw Error('교차 이야기 읽기 기록 누락: ' + scene.id);
                }
              }
              scenes += list.length;
            } finally {
              if (before) state[mode] = before;
              else delete state[mode];
            }
          }
        } finally {
          Object.assign(G.UI, { say, ask });
          Object.assign(G.StoryArt, { show, end });
        }
        return { scenes, choices, pages, missing: [...missing] };
      });
      assert.deepEqual(crossings, { scenes: 22, choices: 44, pages: 321, missing: [] }, lang + ' 교차 이야기');

      await page.evaluate(() => {
        const s = G.Game.state;
        s.arslan.prologue = 1;
        s.arslan.beats = Object.fromEntries(G.ARSLAN.beats.map(beat => [beat.id, 1]));
        s.arslan.wed = { ar_gulizar: 1 };
        s.arslan.titles = ['노예들의 왕', '돌아오는 배의 선장'];
        s.loc.mode = 'sea';
        G.Arslan.atSea();
      });
      const ending = page.locator('.win').last();
      await ending.waitFor();
      const endingText = await ending.innerText();
      assert.match(endingText, /1494年/);
      assert.match(endingText, /十九名/);
      assert.doesNotMatch(endingText, /[가-힣⟦⟧{}]/);
      await ending.getByRole('button').last().click();

      const book = await open(context, catalog, errors);
      await book.waitForFunction(lang => G.I18N.lang === lang && G.I18N.ready(lang), lang);
      assert.equal(await book.evaluate(() => G.N('돌아오는 배의 값')), title);
      assert.deepEqual(errors, [], lang + ' 콘솔 오류');
      console.log(lang + ' · 서장 4장면, 사건 72개, 교차 이야기 22개·선택 경로 44개, 후견 자리 42곳, 실제 청혼 양쪽과 종막, 도감 통과 · 콘솔 오류 0');
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
