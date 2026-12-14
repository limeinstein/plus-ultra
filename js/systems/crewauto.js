/* 배마다의 자리와 자동 배치 (G.CrewAuto) — 2026-10-28 사용자 요청
   · 기함: 제독이 선장(함장실). 부관·항해사·측량사·통역·경리는 술집 「부하편성」에서 정한다.
           그 밖의 선실(갑판·요리실 …)은 능력에 맞게 채우고, 남는 부하는 빈 선실에 한 명씩 둔다.
   · 다른 배: 선장 · 조타수 · 갑판 · 파수꾼 네 자리와 그 배 크기만큼의 선실(G.Cabins.slots). 사람은 늘 자동으로, 능력에 맞게 앉힌다.
     선장은 예전처럼 그 배를 몬다(R.captain — 항해술·포술·검술·조선기술·무력).
     조타수·갑판·선실은 함대 효과가 없다 — 「할 일 없는 부하」가 되지 않게 해 달마다 충성이 떨어지지 않을 뿐이다.
     파수꾼만은 측량 단계마다 지도 제작 속도 +5% (js/systems/cartography.js — 2026-10-29)
   · 자동으로 채우는 때(CA.refresh): 도시에 들어올 때 · 출항할 때 · 달마다(충성을 셈하기 전) · 부하가 들어왔을 때 · 기함을 바꿨을 때 · 해전 뒤 · 선실·편성 화면을 열 때.
     첫 항해 안내(튜토리얼) 중에는 저절로 채우지 않는다 — 제독이 선실에 앉혀 보는 단계가 있다.
     이때는 자리가 없는 부하와 다른 배의 사람만 움직이고, 기함 선실에 앉은 사람은 그대로 둔다(손으로 비워 둔 방을 제외한 기함의 빈 방은 채운다).
   · 「자동 배치」(CA.autoAll): 손으로 정한 역할을 남겨 두고, 현지 통역을 확보한 뒤 함대 전체의 적성이 가장 높은 배치를 찾는다.
     통역실이 없고 통역 역할이 비었을 때만 직접 누른 자동 배치가 통역을 임명한다(m.autoInterp). 다음 자동 배치 때 다시 고른다.
   · 다른 배의 선장은 손으로 바꿀 수 있다 (2026-10-31 사용자 요청): 「다른 배의 사람들」에서 선장 자리를 누르거나, 술집 부하편성에서 「○○호 선장」.
     손으로 정한 선장(m.capLock)은 자동 채우기·「자동 배치」가 바꾸지 않는다 — 「능력에 맞게 저절로」를 고르면 다시 자동.
   저장: 다른 배의 자리 — m.role = 'crew', m.ship = 배 uid, m.post = 'helm' | 'deck' | 'lookout' | 'cabin'. 선장은 예전처럼 m.role = 'captain', m.ship (손으로 정했으면 m.capLock = 1).
   옛 저장에는 'crew'가 없다 — 처음 채울 때 만든다. 조정값 G.BALANCE.crewAuto */
(function (G) {
  'use strict';
  var CA = {};
  G.CrewAuto = CA;
  function S() { return G.Game && G.Game.state; }
  function R() { return G.R; }
  function CB() { return G.Cabins; }
  function K() { return (G.BALANCE && G.BALANCE.crewAuto) || {}; }

  CA.POSTS = [
    { id: 'helm', name: '조타수', icon: 'wheel', skills: ['nav', 'ops'], main: ['nav'], sub: ['ops'], desc: '키를 잡는다.' },
    { id: 'deck', name: '갑판', icon: 'ship', skills: ['ops', 'sword'], main: ['ops'], sub: ['sword'], desc: '갑판에서 선원들을 부린다.' },
    { id: 'lookout', name: '파수꾼', icon: 'telescope', skills: ['survey', 'hist'], main: ['survey'], sub: ['hist'], desc: '돛대 꼭대기에서 바다를 살핀다. 측량 단계마다 해도가 5%씩 빨리 상세해진다.' }
  ];
  CA.POST = {};
  CA.POSTS.forEach(function (p) { CA.POST[p.id] = p; });
  /** 술집 「부하편성」에서 정하는 기함 역할 — 자동 배치가 건드리지 않는다 */
  var TAVERN_ROLE = { first: 1, nav: 1, surveyor: 1, interp: 1, purser: 1 };
  CA.tavernRole = function (m) { return !!(m && TAVERN_ROLE[m.role]); };
  /** 자리가 없는 부하 (달마다 충성이 떨어진다) */
  CA.idle = function (m) { return !!m && (!m.role || m.role === 'none') && m.room == null; };
  CA.others = function () { var s = S(); return s && s.fleet ? s.fleet.ships.slice(1) : []; };
  CA.shipByUid = function (uid) { var s = S(); return s && s.fleet ? s.fleet.ships.filter(function (x) { return x.uid === uid; })[0] || null : null; };
  /** 이 배의 선실 수 (기함과 같은 셈 — 큰 배일수록 많다). 창고로 고친 칸은 사람이 머물지 않는다 (2026-11-05) */
  CA.berths = function (sh) { return CB() && sh ? (CB().berths ? CB().berths(sh) : CB().slots(sh)) : 0; };
  /** 이 배의 사람들 {captain, helm, deck, lookout, cabin: [..]} */
  CA.crewOf = function (sh) {
    var s = S(), o = { captain: null, helm: null, deck: null, lookout: null, cabin: [] };
    if (!s || !sh) return o;
    s.mates.forEach(function (m) {
      if (!m || m.ship !== sh.uid) return;
      if (m.role === 'captain') o.captain = m;
      else if (m.role === 'crew') { if (m.post === 'cabin') o.cabin.push(m); else if (CA.POST[m.post]) o[m.post] = m; }
    });
    return o;
  };
  /** 「조타수 · ○○호」 */
  CA.placeName = function (m) {
    var sh = CA.shipByUid(m.ship), p = CA.POST[m.post];
    return (p ? p.name : '선실') + (sh ? ' · ' + sh.name + '호' : '');
  };

  /** 고치기: 없어진 배·기함에 있는 사람, 이름 모를 자리, 같은 자리 둘, 선실 수를 넘친 사람은 대기로 (R.tidyCaptains 가 부른다) */
  CA.tidy = function () {
    var s = S(); if (!s || !s.mates || !s.fleet) return;
    var idx = {}, seen = {}, berth = {};
    s.fleet.ships.forEach(function (sh, k) { idx[sh.uid] = k; });
    s.mates.forEach(function (m) {
      if (!m) return;
      if (m.capLock && m.role !== 'captain') delete m.capLock;   // 선장 자리를 떠났으면 손으로 정한 표시도 끝
      if (m.autoInterp && m.role !== 'interp') delete m.autoInterp;
      if (m.role !== 'crew') { if (m.post != null) delete m.post; return; }
      var k = idx[m.ship], sh = s.fleet.ships[k], bad = !(k > 0) || !(m.post === 'cabin' || CA.POST[m.post]);
      if (!bad && m.post === 'cabin') { berth[m.ship] = (berth[m.ship] || 0) + 1; bad = berth[m.ship] > CA.berths(sh); }
      else if (!bad) { var key = m.ship + ':' + m.post; bad = !!seen[key]; seen[key] = 1; }
      if (m.room != null) { delete m.room; delete m.roomType; }
      if (bad) { m.role = 'none'; delete m.ship; delete m.post; }
    });
  };

  // ---------------------------------------------------------------- 능력에 맞는 정도
  function eff(m) { return CB() ? CB().eff(m) : 1; }
  function skill(m, id) { return R().mateSkill(m, id); }
  /** 특기 가운데 가장 높은 단계 + 나머지 조금 */
  function bestOf(m, ks) { var best = 0, sum = 0; (ks || []).forEach(function (k) { var v = skill(m, k); best = Math.max(best, v); sum += v; }); return best + (sum - best) * 0.1; }
  /** 주 특기(★) 그대로 · 보조 특기(☆) 절반 + 다른 특기 조금 — 기함 선실과 같은 셈 (js/systems/cabins.js CB.roomLevel · 2026-10-29 피드백) */
  function fitOf(m, c) {
    if (!CB() || !CB().roomLevel) return bestOf(m, c.skills || G.ROLE_SKILLS[c.role] || []);
    var rs = CB().roomSkills(c), lv = CB().roomLevel(c, m), sum = 0; rs.main.concat(rs.sub).forEach(function (k) { sum += skill(m, k); });
    return lv ? lv + sum * 0.05 : 0;
  }
  /** 기함 방에 맞는 정도. 통역실은 앞서 확보한 말보다 더 나아지는 만큼만 센다. */
  CA.roomFit = function (m, type, known) {
    var c = G.CABIN[type]; if (!c || !G.MATE[m.id]) return 0;
    if (c.lang) {
      var g = languageGain(m, known || S().player.lg || []), k = K();
      return Math.min(k.langMax, g.count * k.newLang + g.steps * k.langStep);
    }
    return fitOf(m, c) * eff(m) * (type === 'musicroom' ? CB().musicInstrument(m).mult : 1);
  };
  /** 선장에 맞는 정도: 항해술(속력·폭풍) · 포술 · 검술 · 조선기술 + 무력(백병전) — 0~4 */
  CA.captainFit = function (m) {
    var d = G.MATE[m.id]; if (!d) return 0;
    var w = K().capW || { nav: 1, gun: 0.6, sword: 0.6, ship: 0.3 }, t = 0, ws = 0;
    Object.keys(w).forEach(function (k) { t += skill(m, k) * w[k]; ws += w[k]; });
    var str = (d.st && d.st[2]) || 50;
    return (t / (ws || 1) + str / 100) * eff(m);
  };
  /** 다른 배의 조타수·갑판·파수꾼에 맞는 정도 */
  CA.postFit = function (m, post) { var p = CA.POST[post]; return p && G.MATE[m.id] ? fitOf(m, p) * eff(m) : 0; };

  // ---------------------------------------------------------------- 자리와 배치
  function isAt(m, st) {
    if (st.k === 'room') return m.room === st.i && m.role !== 'crew' && m.role !== 'captain';
    if (st.k === 'captain') return m.role === 'captain' && m.ship === st.sh.uid;
    if (st.k === 'post') return m.role === 'crew' && m.ship === st.sh.uid && m.post === st.post;
    return m.role === 'crew' && m.ship === st.sh.uid && m.post === 'cabin';
  }
  /** 한 사람을 한 자리에 앉혔을 때의 값. 직무 배치 뒤 남은 부하는 빈 선실로. */
  function value(m, st, known) {
    var k = K();
    if (st.k === 'room' && st.type !== 'hold') return k.flag + CA.roomFit(m, st.type, known);
    if (st.k === 'captain') return k.cap + CA.captainFit(m);
    if (st.k === 'post') return k.post + 0.1 * CA.postFit(m, st.post);
    return k.berth;
  }
  /** 손으로 정한 다른 배 선장 (자동 채우기·자동 배치가 건드리지 않는다) */
  CA.locked = function (m) { return !!(m && m.capLock && m.role === 'captain'); };
  /** 움직일 사람: fill — 자리 없는 사람·빈 선실 거주자·다른 배 사람 · all — 술집 역할이 없는 모두. 숨어 있는 사람·손으로 정한 선장은 빼고 */
  function poolOf(mode) {
    var s = S();
    return s.mates.filter(function (m) {
      if (!m || !G.MATE[m.id] || CA.locked(m)) return false;
      if (CA.tavernRole(m) && !(mode === 'all' && m.role === 'interp' && m.autoInterp)) return false;
      if (R().mateHidden && R().mateHidden(m)) return false;
      if (mode === 'all') return true;
      return CA.idle(m) || m.roomType === 'hold' || m.role === 'captain' || m.role === 'crew';
    });
  }
  /** 앉힐 자리: 기함 직무 선실·거주용 빈 선실(회계실은 제외) — 기존 직무 선실 배치는 유지 · 다른 배마다 선장·조타수·갑판·파수꾼·선실 */
  function seatsOf(mode, pool) {
    var out = [];
    if (CB()) {
      CB().rooms().forEach(function (t, i) {
        if (t === 'account' || CB().noStaff(t) || (mode !== 'all' && CB().keptEmpty(i))) return;
        var occ = CB().occupant(i);
        if (occ && pool.indexOf(occ) < 0) return;
        out.push({ k: 'room', i: i, type: t });
      });
    }
    // 다른 배: 선장들 → 조타수들 → 갑판들 → 파수꾼들 → 선실 (값이 같으면 앞의 자리부터 — 사람이 모자라도 배마다 고르게)
    var ships = CA.others().filter(function (sh) { return sh && sh.uid != null; });
    var fixed = ships.map(function (sh) {
      var crew = CA.crewOf(sh);
      function stays(m) { return m && pool.indexOf(m) < 0; }
      if (!stays(crew.captain)) out.push({ k: 'captain', sh: sh });
      return { crew: crew, berths: CA.berths(sh) - crew.cabin.filter(stays).length };
    });
    CA.POSTS.forEach(function (p) { ships.forEach(function (sh, i) {
      var occ = fixed[i].crew[p.id];
      if (!occ || pool.indexOf(occ) >= 0) out.push({ k: 'post', sh: sh, post: p.id });
    }); });
    var most = 0; fixed.forEach(function (f) { most = Math.max(most, f.berths); });
    for (var b = 0; b < most; b++) ships.forEach(function (sh, i) { if (b < fixed[i].berths) out.push({ k: 'berth', sh: sh, n: b }); });
    return out;
  }
  // ---------------------------------------------------------------- 현지 통역
  /** 도시 안에서는 그 도시, 항해 중에는 가까운 부두, 뭍에서는 가까운 도시를 기준으로 삼는다. */
  function area() {
    var l = S().loc || {}, city = l.mode === 'city' && G.CITY_DATA[l.city], sea = l.mode === 'sea';
    var x = city ? city.lon : l.lon, y = city ? city.lat : l.lat, near = {}, best = city ? 0 : Infinity;
    if (x != null && y != null) G.CITY_DATA.forEach(function (c) {
      if (!c || c.lang == null || c.outpost || !R().cityExists(c)) return;
      var dock = sea && c.dock, d = G.Geo.dist(x, y, dock ? dock[1] : c.lon, dock ? dock[0] : c.lat);
      if (d <= K().nearby) near[c.lang] = true;
      if (d < best && (!sea || c.port)) { city = c; best = d; }
    });
    return { city: city, near: near };
  }
  CA.localCity = function () { return area().city || null; };
  function addLanguages(known, m) {
    G.LANGS.forEach(function (_, li) { known[li] = Math.max(known[li] || 0, R().mateLang(m, li)); });
  }
  function languageGain(m, known, region) {
    var g = { local: 0, near: 0, count: 0, steps: 0 };
    function level(li) { return R().mateLang(m, li); }
    if (region && region.city) g.local = R().cityLang(region.city, level).lv;
    G.LANGS.forEach(function (_, li) {
      var a = level(li), b = known[li] || 0;
      if (a <= b) return;
      g.steps += a - b;
      if (!b) { g.count++; if (region && region.near[li]) g.near++; }
    });
    return g;
  }
  /** 옮길 사람의 옛 자리에서 통하던 말은 빼고, 배치 뒤에도 통할 말만 남긴다. */
  function interpreters(pool, chief, preferNearby) {
    var known = Object.assign([], S().player.lg), region = area(), best = null, top = [];
    S().mates.forEach(function (m) {
      if (!m || !G.MATE[m.id] || pool.indexOf(m) >= 0 || m.role === 'crew' || m.role === 'captain') return;
      if (chief || m.role === 'first' || m.role === 'interp' || CB().interprets(m)) addLanguages(known, m);
    });
    if (region.city && !R().cityLang(region.city, function (li) { return known[li] || 0; }).lv) {
      pool.forEach(function (m) {
        var g = languageGain(m, known, region);
        // 현지어를 아는 사람이 없을 때는 통역실에서라도 주변의 말을 준비한다. 빈 통역 역할까지 맡기지는 않는다.
        if (!g.local && (!preferNearby || !g.near)) return;
        // 우선 이곳에서 말이 통해야 한다. 그다음은 주변의 새 말 수, 전체 새 말 수, 현지 말 단계, 나머지 숙련도 순.
        var diff = !best ? 1 : Number(!!g.local) - Number(!!best.local) ||
          g.near - best.near || g.count - best.count || g.local - best.local || g.steps - best.steps;
        if (diff > 0) { top = []; best = g; }
        if (diff >= 0) top.push(m);
      });
    }
    return { known: known, top: top };
  }

  // ---------------------------------------------------------------- 함대 전체 짝 짓기
  /** 직사각형 헝가리 알고리즘. 수가 적은 쪽을 행으로 놓고, 앞선 짝도 바꾸며 전체 점수의 합을 최대로 한다. */
  function match(pool, seats, known, required, preliminary) {
    if (!pool.length || !seats.length) return [];
    var flip = pool.length > seats.length, rows = flip ? seats : pool, cols = flip ? pool : seats;
    var n = rows.length, size = cols.length + 1, max = 0;
    var costs = rows.map(function (row) {
      return cols.map(function (col) {
        var m = flip ? col : row, st = flip ? row : col;
        // 통역실이 여럿일 때 중간 계산에 현재 자리를 넣으면 다시 누를 때마다 통역 순서가 달라질 수 있다.
        // 최종 배치에서는 적성 합계가 같을 때만 지금 자리를 우선한다.
        var score = st.k === 'free' ? 0 : Math.round(value(m, st, known) * 1e6) * (n + 1) + (!preliminary && isAt(m, st) ? 1 : 0);
        max = Math.max(max, score);
        return -score;
      });
    });
    // 꼭 필요한 통역 한 자리(또는 한 사람)는 어떤 두 자리의 교환보다 앞선다.
    if (required) rows.forEach(function (row, i) {
      cols.forEach(function (col, j) {
        if (required(flip ? col : row, flip ? row : col)) costs[i][j] -= 2 * max + 1;
      });
    });
    var u = new Float64Array(n + 1), v = new Float64Array(size), owner = new Int32Array(size), prev = new Int32Array(size);
    for (var i = 1; i <= n; i++) {
      owner[0] = i;
      var j = 0, gap = new Float64Array(size).fill(Infinity), used = new Uint8Array(size);
      do {
        used[j] = 1;
        var a = owner[j], delta = Infinity, next = 0;
        for (var b = 1; b < size; b++) if (!used[b]) {
          var d = costs[a - 1][b - 1] - u[a] - v[b];
          if (d < gap[b]) { gap[b] = d; prev[b] = j; }
          if (gap[b] < delta) { delta = gap[b]; next = b; }
        }
        for (b = 0; b < size; b++) {
          if (used[b]) { u[owner[b]] += delta; v[b] -= delta; }
          else gap[b] -= delta;
        }
        j = next;
      } while (owner[j]);
      do { owner[j] = owner[prev[j]]; j = prev[j]; } while (j);
    }
    var out = [];
    for (var k = 1; k < size; k++) if (owner[k]) {
      var row = rows[owner[k] - 1], col = cols[k - 1];
      out.push({ m: flip ? col : row, st: flip ? row : col });
    }
    return out;
  }
  function interpRoom(st) { return st.k === 'room' && st.type === 'interp'; }
  /** 통역관에게 말을 알려 줄 사람이나, 통역실 없이 통역을 맡을 사람은 기함에서 다른 일도 할 수 있다. */
  function aboardPlan(pool, seats, langs, chief) {
    var top = langs.top, plan = match(pool, seats, langs.known);
    var speaker = top.find(function (m) { return !plan.some(function (p) { return p.m === m && p.st.sh; }); });
    if (!speaker) {
      var best = -Infinity;
      top.forEach(function (m) {
        var trial = match(pool, seats.concat({ k: 'free' }), langs.known, function (who, st) { return who === m && !st.sh; });
        var total = trial.reduce(function (sum, p) { return sum + (p.st.k === 'free' ? 0 : value(p.m, p.st, langs.known)); }, 0);
        if (total > best) { best = total; speaker = m; plan = trial; }
      });
    }
    if (!chief) {
      var job = plan.find(function (p) { return p.m === speaker; });
      if (job) job.interp = true;
      else plan.push({ m: speaker, st: { k: 'free' }, interp: true });
    }
    return plan.filter(function (p) { return p.st.k !== 'free' || p.interp; });
  }
  CA.plan = function (mode) {
    var s = S(); if (!s || !s.mates || !s.fleet || !s.fleet.ships.length) return [];
    var pool = poolOf(mode), seats = seatsOf(mode, pool);
    if (!pool.length || !CB()) return match(pool, seats);
    var chief = CB().chiefInterp(), officer = CB().roleMate('interp');
    if (pool.indexOf(chief) >= 0) chief = null;
    var appoint = mode === 'all' && (!officer || pool.indexOf(officer) >= 0);
    var rooms = seats.filter(interpRoom);
    if (!rooms.length && !chief && !appoint) return match(pool, seats);
    var langs = interpreters(pool, chief, mode === 'all' && !chief && rooms.length > 0), top = langs.top;
    if (top.length && (chief || !rooms.length)) return aboardPlan(pool, seats, langs, chief);
    var out = [];
    while (rooms.length && pool.length) {
      var target = rooms[0];
      var plan = match(pool, seats, langs.known, top.length ? function (m, st) {
        return st === target && top.indexOf(m) >= 0;
      } : null, rooms.length > 1);
      if (rooms.length === 1) return out.concat(plan);
      // 통역실이 여럿이면 앞선 사람이 옮길 수 있는 말을 뺀 뒤 남은 선실과 다른 배를 함께 다시 맞춘다.
      var pick = plan.find(function (p) { return p.st === target; });
      if (!pick) return out.concat(plan);
      out.push(pick); addLanguages(langs.known, pick.m); top = [];
      pool.splice(pool.indexOf(pick.m), 1); seats.splice(seats.indexOf(pick.st), 1); rooms.splice(rooms.indexOf(pick.st), 1);
    }
    return out.concat(match(pool, seats, langs.known));
  };
  function where(m) { return CB() ? CB().placeName(m) : R().roleName(m); }
  /** 배치를 바꾼다 — 돌려주는 값: 자리가 바뀐 사람 [{m, from, to, wasIdle}] */
  CA.apply = function (mode) {
    var s = S(); if (!s || !s.mates || !s.fleet || !s.fleet.ships.length) return [];
    if (CB()) CB().rooms();
    if (mode === 'all' && CB()) delete CB().flagship().cabinEmpty;   // 직접 누른 「자동 배치」는 비워 둔 선실도 다시 쓴다
    var plan = CA.plan(mode), pool = poolOf(mode), before = pool.map(function (m) { return { m: m, from: where(m), idle: CA.idle(m) }; });
    pool.forEach(function (m) {
      if (m.room != null) { delete m.room; delete m.roomType; }
      if (m.autoInterp) { m.role = 'none'; delete m.autoInterp; }
      if (m.role === 'captain' || m.role === 'crew') { m.role = 'none'; delete m.ship; delete m.post; }
    });
    plan.forEach(function (p) {
      var m = p.m, st = p.st;
      if (p.interp) { m.role = 'interp'; m.autoInterp = 1; }
      if (st.k === 'free') return;
      if (st.k === 'room') CB().place(m, st.i);
      else if (st.k === 'captain') { m.role = 'captain'; m.ship = st.sh.uid; }
      else { m.role = 'crew'; m.ship = st.sh.uid; m.post = st.k === 'post' ? st.post : 'cabin'; }
    });
    if (R().tidyCaptains) R().tidyCaptains();
    var out = [];
    before.forEach(function (b) { var to = where(b.m); if (to !== b.from) out.push({ m: b.m, from: b.from, to: to, wasIdle: b.idle }); });
    return out;
  };
  /** 늘 하는 채우기: 자리 없는 사람을 빈 자리에, 다른 배는 능력에 맞게 다시 */
  CA.refresh = function () {
    var s = S(); if (!s || !s.mates || !s.mates.length || !s.fleet || !s.fleet.ships.length) return [];
    if (G.Tutorial && G.Tutorial.active && G.Tutorial.active()) return [];   // 첫 항해 안내 중에는 제독이 손으로 앉혀 본다 (튜토리얼 7단계 「선실」)
    try { CA.tidy(); return CA.apply('fill'); } catch (e) { console.error(e); return []; }
  };
  /** 「자동 배치」: 손으로 정한 역할을 보존하고 나머지를 다시 맞춘다. */
  CA.autoAll = function () {
    var s = S(); if (!s || !s.mates || !s.fleet || !s.fleet.ships.length) return [];
    CA.tidy(); return CA.apply('all');
  };
  /** 다른 배의 선장을 손으로 정한다 (m = null이면 그 배 선장을 다시 「능력에 맞게 저절로」).
      m이 다른 배에 있었으면 밀려난 선장이 m의 자리로 바꿔 앉고, 그 밖이면(기함 선실·술집 역할·대기) 밀려난 선장은 빈 자리를 저절로 찾는다.
      돌려주는 값: 밀려난 선장 (없으면 null) */
  CA.setCaptain = function (uid, m) {
    var s = S(), sh = CA.shipByUid(uid); if (!s || !sh || s.fleet.ships[0] === sh) return null;
    var prev = CA.crewOf(sh).captain;
    if (!m) { if (prev) delete prev.capLock; CA.refresh(); return null; }
    if (prev === m) { m.capLock = 1; return null; }
    var from = { role: m.role, ship: m.ship, post: m.post, lock: m.capLock };
    if (m.room != null && CB()) CB().place(m, null);
    m.role = 'captain'; m.ship = uid; m.capLock = 1; delete m.post;
    if (prev) {
      delete prev.capLock;
      if (from.role === 'captain' && from.ship != null) { prev.role = 'captain'; prev.ship = from.ship; if (from.lock) prev.capLock = 1; }   // 두 배의 선장을 맞바꾼다
      else if (from.role === 'crew' && from.ship != null) { prev.role = 'crew'; prev.ship = from.ship; prev.post = from.post; }
      else { prev.role = 'none'; delete prev.ship; delete prev.post; }
    }
    if (R().tidyCaptains) R().tidyCaptains();
    if (CB()) CB().tidy();
    CA.refresh();   // 비운 자리(기함 선실·다른 배)와 밀려난 사람을 저절로
    return prev && prev !== m ? prev : null;
  };
  /** 자리를 얻은 사람 알림 한 줄 (없으면 null): 「자리가 없던 ○○ → 조타수 · △△호」 */
  CA.notice = function (moved) {
    var got = (moved || []).filter(function (x) { return x.wasIdle && !CA.idle(x.m); });
    if (!got.length) return null;
    return '자리가 없던 ' + got.slice(0, 4).map(function (x) { return G.MATE[x.m.id].name + ' → ' + x.to; }).join(' · ') + (got.length > 4 ? ' 외 ' + (got.length - 4) + '명' : '') + '.';
  };
  /** 자리가 없는 부하 수 */
  CA.idleCount = function () { var s = S(); return s && s.mates ? s.mates.filter(function (m) { return G.MATE[m.id] && CA.idle(m); }).length : 0; };
})(window.G = window.G || {});
