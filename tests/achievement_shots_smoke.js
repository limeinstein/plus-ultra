/* 모든 업적 사건 그림 — manifest, 게임용 가로 그림 규격, 일반·명성 업적 팝업 연결
   node tests/achievement_shots_smoke.js */
'use strict';
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
let playwright;
try { playwright = require('playwright'); }
catch (e) { playwright = require('../tools/procedural_art/node_modules/playwright-core'); }
const { chromium } = playwright;
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }

(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  try {
    await page.goto((process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : pathToFileURL(path.join(ROOT, 'index.html')).href), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Achieve && G.FamEv && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const result = await page.evaluate(async () => {
      const special = { montcrew: 'legend-events/montcrew_oath', happily: 'legend-events/happily_after_all' };
      const illustrated = G.ACHIEVEMENTS;
      const rows = await Promise.all(illustrated.map(async a => {
        const event = (G.ACHV_EVENTS || {})[a.id] || {};
        const key = event.pic || special[a.id] || ('achievement-events/' + a.id);
        const size = await new Promise(resolve => {
          const im = new Image();
          im.onload = () => resolve([im.naturalWidth, im.naturalHeight]);
          im.onerror = () => resolve([0, 0]);
          im.src = G.Img.src(key);
        });
        return [a.id, key, !!G.Img.file(key), size[0], size[1], !!a.fameRule, !!a.collectionRule, !!a.goldRule, event.picPosition || null];
      }));

      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
      G.State.newGame({ name: '시험 제독', nation: 'PT', job: 'explorer', age: 25, birth: { m: 4, d: 12 }, st: { str: 50, int: 50, mar: 50, cha: 50 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
      const s = G.Game.state, UI = G.UI, FE = G.FamEv, shown = [], pops = [];
      const oldShow = FE.showPic, oldStop = FE.stopPic, oldWindow = UI.window, oldSay = UI.say;
      FE.showPic = ev => { shown.push([ev.img, ev.title]); return { stop: async () => { shown.push(['stop', ev.img]); } }; };
      FE.stopPic = async () => { shown.push(['stop']); };
      UI.say = () => Promise.resolve(1);
      UI.window = o => { pops.push(o.html); return { result: Promise.resolve(1), close() {} }; };
      const fame = illustrated.filter(a => a.fameRule), fameScenes = [], wealthScenes = [];
      let wealth;
      try {
        s.crewEver = { cinderella: 1, snow_white: 1, sleeping_beauty: 1 };
        await G.Achieve.afterHire('little_mermaid');
        for (const a of fame) {
          const start = shown.length, popStart = pops.length;
          await G.Achieve.scene(a);
          const events = shown.slice(start);
          fameScenes.push(events.length === 2 && events[0][0] === 'achievement-events/' + a.id &&
            events[0][1] === a.name && events[1][0] === 'stop' && pops.length === popStart + 1 && pops[popStart].includes(a.name));
        }
        const wealthList = illustrated.filter(a => a.goldRule), tr0 = G.Fame.get('tr');
        const fameExpected = wealthList.reduce((sum, a) => sum + G.Fame.mul('tr', a.fame || 0), 0);
        s.player.gold = 500000; s.player.bank = 9999500000;
        const got = G.Achieve.onWealth();
        for (const a of wealthList) {
          const start = shown.length, popStart = pops.length, ev = G.ACHV_EVENTS[a.id];
          await G.Achieve.scene(a);
          const events = shown.slice(start);
          wealthScenes.push(events.length === 2 && events[0][0] === ev.pic && events[0][1] === ev.picTitle &&
            events[1][0] === 'stop' && pops.length === popStart + 1 && pops[popStart].includes(a.name));
        }
        const pending = (s.achvPend || []).slice();
        wealth = { count: wealthList.length, got: got.map(a => a.id), done: wealthList.every(a => G.Achieve.done(a.id)),
          pending, wealthPending: wealthList.every(a => pending.includes(a.id)),
          famePending: ['fame_total_5000', 'fame_total_20000', 'fame_tr_20000'].every(id => pending.includes(id)),
          fame: G.Fame.get('tr') - tr0, fameExpected, total: G.Achieve.wealth(), gold: s.player.gold };
      } finally {
        FE.showPic = oldShow; FE.stopPic = oldStop; UI.window = oldWindow; UI.say = oldSay;
      }
      return { rows, total: illustrated.length, fameScenes, wealthScenes, wealth, once: G.Achieve.done('onceupon'), shown, pop: pops.some(x => /Once Upon a Time/.test(x)) };
    });

    const missing = result.rows.filter(r => !r[2]);
    // 기존 그림은 정확한 규격, 새 ImageGen 원본은 1~2px의 출력 편차만 허용한다.
    const apostleShots = ['olympian_pilgrim', 'olympian_companions'];
    const badSize = result.rows.filter(r => r[6] ? r[3] < 1800 || r[4] < 700 || r[3] / r[4] < 2.1 || r[3] / r[4] > 2.5 :
      r[5] || r[7] ? Math.abs(r[3] - 1881) > 2 || Math.abs(r[4] - 836) > 2 : r[3] !== 1881 || r[4] !== 836);
    const registered = new Set(result.rows.map(r => r[0]));
    ok(registered.size === result.total && result.total >= 128 && ['alliedports', 'montcrew', ...apostleShots].every(id => registered.has(id)), '동맹항·일당·사도 업적을 포함해 등록된 모든 업적을 한 번씩 검사한다');
    ok(apostleShots.every(id => result.rows.find(r => r[0] === id)[8] === '50% 0%'), '사도 두 장은 위쪽부터 표시한다');
    ok(!missing.length, '모든 업적에 등록된 사건 그림이 있다 ' + missing.map(r => r[0]).join(', '));
    ok(!badSize.length, '모든 업적 그림이 고해상도 가로 장면 규격이다 ' + badSize.map(r => r[0] + ' ' + r[3] + '×' + r[4]).join(', '));
    ok(result.once && result.pop, '일반 업적 「Once Upon a Time」 달성과 팝업이 정상 동작한다');
    ok(result.shown[0][0] === 'achievement-events/onceupon' && result.shown[0][1] === 'Once Upon a Time' && result.shown.some(x => x[0] === 'stop'), '일반 업적도 전용 사건 그림을 열고 팝업 뒤 닫는다');
    ok(result.fameScenes.length === 22 && result.fameScenes.every(Boolean), '명성 업적 22개가 각각 전용 그림·제목·팝업을 표시하고 그림을 닫는다');
    ok(result.wealth && result.wealth.count === 4 && result.wealth.got.length === 4 && result.wealth.done && result.wealthScenes.every(Boolean), '재산 업적 4개가 소지금+예금으로 달성되고 고해상도 장면·팝업을 표시한다');
    ok(result.wealth.total === 10000001200 && result.wealth.gold === 501200 && result.wealth.fame === result.wealth.fameExpected &&
      result.wealth.wealthPending && result.wealth.famePending,
      '재산 업적 기본 보상에 기존 명성 배율과 연쇄 명성 업적 보상이 정확히 적용된다: ' + JSON.stringify(result.wealth));
    await page.waitForFunction(() => !document.querySelector('.achv-ribbon'));
    await page.evaluate(() => { G.Loader.hide(); void G.Achieve.scene(G.Achieve.get('fame_balanced')); });
    await page.waitForFunction(() => {
      const im = document.querySelector('.famscene.on img');
      return im && im.complete && im.naturalWidth > 0 && im.src.includes('fame_balanced');
    });
    const out = process.env.OUT || path.join(ROOT, 'artifacts', 'fame-achievement-shots-20261027');
    fs.mkdirSync(out, { recursive: true });
    await page.waitForFunction(() => !G.Img.busy());
    const missingInScene = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]));
    ok(!missingInScene.length, '촬영할 게임 화면의 그림을 모두 받았다 ' + missingInScene.join(', '));
    await page.screenshot({ path: path.join(out, 'fame-balanced-in-game.png') });
    const gallery = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await gallery.goto(pathToFileURL(path.join(ROOT, 'docs/art/fame-achievement-shots.html')).href);
    ok(await gallery.locator('img').evaluateAll(ims => ims.length === 22 && ims.every(im => im.complete && im.naturalWidth > 0)), '미리보기에도 새 그림 22개가 모두 보인다');
    await gallery.screenshot({ path: path.join(out, 'fame-achievement-contact-sheet.png'), fullPage: true });
    ok(!errors.length, '콘솔 오류 0 ' + errors.join(' | '));
    console.log('\n통과 — 업적 사건 그림 ' + result.total + '개');
  } catch (e) {
    console.error('✗', e.message); console.error(errors.join('\n')); process.exitCode = 1;
  } finally { await browser.close(); }
})();
