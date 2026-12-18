/* 상선대 · 해적단 (G.Squads) — 2026-12-02 사용자 요청
   「총독부와 해적본부에서 상선대/해적단을 꾸릴 수 있다. 부하들로 구성하고 배 5척·부하 10명(배당 2명)까지 엮는다. 해적본부에서도 상선대를 꾸릴 수 있다.
     한 본부에 3개까지. 배 3척 이상, 배 수만큼의 부하, 부하들을 먹일 임금 10년치가 있어야 꾸린다.
     상선대: 대양을 오가며 교역 — 교역품과 두 도시를 정한다. 해적단: 근해에서 상선을 털고, 같은 편과 제독 나라의 배·상선대를 지킨다 — 근해 교역과 보호비로 꾸려 간다.
     임금은 때마다 알아서 치르고, 번 돈은 본부 금고에 쌓여 제독이 꺼내 간다. 벌어 온 돈·해적질의 명성은 10%씩 제독에게 쌓인다.」

   ■ 본부: 개척 도시의 총독부 · 손에 넣은 해적 본부 · 이사 이상인 회사의 본부. 본부마다 perBase(3)개까지.
     회사에서 꾸린 상선대도 제독의 소유이며, 회사별로 쌓인 돈과 대기 선원을 따로 기록한다.
   ■ 꾸리기: 기함을 뺀 함대의 배·그 항구 도크의 배 가운데 minShips(3)~maxShips(5)척, 배 수 ~ 배 수 × matesPerShip(2)명의 부하.
     선원은 배마다 최소 인원 × crewK만큼 모은다. 함대에서 내리는 선원과 본부 대기 선원이 먼저 옮겨 가고, 남는 선원은 본부에서 기다린다.
     임금(부하 급료 + 선원 급료) × 12 × wageYears(10)를 소지금(모자라면 은행 예금)에서 함대 적립금(purse)으로 넣어야 한다.
   ■ 상선대(merchant): 출발 항구 A에서 교역품을 사서 B에 팔고, B에서 산 물건을 A에 판다 (교역품은 정하거나 「알아서 — 가장 남는 물건」).
     한 구간 날수 = 실제 뱃길 길이 ÷ (dayDeg × 가장 느린 배의 선속 × 항해술) + 항구에서 portDays. 사고팔 때 시장의 재고·포화가 실제로 움직인다.
     항로 지정·출항·도착 때 입항과 교역이 허용되는지 확인한다. 항구에 못 들어가면 짐을 싣고 가까운 항구로 피항한다.
     구간마다 해적을 만날 수 있다 — 그 바다 해적률·포·검술·포술로 가늠하고, 우리 해적단이 도는 바다는 guard배로 줄어든다.
   ■ 해적단(pirate): 본부의 바다(G.Ships.zone)에서 달마다 상선을 털고(제독 나라의 배는 털지 않는다) 근해 교역·보호비를 걷는다.
     그 바다에서 제독 함대가 해적을 만날 확률 × protect, 그 바다를 지나는 우리 상선대의 습격 확률 × guard.
   ■ 돈: 임금은 달마다 적립금(purse)에서 저절로 치른다(모자라면 본부 금고 → 그래도 모자라면 밀려 충성 −20, 0이면 떠난다).
     번 돈은 적립금으로 들어오고, 적립금이 「임금 10년치 + 한 번 실을 밑천」을 넘는 몫은 본부 금고(s.squads.vault[본부])로 옮긴다 → 본부에서 꺼낸다.
   ■ 명성: 교역 이익(이익 ÷ 2,500 — 교역소와 같은 셈)·해적질(이긴 습격마다 raidFame)의 fameShare(10%)가 제독에게 쌓인다 (갈래: 교역·전투).
   ■ 바다: 제독이 seaNear° 안에 오면 우리 상선대·해적단이 바다에 보인다(초록 이름표) — 신호를 보내면 선장이 형편을 알린다. 공격할 수 없다.
   ■ 해산: 모든 배를 함대나 본부 도크에 둘 수 있어야 한다. 선원은 함대와 본부 대기로, 부하는 제독에게, 적립금·실은 짐 값은 본부 금고로.
   저장: s.squads = { seq, list: [함대…], vault: {본부: 금화}, crewWaiting: {본부: 대기 선원 수} }.
     본부 장부의 열쇠는 도시 번호 또는 'company:' + 회사 id. 회사 상선대에는 company를 기록한다. 조정값 G.BALANCE.squads */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var SQ = {};
  G.Squads = SQ;
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.squads = G.BALANCE.squads || {
    perBase: 3, minShips: 3, maxShips: 5, matesPerShip: 2,
    wageYears: 10,             // 꾸릴 때 넣어야 하는 임금 (해)
    crewK: 1.2,                // 배마다 최소 선원 × 이만큼을 태운다
    hireCost: 10,              // 잃은 선원을 채울 때 한 사람 몫 (닢)
    keepMonths: 12,            // 상선대가 물건을 살 때 적립금에서 남겨 두는 임금 (달)
    dayDeg: 0.75,              // 선속 1.0인 배가 하루에 가는 뱃길 (°) — 리스본→캘리컷 약 半年
    navStep: 0.04,             // 항해술 단계마다 빨라지는 몫
    portDays: 4,               // 항구마다 사고팔고 쉬는 날
    load: 0.9,                 // 짐칸을 채우는 비율
    acctStep: 0.025,           // 회계 단계마다 싸게 사고 비싸게 파는 몫
    chunk: 20,                 // 사고팔 때 한 번에 다루는 통 (값이 조금씩 움직인다)
    risk: 0.05, riskSea: 1.4, riskMax: 0.45,   // 한 구간에서 해적을 만날 확률 = (risk + 그 바다 해적률 × riskSea) × √(날수/15)
    defGun: 0.05, defSword: 0.06, defMax: 0.6, // 포·검술·포술이 막아 내는 몫
    loseCargo: [0.25, 0.6],    // 습격을 막지 못하면 잃는 짐
    lostShare: 0.3,            // 습격을 만나 짐을 잃는 비율 (나머지는 막아 내고 배만 상한다)
    sinkP: 0.1,                // 짐을 잃을 때 배 한 척을 잃을 확률
    dmg: [0.08, 0.25],         // 습격·폭풍에 상하는 내구 (최대 내구의 몫)
    repairPerHp: 8,            // 항구에서 내구 1을 고치는 값
    guard: 0.45,               // 우리 해적단이 도는 바다를 지나는 상선대의 습격 확률 ×
    protect: 0.5,              // 우리 해적단이 도는 바다에서 제독 함대가 해적을 만날 확률 ×
    fameShare: 0.1,            // 벌어 온 명성 가운데 제독에게 쌓이는 몫
    tradeFameDiv: 2500,        // 교역 이익 → 교역 명성 (js/city/trade.js와 같은 셈)
    pirate: {
      raids: [0.4, 0.9],       // 한 달에 배 한 척이 나서는 습격
      loot: [600, 2200],       // 이긴 습격 한 번의 노획 (1480년 값 — 해마다 eraK만큼 오른다)
      eraK: 0.0025,
      winBase: 0.5, winPow: 0.06, winMax: 0.9,   // 이길 확률 = winBase + (검술·포술·사격술 가장 높은 단계 합) × winPow + 포·선원 덕
      coast: 90,               // 배 한 척이 한 달에 근해 교역으로 남기는 돈
      fee: 140,                // 배 한 척이 한 달에 걷는 보호비
      raidFame: 30,            // 이긴 습격 하나의 전투 명성 (그 10%가 제독에게)
      sinkP: 0.06, crewLoss: [2, 8]
    },
    loyalUnpaid: 20, loyalPaid: 1, loyalCap: 85,
    seaNear: 6,                // 이만큼(°) 안이면 바다에 보인다
    logKeep: 10,
    // 자립 (2026-12-04 사용자 요청 「해적질 중 나포한 배도 합류 · 자체적으로 돈을 모아 배를 구매하고 개조」)
    capP: 0.08,                // 이긴 습격마다 상선 한 척을 끌고 올 확률 (배는 부하 수·maxShips까지 · 자리가 없으면 더 나은 배로 갈아탄다)
    buyK: 1.15,                // 적립금·본부 금고로 배를 살 때 값 배수 (조선소 값 × buyK)
    keepWage: 12,              // 배를 사고 고칠 때 적립금에 남겨 두는 임금 (달)
    refitEvery: 6,             // 배를 늘리거나 고치는 간격 (달)
    gunAdd: 2,                 // 해적단 개조: 대포를 몇 문씩 더 싣나
    hullK: 0.1, hullCost: 0.25, hullMax: 2   // 상선대 개조: 선체 보강 (최대 내구 +10% · 배값의 25% · 한 배에 두 번까지)
  };
  function K() { return G.BALANCE.squads; }
  function S() { return G.Game && G.Game.state; }
  function st() {
    var s = S(); if (!s) return null;
    var x = s.squads || (s.squads = { seq: 0, list: [], vault: {} });
    if (!Array.isArray(x.list)) x.list = [];
    if (!x.vault || typeof x.vault !== 'object') x.vault = {};
    return x;
  }
  SQ.st = st;
  SQ.KIND = { merchant: '상선대', pirate: '해적단' };

  // ================================================================ 본부
  /** 이 도시가 본부인가: {type:'gov'|'lair', kinds:[…], zone, name} 또는 null */
  SQ.base = function (c, companyId) {
    if (!c) return null;
    if (companyId) {
      var co = G.COMPANY && G.COMPANY[companyId];
      if (!co || co.hq !== c.id || !c.port || !R.cityExists(c) || !G.Company.active(co)) return null;
      var canForm = G.Company.rank(co) >= 3;
      if (!canForm && !SQ.list(c.id, companyId).length && !SQ.vault(c.id, companyId) && !SQ.waitingCrew(c.id, companyId)) return null;
      return { type: 'company', kinds: ['merchant'], zone: null, name: co.hqName, canForm: canForm };
    }
    if (c.lair && G.Lair && G.Lair.held(c.lair)) return { type: 'lair', kinds: ['merchant', 'pirate'], zone: c.lair, name: '해적 본부' };
    var x = G.Colony && G.Colony.of(c);
    if (x && x.gov) return { type: 'gov', kinds: ['merchant'], zone: G.Ships ? G.Ships.zone(c.lon, c.lat) : null, name: '총독부' };
    return null;
  };
  function baseKey(baseId, companyId) { return companyId ? 'company:' + companyId : baseId; }
  function baseName(baseId, companyId) {
    var co = companyId && G.COMPANY[companyId];
    return co ? co.hqName : cityName(baseId);
  }
  SQ.list = function (baseId, companyId) {
    var x = st(); if (!x) return [];
    var key = baseKey(baseId, companyId);
    return baseId == null ? x.list : x.list.filter(function (q) { return baseKey(q.base, q.company) === key; });
  };
  SQ.get = function (id) { return SQ.list().filter(function (q) { return q.id === id; })[0] || null; };
  SQ.vault = function (baseId, companyId) { var x = st(); return x ? Math.floor(x.vault[baseKey(baseId, companyId)] || 0) : 0; };
  function addVault(baseId, v, companyId) {
    var x = st(), key = baseKey(baseId, companyId);
    x.vault[key] = Math.max(0, (x.vault[key] || 0) + v);
  }
  SQ.addVault = addVault;   // 무역회사의 상관 수익·본부 사수 (js/systems/firm.js)
  SQ.waitingCrew = function (baseId, companyId) {
    var s = S(), waiting = s && s.squads && s.squads.crewWaiting;
    return (waiting && waiting[baseKey(baseId, companyId)]) || 0;
  };
  function addWaitingCrew(baseId, delta, companyId) {
    if (!delta) return;
    var x = st(), key = baseKey(baseId, companyId), n = SQ.waitingCrew(baseId, companyId) + delta;
    if (n > 0) (x.crewWaiting || (x.crewWaiting = {}))[key] = n;
    else if (x.crewWaiting) delete x.crewWaiting[key];
  }
  function fleetAt(baseId) {
    var loc = S().loc;
    return loc && loc.mode === 'city' && loc.city === baseId && loc.via !== 'land';
  }
  function crewRoom() { return Math.max(0, R.crewMax() - S().fleet.crew); }
  /** 이 부하가 어느 함대에 나가 있는가 (술집·바다에 따로 나타나지 않게) */
  SQ.has = function (mateId) { return SQ.list().some(function (q) { return q.mates.some(function (m) { return m.id === mateId; }); }); };
  SQ.squadOf = function (mateId) { return SQ.list().filter(function (q) { return q.mates.some(function (m) { return m.id === mateId; }); })[0] || null; };

  // ================================================================ 셈
  function mateDef(m) { return G.MATE[m.id] || {}; }
  function mateName(m) { return mateDef(m).name || m.id; }
  SQ.best = function (q, key) { var b = 0; q.mates.forEach(function (m) { var v = (mateDef(m).sk || {})[key] || 0; if (v > b) b = v; }); return b; };
  function crewPer() { return (G.BALANCE.crewWage || {}).per || 0; }
  SQ.crewNeed = function (ships) { return Math.round(U.sum(ships, function (sh) { return sh.crewMin || (G.SHIP[sh.type] ? G.SHIP[sh.type].crew[0] : 8); }) * K().crewK); };
  /** 한 달 임금: 부하 급료 + 선원 급료 */
  function mateWage(m) { return R.mateWage(m.id, m); }
  SQ.wageOf = function (mates, crew) { return Math.round(U.sum(mates, mateWage) + (crew || 0) * crewPer()); };
  SQ.wage = function (q) { return SQ.wageOf(q.mates, q.crew); };
  SQ.reserve = function (q) { return SQ.wage(q) * 12 * K().wageYears; };
  function wageCover(q, wage) {
    if (!wage) return '지급할 임금 없음';
    var months = Math.max(0, Math.floor(q.purse / wage));
    return months ? '적립금으로 ' + months + '달 치' : '적립금 한 달 치 미만';
  }
  /** 함대가 일을 할 수 있는가 — 안 되면 까닭 */
  SQ.problem = function (q) {
    if (q.ships.length < K().minShips) return '배가 ' + q.ships.length + '척뿐 (' + K().minShips + '척 이상)';
    if (q.mates.length < q.ships.length) return '부하가 ' + q.mates.length + '명뿐 (배 수만큼 ' + q.ships.length + '명)';
    if (q.kind === 'merchant' && !q.route) return '항로를 정하지 않았다';
    return null;
  };
  function cap(q) { return U.sum(q.ships, R.shipCargoCap); }
  function guns(q) { return U.sum(q.ships, function (sh) { return sh.guns ? sh.guns.n : 0; }); }
  /** 하루에 가는 뱃길 (°): 가장 느린 배 × 항해술 */
  SQ.speed = function (q) {
    var v = Math.min.apply(null, q.ships.map(function (sh) { var t = G.SHIP[sh.type] || {}; return (t.spd || 1) * (1 + (sh.spdMod || 0)) * (0.6 + 0.4 * sh.hp / Math.max(1, sh.maxHp)); }).concat([9]));
    return K().dayDeg * v * (1 + K().navStep * SQ.best(q, 'nav'));
  };
  function dockOf(c) { return c.dock || [c.lat, c.lon]; }
  var pathMemo = {};
  /** 두 항구 사이 뱃길 [[경도, 위도]…] (한 번 찾으면 기억) */
  function legPath(a, b) {
    var k = a + '>' + b; if (pathMemo[k] !== undefined) return pathMemo[k];
    var A = G.CITY_DATA[a], B = G.CITY_DATA[b]; if (!A || !B) return null;
    var da = dockOf(A), db = dockOf(B), p = null;
    try { if (G.Nav && G.Nav.ready && G.Nav.ready()) p = (G.Nav.seaPath || G.Nav.path)(da[1], da[0], db[1], db[0]); } catch (e) { p = null; }
    if (!p || p.length < 2) p = null;
    if (p || (G.Nav && G.Nav.ready && G.Nav.ready())) pathMemo[k] = p;   // 길찾기 준비가 되기 전의 실패는 기억하지 않는다
    return p;
  }
  /** 뱃길 길이 (°) — 함대에 적어 두어 다시 찾지 않는다 */
  function legLen(q, a, b) {
    q.lens = q.lens || {};
    var k = a < b ? a + '-' + b : b + '-' + a;
    if (q.lens[k] != null) return q.lens[k];
    var p = legPath(a, b), A = G.CITY_DATA[a], B = G.CITY_DATA[b];
    var L = p ? G.Nav.length(p) : A && B ? G.Geo.dist(A.lon, A.lat, B.lon, B.lat) * ((G.Routes && G.Routes.DETOUR) || 1.4) : 10;
    if (p) q.lens[k] = Math.round(L * 10) / 10;
    return L;
  }
  SQ.legDays = function (q, a, b) { return a === b ? 0 : Math.max(2, Math.ceil(legLen(q, a, b) / Math.max(0.2, SQ.speed(q)))); };
  function eraK() { var s = S(); return 1 + Math.max(0, (s.date.y - 1480)) * K().pirate.eraK; }
  function dn() { return U.dateNum(S().date); }
  function log(q, t, journal) {
    q.log = q.log || []; q.log.unshift({ d: dn(), t: t });
    if (q.log.length > K().logKeep) q.log.length = K().logKeep;
    if (journal) G.State.log(t);
  }
  function cityName(id) { var c = G.CITY_DATA[id]; return c ? c.name : '어느 항구'; }
  function goodName(g) { return G.GOOD[g] ? G.GOOD[g].name : g; }
  function playerNation() {
    var s = S(), hc = G.CITY_DATA[s.player.home];
    return hc ? R.cityOwner(hc) : null;
  }

  // ================================================================ 명성 (벌어 온 몫의 10%)
  function fame(q, cat, v) {
    if (!(v > 0) || !G.Fame) return;
    q.fame = q.fame || {};
    q.fame[cat] = (q.fame[cat] || 0) + v * K().fameShare;
    var n = Math.floor(q.fame[cat]);
    if (n >= 1) { q.fame[cat] -= n; G.Fame.add(cat, n); q.fameGiven = (q.fameGiven || 0) + n; }
  }

  // ================================================================ 돈의 흐름
  function sendToVault(q, gold) {
    addVault(q.base, gold, q.company);
    q.toVault = (q.toVault || 0) + gold;
    q.monthVault = (q.monthVault || 0) + gold;
  }
  /** 적립금에서 「임금 10년치 + 밑천」을 넘는 몫을 본부 금고로 */
  function sweep(q) {
    var keep = SQ.reserve(q) + (q.kind === 'merchant' ? (q.capital || 0) : 0);
    var over = Math.floor(q.purse - keep);
    if (over > 0) { q.purse -= over; sendToVault(q, over); }
  }
  /** 상한 내구를 고친다 (항구·본부에서) */
  function repair(q) {
    var cost = 0;
    q.ships.forEach(function (sh) { var d = Math.max(0, sh.maxHp - sh.hp); if (d > 0) { cost += d * K().repairPerHp; sh.hp = sh.maxHp; } });
    cost = Math.round(cost); q.purse -= cost;
    return cost;
  }
  function refillCrew(q) {
    var need = SQ.crewNeed(q.ships);
    if (q.crew < need) { var n = need - q.crew, c = n * K().hireCost; q.crew = need; q.purse -= c; return c; }
    if (q.crew > need) q.crew = need;
    return 0;
  }
  function damage(q, nShips) {
    var d = K().dmg;
    for (var i = 0; i < nShips && q.ships.length; i++) { var sh = U.pick(q.ships); sh.hp = Math.max(1, Math.round(sh.hp - sh.maxHp * U.rf(d[0], d[1]))); }
  }
  /** 배 한 척을 잃는다 (선장은 살아 돌아와 다른 배에 오른다) */
  function loseShip(q) {
    if (!q.ships.length) return null;
    var sh = q.ships.splice(U.ri(0, q.ships.length - 1), 1)[0];
    q.mates.forEach(function (m) { if (m.ship === sh.uid) delete m.ship; });
    q.crew = Math.min(q.crew, SQ.crewNeed(q.ships));
    assign(q);
    q.lost = (q.lost || 0) + 1;
    return sh;
  }
  /** 부하를 배에 앉힌다: 배마다 선장 하나, 남는 사람은 둘째 자리 (배마다 matesPerShip까지) */
  function assign(q) {
    var per = K().matesPerShip, byShip = {};
    q.ships.forEach(function (sh) { byShip[sh.uid] = 0; });
    q.mates.forEach(function (m) { if (m.ship && byShip[m.ship] != null && byShip[m.ship] < per) byShip[m.ship]++; else delete m.ship; });
    q.mates.forEach(function (m) {
      if (m.ship) return;
      var free = q.ships.filter(function (sh) { return byShip[sh.uid] === 0; })[0] || q.ships.filter(function (sh) { return byShip[sh.uid] < per; })[0];
      if (free) { m.ship = free.uid; byShip[free.uid]++; }
    });
  }
  SQ.reassign = assign;
  SQ.loseShip = loseShip;   // 경쟁사의 해적단에 배를 잃는다 (js/systems/firm.js)   // 부하가 빠진 뒤 배마다 선장을 다시 앉힌다 (js/systems/firmui.js)
  SQ.captainOf = function (q, sh) { var m = q.mates.filter(function (x) { return x.ship === sh.uid; })[0]; return m ? mateName(m) : '갑판장'; };

  // ================================================================ 상선대: 사고팔기
  function acctK(q) { return K().acctStep * SQ.best(q, 'acct'); }
  function sellPrice(c, g, direct) {
    var p = R.sellPrice(c, g, { cabinEffects: false });   // 상선대는 기함의 선실 효과를 받지 않는다
    return direct ? R.directPrice(p) : p;
  }
  function restore(e, snap) { Object.keys(e).forEach(function (k) { if (!(k in snap)) delete e[k]; }); Object.assign(e, snap); }
  function entry(c, g) { var m = R.market(c.id); return m.g[g] || (m.g[g] = { sat: 0, dep: 0 }); }
  /** 한 짐을 어림한다: A에서 사서 B에 팔 때, 한 덩이(chunk)씩 사는 값이 B에서 받을 값보다 싸면 더 싣는다.
      시장을 움직여 셈한 뒤 되돌린다 → {g, q, cost, revenue, profit} */
  SQ.plan = function (q, a, b, g, budget) {
    var A = G.CITY_DATA[a], B = G.CITY_DATA[b]; if (!A || !B || !G.GOOD[g] || R.cityGoods(A).indexOf(g) < 0) return null;
    var room = Math.floor(cap(q) * K().load), ch = K().chunk, kb = 1 - acctK(q), ks = 1 + acctK(q);
    var ea = entry(A, g), eb = entry(B, g), sa = Object.assign({}, ea), sb = Object.assign({}, eb), satCap = R.satCap(B, g);
    var direct = R.directTrade(A, B, g);
    var n = 0, cost = 0, rev = 0;
    try {
      while (n < room) {
        var take = Math.min(ch, room - n, R.supply(A, g)); if (take <= 0) break;
        var bp = Math.max(1, Math.round(R.buyPrice(A, g) * kb)), sp = Math.max(1, Math.round(sellPrice(B, g, direct) * ks));
        if (sp <= bp * 1.03) break;                                   // 더 실으면 남지 않는다
        if (budget != null && budget - cost < bp * take) { take = Math.floor((budget - cost) / bp); if (take <= 0) break; }
        cost += bp * take; rev += sp * take; n += take;
        R.onBuy(A, g, take); eb.sat += R.marketLoad(take, direct ? take : 0) / satCap;
      }
    } finally { restore(ea, sa); restore(eb, sb); }
    return n ? { g: g, q: n, cost: cost, revenue: rev, profit: rev - cost } : null;
  };
  /** 가장 남는 물건 (A에서 사서 B에 판다 — 한 짐 전체의 이익으로) */
  SQ.bestGood = function (a, b, q, budget) {
    var A = G.CITY_DATA[a]; if (!A || !G.CITY_DATA[b]) return null;
    var best = null;
    R.cityGoods(A).forEach(function (g) {
      if (!G.GOOD[g] || R.supply(A, g) <= 0) return;
      var p = q ? SQ.plan(q, a, b, g, budget) : null;
      if (!q) { var m = sellPrice(G.CITY_DATA[b], g, R.directTrade(A, G.CITY_DATA[b], g)) - R.buyPrice(A, g); p = m > 0 ? { g: g, profit: m } : null; }
      if (p && p.profit > 0 && (!best || p.profit > best.profit)) best = p;
    });
    return best ? best.g : null;
  };
  /** 이 항구에서 실을 물건을 산다 (남지 않으면 사지 않는다) */
  function buy(q, from, to, g) {
    var A = G.CITY_DATA[from]; if (!A) return null;
    var budget = Math.floor(q.purse - SQ.wage(q) * K().keepMonths); if (budget <= 0) return null;
    if (g === 'auto') g = SQ.bestGood(from, to, q, budget);
    var pl = g ? SQ.plan(q, from, to, g, budget) : null;
    if (!pl || pl.profit <= 0) return null;
    var n = 0, cost = 0, ch = K().chunk, k = 1 - acctK(q);
    while (n < pl.q) {
      var take = Math.min(ch, pl.q - n, R.supply(A, g)); if (take <= 0) break;
      var p = Math.max(1, Math.round(R.buyPrice(A, g) * k));
      if (budget - cost < p * take) { take = Math.floor((budget - cost) / p); if (take <= 0) break; }
      cost += p * take; n += take; R.onBuy(A, g, take);
    }
    if (!n) return null;
    q.purse -= cost;
    q.capital = Math.max(q.capital || 0, cost);
    return { g: g, q: n, q0: n, cost: cost, from: from };
  }
  /** 실은 물건을 판다: 판 값 */
  function sell(q, at, cg) {
    var B = G.CITY_DATA[at]; if (!B || !cg || !cg.q) return 0;
    var n = 0, got = 0, ch = K().chunk, k = 1 + acctK(q);
    var direct = cg.cost > 0 && R.directTrade(G.CITY_DATA[cg.from], B, cg.g);
    while (n < cg.q) {
      var take = Math.min(ch, cg.q - n), p = Math.max(1, Math.round(sellPrice(B, cg.g, direct) * k));
      got += p * take; n += take; R.onSell(B, cg.g, take, direct ? take : 0);
    }
    if (R.spill) R.spill(B, cg.g, n);
    q.purse += got;
    return got;
  }
  function portProblem(id) {
    var c = G.CITY_DATA[id];
    if (!c || !c.port) return cityName(id) + '에는 이용할 항구가 없다';
    if (!R.cityExists(c)) return c.name + ' 항구는 지금 열려 있지 않다';
    if (c.lair && !(G.Lair && G.Lair.held(c.lair))) return c.name + ' 항구를 이용할 수 없다';
    var city = G.Scenes.city, refusal = city && city.entryCheck && city.entryCheck(c);
    return refusal ? c.name + ' 입항 제한 (' + refusal.text + ')' : null;
  }
  function tradeBlock(c) {
    if (c.outpost || (c.colony != null && !R.facilities(c).trade)) return c.name + '에는 교역소가 없다';
    return G.Rel && G.Rel.embargo(c) ? c.name + ' 교역 금지' : null;
  }
  function tradeProblem(id) { return portProblem(id) || tradeBlock(R.city(id)); }
  function routeProblem(a, b) {
    if (a == null || b == null || a === b) return '서로 다른 두 항구를 골라야 한다';
    return tradeProblem(a) || tradeProblem(b);
  }
  function replacement(id) {
    var c = G.CITY_DATA[id];
    return c && !R.cityExists(c) && c.successor != null && !tradeProblem(c.successor) ? c.successor : id;
  }
  function routeReplacement(q) {
    var r = q.route; if (!r) return null;
    var a = replacement(r.a), b = replacement(r.b);
    if ((a === r.a && b === r.b) || routeProblem(a, b)) return null;
    return { a: a, b: b, city: a !== r.a ? a : b };
  }
  function routeNotice(q, why) {
    var alt = routeReplacement(q);
    return why + (alt ? ' · ' + cityName(alt.city) + U.jx(cityName(alt.city), '으로/로') + ' 항로 변경 가능' : '');
  }
  function reportPort(q, text) {
    log(q, text, true);
    q.alerts = (q.alerts || []).concat([{ icon: 'anchor', text: q.name + ' — ' + text }]);
  }
  /** 다음 행선지와 실을 물건 */
  function nextLeg(q, here) {
    var r = q.route; if (!r) return null;
    if (here === r.a) return { to: r.b, g: r.ga };
    if (here === r.b) return { to: r.a, g: r.gb };
    return { to: r.a, g: null };   // 본부 등 다른 항구에서는 빈 배로 A까지
  }
  /** 한 구간에서 해적을 만날 확률 */
  SQ.legRisk = function (q, a, b, days) {
    var A = G.CITY_DATA[a], B = G.CITY_DATA[b]; if (!A || !B) return 0;
    var p = legPath(a, b), mid = p ? p[Math.floor(p.length / 2)] : [(A.lon + B.lon) / 2, (A.lat + B.lat) / 2];
    var sea = 0; try { sea = G.Scenes.sea && G.Scenes.sea.pirateChance ? G.Scenes.sea.pirateChance(mid[0], mid[1], { squad: true }) : 0.06; } catch (e) { sea = 0.06; }   // 해적단의 보호는 아래 guard로 한 번만
    var r = (K().risk + sea * K().riskSea) * Math.sqrt(Math.max(1, days) / 15);
    var def = Math.min(K().defMax, K().defGun * guns(q) / Math.max(1, q.ships.length) / 4 + K().defSword * SQ.best(q, 'sword') + K().defSword * SQ.best(q, 'gun'));
    r *= 1 - def;
    var zs = [G.Ships.zone(A.lon, A.lat), G.Ships.zone(B.lon, B.lat), G.Ships.zone(mid[0], mid[1])];
    if (zs.some(guarded)) r *= K().guard;
    return Math.min(K().riskMax, r);
  };
  function startLeg(q, from, to, cargo, diverting) {
    var day = S().day;
    q.at = { mode: 'sail', from: from, to: to, d0: day, eta: day + SQ.legDays(q, from, to), cargo: cargo };
    if (diverting) q.at.diverting = true;
  }
  function depart(q, here) {
    var why = routeProblem(q.route.a, q.route.b);
    if (why) {
      if (q.routeBlocked !== why) reportPort(q, '출항 대기 — ' + routeNotice(q, why));
      q.routeBlocked = why;
      return;
    }
    delete q.routeBlocked;
    var nx = nextLeg(q, here), cg = q.at.cargo;
    if (cg && cg.q) {
      var target = replacement(q.at.cargoTo);
      if (target === q.route.a || target === q.route.b) {
        if (target === here) { finishVisit(q, q.at.from, here, cg); return; }
        nx.to = target;
      } else if (here !== q.route.a && here !== q.route.b && cg.from === q.route.a) {
        nx.to = q.route.b;
      }
    } else {
      cg = nx.g ? buy(q, here, nx.to, nx.g) : null;
    }
    startLeg(q, here, nx.to, cg, false);
  }
  function shelter(q, near, why) {
    var at = q.at, origin = G.CITY_DATA[near] || G.CITY_DATA[q.base];
    var cargoTo = at.mode === 'sail' && !at.diverting ? at.to : at.cargoTo;
    var dock = origin && dockOf(origin), distances = [];
    if (dock) G.CITY_DATA.forEach(function (c) {
      if (!c || c.id === origin.id || !c.port || !R.cityExists(c)) return;
      var d = dockOf(c);
      distances.push({ id: c.id, d: G.Geo.dist(dock[1], dock[0], d[1], d[0]) });
    });
    distances.sort(function (a, b) { return a.d - b.d; });
    var navReady = G.Nav && G.Nav.ready && G.Nav.ready();
    var safe = distances.find(function (o) { return !portProblem(o.id) && (!navReady || legPath(origin.id, o.id)); });
    if (!safe) {
      if (at.mode !== 'hold' || at.why !== why) reportPort(q, '피항할 항구를 찾는 중 — ' + routeNotice(q, why));
      q.at = { mode: 'hold', near: near, cargo: at.cargo, cargoTo: cargoTo, why: why };
      return;
    }
    startLeg(q, origin.id, safe.id, at.cargo, true);
    q.at.cargoTo = cargoTo;
    reportPort(q, cityName(safe.id) + U.jx(cityName(safe.id), '으로/로') + ' 피항한다 — ' + routeNotice(q, why));
  }
  function arrive(q) {
    var at = q.at, why = portProblem(at.to);
    if (why) { shelter(q, at.to, why); return; }
    if (at.diverting) {
      q.at = { mode: 'port', city: at.to, since: S().day, cargo: at.cargo, cargoTo: at.cargoTo, sheltered: true };
      log(q, cityName(at.to) + '에 피항했다.' + (at.cargo && at.cargo.q ? ' 화물은 배에 싣고 있다.' : ''), true);
      return;
    }
    var trade = tradeBlock(R.city(at.to));
    if (trade) {
      q.at = { mode: 'port', city: at.to, from: at.from, since: S().day, cargo: at.cargo, cargoTo: at.to };
      reportPort(q, '화물을 싣고 대기한다 — ' + trade);
      return;
    }
    var to = at.to, cg = at.cargo, days = Math.max(1, at.eta - at.d0);
    var risk = SQ.legRisk(q, at.from, to, days), hit = U.chance(risk), lostTxt = '';
    if (hit) {
      q.raided = (q.raided || 0) + 1;
      if (U.chance(K().lostShare) && cg && cg.q) {
        var lq = Math.round(cg.q * U.rf(K().loseCargo[0], K().loseCargo[1])); cg.q -= lq;
        lostTxt = '해적에게 ' + goodName(cg.g) + ' ' + U.num(lq) + '통을 빼앗겼다';
        if (U.chance(K().sinkP)) { var sh = loseShip(q); if (sh) lostTxt += ' — ' + sh.name + '호가 가라앉았다'; }
        if (G.Firm) try { G.Firm.onRaid(q, at.from, to); } catch (e) { console.error(e); }   // 무역회사: 교역로 단골 왕복을 잃는다
        damage(q, 2);
        log(q, cityName(at.from) + '→' + cityName(to) + ' 뱃길에서 ' + lostTxt + '.', true);
        q.alerts = (q.alerts || []).concat([{ icon: 'skull', text: q.name + ': ' + lostTxt + '.' }]);
      } else { damage(q, 1); log(q, cityName(at.from) + '→' + cityName(to) + ' 뱃길에서 해적을 물리쳤다.'); }
    }
    finishVisit(q, at.from, to, cg);
  }
  function finishVisit(q, from, to, cg) {
    var got = cg ? sell(q, to, cg) : 0, rep = repair(q), hire = refillCrew(q);
    var profit = cg ? got - cg.cost : 0;
    // 제독의 무역회사: 영향력 · 교역로 단골(★) · 단골 덤 (js/systems/firm.js)
    var firmExtra = 0;
    try {
      if (G.Firm && !q.company) {
        if (cg) G.Firm.onSale(G.CITY_DATA[to], cg.g, cg.q, 'squad');
        firmExtra = G.Firm.onSquadVisit(q, from, to, profit);
      }
    } catch (e) { console.error(e); }
    if (firmExtra > 0) { q.purse += firmExtra; got += firmExtra; profit += firmExtra; }
    q.trips = (q.trips || 0) + 1;
    q.profit = (q.profit || 0) + profit - rep - hire;
    q.monthProfit = (q.monthProfit || 0) + profit - rep - hire;
    if (profit > 0) fame(q, 'tr', profit / K().tradeFameDiv);
    if (cg && cg.q) log(q, cityName(to) + '에 닿아 ' + goodName(cg.g) + ' ' + U.num(cg.q) + '통을 금화 ' + U.num(got) + '닢에 팔았다 (' + (profit >= 0 ? '이익 ' : '손해 ') + U.num(Math.abs(profit)) + '닢' + (firmExtra > 0 ? ' · 단골 덤 ' + U.num(firmExtra) + '닢 포함' : '') + ').');
    else log(q, cityName(to) + '에 닿았다.');
    // 항로를 바꾼 뒤 예전 목적지에 도착한 경우는 제외한다. 출자 배당은 교역 이익이나 밑천에 섞지 않는다.
    if (q.route && (to === q.route.a || to === q.route.b)) {
      var dividend = R.takeDividend(G.CITY_DATA[to]);
      if (dividend) {
        sendToVault(q, dividend);
        log(q, cityName(to) + ' 교역소 배당 ' + U.num(dividend) + '닢을 ' + baseName(q.base, q.company) + ' 본부 금고에 넣었다.');
      }
    }
    if (!q.firstTrip && cg && cg.q) { q.firstTrip = dn(); q.alerts = (q.alerts || []).concat([{ icon: 'coin', text: q.name + '이 첫 장사를 마쳤다 — ' + cityName(to) + '에서 ' + goodName(cg.g) + U.jx(goodName(cg.g), '을/를') + ' 팔아 ' + (profit >= 0 ? '이익 ' : '손해 ') + U.num(Math.abs(profit)) + '닢.' }]); }
    sweep(q);
    q.at = { mode: 'port', city: to, since: S().day };
  }
  function tickMerchant(q) {
    var s = S(), at = q.at || (q.at = { mode: 'port', city: q.base, since: s.day });
    if (at.mode === 'sail') { if (s.day >= at.eta) arrive(q); return; }
    var here = at.mode === 'hold' ? at.near : at.city, why = portProblem(here);
    if (why) { shelter(q, here, why); return; }
    if (at.mode === 'hold') {
      q.at = { mode: 'port', city: here, since: s.day, cargo: at.cargo, cargoTo: at.cargoTo, sheltered: true };
      log(q, cityName(here) + '에 입항했다.', true);
      return;
    }
    if (!SQ.problem(q) && s.day >= (at.since || 0) + K().portDays) depart(q, here);
  }

  // ================================================================ 해적단: 달마다
  function guarded(zone) { return !!zone && SQ.list().some(function (q) { return q.kind === 'pirate' && q.zone === zone && !SQ.problem(q); }); }
  SQ.guarded = guarded;
  /** sea.js pirateChance: 우리 해적단이 도는 바다에서는 해적을 덜 만난다 */
  SQ.pirateK = function (lon, lat) { if (!G.Ships || !st()) return 1; return guarded(G.Ships.zone(lon, lat)) ? K().protect : 1; };
  function winP(q) {
    var P = K().pirate, sk = SQ.best(q, 'sword') + SQ.best(q, 'gun') + SQ.best(q, 'shoot');
    var arm = Math.min(0.15, guns(q) / Math.max(1, q.ships.length) / 80 + q.crew / Math.max(1, q.ships.length) / 400);
    return Math.min(P.winMax, P.winBase + sk * P.winPow + arm);
  }
  SQ.winP = winP;
  function monthPirate(q) {
    if (SQ.problem(q)) return;
    var P = K().pirate, n = q.ships.length, raids = Math.max(0, Math.round(n * U.rf(P.raids[0], P.raids[1]))), wins = 0, loot = 0, lost = [], caps = [];
    var mine = playerNation();
    for (var i = 0; i < raids && q.ships.length >= 1; i++) {
      if (U.chance(winP(q))) {
        wins++; loot += Math.round(U.rf(P.loot[0], P.loot[1]) * eraK());
        if (U.chance(K().capP)) { var cap = capture(q); if (cap) caps.push(cap); }   // 털어 온 상선이 함대에 들어오거나, 더 나은 배로 갈아탄다
      }
      else {
        damage(q, 1); q.crew = Math.max(0, q.crew - U.ri(P.crewLoss[0], P.crewLoss[1]));
        if (U.chance(P.sinkP)) { var sh = loseShip(q); if (sh) lost.push(sh.name); }
      }
    }
    var coast = Math.round(q.ships.length * (P.coast + P.fee) * eraK());
    q.purse += loot + coast;
    var rep = repair(q), hire = refillCrew(q), net = loot + coast - rep - hire;
    q.raids = (q.raids || 0) + wins; q.profit = (q.profit || 0) + net; q.monthProfit = (q.monthProfit || 0) + net;
    if (wins) fame(q, 'bt', wins * P.raidFame);
    log(q, (G.Ships.ZONE_NAME[q.zone] || '근해') + '에서 상선 ' + wins + '척을 털고' + (raids > wins ? ' (' + (raids - wins) + '번은 놓침)' : '') + ' 근해 교역·보호비를 걷었다 — 금화 ' + U.num(loot + coast) + '닢' + (mine ? ' (' + mine + ' 배는 건드리지 않았다)' : '') + '.');
    if (lost.length) { log(q, lost.join('·') + '호를 잃었다.', true); q.alerts = (q.alerts || []).concat([{ icon: 'skull', text: q.name + ': 습격에서 ' + lost.join('·') + '호를 잃었다.' }]); }
    if (caps.length) { log(q, '털어 온 ' + caps.join('·') + U.jx(caps[caps.length - 1], '을/를') + ' 함대에 넣었다 (배 ' + q.ships.length + '척).', true); }
    sweep(q);
  }

  // ================================================================ 자립: 나포한 배 · 적립금으로 배를 사고 고친다 (달마다)
  /** 이 함대가 거느릴 수 있는 배 — 부하 수만큼, maxShips까지 */
  function shipCap(q) { return Math.min(K().maxShips, q.mates.length); }
  SQ.shipCap = shipCap;
  function capture(q) {
    var y = S().date.y, type = (G.Ships.enemyTypes('merchant', q.zone || G.Ships.zone(G.CITY_DATA[q.base].lon, G.CITY_DATA[q.base].lat), null, 1, 0.2, y) || [])[0];
    if (!type || !G.SHIP[type]) return null;
    var sh = R.newShip(type); sh.hp = Math.max(1, Math.round(sh.maxHp * 0.5));
    if (q.ships.length >= shipCap(q)) {
      // 자리가 없으면 가장 값싼 배보다 2할 넘게 나은 배일 때만 갈아탄다 (옛 배는 팔아 적립금으로)
      var worst = q.ships.slice().sort(function (a, b) { return G.SHIP[a.type].price - G.SHIP[b.type].price; })[0];
      if (!worst || G.SHIP[type].price < G.SHIP[worst.type].price * 1.2) return null;
      q.ships.splice(q.ships.indexOf(worst), 1);
      q.purse += Math.round(G.SHIP[worst.type].price * 0.4);
      q.mates.forEach(function (m) { if (m.ship === worst.uid) delete m.ship; });
    }
    q.ships.push(sh); assign(q); refillCrew(q);
    q.captured = (q.captured || 0) + 1;
    return G.SHIP[type].name + ' ' + sh.name + '호';
  }
  /** 배를 사고 고칠 수 있는 돈: 적립금에서 임금 keepWage달치를 남긴 몫 + 본부 금고 */
  /** 배를 사고 고칠 돈 — 급할 때(배가 셋 아래)는 적립금 중 임금 1년치를 넘는 몫까지, 늘리거나 고칠 때는 번 돈(본부 금고)만 */
  function spare(q, urgent) {
    var v = SQ.vault(q.base, q.company);
    return urgent ? Math.max(0, Math.floor(q.purse - SQ.wage(q) * K().keepWage)) + v : v;
  }
  function spend(q, cost, urgent) {
    var v = Math.max(0, SQ.vault(q.base, q.company)), a = Math.min(cost, v);
    if (a > 0) addVault(q.base, -a, q.company);
    if (cost - a > 0 && urgent) q.purse -= cost - a;
    q.capex = (q.capex || 0) + cost;
    if (G.Firm && !q.company && G.Firm.bookAdd) G.Firm.bookAdd('ships', -cost);
  }
  function buyType(q) {
    var n = {}; q.ships.forEach(function (sh) { if (!G.SHIP[sh.type].special) n[sh.type] = (n[sh.type] || 0) + 1; });
    var best = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || G.SHIP[a].price - G.SHIP[b].price; })[0];
    if (best && G.SHIP[best]) return best;
    var c = G.CITY_DATA[q.base], z = q.zone || (c && G.Ships.zone(c.lon, c.lat));
    return (G.Ships.enemyTypes('merchant', z, null, 1, 0, S().date.y) || ['caravel'])[0];
  }
  SQ.maintain = function (q) {
    var Kk = K(), out = null, mon = S().date.y * 12 + S().date.m;
    if (q.mates.length < Kk.minShips) return null;   // 부하가 모자라면 배를 사도 움직이지 못한다
    var type = buyType(q), price = Math.round(G.SHIP[type].price * Kk.buyK);
    // 1. 모자란 배를 채운다 (곧바로 — 배가 셋 아래면 함대가 멈추므로)
    if (q.ships.length < Kk.minShips) {
      if (spare(q, true) >= price) {
        spend(q, price, true);
        var sh = R.newShip(type); q.ships.push(sh); assign(q); refillCrew(q);
        out = '적립금으로 ' + G.SHIP[type].name + ' ' + sh.name + '호를 사들여 배 ' + q.ships.length + '척을 채웠다 (금화 ' + U.num(price) + '닢).';
        log(q, out, true);
        q.alerts = (q.alerts || []).concat([{ icon: 'ship', text: q.name + ': ' + out }]);
        q.refitM = mon;
      } else if (q.poorTold !== q.ships.length) {
        q.poorTold = q.ships.length;
        q.alerts = (q.alerts || []).concat([{ icon: 'coin', text: q.name + ': 배가 ' + q.ships.length + '척뿐이다 — 적립금과 본부 금고를 합쳐도 ' + G.SHIP[type].name + ' 값(' + U.num(price) + '닢)이 모자라 쉬고 있다.' }]);
      }
      return out;
    }
    delete q.poorTold;
    if (q.refitM != null && mon - q.refitM < Kk.refitEvery) return null;
    var money = spare(q);
    // 2. 넉넉하면 배를 늘린다 (부하 수까지)
    if (q.ships.length < shipCap(q) && money >= price * 3) {
      spend(q, price);
      var nw = R.newShip(type); q.ships.push(nw); assign(q); refillCrew(q);
      out = '남는 돈으로 ' + G.SHIP[type].name + ' ' + nw.name + '호를 더 들였다 (배 ' + q.ships.length + '척).';
      log(q, out, true); q.refitM = mon; return out;
    }
    // 3. 개조: 해적단은 대포를, 상선대는 선체를
    if (q.kind === 'pirate') {
      var g = q.ships.filter(function (s0) { return s0.guns && s0.guns.n < s0.ports; }).sort(function (a, b) { return a.guns.n - b.guns.n; })[0];
      if (g) {
        var add = Math.min(Kk.gunAdd, g.ports - g.guns.n), gc = Math.round(add * ((G.CANNON[g.guns.type] || {}).price || 400));
        if (money >= gc * 3) { spend(q, gc); g.guns.n += add; out = g.name + '호에 대포 ' + add + '문을 더 실었다 (' + g.guns.n + '문).'; log(q, out); q.refitM = mon; }
      }
    } else {
      var hsh = q.ships.filter(function (s0) { return (s0.hullUp || 0) < Kk.hullMax; }).sort(function (a, b) { return a.maxHp / G.SHIP[a.type].hp - b.maxHp / G.SHIP[b.type].hp; })[0];
      if (hsh) {
        var hc = Math.round(G.SHIP[hsh.type].price * Kk.hullCost);
        if (money >= hc * 3) { spend(q, hc); var up = Math.max(1, Math.round(hsh.maxHp * Kk.hullK)); hsh.maxHp += up; hsh.hp = Math.min(hsh.maxHp, hsh.hp + up); hsh.hullUp = (hsh.hullUp || 0) + 1; out = hsh.name + '호의 선체를 보강했다 (내구 +' + up + ').'; log(q, out); q.refitM = mon; }
      }
    }
    return out;
  };

  // ================================================================ 임금 · 충성 (달마다)
  function payWages(q, out, w) {
    if (w <= 0) return;
    var paid = true;
    if (q.purse >= w) q.purse -= w;
    else {
      var need = w - q.purse; q.purse = 0;   // 수리·선원 값으로 적립금이 모자랐으면 그 몫까지
      var v = SQ.vault(q.base, q.company);
      if (v >= need) addVault(q.base, -need, q.company);
      else { addVault(q.base, -v, q.company); paid = false; }
    }
    q.wagesPaid = (q.wagesPaid || 0) + (paid ? w : 0);
    var leave = [];
    q.mates.forEach(function (m) {
      var lo = m.loyal == null ? 70 : m.loyal;
      lo = paid ? Math.min(Math.max(lo, K().loyalCap), lo + K().loyalPaid) : lo - K().loyalUnpaid;
      m.loyal = U.clamp(lo, 0, 100);
      if (m.loyal <= 0) leave.push(m);
    });
    if (!paid) {
      if (!q.unpaid) out.push({ icon: 'coin', text: q.name + ': 적립금과 ' + baseName(q.base, q.company) + ' 금고가 바닥나 임금을 치르지 못했다! 부하들의 충성이 떨어진다.' });
      q.unpaid = (q.unpaid || 0) + 1;
    } else q.unpaid = 0;
    leave.forEach(function (m) {
      q.mates.splice(q.mates.indexOf(m), 1); assign(q);
      var t = mateName(m) + U.jx(mateName(m), '이/가') + ' 밀린 임금에 지쳐 ' + q.name + U.jx(q.name, '을/를') + ' 떠났다.';
      log(q, t, true); out.push({ icon: 'boot', text: t });
    });
  }

  // ================================================================ 날마다 · 달마다 (js/systems/world.js)
  SQ.daily = function () {
    var x = st(), out = []; if (!x || !x.list.length) return out;
    x.list.forEach(function (q) {
      try { if (q.kind === 'merchant') tickMerchant(q); } catch (e) { console.error(e); }
      if (q.alerts && q.alerts.length) { out = out.concat(q.alerts); q.alerts = []; }
    });
    return out;
  };
  SQ.newMonth = function () {
    var x = st(), out = []; if (!x || !x.list.length) return out;
    var sum = {};
    x.list.forEach(function (q) {
      try {
        if (q.kind === 'pirate') monthPirate(q);
        var w = SQ.wage(q);
        payWages(q, out, w);
        SQ.maintain(q);   // 나포·구입으로 배를 채우고, 남는 돈으로 늘리고 고친다
        sweep(q);
        if (q.lastWage != null && q.lastWage !== w) {
          out.push({ icon: 'coin', text: q.name + '의 이번 달 임금 ' + U.num(w) + '닢 · ' + wageCover(q, w) });
        }
        q.lastWage = w;
      } catch (e) { console.error(e); }
      if (q.alerts && q.alerts.length) { out = out.concat(q.alerts); q.alerts = []; }
      var p = SQ.problem(q);
      if (p && q.told !== p) { q.told = p; out.push({ icon: 'anchor', text: q.name + U.jx(q.name, '은/는') + ' ' + cityName(q.base) + '에 닻을 내리고 쉬고 있다 — ' + p + '.' }); }
      if (!p) q.told = null;
      if (q.monthVault) {
        var key = baseKey(q.base, q.company), row = sum[key] || (sum[key] = { base: q.base, company: q.company, gold: 0 });
        row.gold += q.monthVault; q.monthVault = 0;
      }
      q.lastMonth = q.monthProfit || 0; q.monthProfit = 0;
    });
    Object.keys(sum).forEach(function (key) {
      var row = sum[key];
      out.push({ icon: 'coin', text: '상선대·해적단이 지난달 ' + baseName(row.base, row.company) + ' 금고에 금화 ' + U.num(row.gold) + '닢을 쌓았다. (금고 ' + U.num(SQ.vault(row.base, row.company)) + '닢)' });
    });
    return out;
  };

  // ================================================================ 꾸리기
  function nameFor(c, kind, companyId) {
    var n = SQ.list(c.id, companyId).filter(function (q) { return q.kind === kind; }).length + 1, nums = ['제1', '제2', '제3', '제4', '제5'];
    return baseName(c.id, companyId) + ' ' + (nums[n - 1] || n + '번째') + ' ' + SQ.KIND[kind];
  }
  /** 꾸릴 수 있는 배: 기함을 뺀 함대의 배(빌린 배 제외) + 이 항구 도크의 배 */
  SQ.shipPool = function (c) {
    var s = S(), out = [];
    if (fleetAt(c.id)) s.fleet.ships.forEach(function (sh, i) { if (i > 0 && !sh.loan) out.push({ sh: sh, from: 'fleet' }); });
    (G.Dock ? G.Dock.list(c) : []).forEach(function (sh) { if (!sh.loan) out.push({ sh: sh, from: 'dock' }); });
    return out;
  };
  SQ.matePool = function () { return S().mates.filter(function (m) { return m && G.MATE[m.id]; }); };
  /** 고른 배·부하로 꾸릴 수 있는지와 선원 배치를 미리 계산한다. */
  SQ.check = function (c, kind, ships, mates, companyId) {
    var s = S(), b = SQ.base(c, companyId), Kk = K();
    var crew = SQ.crewNeed(ships), wage = SQ.wageOf(mates, crew), need = wage * 12 * Kk.wageYears, why = null;
    var uniqueShips = new Set(ships);
    var fromFleet = s.fleet.ships.slice(1).filter(function (sh) { return uniqueShips.has(sh); });
    var crewLeft = s.fleet.crew;
    if (c && fleetAt(c.id) && fromFleet.length) {
      var maxLeft = R.crewMax() - U.sum(fromFleet, function (sh) { return sh.crewMax; });
      crewLeft = Math.min(crewLeft, maxLeft);
    }
    var off = s.fleet.crew - crewLeft, crewFromFleet = Math.min(off, crew);
    var crewFromWaiting = c ? Math.min(SQ.waitingCrew(c.id, companyId), crew - crewFromFleet) : 0;
    if (companyId && (!b || !b.canForm)) why = '자신이 이사 이상인 회사의 본부에서 꾸릴 수 있다';
    else if (companyId && (!s.loc || s.loc.mode !== 'city' || s.loc.city !== c.id)) why = '회사 본부가 있는 항구에서 꾸릴 수 있다';
    else if (!b) why = '이곳은 본부가 아니다';
    else if (b.kinds.indexOf(kind) < 0) why = b.name + '에서는 ' + SQ.KIND[kind] + U.jx(SQ.KIND[kind], '을/를') + ' 꾸릴 수 없다';
    else if (SQ.list(c.id, companyId).length >= Kk.perBase) why = '한 본부에는 ' + Kk.perBase + '개까지만 꾸릴 수 있다';
    else if (ships.length < Kk.minShips) why = '배가 ' + Kk.minShips + '척 이상 있어야 한다';
    else if (ships.length > Kk.maxShips) why = '배는 ' + Kk.maxShips + '척까지';
    else if (mates.length < ships.length) why = '배 수만큼(' + ships.length + '명) 부하가 있어야 한다';
    else if (mates.length > ships.length * Kk.matesPerShip) why = '부하는 배 한 척에 ' + Kk.matesPerShip + '명까지 (' + ships.length * Kk.matesPerShip + '명)';
    else if (s.player.gold + Math.max(0, s.player.bank || 0) < need) why = '임금 ' + Kk.wageYears + '년치 금화 ' + U.num(need) + '닢이 모자란다 (소지금·예금 ' + U.num(s.player.gold + Math.max(0, s.player.bank || 0)) + '닢)';
    else {
      var pool = SQ.shipPool(c).map(function (o) { return o.sh; }), matePool = SQ.matePool();
      var left = R.fleetCap() - U.sum(fromFleet, R.shipCargoCap);
      if (uniqueShips.size !== ships.length || ships.some(function (sh) { return pool.indexOf(sh) < 0; })) why = '고른 배를 다시 확인하십시오';
      else if (new Set(mates.map(function (m) { return m.id; })).size !== mates.length || mates.some(function (m) { return matePool.indexOf(m) < 0; })) why = '고른 부하를 다시 확인하십시오';
      else if (fromFleet.length && R.used() > left) why = '함대의 짐이 많아 배를 뺄 수 없다 (짐 ' + U.num(R.used()) + '통 · 남는 배 적재 ' + U.num(left) + '통)';
    }
    return { ok: !why, why: why, wage: wage, need: need, crew: crew, crewLeft: crewLeft, crewFromFleet: crewFromFleet,
      crewFromWaiting: crewFromWaiting, crewToWaiting: off - crewFromFleet, crewHired: crew - crewFromFleet - crewFromWaiting };
  };
  /** 꾸린다 (UI 없이 — 시험·창이 함께 쓴다). 성공하면 함대 */
  SQ.form = function (c, kind, ships, mates, name, companyId) {
    var s = S(), chk = SQ.check(c, kind, ships, mates, companyId); if (!chk.ok) return null;
    var x = st();
    // 돈: 소지금 먼저, 모자라면 예금
    var pay = chk.need, g = Math.min(s.player.gold, pay); s.player.gold -= g; pay -= g;
    if (pay > 0) s.player.bank -= pay;
    // 배: 함대·도크에서 뺀다
    var dock = G.Dock ? G.Dock.list(c) : [];
    ships.forEach(function (sh) {
      var i = s.fleet.ships.indexOf(sh); if (i > 0) s.fleet.ships.splice(i, 1);
      var j = dock.indexOf(sh); if (j >= 0) G.Dock.take(c, j);
    });
    s.fleet.crew = chk.crewLeft;
    addWaitingCrew(c.id, chk.crewToWaiting - chk.crewFromWaiting, companyId);
    // 부하: 제독 곁을 떠난다
    var ms = mates.map(function (m) {
      if (G.R.decorReturn) G.R.decorReturn(m);   // 선실 장식은 기함에 두고 간다
      var i = s.mates.indexOf(m); if (i >= 0) s.mates.splice(i, 1);
      if (s.leaving) { var k = s.leaving.indexOf(m.id); if (k >= 0) s.leaving.splice(k, 1); }
      var copy = Object.assign({}, m); delete copy.role; delete copy.ship; delete copy.room; delete copy.roomType;
      copy.loyal = m.loyal == null ? 70 : m.loyal;
      return copy;
    });
    if (G.Cabins) G.Cabins.ensembleBuffClear();
    R.tidyCaptains(); if (G.CrewAuto) G.CrewAuto.refresh();
    var b = SQ.base(c, companyId);
    var q = { id: 'sq' + (++x.seq), base: c.id, kind: kind, name: name || nameFor(c, kind, companyId), made: dn(), madeDay: s.day,
      ships: ships.slice(), mates: ms, crew: chk.crew, movedCrew: chk.crewFromFleet, purse: chk.need, lastWage: chk.wage, capital: 0, zone: b.zone,
      at: { mode: kind === 'pirate' ? 'cruise' : 'port', city: c.id, since: s.day }, route: null, log: [] };
    if (companyId) q.company = companyId;
    assign(q);
    x.list.push(q);
    log(q, c.name + '에서 ' + q.name + U.jx(q.name, '을/를') + ' 꾸렸다 — 배 ' + ships.length + '척 · 부하 ' + ms.length + '명 · 선원 ' + q.crew + '명.' +
      (chk.crewToWaiting ? ' 선원 ' + chk.crewToWaiting + '명은 본부에 남았다.' : ''), true);
    if (G.Game.cityHud) try { G.Game.cityHud(); } catch (e) { /* 도시가 아니면 없다 */ }
    return q;
  };
  /** 상선대 항로를 정한다 */
  /** 항로를 열 수 없는 까닭 (없으면 null) — 회사 서기가 새 항로를 고를 때 (js/systems/firm.js) */
  SQ.routeProblem = routeProblem;
  SQ.portProblem = tradeProblem;
  /** 한 왕복으로 남길 어림 (두 항구에서 가장 남는 물건을 짐칸 가득 — 시장은 움직이지 않는다) */
  SQ.roundTrip = function (q, a, b) {
    var budget = null;
    var ga = SQ.bestGood(a, b, q, budget), gb = SQ.bestGood(b, a, q, budget);
    var pa = ga ? SQ.plan(q, a, b, ga, budget) : null, pb = gb ? SQ.plan(q, b, a, gb, budget) : null;
    var days = 2 * (SQ.legDays(q, a, b) + K().portDays);
    return { profit: (pa ? pa.profit : 0) + (pb ? pb.profit : 0), days: days, ga: ga, gb: gb };
  };
  SQ.setRoute = function (q, a, b, ga, gb) {
    if (!q || q.kind !== 'merchant' || routeProblem(a, b)) return false;
    q.route = { a: a, b: b, ga: ga || 'auto', gb: gb === undefined ? 'auto' : gb };
    delete q.routeBlocked;
    log(q, '항로: ' + cityName(a) + ' ⇄ ' + cityName(b) + ' (' + (q.route.ga === 'auto' ? '알아서' : goodName(q.route.ga)) + ' / ' + (!q.route.gb ? '빈 배' : q.route.gb === 'auto' ? '알아서' : goodName(q.route.gb)) + ')');
    return true;
  };
  function disbandPlan(q) {
    var s = S(), squads = s && s.squads, i = squads && squads.list ? squads.list.indexOf(q) : -1;
    if (i < 0) return { why: '이미 해산했거나 확인할 수 없는 함대입니다.' };
    var here = fleetAt(q.base), fleetSlots = here ? Math.max(0, G.MAX_SHIPS - s.fleet.ships.length) : 0;
    var dockSlots = G.Dock.free(q.base), missing = q.ships.length - fleetSlots - dockSlots;
    if (missing > 0) return { why: '배를 둘 자리가 ' + missing + '척분 모자랍니다. 해산할 배 ' + q.ships.length +
      '척 · 함대 빈자리 ' + fleetSlots + '척 · 본부 도크 빈자리 ' + dockSlots + '척. 함대나 도크에 자리를 만든 뒤 다시 해산하십시오.' };
    var fleet = q.ships.slice(0, fleetSlots), dock = q.ships.slice(fleetSlots);
    var crew = Math.max(0, q.crew || 0);
    var room = here ? Math.max(0, R.crewMax() + U.sum(fleet, function (sh) { return sh.crewMax; }) - s.fleet.crew) : 0;
    var crewToFleet = Math.min(crew, room);
    return { index: i, fleet: fleet, dock: dock, crewToFleet: crewToFleet, crewToWaiting: crew - crewToFleet };
  }
  /** 배·선원·부하·금고는 모든 배의 자리가 있을 때 함께 옮긴다. */
  SQ.disband = function (q) {
    var plan = disbandPlan(q); if (plan.why || !G.Dock.putAll(q.base, plan.dock)) return null;
    var s = S(), x = s.squads;
    var res = { toFleet: plan.fleet.map(function (sh) { return sh.name; }), toDock: plan.dock.map(function (sh) { return sh.name; }),
      crewToFleet: plan.crewToFleet, crewToWaiting: plan.crewToWaiting, mates: [], money: Math.max(0, Math.floor(q.purse)) };
    var cg = q.at && q.at.cargo; if (cg && cg.q) { res.money += Math.round(cg.cost * cg.q / Math.max(1, cg.q0 || cg.q)); }
    addVault(q.base, res.money, q.company);
    plan.fleet.forEach(function (sh) { s.fleet.ships.push(sh); });
    s.fleet.crew += res.crewToFleet;
    if (G.CrewOrigins) G.CrewOrigins.join(s, res.crewToFleet, q.base);
    addWaitingCrew(q.base, res.crewToWaiting, q.company);
    q.mates.forEach(function (m) {
      if (s.mates.some(function (y) { return y.id === m.id; })) return;
      var back = Object.assign({}, m); back.role = 'none'; delete back.ship;
      s.mates.push(back); res.mates.push(mateName(m));
    });
    x.list.splice(plan.index, 1);
    if (G.Firm) G.Firm.onSquadDisband(q);
    R.tidyCaptains(); if (G.CrewAuto) G.CrewAuto.refresh();
    G.State.log(q.name + U.jx(q.name, '을/를') + ' 해산했다. 선원 ' + res.crewToFleet + '명은 함대로 돌아갔고 ' + res.crewToWaiting + '명은 본부에 남았다.');
    if (s.loc && s.loc.mode === 'city' && G.Game.cityHud) G.Game.cityHud();
    return res;
  };

  // ================================================================ 바다: 우리 함대가 보인다
  /** 지금 함대가 있는 자리 [경도, 위도] (없으면 null) */
  SQ.pos = function (q) {
    var s = S(), at = q.at;
    if (q.kind === 'pirate') {
      var c = G.CITY_DATA[q.base]; if (!c) return null;
      var d = dockOf(c), h = Math.abs(U.strHash(q.id + ':' + Math.floor(s.day / 7)));   // 이레마다 본부 둘레의 다른 바다를 돈다
      for (var k = 0; k < 16; k++) {
        var a = ((h + k * 47) % 360) * Math.PI / 180, r = Math.max(0.6, (1 + ((h >> 9) % 30) / 10) * (1 - k / 20)), x = d[1] + Math.cos(a) * r, y = d[0] + Math.sin(a) * r;
        if (!G.Geo.isSea || G.Geo.isSea(x, y, 0.5)) return [x, y];
      }
      return [d[1], d[0]];
    }
    if (!at || at.mode !== 'sail') return null;
    var p = legPath(at.from, at.to); if (!p) return null;
    var f = U.clamp((s.day - at.d0) / Math.max(1, at.eta - at.d0), 0, 1), L = G.Nav.length(p), want = L * f, acc = 0;
    for (var i = 1; i < p.length; i++) {
      var seg = Math.hypot(G.Geo.wrapLon(p[i][0] - p[i - 1][0]), p[i][1] - p[i - 1][1]);
      if (acc + seg >= want) { var t = seg ? (want - acc) / seg : 0; return [p[i - 1][0] + G.Geo.wrapLon(p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, Math.atan2(p[i][1] - p[i - 1][1], G.Geo.wrapLon(p[i][0] - p[i - 1][0]))]; }
      acc += seg;
    }
    return p[p.length - 1];
  };
  /** sea.js spawnNpcs: 가까운 우리 함대를 바다에 띄운다 (한 번에 하나) */
  SQ.spawn = function (npcs) {
    var s = S(); if (!st() || !s.loc || s.loc.mode !== 'sea') return null;
    var l = s.loc, near = K().seaNear;
    var list = SQ.list().filter(function (q) { return !SQ.problem(q) && !(npcs || []).some(function (n) { return n.squad === q.id; }); });
    for (var i = 0; i < list.length; i++) {
      var q = list[i], p = SQ.pos(q); if (!p) continue;
      if (G.Geo.dist(l.lon, l.lat, p[0], p[1]) > near) continue;
      if (G.Geo.isSea && !G.Geo.isSea(p[0], p[1], 0.3)) continue;
      var head = p[2] != null ? p[2] : U.rf(0, 6.28);
      return { id: 'squad_' + q.id + '_' + s.day, kind: q.kind === 'pirate' ? 'pirate' : 'merchant', squad: q.id, friendly: true, lon: p[0], lat: p[1], heading: head,
        n: q.ships.length, K: 0.5, spd: q.kind === 'pirate' ? 0.6 : Math.max(0.5, SQ.speed(q)), life: 30, hostile: false, zone: G.Ships.zone(p[0], p[1]),
        label: '제독의 ' + q.name, ships: q.ships.map(function (sh) { return sh.type; }) };
    }
    return null;
  };
  /** sea.js hail: 우리 함대에 신호를 보냈다 */
  SQ.hail = async function (n) {
    var q = SQ.get(n.squad); if (!q) { await UI.say('신호가 끊겼다.', {}); return; }
    var m = q.mates[0], who = m ? { name: mateName(m) + ' (' + q.name + ')', portrait: G.Scenes.mateSpec ? G.Scenes.mateSpec(m.id) : null, half: G.Img.chain.mateHalf ? G.Img.chain.mateHalf(m.id) : null } : { name: q.name + ' 갑판장' };
    var at = q.at || {}, t;
    if (q.kind === 'pirate') t = '두목! ' + (G.Ships.ZONE_NAME[q.zone] || '이 바다') + U.jx(G.Ships.ZONE_NAME[q.zone] || '이 바다', '은/는') + ' 우리 깃발 아래 있소. 지난달에 ' + U.num(q.lastMonth || 0) + '닢을 남겼고, 두목 나라의 배는 손대지 않았소. 이 바다의 해적들도 두목 함대에는 덤비지 않을 거요.';
    else if (at.mode === 'sail' && at.diverting) t = '제독! ' + cityName(at.to) + U.jx(cityName(at.to), '으로/로') + ' 피항하는 중이오.' + (at.cargo && at.cargo.q ? ' 짐은 배에 싣고 있소.' : '');
    else if (at.mode === 'sail') t = '제독! ' + cityName(at.from) + '에서 ' + cityName(at.to) + U.jx(cityName(at.to), '으로/로') + ' 가는 길이오.' + (at.cargo ? ' ' + goodName(at.cargo.g) + ' ' + U.num(at.cargo.q) + '통을 실었소.' : ' 빈 배요.') + ' ' + Math.max(0, at.eta - S().day) + '일이면 닿소. 지금까지 남긴 돈은 ' + U.num(q.profit || 0) + '닢이오.';
    else t = '제독, ' + q.name + '이오. 바람이 좋소!';
    await UI.say(t, who);
    n.cooldown = 10;
  };

  // ================================================================ 창: 본부 메뉴 「상선대·해적단」
  function statusText(q) {
    var at = q.at || {}, cargo = at.cargo && at.cargo.q ? ' · ' + goodName(at.cargo.g) + ' ' + U.num(at.cargo.q) + '통 보관' : '';
    if (q.kind === 'merchant') {
      if (at.mode === 'hold') return '피항할 항구를 찾는 중 — ' + routeNotice(q, at.why) + cargo;
      if (at.mode === 'sail' && at.diverting) return cityName(at.to) + '에 피항하는 중 (' + Math.max(0, at.eta - S().day) + '일 남음)' + cargo;
      var why = q.route && routeProblem(q.route.a, q.route.b);
      if (at.mode === 'port' && why) return cityName(at.city) + '에서 출항 대기 — ' + routeNotice(q, why) + cargo;
    }
    var p = SQ.problem(q); if (p) return '멈춤 — ' + p;
    if (q.kind === 'pirate') return (G.Ships.ZONE_NAME[q.zone] || '근해') + '를 돌며 상선을 노린다';
    if (at.mode === 'sail') return cityName(at.from) + ' → ' + cityName(at.to) + ' (' + Math.max(0, at.eta - S().day) + '일 남음)' + (at.cargo ? ' · ' + goodName(at.cargo.g) + ' ' + U.num(at.cargo.q) + '통' : ' · 빈 배');
    if (at.sheltered) return cityName(at.city) + '에 피항 중' + cargo;
    return cityName(at.city) + '에서 짐을 부리는 중';
  }
  SQ.statusText = statusText;
  function routeText(q) {
    var r = q.route; if (!r) return '항로 없음';
    return cityName(r.a) + ' ⇄ ' + cityName(r.b) + ' · 가는 짐 ' + (r.ga === 'auto' ? '알아서' : goodName(r.ga)) + ' · 오는 짐 ' + (!r.gb ? '빈 배' : r.gb === 'auto' ? '알아서' : goodName(r.gb));
  }
  /** 본부 메뉴 항목 */
  function menuLabel(b) { return b.type === 'company' ? '개인 상선대' : b.kinds.length > 1 ? '상선대·해적단' : '상선대'; }
  SQ.menuItem = function (c, companyId) {
    var b = SQ.base(c, companyId); if (!b) return null;
    var n = SQ.list(c.id, companyId).length;
    return { label: menuLabel(b), icon: 'ship', sub: n + '/' + K().perBase + ' · 금고 ' + U.num(SQ.vault(c.id, companyId)) + '닢', onClick: function () { return SQ.manage(c, companyId); } };
  };
  function vaultOptions(c, companyId) {
    var v = SQ.vault(c.id, companyId), gold = S().player.gold;
    return [
      { label: '본부 금고에서 꺼낸다', icon: 'coin', value: 'take', right: U.num(v) + '닢', disabled: v <= 0 },
      { label: '본부 금고에 넣는다', icon: 'chest', value: 'put', right: '소지금 ' + U.num(gold) + '닢', disabled: gold <= 0 }
    ];
  }
  SQ.vaultItem = function (c) {
    return { label: '본부 금고', icon: 'chest', sub: U.num(SQ.vault(c.id)) + '닢', onClick: async function () {
      if (!SQ.base(c)) return;
      var k = await UI.choose(c.name + ' 본부 금고', vaultOptions(c), { width: 560,
        text: '이곳에 소속된 상선대의 수익과 항로에서 거둔 교역소 배당이 쌓입니다.' });
      if (k === 'take') await takeVault(c);
      if (k === 'put') await putVault(c);
    } };
  };
  SQ.manage = async function (c, companyId) {
    for (;;) {
      var b = SQ.base(c, companyId); if (!b) return;
      var list = SQ.list(c.id, companyId), v = SQ.vault(c.id, companyId);
      var opts = list.map(function (q) { return { label: U.esc(q.name), right: statusText(q), icon: q.kind === 'pirate' ? 'skull' : 'ship', value: 'q:' + q.id }; });
      if (b.canForm !== false && list.length < K().perBase) b.kinds.forEach(function (k) { opts.push({ label: '새 ' + SQ.KIND[k] + U.jx(SQ.KIND[k], '을/를') + ' 꾸린다', icon: 'flag', value: 'new:' + k, right: '배 ' + K().minShips + '~' + K().maxShips + '척 · 임금 ' + K().wageYears + '년치' }); });
      var waiting = SQ.waitingCrew(c.id, companyId);
      if (waiting) {
        var here = fleetAt(c.id), room = here ? crewRoom() : 0;
        opts.push({ label: '대기 선원을 태운다', icon: 'people', value: 'board', disabled: !room,
          right: '대기 ' + waiting + '명 · ' + (here ? '함대 빈자리 ' + room + '명' : '먼저 함대를 이 항구로 데려오십시오') });
      }
      opts = opts.concat(vaultOptions(c, companyId));
      var k = await UI.choose(c.name + ' ' + b.name + ' — ' + menuLabel(b), opts, { width: 820,
        text: '<span style="font-size:16px">본부 금고 <b>' + U.num(v) + '닢</b> — ' + (b.type === 'company' ? '이 본부에 둔 개인 상선대의 수익이 쌓인다.' : '상선대·해적단이 벌어 온 돈이 쌓인다.') + ' 임금은 함대마다 적립금에서 달마다 저절로 치른다.<br>' +
          (b.canForm === false ? '<span class="muted">이사 이상이 되면 이 본부에서 새 상선대를 꾸릴 수 있다.</span><br>' : '') +
          '<small class="muted">한 본부에 ' + K().perBase + '개까지 · 배 ' + K().minShips + '~' + K().maxShips + '척 · 배 한 척에 부하 1~' + K().matesPerShip + '명 · 꾸릴 때 임금 ' + K().wageYears + '년치를 적립금으로 넣는다. 벌어 온 돈·해적질 명성의 ' + Math.round(K().fameShare * 100) + '%가 제독에게 쌓인다.' +
          (b.kinds.indexOf('pirate') >= 0 ? ' 해적단은 이 바다의 상선을 털고(제독 나라의 배는 건드리지 않는다) 제독의 배와 상선대를 지킨다.' : '') + '</small></span>' });
      if (k == null) return;
      if (k === 'take') await takeVault(c, companyId);
      else if (k === 'put') await putVault(c, companyId);
      else if (k === 'board') await boardWaiting(c, companyId);
      else if (k.indexOf('new:') === 0) await formWin(c, k.slice(4), companyId);
      else if (k.indexOf('q:') === 0) await detail(c, list.find(function (q) { return 'q:' + q.id === k; }));
    }
  };
  async function boardWaiting(c, companyId) {
    if (!fleetAt(c.id)) return;
    var s = S(), waiting = SQ.waitingCrew(c.id, companyId), room = crewRoom(), max = Math.min(waiting, room);
    if (!max) return;
    var n = await UI.number({ title: '대기 선원을 태운다', text: '본부 대기 ' + waiting + '명 · 함대 빈자리 ' + room + '명', min: 0, max: max, value: max, unit: '명' });
    if (!n || s !== S() || !fleetAt(c.id)) return;
    if (n > Math.min(SQ.waitingCrew(c.id, companyId), crewRoom())) {
      await UI.alert('대기 선원 수나 함대 빈자리가 달라졌습니다. 다시 확인하십시오.', '대기 선원');
      return;
    }
    s.fleet.crew += n;
    if (G.CrewOrigins) G.CrewOrigins.join(s, n, c);
    addWaitingCrew(c.id, -n, companyId);
    if (G.CrewAuto) G.CrewAuto.refresh();
    if (G.Game.cityHud) G.Game.cityHud();
    UI.toast('본부에서 기다리던 선원 ' + n + '명이 함대에 올랐다.', 'people');
  }
  async function takeVault(c, companyId) {
    var v = SQ.vault(c.id, companyId); if (v <= 0) return;
    var n = await UI.number({ title: '본부 금고에서 꺼낸다', text: '금고 ' + U.num(v) + '닢 · 소지금 ' + U.num(S().player.gold) + '닢', min: 0, max: v, value: v, unit: '닢' });
    if (!n) return;
    addVault(c.id, -n, companyId); S().player.gold += n;
    UI.toast('본부 금고에서 금화 ' + U.num(n) + '닢을 꺼냈다.', 'coin');
    if (G.Game.cityHud) try { G.Game.cityHud(); } catch (e) { /* */ }
  }
  async function putVault(c, companyId) {
    var g = S().player.gold; if (g <= 0) return;
    var n = await UI.number({ title: '본부 금고에 넣는다', text: '소지금 ' + U.num(g) + '닢 · 금고 ' + U.num(SQ.vault(c.id, companyId)) + '닢 — 적립금이 모자란 함대의 임금도 이 금고에서 치른다.', min: 0, max: g, value: Math.min(g, 10000), unit: '닢' });
    if (!n) return;
    S().player.gold -= n; addVault(c.id, n, companyId);
    UI.toast('본부 금고에 금화 ' + U.num(n) + '닢을 넣었다.', 'chest');
  }

  /** 꾸리기 창: 배·부하를 고른다 */
  function formWin(c, kind, companyId) {
    var s = S(), pool = SQ.shipPool(c), mates = SQ.matePool(), Kk = K();
    if (pool.length < Kk.minShips) {
      return UI.alert('<b>배가 모자랍니다.</b><br>' + SQ.KIND[kind] + U.jx(SQ.KIND[kind], '은/는') + ' 배 ' + Kk.minShips + '척 이상이 있어야 꾸릴 수 있습니다. 기함을 뺀 함대의 배와 이 항구 도크에 맡긴 배를 쓸 수 있습니다 (지금 ' + pool.length + '척).', SQ.KIND[kind] + ' 꾸리기');
    }
    if (mates.length < Kk.minShips) {
      return UI.alert('<b>부하가 모자랍니다.</b><br>배 한 척에 부하 한 사람이 선장으로 올라야 합니다 — ' + Kk.minShips + '명 이상 (지금 ' + mates.length + '명). 술집에서 항해사를 더 고용하십시오.', SQ.KIND[kind] + ' 꾸리기');
    }
    var selS = {}, selM = {};
    var skOf = function (m) {
      var d = G.MATE[m.id] || {}, sk = d.sk || {};
      return Object.keys(sk).filter(function (k) { return sk[k] > 0; }).sort(function (a, b) { return sk[b] - sk[a]; }).slice(0, 4).map(function (k) {
        var name = G.SKILL_BY_ID[k] ? G.SKILL_BY_ID[k].name : k;
        return (G.I18N ? G.I18N.tx(name) : name) + sk[k];
      }).join(' ');
    };
    var rowsS = pool.map(function (o, i) { var sh = o.sh, t = G.SHIP[sh.type] || {}; return '<label class="sq-row"><input type="checkbox" data-s="' + i + '"> <b>' + U.esc(sh.name) + '호</b> <span class="muted">' + U.esc(t.name || '') + ' · 적재 ' + U.num(R.shipCargoCap(sh)) + ' · 포 ' + (sh.guns ? sh.guns.n : 0) + ' · 내구 ' + Math.round(sh.hp) + '/' + sh.maxHp + ' · ' + (o.from === 'dock' ? '도크' : '함대') + '</span></label>'; }).join('');
    var rowsM = mates.map(function (m, i) { var d = G.MATE[m.id]; return '<label class="sq-row"><input type="checkbox" data-m="' + i + '"> <b>' + U.esc(d.name) + '</b> <span class="muted">' + skOf(m) + ' · 급료 ' + U.num(mateWage(m)) + '닢/달 · 충성 ' + (m.loyal == null ? 70 : m.loyal) + (m.role === 'first' ? ' · 부관' : '') + '</span></label>'; }).join('');
    var html = '<style>.sq-cols{display:flex;gap:14px}.sq-col{flex:1;max-height:330px;overflow:auto;border:1px solid rgba(80,50,20,.25);padding:6px;border-radius:6px}.sq-row{display:block;font-size:15px;line-height:1.5;padding:3px 2px;cursor:pointer}.sq-row input{transform:scale(1.2);margin-right:4px}.sq-sum{margin-top:10px;font-size:16px;line-height:1.55}</style>' +
      '<div class="sq-cols"><div class="sq-col"><div style="font-weight:700;margin-bottom:4px">배 (' + Kk.minShips + '~' + Kk.maxShips + '척)</div>' + rowsS + '</div>' +
      '<div class="sq-col"><div style="font-weight:700;margin-bottom:4px">부하 (배 수 ~ 배 수×' + Kk.matesPerShip + '명)</div>' + rowsM + '</div></div>' +
      '<div class="sq-sum"></div>';
    var pickedShips = function () { return pool.filter(function (o, i) { return selS[i]; }).map(function (o) { return o.sh; }); };
    var pickedMates = function () { return mates.filter(function (m, i) { return selM[i]; }); };
    var win = UI.window({ title: baseName(c.id, companyId) + ' — 새 ' + SQ.KIND[kind] + ' 꾸리기', icon: 'flag', width: 960, html: html,
      buttons: [{ label: '그만둔다', value: null }, { label: '꾸린다', value: 'ok', cls: 'navy', id: 'okBtn' }] });
    var sum = win.content.querySelector('.sq-sum');
    function refresh() {
      var ss = pickedShips(), mm = pickedMates(), chk = SQ.check(c, kind, ss, mm, companyId);
      sum.innerHTML = G.T('배 <b>{ships}</b>척 · 부하 <b>{mates}</b>명 · 선원 {crew}명 · 한 달 임금 <b>{wage}</b>닢 → {years}년치 적립금 <b>{fund}</b>닢', {
        ships: ss.length, mates: mm.length, crew: chk.crew, wage: U.num(chk.wage), years: Kk.wageYears, fund: U.num(chk.need)
      }) +
        ' <span class="muted">(소지금 ' + U.num(s.player.gold) + ' · 예금 ' + U.num(Math.max(0, s.player.bank || 0)) + ')</span><br>' +
        '선원 배치 · 제독 함대에 ' + chk.crewLeft + '명 남음 · ' + SQ.KIND[kind] + '에 ' + chk.crew + '명' +
        ' (제독 함대에서 ' + chk.crewFromFleet + '명 · 본부 대기에서 ' + chk.crewFromWaiting + '명 · 새로 고용 ' + chk.crewHired + '명)' +
        ' · 본부에 내려 대기 ' + chk.crewToWaiting + '명<br>' +
        (chk.ok ? '<span style="color:#2a6a2a">꾸릴 수 있습니다.</span>' : '<span class="warn-text">' + U.esc(chk.why) + '</span>');
      if (win.okBtn) { win.okBtn.disabled = !chk.ok; win.okBtn.classList.toggle('disabled', !chk.ok); }
    }
    U.$$('input[data-s]', win.content).forEach(function (el) { el.onchange = function () { selS[+el.getAttribute('data-s')] = el.checked; refresh(); }; });
    U.$$('input[data-m]', win.content).forEach(function (el) { el.onchange = function () { selM[+el.getAttribute('data-m')] = el.checked; refresh(); }; });
    refresh();
    return win.result.then(async function (v) {
      if (v !== 'ok') return;
      var ss = pickedShips(), mm = pickedMates(), chk = SQ.check(c, kind, ss, mm, companyId);
      if (!chk.ok) { await UI.alert(U.esc(chk.why), SQ.KIND[kind] + ' 꾸리기'); return; }
      if (mm.some(function (m) { return m.role === 'first'; }) && !(await UI.confirm('부관도 함대와 함께 떠납니다. 그래도 꾸리겠습니까?', '꾸린다', '그만둔다'))) return;
      var q = SQ.form(c, kind, ss, mm, null, companyId);
      if (!q) { await UI.alert(U.esc(SQ.check(c, kind, ss, mm, companyId).why), SQ.KIND[kind] + ' 꾸리기'); return; }
      UI.toast(q.name + U.jx(q.name, '을/를') + ' 꾸렸다! 적립금 ' + U.num(q.purse) + '닢', 'flag', 5200);
      if (kind === 'merchant') await routeWin(q);
      else await UI.say('두목, ' + (G.Ships.ZONE_NAME[q.zone] || '이 바다') + '는 이제 우리 바다요. 상선을 털고 근해 교역과 보호비를 걷겠소. 두목 나라의 배와 두목의 상선대는 건드리는 놈이 없게 지키겠소.', { name: mateName(q.mates[0]), portrait: G.Scenes.mateSpec(q.mates[0].id) });
    });
  }
  SQ.formWin = formWin;

  /** 항로 정하기: 출발 항구 A · 도착 항구 B · 가는 짐 · 오는 짐 */
  async function pickCity(title, base, not) {
    var s = S(), B = G.CITY_DATA[base];
    var list = Array.from(new Set((s.known || []).concat([base]))).filter(function (id) { return id !== not && !tradeProblem(id); }).map(R.city);
    list.sort(function (a, b) { return G.Geo.dist(B.lon, B.lat, a.lon, a.lat) - G.Geo.dist(B.lon, B.lat, b.lon, b.lat); });
    return UI.choose(title, list.map(function (c) { return { label: U.esc(c.name), right: (G.REGIONS[c.region] || '') + ' · ' + Math.round(G.Geo.dist(B.lon, B.lat, c.lon, c.lat)) + '°' + (c.id === base ? ' · 본부' : ''), value: c.id, icon: 'anchor', cat: G.REGIONS[c.region] }; }), { width: 640 });
  }
  async function pickGood(q, title, a, b, allowNone) {
    var A = G.CITY_DATA[a], Bc = G.CITY_DATA[b], budget = Math.max(0, Math.floor(q.purse - SQ.wage(q) * K().keepMonths));
    var goods = R.cityGoods(A).filter(function (g) { return G.GOOD[g]; }).map(function (g) { var bp = R.buyPrice(A, g), sp = sellPrice(Bc, g, R.directTrade(A, Bc, g)), pl = SQ.plan(q, a, b, g, budget); return { g: g, bp: bp, sp: sp, m: sp - bp, trip: pl ? pl.profit : 0, tq: pl ? pl.q : 0 }; });
    goods.sort(function (x, y) { return y.trip - x.trip || y.m - x.m; });
    var opts = [{ label: '알아서 — 그때그때 가장 남는 물건', value: 'auto', icon: 'compass' }];
    if (allowNone) opts.push({ label: '빈 배로 돌아온다', value: '', icon: 'anchor' });
    goods.forEach(function (o) { opts.push({ label: U.esc(goodName(o.g)), right: A.name + ' ' + U.num(o.bp) + ' → ' + Bc.name + ' ' + U.num(o.sp) + ' · ' + (o.tq ? '한 짐 ' + U.num(o.tq) + '통 약 +' + U.num(o.trip) + '닢' : '남지 않음'), value: o.g, icon: 'sack' }); });
    return UI.choose(title, opts, { width: 820, text: '<small class="muted">지금 시세로 어림한 한 짐의 이익 (사고팔수록 값이 움직여, 남는 만큼만 싣는다). 남지 않는 때에는 빈 배로 간다.</small>' });
  }
  async function routeWin(q) {
    var a = await pickCity(q.name + ' — 출발 항구 (짐을 싣는 곳)', q.base, null); if (a == null) return false;
    var b = await pickCity(q.name + ' — 도착 항구 (' + cityName(a) + '에서 실은 짐을 파는 곳)', q.base, a); if (b == null) return false;
    var ga = await pickGood(q, cityName(a) + '에서 실어 ' + cityName(b) + '에 팔 물건', a, b, false); if (ga == null) return false;
    var gb = await pickGood(q, cityName(b) + '에서 실어 ' + cityName(a) + '에 팔 물건', b, a, true); if (gb == null) return false;
    if (!SQ.setRoute(q, a, b, ga, gb || null)) {
      await UI.alert(U.esc(routeProblem(a, b) || '항로의 입항 조건을 다시 확인하십시오.'), '항로를 정할 수 없습니다');
      return false;
    }
    var d1 = SQ.legDays(q, a, b);
    UI.toast(q.name + ' 항로: ' + cityName(a) + ' ⇄ ' + cityName(b) + ' (편도 약 ' + d1 + '일)', 'compass', 5200);
    return true;
  }
  SQ.routeWin = routeWin;

  async function detail(c, q) {
    if (!q) return;
    for (;;) {
      var mates = q.mates.map(function (m) {
        var name = mateName(m), loyal = Math.round(m.loyal == null ? 70 : m.loyal);
        return U.esc(G.I18N ? G.I18N.tx(name) : name) + ' <span class="muted">' + G.T('(충성 {loyal})', { loyal: loyal }) + '</span>';
      }).join(', ');
      var ships = q.ships.map(function (sh) { return U.esc(sh.name) + '호 <span class="muted">' + U.esc((G.SHIP[sh.type] || {}).name || '') + ' · 선장 ' + U.esc(SQ.captainOf(q, sh)) + '</span>'; }).join('<br>');
      var logs = (q.log || []).slice(0, 6).map(function (e) { var d = { y: Math.floor(e.d / 10000), m: Math.floor(e.d / 100) % 100, d: e.d % 100 }; return '<div><span class="muted">' + d.y + '.' + d.m + '.' + d.d + '</span> ' + U.esc(e.t) + '</div>'; }).join('');
      var wage = SQ.wage(q), alt = routeReplacement(q);
      var html = '<div style="font-size:16px;line-height:1.6">' +
        '<div><b>' + U.esc(q.name) + '</b> — ' + U.esc(statusText(q)) + '</div>' +
        (q.kind === 'merchant' ? '<div>' + U.esc(routeText(q)) + (q.route ? ' · 편도 약 ' + SQ.legDays(q, q.route.a, q.route.b) + '일 · 습격 확률 약 ' + Math.round(SQ.legRisk(q, q.route.a, q.route.b, SQ.legDays(q, q.route.a, q.route.b)) * 100) + '%' : '') + '</div>'
          : '<div>바다: ' + U.esc(G.Ships.ZONE_NAME[q.zone] || '근해') + ' · 습격에 이길 확률 약 ' + Math.round(winP(q) * 100) + '%</div>') +
        '<div style="margin-top:6px">' + ships + '</div>' +
        '<div style="margin-top:6px">' + G.T('부하: {mates} · 선원 {crew}명', { mates: mates, crew: q.crew }) + '</div>' +
        '<div style="margin-top:6px">' + G.T('한 달 임금 <b>{wage}</b>닢 · 적립금 <b>{fund}</b>닢 ({cover}) · 지금까지 남긴 돈 <b>{profit}</b>닢 · 금고로 보낸 돈 {vault}닢 · 제독에게 쌓인 명성 {fame}', {
          wage: U.num(wage), fund: U.num(q.purse), cover: G.I18N ? G.I18N.tx(wageCover(q, wage)) : wageCover(q, wage),
          profit: U.num(q.profit || 0), vault: U.num(q.toVault || 0), fame: U.num(q.fameGiven || 0)
        }) + '</div>' +
        (q.kind === 'merchant' ? '<div class="muted">항해 ' + (q.trips || 0) + '번 · 해적을 만난 것 ' + (q.raided || 0) + '번 · 잃은 배 ' + (q.lost || 0) + '척</div>' : '<div class="muted">턴 상선 ' + (q.raids || 0) + '척 · 잃은 배 ' + (q.lost || 0) + '척</div>') +
        '<div style="margin-top:8px;border-top:1px solid rgba(80,50,20,.2);padding-top:6px;font-size:15px">' + (logs || '<span class="muted">아직 기록이 없다</span>') + '</div></div>';
      var btns = [{ label: '닫는다', value: null }];
      if (q.kind === 'merchant') btns.push({ label: '항로를 정한다', value: 'route' });
      if (alt) btns.push({ label: cityName(alt.city) + ' 항로로 바꾼다', value: 'replacement' });
      btns.push({ label: '적립금을 채운다', value: 'fund' }, { label: '이름을 바꾼다', value: 'name' }, { label: '해산한다', value: 'disband' });
      var v = await UI.window({ title: q.name, icon: q.kind === 'pirate' ? 'skull' : 'ship', width: 860, html: html, buttons: btns }).result;
      if (v == null) return;
      if (v === 'route') await routeWin(q);
      else if (v === 'replacement') {
        var r0 = q.route, next = routeReplacement(q);
        if (!next) { await UI.alert('바꿀 항로의 입항 조건을 다시 확인하십시오.', '항로 변경'); continue; }
        var ga = r0.ga && r0.ga !== 'auto' && R.cityGoods(R.city(next.a)).indexOf(r0.ga) < 0 ? 'auto' : r0.ga;
        var gb = r0.gb && r0.gb !== 'auto' && R.cityGoods(R.city(next.b)).indexOf(r0.gb) < 0 ? 'auto' : r0.gb;
        if (SQ.setRoute(q, next.a, next.b, ga, gb)) UI.toast(q.name + ' 항로를 ' + cityName(next.a) + ' ⇄ ' + cityName(next.b) + U.jx(cityName(next.b), '으로/로') + ' 바꿨다.', 'compass');
      } else if (v === 'fund') {
        var s = S(), vault = SQ.vault(q.base, q.company), max = s.player.gold + vault;
        if (max <= 0) { UI.toast('넣을 금화가 없다.', 'coin'); continue; }
        var n = await UI.number({ title: q.name + ' — 적립금을 채운다', text: '소지금 ' + U.num(s.player.gold) + ' + 본부 금고 ' + U.num(vault) + '닢에서 (금고 먼저)', min: 0, max: max, value: Math.min(max, SQ.reserve(q)), unit: '닢' });
        if (n) { var fromV = Math.min(n, SQ.vault(q.base, q.company)); addVault(q.base, -fromV, q.company); s.player.gold -= n - fromV; q.purse += n; UI.toast('적립금 ' + U.num(n) + '닢을 넣었다.', 'coin'); }
      } else if (v === 'name') {
        var nm = await UI.prompt('함대 이름', q.name, 24); if (nm && String(nm).trim()) q.name = String(nm).trim();
      } else if (v === 'disband') {
        var plan = disbandPlan(q);
        if (plan.why) { await UI.alert(U.esc(plan.why), '해산'); continue; }
        if (!(await UI.confirm(U.esc(q.name) + U.jx(q.name, '을/를') + ' 해산하겠습니까?<br><small>배는 함대에 ' + plan.fleet.length + '척, 본부 도크에 ' + plan.dock.length + '척을 둡니다.<br>' +
          '선원은 함대에 ' + plan.crewToFleet + '명이 타고, ' + plan.crewToWaiting + '명은 본부에서 기다립니다.<br>' +
          '부하들은 제독 곁으로 돌아오고, 적립금과 실은 짐 값은 본부 금고로 옮깁니다.</small>', '해산한다', '그만둔다', '해산'))) continue;
        var r = SQ.disband(q);
        if (!r) { await UI.alert(U.esc(disbandPlan(q).why || '배를 둘 자리를 다시 확인하십시오.'), '해산'); continue; }
        await UI.alert(U.esc(q.name) + U.jx(q.name, '을/를') + ' 해산했다.<br>' + (r.toFleet.length ? '함대로: ' + r.toFleet.map(U.esc).join('·') + '호<br>' : '') + (r.toDock.length ? '도크로: ' + r.toDock.map(U.esc).join('·') + '호<br>' : '') + (r.mates.length ? '돌아온 부하: ' + r.mates.map(U.esc).join('·') + '<br>' : '') +
          '선원은 함대로 ' + r.crewToFleet + '명 · 본부 대기 ' + r.crewToWaiting + '명<br>본부 금고로: 금화 ' + U.num(r.money) + '닢', '해산');
        return;
      }
    }
  }
  SQ.detail = detail;

  // ================================================================ 수첩
  SQ.html = function () {
    var list = SQ.list(); if (!list.length) return '';
    var rows = list.map(function (q) {
      return '<tr><td>' + U.esc(q.name) + '</td><td>' + U.esc(statusText(q)) + '</td><td style="text-align:right">' + U.num(q.purse) + '</td><td style="text-align:right">' + U.num(q.profit || 0) + '</td></tr>';
    }).join('');
    var bases = {}; list.forEach(function (q) { bases[baseKey(q.base, q.company)] = q; });
    var vs = Object.keys(bases).map(function (key) {
      var q = bases[key];
      return U.esc(baseName(q.base, q.company)) + ' ' + U.num(SQ.vault(q.base, q.company)) + '닢';
    }).join(' · ');
    return '<div class="sep"></div><div style="font-size:17px"><b>상선대·해적단</b> <span class="muted">본부 금고: ' + vs + '</span></div>' +
      '<table class="tbl" style="width:100%;font-size:15px"><tr><th>함대</th><th>형편</th><th>적립금</th><th>남긴 돈</th></tr>' + rows + '</table>';
  };

  // ================================================================ 다른 코드에 잇기
  function hook() {
    if (SQ.hooked) return;
    if (!G.Frontier || !G.Frontier.mateReady) return;
    SQ.hooked = true;
    var mr = G.Frontier.mateReady;
    G.Frontier.mateReady = function (m) { if (m && S() && SQ.has(m.id)) return false; return mr.apply(this, arguments); };   // 함대에 나가 있는 부하는 술집·바다에 따로 나타나지 않는다
  }
  SQ.hook = hook;
  hook();
  if (!SQ.hooked) document.addEventListener('DOMContentLoaded', hook);
})(window.G = window.G || {});
