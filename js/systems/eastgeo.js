/* 동북아시아에서 본 지리상의 발견 (G.EastGeo) — 2026-12-14 사용자 요청. 자료는 js/data/eastgeo_20261214.js
   · 동회항로: 이번 항해를 동아시아 항구(조선·명·일본, 캄차카·오호츠크)에서 떠났고(태평양 한가운데 섬에 들렀어도 이어 친다)
     캘리포니아 해안(북위 28~43°, 서경 114~127°)에 닿으면 찾는다 (D.checkSea).
     서회항로와 같은 발견으로 친다(d.twin): 찾으면 서회항로도 제독이 찾은 것이 되어(st.via) 신대륙 개척 단계가 열리고,
     서회항로는 따로 보고하지 않는다 — 동회항로를 보고·발표하면 함께 보고·발표한 것이 된다 (대륙 이름 짓기도 그대로).
   · 대진국(동아시아 제독만): 이베리아·북유럽·지중해 도시의 건물에 처음 들어서면 (D.checkCity).
   · 비단길: 카슈가르·사마르칸트 도시의 건물에 처음 들어서면 (D.checkCity).
   · 인도항로: 동아시아 제독은 말라카 해협을 지난 뒤(s.flags.viaMalacca) 인도 서해안에 닿아도 찾는다.
   · 동아시아 제독의 개척 단계(동아시아에서 바깥으로 열리는 차례)는 G.FRONTIER_EA (js/data/frontiers.js · js/systems/frontier.js).
   · sphere 'ea' 발견물(대진국)은 다른 문화권 제독에게 단서·계약이 나오지 않고(frontier.js F.available), 백과사전 전체 수에서도 빠진다. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI;
  var D = G.Disc, F = G.Frontier;
  if (!D) return;
  var EG = G.EastGeo = {};
  function S() { return G.Game && G.Game.state; }
  EG.EUROPE = [0, 1, 2];                 // 대진국을 찾는 지역 (이베리아·북유럽·지중해)
  EG.SILK_CITIES = [137, 132];           // 카슈가르 · 사마르칸트
  EG.EAST_REG = [6, 9];                  // 동아시아 · 일본
  EG.CALIF = { lat: [28, 43], lon: [-127, -114] };
  EG.MALACCA = { lat: [-1, 7], lon: [97, 105.5] };
  EG.INDIA = { lat: [8, 20], lon: [72, 78] };

  EG.sphere = function () { return D.homeSphere ? D.homeSphere() : null; };
  EG.isEA = function () { return EG.sphere() === 'ea'; };
  /** 이 제독의 문화권에서 찾을 수 있는 발견인가 (sphere가 없으면 누구나) */
  EG.fits = function (d) { return !d || !d.sphere || EG.sphere() === d.sphere; };
  function eastPort(c) { return !!c && (EG.EAST_REG.indexOf(c.region) >= 0 || (c.region === 7 && c.lon > 120)); }
  function midPacific(c) { return !!c && (c.lon <= -140 || c.lon >= 145); }   // 하와이 같은 태평양 한가운데 섬
  /** 이번 항해가 동아시아에서 떠났는가 — 출항 항구가 바뀔 때마다 다시 정한다 (태평양 한가운데 섬에 들렀으면 앞 항해를 이어 친다) */
  EG.fromEast = function () {
    var s = S(); if (!s || !s.voyage) return false;
    var f = s.voyage.from, fl = s.flags || (s.flags = {});
    if (fl.egFrom !== f) {
      var c = G.CITY_DATA[f];
      fl.egEast = eastPort(c) ? 1 : midPacific(c) && fl.egEast ? 1 : 0;
      fl.egFrom = f;
    }
    return !!fl.egEast;
  };
  function inBox(b, lon, lat) {   // 날짜 변경선을 넘으면 바다의 경도가 180°를 넘을 수 있다 (태평양 항로 237° = 서경 123°)
    if (G.Geo && G.Geo.wrapLon) lon = G.Geo.wrapLon(lon);
    return lat > b.lat[0] && lat < b.lat[1] && lon > b.lon[0] && lon < b.lon[1];
  }
  function canFind(id) {
    var d = G.DISC[id]; if (!d || D.foundByMe(id) || !D.hasFieldClue(d) || !D.needMet(d) || !EG.fits(d)) return null;
    var k = D.findK(); return k >= 1 || U.chance(k) ? d : null;
  }

  // ---------------------------------------------------------------- 바다: 동회항로 · 동쪽에서 온 인도항로
  var checkSea = D.checkSea;
  D.checkSea = function (lon, lat, opt) {
    var r = checkSea.apply(this, arguments), s = S();
    if (!s) return r;
    if (inBox(EG.MALACCA, lon, lat)) (s.flags || (s.flags = {})).viaMalacca = true;
    if (r && r.length) return r;
    var d = null;
    if (inBox(EG.CALIF, lon, lat) && EG.fromEast()) d = canFind('eastroute');
    if (!d && EG.isEA() && s.flags.viaMalacca && inBox(EG.INDIA, lon, lat)) d = canFind('indiaroute');
    return d ? [d] : r;
  };

  // ---------------------------------------------------------------- 도시: 대진국 · 비단길
  var checkCity = D.checkCity;
  D.checkCity = function (cityId) {
    var r = checkCity.apply(this, arguments) || [], c = G.CITY_DATA[cityId];
    if (!c || !S()) return r;
    var add = [];
    if (EG.EUROPE.indexOf(c.region) >= 0 && EG.isEA()) { var dq = canFind('daqin'); if (dq) add.push(dq); }
    if (EG.SILK_CITIES.indexOf(cityId) >= 0) { var sr = canFind('silkroute'); if (sr) add.push(sr); }
    return add.length ? r.concat(add.filter(function (x) { return r.indexOf(x) < 0; })) : r;
  };

  // ---------------------------------------------------------------- 같은 발견으로 치는 짝 (동회항로 → 서회항로)
  EG.twinOf = function (id) { var st = S() && S().disc[id]; return st && st.via || null; };
  EG.markTwin = async function (d) {
    var s = S(), t = d && d.twin && G.DISC[d.twin]; if (!t) return false;
    var st = s.disc[t.id] || (s.disc[t.id] = {});
    if (st.me) return false;
    st.found = U.dateNum(s.date); st.me = true; st.evidence = true; st.via = d.id;
    if (G.Explore) G.Explore.ver++;
    G.State.log('「' + d.name + '」' + U.jx(d.name, '으로/로') + ' 신대륙에 닿았다 — 「' + t.name + '」' + U.jx(t.name, '을/를') + ' 찾은 것과 같은 발견으로 친다.');
    UI.toast('「' + t.name + '」도 함께 밝혀졌다 — 동쪽으로 건너 같은 새 땅에 닿았다. 따로 보고하지 않아도 「' + d.name + '」' + U.jx(d.name, '을/를') + ' 보고하면 함께 인정받는다.', 'map', 6800);
    if (F) {
      F.invalidate();
      var fm = F.tick();
      if (fm && fm.length && G.Scenes.city && G.Scenes.city.news) await G.Scenes.city.news(fm);
    }
    return true;
  };
  var find = D.find;
  D.find = async function (d, how) {
    var ok = await find.apply(this, arguments);
    if (ok && d && d.twin) { try { await EG.markTwin(d); } catch (e) { console.error(e); } }
    return ok;
  };
  /** 짝으로 함께 찾은 발견(st.via)은 따로 보고·발표하지 않는다 */
  var unreported = D.unreported;
  D.unreported = function () {
    var s = S(); return unreported.apply(this, arguments).filter(function (d) { var st = s.disc[d.id]; return !(st && st.via); });
  };
  /** 보고·발표가 짝에게도 따라간다 */
  EG.syncTwin = function (id) {
    var s = S(), st = s && s.disc[id]; if (!st) return;
    G.DISCOVERIES.forEach(function (t) {
      var tt = s.disc[t.id]; if (!tt || tt.via !== id) return;
      if (st.reported) tt.reported = st.reported;
      if (st.announced) tt.announced = true;
    });
  };
  if (G.Names) {
    G.NAMEABLE.eastroute = { kind: '항로', hist: '동회항로', note: '태평양을 동쪽으로 곧장 건너는 뱃길. 역사에서는 1565년 우르다네타가 필리핀에서 이 길로 처음 되돌아 건넜다.' };
    var onReport = G.Names.onReport;
    G.Names.onReport = async function (d) {
      if (d) EG.syncTwin(d.id);
      await onReport.apply(this, arguments);
      if (d && d.twin === 'westroute' && G.Names.canNameContinent && G.Names.canNameContinent()) await G.Names.offerContinent();
    };
  }

  // 단서: 문화권(d.sphere)과 동아시아 제독의 개척 단계는 js/systems/frontier.js (G.FRONTIER_EA — js/data/frontiers.js)
})(window.G = window.G || {});
