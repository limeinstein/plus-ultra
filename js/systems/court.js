/* 궁정 — 국왕의 부름, 왕명(작은 임무), 작위 (자료: js/data/court.js, 조정값: G.BALANCE.court)
   ■ 흐름
     · 통합 명성이 다음 작위의 기준(rankFame)에 도달하면 제 나라 국왕이 제독을 부른다. 수도에서는 전령이 찾아온다.
     · 왕궁에서 알현하면 국왕이 납품·헌납과 탐험·전투·외교 왕명을 내놓는다. 하나를 골라 해내고 돌아와 아뢰면 작위가 한 칸 오른다.
       제 나라: 피달구/이달고 → 영주 → 남작 → 자작 → 백작 → 후작 → 공작 → 대공 (각 승급 사이 준비 기간 필요)
     · 다른 나라 군주를 알현해도 같은 일이 벌어진다 — 그 나라의 명예 작위(제국 기사 → 제국 남작 → 제국 백작 …)를 받는다.
     · 왕명은 한 번에 하나만 맡는다. 기한(years)을 넘기거나 내려놓으면 신뢰·명성이 깎이고 again일 뒤에 다시 부른다.
   ■ 왕명: 지리상의 발견·보물 발견·동물원 건설 / 교역품 납품·비용 지불 / 적국 선박 나포·왕녀 구출·해적 토벌 / 외교 문서·외교 특사
   ■ 작위가 있으면 유럽·이슬람 도시의 사람들이 공손해진다 (C.hail — 건물에 들어설 때의 인사, 위병·집사).
     대를 이을 때 자국의 직급만 물려받는다. 서양과 오스만은 장남 여부에 따라 달라지고, 조선의 관직은 맨 아래에서 시작한다.
   ■ 2026-10-16 왕명은 모든 종류 가운데 무작위로 셋(choices)이 나오고, 그 가운데 하나를 맡는다. 새 왕명 「박물관 건립」 — 발견 유물이나 명작(화실·조각실)을 셋 바친다.
     동물원·박물관 왕명을 마치면 그 군주의 도시에 왕립 동물원·왕립 박물관이 서고, 거기 들어가면 제독이 바친 동물·유물·명작을 볼 수 있다 (js/city/museum.js).
   ■ 2026-10-21 왕실 정원: 식물(생물 발견물 가운데 나무·꽃·풀 — isPlant)과 식물 유물(씨앗·묘목·분재 — plantItem)은 박물관·미술관·동물원이 아니라
     군주의 왕궁 안 「왕실 정원」에 바친다 (js/city/garden.js). 왕명 「왕실 정원 가꾸기」 — 정원에서 정원사에게 식물 gardenN종을 넘기면 그 자리에서 서임.
     왕명이 없을 때도 정원에서 바칠 수 있다(한 종마다 사교 명성·신뢰). 옛 저장의 동물원·박물관에 들어가 있던 식물은 그 나라의 정원으로 옮긴다.
   ■ 저장: s.court = {titles:{나라:칸}, task, offers, called, herald, seen, wait, zoo, zooUsed, zooAt:{나라:{city, y, ids}}, museum:{나라:{city, y, items}}, gallery:{나라:{city, y, items}},
     garden:{나라:{city, sp, y, ids:[발견 id], items:[유물 기록], open}}, gardenUsed:{발견 id:1}, gardenDone:{나라:해}, done} — 없으면 빈 것으로 본다(옛 저장 그대로 열림) */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var CT = {};
  G.Court = CT;
  function S() { return G.Game.state; }
  function B() { return G.BALANCE.court; }
  function CB() { return G.BALANCE.commerce.court; }
  function stepValue(a, n) { return a[Math.min(n, a.length - 1)]; }
  function SP() { return G.Sponsor; }
  function taskLabel(realm) { return realm && realm.civic ? '시의회 의뢰' : '왕명'; }
  function st() {
    var s = S(); if (!s.court) s.court = {};
    var c = s.court;
    ['titles', 'offers', 'called', 'herald', 'seen', 'wait', 'zoo', 'zooUsed', 'zooAt', 'museum', 'gallery', 'garden', 'gardenUsed', 'gardenDone', 'promotions'].forEach(function (k) { if (!c[k]) c[k] = {}; });
    if (!c.gmig) gardenMigrate(c);
    fixTitles(c);
    if (!c.pacingVersion) {
      Object.keys(c.titles).forEach(function (k) { if (c.titles[k] > 0 && !c.promotions[k]) c.promotions[k] = { day: s.day, rank: c.titles[k] }; });
    }
    if (!c.pacingVersion || c.pacingVersion < 2) {
      // 이전 명성 단계에서 이미 본 전갈이 새 단계의 부름을 막지 않게 한다.
      c.called = {}; c.herald = {}; c.seen = {};
    } else if (c.pacingVersion === 2) {
      // 기준이 달라진 7단계부터는 새 명성에 도달했을 때 다시 알린다.
      [c.called, c.herald, c.seen].forEach(function (notices) {
        Object.keys(notices).forEach(function (id) { if (notices[id] >= 7) delete notices[id]; });
      });
    }
    if (!c.pacingVersion || c.pacingVersion < 3) c.pacingVersion = 3;
    Object.keys(c.titles).forEach(function (k) {
      var rank = c.titles[k], p = c.promotions[k];
      if (rank > 0 && (!p || p.rank !== rank)) { c.promotions[k] = { day: s.day, rank: rank }; c.lastAward = s.day; }
    });
    return c;
  }
  /** 사다리보다 높은 칸은 맨 위 칸으로 — 왕녀와 혼인해 특진한 뒤 그 전에 받은 왕명을 아뢰면 칸이 사다리를 넘어
      작위가 수첩에서 사라지던 옛 저장을 바로잡는다 (2026-10-23) */
  function fixTitles(c) {
    if (!G.COURT || !G.COURT.realms) return;
    Object.keys(c.titles).forEach(function (k) {
      var r = G.COURT.realms[k], n = c.titles[k]; if (!r || !n) return;
      var top = CT.ladder(r).length;
      if (n > top) c.titles[k] = top;
    });
  }
  CT.state = st;
  function today() { return U.dateNum(S().date); }
  function female() { return G.R.heroFemale(); }   // 뒤를 이은 딸도 여성형 작위 (R.heroSex — 2026-11-23)
  function lin(a, x) { return Math.min(a[2] == null ? 1e9 : a[2], Math.floor(a[0] + a[1] * x)); }

  // ================================================================ 나라·작위
  CT.realmOf = function (sp) {
    if (G.CourtHistory && G.CourtHistory.civilOffice(sp)) return null;
    var realm = sp && G.COURT.realms[G.COURT.bySponsor[sp.id]];
    // 후금의 접견과 막부의 공석 안내는 유지하되, 왕명과 외교 사절은 받지 않는다.
    if (realm && sp.honorFrom && today() < sp.honorFrom) return null;
    if (realm && sp.id === 'jp_shogun' && /^쇼군 공석/.test(SP().holder(sp))) return null;
    return realm && (!realm.civic || CT.isHome(realm)) ? realm : null;
  };
  /** 작위를 선포하는 군주별 전속 신하. 얼굴과 무릎상은 반드시 같은 생성 그림을 쓴다. */
  CT.courtier = function (sp) {
    var row = sp && G.COURT.courtiers && G.COURT.courtiers[sp.id];
    if (!row) return null;
    var c = G.CITY_DATA[sp.city], style = G.Img.folkStyle(c), key = 'portraits/courtiers/' + sp.id;
    var portrait = G.Art.withImg(G.Art.npcSpec('courtier:' + sp.id, 'official', style, 'm'), [key]);
    return { name: row.name, title: sp.title + '의 신하', portrait: portrait, portraitChain: [key], half: [key + '_half'], lang: SP().langLv(sp), li: SP().langLi(sp) };
  };
  /** 제 나라의 궁정이나 시의회인가: 포르투갈·에스파냐(realm.nation) · 그 밖의 만든 제독(realm.home — 이야기 모드의 주인공은 빼고, G.R.myNation) */
  CT.isHome = function (realm) {
    var n = S().player.nation; if (!realm) return false;
    return (!!realm.nation && realm.nation === n) || (!!realm.home && realm.home === n && !!(G.R.myNation && G.R.myNation()));
  };
  /** 이 후원자가 제 나라의 군주인가 (js/systems/sponsor.js — 제 나라 후원자는 처음부터 조금 더 믿어 준다) */
  CT.homeRuler = function (sp) { var r = CT.realmOf(sp); return !!r && !r.civic && CT.isHome(r); };
  CT.ladder = function (realm) { return CT.isHome(realm) ? realm.ranks : realm.honor; };
  /** 이 나라에서 받은 작위의 칸 (0 = 없음) */
  CT.rank = function (realm) { return st().titles[realm.id] || 0; };
  CT.inherit = function (eldestSon) {
    var c = st(), drop = G.BALANCE.succession.eldestRankDrop;
    Object.keys(c.titles).forEach(function (id) {
      var realm = G.COURT.realms[id], rank = c.titles[id];
      if (!realm || !rank) return;
      if (!CT.isHome(realm)) {
        delete c.titles[id];
        delete c.promotions[id];
        return;
      }
      c.titles[id] = eldestSon && id !== 'KR' ? Math.max(1, rank - drop) : 1;
      c.promotions[id].rank = c.titles[id];
    });
    // 선대에게 온 부름은 거둔다. 맡아 둔 왕명과 지어 둔 시설은 남는다.
    c.called = {}; c.herald = {}; c.seen = {}; c.offers = {};
  };
  // 왕명과 시의회 의뢰 뒤 다음 단계와 그 나라에서 오를 수 있는 마지막 자리를 함께 보여 준다.
  function stepText(realm, n) {
    var ladder = CT.ladder(realm);
    return G.T('{next} ({step}/{total}단계 · 최고 {top})', {
      next: G.N(ladder[n][0]), step: n + 1, total: ladder.length, top: G.N(ladder[ladder.length - 1][0])
    });
  }
  function titleObj(realm, n) {
    var t = CT.ladder(realm)[n - 1]; if (!t) return null;
    var ko = t[0], call = ko.split(' ').pop();
    return { realm: realm, n: n, ko: ko, native: female() ? t[2] : t[1], w: t[3], adr: t[4], call: call === '귀족' ? '' : call, home: CT.isHome(realm) };
  }
  CT.title = function (realm, n) { return titleObj(realm, n == null ? CT.rank(realm) : n); };
  /** 가진 작위 모두 — 높은 것부터 (같으면 제 나라 것이 앞) */
  CT.titles = function () {
    var c = st(), out = [];
    Object.keys(c.titles).forEach(function (k) { var r = G.COURT.realms[k], t = r && titleObj(r, c.titles[k]); if (t) out.push(t); });
    return out.sort(function (a, b) { return b.w - a.w || (b.home ? 1 : 0) - (a.home ? 1 : 0); });
  };
  CT.best = function () { return CT.titles()[0] || null; };
  /** '포르투갈 백작' · '신성로마제국 제국 백작' */
  CT.fullName = function (t, withNative) {
    var nm = t.ko.indexOf(t.realm.name) >= 0 ? t.ko : t.realm.name + ' ' + t.ko;
    return nm + (withNative && t.native ? ' (' + t.native + ')' : '');
  };
  /** 현재 작위가 rank일 때 다음 왕명에 필요한 통합 명성 */
  CT.fameNeed = function (rank) { return B().rankFame[rank]; };
  CT.level = function () {
    var fame = S().player.fame || 0, needs = B().rankFame;
    var rank = needs.findIndex(function (need) { return fame < need; });
    return rank < 0 ? needs.length : rank;
  };
  CT.waitDays = function (realm) {
    var c = st(), day = S().day, p = c.promotions[realm.id], until = c.wait[realm.id] || 0;
    if (p) until = Math.max(until, p.day + stepValue(CB().intervals, Math.max(0, p.rank - 1)));
    if (c.lastAward != null) until = Math.max(until, c.lastAward + CB().globalInterval);
    return Math.max(0, Math.ceil(until - day));
  };
  CT.tributeCost = function (realm, rank) { return Math.round(stepValue(CB().tribute, rank) * (CT.isHome(realm) ? 1 : CB().honorK)); };
  CT.taskYears = function (realm) { return stepValue(CB().taskYears, CT.rank(realm)); };
  /** 이 군주가 지금 왕명을 내릴 수 있는가 (알현하면 일이 벌어진다) */
  CT.pending = function (sp) {
    var realm = CT.realmOf(sp); if (!realm || !SP().present(sp)) return false;
    var rank = CT.rank(realm);
    if (rank >= CT.ladder(realm).length) return false;
    if (CT.waitDays(realm) > 0) return false;
    return CT.level() > rank;
  };
  function homeSponsor() {
    var p = S().player, out = null;
    Object.keys(G.COURT.realms).forEach(function (k) {
      var r = G.COURT.realms[k]; if (!CT.isHome(r) || out) return;
      r.sponsors.forEach(function (id) { var sp = G.SPONSOR[id]; if (!out && sp && SP().present(sp) && sp.city === p.home) out = sp; });
      r.sponsors.forEach(function (id) { var sp = G.SPONSOR[id]; if (!out && sp && SP().present(sp)) out = sp; });
    });
    return out;
  }
  CT.homeSponsor = homeSponsor;

  // ================================================================ 공손한 말씨
  function polite(c) { return !!c && (c.rel === 'C' || c.rel === 'O' || c.rel === 'I'); }
  /** 이 도시 사람들이 제독을 부르는 말 ('백작 각하'). 작위가 없거나 유럽·이슬람 도시가 아니면 '' */
  CT.address = function (c) {
    if (!S() || !polite(c)) return '';
    var ts = CT.titles(); if (!ts.length) return '';
    var own = R.cityOwner(c);
    return adr(ts.filter(function (x) { return x.realm.lands.indexOf(own) >= 0; })[0] || ts[0]);
  };
  function adr(t) {
    if (t.adr === '경') return S().player.name.split(' ')[0] + ' 경';
    return (t.call ? t.call + ' ' : '') + R.heroCall(t.adr);   // 여성 제독: 나리 → 아씨 (각하는 그대로)
  }
  var HAIL = {
    inn: ['{a}께서 저희 여관에 드시다니 영광입니다. 가장 좋은 방을 내어 드리지요.', '어서 오십시오, {a}. 방은 벌써 데워 두었습니다.'],
    market: ['{a}, 어서 오십시오! 귀한 분께는 귀한 물건만 보여 드립지요.', '아이고, {a}께서 몸소 오시다니요. 천천히 둘러보십시오.'],
    library: ['{a}, 어서 오십시오. 찾으시는 책이 있으면 제가 꺼내 드리겠습니다.', '{a}께서 오셨군요. 조용한 자리를 마련해 드리지요.'],
    guild: ['{a}, 조합에 오신 것을 환영합니다. 무엇이든 말씀만 하십시오.', '{a}께서 오시니 조합의 격이 오릅니다. 무슨 일이신지요?'],
    shipyard: ['{a}, 어서 오십시오. 저희 목수들이 정성을 다해 모시겠습니다.', '{a}의 배라면 못 하나까지 살펴 드려야지요.'],
    tavern: ['{a}께서 이런 누추한 곳까지! 가장 좋은 술통을 따겠습니다.', '어서 오십시오, {a}. 자리부터 치워 드리지요.'],
    trade: ['어서 오십시오, {a}. 좋은 물건을 먼저 보여 드리겠습니다.', '{a}, 오늘은 무엇을 찾으십니까? 말씀만 하십시오.'],
    church: ['{a}, 어서 오십시오. 그대의 집안에 은총이 함께하기를.', '{a}께서 오셨군요. 그대와 그대의 뱃사람들을 위해 기도하겠소.'],
    mosque: ['평화가 함께하기를, {a}. 귀한 손님을 맞게 되어 기쁘오.', '{a}, 먼 길을 오셨소. 편히 쉬어 가시오.'],
    gate: ['{a}, 성 밖은 위험합니다. 부디 조심해서 다녀오십시오.', '{a}께서 나가신다! 길을 비켜라! …살펴 가십시오.'],
    guard: ['{a}, 송구하오나 이곳의 주인께서는 지금 계시지 않습니다.', '{a}, 주인께서 자리를 비우셨습니다. 다음에 다시 찾아 주십시오.']
  };
  /* 여성 제독이 작위가 낮을 때 듣는 인사 (2026-11-23 사용자 요청 「계급이 낮을 때는 무시하는 듯한 태도와 말을 한다」) */
  var SLIGHT = {
    inn: ['…혼자요? 바깥주인은 어디 계시오. 방값은 선불이오.', '여자 손님이 배를 몰고 왔다고? 허, 세상 참. 방은 저 구석이오.'],
    market: ['아가씨, 구경만 할 거면 길을 막지 마시오.', '값을 알고나 묻는 거요? 이건 뱃사람들이 사 가는 물건인데.'],
    library: ['여기는 학자들이 드나드는 곳이오. …글은 읽을 줄 아시오?', '책을 더럽히지만 마시오. 해도는 아녀자가 볼 물건이 아닌데.'],
    guild: ['조합 일은 선장과 이야기하오. …그대가 선장이라고? 허.', '의뢰는 주겠소만, 사내들도 못 하는 일을 할 수 있겠소?'],
    shipyard: ['배 주인은 어디 계시오? …그대라고? 목수들이 웃겠구려.', '돛과 용골이 뭔지는 아시오? 뭐, 돈만 내면 고쳐는 드리지.'],
    tavern: ['여긴 뱃사람들 술집이오. 아가씨가 올 곳이 아닌데… 뭐, 앉으시오.', '선장을 찾으러 왔소? …그대가 선장? 하, 한 잔 받으시오. 내가 다 놀랐소.'],
    trade: ['물건 값은 아시오? 바깥어른을 모셔 오는 게 빠를 텐데.', '여자 손에 장부라. 뭐, 금화에는 남녀가 없지. 무엇을 찾소?'],
    restaurant: ['혼자 오셨소? 구석 자리로 가시오. 좋은 자리는 선장들 몫이오.', '주문은 바깥양반이 오면 받겠소. …아, 그대가 내는 거요? 그럼 앉으시오.'],
    church: ['바다는 여인이 설 자리가 아니라고들 하오. …그래도 기도는 누구에게나 열려 있소.', '뱃사람들을 이끈다고 들었소. 주께서 그대의 고집을 굽어살피시기를.'],
    mosque: ['여인이 배를 이끈다니 낯선 일이오. 그래도 길손은 길손이니 쉬어 가시오.'],
    gate: ['성 밖은 아녀자가 다닐 길이 아니오. …말려도 갈 얼굴이군. 지나가시오.', '호위는 어디 있소? 허, 그대가 우두머리라고. 조심이나 하시오.']
  };
  /** 깔보는 인사 — 여성 제독이고 가장 높은 작위의 무게가 2 이하일 때 slight.chance로. 없으면 null */
  CT.slight = function (c, kind) {
    if (!S() || !R.heroFemale() || (G.Tutorial && G.Tutorial.active && G.Tutorial.active())) return null;
    if (G.I18N && G.I18N.isKo && !G.I18N.isKo()) return null;   // 번역이 생길 때까지 한국어 화면에서만
    var t = CT.best(), w = t ? t.w : 0, ch = ((B().slight || {}).chance || [0.6, 0.3, 0.15])[w];
    if (!ch || !U.chance(ch)) return null;
    var L = SLIGHT[kind === 'church' && c && c.rel === 'I' ? 'mosque' : kind];
    return L ? U.pick(L) : null;
  };
  /** 건물에 들어설 때의 인사: 작위가 있고 유럽·이슬람 도시면 공손한 인사, 아니면 예전 인사(lines에서 하나) */
  CT.hail = function (c, kind, lines) {
    var sl = CT.slight(c, kind); if (sl) return sl;
    var a = CT.address(c), L = HAIL[kind === 'church' && c && c.rel === 'I' ? 'mosque' : kind];
    if (!a || !L) return U.pick(lines);
    return U.pick(L).replace('{a}', a);
  };

  /** 귀족의 권한 — 값 깎기: 유럽·이슬람 도시에서 작위가 높을수록 잘 깎이고 더 깎인다. {p 성공률에 더할 값, disc 깎는 폭에 더할 값, adr 부르는 말, title} 또는 null */
  CT.haggle = function (c) {
    if (!S() || !polite(c)) return null;
    var ts = CT.titles(); if (!ts.length) return null;
    var own = R.cityOwner(c), mine = ts.filter(function (x) { return x.realm.lands.indexOf(own) >= 0; })[0], t = mine || ts[0];
    var h = B().haggle || { p: 0.04, disc: 0.005, own: 1.5 }, k = t.w * (mine ? h.own : 1);
    return { p: h.p * k, disc: h.disc * k, adr: adr(t), title: t, own: !!mine };
  };
  /** 수첩에 보일 글: 지금 가장 높은 작위로 받는 값 깎기 덤 */
  CT.perkText = function () {
    var t = CT.best(); if (!t) return '';
    var h = B().haggle || { p: 0.04, disc: 0.005, own: 1.5 };
    var gates = CT.titles().filter(function (x) { return x.realm.kind === 'is' || x.realm.nation || CT.isHome(x.realm); }).map(function (x) { return x.realm.name; });
    return '귀족의 권한 — 유럽·이슬람 도시에서 값 깎기 성공률 +' + Math.round(h.p * t.w * 100) + '%, 깎는 폭 +' + (Math.round(h.disc * t.w * 1000) / 10) + '%p (작위를 내린 나라의 땅에서는 ' + h.own + '배)' +
      (gates.length ? ' · ' + gates.join('·') + '의 땅은 이교도·조약으로 막혀도 잠입 없이 들어간다' : '');   // js/systems/sneak.js SN.welcome
  };

  // ================================================================ 왕명 만들기
  function kindOf(t) { return G.COURT.kinds[t.kind]; }
  function foesNow(realm) {
    var y = S().date.y, mine = R.nationName(S().player.nation), own = {};
    G.CITY_DATA.forEach(function (c) { if (c.port && R.cityExists(c)) own[R.cityOwner(c)] = 1; });
    return (realm.foes || []).filter(function (f) {
      if (y < f[1] || y >= f[2] || !own[f[0]]) return false;
      if (realm.lands.indexOf(f[0]) >= 0) return false;
      // 제 나라 배를 치라는 왕명은 받지 않는다
      var home = G.COURT.realms[S().player.nation];
      return !(home && home.lands.indexOf(f[0]) >= 0) && f[0] !== mine;
    }).map(function (f) { return f[0]; });
  }
  function courtsFor(sp) {
    var here = G.CITY_DATA[sp.city], mine = CT.realmOf(sp), out = [];
    Object.keys(G.COURT.bySponsor).forEach(function (id) {
      var o = G.SPONSOR[id]; if (!o || o.id === sp.id || !SP().present(o)) return;
      var r = CT.realmOf(o), c = G.CITY_DATA[o.city];
      if (!r || r.civic || r === mine || !R.cityExists(c)) return;
      out.push({ sp: o, realm: r, d: G.Geo.dist(here.lon, here.lat, c.lon, c.lat) });
    });
    return out.sort(function (a, b) { return a.d - b.d; });
  }
  function discCands(cats) {
    return G.DISCOVERIES.filter(function (d) { return cats.indexOf(d.cat) >= 0 && !d.bookOnly && d.how !== 'special' && !G.Disc.foundByMe(d.id) && G.Disc.available(d) && (!G.Disc.built || G.Disc.built(d)); });
  }
  // ---------------------------------------------------------------- 식물 (왕실 정원 — 2026-10-21)
  var PLANT_EXTRA = { bullocho: 1 };                     // plant 표시는 없지만 정원에 심는 것 (불로초 — 붉은 영지)
  var PLANT_RELIC = { flowers: 1, huangshan: 1 };        // 자연 발견에서 가져온 식물 유물 (푸른 양귀비 씨앗 · 황산 소나무 분재)
  /** 식물 발견물인가 (나무·꽃·풀) */
  function isPlant(d) { return !!d && d.cat === 'creature' && !!(d.plant || PLANT_EXTRA[d.id]); }
  CT.isPlant = isPlant;
  /** 식물 유물(씨앗·묘목·분재)인가 — 소지품 하나 */
  function plantItem(it) {
    var r = it && G.RELIC && G.RELIC[it.id]; if (!r || r.kind !== 'animal') return false;
    return isPlant(G.DISC[r.relic]) || !!PLANT_RELIC[r.relic];
  }
  CT.plantItem = plantItem;
  function plantCands() { return discCands(['creature']).filter(isPlant); }
  /** 정원에 바칠 수 있는 것: 찾아낸 식물(아직 어느 정원에도 없는 것) {d} + 소지품의 식물 유물 {it} */
  function gardenPlants() {
    var c = st(), out = [];
    G.DISCOVERIES.forEach(function (d) { if (isPlant(d) && d.how !== 'city' && G.Disc.foundByMe(d.id) && !c.gardenUsed[d.id]) out.push({ d: d }); });
    (S().player.items || []).forEach(function (it) { if (it && !it.evidence && plantItem(it)) out.push({ it: it }); });
    return out;
  }
  CT.gardenPlants = gardenPlants;
  /** 옛 저장: 동물원에 들어가 있던 식물과 박물관에 걸린 식물 유물을 그 나라의 왕실 정원으로 옮긴다 (한 번) */
  function gardenMigrate(c) {
    c.gmig = 1;
    function gardenOf(realmId, rec) {
      var g = c.garden[realmId];
      if (!g) { var rm = G.COURT.realms[realmId], sp0 = rec && rec.sp ? G.SPONSOR[rec.sp] : rm && G.SPONSOR[rm.sponsors[0]]; g = c.garden[realmId] = { city: sp0 ? sp0.city : rec && rec.city, sp: sp0 ? sp0.id : null, y: rec && rec.y || S().date.y, ids: [], items: [] }; }
      return g;
    }
    Object.keys(c.zooUsed).forEach(function (id) {
      if (!isPlant(G.DISC[id])) return;
      delete c.zooUsed[id]; c.gardenUsed[id] = 1;
      var home = Object.keys(c.zooAt).filter(function (k) { return c.zooAt[k] && (c.zooAt[k].ids || []).indexOf(id) >= 0; })[0] || Object.keys(c.zoo)[0];
      if (home) { var g = gardenOf(home, c.zooAt[home]); if (g.ids.indexOf(id) < 0) g.ids.push(id); }
    });
    Object.keys(c.zooAt).forEach(function (k) { var z = c.zooAt[k]; if (z && z.ids) z.ids = z.ids.filter(function (id) { return !isPlant(G.DISC[id]); }); });
    Object.keys(c.museum).forEach(function (k) {
      var m = c.museum[k]; if (!m || !m.items) return;
      var pl = m.items.filter(function (x) { return !x.mw && plantItem({ id: x.id }); }); if (!pl.length) return;
      m.items = m.items.filter(function (x) { return pl.indexOf(x) < 0; });
      var g = gardenOf(k, m); pl.forEach(function (x) { g.items.push(x); });
    });
  }
  function zooAnimals() {
    var c = st();
    return G.DISCOVERIES.filter(function (d) { return d.cat === 'creature' && !isPlant(d) && d.how !== 'city' && G.Disc.foundByMe(d.id) && !c.zooUsed[d.id]; });   // 식물은 왕실 정원으로
  }
  /** 박물관에 바칠 수 있는 소지품: 발견 유물(증거품·단서 빼고)과 화가·조각가의 명작 */
  function museumItems() {
    return (S().player.items || []).filter(function (it) {
      if (!it || it.evidence || it.kind === 'clue' || it.kind === 'keepsake' || it.tale) return false;
      if (plantItem(it)) return false;                     // 씨앗·묘목·분재는 왕실 정원으로
      return !!(it.mw || (G.RELIC && G.RELIC[it.id]));
    });
  }
  CT.museumItems = museumItems;
  /** 미술관에는 화실·조각실에서 나온 명작만 바친다. */
  function galleryItems() { return museumItems().filter(function (it) { return !!it.mw; }); }
  CT.galleryItems = galleryItems;
  function sYear() { return S().date.y; }
  function supplyGoods(sp, n) {
    var here = G.CITY_DATA[sp.city], best = {}, sold = R.cityGoods(here);   // 군주의 도시 교역소에서 살 수 있는 물건(중계무역 포함)은 납품 왕명으로 내리지 않는다 (2026-11-11 피드백)
    G.CITY_DATA.forEach(function (c) {
      if (!c.goods || !c.port || !R.cityExists(c)) return;
      var rd = (G.REGION_DIST[here.region] || [])[c.region]; if (rd == null) return;
      var d = G.Geo.dist(here.lon, here.lat, c.lon, c.lat);
      c.goods.forEach(function (id) { if (!G.GOOD[id] || sold.indexOf(id) >= 0 || (G.GOOD[id].nw && sYear() < 1520) || (G.Sakoku && G.Sakoku.tradeBlock(c, id, 'buy')) || (G.Slave && G.Slave.is(id))) return; var b = best[id]; if (!b || rd < b.rd || (rd === b.rd && d < b.d)) best[id] = { id: id, rd: rd, d: d, city: c.id }; });
    });
    var need = n < 2 ? 1 : n < 4 ? 2 : 3, list = [];
    for (; need >= 1 && !list.length; need--) list = Object.keys(best).map(function (k) { return best[k]; }).filter(function (b) { return b.rd >= need && G.GOOD[b.id].p >= 30; });
    return list;
  }
  var COST_WHY = { eu: ['새 함대를 짓는 비용', '왕실 혼례의 비용', '대성당을 올리는 비용', '국경 요새를 고치는 비용'], is: ['새 함대를 짓는 비용', '큰 모스크를 올리는 비용', '성지 순례단의 비용', '국경 성채를 고치는 비용'], as: ['새 궁궐을 올리는 비용', '큰 절을 고치는 비용', '수군을 기르는 비용'] };

  /** 왕명 하나를 만든다 (만들 수 없으면 null). n = 지금 작위의 칸 */
  function make(kind, sp, realm, n, rng) {
    if (realm.civic && ['supply', 'tribute', 'geo', 'treasure', 'pirates'].indexOf(kind) < 0) return null;
    var b = B(), K = G.COURT.kinds[kind], home = CT.isHome(realm), s = S();
    var t = { kind: kind, cat: K.cat, fame: b.fame[0] + b.fame[1] * (n + 1), gold: b.gold[0] + b.gold[1] * (n + 1) };
    function pick(a) { return a[Math.floor(rng() * a.length)]; }
    // 왕립 박물관·동물원·미술관 건립은 유럽 궁정에서만 내리는 왕명이다.
    if ((kind === 'zoo' || kind === 'museum' || kind === 'gallery') && realm.kind !== 'eu') return null;
    if (kind === 'geo') {
      t.cats = ['geo', 'nature']; t.n = lin(b.geoN, n);
      if (discCands(t.cats).length < t.n + 1) return null;
      t.title = '아직 알려지지 않은 땅과 바다, 자연의 경이를 ' + t.n + '곳 찾아낸다';
      t.desc = taskLabel(realm) + U.jx(taskLabel(realm), '을/를') + ' 받은 뒤 새로 찾은 지리·자연 발견물 ' + t.n + '건. 찾기만 하면 된다(보고는 따로 해도 좋다).';
    } else if (kind === 'treasure') {
      t.cats = ['treasure']; t.n = n >= 4 ? 2 : 1;
      if (discCands(t.cats).length < t.n + 1) return null;
      t.title = '세상에 묻힌 보물을 ' + t.n + '점 찾아낸다';
      t.desc = taskLabel(realm) + U.jx(taskLabel(realm), '을/를') + ' 받은 뒤 새로 찾은 보물 발견물 ' + t.n + '건.';
    } else if (kind === 'zoo') {
      if (st().zoo[realm.id]) return null;
      t.n = b.zooN + Math.min(CB().exhibitMax, Math.floor(n / CB().exhibitStep));
      if (zooAnimals().length + discCands(['creature']).filter(function (d) { return !isPlant(d); }).length < t.n) return null;
      t.title = '왕립 동물원을 세울 신기한 동물 ' + t.n + '종을 찾아 그려 온다';
      t.desc = '제독이 직접 찾아낸 신기한 동물(생물 발견물 — 도시의 개·고양이·말과 식물은 빼고) ' + t.n + '종. 이미 찾아 둔 것도 쳐 준다. 다 모이면 ' + G.CITY_DATA[sp.city].name + '에 왕립 동물원이 선다.';
      t.fame += 150;
    } else if (kind === 'garden') {
      if (st().gardenDone[realm.id]) return null;
      t.n = (b.gardenN || 3) + Math.min(CB().exhibitMax, Math.floor(n / CB().exhibitStep)); t.got = 0;
      if (gardenPlants().length + plantCands().length < t.n) return null;
      t.title = '왕실 정원에 심을 진귀한 식물 ' + t.n + '종을 바친다';
      t.desc = '제독이 찾아낸 먼 땅의 식물(생물 발견물 가운데 나무·꽃·풀)이나, 발견한 자리에서 가져온 씨앗·묘목·분재를 ' + t.n + '종. 왕궁 안 「왕실 정원」에서 정원사에게 넘긴다 — 이미 찾아 둔 것도 쳐 준다. 다 넘기면 ' + realm.name + '의 군주가 정원으로 나와 작위를 내린다.';
      t.fame += 120;
    } else if (kind === 'museum') {
      if (st().museum[realm.id]) return null;
      t.n = (b.museumN || 3) + Math.min(CB().exhibitMax, Math.floor(n / CB().exhibitStep));
      t.title = '왕립 박물관에 둘 발견 유물이나 명작 ' + t.n + '점을 바친다';
      t.desc = '소지품의 발견 유물(발견한 자리에서 손에 넣은 보물·장신구·서적 등 — 증거품은 빼고)이나, 함께 탄 화가·조각가가 바친 명작을 ' + t.n + '점 골라 바친다. 다 바치면 ' + G.CITY_DATA[sp.city].name + '에 왕립 박물관이 서고, 바친 것들을 그곳에서 볼 수 있다.';
      t.fame += 150;
    } else if (kind === 'gallery') {
      if (st().gallery[realm.id]) return null;
      t.n = (b.galleryN || 3) + Math.min(CB().exhibitMax, Math.floor(n / CB().exhibitStep));
      t.title = '왕립 미술관에 걸 명작 ' + t.n + '점을 바친다';
      t.desc = '함께 탄 화가·조각가가 화실·조각실에서 완성해 바친 명작을 ' + t.n + '점 골라 바친다. 다 바치면 ' + G.CITY_DATA[sp.city].name + '에 왕립 미술관이 서고 작품들을 전시한다.';
      t.fame += 150;
    } else if (kind === 'supply') {
      var gl = supplyGoods(sp, n); if (!gl.length) return null;
      var g = pick(gl), good = G.GOOD[g.id];
      t.good = g.id; t.qty = stepValue(CB().supply, n); t.from = g.city; t.got = 0;
      t.gold = Math.round(good.p * t.qty * b.supplyPay / 100) * 100;
      t.title = good.name + ' ' + t.qty + '통을 ' + (realm.civic ? '시의회' : '궁정') + '에 바친다';
      t.desc = good.name + ' ' + t.qty + '통을 배에 싣고 와 아뢴다. 여러 번 나누어 납품해도 된다. ' + G.CITY_DATA[g.city].name + ' 쪽에서 난다고 한다. 값은 넉넉히 쳐 준다.';
    } else if (kind === 'tribute') {
      t.amount = CT.tributeCost(realm, n);
      t.why = realm.civic ? '항구 방비에 쓸 비용' : pick(COST_WHY[realm.kind] || COST_WHY.eu);
      t.gold = 0; t.fame = Math.round(t.fame * 0.5);
      t.title = t.why + ' 금화 ' + U.num(t.amount) + '닢을 바친다';
      t.desc = '그 자리에서 금화 ' + U.num(t.amount) + '닢을 낸다. 가장 빠르지만 하사금이 없고 명성도 절반이다.';
    } else if (kind === 'capture') {
      var foes = foesNow(realm); if (!foes.length) return null;
      t.nation = pick(foes); t.n = stepValue(CB().ships, n); t.got = 0;
      t.title = t.nation + '의 배 ' + t.n + '척을 나포하거나 가라앉힌다';
      t.desc = t.nation + '의 상선·군함을 ' + t.n + '척. 그 나라 항구 가까운 바다에 자주 나타난다. 왕의 이름으로 하는 싸움이라 악명은 오르지 않지만, ' + t.nation + '의 적대는 오른다.';
    } else if (kind === 'rescue') {
      var dens = (realm.dens || []).filter(function (id) { var c = G.CITY_DATA[id]; return c && R.cityExists(c); }); if (!dens.length) return null;
      t.den = pick(dens); t.who = pick(realm.ladies || ['왕녀']); t.stage = 0;
      t.ships = U.clamp(2 + Math.floor(n / 2), 2, 4);
      t.title = '해적에게 붙잡혀 간 ' + t.who + U.jx(t.who, '을/를') + ' 구해 온다';
      t.desc = t.who + U.jx(t.who, '이/가') + ' 탄 배가 해적에게 붙잡혔다. 해적단은 ' + G.CITY_DATA[t.den].name + ' 앞바다에 숨어 있다고 한다. 그 바다로 가서 해적단(' + t.ships + '척쯤)을 쳐부수고 모셔 온다.';
      t.fame += 200;
    } else if (kind === 'pirates') {
      t.n = stepValue(CB().ships, n) + 1; t.got = 0;
      t.title = '바다를 어지럽히는 해적선 ' + t.n + '척을 쳐부순다';
      t.desc = '어느 바다에서든 해적선 ' + t.n + '척을 나포하거나 가라앉힌다.';
    } else if (kind === 'letter' || kind === 'envoy') {
      t.funds = Math.round(stepValue(CB().diplomaticFunds, n) * (home ? 1 : CB().honorK));
      var cs = courtsFor(sp); if (!cs.length) return null;
      var pool;
      if (kind === 'letter') pool = cs.slice(0, Math.min(cs.length, 3 + n));
      else {
        pool = cs.filter(function (x) { return x.realm.kind !== realm.kind || x.d > 22; });
        if (!pool.length) pool = cs.slice(Math.floor(cs.length / 2));
        pool = pool.slice(0, Math.min(pool.length, 3 + n * 2));
      }
      var to = pick(pool), who = to.sp.title, city = G.CITY_DATA[to.sp.city].name;
      t.to = to.sp.id; t.stage = 0;
      if (kind === 'letter') {
        t.title = city + '의 ' + who + '에게 친서를 전하고 답서를 받아 온다';
        t.desc = city + ' 왕궁에서 알현해 「친서를 올린다」를 고르고, 답서를 받아 돌아와 아뢴다. 그 나라 말이 통해야 알현할 수 있다.';
      } else {
        t.title = '특사로서 ' + city + '의 ' + who + U.jx(who, '과/와') + ' 우호 조약을 맺고 온다';
        t.desc = city + ' 왕궁에서 알현해 「특사로서 교섭한다」를 고른다. 웅변·매력·회계와 말이 통하는 정도가 교섭을 가른다. 예물을 올리면 쉬워진다. 깨지면 ' + b.envoyRetry + '일 뒤에 다시 교섭할 수 있다.';
        t.fame += 250; t.gold += 2000;
      }
    } else return null;
    if (t.funds) t.desc += ' 왕실 의전·사절단 준비금 ' + U.num(t.funds) + '닢은 왕명을 맡을 때 낸다. 내려놓아도 돌려받지 못한다.';
    return t;
  }
  /** 이 군주가 내놓는 왕명들 (알현할 때 정해 두고, 맡을 때까지 그대로) */
  CT.offers = function (sp) {
    var realm = CT.realmOf(sp), c = st(), n = CT.rank(realm), s = S();
    var o = c.offers[realm.id];
    // 같은 작위라도 교토와 에도처럼 물목과 사절의 출발지가 다른 궁정은 의뢰를 다시 정한다.
    if (o && (o.city == null || o.city === sp.city) && o.rank === n && o.version === 3 && s.day - o.day < CB().offerDays && o.list.length) return o.list;
    var rng = U.makeRng(U.strHash('court:' + realm.id + ':' + n + ':' + s.seed + ':' + Math.floor(s.day / CB().offerDays)));
    // 발견물이 소진돼도 마지막 작위까지 갈 수 있도록 헌납·분할 납품을 함께 남긴다.
    var assured = ['supply', 'tribute'].map(function (kind) { return make(kind, sp, realm, n, rng); }).filter(Boolean);
    // 나머지는 탐험·전투·외교 등에서 고른다.
    var kinds = Object.keys(G.COURT.kinds).filter(function (kind) { return kind !== 'supply' && kind !== 'tribute'; }), list = assured;
    for (var i = kinds.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), x = kinds[i]; kinds[i] = kinds[j]; kinds[j] = x; }
    for (var k = 0; k < kinds.length && list.length < (B().choices || 3); k++) { var got = make(kinds[k], sp, realm, n, rng); if (got) list.push(got); }
    c.offers[realm.id] = { city: sp.city, rank: n, day: s.day, list: list, version: 3 };
    return list;
  };

  // ================================================================ 진행 상황
  function foundSince(t) {
    var s = S(), n = 0;
    Object.keys(s.disc).forEach(function (id) { var d = G.DISC[id], x = s.disc[id]; if (d && x.me && x.found >= t.taken && t.cats.indexOf(d.cat) >= 0) n++; });
    return n;
  }
  /** {done, text} */
  CT.progress = function (t) {
    var s = S();
    if (t.kind === 'geo' || t.kind === 'treasure') { var n = Math.min(t.n, foundSince(t)); return { done: n >= t.n, text: '발견 ' + n + '/' + t.n }; }
    if (t.kind === 'zoo') { var z = Math.min(t.n, zooAnimals().length); return { done: z >= t.n, text: '신기한 동물 ' + z + '/' + t.n + '종' }; }
    if (t.kind === 'garden') { var gg = Math.min(t.n, t.got || 0); return { done: gg >= t.n, text: '정원에 바친 식물 ' + gg + '/' + t.n + '종 (지금 가진 것 ' + gardenPlants().length + '종)' }; }
    if (t.kind === 'museum') { var mu = Math.min(t.n, museumItems().length); return { done: mu >= t.n, text: '바칠 유물·명작 ' + mu + '/' + t.n + '점' }; }
    if (t.kind === 'gallery') { var ga = Math.min(t.n, galleryItems().length); return { done: ga >= t.n, text: '바칠 명작 ' + ga + '/' + t.n + '점' }; }
    if (t.kind === 'supply') { var cg = s.fleet.cargo[t.good], q = cg ? cg.q : 0, got = t.got || 0; return { done: got + q >= t.qty, text: G.GOOD[t.good].name + ' 납품 ' + got + '/' + t.qty + '통 · 보유 ' + q + '통' }; }
    if (t.kind === 'capture' || t.kind === 'pirates') return { done: t.got >= t.n, text: (t.kind === 'capture' ? t.nation + ' 배 ' : '해적선 ') + Math.min(t.got, t.n) + '/' + t.n + '척' };
    if (t.kind === 'rescue') return { done: t.stage >= 1, text: t.stage >= 1 ? t.who + U.jx(t.who, '을/를') + ' 배에 모셨다' : G.CITY_DATA[t.den].name + ' 앞바다의 해적단을 찾는다' };
    if (t.kind === 'letter') return { done: t.stage >= 1, text: t.stage >= 1 ? '답서를 받았다' : G.CITY_DATA[G.SPONSOR[t.to].city].name + ' 왕궁으로' };
    if (t.kind === 'envoy') return { done: t.stage >= 1, text: t.stage >= 1 ? (t.grade === 2 ? '조약을 크게 유리하게 맺었다' : '조약을 맺었다') : G.CITY_DATA[G.SPONSOR[t.to].city].name + ' 왕궁으로' };
    return { done: false, text: '' };
  };
  CT.task = function () { return st().task || null; };
  CT.dueDate = function (t) { return { y: Math.floor(t.due / 10000), m: Math.floor(t.due / 100) % 100, d: t.due % 100 }; };
  CT.remain = function (t) { return U.dayIndex(CT.dueDate(t)) - U.dayIndex(S().date); };

  // ================================================================ 알현
  function line(realm, eu, is, as) { return realm.kind === 'is' ? (is || eu) : realm.kind === 'as' ? (as || eu) : eu; }
  // 왕명을 내리는 군주와 외교 사절을 맞는 군주를 모두 현재 재위자 기준으로 고른다.
  function royal(sp, king, queen) {
    if (!SP().eastRuler(sp) || !SP().present(sp)) return '';
    return SP().voiceKey(sp) === 'eastQueen' ? queen : king;
  }
  /** 왕궁 메뉴의 「왕명」: 부름에 답해 왕명을 고르거나, 맡은 왕명을 아뢴다 */
  CT.audience = async function (sp, auto) {
    var realm = CT.realmOf(sp); if (!realm) return;
    var c = st(), s = S(), t = c.task, who = SP().speaker(sp), n = CT.rank(realm), lad = CT.ladder(realm), home = CT.isHome(realm), me = s.player.name;
    var label = taskLabel(realm), receive = label + U.jx(label, '을/를');
    c.seen[realm.id] = CT.level();
    if (t && t.sp === sp.id) return CT.report(sp);
    if (t) { await UI.say(royal(sp, '이미 다른 군주에게서 명을 받았다지. 먼저 그 일부터 마치고 오라.', '이미 맡은 일이 있다 들었어요. 그 일부터 마치고 오세요.') || '그대는 지금 ' + G.SPONSOR[t.sp].title + '의 일을 맡고 있다 들었소. 한 번에 두 군주를 섬길 수는 없는 법이오. 그 일부터 마치고 오시오.', who); return; }
    if (!CT.pending(sp)) {
      if (n >= lad.length) await UI.say(royal(sp, '이미 그대에게 내릴 수 있는 가장 높은 자리를 내렸다. 그 이름에 부끄럽지 않게 처신하라.', '이미 가장 높은 자리에 올랐군요. 앞으로도 나라를 위해 힘써 주세요.') || (home ? me + ', 그대는 이미 이 나라에서 오를 수 있는 가장 높은 자리에 있소. 이제 그 이름에 걸맞게 살아가시오.' : '그대에게는 이미 이 나라가 이방인에게 내릴 수 있는 가장 큰 영예를 내렸소.'), who);
      else if (CT.waitDays(realm) > 0) await UI.say((royal(sp, '다음 분부가 있을 때까지 항로를 살피며 기다리게.', '다시 부를 때까지 항로를 살피며 기다리세요.') || '새 일을 맡기기까지 준비할 시간이 필요하오. 그동안 항로와 사업을 돌보시오.') + '\n(다음 ' + label + '까지 ' + CT.waitDays(realm) + '일)', who);
      else await UI.say((royal(sp, '아직은 큰일을 맡기기 이르다. 그대의 이름이 널리 알려지거든 다시 들라.', '그대에게 큰일을 맡기려면 아직은 이르군요. 이름을 좀 더 떨치고 오세요.') || (n ? '그대의 공은 잘 알고 있소. ' : '') + '허나 더 큰 일을 맡기기에는 아직 이르구려. 그대의 이름이 더 널리 알려지거든 다시 이야기합시다.') + '\n(본인 명성 ' + U.num(CT.fameNeed(n)) + '이 되면 ' + receive + ' 받을 수 있습니다 — 지금 ' + U.num(s.player.fame) + ')', who);
      return;
    }
    var next = titleObj(realm, n + 1);
    // 부름의 말
    if (realm.civic) {
      await UI.say(me + ', 암스테르담 시의회에서 그대에게 맡길 일이 있소. 그 일을 해내면 그대에게 ' + next.ko + '(' + next.native + ')의 직함을 드리겠소.', who);
    } else if (SP().eastRuler(sp)) {
      var post = next.ko + U.jx(next.ko, '으로/로');
      await UI.say(royal(sp, me + ', ' + (n ? '경이 바다에서 세운 공을 잘 알고 있네.' : '그대의 이름이 조정에까지 들리는구나.') +
        '\f이번에 맡기는 일을 해내면 그대를 ' + post + ' 삼겠다. 어느 일을 맡겠는가?',
        me + ', 그대의 공은 조정에서도 잘 알고 있어요. 이번 일을 마치면 그대를 ' + post + ' 삼겠어요. 무슨 일을 맡아 보겠어요?'), who);
    } else if (home) {
      await UI.say(n === 0
        ? me + ', 그대의 이름이 이 궁정에까지 들려오고 있소. 바다에서 세운 공이 그만하면, 나라가 그대를 귀족의 반열에 올려도 좋겠지.\f다만 작위는 그냥 내리는 것이 아니오. 내가 맡기는 일 하나를 해내시오. 그러면 그대를 ' + next.ko + '(' + next.native + ')에 봉하겠소.'
        : me + ', 잘 왔소. 그대의 명성이 또 한 번 온 나라에 퍼졌더구려. 이번 일을 해내면 그대를 ' + next.ko + '(' + next.native + ')에 올리겠소.', who);
    } else {
      await UI.say(line(realm,
        '그대가 ' + R.nationName(s.player.nation) + '의 ' + me + '인가. 그 이름은 이 궁정에서도 들었소.\f남의 나라 사람이라도 큰 공을 세우면 영예를 내리는 것이 우리의 법도요. 내 일을 하나 해 주시오. 그러면 그대를 ' + next.ko + '(' + next.native + ')로 삼겠소.',
        '프랑크의 뱃사람 ' + me + '. 그대의 이름은 바자르의 상인들 입에도 오르내리더구려.\f믿음이 달라도 공은 공이오. 내 일을 하나 해 주시오. 그러면 그대에게 ' + next.ko + '(' + next.native + ')의 영예를 내리겠소.',
        '먼 서쪽 바다에서 온 ' + me + '. 그대의 소문은 이곳까지 닿았소.\f내 일을 하나 해 주시오. 그러면 그대에게 ' + next.ko + '(' + next.native + ')의 자리를 내리겠소.'), who);
    }
    for (;;) {
      var list = CT.offers(sp);
      if (!list.length) { await UI.say(royal(sp, '지금은 맡길 일이 없네. 달이 바뀌거든 다시 오게.', '지금은 맡길 일이 없군요. 다음 달에 다시 오세요.') || '…지금은 그대에게 맡길 만한 일이 없구려. 달이 바뀌거든 다시 오시오.', who); return; }
      var pickd = await UI.choose(label + ' — ' + SP().holderName(sp), list.map(function (o) {
        var K = kindOf(o);
        return { value: o, icon: K.icon, label: '<b>' + U.esc(o.title) + '</b><br><small class="muted">' + K.name + ' · ' + G.Fame.NAME[o.cat] + ' 명성 +' + G.Fame.mul(o.cat, o.fame) + '</small>',
          right: o.gold ? U.num(o.gold) + '닢' : '—' };
      }), { width: 860, icon: 'crown', text: '하나를 골라 해내고 돌아와 아뢰면 <b>' + U.esc(CT.fullName(next, true)) + '</b>' + (realm.civic ? ' 직함을' : '의 작위를') + ' 받습니다. ' + label + U.jx(label, '은/는') + ' 한 번에 하나만 맡을 수 있고, 기한은 ' + CT.taskYears(realm) + '년입니다.' });
      if (!pickd) { if (!auto) await UI.say(royal(sp, '뜻을 정하거든 다시 아뢰어라.', '마음이 정해지면 다시 들르세요.') || '마음이 정해지거든 다시 오시오.', who); return; }
      var K = kindOf(pickd);
      if (pickd.kind === 'tribute') {
        var okPay = await UI.confirm('<b>' + U.esc(pickd.title) + '</b><br><br>' + U.esc(pickd.desc) + '<br><br>지금 가진 금화 ' + U.num(s.player.gold) + '닢', '바친다', '그만둔다', label + ' — ' + K.name);
        if (!okPay) continue;
        if (s.player.gold < pickd.amount) { UI.toast('금화가 모자랍니다.', 'coin'); continue; }
        s.player.gold -= pickd.amount; G.Game.refreshHud();
        pickd.sp = sp.id; pickd.realm = realm.id;
        delete c.offers[realm.id];
        await UI.say(royal(sp, '나라가 어려울 때 선뜻 곳간을 열었구나. 경의 정성을 잊지 않으마.', '경이 곳간을 열어 주니 한시름 놓이는군요. 그 정성 잊지 않겠어요.') ||
          (realm.civic ? '그대가 내어 준 금화는 항구를 지키는 데 쓰겠소. 고맙소.' : line(realm, '나라가 어려울 때 곳간을 여는 사람이야말로 참된 귀족이오. 고맙소.', '그대의 손은 넉넉하구려. 그 마음을 잊지 않겠소.', '그대의 정성을 잘 받았소.')), who);
        await finish(sp, realm, pickd);
        return;
      }
      var ok = await UI.confirm('<b>' + U.esc(pickd.title) + '</b><br><br>' + U.esc(pickd.desc) + '<br><br>하사금 금화 ' + U.num(pickd.gold) + '닢 · ' + G.Fame.NAME[pickd.cat] + ' 명성 +' + G.Fame.mul(pickd.cat, pickd.fame) + ' · 기한 ' + CT.taskYears(realm) + '년<br>해내면 <b>' + U.esc(CT.fullName(next, true)) + '</b>', '맡는다', '다른 ' + receive + ' 본다', label + ' — ' + K.name);
      if (!ok) continue;
      if (pickd.funds) {
        if (s.player.gold < pickd.funds) { UI.toast('사절단 준비금 ' + U.num(pickd.funds) + '닢이 필요합니다.', 'coin'); continue; }
        s.player.gold -= pickd.funds; G.Game.refreshHud();
      }
      accept(sp, realm, pickd);
      await UI.say(acceptLine(pickd, realm, sp), who);
      UI.toast(receive + ' 받았다 — ' + pickd.title, 'crown', 5000);
      return;
    }
  };
  function acceptLine(t, realm, sp) {
    if (SP().eastRuler(sp)) {
      var orders = {
        geo: ['바닷길이 어디까지 이어지는지 경의 눈으로 보고 와서 아뢰어라.', '그 물길 끝에 무엇이 있는지 직접 보고 와서 내게 들려주세요.'],
        treasure: ['옛사람들이 감춘 보물의 행방을 낱낱이 밝혀 오라.', '옛사람들이 남긴 보물을 찾아오세요. 그 사연도 궁금하군요.'],
        zoo: ['글로만 접하던 뭇 짐승을 백성에게도 보이고 싶구나. 경이 그 길을 열어 보라.', '책에서나 보던 짐승들을 백성들도 볼 수 있게 해 주세요.'],
        garden: ['바다 건너 귀한 초목을 구해 후원을 가꾸도록 하라. 가져오거든 정원사에게 맡기면 된다.', '먼 나라의 꽃과 나무로 후원을 가꾸고 싶어요. 가져오거든 정원사에게 맡기세요.'],
        museum: ['귀한 유물을 모아 백성에게 두루 보이도록 하라.', '그대가 모은 귀한 유물을 백성들도 볼 수 있게 해 주세요.'],
        gallery: ['경이 아끼는 명작을 한데 모아 백성과 더불어 감상하고 싶네. 그리해 주겠는가?', '경이 아끼는 명작을 백성들도 함께 볼 수 있게 해 주겠어요?'],
        supply: ['곳간이 비어 간다. 분부한 물목을 지체 없이 들여오라.', '곳간이 비어 갑니다. 일러 둔 물목을 지체 없이 들여오세요.'],
        capture: ['나라의 명을 받들어 적선을 나포하라. 무고한 뱃사람을 해쳐서는 아니 된다.', '명을 받은 대로 적선을 나포하세요. 무고한 뱃사람을 해쳐서는 안 됩니다.'],
        rescue: ['그 아이가 무사해야 할 터인데… 경만 믿을 테니 반드시 데려오게.', '그 아이가 염려되어 잠을 이룰 수 없어요. 부디 무사히 데려오세요.'],
        pirates: ['해적의 횡포로 백성이 고통받고 있다. 당장 해적을 토벌하라.', '백성이 해적 때문에 불안에 떨고 있어요. 지체 말고 토벌하세요.'],
        letter: ['이 친서를 그대가 직접 전하라. 답서도 잊지 말고 받아 오라.', '이 친서는 그대 손으로 전하세요. 답서도 꼭 받아 오시고요.'],
        envoy: ['그대의 말 한마디에 나라의 체통이 달렸다. 예를 다하되 당당히 임하라.', '그대가 곧 이 나라의 얼굴이에요. 예를 다하되 당당히 임하세요.']
      };
      var order = orders[t.kind] || orders.envoy;
      return royal(sp, order[0], order[1]);
    }
    if (t.kind === 'geo') return '세상의 끝이 어디인지, 그대의 눈으로 보고 와서 내게 들려주시오.';
    if (t.kind === 'treasure') return '옛사람들이 감춘 것을 찾아내시오. 그 이야기만으로도 ' + (realm.civic ? '시의회가' : '궁정이') + ' 떠들썩해질 것이오.';
    if (t.kind === 'zoo') return '코끼리며 기린이며, 책에서만 보던 짐승들을 내 백성에게 보여 주고 싶소. 그대가 그 길을 열어 주시오.';
    if (t.kind === 'garden') return '내 정원에는 이 땅의 꽃밖에 없소. 바다 건너 먼 땅의 나무와 꽃을 심어, 계절마다 세상을 거니는 기분을 맛보고 싶구려. 가져오거든 정원사에게 넘기시오.';
    if (t.kind === 'museum') return '먼 나라의 보물과 이름난 화가의 그림을 백성들도 볼 수 있게 하고 싶소. 그대가 모은 것 가운데 귀한 것을 나누어 주시오.';
    if (t.kind === 'gallery') return '이름난 화가와 조각가의 솜씨를 한자리에 모아 백성에게 보여 주고 싶소. 그대의 명작을 나누어 주시오.';
    if (t.kind === 'supply') return G.GOOD[t.good].name + U.jx(G.GOOD[t.good].name, '은/는') + (realm.civic ? ' 항구에서' : ' 궁정에서') + ' 늘 모자라는 물건이오. 값은 섭섭지 않게 치르겠소.';
    if (t.kind === 'capture') return t.nation + '의 깃발을 단 배를 보거든 사정 두지 마시오. 이것은 해적질이 아니라 나라의 싸움이오.';
    if (t.kind === 'rescue') return '…' + t.who + U.jx(t.who, '은/는') + ' 내게 둘도 없는 아이요. 부디 무사히 데려와 주시오. 그대만 믿겠소.';
    if (t.kind === 'pirates') return '해적 때문에 상인들의 원성이 높소. 그대의 대포 소리로 바다를 조용하게 해 주시오.';
    if (t.kind === 'letter') return '이 친서에는 내 인장이 찍혀 있소. 그대 손으로 직접 전하고, 답서를 받아 오시오.';
    return '그대는 이제 내 입이요 내 얼굴이오. 예를 다하되 굽히지는 마시오. 좋은 소식을 기다리겠소.';
  }
  function accept(sp, realm, o) {
    var c = st(), s = S(), t = U.clone(o);
    t.sp = sp.id; t.realm = realm.id; t.taken = today(); t.day0 = s.day;
    t.issuedAt = sp.city; t.issuedBy = SP().holderName(sp);
    t.due = U.dateNum(U.addDays(s.date, Math.round(CT.taskYears(realm) * 365)));
    c.task = t; delete c.offers[realm.id];
    // 발견 왕명: 실마리를 하나 쥐여 준다
    if (t.cats) {
      var cand = discCands(t.cats).filter(function (d) { return !s.hints[d.id] && G.Disc.clueOk(d, 'sponsor'); });   // 궁정의 이야기 — 사료 갈래는 도서관에서
      if (cand.length) { var d = cand[Math.floor(U.rand() * cand.length)]; if (G.Disc.addHint(d.id, 'sponsor:' + sp.id)) UI.toast('단서를 얻었다: 「' + d.name + '」', 'scroll', 4200); }
    }
    var label = taskLabel(realm);
    G.State.log(SP().holderName(sp) + '의 ' + label + U.jx(label, '을/를') + ' 받았다 — ' + t.title + ' (기한 ' + U.fmtDate(CT.dueDate(t)) + ')');
    return t;
  }
  /** 실제 보유량만 받는다. 납품분은 매입 원산지 장부에서도 제거한다. */
  CT.deliverSupply = function (t, qty) {
    if (!t || t.kind !== 'supply' || st().task !== t) return 0;
    var cargo = S().fleet.cargo, cg = cargo[t.good]; if (!cg) return 0;
    var n = Math.max(0, Math.min(Math.floor(qty), cg.q, t.qty - (t.got || 0))); if (!n) return 0;
    R.takeCargoLots(cg, -1, n, 0); cg.q -= n; t.got = (t.got || 0) + n;
    if (cg.q <= 0) delete cargo[t.good]; if (G.Cargo && G.Cargo.touch) G.Cargo.touch();
    G.State.log((G.COURT.realms[t.realm].civic ? '시의회에 ' : '왕실에 ') + G.GOOD[t.good].name + ' ' + n + '통 납품 (' + t.got + '/' + t.qty + ').'); G.Game.refreshHud(); return n;
  };
  /** 맡은 왕명을 그 군주에게 아뢴다 */
  CT.report = async function (sp) {
    var c = st(), s = S(), t = c.task, realm = CT.realmOf(sp), who = SP().speaker(sp);
    if (!realm || !t || t.sp !== sp.id) return;
    var label = taskLabel(realm), drop = label + U.jx(label, '을/를');
    if (CT.waitDays(realm) > 0) { await UI.say(royal(sp, '지난 교지를 내린 지 얼마 되지 않았다. ' + CT.waitDays(realm) + '일 뒤 다시 아뢰어라.', '' + CT.waitDays(realm) + '일 뒤에 다시 아뢰세요.') || '지난 서임 뒤의 준비 기간이 아직 끝나지 않았소. ' + CT.waitDays(realm) + '일 뒤 다시 아뢰시오.', who); return; }
    if (t.kind === 'supply') {
      var held = s.fleet.cargo[t.good], left = Math.max(0, t.qty - (t.got || 0)), canGive = Math.min(left, held ? held.q : 0);
      if (canGive > 0) {
        if (!(await UI.confirm(G.GOOD[t.good].name + ' ' + canGive + '통을 납품합니다. 누적 ' + ((t.got || 0) + canGive) + '/' + t.qty + '통. 하사금은 전량 납품 후 받습니다.', '납품한다', '그만둔다'))) return;
        CT.deliverSupply(t, canGive);
      }
    }
    var p = CT.progress(t);
    if (!p.done) {
      var v = await UI.ask((royal(sp, '경에게 맡긴 일은 어찌 되었는가?', '경에게 맡긴 일은 어찌 되어 가나요?') || '맡긴 일은 어찌 되었소?') + '\n(' + t.title + ' — ' + p.text + ' · 남은 ' + Math.max(0, CT.remain(t)) + '일)' + (t.kind === 'garden' ? '\n식물은 이 왕궁 안 「왕실 정원」에서 정원사에게 넘깁니다.' : ''), [
        { label: '아직 하는 중이라고 아뢴다', value: 0 },
        { label: drop + ' 내려놓는다 (신뢰 −' + B().failTrust + ' · 명성 −' + B().failFame + ')', value: 'quit' }], who);
      if (v === 'quit') {
        if (!(await UI.confirm(drop + ' 내려놓겠습니까? 신뢰와 명성이 깎이고, ' + B().again + '일 동안은 다시 부르지 않습니다.', '내려놓는다', '그만둔다'))) return;
        fail(t, 'quit');
        await UI.say(royal(sp, '더는 변명을 듣고 싶지 않다. 물러가 자숙하도록 하라.', '그대에게 걸었던 기대가 컸는데 실망이군요. 물러가세요.') || '…그렇소? 그대를 너무 크게 보았나 보구려. 물러가시오.', who);
      } else await UI.say(royal(sp, '서두르되 일을 그르치지는 말게. 좋은 소식을 기다리겠네.', '마음만 앞서서 일을 그르치지 않도록 하세요. 기다리겠어요.') || '서두르되 그르치지는 마시오. 좋은 소식을 기다리겠소.', who);
      return;
    }
    if (t.kind === 'museum') {
      var gave = await pickMuseum(t, who, false); if (!gave) return;
      c.museum[realm.id] = { city: sp.city, y: s.date.y, sp: sp.id, items: gave };
    }
    if (t.kind === 'gallery') {
      var art = await pickMuseum(t, who, true); if (!art) return;
      c.gallery[realm.id] = { city: sp.city, y: s.date.y, sp: sp.id, items: art };
    }
    if (t.kind === 'zoo') { var zl = zooAnimals().slice(0, t.n); zl.forEach(function (d) { c.zooUsed[d.id] = 1; }); c.zoo[realm.id] = s.date.y; c.zooAt[realm.id] = { city: sp.city, y: s.date.y, sp: sp.id, ids: zl.map(function (d) { return d.id; }) }; }
    // 제독이 바친 것이 박물관·미술관·동물원에 걸리면 사교 명성이 오른다 — 한 점(한 종)마다 B().exhibitSo (2026-10-17)
    var exN = t.kind === 'museum' ? gave.length : t.kind === 'gallery' ? art.length : t.kind === 'zoo' ? zl.length : t.kind === 'garden' ? (t.got || 0) : 0;
    if (t.kind === 'garden') c.gardenDone[realm.id] = s.date.y;
    t.exSo = exN ? G.Fame.add('so', exN * (B().exhibitSo == null ? 25 : B().exhibitSo)) : 0; t.exN = exN;
    var thanks = t.kind === 'rescue' ? '오오… ' + t.who + '! 무사했구나!\f' + s.player.name + ', 이 은혜는 평생 잊지 않겠소.'
      : t.kind === 'zoo' ? '이 그림들 좀 보시오! 이런 짐승이 정말 세상에 있단 말이오? 당장 사람을 보내 데려오게 하고, 성 밖에 동물원을 짓겠소.'
      : t.kind === 'garden' ? '이 잎사귀며 꽃잎 좀 보시오! 정원사가 이런 것은 처음 본다며 손을 떨더구려. 내 정원이 온 세상을 품게 되었소.'
      : t.kind === 'museum' ? '이토록 귀한 것들을…! 왕궁 곁에 박물관을 짓고, 그대의 이름을 문 위에 새기겠소.'
      : t.kind === 'gallery' ? '훌륭하오! 이 명작들을 오래도록 보여 줄 미술관을 왕궁 곁에 세우겠소.'
      : t.kind === 'supply' ? '오, 정말로 구해 왔구려. 창고지기가 기뻐하겠소.'
      : t.kind === 'capture' ? t.nation + ' 놈들이 그대의 깃발만 보아도 뱃머리를 돌린다지. 통쾌한 일이오!'
      : t.kind === 'pirates' ? '상인들이 그대 이름을 부르며 잔을 든다더구려. 잘해 주었소.'
      : t.kind === 'letter' ? '답서로구려. …흠, 좋소. 그대가 길을 잘 닦아 주었소.'
      : t.kind === 'envoy' ? (t.grade === 2 ? '이런 조건을 받아 오다니! 내 신하들 가운데도 그대만 한 사람이 없소.' : '조약을 맺고 왔구려. 수고했소. 두 나라 사이가 한결 편안해지겠소.')
      : realm.civic ? '그대가 보고 온 것을 시의회 기록에 남기겠소. 훌륭하오.'
      : '그대가 본 것을 들으니 내가 다스리는 땅이 얼마나 작은지 알겠소. 훌륭하오.';
    var pcR = t.kind === 'rescue' && G.EventShot ? await G.EventShot.princess('court_rescue', { realm: realm, name: t.who, city: G.CITY_DATA[sp.city] }) : null;   // 이벤트 샷: 돌아온 왕녀
    var guest = t.kind === 'rescue' && G.RoyalCourtship && G.RoyalCourtship.rescued(realm, t.who);
    try {
      var praise = { rescue: '그 아이를 무사히 데려왔구나!', zoo: '이런 짐승이 있다니! 당장 동물원을 짓도록 하라.',
        garden: '경 덕분에 궁궐 뜰에 온 세상의 꽃이 피겠구나.', museum: '이 귀한 유물을 모아 박물관을 세우도록 하라.',
        gallery: '이 명작들을 백성에게 보일 미술관을 세우도록 하라.', supply: '이제야 곳간이 넉넉해졌구나.',
        pirates: '뱃사람들이 비로소 마음 놓고 바다에 나서겠구나.', letter: '답서를 가져왔구나.', envoy: '두 나라가 뜻을 모았으니 참으로 다행이네.' };
      await UI.say(royal(sp, (praise[t.kind] || '경의 공이 참으로 크구나.') + ' 그간 수고가 많았다.',
        '경이 밤낮으로 애쓴 덕분에 큰 시름을 덜었어요. 그 공을 잊지 않겠어요.') || thanks, who);
      if (pcR && !guest) await UI.say(U.pick(['…해적선 선창에서 저를 꺼내 주신 분이 바로 이 제독이에요. 그 밤의 일은 평생 잊지 않을게요.', '제독, 다시 이 궁정의 바닥을 밟게 될 줄은 몰랐어요. 고마워요 — 정말로.']), G.EventShot.princessSpeaker(realm, t.who));
    } finally { if (pcR) await pcR.stop(); }
    if (guest) {
      if (S() !== s || c.task !== t) return;
      await G.RoyalCourtship.reunion(guest);
      if (S() !== s || c.task !== t) return;
    }
    c.task = null;
    await finish(sp, realm, t);
  };
  /** 박물관 왕명: 바칠 것을 하나씩 고른다 (그만두면 null). 고른 것은 소지품에서 빠지고, 박물관에 걸 기록을 돌려준다 */
  async function pickMuseum(t, who, artOnly) {
    var chosen = [];
    while (chosen.length < t.n) {
      var left = (artOnly ? galleryItems() : museumItems()).filter(function (it) { return chosen.indexOf(it) < 0; });
      if (!left.length) return null;
      var v = await UI.choose((artOnly ? '미술관에 바칠 명작' : '박물관에 바칠 것') + ' (' + (chosen.length + 1) + '/' + t.n + ')', left.map(function (it) {
        var src = itemSrc(it);
        return { value: it, icon: src ? { src: src, icon: 'chest' } : (it.mw ? (it.wk === 'sculpt' ? 'bust' : 'palette') : 'chest'),
          label: '<b>' + U.esc(R.itemName(it)) + '</b><br><small class="muted">' + (it.mw ? '명작 · ' + U.esc(G.MATE[it.by] ? G.MATE[it.by].name : '') : '발견 유물 · ' + U.esc((G.RELIC_KIND || {})[(G.RELIC[it.id] || {}).kind] || '보물')) + '</small>',
          right: U.num(itemValueOf(it)) + '닢' };
      }), { width: 760, icon: artOnly ? 'palette' : 'bust', text: '바친 것은 소지품에서 빠지고, ' + (artOnly ? '미술관' : '박물관') + '에 걸려 누구나 볼 수 있게 됩니다.' });
      if (!v) { await UI.say(royal(G.SPONSOR[t.sp], '뜻을 정하거든 다시 오게.', '마음이 정해지면 다시 들르세요.') || '서두를 것 없소. 마음이 정해지거든 다시 오시오.', who); return null; }
      chosen.push(v);
    }
    return chosen.map(function (it) {
      R.removeItemObject(it);
      return exhibitOf(it);
    });
  }
  function itemValueOf(it) {
    if (it.value) return it.value;
    if (G.RELIC && G.RELIC[it.id] && G.Disc.relicValue) return G.Disc.relicValue(it);
    var d = G.ITEM[it.id]; return d ? d.price || 0 : 0;
  }
  function itemSrc(it) {
    if (it.mw) return G.Studio && G.Studio.picture ? G.Studio.picture(it) : null;
    return G.Img && G.Img.itemSrc ? G.Img.itemSrc(it) : null;
  }
  /** 박물관에 걸 기록 (소지품이 없어져도 보이게 이름·풀이·그림 정보를 함께) */
  function exhibitOf(it) {
    var r = G.RELIC && G.RELIC[it.id], d = r && G.DISC[r.relic];
    var x = { id: it.id, name: R.itemName(it), desc: it.desc || (r && r.desc) || (G.ITEM[it.id] || {}).desc || '', value: itemValueOf(it) };
    if (it.mw) { x.mw = true; x.by = it.by; x.wk = it.wk; x.n = it.n || 0; x.y = it.y; }
    else if (d) x.disc = d.id;
    return x;
  }
  CT.exhibitOf = exhibitOf;
  CT.exhibitSrc = function (x) { return x.mw ? (G.Studio && G.Studio.picture ? G.Studio.picture(x) : null) : (G.Img && G.Img.itemSrc ? G.Img.itemSrc({ id: x.id }) : null); };
  /** 이 도시에 제독이 세운 왕립 박물관·동물원·미술관 */
  CT.buildingsAt = function (cityId) {
    var c = st(), out = [];
    Object.keys(c.museum).forEach(function (k) { var m = c.museum[k]; if (m && m.city === cityId) out.push({ kind: 'museum', realm: k, rec: m }); });
    Object.keys(c.gallery).forEach(function (k) { var g = c.gallery[k]; if (g && g.city === cityId) out.push({ kind: 'gallery', realm: k, rec: g }); });
    Object.keys(c.zoo).forEach(function (k) {
      var z = c.zooAt[k], city = z ? z.city : (G.COURT.realms[k] ? G.SPONSOR[G.COURT.realms[k].sponsors[0]].city : null);   // 옛 저장: 동물원이 선 해만 있다 — 그 나라 첫 군주의 도시
      if (city === cityId) out.push({ kind: 'zoo', realm: k, rec: z || { city: city, y: c.zoo[k], ids: null } });
    });
    return out;
  };
  /** 동물원의 동물 (옛 저장은 동물원에 쓴 동물 모두) */
  CT.zooAnimalsOf = function (rec) {
    var ids = rec && rec.ids ? rec.ids : Object.keys(st().zooUsed);
    return ids.map(function (id) { return G.DISC[id]; }).filter(function (d) { return d && !isPlant(d); });
  };

  // ================================================================ 기증 (2026-10-19)
  /* 왕립 박물관·미술관·동물원이 선 뒤에도 제독이 새로 얻은 것을 그 자리에서 기증할 수 있다.
     · 박물관: 발견 유물·명작 · 미술관: 화실·조각실의 명작 · 동물원: 새로 찾은 신기한 동물(아직 어느 동물원에도 없는 것)
     · 한 점(한 종)마다 사교 명성 B().donateSo(기본 = exhibitSo) · 그 나라 군주의 신뢰 B().donateTrust(기본 1)
     · 기록: rec.items(박물관·미술관) · rec.ids(동물원)에 더하고, 처음 문을 열 때의 수는 rec.open에 남긴다 */
  CT.zooAnimals = zooAnimals;
  CT.donatable = function (kind) { return kind === 'zoo' ? zooAnimals() : kind === 'gallery' ? galleryItems() : museumItems(); };
  function donateReward(rec, n) {
    var so = G.Fame.add('so', n * (B().donateSo != null ? B().donateSo : B().exhibitSo == null ? 25 : B().exhibitSo));
    var sp = rec && rec.sp && G.SPONSOR[rec.sp], tr = B().donateTrust == null ? 1 : B().donateTrust;
    if (sp && tr) SP().addTrust(SP().rel(sp.id), n * tr);
    return so;
  }
  CT.donateReward = donateReward;
  /** 한 점(한 종)씩 골라 기증한다 → {n, so} (그만두면 n 0) */
  CT.donate = async function (kind, realmId, curator) {
    var c = st(), s = S(), rec = kind === 'museum' ? c.museum[realmId] : kind === 'gallery' ? c.gallery[realmId] : null;
    if (kind === 'zoo') {
      rec = c.zooAt[realmId];
      if (!rec && c.zoo[realmId] != null) {   // 옛 저장: 동물원이 선 해만 있다 — 지금까지 쓴 동물을 이 동물원의 것으로
        var rm = G.COURT.realms[realmId], sp0 = rm && G.SPONSOR[rm.sponsors[0]];
        rec = c.zooAt[realmId] = { city: sp0 ? sp0.city : null, y: c.zoo[realmId], sp: sp0 ? sp0.id : null, ids: Object.keys(c.zooUsed) };
      }
      if (rec && !rec.ids) rec.ids = Object.keys(c.zooUsed);
    }
    if (!rec) return { n: 0, so: 0 };
    var place = kind === 'zoo' ? '동물원' : kind === 'gallery' ? '미술관' : '박물관', n = 0, so = 0;
    for (;;) {
      var left = CT.donatable(kind);
      if (!left.length) {
        if (!n) await UI.say(kind === 'zoo' ? '지금 이 동물원에 없는 짐승을 찾아내시면 그때 알려 주십시오. 그림과 기록을 보고 사람을 보내 데려오겠습니다.'
          : kind === 'gallery' ? '기증하실 명작이 없으시군요. 배의 화실·조각실에서 그림이나 조각이 나오면 가져와 주십시오.'
          : '기증하실 만한 것이 없으시군요. 발견한 유물이나 배의 화실·조각실에서 나온 명작을 가져와 주십시오.', curator);
        break;
      }
      var opts = left.map(function (x) {
        if (kind === 'zoo') {
          var k = G.Img && G.Img.pick ? G.Img.pick(G.Img.chain.discovery(x)) : null;
          return { value: x, icon: k ? { src: G.Img.src(k), icon: 'horse' } : 'horse',
            label: '<b>' + U.esc(x.name) + '</b><br><small class="muted">신기한 동물 · ' + U.esc(x.reg != null && G.REGIONS[x.reg] ? (G.Disc && G.Disc.regName ? G.Disc.regName(x) : G.REGIONS[x.reg]) : '먼 땅') + '</small>' };
        }
        var src = itemSrc(x);
        return { value: x, icon: src ? { src: src, icon: 'chest' } : (x.mw ? (x.wk === 'sculpt' ? 'bust' : 'palette') : 'chest'),
          label: '<b>' + U.esc(R.itemName(x)) + '</b><br><small class="muted">' + (x.mw ? '명작 · ' + U.esc(G.MATE[x.by] ? G.MATE[x.by].name : '') : '발견 유물 · ' + U.esc((G.RELIC_KIND || {})[(G.RELIC[x.id] || {}).kind] || '보물')) + '</small>',
          right: U.num(itemValueOf(x)) + '닢' };
      });
      var v = await UI.choose(place + '에 기증한다' + (n ? ' (' + n + '점 기증함)' : ''), opts, { width: 760, icon: kind === 'zoo' ? 'horse' : kind === 'gallery' ? 'palette' : 'bust',
        text: kind === 'zoo' ? '찾아낸 짐승의 그림과 기록을 넘기면 동물원이 사람을 보내 데려옵니다. 한 종마다 사교 명성이 오르고 군주의 신뢰가 쌓입니다.'
          : '기증한 것은 소지품에서 빠지고 ' + place + '에 걸려 누구나 볼 수 있게 됩니다. 돈은 받지 않지만 한 점마다 사교 명성이 오르고 군주의 신뢰가 쌓입니다.' });
      if (!v) break;
      if (kind === 'zoo') {
        if (rec.open == null) rec.open = rec.ids.length;
        c.zooUsed[v.id] = 1; rec.ids.push(v.id);
      } else {
        if (rec.open == null) rec.open = rec.items.length;
        R.removeItemObject(v); var ex = exhibitOf(v); ex.dy = s.date.y; rec.items.push(ex);
      }
      n++; var got = donateReward(rec, 1); so += got;
      rec.don = (rec.don || 0) + 1;
      var nm = kind === 'zoo' ? v.name : R.itemName(v);
      G.State.log(place + '에 「' + nm + '」' + (kind === 'zoo' ? '을(를) 알려 데려오게 했다' : '을(를) 기증했다') + (got ? ' (사교 명성 +' + got + ')' : ''));
      await UI.say(kind === 'zoo' ? U.pick(['「' + nm + '」이라니! 당장 사람을 보내겠습니다. 우리 동물원의 새 식구가 되겠군요.', '이런 짐승이 있었다니… 아이들이 얼마나 좋아할지요. 고맙습니다, 제독.'])
        : U.pick(['「' + nm + '」… 이토록 귀한 것을 내어 주시다니요. 가장 좋은 자리에 걸겠습니다.', '제독의 이름과 함께 「' + nm + '」을(를) 오래도록 보여 드리겠습니다. 고맙습니다.']) + (got ? '\n(사교 명성 +' + got + ')' : ''), curator);
    }
    if (n && G.Game.refreshHud) G.Game.refreshHud();
    return { n: n, so: so };
  };
  /** 전시실 머리말: 문을 연 때의 수와 그 뒤 기증한 수 */
  CT.recNote = function (rec, count, unit) {
    var open = rec.open != null ? rec.open : count, more = count - open;
    return open + unit + '으로 문을 열었다' + (more > 0 ? ' · 그 뒤 기증 ' + more + unit : '');
  };
  /** 보상과 서임 */
  async function finish(sp, realm, t) {
    var c = st(), s = S(), who = SP().speaker(sp), rel = SP().rel(sp.id);
    var late = t.due && today() > t.due, fame = t.fame, gold = t.gold || 0;
    if (t.kind === 'envoy' && t.grade === 2) { fame = Math.round(fame * 1.3); gold = Math.round(gold * 1.3); }
    if (late) { fame = Math.round(fame * 0.7); gold = Math.round(gold * 0.5); }
    s.player.gold += gold; fame = G.Fame.add(t.cat, fame);
    SP().addTrust(rel, B().trust); rel.done = (rel.done || 0) + 1;
    c.done = (c.done || 0) + 1;
    var n = CT.rank(realm) + 1, tt = titleObj(realm, n), home = CT.isHome(realm), me = s.player.name;
    // 이미 이 나라의 맨 위 작위 (왕명을 받은 뒤 왕녀와의 혼인으로 특진한 경우 등): 작위 대신 하사금을 더 내린다
    if (!tt) { await topReward(sp, realm, t, gold, fame, late); return; }
    c.titles[realm.id] = n; c.promotions[realm.id] = { day: s.day, rank: n }; c.lastAward = s.day;
    delete c.offers[realm.id];
    if (G.Growth) G.Growth.event('cha', 1, (tt ? tt.ko : '작위') + ' 서임 — 궁정의 예법을 몸에 익혔다');   // 작위가 오를 때마다 매력 +1 (85부터는 경험으로)
    delete c.called[realm.id]; delete c.herald[realm.id];
    G.Game.refreshHud();
    if (G.Audio) G.Audio.sfx('discover');
    if (SP().eastRuler(sp)) {
      var rankName = tt.ko + U.jx(tt.ko, '으로/로');
      await UI.say(royal(sp, me + ', 앞으로 나와 교지를 받으라.\f오늘부로 그대를 ' + rankName + ' 삼노라. 백성을 위해 힘쓰도록 하라.',
        me + ', 가까이 와서 교지를 받으세요. 오늘부터 그대를 ' + rankName + ' 삼겠어요. 백성을 위해 힘써 주세요.'), who);
    } else await UI.say(realm.civic ? '시의회에서 그대의 공을 인정했소. 오늘부로 그대를 ' + tt.ko + U.jx(tt.ko, '으로/로') + ' 임명하오. 이 임명장을 받으시오.' : line(realm,
      '무릎을 꿇으시오, ' + me + '.\f…이 칼이 그대의 어깨에 닿는 순간부터, 그대는 ' + (home ? '' : '이 나라의 ') + tt.ko + '이오. 일어나시오, ' + (tt.call || tt.ko) + '.',
      '가까이 오시오, ' + me + '.\f이 예복과 칼을 받으시오. 오늘부터 그대는 ' + tt.ko + '이오. 내 땅 어디서든 그 이름으로 대접받을 것이오.',
      '가까이 오시오, ' + me + '.\f이 교지를 받으시오. 오늘부터 그대는 ' + tt.ko + '이오.'), who);
    var courtier = CT.courtier(sp);
    if (courtier) await UI.say(line(realm,
      SP().holderName(sp) + '의 이름으로 선포합니다. ' + me + U.jx(me, '은/는') + ' 이제 ' + CT.fullName(tt, true) + '이며, 이 교서가 그 권리와 의무를 증명할 것입니다.',
      SP().holderName(sp) + '의 명에 따라 선포합니다. ' + me + U.jx(me, '은/는') + ' 오늘부터 ' + CT.fullName(tt, true) + '의 지위와 예우를 받습니다.',
      SP().holderName(sp) + '의 교지입니다. ' + me + U.jx(me, '을/를') + ' ' + CT.fullName(tt, true) + U.jx(CT.fullName(tt, true), '으로/로') + ' 삼았음을 널리 알립니다.'), courtier);
    var awarded = CT.fullName(tt, true) + (realm.civic ? ' 직함을' : '의 작위를');
    G.State.log(SP().holderName(sp) + '에게서 ' + awarded + ' 받았다. (' + kindOf(t).name + ' — 하사금 ' + U.num(gold) + '닢, ' + G.Fame.NAME[t.cat] + ' 명성 +' + fame + ')');
    var rankLabel = realm.civic ? '직함' : '작위';
    var more = n < CT.ladder(realm).length ? '<br><span class="muted">다음 ' + rankLabel + ': ' + U.esc(stepText(realm, n)) + ' — 통합 명성 ' + U.num(CT.fameNeed(n)) + '부터 · 다음 ' + taskLabel(realm) + '까지 ' + CT.waitDays(realm) + '일</span>' : '<br><span class="muted">이 나라에서 받을 수 있는 가장 높은 ' + rankLabel + '입니다.</span>';
    await UI.alert('<div class="center"><div style="font-size:17px" class="muted">' + U.esc(realm.name) + (home ? '' : ' · 명예 작위') + '</div>' +
      '<div style="font-size:34px;font-weight:800;margin:6px 0">' + U.esc(tt.ko) + '</div><div style="font-size:20px;font-style:italic">' + U.esc(tt.native) + '</div></div><br>' +
      (gold ? '하사금 금화 <b>' + U.num(gold) + '</b>닢 · ' : '') + G.Fame.NAME[t.cat] + ' 명성 <b>+' + fame + '</b> · 신뢰 +' + B().trust + (late ? '<br><span class="muted">기한을 넘겨 보상이 줄었다</span>' : '') +
      '<br>이제 유럽과 이슬람의 도시에서는 사람들이 제독을 「' + U.esc(adr(tt)) + '」' + U.jx(adr(tt), '이라/라') + ' 부르며 예를 갖춥니다.' +
      (t.kind === 'zoo' ? '<br>' + G.CITY_DATA[sp.city].name + '에 왕립 동물원이 섰습니다. 도시에 들르면 바친 동물을 볼 수 있습니다.' : '') +
      (t.kind === 'museum' ? '<br>' + G.CITY_DATA[sp.city].name + '에 왕립 박물관이 섰습니다. 도시에 들르면 바친 유물·명작을 볼 수 있습니다.' : '') +
      (t.kind === 'gallery' ? '<br>' + G.CITY_DATA[sp.city].name + '에 왕립 미술관이 섰습니다. 도시에 들르면 바친 명작을 볼 수 있습니다.' : '') +
      (t.kind === 'garden' ? '<br>' + G.CITY_DATA[sp.city].name + ' 왕궁의 왕실 정원에 바친 식물이 자랍니다. 왕궁에 들르면 「왕실 정원」에서 볼 수 있습니다.' : '') +
      (t.exSo ? '<br>제독이 바친 ' + t.exN + (t.kind === 'zoo' || t.kind === 'garden' ? '종' : '점') + U.jx(t.exN + (t.kind === 'zoo' || t.kind === 'garden' ? '종' : '점'), '이/가') + (t.kind === 'garden' ? ' 정원에 심어져' : ' 전시되어') + ' 사교 명성 <b>+' + t.exSo + '</b>' : '') + more, '서임');
    UI.toast(awarded + ' 받았다!', 'crown', 6500);
    if (G.TitleHome) await G.TitleHome.onTitle(sp, realm);
    G.Game.refreshHud();
    if (s.settings.autosave !== false && G.State.save) G.State.save(0);
  }
  async function topReward(sp, realm, t, gold, fame, late) {
    var c = st(), s = S(), who = SP().speaker(sp), cur = CT.title(realm);
    var extra = Math.max(5000, t.gold || 0);
    s.player.gold += extra;
    delete c.called[realm.id]; delete c.herald[realm.id];
    if (G.Audio) G.Audio.sfx('coin');
    await UI.say(royal(sp, '경은 이미 가장 높은 자리에 있으니 하사금으로 그 공을 치하하겠다.', '더 높은 자리가 없으니 하사금으로 그 공을 기리겠어요.') || line(realm,
      '그대는 이미 이 나라가 내릴 수 있는 가장 높은 작위를 지녔소. 더 올려 줄 자리가 없으니, 이 금고를 열어 그 공을 갚겠소.',
      '그대에게 더 줄 작위가 없구려. 대신 이 금을 받으시오. 그대의 공은 잊지 않겠소.',
      '그대는 이미 가장 높은 자리에 있소. 이 하사금으로 공을 갚겠소.'), who);
    G.State.log(SP().holderName(sp) + '에게 왕명을 아뢰었다 — 이미 ' + (cur ? CT.fullName(cur, true) : '가장 높은 작위') + '라 작위 대신 하사금 ' + U.num(gold + extra) + '닢. (' + kindOf(t).name + ', ' + G.Fame.NAME[t.cat] + ' 명성 +' + fame + ')');
    await UI.alert('<div class="center"><div style="font-size:17px" class="muted">' + U.esc(realm.name) + ' · 왕명 완수</div>' +
      (cur ? '<div style="font-size:26px;font-weight:800;margin:6px 0">' + U.esc(cur.ko) + '</div><div class="muted">이 나라에서 받을 수 있는 가장 높은 작위 — 작위는 그대로입니다</div>' : '') + '</div><br>' +
      '하사금 금화 <b>' + U.num(gold) + '</b>닢 + 작위 대신 <b>' + U.num(extra) + '</b>닢 · ' + G.Fame.NAME[t.cat] + ' 명성 <b>+' + fame + '</b> · 신뢰 +' + B().trust +
      (late ? '<br><span class="muted">기한을 넘겨 보상이 줄었다</span>' : '') +
      (t.exSo ? '<br>제독이 바친 ' + t.exN + (t.kind === 'zoo' || t.kind === 'garden' ? '종' : '점') + U.jx(t.exN + (t.kind === 'zoo' || t.kind === 'garden' ? '종' : '점'), '이/가') + (t.kind === 'garden' ? ' 정원에 심어져' : ' 전시되어') + ' 사교 명성 <b>+' + t.exSo + '</b>' : ''), '왕명');
    UI.toast('왕명을 마쳤다 — 하사금 금화 ' + U.num(gold + extra) + '닢', 'crown', 5000);
    G.Game.refreshHud();
    if (s.settings.autosave !== false && G.State.save) G.State.save(0);
  }
  function fail(t, why) {
    var c = st(), s = S(), sp = G.SPONSOR[t.sp], rel = SP().rel(t.sp);
    SP().addTrust(rel, -B().failTrust); rel.fail = (rel.fail || 0) + 1;
    G.Fame.add(t.cat, -B().failFame);
    c.wait[t.realm] = s.day + B().again;
    c.task = null;
    var label = taskLabel(G.COURT.realms[t.realm]);
    G.State.log(SP().holderName(sp) + '의 ' + label + U.jx(label, '을/를') + ' ' + (why === 'late' ? '기한 안에 해내지 못했다' : '내려놓았다') + ' — ' + t.title);
    G.Game.refreshHud();
  }

  // ================================================================ 다른 궁정에서: 친서·특사
  /** 이 군주가 맡은 친서·특사의 상대인가 */
  CT.missionAt = function (sp) { var t = st().task; return t && (t.kind === 'letter' || t.kind === 'envoy') && t.to === sp.id && !t.stage ? t : null; };
  CT.mission = async function (sp) {
    var t = CT.missionAt(sp); if (!t) return;
    var s = S(), who = SP().speaker(sp), from = G.SPONSOR[t.sp], fromName = SP().holderName(from), rel = SP().rel(sp.id);
    if (t.kind === 'letter') {
      await UI.say(from.title + ' ' + fromName + '의 친서를 가져왔습니다. 직접 전해 올리라는 분부였습니다.', SP().me(sp));
      await UI.say(royal(sp, '…' + fromName + '의 인장이 틀림없구나. 먼 길에 수고가 많았다.\f답서를 써 두었으니 그대의 군주에게 전하라.', '' + fromName + '의 인장이 맞군요. 먼 길에 고생이 많았어요.\f이 답서를 그대의 군주께 전하세요.') || '…' + fromName + '의 인장이 맞구려. 먼 길을 왔소.\f(한참 뒤) 답서를 썼소. 이것을 그대의 군주에게 전하시오. 그리고 길에서 본 것 가운데 재미있는 이야기가 있으면 다음에 들려주시오.', who);
      t.stage = 1; SP().addTrust(rel, 3);
      G.State.log(SP().holderName(sp) + '에게 ' + fromName + '의 친서를 전하고 답서를 받았다.');
      UI.toast('답서를 받았다. ' + G.CITY_DATA[from.city].name + '로 돌아가 아뢰자.', 'scroll', 5000);
      return;
    }
    if (t.retry && s.day < t.retry) { await UI.say((royal(sp, '이미 뜻을 밝혔으니 더 재촉하지 마라.', '생각할 시간이 더 필요해요.') || '그 이야기는 지난번에 끝났소. 생각이 바뀌려면 시간이 더 필요하오.') + '\n(' + (t.retry - s.day) + '일 뒤에 다시 교섭할 수 있습니다)', who); return; }
    var lang = SP().langLv(sp), sp1 = R.skill('speech'), cha = R.stat('cha'), score = 0, b = B();
    function p(base, sk, stat) { return U.clamp(base + sk * 0.15 + (stat - 50) * 0.006 + (lang - 1) * 0.06, 0.08, 0.95); }
    function pct(x) { return Math.round(x * 100) + '%'; }
    await UI.say(from.title + ' ' + fromName + '의 특사로 왔습니다. 두 나라의 우의를 글로 남기고자 합니다.', SP().me(sp));
    await UI.say(royal(sp, '특사라 하였느냐. 그대의 군주가 무엇을 바라는지 아뢰어라.', '특사로 오셨군요. 그대의 군주는 무엇을 바라나요?') || '특사라… 좋소, 들어 보겠소. 그대의 군주는 내게 무엇을 바라오?', who);
    // ① 첫인사
    var gift = 1500 + sp.pw * 700, p1 = p(0.4, sp1, cha);
    var a = await UI.ask('어떻게 말을 꺼낼까?', [
      { label: '예물을 올린다 (금화 ' + U.num(gift) + '닢)', value: 'gift' },
      { label: '격식을 갖춰 길게 인사한다 (' + pct(p1) + ')', value: 'bow' },
      { label: '곧바로 용건을 꺼낸다', value: 'go' }], SP().me(sp));
    if (a === 'gift' && s.player.gold < gift) { UI.toast('예물을 살 금화가 모자랍니다.', 'coin'); a = 'go'; }
    if (a === 'gift') { s.player.gold -= gift; score += 2; G.Game.refreshHud(); await UI.say(royal(sp, '그대의 군주가 예를 아는구나.', '참으로 귀한 선물이군요.') || '호오, 이런 것을 다. 그대의 군주는 예를 아는 사람이구려.', who); }
    else if (a === 'bow') { if (U.chance(p1)) { score += 1; await UI.say(royal(sp, '말솜씨가 제법이구나.', '참으로 말을 잘하는군요.') || '말솜씨가 좋구려. 듣기 싫지 않소.', who); } else await UI.say(royal(sp, '인사가 길다. 요지만 아뢰어라.', '인사는 그만하면 됐어요. 요점을 말하세요.') || '…인사가 길구려. 요점을 말하시오.', who); }
    else await UI.say(royal(sp, '성미가 급하구나. 그래, 말해 보라.', '마음이 급하신가 보군요. 말씀해 보세요.') || '성미가 급하구려. 뭐, 좋소.', who);
    // ② 무엇을 내세울까
    var by = G.Fame.sync(), p2a = p(0.3 + Math.min(0.2, by.tr / 60000), R.skill('acct'), cha), p2b = p(0.3 + Math.min(0.2, by.bt / 60000), sp1, R.stat('mar')), p2c = p(0.35, sp1, cha);
    var v2 = await UI.ask('무엇을 내세울까?', [
      { label: '두 나라가 교역으로 얻을 이익을 셈해 보인다 (' + pct(p2a) + ')', value: 'a' },
      { label: '함께 맞설 적이 있음을 일깨운다 (' + pct(p2b) + ')', value: 'b' },
      { label: '두 군주의 오랜 우의를 말한다 (' + pct(p2c) + ')', value: 'c' }], SP().me(sp));
    var ok2 = U.chance(v2 === 'a' ? p2a : v2 === 'b' ? p2b : p2c);
    if (ok2) { score += 2; await UI.say(royal(sp, v2 === 'a' ? '셈이 맞는구나. 조정에서도 같은 말이 나왔지.' : v2 === 'b' ? '옳은 말이네. 함께 맞서면 든든하겠지.' : '그대의 군주도 같은 뜻이라니 반갑구나.', '그대의 말에 일리가 있군요. 두 나라에 다행한 일이에요.') || (v2 === 'a' ? '…셈이 맞구려. 내 재무관도 같은 말을 하더이다.' : v2 === 'b' ? '그 말은 옳소. 적의 적은 벗이지.' : '그대의 군주가 그리 생각한다니 반가운 일이오.'), who); }
    else await UI.say(royal(sp, v2 === 'a' ? '그 셈으로 이득을 보는 것은 그대들뿐이 아니냐?' : v2 === 'b' ? '누구를 적으로 삼을지는 내가 정한다.' : '말뿐인 우의가 무슨 소용이겠느냐.', '말은 그럴듯하군요. 허나 우리에게 무슨 이득이 있나요?') || (v2 === 'a' ? '그 셈은 그대들에게만 좋은 셈이 아니오?' : v2 === 'b' ? '내 적은 내가 정하오.' : '말은 듣기 좋구려. 허나 말뿐이라면 곤란하오.'), who);
    // ③ 마무리
    var p3 = p(0.35, sp1, cha);
    var v3 = await UI.ask('조약문의 마지막 조항을 두고 맞서고 있다.', [
      { label: '한 걸음 물러나 조약을 맺는다', value: 'yield' },
      { label: '끝까지 버틴다 (' + pct(p3) + ' — 깨질 수도 있다)', value: 'hold' }], SP().me(sp));
    if (v3 === 'yield') score += 1; else score += U.chance(p3) ? 3 : -2;
    if (G.Growth) G.Growth.persuade(score >= 2, score >= 2 ? '설득 경험 — ' + SP().holderName(sp) + U.jx(SP().holderName(sp), '과/와') + '의 조약' : null);
    if (score >= 2) {
      t.stage = 1; t.grade = score >= 5 ? 2 : 1; SP().addTrust(rel, 5);
      await UI.say(royal(sp, '좋다. 그대의 뜻을 받아들여 조약문에 인장을 찍겠다.', '두 나라가 뜻을 모았으니 기꺼이 인장을 찍겠어요.') || (t.grade === 2 ? '…졌소. 그대 같은 사람을 특사로 보낸 그대의 군주가 부럽구려. 조약문에 인장을 찍겠소.' : '좋소. 이 정도면 두 나라 모두 체면이 서겠지. 인장을 찍겠소.'), who);
      G.State.log(SP().holderName(sp) + U.jx(SP().holderName(sp), '과/와') + ' ' + fromName + '의 우호 조약을 맺었다.' + (t.grade === 2 ? ' (크게 유리한 조건)' : ''));
      UI.toast('조약을 맺었다. ' + G.CITY_DATA[from.city].name + '로 돌아가 아뢰자.', 'handshake', 5000);
    } else {
      t.retry = s.day + b.envoyRetry;
      await UI.say(royal(sp, '오늘은 뜻이 맞지 않는구나. 이만 물러가라.', '오늘은 더 이야기해도 소용없겠군요. 이만 물러가세요.') || '이야기는 여기까지 하겠소. 오늘은 뜻이 맞지 않는구려.', who);
      UI.toast('교섭이 깨졌다. ' + b.envoyRetry + '일 뒤에 다시 교섭할 수 있다.', 'handshake', 5000);
    }
  };

  // ================================================================ 왕궁 메뉴·들어설 때
  /** 왕궁 메뉴에 끼워 넣을 줄 */
  CT.palaceItems = function (sp) {
    var realm = CT.realmOf(sp), out = [], t = st().task;
    var m = CT.missionAt(sp);
    if (m) out.push({ label: m.kind === 'letter' ? '친서를 올린다' : '특사로서 교섭한다', icon: m.kind === 'letter' ? 'scroll' : 'handshake', sub: G.SPONSOR[m.sp].title + '의 왕명', onClick: function () { return CT.mission(sp); } });
    if (realm) {
      var sub = '', dim = false, label = taskLabel(realm);
      if (t && t.sp === sp.id) sub = CT.progress(t).done ? '아뢸 수 있다' : '수행 중';
      else if (CT.pending(sp) && !t) sub = CT.isHome(realm) ? '부르심' : '명예 작위';
      else { var tt = CT.title(realm), wait = CT.rank(realm) < CT.ladder(realm).length ? CT.waitDays(realm) : 0; sub = wait ? '다음 ' + label + '까지 ' + wait + '일' : tt ? tt.ko : ''; dim = true; }
      out.push({ label: label, icon: 'crown', sub: sub, dim: dim, onClick: function () { return CT.audience(sp); } });
      if (realm.civic) return out;
      if (G.Garden) out.push(G.Garden.menuItem(sp, realm));   // 왕궁 안의 왕실 정원 — 식물을 바치는 곳 (js/city/garden.js)
      var visit = G.RoyalCourtship && G.RoyalCourtship.palaceItem(sp, realm);
      if (visit) out.push(visit);
      var held = CT.marques().filter(function (x) { return x.realm === realm; }).length + CT.exempts().filter(function (x) { return x.realm === realm; }).length;
      out.push({ label: '특허장', icon: 'seal', sub: CT.rank(realm) ? (held ? '가진 것 ' + held + '장' : '사략허가장 · 면세증') : '작위 필요', dim: !CT.rank(realm), onClick: function () { return CT.charters(sp); } });
    }
    return out;
  };
  /** 알현 인사 뒤: 부름이 있으면(다른 나라는 이 단계에서 처음 알현했을 때) 군주가 먼저 말을 꺼낸다 */
  CT.onEnter = async function (sp) {
    var realm = CT.realmOf(sp); if (!realm) return;
    var c = st(), t = c.task;
    if (t && t.sp === sp.id && CT.progress(t).done) return CT.report(sp);
    if (t || !CT.pending(sp)) return;
    if (!CT.isHome(realm) && c.seen[realm.id] === CT.level()) return;   // 다른 나라: 한 단계에 한 번만 먼저 꺼낸다 (그 뒤로는 메뉴의 「왕명」)
    return CT.audience(sp, true);
  };
  /** 도시에 들어설 때: 제 나라 수도면 왕실 전령이 부름을 전한다 */
  CT.arrival = async function (c) {
    var sp = homeSponsor(); if (!sp || sp.city !== c.id) return;
    var cs = st(), realm = CT.realmOf(sp), lv = CT.level();
    var t = cs.task;
    if (t && t.sp === sp.id && CT.progress(t).done) { UI.toast(SP().holderName(sp) + (realm && realm.civic ? '에게 의뢰 완료를 보고할 수 있습니다.' : '에게 왕명을 마쳤다고 아뢸 수 있습니다.'), 'crown', 5000); return; }
    if (t || !CT.pending(sp) || cs.herald[realm.id] === lv) return;
    cs.herald[realm.id] = lv; cs.called[realm.id] = lv;
    var C = G.Scenes.city, who = C.npc('herald', realm.civic ? '시의회 전령' : '왕실 전령');
    var call = realm.civic ? '시의회에서 맡길 일이 있습니다. ' + sp.place + '로 와 주십시오.' : SP().holderName(sp) + ' ' + SP().honor(sp) + '께서 제독을 부르십니다. 왕궁으로 드시어 알현하라는 분부입니다.';
    await C.say(who, S().player.name + ' 제독이십니까? 한참을 찾았습니다!\f' + call);
  };
  /** 날마다: 부름의 소식, 왕명의 기한 */
  function transferCourt(t, field, realm, out) {
    var old = G.SPONSOR[t[field]], cities = G.CITY_DATA;
    function open(sp) { return sp && CT.realmOf(sp) && cities[sp.city] && R.cityExists(cities[sp.city]) && SP().present(sp); }
    if (open(old)) return true;
    var next = realm && realm.sponsors.map(function (id) { return G.SPONSOR[id]; }).find(open);
    if (!next) return false;
    t[field] = next.id;
    var msg = '왕명 「' + t.title + '」의 ' + (field === 'sp' ? '보고처' : '방문처') + '가 ' + U.j(cities[next.city].name, '으로/로') + ' 옮겨졌다. 새 담당자는 ' + SP().holderName(next) + '이다.';
    out.push({ icon: 'crown', text: msg }); G.State.log(msg);
    return true;
  }
  CT.daily = function () {
    var s = S(), out = [], c = st(), t = c.task;
    papersDaily(out);
    if (t) {
      var issuer = G.SPONSOR[t.sp], destination = G.SPONSOR[t.to];
      if (t.issuedAt == null && issuer) t.issuedAt = issuer.city;
      if (!t.issuedBy && issuer) t.issuedBy = SP().holderName(issuer);
      var fromOpen = transferCourt(t, 'sp', G.COURT.realms[t.realm], out);
      var destOpen = (t.kind !== 'letter' && t.kind !== 'envoy') || t.stage ||
        transferCourt(t, 'to', destination && G.COURT.realms[G.COURT.bySponsor[destination.id]], out);
      if (!fromOpen || !destOpen) {
        var closed = (!fromOpen ? '왕명을 내린 궁정' : '찾아갈 궁정') + '을 이을 곳이 없어 왕명이 거두어졌다 — ' + t.title;
        c.task = t = null; out.push({ icon: 'crown', text: closed }); G.State.log(closed);
      }
    }
    if (t && today() > t.due && !CT.progress(t).done && !t.lateTold) {
      t.lateTold = true;
      var spT = G.SPONSOR[t.sp];
      var realmT = G.COURT.realms[t.realm];
      out.push({ icon: 'hourglass', text: SP().holderName(spT) + '의 ' + taskLabel(realmT) + ' 기한이 지났다 — ' + t.title + (realmT && realmT.civic ? '. 시의회의 신뢰가 떨어졌다.' : '. 군주의 신뢰가 떨어졌다.') });
      fail(t, 'late');
    }
    // 왕명을 내린 궁정·찾아갈 궁정·칠 나라가 사라졌으면 왕명을 거둔다 (벌은 없다)
    t = c.task;
    if (t) {
      var gone = t.kind === 'capture' && t.got < t.n && s.date.d === 1 && !G.CITY_DATA.some(function (x) { return x && x.port && R.cityExists(x) && R.cityOwner(x) === t.nation; }) ? t.nation + U.jx(t.nation, '이/가') + ' 바다에서 사라져' : '';
      if (gone) {
        c.task = null;
        out.push({ icon: 'crown', text: gone + ' 왕명이 거두어졌다 — ' + t.title });
        G.State.log(gone + ' 왕명이 거두어졌다 — ' + t.title);
      }
    }
    var sp = homeSponsor();
    if (sp && !c.task && CT.pending(sp)) {
      var realm = CT.realmOf(sp), lv = CT.level();
      if (c.called[realm.id] !== lv) {
        c.called[realm.id] = lv;
        var place = G.CITY_DATA[sp.city].name + ' ' + (realm.civic ? sp.place : '왕궁');
        var msg = (realm.civic ? place + '에 찾아오라는 전갈이 왔다.' : SP().holderName(sp) + ' ' + SP().honor(sp) + '께서 제독을 부르신다 — ' + place + '으로 알현하러 오라는 전갈이다.') + ' (통합 명성 ' + U.num(s.player.fame) + ')';
        out.push({ icon: 'crown', text: msg, history: true, historyType: 'player' });
        G.State.log(msg);
      }
    }
    return out;
  };

  // ================================================================ 특허장: 사략허가장·면세증
  function PP() { return B().papers || { marqueFee: 6000, marqueYears: 2, bounty: 500, bountyFame: 10, marqueSpawn: 0.12, pirateCut: 0.8, exemptFee: 12000, exemptYears: 1, duty: 0.08, rankCut: 0.05 }; }
  function papers() { var c = st(); if (!c.papers) c.papers = {}; if (!c.papers.marque) c.papers.marque = {}; if (!c.papers.exempt) c.papers.exempt = {}; return c.papers; }
  function dateOfNum(n) { return { y: Math.floor(n / 10000), m: Math.floor(n / 100) % 100, d: n % 100 }; }
  /** 지금 쓸 수 있는 사략허가장: [{realm, nation, until}] */
  CT.marques = function () {
    if (!S()) return [];
    var mq = papers().marque, now = today();
    return Object.keys(mq).filter(function (k) { return G.COURT.realms[k] && mq[k].until >= now; }).map(function (k) { return { realm: G.COURT.realms[k], nation: mq[k].nation, until: mq[k].until }; });
  };
  /** 사략선장인가: 기한이 남은 사략허가장을 하나라도 지녔다 — 나라가 허락한 해적 */
  CT.privateer = function () { return CT.marques().length > 0; };
  function pirateCut() { var v = PP().pirateCut; return U.clamp(v != null ? v : 0.8, 0, 1); }
  /** 해적이 나타나 덤비는 빈도에 곱하는 값 (js/scenes/sea.js spawnNpcs) — 사략선장이면 1 − pirateCut (기본 0.2 = 80% 줄어듦) */
  CT.pirateK = function () { return CT.privateer() ? 1 - pirateCut() : 1; };
  CT.pirateCutPct = function () { return Math.round(pirateCut() * 100); };
  CT.marqueFor = function (nation) { return nation ? CT.marques().filter(function (m) { return m.nation === nation; })[0] || null : null; };
  /** 지금 쓸 수 있는 면세증: [{realm, until}] */
  CT.exempts = function () {
    if (!S()) return [];
    var ex = papers().exempt, now = today();
    return Object.keys(ex).filter(function (k) { return G.COURT.realms[k] && ex[k] >= now; }).map(function (k) { return { realm: G.COURT.realms[k], until: ex[k] }; });
  };
  /** 이 도시 교역소에서 면세증으로 덜어지는 관세 (0이면 없음) — 사는 값 ×(1−값), 들여온 물건 파는 값 ×(1+값) */
  CT.duty = function (c) {
    if (!c || !S() || !S().court || !S().court.papers) return 0;
    var own = R.cityOwner(c);
    return CT.exempts().some(function (e) { return e.realm.lands.indexOf(own) >= 0; }) ? PP().duty : 0;
  };
  function paperFee(base, realm) { var t = CT.title(realm); return Math.round(base * Math.max(0.5, 1 - PP().rankCut * (t ? t.w : 0)) / 100) * 100; }
  /** 왕궁 메뉴 「특허장」: 사략허가장·면세증을 받는다 (그 나라의 작위가 있어야 한다) */
  CT.charters = async function (sp) {
    var realm = CT.realmOf(sp); if (!realm) return;
    var s = S(), who = SP().speaker(sp), pp = PP(), pa = papers(), tt = CT.title(realm);
    if (!tt) { await UI.say(royal(sp, '먼저 명을 받들어 공을 세워라. 벼슬을 받은 뒤에 다시 청하도록 하라.', '먼저 공을 세워 벼슬을 받은 뒤에 청하세요.') || '특허장은 내 사람에게만 내리는 것이오. 먼저 내가 맡기는 일을 해내고 작위를 받으시오.', who); return; }
    await UI.say(royal(sp, '경은 무슨 일로 어전에 들었는가? 청이 있거든 아뢰어라.', '경이 청할 것이 있다지요? 들어 볼까요?') || line(realm, tt.ko + ' ' + s.player.name + ', 무엇을 청하러 왔소? 내 인장이 필요한 일이라면 말해 보시오.', tt.ko + ' ' + s.player.name + ', 무엇을 청하러 왔소? 내 투그라가 필요한 일이라면 말해 보시오.', tt.ko + ' ' + s.player.name + ', 무엇을 청하러 왔소?'), who);
    for (;;) {
      var mq = pa.marque[realm.id], mqOn = mq && mq.until >= today(), exOn = pa.exempt[realm.id] && pa.exempt[realm.id] >= today();
      var foes = foesNow(realm), mFee = paperFee(pp.marqueFee, realm), eFee = paperFee(pp.exemptFee, realm);
      var v = await UI.choose('특허장 — ' + SP().holderName(sp), [
        { value: { kind: 'marque' }, icon: 'sword', label: '<b>사략허가장</b><br><small class="muted">' + (foes.length ? '적국 하나를 정해 ' + pp.marqueYears + '년 — 그 나라 배를 쳐도 악명이 오르지 않고, 한 척마다 포상금 ' + U.num(pp.bounty) + '닢·전투 명성 +' + G.Fame.mul('bt', pp.bountyFame) + ' · 사략선장이 되어 해적의 습격 −' + CT.pirateCutPct() + '%' : '지금은 이 나라가 싸우는 나라가 없다') + (mqOn ? ' · 지금: ' + U.esc(mq.nation) + ' (' + U.fmtDate(dateOfNum(mq.until)) + '까지)' : '') + '</small>', right: U.num(mFee) + '닢' },
        { value: { kind: 'exempt' }, icon: 'seal', label: '<b>면세증</b><br><small class="muted">' + pp.exemptYears + '년 — ' + U.esc(realm.name) + '의 항구 교역소에서 사는 값 −' + Math.round(pp.duty * 100) + '%, 들여온 물건 파는 값 +' + Math.round(pp.duty * 100) + '%' + (exOn ? ' · 지금: ' + U.fmtDate(dateOfNum(pa.exempt[realm.id])) + '까지' : '') + '</small>', right: U.num(eFee) + '닢' }
      ], { width: 860, icon: 'seal', text: '작위가 높을수록 값이 쌉니다. 이미 가진 특허장을 다시 받으면 기한이 오늘부터 새로 잡힙니다. 소지금 ' + U.num(s.player.gold) + '닢' });
      if (!v) return;
      if (v.kind === 'marque') {
        if (!foes.length) { await UI.say(royal(sp, '지금은 적국이 없다. 태평한 세상이 좋은 것 아니겠느냐.', '지금은 적국이 없어요. 참으로 다행한 일이지요.') || '지금은 칼을 겨눌 나라가 없소. 평화는 좋은 것이지.', who); continue; }
        var nat = await UI.choose('어느 나라의 배를 칠 것인가', foes.map(function (f) { return { value: { kind: 'nation', nation: f }, icon: 'flag', label: U.esc(f), right: G.Hostile ? '적대 ' + G.Hostile.get(f) : '' }; }),
          { width: 520, icon: 'sword', text: '사략허가장에는 한 나라만 적습니다. 그 나라의 적대는 예전대로 오릅니다(사략함대가 제독을 쫓을 수 있습니다).' });
        if (!nat) continue;
        if (s.player.gold < mFee) { UI.toast('금화가 모자랍니다. (' + U.num(mFee) + '닢)', 'coin'); continue; }
        var wasPriv = CT.privateer();
        s.player.gold -= mFee;
        pa.marque[realm.id] = { nation: nat.nation, until: U.dateNum(U.addDays(s.date, Math.round(pp.marqueYears * 365))) };
        await UI.say(royal(sp, '' + nat.nation + '의 깃발을 단 배에 한해 허락하겠다. 그 밖의 배를 건드리면 해적으로 다스릴 것이니 명심하라.', '' + nat.nation + '의 배에만 허락한 일이에요. 그 밖의 배를 건드리면 해적으로 다스리겠어요.') || nat.nation + '의 깃발을 단 배라면 상선이든 군함이든 그대의 것이오. 다만 그 밖의 배에 손을 대면 그대는 그저 해적일 뿐이오. 명심하시오.', who);
        G.State.log(SP().holderName(sp) + '에게서 ' + nat.nation + '에 대한 사략허가장을 받았다. (' + U.fmtDate(dateOfNum(pa.marque[realm.id].until)) + '까지, ' + U.num(mFee) + '닢)');
        UI.toast('사략허가장을 받았다 — ' + nat.nation + ' · ' + U.fmtDate(dateOfNum(pa.marque[realm.id].until)) + '까지', 'sword', 5500);
        if (G.Game.refreshHud) G.Game.refreshHud();   // 윗줄 직위에 「사략선장」
        if (!wasPriv) {
          G.State.log('사략선장이 되었다 — 바다의 해적들이 같은 패로 여겨 덤비는 일이 ' + CT.pirateCutPct() + '% 줄어든다.');
          UI.toast('사략선장이 되었다 — 해적들이 같은 패로 여긴다 · 해적의 습격 −' + CT.pirateCutPct() + '%', 'skull', 6500);
          await UI.say(U.pick(['제독, 이제 우리도 깃발 아래 칼을 찬 사람들입니다. 바다의 해적 놈들도 같은 패라며 웬만해선 건드리지 않겠지요.', '사략선장이라… 소문은 빨리 돕니다, 제독. 해적들도 허가장 든 배는 피해 갑니다. 저들 사이에서도 체면이란 게 있거든요.']), G.Scenes.mateSpeaker('first'));
        }
      } else {
        if (G.Glory && G.Glory.noDispense && G.Glory.noDispense(realm)) { await UI.say(G.Glory.dispenseLine(), who); continue; }   // 권리장전(1689) — 면제권이 사라졌다 (js/systems/glory.js)
        if (s.player.gold < eFee) { UI.toast('금화가 모자랍니다. (' + U.num(eFee) + '닢)', 'coin'); continue; }
        s.player.gold -= eFee; G.Game.refreshHud();
        pa.exempt[realm.id] = U.dateNum(U.addDays(s.date, Math.round(pp.exemptYears * 365)));
        await UI.say(royal(sp, '이 문서를 세관에 보이라. 이 나라 항구에서는 경의 짐에 관세를 물리지 않을 것이다.', '이 문서를 세관에 보이세요. 이 나라 항구에서는 그대의 관세를 면해 주겠어요.') || '이 문서를 세관에 보이시오. 내 항구에서는 누구도 그대의 짐에 관세를 매기지 못할 것이오.', who);
        G.State.log(SP().holderName(sp) + '에게서 ' + realm.name + '의 면세증을 받았다. (' + U.fmtDate(dateOfNum(pa.exempt[realm.id])) + '까지, ' + U.num(eFee) + '닢)');
        UI.toast(realm.name + '의 면세증을 받았다 — ' + U.fmtDate(dateOfNum(pa.exempt[realm.id])) + '까지', 'seal', 5500);
      }
    }
  };
  /** 기한이 끝난 특허장을 알리고 치운다 (CT.daily) */
  function papersDaily(out) {
    var c = S().court; if (!c || !c.papers) return;
    var now = today(), pa = papers();
    var wasPriv = Object.keys(pa.marque).length > 0;   // 오늘 아침까지 지니고 있던 허가장 (기한이 막 지난 것 포함)
    Object.keys(pa.marque).forEach(function (k) { if (pa.marque[k].until < now) { out.push({ icon: 'sword', text: (G.COURT.realms[k] ? G.COURT.realms[k].name : k) + '의 사략허가장(' + pa.marque[k].nation + ') 기한이 끝났다.' }); delete pa.marque[k]; } });
    if (wasPriv && !CT.privateer()) {   // 마지막 허가장이 끝났다 — 다시 여느 배
      out.push({ icon: 'skull', text: '이제 사략선장이 아니다 — 해적들이 다시 예전처럼 노린다.', history: true, historyType: 'player' });
      if (G.Game.refreshHud) G.Game.refreshHud();
    }
    Object.keys(pa.exempt).forEach(function (k) { if (pa.exempt[k] < now) { out.push({ icon: 'seal', text: (G.COURT.realms[k] ? G.COURT.realms[k].name : k) + '의 면세증 기한이 끝났다.' }); delete pa.exempt[k]; } });
  }
  /** 수첩: 가진 특허장 */
  CT.papersHtml = function () {
    var a = CT.marques().map(function (m) { return '<span class="tag" title="그 나라 배를 쳐도 악명이 오르지 않고 한 척마다 포상금 · 사략선장 — 해적의 습격 −' + CT.pirateCutPct() + '%">사략허가장 — ' + U.esc(m.realm.name) + ' → ' + U.esc(m.nation) + ' (' + U.fmtDate(dateOfNum(m.until)) + '까지)</span>'; })
      .concat(CT.exempts().map(function (e) { return '<span class="tag" title="그 나라 항구 교역소에서 사는 값 −' + Math.round(PP().duty * 100) + '%, 들여온 물건 파는 값 +' + Math.round(PP().duty * 100) + '%">면세증 — ' + U.esc(e.realm.name) + ' (' + U.fmtDate(dateOfNum(e.until)) + '까지)</span>'; }));
    return a.join(' ');
  };

  // ================================================================ 바다: 나포·구출
  /** 왕명으로 치는 배인가 (악명이 오르지 않는다) */
  CT.lawful = function (npc) { var t = st().task; if (!npc || npc.kind === 'pirate') return false; return !!(t && t.kind === 'capture' && npc.nation === t.nation) || !!CT.marqueFor(npc.nation); };
  /** sea.js spawnNpcs: 왕명과 얽힌 배를 내보낸다 (없으면 null) */
  CT.spawn = function (npcs) { return spawnTask(npcs) || spawnMarque(npcs); };
  /** 사략허가장: 겨눈 나라의 항구 가까운 바다에 그 나라 배가 나타난다 */
  function spawnMarque(npcs) {
    var s = S(), l = s.loc, b = B(), pp = PP(); if (!G.Ships || npcs.length >= 4) return null;
    var ms = CT.marques().filter(function (m) {
      return !npcs.some(function (n) { return n.nation === m.nation && n.kind !== 'pirate'; }) &&
        G.CITY_DATA.some(function (c) { return c.port && R.cityExists(c) && R.cityOwner(c) === m.nation && G.Geo.dist(l.lon, l.lat, c.lon, c.lat) < b.warNear; });
    });
    if (!ms.length || !U.chance(pp.marqueSpawn)) return null;
    var m = ms[Math.floor(U.rand() * ms.length)];
    for (var i = 0; i < 10; i++) {
      var ang = U.rf(0, Math.PI * 2), dist = U.rf(2.5, 5), lon = l.lon + Math.cos(ang) * dist, lat = l.lat + Math.sin(ang) * dist;
      if (!G.Geo.isSea(lon, lat, 1)) continue;
      var kind = U.chance(0.7) ? 'merchant' : 'navy', n = U.ri(1, 3), z = G.Ships.zone(lon, lat), K = Math.min(1, s.player.fame / ((G.BALANCE && G.BALANCE.pirateFame) || 4000)) * 0.8;
      var npc = { id: 'court_' + Math.random().toString(36).slice(2), kind: kind, court: 'marque', nation: m.nation, lon: lon, lat: lat, heading: U.rf(0, 6.28), n: n, K: K,
        spd: U.rf(0.9, 1.3), life: U.ri(8, 14), hostile: false, zone: z, ships: G.Ships.enemyTypes(kind, z, m.nation, n, K, s.date.y) };
      if (G.SeaFolk) G.SeaFolk.decorate(npc, npcs);
      return npc;
    }
    return null;
  }
  function spawnTask(npcs) {
    var s = S(), t = st().task, l = s.loc, b = B(); if (!t || !G.Ships) return null;
    function place(minD, maxD) {
      for (var i = 0; i < 10; i++) {
        var ang = U.rf(0, Math.PI * 2), dist = U.rf(minD, maxD), lon = l.lon + Math.cos(ang) * dist, lat = l.lat + Math.sin(ang) * dist;
        if (G.Geo.isSea(lon, lat, 1)) return { lon: lon, lat: lat };
      }
      return null;
    }
    if (t.kind === 'rescue' && !t.stage) {
      var den = G.CITY_DATA[t.den], dk = den.dock || [den.lat, den.lon];
      if (G.Geo.dist(l.lon, l.lat, dk[1], dk[0]) > b.denNear || npcs.some(function (n) { return n.court === 'rescue'; }) || (t.cd && s.day < t.cd)) return null;
      var p = place(1.2, 2.2); if (!p) return null;
      var zone = G.Ships.zone(p.lon, p.lat), K = Math.min(1, 0.45 + 0.08 * (st().titles[t.realm] || 0));
      t.cd = s.day + 2;
      UI.toast('수평선에 해적단의 검은 돛이 보인다 — ' + t.who + U.jx(t.who, '을/를') + ' 붙잡아 간 놈들이다!', 'skull', 5200);
      return { id: 'court_' + Math.random().toString(36).slice(2), kind: 'pirate', court: 'rescue', lon: p.lon, lat: p.lat, heading: Math.atan2(l.lat - p.lat, G.Geo.wrapLon(l.lon - p.lon)), n: t.ships, K: K,
        spd: U.rf(1.0, 1.3), life: 20, hostile: true, zone: zone, ships: G.Ships.enemyTypes('pirate', zone, null, t.ships, K, s.date.y) };
    }
    if (t.kind === 'capture' && t.got < t.n) {
      if (npcs.length >= 4 || npcs.some(function (n) { return n.nation === t.nation && n.kind !== 'pirate'; }) || !U.chance(b.warSpawn)) return null;
      var near = G.CITY_DATA.some(function (c) { return c.port && R.cityExists(c) && R.cityOwner(c) === t.nation && G.Geo.dist(l.lon, l.lat, c.lon, c.lat) < b.warNear; });
      if (!near) return null;
      var q = place(2.5, 5); if (!q) return null;
      var kind = U.chance(0.6) ? 'merchant' : 'navy', n = U.ri(1, 3), z2 = G.Ships.zone(q.lon, q.lat), K2 = Math.min(1, s.player.fame / ((G.BALANCE && G.BALANCE.pirateFame) || 4000)) * 0.8;
      var npc = { id: 'court_' + Math.random().toString(36).slice(2), kind: kind, court: 'capture', nation: t.nation, lon: q.lon, lat: q.lat, heading: U.rf(0, 6.28), n: n, K: K2,
        spd: U.rf(0.9, 1.3), life: U.ri(8, 14), hostile: false, zone: z2, ships: G.Ships.enemyTypes(kind, z2, t.nation, n, K2, s.date.y) };
      if (G.SeaFolk) G.SeaFolk.decorate(npc, npcs);
      return npc;
    }
    return null;
  }
  /** sea.js encounter: 왕녀를 붙잡아 간 해적단을 만났을 때의 말 */
  CT.encounterText = function (n) {
    var t = st().task; if (!t || n.court !== 'rescue' || t.kind !== 'rescue') return '';
    return '제독! 저 검은 돛 — ' + t.who + U.jx(t.who, '을/를') + ' 붙잡아 간 해적단입니다! ' + n.n + '척입니다. 쳐부수고 구해 내야 합니다!';
  };
  /** battle.js finish: 이긴 해전을 왕명에 적는다 */
  CT.afterBattle = function (npc, res, ships, lines) {
    if (res !== 'win' || !npc) return;
    var beaten = (ships || []).filter(function (x) { return x.side === 'en' && (x.sunk || x.captured); }).length;
    // 사략허가장: 겨눈 나라의 배를 꺾으면 한 척마다 포상금과 전투 명성
    var mq = npc.kind !== 'pirate' && CT.marqueFor(npc.nation);
    if (mq && beaten) {
      var pp = PP(), bg = beaten * pp.bounty, bf = beaten * pp.bountyFame;
      S().player.gold += bg; bf = G.Fame.add('bt', bf);
      if (lines) lines.push('사략 포상금 금화 ' + U.num(bg) + '닢 · 전투 명성 +' + bf + ' <span class="muted">(' + U.esc(mq.realm.name) + '의 사략허가장 — ' + U.esc(npc.nation) + ' 배 ' + beaten + '척)</span>');
    }
    var t = st().task; if (!t) return;
    if (t.kind === 'rescue' && npc.court === 'rescue' && !t.stage) {
      t.stage = 1;
      var m = '해적선의 선창에 갇혀 있던 ' + t.who + U.jx(t.who, '을/를') + ' 구해 냈다! 「…고맙습니다, 제독. 이 은혜는 잊지 않겠어요.」';
      if (lines) lines.push('<b>' + U.esc(m) + '</b>');
      G.State.log(t.who + U.jx(t.who, '을/를') + ' 해적에게서 구해 냈다.');
      UI.toast(t.who + U.jx(t.who, '을/를') + ' 배에 모셨다. ' + G.CITY_DATA[G.SPONSOR[t.sp].city].name + '로 돌아가자.', 'crown', 6000);
    } else if (t.kind === 'capture' && npc.kind !== 'pirate' && npc.nation === t.nation && beaten && t.got < t.n) {
      t.got = Math.min(t.n, t.got + beaten);
      if (lines) lines.push('왕명 — ' + t.nation + ' 배 ' + t.got + '/' + t.n + '척' + (t.got >= t.n ? ' <b>다 해냈다. 돌아가 아뢰자.</b>' : ''));
    } else if (t.kind === 'pirates' && npc.kind === 'pirate' && beaten && t.got < t.n) {
      t.got = Math.min(t.n, t.got + beaten);
      if (lines) lines.push(taskLabel(G.COURT.realms[t.realm]) + ' — 해적선 ' + t.got + '/' + t.n + '척' + (t.got >= t.n ? ' <b>다 해냈다. 돌아가 아뢰자.</b>' : ''));
    }
  };

  // ================================================================ 수첩
  /** 제독 쪽: 가진 작위 */
  CT.titlesHtml = function () {
    var ts = CT.titles(), realm = G.COURT.realms[S().player.nation];
    if (!ts.length) return '<span class="muted">없음 — 통합 명성 ' + U.num(CT.fameNeed(0)) + '부터 ' + (realm && realm.civic && CT.isHome(realm) ? '암스테르담 시의회의 의뢰를 받을 수 있다' : '국왕이 부른다') + '</span>';
    return ts.map(function (t) { return '<span class="tag" title="' + U.esc(t.realm.name) + (t.home ? '' : ' · 명예 작위') + '">' + U.esc(CT.fullName(t, true)) + '</span>'; }).join(' ');
  };
  /** 계약·의뢰 쪽: 맡은 왕명 */
  CT.taskHtml = function () {
    var c = st(), t = c.task, hs = t ? null : homeSponsor();
    var realm = t ? G.COURT.realms[t.realm] : CT.realmOf(hs), label = taskLabel(realm);
    var html = '<div class="sep"></div><h4 style="margin:0 0 8px">' + label + '</h4>';
    if (t) {
      var sp = G.SPONSOR[t.sp], p = CT.progress(t), left = CT.remain(t), next = titleObj(realm, CT.rank(realm) + 1);
      html += '<div class="kv"><div>현재 보고처</div><div>' + SP().holderName(sp) + ' (' + sp.title + ', ' + G.CITY_DATA[sp.city].name + ')</div>' +
        (t.issuedAt != null && G.CITY_DATA[t.issuedAt] ? '<div>' + label + U.jx(label, '을/를') + ' 받은 곳</div><div>' + U.esc(G.CITY_DATA[t.issuedAt].name) + (t.issuedBy ? ' · ' + U.esc(t.issuedBy) : '') + '</div>' : '') +
        '<div>' + label + '</div><div><b>' + U.esc(t.title) + '</b> <span class="tag">' + kindOf(t).name + '</span></div>' +
        '<div>상태</div><div>' + (p.done ? '<span class="good-text">' + U.esc(p.text) + ' — 돌아가 아뢰십시오</span>' : U.esc(p.text)) + '</div>' +
        '<div>기한</div><div>' + U.fmtDate(CT.dueDate(t)) + (left < 0 ? ' <span class="warn-text">(지남)</span>' : ' (남은 ' + left + '일)') + '</div>' +
        '<div>보상</div><div>' + (next ? '<b>' + U.esc(CT.fullName(next, true)) + '</b> · ' : '') + (t.gold ? '금화 ' + U.num(t.gold) + '닢 · ' : '') + G.Fame.NAME[t.cat] + ' 명성 +' + G.Fame.mul(t.cat, t.fame) + '</div></div>' +
        '<div class="hint-item" style="margin-top:10px"><div class="tx">' + U.esc(t.desc) + '</div></div>';
    } else {
      var msg = '맡은 ' + label + U.jx(label, '이/가') + ' 없습니다. ';
      if (realm && CT.pending(hs)) {
        var city = G.CITY_DATA[hs.city].name;
        msg = '<span class="good-text">' + (realm.civic ? city + ' ' + hs.place + '에서 의뢰를 받을 수 있습니다.' : SP().holderName(hs) + ' ' + SP().honor(hs) + '께서 부르십니다 — ' + city + ' 왕궁에서 알현하십시오.') + '</span> ';
      } else if (realm) { var n = CT.rank(realm); if (n < CT.ladder(realm).length) msg += '통합 명성 ' + U.num(CT.fameNeed(n)) + '부터' + (CT.waitDays(realm) ? ' · 다음 ' + label + '까지 ' + CT.waitDays(realm) + '일' : '') + '. '; }
      html += '<div class="muted">' + msg + '다른 나라의 군주를 알현해도 명예 작위가 걸린 왕명을 받을 수 있습니다.</div>';
    }
    var ph = CT.papersHtml();
    if (ph) html += '<div style="margin-top:8px"><span class="muted">특허장</span> ' + ph + '</div>';
    var ms = Object.keys(c.museum);
    if (ms.length) html += '<div class="muted" style="margin-top:6px;font-size:15px">제독이 세운 왕립 박물관: ' + ms.map(function (k) { var m = c.museum[k]; return G.CITY_DATA[m.city].name + ' (' + m.y + '년 · ' + m.items.length + '점)'; }).join(' · ') + '</div>';
    var gs = Object.keys(c.gallery);
    if (gs.length) html += '<div class="muted" style="margin-top:6px;font-size:15px">제독이 세운 왕립 미술관: ' + gs.map(function (k) { var g = c.gallery[k]; return G.CITY_DATA[g.city].name + ' (' + g.y + '년 · ' + g.items.length + '점)'; }).join(' · ') + '</div>';
    var gd = Object.keys(c.garden).filter(function (k) { var g = c.garden[k]; return g && (g.ids.length || g.items.length); });
    if (gd.length) html += '<div class="muted" style="margin-top:6px;font-size:15px">제독이 식물을 바친 왕실 정원: ' + gd.map(function (k) { var g = c.garden[k]; return G.CITY_DATA[g.city].name + ' (' + (g.ids.length + g.items.length) + '종)'; }).join(' · ') + '</div>';
    var zs = Object.keys(c.zoo);
    if (zs.length) html += '<div class="muted" style="margin-top:6px;font-size:15px">제독이 세운 왕립 동물원: ' + zs.map(function (k) { var r = G.COURT.realms[k]; return G.CITY_DATA[G.SPONSOR[r.sponsors[0]].city].name + ' (' + c.zoo[k] + '년)'; }).join(' · ') + '</div>';
    return html;
  };
})(window.G = window.G || {});
