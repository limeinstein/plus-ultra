/* 현상수배 벽보 · 해적 소문 · 해적 깃발 (G.Wanted) — 2026-11-10 사용자 요청
   「식당에 현상수배 포스터를 볼 수 있게 하고, 해적 소문도 여급이나 식당을 통해 들을 수 있게. 해적 깃발을 아이템으로.」
   ■ 현상수배 벽보 (식당 메뉴 「현상수배 벽보를 본다」)
     · 그 도시가 있는 바다에서 지금 활약하는 이름난 해적(G.Captains.namedFree)을 현상금 순으로 posters명까지 붙인다.
       벽보마다 해적을 그린 먹빛 초상(images/wanted/<id>.webp) · 해적단 · 깃발 · 현상금 · 한 줄.
     · 현상금 = G.BALANCE.wanted.base × (역사 인물 hist) × (바다 하나 더할 때마다 +multi). 이름난 해적의 함대를 무찌르면(이기면)
       「받을 현상금」에 적히고, 아무 항구의 식당에서나 받는다 (식당 메뉴 「현상금을 받는다」). 한 해적에 한 번.
       기함을 나포한 해적은 항구 술집에서 고용할 수 있다 (js/systems/seacaptains.js CP.afterBattle).
   ■ 해적 소문
     · 식당: 「손님들의 해적 이야기를 듣는다」 — 들르는 동안 한 번, chance로 그 바다 이름난 해적 하나의 행방(어느 앞바다 · days일 안)을 듣는다.
       못 들으면 그냥 뱃사람들의 허풍. 들은 소문은 여급의 귀띔과 같은 장부(s.maidTips, kind 'named')에 적혀 수첩 「할 일」에 보인다.
     · 술집 여급: 「사례하고 소식을 묻는다」에 「이름난 해적의 소문」(사례금 maid) — 여급의 귀띔답게 기한이 넉넉하다.
     · 그 앞바다에 기한 안에 들어가면 그 해적의 함대가 정말 나타난다 (js/systems/maidtip.js MT.spawn → G.Captains.forceNamed).
       소문을 들은 해역에서 소굴 단서로 아직 세지 않은 해적을 먼저 알려 준다.
   ■ 해적 깃발 (아이템 kind 'flag' — js/data/pirate_roster.js)
     · 해적단마다 깃발 하나. 그 해적단의 이름난 해적을 처음 무찌르면 그 해적단의 깃발을 손에 넣는다. 소굴을 손에 넣으면 소굴 해적단의 깃발.
       소지품이 가득하면 자택 보관함으로 간다. 수첩 「해적의 소굴」 아래에 모은 깃발 수.
     · 그림: images/items/flag_<해적단>.webp (코덱스 — docs/codex/09_pirate_roster_flags.md). 그림이 없으면 아래 flagArt가 대강 그린다.
   ■ 토벌 보상 (2026-11-19 사용자 요청): 현상금 5만~10만 (G.BALANCE.wanted.reward) · 무찌르면 그 해적의 궤짝에서 보물이 나오기도 하고,
     강한 해적이 찬 명검(공격 40~44)은 일기토에서 그 검으로 덤비다가 무찌르면 손에 넣는다 (아래 W.loot · W.swordOf · W.arm, 자료 js/data/pirate_loot.js)
   ■ 흡수: 무찌른 이름난 해적의 남은 무리는 같은 바다의 다른 이름난 해적에게 흘러든다 — 한 해적이 둘까지. 흡수한 해적은 강해진다 (아래 W.absorb).
   저장: s.wanted = {due: {해적 id: 현상금}, paid: {해적 id: 받은 날}, flags: {해적단: 얻은 날}, rest: {도시: [날, 입항 번호]},
                    abs: {흡수한 해적: [흡수된 해적…]}, gone: {흡수된 해적: 흡수한 해적},
                    loot: {해적 id: 궤짝을 연 날}, swords: {해적 id: 명검을 빼앗은 날}, recruits: {해적 id: {id: 동료 id, port: 항구}}}
   조정값: G.BALANCE.wanted (js/data/base.js) */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, A = G.Art;
  var W = G.Wanted = {};
  function S() { return G.Game && G.Game.state; }
  function K() { return (G.BALANCE && G.BALANCE.wanted) || { base: 2000, hist: 2, multi: 0.2, round: 100, posters: 5, chance: 0.75, days: 12, maid: 650 }; }
  function st() { var s = S(); if (!s) return null; var w = s.wanted || (s.wanted = {}); w.due = w.due || {}; w.paid = w.paid || {}; w.flags = w.flags || {}; w.rest = w.rest || {}; w.abs = w.abs || {}; w.gone = w.gone || {}; return w; }
  W.st = st;
  var BY = null;
  function index() { if (!BY) { BY = {}; (G.SEA_PIRATES || []).forEach(function (p) { BY[p.id] = p; }); } return BY; }
  /** 이름난 해적의 명부 자료 */
  W.pirate = function (id) {
    var by = index();
    if (by[id]) return by[id];
    // 별명을 이은 간부는 별개의 사람이다. 지난 대의 현상금 정산과 나포 동료 복원에도 같은 ID를 쓴다.
    var m = /^(lair_[a-z]+_\d+)_g(\d+)$/.exec(id), base = m && by[m[1]];
    if (!base || !base.lair) return null;
    return by[id] = Object.assign({}, base, {
      id: id, name: m[2] + '대 ' + base.name, aliasOf: base.id, mate: null,
      desc: base.name + '의 별명을 이은 해적. ' + G.Lair.data(base.lair).place + ' 앞바다의 반란 세력과 내통한다.'
    });
  };
  // 소굴 간부가 모두 은퇴·흡수·고용된 바다에도 서로 다른 수배자가 남아야 한다.
  W.successor = function (base) {
    var x = G.Lair.st(), kills = x.revolts[base.lair].kills, w = st(), n = x.generation;
    var id = base.id + '_g' + n;
    // 다른 해역에서 붙잡혔다면 그곳에서만 셌으므로 빈자리를 채운다.
    while (kills.indexOf(id) < 0) {
      if (!w.due[id] && w.paid[id] == null) return W.pirate(id);
      id = base.id + '_g' + (++n);
    }
    return null;
  };
  W.band = function (c) { var p = c && (c.band ? c : W.pirate(c.id)); return p && p.band && G.PIRATE_BANDS ? G.PIRATE_BANDS[p.band] || null : null; };
  /** 현상금 (금화) */
  W.bounty = function (c) {
    var p = W.pirate(c.id) || c, k = K(), rw = k.reward;
    if (rw) {   // 토벌 보상 5만~10만 (2026-11-19 사용자 요청): 강할수록 많이 — 역사 인물·여러 바다·흡수한 해적
      var g = rw.min * (p.hist ? rw.hist : 1) * (1 + rw.zone * Math.max(0, ((p.zones || []).length || 1) - 1)) + rw.min * rw.abs * W.absorbed(p.id).length;
      return Math.round(Math.min(rw.max, Math.max(rw.min, g)) / k.round) * k.round;
    }
    var v = k.base * (p.hist ? k.hist : 1) * (1 + k.multi * Math.max(0, ((p.zones || []).length || 1) - 1));
    var ab = W.absorbed(p.id), A2 = AB();   // 흡수한 해적의 현상금 일부가 얹힌다
    ab.forEach(function (id) { var q = W.pirate(id); if (q) v += A2.bounty * k.base * (q.hist ? k.hist : 1); });
    return Math.round(v / k.round) * k.round;
  };
  // ---------------------------------------------------------------- 보물과 명검 (2026-11-19 사용자 요청 — 자료 js/data/pirate_loot.js)
  //   「보물을 받기도 해. 강한 해적은 40 이상의 공격력을 가진 검을 가지고 있기도 한다.」
  function TK() { return K().treasure || { chance: 0.35, hist: 0.25, abs: 0.15, max: 0.9, two: 0.3 }; }
  function SK() { return K().sword || { strong: 2, chance: 0.45, str: 88, skill: 2 }; }
  /** 해적마다 늘 같은 0~1 값 (id와 갈래로 굴린다 — 저장하지 않아도 벽보·바다·싸움이 같은 답을 낸다) */
  function roll(id, salt) { var h = 2166136261; String(id + ':' + salt).split('').forEach(function (ch) { h = Math.imul(h ^ ch.charCodeAt(0), 16777619); }); return ((h >>> 0) % 100000) / 100000; }

  // 나포된 사람만 현재 일지의 동료 명부에 올린다. 기존 동료와 같은 인물은 한 자리와 ID를 쓴다.
  var recruitsOnRoster = {};
  function addRecruit(p, entry) {
    var id = entry.id;
    if (recruitsOnRoster[id]) return;
    var base = G.MATE[id], port = G.CITY_DATA[entry.port] || G.CITY_DATA[S().player.home], cfg = K().recruit;
    var skills = Object.assign({}, cfg.skills, cfg.specialties[Math.floor(roll(p.id, 'specialty') * cfg.specialties.length)]);
    var d = Object.assign({}, base || {
      id: id, name: p.name, g: p.g || 'm', desc: p.desc, y: p.y.slice(), reg: [port.region],
      style: G.Img.folkStyle(port), wantedFace: 'wanted/' + (p.aliasOf || p.id)
    });
    // 동료 원본과 옛 일지의 항구 말은 그대로 두고 출신지와 활동 해역의 말을 보탠다.
    d.lg = base ? Object.assign({}, base.lg) : { [port.lang]: cfg.nativeLevel };
    if (p.nativeLang != null) {
      d.nativeLang = p.nativeLang;
      d.lg[p.nativeLang] = cfg.nativeLevel;
    }
    p.zones.forEach(function (zone) {
      var li = cfg.localLang[zone];
      if (li != null) d.lg[li] = Math.max(d.lg[li] || 0, cfg.localLevel);
    });
    d.st = cfg.stats.map(function (range, i) {
      var stat = range[0] + Math.floor(roll(p.id, 'stat' + i) * (range[1] - range[0] + 1));
      return Math.max(stat, base && base.st[i] || 0);
    });
    d.sk = Object.assign({}, base && base.sk);
    Object.keys(skills).forEach(function (k) { d.sk[k] = Math.max(d.sk[k] || 0, skills[k]); });
    d.fame = 0; d.wage = Math.max(cfg.wage, d.wage || 0);
    d.pirateRecruit = p.id; d.exAdmiral = true;
    recruitsOnRoster[id] = { base: base, mate: d };
    G.MATE[id] = d;
    var at = G.MATES.indexOf(base);
    if (at >= 0) G.MATES[at] = d;
    else G.MATES.push(d);
  }
  W.recruit = function (p, mateId, port) {
    var w = st(), list = w.recruits || (w.recruits = {});
    var entry = list[p.id] || (list[p.id] = { id: mateId && G.MATE[mateId] ? mateId : 'pirate_' + p.id, port: port });
    addRecruit(p, entry);
    return entry.id;
  };
  W.applyRecruits = function () {
    Object.keys(recruitsOnRoster).forEach(function (id) {
      var r = recruitsOnRoster[id], at = G.MATES.indexOf(r.mate);
      if (r.base) G.MATE[id] = r.base;
      else delete G.MATE[id];
      if (at >= 0) {
        if (r.base) G.MATES[at] = r.base;
        else G.MATES.splice(at, 1);
      }
    });
    recruitsOnRoster = {};
    var s = S(), saved = s.wanted && s.wanted.recruits || {}, out = s.capRoster && s.capRoster.out;
    Object.keys(saved).forEach(function (id) { var p = W.pirate(id); if (p) addRecruit(p, saved[id]); });
    if (!out) return;
    G.Captains.pirates().forEach(function (p) {
      // 옛 일지에는 나포 위치가 없다. 소굴 점령 때 명부에서만 빠진 간부는 나포로 세지 않는다.
      if (saved[p.id] || !out[p.id] || (p.lair && G.Lair.held(p.lair))) return;
      var locs = s.mateLoc || (s.mateLoc = {}), port = s.player.home;
      if (p.mate && locs[p.mate] != null) port = locs[p.mate];
      var id = W.recruit(p, p.mate, port);
      if (locs[id] == null && G.MateMove) G.MateMove.placeRecruit(id, port);
      (s.capFreed || (s.capFreed = {}))[id] = 1;
    });
  };
  /** 강함: 역사 인물 2 + 흡수한 해적 수 + 더 다니는 바다 수 */
  W.strength = function (p) { p = W.pirate(p.id) || p; return (p.hist ? 2 : 0) + W.absorbed(p.id).length + Math.max(0, ((p.zones || []).length || 1) - 1); };
  /** 이 해적이 찬 명검 (없으면 null) — 강한 해적 가운데 chance만큼. 이미 빼앗았으면 없다 */
  W.swordOf = function (p) {
    p = W.pirate(p && p.id) || p; var w = st(), k = SK(), ids = G.PIRATE_SWORDS || [];
    if (!p || !w || !ids.length || (w.swords && w.swords[p.id] != null) || W.strength(p) < k.strong || roll(p.id, 'sword') >= k.chance) return null;
    var zs = p.zones || [], fit = ids.filter(function (id) { var d = G.ITEM[id]; return d && (d.zones || []).some(function (z) { return zs.indexOf(z) >= 0; }); });
    if (!fit.length) fit = ids;
    return G.ITEM[fit[Math.floor(roll(p.id, 'which') * fit.length)]] || null;
  };
  /** 명검을 찬 해적은 일기토에서 그 검으로 덤빈다 (js/scenes/battle.js — npc.boss의 이름·공격을 쓴다) */
  W.arm = function (n) {
    if (!n || n.kind !== 'pirate' || !n.cap || n.armed) return n;
    var p = W.pirate(n.cap.id), sw = p && W.swordOf(p); n.armed = true;
    if (!sw) return n;
    var k = SK(), line = sw.name + U.jx(sw.name, '이/가') + ' 피 맛을 보고 싶어 한다. 덤벼라!';
    if (n.boss) {   // 바르바리 해적처럼 이미 두목이 직접 나서는 함대(js/systems/corsairs.js)는 그 두목에게 검을 쥐여 준다
      n.boss.atk = Math.max(n.boss.atk || 0, sw.atk); n.boss.str = Math.max(n.boss.str || 0, k.str); n.boss.skill = Math.max(n.boss.skill || 0, k.skill);
      n.boss.sword = sw.id; n.boss.line = line;
    } else n.boss = { name: n.cap.name, atk: sw.atk, def: 6, str: k.str, skill: k.skill, sword: sw.id, line: line };
    n.tacticNote = (n.tacticNote ? n.tacticNote + ' ' : '') + n.cap.name + U.jx(n.cap.name, '은/는') + ' 허리에 ' + sw.name + '(공격 ' + sw.atk + ')' + U.jx(sw.name, '을/를') + ' 찼다고 한다.';
    return n;
  };
  /** 무찌른 뒤: 궤짝의 보물과 명검을 챙긴다 — 한 해적에 한 번 */
  function giveItem(id, lines, why) {
    var d = G.ITEM[id]; if (!d) return false;
    var ok = R.addItem(id), where = ok ? '' : ' (소지품이 가득해 자택 보관함으로 보냈다)';
    if (!ok) R.storage().push({ id: id });
    if (lines) lines.push(why + ' <b>' + U.esc(d.name) + '</b>' + (d.atk ? ' (공격 ' + d.atk + ')' : '') + U.jx(d.name, '을/를') + ' 손에 넣었다!' + where);
    if (G.State && G.State.log) G.State.log(why.replace(/<[^>]+>/g, '') + ' ' + d.name + U.jx(d.name, '을/를') + ' 손에 넣었다.');
    return true;
  }
  W.loot = function (p, lines) {
    var w = st(); if (!w || !p) return [];
    w.loot = w.loot || {}; w.swords = w.swords || {};
    var got = [], s = S(), name = p.name;
    var sw = W.swordOf(p);
    if (sw) { w.swords[p.id] = s.day; if (giveItem(sw.id, lines, U.esc(name) + U.jx(name, '이/가') + ' 차고 있던')) got.push(sw.id); }
    if (w.loot[p.id] == null) {
      w.loot[p.id] = s.day;
      var t = TK(), ch = Math.min(t.max, t.chance + (p.hist ? t.hist : 0) + t.abs * W.absorbed(p.id).length);
      var n = U.chance(ch) ? 1 + (W.strength(p) >= SK().strong && U.chance(t.two) ? 1 : 0) : 0;
      var pool = (G.PIRATE_TREASURE || []).filter(function (id) { var d = G.ITEM[id]; return d && (!d.zones || d.zones.some(function (z) { return (p.zones || []).indexOf(z) >= 0; })); });
      for (var i = 0; i < n && pool.length; i++) {
        var id = U.pick(pool); pool = pool.filter(function (x) { return x !== id; });
        if (giveItem(id, lines, U.esc(name) + '의 궤짝에서')) got.push(id);
      }
    }
    return got;
  };

  // ---------------------------------------------------------------- 흡수 (2026-11-10 사용자 요청)
  //   「해적은 토벌당하면 다른 해적에 흡수되고, 2명까지 흡수될 수 있어. 흡수되면 흡수한 해적은 강해져.」
  //   · 이름난 해적의 함대를 무찌르면(이기면) 그 해적의 남은 무리가 같은 바다의 다른 이름난 해적에게 흘러든다.
  //     받는 쪽: 지금 그 바다에서 활약하고, 아직 둘을 다 채우지 않은 해적 — 같은 해적단을 먼저. 받을 해적이 없으면 무찌른 해적이 다시 배를 모은다(예전처럼).
  //   · 흡수된 해적은 다시 바다에 나오지 않는다 (명부에서 빠짐 — js/systems/seacaptains.js active). 소굴 단서(무찌른 수)는 그대로 센다.
  //   · 흡수한 해적은 한 명마다 배 ships척 · 선원 crew · 포술 gun · 일기토 boss가 늘고, 현상금에 흡수한 해적 현상금의 bounty배가 얹힌다.
  //     그 해적이 다시 무찔리면 그도 다른 해적에게 흡수된다 (그가 거느렸던 잔당은 흩어진다).
  //   저장: s.wanted.abs = {흡수한 해적: [흡수된 해적…]}, s.wanted.gone = {흡수된 해적: 흡수한 해적}
  function AB() { return K().absorb || { max: 2, ships: 1, crew: 0.08, gun: 0.1, boss: 4, bounty: 0.5 }; }
  W.absorbed = function (id) { var w = st(); return (w && w.abs[id]) || []; };
  W.reinforcementShips = function (id) { return W.absorbed(id).length * AB().ships; };
  W.gone = function (id) { var w = st(); return !!(w && w.gone[id]); };
  W.absorb = function (npc, lines) {
    var w = st(), c = npc && npc.cap, p = c && W.pirate(c.id); if (!w || !p || w.gone[p.id]) return null;
    var zone = p.zones.indexOf(npc.zone) >= 0 ? npc.zone : p.zones[0], max = AB().max;
    var list = (G.Captains && G.Captains.namedFree ? G.Captains.namedFree(zone) : []).filter(function (q) {
      // 현상금을 적은 직후에는 아직 이번 승리가 소굴 장부에 없다. 곧 사라질 간부에게 잔당을 넘기지 않는다.
      if (q.aliasOf && (q.aliasOf === p.aliasOf || ((npc.fightZone || npc.zone) === zone && G.Lair.kills(zone).length + 1 >= G.BALANCE.lair.kills))) return false;
      return q.id !== p.id && W.absorbed(q.id).length < max;
    });
    if (!list.length) { if (lines) lines.push(U.esc(p.name) + '의 남은 무리를 받아 줄 해적이 이 바다에 없다 — 언젠가 다시 배를 모을 것이다.'); return null; }
    var same = list.filter(function (q) { return q.band && q.band === p.band; });
    var y = U.pick(same.length ? same : list), b = W.band(y);
    w.abs[y.id] = W.absorbed(y.id).concat([p.id]); w.gone[p.id] = y.id;
    delete w.abs[p.id];   // 무찌른 해적이 거느렸던 잔당은 흩어진다
    var n2 = w.abs[y.id].length;
    var t = U.esc(p.name) + '의 남은 무리가 ' + U.esc((b ? b.name + '의 ' : '') + y.name) + '에게 흘러들었다 — ' + U.esc(y.name) + '의 함대가 더 강해졌다 (흡수 ' + n2 + '/' + max + ', 현상금 ' + U.num(W.bounty(y)) + '닢).';
    if (lines) lines.push(t);
    if (G.State && G.State.log) G.State.log(t.replace(/<[^>]+>/g, ''));
    return y;
  };
  /** 흡수한 해적의 함대를 키운다 — 바다에서 해적 떼를 꾸민 뒤 (SeaFolk.decorate · 여급 소문 MT.spawn) */
  W.empower = function (n) {
    if (!n || n.kind !== 'pirate' || !n.cap || n.empowered) return n;
    W.arm(n);   // 명검을 찬 해적 (흡수로 강해지면 그 몫도 아래에서 더한다)
    var ab = W.absorbed(n.cap.id); if (!ab.length) return n;
    var a = AB(), k = ab.length, sh = n.ships || (n.ships = []);
    var extra = sh[1] || sh[0], more = extra ? W.reinforcementShips(n.cap.id) : 0;
    for (var i = 0; i < more; i++) sh.push(i === 0 && k >= 2 ? sh[0] : extra);
    n.n = sh.length;
    n.K = Math.min(1, (n.K || 0.5) + 0.1 * k);
    n.crewK = Math.min(1, (n.crewK || 0.75) + a.crew * k);
    n.gunK = Math.min(1, (n.gunK || 0.6) + a.gun * k);
    if (n.boss) { n.boss.str = Math.min(99, (n.boss.str || 80) + a.boss * k); n.boss.atk = (n.boss.atk || 12) + k; n.boss.def = (n.boss.def || 6) + k; }
    var names = ab.map(function (id) { var q = W.pirate(id); return q ? q.name : id; });
    n.absorbedNames = names; n.empowered = true;
    if (n.label) n.label += ' · 잔당 ' + k;
    n.tacticNote = (n.tacticNote ? n.tacticNote + ' ' : '') + names.join('·') + '의 잔당까지 거느려 배가 ' + more + '척 늘고 선원도 독이 올랐다!';
    return n;
  };
  function zoneOf(c) { return G.Ships && c ? G.Ships.zone(c.lon, c.lat) : null; }
  function zoneName(z) { return (G.Ships && G.Ships.ZONE_NAME && G.Ships.ZONE_NAME[z]) || z; }
  function lairKills(zone) { return G.Lair ? G.Lair.kills(zone) : []; }

  /** 벽보: 이 바다에서 지금 활약하는 이름난 해적 (현상금 큰 순) */
  W.posters = function (zone) {
    if (!G.Captains || !G.Captains.namedFree) return [];
    return G.Captains.namedFree(zone).slice().sort(function (a, b) { return W.bounty(b) - W.bounty(a) || a.y[0] - b.y[0]; }).slice(0, K().posters);
  };
  /** 소문으로 알려 줄 해적 하나: 소굴을 찾는 데 아직 세지 않았고 현상금을 받지 않은 사람을 먼저 */
  W.rumorPick = function (zone, freshOnly) {
    var w = st(), list = G.Captains && G.Captains.namedFree ? G.Captains.namedFree(zone) : [];
    if (!list.length) return null;
    var kills = lairKills(zone), uncounted = list.filter(function (c) { return kills.indexOf(c.id) < 0; });
    if (!uncounted.length) return freshOnly ? null : U.pick(list);
    var fresh = uncounted.filter(function (c) { return !(w && (w.paid[c.id] != null || w.due[c.id])); });
    return U.pick(fresh.length ? fresh : uncounted);
  };
  W.due = function () { var w = st(); if (!w) return 0; return Object.keys(w.due).reduce(function (n, id) { return n + (w.due[id] || 0); }, 0); };
  W.flagCount = function () { var w = st(); return w ? Object.keys(w.flags).length : 0; };
  W.flagTotal = function () { return Object.keys(G.PIRATE_BANDS || {}).length; };

  // ---------------------------------------------------------------- 싸운 뒤: 현상금 · 깃발
  function giveFlag(bandId, lines, why) {
    var w = st(), b = G.PIRATE_BANDS && G.PIRATE_BANDS[bandId]; if (!w || !b || w.flags[bandId] != null) return false;
    var id = 'flag_' + bandId, s = S();
    w.flags[bandId] = s.day;
    var ok = R.addItem(id), where = ok ? '' : ' (소지품이 가득해 자택 보관함으로 보냈다)';
    if (!ok) R.storage().push({ id: id });
    if (lines) lines.push('<b>' + U.esc(b.name) + '의 깃발</b>' + U.jx('깃발', '을/를') + ' 손에 넣었다! ' + (why || '') + where + ' <span class="muted">— 해적 깃발 ' + W.flagCount() + '/' + W.flagTotal() + '</span>');
    if (G.State && G.State.log) G.State.log(b.name + '의 깃발을 손에 넣었다.');
    return true;
  }
  W.giveFlag = giveFlag;
  W.afterWin = function (npc, lines) {
    var w = st(), c = npc && npc.cap; if (!w || !c || npc.kind !== 'pirate') return;
    var p = W.pirate(c.id); if (!p) return;   // 철새가 된 항해사(prom) 두목은 명부 밖 — 현상수배도 없다
    if (w.paid[c.id] == null && !w.due[c.id]) {
      var v = W.bounty(p); w.due[c.id] = v;
      if (lines) lines.push('현상수배된 ' + U.esc(c.name) + U.jx(c.name, '을/를') + ' 무찔렀다 — 아무 항구 식당에서나 현상금 금화 <b>' + U.num(v) + '닢</b>을 받을 수 있다.');
    }
    if (p.band) giveFlag(p.band, lines, '깃대에서 끌어 내렸다.');
    W.loot(p, lines);   // 보물과 명검 — 흡수(강함이 바뀜)보다 먼저
    W.absorb(npc, lines);
  };

  // ---------------------------------------------------------------- 식당
  function owner() { var C = G.Scenes.city; return C.npc('innkeeper', '식당 주인'); }
  function speakerOf(p) { var n = { kind: 'pirate', zone: p.zones[0], cap: { id: p.id, name: p.name, g: p.g, desc: p.desc, band: p.band, k: 'p', src: 'hist' } }; return G.Captains && G.Captains.speaker ? G.Captains.speaker(n) : null; }
  function flagImg(bandId, size) {
    var d = G.ITEM['flag_' + bandId]; if (!d) return null;
    return G.Img.make(G.Img.chain.item(d), size, size, function () { return W.flagArt(bandId, size, size); }, { fit: 'contain' });
  }
  // 글자는 게임에서 얹는다. 흡수·토벌 뒤의 현상금과 도장이 현재 장부를 따른다.
  function warrantSheet(p, slot) {
    var w = st(), band = W.band(p);
    return '<span class="wp-sheet" data-pirate="' + U.esc(p.id) + '" style="--wp-name-length:' + Array.from(p.name).length + ';--wp-band-length:' + Array.from(band ? band.name : '해적단').length + '">' +
      '<span class="wp-art" aria-hidden="true"></span><span class="wp-face" data-face="' + slot + '" aria-hidden="true"></span>' +
      '<span class="wp-english" lang="en">WANTED</span><span class="wp-head">현상수배</span><span class="wp-caption"><strong class="wp-name">' + U.esc(p.name) + '</strong>' +
      '<span class="wp-band">' + U.esc(band ? band.name : '해적단') + '</span>' +
      '<strong class="wp-pay"><span class="wp-pay-label">현상금</span><span class="wp-amount">' + U.num(W.bounty(p)) + '</span><small>닢</small></strong></span>' +
      '<span class="wp-issuer">항만 경비대</span>' +
      (w.paid[p.id] != null || w.due[p.id] ? '<span class="wp-stamp">무찌름</span>' : '') + '</span>';
  }
  function drawWarrant(el, p, slot) {
    var face = el.querySelector('[data-face="' + slot + '"]'), key = 'wanted/' + (p.aliasOf || p.id);
    function oldFace() {
      var sp = speakerOf(p);
      var canvas = A.canvas(320, 480), x = canvas.getContext('2d');
      x.fillStyle = '#dededb'; x.fillRect(0, 0, 320, 480);
      if (sp && sp.portrait) {
        var sketch = A.canvas(224, 224);
        A.drawPortrait(sketch.getContext('2d'), 224, sp.portrait);
        x.filter = 'grayscale(1)';
        x.drawImage(sketch, 48, 90);
      }
      return canvas;
    }
    var art = face.closest('.wp-sheet').querySelector('.wp-art');
    if (art) art.appendChild(G.Img.make(['ui/wanted/parchment'], 640, 960, function () {
      var cv = A.canvas(640, 960), ctx = cv.getContext('2d');
      ctx.fillStyle = '#f3e4c5'; ctx.fillRect(0, 0, 640, 960);
      ctx.strokeStyle = '#bd914c'; ctx.lineWidth = 4; ctx.strokeRect(20, 20, 600, 920);
      ctx.strokeStyle = '#172841'; ctx.lineWidth = 2; ctx.strokeRect(28, 28, 584, 904);
      return cv;
    }, { fit: 'contain' }));
    face.appendChild(G.Img.make([key], 560, 400, oldFace, { fy: G.FX.wantedBoard.portraitFocus }));
  }
  /** 같은 틀을 식당·상세·바다·인물별 내보내기에서 함께 쓴다. 이름·금액은 현재 장부의 글자다. */
  W.paper = function (p, slot) {
    slot = slot || p.id;
    var host = document.createElement('span'); host.innerHTML = warrantSheet(p, slot);
    var sheet = host.firstElementChild; drawWarrant(sheet, p, slot); return sheet;
  };
  function posterHtml(p, i, zone) {
    var note = (p.g === 'f' ? '여해적 · ' : '') + (p.hist ? '실존 인물' : '소문 속 해적');
    if (lairKills(zone).indexOf(p.id) >= 0) note += G.Lair.revolt(zone) ? ' · 이번 대 제압' : ' · 소굴 단서';
    var count = W.absorbed(p.id).length;
    if (count) note += ' · 잔당 흡수 ' + count + '/' + AB().max;
    return '<button type="button" class="wp-card" data-wp="' + i + '" aria-label="' + U.esc(p.name) + ' 현상수배서" style="--wp-tilt:' + G.FX.wantedBoard.tilt[i % G.FX.wantedBoard.tilt.length] + 'deg"><span class="wp-number">' + (i + 1) + '</span>' + warrantSheet(p, i) +
      '<span class="wp-meta"><span data-flag="' + i + '"></span>' + note + '</span></button>';
  }
  /** 벽보가 창 아래로 잘리지 않게 (피드백 2026-11-11) — 창 안 높이에 모든 줄이 들어가도록 벽보 폭을 줄인다. 넉넉하면 그대로 */
  function fitPosters(content, n) {
    var grid = content && content.querySelector('.wp-grid'), card = grid && grid.querySelector('.wp-card'), sheet = card && card.querySelector('.wp-sheet');
    if (!sheet || !n || !content.clientHeight) return;
    var cfg = G.FX.wantedBoard, cols = n === 4 ? 2 : Math.min(3, n), rows = Math.ceil(n / cols);
    var board = grid.closest('.wp-board'), available = content.clientHeight - (content.querySelector('.wp-intro').offsetHeight || 0);
    var w = Math.floor(Math.min(cfg.paperMax, (content.clientWidth - cfg.frameWidth - cfg.gap * (cols - 1)) / cols, (available - cfg.frameSpace - cfg.gap * (rows - 1)) / (rows * cfg.cardRatio)));
    board.style.setProperty('--wp-paper-width', Math.max(cfg.paperMin, w) + 'px');
    board.style.setProperty('--wp-gap', cfg.gap + 'px');
    board.style.setProperty('--wp-cols', cols);
  }
  W.board = async function (c) {
    G.CityWork.spend('bounty');
    var zone = zoneOf(c), list = W.posters(zone);
    if (!list.length) { await G.Scenes.city.say(owner(), '요즘 ' + zoneName(zone) + '에는 이름난 해적 소식이 없습니다. 벽보 자리가 비었지요.'); return; }
    var due = W.due();
    var html = '<div class="wp-intro">' + U.esc(zoneName(zone)) + '의 현상수배서 · 전단지를 누르면 자세히 봅니다.<br>' + U.esc(G.Lair ? G.Lair.progressNote(zone) : '') +
      (due ? ' <b>받을 현상금 ' + U.num(due) + '닢</b>' : '') + '</div><div class="wp-board"><span class="wp-board-art" aria-hidden="true"></span><div class="wp-board-title">현상수배 게시판</div><div class="wp-grid" data-count="' + list.length + '">' + list.map(function (p, i) { return posterHtml(p, i, zone); }).join('') + '</div></div>';
    var pick = null;
    var observer;
    var win = UI.window({ title: c.name + ' 식당 — 현상수배 벽보', icon: 'skull', width: 920, height: G.FX.wantedBoard.windowHeight, html: html, buttons: [{ label: '닫는다', value: null }], onClose: function () { if (observer) observer.disconnect(); },
      onBuild: function (el, api) {
        el.classList.add('wp-board-content');
        el.querySelector('.wp-board-art').appendChild(G.Img.make(['ui/wanted/board'], 1200, 800, function () { return A.canvas(1200, 800); }));
        list.forEach(function (p, i) {
          drawWarrant(el, p, i);
          var fl = el.querySelector('[data-flag="' + i + '"]'), im = p.band ? flagImg(p.band, 26) : null; if (fl && im) fl.appendChild(im);
          var card = el.querySelector('[data-wp="' + i + '"]'); if (card) card.onclick = function () { pick = p; api.close('pick'); };
        });
        fitPosters(el, list.length);
        observer = new ResizeObserver(function () { fitPosters(el, list.length); }); observer.observe(el);
      } });
    var v = await win.result;
    if (v === 'pick' && pick) await W.detail(c, pick);
  };
  /** 벽보 한 장을 크게 — 글로 붙은 벽보라 말을 몰라도 읽는다 */
  W.detail = async function (c, p) {
    var w = st(), b = W.band(p), zs = p.zones.map(zoneName).join(' · ');
    var state = w.paid[p.id] != null ? '현상금은 이미 받았다.' : w.due[p.id] ? '이미 무찔렀다 — 이 식당에서 현상금을 받을 수 있다.' : '이 해적의 함대를 무찌르면 어느 항구 식당에서나 현상금을 준다.';
    var html = '<div class="wp-big"><div class="wp-detail-sheet">' + warrantSheet(p, 'big') + '</div>' +
      '<div style="flex:1;font-size:17px;line-height:1.6"><div style="font-size:26px;font-weight:700">' + U.esc(p.name) + '</div>' +
      '<div style="display:flex;align-items:center;gap:8px;margin:4px 0 8px"><span data-flag="big"></span><b>' + U.esc(b ? b.name : '해적단') + '</b>' + (b && b.real ? '' : ' <small style="color:#6a5434">(소문 속 해적단)</small>') + '</div>' +
      '<div>' + (p.g === 'f' ? '여해적 · ' : '') + (p.hist ? '실존 인물' : '소문 속 해적') + ' · 무대: ' + U.esc(zs) + '</div>' +
      '<div style="margin:8px 0">' + U.esc(p.desc) + '</div>' +
      (W.absorbed(p.id).length ? '<div style="margin:0 0 8px;color:#7a1e14"><b>흡수한 해적</b> — ' + W.absorbed(p.id).map(function (id) { var q = W.pirate(id); return U.esc(q ? q.name : id); }).join(', ') +
        ' (' + W.absorbed(p.id).length + '/' + AB().max + ') · 배와 선원이 늘어 더 강하다</div>' : '') +
      (b ? '<div style="font-size:15px;color:#5a4424"><b>깃발</b> — ' + U.esc(b.flag) + '</div>' : '') +
      (W.swordOf(p) ? '<div style="font-size:15px;color:#7a1e14"><b>명검</b> — 허리에 ' + U.esc(W.swordOf(p).name) + '(공격 ' + W.swordOf(p).atk + ')' + U.jx(W.swordOf(p).name, '을/를') + ' 찼다. 일기토에서 조심하라 — 무찌르면 그 검을 얻는다.</div>' : '') +
      '<div style="margin-top:10px;font-weight:700;color:#7a1e14">' + state + '</div></div></div>';
    var win = UI.window({ title: c.name + ' 식당 — 현상수배 벽보', icon: 'skull', width: 820, html: html, buttons: [{ label: '벽보 앞을 떠난다', value: null }], clickAny: true,
      onBuild: function (el) {
        drawWarrant(el, p, 'big');
        var fl = el.querySelector('[data-flag="big"]'), im = p.band ? flagImg(p.band, 64) : null; if (fl && im) { im.style.width = '64px'; im.style.height = '64px'; fl.appendChild(im); }
      } });
    await win.result;
  };
  /** 바다 위로 날아든 수배서를 누르면 다시 바람에 휩쓸린다. */
  W.cancelReveal = null;
  W.reveal = function (n) {
    var p = n && n.cap && W.pirate(n.cap.id); if (!p || n.wantedSeen) return Promise.resolve();
    if (W.cancelReveal) W.cancelReveal();
    n.wantedSeen = true;
    return new Promise(function (resolve) {
      var root = document.createElement('div'), cfg = G.FX.wantedReveal;
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      root.className = 'wanted-wind'; root.tabIndex = -1; root.setAttribute('role', 'dialog');
      root.setAttribute('aria-label', p.name + ' 현상수배서'); root.setAttribute('aria-modal', 'true');
      root.style.setProperty('--wanted-flight', cfg.flyMs + 'ms');
      root.style.setProperty('--wanted-ink', cfg.inkMs + 'ms');
      root.style.setProperty('--wanted-hover', cfg.hoverMs + 'ms');
      root.style.setProperty('--wanted-leave', cfg.leaveMs + 'ms');
      root.innerHTML = '<div class="wanted-gust" aria-hidden="true"><i></i><i></i><i></i></div>' +
        '<div class="wanted-stage"><div class="wanted-flight"><button type="button" class="wanted-paper" aria-label="수배서 닫기" aria-describedby="wanted-paper-caption">' +
        warrantSheet(p, 'wind') + '</button></div></div>';
      var oldFocus = document.activeElement, paper = root.querySelector('.wanted-paper'), flight = root.querySelector('.wanted-flight');
      paper.querySelector('.wp-caption').id = 'wanted-paper-caption';
      var timer, closing = false;
      function close() {
        if (!root.isConnected) return;
        clearTimeout(timer); document.removeEventListener('keydown', key, true); root.remove();
        if (W.cancelReveal === close) W.cancelReveal = null;
        if (oldFocus && oldFocus.isConnected && oldFocus.focus) oldFocus.focus();
        resolve();
      }
      function ready() {
        if (closing || !root.isConnected) return;
        clearTimeout(timer);
        root.classList.add('wanted-ready');
      }
      function dismiss() {
        if (closing) return;
        if (!root.classList.contains('wanted-ready') || reduceMotion.matches) { close(); return; }
        closing = true; paper.disabled = true; root.focus();
        root.classList.add('wanted-leaving');
        timer = setTimeout(close, cfg.leaveMs * 2);
      }
      function key(e) {
        e.stopImmediatePropagation();
        if (e.key === 'Tab') { e.preventDefault(); (closing ? root : paper).focus(); }
        if (e.key === 'Escape' || (e.target === root && (e.key === 'Enter' || e.code === 'Space'))) { e.preventDefault(); dismiss(); }
      }
      paper.onclick = dismiss;
      flight.onanimationend = function (e) {
        if (e.target !== flight) return;
        if (e.animationName === 'wanted-depart') close();
        if (e.animationName === 'wanted-arrive') ready();
      };
      root.onclick = function (e) { if (e.target === root) dismiss(); };
      drawWarrant(root, p, 'wind');
      document.addEventListener('keydown', key, true); document.body.appendChild(root); root.focus();
      W.cancelReveal = close;
      if (reduceMotion.matches) ready();
      else timer = setTimeout(ready, cfg.flyMs * 2);
      G.State.log('수배서를 확인했다 — ' + p.name + ', 현상금 ' + U.num(W.bounty(p)) + '닢.');
    });
  };
  W.claim = async function (c) {
    var w = st(), s = S(), ids = Object.keys(w.due); if (!ids.length) return;
    var sum = 0, names = [];
    ids.forEach(function (id) { sum += w.due[id] || 0; w.paid[id] = s.day; var p = W.pirate(id); names.push(p ? p.name : id); delete w.due[id]; });
    s.player.gold += sum;
    G.CityWork.spend('bounty');
    if (G.Fame) G.Fame.add('so', Math.min(60, 10 * ids.length));
    if (G.Audio) G.Audio.sfx('coin');
    if (G.Game.refreshHud) G.Game.refreshHud();
    G.State.log(c.name + ' 식당에서 현상금 ' + U.num(sum) + '닢을 받았다 (' + names.join(', ') + ').');
    await G.Scenes.city.say(owner(), names.join(', ') + U.jx(names[names.length - 1], '을/를') + ' 무찌르셨다니! 벽보에 붉은 도장을 찍어 두겠습니다.\f현상금 금화 ' + U.num(sum) + '닢입니다. 손님들이 다들 제독을 쳐다보는군요.');
  };
  W.gossip = async function (c) {
    var w = st(), s = S(), C = G.Scenes.city, k = K(), last = w.rest[c.id];
    if (last && R.sameStay(last[0], last[1])) { await C.say(owner(), '오늘 손님들이 한 이야기는 다 들으셨습니다. 다음에 들르시면 또 새 이야기가 있겠지요.'); return; }
    w.rest[c.id] = [s.day, R.stayNo()];
    G.CityWork.spend('bounty');
    var tip = null;
    if (G.MaidTip && U.chance(k.chance)) tip = G.MaidTip.make('named', c, { id: 'restaurant' }, { aff: 40 }, { days: k.days, who: '식당 손님' });
    if (!tip) {
      await C.say(owner(), U.pick(['옆자리 뱃사람들이 크라켄을 봤다느니 인어를 봤다느니 떠드는데… 술이 문제지요. 쓸 만한 이야기는 없었습니다.',
        '오늘은 해적 이야기가 없네요. 다들 날씨와 짐값 이야기뿐입니다.', '해적 두목이 바다 밑 궁전에 산다나요? 허풍이지요. 오늘 들은 건 그게 다입니다.']));
      return;
    }
    var line = G.MaidTip.text(tip);
    G.State.log('식당 손님의 소문: ' + line);
    var talk = G.MaidTip.speech ? G.MaidTip.speech(tip) : line;
    await C.say(owner(), U.pick(['저쪽 탁자의 선원들이 하는 이야기를 들었는데요, ', '방금 들어온 어부가 그러는데요, ', '아까 술 한잔 걸친 뱃사람이 떠들고 갔는데요, ']) + talk + '\f뜬소문일 수도 있지만, 해적이란 놈들은 한곳에 오래 머물지 않으니 가 보시려면 서두르시는 게 좋을 겁니다.');
    UI.toast('수첩 「할 일」에 적었다 — ' + G.CITY_DATA[tip.port].name + ' 앞바다', 'scroll', 4200);
  };

  // ---------------------------------------------------------------- 깃발 그림 (images/items/flag_<해적단>.webp 이 없을 때)
  function flatFlag(b, fw, fh) {
    var c = A.canvas(fw, fh), x = c.getContext('2d'), a = b.art || {};
    if (a.st) { var n = a.st.length; a.st.forEach(function (col, i) { x.fillStyle = col; x.fillRect(0, Math.floor(fh * i / n), fw, Math.ceil(fh / n) + 1); }); }
    else { x.fillStyle = a.bg || '#141414'; x.fillRect(0, 0, fw, fh); }
    if (a.cv) { x.fillStyle = a.cv; x.fillRect(fw * 0.06, fh * 0.2, fw * 0.16, fh * 0.07); x.fillRect(fw * 0.115, fh * 0.08, fw * 0.05, fh * 0.32); }
    if (a.e === 'stgeorge') { x.fillStyle = a.c; x.fillRect(0, fh * 0.42, fw, fh * 0.16); x.fillRect(fw * 0.44, 0, fw * 0.12, fh); }
    var e = A.canvas(fw, fh), y = e.getContext('2d'), cx = fw / 2, cy = fh / 2, Rr = fh * 0.36, col = a.c || '#fff';
    y.fillStyle = col; y.strokeStyle = col; y.lineCap = 'round'; y.lineJoin = 'round';
    emblem(y, a, cx, cy, Rr, col, fw, fh);
    x.drawImage(e, 0, 0);
    return c;
  }
  function circ(y, cx, cy, r) { y.beginPath(); y.arc(cx, cy, r, 0, 7); y.fill(); }
  function hole(y, f) { y.save(); y.globalCompositeOperation = 'destination-out'; f(); y.restore(); }
  function skull(y, cx, cy, r) {
    circ(y, cx, cy - r * 0.15, r * 0.62); y.fillRect(cx - r * 0.34, cy + r * 0.25, r * 0.68, r * 0.38);
    hole(y, function () { circ(y, cx - r * 0.24, cy - r * 0.12, r * 0.15); circ(y, cx + r * 0.24, cy - r * 0.12, r * 0.15); y.beginPath(); y.moveTo(cx, cy + r * 0.05); y.lineTo(cx - r * 0.07, cy + r * 0.18); y.lineTo(cx + r * 0.07, cy + r * 0.18); y.fill();
      for (var i = -1; i <= 1; i++) y.fillRect(cx + i * r * 0.15 - r * 0.02, cy + r * 0.38, r * 0.04, r * 0.25); });
  }
  function bones(y, cx, cy, r) {
    [-1, 1].forEach(function (sd) { y.save(); y.translate(cx, cy); y.rotate(sd * 0.75); y.fillRect(-r * 1.05, -r * 0.08, r * 2.1, r * 0.16); circ(y, -r * 1.05, -r * 0.1, r * 0.11); circ(y, -r * 1.05, r * 0.1, r * 0.11); circ(y, r * 1.05, -r * 0.1, r * 0.11); circ(y, r * 1.05, r * 0.1, r * 0.11); y.restore(); });
  }
  function crescent(y, cx, cy, r) { circ(y, cx, cy, r); hole(y, function () { circ(y, cx + r * 0.35, cy - r * 0.08, r * 0.82); }); }
  function star(y, cx, cy, r, n) { n = n || 5; y.beginPath(); for (var i = 0; i < n * 2; i++) { var rr = i % 2 ? r * 0.45 : r, an = -Math.PI / 2 + i * Math.PI / n; y.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); } y.closePath(); y.fill(); }
  function saber(y, cx, cy, r, ang) { y.save(); y.translate(cx, cy); y.rotate(ang); y.beginPath(); y.moveTo(-r * 0.05, r); y.quadraticCurveTo(r * 0.35, 0, -r * 0.05, -r); y.quadraticCurveTo(r * 0.12, 0, r * 0.08, r); y.fill(); y.fillRect(-r * 0.25, r * 0.78, r * 0.5, r * 0.08); y.restore(); }
  function hourglass(y, cx, cy, r) { y.fillRect(cx - r * 0.45, cy - r * 0.8, r * 0.9, r * 0.1); y.fillRect(cx - r * 0.45, cy + r * 0.7, r * 0.9, r * 0.1);
    y.beginPath(); y.moveTo(cx - r * 0.35, cy - r * 0.7); y.lineTo(cx + r * 0.35, cy - r * 0.7); y.lineTo(cx, cy); y.lineTo(cx + r * 0.35, cy + r * 0.7); y.lineTo(cx - r * 0.35, cy + r * 0.7); y.lineTo(cx, cy); y.closePath(); y.fill(); }
  function heart(y, cx, cy, r) { y.beginPath(); y.moveTo(cx, cy + r * 0.7); y.bezierCurveTo(cx - r * 1.1, cy - r * 0.1, cx - r * 0.5, cy - r * 0.9, cx, cy - r * 0.3); y.bezierCurveTo(cx + r * 0.5, cy - r * 0.9, cx + r * 1.1, cy - r * 0.1, cx, cy + r * 0.7); y.fill(); }
  function lily(y, cx, cy, r) {
    y.beginPath(); y.moveTo(cx, cy - r); y.quadraticCurveTo(cx + r * 0.35, cy - r * 0.3, cx, cy + r * 0.2); y.quadraticCurveTo(cx - r * 0.35, cy - r * 0.3, cx, cy - r); y.fill();
    [-1, 1].forEach(function (sd) { y.beginPath(); y.moveTo(cx, cy + r * 0.1); y.quadraticCurveTo(cx + sd * r * 0.9, cy - r * 0.6, cx + sd * r * 0.6, cy + r * 0.3); y.quadraticCurveTo(cx + sd * r * 0.3, cy, cx, cy + r * 0.25); y.fill(); });
    y.fillRect(cx - r * 0.45, cy + r * 0.25, r * 0.9, r * 0.14); y.fillRect(cx - r * 0.08, cy + r * 0.35, r * 0.16, r * 0.45);
  }
  function text(y, ch, cx, cy, r, col) {
    y.fillStyle = col; y.textAlign = 'center'; y.textBaseline = 'middle';
    if (ch.length > 2) { var sz = r * 2 / ch.length; y.font = 'bold ' + Math.round(sz) + 'px serif'; for (var i = 0; i < ch.length; i++) y.fillText(ch[i], cx, cy - r + sz * (i + 0.5)); return; }
    y.font = 'bold ' + Math.round(r * (ch.length > 1 ? 1.1 : 1.7)) + 'px serif'; y.fillText(ch, cx, cy + r * 0.05);
  }
  function emoSil(y, emo, cx, cy, r, col) {
    var sz = Math.round(r * 2), t = A.canvas(sz * 2, sz * 2), z = t.getContext('2d');
    z.textAlign = 'center'; z.textBaseline = 'middle'; z.font = sz + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    z.fillText(emo, sz, sz * 1.05); z.globalCompositeOperation = 'source-in'; z.fillStyle = col; z.fillRect(0, 0, sz * 2, sz * 2);
    y.drawImage(t, cx - sz, cy - sz);
  }
  function emblem(y, a, cx, cy, r, col, fw, fh) {
    var e = a.e;
    if (a.emo && e !== 'stgeorge') { emoSil(y, a.emo, cx, cy, r, col); return; }
    if (a.ch && e !== 'ringch') { text(y, a.ch, cx, cy, r, col); return; }
    switch (e) {
      case 'skull': bones(y, cx, cy + r * 0.25, r * 0.75); skull(y, cx, cy - r * 0.1, r * 0.8); break;
      case 'skullglass': skull(y, cx - r * 0.55, cy, r * 0.75); hourglass(y, cx + r * 0.75, cy, r * 0.65); break;
      case 'skullheart': skull(y, cx, cy - r * 0.15, r * 0.7); heart(y, cx + r * 1.05, cy + r * 0.2, r * 0.4); y.fillRect(cx - r * 1.3, cy - r * 0.05, r * 0.5, r * 0.08); y.fillRect(cx - r * 0.75, cy - r * 0.15, r * 0.06, r * 0.3); y.fillRect(cx - r * 0.5, cy + r * 0.55, r, r * 0.12); break;
      case 'skullsabers': skull(y, cx, cy - r * 0.3, r * 0.65); saber(y, cx - r * 0.3, cy + r * 0.45, r * 0.6, -0.9); saber(y, cx + r * 0.3, cy + r * 0.45, r * 0.6, 0.9); break;
      case 'skullpalm': skull(y, cx - r * 0.35, cy - r * 0.15, r * 0.65); y.fillRect(cx + r * 0.75, cy - r * 0.2, r * 0.1, r * 0.9); for (var p = 0; p < 5; p++) { y.save(); y.translate(cx + r * 0.8, cy - r * 0.25); y.rotate(-2.6 + p * 0.55); y.beginPath(); y.ellipse(r * 0.35, 0, r * 0.38, r * 0.09, 0, 0, 7); y.fill(); y.restore(); } break;
      case 'skullcrown': skull(y, cx, cy + r * 0.1, r * 0.7); y.beginPath(); y.moveTo(cx - r * 0.5, cy - r * 0.55); y.lineTo(cx - r * 0.5, cy - r * 0.95); y.lineTo(cx - r * 0.25, cy - r * 0.72); y.lineTo(cx, cy - r * 1.02); y.lineTo(cx + r * 0.25, cy - r * 0.72); y.lineTo(cx + r * 0.5, cy - r * 0.95); y.lineTo(cx + r * 0.5, cy - r * 0.55); y.closePath(); y.fillStyle = '#e8c35a'; y.fill(); y.fillStyle = col; break;
      case 'hourglass': hourglass(y, cx, cy, r); break;
      case 'crescent': crescent(y, cx - r * 0.1, cy, r * 0.8); break;
      case 'crescent3': crescent(y, cx - r * 0.65, cy - r * 0.35, r * 0.45); crescent(y, cx + r * 0.45, cy - r * 0.35, r * 0.45); crescent(y, cx - r * 0.1, cy + r * 0.5, r * 0.45); break;
      case 'crescentwave': crescent(y, cx - r * 0.1, cy - r * 0.25, r * 0.6); y.lineWidth = r * 0.12; [0.55, 0.85].forEach(function (dy) { y.beginPath(); for (var i = 0; i <= 20; i++) { var xx = cx - r * 1.1 + i * r * 0.11; y.lineTo(xx, cy + r * dy + Math.sin(i * 0.9) * r * 0.08); } y.stroke(); }); break;
      case 'zulfiqar': y.fillRect(cx - r * 0.07, cy - r * 0.35, r * 0.14, r * 1.2); y.beginPath(); y.moveTo(cx - r * 0.07, cy - r * 0.35); y.lineTo(cx - r * 0.25, cy - r * 0.75); y.lineTo(cx, cy - r * 0.5); y.lineTo(cx + r * 0.25, cy - r * 0.75); y.lineTo(cx + r * 0.07, cy - r * 0.35); y.fill(); y.fillRect(cx - r * 0.35, cy + r * 0.55, r * 0.7, r * 0.1);
        crescent(y, cx - r * 0.85, cy - r * 0.55, r * 0.22); crescent(y, cx + r * 0.75, cy - r * 0.55, r * 0.22); crescent(y, cx - r * 0.85, cy + r * 0.4, r * 0.22); star(y, cx + r * 0.85, cy + r * 0.4, r * 0.25, 6); break;
      case 'sabers': saber(y, cx - r * 0.25, cy + r * 0.15, r * 0.75, -0.7); saber(y, cx + r * 0.25, cy + r * 0.15, r * 0.75, 0.7); y.fillStyle = '#fff'; crescent(y, cx, cy - r * 0.75, r * 0.25); break;
      case 'maltese': for (var q = 0; q < 4; q++) { y.save(); y.translate(cx, cy); y.rotate(q * Math.PI / 2); y.beginPath(); y.moveTo(0, -r * 0.08); y.lineTo(-r * 0.45, -r * 0.85); y.lineTo(0, -r * 0.62); y.lineTo(r * 0.45, -r * 0.85); y.closePath(); y.fill(); y.restore(); } break;
      case 'ordercross': y.fillRect(cx - r * 0.2, cy - r * 0.85, r * 0.4, r * 1.7); y.fillRect(cx - r * 0.85, cy - r * 0.2, r * 1.7, r * 0.4); y.fillStyle = '#fff'; y.fillRect(cx - r * 0.05, cy - r * 0.75, r * 0.1, r * 1.5); y.fillRect(cx - r * 0.75, cy - r * 0.05, r * 1.5, r * 0.1); break;
      case 'stgeorge': if (a.emo) emoSil(y, a.emo, cx, cy, r * 0.55, '#141414'); break;
      case 'burgundy': y.lineWidth = r * 0.2; [-1, 1].forEach(function (sd) { y.beginPath(); y.moveTo(cx - r * 1.1, cy - sd * r * 0.9); y.lineTo(cx + r * 1.1, cy + sd * r * 0.9); y.stroke(); for (var k = -2; k <= 2; k++) circ(y, cx + k * r * 0.42, cy + sd * k * r * 0.35, r * 0.12); }); break;
      case 'huguenot': y.fillRect(cx - r * 0.12, cy - r * 0.9, r * 0.24, r * 1.2); y.fillRect(cx - r * 0.55, cy - r * 0.45, r * 1.1, r * 0.22); y.beginPath(); y.ellipse(cx, cy + r * 0.62, r * 0.32, r * 0.16, 0, 0, 7); y.fill(); y.beginPath(); y.moveTo(cx - r * 0.1, cy + r * 0.6); y.lineTo(cx - r * 0.45, cy + r * 0.35); y.lineTo(cx - r * 0.2, cy + r * 0.6); y.fill(); break;
      case 'lily3': lily(y, cx - r * 0.75, cy - r * 0.35, r * 0.42); lily(y, cx + r * 0.75, cy - r * 0.35, r * 0.42); lily(y, cx, cy + r * 0.45, r * 0.42); break;
      case 'ship': y.beginPath(); y.moveTo(cx - r, cy + r * 0.35); y.lineTo(cx + r, cy + r * 0.35); y.lineTo(cx + r * 0.7, cy + r * 0.7); y.lineTo(cx - r * 0.7, cy + r * 0.7); y.fill(); y.fillRect(cx - r * 0.04, cy - r * 0.9, r * 0.08, r * 1.25); y.beginPath(); y.moveTo(cx + r * 0.08, cy - r * 0.85); y.quadraticCurveTo(cx + r * 0.75, cy - r * 0.3, cx + r * 0.08, cy + r * 0.25); y.fill(); y.fillStyle = '#e8c35a'; lily(y, cx - r * 0.5, cy - r * 0.35, r * 0.3); break;
      case 'axe': y.lineWidth = r * 0.1; y.beginPath(); y.arc(cx, cy, r * 0.9, 0.3, 2.6); y.stroke(); y.fillRect(cx - r * 0.06, cy - r * 0.8, r * 0.12, r * 1.6); y.beginPath(); y.moveTo(cx, cy - r * 0.75); y.quadraticCurveTo(cx + r * 0.7, cy - r * 0.8, cx + r * 0.65, cy - r * 0.15); y.quadraticCurveTo(cx + r * 0.3, cy - r * 0.35, cx, cy - r * 0.3); y.fill(); break;
      case 'key': y.lineWidth = r * 0.16; y.beginPath(); y.arc(cx - r * 0.55, cy, r * 0.35, 0, 7); y.stroke(); y.fillRect(cx - r * 0.2, cy - r * 0.08, r * 1.15, r * 0.16); y.fillRect(cx + r * 0.6, cy, r * 0.12, r * 0.35); y.fillRect(cx + r * 0.82, cy, r * 0.12, r * 0.28); break;
      case 'coral': y.lineWidth = r * 0.14; (function br(x0, y0, an, len, d) { if (d > 4) return; var x1 = x0 + Math.cos(an) * len, y1 = y0 + Math.sin(an) * len; y.beginPath(); y.moveTo(x0, y0); y.lineTo(x1, y1); y.stroke(); circ(y, x1, y1, r * 0.06); br(x1, y1, an - 0.5, len * 0.72, d + 1); br(x1, y1, an + 0.45, len * 0.7, d + 1); })(cx, cy + r * 0.95, -Math.PI / 2, r * 0.6, 0); break;
      case 'flame': for (var f = -1; f <= 1; f++) { var fx = cx + f * r * 0.5, h2 = f ? r * 1.2 : r * 1.7; y.beginPath(); y.moveTo(fx, cy + r * 0.8 - h2); y.quadraticCurveTo(fx + r * 0.5, cy, fx + r * 0.3, cy + r * 0.8); y.lineTo(fx - r * 0.3, cy + r * 0.8); y.quadraticCurveTo(fx - r * 0.5, cy, fx, cy + r * 0.8 - h2); y.fill(); } break;
      case 'lotus': for (var l = -2; l <= 2; l++) { y.save(); y.translate(cx, cy + r * 0.45); y.rotate(l * 0.42); y.beginPath(); y.ellipse(0, -r * 0.55, r * 0.2, r * 0.55, 0, 0, 7); y.fill(); y.restore(); } y.lineWidth = r * 0.1; y.beginPath(); y.moveTo(cx - r * 1.1, cy + r); y.lineTo(cx + r * 1.1, cy + r * 0.6); y.moveTo(cx - r * 1.1, cy + r * 0.6); y.lineTo(cx + r * 1.1, cy + r); y.stroke(); break;
      case 'pillars': for (var c2 = -1; c2 <= 1; c2++) { y.fillRect(cx + c2 * r * 0.6 - r * 0.13, cy - r * 0.6 + Math.abs(c2) * r * 0.25, r * 0.26, r * 1.1); y.fillRect(cx + c2 * r * 0.6 - r * 0.2, cy - r * 0.68 + Math.abs(c2) * r * 0.25, r * 0.4, r * 0.1); } y.lineWidth = r * 0.12; y.beginPath(); for (var i2 = 0; i2 <= 22; i2++) y.lineTo(cx - r * 1.2 + i2 * r * 0.11, cy + r * 0.6 + Math.sin(i2) * r * 0.07); y.stroke(); break;
      case 'tree': y.fillRect(cx - r * 0.1, cy - r * 0.1, r * 0.2, r); y.beginPath(); y.ellipse(cx, cy - r * 0.35, r * 0.95, r * 0.45, 0, Math.PI, 0); y.fill(); for (var t2 = -2; t2 <= 2; t2++) y.fillRect(cx + t2 * r * 0.3 - r * 0.03, cy - r * 0.35, r * 0.06, r * (0.25 + (t2 + 2) % 3 * 0.12)); break;
      case 'island': circ(y, cx, cy, r * 0.85); hole(y, function () { y.fillRect(cx - r, cy - r * 0.07, r * 2, r * 0.14); }); break;
      case 'weed': y.lineWidth = r * 0.1; for (var w2 = -2; w2 <= 2; w2++) { y.beginPath(); for (var j = 0; j <= 16; j++) y.lineTo(cx + w2 * r * 0.35 + Math.sin(j * 0.8 + w2) * r * 0.18, cy + r - j * r * 0.12); y.stroke(); for (var j2 = 2; j2 < 16; j2 += 4) { y.beginPath(); y.ellipse(cx + w2 * r * 0.35 + r * 0.1, cy + r - j2 * r * 0.12, r * 0.12, r * 0.05, 0.6, 0, 7); y.fill(); } } break;
      case 'galley': y.beginPath(); y.moveTo(cx - r * 1.1, cy); y.lineTo(cx + r * 1.1, cy); y.lineTo(cx + r * 0.8, cy + r * 0.3); y.lineTo(cx - r * 0.8, cy + r * 0.3); y.fill(); y.lineWidth = r * 0.06; for (var o = 0; o < 8; o++) { var ox = cx - r * 0.7 + o * r * 0.2; y.beginPath(); y.moveTo(ox, cy + r * 0.2); y.lineTo(ox - r * 0.15, cy + r * 0.75); y.stroke(); } y.fillRect(cx - r * 0.04, cy - r * 0.9, r * 0.08, r * 0.9); y.beginPath(); y.moveTo(cx - r * 0.5, cy - r * 0.8); y.lineTo(cx + r * 0.5, cy - r * 0.8); y.lineTo(cx + r * 0.4, cy - r * 0.15); y.lineTo(cx - r * 0.4, cy - r * 0.15); y.fill(); break;
      case 'tower': y.beginPath(); y.moveTo(cx - r * 0.3, cy + r * 0.9); y.lineTo(cx - r * 0.18, cy - r * 0.55); y.lineTo(cx + r * 0.18, cy - r * 0.55); y.lineTo(cx + r * 0.3, cy + r * 0.9); y.fill(); y.fillRect(cx - r * 0.26, cy - r * 0.8, r * 0.52, r * 0.22); circ(y, cx, cy - r * 0.95, r * 0.12); saber(y, cx - r * 0.75, cy + r * 0.2, r * 0.55, -0.4); saber(y, cx + r * 0.75, cy + r * 0.2, r * 0.55, 0.4); break;
      case 'hook': y.lineWidth = r * 0.16; y.beginPath(); y.moveTo(cx - r * 0.2, cy - r * 0.9); y.lineTo(cx - r * 0.2, cy + r * 0.3); y.arc(cx + r * 0.15, cy + r * 0.3, r * 0.35, Math.PI, 0, true); y.lineTo(cx + r * 0.5, cy); y.stroke(); y.beginPath(); y.ellipse(cx + r * 0.7, cy - r * 0.55, r * 0.35, r * 0.13, 0.3, 0, 7); y.fill(); break;
      case 'sun': circ(y, cx, cy, r * 0.5); y.lineWidth = r * 0.1; for (var s2 = 0; s2 < 12; s2++) { var an = s2 * Math.PI / 6; y.beginPath(); y.moveTo(cx + Math.cos(an) * r * 0.62, cy + Math.sin(an) * r * 0.62); y.lineTo(cx + Math.cos(an) * r * 0.95, cy + Math.sin(an) * r * 0.95); y.stroke(); } hole(y, function () { circ(y, cx - r * 0.17, cy - r * 0.08, r * 0.07); circ(y, cx + r * 0.17, cy - r * 0.08, r * 0.07); y.fillRect(cx - r * 0.18, cy + r * 0.18, r * 0.36, r * 0.06); }); break;
      case 'armsword': y.fillRect(cx - r * 1.0, cy + r * 0.25, r * 0.95, r * 0.28); circ(y, cx - r * 0.05, cy + r * 0.38, r * 0.2); y.save(); y.translate(cx + r * 0.05, cy + r * 0.3); y.rotate(-0.6); y.fillRect(-r * 0.05, -r * 1.2, r * 0.1, r * 1.1); y.fillRect(-r * 0.25, -r * 0.12, r * 0.5, r * 0.08); y.restore(); break;
      case 'motto': y.fillStyle = col; y.textAlign = 'center'; y.textBaseline = 'middle'; y.font = 'bold ' + Math.round(fh * 0.16) + 'px serif'; y.fillText('A DEO', cx, cy - fh * 0.12); y.fillText('A LIBERTATE', cx, cy + fh * 0.12); break;
      case 'kris': [-1, 1].forEach(function (sd) { y.save(); y.translate(cx, cy); y.rotate(sd * 0.7); y.beginPath(); for (var i3 = 0; i3 <= 12; i3++) y.lineTo(Math.sin(i3 * 1.3) * r * 0.08 + r * 0.06, -r * 0.95 + i3 * r * 0.11); for (var i4 = 12; i4 >= 0; i4--) y.lineTo(Math.sin(i4 * 1.3) * r * 0.08 - r * 0.06, -r * 0.95 + i4 * r * 0.11); y.fill(); y.fillRect(-r * 0.12, r * 0.4, r * 0.24, r * 0.45); y.restore(); }); break;
      case 'durian': circ(y, cx, cy, r * 0.6); for (var d2 = 0; d2 < 16; d2++) { var a2 = d2 * Math.PI / 8; y.beginPath(); y.moveTo(cx + Math.cos(a2 - 0.15) * r * 0.55, cy + Math.sin(a2 - 0.15) * r * 0.55); y.lineTo(cx + Math.cos(a2) * r * 0.85, cy + Math.sin(a2) * r * 0.85); y.lineTo(cx + Math.cos(a2 + 0.15) * r * 0.55, cy + Math.sin(a2 + 0.15) * r * 0.55); y.fill(); } break;
      case 'coconut': y.beginPath(); y.ellipse(cx - r * 0.35, cy, r * 0.45, r * 0.65, 0, 0, 7); y.fill(); y.beginPath(); y.ellipse(cx + r * 0.35, cy, r * 0.45, r * 0.65, 0, 0, 7); y.fill(); break;
      case 'peaks': for (var k2 = 0; k2 < 5; k2++) { var px = cx - r * 1.0 + k2 * r * 0.5, ph = k2 === 2 ? r * 1.5 : k2 % 2 ? r * 1.1 : r * 0.8; y.beginPath(); y.moveTo(px - r * 0.35, cy + r * 0.7); y.lineTo(px, cy + r * 0.7 - ph); y.lineTo(px + r * 0.35, cy + r * 0.7); y.fill(); } break;
      case 'fish2': [-1, 1].forEach(function (sd) { y.save(); y.translate(cx, cy + sd * r * 0.4); y.scale(-sd, 1); y.beginPath(); y.ellipse(r * 0.15, 0, r * 0.55, r * 0.22, 0, 0, 7); y.fill(); y.beginPath(); y.moveTo(-r * 0.35, 0); y.lineTo(-r * 0.75, -r * 0.25); y.lineTo(-r * 0.75, r * 0.25); y.fill(); y.restore(); }); break;
      case 'ringch': y.lineWidth = r * 0.16; y.beginPath(); y.arc(cx, cy, r * 0.85, 0, 7); y.stroke(); text(y, a.ch || '上', cx, cy, r * 0.62, col); break;
      case 'twoisles': circ(y, cx - r * 0.5, cy + r * 0.25, r * 0.45); circ(y, cx + r * 0.55, cy + r * 0.3, r * 0.38); hole(y, function () { y.fillRect(0, cy + r * 0.35, fw, fh); }); y.lineWidth = r * 0.1; y.beginPath(); for (var i5 = 0; i5 <= 22; i5++) y.lineTo(cx - r * 1.2 + i5 * r * 0.11, cy + r * 0.65 + Math.sin(i5) * r * 0.07); y.stroke(); break;
      case 'mermaid': circ(y, cx - r * 0.35, cy - r * 0.62, r * 0.2); y.beginPath(); y.moveTo(cx - r * 0.55, cy - r * 0.42); y.quadraticCurveTo(cx - r * 0.35, cy - r * 0.48, cx - r * 0.15, cy - r * 0.42); y.lineTo(cx - r * 0.05, cy);
        y.quadraticCurveTo(cx + r * 0.1, cy + r * 0.45, cx + r * 0.55, cy + r * 0.5); y.quadraticCurveTo(cx + r * 0.2, cy + r * 0.62, cx - r * 0.2, cy + r * 0.35); y.quadraticCurveTo(cx - r * 0.55, cy + r * 0.1, cx - r * 0.55, cy - r * 0.42); y.fill();
        y.beginPath(); y.moveTo(cx + r * 0.5, cy + r * 0.5); y.lineTo(cx + r * 0.95, cy + r * 0.2); y.lineTo(cx + r * 0.8, cy + r * 0.55); y.lineTo(cx + r * 1.0, cy + r * 0.85); y.closePath(); y.fill();
        y.lineWidth = r * 0.07; y.beginPath(); y.moveTo(cx - r * 0.5, cy - r * 0.75); y.quadraticCurveTo(cx - r * 0.9, cy - r * 0.4, cx - r * 0.75, cy - r * 0.05); y.stroke(); break;
      case 'naga': y.lineWidth = r * 0.2; y.beginPath(); y.moveTo(cx - r * 0.9, cy + r * 0.8); y.bezierCurveTo(cx - r * 0.1, cy + r * 1.0, cx + r * 0.6, cy + r * 0.5, cx, cy + r * 0.1); y.bezierCurveTo(cx - r * 0.4, cy - r * 0.2, cx - r * 0.1, cy - r * 0.4, cx, cy - r * 0.35); y.stroke();
        for (var h3 = -3; h3 <= 3; h3++) { var ha = -Math.PI / 2 + h3 * 0.36, hx = cx + Math.cos(ha) * r * 0.75, hy = cy - r * 0.3 + Math.sin(ha) * r * 0.55; y.lineWidth = r * 0.09; y.beginPath(); y.moveTo(cx, cy - r * 0.3); y.lineTo(hx, hy); y.stroke(); y.beginPath(); y.ellipse(hx, hy, r * 0.13, r * 0.09, ha, 0, 7); y.fill(); } break;
      case 'pennant': break;
      default: skull(y, cx, cy, r * 0.8);
    }
  }
  /** 해적 깃발 그림 — 깃대에 매달려 나부끼는 깃발 (그림이 없을 때) */
  W.flagArt = function (bandId, w, h, opts) {
    w = w || 256; h = h || w; opts = opts || {};
    var b = (G.PIRATE_BANDS || {})[bandId] || { art: {} }, c = A.canvas(w, h), x = c.getContext('2d'), m = Math.min(w, h);
    if (!opts.transparent) {
      var g = x.createRadialGradient(w / 2, h * 0.42, m * 0.05, w / 2, h / 2, m * 0.75); g.addColorStop(0, '#3a2a1a'); g.addColorStop(1, '#100804'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    }
    var px = w * 0.16, fy = h * 0.16, fw = Math.round(w * 0.72), fh = Math.round(h * 0.5);
    var flat = flatFlag(b, fw, fh), pen = b.art && b.art.e === 'pennant';
    // 나부끼는 깃발: 세로 띠마다 조금씩 내려 그린다
    var strips = Math.max(8, Math.round(fw / 3));
    x.save();
    if (pen) { x.beginPath(); x.moveTo(px, fy); x.lineTo(px + fw, fy + fh * 0.5); x.lineTo(px, fy + fh); x.closePath(); x.clip(); }
    for (var i = 0; i < strips; i++) {
      var sx = Math.floor(fw * i / strips), sw = Math.ceil(fw / strips) + 1, t = i / strips, dy = Math.sin(t * Math.PI * 2.2) * fh * 0.06 * t;
      x.drawImage(flat, sx, 0, sw, fh, px + sx, fy + dy, sw, fh);
      x.fillStyle = 'rgba(0,0,0,' + (0.18 * Math.max(0, Math.cos(t * Math.PI * 2.2))) + ')'; x.fillRect(px + sx, fy + dy, sw, fh);
    }
    x.restore();
    // 깃대
    x.fillStyle = '#5a3a1e'; x.fillRect(px - m * 0.03, h * 0.1, m * 0.035, h * 0.82);
    x.fillStyle = '#d9a93e'; x.beginPath(); x.arc(px - m * 0.013, h * 0.1, m * 0.035, 0, 7); x.fill();
    return c;
  };
  // 소지품·진열 그림: kind 'flag'는 깃발 그림 (js/art/pictures.js relicArt를 감싼다)
  if (A && A.relicArt && !A._flagArt) {
    A._flagArt = true;
    var ora = A.relicArt;
    A.relicArt = function (r, w, h, opts) {
      if (!r || r.kind !== 'flag') return ora.apply(this, arguments);
      var band = r.band || String(r.id).replace(/^flag_/, '');
      w = w || 256; h = h || w;
      function fallback() { return W.flagArt(band, w, h, opts); }
      return G.Img.make(['items/flag_' + band], w, h, fallback, { fit: 'contain' });
    };
  }

  // ---------------------------------------------------------------- 잇기
  function hook() {
    if (W.hooked) return;
    var C = G.Scenes && G.Scenes.city, T = C && C.B && C.B.restaurant;
    if (!T || !G.Captains || !G.Lair) return;
    W.hooked = true;
    var om = T.menu;
    T.menu = function (c) {
      var rows = om.apply(this, arguments) || [], zone = zoneOf(c), n = W.posters(zone).length, due = W.due(), w = st(), last = w && w.rest[c.id];
      rows.push({ label: '현상수배 벽보를 본다', work: 'bounty', manual: true, icon: 'skull', sub: n ? zoneName(zone) + '의 이름난 해적 ' + n + '명' : '붙은 벽보가 없다', onClick: function () { return W.board(c); } });
      if (due) rows.push({ label: '현상금을 받는다', work: 'bounty', manual: true, icon: 'coin', sub: '금화 ' + U.num(due) + '닢', onClick: function () { return W.claim(c); } });
      rows.push({ label: '손님들의 해적 이야기를 듣는다', work: 'bounty', manual: true, icon: 'people', sub: last && R.sameStay(last[0], last[1]) ? '이번에는 이미 들었다' : '이름난 해적의 행방을 들을지도', onClick: function () { return W.gossip(c); } });
      return rows;
    };
    var SF = G.SeaFolk, osd = SF && SF.decorate;
    if (osd) SF.decorate = function (n) { var r = osd.apply(this, arguments); try { if (n && n.cap && n.kind === 'pirate') W.empower(n); } catch (e) { console.error(e); } return r; };
    var oca = G.Captains.afterBattle;
    G.Captains.afterBattle = function (n, res, ships, lines) {
      var r = oca.apply(this, arguments);
      try { if (res === 'win' && n && !n.lairChief) W.afterWin(n, lines); } catch (e) { console.error(e); }
      return r;
    };
    var ola = G.Lair.afterBattle;
    G.Lair.afterBattle = function (npc, res, ships, lines) {
      var z = npc && npc.lairChief, before = z ? G.Lair.held(z) : true;
      var r = ola.apply(this, arguments);
      try { if (z && !before && G.Lair.held(z)) { var d = G.Lair.data(z); if (d && d.band) giveFlag(d.band, lines, U.esc(d.place) + ' 소굴의 깃대에서 내렸다.'); } } catch (e) { console.error(e); }
      return r;
    };
    var olh = G.Lair.html;
    if (olh) G.Lair.html = function () { var h = olh.apply(this, arguments) || ''; return h + (h ? '<p class="muted" style="margin:6px 0 0">모은 해적 깃발 ' + W.flagCount() + '/' + W.flagTotal() + ' — 식당의 현상수배 벽보 · 여급과 식당 손님의 해적 소문</p>' : ''); };
  }
  W.hook = hook;
  hook();
  if (!W.hooked) document.addEventListener('DOMContentLoaded', hook);
})(window.G = window.G || {});
