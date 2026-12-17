/* 이야기 밖에 만나는 사건이 따로 있는 사람은 자유 항해 술집에 서지 않는다 (2026-12-17 플레이어 제보 — 알렉산드리아 술집의 셰헤라자드)
   - 셰헤라자드(도서관 10권)·별에서 온 소년(사막 야영)·지나(금봉호)는 자유 항해의 이야기 동료 등록(js/systems/story.js registerCast)에서 빠진다
   - 예전 일지에 남은 술집 자리는 치운다 (js/systems/matemove.js) · 해고했다 다시 떠도는 사람은 그대로 술집에 돌아온다
   - 아르슬란 주인공·동료는 예전처럼 자유 항해 술집에 선다
   node tests/story_cast_event_only_smoke.cjs   (브라우저 위치: BROWSER_EXE 또는 LOGH_BROWSER) */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }
let passed = 0, failed = 0;
function ok(v, msg) { if (v) { passed++; console.log('  ✓ ' + msg); } else { failed++; console.log('  ✗ ' + msg); } }

(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || process.env.LOGH_BROWSER || undefined, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', e => errors.push('PAGEERR ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|net::/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'commit', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const r = await page.evaluate(() => {
      const IDS = ['scheherazade', 'little_prince', 'jina'];
      G.Game.state = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      const s = G.Game.state, MM = G.MateMove, T = G.Scenes.city.B.tavern, alex = G.CITY_DATA[78];
      s.date = { y: 1497, m: 9, d: 4 };
      const out = {};
      out.notCast = IDS.filter(id => G.Story.isFreeCast(G.MATE[id]) || (G.MATE_RANGE || {})[id]);
      out.placed = IDS.filter(id => MM.where(id));
      out.inTavern = G.CITY_DATA.filter(c => c && T.candidates(c).some(m => IDS.includes(m.id))).map(c => c.name);
      // 예전 일지: 이미 술집 자리가 저장돼 있다
      s.mateLoc.scheherazade = 78; s.mateLoc.little_prince = 89; s.mateLoc.jina = 177;
      MM.locs();
      out.oldLeft = IDS.filter(id => s.mateLoc[id] != null);
      out.alexAfter = T.candidates(alex).some(m => m.id === 'scheherazade');
      // 해고했다 다시 떠도는 셰헤라자드: 하선한 항구 주변 술집에 돌아온다 (js/systems/matedismiss.js)
      s.mateDismiss = { scheherazade: { count: 1, day: s.day, city: 78, available: true, wage: 300, kept: {} } };
      s.mateLoc.scheherazade = 78;
      MM.locs();
      out.returning = s.mateLoc.scheherazade === 78 && T.candidates(alex).some(m => m.id === 'scheherazade');
      delete s.mateDismiss; delete s.mateLoc.scheherazade;
      // 다른 이야기 인물은 그대로
      out.hero = G.Story.isFreeCast(G.MATE.story_arslan) && !!MM.where('story_arslan');
      const crew = G.ARSLAN.mates.map(m => m.id).filter(id => G.Story.isFreeCast(G.MATE[id]));
      out.crew = crew.length; out.crewPlaced = crew.filter(id => MM.where(id)).length;
      out.sche = G.ARSLAN.beats.find(b => b.id === 'r_sche').then.join.includes('scheherazade');
      return out;
    });
    console.log(JSON.stringify(r));
    ok(!r.notCast.length, '세 사람은 자유 항해의 이야기 동료로 등록되지 않는다' + (r.notCast.length ? ' — ' + r.notCast.join(',') : ''));
    ok(!r.placed.length && !r.inTavern.length, '1497년 9월 어느 술집 명부에도 없다' + (r.inTavern.length ? ' — ' + r.inTavern.join(',') : ''));
    ok(!r.oldLeft.length && !r.alexAfter, '예전 일지에 남은 술집 자리(알렉산드리아·89·177)를 치운다');
    ok(r.returning, '해고했다 다시 떠도는 셰헤라자드는 하선한 항구 술집에 돌아온다');
    ok(r.hero && r.crew > 0 && r.crewPlaced === r.crew, '아르슬란 주인공과 동료 ' + r.crew + '명은 그대로 자유 항해 술집에 선다');
    ok(r.sche, '아르슬란 이야기의 「r_sche」 합류는 그대로');
  } finally { await browser.close(); }
  ok(!errors.length, '브라우저 오류 0' + (errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(passed + '개 통과 · ' + failed + '개 실패');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
