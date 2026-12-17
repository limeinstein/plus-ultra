/* Sea navigation: coarse passability grid + A* path finding + path smoothing. */
(function (G) {
  'use strict';
  var N = {};
  G.Nav = N;
  var RES = 4;              // cells per degree
  var GW = 360 * RES, GH = 170 * RES, LAT0 = 85; // rows from lat 85 down to -85
  var pass = null;          // 0 뭍, 1 물가에 걸친 칸, 2 트인 바다
  var rep = null;           // 칸의 대표점: 3×3 부분 격자 가운데 가장 깊은 물 (4 = 칸 가운데)
  var edge = null;          // 물가 칸 사이 길목 판정 캐시: 0 모름, 1 지나감, 2 막힘 (칸×8방향)
  var near = null;          // 트인 바다 칸이지만 뭍이 가까움(작은 섬·곶이 칸 사이에 숨을 수 있다) → 길목을 따져 본다
  var SUB = 0.3 / RES;      // 부분 격자 간격(°)

  function build() {
    var t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    pass = new Uint8Array(GW * GH);
    rep = new Uint8Array(GW * GH);
    edge = new Uint8Array(GW * GH * 8);
    near = new Uint8Array(GW * GH);
    var Geo = G.Geo;
    // 전 세계의 바닷길 격자는 해안·호수만 본다. 강 내부는 아래의 공유 선분 경로가 맡는다.
    var coarseRaw=Geo.baseSdfRaw||Geo.sdfRaw,coarseSdf=Geo.baseSdf||Geo.sdf;
    for (var y = 0; y < GH; y++) {
      var lat = LAT0 - (y + 0.5) / RES;
      for (var x = 0; x < GW; x++) {
        var lon = -180 + (x + 0.5) / RES, i = y * GW + x;
        var s = coarseRaw(lon, lat);
        rep[i] = 4;
        if (s < -0.9) { pass[i] = 2; if (s > -N.NEAR_TX) near[i] = 1; }          // 트인 바다 (뭍이 가까우면 표시)
        else if (s < 1.8) {
          // 물가: 3×3 부분 격자에서 가장 깊은 물을 찾아, 충분히 물이면 지나갈 수 있는 칸으로 (좁은 해협)
          var best = 99, bk = 4;
          for (var k = 0; k < 9; k++) {
            var v = coarseSdf(lon + ((k % 3) - 1) * SUB, lat - (((k / 3) | 0) - 1) * SUB);
            if (v < best) { best = v; bk = k; }
          }
          if (best < -0.35) { pass[i] = 1; rep[i] = bk; }
        }
      }
    }
    N.buildMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
  }
  /** 칸의 대표점 [경도, 위도] */
  function repPoint(i) {
    var x = i % GW, y = (i - x) / GW, k = rep[i];
    return [-180 + (x + 0.5) / RES + ((k % 3) - 1) * SUB, LAT0 - (y + 0.5) / RES - (((k / 3) | 0) - 1) * SUB];
  }
  var polarPass = null;
  function polarCell(i) { return G.Geo.inPackLatitudes(LAT0 - (Math.floor(i / GW) + 0.5) / RES); }
  function waterCell(i) {
    if (!pass[i]) return false;
    if (!polarCell(i)) return true;
    // 극지 칸은 항로에 쓸 때만 확인한다. 얼음 위 대표점은 같은 칸의 물로 옮긴다.
    if (!polarPass) polarPass = new Uint8Array(pass.length);
    if (polarPass[i]) return polarPass[i] === 1;
    var geo = G.Geo, water = geo.baseIsSea || geo.isSea, p = repPoint(i);
    if (water(p[0], p[1], .2)) { polarPass[i] = 1; return true; }
    var lon = -180 + (i % GW + .5) / RES, lat = LAT0 - (Math.floor(i / GW) + .5) / RES;
    var best = -1, distance = Infinity;
    for (var k = 0; k < 9; k++) {
      var dx = ((k % 3) - 1) * SUB, dy = (((k / 3) | 0) - 1) * SUB, d = dx * dx + dy * dy;
      if (d < distance && water(lon + dx, lat - dy, .2)) { best = k; distance = d; }
    }
    if (best >= 0) rep[i] = best;
    polarPass[i] = best >= 0 ? 1 : 2;
    return best >= 0;
  }
  var OPP = [1, 0, 3, 2, 7, 6, 5, 4];
  var edgeT = null;         // 배가 실제로 지나갈 수 있는 물(N.TIGHT)로 따진 길목 캐시 — N.pathTight
  /** 물가 칸이 낀 길목: 두 대표점을 잇는 선이 뭍을 가로지르지 않아야 한다.
      tight면 배가 실제로 들어갈 수 있는 물(sdf < N.TIGHT)로만 이어져야 한다 (자료가 거친 해협을 뱃길이 지나가 배가 걸리는 일을 막는다) */
  function edgeOK(a, b, k, tight) {
    var E = tight ? (edgeT || (edgeT = new Uint8Array(GW * GH * 8))) : edge, c = E[a * 8 + k];
    if (c) return c === 1;
    var p = repPoint(a), q = repPoint(b), ice = polarCell(a) || polarCell(b), lim = ice ? -.2 : tight ? N.TIGHT : 0.15;
    var dx = G.Geo.wrapLon(q[0] - p[0]), dy = q[1] - p[1], n = Math.max(2, Math.ceil(Math.sqrt(dx * dx + dy * dy) / 0.025)), ok = true;
    for (var j = 0; j <= n && ok; j++) {
      var lon = p[0] + dx * j / n, lat = p[1] + dy * j / n;
      ok = tight ? (G.Geo.baseIsSea || G.Geo.isSea)(lon, lat, -N.TIGHT) :
        G.Geo.sdf(lon, lat) <= lim && !(ice && G.Geo.seaIce(lon, lat));
    }
    E[a * 8 + k] = E[b * 8 + OPP[k]] = ok ? 1 : 2;
    return ok;
  }
  var comp = null;
  /** label connected water bodies so targets snap to the sea the ship is actually in */
  function label() {
    comp = new Int32Array(GW * GH); var id = 0, q = new Int32Array(GW * GH);
    for (var i = 0; i < GW * GH; i++) {
      if (!pass[i] || comp[i]) continue;
      id++; var h = 0, t = 0; q[t++] = i; comp[i] = id;
      while (h < t) {
        var c = q[h++], x = c % GW, y = (c - x) / GW;
        for (var k = 0; k < 4; k++) {
          var nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (ny < 0 || ny >= GH) continue; if (nx < 0) nx += GW; else if (nx >= GW) nx -= GW;
          var ni = ny * GW + nx; if (pass[ni] && !comp[ni]) { comp[ni] = id; q[t++] = ni; }
        }
      }
    }
  }
  N.COAST = 2;     // 물가 칸의 비용 배수
  N.NEAR_TX = 4;   // 뭍에서 이만큼(텍셀, 약 0.35°) 안의 트인 바다 칸도 길목이 뭍을 가로지르는지 따진다 (칸 사이에 숨은 작은 섬·곶)
  N.HW = 1.15;     // 휴리스틱 가중치 (1이면 최단, 클수록 빠르지만 길이 굽는다)
  N.ready = function () { return !!pass; };
  N.init = function () { if (!pass) { build(); label(); } };
  N.component = function (lon, lat) { N.init(); var c = cellOf(lon, lat); return comp[c[1] * GW + c[0]]; };
  function cellOf(lon, lat) {
    var x = Math.floor((G.Geo.wrapLon(lon) + 180) * RES), y = Math.floor((LAT0 - lat) * RES);
    return [((x % GW) + GW) % GW, Math.max(0, Math.min(GH - 1, y))];
  }

  /** (lon,lat)에서 p까지 곧게 물로 이어지는가 (뭍을 넘지 않는가). lim: 허용하는 sdf (기본 0.15, 배가 다니는 물은 N.TIGHT) */
  function wetLine(lon, lat, p, lim) {
    if (lim == null) lim = 0.15;
    var dx = G.Geo.wrapLon(p[0] - lon), dy = p[1] - lat, n = Math.max(2, Math.ceil(Math.sqrt(dx * dx + dy * dy) / 0.02));
    var ice = G.Geo.inPackLatitudes(lat) || G.Geo.inPackLatitudes(p[1]);
    for (var j = 1; j < n; j++) {
      var x = lon + dx * j / n, y = lat + dy * j / n;
      if (G.Geo.sdf(x, y) > lim || ice && G.Geo.seaIce(x, y)) return false;
    }
    return true;
  }
  /** 배가 (lon,lat)에서 곧게(배가 다니는 물로) 닿을 수 있는 가장 가까운 칸 — 둘레 r칸 안 */
  function reachCell(lon, lat, r, want) {
    var c = cellOf(lon, lat);
    for (var k = 0; k <= r; k++) {
      var cand = [];
      for (var dy = -k; dy <= k; dy++) for (var dx = -k; dx <= k; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== k) continue;
        var x = ((c[0] + dx) % GW + GW) % GW, y = c[1] + dy; if (y < 0 || y >= GH) continue;
        var i = y * GW + x; if (!waterCell(i) || (want && comp[i] !== want)) continue;
        var rp = repPoint(i); cand.push([G.Geo.dist(lon, lat, rp[0], rp[1]), i, rp]);
      }
      cand.sort(function (a, b) { return a[0] - b[0]; });
      for (var q = 0; q < cand.length; q++) if (N.clear([lon, lat], cand[q][2])) return cand[q];
    }
    return null;
  }
  /** nearest passable cell center to (lon,lat) within r cells.
      wet = true면 그 자리에서 곧게 물로 이어지는 칸을 먼저 고른다 (섬·곶 너머의 칸으로 붙지 않게 — 예: 솔렌트 안의 배가 와이트 섬 남쪽 칸으로) */
  N.nearestSea = function (lon, lat, r, want, wet) {
    N.init();
    var c = cellOf(lon, lat); r = r || 24;
    function ok(i) { return waterCell(i) && (!want || comp[i] === want); }
    var start = c[1] * GW + c[0];
    if (ok(start) && G.Geo.isSea(lon, lat, .2)) return [lon, lat];
    var first = null;
    for (var k = 0; k <= r; k++) {
      var cand = [];
      for (var dy = -k; dy <= k; dy++) for (var dx = -k; dx <= k; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== k) continue;
        var x = ((c[0] + dx) % GW + GW) % GW, y = c[1] + dy; if (y < 0 || y >= GH) continue;
        var idx = y * GW + x;
        if (ok(idx)) {
          var p = repPoint(idx);
          if (G.Geo.isSea(p[0], p[1], .2)) cand.push([G.Geo.dist(lon, lat, p[0], p[1]), idx]);
        }
      }
      if (!cand.length) continue;
      cand.sort(function (a, b) { return a[0] - b[0]; });
      if (!wet) return repPoint(cand[0][1]);
      if (!first) first = repPoint(cand[0][1]);
      for (var q = 0; q < cand.length; q++) { var rp = repPoint(cand[q][1]); if (wetLine(lon, lat, rp)) return rp; }
      if (k >= 6) return first;          // 가까이에 곧게 닿는 칸이 없으면 가장 가까운 칸
    }
    return first;
  };

  // ---------------------------------------------------------------- binary heap
  function Heap() { this.k = []; this.v = []; }
  Heap.prototype.push = function (key, val) {
    var k = this.k, v = this.v, i = k.length; k.push(key); v.push(val);
    while (i > 0) { var p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  };
  Heap.prototype.pop = function () {
    var k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop(), n = k.length;
    if (n) {
      var i = 0;
      for (;;) { var l = 2 * i + 1, r = l + 1, m = i, mk = lk; if (l < n && k[l] < mk) { m = l; mk = k[l]; } if (r < n && k[r] < mk) { m = r; mk = k[r]; } if (m === i) break; k[i] = k[m]; v[i] = v[m]; i = m; }
      k[i] = lk; v[i] = lv;
    }
    return top;
  };
  Heap.prototype.size = function () { return this.k.length; };

  // 동시에 움직이는 동기 항로와 화면에서 나눠 찾는 항로는 방문 표를 공유하지 않는다.
  var syncWork = {}, spareWork;
  function finish(steps) {
    var part;
    do { part = steps.next(); } while (!part.done);
    return part.value;
  }
  var DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DC = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142];
  function neighbor(cur, cx, cy, k, strict, tight) {
    var nx = (cx + DX[k] + GW) % GW, ny = cy + DY[k];
    if (ny < 0 || ny >= GH) return -1;
    var ni = ny * GW + nx;
    if (!waterCell(ni) || k >= 4 && (!waterCell(cy * GW + nx) || !waterCell(ny * GW + cx))) return -1;
    if ((polarCell(cur) || polarCell(ni) || strict && (pass[cur] === 1 || pass[ni] === 1 || near[cur] || near[ni])) && !edgeOK(cur, ni, k, tight)) return -1;
    return ni;
  }
  // 좁은 만의 마지막 한두 칸이 그물에서 떨어졌으면, 대양 전체를 뒤지기 전에 현지 우회로를 찾게 한다.
  function isolatedEnd(end, start, strict, tight) {
    if (end === start || pass[end] === 2 && !near[end]) return false;
    var cells = [end];
    for (var i = 0; i < cells.length; i++) {
      var cur = cells[i], x = cur % GW, y = Math.floor(cur / GW);
      for (var k = 0; k < 8; k++) {
        var next = neighbor(cur, x, y, k, strict, tight);
        if (next === start) return false;
        if (next >= 0 && cells.indexOf(next) < 0) cells.push(next);
        if (cells.length > 16) return false;
      }
    }
    return true;
  }
  /** A* from (lon0,lat0) to (lon1,lat1). returns array of [lon,lat] (smoothed) or null */
  N.path = function (lon0, lat0, lon1, lat1, maxNodes) {
    // 먼저 물가 길목을 꼼꼼히 따져 찾고, 없으면(자료가 거친 해협) 예전처럼 느슨하게 찾는다
    return finish(search(lon0, lat0, lon1, lat1, maxNodes, true, false, syncWork)) || finish(search(lon0, lat0, lon1, lat1, maxNodes, false, false, syncWork));
  };
  N.TIGHT = -0.2;   // 배가 실제로 들어가는 물의 경계
  /** 배가 길목에 걸렸을 때 다시 찾는 뱃길: 모든 길목이 배가 다니는 물로 이어진 길을 먼저, 없으면 N.path.
      첫 걸음도 배 자리에서 곧게 물로 닿는 칸에서 시작한다 (작은 만 안에 갇혀 뭍 너머 칸으로 붙지 않게) */
  N.pathTight = function (lon0, lat0, lon1, lat1, maxNodes, only) {
    if (!only) return N.seaPath(lon0, lat0, lon1, lat1, maxNodes);
    return finish(search(lon0, lat0, lon1, lat1, maxNodes, true, true, syncWork));
  };
  /** 뱃길의 길이 (°) */
  N.length = function (p) { var L = 0; for (var i = 1; p && i < p.length; i++) L += Math.hypot(G.Geo.wrapLon(p[i][0] - p[i - 1][0]), p[i][1] - p[i - 1][1]); return L; };
  /** 경로를 거꾸로 뒤집되, 첫 점의 경도 틀(±360)에 맞춘다.
      물가의 시작점 때문에 한쪽 방향에서만 길을 못 찾는 일이 있어, 엄격한 뱃길은 양방향으로 찾아 본다. */
  function reversePath(p, lon0) {
    p = p.slice().reverse();
    if (!p.length) return p;
    p[0] = [lon0, p[0][1]];
    return unwrap(p);
  }
  /** 자동항해의 뱃길: 배가 실제로 지나갈 수 있는 물로만 이어진 길을 우선한다.
      느슨한 길은 지도 자료의 가느다란 틈(파나마 지협 등)을 뱃길로 잘못 볼 수 있으므로,
      엄격한 길이 한 방향에서만 찾아지면 반대 방향의 길을 뒤집어 쓴다. 둘 다 없을 때만 N.path로 물러난다. */
  N.seaPath = function (lon0, lat0, lon1, lat1, maxNodes) {
    return finish(seaSteps(lon0, lat0, lon1, lat1, maxNodes, syncWork));
  };
  function* seaSteps(lon0, lat0, lon1, lat1, maxNodes, work) {
    if (G.Geo.inPackLatitudes(lat0) && G.Geo.seaIce(lon0, lat0)) return null;
    if (!G.Geo.isSea(lon1, lat1, -N.TIGHT)) {
      var shore = N.nearestSea(lon1, lat1, 60, N.component(lon0, lat0), true);
      if (!shore) return null;
      lon1 = shore[0]; lat1 = shore[1];
    }
    var b = yield* search(lon0, lat0, lon1, lat1, maxNodes, true, true, work);
    if (!b) {
      var back = yield* search(lon1, lat1, lon0, lat0, maxNodes, true, true, work);
      if (back) b = reversePath(back, lon0);
    }
    var path = b || (yield* search(lon0, lat0, lon1, lat1, maxNodes, true, false, work)) || (yield* search(lon0, lat0, lon1, lat1, maxNodes, false, false, work));
    if (!path || !path.length) return null;
    // 성문·육지 단서를 눌렀을 때는 물가까지만 간다. 물 위의 부두와 배 자리는 정확히 잇는다.
    var start = [lon0, lat0], end = [lon1, lat1];
    var pts = path.concat([end]);
    var out = [start];
    for (var i = 0; i < pts.length; i++) {
      yield;
      var a = out[out.length - 1], p = pts[i];
      if (G.Geo.dist(a[0], a[1], p[0], p[1]) < 1e-8) continue;
      if (!G.Geo.isSea(p[0], p[1], -N.TIGHT) && i < pts.length - 1) continue;
      if (N.clear(a, p)) { out.push(p); continue; }
      var bend = yield* coastDetour(a, p);
      if (!bend) return null;
      out = out.concat(bend.slice(1));
    }
    if (out.length === 1) out.push(start.slice());
    return unwrap(out);
  }

  // 큰 격자 한 칸 사이에 섬이나 굽은 만이 숨은 경우 그 구간만 작은 격자로 돌아간다.
  // 실제 함대가 통과하는 선분만 잇는다. 물길이 끊긴 호수나 지협은 건너뛰지 않는다.
  function* coastDetour(a, b) {
    var dx = G.Geo.wrapLon(b[0] - a[0]), dy = b[1] - a[1];
    if (Math.hypot(dx, dy) > 8 / RES || !N.clear(a, a) || !N.clear(b, b)) return null;
    var step = 1 / (8 * RES), pad = 3 / RES;
    var x0 = Math.floor((Math.min(0, dx) - pad) / step), y0 = Math.floor((Math.min(0, dy) - pad) / step);
    var w = Math.ceil((Math.max(0, dx) + pad) / step) - x0 + 1, h = Math.ceil((Math.max(0, dy) + pad) / step) - y0 + 1;
    var parent = new Int32Array(w * h), queue = new Heap(), start = -y0 * w - x0;
    parent[start] = -1; queue.push(0, start);
    function point(i) { return [a[0] + (x0 + i % w) * step, a[1] + (y0 + Math.floor(i / w)) * step]; }
    while (queue.size()) {
      yield;
      var cur = queue.pop(), p = point(cur);
      if (G.Geo.dist(p[0], p[1], b[0], b[1]) <= 1 / RES && N.clear(p, b)) {
        var path = [b];
        for (var n = cur; n !== start; n = parent[n] - 1) path.push(point(n));
        path.push(a);
        return yield* smooth(unwrap(path.reverse()));
      }
      for (var j = -1; j <= 1; j++) for (var k = -1; k <= 1; k++) {
        var x = cur % w + k, y = Math.floor(cur / w) + j, next = y * w + x;
        if (x < 0 || y < 0 || x >= w || y >= h || parent[next]) continue;
        var q = point(next);
        if (!N.clear(p, q)) continue;
        parent[next] = cur + 1;
        queue.push(G.Geo.dist(q[0], q[1], b[0], b[1]), next);
      }
    }
    return null;
  }
  function* search(lon0, lat0, lon1, lat1, maxNodes, strict, tight, work) {
    N.init();
    if (!work.stamp) {
      var size = GW * GH;
      work.score = new Float32Array(size); work.came = new Int32Array(size);
      work.stamp = new Uint32Array(size); work.closed = new Uint32Array(size); work.serial = 0;
    }
    var gScore = work.score, came = work.came, stamp = work.stamp, closed = work.closed, curStamp = ++work.serial;
    var s = cellOf(lon0, lat0), t = cellOf(lon1, lat1);
    var si = s[1] * GW + s[0], ti = t[1] * GW + t[0];
    var s0 = null;
    var polarStart = polarCell(si);
    if (polarStart && G.Geo.seaIce(lon0, lat0)) return null;
    if (tight || polarStart) { var rc = reachCell(lon0, lat0, 3); if (rc) { si = rc[1]; s = [si % GW, (si - si % GW) / GW]; } else return null; }
    else if (!waterCell(si)) { s0 = N.nearestSea(lon0, lat0, 8, 0, true); if (!s0) return null; s = cellOf(s0[0], s0[1]); si = s[1] * GW + s[0]; }
    if (tight) {
      var endCell = reachCell(lon1, lat1, 3, comp[si]);
      if (!endCell) return null;
      ti = endCell[1]; t = [ti % GW, Math.floor(ti / GW)];
    } else if (!waterCell(ti) || comp[ti] !== comp[si]) { var ns = N.nearestSea(lon1, lat1, 60, comp[si], true); if (!ns) return null; t = cellOf(ns[0], ns[1]); ti = t[1] * GW + t[0]; lon1 = ns[0]; lat1 = ns[1]; }
    var polarEnd = polarCell(ti), end = polarEnd && repPoint(ti);
    if (end && (!G.Geo.isSea(lon1, lat1, .2) || !wetLine(lon1, lat1, end, -.2))) { lon1 = end[0]; lat1 = end[1]; }
    var tx = t[0], ty = t[1];
    if (isolatedEnd(ti, si, strict, tight)) return null;
    function h(x, y) { var dx = Math.abs(x - tx); if (dx > GW / 2) dx = GW - dx; var dy = Math.abs(y - ty); return (dx + dy) + (1.4142 - 2) * Math.min(dx, dy); }
    var open = new Heap();
    stamp[si] = curStamp; gScore[si] = 0; came[si] = -1;
    open.push(h(s[0], s[1]), si);
    var n = 0, found = false, mx = maxNodes || GW * GH;
    while (open.size()) {
      var cur = open.pop();
      if (closed[cur] === curStamp) continue;
      closed[cur] = curStamp;
      if (cur === ti) { found = true; break; }
      if (++n > mx) break;
      if (work !== syncWork && n % G.FX.loop.routeNodeBatch === 0) yield;
      var cx = cur % GW, cy = (cur - cx) / GW, g0 = gScore[cur];
      for (var k = 0; k < 8; k++) {
        var ni = neighbor(cur, cx, cy, k, strict, tight);
        if (ni < 0) continue;
        var nx = ni % GW, ny = cy + DY[k];
        // 물가 칸(1)은 조금 비싸게: 되도록 트인 바다로 간다
        var ng = g0 + DC[k] * (pass[ni] === 1 ? N.COAST : 1);
        if (closed[ni] === curStamp || (stamp[ni] === curStamp && ng >= gScore[ni])) continue;
        stamp[ni] = curStamp; gScore[ni] = ng; came[ni] = cur;
        open.push(ng + h(nx, ny) * N.HW, ni);
      }
    }
    if (!found) return null;
    var cells = [];
    for (var c = ti; c !== -1; c = came[c]) cells.push(c);
    cells.reverse();
    var pts = cells.map(repPoint);
    // 양 끝의 실제 배·부두에서 그물의 대표점까지도 항로의 일부다.
    if (tight || polarStart) pts.unshift([lon0, lat0]); else pts[0] = [lon0, lat0];
    if (tight || polarEnd) pts.push([lon1, lat1]); else pts[pts.length - 1] = [lon1, lat1];
    // 배가 칸 밖(얕은 물가)에 있어 가까운 칸으로 붙였는데 곧게 닿지 않으면, 그 칸의 대표점을 먼저 들르게 한다
    if (!polarStart && s0 && (tight || !wetLine(lon0, lat0, cells.length > 1 ? repPoint(cells[1]) : [lon1, lat1]))) pts.splice(1, 0, s0);
    return yield* viaChannelSteps(yield* smooth(unwrap(pts)));
  }
  /** 칸(0.25°)보다 좁은 뱃길 수로(G.Geo.CHANNELS — 트리니다드의 원숭이 입·뱀의 입 같은 해협)를 지나는 토막은 수로의 꺾은선을 따라가게 고친다.
      뭍을 가로지르는 토막이 수로 가까이를 지나면, 앞 점 → 수로 (가까운 끝부터) → 뒤 점으로 바꿔 보고 모든 토막이 트였으면 그 길로 */
  function viaChannels(pts) { return finish(viaChannelSteps(pts)); }
  function* viaChannelSteps(pts) {
    var CH = G.Geo.CHANNELS; if (!CH || !CH.length || !pts || pts.length < 2) return pts;
    var out = [pts[0]];
    for (var i = 1; i < pts.length; i++) {
      yield;
      var a = out[out.length - 1], b = pts[i];
      if (!N.clear(a, b)) {
        var best = null, bl = 1e9;
        for (var k = 0; k < CH.length; k++) {
          var c = CH[k], p0 = c.pts[0], p1 = c.pts[c.pts.length - 1];
          var cx = (p0[0] + p1[0]) / 2, cy = (p0[1] + p1[1]) / 2, off = a[0] + G.Geo.wrapLon(cx - a[0]) - cx;   // 뱃길 경도 틀(±360)에 맞춘다
          if (segDist(a, b, [cx + off, cy]) > 0.8) continue;
          var seq = c.pts.map(function (q) { return [q[0] + off, q[1]]; });
          var dA0 = Math.hypot(seq[0][0] - a[0], seq[0][1] - a[1]), dA1 = Math.hypot(seq[seq.length - 1][0] - a[0], seq[seq.length - 1][1] - a[1]);
          if (dA1 < dA0) seq.reverse();
          var cand = [a].concat(seq, [b]), ok = true, len = 0;
          for (var j = 1; j < cand.length && ok; j++) { if (!clearM(cand[j - 1], cand[j], 0.2)) ok = false; len += Math.hypot(cand[j][0] - cand[j - 1][0], cand[j][1] - cand[j - 1][1]); }
          if (ok && len < bl) { bl = len; best = seq; }
        }
        if (best) for (var q = 0; q < best.length; q++) out.push(best[q]);
      }
      out.push(b);
    }
    return out;
  }
  /** 배가 나아가는 물(sdf < −m)로 곧게 이어지는가 — 양 끝 0.03°는 너그럽게 (뱃길 점이 얕은 물가에 붙어 있을 수 있다) */
  function clearM(a, b, m) {
    var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy), n = Math.max(2, Math.ceil(len / 0.01));
    for (var i = 1; i < n; i++) { var t = i / n, d = t * len; if (d < 0.03 || len - d < 0.03) continue; if (!G.Geo.isSea(a[0] + dx * t, a[1] + dy * t, m)) return false; }
    return true;
  }
  function segDist(a, b, p) {
    var vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2)) : 0;
    return Math.hypot(p[0] - (a[0] + vx * t), p[1] - (a[1] + vy * t));
  }
  N.viaChannels = viaChannels;
  /** make longitudes continuous along the path (no jumps of 360) */
  function unwrap(pts) {
    for (var i = 1; i < pts.length; i++) {
      var d = pts[i][0] - pts[i - 1][0];
      if (d > 180) pts[i][0] -= 360; else if (d < -180) pts[i][0] += 360;
    }
    return pts;
  }
  N.clear = function (a, b) {
    var dx = G.Geo.wrapLon(b[0] - a[0]), dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy), n = Math.max(1, Math.ceil(len / 0.02));
    for (var i = 0; i <= n; i++) { var t = i / n; if (!G.Geo.isSea(a[0] + dx * t, a[1] + dy * t, -N.TIGHT)) return false; }
    return true;
  };
  N.smooth = function (pts) { return finish(smooth(pts)); };
  function* smooth(pts) {
    if (pts.length <= 2) return pts;
    var out = [pts[0]], i = 0;
    while (i < pts.length - 1) {
      var j = Math.min(pts.length - 1, i + 60);
      while (j > i + 1) {
        yield;
        if (N.clear(pts[i], pts[j])) break;
        j--;
      }
      out.push(pts[j]); i = j;
    }
    return out;
  }
  // 좁은 강은 전 세계의 거친 격자 대신 공유 꺾은선으로 연결한다. 기존 바닷길 탐색은 보존한다.
  var seaOriginal = {path:N.path,pathTight:N.pathTight,seaPath:N.seaPath,clear:N.clear,nearestSea:N.nearestSea};
  // 탐험가의 정해진 길은 N.path와 같은 순서로 찾는다. 자동항해 전용 역방향 탐색은 섞지 않는다.
  N.pathSteps = function* (from,to,maxNodes) {
    var work=spareWork||{};
    spareWork=null;
    function* ocean(a,b,c,d){return yield* seaSteps(a,b,c,d,null,work);}
    try{
      if(G.Hydro&&G.Hydro.ready){
        var river=yield* G.Hydro.pathSteps(from,to,ocean,null,{});
        if(river!==undefined)return river;
      }
      var path=yield* search(from[0],from[1],to[0],to[1],maxNodes,true,false,work);
      return path || (yield* search(from[0],from[1],to[0],to[1],maxNodes,false,false,work));
    }finally{spareWork=work;}
  };
  /* N.seaPath와 같은 길을 조금씩 나눠 찾는다 (뒤에서 미리 재 두는 뱃길 길이 — js/core/rules.js R.routeWarm).
     강·호수 길(G.Hydro)을 먼저 보고 없으면 바다 격자를 찾는 차례와 식이 아래 N.seaPath와 같아 결과도 같다. */
  N.seaPathSteps = function* (lon0, lat0, lon1, lat1, maxNodes) {
    var work = spareWork || {};
    spareWork = null;
    function* ocean(a, b, c, d) { return yield* seaSteps(a, b, c, d, null, work); }
    try {
      if (G.Hydro && G.Hydro.ready) {
        var river = yield* G.Hydro.pathSteps([lon0, lat0], [lon1, lat1], ocean, null, {});
        if (river !== undefined) return river;
      }
      return yield* seaSteps(lon0, lat0, lon1, lat1, maxNodes, work);
    } finally { spareWork = work; }
  };
  // 화면에서 고른 목적지까지 짧은 길은 그 자리에서 끝낸다.
  N.planSeaRoute = function (from, to, current, apply) {
    var work = spareWork || {}, status = { reason: null };
    spareWork = null;
    function* ocean(a, b, c, d) { return yield* seaSteps(a, b, c, d, null, work); }
    function* route() {
      if (G.Hydro && G.Hydro.ready) {
        var path = yield* G.Hydro.pathSteps(from, to, ocean, null, status);
        if (path !== undefined) return path;
      }
      return yield* ocean(from[0], from[1], to[0], to[1]);
    }
    var steps = route();
    function slice() {
      if (!current()) { spareWork = work; return false; }
      var until = performance.now() + G.FX.loop.workBudgetMs, part;
      do {
        part = steps.next();
        if (part.done) {
          spareWork = work;
          if (G.Hydro) G.Hydro.lastReason = status.reason;
          return apply(part.value, status.reason);
        }
      } while (performance.now() < until);
      // 연속 타이머의 최소 지연 없이도 브라우저가 입력·다음 화면을 처리할 기회를 준다.
      if (window.scheduler && window.scheduler.postTask) return window.scheduler.postTask(slice, { priority: 'background' });
      return new Promise(function (resolve) { setTimeout(resolve, 0); }).then(slice);
    }
    return slice();
  };
  var riverRouting=false;
  ['path','pathTight','seaPath'].forEach(function(name){
    N[name]=function(lon0,lat0,lon1,lat1){
      if(!G.Hydro||!G.Hydro.ready||riverRouting)return seaOriginal[name].apply(N,arguments);
      riverRouting=true;var result;
      try{result=G.Hydro.path([lon0,lat0],[lon1,lat1],function(a,b,c,d){return seaOriginal.seaPath(a,b,c,d);});
        if(result===undefined)result=seaOriginal[name].apply(N,arguments);
      }finally{riverRouting=false;}
      return result;
    };
  });
  N.clear=function(a,b){return G.Hydro&&G.Hydro.ready?G.Hydro.clear(a,b,G.Hydro.fleetProfile()):seaOriginal.clear(a,b);};
  N.nearestSea=function(lon,lat){
    if(G.Hydro&&G.Hydro.ready){var q=G.Hydro.at(lon,lat);if(q&&G.Hydro.isWater(q,lon,lat)&&G.Hydro.canSail(lon,lat))return [lon,lat];}
    return seaOriginal.nearestSea.apply(N,arguments);
  };
})(window.G = window.G || {});
