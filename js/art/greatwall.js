/* 육상 탐험 지도에서 발견한 명대 장성을 지형의 굽이와 높이에 맞춰 그린다. */
(function (G) {
  'use strict';
  var wall = G.GreatWall = {}, spans, gates, material, visible = [], towers = [];
  var atlas = 'terrain/greatwall';
  // 투명 여백을 뺀 원화 영역. 망루의 문턱은 성벽 윗길과 맞물린다.
  var cells = [[7,4,241,250], [274,4,219,250], [3,406,250,104], [259,376,250,134]];

  function sprite(ctx, im, cell, x, y, w, foot) {
    var r = cells[cell], h = w*r[3]/r[2];
    ctx.drawImage(im,r[0],r[1],r[2],r[3],x-w/2,y-h*foot,w,h);
  }

  // 숲을 얹기 전에, 장성 주변만 남긴 실측 산지 음영을 세계 좌표에 붙인다.
  wall.drawRelief = function (ctx, cam, toScreen, viewport) {
    if (!G.Disc.foundByMe('greatwall')) return;
    var b = G.GREAT_WALL_RELIEF, z = cam.zoom, halfW = viewport.width/(2*z), halfH = viewport.height/(2*z);
    if (cam.lon+halfW < b.west || cam.lon-halfW > b.east || cam.lat+halfH < b.south || cam.lat-halfH > b.north) return;
    var key = 'terrain/greatwall-relief', im = G.Img.get(key);
    if (!im) { G.Img.want(key); return; }
    var p = toScreen(b.west,b.north);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha *= G.FX.greatWall.reliefOpacity;
    ctx.drawImage(im,p[0],p[1]+G.Terrain.lift(b.west,b.north)*z,(b.east-b.west)*z,(b.north-b.south)*z);
    ctx.restore();
  };

  function distance(a, b) {
    var east = (b[0] - a[0]) * Math.cos((a[1] + b[1]) * Math.PI / 360);
    return Math.hypot(east, b[1] - a[1]);
  }

  function blend(a, b, t) { return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]; }

  // 성벽 폭 안에 들어가는 작은 지그재그는 지도에서 한 굽이로 읽히게 한다.
  function simplify(points, first, last, tolerance, out) {
    var a = points[first], b = points[last], dx = b[0]-a[0], dy = b[1]-a[1], len2 = dx*dx+dy*dy;
    var split = 0, furthest = tolerance*tolerance;
    for (var i = first+1; i < last; i++) {
      var x = points[i][0]-a[0], y = points[i][1]-a[1];
      var t = len2 ? Math.max(0,Math.min(1,(x*dx+y*dy)/len2)) : 0;
      var d = (x-dx*t)*(x-dx*t)+(y-dy*t)*(y-dy*t);
      if (d > furthest) { furthest = d; split = i; }
    }
    if (split) {
      simplify(points,first,split,tolerance,out);
      simplify(points,split,last,tolerance,out);
    } else out.push(b);
  }

  // 축척보다 작은 접합 틈만 잇고, 산등성이의 급한 굽이에서는 네모난 돌출부가 생기지 않게 한다.
  function mapRoutes(source, f) {
    var paths = [];
    source.forEach(function (line) {
      var previous = paths[paths.length-1];
      if (previous && distance(previous[previous.length-1],line[0]) < f.joinGap) {
        previous.push.apply(previous,line.slice(1));
      } else paths.push(line.slice());
    });
    return paths.map(function (sourceLine) {
      var line = [sourceLine[0]];
      simplify(sourceLine,0,sourceLine.length-1,f.bendTolerance,line);
      var rounded = [line[0]];
      for (var i = 1; i < line.length-1; i++) {
        var a = line[i-1], b = line[i], c = line[i+1], ab = distance(a,b), bc = distance(b,c);
        if (!ab || !bc) continue;
        var cut = Math.min(f.corner,ab*.32,bc*.32), left = blend(b,a,cut/ab), right = blend(b,c,cut/bc);
        rounded.push(left,blend(blend(left,b,.5),blend(b,right,.5),.5),right);
      }
      rounded.push(line[line.length-1]);
      return rounded;
    });
  }

  // 자료가 관문·성 단위로 끊겨도 거리 눈금은 이어진다. 떨어진 두 성벽 사이에는 선을 긋지 않는다.
  function divide(routes, f) {
    var total = 0, period = f.ruined + f.intact;
    routes.forEach(function (route) {
      for (var i = 1; i < route.length; i++) total += distance(route[i - 1], route[i]);
    });
    var cycles = Math.max(1, Math.round(total / (period * f.unit)));
    var unit = total / (cycles * period), walked = 0, index = 0, result = [];
    routes.forEach(function (route, routeId) {
      var span = null;
      for (var i = 1; i < route.length; i++) {
        var a = route[i - 1], b = route[i], start = walked, length = distance(a, b), end = start + length;
        while (walked < end) {
          if (!span) {
            span = { route: routeId, ruined: index % period < f.ruined, index: index, points: [], west: Infinity,
              east: -Infinity, south: Infinity, north: -Infinity };
            result.push(span);
            append(span, a, b, (walked - start) / length, walked / unit);
          }
          var boundary = (index + 1) * unit;
          walked = Math.min(boundary, end);
          append(span, a, b, (walked - start) / length, walked / unit);
          if (walked === boundary) { index++; span = null; }
        }
      }
    });
    return result;
  }

  function append(span, a, b, fraction, station) {
    var lon = a[0] + (b[0] - a[0]) * fraction, lat = a[1] + (b[1] - a[1]) * fraction;
    span.points.push([lon, lat, station]);
    span.west = Math.min(span.west, lon); span.east = Math.max(span.east, lon);
    span.south = Math.min(span.south, lat); span.north = Math.max(span.north, lat);
  }

  function stroke(ctx, points, height, width, color) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1] - height);
    for (var i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1] - height);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }

  // 고정된 거리 눈금의 점과 그곳을 지나는 두 점을 찾는다.
  function station(span, fraction) {
    var pts = span.points, pos = span.index+fraction;
    if (pos < pts[0][2] || pos >= pts[pts.length-1][2]) return null;
    for (var i = 1; i < pts.length; i++) {
      if (pos < pts[i][2]) return {edge:i, t:(pos-pts[i-1][2])/(pts[i][2]-pts[i-1][2])};
    }
    return null;
  }

  function placeGates(f) {
    var site = G.DISC.greatwall, list = [{point:[site.lon,site.lat],cell:1}];
    spans.forEach(function (span) {
      if (span.ruined || span.index % f.towerEvery !== 3) return;
      var at = station(span,.5);
      if (!at) return;
      var p = blend(span.points[at.edge-1],span.points[at.edge],at.t);
      if (!list.some(function (other) { return distance(p,other.point) < f.towerGap; }))
        list.push({point:p,cell:Math.floor(span.index/f.towerEvery)%3 === 1 ? 1 : 0});
    });
    return list;
  }

  // 서로 이어진 온전한 구간은 한 획으로 그린다. 서로 다른 갈래나 무너진 곳에서만 붓을 뗀다.
  function pathsInView(cam, toScreen, halfW, halfH, f) {
    var runs = [], run = null;
    spans.forEach(function (span) {
      if (span.east < cam.lon-halfW || span.west > cam.lon+halfW ||
          span.north < cam.lat-halfH || span.south > cam.lat+halfH) { run = null; return; }
      var screen = span.points.map(function (p) { return toScreen(p[0],p[1]); });
      var h = (span.ruined ? f.ruinHeight : f.height)*cam.zoom;
      visible.push({span:span,screen:screen,height:h,width:f.width*cam.zoom});
      if (!run || run.route !== span.route || run.ruined !== span.ruined) {
        run = {route:span.route,ruined:span.ruined,screen:screen.slice(),height:h};
        runs.push(run);
      } else {
        for (var i = 1; i < screen.length; i++) run.screen.push(screen[i]);
      }
    });
    return runs;
  }

  // 석재 사진을 지도 축척에서 한 번 걸러서 이어 쓴다. 굽이를 지날 때도 벽돌 무늬가 겹치지 않는다.
  function stone(ctx, im, origin, z, f) {
    if (!material || material.im !== im) {
      var tile = document.createElement('canvas'); tile.width = 80; tile.height = 24;
      var tx = tile.getContext('2d');
      tx.drawImage(im,256,512,256,64,0,0,80,15);
      tx.drawImage(im,0,512,256,64,0,15,80,9);
      tx.fillStyle = 'rgba(115,107,92,.45)'; tx.fillRect(0,0,80,24);
      material = {im:im, pattern:ctx.createPattern(tile,'repeat')};
    }
    var repeat = z*f.masonryRepeat;
    material.pattern.setTransform(new DOMMatrix([repeat/80,0,0,z*f.height/24,origin[0],origin[1]]));
    return material.pattern;
  }

  function paintRun(ctx, run, w, stoneColor) {
    var p = run.screen, h = run.height;
    if (run.ruined) {
      stroke(ctx,p,0,w*.60,'#796e56');
      stroke(ctx,p,h,w*.32,'#a29980');
      return;
    }
    stroke(ctx,p,-w*.14,w*1.14,'rgba(44,37,28,.23)');
    stroke(ctx,p,0,w,'#514e40');
    stroke(ctx,p,h*.32,w,stoneColor);
    stroke(ctx,p,h*.67,w,stoneColor);
    stroke(ctx,p,h,w,'#70695b');
    stroke(ctx,p,h,w*.70,'#aca494');
  }

  function reliefAt(span, point, f) {
    if (span.relief != null) return span.relief;
    var lon = point[0], lat = point[1], step = f.ridgeSample, h = G.Terrain.coarseHeight;
    var heights = [h(lon,lat),h(lon-step,lat),h(lon+step,lat),h(lon,lat-step),h(lon,lat+step)];
    var range = Math.max.apply(null,heights)-Math.min.apply(null,heights);
    span.relief = G.Geo.terrain(lon,lat) === 'desert' || !G.Geo.isLand(lon,lat) ? 0 :
      Math.max(0,Math.min(1,(range-f.ridgeRelief[0])/(f.ridgeRelief[1]-f.ridgeRelief[0])));
    return span.relief;
  }

  function detail(ctx, view, im, z, f, ground) {
    var span = view.span, ridge = !span.ruined && span.index % 5 === 2;
    if (ground ? !ridge : !span.ruined && span.index % 3 !== 1) return;
    var at = station(span,.5);
    if (!at) return;
    var i = at.edge, a = view.screen[i-1], b = view.screen[i], p = blend(a,b,at.t);
    var point = blend(span.points[i-1],span.points[i],at.t);
    if (ground) {
      if (!G.Terrain.ready) return;
      var relief = reliefAt(span,point,f);
      if (relief < .4) return;
      ctx.save(); ctx.translate(p[0],p[1]); ctx.globalAlpha *= .45*relief;
      if (span.index % 2) ctx.scale(-1,1);
      sprite(ctx,im,2,0,0,z*f.ridgeWidth*relief,.25); ctx.restore();
    } else if (span.ruined) {
      ctx.save(); ctx.translate(p[0],p[1]);
      if ((b[0]-a[0])*(b[1]-a[1]) > 0) ctx.scale(-1,1);
      sprite(ctx,im,3,0,0,view.width*2.2,.88); ctx.restore();
    } else if (G.Terrain.ready && reliefAt(span,point,f) > .4) {
      var dx = b[0]-a[0], dy = b[1]-a[1], len = Math.hypot(dx,dy);
      if (!len) return;
      dx /= len; dy /= len;
      ctx.strokeStyle = 'rgba(83,77,66,.45)'; ctx.lineWidth = Math.max(.5,view.width*.052); ctx.beginPath();
      for (var step = -2; step <= 2; step++) {
        var offset = view.width*.17*step, x = p[0]+dx*offset, y = p[1]-view.height+dy*offset;
        ctx.moveTo(x-dy*view.width*.30,y+dx*view.width*.30); ctx.lineTo(x+dy*view.width*.30,y-dx*view.width*.30);
      }
      ctx.stroke();
    }
  }

  // 성가퀴는 성벽 가장자리의 가는 점선으로만 얹어, 돌 블록이 통로를 가리지 않게 한다.
  function parapets(ctx, run, width) {
    var points = run.screen;
    ctx.setLineDash([width*.40,width*.42]);
    for (var side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      for (var i = 0; i < points.length; i++) {
        var a = points[Math.max(0,i-1)], b = points[Math.min(i+1,points.length-1)];
        var dx = b[0]-a[0], dy = b[1]-a[1], len = Math.hypot(dx,dy) || 1;
        var x = points[i][0]-side*dy/len*width*.43, y = points[i][1]-run.height+side*dx/len*width*.43;
        if (i) ctx.lineTo(x,y); else ctx.moveTo(x,y);
      }
      ctx.lineWidth = width*.12; ctx.strokeStyle = '#b0a692'; ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  wall.draw = function (ctx, cam, toScreen, viewport) {
    visible.length = 0; towers.length = 0;
    if (!G.Disc.foundByMe('greatwall')) return;
    var f = G.FX.greatWall, z = cam.zoom, width = f.width*z;
    if (!spans) { spans = divide(mapRoutes(G.GREAT_WALL_ROUTES,f),f); gates = placeGates(f); }
    var pad = f.ridgeWidth+G.FX.terrainWorld.reliefMax;
    var halfW = viewport.width/(2*z)+pad, halfH = viewport.height/(2*z)+pad;
    var runs = pathsInView(cam,toScreen,halfW,halfH,f);
    if (!runs.length) return;
    var im = G.Img.get(atlas), close = im && z >= f.detailZoom;
    if (!im) G.Img.want(atlas);
    ctx.save(); ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    if (close) visible.forEach(function (v) { detail(ctx,v,im,z,f,true); });
    var finish = close ? stone(ctx,im,toScreen(0,0),z,f) : '#938978';
    runs.forEach(function (run) { paintRun(ctx,run,width,finish); });
    if (close) {
      runs.forEach(function (run) { if (!run.ruined) parapets(ctx,run,width); });
      visible.forEach(function (v) { detail(ctx,v,im,z,f,false); });
    }
    var size = f.towerWidth*z;
    gates.forEach(function (gate) {
      var point = gate.point;
      if (Math.abs(point[0]-cam.lon) > halfW || Math.abs(point[1]-cam.lat) > halfH) return;
      var p = toScreen(point[0],point[1]), cell = cells[gate.cell], h = size*cell[3]/cell[2];
      towers.push({x:p[0],y:p[1],point:point,cell:gate.cell,half:size/2,top:p[1]-h*.87,bottom:p[1]+h*.13});
    });
    towers.sort(function (a,b) { return a.y-b.y; }).forEach(function (gate) {
      if (im) sprite(ctx,im,gate.cell,gate.x,gate.y,size,.87);
    });
    ctx.restore();
  };

  // 화면에 그린 성벽 중 누른 지점의 실제 땅 좌표를 돌려준다.
  wall.hit = function (x, y, margin) {
    if (!visible.length || !G.Disc.foundByMe('greatwall')) return null;
    var best = Infinity, point = null;
    visible.forEach(function (view) {
      var p = view.screen, world = view.span.points, limit = view.width/2 + view.height/2 + margin;
      for (var i = 1; i < p.length; i++) {
        var a = p[i-1], b = p[i], dx = b[0]-a[0], dy = b[1]-a[1], len2 = dx*dx + dy*dy;
        var px = x-a[0], py = y-a[1]+view.height/2;
        var t = len2 ? Math.max(0, Math.min(1,(px*dx+py*dy)/len2)) : 0;
        var dist = (px-t*dx)*(px-t*dx) + (py-t*dy)*(py-t*dy);
        if (dist < best && dist <= limit*limit) {
          best = dist;
          point = [world[i-1][0]+t*(world[i][0]-world[i-1][0]), world[i-1][1]+t*(world[i][1]-world[i-1][1])];
        }
      }
    });
    if (point) return point;
    for (var j = towers.length-1; j >= 0; j--) {
      var gate = towers[j];
      if (Math.abs(x-gate.x) <= gate.half && y >= gate.top && y <= gate.bottom) return gate.point;
    }
    return null;
  };
})(window.G = window.G || {});
