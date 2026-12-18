/* 해도 보기 (G.ChartView): 확대·축소·끌어 옮기기, 도시는 규모와 통치국을 담은 원으로.
   표식: 청록 테 = 지금 있는 항구(또는 이번 항해를 시작한 항구)에서 자동항해 가능 · 금색 마름모 = 후원자 · 붉은 깃발 = 탐험 계약한 후원자
   도시를 누르면 요약(G.CityInfo)이 오른쪽에 나온다. 무엇을 알 수 있는지는 제독과 부하의 능력에 따라 다르다. */
(function (G) {
  'use strict';
  var U = G.U, R = G.R, I = G.Info;
  var CV = {};
  G.ChartView = CV;
  function S() { return G.Game.state; }

  var LAT_MIN = -75, LAT_MAX = 80, SPAN_MIN = 8, SPAN_MAX = 360;
  var searchSerial = 0;
  var CITY = G.FX.chart.city, nationColors = new Map();
  CITY.nations.forEach(function (group) {
    group.slice(1).forEach(function (name) { nationColors.set(name, group[0]); });
  });

  function circle(ctx, x, y, radius) {
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
  }
  // 둥근 테 안의 돛단배. 꼬리 끝이 정박 좌표를 가리키므로 탐험대와 가까워도 두 표식을 읽을 수 있다.
  var shipGlyph = new Path2D('M-.69 .24H.7L.44 .55H-.44Z M-.07 -.64H.03V.16H-.07Z ' +
    'M.13 -.56Q.48 -.32 .54 .07H.13Z M-.17 -.44V.08H-.55Q-.47 -.19 -.17 -.44Z');
  function drawMooredShip(ctx, x, y, w, h) {
    if (x < 0 || x > w || y < 0 || y > h) return;
    var mark = G.FX.chart.mooredShip, r = mark.radius, offset = r + mark.tip;
    var side = y < offset + r ? -1 : 1;
    var cx = U.clamp(x, r + 2, w - r - 2), cy = y - side * offset;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(r, r);
    ctx.save(); ctx.scale(1, side);
    ctx.beginPath(); ctx.arc(0, 0, 1, Math.PI / 3, 2 * Math.PI / 3, true);
    ctx.lineTo((x - cx) / r, offset / r); ctx.closePath();
    ctx.fillStyle = mark.paper; ctx.fill();
    ctx.lineJoin = 'round'; ctx.strokeStyle = mark.paper; ctx.lineWidth = .24; ctx.stroke();
    ctx.strokeStyle = mark.ink; ctx.lineWidth = .12; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = mark.ink; ctx.fill(shipGlyph); ctx.restore();
  }
  function drawCityMark(ctx, x, y, radius, color, kind, port, auto, here) {
    ctx.save();
    if (auto) {
      circle(ctx, x, y, radius + CITY.ringGap);
      ctx.strokeStyle = CITY.auto; ctx.lineWidth = CITY.inlandOutline; ctx.stroke();
    }
    if (here) {
      circle(ctx, x, y, radius + CITY.ringGap * 2);
      ctx.strokeStyle = CITY.paper; ctx.lineWidth = CITY.inlandOutline * 2; ctx.stroke();
      ctx.strokeStyle = '#1e3552'; ctx.lineWidth = CITY.inlandOutline; ctx.stroke();
    }
    circle(ctx, x, y, radius);
    ctx.fillStyle = port ? color : CITY.paper; ctx.fill();
    ctx.strokeStyle = port ? CITY.paper : color;
    ctx.lineWidth = port ? CITY.outline : CITY.inlandOutline; ctx.stroke();
    if (kind === 'capital') {
      circle(ctx, x, y, radius * CITY.capitalDot);
      ctx.fillStyle = port ? CITY.paper : color; ctx.fill();
    } else if (kind) {
      var d = radius * CITY.glyphSize;
      ctx.beginPath();
      if (kind === 'pirate') {
        ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d);
        ctx.moveTo(x - d, y + d); ctx.lineTo(x + d, y - d);
      } else {
        ctx.moveTo(x - d, y); ctx.lineTo(x + d, y);
        ctx.moveTo(x, y - d); ctx.lineTo(x, y + d);
      }
      ctx.strokeStyle = CITY.paper; ctx.lineWidth = CITY.glyphWidth; ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.restore();
  }
  /** 큰 해도와 작은 해도에서 같은 크기·유형·통치국 표식을 쓴다. */
  CV.drawCity = function (ctx, c, x, y, scale, auto, here) {
    var kind = c.lair ? 'pirate' : c.colony != null ? 'colony' : G.CityIcon.tier(c) === 4 ? 'capital' : '';
    var radius = CITY.radii[G.CityIcon.mapSize(c)] * scale;
    var color = c.lair ? CITY.pirate : nationColors.get(R.cityOwner(c)) || CITY.other;
    drawCityMark(ctx, x, y, radius, color, kind, c.port, auto, here);
    return radius;
  };
  function legendMark(label, radius, color, kind, port, auto) {
    var item = U.el('span'), sample = U.el('canvas', 'cv-symbol');
    sample.width = sample.height = 20;
    sample.setAttribute('aria-hidden', 'true');
    drawCityMark(sample.getContext('2d'), 10, 10, radius, color, kind, port, auto);
    item.appendChild(sample); item.appendChild(document.createTextNode(label));
    return item;
  }
  function fillLegend(legend) {
    var keys = legend.querySelector('.cv-city-keys');
    G.CityInfo.SIZE.slice(1).forEach(function (label, i) {
      keys.appendChild(legendMark(label, CITY.radii[i + 1], CITY.ink, '', true));
    });
    keys.appendChild(legendMark('수도', CITY.radii[3], CITY.ink, 'capital', true));
    keys.appendChild(legendMark('해적 도시', CITY.radii[2], CITY.pirate, 'pirate', true));
    keys.appendChild(legendMark('개척 도시', CITY.radii[2], CITY.ink, 'colony', true));
    keys.appendChild(legendMark('내륙 도시', CITY.radii[2], CITY.ink, '', false));
    keys.appendChild(legendMark('자동항해', CITY.radii[2], CITY.ink, '', true, true));
    var nations = legend.querySelector('.cv-nation-keys');
    CITY.nations.forEach(function (group) {
      var item = legendMark(group[1], CITY.radii[2], group[0], '', true);
      item.title = group.slice(1).map(G.I18N.tx).join(' · ');
      nations.appendChild(item);
    });
    nations.appendChild(legendMark('그 밖의 나라', CITY.radii[2], CITY.other, '', true));
  }
  // 도시와 표식은 따로 그린다. 같은 일지의 바탕은 답사 단계나 그림이 바뀔 때만 갱신한다.
  // 일지를 닫으면 그 일지의 화소 자료도 함께 정리할 수 있게 한다.
  var worldMaps = new WeakMap();
  function paper(s) {
    var cache = worldMaps.get(s);
    if (!cache || cache.rev !== s.chartRevision || cache.bits !== s.chartBits) {
      cache = {rev:s.chartRevision, bits:s.chartBits, preview:G.ChartArt.overview(LAT_MIN, LAT_MAX)};
      worldMaps.set(s, cache);
    }
    return cache;
  }
  CV.invalidate = function () { worldMaps=new WeakMap(); };
  /** 알고 있는 해도의 테두리에 맞춘다. 새 대륙을 그리면 다음에 펼칠 범위도 넓어진다. */
  CV.exploredView = function (w, h) {
    var s = S(), bits = s.chartBits, x0 = 720, x1 = -1, y0 = 360, y1 = -1;
    if (bits) for (var y = 0; y < 360; y++) for (var x = 0; x < 720; x++) {
      var i = y * 720 + x; if (!(bits[i >> 3] & (1 << (i & 7)))) continue;
      var lat = 90 - (y + .5) / 2; if (lat < LAT_MIN || lat > LAT_MAX) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (x1 < 0) return { lon: 5, lat: 43, span: 68 };
    var p = G.FX.chart.viewPadding, west = x0 / 2 - 180, east = (x1 + 1) / 2 - 180;
    var north = 90 - y0 / 2, south = 90 - (y1 + 1) / 2;
    return { lon: (west + east) / 2, lat: (north + south) / 2,
      span: Math.min(SPAN_MAX, Math.max(G.FX.chart.viewMinSpan, east - west + p * 2, (north - south + p * 2) * w / h)) };
  };

  /** host 안에 해도를 만든다.
      opts: {w, h, center:[lon,lat], span, ref: 기준 항구(자동항해 표식), actions(c) → [{label, icon, fn}], actionsTop: 단추를 요약 표 위에(목적지 고르기처럼 단추가 할 일일 때),
             seaAction(lon,lat) → {label, fn}, select: 도시 id} */
  /** 항로 선의 바닷길 (두 항구 부두 사이 G.Nav.path) — 한 번 찾으면 기억한다. null = 길 없음(곧은 줄) */
  var ROUTE_PATH = {};
  function* routeSteps(a, b) {
    var k = a < b ? a + '-' + b : b + '-' + a;
    if (ROUTE_PATH[k] !== undefined) return ROUTE_PATH[k];
    if (!G.Nav || !G.Nav.path) return (ROUTE_PATH[k] = null);
    var A = G.CITY_DATA[Math.min(a, b)], B = G.CITY_DATA[Math.max(a, b)], da = A.dock || [A.lat, A.lon], db = B.dock || [B.lat, B.lon], p = null;
    try {
      var s0 = G.Nav.nearestSea(da[1], da[0], 12) || [da[1], da[0]];
      if (G.Nav.pathSteps) p = yield* G.Nav.pathSteps(s0, [db[1], db[0]]);
      else p = G.Nav.path(s0[0], s0[1], db[1], db[0]);
    } catch (e) { p = null; }
    if (p) p = [[da[1], da[0]]].concat(p);
    return (ROUTE_PATH[k] = p);
  }
  CV.routePath = function (a, b) {
    var steps = routeSteps(a, b), part;
    do { part = steps.next(); } while (!part.done);
    return part.value;
  };
  CV.mount = function (host, opts) {
    opts = opts || {};
    var s = S(), W = opts.w || 1100, H = opts.h || 560;
    var ref = opts.ref != null ? opts.ref : (s.loc.mode === 'city' ? s.loc.city : (G.Routes ? G.Routes.origin() : null));
    var here = s.loc.mode !== 'city' ? { lon: s.loc.lon, lat: s.loc.lat } : G.CITY_DATA[s.loc.city];
    var party = s.loc.mode === 'land' ? s.loc : (s.loc.mode === 'city' && s.loc.via === 'land' ? s.landReturn : null);
    var base = party && party.base;
    var ship = base && base.type === 'ship' && Number.isFinite(base.lon) && Number.isFinite(base.lat) ? base : null;
    var wrap = U.el('div', 'chartview');
    var searchId = 'chart-search-' + (++searchSerial);
    wrap.innerHTML = '<div class="cv-search"><label for="' + searchId + '">도시 찾기</label><input id="' + searchId + '" type="search" placeholder="이름·별칭·지역·국가 검색" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="' + searchId + '-list">' +
      '<div class="cv-sort" role="group" aria-label="도시 정렬">정렬 ' +
      [['name', '이름'], ['region', '지역'], ['owner', '국가'], ['size', '규모']].map(function (o) {
        return '<button type="button" data-sort="' + o[0] + '" aria-pressed="' + (o[0] === 'name') + '">' + o[1] + '</button>';
      }).join('') + '</div><div class="cv-results" id="' + searchId + '-list" role="listbox" hidden></div></div>' +
      '<div class="cv-plot"><canvas class="cv-map" width="' + W + '" height="' + H + '"></canvas>' +
      '<div class="cv-zoom"><button class="btn small" data-z="in" title="확대">＋</button><button class="btn small" data-z="out" title="축소">－</button><button class="btn small" data-z="all" title="알려진 해도 전체">전체</button><button class="btn small" data-z="me" title="지금 위치">여기</button>' +
      (ship ? '<button class="btn small" data-z="ship" title="배가 정박한 곳 보기">' + G.icon('ship') + '내 배</button>' : '') + '</div>' +
      '<div class="cv-info" hidden></div></div>' +
      '<div class="cv-legend"><div class="cv-city-keys"></div><details><summary>국가 색상</summary><div class="cv-nation-keys"></div></details>' +
      '<div class="cv-map-keys"><span>▥ 발견한 유적·자연 경관</span><span><i class="lg dia"></i>후원자</span><span><i class="lg flag"></i>계약</span><span><i class="lg me"></i>지금 위치</span><span>? 단서(술집 소문·망루) — 올리면 이름, 누르면 단서</span><span>재탐사 ① 윤곽 ② 강 ③ 산 ④ 지형</span><span>미지의 삽화: 옛 항해자의 상상</span></div></div>';
    fillLegend(wrap.querySelector('.cv-legend'));
    host.appendChild(wrap);
    var cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d'), info = wrap.querySelector('.cv-info');
    cv.style.width = '100%'; cv.style.height = 'auto'; cv.style.display = 'block';
    var layers = G.DiscoverySign.paperLayers(cv, W, H, function () {
      if (!dead) { worldMaps.delete(s); stopDetail(); draw(); }
    });
    var fit = CV.exploredView(W, H);
    var view = !opts.center && !opts.span ? fit : { lon: opts.center ? opts.center[0] : (here ? U.clamp(here.lon, -150, 150) : 0), lat: opts.center ? opts.center[1] : (here ? here.lat : 20), span: opts.span || fit.span };
    var drawnMarks = [], hoverMark = null;   // 단서 문양에 마우스를 올리면 이름, 누르면 단서.
    var pending = null, idleT = null, detailFrame = null, masks = {};
    var routeFrame = null, routes = new Map(), routeNet, routeLines;
    var hover = null, hoverDisc = null, sel = opts.select != null ? G.CITY_DATA[opts.select] : null, seaSel = null, dead = false;
    var landmarkImages = new Set(), landmarkRedraw = null, cityMarks = [];
    function pendingLandmarkImage(key) {
      if (landmarkImages.has(key)) return;
      landmarkImages.add(key);
      G.Img.load(key).then(function () {
        if (dead || landmarkRedraw != null) return;
        landmarkRedraw = setTimeout(function () { landmarkRedraw = null; draw(); }, 40);
      });
    }
    function latSpan() { return view.span * H / W; }
    function clampView() {
      view.span = U.clamp(view.span, SPAN_MIN, SPAN_MAX);
      var ls = latSpan();
      var pad = G.FX.chart.viewPadding;
      var south = ship ? Math.min(LAT_MIN, ship.lat - pad) : LAT_MIN, north = ship ? Math.max(LAT_MAX, ship.lat + pad) : LAT_MAX;
      if (ls >= north - south) view.lat = (north + south) / 2; else view.lat = U.clamp(view.lat, south + ls / 2, north - ls / 2);
      if (view.span >= 360) view.lon = 0; else view.lon = U.clamp(view.lon, -180 + view.span / 2, 180 - view.span / 2);
    }
    function box() { var ls = latSpan(); return { lon0: view.lon - view.span / 2, lon1: view.lon + view.span / 2, lat0: view.lat - ls / 2, lat1: view.lat + ls / 2 }; }
    function px(lon, lat, b) { b = b || box(); return [(lon - b.lon0) / (b.lon1 - b.lon0) * W, (b.lat1 - lat) / (b.lat1 - b.lat0) * H]; }
    function toWorld(x, y) { var b = box(); return [b.lon0 + x / W * (b.lon1 - b.lon0), b.lat1 - y / H * (b.lat1 - b.lat0)]; }
    function evPos(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }

    // ------------------------------------------------ 그리기
    function stopDetail() {
      clearTimeout(idleT);
      if (detailFrame != null) cancelAnimationFrame(detailFrame);
      pending = detailFrame = idleT = null;
    }
    // 열자마자 단서와 항구를 누를 수 있다. 마지막으로 멈춘 위치의 지형만 나누어 그리고 완성된 판을 교체한다.
    function detail(cache, key, b, wide) {
      if (pending && pending.key === key && pending.cache === cache) return;
      stopDetail();
      var job = pending = {key:key, cache:cache};
      var area = wide ? {lon0:-180,lon1:180,lat0:LAT_MIN,lat1:LAT_MAX} : b;
      var steps = G.ChartArt.terrainSteps(wide ? 1440 : W, wide ? 620 : H, area, null, masks);
      function part() {
        if (dead || job !== pending || s !== S()) { stopDetail(); return; }
        if (cache !== paper(s) || job.art !== G.ChartArt.revision) { stopDetail(); draw(); return; }
        var until = performance.now() + G.FX.loop.workBudgetMs, next;
        do { next = steps.next(); } while (!next.done && performance.now() < until);
        if (!next.done) { detailFrame = requestAnimationFrame(part); return; }
        cache.key = key; cache.canvas = next.value;
        pending = detailFrame = null;
        draw();
      }
      job.art = G.ChartArt.revision;
      idleT = setTimeout(function () { detailFrame = requestAnimationFrame(part); }, G.FX.chart.detailDelayMs);
    }
    function terrain() {
      var b = box(), cache = paper(s), wide = view.span >= 300;
      var key = (wide ? 'world' : [W,H,b.lon0.toFixed(3),b.lat0.toFixed(3),view.span.toFixed(3)].join(':')) + ':' + G.ChartArt.revision;
      if (cache.key !== key) detail(cache, key, b, wide);
      else {
        if (pending) stopDetail();
        if (!wide) { ctx.drawImage(cache.canvas, 0, 0); return; }
      }
      var wc = cache.key === key ? cache.canvas : cache.preview;
      var sx = (b.lon0 + 180) / 360 * wc.width, sy = (LAT_MAX - b.lat1) / (LAT_MAX - LAT_MIN) * wc.height;
      var sw = view.span / 360 * wc.width, sh = latSpan() / (LAT_MAX - LAT_MIN) * wc.height;
      ctx.imageSmoothingEnabled = true; ctx.fillStyle = '#d6c49c'; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(wc, sx, sy, sw, sh, 0, 0, W, H);
    }
    // 긴 항로 한 줄도 여러 화면에 나눠 계산한다. 마우스를 움직여도 같은 길을 중복해서 찾지 않는다.
    function drawRoutes() {
      routeFrame = null;
      if (dead || s !== S()) return;
      var changed = false, until = performance.now() + G.FX.loop.workBudgetMs;
      while (routes.size && detailFrame == null && performance.now() < until) {
        var first = routes.entries().next().value;
        if (first[1].next().done) { routes.delete(first[0]); changed = true; }
      }
      if (routes.size) routeFrame = requestAnimationFrame(drawRoutes);
      if (changed) draw();
    }
    function draw() {
      if (dead) return;
      var b = box(), zoom = CITY.zoom;
      var cityScale = U.clamp(Math.pow(zoom.span / view.span, zoom.power), zoom.min, zoom.max);
      ctx = layers.ground;
      ctx.save(); terrain(); G.ChartArt.finish(ctx, W, H);
      // 항로 경험 (열린 항로 진한 선, 익히는 중 점선)
      // 같은 항로망으로 지도를 끌거나 선을 이어 그릴 때 목록 전체를 다시 정렬하지 않는다.
      var net = G.Routes && G.Routes.net();
      if (net && routeNet !== net) { routeNet = net; routeLines = G.Routes.list(); }
      if (routeLines) routeLines.forEach(function (r) {
        var A = G.CITY_DATA[r.a], B = G.CITY_DATA[r.b];
        var k = r.a < r.b ? r.a + '-' + r.b : r.b + '-' + r.a, path;
        if (ROUTE_PATH[k] === undefined) {
          if (!routes.has(k)) routes.set(k, routeSteps(r.a, r.b));
          return;
        }
        path = ROUTE_PATH[k];
        ctx.strokeStyle = r.open ? 'rgba(31,122,120,.8)' : 'rgba(90,60,30,.45)'; ctx.lineWidth = r.open ? 2.2 : 1.2; ctx.setLineDash(r.open ? [] : [4, 4]);
        ctx.beginPath();
        if (path && path.length > 1) {
          var last = null;
          path.forEach(function (q, i) { var pq = px(q[0], q[1], b); if (!i || (last && Math.abs(pq[0] - last[0]) > W / 2)) ctx.moveTo(pq[0], pq[1]); else ctx.lineTo(pq[0], pq[1]); last = pq; });
        } else {
          if (Math.abs(A.lon - B.lon) > 180) return;
          var pa = px(A.lon, A.lat, b), pb = px(B.lon, B.lat, b); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]);
        }
        ctx.stroke(); ctx.setLineDash([]);
      });
      if (routes.size && routeFrame == null) routeFrame = requestAnimationFrame(drawRoutes);
      if (G.Treaty) G.Treaty.drawChart(ctx, function (lon, lat) { return px(lon, lat, b); }, W, H);   // 토르데시야스·사라고사 선
      var fs = 13, font = getComputedStyle(document.body).fontFamily;
      // 제독이 직접 발견한 도시 밖 유적·자연 경관만 지도에 남긴다.
      var landmarkScale = discoveryScale(), landmarkLabels = [];
      var chartLandmarkPx=function(lon,lat){return px(lon,lat,b);};
      landmarks().forEach(function (d) {
        var layout=G.DiscoveryIcon.screen(d,chartLandmarkPx,landmarkScale,0,W/view.span,[0,0,W,H]);
        if(!layout)return;
        var p=[layout.x,layout.y];
        var mark = G.DiscoveryIcon.draw(ctx,d,p[0],p[1],{scale:landmarkScale,selected:d===hoverDisc,layout:layout,pending:pendingLandmarkImage});
        if (d === hoverDisc) landmarkLabels.push([d, p, mark.radius]);
      });
      ctx.restore();
      ctx = cv.getContext('2d');
      ctx.save(); ctx.clearRect(0, 0, W, H);
      drawnMarks = I.chartMarks(ctx, chartLandmarkPx, fs, view.span, W, H, here, {layers:layers}) || [];
      var labels = [], selectedMark = null, positionMarked = false;
      cityMarks = [];
      var cityMargin = CITY.radii[3] * cityScale + CITY.ringGap * 3;
      cities().forEach(function (c) {
        var p = px(c.lon, c.lat, b);
        if (p[0] < -cityMargin || p[0] > W + cityMargin || p[1] < -cityMargin || p[1] > H + cityMargin) return;
        var f = G.CityInfo.flags(c, ref), atCity = c === here;
        var r = CV.drawCity(ctx, c, p[0], p[1], cityScale, f.auto, atCity);
        var mark = { city: c, x: p[0], y: p[1], radius: r };
        cityMarks.push(mark);
        if (c === sel) selectedMark = mark;
        if (atCity) positionMarked = true;
        if (f.sponsor) { var dx = p[0] + r + 3, dy = p[1] - r, dz = 3.3 * cityScale; ctx.fillStyle = '#c9a030'; ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(dx, dy - dz); ctx.lineTo(dx + dz, dy); ctx.lineTo(dx, dy + dz); ctx.lineTo(dx - dz, dy); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        if (f.contract) { var fx = p[0] - r - 2, fy = p[1]; ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 13); ctx.stroke(); ctx.fillStyle = '#b01e1e'; ctx.beginPath(); ctx.moveTo(fx, fy - 13); ctx.lineTo(fx - 9, fy - 10); ctx.lineTo(fx, fy - 7); ctx.closePath(); ctx.fill(); }
        if (c === sel || c === hover) labels.push([c, p, r]);
        else if (view.span <= 16 && c.port) labels.push([c, p, r, true]);
      });
      // 이름: 고른 도시·마우스를 올린 도시, 아주 크게 확대했을 때만 항구 이름
      ctx.font = '700 ' + fs + 'px ' + font; ctx.textBaseline = 'middle';
      var rects = [];
      labels.sort(function (a, b2) { return (a[3] ? 1 : 0) - (b2[3] ? 1 : 0); }).forEach(function (L) {
        var c = L[0], p = L[1], tw = ctx.measureText(c.name).width + 10, x = p[0] + L[2] + 5, y = p[1];
        if (x + tw > W) x = p[0] - L[2] - 5 - tw;
        var rc = [x, y - 10, tw, 20];
        if (L[3] && rects.some(function (q) { return rc[0] < q[0] + q[2] && q[0] < rc[0] + rc[2] && rc[1] < q[1] + q[3] && q[1] < rc[1] + rc[3]; })) return;
        rects.push(rc);
        ctx.fillStyle = L[3] ? 'rgba(242,231,204,.8)' : 'rgba(30,20,12,.82)'; ctx.fillRect(rc[0], rc[1], rc[2], rc[3]);
        ctx.fillStyle = L[3] ? '#3a2410' : '#f2e7cc'; ctx.fillText(c.name, x + 5, y + 1);
      });
      ctx.font = '600 ' + fs + 'px ' + font;
      landmarkLabels.forEach(function (L) {
        var d = L[0], p = L[1], tw = ctx.measureText(d.name).width + 10, x = p[0] + L[2] + 5, y = p[1];
        if (x + tw > W) x = p[0] - L[2] - 5 - tw;
        ctx.fillStyle = 'rgba(30,20,12,.82)'; ctx.fillRect(x, y - 10, tw, 20); ctx.fillStyle = '#f2e7cc'; ctx.fillText(d.name, x + 5, y + 1);
      });
      if (ship) { var sp = px(ship.lon, ship.lat, b); drawMooredShip(ctx, sp[0], sp[1], W, H); }
      // 단서 문양을 가리키면 발견물 이름을 띄운다.
      if (hoverMark && !G.Disc.foundByMe(hoverMark.m.d.id) && G.Explore && G.Explore.markerTip) {
        var hm = drawnMarks.filter(function (q) { return q.m.d === hoverMark.m.d; })[0] || hoverMark;
        var tt = G.Explore.markerTip(hm.m), sub = '누르면 단서를 봅니다', tw2 = Math.max(ctx.measureText(tt).width, ctx.measureText(sub).width) + 14, tx = hm.x + 14, ty = hm.y - 32;
        if (tx + tw2 > W) tx = hm.x - 14 - tw2; if (ty < 2) ty = hm.y + 14;
        ctx.fillStyle = 'rgba(30,20,12,.88)'; ctx.fillRect(tx, ty, tw2, 38);
        ctx.fillStyle = '#f2e7cc'; ctx.fillText(tt, tx + 7, ty + 11); ctx.fillStyle = 'rgba(242,231,204,.7)'; ctx.fillText(sub, tx + 7, ty + 28);
      }
      if (selectedMark) { ctx.strokeStyle = CITY.ink; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); circle(ctx, selectedMark.x, selectedMark.y, selectedMark.radius + CITY.ringGap * 3); ctx.stroke(); ctx.setLineDash([]); }
      if (seaSel) { var q2 = px(seaSel[0], seaSel[1], b); ctx.strokeStyle = '#1e3552'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(q2[0] - 7, q2[1] - 7); ctx.lineTo(q2[0] + 7, q2[1] + 7); ctx.moveTo(q2[0] + 7, q2[1] - 7); ctx.lineTo(q2[0] - 7, q2[1] + 7); ctx.stroke(); }
      // 지금 위치
      if (here && !positionMarked) {
        var hp = px(here.lon, here.lat, b);
        ctx.fillStyle = '#1e3552'; ctx.strokeStyle = '#f2e7cc'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(hp[0], hp[1], 5.5, 0, 7); ctx.fill(); ctx.stroke();
        if (s.loc.mode !== 'city') { var hd = s.loc.heading || 0; ctx.strokeStyle = '#1e3552'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hp[0], hp[1]); ctx.lineTo(hp[0] + Math.cos(hd) * 14, hp[1] - Math.sin(hd) * 14); ctx.stroke(); }
      }
      // 축척
      ctx.fillStyle = 'rgba(40,25,10,.7)'; ctx.font = '12px ' + font; ctx.textBaseline = 'alphabetic';
      ctx.fillText('경도 ' + Math.round(view.span) + '° 폭', W - 96, H - 10);
      // 가장자리 그늘
      var g2 = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72);
      g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(90,60,20,.3)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    var cityList = null;
    function cities() {
      if (!cityList) cityList = s.known.map(function (id) { return G.CITY_DATA[id]; }).filter(function (c) { return c && R.cityExists(c); });
      return cityList;
    }
    function landmarks() { return G.DiscoveryIcon ? G.DiscoveryIcon.visible() : []; }
    function discoveryScale() { return U.clamp(Math.pow(32 / view.span, 0.25) * 0.75, 0.42, 1.15) * 0.95; }
    function cityAt(x, y) {
      var best = null, bd = Infinity;
      cityMarks.forEach(function (mark) {
        var dx = mark.x - x, dy = mark.y - y, d = dx * dx + dy * dy;
        var hit = Math.max(CITY.minHit, mark.radius + CITY.hitPadding);
        if (d <= hit * hit && d < bd) { bd = d; best = mark.city; }
      });
      return best;
    }
    function markAt(x, y) {
      var best = null, bd = Infinity;
      drawnMarks.forEach(function (q) {
        if (G.Disc.foundByMe(q.m.d.id)) return;
        var d = (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y);
        if (d <= q.radius * q.radius && d < bd) { bd = d; best = q; }
      });
      return best;
    }
    /** 단서 문양을 누르면 출처와 내용을 읽고 수첩으로 갈 수 있다. */
    function showMark(q) {
      if (G.Disc.foundByMe(q.m.d.id)) return;
      var o = G.Explore.markerInfo(q.m), dw = here ? U.dirName(Math.atan2(q.m.lat - here.lat, G.Geo.wrapLon(q.m.lon - here.lon))) : '';
      sel = null; seaSel = null;
      var act = opts.markAction ? opts.markAction(q.m) : null;
      info.innerHTML = '<button class="ci-x" title="닫기">×</button><div class="ci-h"><b>' + U.esc(o.name) + '</b><span class="ci-sub">' + U.esc(o.cat) + ' · 아직 찾지 못한 발견물</span></div>' +
        '<div class="ci-hint" style="margin:8px 0">' + U.esc(o.hint) + '</div>' +
        '<div class="muted" style="font-size:14px">' + U.esc(o.src) + (o.lv > 1 ? ' · 단서 ' + o.lv + '겹' : '') + (dw ? ' · 여기서 ' + dw + '쪽 약 ' + o.dist.toFixed(1) + '°' : '') + ' · 표식은 짐작한 자리 — 가까이 갈수록 좁혀집니다</div>' +
        '<div class="ci-acts">' + (o.hasHint ? '<button class="btn small navy" data-a="hint">' + G.icon('book') + '수첩 「단서」에서 보기</button>' : '') + (act ? '<button class="btn small" data-a="go">' + U.esc(act.label) + '</button>' : '') + '</div>';
      info.hidden = false;
      info.querySelector('.ci-x').onclick = function () { info.hidden = true; draw(); };
      var hb = info.querySelector('[data-a="hint"]'); if (hb) hb.onclick = function () { if (opts.onHint) opts.onHint(o.id); else if (I.showHint) I.showHint(o.id); };
      var gb = info.querySelector('[data-a="go"]'); if (gb) gb.onclick = function () { if (!G.Disc.foundByMe(o.id)) act.fn(q.m); };
      draw();
    }
    function landmarkAt(x, y, margin) {
      var b = box(), scale = discoveryScale();
      return G.DiscoveryIcon ? G.DiscoveryIcon.at(landmarks(),function(lon,lat){return px(lon,lat,b);},x,y,scale,0,W/view.span,margin) : null;
    }

    // ------------------------------------------------ 도시 요약
    function showCity(c) {
      sel = c; seaSel = null;
      var acts = opts.actions ? opts.actions(c) || [] : [];
      info.innerHTML = '<button class="ci-x" title="닫기">×</button>' + G.CityInfo.html(c, ref) +
        (acts.length ? '<div class="ci-acts">' + acts.map(function (a, i) { return '<button class="btn small' + (i === 0 ? ' navy' : '') + '" data-i="' + i + '">' + (a.icon ? G.icon(a.icon) : '') + U.esc(a.label) + '</button>'; }).join('') + '</div>' : '');
      info.hidden = false;
      info.scrollTop = 0;
      // 요약이 길면 맨 아래 단추가 창 밖으로 밀려 굴려야 보인다 — actionsTop이면 이름·꼬리표 바로 아래(표 위)로 올린다 (2026-10-25)
      if (opts.actionsTop) { var ab = info.querySelector('.ci-acts'), tb = info.querySelector('.ci-tbl'); if (ab && tb) { tb.parentNode.insertBefore(ab, tb); ab.style.margin = '8px 0 10px'; } }
      info.querySelector('.ci-x').onclick = function () { sel = null; info.hidden = true; draw(); };
      U.$$('.ci-acts .btn', info).forEach(function (bt) { bt.onclick = function () { acts[+bt.dataset.i].fn(c); }; });
      draw();
    }
    function showSea(lon, lat) {
      var a = opts.seaAction && opts.seaAction(lon, lat);
      if (!a) { sel = null; info.hidden = true; seaSel = null; draw(); return; }
      sel = null; seaSel = [lon, lat];
      info.innerHTML = '<button class="ci-x" title="닫기">×</button><div class="ci-h"><b>바다</b><span class="ci-sub">' + U.fmtLat(lat) + ' · ' + U.fmtLon(lon) + '</span></div><div class="ci-hint" style="margin:8px 0">' + U.esc(a.note || '') + '</div><div class="ci-acts"><button class="btn small navy">' + U.esc(a.label) + '</button></div>';
      info.hidden = false;
      info.scrollTop = 0;
      info.querySelector('.ci-x').onclick = function () { seaSel = null; info.hidden = true; draw(); };
      info.querySelector('.ci-acts .btn').onclick = function () { a.fn(lon, lat); };
      draw();
    }

    // 알고 있는 현존 도시만 찾는다. 선택은 위치·요약만 바꾸고 항해 명령은 기존 단추를 쓴다.
    var search = wrap.querySelector('.cv-search'), field = search.querySelector('input'), hits = search.querySelector('.cv-results');
    var matches = [], active = 0, sort = 'name', desc = false, cityRows, selected;
    function closeSearch() { hits.hidden = true; field.setAttribute('aria-expanded', 'false'); field.removeAttribute('aria-activedescendant'); }
    function chooseCity(c) {
      closeSearch(); field.value = G.cityName(c);
      view.lon = c.lon; view.lat = c.lat; view.span = Math.min(view.span, 32); clampView(); showCity(c);
    }
    function markSearch() {
      var b = matches[active] && matches[active].button;
      if (selected && selected !== b) {
        selected.classList.remove('on'); selected.setAttribute('aria-selected', 'false');
      }
      if (b) {
        if (selected !== b) { b.classList.add('on'); b.setAttribute('aria-selected', 'true'); }
        field.setAttribute('aria-activedescendant', b.id);
        b.scrollIntoView({ block: 'nearest' });
      } else field.removeAttribute('aria-activedescendant');
      selected = b;
    }
    function showMatches() {
      if (!cityRows) cityRows = cities().map(function (c, i) {
        var region = G.REGIONS[c.region] || '', owner = R.cityOwner(c) || '', name = G.cityName(c);
        var detail = [region, owner, G.CityIcon.label(c)].filter(Boolean).join(' · ');
        return { city: c, name: name, region: region, owner: owner, size: G.CityIcon.mapSize(c),
          id: searchId + '-hit-' + i, detail: detail, exact: G.ListSearch.fold(name), original: G.ListSearch.fold(c.name),
          text: G.ListSearch.fold([c.name, detail, name !== c.name ? name : ''].concat(c.aliases || []).join(' ')) };
      });
      var q = G.ListSearch.fold(field.value), match = G.ListSearch.matchFolded(field.value);
      active = 0;
      matches = cityRows.filter(function (r) { return match(r.text); }).sort(function (a, b) {
        var exact = q && sort === 'name' ? Number(b.exact === q || b.original === q) - Number(a.exact === q || a.original === q) : 0;
        var cmp = sort === 'size' ? a.size - b.size : a[sort].localeCompare(b[sort], 'ko');
        return exact || (desc ? -cmp : cmp) || a.name.localeCompare(b.name, 'ko');
      });
      // 도시마다 단추 하나를 쓰고, 방향키로 옮길 때는 앞뒤 두 곳만 바꾼다.
      if (matches.length) G.ListSearch.showRows(hits, matches.map(function (r) {
        if (!r.button) {
          var b = r.button = U.el('button', '', U.esc(r.name) + ' <small>' + U.esc(r.detail) + '</small>');
          b.type = 'button'; b.id = r.id; b.tabIndex = -1;
          b.setAttribute('role', 'option'); b.setAttribute('aria-selected', 'false');
          b.onclick = function () { chooseCity(r.city); };
        }
        return r.button;
      }));
      else hits.innerHTML = '<div class="cv-empty" role="status">알고 있는 도시 중에 일치하는 곳이 없습니다.</div>';
      hits.hidden = false; field.setAttribute('aria-expanded', 'true'); markSearch();
    }
    field.oninput = showMatches;
    field.onclick = function () { if (hits.hidden) showMatches(); };
    var sortButtons = U.$$('.cv-sort button', search);
    sortButtons.forEach(function (btn) {
      btn.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); };
      btn.onclick = function () {
        var key = btn.dataset.sort;
        desc = sort === key && !hits.hidden ? !desc : key === 'size';
        sort = key;
        sortButtons.forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
        search.querySelector('.cv-sort').classList.toggle('desc', desc);
        field.focus({ preventScroll: true });
        showMatches();
      };
    });
    field.onkeydown = function (e) {
      if (e.isComposing) return;
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); closeSearch(); field.blur(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.stopPropagation(); e.preventDefault();
        if (hits.hidden) { showMatches(); return; }
        if (matches.length) { active = (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length; markSearch(); }
      } else if (e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); if (!hits.hidden && matches[active]) chooseCity(matches[active].city); }
    };
    wrap.addEventListener('mousedown', function (e) { if (!search.contains(e.target)) closeSearch(); });

    // ------------------------------------------------ 조작
    function zoomAt(k, x, y) {
      var w0 = toWorld(x, y);
      view.span /= k; clampView();
      var w1 = toWorld(x, y);
      view.lon += w0[0] - w1[0]; view.lat += w0[1] - w1[1]; clampView();
      draw();
    }
    cv.addEventListener('wheel', function (e) { e.preventDefault(); e.stopPropagation(); var p = evPos(e); zoomAt(e.deltaY < 0 ? 1.25 : 1 / 1.25, p[0], p[1]); }, { passive: false });
    var drag = null;
    cv.addEventListener('mousedown', function (e) { if (e.button !== 0) return; e.stopPropagation(); drag = { p: evPos(e), lon: view.lon, lat: view.lat, moved: false }; });
    function onMove(e) {
      var p = evPos(e);
      if (drag) {
        var dx = p[0] - drag.p[0], dy = p[1] - drag.p[1];
        if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
        if (drag.moved) { view.lon = drag.lon - dx / W * view.span; view.lat = drag.lat + dy / H * latSpan(); clampView(); cv.style.cursor = 'grabbing'; draw(); }
        return;
      }
      if(e.target!==cv)return;
      var hc = cityAt(p[0], p[1]), hq = hc ? null : markAt(p[0], p[1]), hd = hc || hq ? null : landmarkAt(p[0], p[1],G.FX.natureLandmark.hoverMargin);
      var mkChanged = (hq ? hq.m.d : null) !== (hoverMark ? hoverMark.m.d : null);
      if (hc !== hover || hd !== hoverDisc || mkChanged) { hover = hc; hoverDisc = hd; hoverMark = hq; cv.style.cursor = hc || hd || hq ? 'pointer' : 'grab'; draw(); }
    }
    function onUp(e) {
      if (!drag) return;
      var d = drag; drag = null; cv.style.cursor = hover || hoverDisc || hoverMark ? 'pointer' : 'grab';
      if (d.moved) return;
      var p = evPos(e), c = cityAt(p[0], p[1]), mq = c ? null : markAt(p[0], p[1]), dsc = c || mq ? null : landmarkAt(p[0], p[1]);
      if (c) showCity(c); else if (mq && G.Explore && G.Explore.markerInfo) showMark(mq); else if (dsc && G.Scenes && G.Scenes.discoveryCard) G.Scenes.discoveryCard(dsc, 0); else { var w = toWorld(p[0], p[1]); showSea(w[0], w[1]); }
    }
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
    cv.addEventListener('mouseleave', function () { if ((hover || hoverDisc || hoverMark) && !drag) { hover = null; hoverDisc = null; hoverMark = null; draw(); } });
    cv.addEventListener('dblclick', function (e) { var p = evPos(e); zoomAt(2, p[0], p[1]); });
    U.$$('.cv-zoom .btn', wrap).forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var z = b.dataset.z;
        if (z === 'in') zoomAt(1.6, W / 2, H / 2); else if (z === 'out') zoomAt(1 / 1.6, W / 2, H / 2);
        else if (z === 'all') { var fitted = CV.exploredView(W, H); view.lon = fitted.lon; view.lat = fitted.lat; view.span = fitted.span; clampView(); draw(); }
        else if (z === 'me' && here) { view.lon = here.lon; view.lat = here.lat; view.span = Math.min(view.span, 60); clampView(); draw(); }
        else if (z === 'ship' && ship) {
          sel = null; seaSel = null; info.hidden = true;
          view.lon = ship.lon; view.lat = ship.lat; view.span = Math.min(view.span, G.FX.chart.mooredShip.focusSpan); clampView(); draw();
        }
      };
    });
    // 창이 닫히면 전역 이벤트를 떼어 낸다
    var mo = new MutationObserver(function () {
      if (!document.body.contains(wrap)) {
        dead = true; stopDetail(); clearTimeout(landmarkRedraw); masks = null;
        if (routeFrame != null) cancelAnimationFrame(routeFrame);
        routes.forEach(function (steps) { steps.return(); }); routes.clear();
        window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); mo.disconnect();
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    cv.style.cursor = 'grab';
    clampView(); draw();
    if(G.TerrainArt)G.TerrainArt.ready.then(function(){if(!dead)draw();});
    // 이미 읽은 문양은 창을 다시 열어도 같은 그림이다. 첫 로딩이 끝난 때만 새 판을 그린다.
    var artBefore=G.ChartArt.revision;
    G.ChartArt.preload().then(function () { if (!dead && G.ChartArt.revision!==artBefore) draw(); });
    if (sel) showCity(sel);
    var api = { el: wrap, redraw: draw, view: view, select: showCity, marks: function () { return drawnMarks; }, showMark: showMark,
      pending: function () { return !!pending || !!routes.size; } };
    wrap._cv = api;   // 시험용 (tests/chart_hint_marks_smoke.js)
    return api;
  };
})(window.G = window.G || {});
