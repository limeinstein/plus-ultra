/* 육상전 편성·자동 전투·정산. 화면과 시험이 같은 차례를 진행하며, 연출은 명중할 때까지 기다리는 일만 맡는다. */
(function (G) {
  'use strict';
  var U = G.U, R = G.R, K = G.BALANCE.landwar, SK = G.LANDWAR_SK, LD = G.LANDWAR;
  var B = G.LandBoard = {};
  var TYPES = {
    inf: { name: '보병', cls: 'pike', sk: 'sword' },
    cav: { name: '기병', up: '중장기병', cls: 'cav', sk: 'sword' },
    gun: { name: '총병', up: '머스킷총병', cls: 'missile', sk: 'shoot' },
    art: { name: '포병', up: '캐논포병', cls: 'art', sk: 'gun' },
    drg: { name: '용기병', up: '정예 용기병', cls: 'missile', sk: 'shoot', ride: true },   // 말을 타고 움직이고 내려서 쏜다 (2026-12-10)
    adm: { name: '제독대', up: '무적 제독대', cls: 'blade' }
  };
  Object.keys(TYPES).forEach(function (key) { TYPES[key].pow = K.attack[key]; });
  G.LANDWAR_TYPES = TYPES;
  // 사람 부대의 편성은 지역과 연대에 따라 G.LandForces가 맡는다.
  var FOES = {
    native: { col: ['#8a4a2a', '#c89060'] },
    bandit: { col: ['#5a1e1a', '#3a3030'] },
    beast: { col: ['#5a4a3a', '#7a6a58'] },
    garrison: { col: ['#6a6a78', '#8a2a24'] }
  };
  function S() { return G.Game.state; }
  /** 육상전은 선실 자리와 무관하게 제독과 모든 동료 가운데 가장 높은 솜씨를 쓴다. */
  function sk(id) { return R.skillRead ? R.skillRead(id) : R.skill(id); }
  function mountInfo() {
    var l = S().loc || {}, mt = l.mount || { id: 'walk', n: 0 }, id = mt.id, n = mt.n || 0;
    var ride = id === 'horse' || id === 'camel' ? n : id === 'elephant' ? n * K.elephantSeats : 0;
    var pack = ['wagon', 'donkey', 'llama', 'yak', 'porter', 'camel', 'elephant'].indexOf(id) >= 0 && n > 0;
    return { id: id, ride: ride, pack: pack, name: id === 'elephant' ? '코끼리' : id === 'camel' ? '낙타' : '말' };
  }
  function upgraded(type) {
    if (type === 'adm') return sk('sword') >= K.upgrade && sk('shoot') >= K.upgrade && sk('gun') >= K.upgrade;
    var t = TYPES[type]; return !!(t.up && t.sk && sk(t.sk) >= K.upgrade);
  }
  function unitName(u) {
    if (u.side === 'en') return u.name;
    if (u.ally) return u.name || '사냥꾼';
    var t = TYPES[u.type]; return u.type === 'cav' && u.ride === '코끼리' ? (u.up ? '중장 코끼리대' : '코끼리대') : u.type === 'cav' && u.ride === '낙타' ? (u.up ? '중장 낙타 기병' : '낙타 기병') : (u.up && t.up ? t.up : t.name);
  }
  function clsOf(u) { return u.side === 'me' ? TYPES[u.type].cls : u.cls; }

  function allowed(units, u, type, guns) {
    if (u.type === 'adm') return type === 'adm';
    if (type === 'adm') return false;
    if (type === 'cav' || type === 'drg') {   // 기병·용기병은 탈것 수를 나눠 쓴다 — 용기병은 말·낙타만 (코끼리에서 내려 쏘지는 않는다)
      var mi = mountInfo(), used = 0; if (type === 'drg' && mi.id === 'elephant') return false;
      units.forEach(function (o) { if (o !== u && (o.type === 'cav' || o.type === 'drg')) used += o.n; }); return mi.ride - used >= u.n;
    }
    if (type === 'art') return guns;
    return true;
  }
  function formFoe(e, regKey) {
    // 새끼를 지키는 거대한 짐승 (js/systems/creatures.js G.Guardian): 혼자 나서는 우두머리 하나 — 힘(pow)이 크고 머릿수(n)가 체력이다
    if (e.giant) return [{ side: 'en', name: e.giant.name || e.leader || e.name, cls: 'beast', pow: e.giant.pow || 6, look: 'beast', n: Math.max(1, e.n), n0: Math.max(1, e.n), leader: true, giant: e.giant }];
    if (e.kind !== 'beast') return G.LandForces.form(e, regKey || 'weurope', (S().date || {}).y);
    var n = Math.max(1, e.n), lead = Math.max(1, Math.round(n * K.leaderShare)), rest = n - lead;
    var k = Math.min(rest, U.clamp(Math.round(rest / K.enemyGroup), 2, K.units)), out = [];
    for (var i = 0; i < k; i++) {
      var m = Math.floor(rest / k) + (i < rest % k ? 1 : 0);
      out.push({ side: 'en', name: '짐승 떼', cls: 'beast', pow: K.localArmy.power.beast, look: 'beast', n: m, n0: m });
    }
    var look = e.leaderLook || 'beast';   // 타잔처럼 짐승 떼를 사람이 이끄는 사건
    out.push({ side: 'en', name: e.leader || '우두머리 짐승', cls: look === 'beast' ? 'beast' : 'blade',
      pow: K.localArmy.power.beastLeader, look: look, n: lead, n0: lead, leader: true });
    return out;
  }

  B.types = TYPES;
  B.foes = FOES;
  B.name = unitName;
  B.cls = clsOf;
  B.skillLevel = sk;
  B.upgraded = upgraded;
  B.mount = mountInfo;
  B.groups = {
    inf: ['보병', '같은 열 피해 분담', '방어 상승', '다음 열 관통'],
    gun: ['총병', '적 전열 일제 사격', '일제 사격 2회', '다음 열 관통'],
    cav: ['기병', '가로 한 줄 돌진', '돌진 2회', '돌진 3회'],
    art: ['포병', '적 전체 포격', '전체 포격 2회', '화상 추가']
  };
  function alive(list) { return list.filter(function (u) { return u.n > 0; }); }
  function sum(list) { return U.sum(list, function (u) { return u.n; }); }
  function group(u) {
    if (u.leader) return 'adm';
    if (u.type) return u.type === 'drg' ? 'gun' : u.type;
    if (u.cls === 'art') return 'art';
    if (u.cls === 'missile' || u.cls === 'horsearcher') return 'gun';
    return u.cls === 'cav' || u.cls === 'elephant' ? 'cav' : 'inf';
  }
  function ranged(u) { return group(u) === 'gun' || group(u) === 'art'; }
  function order(a, b) { return a.line - b.line || a.lane - b.lane; }
  function slot(u) { return u.line * K.ranks + u.lane; }
  function locate(u, pos) { u.line = Math.floor(pos / K.ranks); u.lane = pos % K.ranks; }
  function nearest(u, list) {
    return list.slice().sort(function (a, b) { return Math.abs(u.lane - a.lane) - Math.abs(u.lane - b.lane) || order(a, b); })[0];
  }
  function head(list) { return list[list.length - 1]; }
  B.group = group;
  B.slot = slot;
  B.sum = sum;
  B.create = function (opt, field) {
    var s = S(), e = opt.enemy, mi = mountInfo(), party = Math.max(1, Math.floor(opt.party));
    var foes = formFoe(e, field.forceKey || field.region), mine = [], adm = Math.max(1, Math.min(K.admMax, Math.round(party * K.admShare)));
    var pool = (s.mates || []).filter(function (m) { return G.MATE[m.id] && !R.mateHurt(m) && !(R.mateHidden && R.mateHidden(m)); });
    var saved = s.landFormation || {}, roster = new Map(pool.map(function (m) { return [m.id, m]; }));
    var first = pool.find(function (m) { return m.role === 'first'; });
    var b = { mine: mine, foes: foes, pool: pool, party: party, enemyN: sum(foes), turn: 0, captured: 0, loot: 0,
      hold: Math.max(0, opt.hold || 0), used: {}, silence: 0, field: field };
    var staff = G.Cabins ? G.Cabins.fx('staff', 'staff') : 0;
    var staffDmg = G.Cabins ? G.Cabins.fx('staff', 'staffDmg') : 0;
    var skills = { sword: sk('sword'), shoot: sk('shoot'), gun: sk('gun') };
    if (G.Hell && !opt.practice) G.Hell.landFoes(foes);
    foes.forEach(function (u) { u.region = field.region; u.army = e.kind; });
    var foeRows = foes.slice(0, -1).sort(function (a, b) { return Number(ranged(a)) - Number(ranged(b)); });
    foeRows.forEach(function (u, i) { locate(u, i); });
    locate(head(foes), K.units + 1);
    var leader = head(foes), bossSkill = !e.giant && SK.FOE[e.kind];
    if (bossSkill) leader.skill = Object.assign({}, bossSkill, { cost: bossSkill.cost * K.gauge.foeCost });
    if (leader.skill && leader.skill.kind === 'volley') {
      var bows = foes.some(function (u) { return u.weapon === 'bow'; });
      leader.skill.name = bows ? '집중 사격' : '일제 사격';
      leader.skill.desc = '원거리 부대가 한 부대를 집중 공격한다.';
    }
    var shaman = leader.deputy && leader.deputy.skill && leader.deputy;
    b.maxUnits = Math.min(K.units, Math.floor((party - adm) / K.minTroops));
    if (!b.maxUnits) adm = party;
    // 편성표에는 다음에도 쓸 선택을 남긴다. 인원·장비·동료 부족으로 이번에만 바뀐 값은 덮어쓰지 않는다.
    var rows, aide, preferred;
    function assign(u, id) {
      u.wantedCmdr = id || null;
      u.cmdr = roster.has(id) ? id : null;
      u.skill = u.leader ? (u.captain ? SK.of(u.captain) : null) : u.cmdr ? SK.of(u.cmdr) : null;
      u.g = u.skill && u.skill.eastWind ? Math.max(0,u.skill.cost-K.gauge.turn) : 0;
    }
    b.assign = function (u, id) {
      if (b.turn || !mine.includes(u) || (id && !roster.has(id))) return;
      var prev = id && mine.find(function (v) { return v.cmdr === id; });
      if (prev) assign(prev, u.cmdr);
      assign(u, id);
    };
    b.allowed = function (u, type) { return !!TYPES[type] && allowed(mine, u, type, opt.guns); };
    b.change = function (u, type) {
      if (b.turn || !b.allowed(u, type)) return false;
      u.wantedType = u.type = type; u.up = upgraded(type); u.ride = type === 'cav' || type === 'drg' ? mi.name : null;
      return true;
    };
    b.move = function (u, pos) {
      if (b.turn || !mine.includes(u) || u.leader || !Number.isInteger(pos) || pos < 0 || pos >= K.units) return;
      var v = mine.find(function (x) { return slot(x) === pos; });
      if (v) locate(v, slot(u));
      else {
        var reserve = rows.slice(mine.length - 1).find(function (x) { return x.pos === pos; });
        if (reserve) reserve.pos = slot(u);
      }
      locate(u, pos);
    };
    b.admiral = function () {
      var aide = roster.get(head(mine).cmdr), stats = aide ? R.mateStats(aide).st : [];
      return ['str', 'int', 'mar', 'cha'].map(function (key, i) {
        return Math.max(R.stat(key) || 0, stats[i] || 0) * K.admDouble;
      });
    };
    // 체력은 한 명이 버티는 피해량에, 무력은 공격·속도·체력·방어에 함께 반영한다.
    var C = K.combat, D = K.command;
    b.profile = function (u) {
      var m = roster.get(u.cmdr), st = m && R.mateStats(m).st;
      if (u.side === 'me' && u.leader) st = b.admiral().map(function (x) { return x / K.admDouble; });
      var stats = st || [C.base,C.base,C.base,C.base], mar = stats[2]-C.base;
      var tempo = 1 + (stats[1]-C.base+mar)*C.tempo;
      var speed = tempo * (group(u)==='cav' ? C.horse : u.type==='drg' || u.cls==='horsearcher' ? C.dragoon : 1);
      return { tempo:tempo, speed:speed, hit:Math.min(C.maxHit,C.hit+stats[1]*C.intellect),
        crit:Math.min(C.maxCritical,C.critical+stats[3]*C.charm),
        attack:(1+mar*C.force)*(1+(speed-1)*C.momentum),
        hp:1+mar*C.vitality, defense:1+(stats[0]-C.base+mar)*C.defense };
    };
    function statsOf(u) { return u.combat || b.profile(u); }
    function post(u) { return u.side==='me' && u.leader; }
    b.commanding = function () {
      var adm = head(mine);
      return !!(adm.n && !adm.stun && !adm.sortie);
    };
    b.inspired = function (u) { return !!u.critUntil && u.critUntil >= b.turn; };
    function distance(a,d) {
      if (a.troop && d.troop) return Math.hypot(a.x-d.x,a.y-d.y);
      var dx=a.side===d.side ? a.line-d.line : a.line+d.line+1;
      return Math.hypot(dx,a.lane-d.lane)*K.eastWind.slotDistance;
    }
    // 가장 가까운 위협 쪽으로 최대 두 부대가 돌아선다. 포병은 후방에서 지원한다.
    b.watch = function () {
      var adm=head(mine);
      function closest(list) {
        return list.sort(function (a,d) { return distance(a,adm)-distance(d,adm); });
      }
      var danger=closest(foes.filter(function (u) { return u.n && !u.stun && distance(u,adm)<D.threat; }))[0];
      var guards=closest(mine.filter(function (u) {
        return u.n && !u.leader && !u.stun && !u.hiddenUntil && group(u)!=='art';
      }));
      return { target:danger, guards:guards.slice(0,D.guards), near:guards.filter(function (g) { return distance(g,adm)<=D.reach; }) };
    };
    function cmdStat(type, id) {
      var m = roster.get(id);
      if (!m) return { atk: 1, def: 1 };
      var st = R.mateStats(m).st, c = K.cmdSt, gun = type === 'gun' || type === 'art';
      var main = gun ? st[1] : st[2], sub = gun ? st[2] : type === 'drg' ? st[1] : st[0];
      return { atk: U.clamp(1 + (main - 50) * c.main + (sub - 50) * c.sub, c.atk[0], c.atk[1]),
        def: U.clamp(1 - (st[0] - 50) * c.def - (st[3] - 50) * c.cha, c.dk[0], c.dk[1]) };
    }
    // 자동 편성과 실제 공격에 똑같은 병종·지형 조건을 쓴다.
    function personalPower(u,p) {
      if (!p) return 1;
      if ((p.kind === 'melee' && !ranged(u)) || (p.kind === 'shot' && group(u) === 'gun') ||
          (p.kind === 'art' && u.type === 'art') || (p.kind === 'charge' && u.type === 'cav'))
        return p.vs && p.vs[e.kind] || p.k;
      if (p.kind === 'scheme' && (!p.terr || p.terr === field.terr)) return 1 + p.k;
      return 1;
    }
    b.attackTrait = function (u) {
      var p=passive(u);
      return personalPower(u,p)>1 ? p.name : '';
    };
    b.autoCmdr = function (fill) {
      if (b.turn) return;
      var taken = new Set(), pairs = [], cache = new Map();
      mine.forEach(function (u, i) {
        if (!fill && !u.leader) assign(u, null);
        if (u.cmdr) taken.add(u.cmdr);
        if (u.leader || u.cmdr || (fill && (u.wantedCmdr || (rows[i] && rows[i].type)))) return;
        pool.forEach(function (m) {
          var key = u.type + '/' + m.id;
          if (!cache.has(key)) {
            var cs = cmdStat(u.type, m.id), trait=LD.MATE_SKILL[m.id];
            var fit = personalPower(u,trait);
            if (trait && trait.kind==='guard') fit/=trait.k;
            cache.set(key, fit * cs.atk * (1 + R.mateSkill(m, TYPES[u.type].sk) * K.cmdr.sk) / cs.def);
          }
          pairs.push({ score: cache.get(key), u: u, id: m.id });
        });
      });
      pairs.sort(function (a, b) { return b.score - a.score; }).forEach(function (p) {
        if (!p.u.cmdr && !taken.has(p.id)) { assign(p.u, p.id); taken.add(p.id); }
      });
    };
    function copyRows(list, count) {
      return list.slice(0, count).map(function (row) { return Object.assign({}, row); });
    }
    function remember() {
      aide = head(mine).wantedCmdr;
      mine.slice(0, -1).forEach(function (u, i) {
        rows[i] = { type: u.wantedType, pos: slot(u), cmdr: u.wantedCmdr };
      });
    }
    b.save = function () {
      remember();
      s.landFormation = { aide: aide, units: copyRows(rows, preferred || K.units), autoSize: !preferred };
      s.landCmdr = s.landFormation.units.map(function (u) { return u.cmdr; });
    };
    function deploy() {
      var slots = new Set(), used = new Set();
      var k = Math.min(preferred || b.maxUnits, b.maxUnits), rest = party - adm;
      var ch = { side: 'me', type: 'adm', n: adm, n0: adm, up: upgraded('adm'), leader: true };
      if(G.LandCaptains)ch.captain=G.LandCaptains.player(s);
      locate(ch, K.units + 1);
      assign(ch, aide);
      used.add(aide);
      mine.length = 0;
      for (var i = 0; i < k; i++) {
        var n = Math.floor(rest / k) + (i < rest % k ? 1 : 0), row = rows[i] || {};
        var u = { side: 'me', n: n, n0: n, type: 'inf' }, pos = row.pos;
        if (!Number.isInteger(pos) || pos < 0 || pos >= K.units || slots.has(pos)) {
          pos = 0; while (slots.has(pos)) pos++;
        }
        slots.add(pos); locate(u, pos); mine.push(u);
        var ty = i < K.ranks ? 'inf' : i < K.ranks * 2 && b.allowed(u, 'cav') ? 'cav' : 'gun';
        if (opt.guns && i === k - 1 && k > 1) ty = 'art';
        if (!b.change(u, row.type || ty)) {
          // 임시 병종이 다른 부대 몫의 탈것이나 포를 가져가지 않게 한다.
          b.change(u, i < K.ranks ? 'inf' : 'gun');
          if (TYPES[row.type] && row.type !== 'adm') u.wantedType = row.type;
        }
        var id = row.cmdr;
        if (used.has(id) || !G.MATE[id]) id = null;
        assign(u, id);
        used.add(id);
      }
      mine.push(ch);
      if (rows.length < k || rows.slice(0, k).some(function (row) { return !row.type; })) b.autoCmdr(true);
    };
    b.regroup = function (count) {
      if (b.turn || !b.maxUnits) return;
      remember();
      preferred = U.clamp(count, 1, b.maxUnits);
      deploy();
    };
    b.hasFormation = !!(saved.units || (s.landCmdr || []).length);
    b.restore = function () {
      if (b.turn) return;
      // 부대장 목록만 있는 옛 일지도 이번에 출전하지 못한 자리까지 옮겨 둔다.
      rows = copyRows(saved.units || (s.landCmdr || []).map(function (id) { return { cmdr: id }; }), K.units);
      aide = saved.aide === undefined ? (first && first.id || null) : saved.aide;
      preferred = saved.units && !saved.autoSize ? rows.length : 0;
      deploy();
    };
    b.restore();
    b.counts = function () {
      var out = { inf: 0, gun: 0, cav: 0, art: 0 };
      alive(mine).forEach(function (u) { if (!u.leader) out[group(u)]++; });
      return out;
    };
    b.level = function (u) {
      if (u.side !== 'me' || u.leader) return 0;
      var count = b.counts()[group(u)];
      return K.thresholds.filter(function (n) { return count >= n; }).length;
    };
    b.repeat = function (u) {
      var g = group(u), lv = b.level(u);
      return g === 'cav' ? 1 + lv : lv && (g === 'gun' || g === 'art') ? 2 : 1;
    };
    function friends(u) { return u.side === 'me' ? mine : foes; }
    function enemies(u) { return u.side === 'me' ? foes : mine; }
    // 전열이 빈 곳에서는 살아 있는 첫 열을 기준으로 삼는다. 세로가 열, 가로가 돌진 경로다.
    b.targets = function (u) {
      var all = alive(enemies(u)).sort(order), troops = all.filter(function (x) { return !x.leader; });
      var g = group(u), lv = b.level(u);
      if (g === 'art') return all;
      if (u.side==='me' && !u.leader) {
        var watch=b.watch();
        if (watch.target && watch.guards.includes(u)) return [watch.target];
      }
      if (!troops.length) return all;
      var front = troops[0].line, line = troops.filter(function (v) { return v.line === front; });
      var next = troops.filter(function (v) { return v.line === front + 1; });
      if (g === 'gun') return lv >= 2 ? line.concat(next) : line;
      if (g === 'cav') {
        var lane = nearest(u, troops).lane;
        return troops.filter(function (v) { return v.lane === lane; });
      }
      var selected = u.side === 'me' ? b.focus : all.find(function (x) { return x.taunt; });
      // 한 길의 선봉이 무너지면 그 길로 관통한다. 편성 칸은 보너스와 다음 전투를 위해 보존한다.
      var ahead = troops.find(function (v) { return v.lane === u.lane; });
      var t = selected && selected.n > 0 ? selected : ahead || nearest(u, line);
      var behind = lv >= 2 && troops.find(function (v) { return v.lane === t.lane && v.line === t.line + 1; });
      return behind ? [t, behind] : [t];
    };

    function passive(u) { return u.cmdr && !u.leader && LD.MATE_SKILL[u.cmdr]; }
    function formationFactor(kind) {
      return alive(mine).reduce(function (k, u) {
        var p = passive(u);
        return p && p.kind === kind && (!p.region || p.region.includes(field.region)) ? k * p.k : k;
      }, 1);
    }
    function cover(id, test) {
      return G.LandKit ? G.LandKit.cover(id, sum(alive(mine).filter(test))) : 0;
    }
    // 전열이나 이웃이 무너지면 함께 사라지는 대형 효과. 방어 명령을 기다리는 전술은 쓰지 않는다.
    var form = K.formation, wood = ['forest','jungle','mountain'].includes(field.terr);
    function adjacentInf(u, front) {
      return mine.some(function (v) { return v.n && v.type === 'inf' && v !== u &&
        (v.line === u.line && Math.abs(v.lane-u.lane) === 1 || front && v.line === u.line-1 && v.lane === u.lane); });
    }
    function small(u) {
      return u.type === 'inf' && u.n <= form.smallN && mine.some(function (v) {
        return v !== u && v.type === 'inf' && v.n && v.n <= form.smallN;
      });
    }
    function power(u) {
      if (u.side === 'en') {
        var bonus = b.rite && ((b.rite.kind === 'arrows' && u.weapon === 'bow') || (b.rite.kind === 'spears' && u.cls === 'pike'));
        return u.pow * (bonus ? b.rite.k : 1) * (b.enemyRally || 1) * (b.curse || 1) * (u.weak ? K.weak : 1);
      }
      var type = u.type, skill = TYPES[type].sk || 'sword', p = passive(u), m = roster.get(u.cmdr);
      var k = K.attack[type] * (1 - Math.min(K.fatigueMax, s.fleet.fatigue / K.fatigue));
      k *= (1 + skills[skill] * (ranged(u) ? K.ranged : K.melee)) * formationFactor('all') * (b.rally || 1);
      if (b.turn === 1 && alive(foes).some(function (v) { return ability(v) === 'haka'; })) k *= K.fear;
      if (Object.values(b.counts()).filter(Boolean).length >= K.thresholds[0]) k *= form.mix;
      if (small(u)) k *= form.smallAtk;
      if (wood && group(u) === 'gun') k *= form.forestGun;
      if (type === 'drg') k *= form.drg;
      if (type === 'adm') k *= 1 + staff;
      if (type === 'adm') k *= b.admiral()[2] / K.statScale * (1 + R.atk() / K.attackDiv);
      else if (m) k *= cmdStat(type, m.id).atk * (1 + R.mateSkill(m, skill) * K.cmdr.sk);
      if (u.up) k *= u.leader ? K.admElite : K.elite;
      if (type === 'cav' || type === 'drg') k *= 1 + G.Mounts.combat(s.loc.mount, party) * (type === 'cav' ? K.mounted : K.dragoon);
      if (group(u) === 'gun') k *= 1 + K.kitK.musket * cover('musket', function (x) { return group(x) === 'gun'; });
      if (type === 'adm') k *= 1 + R.inventionBonus('leo_tank', 'power');
      if (type === 'gun') k *= 1 + R.inventionBonus('leo_organ', 'power');
      if (type === 'art' && R.hasItem('hwacha')) k *= ((G.BALANCE.navalGear || {}).land || {}).hwacha || 1;
      return k * personalPower(u,p);
    }
    function damage(a, d, factor) {
      var k = (LD.VS[clsOf(a)] || {})[clsOf(d)] || 1, f = field.feat, h = field.hillSide;
      if (ranged(a)) {
        if (f[d.lane] === 'woods') k *= K.woods;
        if (f[a.lane] === 'hill' && h[a.lane] === a.side) k *= K.hill[0];
        if (field.weather === 'rain') k *= a.look === 'bow' ? K.rain.bow : K.rain.gun;
      } else {
        if (f[d.lane] === 'hill' && h[d.lane] === d.side) k *= K.hill[1];
        if (f[a.lane] === 'stream' || f[d.lane] === 'stream') k *= K.stream;
        if (group(a) === 'inf') k *= 1 - K.rearMelee * (a.line - alive(friends(a)).sort(order)[0].line);
      }
      if (field.weather === 'heat') k *= Math.max(K.heatMin, 1 - K.heat * (b.turn - 1));
      if (a.type === 'inf' && group(d) === 'cav') k *= 1 + K.kitK.pike * cover('pike', function (x) { return x.type === 'inf'; });
      if (a.type === 'cav' && b.counts().cav >= 2 && d.line > 0 && !d.leader) k *= form.flank;
      if (ability(a) === 'volley' && b.turn%2 === 0) k *= form.salvo;
      if (ability(d) === 'skirmish' && !ranged(a)) k *= form.evade;
      if (d.leader) {
        k *= K.commandDef;
        if (alive(friends(d)).length > 1) k *= K.escort;
      }
      if (d.side === 'me') {
        var p = passive(d);
        if (small(d)) k *= form.smallDef;
        if (d.type === 'inf' && group(a) === 'cav' && adjacentInf(d,false)) k *= form.pike;
        if (group(d) === 'gun' && !ranged(a) && adjacentInf(d,true)) k *= form.tercio;
        if (wood && group(d) === 'gun' && ranged(a)) k *= form.forestGuard;
        k *= formationFactor('guardall') * (b.shield || 1) * (d.taunt || 1);
        if (p && p.kind === 'guard') k *= p.k;
        if (p && p.kind === 'charge' && d.type === 'cav') k *= p.risk;
        if (d.leader) k *= (1 - Math.min(K.defenseMax, R.def() / K.defenseDiv)) * (d.up ? 1 / K.admElite : 1);
        else k *= cmdStat(d.type, d.cmdr).def;
        if (!ranged(a)) k *= 1 - K.kitK.armor * cover('armor', function (x) { return !ranged(x); });
      }
      if (d.side === 'en' && b.rite && b.rite.kind === 'guard') k *= b.rite.k;
      if (G.SkillCombos) k *= G.SkillCombos.factor(a.side === 'me' ? 'landPower' : 'landLoss');
      var atk=statsOf(a), def=statsOf(d);
      k *= atk.attack / (def.hp*def.defense);
      if (b.commanding()) {
        if (a.side==='me' && !a.leader) k *= D.attack;
        if (d.side==='me' && !d.leader) k *= D.defense;
      }
      if (post(d) && d.cmdr) k *= D.aide;
      var range = a.side === 'me' ? K.damage : K.foeDamage;
      return a.n * power(a) * U.rf(range[0], range[1]) * k * factor;
    }
    // 소수 피해를 모아 작은 부대의 일제 공격도 인원에 비례하게 한다. 원군부터 손실을 입는다.
    function wound(u, value, event, contact) {
      if (u.n <= 0 || value <= 0) return 0;
      var total = (u.wound || 0) + value, n = Math.min(u.n, Math.floor(total + .5));
      u.wound = total - n;
      if (!n) return 0;
      var assist = Math.min(u.support || 0, n);
      u.support = (u.support || 0) - assist;
      if (event.hit) event.hit(u, n, contact);
      u.n -= n;
      if (event.changed) event.changed(u);
      return n - assist;
    }
    b.hit = function (d, value, event, contact) {
      var guards = alive(friends(d)).filter(function (x) { return x.line === d.line && x !== d && x.type === 'inf'; });
      function take(u, val) {
        if (u.type === 'inf') val *= K.armor * (b.level(u) ? K.wall : 1);
        var before = u.n, lost = wound(u, val, event, contact);
        if (event.glance && u === d && val > 0 && before > 0 && u.n === before) event.glance(u, contact);
        return lost;
      }
      if (post(d) && !(contact && contact.mode==='snipe')) {
        var near=b.watch().near[0];
        if (near) return take(d,value*(1-D.share)) + take(near,value*D.share);
      }
      if (!guards.length) return take(d, value);
      var lost = take(d, value * (1 - K.share));
      guards.forEach(function (x) { lost += take(x, value * K.share / guards.length); });
      return lost;
    };
    function ability(u) { return !b.silence && u.special && u.special.ability; }
    // 총병 앞의 사선과 만나는 부대를 찾아 사격 전후에만 길을 연다.
    b.clearPath = function (u, targets) {
      if (group(u) !== 'gun') return [];
      return alive(friends(u)).filter(function (v) {
        return v.line < u.line && targets.some(function (d) {
          var progress = (u.line - v.line) / (u.line + d.line + 1);
          return Math.abs(v.lane - (u.lane + (d.lane - u.lane) * progress)) <= .5;
        });
      });
    };
    function outcome() {
      if (head(mine).n <= 0) return 'lose';
      if ((!opt.conquest && leader.n <= 0) || !sum(foes)) return 'win';
      if (sum(mine) < party * K.rout) return 'lose';
      return null;
    }
    b.outcome = outcome;
    // 조운은 동료 명부에 없는 원군이다. 전투마다 한 번, 전열에 남은 적 하나를 추격한다.
    b.callsRelief = function (u) {
      return u.side === 'me' && !u.leader && K.relief.callers.includes(u.cmdr);
    };
    // 명중과 치명타는 표적마다 한 번만 뽑는다. 칼끝이 닿거나 첫 탄이 떨어질 때 적용한다.
    // 화면을 생략할 때도 같은 판정을 한 번만 소비한다.
    function contact(u,d,mode,event,apply) {
      var stats=statsOf(u), wind=b.inspired(u), hit=wind || U.chance(stats.hit);
      var c={ source:u, target:d, mode:mode, miss:!hit, critical:hit && (wind || U.chance(stats.crit)),
        speed:stats.speed, done:false, loss:0 };
      c.land=function () {
        if (c.done || (event.cancelled && event.cancelled())) return;
        c.done=true;
        if (!u.n || !d.n || outcome()) return;
        if (c.miss) { if (event.miss) event.miss(d,c); return; }
        c.loss=apply(c,c.critical ? C.multiplier : 1);
      };
      return c;
    }
    async function relief(u, event) {
      if (b.used.zhao_yun || !b.callsRelief(u) || !u.n || u.stun || outcome() || (event.cancelled && event.cancelled())) return;
      var list = alive(foes).sort(order);
      var target = nearest(u, list.filter(function (v) { return v.line === list[0].line; }));
      if (!target) return;
      b.used.zhao_yun = 1;
      var c=contact(u,target,'relief',event,function (info,mult) {
        return b.hit(target, damage(u,target,K.relief.power)*mult,event,info);
      });
      if (event.relief) await event.relief(u, target,c);
      c.land();
      if (event.returnRelief) await event.returnRelief();
    }
    async function attack(u, targets, factor, event, mode) {
      targets = alive(targets);
      if (u.n <= 0 || !targets.length) return 0;
      if (!mode) factor *= K.normalAttack[u.side];
      var loss = 0, g = group(u), special = ability(u), burn = (g === 'art' && b.level(u) >= 2) || special === 'rocket';
      var hits=targets.map(function (d) {
        return contact(u,d,mode,event,function (info,mult) {
          var pierce = !mode && (g === 'inf' || g === 'gun') && d.line > targets[0].line;
          var v = mode === 'snipe' ? d.n * factor : damage(u, d, factor * (pierce ? K.pierce : 1));
          var lost=b.hit(d,v*mult,event,info);
          if (burn) d.burn = K.burnTurns;
          if (special === 'poison') d.poison = K.poisonTurns;
          if (mode==='loot') d.weak=2;
          if (mode==='surprise') d.weak=T.weaken;
          if (mode==='raid' || mode==='ambush') d.stun=true;
          if (d.counter && !ranged(u) && d.n > 0 && !post(u)) {
            contact(d,u,'counter',event,function (ret,k) {
              return b.hit(u,damage(d,u,d.counter)*k,event,ret);
            }).land();
          }
          return lost;
        });
      });
      if (event.attack) await event.attack(u,targets,mode,hits);
      for (var i=0;i<hits.length;i++) {
        var h=hits[i];
        if (event.cancelled && event.cancelled()) return loss;
        if (!h.done && i && (!mode || mode==='charge') && !ranged(u) && !post(u) && event.follow && h.target.n && u.n && !outcome())
          await event.follow(u,h.target,h);
        h.land();
        loss+=h.loss;
      }
      if (event.recover) await event.recover(u);
      if (special === 'capture') b.captured += Math.round(loss * K.capture);
      return loss;
    }
    b.attack = attack;
    function weakest(list) { return list.slice().sort(function (a, b) { return a.n - b.n; })[0]; }
    function canUse(u) {
      if (!u.skill || u.n <= 0 || (u.side === 'me' && b.enemyOnly) || u.g < u.skill.cost || (u.side === 'en' && b.silence)) return false;
      if (u.skill.kind === 'heal') return alive(mine).some(function (x) { return x.n - (x.support || 0) < x.n0; });
      if (u.skill.kind === 'summon') return !u.summoned;
      if (u.skill.kind === 'fear') return alive(foes).some(function (x) { return !x.leader; });
      return true;
    }
    b.canUse = canUse;
    // 버튼을 누른 순서로 한 번만 등록한다. 공격 도중에는 끼어들지 않고 끝나면 생존·대상·사기를 다시 확인한다.
    var requests = [];
    b.autoSkills = opt.autoSkills !== false;
    b.request = function (u) {
      if (!b.turn || b.result || b.enemyOnly || outcome() || !mine.includes(u) || u.requested || !canUse(u)) return false;
      requests.push(u); u.requested = true;
      return true;
    };
    async function commands(event) {
      while (requests.length && !outcome() && !(event.cancelled && event.cancelled())) {
        var u = requests.shift();
        if (u.tacticOrder) {
          delete pending[u.tacticOrder];await executePlan(u.tacticOrder,event);
          if (event.refresh) event.refresh();
          continue;
        }
        u.requested = false;
        if (canUse(u) && !u.stun) await cast(u, event);
      }
    }
    async function cast(u,event) {
      u.sortie = post(u) && ['leader','burst','pierce','raid','cleave','loot','backstab','pincer'].includes(u.skill.kind);
      try { await useSkill(u,event); } finally { u.sortie=false; }
    }
    async function useSkill(u, event) {
      var skill = u.skill, k = skill.k, kind = skill.kind, me = u.side === 'me', list = alive(enemies(u)).sort(order);
      var target = b.targets(u)[0], aim = leader.n ? leader : target;
      var force = me ? 1 + staffDmg : 1;
      u.g -= skill.cost;
      var actor=u.captain||u.cmdr||'enemy';
      b.used[actor]=(b.used[actor]||0)+1;
      if (event.skill) await event.skill(u, skill);
      if (event.cancelled && event.cancelled()) return;
      if (skill.eastWind) {
        var inspired=alive(mine).filter(function (v) { return distance(u,v)<=K.eastWind.radius; });
        inspired.forEach(function (v) { v.critUntil=b.turn+K.eastWind.turns-1; });
        if (event.wind) event.wind(u,inspired);
      }
      switch (kind) {
        case 'gauge':
          alive(mine).forEach(function (v) { if (v.skill && v !== u) v.g = Math.min(v.skill.cost, v.g + k); });
          break;
        case 'silence': b.silence = k; break;
        case 'curse': b.curse = k; b.curseT = 2; break;
        case 'rally':
          if (me) b.rally = Math.max(b.rally || 1, k);
          else b.enemyRally = k;
          break;
        case 'shield': case 'fort':
          b.shield = Math.min(k, b.shield || 1); b.shieldT = Math.max(b.shieldT || 0, kind === 'fort' ? 2 : 1);
          break;
        case 'stun':
          (k >= K.ranks ? list.filter(function (v) { return v.line === list[0].line; }) : list.slice(0, k))
            .forEach(function (v) { v.stun = true; });
          break;
        case 'focus': b.focus = target; b.rally = Math.max(b.rally || 1, k); break;
        case 'taunt': u.taunt = k; break;
        case 'counter': u.counter = k; break;
        case 'fear':
          list.filter(function (v) { return !v.leader; }).sort(function (a, b) { return a.n - b.n; }).slice(0, k)
            .forEach(function (v) { v.n = 0; if (event.changed) event.changed(v); });
          break;
        case 'heal':
          alive(mine).forEach(function (v) {
            var n = Math.ceil((v.n0 - v.n + (v.support || 0)) * k);
            v.n += n;
            if (n && event.heal) event.heal(v, n);
          });
          break;
        case 'summon':
          u.summoned = true; u.support = Math.max(1, Math.round(party * k)); u.n += u.support;
          if (event.heal) event.heal(u, u.support);
          break;
        case 'snipe': case 'leader': await attack(u, [aim], k * force, event, kind); break;
        case 'pierce': {
          var lines = [0, 1, 2].map(function (lane) { return list.filter(function (v) { return v.lane === lane; }); });
          await attack(u, lines.sort(function (a, b) { return b.length - a.length; })[0], k * force, event, kind);
          break;
        }
        case 'cleave':
          await attack(u, list.filter(function (v) { return v.line === target.line && Math.abs(target.lane - v.lane) <= 1; }), k * force, event, kind);
          break;
        case 'barrage': await attack(u, list, k * force, event, kind); break;
        case 'burst': await attack(u, [target], k * force, event, kind); break;
        case 'pincer': case 'volley': {
          var others = alive(friends(u)).filter(function (v) { return v !== u && !v.stun && !v.leader; });
          var team = kind === 'volley' ? others.filter(ranged) : [nearest(u, others)].filter(Boolean);
          for (var i = 0; i < team.length && target.n > 0; i++) await attack(team[i], [target], k * force, event, kind);
          if (target.n > 0) await attack(u, [target], k * force, event, kind);
          break;
        }
        case 'loot':
          b.loot += (await attack(u, [target], k * force, event, kind)) * U.ri(K.lootGold[0], K.lootGold[1]);
          break;
        case 'raid':
          var last = list.filter(function (v) { return !v.leader; }).pop() || target;
          await attack(u, [last], k * force, event, kind); break;
        case 'backstab': await attack(u, [weakest(list)], k, event, kind); break;
      }
      if (event.refresh) event.refresh();
    }
    // 주술사는 추장과 병력을 공유하며 따로 공격하거나 전리품 인원에 더해지지 않는다.
    async function invoke(event) {
      if (!shaman || leader.n <= 0 || leader.stun || b.silence) return;
      var skill = shaman.skill, list = alive(foes);
      if (shaman.g < skill.cost) return;
      if (skill.kind === 'heal' && !list.some(function (u) { return u.n < u.n0; })) return;
      if (skill.kind === 'arrows' && !list.some(function (u) { return u.weapon === 'bow'; })) return;
      if (skill.kind === 'spears' && !list.some(function (u) { return u.cls === 'pike'; })) return;
      shaman.g -= skill.cost;
      b.used.shaman = (b.used.shaman || 0) + 1;
      if (event.skill) await event.skill(leader, skill, shaman.name);
      if (event.cancelled && event.cancelled()) return;
      if (skill.kind === 'heal') {
        list.forEach(function (v) {
          var n = Math.ceil((v.n0-v.n)*skill.k);
          if (n <= 0) return;
          v.n += n;
          if (event.heal) event.heal(v, n);
        });
      } else b.rite = skill;
      if (event.refresh) event.refresh();
    }
    // 제독·부관·실제 부대장만 계책을 낸다. 어려운 전술부터 배정하고 여럿이면 역할을 나눈다.
    var T=K.tactics, spent=b.tacticsUsed={}, pending=b.tacticsPending={};
    function coverLane(u) { return ['woods','hill'].includes(field.feat[u.lane]); }
    function runners() { return alive(mine).filter(function (u) { return !u.leader && !ranged(u) && !u.stun; }).sort(order); }
    function tactics() {
      var officers=[], front=runners(), used=new Set(), plans={};
      alive(mine).forEach(function (u) {
        if (u.stun) return;
        if (u.leader) officers.push({unit:u,id:u.captain,name:s.player.name,int:R.stat('int')||0});
        var m=roster.get(u.cmdr);
        if (m) officers.push({unit:u,id:m.id,name:G.MATE[m.id].name,int:R.mateStats(m).st[1]});
      });
      officers.sort(function (a,b) { return b.int-a.int; });
      Object.keys(T.orders).reverse().forEach(function (key) {
        var t=T.orders[key], candidates=officers.filter(function (a) { return a.int>=t.need; });
        var chief=candidates.find(function (a) { return !used.has(a); }) || candidates[0];
        var reason=!chief?'지력 '+t.need+' 필요':t.melee && !front.length?'근접 부대 필요':
          key==='ambush' && !field.feat.some(function (v) { return v==='hill'||v==='woods'; })?'숲·언덕 필요':'';
        if (!reason) used.add(chief);
        var runner=t.melee && (key==='ambush' ? front.find(coverLane) : front.find(function (v) { return group(v)==='cav'; }));
        plans[key]={key:key,rule:t,chief:chief,unit:t.melee ? runner||front[0] : chief && chief.unit,
          reason:reason,available:!reason&&!spent[key]&&!pending[key]};
      });
      return plans;
    }
    b.tactics=tactics;
    b.openings = function () {
      var plans=tactics(), out={};
      Object.keys(plans).forEach(function (k) { out[k]=plans[k].available; });
      out.duel=!opt.conquest && !opt.halt && !b.hold && !e.giant && leader.look!=='beast' &&
        runners().some(function (v) { return !!v.cmdr; });
      return out;
    };
    b.requestTactic=function (key) {
      if (!b.turn || b.result || b.enemyOnly || outcome() || !Object.hasOwn(T.orders,key) || !tactics()[key].available) return false;
      pending[key]=true; requests.push({tacticOrder:key}); return true;
    };
    function marks(plan) {
      var u=plan.unit, key=plan.key, troops=alive(foes).filter(function (d) {return !d.leader;}).sort(order);
      if (!troops.length) return alive(foes);
      if (key==='raid') return [troops[troops.length-1]];
      if (key==='charge') {
        var lane=nearest(u,troops).lane;
        return troops.filter(function (d) {return d.lane===lane;}).slice(0,plan.rule.count);
      }
      if (key==='ambush') return [nearest(u,troops.filter(function (d) {return d.line===troops[0].line;}))];
      var terrain={fire:'woods',rock:'hill',flood:'stream'}[key];
      var first=troops.find(function (d) {return field.feat[d.lane]===terrain;}) || troops[0];
      // 3차원 화면이 없는 빠른 정산에서도 같은 부대가 대상이 되도록 편성 칸을 쓴다.
      function gap(d) { return Math.hypot(d.lane-first.lane,d.line-first.line); }
      return troops.sort(function (a,b) { return gap(a)-gap(b); }).slice(0,plan.rule.count);
    }
    function terrainPower(key,d) {
      var soil=field.feat[d.lane], rain=field.weather==='rain';
      if (key==='fire' && rain) return T.rain;
      if (key==='fire' && (soil==='woods'||field.weather==='heat') ||
          key==='rock' && (soil==='hill'||field.terr==='mountain') ||
          key==='flood' && (soil==='stream'||rain)) return T.terrain;
      return 1;
    }
    async function executePlan(key,event,opened) {
      var plan=tactics()[key];
      if (!plan || !plan.available || outcome() || b.enemyOnly) return;
      var u=plan.unit, targets=marks(plan), rule=plan.rule, chief=plan.chief;
      if (!targets.length) return;
      spent[key]=chief.id||'admiral';
      var power=rule.power*(1+Math.max(0,chief.int-rule.need)*T.insight);
      if (event.plan) await event.plan(plan,targets);
      if (event.cancelled && event.cancelled()) return;
      if (rule.melee) {
        if (opened) opened.add(u);
        await attack(u,targets,power,event,key==='raid'?'surprise':key);
      } else {
        // 광역 계책은 지력과 지형으로 위력을 정한다. 연출이 생략돼도 각 표적에 한 번만 적용한다.
        var volley={}, hits=targets.map(function (d) {
          var h={source:u,target:d,mode:key,volley:volley,ranged:true,heavy:true,
            speed:1,launch:key==='rock',done:false};
          h.land=function () {
            if (h.done || outcome() || !d.n || (event.cancelled && event.cancelled())) return;
            h.done=true;
            var base=Math.min(d.n0,T.cap)*power*terrainPower(key,d);
            b.hit(d,base*(d.leader?K.commandDef:1),event,h);
            if (key==='fire') d.burn=K.burnTurns;
            if (key==='rock') d.stun=true;
            if (key==='flood') { d.burn=0;d.weak=T.weaken; }
          };
          return h;
        });
        if (event.hazard) await event.hazard(plan,hits);
        hits.forEach(function (h) {h.land();});
      }
      if (event.refresh) event.refresh();
    }
    async function opening(event, used) {
      if (event.enemyOnly) return;
      var kind=b.turn===1 && event.opening, available=b.openings();
      if (!kind && b.autoSkills) kind=Object.keys(T.orders).reverse().find(function (k) {return available[k];});
      if (!kind || !available[kind]) return;
      if (kind!=='duel') return executePlan(kind,event,used);
      var u=runners().find(function (v) {return !!v.cmdr;}), target=leader;
      if (!target.n) return;
      used.add(u);used.add(target);
      await attack(u,[target],K.opening.duel,event,'duel');
      if (!outcome() && u.n && target.n && !(event.cancelled && event.cancelled()))
        await attack(target,[u],K.opening.duel,event,'duel');
    }
    // 1차로 지원 특기를 걸고, 양쪽이 전열부터 번갈아 공격한다. 타격마다 생존 부대와 목표를 다시 읽는다.
    b.round = async function (event) {
      event = event || {};
      var cancelled = event.cancelled || function () { return false; };
      if (!b.turn) mine.concat(foes).forEach(function (u) { u.combat=b.profile(u); });
      b.turn++; b.enemyOnly = !!event.enemyOnly;
      var ours = alive(mine).sort(order), theirs = alive(foes).sort(order), queue = [];
      for (var j = 0; j < Math.max(ours.length, theirs.length); j++) {
        if (ours[j]) queue.push(ours[j]);
        if (theirs[j]) queue.push(theirs[j]);
      }
      var raised=[];
      queue.forEach(function (u) {
        if (u.skill && (u.g||0)<u.skill.cost) {
          u.g = Math.min(u.skill.cost,(u.g||0)+K.gauge.turn);
          if (u.side==='me') raised.push(u);
        }
      });
      if (shaman && leader.n > 0) shaman.g = Math.min(shaman.skill.cost, shaman.g + K.gauge.turn);
      if (event.turn) await event.turn(b.turn,raised);
      var opened = new Set();
      if (!outcome() && !cancelled()) await opening(event, opened);
      if (!event.enemyOnly) await commands(event);
      for (var i = 0; i < ours.length && !cancelled(); i++) {
        var a = ours[i];
        if (b.autoSkills && !event.enemyOnly && !outcome() && !a.stun && canUse(a) && (a.skill.eastWind || !SK.ATTACK_KINDS.includes(a.skill.kind))) await cast(a, event);
      }
      if (shaman && !outcome() && !cancelled()) await invoke(event);
      if (!outcome() && canUse(leader) && !leader.stun && leader.skill.kind === 'rally' && !cancelled()) await cast(leader, event);
      for (var n = 0; n < queue.length && !cancelled() && !outcome(); n++) {
        var u = queue[n];
        if (u.n <= 0 || u.stun || (event.enemyOnly && u.side === 'me')) continue;
        if (!event.enemyOnly) await commands(event);
        if (outcome() || cancelled() || !u.n || u.stun) continue;
        if (canUse(u) && (u.side === 'en' || (b.autoSkills && SK.ATTACK_KINDS.includes(u.skill.kind)))) await cast(u, event);
        // 호위병까지 쓰러진 경우에만 본진에서 엄호 사격한다.
        if (post(u) && alive(mine).length>1) continue;
        for (var r = opened.has(u) ? 1 : 0; r < b.repeat(u) && u.n && !outcome() && !cancelled(); r++) {
          var targets = b.targets(u), g = group(u), ab = ability(u);
          if (ab === 'trample') targets = alive(mine).filter(function (v) { return v.line === targets[0].line; });
          var scale = g === 'inf' || g === 'adm' ? 1 : Math.max(K.spread[g], 1 / targets.length);
          await attack(u, targets, scale, event);
          if (!r && u.side === 'me') await relief(u, event);
          if (!event.enemyOnly) await commands(event);
          if (u.stun) break;
        }
      }
      if (cancelled()) return 'skip';
      if (!outcome()) alive(mine.concat(foes)).forEach(function (u) {
        if (u.burn) { u.burn--; wound(u, Math.max(1, u.n0 * K.burn), event); }
        if (u.poison) { u.poison--; wound(u, Math.max(1, u.n * K.poison), event); }
      });
      queue.forEach(function (u) { u.stun = u.counter = u.taunt = 0; if (u.weak) u.weak--; });
      b.rite = b.focus = b.rally = b.enemyRally = null;
      if (b.silence) b.silence--;
      if (b.curseT && !--b.curseT) b.curse = null;
      if (b.shieldT && !--b.shieldT) b.shield = null;
      if (opt.halt && b.turn >= (opt.halt.turn || 2)) return 'truce';
      if (outcome()) return outcome();
      if (b.hold && b.turn >= b.hold) return 'win';
      return b.turn >= K.maxTurns ? 'lose' : null;
    };

    function spoils() {
      var p = K.prizes, n = b.enemyN, shares = n / p.perShip;
      var sp = { gold: Math.round(G.BALANCE.pirateLoot * shares), loot: b.loot, paid: true, horses: 0, muskets: 0,
        goods: [], items: [], prisoners: 0, ransom: 0, freed: false };
      // 작은 무리는 인원에 비례한 확률로 한 번 더 추첨한다.
      var rolls = Math.floor(shares) + (U.chance(shares % 1) ? 1 : 0);
      sp.items = R.prizeItems(Math.min(p.maxRolls, rolls));
      var cargo = s.fleet.cargo, id = U.pick(R.prizeGoods());
      if (id) {
        var qty = Math.max(1, Math.round(n * p.goods));
        var room = (cargo[id] || Object.keys(cargo).length < R.maxKinds()) ? Math.max(0,G.Cargo.room(id)) : 0;
        var q = Math.min(qty, room), extra = qty - q;
        if (q) {
          var stack = cargo[id] || (cargo[id] = { q: 0, cost: 0, from: null, d: s.day, prize: true });
          stack.cost = Math.round(stack.cost * stack.q / (stack.q + q));
          stack.q += q;
        }
        sp.goods.push({ id: id, q: q, sold: extra });
        sp.sale = Math.round(extra * G.GOOD[id].p * p.overflow);
      }
      if (!opt.conquest && e.kind !== 'beast') {
        if (opt.mountLoot && (foes.some(function (u) { return u.cls === 'cav' || u.cls === 'horsearcher'; }) || U.chance(p.horses[e.kind] || 0)))
          sp.horses = U.ri(p.horsesMin, p.horsesMin * 2 + Math.floor(n / p.horseDiv));
        if (foes.some(function (u) { return u.look === 'musket'; })) {
          sp.muskets = U.ri(p.gunsMin, p.gunsMin * 2 + Math.floor(n / p.gunDiv));
          G.LandKit.add('musket', sp.muskets);
        }
        if (leader.n <= 0) sp.prisoners = Math.round(sum(foes) * K.prisoners);
      }
      sp.gold += (sp.sale || 0) + sp.loot;
      s.player.gold += sp.gold;
      return sp;
    }
    b.settle = function (res) {
      if (b.result) return b.result;
      var win = res === 'win', skip = res === 'skip' || opt.practice;
      var left = U.sum(mine, function (u) { return u.n - (u.support || 0); });
      var fallen = skip ? 0 : Math.max(0, party - left - (win ? b.captured : 0));
      var med = sk('med'), c = K.recovery;
      var rate = Math.min(c.max, c.base + med * c.med + (R.stat('int') > c.intellect ? c.bonus : 0));
      var back = Math.round(fallen * rate), dead = fallen - back;
      var result = b.result = { res: res, dead: dead, back: back, fallen: fallen, med: med, left: party - dead,
        leaderDown: leader.n <= 0, held: !!(win && b.hold && leader.n && b.turn >= b.hold), spoils: {} };
      requests.splice(0).forEach(function (u) { u.requested = false; });
      if (!skip && b.turn) {
        if (G.Growth) G.Growth.land(res);
        if (!opt.noHurt) s.player.hp = Math.max(c.floor, Math.round(s.player.hp - c.hp * (1 - head(mine).n / adm)));
        if (G.LandKit && dead) G.LandKit.lose(dead / party);
        if (win && !e.giant) result.spoils = spoils();
        if (G.Game.refreshHud) G.Game.refreshHud();
      }
      return result;
    };
    return b;
  };
})(window.G = window.G || {});
