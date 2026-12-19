/* 철새 — 떠돌이 항해사 (G.Wander)
   · 새 게임에는 BALANCE.wander.startN명, 해가 바뀔 때마다 perYear명이 새로 항구에 나타난다.
   · cycle년(30년)마다 세대가 바뀐다: 고용하지 않은 철새는 모두 떠나고, 그 가운데 rebornMax명의 「다음 세대」가 나타난다.
     다음 세대는 윗대의 솜씨 갈래를 이어받고 이름과 얼굴을 새로 받는다. 국적(keepNation)과 성별(keepGender)은 확률로 바뀐다.
   · 얼굴상과 무릎상은 한 사람에게 한 쌍을 배정하고, 빈 그림이 없으면 표시할 때 그 고장의 예비 원화를 빌린다.
   · 저장: s.wander = {seq, gen, defs: {ID: 정의}} — 정의는 G.MATES·G.MATE·G.MATE_RANGE에 그대로 올려 다른 항해사처럼 쓴다.
     ID(wd_…)는 한 번 붙으면 바뀌지 않는다. 떠난 철새는 부하·아내가 아니면 정의를 지운다. */
(function (G) {
  'use strict';
  var U = G.U, WD = {};
  G.Wander = WD;
  function S() { return G.Game.state; }
  function cfg() { return (G.BALANCE && G.BALANCE.wander) || {}; }
  function known(id) { return G.Frontier ? G.Frontier.known(id) : true; }
  function city(id) { return G.CITY_DATA[id]; }
  function exists(c, y) { return c && !(c.founded && y < c.founded) && !(c.until && y >= c.until); }

  // ---------------------------------------------------------------- 명부에 올리고 내리기
  function register(d) {
    if (!G.MATE[d.id]) { G.MATES.push(d); G.MATE[d.id] = d; }
    G.MATE_RANGE[d.id] = { zones: d.zones, home: d.home };
  }
  function unregister(id, removed) {
    var s = S(), d = G.MATE[id], i;
    if (s && s.wander && d && d.face && !d.ret) {
      var retired = s.wander.retiredFaces || (s.wander.retiredFaces = []);
      if (retired.indexOf(d.face) < 0) retired.push(d.face);
    }
    if (removed) removed.add(id);
    else for (i = G.MATES.length - 1; i >= 0; i--) if (G.MATES[i].id === id) G.MATES.splice(i, 1);
    delete G.MATE[id]; delete G.MATE_RANGE[id];
    if (s) { if (s.mateLoc) delete s.mateLoc[id]; if (s.mateRumorStay) delete s.mateRumorStay[id]; if (s.wander) delete s.wander.defs[id]; }
  }
  /** 새 게임·불러오기: 지난 게임의 철새를 치우고 이 게임의 철새를 올린다 */
  WD.apply = function () {
    var s = S(); if (!s) return;
    G.MATES.filter(function (m) { return m.wd; }).forEach(function (m) { delete G.MATE[m.id]; delete G.MATE_RANGE[m.id]; });
    for (var i = G.MATES.length - 1; i >= 0; i--) if (G.MATES[i].wd) G.MATES.splice(i, 1);
    if (!s.wander) {
      s.wander = { seq: 0, gen: genOf(s.date.y), defs: {} };
      var n = cfg().startN == null ? 12 : cfg().startN, roster = WD.newRoster();
      for (var k = 0; k < n; k++) { var d = WD.make({}, roster); if (d) { s.wander.defs[d.id] = d; } }
    }
    // 옛 일지에서 얼굴이 겹치면 이미 태운 사람의 초상부터 지킨다.
    var hired = new Set((s.mates || []).map(function (m) { return m.id; }));
    var saved = portraitRoster(null, true);
    WD.list().sort(function (a, b) { return Number(hired.has(a.id)) - Number(hired.has(b.id)); }).forEach(function (d) {
      WD.fixPortrait(d, null, null, saved);   // 옛 저장의 합성 묶음·잘못된 무릎상도 완성된 한 쌍으로 바꾼다
      if (G.MateSkills) G.MateSkills.wander(d);
      register(d);
    });   // 옛 저장의 철새도 특기를 한 번 더 받는다
    try { WD.restoreKin(); } catch (e) { console.error(e); }   // 정의가 지워진 철새 출신 부인을 다시 세운다 (옛 저장)
    if (G.OldGuard) G.OldGuard.apply();   // 세대 교체 때 찾아온 친족·소꿉친구 항해사 (js/systems/oldguard.js)
    if (G.Osa) G.Osa.apply();             // 모항에서 다시 만난 소꿉친구 (아내·함께 오른 동료로 쓰인다 — js/systems/osa.js)
    if (G.RegionFolk) G.RegionFolk.fill();   // 고장마다 도시 수의 80%쯤은 사람이 있게 (5년 칸마다)
    if (G.Bio) G.Bio.reset();
  };
  function genOf(y) { var c = cfg(); return Math.floor((y - (c.epoch || 1480)) / (c.cycle || 30)); }
  WD.genOf = genOf;
  WD.list = function () { var s = S(); return s && s.wander ? Object.keys(s.wander.defs).map(function (k) { return s.wander.defs[k]; }) : []; };

  // ---------------------------------------------------------------- 나라·이름
  /** 지금 나타날 수 있는 나라 */
  function nations(y) {
    return Object.keys(G.WANDER_NATIONS).filter(function (k) {
      var n = G.WANDER_NATIONS[k];
      return (!n.from || y >= n.from) && (!n.after || n.after.every(known));
    });
  }
  function pickNation(y) {
    var ks = nations(y);
    return U.weighted(ks, function (k) { return G.WANDER_NATIONS[k].w || 1; });
  }
  function takenNames() {
    var t = {}; G.MATES.forEach(function (m) { t[m.name] = 1; });
    var s = S(); if (s && s.wander) for (var k in s.wander.defs) t[s.wander.defs[k].name] = 1;
    return t;
  }
  /** 서로 다른 분야의 이름과 성을 우선 섞는다. 한 사람의 이름을 통째로 쓰지 않는다 */
  WD.makeName = function (natKey, g, roster) {
    var n = G.WANDER_NATIONS[natKey], ppl = n.people;
    var givers = ppl.filter(function (p) { return p[3] === g; });
    if (!givers.length) givers = ppl;
    var taken = roster ? roster.names : takenNames(), real = {};
    ppl.forEach(function (p) { real[fmt(n, p[0], p[1])] = 1; });
    for (var t = 0; t < 40; t++) {
      var a = U.pick(givers);
      var others = ppl.filter(function (p) { return p !== a && p[1] !== a[1]; });
      var diff = others.filter(function (p) { return p[2] !== a[2]; });
      var b = U.pick(diff.length && U.chance(0.85) ? diff : others);
      if (!b) continue;
      var nm = fmt(n, a[0], b[1]);
      if (real[nm] || taken[nm]) continue;
      return { name: nm, from: [a[0] + ' ' + a[1], b[0] + ' ' + b[1]] };
    }
    var a2 = U.pick(givers), b2 = U.pick(ppl);
    return { name: fmt(n, a2[0], b2[1]) + ' ' + (U.ri(2, 9)) + '세', from: [] };
  };
  function fmt(n, given, sur) { return n.order === 'sf' ? sur + (n.sep || '') + given : given + ' ' + sur; }

  // ---------------------------------------------------------------- 얼굴
  var MALE_ROLES = ['sailor', 'captain', 'soldier', 'priest'], FEMALE_ROLES = ['maid', 'keeper', 'merchant', 'scholar', 'noble', 'official'];
  function faceOk(k) { return !G.Img || !G.Img.has || G.Img.has(k); }
  function facePairOk(k) { return faceOk(k) && faceOk(k + '_half'); }
  function jobPortrait(nat, g, type) {
    var local = G.WANDER_JOB_PORTRAITS && G.WANDER_JOB_PORTRAITS[nat];
    var id = local && local[g] && local[g][type];
    return id && 'portraits/mates/' + id;
  }
  // 새 그림으로 바뀐 사건 인물의 예전 그림. 이름·이야기는 잇지 않고 북유럽권 여성 철새의 생김새로만 다시 쓴다.
  var RETIRED_EVENT_FACES = ['portraits/fairy-tales/snow_white', 'portraits/fairy-tales/little_mermaid'];
  /** 그 양식·성별의 얼굴 후보 (전용 후보 + 역할 그림) */
  WD.facePool = function (style, g, type, nat) {
    var A = G.Art, T = G.WANDER_TYPES[type] || {}, out = [];
    var dedicated = G.WANDER_PORTRAITS && G.WANDER_PORTRAITS[style];
    // 명·대월처럼 같은 양식을 쓰는 고장도 국적 전용 그림은 따로 고른다.
    var ready = dedicated && (!dedicated.nat || !nat || dedicated.nat === nat) && dedicated[g] && dedicated[g].filter(facePairOk);
    if (ready && ready.length) return ready;
    var job = jobPortrait(nat, g, type);
    if (job && facePairOk(job)) out.push(job);
    var roles = (g === 'f' ? FEMALE_ROLES : MALE_ROLES).filter(function (r) { return !A || !A.rolePortraitGender || A.rolePortraitGender(r, style) === g; });
    var pref = (T.role || []).filter(function (r) { return roles.indexOf(r) >= 0; });
    (pref.length ? pref.concat(pref) : []).concat(roles).forEach(function (r) { var k = 'portraits/npc-roles/' + style + '/' + r; if (facePairOk(k)) out.push(k); });
    if (g === 'f' && style === 'ne') RETIRED_EVENT_FACES.forEach(function (k) { if (facePairOk(k)) out.push(k); });
    return out;
  };
  function portraitFile(key) { return key && ((G.Img && G.Img.file && G.Img.file(key)) || key); }
  // 복원할 때는 같은 그림을 쓴 인원수를 세어 두고, 차례가 온 본인 몫만 잠시 뺀다.
  function portraitRoster(except, restoring) {
    var s = S(), used = new Map(), bodies = new Map();
    function change(counts, file, delta) {
      var n = (counts.get(file) || 0) + delta;
      if (n > 0) counts.set(file, n);
      else counts.delete(file);
    }
    function reservePair(key, half, delta) {
      if (!key) return;
      change(used, portraitFile(key), delta);
      change(bodies, portraitFile(half || key + '_half'), delta);
    }
    function adjust(m, delta) {
      if (m.id === except) return;
      reservePair(m.face, m.halfKey, delta);
      reservePair(m.youngFace, null, delta);
      if (!m.wd) reservePair('portraits/mates/' + m.id, null, delta);
    }
    function reserve(m) { adjust(m, 1); }
    ((s && s.wander && s.wander.retiredFaces) || []).forEach(function (key) { reservePair(key, null, 1); });
    G.MATES.forEach(reserve);
    if (s && s.wander) WD.list().forEach(reserve);
    return { faces: used, bodies: bodies, reserve: reserve, release: restoring ? function (m) { adjust(m, -1); } : null };
  }
  WD.newRoster = function () {
    var roster = portraitRoster();
    roster.names = takenNames();
    return roster;
  };
  /** 옛 저장을 읽을 때도 같은 얼굴 파일을 다른 사람과 공유하지 않는다. */
  WD.fixPortrait = function (d, pool, avoid, roster) {
    if (!d || d.ret) return d;   // 스무 해 만에 돌아온 사건 동료는 제 얼굴 그대로 (js/systems/oldguard.js)
    // 첫 도시 후보는 예전에 공용 초상을 빌려 쓴 일지에서도 자기 그림을 찾는다.
    var own = /^wd_start_/.test(d.id) && 'portraits/mates/' + d.id;
    var preferred = jobPortrait(d.nat, d.g, d.type);
    if (own && G.Img && G.Img.has && facePairOk(own)) {
      pool = [own];
    } else if (d.drawPortrait && !d.face) {
      // 고유 얼굴이 없던 사람에게만 새 직업 초상을 배정한다.
      if (!preferred || !facePairOk(preferred)) return d;
      pool = [preferred];
    }
    if (!pool && d.folk && G.FolkJoin && G.FolkJoin.portraitPool) pool = G.FolkJoin.portraitPool(d);
    if (!pool) pool = WD.facePool(d.style || 'ib', d.g, d.type, d.nat || (d.local === 'china' ? 'CN' : d.local));
    var s = S(), list = roster || portraitRoster(d.id);
    if (list.release) list.release(d);
    // 윗대의 초상은 이 사람에게만 제외한다.
    var skipFace = avoid && portraitFile(avoid), skipBody = avoid && portraitFile(avoid + '_half');
    // 전용 명단이 생기기 전에 이미 고용한 중국 철새는 저장된 얼굴을 계속 쓴다.
    if (d.g === 'm' && d.style === 'cn' && /^portraits\/mates\/chinese-men\/(0[1-9]|1[0-8])$/.test(d.face) &&
        s && s.mates && s.mates.some(function (m) { return m.id === d.id; })) pool = pool.concat(d.face);
    pool = pool.filter(function (key) {
      if (!facePairOk(key)) return false;
      var face = portraitFile(key), body = portraitFile(key + '_half');
      return face !== skipFace && body !== skipBody && !list.faces.has(face) && !list.bodies.has(body);
    });
    if (pool.indexOf(d.face) < 0) {
      d.face = preferred && pool.indexOf(preferred) >= 0 ? preferred :
        pool.length ? pool[Math.abs(U.strHash('wander-pair:' + d.id)) % pool.length] : null;
    }
    if (d.face && d.borrowedFace) delete d.borrowedFace;
    d.halfKey = d.face ? d.face + '_half' : null;
    d.drawPortrait = !d.face;
    if (roster) { if (roster.names) roster.names[d.name] = 1; roster.reserve(d); }
    return d;
  };

  // ---------------------------------------------------------------- 한 사람 짓기
  var FAR = ['iberia', 'italy', 'britain', 'lowlands', 'maghreb', 'egypt', 'ottoman', 'arabia', 'wafrica', 'eafrica', 'india', 'seasia', 'china', 'antilles'];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  /** opts: {nat, g, type, prev: 윗대 정의} */
  WD.make = function (opts, roster) {
    var s = S(), y = s.date.y, c = cfg();
    opts = opts || {};
    var nk = opts.nat && nations(y).indexOf(opts.nat) >= 0 ? opts.nat : pickNation(y);
    if (!nk) return null;
    var N = G.WANDER_NATIONS[nk];
    var tk = opts.type || U.weighted(Object.keys(G.WANDER_TYPES), function (k) { return G.WANDER_TYPES[k].w || 1; });
    var T = G.WANDER_TYPES[tk];
    var g = opts.g || (U.chance(tk === 'war' || tk === 'gun' ? 0.18 : 0.32) ? 'f' : 'm');
    var nm = WD.makeName(nk, g, roster);
    var st = T.st.map(function (v) { return clamp(v + U.ri(-10, 12), 28, 92); });
    var sk = {}, skSum = 0;
    T.sk.forEach(function (x) { var lv = U.ri(x[1], x[2]); if (lv > 0) { sk[x[0]] = lv; skSum += lv; } });
    var lg = {}; lg[N.lang] = 3;
    if (N.native != null) lg[N.native] = U.ri(2, 3);
    var ex = U.shuffle(N.extra.filter(function (l) { return !(l in lg); })).slice(0, T.langs || U.ri(1, 2));
    ex.forEach(function (l) { lg[l] = T.langs ? U.ri(2, 3) : U.ri(1, 2); });
    var stSum = st[0] + st[1] + st[2] + st[3];
    var fame = Math.max(0, Math.round(((stSum - 205) * 9 + skSum * 90 - 250) / 50) * 50);
    var wage = Math.max(25, Math.round((28 + skSum * 12 + (stSum - 200) / 3) / 5) * 5);
    var zones = N.zones.slice();
    if (U.chance(c.farZone == null ? 0.35 : c.farZone)) { var fz = U.pick(FAR.filter(function (z) { return zones.indexOf(z) < 0 && G.MATE_ZONES[z]; })); if (fz) zones.push(fz); }
    var homes = ((G.MATE_ZONES[zones[0]] || {}).ids || []).filter(function (id) { return exists(city(id), y); });
    var home = homes.length ? U.pick(homes) : null;
    var born = home != null ? city(home).name : N.name;
    var tx = G.WANDER_TEXT, tr = U.pick(tx.trait[tk] || tx.trait.nav);
    var desc = N.adj + ' 출신의 ' + (g === 'f' ? '여' : '') + T.nm + '. ' + tr;
    var story = born + '에서 태어났다. ' + U.pick(tx.past) + ' ' + U.pick(tx.dream);
    if (opts.prev) story += ' 서른 해쯤 전 이 바다를 떠돌던 ' + opts.prev.name + '(' + opts.prev.natName + ')의 항해 이야기를 듣고 자랐다.';
    s.wander.seq = (s.wander.seq || 0) + 1;
    var id = 'wd_' + y + '_' + s.wander.seq;
    var def = {
      id: id, name: nm.name, g: g, wd: true, nat: nk, natName: N.name, blackAfrican: !!N.blackAfrican, type: tk, typeName: T.nm, st: st, sk: sk, lg: lg, fame: fame, wage: wage,
      y: [y, 9999], after: N.after ? N.after.slice() : undefined, reg: [], desc: desc, story: story, style: N.style, role: g === 'f' ? 'maid' : (T.role[0] || 'sailor'),
      zones: zones, home: home, gen: genOf(y), born: y, line: opts.prev ? opts.prev.line || opts.prev.id : id, prevName: opts.prev ? opts.prev.name : null, nameFrom: nm.from
    };
    WD.fixPortrait(def, null, opts.prev && opts.prev.face, roster);
    return G.MateSkills ? G.MateSkills.wander(def) : def;   // 특기를 한두 단계 더 (js/data/renown.js)
  };

  // ---------------------------------------------------------------- 해마다
  function busy(id) {
    var s = S();
    return s.mates.some(function (m) { return m.id === id; }) || s.player.wife === id || !!kinIds()[id] ||
      (G.Firm && G.Firm.isBoss(id)) || (G.Squads && G.Squads.has(id)) ||
      (G.MateMove && G.MateMove.rumorStayLeft(id) > 0);
  }
  /* 집안사람 — 배에서 내려 제 집에 사는 둘째 이하 부인(s.mates에 없다), 선대의 부인, 아이의 어머니, 남편.
     예전엔 본처만 지켜서, 집에 사는 철새 출신 부인은 세대가 바뀔 때 정의가 지워져 이름 없는 「부인」(얼굴 없음 · 「부인의 집」)이 되었다 (베타 피드백 2026-12-18) */
  function kinIds() {
    var s = S(), p = (s && s.player) || {}, out = {};
    if (p.wife) out[p.wife] = { main: true, city: p.home };
    (p.wives2 || []).forEach(function (w) { if (w && w.id) out[w.id] = { row: w, city: w.lodge && w.lodge.from != null ? w.lodge.from : w.city }; });
    (p.elders || []).forEach(function (e) { if (e && e.id && !out[e.id]) out[e.id] = { city: e.city }; });
    (p.kids || []).forEach(function (k) { if (k && k.mother && !out[k.mother]) out[k.mother] = { city: k.house != null && k.house >= 0 ? k.house : null }; });
    if (G.Husbands && G.Husbands.list) { try { G.Husbands.list().forEach(function (h) { if (h && h.id && !out[h.id]) out[h.id] = { g: 'm' }; }); } catch (e) { /* 남성 제독 */ } }
    return out;
  }
  WD.kinIds = kinIds;
  /** 일지에서 그 부인의 이름을 찾는다: 「○○을 셋째 부인으로 맞았다」 */
  function loggedName(s, row) {
    if (!row || !G.Wives || !G.Wives.ordinal) return null;
    var ord = G.Wives.ordinal(row), log = s.log || [];
    for (var i = log.length - 1; i >= 0; i--) {
      var m = /^(.+?)(?:을|를) (\S+ 부인)으로 맞았다/.exec((log[i] && log[i].t) || '');
      if (m && m[2] === ord && m[1] !== '부인') return m[1];
    }
    return null;
  }
  /** 옛 저장 바로잡기: 정의가 이미 지워진 철새 출신 집안사람을 다시 세운다.
      이름은 일지에 남은 혼인 줄에서 찾고(없으면 그 고장 이름을 새로 짓는다), 얼굴은 그 고장의 아직 쓰이지 않는 그림에서 고른다. → 다시 세운 정의들 */
  WD.restoreKin = function () {
    var s = S(), out = []; if (!s || !s.wander || !s.player) return out;
    var kin = kinIds();
    Object.keys(kin).forEach(function (id) {
      var m = /^wd_(\d+)_/.exec(id); if (!m || s.wander.defs[id] || G.MATE[id]) return;
      var info = kin[id], g = info.g || 'f', y = parseInt(m[1], 10), c = info.city != null ? city(info.city) : null, d = null;
      var zone = c ? Object.keys(G.MATE_ZONES || {}).filter(function (z) { return (G.MATE_ZONES[z].ids || []).indexOf(c.id) >= 0; })[0] : null;
      try { d = zone && G.RegionFolk && G.RegionFolk.make ? G.RegionFolk.make(zone, c.id) : WD.make({ g: g }); } catch (e) { console.error(e); }
      if (!d) return;
      var name = loggedName(s, info.row);
      if (!name && d.g !== g) { try { name = c && G.RegionFolk && G.RegionFolk.residentName ? G.RegionFolk.residentName(c, g) : WD.makeName(d.nat, g).name; } catch (e2) { name = null; } }
      d.id = id; d.restored = true;
      if (name) d.name = name;
      if (d.g !== g) { d.g = g; d.face = null; d.halfKey = null; }
      d.role = g === 'f' ? 'maid' : d.role;
      d.desc = (c ? c.name + ' 태생의 ' : '') + (g === 'f' ? '여' : '') + (d.typeName || '항해사') + '.';
      d.story = (c ? c.name + '에서 태어났다. ' : '') + '제독의 집안사람이 되었다.';
      d.y = [y, 9999]; d.born = y; d.gen = genOf(y); d.line = id; d.prevName = null;
      WD.fixPortrait(d);
      if (G.MateSkills) G.MateSkills.wander(d);
      s.wander.defs[id] = d; register(d);
      if (s.mateLoc) delete s.mateLoc[id];
      s.flags = s.flags || {}; s.flags['gone_' + id] = 1;
      out.push(d);
    });
    return out;
  };
  WD.newYear = function () {
    var s = S(), c = cfg(), out = [];
    if (!s.wander) { WD.apply(); return out; }
    var y = s.date.y, g = genOf(y), roster;
    // 떠난 철새 치우기: 부하도 아내도 아니고 지난 세대 사람이면
    WD.list().forEach(function (d) { if (d.gen < s.wander.gen && !busy(d.id)) unregister(d.id); });
    // 세대 교체
    if (g > s.wander.gen) {
      s.wander.gen = g;
      var old = WD.list().filter(function (d) { return !busy(d.id) && d.gen < g; });
      var keep = U.shuffle(old.filter(function (d) { return !d.local && !d.folk; })).slice(0, c.rebornMax == null ? 30 : c.rebornMax), born = [];   // 고장 사람(local)은 다음 셈 때 새로 채운다 (regionfolk.js)
      // 떠나는 순서와 남는 사람의 순서를 지키면서 명단은 한 번만 줄인다.
      var removed = new Set(), write = 0;
      old.forEach(function (d) { unregister(d.id, removed); });
      for (var i=0; i<G.MATES.length; i++) if (!removed.has(G.MATES[i].id)) G.MATES[write++] = G.MATES[i];
      G.MATES.length = write;
      roster = WD.newRoster();
      keep.forEach(function (p) {
        var nat = U.chance(c.keepNation == null ? 0.55 : c.keepNation) ? p.nat : null;
        var gg = U.chance(c.keepGender == null ? 0.7 : c.keepGender) ? p.g : (p.g === 'f' ? 'm' : 'f');
        var d = WD.make({ nat: nat, g: gg, type: p.type, prev: p }, roster); if (!d) return;
        s.wander.defs[d.id] = d; register(d); born.push(d);
      });
      out.push({ icon: 'people', history: true, historyType: 'changed', text: '한 세대가 흘렀다. 항구를 떠돌던 철새들이 떠나고 ' + born.length + '명의 새 얼굴이 나타났다.' });
    }
    // 새로 나타나는 철새
    var n = c.perYear == null ? 5 : c.perYear, fresh = [];
    if (!roster && n > 1) roster = WD.newRoster();
    for (var k = 0; k < n; k++) { var d2 = WD.make({}, roster); if (!d2) continue; s.wander.defs[d2.id] = d2; register(d2); fresh.push(d2); }
    if (fresh.length) {
      out.push({ icon: 'people', text: '철새 소식: 올해 떠돌이 항해사 ' + fresh.length + '명이 새로 항구에 나타났다 — ' + fresh.map(function (d) {
        var at = d.home != null ? city(d.home) : null;
        return d.name + '(' + d.natName + ' ' + d.typeName + (at ? ', ' + at.name : '') + ')';
      }).join(', ') + '.' });
    }
    if (G.OldGuard) out = out.concat(G.OldGuard.newYear());   // 배에서 내린 사건 동료가 스무 해 뒤 다른 이름의 철새로 (js/systems/oldguard.js)
    if (G.RegionFolk) G.RegionFolk.fill();
    if (G.Bio) G.Bio.reset();
    return out;
  };
})(window.G = window.G || {});
