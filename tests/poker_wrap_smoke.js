/* 포카의 에이스 순환 스트레이트 규칙 — node tests/poker_wrap_smoke.js */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const opt = { args: ['--no-sandbox', '--allow-file-access-from-files'] };
  if (process.env.BROWSER_EXE) opt.executablePath = process.env.BROWSER_EXE;
  const browser = await chromium.launch(opt);
  const page = await browser.newPage();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load/.test(m.text())) errors.push(m.text()); });
  try {
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 90000 });
    const r = await page.evaluate(() => {
      const E = G.Games.evalHand;
      const C = G.Games.poker._cmp;
      const hand = (ranks, suit) => ranks.map((rank, i) => ({ r: rank, s: suit ?? i % 4 }));
      const wrap = E(hand([11, 12, 0, 1, 2]));       // K-A-2-3-4
      const aceLow = E(hand([12, 0, 1, 2, 3]));     // A-2-3-4-5
      const broadway = E(hand([8, 9, 10, 11, 12])); // 10-J-Q-K-A
      const regular = E(hand([7, 8, 9, 10, 11]));
      const wrapFlush = E(hand([11, 12, 0, 1, 2], 0));
      const otherWraps = [[9, 10, 11, 12, 0], [10, 11, 12, 0, 1]].map(ranks => E(hand(ranks)));
      const sameRanks = [0, 2, 1, 3].map(suit => E(hand([7, 8, 9, 10, 11], suit)));
      const six = hand([7, 8, 9, 10, 11]).concat({ r: 6, s: 1 });
      const best = E(six);
      return { wrap, aceLow, broadway, wrapFlush, isWrap: !!wrap.wrap, isWrapFlush: !!wrapFlush.wrap,
        lowCmp: C(wrap, aceLow), highCmp: C(broadway, aceLow), regularCmp: C(aceLow, regular),
        allWrap: otherWraps.every(e => e[0] === 4 && e.wrap) && C(wrap, otherWraps[1]) > 0 && C(otherWraps[1], otherWraps[0]) > 0,
        suits: sameRanks.slice(1).every((e, i) => C(sameRanks[i], e) > 0),
        best: best.cards.length === 5 && C(best, regular) === 0 && !best.cards.includes(six[5]) };
    });
    ok(r.wrap[0] === 4 && r.isWrap, 'K-A-2-3-4를 돌아가는 스트레이트로 판정');
    ok(r.lowCmp < 0 && r.highCmp > 0, '돌아가는 스트레이트 < A-2-3-4-5 < 10-J-Q-K-A 순서');
    ok(r.wrapFlush[0] === 8 && r.isWrapFlush, '같은 무늬면 돌아가는 스트레이트 플러시');
    ok(r.regularCmp > 0 && r.allWrap, '백 스트레이트 > 일반 스트레이트 > 순환 스트레이트 3종');
    ok(r.suits && r.best, '동일 숫자는 ♠ > ♦ > ♥ > ♣, 6장은 가장 높은 5장으로 비교');
    ok(errors.length === 0, '콘솔 오류 0');
  } catch (e) { console.error('✗', e.message); if (errors.length) console.error(errors.join(' | ')); process.exitCode = 1; }
  finally { await browser.close(); }
})();
