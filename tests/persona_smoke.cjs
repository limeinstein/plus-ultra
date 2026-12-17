/* 얼굴마다 성격형 하나 (js/systems/persona.js): 같은 얼굴은 누가 쓰든 같은 성격, 대사 자료의 규격, 이야기 인물은 예전 그대로.
   node tests/persona_smoke.cjs */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '../tools/procedural_art/node_modules/playwright-core');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || (fs.existsSync(chrome) ? chrome : undefined), args: ['--no-sandbox', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load|net::/.test(m.text())) errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('pu.lang', 'ko'));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 62, mar: 58, cha: 64 }, sk: {}, lg: [], diff: 'normal' });
      const bad = [], PS = G.Persona, A = G.Art, V = G.Voice, P = G.PERSONAS, keyOf = p => Object.keys(P).find(k => P[k] === p);
      // 1) 자료 규격: 빈칸, 길이, 남은 글자리, 되풀이
      const seen = {}, all = []; let lines = 0;
      const line = (t, w, max) => { lines++; all.push([w, t]); if (typeof t !== 'string' || !t) return bad.push('빈 말 ' + w); if (t.length > max) bad.push('긴 말 ' + w + ' ' + t.length); if (/\{(?!p\})/.test(t)) bad.push('글자리 ' + w); if (seen[t]) bad.push('같은 말 ' + w + ' = ' + seen[t]); seen[t] = w; };
      Object.keys(P).forEach(k => { const p = P[k], n = (a, c, w) => { if (!a || a.length < c) bad.push(k + '.' + w + ' 모자람'); else a.forEach((t, i) => line(t, k + '.' + w + i, 130)); };
        n(p.npc, 3, 'npc'); if (/^child_/.test(p.type)) return;
        ['hi', 'mid', 'low'].forEach(b => { n(p.greet[b], 2, 'greet.' + b); n(p.chat[b], 2, 'chat.' + b); });
        n(p.again, 2, 'again'); n(p.drink, 2, 'drink'); line(p.drinkDone, k + '.done', 130); n(p.lifeIntro, 1, 'life');
        (p.g === 'm' ? ['hao', 'hage', 'sp'] : ['yo', 'hao']).forEach(x => n(p.lord[x], 3, 'lord.' + x));
        if (p.g === 'm' ? p.love : p.type !== 'old_f' && !(p.love && p.love.a50.length && p.love.a80.length)) bad.push(k + ' love');
        if (p.love) ['a50', 'a80'].forEach(a => n(p.love[a], 2, 'love.' + a));
        if (!G.BANTER.toneName[p.tone] || !G.VOICE_TYPES[p.type]) bad.push(k + ' 갈래'); });
      Object.keys(G.MATE_LINES).forEach(id => { line(G.MATE_LINES[id], 'mate.' + id, 90); const d = G.MATE[id]; if (!d) bad.push('없는 부하 ' + id); else if (G.VOICES[id] || PS.kept(id)) bad.push('고유 말투가 있는 부하 ' + id); });
      // 2) 같은 얼굴 = 같은 성격: 항해사·후원자·여급·마을 사람을 모두 모아 본다
      const faces = {}, put = (spec, p, who) => { const f = PS.faceOf(spec); if (!f) return; if (!p) return bad.push('성격 없음 ' + who); (faces[f] = faces[f] || {})[keyOf(p)] = who; };
      const table = {}; Object.keys(G.FACE_PERSONA).forEach(k => { if (!P[k]) bad.push('모르는 성격형 ' + k); G.FACE_PERSONA[k].split('|').forEach(f => { if (table[f]) bad.push('두 번 적힌 얼굴 ' + f); table[f] = k; }); });
      let mates = 0, unlisted = 0;
      G.MATES.forEach(d => { if (PS.kept(d.id)) { if (PS.mate(d.id)) bad.push('이야기 인물에 성격형 ' + d.id); return; }
        const spec = A.mateSpec(d.id), p = PS.mate(d.id); mates++; put(spec, p, d.id); if (!table[PS.faceOf(spec)]) unlisted++;
        if (G.Banter.toneOf(d.id) !== p.tone) bad.push('수다 말투가 다름 ' + d.id);
        if (p.g !== (d.g === 'f' ? 'f' : 'm')) bad.push('성별 ' + d.id);
        if (!G.VOICES[d.id] && !(G.CHAR_VOICES || {})[d.id] && !d.witch && !d.minor) { const v = V.of(d); if (v.greet !== p.greet || v.reg !== p.reg) bad.push('말투가 안 붙음 ' + d.id); if (!d.wd && !PS.mateLine(d.id)) bad.push('한마디 없음 ' + d.id); }
        if (G.VOICES[d.id] && V.of(d).greet !== G.VOICES[d.id].greet) bad.push('고유 말투가 바뀜 ' + d.id); });
      let sponsors = 0;
      G.SPONSORS.forEach(sp => sp.holders.forEach((h, i) => { const spec = A.sponsorSpec(sp, i); sponsors++; put(spec, PS.of(spec), sp.id + i); }));
      G.MAIDS.forEach(m => put(A.maidSpec(m), PS.of(A.maidSpec(m)), m.id));
      G.CITY_DATA.forEach(c => Object.keys(A.TOWNFOLK).forEach(id => { const s = A.townSpec(id, c), p = PS.of(s); put(s, p, c.id + id); if (!(PS.npc({ portrait: s }) || []).length) bad.push('한담 없음 ' + c.id + id); }));
      Object.keys(faces).forEach(f => { if (Object.keys(faces[f]).length > 1) bad.push('한 얼굴에 성격 둘 ' + f + JSON.stringify(faces[f])); });
      // 3) 실제로 나오는 말
      const d0 = G.MATE.rocco, got = new Set(); for (let i = 0; i < 80; i++) got.add(V.chat(d0, { loyal: 70 }));
      if (!got.has(G.MATE_LINES.rocco)) bad.push('한마디가 안 나옴'); if (got.size < 5) bad.push('근황이 되풀이됨');
      for (let i = 0; i < 60; i++) if (V.chat(d0, { loyal: 20 }) === G.MATE_LINES.rocco) bad.push('충성이 낮은데 한마디');
      let spoke = 0, mute = 0; G.SPONSORS.forEach(sp => { if (!G.Sponsor.present(sp) || sp.regionalRuler) return; const t = G.Sponsor.small(sp); if (t && !/[{}]|undefined/.test(t)) spoke++; else mute++; for (let i = 0; i < 4; i++) if (!G.Sponsor.again(sp) || /[{}]|undefined/.test(G.Sponsor.again(sp))) bad.push('맞이 ' + sp.id); });
      const pr = { portrait: A.townSpec('priest', G.CITY_DATA[0]), clergy: true }, cl = PS.npc(pr); if (PS.of(pr.portrait).g === 'm' && cl.some(t => /\{/.test(t))) bad.push('성직자 글자리');
      // 표에 없는 얼굴도 늘 같은 성격
      if (PS.keyOf('새그림/a', 'f') !== PS.keyOf('새그림/a', 'f') || P[PS.keyOf('새그림/a', 'f')].g !== 'f') bad.push('새 얼굴');
      // 번역이 아직 없는 언어에서는 예전 말투 그대로 (한국어가 섞여 나오지 않게)
      const L0 = G.I18N.lang, tr = G.I18N.tr; G.I18N.lang = 'en'; G.I18N.tr = () => null;
      if (PS.speaks() || V.of(d0).greet !== G.VOICE_TYPES[V.typeOf(d0)].greet || PS.mateLine('rocco') || PS.npc(pr) || G.Sponsor.small(G.SPONSOR.pt_king)) bad.push('외국어에 새 한국어 대사');
      G.I18N.lang = L0; G.I18N.tr = tr;
      return { bad, lines, mates, unlisted, sponsors, faces: Object.keys(faces).length, own: Object.keys(G.MATE_LINES).length, spoke, mute, all };
    });
    if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(r.all));
    delete r.all; console.log(JSON.stringify(Object.assign({}, r, { bad: r.bad.slice(0, 40), badN: r.bad.length }), null, 1));
    assert.deepEqual(r.bad, []); assert.equal(r.unlisted, 0); assert.ok(r.spoke > 20); assert.deepEqual(errors, []);
    console.log('얼굴 성격형 시험 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error(String(e.message).slice(0, 600)); process.exitCode = 1; });
