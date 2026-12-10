/* 배는 물을 따라 움직이고, 탐험대는 같은 물결의 위쪽 마른 모래를 밟는다. */
(function (G) {
  'use strict';
  var A = G.Art, K = G.FX.title.sand.travel, TIDE = G.FX.title.sand.surf;
  var TAU = Math.PI * 2;
  var nextGroup = 0;
  var schedule = K.attendance.map(function (count) {
    var group = K.order.concat(K.order).slice(nextGroup, nextGroup + count);
    nextGroup = (nextGroup + count) % K.order.length;
    return group;
  });

  function ease(t) {
    t = Math.max(0, Math.min(t, 1));
    return t * t * (3 - 2 * t);
  }
  function mix(a, b, t) { return a + (b - a) * t; }
  function shoreAt(points, width, x) {
    var i = Math.max(0, Math.min(points.length - 1, x / width * points.length - .5));
    var left = Math.floor(i);
    return mix(points[left], points[Math.min(left + 1, points.length - 1)], i - left);
  }
  function seaPath(points, width, height) {
    var path = new Path2D();
    path.moveTo(0, points[0]);
    points.forEach(function (y, i) { path.lineTo((i + .5) * width / points.length, y); });
    path.lineTo(width, points[points.length - 1]);
    path.lineTo(width, height + TIDE.sprayReach);
    path.lineTo(0, height + TIDE.sprayReach);
    path.closePath();
    return path;
  }

  function fleet(ctx, phase, points, width, height, looks) {
    var turning = ease((phase - TIDE.rise) / K.turnSeconds);
    var inward = ease((phase - K.entrySeconds) / (TIDE.rise - K.entrySeconds));
    var outward = ease((phase - TIDE.rise - K.turnSeconds * .65) / (TIDE.retreat - K.turnSeconds));
    var len = K.shipLength;
    var reach = inward * (1 - outward);
    if (!reach) return 0;
    var ships = K.ships.map(function (ship, i) {
      var heading = ship.angle - turning * Math.PI;
      var x = mix(ship.fromX, ship.x, reach) + Math.sin(turning * Math.PI) * len * .18;
      // 돛대 끝도 화면 밖인 자리부터 들어온다. 화면 경계에서 잘려 보이는 부분은 캔버스가 맡는다.
      var y = mix(height + len * K.offscreenDepth, ship.y, reach);
      var lead = Math.cos(heading) * len * .46;
      var coast = Math.max(shoreAt(points, width, x), shoreAt(points, width, x + lead));
      y = Math.max(y, coast + K.waterClearance) + Math.sin(phase * 2.8 + i * 1.4) * 2.4;
      return { x: x, y: y, heading: heading, look: looks[i] };
    });
    ctx.save();
    ctx.clip(seaPath(points, width, height));
    ships.forEach(function (ship) { G.TitleVoyage.drawWake(ctx, ship.x, ship.y, ship.heading, len * .70, phase); });
    ctx.restore();
    var renderer = G.Ship3D;
    if (renderer) renderer.beginFrame();
    try {
      ships.forEach(function (ship) {
        var args = [ctx, ship.x, ship.y, ship.heading, len, ship.look, phase];
        if (!renderer || !renderer.draw.apply(renderer, args)) A.shipTop.apply(A, args);
      });
    } finally {
      if (renderer) renderer.endFrame();
    }
    return ships.length;
  }

  function alongCurve(path, t) {
    var u = 1 - t;
    function axis(i) {
      var a = path[0][i], b = path[1][i], c = path[2][i], d = path[3][i];
      return {
        value: u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d,
        direction: u * u * (b - a) + 2 * u * t * (c - b) + t * t * (d - c)
      };
    }
    var x = axis(0), y = axis(1);
    return { x: x.value, y: y.value, facing: Math.atan2(-y.direction, x.direction) };
  }

  function routeAt(crew, time) {
    var turning = crew.turn || 0, returning = time - crew.travelIn - turning;
    if (time < 0 || returning >= crew.travelOut) return null;
    if (time < crew.travelIn) return alongCurve(crew.approach, time / crew.travelIn);
    if (returning < 0) {
      var end = alongCurve(crew.approach, 1);
      end.facing -= Math.PI * ease((time - crew.travelIn) / turning);
      end.still = true;
      return end;
    }
    var fraction = returning / crew.travelOut;
    if (crew.exit) return alongCurve(crew.exit, fraction);
    var back = alongCurve(crew.approach, 1 - fraction);
    back.facing -= Math.PI;
    return back;
  }

  function groundAt(points, width, x, half) {
    return Math.min(shoreAt(points, width, x - half), shoreAt(points, width, x), shoreAt(points, width, x + half));
  }

  function walkers(ctx, phase, points, width, height, menuTop, crew, figures) {
    var count = 0;
    figures.forEach(function (figure, i) {
      var t = phase - crew.start - figure.member.lag;
      var route = routeAt(crew, t);
      if (!figure.img || !route) return;
      var x = route.x + figure.member.x;
      var ground = groundAt(points, width, x, crew.height * .55) - K.groundClearance;
      var y = route.y + figure.member.y;
      if (crew.menuClearance) y = Math.min(y, menuTop - crew.menuClearance);
      var alpha = crew.groundFade ? ease((ground - y) / crew.groundFade) : 1;
      if (!alpha) return;
      y = Math.min(y, ground);
      var sheet = figure.sheet;
      var row = (Math.round((Math.PI / 2 - route.facing) / (TAU / sheet.rows)) + sheet.rows) % sheet.rows;
      var dir = sheet.directionRows[row], stride = t * crew.strideHz + i * K.strideOffset;
      var frameCount = sheet.framesPerDirection || sheet.columns;
      var step = route.still ? 0 : Math.floor(stride * frameCount) % frameCount;
      var cell = sheet.cells[dir[0] * frameCount + step];
      var scale = crew.height / ((sheet.rowHeights || [])[dir[0]] || sheet.bodyHeight);
      var leftExtent = (dir[1] ? cell[2] - cell[4] : cell[4]) * scale;
      if (x - leftExtent >= width || x - leftExtent + cell[2] * scale <= 0 || y - cell[5] * scale >= height) return;
      if (y + (cell[3] - cell[5]) * scale <= 0) return;
      var item = { x: x, y: y, im: figure.img, cell: cell, flip: dir[1], kind: sheet.kind || 'foot',
        onFoot: !sheet.kind, moving: !route.still,
        phase: stride, heading: route.facing, scale: scale };
      var settings = { size: crew.height / sheet.targetHeight };
      ctx.save();
      ctx.globalAlpha *= alpha;
      G.Party.drawCellShadow(ctx, settings, item);
      G.Party.drawCell(ctx, settings, item);
      ctx.restore();
      count++;
    });
    return count;
  }

  G.TitleTravel = {
    mount: function (beach, width, height) {
      var cv = A.canvas(TIDE.width, Math.round(TIDE.width * height / width));
      var ctx = cv.getContext('2d');
      ctx.scale(cv.width / width, cv.height / height);
      cv.className = 'title-travel';
      cv.setAttribute('aria-hidden', 'true');
      cv.hidden = true;
      beach.appendChild(cv);
      var looks = K.ships.map(function (ship) {
        return A.shipLook('galleon', Object.assign({}, G.FX.pirateShips[ship.livery], {
          noWake: true, sid: 'title-galleon-' + ship.livery, pirateLivery: ship.livery
        }));
      });
      var figures = {};
      function prepare(id) {
        if (figures[id]) return;
        var crew = K.groups[id];
        figures[id] = crew.members.slice().sort(function (a, b) { return a.y - b.y; }).map(function (member) {
          var sheet = G.EXPEDITION_MOUNT_ART.sheets[member.sprite] || G.EXPEDITION_CREW.sheets[member.sprite] ||
            G.EXPEDITION_PAINTED.sheets[member.sprite];
          var figure = { member: member, sheet: sheet };
          G.Img.load(sheet.key).then(function (img) { figure.img = img; });
          return figure;
        });
      }
      return {
        hide: function () { cv.hidden = true; },
        draw: function (phase, points, wave, menuTop) {
          var arrivals = schedule[wave % schedule.length], hasShips = wave % K.shipInterval === 0;
          arrivals.forEach(prepare);
          ctx.clearRect(0, 0, width, height);
          var ships = hasShips ? fleet(ctx, phase, points, width, height, looks) : 0;
          var visible = arrivals.filter(function (id) {
            return walkers(ctx, phase, points, width, height, menuTop, K.groups[id], figures[id]);
          });
          cv.dataset.arrivals = (hasShips ? ['pirates'].concat(arrivals) : arrivals).join(' ');
          cv.dataset.ships = ships;
          cv.dataset.visible = visible.join(' ');
          cv.hidden = !ships && !visible.length;
        }
      };
    }
  };
})(window.G = window.G || {});
