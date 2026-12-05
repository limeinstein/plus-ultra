/* 대단한 거래 · 교역왕 — 한 번의 매각 이익이 G.BALANCE.tradeDeals.min에 닿으면 그 교역권의 업적.
   다섯 교역권 중 kingNeed만큼 채우면 교역왕. bigDeal은 권역마다 가장 큰 이익·매각 도시·날짜를 저장한다. */
(function (G) {
  'use strict';
  var TK = G.TradeKing = {};
  var K = G.BALANCE.tradeDeals;
  TK.CONTS = K.areas;
  TK.achId = function (k) { return 'bigdeal_' + k; };
  function S() { return G.Game && G.Game.state; }
  function store() { var s = S(); return s ? TK.migrate(s) : {}; }

  /** 교역권은 업적에만 쓰며 도시의 문화권이나 시세에는 영향을 주지 않는다. */
  TK.continent = function (c) {
    if (!c) return null;
    var r = c.region, la = +c.lat || 0, lo = +c.lon || 0;
    if (r === 10) {
      var pacific = (la < 35 && (lo < -140 || lo > 160)) || (la < 0 && lo < -105);   // 하와이·라파누이를 포함한 태평양 섬
      return pacific ? 'oc' : 'am';
    }
    if (r === 3) return 'af';
    if (r === 1) return /^(모스크바 대공국|러시아)/.test(c.nation || '') ? 'as' : 'eu';
    if (r === 0) return la < 36.2 ? 'af' : 'eu';                                   // 세우타·마디라·라스팔마스
    if (r === 2) return la < 34 || (la < 37 && lo < 11.5) ? 'af' : 'eu';          // 마그레브와 지중해 교역망
    if (r === 4) {
      if (lo < 34 && la < 31.6) return 'af';                                    // 이집트
      if (lo < 38 && la >= 31.6) return 'eu';                                   // 동지중해의 레반트
      return 'oc';                                                               // 홍해·아라비아·페르시아만
    }
    if (r === 5 || r === 8) return 'oc';                                         // 인도·동남아시아·오세아니아
    return 'as';                                                                 // 러시아·중앙아시아·몽골·한중일
  };
  TK.name = function (k) { var x = TK.CONTS.filter(function (o) { return o.id === k; })[0]; return x ? x.name : k; };
  TK.saleNote = function (c, profit) {
    var k = TK.continent(c);
    if (!k) return '';
    var where = '교역왕 집계 권역 · ' + TK.name(k);
    if (c.outpost) return where + ' · 개척 거점의 매각은 교역왕에 반영되지 않습니다.';
    if (profit == null) return where + ' · 한 번의 매각에서 이익 ' + G.U.num(K.min) + '닢 이상 필요';
    return where + ' · ' + (profit >= K.min ? '이번 매각은 대단한 거래 기준을 충족합니다.' :
      '대단한 거래 기준까지 ' + G.U.num(K.min - profit) + '닢 부족합니다.');
  };
  /** 옛 권역의 최고 거래를 실제 매각 도시로 옮긴다. 같은 권역으로 합쳐진 업적은 가장 먼저 얻은 날짜를 쓴다. */
  TK.migrate = function (s) {
    if (s.tradeDealRegions) return s.bigDeal || (s.bigDeal = {});
    var old = s.bigDeal || {}, next = {}, moved = {}, awards = {};
    var colonies = (s.colony && s.colony.list) || [];
    TK.CONTS.forEach(function (o) {
      var b = old[o.id], c = b && G.CITY_DATA[b.c];
      if (b && (!c || c.colony != null) && G.Colony) {
        var colony = colonies.find(function (e) { return e.id === b.c; });
        var site = colony && G.Colony.site(colony.key);
        c = site ? { region: site.area, lon: site.lon, lat: site.lat } : null;
      }
      var k = TK.continent(c) || o.id, id = TK.achId(o.id), newId = TK.achId(k);
      moved[id] = newId;
      if (b && (!next[k] || b.p > next[k].p)) next[k] = b;
      var a = s.achv && s.achv[id];
      if (a && (!awards[newId] || a.d < awards[newId].d)) awards[newId] = a;
    });
    if (s.achv) {
      Object.keys(moved).forEach(function (id) { delete s.achv[id]; });
      Object.assign(s.achv, awards);
    }
    if (s.achvPend) s.achvPend = Array.from(new Set(s.achvPend.map(function (id) { return moved[id] || id; })));
    s.tradeDealRegions = 1;
    return (s.bigDeal = next);
  };
  TK.best = function (k) { var b = store()[k]; return b ? b.p || 0 : 0; };
  TK.qualified = function (k) {
    var best = TK.best(k), s = S();
    return best >= K.min || !!(s && s.achv && s.achv[TK.achId(k)]);
  };

  /** 교역소에서 한 번 팔았다 (trade.js) */
  TK.sold = async function (c, profit) {
    var s = S(), k = TK.continent(c);
    if (!s || !k || c.outpost || !(profit > 0)) return [];
    var st = store(), b = st[k];
    if (!b || profit > (b.p || 0)) st[k] = { p: profit, c: c.id, d: G.U.dateNum(s.date) };
    if (profit < K.min || !G.Achieve) return [];
    var got = G.Achieve.check();
    if (!got.length) return got;
    got.forEach(function (a) { if (G.UI && G.UI.toast) G.UI.toast('업적 달성 · ' + a.name, 'crown', 4800); });
    await new Promise(function (r) { setTimeout(r, 900); });      // 금화비(G.TradeFX)가 먼저 쏟아지게
    for (var i = 0; i < got.length; i++) { try { await G.Achieve.scene(got[i]); } catch (e) { console.error(e); } }
    return got;
  };

  function hook() {
    var AC = G.Achieve; if (!AC) return;
    AC.rules = AC.rules || {};
    TK.CONTS.forEach(function (o) {
      AC.rules[TK.achId(o.id)] = function () {
        var b = store()[o.id], where = b && G.CITY_DATA[b.c] ? G.CITY_DATA[b.c].name : '';
        var when = b && b.d ? G.U.fmtDate({ y: Math.floor(b.d / 10000), m: Math.floor(b.d / 100) % 100, d: b.d % 100 }) : '';
        var record = [where, when].filter(Boolean).join(' · ');
        return [{ label: '한 번의 매각 최고 이익' + (record ? ' (' + record + ')' : ''), count: Math.floor(TK.best(o.id)), n: K.min, money: true, uncapped: true }];
      };
    });
    AC.rules.tradeking = function () {
      var areas = TK.CONTS.map(function (o) {
        return { label: o.name + '의 대단한 거래', count: TK.qualified(o.id) ? 1 : 0, n: 1, detail: true };
      });
      var count = areas.reduce(function (n, r) { return n + r.count; }, 0);
      return [{ label: '달성한 교역권', count: count, n: K.kingNeed }].concat(areas);
    };
  }
  hook();
})(window.G = window.G || {});
