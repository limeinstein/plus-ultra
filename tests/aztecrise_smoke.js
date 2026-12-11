/* 하나의 갈대의 해 — 제독이 이끄는 아즈텍의 멸망 (js/systems/aztecrise.js) 2026-12-11
   트라파의 문 · 싸움에 지면 쉼 · 손잡기/거절 · 코르테스 이야기 잠금/되돌림 · 둑길 두 판 · 황제의 마지막 말(신이냐 대답) · 빈 짐칸만큼 금 ·
   봉한 방 다시 · 황태자(동료/풀어 줌 → 트라파 재회) · 영토 · 소식 · 후원자 자리 · 소문 · 수첩 · 도감 로드
   node tests/aztecrise_smoke.js */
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
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.AztecRise, null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const AR = G.AztecRise, AZ = G.Aztec, UI = G.UI, C = AR.CITY, out = {};
      let answers = [], asked = [], said = [], toasts = [], confirmAns = [];
      UI.say = async (t, w) => { said.push(((w && w.name) || '') + '|' + t); };
      UI.ask = async (q, opts) => { asked.push({ q, opts: opts.map(o => o.label) }); const want = answers.shift(); const o = opts.filter(x => x.value === want)[0] || opts[0]; return o.value; };
      UI.confirm = async () => (confirmAns.length ? confirmAns.shift() : true);
      UI.toast = (t) => { toasts.push(t); };
      UI.fade = async fn => { fn && fn(); };
      const fights = []; let fightRes = [];
      G.Scenes.land.landBattle = async (name, n, b, o) => { fights.push({ name, n, leader: o && o.leader }); return fightRes.length ? fightRes.shift() : 'win'; };
      function fresh(nation) {
        G.State.newGame({ name: '시험', nation: nation || 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
        const s = G.Game.state; s.settings.sound = 0; s.settings.music = 0; s.fleet.crew = 80; s.player.gold = 5000;
        answers = []; asked = []; said = []; toasts = []; fights.length = 0; fightRes = []; confirmAns = [];
        return s;
      }
      function at(s, y, m, d, city) { s.date = { y, m, d }; s.loc = { mode: 'city', city, lon: G.CITY_DATA[city].lon, lat: G.CITY_DATA[city].lat }; }
      async function go(s, y, m, d, city, ans) { at(s, y, m, d, city); answers = ans || []; const p = AR.pending(); if (p) await AR.check(); return p; }
      const O = AR._open;

      // ---- 자료
      out.mate = G.MATE.az_chimal && { name: G.MATE.az_chimal.name, eventOnly: !!G.MATE.az_chimal.eventOnly, sk: Object.keys(G.MATE.az_chimal.sk).length, st: G.MATE.az_chimal.st.slice() };
      out.figs = ['ixtlil', 'chimalpopoca', 'ar_calpixqui', 'ar_noble', 'ar_noble2'].every(id => G.HIST_FIG[id]);
      const princeFace = 'portraits/history/chimalpopoca';
      out.princePortrait = ['', '_half'].every(suffix => {
        const historyKey = princeFace + suffix, mateKey = 'portraits/mates/az_chimal' + suffix;
        return G.Img.has(historyKey) && G.Img.has(mateKey) && G.Img.file(historyKey) === G.Img.file(mateKey);
      });
      out.items = !!(G.ITEM.az_omen_mirror && G.ITEM.az_tlapa_tally);

      // ---- 문
      let s = fresh();
      s.date = { y: 1525, m: 1, d: 1 }; out.tavern = G.Frontier && G.Frontier.mateReady ? G.Frontier.mateReady(G.MATE.az_chimal) : false;
      at(s, 1514, 6, 1, C.TRAPA); out.gEarly = O.tlapa();
      at(s, 1517, 6, 1, C.TRAPA); out.gOpen = O.tlapa();
      at(s, 1519, 4, 21, C.TRAPA); out.gLate = O.tlapa();
      at(s, 1517, 6, 1, C.TENOCH); out.gWrongCity = O.tlapa();
      s.aztec = { side: 'cortes', told: {} }; at(s, 1517, 6, 1, C.TRAPA); out.gCortesSide = O.tlapa(); delete s.aztec;

      // ---- 물러남 · 짐 → 30일 쉼
      s = fresh();
      await go(s, 1517, 6, 1, C.TRAPA, ['back']);
      out.backCool = !!s.aztecRise.cool && !s.aztecRise.ally;
      at(s, 1517, 6, 20, C.TRAPA); out.coolBlocks = !O.tlapa();
      at(s, 1517, 7, 5, C.TRAPA); out.coolEnds = O.tlapa();
      fightRes = ['lose']; await go(s, 1517, 7, 5, C.TRAPA, ['fight']);
      out.loseCool = !s.aztecRise.ally && s.aztecRise.cool > G.U.dayIndex(s.date);
      out.garrisonN = fights[0] && fights[0].n; out.garrisonLeader = fights[0] && fights[0].leader;

      // ---- 거절 → 끝, 코르테스 이야기는 그대로
      s = fresh();
      await go(s, 1517, 6, 1, C.TRAPA, ['fight', 'no']);
      out.refused = !!s.aztecRise.refused && !s.aztecRise.ally;
      at(s, 1517, 9, 1, C.TRAPA); out.refusedClosed = !O.tlapa();
      out.refuseAzFree = !(s.aztec && s.aztec.side);
      s.date = { y: 1520, m: 12, d: 2 }; const nr = AR.daily(); out.refuseNews = nr.some(n => /익스틀릴소치틀/.test(n.text));

      // ---- 손잡기 → 기한을 넘기면 코르테스 이야기가 다시 열린다
      s = fresh();
      s.aztec = { rumor: 1, met: 1, told: { sail: 1 } };
      await go(s, 1518, 6, 1, C.TRAPA, ['fight', 'ally']);
      out.ally = !!s.aztecRise.ally && s.aztec.side === 'player' && s.aztec.lock === 1;
      out.tally = s.player.items.some(i => i.id === 'az_tlapa_tally');
      at(s, 1519, 5, 1, 199); out.vcLockedWhileAlly = !AZ._open.vc();
      s.date = { y: 1519, m: 11, d: 8 }; const nl = AR.daily();
      out.lapse = !!s.aztecRise.lapsed && nl.some(n => /북쪽 둑길의 북/.test(n.text));
      out.restored = s.aztec && !s.aztec.side && s.aztec.rumor === 1 && !!s.aztec.told.sail;
      at(s, 1519, 11, 8, C.TENOCH); out.lapseTenochClosed = !O.tenoch();

      // ---- 제독의 정복: 손잡기 → 둑길 (신이라 대답) → 첫 판 뒤 물러남 → 다시 와서 대신전 → 황제 → 금 → 황태자를 동료로
      s = fresh('PT');
      s.fleet.cargo = {};
      await go(s, 1518, 3, 1, C.TRAPA, ['fight', 'ally']);
      confirmAns = [false];
      await go(s, 1518, 5, 1, C.TENOCH, [1]);
      out.wave1 = s.aztecRise.wave1 === 1 && !s.aztecRise.won && s.aztecRise.god === 1;
      out.causewayLeader = fights.some(f => f.leader === '쿠이틀라우아크');
      at(s, 1518, 5, 10, C.TENOCH); out.retryCool = !O.tenoch();
      const roomBefore = AR.goldRoom().n;
      fights.length = 0;
      await go(s, 1518, 6, 1, C.TENOCH, ['load', 'mate']);
      out.secondOnlyTemple = fights.length === 1 && /대신전/.test(fights[0].name);
      out.won = !!s.aztecRise.won && !!s.aztecRise.final && s.aztecRise.omen === 1;
      out.godLine = said.some(t => /케찰코아틀은 텍스코코의 배신자를/.test(t));
      out.prophecy = said.some(t => /하나의 갈대의 해, 동쪽에서 온 자가 왕좌를 거둔다/.test(t));
      out.mirror = s.player.items.some(i => i.id === 'az_omen_mirror');
      out.goldQ = s.fleet.cargo.gold && s.fleet.cargo.gold.q; out.roomBefore = roomBefore; out.roomAfter = AR.goldRoom().n;
      out.goldPrize = s.fleet.cargo.gold && G.R.cargoFromText(s.fleet.cargo.gold);
      out.princeMate = s.mates.some(m => m.id === 'az_chimal') && s.aztecRise.prince === 'mate';
      out.beg = said.some(t => /목숨만은/.test(t)) && said.some(t => /꿇는 것은 네 무릎이다/.test(t));
      out.owner = [C.TENOCH, C.TRAPA, C.MITLA, C.MEXICO].map(id => G.R.cityOwner(G.CITY_DATA[id]));
      out.azClosed = s.aztec.end === 'player' && s.aztec.told.sail === 1 && s.aztec.told.mexico === 1;
      at(s, 1519, 12, 1, C.TENOCH); out.azAudClosed = !AZ._open.aud() && !AZ.pending();
      out.sponsorEmpty = G.Sponsor.holder(G.SPONSOR.az_king) === null;
      out.sponsorBefore = G.Sponsor.holder(G.SPONSOR.az_king, { y: 1517, m: 1, d: 1 });
      s.date = { y: 1519, m: 2, d: 18 }; const nc = AR.daily(); out.cortesNews = nc.some(n => /코르테스의 닻/.test(n.text));
      s.date = { y: 1521, m: 8, d: 13 }; const nm = AR.daily(); out.cityNews = nm.some(n => /새 도시/.test(n.text));
      at(s, 1519, 6, 1, C.TENOCH); out.noRepeat = !AR.pending();
      out.notoriety = s.player.notoriety;
      out.html = AR.html();

      // ---- 짐칸이 가득 → 나중에 → 빈 배로 다시 와서 싣는다 · 황태자를 풀어 줌 → 90일 뒤 트라파에서 다시
      s = fresh('ES');
      s.fleet.cargo = {};
      await go(s, 1517, 3, 1, C.TRAPA, ['fight', 'ally']);
      // 짐칸을 채운다
      const cap = G.R.fleetCap(); s.fleet.cargo.wool = { q: Math.max(0, cap - G.R.used()), cost: 10, from: 0, d: s.day };
      out.fullRoom = AR.goldRoom().n;
      await go(s, 1517, 5, 1, C.TENOCH, [0, 'later', 'free']);
      out.later = s.aztecRise.vault === 'later' && !s.fleet.cargo.gold;
      out.free = s.aztecRise.prince === 'free' && !s.mates.some(m => m.id === 'az_chimal');
      out.honestLine = said.some(t => /너는 스스로 신이 아니라고/.test(t));
      out.esOwner = G.R.cityOwner(G.CITY_DATA[C.TENOCH]);
      out.htmlLater = /봉한 방/.test(AR.html());
      delete s.fleet.cargo.wool;
      at(s, 1517, 6, 1, C.TENOCH); out.vaultGate = O.vault();
      answers = ['load']; await AR.check();
      out.laterLoaded = s.aztecRise.vault === 'loaded' && s.fleet.cargo.gold && s.fleet.cargo.gold.q > 0;
      at(s, 1517, 6, 2, C.TRAPA); out.againEarly = !O.again();
      at(s, 1517, 8, 10, C.TRAPA); out.againOpen = O.again();
      answers = ['mate']; await AR.check();
      out.againMate = s.mates.some(m => m.id === 'az_chimal');

      // ---- 소문
      s = fresh(); s.date = { y: 1517, m: 1, d: 1 };
      const ru = (G.EVENT_RUMORS || []).find(x => x.id === 'aztecrise');
      out.rumor = !!ru && (typeof ru.text === 'function' ? ru.text(s) : ru.text).length > 0 && ru.live(s);
      s.aztecRise = { won: 1 }; out.rumorGone = !ru.live(s);

      // ---- 옛 저장 (s.aztecRise 없음, 1530년) — 오류 없이
      s = fresh(); delete s.aztecRise; at(s, 1530, 1, 1, C.TRAPA); out.oldSave = AR.pending() === false && AR.daily().length === 0;
      return out;
    });
    console.log(JSON.stringify(r, null, 1));
    ok(r.mate && r.mate.eventOnly && r.mate.sk >= 5, '동료 자료: 치말포포카 · 사건으로만 · 특기 5가지 이상 (' + JSON.stringify(r.mate) + ')');
    ok(r.figs && r.items, '인물 5 · 기념품 2');
    ok(r.princePortrait, '황태자와 동료 치말포포카의 얼굴상·무릎상이 같은 원화를 쓴다');
    ok(r.tavern === false, '술집에는 나오지 않는다');
    ok(!r.gEarly && r.gOpen && !r.gLate && !r.gWrongCity && !r.gCortesSide, '트라파의 문: 1515.7~1519.4.20 · 코르테스 편이면 닫힘');
    ok(r.backCool && r.coolBlocks && r.coolEnds, '물러나면 30일 쉼');
    ok(r.loseCool && r.garrisonN > 0 && r.garrisonLeader === '익스틀릴소치틀', '지면 다시 쉼 · 수비대장 익스틀릴소치틀 (' + r.garrisonN + '명)');
    ok(r.refused && r.refusedClosed && r.refuseAzFree && r.refuseNews, '거절 → 끝, 코르테스 이야기 그대로, 1520년 말 소식');
    ok(r.ally && r.tally && r.vcLockedWhileAlly, '손잡기 → 코르테스 이야기 장면 잠김 · 공물 장부');
    ok(r.lapse && r.restored && r.lapseTenochClosed, '기한(1519.11.7) 넘김 → 소식 · 코르테스 이야기 되돌림');
    ok(r.wave1 && r.causewayLeader && r.retryCool, '둑길 첫 판(쿠이틀라우아크) 뒤 물러남 → 15일 쉼');
    ok(r.secondOnlyTemple && r.won, '다시 오면 대신전 판부터 → 승리');
    ok(r.godLine && r.prophecy && r.mirror, '황제의 마지막 말(신이라 대답한 갈래) · 하나의 갈대의 예언 · 흑요석 거울');
    ok(r.goldQ > 0 && r.goldQ === r.roomBefore && r.roomAfter === 0, '빈 짐칸만큼 금을 가득 (' + r.goldQ + '통, 남은 칸 ' + r.roomAfter + ') · ' + r.goldPrize);
    ok(r.princeMate && r.beg, '애걸하는 귀족들 · 홀로 선 황태자 → 동료');
    ok(r.owner.every(o => o === '포르투갈'), '테노치티틀란·트라파·미틀라·멕시코 → 포르투갈 영토 (' + r.owner.join(',') + ')');
    ok(r.azClosed && r.azAudClosed, '코르테스 이야기 닫힘');
    ok(r.sponsorEmpty && !!r.sponsorBefore, '아즈텍 황제 후원자 자리 빔 (전에는 ' + r.sponsorBefore + ')');
    ok(r.cortesNews && r.cityNews && r.noRepeat, '소식: 코르테스의 닻 · 새 도시 · 다시 안 뜸');
    ok(r.notoriety >= 10, '악명 +10');
    ok(r.fullRoom === 0 && r.later && r.htmlLater && r.vaultGate && r.laterLoaded, '짐칸 가득 → 봉해 둠 → 빈 배로 다시 와 금을 실음');
    ok(r.free && r.honestLine && r.esOwner === '에스파냐', '사람이라 대답한 갈래 · 황태자 풀어 줌 · 에스파냐 영토');
    ok(r.againEarly && r.againOpen && r.againMate, '풀어 준 황태자 90일 뒤 트라파에서 동료로');
    ok(r.rumor && r.rumorGone, '소문');
    ok(r.oldSave, '옛 저장');
    // 도감
    const cp = await browser.newPage();
    const cerr = [];
    cp.on('pageerror', e => cerr.push(e.message));
    await cp.goto(pathToFileURL(path.join(ROOT, 'catalog.html')).href, { waitUntil: 'load', timeout: 120000 });
    await cp.waitForTimeout(1500);
    const inCat = await cp.evaluate(() => !!(window.G && G.MATE && G.MATE.az_chimal));
    const sceneArt = await cp.evaluate(async () => {
      const scenes = G.CATALOG_SCENES.filter(e => e.key.startsWith('legend-events/aztecrise_'));
      const pictures = await Promise.all(scenes.map(e => G.Img.load(e.key)));
      return scenes.length === 6 && pictures.every(im => im && im.naturalWidth === 1881 && im.naturalHeight === 836);
    });
    ok(sceneArt, '도감의 여섯 장면에서 1881×836 그림을 읽음');
    ok(inCat && cerr.length === 0, '도감(catalog.html) 로드 · 동료 자료 ' + (cerr.length ? cerr.join(' / ') : ''));
    ok(errors.length === 0, '콘솔 오류 0 ' + (errors.length ? errors.slice(0, 5).join(' / ') : ''));
  } catch (e) { console.error(e); fail++; }
  finally { await browser.close(); }
  console.log(fail ? '실패 ' + fail : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
