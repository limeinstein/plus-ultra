/* 간체·번체 발견 이야기의 진입, 동료 지문, 가족 편지, 재방문을 확인한다. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

const game = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const locales = ['zh-Hans', 'zh-Hant'];
const lastDiscovery = 'welwitschia';
const leftover = /[가-힣⟦⟧]|\{(?:actor|parent|parentCasual|sibling|port|days)\}/;

async function checkStories(browser, lang) {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(lang => {
      localStorage.setItem('pu.lang', lang);
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : frame(callback);
    }, lang);
    await page.goto(game, { waitUntil: 'domcontentloaded', timeout: 120000 });
    try {
      await page.waitForFunction(lang => window.G?.Game?.sceneName === 'title' && G.I18N.lang === lang, lang, { polling: 100, timeout: 120000 });
    } catch (error) {
      const ready = await page.evaluate(() => ({ scene: window.G?.Game?.sceneName, lang: window.G?.I18N?.lang }));
      throw new Error(lang + ' 제목 화면 대기 실패 ' + JSON.stringify({ ready, errors }), { cause: error });
    }

    const report = await page.evaluate(lastDiscovery => {
      const DS = G.DiscStories, messages = [], plans = [], observations = new Set();
      const allIds = Object.keys(G.DISC_STORIES);
      const end = allIds.indexOf(lastDiscovery);
      if (end === -1) throw Error('검사할 원고를 찾지 못함: ' + lastDiscovery);
      const ids = allIds.slice(0, end + 1);
      const s = G.Game.state = G.State.newGame({
        name: 'Mara', g: 'f', nation: 'PT', job: 'explorer', age: 26,
        birth: { m: 4, d: 2 }, st: { str: 60, int: 60, mar: 60, cha: 60 },
        sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal'
      });
      s.mates = [];
      s.settings.sound = 0;
      s.settings.music = 0;
      s.settings.autosave = false;
      s.settings.banter = true;
      s.date = { y: 1603, m: 1, d: 1 };
      s.voyage = { from: 0, startDay: s.day - 12 };
      const text = s => messages.push(G.I18N.tx(s));
      function check(plan) {
        if (!plan) throw Error('발견 이야기를 만들지 못했다');
        for (const line of plan.lines) {
          text(line.text);
          text(line.speaker.name || '');
        }
        return plan.kind;
      }

      for (const id of ids) {
        const d = G.DISC[id];
        if (!d || !DS.enabled(d)) throw Error('중국어 발견 이야기가 준비되지 않음: ' + id);
        const scenes = G.DISC_STORIES[id].scenarios, kinds = [];
        for (let visit = 0; visit <= scenes.length + 1; visit++) {
          const plan = DS.plan(d);
          kinds.push(check(plan));
          if (plan.kind === 'recall') break;
          DS.commit(plan);
        }
        const first = scenes.some(scene => scene.chorus) ? 'chorus' : 'deck';
        if (kinds[0] !== first || kinds.at(-1) !== 'recall') throw Error('첫 발견·재방문 갈래가 다름: ' + id);
        plans.push(...kinds);
        for (const scene of scenes) {
          if (scene.family) text(DS.familyText(scene, { kind: scene.family.kind }));
          if (scene.family?.husband) text(DS.familyText(scene, { kind: '남편' }));
        }
      }

      delete s.discStory;
      const canyon = G.DISC.canyon;
      const artist = G.MATES.find(m => DS.role({ id: m.id }) === '예술가');
      s.mates = [{ id: artist.id, role: 'nav', loyal: 90 }];
      const named = DS.plan(canyon);
      check(named);
      const actor = G.N(artist.name);
      const namedLine = named.lines.some(line => line.text.startsWith(actor + '在崖'));
      s.mates = [{ id: 'rocco', role: 'first', loyal: 90 }];
      const deputy = check(DS.plan(canyon));
      s.settings.banter = false;
      const optedOut = !DS.enabled(canyon);
      s.settings.banter = true;
      s.mates = [{ id: 'zhang_fei', role: 'nav' }, { id: 'zhuge_liang', role: 'surveyor' }];
      const related = DS.plan(G.DISC.greatwall);
      check(related);
      const relatedCast = related.lines.filter(line => line.id).map(line => line.id);
      for (const d of G.DISCOVERIES) {
        for (const skill of ['art', 'craft', 'hist', 'sci', 'cook', 'music']) {
          for (const level of [1, 2, 3]) {
            G.Scenes._lineFor(skill, level, d).split('\f').forEach(line => observations.add(line));
          }
        }
      }
      const observationMisses = [...observations].map(G.I18N.tx).filter(line => /[가-힣⟦⟧]/.test(line));
      return { checked: ids.length, plans, messages, namedLine, deputy, optedOut, relatedCast, observationMisses, observations: observations.size, withheld: !DS.enabled(G.DISC.monalisa) };
    }, lastDiscovery);
    assert.ok(report.namedLine, '동료 이름을 현장 지문에 넣어야 한다');
    assert.equal(report.deputy, 'adj');
    assert.ok(['zhang_fei', 'zhuge_liang'].every(id => report.relatedCast.includes(id)), '동료가 있는 관계 장면을 골라야 한다');
    assert.ok(report.optedOut && report.withheld, '대화 설정과 미번역 장면의 조건을 지켜야 한다');
    assert.deepEqual(report.messages.filter(s => leftover.test(s)), []);
    assert.deepEqual(report.observationMisses, [], lang + ' 발견 연출의 관찰과 인용');

    const family = await page.evaluate(async () => {
      const s = G.Game.state, DS = G.DiscStories, peak = G.DISC.kilimanjaro;
      delete s.discStory;
      s.mates = [];
      s.disc[peak.id] = { found: G.U.dateNum(s.date), me: true, reported: true };
      s.player.kids = [{ name: 'Ana', given: 'Ana', surname: '', born: { y: s.date.y - 10, m: 1, d: 1 }, sex: 'f', bond: 60 }];
      const say = G.UI.say, messages = [];
      G.UI.say = async (text, speaker) => messages.push([G.I18N.tx(text), G.I18N.tx(speaker.name || '')]);
      try {
        await DS.play(peak);
        const port = G.CITY_DATA[s.player.home];
        const count = await DS.home(port, true);
        return { count, second: await DS.home(port, true), messages };
      } finally {
        G.UI.say = say;
      }
    });
    assert.equal(family.count, 1);
    assert.equal(family.second, 0);
    assert.ok(family.messages.some(([line]) => /Ana.*寄/.test(line)), '편지의 보낸 사람');
    assert.ok(family.messages.some(([line, speaker]) => speaker === 'Ana' && /母[亲親]/.test(line)), '여성 제독의 가족 호칭');
    assert.deepEqual(family.messages.flat().filter(s => leftover.test(s)), []);

    const opening = await page.evaluate(() => {
      delete G.Game.state.discStory;
      return G.DiscStories.plan(G.DISC.maldives).lines[0].text;
    });
    assert.match(opening, /里斯本.*12天/);
    assert.doesNotMatch(opening, leftover);

    await page.evaluate(() => {
      const s = G.Game.state, d = G.DISC.canyon;
      s.disc[d.id] = { found: G.U.dateNum(s.date), me: true };
      s.loc = { mode: 'land', lon: d.lon, lat: d.lat };
      G.Scenes.title.exit();
      G.Game.sceneName = 'land';
      G.Loader.hide();
      G.Scenes.discoveryCard(d, 0).catch(console.error);
    });
    const card = page.locator('.win:has(.disc-card)').last();
    await card.getByRole('button', { name: lang === 'zh-Hans' ? '现场故事' : '現場故事' }).click();
    const speech = page.locator('.dialog-speech').last();
    await speech.waitFor();
    assert.doesNotMatch(await speech.innerText(), leftover);
    await page.keyboard.press('Escape');
    await card.getByRole('button').last().click();
    await card.waitFor({ state: 'hidden', timeout: 25000 });
    assert.deepEqual(errors, [], lang + ' 콘솔 오류');
    console.log(lang + ' · 발견 이야기 ' + report.checked + '곳 · 첫 방문·회상 ' + report.plans.length + '장면 · 관찰과 인용 ' + report.observations + '개 · 편지 · 콘솔 오류 0');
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
    for (const lang of locales) await checkStories(browser, lang);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
