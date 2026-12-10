/* 츠빙글리의 종교 개혁 — 소시지와 우유 수프 (2026-12-10) — 베른에서 만남 · 소시지 · 논쟁 · 우유 수프 · 봉쇄 · 카펠 전투 · 소식
   node tests/zwingli_smoke.js */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
let fail = 0;
function ok(v, msg) { console.log((v ? '  ✓ ' : '  ✗ ') + msg); if (!v) fail++; }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.|net::|Failed to load/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 90000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const out = {}, said = [], toasts = [], asks = [], battles = [];
      let picks = [], fightRes = 'win';
      G.UI.say = async (t, w) => { said.push(((w && w.name) || '') + '|' + t); };
      G.UI.ask = async (q, opts) => { asks.push({ q, opts: opts.map(o => o.value + (o.dis ? '!' : '')) }); const want = picks.shift(); const o = opts.find(x => x.value === want && !x.dis) || opts[opts.length - 1]; return o.value; };
      G.UI.toast = (t) => { toasts.push(t); };
      G.Scenes.land.landBattle = async (name, n, beasts, o) => { battles.push({ name, n, o }); return fightRes; };
      const ZW = G.Zwingli, BERN = 55;
      const lot = q => ({ q, cost: 10 });
      function fresh(y, m, d, cargo) {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 1; });
        G.Game.state = G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: G.LANGS.map((_, i) => i === 1 ? 3 : 0), diff: 'normal' });
        const s = G.Game.state; s.date = { y, m, d }; s.player.gold = 1000;
        const c = G.CITY_DATA[BERN]; s.loc = { mode: 'city', city: BERN, lon: c.lon, lat: c.lat };
        s.fleet.cargo = cargo || {};
        said.length = 0; toasts.length = 0; asks.length = 0; battles.length = 0; delete s.zwingli;
        return s;
      }
      const sayBy = (n, re) => said.some(t => t.startsWith(n + '|') && re.test(t));
      const so = () => G.Game.state.player.fameBy ? G.Game.state.player.fameBy.so || 0 : 0;
      out.city = G.CITY_DATA[BERN].name;
      out.data = ['zw_zwingli', 'zw_haller', 'zw_froschauer', 'zw_anna', 'zw_faber', 'zw_manuel', 'zw_bullinger', 'zw_jost'].every(id => G.HIST_FIG[id]) && !!G.ITEM.kappel_bowl && !!G.ITEM.zurich_bible && G.HIST_FIG.zw_zwingli.face === 'portraits/sponsors/ch_zwingli';
      // 기간 밖 · 다른 도시
      out.early = (fresh(1518, 12, 31), ZW.pending());
      out.late = (fresh(1531, 10, 12), ZW.pending());
      let s = fresh(1520, 5, 1); s.loc.city = 50; out.other = ZW.pending();
      // 만남(1520) — 쇠고기가 없으면 소시지는 잠겨 있다
      s = fresh(1520, 5, 1); picks = ['sausage', 'later'];
      out.meetPend = ZW.pending(); await ZW.check();
      out.meet = { met: !!s.zwingli.met, story: sayBy('베르히톨트 할러', /취리히에서 손님/) && sayBy('울리히 츠빙글리', /마리냐노/) && sayBy('울리히 츠빙글리', /성서만/), lock: asks[0] && asks[0].opts.includes('sausage!'), done: !!s.zwingli.sausage, html: ZW.html().replace(/<[^>]+>/g, ' ') };
      // 다시 들러도 짐이 없으면 수첩을 펼치지 않는다
      out.nag = ZW.pending();
      // 쇠고기를 싣고 다시 — 소시지
      s.fleet.cargo = { beef: lot(14) }; out.beefPend = ZW.pending(); picks = ['sausage', 'later']; said.length = 0; asks.length = 0;
      let so0 = so(); const tr0 = G.Sponsor.rel('ch_zwingli').trust;
      await ZW.check();
      out.sausage = { done: !!s.zwingli.sausage, beef: s.fleet.cargo.beef ? s.fleet.cargo.beef.q : 0, nomeat: sayBy('울리히 츠빙글리', /먹지 않겠소/), fro: sayBy('크리스토프 프로샤우어', /사순절/), fame: so() - so0, trust: G.Sponsor.rel('ch_zwingli').trust - tr0 };
      // 소식: 1522.3.9 소시지 — 선장의 쇠고기
      const news = []; s.date = { y: 1522, m: 3, d: 1 };
      for (let i = 0; i < 20; i++) { s.date = G.U.addDays(s.date, 1); ZW.daily().forEach(x => news.push(x.text)); }
      out.sausageNews = news.some(t => /사순절의 소시지/.test(t) && /선장의 쇠고기/.test(t));
      // ② 논쟁 (1525): 린네르 → 종이 → 두 번 틀리면 그날 끝
      s.date = { y: 1525, m: 6, d: 1 }; s.fleet.cargo = { linen: lot(20) }; picks = ['debate', 'council', 'vote']; said.length = 0; asks.length = 0;
      out.debPend = ZW.pending(); await ZW.check();
      out.deb1 = { paper: !!s.zwingli.paper, linen: s.fleet.cargo.linen ? s.fleet.cargo.linen.q : 0, debate: !!s.zwingli.debate, wrong: s.zwingli.wrong, faber: sayBy('요한 파버', /총대리/), haller: sayBy('베르히톨트 할러', /다음에/) };
      out.sameDay = ZW.pending();
      s.date = G.U.addDays(s.date, 1); picks = ['debate', 'bible', 'pay', 'food', 'blood']; said.length = 0; so0 = so();
      out.nextDay = ZW.pending(); await ZW.check();
      out.deb2 = { debate: !!s.zwingli.debate, fame: so() - so0, wrong: s.zwingli.wrong };
      // ③ 우유 수프 (1529.3)
      s.date = { y: 1529, m: 3, d: 1 }; s.fleet.cargo = { dairy: lot(10), wheat: lot(12) }; picks = ['soup', 'later']; said.length = 0; so0 = so();
      out.soupPend = ZW.pending(); await ZW.check();
      out.soup = { done: !!s.zwingli.soup, bowl: s.player.items.some(x => x.id === 'kappel_bowl'), dairy: s.fleet.cargo.dairy ? 1 : 0, wheat: s.fleet.cargo.wheat ? s.fleet.cargo.wheat.q : 0, jost: sayBy('추크의 목동 요스트', /자기 쪽/), manuel: sayBy('니클라우스 마누엘', /용병/), fame: so() - so0 };
      // 소식 1528 베른 논쟁(논쟁 이김) · 1529 카펠의 평화 · 마르부르크
      const n2 = []; s.date = { y: 1528, m: 1, d: 1 }; s.zwingli.told.bern = 0;
      for (let i = 0; i < 700; i++) { s.date = G.U.addDays(s.date, 1); ZW.daily().forEach(x => n2.push(x.text)); }
      out.n2 = n2.map(t => (t.match(/【([^】]+)】/) || [])[1]);
      out.bernLine = n2.some(t => /베른 논쟁/.test(t) && /콘스탄츠 총대리를 물러서게/.test(t));
      // ④ 봉쇄 · ⑤ 카펠 (1531.7) — 지면 끝
      s.date = { y: 1531, m: 7, d: 1 }; s.fleet.cargo = { wheat: lot(25) }; picks = ['grain', 'kappel']; said.length = 0; battles.length = 0; fightRes = 'win'; so0 = so();
      out.warPend = ZW.pending(); await ZW.check();
      out.war = { grain: !!s.zwingli.grain, wheat: s.fleet.cargo.wheat ? s.fleet.cargo.wheat.q : 0, b: battles[0] && { n: battles[0].n, name: battles[0].name, kind: battles[0].o.kind }, kappel: s.zwingli.kappel, bible: s.player.items.some(x => x.id === 'zurich_bible'), last: sayBy('울리히 츠빙글리', /영혼은 죽이지 못하오/), anna: sayBy('안나 라인하르트', /게롤트/), bull: sayBy('하인리히 불링거', /취리히 성서/), after: ZW.pending(), html: ZW.html() };
      const n3 = []; s.date = { y: 1531, m: 7, d: 2 };
      for (let i = 0; i < 200; i++) { s.date = G.U.addDays(s.date, 1); ZW.daily().forEach(x => n3.push(x.text)); }
      out.n3 = n3.map(t => (t.match(/【([^】]+)】/) || [])[1]);
      out.bullLine = n3.some(t => /불링거/.test(t) && /배나무/.test(t));
      // 지는 판
      s = fresh(1531, 9, 1); picks = ['kappel']; fightRes = 'lose'; await ZW.check();
      out.lose = { kappel: s.zwingli.kappel, bible: s.player.items.some(x => x.id === 'zurich_bible'), anna: sayBy('안나 라인하르트', /아무도/), after: ZW.pending() };
      // 카펠에 가지 않은 판: 1531.10.11 소식 · 10.11부터 닫힘
      s = fresh(1531, 9, 1); picks = ['later']; await ZW.check(); s.date = { y: 1531, m: 10, d: 10 };
      const n4 = []; for (let i = 0; i < 70; i++) { s.date = G.U.addDays(s.date, 1); ZW.daily().forEach(x => n4.push(x.text)); }
      out.n4 = n4.map(t => (t.match(/【([^】]+)】/) || [])[1]); out.closed = !ZW.pending() && ZW.html() === '';
      // 우유 수프를 하지 않은 판의 1529 소식은 솥 이야기를 다 들려준다
      s = fresh(1527, 1, 1); picks = ['later']; await ZW.check(); s.date = { y: 1529, m: 6, d: 20 };
      const n5 = []; for (let i = 0; i < 20; i++) { s.date = G.U.addDays(s.date, 1); ZW.daily().forEach(x => n5.push(x.text)); }
      out.soupNews = n5.some(t => /카펠의 우유 수프/.test(t));
      // 늦게 만나면 지난 소식을 몰아서 알리지 않는다 (1530 만남 → 다음 날 소식 0)
      s = fresh(1530, 1, 1); ZW.daily(); picks = ['later']; await ZW.check(); s.date = G.U.addDays(s.date, 1); out.old = ZW.daily().length;
      // 실제 도시 화면 진입에서 사건이 걸린다 (city.js 연결)
      s = fresh(1523, 2, 1); picks = ['later'];
      out.hook = /G\.Zwingli\.pending\(\)/.test(G.Scenes.city.enter.toString());
      return out;
    });
    console.log('   ' + JSON.stringify({ meet: r.meet, sausage: r.sausage, deb1: r.deb1, deb2: r.deb2, soup: r.soup, war: Object.assign({}, r.war, { html: undefined }), n2: r.n2, n3: r.n3, n4: r.n4, lose: r.lose }));
    ok(r.city === '베른' && r.data, '베른(55) · 인물 여덟 · 츠빙글리는 후원자 그림 · 기념품 둘');
    ok(r.early === false && r.late === false && r.other === false, '1519년 전 · 카펠 전투 뒤 · 다른 도시에서는 없다');
    ok(r.meetPend && r.meet.met && r.meet.story && r.meet.lock && !r.meet.done && /사순절의 소시지/.test(r.meet.html), '만남: 할러의 소개 · 마리냐노 · 「성서만」 — 쇠고기가 없으면 소시지는 잠김');
    ok(r.nag === false && r.beefPend === true, '짐이 없으면 다시 들러도 수첩을 펼치지 않고, 쇠고기를 실으면 펼친다');
    ok(r.sausage.done && r.sausage.beef === 4 && r.sausage.nomeat && r.sausage.fro && r.sausage.fame > 0 && r.sausage.trust === 10, '① 쇠고기 10 → 인쇄공들의 소시지 · 츠빙글리는 먹지 않는다 · 사교 명성 · 신뢰 +10');
    ok(r.sausageNews, '1522.3.9 소식에 「선장의 쇠고기」');
    ok(r.debPend && r.deb1.paper && r.deb1.linen === 5 && !r.deb1.debate && r.deb1.wrong === 2 && r.deb1.faber && r.deb1.haller && r.sameDay === false, '② 린네르 15 → 종이 → 두 번 틀리면 그날은 끝(같은 날 다시 열리지 않음)');
    ok(r.nextDay && r.deb2.debate && r.deb2.fame > 0 && r.deb2.wrong === 1, '이튿날 다시 — 한 번 틀리고 다 맞혀 파버가 물러난다');
    ok(r.soupPend && r.soup.done && r.soup.bowl && !r.soup.dairy && r.soup.wheat === 2 && r.soup.jost && r.soup.manuel && r.soup.fame > 0, '③ 유제품 10 + 밀 10 → 카펠의 우유 수프 · 「카펠의 수프 그릇」');
    ok(r.n2.includes('베른 논쟁') && r.bernLine && r.n2.includes('카펠의 평화') && !r.n2.includes('카펠의 우유 수프') && r.n2.includes('마르부르크 회담'), '소식: 베른 논쟁(시청 논쟁 한 줄) · 카펠의 평화 · 마르부르크 회담');
    ok(r.warPend && r.war.grain && r.war.wheat === 5 && r.war.b && r.war.b.n === 50 && r.war.b.kind === 'garrison' && r.war.kappel === 'win' && r.war.bible && r.war.last && r.war.anna && r.war.bull && !r.war.after && r.war.html === '', '④ 봉쇄된 산골에 밀 20 · ⑤ 카펠 전투(다섯 주 50) — 이기면 마지막 말과 「취리히 성서」, 사건이 닫힌다');
    ok(r.n3.includes('취리히 성서') && !r.n3.includes('카펠 전투') && r.n3.includes('불링거') && r.bullLine, '전투에 간 판: 카펠 전투 소식은 없고 불링거 소식에 배나무 한 줄');
    ok(r.lose.kappel === 'lose' && !r.lose.bible && r.lose.anna && !r.lose.after, '지면 물러나고 성서는 없다 — 사건이 닫힌다');
    ok(r.n4.includes('카펠 전투') && r.closed, '가지 않은 판: 1531.10.11 카펠 전투 소식 · 그 뒤 닫힘');
    ok(r.soupNews, '수프를 하지 않은 판의 1529 소식은 「카펠의 우유 수프」');
    ok(r.old === 0, '늦게 만나면 지난 소식을 몰아서 알리지 않는다');
    ok(r.hook, '도시에 들어설 때 G.Zwingli가 걸린다 (city.js)');
    ok(!errors.length, '콘솔 오류 0 ' + errors.slice(0, 3).join(' | '));
    console.log(fail ? '\n실패 ' + fail : '\n통과');
    process.exitCode = fail ? 1 : 0;
  } catch (e) { console.error('✗', e.message); process.exitCode = 1; } finally { await browser.close(); }
})();
