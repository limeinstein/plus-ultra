/* 루터의 종교 개혁 후편 — 여기 내가 서 있소 (2026-12-10) — 95개조 꾸러미 · 아우크스부르크 · 편 고르기 · 보름스와 납치 · 검문 · 9월 성서 ·
   교황 편(칙서·뉘른베르크의 고백) · 농민 전쟁 · 개신교 도시(종교 이름·값·앞당김) · 소식
   node tests/reformation2_smoke.js */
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
      G.UI.ask = async (q, opts) => { if (/하드리아노/.test(q)) out.g0 = G.Game.state.player.gold; asks.push({ q, opts: opts.map(o => o.value + (o.dis ? '!' : '')) }); const want = picks.shift(); const o = opts.find(x => x.value === want && !x.dis) || opts[opts.length - 1]; return o.value; };
      G.UI.toast = (t) => { toasts.push(t); };
      G.UI.fade = async (fn) => { fn(); };
      G.Scenes.land.landBattle = async (name, n, beasts, o) => { battles.push({ name, n, o }); return fightRes; };
      const RF = G.Reform2, K = G.BALANCE.reform2, CD = G.CITY_DATA;
      const lot = q => ({ q, cost: 20 });
      function fresh(y, m, d, cargo) {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 1; });
        G.Game.state = G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: G.LANGS.map((_, i) => i === 1 ? 3 : 0), diff: 'normal' });
        const s = G.Game.state; s.date = { y, m, d }; s.player.gold = 5000;
        s.fleet.cargo = cargo || {}; said.length = 0; toasts.length = 0; asks.length = 0; battles.length = 0; delete s.ref2; delete s.reform;
        go(50); return s;
      }
      function go(id) { const s = G.Game.state, c = CD[id]; s.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat }; }
      function at(y, m, d, id) { G.Game.state.date = { y, m, d }; go(id); said.length = 0; asks.length = 0; }
      const sayBy = (n, re) => said.some(t => t.startsWith(n + '|') && re.test(t));
      const trustOf = id => G.Sponsor.rel(id).trust;
      const has = id => G.Game.state.player.items.some(x => x.id === id);
      out.data = ['rf_luther', 'rf_melanchthon', 'rf_cranach', 'rf_frederick', 'rf_spalatin', 'rf_cajetan', 'rf_staupitz', 'rf_aleander', 'rf_eck', 'rf_charles', 'rf_berlepsch', 'rf_chieregati', 'rf_truchsess', 'rf_marta']
        .every(id => G.HIST_FIG[id]) && ['rf_woodcut', 'rf_septbible', 'rf_bull', 'rf_adrian'].every(id => G.ITEM[id]) && G.HIST_FIG.rf_luther.face === 'portraits/sponsors/de_luther';
      out.noMate = !(G.MATES || []).some(m => /^(필리프 멜란히톤|루카스 크라나흐|현공 프리드리히|지롤라모 알레안드로|카예탄 추기경|카를 5세)$/.test(m.name || ''));

      // ---- 세계 변화: 종교 이름 · 값
      let s = fresh(1520, 1, 1);
      const L = CD[45], LON = CD[38], BERN = CD[55], COL = CD[47];
      out.faith = { lub1520: RF.faith(L), lub1532: RF.faith(L, 15320101), lon1540: RF.faith(LON, 15400101), lon1555: RF.faith(LON, 15550101), lon1560: RF.faith(LON, 15600101),
        bern1530: RF.faith(BERN, 15300101), col1600: RF.faith(COL, 16000101) };
      s.date = { y: 1532, m: 1, d: 1 };
      out.relName = { lub: G.Scenes.city.relName(L), col: G.Scenes.city.relName(COL), bern: G.Scenes.city.relName(BERN) };
      out.mult = { artSellL: RF.mult(L, 'art', 'sell'), artBuyL: RF.mult(L, 'art', 'buy'), artBern: RF.mult(BERN, 'art', 'sell'), artCol: RF.mult(COL, 'art', 'sell'), wine: RF.mult(L, 'wine', 'sell'),
        linenNurn1520: (s.date = { y: 1520, m: 1, d: 1 }, RF.mult(CD[51], 'linen', 'sell')), linenNurn1540: (s.date = { y: 1540, m: 1, d: 1 }, RF.mult(CD[51], 'linen', 'sell')) };
      s.date = { y: 1532, m: 1, d: 1 };
      const keep = RF.mult; RF.mult = () => 1; const p0 = G.R.sellPrice(L, 'art'); RF.mult = keep; const p1 = G.R.sellPrice(L, 'art');
      out.priceRatio = Math.round(p1 / p0 * 100) / 100;

      // ---- 기간 밖 · 다른 도시
      out.early = (fresh(1517, 10, 30, { linen: lot(20) }), RF.pending());
      out.other = (fresh(1517, 11, 5, { linen: lot(20) }), go(47), RF.pending());

      // ---- ① 망치 소리 — 린네르 없이 만난다 → 다음에 린네르를 싣고
      s = fresh(1517, 11, 5, {});
      out.aPend = RF.pending(); picks = ['yes']; await RF.check();
      out.a1 = { seen: s.ref2.aSeen, a: !!s.ref2.a, dis: asks[0] && asks[0].opts.includes('yes!'), lu: sayBy('마르틴 루터', /95개조|27번/), cr: sayBy('루카스 크라나흐', /린네르/), again: RF.pending() };
      s.fleet.cargo.linen = lot(12); picks = ['yes'];
      out.a2pend = RF.pending(); await RF.check();
      out.a2 = { a: !!s.ref2.a, pk: s.ref2.pk.theses, linen: s.fleet.cargo.linen.q, html: RF.html().replace(/<[^>]+>/g, ' ') };
      // 꾸러미 풀기 — 뉘른베르크 · 뤼베크 · 스톡홀름 (마그데부르크·로마에는 못 푼다)
      out.noDropMag = (at(1517, 11, 6, 50), RF.pending());
      out.noDropRome = (at(1517, 11, 6, 33), RF.pending());
      const tr0 = trustOf('de_luther'); let g0 = s.player.gold;
      at(1518, 1, 10, 51); picks = ['yes']; await RF.check();
      out.drop1 = { gold: s.player.gold - g0, spread: !!(s.ref2.spread[51] && s.ref2.spread[51].theses), pk: s.ref2.pk.theses, printer: said.some(t => /인쇄업자/.test(t)) };
      at(1518, 2, 1, 45); picks = ['yes']; await RF.check();
      at(1518, 3, 1, 64); picks = ['yes']; await RF.check();
      out.done = { got: !!s.ref2.got.theses, woodcut: has('rf_woodcut'), trust: trustOf('de_luther') - tr0, letter: said.some(t => /네 주 만에/.test(t)), again: (at(1518, 3, 2, 64), RF.pending()) };
      // 꾸러미를 푼 뤼베크는 개혁이 한 해 앞당겨진다 (1531.5 → 1530.5)
      out.lub1530 = RF.faith(L, 15300601);

      // ---- ② 아우크스부르크의 밤 (10.8 도착 → 10.20까지 날이 지나간다) — 성문지기 뇌물
      at(1518, 10, 8, 52); g0 = s.player.gold; picks = ['gate'];
      out.augPend = RF.pending(); await RF.check();
      out.aug = { augs: s.ref2.augs, gold: g0 - s.player.gold, date: G.U.dateNum(s.date), caj: sayBy('카예탄 추기경', /레보코|철회/), stau: sayBy('요한 폰 슈타우피츠', /작은 문|빠져나가야/) };
      // ---- ③ 편 고르기 — 개혁 편 (세 논문)
      at(1520, 7, 1, 33); out.romeForNone = RF.pending();   // 아직 편이 없으면 로마의 알레안드로가 부른다
      at(1520, 7, 2, 50); s.fleet.cargo.linen = lot(10); picks = ['yes'];
      const pope0 = trustOf('it_pope'); await RF.check();
      out.c = { side: s.ref2.side, pk: s.ref2.pk.tracts, pope: trustOf('it_pope') - pope0 };
      at(1520, 7, 5, 33); out.romeAfter = RF.pending();
      at(1520, 12, 12, 50); picks = []; await RF.check();
      out.burn = { burn: !!s.ref2.burn, mel: sayBy('필리프 멜란히톤', /엘스터 문/) };
      // ---- ④⑤ 보름스와 숲 속의 납치
      at(1521, 4, 5, 48); picks = []; battles.length = 0;
      out.wPend = RF.pending(); await RF.check();
      out.worms = { worms: s.ref2.worms, kid: s.ref2.kid, speech: sayBy('마르틴 루터', /여기 내가 서 있소/), charles: sayBy('카를 5세', /안전 통행증/), berl: sayBy('한스 폰 베를렙슈', /융커 외르크/),
        b: battles[0] && { n: battles[0].n, name: battles[0].name }, date: G.U.dateNum(s.date) };
      // ---- 검문 (보름스 칙령 뒤 앤트워프) — 꾸러미 하나를 빼앗긴다 · 같은 날 다시는 뒤지지 않는다 · 몰래 풀면 값 ×1.5
      const search0 = K.search; K.search = 1;
      at(1521, 6, 10, 23); const cb0 = s.ref2.pk.theses + s.ref2.pk.tracts; picks = ['give', 'yes'];
      g0 = s.player.gold; await RF.check();
      out.search = { lost: cb0 - (s.ref2.pk.theses + s.ref2.pk.tracts), lostN: s.ref2.lost, inspector: said.some(t => /금서 검사관/.test(t)), again: s.ref2.searched === G.U.dayIndex(s.date),
        smugGold: s.player.gold - g0, smug: !!(s.ref2.spread[23]) };
      K.search = search0;
      out.noSearchBefore = (at(1521, 5, 1, 23), RF.enforcing(23));
      // ---- ⑥ 바르트부르크의 성서
      at(1522, 1, 10, 50); s.fleet.cargo.linen = lot(20); picks = ['yes']; await RF.check();
      out.bl = { bLinen: !!s.ref2.bLinen, linen: s.fleet.cargo.linen ? s.fleet.cargo.linen.q : 0 };
      at(1522, 10, 1, 50); picks = []; await RF.check();
      out.bg = { got: !!s.ref2.bGot, pk: s.ref2.pk.bible, item: has('rf_septbible'), lu: sayBy('마르틴 루터', /바르트부르크에서 돌아왔소/) };
      // ---- ⑦ 농민 전쟁 — 밀을 나눈다
      at(1525, 4, 10, 51); s.fleet.cargo.wheat = lot(40); picks = ['bread'];
      await RF.check();
      out.peas = { peas: s.ref2.peas, wheat: s.fleet.cargo.wheat.q, marta: sayBy('농부의 아내 마르타', /미친개|굶었어요/), lu: sayBy('마르틴 루터', /칼로 복음을/) };

      // ---- 교황 편 — 알레안드로의 칙서 · 보름스의 손님 · 뉘른베르크의 고백
      s = fresh(1520, 8, 1); go(33); picks = ['yes'];
      const lu0 = trustOf('de_luther'); await RF.check();
      out.rome = { side: s.ref2.side, bull: s.ref2.pk.bull, lu: trustOf('de_luther') - lu0, ale: sayBy('지롤라모 알레안드로', /주여 일어나소서/) };
      at(1520, 8, 5, 50); s.fleet.cargo.linen = lot(20); out.romeNoTracts = RF.pending();
      at(1520, 9, 1, 47); picks = ['yes']; g0 = s.player.gold; await RF.check();
      out.bullDrop = { gold: s.player.gold - g0, spread: !!(s.ref2.spread[47] && s.ref2.spread[47].bull), burnLine: sayBy('지롤라모 알레안드로', /타지 않았소/) };
      at(1520, 9, 20, 23); picks = ['yes']; await RF.check(); at(1520, 10, 1, 54); picks = ['yes']; await RF.check();
      out.bullDone = { got: !!s.ref2.got.bull, item: has('rf_bull') };
      at(1521, 4, 20, 48); picks = []; battles.length = 0; await RF.check();
      out.rworms = { worms: s.ref2.worms, kid: s.ref2.kid, late: said.some(t => /이미 그 말을 들었다/.test(t)), knights: battles[0] && battles[0].name };
      at(1522, 12, 1, 51); picks = ['honest']; g0 = s.player.gold; await RF.check();
      out.adrian = { adrian: s.ref2.adrian, item: has('rf_adrian'), gold: s.player.gold - out.g0, date: G.U.dateNum(s.date), chi: sayBy('프란체스코 키에레가티', /길을 잃었다|첫날/) };

      // ---- 편이 없는 사람은 보름스에서 고른다 (구경꾼)
      s = fresh(1521, 4, 10); go(48); picks = ['watch']; battles.length = 0; await RF.check();
      out.watch = { worms: s.ref2.worms, side: s.ref2.side || null, kid: s.ref2.kid || null, battles: battles.length };

      // ---- 소식: 새 게임(1517.10.20~1547)은 하나씩, 겪은 일은 건너뛴다 · 개신교로 바뀌는 날
      s = fresh(1517, 10, 20); go(0); const news = [];
      for (let i = 0; i < 365 * 30; i++) { s.date = G.U.addDays(s.date, 1); RF.daily().forEach(x => news.push(x.text)); }
      out.news = news.map(t => (t.match(/【([^】]+)】/) || [])[1]);
      // 옛 저장(1530): 지난 소식은 몰아서 알리지 않는다
      s = fresh(1530, 3, 1); go(0); out.old = RF.daily().length;
      // 마그데부르크에 들르지 않은 옛 저장(1516)은 pending이 저장을 만들지 않는다
      s = fresh(1516, 3, 1); RF.pending(); out.noState = !s.ref2;
      return out;
    });
    console.log('   ' + JSON.stringify(Object.assign({}, r, { news: undefined })));
    console.log('   소식: ' + r.news.join(' · '));
    ok(r.data && r.noMate, '인물 열넷 · 기념품 넷 · 루터는 후원자 그림 · 권력자는 부하 후보가 아니다');
    ok(r.faith.lub1520 === null && r.faith.lub1532 === 'L' && r.faith.lon1540 === 'A' && r.faith.lon1555 === null && r.faith.lon1560 === 'A' && r.faith.bern1530 === 'R' && r.faith.col1600 === null,
      '개신교 도시: 뤼베크 1531 루터파 · 런던 국교회→메리 1세 가톨릭→엘리자베스 · 베른 개혁파 · 쾰른은 그대로');
    ok(r.relName.lub === '루터파 (개신교)' && r.relName.col === '가톨릭' && r.relName.bern === '개혁파 (개신교)', '도시 머리글의 종교 이름');
    ok(r.mult.artSellL === 0.85 && r.mult.artBuyL === 0.9 && r.mult.artBern === 0.7 && r.mult.artCol === 1 && r.mult.wine === 1 && r.mult.linenNurn1520 === 1.2 && r.mult.linenNurn1540 === 1 && r.priceRatio === 0.85,
      '값: 개신교 도시의 미술품 ×0.85(개혁파 ×0.7) · 1518~1530 인쇄소 도시의 린네르 ×1.2 · 실제 파는 값에 반영');
    ok(r.early === false && r.other === false, '1517.10.31 전이나 다른 도시에서는 없다');
    ok(r.aPend && r.a1.seen && !r.a1.a && r.a1.dis && r.a1.lu && r.a1.cr && r.a1.again === false, '① 린네르 없이 루터·크라나흐를 만난다 — 내줄 수 없다 · 린네르 없으면 다시 부르지 않는다');
    ok(r.a2pend && r.a2.a && r.a2.pk === 5 && r.a2.linen === 2 && /95개조 꾸러미 5개/.test(r.a2.html), '① 린네르 10 → 95개조 꾸러미 5 · 수첩');
    ok(r.noDropMag === false && r.noDropRome === false && r.drop1.gold === 150 && r.drop1.spread && r.drop1.pk === 4 && r.drop1.printer, '꾸러미를 푼다 — 뉘른베르크 인쇄소 금화 150 (마그데부르크·로마는 아니다)');
    ok(r.done.got && r.done.woodcut && r.done.trust >= 10 && r.done.letter && r.done.again === false, '세 곳 → 크라나흐의 편지 · 「크라나흐의 루터 목판화」 · 루터의 신뢰');
    ok(r.lub1530 === 'L', '꾸러미를 푼 뤼베크는 개혁이 한 해 앞당겨진다');
    ok(r.augPend && r.aug.augs === 'gate' && r.aug.gold === 400 && r.aug.date === 15181020 && r.aug.caj && r.aug.stau, '② 아우크스부르크 — 카예탄 「철회하라」 · 10월 20일 밤 작은 문 · 뇌물 400');
    ok(r.romeForNone === true && r.c.side === 'reform' && r.c.pk === 5 && r.c.pope < 0 && r.romeAfter === false, '③ 개혁 편 — 세 논문 꾸러미 5 · 교황의 신뢰 ↓ · 알레안드로는 더 부르지 않는다');
    ok(r.burn.burn && r.burn.mel, '③ 엘스터 문 밖의 불 (멜란히톤)');
    ok(r.wPend && r.worms.worms === 'reform' && r.worms.kid === 'win' && r.worms.speech && r.worms.charles && r.worms.berl && r.worms.b && r.worms.b.n === 30 && r.worms.date === 15210504,
      '④⑤ 보름스 「여기 내가 서 있소」 → 5월 4일 숲 속의 납치 · 알레안드로의 기병 30');
    ok(r.search.lost === 2 && r.search.lostN === 1 && r.search.inspector && r.search.again && r.search.smugGold > 0 && r.search.smug && r.noSearchBefore === false,
      '검문 — 보름스 칙령 뒤 앤트워프에서 꾸러미 하나를 빼앗긴다 · 남은 것은 몰래 푼다 (칙령 전에는 검문 없음)');
    ok(r.bl.bLinen && r.bl.linen === 0 && r.bg.got && r.bg.pk === 5 && r.bg.item && r.bg.lu, '⑥ 바르트부르크의 성서 — 린네르 20 → 1522.9.21 뒤 「9월 성서」 꾸러미 5 · 첫 권');
    ok(r.peas.peas === 'bread' && r.peas.wheat === 10 && r.peas.marta && r.peas.lu, '⑦ 농민 전쟁 — 밀 30을 피난민에게 (개혁 편이면 루터의 편지)');
    ok(r.rome.side === 'rome' && r.rome.bull === 4 && r.rome.lu < 0 && r.rome.ale && r.romeNoTracts === false, '교황 편 — 알레안드로의 칙서 4장 · 루터의 신뢰 ↓ · 세 논문은 부르지 않는다');
    ok(r.bullDrop.gold === 400 && r.bullDrop.spread && r.bullDrop.burnLine && r.bullDone.got && r.bullDone.item, '교황 편 — 쾰른·앤트워프·비엔나에 칙서 · 「칙서 사본」');
    ok(r.rworms.worms === 'rome' && r.rworms.kid === 'romeWin' && r.rworms.late && r.rworms.knights === '선제후의 복면 기사', '교황 편 보름스(4.20 도착 — 연설 뒤) → 숲에서 선제후의 기사들 · 빈 마차');
    ok(r.adrian.adrian === 'honest' && r.adrian.item && r.adrian.gold === 1500 && r.adrian.date === 15230103 && r.adrian.chi, '교황 편 ⑥ 뉘른베르크의 고백 — 1523.1.3 · 「하드리아노 6세의 고백문」');
    ok(r.watch.worms === 'watch' && r.watch.side === null && r.watch.kid === null && r.watch.battles === 0, '편 없이 보름스 — 구경꾼은 납치에 끼지 않는다');
    const want = ['비텐베르크의 문', '네 주 만에 온 독일에', '아우크스부르크의 밤', '라이프치히 논쟁', '주여 일어나소서', '보름스 제국의회', '루터가 사라졌다', '보름스 칙령', '9월 성서', '프랑켄하우젠', '슈파이어의 항의', '아우크스부르크 신앙 고백', '루터의 죽음'];
    ok(want.every(k => r.news.includes(k)) && r.news.some(k => /뤼베크/.test(k || '')) && r.news.some(k => /스톡홀름/.test(k || '')) && new Set(r.news).size === r.news.length, '소식 — 1517~1546 한 번씩 · 개신교로 바뀌는 도시');
    ok(r.old <= 1 && r.noState, '옛 저장: 지난 소식을 몰아서 알리지 않는다 · 이야기 밖에서는 저장을 만들지 않는다');
    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 3).join(' / ') : ''));
  } finally { await browser.close(); }
  console.log(fail ? '실패 ' + fail : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
