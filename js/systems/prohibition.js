/* 금주령 (G.Prohibition) — 2026-12-19 사용자 요청. 자료·조정값: js/data/prohibition.js
   · G.PROHIBITIONS의 금주령이 걸린 도시(그날 그 도시를 다스리는 나라 · 정해진 도시)에서:
     술집 「술을 주문한다」(첫 항해의 「술을 마신다」「한턱 낸다」 포함) → 술집 주인이나 여급이 「○○인데 술을 못 팔아요.
     ○○ ○○의 명으로 금주령이 반포되었어요.」라며 거절한다.
     교역소 — 술(G.BALANCE.prohibition.goods)은 구입 목록에서 비활성(재고 0), 팔면 0닢(R.sellPrice · trade.js sellP).
   · 금주령을 겪으면(술집에서 거절 · 교역소에서 0닢을 봄 · 0닢에 넘김) 그 금주령을 「안다」.
     아는 금주령이 걸린 도시에 술을 싣고 들어서면 그 고장 상인 두 사람이 몰래 다가와 비싸게 사 간다(입항 사건 + 도시의 할 일).
     값 = max(최근에 본 값, 본디 값) × 세기별 배수. 한 번에 capBase + 크기 × capSize 통까지. 세기별 확률로 순라꾼에게 들키면 짐 몰수·벌금.
     왕서방·명월(js/systems/wangmoon.js)과 같은 틀 — pending()·check()·todo(c).
   · 금주령이 내린 날·풀린 날: 가까우면 소식, 멀면 일지.
   · 저장: s.prohib = { on: {금주령: 1}, over: {금주령: 1}, known: {금주령: 날}, dumped: {금주령: 통}, told: {'금주령:도시': 머문 번호},
                       cool: {도시: 날}, deals: 횟수, caught: 횟수 } — 옛 저장에는 없고 쓸 때 만든다.
   검사: node tests/prohibition_smoke.cjs */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var PR = G.Prohibition = {};
  function S() { return G.Game && G.Game.state; }
  function K() { return G.BALANCE.prohibition; }
  function st() {
    var s = S(); if (!s) return null;
    var o = s.prohib || (s.prohib = {});
    ['on', 'over', 'known', 'dumped', 'told', 'cool'].forEach(function (k) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; });
    return o;
  }
  PR.state = st;
  function dn(a) { return a[0] * 10000 + (a[1] || 1) * 100 + (a[2] || 1); }
  function today() { return U.dateNum(S().date); }
  function lvK(P) { return K().lv[P.lv] || K().lv[1]; }

  // ---------------------------------------------------------------- 금주령 하나
  var BY = {};
  /** 기근에 딸린 조선 금주령은 그 기근의 때를 쓴다 */
  function span(P) {
    if (P._span) return P._span;
    var a = P.from, b = P.to;
    if (P.famine && G.FAMINES) {
      var F = G.FAMINES.filter(function (x) { return x.id === P.famine; })[0];
      if (F) { a = [F.from[0], F.from[1], 1]; b = [F.to[0], F.to[1], 31]; }
    }
    return (P._span = a && b ? [dn(a), dn(b)] : [0, -1]);
  }
  PR.span = span;
  PR.all = function () { return G.PROHIBITIONS || []; };
  PR.get = function (id) {
    if (!BY[id]) PR.all().forEach(function (P) { BY[P.id] = P; });
    return BY[id] || null;
  };
  function nowIn(P, t) { var sp = span(P); return t >= sp[0] && t <= sp[1]; }
  function owner(c) { return R.cityOwner ? R.cityOwner(c) : c.nation; }
  function covers(P, c) {
    if (!c || (R.cityExists && !R.cityExists(c))) return false;
    if (owner(c) !== P.nation) return false;
    return !P.cities || P.cities.indexOf(c.name) >= 0;
  }
  /** 지금 이 도시에 걸린 금주령 (여럿이면 센 것) — 없으면 null */
  PR.at = function (c, t) {
    if (!S() || !c) return null;
    t = t || today();
    var hit = null;
    PR.all().forEach(function (P) { if (nowIn(P, t) && covers(P, c) && (!hit || P.lv > hit.lv)) hit = P; });
    return hit;
  };
  PR.isDrink = function (id) { return K().goods.indexOf(id) >= 0; };
  /** 이 도시에서 이 물건이 금주령에 걸렸나 */
  PR.banned = function (c, id) { return PR.isDrink(id) && !!PR.at(c); };
  PR.zero = PR.banned;
  PR.lvName = function (P) { return lvK(P).name; };
  /** 명을 내린 사람 — 「오스만 제국 술탄 무라드 4세」 */
  PR.decree = function (P) {
    var D = G.Dominion, l = D && D.leader ? D.leader(P.nation, S().date) : null;
    var name = l && l.name ? l.name : '', title = D && D.title ? D.title(P.nation) : '';
    if (P.by && name.indexOf(P.by) < 0) name = P.by;   // 그해 군주 자료와 어긋나면 명을 내린 사람
    if (!name) return P.nation + ' ' + (title || '군주');
    return P.nation + ' ' + (title && name.indexOf(title) < 0 ? title + ' ' : '') + name;
  };
  function know(P, how) {
    var o = st(); if (!o || o.known[P.id]) return;
    o.known[P.id] = S().day || 1;
    G.State.log('【' + P.name + '】 ' + (how || '') + ' 이 땅은 금주령 아래에 있다. (세기: ' + PR.lvName(P) + ')');
  }
  PR.know = know;
  PR.known = function (P) { var o = st(); return !!(o && o.known[P.id]); };

  // ---------------------------------------------------------------- 술집
  function venue(c) { var T = G.Scenes.city.B.tavern; return T && T.title ? T.title(c) : '술집'; }
  function tavernVoice(c) {
    var T = G.Scenes.city.B.tavern, m = T && T.maidOf ? T.maidOf(c) : null;
    if (U.chance(0.5)) return { who: G.Scenes.city.npc('tavernkeeper', '술집 주인'), maid: false };
    if (m) return { who: T.duo(T.maidSpeaker(m)), maid: true };
    return { who: T.duo(T.servantSpeaker(c)), maid: true };
  }
  /** 「한잔 한다」를 누르면 — 거절 */
  PR.tavern = async function (c) {
    var P = PR.at(c); if (!P) return false;
    var v = tavernVoice(c), place = venue(c), by = PR.decree(P);
    var first = v.maid
      ? place + '인데 술을 못 팔아요. ' + by + (P.law ? '의 법으로 술을 금하고 있어요.' : '의 명으로 금주령이 반포되었어요.')
      : place + '인데 술을 못 판다네. ' + by + (P.law ? '의 법으로 술을 금하고 있지.' : '의 명으로 금주령이 반포되었네.');
    if (P.why) first += '\f' + (v.maid ? P.why : '사람들 말로는 「' + P.why + '」 하더군.');
    await UI.say(first, v.who);
    await UI.say(P.lv >= 3 ? (v.maid ? '(목소리를 낮추며) 누가 들을까 무서워요. 오늘은 차나 한 잔 하고 가세요.' : '(목소리를 낮추며) 여기서는 술 이야기도 조심하게. 차라면 내주지.')
      : (v.maid ? '목만 축이시려면 시원한 물이나 셔벗을 드릴게요.' : '목이 마르면 물이나 차를 내주겠네. 술은 금령이 풀리면 다시 오게.'), v.who);
    know(P, c.name + '의 ' + place + '에서 술을 거절당했다 —');
    return true;
  };

  // ---------------------------------------------------------------- 교역소
  /** 구입: 술을 사려 할 때 주인의 말 */
  PR.buyBlock = function (c, id) {
    var P = PR.at(c); if (!P || !PR.isDrink(id)) return '';
    know(P, c.name + ' 교역소에서 술을 살 수 없었다 —');
    return '금주령 중이라 ' + G.GOOD[id].name + U.jx(G.GOOD[id].name, '은/는') + ' 들이지도 팔지도 못하네. ' + PR.decree(P) + '의 명일세.';
  };
  /** 매각 목록의 표 — 0닢 */
  PR.sellTag = function (c, id) {
    var P = PR.isDrink(id) ? PR.at(c) : null; if (!P) return '';
    return ' <span class="tag warn-text" title="' + U.esc(P.name + ' — 이 땅에서는 술을 사 주지 않습니다. 팔아도 0닢입니다. 금주령을 아는 상인이 뒤에서 몰래 사려 할지도 모릅니다.') + '">금주령 · 0닢</span>';
  };
  /** 구입 목록의 표 */
  PR.buyTag = function (c, id) {
    var P = PR.isDrink(id) ? PR.at(c) : null; if (!P) return '';
    return ' <span class="tag warn-text" title="' + U.esc(P.name + ' (' + PR.decree(P) + ')') + '">금주령 · 살 수 없음</span>';
  };
  /** 0닢에 판다고 할 때 — 되물음. 그만두면 false */
  PR.confirmDump = async function (c, id) {
    var P = PR.isDrink(id) ? PR.at(c) : null; if (!P) return true;
    know(P, c.name + ' 교역소에서 술값이 0닢이었다 —');
    return UI.confirm('<b>' + U.esc(P.name) + '</b> — 이 땅에서는 ' + G.GOOD[id].name + U.jx(G.GOOD[id].name, '을/를') + ' 사 주지 않습니다. 넘기면 <b>0닢</b>을 받습니다.<br>그래도 넘기겠습니까?', '0닢에 넘긴다', '그만둔다');
  };
  /** 「모두 판다」 되물음에 덧붙이는 말 */
  PR.allNote = function (c, ids) {
    var P = PR.at(c), cargo = S().fleet.cargo; if (!P) return '';
    var list = (ids || []).filter(function (id) { return PR.isDrink(id) && cargo[id]; }).map(function (id) { return G.GOOD[id].name + ' ' + cargo[id].q + '통'; });
    if (!list.length) return '';
    know(P, c.name + ' 교역소에서 술값이 0닢이었다 —');
    return '<span class="warn-text">' + U.esc(P.name) + ' — ' + list.join(' · ') + U.jx(list[list.length - 1], '은/는') + ' 0닢에 넘어갑니다.</span><br>';
  };
  /** 매각이 끝난 뒤 (trade.js sellQty) */
  PR.onSell = function (c, id, q) {
    var P = PR.isDrink(id) ? PR.at(c) : null; if (!P) return;
    var o = st(); o.dumped[P.id] = (o.dumped[P.id] || 0) + q;
    know(P, c.name + ' 교역소에 ' + G.GOOD[id].name + ' ' + q + '통을 0닢에 넘겼다 —');
  };
  /** 교역소에 들어설 때 — 한 번 머무는 동안 한 번 */
  PR.atTrade = async function (c) {
    var P = PR.at(c); if (!P) return;
    var o = st(), key = P.id + ':' + c.id, pv = R.stayNo ? R.stayNo() : S().day;
    if (o.told[key] === pv) return;
    o.told[key] = pv;
    var have = PR.drinks().length;
    if (!have && PR.known(P)) return;
    await G.Scenes.city.say(G.Scenes.city.npc('trader', '교역소 주인'), (have ? '실어 온 술이 있나? ' : '') + '미안하지만 지금은 금주령일세. ' + PR.decree(P) + '의 명으로 술은 들이지도 팔지도 못하네.' + (have ? ' 내게 넘겨 봐야 한 닢도 못 쳐주네.' : ''));
    know(P, c.name + ' 교역소에서 금주령 이야기를 들었다 —');
  };

  // ---------------------------------------------------------------- 몰래 사는 상인
  /** 짐칸의 술 [{id, q}] */
  PR.drinks = function () {
    var s = S(), cargo = (s && s.fleet && s.fleet.cargo) || {}, out = [];
    K().goods.forEach(function (id) { var cg = cargo[id]; if (cg && cg.q > 0 && G.GOOD[id]) out.push({ id: id, q: Math.floor(cg.q) }); });
    return out.filter(function (x) { return x.q > 0; });
  };
  PR.price = function (P, id) {
    var seen = G.WangMerch && G.WangMerch.seen ? G.WangMerch.seen(id).p : 0;
    return Math.max(1, Math.round(Math.max(seen || 0, G.GOOD[id].p) * lvK(P).smug));
  };
  PR.cap = function (c) { return K().capBase + (c.size || 1) * K().capSize; };
  /** 이번에 사 갈 몫 [{id, q, p}] — 많은 순으로 cap까지 */
  PR.offer = function (P, c) {
    var left = PR.cap(c), out = [];
    PR.drinks().sort(function (a, b) { return PR.price(P, b.id) - PR.price(P, a.id); }).forEach(function (x) {
      if (left <= 0) return;
      var q = Math.min(x.q, left); left -= q;
      out.push({ id: x.id, q: q, p: PR.price(P, x.id) });
    });
    return out;
  };
  PR.risk = function (P) { return lvK(P).risk * (R.purser && R.purser() ? K().purserRisk : 1); };
  function cityNow() { var s = S(), l = s && s.loc; return l && l.mode === 'city' ? G.CITY_DATA[l.city] : null; }
  PR.pending = function (c) {
    c = c || cityNow(); if (!c || (G.Tutorial && G.Tutorial.active && G.Tutorial.active())) return false;
    var P = PR.at(c); if (!P || !PR.known(P) || !G.PROHIB_SMUGGLERS[P.smug]) return false;
    var o = st(); if (o.cool[c.id] > S().day) return false;
    return PR.drinks().length > 0;
  };
  function speakers(P, c) {
    var g = G.PROHIB_SMUGGLERS[P.smug], A = G.Art, style = G.Img && G.Img.folkStyle ? G.Img.folkStyle(c) : c.style;
    function one(k) {
      var p = g[k];
      return { name: p.name, title: p.title, rigId: 'npc:prohib:' + P.smug + ':' + k, lang: 3,
        portrait: A && A.npcSpec ? A.npcSpec('prohib_' + P.smug + '_' + k, 'merchant', style, p.g, 'mid') : null };
    }
    return { a: one('a'), b: one('b') };
  }
  async function play(sp, lines) {
    for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; await UI.say(l[1], l[0] ? sp[l[0]] : {}); }
  }
  function take(offer) {
    var s = S(), cost = 0;
    offer.forEach(function (x) {
      var cg = s.fleet.cargo[x.id]; if (!cg) return;
      var q = Math.min(x.q, cg.q);
      cost += R.takeCargoLots ? R.takeCargoLots(cg, -1, q, 0) : q * (cg.cost || 0);
      cg.q -= q; if (cg.q <= 0) delete s.fleet.cargo[x.id];
      x.q = q;
    });
    return cost;
  }
  async function meet(c) {
    var s = S(), o = st(), P = PR.at(c), g = G.PROHIB_SMUGGLERS[P.smug], sp = speakers(P, c);
    var firstHere = !o.met || !o.met[P.smug];
    if (!o.met) o.met = {};
    o.met[P.smug] = (o.met[P.smug] || 0) + 1;
    o.cool[c.id] = s.day + K().retryDays;
    await UI.say(c.name + ' ' + (c.port ? '부두' : '장터') + ' — 짐을 내리는데 누군가 소매를 잡아끈다. ' + (c.port ? '창고' : '담벼락') + ' 그늘에서 두 사람이 손짓한다.', {});
    await play(sp, firstHere ? g.hello : g.again);
    if (o.dumped[P.id]) await play(sp, [['a', '교역소에 술을 0닢에 넘긴 배가 있다더니, 그대였구려. 아깝게시리! 그런 술은 앞으로 우리한테 가져오시오.']]);
    var offer = PR.offer(P, c);
    if (!offer.length) return;
    var total = offer.reduce(function (n, x) { return n + x.q * x.p; }, 0);
    var text = offer.map(function (x) { return G.GOOD[x.id].name + ' ' + x.q + '통(1통 ' + U.num(x.p) + '닢)'; }).join(' · ');
    var more = PR.drinks().reduce(function (n, x) { return n + x.q; }, 0) - offer.reduce(function (n, x) { return n + x.q; }, 0);
    await play(sp, [['b', g.deal + text + '. 다 해서 금화 ' + U.num(total) + '닢 드릴게요.' + (more > 0 ? ' 한 번에 옮길 수 있는 건 여기까지예요.' : '')]]);
    var risk = PR.risk(P), riskTxt = risk >= 0.15 ? '큼' : risk >= 0.08 ? '꽤 있음' : '적음';
    var v = await UI.ask('몰래 술을 넘길까? — ' + P.name + ' (세기 ' + PR.lvName(P) + ') · 들킬 위험 ' + riskTxt + ' (' + Math.round(risk * 100) + '%)', [
      { label: '몰래 넘긴다 (금화 ' + U.num(total) + '닢)', value: 'sell' },
      { label: '지금은 넘기지 않는다', value: 'no' }
    ], sp.b);
    if (v !== 'sell') { await play(sp, g.no); return; }
    var cost = take(offer);
    o.cool[c.id] = s.day + K().cool;
    if (U.chance(risk)) {
      var fine = Math.min(s.player.gold, Math.round(total * lvK(P).fine));
      s.player.gold -= fine; o.caught = (o.caught || 0) + 1;
      await play(sp, g.caught);
      await UI.say('순라꾼에게 들켰다! 술은 모두 몰수되고 벌금 금화 ' + U.num(fine) + '닢을 물었다.', {});
      G.State.log(c.name + '에서 금주령(' + P.name + ') 중에 술을 몰래 넘기다 들켰다 — ' + offer.map(function (x) { return G.GOOD[x.id].name + ' ' + x.q + '통'; }).join(' · ') + ' 몰수, 벌금 ' + U.num(fine) + '닢.');
      UI.toast('밀매가 들켰다 — 술 몰수 · 벌금 ' + U.num(fine) + '닢', 'skull', 5200);
      return;
    }
    s.player.gold += total;
    if (s.stats) { s.stats.profit = (s.stats.profit || 0) + (total - cost); s.stats.trades = (s.stats.trades || 0) + 1; }
    o.deals = (o.deals || 0) + 1;
    if (G.YardResearch && G.YardResearch.remember) G.YardResearch.remember();
    await play(sp, g.done);
    G.State.log(c.name + '에서 금주령(' + P.name + ') 중에 ' + sp.a.name + '·' + sp.b.name + '에게 ' + offer.map(function (x) { return G.GOOD[x.id].name + ' ' + x.q + '통'; }).join(' · ') + '을 금화 ' + U.num(total) + '닢에 몰래 넘겼다.');
    UI.toast('몰래 술을 넘겼다 — 금화 +' + U.num(total), 'coin', 5200);
    if (G.Audio) G.Audio.sfx('coin');
  }
  PR.check = async function () {
    var c = cityNow();
    if (PR._busy || !PR.pending(c)) return false;
    PR._busy = true;
    try { await meet(c); return true; }
    finally { PR._busy = false; if (G.Game.refreshHud) G.Game.refreshHud(); }
  };
  PR.todo = function (c) {
    if (!c || !cityNow() || c.id !== cityNow().id || !PR.pending(c)) return [];
    var P = PR.at(c), g = G.PROHIB_SMUGGLERS[P.smug];
    return [{ icon: 'mug', hot: true, text: g.a.name + '·' + g.b.name + '에게 실은 술을 몰래 넘긴다 (금주령)', onClick: function () {
      return G.Scenes.city.run(async function () { await PR.check(); G.Scenes.city.main(); });
    } }];
  };

  // ---------------------------------------------------------------- 소식
  PR.daily = function () {
    var s = S(), out = []; if (!s || !s.date) return out;
    var o = st(), t = today(), here = cityNow(), l = s.loc || {};
    PR.all().forEach(function (P) {
      var sp = span(P);
      if (t >= sp[0] && t <= sp[1]) {
        if (o.on[P.id]) return;
        o.on[P.id] = 1;
        var d0 = U.dayIndex({ y: Math.floor(sp[0] / 10000), m: Math.floor(sp[0] / 100) % 100, d: sp[0] % 100 });
        if (U.dayIndex(s.date) - d0 > 7) return;   // 옛 저장을 이어 할 때 지난 금주령을 몰아 알리지 않는다
        var near = (here && owner(here) === P.nation) || G.CITY_DATA.some(function (c) {
          return c && covers(P, c) && l.lon != null && Math.abs(c.lon - l.lon) + Math.abs(c.lat - l.lat) <= K().newsDist;
        });
        var txt = '【' + P.name + '】 ' + P.t + ' (세기: ' + PR.lvName(P) + ' — 술집에서 술을 팔지 않고, 교역소는 술을 사지도 팔지도 않는다.)';
        if (near) { out.push({ icon: 'mug', text: txt, history: true }); G.State.log(P.name + ' — ' + PR.decree(P) + U.jx(PR.decree(P), '이/가') + ' 금주령을 내렸다.'); }
        else if (!P.drought) { if (G.Journal) G.Journal.add(P.name + ' — ' + P.nation + '에 금주령이 내렸다는 소식이 들려온다.', 'C'); }
      } else if (o.on[P.id] && !o.over[P.id] && t > sp[1]) {
        o.over[P.id] = 1;
        if (o.known[P.id] || !P.drought) G.State.log(P.name + U.jx(P.name, '이/가') + ' 풀렸다. ' + P.nation + '의 술집과 교역소에서 다시 술을 다룬다.');
      }
    });
    return out;
  };

  // ---------------------------------------------------------------- 걸어 두기
  function hook() {
    if (PR.hooked) return;
    var C0 = G.Scenes && G.Scenes.city, W = G.World, TV = C0 && C0.B && C0.B.tavern, TR = C0 && C0.B && C0.B.trade;
    if (!C0 || !TV || !TR || !W || !W.daily) return;
    // 술집: 술을 주문한다 · 술을 마신다 · 한턱 낸다
    var menu0 = TV.menu, drink0 = TV.drink, treat0 = TV.treat;
    TV.menu = function (c) {
      var list = menu0.apply(this, arguments) || [];
      try {
        if (PR.at(c)) list.forEach(function (it) {
          if (it && (it.icon === 'mug' && (it.range || it.work === 'drink') || it.work === 'treat')) {
            it.onClick = function () { return PR.tavern(c); };
            it.sub = '금주령';
            delete it.range; delete it.work; delete it.manual;
          }
        });
      } catch (e) { console.error(e); }
      return list;
    };
    TV.drink = async function (c) { if (PR.at(c)) return PR.tavern(c); return drink0.apply(this, arguments); };
    TV.treat = async function (c) { if (PR.at(c)) return PR.tavern(c); return treat0.apply(this, arguments); };
    // 교역소: 들어설 때 주인이 알린다
    var enter0 = TR.enter;
    TR.enter = async function (c) {
      var r = await enter0.apply(this, arguments);
      try { await PR.atTrade(c); } catch (e) { console.error(e); }
      return r;
    };
    // 값: 금주령 도시에서는 술값 0 · 재고 0 (자동 교역·시세 수첩·상선대도 같은 값을 본다)
    var sell0 = R.sellPrice, cap0 = R.stockCapacity;
    R.sellPrice = function (c, id) { if (c && PR.isDrink(id) && PR.at(c)) return 0; return sell0.apply(this, arguments); };
    if (cap0) R.stockCapacity = function (c, id) { if (c && PR.isDrink(id) && PR.at(c)) return 0; return cap0.apply(this, arguments); };
    // 날마다: 소식
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(PR.daily()); } catch (e) { console.error(e); } return out; };
    PR.hooked = true;
  }
  hook();
})(window.G = window.G || {});
