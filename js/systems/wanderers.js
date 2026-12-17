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
    WD.list().sort(function (a, b) { return Number(hired.has(a.id)) - Number(hired.has(b.id)); }).forEach(function (d) {
      WD.fixPortrait(d);   // 옛 저장의 합성 묶음·잘못된 무릎상도 완성된 한 쌍으로 바꾼다
      if (G.MateSkills) G.MateSkills.wander(d);
      register(d);
    });   // 옛 저장의 철새도 특기를 한 번 더 받는다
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
  // 새로 여럿을 뽑을 때만 명부를 한 번 읽는다. 일지 복원은 본인만 빼고 매번 다시 확인한다.
  function portraitRoster(except) {
    var s = S(), used = new Set(), bodies = new Set();
    function reservePair(key, half) {
      if (!key) return;
      used.add(portraitFile(key));
      bodies.add(portraitFile(half || key + '_half'));
    }
    function reserve(m) {
      if (m.id === except) return;
      reservePair(m.face, m.halfKey);
      reservePair(m.youngFace);
      if (!m.wd) reservePair('portraits/mates/' + m.id);
    }
    ((s && s.wander && s.wander.retiredFaces) || []).forEach(function (key) { reservePair(key); });
    G.MATES.forEach(reserve);
    if (s && s.wander) WD.list().forEach(reserve);
    return { faces: used, bodies: bodies, reserve: reserve };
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
    if (roster) { roster.names[d.name] = 1; roster.reserve(d); }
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
    return s.mates.some(function (m) { return m.id === id; }) || s.player.wife === id ||
      (G.Firm && G.Firm.isBoss(id)) || (G.Squads && G.Squads.has(id)) ||
      (G.MateMove && G.MateMove.rumorStayLeft(id) > 0);
  }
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
      out.push({ icon: 'people', history: true, text: '한 세대가 흘렀다. 항구를 떠돌던 철새들이 떠나고 ' + born.length + '명의 새 얼굴이 나타났다.' });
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
