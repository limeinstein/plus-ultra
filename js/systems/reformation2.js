/* 루터의 종교 개혁 — 후편 「여기 내가 서 있소」 (G.Reform2) 2026-12-10 사용자 요청
   앞 이야기 「면죄받은 자들」(js/systems/reformation.js — 1499~1517 마그데부르크 추리극)의 뒤. 1517년 95개조부터 1525년 농민 전쟁까지,
   제독은 루터의 인쇄물을 실어 나르고, 쫓기는 루터를 빼내고, 개혁과 교황 가운데 한쪽에 선다. 그 사이 북쪽 항구들이 하나둘 개신교로 바뀐다.
   역사는 바뀌지 않는다 — 루터는 아우크스부르크에서 빠져나가고, 보름스에서 「여기 내가 서 있소」라 말하고, 숲에서 사라진다. 바뀌는 것은 제독이 어디에 서 있었는가다.
   (사람·조정값·기념품·개신교 도시 표: js/data/reformation2.js)
   ■ 흐름
     ① 망치 소리 (마그데부르크, 1517.10.31~1518.10.6): 루터가 95개조를 보여 준다. 린네르 linenA → 크라나흐의 인쇄소가 꾸러미 packA개를 찍는다.
     ② 아우크스부르크의 밤 (아우크스부르크, 1518.10.7~10.20 — ①을 맡았거나 앞 이야기를 풀었으면): 카예탄의 심문 「철회하라」 → 10월 20일 밤 성벽의 작은 문.
        성문지기에게 금화 gateBribe / 추기경의 경비 augsGuards명과 육상전 (지면 슈타우피츠의 벗이 문을 연다) / 지켜본다
     ③ 불타는 칙서 — 편 고르기 (1520.6.15~1521.4.1): 둘 가운데 먼저 맡은 쪽이 제독의 편 (s.ref2.side)
        · 개혁 편 (마그데부르크): 세 논문 — 린네르 linenC → 꾸러미 packC개. 1520.12.10~31에 들르면 엘스터 문 밖의 불(칙서를 태운다)
        · 교황 편 (로마·쾰른): 알레안드로의 칙서 사본 bulls장을 G.REFORM2_BULLTO의 도시에 붙인다
     ④ 보름스 제국의회 (프랑크푸르트, 1521.4.2~5.3 — 보름스는 라인 강 하루 길): 편이 없으면 여기서 고른다(루터의 마차 / 알레안드로의 손님 / 구경꾼).
        4월 18일 「여기 내가 서 있소」 → ⑤ 숲 속의 납치 (5월 4일, 튀링겐 숲): 개혁 편은 선제후의 「납치」를 돕고 알레안드로의 기병 riders명과 싸운다,
        교황 편은 루터의 마차를 뒤쫓다 선제후의 기사들과 부딪친다 — 어느 쪽이든 루터는 사라진다(역사)
     ⑥ 개혁 편: 바르트부르크의 성서 (마그데부르크, 1521.12~1522.9.20 린네르 linenB → 1522.9.21부터 「9월 성서」 꾸러미 packB개와 한 권)
        교황 편: 뉘른베르크의 고백 (뉘른베르크, 1522.11.17~1523.2.9) — 교황 하드리아노 6세의 편지 「우리 모두가 길을 잃었다」
     ⑦ 농민 전쟁 (뉘른베르크·아우크스부르크·마그데부르크, 1525.4.1~5.14): 피난민에게 밀 wheat / 슈바벤 동맹에 총 guns / 지나친다
     꾸러미 (~1530): G.REFORM2_TARGETS(칙서는 G.REFORM2_BULLTO)의 서로 다른 도시에 하나씩 푼다 — 인쇄소·교회가 값을 치른다.
        need곳을 채우면 95개조 「크라나흐의 루터 목판화」 · 9월 성서 루터의 신뢰 · 칙서 「칙서 사본」.
        보름스 칙령(1521.5.26) 뒤 G.REFORM2_ENFORCE 도시에 루터의 인쇄물을 싣고 들어가면 search 확률로 검문 — 뇌물 / 웅변 / 내준다.
        검문 도시에 몰래 푼 꾸러미는 값·명성 ×smuggle
   ■ 세계 변화 (누구나 — 날짜만 보고, 저장은 건드리지 않는다): G.REFORM2_FAITH의 도시가 그날부터 루터파·개혁파·국교회
        · 도시 머리글의 종교 이름 (C.relName) · 미술품(성화·성물) 값 ↓ (artSell/artBuy) · 1518~1530 인쇄소 도시의 린네르 파는 값 ×linenSell (R.buyPrice/sellPrice)
        · 꾸러미를 푼 루터파 도시는 early해 앞당겨진다 (1521년보다 이르지 않게) · 바뀌는 날 소식
   ■ 소식: 누구나(그날로부터 30일 안의 저장만) — 몸소 겪은 일은 건너뛴다. 앞 이야기를 푼 사람은 1517.10.31 소식을 앞 이야기 쪽에서 받는다.
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/rf_*.webp — images/legend-events/REFORMATION2_PROMPT.md
   ■ 저장: s.ref2 = { side, a, aSeen, augs, c, cNo, rNo, burn, worms, kid, bLinen, bGot, adrian, peas, pk: {theses, tracts, bible, bull},
                      spread: {도시: {갈래: 날}}, got: {갈래: 1}, lost, searched, told: {} } — 없으면 아직 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var RF = G.Reform2 = {};
  function K() { return G.BALANCE.reform2; }
  function S() { return G.Game && G.Game.state; }
  function today() { return U.dateNum(S().date); }
  function dayNo() { return U.dayIndex(S().date); }
  function numDate(n) { return { y: Math.floor(n / 10000), m: Math.floor(n / 100) % 100, d: n % 100 }; }
  var KINDS = ['theses', 'tracts', 'bible', 'bull'];
  var KNAME = { theses: '95개조 꾸러미', tracts: '세 논문 꾸러미', bible: '9월 성서 꾸러미', bull: '칙서 사본' };
  var NEWS = ['theses', 'spread', 'heidelberg', 'augsburg', 'leipzig', 'bullOut', 'burn', 'worms', 'vanish', 'edict', 'return', 'september', 'adrian', 'brussels',
    'frankenhausen', 'wed', 'speyer', 'confession', 'fullbible', 'death'];
  var NEWS_AT = { theses: 15171031, spread: 15171201, heidelberg: 15180426, augsburg: 15181021, leipzig: 15190704, bullOut: 15200615, burn: 15201210, worms: 15210418,
    vanish: 15210505, edict: 15210526, return: 15220306, september: 15220921, adrian: 15230103, brussels: 15230701, frankenhausen: 15250515, wed: 15250613,
    speyer: 15290419, confession: 15300625, fullbible: 15340915, death: 15460218 };
  var FIRST = 15171031, LAST = 15781231;
  function faithKeys(fn) {
    var T = G.REFORM2_FAITH || {};
    Object.keys(T).forEach(function (cid) { T[cid].forEach(function (e, i) { fn(+cid, e, i); }); });
  }
  function st() {
    var s = S(); if (!s) return null;
    if (!s.ref2) {
      var t = today(); s.ref2 = { told: {}, spread: {}, got: {}, pk: {} };
      NEWS.forEach(function (k) { if (t > NEWS_AT[k]) s.ref2.told[k] = 1; });
      faithKeys(function (cid, e, i) { if (t > faithDay(cid, e, i)) s.ref2.told['f' + cid + '_' + i] = 1; });
    }
    var b = s.ref2; b.told = b.told || {}; b.spread = b.spread || {}; b.got = b.got || {}; b.pk = b.pk || {};
    KINDS.forEach(function (k) { b.pk[k] = b.pk[k] || 0; });
    return b;
  }
  RF.state = st;
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function city(id) { return G.CITY_DATA[id]; }
  function H(id) { return G.Hist ? G.Hist.speaker(id === 'katharina' ? 'lu_katharina' : 'rf_' + id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function who(k) { return k === 'P' ? me() : k && typeof k === 'object' ? k : k ? H(k) : {}; }
  async function play(lines) { for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; await UI.say(l[1], who(l[0])); } }
  async function withPic(key, title, fn) { if (G.Hist && G.Hist.withScene) return G.Hist.withScene(key, title, fn); return fn(); }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function fame(n) { return G.Fame ? G.Fame.add('so', Math.round(n)) : 0; }
  function trust(id, n) { if (n && G.Sponsor && G.SPONSOR && G.SPONSOR[id] && G.Sponsor.addTrust && G.Sponsor.rel) G.Sponsor.addTrust(G.Sponsor.rel(id), n); }
  function log(t) { G.State.log(t); }
  function q(id) { var c = S().fleet.cargo || {}; return c[id] ? c[id].q || 0 : 0; }
  function take(id, n) { var c = S().fleet.cargo; if (!c || !c[id]) return 0; var t = Math.min(n, c[id].q); c[id].q -= t; if (c[id].q <= 0) delete c[id]; return t; }
  function inWin(t, a, z) { return t >= a && t <= z; }
  function friend() { var s = S(); return !!(s && s.reform && s.reform.solved); }
  function gold() { return S().player.gold || 0; }
  async function passTo(day) {
    var n = U.dayIndex(numDate(day)) - dayNo();
    if (!(n > 0) || !G.Game.passDays) return;
    var msgs = [];
    await UI.fade(async function () { msgs = await G.Game.passDays(n, true) || []; });
    if (msgs.length && G.Scenes.city && G.Scenes.city.news) await G.Scenes.city.news(msgs);
  }
  async function fight(name, n, o) {
    var s = S(), L = G.Scenes && G.Scenes.land; if (!L || !L.landBattle) return 'win';
    var keep = s.loc.party; s.loc.party = Math.max(1, s.fleet.crew);
    try { return await L.landBattle(name, Math.max(10, Math.round(n)), false, Object.assign({ kind: 'garrison', noSpecial: true }, o || {})); }
    finally { if (keep != null) s.loc.party = keep; else delete s.loc.party; }
  }
  /** 루터의 그때 자리 */
  function luTitle() { var t = today(); return t < K().kidnapDay ? '비텐베르크 대학의 신학 박사' : t < 15220306 ? '바르트부르크 성의 「융커 외르크」' : '비텐베르크의 개혁가'; }
  function lu() { var sp = H('luther'); sp.title = luTitle(); return sp; }

  // ================================================================ 세계 변화 — 개신교 도시
  /** 표의 한 줄이 실제로 일어나는 날 — 꾸러미를 푼 루터파 도시는 앞당겨진다 */
  function faithDay(cid, e, i) {
    var d = e[0], s = S(), b = s && s.ref2;
    if (i === 0 && e[1] === 'L' && b && b.spread && b.spread[cid] && KINDS.some(function (k) { return k !== 'bull' && b.spread[cid][k]; }))
      d = Math.max(15210101, d - K().early * 10000);
    return d;
  }
  /** 그 도시의 개신교 갈래 (L·R·A) — 가톨릭(또는 표에 없음)이면 null */
  RF.faith = function (c, t) {
    if (!c) return null;
    var T = G.REFORM2_FAITH && G.REFORM2_FAITH[c.id]; if (!T || c.rel !== 'C') return null;
    t = t || (S() ? today() : 0);
    var f = null;
    T.forEach(function (e, i) { if (t >= faithDay(c.id, e, i)) f = e[1]; });
    return f === 'C' ? null : f;
  };
  RF.faithName = function (c) { var f = RF.faith(c); return f ? G.REFORM2_FAITH_NAME[f] : null; };
  /** 값 — 미술품(성화·성물)과 인쇄소의 종이 */
  var PRINT = [50, 51, 52, 49, 48];
  RF.mult = function (c, g, side) {
    if (!c || !S()) return 1;
    var k = K();
    if (g === 'art') { var f = RF.faith(c); if (f) return (side === 'sell' ? k.artSell : k.artBuy)[f] || 1; }
    if (g === 'linen' && side === 'sell' && PRINT.indexOf(c.id) >= 0 && inWin(today(), k.printFrom, k.printTo)) return k.linenSell;
    return 1;
  };
  (function hookRel() {
    var C = G.Scenes && G.Scenes.city; if (!C || !C.relName || C._ref2) return;
    C._ref2 = true;
    var orig = C.relName;
    C.relName = function (c) { try { var n = RF.faithName(c); if (n) return n; } catch (e) { /* 표가 없어도 원래 이름 */ } return orig.apply(this, arguments); };
  })();

  // ================================================================ 꾸러미 — 풀기 · 검문
  function contraband() { var b = st(); return b ? b.pk.theses + b.pk.tracts + b.pk.bible : 0; }
  function enforcing(cid) { var w = G.REFORM2_ENFORCE[cid]; return !!(w && inWin(today(), w[0], w[1])); }
  RF.enforcing = enforcing;
  function nSpread(kind) { var b = st(); return Object.keys(b.spread).filter(function (c) { return b.spread[c][kind]; }).length; }
  function canDrop(kind, cid) {
    var b = st(); if (!b || !(b.pk[kind] > 0) || cid == null || today() > K().packTo) return false;
    if (b.spread[cid] && b.spread[cid][kind]) return false;
    return (kind === 'bull' ? G.REFORM2_BULLTO : G.REFORM2_TARGETS).indexOf(cid) >= 0;
  }
  function dropKinds() { var c = cityNow(); return KINDS.filter(function (k) { return canDrop(k, c); }); }
  function searchOpen() { var b = st(), c = cityNow(); return !!(b && contraband() > 0 && c != null && enforcing(c) && b.searched !== dayNo() && today() <= K().packTo); }
  async function search() {
    var b = st(), s = S(), c = city(cityNow()); b.searched = dayNo();
    if (!U.chance(K().search)) return;
    var cost = K().searchBribe[0] + (c.size || 1) * K().searchBribe[1], sp = R.skill ? R.skill('speech') : 0, odds = U.clamp(0.25 + sp * 0.2, 0.1, 0.85);
    var inspector = { name: c.name + '의 금서 검사관', lang: 3 };
    await play([
      [null, c.name + ' 부두. ' + (c.id === 38 || c.id === 39 || c.id === 40 ? '울지 추기경의 금서 목록' : '황제의 보름스 칙령') + '을 손에 든 검사관이 짐칸을 하나하나 들춘다.'],
      [inspector, '작센에서 오는 종이 냄새가 나는군. 그 수도사 루터의 글은 이 땅에서 읽어도, 팔아도, 지녀도 안 되오. 상자를 여시오.']]);
    var v = await UI.ask(c.name + ' — 금서 검문', [
      { label: '금화 ' + U.num(cost) + '닢을 쥐여 준다 (지금 ' + U.num(gold()) + ')', value: 'bribe', icon: 'coin', dis: gold() < cost },
      { label: '「소금에 절인 청어 상자요」 — 말로 둘러댄다 (웅변 · ' + Math.round(odds * 100) + '%)', value: 'talk', icon: 'scroll' },
      { label: '꾸러미를 내준다', value: 'give' }], me());
    var lose = v === 'give';
    if (v === 'bribe') { s.player.gold -= cost; await play([[inspector, '(주머니를 품에 넣으며) …청어로군. 냄새가 고약해. 지나가시오.']]); }
    else if (v === 'talk') {
      if (U.chance(odds)) await play([[null, '제독이 맨 위 상자의 뚜껑을 열자 시큼한 청어 냄새가 확 끼친다. 검사관은 코를 막고 손을 내저었다. 그 아래 칸의 종이 냄새는 끝내 맡지 못했다.']]);
      else { lose = true; await play([[inspector, '청어 밑에 이건 뭐요? 「그리스도인의 자유에 대하여」… 이것 보게! 이건 광장에서 태운다!']]); }
    }
    if (!lose) return;
    var k = ['bible', 'tracts', 'theses'].filter(function (x) { return b.pk[x] > 0; })[0];
    b.pk[k]--; b.lost = (b.lost || 0) + 1;
    await withPic('rf_burnbooks', '광장의 불', function () { return play([[null, '그날 저녁, ' + c.name + ' 광장에서 ' + KNAME[k] + U.jx(KNAME[k], '이/가') + ' 불탔다. 연기가 오르는 동안 구경꾼 몇은 모자를 벗었고, 몇은 불 속에서 날아오른 종이 한 장을 몰래 주워 품에 넣었다.']]); });
    log(c.name + '에서 금서 검문에 걸려 ' + KNAME[k] + ' 하나를 빼앗겼다. 광장에서 불태워졌다.');
    UI.toast(KNAME[k] + ' 하나를 빼앗겼다 — 남은 꾸러미 ' + contraband() + '개', 'book', 5000);
    refresh();
  }
  var DROP_LINE = {
    theses: function (c) { return [[null, c.name + '의 인쇄소. 잉크 냄새 가득한 작업장에서 식자공들이 제독이 내려놓은 꾸러미를 뜯는다. 라틴어 95개 명제 — 그 옆에 누군가 벌써 독일어로 옮긴 쪽지가 붙어 있다.'],
      [{ name: c.name + '의 인쇄업자', lang: 3 }, '이건 팔리오. 틀림없이 팔려. 오늘 밤 안에 판을 짜서 내일이면 장터에 깔겠소. 면죄부 돈궤 앞에서 이걸 읽어 주면… 하하, 테첼 신부 얼굴이 볼 만하겠군!']]; },
    tracts: function (c) { return [[null, c.name + ' 장터. 「독일 귀족에게 고함」 「교회의 바빌론 포로」 「그리스도인의 자유에 대하여」 — 제독의 꾸러미가 풀리자 책 장수 좌판 앞에 줄이 선다.'],
      [{ name: c.name + '의 책 장수', lang: 3 }, '사천 부를 찍었는데 닷새 만에 동났다지요. 글 모르는 사람들까지 사 가서 읽을 줄 아는 사람을 술집에 앉혀 놓고 들어요. 이런 장사는 처음이오.']]; },
    bible: function (c) { return [[null, c.name + '의 서점. 제독이 「9월 성서」 꾸러미를 풀자 가게 주인이 첫 장을 펼쳐 소리 내어 읽는다. 라틴어가 아니라, 부엌과 골목과 장터의 말이다.'],
      [{ name: c.name + '의 서점 주인', lang: 3 }, '한 권에 굴덴 반 — 하녀 일 년 품삯의 절반인데도 예약이 밀렸소. 어떤 대장장이는 「이제 신부님 말고 하느님 말씀을 직접 듣는다」며 울더이다.']]; },
    bull: function (c) { return [[null, c.name + (c.id === 47 ? ' 대성당 앞 광장' : c.id === 23 || c.id === 25 ? ' 광장 (루뱅의 신학자들도 왔다)' : ' 성당 문') + '. 교황 사절의 수행원이 칙서 사본을 문에 못 박고, 그 아래에 루터의 책을 쌓아 불을 붙인다.'],
      ['aleander', '「주여 일어나소서, 멧돼지가 당신의 포도밭을 짓밟나이다!」 …선장, 보시오. 불은 잘 붙었소. 하지만 저 구경꾼들의 눈을 보시오. 책은 탔는데 저들 머릿속의 글은 타지 않았소.']]; }
  };
  async function drop(kind) {
    var b = st(), c = city(cityNow()), smug = kind !== 'bull' && enforcing(c.id), mul = smug ? K().smuggle : 1;
    await withPic('rf_drop_' + kind, KNAME[kind] + ' — ' + c.name, function () { return play(DROP_LINE[kind](c)); });
    b.pk[kind]--; b.spread[c.id] = b.spread[c.id] || {}; b.spread[c.id][kind] = today();
    var pay = Math.round(K().pay[kind] * mul); S().player.gold += pay;
    var so = fame(K().fame[kind] * mul);
    if (kind === 'bull') trust('it_pope', K().trust.bull);
    var faith = G.REFORM2_FAITH[c.id], early = kind !== 'bull' && faith && faith[0][1] === 'L' && faith[0][0] > today();
    log(c.name + '에 ' + KNAME[kind] + U.jx(KNAME[kind], '을/를') + ' 풀었다' + (smug ? ' (칙령을 피해 몰래)' : '') + '. 금화 +' + U.num(pay) + ' · 사교 명성 +' + so + ' (' + nSpread(kind) + '/' + K().need + ')');
    UI.toast(KNAME[kind] + ' ' + nSpread(kind) + '/' + K().need + ' — ' + c.name + (smug ? ' 밀반입' : '') + (early ? ' · 이 도시의 개혁이 앞당겨진다' : ''), 'book', 4800);
    if (nSpread(kind) >= K().need && !b.got[kind]) await done(kind);
    refresh();
  }
  async function done(kind) {
    var b = st(); b.got[kind] = today();
    var so = fame(K().fame.done), got;
    if (kind === 'theses') {
      trust('de_luther', K().trust.theses);
      got = R.addItem ? R.addItem('rf_woodcut') : false;
      await play([[null, '얼마 뒤 크라나흐의 편지가 왔다. 「선장, 95개조가 네 주 만에 온 독일에, 한 달 만에 온 유럽에 퍼졌다고들 하오. 정작 마르틴은 겁이 나서 떨고 있소. 학자들끼리 다투자고 붙인 라틴어 쪽지였는데 말이오. 고마움의 표시로 그의 얼굴을 한 장 찍어 보내오.」']]);
      UI.toast(got !== false ? '95개조를 온 독일에 — 기념품 「크라나흐의 루터 목판화」' : '95개조를 온 독일에 — 소지품이 가득 차 목판화는 받지 못했다', 'book', 6000);
    } else if (kind === 'tracts') {
      trust('de_luther', K().trust.tracts);
      UI.toast('세 논문이 온 독일의 장터에 — 루터의 신뢰', 'book', 5200);
    } else if (kind === 'bible') {
      trust('de_luther', K().trust.bible); trust('de_melanchthon', K().trust.bible);
      await play([['melanchthon', '선장, 9월 성서 삼천 부가 석 달 만에 다 팔렸소. 12월에 다시 찍소. 마르틴이 그러더군요 — 「쟁기질하는 소년이 신부보다 성서를 더 잘 알게 하겠다」던 에라스뮈스의 말이 이제야 참말이 되었다고.']]);
      UI.toast('9월 성서를 북쪽 항구들에 — 루터·멜란히톤의 신뢰', 'book', 5200);
    } else {
      got = R.addItem ? R.addItem('rf_bull') : false; S().player.gold += 1500;
      await play([['aleander', '칙서는 붙었고 책은 탔소. 교황 성하께 그대의 이름을 아뢰겠소. 이 사본은 기념으로 가지시오 — 언젠가 이 종이가 무엇을 막으려 했는지 기억하게.']]);
      UI.toast((got !== false ? '칙서 사본 — 기념품 「칙서 「주여 일어나소서」 사본」' : '칙서 사본 — 소지품이 가득 찼다') + ' · 금화 +1,500', 'seal', 6000);
    }
    log(KNAME[kind] + U.jx(KNAME[kind], '을/를') + ' 서로 다른 ' + K().need + '곳에 다 풀었다. (사교 명성 +' + so + ')');
  }

  // ================================================================ ① 망치 소리 (마그데부르크)
  function thesesOpen() { var b = st(), t = today(); return !!(b && !b.a && cityNow() === K().city && inWin(t, K().aFrom, K().aTo) && (!b.aSeen || q('linen') >= K().linenA)); }
  async function theses() {
    var b = st(), first = !b.aSeen; b.aSeen = 1;
    if (first) await withPic('rf_theses', '망치 소리', function () { return play([
      [null, '마그데부르크. 엘베 강을 거슬러 하루 길의 작은 대학 도시 비텐베르크에서 검은 수도복의 사내가 내려와 있다. ' + luTitle() + ', 마르틴 루터.'],
      friend() ? ['luther', '선장! 마그데부르크의 술통 선장! (제독의 손을 덥석 잡으며) 그때 수첩에 적은 말을 기억하오? 「언젠가 교회 문에 붙이리라」 — 붙였소. 10월 31일, 성채 교회 문에.']
        : ['luther', '바다에서 온 선장이라고 들었소. 마르틴 루터요. 비텐베르크에서 성서를 가르치지요. …요즘 이 근방에서 내 이름이 좀 시끄러울 거요.'],
      ['luther', '(종이 한 묶음을 펼치며) 95개조. 면죄부에 관해 학자들끼리 따져 보자고 라틴어로 쓴 명제들이오. 「돈궤에 동전이 짤랑 울리는 순간 영혼이 연옥에서 뛰어오른다고 가르치는 자들은 사람의 말을 전하는 것이다.」 — 27번이오.'],
      ['luther', '그런데 이상한 일이오. 누가 이걸 독일어로 옮겨 찍었는지, 라이프치히에서도 뉘른베르크에서도 팔린다오. 나는 토론을 하자 했는데 온 나라가 듣고 있소.'],
      ['cranach', '(물감 묻은 손을 닦으며 다가와) 루카스 크라나흐요. 이 사람 초상도 그리고, 약도 팔고, 인쇄기도 돌리지요. 마르틴, 남이 멋대로 찍어 팔기 전에 우리가 제대로 찍읍시다. 다만 종이가 모자라오. 넝마 린네르가 있어야 종이를 뜨지.'],
      ['cranach', '선장, 린네르 ' + K().linenA + '을 내주면 오늘 밤 안에 꾸러미 ' + K().packA + '개를 찍겠소. 그걸 배에 싣고 인쇄소와 장터가 있는 도시에 풀어 주시오. 뉘른베르크, 아우크스부르크, 스트라스부르크, 프랑크푸르트, 한자 항구들, 북쪽 왕국들까지.']
    ]); });
    else await play([['cranach', '린네르를 실어 왔구려! 인쇄기는 기다리고 있었소.']]);
    var v = await UI.ask('95개조 — 린네르 ' + K().linenA + ' → 인쇄 꾸러미 ' + K().packA + '개 (지금 린네르 ' + q('linen') + ')', [
      { label: '린네르 ' + K().linenA + U.jx(String(K().linenA), '을/를') + ' 내준다 — 꾸러미를 싣고 각지에 푼다', value: 'yes', icon: 'book', dis: q('linen') < K().linenA },
      { label: '다음에 — 린네르를 싣고 다시 오겠다', value: 'later' }], me());
    if (v !== 'yes') { UI.toast('린네르 ' + K().linenA + U.jx(String(K().linenA), '을/를') + ' 싣고 1518년 10월 6일까지 마그데부르크에 오면 95개조 꾸러미를 받는다', 'book', 5200); return; }
    take('linen', K().linenA); b.a = today(); b.pk.theses += K().packA;
    await play([[null, '밤새 크라나흐의 인쇄소에서 판이 철컥거린다. 새벽, 아직 잉크가 마르지 않은 꾸러미 ' + K().packA + '개가 제독의 짐칸에 실린다.'],
      ['luther', '(꾸러미 하나를 쓰다듬으며) 선장, 하나만 약속해 주시오. 이걸 읽는 사람이 나를 믿지 말고 성서를 펼쳐 보게 해 달라고. 나는 그저 물음을 던졌을 뿐이오.']]);
    log('마그데부르크에서 루터와 크라나흐에게 린네르 ' + K().linenA + U.jx(String(K().linenA), '을/를') + ' 내주고 95개조 인쇄 꾸러미 ' + K().packA + '개를 실었다.');
    UI.toast('95개조 꾸러미 ' + K().packA + '개 — 뉘른베르크·아우크스부르크·스트라스부르크·프랑크푸르트·함부르크·뤼베크·북쪽 항구들 가운데 서로 다른 ' + K().need + '곳에', 'book', 6500);
  }

  // ================================================================ ② 아우크스부르크의 밤
  function augsOpen() { var b = st(); return !!(b && !b.augs && cityNow() === K().augs && inWin(today(), K().augsFrom, K().augsTo) && (b.a || friend())); }
  async function augsburg() {
    var b = st(), s = S();
    await withPic('rf_augsburg', '아우크스부르크의 심문', function () { return play([
      [null, '아우크스부르크, 푸거 가문의 저택. 교황 사절 카예탄 추기경이 제국의회 일로 와 있다. 그 앞에 비텐베르크에서 걸어온 루터가 서 있다.'],
      ['cajetan', '(손가락 하나를 들고) 아들아, 많은 말은 필요 없다. 한마디면 된다. 「레보코」 — 철회한다. 그 한마디면 너는 집으로 돌아간다.'],
      ['luther', '추기경님, 성서와 이성으로 제가 틀렸음을 보여 주시면 철회하겠습니다. 교황의 칙서가 성서보다 높다는 말씀만으로는… 할 수 없습니다.'],
      [null, '사흘 동안 같은 말이 오간다. 사흘째, 추기경이 소리친다. 「물러가라! 철회하지 않으려거든 다시는 내 눈앞에 나타나지 마라!」'],
      ['staupitz', '(밤에 제독을 찾아와 낮게) 나는 마르틴의 스승 슈타우피츠요. 방금 그를 수도회의 서원에서 풀어 주었소 — 이제 수도회는 그를 묶어 둘 수도, 넘겨줄 수도 없소. 추기경이 그를 잡아 로마로 보낼 거라는 말이 돌고 있소. 오늘 밤 성을 빠져나가야 하오.']
    ]); });
    if (today() < K().escapeDay) await passTo(K().escapeDay);
    var v = await UI.ask('10월 20일 밤, 아우크스부르크 성벽 — 루터를 어떻게 빼낼까?', [
      { label: '성벽 작은 문의 문지기에게 금화 ' + U.num(K().gateBribe) + '닢 (지금 ' + U.num(gold()) + ')', value: 'gate', icon: 'coin', dis: gold() < K().gateBribe },
      { label: '골목을 막은 추기경의 경비 ' + K().augsGuards + '명을 뚫는다 (육상전)', value: 'fight', icon: 'sword' },
      { label: '그의 벗들에게 맡기고 지켜본다', value: 'away' }], me());
    if (v === 'gate') {
      s.player.gold -= K().gateBribe; b.augs = 'gate';
      await play([[null, '자정. 성벽의 작은 문이 삐걱 열린다. 바지도 제대로 못 챙겨 입은 루터가 늙은 말 위에 실리고, 제독이 고삐를 잡고 어둠 속을 달린다. 그날 밤 여덟 시간을 쉬지 않고 달렸다.'],
        ['luther', '(말에서 내려 다리를 절며) 선장… 나는 말을 탈 줄 모르오. 다리가 내 것이 아닌 것 같구려. 하지만 살아 있소.']]);
    } else if (v === 'fight') {
      var r = await fight('추기경의 경비', K().augsGuards, { kind: 'garrison', leader: '사절의 경비대장' });
      b.augs = r === 'win' ? 'fight' : 'lost';
      if (r === 'win') await play([[null, '골목의 횃불이 꺼지고, 경비들이 흩어진다. 그 틈에 슈타우피츠의 벗이 성벽 작은 문을 열고, 루터는 늙은 말에 실려 어둠 속으로 사라진다.'], ['luther', '선장, 피를 보게 해서 미안하오. 이 빚은 잊지 않겠소.']]);
      else await play([[null, '경비들에게 밀려 골목 끝까지 쫓겨났다. 그러나 그사이 슈타우피츠의 벗이 다른 길로 성벽 작은 문을 열었다. 루터는 빠져나갔다.']]);
    } else {
      b.augs = 'away';
      await play([[null, '그날 밤 루터는 슈타우피츠의 벗이 열어 준 성벽 작은 문으로 빠져나갔다. 제독은 여관 창가에서 멀어지는 말발굽 소리를 들었다.']]);
    }
    var so = 0;
    if (b.augs !== 'away') { so = fame(K().fame.augs * (b.augs === 'lost' ? 0.5 : 1)); trust('de_luther', K().trust.augs); }
    log('아우크스부르크에서 카예탄 추기경의 심문을 지켜보았다. 10월 20일 밤 루터가 성벽 작은 문으로 빠져나갔다.' + (so ? ' (사교 명성 +' + so + ')' : ''));
    UI.toast(b.augs === 'away' ? '루터는 벗들의 손으로 빠져나갔다' : '루터를 아우크스부르크에서 빼냈다 — 루터의 신뢰', 'scroll', 5000);
    refresh();
  }

  // ================================================================ ③ 불타는 칙서 — 편 고르기
  function tractsOpen() { var b = st(); return !!(b && !b.side && !b.cNo && cityNow() === K().city && inWin(today(), K().cFrom, K().cTo)); }
  async function tracts() {
    var b = st();
    await withPic('rf_tracts', '세 논문', function () { return play([
      ['luther', (b.a || b.augs || friend() ? '선장, 다시 만났구려! ' : '') + '로마에서 칙서가 떠났다는 소식이오. 「주여 일어나소서」 — 나를 멧돼지라 부른다지. 예순 날 안에 철회하지 않으면 파문이오.'],
      ['luther', '나는 이제 라틴어로 학자들에게 묻지 않겠소. 독일 말로 모두에게 쓰겠소. 「독일 귀족에게 고함」, 「교회의 바빌론 포로」, 「그리스도인의 자유에 대하여」 — 그리스도인은 누구에게도 매이지 않은 자유인이며, 동시에 모두를 섬기는 종이오.'],
      ['cranach', '종이가 또 모자라오. 린네르 ' + K().linenC + '이면 꾸러미 ' + K().packC + '개. …다만 선장, 이번엔 다르오. 이걸 나르면 당신은 로마의 눈에 우리 편이오.']
    ]); });
    var v = await UI.ask('편 고르기 — 루터의 세 논문을 나를까? (린네르 ' + K().linenC + ' · 지금 ' + q('linen') + ')', [
      { label: '린네르 ' + K().linenC + U.jx(String(K().linenC), '을/를') + ' 내주고 꾸러미를 싣는다 — 개혁 편에 선다', value: 'yes', icon: 'book', dis: q('linen') < K().linenC },
      { label: '교황과 황제에게 맞설 수는 없다 — 거절한다', value: 'no' },
      { label: '다음에', value: 'later' }], me());
    if (v === 'later') { UI.toast('린네르를 싣고 1521년 4월 1일까지 마그데부르크에 오면 세 논문 꾸러미를 받는다', 'book', 4800); return; }
    if (v === 'no') { b.cNo = today(); await play([['luther', '…알겠소. 바다 사람에게 바다를 버리라 할 수는 없지. 다만 언젠가 당신도 어디엔가 서야 할 날이 올 거요.']]); log('마그데부르크에서 루터의 세 논문을 나르자는 부탁을 거절했다.'); return; }
    take('linen', K().linenC); b.side = 'reform'; b.c = today(); b.pk.tracts += K().packC;
    trust('it_pope', K().trust.foe); trust('de_emperor', Math.round(K().trust.foe / 2));
    await play([['luther', '고맙소, 선장. 이제 당신과 나는 한 배를 탔소. 파도가 높을 거요.']]);
    log('마그데부르크에서 린네르 ' + K().linenC + U.jx(String(K().linenC), '을/를') + ' 내주고 루터의 세 논문 꾸러미 ' + K().packC + '개를 실었다 — 개혁 편에 섰다. (교황의 신뢰 ' + K().trust.foe + ')');
    UI.toast('개혁 편 — 세 논문 꾸러미 ' + K().packC + '개를 서로 다른 ' + K().need + '곳에. 12월 10일 마그데부르크에 들르면 칙서가 타는 것을 본다', 'book', 6500);
  }
  function burnOpen() { var b = st(); return !!(b && b.side === 'reform' && !b.burn && cityNow() === K().city && inWin(today(), K().burnDay, K().burnTo)); }
  async function burn() {
    var b = st(); b.burn = today();
    await withPic('rf_burn', '엘스터 문 밖의 불', function () { return play([
      [null, '12월 10일 아침, 비텐베르크 엘스터 문 밖 공터. 학생들이 장작을 쌓아 놓았다. 교회법 책들이 먼저 불에 들어간다.'],
      ['melanchthon', '(제독 곁에서 떨리는 목소리로) 필리프 멜란히톤이오. 오늘 아침 내가 교회 문에 알림을 붙였소. 「복음의 진리를 사랑하는 학생들은 아홉 시에 엘스터 문 밖으로.」'],
      [null, '루터가 앞으로 나와 납 인장이 달린 종이 한 장을 불 속에 던진다. 교황의 칙서다. 그가 무어라 중얼거렸지만 불길 소리에 묻혔다. 학생들이 함성을 지르며 노래한다.'],
      ['luther', '(돌아서며 제독에게) 저들이 내 책을 태웠으니, 나도 저들의 책을 태웠소. …선장, 이제 돌아갈 다리는 없소.']
    ]); });
    var so = fame(K().fame.burn);
    log('비텐베르크 엘스터 문 밖에서 루터가 교황의 칙서를 불태우는 것을 보았다. (사교 명성 +' + so + ')');
  }
  function bullOpen() { var b = st(), c = cityNow(); return !!(b && !b.side && !b.rNo && (c === K().rome || c === K().cologne) && inWin(today(), K().cFrom, K().cTo)); }
  async function bull() {
    var b = st(), c = city(cityNow()), spread = KINDS.some(function (k) { return k !== 'bull' && nSpread(k) > 0; });
    await withPic('rf_bull', '교황 사절', function () { return play([
      [null, c.name + (c.id === K().rome ? ', 교황청의 회랑' : ' 대주교 궁') + '. 보랏빛 옷의 사절이 납 인장 달린 두루마리를 펼친다.'],
      ['aleander', '교황 사절 지롤라모 알레안드로요. 성하께서 칙서를 내리셨소. 「주여 일어나소서」 — 작센의 수도사가 퍼뜨린 마흔한 개의 오류를 꾸짖고, 그의 책을 불사르라는 것이오.'],
      spread ? ['aleander', '(눈을 가늘게 뜨며) …그대가 그 수도사의 종이를 배로 날랐다는 말도 들었소. 그러나 성하께서는 돌아오는 어린 양을 반기시오.'] : null,
      ['aleander', '사본 ' + K().bulls + '장을 실어 쾰른, 앤트워프, 브뤼셀, 비엔나, 아우크스부르크 가운데 ' + K().need + '곳의 성당 문에 붙이고, 그 아래에서 루터의 책을 태우는 것을 지켜보아 주시오. 한 곳마다 금화 ' + U.num(K().pay.bull) + '닢을 치르겠소.']
    ]); });
    var v = await UI.ask('편 고르기 — 알레안드로의 칙서를 나를까?', [
      { label: '칙서 사본을 싣는다 — 교황 편에 선다', value: 'yes', icon: 'seal' },
      { label: '불 지르는 일에 손대고 싶지 않다 — 거절한다', value: 'no' },
      { label: '다음에', value: 'later' }], me());
    if (v === 'later') return;
    if (v === 'no') { b.rNo = today(); await play([['aleander', '…그대의 선택이오. 다만 바다에도 교회의 눈은 있소.']]); log(c.name + '에서 교황 사절 알레안드로의 칙서를 나르자는 부탁을 거절했다.'); return; }
    b.side = 'rome'; b.c = today(); b.pk.bull += K().bulls;
    trust('de_luther', K().trust.foe); trust('it_pope', K().trust.bull);
    log(c.name + '에서 교황 사절 알레안드로의 칙서 사본 ' + K().bulls + '장을 실었다 — 교황 편에 섰다. (루터의 신뢰 ' + K().trust.foe + ')');
    UI.toast('교황 편 — 칙서 사본 ' + K().bulls + '장을 쾰른·앤트워프·브뤼셀·비엔나·아우크스부르크 가운데 ' + K().need + '곳에', 'seal', 6500);
  }

  // ================================================================ ④ 보름스 제국의회 · ⑤ 숲 속의 납치 (프랑크푸르트)
  function wormsOpen() { var b = st(); return !!(b && !b.worms && cityNow() === K().frank && inWin(today(), K().wormsFrom, K().wormsTo)); }
  async function worms() {
    var b = st();
    if (!b.side) {
      await play([[null, '프랑크푸르트 여관마다 사람이 넘친다. 라인 강을 따라 하루 길의 보름스에서 황제의 제국의회가 열리고, 파문당한 수도사가 황제의 안전 통행증을 들고 그리로 가는 길이라 한다. 길가마다 그를 보려는 사람들이다.']]);
      var v = await UI.ask('보름스로 가는 길 — 누구의 일행에 끼어 갈까?', [
        { label: '루터의 마차를 호위한다 — 개혁 편', value: 'reform', icon: 'book' },
        { label: '교황 사절 알레안드로의 손님으로 — 교황 편', value: 'rome', icon: 'seal' },
        { label: '구경꾼으로 간다 — 아무 편도 들지 않는다', value: 'watch' }], me());
      if (v === 'reform' || v === 'rome') { b.side = v; b.c = b.c || today(); trust(v === 'reform' ? 'it_pope' : 'de_luther', K().trust.foe); }
      b.worms = v;
    } else b.worms = b.side;
    if (today() <= K().speechDay) {
      if (today() < K().speechDay) await passTo(K().speechDay);
      await withPic('rf_worms', '보름스 — 여기 내가 서 있소', function () { return play([
        [null, '4월 18일 저녁, 보름스 주교관의 큰 방. 횃불 아래 제후들과 주교들이 늘어서 있고, 맨 위에 스물한 살의 황제가 앉아 있다. 탁자 위에 루터의 책 스무 권 남짓이 쌓여 있다.'],
        b.worms === 'rome' ? ['aleander', '(제독 곁에서 낮게) 보시오, 저 수도사의 꼴을. 오늘 밤이면 끝나오. 황제 폐하 앞에서 철회하든지, 이단으로 끝나든지.'] : b.worms === 'reform' ? ['spalatin', '(제독 곁에서 낮게) 선제후 전하의 비서 슈팔라틴이오. 마르틴이 어젯밤 잠을 못 잤소. 하루 말미를 얻어 오늘 대답하는 거요.'] : null,
        ['eck', '(황제의 대변인 자리에서) 마르틴 루터, 묻겠다. 이 책들이 네 것인가? 그리고 그 안의 글을 철회하겠는가? 뿔도 이빨도 없이 대답하라.'],
        ['luther', '성서의 증언이나 분명한 이성으로 제가 틀렸음이 드러나지 않는 한 — 교황도 공의회도 자주 틀렸고 서로 어긋났으니 그것만으로는 믿을 수 없습니다 — 저는 제가 인용한 성서에 매여 있고, 제 양심은 하느님의 말씀에 사로잡혀 있습니다.'],
        ['luther', '저는 아무것도 철회할 수 없고, 철회하지도 않겠습니다. 양심을 거슬러 행하는 것은 안전하지도 옳지도 않기 때문입니다. …여기 내가 서 있소. 달리 어찌할 수 없소. 하느님, 저를 도우소서. 아멘.'],
        [null, '방 안이 술렁인다. 에스파냐 병사들이 「불에 태워라!」 하고 외친다. 루터는 두 팔을 들어 올린다 — 시합에서 이긴 독일 기사들이 하는 몸짓이다.'],
        ['charles', '(차갑게) 한 수도사가 천 년의 그리스도교 세계에 맞선다면 틀린 것은 그 수도사일 것이다. 나는 약속한 안전 통행증을 지키겠다. 그러나 그 뒤로는 그를 이단으로 다스리겠다.']
      ]); });
      var so = fame(K().fame.worms); trust(b.worms === 'rome' ? 'de_emperor' : 'de_luther', b.worms === 'watch' ? 0 : K().trust.worms);
      log('보름스 제국의회에서 루터가 황제 카를 5세 앞에서 「여기 내가 서 있소」라 말하는 것을 보았다. (사교 명성 +' + so + ')');
    } else await play([[null, '보름스의 제국의회는 이미 그 말을 들었다 — 「여기 내가 서 있소. 달리 어찌할 수 없소.」 4월 26일, 루터가 비텐베르크로 돌아가는 마차에 오른다.']]);
    if (b.worms === 'watch') { UI.toast('보름스 — 「여기 내가 서 있소」', 'scroll', 4800); refresh(); return; }
    await kidnap();
    refresh();
  }
  async function kidnap() {
    var b = st(), reform = b.side === 'reform';
    if (reform) await play([['spalatin', '(제독을 구석으로 데려가) 선장, 이 말은 무덤까지 가져가시오. 선제후 전하께서 마르틴을 숨기려 하오. 돌아가는 길, 튀링겐 숲에서 「납치」할 거요. 마르틴 본인도 어디로 가는지 모르게. 알레안드로가 그의 뒤에 기병을 붙였다는 말이 있소. 숲길까지 함께 가 주시오.']]);
    else await play([['aleander', '(제독에게 금화 주머니를 밀며) 안전 통행증은 스무하루면 끝나오. 그 수도사는 작센으로 가는 길에 숲을 지나오. 길가에서 그를 「모셔 오시오」. 성하께서 기뻐하실 거요.']]);
    if (today() < K().kidnapDay) await passTo(K().kidnapDay);
    await withPic('rf_kidnap', '숲 속의 납치', function () { return play([
      [null, '5월 4일 해 질 녘, 알텐슈타인 성 아래 숲길. 루터가 탄 마차가 덜컹거리며 지나간다. 갑자기 숲에서 복면한 기사 다섯이 뛰쳐나와 석궁을 겨눈다.'],
      reform ? ['berlepsch', '(복면 속에서 제독에게만 들리게) 바르트부르크 성주 베를렙슈요. 연극은 우리가 하오. 선장은 뒤를 막아 주시오 — 저 언덕 너머에서 진짜 놈들이 오고 있소.']
        : [null, '제독 일행이 마차에 닿기도 전이다. 복면한 기사들이 루터를 마차에서 끌어내려 말에 태우고 숲 속으로 사라진다. 남은 기사들이 칼을 뽑아 제독 앞을 막는다.']
    ]); });
    var r = await fight(reform ? '알레안드로가 보낸 기병' : '선제후의 복면 기사', K().riders, { kind: 'garrison', leader: reform ? '기병대장' : '한스 폰 베를렙슈' });
    b.kid = reform ? (r === 'win' ? 'win' : 'lose') : (r === 'win' ? 'romeWin' : 'romeLose');
    var so = 0;
    if (reform) {
      if (r === 'win') { so = fame(K().fame.kidnap); trust('de_luther', K().trust.kidnap); }
      await play([
        [null, r === 'win' ? '추격해 온 기병들이 숲길에서 흩어졌다. 밤새 말을 달린 끝에, 자정 무렵 바르트부르크 성의 도개교가 내려온다.' : '기병들에게 밀려 숲 속에 흩어졌다. 그러나 그사이 복면 기사들은 이미 다른 길로 사라졌다. 기병들은 빈 숲길만 헤맸다.'],
        ['berlepsch', '이제부터 저분은 「융커 외르크」라는 기사요. 머리와 수염을 기르고, 칼을 차고, 사냥을 다니게 될 거요. 선장, 당신은 오늘 아무것도 보지 못했소.']]);
    } else {
      if (r === 'win') { so = fame(K().fame.kidnap * 0.4); S().player.gold += 1000; trust('it_pope', K().trust.bull); }
      await play([[null, r === 'win' ? '복면 기사들을 물리쳤지만 숲길엔 빈 마차뿐이다. 수도사는 이 땅에서 사라졌다.' : '복면 기사들에게 밀려 숲 밖으로 쫓겨났다. 수도사는 이 땅에서 사라졌다.'],
        ['aleander', r === 'win' ? '(빈 마차를 보며 이를 갈다가) …그대 탓은 아니오. 수고비는 치르겠소. 누가 그를 데려갔는지는 하느님과 작센 선제후만 알겠지.' : '…작센의 여우가 한발 빨랐소.']]);
    }
    log('5월 4일 튀링겐 숲에서 루터가 「납치」되어 사라졌다. ' + (reform ? (r === 'win' ? '뒤쫓던 기병을 막아 냈다.' : '기병에게 밀렸지만 루터는 무사히 숨었다.') : (r === 'win' ? '복면 기사들을 물리쳤지만 루터는 이미 없었다.' : '복면 기사들에게 밀려났다.')) + (so ? ' (사교 명성 +' + so + ')' : ''));
    UI.toast(reform ? '루터는 바르트부르크 성의 「융커 외르크」가 되었다' : '수도사는 숲에서 사라졌다', 'scroll', 5000);
  }

  // ================================================================ ⑥ 바르트부르크의 성서 (개혁 편)
  function bibleLinenOpen() { var b = st(); return !!(b && b.side === 'reform' && !b.bLinen && cityNow() === K().city && inWin(today(), K().bibleFrom, K().bibleTo)); }
  async function bibleLinen() {
    var b = st();
    await withPic('rf_wartburg', '바르트부르크의 성서', function () { return play([
      ['melanchthon', '선장, 비밀을 하나 말하리다. 마르틴은 살아 있소. 바르트부르크 성의 작은 방에서 신약 성서를 독일 말로 옮기고 있소. 에라스뮈스의 그리스어 성서 하나 들고 — 열한 주 만에 끝내겠다는구려.'],
      ['melanchthon', '그는 장터에 가서 아낙네와 아이들과 장사꾼이 어떻게 말하는지 들으라고 편지를 보내오. 「그들 입을 보고 옮겨야 한다」고. 내 그리스어를 그가 독일 말로 다듬고 있소.'],
      ['cranach', '봄이 오면 찍을 거요. 삼천 부. 목판화도 스물한 장 넣겠소. 그러려면 종이가 산더미처럼 필요하오 — 린네르 ' + K().linenB + '.']
    ]); });
    var v = await UI.ask('바르트부르크의 성서 — 린네르 ' + K().linenB + ' (지금 ' + q('linen') + ')', [
      { label: '린네르 ' + K().linenB + U.jx(String(K().linenB), '을/를') + ' 내준다 — 1522년 9월 21일 뒤 마그데부르크에서 「9월 성서」를 받는다', value: 'yes', icon: 'book', dis: q('linen') < K().linenB },
      { label: '다음에', value: 'later' }], me());
    if (v !== 'yes') { UI.toast('린네르 ' + K().linenB + U.jx(String(K().linenB), '을/를') + ' 싣고 1522년 9월 20일까지 마그데부르크에 오면 성서 인쇄를 돕는다', 'book', 5200); return; }
    take('linen', K().linenB); b.bLinen = today();
    log('마그데부르크에서 성서 인쇄에 쓸 린네르 ' + K().linenB + U.jx(String(K().linenB), '을/를') + ' 크라나흐에게 내주었다.');
    UI.toast('1522년 9월 21일부터 마그데부르크에서 「9월 성서」 꾸러미를 받는다', 'book', 5200);
  }
  function bibleGetOpen() { var b = st(); return !!(b && b.bLinen && !b.bGot && cityNow() === K().city && inWin(today(), K().bibleOut, K().packTo)); }
  async function bibleGet() {
    var b = st(); b.bGot = today(); b.pk.bible += K().packB;
    await withPic('rf_septbible', '9월 성서', function () { return play([
      [null, '크라나흐의 인쇄소 앞에 수레가 줄지어 서 있다. 『신약 성서 — 독일어』. 옮긴이 이름도 없이 나온 책이다. 그래도 모두가 누구의 말인지 안다.'],
      ['luther', '(수염이 덥수룩한 채 제독의 어깨를 치며) 선장! 바르트부르크에서 돌아왔소. 성에서는 악마가 밤마다 호두를 천장에 던지며 놀려 대길래 잉크병을 던져 줬지. …농담이오. 반쯤은.'],
      ['luther', '당신 린네르로 뜬 종이요. 첫 권을 가져가시오. 그리고 이 꾸러미 ' + K().packB + '개를 북쪽 항구들로 — 성서를 라틴어 감옥에서 꺼냈으니 이제 배에 태워 보냅시다.']
    ]); });
    var got = R.addItem ? R.addItem('rf_septbible') : false;
    log('마그데부르크에서 「9월 성서」 꾸러미 ' + K().packB + '개를 실었다' + (got !== false ? ' — 첫 권 「9월 성서」를 받았다.' : '.'));
    UI.toast('9월 성서 꾸러미 ' + K().packB + '개' + (got !== false ? ' · 기념품 「9월 성서」' : ' · 소지품이 가득 차 첫 권은 받지 못했다') + ' — 서로 다른 ' + K().need + '곳에', 'book', 6000);
  }

  // ================================================================ ⑥' 뉘른베르크의 고백 (교황 편)
  function adrianOpen() { var b = st(); return !!(b && b.side === 'rome' && !b.adrian && cityNow() === K().nurn && inWin(today(), K().nurnFrom, K().nurnTo)); }
  async function adrian() {
    var b = st();
    if (today() < K().adrianDay) await passTo(K().adrianDay);
    await withPic('rf_nuremberg', '뉘른베르크의 고백', function () { return play([
      [null, '뉘른베르크 제국의회. 레오 10세가 죽고 새 교황이 된 이는 네덜란드 출신의 늙은 학자 하드리아노 6세다. 그의 사절 키에레가티가 제국 제후들 앞에 선다.'],
      ['chieregati', '(제독에게 먼저 편지를 보여 주며, 떨리는 목소리로) 선장, 알레안드로 경이 당신을 믿을 만한 이라 했소. 성하의 편지를 먼저 읽어 보시오. 나는 이걸 저 제후들 앞에서 읽어야 하오.'],
      [null, '「우리는 이 거룩한 자리에서 여러 해 동안 혐오스러운 일들이 있었음을 안다. 이 병은 머리에서 발끝까지, 교황에게서 성직자들에게로 내려갔다. 우리 모두가 길을 잃었다…」'],
      ['chieregati', '로마의 추기경들은 이 대목을 빼라고 하오. 교황이 잘못을 인정하면 루터파가 그것을 칼처럼 휘두를 거라고. 선장, 당신이라면 어찌하겠소?']
    ]); });
    var v = await UI.ask('하드리아노 6세의 편지 — 그대로 읽을까?', [
      { label: '그대로 읽으라고 권한다 — 고치려면 먼저 인정해야 한다', value: 'honest', icon: 'scroll' },
      { label: '부끄러운 대목은 빼자고 권한다', value: 'soft', icon: 'seal' }], me());
    b.adrian = v;
    if (v === 'honest') {
      var so = fame(K().fame.adrian); trust('it_pope', K().trust.adrian); S().player.gold += K().adrianGold;
      var got = R.addItem ? R.addItem('rf_adrian') : false;
      await play([[null, '1월 3일, 키에레가티가 편지를 끝까지 읽는다. 방 안이 조용해진다. 교회의 꼭대기가 처음으로 「우리가 잘못했다」고 말했다.'],
        ['chieregati', '…제후들은 그래도 루터를 넘기지 않겠다 하오. 그러나 오늘 무언가가 시작되었소. 언젠가 교회가 스스로를 고칠 날이 온다면, 오늘이 그 첫날이오. 이 사본을 가져가시오.']]);
      log('뉘른베르크 제국의회에서 교황 하드리아노 6세의 고백을 끝까지 읽으라고 권했다. (사교 명성 +' + so + ' · 금화 +' + U.num(K().adrianGold) + ')');
      UI.toast(got !== false ? '뉘른베르크의 고백 — 기념품 「하드리아노 6세의 고백문」' : '뉘른베르크의 고백 — 소지품이 가득 찼다', 'seal', 6000);
    } else {
      S().player.gold += Math.round(K().adrianGold / 2);
      await play([[null, '키에레가티는 그 대목을 읽었다. 성하의 뜻이었으니까. 그러나 제독이 고개를 저었다는 것을 로마의 추기경들은 기억했다. 수고비가 절반만 왔다.']]);
      log('뉘른베르크에서 교황의 고백을 빼자고 권했지만 키에레가티는 그대로 읽었다.');
    }
    refresh();
  }

  // ================================================================ ⑦ 농민 전쟁
  var PEAS = [51, 52, 50];
  function peasOpen() { var b = st(); return !!(b && !b.peas && PEAS.indexOf(cityNow()) >= 0 && inWin(today(), K().peasFrom, K().peasTo)); }
  async function peasants() {
    var b = st(), s = S(), c = city(cityNow()), gp = Math.round((G.GOOD.guns ? G.GOOD.guns.p : 400) * K().gunMul);
    await withPic('rf_peasants', '농민 전쟁', function () { return play([
      [null, c.name + ' 성문 밖. 불탄 마을에서 쫓겨 온 농민 가족들이 해자 둑에 늘어앉아 있다. 「열두 조항」 — 농노를 풀어 달라, 숲과 물을 함께 쓰게 해 달라, 십일조를 줄여 달라. 그들은 루터의 「그리스도인의 자유」를 읽었다고 한다.'],
      ['marta', '(빈 바구니를 안고) 선장님, 우리 남편은 「하느님 앞에 모두가 자유롭다」는 말을 믿고 낫을 들었어요. 그런데 비텐베르크의 박사님은 이제 제후들더러 「미친개를 때려잡듯」 우리를 치라고 했대요. …아이들이 사흘째 굶었어요.'],
      ['truchsess', '(검은 갑옷의 기사가 말을 몰고 다가와) 슈바벤 동맹군 사령관 트루흐제스다. 선장, 총을 싣고 있으면 넘기시오. 값은 곱절로 치르지. 저 폭도들을 쓸어버려야 이 땅이 조용해지오.'],
      b.side === 'reform' ? ['luther', '(뒤늦게 온 편지 속에서) 선장, 나는 칼로 복음을 세울 수 없다고 했소. 농민의 칼도, 제후의 칼도. …그런데 내 글이 피를 불렀구려. 하느님, 저를 용서하소서.'] : null
    ]); });
    var v = await UI.ask('농민 전쟁 — ' + c.name + ' 성문 밖', [
      { label: '피난민들에게 밀 ' + K().wheat + U.jx(String(K().wheat), '을/를') + ' 나눈다 (지금 ' + q('wheat') + ')', value: 'bread', icon: 'heart', dis: q('wheat') < K().wheat },
      { label: '슈바벤 동맹에 총 ' + K().guns + U.jx(String(K().guns), '을/를') + ' 판다 — 하나에 금화 ' + U.num(gp) + ' (지금 ' + q('guns') + ')', value: 'guns', icon: 'coin', dis: q('guns') < K().guns },
      { label: '아무것도 하지 않고 지나친다', value: 'pass' }], me());
    b.peas = v;
    if (v === 'bread') {
      take('wheat', K().wheat); var so = fame(K().fame.peasants);
      await play([['marta', '(빵 굽는 냄새 속에서) 고마워요, 선장님. 남편은 프랑켄하우젠으로 갔어요. 돌아오지 못할 거예요. 그래도 아이들은 살아요.']]);
      log(c.name + ' 성문 밖의 농민 피난민들에게 밀 ' + K().wheat + U.jx(String(K().wheat), '을/를') + ' 나누었다. (사교 명성 +' + so + ')');
      UI.toast('피난민들에게 밀을 나누었다 — 사교 명성 +' + so, 'heart', 4800);
    } else if (v === 'guns') {
      take('guns', K().guns); var g = gp * K().guns; s.player.gold += g; trust('de_emperor', 5);
      await play([['truchsess', '좋은 총이군. 이것으로 일은 빨리 끝나겠지.'], [null, '마르타는 아무 말 없이 아이들을 데리고 둑 너머로 사라졌다.']]);
      log(c.name + '에서 슈바벤 동맹군에 총 ' + K().guns + U.jx(String(K().guns), '을/를') + ' 팔았다. (금화 +' + U.num(g) + ')');
      UI.toast('총 ' + K().guns + ' — 금화 +' + U.num(g), 'coin', 4800);
    } else {
      await play([[null, '제독은 배로 돌아갔다. 그날 밤에도 성문 밖에서는 아이 우는 소리가 들렸다.']]);
    }
    refresh();
  }

  // ================================================================ 소식 · 개신교로 바뀌는 날
  RF.daily = function () {
    var s = S(), out = []; if (!s || !s.date) return out;
    var t = today(); if (t < FIRST || t > LAST + 31) return out;
    var b = st(), told = b.told, now = dayNo();
    function fresh(d) { return now - U.dayIndex(numDate(d)) <= 30; }
    function news(key, ok, icon, text) { if (told[key] || t < NEWS_AT[key]) return; told[key] = 1; if (ok && fresh(NEWS_AT[key])) out.push({ icon: icon, history: true, text: text }); }
    var pre = s.reform || {};
    news('theses', !pre.solved && !b.aSeen, 'scroll', '【비텐베르크의 문】 10월 31일, 비텐베르크 대학의 신학 박사 마르틴 루터가 면죄부에 관한 95개조 논제를 성채 교회 문에 내걸고 마그데부르크 대주교에게 편지를 보냈다. 「돈궤에 동전이 짤랑 울리는 순간 영혼이 뛰어오른다고 가르치는 자들은 사람의 말을 전하는 것이다.」');
    news('spread', true, 'book', '【네 주 만에 온 독일에】 라틴어로 쓴 루터의 95개조가 누군가의 손에 독일어로 옮겨져 라이프치히·뉘른베르크·바젤에서 찍혀 팔린다. 인쇄기가 설교단보다 빠르다.' + (nSpread('theses') ? ' 제독이 푼 꾸러미도 그 가운데 있다.' : ''));
    news('heidelberg', true, 'church', '【하이델베르크 논쟁】 아우구스티노회 모임에서 루터가 「십자가의 신학」을 말했다. 듣던 젊은 도미니코회 수사 마르틴 부처가 그의 편이 되었다.');
    news('augsburg', !b.augs, 'scroll', '【아우크스부르크의 밤】 교황 사절 카예탄 추기경 앞에서 사흘 동안 철회를 거부한 루터가, 10월 20일 밤 성벽의 작은 문으로 빠져나가 비텐베르크로 돌아갔다.');
    news('leipzig', true, 'church', '【라이프치히 논쟁】 요한 에크와 루터가 플라이센부르크 성에서 열여드레를 다퉜다. 에크의 물음에 루터가 마침내 말했다. 「공의회도 틀릴 수 있다. 얀 후스의 말 가운데에도 그리스도교적인 것이 많다.」');
    news('bullOut', true, 'seal', '【주여 일어나소서】 교황 레오 10세가 칙서를 내렸다. 루터의 글 마흔한 곳을 꾸짖고, 예순 날 안에 철회하지 않으면 파문한다고. 「멧돼지가 주님의 포도밭을 짓밟나이다.」');
    news('burn', !b.burn, 'scroll', '【엘스터 문 밖의 불】 12월 10일, 비텐베르크의 학생들이 엘스터 문 밖에 장작을 쌓았다. 루터가 교회법 책들과 함께 교황의 칙서를 불 속에 던졌다.');
    news('worms', !b.worms || b.worms === 'none', 'crown', '【보름스 제국의회】 황제 카를 5세 앞에 선 루터가 철회를 거부했다. 「여기 내가 서 있소. 달리 어찌할 수 없소. 하느님, 저를 도우소서.」');
    news('vanish', !b.kid, 'scroll', '【루터가 사라졌다】 보름스에서 돌아가던 루터의 마차를 튀링겐 숲에서 복면한 기사들이 덮쳤다. 그가 죽었다는 말, 잡혀갔다는 말이 돈다. 화가 뒤러는 일기에 적었다. 「오 하느님, 루터가 죽었다면 이제 누가 우리에게 복음을 그토록 분명히 풀어 주겠는가.」');
    news('edict', true, 'seal', '【보름스 칙령】 황제가 루터를 제국의 법 밖에 두었다. 누구든 그를 숨기거나 먹이면 안 되고, 그의 책은 읽어도 팔아도 지녀도 안 된다. 저지대·쾰른·로마·비엔나 — 그리고 잉글랜드의 항구에서 짐을 뒤진다.' + (contraband() ? ' (짐칸의 인쇄물 꾸러미를 조심하자)' : ''));
    news('return', true, 'church', '【융커 외르크의 귀환】 바르트부르크에 숨어 있던 루터가 기사 차림으로 비텐베르크에 돌아왔다. 성상을 부수고 미사를 뒤엎던 이들에게 여드레 동안 설교했다. 「말씀이 하게 하라. 주먹이 아니라.」');
    news('september', !b.bGot, 'book', '【9월 성서】 루터가 바르트부르크에서 열한 주 만에 옮긴 독일어 신약 성서가 비텐베르크에서 나왔다. 삼천 부가 석 달 만에 다 팔렸다.');
    news('adrian', !b.adrian, 'seal', '【뉘른베르크의 고백】 교황 하드리아노 6세의 사절이 뉘른베르크 제국의회에서 교황의 편지를 읽었다. 「이 병은 머리에서 발끝까지 내려갔다. 우리 모두가 길을 잃었다.」');
    news('brussels', true, 'scroll', '【브뤼셀의 불】 루터의 글을 따른 안트베르펜의 아우구스티노회 젊은 수사 둘이 브뤼셀 광장에서 화형당했다. 개혁을 위해 죽은 첫 사람들이다. 루터는 그들을 위해 노래를 지었다.');
    news('frankenhausen', true, 'scroll', '【프랑켄하우젠】 토마스 뮌처가 이끄는 튀링겐 농민군이 제후들의 군대에 무너졌다. 하루에 육천 명이 죽었다. 농민 전쟁은 십만의 목숨을 앗아 갔다.' + (b.peas === 'bread' ? ' 제독이 밀을 나눈 피난민들 가운데 몇은 살아남았다.' : ''));
    news('wed', !pre.met, 'heart', '【루터의 혼례】 마르틴 루터가 수녀원을 빠져나온 옛 수녀 카타리나 폰 보라와 혼인했다. 비텐베르크 사람들은 수도사와 수녀의 혼례에 놀랐고, 루터는 「이 혼례로 천사들은 웃고 악마들은 울 것」이라 했다.');
    news('speyer', true, 'scroll', '【슈파이어의 항의】 슈파이어 제국의회에서 루터 편 제후들과 도시들이 다수의 결정에 「항의」했다. 이때부터 그들은 「프로테스탄트」 — 항의하는 사람들이라 불린다.');
    news('confession', true, 'book', '【아우크스부르크 신앙 고백】 멜란히톤이 쓴 루터파의 신앙 고백이 황제 앞에서 독일 말로 낭독되었다. 창문 밖 뜰까지 들렸다고 한다.');
    news('fullbible', true, 'book', '【루터 성서】 구약까지 다 옮긴 루터의 독일어 성서가 나왔다. 독일 사람들은 이 책으로 같은 글말을 쓰게 될 것이다.');
    news('death', true, 'church', '【루터의 죽음】 마르틴 루터가 고향 아이슬레벤에서 예순둘로 세상을 떠났다. 마지막 쪽지에 이렇게 적혀 있었다. 「우리는 거지다. 이것이 참이다.」');
    // 개신교로 바뀌는 날
    faithKeys(function (cid, e, i) {
      var key = 'f' + cid + '_' + i, d = faithDay(cid, e, i);
      if (told[key] || t < d) return; told[key] = 1;
      if (!e[2] || !fresh(d)) return;
      var c = city(cid), mine = b.spread[cid] && KINDS.some(function (k) { return k !== 'bull' && b.spread[cid][k]; });
      out.push({ icon: 'church', history: true, text: '【' + c.name + ' — ' + G.REFORM2_FAITH_NAME[e[1]] + '】 ' + e[2] + '.' + (mine && e[1] === 'L' ? ' 제독이 부두에 풀어 놓은 꾸러미가 그 시작이었다고 인쇄소 사람들은 말한다.' : '') });
    });
    return out;
  };

  // ================================================================ 도시에 들어설 때 · 수첩
  function anyOpen() { return searchOpen() || thesesOpen() || augsOpen() || tractsOpen() || burnOpen() || bullOpen() || wormsOpen() || bibleLinenOpen() || bibleGetOpen() || adrianOpen() || peasOpen() || dropKinds().length > 0; }
  RF.pending = function () {
    var s = S(); if (!s || cityNow() == null) return false;
    var t = today(); if (t < K().aFrom || t > K().packTo) return false;
    if (!s.ref2 && !(thesesOpenRaw() || augsRaw() || cRaw() || wormsRaw() || peasRaw())) return false;   // 아직 이야기에 들지 않은 저장은 만들지 않는다
    return anyOpen();
  };
  function thesesOpenRaw() { return cityNow() === K().city && inWin(today(), K().aFrom, K().aTo); }
  function augsRaw() { return cityNow() === K().augs && inWin(today(), K().augsFrom, K().augsTo) && friend(); }
  function cRaw() { var c = cityNow(); return (c === K().city || c === K().rome || c === K().cologne) && inWin(today(), K().cFrom, K().cTo); }
  function wormsRaw() { return cityNow() === K().frank && inWin(today(), K().wormsFrom, K().wormsTo); }
  function peasRaw() { return PEAS.indexOf(cityNow()) >= 0 && inWin(today(), K().peasFrom, K().peasTo); }
  RF.check = async function () {
    if (RF._busy) return false; RF._busy = true;
    try {
      if (searchOpen()) await search();
      if (thesesOpen()) await theses();
      if (augsOpen()) await augsburg();
      if (tractsOpen()) await tracts();
      if (burnOpen()) await burn();
      if (bullOpen()) await bull();
      if (wormsOpen()) await worms();
      if (bibleLinenOpen()) await bibleLinen();
      if (bibleGetOpen()) await bibleGet();
      if (adrianOpen()) await adrian();
      if (peasOpen()) await peasants();
      var ks = dropKinds();
      for (var i = 0; i < ks.length; i++) {
        if (!canDrop(ks[i], cityNow())) continue;
        var v = await UI.ask(city(cityNow()).name + ' — ' + KNAME[ks[i]] + U.jx(KNAME[ks[i]], '을/를') + ' 풀까? (남은 ' + st().pk[ks[i]] + ' · ' + nSpread(ks[i]) + '/' + K().need + (ks[i] !== 'bull' && enforcing(cityNow()) ? ' · 칙령의 도시 — 값 ×' + K().smuggle : '') + ')', [
          { label: '푼다', value: 'yes', icon: ks[i] === 'bull' ? 'seal' : 'book' }, { label: '다음에', value: 'no' }], me());
        if (v === 'yes') await drop(ks[i]);
      }
    } catch (e) { console.error(e); }
    RF._busy = false;
    return true;
  };
  RF.html = function () {
    var s = S(), b = s && s.ref2; if (!b || today() > K().packTo) return '';
    var li = [], t = today(), k = K();
    KINDS.forEach(function (x) { if (b.pk[x] > 0) li.push(KNAME[x] + ' ' + b.pk[x] + '개 — 서로 다른 곳 ' + nSpread(x) + '/' + k.need + (x === 'bull' ? ' (쾰른·앤트워프·브뤼셀·비엔나·아우크스부르크)' : ' (인쇄소·한자 항구·북쪽 왕국 · 칙령의 도시는 검문)')); });
    if (!b.a && b.aSeen && t <= k.aTo) li.push('린네르 ' + k.linenA + U.jx(String(k.linenA), '을/를') + ' 싣고 마그데부르크로 — 95개조 꾸러미 (~1518.10.6)');
    if (b.side === 'reform' && !b.burn && t <= k.burnTo && t >= k.cFrom) li.push('1520년 12월 10~31일 마그데부르크 — 엘스터 문 밖의 불');
    if (!b.worms && t >= k.cFrom && t <= k.wormsTo) li.push('1521년 4월 2일~5월 3일 프랑크푸르트 — 보름스 제국의회');
    if (b.side === 'reform' && !b.bLinen && t <= k.bibleTo && t >= k.bibleFrom - 10000) li.push('1521년 12월~1522년 9월 20일 마그데부르크에 린네르 ' + k.linenB + ' — 바르트부르크의 성서');
    if (b.bLinen && !b.bGot) li.push('1522년 9월 21일부터 마그데부르크 — 「9월 성서」 꾸러미');
    if (b.side === 'rome' && !b.adrian && t <= k.nurnTo) li.push('1522년 11월 17일~1523년 2월 9일 뉘른베르크 — 교황 사절 키에레가티');
    if (!li.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">루터의 종교 개혁 — 여기 내가 서 있소' + (b.side ? ' (' + (b.side === 'reform' ? '개혁 편' : '교황 편') + ')' : '') + '</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._reform2Html) { G.Court._reform2Html = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + RF.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._reform2) return;
    W._reform2 = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(RF.daily()); } catch (e) { console.error(e); } return out; };
  })();
  RF._t = { theses: theses, augsburg: augsburg, tracts: tracts, burn: burn, bull: bull, worms: worms, kidnap: kidnap, bibleLinen: bibleLinen, bibleGet: bibleGet,
    adrian: adrian, peasants: peasants, search: search, drop: drop };
})(window.G = window.G || {});
