/* 메이플라워호의 항해 (2026-12-10 사용자 요청) — node tests/mayflower_smoke.js   (BROWSER_EXE=크롬 경로)
   · 날짜·장소의 문 · ① 레이던의 작별(브루스터를 숨겨 태움 → 사우샘프턴) · ② 사우샘프턴(버터·웨스턴) → 존스 선장의 호위 청 → 메이플라워가 함대를 따른다
   · 호위 상태 글·수첩 · 함대가 메이플라워보다 빨리 가지 못함 · ③ 바다: 갈라진 들보(쇠 나사 / 목재) · 존 하울랜드 · 바다에서 태어난 아이(약재)
   · ④ 케이프 코드의 서약 → 삯·서약 사본·호위 끝 · 이어서 「첫 겨울」(rovers.js) · 다른 호위 중이면 나중에 · 메이플라워를 잃으면 · 늦은 브루스터
   · 소식(만난 사람만) · 옛 저장 · 소문 · 콘솔 오류 0 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.__noRaf ? 0 : setTimeout(() => raf(cb), 200); });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|Failed to load|net::|ERR_FILE/.test(m.text())) errors.push('console: ' + m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Mayflower && G.Escort && G.Rovers && G.World, null, { timeout: 180000, polling: 250 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI, said = [], asked = [], out = {};
      let plan = [];
      UI.say = async (t, o) => { said.push((o && o.name ? o.name + ': ' : '') + String(t)); };
      UI.alert = async (t) => { said.push('[창] ' + String(t)); };
      UI.toast = (t) => { said.push('[알림] ' + String(t)); };
      UI.fade = async (fn) => { if (fn) await fn(); };
      UI.ask = async (t, opts) => { asked.push({ t, opts: opts.map(o => o.value), dis: opts.map(o => !!o.dis) }); return plan.length ? plan.shift() : opts[0].value; };
      if (G.FamEv) G.FamEv.showPic = () => ({ stop: () => Promise.resolve() });
      const fresh = (y, m, d) => {
        G.State.newGame({ name: '시험', nation: 'EN', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
        const s = G.Game.state; s.date = { y, m, d }; s.player.born = { y: y - 30, m: 1, d: 1 }; delete s.life; s.player.gold = 30000; return s;
      };
      const at = (s, y, m, d, c) => { s.date = { y, m, d }; s.loc = { mode: 'city', city: c, lon: G.CITY_DATA[c].lon, lat: G.CITY_DATA[c].lat }; };
      const sea = (s, lon, lat, days) => { s.day += days; s.loc = { mode: 'sea', lon, lat }; };
      const MF = G.Mayflower, E = G.Escort;
      const go = async (choices) => { plan = choices.slice(); said.length = 0; asked.length = 0; const p = MF.pending(); if (p) await MF.check(); return p; };
      const goSea = async (choices) => { plan = choices.slice(); said.length = 0; asked.length = 0; const p = MF.seaPending(); if (p) await MF.atSea(); return p; };
      const has = id => G.R.hasItem(id);
      const so = () => (G.Game.state.player.fameBy || {}).so || 0;
      // ── 날짜·장소의 문
      let s = fresh(1620, 5, 1);
      out.gate = { early: (at(s, 1620, 5, 31, 24), MF.pending()), open: (at(s, 1620, 6, 15, 24), MF.pending()), london: (at(s, 1620, 6, 15, 38), MF.pending()), southEarly: (at(s, 1620, 7, 31, 39), MF.pending()) };
      // ── ① 레이던 — 브루스터를 숨겨 태운다
      at(s, 1620, 6, 15, 24); await go(['brewster']);
      out.leiden = { v: s.mayflower.leiden, carry: s.mayflower.brewster, item: has('mf_brewster'), noSell: !!G.ITEM.mf_brewster.noSell, pilgrims: said.some(x => /순례자/.test(x)), robinson: said.some(x => /존 로빈슨/.test(x)), task: /브루스터/.test(MF.html()) };
      // ── ② 사우샘프턴: 먼저 브루스터를 내려 주고 → 두 배
      at(s, 1620, 8, 20, 39); await go([]);
      out.brew = { v: s.mayflower.brewster, gone: !has('mf_brewster') };
      let g0 = s.player.gold; let f0 = so(); await go(['butter', 'yes']);
      const n = E.now();
      out.south = { butter: s.mayflower.butter, gold: g0 - s.player.gold, fame: so() - f0, weston: said.some(x => /토머스 웨스턴/.test(x)), sail: s.mayflower.sail, story: n && n.story, ship: n && n.ship.name, type: n && n.ship.type, to: n && n.to,
        status: /메이플라워/.test(E.statusText()), html: /102명/.test(E.html()), known: s.known.indexOf(253) >= 0 };
      try { out.speed = E.speedK(99, 0, G.Game.state.wind || { dir: 0, spd: 1 }, {}) < 1; } catch (e) { out.speed = 'err ' + e.message; }
      // 항구에 들어서도 존스 선장은 짐을 싣지 않는다
      at(s, 1620, 8, 25, 38); n.ship.hp = 10; await E.arrival(G.CITY_DATA[38]);
      out.portArr = { still: !!E.now(), stage: E.now().stage, hp: E.now().ship.hp === E.now().ship.maxHp };
      // ── ③ 바다
      s.date = { y: 1620, m: 9, d: 20 }; s.loc = { mode: 'sea', lon: -15, lat: 48 };
      out.seaEarly = MF.seaPending();
      sea(s, -25, 46, 15); f0 = so(); await goSea(['screw']);
      out.beam = { v: s.mayflower.beam, screw: has('mf_screw'), brewster: said.some(x => /윌리엄 브루스터: .*쇠 나사/.test(x)), fame: so() - f0, timberDis: asked[0] && asked[0].dis[1] };
      sea(s, -28, 45, 3); out.howTooSoon = MF.seaPending();
      sea(s, -33, 44, 4); const c0 = s.fleet.crew; await goSea(['dive']);
      out.howland = { v: s.mayflower.howland, crew: c0 - s.fleet.crew, halyard: said.some(x => /윗돛 밧줄/.test(x)) };
      s.fleet.cargo.herbs = { q: 5, cost: 40 };
      sea(s, -50, 43, 7); await goSea(['herbs']);
      out.born = { v: s.mayflower.born, oceanus: has('mf_oceanus'), herbs: s.fleet.cargo.herbs ? s.fleet.cargo.herbs.q : 0, butten: said.some(x => /윌리엄 버튼/.test(x)) };
      out.seaDone = MF.seaPending();
      // ── ④ 케이프 코드의 서약 (12월 22일 — 이어서 첫 겨울)
      g0 = s.player.gold; f0 = so(); at(s, 1620, 12, 22, 253);
      const pend4 = MF.pending(); plan = ['together']; said.length = 0; await MF.check();
      out.compact = { pend: pend4, v: s.mayflower.compact, sail: s.mayflower.sail, escort: !!E.now(), done: E.st().done, gold: s.player.gold - g0, fame: so() - f0, copy: has('mayflower_compact'), corn: said.some(x => /옥수수/.test(x)), fortyone: said.some(x => /마흔한 명/.test(x)), told: !!(s.rovers && s.rovers.told.compact) };
      out.winterNext = G.Rovers.pending();
      out.again = MF.pending();
      // ── 목재로 들보를 고치는 갈래
      s = fresh(1620, 8, 1); at(s, 1620, 9, 1, 39); await go(['watch', 'yes']);
      s.fleet.cargo.timber = { q: 8, cost: 20 }; const nn = E.now(); nn.ship.hp = 30;
      s.date = { y: 1620, m: 9, d: 10 }; sea(s, -22, 47, 14); await goSea(['timber']);
      out.timber = { v: s.mayflower.beam, left: s.fleet.cargo.timber.q, hp: nn.ship.hp === nn.ship.maxHp, noScrew: !has('mf_screw') };
      // ── 다른 호위 중이면 나중에 · 그 뒤 다시
      s = fresh(1620, 8, 1);
      G.Escort.st().now = { key: 'x', from: 39, to: 38, good: 'wool', name: '시험 상인', ship: G.R.newShip('carrack', '시험'), days: 5, plan: 10, share: 0.3, fee: 100, start: s.day, due: s.day + 30, stage: 'out', q: null, cost: 0 };
      at(s, 1620, 8, 10, 39); await go(['watch']);
      out.busy = { south: s.mayflower.south, sail: s.mayflower.sail || null, said: said.some(x => /다른 상선/.test(x)), again: MF.pending() };
      G.Escort.st().now = null; at(s, 1620, 8, 12, 39);
      out.busyThen = MF.pending(); await go(['yes']); out.busySail = s.mayflower.sail;
      // ── 메이플라워를 잃으면 (해전에서 놓침)
      E.fail('lost');
      out.lost = { sail: s.mayflower.sail, escort: !!E.now() };
      at(s, 1620, 12, 22, 253); out.lostPend = MF.pending();
      // ── 늦은 브루스터
      s = fresh(1620, 6, 1); at(s, 1620, 7, 1, 24); await go(['brewster']); at(s, 1620, 9, 5, 39); MF.pending();
      out.brewLate = { v: s.mayflower.brewster, item: has('mf_brewster') };
      // ── 소식 · 옛 저장
      s = fresh(1620, 5, 1); s.mayflower = undefined; s.date = { y: 1620, m: 9, d: 10 };
      out.newsNoMet = MF.daily().length;
      s.mayflower.met = 1; s.date = { y: 1621, m: 12, d: 1 };
      const ns = MF.daily().map(x => x.text);
      out.news = { speed: ns.some(x => /혼자 떠난/.test(x)), fortune: ns.some(x => /포춘호/.test(x)), again: MF.daily().length };
      s = fresh(1640, 1, 1); s.mayflower = undefined; const old = MF.state();
      out.oldSave = Object.keys(old.told).length;
      // ── 소문
      const ru = (G.EVENT_RUMORS || []).find(x => x.id === 'mf_voyage');
      s = fresh(1620, 6, 10);
      out.rumor = { has: !!ru, now: ru ? ru.text(s).length : 0 };
      return out;
    });
    const R = r;
    ok(!R.gate.early && R.gate.open && !R.gate.london && !R.gate.southEarly, '날짜·장소의 문 — 1620.6 암스테르담(레이던) · 런던·7월 사우샘프턴은 닫힘');
    ok(R.leiden.v === 'brewster' && R.leiden.carry === 'carry' && R.leiden.item && R.leiden.noSell && R.leiden.pilgrims && R.leiden.robinson && R.leiden.task, '① 레이던의 작별 — 로빈슨 목사·순례자 · 브루스터를 숨겨 태움(팔 수 없음) · 수첩');
    ok(R.brew.v === 'done' && R.brew.gone, '사우샘프턴 — 브루스터 장로를 일행에게');
    ok(R.south.butter && R.south.gold === 600 && R.south.fame > 0 && R.south.weston, '② 사우샘프턴 — 웨스턴의 조건 · 버터 값을 대신 치름');
    ok(R.south.sail === 'carry' && R.south.story === 'mayflower' && R.south.ship === '메이플라워' && R.south.type === 'carrack' && R.south.to === 253 && R.south.status && R.south.html && R.south.known, '존스 선장의 청 → 메이플라워호(카락)가 함대를 따른다 · 상태 글 · 해도');
    ok(R.speed, '함대는 메이플라워보다 빨리 가지 못한다 (호위의 속력 제한)');
    ok(R.portArr.still && R.portArr.stage === 'out' && R.portArr.hp, '다른 항구에 들어서도 짐을 싣지 않고 배만 고친다');
    ok(!R.seaEarly, '서경 20° 앞·떠난 지 14일 전에는 바다 사건 없음');
    ok(R.beam.v === 'screw' && R.beam.screw && R.beam.brewster && R.beam.fame > 0 && R.beam.timberDis, '③ 갈라진 들보 — 브루스터가 쇠 나사를 · 손잡이 · 목재 없으면 막힘');
    ok(!R.howTooSoon && R.howland.v === 'dive' && R.howland.crew === 1 && R.howland.halyard, '존 하울랜드 — 엿새 뒤 · 서경 30° · 항해술 없이 뛰어들면 선원 하나를 잃음');
    ok(R.born.v === 'herbs' && R.born.oceanus && R.born.herbs === 3 && R.born.butten && R.seaDone === false, '바다에서 태어난 아이 — 약재 2통 · 배냇저고리 조각 · 윌리엄 버튼');
    ok(R.compact.pend && R.compact.v === 'together' && R.compact.sail === 'done' && !R.compact.escort && R.compact.done >= 1 && R.compact.gold === 1500 && R.compact.fame > 0 && R.compact.copy && R.compact.corn && R.compact.fortyone && R.compact.told, '④ 케이프 코드의 서약 — 삯 1,500 · 서약 사본 · 옥수수 구덩이 · 호위 끝 · 서약 소식은 본 셈');
    ok(R.winterNext && !R.again, '이어서 「플리머스의 첫 겨울」(rovers.js)이 열린다 · 이 사건은 한 번만');
    ok(R.timber.v === 'timber' && R.timber.left === 3 && R.timber.hp && R.timber.noScrew, '들보를 목재 5통으로 — 메이플라워 내구 회복');
    ok(R.busy.south && !R.busy.sail && R.busy.said && !R.busy.again && R.busyThen && R.busySail === 'carry', '다른 상선을 호위 중이면 나중에 — 그 일을 마치고 다시 들르면 청한다');
    ok(R.lost.sail === 'lost' && !R.lost.escort && !R.lostPend, '메이플라워를 잃으면 — 호위 실패 · 서약 장면 없음');
    ok(R.brewLate.v === 'late' && !R.brewLate.item, '8월이 지나면 브루스터는 다른 배로 — 짐 회수');
    ok(R.newsNoMet === 0 && R.news.speed && R.news.fortune && R.news.again === 0, '소식 — 만나지 않으면 없음 · 혼자 떠난 메이플라워 · 포춘호 한 번씩');
    ok(R.oldSave === 4, '옛 저장 — 지난 소식은 알린 셈');
    ok(R.rumor.has && R.rumor.now >= 1, '소문 — 1620.6 레이던의 이주');
    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.join(' / ') : ''));
    console.log('mayflower_smoke: 모두 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error('실패:', e.message); process.exit(1); });
