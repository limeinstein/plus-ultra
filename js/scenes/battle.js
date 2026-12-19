/* Naval battle: real-time tactical broadsides and boarding on the open sea. */
(function (G) {
  'use strict';
  var viewport = G.Viewport;
  var U = G.U, UI = G.UI, R = G.R, A = G.Art;
  var B = {};
  G.Scenes.battle = B;
  var st = null, battleState = null;
  function S() { return G.Game.state; }
  var SCALE = 1;           // px per battle unit
  var ARENA = G.BALANCE.navalField.radius; // 전장 반지름. 옛 해전 저장은 원래 범위를 복원한다.
  /* 양쪽 함대 교전 보기·기함 확대·전장 전체·해도에서 고른 위치 보기. label은 이름표의 화면 크기. */
  function VIEW() { return G.FX.battleView; }
  function labelK() { return VIEW().label / ((st && st.vz) || 1); }
  /** 위에서 내려다본 배의 위아래 반높이 — 옆으로 누운 배는 낮고 세로로 선 배는 높다 (이름표가 이웃 배에 붙어 보이지 않게) */
  function halfH(b) { var h = b.heading || 0; return (Math.abs(Math.sin(h)) * 0.5 + Math.abs(Math.cos(h)) * 0.17) * (b.len || 90); }
  // 전장 900px를 세계 지도 1도에 대응시킨다. 섬·해안은 실제 위치를 쓰되 전술 화면에서 읽히도록 조금 압축해 보인다.
  var GEO_SCALE = 900;

  function geoAt(x, y) {
    if (!st || !st.center) return [0, 0];
    return [G.Geo.wrapLon(st.center.lon + x / GEO_SCALE), st.center.lat - y / GEO_SCALE];
  }
  function shorePad(b) {
    // 해안에서 띄우는 거리 — 예전에는 선체 길이의 반(len×0.42)만큼 띄워, 배 폭보다 넓은 좁은 물길도 큰 배는 지나가지 못하고 벽에 걸렸다 (2026-10-18).
    // 이제 선체 폭에 맞춘다 (len × BFX.hullPad, 기본 0.22). 시작 자리는 startBlocked가 둘레를 더 본다
    var px = b ? Math.max(16, b.len * ((BFX && BFX.hullPad) || 0.22)) : 12;
    return Math.max(0.2, px / GEO_SCALE * (G.Geo.TEX_PER_DEG || 11.38));
  }
  /** 선체 폭만큼 여유를 둔 뭍·섬·빙산 충돌. true면 그 자리로 갈 수 없다. */
  function terrainBlocked(x, y, b) {
    if (!st || !G.Geo || !G.Geo.sdf || !G.Geo.ready) return false;
    if (st.npc && st.npc.lake) return false;   // 호수의 큰 싸움: 막힘 없는 물 (js/systems/aztec.js)
    var ll = geoAt(x, y);
    return G.Geo.sdf(ll[0], ll[1]) > -shorePad(b) || (G.Geo.berg && G.Geo.berg(ll[0], ll[1]));
  }
  function terrainInfo() {
    var out = { hasLand: false, samples: 0, blocked: 0, scale: GEO_SCALE };
    if (!G.Geo || !G.Geo.ready) return out;
    for (var y = -ARENA; y <= ARENA; y += 130) for (var x = -ARENA; x <= ARENA; x += 130) {
      if (x * x + y * y > ARENA * ARENA * 1.08) continue;
      out.samples++;
      if (terrainBlocked(x, y, null)) { out.blocked++; out.hasLand = true; }
    }
    return out;
  }
  /** 시작 자리를 고를 때는 해안에서 조금 더 떨어뜨린다 (첫 화면에서 배가 해안에 얹혀 보이지 않게) */
  function startBlocked(x, y, b) {
    if (terrainBlocked(x, y, b)) return true;
    var r = b ? b.len * 0.35 : 0;
    for (var i = 0; i < 6 && r; i++) { var a = i / 6 * Math.PI * 2; if (terrainBlocked(x + Math.cos(a) * r, y + Math.sin(a) * r, b)) return true; }
    return false;
  }
  function sepOK(px, py, b, placed) {
    return !(placed || []).some(function (o) { return Math.hypot(o.x - px, o.y - py) < Math.max(55, (o.len + b.len) * 0.42); });
  }
  /** 조우 지점과 이어진 물만 고른다. 반도 양쪽의 바다를 서로 다른 시작 구역으로 본다. */
  function startingWater() {
    if (!G.Geo || !G.Geo.ready || !G.Geo.sdf || st.npc.lake) return null;
    var C = NAV.cell, W = Math.ceil(ARENA * 2 / C), limit = ARENA - G.BALANCE.navalField.startMargin;
    var ref = { len: Math.max.apply(null, st.ships.map(function (b) { return b.len; })) };
    // 0 미확인, -1 막힘, 1 물, 2 조우 지점에서 닿은 물. 첫 배치에 필요한 곳까지만 넓힌다.
    var cells = new Int8Array(W * W);
    function point(k) { return [-ARENA + (k % W + 0.5) * C, -ARENA + (Math.floor(k / W) + 0.5) * C]; }
    function open(k) {
      if (!cells[k]) {
        var p = point(k);
        cells[k] = Math.hypot(p[0], p[1]) <= limit && !terrainBlocked(p[0], p[1], ref) ? 1 : -1;
      }
      return cells[k] > 0;
    }
    // 가운데가 격자 경계라면 예전의 행 순서에서 먼저 만나던 칸이 우선이다.
    var seed = (Math.ceil(ARENA / C) - 1) * (W + 1);
    if (!open(seed)) {
      var nearest = Infinity; seed = -1;
      for (var k = 0; k < cells.length; k++) {
        var p = point(k), distance = Math.hypot(p[0], p[1]);
        if (distance < nearest && open(k)) { nearest = distance; seed = k; }
      }
      if (seed < 0) return null;
    }
    var queue = [seed], next = 0, points, probe = { len: ref.len };
    cells[seed] = 2;
    function visit(k) {
      if (cells[k] === 2 || !open(k)) return;
      var b = point(k);
      // 격자 사이의 얇은 육지나 선체보다 좁은 물길도 건너지 않는다.
      if (!lineClear(probe, b[0], b[1])) return;
      cells[k] = 2; queue.push(k);
    }
    function expand(goal) {
      while (next < queue.length && cells[goal] !== 2) {
        var at = queue[next++], a = point(at), x = at % W;
        probe.x = a[0]; probe.y = a[1];
        if (x + 1 < W) visit(at + 1);
        if (x > 0) visit(at - 1);
        if (at + W < cells.length) visit(at + W);
        if (at >= W) visit(at - W);
      }
    }
    return { get points() {
      // 좁은 해안에서 개별 배의 빈자리를 찾아야 할 때만 전체 물길이 필요하다.
      if (!points) { expand(-1); points = queue.map(point); }
      return points;
    }, contains: function (x, y) {
      var cx = Math.floor((x + ARENA) / C), cy = Math.floor((y + ARENA) / C);
      if (cx < 0 || cy < 0 || cx >= W || cy >= W) return false;
      var k = cy * W + cx;
      if (!open(k)) return false;
      expand(k);
      if (cells[k] !== 2) return false;
      var p = point(k);
      return lineClear({ x: x, y: y, len: ref.len }, p[0], p[1]);
    } };
  }
  function clearStart(x, y, b, placed, water) {
    function ok(px, py) { return (!water || water.contains(px, py)) && !startBlocked(px, py, b) && sepOK(px, py, b, placed); }
    if (ok(x, y)) return [x, y];
    for (var r = 45; r <= 1000; r += 45) for (var i = 0; i < 24; i++) {
      var a = i / 24 * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (Math.hypot(px, py) < ARENA - G.BALANCE.navalField.startMargin && ok(px, py)) return [px, py];
    }
    // 가까운 원 안에 자리가 없으면 같은 물길 전체에서 가장 가까운 빈자리를 찾는다.
    var best = null, nearest = Infinity;
    (water ? water.points : []).forEach(function (p) {
      var distance = Math.hypot(p[0] - x, p[1] - y);
      if (distance < nearest && ok(p[0], p[1])) { nearest = distance; best = p; }
    });
    return best || [x, y];
  }
  /** 두 함대 사이의 거리 (G.BALANCE.navalField): 호수의 큰 싸움·바다 괴물·달아나는 상선·그 밖 */
  function startSeparation() {
    var F = G.BALANCE.navalField, npc = st.npc || {};
    return npc.lake ? F.lakeSeparation : (npc.monster || npc.monsters) ? F.monsterSeparation : npc.kind === 'merchant' ? (F.merchantSeparation || F.separation) : F.separation;
  }
  /** 줄의 j번째 배가 설 옆자리(간격 단위): 가운데 → 오른쪽 → 왼쪽 → … (기함은 줄 가운데) */
  function slotLat(j, m) {
    var p = []; for (var i = 0; i < m; i++) p.push(i - (m - 1) / 2);
    p.sort(function (x, y) { return Math.abs(x) - Math.abs(y) || y - x; });
    return p[j];
  }
  /** 한 함대의 자리들: 가운데(cx,cy)에서 축 방향으로 간격의 반만큼 떨어져 축과 직각인 줄(가로대형)로 선다. 한 줄 perRow척, 넘치면 뒤에 엇갈린 둘째 줄 */
  function startSlots(list, sep, a, cx, cy, side) {
    var F = G.BALANCE.navalField, per = F.perRow, n = list.length, ux = Math.cos(a), uy = Math.sin(a), sgn = side === 'me' ? -1 : 1;
    var room = Math.max.apply(null, list.map(function (b) { return b.len; })) * 0.84 + 3 * (F.startJitter == null ? 14 : F.startJitter);   // 큰 배끼리도 흩뜨린 뒤에 겹치지 않게 (sepOK)
    var gap = Math.max(F.spacing || 170, room), rowGap = Math.max(F.rowGap || 170, room);
    return list.map(function (b, k) {
      var row = Math.floor(k / per), inRow = Math.min(per, n - row * per);
      var lat = slotLat(k - row * per, inRow) * gap + (row % 2 ? gap / 2 : 0), along = sgn * (sep / 2 + row * rowGap);
      return [cx + ux * along - uy * lat + b.jit[0], cy + uy * along + ux * lat + b.jit[1]];
    });
  }
  function slotsFit(list, pos, water, placed) {
    var lim = ARENA - G.BALANCE.navalField.startMargin;
    for (var i = 0; i < list.length; i++) {
      var b = list[i], p = pos[i];
      if (Math.hypot(p[0], p[1]) > lim || (water && !water.contains(p[0], p[1])) || startBlocked(p[0], p[1], b)) return false;
      for (var k = 0; k < placed.length; k++) if (Math.hypot(placed[k][0] - p[0], placed[k][1] - p[1]) < Math.max(55, (placed[k][2] + b.len) * 0.42)) return false;
      placed.push([p[0], p[1], b.len]);
    }
    return true;
  }
  /* 두 함대의 첫 자리 (2026-11-02 사용자 요청 「해전 시작 거리를 넓혀서 처음부터 백병전으로 안 들어가게, 균형 있게 적군·아군 배치」)
     · 두 함대를 가운데에서 같은 거리(간격의 반)만큼 떨어진 곳에 마주 세운다. 예전에는 해안에 걸린 함대만 통째로 옮겨 상대 코앞에 붙기도 했다.
     · 우리는 왼쪽(서쪽), 적은 오른쪽(동쪽) — 교전 보기 화면이 가로로 넓어 두 함대가 함께 보여도 배가 작아지지 않는다.
       해안이 막으면 간격은 그대로 두고 좌우를 바꾸거나 축을 15°씩 돌리거나 가운데를 옮긴다. 그래도 안 되면 간격을 조금씩 줄인다(minSeparation까지).
     · 조우 지점이 뭍에 둘린 작은 물(석호·좁은 만)이라 두 함대가 들어갈 수 없으면, 전장 안의 다른 넓은 물에서 — 두 함대 사이에 뭍이 없는 자리로 — 다시 찾는다.
       끝내 자리가 없으면 예전 방식(legacySettle). */
  function settleStartingShips() {
    var F = G.BALANCE.navalField, water = startingWater();
    var me = st.ships.filter(function (b) { return b.side === 'me'; }), en = st.ships.filter(function (b) { return b.side === 'en'; });
    if (!me.length || !en.length) { legacySettle(water); return; }
    var jit = F.startJitter == null ? 14 : F.startJitter;
    st.ships.forEach(function (b) { b.jit = [U.rf(-jit, jit), U.rf(-jit, jit)]; });
    var full = startSeparation(), a0 = 0, turns = [0, Math.PI], ref ={ len: Math.max.apply(null, st.ships.map(function (b) { return b.len; })) };
    for (var d = 1; d <= 6; d++) { var o = d * Math.PI / 12; turns.push(o, -o, Math.PI + o, Math.PI - o); }
    function search(wat, rMax, rStep, nAng, clear) {
      var found = null, tried = {};
      (F.sepSteps || [1]).forEach(function (k) {
        var sep = Math.round(Math.max(Math.min(full, F.minSeparation || full), full * k));
        if (found || tried[sep]) return; tried[sep] = 1;
        for (var ti = 0; ti < turns.length && !found; ti++) {
          var a = a0 + turns[ti], ux = Math.cos(a) * sep / 2, uy = Math.sin(a) * sep / 2;
          for (var r = 0; r <= rMax && !found; r += rStep) for (var ci = 0; ci < (r ? nAng : 1) && !found; ci++) {
            var ca = ci / nAng * Math.PI * 2, cx = Math.cos(ca) * r, cy = Math.sin(ca) * r;
            if (clear && !lineClear({ x: cx - ux, y: cy - uy, len: ref.len }, cx + ux, cy + uy)) continue;   // 두 함대 사이에 뭍이 없게
            var pm = startSlots(me, sep, a, cx, cy, 'me'), pe = startSlots(en, sep, a, cx, cy, 'en'), placed = [];
            if (slotsFit(me, pm, wat, placed) && slotsFit(en, pe, wat, placed)) found = { pm: pm, pe: pe, a: a, sep: sep };
          }
        }
      });
      return found;
    }
    var found = search(water, 1000, 125, 16, false) || (water ? search(null, 2400, 150, 24, true) : null);
    st.ships.forEach(function (b) { delete b.jit; });
    if (!found) { legacySettle(water); return; }
    me.forEach(function (b, i) { b.x = found.pm[i][0]; b.y = found.pm[i][1]; b.heading = found.a; });
    en.forEach(function (b, i) { b.x = found.pe[i][0]; b.y = found.pe[i][1]; b.heading = found.a + Math.PI; });
    st.startSep = found.sep;
  }
  /** 예전 방식: 진형째 옮긴다 — 한쪽 함대가 해안에 걸리면 그 함대 전체를 가장 가까운 열린 바다로 밀어 진형을 지킨다. 안 되면 한 척씩. */
  function legacySettle(water) {
    var placed = [];
    ['me', 'en'].forEach(function (side) {
      var grp = st.ships.filter(function (b) { return b.side === side; }), best = null;
      function fits(tx, ty) {
        for (var i = 0; i < grp.length; i++) {
          var b = grp[i], px = b.x + tx, py = b.y + ty;
          if (Math.hypot(px, py) > ARENA - G.BALANCE.navalField.startMargin || (water && !water.contains(px, py)) || startBlocked(px, py, b) || !sepOK(px, py, b, placed)) return false;
        }
        return true;
      }
      if (fits(0, 0)) best = [0, 0];
      for (var r = 45; !best && r <= 900; r += 45) for (var i = 0; i < 24 && !best; i++) {
        var a = i / 24 * Math.PI * 2; if (fits(Math.cos(a) * r, Math.sin(a) * r)) best = [Math.cos(a) * r, Math.sin(a) * r];
      }
      grp.forEach(function (b) {
        if (best) { b.x += best[0]; b.y += best[1]; }
        else { var p = clearStart(b.x, b.y, b, placed, water); b.x = p[0]; b.y = p[1]; }
        placed.push(b);
      });
    });
    // 진형을 옮겼으면 서로 마주 보게 뱃머리를 다시 맞춘다
    var me = st.ships.filter(function (b) { return b.side === 'me'; }), en = st.ships.filter(function (b) { return b.side === 'en'; });
    function mid(l) { return [U.sum(l, function (b) { return b.x; }) / Math.max(1, l.length), U.sum(l, function (b) { return b.y; }) / Math.max(1, l.length)]; }
    if (me.length && en.length) {
      var a = mid(me), e = mid(en);
      me.forEach(function (b) { b.heading = Math.atan2(e[1] - a[1], e[0] - a[0]); });
      en.forEach(function (b) { b.heading = Math.atan2(a[1] - e[1], a[0] - e[0]); });
    }
  }
  /** 육지로 들어간 이동을 되돌리고, 한 축이 열려 있으면 해안을 따라 미끄러지게 한다. */
  function resolveTerrain(b, ox, oy) {
    if (!terrainBlocked(b.x, b.y, b)) return false;
    var nx = b.x, ny = b.y, xOK = !terrainBlocked(nx, oy, b), yOK = !terrainBlocked(ox, ny, b);
    if (xOK && (!yOK || Math.abs(nx - ox) >= Math.abs(ny - oy))) { b.y = oy; b.vel[1] *= -0.08; b.vel[0] *= 0.62; }
    else if (yOK) { b.x = ox; b.vel[0] *= -0.08; b.vel[1] *= 0.62; }
    else { b.x = ox; b.y = oy; b.vel[0] *= -0.12; b.vel[1] *= -0.12; }
    b.spd *= 0.18;
    if (b.side === 'me' && b.flag && (!st.shoreWarn || st.t - st.shoreWarn > 2.5)) {
      st.shoreWarn = st.t;
      UI.toast(st.retreat ? '퇴각로가 육지에 막혔습니다! 해안을 돌아 열린 바다로 빠져나가십시오.' : '해안·섬에 진로가 막혔습니다.', 'anchor', 3000);
    }
    return true;
  }

  // ---------------------------------------------------------------- 해안 길찾기 (2026-10-18)
  /* 섬·곶 너머의 목표로 곧장 뱃머리를 들이밀다 해안에 붙어 멈추던 것(벽 걸림)을 막는다.
     · 목표까지 곧게 물로 이어지지 않으면 전장 격자(NAV.cell px)에서 A*로 물길을 찾아 그 굽이를 따라간다 (클릭 이동·공격 추격·적 AI 모두)
     · 그래도 한동안(NAV.stuckT 초) 거의 못 움직이면 열린 쪽으로 잠깐 비켜 간다 (detour) */
  var NAV = { cell: 36, probe: 18, stuckT: 0.8, stuckPx: 6, recheck: 0.35 };
  function lineClear(b, x1, y1) {
    var dx = x1 - b.x, dy = y1 - b.y, d = Math.hypot(dx, dy), n = Math.ceil(d / NAV.probe);
    for (var i = 1; i <= n; i++) if (terrainBlocked(b.x + dx * i / n, b.y + dy * i / n, b)) return false;
    return true;
  }
  function navGrid(len) {
    len = len || 90;
    if (!st.nav) st.nav = {};
    if (st.nav[len]) return st.nav[len];
    var C = NAV.cell, R0 = ARENA + 320, W = Math.ceil(R0 * 2 / C);
    return st.nav[len] = { W: W, R0: R0, C: C, len: len, free: new Int8Array(W * W) };
  }
  // 명령을 받은 순간 모든 칸을 훑지 않고, 길찾기가 방문한 칸만 선체 폭별로 기억한다.
  function navFree(N, x, y) {
    var i = y * N.W + x;
    if (!N.free[i]) N.free[i] = terrainBlocked(-N.R0 + (x + .5) * N.C, -N.R0 + (y + .5) * N.C, N) ? -1 : 1;
    return N.free[i] > 0;
  }
  function navCell(N, x, y) { return [U.clamp(Math.floor((x + N.R0) / N.C), 0, N.W - 1), U.clamp(Math.floor((y + N.R0) / N.C), 0, N.W - 1)]; }
  function nearFree(N, c) {
    if (navFree(N, c[0], c[1])) return c;
    for (var r = 1; r < 8; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      var x = c[0] + dx, y = c[1] + dy; if (x < 0 || y < 0 || x >= N.W || y >= N.W) continue;
      if (navFree(N, x, y)) return [x, y];
    }
    return null;
  }
  /** 격자 A* — 배 자리에서 목표까지의 굽이 [[x,y]…] (못 찾으면 null) */
  function navPath(b, gx, gy, retreatFrom) {
    var N = navGrid(retreatFrom && b.len), W = N.W, s0 = nearFree(N, navCell(N, b.x, b.y));
    var t0 = retreatFrom ? null : nearFree(N, navCell(N, gx, gy));
    if (!s0 || (!retreatFrom && !t0)) return null;
    var si = s0[1] * W + s0[0], ti = t0 ? t0[1] * W + t0[0] : -1, g = new Float32Array(W * W), came = new Int32Array(W * W), seen = new Uint8Array(W * W);
    var shore = G.BALANCE.navalField.escapeClearance, probe = { len: b.len };
    var separation = retreatFrom ? Math.max(N.C, Math.hypot(b.x - retreatFrom.x, b.y - retreatFrom.y)) : 0;
    for (var k = 0; k < g.length; k++) g[k] = 1e9;
    g[si] = 0; came[si] = -1;
    // 작은 이진 힙 (열린 칸)
    var hk = [], hv = [];
    function hpush(key, v) { var i = hk.length; hk.push(key); hv.push(v); while (i > 0) { var p = (i - 1) >> 1; if (hk[p] <= key) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = key; hv[i] = v; }
    function hpop() { var top = hv[0], lk = hk.pop(), lv = hv.pop(), n = hk.length; if (n) { var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i, mk = lk; if (l < n && hk[l] < mk) { m = l; mk = hk[l]; } if (r < n && hk[r] < mk) { m = r; mk = hk[r]; } if (m === i) break; hk[i] = hk[m]; hv[i] = hv[m]; i = m; } hk[i] = lk; hv[i] = lv; } return top; }
    hpush(0, si);
    var DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DC = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414], found = false, guard = 0;
    while (hk.length && guard++ < 60000) {
      var cur = hpop();
      if (seen[cur]) continue; seen[cur] = 1;
      if (cur === ti) { found = true; break; }
      var cx = cur % W, cy = (cur - cx) / W;
      if (retreatFrom) {
        probe.x = -N.R0 + (cx + 0.5) * N.C; probe.y = -N.R0 + (cy + 0.5) * N.C;
        var radial = Math.hypot(probe.x, probe.y);
        if (radial >= ARENA - N.C) {
          // 원 안에서 가장자리와 그 너머까지 선체 폭으로 이어진 물을 찾는다.
          var kOut = (ARENA + shore + N.C) / radial;
          gx = probe.x * kOut; gy = probe.y * kOut;
          if (lineClear(probe, gx, gy)) { ti = cur; found = true; break; }
        }
      }
      for (var d = 0; d < 8; d++) {
        var nx = cx + DX[d], ny = cy + DY[d]; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
        var ni = ny * W + nx; if (seen[ni] || !navFree(N, nx, ny)) continue;
        if (d >= 4 && (!navFree(N, nx, cy) || !navFree(N, cx, ny))) continue;
        var cost = DC[d], remaining;
        if (retreatFrom) {
          var wx = -N.R0 + (nx + 0.5) * N.C, wy = -N.R0 + (ny + 0.5) * N.C;
          var radius = Math.hypot(wx, wy);
          if (radius > ARENA) continue;
          // 같은 길이면 적에게 다가가기보다 현재 간격을 유지하는 물길을 먼저 고른다.
          cost *= 1 + Math.max(0, 1 - Math.hypot(wx - retreatFrom.x, wy - retreatFrom.y) / separation);
          remaining = Math.max(0, (ARENA - radius) / N.C - 1);
        } else remaining = Math.hypot(nx - t0[0], ny - t0[1]);
        var ng = g[cur] + cost; if (ng >= g[ni]) continue;
        if (retreatFrom && !lineClear(probe, wx, wy)) continue;
        g[ni] = ng; came[ni] = cur;
        hpush(ng + remaining, ni);
      }
    }
    if (!found) return null;
    var pts = [];
    for (var c = ti; c !== -1; c = came[c]) { var x = c % W; pts.push([-N.R0 + (x + 0.5) * N.C, -N.R0 + ((c - x) / W + 0.5) * N.C]); }
    pts.reverse(); pts.push([gx, gy]);
    return pts;
  }
  /** 이번 걸음에 향할 곳: 목표까지 곧게 트였으면 목표, 아니면 물길의 다음 굽이 */
  function navGoal(b, goal) {
    if (b.detour && st.t < b.detour.until) return [b.x + Math.cos(b.detour.a) * 200, b.y + Math.sin(b.detour.a) * 200];
    b.detour = null;
    if (!st.terrain || !st.terrain.hasLand) return goal;
    if (st.t >= (b.navT || 0)) { b.navT = st.t + NAV.recheck; b.navOpen = lineClear(b, goal[0], goal[1]); }
    if (b.navOpen) { b.route = null; return goal; }
    var r = b.route;
    if (!r || Math.hypot(r.gx - goal[0], r.gy - goal[1]) > 120 || st.t - r.t > 4) {
      var pts = navPath(b, goal[0], goal[1]);
      r = b.route = pts ? { gx: goal[0], gy: goal[1], pts: pts, i: 0, t: st.t } : null;
      if (!r) return goal;
    }
    return nextWaypoint(b, r);
  }
  function nextWaypoint(b, r, retreat) {
    while (r.i < r.pts.length - 1 && ((!retreat && Math.hypot(r.pts[r.i][0] - b.x, r.pts[r.i][1] - b.y) < 45) || lineClear(b, r.pts[r.i + 1][0], r.pts[r.i + 1][1]))) r.i++;
    return r.pts[r.i];
  }
  function escapePath(b, foe) {
    var away = Math.atan2(b.y - foe.y, b.x - foe.x), field = G.BALANCE.navalField;
    var beyond = 1 + field.escapeClearance / ARENA, steps = field.escapeFanSteps;
    // 먼저 적 반대편, 이어 양옆의 열린 바다를 살핀다. 모두 막히면 굽은 물길을 찾는다.
    for (var i = 0; i <= 2 * steps; i++) {
      var offset = Math.ceil(i / 2) * Math.PI / (2 * steps);
      var a = away + (i % 2 ? offset : -offset), ux = Math.cos(a), uy = Math.sin(a);
      var dot = b.x * ux + b.y * uy, reach = Math.sqrt(Math.max(0, dot * dot + ARENA * ARENA - b.x * b.x - b.y * b.y)) - dot;
      var goal = [(b.x + reach * ux) * beyond, (b.y + reach * uy) * beyond];
      if (!st.terrain.hasLand || lineClear(b, goal[0], goal[1])) return [goal];
    }
    return navPath(b, 0, 0, foe);
  }
  function retreatGoal(b, foe) {
    if (b.detour && st.t < b.detour.until) return [b.x + Math.cos(b.detour.a) * 200, b.y + Math.sin(b.detour.a) * 200];
    if (!b.escapeRoute) {
      var points = escapePath(b, foe);
      b.escapeRoute = { pts: points || [], i: 0 };
      if (!points && b === st.myFlag) UI.toast('퇴각로가 육지에 막혔습니다! 해안을 돌아 열린 바다로 빠져나가십시오.', 'anchor');
    }
    return b.escapeRoute.pts.length ? nextWaypoint(b, b.escapeRoute, true) : null;
  }
  /** 한동안 거의 못 움직였으면(해안에 붙음) 열린 쪽으로 잠깐 비켜 간다 */
  function unstick(b, want, moving, dt) {
    if (!moving) { b.stk = null; return; }
    if (!b.stk) b.stk = { x: b.x, y: b.y, t: 0, n: 0 };
    b.stk.t += dt;
    if (b.stk.t < NAV.stuckT) return;
    var moved = Math.hypot(b.x - b.stk.x, b.y - b.stk.y);
    if (moved < NAV.stuckPx) {
      b.stk.n++;
      var best = null;
      for (var k = 1; k <= 16 && best == null; k++) {
        var off = Math.ceil(k / 2) * (Math.PI / 8) * (k % 2 ? 1 : -1) * (b.stk.n % 2 ? 1 : -1), a = want + off;
        if (!terrainBlocked(b.x + Math.cos(a) * 40, b.y + Math.sin(a) * 40, b) && !terrainBlocked(b.x + Math.cos(a) * 80, b.y + Math.sin(a) * 80, b)) best = a;
      }
      if (best != null) { b.detour = { a: best, until: st.t + 0.9 + Math.min(1.5, b.stk.n * 0.3) }; b.route = null; b.escapeRoute = null; b.navT = 0; }
      if (b.stk.n > 0 && b.heading != null && best == null) b.heading += Math.PI / 2;   // 사방이 막혔으면 뱃머리를 돌려 본다
    } else b.stk.n = 0;
    b.stk.x = b.x; b.stk.y = b.y; b.stk.t = 0;
  }

  // ---------------------------------------------------------------- setup
  /** 이야기 모드와 사건 해전에서는 적 제독이 전장을 떠나면 진행이 막힌다. */
  function enemyFlagMustStay(npc) {
    if (npc.storyBattle || (G.Story && G.Story.isCampaign())) return true;
    if (npc.great || npc.tut || npc.olympianTrial || npc.boss || npc.princess || npc.lairChief ||
        npc.court || npc.co || npc.quarry || npc.tip || npc.chaser || npc.exp || npc.hunt || npc.war) return true;
    // 평소 마주치는 함대도 현재 의뢰의 목표이거나 구출 사건의 상대일 수 있다.
    if (npc.kind !== 'pirate') return !!(G.Court && G.Court.lawful(npc));
    if (npc.cap || (G.Escort && G.Escort.ship()) || (G.Napoleon && G.Napoleon.battlePending(npc))) return true;
    var task = G.Court && G.Court.task();
    return !!(task && task.kind === 'pirates' && task.got < task.n) ||
      (S().quests || []).some(function (q) { return q.kind === 'pirate' && (q.got || 0) < q.qty; });
  }

  function enemyFleet(npc) {
    if (npc.monsters && G.SeaMonsters) return npc.monsters.map(function (m) { return G.SeaMonsters.enemy({monster:m.id,eventMonster:m}); });
    if (npc.monster && G.SeaMonsters) return [G.SeaMonsters.enemy(npc)];
    var s = S(), n = npc.n || 1, list = [];
    var fameK = npc.K != null ? npc.K : Math.min(1, s.player.fame / ((G.BALANCE && G.BALANCE.pirateFame) || 4000));   // 해적은 명성과 우리 함대 크기로 정한 세기 (sea.js pirateK)
    var zone = npc.zone || G.Ships.zone(s.loc.lon, s.loc.lat);
    var types = npc.ships && npc.ships.length === n ? npc.ships : G.Ships.enemyTypes(npc.kind, zone, npc.nation, n, fameK, s.date.y);
    var pname = npc.kind === 'pirate' ? (zone === 'east' ? '왜구선 ' : '해적선 ') : npc.kind === 'navy' ? (npc.nation || '') + ' 군함 ' : '상선 ';
    for (var i = 0; i < n; i++) {
      var t = G.SHIP[types[i]] || G.SHIP.caravel;
      var gun = npc.gun || (npc.kind === 'navy' ? U.pick(['culverin', 'perrier', 'cannon']) : npc.kind === 'pirate' ? U.pick(['saker', 'perrier', 'culverin']) : 'saker');   // npc.gun: 큰 해전에서 정해 준 대포 (무적함대 = 카논포)
      // 해적: 처음(세기 0)에는 선원이 정원의 22%, 포문의 40~60%만 채운 작은 무리 — 세기 1이면 88%, 70~90% (G.BALANCE.pirateCrew)
      var pc = (G.BALANCE && G.BALANCE.pirateCrew) || [0.38, 0.5];
      var crew = Math.round(t.crew[1] * (npc.crewK ? npc.crewK * U.rf(0.9, 1.05) : npc.kind === 'pirate' ? (pc[0] + pc[1] * fameK) * U.rf(0.85, 1.15) : U.rf(0.45, 0.8)));
      var gunK = npc.gunK || (npc.kind === 'merchant' ? 0.3 : npc.kind === 'pirate' ? Math.min(0.9, U.rf(0.4, 0.6) + 0.3 * fameK) : U.rf(0.5, 0.9));   // npc.crewK·gunK: 큰 해전의 선원·포문 비율
      list.push({ type: t.id, name: (npc.names && npc.names[i]) || pname + (i + 1) + '호', hp: t.hp, maxHp: t.hp, crew: crew, crewMax: t.crew[1], guns: { type: gun, n: Math.max(1, Math.round(t.ports * gunK)) }, sails: t.sails.slice() });
      if (npc.kind === 'pirate' && G.Hell && !npc.tut) G.Hell.pirateShip(list[list.length - 1], t);   // 헬: 선원·포문·내구가 는다 (js/systems/hell.js)
    }
    return list;
  }
  function makeShip(src, side, i, n) {
    var t = G.SHIP[src.type];
    var len = (58 + Math.min(1000, t.cap) / 14) * 1.5 * (t.len || 1);
    var field = G.BALANCE.navalField, sep = startSeparation();   // 첫 자리는 settleStartingShips가 다시 고른다 (여기 자리는 그것이 실패할 때의 예전 방식용)
    var x = (side === 'me' ? -1 : 1) * sep / 2, y = (i - (n - 1) / 2) * field.spacing;
    var b = {
      side: side, src: src, name: src.name, type: src.type, x: x + U.rf(-30, 30), y: y + U.rf(-20, 20), heading: side === 'me' ? 0 : Math.PI,
      hp: src.hp, maxHp: src.maxHp, crew: 0, crew0: 0, guns: { type: src.guns.type, n: src.guns.n, ammo: src.guns.ammo }, sails: src.sails, len: len,
      reload: [U.rf(0, 2), U.rf(0, 2), U.rf(0, 2)], alive: true, captured: false, fled: false, target: null, moveTo: null, sink: 0, flag: i === 0, no: i + 1, speedK: t.spd, turn: t.turn || 1,
      t: t, tr: t.traits, ramCd: 0, bulk: false,
      vel: null, spd: 0, lat: 0, turnRate: 0,
      fx: G.SeaFX ? G.SeaFX.create({ spacing: BFX.wakeSpacing, kz: 1 }) : null   // 해전 좌표(px), 수명은 실제 초
    };
    // 의뢰로 쫓는 배(밀수선단·경쟁사 화물선·나포 대상)는 짐을 가득 실어 느리다 — 해전에서도 따라잡을 수 있게 (2026-11-07 베타 피드백 #156)
    if (side === 'en' && st && st.npc && G.Scenes.sea && G.Scenes.sea.isQuarry && G.Scenes.sea.isQuarry(st.npc)) b.loadSlow = R.questK().quarryBattle;   // speedOf가 곱한다
    b.reloadTotal = b.reload.slice();
    if (side === 'en' && st.npc.allEnemies) b.flag = false;
    if (src.monster && G.SeaMonsters) G.SeaMonsters.decorate(b, src);
    return b;
  }

  // 배끼리 가리키는 목표·포탄은 번호로 바꾼다. 그림·입력·길찾기 캐시는 불러올 때 다시 만든다.
  B.saveBlocked = function () { return !!(st && battleState === S() && (st.busy || st.over)); };
  B.snapshot = function () {
    if (!st || battleState !== S()) return null;
    // 튜토리얼 해적과의 연습 해전은 지면 시작 전으로 되돌린다(tutorial.js check). 그 사본은 메모리에만 있으므로 일지에는 해전 앞(바다)으로 남긴다.
    if (st.npc && st.npc.tut) return null;
    if (B.saveBlocked()) throw new Error('백병전이나 해전 결과를 처리하는 중에는 잠시 저장할 수 없습니다.');
    var out = { v: 1 };
    Object.keys(st).forEach(function (k) {
      if (['ships', 'fx', 'seaArt', 'seaArtRect', 'nav', 'terrain', 'unkey', 'arrows', 'mouse', 'shaker', 'chartLand', 'chartRow'].indexOf(k) < 0) out[k] = st[k];
    });
    out.ships = st.ships.map(function (b) {
      var sh = {};
      Object.keys(b).forEach(function (k) { if (['src', 't', 'tr', 'fx', 'ride', 'rig', 'trem', 'escapeRoute', 'noFlee'].indexOf(k) < 0) sh[k] = b[k]; });
      sh.fleetIndex = S().fleet.ships.indexOf(b.src);
      if (sh.fleetIndex < 0 && !b.escort) sh.src = b.src;
      return sh;
    });
    return JSON.parse(JSON.stringify(out, function (k, value) {
      var i = st.ships.indexOf(value);
      return i < 0 ? value : { battleShip: i };
    }));
  };
  function restoreBattle(saved) {
    st = U.clone(saved); delete st.v; delete st.shaker;
    var ships = st.ships;
    function refs(value) {
      if (!value || typeof value !== 'object') return value;
      if (Object.keys(value).length === 1 && value.battleShip != null) return ships[value.battleShip] || null;
      Object.keys(value).forEach(function (k) { value[k] = refs(value[k]); });
      return value;
    }
    refs(st);
    ships.forEach(function (b) {
      b.src = b.fleetIndex >= 0 ? S().fleet.ships[b.fleetIndex] : b.escort && G.Escort ? G.Escort.ship() : b.src;
      delete b.fleetIndex;
      b.t = G.SHIP[b.type]; b.tr = b.monster ? [] : b.t.traits;
      delete b.trem;
      b.fx = G.SeaFX ? G.SeaFX.create({ spacing: BFX.wakeSpacing, kz: 1 }) : null;
    });
    st.fx = []; st.busy = 0;
    if (st.simT == null) st.simT = st.t || 0;   // 해전 시간이 없던 옛 저장 (boardReady)
    delete S().battle;
  }

  B.enter = function (arg) {
    var s = S(), npc = arg.npc || { kind: 'pirate', n: 1 };
    battleState = s;
    if (G.Audio) setTimeout(function () { if (G.Audio) G.Audio.sfx('drums'); }, 350);   // 해전이 시작된다: 북소리
    G.Game.showLayers(true, true, false);
    G.Game.ensureRenderer();
    st = { cx: 0, cy: 0, npc: npc, t: 0, ships: [], fx: [], balls: [], paused: false, over: false, mode: 'follow', sel: null, busy: 0, log: [], fled: 0, center: npc.center ? { lon: npc.center.lon, lat: npc.center.lat } : { lon: s.loc.lon, lat: s.loc.lat }, seaArt: null, spare: 0 };   // npc.center: 그 자리가 아닌 물 위에서 (호수의 큰 싸움)
    if (!arg.battle && npc.kind === 'pirate' && npc.cap && !npc.lairChief) npc.fightZone = G.Ships.zone(st.center.lon, st.center.lat);
    if (arg.battle) {
      restoreBattle(arg.battle); npc = st.npc;
      ARENA = st.arena || 1800;
    } else {
      ARENA = st.arena = G.BALANCE.navalField.radius;
      // player ships & crew distribution
      var f = s.fleet, mine = f.ships;
      if (npc.myFleet && npc.myFleet.length) {
        // 이 싸움에서만 모는 배 (아즈텍 호수의 브리건틴·카누 — js/systems/aztec.js): 내 함대는 뭍에 두고, 선원이 이 배들에 나누어 탄다. 남은 선원은 기다린다
        mine = npc.myFleet.map(function (a, i) {
          var t = G.SHIP[a.type] || G.SHIP.pinnace;
          return { type: t.id, name: a.name, hp: t.hp, maxHp: t.hp, crewMax: t.crew[1], guns: { type: a.gun || 'saker', n: Math.max(1, Math.round(t.ports * 0.9)) }, sails: t.sails.slice(), admiral: i === 0, lent: true };
        });
      }
      var cap = U.sum(mine, function (sh) { return sh.crewMax; }), put = Math.min(f.crew, cap);
      st.spare = f.crew - put;
      // 기함부터 한 명씩 태우고 나머지는 빈자리 비율로 나눈다. 누적 인원을 반올림해 마지막 한 명까지 맞춘다.
      var firstCrew = Math.min(put, mine.length), seats = 0, assigned = 0;
      mine.forEach(function (sh, i) {
        var b = makeShip(sh, 'me', i, mine.length), first = i < firstCrew ? 1 : 0;
        if (!sh.lent && npc.myGun && b.guns.n > 0) { b.guns.type = npc.myGun; delete b.guns.ammo; }
        seats += sh.crewMax - first;
        var cumulative = Math.round((put - firstCrew) * seats / Math.max(1, cap - firstCrew));
        b.crew = b.crew0 = first + cumulative - assigned;
        assigned = cumulative;
        if (!b.crew) { b.alive = false; b.drifting = true; }
        st.ships.push(b);
      });
      var myN = st.ships.length;
      // 호위하는 상선: 우리 편이지만 내 배가 아니다 — 제 선원으로 싸우고, 기함 뒤에 숨는다 (js/systems/escort.js)
      var escSh = G.Escort && !npc.myFleet ? G.Escort.ship() : null;
      if (escSh) { var eb = makeShip(escSh, 'me', myN, myN + 1); eb.flag = false; eb.escort = true; eb.crew = eb.crew0 = escSh.crew || G.SHIP[escSh.type].crew[0]; st.ships.push(eb); }
      // 큰 해전의 우리 편 함대 (무적함대·레판토 — js/systems/relations.js G.Rel.greatBattle): 우리 편이지만 내 배가 아니다 — 제 선원으로 제멋대로 싸운다
      (npc.allies || []).forEach(function (a, i) {
        var t = G.SHIP[a.type] || G.SHIP.galleon, src = { type: t.id, name: a.name, hp: t.hp, maxHp: t.hp, crew: t.crew[1], guns: { type: a.gun || 'culverin', n: Math.max(4, Math.round(t.ports * 0.85)) }, sails: t.sails.slice() };
        var ab = makeShip(src, 'me', myN + 1 + i, myN + 1 + npc.allies.length); ab.flag = false; ab.ally = true; ab.order = 'free'; ab.crew = ab.crew0 = Math.round(t.crew[1] * 0.85); st.ships.push(ab);
      });
      var en = enemyFleet(npc);
      en.forEach(function (sh, i) { var b = makeShip(sh, 'en', i, en.length); b.crew = b.crew0 = sh.crew; st.ships.push(b); });
      settleStartingShips();
      st.wind = R.wind(s.loc.lon, s.loc.lat, s.date, 0);
      s.stats.battles++;
      // 기함: 양쪽 모두 1번 배. 적 기함을 가라앉히거나 나포하면 이기고, 우리 기함을 잃으면 진다
      st.myFlag = st.ships.filter(function (b) { return b.side === 'me'; })[0] || null;
      st.enFlag = npc.allEnemies ? null : st.ships.filter(function (b) { return b.side === 'en'; })[0] || null;
      // 처음 명령은 기함 호위 — 기함 추종으로 기함 뒤에 줄지어 서 있으면 적의 포탄과 갈고리가 기함에만 몰려
      // 갤리어스 해적에게 기함을 거의 매번 빼앗겼다 (QA 2026-11-06: 갤리온+프리깃 대 갤리어스 해적 — 추종 24판 모두 기함 상실, 호위 40판 중 23판)
      st.ships.forEach(function (b) { if (b.side === 'me' && !b.flag && !b.ally) b.order = 'guard'; });   // 큰 해전의 우리 편 함대는 제멋대로 싸운다(free)
    }
    // 옛 일지에서 이미 달아나던 기함도 도주 경로를 버리고 다시 교전한다.
    var flag = st.enFlag;
    if (flag && !flag.monster && enemyFlagMustStay(npc)) {
      flag.noFlee = true;
      if (flag.fleeing) {
        flag.fleeing = false;
        flag.moveTo = flag.route = flag.detour = null;
        flag.navT = 0;
      }
    }
    if (!st.cameraMode || (!st.viewVersion && st.cameraMode === 'ship')) st.cameraMode = 'combat';
    st.viewVersion = 1; st.viewZoom = st.viewZoom || VIEW().close;
    st.vz = st.cameraMode === 'overview' ? overviewZoom() : st.viewZoom;
    st.holdFire = !!st.holdFire; st.arena = ARENA;
    updateCamera(0, true);
    // 빈 곳을 확대해 둔 해전 일지는 첫 화면에 살아 있는 양쪽 함대를 다시 담는다.
    if (arg.battle && st.cameraMode === 'chart') {
      var field = freeView();
      var inView = st.ships.some(function (b) {
        var p = screenPoint(b);
        return b.alive && !b.fled && p[0] >= field[0] && p[0] <= field[2] && p[1] >= field[1] && p[1] <= field[3];
      });
      if (!inView) { st.cameraMode = 'combat'; updateCamera(0, true); }
    }
    st.terrain = terrainInfo();
    // 연안과 실시간 파도만 쓰는 설정에서는 겹치지 않을 격랑 그림을 읽거나 분석하지 않는다.
    if (!st.terrain.hasLand && battleArtStrength() > 0 && G.Img && G.Img.has('battle/rough-sea')) {
      var here = st;
      G.Img.load('battle/rough-sea').then(function (im) { if (im && st === here) { st.seaArt = im; st.seaArtRect = artRect(im); } });
    }
    if (G.ShipSprite) G.ShipSprite.preload(st.ships.map(function (b) { return b.type; }), 3000, true);
    if (G.SeaMonsterSprite) G.SeaMonsterSprite.preload(st.ships.filter(function (b) { return b.monster; }).map(function (b) { return b.monster; }));
    if (G.WaterSplash) G.WaterSplash.preload();
    buildUI();
    if (arg.battle) st.ships.forEach(function (b) { if (b.alive && (b.hp <= 0 || (!b.monster && b.crew <= 0))) settleHit(b); });
    st.pf = 14;   // 첫 장면부터 복원한 내구·선원 정보를 보여 준다.
    if (st.paused) el.pause.innerHTML = G.icon('sail') + '재개';
    var entered = st;
    if (!arg.battle && st.enFlag && st.ships.filter(function (b) { return b.side === 'en'; }).length > 1) setTimeout(function () { if (st === entered && !st.over) UI.toast('적 기함(1번 · ' + st.enFlag.name + ')을 가라앉히거나 나포하면 이깁니다. 우리 기함(1번)을 잃으면 집니다.', 'flag', 5200); }, 600);
    if (!arg.battle && npc.gunNote) setTimeout(function () { if (st === entered && !st.over) UI.toast(npc.gunNote, 'cannon', 6500); }, 6000);
    if (!arg.battle && npc.tacticNote) setTimeout(function () { if (st === entered && !st.over) UI.toast(npc.tacticNote, 'skull', 6500); }, 5600);   // 이름난 해적의 전술 (js/systems/corsairs.js)   // 큰 해전의 대포 이야기 (무적함대: 우리는 멀리, 저들은 세게)
    if (G.Audio) G.Audio.music('battle');
    var foe = npc.label || (npc.monster ? G.SEA_MONSTER_ART[npc.monster].name : npc.kind === 'pirate' ? '해적' : npc.kind === 'navy' ? ((npc.nation ? npc.nation + ' ' : '') + '함대') : '상선단');
    UI.toast(arg.battle ? '저장한 해전을 이어갑니다.' : foe + U.jx(foe, '과/와') + ' 전투가 시작되었다!' + (st.terrain.hasLand ? ' 주변 섬과 해안은 통과할 수 없습니다.' : ''), 'cannon', 5600);
  };
  B.exit = function (next) { if (el.summary) { el.summary.dispose(); el.summary = null; } if (st && st.unkey) st.unkey(); if (G.Ship3D && (next === 'title' || next === 'create')) G.Ship3D.dispose(); var root = document.getElementById('ui'); if (root) root.classList.remove('at-battle'); if (G.Rain && next !== 'sea') G.Rain.leave(); st = null; battleState = null; ghostCv = null; };
  B.debug = function () { return st; };

  // ---------------------------------------------------------------- UI
  var el = {};
  function buildUI() {
    UI.clearScreen();
    document.getElementById('ui').classList.add('at-battle');
    UI.hud.show([{ k: 'title', icon: 'cannon', text: '해전' }, { k: 'me', icon: 'ship', text: '' }, { k: 'en', icon: 'skull', text: '' }, { grow: true }, { k: 'wind', icon: 'wind', text: '' }]);
    var catcher = U.el('div', 'mapcatch'); catcher.style.cssText = 'position:absolute;inset:0;z-index:5;cursor:crosshair';
    catcher.addEventListener('mousedown', onDown);
    catcher.addEventListener('contextmenu', function (e) { e.preventDefault(); });   // 오른쪽 클릭 = 이동·공격 명령 (2026-11-05)
    catcher.addEventListener('mousemove', function (e) { st.mouse = pos(e); });
    catcher.addEventListener('wheel', function (e) { e.preventDefault(); zoomView(e.deltaY > 0 ? 1 / 1.15 : 1.15); }, { passive: false });
    UI.pinch(catcher, zoomView);
    UI.add(catcher);
    var bar = U.el('div', 'sailbar wood brass-frame');
    function btn(label, icon, fn, cls) { var b = U.el('button', 'btn ' + (cls || ''), G.icon(icon) + label); b.onclick = function (e) { e.stopPropagation(); if (!UI.busy() && !st.busy) fn(); }; bar.appendChild(b); return b; }
    el.pause = btn('일시정지', 'pause', function () { B.pause(!st.paused); });
    // 해전 배속: ×1 · ×2 · ×3 (설정에 남는다 · 키 + / −)
    var sp = U.el('div', 'speedctl');
    BSPEEDS.forEach(function (k) { var o = U.el('div', 'opt' + (battleSpeed() === k ? ' on' : ''), '×' + k); o.title = '해전 배속 ×' + k + ' (키 + / −)'; o.dataset.k = k; o.onclick = function (e) { e.stopPropagation(); setBattleSpeed(k); }; sp.appendChild(o); });
    bar.appendChild(sp); el.speed = sp;
    el.board = btn('백병전', 'sword', function () { boardNearest(); }, 'red');
    el.holdFire = btn('', 'cannon', function () { B.holdFire(!st.holdFire); }); refreshFireButton();
    UI.keyHint(el.pause, 'KeyP'); UI.keyHint(el.board, 'KeyB'); UI.keyHint(el.holdFire, 'KeyF');
    el.dive = R.hasItem('divebomb') ? btn('', 'drop', chooseDiveTarget, 'navy divebomb') : null;
    if (el.dive) { UI.keyHint(el.dive, 'KeyD'); refreshDiveButton(); }
    UI.keyHint(sp, '- +');
    if (st.npc.monster || st.npc.monsters) { el.board.disabled = true; el.board.title = '해상 괴물에게는 백병전·나포·일기토를 할 수 없습니다.'; }
    el.flee = btn('퇴각', 'boot', function () {
      st.retreat = true; st.fleetControl = false;
      st.formation = null; st.formationAnchor = null;
      st.ships.filter(function (b) { return b.side === 'me' && b.alive; }).forEach(function (b) {
        if (b.order === 'parallel' || b.order === 'manual' || b.order === 'formation') setShipOrder(b, b.flag ? null : 'guard');
        b.escapeRoute = null; b.detour = null; b.stk = null;
        b.board = null; b.boardIntent = false; b.steer = null; b.halt = false;
        if (!st.paused) think(b, 0);
      });
      UI.toast(st.paused ? '퇴각 대기 · 재개하면 이동합니다.' : '퇴각! 전장 가장자리로 벗어나십시오.', 'boot');
      refreshOrders();
    });
    el.combatView = btn('교전 보기', 'target', function () { st.cameraMode = 'combat'; });
    el.combatView.title = '아군과 적 함대가 함께 보이도록 배율을 맞춥니다.';
    el.shipView = btn('기함 보기', 'ship', function () { st.cameraMode = 'ship'; st.viewZoom = VIEW().close; });
    el.overview = btn('전장 전체', 'map', function () { st.cameraMode = 'overview'; });
    UI.add(bar);
    el.bar = bar; // 명령판과 시야 단추까지 붙인 뒤 첫 해도 갱신에서 너비를 잰다.
    el.panel = UI.add(U.el('div', 'battlepanel wood brass-frame', ''));
    var commandColumn = UI.screen().appendChild(U.el('div', 'battle-command-column'));
    commandColumn.style.setProperty('--ord-width', G.FX.battleOrders.width + 'px');
    commandColumn.style.setProperty('--ord-latin-width', G.FX.battleOrders.latinWidth + 'px');
    buildOrders(commandColumn);
    buildBattleChart(commandColumn);
    el.gunnery = UI.add(U.el('div', 'gunnery-readout', ''));
    el.gunnery.hidden = true;
    el.gunnery.dataset.summaryLabel = '기함 포격';
    el.gunnery.dataset.summaryText = G.T('부채꼴은 사거리와 사격 방향, 차오르는 면과 호는 장전 진행도입니다. 점선 원은 약한 근접·추격 사격 범위입니다.') + ' ' +
      G.T('적의 뒤를 잡고 쏘면 명중한 포탄이 치명타가 됩니다.');
    if (el.summary) el.summary.dispose();
    el.summary = UI.selectionSummary(UI.screen(), commandColumn, { initial: '.ordpanel [data-summary-text]' });
    if (st.unkey) st.unkey();
    st.arrows = {};
    // A = 함대 조타 · S = 전 함선 정선 · 1~7 = 함선 선택 · 방향키 = 선택한 배 또는 함대 조타
    st.unkey = UI.pushKey(function (e) {
      if (G.Game.scene !== B || UI.busy()) return false;
      var k = battleKey(e);
      if (k === 'a') { if (!e.repeat) selectFleetHelm(); return true; }
      if (k === 's') { if (!e.repeat) holdFleet(); return true; }
      if (G.Keys.is(e, 'confirmAlt')) { if (!e.repeat) haltFlag(); return true; }
      if (G.Keys.is(e, 'cancel') && (st.sel || st.fleetControl)) { selectShip(null); return true; }
      var da = directionAction(e);
      if (da) {
        st.arrows[da] = true;
        if (e.repeat) return true;                     // 누른 채 되풀이되는 신호는 무시 (대각선에서 한 키를 먼저 떼도 그대로)
        var a = arrowAngle(); if (a != null) steerCommand(a);
        return true;
      }
      if (k === 'p') { el.pause.click(); return true; }
      if (k === '+' || k === '=' || k === ']') { setBattleSpeed(BSPEEDS[Math.min(BSPEEDS.length - 1, BSPEEDS.indexOf(battleSpeed()) + 1)]); return true; }
      if (k === '-' || k === '_' || k === '[') { setBattleSpeed(BSPEEDS[Math.max(0, BSPEEDS.indexOf(battleSpeed()) - 1)]); return true; }
      if (k === 'b') { boardNearest(); return true; }
      if (k === 'f') { if (!e.repeat) B.holdFire(!st.holdFire); return true; }
      if (k === 'd' && el.dive) { if (!e.repeat) el.dive.click(); return true; }
      if (/^[1-7]$/.test(k)) { if (!e.repeat) selectShipNumber(+k); return true; }
      if (k === 'tab' && allies().length) { cycleSel(e.shiftKey ? -1 : 1); return true; }
      return false;
    });
    if (!B._keyHooked) {
      B._keyHooked = true;
      window.addEventListener('keyup', function (e) {
        var k = battleKey(e);
        if (!st || !st.arrows || k === 'a' || k === 's') return;
        var a = directionAction(e); if (a) st.arrows[a] = false;
      });
      window.addEventListener('blur', function () { if (st) st.arrows = {}; });
    }
  }
  var BSPEEDS = [1, 2, 3];
  /** 해전 배속 (s.settings.battleSpeed — 다음 해전에도 남는다) */
  function battleSpeed() { var s = S(), k = st && st.speedK; if (!k) { k = (s && s.settings && s.settings.battleSpeed) || 1; if (BSPEEDS.indexOf(k) < 0) k = 1; if (st) st.speedK = k; } return k; }
  function setBattleSpeed(k) {
    if (BSPEEDS.indexOf(k) < 0 || !st) return;
    st.speedK = k; var s = S(); if (s && s.settings) s.settings.battleSpeed = k;
    if (el.speed) U.$$('.opt', el.speed).forEach(function (o) { o.classList.toggle('on', +o.dataset.k === k); });
    UI.toast('해전 배속 ×' + k, 'sail', 1200);
  }
  B.speed = function (k) { if (k != null) setBattleSpeed(k); return battleSpeed(); };
  /** 튜토리얼이 싸움을 멈출 때도 단추에 현재 상태를 함께 반영한다. */
  B.pause = function (paused) {
    if (!st) return false;
    st.paused = !!paused;
    if (el.pause) el.pause.innerHTML = G.icon(st.paused ? 'sail' : 'pause') + (st.paused ? '재개' : '일시정지');
    refreshOrders();
    return st.paused;
  };
  // 해전 화면은 y가 아래로 커진다: ↑ = 화면 위(북)
  var ARROWDIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function battleKey(e) {
    var k = String(e.key).toLowerCase();
    return !/^[a-z]$/.test(k) && /^Key[A-Z]$/.test(e.code || '') ? e.code.slice(3).toLowerCase() : k;   // 한글 입력 중에도 영문 단축키를 쓴다
  }
  function directionAction(e) { return ['left', 'right', 'up', 'down'].filter(function (a) { return G.Keys.is(e, a); })[0] || null; }
  function arrowAngle() {
    var x = 0, y = 0, a = st.arrows || {};
    for (var k in a) if (a[k] && ARROWDIR[k]) { x += ARROWDIR[k][0]; y += ARROWDIR[k][1]; }
    x = Math.sign(x); y = Math.sign(y);
    return (x || y) ? Math.atan2(y, x) : null;
  }
  function selectFleetHelm() {
    if (!flagship() || st.busy || st.over) return;
    selectShip(null);
    st.fleetControl = true;
    refreshOrders();
    UI.toast('함대 조타 — 방향키나 바다 클릭으로 현재 간격을 유지하며 함께 돌립니다. S로 멈춥니다.', 'sail', 2500);
  }
  function holdFleet() {
    if (!flagship() || st.busy || st.over) return;
    cancelFleetRetreat();
    st.ships.filter(commandable).forEach(function (b) {
      setShipOrder(b, b.order === 'formation' ? 'formation' : 'parallel');
      b.tactic = null;
      b.halt = true;
    });
    UI.toast('함대가 뱃머리 방향을 유지한 채 멈춥니다.', 'anchor', 1800);
    refreshOrders();
  }
  function steerCommand(a) {
    var fs = flagship(); if (!fs || st.busy || st.over) return;
    cancelFleetRetreat();
    if (st.fleetControl) {
      st.formationAnchor = null;
      st.ships.filter(commandable).forEach(function (b) {
        setShipOrder(b, 'parallel');
        b.tactic = null;
        b.steer = a;
      });
    } else if (st.sel && commandable(st.sel) && !st.sel.flag) {
      setShipOrder(st.sel, 'manual');
      st.sel.steer = a;
    } else {
      flagFormationOrder(fs);
      if (fs.order === 'parallel') setShipOrder(fs, 'manual');
      steerFlag(a);
    }
    if (st.paused) B.pause(false);
    refreshOrders();
  }
  /** 방향키: 기함이 그 방위로 계속 나아간다 (클릭한 목적지·공격 목표는 버린다 — 현측에 든 적에게는 알아서 쏜다) */
  function steerFlag(a) {
    var fs = flagship(); if (!fs || st.over) return;
    dropTactic(fs);
    if (st.cameraMode !== 'combat') st.cameraMode = 'ship';
    fs.steer = a; fs.halt = false; fs.moveTo = null; fs.target = null; fs.boardIntent = false;
    if (st.paused) el.pause.click();
  }
  /** Space: 기함이 돛을 거두고 선다 (포는 현측에 든 적에게 계속 쏜다) */
  function haltFlag() {
    var fs = flagship(); if (!fs || st.over) return;
    if (fs.halt) { UI.toast('기함이 멈춰 있습니다. 방향키로 몰거나 바다·적함을 클릭하십시오.', 'anchor', 2400); return; }
    dropTactic(fs);
    if (fs.order === 'parallel') setShipOrder(fs, 'manual');
    fs.halt = true; fs.steer = null; fs.moveTo = null; fs.target = null; fs.boardIntent = false;
    UI.toast(fs.name + '호가 돛을 거두고 멈춥니다.', 'anchor', 1800);
  }
  function pos(e) { return viewport.point(e, G.Game.canvases().overlay); }
  function toScreen(x, y) { return [viewport.cx + (x - st.cx) * SCALE, viewport.cy + (y - st.cy) * SCALE]; }
  // 클릭 → 세상: 마지막으로 그린 장면의 변환(흔들림 st.qo · 다가옴 st.zkShown)을 거꾸로 풀어 화면에 보인 자리를 그대로 짚는다
  function toWorld(px, py) {
    var zk = st.zkShown || 1, o = st.qo;
    px = viewport.cx + (px - viewport.cx) / zk; py = viewport.cy + (py - viewport.cy) / zk;
    return [st.cx + (px - viewport.cx - (o ? o[0] : 0)) / SCALE, st.cy + (py - viewport.cy - (o ? o[1] : 0)) / SCALE];
  }
  /** 기함: 우리 1번 배 (지휘·일기토). 기함을 잃으면 해전에 진다 */
  /** 배 이름표: 번호 동그라미(기함은 1번 — 금빛·붉은빛 테와 「기함」 표) + 이름 */
  function drawShipTag(ctx, b, x, y) {
    var me = b.side === 'me', txt = b.name, tw = ctx.measureText(txt).width, r = b.flag ? 11 : 9.5;
    var tagW = b.flag ? 34 : 0, total = r * 2 + 6 + tw + (tagW ? 6 + tagW : 0), x0 = x - total / 2;
    // 번호
    ctx.beginPath(); ctx.arc(x0 + r, y - 5, r, 0, 7);
    ctx.fillStyle = b.flag ? (me ? '#e2b04a' : '#d8503a') : 'rgba(10,14,24,.72)'; ctx.fill();
    ctx.lineWidth = b.flag ? 2 : 1.2; ctx.strokeStyle = b.flag ? '#fff2cc' : (me ? '#b8d0a0' : '#ffb0a0'); ctx.stroke();
    ctx.fillStyle = b.flag ? '#2a1606' : (me ? '#e8f0d8' : '#ffd0c4'); ctx.textAlign = 'center';
    var f0 = ctx.font; ctx.font = '800 ' + (b.flag ? 14 : 12) + 'px ' + battleFont; ctx.fillText(String(b.no || ''), x0 + r, y); ctx.font = f0;
    // 이름
    ctx.textAlign = 'left'; ctx.fillStyle = me ? '#f2e7cc' : '#ffb0a0'; ctx.fillText(txt, x0 + r * 2 + 6, y);
    // 기함 표
    if (tagW) {
      var tx = x0 + r * 2 + 6 + tw + 6;
      ctx.fillStyle = me ? 'rgba(226,176,74,.9)' : 'rgba(216,80,58,.9)'; ctx.fillRect(tx, y - 13, tagW, 17);
      ctx.fillStyle = '#1a0e04'; var f1 = ctx.font; ctx.font = '800 11px ' + battleFont; ctx.textAlign = 'center'; ctx.fillText(b.monster ? '괴물' : '기함', tx + tagW / 2, y); ctx.font = f1;
    }
    ctx.textAlign = 'center';
  }
  function flagship() {
    var fs = st.myFlag;
    return fs && fs.alive ? fs : null;
  }
  /** 오른쪽 클릭: 고른 배를 그 자리에 보내고, 함대 조타 중에는 함대가 그 방위로 향한다. */
  function onRight(e) {
    var p = pos(e);
    commandAt(toWorld(p[0], p[1]), false);
  }
  B._onRight = function (wx, wy) { var keep = toWorld; toWorld = function () { return [wx, wy]; }; try { onRight({ clientX: 0, clientY: 0 }); } finally { toWorld = keep; } };   // 시험용
  function onDown(e) {
    if (e.button === 2 && !UI.busy() && !st.busy && !st.over) { onRight(e); return; }
    if (e.button !== 0 || UI.busy() || st.busy || st.over) return;
    var p = pos(e);
    commandAt(toWorld(p[0], p[1]), true);
  }
  function commandAt(w, pick) {
    var fs = flagship(); if (!fs || st.busy) return;
    var hit = null, bd = Math.max(50, 34 / (st.vz || 1));     // 화면이 멀어져도 누르기 쉽게
    st.ships.forEach(function (b) { if (!targetable(b) || b.side !== 'en') return; var d = Math.hypot(b.x - w[0], b.y - w[1]); if (d < bd) { bd = d; hit = b; } });
    // 아군을 누르면 한 척을 고른다. 같은 함선을 다시 누르면 선택을 푼다.
    var mine = null, md = Math.max(46, 30 / (st.vz || 1));
    if (pick) st.ships.forEach(function (b) { if (!commandable(b)) return; var d = Math.hypot(b.x - w[0], b.y - w[1]); if (d < md) { md = d; mine = b; } });
    if (mine && (!hit || md <= bd)) { selectShip(mine === st.sel ? null : mine); return; }
    var sel = st.sel && commandable(st.sel) ? st.sel : null;
    if (!hit && terrainBlocked(w[0], w[1], sel || fs)) { UI.toast('그곳은 육지라 배가 갈 수 없습니다.', 'anchor', 2200); return; }
    cancelFleetRetreat();
    st.clickMark = { x: w[0], y: w[1], t: st.t || 0, foe: !!hit };
    if (st.fleetControl) { steerCommand(Math.atan2(w[1] - fs.y, w[0] - fs.x)); return; }
    if (sel && !sel.flag) {
      if (hit) { setShipOrder(sel, 'attack', { target: hit }); UI.toast(sel.no + '번 ' + shipLabel(sel) + ' — ' + hit.name + U.jx(hit.name, '을/를') + ' 노립니다.', 'target', 2000); }
      else { setShipOrder(sel, 'hold', { at: w }); UI.toast(sel.no + '번 ' + shipLabel(sel) + ' — 그 자리로 가서 지킵니다.', 'anchor', 2000); }
      return;
    }
    flagFormationOrder(fs);
    dropTactic(fs);
    if (fs.order === 'parallel') setShipOrder(fs, 'manual');
    fs.steer = null; fs.halt = false;
    if (hit) { fs.target = hit; fs.moveTo = null; fs.boardIntent = st.holdFire && !hit.monster; UI.toast(hit.name + U.j(hit.name, '을/를').slice(hit.name.length) + (fs.boardIntent ? ' 향해 백병전으로 접근합니다.' : ' 공격합니다.'), 'target', 1800); }
    else { fs.moveTo = w; fs.target = null; fs.boardIntent = false; }
  }

  // ---------------------------------------------------------------- 타격감: 히트스톱·화면 흔들림·번쩍임·넉백 (조정값 G.FX.impact)
  function IMP() { return (G.FX && G.FX.impact) || { hitstop: 0.07, hitstopTaken: 0.05, hitstopSink: 0.3, hitstopRam: 0.12, hitstopCool: 0.12, shakeFire: 1.5, shakeHit: 5, shakeTaken: 8, shakeSink: 16, shakeClash: 11, shakeRound: 5, shakeDecay: 9, flashFire: 0.04, flashHit: 0.1, flashTaken: 0.16, flashSink: 0.42, flashClash: 0.32, flashRound: 0.12, flashDecay: 9, shipFlash: 0.12, recoil: 4, knock: 14, knockApart: 34, roundDelay: 0.26, numbers: true, debris: 12, sparks: 9, ballArc: 24, zoomHit: 0.015, zoomSink: 0.05, burnAt: 0.55, fireAt: 0.3 }; }
  /** 설정에서 「화면 흔들림·번쩍임」을 끄면 흔들림과 번쩍임은 빠진다 (히트스톱·넉백은 남는다) */
  function feelOn() {
    var s = S(), v = s && s.settings ? s.settings.shake : undefined;
    if (v === false) return false;
    if (v === undefined && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;   // 움직임 줄이기를 켠 컴퓨터는 기본으로 끈다
    return true;
  }
  /* 화면 흔들림: 좌우가 주, 상하가 섞인 이어지는 노이즈(st.shake만큼, 지수로 잦아듦) + 맞을 때마다 짧은 충격 (G.Shake, js/art/quakefx.js).
     같은 폭의 사인파나 장면마다 새로 뽑는 난수(순간이동)는 쓰지 않는다. 충격이 잦아들고 st.shake가 0이면 정확히 0 */
  function shaker() { return st.shaker || (st.shaker = G.Shake ? G.Shake.make((Math.random() * 1e9) | 0, { freq: 13, yk: 0.55 }) : null); }
  function shake(px) {
    if (!st || !feelOn() || !(px > 0)) return;
    st.shake = Math.max(st.shake || 0, px * 0.45);
    var sh = shaker(); if (sh) sh.kick(px, { yk: 0.7 });
  }
  /** 맞은 배 자체도 좌우 위주로 거칠게 떤다 (그림만 — b.x·b.y·뱃머리·충돌은 그대로) */
  function tremor(b, px) {
    if (!b || !feelOn() || !(px > 0) || !G.Shake) return;
    b.trem = b.trem || G.Shake.make((Math.random() * 1e9) | 0, { freq: 16, yk: 0.5 });
    b.trem.kick(px, { f: 9 + Math.random() * 6, tau: 0.07 + Math.random() * 0.07, yk: 0.6 });
    b.trem.kick(px * 0.6, { t0: (performance.now() / 1000) + 0.05 + Math.random() * 0.06, yk: 0.6 });
  }
  /** 공격 한 번에 반동 한 번. 사방 포탄 수만큼 흔들림을 중첩하지 않는다. */
  function attackFeel(b, action, strength) {
    var c = G.FX.waterSplash, sk = strength == null ? 1 : strength;
    if (st.attackFeelT == null || st.t - st.attackFeelT >= c.attackGap) {
      shake((c.shake[action] || 0) * sk); st.attackFeelT = st.t;
    }
    tremor(b, (c.tremor[action] || 0) * sk);
  }
  function waterFx(id, b, angle) {
    if (!G.WaterSplash) return;
    var c = G.FX.waterSplash, scale = U.clamp(b.len * c.shipScale, c.minScale, c.maxScale);
    G.WaterSplash.emit(st, id, b.x, b.y, scale, angle == null ? b.heading : angle);
  }
  function flash(a, rgb) { if (!st || !feelOn() || !(a > 0)) return; if (!st.flash || a >= st.flash.a) st.flash = { a: a, c: rgb || '255,244,220' }; }
  /** 히트스톱: 잠깐 모든 배와 포탄을 멈춘다 (흔들림·번쩍임은 그 사이에도 움직인다) */
  function hitstop(t) { if (!st || !(t > 0) || st.hsCool > 0) return; st.hitstop = Math.max(st.hitstop || 0, t); }
  /** 보이는 밀림: 배를 (dx, dy) 쪽으로 px만큼 잠깐 밀었다가 제자리로 (멈춰 있는 동안에도 보인다) */
  function jolt(b, dx, dy, px) { var d = Math.hypot(dx, dy) || 1; b.jx = (b.jx || 0) + dx / d * px; b.jy = (b.jy || 0) + dy / d * px; }
  /** 화면이 살짝 다가온다 (큰 명중·침몰) */
  function zoomKick(z) { if (st && feelOn() && z > 0) st.zoomK = Math.max(st.zoomK || 0, z); }
  function cannonFX() { return G.FX.cannonImpact; }
  function gunLook(id) { return cannonFX().profiles[id] || cannonFX().profiles.perrier; }
  function ammoLook(id) {
    var profiles = cannonFX().ammoProfiles;
    return Object.prototype.hasOwnProperty.call(profiles, id) ? profiles[id] : profiles.round;
  }
  // 입자는 제한하되 피해 숫자와 다른 전투 상태는 버리지 않는다.
  function cannonParticle(f) { if (st.fx.length < cannonFX().maxFx) st.fx.push(f); }
  /** 연속 명중은 합산하며 다시 튄다. 긴 연사에는 새 숫자 칸을 열어 겹침을 줄인다. */
  function dmgNumber(t, dmg, kill, gun, rearCritical) {
    if (!IMP().numbers) return;
    var K = cannonFX(), f = null, lane = 0;
    for (var i = st.fx.length - 1; i >= 0; i--) {
      var o = st.fx[i];
      if (o.kind !== 'dmg' || o.ship !== t || !!o.burn !== (gun === 'fire') || !!o.dragonFire !== (gun === 'dragon-fire')) continue;
      lane++;
      if (!!o.rearCritical === !!rearCritical && o.t < K.numberMerge && o.hits < K.numberMaxHits) { f = o; break; }
    }
    if (!f) { f = { kind: 'dmg', ship: t, x: t.x, y: t.y, dx: lane % 2 ? 30 : -16, lane: lane % 2, val: 0, crew: 0, hits: 0, t: 0, life: K.numberLife }; st.fx.push(f); }
    f.val += dmg; f.crew += kill || 0; f.hits++; f.t = 0; f.seen = 0;
    f.gun = f.gun && f.gun !== gun ? 'mixed' : gun;
    f.burn = gun === 'fire';
    f.dragonFire = gun === 'dragon-fire';
    f.rearCritical = !!rearCritical;
    f.big = f.val >= t.maxHp * K.numberHeavy;
  }
  /** 포탄이 선체에 맞은 자리: 불덩이·섬광·충격파·나뭇조각·불티·검은 연기 */
  function hitBurst(x, y, dirx, diry, power, gun, ammo, vessel) {
    var K = cannonFX(), look = gunLook(gun), shot = ammoLook(ammo), ang = Math.atan2(diry, dirx);
    var size = look.size * U.clamp(0.85 + Math.sqrt(Math.max(0, power)) * K.impactPower, 0.85, K.maxPower);
    var budget = st.fx.length > K.busyFx ? K.busyBudget : 1, wd = windDrift();
    var spread = look.spread * (shot.spread || 1), rig = shot.impact === 'rig', scatter = shot.impact === 'scatter';
    var effectY = rig && vessel ? y - vessel.len * K.ammoImpact.rigHeight : y;
    // 같은 현측의 탄이 겹쳐도 가장 밝은 섬광과 충격 테두리는 한 번씩 보여 준다.
    var cluster = K.impactCluster, crowded = st.fx.some(function (f) {
      return f.kind === 'ammoBurst' && f.ammo === ammo && f.alpha === 1 && f.t < cluster.time &&
        Math.hypot(f.x - x, f.y - effectY) < cluster.radius * size;
    });
    var alpha = crowded ? cluster.opacity : 1;
    cannonParticle({ kind: 'ammoBurst', x: x, y: effectY, ang: ang, t: 0, life: shot.life || K.ammoLife, size: size,
      ammo: ammo, alpha: alpha, seed: (x + y) * 0.11, vx: wd[0], vy: wd[1] });
    var flashK = K.ammoImpact.glow[shot.impact];
    cannonParticle({ kind: 'powderFlash', x: x, y: effectY, t: 0, life: K.blastLife, r: K.blastRadius * size * shot.burst * flashK, ang: ang, color: shot.light, alpha: alpha * flashK, seed: U.rf(0, 6.28) });
    if (!(rig || scatter)) {
      cannonParticle({ kind: 'powderFracture', x: x, y: y, t: 0, life: K.fractureLife, r: K.flameRadius * size, ang: ang, spread: spread, alpha: alpha * flashK, seed: U.rf(0, 6.28) });
      cannonParticle({ kind: 'powderFlame', x: x, y: y, t: 0, life: K.flameLife, r: K.flameRadius * size, ang: ang, spread: spread, alpha: alpha * K.ammoImpact.flame[shot.impact], seed: U.rf(0, 6.28) });
    }
    for (var i = 0; i < Math.round(K.debris * size * budget); i++) {
      var a = ang + U.rf(-1.3, 1.3) * spread, sp = U.rf(60, 190) * Math.sqrt(size);
      cannonParticle({ kind: 'debris', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, h: U.rf(40, 110), rot: U.rf(0, 6.28), vr: U.rf(-12, 12), w: U.rf(3, 8) * Math.sqrt(size), t: 0, life: U.rf(0.7, 1.15), dark: U.chance(0.4), alpha: flashK });
    }
    for (var j = 0; j < Math.round((K.sparks + K.embers) * size * budget); j++) {
      var ember = j >= K.sparks * size * budget, b2 = ang + U.rf(-1.6, 1.6) * spread, sp2 = U.rf(K.sparkSpeed[0], K.sparkSpeed[1]) * Math.sqrt(size);
      cannonParticle({ kind: 'spark', x: x, y: effectY, vx: Math.cos(b2) * sp2, vy: Math.sin(b2) * sp2, t: 0, life: ember ? U.rf(0.65, 1.15) : U.rf(0.22, 0.45), ember: ember, alpha: alpha * flashK });
    }
    for (var k = 0; k < Math.max(1, Math.round(K.smokePuffs * budget)); k++) {
      var sa = ang + U.rf(-1, 1) * look.spread, sv = U.rf(8, 30) * size;
      cannonParticle({ kind: 'powderSmoke', x: x + U.rf(-6, 6), y: effectY + U.rf(-6, 6), vx: wd[0] + Math.cos(sa) * sv, vy: wd[1] + Math.sin(sa) * sv, r: K.smokeRadius * look.smoke * (shot.smoke || 1) * U.rf(0.8, 1.15), t: 0, delay: 0.06 + k * 0.045, life: K.smokeLife * U.rf(0.85, 1.15), seed: U.rf(0, 6.28), alpha: alpha * flashK });
    }
  }
  /** 연기가 바람에 밀려가는 방향 (px/초, 화면 좌표) */
  function windDrift() { return [Math.cos(st.wind.dir) * (8 + 18 * st.wind.spd), -Math.sin(st.wind.dir) * (8 + 18 * st.wind.spd)]; }
  function waterBurst(x, y, dx, dy, power, hit) {
    var K = G.FX.waterImpact;
    if (st.fx.filter(function (f) { return f.kind === 'waterBurst'; }).length >= K.max) return;
    cannonParticle({ kind: 'waterBurst', x: x, y: y, t: 0, life: K.sprayLife,
      s: U.clamp(K.scale + Math.sqrt(Math.max(0, power || 0)) * 0.06, K.scale, K.maxScale) * (hit ? 1 : 0.8),
      ang: Math.atan2(dy, dx), seed: U.rf(0, 6.28) });
  }
  /** 1초마다 선체만 태운다. 시간·위력·다음 피해까지 남은 시간은 저장하며 잠깐 멈추면 함께 멈춘다. */
  function updateBurns(dt) {
    var K = G.BALANCE.dragonFire, F = G.FX.dragonFire;
    st.ships.forEach(function (b) {
      var fire = b.fireBurn; if (!fire) return;
      if (!b.alive || !(fire.left > 0)) { delete b.fireBurn; return; }
      var used = Math.min(dt, fire.left); fire.left = Math.max(0, fire.left - used); fire.clock = (fire.clock || 0) + used;
      while (b.alive && fire.clock + 1e-8 >= K.tick) {
        fire.clock = Math.max(0, fire.clock - K.tick); var damage = fire.dps * K.tick;
        if (musicActive(b, 'guard')) continue;
        b.hp -= damage; dmgNumber(b, damage, 0, 'fire');
        if (b.hp <= 0) hullBreak(b);
      }
      fire.fx = (fire.fx || 0) - dt;
      if (b.alive && fire.fx <= 0) {
        var shot = ammoLook(fire.ammo), flame = shot.burnFlame || 1;
        fire.fx = F.burnEmit; var wd = windDrift(), off = (fire.spot || 0) * b.len;
        off += Math.sin((st.simT || 0) * 2 + (b.no || 0)) * b.len * 0.12 * flame;
        var x = b.x + Math.cos(b.heading) * off, y = b.y + Math.sin(b.heading) * off;
        cannonParticle({ kind: 'powderFlame', x: x, y: y, t: 0, life: 0.5, r: F.burnRadius * flame, ang: -Math.PI / 2, spread: 0.8, seed: b.no || 1 });
        cannonParticle({ kind: 'powderSmoke', x: x, y: y, vx: wd[0], vy: wd[1], r: F.burnSmoke * (shot.smoke || 1), t: 0, delay: 0.04, life: 1.5, seed: b.no || 1 });
      }
      if (!b.alive || fire.left < 1e-8) delete b.fireBurn;
    });
  }
  B.runtime = function () { return st; };
  B._t = function () { return { prizeFleet: prizeFleet, prizeShip: prizeShip, pirateDrops: pirateDrops, prizeHolds: prizeHolds, prizeLoot: prizeLoot, finish: finish, shake: shake, tremor: tremor, toWorld: toWorld, toScreen: toScreen, projectilePose: projectilePose, geoAt: geoAt, terrainBlocked: terrainBlocked, terrainInfo: terrainInfo, resolveTerrain: resolveTerrain, geoScale: GEO_SCALE, arena: ARENA, navPath: navPath, lineClear: lineClear, shorePad: shorePad, inArena: inArena, seize: seize, checkEnd: checkEnd }; };   // 시험용
  B.feel = function () { return st ? { shake: st.shake || 0, flash: st.flash ? st.flash.a : 0, hitstop: st.hitstop || 0 } : null; };

  // ---------------------------------------------------------------- 함대 명령 (기함을 뺀 배들 — 전체 또는 고른 한 척)
  /* 명령 단추는 공격·호위·퇴각 등 배가 알아서 할 일을 정한다.
     1~7이나 아군 함선 클릭으로 배를 고르면 그 배에게만 명령을 내린다.
     조정값: G.BALANCE.fleetOrders */
  var ORDERS = [
    { id: 'follow', name: '기함 추종', icon: 'people', tip: '기함 뒤로 줄지어 따라가며 기함이 노리는 적을 함께 쏜다.' },
    { id: 'crane', name: '학익진', icon: 'flag', tip: '학이 날개를 펴듯 기함을 가운데 두고 양옆으로 벌려 적을 반원으로 감싼다. 여러 방향에서 쏘면 포격이 더 아프다.' },
    { id: 'focus', name: '일제 공격', icon: 'target', tip: '한 적에게 포격을 집중한다. 적선이 손상되고 선원이 넉넉하면 올라탄다.' },
    { id: 'gun', name: '포격전', icon: 'cannon', tip: '사정거리 끝에서 포로만 싸운다. 적이 다가오면 물러나 백병전을 피한다.' },
    { id: 'guard', name: '기함 호위', icon: 'shield', tip: '기함 곁을 둘러싸고, 기함에 다가오는 적부터 쏜다.' },
    { id: 'free', name: '자유 공격', icon: 'sword', tip: '배마다 가장 가까운 적과 알아서 싸운다.' },
    { id: 'retreat', name: '물러나기', icon: 'boot', tip: '그 배만 적에게서 먼 쪽으로 전장을 벗어난다 (배는 잃지 않는다).' }
  ];
  var ORDER_NAME = { attack: '노림', hold: '자리 지킴', formation: '진형 유지', charge: '접현 돌격', parallel: '함대 조타', manual: '직접 조종' };
  var FORMATIONS = {
    column: { name: '단종진', tip: '기함 뒤로 한 줄을 이루며 같은 쪽 현측을 내밉니다.' },
    line: { name: '단횡진', tip: '기함 좌우로 나란히 서서 넓은 폭으로 전진합니다.' },
    crane: { name: '학익진', tip: '기함을 가운데 두고 양 날개를 앞쪽으로 펼칩니다.' },
    wedge: { name: '첨형진', tip: '기함이 앞장서고 양쪽 뒤를 쐐기 모양으로 따릅니다.' },
    ring: { name: '윤형진', tip: '기함을 가운데 두고 둘레를 에워쌉니다.' }
  };
  ORDERS.forEach(function (o) { ORDER_NAME[o.id] = o.name; });
  B.ORDERS = ORDERS;
  function FO() { return (G.BALANCE && G.BALANCE.fleetOrders) || {}; }
  function commandable(b) { return b.side === 'me' && b.alive && !b.ally && !b.escort; }
  function allies() { return st ? st.ships.filter(function (b) { return commandable(b) && !b.flag; }) : []; }
  function cancelFleetRetreat() {
    if (!st.retreat) return;
    st.retreat = false;
    st.ships.forEach(function (b) {
      if (b.side !== 'me' || !b.alive || b.order === 'retreat') return;
      b.escapeRoute = null; b.moveTo = null; b.detour = null; b.stk = null; b.navT = 0;
      if (b.flag && !b.tactic) b.halt = true;
    });
  }
  function setShipOrder(b, id, o) {
    o = o || {};
    b.order = id; b.otarget = o.target || null; b.hold = o.at || null; b.escapeRoute = null;
    b.moveTo = null; b.target = null; b.boardIntent = false; b.close = 1; b.steer = null; b.halt = false;
    b.board = null; b.crane = null; b.face = null; b.stationSpeed = null; b.route = null; b.detour = null; b.stk = null; b.navT = 0;
  }
  /** 명령을 내린다: 고른 배가 있으면 그 배에게, 없으면 기함을 뺀 모든 배에게 */
  function giveOrder(id) {
    if (!st || st.over) return;
    if (st.sel && st.sel.flag) { soloOrder(id); return; }
    var list = st.sel && st.sel.alive ? [st.sel] : allies();
    if (!list.length) { soloOrder(id); return; }
    if (!st.sel) { st.formation = null; st.formationAnchor = null; st.fleetControl = false; }
    if (id !== 'retreat') cancelFleetRetreat();
    list.forEach(function (b) { setShipOrder(b, id); });
    list.forEach(function (b) { think(b, 0); });
    var od = ORDERS.filter(function (x) { return x.id === id; })[0];
    var who = list.length === 1 && st.sel ? list[0].no + '번 ' + shipLabel(list[0]) : '함대';
    UI.toast(who + ' — ' + (od ? od.name : id) + '!' + (id === 'crane' ? ' 날개를 펴 적을 감쌉니다.' : id === 'focus' ? ' 한 적에게 일제히 덤빕니다.' : id === 'gun' ? ' 멀리서 포로만 싸웁니다.' : ''), od ? od.icon : 'flag', 2200);
    if (st.paused) el.pause.click();
    st.ordersSig = null; refreshOrders();
  }
  /* 기함을 골랐거나 혼자 남으면 명령판이 「기함 전술」이 된다. 방향키·Space·바다/적함 클릭으로 직접 몰면 전술을 푼다. */
  var SOLO = { focus: '돌격', gun: '포격 중심', free: '자동 교전' };
  function solo() { return !allies().length; }
  function dropTactic(fs) {
    if (!fs || !fs.tactic) return;
    fs.tactic = null;
    setShipOrder(fs, fs.order);
    UI.toast('직접 조종 — 기함 전술을 풉니다.', 'ship', 1600);
    if (st) { st.ordersSig = null; refreshOrders(); }
  }
  function soloOrder(id) {
    var fs = flagship(); if (!fs) return;
    if (id === 'crane' || id === 'guard') { UI.toast((id === 'crane' ? '학익진' : '기함 호위') + '은 함께 싸울 배가 있어야 합니다 (함대 2척 이상).', 'flag', 2600); return; }
    if (id === 'retreat') { el.flee.click(); return; }
    cancelFleetRetreat();
    if (id === 'follow') { if (fs.tactic) dropTactic(fs); else UI.toast('직접 조종 중입니다. 방향키로 몰거나 바다·적함을 클릭하십시오.', 'ship', 2200); return; }
    flagFormationOrder(fs);
    if (fs.order === 'parallel') setShipOrder(fs, 'manual');
    fs.tactic = id; fs.steer = null; fs.halt = false; fs.moveTo = null; fs.target = null; fs.boardIntent = false;
    fs.board = null; fs.crane = null; fs.route = null; fs.detour = null; fs.stk = null; fs.face = null; fs.navT = 0;
    think(fs, 0);
    UI.toast('기함 — ' + SOLO[id] + '!' + (id === 'gun' ? ' 사정거리 끝에서 포로만 싸우고, 적이 다가오면 물러납니다.' : id === 'focus' ? ' 적 기함을 포격하고, 적선이 손상되면 선원 수를 살펴 올라탑니다.' : ' 가까운 적과 알아서 싸웁니다.') + ' (직접 몰면 풀림)', id === 'gun' ? 'cannon' : id === 'focus' ? 'target' : 'sword', 2600);
    if (st.paused) el.pause.click();
    st.ordersSig = null; refreshOrders();
  }
  function selectShip(b) {
    st.fleetControl = false;
    st.sel = b && commandable(b) ? b : null;
    if (st.sel) UI.toast(st.sel.no + '번 ' + shipLabel(st.sel) + ' — 방향키로 조타 · 바다 클릭으로 이동 · Esc로 선택 해제', 'ship', 2500);
    st.ordersSig = null; refreshOrders();
  }
  function selectShipNumber(no) {
    if (st.over || st.busy) return;
    var b = st.ships.find(function (ship) { return ship.no === no && commandable(ship); });
    if (b) selectShip(b);
  }
  function cycleSel(dir) {
    var a = allies(); if (!a.length) return;
    var i = st.sel ? a.indexOf(st.sel) : dir > 0 ? -1 : a.length, n = i + dir;
    selectShip(n < 0 || n >= a.length ? null : a[n]);
  }
  function giveFormation(id) {
    if (!st || st.over || !flagship() || !allies().length) return;
    if (id && !FORMATIONS[id]) return;
    st.formation = id;
    st.formationAnchor = null;
    if (id) { cancelFleetRetreat(); dropTactic(flagship()); }
    if (flagship().order === 'parallel') flagship().order = 'manual';
    allies().forEach(function (b) {
      if (id || b.order === 'formation' || b.order === 'parallel') setShipOrder(b, id ? 'formation' : 'guard');
    });
    selectShip(null);
  }
  // 기함을 따로 몰면 남은 배들이 직전 대열의 자리를 지킨다.
  function flagFormationOrder(fs) {
    if (!st.formation) return;
    if (st.sel === fs) {
      if (!st.formationAnchor) st.formationAnchor = { x: fs.x, y: fs.y, heading: fs.heading };
    } else {
      st.formationAnchor = null;
      allies().forEach(function (b) {
        if (b.order === 'parallel') setShipOrder(b, 'formation');
        if (b.order === 'formation') b.halt = false;
      });
    }
  }
  function formationOffset(id, i, n, gap) {
    var rank = 1 + Math.floor(i / 2), lateral = (i % 2 ? -1 : 1) * rank * gap;
    if (id === 'column') return [-(i + 1) * gap, 0];
    if (id === 'line') return [0, lateral];
    if (id === 'wedge') return [-rank * gap, lateral];
    if (id === 'crane') return [rank * rank * gap * G.BALANCE.navalFormation.wingDepth, lateral];
    var a = i * Math.PI * 2 / n, r = n > 2 ? gap / (2 * Math.sin(Math.PI / n)) : gap;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  function updateFormation() {
    var fs = flagship(), id = st.formation;
    if (!id || !fs || st.retreat) return null;
    var fleet = st.ships.filter(function (b) { return b.side === 'me' && !b.flag && !b.ally && !b.escort; });
    if (!fleet.some(function (b) { return b.alive && b.order === 'formation'; })) return null;
    var anchor = st.formationAnchor || fs, F = G.BALANCE.navalFormation;
    var ux = Math.cos(anchor.heading), uy = Math.sin(anchor.heading);
    var gap = Math.max(F.gap, fs.len, Math.max.apply(null, fleet.map(function (b) { return b.len; })));
    var pace = speedOf(fs), lag = 0, active = anchor === fs && !fs.halt && (fs.steer != null || fs.moveTo || targetable(fs.target));
    var lead = active ? Math.min(fs.spd || 0, pace * F.pace) * F.lead : 0;
    fleet.forEach(function (b, i) {
      if (!b.alive || b.order !== 'formation') return;
      var offset = formationOffset(id, i, fleet.length, gap);
      var x = anchor.x + offset[0] * ux - offset[1] * uy, y = anchor.y + offset[0] * uy + offset[1] * ux;
      var distance = Math.hypot(x - b.x, y - b.y);
      lag = Math.max(lag, distance);
      var speed = speedOf(b);
      pace = Math.min(pace, speed);
      var tx = x + lead * ux, ty = y + lead * uy, lim = ARENA - G.BALANCE.navalField.startMargin;
      var k = Math.min(1, lim / (Math.hypot(tx, ty) || 1));
      b.moveTo = [tx * k, ty * k]; b.face = anchor.heading;
      b.stationSpeed = active && distance < F.settle ? Math.min(speed, Math.max(0, fs.spd || 0)) : null;
    });
    return anchor !== fs ? null : active ? pace * (lag > F.lag ? F.catchup : F.pace) : 0;
  }
  /** 함대가 노릴 적: 기함이 노리는 적 → 적 기함 → 우리 기함에 가장 가까운 적 */
  function mainTarget(foes) {
    var fs = flagship();
    if (fs && targetable(fs.target)) return fs.target;
    if (targetable(st.enFlag)) return st.enFlag;
    var ref = fs || allies()[0]; if (!ref) return foes[0];
    return foes.slice().sort(function (p, q) { return Math.hypot(p.x - ref.x, p.y - ref.y) - Math.hypot(q.x - ref.x, q.y - ref.y); })[0];
  }
  function nearBroadside(heading, bearing) {
    return bearing + (U.angDiff(bearing, heading) > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  /** 정한 자리에서 속력을 줄여 현측을 내민다. 자리를 지나쳐 빙빙 돌지 않는다. */
  function slotGoal(b, slot, aim, dirSign) {
    var a = Math.atan2(aim[1] - b.y, aim[0] - b.x);
    if (has(b, 'bow') && !has(b, 'dragon')) b.face = a;
    else b.face = nearBroadside(b.heading, a);
    return slot;
  }
  function allyThink(b, foes, near) {
    var K = FO(), o = b.order || 'follow', fs = flagship();
    b.close = 1; b.face = null; b.crane = null; b.boardIntent = false; b.stationSpeed = null;
    if (b.escort && o !== 'retreat') {
      // 호위하는 상선은 명령과 상관없이 적의 반대쪽, 기함 뒤에 숨는다 (가까이 온 적에게는 쏜다)
      var cx0 = 0, cy0 = 0; foes.forEach(function (q) { cx0 += q.x; cy0 += q.y; }); cx0 /= foes.length; cy0 /= foes.length;
      var ref = fs || b, ux = ref.x - cx0, uy = ref.y - cy0, ul = Math.hypot(ux, uy) || 1, back = ((G.BALANCE || {}).escort || {}).back || 260;
      b.moveTo = [ref.x + ux / ul * back, ref.y + uy / ul * back]; b.target = near; b.boardIntent = false;
      return;
    }
    if (o === 'attack') { if (b.otarget && b.otarget.alive) { b.target = b.otarget; b.moveTo = null; return; } o = b.order = 'free'; b.otarget = null; }
    if (o === 'charge') {
      if (b.otarget && targetable(b.otarget)) { b.target = b.otarget; b.moveTo = null; b.boardIntent = true; return; }
      o = b.order = 'guard'; b.otarget = null;
    }
    if (o === 'formation') { b.target = !st.formationAnchor && targetable(fs && fs.target) ? fs.target : near; b.moveTo = null; return; }
    if (o === 'hold') {
      if (!b.hold) { o = b.order = 'free'; }
      else { b.target = near; var dh = Math.hypot(b.hold[0] - b.x, b.hold[1] - b.y); b.moveTo = dh > 40 ? b.hold : slotGoal(b, b.hold, [near.x, near.y], b.no % 2 ? 1 : -1); return; }
    }
    if (o === 'free' || !fs) { b.target = near; b.moveTo = null; return; }
    var mates = allies().filter(function (x) { return (x.order || 'follow') === o; }), idx = mates.indexOf(b);
    if (o === 'follow') {
      var all = st.ships.filter(function (x) { return x.side === 'me' && x.alive; }), fi = all.indexOf(b);
      b.moveTo = [fs.x - Math.cos(fs.heading) * 110 * fi, fs.y - Math.sin(fs.heading) * 110 * fi + (fi % 2 ? 60 : -60)]; b.target = fs.target && fs.target.alive ? fs.target : null;
      return;
    }
    var T = mainTarget(foes);
    if (o === 'crane') {
      // 학익진: 기함을 가운데에 두고 양 날개로 벌려 적을 반원으로 감싼다 (홀수 번째는 오른쪽, 짝수 번째는 왼쪽 날개)
      var th0 = Math.atan2(fs.y - T.y, fs.x - T.x), step = K.craneStep || 0.62, wing = Math.ceil((idx + 1) / 2), sgn = idx % 2 ? -1 : 1;
      var th = th0 + sgn * Math.min(wing * step, K.craneMax || 1.45), R0 = gunRange(b) * (K.craneR || 0.72);
      var slot = [T.x + Math.cos(th) * R0, T.y + Math.sin(th) * R0];
      b.target = T; b.moveTo = slotGoal(b, slot, [T.x, T.y], sgn); b.crane = { T: T, th: th, R: R0 };
      return;
    }
    if (o === 'focus') {
      b.target = T; b.moveTo = null; b.close = K.focusR || 0.55;
      b.boardIntent = !T.monster && !has(T, 'spikes') && b.crew > T.crew * K.board && b.crew >= 8 && autoBoard(b, T);
      return;
    }
    if (o === 'gun') {
      // 포격전에서는 가까운 적을 기준으로 이 배의 사거리에 맞춰 거리를 회복한다.
      var range = gunRange(b), keep = range * K.gunKeep, r = range * K.gunR;
      var a = Math.atan2(b.y - near.y, b.x - near.x);
      b.target = near;
      // 사거리 안에서는 움직이는 표적을 따라 앞뒤로 선회하는 대신 장전된 쪽을 내민다.
      var distance = Math.hypot(b.x - near.x, b.y - near.y);
      if (distance >= keep && distance <= r) {
        b.moveTo = [b.x, b.y]; b.stationSpeed = 0;
        var bearing = a + Math.PI;
        b.face = has(b, 'bow') && !has(b, 'dragon') ? bearing : loadedBroadside(b, bearing);
        return;
      }
      b.moveTo = slotGoal(b, [near.x + Math.cos(a) * r, near.y + Math.sin(a) * r], [near.x, near.y]);
      if (Math.hypot(b.moveTo[0], b.moveTo[1]) > ARENA * G.BALANCE.navalField.tacticRadius) {
        // 바깥으로 후퇴하는 대신 적에게서 멀어지는 쪽으로 전장 둘레를 따라 돈다.
        var edge = Math.atan2(b.y, b.x), tx = -Math.sin(edge), ty = Math.cos(edge);
        var sign = (b.x - b.target.x) * tx + (b.y - b.target.y) * ty >= 0 ? 1 : -1;
        b.moveTo = inArena([b.x + sign * tx * keep, b.y + sign * ty * keep]);
        if (terrainBlocked(b.moveTo[0], b.moveTo[1], b)) b.moveTo = inArena([b.x - sign * tx * keep, b.y - sign * ty * keep]);
      }
      return;
    }
    if (o === 'guard') {
      // 호위: 기함 둘레의 자리를 지키며 기함에 다가오는 적부터 쏜다
      var n = Math.max(1, mates.length), ga = fs.heading + Math.PI + (idx - (n - 1) / 2) * (Math.PI * 1.6 / Math.max(1, n)) + (n === 1 ? Math.PI / 2 : 0);
      var gr = K.guardR || 120, gslot = [fs.x + Math.cos(ga) * gr, fs.y + Math.sin(ga) * gr];
      var threat = null, td = gunRange(b) * 1.3;
      foes.forEach(function (f) { var d = Math.hypot(f.x - fs.x, f.y - fs.y); if (d < td) { td = d; threat = f; } });
      b.target = threat || near;
      b.moveTo = Math.hypot(gslot[0] - b.x, gslot[1] - b.y) > 60 ? gslot : null;
      if (!b.moveTo && !threat) b.moveTo = gslot;
      return;
    }
    b.target = near; b.moveTo = null;
  }
  /** 포위·일제 사격의 힘: 우리 배들이 한 적을 여러 방향에서 쏘거나(학익진), 함께 한 적을 노려 쏘면(일제 공격) 포탄이 더 아프다 */
  function envelop(t, side) {
    side = side || 'me';
    if (t.envT != null && t.envS === side && st.t - t.envT < 0.4) return t.envK;
    var K = FO(), bs = [];
    st.ships.forEach(function (m) { if (m.side !== side || !m.alive) return; if (Math.hypot(m.x - t.x, m.y - t.y) < gunRange(m) * 1.15) bs.push(Math.atan2(m.y - t.y, m.x - t.x)); });
    var k = 1;
    if (bs.length >= 2) {
      bs.sort(function (a, c) { return a - c; });
      var gap = 0; for (var i = 0; i < bs.length; i++) gap = Math.max(gap, (i + 1 < bs.length ? bs[i + 1] : bs[0] + Math.PI * 2) - bs[i]);
      var cover = Math.PI * 2 - gap, sp = K.envSpread || [1.6, 2.6], ek = K.envelop || [0.2, 0.35];
      if (bs.length >= 3 && cover >= sp[1]) k = 1 + ek[1]; else if (cover >= sp[0]) k = 1 + ek[0];
    }
    if (k > 1 && !t.envLogged) { t.envLogged = true; log((side === 'en' ? '적 함대가 ' + t.name + U.jx(t.name, '을/를') + ' 학익진으로 에워쌌다! 사방에서 포탄이 쏟아진다' : t.name + U.jx(t.name, '을/를') + ' 에워쌌다! 여러 방향에서 포탄이 쏟아진다') + '. (포격 +' + Math.round((k - 1) * 100) + '%)'); }
    t.envT = st.t; t.envK = k; t.envS = side;
    return k;
  }
  function orderDmg(b, t) {
    var k = envelop(t);
    if (b.order === 'focus' || b.order === 'attack') {
      var n = st.ships.filter(function (m) { return m.side === 'me' && m.alive && m.target === t && Math.hypot(m.x - t.x, m.y - t.y) < gunRange(m); }).length;
      if (n >= 2) k *= 1 + (FO().volley || 0.15);
    }
    return k;
  }
  // 명령판 (오른쪽 위)
  function buildOrders(column) {
    var panel = el.cmd = column.appendChild(U.el('div', 'ordpanel'));
    var art = G.FX.battleOrders;
    panel.style.setProperty('--ord-hub', art.hubPercent + '%');
    panel.style.setProperty('--ord-rose-size', art.roseSize + 'px');
    G.Img.load(art.chart).then(function (img) {
      if (img && panel.isConnected) panel.style.setProperty('--ord-chart', 'url("' + img.src + '")');
    });
    var controls = ['A 함대 조타 · S 대기 · 1~7 함선 선택 · 방향키 조타',
      '방향키로 기함을 몰고 Space로 세웁니다. 바다를 클릭해 움직이고, 적함을 클릭하면 공격합니다.',
      st.npc.monster || st.npc.monsters ? '괴물에게 백병전·일기토 불가' : 'B: 백병전',
      'F: 아군 포격 켬/끔 · P: 일시정지 · 휠: 확대 · +/−: 배속'];
    var head = U.el('div', 'fp-h', '<b>함대 명령</b>' + UI.summaryNote('함대 명령', controls) + '<small data-k="who">— 기함을 뺀 배 모두</small>');
    el.cmd.appendChild(head); el.cmdWho = head.querySelector('[data-k=who]');
    el.formation = U.el('div', 'formation-controls');
    var fHead = el.formation.appendChild(U.el('div', 'formation-head', '<b>이동 진형</b>'));
    el.formationClear = fHead.appendChild(U.el('button', 'btn small', '진형 해제'));
    el.formationClear.onclick = function () { if (!UI.busy() && !st.busy) giveFormation(null); };
    var fGrid = el.formation.appendChild(U.el('div', 'formation-grid'));
    el.formationBtns = {};
    Object.keys(FORMATIONS).forEach(function (id) {
      var f = FORMATIONS[id], bt = fGrid.appendChild(U.el('button', 'btn small formation-btn', f.name));
      bt.title = f.tip + ' 다시 누르면 개별 이동 중인 배도 복귀합니다.';
      bt.onclick = function () { if (!UI.busy() && !st.busy) giveFormation(id); };
      el.formationBtns[id] = bt;
    });
    var grid = U.el('div', 'ord-grid');
    el.cmdBtns = {};
    ORDERS.forEach(function (o) {
      var bt = U.el('button', 'btn ord-btn');
      bt.dataset.order = o.id;
      if (o.id === 'follow') {
        var rose = bt.appendChild(U.el('span', 'ord-rose', G.icon('compass')));
        rose.setAttribute('aria-hidden', 'true');
        G.Img.load(art.rose).then(function (img) {
          if (!img || !rose.isConnected) return;
          var copy = img.cloneNode(false);
          copy.alt = ''; copy.draggable = false;
          rose.replaceChildren(copy);
        });
      }
      bt.appendChild(U.el('span', 'ord-label', o.name));
      bt.title = o.tip;
      bt.onclick = function (e) { e.stopPropagation(); if (!UI.busy() && !st.busy) giveOrder(o.id); };
      grid.appendChild(bt); el.cmdBtns[o.id] = bt;
    });
    el.cmd.appendChild(grid);
    el.cmd.appendChild(el.formation);
    el.cmdList = U.el('div', 'ord-list'); el.cmd.appendChild(el.cmdList);
    el.cmdList.addEventListener('click', function (e) {
      var row = e.target.closest('[data-no]'); if (!row || UI.busy() || st.busy) return; e.stopPropagation();
      var b = st.ships.filter(function (x) { return x.side === 'me' && x.no === +row.getAttribute('data-no'); })[0];
      if (b && b.alive) selectShip(st.sel === b ? null : b);
    });
    el.cmdHint = el.cmd.appendChild(U.el('div', 'ord-hint cream-muted', ''));
    st.ordersSig = null; refreshOrders();
  }
  function refreshOrders() {
    if (!st || !el.cmd) return;
    if (st.sel && !st.sel.alive) st.sel = null;
    var mine = st.ships.filter(function (b) { return b.side === 'me' && !b.flag; });
    var fs0 = flagship(), one = solo(), flagTactics = one || (fs0 && st.sel === fs0);
    var sig = (st.sel ? st.sel.no : 0) + '|' + (st.formation || '') + '|' + !!st.fleetControl + '|' + (flagTactics ? 'flag:' + (fs0 && fs0.tactic || '') : '') + '|' + mine.map(function (b) { return b.no + ':' + (b.alive ? b.order + !!b.halt + (b.otarget ? b.otarget.no : '') + '/' + (b.mastsLost || 0) : b.sunk ? 's' : 'x'); }).join(',');
    var waiting = st.paused && st.retreat;
    if (st.retreat) sig += waiting ? '|retreat-paused' : '|retreat';
    if (sig === st.ordersSig) return;
    st.ordersSig = sig;
    el.cmd.classList.toggle('solo', one);
    el.formation.hidden = one;
    el.formationClear.hidden = !st.formation;
    Object.keys(FORMATIONS).forEach(function (id) {
      var active = st.formation === id, bt = el.formationBtns[id];
      bt.classList.toggle('on', active); bt.setAttribute('aria-pressed', String(active));
    });
    el.cmdHint.hidden = !waiting;
    el.cmdHint.textContent = waiting ? '퇴각 대기 · 재개하면 이동합니다.' : '';
    if (flagTactics) {
      // 기함 혼자: 기함 전술 (학익진·호위는 배가 2척 이상일 때)
      el.cmdWho.textContent = '— 기함 전술';
    }
    if (!flagTactics || st.fleetControl) el.cmdWho.textContent = st.fleetControl ? '— 함대 조타' : st.sel ? '— ' + st.sel.no + '번 ' + shipLabel(st.sel) + '에게만' : '— 기함을 뺀 배 모두';
    var cur = st.sel ? [st.sel] : allies();
    var tac = fs0 && fs0.tactic;
    ORDERS.forEach(function (o) {
      var bt = el.cmdBtns[o.id], label = o.name, tip = o.tip;
      var off = flagTactics && (o.id === 'crane' || o.id === 'guard');
      var active;
      if (flagTactics) {
        label = SOLO[o.id] || (o.id === 'follow' ? '직접 조종' : o.id === 'retreat' ? '퇴각' : o.name);
        tip = off ? '함께 싸울 배가 있어야 합니다 (함대 2척 이상).' : o.id === 'follow' ? '직접 조종: 방향키·클릭으로 기함을 몹니다.' : o.id === 'retreat' ? '함대 퇴각' : label + ' — ' + o.tip;
        active = o.id === 'follow' ? !tac : o.id === tac;
      } else {
        active = cur.length > 0 && cur.every(function (b) { return b.order === o.id; });
      }
      if (st.retreat) active = o.id === 'retreat';
      bt.lastElementChild.textContent = label;
      bt.dataset.summaryLabel = label; bt.dataset.summaryText = tip;
      bt.classList.toggle('off', off);
      bt.classList.toggle('on', active);
      bt.setAttribute('aria-disabled', String(off)); // 잠긴 명령을 눌러도 필요한 함선 수는 안내한다.
      bt.setAttribute('aria-pressed', String(active));
    });
    el.cmdList.innerHTML = mine.map(function (b) {
      var tx = !b.alive ? (b.sunk ? '침몰' : b.fled ? '이탈' : b.seized ? '빼앗김' : '상실') : (ORDER_NAME[b.order] || '') + (b.otarget ? ' · ' + b.otarget.name : '') + (b.mastsLost ? ' · 마스트 −' + b.mastsLost : '');
      if (b.alive && b.halt && (b.order === 'parallel' || b.order === 'formation')) tx = '대기';
      if (b.escort && b.alive) tx = b.order === 'retreat' ? '호위 · 퇴각' : '호위 · 기함 뒤에 숨는다';   // 호위하는 상선은 퇴각 말고는 명령을 듣지 않는다
      var cls = 'ord-row' + (st.sel === b ? ' sel' : '') + (b.alive ? '' : ' gone');
      var content = '<span class="shipno">' + b.no + '</span><b>' + U.esc(b.name) + '</b><span class="right">' + U.esc(tx) + '</span>';
      return commandable(b) ? '<button type="button" class="' + cls + '" aria-pressed="' + (st.sel === b) + '" title="' + U.esc(b.name + ' · ' + tx) + '" data-no="' + b.no + '">' + content + '</button>' : '<div class="' + cls + '">' + content + '</div>';
    }).join('');
  }
  /** 지도 위: 우리 배 아래 명령 이름, 노리는 적으로 이어진 선, 고른 배의 고리, 학익진의 반원 */
  var ORD_COL = { follow: '210,220,200', crane: '255,214,120', focus: '255,140,110', gun: '150,200,255', guard: '170,240,170', free: '230,230,230', retreat: '200,200,200', attack: '255,120,90', hold: '200,220,255' };
  function drawOrderTag(ctx, b, p) {
    var col = ORD_COL[b.order] || '230,230,230', nm = ORDER_NAME[b.order] || '';
    if (b === st.sel) { ctx.strokeStyle = 'rgba(255,240,180,.95)'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.arc(p[0], p[1], b.len * 0.62, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    if ((b.order === 'focus' || b.order === 'attack' || b.order === 'crane') && b.target && b.target.alive) {
      var q = toScreen(b.target.x, b.target.y);
      ctx.strokeStyle = 'rgba(' + col + ',.45)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 7]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]);
    }
    if (b.order === 'hold' && b.hold) { var hp = toScreen(b.hold[0], b.hold[1]); ctx.strokeStyle = 'rgba(' + col + ',.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(hp[0], hp[1], 12, 0, 7); ctx.moveTo(hp[0] - 6, hp[1]); ctx.lineTo(hp[0] + 6, hp[1]); ctx.moveTo(hp[0], hp[1] - 6); ctx.lineTo(hp[0], hp[1] + 6); ctx.stroke(); }
    if (b.order === 'crane' && b.crane && b.crane.T.alive) {
      var c0 = toScreen(b.crane.T.x, b.crane.T.y);
      ctx.strokeStyle = 'rgba(255,214,120,.25)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(c0[0], c0[1], b.crane.R * SCALE, b.crane.th - 0.3, b.crane.th + 0.3); ctx.stroke();
    }
    var f0 = ctx.font; ctx.font = '700 12px ' + battleFont; ctx.textAlign = 'center';
    var w = ctx.measureText(nm).width + 12, lk = labelK();
    ctx.save(); ctx.translate(p[0], p[1] + halfH(b) + VIEW().labelGap + 12); ctx.scale(lk, lk);
    ctx.fillStyle = 'rgba(10,14,24,.62)'; ctx.fillRect(-w / 2, 16 - 12, w, 17);
    ctx.fillStyle = 'rgb(' + col + ')'; ctx.fillText(nm, 0, 17); ctx.restore(); ctx.font = f0;
  }

  // ---------------------------------------------------------------- simulation
  /** 배마다 보이는 파도를 탄다(G.Waves.battle — 해전 바다 셰이더와 같은 식)와 돛·깃발이 겉바람을 따른다 */
  function rideShips(dt, frozen) {
    var RD = G.FX && G.FX.ride, WV = G.Waves;
    if (!RD || RD.on === false || !WV || !(dt > 0)) return;
    var K = RD.battle, wind = [Math.cos(st.wind.dir) * st.wind.spd, Math.sin(st.wind.dir) * st.wind.spd], t = st.t, pxU = 100 * (G.Game.renderer && G.Game.renderer.canvas ? G.Game.renderer.canvas.width / viewport.width : 1);
    var fn = function (x, y) { return WV.battle(x, y, t, wind, pxU); }, refV = BFX.ref / BFX.day;
    st.ships.forEach(function (b) {
      if (b.fled) return;
      var sr = Math.min(1.4, Math.max(0, b.spd || 0) / refV), L = b.len / 100;
      var h = WV.hull(fn, b.x / 100, -b.y / 100, -b.heading, Math.min(L, 0.45 * WV.battleSwell()), L * 0.34);
      var heel = U.clamp(-(b.turnRate || 0) * sr * 0.08, -0.12, 0.12);
      var R = b.ride = b.ride || WV.newRide(), vp0 = R.vp;
      var ch = K.chop || 0;
      WV.spring(R, { roll: heel + (h.roll + ch * h.lr) * K.roll, pitch: (h.pitch + ch * h.lp) * K.pitch, heave: h.heave * K.heave }, RD, dt);
      R.cool = Math.max(0, R.cool - dt);
      if (!frozen && b.alive && b.fx && G.SeaFX.burst && R.vp < -RD.slam && vp0 >= -RD.slam && sr > 0.35 && !R.cool) {
        R.cool = RD.slamCool;
        G.SeaFX.burst(b.fx, b.x, -b.y, -b.heading, { len: b.len, wid: b.len * 0.3, ref: BFX.ref, type: b.type }, (b.spd || 0) * BFX.day, RD.slamSpray * Math.min(2, (0.6 + sr * 0.7) * (-R.vp / RD.slam) * 0.8));
        st.slams = (st.slams || 0) + 1;
      }
      if (b.alive && !b.sunk) {
        var vk = 0.5 / refV, v = b.vel || [0, 0];
        b.rig = WV.rigStep(b.rig || {}, WV.apparent({ dir: st.wind.dir, spd: st.wind.spd * (RD.windScale || 1.6) }, v[0] * vk, -v[1] * vk, -b.heading), dt, 0);
      }
    });
  }
  B.update = function (dt) {
    if (!st) return;
    st.t += dt;
    if (G.Audio && G.Audio.amb && Date.now() >= (st.ambAt || 0)) { st.ambAt = Date.now() + 300; G.Audio.amb({ sea_close: 0.9, sea_wind: 0.35 }); }   // 뱃전에 부딪는 물결·바람
    var I = IMP();
    if (st.hitstop > 0) { st.hitstop -= dt; if (st.hitstop <= 0) { st.hitstop = 0; st.hsCool = I.hitstopCool; } }
    else if (st.hsCool > 0) st.hsCool -= dt;
    st.shake = (st.shake || 0) * Math.exp(-dt * I.shakeDecay); if (st.shake < 0.15) st.shake = 0;
    st.zoomK = (st.zoomK || 0) * Math.exp(-dt * 7); if (st.zoomK < 0.0005) st.zoomK = 0;
    if (st.flash) { st.flash.a *= Math.exp(-dt * I.flashDecay); if (st.flash.a < 0.008) st.flash = null; }
    st.ships.forEach(function (b) {
      if (b.jx || b.jy) { var kj = Math.exp(-dt * 7); b.jx *= kj; b.jy *= kj; if (Math.abs(b.jx) + Math.abs(b.jy) < 0.05) b.jx = b.jy = 0; }
      if (b.hitT > 0) b.hitT -= dt;
    });
    var frozen = st.paused || st.busy || UI.busy() || st.over || st.hitstop > 0;
    if (!frozen) {
      var left = Math.min(dt, G.FX.loop.travelFrameLimit) * battleSpeed();   // 해전 배속 ×1·×2·×3 (2026-10-18) — 한 걸음은 그대로 0.05초씩 잘라 셈한다
      while (left > 1e-4 && !st.busy && !st.over) {
        var sdt = Math.min(left, 0.05); left -= sdt;
        st.simT = (st.simT || 0) + sdt;   // 멈춤·백병전·배속을 뺀 해전 시간 (boardReady)
        if (st.diveTarget) {
          resolveDiveBomb();
          checkEnd();
          if (st.over) break;
        }
        st.ships.forEach(function (b) { if (b.alive) think(b, sdt); });
        var pace = updateFormation();
        var parallel = st.retreat ? [] : st.ships.filter(function (b) { return commandable(b) && b.order === 'parallel'; });
        var motion = parallel.length > 1 ? { ships: parallel, pace: Math.min.apply(null, parallel.map(speedOf)), vel: null } : null;
        st.ships.forEach(function (b) {
          if (!b.alive || b.monster || st.busy) return;
          var shared = motion && parallel.indexOf(b) >= 0 ? motion : null;
          moveShip(b, sdt, shared ? shared.pace : b === st.myFlag ? pace : null, shared);
        });
        if (st.busy) break;   // 갈고리를 건 순간부터 포탄과 다른 배도 기다린다
        st.ships.forEach(function (b) { if (b.alive && !b.monster) gunnery(b, sdt); });
        updateBurns(sdt);
        updateBalls(sdt);
        checkEnd();
      }
      // 크게 부서진 배는 검은 연기를 뿜는다 (연기는 그 자리에 남아 바람에 밀린다 — 움직이는 배 뒤로 꼬리가 생긴다)
      st.ships.forEach(function (b) {
        if (!b.alive || b.fled || b.monster) return;
        var hr = b.hp / b.maxHp; if (hr >= I.burnAt) return;
        b.smokeT = (b.smokeT || 0) - dt; if (b.smokeT > 0) return;
        b.smokeT = 0.1 + hr * 0.5;
        var off = U.rf(-0.3, 0.3) * b.len, wd = windDrift();
        st.fx.push({ kind: 'dsmoke', x: b.x + Math.cos(b.heading) * off, y: b.y + Math.sin(b.heading) * off, vx: wd[0] * 1.6 + U.rf(-5, 5), vy: wd[1] * 1.6 + U.rf(-5, 5), r: 8 + (1 - hr) * 12, t: 0, life: U.rf(2, 3.2), thin: hr > I.fireAt });
      });
    }
    // 물보라·항적의 수명은 실제 초 (정지·배속과 무관)
    st.ships.forEach(function (b) { if (b.fx) G.SeaFX.age(b.fx, dt); });
    // sinking animations
    st.ships.forEach(function (b) { if (!b.alive && b.sink < 1) b.sink = Math.min(1, b.sink + dt * 0.35); });
    rideShips(Math.min(dt, 0.1), frozen);
    // 이 장면에서 막 생긴 효과는 다음 장면부터 나이를 먹는다 (느린 컴퓨터에서 한 장면이 길어도 번쩍임이 한 번은 보이게)
    if (!(st.hitstop > 0)) st.fx = st.fx.filter(function (f) { if (!f.seen) { f.seen = 1; return true; } f.t += dt; return f.t < f.life; });
    if (B.noRender) return;   // 시험용: 그리지 않고 셈만 (헤드리스에서 한 장면 그리기가 2초씩 걸린다)
    updateCamera(dt);
    render();
  };
  /** 기본은 양쪽 함대의 돛·이름표까지 보이는 교전 보기. 기함 확대·전장 전체는 별도로 고른다. */
  function freeView() {
    var f = VIEW().free, z = G.Game.uiZoom || 1;
    return [f[0] * z, f[1] * z, viewport.width - (1600 - f[2]) * z, viewport.height - (900 - f[3]) * z];
  }
  function overviewZoom() { var f = freeView(); return Math.min(f[2] - f[0], f[3] - f[1]) / (ARENA * 2 + VIEW().pad * 2); }
  function combatFrame() {
    var V = VIEW(), f = freeView(), h = V.combatHull, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    st.ships.forEach(function (b) {
      if (!b.alive || b.fled) return;
      x0 = Math.min(x0, b.x - b.len * h[0]); x1 = Math.max(x1, b.x + b.len * h[0]);
      y0 = Math.min(y0, b.y - b.len * h[1]); y1 = Math.max(y1, b.y + b.len * h[2] + V.labelGap);
    });
    if (!isFinite(x0)) return { x: st.cx || 0, y: st.cy || 0, zoom: V.combatMax };
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom: Math.min(V.combatMax, (f[2] - f[0] - V.combatPad * 2) / Math.max(1, x1 - x0), (f[3] - f[1] - V.combatPad * 2) / Math.max(1, y1 - y0)) };
  }
  function zoomView(k) {
    if (!st) return;
    // 교전 중 휠·두 손가락 확대는 기함을 따라간다. 해도에서 직접 고른 지점만 고정한다.
    if (st.cameraMode === 'combat') { st.cameraMode = 'ship'; st.viewZoom = st.vz; }
    if (st.cameraMode === 'overview') st.cameraMode = 'ship';
    st.viewZoom = U.clamp((st.viewZoom || VIEW().close) * k, VIEW().min, VIEW().max);
  }
  function updateCamera(dt, snap) {
    var V = VIEW(), mode = st.cameraMode || 'combat', frame = mode === 'combat' ? combatFrame() : null;
    var target = frame ? frame.zoom : mode === 'overview' ? overviewZoom() : st.viewZoom || V.close;
    st.vz = snap || st.vz == null || (frame && target < st.vz) ? target : st.vz + (target - st.vz) * (1 - Math.exp(-dt * V.zoomEase));
    if (frame) {
      var fr = freeView(); st.cx = frame.x + (viewport.cx - (fr[0] + fr[2]) / 2) / st.vz; st.cy = frame.y + (viewport.cy - (fr[1] + fr[3]) / 2) / st.vz;
    } else if (mode === 'overview') {
      var f = freeView(); st.cx = (viewport.cx - (f[0] + f[2]) / 2) / st.vz; st.cy = (viewport.cy - (f[1] + f[3]) / 2) / st.vz;
    } else {
      var ship = flagship() || st.ships.filter(function (b) { return b.side === 'me' && b.alive; })[0];
      var at = mode === 'chart' && st.chartFocus ? st.chartFocus : ship ? [ship.x, ship.y] : [0, 0];
      st.cx = at[0] + (800 - V.anchor[0]) / st.vz; st.cy = at[1] + (450 - V.anchor[1]) / st.vz;
    }
  }
  function screenPoint(b) { return [viewport.cx + (b.x - st.cx) * (st.vz || 1), viewport.cy + (b.y - st.cy) * (st.vz || 1)]; }
  function shipVisible(b) { var p = screenPoint(b), r = b.len * VIEW().cull * (st.vz || 1); return p[0] + r > 0 && p[0] - r < viewport.width && p[1] + r > 0 && p[1] - r < viewport.height; }
  function refreshFireButton() {
    if (!el.holdFire) return;
    el.holdFire.innerHTML = G.icon('cannon') + (st.holdFire ? '포격 재개' : '포격 정지');
    el.holdFire.classList.toggle('on', st.holdFire); el.holdFire.setAttribute('aria-pressed', String(st.holdFire));
    el.holdFire.title = '아군 함대 전체의 포격 켬/끔 (F). 적의 포격과 이미 발사된 포탄은 유지됩니다. B: 백병전 접근';
  }
  B.holdFire = function (value) {
    if (!st) return false;
    if (value == null) return !!st.holdFire;
    st.holdFire = !!value; refreshFireButton();
    if (st.holdFire && st.myFlag) st.myFlag.rapid = null;
    UI.toast(st.holdFire ? '아군 포격 정지 — 적함을 누른 뒤 B로 백병전을 걸 수 있습니다. 적은 계속 포격합니다.' : '아군 포격을 재개합니다.', 'cannon', 3200);
    return st.holdFire;
  };
  // 잠수 폭탄은 제독의 소지품에 남는다. 예약한 배와 사용 여부만 이번 해전 일지에 남긴다.
  function diveTargetable(b) {
    return b && b.side === 'en' && !b.monster && !b.fled && targetable(b);
  }
  function diveDamage(b) {
    return Math.min(b.hp, Math.max(1, Math.round(b.maxHp * G.BALANCE.navalItems.diveHull)));
  }
  function refreshDiveButton() {
    if (!el.dive) return;
    var queued = st.diveTarget, available = st.ships.some(diveTargetable);
    el.dive.disabled = !!st.diveUsed || !available || !flagship();
    el.dive.classList.toggle('on', !!queued);
    el.dive.innerHTML = G.icon('drop') + (queued ? G.T('예약 취소') : G.T('잠수 폭탄') + (st.diveUsed ? ' 0/1' : ' 1/1'));
    el.dive.title = !available ? G.T('잠수 폭탄은 적선에만 쓸 수 있습니다.') :
      queued ? G.T('예약 취소') + ' · ' + queued.name : G.T(G.ITEM.divebomb.desc);
  }
  async function chooseDiveTarget() {
    if (!st || st.over || st.diveUsed || !flagship() || !R.hasItem('divebomb')) return;
    if (st.diveTarget) { st.diveTarget = null; refreshDiveButton(); return; }
    var here = st, foes = st.ships.filter(diveTargetable);
    if (!foes.length) { refreshDiveButton(); return; }
    var target = await UI.choose(G.T('잠수 폭탄'), foes.map(function (b) {
      return { value: b, icon: b.flag ? 'flag' : 'ship', label: b.no + ' · ' + U.esc(b.name) + (b.flag ? ' (' + G.T('기함') + ')' : ''),
        right: Math.ceil(b.hp) + ' / ' + b.maxHp + ' <b class="warn-text">−' + Math.ceil(diveDamage(b)) + '</b>' };
    }), { icon: 'drop', text: G.T('적선 한 척을 고르세요. 최대 내구의 {pct}%만큼 피해를 줍니다. 해전마다 한 번 쓸 수 있습니다.', { pct: Math.round(G.BALANCE.navalItems.diveHull * 100) }) });
    if (st !== here || st.over || !diveTargetable(target)) return;
    st.diveTarget = target;
    refreshDiveButton();
    if (st.paused) UI.toast(G.T('재개하면 잠수 폭탄을 씁니다.') + ' · ' + target.name, 'drop');
  }
  function resolveDiveBomb() {
    var t = st.diveTarget;
    st.diveTarget = null;
    if (!diveTargetable(t) || st.diveUsed || !flagship() || !R.hasItem('divebomb')) { refreshDiveButton(); return; }
    st.diveUsed = true;
    refreshDiveButton();
    var damage = diveDamage(t);
    t.hp -= damage;
    waterFx('emerge', t);
    waterBurst(t.x, t.y, 0, -1, damage, true);
    dmgNumber(t, damage, 0, 'divebomb');
    t.hitT = IMP().shipFlash;
    shake(IMP().shakeHit * G.FX.waterImpact.shakeK);
    if (G.Audio) G.Audio.sfx('splash');
    log(G.T('잠수 폭탄') + ' · ' + t.name + ' −' + Math.ceil(damage));
    settleHit(t);
    st.pf = 14;
  }
  function buildBattleChart(column) {
    var box = U.el('div', 'battle-chart wood brass-frame', '<div class="fp-h">전장 해도' + UI.summaryNote('전장 해도', '전장 해도: 파란 점은 아군, 붉은 점은 적군. 클릭하면 해당 위치를 살핍니다.') + '</div><canvas></canvas><div class="chart-status"></div>');
    column.appendChild(box); el.chart = box.querySelector('canvas'); el.chart.width = el.chart.height = VIEW().chartSize;
    el.chart.setAttribute('aria-label', '전장 해도: 파란 점은 아군, 붉은 점은 적군. 클릭하면 해당 위치를 살핍니다.');
    el.chartStatus = box.querySelector('.chart-status');
    el.chart.onclick = function (e) {
      if (!st || UI.busy() || st.busy) return;
      var r = el.chart.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
      st.chartFocus = [(u - 0.5) * ARENA * 2.2, (v - 0.5) * ARENA * 2.2];
      st.cameraMode = 'chart'; st.viewZoom = VIEW().close;
    };
  }
  function drawBattleChart() {
    if (!el.chart) return;
    var cv = el.chart, c = cv.getContext('2d'), n = cv.width, span = ARENA * 2.2, k = n / span;
    // 해안 표본은 여러 장면에 나눠 완성한다. 배와 시야 표시는 첫 장면부터 갱신한다.
    if (!st.chartLand) {
      var bg = document.createElement('canvas'), size = VIEW().chartGrid; bg.width = bg.height = size; var bc = bg.getContext('2d');
      bc.fillStyle = '#153e4c'; bc.fillRect(0, 0, size, size);
      st.chartLand = bg; st.chartRow = 0;
    }
    if (!st.npc.lake && G.Geo && G.Geo.ready && st.chartRow < st.chartLand.width) {
      var size=st.chartLand.width, bc=st.chartLand.getContext('2d'), end=Math.min(size,st.chartRow+VIEW().chartRows);
      for (var y = st.chartRow; y < end; y++) for (var x = 0; x < size; x++) {
        var ll = geoAt((x / size - 0.5) * span, (y / size - 0.5) * span);
        if (G.Geo.isLand(ll[0], ll[1])) { bc.fillStyle = '#847b50'; bc.fillRect(x, y, 1, 1); }
      }
      st.chartRow=end;
    }
    c.drawImage(st.chartLand, 0, 0, n, n);
    c.strokeStyle = 'rgba(226,212,162,.18)'; c.lineWidth = 1;
    for (var j = 1; j < 4; j++) { c.beginPath(); c.moveTo(j * n / 4, 0); c.lineTo(j * n / 4, n); c.moveTo(0, j * n / 4); c.lineTo(n, j * n / 4); c.stroke(); }
    c.strokeStyle = '#b19b66'; c.beginPath(); c.arc(n / 2, n / 2, ARENA * k, 0, Math.PI * 2); c.stroke();
    var z = st.vz || 1; c.strokeStyle = '#fff1bf'; c.lineWidth = 1.5; c.strokeRect(n / 2 + (st.cx - viewport.cx / z) * k, n / 2 + (st.cy - viewport.cy / z) * k, viewport.width / z * k, viewport.height / z * k);
    var far = 0, en = 0;
    st.ships.forEach(function (b) {
      if (!b.alive) return;
      var x = n / 2 + b.x * k, y = n / 2 + b.y * k;
      c.fillStyle = b.side === 'me' ? '#79d6ff' : '#ff806c'; c.beginPath(); c.arc(x, y, b.flag ? 4.5 : 3, 0, Math.PI * 2); c.fill();
      if (b.flag) { c.strokeStyle = '#ffe5a0'; c.lineWidth = 1; c.stroke(); }
      if (b.side === 'en') { en++; if (!shipVisible(b)) far++; }
    });
    c.fillStyle = '#f5e7c4'; c.font = '13px sans-serif'; c.fillText('N', n / 2 - 4, 15);
    var status='적함 ' + en + '척 · 화면 밖 ' + far + '척';
    if(el.chartStatus.textContent!==status)el.chartStatus.textContent=status;
    if (el.combatView) el.combatView.classList.toggle('on', st.cameraMode === 'combat');
    if (el.shipView) el.shipView.classList.toggle('on', st.cameraMode === 'ship');
    if (el.overview) el.overview.classList.toggle('on', st.cameraMode === 'overview');
    if (G.Ctrl) G.Ctrl.fitBar(el.bar);
  }
  function speedOf(b) {
    var t = G.SHIP[b.type];
    var rel = Math.abs(U.angDiff(-b.heading, st.wind.dir)); // screen y down -> world angle = -heading
    var th = 0; b.sails.forEach(function (k) { th += R.sailEff(k, rel); }); th /= Math.max(1, b.sails.length);
    var crewF = Math.min(1, b.crew / Math.max(1, t.crew[0]));
    var hpF = 0.5 + 0.5 * b.hp / b.maxHp, crF = 0.4 + 0.6 * crewF;
    var sail = 34 * t.spd * (0.35 + th * 0.9) * hpF * crF;
    sail *= 1 + G.BALANCE.navalControl.windBoost * th * (st.wind.spd || 0);
    var K = G.BALANCE.navalGunnery;
    var drag = ((b.rigUntil || 0) > (st.simT || 0) ? (b.rigDrag || 0) : 0) + (b.mastsLost || 0) * K.mastDrag;
    sail *= 1 - Math.min(K.rigCap, drag);
    if (t.oar) sail = Math.max(sail, 34 * t.oar * 1.5 * hpF * crF);     // 노는 돛이 상해도 쓸 수 있다
    if (musicActive(b, 'speed')) sail *= G.BALANCE.navalMusic.speed;
    return sail * (b.loadSlow || 1) * battleSpeedK() * R.flagSpeedK(b.src);
  }
  /** 해전의 배 속력 배수 (G.BALANCE.navalControl.speed — 2026-11-02 「해전의 배의 속도감을 높여줘」, 양쪽 모두) */
  function battleSpeedK() { return (G.BALANCE.navalControl && G.BALANCE.navalControl.speed) || 1; }
  function has(b, k) { return b.tr.indexOf(k) >= 0; }
  function attacksFromRear(attacker, target) {
    if (attacker.side !== 'me' || target.side !== 'en') return false;
    var dx = target.x - attacker.x, dy = target.y - attacker.y;
    // 뒤에서 적을 향하는 방향은 적의 뱃머리 방향과 나란하다.
    return (dx !== 0 || dy !== 0) && Math.abs(U.angDiff(target.heading, Math.atan2(dy, dx))) <= G.BALANCE.navalRearHit.halfAngle;
  }
  function targetable(b) { return !!b && (G.SeaMonsters ? G.SeaMonsters.targetable(b) : b.alive); }
  function boardRange(b) { return has(b, 'grapple') ? 80 : 55; }
  function think(b, dt) {
    if (b.monster && G.SeaMonsters) {
      G.SeaMonsters.step(b, dt, st, { arena: ARENA, resolveTerrain: resolveTerrain, armor: function (o) { return musicActive(o, 'guard') ? 0 : armorK(o) * (o.side === 'me' ? Math.max(0.5, 1 - R.fleetBonus('monster', null, o.src)) : 1); }, hullBreak: hullBreak, log: log,
        effect: function (action) { waterFx(action === 'rush' ? 'wake' : action, b); if (action !== 'wake') attackFeel(b, action); },
        hit: function (o, damage, from) { o.hitT = IMP().shipFlash; dmgNumber(o, damage, 0); hitBurst(o.x, o.y, o.x - from.x, o.y - from.y, damage); waterFx('ram', o, from.heading); tremor(o, G.FX.waterSplash.tremor.ram); jolt(o, o.x - from.x, o.y - from.y, IMP().knock); shake(IMP().shakeClash); } });
      return;
    }
    var escaping = b.side === 'me' && (st.retreat || b.order === 'retreat');
    var foes = st.ships.filter(function (o) { return o.side !== b.side && (escaping ? o.alive : targetable(o)); });
    if (!foes.length) {
      if (b.side === 'me' && (b.tactic || b.order) === 'focus') {
        // 적이 잠수해도 퇴각을 거두고 마지막으로 보인 위치의 포격 거리까지 접근한다.
        var monster = st.ships.find(function (o) { return o.side === 'en' && o.alive && o.monster; });
        var pos = monster && (monster.monsterPhase === 'submerged' ? monster.lastSeen : [monster.x, monster.y]);
        b.target = null; b.boardIntent = false; b.face = b.heading;
        b.moveTo = [b.x, b.y]; // 예전 일지에 잠수 위치가 없으면 그 자리에서 기다린다.
        if (pos) {
          var dx = b.x - pos[0], dy = b.y - pos[1], d = Math.hypot(dx, dy);
          var k = Math.min(1, gunRange(b) * FO().focusR / (d || 1));
          b.moveTo = slotGoal(b, [pos[0] + dx * k, pos[1] + dy * k], pos);
        }
      }
      return;
    }
    var near = foes.slice().sort(function (p, q) { return Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y); })[0];
    if (b.side === 'me') {
      if (escaping) { b.moveTo = retreatGoal(b, near); b.target = null; return; }
      if (b.order === 'parallel' || (b.order === 'manual' && !b.flag)) return;
      if (b.flag && b.tactic) { var o0 = b.order; b.order = b.tactic; allyThink(b, foes, near); b.order = o0; return; }   // 기함 전술 (기함 혼자일 때)
      if (b.flag) { if (b.target && !b.target.alive) b.target = null; if (!b.target && !b.moveTo) b.target = null; return; }
      allyThink(b, foes, near);
      return;
    }
    // enemy AI — 우리 기함이 가까이 있으면 기함을 노린다 (기함을 잡으면 이기니까)
    var mfl = st.myFlag;
    if (mfl && mfl.alive && near !== mfl && Math.hypot(mfl.x - b.x, mfl.y - b.y) < 1.4 * Math.hypot(near.x - b.x, near.y - b.y)) near = mfl;
    var kind = st.npc.kind;
    if (st.npc.tactic && enemyTactic(b, foes, near, mfl)) return;   // 이름난 해적의 전술 (js/systems/corsairs.js)
    enemyBrain(b, foes, near, kind);
  }
  /* 적의 생각 (2026-11-05 「적들의 움직임을 좀 더 전투에 적합하게」 — 조정값 G.BALANCE.navalAI)
     · 표적: 거리·부서진 정도·기함을 따져 고르고, 이미 동료 여럿이 노리는 배는 덜 고른다 (몰려다니지 않게). retarget초마다 다시 본다
     · 제 기함이 반 넘게 부서졌으면 가까운 배가 기함을 때리는 우리 배를 막는다
     · 백병전: 해적·갈고리 배는 선원이 넉넉하거나 상대가 다 부서졌을 때, 해군은 다 부서진 배에만
     · 사기: 해적·상선은 기함을 잃으면 routChance 확률로 달아난다 · 해군도 navyFlee 아래로 부서지면 물러난다
     · 움직임(moveShip): 우리 현측 앞으로 들어오지 않고 뱃머리·고물 쪽으로 돌아 들어온다 · 한쪽 포를 재는 동안 장전된 쪽으로 돌아선다 · 동료와 간격을 둔다 */
  function NAI() { return (G.BALANCE && G.BALANCE.navalAI) || {}; }
  /** 적이 우리 기함에 올라타려고 다가오면 알린다 — 배마다 한 번, 알림은 6초에 한 번까지 (줄줄이 뜨지 않게).
      호위선이 호위를 안 하고 있으면 「기함 호위」를 일러 준다 (QA 2026-11-06) */
  function boardWarn(b, fs) {
    if (b.boardWarned || !fs || !fs.alive || fs !== st.myFlag || b.side === fs.side) return;
    if (Math.hypot(fs.x - b.x, fs.y - b.y) > gunRange(b) * 1.6) return;
    var now = st.simT || 0;
    if (st.boardWarnT != null && now - st.boardWarnT < 6) return;
    b.boardWarned = true; st.boardWarnT = now;
    var idle = allies().some(function (m) { return !m.ally && m.order !== 'guard'; });
    log(b.name + U.jx(b.name, '이/가') + ' 기함에 올라타려고 다가온다!' + (idle ? ' — 함대 명령에서 기함 호위' : ''));
  }
  function num(v, d) { return v == null ? d : v; }
  function enemyBrain(b, foes, near, kind) {
    var K = NAI(), ef = st.enFlag, now = st.simT || 0;
    b.close = kind === 'pirate' ? num(K.pirateClose, 0.8) : 1;
    var flee = function () { b.moveTo = [b.x + (b.x - near.x) * 3, b.y + (b.y - near.y) * 3]; b.target = null; b.board = null; b.fleeing = true; };
    var fleeHp = kind === 'navy' ? num(K.navyFlee, 0.12) : 0.25;
    if (!b.noFlee && (kind === 'merchant' || b.hp < b.maxHp * fleeHp)) { flee(); return; }
    if (ef && !ef.alive && !b.flag && kind !== 'navy') {
      if (b.rout == null) { b.rout = U.chance(num(K.routChance, 0.6)); if (b.rout) log(b.name + U.jx(b.name, '이/가') + ' 기함을 잃고 달아난다!'); }
      if (b.rout) { flee(); return; }
    }
    // 표적
    var T = b.target && targetable(b.target) && b.target.side !== b.side ? b.target : null;
    if (!T || now >= (b.aiNext || 0)) {
      var rng0 = gunRange(b), best = null, bs = 1e9;
      foes.forEach(function (o) {
        if (o.monster) return;
        var d = Math.hypot(o.x - b.x, o.y - b.y);
        var crowd = st.ships.filter(function (x) { return x !== b && x.side === b.side && x.alive && x.target === o; }).length;
        var sc = d / rng0 + (o.hp / o.maxHp) * num(K.hpW, 0.8) + crowd * num(K.crowdW, 0.3) - (o.flag ? num(K.flagW, 0.5) : 0) - (o === T ? num(K.stickW, 0.35) : 0);
        if (sc < bs) { bs = sc; best = o; }
      });
      T = best || near; b.aiNext = now + num(K.retarget, 1.6) * U.rf(0.8, 1.2);
    }
    // 제 기함을 지킨다
    if (!b.flag && ef && ef.alive && ef.hp < ef.maxHp * num(K.guardHp, 0.5) && Math.hypot(ef.x - b.x, ef.y - b.y) < num(K.guardR, 700)) {
      var att = null, ad = gunRange(ef) * 1.3;
      foes.forEach(function (o) { var d = Math.hypot(o.x - ef.x, o.y - ef.y); if (d < ad) { ad = d; att = o; } });
      if (att) T = att;
    }
    // 백병전
    var awe = st.ships.some(function (o) { return o.side === 'me' && o.flag && o.alive && has(o, 'awe'); });
    var boardK = (awe ? 2.0 : 1.3) / (has(b, 'grapple') ? 1.25 : 1), crippled = T.hp < T.maxHp * num(K.boardHp, 0.35);
    var canBoard = !T.monster && !has(T, 'spikes') && autoBoard(b, T);
    var wants = (kind === 'pirate' || has(b, 'grapple')) ? (b.crew > T.crew * boardK || (crippled && b.crew > T.crew * 0.8)) : (kind === 'navy' && crippled && b.crew > T.crew * 1.2);
    if (T === st.myFlag && canBoard) {
      var soonHp = T.hp < T.maxHp * (num(K.boardHp, 0.35) + 0.2);   // 조금 더 부서지면 올라탈 적도 미리 알린다
      if (wants || ((kind === 'pirate' || has(b, 'grapple')) ? soonHp && b.crew > T.crew * 0.8 : kind === 'navy' && soonHp && b.crew > T.crew * 1.2)) boardWarn(b, T);
    }
    if (canBoard && wants) { b.board = T; b.target = T; b.moveTo = [T.x, T.y]; return; }
    b.board = null; b.target = T; b.moveTo = null;
    if (b.hp < b.maxHp * 0.45) b.close = Math.max(b.close, num(K.hurtClose, 1.15));   // 많이 부서졌으면 거리를 둔다
  }
  /** 다가갈 때: 우리 배의 현측 앞이면 뱃머리·고물 쪽 끝으로 돌아 들어온다 */
  function rakeApproach(b, t, d, rng) {
    var K = NAI();
    if (K.rake === false || has(t, 'bow') || t.monster || d > rng * num(K.rakeFar, 2.2)) return [t.x, t.y];
    var brg = Math.atan2(b.y - t.y, b.x - t.x), off = Math.abs(U.angDiff(brg, t.heading));   // 0 = 뱃머리 앞, π = 고물 뒤
    if (Math.abs(off - Math.PI / 2) > num(K.rakeArc, 0.7)) return [t.x, t.y];                   // 이미 끝 쪽이다
    var s = off < Math.PI / 2 ? 1 : -1, R0 = rng * num(K.rakeR, 0.6);
    return [t.x + Math.cos(t.heading) * s * R0, t.y + Math.sin(t.heading) * s * R0];
  }
  /** 서서 쏠 때: 표적 쪽 현측이 아직 장전 중이고 반대쪽이 장전됐으면 돌아선다 (한 번 돌면 잠시 그대로) */
  function loadedSide(b, side) {
    var K = NAI(), r = b.reload, now = st.simT || 0; if (!r || K.swap === false) return side;
    if (b.swapSide && now < (b.swapUntil || 0)) return b.swapSide;
    var idx = side > 0 ? 1 : 0;
    if (r[idx] > num(K.swapT, 1.2) && r[1 - idx] <= num(K.readyT, 0.3)) { b.swapSide = -side; b.swapUntil = now + num(K.swapHold, 3); return -side; }
    b.swapSide = null; return side;
  }
  function loadedBroadside(b, angle) {
    return angle - loadedSide(b, U.angDiff(angle, b.heading) > 0 ? 1 : -1) * Math.PI / 2;
  }
  /** 동료와 간격 — 목표점을 가까운 동료 반대쪽으로 민다 */
  function spread(b, goal) {
    var K = NAI(), SR = num(K.sepR, 130), k = num(K.sepK, 1.2), sx = 0, sy = 0;
    st.ships.forEach(function (o) { if (o === b || !o.alive || o.side !== b.side) return; var dx = b.x - o.x, dy = b.y - o.y, dd = Math.hypot(dx, dy); if (dd < SR && dd > 0.1) { sx += dx / dd * (SR - dd); sy += dy / dd * (SR - dd); } });
    return sx || sy ? [goal[0] + sx * k, goal[1] + sy * k] : goal;
  }
  B._ai = { enemyBrain: enemyBrain, rakeApproach: rakeApproach, loadedSide: loadedSide, spread: spread };   // 시험용
  // 직접 내린 백병전 명령은 기다리지 않는다. 포가 없는 배도 시간이 지나면 싸울 수 있다.
  function autoBoard(b, target) {
    return boardReady() && (!b.guns.n || target.hp <= target.maxHp * G.BALANCE.navalField.autoBoardHp);
  }
  // 전투 시작과 첫 포성 뒤 모두 기다린다. 포성이 없으면 두 시간을 합친다.
  function boardReady() {
    var F = G.BALANCE.navalField || {}, d = F.boardDelay || 0, ff = st.firstFireT != null ? st.firstFireT : d;
    return (st.simT || 0) >= Math.max(d, ff + (F.boardAfterFire || 0));
  }
  /** 이름난 해적의 전술 — true면 이번 생각은 끝
      swarm(아랍 해적): 부하 배는 갈고리를 걸고 뛰어든다 · 기함은 뒤에서 포를 쏘다가 부하가 다 없어지면 돌진
      crane(서양 사략 해적): 부하 배는 우리 기함을 학익진으로 감싸 포격만 · 기함은 사정거리 끝에서 쏜다 */
  /** 물러나는 목표점을 전장 원 ×0.75 안으로 자른다 — 이름난 해적 기함이 뒤로 물러나다 전장 밖으로 달아나 싸움이 끝나던 것 (QA 2026-10-23) */
  function inArena(p) {
    var r = Math.hypot(p[0], p[1]), lim = ARENA * G.BALANCE.navalField.tacticRadius;
    return r > lim ? [p[0] / r * lim, p[1] / r * lim] : p;
  }
  function enemyTactic(b, foes, near, mfl) {
    var tac = st.npc.tactic, T = mfl && mfl.alive ? mfl : near, ef = st.enFlag;
    var mates = st.ships.filter(function (o) { return o.side === 'en' && o.alive && !o.flag; });
    b.close = 1; b.board = null;
    if (tac === 'charge') {
      b.target = T; b.moveTo = null;
      if (b.flag && !has(T, 'spikes') && boardReady()) { boardWarn(b, T); b.board = T; }
      return true;
    }
    if (!b.flag && b.hp < b.maxHp * 0.2) return false;                     // 다 부서진 부하 배는 달아난다 (기본 생각으로)
    if (tac === 'swarm') {
      if (!b.flag) {
        var tg = has(near, 'spikes') ? T : near;                            // 쇠못 지붕에는 못 뛰어든다 — 다른 배를 노린다
        if (!has(tg, 'spikes')) boardWarn(b, tg);
        if (has(tg, 'spikes') || !boardReady()) { b.target = tg; b.moveTo = null; return true; }   // 첫머리에는 쏘면서 다가온다
        b.board = tg; b.target = tg; b.moveTo = [tg.x, tg.y]; return true;
      }
      if (mates.length) {
        // 기함: 부하들 뒤, 사정거리 끝에서 포를 쏜다 — 가까이 오면 물러난다
        var keep = gunRange(b) * 0.55, cl = null, cd = keep;
        foes.forEach(function (f) { var d = Math.hypot(f.x - b.x, f.y - b.y); if (d < cd) { cd = d; cl = f; } });
        if (cl) { var dx = b.x - cl.x, dy = b.y - cl.y, dl = Math.hypot(dx, dy) || 1; b.moveTo = inArena([b.x + dx / dl * 240, b.y + dy / dl * 240]); b.target = cl; }
        else { b.target = T; b.moveTo = null; b.close = 1.0; }
        return true;
      }
      if (!boardReady()) { b.target = T; b.moveTo = null; return true; }
      if (!st.charged) { st.charged = true; log('적 기함 ' + b.name + U.jx(b.name, '이/가') + ' 돛과 노를 다 써서 돌진해 온다!'); }
      if (has(T, 'spikes')) { b.target = T; b.moveTo = null; b.close = 0.5; return true; }
      boardWarn(b, T);
      b.board = T; b.target = T; b.moveTo = [T.x, T.y];
      return true;
    }
    if (tac === 'crane') {
      if (b.flag || !ef || !ef.alive) {
        var keep2 = gunRange(b) * 0.5, cl2 = null, cd2 = keep2;
        foes.forEach(function (f) { var d = Math.hypot(f.x - b.x, f.y - b.y); if (d < cd2) { cd2 = d; cl2 = f; } });
        if (cl2) { var ex = b.x - cl2.x, ey = b.y - cl2.y, el2 = Math.hypot(ex, ey) || 1; b.moveTo = inArena([b.x + ex / el2 * 240, b.y + ey / el2 * 240]); b.target = cl2; }
        else { b.target = T; b.moveTo = null; b.close = 1.05; }
        return true;
      }
      var K = FO(), idx = mates.indexOf(b), th0 = Math.atan2(ef.y - T.y, ef.x - T.x), step = K.craneStep || 0.62;
      var wing = Math.ceil((idx + 1) / 2), sgn = idx % 2 ? -1 : 1;
      var th = th0 + sgn * Math.min(wing * step, K.craneMax || 1.45), R0 = gunRange(b) * (K.craneR || 0.72);
      var slot = [T.x + Math.cos(th) * R0, T.y + Math.sin(th) * R0];
      b.target = T; b.moveTo = slotGoal(b, slot, [T.x, T.y], sgn); b.crane = { T: T, th: th, R: R0 };
      return true;
    }
    return false;
  }
  function moveShip(b, dt, fleetPace, motion) {
    var goal = null;
    if (b.halt) goal = null;                                                           // 방향키 조타: Space로 세움
    else if (b.steer != null) {
      goal = [b.x + Math.cos(b.steer) * 400, b.y + Math.sin(b.steer) * 400];            // 방향키 조타: 그 방위로 계속
      var ed = Math.hypot(b.x, b.y);
      if (ed > ARENA * 0.8 && !st.edgeWarned) { st.edgeWarned = true; UI.toast('전장 가장자리입니다! 이대로 가면 기함이 전장을 벗어납니다.', 'boot', 3000); }
      else if (ed < ARENA * 0.65) st.edgeWarned = false;
    }
    else if (b.moveTo) goal = b.moveTo;
    else if (targetable(b.target)) {
      // stand off at gun range and present the broadside
      var t = b.target, d = Math.hypot(t.x - b.x, t.y - b.y), rng = gunRange(b) * (b.close || 1);   // b.close: 함대 명령마다 붙는 거리 (일제 공격은 가까이, 포격전은 멀리)
      var ang = Math.atan2(t.y - b.y, t.x - b.x);
      // 달아나는 적(부서진 해적·상선)을 쫓을 때: 양현 포를 재는 동안은 곧장 쫓고, 장전이 끝나면 옆을 대어 쏜다 — 속력이 비슷하면 거리 끝에서 맴돌기만 하던 것 (2026-11-02)
      var chase = t.fleeing && b.reload && Math.min(b.reload[0], b.reload[1]) > 0.4;
      var foeAI = b.side === 'en' && !b.monster;   // 적의 움직임 (rakeApproach · loadedSide · spread — 2026-11-05)
      if (b.board === t || (b.boardIntent && b.side === 'me') || chase) goal = [t.x, t.y];
      else if (d > rng * 0.85) goal = foeAI ? rakeApproach(b, t, d, rng) : [t.x, t.y];
      else if (has(b, 'ram') || (has(b, 'bow') && !has(b, 'dragon'))) goal = [t.x, t.y];      // 뱃머리를 적에게 겨눈다 (충파·뱃머리 포)
      else {
        var bearing = foeAI ? loadedBroadside(b, ang) : nearBroadside(b.heading, ang);
        goal = [b.x + Math.cos(bearing) * 100, b.y + Math.sin(bearing) * 100];
      }
      if (foeAI && b.board !== t) goal = spread(b, goal);
    }
    var v = speedOf(b), ctl = G.BALANCE.navalControl, own = b.side === 'me';
    if (fleetPace != null) v = Math.min(v, fleetPace);
    var escaping = own && (st.retreat || b.order === 'retreat');
    var tactic = b.tactic || b.order;
    var orderedTurn = escaping || own && (tactic === 'focus' ||
      (tactic === 'gun' && b.target && Math.hypot(b.x - b.target.x, b.y - b.target.y) < gunRange(b) * FO().gunKeep));
    if (b.noFlee && goal && Math.hypot(goal[0], goal[1]) > ARENA) goal = inArena(goal);
    if (goal && !escaping && !b.halt && b.steer == null) goal = navGoal(b, goal);   // 퇴각은 이미 구한 물길을 따른다
    if (b.halt || (escaping && !goal)) v = 0;
    else if (goal) {
      var want = Math.atan2(goal[1] - b.y, goal[0] - b.x);
      var dd = Math.hypot(goal[0] - b.x, goal[1] - b.y);
      var slowR = ctl.slowRadius * battleSpeedK();   // 빨라진 만큼 일찍 줄인다
      if (escaping) {
        // 중간 굽이는 통과하고, 뱃머리를 크게 돌려야 하는 좁은 길에서는 미리 속력을 줄인다.
        if (b.escapeRoute && b.escapeRoute.i < b.escapeRoute.pts.length - 1) v *= Math.min(1, dd / slowR);
      } else if (b.stationSpeed != null && goal === b.moveTo) {
        v = b.stationSpeed; want = b.face;
      } else if (b.moveTo && !b.boardIntent && !b.board && (!b.flag || b.tactic)) {
        v *= Math.min(1, dd / slowR);
        if (b.face != null && dd < FO().slotR) { v = 0; want = b.face; }
      } else if (b.moveTo && b.flag && own && !b.boardIntent && !b.board) {
        // 바다를 눌러 보낸 기함: 그 자리에 다가가며 속력을 줄여 크게 지나치지 않는다 (2026-11-02 — 해전 속력을 올리며 함께)
        var dm = Math.hypot(b.moveTo[0] - b.x, b.moveTo[1] - b.y);
        if (dm < 20) { b.moveTo = null; b.halt = true; v = 0; } else v *= Math.min(1, Math.max(0.35, dm / slowR));
      } else if (b.moveTo && dd < 20) { b.moveTo = null; v = 0; }
      var diff = U.angDiff(b.heading, want);
      var turn = (orderedTurn ? ctl.orderTurn : own ? ctl.turn : 0.7) * b.turn * dt;
      b.heading += U.clamp(diff, -turn, turn);
      if (own) v *= Math.max(orderedTurn ? 0 : ctl.turnSlow, Math.cos(diff)); // 반대 명령이면 먼저 감속하며 뱃머리를 돌린다.
    } else v *= 0.35;
    // 관성: 앞뒤 속력은 천천히 붙고 줄며, 뱃머리를 돌려도 진행 방향은 뒤늦게 따라온다 (옆 미끄러짐)
    var hx = Math.cos(b.heading), hy = Math.sin(b.heading), h0 = b.prevH == null ? b.heading : b.prevH;
    if (!b.vel) b.vel = [hx * v * 0.6, hy * v * 0.6];
    var along = b.vel[0] * hx + b.vel[1] * hy, latv = -b.vel[0] * hy + b.vel[1] * hx;
    var decel = orderedTurn ? ctl.orderBrake : own ? ctl.decel : BFX.decel;
    along += (v - along) * (1 - Math.exp(-dt / (v > along ? (own ? ctl.accel : BFX.accel) : decel)));
    latv *= Math.exp(-dt / (own ? ctl.lateral : BFX.lateral));
    b.vel = [hx * along - hy * latv, hy * along + hx * latv];
    if (motion) {
      // 함대 조타 때는 같은 물길을 같은 속도로 움직여 선회 중에도 배 사이의 간격을 유지한다.
      if (!motion.vel) {
        var vx = b.vel[0], vy = b.vel[1];
        if ((vx || vy) && motion.ships.some(function (ship) { return terrainBlocked(ship.x + vx * dt, ship.y + vy * dt, ship); })) {
          motion.ships.forEach(function (ship) { ship.halt = true; ship.steer = null; });
          UI.toast('함대의 진로가 해안에 막혀 멈춥니다.', 'anchor', 2200);
          motion.vel = [0, 0];
        } else motion.vel = b.vel;
      }
      b.vel = motion.vel.slice();
      along = b.vel[0] * hx + b.vel[1] * hy;
      latv = -b.vel[0] * hy + b.vel[1] * hx;
    }
    var ox = b.x, oy = b.y;
    b.x += b.vel[0] * dt; b.y += b.vel[1] * dt;
    var shoreHit = resolveTerrain(b, ox, oy);
    unstick(b, goal ? Math.atan2(goal[1] - b.y, goal[0] - b.x) : b.heading, !b.halt && !!goal && b.steer == null && v > 3, dt);   // 방향키로 모는 동안은 손대지 않는다
    b.spd = shoreHit ? along * 0.18 : along; b.lat = latv; b.turnRate = U.angDiff(h0, b.heading) / Math.max(1e-4, dt); b.prevH = b.heading;
    if (b.fx) G.SeaFX.step(b.fx, { x0: ox, y0: -oy, x: b.x, y: -b.y, h: -b.heading, vx: b.vel[0] * BFX.day, vy: -b.vel[1] * BFX.day, lat: -latv * BFX.day, fwd: along * BFX.day, turn: -b.turnRate * BFX.day, days: dt / BFX.day }, { len: b.len, wid: b.len * 0.3, ref: BFX.ref, type: b.type });
    if (b.side === 'me' && b.boardIntent && targetable(b.target) && Math.hypot(b.target.x - b.x, b.target.y - b.y) < boardRange(b) + 5 && !st.busy) {
      if (b.order === 'charge') b.order = 'attack';
      b.boardIntent = false; boarding(b.target, b, false);
    }
    // enemy boarding attempt
    if (b.board && b.board.alive && Math.hypot(b.board.x - b.x, b.board.y - b.y) < boardRange(b) && !st.busy) { var tgt = b.board; b.board = null; boarding(tgt, b, true); }
    // ship separation
    if (b.ramCd > 0) b.ramCd -= dt;
    st.ships.forEach(function (o) {
      if (!b.alive || o === b || !targetable(o) || (motion && motion.ships.indexOf(o) >= 0)) return;
      var dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy);
      // 충파: 뱃머리로 적선을 들이받는다
      if (has(b, 'ram') && o.side !== b.side && b.ramCd <= 0 && d < 34 + (b.len + o.len) * 0.18 && !st.busy && Math.abs(U.angDiff(b.heading, Math.atan2(-dy, -dx))) < 0.7) {
        var rd = (8 + b.t.hp * 0.12) * U.rf(0.8, 1.2) * armorK(o);
        if (!musicActive(o, 'guard')) {
          var rearRam = attacksFromRear(b, o);
          if (rearRam) rd *= G.BALANCE.navalRearHit.damage;
          o.hp -= rd;
          var ramLoss = o.monster ? 0 : Math.ceil(o.crew * 0.05);
          if (!o.monster) o.crew = Math.max(0, o.crew - ramLoss);
          if (rearRam) dmgNumber(o, rd, ramLoss, null, true);
        }
        if (!musicActive(b, 'guard')) b.hp -= 1.5;
        b.ramCd = 5;
        st.fx.push({ kind: 'hit', x: (b.x + o.x) / 2, y: (b.y + o.y) / 2, t: 0, life: 0.8 });
        waterFx('ram', o, b.heading); tremor(b, G.FX.waterSplash.tremor.ram); tremor(o, G.FX.waterSplash.tremor.ram);
        var bn = shipLabel(b), on = shipLabel(o);
        log(bn + U.jx(bn, '이/가') + ' ' + on + U.jx(on, '을/를') + ' 들이받았다!');
        var I3 = IMP(); o.hitT = I3.shipFlash; jolt(o, o.x - b.x, o.y - b.y, I3.knock); jolt(b, b.x - o.x, b.y - o.y, I3.knock * 0.4);
        hitstop(I3.hitstopRam); shake(I3.shakeClash * 0.8); flash(I3.flashClash * 0.6);
        if (G.Audio) G.Audio.sfx('cannon');
        settleHit(o);
        settleHit(b);
      }
      if (d < 40 && d > 0.1) { b.x += dx / d * (40 - d) * 0.5; b.y += dy / d * (40 - d) * 0.5; }
    });
    if (!b.alive) return;
    if (resolveTerrain(b, ox, oy)) b.spd *= 0.18;       // 다른 배와 밀려난 뒤에도 섬 안으로 들어가지 않는다
    // fleeing off the arena
    var dist = Math.hypot(b.x, b.y);
    if (dist > ARENA) {
      var ux = b.x / dist, uy = b.y / dist;
      if (b.noFlee || (!escaping && own && (tactic === 'gun' || tactic === 'focus'))) {
        // 사건의 적 기함과 포격전·일제 공격 중인 아군은 관성이나 충돌로 이탈하지 않는다.
        b.x = ox; b.y = oy;
        var outward = Math.max(0, b.vel[0] * ux + b.vel[1] * uy);
        b.vel[0] -= outward * ux; b.vel[1] -= outward * uy;
      } else if (terrainBlocked(b.x + ux * G.BALANCE.navalField.escapeClearance, b.y + uy * G.BALANCE.navalField.escapeClearance, b)) {
        b.x = ux * (ARENA - 4); b.y = uy * (ARENA - 4); b.vel[0] *= 0.1; b.vel[1] *= 0.1;
        if (b.side === 'me' && b.flag && (!st.escapeWarn || st.t - st.escapeWarn > 3)) { st.escapeWarn = st.t; UI.toast('이쪽 퇴각로는 육지로 막혀 있습니다!', 'anchor', 3000); }
      } else {
        b.alive = false; b.fled = true; b.sink = 1;
        if (b.side === 'en') log(b.name + U.j(b.name, '이/가').slice(b.name.length) + ' 달아났다.');
        else log(b.name + '호가 전장을 벗어났다.');
      }
    }
  }
  /** 포격실·해병 대기실의 힘은 플레이어 함대의 배마다 보탠다. */
  function cabinK(b, type) { return b.side === 'me' && G.Cabins && S().fleet.ships.indexOf(b.src) >= 0 ? G.Cabins.fx(type, type) : 0; }
  function gunRange(b) { return R.navalGunRange(G.CANNON[b.guns.type] || G.CANNON.saker); }
  /** 실제 발사 판정과 사거리 안내가 함께 쓰는 포별 범위. 약한 근접·추격포도 같은 재장전을 쓴다. */
  function gunZones(b, side) {
    var rng = gunRange(b), bow = has(b, 'bow') && !has(b, 'dragon'), dragon = has(b, 'dragon');
    var angle = b.heading + (side === 2 ? 0 : side === 0 ? -Math.PI / 2 : Math.PI / 2);
    if (side === 2) return bow || dragon ? [{ angle: angle, half: 0.6, range: rng, part: bow ? 2 : 1 }] : [];
    if (bow) return [{ angle: angle, half: 1.2, range: Math.min(90, rng), part: 0.25, strict: true }];
    var zones = [{ angle: angle, half: 0.95, range: rng, part: 1 }, { angle: angle, half: Math.PI, range: Math.min(90, rng), part: 0.5, strict: true }];
    if (side === 0 && !dragon) zones.push({ angle: angle, half: Math.PI, range: rng * 0.7, part: 0.2, strict: true });
    return zones;
  }
  function gunPower(zones, distance, angle) {
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      if ((z.strict ? distance < z.range : distance <= z.range) && Math.abs(U.angDiff(z.angle, angle)) <= z.half) return z.part;
    }
    return 0;
  }
  function gunReloadTime(b, gunSk) {
    var c = G.CANNON[b.guns.type] || G.CANNON.saker;
    return c.reload * ((1.25 - gunSk * 0.12) / 1.13) / (1 + cabinK(b, 'gun') * 0.5) * (ammoType(b.guns.ammo).reload || 1) * (1.4 - 0.4 * Math.min(1, b.crew / Math.max(1, b.crew0))) * (has(b, 'gundeck') ? 0.85 : 1) * (b.side === 'me' && !R.captain(b.src) ? 1.1 : 1);
  }
  function gunneryGuide() {
    var diff = S().settings && S().settings.diff || 'normal', b = flagship();
    if ((diff !== 'easy' && diff !== 'normal') || !b || b.monster || b.guns.n <= 0) return null;
    var total = gunReloadTime(b, R.shipSkill(b.src, 'gun'));
    return { ship: b, held: !!st.holdFire, mounts: [0, 1, 2].map(function (side) {
      var left = Math.max(0, b.reload[side] || 0), cycle = b.reloadTotal && b.reloadTotal[side] || Math.max(total, left);
      return { side: side, zones: gunZones(b, side), left: left, progress: left <= 0 ? 1 : U.clamp(1 - left / Math.max(cycle, left), 0, 1), ready: left <= 0 };
    }).filter(function (m) { return m.zones.length; }) };
  }
  function rapidActive(b) {
    return b && b === st.myFlag && b.alive && b.guns.n > 0 && R.hasItem('rapidgun');
  }
  function gunnery(b, dt) {
    if (st.holdFire && b.side === 'me') { b.reload = b.reload.map(function (t) { return Math.max(0, t - dt); }); return; }
    var c = G.CANNON[b.guns.type] || G.CANNON.saker;
    // 포술은 그 배 선장의 것 (기함은 제독·부관, 다른 배는 선장, 선장이 없으면 갑판장 — 재장전이 느리다)
    var gunSk = b.side === 'me' ? R.shipSkill(b.src, 'gun') : (st.npc.kind === 'navy' ? 2 : 1);
    var reloadT = gunReloadTime(b, gunSk), rng = gunRange(b);
    // 0·1: 왼쪽·오른쪽 현측 / 2: 뱃머리 (뱃머리 포·용머리 포구)
    for (var side = 0; side < 3; side++) {
      var zones = gunZones(b, side); if (!zones.length) continue;
      b.reload[side] -= dt;
      // 포대별로 한 번만 더 쏜다. 두 번째 포격은 원래 장전 시간을 바꾸지 않는다.
      var repeat = b.rapid && b.rapid[side];
      if (repeat) {
        if (st.simT < repeat.at) continue;
        b.rapid[side] = null;
        if (!rapidActive(b) || !targetable(repeat.target)) continue;
      } else if (b.reload[side] > 0 || b.guns.n <= 0) continue;
      var sAng = zones[0].angle;
      var tgt = null, best = 1e9, part = 1;
      st.ships.forEach(function (o) {
        if (repeat && o !== repeat.target) return;
        if (!targetable(o) || o.side === b.side) return;
        var dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy);
        if (d > rng) return;
        var k = gunPower(zones, d, Math.atan2(dy, dx));
        if (!k) return;
        var commanded = b.boardIntent || b.board || (b.side === 'en' ? st.npc.tactic === 'charge' : ['attack', 'focus', 'crane', 'formation'].indexOf(b.tactic || b.order) >= 0);
        var dk = commanded && o === b.target ? -1 : d / k * (o === b.target ? 0.6 : 1); // 명시한 표적이 사각 안에 있으면 최우선
        if (dk < best) { best = dk; tgt = o; part = k; }
      });
      if (!tgt) continue;
      if (!repeat) {
        b.reload[side] = reloadT;
        if (!b.reloadTotal) b.reloadTotal = b.reload.slice();
        b.reloadTotal[side] = reloadT; // 이번 장전 주기: 도중에 선원 수가 달라져도 게이지가 튀지 않는다.
        if (rapidActive(b)) {
          if (!b.rapid) b.rapid = [];
          b.rapid[side] = { at: st.simT + G.BALANCE.navalItems.rapidDelay, target: tgt };
        }
      } else if (!st.rapidShown) {
        st.rapidShown = true;
        log(G.T('속사포') + ' ×2 · ' + tgt.name);
      }
      var dist = Math.hypot(tgt.x - b.x, tgt.y - b.y);
      fire(b, tgt, c, dist, rng, gunSk, part < 1 || side === 2 ? Math.atan2(tgt.y - b.y, tgt.x - b.x) : sAng, part, side);
    }
  }
  function ammoType(id) {
    return Object.prototype.hasOwnProperty.call(G.NAVAL_AMMO, id) ? G.NAVAL_AMMO[id] : G.NAVAL_AMMO.round;
  }
  var musicCalls = { cannon: '브릴란테', speed: '프레스티시모', guard: '비바체' };
  function musicActive(ship, effect) {
    var music = st.music;
    return ship.side === 'me' && music && music.effect === effect && (st.simT || 0) < music.until;
  }
  function tryBattleMusic(ship) {
    if (ship.side !== 'me' || st.music || !st.myFlag || !st.myFlag.alive || st.myFlag.src !== G.Cabins.flagship()) return;
    var cfg = G.BALANCE.navalMusic;
    var ready = G.Cabins.ensembles().some(function (band) { return band.n >= cfg.minPlayers; });
    if (!ready || !U.chance(cfg.chance)) return;
    var effect = U.pick(Object.keys(musicCalls));
    // 연주가 끝나도 이 기록은 남긴다. 해전 일지를 불러오면 같은 종료 시각부터 이어진다.
    st.music = { effect: effect, until: (st.simT || 0) + cfg.seconds };
    var bonus = effect === 'cannon' ? '포격 위력 ×' + cfg.cannonPower : effect === 'speed' ? '이동 속도 ×' + cfg.speed : '무적';
    log('합주단 「전율하라! ' + musicCalls[effect] + '!」 아군 ' + bonus + ' · ' + cfg.seconds + '초');
  }
  function fire(b, t, c, d, rng, gunSk, sAng, part, side) {
    if (!targetable(t)) return;
    tryBattleMusic(b);
    var musicPower = musicActive(b, 'cannon') ? G.BALANCE.navalMusic.cannonPower : 1;
    if (st.firstFireT == null) st.firstFireT = st.simT || 0;   // 첫 포성 (boardReady)
    var look = gunLook(c.id), shot = ammoLook(b.guns.ammo), K = cannonFX(), FL = K.flight, wd = windDrift();
    var dragon = b.type === 'geobukseon' && side === 2, DF = G.FX.dragonFire;
    var dodgeChance = !dragon && t.side === 'me' && S().fleet.ships.indexOf(t.src) >= 0 ? G.Cabins.cannonDodge() : 0;
    var shots = Math.max(1, Math.round(b.guns.n / 2 * (part || 1)));
    var fromRear = attacksFromRear(b, t);
    var ammo = ammoType(b.guns.ammo), acc = c.acc * (ammo.acc || 1) * (1 + gunSk * 0.1) * (1.15 - 0.5 * d / rng);
    if (b.side === 'me') { var bonus = R.fleetBonus('battle', null, b.src); acc *= 1 + bonus; if (R.hasItem('shells')) acc *= 1.05; }
    else if (G.FigFx) acc *= G.FigFx.enemyAccK();   // 전설 「떨리는 포수」 (js/systems/figfx.js)
    var careerBaseAcc = acc;
    if (b.side === 'me' && G.SkillCombos) acc *= G.SkillCombos.factor('cannonAccuracy');
    if (b.side === 'me' && G.Career) acc += G.Career.accuracy(b.src === S().fleet.ships[0], careerBaseAcc);
    if (G.Audio && st.sfxT !== Math.floor(st.t * 4)) { st.sfxT = Math.floor(st.t * 4); G.Audio.sfx('cannon', look.size >= 1.3 ? 0 : 2); }
    attackFeel(b, 'fire', look.size);
    if (b.side === 'me') { var I0 = IMP(); flash(I0.flashFire * look.size, '255,226,170'); }
    jolt(b, -Math.cos(sAng), -Math.sin(sAng), (2 + Math.min(3, shots * 0.4)) * look.size * (look.recoil || 1));
    if (part >= 1 && shots > 1 && !dragon) {
      cannonParticle({ kind: 'broadsideWave', x: b.x + Math.cos(sAng) * b.len * FL.muzzleOffset,
        y: b.y + Math.sin(sAng) * b.len * FL.muzzleOffset, ang: sAng, size: look.muzzle, beam: b.len,
        vx: wd[0], vy: wd[1], t: 0, life: K.broadsideWave.life });
    }
    for (var i = 0; i < shots; i++) {
      var hit = U.chance(U.clamp(acc, 0.05, 0.95));
      var dodged = hit && dodgeChance > 0 && U.chance(dodgeChance);
      if (dodged) hit = false;
      var fwd = part >= 1 && sAng === b.heading ? b.len * 0.45 : 0;
      var ox = b.x + Math.cos(b.heading) * ((i - shots / 2) * (b.len / shots) * (fwd ? 0.1 : 0.8) + fwd), oy = b.y + Math.sin(b.heading) * ((i - shots / 2) * (b.len / shots) * (fwd ? 0.1 : 0.8) + fwd);
      if (dragon) { ox = b.x + Math.cos(b.heading) * b.len * DF.muzzleForward; oy = b.y + Math.sin(b.heading) * b.len * DF.muzzleForward; }
      var dur = 0.35 + d / 900 + i * 0.03;
      var lx = t.vel ? t.vel[0] * dur : 0, ly = t.vel ? t.vel[1] * dur : 0;   // 움직이는 배는 포탄이 닿을 때의 자리를 겨눈다 (빨라진 배 뒤에 물기둥이 서지 않게)
      var tx = t.x + lx, ty = t.y + ly;
      if (dodged) {
        // 피한 탄은 배 옆 바다에 떨어진다. 발사 때 정한 자리는 전투 일지에도 남는다.
        var offset = t.len * K.dodge.clearance * (i % 2 ? 1 : -1);
        tx -= Math.sin(t.heading) * offset;
        ty += Math.cos(t.heading) * offset;
      } else {
        tx += U.rf(-18, 18) + (hit ? 0 : U.rf(-50, 50));
        ty += U.rf(-18, 18) + (hit ? 0 : U.rf(-50, 50));
      }
      var mx = ox + Math.cos(sAng) * b.len * FL.muzzleOffset, my = oy + Math.sin(sAng) * b.len * FL.muzzleOffset;
      if (dragon) { mx = ox; my = oy; }
      var launch = Math.min(i * FL.stagger, dur * FL.maxDelay), smokeDelay = launch / battleSpeed();
      var power = c.dmg * U.rf(0.6, 1.2) * (b.side === 'me' && R.hasItem('shells') ? 1.4 : 1) * (has(b, 'heavygun') ? 1.2 : 1) * (1 + cabinK(b, 'gun')) * (b.side === 'me' && G.SkillCombos ? G.SkillCombos.factor('cannonPower') : 1) * (b.side === 'me' ? orderDmg(b, t) : st.npc.tactic === 'crane' ? envelop(t, 'en') : 1);
      st.balls.push({ x: ox, y: oy, mx: mx, my: my, launch: launch, tx: tx, ty: ty, t: 0, dur: dur, hit: hit, dodged: dodged, rearCritical: hit && fromRear, gun: c.id, ammo: b.guns.ammo, dmg: power * musicPower, kill: c.kill || 1, target: t, from: b });   // mx·my·launch는 그림 전용
      if (dragon) { var ball = st.balls[st.balls.length - 1]; ball.dragonFire = true; ball.element = 'fire'; ball.launchHeight = b.len * DF.muzzleHeight; ball.dmg *= G.BALANCE.dragonFire.directK; my -= ball.launchHeight; }
      cannonParticle({ kind: 'powderSmoke', pale: true, x: mx + Math.cos(sAng) * 4, y: my + Math.sin(sAng) * 4, vx: wd[0] + Math.cos(sAng) * 24, vy: wd[1] + Math.sin(sAng) * 24, t: -smokeDelay, delay: 0.035, life: K.muzzleSmokeLife, r: K.muzzleSmokeRadius * look.smoke, seed: U.rf(0, 6.28) });
      cannonParticle({ kind: 'muzzle', x: mx, y: my, ang: sAng, t: -smokeDelay, life: K.muzzleLife * (look.flash || 1) * (shot.flash || 1), s: U.rf(1.1, 1.5) * look.muzzle, width: look.width, warm: look.warm });
      for (var sp3 = 0; sp3 < 3; sp3++) { var a3 = sAng + U.rf(-0.35, 0.35) * look.spread, v3 = U.rf(160, 280); cannonParticle({ kind: 'spark', x: mx, y: my, vx: Math.cos(a3) * v3, vy: Math.sin(a3) * v3, t: -smokeDelay, life: U.rf(0.15, 0.3) }); }
    }
  }
  function cannonDamage(ship, damage) {
    var cfg = G.BALANCE.navalGunnery, now = st.simT || 0, hp = Math.max(1, ship.maxHp);
    var pressure = Math.max(0, (ship.salvoPressure || 0) - (now - (ship.salvoAt || 0)) * hp * cfg.pressureRecovery);
    var reduced = damage * cfg.damage / (1 + pressure / (hp * cfg.pressureScale));
    ship.salvoAt = now; ship.salvoPressure = pressure + reduced;
    return reduced;
  }
  function damageRig(ship, wear) {
    var K = G.BALANCE.navalGunnery, now = st.simT || 0;
    if ((ship.rigUntil || 0) <= now) ship.rigDrag = 0;
    ship.rigDrag = Math.min(K.rigCap, (ship.rigDrag || 0) + wear);
    ship.rigUntil = now + K.rigSeconds;
    if (ship.rigDrag < K.mastBreak || (ship.mastsLost || 0) >= ship.sails.length) return;
    ship.mastsLost = (ship.mastsLost || 0) + 1;
    ship.rigDrag -= K.mastBreak;
    var fall = cannonFX().mastFall;
    cannonParticle({ kind: 'mastFall', x: ship.x, y: ship.y, ang: ship.heading, len: ship.len, t: 0, life: fall.time });
    log(shipLabel(ship) + '의 마스트가 부러졌다!');
  }
  function updateBalls(dt) {
    for (var i = st.balls.length - 1; i >= 0; i--) {
      var k = st.balls[i];
      if (k.radial && G.SeaMonsters) {
        var victim = G.SeaMonsters.projectileHit(k, st, dt);
        if (victim) { k.target = victim; k.hit = true; k.tx = victim.x; k.ty = victim.y; k.t = k.dur; }
      }
      k.t += dt;
      if (k.t >= k.dur) {
        st.balls.splice(i, 1);
        if (k.hit && targetable(k.target) && !musicActive(k.target, 'guard')) {
          var t = k.target;
          var dmg = k.dmg * (1 - (t.side === 'me' ? R.fleetBonus('hp', null, t.src) : 0)) * 1.1 * armorK(t) * (k.radial && t.side === 'me' ? Math.max(0.5, 1 - R.fleetBonus('monster', null, t.src)) : 1);
          // 수호 유물(성 게오르기우스의 방패 — js/data/relics.js ward 'fire'): 용머리 배의 불길·불 뿜는 괴물의 불덩이가 우리 배에 닿지 않는다
          var wardF = t.side === 'me' && (k.dragonFire || k.element === 'fire') && G.Ward ? G.Ward.item('fire') : null;
          if (wardF) { dmg = 0; if (!st.wardFireSaid) { st.wardFireSaid = 1; log('불길이 ' + wardF.name + ' 앞에서 갈라진다 — 우리 배에 불이 붙지 않는다!'); } }
          var ammo = ammoType(k.ammo);
          if (k.gun && !k.dragonFire && dmg > 0) dmg = cannonDamage(t, dmg);
          var direct = k.rearCritical ? dmg * G.BALANCE.navalRearHit.damage : dmg;
          var hull = direct * ammo.hull;
          // 잠수 호흡 장치로 기함의 파손을 응급 수리한다. 선원 피해와 화재는 그대로 둔다.
          if (t === st.myFlag && k.gun && !k.dragonFire) hull *= 1 - R.inventionBonus('leo_diving', 'hull');
          t.hp -= hull;
          var kill = 0;
          if (!t.monster && dmg > 0 && Math.random() < 0.5) {
            var loss = direct * 0.35 * (k.kill || 1) * (ammo.crew || 1) * (has(t, 'armor') ? 0.4 : has(t, 'raft') ? 1.5 : 1);
            if (k.gun && !k.dragonFire) {
              loss += t.crewWounds || 0;
              kill = Math.floor(loss); t.crewWounds = loss - kill;
            } else kill = Math.ceil(loss);
            t.crew = Math.max(0, t.crew - kill);
          }
          if (ammo.rig && dmg > 0 && t.hp > 0 && !t.monster) damageRig(t, ammo.rig);
          var water = k.element === 'water';
          if (water) waterBurst(k.tx, k.ty, k.tx - k.x, k.ty - k.y, hull, true);
          else hitBurst(k.tx, k.ty, k.tx - k.x, k.ty - k.y, hull, k.gun, k.ammo, t);
          if (k.dragonFire && t.hp > 0 && !wardF) {
            var FK = G.BALANCE.dragonFire, old = t.fireBurn;
            t.fireBurn = { left: FK.duration, clock: old ? old.clock || 0 : 0, dps: Math.max(old ? old.dps : 0, dmg / FK.directK * FK.dotK), fx: 0 };
          }
          if (ammo.burn && hull > 0 && t.hp > 0 && !t.monster && !(t.side === 'me' && G.Ward && G.Ward.item('fire'))) {
            var F = G.BALANCE.navalGunnery, fire0 = t.fireBurn;
            var spot = ((k.tx - t.x) * Math.cos(t.heading) + (k.ty - t.y) * Math.sin(t.heading)) / Math.max(1, t.len);
            t.fireBurn = { left: Math.max(F.burnSeconds * ammo.burn, fire0 ? fire0.left : 0), clock: fire0 ? fire0.clock : 0,
              dps: Math.max(dmg * ammo.hull * F.burnK, fire0 ? fire0.dps : 0), fx: fire0 ? fire0.fx : 0, ammo: k.ammo, spot: U.clamp(spot, -0.32, 0.32) };
          }
          dmgNumber(t, hull, kill, k.dragonFire ? 'dragon-fire' : k.gun, k.rearCritical);
          if (G.Audio && (!st.impactSoundAt || st.t >= st.impactSoundAt)) {
            var heavySound = gunLook(k.gun).size >= 1.3;
            if (water) { G.Audio.sfx('splash'); G.Audio.sfx('hit'); }
            else G.Audio.sfx(heavySound ? 'boom' : 'hit', heavySound ? 0 : 2);
            st.impactSoundAt = st.t + cannonFX().hitSoundGap;
          }
          // 타격감: 맞은 배가 번쩍이며 포탄 방향으로 밀리고, 잠깐 멈추고, 화면이 흔들린다
          var I1 = IMP(), mine = t.side === 'me', big = Math.min(1, hull / Math.max(1, t.maxHp) * 8);
          t.hitT = I1.shipFlash * (k.gun && !k.dragonFire ? cannonFX().ammoImpact.hullFlash : 1);
          jolt(t, k.tx - k.x, k.ty - k.y, I1.recoil * (0.7 + big));
          hitstop((mine ? I1.hitstopTaken : I1.hitstop) * (1 + big * 0.8));
          shake((mine ? I1.shakeTaken : I1.shakeHit) * (0.7 + big * 0.6) * (water ? G.FX.waterImpact.shakeK : 1));
          tremor(t, (mine ? 5 : 3.5) * (0.7 + big * 0.8));
          flash(mine ? I1.flashTaken : I1.flashHit, water ? '154,226,255' : mine ? '255,120,90' : '255,236,200');
          if (big > 0.7) zoomKick(I1.zoomHit);
          settleHit(t);
        } else {
          if (k.dodged && targetable(k.target) && !st.fx.some(function (f) { return f.kind === 'float' && f.ship === k.target; })) {
            var dodge = cannonFX().dodge;
            st.fx.push({ kind: 'float', ship: k.target, x: k.target.x, y: k.target.y - k.target.len * dodge.height,
              text: '회피', col: dodge.color, size: dodge.size, t: 0, life: dodge.life });
          }
          if (k.element === 'water') waterBurst(k.tx, k.ty, k.tx - k.x, k.ty - k.y, k.dmg, false);
          else cannonParticle({ kind: 'powderSpray', x: k.tx, y: k.ty, t: 0, life: cannonFX().sprayLife, s: k.gun ? gunLook(k.gun).size : 1, seed: U.rf(0, 6.28) });
        }
      }
    }
  }
  /** 포탄·충파 피해 배수: 덮개 장갑·겹판자는 줄이고 꿰맨 선체는 키운다 */
  function armorK(t) { var k = 1; if (has(t, 'armor')) k *= t.t.armor || 0.6; if (has(t, 'layered')) k *= 0.8; if (has(t, 'sewn')) k *= 1.2; return k; }
  /** 침몰 판정을 먼저 하고, 버텨낸 배라도 선원이 모두 쓰러졌으면 나포한다. */
  function settleHit(b) {
    if (b.hp <= 0) hullBreak(b);
    if (!b.alive || b.monster || b.crew > 0) return;
    b.alive = false; b.drifting = true;
    if (b.side === 'me') {
      seize(b, 0);
      log(b.name + '호의 선원이 전멸해 적에게 넘어갔다 — 이 싸움에 이기면 되찾는다.');
    } else { b.captured = true; log(b.name + '의 선원이 전멸했다.'); }
  }
  /** 선체가 버티지 못할 때: 수밀 격벽은 한 번 버티고, 뗏목은 가라앉지 않는다 */
  function hullBreak(t) {
    var tn = shipLabel(t);
    if (has(t, 'raft')) { t.hp = 1; if (!t.bulk) { t.bulk = true; log(tn + U.jx(tn, '은/는') + ' 부서졌지만 뗏목이라 가라앉지 않는다.'); } return; }
    if (has(t, 'bulkhead') && !t.bulk) { t.bulk = true; t.hp = Math.max(1, t.maxHp * 0.08); log(tn + '의 칸막이 선창이 물을 막았다! 가라앉지 않고 버틴다.'); return; }
    sinkShip(t);
  }
  function shipLabel(b) { return b.side === 'me' ? b.name + '호' : b.name; }
  function sinkShip(t) {
    t.alive = false; t.sunk = true; t.hp = 0;
    log(t.name + (t.side === 'me' ? '호가 침몰했다!' : U.j(t.name, '이/가').slice(t.name.length) + ' 침몰했다!'));
    if (G.Audio) { G.Audio.sfx('boom'); G.Audio.sfx('splash'); }   // 화약고가 터지고 가라앉는다
    st.fx.push({ kind: 'bigsplash', x: t.x, y: t.y, t: 0, life: 6, seed: Math.random(), len: t.len });
    waterFx('emerge', t);
    var I2 = IMP(); st.hsCool = 0; hitstop(I2.hitstopSink); shake(I2.shakeSink); flash(I2.flashSink, t.side === 'me' ? '255,110,80' : '255,240,210');
    st.fx.push({ kind: 'blast', x: t.x, y: t.y, t: 0, life: 0.5, r: t.len * 0.9 });
    hitBurst(t.x, t.y, U.rf(-1, 1), U.rf(-1, 1), 14); zoomKick(I2.zoomSink);
    st.fx.push({ kind: 'float', x: t.x, y: t.y - t.len * 0.5 - 118, text: t.side === 'me' ? '침몰' : '격침!', col: t.side === 'me' ? '255,120,100' : '255,222,120', size: 40, t: 0, life: 1.7 });   // 피해 숫자 위에
  }
  function log(t) { st.log.push(t); if (st.log.length > 6) st.log.shift(); UI.toast(t, 'cannon', 2600); }

  // ---------------------------------------------------------------- boarding & duel
  /** 백병전 시작: 두 배가 부딪친다 — 번쩍임·흔들림·넉백 */
  function clashFx(me, en, k) {
    var I = IMP(), mx = (me.x + en.x) / 2, my = (me.y + en.y) / 2;
    st.hsCool = 0; hitstop(I.hitstopRam * k); shake(I.shakeClash * k); flash(I.flashClash * k, '255,232,190');
    jolt(me, me.x - en.x, me.y - en.y, I.knock * 1.2 * k); jolt(en, en.x - me.x, en.y - me.y, I.knock * 1.2 * k);
    me.hitT = en.hitT = I.shipFlash;
    if (G.Audio) { G.Audio.sfx('creak'); setTimeout(function () { if (G.Audio) G.Audio.sfx('draw'); }, 260); }   // 뱃전이 부딪쳐 삐걱이고, 칼을 뽑아 건너간다
    for (var i = 0; i < 3; i++) st.fx.push({ kind: 'clash', x: mx + U.rf(-14, 14), y: my + U.rf(-14, 14), t: 0, life: 0.4, seed: Math.random(), s: 1.3 });
  }
  /** 백병전 한 판: 더 많이 쓰러진 쪽이 밀려나고, 칼 부딪치는 불꽃과 쓰러진 선원 수가 뜬다 */
  async function meleeRound(me, en, lostMe, lostEn, n, rearCritical) {
    var I = IMP(), mx = (me.x + en.x) / 2, my = (me.y + en.y) / 2;
    var push = I.knock * (0.5 + Math.min(1, Math.abs(lostMe - lostEn) / Math.max(1, lostMe + lostEn)));
    if (lostMe > lostEn) { jolt(me, me.x - en.x, me.y - en.y, push); jolt(en, me.x - en.x, me.y - en.y, push * 0.35); }
    else if (lostEn > lostMe) { jolt(en, en.x - me.x, en.y - me.y, push); jolt(me, en.x - me.x, en.y - me.y, push * 0.35); }
    else { jolt(me, me.x - en.x, me.y - en.y, push * 0.5); jolt(en, en.x - me.x, en.y - me.y, push * 0.5); }
    shake(I.shakeRound); flash(I.flashRound, lostMe > lostEn ? '255,150,120' : '255,236,200');
    if (lostEn) en.hitT = I.shipFlash; if (lostMe) me.hitT = I.shipFlash;
    for (var i = 0; i < 2; i++) st.fx.push({ kind: 'clash', x: mx + U.rf(-20, 20), y: my + U.rf(-20, 20), t: 0, life: 0.34, seed: Math.random(), s: 1 });
    // 쓰러진 선원 수: 배 이름표 위로 떠오른다
    if (lostEn) st.fx.push({ kind: 'float', x: en.x + U.rf(-8, 8), y: en.y - en.len * 0.5 - 44, text: (rearCritical ? G.T('후방 치명타!') + ' ' : '') + '−' + lostEn, col: '255,214,150', t: 0, life: 0.9 });
    if (lostMe) st.fx.push({ kind: 'float', x: me.x + U.rf(-8, 8), y: me.y - me.len * 0.5 - 44, text: '−' + lostMe, col: '255,130,110', t: 0, life: 0.9 });
    if (G.Audio && n % 2) G.Audio.sfx('sword');
    await U.sleep(I.roundDelay * 1000);
  }
  /** 백병전이 끝나고 갈고리를 풀면 두 배가 튕겨 떨어진다 (실제 속력) */
  function pushApart(me, en, v) {
    var dx = me.x - en.x, dy = me.y - en.y, d = Math.hypot(dx, dy) || 1;
    [[me, 1], [en, -1]].forEach(function (pr) { var b = pr[0]; if (!b.vel) b.vel = [0, 0]; b.vel[0] += dx / d * v * pr[1]; b.vel[1] += dy / d * v * pr[1]; });
    jolt(me, dx, dy, IMP().knock); jolt(en, -dx, -dy, IMP().knock);
  }
  function boardNearest() {
    if (st && (st.npc.monster || st.npc.monsters)) { UI.toast('해상 괴물은 포격과 충파로 쓰러뜨려야 합니다. 백병전·일기토는 없습니다.', 'cannon'); return; }
    var ship = (st.sel && commandable(st.sel) ? st.sel : flagship());
    if (!ship || st.over || st.busy) return;
    var foes = st.ships.filter(function (o) { return o.side === 'en' && targetable(o) && !o.monster; });
    if (!foes.length) return;
    var target = [ship.otarget, ship.target, mainTarget(foes)].find(function (o) { return foes.indexOf(o) >= 0; }) || foes[0];
    cancelFleetRetreat();
    if (ship.flag) {
      flagFormationOrder(ship);
      if (ship.order === 'parallel') setShipOrder(ship, 'manual');
      dropTactic(ship); ship.target = target; ship.moveTo = null; ship.boardIntent = true; ship.steer = null; ship.halt = false;
    } else setShipOrder(ship, 'charge', { target: target });
    UI.toast(shipLabel(ship) + ' — ' + target.name + '에 접근해 백병전을 겁니다.', 'sword');
    if (st.paused) B.pause(false);
    if (Math.hypot(target.x - ship.x, target.y - ship.y) < boardRange(ship) + 5) {
      if (ship.order === 'charge') ship.order = 'attack';
      ship.boardIntent = false; boarding(target, ship, false);
    }
  }
  async function boarding(enemy, mine, enemyStarted) {
    if (enemy.monster || mine.monster) { if (mine) mine.boardIntent = false; return; }
    if (st.busy) return;
    st.busy++;
    var s = S();
    var me = enemyStarted ? enemy : mine, en = enemyStarted ? mine : enemy; // me = player's ship
    if (me.side !== 'me') { var tmp = me; me = en; en = tmp; }
    var rearBoarding = !enemyStarted && attacksFromRear(me, en);
    var guarded = musicActive(me, 'guard');   // 백병전 동안 해전 시계는 멈춘다.
    // 쇠못 지붕: 적이 올라타지 못한다
    if (enemyStarted && has(me, 'spikes')) {
      var hurt = Math.max(1, Math.round(en.crew * U.rf(0.12, 0.2)));
      en.crew = Math.max(0, en.crew - hurt);
      await UI.say('적이 ' + me.name + '호에 뛰어들었지만 지붕의 쇠못에 찔려 나뒹군다! (적 ' + hurt + '명 쓰러짐)', G.Scenes.mateSpeaker('first'));
      if (en.crew <= 0) { en.alive = false; en.captured = true; en.drifting = true; }
      st.busy--; checkEnd(); return;
    }
    if (!enemyStarted && has(en, 'spikes')) {
      if (guarded) {
        await UI.say('지붕의 쇠못에 막혔지만 비바체의 가락 속에서 모두 무사히 돌아왔다!', G.Scenes.mateSpeaker('first'));
        st.busy--; checkEnd(); return;
      }
      var hurt2 = Math.max(1, Math.round(me.crew * U.rf(0.08, 0.14)));
      me.crew = Math.max(1, me.crew - hurt2);
      await UI.say(en.name + '의 지붕에 쇠못이 빽빽하다! 뛰어든 선원 ' + hurt2 + '명이 다쳐 물러났다. 저 배는 포로 부숴야 한다.', G.Scenes.mateSpeaker('first'));
      st.busy--; checkEnd(); return;
    }
    clashFx(me, en, 1);
    await UI.say(enemyStarted ? '적이 우리 배에 갈고리를 걸었다! 백병전이다!' : '갈고리를 걸어라! 적선에 뛰어든다!', G.Scenes.mateSpeaker('first'));
    // captain duel between flagships
    if (me.flag && en.flag && st.npc.kind !== 'merchant' && !st.dueled) {
      var px = G.Games.proxy(), pd = px && G.MATE[px.id];
      var nbN = st.npc.boss && (st.npc.boss.hist && G.HIST_FIG ? G.HIST_FIG[st.npc.boss.hist] : st.npc.boss.name ? st.npc.boss : null);   // 큰 해전의 적장 · 이름난 해적 (corsairs.js)
      var v = await UI.ask(nbN ? nbN.name + U.jx(nbN.name.replace(/\s*\(.*\)$/, ''), '이/가') + ' 칼을 뽑고 나섰다. "' + (st.npc.boss.line || '제독끼리 승부를 내자!') + '"' : '적의 두목이 나섰다. "제독끼리 승부를 내자!"', [{ label: '일기토를 받는다', value: 1 }].concat(pd ? [{ label: '부관 ' + pd.name + '에게 맡긴다', value: 2 }] : []).concat([{ label: '병사끼리 싸운다', value: 0 }]), {});
      if (v) {
        st.dueled = true;
        if (v === 2) await UI.say(U.pick(['제독께서 나서실 것까지 없습니다. 제가 상대하겠습니다!', '저런 녀석은 제게 맡기십시오.', '제독의 칼을 더럽힐 것 없습니다. 제가 나가지요.']), G.Scenes.mateSpeaker('first'));
        var bossZone = st.npc.zone || G.Ships.zone(st.center.lon, st.center.lat), bossStyle = A.fleetStyle(bossZone, st.npc.nation);
        var bossLook = st.npc.kind === 'pirate' ? 'pirate' : 'captain', bossSpec = A.npcSpec('boss' + st.t, 'captain', bossStyle);
        A.withImg(bossSpec, [A.rolePortraitKey(bossSpec), 'portraits/npc/' + bossLook + '_' + A.imageCulture(bossStyle)]);
        var boss = { name: st.npc.kind === 'pirate' ? '해적 두목' : '적 함장', look: bossLook, portrait: bossSpec, str: U.ri(55, 80), atk: U.ri(6, 12), def: U.ri(2, 6), skill: U.ri(0, 1), mar: U.ri(55, 78), int: U.ri(30, 60), cha: U.ri(30, 55) };
        var nb = st.npc.boss;   // 큰 해전: 이름난 적장이 나선다 (js/data/histfigures.js)
        if (nb && nb.hist && G.Hist) { var hs = G.Hist.speaker(nb.hist); boss.name = hs.name; boss.portrait = hs.portrait || boss.portrait; ['str', 'atk', 'def', 'skill', 'mar', 'int', 'cha', 'look'].forEach(function (k) { if (nb[k] != null) boss[k] = nb[k]; }); }
        else if (nb && nb.name) { var cs = st.npc.cap && G.Captains && G.Captains.speaker ? G.Captains.speaker(st.npc) : null; boss.name = nb.name; if (cs && cs.portrait) boss.portrait = cs.portrait; ['str', 'atk', 'def', 'skill', 'mar', 'int', 'cha', 'look'].forEach(function (k) { if (nb[k] != null) boss[k] = nb[k]; }); }
        boss.duelBoss = !!st.npc.boss;
        var res = await G.Games.duel(boss, { mate: v === 2 ? px : null, place: bossLook === 'pirate' ? 'bridge' : 'deck' });
        var ld = G.Games.lastDuel || {}, fm = ld.mate, fd = fm && G.MATE[fm.id];
        if (res === 'win') {
          var how = ld.how, lead = fd ? fd.name + U.jx(fd.name, '이/가') + ' ' : '';
          if (fm) { fm.loyal = Math.min(100, (fm.loyal || 70) + 8); UI.toast(fd.name + '의 충성이 올랐다. (명성 +' + G.Fame.add('bt', 5) + ')', 'sword', 3500); }
          if (how === 'capture') { var ransomG = U.ri(600, 1400); S().player.gold += ransomG; var fmC = G.Fame.add('bt', 8); await UI.say(lead + '두목을 사로잡자 적의 전의가 꺾였다! 적 함대가 항복했다! (두목의 몸값 금화 ' + U.num(ransomG) + '닢, 명성 +' + fmC + ')', {}); }
          else if (how === 'persuade') { var fmP = G.Fame.add('bt', 6); await UI.say(lead + '두목을 설득하자 두목이 칼을 거두었다. 적 함대가 피를 더 흘리지 않고 항복했다! (명성 +' + fmP + ')', {}); }
          else if (how === 'rout') await UI.say(lead + '호통에 두목이 달아나자 적이 우왕좌왕하다 항복했다!', {});
          else await UI.say(lead + '두목을 쓰러뜨리자 적의 전의가 꺾였다! 적 함대가 항복했다!', {});
          if (ld.secret && !st.npc.great) { S().player.notoriety += 2;   // 큰 해전(레판토 …)에서는 뒷말이 나지 않는다
            UI.toast('비밀무기를 쓴 일로 뒷말이 돈다. (악명 +2)', 'skull', 3500); }
          st.ships.forEach(function (o) { if (o.side === 'en' && o.alive) { o.alive = false; o.captured = true; } });
          st.busy--; checkEnd(); return;
        }
        if (res === 'lose' && guarded) {
          await UI.say('일기토에서 밀렸지만 비바체의 가락에 맞춰 모두 무사히 대열로 돌아왔다!', {});
        } else if (res === 'lose') {
          if (fm) { fm.hurt = S().day + 30; me.crew = Math.max(0, Math.round(me.crew * 0.88)); await UI.say(fd.name + U.jx(fd.name, '이/가') + ' 쓰러졌다! 부하들이 끌어내 물러선다... (30일 동안 다쳐 능력이 절반이 된다)', {}); }
          else { me.crew = Math.max(0, Math.round(me.crew * 0.8)); await UI.say('제독이 쓰러졌다! 부하들의 사기가 떨어진다...', {}); }
        }
      }
    }
    // melee resolution
    // 백병전은 그 배를 지휘하는 사람의 검술과 공격력 (갑판장뿐이면 ×0.9)
    var sword = R.shipSkill(me.src, 'sword'), atk = R.shipAtk(me.src), capK = R.captain(me.src) ? 1 : 0.9;
    // 높은 갑판은 공격·방어 모두 유리하고, 접현 돌격은 먼저 건 쪽의 첫 공격이 세다
    var myK = (has(me, 'highdeck') ? 1.2 : 1) * (!enemyStarted && has(me, 'grapple') ? 1.15 : 1) * (G.SkillCombos ? G.SkillCombos.factor('boardingPower') : 1);
    if (G.Career) myK *= G.Career.boardingK(me.src === S().fleet.ships[0], me.crew, en.crew);
    var enK = (has(en, 'highdeck') ? 1.2 : 1) * (enemyStarted && has(en, 'grapple') ? 1.15 : 1);
    var myPow = me.crew * (1 + sword * 0.18 + atk / 60) * (0.7 + S().fleet.discipline / 300) * myK * capK * (1 + cabinK(me, 'marine'));
    var enSk = (st.npc.kind === 'pirate' ? 1.25 : st.npc.kind === 'navy' ? 1.15 : 0.8) * enK;
    var enPow = en.crew * enSk;
    var rounds = 0;
    while (me.crew > 0 && en.crew > 0 && rounds < 12) {
      rounds++;
      var rearCritical = rearBoarding && rounds === 1;
      var a = Math.ceil(enPow * U.rf(0.08, 0.16)), b = Math.ceil(myPow * U.rf(0.08, 0.16) * (rearCritical ? G.BALANCE.navalRearHit.damage : 1));
      var lostMe = guarded ? 0 : Math.min(a, me.crew), lostEn = Math.min(b, en.crew);
      me.crew = Math.max(0, me.crew - lostMe); en.crew = Math.max(0, en.crew - lostEn);
      myPow = me.crew * (1 + sword * 0.18 + atk / 60) * (0.7 + S().fleet.discipline / 300) * myK * capK * (1 + cabinK(me, 'marine')); enPow = en.crew * enSk;
      if (en.crew < en.crew0 * 0.15) { lostEn += en.crew; en.crew = 0; }
      await meleeRound(me, en, lostMe, lostEn, rounds, rearCritical);          // 한 판마다: 칼 부딪치는 불꽃·밀려남·쓰러진 수
      if (!guarded && me.crew < me.crew0 * 0.1) break;
    }
    if (G.Audio) G.Audio.sfx('sword');
    var I4 = IMP();
    var lostShip = !guarded && (me.crew <= 0 || me.crew < me.crew0 * 0.1);
    if (en.crew <= 0 || lostShip) {
      st.hsCool = 0; hitstop(I4.hitstopSink); shake(I4.shakeSink * 0.8); flash(I4.flashSink * 0.8, en.crew <= 0 ? '255,240,200' : '255,110,80'); zoomKick(I4.zoomSink * 0.8);
      var lb = en.crew <= 0 ? en : me;
      st.fx.push({ kind: 'float', x: lb.x, y: lb.y - lb.len * 0.5 - 118, text: en.crew <= 0 ? '나포!' : '빼앗김', col: en.crew <= 0 ? '255,222,120' : '255,120,100', size: 40, t: 0, life: 1.7 });
    }
    else pushApart(me, en, I4.knockApart);                        // 양쪽 모두 버티면 두 배가 튕겨 떨어진다
    if (en.crew <= 0) {
      en.alive = false; en.captured = true;
      await UI.say(en.name + U.j(en.name, '을/를').slice(en.name.length) + ' 점령했다! (아군 선원 ' + me.crew + '명 남음)', {});
    } else if (lostShip) {
      me.alive = false; seize(me, me.crew, true);   // 「빼앗김」 글자는 위에서 이미 띄웠다
      await UI.say(me.name + '호가 적에게 넘어갔다... 이 싸움에 이기면 되찾을 수 있다.', {});
    } else await UI.say(guarded ? '비바체가 울리는 가운데 우리 선원들이 다친 사람 없이 물러섰다.' : '양쪽 모두 큰 피해를 입고 물러섰다.', {});
    st.busy--;
    checkEnd();
  }

  /* 아군 배가 적에게 넘어간다 (2026-10-30 사용자 요청 「해상전투 중 아군 선박이 침몰이 아닌 선원수0으로 나포되고, 그 전투에 승리했을때 배를 되돌려 받을 수 있게」)
     포격으로 선원이 전멸했거나(남은 사람 0) 백병전에서 졌을 때(남은 선원은 포로) — 가라앉은 배와 달리 이기면 되찾는다(finish).
     지거나 물러나거나 적이 달아나면 적이 끌고 간다(함대에서 빠진다). b.seized · b.prisoners */
  function seize(b, prisoners, quiet) {
    if (!b || b.seized) return;
    b.seized = true; b.prisoners = Math.max(0, Math.round(prisoners || 0)); b.crew = 0;
    if (!quiet) st.fx.push({ kind: 'float', x: b.x, y: b.y - b.len * 0.5 - 118, text: '빼앗김', col: '255,120,100', size: 40, t: 0, life: 1.7 });
  }

  // ---------------------------------------------------------------- end of battle
  function checkEnd() {
    if (st.over) return;
    var mine = st.ships.filter(function (b) { return b.side === 'me' && b.alive; });
    var foes = st.ships.filter(function (b) { return b.side === 'en' && b.alive; });
    var ef = st.enFlag, mf = st.myFlag;
    // 적 기함을 무찔렀다: 남은 적은 싸울 뜻을 잃고 흩어져 달아난다 → 승리
    if (!st.npc.allEnemies && ef && !ef.alive && (ef.sunk || ef.captured) && foes.length) {
      var captured = 0, K = G.BALANCE.pirateSurrender;
      foes.forEach(function (b) {
        var close = mine.filter(function (m) { return Math.hypot(m.x - b.x, m.y - b.y) <= K.near; });
        var pressure = Math.min(1, U.sum(close, function (m) { return m.crew; }) / Math.max(1, b.crew));
        var p = U.clamp(K.base + K.damage * (1 - b.hp / b.maxHp) + K.crewLoss * (1 - b.crew / Math.max(1, b.crew0)) + K.pressure * pressure, K.min, K.max);
        b.alive = false;
        if (st.npc.kind === 'pirate' && !st.npc.noPrize && b.hp > 0 && U.chance(p)) { b.captured = true; b.drifting = true; captured++; }
        else { b.fled = true; b.routed = true; }
      });
      st.over = true; st.flagWin = true;
      var aftermath = (captured ? ' 해적선 ' + captured + '척이 항복했다!' : '') + (foes.length > captured ? ' 남은 ' + (foes.length - captured) + '척은 흩어져 달아난다.' : '');
      log('적 기함 ' + ef.name + U.jx(ef.name, '이/가') + ' ' + (ef.captured ? '나포되었다' : '가라앉았다') + '!' + aftermath);
      UI.toast('적 기함을 무찔렀다!' + aftermath, 'flag', 4200);
      finish('win'); return;
    }
    // 적 기함이 달아났다: 따르던 배도 모두 물러난다
    if (!st.npc.allEnemies && ef && ef.fled && !ef.routed && foes.length) {
      foes.forEach(function (b) { b.alive = false; b.fled = true; b.routed = true; });
      st.over = true; log('적 기함이 달아나자 남은 적도 모두 물러났다.');
      finish(st.ships.some(function (b) { return b.side === 'en' && (b.sunk || b.captured); }) ? 'win' : 'escaped-enemy'); return;
    }
    // 우리 기함을 잃었다 (가라앉거나 빼앗김): 남은 배는 흩어져 달아난다 → 패배
    if (mf && !mf.alive && !mf.fled && mine.length) {
      mine.forEach(function (b) { b.alive = false; b.fled = true; b.routed = true; });
      st.over = true; st.flagLost = true;
      log('기함 ' + mf.name + '호를 잃었다! 남은 배가 흩어져 달아난다.');
      finish('flaglost'); return;
    }
    // 우리 기함이 전장을 벗어났다: 함대 전체가 물러난다
    if (mf && mf.fled && !mf.routed && mine.length) {
      mine.forEach(function (b) { b.alive = false; b.fled = true; b.routed = true; });
      st.over = true; finish('retreat'); return;
    }
    if (!foes.length) { st.over = true; finish(st.ships.some(function (b) { return b.side === 'en' && (b.sunk || b.captured); }) ? 'win' : 'escaped-enemy'); }
    else if (!mine.length) { st.over = true; var anyFled = st.ships.some(function (b) { return b.side === 'me' && b.fled; }); finish(anyFled ? 'retreat' : 'lose'); }
  }
  async function finish(res) {
    // 사도의 연습선 시험은 실제 함대 손실·나포·해적 전리품 없이 육상으로 돌아간다.
    if (st.npc.olympianTrial && G.OlympianApostles) { await G.OlympianApostles.finishNaval(st.npc,res); return; }
    // 튜토리얼의 해전에서 지거나 물러나면 되돌려서 다시 싸운다 (js/systems/tutorial.js)
    if (res !== 'win' && res !== 'escaped-enemy' && G.Tutorial && G.Tutorial.active && G.Tutorial.active()) { try { if (await G.Tutorial.battleLost(res)) return; } catch (e) { console.error(e); } }
    var s = S(), f = s.fleet;
    var finishing = st;
    await U.sleep(900);
    if (st !== finishing || S() !== s) return;
    if (s.player.hp <= 0) { await G.Family.retire(true, finishing.npc.kind === 'navy' ? 'navy' : 'pirate'); return; }
    if (G.StoryBattle) G.StoryBattle.finish(finishing.npc, res);
    // apply damage & crew back to state
    var survivors = [], recovered = [], seizedLost = [];
    finishing.ships.forEach(function (b) {
      if (b.side !== 'me' || b.escort || b.ally) return;          // 호위하는 상선·큰 해전의 우리 편 함대는 내 배·내 선원이 아니다
      if (b.sunk) { var i = f.ships.indexOf(b.src); if (i >= 0) f.ships.splice(i, 1); return; }
      // 적에게 넘어간 배(seize): 이기면 되찾는다 — 포로로 잡혔던 선원도 함께 돌아온다. 지면 적이 끌고 간다
      if (b.seized || b.lostBoard) {
        if (res === 'win') { b.src.hp = Math.max(1, b.hp); b.crew = b.prisoners || 0; survivors.push(b); recovered.push(b); return; }
        var j = f.ships.indexOf(b.src); if (j >= 0) f.ships.splice(j, 1); seizedLost.push(b); return;
      }
      b.src.hp = Math.max(1, b.hp); survivors.push(b);
    });
    if (seizedLost.length) {
      if (R.tidyCaptains) R.tidyCaptains();   // 그 배의 선장은 기함으로 돌아온다
      G.State.log(seizedLost.map(function (b) { return b.name + '호'; }).join('·') + U.jx(seizedLost[seizedLost.length - 1].name + '호', '을/를') + ' 적에게 빼앗겼다.');
    }
    f.crew = U.sum(survivors, function (b) { return b.crew; }) + (finishing.spare || 0);   // 빌린 배로 싸웠으면 타지 못한 선원은 그대로
    var lines = [];
    if (recovered.length) {
      var rn = recovered.map(function (b) { return b.name + '호'; }).join('·'), back = U.sum(recovered, function (b) { return b.prisoners || 0; });
      lines.push('빼앗겼던 <b>' + U.esc(rn) + '</b>' + U.jx(rn, '을/를') + ' 되찾았다!' + (back ? ' 붙잡혀 있던 선원 ' + back + '명도 돌아왔다.' : '') +
        (f.crew < R.crewMin() ? '<br><span class="muted">선원이 모자랍니다 — 항구에서 선원을 채우십시오.</span>' : ''));
      G.State.log('해전에서 이겨 빼앗겼던 ' + rn + U.jx(rn, '을/를') + ' 되찾았다.');
    }
    if (seizedLost.length) UI.toast(seizedLost.map(function (b) { return b.name + '호'; }).join('·') + ' — 적에게 빼앗긴 채 끌려갔다.', 'boot', 5200);   // 진 싸움의 알림창은 lines를 쓰지 않는다
    if (G.Growth) G.Growth.battle(res, (finishing.npc && finishing.npc.n) || finishing.ships.filter(function (b) { return b.side !== 'me'; }).length);   // 전투 경험 (js/systems/growth.js)
    if (G.Escort) { try { G.Escort.afterBattle(finishing.ships, res, lines); } catch (e) { console.error(e); } }   // 호위하던 상선을 잃었는가
    // 사건 소환체: 함대의 실제 피해는 위에서 적용하되 세계 괴물·해적·국가 전리품은 처리하지 않는다.
    if (finishing.npc.uninvitedWave && G.UninvitedApostles) {
      if (!f.ships.length) { G.UninvitedApostles.recordLoss(finishing.npc); await ransom(true); return; }
      var ua=G.BALANCE.uninvitedApostles;
      if (f.crew<=0) f.crew=Math.max(ua.survivalCrew,Math.round(R.crewMin()*ua.returnCrewK));
      G.Scenes.city.B.harbor.trimCrew && G.Scenes.city.B.harbor.trimCrew();
      await G.UninvitedApostles.afterBattle(finishing.npc,res); return;
    }
    if (finishing.npc.monster && G.SeaMonsters) {
      var monsterReward = G.SeaMonsters.afterBattle(finishing.npc, res, finishing.ships) || {};
      var monsterName = G.SEA_MONSTER_ART[finishing.npc.monster].name;
      if (res === 'win') {
        s.stats.wins++; if (G.YardResearch) G.YardResearch.remember();
        var legend = G.SEA_MONSTERS[finishing.npc.monster].years > 10;
        var monsterFame = G.Fame.add('bt', legend ? G.BALANCE.seaMonsters.legendFame : G.BALANCE.seaMonsters.commonFame);
        lines.push(monsterName + U.jx(monsterName, '을/를') + ' 무찔렀다! (전투 명성 +' + monsterFame + ')');
        if (monsterReward.gold) lines.push('유령선의 보물에서 금화 ' + U.num(monsterReward.gold) + '닢을 건졌다!');
        lines.push('다음 출몰은 ' + G.SEA_MONSTERS[finishing.npc.monster].years + '년 뒤, 다른 바다에서 일어납니다.');
        await UI.alert(lines.join('<br>'), '해상 괴물 토벌');
      } else {
        await UI.alert(monsterName + '의 공격을 피해 물러났다. 괴물은 그 해역에 남아 있다.', '해상 괴물 — 퇴각');
        if (!f.ships.length) await ransom(true);
      }
    } else if (res === 'win') {
      s.stats.wins++; if (G.YardResearch) G.YardResearch.remember();
      if (G.SeaFolk) G.SeaFolk.afterBattle(finishing.npc, res, lines);   // 탐험 함대를 꺾으면 그 항해가 한 해 늦어진다
      if (G.Captains) G.Captains.afterBattle(finishing.npc, res, finishing.ships, lines);   // 이름난 선장·해적의 기함을 나포하면 사로잡는다 (seacaptains.js)
      if (G.Lair) G.Lair.afterBattle(finishing.npc, res, finishing.ships, lines);   // 해적의 소굴: 이름난 해적 셋 → 소굴이 드러난다 · 소굴의 두목 둘 → 섬을 손에 넣는다 (pirate_lair.js)
      if (G.Court) G.Court.afterBattle(finishing.npc, res, finishing.ships, lines);   // 왕명: 나포·해적 토벌·왕녀 구출
      if (G.Company) G.Company.afterBattle(finishing.npc, res, finishing.ships, lines);   // 특허 회사의 임무: 단속·선단 지키기·경쟁사 나포 (js/systems/company.js)
      if (G.Princess) G.Princess.afterBattle(finishing.npc, res, finishing.ships, lines);   // 사라진 왕녀: 레반트의 해적 함대·요새의 함대
      if (G.Napoleon) G.Napoleon.afterBattle(finishing.npc, res, finishing.ships, lines);   // 코르시카 바다의 소년 나폴레옹 (포격으로) · 사로잡힌 가족 (백병전으로) — js/systems/napoleon.js
      if (G.Rel) G.Rel.afterBattle(finishing.npc, res, lines);   // 큰 해전(무적함대·레판토)의 보상
      var gold = 0, caps = [];
      finishing.ships.forEach(function (b) {
        if (b.side !== 'en') return;
        if (b.sunk || b.captured) gold += Math.round((finishing.npc.kind === 'merchant' ? 1400 : finishing.npc.kind === 'pirate' ? ((G.BALANCE && G.BALANCE.pirateLoot) || 900) : 700) * U.rf(0.6, 1.4) * (finishing.npc.kind === 'pirate' ? Math.max(1, G.SHIP[b.type].cap / 200) : G.SHIP[b.type].cap / 200));   // 작은 해적선도 한 척 몫은 낸다
        if (b.captured && !finishing.npc.noPrize) caps.push(b);   // noPrize: 호수의 카누·브리건틴은 끌고 갈 수 없다
      });
      s.player.gold += gold;
      var fame = finishing.npc.kind === 'pirate' ? ((G.BALANCE && G.BALANCE.pirateFameGain) || 25) * Math.max(1, finishing.ships.filter(function (b) { return b.side === 'en' && (b.sunk || b.captured); }).length) : 10;   // 달아난 배는 치지 않는다
      fame = G.Fame.add('bt', fame); if (finishing.npc.kind !== 'pirate' && !finishing.npc.great && !(G.Court && G.Court.lawful(finishing.npc)) && !(G.Company && G.Company.lawful(finishing.npc))) s.player.notoriety += G.Rel && G.Rel.fightNotoriety ? G.Rel.fightNotoriety(finishing.npc, 'win', 5) : 5;
      var faithFame = G.Rel && G.Rel.faithFame ? G.Rel.faithFame(finishing.npc) : 0;   // 이슬람 세력의 함대를 꺾으면 해적질이 아니라 무훈 — 악명 대신 명성 (G.BALANCE.faithFoe, 2026-11-11)
      if (faithFame) { fame += G.Fame.add('bt', faithFame); lines.push('<span class="muted">' + U.esc(finishing.npc.nation) + '의 함대를 꺾은 일은 해적질이 아니라 무훈으로 전해진다.</span>'); }   // 큰 해전(무적함대·레판토·제노바·아즈텍 호수)은 나라 편에 선 싸움 — 악명을 붙이지 않는다 (QA 2026-10-23)
      s.stats.sunk += finishing.ships.filter(function (b) { return b.side === 'en' && b.sunk; }).length;
      // 조합의 해적 퇴치 의뢰
      if (finishing.npc.kind === 'pirate' && G.Quest) {
        var beaten = finishing.ships.filter(function (b) { return b.side === 'en' && (b.sunk || b.captured); }).length;
        if (beaten) G.Quest.onPirateBeaten(beaten);
      }
      if (finishing.flagWin) { fame += G.Fame.add('bt', 10); }
      lines.push((finishing.flagWin ? '적 기함을 무찔러 이겼다! ' : '승리했다! ') + '전리품으로 금화 ' + U.num(gold) + '닢을 얻었다. (명성 +' + fame + ')' + (finishing.flagWin ? '<br><span class="muted">남은 적 배는 흩어져 달아났다.</span>' : ''));
      G.State.log((finishing.npc.kind === 'pirate' ? '해적' : finishing.npc.kind === 'navy' ? '함대' : '상선단') + '과의 해전에서 승리했다.');
      if (G.Audio) { G.Audio.sfx('cheer'); setTimeout(function () { if (G.Audio) G.Audio.sfx('coin'); }, 720); }
      if (finishing.npc.great && G.Audio && G.Audio.jingle) G.Audio.jingle('victory');   // 큰 해전(레판토·무적함대·임진…)에서 이기면 팡파르 「Lumière Éclatante」 (2026-11-07)
      // 해적은 장신구·무기·도구 같은 물건을 떨어뜨리기도 한다
      var drops = finishing.npc.kind === 'pirate' ? pirateDrops(finishing.ships.filter(function (b) { return b.side === 'en' && (b.sunk || b.captured); })) : [];
      if (drops.length) lines.push('해적선에서 ' + drops.map(function (d) { var pic = G.Img.itemSrc(d.id); return (pic ? '<img class="inline-ic" src="' + pic + '" alt="">' : '') + '<b>' + d.name + '</b>' + (d.kept ? '' : ' <span class="muted">(소지품이 가득 차 버렸다)</span>'); }).join(', ') + U.jx(drops[drops.length - 1].name, '을/를') + ' 건졌다.');
      await UI.alert(lines.join('<br>'), '해전 승리');
      if (caps.length) await prizeFleet(caps.map(prizeShip));
      if (caps.length) await prizeHolds(caps);     // 나포선의 식량·물·자재·교역품·따르겠다는 선원을 옮겨 싣는다
      if (G.Princess) { try { await G.Princess.tell(); } catch (e) { console.error(e); } }   // 사로잡은 두목의 실토 · 왕녀와의 만남
      if (G.Napoleon) { try { await G.Napoleon.tell(); } catch (e) { console.error(e); } }   // 바다에서 건진 소년 · 짐칸의 가족
      if (G.Lair) { try { await G.Lair.tell(); } catch (e) { console.error(e); } }   // 해적이 털어놓은 소굴 · 소굴을 손에 넣은 날 (pirate_lair.js)
    } else if (res === 'flaglost') {
      // 기함을 잃고 흩어져 달아났다: 쫓기며 짐 절반을 버렸다
      var lostK = 0;
      if (!finishing.npc.myFleet) Object.keys(f.cargo).forEach(function (k) { var c = f.cargo[k], d = Math.ceil(c.q / 2); c.q -= d; lostK += d; if (c.q <= 0) delete f.cargo[k]; });   // 빌린 배로 싸웠으면 짐은 뭍의 내 배에 그대로
      await UI.alert((finishing.myFlag ? '기함 ' + finishing.myFlag.name + '호를 잃었다! ' : '') + '지휘를 잃은 함대가 흩어져 달아났다...' + (lostK ? '<br>쫓기는 동안 짐 ' + lostK + '통을 바다에 버렸다.' : '') + (f.ships.length ? '<br><span class="muted">새 기함: ' + U.esc(f.ships[0].name) + '호</span>' : ''), '패배 — 기함 상실');
      if (!f.ships.length) { await ransom(); }
    } else if (res === 'escaped-enemy') {
      await UI.alert('적이 모두 달아났다.', '해전 종료');
    } else if (res === 'retreat') {
      await UI.alert('간신히 전장을 벗어났다.', '퇴각');
    } else if (finishing.npc.great) {
      // 큰 해전에서 졌다: 우리 편 함대가 물러나는 길을 열어 주어 짐은 지켰다
      if (!f.ships.length) { await UI.alert('모든 배를 잃고 말았다... 제독은 포로가 되었다.', '패배'); await ransom(); }
      else await UI.alert('우리 편 함대가 물러날 길을 열어 주어 간신히 빠져나왔다.', '큰 해전 — 퇴각');
    } else {
      // defeat
      if (!f.ships.length) {
        await UI.alert('모든 배를 잃고 말았다... 제독은 포로가 되었다.', '패배');
        await ransom();
      } else {
        var lostG = Math.floor(s.player.gold * 0.4); s.player.gold -= lostG;
        f.cargo = {};
        await UI.alert('패배했다... 짐을 모두 빼앗기고 금화 ' + U.num(lostG) + '닢을 약탈당했다.', '패배');
      }
    }
    // 몸값과 패배 안내를 기다리는 사이 장면이나 일지가 바뀔 수 있다.
    if (S() !== s) return;
    if ((res === 'lose' || res === 'flaglost') && G.Hell) G.Hell.battleLost(finishing.npc);
    if (res !== 'win' && G.Princess) G.Princess.afterBattle(finishing.npc, res, finishing.ships, null);
    if (res !== 'win' && G.Company) G.Company.afterBattle(finishing.npc, res, finishing.ships, null);   // 귀환 선단을 노린 습격에 지면 회사선을 잃는다
    if (res !== 'win' && finishing.npc.great && G.Rel) G.Rel.afterBattle(finishing.npc, res, null);   // 큰 해전에서 물러났다   // 사라진 왕녀: 놓친 함대는 며칠 뒤에 다시
    if (f.crew <= 0 && f.ships.length) f.crew = Math.max(3, Math.round(R.crewMin() * 0.3));
    G.Scenes.city.B.harbor.trimCrew && G.Scenes.city.B.harbor.trimCrew();
    if (G.Game.scene !== B || st !== finishing) return;
    if (!f.ships.length) {
      // 동시 침몰로 이겨도 돌아갈 배가 없으면 구조된다. 이미 몸값을 치렀으면 새 함대로 귀향 중이다.
      if (s.fleet === f) await ransom(true);
      return;
    }
    if (finishing.npc.backCity != null && G.CITY_DATA[finishing.npc.backCity]) { var bc = finishing.npc.backCity; UI.fade(function () { G.Game.go('city', { cityId: bc }); }); return; }   // 도시에서 나선 싸움이면 그 도시로 (호수의 큰 싸움)
    UI.fade(function () { G.Game.go('sea', { resume: true }); });
  }
  /** 해적의 물건: 무찌른 배마다 45%로 하나 — 장신구(선물)가 가장 흔하고, 무기·방어구·항해도구. 값진 것일수록 드물다 */
  function pirateDrops(beaten) { return R.prizeItems(beaten.length); }
  /** 나포한 배를 우리 배처럼 만든다 */
  function prizeShip(b) {
    var t = G.SHIP[b.type];
    var sh = R.newShip(b.type, b.name.replace(/ \d+호$/, '') === b.name ? b.name.replace(/호$/, '') : U.pick(G.SHIP_NAMES));   // 이름 끝의 「호」는 뗀다 — 우리 배 이름에는 「호」가 붙어 나온다 (「흑조호호」 QA 2026-12-10)
    sh.hp = Math.max(1, Math.round(b.hp > 0 ? b.hp : t.hp * 0.3)); sh.guns = { type: b.guns.type, n: Math.min(b.guns.n, sh.ports), ammo: b.guns.ammo };
    sh._prize = true;
    return sh;
  }
  /** 나포한 뒤 함대 정리: 지금 배와 나포한 배 가운데 가져갈 배를 고른다 (최대 G.MAX_SHIPS척).
      나포선은 「판다」(값의 prizeSale)·「가라앉힌다」, 우리 배는 「버린다」(기함·빌린 배는 버릴 수 없다). 짐칸이 모자라면 넘치는 교역품을 버린다 */
  async function prizeFleet(prizes) {
    var s = S(), f = s.fleet, MAX = G.MAX_SHIPS, BAL = G.BALANCE || {};
    var list = f.ships.map(function (sh, i) { return { sh: sh, own: true, keep: true, lock: i === 0 ? '기함' : sh.loan ? '빌린 배' : null }; })
      .concat(prizes.map(function (sh) { return { sh: sh, own: false, keep: false, sale: Math.round(R.shipValue(sh) * (BAL.prizeSale || 0.6)), sink: false }; }));
    // 자리가 남으면 나포선을 먼저 넣어 둔다 (값이 큰 배부터)
    prizes.map(function (sh, i) { return list[f.ships.length + i]; }).sort(function (a, b) { return b.sale - a.sale; }).forEach(function (x) { if (list.filter(function (y) { return y.keep; }).length < MAX) x.keep = true; });
    var win = UI.window({ title: '나포한 배 — 함대 정리', icon: 'ship', width: 1100, closable: false,
      html: '<div class="muted" style="font-size:16px;margin-bottom:8px">함대에는 ' + MAX + '척까지 둘 수 있습니다. 가져갈 배를 고르십시오. 두고 가는 나포선은 팔거나 가라앉히고, 우리 배를 버리면 그 배는 여기 남습니다(선원·짐은 옮겨 싣습니다).</div><div class="pf-body"></div><div class="pf-info" style="margin-top:10px;font-size:17px"></div>',
      buttons: [{ label: '이대로 정한다', value: 'ok', cls: 'navy' }] });
    var body = win.content.querySelector('.pf-body'), info = win.content.querySelector('.pf-info'), okBtn = win.el.querySelector('.foot .btn.navy');
    function row(x, i) {
      var sh = x.sh, t = G.SHIP[sh.type];
      var st = x.keep ? '<span class="good-text">가져간다</span>' : x.own ? '<span class="warn-text">버린다</span>' : x.sink ? '<span class="muted">가라앉힌다</span>' : '판다 (금화 ' + U.num(x.sale) + ')';
      var btns = x.lock ? '<span class="muted">' + x.lock + '</span>' :
        '<button class="btn small" data-i="' + i + '" data-a="keep"' + (x.keep ? ' disabled' : '') + '>가져간다</button> ' +
        (x.own ? '<button class="btn small" data-i="' + i + '" data-a="drop"' + (!x.keep ? ' disabled' : '') + '>버린다</button>'
          : '<button class="btn small" data-i="' + i + '" data-a="sell"' + (!x.keep && !x.sink ? ' disabled' : '') + '>판다</button> <button class="btn small" data-i="' + i + '" data-a="sink"' + (x.sink ? ' disabled' : '') + '>가라앉힌다</button>');
      return '<tr' + (x.keep ? '' : ' style="opacity:.6"') + '><td>' + (x.own ? '우리 배' : '<b>나포</b>') + '</td><td><b>' + U.esc(sh.name) + '</b></td><td>' + t.name + ' <small class="muted">' + (G.SHIP_LV ? G.SHIP_LV[t.lv] || '' : '') + '</small></td>' +
        '<td class="num">' + Math.round(sh.hp) + '/' + sh.maxHp + '</td><td class="num">' + R.shipCargoCap(sh) + '</td><td class="num">' + sh.crewMin + '~' + sh.crewMax + '</td><td class="num">' + sh.guns.n + '</td><td>' + st + '</td><td>' + btns + '</td></tr>';
    }
    function draw() {
      body.innerHTML = '<table class="tbl"><tr><th></th><th>선명</th><th>선종</th><th class="num">내구</th><th class="num">짐칸</th><th class="num">선원</th><th class="num">대포</th><th>정한 것</th><th></th></tr>' + list.map(row).join('') + '</table>';
      var keep = list.filter(function (x) { return x.keep; }), cap = U.sum(keep, function (x) { return R.shipCargoCap(x.sh); });
      var cmin = U.sum(keep, function (x) { return x.sh.crewMin; }), cmax = U.sum(keep, function (x) { return x.sh.crewMax; });
      var sale = U.sum(list, function (x) { return !x.own && !x.keep && !x.sink ? x.sale : 0; });
      var over = R.used() - cap;
      info.innerHTML = '가져가는 배 <b>' + keep.length + '/' + MAX + '척</b> · 짐칸 ' + U.num(cap) + '통 (지금 실은 것 ' + U.num(R.used()) + '통' + (over > 0 ? ' — <span class="warn-text">넘치는 ' + Math.ceil(over) + '통은 버림</span>' : '') + ') · 필요한 선원 ' + cmin + '~' + cmax + '명 (지금 ' + f.crew + '명' + (f.crew > cmax ? ' — <span class="warn-text">' + (f.crew - cmax) + '명은 탈 자리가 없음</span>' : f.crew < cmin ? ' — <span class="warn-text">모자람</span>' : '') + ')' + (sale ? ' · 파는 값 금화 <b>' + U.num(sale) + '</b>닢' : '');
      okBtn.disabled = keep.length > MAX; okBtn.classList.toggle('disabled', keep.length > MAX);
      U.$$('button[data-i]', body).forEach(function (b) {
        b.onclick = function () {
          var x = list[+b.dataset.i], a = b.dataset.a;
          if (a === 'keep') { if (list.filter(function (y) { return y.keep; }).length >= MAX) { UI.toast('함대에는 ' + MAX + '척까지입니다. 먼저 다른 배를 빼십시오.', 'ship'); return; } x.keep = true; x.sink = false; }
          else if (a === 'drop') x.keep = false;
          else if (a === 'sell') { x.keep = false; x.sink = false; }
          else if (a === 'sink') { x.keep = false; x.sink = true; }
          draw();
        };
      });
    }
    draw();
    await win.result;
    var keepShips = [], got = 0, dropped = [];
    list.forEach(function (x) {
      if (x.keep) { keepShips.push(x.sh); if (!x.own) { delete x.sh._prize; s.stats.captured++; } }
      else if (x.own) dropped.push(x.sh.name);
      else if (!x.sink) got += x.sale;
    });
    // 기함은 늘 맨 앞
    f.ships = keepShips;
    s.player.gold += got;
    R.tidyCaptains();
    if (G.CrewAuto) G.CrewAuto.refresh();   // 나포한 배·잃은 배 — 다른 배의 선장·조타수·갑판·파수꾼을 다시 (js/systems/crewauto.js)
    var leftCrew = Math.max(0, f.crew - R.crewMax()); if (leftCrew) f.crew = R.crewMax();   // 탈 자리가 없는 선원은 버린 배에 남는다
    var over = Math.ceil(R.used() - R.fleetCap()), lost = 0;
    if (over > 0) {      // 넘치는 짐: 싼 교역품부터 버린다
      Object.keys(f.cargo).sort(function (a, b) { return G.GOOD[a].p - G.GOOD[b].p; }).forEach(function (k) { if (over <= 0) return; var c = f.cargo[k], d = Math.min(c.q, over); c.q -= d; over -= d; lost += d; if (c.q <= 0) delete f.cargo[k]; });
      if (over > 0) { var fw = Math.min(over, f.food * 0.5); f.food -= fw; f.water = Math.max(0, f.water - (over - fw)); }
    }
    var msg = [];
    var newOnes = keepShips.filter(function (sh) { return prizes.indexOf(sh) >= 0; });
    if (newOnes.length) msg.push(newOnes.map(function (sh) { return sh.name + '호'; }).join('·') + U.jx(newOnes[newOnes.length - 1].name + '호', '을/를') + ' 함대에 넣었다');
    if (got) msg.push('나포선을 팔아 금화 ' + U.num(got) + '닢');
    if (dropped.length) msg.push(dropped.join('·') + '호를 두고 왔다');
    if (lost) msg.push('짐칸이 모자라 교역품 ' + lost + '통을 버렸다');
    if (leftCrew) msg.push('선원 ' + leftCrew + '명은 버린 배에 남았다');
    if (msg.length) UI.toast(msg.join(' · '), 'ship', 5200);
  }
  /* 나포한 배의 짐: 식량·물·자재·교역품을 옮겨 싣고, 붙잡은 선원 가운데 따르겠다는 사람을 태운다.
     양은 배의 크기(짐칸)와 적의 종류(상선은 교역품, 해적은 약탈품, 군함은 자재·보급)로 정한다 — G.BALANCE.prizeHold */
  function holdBal() {
    var d = { food: [0.05, 0.12], water: [0.05, 0.12], mat: [0.02, 0.06], goods: { merchant: [0.35, 0.7], pirate: [0.1, 0.3], navy: [0, 0.08] },
      matK: { navy: 1.6 }, join: { merchant: 0.3, pirate: 0.5, navy: 0.2 }, crewLeft: [0.15, 0.4] };
    var b = G.BALANCE && G.BALANCE.prizeHold; if (!b) return d;
    for (var k in b) d[k] = b[k];
    return d;
  }
  /** 나포선마다 실린 것을 모은다: [{key, kind:'food'|'water'|'mat'|'good'|'crew', id, name, q}] */
  function prizeLoot(caps) {
    var B = holdBal(), kind = (st.npc && st.npc.kind) || 'pirate', pool = R.prizeGoods(), sum = { food: 0, water: 0, mat: 0, crew: 0 }, goods = {};
    var rf = function (r) { return U.rf(r[0], r[1]); };
    caps.forEach(function (b) {
      var t = G.SHIP[b.type], cap = t.cap;
      sum.food += Math.round(cap * rf(B.food)); sum.water += Math.round(cap * rf(B.water));
      sum.mat += Math.round(cap * rf(B.mat) * ((B.matK && B.matK[kind]) || 1));
      var gq = Math.round(cap * rf(B.goods[kind] || B.goods.pirate));
      if (gq > 0) {
        var n = kind === 'merchant' && gq > 30 && U.chance(0.6) ? 2 : 1;
        for (var i = 0; i < n; i++) { var id = U.pick(pool); goods[id] = (goods[id] || 0) + Math.round(gq / n); }
      }
      var left = b.crew > 0 ? b.crew : Math.round(t.crew[0] * rf(B.crewLeft));
      sum.crew += Math.round(left * ((B.join && B.join[kind]) || 0.3));
    });
    var out = [];
    if (sum.food > 0) out.push({ key: 'food', kind: 'food', name: '식량', icon: 'bread', q: sum.food });
    if (sum.water > 0) out.push({ key: 'water', kind: 'water', name: '물', icon: 'drop', q: sum.water });
    if (sum.mat > 0) out.push({ key: 'mat', kind: 'mat', name: '자재', icon: 'hammer', q: sum.mat });
    Object.keys(goods).sort(function (a, b) { return G.GOOD[b].p - G.GOOD[a].p; }).forEach(function (id) { if (goods[id] > 0) out.push({ key: 'g:' + id, kind: 'good', id: id, name: G.GOOD[id].name, icon: 'sack', q: goods[id] }); });
    if (sum.crew > 0) out.push({ key: 'crew', kind: 'crew', name: '항해 인원 (따르겠다는 포로)', icon: 'people', q: sum.crew });
    return out;
  }
  async function prizeHolds(caps) {
    var s = S(), f = s.fleet, items = prizeLoot(caps);
    if (!items.length) return;
    var K = (G.BALANCE && G.BALANCE.cargo) || {};
    var supW = K.supWt != null ? K.supWt : 1, matW = K.matWt != null ? K.matWt : 1.2, crewW = K.crewWt != null ? K.crewWt : 0.1;
    function wtOf(x) { return x.kind === 'good' ? (G.Cargo ? G.Cargo.wt(x.id) : 1) : x.kind === 'mat' ? matW : x.kind === 'crew' ? crewW : supW; }
    var vol0 = Math.floor(R.freeVol()), wt0 = G.Cargo ? G.Cargo.wfree() : Infinity, seatLeft = Math.max(0, R.crewMax() - f.crew);
    var kinds0 = Object.keys(f.cargo).length, maxKinds = R.maxKinds();
    items.forEach(function (x) { x.take = 0; x.max = x.kind === 'crew' ? Math.min(x.q, seatLeft) : x.q; if (x.kind === 'good' && !f.cargo[x.id] && kinds0 >= maxKinds) { x.max = 0; x.noKind = true; } });
    function usage() {
      var v = 0, w = 0, nk = 0;
      items.forEach(function (x) { if (x.kind !== 'crew') v += x.take; w += x.take * wtOf(x); if (x.kind === 'good' && x.take > 0 && !f.cargo[x.id]) nk++; });
      return { v: v, w: w, nk: nk };
    }
    /** 자리만큼 채운다: 물·식량 → 자재 → 비싼 교역품 → 선원 */
    function fill() {
      items.forEach(function (x) { x.take = 0; });
      var order = items.slice().sort(function (a, b) { var r = { water: 0, food: 1, mat: 2, good: 3, crew: 4 }; return (r[a.kind] - r[b.kind]) || ((b.id ? G.GOOD[b.id].p : 0) - (a.id ? G.GOOD[a.id].p : 0)); });
      order.forEach(function (x) {
        if (!x.max) return;
        var u = usage(), roomV = x.kind === 'crew' ? Infinity : vol0 - u.v, roomW = (wt0 - u.w) / wtOf(x);
        if (x.kind === 'good' && !f.cargo[x.id] && kinds0 + u.nk >= maxKinds) return;
        x.take = Math.max(0, Math.min(x.max, Math.floor(Math.min(roomV, roomW) + 1e-9)));
      });
    }
    fill();
    var win = UI.window({ title: '나포한 배의 짐', icon: 'sack', width: 820, closable: false,
      help: '옮겨 실을 만큼 정하십시오(◀ ▶ 단추나 키보드 ←→로 하나씩, Shift는 10씩 · ↑↓로 줄을 고릅니다).',
      html: '<div class="muted" style="font-size:16px;margin-bottom:8px">나포한 배 ' + caps.length + '척 · 교역품 한도 ' + maxKinds + '종 · 선원 자리 ' + seatLeft + '명. 싣지 않은 것은 배와 함께 두고 갑니다.</div>' +
        '<div class="ph-quick flex" style="gap:8px;margin-bottom:8px"><button class="btn small" data-q="fill">자리만큼 싣는다</button><button class="btn small" data-q="none">아무것도 싣지 않는다</button></div>' +
        '<table class="tbl ph-tbl"></table><div class="ph-info" style="margin-top:10px;font-size:17px"></div>',
      buttons: [{ label: '옮겨 싣는다', value: 'ok', cls: 'navy' }] });
    var tbl = win.content.querySelector('.ph-tbl'), info = win.content.querySelector('.ph-info'), okBtn = win.el.querySelector('.foot .btn.navy');
    /* 수량 조절 (2026-10-20): 줄마다 ◀ ▶ (누르고 있으면 빨라진다, Shift는 10씩), 키보드 ←→ (Shift 10씩) · ↑↓ 줄 고르기 · Home 0 · End 최대.
       표는 한 번만 만들고 값만 고친다 — 예전엔 값이 바뀔 때마다 표를 새로 그려 막대를 끌던 손이 놓쳤다. */
    var sel = 0; for (var si = 0; si < items.length; si++) if (items[si].max) { sel = si; break; }
    /** 이 줄에 더 실을 수 있는 최대 (짐칸·무게 여유 안에서) */
    function fitMax(x) {
      var keep = x.take; x.take = 0;
      var u2 = usage(), roomV = x.kind === 'crew' ? Infinity : vol0 - u2.v, roomW = (wt0 - u2.w) / wtOf(x);
      x.take = keep;
      return Math.max(0, Math.min(x.max, Math.floor(Math.min(roomV, roomW) + 1e-9)));
    }
    function setTake(i, v) { var x = items[i]; if (!x || !x.max) return; x.take = U.clamp(Math.round(v), 0, x.max); refresh(); }
    function step(i, d) {
      var x = items[i]; if (!x || !x.max) return;
      if (d > 0) setTake(i, Math.min(Math.max(x.take, fitMax(x)), x.take + d));   // 넘치게는 늘리지 않는다
      else setTake(i, x.take + d);
    }
    function select(i) { if (items[i] && items[i].max) { sel = i; refresh(); } }
    var hold = null;
    function stopHold() { if (hold) { clearTimeout(hold.t); hold = null; } }
    function startHold(i, d) {
      stopHold(); step(i, d);
      var h = hold = { n: 0 };
      (function again(delay) {
        h.t = setTimeout(function () {
          if (hold !== h) return;
          var before = items[i].take; h.n++; step(i, d * (h.n > 24 ? 10 : 1));
          if (items[i].take === before) { stopHold(); return; }   // 끝에 닿으면 멈춘다 (잠긴 단추는 손을 뗀 것을 알리지 못한다)
          again(h.n > 6 ? 45 : 95);
        }, delay);
      })(380);
    }
    function build() {
      tbl.innerHTML = '<tr><th>실린 것</th><th class="num">있는 양</th><th style="width:48%">옮겨 싣기</th><th class="num">싣는 양</th></tr>' + items.map(function (x, i) {
        var unit = x.kind === 'crew' ? '명' : '통', note = x.noKind ? ' <small class="warn-text">품목 칸이 가득</small>' : x.kind === 'crew' && x.max < x.q ? ' <small class="muted">탈 자리 ' + x.max + '명</small>' : x.kind === 'good' && G.Cargo && G.Cargo.wt(x.id) !== 1 ? ' <small class="muted">무게 ' + G.Cargo.wt(x.id) + '</small>' : '';
        var dis = x.max ? '' : ' disabled';
        return '<tr data-row="' + i + '"><td>' + G.icon(x.icon) + ' ' + U.esc(x.name) + note + '</td><td class="num">' + U.num(x.q) + unit + '</td>' +
          '<td><div class="flex" style="gap:5px;align-items:center">' +
          '<button class="btn small ph-step" data-i="' + i + '" data-d="-1" title="하나 덜 (Shift 10) · 키보드 ←"' + dis + '>◀</button>' +
          '<input type="range" data-i="' + i + '" min="0" max="' + x.max + '" value="' + x.take + '"' + dis + ' style="flex:1;min-width:0">' +
          '<button class="btn small ph-step" data-i="' + i + '" data-d="1" title="하나 더 (Shift 10) · 키보드 →"' + dis + '>▶</button>' +
          '<button class="btn small" data-max="' + i + '"' + dis + '>최대</button></div></td>' +
          '<td class="num"><b class="ph-take"></b>' + unit + '</td></tr>';
      }).join('');
      U.$$('tr[data-row]', tbl).forEach(function (tr) { tr.addEventListener('pointerdown', function () { select(+tr.dataset.row); }); });
      U.$$('input[type=range]', tbl).forEach(function (r) { r.oninput = function () { sel = +r.dataset.i; items[sel].take = +r.value; refresh(); }; });
      U.$$('button.ph-step', tbl).forEach(function (b) {
        var i = +b.dataset.i, d = +b.dataset.d;
        b.addEventListener('pointerdown', function (e) { if (e.button) return; e.preventDefault(); sel = i; startHold(i, d * (e.shiftKey ? 10 : 1)); });
        b.addEventListener('click', function (e) { if (e.detail === 0) { sel = i; step(i, d * (e.shiftKey ? 10 : 1)); } });   // 키보드로 누른 단추
      });
      U.$$('button[data-max]', tbl).forEach(function (b) { b.onclick = function () { var i = +b.dataset.max; sel = i; setTake(i, fitMax(items[i])); }; });
    }
    function refresh() {
      items.forEach(function (x, i) {
        var tr = tbl.querySelector('tr[data-row="' + i + '"]'); if (!tr) return;
        var r = tr.querySelector('input[type=range]'); if (+r.value !== x.take) r.value = x.take;
        tr.querySelector('.ph-take').textContent = U.num(x.take);
        var bs = tr.querySelectorAll('button.ph-step');
        if (x.max) { bs[0].disabled = x.take <= 0; bs[1].disabled = x.take >= fitMax(x); }   // 더 실을 자리가 없으면 ▶ 잠금
        tr.style.background = i === sel ? 'rgba(201,154,60,.16)' : '';
        tr.style.boxShadow = i === sel ? 'inset 3px 0 0 #c99a3c' : '';
      });
      var u = usage(), overV = u.v - vol0, overW = u.w - wt0, overK = kinds0 + u.nk > maxKinds;
      info.innerHTML = '짐칸 <b>' + U.num(Math.max(0, vol0 - u.v)) + '</b>통 남음' + (G.Cargo ? ' · 무게 여유 ' + U.num(Math.max(0, Math.floor(wt0 - u.w))) : '') +
        (overV > 0 ? ' — <span class="warn-text">짐칸이 ' + Math.ceil(overV) + '통 넘침</span>' : overW > 0 ? ' — <span class="warn-text">배가 버티는 무게를 넘음</span>' : '') +
        (overK ? ' — <span class="warn-text">교역품 품목이 ' + maxKinds + '종을 넘음</span>' : '');
      var bad = overV > 0 || overW > 0.001 || overK;
      okBtn.disabled = bad; okBtn.classList.toggle('disabled', bad);
    }
    var draw = refresh;
    U.$$('button[data-q]', win.content).forEach(function (b) { b.onclick = function () { if (b.dataset.q === 'fill') fill(); else items.forEach(function (x) { x.take = 0; }); draw(); }; });
    build(); refresh();
    var unkey = UI.pushKey ? UI.pushKey(function (e) {
      var k = e.key, m = e.shiftKey ? 10 : 1;
      if (k === 'ArrowLeft' || k === 'ArrowRight') { step(sel, k === 'ArrowRight' ? m : -m); return true; }
      if (k === 'ArrowUp' || k === 'ArrowDown') {
        var dir = k === 'ArrowDown' ? 1 : -1;
        for (var j = sel + dir; j >= 0 && j < items.length; j += dir) if (items[j].max) { sel = j; break; }
        refresh(); var tr = tbl.querySelector('tr[data-row="' + sel + '"]'); if (tr && tr.scrollIntoView) tr.scrollIntoView({ block: 'nearest' });
        return true;
      }
      if (k === 'Home') { setTake(sel, 0); return true; }
      if (k === 'End') { var x = items[sel]; if (x) setTake(sel, Math.max(x.take, fitMax(x))); return true; }
      return false;
    }) : function () {};
    document.addEventListener('pointerup', stopHold); document.addEventListener('pointercancel', stopHold);
    try { await win.result; } finally { unkey(); stopHold(); document.removeEventListener('pointerup', stopHold); document.removeEventListener('pointercancel', stopHold); }
    var got = [];
    items.forEach(function (x) {
      if (!x.take) return;
      if (x.kind === 'food') f.food += x.take;
      else if (x.kind === 'water') f.water += x.take;
      else if (x.kind === 'mat') f.mat = (f.mat || 0) + x.take;
      else if (x.kind === 'crew') {
        f.crew += x.take; f.discipline = Math.max(20, f.discipline - x.take * 0.3);
        if (G.CrewOrigins) G.CrewOrigins.join(s, x.take);
      }
      else if (x.kind === 'good') {
        var cg = f.cargo[x.id];
        if (cg) { cg.cost = Math.round(cg.cost * cg.q / (cg.q + x.take)); cg.d = Math.round((cg.d * cg.q + s.day * x.take) / (cg.q + x.take)); cg.q += x.take; }
        else f.cargo[x.id] = { q: x.take, cost: 0, from: null, d: s.day, prize: true };
      }
      got.push(x.name.replace(/ \(.*\)$/, '') + ' ' + U.num(x.take) + (x.kind === 'crew' ? '명' : '통'));
    });
    if (got.length) { UI.toast('나포한 배에서 ' + got.join(' · ') + U.jx(got[got.length - 1], '을/를') + ' 옮겨 실었다.', 'sack', 5200); G.State.log('나포한 배에서 ' + got.join(', ') + '을(를) 얻었다.'); }
    if (G.Game.refreshHud) G.Game.refreshHud();
  }
  async function ransom(rescued) {
    var s = S(), p = s.player;
    var fee = Math.floor((p.gold + p.bank) * 0.5);
    var fromGold = Math.min(p.gold, fee);                   // 모자라는 만큼만 금고에서 (예전에는 금고에서 몸값을 한 번 더 냈다)
    p.gold -= fromGold; p.bank = Math.max(0, (p.bank || 0) - (fee - fromGold));
    var home = G.CITY_DATA[p.home];
    await UI.say(rescued ? '지나가던 배에 구조되어 치료와 귀향 비용을 치렀다. 몇 달 뒤 고향 ' + home.name + '에 돌아왔다...' : '몸값을 치르고 풀려났다. 몇 달 뒤, 겨우 고향 ' + home.name + '에 돌아왔다...', {});
    await G.Game.passDays(90, true);
    s.fleet = R.restartFleet(s.fleet.ships[0] && s.fleet.ships[0].type);
    G.Fame.add('bt', -100);
    UI.fade(function () { G.Game.go('city', { cityId: p.home }); });
  }

  // ---------------------------------------------------------------- 물보라 (포탄이 떨어진 자리, 가라앉는 배)
  /* 해전의 배 움직임·물보라 조정값: accel/decel = 속력이 붙고 줄어드는 시간(초), lateral = 옆 미끄러짐이 줄어드는 시간(초),
     day = 물보라의 '하루'(초) — 바다 장면의 항적·물보라 수치를 그대로 쓰기 위한 시간 환산, ref = 물보라 세기 기준 속력(px/하루) */
  var BFX = (G.FX && G.FX.battle) || { accel: 1.6, decel: 2.4, lateral: 0.45, day: 3.0, ref: 105, wakeLife: 2.2, wakeSpacing: 5 };
  function rs(f, i) { return ((f.seed * 9301 + i * 49297) % 233280) / 233280; }
  /** 옛 효과의 포탄 착수: 물방울만 남기고 수면 고리는 그리지 않는다. */
  function splashUnder(ctx, p, f, u) {
    var a = 1 - u;
    for (var i = 0; i < 5; i++) { var r0 = rs(f, i), ang = r0 * 6.2832, d = (4 + u * 16) * (0.3 + rs(f, i + 7)); ctx.fillStyle = 'rgba(240,248,250,' + (0.35 * a).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(p[0] + Math.cos(ang) * d, p[1] + Math.sin(ang) * d * 0.75, 1 + rs(f, i + 3) * 2.2, 0, 6.2832); ctx.fill(); }
  }
  /** 물기둥: 솟았다가 떨어지는 물방울 (배 위에 그린다) */
  function splashColumn(ctx, p, f) {
    var T = 0.9; if (f.t > T) return;
    var u = f.t / T, H = 34 * Math.sin(Math.PI * Math.min(1, u * 1.1));
    for (var i = 0; i < 11; i++) {
      var r0 = rs(f, i), r1 = rs(f, i + 11), sx = (r0 - 0.5) * (4 + u * 22), top = H * (0.45 + 0.55 * r1);
      var y = p[1] - top * Math.max(0, 1 - Math.pow(u * 1.25 - r1 * 0.2, 2) * 0.8);
      ctx.fillStyle = 'rgba(244,250,252,' + (0.85 * (1 - u)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p[0] + sx, y, 1.2 + r1 * 2.2 * (1 - u * 0.5), 0, 6.2832); ctx.fill();
    }
    ctx.fillStyle = 'rgba(244,250,252,' + (0.5 * (1 - u)).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(p[0], p[1] - H * 0.4, 3 + u * 3, H * 0.5 + 1, 0, 0, 6.2832); ctx.fill();
  }
  /** 가라앉는 배: 거품이 넓게 번지고 소용돌이가 돌며 잔해 조각이 떠돈다 */
  function sinkFoam(ctx, p, f, u) {
    var a = 1 - u, R0 = (f.len || 100) * 0.5;
    for (var i = 0; i < 14; i++) {
      var ang = rs(f, i) * 6.2832 + f.t * 0.15, d = R0 * (0.2 + rs(f, i + 20) * (0.8 + u)), bx = p[0] + Math.cos(ang) * d, by = p[1] + Math.sin(ang) * d * 0.8;
      if (i < 6) { ctx.fillStyle = 'rgba(92,64,38,' + (0.8 * a).toFixed(3) + ')'; ctx.save(); ctx.translate(bx, by); ctx.rotate(rs(f, i + 40) * 3); ctx.fillRect(-4 - rs(f, i) * 5, -1.2, 8 + rs(f, i) * 10, 2.4); ctx.restore(); }
      else { ctx.fillStyle = 'rgba(244,250,252,' + (0.5 * a * (0.5 + 0.5 * Math.sin(f.t * 4 + i))).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(bx, by, 1.2 + rs(f, i) * 2, 0, 6.2832); ctx.fill(); }
    }
  }

  /** 포탄 그림의 위치·높이·접선. 끝은 반드시 원래 도착 시각과 명중 좌표에 맞춘다. */
  function projectilePose(ball, time) {
    var F = cannonFX().flight, look = gunLook(ball.gun), duration = Math.max(0.001, ball.dur || 0.001);
    var launch = U.clamp(ball.launch || 0, 0, duration * F.maxDelay), span = duration - launch;
    var u = U.clamp((time - launch) / span, 0, 1), d = F.drag;
    var travel = (1 + d) * u - d * u * u, velocity = (1 + d - 2 * d * u) / span;
    var sx = ball.mx == null ? ball.x : ball.mx, sy = ball.my == null ? ball.y : ball.my;
    var dx = ball.tx - sx, dy = ball.ty - sy;
    var height = U.clamp(Math.hypot(dx, dy) * F.arcPerDistance * look.arc * (ammoLook(ball.ammo).arc || 1), F.minArc, F.maxArc);
    return { x: sx + dx * travel, y: sy + dy * travel, z: height * 4 * u * (1 - u) + (ball.launchHeight || 0) * (1 - u),
      vx: dx * velocity, vy: dy * velocity, vz: (height * 4 * (1 - 2 * u) - (ball.launchHeight || 0)) / span,
      u: u, launch: launch, visible: time >= launch && time < duration };
  }
  /** 무거운 쇳덩이·짧은 속도 잔상·얇은 공기 흔적. 떠다니는 연기 구슬은 쓰지 않는다. */
  function drawCannonBall(ctx, ball) {
    var F = cannonFX().flight, look = gunLook(ball.gun), shot = ammoLook(ball.ammo), p = projectilePose(ball, ball.t);
    if (!p.visible) return;
    var q = toScreen(p.x, p.y - p.z), ground = toScreen(p.x, p.y), zoom = st.zkShown || st.vz || 1;
    if (Math.abs((q[0] - viewport.cx) * zoom) > viewport.cx + F.cullPad || Math.abs((q[1] - viewport.cy) * zoom) > viewport.cy + F.cullPad) return;
    var r = Math.max(look.ball * F.radius * (shot.size || 1), F.minPixelRadius / Math.max(0.4, zoom));
    var hot = Math.max(0, 1 - p.u / Math.max(F.hotUntil, shot.heat || 0));
    var angle = Math.atan2(p.vy - p.vz, p.vx), nx = -Math.sin(angle), ny = Math.cos(angle);
    ctx.save();
    // 높이가 올라갈수록 그림자가 넓고 옅어진다. 포탄과 수면이 떨어져 보이게 한다.
    ctx.fillStyle = 'rgba(0,10,19,' + (0.27 / (1 + p.z * 0.05)) + ')';
    ctx.beginPath(); ctx.ellipse(ground[0], ground[1] + 2, r * (1.1 + p.z * 0.018), r * 0.4, angle * 0.15, 0, Math.PI * 2); ctx.fill();
    var start = Math.max(p.launch, ball.t - F.airTime), air = projectilePose(ball, start), aq = toScreen(air.x, air.y - air.z);
    var ag = ctx.createLinearGradient(aq[0], aq[1], q[0] + 0.001, q[1]);
    ag.addColorStop(0, 'rgba(203,212,209,0)'); ag.addColorStop(0.5, 'rgba(203,212,209,' + F.airOpacity + ')'); ag.addColorStop(1, 'rgba(231,230,213,0.06)');
    ctx.strokeStyle = ag; ctx.lineWidth = F.airWidth * look.smoke; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    for (var i = 0; i < F.airSamples; i++) {
      var f = i / (F.airSamples - 1), sample = projectilePose(ball, start + (ball.t - start) * f), s = toScreen(sample.x, sample.y - sample.z);
      var wobble = Math.sin(ball.x * 0.07 + ball.y * 0.11 + i * 1.7 + ball.t * 2) * F.airWobble * (1 - f);
      if (i) ctx.lineTo(s[0] + nx * wobble, s[1] + ny * wobble); else ctx.moveTo(s[0], s[1]);
    }
    ctx.stroke();
    // 바로 직전 궤도를 짧게 남겨 빠르게 스치는 쇳덩이의 잔상을 그린다.
    var prev = projectilePose(ball, Math.max(p.launch, ball.t - F.shutter)), tail = toScreen(prev.x, prev.y - prev.z);
    var length = Math.hypot(q[0] - tail[0], q[1] - tail[1]);
    if (length > F.maxStreak) { tail[0] = q[0] + (tail[0] - q[0]) * F.maxStreak / length; tail[1] = q[1] + (tail[1] - q[1]) * F.maxStreak / length; }
    var streak = ctx.createLinearGradient(tail[0], tail[1], q[0] + 0.001, q[1]);
    streak.addColorStop(0, 'rgba(' + shot.light + ',0)'); streak.addColorStop(0.65, 'rgba(' + shot.light + ',0.19)'); streak.addColorStop(1, 'rgba(' + shot.light + ',0.49)');
    ctx.strokeStyle = streak; ctx.lineWidth = r * 0.40;
    ctx.beginPath(); ctx.moveTo(tail[0], tail[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    if (shot.wake && hot > 0 && zoom >= F.heatWake.minZoom) {
      drawFireWake(ctx, q, angle, r * F.heatWake.radius, r * F.heatWake.length * shot.wake, ball.x, hot * 0.70);
    }
    if (hot > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(' + (shot.heat ? shot.light : '255,163,62') + ',' + hot * 0.7 + ')'; ctx.lineWidth = r * 1.2;
      ctx.beginPath(); ctx.moveTo(q[0] - Math.cos(angle) * r * 2.2, q[1] - Math.sin(angle) * r * 2.2); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.restore();
    }
    var metal = ctx.createRadialGradient(q[0] - r * 0.32, q[1] - r * 0.4, r * 0.08, q[0], q[1], r);
    metal.addColorStop(0, look.stone ? '#c3b29a' : 'rgb(' + shot.light + ')'); metal.addColorStop(0.25, shot.metal || (look.stone ? '#8d7a61' : '#626870'));
    metal.addColorStop(0.65, look.stone ? '#504638' : '#2c323b'); metal.addColorStop(1, '#0b111a');
    ctx.fillStyle = metal; ctx.strokeStyle = hot ? 'rgba(255,198,106,' + (0.45 + hot * 0.4) + ')' : 'rgba(209,217,211,0.55)'; ctx.lineWidth = 0.8;
    if (shot.form && !shot.pellets) drawForgedShot(ctx, q, r, angle, p.u, shot);
    else if (!shot.pellets) { ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    if (shot.fuse) {
      ctx.fillStyle = 'rgba(' + shot.light + ',' + (0.48 + Math.abs(Math.sin(p.u * 38)) * 0.52) + ')';
      var aft = Math.cos(angle) * r, aftY = Math.sin(angle) * r;
      for (var k = 0; k < shot.fuse; k++) {
        var slip = (k - (shot.fuse - 1) / 2) * r * 0.8;
        ctx.beginPath(); ctx.arc(q[0] - aft * 1.2 + nx * slip, q[1] - aftY * 1.2 + ny * slip, r * 0.30, 0, Math.PI * 2); ctx.fill();
      }
    }
    // 눈에 보이는 산탄만 흩어진다. 포탄 개수와 판정은 발사할 때 이미 정해졌다.
    var count = shot.pellets || look.pellets || 0;
    for (var j = shot.pellets ? 0 : 1; j < count; j++) {
      var fan = (j / Math.max(1, count - 1) * 2 - 1) * F.pelletSpread * (shot.spread || 1) * (1 - Math.exp(-p.u * 5));
      var back = Math.cos(j * 3.7 + ball.y) * F.pelletSpread * (0.12 + p.u * 0.45);
      var px = q[0] + nx * fan - Math.cos(angle) * back, py = q[1] + ny * fan - Math.sin(angle) * back;
      var pellet = r * (shot.pelletSize || 0.38);
      ctx.fillStyle = shot.pellets ? 'rgb(' + shot.light + ')' : '#b9ab8f'; ctx.strokeStyle = '#33352e'; ctx.lineWidth = 0.7;
      ctx.beginPath();
      if (shot.form === 'splinters') {
        ctx.moveTo(px + Math.cos(angle) * r, py + Math.sin(angle) * r);
        ctx.lineTo(px + nx * r * 0.25, py + ny * r * 0.25);
        ctx.lineTo(px - Math.cos(angle) * r * 1.5, py - Math.sin(angle) * r * 1.5); ctx.closePath();
      } else ctx.ellipse(px, py, pellet * (1 + p.u * 0.48), pellet, angle, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  /** 포탄 외곽과 금속 반사를 화면 좌표에 그린다. */
  function drawForgedShot(ctx, q, r, angle, u, shot) {
    var dart = shot.form === 'dart', chain = shot.form === 'chain', F = cannonFX().flight.chain;
    var spin = dart ? 0 : chain ? u * Math.PI * 2 * F.turns : u * Math.PI * 5;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(angle + spin);
    var grain = ctx.createLinearGradient(0, -r, 0, r);
    grain.addColorStop(0, 'rgb(' + shot.light + ')'); grain.addColorStop(0.4, shot.metal || '#7a7569'); grain.addColorStop(1, '#22282e');
    ctx.fillStyle = grain; ctx.strokeStyle = 'rgba(12,16,19,.85)'; ctx.lineWidth = 0.85;
    ctx.beginPath();
    if (dart) {
      ctx.moveTo(-r * 2.4, -r * 0.4); ctx.lineTo(r * 0.7, -r * 0.22); ctx.lineTo(r * 0.7, -r * 0.62);
      ctx.lineTo(r * 2.2, 0); ctx.lineTo(r * 0.7, r * 0.62); ctx.lineTo(r * 0.65, r * 0.22); ctx.lineTo(-r * 2.4, r * 0.4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (shot.form === 'star') {
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4, k = r * (i % 2 ? 0.48 : 1.4);
        if (i) ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k); else ctx.moveTo(k, 0);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (shot.form === 'carcass') {
      ctx.ellipse(0, 0, r * 1.38, r * 0.83, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#af8770'; ctx.beginPath(); ctx.moveTo(-r * 0.36, -r * 0.76); ctx.quadraticCurveTo(0, 0, -r * 0.36, r * 0.76);
      ctx.moveTo(r * 0.36, -r * 0.76); ctx.quadraticCurveTo(r * 0.72, 0, r * 0.36, r * 0.76); ctx.stroke();
    } else if (shot.form === 'band' || shot.form === 'shell') {
      ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(' + shot.light + ',.75)'; ctx.lineWidth = r * 0.17;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.90, r * 0.40, 0, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
      if (shot.form === 'shell') { ctx.fillStyle = '#b9844f'; ctx.fillRect(-r * 0.27, -r * 1.03, r * 0.54, r * 0.27); }
    } else {
      var span = r * (chain ? F.halfSpan : 1.52), slack = chain ? r * F.slack * Math.sin(0.6 + spin) : 0;
      if (chain) {
        for (var j = 0; j < F.links; j++) {
          var t = (j + 1) / (F.links + 1), linkX = (t * 2 - 1) * span, linkY = Math.sin(Math.PI * t) * slack;
          var pitch = Math.atan(Math.cos(Math.PI * t) * Math.PI * slack / (span * 2));
          ctx.beginPath(); ctx.ellipse(linkX, linkY, span / F.links * 1.18, r * (j % 2 ? 0.08 : 0.23), pitch, 0, Math.PI * 2);
          ctx.strokeStyle = '#2c3338'; ctx.lineWidth = r * 0.30; ctx.stroke();
          ctx.strokeStyle = 'rgb(' + shot.light + ')'; ctx.lineWidth = r * 0.12; ctx.stroke();
        }
      } else {
        ctx.strokeStyle = '#3a3630'; ctx.lineWidth = r * 0.48;
        ctx.beginPath(); ctx.moveTo(-span, 0); ctx.lineTo(span, 0); ctx.stroke();
        ctx.strokeStyle = 'rgb(' + shot.light + ')'; ctx.lineWidth = r * 0.13;
        ctx.beginPath(); ctx.moveTo(-span, -r * 0.15); ctx.lineTo(span, -r * 0.15); ctx.stroke();
      }
      ctx.strokeStyle = '#171d20'; ctx.lineWidth = 1;
      [-1, 1].forEach(function (side) {
        ctx.beginPath();
        if (chain) ctx.arc(side * span, 0, r * 0.72, 0, Math.PI * 2);
        else ctx.rect(side * span - r * 0.55, -r * 0.57, r * 1.1, r * 1.14);
        ctx.fill(); ctx.stroke();
      });
    }
    ctx.restore();
  }

  // 거북선의 화염탄과 불을 머금은 포탄은 같은 불꽃 질감을 쓴다.
  function drawFireWake(ctx, q, angle, r, length, seed, alpha) {
    ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(angle);
    ctx.globalAlpha *= alpha;
    for (var i = 3; i >= 0; i--) {
      var size = r * (1 - i * 0.16), trail = -i * length / 3;
      ctx.save(); ctx.globalAlpha *= 1 - i * 0.2; ctx.drawImage(powderTexture(false, i + Math.floor(seed)), trail - size, -size, size * 2.5, size * 2); ctx.restore();
    }
    ctx.restore();
  }
  function drawDragonBall(ctx, ball) {
    var p = projectilePose(ball, ball.t); if (!p.visible) return;
    var F = G.FX.dragonFire, q = toScreen(p.x, p.y - p.z), angle = Math.atan2(p.vy - p.vz, p.vx);
    drawFireWake(ctx, q, angle, F.ballRadius, F.tailLength, ball.x, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,241,173,0.8)'; blastContour(ctx, q[0], q[1], F.ballRadius * 0.45, ball.x, p.u);
    ctx.restore();
  }

  // ---------------------------------------------------------------- rendering
  var IMPACT_KINDS = { muzzle: 1, broadsideWave: 1, blast: 1, clash: 1, float: 1, fireball: 1, powderFlash: 1, powderFracture: 1, powderFlame: 1, powderSpray: 1, waterBurst: 1, debris: 1, spark: 1, ammoBurst: 1, mastFall: 1 }; // 숫자는 맨 위, 연기는 불꽃 뒤에 그린다.
  var powderTextures = null;
  /** 여러 크기의 난류를 겹친 불꽃·연기 질감. 처음에만 만들고 매 장면은 그림만 재사용한다. */
  function powderTexture(smoke, variant) {
    if (!powderTextures) {
      powderTextures = { fire: [], smoke: [] };
      var K = cannonFX(), N = K.textureSize;
      for (var v = 0; v < K.textureVariants; v++) {
        var rnd = U.makeRng(7319 + v * 1741), layers = [4, 8, 16, 32].map(function (n) {
          var grid = []; for (var k = 0; k < (n + 1) * (n + 1); k++) grid.push(rnd());
          return { n: n, data: grid };
        });
        var fire = document.createElement('canvas'), soot = document.createElement('canvas'); fire.width = soot.width = N; fire.height = soot.height = N;
        var fc = fire.getContext('2d'), sc = soot.getContext('2d'), fd = fc.createImageData(N, N), sd = sc.createImageData(N, N);
        for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
          var noise = 0, total = 0;
          for (var l = 0; l < layers.length; l++) {
            var layer = layers[l], xx = x / N * layer.n, yy = y / N * layer.n, ix = Math.floor(xx), iy = Math.floor(yy), fx = xx - ix, fy = yy - iy;
            fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
            var off = iy * (layer.n + 1) + ix, row = layer.n + 1, w = 1 / (1 << l), g = layer.data;
            noise += ((g[off] * (1 - fx) + g[off + 1] * fx) * (1 - fy) + (g[off + row] * (1 - fx) + g[off + row + 1] * fx) * fy) * w; total += w;
          }
          noise /= total;
          var dx = (x - N / 2) / (N / 2), dy = (y - N / 2) / (N / 2), dist = Math.sqrt(dx * dx + dy * dy);
          var mask = U.clamp((0.85 - dist + (noise - 0.5) * 0.75) * 5, 0, 1), at = (y * N + x) * 4;
          var heat = U.clamp(noise * 1.5 + (1 - dist) * 0.3 - 0.28, 0, 1), alpha = mask * U.clamp((noise - 0.2) * 2.4, 0, 1);
          fd.data[at] = 190 + heat * 65; fd.data[at + 1] = 34 + Math.pow(heat, 1.3) * 215; fd.data[at + 2] = 5 + Math.pow(heat, 3.3) * 170; fd.data[at + 3] = alpha * 235;
          var gray = 48 + noise * 110;
          sd.data[at] = gray; sd.data[at + 1] = gray * 0.94; sd.data[at + 2] = gray * 0.84; sd.data[at + 3] = mask * (0.2 + noise * 0.65) * 255;
        }
        fc.putImageData(fd, 0, 0); sc.putImageData(sd, 0, 0); powderTextures.fire.push(fire); powderTextures.smoke.push(soot);
      }
    }
    var list = smoke ? powderTextures.smoke : powderTextures.fire;
    return list[Math.abs(variant | 0) % list.length];
  }
  /** 시간에 따라 일그러지는 불규칙한 윤곽. 원이나 원호를 폭발의 테두리로 쓰지 않는다. */
  function blastContour(ctx, x, y, r, seed, age) {
    var K = cannonFX(), n = K.flameEdges, points = [];
    for (var i = 0; i < n; i++) {
      var an = i / n * Math.PI * 2;
      var edge = 0.8 + K.flameRoughness * (Math.sin(i * 2.37 + seed) * 0.65 + Math.sin(i * 5.13 + seed * 3 + age * 4) * 0.35);
      var px = x + Math.cos(an) * r * edge, py = y + Math.sin(an) * r * edge;
      points.push([px, py]);
    }
    ctx.beginPath(); ctx.moveTo((points[n - 1][0] + points[0][0]) * 0.5, (points[n - 1][1] + points[0][1]) * 0.5);
    for (var j = 0; j < n; j++) { var p = points[j], next = points[(j + 1) % n]; ctx.quadraticCurveTo(p[0], p[1], (p[0] + next[0]) * 0.5, (p[1] + next[1]) * 0.5); }
    ctx.closePath(); ctx.fill();
  }
  /** 불타는 배: 갑판 몇 곳에서 불길이 일렁인다 */
  function burnGlow(ctx, b, p) {
    ctx.save();
    var hr = b.hp / b.maxHp, liveFire = b.fireBurn, shot = ammoLook(liveFire && liveFire.ammo);
    var n = liveFire ? shot.fireSpots || 2 : hr < IMP().fireAt * 0.5 ? 3 : 2;
    for (var i = 0; i < n; i++) {
      var at = liveFire ? liveFire.spot || 0 : 0;
      var off = U.clamp(at + (i - (n - 1) / 2) * (liveFire ? 0.14 : 0.28), -0.40, 0.40) * b.len + Math.sin(i * 7.1) * 6;
      var fl = 0.65 + 0.35 * Math.sin(st.t * (11 + i * 3) + i * 2) * Math.sin(st.t * 7.3 + i);
      var fx = p[0] + Math.cos(b.heading) * off, fy = p[1] + Math.sin(b.heading) * off;
      var R0 = (7 + (1 - hr) * 8) * fl * (liveFire ? shot.burnFlame || 1 : 1);
      if (liveFire) {
        ctx.save(); ctx.globalAlpha *= fl;
        ctx.drawImage(powderTexture(false, i), fx - R0, fy - R0 * 2.25, R0 * 2, R0 * 2.6); ctx.restore();
      }
      var g = ctx.createRadialGradient(fx, fy - 3, 0, fx, fy - 3, R0 * 1.8);
      g.addColorStop(0, 'rgba(255,224,143,' + (0.56 * fl) + ')'); g.addColorStop(0.35, 'rgba(255,131,40,' + (0.52 * fl) + ')'); g.addColorStop(1, 'rgba(200,40,10,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy - 3, R0 * 1.8, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  // 폭발탄은 한 덩어리로 터졌다가 연기가 솟고, 소이탄은 갑판 위로 불길이 갈라진다.
  function drawAmmoFire(ctx, f, q, shot, u, scale) {
    var K = cannonFX().ammoImpact, blast = shot.impact === 'blast';
    if (blast && f.alpha < 1) return;
    var count = blast ? 5 : shot.fireSpots, open = 1 - Math.exp(-u * 8);
    var swell = scale * (blast ? K.blastRadius : K.fireLift);
    for (var i = count - 1; i >= 0; i--) {
      var an = blast ? f.ang + i * Math.PI * 2 / count : f.ang;
      var step = blast ? 0.35 : (i - (count - 1) / 2) * 0.44;
      var x = q[0] + Math.cos(an) * swell * step * open + f.vx * u * u;
      var y = q[1] + Math.sin(an) * swell * step * 0.44 * open - (blast ? K.blastLift * scale : swell * 0.58) * u + f.vy * u * u;
      var r = swell * (blast ? 0.28 + open * 0.37 : 0.17 + open * 0.21);
      ctx.save(); ctx.translate(x, y); ctx.rotate(an * 0.32 + u);
      ctx.globalAlpha *= Math.pow(1 - u, blast ? 1.3 : 1.8);
      ctx.drawImage(powderTexture(false, f.seed + i), -r, -r, r * 2, r * (blast ? 2 : 2.4));
      ctx.globalAlpha *= Math.min(1, u * 2.8);
      ctx.drawImage(powderTexture(true, f.seed + i + 1), -r * 1.25, -r * 1.63, r * 2.5, r * 2.5);
      ctx.restore();
    }
    if (blast && u < 0.28) {
      var core = swell * (0.18 + u * 1.4), flash = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], core);
      flash.addColorStop(0, 'rgba(255,243,196,.93)'); flash.addColorStop(0.44, 'rgba(248,147,49,.76)'); flash.addColorStop(1, 'rgba(220,66,19,0)');
      ctx.save(); ctx.globalAlpha *= 1 - u / 0.28; ctx.fillStyle = flash;
      blastContour(ctx, q[0], q[1], core, f.seed, u); ctx.restore();
    }
  }
  function drawAmmoBurst(ctx, f, q, u) {
    var K = cannonFX().ammoImpact, shot = ammoLook(f.ammo), scale = f.size * shot.burst, fade = Math.pow(1 - u, 1.55);
    var rig = shot.impact === 'rig', fire = shot.impact === 'ember', blast = shot.impact === 'blast', scatter = shot.impact === 'scatter';
    var reach = scale * (rig ? K.rigSpread : scatter ? K.deckSpread : blast ? K.blastRadius * 1.20 : K.hullSpread);
    var fan = shot.fan || 0.9, count = shot.rays || shot.pellets, travel = 1 - Math.exp(-u * 4.8);
    ctx.save(); ctx.globalAlpha *= f.alpha;
    if (blast || fire) drawAmmoFire(ctx, f, q, shot, u, scale);
    if (shot.pierce) {
      var run = reach * travel * shot.pierce, width = scale * (shot.form === 'dart' ? 1.3 : 2.5);
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(f.ang);
      var seam = ctx.createLinearGradient(-reach * 0.24, 0, Math.max(0.01, run), 0);
      seam.addColorStop(0, 'rgba(' + shot.light + ',0)'); seam.addColorStop(0.3, 'rgba(' + shot.light + ',' + fade * 0.87 + ')'); seam.addColorStop(1, 'rgba(' + shot.light + ',0)');
      ctx.strokeStyle = seam; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(-reach * 0.24, 0); ctx.lineTo(run, 0); ctx.stroke();
      if (shot.form === 'dart') drawForgedShot(ctx, [-scale * 4, 0], scale * 6, Math.sin(u * 44) * (1 - u) * 0.17, u, shot);
      ctx.restore();
    }
    for (var i = 0; i < count; i++) {
      var seed = f.seed + i * 7.1, ang = f.ang + (blast ? i / count * Math.PI * 2 : Math.sin(seed) * fan);
      var distance = (0.34 + 0.66 * Math.abs(Math.cos(seed))) * reach * travel;
      var x = q[0] + Math.cos(ang) * distance, y = q[1] + Math.sin(ang) * distance * (scatter ? 0.42 : 0.66);
      var lift = (0.24 + 0.76 * Math.abs(Math.sin(seed))) * reach * Math.sin(Math.PI * u);
      y -= lift * (blast || fire || rig ? 0.53 : 0.25);
      if (rig) { x += f.vx * u * u; y += (f.vy + 16) * u * u; }
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang + u * Math.sin(seed) * Math.PI);
      ctx.beginPath();
      if (rig) {
        var len = scale * shot.ribbon * (12 + 9 * Math.abs(Math.cos(seed))), fold = Math.sin(seed + u * 18) * len * 0.32;
        ctx.fillStyle = 'rgba(' + shot.light + ',' + fade * 0.94 + ')';
        ctx.moveTo(0, 0); ctx.quadraticCurveTo(-len * 0.44, fold, -len, -len * 0.17);
        ctx.lineTo(-len * 0.86, len * 0.06); ctx.lineTo(-len, len * 0.31);
        ctx.quadraticCurveTo(-len * 0.38, fold + len * 0.19, 0, 0); ctx.fill();
        if (shot.form === 'chain' && i % 2 === 0) {
          ctx.strokeStyle = 'rgba(238,233,208,' + fade + ')'; ctx.lineWidth = scale * 0.78;
          ctx.beginPath(); ctx.moveTo(-len * 0.48, fold * 0.4); ctx.quadraticCurveTo(-len * 0.16, -len * 0.48, len * 0.41, len * 0.14); ctx.stroke();
        }
      } else if (scatter && shot.pelletSize) {
        var pellet = scale * shot.pelletSize * (2.5 + Math.abs(Math.cos(seed)) * 2);
        ctx.fillStyle = 'rgba(' + shot.light + ',' + fade * 0.92 + ')';
        ctx.ellipse(0, 0, pellet * 1.8, pellet, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(' + shot.light + ',' + fade * 0.5 + ')'; ctx.lineWidth = pellet * 0.56;
        ctx.beginPath(); ctx.moveTo(-pellet * 6, 0); ctx.lineTo(0, 0); ctx.stroke();
      } else {
        var size = scale * (fire ? 2.2 : 3.7) * (0.5 + Math.abs(Math.sin(seed)));
        ctx.fillStyle = 'rgba(' + shot.light + ',' + fade * 0.9 + ')';
        ctx.moveTo(size, 0); ctx.lineTo(-size * (blast || fire ? 2.3 : 3.1), size * 0.33); ctx.lineTo(-size * 0.64, -size * 0.55); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function impactFx(ctx, f, a) {
    if (f.t < 0) return; // 현측 포문이 차례로 불을 뿜기 전에는 그리지 않는다.
    var q = toScreen(f.x, f.y), u = f.t / f.life;
    if (f.kind === 'ammoBurst') { drawAmmoBurst(ctx, f, q, u); return; }
    if (f.kind === 'broadsideWave') {
      var wave = cannonFX().broadsideWave, wx = Math.cos(f.ang), wy = Math.sin(f.ang);
      for (var wi = 0; wi < wave.clouds; wi++) {
        var slot = wi / (wave.clouds - 1), wakeAge = u - slot * wave.onset;
        if (wakeAge <= 0) continue;
        var reach = wave.reach * f.size * Math.sqrt(wakeAge), offset = (0.5 - slot) * f.beam * 0.77;
        var wr = reach * 0.62 + f.beam * 0.08;
        var px = q[0] + wx * reach - wy * offset + f.vx * wakeAge;
        var py = q[1] + wy * reach + wx * offset + f.vy * wakeAge - wave.rise * wakeAge;
        ctx.save(); ctx.translate(px, py); ctx.rotate(f.ang + slot);
        ctx.globalAlpha *= wave.opacity * Math.min(1, wakeAge * 8) * a;
        ctx.drawImage(powderTexture(true, wi), -wr, -wr * 0.74, wr * 2, wr * 1.48); ctx.restore();
      }
      return;
    }
    if (f.kind === 'mastFall') {
      var fall = cannonFX().mastFall, len = f.len * fall.length, dir = Math.cos(f.ang) >= 0 ? 1 : -1;
      ctx.save(); ctx.translate(q[0] + dir * f.len * fall.drift * u, q[1] - len * (0.38 - u * u * 0.55));
      ctx.rotate(dir * u * u * fall.turn);
      ctx.globalAlpha *= Math.min(1, a * 2.5);
      var mast = ctx.createLinearGradient(-4, 0, 4, 0);
      mast.addColorStop(0, '#33271e'); mast.addColorStop(0.45, '#c3a276'); mast.addColorStop(1, '#584230');
      ctx.fillStyle = mast; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-1, -len);
      ctx.lineTo(2, -len * 0.94); ctx.lineTo(4, -5); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(201,187,151,.77)'; ctx.beginPath();
      ctx.moveTo(2, -len * 0.82); ctx.quadraticCurveTo(len * 0.48, -len * 0.66, len * 0.33, -len * 0.42);
      ctx.lineTo(len * 0.14, -len * 0.51); ctx.lineTo(2, -len * 0.33); ctx.closePath(); ctx.fill();
      ctx.restore(); return;
    }
    if (f.kind === 'powderSmoke') {
      var age = f.t - f.delay; if (age <= 0) return;
      var K = cannonFX(), su = age / f.life, drift = toScreen(f.x + f.vx * age, f.y + f.vy * age);
      var grow = f.r + Math.sqrt(age) * K.smokeGrow, opacity = Math.min(1, age * 7) * Math.pow(1 - su, 1.35);
      ctx.save();
      // 어긋난 연기 덩어리가 부풀고, 열로 솟으며 바람에 흩어진다.
      for (var si = 0; si < 4; si++) {
        var sa = f.seed + si * 2.4 + age * 0.25, sr = grow * (0.66 + si * 0.09);
        var sx = drift[0] + Math.cos(sa) * grow * 0.32, sy = drift[1] - age * K.smokeRise + Math.sin(sa) * grow * 0.22;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(sa * 0.2); ctx.globalAlpha *= opacity * (f.alpha || 1) * (f.pale ? 0.38 : 0.62);
        ctx.drawImage(powderTexture(true, Math.floor(f.seed) + si), -sr, -sr, sr * 2, sr * 2); ctx.restore();
      }
      ctx.restore(); return;
    }
    if (f.kind === 'dsmoke') {        // 검은 연기 (위로 퍼지며 바람에 밀린다)
      var ps = toScreen(f.x + f.vx * f.t, f.y + f.vy * f.t), rr = f.r + f.t * 18, al = (f.thin ? 0.42 : 0.66) * Math.min(1, f.t * 6) * (1 - u);
      ctx.save(); ctx.globalCompositeOperation = 'source-over';
      // 짙은 바다 위에서도 보이게 잿빛 테두리에 검은 속 (위에서 내려다본 연기 기둥)
      var gs = ctx.createRadialGradient(ps[0], ps[1] - f.t * 6, rr * 0.15, ps[0], ps[1] - f.t * 6, rr);
      gs.addColorStop(0, 'rgba(40,36,34,' + al.toFixed(3) + ')'); gs.addColorStop(0.6, 'rgba(96,90,84,' + (al * 0.85).toFixed(3) + ')'); gs.addColorStop(1, 'rgba(120,114,108,0)');
      ctx.fillStyle = gs; ctx.beginPath(); ctx.arc(ps[0], ps[1] - f.t * 6, rr, 0, 7); ctx.fill();
      ctx.restore();
      return;
    }
    if (f.kind === 'powderSpray' || f.kind === 'waterBurst') {
      var heavyWater = f.kind === 'waterBurst', SK = heavyWater ? G.FX.waterImpact : cannonFX(), height = SK.sprayHeight * f.s, width = SK.sprayWidth * f.s;
      ctx.save(); var sprayAlpha = ctx.globalAlpha * Math.pow(1 - u, 0.65);
      if (heavyWater) {
        // 처음 물이 부딪칠 때는 흰 물살이 찢어지고, 뒤에는 미세한 수증기가 남는다.
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha *= SK.mistAlpha * Math.sin(Math.PI * u);
        for (var wm = 0; wm < 3; wm++) { var mr = width * (0.5 + u * 0.6); ctx.drawImage(powderTexture(true, wm), q[0] - mr + (wm - 1) * width * 0.4, q[1] - height * u * 0.45 - mr, mr * 2, mr * 1.6); }
        ctx.restore();
        var pulse = Math.pow(Math.max(0, 1 - u * 4), 2); ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(224,254,255,' + pulse + ')'; ctx.lineWidth = f.s * 2.5;
        for (var wr = 0; wr < SK.rays; wr++) {
          var wa = f.seed + wr * 2.4, wl = width * (0.2 + 0.65 * Math.abs(Math.sin(wr * 5.1 + f.seed))) * (0.4 + u * 5);
          ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + Math.cos(wa) * wl, q[1] + Math.sin(wa) * wl * 0.5 - wl * 0.35); ctx.stroke();
        }
        ctx.restore();
      }
      // 충돌로 찢겨 솟는 물줄기와 떨어지는 물방울만 그린다.
      for (var sj = 0; sj < SK.sprayJets; sj++) {
        var jn = Math.sin(f.seed + sj * 13.7), ju = Math.min(1, u / (0.5 + 0.5 * Math.abs(Math.cos(sj * 5.1 + f.seed))));
        var jh = height * 4 * ju * (1 - ju) * (0.25 + 0.75 * Math.abs(Math.sin(sj * 4.1 + f.seed)));
        var jx = q[0] + jn * width * (0.15 + ju * 1.6), jy = q[1] - jh;
        ctx.globalAlpha = sprayAlpha * (1 - ju);
        var jw = f.s * (1.5 + Math.abs(jn) * 3) * (1 - u);
        var jg = ctx.createLinearGradient(0, q[1], 0, jy - 1);
        jg.addColorStop(0, 'rgba(114,174,182,0)'); jg.addColorStop(0.32, 'rgba(166,214,218,0.35)'); jg.addColorStop(1, 'rgba(237,253,249,0.85)');
        ctx.fillStyle = jg; ctx.beginPath(); ctx.moveTo(q[0] + jn * width * 0.12 - jw, q[1]);
        ctx.quadraticCurveTo(jx - jw * 2, jy + jh * 0.45, jx, jy);
        ctx.lineTo(jx + jw * 0.4, jy + 4 * f.s);
        ctx.quadraticCurveTo(jx + jw, jy + jh * 0.6, q[0] + jn * width * 0.12 + jw, q[1]); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = sprayAlpha;
      for (var sd = 0; sd < SK.sprayDrops; sd++) {
        var dn = Math.sin(f.seed * 2 + sd * 9.73), dx = q[0] + dn * width * u * 2;
        var du = u / (0.55 + Math.abs(Math.sin(sd * 1.7 + f.seed)) * 0.55);
        var dy = q[1] - height * (0.3 + Math.abs(Math.cos(sd * 3.2)) * 0.75) * 4 * du * (1 - du);
        ctx.strokeStyle = 'rgba(218,249,247,0.8)'; ctx.lineWidth = f.s * (0.8 + (sd % 3) * 0.35);
        ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx + dn * 2 * f.s, dy + (2 + u * 6) * f.s); ctx.stroke();
      }
      ctx.restore(); return;
    }
    if (f.kind === 'debris') {        // 나뭇조각: 튀어 올랐다가 물에 떨어진다
      var dr = 2.4, k1 = (1 - Math.exp(-f.t * dr)) / dr, hh = Math.max(0, f.h * f.t - 180 * f.t * f.t);
      var pd = toScreen(f.x + f.vx * k1, f.y + f.vy * k1);
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.translate(pd[0], pd[1] - hh); ctx.rotate(f.rot + f.vr * f.t);
      ctx.globalAlpha *= f.alpha || 1;
      ctx.fillStyle = f.dark ? 'rgba(60,40,24,' + Math.min(1, a * 1.6).toFixed(3) + ')' : 'rgba(150,108,64,' + Math.min(1, a * 1.6).toFixed(3) + ')';
      ctx.fillRect(-f.w / 2, -1.3, f.w, 2.6); ctx.restore();
      return;
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= f.alpha || 1;
    if (f.kind === 'spark') {         // 불티: 짧은 빛줄기
      var SD = cannonFX().sparkDrag, k2 = (1 - Math.exp(-f.t * SD)) / SD, sp = toScreen(f.x + f.vx * k2, f.y + f.vy * k2), sl = Math.exp(-f.t * SD) * cannonFX().sparkTrail;
      if (f.ember) { sp[1] += 60 * f.t * f.t - 48 * f.t; sl *= 0.45; }
      ctx.strokeStyle = 'rgba(255,' + Math.round(200 + 55 * a) + ',' + Math.round(90 + 120 * a) + ',' + a.toFixed(3) + ')'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(sp[0], sp[1]); ctx.lineTo(sp[0] - f.vx * sl, sp[1] - f.vy * sl); ctx.stroke();
    } else if (f.kind === 'powderFlash') {
      var PK = cannonFX(), pulse = Math.pow(1 - u, 2), pr = f.r * (0.7 + u * 0.5);
      // 짧은 흰 속불과 길게 번쩍이는 빛. 물결 테두리 없이 한 점이 찢어지듯 터진다.
      var pg = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], pr);
      pg.addColorStop(0, 'rgba(255,255,243,' + pulse + ')'); pg.addColorStop(0.25, 'rgba(' + (f.color || '255,239,148') + ',' + pulse + ')');
      pg.addColorStop(0.65, 'rgba(255,123,26,' + pulse * 0.7 + ')'); pg.addColorStop(1, 'rgba(225,58,8,0)');
      ctx.fillStyle = pg; blastContour(ctx, q[0], q[1], pr, f.seed, u);
      var reach = pr * PK.flashReach, flare = ctx.createLinearGradient(q[0] - reach, 0, q[0] + reach, 0);
      flare.addColorStop(0, 'rgba(255,154,49,0)'); flare.addColorStop(0.43, 'rgba(255,205,92,' + pulse * 0.55 + ')');
      flare.addColorStop(0.5, 'rgba(255,255,232,' + pulse + ')'); flare.addColorStop(0.57, 'rgba(255,205,92,' + pulse * 0.55 + ')'); flare.addColorStop(1, 'rgba(255,154,49,0)');
      ctx.fillStyle = flare; ctx.beginPath(); ctx.moveTo(q[0] - reach, q[1]); ctx.lineTo(q[0], q[1] - 3); ctx.lineTo(q[0] + reach, q[1]); ctx.lineTo(q[0], q[1] + 3); ctx.closePath(); ctx.fill();
      var jet = pr * PK.flashHeight, jg = ctx.createLinearGradient(0, q[1] - jet, 0, q[1]);
      jg.addColorStop(0, 'rgba(255,167,38,0)'); jg.addColorStop(0.7, 'rgba(255,225,119,' + pulse + ')'); jg.addColorStop(1, 'rgba(255,255,240,' + pulse + ')');
      ctx.fillStyle = jg; ctx.beginPath(); ctx.moveTo(q[0] - pr * 0.23, q[1]); ctx.lineTo(q[0] - pr * 0.1, q[1] - jet * 0.5);
      ctx.lineTo(q[0] + Math.sin(f.seed) * pr * 0.25, q[1] - jet); ctx.lineTo(q[0] + pr * 0.17, q[1] - jet * 0.4); ctx.lineTo(q[0] + pr * 0.25, q[1]); ctx.closePath(); ctx.fill();
    } else if (f.kind === 'powderFracture') {
      var FK0 = cannonFX(), visible = Math.min(1, u * 12), fade0 = Math.pow(1 - u, 1.8);
      ctx.lineWidth = 1.4; ctx.lineJoin = 'round';
      for (var fb = 0; fb < FK0.fractureBranches; fb++) {
        var fang = f.ang + Math.sin(f.seed + fb * 5.7) * f.spread * 2, length = f.r * (0.65 + Math.abs(Math.cos(fb * 2.9 + f.seed))) * visible;
        var lx = q[0], ly = q[1]; ctx.beginPath(); ctx.moveTo(lx, ly);
        for (var fs = 1; fs <= 4; fs++) {
          var dist = length * fs / 4, bend = Math.sin(fs * 4.1 + fb + f.seed) * length * 0.12;
          lx = q[0] + Math.cos(fang) * dist - Math.sin(fang) * bend; ly = q[1] + Math.sin(fang) * dist * 0.7 + Math.cos(fang) * bend;
          ctx.lineTo(lx, ly);
          if (fs === 2) { ctx.lineTo(lx + Math.cos(fang - 0.8) * length * 0.28, ly + Math.sin(fang - 0.8) * length * 0.22); ctx.moveTo(lx, ly); }
        }
        ctx.strokeStyle = 'rgba(255,133,32,' + fade0 * 0.75 + ')'; ctx.stroke();
      }
    } else if (f.kind === 'powderFlame') {
      // 고온의 화염 덩어리가 빠르게 갈라져 솟고, 가장자리부터 붉게 식는다.
      ctx.globalCompositeOperation = 'source-over';
      var FK = cannonFX(), expand = 1 - Math.exp(-u * 14), cool = Math.pow(1 - u, 1.45);
      for (var fi = 0; fi < FK.flameLobes; fi++) {
        var fa = f.ang + Math.sin(f.seed + fi * 2.3) * f.spread * FK.flameReach;
        var reach = f.r * expand * (0.15 + fi * 0.13), fr = f.r * (0.35 + (fi % 3) * 0.08) * (0.55 + expand * 0.8);
        var fx = q[0] + Math.cos(fa) * reach, fy = q[1] + Math.sin(fa) * reach - u * f.r;
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(fa + Math.sin(f.seed + fi) * u); ctx.globalAlpha *= cool;
        ctx.drawImage(powderTexture(false, Math.floor(f.seed) + fi), -fr, -fr, fr * 2, fr * 2);
        if (fi % 2 && u > 0.12) { ctx.globalAlpha *= u * 0.7; ctx.drawImage(powderTexture(true, fi), -fr * 0.9, -fr * 0.8, fr * 2, fr * 2); }
        ctx.restore();
      }
    } else if (f.kind === 'fireball') {   // 불덩이: 하얗게 터졌다가 붉게 식는다
      var R1 = f.r * (0.55 + u * 0.9), aa = Math.pow(1 - u, 1.4);
      var gf = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R1);
      gf.addColorStop(0, 'rgba(255,255,230,' + aa.toFixed(3) + ')'); gf.addColorStop(0.3, 'rgba(255,196,90,' + (aa * 0.95).toFixed(3) + ')'); gf.addColorStop(0.7, 'rgba(230,80,20,' + (aa * 0.6).toFixed(3) + ')'); gf.addColorStop(1, 'rgba(120,20,0,0)');
      ctx.fillStyle = gf; blastContour(ctx, q[0], q[1], R1, f.x + f.y, u);
    } else if (f.kind === 'dmg') {        // 피해 숫자 (배를 따라 떠오르고, 새 포탄이 더해지면 다시 튄다)
      ctx.globalCompositeOperation = 'source-over';
      var sh = f.ship; if (sh && sh.alive) { f.x = sh.x + (sh.jx || 0); f.y = sh.y + (sh.jy || 0); f.len = sh.len; }
      var NK = cannonFX(), base = toScreen(f.x + f.dx, f.y), ux2 = Math.min(1, f.t / f.life), fade = ux2 < 0.65 ? 1 : (1 - ux2) / 0.35;
      var pop = feelOn() ? 1 + 0.42 * Math.pow(Math.max(0, 1 - f.t / NK.numberPop), 2) : 1;
      var mineS = sh && sh.side === 'me', dk = labelK(), size = Math.min(NK.numberMaxSize, NK.numberSize + Math.sqrt(f.val) * 1.8) * pop;
      var yy = base[1] - (sh ? halfH(sh) : (f.len || 90) * 0.5) - (70 + (f.lane || 0) * 44 + Math.sqrt(ux2) * NK.numberRise) * dk;
      // 단위 배율에서 그려 멀리 보아도 숫자가 작아지지 않고 연기에 묻히지 않는다.
      ctx.translate(base[0], yy); ctx.scale(dk, dk); ctx.globalAlpha = fade;
      if (feelOn()) ctx.rotate((mineS ? 1 : -1) * 0.055 * Math.max(0, 1 - ux2 * 3));
      ctx.font = '900 ' + size + 'px ' + battleFont; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      var txt = '−' + Math.max(1, Math.round(f.val));
      ctx.shadowColor = mineS ? '#ff3924' : '#ff9b24'; ctx.shadowBlur = battleSpeed() > 1 ? NK.fastNumberBlur : f.big ? 16 : 7;
      ctx.lineWidth = 7; ctx.strokeStyle = '#24150e'; ctx.strokeText(txt, 0, 0);
      var ink = ctx.createLinearGradient(0, -size, 0, 4);
      ink.addColorStop(0, '#fffce6'); ink.addColorStop(0.4, mineS ? '#ffb7a0' : '#fff2b8'); ink.addColorStop(1, mineS ? '#ff5241' : f.big ? '#ff9e32' : '#ffc75d');
      ctx.fillStyle = ink; ctx.fillText(txt, 0, 0); ctx.shadowBlur = 0;
      var caption = f.rearCritical ? G.T('후방 치명타!') : f.burn ? '연소' : f.dragonFire ? '화염탄 명중' : f.big ? '강타!' : '명중';
      if (f.hits > 1) caption += ' ×' + f.hits;
      if (f.gun && G.CANNON[f.gun]) caption = G.CANNON[f.gun].name + ' · ' + caption;
      ctx.font = '800 14px ' + battleFont; ctx.lineWidth = 4;
      ctx.strokeText(caption, 0, -size - 5); ctx.fillStyle = mineS ? '#ffd0c3' : '#fff1c5'; ctx.fillText(caption, 0, -size - 5);
      if (f.crew > 0) {
        ctx.font = '700 15px ' + battleFont; var ct = '선원 −' + f.crew;
        ctx.lineWidth = 4; ctx.strokeText(ct, 0, 21); ctx.fillStyle = '#e9dfc9'; ctx.fillText(ct, 0, 21);
      }
    } else if (f.kind === 'muzzle') {
      var M = cannonFX().muzzle, length = M.length * f.s * (0.64 + u * 0.55);
      var width = M.width * Math.sqrt(f.s) * (f.width || 1);
      ctx.translate(q[0], q[1]); ctx.rotate(f.ang);
      ctx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.globalAlpha *= M.opacity * a;
      ctx.drawImage(powderTexture(false, f.x + f.y), -length * 0.20, -width, length * 1.47, width * 2); ctx.restore();
      var core = Math.max(0, 1 - u / M.coreEnd);
      if (core > 0) {
        var jet = ctx.createLinearGradient(0, 0, length, 0), hot = f.warm || '255,199,100';
        jet.addColorStop(0, 'rgba(255,245,207,' + core + ')');
        jet.addColorStop(0.29, 'rgba(' + hot + ',' + core * 0.88 + ')'); jet.addColorStop(1, 'rgba(' + hot + ',0)');
        ctx.fillStyle = jet; ctx.beginPath(); ctx.moveTo(0, -width * 0.22); ctx.quadraticCurveTo(length * 0.33, -width * 0.5, length, 0);
        ctx.quadraticCurveTo(length * 0.33, width * 0.5, 0, width * 0.22); ctx.closePath(); ctx.fill();
      }
    } else if (f.kind === 'blast') {
      var R0 = f.r * (0.4 + u * 0.9), g2 = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R0);
      g2.addColorStop(0, 'rgba(255,255,235,' + a + ')'); g2.addColorStop(0.35, 'rgba(255,200,110,' + a * 0.85 + ')'); g2.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = g2; blastContour(ctx, q[0], q[1], R0, f.x + f.y, u);
    } else if (f.kind === 'clash') {
      var rnd = U.makeRng(Math.floor(f.seed * 1e6)), n = 9;
      ctx.strokeStyle = 'rgba(255,245,210,' + a + ')'; ctx.lineWidth = 2;
      for (var i = 0; i < n; i++) { var an = rnd() * 6.283, r1 = (4 + u * 26) * f.s, r2 = r1 + (6 + rnd() * 10) * (1 - u) * f.s; ctx.beginPath(); ctx.moveTo(q[0] + Math.cos(an) * r1, q[1] + Math.sin(an) * r1); ctx.lineTo(q[0] + Math.cos(an) * r2, q[1] + Math.sin(an) * r2); ctx.stroke(); }
      var g3 = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 16 * f.s); g3.addColorStop(0, 'rgba(255,255,240,' + a * 0.9 + ')'); g3.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g3; ctx.beginPath(); ctx.arc(q[0], q[1], 16 * f.s, 0, 7); ctx.fill();
    } else if (f.kind === 'float') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = '700 ' + (f.size || 26) + 'px ' + battleFont; ctx.textAlign = 'center';
      var yy = q[1] - u * 30; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,12,6,' + a * 0.8 + ')'; ctx.strokeText(f.text, q[0], yy);
      ctx.fillStyle = 'rgba(' + f.col + ',' + a + ')'; ctx.fillText(f.text, q[0], yy);
    }
    ctx.restore();
  }
  /** 화면 흔들림은 카메라를 잠깐 옮겨 그리는 것으로 (바다·배·효과가 함께 흔들린다), 번쩍임은 맨 위에 한 겹 */
  function render() {
    if (B.headless) return;   // 시험: 그리지 않고 셈만 (tests/fleet_orders_smoke.js)
    var sx = 0, sy = 0, sh = st.shaker;
    if (sh && (st.shake || !sh.idle())) { var o = sh.sample(performance.now() / 1000, st.shake || 0); sx = o[0]; sy = o[1]; }
    st.qo = sx || sy ? [sx, sy] : null;                 // 클릭 변환(toWorld)이 이번 장면과 같은 어긋남을 쓴다
    st.zkShown = (st.vz || 1) * (1 + (st.zoomK || 0));
    var cx0 = st.cx, cy0 = st.cy;
    st.cx -= sx / SCALE / (st.vz || 1); st.cy -= sy / SCALE / (st.vz || 1);          // 이번 장면만 — 끝나면 원래 카메라로 (누적하지 않는다)
    if (G.Ship3D) G.Ship3D.beginFrame();
    try { renderScene(); } finally { st.cx = cx0; st.cy = cy0; if (G.Ship3D) G.Ship3D.endFrame(); }
    if (st.flash) {
      var cv = G.Game.canvases().overlay, ctx = cv.getContext('2d');
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(' + st.flash.c + ',' + Math.min(0.6, st.flash.a).toFixed(3) + ')'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.restore();
    }
  }
  /** 격랑 그림의 실제 바다 부분 (양옆 검은 띠는 뺀다 — 그대로 얹으면 화면 가장자리에 세로 줄이 생긴다) */
  var seaRects = new WeakMap();
  function artRect(im) {
    if (seaRects.has(im)) return seaRects.get(im);
    var w = im.naturalWidth, h = im.naturalHeight, r = [0, 0, w, h];
    try {
      var cw = 200, chh = Math.max(1, Math.round(cw * h / w)), c = document.createElement('canvas'); c.width = cw; c.height = chh;
      var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, cw, chh);
      var d = x.getImageData(0, 0, cw, chh).data, col = function (i) { var t = 0; for (var y = 0; y < chh; y++) { var o = (y * cw + i) * 4; t += d[o] + d[o + 1] + d[o + 2]; } return t / chh / 3; };
      var l = 0, rr = cw - 1; while (l < cw / 3 && col(l) < 10) l++; while (rr > cw * 2 / 3 && col(rr) < 10) rr--;
      var sx = Math.ceil((l + 1) * w / cw), ex = Math.floor(rr * w / cw);
      if (l > 0 || rr < cw - 1) r = [sx, 0, Math.max(1, ex - sx), h];
    } catch (e) { /* 그림을 못 읽으면 통째로 */ }
    seaRects.set(im, r);
    return r;
  }
  function battleArtStrength() { return G.FX && G.FX.water && G.FX.water.surface ? G.FX.water.surface.battleArt : 0; }
  /** 먼바다에서는 생성한 격랑 질감을 아주 옅게 얹는다. 연안에서는 실제 지형을 가리지 않도록 셰이더 물결만 쓴다. */
  function roughSeaArt(ctx) {
    var im = st.seaArt;
    var strength = battleArtStrength();
    if (!(strength > 0)) return;
    if (!im || !im.complete || !im.naturalWidth || (st.terrain && st.terrain.hasLand)) return;
    var driftX = Math.sin(st.t * 0.035) * 28 - (st.cx % 55) * 0.16;
    var driftY = Math.cos(st.t * 0.028) * 18 - (st.cy % 45) * 0.12;
    ctx.save();
    var k0 = G.Game.overlayScale || 1; ctx.setTransform(k0, 0, 0, k0, 0, 0);   // 배율과 상관없이 화면 전체를 덮는다
    ctx.globalAlpha = strength;
    var sr = st.seaArtRect || [0, 0, im.naturalWidth, im.naturalHeight];
    ctx.drawImage(im, sr[0], sr[1], sr[2], sr[3], -64 + driftX, -44 + driftY, viewport.width + 128, viewport.height + 72);
    ctx.restore();
  }
  /** 유령선: 배 그림을 따로 그려 푸른 빛으로 물들이고, 반쯤 비치게 얹는다 (정화의 보선 js/systems/zhenghe.js · npc.ghost) */
  var ghostCv = null;
  function drawGhostShip(ctx, p, heading, length, spec, b) {
    var tr = ctx.getTransform ? ctx.getTransform() : null;
    if (!tr || typeof document === 'undefined') { drawShipModel(ctx, p, heading, length, spec); return; }
    var fx = G.FX.battle.ghost, k = Math.hypot(tr.a, tr.b) || 1, half = Math.ceil(Math.max(fx.minHalf, length * k * fx.padding)), cx = tr.a * p[0] + tr.c * p[1] + tr.e, cy = tr.b * p[0] + tr.d * p[1] + tr.f;
    var cv = ghostCv || (ghostCv = document.createElement('canvas')); if (cv.width !== half * 2 || cv.height !== half * 2) { cv.width = half * 2; cv.height = half * 2; }
    var g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(tr.a, tr.b, tr.c, tr.d, tr.e - (cx - half), tr.f - (cy - half));
    drawShipModel(g, p, heading, length, spec);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = fx.tint; g.fillRect(0, 0, cv.width, cv.height);
    var pulse = fx.alpha + fx.pulse * Math.sin(st.t * fx.pulseSpeed + ((b && b.no) || 0));
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= pulse; ctx.drawImage(cv, cx - half, cy - half);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fx.glow; ctx.drawImage(cv, cx - half, cy - half); ctx.restore();
  }
  function drawShipModel(ctx, p, heading, length, spec) {
    if (!(G.Ship3D && G.Ship3D.draw(ctx, p[0], p[1], heading, length, spec, st.t))) A.shipTop(ctx, p[0], p[1], heading, length, spec, st.t);
  }
  /** 사거리는 실제 거리 그대로, 장전량은 그 안에서 차오르는 면과 가장자리 게이지로 표시한다. */
  function drawGunneryGuide(ctx, guide, zoom) {
    if (!guide) return;
    var K = G.FX.battleGunnery, b = guide.ship, p = toScreen(b.x, b.y), z = Math.max(0.01, zoom);
    ctx.save(); ctx.translate(p[0], p[1]); ctx.lineCap = 'round';
    function sector(zone, radius) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, radius, zone.angle - zone.half, zone.angle + zone.half); ctx.closePath();
    }
    guide.mounts.forEach(function (m) {
      var color = guide.held ? K.held : m.ready ? K.ready : K.loading;
      ctx.fillStyle = ctx.strokeStyle = color;
      // 약한 근접·추격 사격 범위는 점선으로, 주 포대 사거리는 부채꼴로 구별한다.
      m.zones.slice().reverse().forEach(function (zone) {
        var weak = zone !== m.zones[0];
        ctx.globalAlpha = weak ? K.weakFill : K.fill; sector(zone, zone.range); ctx.fill();
        if (!weak && m.progress > 0) { ctx.globalAlpha = K.progressFill; sector(zone, zone.range * m.progress); ctx.fill(); }
        ctx.globalAlpha = weak ? K.edge * 0.5 : K.edge; ctx.lineWidth = K.line / z;
        ctx.setLineDash(K.dash.map(function (d) { return d / z; })); sector(zone, zone.range); ctx.stroke();
      });
      var main = m.zones[0], from = main.angle - main.half;
      ctx.setLineDash([]); ctx.globalAlpha = 0.95; ctx.lineWidth = K.gauge / z;
      if (m.progress > 0) {
        ctx.beginPath(); ctx.arc(0, 0, main.range, from, from + main.half * 2 * m.progress); ctx.stroke();
        // 멀리 쏘는 포의 사거리 끝이 화면 밖에 있어도 가까운 호에서 장전량을 읽을 수 있다.
        var inner = Math.min(main.range, Math.max(b.len * 0.4, K.inner / z));
        ctx.beginPath(); ctx.arc(0, 0, inner, from, from + main.half * 2 * m.progress); ctx.stroke();
      }
    });
    ctx.restore();
  }
  function refreshGunneryReadout(guide) {
    if (!el.gunnery) return;
    el.gunnery.hidden = !guide;
    if (el.panel) el.panel.classList.toggle('with-gun-guide', !!guide);
    if (!guide) return;
    var K = G.FX.battleGunnery, names = ['좌현', '우현', '선수'];
    var html = '<small>기함 포격' + (guide.held ? ' · 포격 정지' : '') + '</small><div class="gun-states">' + guide.mounts.map(function (m) {
      var text = m.ready ? (guide.held ? '장전 완료' : '발사 준비') : '장전 ' + Math.floor(m.progress * 100) + '% · ' + m.left.toFixed(1) + '초';
      var color = guide.held ? K.held : m.ready ? K.ready : K.loading;
      return '<span class="gun-state" data-side="' + m.side + '" style="color:' + color + '"><b>' + names[m.side] + '</b> ' + text + '</span>';
    }).join('') + '</div>';
    if (el.gunnery._html !== html) { el.gunnery._html = html; el.gunnery.innerHTML = html; }
  }
  var battleFont;
  function renderScene() {
    var s = S(), r = G.Game.renderer;
    battleFont = getComputedStyle(document.body).fontFamily;
    var zk = (st.vz || 1) * (1 + (st.zoomK || 0));   // 화면 배율(st.vz) × 큰 명중·침몰 때 살짝 다가옴 (바다와 배를 같은 배율로)
    var bw = G.Rain ? G.Rain.weather({ cloud: 0.12, storm: 0.32 }) : { cloud: 0.12, storm: 0.32 };
    if (r) r.draw({ lon: st.center.lon + st.cx / GEO_SCALE, lat: st.center.lat - st.cy / GEO_SCALE, zoom: GEO_SCALE * zk, battleZoom: GEO_SCALE, time: st.t, wind: [Math.cos(st.wind.dir) * st.wind.spd, Math.sin(st.wind.dir) * st.wind.spd], cloud: bw.cloud, cloudOpacity: bw.cloudOpacity, edge: 0.0, mode: 1, dusk: 0, storm: bw.storm, quality: 1, cssWidth: viewport.width, origin: [st.center.lon, st.center.lat] });
    var cv = G.Game.canvases().overlay, ctx = cv.getContext('2d'), k = G.Game.overlayScale || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(k * zk, 0, 0, k * zk, k * viewport.cx * (1 - zk), k * viewport.cy * (1 - zk));
    roughSeaArt(ctx);
    // arena boundary hint
    var c0 = toScreen(0, 0);
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.setLineDash([10, 14]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c0[0], c0[1], ARENA * SCALE, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    // 항적·물보라 (배가 지나간 바다에 남는다)
    var toW = function (x, y) { return toScreen(x, -y); };
    var fast = battleSpeed() > 1, wakePoints = fast ? BFX.fastWakeDrawPoints : 0;
    st.ships.forEach(function (b) { if (b.fx && !b.fled) G.SeaFX.draw(b.fx, ctx, toW, 1, b.len, wakePoints, true); });
    var guide = gunneryGuide();
    drawGunneryGuide(ctx, guide, zk);
    refreshGunneryReadout(guide);
    // 물 위의 흔적: 포탄이 떨어진 자리의 거품, 가라앉는 배의 거품과 소용돌이
    st.fx.forEach(function (f) {
      var p = toScreen(f.x, f.y), u = f.t / f.life;
      if (f.kind === 'splash') splashUnder(ctx, p, f, u);
      if (f.kind === 'bigsplash') sinkFoam(ctx, p, f, u);
      if (f.kind === 'waterSprite' && G.FX.waterSplash.types[f.style].under) G.WaterSplash.draw(ctx, f, p[0], p[1]);
    });
    // ships
    st.ships.forEach(function (b) {
      if (b.fled || !shipVisible(b)) return;
      var p = toScreen(b.x + (b.jx || 0), b.y + (b.jy || 0));
      if (b.trem && !b.trem.idle()) { var tq = b.trem.sample(performance.now() / 1000, 0); p = [p[0] + tq[0], p[1] + tq[1]]; }   // 맞은 배의 떨림 (그림만)
      ctx.save();
      if (!b.alive) { ctx.globalAlpha = b.sunk ? 1 - b.sink : 0.75; }
      if (b.monster && G.SeaMonsters) {
        G.SeaMonsters.draw(ctx, b, p[0], p[1], st.t);
      } else {
      var spec = A.shipLook(b.type, { sails: b.sails, sailColor: b.src && b.src.sailColor, sailShape: b.src && b.src.sailShape, sailDesign: b.src && b.src.sailDesign, sailInk: b.src && b.src.sailInk, flag: b.side === 'me' ? '#1d3f7a' : st.npc.kind === 'pirate' ? '#111' : '#8a1e1e' });
      if (b.side === 'en') { spec.cross = false; A.pirateLook(spec, st.npc); }
      // 선체의 흔들림(선회 때 바깥으로 기울고, 물결에 오르내림)과 선체에 붙은 물(선수 파도·선측 물줄기)
      var sr = Math.min(1.4, Math.max(0, b.spd || 0) / (BFX.ref / BFX.day)), slp = Math.min(1.2, Math.abs(b.lat || 0) / (BFX.ref / BFX.day) * 2.2), ph0 = (b.x + b.y) * 0.01;
      var RDb = G.FX.ride;
      if (b.ride && RDb) { spec.pose = { roll: U.clamp(b.ride.roll, -RDb.maxRoll, RDb.maxRoll), pitch: U.clamp(b.ride.pitch, -RDb.maxPitch, RDb.maxPitch), heave: U.clamp(b.ride.heave, -RDb.maxHeave, RDb.maxHeave) }; spec.rig = b.rig || null; }
      else spec.pose = { roll: U.clamp(-(b.turnRate || 0) * sr * 0.08 + Math.sin(st.t * 0.9 + ph0) * 0.02, -0.12, 0.12), pitch: Math.sin(st.t * 1.3 + ph0 * 2) * 0.012 * (1 + sr), heave: Math.sin(st.t * 0.8 + ph0) * 0.012 };
      spec.noWake = true; spec.lead = b === st.myFlag; spec.sid = b.side + (b.no || 0); spec.motionSpeed = sr; spec.motionRate = 0.82 + sr * 0.3;
      if (b.alive && b.fx) G.SeaFX.drawHull(b.fx, ctx, p[0], p[1], -b.heading, b.len, sr, slp, (b.lat || 0) <= 0 ? 1 : -1, st.t);
      spec.light = bw;
      var ghost = b.side === 'en' && st.npc.ghost;   // 유령선(정화의 보선 js/systems/zhenghe.js): 푸른 빛으로 물들어 반쯤 비친다 (drawGhostShip)
      if (ghost) { spec.sailTint = G.FX.battle.ghost.sail; spec.flag = G.FX.battle.ghost.flag; }
      if (ghost) drawGhostShip(ctx, p, -b.heading + (b.sunk ? b.sink * 0.6 : 0), b.len * (b.sunk ? 1 - b.sink * 0.3 : 1), spec, b);
      else drawShipModel(ctx, p, -b.heading + (b.sunk ? b.sink * 0.6 : 0), b.len * (b.sunk ? 1 - b.sink * 0.3 : 1), spec);
      // 맞은 배: 잠깐 하얗게 번쩍인다 (같은 그림을 밝게 한 번 더 겹친다)
      if (b.hitT > 0 && !b.sunk) { var hk = Math.min(1, b.hitT / Math.max(0.01, IMP().shipFlash)); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75 * hk; drawShipModel(ctx, p, -b.heading, b.len, spec); }
      }
      ctx.restore();
      // 불길: 크게 부서진 배의 갑판 두세 곳이 일렁인다
      if (b.alive && !b.monster && (b.hp / b.maxHp < IMP().fireAt || b.fireBurn)) burnGlow(ctx, b, p);
      if (!b.alive) return;
      if (st.cameraMode === 'overview') {
        ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(labelK(), labelK());
        ctx.fillStyle = b.side === 'me' ? '#315c73' : '#8d362c'; ctx.strokeStyle = b.flag ? '#ffe0a0' : '#d8c9a0'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff0ca'; ctx.fillText(String(b.no), 0, 4); ctx.restore(); return;
      }
      // bars
      // 막대·이름표는 배율과 상관없이 읽히는 크기로, 돛을 가리지 않게 선체 아래에 둔다.
      var w = 60, lk = labelK();
      ctx.save(); ctx.translate(p[0], p[1] + (b.monster ? -halfH(b) : halfH(b) + VIEW().labelGap)); ctx.scale(lk, lk);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(-w / 2, -18, w, 9);
      ctx.fillStyle = b.side === 'me' ? '#5b9a5d' : '#c0463a'; ctx.fillRect(-w / 2 + 1, -17, (w - 2) * Math.max(0, b.hp / b.maxHp), 3.5);
      ctx.fillStyle = '#d9c9a6'; ctx.fillRect(-w / 2 + 1, -12.5, (w - 2) * Math.min(1, b.crew / Math.max(1, b.crew0)), 3);
      ctx.font = '600 13px ' + battleFont; ctx.textAlign = 'center';
      drawShipTag(ctx, b, 0, -24);
      if (b.fireBurn) { ctx.font = '700 12px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#24150e'; ctx.fillStyle = '#ffc16c'; var burning = '연소 ' + Math.ceil(b.fireBurn.left) + '초'; ctx.strokeText(burning, 0, 11); ctx.fillText(burning, 0, 11); }
      ctx.restore();
      if (b.side === 'me' && b.alive && !b.flag) drawOrderTag(ctx, b, p);
      if (b.side === 'me' && b.alive && b.flag && b.tactic) { var o1 = b.order; b.order = b.tactic; var nm1 = ORDER_NAME[b.tactic]; ORDER_NAME[b.tactic] = SOLO[b.tactic]; drawOrderTag(ctx, b, p); ORDER_NAME[b.tactic] = nm1; b.order = o1; }   // 기함 전술 이름
      if (b.side === 'me' && b.flag && b.steer != null && b.alive) {
        var sx = p[0] + Math.cos(b.steer) * (b.len * 0.9 + 70), sy = p[1] + Math.sin(b.steer) * (b.len * 0.9 + 70);
        ctx.strokeStyle = 'rgba(255,240,200,.75)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(p[0] + Math.cos(b.steer) * b.len * 0.6, p[1] + Math.sin(b.steer) * b.len * 0.6); ctx.lineTo(sx, sy); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,240,200,.85)'; ctx.beginPath(); ctx.moveTo(sx + Math.cos(b.steer) * 12, sy + Math.sin(b.steer) * 12); ctx.lineTo(sx + Math.cos(b.steer + 2.5) * 10, sy + Math.sin(b.steer + 2.5) * 10); ctx.lineTo(sx + Math.cos(b.steer - 2.5) * 10, sy + Math.sin(b.steer - 2.5) * 10); ctx.closePath(); ctx.fill();
      }
      if (b.side === 'me' && b.flag && b.moveTo) { var mp = toScreen(b.moveTo[0], b.moveTo[1]); ctx.strokeStyle = 'rgba(255,240,200,.7)'; ctx.setLineDash([5, 6]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(mp[0], mp[1]); ctx.stroke(); ctx.setLineDash([]); }
      if (b.side === 'me' && b.flag && targetable(b.target)) { var tp = toScreen(b.target.x, b.target.y); ctx.strokeStyle = 'rgba(255,90,60,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tp[0], tp[1], b.target.len * 0.6, 0, 7); ctx.stroke(); }
    });
    // 오른쪽 클릭 자리: 퍼지는 고리 (이동은 연두 · 공격은 빨강)
    if (st.clickMark) {
      var cm = st.clickMark, ca = (st.t || 0) - cm.t;
      if (ca > 0.9 || ca < 0) st.clickMark = null;
      else { var cp = toScreen(cm.x, cm.y), cr = 10 + ca * 40; ctx.save(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(' + (cm.foe ? '255,90,60' : '160,230,140') + ',' + (1 - ca / 0.9).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(cp[0], cp[1], cr, 0, 7); ctx.stroke(); ctx.restore(); }
    }
    // cannon balls
    // 포탄: 물 위의 그림자, 뒤로 끌리는 연기 꼬리, 막 떠난 포탄의 달군 빛
    var arcH = IMP().ballArc || 14;
    st.balls.forEach(function (k2) {
      if (k2.dragonFire) { drawDragonBall(ctx, k2); return; }
      if (!k2.radial && !k2.element) { drawCannonBall(ctx, k2); return; }
      var look = gunLook(k2.gun), br = k2.gun ? look.ball : k2.radial ? 5 : 3.3;
      var u = Math.min(1, k2.t / k2.dur);
      var at = function (uu) { var q = toScreen(k2.x + (k2.tx - k2.x) * uu, k2.y + (k2.ty - k2.y) * uu); return [q[0], q[1] - Math.sin(uu * Math.PI) * arcH * (k2.gun ? look.arc : 1), q[0], q[1]]; };
      var c = at(u);
      ctx.fillStyle = 'rgba(0,18,28,0.28)'; ctx.beginPath(); ctx.ellipse(c[2], c[3], 3.4, 2, 0, 0, 7); ctx.fill();
      for (var i = 5; i >= 1; i--) { var q2 = at(Math.max(0, u - i * 0.025)); ctx.fillStyle = 'rgba(214,210,200,' + (0.3 * (1 - i / 6)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(q2[0], q2[1], (1.4 + i * 0.65) * (k2.gun ? look.smoke : 1), 0, 7); ctx.fill(); }
      if (u < 0.4) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; var gb = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], 9); gb.addColorStop(0, 'rgba(255,200,120,' + (0.8 * (1 - u / 0.4)).toFixed(3) + ')'); gb.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(c[0], c[1], 9, 0, 7); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = k2.element === 'water' ? '#88e4ff' : k2.element === 'ghost' ? '#8cf9bb' : '#151210'; ctx.beginPath(); ctx.arc(c[0], c[1], br, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(c[0] - 1, c[1] - 1, 1.1, 0, 7); ctx.fill();
    });
    // smoke & hits over ships
    st.fx.forEach(function (f) { if (f.kind === 'powderSmoke' || f.kind === 'dsmoke') impactFx(ctx, f, 1 - f.t / f.life); });
    st.fx.forEach(function (f) {
      var a = 1 - f.t / f.life;
      if (f.kind === 'smoke') { var p = toScreen(f.x + f.vx * f.t, f.y + f.vy * f.t); ctx.fillStyle = 'rgba(230,230,225,' + a * 0.55 + ')'; ctx.beginPath(); ctx.arc(p[0], p[1], f.r + f.t * 14, 0, 7); ctx.fill(); }
      if (f.kind === 'hit') { var q = toScreen(f.x, f.y); ctx.fillStyle = 'rgba(255,170,60,' + a + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], 6 + f.t * 20, 0, 7); ctx.fill(); }
      if (IMPACT_KINDS[f.kind]) impactFx(ctx, f, a);
      if (f.kind === 'splash') splashColumn(ctx, toScreen(f.x, f.y), f);
      if (f.kind === 'waterSprite' && !G.FX.waterSplash.types[f.style].under) { var wp = toScreen(f.x, f.y); G.WaterSplash.draw(ctx, f, wp[0], wp[1]); }
    });
    st.fx.forEach(function (f) { if (f.kind === 'dmg') impactFx(ctx, f, 1 - f.t / f.life); });
    // 항해 중 내리던 비는 전투에 들어와도 끊기지 않는다. 화면 공간으로 그려 카메라 확대·타격 흔들림에 빗줄기가 늘어나지 않게 한다.
    if (G.Rain) {
      var flag = flagship(), fp = flag ? toScreen(flag.x, flag.y) : [viewport.cx, viewport.cy];
      var focus = [viewport.cx + (fp[0] - viewport.cx) * zk, viewport.cy + (fp[1] - viewport.cy) * zk];
      G.Rain.draw(ctx, st.t, st.wind.dir, false, function (x, y) {
        return !terrainBlocked(st.cx + (x - viewport.cx) / (SCALE * zk), st.cy + (y - viewport.cy) / (SCALE * zk), null);
      }, null, focus);
    }
    if (!fast || (st.pf || 0) % BFX.chartDrawEvery === 0) drawBattleChart();
    // HUD texts
    var me = st.ships.filter(function (b) { return b.side === 'me' && b.alive; }), en = st.ships.filter(function (b) { return b.side === 'en' && b.alive; });
    var music = st.music, left = music ? Math.ceil(music.until - (st.simT || 0)) : 0;
    UI.hud.set('me', '아군 ' + me.length + '척 · 선원 ' + U.sum(me, function (b) { return b.crew; }) + (left > 0 ? ' · ' + musicCalls[music.effect] + ' ' + left + '초' : ''));
    UI.hud.set('en', st.npc.monsters ? '해상 괴물 ' + en.length + '기 · 모두 처치해야 승리' : st.npc.monster && en[0] ? en[0].name + ' · ' + G.SeaMonsters.phaseLabel(en[0]) : '적 ' + en.length + '척 · 선원 ' + U.sum(en, function (b) { return b.crew; }));
    UI.hud.set('wind', U.dirName(st.wind.dir + Math.PI) + '풍' + (st.npc && st.npc.place ? ' · ' + st.npc.place : st.terrain && st.terrain.hasLand ? ' · 연안 전장' : ' · 격랑 해역'));   // npc.place: 큰 해전의 자리 이름 (텍스코코 호수)
    if (st.pf % 6 === 0) refreshOrders();
    if ((st.pf = (st.pf || 0) + 1) % 15 === 0 && el.panel) {
      var rapidTag = rapidActive(st.myFlag) ? '<small class="right flagtag" title="' + U.esc(G.T(G.ITEM.rapidgun.desc)) + '">' + G.T('속사포') + ' ×2</small>' : '';
      el.panel.innerHTML = '<div class="fp-h">' + G.icon('ship') + '아군 함대' + rapidTag + '</div>' + st.ships.filter(function (b) { return b.side === 'me'; }).map(function (b) {
        return '<div class="fp-ship"><div class="flex"><span class="shipno' + (b.flag ? ' flag' : '') + '">' + b.no + '</span><b>' + U.esc(b.name) + '</b>' + (b.flag ? '<span class="flagtag">기함</span>' : '') + '<small class="cream-muted" style="margin-left:6px">' + U.esc(R.captainName(b.src)) + '</small><span class="right cream-muted">' + (b.alive ? '선원 ' + b.crew : b.sunk ? '침몰' : b.fled ? '이탈' : b.seized ? '빼앗김 — 이기면 되찾는다' : '상실') + '</span></div>' + UI.bar(b.hp, b.maxHp, 'green dark') + '</div>';
      }).join('') + '<div class="fp-h" style="margin-top:8px">' + G.icon('flag') + (st.npc.monsters ? '해상 괴물 <small class="cream-muted">— 전원 처치 · 잠수 중 공격 불가</small>' : st.npc.monster ? '해상 괴물 <small class="cream-muted">— 잠수 중 공격 불가</small>' : '적 함대 <small class="cream-muted">— 1번 기함을 무찌르면 승리</small>') + '</div>' + st.ships.filter(function (b) { return b.side === 'en'; }).map(function (b) {
        if (b.monster) return '<div class="fp-ship en"><div class="flex"><b>' + U.esc(b.name) + '</b><span class="right cream-muted">괴물</span></div><div class="cream-muted" style="font-size:14px">' + (b.alive ? G.SeaMonsters.phaseLabel(b) : '처치') + '</div>' + UI.bar(b.hp, b.maxHp, 'red dark') + '<small>내구 ' + Math.ceil(Math.max(0, b.hp)) + ' / ' + b.maxHp + '</small></div>';
        return '<div class="fp-ship en"><div class="flex"><span class="shipno en' + (b.flag ? ' flag' : '') + '">' + b.no + '</span><b>' + U.esc(b.name) + '</b>' + (b.flag ? '<span class="flagtag en">' + (b.monster ? '괴물' : '기함') + '</span>' : '') + '<span class="right cream-muted">' + (b.monster ? (b.alive ? G.SeaMonsters.phaseLabel(b) : '처치') : b.alive ? '선원 ' + b.crew : b.sunk ? '침몰' : b.captured ? '나포' : b.fled ? '달아남' : '상실') + '</span></div>' + UI.bar(b.hp, b.maxHp, 'red dark') + '</div>';
      }).join('') + (st.terrain && st.terrain.hasLand ? '<div class="cream-muted" style="font-size:14px;margin-top:6px">섬·해안은 통과할 수 없으며, 막힌 쪽으로는 퇴각할 수 없습니다.</div>' : '');
    }
  }
})(window.G = window.G || {});
