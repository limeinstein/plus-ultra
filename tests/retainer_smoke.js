/* 가문의 가신 — 신임 · 충성의 맹세 · 가신의 실망 · 가신장 · 스승 · 세대 교체 (2026-12-18 사용자 요청) — node tests/retainer_smoke.js   (BROWSER_EXE=크롬 경로)
   js/systems/retainer.js · js/data/retainer.js · 연결: world.js(급료) · cabins.js(가문의 교육) · mateleave.js(이별) · oldguard.js(세대 교체·꼬리표) · family.js · matedismiss.js · main.js · city/misc.js
   ① 신임 알림 · 맹세 청하기(조건을 채우면) · 받아들이면 가신(충성 +10 · 기록) · 「자유로운 바다 사람」이면 두 해 막힘
   ② 급료가 밀리면 가신은 충성 −10(다른 부하 −20)에 서운함 · 두 달이면 「가신의 실망」 → 기다려 달라(통함) · 맹세를 거둔다
   ③ 가문의 교육(선실 수련 배수 — 지력) · 이별 배수
   ④ 스승: 견습 아이에게 맡기면 달마다 스승의 특기·짝 특기를 배운다 · 바다 사건 「처음 키를 잡던 날」
   ⑤ 가신장 세우기 · 가신 해고 → 남은 가신의 서운함
   ⑥ 세대 교체: 노장 가신은 내리지 않는다 · 스승은 새 제독의 부관(대사) · 가신장 → 원로 · 스승 → 새 가신장
   ⑦ 자택 메뉴 「가문의 가신」 · 가족 창의 「스승을 정한다」
   ⑧ 노후 귀향 — 일반·헬·세대 교체·부부·옛 일지 · 콘솔 오류 0 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.__noRaf ? 0 : setTimeout(() => raf(cb), 200); });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|Failed to load|net::|ERR_FILE/.test(m.text())) errors.push('console: ' + m.text()); });
  try {
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Retainer && G.OldGuard && G.Family && G.World, null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI, said = [], out = {};
      UI.alert = async (t, title) => { said.push('[' + (title || '') + '] ' + String(t).replace(/<[^>]+>/g, ' ')); };
      UI.say = async (t, w) => { said.push((w && w.name ? w.name + ': ' : '') + t); };
      UI.toast = () => {}; UI.fade = (fn) => { if (fn) fn(); }; G.Game.go = () => {};
      window.__confirm = true; UI.confirm = async () => window.__confirm;
      window.__ask = []; UI.ask = async (t, opts) => { said.push('ASK ' + t + ' :: ' + opts.map(o => (o.dis ? '(막힘)' : '') + o.label).join(' | ')); const w = window.__ask.shift(); const o = opts.find(x => x.value === w && !x.dis) || opts.find(x => !x.dis); return o ? o.value : null; };
      if (G.FamEv) G.FamEv.showPic = (ev) => { said.push('PIC ' + ev.img); return { stop: () => Promise.resolve() }; };
      const win0 = UI.window.bind(UI);
      UI.window = (o) => {
        if (!/남을 사람|인선|가문의 가신/.test(o.title)) return win0(o);
        window.__win = { title: o.title, html: o.html, buttons: (o.buttons || []).map(b => b.label) };
        return { result: Promise.resolve(o.title === '가문의 가신' ? null : 'pick'), content: document.createElement('div') };
      };
      G.State.newGame({ name: '가브리엘 코스타', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const s = G.Game.state; s.date = { y: 1540, m: 6, d: 1 }; s.player.born = { y: 1490, m: 1, d: 1 }; s.player.storage = []; s.player.surname = '코스타'; s.player.given = '가브리엘';
      G.Wander.apply();
      const plain = G.MATES.filter(m => !m.wd && !m.witch && !m.sib && !m.tale && !m.eventOnly && m.st && m.y && m.y[1] < 9000 && m.sk && Object.keys(m.sk).some(k => m.sk[k] >= 2));
      const [A, B, C, N, X] = plain;
      const RT = G.Retainer, BR = G.BALANCE.retainer;
      s.mates = [
        { id: A.id, role: 'none', joined: 15300101, loyal: 90 },   // 10년 · 맹세 조건
        { id: B.id, role: 'none', joined: 14950101, loyal: 90 },   // 45년 노장
        { id: C.id, role: 'none', joined: 15340101, loyal: 80 },   // 6년 · 신임
        { id: N.id, role: 'none', joined: 15380101, loyal: 90 },   // 2년 · 일반
        { id: X.id, role: 'none', joined: 15200101, loyal: 90 }    // 20년
      ];
      const row = id => s.mates.find(m => m.id === id);
      out.names = { A: A.name, B: B.name, C: C.name, N: N.name, X: X.name };
      // ① 신임 · 맹세
      BR.oathChance = 1;
      const n1 = RT.newMonth(true);
      out.trust = { ranks: s.mates.map(m => RT.rank(m)), notes: n1.map(x => x.text).join(' / '), pend: s.retainer.pend.slice() };
      s.retainer.pend = [];
      window.__ask = ['yes'];
      await RT.oath(row(A.id), false);
      window.__ask = ['yes']; await RT.oath(row(B.id), true);
      window.__ask = ['yes']; await RT.oath(row(X.id), true);
      out.oath = { r: row(A.id).vas && row(A.id).vas.r, loyal: row(A.id).loyal, book: s.retainer.book.length, said: said.join('\n'), count: RT.count(), tag: G.OldGuard.tags(row(A.id), A) };
      said.length = 0;
      window.__ask = ['later'];
      const cOath = Object.assign({}, row(C.id)); row(C.id).joined = 15300101; row(C.id).loyal = 90;
      await RT.oath(row(C.id), false);
      out.later = { vas: !!row(C.id).vas, no: row(C.id).vasNo > s.day, can: RT.canOath(row(C.id)) };
      row(C.id).joined = cOath.joined; row(C.id).loyal = 80;
      // ② 급료가 밀린다
      s.player.gold = 0; s.player.bank = 0;
      const l0 = { a: row(A.id).loyal, n: row(N.id).loyal };
      G.World.newMonth();
      out.unpaid1 = { a: l0.a - row(A.id).loyal, n: l0.n - row(N.id).loyal, sour: row(A.id).vas.sour, owed: row(A.id).vas.owed, pend: s.retainer.pend.length };
      G.World.newMonth();
      out.unpaid2 = { sour: row(A.id).vas.sour, pend: s.retainer.pend.filter(x => x.kind === 'sour').map(x => G.MATE[x.id].name) };
      s.retainer.pend = [];
      BR.waitP = [1, 1]; window.__ask = ['wait'];
      await RT.sour(row(A.id));
      out.wait = { sour: row(A.id).vas.sour, r: row(A.id).vas.r, said: said.join('\n') };
      said.length = 0;
      s.player.gold = 999999;
      window.__ask = ['free'];
      await RT.sour(row(X.id));
      out.free = { vas: !!row(X.id).vas, no: row(X.id).vasNo > s.day, book: s.retainer.book.find(b => b.id === X.id) };
      // ③ 가문의 교육 · 이별
      out.grow = { a: RT.growK(row(A.id)), n: RT.growK(row(N.id)), leaveB: RT.leaveK(row(B.id)), leaveN: RT.leaveK(row(N.id)), w: G.MateLeave.weight(row(B.id)) };
      // ④ 스승
      const k = { name: '주앙 코스타', given: '주앙', sex: 'm', born: { y: 1527, m: 3, d: 5 }, sk: {}, lg: {}, st: { str: 55, int: 70, mar: 55, cha: 55 }, edu: {}, bond: 60, aboard: true };
      s.player.kids.push(k);
      out.cands = RT.mentorCands(k).map(m => G.MATE[m.id].name);
      window.__ask = [B.id];
      await RT.pickMentor(k);
      out.mentor = { id: k.mentor && k.mentor.id, said: said.join('\n'), tag: G.OldGuard.tags(row(B.id), B) };
      said.length = 0;
      BR.teach = 1; BR.pairK = 1;
      const notes = [];
      for (let i = 0; i < 24; i++) notes.push(...RT.newMonth(true).map(x => x.text));
      out.taught = { sk: JSON.stringify(k.sk), notes: notes.filter(t => /스승/.test(t)).slice(0, 3).join(' / '), mo: k.mentor.mo, top: RT.topSkill(row(B.id)) };
      k.mentor.last = -999;
      window.__ask = [0];
      await RT.seaEvent(k, row(B.id));
      out.sea = { helm: k.mentor.helm, step: k.mentor.step, said: said.join('\n') };
      said.length = 0;
      // ⑤ 가신장 · 해고
      row(A.id).vas.y = 1530; row(A.id).joined = 15200101;
      window.__ask = [A.id];
      await RT.appoint(s.mates.filter(RT.canChief));
      out.chief = { r: row(A.id).vas.r, chief: RT.chief() && G.MATE[RT.chief().id].name };
      window.__ask = ['yes']; row(C.id).joined = 15300101; row(C.id).loyal = 90; row(C.id).vasNo = 0; await RT.oath(row(C.id), true);
      const cl = row(C.id).loyal, bs = row(B.id).vas.sour || 0;
      const city = G.CITY_DATA[s.player.home]; s.loc = { mode: 'city', city: city.id };
      G.BALANCE.mateDismiss.devotionChance = 0;
      const fired = await G.MateDismiss.fire(row(C.id), city);
      out.fire = { fired, bSour: (row(B.id).vas.sour || 0) - bs, book: s.retainer.book.find(b => b.id === C.id) };
      // ⑦ 메뉴
      const HM = G.Scenes.city.B.home;
      out.menu = HM.menu(city).filter(Boolean).map(x => x.label + (x.sub ? '(' + x.sub + ')' : '')).join(',');
      await RT.menu(city);
      out.win = window.__win;
      s.player.wife = 'x'; window.__ask = [1];
      try { await G.Family.talk(); } catch (e) { out.talkErr = String(e); }
      out.talk = said.filter(x => /^ASK/.test(x) && /함대에 타고 있다/.test(x)).join('\n');
      s.player.wife = null; said.length = 0;
      // ⑥ 세대 교체 (선대 72세 · 아들 스물)
      s.date = { y: 1547, m: 6, d: 1 };
      row(B.id).vas.r = 'v';
      const p = s.player;
      await G.OldGuard.atSucceed(p, k, false);
      const stayB = !!row(B.id);
      await RT.atSucceed(p, k, false);
      out.succ = { stayB, roleB: row(B.id) && row(B.id).role, rB: row(B.id) && row(B.id).vas && row(B.id).vas.r, rA: row(A.id) && row(A.id).vas && row(A.id).vas.r,
        said: said.join('\n'), book: JSON.stringify(s.retainer.book.find(b => b.id === B.id)) };
      // ⑧ 52년을 함께한 가신 세 직급과 가신의 짝. 귀향만 막고 사망 위기는 남긴다.
      const ML = G.MateLeave, bal = G.BALANCE.mateLeave;
      const crew = plain.filter(d => !d.minor && !d.wed && !ML.eventMate(d) && !ML.storyMate(d.id));
      const veteran = (d, r) => ({ id: d.id, role: 'none', joined: 14950101, loyal: 90, vas: r ? { r } : undefined });
      const [v, c, elder, ordinary] = crew.filter(d => d.g === 'm').slice(0, 4).map((d, i) => veteran(d, ['v', 'c', 'e'][i]));
      const spouse = veteran(crew.find(d => d.g === 'f'));
      G.Romance.st().pairs.test = { stage: 'wed', m: v.id, f: spouse.id };
      s.mates = [v, c, elder, spouse];
      s.mateLeave = { y: s.date.y, n: 0, pend: [] };
      const check = out.retire = {};
      check.stay = s.mates.every(m => !ML.canRetire(m) && ML.weight(m) > 0 && !G.OldGuard.tags(m, G.MATE[m.id]).includes('선대와 함께 내린다'));
      check.event = ML.weight({ ...elder, ev: true }) === 0;
      G.BALANCE.oldGuard.kinChance = 0;
      await G.OldGuard.atSucceed(p, k, false);
      check.couple = !!row(v.id) && !!row(spouse.id);
      const rng = G.U.rng;
      G.U.rng = () => 0.01;
      bal.monthly = 1;
      function month(diff, kind) {
        s.settings.diff = diff;
        s.mateLeave = { y: s.date.y, n: 0, pend: [], life: { gen: p.generation || 1, n: 0 } };
        bal.kinds = { death: 0, health: 0, other: 0, [kind]: 1 };
        ML.newMonth();
        return s.mateLeave.pend.map(e => e.id + '/' + e.kind);
      }
      check.noHome = !month('normal', 'other').length && !month('normal', 'health').length &&
        !s.mateLeave.n && !s.mateLeave.life.n && s.mateLeave.last == null;
      check.death = month('normal', 'death').join() === v.id + '/death';
      check.hell = !month('hell', 'health').length && !G.Hell.retiree() && month('hell', 'death').length === 4;
      s.mates.push(ordinary);
      check.normal = G.Hell.retiree() === ordinary && month('hell', 'health').join() === ordinary.id + '/health' &&
        month('normal', 'health').join() === ordinary.id + '/health' && month('normal', 'other').join() === ordinary.id + '/other';
      // 귀향이 정해진 뒤 맹세하고 일지를 다시 읽었다. 이미 잡힌 귀향도 창 없이 취소한다.
      ordinary.vas = { r: 'v' };
      s.mateLeave = JSON.parse(JSON.stringify(s.mateLeave));
      G.Game.sceneName = 'land'; UI.busy = () => false;
      const before = said.length;
      ML.tick();
      await Promise.resolve();
      check.pending = !s.mateLeave.pend.length && !s.mateLeave.n && !s.mateLeave.life.n && s.mateLeave.last == null &&
        said.length === before && !!row(ordinary.id);
      delete ordinary.vas;
      ML.newMonth();
      check.released = s.mateLeave.pend.length === 1 && s.mateLeave.pend[0].id === ordinary.id;
      G.U.rng = rng;
      return out;
    });
    console.log(JSON.stringify(r, (k, v) => k === 'said' || k === 'html' ? (v || '').slice(0, 1200) : v, 1));
    const n = r.names;
    ok(r.trust.ranks[0] === 't' && r.trust.ranks[1] === 't' && r.trust.ranks[2] === 't' && !r.trust.ranks[3], '신임 — 5년↑ · 충성 75↑ (2년 부하는 아니다)');
    ok(/믿고 맡기는/.test(r.trust.notes) && r.trust.pend.some(x => x.kind === 'oath'), '신임 알림 · 맹세 청하기가 생긴다');
    ok(r.oath.r === 'v' && r.oath.loyal === 100 && r.oath.book === 3 && r.oath.count === 3, '맹세를 받으면 가신 — 충성 +10 · 가문의 기록');
    ok(/이 가문에|가문의 가신|맹세/.test(r.oath.said) && /오늘은 제독이 아니라/.test(r.oath.said) && /가신/.test(r.oath.tag), '맹세 장면(스스로 청함·제독이 물음) · 수첩 꼬리표');
    ok(!r.later.vas && r.later.no && !r.later.can, '「자유로운 바다 사람」 — 두 해 동안 다시 청하지 않는다');
    ok(r.unpaid1.a === 10 && r.unpaid1.n === 20 && r.unpaid1.sour === 1 && r.unpaid1.owed > 0, '급료가 밀리면 가신은 충성 −10(다른 부하 −20) · 서운함 · 밀린 녹봉');
    ok(r.unpaid2.sour === 2 && r.unpaid2.pend.includes(n.A), '두 달 밀리면 「가신의 실망」이 생긴다');
    ok(r.wait.sour === 1 && r.wait.r === 'v' && /녹봉이 2달째/.test(r.wait.said) && /기다리겠습니다/.test(r.wait.said), '「기다려 달라」가 통하면 서운함이 준다');
    ok(!r.free.vas && r.free.no && r.free.book && r.free.book.how === 'freed', '「맹세를 거둬도 좋네」 — 가신에서 풀리고 기록이 닫힌다');
    ok(r.grow.a > 1.1 && r.grow.n === 1 && r.grow.leaveB === 0.4 && r.grow.leaveN === 1, '가문의 교육(지력) · 이별 배수 0.4 — ' + r.grow.a.toFixed(2));
    ok(r.cands.includes(n.B) && !r.cands.includes(n.N), '스승 후보 = 신임 이상');
    ok(r.mentor.id && /맡기겠네/.test(r.mentor.said) && /스승/.test(r.mentor.tag), '스승을 맡긴다 — 대사 · 꼬리표');
    ok(r.taught.mo === 24 && Object.keys(JSON.parse(r.taught.sk)).length >= 1 && /스승/.test(r.taught.notes), '달마다 스승에게 배운다 — ' + r.taught.sk);
    ok(r.sea.helm && r.sea.step === 1 && /처음 키를 잡던 날/.test(r.sea.said), '바다 사건 「처음 키를 잡던 날」');
    ok(r.chief.r === 'c' && r.chief.chief === n.A, '가신장을 세운다');
    ok(r.fire.fired && r.fire.bSour === 1 && r.fire.book && r.fire.book.how === 'fire', '가신을 해고하면 남은 가신이 서운해한다 · 기록');
    ok(/가문의 가신\(가신/.test(r.menu) && r.win && r.win.title === '가문의 가신' && /가신장/.test(r.win.html), '자택 메뉴 「가문의 가신」 · 창');
    ok(/스승을 정한다/.test(r.talk), '가족 창에서 배에 탄 아이의 스승을 정한다');
    ok(r.succ.stayB && r.succ.roleB === 'first' && /처음 키를 잡던 날부터 제가 곁에 있었습니다/.test(r.succ.said), '세대 교체: 노장 스승은 내리지 않고 새 제독의 부관 — 「처음 키를 잡던 날부터」');
    ok(r.succ.rA === 'e' && r.succ.rB === 'c' && /원로/.test(r.succ.said) && /"gens":\[1,2\]/.test(r.succ.book), '가신장은 원로 · 스승은 새 가신장 · 두 대를 섬긴 기록');
    ok(r.retire.stay && r.retire.event && r.retire.noHome && r.win.html.includes('나이가 들어도 귀향하지 않고'), '가신·가신장·원로와 배우자는 노후 귀향 없이 남는다 · 수첩과 자택 안내');
    ok(r.retire.couple, '세대가 바뀌어도 배우자를 따라 가신이 내리지 않는다');
    ok(r.retire.death && r.retire.hell, '헬 30년 하선·건강 귀향 없음 · 일반과 헬의 사망 위기는 유지');
    ok(r.retire.normal && r.retire.released, '일반 노장과 맹세를 거둔 동료의 귀향은 유지');
    ok(r.retire.pending, '일지에 남은 귀향은 맹세 뒤 창과 이별 횟수 차감 없이 취소');
    ok(!errors.length, '콘솔 오류 0' + (errors.length ? ' — ' + errors.join(' | ') : ''));
    console.log('retainer_smoke 통과');
  } catch (e) { console.error('✗', e); console.error(errors.join('\n')); process.exitCode = 1; }
  finally { await browser.close(); }
})();
