/* 작위 저택 (G.TitleHome) — 유럽 작위와 함께 받는 집 — 2026-12-13 사용자 요청
   「유럽에 작위를 받으면 처음에 자택을 받을 경우도 만들어줘. 여기서는 유럽 귀족과 왕자/공주들의 무도회를 진행할 수 있게 해.」
   ■ 언제: 유럽 궁정(G.COURT.realms[*].kind 'eu')의 작위를 받았는데 유럽에 집이 없으면(자택이 유럽 밖 — 조선·오스만 …) 그 군주가 왕도에 저택을 내린다.
     처음 한 번만(유럽에 집이 하나 생기면 더 내리지 않는다). 서임 자리에서 바로(js/systems/court.js finish → TH.onTitle),
     옛 저장이나 다른 길로 작위를 받은 경우는 그 왕도 항구에 들를 때(도시 도착).
   ■ 저택(건물 'estate', 거리 이름 「자택」): 쉰다 · 무도회를 연다 · 데뷔탕트 · 항해 일지 기록 · 금고. 무도회는 늘 유럽식(G.Ball 무도회 갈래) —
     공주·대공녀·귀족 아가씨(여성 제독은 왕자·귀공자)가 온다. 가족은 본디 자택에 산다.
   ■ 저장: state.estates = { 도시번호: { realm, y, day, seen } } — 옛 저장에는 없다(쓸 때 만든다). */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI;
  var TH = G.TitleHome = {};
  function S() { return G.Game && G.Game.state; }
  function list() { var s = S(); return s ? (s.estates || (s.estates = {})) : {}; }
  TH.list = list;
  function europe(c) { return !!c && G.Art && G.Art.cultureOf && G.Art.cultureOf(c) === 'europe'; }
  /** 유럽에 집이 있나 (자택 또는 작위 저택) */
  TH.hasEuropeHome = function () {
    var s = S(); if (!s) return false;
    if (europe(G.CITY_DATA[s.player.home])) return true;
    return Object.keys(list()).some(function (k) { return europe(G.CITY_DATA[+k]); });
  };
  /** 그 나라 왕도 — 첫 군주의 도시 */
  TH.capital = function (realm) {
    var ids = (realm && realm.sponsors) || [];
    for (var i = 0; i < ids.length; i++) { var sp = G.SPONSOR && G.SPONSOR[ids[i]]; if (sp && G.CITY_DATA[sp.city]) return G.CITY_DATA[sp.city]; }
    return null;
  };
  TH.eligible = function (realm) {
    var s = S(); if (!s || !realm || realm.kind !== 'eu' || s.regency) return false;
    if (TH.hasEuropeHome()) return false;
    var c = TH.capital(realm); return !!c && c.id !== s.player.home;
  };
  TH.at = function (cid) { return list()[cid] || null; };

  function grant(realm, c) {
    var s = S();
    list()[c.id] = { realm: realm.id, y: s.date.y, day: s.day };
    G.State.log(realm.name + ' 군주에게서 작위와 함께 ' + c.name + '의 저택을 받았다.');
  }
  TH.grant = grant;
  function lineFor(realm, c) {
    return '작위에는 땅과 지붕이 따르는 법이오. 그대의 집이 바다 건너 멀리 있다 하니, ' + c.name + '에 저택 한 채를 내리겠소.\f' +
      '이 나라 귀족은 그 집에서 손님을 맞고 무도회를 여오. 그대도 이제 이 궁정의 사람이니, 우리 귀족들과 왕자·공주들을 불러 보시오.';
  }
  async function announce(realm, c, sp) {
    var who = sp && G.Sponsor && G.Sponsor.speaker ? G.Sponsor.speaker(sp) : { name: realm.name + '의 시종장' };
    await UI.say(lineFor(realm, c), who);
    await UI.alert('<div class="center"><div style="font-size:17px" class="muted">' + U.esc(realm.name) + ' · 작위 저택</div>' +
      '<div style="font-size:30px;font-weight:800;margin:6px 0">' + U.esc(c.name) + '의 저택</div></div><br>' +
      c.name + '에 「자택」이 생겼습니다. 들어가면 쉬거나 저장할 수 있고, <b>무도회</b>를 열어 유럽의 귀족 아가씨·공주(여성 제독이면 귀공자·왕자)를 맞을 수 있습니다.' +
      '<br><span class="muted">가족은 본디 자택(' + U.esc((G.CITY_DATA[S().player.home] || {}).name || '') + ')에 삽니다.</span>', '저택을 받았다');
    if (G.Audio) G.Audio.sfx('discover');
  }
  /** 서임 직후 (js/systems/court.js finish) */
  TH.onTitle = async function (sp, realm) {
    if (!TH.eligible(realm)) return false;
    var c = TH.capital(realm); grant(realm, c);
    await announce(realm, c, sp);
    return true;
  };
  /** 그 왕도에 들를 때: 유럽 작위는 있는데 집이 없으면 (옛 저장 · 왕녀와 혼인해 받은 작위 등) */
  TH.arrive = async function (c) {
    var s = S(), CT = G.Court; if (!s || !c || !CT || !CT.state || TH.hasEuropeHome()) return false;
    var t = CT.state().titles || {};
    for (var k in t) {
      var realm = G.COURT.realms[k]; if (!realm || !(t[k] > 0) || !TH.eligible(realm)) continue;
      var cap = TH.capital(realm); if (!cap || cap.id !== c.id) continue;
      grant(realm, c);
      await announce(realm, c, G.SPONSOR[realm.sponsors[0]]);
      return true;
    }
    return false;
  };

  // ---------------------------------------------------------------- 건물
  var ES = { icon: 'house', paint: 'mansion', exitLabel: '저택을 나온다' };
  ES.title = function () { return '자택'; };
  function steward(c) { return { name: '집사', portrait: G.Art.withImg(G.Art.npcSpec('estate_steward_' + c.id, 'official', G.Img.folkStyle(c), 'm'), []), lang: 3 }; }
  ES.sub = function (c) { var e = TH.at(c.id), r = e && G.COURT.realms[e.realm]; return (r ? r.name + ' 작위와 함께 받은 저택' : '작위 저택') + ' · 집사가 지킨다'; };
  ES.enter = async function (c) {
    var e = TH.at(c.id); if (!e) return;
    if (!e.seen) {
      e.seen = 1;
      await UI.say('어서 오십시오, 주인님. 이 집을 맡게 된 집사입니다. 방마다 불을 넣어 두었고, 연회장은 언제든 열 수 있습니다.\f무도회를 여시면 이 도시와 이웃 나라의 귀한 댁 자제들께 초대장을 보내겠습니다.', steward(c));
    } else await UI.say(U.pick(['어서 오십시오, 주인님. 집은 늘 그대로 지켜 두었습니다.', '주인님, 먼 길 오셨습니다. 연회장 샹들리에도 닦아 두었습니다.', '오셨군요. 이 도시 귀족들이 주인님 소식을 자주 묻습니다.']), steward(c));
  };
  ES.menu = function (c) {
    var BL = G.Ball, HM = G.Scenes.city.B.home;
    return [
      { label: '쉰다', icon: 'bed', onClick: function () { return ES.rest(c); } },
      BL ? BL.menuItem(c) : null,
      BL ? BL.debutItem(c) : null,
      { label: '항해 일지 기록 (저장)', icon: 'save', onClick: function () { return G.Info.saveMenu(); } },
      HM && HM.bank ? { label: '금고', icon: 'chest', sub: U.num(S().player.bank) + '닢', onClick: function () { return HM.bank(c); } } : null
    ];
  };
  ES.rest = async function (c) {
    var s = S();
    await UI.fade(function () { G.Game.passDays(3); });
    if (S() !== s || (s.life && s.life.end)) return;
    s.player.hp = 100; s.fleet.fatigue = 0;
    await UI.say('저택에서 푹 쉬었다. 몸도 마음도 가벼워졌다.', {});
  };
  TH.B = ES;

  function hook() {
    var Cc = G.Scenes && G.Scenes.city; if (!Cc || TH.hooked) return;
    TH.hooked = true;
    Cc.B.estate = ES;
    var ob = Cc.buildings;
    Cc.buildings = function (c) {
      var out = ob.apply(this, arguments);
      try {
        var s = S();
        if (s && c && TH.at(c.id) && c.id !== s.player.home) {
          var gi = -1; out.forEach(function (b, i) { if (b.kind === 'gate') gi = i; });
          var b = { kind: 'estate', arg: TH.at(c.id).realm, name: '자택', icon: 'house' };
          if (gi >= 0) out.splice(gi, 0, b); else out.push(b);
        }
      } catch (e) { console.error(e); }
      return out;
    };
    var oa = Cc.arrival;
    Cc.arrival = async function (c) {
      var r = await oa.apply(this, arguments);
      try { await TH.arrive(c); } catch (e) { console.error(e); }
      return r;
    };
  }
  TH.hook = hook;
  hook();
  if (!TH.hooked) document.addEventListener('DOMContentLoaded', hook);
})(window.G = window.G || {});
