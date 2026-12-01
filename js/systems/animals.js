/* 동물 발견물의 단서 (자료: js/data/animals.js, G.ANIMALS)
   - 그 동물이 사는 고장(near°, 기본 14° 안)의 도시에 오면 술집 「술을 마신다」나 거리의 마을 사람에게서 이야기를 듣는다.
     직접 그 고장에 와 있으므로 개척 단계와 상관없이 들을 수 있다(단서 출처 'local:도시'·'town:도시').
   - 책으로만 단서가 나오는 동물(bookOnly — 전설·희귀·공룡)은 여기서 다루지 않는다.
   - 반려동물은 서식지 밖에도 지정한 도시에서 만난다. 그 도시에서 단서를 들었으면 그 자리에서 바로 알아본다. */
(function (G) {
  'use strict';
  var U = G.U, AN = {};
  G.Animals = AN;
  var greetedTown;
  function S() { return G.Game.state; }
  function pet(d) { return G.AnimalEncounter && G.AnimalEncounter.petGroup(d); }
  AN.townAt = function (d, id) {
    if (d.how === 'city') return d.city === id;
    // 개·고양이의 성문 밖 서식지는 그대로 두고, 원래 도시에서도 만난다.
    if (d.homeCity != null) return d.homeCity === id && !!pet(d);
    return (G.BALANCE.petTowns[d.id] || []).indexOf(id) >= 0;
  };
  AN.petKnownInTown = async function (c) {
    var town = G.Town && G.Town.runtime();
    if (!town || town === greetedTown || town.hidden || G.UI.busy()) return;
    var d = G.ANIMALS.map(function (id) { return G.DISC[id]; }).find(function (d) {
      return d && pet(d) && AN.townAt(d, c.id) && G.Disc.foundByMe(d.id) && !(S().disc[d.id] || {}).mirage;
    });
    if (d) { greetedTown = town; await G.AnimalEncounter.welcomeCity(d); }
  };
  AN.NEAR = 14;          // 기본: 이 거리(°) 안의 도시에서 그 동물 이야기를 듣는다
  AN.TAVERN = 0.6;       // 술집에서 정보를 살 때 이 고장 동물 이야기가 먼저 나올 확률
  AN.TOWN = 0.35;        // 도시에 들어설 때 마을 사람이 이 고장 동물 이야기를 꺼낼 확률

  /** 이 도시에서 들을 수 있는 이 고장 동물 (아직 모르고, 찾지 않았고, 책으로만 나오는 것이 아닌 것) — 가까운 순 */
  AN.local = function (c) {
    var s = S(); if (!c || !G.ANIMALS) return [];
    var out = [];
    G.ANIMALS.concat(G.PLANTS || []).forEach(function (id) {   // 식물 발견물(js/data/plantdisc.js)도 그 고장에서 듣는다 (2026-10-22)
      var d = G.DISC[id]; if (!d || d.bookOnly || s.hints[id] || G.Disc.foundByMe(id) || !G.Disc.built(d)) return;
      var near = d.near || AN.NEAR, dist = AN.townAt(d, c.id) ? 0 : G.Geo.dist(c.lon, c.lat, d.lon, d.lat);
      if (dist <= near) out.push({ d: d, dist: dist });
    });
    return out.sort(function (a, b) { return a.dist - b.dist; }).map(function (o) { return o.d; });
  };
  /** 하나 고르기: 가까울수록 자주 */
  AN.pick = function (c) {
    var l = AN.local(c); if (!l.length) return null;
    return U.weighted(l, function (d) { return 1 / (1 + G.Geo.dist(c.lon, c.lat, d.lon, d.lat) * 0.25); });
  };
  /** 단서를 들은 뒤: 이 도시에서 보는 동물이면 그 자리에서 찾는다 */
  AN.after = async function (d, c) {
    if (AN.townAt(d, c.id) && !G.Disc.foundByMe(d.id) && G.Disc.needMet(d) && G.Disc.opened(d) && G.Disc.built(d) &&
        G.Game.sceneName === 'city' && S().loc.city === c.id) {
      if (!(G.Scenes.hasReveal && G.Scenes.hasReveal(d))) await G.Scenes.city.mate('제독, 방금 들은 「' + d.name + '」' + U.jx(d.name, '이/가') + ' 바로 저기 있습니다!');
      await G.Disc.find(d, 'city');
    }
  };
  /** 술집 주인에게서 (T.info): 이 고장 동물 이야기를 했으면 true */
  AN.tavern = async function (c, who) {
    if (!U.chance(AN.TAVERN)) return false;
    var d = AN.pick(c); if (!d || !G.Disc.addHint(d.id, 'local:' + c.id)) return false;
    await G.Scenes.city.say(who, U.pick(['이 근방에서는 다들 아는 이야기인데, ', '이 고장에 왔으면 이건 알아 두게. ', d.plant ? '여기 사람이라면 누구나 아는 나무와 꽃 이야기지. ' : '여기 사람이라면 누구나 아는 짐승 이야기지. ']) + G.Disc.hintText(d));
    G.UI.toast('단서를 얻었다: 「' + d.name + '」', 'scroll');
    await AN.after(d, c);
    return true;
  };
  /** 도시에 들어설 때 (C.arrival): 거리의 마을 사람이 이 고장 동물 이야기를 꺼낸다 */
  AN.town = async function (c) {
    // 입항 이야기가 이어지는 사이 도시를 떠났으면(출항·성문·장면 바뀜) 말을 걸지 않는다 — C.npc가 지금 도시를 찾지 못해 오류가 나던 것 (2026-10-31 QA)
    var gs = G.Game.state;
    if (!c || G.Game.sceneName !== 'city' || !gs || !gs.loc || gs.loc.city !== c.id) return;
    if (!U.chance(AN.TOWN)) return AN.petKnownInTown(c);
    var d = AN.pick(c); if (!d || !G.Disc.addHint(d.id, 'town:' + c.id)) return AN.petKnownInTown(c);
    var C = G.Scenes.city, who = C.npc('vendor', '마을 사람');
    who.name = '마을 사람';
    await C.say(who, U.pick(['처음 오신 분인가 보군요. ', '바다 건너 오셨다고요? 그럼 이건 모르시겠네. ', '여기 오셨으면 구경 한번 해 보시구려. ']) + G.Disc.hintText(d));
    G.UI.toast('단서를 얻었다: 「' + d.name + '」', 'scroll');
    await AN.after(d, c);
    if (!AN.townAt(d, c.id)) await AN.petKnownInTown(c);
  };
})(window.G = window.G || {});
