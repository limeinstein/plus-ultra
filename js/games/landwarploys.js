/* 육상전 계략 — 화계·수계·낙석·유인·격려·포위·일점사 (2026-12-18 사용자 요청: 전략이 반영되는 육상전)
   규칙만 다룬다. 전투판(landwarboard.js)이 차례마다 run → after 순서로 부르고, 연출은 landwar.js가 event.ploy로 받는다.
   조정값은 G.BALANCE.landwar.ploy (js/data/base.js).
   ■ 군령: start에서 시작해 차례가 끝날 때마다 turn씩, max까지. 한 차례에 계략 하나.
   ■ 지형과 날씨를 읽는다
     화계 — 적 앞 부대의 칸에 불. 숲 줄에서 세고 오래 탄다. 비·눈밭·얼음 땅·개울 줄·젖은 줄에서는 못 쓴다.
            차례가 끝나면 바람이 부는 쪽 옆 칸으로 번진다 (순풍 = 적 뒷줄, 역풍 = 우리 앞줄, 옆바람 = 위·아래 줄).
     수계 — 개울 줄에서만. 싸움이 시작될 때 둑에 물이 1단 차 있고 차례마다 한 단씩(3단까지) 찬다. 터뜨리면 다시 0단부터.
            그 줄의 적이 모두 맞고 그 차례에 움직이지 못한다. 2단부터는 옆줄 앞 부대까지. 젖은 줄은 불이 꺼지고 적의 총·포가 약해진다.
     낙석 — 우리가 차지한 언덕 줄에서 한 번. 적 앞 부대를 크게 치고 묶는다.
     유인 — 적 앞 부대를 끌어내 두 차례 동안 받는 피해를 키운다. 유인하거나 묶인 적에게 쓰는 계략은 「연환계」로 더 세다.
     격려 — 부대장 사기를 채우고 그 차례 공격을 올린다.
   ■ 진형을 읽는다 (같은 날 사용자 요청: 「포위 전술이나 일점사 같은 책략」)
     포위 — 적 앞 부대를 에워싼다. 에워싸는 면: 적이 남지 않은 옆줄에 선 우리 앞 부대(위·아래), 뒤로 돌아 들어가는 기병. 한 면은 있어야 쓴다.
            에워싼 부대들이 곧바로 옆과 뒤를 치고(평소 공격 × strike), 두 차례 동안 그 적이 받는 피해가 면마다 늘고 주는 피해가 준다.
            옆줄의 적을 먼저 무너뜨려야 면이 는다 — 한 줄을 뚫고 나서 옆줄을 조이는 순서가 통한다. 에워싸인 적에게 쓰는 계략도 「연환계」.
     일점사 — 그 차례에 온 부대가 한 줄의 적 앞 부대를 맨 먼저 겨눈다. 총병·포병·기병이 여럿에게 나눠 치던 화력이 그 부대에는 온전히 들어가고(× hit),
            보병도 그 부대부터 친다(× melee). 쓰러지면 같은 줄의 다음 부대로 넘어간다 — 한 줄을 뚫는 계략이고, 뚫린 줄은 포위의 한 면이 된다.
            그 차례 안에 그 줄의 적을 모두 쓰러뜨리면(돌파) 군령을 돌려받는다.
   ■ 제독·부관의 지력(높은 쪽)이 계략의 위력을 정한다. 거대한 짐승은 덜 맞는다. */
(function (G) {
  'use strict';
  var U = G.U, K = G.BALANCE.landwar, P = K.ploy;
  var LIST = [
    { id: 'fire',  name: '화계', mark: '火', lane: true,  tip: '적 앞 부대의 칸에 불을 놓는다. 불은 차례가 끝날 때 바람 부는 쪽으로 번진다.' },
    { id: 'flood', name: '수계', mark: '水', lane: false, tip: '개울을 막은 둑을 터뜨린다. 물은 차례마다 한 단씩 차고, 오래 가둘수록 세다. 맞은 적은 그 차례에 움직이지 못한다.' },
    { id: 'rock',  name: '낙석', mark: '石', lane: true,  tip: '우리가 차지한 언덕에서 돌을 굴린다. 적 앞 부대를 치고 묶는다. 언덕마다 한 번.' },
    { id: 'lure',  name: '유인', mark: '誘', lane: true,  tip: '거짓으로 물러나 적 앞 부대를 끌어낸다. 두 차례 동안 그 부대가 받는 피해가 커진다.' },
    { id: 'cheer', name: '격려', mark: '鼓', lane: false, tip: '북을 울려 부대장의 사기를 채우고 이번 차례 공격을 올린다.' },
    { id: 'ring',  name: '포위', mark: '圍', lane: true,  tip: '적 앞 부대를 에워싸 옆과 뒤를 친다. 적이 남지 않은 옆줄의 우리 부대와 기병이 한 면씩 맡는다. 두 차례 동안 그 적이 받는 피해가 면마다 커진다.' },
    { id: 'aim',   name: '일점사', mark: '集', lane: true, tip: '이번 차례에 온 부대가 한 줄의 적 앞 부대부터 친다. 총병·포병·기병이 나눠 치던 화력이 그 부대에는 온전히 들어간다. 쓰러지면 같은 줄의 다음 부대로 넘어간다. 그 차례에 그 줄을 다 쓰러뜨리면(돌파) 군령을 돌려받는다.' }
  ];
  var BY = {}; LIST.forEach(function (p) { BY[p.id] = p; });
  var WIND = { tail: '순풍', head: '역풍', up: '옆바람', down: '옆바람', calm: '바람 없음' };
  var WIND_NOTE = { tail: '적진 쪽으로 분다', head: '우리 쪽으로 분다', up: '윗줄 쪽으로 분다', down: '아랫줄 쪽으로 분다', calm: '불이 번지지 않는다' };
  var LANE = ['윗줄', '가운데 줄', '아랫줄'];

  function pickWind() {
    var w = P.wind, r = Math.random() * U.sum(Object.keys(w), function (k) { return w[k]; }), key = 'calm';
    Object.keys(w).some(function (k) { key = k; r -= w[k]; return r < 0; });
    return key;
  }
  /** 개울이 없는 땅에도 물길이 지날 수 있다. 빈 줄부터, 없으면 아무 줄이나 바꾼다. */
  function addWater(terr, feat) {
    if (feat.indexOf('stream') >= 0 || !U.chance(P.water[terr] || 0)) return feat;
    var free = [0, 1, 2].filter(function (i) { return !feat[i]; });
    feat[free.length ? U.pick(free) : U.ri(0, 2)] = 'stream';
    return feat;
  }

  function attach(c) {
    var b = c.b, mine = c.mine, foes = c.foes, field = c.field, alive = c.alive, wound = c.wound;
    if (!field.wind) field.wind = 'calm';
    var int = b.admiral()[1] / K.admDouble;
    var streamLane = field.feat.indexOf('stream');
    var st = b.ploy = { pts: P.start + (int >= P.witAt ? 1 : 0), max: P.max, fire: [], burnt: {}, stream: streamLane, water: streamLane >= 0 ? P.flood.start : 0,
      wet: { en: [0, 0, 0], me: [0, 0, 0] }, order: null, rock: {}, used: {}, hits: 0, kills: 0, cast: 0, aim: null, refunds: 0,
      wit: U.clamp(1 + (int - 50) * P.wit.per, P.wit.min, P.wit.max) * (1 + (c.staffDmg || 0)) };
    b.ployUsed = st.used;
    var fuel = P.fire.fuel[field.terr] == null ? 1 : P.fire.fuel[field.terr];
    /** 그 줄의 적 부대. 거대한 짐승처럼 지휘부만 남았으면 지휘부(가운데 줄)가 드러난다. */
    function troops(lane) {
      var list = alive(foes), rest = list.filter(function (u) { return !u.leader; });
      if (!rest.length) rest = list;
      return rest.filter(function (u) { return lane == null || u.lane === lane; }).sort(c.order);
    }
    function front(lane) { return troops(lane)[0] || null; }
    function at(side, line, lane) {
      return (side === 'me' ? mine : foes).find(function (u) { return u.n > 0 && u.line === line && u.lane === lane; }) || null;
    }
    function key(side, line, lane) { return side + line + lane; }
    function beast(u) { return u.cls === 'beast' || u.cls === 'elephant' || u.look === 'beast'; }
    function chained(u) { return !!(u.lured || u.stun || u.ringed); }
    var group = G.LandBoard.group, roll = (K.damage[0] + K.damage[1]) / 2;
    function shoots(u) { var g = group(u); return g === 'gun' || g === 'art'; }
    function ours(test) { return alive(mine).filter(function (u) { return !u.leader && !u.stun && test(u); }).sort(c.order); }
    /** 포위: 그 줄의 적 앞 부대를 에워쌀 수 있는 면. 적이 남지 않은 옆줄의 우리 앞 부대(up·down)와 뒤로 도는 기병(rear). */
    function ringOf(lane) {
      var list = [];
      [[lane - 1, 'up'], [lane + 1, 'down']].forEach(function (s) {
        if (s[0] < 0 || s[0] > 2 || troops(s[0]).length) return;
        var u = ours(function (v) { return v.lane === s[0]; })[0];
        if (u) list.push({ u: u, from: s[1] });
      });
      var cav = ours(function (v) { return group(v) === 'cav' && !list.some(function (s) { return s.u === v; }); })
        .sort(function (a, z) { return z.n - a.n; })[0];
      if (cav) list.push({ u: cav, from: 'rear' });
      return list;
    }
    function ringTaken(u, level) { return 1 + P.ring.taken * level * tough(u); }
    function ringLane(lane) {
      var u = front(lane), out = { lane: lane, ok: false, grade: 'none', note: '', est: 0, level: 0 };
      if (!u) { out.note = '적이 없다'; return out; }
      if (u.ringed) { out.note = '이미 에워쌌다'; return out; }
      var env = ringOf(lane), level = env.length;
      if (!level) { out.note = '옆줄에 적이 남아 있고 뒤로 돌 기병도 없다'; return out; }
      out.ok = true; out.level = level; out.grade = level >= 2 ? 'best' : 'good';
      out.est = U.sum(env, function (s) { return s.u.n * roll * P.ring.strike * ringTaken(u, level); }) + u.n * P.ring.taken * level * tough(u) * .5;
      var names = env.map(function (s) { return s.from === 'rear' ? '기병이 뒤' : s.from === 'up' ? '윗줄이 옆' : '아랫줄이 옆'; }).join(' · ');
      out.note = (chained(u) ? '연환계 · ' : '') + level + '면 — ' + names + ' · 받는 피해 ×' + ringTaken(u, level).toFixed(2);
      return out;
    }
    /** 일점사: 그 부대가 평소 받던 포화와 한 곳에 모았을 때의 차이를 예상 전과로 본다. */
    function aimLane(lane) {
      var u = front(lane), out = { lane: lane, ok: false, grade: 'none', note: '', est: 0 };
      if (!u) { out.note = '적이 없다'; return out; }
      var guns = ours(shoots), cav = ours(function (v) { return group(v) === 'cav'; }), foot = ours(function (v) { return group(v) === 'inf'; });
      if (!guns.length && !cav.length) { out.note = '겨눌 총병·포병·기병이 없다'; return out; }
      out.ok = true;
      var firstLine = troops()[0] ? troops()[0].line : 0, k = tough(u);
      var gain = U.sum(guns, function (s) { var g = group(s); return s.n * roll * (P.aim.hit - (g === 'art' || u.line === firstLine ? K.spread[g] : 0)); }) +
        U.sum(cav, function (s) { return s.n * roll * (P.aim.hit - K.spread.cav * .5); });
      var total = (U.sum(guns.concat(cav), function (s) { return s.n * roll * P.aim.hit; }) + U.sum(foot, function (s) { return s.n * roll; })) * K.normalAttack.me;
      var file = troops(lane), kill = total >= U.sum(file, function (v) { return v.n; }) * 1.15;
      out.est = gain * K.normalAttack.me * k + (kill ? P.aim.refund * 2 : 0);
      out.grade = kill ? 'best' : 'good';
      out.note = (kill ? '돌파할 만하다 — 군령 +' + P.aim.refund + ' · ' : '') + c.name(u) + (file.length > 1 ? ' 등 ' + file.length + '부대' : ' ' + u.n + '명') + '에게 ' + (guns.length ? '총·포 ' + guns.length + '부대' : '') + (guns.length && cav.length ? ' · ' : '') + (cav.length ? '기병 ' + cav.length + '부대' : '');
      return out;
    }
    function tough(u) { return u.giant ? P.giant : 1; }
    function burning(side, line, lane) { return st.fire.some(function (f) { return f.side === side && f.line === line && f.lane === lane; }); }
    function canBurn(side, line, lane) {
      return field.feat[lane] !== 'stream' && !st.wet[side][lane] && !st.burnt[key(side, line, lane)];
    }
    /** 바람이 부는 쪽 옆 칸. 우리 뒷줄(−3)부터 적 뒷줄(2)까지 한 줄로 센다. */
    function downwind(f) {
      var w = field.wind;
      if (w === 'up') return f.lane > 0 ? { side: f.side, line: f.line, lane: f.lane - 1 } : null;
      if (w === 'down') return f.lane < 2 ? { side: f.side, line: f.line, lane: f.lane + 1 } : null;
      var dir = w === 'tail' ? 1 : w === 'head' ? -1 : 0;
      if (!dir) return null;
      var x = (f.side === 'en' ? f.line : -(f.line + 1)) + dir;
      if (x > 2 || x < -3) return null;
      return x >= 0 ? { side: 'en', line: x, lane: f.lane } : { side: 'me', line: -x - 1, lane: f.lane };
    }
    function firePct(u, lane, fresh, chain) {
      var k = P.fire.hit * fuel * (field.feat[lane] === 'woods' ? P.fire.woods : 1) * (field.weather === 'heat' ? P.fire.heat : 1);
      if (!fresh) k *= P.fire.spreadHit;
      if (field.wind === 'head' && fresh) k *= P.fire.headHit;
      if (beast(u)) k *= P.fire.beast;
      return k * tough(u) * (u.side === 'en' ? st.wit * (chain ? P.chain : 1) : 1);
    }
    function fell(u, pct, event) {
      var n = wound(u, u.n * pct, event);
      if (u.side === 'en') st.kills += n;
      return n;
    }
    function ignite(side, line, lane, fresh, chain, event) {
      if (!canBurn(side, line, lane)) return null;
      var life = P.fire.life + (field.feat[lane] === 'woods' ? P.fire.woodsLife : 0);
      var f = { side: side, line: line, lane: lane, t: life, life: life };
      st.fire.push(f); st.burnt[key(side, line, lane)] = 1;
      var u = at(side, line, lane);
      if (u) {
        fell(u, firePct(u, lane, fresh, chain), event);
        if (u.n > 0) { u.burn = Math.max(u.burn || 0, K.burnTurns); if (fresh && beast(u) && !u.giant) u.stun = true; }
      }
      return f;
    }
    /** 불이 번질 길을 미리 본다 — 계략 패의 예상과 자동 지휘가 함께 쓴다. */
    function firePath(lane) {
      var u = front(lane); if (!u) return [];
      var path = [{ side: 'en', line: u.line, lane: lane }], seen = {}, cur = path[0];
      seen[key('en', u.line, lane)] = 1;
      for (var i = 0; i < 2; i++) {
        var n = downwind(cur);
        if (!n || seen[key(n.side, n.line, n.lane)] || !canBurn(n.side, n.line, n.lane)) break;
        seen[key(n.side, n.line, n.lane)] = 1; path.push(n); cur = n;
      }
      return path;
    }
    function fireLane(lane) {
      var u = front(lane), out = { lane: lane, ok: false, grade: 'none', note: '', est: 0, risk: 0 };
      if (!u) { out.note = '적이 없다'; return out; }
      if (field.feat[lane] === 'stream') { out.note = '물가라 불이 붙지 않는다'; return out; }
      if (st.wet.en[lane]) { out.note = '젖어서 불이 붙지 않는다'; return out; }
      if (st.burnt[key('en', u.line, lane)]) { out.note = '이미 탄 자리'; return out; }
      out.ok = true;
      firePath(lane).forEach(function (t, i) {
        var v = at(t.side, t.line, t.lane); if (!v) return;
        var n = v.n * firePct(v, lane, !i, !i && chained(v)) + v.n0 * K.burn * K.burnTurns;
        if (t.side === 'en') out.est += n; else out.risk += n;
      });
      var woods = field.feat[lane] === 'woods', w = field.wind;
      out.grade = out.risk > 0 ? 'risk' : woods || (w !== 'calm' && firePath(lane).length > 1 && out.est > u.n * .3) ? 'best' : 'good';
      out.note = (woods ? '숲 — 세고 오래 탄다' : beast(u) ? '짐승은 불에 날뛴다' : WIND[w] + ' — ' + WIND_NOTE[w]) +
        (out.risk > 0 ? ' · 우리 부대까지 번진다' : '');
      if (chained(u)) out.note = '연환계 · ' + out.note;
      return out;
    }
    function floodTargets(level) {
      if (streamLane < 0) return [];
      var list = troops(streamLane).map(function (u) { return { u: u, k: 1, stun: true }; });
      if (level >= 2) [streamLane - 1, streamLane + 1].forEach(function (ln) {
        var u = ln >= 0 && ln <= 2 && front(ln);
        if (u) list.push({ u: u, k: P.flood.side, stun: level >= 3 });
      });
      return list;
    }
    function floodPct(u, level, k) {
      return P.flood.hit[level - 1] * k * (field.weather === 'rain' ? P.flood.rain : 1) * st.wit * tough(u) * (chained(u) ? P.chain : 1);
    }
    function rockLane(lane) {
      var u = front(lane), out = { lane: lane, ok: false, grade: 'none', note: '', est: 0 };
      if (field.feat[lane] !== 'hill') { out.note = '언덕이 없다'; return out; }
      if (field.hillSide[lane] !== 'me') { out.note = '적이 차지한 언덕'; return out; }
      if (st.rock[lane]) { out.note = '돌을 다 썼다'; return out; }
      if (!u) { out.note = '적이 없다'; return out; }
      out.ok = true; out.grade = 'best'; out.est = u.n * P.rock.hit * st.wit * tough(u) * (chained(u) ? P.chain : 1);
      out.note = (chained(u) ? '연환계 · ' : '') + '앞 부대를 치고 묶는다';
      return out;
    }
    function lureLane(lane) {
      var u = front(lane), out = { lane: lane, ok: !!u && !u.lured, grade: 'good', note: '', est: 0 };
      if (!u) { out.note = '적이 없다'; out.grade = 'none'; }
      else if (u.lured) { out.note = '이미 끌려 나왔다'; out.grade = 'none'; }
      else { out.est = u.n * .08 * (u.pow || 1); out.note = c.name(u) + ' ' + u.n + '명 — 받는 피해 ×' + P.lure.taken + ' · 공격 ×' + P.lure.dealt; }
      return out;
    }
    /** 계략 패 일곱 장의 지금 상태. lanes는 줄을 고르는 계략만 채운다. */
    b.ployOptions = function () {
      var rain = field.weather === 'rain';
      return LIST.map(function (p) {
        var o = { id: p.id, name: p.name, mark: p.mark, tip: p.tip, lane: p.lane, cost: P[p.id].cost, ok: true, why: '', note: '', lanes: null, label: p.name };
        if (p.id === 'fire') {
          if (rain) { o.ok = false; o.why = '비에 젖어 불이 붙지 않는다'; }
          else if (!fuel) { o.ok = false; o.why = '탈 것이 없는 땅'; }
          else { o.lanes = [0, 1, 2].map(fireLane); o.note = WIND[field.wind] + (fuel >= 1.2 ? ' · 잘 타는 땅' : fuel <= .5 ? ' · 잘 안 타는 땅' : ''); }
        } else if (p.id === 'flood') {
          o.streamLane = streamLane; o.level = st.water;
          if (streamLane < 0) { o.ok = false; o.why = '물길이 없다'; }
          else if (st.water < 1) { o.ok = false; o.why = '둑에 물이 차는 중'; }
          else if (!troops(streamLane).length) { o.ok = false; o.why = '개울 줄에 적이 없다'; }
          else {
            o.label = '수계 ' + st.water + '단';
            o.est = U.sum(floodTargets(st.water), function (t) { return t.u.n * floodPct(t.u, st.water, t.k); });
            o.note = LANE[streamLane] + (st.water < P.flood.hit.length ? ' · 기다리면 더 세진다' : ' · 물이 가득 찼다') + (rain ? ' · 비로 불어남' : '');
          }
        } else if (p.id === 'rock') {
          o.lanes = [0, 1, 2].map(rockLane);
          if (field.feat.indexOf('hill') < 0) { o.ok = false; o.why = '언덕이 없다'; }
        } else if (p.id === 'lure') o.lanes = [0, 1, 2].map(lureLane);
        else if (p.id === 'cheer') {
          o.note = '사기 +' + P.cheer.gauge + ' · 공격 ×' + P.cheer.atk;
          if (!alive(mine).some(function (u) { return u.skill; })) { o.ok = false; o.why = '특기를 가진 부대장이 없다'; }
        } else if (p.id === 'ring') {
          o.lanes = [0, 1, 2].map(ringLane);
          var most = Math.max.apply(null, o.lanes.map(function (l) { return l.level; }));
          if (most) o.label = '포위 ' + most + '면';
        } else if (p.id === 'aim') o.lanes = [0, 1, 2].map(aimLane);
        if (o.ok && o.lanes && !o.lanes.some(function (l) { return l.ok; })) { o.ok = false; o.why = o.lanes.map(function (l) { return l.note; }).filter(Boolean)[0] || '쓸 곳이 없다'; }
        if (o.ok && o.cost > st.pts) { o.ok = false; o.short = true; o.why = '군령이 모자라다 (' + st.pts + '/' + o.cost + ')'; }
        return o;
      });
    };
    /** 이번 차례에 쓸 계략을 정한다. id가 없으면 취소. */
    b.orderPloy = function (id, lane) {
      if (!id) { st.order = null; return true; }
      if (b.result || c.outcome()) return false;
      var o = b.ployOptions().find(function (x) { return x.id === id; });
      if (!o || !o.ok) return false;
      if (o.lanes) {
        if (lane == null) { var best = o.lanes.filter(function (l) { return l.ok; }); if (best.length !== 1) return false; lane = best[0].lane; }
        if (!o.lanes[lane] || !o.lanes[lane].ok) return false;
      }
      st.order = { id: id, lane: o.lanes ? lane : null };
      return true;
    };
    /** 자동 지휘 — smart는 예상 전과가 가장 큰 계략, random은 아무 계략이나. */
    function pick(mode) {
      var opts = b.ployOptions().filter(function (o) { return o.ok; }), cand = [];
      opts.forEach(function (o) {
        if (o.lanes) o.lanes.forEach(function (l) { if (l.ok) cand.push({ id: o.id, lane: l.lane, cost: o.cost, est: l.est, risk: l.risk || 0, grade: l.grade }); });
        else cand.push({ id: o.id, lane: null, cost: o.cost, est: o.est || 0, risk: 0, level: o.level });
      });
      if (!cand.length) return null;
      if (mode === 'random') return U.chance(.75) ? U.pick(cand) : null;
      var foeN = c.sum(foes), losing = c.sum(mine) < c.party * .65;
      cand.forEach(function (x) {
        if (x.id === 'fire') x.score = x.est - x.risk * 1.6;
        else if (x.id === 'rock') x.score = x.est * 1.4 + .6;
        else if (x.id === 'flood') x.score = x.est * (x.level >= 2 || losing ? 1.5 : .7);   // 1단이면 한 차례 더 가두는 쪽을 먼저 본다
        else if (x.id === 'lure') x.score = x.est;
        else if (x.id === 'ring') x.score = x.est * (x.grade === 'best' ? 1.25 : .8);
        else if (x.id === 'aim') x.score = x.grade === 'best' ? x.est : x.est * .6 - .5;      // 쓰러뜨릴 만할 때 먼저 쓴다
        else x.score = st.pts >= st.max - 1 ? .4 : -1;
      });
      cand.sort(function (a, z) { return z.score - a.score; });
      return cand[0].score > 0 ? cand[0] : null;
    }
    b.pickPloy = pick;
    function spend(id, cost) { st.pts -= cost; st.used[id] = (st.used[id] || 0) + 1; st.cast++; }
    /** 부대 공격에 앞서 이번 차례의 계략을 편다. 연출이 끝난 뒤 피해를 준다. */
    async function run(event) {
      var o = st.order || (b.autoPloy ? pick(b.autoPloy) : null);
      st.order = null;
      if (!o || c.outcome()) return;
      var opt = b.ployOptions().find(function (x) { return x.id === o.id; });
      if (!opt || !opt.ok || (opt.lanes && !(opt.lanes[o.lane] && opt.lanes[o.lane].ok))) return;
      var show = event.ploy || function () {}, before = st.kills, info;
      if (o.id === 'fire') {
        var u = front(o.lane), chain = chained(u);
        info = { id: 'fire', lane: o.lane, target: u, tiles: [{ side: 'en', line: u.line, lane: o.lane }], chain: chain, wind: field.wind, woods: field.feat[o.lane] === 'woods' };
        spend('fire', opt.cost); await show(info);
        if (event.cancelled && event.cancelled()) return;
        ignite('en', u.line, o.lane, true, chain, event);
      } else if (o.id === 'flood') {
        var level = st.water, hit = floodTargets(level);
        info = { id: 'flood', lane: streamLane, level: level, targets: hit.map(function (t) { return t.u; }), chain: hit.some(function (t) { return chained(t.u); }) };
        spend('flood', opt.cost); st.water = -1;   // 차례 끝에 0단이 되고 그다음 차례부터 다시 찬다
        var wide = level >= 3 ? [0, 1, 2] : [streamLane];
        var out = st.fire.filter(function (f) { return wide.indexOf(f.lane) >= 0; });
        info.doused = out.length;
        await show(info);
        if (event.cancelled && event.cancelled()) return;
        st.fire = st.fire.filter(function (f) { return out.indexOf(f) < 0; });
        hit.forEach(function (t) {
          if (t.u.n <= 0) return;
          fell(t.u, floodPct(t.u, level, t.k), event);
          if (t.stun && t.u.n > 0) t.u.stun = true;
          if (t.u.burn) t.u.burn = 0;
        });
        wide.forEach(function (ln) {
          st.wet.en[ln] = P.flood.wet;
          mine.concat(foes).forEach(function (v) { if (v.lane === ln && !v.leader) v.burn = 0; });
        });
      } else if (o.id === 'rock') {
        var r = front(o.lane), back = at('en', r.line + 1, o.lane), linked = chained(r);
        info = { id: 'rock', lane: o.lane, target: r, back: back, chain: linked };
        spend('rock', opt.cost); st.rock[o.lane] = 1; await show(info);
        if (event.cancelled && event.cancelled()) return;
        fell(r, P.rock.hit * st.wit * tough(r) * (linked ? P.chain : 1), event);
        if (r.n > 0) r.stun = true;
        if (back) fell(back, P.rock.back * st.wit * tough(back), event);
      } else if (o.id === 'lure') {
        var l = front(o.lane);
        spend('lure', opt.cost); await show({ id: 'lure', lane: o.lane, target: l });
        l.lured = P.lure.turns; b.focus = l; st.hits++;
      } else if (o.id === 'cheer') {
        spend('cheer', opt.cost); await show({ id: 'cheer' });
        alive(mine).forEach(function (v) { if (v.skill) v.g = Math.min(v.skill.cost, (v.g || 0) + P.cheer.gauge); });
        b.rally = Math.max(b.rally || 1, P.cheer.atk); st.hits++;
      } else if (o.id === 'ring') {
        var t = front(o.lane), env = ringOf(o.lane), tied = chained(t);
        info = { id: 'ring', lane: o.lane, target: t, level: env.length, chain: tied,
          strikers: env.map(function (s) { return s.u; }), sides: env.map(function (s) { return s.from; }) };
        spend('ring', opt.cost); await show(info);
        if (event.cancelled && event.cancelled()) return;
        t.ringed = P.ring.turns; t.ringLevel = env.length; b.focus = t; st.hits++;
        // 에워싼 부대들이 곧바로 옆과 뒤를 친다 (제 차례의 공격은 따로 남는다)
        for (var e = 0; e < env.length && t.n > 0 && !c.outcome(); e++) {
          if (env[e].u.n <= 0) continue;
          var was = t.n;
          await c.attack(env[e].u, [t], P.ring.strike * K.normalAttack.me, event, 'flank');
          st.kills += was - t.n;
          if (event.cancelled && event.cancelled()) return;
        }
        before = st.kills;
      } else if (o.id === 'aim') {
        var m = front(o.lane);
        spend('aim', opt.cost);
        await show({ id: 'aim', lane: o.lane, target: m, shooters: ours(function (v) { return shoots(v) || group(v) === 'cav'; }) });
        if (event.cancelled && event.cancelled()) return;
        st.aim = b.aim = m; b.aimLane = o.lane; b.focus = m; st.hits++;
      }
      if (st.kills > before) st.hits++;
      if (event.refresh) event.refresh();
    }
    /** 차례 끝: 불이 번지고, 타는 칸의 부대는 계속 화상을 입는다. 둑에 물이 차고 군령이 돌아온다. */
    async function after(event) {
      // 일점사로 그 차례 안에 그 줄을 뚫었으면(그 줄에 적 부대가 남지 않았으면) 군령을 돌려받는다
      if (st.aim && P.aim.refund && !alive(foes).some(function (u) { return !u.leader && u.lane === b.aimLane; }) && st.aim.n <= 0) {
        st.pts = Math.min(st.max, st.pts + P.aim.refund); st.refunds++;
        if (event.ploy) await event.ploy({ id: 'aimDone', target: st.aim, lane: b.aimLane, refund: P.aim.refund });
      }
      st.aim = b.aim = b.aimLane = null;
      if (st.fire.length) {
        var grown = [];
        st.fire.slice().forEach(function (f) {
          var n = downwind(f);
          if (!n || !canBurn(n.side, n.line, n.lane)) return;
          var g = ignite(n.side, n.line, n.lane, false, false, event);
          if (g) grown.push(g);
        });
        if (grown.length && event.ploy) await event.ploy({ id: 'spread', tiles: grown, wind: field.wind, back: grown.some(function (f) { return f.side === 'me'; }) });
        st.fire.forEach(function (f) {
          var u = at(f.side, f.line, f.lane);
          if (u && grown.indexOf(f) < 0) u.burn = Math.max(u.burn || 0, 1);
        });
      }
    }
    function endTurn() {
      st.fire.forEach(function (f) { f.t--; });
      st.fire = st.fire.filter(function (f) { return f.t > 0; });
      ['en', 'me'].forEach(function (s) { st.wet[s] = st.wet[s].map(function (v) { return Math.max(0, v - 1); }); });
      mine.concat(foes).forEach(function (u) { if (u.lured) u.lured--; if (u.ringed && !--u.ringed) u.ringLevel = 0; });
      st.aim = b.aim = b.aimLane = null;
      if (streamLane >= 0) st.water = Math.min(P.flood.hit.length, st.water + 1);
      st.pts = Math.min(st.max, st.pts + P.turn);
    }
    /** 차례 처음: 끌려 나온 적에게 다시 공격을 모은다. */
    function before() {
      var l = !b.focus && alive(foes).find(function (u) { return u.lured || u.ringed; });
      if (l) b.focus = l;
    }
    /** 피해 배수 — 유인된 적, 젖은 줄에서 쏘는 적의 화약 무기 */
    function factor(a, d) {
      var k = 1;
      if (d.lured) k *= P.lure.taken;
      if (a.lured) k *= P.lure.dealt;
      if (d.ringed) k *= ringTaken(d, d.ringLevel || 1);
      if (a.ringed) k *= P.ring.dealt;
      if (a.side === 'me' && b.aim === d) k *= 1 + ((shoots(a) || group(a) === 'cav' ? P.aim.hit : P.aim.melee) - 1) * tough(d);
      if (a.side === 'en' && a.burn) k *= P.fire.panic;
      if (a.side === 'en' && st.wet.en[a.lane] && !a.leader && (a.look === 'musket' || a.look === 'cannon' || a.weapon === 'gun' || a.cls === 'art')) k *= P.flood.wetGun;
      return k;
    }
    /** 제갈량의 「동남풍」은 바람을 적진 쪽으로 돌린다. */
    function skill(u, s, event) {
      if (u.side === 'me' && s.name === '동남풍' && field.wind !== 'tail') {
        field.wind = 'tail';
        if (event.ploy) return event.ploy({ id: 'wind', wind: 'tail' });
      }
    }
    /** 전공: 잃은 대원이 적을수록 별이 는다. 계략이 통한 판은 별에 따라 금화를 더 받는다. */
    function merit(result, win, skip, party) {
      if (!win || skip) return;
      var share = result.fallen / Math.max(1, party), m = P.merit;
      var stars = 1 + (share <= m.loss[1] ? 1 : 0) + (share <= m.loss[0] ? 1 : 0);
      result.merit = { stars: stars, ploys: st.hits, kills: st.kills, bonus: 0 };
      var sp = result.spoils;
      if (st.hits && sp && sp.gold && m.gold[stars - 1]) {
        var bonus = Math.round((sp.gold - (sp.sale || 0) - (sp.loot || 0)) * m.gold[stars - 1]);
        sp.merit = bonus; sp.gold += bonus; result.merit.bonus = bonus;
        G.Game.state.player.gold += bonus;
      }
    }
    return { run: run, after: after, before: before, endTurn: endTurn, factor: factor, skill: skill, merit: merit,
      front: front, firePath: firePath, floodTargets: floodTargets, streamLane: streamLane, ringOf: ringOf };
  }

  G.LANDWAR_PLOYS = { LIST: LIST, BY: BY, WIND: WIND, WIND_NOTE: WIND_NOTE, LANE: LANE };
  G.LandPloys = { attach: attach, pickWind: pickWind, addWater: addWater };
})(window.G = window.G || {});
