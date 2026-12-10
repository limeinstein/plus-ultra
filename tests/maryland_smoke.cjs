/* 메릴랜드 이주 (2026-12-10) — node tests/maryland_smoke.cjs   (BROWSER_EXE=크롬 경로)
   ① 런던 1633.9: 화이트 신부 일행 → ② 사우샘프턴(카우스) 1633.10: 내려 주고 · 아크호 호위
   ③ 바다: 두 개의 불빛(항해술 2) · 성탄의 포도주(약재 2) · 바베이도스(밀 10 제값)
   ④ 제임스타운(포인트 컴포트): 플리트 삯 · ⑤ 세인트메리스: 모직물 10 → 삯·기념품 둘 · 호위 끝
   ⑥ 포코모크 1635.4 (포술 0 → 포수 하나) · ⑦ 종교 관용법 1649.4 · 소식(겪은 일은 소식으로 다시 안 나옴)
   ⑧ 1649에 처음 만나면 지난 소식은 건너뜀 · 신부를 늦게 데려가면 · 호위를 그만두면 · 콘솔 오류 0 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let pw; try { pw = require('playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }
const ROOT = path.resolve(__dirname, '..');
let nOk = 0;
function ok(v, msg) { if (!v) throw new Error(msg); nOk++; console.log('  ✓ ' + msg); }
(async function () {
  const browser = await pw.chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_TUNNEL|ERR_FILE_NOT_FOUND|ERR_NAME|Failed to load/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Maryland && G.Maryland.hooked, null, { timeout: 180000 });

    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI;
      window.__said = []; window.__ask = [];
      UI.say = async (t, o) => { window.__said.push(((o && o.name) ? o.name + ': ' : '') + t); };
      UI.alert = async () => {}; UI.toast = (t) => { window.__said.push('[알림] ' + t); };
      UI.ask = async (t, o) => { window.__said.push('[물음] ' + t + ' :: ' + o.map(x => x.label + (x.dis ? '(막힘)' : '')).join(' | ')); const want = window.__ask.shift(); const hit = o.find(x => x.value === want && !x.dis); return hit ? hit.value : (want === undefined ? o[o.length - 1].value : null); };
      if (G.FamEv) G.FamEv.showPic = () => ({ stop: async () => {} });
      window.__newGame = (sk1) => {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; }); Object.assign(sk, sk1 || {});
        const s = G.Game.state = G.State.newGame({ name: '시험 제독', nation: 'EN', job: 'merchant', age: 30, birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
        s.settings.res = 0.35; s.player.born.y = 1600; if (s.life) delete s.life.end; s.player.gold = 50000; s.fleet.cargo = {}; s.mates = []; s.day = s.day || 100;
        return s;
      };
      window.__cargo = (id, q) => { G.Game.state.fleet.cargo[id] = { q: q }; };
      window.__at = (id, y, m, d) => { const s = G.Game.state, c = G.CITY_DATA[id]; s.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat, via: 'sea' }; s.date = { y, m, d }; };
      window.__sea = (lon, lat, y, m, d) => { const s = G.Game.state; s.loc = { mode: 'sea', lon, lat }; s.date = { y, m, d }; };
      window.__has = (id) => (G.Game.state.player.items || []).some(it => it.id === id);
    });

    // ---------------------------------------------------------------- ① ② 런던 · 카우스
    let r = await page.evaluate(async () => {
      const s = __newGame({ nav: 2 }), MD = G.Maryland, out = {};
      out.noTown = !G.R.cityExists(G.CITY_DATA[258], { y: 1633, m: 12, d: 1 }) && G.R.cityExists(G.CITY_DATA[258], { y: 1634, m: 3, d: 1 });
      __at(38, 1633, 7, 20); out.early = MD.pending();
      __at(38, 1633, 9, 1); out.open = MD.pending(); __ask.push('jesuit'); __said.length = 0; await MD.check();
      out.jesuit = MD.state().jesuit; out.item = __has('md_jesuits'); out.cecil = __said.some(t => /^세실 캘버트: .*볼티모어 경/.test(t)); out.html = MD.html();
      out.again = MD.pending();
      __at(39, 1633, 10, 5); out.cOpen = MD.pending(); __said.length = 0; await MD.check();
      out.landed = MD.state().jesuit; out.gone = !__has('md_jesuits'); out.leonard = __said.some(t => /^레너드 캘버트: 신부님/.test(t));
      __ask.push('yes'); __said.length = 0; await MD.check();
      out.cowes = MD.state().cowes; out.sail = MD.state().sail; out.voy = !!MD.voyage(); out.known = s.known.indexOf(258) >= 0;
      out.order = __said.some(t => /지시서/.test(t)); out.st = G.Escort.statusText(); out.after = MD.pending();
      return out;
    });
    ok(r.noTown, '세인트메리스는 1634년부터 있다');
    ok(!r.early && r.open && r.cecil, '1633.7에는 없고 1633.9 런던에서 세실 캘버트');
    ok(r.jesuit === 'carry' && r.item && /화이트 신부 일행/.test(r.html) && !r.again, '화이트 신부 일행을 태웠다 · 수첩 줄 · 다시 안 뜬다');
    ok(r.cOpen && r.landed === 'done' && r.gone && r.leonard, '사우샘프턴(카우스) — 신부 일행을 내려 주었다');
    ok(r.cowes && r.order && r.sail === 'carry' && r.voy && r.known && /세인트메리스/.test(r.st) && !r.after, '카우스 — 지시서 · 아크호 호위 시작 · 해도에 세인트메리스');

    // ---------------------------------------------------------------- ③ 바다
    r = await page.evaluate(async () => {
      const s = G.Game.state, MD = G.Maryland, out = {}, n = MD.voyage();
      __sea(-8, 48, 1633, 11, 23); s.day = n.start + 1; out.early = MD.seaPending();
      s.day = n.start + 3; __sea(-3, 49.5, 1633, 11, 25); out.east = MD.seaPending();
      __sea(-8, 48, 1633, 11, 25); out.open = MD.seaPending(); __ask.push('chase'); __said.length = 0; await MD.atSea();
      out.dove = MD.state().dove; out.saw = __said.some(t => /가라앉지 않았다/.test(t));
      __sea(-30, 30, 1633, 12, 10); out.wEarly = MD.seaPending();
      __cargo('herbs', 3); __sea(-30, 30, 1633, 12, 26); out.wOpen = MD.seaPending(); __ask.push('herbs'); await MD.atSea();
      out.wine = MD.state().wine; out.herbs = s.fleet.cargo.herbs.q;
      __cargo('wheat', 12); const g0 = s.player.gold; __sea(-59.6, 13.1, 1634, 1, 5); out.bOpen = MD.seaPending(); __ask.push('sell'); __said.length = 0; await MD.atSea();
      out.barb = MD.state().barbados; out.pay = s.player.gold - g0; out.expect = 10 * G.GOOD.wheat.p; out.wheat = s.fleet.cargo.wheat.q; out.joined = MD.state().dove;
      out.seen = __said.some(t => /그대가 본 대로/.test(t)); out.after = MD.seaPending();
      return out;
    });
    ok(!r.early && !r.east && r.open, '두 개의 불빛 — 떠난 지 사흘 · 서경 6° 너머에서만');
    ok(r.dove === 'seen' && r.saw, '항해술 2로 밤새 쫓아 도브호가 무사히 물러나는 것을 보았다');
    ok(!r.wEarly && r.wOpen && r.wine === 'herbs' && r.herbs === 1, '성탄의 포도주(12.24 뒤) — 약재 2통');
    ok(r.bOpen && r.barb === 'sell' && r.pay === r.expect && r.wheat === 2 && r.joined === 'joined' && r.seen && !r.after, '바베이도스 — 도브호가 돌아옴 · 밀 10통 제값(금화 +' + r.pay + ')');

    // ---------------------------------------------------------------- ④ ⑤ 포인트 컴포트 · 세인트메리스
    r = await page.evaluate(async () => {
      const s = G.Game.state, MD = G.Maryland, out = {};
      let g0 = s.player.gold; __at(250, 1634, 2, 25); out.pOpen = MD.pending(); __ask.push('paid'); __said.length = 0; await MD.check();
      out.fleet = MD.state().fleet; out.fleetPay = g0 - s.player.gold; out.spain = __said.some(t => /에스파냐 함대/.test(t));
      __cargo('woolcloth', 12); __cargo('iron', 3);
      g0 = s.player.gold; __at(258, 1634, 3, 25); out.aOpen = MD.pending(); __said.length = 0; __ask.push('woolcloth'); await MD.check();
      out.ironDis = __said.some(t => /쇠 10통.*\(막힘\)/.test(t)); out.wannas = __said.some(t => /^와나스: .*가라고도/.test(t)); out.noLateDove = !__said.some(t => /체서피크 어귀에서 우리를/.test(t));
      out.pay = s.player.gold - g0; out.rel = __has('md_relation'); out.roa = __has('md_roanoke'); out.cloth = s.fleet.cargo.woolcloth.q;
      out.sail = MD.state().sail; out.esc = G.Escort.now(); out.purchase = MD.state().purchase; out.after = MD.pending();
      s.date = { y: 1634, m: 4, d: 1 }; out.news = MD.daily().length;
      return out;
    });
    ok(r.pOpen && r.fleet === 'paid' && r.fleetPay === 300 && r.spain, '포인트 컴포트(제임스타운) — 하비 총독 · 플리트의 삯 300');
    ok(r.aOpen && r.wannas && r.ironDis && r.noLateDove, '세인트메리스 — 와나스 「가라고도…」 · 쇠가 모자라면 막힘 · 도브호는 이미 만났다');
    ok(r.purchase === 'woolcloth' && r.cloth === 2 && r.roa && r.rel && r.pay === 1800, '모직물 10통 → 로노크 조개 구슬 · 항해기 사본 · 삯 1800');
    ok(r.sail === 'done' && r.esc === null && !r.after && r.news === 0, '호위 끝 · 다시 안 뜬다 · 겪은 일(성 클레멘트·세인트메리스)은 소식에 안 나온다');

    // ---------------------------------------------------------------- ⑥ ⑦ 포코모크 · 종교 관용법 · 소식
    r = await page.evaluate(async () => {
      const s = G.Game.state, MD = G.Maryland, out = {};
      s.fleet.crew = 40;
      __at(258, 1635, 3, 20); out.pEarly = MD.pending();
      __at(258, 1635, 4, 10); out.pOpen = MD.pending(); __ask.push('guns'); __said.length = 0; await MD.check();
      out.poco = MD.state().poco; out.crew = s.fleet.crew; out.corn = __said.some(t => /^토머스 콘월리스: .*코카트리스/.test(t));
      const n = []; for (let y = 1635; y <= 1648; y++) for (let m = 1; m <= 12; m++) { s.date = { y, m, d: 28 }; n.push.apply(n, MD.daily().map(x => x.text)); }
      out.n = n;
      __at(258, 1649, 4, 1); out.tOpen = MD.pending(); __ask.push('all'); __said.length = 0; await MD.check();
      out.tol = MD.state().tol; out.item = __has('md_toleration'); out.half = __said.some(t => /^윌리엄 스톤: .*(반만|문부터)/.test(t)); out.brent = __said.some(t => /^마거릿 브렌트:/.test(t));
      const m = []; for (let y = 1649; y <= 1700; y++) { s.date = { y, m: 12, d: 31 }; m.push.apply(m, MD.daily().map(x => x.text)); }
      out.m = m;
      return out;
    });
    ok(!r.pEarly && r.pOpen && r.corn, '1635.4 세인트메리스 — 콘월리스와 코카트리스호');
    ok(r.poco === 'guns' && r.crew === 39, '포수를 빌려줌 — 포술 0이면 포수 하나를 잃는다');
    ok(!r.n.some(t => /【포코모크 강】/.test(t)) && ['【켄트섬】', '【브렌트 자매】', '【타약의 세례】', '【약탈의 시절】', '【레너드 캘버트】', '【목소리와 표】'].every(k => r.n.some(t => t.indexOf(k) >= 0)), '소식 1635~1648 — 포코모크는 없고 켄트섬·브렌트·세례·약탈·레너드·「목소리와 표」');
    ok(r.n.some(t => /켄트섬/.test(t) && /제독의 포수/.test(t)) && r.n.some(t => /레너드 캘버트】/.test(t) && /아크호에서 함께/.test(t)), '제독이 한 일이 소식에 한 줄씩 붙는다');
    ok(r.tOpen && r.tol === 'all' && r.item && r.half && r.brent, '1649.4 종교 관용법 — 「모두에게」 · 스톤의 대답 · 브렌트 · 사본');
    ok(!r.m.some(t => /【종교 관용법】/.test(t)) && ['관용법의 폐지', '세번 강', '볼티모어 경의 복귀', '【세실 캘버트】', '개신교 연합', '아나폴리스'].every(k => r.m.some(t => t.indexOf(k) >= 0)) && r.m.some(t => /런던의 저택/.test(t)), '소식 1649~ — 폐지·세번 강·복귀·세실의 죽음·개신교 연합·아나폴리스');

    // ---------------------------------------------------------------- ⑧ 다른 길
    r = await page.evaluate(async () => {
      const MD = G.Maryland, out = {};
      // 1649에 처음 만남 — 지난 소식은 건너뛴다
      let s = __newGame(); s.date = { y: 1633, m: 1, d: 1 }; MD.daily();
      __at(258, 1649, 3, 10); out.open = MD.pending(); __ask.push('watch'); __said.length = 0; await MD.check(); out.intro = __said.some(t => /열다섯 해 전/.test(t)); out.noItem = !__has('md_toleration');
      s.date = { y: 1649, m: 3, d: 11 }; out.old = MD.daily().length;
      s.date = { y: 1655, m: 12, d: 31 }; out.later = MD.daily().map(x => x.text);
      // 신부를 늦게 데려가면
      s = __newGame(); __at(38, 1633, 10, 1); __ask.push('jesuit'); await MD.check();
      __at(39, 1633, 11, 25); MD.pending(); out.late = MD.state().jesuit; out.dropped = !__has('md_jesuits');
      // 런던에서 지켜보고 카우스에서 사양
      s = __newGame(); __at(38, 1633, 8, 2); __ask.push('watch'); await MD.check(); __at(39, 1633, 10, 2); __ask.push('no'); await MD.check(); out.no = MD.state().sail; out.noEsc = !G.Escort.now();
      // 호위를 그만두면
      s = __newGame(); __at(39, 1633, 11, 1); __ask.push('yes'); await MD.check(); out.started = !!MD.voyage();
      G.Escort.fail('quit'); out.lost = MD.state().sail; __at(258, 1634, 3, 1); out.noArrive = !MD.pending();
      return out;
    });
    ok(r.open && r.intro && r.noItem && r.old === 0, '1649에 세인트메리스에서 처음 만남 — 지켜보면 사본 없음 · 지난 소식 건너뜀');
    ok(r.later.some(t => /관용법의 폐지/.test(t)) && r.later.some(t => /세번 강/.test(t)), '그 뒤의 소식은 나온다');
    ok(r.late === 'late' && r.dropped, '11.21을 넘기면 신부 일행은 제 길로 간다');
    ok(r.no === 'no' && r.noEsc, '카우스에서 사양');
    ok(r.started && r.lost === 'lost' && r.noArrive, '호위를 그만두면 아크호는 제 힘으로 — 세인트메리스 도착 장면 없음');

    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 3).join(' / ') : ''));
    console.log('maryland_smoke: ' + nOk + '건 통과');
  } catch (e) {
    console.error('✗ ' + e.message); process.exitCode = 1;
  } finally { await browser.close(); }
})();
