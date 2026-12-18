/* 유럽 나라들 사이의 관계 (G.Rel) — 자료 js/data/relations.js(나라·역사 관계) · js/data/releevents.js(역사 사건). 2026-10-17
   ■ 관계 = 역사에 맞춘 기본값(G.RELATIONS.pairs) + 사건이 바꾼 값(state.rel.mod, 기한이 있다). −100 ~ 100.
     갈래: 동맹(60↑) · 우호(25↑) · 보통 · 냉랭(−25↓) · 전쟁(−60↓)
   ■ 제독의 나라(포르투갈·에스파냐)와 그 항구 주인 나라의 관계가
     · 전쟁이면: 그 나라 교역소가 문을 닫고(사고팔 수 없다), 그 나라 군함이 바다에서 덤빈다(쳐도 악명이 오르지 않는다)
     · 냉랭하면: 교역소 값이 손해(사는 값 +8%, 파는 값 −8%)
     · 우호·동맹이면: 교역이 활발 — 5%·10% 싸게 사고 비싸게 판다
   ■ 다른 나라끼리 전쟁이면 달마다 해전 소식이 들린다. 갈래가 바뀌면(전쟁이 벌어지거나 끝나면) 소식으로 알린다.
   ■ 역사 사건(이베리아 두 왕실의 혼인·향료 제도 다툼, 십자군·교황청·오스만의 일): 그날이 되면 소식과 함께 관계가 바뀐다.
     십자군 호소는 교황의 사절이 제독을 찾아와 기부를 청하고(사교 명성·교황의 신뢰), 레판토처럼 큰 해전은 그 바다로 가면 함께 싸울 수 있다.
   ■ 큰 해전(G.Rel.greatBattle): 우리 편 함대(allies)와 함께 싸운다 — 무적함대(js/systems/tudor.js)·레판토가 쓴다.
   ■ 저장: state.rel = {mod: {'키|키': {v, until, why}}, tier: {'키|키': 갈래}, seen: {사건 id: 1}, pend: [사절], battle: {id: 'won'|'lost'|…}, seaLog: {'키|키': 해전 소식을 일지에 적은 해}} — 옛 저장에는 없다(쓸 때 만든다) */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var RL = G.Rel = {};
  function S() { return G.Game && G.Game.state; }
  function D() { return G.RELATIONS; }
  function B() { return G.BALANCE.relations; }
  function st() { var s = S(); if (!s) return null; var r = s.rel || (s.rel = {}); ['mod', 'tier', 'seen', 'battle'].forEach(function (k) { if (!r[k]) r[k] = {}; }); if (!r.pend) r.pend = []; return r; }
  function dn(d) { return d.y * 10000 + (d.m || 1) * 100 + (d.d || 1); }
  function today() { return dn(S().date); }
  function key(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  RL.key = key;

  // ================================================================ 나라
  /** 나라 이름(도시 주인·배의 나라) → 나라 열쇠 (유럽의 큰 나라가 아니면 null) */
  RL.power = function (name) { return name ? (D().alias[name] || (D().powers[name] ? name : null)) : null; };
  RL.name = function (k) { var p = D().powers[k]; if (!p) return k; if (k === 'ES' && S() && S().date.y < 1516) return '카스티야'; return p.name; };
  /** 그 해에 있는 나라들 */
  RL.powers = function (y) { y = y || S().date.y; return D().order.filter(function (k) { var p = D().powers[k]; return (!p.from || y >= p.from) && (!p.to || y < p.to); }); };
  /** 제독의 나라 */
  RL.mine = function () {
    var s = S(); if (!s || !s.player) return null;
    var N = R.myNation ? R.myNation() : null;   // 만든 제독: 그 나라의 열쇠 (잉글랜드 EN · 네덜란드 NL · 오스만 OT) — 조선은 유럽 외교 밖(null)
    if (N) return N.rel || null;
    return s.player.nation === 'ES' ? 'ES' : 'PT';
  };
  /** 도시 주인의 나라 열쇠 */
  RL.cityPower = function (c) { return c ? RL.power(R.cityOwner(c)) : null; };

  // ================================================================ 관계
  function dateKey(n) { return n < 10000 ? n * 10000 + 101 : n; }
  // 자료의 끝(1700년): 마지막 기간이 이 해에 끝나면 「자료가 여기까지」라는 뜻이라 그 뒤로도 이어진다 —
  // 예전에는 1700년 1월 1일 하루에 전쟁 여러 쌍이 한꺼번에 기본값으로 돌아가 휴전 소식이 몰렸다 (QA 2026-12-05)
  var DATA_END = 1700;
  function base(a, b, day) {
    var w = D().pairs[a + '|' + b] || D().pairs[b + '|' + a];
    if (w) for (var i = 0; i < w.length; i++) {
      var end = (i === w.length - 1 && w[i][1] === DATA_END) ? 99999999 : dateKey(w[i][1]);
      if (day >= dateKey(w[i][0]) && day < end) return { v: w[i][2], why: w[i][3] || '' };
    }
    var C = D().christian;
    if ((a === 'OT' && C.indexOf(b) >= 0) || (b === 'OT' && C.indexOf(a) >= 0)) return { v: -35, why: '십자가와 초승달' };
    return { v: 0, why: '' };
  }
  /** 두 나라의 관계 {v, why, tier, event} */
  RL.get = function (a, b) {
    if (!a || !b) return null;
    if (a === b) return { v: 100, why: '같은 나라', tier: 'ally' };
    var s = S(), r = s ? st() : null, m = r && r.mod[key(a, b)];
    var x = base(a, b, s ? today() : 14800101);
    if (m && (!m.until || m.until === DATA_END * 10000 + 101 || today() < m.until)) x = { v: m.v, why: m.why || x.why, event: true };   // 1700년까지 = 자료의 끝까지 (옛 저장도)
    x.tier = RL.tier(x.v);
    return x;
  };
  RL.value = function (a, b) { var x = RL.get(a, b); return x ? x.v : 0; };
  RL.tier = function (v) { var t = B().tiers; return v >= t[0] ? 'ally' : v >= t[1] ? 'friend' : v > t[2] ? 'neutral' : v > t[3] ? 'cold' : 'war'; };
  RL.TIER = { ally: '동맹', friend: '우호', neutral: '보통', cold: '냉랭', war: '전쟁' };
  RL.atWar = function (a, b) { return RL.tier(RL.value(a, b)) === 'war' && a !== b; };
  /** 사건이 관계를 바꾼다: v(값), until(해 — 그해 1월 1일까지, 없으면 계속), why */
  RL.set = function (a, b, v, until, why) {
    var r = st(); if (!r) return;
    r.mod[key(a, b)] = { v: v, until: until ? (until > 99999 ? until : until * 10000 + 101) : 0, why: why || '' };
  };
  /** 이 나라(이름)가 제독의 나라와 전쟁 중인가 */
  RL.atWarWithMe = function (nation) { var k = RL.power(nation), me = RL.mine(); return !!(k && me && k !== me && RL.atWar(me, k)); };

  // ================================================================ 교역
  function foreignRelation(c, me, owner) {
    var k = RL.power(owner);
    return k && me && k !== me && !R.isHomeNation(c, owner) ? RL.get(me, k) : null;
  }
  RL.isAlliedPort = function (c) {
    if (!c || !c.port || !R.cityExists(c)) return false;
    var x = foreignRelation(c, RL.mine(), R.cityOwner(c));
    return !!(x && x.tier === 'ally');
  };
  var portCountCache;
  RL.portProgress = function () {
    var s = S(), r = st(), me = RL.mine(), allies = RL.powers().filter(function (k) { return me && k !== me && RL.get(me, k).tier === 'ally'; });
    var conquests = s.conquests || {}, owners = s.owners || {};
    var key0 = [me, allies.join(','), s.date.y, s.date.m, s.date.y === 1521 && s.date.m === 8 && s.date.d >= 13,
      G.CITY_DATA.length, Object.keys(conquests).map(function (k) { return k + ':' + conquests[k].owner; }).join(','), Object.keys(owners).map(function (k) { return k + ':' + owners[k]; }).join(',')].join('|');
    if (!portCountCache || portCountCache.state !== s || portCountCache.key !== key0) {
      var count = allies.length ? G.CITY_DATA.filter(RL.isAlliedPort).length : 0;
      portCountCache = { state: s, key: key0, count: count };
    }
    var p = r.ports || (r.ports = { best: 0, date: null });
    if (portCountCache.count > p.best) { p.best = portCountCache.count; p.date = today(); }
    return { count: portCountCache.count, best: p.best, date: p.date };
  };
  /** 이 도시의 교역소가 제독의 나라에 문을 닫았나 */
  RL.embargo = function (c) { var k = RL.cityPower(c), me = RL.mine(); return !!(k && me && k !== me && RL.atWar(me, k)); };

  // ================================================================ 이슬람 세력과의 싸움 (2026-11-11 사용자 요청 — 베타 피드백 「그라나다·이슬람 함대만 쳤는데 악명 71로 고향에서 입항 거부」)
  //   기독교 나라의 제독이 이슬람 세력의 배와 싸우면 해적질이 아니라 무훈으로 본다 — 악명이 적게 붙고, 군함을 꺾으면 전투 명성이 조금 더 붙는다.
  //   조정값: G.BALANCE.faithFoe (js/data/base.js). 큰 해전(레판토 …)은 원래대로 악명 없이 그 해전의 명성(G.Rel.afterBattle)만 받는다.
  var faithMap = { y: null, m: null };
  /** 이슬람 세력의 나라인가: faithFoe.nations에 있거나, 그해 다스리는 도시가 절반 넘게 이슬람(c.rel 'I')인 나라 */
  RL.faithFoe = function (nation) {
    var K = G.BALANCE && G.BALANCE.faithFoe, s = S(); if (!K || !nation || !s || !s.date) return false;
    var me = RL.mine(); if (!me || D().christian.indexOf(me) < 0) return false;
    if ((K.nations || []).indexOf(nation) >= 0) return true;
    if (faithMap.y !== s.date.y) {
      var m = {};
      (G.CITY_DATA || []).forEach(function (c) { if (!c) return; var o = R.cityOwner(c); if (!o) return; var k = m[o] || (m[o] = [0, 0]); k[1]++; if (c.rel === 'I') k[0]++; });
      faithMap = { y: s.date.y, m: m };
    }
    var v = faithMap.m[nation]; return !!(v && v[0] * 2 > v[1]);
  };
  /** 싸움으로 붙는 악명 — when: 'attack'(먼저 공격했다) · 'win'(이겼다), base: 보통 값. 이슬람 세력의 배면 faithFoe[when][배 갈래]로 줄인다 */
  RL.fightNotoriety = function (npc, when, base) {
    var K = G.BALANCE && G.BALANCE.faithFoe, t = K && K[when];
    if (!t || !npc || npc.kind === 'pirate' || !RL.faithFoe(npc.nation)) return base;
    var v = t[npc.kind]; return v == null ? base : Math.min(base, v);
  };
  /** 이슬람 세력의 함대를 꺾었을 때 더 받는 전투 명성 (큰 해전은 제 몫의 명성이 따로 있어 0) */
  RL.faithFame = function (npc) {
    var K = G.BALANCE && G.BALANCE.faithFoe; if (!K || !K.winFame || !npc || npc.great || !RL.faithFoe(npc.nation)) return 0;
    return K.winFame[npc.kind] || 0;
  };
  /** 교역소 값의 배수: kind 'buy' | 'sell' */
  RL.priceK = function (c, kind) {
    if (!c) return 1;
    var x = foreignRelation(c, RL.mine(), R.cityOwner(c)); if (!x) return 1;
    var t = x.tier, T = B().trade, d = t === 'ally' ? T.ally : t === 'friend' ? T.friend : t === 'cold' || t === 'war' ? T.cold : 0;
    return kind === 'buy' ? 1 - d : 1 + d;
  };
  /** 교역소 안내 줄 (없으면 '') */
  RL.tradeNote = function (c) {
    if (!c) return '';
    var owner = R.cityOwner(c), k = RL.power(owner), me = RL.mine(), x = foreignRelation(c, me, owner); if (!x) return '';
    var nm = RL.name(k), my = RL.name(me), T = B().trade;
    if (x.tier === 'war') return '<div class="warn-text" style="margin-top:6px">' + my + U.jx(my, '과/와') + ' ' + nm + U.jx(nm, '은/는') + ' 전쟁 중 — 교역소가 문을 닫았습니다.</div>';
    if (x.tier === 'cold') return '<div class="warn-text" style="margin-top:6px">' + nm + U.jx(nm, '과/와') + '의 사이가 냉랭해 ' + Math.round(-T.cold * 100) + '% 손해를 보고 거래합니다.' + (x.why ? ' (' + U.esc(x.why) + ')' : '') + '</div>';
    if (x.tier === 'friend' || x.tier === 'ally') return '<div class="good-text" style="margin-top:6px">' + nm + U.jx(nm, '과/와') + ' ' + RL.TIER[x.tier] + ' 관계 — 교역이 활발해 ' + Math.round((x.tier === 'ally' ? T.ally : T.friend) * 100) + '% 싸게 사고 비싸게 팝니다.' + (x.why ? ' (' + U.esc(x.why) + ')' : '') + '</div>';
    return '';
  };
  function hookTrade() {
    var T = G.Scenes && G.Scenes.city && G.Scenes.city.B && G.Scenes.city.B.trade; if (!T || T._rel) return;
    T._rel = true;
    ['buy', 'sell'].forEach(function (k) {
      var f = T[k];
      T[k] = async function (c) {
        if (RL.embargo(c)) {
          var nm = RL.name(RL.cityPower(c)), my = RL.name(RL.mine());
          await UI.say('미안하오만 ' + my + U.jx(my, '과/와') + ' 우리 ' + nm + U.jx(nm, '은/는') + ' 지금 전쟁 중이오. 적국 사람과 거래했다가는 내 목이 날아가오. 돌아가시오.',
            { name: '교역소 주인', portrait: G.Art.withImg(G.Art.npcSpec('trade' + c.id, 'merchant', G.Img.folkStyle(c)), G.Img.chain.npc('trader', c)), lang: 3 });
          return;
        }
        return f.apply(this, arguments);
      };
    });
    var menu = T.menu;
    T.menu = function (c) {
      var items = menu.apply(this, arguments);
      if (RL.embargo(c)) items.forEach(function (it) { if (it && (it.label === '구입' || it.label === '매각')) { it.sub = '전쟁 — 교역 금지'; it.dim = true; } });
      return items;
    };
  }

  // ================================================================ 바다: 전쟁 중인 나라의 군함
  function hookSea() {
    var SF = G.SeaFolk;
    if (SF && !SF._rel) {
      SF._rel = true;
      var dec = SF.decorate;
      SF.decorate = function (n) {
        var r = dec.apply(this, arguments);
        if (n && n.kind === 'navy' && n.nation && B().warNavyK && RL.atWarWithMe(n.nation)) { n.hostile = true; n.war = true; }
        return r;
      };
    }
    var CT = G.Court;
    if (CT && !CT._relLaw) {
      CT._relLaw = true;
      var law = CT.lawful;
      CT.lawful = function (npc) { return law.apply(this, arguments) || !!(npc && npc.kind !== 'pirate' && npc.nation && RL.atWarWithMe(npc.nation)); };
    }
  }
  /** 바다에서 마주친 적국 함대의 말 */
  RL.encounterText = function (n) {
    var k = RL.power(n.nation), me = RL.mine(); if (!k || !me) return null;
    var x = RL.get(me, k);
    return '제독! ' + n.nation + ' 군함 ' + n.n + '척이 우리 깃발을 보고 달려듭니다! ' + RL.name(me) + U.jx(RL.name(me), '과/와') + ' ' + n.nation + U.jx(n.nation, '은/는') + ' 전쟁 중입니다.' + (x.why ? ' (' + x.why + ')' : '');
  };

  // ================================================================ 날마다·달마다
  /** 하루 (js/systems/world.js): 역사 사건, 관계 갈래의 바뀜. 알림 [{icon, text, history}] */
  RL.daily = function () {
    var s = S(), out = [], r = st(); if (!r) return out;
    hookTrade(); hookSea();
    var t = today();
    // 역사 사건
    (G.REL_EVENTS || []).forEach(function (e) {
      if (r.seen[e.id]) return;
      var at = dn({ y: e.y, m: e.m, d: e.d });
      if (t < at) return;
      r.seen[e.id] = 1;
      var fresh = freshCourt(e);   // 오래전 일은 관계에만 반영한다
      (e.mods || []).forEach(function (m) { RL.set(m[0], m[1], m[2], m[3], m[4] || e.title); });
      if (!eventAllowed(e)) return;   // 세계의 외교 변화는 적용하되, 다른 믿음의 제독에게 십자군을 청하지 않는다.
      if (e.battle && t <= dn(e.battle.until)) r.pend.push(e.id);   // 큰 해전은 기한 안이면 늦게 시작한 판에서도 그 바다로 가면 싸울 수 있다
      if (!fresh) { r.told = r.told || {}; r.told[e.id] = 1; }   // 지난 일은 사절이 찾아오지 않는다
      if (!fresh || e.silent || (e.superseded && s.reform && s.reform.met && s.reform.solved)) return;
      var direct = (e.who || e.ask) && metNeed(e);
      if (!direct) out.push({ icon: e.img && G.Img && G.Img.has(e.img) ? { src: G.Img.src(e.img), icon: e.icon || 'scroll' } : e.icon || 'scroll', img: e.img, text: '【' + e.title + '】 ' + e.text, history: true, historyType: 'world' });   // 직접 전하러 오는 사건은 그때 들려준다
      else if (r.pend.indexOf(e.id) < 0) r.pend.push(e.id);
    });
    // 갈래가 바뀌면 알린다 (처음 볼 때는 적어만 둔다)
    var ps = RL.powers(), first = !r.tierInit;
    for (var i = 0; i < ps.length; i++) for (var j = i + 1; j < ps.length; j++) {
      var a = ps[i], b = ps[j], k = key(a, b), x = RL.get(a, b), old = r.tier[k];
      if (old === x.tier) continue;
      r.tier[k] = x.tier;
      if (first || !old) continue;
      // 연표에 따른 관계와 선택으로 달라진 관계를 구별한다.
      var historical = !x.event || (G.REL_EVENTS || []).some(function (ev) {
        return (ev.mods || []).some(function (mod) {
          return key(mod[0], mod[1]) === k && mod[2] === x.v && (mod[4] || ev.title) === x.why;
        });
      });
      if (x.tier === 'war') out.push({ icon: 'cannon', history: true, historyType: historical ? 'world' : 'changed', text: RL.name(a) + U.jx(RL.name(a), '과/와') + ' ' + RL.name(b) + (x.event ? '의 관계가 파국을 맞았다.' : ' 사이에 전쟁이 벌어졌다.') + (x.why ? ' — ' + x.why : '') + mineNote(a, b, 'war') });
      else if (old === 'war') out.push({ icon: 'handshake', history: true, historyType: historical ? 'world' : 'changed', text: RL.name(a) + U.jx(RL.name(a), '과/와') + ' ' + RL.name(b) + U.jx(RL.name(b), '이/가') + ' 싸움을 멈췄다.' + (x.why ? ' — ' + x.why : '') + mineNote(a, b, 'peace') });
      else if (x.tier === 'ally' && old !== 'ally') out.push({ icon: 'handshake', history: true, historyType: historical ? 'world' : 'changed', text: RL.name(a) + U.jx(RL.name(a), '과/와') + ' ' + RL.name(b) + U.jx(RL.name(b), '이/가') + ' 손을 잡았다.' + (x.why ? ' — ' + x.why : '') });
    }
    r.tierInit = 1;
    // 달마다: 전쟁 중인 나라들의 해전 소식 — 알림은 그대로, 항해 일지에는 나라 쌍마다 해마다 한 줄만 (r.seaLog = {'키|키': 적은 해}, 2026-10-23 QA 1:
    // 예전엔 달마다 적혀 일지 800줄의 절반을 채우고 제독의 일상 줄을 밀어냈다). 적은 줄도 「작은 소식」(minor)이라 넘칠 때 먼저 지운다 (js/systems/journal.js)
    if (s.date.d === 1) {
      var seaLog = r.seaLog || (r.seaLog = {});
      ps.forEach(function (a, i) { ps.slice(i + 1).forEach(function (b) {
        if (!RL.atWar(a, b) || !RL.seaWarOK(a, b) || !U.chance(B().seaWarMonth)) return;
        var sk = key(a, b), once = seaLog[sk] !== s.date.y;
        if (!once) return;   // 먼 바다의 해전 소식은 알림으로 띄우지 않는다 — 항해 일지에만 한 해 한 줄 (2026-11-23)
        seaLog[sk] = s.date.y;
        var txt = (U.pick(['{a} 함대와 {b} 함대가 {sea}에서 맞붙었다는 소식이 들려온다.', '{sea}에서 {a}의 군함이 {b}의 배를 쫓아 포를 쏘았다고 한다.', '{a}{과} {b}의 싸움이 바다로 번졌다 — {sea}에 화약 연기가 자욱하다고 한다.'])
          .replace('{a}', RL.name(a)).replace('{b}', RL.name(b)).replace('{과}', U.jx(RL.name(a), '과/와')).replace('{sea}', seaOf(a, b)));
        if (G.Journal && G.Journal.add && G.Journal.add(txt, 'B')) { var l = s.log && s.log[s.log.length - 1]; if (l) l.k = 'sea'; }   // 작은 소식: 넘칠 때 먼저 지운다
      }); });
    }
    return out;
  };
  function mineNote(a, b, kind) {
    var me = RL.mine(); if (a !== me && b !== me) return '';
    var o = a === me ? b : a;
    return kind === 'war' ? ' 이제 ' + RL.name(o) + '의 교역소는 우리와 거래하지 않고, 그 나라 군함이 덤빈다.' : ' ' + RL.name(o) + '의 교역소가 다시 문을 연다.';
  }
  var SEAS = { OT: '에게해', VE: '아드리아해', GE: '리구리아해', EN: '도버 해협', FR: '비스케이만', ES: '서지중해', PT: '대서양', DK: '외레순 해협', SW: '발트해', HAN: '발트해', NL: '북해', SC: '북해', PA: '티레니아해' };
  // 지중해 바다 이름 — 지중해에만 함대를 둔 나라(교황령 등)는 이 바다에서만 싸운다
  var MED = { '에게해': 1, '아드리아해': 1, '리구리아해': 1, '서지중해': 1, '티레니아해': 1 };
  function seaRule() { var w = B().seaWar || {}; return { no: w.noNavy || ['HU', 'PL', 'RU'], med: w.medOnly || [], medSea: w.medSea || [] }; }
  /** 두 나라가 바다에서 맞붙을 수 있나 — 해군이 없는 나라는 빠지고, 지중해 함대뿐인 나라는 지중해의 나라하고만 싸운다 */
  RL.seaWarOK = function (a, b) {
    var w = seaRule();
    if (w.no.indexOf(a) >= 0 || w.no.indexOf(b) >= 0) return false;
    if (S().date.y < 1516 && key(a, b) === 'ES|OT') return false;
    if ((w.med.indexOf(a) >= 0 || w.med.indexOf(b) >= 0) && (w.medSea.indexOf(a) < 0 || w.medSea.indexOf(b) < 0)) return false;
    return true;
  };
  function seaOf(a, b) {
    var w = seaRule(), sea = SEAS[b] || SEAS[a] || '먼바다';
    if (w.med.indexOf(a) >= 0 || w.med.indexOf(b) >= 0) {   // 교황령과 프랑스: 비스케이만이 아니라 지중해에서
      if (!MED[sea]) sea = [SEAS[a], SEAS[b]].filter(function (x) { return x && MED[x]; })[0] || '티레니아해';
    }
    return sea;
  }

  // ================================================================ 사절·큰 해전 (사건 중 제독에게 오는 것)
  function eventAllowed(e) {
    if (!e.need || !e.need.faith) return true;
    var s = S(), p = s && s.player, nation = p && G.NATIONS && G.NATIONS[p.nation];
    // 이야기 모드도 본래 국적을 쓴다. R.heroFaith는 이야기의 기존 규칙을 위해 그리스도교를 기본으로 돌려준다.
    var faith = nation ? nation.faith : R.heroFaith();
    return faith === e.need.faith;
  }
  function metNeed(e) {
    if (!e.need || !e.need.met) return true;
    return e.need.met.some(function (id) { var x = S().sponsors && S().sponsors[id]; return x && x.met; });
  }
  function freshCourt(e) {
    var age = U.dayIndex(S().date) - U.dayIndex({ y: e.y, m: e.m || 1, d: e.d || 1 });
    return age >= 0 && age <= G.BALANCE.courtNewsDays;
  }
  function courtHere(e) {
    var l = S().loc, c = l.mode === 'city' && G.CITY_DATA[l.city];
    return !!(c && (!(e.who && e.who.legate) || c.rel === 'C') && freshCourt(e) && metNeed(e));
  }
  RL.pending = function () {
    var s = S(), r = s && s.rel; if (!r || !r.pend || !r.pend.length) return false;
    r.pend = r.pend.filter(function (id) {
      var e = evOf(id);
      if (!e || !eventAllowed(e)) return false;
      var pendingBattle = e.battle && today() <= dn(e.battle.until);
      if (e.battle && !pendingBattle && r.battle && !r.battle[id]) r.battle[id] = 'missed';
      return pendingBattle || (e.who || e.ask) && !(r.told || {})[id] && freshCourt(e);
    });
    return r.pend.some(function (id) { var e = evOf(id); return ((e.who || e.ask) && !(r.told || {})[id] && courtHere(e)) || (e.battle && battleHere(e)); });
  };
  function evOf(id) { return (G.REL_EVENTS || []).filter(function (e) { return e.id === id; })[0] || null; }
  function battleHere(e) {
    var s = S(), l = s.loc, b = e.battle; if (!l || l.mode !== 'sea' || l.lon == null) return false;
    var t = today(); if (t > dn(b.until)) return false;
    return l.lon >= b.box[0] && l.lon <= b.box[1] && l.lat >= b.box[2] && l.lat <= b.box[3];
  }
  /** 도시에는 사절이 찾아오고, 맞는 바다에서는 큰 해전이 열린다 */
  RL.present = async function () {
    var s = S(), r = st(); if (!r || RL._busy) return false;
    RL._busy = true;
    try {
      var keep = [];
      while (r.pend.length) {
        var id = r.pend.shift(), e = evOf(id); if (!e || !eventAllowed(e)) continue;   // 옛 저장의 대기 중 사절·참전도 걸러 낸다.
        r.told = r.told || {};
        var waiting = (e.who || e.ask) && !r.told[id] && freshCourt(e);
        if (waiting && courtHere(e)) { waiting = false; r.told[id] = 1; await court(e); }
        if (e.battle) {
          if (today() > dn(e.battle.until)) { if (!r.battle[e.id]) r.battle[e.id] = 'missed'; if (waiting) keep.push(id); continue; }
          if (!battleHere(e)) { keep.push(id); continue; }
          await RL.greatBattle(e.battle, e);
        } else if (waiting) keep.push(id);
      }
      r.pend = keep;
    } catch (err) { console.error(err); }
    RL._busy = false;
    return true;
  };
  /** 말하는 사람: 왕녀·후원자(그 해의 주인)·교황의 사절 */
  RL.speaker = function (who) {
    if (!who) return {};
    if (who.hist && G.Hist) return G.Hist.speaker(who.hist);   // 큰 해전의 실제 인물 (js/data/histfigures.js)
    if (who.princess) {
      var pr = ((G.COURT && G.COURT.princesses) || []).filter(function (x) { return x.id === who.princess; })[0];
      if (pr) return { name: pr.name, portrait: G.Art.withImg(G.Art.npcSpec('pr:' + pr.id, 'noble', pr.style, 'f'), [pr.face]), half: [pr.half], lang: 3 };
    }
    if (who.sponsor && G.SPONSOR[who.sponsor] && G.Sponsor) { var sp = G.SPONSOR[who.sponsor]; if (G.Sponsor.present(sp)) { var o = G.Sponsor.face(sp); o.lang = 3; return o; } }
    if (who.mate && G.MATE[who.mate]) return { name: G.MATE[who.mate].name, portrait: G.Scenes.mateSpec(who.mate), half: G.Img.chain.mateHalf(who.mate), lang: 3 };
    if (who.legate) return G.Hist.speaker('papal_legate');
    if (who.name) return { name: who.name, portrait: G.Art.withImg(G.Art.npcSpec('rel:' + who.name, 'noble', 'it', 'm'), []), lang: 3 };
    return {};
  };
  /** 궁정의 소식: 그 사람이 직접 전하고, 청(축하 예물·십자군 기부)이 있으면 묻는다 */
  async function court(e) {
    var s = S(), p = s.player, who = RL.speaker(e.who || L0), a = e.ask;
    var tt = String(e.title).replace(/\s*\(\d{3,4}\)\s*$/, '');   // 「신성 동맹 (1571)」 → 「신성 동맹」 (대화창은 괄호 속 숫자를 알림으로 떼어 낸다)
    // 왕녀가 직접 전하는 혼인 소식: 이벤트 샷 (js/art/eventshot.js) — 혼례일 때만. 「귀부인들의 평화」 같은 다른 소식에 혼례 그림이 뜨던 것 (2026-10-26)
    var pr = e.who && e.who.princess && G.EventShot ? ((G.COURT && G.COURT.princesses) || []).filter(function (x) { return x.id === e.who.princess; })[0] : null;
    var pc = null;
    if (e.img && G.Img && G.Img.has(e.img) && G.FamEv && G.FamEv.showPic) {
      await G.Img.load(e.img);
      pc = G.FamEv.showPic({ img: e.img, title: tt });
    } else if (pr && (/혼례/.test(e.title) || e.icon === 'heart')) {
      pc = await G.EventShot.princess('royal_wedding', { realm: pr.realm, name: pr.name, title: tt, city: (function () { var r = G.COURT.realms[pr.realm], sp = r && r.sponsors && G.SPONSOR[r.sponsors[0]]; return sp ? G.CITY_DATA[sp.city] : null; })() });
    }
    try { await courtIn(e, s, p, who, a, tt); } finally { if (pc) await pc.stop(); }
  }
  async function courtIn(e, s, p, who, a, tt) {
    await UI.say('【' + tt + '】\f' + e.text, who);
    if (!a) return;
    await UI.say(a.text, who);
    var v = await UI.ask(tt + ' — 소지금 ' + U.num(p.gold) + '닢', [
      { label: (a.label || '예물을 바친다') + ' (금화 ' + U.num(a.gold) + '닢 · 사교 명성 +' + (G.Fame ? G.Fame.mul('so', a.so) : a.so) + (a.trust ? ' · 신뢰 +' + a.trust[1] : '') + ')', value: 'give', dis: p.gold < a.gold },
      { label: '정중히 사양한다', value: 'no' }], who);
    var soft = !!(e.who && e.who.princess);   // 왕녀는 공손한 말씨로 (2026-11-23 — 「그렇소? 하는 수 없지」)
    if (v === 'give' && p.gold >= a.gold) {
      p.gold -= a.gold;
      var so = G.Fame ? G.Fame.add('so', a.so) : a.so;
      var sp = a.trust && G.SPONSOR[a.trust[0]];
      if (sp && G.Sponsor) G.Sponsor.addTrust(G.Sponsor.rel(sp.id), a.trust[1]);
      await UI.say(a.thanks || (e.who && e.who.legate ? '성하께서 그대의 이름을 기억하실 것이오. 주님의 축복이 그대의 배와 함께하기를.' : soft ? '고맙습니다. 제독님의 마음, 오래도록 잊지 않을게요.' : '고맙소. 그대의 마음을 잊지 않겠소.'), who);
      G.State.log('「' + e.title + '」 — 금화 ' + U.num(a.gold) + '닢을 바쳤다. (사교 명성 +' + so + ')');
      UI.toast(e.title + ' — 사교 명성 +' + so + (sp ? ' · ' + G.Sponsor.holderName(sp) + '의 신뢰 +' + a.trust[1] : ''), e.who && e.who.legate ? 'pray' : 'heart', 5000);
    } else if (v === 'give') await UI.say(soft ? '…마음만으로도 고마워요.' : '…마음만으로도 고맙소.', who);
    else await UI.say(soft ? '그러세요? 아쉽지만 어쩔 수 없지요.' : '그렇소? 하는 수 없지.', who);
    if (G.Game.refreshHud) G.Game.refreshHud();
  }
  var L0 = { legate: 1 };

  // ================================================================ 큰 해전 — 우리 편 함대와 함께
  /* spec: {id, foe: 나라 이름, n: 적 배 수, ships: [배 종류…], allies: [{type, name}], allyName: '돈 후안의 신성 동맹 함대', intro: 대사, who: {name, portrait}, win: {fame, gold, so, text}, lose: 글}
     싸우겠다고 하면 해전 장면으로 — 결과는 js/scenes/battle.js 가 G.Rel.afterBattle 로 알린다 */
  RL.greatBattle = async function (spec, e) {
    if (e && !eventAllowed(e)) return false;
    var s = S(), r = st(), id = spec.id || (e && e.id);
    if (r.battle[id]) return false;
    var who = spec.who ? RL.speaker(spec.who) : G.Scenes.mateSpeaker('first');
    if (spec.council && G.Hist) await G.Hist.withScene(spec.councilPic, spec.councilTitle, function () { return G.Hist.play(spec.council); });
    if (spec.intro) await UI.say(spec.intro, who);
    if (spec.foeScene && G.Hist) await G.Hist.withScene(spec.foePic, spec.foeTitle, function () { return G.Hist.play(spec.foeScene); });
    var v = await UI.ask(spec.ask || '함께 싸우겠습니까?', [{ label: spec.fightLabel || '함께 싸운다', value: 'fight' }, { label: spec.noLabel || '물러난다', value: 'no' }], who);
    if (v !== 'fight') { r.battle[id] = 'declined'; await UI.say(spec.decline || '…그대의 사정도 있겠지. 우리끼리 싸우겠소.', who); return false; }
    r.battle[id] = 'fighting';
    var zone = G.Ships.zone(s.loc.lon, s.loc.lat);
    var npc = { id: 'great_' + id, kind: 'navy', nation: spec.foe, n: spec.ships.length, ships: spec.ships.slice(), K: 1, zone: zone, hostile: true, great: id,
      allies: (spec.allies || []).map(function (a) { return { type: a.type, name: a.name, gun: a.gun }; }), label: spec.foeLabel || spec.foe + ' 함대',
      gun: spec.gun, myGun: spec.myGun, crewK: spec.crewK, gunK: spec.gunK, gunNote: spec.gunNote,
      names: spec.names, boss: spec.boss,
      myFleet: spec.myFleet, center: spec.center, lake: spec.lake, backCity: spec.backCity, noPrize: spec.noPrize, place: spec.place, ghost: spec.ghost };   // 아즈텍 호수의 큰 싸움: 이 싸움에서만 모는 배·물 위의 자리·끝나면 돌아갈 도시 (js/systems/aztec.js)   // names: 적 배 이름(기함부터) · boss: 일기토에 나서는 적장 {hist: 인물 id, str, mar…}   // 대포: gun 적 함대 · myGun 우리 함대(이 싸움에서만) · allies[].gun 우리 편
    await UI.fade(function () { G.Game.go('battle', { npc: npc }); });
    return true;
  };
  /** 해전이 끝난 뒤 (js/scenes/battle.js finish) — 큰 해전이면 보상과 소식 */
  RL.afterBattle = function (npc, res, lines) {
    if (!npc || !npc.great) return;
    var s = S(), r = st(), id = npc.great, spec = RL.spec(id); if (!spec) return;
    r.battle[id] = res === 'win' ? 'won' : 'lost';
    if (res === 'win') {
      if (G.Growth) G.Growth.once('great_' + id, 'mar', 1, '큰 해전에서 이겼다');
      var w = spec.win || {}, fame = w.fame ? G.Fame.add('bt', w.fame) : 0, so = w.so ? G.Fame.add('so', w.so) : 0;
      s.player.gold += w.gold || 0;
      if (spec.onWin) spec.onWin();
      if (lines) lines.push('<b>' + U.esc(w.text || '큰 해전에서 이겼다!') + '</b><br>' + (w.gold ? '포상금 금화 ' + U.num(w.gold) + '닢 · ' : '') + '전투 명성 +' + fame + (so ? ' · 사교 명성 +' + so : ''));
      G.State.log(w.text || '큰 해전에서 이겼다.');
    } else {
      if (spec.onLose) spec.onLose();
      G.State.log(spec.lose || '큰 해전에서 물러났다.');
    }
  };
  /** 큰 해전의 자료 (사건 자료 또는 다른 시스템이 등록한 것) */
  var SPECS = {};
  RL.register = function (spec) { SPECS[spec.id] = spec; };
  RL.spec = function (id) {
    if (SPECS[id]) return SPECS[id];
    var e = (G.REL_EVENTS || []).filter(function (x) { return x.battle && (x.battle.id === id || x.id === id); })[0];
    return e ? Object.assign({ id: id }, e.battle) : null;
  };

  // ================================================================ 수첩: 유럽 정세
  RL.page = function (el) {
    var s = S(), ps = RL.powers(), me = RL.mine(), y = s.date.y;
    var COL = { ally: '#3f7f4a', friend: '#7aa35f', neutral: '#b9ab86', cold: '#c58a4a', war: '#a83a2e' };
    var h = '<div class="flex" style="margin-bottom:8px"><b style="font-size:18px">' + y + '년 유럽 정세</b><span class="right muted" style="font-size:14px">' +
      Object.keys(RL.TIER).map(function (k) { return '<span style="display:inline-block;width:12px;height:12px;border-radius:2px;background:' + COL[k] + ';vertical-align:-1px;margin:0 3px 0 10px"></span>' + RL.TIER[k]; }).join('') + '</span></div>';
    var ports = RL.portProgress(), need = B().alliedPorts;
    h += '<div><b>동맹항 ' + ports.count + '곳</b> · 역대 최고 ' + ports.best + '곳 · 업적 기준 ' + need + '곳' +
      (ports.date ? ' · 최고 기록일 ' + Math.floor(ports.date / 10000) + '.' + Math.floor(ports.date / 100) % 100 + '.' + ports.date % 100 : '') +
      '</div><div class="muted">자국과 정식 동맹을 맺은 외국의 현존 항구를 셉니다. 항구에 출자하거나 통행 허가를 받으면 그 항구에서만 혜택을 받습니다.</div>';
    // 제독의 나라와의 관계
    h += '<div class="rel-mine"><b>' + RL.name(me) + '</b>에서 본 나라들 — ' + ps.filter(function (k) { return k !== me; }).map(function (k) {
      var x = RL.get(me, k); return '<span class="rel-tag" style="background:' + COL[x.tier] + '" title="' + U.esc(x.why || '') + '">' + RL.name(k) + ' ' + RL.TIER[x.tier] + '</span>';
    }).join(' ') + '</div>';
    h += '<div class="muted" style="font-size:14px;margin:4px 0 10px">전쟁: 그 나라 교역소가 문을 닫고 군함이 덤빈다(쳐도 악명이 오르지 않는다) · 냉랭: 교역 ' + Math.round(-B().trade.cold * 100) + '% 손해 · 우호/동맹: 교역이 활발해 ' + Math.round(B().trade.friend * 100) + '%/' + Math.round(B().trade.ally * 100) + '% 이득</div>';
    // 표
    h += '<div class="rel-wrap"><table class="rel-tbl"><tr><th></th>' + ps.map(function (k) { return '<th><span>' + RL.name(k) + '</span></th>'; }).join('') + '</tr>' +
      ps.map(function (a) {
        return '<tr><th>' + RL.name(a) + '</th>' + ps.map(function (b) {
          if (a === b) return '<td class="self"></td>';
          var x = RL.get(a, b); return '<td style="background:' + COL[x.tier] + '" title="' + U.esc(RL.name(a) + ' · ' + RL.name(b) + ' — ' + RL.TIER[x.tier] + ' (' + x.v + ')' + (x.why ? ' · ' + x.why : '') + (x.event ? ' · 사건' : '')) + '">' + (x.tier === 'war' ? '⚔' : x.event ? '•' : '') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</table></div>';
    // 지금 전쟁
    var wars = [];
    ps.forEach(function (a, i) { ps.slice(i + 1).forEach(function (b) { var x = RL.get(a, b); if (x.tier === 'war') wars.push(RL.name(a) + ' ⚔ ' + RL.name(b) + (x.why ? ' <small class="muted">(' + U.esc(x.why) + ')</small>' : '')); }); });
    h += '<div style="margin-top:10px"><b>지금 벌어진 전쟁</b> — ' + (wars.length ? wars.join(' · ') : '<span class="muted">없음</span>') + '</div>';
    // 최근 사건
    var r = st(), evs = (G.REL_EVENTS || []).filter(function (e) { return r.seen[e.id] && !e.silent; }).slice(-6).reverse();
    if (evs.length) h += '<div style="margin-top:10px"><b>최근의 일</b><ul class="rel-ev">' + evs.map(function (e) { return '<li><b>' + e.y + '년 ' + (e.m || 1) + '월 — ' + U.esc(e.title) + '</b> ' + U.esc(e.text) + '</li>'; }).join('') + '</ul></div>';
    el.innerHTML = h;
  };
  hookTrade(); hookSea();
})(window.G = window.G || {});
