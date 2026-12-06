/* 제독의 무역회사 (2026-12-04) — node tests/firm_smoke.js   (BROWSER_EXE=크롬 경로)
   ① 세우는 때: 1600년 전에는 못 세운다 · 개척 도시 가까이 해적 본부(1598년까지)면 일찍 · 1601년이면 여느 때 · 상선대·해적단 2개
   ② 세우기: 본부 메뉴 「무역회사를 세운다」 · 역사 회사가 경쟁사 명단에 · 그 바다에 가상의 회사(고용되지 않은 유럽·아시아 항해사가 대표 — 능력·특기 +, 술집에서 사라짐)
   ③ 항구 영향력: 판 물건·투자로 오른다 · 우호항·동맹항 단계 · 사는 값·재고 이점 · 40% 밑이면 잃는다(교역로 끊김) · 위기 알림
   ④ 교역로: 상선대가 오가며 ★이 쌓이고 이익 덤 · 끊기면 석 달마다 ★ 하나
   ⑤ 경쟁사: 달마다 노리고 밀어 넣는다 · 기세 · 해적단 견제(기세 −·악명 +) · 가상 회사 몰락 → 대표는 철새(능력 그대로) → 인수(교역로 ★ 절반)
   ⑥ 회사 사건 11가지가 저마다 끝까지 돈다 · 연보
   ⑦ 저장·불러오기: 대표의 능력이 다시 입혀지고, 새 게임에서는 본디대로
   ⑧ 실제 창: 회사 화면 열고 닫기 · 해도 깃발
   콘솔 오류 0. */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let pw; try { pw = require('playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }
const ROOT = path.resolve(__dirname, '..');
const language = process.env.LOGH_FIRM_LANG || (process.env.LOGH_FIRM_EN === '1' ? 'en' : 'ko');
const localized = language !== 'ko';
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const browser = await pw.chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(lang => { localStorage.setItem('pu.lang', lang); }, language);
    await page.goto(process.env.LOGH_GAME_URL || pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Firm && G.Firm.hooked && G.FirmUI && G.FirmUI.hooked, null, { polling: 100, timeout: 120000 });

    // ---------------------------------------------------------------- 준비
    let r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.U.rng = G.U.makeRng(20261206);
      const UI = G.UI;
      window.__ui = { say: UI.say, alert: UI.alert, confirm: UI.confirm, ask: UI.ask, choose: UI.choose, number: UI.number, prompt: UI.prompt };
      UI.say = async () => {}; UI.alert = async () => {}; UI.confirm = async () => true; UI.toast = () => {}; UI.fade = async fn => { fn(); };
      UI.ask = async (t, o) => (o.find(x => !x.disabled && !x.dis) || o[0]).value; UI.choose = async (t, o) => (o && o[0] ? o[0].value : null);
      UI.prompt = async (t, v) => v; UI.number = async o => o.value;
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 2; });
      const s = G.Game.state = G.State.newGame({ name: '시험 제독', nation: 'PT', job: 'adventurer', age: 30, birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.date = { y: 1590, m: 1, d: 1 }; s.settings.res = 0.35; s.player.born.y = 1560; if (s.life) delete s.life.end;
      G.Lair._hold('med');
      const d = G.Lair.data('med'), c = G.CITY_DATA[d.id];
      s.loc = { mode: 'city', city: c.id, lon: c.lon, lat: c.lat };
      const R = G.R;
      s.fleet.ships = [s.fleet.ships[0], R.newShip('caravel', '산타 루치아'), R.newShip('lcaravel', '상 페드루'), R.newShip('hulk', '마르가리다'), R.newShip('cog', '작은 별'), R.newShip('caravel', '바람'), R.newShip('cog', '물결')];
      s.fleet.crew = R.crewMax(); s.fleet.food = 30; s.fleet.water = 30;
      const want = G.MATES.filter(m => m.y && m.y[0] <= 1590 && m.y[1] >= 1595 && !m.eventOnly && !m.wd && m.id !== 'rocco' && G.Frontier.mateReady(m, 1590)).slice(0, 8);
      want.forEach(m => s.mates.push({ id: m.id, role: 'none', joined: s.day, loyal: 80 }));
      s.player.gold = 3000000; s.player.bank = 0;
      return { city: c.id, name: c.name, mates: s.mates.length, ships: s.fleet.ships.length };
    });
    ok(r.mates >= 6 && r.ships === 7, '해적 섬 「' + r.name + '」 · 배 7척 · 부하 ' + r.mates + '명 · 1590년');
    const LAIR = r.city;

    // ---------------------------------------------------------------- ① 세우는 때
    r = await page.evaluate(() => {
      const FM = G.Firm, c = G.CITY_DATA[G.Game.state.loc.city], out = {};
      out.none = FM.canFound(c);
      const items = G.Scenes.city.B.lairhq.menu(c).filter(Boolean).map(i => i.label);
      out.item = items.indexOf('무역회사를 세운다') >= 0; out.after = items.indexOf('무역회사를 세운다') === items.findIndex(l => /상선대/.test(l)) + 1;
      // 상선대 · 해적단 하나씩
      const SQ = G.Squads, s = G.Game.state;
      const qm = SQ.form(c, 'merchant', s.fleet.ships.slice(1, 4), s.mates.slice(0, 3));
      const qp = SQ.form(c, 'pirate', s.fleet.ships.slice(1, 4), s.mates.slice(0, 3));
      out.formed = !!qm && !!qp;
      out.date = FM.canFound(c);
      // 개척 도시를 해적 섬 가까이 — 가장 가까운 개척 터
      let best = null; G.COLONY_SITES.forEach(x => { const d = G.Geo.dist(c.lon, c.lat, x.lon, x.lat); if (!best || d < best.d) best = { x, d }; });
      out.siteDist = Math.round(best.d);
      if (best.d > G.BALANCE.firm.early.near) G.BALANCE.firm.early.near = Math.ceil(best.d) + 1;   // 시험: 가까운 터가 없으면 거리를 늘려서
      s.colony = { list: [{ id: 1000, key: best.x.key, nat: 'PT', name: '새 시험항', stage: 2, founded: 15800101, gov: false, built: [] }], call: null };
      G.Colony.apply();
      out.early = FM.canFound(c);
      out.pair = FM.earlyPair() ? FM.earlyPair().colony.name : null;
      // 1599년에 처음 갖추면 자격이 없다
      const keep = s.firm.earlyQ; delete s.firm.earlyQ; s.date = { y: 1599, m: 3, d: 1 };
      out.late = FM.canFound(c).ok;
      s.firm.earlyQ = keep; s.date = { y: 1590, m: 1, d: 1 };
      return out;
    });
    ok(!r.none.ok && r.none.why.length >= 2, '1590년 · 상선대 없음 → 못 세운다 (' + r.none.why.join(' / ') + ')');
    ok(r.item && r.after, '해적 본부 메뉴에 「무역회사를 세운다」 — 상선대·해적단 바로 아래');
    ok(r.formed && !r.date.ok && r.date.why.length === 1, '상선대·해적단 둘을 꾸렸지만 1600년 전이라 못 세운다');
    ok(r.early.ok && r.early.early, '개척 도시(' + r.pair + ', 해적 섬에서 ' + r.siteDist + '°) 가까이 해적 본부 → 동인도 회사보다 먼저 세울 수 있다');
    ok(!r.late, '1599년에 처음 갖추면 일찍 세울 자격이 없다 (1598년까지)');
    r = await page.evaluate(() => {
      const FM = G.Firm, c = G.CITY_DATA[G.Game.state.loc.city], s = G.Game.state;
      const keep = s.colony; s.colony = { list: [], call: null }; delete s.firm.earlyQ; G.Colony.apply();
      s.date = { y: 1601, m: 1, d: 2 };
      const a = FM.canFound(c).ok;
      s.colony = keep; G.Colony.apply(); s.date = { y: 1590, m: 1, d: 1 };
      s.firm.earlyQ = 15900101;
      return { a, nl: (G.BALANCE.firm.openBy['네덜란드']) };
    });
    ok(r.a && r.nl === 16020320, '1601년이면 여느 때 세울 수 있다 (네덜란드 고향이면 1602-03-20부터)');

    // ---------------------------------------------------------------- ② 세우기
    r = await page.evaluate(async () => {
      const FM = G.Firm, c = G.CITY_DATA[G.Game.state.loc.city], s = G.Game.state;
      const scr = G.FirmBook.open; G.FirmBook.open = async () => {}; await G.FirmUI.foundFlow(c); G.FirmBook.open = scr;
      const f = s.firm, v = f.rivals.filter(x => !x.real), real = f.rivals.filter(x => x.real).map(x => x.id);
      const boss = v[0] && v[0].boss, d = boss && G.MATE[boss], b0 = boss && FM.baseStats(boss);
      return { name: f.name, base: f.base, real, virt: v.map(x => x.name + '(' + x.bossName + '·' + x.nat + '·' + G.Firm.zoneName(x.zone) + ')'), boss,
        up: d && b0 ? [d.st[1] - b0.st[1], d.st[3] - b0.st[3], (d.sk.acct || 0) - (b0.sk.acct || 0)] : null, gone: !!s.flags['gone_' + boss], ready: boss ? G.Frontier.mateReady(d, 1590) : null,
        nat: v[0] && v[0].nat, west: G.FIRM_WEST.concat(G.FIRM_ASIA).indexOf(v[0] && v[0].nat) >= 0, ally: FM.myAllies().map(id => G.CITY_DATA[id].name), item: G.Scenes.city.B.lairhq.menu(c).filter(Boolean).map(i => i.label).indexOf('회사 장부') >= 0 };
    });
    ok(r.name && r.base === LAIR, '회사를 세웠다: 「' + r.name + '」');
    ok(r.real.indexOf('co:pt') >= 0 && r.real.indexOf('co:es') >= 0 && r.real.indexOf('co:voc') < 0, '역사 회사가 경쟁사로 — ' + r.real.join(', ') + ' (아직 서지 않은 VOC는 없다)');
    ok(r.virt.length >= 1 && r.west, '가상의 회사: ' + r.virt.join(', '));
    ok(r.up && r.up[0] === 6 && r.up[1] === 6 && r.up[2] >= 0, '대표가 되자 지력 +' + r.up[0] + ' · 매력 +' + r.up[1] + ' · 회계 +' + r.up[2]);
    ok(r.gone && r.ready === false, '대표는 술집·바다에 따로 나타나지 않는다');
    ok(r.item, '이제 메뉴는 「회사 장부」');

    // ---------------------------------------------------------------- ③ 항구 영향력
    r = await page.evaluate(() => {
      const FM = G.Firm, s = G.Game.state, f = s.firm, out = {};
      const lis = G.CITY_DATA.find(c => c && c.name === '리스본'), qm0 = G.Squads.list().find(q => q.kind === 'merchant');
      const alex = ['앤트워프', '세비야', '제노바', '런던', '마르세유'].map(n => G.CITY_DATA.find(c => c && c.name === n)).find(c => c && G.Squads.setRoute(qm0, lis.id, c.id, 'auto', 'auto'));
      out.lis = lis.id; out.alex = alex.id;
      out.s0 = Math.round(FM.share(lis.id));
      const trade = G.Scenes.city.B.trade;
      s.fleet.cargo.pepper = { q: 800, cost: 30, d: s.day };
      const points = () => f.inf[lis.id]?.me || 0;
      const before = points(), gold = s.player.gold;
      trade.estimate(lis, 'pepper', 800);
      trade.estimate(lis, 'pepper', 500);
      out.preview = points() === before && s.fleet.cargo.pepper.q === 800 && s.player.gold === gold;
      trade.sellQty(lis, 'pepper', 800);
      const K = G.BALANCE.firm.inf; out.soldOnce = Math.abs(points() - before - (800 * G.GOOD.pepper.p / K.sellDiv * K.playerSell + K.playerVisit)) < 0.011;   // 손수 판 몫은 3배 · 그날 첫 거래 덤
      out.s1 = Math.round(FM.share(lis.id));
      out.t1 = FM.evalPort(lis.id).map(x => x.text)[0] || '';
      // 투자
      const pts = FM.invest(lis.id, 60000);
      out.pts = Math.round(pts);
      FM.evalPort(lis.id);
      out.s2 = Math.round(FM.share(lis.id)); out.tier = FM.tier(lis.id);
      out.buy = G.Influence.mult(lis, 'pepper', 'buy'); out.stock = G.Influence.mult(lis, 'pepper', 'stock');
      out.tag = G.Scenes.city.B.trade.sub ? G.Scenes.city.B.trade.sub(lis) : '';
      out.pt = Math.round(FM.rivalPts(FM.rivalById('co:pt'), lis.id));
      return out;
    });
    ok(r.preview && r.soldOnce && r.s1 > r.s0, '견적 두 건에는 영향력이 그대로, 후추 800통 실제 매각에 한 번 반영 (' + r.s0 + '% → ' + r.s1 + '%)');
    ok(r.s2 > 50 && r.tier === 2, '금화 60,000닢 투자(+' + r.pts + '점) → ' + r.s2 + '% 동맹항');
    ok(Math.abs(r.buy - 0.9) < 1e-6 && Math.abs(r.stock - 1.5) < 1e-6, '동맹항 이점: 사는 값 ×' + r.buy + ' · 재고 ×' + r.stock);
    ok(/%/.test(r.tag) && /동맹항/.test(r.tag), '교역소 메뉴 글: 「' + r.tag + '」');
    const LIS = r.lis, ALEX = r.alex;

    // ---------------------------------------------------------------- ④ 교역로: 세월을 보낸다
    r = await page.evaluate(async ({ LIS, ALEX, DAYS }) => {
      const FM = G.Firm, SQ = G.Squads, s = G.Game.state, f = s.firm;
      const qm = SQ.list().find(q => q.kind === 'merchant'); let out_route;
      out_route = SQ.setRoute(qm, LIS, ALEX, 'auto', 'auto');
      qm.at = { mode: 'port', city: LIS, since: s.day - 10 };
      const t0 = s.day, news = [];
      const dbg = { life: s.life && s.life.end, era: G.EraEnd && G.EraEnd.over(s), eraEnd: s.eraEnd, ed: G.EraEnd && G.EraEnd.date() };
      const raid = G.BALANCE.firm.raid, sink = raid.sink;
      raid.sink = 0;   // 연보·교역로 시험 중에는 상선을 유지하고, 습격과 몰락은 아래에서 따로 확인한다.
      try {
        for (let i = 0; i < DAYS; i++) {
          G.Game.passDays(1);
          if (i % 30 === 0) { FM.onSale(G.CITY_DATA[LIS], 'wine', 60); }   // 제독도 가끔 리스본에서 판다
        }
      } finally { raid.sink = sink; }
      dbg.after = { life: s.life && s.life.end, era: G.EraEnd.over(s), eraEnd: s.eraEnd, same: s === G.Game.state, day: s.day, gday: G.Game.state.day, date: s.date };
      const rec = FM.route(LIS, ALEX);
      return { route: out_route, to: G.CITY_DATA[ALEX].name, dbg, days: s.day - t0, n: rec ? rec.n : 0, star: rec ? FM.starOf(rec.n) : 0, trips: qm.trips, profit: qm.profit, log: qm.log.slice(-4).map(x => x.t || x),
        annals: f.annals.map(a => a.y + ' ' + a.head), year: s.date.y, rivals: f.rivals.filter(x => !x.dead).map(x => x.name + ' ' + Math.round(x.vigor)),
        allies: FM.myAllies().map(id => G.CITY_DATA[id].name), rally: Object.keys(f.rally).length, inf: Object.keys(f.inf).length };
    }, { LIS, ALEX, DAYS: +(process.env.DAYS || 760) });
    console.log('    항로 리스본 ⇄ ' + r.to + ' ' + r.route);
    console.log('    ' + r.days + '일 · 상선대 ' + r.trips + '번 닿음 · 남긴 돈 ' + r.profit + ' · 교역로 왕복 ' + r.n + ' ★' + r.star);
    r.log.forEach(l => console.log('      · ' + (typeof l === 'string' ? l : JSON.stringify(l))));
    console.log('    연보: ' + r.annals.join(' / '));
    console.log('    경쟁사: ' + r.rivals.join(' · ') + ' · 우리 동맹항: ' + r.allies.join(', ') + ' · 영향력 항구 ' + r.inf);
    ok(r.n > 0 && r.star >= 2, '상선대가 오가며 교역로 단골이 쌓였다 (왕복 ' + r.n + ' → ★' + r.star + ')');
    ok(r.annals.length >= Math.max(1, Math.floor((+(process.env.DAYS || 760)) / 365)), '해가 바뀔 때마다 회사 연보 (' + r.annals.length + '권)');
    r = await page.evaluate(({ LIS, ALEX }) => {
      const FM = G.Firm, rec = FM.route(LIS, ALEX), qm = G.Squads.list().find(q => q.kind === 'merchant');
      const n0 = rec.n, offRoute = FM.onSquadVisit(qm, qm.base, LIS, 0);
      const same = rec.n === n0;
      const extra = FM.onSquadVisit(qm, LIS, ALEX, 1000);
      return { b: FM.bonusOf(rec), extra, same, offRoute, qr: qm.route && [qm.route.a, qm.route.b].map(i => G.CITY_DATA[i].name).join('⇄'), rer: qm.rerouteM, why: FM.brokenWhy(rec), lossM: qm.lossM, blockM: qm.blockM };
    }, { LIS, ALEX });
    if (!(r.extra > 0)) console.log('    DBG', JSON.stringify(r));
    ok(r.extra === Math.round(1000 * r.b) && r.extra > 0, '이익 1,000닢에 단골 덤 +' + r.extra + '닢 (+' + Math.round(r.b * 100) + '%)');
    ok(r.same && r.offRoute === 0, '제3 항구에서 들어온 항해는 교역로 왕복으로 세지 않는다');

    // 동맹항을 빼앗기면 교역로가 끊기고 석 달마다 ★ 하나
    r = await page.evaluate(({ LIS, ALEX }) => {
      const FM = G.Firm, s = G.Game.state, f = s.firm, rv = FM.rivalById('co:pt'), out = {};
      const rec = FM.route(LIS, ALEX); rec.n = 16; out.star0 = FM.starOf(rec.n);
      f.ally[LIS] = 2; f.inf[LIS].me = 200; f.inf[LIS].inv = 0; delete f.warned[LIS]; delete f.lost[LIS]; FM.evalPort(LIS);   // 투자 지분은 따로 쌓이므로 비운다 · 앞선 760일의 경고·잃음 기록도 비운다
      f.inf[LIS].r[rv.id] = 0; const x0 = FM.shares(LIS), others = x0.total - x0.me; f.inf[LIS].r[rv.id] = Math.max(0, 200 / 0.42 - 200 - others); f.ally[LIS] = 2; delete f.lost[LIS]; delete f.warned[LIS]; out.warn = FM.evalPort(LIS).map(x => x.text).join(' | ');
      f.inf[LIS].r[rv.id] = 2000; out.lost = FM.evalPort(LIS).map(x => x.text).join(' | ');
      out.why = FM.brokenWhy(rec);
      FM.alive().forEach(x => { x._t = x.truce; x.truce = s.day + 9999; });   // 약탈형이 끼어들지 않게
      const msgs = []; FM.newMonth().forEach(x => msgs.push(x.text));
      out.brk = !!rec.brk; s.day += 95; FM.newMonth(); out.star1 = FM.starOf(rec.n);
      FM.alive().forEach(x => { x.truce = x._t; delete x._t; });
      const qm = G.Squads.list().find(q => q.kind === 'merchant'); out.noGain = FM.onSquadVisit(qm, LIS, ALEX, 1000);
      // 되찾는다
      f.inf[LIS].r[rv.id] = 10; f.inf[LIS].me = 400; FM.evalPort(LIS); out.back = !FM.brokenWhy(rec); out.tier = FM.tier(LIS);
      const rivals = f.rivals, influence = JSON.parse(JSON.stringify(f.inf[LIS]));
      f.rivals = [];
      const local = FM.shares(LIS).local;
      f.inf[LIS] = { me: local * 0.55, r: {} };
      FM.evalPort(LIS); FM.evalPort(LIS);
      out.localLoss = /동맹항에서 잃음/.test(FM.brokenWhy(rec));
      f.inf[LIS].me = local * 0.6;
      FM.evalPort(LIS);
      out.localBack = !FM.brokenWhy(rec);
      f.rivals = rivals; f.inf[LIS] = influence; FM.evalPort(LIS);
      return out;
    }, { LIS, ALEX });
    ok(/동맹항 위기/.test(r.warn), '위기 알림: ' + r.warn.slice(0, 60) + '…');
    ok(/잃었다/.test(r.lost) && /인도청/.test(r.why), '동맹항을 빼앗기자 교역로가 끊겼다 (' + r.why + ')');
    ok(r.brk && r.star1 === r.star0 - 1 && r.noGain === 0, '끊긴 채 석 달 → ★' + r.star0 + '→★' + r.star1 + ' · 끊긴 동안 덤 없음');
    ok(r.back && r.tier === 2, '영향력을 되찾자 다시 이어지고 동맹항');
    ok(r.localLoss && r.localBack, '경쟁사가 없어도 동맹항을 잃으면 끊기며 영향력을 회복하면 이어진다');

    // ---------------------------------------------------------------- ⑤ 경쟁사: 해적단 견제 · 몰락 · 인수
    r = await page.evaluate(() => {
      const FM = G.Firm, s = G.Game.state, f = s.firm, out = {};
      const qp = G.Squads.list().find(q => q.kind === 'pirate');
      while (qp.ships.length < 3) qp.ships.push(G.R.newShip('caravel', '보충 ' + qp.ships.length));
      while (qp.mates.length < qp.ships.length) { const m = G.MATES.find(d => G.Firm.unhired(d, s.date.y) && !d.wd); qp.mates.push({ id: m.id, loyal: 80 }); }
      G.Squads.reassign(qp); out.problem = G.Squads.problem(qp);
      let v = FM.alive().find(x => !x.real && FM.rivalZones(x).indexOf(qp.zone) >= 0 && G.MATE[x.boss]);
      if (!v) v = FM.spawnVirtual(qp.zone, []);
      out.name = v.name; out.boss = v.boss; out.v0 = v.vigor; out.noto0 = s.player.notoriety || 0;
      const h = FM.harass(qp, v); out.h = h && h.text; out.v1 = v.vigor; out.noto1 = s.player.notoriety;
      out.again = FM.harass(qp, v);   // 한 달에 한 번
      // 몰락
      v.vigor = 0.5; s.date.m = s.date.m === 12 ? 1 : s.date.m + 1;
      f.pend = ['poach', 'fire', 'rumor', 'boom'].map(id => ({ id, day: s.day }));
      const fell = FM.harass(qp, v); out.dead = !!v.dead; out.fell = fell && fell.fell.map(x => x.text).join(' ');
      out.gone = !!s.flags['gone_' + v.boss]; out.ready = G.MATE[v.boss] ? G.Frontier.mateReady(G.MATE[v.boss], s.date.y) : null;
      const b0 = FM.baseStats(v.boss), d = G.MATE[v.boss]; out.kept = b0 ? d.st[1] - b0.st[1] : null;
      out.offer = FM.offers().includes(v) && f.pend.length === 4;
      return out;
    });
    ok(r.v1 < r.v0 && r.noto1 > r.noto0, '해적단 견제: 「' + r.name + '」 기세 ' + Math.round(r.v0) + ' → ' + Math.round(r.v1) + ' · 악명 +' + (r.noto1 - r.noto0));
    ok(r.again === null, '한 해적단은 한 달에 한 번만');
    ok(r.dead && /무너졌다/.test(r.fell), '기세가 0 → 몰락: ' + r.fell.slice(0, 70) + '…');
    ok(!r.gone && r.kept === 6, '대표 ' + r.boss + '는 다시 철새 — 오른 능력은 그대로 (지력 +' + r.kept + ')' + (r.ready ? ' · 술집에 나타날 수 있다' : ''));
    ok(r.offer, '사건 대기열이 가득 차도 몰락한 회사의 인수 제안이 남는다');
    r = await page.evaluate(async () => {
      const FM = G.Firm, s = G.Game.state, f = s.firm, c = G.CITY_DATA[s.loc.city];
      const v = FM.offers()[0], price = FM.acquirePrice(v), g0 = s.player.gold, n0 = Object.keys(f.routes).length;
      s.player.gold = 0;
      await G.FirmUI.runPending(c);
      const retained = v.offerSeen && FM.offers().includes(v);
      s.player.gold = g0;
      await G.FirmUI.acquireFlow();
      return { retained, sold: v.sold, paid: g0 - s.player.gold, price, routes: Object.keys(f.routes).length - n0, rts: (v.routes || []).length };
    });
    ok(r.retained && r.sold === 'me' && r.paid === r.price, '자금 부족으로 미룬 회사를 인수했다 — 금화 ' + r.price + '닢 · 교역로 ' + r.routes + '/' + r.rts);

    // ---------------------------------------------------------------- ⑥ 회사 사건
    r = await page.evaluate(async () => {
      const FM = G.Firm, FU = G.FirmUI, s = G.Game.state, f = s.firm, c = G.CITY_DATA[s.loc.city], out = [];
      // 조건을 갖춘다: 동맹항 5곳 · 약한 경쟁사 · 10주년
      FM.portsInPlay().slice(0, 8).forEach(id => { FM.addMe(id, 500); FM.evalPort(id); });
      let w = FM.alive().find(x => !x.real) || FM.spawnVirtual(G.Ships.zone(c.lon, c.lat), []);
      if (!w) w = FM.spawnVirtual('atl', []);
      w.vigor = 10; w.focus = { c: FM.myAllies()[0], left: 3 };
      f.founded = (s.date.y - 5) * 10000 + 101;   // 창립 5주년 잔치
      FM.offers().forEach(o => { o.offerSeen = true; });
      // 대사를 모은다: 말하는 사람 · 글 (선택지 이름까지)
      const said = [], say0 = G.UI.say, ask0 = G.UI.ask;
      G.UI.say = async (t, who) => { said.push({ who: who && who.name, t: String(t), face: !!(who && who.portrait) }); };
      G.UI.ask = async (t, o, who) => { said.push({ who: who && who.name, t: String(t) + ' / ' + o.map(x => x.label).join(' / ') }); return (o.find(x => !x.disabled && !x.dis) || o[0]).value; };
      for (const e of G.FIRM_EVENTS) {
        // 앞 사건(해적 두목)이 약한 회사를 무너뜨리면 인수 제안이 먼저 끼어든다 — 제안은 본 것으로 하고, 부탁하러 올 약한 회사를 다시 세운다
        FM.offers().forEach(o => { o.offerSeen = true; });
        if (e.id === 'rescue' && !FU.NEED.weakRival()) { const v = FM.alive().find(x => !x.real && !x.sale) || FM.spawnVirtual(G.Ships.zone(c.lon, c.lat), []); if (v) { v.vigor = 10; delete v.lent; } }
        const ctx = FU.NEED[e.need](c);
        if (!ctx) { out.push(e.id + ':조건없음'); continue; }
        f.pend = [{ id: e.id, day: s.day }]; f.evDay = -9999;
        const g0 = s.player.gold;
        await FU.runPending(c);
        out.push(e.id + (f.pend.length ? ':남음' : ':ok') + (g0 !== s.player.gold ? '(' + (s.player.gold - g0) + ')' : ''));
      }
      G.UI.say = say0; G.UI.ask = ask0;
      // 글 점검: 빈 값 · 남은 {…} · 「이름」 뒤 조사
      const PAIR = { 이: '이/가', 가: '이/가', 을: '을/를', 를: '을/를', 은: '은/는', 는: '은/는', 으로: '으로/로', 로: '으로/로', 과: '과/와', 와: '과/와' };
      const bad = [];
      said.forEach(x => {
        if (/undefined|null|NaN|\[object|\{[^}]*\}/.test(x.t) || !x.who) bad.push((x.who || '?') + ': ' + x.t.slice(0, 60));
        x.t.replace(/「([^」]+)」(으로|이|가|을|를|은|는|로|과|와)(?=[\s.,!?)])/g, (m, nm, j) => { if (G.U.jx(nm, PAIR[j]) !== j) bad.push('조사: ' + m); return m; });
      });
      const speakers = Array.from(new Set(said.map(x => x.who))), faces = said.filter(x => x.face).length;
      // 달마다 쌓는다 · 간격
      f.pend = []; f.evLast = {}; f.evDone = {};   // 방금 모두 겪었으니 쉬는 기간을 비운다
      let rolled = 0; for (let i = 0; i < 40; i++) { if (FU.rollEvent()) rolled++; }
      const keep = f.pend.length; f.evDay = s.day; await FU.runPending(c); const gap = f.pend.length === keep;
      const untranslated = !G.I18N.isKo() ? said.flatMap(x => x.t.split(/\f| \/ /))
        .filter(t => /[가-힣]/.test(G.I18N.tx(t))) : [];
      return { out, rolled, cap: f.pend.length <= G.BALANCE.firm.event.pend, gap, lent: !!w.lent, bad, speakers, lines: said.length, faces, untranslated };
    });
    console.log('    사건: ' + r.out.join(' · '));
    ok(!r.bad.length, '회사 사건 대사 ' + r.lines + '줄: 빈 값·남은 {…}·조사 틀림 없음' + (r.bad.length ? ' — ' + r.bad.slice(0, 4).join(' | ') : ''));
    ok(r.speakers.length >= 4 && r.faces > 0, '말하는 사람: ' + r.speakers.join(' · ') + ' (얼굴 있는 말 ' + r.faces + '줄)');
    ok(r.out.filter(x => /:ok/.test(x)).length >= N_EV - 1, '회사 사건 ' + r.out.filter(x => /:ok/.test(x)).length + '/' + N_EV + '가지가 끝까지 돌았다');
    const eventMisses = r.untranslated;
        ok(r.rolled > 0 && r.cap && r.gap, '달마다 사건이 쌓이고(최대 ' + G_PEND + '개) 사건 사이에는 간격을 둔다');

    // ---------------------------------------------------------------- ⑥-2 적자·막힌 상선대 → 회사 서기가 항로를 바꾼다
    r = await page.evaluate(() => {
      const FM = G.Firm, SQ = G.Squads, q = FM.squads().find(x => x.kind === 'merchant'), out = {};
      const keep = JSON.stringify(q.route), name = rt => G.CITY_DATA[rt.a].name + '⇄' + G.CITY_DATA[rt.b].name;
      out.before = name(q.route);
      // 막힘: 두 달째 출항하지 못한다
      q.routeBlocked = G.CITY_DATA[q.route.a].name + ' 입항 제한 (시험)'; q.blockM = 1; delete q.rerouteM;
      const t1 = FM.newMonth().map(x => x.text).filter(t => /회사 서기/.test(t));
      out.block = t1[0] || ''; out.after = name(q.route); out.changed = JSON.stringify(q.route) !== keep;
      // 적자: 여섯 달 내리 (한 번 바꾸면 여섯 달은 그대로)
      q.lossM = G.BALANCE.firm.loss.alarm - 1; q.pl = [-900, -900, -900]; q.lastMonth = -99999;
      const t2 = FM.newMonth().map(x => x.text).filter(t => /회사 서기|적자 사업/.test(t));
      out.again = t2.join(' | ');
      q.route = JSON.parse(keep); delete q.rerouteM; q.lossM = 0; q.pl = []; q.blockM = 0; delete q.routeBlocked;
      return out;
    });
    ok(r.changed && /두 달째 출항하지 못해/.test(r.block), '막힌 상선대: ' + r.before + ' → ' + r.after + ' — ' + r.block.slice(0, 70) + '…');
    ok(/적자 사업/.test(r.again) && !/회사 서기/.test(r.again), '서기는 한 번 바꾼 함대를 여섯 달은 그대로 두고, 적자 경보만 띄운다');

    // ---------------------------------------------------------------- ⑦ 저장·불러오기 · 새 게임
    r = await page.evaluate(() => {
      const FM = G.Firm, s = G.Game.state, f = s.firm;
      let id = Object.keys(f.boost).find(k => !/^wd_/.test(k) && G.MATE[k]);
      if (!id) { id = G.MATES.find(d => !d.wd && FM.unhired(d, s.date.y)).id; f.boost[id] = { st: [2, 6, 2, 6], sk: { acct: 1 } }; FM.apply(); }   // 철새(wd_)는 게임마다 새로 지어지므로 여느 항해사로 본다
      const up = G.MATE[id].st[1];
      const base = FM.baseStats(id).st[1];
      const json = JSON.stringify(s);
      // 다른 게임으로 바꿨다가
      G.Game.state = G.State.newGame({ name: '딴 제독', nation: 'ES', job: 'adventurer', age: 30, birth: { m: 1, d: 1 }, st: { str: 50, int: 50, mar: 50, cha: 50 }, sk: {}, lg: G.LANGS.map(() => 0), diff: 'normal' });
      const fresh = G.MATE[id].st[1];
      // 다시 불러온다
      G.Game.state = JSON.parse(json); G.Wander.apply();
      const again = G.MATE[id].st[1];
      // 옛 저장(회사 없음)
      const old = JSON.parse(json); delete old.firm; G.Game.state = old; G.Wander.apply(); const m1 = G.Firm.newMonth(); const y1 = G.Firm.newYear();
      G.Game.state = JSON.parse(json); G.Wander.apply();
      return { id, up, base, fresh, again, old: Array.isArray(m1) && Array.isArray(y1) };
    });
    ok(r.fresh === r.base && r.again === r.up, '새 게임에서는 대표 ' + r.id + '의 지력이 본디대로(' + r.base + '), 일지를 다시 열면 ' + r.up);
    ok(r.old, '회사가 없는 옛 저장도 달·해가 바뀌어도 탈이 없다');

    r = await page.evaluate(LIS => {
      const FM = G.Firm, WD = G.Wander, SQ = G.Squads;
      const original = G.State.serialize(), s = G.Game.state;
      const f = FM.st(), tune = G.BALANCE.firm.rival.boost;
      const def = WD.list().find(d => !f.boost[d.id] && d.st[1] <= 90);
      const id = def.id, base = def.st[1];
      const rival = { id: 'regression-boss', name: '새바람 무역', boss: id, bossName: def.name, home: LIS, vigor: 10 };
      f.rivals.push(rival);
      f.boost[id] = { st: tune.st.slice(), sk: { ...tune.sk }, base: { st: def.st.slice(), sk: { ...def.sk } } };
      s.flags['gone_' + id] = 1;
      FM.apply();
      const roundTrip = G.State.serialize(), raw = JSON.parse(roundTrip);
      G.Game.state = G.State.deserialize(roundTrip); WD.apply();
      const afterLoad = G.MATE[id].st[1];
      const once = raw.wander.defs[id].st[1] === base && afterLoad === base + tune.st[1];
      // 첫 작업본 일지는 이미 오른 능력을 철새 정의에 적었다.
      raw.wander.defs[id].st = G.MATE[id].st.slice();
      raw.wander.defs[id].sk = { ...G.MATE[id].sk };
      delete raw.firm.boost[id].base;
      G.Game.state = G.State.deserialize(JSON.stringify(raw)); WD.apply();
      const oldOnce = G.MATE[id].st[1] === afterLoad && G.Game.state.wander.defs[id].st[1] === base;
      const loaded = G.Game.state, lf = FM.st(), boss = FM.rivalById(rival.id);
      loaded.wander.gen = WD.genOf(loaded.date.y);
      loaded.wander.defs[id].gen = loaded.wander.gen - 1;
      WD.newYear();
      const kept = FM.isBoss(id) && !!G.MATE[id] && !!loaded.wander.defs[id];
      FM.collapse(boss, []);
      WD.newYear();
      const tavern = !FM.isBoss(id) && G.MateMove.here(LIS).some(m => m.id === id && m.st[1] === afterLoad);

      const ally = G.CITY_DATA[LIS], zone = G.Ships.zone(ally.lon, ally.lat);
      lf.inf = {}; lf.rally = {}; lf.ally = { [LIS]: 2 };
      lf.rivals = [{ id: 'peace', name: '휴전 상회', zone, home: LIS, vigor: 50, mood: 'grow', truce: loaded.day + 365 }];
      FM.addMe(LIS, 500);
      FM.newMonth();
      const peaceful = !lf.inf[LIS].r.peace && !(lf.rivals[0].focus && lf.rivals[0].focus.c === LIS);

      const q = FM.squads()[0];
      for (const other of FM.squads()) lf.pSnap[other.id] = other.profit || 0;
      q.profit = (q.profit || 0) + 5000;
      const disbanded = SQ.disband(q);
      loaded.date.y++;
      FM.newYear();
      const annal = lf.annals.at(-1);
      G.Game.state = G.State.deserialize(original); WD.apply();
      return { once, oldOnce, kept, tavern, peaceful, annals: !!disbanded && annal.profit === 5000 };
    }, LIS);
    ok(r.once && r.oldOnce, '철새 대표의 기본 능력치는 저장에 남고 불러올 때 보너스는 한 번만 적용된다');
    ok(r.kept && r.tavern, '현직 철새 대표는 세대교체를 지내고, 몰락하면 본거지 술집으로 돌아온다 (' + r.kept + ' / ' + r.tavern + ')');
    ok(r.peaceful, '휴전 중에는 경쟁사 본거지가 우리 동맹항이어도 영향력을 밀어 넣지 않는다');
    ok(r.annals, '연중 해산한 상선대의 수익 5,000닢을 연보에 반영한다');

    // ---------------------------------------------------------------- ⑧ 회사 장부 (실제 창) · 해도 깃발 · 수첩
    r = await page.evaluate(async () => {
      Object.assign(G.UI, window.__ui);
      const c = G.CITY_DATA[G.Game.state.loc.city];
      const p = G.FirmBook.open(c, 'money');
      await new Promise(res => setTimeout(res, 300));
      const win = document.querySelector('.firm-book');
      const tabs = Array.from(win.querySelectorAll('.fb-tabs .ck-cat')).map(b => b.innerText.trim());
      const btns = Array.from(win.querySelectorAll('.foot button')).map(b => b.innerText.trim());
      const pages = {};
      for (const b of Array.from(win.querySelectorAll('.fb-tabs .ck-cat'))) {
        b.click();
        await new Promise(res => setTimeout(res, 60));
        pages[b.getAttribute('data-tab')] = win.querySelector('.fb-page').innerText;
      }
      win.querySelector('.fb-tabs [data-tab="map"]').click(); await new Promise(res => setTimeout(res, 100));
      const cv = win.querySelector('canvas.fb-map'), areas = Array.from(win.querySelectorAll('[data-area]')).map(b => b.innerText.split(/\s/)[0]);
      const head = [...win.querySelectorAll('.top, .win-title, .fb-tabs')].map(el => el.innerText).join(' ');
      const tabsExpected = ['재정', '동맹항 지도', '교역로', '함대', '경쟁사', '연보'].map(t => G.T(t));
      return { tabs, tabsExpected, dispatch: G.T('해적단을 보낸다'), btns, pages, head, canvas: !!(cv && cv.width > 0), areas, p: !!p };
    });
    ok(r.tabsExpected.every(t => r.tabs.includes(t)), '회사 장부 쪽: ' + r.tabs.join(' · '));
    ok(Object.values(r.pages).every(t => t.length > 30), '여섯 장부 쪽에 내용이 그려진다');
    if (localized) {
      const missing = Object.fromEntries(Object.entries(r.pages).map(([tab, body]) =>
        [tab, body.split('\n').filter(t => /[가-힣]/.test(t))]).filter(([, lines]) => lines.length));
      ok(!Object.keys(missing).length && !/[가-힣]/.test(r.head), '회사 장부 ' + language + ' · ' + JSON.stringify(missing) + ' ' + r.head);
      ok(!eventMisses.length, '회사 사건 ' + language + ' · ' + JSON.stringify(eventMisses));
    }
    ok(r.canvas && r.areas.length >= 5, '동맹항 지도: 교역권 단추 ' + r.areas.join('·') + ' · 해도');
    ok(localized ? r.btns.includes(r.dispatch) && !/[가-힣]/.test(r.btns.join(' ')) : ['투자한다', '해적단을 보낸다', '닫기'].every(b => r.btns.includes(b)), '단추: ' + r.btns.join(' · '));
    if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, 'firm_book.png') });
    await page.evaluate(() => { G.FirmBook._win.close(null); });
    r = await page.evaluate(() => {
      const cv = document.createElement('canvas'); cv.width = 400; cv.height = 300; const ctx = cv.getContext('2d');
      G.Info.chartMarks(ctx, (lon, lat) => [(lon + 20) * 4, (60 - lat) * 4], 12, 100, 400, 300, null, { noMarks: true, noTarget: true });
      const summary = document.createElement('div');
      summary.innerHTML = G.Firm.html();
      return { text: summary.textContent, button: summary.querySelector('button')?.textContent, expected: G.T('회사 장부를 연다'), clerk: G.FirmUI.clerk().name };
    });
    ok(r.button === r.expected && (language.startsWith('zh-') ? !/[가-힣⟦⟧]/.test(r.text) : /동맹항/.test(r.text)), '수첩 요약: ' + r.text);
    if (language.startsWith('zh-')) ok(!/[가-힣⟦⟧]/.test(r.clerk), '회사 사건의 서기 이름: ' + r.clerk);

    if (localized) {
      const titles = {
        en: ["The Admiral's Trading Company", 'Founding the Company', 'Influence, Trade Routes, and Rival Strength', 'Rival Companies', 'Company Ledger'],
        ja: ['提督の貿易会社', '会社を設立する', '三つの指標', '競合社', '会社帳簿'],
        'zh-Hans': ['提督的贸易公司', '创立贸易公司', '影响力、航线与对手势头', '竞争对手', '公司账簿'],
        'zh-Hant': ['提督的貿易公司', '創立貿易公司', '影響力、航線與對手勢頭', '競爭對手', '公司賬簿']
      }[language];
      await page.evaluate(title => {
        const GB = G.Guidebook, book = GB.book();
        const ch = book.chapters.findIndex(c => c.title === title);
        if (ch < 0) throw Error('무역회사 가이드북 장 누락');
        GB.open(GB.pages(book).findIndex(p => p.ch === ch));
      }, titles[0]);
      const panel = page.locator('.gb-win');
      const content = panel.locator('.gb-page');
      for (const title of titles.slice(1)) {
        await panel.locator('.gb-nav').getByText(title, { exact: true }).click();
        const body = await content.innerText();
        ok(body.includes(title) && !/[가-힣]/.test(body), '가이드북 · ' + title);
      }
      await page.keyboard.press('Escape');
    }

    ok(!errors.length, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''));
  } finally { await browser.close(); }
})().catch(e => { console.error('실패: ' + e.message); process.exitCode = 1; });
var G_PEND = 2;
var N_EV = 11;   // 회사 사건 가짓수 (소문은 빠졌다)
