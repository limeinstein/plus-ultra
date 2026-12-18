/* 개척 단계 판정 (G.Frontier): 어떤 발견물의 단서를 지금 들을 수 있는지, 어떤 항해사가 술집에 나타나는지,
   새로 열린 단계와 새로 나타난 항해사를 소식으로 알린다. 단계 정의는 js/data/frontiers.js. */
(function (G) {
  'use strict';
  var U = G.U;
  var F = {};
  G.Frontier = F;
  function S() { return G.Game.state; }
  var START = 1480;
  F.steps = function () {
    if (!eaOn()) return G.JoseonRoutes && G.JoseonRoutes.home(S()) != null ? G.JoseonRoutes.frontiers() : G.FRONTIERS;
    // 수첩과 다음 목표에서 같은 순서로 보이게 한다. 다른 문화권의 단계 원본은 바꾸지 않는다.
    var order = G.FRONTIER_EA_ORDER, ids = ['china', 'japan', 'inner'].concat(order.east, order.west);
    var ordered = ids.map(function (id) {
      var f = Object.create(G.FRONTIER[id]);
      f.road = order.east.indexOf(id) >= 0 ? 'east' : order.west.indexOf(id) >= 0 ? 'west' : 'home';
      return f;
    });
    return ordered.concat(G.FRONTIERS.filter(function (f) { return ids.indexOf(f.id) < 0; }));
  };

  /** 알려진 해: 내가 찾았으면 찾은 해, 경쟁자가 발표했으면 발표한 해. 아직이면 null */
  function knownYear(id) {
    var st = S().disc[id];
    if (!st || !(st.me || st.rival)) return null;
    return st.found ? Math.floor(st.found / 10000) : S().date.y;
  }
  F.known = function (id) { return knownYear(id) != null; };

  /* 동아시아 제독의 개척 단계 (2026-12-14 사용자 요청 「해당 지역이 오픈되지 않았는데 단서나 교역소 정보가 나오지 않게, 특히 조선」)
     · 유럽 제독의 단계(G.FRONTIERS)는 그대로. 동아시아 제독(G.Disc.homeSphere() === 'ea')은 G.FRONTIER_EA가 단계 정의를 덮어쓴다:
       동아시아·지팡그가 처음부터 열려 있고, 말라카·향료제도 → 인도 → 아프리카, 비단길 → 내륙 아시아, 대진국 → 유럽, 동회항로 → 신대륙 순으로 열린다.
     · 유럽 사람들의 발표(경쟁자)는 동아시아에 곧바로 들리지 않는다 — 곤여만국전도가 들어온 해(G.FRONTIER_EA_NEWS, 1603) 뒤에야 안 것으로 친다.
     · 단계에 속하지 않은 발견물은 그 지역(G.REGIONS)이 열려야 단서가 나온다 (G.FRONTIER_REGION — 유럽 제독도 같다). */
  function sphere() { return G.Disc && G.Disc.homeSphere ? G.Disc.homeSphere() : null; }
  F.sphere = sphere;
  function eaOn() { return sphere() === 'ea' && !!G.FRONTIER_EA; }
  /** 이 제독에게 알려진 해: 동아시아 제독은 직접 찾았거나, 경쟁자의 발표가 동아시아에 들려온 뒤(1603년부터) */
  function knownYearFor(id) {
    if (!eaOn()) return knownYear(id);
    var s = S(), st = s.disc[id]; if (!st) return null;
    if (st.me) return st.found ? Math.floor(st.found / 10000) : s.date.y;
    var ny = G.FRONTIER_EA_NEWS || 1603;
    if (st.rival && s.date.y >= ny) return Math.max(ny, st.found ? Math.floor(st.found / 10000) : s.date.y);
    return null;
  }
  F.knownFor = function (id) { return knownYearFor(id) != null; };
  /** 지금 제독에게 적용되는 단계 정의 (동아시아 제독은 G.FRONTIER_EA로 덮어쓴 것) */
  var effCache = {};
  F.def = function (f) {
    if (!f || !eaOn()) return f;
    var o = G.FRONTIER_EA[f.id]; if (!o) return f;
    var e = effCache[f.id]; if (e) return e;
    e = Object.create(f); e.pre = o.pre || null; e.preAny = o.preAny || null; e.gate = o.gate || null; e.light = o.light || 0; e.home = !!o.home; e.openY = o.openY || 0; e.also = o.also || null;
    return (effCache[f.id] = e);
  };
  /** 동아시아 제독에게 그 발견물이 어느 단계의 무엇인가 — 관문이 바뀐 단계(지팡그·동아시아는 처음부터 열림, 유럽의 관문은 대진국 …)를 따른다 */
  var eaGates = null;
  function eaGateMap() {
    if (eaGates) return eaGates;
    eaGates = {};
    for (var fid in G.FRONTIER_EA) { var g = G.FRONTIER_EA[fid].gate; if (g) eaGates[g] = fid; }
    return eaGates;
  }
  F.meta = function (d) {
    if (!d) return null;
    var m = G.DISC_FRONT[d.id];
    if (!eaOn()) return m || null;
    var gf = eaGateMap()[d.id]; if (gf) return { f: gf, t: 'G' };
    if (m && m.t === 'G') return { f: m.f, t: 1 };                           // 유럽 사람들의 관문이지만 동아시아에서는 그 땅의 가벼운 발견
    return m || null;
  };
  /** 그 지역(G.REGIONS 번호)이 이 제독에게 열렸는가 — 그 지역의 단계 가운데 하나라도 열렸으면 */
  F.regionOpen = function (r) {
    var fs = (G.FRONTIER_REGION || {})[r]; if (!fs || !fs.length) return true;
    var all = F.all();
    return fs.some(function (fid) { return all[fid] && all[fid].lv >= 3; });
  };

  // ---------------------------------------------------------------- 단계 상태 (하루·발견 수가 바뀔 때만 다시 센다)
  var cache = null, cacheState = null, cacheKey = '';
  function key(s) { return s.day + ':' + s.date.y + ':' + s.stats.found + ':' + Object.keys(s.disc).length + ':' + (sphere() || ''); }
  function compute() {
    var s = S(), y = s.date.y, out = {};
    F.steps().forEach(function (f0) {
      var f = F.def(f0), kY = eaOn() ? knownYearFor : knownYear;
      var o = { f: f, lv: 0, found: 0, lightFound: 0, since: null, t2: false, t3: false, first: null };
      f.ids.forEach(function (id) {
        var st = s.disc[id];
        if (st && st.me) {
          o.found++;
          if (G.DISC_FRONT[id].t === 0) o.lightFound++;
          var fy = st.found ? Math.floor(st.found / 10000) : y;
          if (o.first == null || fy < o.first) o.first = fy;
        }
      });
      // 앞 단계가 알려진 해
      var preY = START;
      if (f.pre) f.pre.forEach(function (id) { var k = kY(id); preY = (k == null || preY == null) ? null : Math.max(preY, k); });
      if (f.preAny) { var best = null; f.preAny.forEach(function (id) { var k = kY(id); if (k != null && (best == null || k < best)) best = k; }); preY = preY == null || best == null ? null : Math.max(preY, best); }
      var gy = f.gate ? kY(f.gate) : null;
      if (f.also) f.also.forEach(function (id) { var k = kY(id); if (k != null && (gy == null || k < gy)) gy = k; });   // 동아시아: 서회항로를 찾아도 신대륙이 열린다
      if (f.openY && y >= f.openY && (gy == null || gy > f.openY)) gy = f.openY;   // 동아시아: 곤여만국전도(1603)로 먼 땅을 알게 된다
      if (f.home) { o.lv = 3; o.since = START; }                         // 동아시아 제독의 고향 바다
      else if (gy != null) { o.lv = 3; o.since = gy; }                   // 관문이 알려졌다 (내가 먼저 닿았어도)
      else if (!f.gate && (preY != null || o.found > 0)) {             // 관문 없는 단계: 앞 단계가 알려지거나 직접 가 보았으면
        o.lv = 3; o.since = preY != null ? preY : o.first;
        if (o.first != null && o.first < o.since) o.since = o.first;
      } else if (preY != null) {
        o.lv = 1;
        var d = G.DISC[f.gate], ry = d && d.rival && !eaOn() ? d.rival[0] + (s.flags['delay_' + d.id] || 0) : null;   // 동아시아 제독에게는 유럽 경쟁자의 일정이 단서를 앞당기지 않는다
        if (o.lightFound >= (f.light || 0) || (ry != null && y >= ry - 4)) o.lv = 2;
      }
      if (o.lv === 3) {
        var yrs = y - o.since;
        o.t2 = o.found >= G.frontierNeed(f, 2) || yrs >= G.TIER_NEED[2].years;
        o.t3 = o.found >= G.frontierNeed(f, 3) || yrs >= G.TIER_NEED[3].years;
      }
      out[f.id] = o;
    });
    return out;
  }
  F.all = function () {
    var s = S(), k = key(s);
    if (!cache || cacheState !== s || cacheKey !== k) { cache = compute(); cacheState = s; cacheKey = k; }
    return cache;
  };
  F.state = function (fid) { return F.all()[fid]; };
  F.invalidate = function () { cache = null; cacheState = null; };
  F.of = function (d) { var m = F.meta(d); return m ? G.FRONTIER[m.f] : null; };

  /** 이 발견물의 단서를 지금 들을 수 있는가 */
  /** 경쟁자가 그 발견을 발표하기까지 남은 달 (경쟁자가 없거나 이미 끝났으면 null) */
  F.rivalLeft = function (d) {
    var s = S(); if (!d || !d.rival) return null;
    var st = s.disc[d.id]; if (st && (st.rival || st.reported || st.announced)) return null;
    return (d.rival[0] + (s.flags['delay_' + d.id] || 0)) * 12 + d.rival[1] - (s.date.y * 12 + s.date.m);
  };
  function RB() { return (G.BALANCE && G.BALANCE.rivals) || { lead: 12, talk: 36 }; }
  F.available = function (d) {
    if (!d) return false;
    if (d.mirageFrom && S().date.y < d.mirageFrom) return false;   // 신기루로도 아직 보이지 않는 해 (js/data/miragedisc.js 1610 · amer1630.js 대학 1650)
    if (d.openY && S().date.y < d.openY) return false;                                           // 미스터리 유적: 그 해(1600년)가 되어야 증거가 나온다 (js/data/mysterydisc.js)
    if (awaitsConstruction(d)) return false;
    if (d.need && !d.need.every(function (id) { return G.Disc.foundByMe(id); })) return false;   // 발견의 연쇄
    if (d.needRelic && !(G.Disc.hasRelic && G.Disc.hasRelic(d.needRelic))) return false;         // 그 유물(사신도)을 손에 넣어야 열린다 (js/data/frontiers.js G.NEED_RELIC)
    if (d.sphere && sphere() !== d.sphere) return false;                                         // 다른 문화권 제독만 찾는 발견 (대진국 — js/data/eastgeo_20261214.js)
    if (G.Disc.taken && G.Disc.taken(d.id) && (!eaOn() || F.knownFor(d.id))) return true;        // 세상에 알려진 곳도 직접 재조사할 수 있다 (동아시아에는 1603년부터 들린다)
    // 꼬리에 꼬리를 무는 사슬(js/data/chaindisc.js): 앞 고리를 모두 직접 찾았으면 개척 단계와 상관없이 열린다 (무 제국은 쿠페의 별길을 찾으면)
    if (d.need && d.need.length && (d.chain || d.chainStudy || (G.CHAIN_OVERRIDE && G.CHAIN_OVERRIDE[d.id]))) return true;
    var rl = F.rivalLeft(d); if (!eaOn() && rl != null && rl > 0 && rl <= RB().lead) return true;   // 경쟁자가 곧 떠난다 — 단계와 상관없이 소문이 돈다 (유럽의 소문은 동아시아에 들리지 않는다)
    var m = F.meta(d);
    if (!m) return d.reg == null || F.regionOpen(d.reg);                                          // 단계 밖의 발견물: 그 지역이 열려야
    var o = F.state(m.f);
    if (m.t === 0) return o.lv >= 1;
    if (m.t === 'G') return o.lv >= 2;
    if (o.lv < 3) return false;
    if (m.t === 1) return true;
    return m.t === 2 ? o.t2 : o.t3;
  };
  /** 지금 온 세상이 떠드는 이야기인가 (맛보기, 찾을 차례가 된 관문) — 소문에 더 자주 오른다 */
  F.hot = function (d) {
    var m = F.meta(d); if (!m) return false;
    var o = F.state(m.f);
    return (m.t === 0 && o.lv >= 1) || (m.t === 'G' && (o.lv === 2 || (!o.f.gate && !F.known(d.id))));
  };
  // 작가가 만드는 중인 작품은 전시장에 걸리기 전에도 단서를 듣고 작가를 만날 수 있다.
  function awaitsConstruction(d) {
    return d && d.built && S().date.y < d.built && !G.Disc.artistWorking(d) && !(G.Mirage && G.Mirage.active(d));
  }
  /** 단서를 얻을 수 있는가: 들을 수 있는 것, 또는 그 단계에 소문이 돌 때 경쟁자 본인에게서 듣는 관문 이야기 */
  F.canHint = function (d, src) {
    if (d && d.sphere && sphere() !== d.sphere) return false;
    if (d && d.chainStudy && !G.Disc.chainUnlocked(d)) return false;
    if (d && d.mirageFrom && S().date.y < d.mirageFrom) return false;
    if (d && d.openY && S().date.y < d.openY) return false;                                       // 미스터리 유적: 1600년 전에는 어떤 길로도 단서가 없다
    if (awaitsConstruction(d)) return false;
    if (F.available(d)) return true;
    var sr = String(src || '');
    if (sr === 'rival' && !eaOn()) { var rl = F.rivalLeft(d); if (rl != null && rl > 0 && rl <= RB().talk) return true; }   // 경쟁자 본인이 털어놓는 계획
    if (sr.indexOf('contract') === 0 || sr.indexOf('lead') === 0 || sr.indexOf('relic') === 0) return true;
    var m = F.meta(d);
    return sr === 'rival' && !!m && F.state(m.f).lv >= 1;
  };
  /** 모항과 현재 항구에 맞춰, 앞선 발견이 알려진 항로 중 아직 듣지 않은 단서를 고른다. */
  F.leads = function (cityId) {
    var s = S();
    var c = G.CITY_DATA[cityId], leads = G.GEO_LEADS;
    if (G.JoseonRoutes && G.JoseonRoutes.home(s) != null && c && c.port && G.subRegion(c) === '조선') {
      leads = G.JoseonRoutes.leads;
    } else if ((G.LEAD_CITIES || []).indexOf(cityId) < 0) return [];
    var road = (G.LEAD_ROAD || {})[cityId];
    var ready = leads.filter(function (l) {
      var d = G.DISC[l.disc], st = s.disc[l.disc];
      if (!d || s.hints[l.disc] || (st && st.me)) return false;
      return l.after.every(F.knownFor);
    });
    if (G.JoseonRoutes && leads === G.JoseonRoutes.leads) return ready;
    return ready.sort(function (a, b) {
      // 이 도시의 길이 먼저, 그다음 막 열린(앞선 발견이 많은) 이야기가 먼저
      return ((b.road === road) - (a.road === road)) || (b.after.length - a.after.length);
    });
  };
  /** 단서 하나를 듣는다: 단서를 적고 들려줄 말을 돌려준다 (없으면 null) */
  F.takeLead = function (cityId, who) {
    var l = F.leads(cityId)[0]; if (!l) return null;
    var d = G.DISC[l.disc];
    if (!G.Disc.addHint(l.disc, 'lead:' + (who || 'tavern') + ':' + cityId)) return null;
    return { disc: d, text: l.line + ' ' + G.Disc.hintText(d) };
  };
  /** 항해사가 술집에 나타날 수 있는가 (해·개척 단계) */
  F.mateReady = function (m, year) {
    return !(G.Elves && G.Elves.mateAway(m)) && mateReady(m, year);
  };
  function mateReady(m, year) {
    if (m.pirateRecruit) return true;    // 나포 뒤 이 일지에 등록된 해적
    var y = year || S().date.y;
    var fromStory = G.Story && G.Story.freeRecruit && G.Story.freeRecruit(m, y);
    if (!fromStory && (m.eventOnly || y < m.y[0])) return false;
    if (y > m.y[1]) return false;
    if (m.chinaRotation && !G.ChinaCrew.active(m.id, y, S().seed)) return false;
    if (m.japanRotation && !G.JapanCrew.active(m.id, y, S().seed)) return false;
    if (m.koreaRotation && !G.KoreaCrew.active(m.id, y, S().seed)) return false;
    if (m.windsaltRotation && !G.WindsaltCrew.active(m.id, y, S().seed)) return false;
    if (m.monsoonRotation && !G.MonsoonCrew.active(m.id, y, S().seed)) return false;
    if (m.africanRotation && !G.AfricanCrew.active(m.id, y, S().seed)) return false;
    if (m.steppeRotation && !G.SteppeCrew.active(m.id, y, S().seed)) return false;
    if (G.SeaFolk && G.SeaFolk.rivalBusy && G.SeaFolk.rivalBusy(m.name)) return false;          // 아직 발견을 다투는 경쟁자 (js/data/rivals.js) — 다 끝나면 고용할 수 있다
    return !m.after || m.after.every(F.known);
  }

  // ---------------------------------------------------------------- 소식
  function namesOf(ids) { return ids.map(function (id) { return G.DISC[id].name; }); }
  function jx(w, p) { return U.jx(w, p); }
  function msgFor(f, o, p) {
    var nm = '〈' + f.name + '〉';
    if (o.lv > p.lv) {
      if (o.lv >= 3) {
        var how = f.gate && S().disc[f.gate] ? (G.Disc.foundByMe(f.gate) ? '' : ' (' + (S().disc[f.gate].rival || '누군가') + '의 발표로)') : '';
        return { icon: 'globe', text: nm + U.jx(f.name, '으로/로') + ' 가는 길이 열렸다' + how + '! 이제 그 땅의 발견물 이야기가 도서관과 술집에 돌기 시작한다.' + (o.t2 ? ' 깊은 곳의 이야기까지 들려온다.' : '') };
      }
      if (o.lv === 2) return { icon: 'map', text: '「' + G.DISC[f.gate].name + '」의 단서를 모을 수 있게 되었다. ' + nm + U.jx(f.name, '으로/로') + ' 가는 길을 찾아 보자.' };
      var tease = f.tease.length ? ' 먼저 ' + namesOf(f.tease).join('·') + ' 같은 가벼운 것부터 알아보자.' : '';
      return { icon: 'scroll', text: nm + '에 관한 소문이 돌기 시작했다.' + tease };
    }
    if (o.t3 && !p.t3) return { icon: 'star', text: nm + '의 가장 깊은 곳, 전설 같은 발견물의 소문까지 들려온다.' };
    if (o.t2 && !p.t2) return { icon: 'scroll', text: nm + ' 안쪽 깊은 곳의 이야기도 들려오기 시작했다.' };
    return null;
  }
  function snapshot(all) {
    var snap = {};
    for (var id in all) snap[id] = { lv: all[id].lv, t2: all[id].t2, t3: all[id].t3 };
    return snap;
  }
  function matesNow() {
    var s = S(), y = s.date.y, out = {};
    // 잠시 자리를 비운 엘프가 돌아올 때마다 처음 나타났다는 소문을 내지 않는다.
    G.MATES.forEach(function (m) { if (mateReady(m, y)) out[m.id] = 1; });
    return out;
  }
  var lastTickState, lastTickKey;
  function tickKey(s) {
    // 처음 보는 발견, 같은 날 발표·보고, 경쟁 항해 지연도 새 소식에 반영한다.
    var discoveries = Object.keys(s.disc).map(function (id) {
      var d = s.disc[id];
      return d && [id, d.me, d.found, d.rival, d.reported, d.announced];
    });
    var delays = F.steps().map(function (f) { f = F.def(f); return f.gate && s.flags['delay_' + f.gate]; });
    var cast = G.Story && G.Story.freeRecruitRevision ? G.Story.freeRecruitRevision(s) : 0;
    return JSON.stringify([s.date.y, sphere(), s.seed, G.MATES.length, discoveries, delays, cast]);
  }
  /** 하루에 한 번(또는 발견 직후): 새로 열린 단계와 새로 나타난 항해사를 소식으로 돌려준다 */
  F.tick = function () {
    var s = S(), signature = tickKey(s);
    if (s.front && lastTickState === s && lastTickKey === signature) return [];
    lastTickState = s; lastTickKey = signature;
    var all = F.all(), out = [];
    if (!s.front) { s.front = { fr: snapshot(all), mates: matesNow() }; return out; }   // 처음에는 조용히 기억만
    var prev = s.front.fr;
    G.FRONTIERS.forEach(function (f) {
      var o = all[f.id], p = prev[f.id] || { lv: 0, t2: false, t3: false };
      var m = msgFor(o.f, o, p);
      if (m) {
        m.history = true; m.frontier = f.id;
        m.historyType = f.gate && s.disc[f.gate] && s.disc[f.gate].rival && !G.Disc.foundByMe(f.gate) ? 'rival' : 'player';
        out.push(m);
      }
    });
    s.front.fr = snapshot(all);
    var now = matesNow(), was = s.front.mates || {};
    G.MATES.forEach(function (m) {
      if (m.wd) return;                   // 철새는 해마다 한데 모아 알린다 (wanderers.js)
      if (!now[m.id] || was[m.id]) return;
      if (s.mates.some(function (x) { return x.id === m.id; }) || s.flags['gone_' + m.id]) return;
      if (m.quiet && G.RegionFolk && !G.RegionFolk.heard(m)) return;   // 모르는 고장의 사람 소식은 들리지 않는다
      var at = G.MateMove && G.MateMove.where(m.id);
      var where = at ? at.name : (m.reg || []).map(function (r) { return G.REGIONS[r].name || G.REGIONS[r]; }).join('·');
      if (!where) return;                 // 머무는 곳이 없는 사람(전설 동료 등 — 자기 사연으로만 나타난다): 장소 빈 소문을 내지 않는다 (QA 2026-10-10)
      var zones = at && G.MateMove.zoneNames(m.id);
      out.push({ icon: 'people', history: true, historyType: 'changed', text: '소문: 「' + m.name + '」' + jx(m.name, '이/가') + ' ' + where + '의 술집에 나타났다고 한다.' + (zones ? ' ' + zones + ' 안을 오가는 사람이라고 한다.' : '') + ' ' + m.desc });
    });
    s.front.mates = now;
    return out;
  };

  /** 수첩에 보일 요약: 단계마다 {이름, 상태, 찾은 수, 전체, 다음 조건} */
  var LV_NAME = ['미지', '소문', '항로 탐색', '개척'];
  F.status = function (fid) {
    var o = F.state(fid), f = o.f;
    var label = o.lv < 3 ? LV_NAME[o.lv] : o.t3 ? '끝까지' : o.t2 ? '깊은 곳' : '개척';
    var next = '';
    if (o.lv === 0) next = G.frontierPreText(f) + U.jx(G.frontierPreText(f), '이/가') + ' 알려지면 소문이 돌기 시작합니다.';
    else if (o.lv === 1) next = '맛보기 발견(' + namesOf(f.tease).join('·') + ')을 ' + (f.light || 1) + '개 찾으면 「' + G.DISC[f.gate].name + '」의 단서가 나옵니다.';
    else if (o.lv === 2) next = '「' + G.DISC[f.gate].name + '」' + U.jx(G.DISC[f.gate].name, '을/를') + ' 찾으면(또는 경쟁자가 발표하면) 이 땅이 열립니다.';
    else if (!o.t2) next = '이곳에서 발견 ' + G.frontierNeed(f, 2) + '곳(지금 ' + o.found + '곳)을 채우거나 몇 해가 지나면 더 무거운 발견물의 단서가 나옵니다.';
    else if (!o.t3) next = '이곳에서 발견 ' + G.frontierNeed(f, 3) + '곳(지금 ' + o.found + '곳)을 채우면 가장 무거운 발견물의 단서가 나옵니다.';
    else next = '모든 단서를 들을 수 있습니다.';
    return { id: fid, name: f.name, road: f.road, lv: o.lv, t2: o.t2, t3: o.t3, label: label, found: o.found, total: f.n, next: next };
  };
  // ---------------------------------------------------------------- 상인이 아는 세상 (2026-11-19 사용자 요청)
  /* 교역소·술집·거리 상인이 「어디에 가져가면 잘 팔린다」, 「어디에 무엇이 모자란다」고 말할 수 있는 곳.
     희망봉·인도 항로도 알려지기 전에 리스본 상인이 일본·중국·인도·아메리카 이야기를 하지 않게 한다.
     · 그 땅으로 가는 항로(도시 점령과 같은 표 — G.BALANCE.conquest.regionRoutes·routeAreas)가 알려졌으면(내가 찾았거나 경쟁자가 발표) 누구나 안다.
     · 항로가 필요 없는 옛 세상(이베리아·북유럽·지중해·중근동·북/서아프리카)은 옛 세상 상인이 처음부터 안다.
     · 먼 땅의 상인은 제 바다의 오랜 교역권(G.BALANCE.merchantKnows)을 안다 — 캘리컷 상인은 말라카·명을, 나가사키 상인은 명을.
       그 땅의 항로가 알려진 뒤에는 유럽 배가 드나드니 옛 세상 이야기도 한다. */
  function routeOf(t) {
    if (typeof t === 'number') return ((G.BALANCE.conquest || {}).regionRoutes || {})[t] || null;
    return G.Conquest && G.Conquest.route ? G.Conquest.route(t) : (((G.BALANCE.conquest || {}).regionRoutes || {})[t.region] || null);
  }
  F.routeOf = routeOf;
  /** 도시 c의 상인이 t(도시 또는 문화권 번호 G.REGIONS)를 장사 이야기로 입에 올릴 수 있는가 */
  F.heard = function (c, t) {
    if (!c || t == null) return false;
    var tr = typeof t === 'number' ? t : t.region;
    if (typeof t !== 'number' && t.id === c.id) return true;
    if (!F.regionOpen(tr)) return false;                                         // 제독에게 아직 열리지 않은 땅의 장사 이야기는 나오지 않는다 (2026-12-14, 특히 조선 제독)
    var rt = routeOf(t), rc = routeOf(c);
    if (rt && F.known(rt)) return true;                                          // 그 땅으로 가는 항로가 알려졌다
    var far = !!rc || c.region === 4;                                            // 먼 땅(항로가 있어야 닿는 곳)·중근동의 상인은 제 교역권을 안다
    var nat = (G.BALANCE.merchantKnows || {})[c.region] || [];
    if (far && (tr === c.region || nat.indexOf(tr) >= 0)) return true;
    if (!rt) return !rc || F.known(rc);                                          // 옛 세상: 옛 세상 상인, 또는 항로가 열린 먼 땅의 상인
    return false;
  };
  /** 문화권 번호 목록 중 c의 상인이 아는 것만 */
  F.heardRegions = function (c, list) { return list.filter(function (x) { return F.heard(c, typeof x === 'number' ? x : x.r); }); };

  /** 각 길에서 지금 노릴 만한 다음 목표 (맨 앞의 아직 열리지 않은 단계) */
  F.goals = function () {
    var out = [];
    var ord = eaOn() && G.FRONTIER_EA_ORDER;   // 동아시아 제독은 동아시아에서 바깥으로 나가는 차례
    ['east', 'west'].forEach(function (road) {
      var fs = ord ? (ord[road] || []).map(function (id) { return G.FRONTIER[id]; }).filter(Boolean) : F.steps().filter(function (f) { return f.road === road; });
      for (var i = 0; i < fs.length; i++) {
        var o = F.state(fs[i].id);
        if (o.lv >= 1 && o.lv < 3) { out.push({ road: road, st: F.status(fs[i].id) }); break; }
      }
    });
    return out;
  };
})(window.G = window.G || {});
