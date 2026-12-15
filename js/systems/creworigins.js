/* 선원이 합류한 고장별 비율. 선원 수와 능력 계산은 건드리지 않는다. */
(function (G) {
  'use strict';
  var O = G.CrewOrigins = {};
  function groups() { return G.FX.party.voyagers.regions; }
  function valid(r) { return Number.isInteger(r) && r >= 0 && r < groups().length; }
  function home(s) {
    var city = G.CITY_DATA && G.CITY_DATA[(s.player || {}).home];
    return city && valid(city.region) ? city.region : 0;
  }
  // 도시 밖 구조·사건은 실제 합류 지점에서 제일 가까운 고장을 쓴다.
  function place(s, city) {
    var cities = G.CITY_DATA || [], l = s.loc || {};
    if (city == null && l.mode === 'city') city = l.city;
    if (typeof city === 'number') city = cities[city];
    if (city && valid(city.region)) return city.region;
    var best = Infinity, region = home(s);
    if (!Number.isFinite(l.lon) || !Number.isFinite(l.lat)) return region;
    cities.forEach(function (c) {
      if (!c || !valid(c.region)) return;
      var dx = (c.lon - l.lon + 540) % 360 - 180;
      var d = Math.hypot(dx * Math.cos(l.lat * Math.PI / 180), c.lat - l.lat);
      if (d < best) { best = d; region = c.region; }
    });
    return region;
  }
  // 이전 일지는 처음 출발한 항구 기준. 인원이 줄면 출신별로 같은 비율로 줄여 소수점도 보존한다.
  function shares(s) {
    var a = s.fleet.crewOrigins || [];
    var weights = groups().map(function (_, i) { return Number.isFinite(a[i]) && a[i] > 0 ? a[i] : 0; });
    var total = weights.reduce(function (a,b) { return a+b; },0);
    if (!total) { weights[home(s)] = 1; return weights; }
    return weights.map(function (v) { return v / total; });
  }
  // 고용·합류가 확정되어 총원을 갱신한 직후에만 부른다.
  O.join = function (s, n, city) {
    var count = s.fleet.crew;
    if (!(count > 0 && n > 0)) return;
    var region = place(s, city), added = Math.min(count,n);
    s.fleet.crewOrigins = shares(s).map(function (v,i) {
      return (v * (count - added) + (i === region ? added : 0)) / count;
    });
  };
  O.mix = function (s) {
    var result = {east:0,west:0,africa:0};
    if (!s || !s.fleet) return {east:1,west:1,africa:1};
    shares(s).forEach(function (v,i) { result[groups()[i]] += v; });
    return result;
  };
  // 최대 나머지 방식으로 동료 자리만 나눈다. 무작위 추첨 없이 같은 일지에서 같은 사람이 보인다.
  O.slots = function (mix, count) {
    var sum = 0, out = [], parts = ['east','west','africa'].map(function (key,order) {
      var v = Number.isFinite(mix[key]) ? Math.max(0,mix[key]) : 0;
      sum += v; return { key:key, v:v, order:order };
    });
    if (!sum) { parts[1].v = sum = 1; }
    var left = count;
    parts.forEach(function (p) {
      var exact = count * p.v / sum;
      p.n = Math.floor(exact); p.remainder = exact - p.n; left -= p.n;
    });
    parts.sort(function (a,b) { return b.remainder-a.remainder || b.v-a.v || a.order-b.order; });
    for (var i = 0; i < left; i++) parts[i].n++;
    parts.sort(function (a,b) { return b.n-a.n || b.v-a.v || a.order-b.order; });
    while (out.length < count) parts.forEach(function (p) { if (p.n > 0) { out.push(p.key); p.n--; } });
    return out;
  };
  O.roster = function (u,n) {
    var state = G.Game && G.Game.state, mix = u.crewMix || O.mix(state);
    var list = O.slots(mix,n-1);
    list.unshift('captain');
    return list.map(function (group,index) {
      return group + '_' + G.ExpeditionFormation.gender(u,index,n);
    });
  };
})(window.G = window.G || {});
