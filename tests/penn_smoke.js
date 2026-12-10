/* 펜실베이니아 — 퀘이커의 「신성한 실험」 (2026-12-10) — 런던에서 만남 · 소책자 · 웰컴호 · 천연두 · 형제애의 도시 · 느릅나무 · 크레펠트 · 저먼타운 · 청원 · 소식
   node tests/penn_smoke.js */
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
      const out = {}, said = [], toasts = [], asks = [];
      let picks = [];
      G.UI.say = async (t, w) => { said.push(((w && w.name) || '') + '|' + t); };
      G.UI.ask = async (q, opts) => { asks.push({ q, opts: opts.map(o => o.value + (o.dis ? '!' : '')) }); const want = picks.shift(); const o = opts.find(x => x.value === want && !x.dis) || opts[opts.length - 1]; return o.value; };
      G.UI.toast = (t) => { toasts.push(t); };
      const PN = G.Penn, LON = 38, AMS = 24, PHL = 263;
      const lot = q => ({ q, cost: 10 });
      function goCity(s, id) { const c = G.CITY_DATA[id]; s.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat }; }
      function fresh(y, m, d, city, cargo) {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 1; });
        G.Game.state = G.State.newGame({ name: '주앙', nation: 'EN', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: G.LANGS.map((_, i) => i === 3 ? 3 : 0), diff: 'normal' });
        const s = G.Game.state; s.date = { y, m, d }; s.player.gold = 3000;
        goCity(s, city); s.fleet.cargo = cargo || {};
        said.length = 0; toasts.length = 0; asks.length = 0; delete s.penn; if (s.escort) s.escort.now = null;
        return s;
      }
      const sayBy = (n, re) => said.some(t => t.startsWith(n + '|') && re.test(t));
      const has = id => G.Game.state.player.items.some(x => x.id === id);
      const so = () => G.Game.state.player.fameBy ? G.Game.state.player.fameBy.so || 0 : 0;
      const tags = arr => arr.map(t => (t.match(/【([^】]+)】/) || [])[1]);
      out.cities = [LON, AMS, PHL].map(id => G.CITY_DATA[id].name).join(',');
      out.data = G.PENN_FIGS.every(id => G.HIST_FIG[id]) && ['pn_pamphlet', 'pn_krefeld', 'pn_deed', 'pn_turf', 'pn_wampum', 'pn_linen'].every(id => G.ITEM[id]) && G.HIST_FIG.pn_penn.face === 'portraits/sponsors/en_penn';
      // 기간 밖 · 다른 도시
      out.early = (fresh(1681, 3, 1, LON), PN.pending());
      out.other = (fresh(1681, 6, 1, 40), PN.pending());
      out.philaEarly = (fresh(1682, 6, 1, PHL), PN.pending());
      // ① 만남(1681) — 첫 구매자
      let s = fresh(1681, 6, 1, LON); picks = ['deed'];
      out.meetPend = PN.pending(); let so0 = so(); const tr0 = G.Sponsor.rel('en_penn').trust; await PN.check();
      out.deed = { met: !!s.penn.met, deed: has('pn_deed'), gold: s.player.gold, story: sayBy('윌리엄 펜', /1만 6천 파운드/) && sayBy('윌리엄 펜', /신성한 실험/), fame: so() - so0, trust: G.Sponsor.rel('en_penn').trust - tr0, sailAsk: asks.length, again: PN.pending() };
      // ① 소책자 → 암스테르담의 펄리
      s = fresh(1681, 6, 1, LON); picks = ['pamphlet']; await PN.check();
      out.pam = { carry: s.penn.pamphlet, item: has('pn_pamphlet'), html: PN.html().replace(/<[^>]+>/g, ' ') };
      s.date = { y: 1681, m: 9, d: 1 }; goCity(s, AMS); so0 = so();
      out.pamPend = PN.pending(); await PN.check();
      out.pamDone = { st: s.penn.pamphlet, item: has('pn_pamphlet'), furly: sayBy('벤저민 펄리', /독일 말/), fame: so() - so0 };
      s = fresh(1681, 6, 1, LON); picks = ['pamphlet']; await PN.check(); s.date = { y: 1683, m: 1, d: 5 }; goCity(s, AMS);
      out.pamLate = { pend: PN.pending(), st: s.penn.pamphlet, item: has('pn_pamphlet') };
      // ② 웰컴호 (1682.8) — 만남 뒤 바로 묻는다
      s = fresh(1682, 8, 10, LON, { herbs: lot(5), timber: lot(12) }); picks = ['watch', 'yes'];
      await PN.check();
      const n = PN.voyage();
      out.sail = { sail: s.penn.sail, voyage: !!n, ship: n && n.ship.name, to: n && n.to, known: s.known.includes(PHL), status: G.Escort.statusText(), html: G.Escort.html(true).replace(/<[^>]+>/g, ' ') };
      // ③ 천연두 — 열흘 뒤 · 서경 25° 너머
      s.loc = { mode: 'sea', lon: -15, lat: 45 }; s.day = n.start + 12;
      out.poxEast = PN.seaPending();
      s.loc.lon = -30; out.poxPend = PN.seaPending(); picks = ['herbs']; said.length = 0;
      await PN.atSea();
      out.pox = { pox: s.penn.pox, herbs: s.fleet.cargo.herbs ? s.fleet.cargo.herbs.q : 0, wynne: sayBy('토머스 윈', /천연두/), penn: sayBy('윌리엄 펜', /어릴 적에/), again: PN.seaPending() };
      // ④ 필라델피아에 웰컴호와 함께
      s.date = { y: 1682, m: 10, d: 25 }; goCity(s, PHL); said.length = 0; picks = ['timber']; const g0 = s.player.gold; so0 = so();
      out.arrPend = PN.pending(); await PN.check();
      out.arr = { arrive: s.penn.arrive, sail: s.penn.sail, gold: s.player.gold - g0, turf: has('pn_turf'), voyage: !!PN.voyage(), timber: s.fleet.cargo.timber ? s.fleet.cargo.timber.q : 0, house: s.penn.house, holme: sayBy('토머스 홈', /바둑판/), clerk: sayBy('요크 공의 관리', /흙과 나무와 물/), fame: so() - so0 };
      out.sameDay = PN.pending();
      // ⑤ 느릅나무 — 다음 날
      s.day += 1; s.date = { y: 1682, m: 10, d: 26 }; s.fleet.cargo.woolcloth = lot(10); picks = ['gift']; said.length = 0;
      out.elmPend = PN.pending(); out.elmHtml = PN.html().replace(/<[^>]+>/g, ' ');
      await PN.check();
      out.elm = { elm: s.penn.elm, wampum: has('pn_wampum'), cloth: s.fleet.cargo.woolcloth ? 1 : 0, tam: sayBy('타마넨드', /해와 달과 별/), youth: said.some(t => t.startsWith('레나페의 젊은이|')), after: PN.pending() };
      // 북미토착어를 알면 직접 말을 건넨다
      s = fresh(1683, 2, 1, PHL); s.player.lg[15] = 2; picks = ['watch']; await PN.check(); s.day += 1; picks = ['watch']; said.length = 0; so0 = so(); await PN.check();
      out.lang = { arrive: s.penn.arrive, turf: has('pn_turf'), youth: said.some(t => t.startsWith('레나페의 젊은이|')), fame: so() - so0, met: !!s.penn.met };
      // 호위를 그만두면 → 펜이 머무는 동안 들러서 만난다
      s = fresh(1682, 8, 10, LON); picks = ['watch', 'yes']; await PN.check(); G.Escort.fail('quit');
      out.quit = { sail: s.penn.sail, voyage: !!PN.voyage() };
      s.date = { y: 1682, m: 11, d: 5 }; goCity(s, PHL); picks = ['watch'];
      out.quitPend = PN.pending(); await PN.check(); out.quitArr = s.penn.arrive;
      // ⑥ 크레펠트의 열세 가족 (1683.6) → ⑦ 저먼타운
      s = fresh(1681, 6, 1, LON); picks = ['watch']; await PN.check();
      s.date = { y: 1683, m: 6, d: 1 }; goCity(s, AMS); picks = ['carry']; said.length = 0;
      out.kPend = PN.pending(); await PN.check();
      out.k = { st: s.penn.krefeld, item: has('pn_krefeld'), past: sayBy('프란츠 다니엘 파스토리우스', /소책자/), hanne: said.some(t => t.startsWith('크레펠트의 아이 핸네|')), html: PN.html().replace(/<[^>]+>/g, ' ') };
      s.date = { y: 1683, m: 10, d: 1 }; goCity(s, PHL); picks = ['watch', 'watch']; so0 = so();
      await PN.check(); out.k1 = s.penn.arrive; s.day += 1;
      out.gPend = PN.pending(); await PN.check();   // 저먼타운이 느릅나무보다 먼저
      out.g = { st: s.penn.krefeld, item: has('pn_krefeld'), linen: has('pn_linen'), clover: sayBy('프란츠 다니엘 파스토리우스', /클로버/), elm: !!s.penn.elm };
      const nk = []; s.date = { y: 1683, m: 9, d: 1 }; for (let i = 0; i < 400; i++) { s.date = G.U.addDays(s.date, 1); PN.daily().forEach(x => nk.push(x.text)); }
      out.kNews = tags(nk);
      // 크레펠트 기한을 넘기면
      s = fresh(1681, 6, 1, LON); picks = ['watch']; await PN.check(); s.date = { y: 1683, m: 6, d: 1 }; goCity(s, AMS); picks = ['carry']; await PN.check();
      s.date = { y: 1684, m: 1, d: 2 }; goCity(s, PHL); PN.pending(); out.kLate = { st: s.penn.krefeld, item: has('pn_krefeld') };
      // ⑧ 저먼타운의 청원 (1688) — 악명이 있으면 고백
      s = fresh(1681, 6, 1, LON); picks = ['watch']; await PN.check(); s.player.notoriety = 15;
      s.date = { y: 1688, m: 4, d: 1 }; goCity(s, PHL); picks = ['confess']; said.length = 0; so0 = so();
      out.petPend = PN.pending(); await PN.check();
      out.pet = { st: s.penn.petition, noto: s.player.notoriety, opts: asks[asks.length - 1].opts, graeff: sayBy('아브라함 오프 덴 흐라프', /당하기 싫은/), first: said.some(t => /사람을 실어 나른/.test(t)), fame: so() - so0, after: PN.pending() };
      s = fresh(1681, 6, 1, LON); picks = ['watch']; await PN.check(); s.date = { y: 1688, m: 4, d: 1 }; goCity(s, PHL); picks = ['sign']; await PN.check();
      out.petSign = { st: s.penn.petition, opts: asks[asks.length - 1].opts };
      // 소식 — 1681 만남 · 아무것도 하지 않은 판, 1738년까지
      s = fresh(1681, 6, 1, LON); picks = ['watch']; await PN.check();
      const nn = []; for (let i = 0; i < 365 * 58; i++) { s.date = G.U.addDays(s.date, 1); PN.daily().forEach(x => nn.push(x.text)); }
      out.news = tags(nn);
      // 늦게 만나면 지난 소식을 몰아서 알리지 않는다 (1684.8.1 필라델피아에서 처음 만남)
      s = fresh(1684, 8, 1, PHL); picks = ['watch']; await PN.check(); s.date = G.U.addDays(s.date, 1); out.old = PN.daily().length; out.oldMet = !!s.penn.met;
      // 연결
      out.hook = /G\.Penn\.pending\(\)/.test(G.Scenes.city.enter.toString());
      out.court = typeof G.Court.taskHtml === 'function' && !!G.Court._pennHtml && !!G.World._penn && !!G.Escort._penn && !!G.Escort._mayflower;
      // 메이플라워 호위가 펜의 갈고리를 지나 제 일을 한다
      s = fresh(1620, 8, 15, 39); G.Mayflower._t.startEscort(); out.mf = /메이플라워호와/.test(G.Escort.statusText()) && !PN.voyage();
      return out;
    });
    console.log('   ' + JSON.stringify(r));
    ok(r.cities === '런던,암스테르담,필라델피아' && r.data, '런던(38)·암스테르담(24)·필라델피아(263) · 인물 여덟(펜은 후원자 그림) · 소지품 여섯');
    ok(r.early === false && r.other === false && r.philaEarly === false, '특허장 전 · 다른 도시 · 펜이 오기 전 필라델피아에서는 없다');
    ok(r.meetPend && r.deed.met && r.deed.deed && r.deed.gold === 2000 && r.deed.story && r.deed.fame > 0 && r.deed.trust === 10 && r.deed.sailAsk === 1 && r.deed.again === false, '① 화이트홀의 빚 — 첫 구매자(금화 1,000 → 증서) · 사교 명성 · 펜 신뢰 +10 · 1681년엔 웰컴호를 묻지 않음');
    ok(r.pam.carry === 'carry' && r.pam.item && /펄리/.test(r.pam.html) && r.pamPend && r.pamDone.st === 'done' && !r.pamDone.item && r.pamDone.furly && r.pamDone.fame > 0, '소책자 꾸러미 → 암스테르담의 벤저민 펄리 · 수첩 줄 · 명성');
    ok(r.pamLate.pend === false && r.pamLate.st === 'late' && !r.pamLate.item, '소책자 기한을 넘기면 꾸러미는 사라진다');
    ok(r.sail.sail === 'carry' && r.sail.voyage && r.sail.ship === '웰컴' && r.sail.to === 263 && r.sail.known && /웰컴호와 필라델피아로/.test(r.sail.status) && /필라델피아/.test(r.sail.html), '② 1682.8 런던 — 만남 뒤 웰컴호가 함대를 따른다 (호위 상태 글)');
    ok(r.poxEast === false && r.poxPend && r.pox.pox === 'herbs' && r.pox.herbs === 2 && r.pox.wynne && r.pox.penn && r.pox.again === false, '③ 천연두 — 서경 25° 너머에서 · 약재 3통 · 윈 의사와 펜');
    ok(r.arrPend && r.arr.arrive === 'escort' && r.arr.sail === 'done' && r.arr.gold === 1200 && r.arr.turf && !r.arr.voyage && r.arr.timber === 2 && r.arr.house && r.arr.holme && r.arr.clerk && r.arr.fame > 0, '④ 형제애의 도시 — 뉴캐슬의 흙 · 홈의 바둑판 · 동굴 집에 목재 10 · 삯 1,200 · 호위 끝');
    ok(r.sameDay === false && r.elmPend && /느릅나무/.test(r.elmHtml) && r.elm.elm === 'gift' && r.elm.wampum && !r.elm.cloth && r.elm.tam && !r.elm.youth && r.elm.after === false, '⑤ 느릅나무 — 다음에 들를 때 · 모직물 10 → 조개 구슬 띠 · 타마넨드');
    ok(r.lang.arrive === 'visit' && !r.lang.turf && r.lang.youth && r.lang.fame >= 50 && r.lang.met, '호위 없이 들러도 펜을 만난다(흙은 없음) · 북미토착어로 직접 말을 건넨다');
    ok(r.quit.sail === 'lost' && !r.quit.voyage && r.quitPend && r.quitArr === 'visit', '호위를 그만두면 웰컴호는 제 힘으로 — 필라델피아에 들르면 만난다');
    ok(r.kPend && r.k.st === 'carry' && r.k.item && r.k.past && r.k.hanne && /크레펠트/.test(r.k.html), '⑥ 1683 암스테르담 — 크레펠트의 열세 가족을 태운다');
    ok(r.k1 === 'visit' && r.gPend && r.g.st === 'done' && !r.g.item && r.g.linen && r.g.clover && !r.g.elm && !r.kNews.includes('콘코드호'), '⑦ 필라델피아에 내려 주면 저먼타운 · 리넨 — 콘코드호 소식은 없다');
    ok(r.kLate.st === 'late' && !r.kLate.item, '크레펠트 기한을 넘기면 다른 배로 간다');
    ok(r.petPend && r.pet.st === 'confess' && r.pet.noto === 5 && r.pet.opts.includes('confess') && r.pet.graeff && r.pet.first && r.pet.fame > 0 && r.pet.after === false, '⑧ 저먼타운의 청원 — 악명이 있으면 고백(악명 −10)');
    ok(r.petSign.st === 'sign' && !r.petSign.opts.includes('confess'), '악명이 없으면 고백은 없다 — 증인으로 이름을 보탠다');
    const want = ['콘코드호', '펜이 떠나다', '저먼타운의 청원', '펜이 다시 오다', '특권 헌장', '채무자 감옥', '윌리엄 펜', '걷기 매매', '채밍 낸시호'];
    ok(JSON.stringify(r.news) === JSON.stringify(want), '소식 아홉이 차례대로: ' + r.news.join(' · '));
    ok(r.oldMet && r.old === 0, '늦게 만나면 지난 소식을 몰아서 알리지 않는다');
    ok(r.hook && r.court, '도시 진입(city.js) · 궁정 수첩 · 하루 소식 · 호위 갈고리 연결');
    ok(r.mf, '메이플라워 호위는 그대로 제 일을 한다');
    ok(!errors.length, '콘솔 오류 0 ' + errors.slice(0, 3).join(' | '));
    console.log(fail ? '\n실패 ' + fail : '\n통과');
    process.exitCode = fail ? 1 : 0;
  } catch (e) { console.error('✗', e.message); process.exitCode = 1; } finally { await browser.close(); }
})();
