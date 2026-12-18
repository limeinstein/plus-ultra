/* 항구: 출항, 보급, 함대편성, 마을정보, 발표 (선원 모집·내림은 항구와 술집에서 같은 H.crew를 부른다) */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, C = G.Scenes.city;
  function S() { return G.Game.state; }
  var MAX_SHIPS = G.BALANCE.fleetSize;
  G.MAX_SHIPS = MAX_SHIPS;

  var H = { title: '항구', icon: 'anchor', paint: 'harbor', exitLabel: '마을로 돌아간다' };
  C.B.harbor = H;
  H.resident = function (c) { return c.outpost ? null : C.npc('harbormaster', '항구 관리인'); };

  H.enter = async function (c) {
    var sp = G.Scenes.mateSpeaker('first');
    var s = S();
    if (s.loc.via === 'land') {
      // 이 항구에 남겨 둔 배가 있으면 거기에 오를 수 있다 (js/systems/strandfleet.js · 제보 2026-11-06)
      var leftHere = G.Strand && G.Strand.hereByLand(c).length;
      if (leftHere && await G.Strand.offerByLand(c)) G.Game.cityHud();
      else {
        if (G.Colony && G.Colony.isColony(c)) return;
        if (!leftHere) await UI.say('우리 함대는 이 항구에 없습니다. 탐험대로 돌아가 배가 있는 곳까지 가야 합니다.', sp);
        return false;
      }
    }
    var line = c.id === s.player.home ? U.pick(['제독, 역시 모항이 좋군요.', '모항에 돌아오면 안심되는군요.', '출항할 때에는 말해 주십시오. 곧 준비하겠습니다.']) : U.pick(['출항할 때에는 말해 주십시오. 곧 준비하겠습니다.', '제독, 이 마을에서 잠깐 쉽시다.', '배는 잘 정박해 두었습니다.']);
    UI.toast(sp.name + ': ' + line, 'anchor', 2600);
    if (G.SeaMonsters) await G.SeaMonsters.tell(c, sp, false);
  };
  H.sub = function () { return S().loc.via === 'land' ? '함대는 다른 곳에 있습니다' : ''; };
  H.help = function () { return '부관이 출항 준비를 돕습니다'; };
  function monthlyWages(crew) { return G.Cabins.wages() + G.World.crewWage(crew); }
  function wageText(w) { return '한 달 ' + U.num(w) + '닢 · 1년 ' + U.num(12 * w) + '닢'; }
  H.wagePlan = function () {
    var s = S(), w = monthlyWages(), mo = w ? Math.floor(s.player.gold / w) : 0;
    return UI.alert('현재 함대의 동료·선원 급료는 ' + wageText(w) + '입니다.<br>' +
      (w ? '소지금으로 ' + U.num(mo) + '달치를 낼 수 있습니다. ' : '') +
      '급료는 달이 바뀔 때 지급하며 정박 중에도 나갑니다. 도크에서 배를 고르면 맡긴 뒤의 급료를 비교할 수 있습니다.', '급료 계획');
  };
  H.menu = function (c) {
    var s = S(), unrep = G.Disc.freeReports().length;
    var colonyItems = G.Colony ? G.Colony.harborItems(c) : [];
    var monsoon = G.Monsoon && G.Monsoon.rim(c) ? { label: '계절풍 형편', work: 'info', icon: 'wind', sub: G.Monsoon.NAME[G.Monsoon.portNote(c).phase], onClick: function () { return H.monsoon(c); } } : null;
    var town = { label: '마을정보', work: 'info', manual: true, icon: 'map', onClick: function () { return H.townInfo(c); } };
    var announce = { label: '발표', icon: 'flag', sub: unrep ? unrep + '건' : '', dim: !unrep, onClick: function () { return H.announce(c); } };
    var wrecks = G.Shipwrecks && G.Shipwrecks.hasNews(c) ? { label: '난파선 소문', work: 'info', icon: 'ship', sub: G.Shipwrecks.count(),
      onClick: function () { return G.Shipwrecks.harbor(c, H.resident(c) || G.Scenes.mateSpeaker('first')); } } : null;
    if (s.loc.via === 'land') return colonyItems.concat([town, monsoon, wrecks, announce]);
    var monsterNews = G.SeaMonsters && G.SeaMonsters.news(c).length;
    return [
      { label: '출항 준비', icon: 'check', sub: H.prepNote(c), onClick: function () { return H.prep(c); } },
      { label: '출항', depart: true, icon: 'sail', onClick: function () { return H.depart(c); } },
      { label: '선원을 모은다', icon: 'people', sub: C.B.tavern.crewSub(), onClick: function () { return H.crew(c); } },
      monsoon,
      { label: '보급', icon: 'bread', sub: R.daysOfFood() >= 999 ? '' : R.daysOfFood() + '·' + R.daysOfWater() + '일 · 자재 ' + Math.floor(S().fleet.mat || 0), onClick: function () { return H.supply(c); } },
      { label: '함대편성', icon: 'ship', sub: s.fleet.ships.length + '척' + (moored(c).length ? ' +' + moored(c).length : ''), onClick: function () { return H.fleet(c); } },
      { label: '도크', icon: 'anchor', sub: G.Dock.note(c) + (G.Dock.isHome(c) ? ' · 모항' : ''), onClick: function () { return H.dock(c); } },   // 모항 10척 · 다른 항구 3척(2년 뒤 폐기) — js/systems/dock.js
      { label: '급료 계획', icon: 'coin', sub: wageText(monthlyWages()), onClick: H.wagePlan },
      G.VoyagePlans ? { label: '탐험·교역 계획', icon: 'map', sub: '사건 예고·기한·재조사', onClick: function () { return G.VoyagePlans.open(); } } : null,
      town,
      wrecks,
      monsterNews ? { label: '해상 괴물 소식', work: 'info', icon: 'skull', sub: monsterNews + '건', onClick: function () { return G.SeaMonsters.tell(c, G.Scenes.mateSpeaker('first'), true); } } : null,
      announce
    ].concat(colonyItems);
  };
  H.panel = function () { if (S().loc.via !== 'land') return G.Info.fleetPanel(); };

  function moored(c) { return G.Dock.list(c); }   // 도크에 맡긴 배 (예전 이름 「계류」 — 저장 자리 s.moored는 그대로)
  H.moored = moored;

  // ---------------------------------------------------------------- dock (도크 · 선거)
  /** 함대의 배 하나를 이 항구 도크에 맡긴다 */
  async function dockIn(c) {
    var s = S(), D = G.Dock;
    // 맡길 수 없으면 까닭을 창으로 (2026-11-10 사용자 제보 「모항 도크에 3척밖에 안 들어간다」 — 짐·한도·기함 가운데 무엇이 막는지)
    if (s.fleet.ships.length < 2) { await UI.alert('맡길 배가 없습니다.<br><small class="muted">기함은 제독이 타는 배라 도크에 맡길 수 없습니다. 함대에 기함 말고 다른 배가 있어야 합니다.</small>', '도크에 맡길 수 없음'); return false; }
    if (D.full(c)) { await UI.alert(D.fullWhy(c), '도크에 맡길 수 없음'); return false; }
    var ships = s.fleet.ships.slice(1), overs = ships.map(dockOver);
    if (overs.every(function (o) { return o > 0; })) { await UI.alert(cargoWhy(ships, overs), '도크에 맡길 수 없음'); return false; }
    var k = await UI.choose('도크에 맡길 배 (' + D.note(c) + (D.isHome(c) ? ' · 모항' : ' · ' + Math.round(D.keepDays() / 365) + '년 뒤 폐기') + ')', ships.map(function (sh, i) {
      var o = overs[i];
      return { label: U.esc(sh.name) + '호', right: G.SHIP[sh.type].name + ' · 적재 ' + U.num(R.shipCargoCap(sh)) + '통 · 내구 ' + Math.round(sh.hp) + '/' + sh.maxHp + (o > 0 ? ' · <span class="warn-text">짐 ' + U.num(o) + '통 넘침</span>' : ''), value: i, icon: 'ship',
        desc: o > 0 ? '이 배를 빼면 남은 배들의 짐칸이 ' + U.num(o) + '통 모자랍니다.' : '맡긴 뒤 급료 ' + wageText(monthlyWages(Math.min(s.fleet.crew, R.crewMax() - sh.crewMax))) };
    }), { width: 760, text: '<span style="font-size:16px">' + D.capWhy(c) + ' (' + D.note(c) + ', 빈자리 ' + D.free(c) + '척)<br>실은 짐 ' + U.num(R.used()) + '/' + U.num(R.fleetCap()) + '통 — ' + loadText() + '</span>' });
    if (k == null) return false;
    var rs = ships[k];
    if (dockOver(rs) > 0) { await UI.alert(cargoWhy([rs], [dockOver(rs)]), '도크에 맡길 수 없음'); return false; }
    s.fleet.ships.splice(k + 1, 1);
    D.put(c, rs);
    trimCrew();
    UI.toast(rs.name + '호를 ' + c.name + ' 도크에 맡겼다.' + (D.isHome(c) ? '' : ' ' + Math.round(D.keepDays() / 365) + '년 안에 찾으러 오지 않으면 폐기된다.'), 'anchor', 4200);
    return true;
  }
  /** 이 배를 함대에서 빼면 남은 배들의 짐칸에 들어가지 않는 짐 (0이면 뺄 수 있다) — 짐 = 교역품·식량·물·자재·의뢰 짐 (R.used) */
  function dockOver(rs) { return Math.max(0, R.used() - (R.fleetCap() - R.shipCargoCap(rs))); }
  function loadText() {
    var f = S().fleet, q = G.Quest ? G.Quest.load() : 0, out = [];
    [['교역품', R.cargoQty()], ['식량', Math.ceil(f.food || 0)], ['물', Math.ceil(f.water || 0)], ['자재', Math.ceil(f.mat || 0)], ['의뢰 짐', q]].forEach(function (x) { if (x[1] > 0) out.push(x[0] + ' ' + U.num(x[1]) + '통'); });
    return out.length ? out.join(' · ') : '짐 없음';
  }
  /** 짐 때문에 뺄 수 없을 때의 설명 (HTML) */
  function cargoWhy(ships, overs) {
    var best = 0; overs.forEach(function (o, i) { if (o < overs[best]) best = i; });
    var sh = ships[best], left = R.fleetCap() - R.shipCargoCap(sh);
    return '<b>짐이 많아 ' + (ships.length > 1 ? '어느 배도' : U.esc(sh.name) + '호를') + ' 함대에서 뺄 수 없습니다.</b><br>' +
      '실은 짐 <b>' + U.num(R.used()) + '통</b> (' + loadText() + ') · 함대 적재량 ' + U.num(R.fleetCap()) + '통<br>' +
      U.esc(sh.name) + '호(적재 ' + U.num(R.shipCargoCap(sh)) + '통)를 빼면 적재량이 ' + U.num(left) + '통이 되어 <b class="warn-text">' + U.num(overs[best]) + '통</b>이 넘칩니다.' +
      '<br><small class="muted">교역소에서 짐을 팔거나, 식량·물을 덜 실으면 맡길 수 있습니다. 식량·물·자재도 짐칸을 차지합니다.</small>';
  }
  H.dockWhy = function (c) {   // 도크 창에 보여 줄 한 줄: 지금 맡길 수 있는지
    var s = S(), D = G.Dock, ships = s.fleet.ships.slice(1);
    if (!ships.length) return '기함 말고는 맡길 배가 없습니다.';
    if (D.full(c)) return '도크가 가득 찼습니다 — ' + D.capWhy(c) + '.';
    var ok = ships.filter(function (sh) { return dockOver(sh) <= 0; }).length;
    if (!ok) return '짐이 많아 지금은 어느 배도 뺄 수 없습니다 (실은 짐 ' + U.num(R.used()) + '/' + U.num(R.fleetCap()) + '통).';
    return '지금 맡길 수 있는 배 ' + ok + '/' + ships.length + '척 · 빈자리 ' + D.free(c) + '척' + (ok < ships.length ? ' (나머지는 빼면 짐이 넘침)' : '');
  };
  /** 이 항구 도크의 배 하나를 함대에 넣는다 */
  async function dockOut(c) {
    var s = S(), D = G.Dock, dock = D.list(c);
    if (!dock.length) { UI.toast('이 항구 도크에 맡긴 배가 없습니다.', 'info'); return false; }
    if (s.fleet.ships.length >= MAX_SHIPS) { UI.toast('함대가 가득 찼습니다. (' + MAX_SHIPS + '척)', 'info'); return false; }
    var j = await UI.choose('도크에서 꺼낼 배', dock.map(function (sh, i) { return { label: U.esc(sh.name) + '호', right: G.SHIP[sh.type].name + ' · 내구 ' + Math.round(sh.hp) + '/' + sh.maxHp, desc: D.leftText(c, sh), value: i, icon: 'ship' }; }), { width: 620 });
    if (j == null) return false;
    var sh = D.take(c, j);
    s.fleet.ships.push(sh);
    if (G.ShipSprite) G.ShipSprite.want(G.ShipSprite.fleetTypes());
    R.tidyCaptains(); if (G.CrewAuto) G.CrewAuto.refresh();
    UI.toast(sh.name + '호를 도크에서 꺼내 함대에 넣었다.', 'ship');
    return true;
  }
  H.dockIn = dockIn; H.dockOut = dockOut;
  /** 「도크」 창: 이 항구 도크의 배와 남은 기한, 다른 항구 도크 목록 */
  H.dock = async function (c) {
    var s = S(), D = G.Dock;
    for (;;) {
      var dock = D.list(c), yrs = Math.round(D.keepDays() / 365);
      var html = '<div style="font-size:16px;margin-bottom:8px" class="muted">함대에서 뺀 배를 도크에 맡겨 둡니다. 모항(' + U.esc((G.CITY_DATA[s.player.home] || {}).name || '') + ') 도크에는 ' + D.cap(s.player.home) + '척까지 기한 없이, 다른 항구 도크에는 ' + (D.isHome(c) ? D.cap(-1) : D.cap(c)) + '척까지 맡길 수 있고 ' + yrs + '년이 지나면 폐기됩니다.</div>' +
        '<div style="font-size:16px;margin-bottom:8px">' + U.esc(H.dockWhy(c)) + '</div>' +
        '<h4 style="margin:4px 0 6px">' + U.esc(c.name) + ' 도크 — ' + dock.length + '/' + D.cap(c) + '척' + (D.isHome(c) ? ' <span class="tag">모항</span>' : '') + '</h4>' +
        (dock.length ? '<table class="tbl"><tr><th></th><th>선명</th><th>선종</th><th>기한</th><th class="num">내구력</th><th class="num">선원</th><th class="num">적재</th><th class="num">대포</th></tr>' +
          dock.map(function (sh) { return shipRow(sh, '도크', D.leftText(c, sh)); }).join('') + '</table>' : '<div class="muted">맡긴 배가 없습니다.</div>');
      var others = Object.keys(s.moored || {}).filter(function (k) { return +k !== c.id && s.moored[k] && s.moored[k].length; });
      if (others.length) {
        html += '<div class="sep"></div><h4 style="margin:0 0 6px">다른 항구의 도크</h4><div style="font-size:16px;line-height:1.7">' + others.map(function (k) {
          var oc = G.CITY_DATA[k];
          return '<b>' + U.esc(oc ? oc.name : '?') + '</b>' + (D.isHome(+k) ? ' <span class="tag">모항</span>' : '') + ' — ' + s.moored[k].map(function (sh) { var l = D.left(+k, sh); return U.esc(sh.name) + '호' + (l != null ? ' <span class="' + (l <= 90 ? 'warn-text' : 'muted') + '">(' + D.leftText(+k, sh) + ')</span>' : ''); }).join(' · ');
        }).join('<br>') + '</div>';
      }
      var v = await UI.window({ title: '도크 — ' + c.name, icon: 'anchor', width: 980, html: html, buttons: [
        { label: '도크에서 꺼낸다', value: 'out' }, { label: '도크에 맡긴다', value: 'in' }, { label: '닫는다', value: null, cls: 'navy' }] }).result;
      if (!v) break;
      if (v === 'out') await dockOut(c); else if (v === 'in') await dockIn(c);
    }
  };

  // ---------------------------------------------------------------- depart
  H.depart = async function (c) {
    var s = S(), f = s.fleet;
    if (!f.ships.length) { await C.mate('제독, 배를 손에 넣지 않으면 바다에 나갈 수 없습니다.'); return; }
    if (G.Imjin && G.Imjin.portShut(c)) { await G.Imjin.portShutSay(); return; }   // 임진왜란: 부산포 어귀를 왜선이 막았다 (js/systems/imjin.js)
    var cm = R.crewMin();
    if (f.crew < Math.ceil(cm / 3) || f.crew < 5) { await C.mate('선원이 모자랍니다. 이래서는 출항할 수 없습니다!'); return; }
    if (f.crew < cm) {
      var ok0 = await C.mateAsk('제독, 선원이 모자랍니다. 이대로라면 함대의 속도가 늦어지지만, 괜찮으십니까?', [{ label: '그대로 출항', value: true }, { label: '그만둔다', value: false }]);
      if (!ok0) return;
    }
    var days = Math.min(R.daysOfFood(), R.daysOfWater());
    if (days < 2) { await C.mate('이것만으로는 보급 물자가 모자랍니다!'); return; }
    if (R.skill('nav') === 0) await C.mate('제독, 우리 함대에는 항해술을 아는 사람이 없습니다. 항해가 더뎌질 테니 좋은 항해사를 구하십시오.');
    var txt = days >= 40 ? '준비 만반입니다. 언제라도 출항할 수 있습니다! 출항하겠습니까?' : days + '일 정도 항해할 수 있다고 생각합니다. 출항하겠습니까?';
    if (s.player.gold < monthlyWages()) txt += '\n소지금이 다음 급료 ' + U.num(monthlyWages()) + '닢보다 적습니다.';
    txt += '\n출항하면 ' + R.portDays() + '일이 지납니다. 준비에는 시간과 피로가 들지 않습니다.';
    var nAuto = autoCount(c), autoTo = null;   // 묻기 전에는 갈 수 있는 곳이 있는지만 센다 (날수는 자동항해를 고른 뒤에)
    var go = await C.mateAsk(txt, [{ label: '출항한다', value: true },
      { label: nAuto ? '자동항해로 출항한다 (목적지를 고른다)' : '자동항해로 출항한다 — 이 항구에서 익힌 항로가 없다', value: 'auto', icon: 'anchor', dis: !nAuto },
      { label: '그만둔다', value: false }]);
    if (go === 'auto') {
      var dests = autoDests(c);
      if (!dests.length) return;
      autoTo = await pickAutoDest(c, dests, days);
      if (autoTo == null) return;
    } else if (!go) return;
    if (s.player.wife && c.id === (R.seat ? R.seat() : s.player.home)) await UI.say(s.player.wifeAboard   // 아내가 배에 함께 탔다면 배웅이 아니라 함께 떠나는 말 (2026-10-21)
      ? U.pick(['자, 가요! 집은 이웃 아주머니께 부탁해 뒀어요.', '이번엔 어디까지 데려가 줄 거예요? 저도 해도 볼 줄 알아요.', '바다 냄새가 벌써 좋네요. 출항해요, 당신.'])
      : U.pick(['부디, 무사히 돌아 오세요.', '꼭 돌아오세요.', '엉뚱한 짓은 하지 말아요. 기다리고 있을 테니.']), G.Family ? G.Family.wifeSpeaker() : {});
    if (S() !== s || G.Game.timeStopped()) return;
    // 출항 준비에 난이도의 1·3·10일 (R.portDays — 입항 때가 아니라 출항 때. 2026-11-11 피드백)
    var pdays = R.portDays();
    if (pdays > 0) {
      // 아직 항구에 머무는 준비 기간: 날짜만 넘긴다. 바다의 runDay(식량·물 소비)는 호출하지 않는다.
      var before = s.day, dmsg = await G.Game.passDays(pdays, true); G.Game.refreshHud();
      if (s.day > before) UI.toast('출항으로 ' + (s.day - before) + '일이 지났다.', 'calendar', 2600);
      dmsg.forEach(function (m) { if (m && m.text) UI.toast(m.text, m.icon || 'calendar', m.history ? 5200 : 3400); });
    }
    if (G.Game.timeStopped()) return;
    await G.Game.launch('출항할 바다를 준비하는 중…', function () {
      if (S() !== s || G.Game.timeStopped()) return;
      s.flags.departed = true;
      if (G.CrewAuto) G.CrewAuto.refresh();
      if (c.id === s.player.home) s.circ = { cum: 0, from: c.id };
      G.Game.go('sea', autoTo != null ? { depart: c.id, autoTo: autoTo } : { depart: c.id });
    }, 'sea');
  };
  function autoIds(c) {
    if (!G.Routes) return [];
    return G.Routes.reachable(c.id)   // 곧장 오간 항구 + 이어진 항로망의 항구 (js/systems/routes.js)
      .filter(function (id) { var o = G.CITY_DATA[id]; return o && o.port && R.cityExists(o); });
  }
  /** 이 항구에서 자동항해로 갈 수 있는 항구 수 (출항 질문에 쓴다 — 날수는 셈하지 않는다) */
  function autoCount(c) { return autoIds(c).length; }
  H.autoCount = autoCount;
  /** 이 항구에서 자동항해로 갈 수 있는 항구 (익힌 항로 — G.Routes), 항해 날수 순.
      재 둔 뱃길·다녀온 날수·경유 항로의 합을 쓰고, 지나치게 긴 근거리 기록만 짧게 확인한다. rough=true면 어림.
      목적지를 고른 뒤에는 그 한 곳까지의 뱃길과 지금 실은 보급을 다시 확인한다. */
  function autoDests(c) {
    return autoIds(c)
      .map(function (id) { var e = G.Routes.roughDays(c.id, id); return { c: G.CITY_DATA[id], days: e.days, rough: e.rough }; })
      .sort(function (x, y) { return (x.days || 999) - (y.days || 999); });
  }
  H.autoDests = autoDests;
  /* 자동항해 목적지 고르기 (2026-10-20 사용자 요청)
     · 항구마다 이 항구에서 본 방향(북동쪽 …)과 날수
     · 갈 수 있는 항구가 10곳을 넘으면: 즐겨찾기 → 가까운 항구 5곳 → 나머지는 지역(이베리아·서지중해·흑해 …)별로 묶어 눌러서 펼친다
       지역 묶음이 10개가 되면 대륙(유럽·중동·동남아시아·동아시아 …)으로 묶는다. 지역·대륙은 가까운 곳부터, 가장 가까운 묶음이 8곳 이하면 펼친 채로
     · ☆을 누르면 즐겨찾기 (최대 10곳, s.autoFav = [도시 id]) — 즐겨찾기는 늘 맨 위 */
  var FAV_MAX = 10, NEAR_N = 5, GROUP_FROM = 10, AREA_MAX = 10;
  // 지역 → 대륙
  var CONT = {
    '이베리아': '유럽', '대서양 섬': '유럽', '프랑스 서해안': '유럽', '브리튼·아일랜드': '유럽', '북해·저지대': '유럽', '발트해·스칸디나비아': '유럽',
    '서지중해·이탈리아': '유럽', '동지중해': '유럽', '흑해': '유럽',
    '마그레브': '중동·북아프리카', '레반트·이집트': '중동·북아프리카', '홍해·아덴': '중동·북아프리카', '페르시아만·오만': '중동·북아프리카',
    '서아프리카': '아프리카', '남아프리카': '아프리카', '동아프리카': '아프리카',
    '인도 서해안': '인도', '실론·벵골만': '인도',
    '인도차이나·시암': '동남아시아', '말라카·수마트라': '동남아시아', '향료제도·자와': '동남아시아',
    '중국 남부': '동아시아', '중국 북부': '동아시아', '조선': '동아시아', '일본': '동아시아', '시베리아': '동아시아',
    '오세아니아': '오세아니아',
    '누벨프랑스': '북아메리카', '북아메리카 동해안': '북아메리카', '북아메리카 서해안': '북아메리카', '카리브해·누에바 에스파냐': '북아메리카',
    '브라질·라플라타': '남아메리카', '남아메리카 태평양': '남아메리카'
  };
  /** 항구의 지역 (자동항해 목적지 묶음) */
  function areaOf(c) {
    var la = c.lat, lo = c.lon;
    switch (c.region) {
      case 0: return lo < -12 ? '대서양 섬' : '이베리아';
      case 1: return (lo >= 10.5 && la >= 53.8) || la >= 58 ? '발트해·스칸디나비아' : lo < 1.8 && la >= 50.3 ? '브리튼·아일랜드' : la < 50.3 ? '프랑스 서해안' : '북해·저지대';
      case 2: return lo > 27.4 && la > 41.05 ? '흑해' : lo < 16 && la < 37 ? '마그레브' : lo >= 19 ? '동지중해' : '서지중해·이탈리아';
      case 3: return la > 30 ? '마그레브' : lo < 25 && la > -17 ? '서아프리카' : lo < 25 ? '남아프리카' : '동아프리카';
      case 4: return la > 29 && lo < 40 ? '레반트·이집트' : lo < 46 ? '홍해·아덴' : '페르시아만·오만';
      case 5: return lo < 79 ? '인도 서해안' : '실론·벵골만';
      case 6: return lo >= 124.5 && la >= 33 ? '조선' : la < 27 ? '중국 남부' : '중국 북부';
      case 7: return '시베리아';
      case 8: return la < -10 && lo > 140 ? '오세아니아' : la >= 8 && lo < 111 ? '인도차이나·시암' : lo < 107 ? '말라카·수마트라' : '향료제도·자와';
      case 9: return '일본';
      case 10:
        if (lo < -115) return '북아메리카 서해안';
        if (la >= 44) return '누벨프랑스';
        if (la >= 29) return '북아메리카 동해안';
        if (la >= 8 && lo > -101 && lo < -59) return '카리브해·누에바 에스파냐';
        if (lo < -69 && la < 8) return '남아메리카 태평양';
        return '브라질·라플라타';
    }
    return (G.REGIONS && G.REGIONS[c.region]) || '그 밖';
  }
  H.areaOf = areaOf;
  H.contOf = function (c) { var a = areaOf(c); return CONT[a] || a; };
  var DIRS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  /** a에서 본 b의 방향 (대권 첫 방위, 8방위) */
  function dirName(a, b) {
    var r = Math.PI / 180, la1 = a.lat * r, la2 = b.lat * r, dl = (b.lon - a.lon) * r;
    var y = Math.sin(dl) * Math.cos(la2), x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dl);
    var brg = (Math.atan2(y, x) / r + 360) % 360;
    return DIRS[Math.round(brg / 45) % 8];
  }
  H.dirName = dirName;
  function favs() { var s = S(); return s.autoFav || (s.autoFav = []); }
  H.favs = favs;
  /** 즐겨찾기 넣기·빼기 → true(넣음) · false(뺌) · null(10곳이 다 참) */
  H.toggleFav = function (id) {
    var f = favs(), i = f.indexOf(id);
    if (i >= 0) { f.splice(i, 1); return false; }
    if (f.length >= FAV_MAX) return null;
    f.push(id); return true;
  };
  /** 출항하면서 자동항해할 항구를 고른다 → 도시 id (그만두면 null). 보급이 모자라 보이면 한 번 더 묻는다 */
  async function pickAutoDest(c, dests, days) {
    var open = {}, opened0 = false;   // 펼친 지역 (처음에는 가장 가까운 묶음을 펼쳐 둔다)
    var grouped = dests.length > GROUP_FROM;
    // 「해도에서 고르기」: 목록 대신 해도를 펴서 항구를 눌러 고른다 (2026-10-25 사용자 요청).
    //   단추가 하나뿐인 창은 Enter·바탕 누름이 그 단추로 가므로(UI.window solo) clickAny: false — Enter는 지금처럼 목록의 항구를 고른다
    var win = UI.window({ title: '자동항해 — 어디로 갈까요?', icon: 'anchor', width: 680, clickAny: false, summary: true,
      html: '<div style="font-size:17px;margin-bottom:8px;line-height:1.45">익힌 항로의 항구입니다. 고르면 그 항구까지 뱃길을 찾아 ×' + ((G.FX && G.FX.autoSailSpeed) || 4) + ' 배속으로 가서 입항합니다(방향키·바다를 누르면 손으로 몬다). 실은 보급: 약 ' + days + '일분.' +
        '<br><span class="muted" style="font-size:15px">날수는 익힌 뱃길 기준 · 출항 전에 현재 함대의 뱃길과 보급을 다시 확인합니다.<br>방향은 이 항구에서 본 것 · ☆을 누르면 즐겨찾기 (' + FAV_MAX + '곳까지 · 맨 위에)</span></div><div class="choices autodest" style="max-height:450px;overflow-y:auto;padding-right:4px"></div>',
      buttons: [{ label: '해도에서 고르기', icon: 'map', id: 'chartBtn', onClick: function () { pickOnChart(c, dests, win); return false; } }] });
    var box = win.content.querySelector('.autodest');
    function row(x) {
      var fav = favs().indexOf(x.c.id) >= 0, short = x.days != null && x.days > days, rt = G.Routes.get(c.id, x.c.id);
      var d = U.el('div', 'choice', G.icon('anchor') + '<span>' + U.esc(x.c.name) + ' <small class="muted">' + U.esc(areaOf(x.c) + (R.cityOwner(x.c) ? ' · ' + R.cityOwner(x.c) : '')) + '</small></span>' +
        '<span class="r">' + dirName(c, x.c) + '쪽' + (x.days != null ? ' · 약 ' + x.days + '일' + (x.rough ? '<small class="muted">(어림)</small>' : '') : '') + (short ? ' · <span class="warn-text">보급 모자람</span>' : '') + '</span>' +
        '<span class="fav-star' + (fav ? ' on' : '') + '" title="' + (fav ? '즐겨찾기에서 뺀다' : '즐겨찾기') + '">' + (fav ? '★' : '☆') + '</span>');
      d.dataset.summaryLabel = x.c.name;
      d.dataset.summaryText = '';
      // 항구가 많은 목록에서도 읽을 때만 경유 항구를 구한다.
      d.summaryDescription = function () { return G.Routes.label(c.id, x.c.id) + (rt && rt.best ? ' · 가장 빨랐던 항해 ' + rt.best + '일' : ''); };
      d.onclick = function (e) {
        if (e.target.classList.contains('fav-star')) {
          e.stopPropagation();
          var r0 = H.toggleFav(x.c.id);
          if (r0 === null) UI.toast('즐겨찾기는 ' + FAV_MAX + '곳까지입니다. 하나를 빼고 넣으세요.', 'star', 3200);
          draw(); return;
        }
        win.close(x.c.id);
      };
      return d;
    }
    function head(text, n, key) {
      var h = U.el('div', key ? 'choice autodest-group' : 'autodest-head', (key ? '<span class="tri">' + (open[key] ? '▾' : '▸') + '</span>' : '') + '<span>' + text + '</span>' + (n != null ? '<span class="r">' + n + '곳</span>' : ''));
      if (key) h.onclick = function () { open[key] = !open[key]; draw(); };
      return h;
    }
    function draw() {
      var top = box.scrollTop; box.innerHTML = '';
      var goal = S().yardDestination, dest = goal != null && dests.find(function (x) { return x.c.id === goal; });
      if (dest) { box.appendChild(head('조선소 연구 · 수첩에서 고른 항구')); box.appendChild(row(dest)); }
      var fv = favs(), favRows = dests.filter(function (x) { return x !== dest && fv.indexOf(x.c.id) >= 0; });
      var rest = dests.filter(function (x) { return x !== dest && fv.indexOf(x.c.id) < 0; });
      if (!grouped) {
        if (favRows.length) { box.appendChild(head('★ 즐겨찾기')); favRows.forEach(function (x) { box.appendChild(row(x)); }); box.appendChild(head('그 밖의 항구')); }
        rest.forEach(function (x) { box.appendChild(row(x)); });
      } else {
        if (favRows.length) { box.appendChild(head('★ 즐겨찾기', favRows.length)); favRows.forEach(function (x) { box.appendChild(row(x)); }); }
        var near = rest.slice(0, NEAR_N), far = rest.slice(NEAR_N);
        if (near.length) { box.appendChild(head('가까운 항구', near.length)); near.forEach(function (x) { box.appendChild(row(x)); }); }
        // 지역별로 묶고, 지역이 10개가 되면 대륙별로 — dests는 가까운 순이라 가까운 묶음이 먼저 온다
        var byArea = far.map(function (x) { return areaOf(x.c); }), nArea = byArea.filter(function (a, i) { return byArea.indexOf(a) === i; }).length;
        var cont = nArea >= AREA_MAX, groups = {}, order = [];
        far.forEach(function (x, i) { var k = cont ? (CONT[byArea[i]] || byArea[i]) : byArea[i]; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(x); });
        if (order.length && !opened0) { opened0 = true; if (groups[order[0]].length <= 8) open[order[0]] = true; }   // 가장 가까운 묶음이 작으면 펼쳐 둔다
        if (order.length) box.appendChild(head(cont ? '대륙별 항구 <small class="muted">(가까운 대륙부터)</small>' : '지역별 항구 <small class="muted">(가까운 지역부터)</small>'));
        order.forEach(function (k) {
          var g = groups[k], d0 = g[0];
          box.appendChild(head(U.esc(k) + ' <small class="muted">— ' + dirName(c, d0.c) + '쪽' + (d0.days != null ? ' · 약 ' + d0.days + '일부터' : '') + '</small>', g.length, k));
          if (open[k]) g.forEach(function (x) { var r1 = row(x); r1.classList.add('autodest-sub'); box.appendChild(r1); });
        });
      }
      box.scrollTop = top;
      var first = box.querySelector('.choice:not(.dis)'); if (first && !box.querySelector('.kbd-focus')) first.classList.add('kbd-focus');
    }
    draw();
    var v = await win.result;
    if (v == null) return null;
    var d;
    // 옛 최단 기록이나 직선거리에 여유 배수를 곱해도 현재 선속·대륙 우회에 필요한 보급을 보장하지 못한다.
    // 고른 한 곳은 항상 실제 뱃길과 현재 함대 속력으로 확인한다. 잰 뱃길은 다음 목록에서도 재사용한다.
    if (G.Nav && !G.Nav.ready()) G.Nav.init();
    var ex = G.Routes.estDays(c.id, v);
    if (ex == null) { await C.mate('제독, 그 항구까지의 뱃길을 확인하지 못했습니다. 다른 목적지를 골라 주십시오.'); return null; }
    d = { c: G.CITY_DATA[v], days: ex, rough: false };
    days = Math.min(R.daysOfFood(), R.daysOfWater());
    if (d && d.days != null && d.days > days) {
      var ok = await C.mateAsk('제독, ' + d.c.name + '까지는 ' + d.days + '일쯤 걸리는데 식량·물은 ' + days + '일분뿐입니다. 그대로 떠나시겠습니까?', [{ label: '그대로 출항', value: true }, { label: '그만둔다', value: false }]);
      if (!ok) return null;
    }
    return v;
  }
  H.pickAutoDest = pickAutoDest;
  /** 해도를 펴서 자동항해 목적지를 고른다 (2026-10-25 사용자 요청) — 바다의 「해도」 창과 같은 G.ChartView.
      처음 보이는 범위는 이 항구와 갈 수 있는 항구를 모두 담게. 청록 모서리 = 이 항구에서 자동항해할 수 있는 항구(ref).
      항구를 누르면 요약 아래 「○○로 자동항해」 단추 — 누르면 목록 창(listWin)도 그 항구로 닫혀 pickAutoDest가 보급 점검을 이어 간다.
      익힌 항로가 없는 항구는 단추 없이 요약만(요약에 「바닷길 따라 (자동항해 아님)」이 나온다). 해도 창을 닫으면 목록으로 돌아간다. */
  async function pickOnChart(c, dests, listWin) {
    var by = {}, W = 1120, Hh = 560, lo0 = c.lon, lo1 = c.lon, la0 = c.lat, la1 = c.lat;
    dests.forEach(function (x) { by[x.c.id] = x; lo0 = Math.min(lo0, x.c.lon); lo1 = Math.max(lo1, x.c.lon); la0 = Math.min(la0, x.c.lat); la1 = Math.max(la1, x.c.lat); });
    var span = Math.min(360, Math.max(30, (lo1 - lo0) * 1.25 + 8, ((la1 - la0) * 1.25 + 8) * W / Hh));
    var cw = UI.window({ title: '자동항해 — 해도에서 고르기', icon: 'map', width: 1180,
      html: '<div class="chartwrap"></div><div class="muted" style="font-size:15px;margin-top:6px">청록 모서리가 있는 항구가 ' + U.esc(c.name) + '에서 자동항해로 갈 수 있는 곳입니다. 항구를 누르면 요약과 「자동항해」 단추가 나옵니다 · 휠·＋/－로 확대, 끌어서 이동. 창을 닫으면 목록으로 돌아갑니다.</div>' });
    G.ChartView.mount(cw.content.querySelector('.chartwrap'), {
      w: W, h: Hh, center: [(lo0 + lo1) / 2, (la0 + la1) / 2], span: span, ref: c.id, actionsTop: true,
      actions: function (t) {
        var x = by[t.id]; if (!x) return [];
        return [{ label: t.name + U.jx(t.name, '으로/로') + ' 자동항해' + (x.days != null ? ' (약 ' + x.days + '일' + (x.rough ? ', 어림' : '') + ')' : ''), icon: 'anchor', fn: function () { cw.close(t.id); } }];
      }
    });
    var v = await cw.result;
    if (v != null) listWin.close(v);
  }
  H.pickOnChart = pickOnChart;

  // ---------------------------------------------------------------- 출항 준비 (선원·수리·보급을 한 번에)
  function prepPlan(c, days) {
    var s = S(), f = s.fleet;
    var cm = R.crewMin(), cx = R.crewMax();
    var crewTo = Math.min(cx, Math.max(f.crew, cm + Math.min(4, cx - cm)));
    var hire = Math.max(0, crewTo - f.crew), hireCost = hire * R.hireCost(c);
    var yard = R.facilities(c).shipyard;
    var broken = f.ships.filter(function (sh) { return sh.hp < sh.maxHp; });
    var repCost = yard ? U.sum(broken, C.B.shipyard.repairCost) : 0;
    var use = R.dailyUse(crewTo), price = R.supplyCost(c);
    // 자재: 배마다 3통 + 6통을 채워 둔다 (바다 위 수리용)
    var matTo = Math.max(f.mat || 0, 6 + f.ships.length * 3), needM = Math.ceil(matTo - (f.mat || 0));
    function stores(d) { return { food: Math.max(f.food, d * use), water: Math.max(f.water, d * use), mat: matTo }; }
    function maxSupply(cargo) {
      var lo = 0, hi = Math.max(0, Math.floor(R.fleetCap() / (use * 2)));
      while (lo < hi) { var mid = Math.ceil((lo + hi) / 2); if (supplyFree(stores(mid), crewTo, cargo) >= -1e-9) lo = mid; else hi = mid - 1; }
      return lo;
    }
    var maxDays = maxSupply(), maxEmpty = maxSupply({});
    var d = Math.min(days, maxDays);
    var needF = Math.max(0, d * use - f.food), needW = Math.max(0, d * use - f.water);
    var supCost = Math.ceil(needF) * price + Math.ceil(needW) * R.waterCost(c) + needM * R.matCost(c);
    return { crewTo: crewTo, hire: hire, hireCost: hireCost, yard: yard, broken: broken, repCost: repCost, matTo: matTo, needM: needM,
      days: d, maxDays: maxDays, maxEmpty: maxEmpty, cargo: R.cargoQty(), use: use, supCost: supCost, total: hireCost + repCost + supCost };
  }
  H.prepNote = function (c) {
    var s = S(), f = s.fleet; if (!f.ships.length) return '';
    var lacks = [];
    if (f.crew < R.crewMin()) lacks.push('선원');
    if (Math.min(R.daysOfFood(), R.daysOfWater()) < 20) lacks.push('보급');
    if (R.facilities(c).shipyard && f.ships.some(function (sh) { return sh.hp < sh.maxHp * 0.9; })) lacks.push('수리');
    return lacks.length ? lacks.join('·') + ' 필요' : '준비됨';
  };
  /** 이 항구에서 자동항해로 갈 수 있는 곳과 곧 열릴 항로 */
  function routesFrom(c) {
    if (!G.Routes) return '';
    var mine = G.Routes.list().filter(function (r) { return r.a === c.id || r.b === c.id; });
    if (!mine.length) return '<div class="plan-note" style="margin-bottom:8px">이 항구에서 자동항해로 갈 수 있는 곳이 아직 없습니다. 이 항구에서 출항해 다른 항구에 곧장 입항하면(또는 그 반대) 두 항구 사이의 자동항해가 열립니다.</div>';
    var other = function (r) { return G.CITY_DATA[r.a === c.id ? r.b : r.a].name; };
    var open = mine.filter(function (r) { return r.open; }).map(other), soon = mine.filter(function (r) { return !r.open; }).map(function (r) { return other(r) + ' ' + r.n + '/' + r.need; });
    var net = G.Routes.reachable(c.id).filter(function (id) { return !G.Routes.direct(c.id, id) && G.CITY_DATA[id].port && R.cityExists(G.CITY_DATA[id]); }).map(function (id) { return G.CITY_DATA[id].name; });
    return '<div class="plan-note" style="margin-bottom:8px">' + (open.length ? '자동항해: <b>' + open.join('·') + '</b>' : '자동항해로 갈 수 있는 곳 없음') +
      (net.length ? ' · 이어진 항로망으로: ' + net.slice(0, 12).join('·') + (net.length > 12 ? ' 외 ' + (net.length - 12) + '곳' : '') : '') + (soon.length ? ' · 익히는 중: ' + soon.join(', ') : '') + '</div>';
  }
  /** 계절풍 바다 연안 항구: 지금 부는 계절풍과 바뀌는 날 */
  function monsoonNote(c) {
    var n = G.Monsoon ? G.Monsoon.portNote(c) : null;
    return n ? '<div class="plan-note" style="margin-bottom:8px">' + G.icon('wind') + '<b>계절풍</b> — ' + U.esc(n.text) + '</div>' : '';
  }
  H.monsoonNote = monsoonNote;
  /** 라임 없이 오래 바다에 있으면 괴혈병 — 한 번에 실을 수 있는 날수가 번지는 날을 넘을 때만 한 줄 */
  function scurvyNote(c, probe, plan) {
    if (plan || !G.Scenes.sea.scurvyOnset || G.Plan.limes() > 0) return '';
    var onset = G.Scenes.sea.scurvyOnset(); if (probe.maxDays <= onset) return '';
    var here = C.B.market && R.facilities(c).market && C.B.market.stock(c).some(function (it) { return it.id === 'lime'; });
    return '<div class="plan-note" style="margin-bottom:8px">' + G.icon('drop') + '라임 절임 없이 바다에 <b>' + onset + '일</b> 넘게 있으면 괴혈병이 번집니다. ' + (here ? '이 도시 시장에서 팝니다.' : '이베리아·지중해·동아프리카·중근동·인도의 시장에서 팝니다.') + '</div>';
  }
  /** 싣고 있는 교역품 때문에 식량·물을 덜 싣게 되면 알려 준다 */
  function cargoNote(probe) {
    if (!probe.cargo || probe.maxEmpty - probe.maxDays < 3) return '';
    return '<div class="plan-note" style="margin-bottom:8px">' + G.icon('sack') + '교역품 <b>' + U.num(probe.cargo) + '통</b>이 짐칸을 차지해 식량·물은 최대 <b>' + probe.maxDays + '일분</b>까지 실을 수 있습니다. (짐이 없으면 ' + probe.maxEmpty + '일분)</div>';
  }
  /** 원정 계획에 이미 뱃길의 계절풍 안내가 들어가면 항구 안내는 겹치므로 뺀다 */
  function planWind(plan) { return !!(plan && G.Monsoon && plan.from && plan.goal && G.Monsoon.advice(plan.from, plan.goal)); }
  H.prep = async function (c) {
    var s = S(), f = s.fleet;
    if (!f.ships.length) { await C.mate('제독, 배가 없으면 출항 준비도 할 수 없습니다.'); return; }
    var last = s.lastSupply || 40;
    var probe = prepPlan(c, 9999);
    if (probe.maxDays < 2) { await C.mate('짐칸이 꽉 차서 식량과 물을 실을 자리가 없습니다. 짐을 먼저 파십시오.'); return; }
    // 계약이 있으면 원정 계획(왕복 일수·기한·보급)을 함께 보여 준다
    var plan = G.Plan ? G.Plan.forContract() : null;
    var quick = [{ label: '20일', value: Math.min(probe.maxDays, 20) }, { label: '40일', value: Math.min(probe.maxDays, 40) }, { label: '60일', value: Math.min(probe.maxDays, 60) }, { label: '최대', value: probe.maxDays }];
    if (plan) quick.unshift({ label: '목표까지 ' + Math.min(probe.maxDays, plan.oneWaySafe) + '일', value: Math.min(probe.maxDays, plan.oneWaySafe) }, { label: '왕복 ' + Math.min(probe.maxDays, plan.need) + '일', value: Math.min(probe.maxDays, plan.need) });
    var d = await UI.number({
      title: '출항 준비', width: plan ? 720 : 560,
      text: (G.VoyagePlans ? G.VoyagePlans.departureHtml() : '') + (plan ? G.Plan.html(plan, probe.maxDays) : '') + (planWind(plan) ? '' : monsoonNote(c)) + cargoNote(probe) + scurvyNote(c, probe, plan) + routesFrom(c) + '부관이 선원을 채우고' + (probe.yard ? ' 배를 고치고' : '') + ' 식량·물과 수리 자재(' + probe.matTo + '통까지)를 싣습니다. 따로 정하려면 항구의 「보급」을 쓰십시오. 며칠 항해할 만큼 준비할까요?',
      min: 5, max: probe.maxDays, value: Math.min(probe.maxDays, plan ? Math.max(20, plan.need) : Math.max(20, last)), unit: '일분',
      quick: quick,
      info: function (v) {
        var pl = prepPlan(c, v);
        return (pl.hire ? '선원 ' + pl.hire + '명 고용 ' + U.num(pl.hireCost) + '닢 · ' : '') +
          (pl.repCost ? '수리 ' + pl.broken.length + '척 ' + U.num(pl.repCost) + '닢 · ' : (!pl.yard && f.ships.some(function (sh) { return sh.hp < sh.maxHp; }) ? '<span class="warn-text">이 도시엔 조선소가 없어 수리 불가</span> · ' : '')) +
          '보급 ' + U.num(pl.supCost) + '닢<br>합계 <b>금화 ' + U.num(pl.total) + '닢</b>' + (pl.total > s.player.gold ? ' <span class="warn-text">(소지금 모자람)</span>' : '');
      }
    });
    if (!d) return;
    var pl = prepPlan(c, d);
    if (pl.days < 1) { await C.mate('짐칸이나 무게 한도를 넘습니다. 짐을 먼저 줄이십시오.'); return; }
    if (pl.total > s.player.gold) { await C.mate('제독, 금화가 ' + U.num(pl.total - s.player.gold) + '닢 모자랍니다. 날수를 줄이십시오.'); return; }
    s.player.gold -= pl.total;
    if (pl.hire) { f.crew += pl.hire; f.discipline = Math.max(30, f.discipline - pl.hire * 0.2); }
    if (pl.hire && G.CrewOrigins) G.CrewOrigins.join(s, pl.hire, c);
    if (pl.repCost) pl.broken.forEach(function (sh) { sh.hp = sh.maxHp; });
    var use = R.dailyUse();
    var nf = Math.max(f.food, pl.days * use), nw = Math.max(f.water, pl.days * use), nm = Math.max(f.mat || 0, pl.matTo);
    R.notePaid(c, 'food', f.food, nf, R.supplyCost(c)); R.notePaid(c, 'water', f.water, nw, R.waterCost(c)); R.notePaid(c, 'mat', f.mat || 0, nm, R.matCost(c));   // 산 값을 적어 둔다 (보급을 줄여 되팔 때의 상한)
    f.food = nf; f.water = nw; f.mat = nm;
    s.lastSupply = d;
    G.Game.refreshHud();
    var go = await C.mateAsk('준비를 마쳤습니다! ' + (pl.hire ? '선원 ' + pl.hire + '명을 새로 태우고, ' : '') + (pl.repCost ? '배를 고치고, ' : '') + pl.days + '일분 식량과 물' + (pl.needM ? '·자재 ' + pl.needM + '통' : '') + '을 실었습니다. (금화 ' + U.num(pl.total) + '닢)\n바로 출항할까요?', [{ label: '출항한다', value: true }, { label: '아직', value: false }]);
    if (go) await H.depart(c);
    return true;   // 보급을 확정한 경우만 준비 완료 — 취소·금화 부족은 완료로 세지 않는다
  };

  // ---------------------------------------------------------------- 계절풍 형편 (항구 관리인에게 묻는다)
  H.monsoon = async function (c) {
    var n = G.Monsoon.portNote(c); if (!n) return;
    var keeper = C.npc('harbormaster', '항구 관리인');
    var z = n.zone, lines = [n.text];
    // 이 항구에서 자주 가는 곳들의 뱃길 형편
    var s = S(), dk = c.dock || [c.lat, c.lon], from = [dk[1], dk[0]];
    var near = s.known.map(function (id) { return G.CITY_DATA[id]; }).filter(function (x) {
      if (!x.port || x.id === c.id || !R.cityExists(x)) return false;
      var xd = x.dock || [x.lat, x.lon], d = G.Geo.dist(from[0], from[1], xd[1], xd[0]);
      return d > 6 && d < 45 && G.Monsoon.rim(x) === z;
    }).map(function (x) { var xd = x.dock || [x.lat, x.lon]; return { x: x, a: G.Monsoon.advice(from, [xd[1], xd[0]]), d: G.Geo.dist(from[0], from[1], xd[1], xd[0]) }; })
      .filter(function (o) { return o.a; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 5);
    if (near.length) lines.push(near.map(function (o) { return o.x.name + ' 쪽(' + o.a.dir + ') — 지금 ' + o.a.fit + (o.a.head && o.a.fitNext !== '맞바람' ? ', ' + o.a.next.date.m + '월 ' + o.a.next.date.d + '일 무렵부터 ' + o.a.fitNext : ''); }).join('\n'));
    lines.push('바람이 바뀌기를 기다리려면 여관에 묵으면 되네. 맞바람을 거슬러 먼 바다를 건너면 몇 곱절 오래 걸려 식량이 떨어지기 십상이지.');
    await C.say(keeper, lines.join('\f'));
  };

  // ---------------------------------------------------------------- supply
  function supplyFree(stores, crew, cargo) {
    if (G.Cargo) return G.Cargo.supplyFree(stores, crew, cargo);
    return R.fleetCap() - R.cargoQty() - (G.Quest ? G.Quest.load() : 0) - Math.ceil(stores.food) - Math.ceil(stores.water) - Math.ceil(stores.mat || 0);
  }
  /** 보급: 식량(일분)·물(일분)·자재(통)를 따로 싣는다. 셋 다 짐칸을 차지한다 */
  /** 보급: 식량·물·자재를 날수(자재는 통)로 맞춘다. 늘리면 사고, 줄이면 이 항구 보급값 × G.BALANCE.supplyRefund 로 되판다 —
      교역소에서 짐을 더 실으려고 식량·물을 덜어 낼 때 (교역소에서 짐칸이 꽉 차면 여기로 불러온다: opts.need = 비우고 싶은 칸) */
  H.supply = async function (c, opts) {
    opts = opts || {};
    var s = S(), f = s.fleet;
    if (!f.ships.length) { await C.mate('배가 없으면 보급할 수 없습니다.'); return; }
    var use = R.dailyUse(), pF = R.supplyCost(c), pW = R.waterCost(c), pM = R.matCost(c);
    var refund = (G.BALANCE && G.BALANCE.supplyRefund != null) ? G.BALANCE.supplyRefund : 0.5;
    var price = { food: pF, water: pW, mat: pM };
    var cur = { food: Math.floor(f.food / use), water: Math.floor(f.water / use), mat: Math.floor(f.mat || 0) };
    var have = { food: f.food, water: f.water, mat: f.mat || 0 };
    var want = { food: Math.max(cur.food, s.lastSupply || 30), water: Math.max(cur.water, s.lastSupply || 30), mat: Math.max(cur.mat, s.lastMat != null ? s.lastMat : 6 + f.ships.length * 3) };
    if (opts.need) want = { food: cur.food, water: cur.water, mat: cur.mat };   // 교역소에서 불렀으면 지금 그대로에서 시작
    /** 실제로 남을 양(통): 손대지 않은 것은 지금 양 그대로 */
    function amt(w, k) { return w[k] === cur[k] ? have[k] : (k === 'mat' ? w[k] : w[k] * use); }
    function stores(w) { return { food: amt(w, 'food'), water: amt(w, 'water'), mat: amt(w, 'mat') }; }
    function free(w) { return supplyFree(stores(w)); }
    function buyCost(w) { var n = 0; ['food', 'water', 'mat'].forEach(function (k) { n += Math.ceil(Math.max(0, amt(w, k) - have[k])) * price[k]; }); return n; }
    // 되파는 값은 산 값(평균)과 이 항구 값 가운데 싼 쪽 — 싼 항구에서 사서 비싼 항구에서 되팔아 남기던 것 (R.supplyBack · QA 2026-10-23)
    function back(w) { var n = 0; ['food', 'water', 'mat'].forEach(function (k) { n += Math.floor(Math.max(0, have[k] - amt(w, k)) * R.supplyBack(c, k, refund)); }); return n; }
    function cost(w) { return buyCost(w) - back(w); }
    function fit(w, key) {        // 짐칸·소지금에 맞게 key 쪽을 줄인다 (지금보다 늘린 만큼만)
      while (w[key] > cur[key] && (free(w) < -1e-9 || cost(w) > s.player.gold)) w[key]--;
    }
    ['mat', 'water', 'food'].forEach(function (k) { fit(want, k); });
    var rows = [['food', '식량', 'bread', '일분', pF + '닢/통 · 하루 ' + use.toFixed(1) + '통'], ['water', '물', 'drop', '일분', pW + '닢/통 · 하루 ' + use.toFixed(1) + '통'], ['mat', '자재', 'hammer', '통', pM + '닢/통 · 바다 위 수리에 씀 (내구 1에 ' + ((G.BALANCE && G.BALANCE.matPerHp) || 0.4) + '통)']];
    function capacity(keys) {
      var lo = 0, hi = Math.max(0, Math.floor(R.fleetCap() / (keys[0] === 'mat' ? 1 : use))), w = { food: want.food, water: want.water, mat: want.mat };
      while (lo < hi) { var mid = Math.ceil((lo + hi) / 2); keys.forEach(function (k) { w[k] = mid; }); if (free(w) >= -1e-9) lo = mid; else hi = mid - 1; }
      return lo;
    }
    function rowMax(k) { return Math.max(cur[k], capacity([k])); }
    var html = (opts.need ? '<div class="woodnote" style="margin-bottom:10px">' + G.icon('ship') + ' 교역품을 더 실으려면 짐칸 <b>' + opts.need + '통</b>이 더 있어야 합니다. 식량·물·자재를 줄이면 그만큼 자리가 나고, 줄인 것은 이 항구 보급값의 ' + Math.round(refund * 100) + '%에 되팝니다.</div>' : '') +
      '<div class="muted" style="font-size:16px;margin-bottom:10px">승원 ' + f.crew + '명 · 짐칸 ' + U.num(R.fleetCap()) + '통 (교역품 ' + U.num(R.cargoQty()) + '통)</div>' +
      '<div class="sup-total" style="padding:8px 10px;margin-bottom:10px;font-size:15px;background:rgba(90,60,30,.08)"></div>' +
      '<div class="sup-both" style="margin-bottom:10px;padding:8px 10px;border-radius:6px;background:rgba(90,60,30,.08)"><b>' + G.icon('calendar') + ' 식량·물 함께</b> <span class="muted" style="font-size:14px">(며칠 항해할 만큼)</span><br>' +
        '<input type="range" class="b-rng" style="width:230px;vertical-align:middle"> <input type="number" class="b-num num-in" style="width:70px"> 일분 ' +
        [10, 20, 40, 60, 90].map(function (d) { return '<button class="btn small bq" data-d="' + d + '">' + d + '일</button>'; }).join(' ') + ' <button class="btn small bq" data-d="max">최대</button></div>' +
      '<table class="tbl supply"><tr><th></th><th class="num">지금 보급품</th><th>남길 보급품</th><th></th></tr>' +
      rows.map(function (r) { return '<tr data-k="' + r[0] + '"><td>' + G.icon(r[2]) + ' <b>' + r[1] + '</b><div class="muted" style="font-size:13px">' + r[4] + '</div></td><td class="num">' + cur[r[0]] + r[3] + '</td>' +
        '<td><input type="range" min="0" max="' + rowMax(r[0]) + '" value="' + want[r[0]] + '" style="width:200px"> <input type="number" class="num-in" min="0" value="' + want[r[0]] + '" style="width:74px"> ' + r[3] + '</td>' +
        '<td><button class="btn small q" data-q="max">최대</button> <button class="btn small q" data-q="cur">그대로</button> <button class="btn small q" data-q="zero">비움</button></td></tr>'; }).join('') + '</table>' +
      '<div class="sup-info" style="margin-top:10px;font-size:17px"></div><div class="sup-cargo" style="margin-top:8px;font-size:15px"></div>';
    var win = UI.window({ title: '보급 — ' + c.name, icon: 'bread', width: 900, html: html,
      help: '식량·물·자재를 따로 정합니다. 지금보다 줄이면 내려서 보급값의 ' + Math.round(refund * 100) + '%에 되팔고, 그 자리에 교역품을 더 실을 수 있습니다.',
      buttons: [{ label: '그만둔다', value: null }, { label: '맞춘다', value: 'ok', cls: 'navy' }] });
    var el = win.content, info = el.querySelector('.sup-info');
    // 식량·물을 같은 날수로 한꺼번에: 짐칸·소지금에 맞게 둘을 함께 줄인다 (지금보다 적게 하면 내린다)
    var bMax = Math.max(Math.min(cur.food, cur.water), capacity(['food', 'water']));
    var bR = el.querySelector('.b-rng'), bN = el.querySelector('.b-num');
    bR.min = 0; bR.max = bMax; bN.min = 0;
    // 직접 입력한 큰 수도 실제 짐칸 한도부터 줄여 불필요한 반복을 피한다.
    function inputLimit(v, k) { return Math.max(0, Math.min(Math.floor(+v || 0), Math.max(cur[k], Math.floor(R.fleetCap() / (k === 'mat' ? 1 : use))))); }
    function numberInput(inp, apply) {
      inp.oninput = function () { apply(inp.value, inp); };
      inp.onchange = function () { apply(inp.value); };
      inp.onkeydown = function (e) {
        if (e.isComposing) return;
        if (G.Keys.is(e, 'confirm')) { e.preventDefault(); e.stopPropagation(); apply(inp.value); win.close('ok'); }
        else if (G.Keys.is(e, 'cancel')) { e.preventDefault(); e.stopPropagation(); win.close(null); }
      };
    }
    function setBoth(d, editing) {
      d = Math.max(inputLimit(d, 'food'), inputLimit(d, 'water'));
      want.food = d; want.water = d;
      while ((free(want) < -1e-9 || cost(want) > s.player.gold) && (want.food > cur.food || want.water > cur.water)) {
        if (want.food > cur.food) want.food--; if (want.water > cur.water && (free(want) < -1e-9 || cost(want) > s.player.gold)) want.water--;
      }
      refresh(null, editing);
    }
    bR.oninput = function () { setBoth(this.value); };
    numberInput(bN, setBoth);
    U.$$('.bq', el).forEach(function (b) { b.onclick = function () { setBoth(b.dataset.d === 'max' ? 99999 : +b.dataset.d); }; });
    function refresh(changed, editing) {
      if (changed) fit(want, changed);
      bR.max = Math.max(Math.min(cur.food, cur.water), capacity(['food', 'water']));
      var both = Math.min(want.food, want.water); bR.value = both; if (editing !== bN) bN.value = both;
      rows.forEach(function (r) { var tr = el.querySelector('tr[data-k="' + r[0] + '"]'); tr.querySelector('input[type=range]').max = Math.max(rowMax(r[0]), want[r[0]]); tr.querySelector('input[type=range]').value = want[r[0]]; var num = tr.querySelector('input[type=number]'); if (editing !== num) num.value = want[r[0]]; });
      var left = free(want), days = Math.min(want.food, want.water), buy = buyCost(want), got = back(want);
      var gain = Math.max(0, Math.floor(left + 1e-9)) - Math.max(0, Math.floor(R.free()));
      var fs = G.Game.hud.supply('food', amt(want, 'food')), ws = G.Game.hud.supply('water', amt(want, 'water'));
      el.querySelector('.sup-total').innerHTML = '맞춘 뒤 교역품 포함 항해 가능 <b>' + Math.min(fs.days, ws.days) + '일</b><br>식량 ' + fs.storedDays + '+' + fs.cargoDays + '일 · 물 ' + ws.storedDays + '+' + ws.cargoDays + '일 <small>(보급품+교역품 대체분 · 교역품을 팔면 감소)</small>';
      info.innerHTML = '보급품만 <b>' + days + '일</b> (식량 ' + want.food + '일 · 물 ' + want.water + '일) · 자재 ' + want.mat + '통' +
        (buy ? ' · 사는 값 금화 <b>' + U.num(buy) + '</b>닢' : '') + (got ? ' · 되판 값 <b class="good-text">+' + U.num(got) + '</b>닢' : '') +
        (!buy && !got ? ' · 그대로' : '') + ' · 남는 짐칸 ' + Math.max(0, Math.floor(left + 1e-9)) + '통' +
        (gain > 0 ? '<div class="good-text" style="font-size:15px;margin-top:4px">교역품을 ' + U.num(gain) + '통 더 실을 수 있게 됩니다' + (opts.need ? (gain >= opts.need ? ' — 넉넉합니다.' : ' — 아직 ' + (opts.need - gain) + '통 모자랍니다.') : '.') + '</div>' : '') +
        (days < 5 && (want.food < cur.food || want.water < cur.water) ? '<div class="warn-text" style="font-size:15px;margin-top:4px">보급품만으로는 ' + days + '일분뿐입니다. 출항 전에 다시 채우십시오.</div>' : '');
    }
    rows.forEach(function (r) {
      var tr = el.querySelector('tr[data-k="' + r[0] + '"]');
      var set = function (v, editing) { want[r[0]] = inputLimit(v, r[0]); refresh(r[0], editing); };
      tr.querySelector('input[type=range]').oninput = function () { set(this.value); };
      numberInput(tr.querySelector('input[type=number]'), set);
      U.$$('.q', tr).forEach(function (b) { b.onclick = function () { set(b.dataset.q === 'max' ? 99999 : b.dataset.q === 'zero' ? 0 : cur[r[0]]); }; });
    });
    // 교역품 식량·주류: 모자라면 바다에서 먹고 마시고, 여기서 보급품으로 옮겨 둘 수도 있다
    var cargoEl = el.querySelector('.sup-cargo');
    function cargoLine() {
      var cf = R.provisionCargo('food'), cw = R.provisionCargo('water');
      if (!cf && !cw) { cargoEl.innerHTML = '<span class="muted">곡식·어육·고기·유제품 같은 교역품은 식량으로, 맥주·포도주는 물 대신 쓸 수 있습니다(모자라면 바다에서 먹고 마십니다).</span>'; return; }
      cargoEl.innerHTML = '교역품 가운데 식량 <b>' + cf + '통</b>' + (cw ? ' · 맥주·포도주 <b>' + cw + '통</b>' : '') + ' — 바다에서 식량·물이 모자라면 먹고 마십니다. <button class="btn small mv">지금 보급품으로 옮긴다</button>';
      cargoEl.querySelector('.mv').onclick = function () {
        f.food += R.eatCargo('food', cf); f.water += R.eatCargo('water', cw);
        have.food = f.food; have.water = f.water;
        cur.food = Math.floor(f.food / use); cur.water = Math.floor(f.water / use);
        want.food = Math.max(want.food, cur.food); want.water = Math.max(want.water, cur.water);
        rows.forEach(function (r) { var tr = el.querySelector('tr[data-k="' + r[0] + '"]'); tr.children[1].textContent = cur[r[0]] + r[3]; });
        UI.toast('교역품을 식량 ' + cf + '통' + (cw ? '·물 ' + cw + '통' : '') + '으로 옮겼다.', 'bread');
        cargoLine(); refresh();
      };
    }
    cargoLine();
    refresh();
    var v = await win.result;
    if (v !== 'ok') return;
    var buy = buyCost(want), got = back(want), pay = buy - got;
    if (!buy && !got && want.food === cur.food && want.water === cur.water && want.mat === cur.mat) return;
    if (pay > s.player.gold) { await C.mate('소지금이 모자랍니다.'); return; }
    if (free(want) < -1e-9 && ['food', 'water', 'mat'].some(function (k) { return amt(want, k) > have[k] + 1e-6; })) { await C.mate('짐칸이나 무게 한도를 넘습니다. 보급량을 줄이십시오.'); return; }
    var down = ['food', 'water', 'mat'].filter(function (k) { return amt(want, k) < have[k] - 1e-6; });
    s.player.gold -= pay;
    ['food', 'water', 'mat'].forEach(function (k) { R.notePaid(c, k, have[k], amt(want, k), price[k]); });   // 늘린 만큼 평균 산 값을 적는다
    f.food = amt(want, 'food'); f.water = amt(want, 'water'); f.mat = amt(want, 'mat');
    if (!down.length || Math.min(want.food, want.water) >= 10) s.lastSupply = Math.min(want.food, want.water);   // 잠깐 덜어 낸 것은 다음 보급의 기본값으로 삼지 않는다
    s.lastMat = want.mat;
    G.Game.refreshHud();
    UI.toast('식량 ' + want.food + '일분 · 물 ' + want.water + '일분 · 자재 ' + want.mat + '통으로 맞췄다.' + (buy ? ' (산 값 금화 ' + U.num(buy) + '닢)' : '') + (got ? ' (되판 값 +' + U.num(got) + '닢)' : ''), 'bread');
    return { down: down, got: got, buy: buy };
  };

  // ---------------------------------------------------------------- fleet organisation
  H.fleet = async function (c) {
    var s = S();
    for (;;) {
      var dock = moored(c);
      R.tidyCaptains();
      if (G.CrewAuto) G.CrewAuto.refresh();   // 편입·계류한 배의 선장·조타수·갑판·파수꾼 (능력에 맞게 저절로)
      var html = '<div style="font-size:16px;margin-bottom:8px" class="muted">함대에는 최대 ' + MAX_SHIPS + '척까지 편성할 수 있습니다. 맨 위의 배가 기함이고 제독이 지휘합니다. 다른 배의 선장·조타수·갑판·파수꾼은 동료 가운데 능력에 맞는 사람이 저절로 맡고, 선장이 없으면 갑판장이 몹니다. 편성에서 뺀 배는 이 항구 도크에 맡깁니다 (' + G.Dock.note(c) + (G.Dock.isHome(c) ? ' · 모항' : ' · ' + Math.round(G.Dock.keepDays() / 365) + '년 뒤 폐기') + ').</div>' +
        '<table class="tbl"><tr><th></th><th>선명</th><th>선종</th><th>선장</th><th class="num">내구력</th><th class="num">선원</th><th class="num">적재</th><th class="num">대포</th></tr>' +
        s.fleet.ships.map(function (sh, i) { return shipRow(sh, i === 0 ? '기함' : '함대'); }).join('') +
        dock.map(function (sh) { return shipRow(sh, '도크', G.Dock.leftText(c, sh)); }).join('') + '</table>';
      var v = await UI.window({ title: '함대편성', icon: 'ship', width: 980, html: html, buttons: [
        { label: '기함 변경', value: 'flag' }, { label: '배마다 사람', value: 'cap' }, { label: '도크에서 편입', value: 'add' }, { label: '도크에 맡김', value: 'remove' }, { label: '선박 파기', value: 'scrap', cls: 'red' }, { label: '편성 종료', value: null, cls: 'navy' }] }).result;
      if (!v) break;
      if (v === 'flag') {
        await H.changeFlag();
      } else if (v === 'cap') {
        // 다른 배의 선장·조타수·갑판·파수꾼은 능력에 맞게 저절로 (js/systems/crewauto.js · 2026-10-28 사용자 요청) — 여기서는 보여 주기만
        if (s.fleet.ships.length < 2) { UI.toast('기함은 제독이 지휘합니다. 다른 배가 없습니다.', 'info'); continue; }
        await G.CabinView.showOthers();
      } else if (v === 'add') {
        await dockOut(c);
      } else if (v === 'remove') {
        await dockIn(c);
      } else if (v === 'scrap') {
        var all = s.fleet.ships.slice(1).concat(dock).filter(function (x) { return !x.loan; });   // 빌린 배는 파기할 수 없다
        if (!all.length) { UI.toast('이 이상 파기할 수 없습니다. (빌린 배는 파기할 수 없습니다)', 'info'); continue; }
        var q = await pickShip('파기할 배 선택', all); if (q == null) continue;
        var ss = all[q];
        if (!(await UI.confirm(ss.name + '호를 파기합니다. 되돌릴 수 없습니다. 좋습니까?' + G.FigFx.departureNote(ss), '파기한다', '그만둔다'))) continue;
        var fi = s.fleet.ships.indexOf(ss); if (fi >= 0) s.fleet.ships.splice(fi, 1); else dock.splice(dock.indexOf(ss), 1);
        if (G.FigFx) G.FigFx.salvage(ss);   // 유물·전설 선수상은 떼어 돌려받는다
        trimCrew();
      }
    }
  };
  /** 기함 변경: 함대의 다른 배 하나를 맨 위(기함)로 올린다. 항구 「함대편성」과 조선소 메뉴에서 같이 쓴다 (2026-10-31 사용자 요청) */
  H.changeFlag = async function (preferred) {
    var s = S();
    if (s.fleet.ships.length < 2) { UI.toast('기함을 바꿀 배가 없습니다.', 'info'); return false; }
    var i = preferred ? s.fleet.ships.indexOf(preferred) - 1 : await pickShip('기함으로 할 배', s.fleet.ships.slice(1));
    if (i == null || i < 0) return false;
    var sh = s.fleet.ships[i + 1];
    // 선실 칸 수를 미리 보여 준다 (2026-11-05 피드백: 갤리온으로 바꿨더니 선실이 2칸 모자랐다)
    var oldFlag = s.fleet.ships[0], CBx = G.Cabins, cabTxt = '';
    if (CBx && CBx.slots) {
      var nNew = CBx.slots(sh), nOld = CBx.slots(oldFlag), st = CBx.storeCount ? CBx.storeCount(sh) : 0;
      cabTxt = '<br><small>선실 ' + nOld + '칸 → <b>' + nNew + '칸</b>' + (st ? ' (그 가운데 창고 ' + st + '칸)' : '') + (nNew < nOld ? ' <span class="warn-text">— ' + (nOld - nNew) + '칸 줄어 방이 모자라는 부하는 대기로 갑니다</span>' : '') + '</small>';
    }
    if (!(await UI.confirm('기함을 ' + sh.name + '호로 변경하겠습니다. 좋습니까?' + cabTxt, preferred ? '기함으로 삼는다' : undefined, preferred ? '지금 편성을 유지한다' : undefined))) return false;
    // 기함과 종선의 창고 규칙이 달라진 뒤 짐을 다 실을 수 있는지 확인한다.
    var capBefore = R.fleetCap();
    var capAfter = CBx ? CBx.capacityAfterFlagship(sh) : capBefore;
    if (capAfter < capBefore && R.used() > capAfter) { UI.toast('기함을 바꾸면 창고 셈이 달라져 짐칸이 ' + U.num(capBefore - capAfter) + '통 줄어듭니다. 짐을 ' + U.num(Math.ceil(R.used() - capAfter)) + '통 덜어 낸 뒤 바꾸십시오.', 'sack', 6000); return false; }
    // 새 기함을 맡던 선장은 옛 기함으로 옮겨 간다
    s.mates.forEach(function (m) { if (m.role === 'captain' && m.ship === sh.uid) m.ship = oldFlag.uid; });
    s.fleet.ships.splice(i + 1, 1);
    s.fleet.ships.unshift(sh);
    if (G.Cabins) G.Cabins.rooms();   // 부하들이 새 기함의 같은 방으로 옮겨 간다 (맞는 방이 없으면 다시 배치해야 한다)
    if (G.R.tidyCaptains) G.R.tidyCaptains();
    if (G.CrewAuto) G.CrewAuto.refresh();   // 기함의 빈 방이나 다른 배 자리에 능력에 맞게 (js/systems/crewauto.js)
    if (G.ShipSprite) G.ShipSprite.want(G.ShipSprite.fleetTypes());
    G.Game.refreshHud();
    UI.toast(sh.name + '호가 기함이 되었다.', 'ship');
    return true;
  };

  function trimCrew() {
    R.tidyCaptains();
    var s = S(), mx = R.crewMax();
    if (s.fleet.crew > mx) { var n = s.fleet.crew - mx; s.fleet.crew = mx; UI.toast(n + '명의 남은 선원이 해고되었습니다.', 'people'); }
    var over = R.used() - R.fleetCap();
    if (over > 0) { dumpCargo(over); }
  }
  function dumpCargo(n) {
    var f = S().fleet;
    for (var id in f.cargo) { if (n <= 0) break; var t = Math.min(n, f.cargo[id].q); f.cargo[id].q -= t; n -= t; if (!f.cargo[id].q) delete f.cargo[id]; }
    // 그래도 넘치면 자재부터, 그다음 식량·물을 함께 덜어 낸다 (2026-10-31 QA)
    //   예전에는 물을 먼저 모두 버려서, 사냥·원주민 선물로 짐칸이 넘친 채 폭풍을 만나면 물이 0이 되어 선원이 목말라 쓰러졌다.
    //   이제는 많은 쪽부터 줄여 식량과 물의 양을 맞춘 뒤 둘을 똑같이 줄인다 — 어느 한쪽만 바닥나지 않게.
    var gone = { mat: 0, food: 0, water: 0 };
    if (n > 0 && (f.mat || 0) > 0) { var m = Math.min(n, f.mat); f.mat -= m; n -= m; gone.mat = m; }
    if (n > 0) {
      var fd = Math.max(0, f.food), wt = Math.max(0, f.water), cut = Math.min(n, fd + wt);
      var gap = Math.min(cut, Math.abs(fd - wt));
      if (fd > wt) fd -= gap; else wt -= gap;
      var half = (cut - gap) / 2;
      fd = Math.max(0, fd - half); wt = Math.max(0, wt - half);
      gone.food = Math.round(f.food - fd); gone.water = Math.round(f.water - wt);
      f.food = fd; f.water = wt;
    }
    var what = [gone.food ? '식량 ' + gone.food + '통' : '', gone.water ? '물 ' + gone.water + '통' : '', gone.mat ? '자재 ' + Math.round(gone.mat) + '통' : ''].filter(Boolean).join(' · ');
    UI.toast('실을 곳이 없는 짐을 내렸습니다.' + (what ? ' (' + what + ')' : ''), 'sack', what ? 5000 : undefined);
    if (what) G.State.log('짐칸이 넘쳐 ' + what + U.jx(what, '을/를') + ' 바다에 내렸다.');
  }
  H.trimCrew = trimCrew;
  function shipRow(sh, tag, note) {
    var t = G.SHIP[sh.type];
    return '<tr><td><span class="tag">' + tag + '</span></td><td><b>' + U.esc(sh.name) + '</b>' + (sh.loan ? ' <small class="muted">(빌린 배)</small>' : '') + '</td><td>' + t.name + (sh.wood && G.TIMBER[sh.wood] ? ' <small class="muted">' + G.TIMBER[sh.wood].name + '</small>' : '') + '</td><td>' + (tag === '도크' ? '<span class="' + (/일 남음/.test(note || '') ? 'warn-text' : 'muted') + '">' + (note || '—') + '</span>' : U.esc(R.captainName(sh))) + '</td><td class="num">' + Math.round(sh.hp) + '/' + sh.maxHp + '</td><td class="num">' + sh.crewMin + '~' + sh.crewMax + '</td><td class="num">' + R.shipCargoCap(sh) + '</td><td class="num">' + (G.CANNON[sh.guns.type] ? G.CANNON[sh.guns.type].name + ' ' : '') + sh.guns.n + '/' + sh.ports + '</td></tr>';
  }
  function pickShip(title, list) {
    // 적재량도 함께 (2026-11-08 사용자 요청 — 배를 바꿀 때 짐칸을 보고 고르게)
    return UI.choose(title, list.map(function (sh, i) { return { label: U.esc(sh.name) + '호', right: G.SHIP[sh.type].name + ' · 적재 ' + U.num(R.shipCargoCap(sh)) + '통 · 내구 ' + Math.round(sh.hp) + '/' + sh.maxHp, value: i, icon: 'ship' }; }), { width: 680 });
  }
  H.pickShip = pickShip;

  // ---------------------------------------------------------------- crew
  /** 선원 수 조정: 목표 인원을 정하면 모자란 만큼 고용하고 남는 만큼 내린다 (한 번에).
      항구·술집의 「선원을 모은다」에서 함께 부른다. 모집 비용과 승원 한도는 같다.
      탐험대가 뭍길로 들어온 도시(s.loc.via === 'land')에서는 모은 선원이 탐험대에 합류하고, 내린 선원은 탐험대에서 빠진다.
      배에 다시 태울 수 있어야 하므로 최대는 언제나 함대의 최대 승원 수다 */
  H.crew = async function (c) {
    var s = S(), f = s.fleet, cost = R.hireCost(c), cmin = R.crewMin(), cmax = R.crewMax();
    var lr = s.loc && s.loc.via === 'land' ? s.landReturn : null;   // 성문 밖에서 기다리는 탐험대
    var BAL = G.BALANCE || {}, spare = Math.min(cmax, Math.ceil(cmin * (BAL.spareWatch || 1.3)));
    var byGold = f.crew + Math.floor(s.player.gold / cost), hi = Math.min(cmax, Math.max(f.crew, byGold));
    var lo = lr ? Math.max(1, f.crew - Math.max(0, (lr.party || 0) - 1)) : 0;   // 탐험대에는 적어도 한 사람이 남는다
    var n = await UI.number({
      title: (lr ? '선원을 모은다 — 탐험대 ' + (lr.party || 0) + '명 · 선원 ' : '선원을 모은다 — 지금 ') + f.crew + '명',
      text: (lr ? '배는 바닷가에 두고 왔지만, 이 술집에서 모은 선원은 바로 탐험대에 합류합니다. 함대 전체 선원을 몇 명으로 할까요? 모자라면 모집하고(한 사람 금화 ' + cost + '닢), 남으면 탐험대에서 내보냅니다.<br>'
        : '함대 전체 선원을 몇 명으로 할까요? 모자라면 모집하고(한 사람 금화 ' + cost + '닢), 남으면 이 도시에서 내립니다.<br>') +
        '<span class="muted">최저 ' + cmin + '명(모자라면 느리고 쉽게 지침) · 교대가 넉넉한 ' + spare + '명(피로가 덜 쌓임) · 최대 ' + cmax + '명(백병전·일손). 사람이 많을수록 식량·물이 빨리 줄어듭니다.</span>',
      min: lo, max: hi, value: f.crew, unit: '명',
      quick: [{ label: '최저 ' + cmin, value: Math.min(hi, cmin) }, { label: '교대 넉넉 ' + spare, value: Math.min(hi, spare) }, { label: '최대', value: hi }, { label: '그대로', value: f.crew }],
      info: function (x) {
        var d = x - f.crew, use = R.dailyUse(x);
        var days = x > 0 ? Math.floor(Math.min(f.food, f.water) / use) : 0;
        return (d > 0 ? '모집 <b>' + d + '명</b> · 금화 <b>' + U.num(d * cost) + '</b>닢' : d < 0 ? '내림 <b>' + (-d) + '명</b>' : '그대로') +
          ' · 하루 식량·물 각 ' + use.toFixed(1) + '통 · 지금 실은 것으로 ' + days + '일' + (x < cmin ? ' <span class="warn-text">(최저 인원 모자람)</span>' : '');
      }
    });
    if (n == null || n === f.crew) return;
    if (n > f.crew) {
      var add = n - f.crew;
      if (add * cost > s.player.gold) { await C.mate('그렇게 고용할 수 있을 정도로 돈이 없습니다.'); return; }
      s.player.gold -= add * cost; f.crew = n; f.discipline = Math.max(30, f.discipline - add * 0.2);
      if (G.CrewOrigins) G.CrewOrigins.join(s, add, c);
      if (lr) lr.party = (lr.party || 0) + add;
      UI.toast('선원 ' + add + '명을 모집했다. (금화 ' + U.num(add * cost) + '닢)' + (lr ? ' 탐험대가 ' + lr.party + '명이 되었다.' : ''), 'people');
    } else {
      if (n < cmin && !(await UI.confirm('선원 수가 최저 승원 수(' + cmin + '명)를 밑돌게 됩니다. 배가 느려지고 쉽게 지칩니다. 괜찮습니까?'))) return;
      var off = f.crew - n;
      if (lr) lr.party = Math.max(1, (lr.party || 0) - off);
      UI.toast('선원 ' + off + '명을 ' + (lr ? '탐험대에서 내보냈다.' : '내렸다.'), 'people');
      f.crew = n;
    }
    G.Game.refreshHud();
  };

  // ---------------------------------------------------------------- town information
  H.townInfo = async function (c) {
    var s = S();
    var keeper = C.npc('harbormaster', '항구 관리인');
    var fee = 40 + c.size * 20;
    var regs = [], EA = G.EAST_ASIA || [], eaSubs = [];
    // 동아시아(중국·조선·일본)는 한 묶음으로 고른 뒤 나라를 고른다 (2026-10-22)
    var unk = function (fn) { return G.CITY_DATA.filter(function (x) { return fn(x) && s.known.indexOf(x.id) < 0 && R.cityExists(x); }).length; };
    G.REGIONS.forEach(function (r, i) {
      if (!(G.REGION_DIST[c.region][i] <= 2 || s.flags['reg' + i])) return;
      if (EA.indexOf(i) >= 0 && G.subRegion) {
        (i === 6 ? ['중국', '조선'] : ['일본']).forEach(function (sub) { eaSubs.push({ sub: sub, n: unk(function (x) { return x.region === i && G.subRegion(x) === sub; }) }); });
        return;
      }
      var unknown = unk(function (x) { return x.region === i; });
      regs.push({ label: r, right: unknown ? '미확인 ' + unknown + '곳' : '모두 앎', value: i, disabled: !unknown });
    });
    if (eaSubs.length) {
      var eaN = eaSubs.reduce(function (a, x) { return a + x.n; }, 0), at = 0;
      regs.forEach(function (x, k) { if (x.value < 6) at = k + 1; });
      regs.splice(at, 0, { label: '동아시아', right: eaN ? '미확인 ' + eaN + '곳' : '모두 앎', value: 'ea', disabled: !eaN, desc: eaSubs.map(function (x) { return x.sub; }).join(' · ') });
    }
    await C.say(keeper, '다른 마을에 대해 듣고 싶나? 그렇다면 한 건당 금화 ' + fee + '닢이네.');
    var r = await UI.choose('어느 지방의 마을?', regs, { width: 560 });
    if (r == null) return;
    var sub = null;
    if (r === 'ea') {
      sub = eaSubs.length === 1 ? eaSubs[0].sub : await UI.choose('동아시아 — 어느 나라의 마을?', eaSubs.map(function (x) { return { label: x.sub, right: x.n ? '미확인 ' + x.n + '곳' : '모두 앎', value: x.sub, disabled: !x.n }; }), { width: 520 });
      if (sub == null) return;
    }
    var list = G.CITY_DATA.filter(function (x) { return (sub ? G.subRegion(x) === sub : x.region === r) && s.known.indexOf(x.id) < 0 && R.cityExists(x); });
    if (!list.length) { await C.say(keeper, '공짜로 가르쳐 줄 것은 없네.'); return; }
    var pick = await UI.choose('어느 마을에 대해 물을까?', list.map(function (x) { return { label: x.name, right: x.port ? '항구' : '내륙', value: x.id }; }), { width: 520 });
    if (pick == null) return;
    if (s.player.gold < fee) { await C.mate('소지금이 모자랍니다.'); return; }
    s.player.gold -= fee;
    var t = G.CITY_DATA[pick];
    s.known.push(t.id);
    G.CityWork.spend('info');
    var lat = t.lat, lon = t.lon;
    await C.say(keeper, t.name + U.j(t.name, '은/는').slice(t.name.length) + ' ' + (lat >= 0 ? '북' : '남') + '위 ' + Math.round(Math.abs(lat)) + '도, ' + (lon >= 0 ? '동' : '서') + '경 ' + Math.round(Math.abs(lon)) + '도네.' + (t.port ? '' : ' 바다에서 떨어진 내륙에 있지.'));
    UI.toast(t.name + '의 위치가 해도에 기록되었다.', 'map');
  };

  // ---------------------------------------------------------------- announce
  /** 발표할 발견을 체크해서 고른다. 「전부 발표」는 현재 목록 전체를 바로 돌려준다. */
  H.pickAnnouncements = function (list) {
    list = list.filter(G.Disc.canAnnounce);
    var rows = list.map(function (d) {
      var pf = G.Disc.proofItems(d.id).filter(function (it) { return !it.evidence; });
      var q = d.name + ' ' + (G.DISC_CATS[d.cat] || '') + ' ' + (G.regionLabelAt ? G.regionLabelAt(d.reg, d.lon, d.lat) : '');   // 찾기 칸: 이름·갈래·지역
      return '<label class="choice" data-ck data-q="' + U.esc(q) + '"' + (G.DiscPick ? G.DiscPick.attrs(d) : '') + ' style="display:flex;align-items:flex-start;gap:10px;cursor:pointer">' +
        '<input type="checkbox" data-disc="' + U.esc(d.id) + '" style="margin-top:6px;transform:scale(1.2)">' +
        '<span style="flex:1">' + G.Disc.valueStar(d) + '<b>' + U.esc(d.name) + '</b>' +
        (G.Disc.isChartSurvey(d.id) ? ' <span class="tag">항로 재조사 · 명성 감소</span>' : G.Disc.isLate(d.id) ? ' <span class="tag">늦은 발표 · 명성 절반</span>' : '') +
        (G.Disc.needsProof(d) && !G.Disc.hasProof(d.id) ? ' <span class="tag">증거 없음</span>' : '') +
        (S().contract && S().contract.disc === d.id ? ' <span class="tag">후원자 계약</span>' : '') +
        '<small class="muted" style="display:block">' + U.esc(G.DISC_CATS[d.cat] + ' · ' + d.desc) +
        (pf.length ? ' · 유물: ' + pf.map(function (it) { return R.itemName(it); }).join(', ') : '') + '</small></span>' +
        (G.Disc.proofThumbs ? G.Disc.proofThumbs(d.id, 'announce') : '') + '</label>';   // 넘길 증거품·유물을 작은 그림으로 — 마우스를 올리면 크게 (2026-11-11 피드백)
    }).join('');
    var picked = [];
    var win = UI.window({ title: '발표할 기록 — 복수 선택', icon: 'flag', width: 760,
      html: '<div class="muted" style="margin-bottom:10px">여러 발견을 골라 한꺼번에 발표할 수 있습니다. 후원자 계약이 든 발견은 계약이 깨집니다.</div>' +
        '<div class="ck-bar"></div>' +
        '<div class="ck-scroll" style="max-height:52vh">' + rows + '</div>',
      buttons: [{ label: '취소', value: null }, { label: '선택한 발견 발표', value: 'selected', cls: 'navy', onClick: function () {
        picked = Array.prototype.slice.call(win.content.querySelectorAll('input[data-disc]:checked')).map(function (x) { return x.getAttribute('data-disc'); });
        if (!picked.length) { UI.toast('발표할 발견을 하나 이상 고르십시오.', 'flag'); return false; }
      } }, { label: '전부 발표', value: 'all', icon: 'flag' }]
    });
    // 전체 선택·전체 해제·찾기 (UI.checkTools — 2026-10-28): 모두 고른 뒤 발표하지 않을 것만 끌 수 있다
    // 갈래별 거르기·정렬 (2026-10-29 피드백) — G.DiscPick (js/ui/sortfilter.js). 「전부 발표」는 거른 것과 상관없이 모두
    UI.checkTools(win.content.querySelector('.ck-bar'), Object.assign(G.DiscPick ? G.DiscPick.opts('처음 차례', null, G.DiscPick.state) : {}, {
      rows: function () { return Array.prototype.slice.call(win.content.querySelectorAll('[data-ck]')); },
      box: function (r) { return r.querySelector('input[data-disc]'); },
      text: function (r) { return r.getAttribute('data-q'); }, placeholder: '이름·갈래·지역으로 찾기'
    }));
    return win.result.then(function (v) { return v === 'all' ? list.map(function (d) { return d.id; }) : v === 'selected' ? picked : null; });
  };

  /** 선택한 발견들을 발표한다. 단건은 기존 발표 연출을, 복수는 한 장의 결과 요약을 쓴다. */
  H.announceSelected = async function (c, ids) {
    ids = ids.filter(function (id, i) { return ids.indexOf(id) === i && G.Disc.canAnnounce(G.DISC[id]); });
    var s = S(), many = ids.length > 1;
    if (!ids.length) return { count: 0, fame: 0 };
    var contracted = s.contract && ids.indexOf(s.contract.disc) >= 0;
    if (contracted && !(await UI.confirm('고른 발견 가운데 후원자와 계약한 발견이 있습니다. 함께 발표하면 그 계약은 실패로 처리됩니다. 그래도 발표하겠습니까?'))) return { count: 0, fame: 0, canceled: true };
    var broke = contracted ? G.SPONSOR[s.contract.sponsor] : null, total = 0, kept = [], noProof = [], late = [], surveys = [], big = null;
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], d = G.DISC[id];
      if (!G.Disc.canAnnounce(d)) continue;
      var pitch = !many && G.Pitch ? await G.Pitch.run({ d: d, sp: null, mode: 'announce', city: c }) : null;
      var fame = G.Disc.announce(id, pitch ? pitch.fk : 1), la = G.Disc.lastAnnounce || {};
      if (pitch) await pitch.close();
      total += fame;
      var survey = G.Disc.isChartSurvey(id);
      if (survey) surveys.push(d.name);
      else if (G.Disc.isLate(id)) late.push(d.name);
      if (la.noProof) noProof.push(d.name);
      if (la.kept && la.kept.length) kept = kept.concat(la.kept);
      if (!big && !survey && G.Fest && G.Fest.big(d) && !G.Disc.isLate(id)) big = d;
      if (G.Names) await G.Names.onReport(d);
    }
    if (broke) await G.Sponsor.breakContract(broke, 'announce');
    else if (contracted && s.contract) s.contract = null;
    if (many) {
      await UI.alert('<b>' + ids.length + '건</b>의 기록을 한꺼번에 발표했다!<br>명성 +<b>' + total + '</b>' +
        (surveys.length ? '<br><span class="muted">항로 재조사: ' + surveys.map(U.esc).join(', ') + '</span>' : '') +
        (late.length ? '<br><span class="muted">늦은 발표: ' + late.map(U.esc).join(', ') + '</span>' : '') +
        (noProof.length ? '<br><span class="muted">증거가 없어 명성이 줄어든 발견: ' + noProof.map(U.esc).join(', ') + '</span>' : '') +
        (kept.length ? '<br><br>발표한 유물 ' + kept.map(function (it) { return '<b>' + U.esc(R.itemName(it)) + '</b>'; }).join(', ') + U.jx(R.itemName(kept[kept.length - 1]), '은/는') + ' 이제 제독의 것이다.' : ''), '일괄 발표');
    } else {
      var only = G.DISC[ids[0]], last = G.Disc.lastAnnounce || {};
      var knownRoute = surveys.length > 0;
      await UI.alert('「' + only.name + '」의 ' + (knownRoute ? '항로 재조사 결과를' : '발견을') + ' 발표했다!<br>명성 +' + total + (!knownRoute && G.Disc.isLate(only.id) ? '<br><span class="muted">경쟁자가 먼저 발표한 뒤라 명성은 절반</span>' : '') +
        (last.noProof ? '<br><span class="muted">증거를 보이지 못해 사람들이 반신반의한다 (명성 8할)</span>' : '') +
        (last.kept && last.kept.length ? '<br><br>' + last.kept.map(function (it) { return '<b>' + U.esc(R.itemName(it)) + '</b>'; }).join(', ') + U.jx(R.itemName(last.kept[last.kept.length - 1]), '은/는') + ' 이제 제독의 것이다.<br><span class="muted">시장에 팔아 자금을 마련하거나, 장비하고 선물할 수 있다.</span>' : ''), '발표');
    }
    if (big) await G.Fest.begin(c.id, big);
    return { count: ids.length, fame: total, kept: kept.length };
  };

  H.announce = async function (c) {
    var list = G.Disc.freeReports();
    if (!list.length) { await C.mate('항구에서 발표할 발견이 없습니다. 지리·항로 발견은 후원자와 계약을 맺고 그 후원자에게 보고하십시오.'); return; }
    var ids = list.length === 1 ? [list[0].id] : await H.pickAnnouncements(list);
    if (!ids || !ids.length) return;
    await H.announceSelected(c, ids);
  };
})(window.G = window.G || {});
