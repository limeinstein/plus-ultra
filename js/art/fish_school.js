/* 앞서 가는 물고기가 들머리를 알리고 물길 끝에서는 여러 떼가 모였다가 흩어진다. */
(function (G) {
  'use strict';
  var U = G.U, F = G.FX.fishSchool, TAU = Math.PI * 2;
  var schools = new WeakMap(), voyage;
  var coastalFish = {
    sailfish: 'bill', pufferfish: 'round', manta: 'ray', lionfish: 'reef',
    angelfish: 'reef', clownfish: 'reef', bluetang: 'reef'
  };
  var shapes = {
    f_swordfish: 'bill', f_marlin: 'bill', f_flying: 'wing', f_oarfish: 'ribbon',
    f_sunfish: 'sun', f_puffer: 'round', f_seadragon: 'leaf'
  };
  // 몸통 너비, 가슴지느러미 길이, 꼬리 펼침, 꼬리 갈라짐, 주둥이 길이.
  var forms = {
    shoal: [.18, .26, .23, .17, 0], bill: [.12, .22, .29, .22, .23],
    round: [.27, .28, .13, .08, 0], wing: [.15, .43, .26, .17, 0],
    ribbon: [.10, .20, .15, .07, 0], reef: [.24, .28, .24, .13, 0],
    ray: [.23, .61, .08, 0, 0], sun: [.31, .38, .10, 0, 0],
    leaf: [.12, .16, .077, 0, .09]
  };

  function isFish(d) {
    // 낚시 자료에는 거대 오징어도 들어 있다. 나머지 바다 동물은 따로 그린다.
    return !!(d && d.cat === 'creature' && (d.how === 'sea' || d.how === 'special') &&
      (coastalFish[d.id] || (d.id !== 'f_giantsquid' && (d.fish || (G.FISH_EXTRA || {})[d.id]))));
  }

  function school(d) {
    var state = G.Game && G.Game.state;
    if (voyage !== state) { voyage = state; schools = new WeakMap(); }
    var cached = schools.get(d);
    if (cached) return cached;
    var rng = U.makeRng(U.strHash('fish-school:' + d.id));
    var angle = (rng() - .5) * Math.PI * .9 + (rng() < .5 ? 0 : Math.PI);
    var offset = rng(), swimmers = [];
    for (var i = 0; i < F.count[1]; i++) {
      swimmers.push({
        lag: rng() * F.gather.stagger,
        lane: rng() - rng(), phase: rng() * TAU, size: U.lerp(.64, 1, rng()),
        rate: U.lerp(F.tailRate[0], F.tailRate[1], rng()), depth: rng()
      });
    }
    var shape = coastalFish[d.id] || shapes[d.id] || 'shoal';
    cached = { d: d, angle: angle, offset: offset, swimmers: swimmers, form: forms[shape],
      shape: shape, stroke: G.FX.animalMotion.school[shape] };
    schools.set(d, cached);
    return cached;
  }

  // 해안에 걸친 추정 좌표는 가까운 물 쪽으로 옮기고, 양쪽으로 이어진 물길을 골라 헤엄친다.
  function waterway(data, at) {
    var previous = data.waterway;
    if (previous && previous.lon === at.lon && previous.lat === at.lat) return previous;
    var c = F.coast, sdf = G.Geo.sdf, x = at.lon, y = at.lat, depth = sdf(x, y);
    var angle = data.angle;
    for (var ring = 1; ring <= c.rings && depth > -c.center; ring++) {
      var radius = c.step * ring;
      for (var i = 0; i < c.bearings; i++) {
        var dir = i * TAU / c.bearings;
        var lon = at.lon + Math.cos(dir) * radius, lat = at.lat + Math.sin(dir) * radius;
        var d = sdf(lon, lat);
        if (d < depth) { x = lon; y = lat; depth = d; }
      }
    }
    if (depth > -c.deep) {
      var best = Infinity;
      for (var i = 0; i < c.bearings; i++) {
        var dir = data.angle + i * Math.PI / c.bearings;
        var dx = Math.cos(dir) * c.look, dy = Math.sin(dir) * c.look;
        var bottleneck = Math.max(sdf(x + dx, y - dy), sdf(x - dx, y + dy));
        var score = bottleneck + Math.sin(i * Math.PI / c.bearings) * c.bias;
        if (score < best) { best = score; angle = dir; }
      }
      if (Math.cos(angle - data.angle) < 0) angle -= Math.PI;
    }
    data.waterway = { lon: at.lon, lat: at.lat, x: x, y: y, angle: angle };
    return data.waterway;
  }

  function pointAt(route, distance) {
    var s = route.segments.find(function (s) { return distance <= s.end; }) || route.segments[route.segments.length - 1];
    if (!s) return [route.x, route.y];
    var f = U.clamp((distance - s.start) / (s.end - s.start), 0, 1);
    return [s.x + s.dx * f, s.y + s.dy * f];
  }

  function routeFrom(data, at, boat) {
    var channel = waterway(data, at), guide = F.guide, wrap = G.Geo.wrapLon;
    var dx = wrap(boat.lon - channel.x), dy = boat.lat - channel.y;
    var bearing = Math.hypot(dx, dy) > guide.behind ? Math.atan2(dy, dx) : -channel.angle + Math.PI;
    var old = data.route;
    if (old && G.Geo.dist(channel.x, channel.y, old.x, old.y) < guide.reanchor &&
        (old.length || G.Geo.dist(boat.lon, boat.lat, old.fromLon, old.fromLat) < guide.fade) &&
        (Math.hypot(dx, dy) < guide.range - guide.fade || Math.cos(bearing - old.bearing) > .35)) return old;

    var end = [channel.x, channel.y], start = [end[0] + Math.cos(bearing) * guide.range, end[1] + Math.sin(bearing) * guide.range];
    var atSea = G.Geo.isSea(boat.lon, boat.lat);
    if (!G.Geo.isSea(start[0], start[1])) {
      start = atSea ? [boat.lon, boat.lat] : G.Nav.nearestSea(start[0], start[1], 8);
    }
    var nodes = [end];
    if (start && G.Geo.isSea(end[0], end[1])) {
      start[0] = end[0] + wrap(start[0] - end[0]);
      var middle = [(start[0] + end[0]) * .5 - Math.sin(bearing) * guide.curve,
        (start[1] + end[1]) * .5 + Math.cos(bearing) * guide.curve];
      if (G.Nav.clear(start, middle) && G.Nav.clear(middle, end)) nodes = [start, middle, end];
      else if (G.Nav.clear(start, end)) nodes = [start, end];
      else {
        var path = G.Nav.seaPath(start[0], start[1], end[0], end[1]);
        // 곶 너머의 들머리가 막혀 있으면 지금 배가 떠 있는 물길에서 시작한다.
        if (!path && atSea && G.Geo.dist(start[0], start[1], boat.lon, boat.lat) > guide.reanchor) {
          path = G.Nav.seaPath(boat.lon, boat.lat, end[0], end[1]);
        }
        if (path) nodes = path;
      }
    }
    var route = { bearing: bearing, x: end[0], y: end[1], fromLon: boat.lon, fromLat: boat.lat,
      length: 0, segments: [] };
    for (var i = 1; i < nodes.length; i++) {
      var a = nodes[i - 1], b = nodes[i], sx = wrap(b[0] - a[0]), sy = b[1] - a[1];
      var length = Math.hypot(sx, sy);
      if (length < .001) continue;
      route.segments.push({ x: a[0], y: a[1], dx: sx, dy: sy, start: route.length, end: route.length + length });
      route.length += length;
    }
    var steps = G.FX.animalTracking.steps;
    route.marks = Array.from({ length: route.length ? steps + 1 : 0 }, function (_, i) {
      var p = pointAt(route, route.length * i / steps);
      return { lon: wrap(p[0]), lat: p[1] };
    });
    data.route = route;
    return route;
  }

  function boatProgress(route, boat) {
    var best = Infinity, progress = 0;
    route.segments.forEach(function (s) {
      var dx = G.Geo.wrapLon(boat.lon - s.x), dy = boat.lat - s.y;
      var f = U.clamp((dx * s.dx + dy * s.dy) / (s.dx * s.dx + s.dy * s.dy), 0, 1);
      var gap = Math.hypot(dx - f * s.dx, dy - f * s.dy);
      if (gap < best) { best = gap; progress = U.lerp(s.start, s.end, f); }
    });
    return progress;
  }

  function trail(d, at, boat) {
    return routeFrom(school(d), at, boat).marks;
  }

  function fish(ctx, data, palette, phase, finScale) {
    var form = data.form, stroke = data.stroke;
    var width = form[0], fins = form[1] * finScale, fork = form[2], notch = form[3];
    // 머리 쪽은 거의 고정되고 몸 뒤쪽으로 갈수록 좌우 움직임이 커진다.
    var hip = Math.sin(phase) * F.tailSwing * .48 * stroke[0];
    var tail = Math.sin(phase - .86) * F.tailSwing * stroke[0];
    var fan = 1 - .26 * Math.sin(phase - .86) ** 2;
    ctx.fillStyle = palette[0];
    if (data.shape === 'ribbon') {
      // 산갈치는 긴 등지느러미를 따라 물결이 흘러가며 가느다란 몸이 따라 움직인다.
      var points = [];
      for (var i = 0; i <= 10; i++) {
        var u = i / 10, x = .40 - u * 1.34, y = Math.sin(phase - u * 8) * F.tailSwing * u;
        var w = width * Math.sin(Math.PI * Math.pow(u, .52)) * (1 - u * .64);
        points.push([x, y, w]);
      }
      ctx.beginPath();
      points.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1] - p[2]); else ctx.moveTo(p[0], p[1]); });
      points.slice().reverse().forEach(function (p) { ctx.lineTo(p[0], p[1] + p[2]); });
      ctx.fill();
      ctx.beginPath(); ctx.strokeStyle = palette[1]; ctx.lineWidth = .031;
      points.slice(1, -1).forEach(function (p, i) {
        var fin = p[1] - p[2] - (.034 + .019 * Math.sin(phase - i * .88));
        if (i) ctx.lineTo(p[0], fin); else ctx.moveTo(p[0], fin);
      });
      ctx.stroke();
      return;
    }
    if (data.shape === 'ray') {
      var down = Math.sin(phase) * F.finSwing * stroke[1];
      ctx.beginPath(); ctx.moveTo(-.17, 0);
      ctx.quadraticCurveTo(-.58, tail, -.88, tail - .012); ctx.lineTo(-.78, tail + .026);
      ctx.quadraticCurveTo(-.46, tail + .045, -.17, .05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(.39, 0);
      for (var wing = -1; wing <= 1; wing += 2) {
        var tip = wing * fins * (1 + down * 2.4);
        if (wing < 0) {
          ctx.bezierCurveTo(.30, tip * .24, .14 + down, tip * .89, -.17 + down, tip);
          ctx.quadraticCurveTo(-.22 - down, tip * .37, -.32, 0);
        } else {
          ctx.quadraticCurveTo(-.22 - down, tip * .37, -.17 + down, tip);
          ctx.bezierCurveTo(.14 + down, tip * .89, .30, tip * .24, .39, 0);
        }
      }
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(-.31, hip);
    ctx.quadraticCurveTo(-.48, tail * .56 - fork * .25, -.67, tail - fork * fan);
    ctx.quadraticCurveTo(-.61, tail - fork * .26, -.68 + notch, tail);
    ctx.quadraticCurveTo(-.61, tail + fork * .26, -.67, tail + fork * fan);
    ctx.quadraticCurveTo(-.48, tail * .56 + fork * .25, -.31, hip);
    ctx.fill();

    // 가슴지느러미는 꼬리보다 늦게 젓고, 물고기가 기우는 동안 한쪽이 짧아 보인다.
    var paddle = Math.sin(phase * .62 + .8) * F.finSwing * stroke[1];
    ctx.fillStyle = palette[1];
    for (var side = -1; side <= 1; side += 2) {
      var tip = side * fins * (1 + side * paddle * 2);
      ctx.beginPath();
      ctx.moveTo(.17, side * width * .45);
      ctx.quadraticCurveTo(.05 + paddle, tip * .78, -.19 + paddle, tip);
      ctx.quadraticCurveTo(-.14, side * width * .7, -.22, hip * .35);
      ctx.fill();
    }

    ctx.fillStyle = palette[0];
    ctx.beginPath();
    ctx.moveTo(.42 + form[4], 0);
    ctx.bezierCurveTo(.29, -width * .31, .24, -width * 1.25, -.03, -width);
    ctx.bezierCurveTo(-.21, -width * .75, -.30, hip - .05, -.42, hip);
    ctx.bezierCurveTo(-.29, hip + .07, -.20, width * .85, -.03, width);
    ctx.bezierCurveTo(.24, width, .34, width * .45, .42 + form[4], 0);
    ctx.fill();
    // 등 쪽으로 잠깐 비치는 물빛. 배와 꼬리는 어두운 깊이감을 유지한다.
    ctx.fillStyle = palette[2];
    ctx.beginPath();
    ctx.moveTo(.30, -width * .20);
    ctx.quadraticCurveTo(.11, -width * .98, -.25, hip * .42 - width * .34);
    ctx.quadraticCurveTo(-.03, -width * .12, .30, -width * .20);
    ctx.fill();
  }

  function swimmer(ctx, toScreen, data, s, lon, lat, angle, size, zoom, time, alpha, finScale) {
    if (alpha <= 0) return;
    var p = toScreen(lon, lat), length = size * s.size, c = F.surface;
    // 무리의 앞줄은 종류별 원화와 꼬리를, 깊은 곳에는 작은 실루엣을 쓴다.
    var guide = finScale != null, art = data.art && s.depth > (guide ? c.deep : c.near) && data.art;
    if (art) length *= guide ? c.guideScale : c.scale;
    if (p[0] < -length || p[0] > G.Viewport.width + length || p[1] < -length || p[1] > G.Viewport.height + length) return;
    var margin = F.shore + length / (2 * zoom) * (4096 / 360);
    var water = 1 - U.smooth(-margin * 3, -margin, G.Geo.sdf(lon, lat));
    if (water <= 0 || G.Geo.seaIce(lon, lat)) return;
    var phase = time * s.rate * data.stroke[2] * TAU + s.phase;
    if (art) {
      var t = (time/c.cycle + s.phase/TAU)%1, z = Math.sin(Math.PI*t);
      var lift = data.shape==='wing' ? Math.max(0,Math.sin((t-c.start)*Math.PI/(c.end-c.start))) : 0;
      var dir = Math.cos(angle)<0 ? -1 : 1;
      var bank = Math.atan2(Math.sin(angle)*dir,Math.abs(Math.cos(angle)));
      ctx.save();
      ctx.globalAlpha = Math.min(1,alpha*water*c.bright);
      ctx.translate(p[0],p[1]);
      if (lift>0 && G.WaterSplash) G.WaterSplash.ripple(ctx,0,0,length*c.ring,lift*.6,s.phase);
      ctx.translate(0,-length*c.leap*lift);
      ctx.rotate(bank+c.angle*Math.sin(phase)*z);
      ctx.scale(dir*length,length);
      ctx.translate(0,art.bottom-.5);
      G.AnimalStride.draw(ctx,data.d,art,time+s.phase/TAU,{motion:'swim',size:length});
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(angle + Math.sin(phase) * .085 * data.stroke[0]);
    ctx.scale(length, length * (.83 + .17 * Math.cos(phase - .4)));
    ctx.globalAlpha = alpha * water * U.lerp(F.depthAlpha, 1, s.depth);
    fish(ctx, data, F.colors[Math.floor(s.depth * F.colors.length)], phase, finScale == null ? 1 : finScale);
    ctx.restore();
  }

  function drawGuide(ctx, toScreen, data, route, progress, size, zoom, time, alpha) {
    var g = F.guide, lo = progress - g.behind, hi = progress + g.ahead;
    var flow = time * g.speed / g.spacing + data.offset;
    var extra = g.spacing * g.stagger * .5 + g.glide + g.pairGap;
    var first = Math.ceil((Math.max(0, lo) - extra) / g.spacing - flow);
    var last = Math.floor((Math.min(route.length, hi) + extra) / g.spacing - flow);
    var total = data.swimmers.length;
    for (var i = first; i <= last; i++) {
      var index = ((i % total) + total) % total, leader = data.swimmers[index];
      // 몇 마리는 혼자, 몇 마리는 짝을 지어 같은 물길의 서로 다른 쪽을 지나간다.
      var count = leader.phase / TAU < g.pairChance ? 2 : 1;
      var center = (i + flow + (leader.depth - .5) * g.stagger) * g.spacing;
      for (var member = 0; member < count; member++) {
        var s = data.swimmers[(index + member * 7) % total];
        var rate = g.glideRate * U.lerp(.8, 1.2, s.depth);
        var wave = time * rate + s.phase;
        var distance = center - member * g.pairGap + Math.sin(wave) * g.glide;
        if (distance <= Math.max(0, lo) || distance >= Math.min(route.length, hi)) continue;
        var drift = Math.cos(wave + s.phase) * g.sway;
        var side = leader.lane * g.drift + drift + member * g.pairSpread * (leader.lane < 0 ? -1 : 1);
        var p = pointAt(route, distance);
        var from = pointAt(route, distance - g.turnLook), to = pointAt(route, distance + g.turnLook);
        var angle = Math.atan2(from[1] - to[1], G.Geo.wrapLon(to[0] - from[0]));
        var heading = angle + Math.atan2(-Math.sin(wave + s.phase) * g.sway * rate, g.speed + Math.cos(wave) * g.glide * rate);
        var fade = U.smooth(lo, lo + g.fade, distance) * (1 - U.smooth(hi - g.fade, hi, distance));
        fade *= U.smooth(0, g.behind, distance) * (1 - U.smooth(route.length - g.behind, route.length, distance));
        swimmer(ctx, toScreen, data, s, p[0] - Math.sin(angle) * side, p[1] - Math.cos(angle) * side,
          heading, size * g.size, zoom, time, alpha * g.opacity * fade, g.fins);
      }
    }
  }

  function drawGathering(ctx, toScreen, data, channel, proximity, size, zoom, time, alpha) {
    var g = F.gather, count = U.lerp(F.count[0], F.count[1], Math.sqrt(proximity));
    var cycle = time / F.seconds + data.offset;
    var reach = U.clamp(zoom * F.reach[0], F.reach[1], F.reach[2]) / zoom;
    var cos = Math.cos(channel.angle), sin = Math.sin(channel.angle);
    var width = U.lerp(g.coastWidth, 1, U.smooth(F.coast.center, F.coast.deep, -G.Geo.sdf(channel.x, channel.y)));
    for (var i = 0; i < Math.ceil(count); i++) {
      var s = data.swimmers[i], passed = cycle - s.lag, age = passed - Math.floor(passed);
      var branch = g.branches[i % g.branches.length];
      var enter = branch[0] * TAU / 360, leave = branch[1] * TAU / 360;
      var center = g.center * U.lerp(.36, 1, s.depth);
      if (s.depth > F.surface.near) center += F.surface.spacing;
      var mx = Math.sin(s.phase) * center, my = Math.cos(s.phase) * center;
      var vx = (Math.cos(leave) - Math.cos(enter)) * g.ease;
      var vy = (Math.sin(leave) - Math.sin(enter)) * g.ease;
      var incoming = age < g.arrival;
      var f = incoming ? age / g.arrival : (age - g.arrival) / (1 - g.arrival);
      if (!incoming) f += g.release * f * (1 - f);
      var q = 1 - f;
      var inX = Math.cos(enter) * s.size, inY = Math.sin(enter) * s.size;
      var outX = Math.cos(leave) * s.size, outY = Math.sin(leave) * s.size;
      // 무리 한가운데에서도 들어올 때와 나갈 때 머리 방향이 끊기지 않는다.
      var ax = incoming ? inX : mx, ay = incoming ? inY : my;
      var bx = incoming ? mx - vx : mx + vx, by = incoming ? my - vy : my + vy;
      var cx = incoming ? mx : outX, cy = incoming ? my : outY;
      var x = q * q * ax + 2 * f * q * bx + f * f * cx;
      var y = (q * q * ay + 2 * f * q * by + f * f * cy) * width;
      var angle = channel.angle + Math.atan2((q * (by - ay) + f * (cy - by)) * width, q * (bx - ax) + f * (cx - bx));
      var fade = U.smooth(0, F.edgeFade, age) * (1 - U.smooth(1 - F.edgeFade, 1, age));
      swimmer(ctx, toScreen, data, s, channel.x + reach * (x * cos - y * sin), channel.y - reach * (x * sin + y * cos),
        angle, size, zoom, time, alpha * fade * Math.min(1, count - i));
    }
  }

  function draw(ctx, toScreen, d, at, boat, time, opacity) {
    var data = school(d), channel = waterway(data, at);
    var distance = G.Geo.dist(boat.lon, boat.lat, channel.x, channel.y);
    if (distance > F.guide.range + F.guide.ahead) return;
    var p = toScreen(boat.lon, boat.lat);
    var zoom = Math.abs(toScreen(boat.lon + .1, boat.lat)[0] - p[0]) * 10;
    if (!zoom) return;
    var route = routeFrom(data, at, boat), progress = boatProgress(route, boat);
    distance = Math.max(route.length - progress, distance);
    var proximity = 1 - U.smooth(F.near, F.far, distance);
    var size = U.clamp(zoom * F.size[0], F.size[1], F.size[2]);
    var alpha = ctx.globalAlpha * (opacity == null ? 1 : opacity);
    data.art = G.WildlifeMap && G.AnimalTracking.profile(d) && G.WildlifeMap.swimmer(d);
    drawGuide(ctx, toScreen, data, route, progress, size, zoom, time, alpha * F.alpha[1]);
    if (proximity > 0) drawGathering(ctx, toScreen, data, channel, proximity, size, zoom, time,
      alpha * U.lerp(F.alpha[0], F.alpha[1], proximity) * proximity);
  }

  G.FishSchool = { is: isFish, draw: draw, trail: trail };
})(window.G = window.G || {});
