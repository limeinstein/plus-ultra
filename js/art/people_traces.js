/* 발견 전 민족 단서. 지도 수목의 실제 윤곽 뒤로 달리고, 열린 곳에서 모여 춤춘다. */
(function (G) {
  'use strict';
  var P = G.PeopleTraces = {}, U = G.U, F = G.FX.peopleTraces, TAU = Math.PI * 2;
  var sites, plans = new WeakMap(), figureCanvas;

  function dry(lon, lat) {
    return G.Geo.sdf(lon, lat) > F.bank && !(G.Terrain && G.Terrain.ready && G.Terrain.isLake(lon, lat));
  }
  function nearest(lon, lat, s) {
    if (!sites) sites = G.DISCOVERIES.filter(function (d) {
      return d.cat === 'people' && d.how === 'land' && Number.isFinite(d.lon) && Number.isFinite(d.lat);
    });
    var D = G.Disc, best;
    sites.forEach(function (d) {
      var reach = U.clamp((d.r || 0) + F.lead, F.reach[0], F.reach[1]);
      var distance = G.Geo.dist(lon, lat, d.lon, d.lat);
      if (distance >= reach || (best && distance >= best.distance) || D.foundByMe(d.id) ||
          (d.tale && !s.story) || (d.song && !s.song) || !D.opened(d) || !D.built(d) || !D.needMet(d)) return;
      var hint = D.hasHint(d.id);
      if (!hint && (d.bookOnly || d.needHint || !D.available(d))) return;
      best = { d:d, reach:reach, distance:distance };
    });
    return best;
  }
  function sitePlan(d, project, zoom, checkCanopy) {
    var cached = plans.get(d);
    if (plans.has(d) && (!checkCanopy || !cached || cached.checkedCanopy)) return cached;
    var rng = U.makeRng(U.strHash('people:' + d.id)), angle = rng() * TAU;
    var lon = d.lon, lat = d.lat, best = -Infinity, found = null;
    for (var i = 0; i <= 24; i++) {
      var a = angle + i * 2.4, reach = Math.sqrt(i / 24) * F.nearbyForest;
      var x = G.Geo.wrapLon(lon + reach * Math.cos(a)), y = lat + reach * Math.sin(a);
      if (!dry(x,y)) continue;
      var terrain = G.Geo.terrain(x,y), score = (/^(forest|jungle)$/.test(terrain) ? 1 : 0) - reach;
      [0,Math.PI / 2,Math.PI,Math.PI * 1.5].forEach(function (dir) {
        var mx = G.Geo.wrapLon(x + Math.cos(dir) * F.clearingRadius), my = y + Math.sin(dir) * F.clearingRadius * .56;
        if (dry(mx,my)) score += .14;
        if (checkCanopy) {
          var p = project(mx,my), radius = zoom * F.canopyRadius;
          if (G.TerrainArt.wildlifeCover(p[0],p[1]-radius*.42,radius,F.treeMaskMin*.62)) score -= .45;
        }
      });
      if (score > best) { best = score; found = { lon:x, lat:y, terrain:terrain }; }
    }
    if (!found) { plans.set(d,null); return null; }
    found.checkedCanopy = checkCanopy;
    var local = G.CITY_DATA[d.homeCity], style = local && G.Img.folkStyle(local), folk = d.folk || {};
    var known = (d.desc || '') + ' ' + (folk.dance || '');
    found.coat = /가죽 망토|두꺼운 겉옷|모피|가죽옷/.test(known) || /^(snow|tundra|ice)$/.test(found.terrain);
    found.drape = /어깨에 천|망토|두르는 천|치마/.test(known) || /^(sw|se|tr|az|an)$/.test(style || '');
    found.circle = /둘레|둥글|손을 잡|원을 그리/.test(folk.dance || '');
    found.stomp = /발을 구|발 구|발구|뛰|도약/.test(folk.dance || '');
    found.group = Array.from({length:F.runners + F.dancers},function () {
      return { scale:.84 + rng() * .29, phase:rng(), cloth:rng(), lane:(rng() - .5) * .11 };
    });
    // 물가에서 그림자가 끊겨 건너뛰지 않도록 이어진 마른 땅을 달리는 방향과 길이를 정한다.
    found.run = { length:0, x:0, y:0 };
    for (var j = 0; j < 8 && found.run.length < F.runLength; j++) {
      var direction = angle + j * TAU / 8, dx = Math.cos(direction), dy = Math.sin(direction), length = 0;
      for (var n = 1; n <= 10; n++) {
        var step = F.runLength * n / 10;
        if (!dry(G.Geo.wrapLon(found.lon - step * dx),found.lat - step * dy)) break;
        length = step;
      }
      if (length > found.run.length) found.run = { length:length, x:dx, y:dy };
    }
    plans.set(d,found);
    return found;
  }

  function shape(ctx, points) {
    ctx.beginPath(); points.forEach(function (p) { ctx.lineTo(p[0],p[1]); }); ctx.closePath(); ctx.fill();
  }
  function limb(ctx, from, joint, tip, upper, lower) {
    ctx.lineCap = 'round';
    ctx.lineWidth = upper; ctx.beginPath(); ctx.moveTo(from[0],from[1]); ctx.lineTo(joint[0],joint[1]); ctx.stroke();
    ctx.lineWidth = lower; ctx.beginPath(); ctx.moveTo(joint[0],joint[1]); ctx.lineTo(tip[0],tip[1]); ctx.stroke();
  }
  // 발 디딤 → 밀어내기 → 무릎이 접힌 공중 동작 → 앞으로 내딛기.
  var stride = [[.17,-.255,.22,-.032],[.065,-.27,-.08,-.025],[-.17,-.275,-.36,-.115],[-.18,-.29,-.12,-.29],[.12,-.32,.20,-.23]];
  function legAt(phase) {
    var f = phase * stride.length, i = Math.floor(f), a = stride[i], b = stride[(i + 1) % stride.length];
    var k = f - i;
    return a.map(function (v,j) { return v + (b[j] - v) * k; });
  }
  function movingLimbs(ctx, phase, far) {
    var p = (phase + (far ? .5 : 0)) % 1, swing = Math.cos(p * TAU), leg = legAt(p);
    limb(ctx,[0,-.5],[leg[0],leg[1]],[leg[2],leg[3]],.084,.054);
    limb(ctx,[leg[2],leg[3]],[leg[2] + .027,leg[3] + .005],[leg[2] + .055,leg[3] + .007],.047,.039);
    limb(ctx,[.074,-.744],[.017 - swing * .17,-.60],[.14 - swing * .19,-.642 + swing * .064],.062,.047);
  }
  function dancingLimbs(ctx, phase, far, plan) {
    var side = far ? -1 : 1, beat = phase * TAU + (far ? Math.PI : 0), sway = Math.sin(beat);
    var step = plan.stomp ? .152 : .085, lift = Math.max(0,sway) * step;
    var foot = side * (.098 + step * (.5 + .5 * Math.cos(beat)));
    limb(ctx,[side * .039,-.5],[foot * .82,-.251 - lift * .3],[foot,-.03 - lift],.083,.057);
    var up = plan.circle || plan.stomp ? -.22 : -.11;
    limb(ctx,[side * .075,-.742],[side * (.155 + sway * .03),-.651 + up * .36 * sway],
      [side * (.22 + sway * .065),-.65 + up * (.58 + sway * .42)],.058,.042);
  }
  function figure(ctx, x, y, size, face, phase, plan, person, run) {
    ctx.save(); ctx.translate(x,y); ctx.scale(face * size,size);
    var bob = run ? .023 * Math.cos(phase * TAU * 2) : .017 * Math.sin(phase * TAU * 2);
    ctx.translate(0,bob);
    var pose = run ? movingLimbs : dancingLimbs, profile = run ? .077 : .012;
    ctx.fillStyle = ctx.strokeStyle = F.farInk;
    pose(ctx,phase,true,plan);
    ctx.fillStyle = ctx.strokeStyle = F.ink;
    var footHem = plan.coat ? -.35 : plan.drape && person.cloth > .28 ? -.41 : -.481;
    var trim = run ? -.027 + .036 * Math.sin(phase * TAU) : .013 * Math.sin(phase * TAU);
    shape(ctx,[[profile-.105,-.761],[profile-.043,-.806],[profile+.046,-.795],[profile+.105,-.749],
      [.089,footHem-.024],[trim-.103,footHem],[trim-.12,footHem-.039],[-.064,-.587]]);
    if (plan.drape && person.cloth > .55) {
      shape(ctx,[[profile-.098,-.75],[profile+.019,-.736],[trim-.093,footHem-.03],[trim-.168,footHem+.005]]);
    }
    limb(ctx,[profile,-.794],[profile+.008,-.826],[profile+.015,-.853],.079,.064);
    ctx.beginPath(); ctx.ellipse(profile+.018,-.917,plan.coat ? .087 : .073,plan.coat ? .102 : .087,-.13,0,TAU); ctx.fill();
    if (run && !plan.coat) shape(ctx,[[profile+.068,-.937],[profile+.102,-.911],[profile+.067,-.889]]);
    pose(ctx,phase,false,plan);
    ctx.restore();
  }

  function put(ctx, person, x, y, size, face, phase, alpha, plan, run) {
    if (x < -size || x > G.Viewport.width + size || y < -size || y > G.Viewport.height + size || alpha < .025) return;
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.fillStyle = F.ground; ctx.globalAlpha *= .22;
    ctx.beginPath(); ctx.ellipse(x,y,size * .22,size * .055,0,0,TAU); ctx.fill();
    ctx.globalAlpha /= .22;
    if (G.TerrainArt && size >= F.treeMaskMin) {
      var edge = Math.ceil(size * 2), cv = figureCanvas || (figureCanvas = document.createElement('canvas'));
      if (cv.width < edge || cv.height < edge) { cv.width = edge; cv.height = edge; }
      var layer = cv.getContext('2d'), pivot = [size,size * 1.43];
      layer.clearRect(0,0,edge,edge);
      figure(layer,pivot[0],pivot[1],size,face,phase,plan,person,run);
      G.TerrainArt.maskWildlife(layer,x,y,pivot,size,run ? 1 : F.danceCover);
      ctx.drawImage(cv,0,0,edge,edge,x-pivot[0],y-pivot[1],edge,edge);
    } else figure(ctx,x,y,size,face,phase,plan,person,run);
    ctx.restore();
  }

  P.draw = function (ctx, project, lon, lat, zoom, t, cover) {
    var s = G.Game.state;
    if (!s || !G.Geo.ready || zoom <= F.zoom[0]) return;
    var site = nearest(lon,lat,s), plan = site && sitePlan(site.d,project,zoom,cover && zoom >= F.zoom[1]);
    if (!plan) return;
    var scale = U.clamp(zoom * F.humanWorld,F.height[0],F.height[1]);
    var alpha = F.opacity * U.smooth(F.zoom[0],F.zoom[1],zoom) * (1 - U.smooth(site.reach * .64,site.reach,site.distance));
    var dance = 1 - U.smooth(site.reach * .32,site.reach * F.settle,site.distance), members = [];
    var ca = plan.run.x, sa = plan.run.y;
    plan.group.forEach(function (p,i) {
      var run = i < F.runners, x, y, face, phase, ink;
      if (run) {
        if (!plan.run.length) return;
        var progress = (t / F.runSeconds + p.phase * .31 + i * .13) % 1;
        var advance = (progress - 1) * plan.run.length;
        var side = p.lane + Math.sin(progress * Math.PI) * .075;
        x = advance * ca - side * sa; y = advance * sa + side * ca;
        face = ca < 0 ? -1 : 1;
        phase = (t / F.strideSeconds + p.phase) % 1;
        ink = alpha * U.smooth(0,.16,progress) * (1 - U.smooth(.76,1,progress)) * (1 - dance * .53);
      } else {
        phase = (t / F.danceSeconds + p.phase * .38) % 1;
        var angle = (i - F.runners) / F.dancers * TAU + (plan.circle ? t * .64 : 0);
        x = Math.cos(angle) * F.clearingRadius + Math.sin(phase * TAU) * .012;
        y = Math.sin(angle) * F.clearingRadius * .56;
        face = x < 0 ? 1 : -1;
        ink = alpha * dance;
      }
      var wx = G.Geo.wrapLon(plan.lon + x), wy = plan.lat + y;
      if (ink < .025 || !dry(wx,wy)) return;
      var screen = project(wx,wy);
      members.push({ x:screen[0], y:screen[1], p:p, face:face, phase:phase, ink:ink, run:run });
    });
    members.sort(function (a,b) { return a.y - b.y; });
    members.forEach(function (m) { put(ctx,m.p,m.x,m.y,scale*m.p.scale,m.face,m.phase,m.ink,plan,m.run); });
  };
})(window.G = window.G || {});
