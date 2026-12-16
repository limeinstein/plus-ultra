/* 이야기 새 대본과 외국어판 (2026-12-17)
   한국어에서는 새 대본, 번역이 새 대본에 없고 옛 대본에 있는 언어에서는 옛 대본(js/lang/story-legacy.js)이 나오는지,
   한국어로 돌아오면 새 대본으로 되돌아오는지, 삽화가 걸리는 대사가 두 대본 모두에 있는지 본다.
   node tests/story_legacy_i18n_smoke.cjs   (BROWSER_EXE: 크롬 실행 파일) */
'use strict';
const assert = require('assert/strict'), path = require('path'), { pathToFileURL } = require('url');
let chromium;
try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }
const LANGS = ['en', 'zh-Hans', 'ja', 'es', 'fr', 'pt', 'de', 'vi'];
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--allow-file-access-from-files'] });
  const errors = [], page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  try {
    await page.goto(pathToFileURL(path.join(__dirname, '..', process.env.PAGE || 'index.html')).href);
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    await page.evaluate(() => {
      window.ROOTS = { photo: 'STORY', song: 'SONG', jhook: 'JHOOK', gold: 'GOLD', arslan: 'ARSLAN', crossings: 'STORY_CROSSINGS' };
      // 이야기 다섯의 대사를 모두 모은다
      window.linesOf = function (mode) {
        const out = [], seen = new Set();
        (function walk(v) {
          if (typeof v === 'function' || v == null || typeof v !== 'object' || seen.has(v)) return; seen.add(v);
          if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'string' && /^\??(\{[a-z]+\}|[A-Za-z_0-9]+)$/.test(v[0])) { out.push(v[1]); return; }
          Object.keys(v).forEach(k => walk(v[k]));
        })(G[ROOTS[mode]]);
        return out.filter(t => /[가-힣]/.test(t));
      };
    });
    await page.evaluate(() => G.I18N.set('ko'));
    const ko = await page.evaluate(() => ({ sum: Object.keys(ROOTS).map(m => linesOf(m).join('|')).join('||'), legacy: !!G.StoryLegacy, art: JSON.stringify(G.STORY_ART.gold.beats).length }));
    const rows = [];
    for (const lang of LANGS) {
      const r = await page.evaluate(async lang => {
        await G.I18N.set(lang);
        const I = G.I18N, pack = I.packs[lang], out = { lang, modes: {} };
        for (const m of Object.keys(ROOTS)) {
          const all = linesOf(m).flatMap(t => t.split('\f')).filter(t => /[가-힣]/.test(t));
          const miss = all.filter(t => pack.text[I.norm(t)] == null);
          out.modes[m] = { old: !!G.StoryLegacy.now[m], share: G.StoryLegacy.share[m].map(x => Math.round(x * 100)), miss: miss.length, all: all.length };
        }
        return out;
      }, lang);
      rows.push(r);
      for (const [m, x] of Object.entries(r.modes)) {
        assert.equal(x.old, x.share[0] > 20 && x.share[0] > x.share[1], lang + ' ' + m + ' 대본 고르기');
      }
      console.log('  ' + lang.padEnd(8) + Object.entries(r.modes).map(([m, x]) => m + ' ' + (x.old ? '옛 대본' : '새 대본') + ' 번역 ' + x.share[0] + '%').join(' · '));
    }
    assert.ok(Object.values(rows[0].modes).every(x => x.old), '영어판은 다섯 이야기와 만남 장면 모두 번역이 있는 옛 대본을 쓴다');
    // 설명 글: 새 설명의 번역이 없으면 옛 설명의 번역
    const desc = await page.evaluate(async () => { await G.I18N.set('en'); return G.I18N.tx(G.MATE.gs_marieke.desc); });
    assert.ok(!/[가-힣]{4}/.test(desc), '영어판 동료 설명이 한국어로 나온다: ' + desc.slice(0, 60));
    // 옛 대본에 거는 삽화
    const art = await page.evaluate(() => {
      const bad = [];
      for (const m of ['arslan', 'jhook', 'gold']) { const all = linesOf(m).join('\n'), B = G.STORY_ART[m].beats; for (const b in B) for (const s of B[b]) if (s.text && !all.includes(s.text)) bad.push(m + ':' + b + ':' + s.text); }
      return bad;
    });
    assert.deepEqual(art, [], '옛 대본에 걸리지 않는 삽화');
    const back = await page.evaluate(async () => { await G.I18N.set('ko'); return { sum: Object.keys(ROOTS).map(m => linesOf(m).join('|')).join('||'), art: JSON.stringify(G.STORY_ART.gold.beats).length }; });
    assert.equal(back.sum, ko.sum, '한국어로 돌아오면 새 대본'); assert.equal(back.art, ko.art, '한국어로 돌아오면 새 삽화');
    assert.equal(ko.legacy, false, '한국어만 쓸 때는 옛 대본을 읽지 않는다');
    assert.deepEqual(errors, []);
    console.log('통과: 언어 ' + LANGS.length + '개 · 한국어 복귀 · 설명 글 · 삽화 · 콘솔 오류 0');
  } catch (e) { console.error('실패: ' + e.message); if (errors.length) console.error(errors.join('\n')); process.exitCode = 1; }
  finally { await browser.close(); }
})();
