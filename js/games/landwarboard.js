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
      u.g = 0;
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
      // 계략 「일점사」: 그 차례에 총병·포병·기병은 겨눈 줄의 앞 부대를 맨 먼저 친다 (보병은 아래의 b.focus를 따른다). 평소 치던 적도 그대로 친다.
      // 겨눈 부대가 쓰러지면 같은 줄의 다음 부대로 넘어간다
      var mark = null;
      if (u.side === 'me' && b.aimLane != null) {
        // 거대한 짐승처럼 처음부터 지휘부를 겨눴다면 표적을 유지한다. 일반 부대를 돌파한 뒤에는 지휘부로 옮기지 않는다.
        mark = b.aim && b.aim.leader && b.aim.n > 0 ? b.aim : troops.find(function (v) { return v.lane === b.aimLane; }) || null;
        b.aim = mark;
        if (mark) b.focus = mark;
      }
      function aimed(list) { return mark ? [mark].concat(list.filter(function (v) { return v !== mark; })) : list; }
      if (g === 'art') return aimed(all);
      if (!troops.length) return all;
      var front = troops[0].line, line = troops.filter(function (v) { return v.line === front; });
      var next = troops.filter(function (v) { return v.line === front + 1; });
      if (g === 'gun') return aimed(lv >= 2 ? line.concat(next) : line);
      if (g === 'cav') {
        var lane = nearest(u, troops).lane;
        return aimed(troops.filter(function (v) { return v.lane === lane; }));
      }
      var selected = u.side === 'me' ? b.focus : all.find(function (x) { return x.taunt; });
      var t = selected && selected.n > 0 ? selected : nearest(u, line);
      var behind = lv >= 2 && next.find(function (v) { return v.lane === t.lane && v.line === t.line + 1; });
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
      if (ploys) k *= ploys.factor(a, d);
      var range = a.side === 'me' ? K.damage : K.foeDamage;
      return a.n * power(a) * U.rf(range[0], range[1]) * k * factor;
    }
    // 소수 피해를 모아 작은 부대의 일제 공격도 인원에 비례하게 한다. 원군부터 손실을 입는다.
    function wound(u, value, event) {
      if (u.n <= 0 || value <= 0) return 0;
      var total = (u.wound || 0) + value, n = Math.min(u.n, Math.floor(total + .5));
      u.wound = total - n;
      if (!n) return 0;
      var assist = Math.min(u.support || 0, n);
      u.support = (u.support || 0) - assist;
      if (event.hit) event.hit(u, n);
      u.n -= n;
      if (event.changed) event.changed(u);
      return n - assist;
    }
    b.hit = function (d, value, event) {
      var guards = alive(friends(d)).filter(function (x) { return x.line === d.line && x !== d && x.type === 'inf'; });
      function take(u, val) {
        if (u.type === 'inf') val *= K.armor * (b.level(u) ? K.wall : 1);
        var before = u.n, lost = wound(u, val, event);
        if (event.glance && u === d && val > 0 && before > 0 && u.n === before) event.glance(u);
        return lost;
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
      if ((!opt.conquest && leader.n <= 0) || !sum(foes)) return 'win';
      if (head(mine).n <= 0 || sum(mine) < party * K.rout) return 'lose';
      return null;
    }
    b.outcome = outcome;
    // 조운은 동료 명부에 없는 원군이다. 전투마다 한 번, 전열에 남은 적 하나를 추격한다.
    b.callsRelief = function (u) {
      return u.side === 'me' && !u.leader && K.relief.callers.includes(u.cmdr);
    };
    async function relief(u, event) {
      if (b.used.zhao_yun || !b.callsRelief(u) || !u.n || u.stun || outcome() || (event.cancelled && event.cancelled())) return;
      var list = alive(foes).sort(order);
      var target = nearest(u, list.filter(function (v) { return v.line === list[0].line; }));
      if (!target) return;
      b.used.zhao_yun = 1;
      if (event.relief) await event.relief(u, target);
      if (event.cancelled && event.cancelled()) return;
      b.hit(target, damage(u, target, K.relief.power), event);
      if (event.returnRelief) await event.returnRelief();
    }
    async function attack(u, targets, factor, event, mode) {
      targets = alive(targets);
      if (u.n <= 0 || !targets.length) return 0;
      // 포병: 여러 부대를 겨눌 때 한 번에 그 절반쯤에만 포탄이 떨어지고, 떨어진 곳은 그만큼 세게 맞는다 (부대마다 기대 피해는 같다).
      // 화상을 입히는 포격(포병 6부대 이상 · 화전)은 예전처럼 전체에 떨어진다
      if (!mode && K.artBurst && group(u) === 'art' && targets.length >= K.artBurst.min && b.level(u) < 2 && ability(u) !== 'rocket') {
        var all = targets.length, land = Math.ceil(all * K.artBurst.share), rest = U.shuffle(targets.filter(function (d) { return d !== b.aim; }));
        var hitList = targets.filter(function (d) { return d === b.aim || rest.indexOf(d) < land - (targets.indexOf(b.aim) >= 0 && u.side === 'me' ? 1 : 0); });
        factor = Math.min(1, factor * all / hitList.length); targets = hitList;
      }
      if (event.attack) await event.attack(u, targets, mode);
      if (event.cancelled && event.cancelled()) return 0;
      // 일점사로 겨눈 부대에게는 여럿에게 나눠 치는 감쇠(spread)를 받지 않는다
      var whole = !mode && u.side === 'me' && b.aim && factor < 1 ? K.normalAttack.me : 0;
      if (!mode) factor *= K.normalAttack[u.side];
      var loss = 0, g = group(u), special = ability(u), burn = (g === 'art' && b.level(u) >= 2) || special === 'rocket';
      for (var i = 0; i < targets.length; i++) {
        var d = targets[i];
        if (!d.n) continue;
        // 기병과 6부대 보병이 다음 열을 칠 때에는 그 열에 실제로 닿을 때까지 화면이 기다린다. 판정 순서와 값은 그대로다.
        if (i && !mode && !ranged(u) && u.n > 0 && event.follow) {
          await event.follow(u, d);
          if (event.cancelled && event.cancelled()) return loss;
        }
        var pierce = !mode && (g === 'inf' || g === 'gun') && d.line > targets[0].line;
        var v = mode === 'snipe' ? d.n * factor : damage(u, d, (whole && d === b.aim ? whole : factor) * (pierce ? K.pierce : 1));
        loss += b.hit(d, v, event);
        if (burn) d.burn = K.burnTurns;
        if (special === 'poison') d.poison = K.poisonTurns;
        if (d.counter && !ranged(u) && d.n > 0) b.hit(u, damage(d, u, d.counter), event);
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
        var u = requests.shift(); u.requested = false;
        if (canUse(u) && !u.stun) await cast(u, event);
      }
    }
    async function cast(u, event) {
      var skill = u.skill, k = skill.k, kind = skill.kind, me = u.side === 'me', list = alive(enemies(u)).sort(order);
      var target = b.targets(u)[0], aim = leader.n ? leader : target;
      var force = me ? 1 + staffDmg : 1;
      u.g -= skill.cost;
      var actor=u.captain||u.cmdr||'enemy';
      b.used[actor]=(b.used[actor]||0)+1;
      if (event.skill) await event.skill(u, skill);
      if (event.cancelled && event.cancelled()) return;
      if (ploys) await ploys.skill(u, skill, event);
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
          target.weak = 2; break;
        case 'raid':
          var last = list.filter(function (v) { return !v.leader; }).pop() || target;
          await attack(u, [last], k * force, event, kind); last.stun = true; break;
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
    // 계략(화계·수계·낙석·유인·격려)의 규칙은 landwarploys.js에 둔다. 지원 특기 다음, 부대 공격 앞에 편다.
    var ploys = G.LandPloys ? G.LandPloys.attach({ b: b, mine: mine, foes: foes, field: field, party: party, staffDmg: staffDmg,
      alive: alive, order: order, sum: sum, wound: wound, outcome: outcome, name: unitName, attack: attack }) : null;
    // 1차로 지원 특기를 걸고, 양쪽이 전열부터 번갈아 공격한다. 타격마다 생존 부대와 목표를 다시 읽는다.
    b.round = async function (event) {
      event = event || {};
      var cancelled = event.cancelled || function () { return false; };
      b.turn++; b.enemyOnly = !!event.enemyOnly;
      var ours = alive(mine).sort(order), theirs = alive(foes).sort(order), queue = [];
      for (var j = 0; j < Math.max(ours.length, theirs.length); j++) {
        if (ours[j]) queue.push(ours[j]);
        if (theirs[j]) queue.push(theirs[j]);
      }
      // 포병과 총병이 먼저 쏘고(포격 → 사격), 그다음에 창병·기병·지휘부가 열 순서로 맞붙는다. 같은 무리 안에서는 예전 순서 그대로
      if (K.volleyFirst) {
        var rank = function (u) { var g = group(u); return g === 'art' ? 0 : g === 'gun' ? 1 : 2; };
        queue = queue.map(function (u, i) { return { u: u, i: i }; })
          .sort(function (a, z) { return rank(a.u) - rank(z.u) || a.i - z.i; }).map(function (x) { return x.u; });
      }
      var raised = [];          // 이번 차례에 사기가 오른 아군 (함성 연출용 — 값은 바꾸지 않는다)
      queue.forEach(function (u) {
        if (!u.skill) return;
        var before = u.g || 0;
        u.g = Math.min(u.skill.cost, before + K.gauge.turn);
        if (u.side === 'me' && u.g > before) raised.push(u);
      });
      if (shaman && leader.n > 0) shaman.g = Math.min(shaman.skill.cost, shaman.g + K.gauge.turn);
      if (ploys) ploys.before();
      if (event.turn) await event.turn(b.turn, raised);
      if (!event.enemyOnly) await commands(event);
      for (var i = 0; i < ours.length && !cancelled(); i++) {
        var a = ours[i];
        if (b.autoSkills && !event.enemyOnly && !outcome() && canUse(a) && !SK.ATTACK_KINDS.includes(a.skill.kind)) await cast(a, event);
      }
      if (ploys && !event.enemyOnly && !outcome() && !cancelled()) await ploys.run(event);
      if (shaman && !outcome() && !cancelled()) await invoke(event);
      if (!outcome() && canUse(leader) && !leader.stun && leader.skill.kind === 'rally' && !cancelled()) await cast(leader, event);
      for (var n = 0; n < queue.length && !cancelled() && !outcome(); n++) {
        var u = queue[n];
        if (u.n <= 0 || u.stun || (event.enemyOnly && u.side === 'me')) continue;
        if (!event.enemyOnly) await commands(event);
        if (outcome() || cancelled() || !u.n || u.stun) continue;
        if (canUse(u) && (u.side === 'en' || (b.autoSkills && SK.ATTACK_KINDS.includes(u.skill.kind)))) await cast(u, event);
        for (var r = 0; r < b.repeat(u) && u.n && !outcome() && !cancelled(); r++) {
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
      if (ploys && !outcome()) await ploys.after(event);
      if (cancelled()) return 'skip';
      if (!outcome()) alive(mine.concat(foes)).forEach(function (u) {
        if (u.burn) { u.burn--; wound(u, Math.max(1, u.n0 * K.burn), event); }
        if (u.poison) { u.poison--; wound(u, Math.max(1, u.n * K.poison), event); }
      });
      queue.forEach(function (u) { u.stun = u.counter = u.taunt = 0; if (u.weak) u.weak--; });
      b.rite = b.focus = b.rally = b.enemyRally = null;
      if (ploys) ploys.endTurn();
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
        if (ploys) ploys.merit(result, win, skip, party);
        if (G.Game.refreshHud) G.Game.refreshHud();
      }
      return result;
    };
    return b;
  };
})(window.G = window.G || {});
