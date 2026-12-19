/* 기함의 선실 (G.Cabins) — 방의 쓰임, 부하 배치, 방의 힘, 함께 지내며 말 배우기, 충성과 떠남.
   종류는 js/data/cabins.js, 조정값은 G.BALANCE.cabins · G.BALANCE.mates (js/data/base.js), 화면은 js/ui/cabinview.js.

   저장 상태
   · 배: sh.cabins = ['deck', 'hold', 'galley', …]  (0번은 늘 갑판, 그 뒤가 고칠 수 있는 선실)
         sh.cabinEmpty = {선실 번호: 방 종류} — 손으로 비운 방은 자동 채우기에서 제외
   · 부하: m.room = 선실 번호(기함의 sh.cabins 자리), m.roomType = 그 방의 종류(기함을 바꿀 때 같은 방을 찾아 옮긴다)
           m.lgx = {말 번호: 배운 단계}, m.lgd = {말 번호: 함께 지낸 날}
           m.skd = {특기: 선실에서 지낸 날}, m.skg = {특기: 늘어난 단계}, m.skw = {특기: 그 날을 쌓은 방 종류 · 여러 방이면 '*'}
   · 제독: player.lgd = {말 번호: 날}, player.skd = {특기: 직책자에게 배운 날}
   · 함대: fleet.cabinUid = 선실을 맞춰 둔 기함, state.leaving = [떠나겠다는 부하 id]
   옛 저장 파일에는 이것들이 없다 — 쓸 때 만들어 채운다. */
(function (G) {
  'use strict';
  var U = G.U, CB = {};
  G.Cabins = CB;
  function S() { return G.Game && G.Game.state; }
  function R() { return G.R; }
  function B() { return (G.BALANCE && G.BALANCE.cabins) || {}; }
  function BM() { return (G.BALANCE && G.BALANCE.mates) || {}; }
  var FIXED_ROLE = { first: 'adjutant', nav: 'helm', surveyor: 'lookout' };

  // ---------------------------------------------------------------- 방의 수와 기함 맞추기
  /** 이 배에서 고칠 수 있는 선실 수 (갑판·조타실·함장실·부관실·파수대는 따로 늘 있다) — 큰 배일수록 많다 */
  CB.slots = function (sh) { return sh ? CB.slotsOf(sh.type) : 0; };
  /** 선종의 선실 수 — 조선소의 배 고르기·기함 변경에서도 보여 준다 (2026-11-05 피드백 「살 때 선실 수를 알고 싶다」) */
  CB.slotsOf = function (typeId) {
    var t = G.SHIP[typeId]; if (!t) return 0;
    if (t.cabins != null) return t.cabins;
    var b = B();
    return U.clamp(Math.round((t.crew[1] + t.hp) / (b.slotDiv || 22)), b.slotMin || 2, b.slotMax || 16);
  };
  CB.flagship = function () { var s = S(); return s && s.fleet && s.fleet.ships[0] || null; };
  function ensure(sh) {
    var n = CB.slots(sh) + 1;
    if (!sh.cabins) sh.cabins = ['deck'];
    sh.cabins[0] = 'deck';
    while (sh.cabins.length < n) sh.cabins.push('hold');
    if (sh.cabins.length > n) sh.cabins.length = n;
    if (sh.cabinEmpty) Object.keys(sh.cabinEmpty).forEach(function (i) { if (sh.cabinEmpty[i] !== sh.cabins[i]) delete sh.cabinEmpty[i]; });
    return sh.cabins;
  }
  /** 새 기함에서 부하들이 옮겨 갈 자리. 기존 배치는 바꾸지 않는다. */
  function flagshipSeats(sh, rooms, mates) {
    var taken = {}, seats = new Map();
    mates.forEach(function (m) {
      if (m.room == null) return;
      var want = m.roomType, seat = rooms.findIndex(function (type, i) {
        return type === want && !taken[i] && !(sh.cabinEmpty && sh.cabinEmpty[i] === type);
      });
      if (seat >= 0 && !CB.noStaff(want)) { taken[seat] = true; seats.set(m, seat); }
      else seats.set(m, null);
    });
    return seats;
  }
  /** 기함의 선실 목록 (없으면 만든다). 기함이 바뀌었으면 부하들을 같은 종류의 방으로 옮긴다 */
  CB.rooms = function () {
    var s = S(), sh = CB.flagship(); if (!sh) return [];
    var rooms = ensure(sh), f = s.fleet;
    if (f.cabinUid !== sh.uid) {
      var first = f.cabinUid == null;
      f.cabinUid = sh.uid;
      var lost = [];
      CB.ensembleBuffClear();
      flagshipSeats(sh, rooms, s.mates).forEach(function (i, m) {
        if (i != null) m.room = i;
        else { if (m.role === 'purser' && m.roomType === 'account') m.role = 'none'; delete m.room; delete m.roomType; lost.push(m); }
      });
      if (!first && lost.length && G.UI) G.UI.toast('기함이 바뀌어 ' + lost.map(function (m) { return G.MATE[m.id].name; }).join('·') + '의 방이 없어졌다 — 선실에서 다시 배치하십시오.', 'people', 6500);
    }
    return rooms;
  };
  /** 어긋난 배치를 바로잡는다: 부관·항해사·측량사·선장은 제자리가 따로 있고, 한 방에는 한 사람 */
  CB.tidy = function () {
    var s = S(); if (!s) return;
    var rooms = CB.rooms(), seen = {};
    s.mates.forEach(function (m) {
      if (m.room == null) return;
      if (FIXED_ROLE[m.role] || m.role === 'captain' || m.role === 'crew' || m.room >= rooms.length || seen[m.room] || CB.noStaff(rooms[m.room]) || (rooms[m.room] === 'account' && m.role !== 'purser')) { delete m.room; delete m.roomType; return; }
      seen[m.room] = 1; m.roomType = rooms[m.room];
    });
  };
  /** 사람을 두지 않는 방인가 (창고) */
  CB.noStaff = function (type) { var c = G.CABIN[type]; return !!(c && c.noStaff); };
  /** 옛 저장의 잘못된 창고 배치를 비운다. */
  CB.restoreStoreOccupants = function (s) {
    var f = s.fleet, sh = f && f.ships && f.ships[0];
    var rooms = sh && (f.cabinUid == null || f.cabinUid === sh.uid) && sh.cabins;
    (s.mates || []).forEach(function (m) {
      if (m.roomType === 'store' || (rooms && m.room != null && rooms[m.room] === 'store')) {
        delete m.room;
        delete m.roomType;
      }
    });
  };
  /** 창고가 늘려 주는 짐칸(통) (G.BALANCE.cabins.store · storeOther)
      · 기함: 창고 한 칸마다 배 본래 적재량 × per, max칸까지
      · 기함이 아닌 배 (2026-11-05 피드백 — 대항해시대4처럼): 선실을 창고로 고친 만큼 한 칸마다 적재량 × storeOther.per, 칸 수 제한 없음 */
  function storeBonus(sh, n, flagship) {
    var t = G.SHIP[sh.type]; if (!t) return 0;
    var k = (flagship ? B().store : B().storeOther) || {};
    var per = num0(k.per, flagship ? 0.05 : 0.03), max = flagship ? num0(k.max, 4) : CB.slots(sh);
    return Math.floor(t.cap * per * U.clamp(n, 0, max));
  }
  CB.storeBonus = function (sh) {
    var s = S(), f = s && s.fleet; if (!f || !f.ships.length) return 0;
    sh = sh || f.ships[0];
    return storeBonus(sh, CB.storeCount(sh), sh === f.ships[0]);
  };
  /** 기함이 아닌 배에서 창고 n칸이 늘려 주는 짐칸(통) */
  CB.otherStoreBonus = function (sh, n) {
    return sh && n ? storeBonus(sh, n, false) : 0;
  };
  function storeCount(sh, rooms) {
    var n = 0, max = Math.min(rooms.length, CB.slots(sh) + 1);
    for (var i = 1; i < max; i++) if (rooms[i] === 'store') n++;
    return n;
  }
  /** 이 배의 창고 칸 수 */
  CB.storeCount = function (sh) { return sh && sh.cabins ? storeCount(sh, sh.cabins) : 0; };
  function plannedCapacity(ships, rooms) {
    return U.sum(ships, function (sh) {
      var flagship = sh === ships[0], n = flagship && rooms ? storeCount(sh, rooms) : CB.storeCount(sh);
      return R().shipCargoCap(sh, storeBonus(sh, n, flagship));
    });
  }
  /** 방 하나를 고친 뒤의 짐칸 */
  CB.capacityForRoom = function (i, type) {
    var rooms = CB.rooms().slice();
    rooms[i] = type;
    return plannedCapacity(S().fleet.ships, rooms);
  };
  /** 기함을 바꾼 뒤 함대의 짐칸 */
  CB.capacityAfterFlagship = function (sh) {
    var s = S(), ships = [sh].concat(s.fleet.ships.filter(function (x) { return x !== sh; }));
    return plannedCapacity(ships);
  };
  /** 기함이 아닌 배에서 부하가 머물 수 있는 선실 수 (창고로 고친 칸은 빠진다) */
  CB.berths = function (sh) { return Math.max(0, CB.slots(sh) - CB.storeCount(sh)); };
  /** 기함이 아닌 배의 선실을 창고 n칸으로 맞춘다 (값·날짜는 조선소가 치른다). 늘릴 때는 뒤쪽 칸부터, 줄일 때는 창고를 빈 선실로 */
  CB.setStore = function (sh, n) {
    var rooms = ensure(sh), cur = CB.storeCount(sh);
    n = U.clamp(Math.round(n), 0, rooms.length - 1);
    for (var i = rooms.length - 1; i >= 1 && cur < n; i--) if (rooms[i] !== 'store') { rooms[i] = 'store'; cur++; }
    for (var j = 1; j < rooms.length && cur > n; j++) if (rooms[j] === 'store') { rooms[j] = 'hold'; cur--; }
    return cur;
  };
  /** 창고 칸 수 (센 것 / 있는 것) */
  CB.storeRooms = function () { var sh = CB.flagship(), k = B().store || {}, n = sh && sh.cabins ? sh.cabins.filter(function (x) { return x === 'store'; }).length : 0; return { n: n, used: Math.min(n, k.max != null ? k.max : 4) }; };
  /** 이 선실에 있는 부하 (없으면 null) */
  CB.occupant = function (i) {
    var sh = CB.flagship();
    return sh && sh.cabins && CB.noStaff(sh.cabins[i]) ? null : S().mates.find(function (m) { return m.room === i; }) || null;
  };
  /** 고정 자리(부관실·조타실·파수대)에 있는 부하 */
  CB.roleMate = function (role) { var s = S(); return s.mates.filter(function (m) { return m.role === role; })[0] || null; };
  /** 손으로 비워 둔 선실인가. 직접 사람을 앉히거나 「자동 배치」를 누를 때까지 비워 둔다. */
  CB.keptEmpty = function (i) { var rooms = CB.rooms(), sh = CB.flagship(); return !!(sh && sh.cabinEmpty && sh.cabinEmpty[i] === rooms[i]); };
  /** 화면에서 선실의 사람을 뺀다. 옮기기·교대 중의 임시 해제(CB.place)와 달리 빈방을 보존한다. */
  CB.vacate = function (m) {
    var rooms = CB.rooms(), sh = CB.flagship();
    if (sh && m.room != null && rooms[m.room]) { sh.cabinEmpty = sh.cabinEmpty || {}; sh.cabinEmpty[m.room] = rooms[m.room]; }
    CB.place(m, null);
  };
  /** 부하가 지금 있는 곳의 이름 */
  CB.placeName = function (m) {
    if (m.role === 'captain') return R().roleName(m);
    if (m.role === 'crew' && G.CrewAuto) return G.CrewAuto.placeName(m);   // 다른 배의 조타수·갑판·파수꾼·선실
    if (FIXED_ROLE[m.role]) return G.CABIN[FIXED_ROLE[m.role]].name;
    var rooms = CB.rooms();
    if (m.room != null && rooms[m.room] && !CB.noStaff(rooms[m.room])) return G.CABIN[rooms[m.room]].name + (m.role === 'interp' ? ' · 통역' : '');
    return m.role === 'interp' ? '통역 (방 없음)' : m.role === 'purser' ? '경리 (방 없음)' : '대기';
  };
  /** 부하를 선실 i에 둔다 (i가 null이면 방에서 뺀다). 그 방에 있던 사람은 방을 비운다 */
  CB.place = function (m, i) {
    var s = S(), rooms = CB.rooms(); buffMemo = null;
    if (i == null) { if (m.role === 'purser' && m.roomType === 'account') m.role = 'none'; delete m.room; delete m.roomType; return; }
    var type = rooms[i]; if (!type || CB.noStaff(type)) return;   // 빈 선실에는 거주할 수 있고, 창고에는 사람을 두지 않는다
    var sh = CB.flagship(); if (sh.cabinEmpty) delete sh.cabinEmpty[i];
    var old = CB.occupant(i);
    if (old && old !== m) CB.place(old, null);
    if (m.roomType === 'account' && type !== 'account' && m.role === 'purser') m.role = 'none';
    if (FIXED_ROLE[m.role] || m.role === 'captain' || m.role === 'crew') { m.role = 'none'; delete m.ship; delete m.post; }   // 다른 배에서 기함으로 데려온다
    m.room = i; m.roomType = type;
    if (type === 'account') {          // 회계실에 앉은 사람이 경리다
      s.mates.forEach(function (x) { if (x !== m && x.role === 'purser') x.role = 'none'; });
      m.role = 'purser';
    }
    if (R().tidyCaptains) R().tidyCaptains();
  };
  /** 선실 i를 type으로 고친다 (값은 치르지 않는다 — 조선소 화면이 치른다) */
  CB.remodel = function (i, type) {
    var rooms = CB.rooms(); buffMemo = null; if (i <= 0 || i >= rooms.length || !G.CABIN[type] || G.CABIN[type].fixed) return false;
    var m = CB.occupant(i);
    var sh = CB.flagship(); if (rooms[i] !== type && sh.cabinEmpty) delete sh.cabinEmpty[i];
    rooms[i] = type;
    if (m) { if (CB.noStaff(type)) CB.place(m, null); else CB.place(m, i); }
    return true;
  };

  /** 여러 선실의 완성 배치와 견적. 실제 방·금화·부하 배치는 건드리지 않는다. */
  CB.planRemodel = function (types) {
    var s = S(), sh = CB.flagship(), rooms = CB.rooms();
    var p = { ok: false, error: '', cost: 0, days: 0, changes: [], placements: [], idle: 0 };
    if (!sh || !Array.isArray(types) || types.length !== rooms.length || types[0] !== 'deck') { p.error = '선실 수가 맞지 않습니다. 선실 화면을 다시 여십시오.'; return p; }
    for (var i = 1; i < types.length; i++) {
      var c = G.CABIN[types[i]];
      if (!c || c.fixed) { p.error = '고칠 수 없는 선실 종류입니다.'; return p; }
      if (types[i] !== rooms[i]) { p.changes.push(i); p.cost += c.cost || 0; p.days += c.days || 0; }
    }
    p.rooms = types.slice();
    var taken = {}, accountTaken = s.mates.some(function (m) { return m.role === 'purser' && m.room == null; });
    s.mates.forEach(function (m) {
      if (m.room == null || !rooms[m.room] || FIXED_ROLE[m.role] || m.role === 'captain' || m.role === 'crew') return;
      p.placements.push({ id: m.id, from: m.room, type: rooms[m.room], to: null });
    });
    function seat(a, i) {
      if (i == null || taken[i] || !p.rooms[i] || CB.noStaff(p.rooms[i]) || (p.rooms[i] === 'account' && accountTaken)) return false;
      if (sh.cabinEmpty && sh.cabinEmpty[i] === p.rooms[i] && rooms[i] === p.rooms[i]) return false;
      a.to = i; taken[i] = true;
      if (p.rooms[i] === 'account') accountTaken = true;
      return true;
    }
    // 바꾸지 않는 방은 그대로, 옮긴 같은 종류의 방 → 원래 자리 → 나머지 빈자리 순서로 둔다.
    p.placements.forEach(function (a) { if (p.rooms[a.from] === a.type) seat(a, a.from); });
    p.placements.forEach(function (a) {
      if (a.to != null) return;
      for (var k = 0; k < p.rooms.length; k++) if (p.rooms[k] === a.type && seat(a, k)) break;
    });
    p.placements.forEach(function (a) { if (a.to == null) seat(a, a.from); });
    p.placements.forEach(function (a) {
      if (a.to != null) return;
      for (var k = 0; k < p.rooms.length; k++) if (seat(a, k)) break;
      if (a.to == null) p.idle++;
    });
    p.capacity = plannedCapacity(s.fleet.ships, p.rooms);
    p.over = Math.max(0, R().used() - p.capacity);
    if (p.over > 0 && p.capacity < R().fleetCap()) p.error = '완성 뒤 짐칸이 부족합니다. 짐을 ' + U.num(p.over) + '통 비운 뒤 고치십시오.';
    else if (p.cost > s.player.gold) p.error = '돈이 모자랍니다.';
    p.ok = !p.error;
    return p;
  };
  /** 견적을 다시 검사한 뒤 방·금화·거주자를 한 번에 바꾼다. 공사 날짜는 화면에서 넘긴다. */
  CB.remodelAll = function (types, expected) {
    var sh = CB.flagship(), rooms = CB.rooms();
    if (expected && (sh !== expected.ship || rooms.join(',') !== expected.rooms.join(','))) return { ok: false, error: '기함이나 선실이 바뀌었습니다. 선실 화면을 다시 여십시오.' };
    var p = CB.planRemodel(types); if (!p.ok || !p.changes.length) return p;
    var s = S();
    sh.cabins = p.rooms.slice(); s.player.gold -= p.cost;
    if (sh.cabinEmpty) p.changes.forEach(function (i) { delete sh.cabinEmpty[i]; });
    p.placements.forEach(function (a) {
      var m = s.mates.filter(function (x) { return x.id === a.id; })[0];
      if (m.role === 'purser' && (a.to == null || p.rooms[a.to] !== 'account')) m.role = 'none';
      delete m.room; delete m.roomType;
      if (a.to != null) { m.room = a.to; m.roomType = p.rooms[a.to]; if (m.roomType === 'account') m.role = 'purser'; }
    });
    CB.ensembleBuffClear();
    return p;
  };

  // ---------------------------------------------------------------- 충성과 효율
  /** 충성이 낮으면 일을 건성으로 한다: 특기·능력의 효율 (1 = 온전히) */
  CB.eff = function (m) {
    var b = BM(), lo = m.loyal == null ? 70 : m.loyal;
    return lo <= (b.veryLow == null ? 20 : b.veryLow) ? (b.veryLowEff || 0.5) : lo <= (b.low == null ? 40 : b.low) ? (b.lowEff || 0.75) : 1;
  };
  /** 이 부하의 이 특기가 선실 덕에 함대에 쓰이는가 */
  CB.activates = function (m, skill) {
    if (m.room == null || m.role === 'captain' || m.role === 'crew') return false;
    var rooms = CB.rooms(), c = G.CABIN[rooms[m.room]];
    return !!(c && c.skills && c.skills.indexOf(skill) >= 0);
  };
  /** 통역실에 있는가 */
  CB.interprets = function (m) { if (m.room == null) return false; var c = G.CABIN[CB.rooms()[m.room]]; return !!(c && c.lang); };
  // ---------------------------------------------------------------- 통역관 (2026-10-25 사용자 요청)
  /* 통역으로 임명한(m.role 'interp') 사람을 통역실에 두면 「통역관」이 된다.
     · 제 말뿐 아니라 제독과 기함에 탄 다른 부하들이 아는 말을 모두 모아(통역 장부) 통역한다 — 그 말을 가장 잘하는 사람의 단계만큼.
       제가 모르는 말은 「○○이 알려 주었는데 —」처럼 누구에게 물어 옮기는지 밝힌다 (js/ui/ui.js speech).
     · 말을 배우는 속도가 다른 부하보다 빠르다(G.BALANCE.cabins.interpRate) — 일행에게 물어 가며 그 사람이 아는 단계까지 익힌다. */
  CB.isChief = function (m) { return !!(m && m.role === 'interp' && G.MATE[m.id] && CB.interprets(m) && !(R().mateHidden && R().mateHidden(m))); };
  /** 통역관 (여럿이면 아는 말이 가장 많은 사람) — 없으면 null */
  CB.chiefInterp = function () {
    var s = S(); if (!s || !s.mates) return null;
    var best = null, bs = -1, n = (G.LANGS || []).length;
    s.mates.forEach(function (m) {
      if (!CB.isChief(m)) return;
      var t = 0; for (var li = 0; li < n; li++) t += R().mateLang(m, li);
      if (t > bs) { bs = t; best = m; }
    });
    return best;
  };
  /** 통역 장부 한 줄: 그 말을 일행(통역관 자신·제독·기함의 부하) 가운데 가장 잘하는 사람 — {li, lv, own(통역관 자신의 단계), src: 'self'|'admiral'|부하 id, name}. 통역관이 없으면 null */
  CB.langEntry = function (li, ci) {
    var s = S(); ci = ci || CB.chiefInterp(); if (!ci) return null;
    var own = R().mateLang(ci, li), e = { li: li, lv: own, own: own, src: 'self', name: G.MATE[ci.id].name };
    var pl = (s.player.lg && s.player.lg[li]) || 0; if (pl > e.lv) { e.lv = pl; e.src = 'admiral'; e.name = '제독'; }
    s.mates.forEach(function (m) {
      if (m === ci || m.role === 'captain' || m.role === 'crew' || !G.MATE[m.id]) return;   // 다른 배의 선장·선원은 기함에 없다
      var lv = R().mateLang(m, li); if (lv > e.lv) { e.lv = lv; e.src = m.id; e.name = G.MATE[m.id].name; }
    });
    return e;
  };
  /** 통역 장부: 일행이 아는 말 모두 (단계가 높은 순) */
  CB.langBook = function () {
    var ci = CB.chiefInterp(); if (!ci) return null;
    var out = [];
    for (var li = 0; li < (G.LANGS || []).length; li++) { var e = CB.langEntry(li, ci); if (e.lv > 0) out.push(e); }
    return out.sort(function (a, b) { return b.lv - a.lv || a.li - b.li; });
  };
  /** 통역관이 남에게 물어 옮길 때의 말머리 (k: 문장마다 정해진 수) */
  CB.viaPhrase = function (name, k) {
    var U2 = G.U, F = [name + U2.jx(name, '이/가') + ' 알려 주었는데 — ', name + '에게 물어보니 — ', name + ' 말로는 — ', name + U2.jx(name, '이/가') + ' 귀띔해 주기를 — '];
    return F[Math.abs(k || 0) % F.length];
  };
  // ---------------------------------------------------------------- 방이 보는 특기 (2026-10-29 피드백)
  /** 이 방(또는 다른 배의 자리)이 보는 특기 {main:[주 특기], sub:[보조 특기]} — 자료에 없으면 skills(역할 특기)의 첫째가 주, 나머지가 보조 */
  CB.roomSkills = function (c) {
    if (!c) return { main: [], sub: [] };
    if (c.main) return { main: c.main.slice(), sub: (c.sub || []).slice() };
    var ks = c.skills || G.ROLE_SKILLS[c.role] || [];
    return { main: ks.slice(0, 1), sub: ks.slice(1) };
  };
  CB.subK = function () { var k = B().subK; return k == null ? 0.5 : k; };
  /** 이 사람이 이 방에서 내는 특기 단계와 그 특기: {lv: 방에 쓰이는 단계, sk, raw: 그 특기의 단계, main: 주 특기인가} — 주 특기는 그대로, 보조 특기는 절반 */
  CB.roomBest = function (c, m) {
    var rs = CB.roomSkills(c), best = { lv: 0, sk: null, raw: 0, main: true };
    if (!m || !G.MATE[m.id]) return best;
    rs.main.forEach(function (k) { var v = R().mateSkill(m, k); if (v > best.lv) best = { lv: v, sk: k, raw: v, main: true }; });
    rs.sub.forEach(function (k) { var v = R().mateSkill(m, k), e = v * CB.subK(); if (e > best.lv) best = { lv: e, sk: k, raw: v, main: false }; });
    return best;
  };
  CB.roomLevel = function (c, m) { return CB.roomBest(c, m).lv; };
  /** 「★항해술 · ☆운용술(절반)」 */
  CB.skillLabel = function (c, shown) {
    shown = shown || function (s) { return s; };
    var rs = CB.roomSkills(c), nm = function (k) { return shown((G.SKILL_BY_ID[k] || {}).name || k); };
    if (c && c.lang) return shown('말(제독이 모르는 말)');
    if (!rs.main.length && !rs.sub.length) return '';
    return rs.main.map(function (k) { return '★' + nm(k); }).concat(rs.sub.map(function (k) { return '☆' + nm(k); })).join(' · ') + (rs.sub.length ? ' <small class="muted">(' + shown('☆는 절반만 친다') + ')</small>' : '');
  };
  /** 음악실에서 이 동료가 쓰는 악기와 배율. 여러 개·여러 종류라도 중첩하지 않는다. */
  CB.musicInstrument = function (m) {
    var k = B().musicInstrument || {}, best = { mult: 1, item: null }, special = (k.special || {})[m && m.id];
    R().mateItems(m).forEach(function (it) {
      var d = G.ITEM[it.id]; if (!d || d.kind !== 'instrument') return;
      var mult = special && special.item === it.id ? special.mult : k.mult;
      if (mult > best.mult) best = { mult: mult, item: it.id };
    });
    return best;
  };
  CB.decorRate = function (type, kind) {
    var k = B().decoration;
    if (!kind || !G.CABIN[type] || type === 'captain' || CB.noStaff(type)) return 0;
    return k[kind].indexOf(type) >= 0 ? k.favored : k.usual;
  };
  // 같은 종류는 먼저 놓인 한 점만 전시한다. 부하의 방이 바뀌면 그 방의 쓰임을 다시 계산한다.
  CB.display = function (m, type) {
    var decor = { fossil: null, mount: null, bonus: 0 };
    if (!G.CABIN[type] || type === 'captain' || CB.noStaff(type)) return decor;
    R().mateItems(m).forEach(function (it) {
      var kind = R().decorKind(it);
      if (kind && !decor[kind]) { decor[kind] = it; decor.bonus += CB.decorRate(type, kind); }
    });
    return decor;
  };
  CB.decorTraining = function (type) { return type === 'hold' || type === 'interp' ? '말 익히기' : '선실 특기 수련'; };
  CB.decorLabel = function (type, kind) {
    return (kind === 'fossil' ? '지력' : '무력') + ' +' + B().decoration.stat + ' · ' +
      CB.decorTraining(type) + ' +' + Math.round(CB.decorRate(type, kind) * 100) + '%';
  };
  function roomPower(c, m, plain, figure) {
    if (!m || !G.MATE[m.id] || c.noStaff || c.id === 'hold') return 0;   // 창고와 거주용 빈 선실은 직무 효과가 없다
    var ship = CB.flagship(), fig = figure === undefined ? ship && R().figure(ship) : figure;
    var mult = fig && fig.cabin === c.id ? 1 + G.BALANCE.shipwreck.cabinBonus : 1;
    return mult * (1 + CB.roomLevel(c, m)) * CB.eff(m) * (!plain && c.id === 'musicroom' ? CB.musicInstrument(m).mult : 1);
  }
  /** 방 하나의 힘: 비었거나 거주용 빈 선실이면 0, 직무 선실에 사람이 있으면 (1 + 특기 단계) × 충성 효율 */
  CB.powerAt = function (i) { var rooms = CB.rooms(), c = G.CABIN[rooms[i]], pw = c ? roomPower(c, CB.occupant(i)) : 0; return pw ? pw * CB.ensembleBuff().mult : 0; };
  /** 이 종류 방의 힘을 모두 더한 값 (상한 G.BALANCE.cabins.cap). 고정 자리는 그 역할을 맡은 사람으로 센다 */
  function basePower(type, figure) {
    var s = S(); if (!s || !s.fleet || !s.fleet.ships.length) return 0;
    var c = G.CABIN[type]; if (!c) return 0;
    var sum = 0, weighted = 0;
    if (c.fixed && c.role) sum = roomPower(c, CB.roleMate(c.role), false, figure);
    else { var rooms = CB.rooms(); for (var i = 0; i < rooms.length; i++) if (rooms[i] === type) { var m = CB.occupant(i); sum += roomPower(c, m, true, figure); if (type === 'musicroom') weighted += roomPower(c, m, false, figure); } }
    var caps = B().caps || {};
    return Math.min(caps[type] || B().cap || 8, sum) * (type === 'musicroom' && sum ? weighted / sum : 1);
  }
  // 기함 후보의 선수상이 선실 상한을 적용한 뒤 실제로 더하는 비율. 공통 연주 배율은 양쪽에서 상쇄된다.
  CB.figureGain = function (fig) {
    var plain = basePower(fig.cabin, null);
    return plain ? Math.max(0, basePower(fig.cabin, fig) / plain - 1) : null;
  };
  CB.power = function (type) { var pw = basePower(type); return pw ? pw * CB.ensembleBuff().mult : 0; };
  CB.cannonDodge = function () {
    var k = B().cannonDodge;
    return Math.min(k.max, CB.power('helm') * k.helm + CB.power('rig') * k.rig);
  };
  /** 효과 값: G.BALANCE.cabins.fx[key] × 그 방의 힘 */
  CB.fx = function (type, key) {
    var v = ((B().fx || {})[key]) || 0; if (!v) return 0;
    var hot = (type === 'galley' || type === 'mess') && CB.kitchenLink() ? 1 + num0((B().kitchen || {}).fx, 0.25) : 1;   // 요리실과 식당이 붙어 있으면 (아래)
    return v * CB.power(type) * hot;
  };
  function num0(v, d) { return v == null ? d : v; }

  // ---------------------------------------------------------------- 맞닿은 방 (2026-11-02 사용자 요청)
  // 선실 카드는 G.BALANCE.cabins.cols(6)칸씩 줄을 지어 놓인다 — 선실 번호 i(1부터) → [칸, 줄]. 위·아래·왼쪽·오른쪽이 맞닿은 방이다 (대각선은 아님).
  CB.roomCell = function (i) { var c = CB.cols(); return [(i - 1) % c, Math.floor((i - 1) / c)]; };
  CB.roomsTouch = function (i, j) {
    if (!(i >= 1) || !(j >= 1) || i === j) return false;
    var a = CB.roomCell(i), b = CB.roomCell(j);
    return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  };
  /** type 방들이 맞닿아 이룬 덩어리들 [[선실 번호…]…] */
  CB.roomGroups = function (type) {
    var rooms = CB.rooms(), idx = [], seen = {}, out = [];
    for (var i = 1; i < rooms.length; i++) if (rooms[i] === type) idx.push(i);
    idx.forEach(function (st) {
      if (seen[st]) return;
      var grp = [], q = [st]; seen[st] = 1;
      while (q.length) { var x = q.shift(); grp.push(x); idx.forEach(function (y) { if (!seen[y] && CB.roomsTouch(x, y)) { seen[y] = 1; q.push(y); } }); }
      out.push(grp.sort(function (a, b) { return a - b; }));
    });
    return out;
  };

  // 요리실 + 식당: 맞닿아 있으면 「따끈한 밥상」 — 갓 지은 끼니가 식기 전에 나간다.
  //   요리실·식당의 피로·규율 효과(와 별미) × (1 + kitchen.fx), 요리실 차림의 배율 + kitchen.meal. 조정값 G.BALANCE.cabins.kitchen
  /** 맞닿은 요리실·식당 한 쌍 {galley, mess} (없으면 null) */
  CB.kitchenPair = function () {
    var rooms = CB.rooms();
    for (var i = 1; i < rooms.length; i++) if (rooms[i] === 'galley')
      for (var j = 1; j < rooms.length; j++) if (rooms[j] === 'mess' && CB.roomsTouch(i, j)) return { galley: i, mess: j };
    return null;
  };
  CB.kitchenLink = function () { return !!CB.kitchenPair(); };

  // 음악실 앙상블: 사람이 있는 음악실이 맞닿아 있으면 함께 연주한다 — 음악 특기(1단계 이상)를 가진 사람이 2명부터.
  //   2 듀엣 · 3 트리오 · 4 콰트로 · 5 밴드 · 6~ 그룹 (G.BALANCE.cabins.ensemble.names)
  //   음악 단계(mus)와 웅변 단계(spk)를 충성 효율로 더하고, 사람이 많을수록 어울림(syn = 1 + size × (사람 − 2))이 붙는다.
  //   · 항해 중 하루 피로 −fat × (mus + spk/2) × syn · 하루 규율 +disc × (mus/2 + spk) × syn (합계 fatMax·discMax까지)
  //   · 입항한 도시의 유행: 파는 값에 붙는 유행의 몫(배수 − 1)을 fad × (mus + spk) × syn 만큼 키운다 (fadMax까지) — js/core/rules.js R.sellPrice
  //     (이 교역소에서 산 몫은 산 값보다 비싸게 팔 수 없으니 그 자리에서 되파는 장사는 막혀 있다)
  //   · 음악실 하나는 기본값으로 일한다. 듀엣부터는 창고를 뺀 선실 효과를 키운다 —
  //     듀엣 ×1.2 · 트리오 ×1.5 · 콰트로 ×2.0 · 밴드(5명) ×2.7, 밴드는 선수상의 덕도 ×1.5. 6명부터는 버프가 없다 (G.BALANCE.cabins.ensemble.buff·figBuff)
  //     앙상블이 여럿이면 가장 큰 배율 하나를 기본 효과에 한 번 곱한다.
  //   · 「바닷길 노래」(김소영 이야기)의 제독 소영은 선장실에 있어도 음악실 1인분으로 함께 연주한다 — 음악 특기자가 있는 음악실 덩어리 가운데
  //     버프가 가장 커지는 곳에 든다 (목소리를 잃은 동안은 빠진다). 앙상블의 admiral = true, n에 소영이 들어 있다.
  function EK() { return B().ensemble || {}; }
  CB.ensembleName = function (n) {
    var names = EK().names || [[2, '듀엣'], [3, '트리오'], [4, '콰트로'], [5, '밴드'], [6, '그룹']], nm = '';
    names.forEach(function (x) { if (n >= x[0]) nm = x[1]; });
    return nm;
  };
  /** 앙상블들 [{rooms, members, n, name, mus, spk, syn, fat, disc, fad}] — 2명이 안 되는 덩어리는 빠진다 */
  /** 사람 수에 따른 버프 {mult: 선실 효과 배율, fig: 선수상 덕 배율} — 표에 없는 수(1명, 6명부터)는 1 */
  CB.ensembleBuffOf = function (n) {
    var K = EK(), b = K.buff || { 2: 1.2, 3: 1.5, 4: 2.0, 5: 2.7 }, f = K.figBuff || { 5: 1.5 };
    return { mult: b[n] || 1, fig: f[n] || 1 };
  };
  /** 선장실에서 음악실 1인분으로 함께하는 제독 (「바닷길 노래」의 소영) — {mus, spk, name} 또는 null */
  CB.admiralPlayer = function () {
    var s = S(); if (!s || !s.song || !s.player) return null;
    if (G.SongStory && G.SongStory.voiceLost && G.SongStory.voiceLost()) return null;   // 목소리를 잃은 동안은 노래하지 못한다
    var sk = s.player.sk || {}, mv = sk.music || 0; if (mv < 1) return null;
    return { mus: mv, spk: sk.speech || 0, name: s.player.given || s.player.name || '제독' };
  };
  CB.ensembles = function () {
    var s = S(); if (!s || !s.fleet || !s.fleet.ships.length) return [];
    var K = EK(), min = num0(K.min, 2), out = [], grps = [];
    CB.roomGroups('musicroom').forEach(function (grp) {
      var members = [], mus = 0, spk = 0;
      grp.forEach(function (i) {
        var m = CB.occupant(i); if (!m || !G.MATE[m.id]) return;
        var mv = R().mateSkill(m, 'music'); if (mv < 1) return;   // 음악을 모르는 사람은 함께 연주하지 못한다
        var e = CB.eff(m);
        members.push(m); mus += mv * e; spk += R().mateSkill(m, 'speech') * e;
      });
      if (members.length) grps.push({ rooms: grp, members: members, mus: mus, spk: spk, admiral: false });
    });
    // 소영: 버프가 가장 커지는 덩어리에 든다 (같으면 사람이 많은 쪽)
    var ad = CB.admiralPlayer();
    if (ad && grps.length) {
      var pick = null;
      grps.forEach(function (g) {
        var b = CB.ensembleBuffOf(g.members.length + 1), sc = b.mult * 10 + b.fig + g.members.length * 0.001;
        if (!pick || sc > pick.sc) pick = { g: g, sc: sc };
      });
      pick.g.admiral = true; pick.g.admiralName = ad.name; pick.g.mus += ad.mus; pick.g.spk += ad.spk;
    }
    grps.forEach(function (g) {
      var n = g.members.length + (g.admiral ? 1 : 0); if (n < min) return;
      var syn = 1 + num0(K.size, 0.15) * (n - 2), mus = g.mus, spk = g.spk, bf = CB.ensembleBuffOf(n);
      out.push({ rooms: g.rooms, members: g.members, admiral: g.admiral, admiralName: g.admiralName, n: n, name: CB.ensembleName(n), mus: mus, spk: spk, syn: syn,
        buff: bf.mult, figBuff: bf.fig,
        fat: num0(K.fat, 0.05) * (mus + spk / 2) * syn, disc: num0(K.disc, 0.03) * (mus / 2 + spk) * syn, fad: num0(K.fad, 0.03) * (mus + spk) * syn });
    });
    return out;
  };
  /** 앙상블에서 연주하는 사람들의 이름 (소영은 「소영(선장실)」) */
  CB.ensembleNames = function (e) {
    var l = e.members.map(function (m) { return G.MATE[m.id].name; });
    if (e.admiral) l.push((e.admiralName || '제독') + '(선장실)');
    return l;
  };
  /** 지금 걸린 앙상블 버프 {mult, fig, ens} — 앙상블이 여럿이면 가장 큰 것 하나. 배 속력·선수상처럼 자주 읽는 곳을 위해 잠깐 기억해 둔다 */
  var buffMemo = null;
  CB.ensembleBuffClear = function () { buffMemo = null; };
  function strongestEnsemble(list) {
    var v = { mult: 1, fig: 1, ens: null };
    list.forEach(function (e) { if (e.buff > v.mult || (e.buff === v.mult && e.figBuff > v.fig)) v = { mult: e.buff, fig: e.figBuff, ens: e }; });
    return v;
  }
  CB.ensembleBuff = function (fresh) {
    var now = Date.now(), s = S(), day = s && s.day;
    if (!fresh && buffMemo && buffMemo.st === s && buffMemo.day === day && now - buffMemo.t < 250) return buffMemo.v;
    var v;
    try {
      v = strongestEnsemble(CB.ensembles());
    } catch (err) { v = { mult: 1, fig: 1, ens: null }; }
    buffMemo = { t: now, st: s, day: day, v: v };
    return v;
  };
  /** 선수상의 덕에 곱할 값 (밴드면 1.5). sh를 주면 그 배가 우리 함대일 때만 */
  CB.figBuff = function (sh) {
    var s = S(); if (!s || !s.fleet) return 1;
    if (sh && s.fleet.ships.indexOf(sh) < 0) return 1;
    return CB.ensembleBuff().fig;
  };
  /** 앙상블 효과의 합 {fat, disc, fad, list}. 기본 효과에 상한을 적용하고 선실 배율을 곱한다. */
  CB.ensembleFx = function () {
    var K = EK(), list = CB.ensembles(), o = { fat: 0, disc: 0, fad: 0, list: list };
    list.forEach(function (e) { o.fat += e.fat; o.disc += e.disc; o.fad += e.fad; });
    var amp = strongestEnsemble(list).mult;
    o.fat = Math.min(num0(K.fatMax, 1.2), o.fat) * amp;
    o.disc = Math.min(num0(K.discMax, 0.8), o.disc) * amp;
    o.fad = Math.min(num0(K.fadMax, 0.75), o.fad) * amp;
    return o;
  };
  /** 선실 i가 속한 앙상블 (없으면 null) */
  CB.ensembleAt = function (i) { var l = CB.ensembles(); for (var k = 0; k < l.length; k++) if (l[k].rooms.indexOf(i) >= 0) return l[k]; return null; };
  /** 유행하는 물건을 팔 때 값에 더 곱할 것: 함대가 이 도시 항구에 있을 때만 (탐험대로 뭍길로 왔으면 악사들은 배에 있다) */
  CB.fadBoost = function (c, fm) {
    var s = S(); if (!(fm > 1) || !s || !s.loc || s.loc.city !== c.id || s.loc.via === 'land') return 1;
    var amp = CB.ensembleFx().fad; if (!amp) return 1;
    return (1 + (fm - 1) * (1 + amp)) / fm;
  };
  /** 기함이 들어온 항구의 흥정과 선금 교섭에 보태는 효과 */
  CB.musicDeals = function (c) {
    var s = S(), loc = s && s.loc, k = B().musicDeals;
    var power = k && loc && loc.mode === 'city' && loc.via !== 'land' && (!c || c.id === loc.city) ? CB.fx('musicroom', 'musicroom') : 0;
    var strength = power > 0 && k.fullAt > 0 ? Math.min(1, power / k.fullAt) : 0;
    return { p: strength * (k && k.haggleP || 0), d: strength * (k && k.haggleD || 0),
      sponsor: strength * (k && k.sponsorP || 0), advance: strength * (k && k.advance || 0) };
  };

  // ---------------------------------------------------------------- 요리실의 차림 (2026-10-19)
  // 요리실에 요리 특기자를 두면 그 사람의 말(모국어)에 맞는 고장의 음식(js/data/cuisine.js)을 차린다 — 바다에서 날마다 피로를 덜고 규율을 돋운다.
  // 차림은 그 고장 음식 가운데 요리사의 요리 단계까지의 것(음식 등급 1~3)으로, 7일마다 바뀐다. 기함에 식당이 있으면 효과가 오르고 식당에 사람이 있으면 더 오른다.
  // 제독 고향의 음식이면 「고향의 맛」 — 규율이 더 오른다. 조정값 G.BALANCE.cabins.galleyMeal
  var LANG_ZONES = { 0: ['iberia'], 1: ['iberia'], 2: ['french', 'italian'], 3: ['german', 'british'], 4: ['east_europe', 'russia_steppe'], 5: ['ottoman_levant', 'north_africa'],
    6: ['ottoman_levant'], 7: ['china_south', 'china_north'], 8: ['india'], 9: ['russia_steppe'], 10: ['africa', 'south_africa'], 11: ['latin'], 12: ['seasia'], 13: ['japan'], 14: ['korea'], 15: ['north_america', 'native_oceania'] };
  var STYLE_ZONE = { ib: 'iberia', co: 'iberia', it: 'italian', ne: 'german', gr: 'east_europe', ru: 'russia_steppe', st: 'russia_steppe', is: 'ottoman_levant', pe: 'ottoman_levant',
    cn: 'china_south', in: 'india', se: 'seasia', jp: 'japan', kr: 'korea', af: 'africa', sw: 'africa', tr: 'africa', az: 'latin', an: 'latin', na: 'north_america' };
  var ZONE_NAME = { british: '브리튼', german: '독일·저지대', french: '프랑스', iberia: '이베리아', italian: '이탈리아', east_europe: '동유럽·그리스', russia_steppe: '러시아·초원',
    ottoman_levant: '오스만·레반트', north_africa: '북아프리카', africa: '아프리카', south_africa: '남아프리카', india: '인도', seasia: '동남아시아', china_north: '중국 북방',
    china_south: '중국 남방', korea: '조선', japan: '일본', north_america: '북아메리카', latin: '중남미', native_oceania: '원주민·오세아니아' };
  CB.ZONE_NAME = ZONE_NAME;
  /** 요리실에서 솥을 잡은 사람: 요리 단계가 가장 높은 사람 {m, lv} (없으면 null) */
  CB.galleyCook = function () {
    var rooms = CB.rooms(), best = null;
    for (var i = 0; i < rooms.length; i++) if (rooms[i] === 'galley') {
      var m = CB.occupant(i); if (!m || !G.MATE[m.id]) continue;
      var lv = R().mateSkill(m, 'cook'); if (lv >= 1 && (!best || lv > best.lv)) best = { m: m, lv: lv };
    }
    return best;
  };
  /** 요리사가 차리는 고장 음식: 모국어의 음식권 (말 하나에 음식권이 여럿이면 그 사람 양식에 맞는 쪽) */
  CB.cookZone = function (m) {
    var d = G.MATE[m.id], li = CB.nativeLang(m), zs = (li != null && LANG_ZONES[li]) || [], sz = d && STYLE_ZONE[d.style];
    if (sz && zs.indexOf(sz) >= 0) return sz;
    return zs[0] || sz || null;
  };
  /** 이번 주 차림과 하루 효과 {cook, lv, zone, zoneName, dish, mess, mult, home, fat, disc} — 요리사가 없으면 null */
  CB.galleyMeal = function () {
    var ck = CB.galleyCook(); if (!ck || !G.CUISINE) return null;
    var zone = CB.cookZone(ck.m); if (!zone) return null;
    var lv = Math.min(3, ck.lv), all = G.CUISINE.list.filter(function (d) { return d.zone === zone; });
    // 요리 단계가 높을수록 값비싼 음식: 만들 수 있는 가장 높은 등급의 음식을 차린다 (그런 음식이 하나뿐이면 한 등급 아래 것과 번갈아)
    var can = all.filter(function (d) { return (d.tier || 1) <= lv; }), top = 0;
    can.forEach(function (d) { top = Math.max(top, d.tier || 1); });
    var pool = can.filter(function (d) { return (d.tier || 1) === top; });
    if (pool.length < 2) pool = pool.concat(can.filter(function (d) { return (d.tier || 1) === top - 1; }));
    if (!pool.length) pool = all.slice().sort(function (a, b) { return (a.tier || 1) - (b.tier || 1); }).slice(0, 1);
    if (!pool.length) return null;
    // 차릴 음식이 하나뿐이면 차림이 바뀌지 않아 향신료가 줄지 않은 채 풍미가 이어지던 것 — 그 음식권의 다음 음식과 번갈아 차린다 (QA 2026-10-23)
    //   (등급 제한 밖에서 빌려 온 음식은 효과를 원래 차림의 등급까지만 친다)
    var poolTop = 0, borrowed = null;
    pool.forEach(function (d) { poolTop = Math.max(poolTop, d.tier || 1); });
    if (pool.length < 2) {
      var rest = all.filter(function (d) { return pool.indexOf(d) < 0; }).sort(function (a, b) { return (a.tier || 1) - (b.tier || 1); });
      if (rest.length) { borrowed = rest[0]; pool = pool.concat([borrowed]); }
    }
    var s = S(), wk = Math.floor((s.day || 0) / 7), dish = pool[Math.abs(wk + U.strHash(ck.m.id)) % pool.length];
    var K = B().galleyMeal || {}, rooms = CB.rooms(), mess = rooms.indexOf('mess') >= 0;
    var hot = CB.kitchenLink();   // 요리실과 식당이 맞닿아 있다 — 「따끈한 밥상」
    var mult = 1 + (mess ? (K.messHas == null ? 0.3 : K.messHas) : 0) + basePower('mess') * (K.messPow == null ? 0.1 : K.messPow) + (hot ? num0((B().kitchen || {}).meal, 0.25) : 0);
    var homeC = s.player && G.CITY_DATA[s.player.home], home = !!(homeC && G.CUISINE.zone && G.CUISINE.zone(homeC) === zone);
    var tier = dish === borrowed ? Math.min(dish.tier || 1, poolTop) : (dish.tier || 1), eff = CB.eff(ck.m) * (1 + Math.max(0, lv - 1) * (K.skill == null ? 0.1 : K.skill));   // 충성 효율 × 솜씨
    // 풍미: 짐칸의 향신료·식자재 (가장 많이 실은 것을 쓴다)
    var cargo = (s.fleet && s.fleet.cargo) || {}, spice = null, food = null;
    Object.keys(cargo).forEach(function (id) { var g = G.GOOD[id], q = cargo[id] && cargo[id].q; if (!g || !(q > 0)) return;
      if (g.cat === 'spice' && (!spice || q > cargo[spice].q)) spice = id; else if (g.cat === 'food' && (!food || q > cargo[food].q)) food = id; });
    var flavor = 1 + (spice ? (K.spice == null ? 0.25 : K.spice) : 0) + (food ? (K.food == null ? 0.1 : K.food) : 0);
    var amp = CB.ensembleBuff().mult;   // 음악실 앙상블의 버프
    return { cook: ck.m, name: G.MATE[ck.m.id].name, lv: ck.lv, zone: zone, zoneName: ZONE_NAME[zone] || zone, dish: dish, mess: mess, hot: hot, mult: mult, home: home,
      spice: spice, food: food, flavor: flavor, flavorText: [spice, food].filter(Boolean).map(function (id) { return G.GOOD[id].name; }).join('·'),
      amp: amp,
      fat: ((K.fat0 == null ? 0.1 : K.fat0) + (K.fatTier == null ? 0.08 : K.fatTier) * tier) * mult * eff * flavor * amp,
      disc: ((K.disc0 == null ? 0.04 : K.disc0) + (K.discTier == null ? 0.04 : K.discTier) * tier) * mult * eff * flavor * (home ? (K.home || 1.25) : 1) * amp };
  };
  /** 차림이 바뀔 때 풍미에 쓴 향신료·식자재를 1통씩 덜어 낸다 */
  CB.galleyUse = function (gm) {
    var c = S().fleet.cargo;
    [gm && gm.spice, gm && gm.food].forEach(function (id) { if (!id || !c[id]) return; c[id].q -= 1; if (c[id].q <= 0) delete c[id]; });
  };

  // ---------------------------------------------------------------- 말 배우기
  /** 명부에 모국어가 없을 때만 가장 잘하는 말로 정한다. */
  CB.nativeLang = function (m) {
    var d = G.MATE[m.id]; if (!d || !d.lg) return null;
    if (d.nativeLang != null) return d.nativeLang;
    var best = null, lv = 0;
    Object.keys(d.lg).forEach(function (k) { if (d.lg[k] > lv) { lv = d.lg[k]; best = +k; } });
    return best;
  };
  /** 부하의 말 단계: 타고난 것과 배에서 배운 것 가운데 높은 쪽 */
  CB.mateLang = function (m, li) { var d = G.MATE[m.id]; return Math.max((d && d.lg && d.lg[li]) || 0, (m.lgx && m.lgx[li]) || 0, R().spouseLang ? R().spouseLang(m.id, li) : 0); };   // 아내는 제독의 모국어를 익혔다 (rules.js R.spouseLang)
  function levelFor(days) { var t = B().langDays || [90, 270, 730], lv = 0; for (var i = 0; i < t.length; i++) if (days >= t[i]) lv = i + 1; return lv; }
  /** 방의 자리 (가까운 방을 가릴 때): 선실 번호 → [칸, 줄] */
  CB.cols = function () { return B().cols || 6; };
  function cell(m) {
    if (m === 'admiral') return [-1, 0];
    if (m.role === 'first') return [-2, 0];
    if (m.role === 'nav') return [-3, 0];
    if (m.role === 'surveyor') return [-3, -1];
    if (m.room == null) return null;
    if (m.room === 0) return [-4, 0];                                   // 갑판 — 조타실 옆
    var k = m.room - 1, c = CB.cols();
    return [k % c, 1 + Math.floor(k / c)];
  }
  function near(a, b) {
    var x = cell(a), y = cell(b); if (!x || !y) return false;
    if (x[0] < 0 || y[0] < 0) return x[0] < 0 && y[0] < 0 && Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) <= 1;   // 갑판 위 자리끼리
    return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) === 1;
  }
  CB.near = near;
  // ---------------------------------------------------------------- 선실에서 특기가 는다 (2026-10-22 사용자 요청)
  // 방마다 키우는 특기(G.CABINS grow — 없으면 skills의 첫 특기: 지도 제작실 → 측량)가 있고, 그 방에서 지낸 날이 쌓이면 그 특기가 는다.
  // 3년(1095일) +1 · 9년 +2 · 27년 +3 (G.BALANCE.cabins.growDays). 날은 특기마다 쌓인다 — 같은 특기를 키우는 다른 방으로 옮겨도 이어진다. 특기는 3까지.
  // 저장: m.skd = {특기: 지낸 날} · m.skg = {특기: 늘어난 단계} (R.mateSkill이 더한다)
  /** 이 방에서 느는 특기 (없으면 null) */
  CB.growSkill = function (type) { var c = G.CABIN[type]; if (!c || c.noStaff || type === 'hold' || type === 'captain') return null; return c.grow || (c.skills && c.skills[0]) || null; };
  /** 이 방에서 느는 특기 모두 [{sk, sub, rate}] — 주 특기(★) 하나와 보조 특기(☆)들 (2026-11-06 사용자 요청 「보조 능력치도 올라갈 수 있게 · 1.2배 느리게」).
      보조 특기는 G.BALANCE.cabins.subSlow배 느리게 는다 — 하루에 1/subSlow일씩 쌓여 3.6년·10.8년·32.4년이면 +1·+2·+3 (subSlow 1.2) */
  CB.growSkills = function (type) {
    var main = CB.growSkill(type); if (!main) return [];
    var slow = B().subSlow == null ? 1.2 : B().subSlow, rate = slow > 0 ? 1 / slow : 0, out = [{ sk: main, sub: false, rate: 1 }];
    if (rate > 0) CB.roomSkills(G.CABIN[type]).sub.forEach(function (k) { if (k !== main && G.SKILL_BY_ID[k] && !out.some(function (x) { return x.sk === k; })) out.push({ sk: k, sub: true, rate: rate }); });
    return out;
  };
  /** 부하가 지금 지내는 방 종류 (부관·항해사·측량사는 부관실·조타실·파수대) — 없으면 null */
  CB.roomOf = function (m) {
    if (!m || m.role === 'captain' || m.role === 'crew') return null;   // 다른 배의 자리에서는 특기가 늘지 않는다 (충성만 지킨다)
    if (FIXED_ROLE[m.role]) return FIXED_ROLE[m.role];
    if (m.room == null) return null;
    return CB.rooms()[m.room] || null;
  };
  function growDays() { return B().growDays || [1095, 3285, 9855]; }
  CB.growDays = growDays;
  /** 지낸 날 → 늘어난 단계 (0~3) */
  function growLevel(days) { var g = growDays(), n = 0; for (var i = 0; i < g.length; i++) if (days + 0.01 >= g[i]) n = i + 1; return n; }   // 0.01: 보조 특기는 하루 1/1.2일씩 쌓여 끝자리 오차가 생긴다
  CB.growLevel = growLevel;
  /** 부하의 본디 특기 단계: 타고난 것 + 선실에서 는 것 (3까지). 충성·부상으로 줄어든 것은 빼지 않는다 — 실제로 쓰는 단계는 R.mateSkill */
  CB.baseSkill = function (m, id) { var d = G.MATE[m.id]; return d ? ((m.sk && m.sk[id] != null ? m.sk[id] : d.sk && d.sk[id]) || 0) : 0; };
  CB.rawSkill = function (m, id) { var lv = CB.baseSkill(m, id); return m.skg && m.skg[id] ? Math.min(3, lv + m.skg[id]) : lv; };
  /** 부하의 특기 목록 [{id, name, lv: 지금 쓰는 단계, raw: 본디 단계, grown: 선실에서 는 단계}] — all: 타고난 특기는 0이어도 넣는다 */
  CB.skillList = function (m, all) {
    var d = G.MATE[m.id] || {}, out = [];
    (G.SKILLS || []).forEach(function (sk) {
      var raw = CB.rawSkill(m, sk.id), lv = R().mateSkill(m, sk.id);
      if (raw > 0 || lv > 0 || (all && d.sk && sk.id in d.sk)) out.push({ id: sk.id, name: sk.name, lv: lv, raw: raw, grown: raw - Math.min(3, CB.baseSkill(m, sk.id)) });
    });
    return out;
  };
  /** 특기 한 줄: 「항해술 2 · 측량 1★」 — ★ 선실에서 는 것, (본디 2) 충성이 낮거나 다쳐서 지금은 덜 쓰는 것 */
  CB.skillText = function (m) {
    var l = CB.skillList(m);
    return l.length ? l.map(function (x) { return x.name + ' ' + x.lv + (x.grown > 0 ? '★' : '') + (x.lv < x.raw ? '(본디 ' + x.raw + ')' : ''); }).join(' · ') : '특기 없음';
  };
  /** 날 수 → 「2년 140일」 */
  function yd(days) { var y = Math.floor(days / 365), d = days % 365; return (y ? y + '년' : '') + (y && d ? ' ' : '') + (d || !y ? d + '일' : ''); }
  CB.yd = yd;
  /** 지금 방에서 느는 특기의 진행 {sk, name, days: 쌓인 날, next: 다음 단계 날(없으면 null), max: 특기가 이미 3} — 늘 특기가 없으면 null */
  /** 진행: 보조 특기는 하루에 rate일씩 쌓이므로, 보여 줄 때는 실제 날로 되돌린다 (다음 단계까지도 실제 날) */
  function infoOf(m, sk, sub, rate) {
    rate = rate || 1;
    var acc = (m.skd && m.skd[sk]) || 0, g = growDays(), lv = growLevel(acc);
    return { sk: sk, sub: !!sub, name: G.SKILL_BY_ID[sk].name, days: Math.floor(acc / rate + 0.01), next: lv < g.length ? Math.ceil(g[lv] / rate) : null, max: CB.rawSkill(m, sk) >= 3 };
  }
  CB.growInfo = function (m) {
    var sk = m && CB.growSkill(CB.roomOf(m)); if (!sk || !G.MATE[m.id]) return null;
    return infoOf(m, sk, false, 1);
  };
  /** 지금 방에서 느는 특기 모두의 진행 (주 특기 먼저) */
  CB.growInfos = function (m) {
    if (!m || !G.MATE[m.id]) return [];
    return CB.growSkills(CB.roomOf(m)).map(function (x) { return infoOf(m, x.sk, x.sub, x.rate); });
  };
  /** 「측량 2년 140일 · 다음 단계 3년」 (늘 특기가 없으면 null) */
  CB.growNote = function (m) {
    var l = CB.growInfos(m); if (!l.length) return null;
    return l.map(function (o) {
      var nm = (o.sub ? '☆' : '') + o.name;
      if (o.max) return nm + ' 3 — 더 늘지 않는다';
      return nm + ' ' + yd(o.days) + ' · ' + (o.next ? '다음 단계 ' + yd(o.next) : '다 늘었다');
    }).join(' / ');
  };
  /** 날마다: 방에 있는 부하의 그 방 특기에 하루가 쌓인다 — 단계가 오르면 알릴 말.
      단계는 본디 단계(CB.rawSkill)로 견준다 — 충성이 낮거나 다쳐서 지금 덜 쓰더라도 는 것은 알린다 (2026-10-23 QA 32).
      m.skw = {특기: 그 날을 쌓은 방 종류, 여러 방이면 '*'} — 방을 옮겼으면 「선실에서 … (지금 파수대)」로 알린다 (QA 33) */
  CB.grow = function () {
    var s = S(), out = []; if (!s || !s.mates) return out;
    var amp = CB.ensembleBuff().mult;
    s.mates.forEach(function (m) {
      var d = G.MATE[m.id]; if (!d) return;
      var type = CB.roomOf(m);
      var mult = amp * (1 + CB.display(m, type).bonus) * (G.Retainer ? G.Retainer.growK(m) : 1);   // 가문의 교육 — 가신은 지력에 따라 더 빨리 익힌다 (js/systems/retainer.js)
      CB.growSkills(type).forEach(function (gs) { growOne(m, d, type, gs.sk, gs.rate, mult, out); });   // 주 특기와 보조 특기 모두
    });
    if (out.length) CB.ensembleBuffClear();
    return out;
  };
  function growOne(m, d, type, sk, rate, amp, out) {
    {
      m.skd = m.skd || {}; m.skw = m.skw || {};
      var prev = m.skd[sk] || 0;
      if (m.skw[sk] == null) m.skw[sk] = prev > 0 ? '*' : type;   // 옛 저장: 어느 방에서 쌓았는지 모르면 여러 방으로 친다
      else if (m.skw[sk] !== type) m.skw[sk] = '*';
      m.skd[sk] = Math.round((prev + rate * amp) * 1e6) / 1e6;
      var g = growLevel(m.skd[sk]); m.skg = m.skg || {};
      if (g <= (m.skg[sk] || 0)) return;
      var before = CB.rawSkill(m, sk);
      m.skg[sk] = g;
      var after = CB.rawSkill(m, sk); if (after <= before) return;
      var nm = G.SKILL_BY_ID[sk].name, yrs = Math.round((m.skd[sk] / (rate || 1) + 0.01) / 365 * 10) / 10, room = G.CABIN[type].name;   // 보조 특기는 실제로 지낸 해로
      var t = d.name + U.jx(d.name, '이/가') + ' ' + (m.skw[sk] === type
        ? room + '에서 ' + yrs + '년을 지내며 ' + nm + U.jx(nm, '이/가') + ' 늘었다 (' + nm + ' ' + before + ' → ' + after + ').'
        : '선실에서 ' + nm + U.jx(nm, '을/를') + ' ' + yrs + '년 익혀 한 단계 늘었다 (' + nm + ' ' + before + ' → ' + after + ' · 지금 ' + room + ').');
      var now = R().mateSkill(m, sk);
      if (now < after) {
        var lo = CB.eff(m) < 1, hu = R().mateHurt(m);
        var why = lo && hu ? '충성이 낮고 다쳐 있어서' : lo ? '충성이 낮아 일을 건성으로 해서' : hu ? '다쳐 있어서' : '자리에 없어서';
        t += ' 다만 ' + why + ' 지금은 ' + nm + ' ' + now + '만큼만 쓴다.';
      }
      out.push({ icon: G.CABIN[type].icon || 'star', text: t });
    }
  }
  function teachesAdmiral(m) { return m.role === 'first' || m.role === 'purser' || m.role === 'interp'; }

  /** 같은 특기는 하루에 한 번, 가르치는 사람 가운데 가장 높은 단계까지만 익힌다. */
  function learnOfficerSkills(p, officers, rate, out) {
    if (!officers.length || rate <= 0) return;
    G.SKILLS.forEach(function (sk) {
      var cur = p.sk[sk.id] || 0, cap = cur, teacher;
      if (cur >= 3) return;
      officers.forEach(function (m) {
        var lv = Math.min(3, R().mateSkill(m, sk.id));
        if (lv > cap) { cap = lv; teacher = m; }
      });
      if (!teacher) return;
      p.skd = p.skd || {};
      var prev = p.skd[sk.id] || 0, days = prev + rate;
      p.skd[sk.id] = days;
      var lv = Math.min(cap, cur + growLevel(days) - growLevel(prev));
      if (lv > cur) {
        p.sk[sk.id] = lv;
        out.push({ icon: 'star', text: '제독이 ' + G.MATE[teacher.id].name + '에게서 ' + sk.name + U.jx(sk.name, '을/를') + ' 배웠다 (' + cur + ' → ' + lv + '단계).' });
      }
    });
  }

  /** 하루: 선실 수련과 말 익히기, 부관·경리·통역이 제독에게 가르치는 특기와 말. */
  CB.daily = function () {
    var s = S(), out = []; if (!s || !s.mates || !s.player) return out;
    CB.rooms();
    if (R().decorSweep) R().decorSweep();   // 함대를 떠난 부하가 맡아 둔 화석·박제를 돌려받는다
    out = out.concat(CB.grow());   // 선실에서 특기가 는다
    var p = s.player, far = B().farRate == null ? 0.3 : B().farRate;
    var aboard = s.mates.filter(function (m) { return G.MATE[m.id] && m.role !== 'captain' && m.role !== 'crew'; });
    var away = s.mates.filter(function (m) { return G.MATE[m.id] && (m.role === 'captain' || m.role === 'crew'); });   // 다른 배의 선장·선원 — 제독의 말만 익힌다
    var officers = aboard.filter(teachesAdmiral), study = B().officerStudy;
    learnOfficerSkills(p, officers, study.skillRate, out);
    var myNative = R().nativeLang ? R().nativeLang(p.nation) : 0;
    var chief = CB.chiefInterp(), iRate = (B().interpRate || 2) * CB.ensembleBuff().mult;
    function learn(who, name, gain, get, set, cap, how, decor) {
      Object.keys(gain).forEach(function (k) {
        var li = +k, cur = get(li); if (cur >= Math.min(3, cap && cap[k] != null ? cap[k] : 3)) return;   // cap: 가르쳐 준 사람의 단계까지만 (통역관이 물어 배우는 말)
        who.lgd = who.lgd || {};
        if (decor) gain[k] *= 1 + decor;
        who.lgd[li] = (who.lgd[li] || 0) + gain[k] * ((who.id && G.MATE[who.id] && G.MATE[who.id].lgk) || 1) * (who === chief ? iRate : 1);   // lgk: 말을 빨리 배우는 사람 (이야기의 자코모 ×2) · 통역관은 ×interpRate
        var lv = levelFor(who.lgd[li]);
        if (lv > cur) {
          lv = Math.min(lv, cap && cap[k] != null ? Math.max(cap[k], cur) : 3);
          if (lv <= cur) return;
          var fw = who.id && G.Tale && G.Tale.firstWords ? G.Tale.firstWords(who, li) : null;   // 말을 몰랐던 인어공주가 처음 말을 하는 날
          var from = how && how[k], lesson = ' 한배에서 지내며 ';
          if (who === chief) lesson = ' 통역실에서 ' + (from ? from + '에게 물어 가며 ' : '일행과 말을 나누며 ');
          else if (from) lesson = ' ' + from + '에게서 ';
          set(li, lv); out.push(fw || { icon: 'scroll', text: name + U.j(name, '이/가').slice(name.length) + lesson + G.LANGS[li] + '를 익혔다 (' + G.LANG_LV[lv] + ').' });
        }
      });
    }
    aboard.forEach(function (m) {
      var gain = {}; gain[myNative] = 1;
      aboard.forEach(function (o) { if (o === m) return; var li = CB.nativeLang(o); if (li == null) return; gain[li] = Math.max(gain[li] || 0, near(m, o) ? 1 : far); });
      var cap = null, how = null;
      if (m === chief) {   // 통역관: 일행이 아는 말을 물어 가며 — 가르쳐 준 사람의 단계까지 (타고난 말은 3까지)
        cap = {}; how = {};
        Object.keys(gain).forEach(function (k) { cap[k] = 3; });
        (CB.langBook() || []).forEach(function (e) {
          if (e.src === 'self' || e.lv <= CB.mateLang(m, e.li)) return;
          if (gain[e.li] == null || gain[e.li] < (B().interpAsk || 1)) gain[e.li] = B().interpAsk || 1;
          if (cap[e.li] == null) cap[e.li] = e.lv;
          how[e.li] = e.name;
        });
      }
      var type = CB.roomOf(m), decor = type === 'hold' || type === 'interp' ? CB.display(m, type).bonus : 0;
      learn(m, G.MATE[m.id].name, gain, function (li) { return CB.mateLang(m, li); }, function (li, lv) { m.lgx = m.lgx || {}; m.lgx[li] = lv; }, cap, how, decor);
    });
    away.forEach(function (m) { var gain = {}; gain[myNative] = 1; learn(m, G.MATE[m.id].name, gain, function (li) { return CB.mateLang(m, li); }, function (li, lv) { m.lgx = m.lgx || {}; m.lgx[li] = lv; }); });
    var mine = {}, cap = {}, how = {};
    aboard.forEach(function (o) {
      if (teachesAdmiral(o)) return;
      var li = CB.nativeLang(o); if (li == null) return;
      mine[li] = Math.max(mine[li] || 0, near('admiral', o) ? 1 : far);
    });
    if (officers.length && study.langRate > 0) G.LANGS.forEach(function (_, li) {
      if (mine[li] || (p.lg[li] || 0) >= 3) return;   // 같은 말을 선실 부하에게 배울 수 있으면 빠른 쪽을 따른다
      var best = p.lg[li] || 0, teacher;
      officers.forEach(function (m) {
        var lv = R().mateLang(m, li);   // 통역관이 남에게 물어 옮기는 말은 그 사람의 실력이 아니다
        if (lv > best) { best = lv; teacher = m; }
      });
      if (!teacher) return;
      mine[li] = study.langRate; cap[li] = best; how[li] = G.MATE[teacher.id].name;
    });
    learn(p, '제독', mine, function (li) { return p.lg[li] || 0; }, function (li, lv) { p.lg[li] = lv; }, cap, how);
    return out;
  };

  // ---------------------------------------------------------------- 급료와 떠남
  /** 한 달 급료 (회계실이 있으면 조금 덜 든다) */
  CB.wages = function () {
    var s = S(), w = 0;
    var seen = {};   // 같은 사람이 두 줄이어도 한 번만
    s.mates.forEach(function (m) { var d = G.MATE[m.id]; if (d && !seen[m.id]) { seen[m.id] = 1; w += R().mateWage(m.id); } });
    return Math.round(w * Math.max(0.5, 1 - CB.fx('account', 'wage')));
  };
  /** 동료와 선원에게 줄 한 달 급료 합계 */
  CB.totalWages = function (extra) { return CB.wages() + (extra || 0) + (G.World && G.World.crewWage ? G.World.crewWage() : 0); };
  /** 급료는 소지금에서만 지급한다. 예금은 금고에서 찾아야 쓸 수 있다. */
  CB.wageMonths = function (extra) { var w = CB.totalWages(extra); return w > 0 ? Math.floor(S().player.gold / w) : 999; };
  /** 급료가 버거우면 경리나 부관이 하는 말 (괜찮으면 null) — extra: 새로 들일 사람의 급료 */
  CB.wageWarning = function (extra) {
    var mo = CB.wageMonths(extra), lim = BM().warnMonths || 6; if (mo >= lim) return null;
    var w = CB.totalWages(extra);
    return { months: mo, wage: w, text: '제독, 동료·선원 급료가 한 달에 금화 ' + U.num(w) + '닢입니다. 소지금으로는 ' + (mo <= 0 ? '이번 달 급료도 치르지 못합니다.' : mo + '달밖에 버티지 못합니다.') + ' 예금은 금고에서 미리 찾아야 합니다. 급료가 밀리면 충성과 규율이 떨어집니다.' };
  };
  /** 경고를 말할 사람: 경리, 없으면 부관, 없으면 갑판장 */
  CB.warnSpeaker = function () { var SC = G.Scenes; return SC.mateSpeaker ? SC.mateSpeaker(R().purser() ? 'purser' : 'first') : {}; };
  CB.adjutantLoyal = function () {
    return basePower('adjutant') > 0 ? num0(BM().adjutantLoyal, 1) * CB.ensembleBuff().mult : 0;
  };
  /** 달마다: 할 일 없는 부하는 충성이 떨어지고, 부관이 있으면 조금 오른다. 충성이 바닥나면 떠나겠다고 나선다. 알림을 돌려준다 */
  CB.monthly = function (paid) {
    var s = S(), b = BM(), out = [];
    var adj = CB.adjutantLoyal();
    var moved = G.CrewAuto ? G.CrewAuto.refresh() : [], got = G.CrewAuto && G.CrewAuto.notice(moved);   // 충성을 셈하기 전에 자리 없는 부하를 빈 자리에 (js/systems/crewauto.js)
    if (got) out.push({ icon: 'people', text: got });
    CB.tidy();
    s.mates.forEach(function (m) {
      var d = G.MATE[m.id]; if (!d) return;
      var lo = m.loyal == null ? 70 : m.loyal;
      var idle = (!m.role || m.role === 'none') && m.room == null;
      if (idle) lo -= b.idleLoyal == null ? 2 : b.idleLoyal;
      else if (paid && lo < (b.settle || 70)) lo += adj;
      R().setLoyal(m, U.clamp(lo, m.id === 'rocco' || m.founder ? 5 : 0, 100));
      if (m.loyal <= 0) { s.leaving = s.leaving || []; if (s.leaving.indexOf(m.id) < 0) s.leaving.push(m.id); }
    });
    if (paid) { var w = CB.wageWarning(); if (w) out.push({ icon: 'coin', text: (R().purser() ? '경리' : '부관') + ': 동료·선원 급료가 한 달 ' + U.num(w.wage) + '닢 — 소지금으로 ' + Math.max(0, w.months) + '달 버틴다. 예금은 금고에서 미리 찾아야 한다.' }); }
    // 충성이 낮아 건성으로 일한다는 말은 사람마다 한 번만 — 충성이 다시 오르면 잊는다 (2026-11-23: 급료가 밀리면 달마다 뜨던 것)
    var lowLim = b.low == null ? 40 : b.low;
    s.mates.forEach(function (m) { if (m.lowNote && (m.loyal == null || m.loyal > lowLim)) delete m.lowNote; });
    var low = s.mates.filter(function (m) { return m.loyal != null && m.loyal > 0 && m.loyal <= lowLim && !m.lowNote; });
    low.forEach(function (m) { m.lowNote = 1; });
    if (low.length) out.push({ icon: 'people', text: low.map(function (m) { return G.MATE[m.id].name; }).join('·') + '의 충성이 낮아 일을 건성으로 한다.' });
    return out;
  };
  /** 떠나겠다는 부하와 이야기한다 (도시에 들어설 때·바다의 하루 끝에 부른다). 붙잡으면 충성이 조금 돌아온다 */
  CB.farewell = async function () {
    var s = S(), UI = G.UI; if (!s || !s.leaving || !s.leaving.length || CB._busy) return;
    CB._busy = true;
    try {
      while (s.leaving.length) {
        var id = s.leaving.shift(), m = s.mates.filter(function (x) { return x.id === id; })[0], d = G.MATE[id];
        if (!m || !d || m.loyal > 0) continue;
        if (G.Wives && G.Wives.of && G.Wives.of(id)) { await G.Wives.farewell(m); continue; }   // 배에 함께 탄 부인: 「더는 당신이랑 못 살겠어요」 (js/systems/wives.js)
        var b = BM(), sp = { name: d.name, portrait: G.Scenes.mateSpec(id), lang: 3 };
        await UI.say(U.pick(['제독, 더는 함께할 수 없소. 이 배에서 내리겠소.', '할 만큼 했소. 다음 항구에서… 아니, 지금 내 짐을 싸겠소.', '당신 밑에서는 더 볼 것이 없소. 여기서 갈라섭시다.']), sp);
        var ML = G.MateLeave, spQ = ML && ML.spouseOf ? ML.spouseOf(id) : null, spW = spQ ? ML.spouseWords(spQ, id) : null;   // 부부는 함께 (2026-11-01) — 짝도 따라 내린다
        var v = await UI.ask(d.name + U.j(d.name, '이/가').slice(d.name.length) + ' 배에서 내리려 한다.' + (spQ ? ML.spouseNote(id, spQ) : ''), [{ label: '붙잡는다 (설득)', value: 1 }, { label: '보내 준다', value: 0 }], sp);
        var p = U.clamp((b.persuade == null ? 0.25 : b.persuade) + (R().stat('cha') - 50) / 200 + R().skill('speech') * (b.persuadeSpeech || 0.12), 0.05, 0.9);
        if (v && U.chance(p)) {
          m.loyal = b.persuadeLoyal || 25;
          await UI.say(U.pick(['…그렇게까지 말한다면, 한 번만 더 믿어 보겠소.', '제독의 말에 마음이 흔들리는군. 좋소, 조금 더 타 보지.']), sp);
          UI.toast(d.name + U.j(d.name, '을/를').slice(d.name.length) + ' 붙잡았다. (충성 ' + m.loyal + ')', 'people', 4000);
        } else {
          if (v) await UI.say(U.pick(['말로 될 일이 아니오. 잘 있으시오.', '이미 마음을 정했소.']), sp);
          if (G.OldGuard) G.OldGuard.left(id, 'quit');   // 사건 동료는 스무 해 뒤 철새로 (js/systems/oldguard.js)
          if (R().decorReturn) R().decorReturn(m);   // 맡아 두었던 화석·박제는 두고 간다
          s.mates = s.mates.filter(function (x) { return x !== m; });
          if (R().tidyCaptains) R().tidyCaptains();
          s.flags['gone_' + id] = 1;
          if (G.Wives && G.Wives.sync) G.Wives.sync();   // 혹시 부인이었으면 「배에 함께」를 풀고 제 집으로 (부인은 위의 G.Wives.farewell 이 먼저 맡는다)
          G.State.log(d.name + U.j(d.name, '이/가').slice(d.name.length) + ' 함대를 떠났다.');
          UI.toast(d.name + U.j(d.name, '이/가').slice(d.name.length) + ' 함대를 떠났다.', 'boot', 4500);
          if (spQ) await ML.follow(id, 'quit', { spouse: spQ, words: spW });
        }
      }
    } catch (e) { console.error(e); }
    CB._busy = false;
    if (G.Game.refreshHud) G.Game.refreshHud();
  };
})(window.G = window.G || {});
