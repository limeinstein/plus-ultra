/* 망명 (G.Exile) — 조정값·대사: js/data/exile.js — 2026-12-13 사용자 요청
   ■ 어디서: 제독 만들기에서 고를 수 있는 나라(G.NATION_ORDER — 에스파냐·포르투갈·잉글랜드·네덜란드·오스만·조선)의 군주를 알현하면
     왕궁 메뉴에 「망명을 청한다」. 지금 제 나라의 군주에게는 없다. 이야기 모드의 주인공(R.myNation이 null)은 망명할 수 없다.
   ■ 받아 주는 조건: 그 군주의 신뢰 trust 이상 · 또는 통합 명성 fame 이상 · 또는 그 나라 작위(명예 작위)가 있다.
     한 번 망명하면 gap일 동안 다시 못 하고, 버린 나라로는 traitorYears 동안 돌아갈 수 없다.
   ■ 망명하면
     · 나라(s.player.nation)가 바뀐다 → 외교(G.Rel.mine)가 새 나라의 것이 된다: 새 나라와 전쟁 중인 나라의 군함이 덤비고 교역소가 문을 닫는다(전쟁 갈래는 그대로 G.Rel).
       조선은 유럽 외교 밖(G.Rel.mine null). 믿음(R.heroFaith)·이슬람 항구 출입도 새 나라를 따른다.
     · 모항·자택(s.player.home)이 새 나라의 수도로 옮겨지고 가족도 따라온다(총독 관저 seat는 비운다). 옛 모항 도크의 배는 그날부터 2년 기한이 붙는다.
     · 버린 나라에서 받은 귀족 작위는 몰수된다. 새 나라에서 받았던 명예 작위는 그 무게(w)에 맞는 귀족 작위로 바뀐다.
     · 버린 나라 군주의 신뢰 oldTrust, 받아 준 군주의 신뢰 newTrust.
     · 버린 나라는 traitorYears 동안 제독을 배신자로 쫓는다: 그 나라 군함이 덤비고(쳐도 악명이 오르지 않는다), 그 나라 땅의 교역소가 거래를 거부한다.
   ■ 저장: state.exile = { hist: [{from, to, day, y}], betrayed: {나라 열쇠: 끝나는 날} } — 옛 저장에는 없다(쓸 때 만든다). */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var EX = G.Exile = {};
  function S() { return G.Game && G.Game.state; }
  function K() { return G.BALANCE.exile; }
  function L() { return G.EXILE_LINES; }
  function st() { var s = S(); var e = s.exile || (s.exile = {}); e.hist = e.hist || []; e.betrayed = e.betrayed || {}; return e; }
  EX.state = st;
  function nm(k) { var N = G.NATIONS[k]; return N ? N.name : k; }
  function fill(t, x) {
    return String(t).replace(/\{([A-Za-z]+)\}\{\1([^}A-Za-z][^}]*)\}/g, '{$1$2}').replace(/\{([A-Za-z]+)([^}]*)\}/g, function (all, key, pair) {
      if (x[key] == null) return all; var w = String(x[key]); return pair ? U.j(w, pair) : w;
    });
  }

  /** 이 군주에게 망명하면 될 나라 (고를 수 있는 나라가 아니면 null) */
  EX.target = function (sp) {
    var CT = G.Court, realm = CT && CT.realmOf(sp); if (!realm) return null;
    var k = realm.nation || realm.home;
    return k && G.NATION_ORDER.indexOf(k) >= 0 && G.NATIONS[k] ? k : null;
  };
  /** 버린 나라가 아직 쫓고 있나 → 남은 날 (0이면 아님) */
  EX.traitorLeft = function (k) { var s = S(), e = s && s.exile, d = e && e.betrayed && e.betrayed[k]; return d ? Math.max(0, d - s.day) : 0; };
  /** 이 나라 이름(도시 주인·배의 나라)이 제독을 배신자로 쫓는 나라의 것이면 그 열쇠 */
  EX.traitorOf = function (owner) {
    var s = S(); if (!owner || !s || !s.exile || !s.exile.betrayed) return null;
    for (var k in s.exile.betrayed) {
      if (!EX.traitorLeft(k)) continue;
      var N = G.NATIONS[k]; if (N && N.lands.indexOf(owner) >= 0) return k;
    }
    return null;
  };
  EX.traitorCity = function (c) {
    if (!c) return null;
    var k = EX.traitorOf(R.cityOwner(c)); if (k) return k;
    var s = S(); if (!s || !s.exile) return null;
    for (var j in s.exile.betrayed) { var N = G.NATIONS[j]; if (EX.traitorLeft(j) && N && N.cities && N.cities.indexOf(c.id) >= 0) return j; }
    return null;
  };

  /** 받아 주지 않는 까닭 ('' = 받아 준다) */
  EX.why = function (sp, k) {
    var s = S(), e = st(), B = K(), CT = G.Court, realm = CT.realmOf(sp);
    if (!R.myNation || !R.myNation()) return 'story';
    if (s.regency) return 'regency';
    if (EX.traitorLeft(k)) return 'betrayed';
    var last = e.hist.length ? e.hist[e.hist.length - 1].day : null;
    if (last != null && s.day - last < B.gap) return 'gap';
    var rel = G.Sponsor.rel(sp.id);
    if ((rel.trust || 0) < B.trust && (s.player.fame || 0) < B.fame && !(realm && CT.rank(realm) > 0)) return 'trust';
    return '';
  };
  EX.palaceItem = function (sp) {
    var s = S(); if (!s || !R.myNation || !R.myNation()) return null;
    var k = EX.target(sp); if (!k || k === s.player.nation) return null;
    var why = EX.why(sp, k), e = st(), B = K();
    var sub = why === 'gap' ? Math.ceil((e.hist[e.hist.length - 1].day + B.gap - s.day) / 30) + '달 뒤에' :
      why === 'betrayed' ? '배신한 나라 — ' + Math.ceil(EX.traitorLeft(k) / 365) + '년' :
      why === 'trust' ? '군주의 신뢰 ' + (G.Sponsor.rel(sp.id).trust || 0) + '/' + B.trust : nm(k) + U.jx(nm(k), '으로/로');
    return { label: L().menu, icon: 'flag', sub: sub, dim: !!why, onClick: function () { return EX.ask(sp); } };
  };

  function consequences(k) {
    var s = S(), old = s.player.nation, B = K(), N = G.NATIONS[k], O = G.NATIONS[old], home = G.CITY_DATA[N.home], CT = G.Court;
    var lost = CT.titles().filter(function (t) { return t.home; }).map(function (t) { return CT.fullName(t); });
    var gain = convertPreview(k);
    var lines = [
      '나라가 <b>' + U.esc(O.name) + '</b>에서 <b>' + U.esc(N.name) + '</b>' + U.jx(N.name, '으로/로') + ' 바뀝니다. 이제 ' + U.esc(N.name) + '의 벗과 적이 제독의 벗과 적입니다.',
      '모항과 자택이 <b>' + U.esc(home.name) + '</b>' + U.jx(home.name, '으로/로') + ' 옮겨지고, 가족도 함께 옵니다.',
      lost.length ? U.esc(O.name) + '에서 받은 작위를 몰수당합니다: ' + U.esc(lost.join(', ')) : U.esc(O.name) + '에서 받은 작위는 없습니다.',
      gain ? '이 나라에서 받은 명예 작위 「' + U.esc(gain.from) + '」' + U.jx(gain.from, '은/는') + ' 귀족 작위 「' + U.esc(gain.to) + '」' + U.jx(gain.to, '으로/로') + ' 바뀝니다.' : null,
      U.esc(O.name) + ' 군주의 신뢰 ' + B.oldTrust + ' · 받아 준 군주의 신뢰 +' + B.newTrust,
      '<span class="warn-text">' + B.traitorYears + '년 동안 ' + U.esc(O.name) + U.jx(O.name, '이/가') + ' 제독을 배신자로 쫓습니다 — 그 나라 군함이 덤비고, 그 나라 땅의 교역소가 거래를 거부합니다.</span>',
      O.faith !== N.faith ? '믿음도 ' + U.esc(N.name) + '의 것을 따릅니다 (교회·모스크·사당 출입이 바뀝니다).' : null,
      '다시 망명하려면 ' + Math.round(B.gap / 365) + '년을 기다려야 합니다.'
    ].filter(Boolean);
    return '<div style="font-size:17px;margin-bottom:6px">' + fill(L().confirm, { old: O.name, new: N.name }) + '</div>' + lines.map(function (x) { return '· ' + x; }).join('<br>');
  }
  /** 새 나라에서 받은 명예 작위를 귀족 사다리로 옮기면 {realm, n, from, to} */
  function convertPreview(k) {
    var CT = G.Court, c = CT.state(), out = null;
    Object.keys(c.titles).forEach(function (id) {
      var r = G.COURT.realms[id], n = c.titles[id]; if (!r || !n || !r.ranks || (r.nation || r.home) !== k) return;
      var hon = r.honor[n - 1]; if (!hon) return;
      var w = hon[3], to = 1;
      r.ranks.forEach(function (x, i) { if (x[3] <= w) to = i + 1; });
      out = { realm: r, n: to, from: hon[0], to: r.ranks[to - 1][0] };
    });
    return out;
  }

  EX.ask = async function (sp) {
    var s = S(), k = EX.target(sp); if (!k || k === s.player.nation) return false;
    var who = G.Sponsor.speaker(sp), old = s.player.nation, x = { old: nm(old), new: nm(k) };
    await UI.say(fill(L().askLine, x), {});
    var why = EX.why(sp, k);
    if (why === 'story') { UI.toast('이야기 모드의 주인공은 망명할 수 없습니다.', 'info'); return false; }
    if (why === 'regency') { UI.toast('섭정이 집안을 맡은 동안에는 망명할 수 없습니다.', 'info'); return false; }
    if (why) { await UI.say(fill(why === 'gap' ? L().refuseGap : why === 'betrayed' ? L().refuseBetrayed : L().refuseTrust, x), who); return false; }
    var ok = EX.autoYes != null ? EX.autoYes : await UI.confirm(consequences(k), '망명한다', '그만둔다');
    if (!ok || S() !== s) return false;
    var realm = G.Court.realmOf(sp);
    await UI.say(fill(L().accept[realm.kind] || L().accept.eu, x), who);
    var res = EX.execute(k, sp);
    await UI.alert(res.out.map(function (t) { return '· ' + U.esc(t); }).join('<br>'), nm(k) + U.jx(nm(k), '으로/로') + ' 망명');
    if (G.Audio) G.Audio.sfx('discover');
    G.Game.refreshHud();
    return true;
  };

  /** 망명을 실제로 한다 (대화 없이 — 시험에서도 쓴다) */
  EX.execute = function (k, sp) {
    var s = S(), p = s.player, B = K(), CT = G.Court, c = CT.state(), e = st(), out = [];
    var old = p.nation, O = G.NATIONS[old], N = G.NATIONS[k], oldHome = p.home;
    // 작위: 버린 나라의 귀족 작위는 몰수, 새 나라의 명예 작위는 귀족 작위로
    var lost = [];
    Object.keys(c.titles).forEach(function (id) {
      var r = G.COURT.realms[id]; if (!r || !c.titles[id] || !CT.isHome(r)) return;
      var t = CT.title(r); if (t) lost.push(CT.fullName(t));
      delete c.titles[id]; delete c.promotions[id]; delete c.offers[id];
      if (c.task && c.task.realm === id) c.task = null;
    });
    var conv = convertPreview(k);
    // 나라·모항
    p.nation = k;
    p.home = N.home;
    if (p.seat != null) delete p.seat;
    if (conv) { c.titles[conv.realm.id] = conv.n; c.promotions[conv.realm.id] = { day: s.day, rank: conv.n }; out.push('명예 작위 「' + conv.from + '」 → 귀족 작위 「' + conv.to + '」'); }
    if (lost.length) out.push(O.name + '의 작위 몰수 — ' + lost.join(', '));
    // 옛 모항 도크의 배는 오늘부터 기한이 붙는다
    var moored = s.moored && s.moored[oldHome];
    if (moored && moored.length && oldHome !== p.home) { moored.forEach(function (sh) { sh.dockDay = s.day; sh.dockWarn = {}; }); out.push(G.CITY_DATA[oldHome].name + ' 도크에 맡긴 배 ' + moored.length + '척 — 이제 모항이 아니라 ' + Math.round(((G.BALANCE.dock || {}).keepDays || 730) / 365) + '년 안에 찾아가야 한다'); }
    // 신뢰
    var SP = G.Sponsor;
    Object.keys(G.COURT.realms).forEach(function (id) {
      var r = G.COURT.realms[id], key = r.nation || r.home;
      if (key !== old && key !== k) return;
      (r.sponsors || []).forEach(function (sid) { if (G.SPONSOR[sid]) SP.addTrust(SP.rel(sid), key === old ? B.oldTrust : B.newTrust); });
    });
    out.push(O.name + ' 군주의 신뢰 ' + B.oldTrust + ' · ' + N.name + ' 군주의 신뢰 +' + B.newTrust);
    // 배신자
    e.betrayed[old] = s.day + B.traitorYears * 365;
    e.hist.push({ from: old, to: k, day: s.day, y: s.date.y });
    out.unshift('나라: ' + O.name + ' → ' + N.name + ' · 모항: ' + G.CITY_DATA[p.home].name + ' (가족이 옮겨 온다)');
    out.push(B.traitorYears + '년 동안 ' + O.name + U.jx(O.name, '이/가') + ' 배신자로 쫓는다 — 그 나라 군함이 덤비고 교역소가 거래를 거부한다');
    if (O.faith !== N.faith) out.push('믿음도 ' + N.name + '의 것을 따른다');
    G.State.log(fill(L().done, { old: O.name, new: N.name, home: G.CITY_DATA[p.home].name }));
    return { out: out, lost: lost, conv: conv };
  };

  // ---------------------------------------------------------------- 배신자를 쫓는 나라
  function hook() {
    var Cc = G.Scenes && G.Scenes.city; if (!Cc || EX.hooked) return;
    EX.hooked = true;
    // 왕궁 메뉴
    var CT = G.Court;
    if (CT && CT.palaceItems) { var opi = CT.palaceItems; CT.palaceItems = function (sp) { var a = opi.apply(this, arguments) || []; try { var it = EX.palaceItem(sp); if (it) a = a.concat([it]); } catch (e) { console.error(e); } return a; }; }
    if (CT && CT.lawful) { var law = CT.lawful; CT.lawful = function (npc) { return law.apply(this, arguments) || !!(npc && npc.kind !== 'pirate' && npc.nation && EX.traitorOf(npc.nation)); }; }
    // 교역소
    var T = Cc.B && Cc.B.trade;
    if (T) {
      ['buy', 'sell'].forEach(function (key) {
        var f = T[key]; if (!f) return;
        T[key] = async function (c) {
          var k = EX.traitorCity(c);
          if (k) {
            var s = S();
            await UI.say(fill(L().traitorTrade, { old: nm(k), new: nm(s.player.nation) }), { name: '교역소 주인', portrait: G.Art.withImg(G.Art.npcSpec('trade' + c.id, 'merchant', G.Img.folkStyle(c)), G.Img.chain.npc('trader', c)), lang: 3 });
            return;
          }
          return f.apply(this, arguments);
        };
      });
      var menu = T.menu;
      if (menu) T.menu = function (c) {
        var items = menu.apply(this, arguments);
        if (EX.traitorCity(c)) items.forEach(function (it) { if (it && (it.label === '구입' || it.label === '매각')) { it.sub = '배신자 — 거래 거부'; it.dim = true; } });
        return items;
      };
    }
    // 바다: 버린 나라의 군함
    var SF = G.SeaFolk;
    if (SF && SF.decorate) {
      var dec = SF.decorate;
      SF.decorate = function (n) {
        var r = dec.apply(this, arguments);
        try { if (n && n.kind === 'navy' && n.nation && EX.traitorOf(n.nation)) { n.hostile = true; n.war = true; n.traitor = EX.traitorOf(n.nation); } } catch (e) { console.error(e); }
        return r;
      };
    }
    if (G.Rel && G.Rel.encounterText) {
      var et = G.Rel.encounterText;
      G.Rel.encounterText = function (n) {
        if (n && n.traitor) return fill(L().traitorSea, { nation: n.nation, n: n.n, old: nm(n.traitor) });
        return et.apply(this, arguments);
      };
    }
    // 버린 나라의 항구에 들어서면 한마디
    var oa = Cc.arrival;
    Cc.arrival = async function (c) {
      var r = await oa.apply(this, arguments);
      try { var k = EX.traitorCity(c); if (k) UI.toast(fill(L().traitorPort, { old: nm(k) }), 'flag', 5200); } catch (e) { console.error(e); }
      return r;
    };
  }
  EX.hook = hook;
  hook();
  if (!EX.hooked) document.addEventListener('DOMContentLoaded', hook);
})(window.G = window.G || {});
