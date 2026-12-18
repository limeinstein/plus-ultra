/* 인물 말투 보탬(G.CHAR_VOICES)과 그 고장 이야기(G.RegionTalk): 자료 규격, 평소 대화·발견·수다·아내 말에 실제로 쓰이는지, 다른 언어에서는 예전 말투 그대로인지.
   node tests/charvoice_smoke.cjs */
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
      const C = G.CHAR_VOICES, V = G.Voice, DV = G.DiscVoice, bad = [], REG = ['hao', 'hage', 'yo', 'sp', 'ban'], seen = {}; let lines = 0;
      const line = (t, w, max) => { lines++; if (typeof t !== 'string' || !t) return bad.push('빈 말 ' + w); if (t.length > (max || 90)) bad.push('긴 말 ' + t.length + ' ' + w); if (/'/.test(t)) bad.push('작은따옴표 ' + w); if (t.length > 12) { if (seen[t]) bad.push('같은 말 ' + w + ' = ' + seen[t]); seen[t] = w; } };
      const plain = (t, w) => { if (/[{}]/.test(t.replace(/\{p\}/g, ''))) bad.push('글자리 ' + w); };
      // 1) 자료 규격
      Object.keys(C).forEach(id => { const c = C[id], d = G.MATE[id]; if (!d) return bad.push('없는 부하 ' + id);
        if (c.greet) { if (REG.indexOf(c.reg) < 0) bad.push(id + ' reg');
          ['greet', 'chat'].forEach(f => { if (!c[f] || !c[f].mid || !c[f].mid.length) bad.push(id + '.' + f + '.mid'); ['hi', 'mid', 'low'].forEach(b => ((c[f] || {})[b] || []).forEach((t, i) => { line(t, id + '.' + f + '.' + b + i); plain(t, id + '.' + f); })); });
          ['again', 'drink', 'lifeIntro'].forEach(f => { if (!c[f] || !c[f].length) bad.push(id + '.' + f); (c[f] || []).forEach((t, i) => { line(t, id + '.' + f + i); plain(t, id + '.' + f); }); });
          if (!c.drinkDone) bad.push(id + '.drinkDone'); else { line(c.drinkDone, id + '.done'); plain(c.drinkDone, id + '.done'); } }
        const adultF = d.g === 'f' && !d.minor && !d.witch;
        if (c.love && Object.keys(c.love).length) { if (!adultF) bad.push(id + ' love는 여자 어른만'); ['a50', 'a80'].forEach(a => { if (!(c.love[a] || []).length) bad.push(id + '.love.' + a); (c.love[a] || []).forEach((t, i) => { line(t, id + '.love.' + a + i); plain(t, id + '.love'); }); }); }
        if (c.wife) { if (!adultF) bad.push(id + ' wife는 여자 어른만'); Object.keys(c.wife).forEach(k => c.wife[k].forEach((t, i) => { line(t, id + '.wife.' + k + i, 100); if (/[{}]/.test(t.replace(/\{(n|kid|kids)\}/g, ''))) bad.push('글자리 ' + id + '.wife.' + k); })); (c.wife.preg || []).forEach(t => { if (t.indexOf('{n}') < 0) bad.push(id + ' preg {n}'); }); }
        if (c.disc) { (c.disc.pre || []).forEach((t, i) => { line(t, id + '.disc.pre' + i, 40); plain(t, id + '.pre'); });
          (c.disc.post || []).forEach((p, i) => { if (!Array.isArray(p) || p.length !== 2) return bad.push(id + ' post 쌍'); line(p[0], id + '.post.sp' + i, 70); line(p[1], id + '.post.yo' + i, 70);
            if (/(^|[\s,])(저|제|나|내)(는|가|도|를|의)?[\s,]/.test(' ' + p[1] + ' ')) bad.push(id + ' post에 저·제·나: ' + p[1]);
            ['hao', 'hage'].forEach(x => { if (/니다|니까/.test(DV.conv(p, x))) bad.push(id + ' post ' + x + ' 안 바뀜'); }); if (/요[.!?]?$|요[.!?] /.test(DV.conv(p, 'ban'))) bad.push(id + ' post 반말 안 바뀜'); }); }
        if (c.banter) Object.keys(c.banter).forEach(k => { const a = c.banter[k]; (Array.isArray(a) ? a : [].concat(...Object.keys(a).map(x => a[x]))).forEach((t, i) => { line(t, id + '.banter.' + k + i, 100); if (/[{}]/.test(t.replace(/\{(obj|a)[가-힣]*\}|\{pre\}|\{nation\}/g, ''))) bad.push('글자리 ' + id + '.banter.' + k); if (k === 'prop' && !/\{obj/.test(t)) bad.push(id + ' prop에 {obj} 없음'); }); });
        if (c.tone && !G.BANTER.toneName[c.tone]) bad.push(id + ' tone');
        (c.stories || []).forEach((st, i) => { if (!st.t || !st.l || st.l.length < 3 || st.l.length > 6) bad.push(id + ' 이야기 ' + i); (st.l || []).forEach((t, j) => line(t, id + '.story' + i + '.' + j, 140)); });
        // 2) 실제로 붙는가
        if (c.greet) { const v = V.of(d); const side = (G.R.heroSex() === 'f' ? c.toF : c.toM) || {}; if (!G.VOICES[id] && (v.greet !== (side.greet || c.greet) || v.reg !== (side.reg || c.reg))) bad.push('말투가 안 붙음 ' + id); if (G.VOICES[id] && v.greet !== G.VOICES[id].greet) bad.push('고유 말투를 덮음 ' + id);
          ['hi', 'mid', 'low'].forEach((b, i) => { const m = { loyal: [90, 70, 20][i] }; if (!V.greet(d, m) || !V.chat(d, m)) bad.push('말이 안 나옴 ' + id + ' ' + b); }); if (!V.unique(d)) bad.push('unique ' + id); }
        if (c.love && !Object.keys(c.love).length && adultF) for (let i = 0; i < 20; i++) { const t = V.chat(d, { loyal: 70, aff: 95 }); if (c.chat.mid.concat(c.chat.hi || []).indexOf(t) < 0 && t !== G.MATE_LINES[id]) bad.push('비워 둔 연애 대사가 나옴 ' + id); }
        if (c.stories && (!V.hasStories(d) || !V.nextStory(d, {}))) bad.push('옛이야기 ' + id);
      });
      const ids = Object.keys(C), pickId = f => ids.find(f);
      // 발견 앞 첫마디·덧말
      const fid = pickId(id => C[id].disc && C[id].disc.pre), fd = G.MATE[fid], got = new Set(); for (let i = 0; i < 80; i++) got.add(DV.render(fd, ['돌을 쌓은 솜씨가 좋습니다.', '돌을 쌓은 솜씨가 좋아요.'], 2, {}));
      if (![...got].some(t => V.flavor(fid).pre.some(p => t.indexOf(p) === 0))) bad.push('발견 첫마디가 안 나옴 ' + fid);
      // 듣는 제독이 남자냐 여자냐에 따라 갈리는 칸(toM·toF): 같은 규격인지, 실제로 갈리는지
      let sidedN = 0;
      ids.forEach(id => ['toM', 'toF'].forEach(k => { const o = C[id][k]; if (!o) return; sidedN++; const d = G.MATE[id], w = id + '.' + k + '.'; if (o.reg && REG.indexOf(o.reg) < 0) bad.push(w + 'reg');
        ['greet', 'chat'].forEach(f => { if (!o[f]) return; if (!o[f].mid || !o[f].mid.length) bad.push(w + f + '.mid'); ['hi', 'mid', 'low'].forEach(b => (o[f][b] || []).forEach((t, i) => { line(t, w + f + '.' + b + i); plain(t, w + f); })); });
        ['again', 'drink', 'lifeIntro'].forEach(f => (o[f] || []).forEach((t, i) => { line(t, w + f + i); plain(t, w + f); }));
        if (o.drinkDone) { line(o.drinkDone, w + 'done'); plain(o.drinkDone, w + 'done'); }
        if (o.disc) { (o.disc.pre || []).forEach((t, i) => { line(t, w + 'pre' + i, 40); plain(t, w + 'pre'); });
          (o.disc.post || []).forEach((p, i) => { if (!Array.isArray(p) || p.length !== 2) return bad.push(w + 'post 쌍'); line(p[0], w + 'post.sp' + i, 70); line(p[1], w + 'post.yo' + i, 70);
            if (/(^|[\s,])(저|제|나|내)(는|가|도|를|의)?[\s,]/.test(' ' + p[1] + ' ')) bad.push(w + 'post에 저·제·나: ' + p[1]);
            ['hao', 'hage'].forEach(x => { if (/니다|니까/.test(DV.conv(p, x))) bad.push(w + 'post ' + x + ' 안 바뀜'); }); if (/요[.!?]?$|요[.!?] /.test(DV.conv(p, 'ban'))) bad.push(w + 'post 반말 안 바뀜'); }); }
        const P = G.Game.state.player, g0 = P.g, other = C[id][k === 'toM' ? 'toF' : 'toM'] || {};
        P.g = k === 'toM' ? 'm' : 'f'; if (o.greet && V.of(d).greet !== o.greet) bad.push(w + '맞이가 안 갈림'); if (V.reg(d) !== (o.reg || C[id].reg)) bad.push(w + '말씨가 안 갈림'); if (o.disc && V.flavor(id) !== o.disc) bad.push(w + '발견 말이 안 갈림');
        if (o.chat && o.chat.mid.indexOf(V.chat(d, { loyal: 70 })) < 0 && V.chat(d, { loyal: 70 }) !== G.MATE_LINES[id]) bad.push(w + '근황이 안 갈림');
        P.g = k === 'toM' ? 'f' : 'm'; if (o.greet && V.of(d).greet !== (other.greet || C[id].greet)) bad.push(w + '반대쪽 맞이'); if (o.disc && V.flavor(id) !== (other.disc || C[id].disc)) bad.push(w + '반대쪽 발견 말');
        P.g = g0; }));
      if (!sidedN) bad.push('남녀로 갈리는 말투가 하나도 없음');
      // 생물 발견 수다
      const s = G.Game.state; s.mates = s.mates.filter(m => !C[m.id]); const two = ids.filter(id => C[id].banter && C[id].banter.prop).slice(0, 2); two.forEach(id => s.mates.push({ id, loyal: 70, aff: 0, days: 10 }));
      const cr = (G.DISCOVERIES || []).find(x => x.cat === 'creature'); let own = 0, all = 0, hole = 0;
      if (cr && two.length === 2) for (let i = 0; i < 120; i++) G.Banter.compose(cr).forEach(l => { if (!C[l.p.id]) return; all++; if (/[{}]|undefined/.test(l.text)) hole++; const b = C[l.p.id].banter; if ([].concat(b.prop || [], Array.isArray(b.re) ? b.re : [], b.end || []).some(t => l.text.slice(0, 2) === t.replace(/\{obj[가-힣]*\}/, G.Banter.call(cr)).slice(0, 2))) own++; });
      if (!cr) bad.push('생물 발견물을 못 찾음'); else if (!own) bad.push('수다에 제 말이 안 나옴'); if (hole) bad.push('수다 글자리 ' + hole);
      // 아내
      const wid = pickId(id => C[id].wife && C[id].wife.disc); if (wid) { if (V.wifeDisc(wid) !== C[wid].wife.disc) bad.push('아내 덧말'); if (C[wid].wife.greet.indexOf(V.wifeLine(wid, 'greet')) < 0) bad.push('아내 맞이'); const pg = V.wifeLine(wid, 'preg', { n: 3 }); if (!pg || /\{/.test(pg)) bad.push('아내 preg'); if (!V.wifeLine(wid, 'kids2')) bad.push('아내 공용 말 빠짐'); }
      // 3) 그 고장 이야기
      const RT = G.RegionTalk, A = G.Art; let towns = 0, spoke = 0;
      G.REGION_TALK.forEach(g => { if (!g.n && !g.r) bad.push('묶음 조건 ' + g.key); if (!g.lines || g.lines.length < 3) bad.push('묶음 줄 수 ' + g.key); g.lines.forEach((p, i) => { line(p[0], 'rt.' + g.key + i, 70); line(p[1], 'rt.' + g.key + i + 'y', 70); ['hao', 'hage'].forEach(x => { if (/니다|니까/.test(DV.conv(p, x))) bad.push('rt ' + g.key + i + ' ' + x + ' 안 바뀜'); }); if (/\d{4}/.test(p[0])) bad.push('rt 연도 ' + g.key + i); }); });
      G.CITY_DATA.forEach(c => { towns++; const who = { name: '교역소 주인', rigId: 'npc:trader:' + c.id, portrait: A.townSpec('trader', c) }, L = RT.lines(c, who); if (!L) return; spoke++; if (L.length > 2 || L.some(t => !t || /undefined/.test(t))) bad.push('고장 이야기 ' + c.name); if (JSON.stringify(RT.lines(c, who)) !== JSON.stringify(L)) bad.push('고장 이야기가 바뀜 ' + c.name); });
      if (RT.lines(G.CITY_DATA[0], { name: '신부', rigId: 'npc:priest:0', clergy: true, portrait: A.townSpec('priest', G.CITY_DATA[0]) })) bad.push('성직자가 고장 이야기');
      // 4) 번역이 아직 없는 언어에서는 예전 말투 그대로
      const L0 = G.I18N.lang, tr = G.I18N.tr; G.I18N.lang = 'en'; G.I18N.tr = () => null;
      const kid = ids[0]; if (V.extra(kid) || V.flavor(kid) || V.banter(kid) || V.of(G.MATE[kid]).greet === C[kid].greet || RT.lines(G.CITY_DATA[0], { rigId: 'x', portrait: A.townSpec('trader', G.CITY_DATA[0]) })) bad.push('외국어에 새 한국어 대사');
      G.I18N.lang = L0; G.I18N.tr = tr;
      return { bad, lines, sheets: ids.length, towns, spoke, banter: [all, own] };
    });
    console.log('인물', r.sheets, '· 줄', r.lines, '· 고장 이야기를 하는 도시', r.spoke + '/' + r.towns, '· 수다(제 말/전체)', r.banter[1] + '/' + r.banter[0]);
    assert.deepEqual(r.bad.slice(0, 30), [], '자료·동작');
    assert.deepEqual(errors, [], '페이지 오류');
    console.log('charvoice_smoke 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
