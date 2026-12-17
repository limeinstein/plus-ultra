/* 항해사(부하 후보)의 발걸음: 도시마다 머무는 항해사가 있고, 한 달에 한 번 이웃 도시로 옮기거나 머문다.
   자기 고장(G.MATE_RANGE → G.MATE_ZONES)의 도시만 다닌다. 만날 수 있는 곳은 그 도시의 술집·여관뿐.
   저장: s.mateLoc = {항해사ID: 도시 번호}, s.mateRumorStay = {철새ID: {city, until}}.
   행방을 들은 철새는 until까지 움직이지 않으며, 같은 소식을 다시 들어도 기한은 늘지 않는다 (옛 저장은 소식을 처음 들을 때 만든다). */
(function (G) {
  'use strict';
  var U = G.U, MM = {};
  G.MateMove = MM;
  function S() { return G.Game.state; }
  function CFG() { return G.MATE_MOVE || {}; }
  function city(id) { return G.CITY_DATA[id]; }
  function exists(c, y) { return c && !(c.founded && y < c.founded) && !(c.until && y >= c.until); }
  function rumorStay(id) {
    var s = S(), h = s && s.mateRumorStay && s.mateRumorStay[id], m = G.MATE[id];
    if (!h) return null;
    if (!m || (!m.wd && !m.windsaltRotation && !m.monsoonRotation && !m.africanRotation && !m.steppeRotation && !h.any) || h.until <= s.day || !city(h.city) || !G.R.cityExists(city(h.city)) ||
        (!m.pirateRecruit && (m.windsaltRotation || m.monsoonRotation || m.africanRotation || m.steppeRotation) && MM.range(id).indexOf(h.city) < 0)) {
      delete s.mateRumorStay[id]; return null;
    }
    return h;
  }
  /** 이미 들은 행방의 남은 체류 일수. 읽기만 해서는 새 기한을 만들지 않는다. */
  MM.rumorStayLeft = function (id) { var h = rumorStay(id); return h ? h.until - S().day : 0; };
  /** 술집에서 실제로 알려 준 철새만 머물게 한다. 같은 사람·항구를 다시 들어도 남은 일수 그대로. */
  MM.hear = function (id, cityId) {
    var s = S(), m = G.MATE[id];
    if (!m || (!m.wd && !m.pirateRecruit && !m.windsaltRotation && !m.monsoonRotation && !m.africanRotation && !m.steppeRotation) || s.flags['gone_' + id] || s.mates.some(function (x) { return x.id === id; })) return 0;
    var at = MM.where(id); if (!at || at.id !== cityId) return 0;
    var h = rumorStay(id);
    if (!h) {
      var days = G.BALANCE.wander.rumorStayDays;
      h = { city: cityId, until: s.day + days };
      if (m.pirateRecruit) h.any = true;
      (s.mateRumorStay || (s.mateRumorStay = {}))[id] = h;
    }
    return h.until - s.day;
  };
  /** 나포한 해적을 처음 내려 주는 항구는 평소 다니던 고장 밖일 수도 있다. */
  MM.placeRecruit = function (id, cityId) {
    var s = S(), port = city(cityId);
    if (!port) return null;
    (s.mateLoc || (s.mateLoc = {}))[id] = cityId;
    (s.mateRumorStay || (s.mateRumorStay = {}))[id] = { city: cityId, until: s.day + G.BALANCE.wander.rumorStayDays, any: true };
    return port;
  };
  function dist(a, b) {
    var dl = Math.abs(a.lon - b.lon); if (dl > 180) dl = 360 - dl;
    var dx = dl * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180), dy = a.lat - b.lat;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /** 그 항해사가 다니는 도시 번호들 (고장 순서대로, 겹치면 한 번) */
  var rangeCache = {};
  MM.range = function (id) {
    var returned = G.MateDismiss && G.MateDismiss.range(id);
    if (returned && returned.length) return returned;
    var m = G.MATE[id], key = m && m.wantedFace ? id + ':' + m.reg[0] : id;
    // 새 게임이나 다른 일지에서는 같은 철새 번호가 다른 고장 사람에게 붙을 수 있다.
    var r = G.MATE_RANGE && G.MATE_RANGE[id], cached = rangeCache[key];
    if (r && r.ports) return r.ports;
    if (cached && cached.range === r) return cached.ids;
    var out = [], seen = {};
    if (r) r.zones.forEach(function (z) { ((G.MATE_ZONES[z] || {}).ids || []).forEach(function (cid) { if (!seen[cid]) { seen[cid] = 1; out.push(cid); } }); });
    if (!out.length) {   // 표에 없는 항해사: 예전처럼 고장(region)의 도시
      G.CITY_DATA.forEach(function (c) { if (m && m.reg.indexOf(c.region) >= 0 && (!m.wantedFace || c.port)) out.push(c.id); });
    }
    rangeCache[key] = { range: r, ids: out };
    return out;
  };
  /** 다니는 고장 이름 (「이탈리아」, 「이베리아·마그레브·사헬」…) */
  MM.zoneNames = function (id) {
    var r = G.MATE_RANGE && G.MATE_RANGE[id];
    if (!r) { var m = G.MATE[id]; return m ? m.reg.map(function (x) { return G.REGIONS[x]; }).join('·') : ''; }
    return r.zones.map(function (z) { return (G.MATE_ZONES[z] || {}).name || z; }).join('·');
  };

  function pickStart(id, y) {
    var r = G.MATE_RANGE && G.MATE_RANGE[id], cfg = CFG();
    if (r && r.home != null && exists(city(r.home), y) && U.chance(cfg.homeStart == null ? 0.5 : cfg.homeStart)) return r.home;
    var first = r ? ((G.MATE_ZONES[r.zones[0]] || {}).ids || []) : MM.range(id);
    var ok = first.filter(function (cid) { return exists(city(cid), y); });
    if (!ok.length) ok = MM.range(id).filter(function (cid) { return exists(city(cid), y); });
    if (!ok.length) return r && r.home != null ? r.home : null;
    return weighted(ok, function (cid) { return 1 + (city(cid).size || 1); });
  }
  function weighted(list, wf) {
    var tot = 0, ws = list.map(function (x) { var w = wf(x); tot += w; return w; }), r = U.rand() * tot;
    for (var i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }

  /** 모든 항해사의 자리 (처음이면 채운다) */
  MM.locs = function () {
    var s = S(); if (!s) return {};
    s.mateLoc = s.mateLoc || {};
    var y = s.date.y;
    G.MATES.forEach(function (m) {
      if (!m.pirateRecruit && ((m.chinaRotation && !G.ChinaCrew.active(m.id, y, s.seed)) ||
          (m.japanRotation && !G.JapanCrew.active(m.id, y, s.seed)) ||
          (m.koreaRotation && !G.KoreaCrew.active(m.id, y, s.seed)) ||
          (m.windsaltRotation && !G.WindsaltCrew.active(m.id, y, s.seed)) ||
          (m.monsoonRotation && !G.MonsoonCrew.active(m.id, y, s.seed)) ||
          (m.africanRotation && !G.AfricanCrew.active(m.id, y, s.seed)) ||
          (m.steppeRotation && !G.SteppeCrew.active(m.id, y, s.seed)))) {
        delete s.mateLoc[m.id];
        if (s.mateRumorStay) delete s.mateRumorStay[m.id];
        return;
      }
      var held = rumorStay(m.id);
      if (held) { s.mateLoc[m.id] = held.city; return; }
      var cur = s.mateLoc[m.id];
      if (cur == null || !exists(city(cur), y) || MM.range(m.id).indexOf(cur) < 0) {
        var st = pickStart(m.id, y);
        if (st != null) s.mateLoc[m.id] = st;
        else if (cur != null && (m.tale || m.eventOnly)) delete s.mateLoc[m.id];   // 다닐 곳이 없는 사건 인물의 옛 자리 — 예전 일지의 알렉산드리아 셰헤라자드 (2026-12-17)
      }
    });
    return s.mateLoc;
  };
  MM.where = function (id) { var l = MM.locs()[id]; return l == null ? null : city(l); };

  /** 한 달에 한 번: 머물거나 가까운 도시(큰 도시일수록 잘 감)로, 가끔 배를 타고 먼 고장으로 */
  MM.month = function () {
    var s = S(), y = s.date.y, locs = MM.locs(), cfg = CFG(), out = [];
    var hired = {}; s.mates.forEach(function (x) { hired[x.id] = 1; });
    G.MATES.forEach(function (m) {
      if (hired[m.id] || s.flags['gone_' + m.id] || MM.rumorStayLeft(m.id) > 0) return;
      var cur = city(locs[m.id]); if (!cur) return;
      if (U.chance(cfg.stay == null ? 0.5 : cfg.stay)) return;
      var rng = MM.range(m.id).filter(function (cid) { return cid !== cur.id && exists(city(cid), y); });
      if (!rng.length) return;
      rng.sort(function (a, b) { return dist(cur, city(a)) - dist(cur, city(b)); });
      var near = rng.slice(0, Math.max(1, cfg.near || 4)), to;
      var far = cur.port ? rng.slice(near.length).filter(function (cid) { return city(cid).port && dist(cur, city(cid)) > 20; }) : [];
      if (far.length && U.chance(cfg.voyage == null ? 0.06 : cfg.voyage)) to = U.pick(far);
      else to = weighted(near, function (cid) { var c = city(cid); return (1 + (c.size || 1)) / (1 + dist(cur, c) * 0.15); });
      locs[m.id] = to;
      out.push(m.id);
    });
    return out;
  };

  /** 이 도시의 술집·여관에 지금 있는 항해사 (고용했거나 떠나보낸 사람은 뺀다) */
  MM.here = function (cityId) {
    var s = S(), locs = MM.locs();
    return G.MATES.filter(function (m) {
      return locs[m.id] === cityId && !s.mates.some(function (x) { return x.id === m.id; }) && !s.flags['gone_' + m.id];
    });
  };
  /** 이 도시 근처에 있는 항해사 (술집 주인의 귀띔용): [{m, c, d}] 가까운 순 */
  MM.nearby = function (c, ok, maxD) {
    var s = S(), locs = MM.locs(), out = [];
    maxD = maxD || CFG().hintDeg || 14;
    G.MATES.forEach(function (m) {
      if (s.mates.some(function (x) { return x.id === m.id; }) || s.flags['gone_' + m.id]) return;
      if (ok && !ok(m)) return;
      var at = city(locs[m.id]); if (!at || at.id === c.id) return;
      var d = dist(c, at); if (d <= maxD) out.push({ m: m, c: at, d: d });
    });
    return out.sort(function (a, b) { return a.d - b.d; });
  };
})(window.G = window.G || {});
