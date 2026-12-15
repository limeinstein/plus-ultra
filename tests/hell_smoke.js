/* 헬 난이도 (2026-12-11) — js/systems/hell.js · G.BALANCE.hell
   node tests/hell_smoke.js */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
let fail = 0;
function ok(v, msg) { console.log((v ? '  ✓ ' : '  ✗ ') + msg); if (!v) fail++; }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 180000 });

    // 1) 만들기 화면에 「헬」
    const create = await page.evaluate(async () => {
      G.Game.go('create'); await new Promise(r => setTimeout(r, 800));
      const el = [...document.querySelectorAll('[data-g="diff"], .opt')].filter(x => /헬/.test(x.textContent))[0];
      if (el) el.click();
      await new Promise(r => setTimeout(r, 300));
      const panel = document.querySelector('.cr-career'), rules = document.querySelector('#hellrules');
      const skip = document.querySelector('#skipintro'), bottom = panel.getBoundingClientRect().bottom;
      const within = skip.getBoundingClientRect().bottom <= bottom + 1 && bottom <= innerHeight + 1;
      const summary = document.querySelector('.create .selection-summary');
      if (!summary.open) await new Promise(resolve => {
        summary.addEventListener('toggle', resolve, { once: true });
        summary.open = true;
      });
      const desc = /자동 저장 없음/.test(summary.querySelector('.selection-description').textContent);
      summary.open = false;
      if (rules) rules.click();
      const win = document.querySelector('.win'), details = win && win.querySelector('.content').textContent;
      if (win) win.querySelector('.foot button').click();
      return { has: !!el, desc, within,
        details: /작위/.test(details) && /반란/.test(details) && /감옥/.test(details),
        closed: !document.querySelector('.win') && !!panel.querySelector('[data-v="hell"].on') };
    });
    ok(create.has, '만들기 화면 난이도에 「헬」');
    ok(create.desc, '헬을 고르면 설명이 나온다');
    ok(create.within, '헬 요약과 시작 안내가 작성지 안에 보인다');
    ok(create.details && create.closed, '헬 규칙을 열고 닫아도 난이도 선택이 유지된다');

    const r = await page.evaluate(async () => {
      const out = {}, UI = G.UI;
      await G.Game.ensureGeo();
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
      const mk = diff => G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: [0, 1, 2, 3], diff, gold: diff === 'hell' ? G.BALANCE.hell.gold : 3000 });
      // ---- 보통 난이도: 헬 규칙이 움직이지 않는다
      G.Game.state = mk('normal');
      let s = G.Game.state, H = G.Hell, R = G.R;
      const mid = s.mates[0].id;
      out.normal = { on: H.on(), wage: R.mateWage(mid), use: R.dailyUse(100), save0: G.State.save(0), kill: H.kill('duel'), crew: H.crewDied(10), cost: H.cost(500), aff: H.aff(3), pc: G.Scenes.sea.pirateChance(-20, 30) };
      // ---- 헬
      G.Game.state = mk('hell');
      s = G.Game.state;
      out.on = H.on();
      out.gold = s.player.gold;
      const base = R.mateBaseWage(mid) * (G.BALANCE.commerce.mateWageK || 1);
      out.wage = [R.mateWage(mid), out.normal.wage];
      out.wageRule = [H.wage(55), H.wage(1000), H.wage(1001), H.wage(0)];
      out.use = R.dailyUse(100) / out.normal.use;
      out.portDays = R.portDays();
      out.save0 = G.State.save(0);
      out.auto = await G.State.autoSaveNow();
      out.pc = G.Scenes.sea.pirateChance(-20, 30) / out.normal.pc;
      s.arslan = { v: 2, act: 1 };
      out.storyPc = G.Scenes.sea.pirateChance(-20, 30) / out.normal.pc;
      delete s.arslan;
      out.pirateN = [H.pirateN(1), H.pirateN(6)];
      const sh = { crew: 40, crewMax: 100, hp: 200, maxHp: 200, guns: { n: 10 } };
      H.pirateShip(sh, { ports: 12 });
      out.ship = [sh.crew, sh.guns.n, sh.maxHp];
      out.land = [H.landN(20), H.k('landEvent')];
      const foes = [{ pow: 2 }, { pow: 1.2 }]; H.landFoes(foes); out.foes = foes.map(f => f.pow);
      out.cost = H.cost(500);
      out.aff = H.aff(3);
      out.mutiny = H.mutiny({ discipline: 15, fatigue: 80, chance: 0.06, cooldown: 40 });
      out.disaster = H.k('disaster');
      // 잠입
      const isl = G.CITY_DATA.filter(c => G.Sneak.islamZone(c))[0];
      const pH = G.Sneak.chance(isl, 'islam');
      s.settings.diff = 'normal'; const pN = G.Sneak.chance(isl, 'islam'); s.settings.diff = 'hell';
      out.sneak = [pH.p, pN.p, pH.parts.some(x => /헬/.test(x[0]))];
      // 저장: 모국 · 작위를 받은 나라
      const home = G.CITY_DATA[s.player.home];
      out.saveHome = G.Scenes.city.B.inn.canSave(home);
      const realmK = Object.keys(G.COURT.realms).filter(k => { const rr = G.COURT.realms[k]; return (rr.lands || []).length && !rr.nation; })[0];
      const realm = G.COURT.realms[realmK];
      const foreign = G.CITY_DATA.filter(c => realm.lands.indexOf(R.cityOwner(c)) >= 0 && !R.isHomeNation(c))[0];
      out.saveForeign0 = G.Scenes.city.B.inn.canSave(foreign);
      G.Court.state().titles[realmK] = 1;
      out.saveForeign1 = G.Scenes.city.B.inn.canSave(foreign);
      out.realm = [realmK, foreign && foreign.name];
      return out;
    });
    ok(!r.normal.on && r.normal.save0 === true && r.normal.kill === false && r.normal.crew === 0 && r.normal.cost === 500 && r.normal.aff === 3, '보통 난이도에서는 헬 규칙이 움직이지 않는다');
    ok(r.on && r.gold === 1000, '헬: 처음 소지금 1000 (' + r.gold + ')');
    ok(r.wage[0] === r.wage[1] + 1000 || r.wage[0] === r.wage[1] * 3, '헬: 부하 월급 ' + r.wage[1] + ' → ' + r.wage[0]);
    ok(JSON.stringify(r.wageRule) === JSON.stringify([1055, 2000, 3003, 0]), '월급 규칙 55→1055 · 1000→2000 · 1001→3003 · 0→0');
    ok(Math.abs(r.use - 1.25) < 0.01, '식량·물 소비 ×1.25 (' + r.use.toFixed(2) + ')');
    ok(r.portDays === 10, '출항·성문 10일');
    ok(r.save0 === false && r.auto === false, '자동 저장 없음');
    ok(Math.abs(r.pc - 1.5) < 0.01, '해적 빈도 ×1.5 (' + r.pc.toFixed(2) + ')');
    ok(Math.abs(r.storyPc - r.pc * 0.2) < 0.001, '이야기 1장에서도 헬의 해적 빈도 배수를 유지한다');
    ok(r.pirateN[0] === 2 && r.pirateN[1] === 6, '해적 떼 +1척 (최대 6)');
    ok(r.ship[0] === 54 && r.ship[1] === 12 && r.ship[2] === 250, '해적선 선원·포문·내구 ' + r.ship.join('/'));
    ok(r.land[0] === 28 && r.land[1] === 1.6 && r.foes[0] === 2.5, '육상 공격자 머릿수 ×1.4 · 만남 ×1.6 · 힘 ×1.25');
    ok(r.cost === 1500, '교섭 비용 ×3');
    ok(r.aff === 1, '연애 호감 ÷3');
    ok(r.mutiny.discipline === 25 && r.mutiny.fatigue === 65 && Math.abs(r.mutiny.chance - 0.12) < 1e-9, '선원 반란 조건 완화');
    ok(r.disaster === 3, '자연재해 ×3');
    ok(r.sneak[0] < r.sneak[1] && r.sneak[2], '잠입 가망 ' + Math.round(r.sneak[1] * 100) + '% → ' + Math.round(r.sneak[0] * 100) + '%');
    ok(r.saveHome === true, '모국 여관에서 저장');
    ok(r.saveForeign0 === false && r.saveForeign1 === true, '작위를 받은 나라(' + r.realm.join(' · ') + ')의 여관에서 저장');

    // 2) 도시에서 창 틈 처리: 부하 죽음 · 옥살이 · 제독의 죽음
    const t = await page.evaluate(async () => {
      const out = {}, UI = G.UI, H = G.Hell, s = G.Game.state;
      const said = [];
      UI.alert = async (h, title) => { said.push((title || '') + ': ' + String(h).replace(/<[^>]+>/g, ' ')); };
      UI.say = async (t) => { said.push('say: ' + t); };
      UI.fade = async (fn) => fn && fn();   // 여러 날을 넘기는 동안에도 기다린다.
      let ended = null; G.Ending.show = async (reason, cause) => { ended = [reason, cause]; return 'end'; };
      const wait = async (f, ms) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < (ms || 8000)) await new Promise(r => setTimeout(r, 100)); return f(); };
      G.Game.go('city', { cityId: s.player.home });
      await wait(() => G.Game.sceneName === 'city' && !G.UI.busy(), 15000);
      await new Promise(r => setTimeout(r, 1500));
      // 부하 죽음: 선원이 죽은 날 (가능성 1로)
      ['dias', 'monteiro', 'deleon'].forEach(id => { if (G.MATE[id] && !s.mates.some(m => m.id === id)) s.mates.push({ id, role: 'none', joined: 0, loyal: 60 }); });
      const n0 = s.mates.length, keep = G.BALANCE.hell.mateDeath; G.BALANCE.hell.mateDeath = 1;
      out.queued = H.crewDied(3, 'crew'); G.BALANCE.hell.mateDeath = keep;
      await wait(() => !s.hell.pend.some(x => x.t === 'mate') && !H.running);
      out.mates = [n0, s.mates.length, Object.keys(s.mateFate || {}).filter(id => s.mateFate[id].kind === 'death').length];
      // 반란: 충성 10 부하 — 설득 실패 → 선원·배를 데리고 떠난다
      s.mates.push({ id: 'monteiro', role: 'none', joined: 0, loyal: 10 });
      s.fleet.ships.push(G.R.restartFleet ? G.R.restartFleet('caravel').ships[0] : JSON.parse(JSON.stringify(s.fleet.ships[0])));
      s.fleet.ships[1].name = '반란호'; s.fleet.crew = 60;
      const rc = G.BALANCE.hell.rebelChance; G.BALANCE.hell.rebelChance = 1;
      const rb = H.rebelToday(); G.BALANCE.hell.rebelChance = rc;
      out.rebel = rb && rb.id;
      UI.ask = async (q, opts) => 'talk'; const rnd = G.U.rng; G.U.rng = () => 0.999;
      await H.mateMutiny(rb); G.U.rng = rnd;
      out.rebelGone = [!s.mates.some(m => m.id === 'monteiro'), s.fleet.crew, s.fleet.ships.length, (s.mateFate.monteiro || {}).kind];
      // 조합 의뢰를 저버림 → 도시에서 붙잡힌다
      const d0 = s.day;
      H.queueBreach('quest', '시험 의뢰');
      await wait(() => !s.hell.pend.length && !H.running, 20000);
      out.jail = [s.day - d0, s.player.jailed];
      // 후원자 계약을 깸 → 그 자리에서 옥에 갇힌다
      const sp = G.SPONSORS ? G.SPONSORS[0] : Object.values(G.SPONSOR)[0];
      s.contract = { sponsor: sp.id, disc: Object.keys(G.DISC)[0], due: 99999999, advance: 0, reward: 1000 };
      const d1 = s.day;
      await G.Sponsor.breakContract(sp, 'late');
      out.sponsorJail = [s.day - d1, s.player.jailed];
      // 일기토에서 짐 → 창 틈에 「항해의 끝」
      out.killed = H.lost('duel', null);
      out.doomed = H.doomed();
      out.innBlocked = !G.Scenes.city.B.inn.canSave(G.CITY_DATA[s.player.home]);
      await wait(() => ended, 10000);
      out.ended = ended;
      out.said = said.slice(-6);
      return out;
    });
    ok(t.queued >= 3 && t.mates[1] === t.mates[0] - t.queued && t.mates[2] >= t.queued, '선원이 죽은 날 부하도 죽는다 (' + t.mates.join(' → ') + ')');
    ok(t.rebel === 'monteiro', '충성이 낮은 부하가 반란을 일으킨다');
    ok(t.rebelGone[0] && t.rebelGone[1] === 45 && t.rebelGone[2] === 1 && t.rebelGone[3] === 'other', '설득 실패 → 선원 25%·배를 데리고 떠난다 ' + JSON.stringify(t.rebelGone));
    ok(t.jail[0] >= 20 && t.jail[1] === 1, '조합 의뢰를 저버리면 도시에서 옥살이 ' + t.jail[0] + '일');
    ok(t.sponsorJail[0] >= 60 && t.sponsorJail[1] === 2, '후원자 계약을 못 지키면 옥살이 ' + t.sponsorJail[0] + '일');
    ok(t.killed && t.doomed && t.innBlocked, '일기토에서 지면 죽음이 기다리고, 저장이 막힌다');
    ok(t.ended && t.ended[0] === 'death', '창 틈에 「항해의 끝」 ' + JSON.stringify(t.ended));

    // 2b) 30년 넘게 함께한 부하는 입항마다 한 사람씩 내린다 · 늙어 내리는·죽는 사건은 제한 없이
    const rt = await page.evaluate(async () => {
      const out = {}, H = G.Hell, s = G.Game.state, MLV = G.MateLeave;
      s.hell.dead = null; s.hell.pend = [];
      G.UI.ask = async (q, opts) => 'go';
      const wait = async (f, ms) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < (ms || 8000)) await new Promise(r => setTimeout(r, 100)); return f(); };
      const y = s.date.y;
      s.mates = [{ id: G.MATE.rocco ? 'rocco' : Object.keys(G.MATE)[0], role: 'first', joined: (y - 5) * 10000 + 101, loyal: 80 }];
      [['dias', 35], ['deleon', 31], ['monteiro', 33], ['vandermeer', 12]].forEach(([id, yr]) => { if (G.MATE[id]) s.mates.push({ id, role: 'none', joined: (y - yr) * 10000 + 101, loyal: 70 }); });
      const ids = () => s.mates.map(m => m.id).join(',');
      out.before = ids();
      // 같은 입항에서는 한 번만
      s.hell.retiredPv = G.R.stayNo() - 1;
      await wait(() => s.hell.retiredPv === G.R.stayNo() && !H.running, 15000);
      await new Promise(r => setTimeout(r, 800));
      out.v1 = ids();
      await new Promise(r => setTimeout(r, 1500));
      out.v1b = ids();
      // 다음 입항
      s.portVisit++;
      await wait(() => s.hell.retiredPv === G.R.stayNo() && !H.running, 15000);
      await new Promise(r => setTimeout(r, 800));
      out.v2 = ids();
      out.fate = s.mateFate.dias && s.mateFate.dias.kind;
      // 늙어 내리는·죽는 사건: 20년부터, 횟수 제한 없이 여럿 정해진다
      MLV.tick = function () {};   // 사건 창은 띄우지 않고 정해지는 것만 본다
      s.mates.push({ id: 'beaumont', role: 'none', joined: (y - 22) * 10000 + 101, loyal: 70 }, { id: 'weiss', role: 'none', joined: (y - 25) * 10000 + 101, loyal: 70 });
      const st = MLV.st(); st.pend = []; st.n = 9; st.last = s.day; st.life = { gen: s.player.generation || 1, n: 9 };
      const km = G.BALANCE.mateLeave.monthly; G.BALANCE.mateLeave.monthly = 1;
      MLV.newMonth(); G.BALANCE.mateLeave.monthly = km;
      out.events = st.pend.map(e => e.id + ':' + e.kind);
      st.pend = [];
      return out;
    });
    ok(rt.v1.split(',').length === rt.before.split(',').length - 1 && rt.v1.indexOf('dias') < 0, '30년 넘은 부하 가운데 가장 오래된 한 사람만 내린다 (' + rt.before + ' → ' + rt.v1 + ')');
    ok(rt.v1b === rt.v1, '같은 입항에서는 더 내리지 않는다');
    ok(rt.v2.split(',').length === rt.v1.split(',').length - 1 && rt.v2.indexOf('monteiro') < 0 && rt.v2.indexOf('deleon') >= 0, '다음 입항에 다음 사람 (' + rt.v2 + ')' );
    ok(rt.fate === 'other', '내린 부하의 행방이 남는다');
    ok(rt.events.length >= 2 && rt.events.every(e => /:(death|health)$/.test(e)) && !rt.events.some(e => /vandermeer/.test(e)), '헬: 20년 넘은 부하마다 늙어 내리는·죽는 사건이 제한 없이 (' + rt.events.join(' ') + ')');

    // 3) 유적 장치: 포기는 무사, 실패는 죽음 · 해전 패배 80% · 혼자 남음
    const p = await page.evaluate(async () => {
      const out = {}, H = G.Hell, s = G.Game.state;
      s.hell.dead = null; s.hell.pend = [];
      G.Ending.show = async () => 'end';
      const d = G.DISCOVERIES.filter(x => G.Games.puzzleKind(x) === 'hanoi')[0] || G.DISCOVERIES[0];
      // 포기
      let pr = G.Games.puzzle(d, 'hanoi', 1);
      await new Promise(r => setTimeout(r, 400));
      [...document.querySelectorAll('button')].filter(b => /포기한다/.test(b.textContent)).pop().click();
      out.give = [await pr, H.doomed()];
      // 실패: 1 → 2, 2 → 1 을 수 제한까지
      pr = G.Games.puzzle(d, 'hanoi', 1);
      await new Promise(r => setTimeout(r, 400));
      const win = [...document.querySelectorAll('.hanoi')].pop();
      for (let i = 0; i < 12; i++) {
        const keys = i % 2 ? ['2', '1'] : ['1', '2'];
        for (const k of keys) document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
        await new Promise(r => setTimeout(r, 30));
      }
      out.fail = [await Promise.race([pr, new Promise(r => setTimeout(() => r('timeout'), 6000))]), H.doomed()];
      s.hell.dead = null;
      // 해전 패배
      const rnd = G.U.rng;
      G.U.rng = () => 0.1; out.b1 = H.battleLost({ kind: 'navy' }); out.b1c = s.hell.dead && s.hell.dead.cause; s.hell.dead = null;
      G.U.rng = () => 0.95; out.b2 = H.battleLost({ kind: 'pirate' }); out.b2d = H.doomed();
      G.U.rng = rnd;
      out.trial = H.battleLost({ kind: 'pirate', olympianTrial: true });
      // 혼자 남음
      out.alone = H.alone(); out.aloneCause = s.hell.dead && s.hell.dead.cause; s.hell.dead = null;
      return out;
    });
    ok(p.give[0] === false && p.give[1] === false, '유적 장치를 「포기한다」면 무사하다');
    ok(p.fail[0] === false && p.fail[1] === true, '유적 장치를 못 풀면 죽는다 ' + JSON.stringify(p.fail));
    ok(p.b1 === true && p.b1c === 'navy' && p.b2 === false && p.b2d === false, '해전 패배: 80%면 죽고 나머지는 산다');
    ok(p.trial === false, '사도의 연습 해전은 빼고');
    ok(p.alone === true && p.aloneCause === 'abandoned', '뭍에서 혼자 남으면 죽는다');

    // 4) 바다의 하루를 여러 번 (굶주림 → 부하 죽음 · 반란) — 오류가 없어야
    const sea = await page.evaluate(async () => {
      const s = G.Game.state, H = G.Hell; s.hell.dead = null; s.hell.pend = [];
      G.UI.ask = async (q, opts) => opts[opts.length - 1].value;
      const wait = async (f, ms) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < (ms || 8000)) await new Promise(r => setTimeout(r, 100)); return f(); };
      G.Game.go('sea', { depart: s.player.home });
      await wait(() => G.Game.sceneName === 'sea' && G.Scenes.sea.runtime && G.Scenes.sea.runtime(), 20000);
      await new Promise(r => setTimeout(r, 1500));
      ['dias', 'deleon'].forEach(id => { if (G.MATE[id] && !s.mates.some(m => m.id === id)) s.mates.push({ id, role: 'none', joined: 0, loyal: 60 }); });
      s.fleet.food = 0; s.fleet.water = 0; s.fleet.crew = Math.max(s.fleet.crew, 80);
      const keep = G.BALANCE.hell.mateDeath; G.BALANCE.hell.mateDeath = 0.5;
      const m0 = s.mates.length, c0 = s.fleet.crew;
      for (let i = 0; i < 4; i++) { await G.Scenes.sea.runDay(1); await wait(() => !H.running && !s.hell.pend.length, 6000); }
      G.BALANCE.hell.mateDeath = keep;
      return { crew: [c0, s.fleet.crew], mates: [m0, s.mates.length], scene: G.Game.sceneName };
    });
    ok(sea.crew[1] < sea.crew[0], '굶주린 바다: 선원 ' + sea.crew.join(' → ') + ', 부하 ' + sea.mates.join(' → '));
    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 5).join(' | ') : ''));
  } catch (e) { console.error(e); fail++; }
  finally { await browser.close(); }
  console.log(fail ? '실패 ' + fail : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
