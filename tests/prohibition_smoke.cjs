/* 금주령 (2026-12-19) — node tests/prohibition_smoke.cjs   (BROWSER_EXE=크롬 경로)
   ① 자료: 금주령 목록 · 나라 이름이 그때 실제로 다스리는 도시가 있다 · 조선 기근 금주령은 기근의 때를 쓴다
   ② 어디에 걸리나: 이스탄불 1563(쉴레이만, 이스탄불만) · 아테네 1563 없음 · 1635 무라드 4세(제국 전체·강) · 1630 없음 · 리스본은 없음
   ③ 술집: 「술을 주문한다」를 누르면 주인·여급이 「술집인데 술을 못 … 무라드 4세의 명으로 금주령이 반포」 — 돈이 들지 않는다 · 한턱도 막힌다
   ④ 교역소: 술은 구입 목록에서 비활성 · 사려 하면 막힌다 · 시세 0닢 · 「모두 판다」 → 0닢 · 일지에 남고 금주령을 「안다」
   ⑤ 몰래 사는 상인: 술을 싣고 들어서면 갈라타의 두 상인 — 값 = 최근에 본 값 × 3.5 · 한 번에 cap통 · 다시 오는 간격 · 들키면 몰수·벌금
   ⑥ 소식: 1634년 1월 1일 이스탄불에서 소식 · 1640년에 풀렸다 · 조선 주막 · 아즈텍 「법으로」
   콘솔 오류 0. */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let pw; try { pw = require('playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const browser = await pw.chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_TUNNEL|ERR_FILE_NOT_FOUND|ERR_NAME|Failed to load/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Prohibition && G.Prohibition.hooked, null, { timeout: 120000 });

    // ---------------------------------------------------------------- ① 자료
    let r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI;
      window.__said = []; window.__ask = []; window.__confirm = []; window.__win = [];
      UI.say = async (t, o) => { window.__said.push(((o && o.name) ? o.name + ': ' : '') + t); };
      UI.alert = async () => {}; UI.toast = (t) => { window.__said.push('[알림] ' + t); };
      UI.ask = async (t, o) => { window.__said.push('[물음] ' + t + ' / ' + o.map(x => x.label).join(' / ')); const want = window.__ask.shift(); const hit = o.find(x => x.value === want); return (hit || o[0]).value; };
      UI.confirm = async (t) => { window.__said.push('[확인] ' + t); const v = window.__confirm.shift(); return v === undefined ? true : v; };
      UI.choose = async () => null;
      UI.window = (o) => { window.__said.push('[창] ' + o.title); window.__lastWin = o.html; const v = window.__win.shift(); return { result: Promise.resolve(v === undefined ? null : v), close() {} }; };
      UI.fade = async (f) => f();
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 3; });
      const s = G.Game.state = G.State.newGame({ name: '시험 제독', nation: 'PT', job: 'merchant', age: 30, birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.settings.res = 0.35; s.player.born.y = 1530; if (s.life) delete s.life.end;
      const PR = G.Prohibition, D = G.Dominion, bad = [];
      PR.all().forEach(P => {
        const sp = PR.span(P); if (!(sp[0] && sp[1] >= sp[0])) { bad.push(P.id + ' 때'); return; }
        const y = Math.floor(sp[0] / 10000), m = Math.floor(sp[0] / 100) % 100;
        const n = G.CITY_DATA.filter(c => c && D.ownerAt(c, y, m) === P.nation && (!P.cities || P.cities.indexOf(c.name) >= 0)).length;
        if (!n) bad.push(P.id + ' 도시 0');
        if (!G.PROHIB_SMUGGLERS[P.smug]) bad.push(P.id + ' 상인');
      });
      const gy = PR.get('jo_gyeongsin');
      return { n: PR.all().length, drought: PR.all().filter(P => P.drought).length, bad, gy: PR.span(gy), lv: PR.all().map(P => P.lv) };
    });
    ok(r.n >= 15 && !r.bad.length, '금주령 ' + r.n + '가지 (조선 가뭄 금주령 ' + r.drought + ') · 그때 다스린 도시가 모두 있다' + (r.bad.length ? ' — ' + r.bad.join(', ') : ''));
    ok(r.gy[0] === 16700501 && r.gy[1] === 16711231, '경신대기근 금주령 = 기근의 때 ' + r.gy.join('~'));
    ok(r.lv.every(v => v >= 1 && v <= 3) && r.lv.indexOf(3) >= 0, '세기 1~3');

    // ---------------------------------------------------------------- ② 어디에 걸리나
    r = await page.evaluate(() => {
      const s = G.Game.state, PR = G.Prohibition, ist = G.CITY_DATA[112], ath = G.CITY_DATA[72];
      const lis = G.CITY_DATA.find(c => c && c.name === '리스본');
      const at = (y, m, c) => { s.date = { y, m, d: 1 }; const P = PR.at(c); return P ? P.id : null; };
      return { i1563: at(1563, 5, ist), a1563: at(1563, 5, ath), i1630: at(1630, 5, ist), i1635: at(1635, 5, ist), a1635: at(1635, 5, ath), l1635: at(1635, 5, lis),
        sp: G.R.sellPrice(ist, 'wine'), cap: G.R.stockCapacity(ist, 'wine'), silk: G.R.sellPrice(ist, 'silk') > 0, lsp: G.R.sellPrice(lis, 'wine') > 0 };
    });
    ok(r.i1563 === 'suleiman1562' && r.a1563 === null, '1563년: 이스탄불만 쉴레이만 금주령 (아테네 없음)');
    ok(r.i1630 === null && r.i1635 === 'murad4' && r.a1635 === 'murad4' && r.l1635 === null, '1630년 없음 · 1635년 무라드 4세(이스탄불·아테네) · 리스본 없음');
    ok(r.sp === 0 && r.cap === 0 && r.silk && r.lsp, '1635년 이스탄불 포도주 시세 0 · 재고 0 (비단은 그대로, 리스본 포도주도 그대로)');

    // ---------------------------------------------------------------- ③ 술집
    r = await page.evaluate(async () => {
      const s = G.Game.state, ist = G.CITY_DATA[112], TV = G.Scenes.city.B.tavern;
      s.loc = { mode: 'city', city: 112, lon: ist.lon, lat: ist.lat };
      s.date = { y: 1635, m: 5, d: 1 };
      const g0 = s.player.gold;
      const item = TV.menu(ist).filter(Boolean).find(x => x.icon === 'mug');
      window.__said = [];
      await item.onClick();
      const said = window.__said.slice(); window.__said = [];
      await TV.treat(ist);
      const treat = window.__said.slice();
      const ch = G.U.chance; G.U.chance = () => false;   // 여급이 말한다
      window.__said = []; await G.Prohibition.tavern(ist); G.U.chance = ch;
      const maid = window.__said.slice();
      return { label: item.label, sub: item.sub, said, treat, maid, gold: s.player.gold - g0, known: !!G.Prohibition.state().known.murad4 };
    });
    ok(r.label === '술을 주문한다' && r.sub === '금주령', '술집 메뉴: ' + r.label + ' [' + r.sub + ']');
    ok(r.said.some(t => /인데 술을 못 (팔아요|판다네)\. 오스만 제국 술탄 무라드 4세의 명으로 금주령이 반포되었(어요|네)\./.test(t)), '거절: ' + r.said[0].split('\f')[0]);
    ok(r.treat.some(t => /술을 못/.test(t)) && r.gold === 0 && r.known, '한턱도 막힌다 · 돈은 그대로 · 금주령을 안다');
    ok(/술집인데 술을 못 팔아요\. 오스만 제국 술탄 무라드 4세의 명으로 금주령이 반포되었어요\./.test(r.maid[0] || '') && /\f어기면 목이 달아나요/.test(r.maid[0] || ''), '여급: ' + (r.maid[0] || '').replace('\f', ' / '));

    // ---------------------------------------------------------------- ④ 교역소
    r = await page.evaluate(async () => {
      const s = G.Game.state, ist = G.CITY_DATA[112], TR = G.Scenes.city.B.trade, PR = G.Prohibition;
      delete PR.state().known.murad4;
      // 구입 목록 — 이 도시에 포도주가 없으면 넣어서 본다
      const had = ist.goods.slice(); if (ist.goods.indexOf('wine') < 0) ist.goods.push('wine');
      window.__said = []; window.__win = [null];
      await TR.buy(ist);
      const html = window.__lastWin || '';
      const row = (html.match(/<tr[^>]*data-id="wine"[^>]*>.*?<\/tr>/) || [''])[0];
      ist.goods.length = 0; had.forEach(x => ist.goods.push(x));
      const block = PR.buyBlock(ist, 'wine');
      // 매각: 포도주 200통 · 비단 10통 → 「모두 판다」
      s.fleet.cargo = { wine: { q: 200, cost: 20, from: 1, d: s.day, lots: { 1: { q: 200, cost: 20 } } }, silk: { q: 10, cost: 50, from: 1, d: s.day, lots: { 1: { q: 10, cost: 50 } } } };
      const est = TR.estimate(ist, 'wine', 200).total;
      const g0 = s.player.gold;
      window.__said = []; window.__win = ['all', null]; window.__confirm = [true];
      await TR.sell(ist);
      const sellHtml = window.__said.join('\n');
      const silkGain = s.player.gold - g0;
      return { row, block, est, sellConfirm: sellHtml, silkGain, wine: !!s.fleet.cargo.wine, dumped: PR.state().dumped.murad4, known: !!PR.state().known.murad4,
        log: s.log.map(x => x.t).filter(t => /금주령/.test(t)).slice(-2) };
    });
    ok(/금주령 · 살 수 없음/.test(r.row) && !/class="click"/.test(r.row) && !/bpick/.test(r.row), '구입 목록: 포도주 줄은 비활성 (누를 수 없음)');
    ok(/금주령 중이라 포도주는 들이지도 팔지도 못하네/.test(r.block), '사려 하면: ' + r.block.slice(0, 40) + '…');
    ok(r.est === 0, '포도주 200통의 매각 예상 0닢');
    ok(/0닢에 넘어갑니다/.test(r.sellConfirm) && !r.wine && r.dumped === 200 && r.known && r.silkGain > 0, '「모두 판다」 — 포도주 200통은 0닢(비단 값 ' + r.silkGain + '닢만) · 0닢에 넘긴 200통을 적어 둔다');

    // ---------------------------------------------------------------- ⑤ 몰래 사는 상인
    r = await page.evaluate(async () => {
      const s = G.Game.state, ist = G.CITY_DATA[112], PR = G.Prohibition, U = G.U;
      s.fleet.cargo = { wine: { q: 900, cost: 20, from: 1, d: s.day, lots: { 1: { q: 900, cost: 20 } } }, brandy: { q: 50, cost: 30, from: 1, d: s.day, lots: { 1: { q: 50, cost: 30 } } } };
      const P = PR.get('murad4'), cap = PR.cap(ist), pw = PR.price(P, 'wine'), pb = PR.price(P, 'brandy');
      const seenW = Math.max(G.WangMerch.seen('wine').p, G.GOOD.wine.p);
      const pend = PR.pending(), todo = PR.todo(ist).map(t => t.text);
      const chance0 = U.chance; U.chance = () => false;   // 들키지 않는다
      const g0 = s.player.gold;
      window.__said = []; window.__ask = ['sell'];
      await PR.check();
      U.chance = chance0;
      const said = window.__said.slice();
      const got = s.player.gold - g0, left = (s.fleet.cargo.wine ? s.fleet.cargo.wine.q : 0) + (s.fleet.cargo.brandy ? s.fleet.cargo.brandy.q : 0);
      const pend2 = PR.pending();
      // 들키는 경우 — 간격이 지난 뒤
      s.day += 50; s.player.gold = 100000;
      U.chance = () => true;
      window.__said = []; window.__ask = ['sell'];
      await PR.check();
      U.chance = chance0;
      const caught = window.__said.slice();
      return { cap, pw, pb, seenW, pend, todo, said, got, left, pend2, caught, gold2: s.player.gold, after: (s.fleet.cargo.wine ? s.fleet.cargo.wine.q : 0), deals: PR.state().deals, nCaught: PR.state().caught };
    });
    ok(r.pend && r.todo.length === 1 && /야니·사라에게 실은 술을 몰래 넘긴다/.test(r.todo[0]), '술을 싣고 이스탄불 — 할 일: ' + r.todo[0]);
    ok(r.said.some(t => /^야니: .*냄새/.test(t)) && r.said.some(t => /^야니: 교역소에 술을 0닢에 넘긴 배/.test(t)), '갈라타의 야니·사라가 다가온다 (0닢에 넘긴 일을 안다)');
    ok(r.pw === Math.round(r.seenW * 3.5) && r.pb > r.pw, '값 = 최근에 본 값 × 3.5 (포도주 ' + r.pw + '닢 · 브랜디 ' + r.pb + '닢)');
    const expect = 50 * r.pb + (r.cap - 50) * r.pw;
    ok(r.got === expect && r.left === 950 - r.cap, '한 번에 ' + r.cap + '통 (브랜디부터) — 금화 +' + r.got + ' · 남은 술 ' + r.left + '통');
    ok(!r.pend2, '거래한 뒤에는 한동안 다시 오지 않는다');
    ok(r.caught.some(t => /순라꾼에게 들켰다! 술은 모두 몰수되고 벌금/.test(t)) && r.after === 950 - 2 * r.cap && r.gold2 < 100000 && r.nCaught === 1, '들키면 몰수·벌금: ' + (100000 - r.gold2) + '닢');

    // ---------------------------------------------------------------- ⑥ 소식 · 조선 · 아즈텍 · 끝
    r = await page.evaluate(async () => {
      const s = G.Game.state, PR = G.Prohibition, ist = G.CITY_DATA[112], TV = G.Scenes.city.B.tavern;
      s.prohib = null;
      s.loc = { mode: 'city', city: 112, lon: ist.lon, lat: ist.lat };
      s.date = { y: 1633, m: 12, d: 31 }; G.World.daily();
      s.date = { y: 1634, m: 1, d: 1 }; s.day += 1;
      const news = G.World.daily().filter(x => /무라드 4세의 금주령/.test(x.text)).map(x => x.text);
      s.date = { y: 1640, m: 2, d: 9 }; s.day += 2200; G.World.daily();
      const over = s.log.map(x => x.t).filter(t => /무라드 4세의 금주령이 풀렸다/.test(t)).length;
      // 조선 — 경신대기근 때 한양 주막
      const hy = G.CITY_DATA[190];
      s.loc = { mode: 'city', city: 190, lon: hy.lon, lat: hy.lat };
      s.date = { y: 1670, m: 7, d: 1 };
      const P = PR.at(hy);
      window.__said = []; await PR.tavern(hy);
      const jo = window.__said[0] || '';
      // 아즈텍 — 1500년 테노치티틀란: 「법으로」
      const tn = G.CITY_DATA[200];
      s.loc = { mode: 'city', city: 200, lon: tn.lon, lat: tn.lat };
      s.date = { y: 1500, m: 7, d: 1 };
      window.__said = []; await PR.tavern(tn);
      const az = window.__said[0] || '';
      s.date = { y: 1700, m: 7, d: 1 };
      return { news, over, jo: P && P.id, joLine: jo, az, venue: TV.title(hy) };
    });
    ok(r.news.length === 1 && /세기: 강/.test(r.news[0]), '1634년 1월 1일 소식: ' + r.news[0].slice(0, 46) + '…');
    ok(r.over === 1, '1640년 2월 9일 — 풀렸다고 일지에');
    ok(r.jo === 'jo_gyeongsin' && new RegExp(r.venue + '인데 술을 못').test(r.joLine) && /조선 .*의 명으로 금주령이 반포/.test(r.joLine), '1670년 한양 ' + r.venue + ': ' + r.joLine.split('\f')[0]);
    ok(/의 법으로 술을 금하고/.test(r.az), '1500년 테노치티틀란: ' + r.az.split('\f')[0]);

    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''));
    console.log('prohibition_smoke: 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error('prohibition_smoke: 실패 —', e.message); process.exit(1); });
