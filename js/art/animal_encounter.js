/* 탐험대 앞 땅길에서 움직이는 동물 단서. 흔적을 읽는 진행도와 발견 좌표는 추적 시스템이 맡는다. */
(function (G) {
  'use strict';
  var E = G.AnimalEncounter = {}, scratch, crop = {}, penguinShore = {}, seaCues = {}, seaOwner;
  var hoofed = /^(split|hoof|camel|elephant|rhino|hippo|hop|ostrich)$/;
  var browsers = /^(panda|redpanda|koala|porcupine|capybara|wombat|beaver|prairiedog|squirrel|tortoise|iguana)$/;
  var quiet = /^(bird|water|web|flutter|insect|frog)$/;
  var slowWildlife = /^(sloth|armadillo|anteater|chameleon|tortoise|ds_183|ds_191|ds_779)$/;
  var regionalArt = { boar: 'warthog', bear: 'brownbear' };
  function cfg() { return G.FX.animalEncounter; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function unit(x) { return clamp(x, 0, 1); }
  function ease(x) { x = unit(x); return x * x * (3 - 2 * x); }
  function fade(t, start, end, edge) { return ease((t - start) / edge) * ease((end - t) / edge); }
  function delta(a, b) { return [G.Geo.wrapLon(b[0] - a[0]), b[1] - a[1]]; }
  function dist(a, b) { var v = delta(a, b); return Math.hypot(v[0], v[1]); }
  function mix(a, b, p) { var v = delta(a, b); return [G.Geo.wrapLon(a[0] + v[0] * p), a[1] + v[1] * p]; }
  function screen(view, p) { return view.toScreen(p[0], p[1]); }
  function clear(a, b) { return G.LandNav.clear(a, b); }

  E.petGroup = function (d) {
    if (!d) return null;
    var pet = G.BALANCE.crewPetRecovery.pets.find(function (p) { return p.id === d.id; });
    return pet ? pet.group : Object.keys(cfg().pets).find(function (k) { return cfg().pets[k].indexOf(d.id) >= 0; }) || null;
  };
  E.mode = function (d) {
    var p = G.AnimalTracking.profile(d), c = cfg();
    if (!p) return null;
    var id = d.id;
    if (d.legendBeast || d.alwaysMirage || c.extinct.indexOf(id) >= 0 || (G.INTERESTS && G.INTERESTS.myth.has(d))) return 'mirage';
    if (E.petGroup(d)) return 'pet';
    if (c.freshwater.count[id] && G.Hydro && G.Hydro.ready) return 'freshwater';
    if (c.hideAtEnd.ids.indexOf(id) >= 0) return 'hideAtEnd';
    if (slowWildlife.test(id)) return 'observed';
    if (c.packIds.indexOf(id) >= 0 || c.sexes[id] === 'primate') return 'pack';
    if (hoofed.test(p.kind) || browsers.test(id) || c.groundBirds.indexOf(id) >= 0 || c.plumage[id]) return 'herd';
    if (G.AnimalMotion.originalFlight(d)) return null;
    return quiet.test(p.kind) ? 'observed' : 'solitary';
  };

  function* route(a, b) {
    var points = clear(a, b) ? [b] : yield* G.LandNav.pathSteps(a[0], a[1], b[0], b[1]);
    if (!points) return null;
    var length = 0, legs = [];
    points.forEach(function (p) {
      var len = dist(a, p);
      if (len > .0001) { legs.push({ a: a, b: p, start: length, len: len }); length += len; }
      a = p;
    });
    return length ? { legs: legs, length: length } : null;
  }
  function at(path, distance) {
    var legs = path.legs, s = clamp(distance, 0, path.length);
    var leg = legs.find(function (l) { return s < l.start + l.len; }) || legs[legs.length - 1];
    return mix(leg.a, leg.b, unit((s - leg.start) / leg.len));
  }
  function side(path, distance, offset) {
    var p = at(path, distance), v = delta(at(path, distance - .04), at(path, distance + .04));
    var len = Math.hypot(v[0], v[1]) || 1;
    var q = [G.Geo.wrapLon(p[0] - v[1] * offset / len), p[1] + v[0] * offset / len];
    return clear(p, q) ? q : p;
  }
  function join(a, b, path, distance) {
    if (clear(a, b)) return { a: a, b: b };
    // 좁은 물가에선 벌려 놓은 자리 대신 이어진 실제 뭍길을 탄다.
    return { path: path, start: distance[0], end: distance[1] };
  }
  function along(leg, p) {
    return leg.path ? at(leg.path, leg.start + (leg.end - leg.start) * p) : mix(leg.a, leg.b, p);
  }
  function travel(view, leg, u) {
    return (leg.path ? Math.abs(leg.end - leg.start) : dist(leg.a, leg.b)) * view.zoom * u;
  }
  function face(view, p, toward) {
    var a = screen(view, p), b = screen(view, toward), dx = b[0] - a[0], dy = b[1] - a[1];
    return { dir: dx < 0 ? -1 : 1, width: .66 + .34 * Math.abs(dx) / (Math.hypot(dx, dy) || 1), heading: Math.atan2(dy, dx) };
  }
  function motionFace(view, leg, p) {
    return face(view, along(leg, unit(p - .035)), along(leg, unit(p + .055)));
  }
  // 원래 갈 길에서 닿을 수 있는 나무가 있을 때만 끝 지점을 줄기 뒤로 옮긴다.
  function shelter(view,leg) {
    var c=cfg().hideAtEnd;
    if (!view.cover || !G.TerrainArt) return leg;
    var a=along(leg,0), b=along(leg,1), q=screen(view,b);
    var tree=G.TerrainArt.wildlifeCover(q[0],q[1],c.search,Math.max(cfg().coverWidth,Math.sqrt(view.zoom)*3*c.tree));
    if (!tree) return leg;
    var dest=view.toWorld(tree.x+tree.w*.5,tree.foot-Math.min(tree.h*c.base,c.max));
    if (dist(dest,b)>dist(a,b)*c.reach || !clear(a,dest)) return leg;
    return {a:a,b:dest,tree:tree.w/view.zoom};
  }
  function canopyLeg(view, leg, goal) {
    var c = cfg(), trees = [along(leg, 0), along(leg, 1)].map(function (p) {
      var q = screen(view, p);
      return G.TerrainArt && G.TerrainArt.wildlifeCover(q[0], q[1], c.coverSearch, c.coverWidth);
    });
    if (!trees.every(Boolean)) return null;
    var anchors = trees.map(function (tree) { return view.toWorld(tree.x + tree.w * .5, tree.foot); });
    if (dist(anchors[0], anchors[1]) <= .08 || dist(anchors[1], goal) >= dist(anchors[0], goal)) return null;
    return { a: anchors[0], b: anchors[1], heights: trees.map(function (tree) { return tree.h * .58 / view.zoom; }) };
  }

  // 땅에서 발견하는 쉬리와 강돌고래는 강의 굽이를 따라가고, 물범은 호수 안에서만 헤엄친다.
  function riverPlan(d,view) {
    var c=cfg().freshwater, reach=Math.min(c.radius,c.reach/view.zoom), points=null;
    var lake=d.id==='baikalseal';
    for (var r=0; r<=c.radius && !points; r+=c.step) {
      for (var i=0; i<(r ? c.directions : 1) && !points; i++) {
        var a=2*Math.PI*i/c.directions, lon=d.lon+r*Math.cos(a), lat=d.lat+r*Math.sin(a);
        if (lake) {
          if (!G.Terrain.isLake(lon,lat)) continue;
          var best=[];
          for (var j=0;j<c.directions/2;j++) {
            var dir=2*Math.PI*j/c.directions, row=[];
            for (var k=-cfg().observed.pathSamples;k<=cfg().observed.pathSamples;k++) {
              var t=reach*k/cfg().observed.pathSamples, x=lon+t*Math.cos(dir), y=lat+t*Math.sin(dir);
              if (G.Terrain.isLake(x,y)) row.push([x,y]);
              else if (k<0) row=[]; else break;
            }
            if (row.length>best.length) best=row;
          }
          if (best.length>1) points=best;
        } else {
          var river=G.Hydro.floodReach(lon,lat,reach);
          if (river) points=river.points;
        }
      }
    }
    if (!points) return null;
    var path={legs:[],length:0};
    for (var n=1;n<points.length;n++) {
      var len=dist(points[n-1],points[n]);
      if (!len) continue;
      path.legs.push({a:points[n-1],b:points[n],len:len,start:path.length});
      path.length+=len;
    }
    return path.length ? {run:{path:path,start:0,end:path.length},motion:'swim'} : null;
  }
  function* plan(mode, d, here, target, view) {
    var c = cfg(), goal = target;
    if (mode==='freshwater') return riverPlan(d,view);
    if (!clear(goal, goal)) {
      goal = G.Scenes.land.landPoint(goal[0], goal[1]);
      if (dist(goal, target) > G.BALANCE.animalTracking.landRadius) return null;
    }
    var path = yield* route(here, goal);
    if (!path) return null;
    var sprint = mode === 'solitary' && G.AnimalStride.sprints(d) ? c.predatorSprint : null;
    var span = Math.min(path.length, clamp(c.leadPx * (sprint ? sprint.lead : 1) / view.zoom, c.leadRange[0], c.leadRange[1]));
    var data = { path: path, span: span };
    if (mode === 'mirage' && G.MythEncounter && G.MythEncounter.has(d.id)) {
      var fx = G.FX.mythEncounter, spec = fx.bodies[d.id];
      var lead = Math.min(path.length, fx.reach / view.zoom) * fx.lead;
      var spot = at(path, lead), point = screen(view, spot);
      // 북쪽으로 다가갈 때도 머리와 날개가 화면 안에 남도록 같은 땅길에서 자리를 찾는다.
      var top = spec[1] * (spec[2]/120 + (spec[0]==='wing' ? fx.flight : 0));
      if (point[1] < top && screen(view, here)[1] > top) {
        spot = at(path, lead * (screen(view, here)[1]-top)/(screen(view, here)[1]-point[1]));
        point = screen(view, spot);
      }
      if (view.cover && G.TerrainArt && /^(ambush|spirit|hunt)$/.test(spec[0])) {
        var tree = G.TerrainArt.wildlifeCover(point[0], point[1], fx.cover, fx.minCover);
        if (tree) {
          var behind = view.toWorld(tree.x+tree.w*.5,tree.foot-Math.min(tree.h*.24,17));
          if (clear(spot,behind) && dist(behind,here)>lead*.5) spot = behind;
        }
      }
      data.lair = spot;
      return data;
    }
    if (mode === 'hideAtEnd') {
      var hide = c.hideAtEnd;
      data.run = shelter(view, {path:path,start:span*hide.approach,end:span*hide.lead});
      if (!data.run.tree) G.Img.want('animal-tracking/reel-cover');
    } else if (mode === 'pack' || mode === 'herd') {
      var isPack = mode === 'pack', spec = c[mode], pride = d.id === 'lion' ? c.lionPride : null;
      var count = pride ? pride.length : c.plumage[d.id] ? 2 : c.groundBirdFlock[d.id] || spec.members;
      data.members = Array.from({ length: count }, function (_, i) {
        var role = pride && pride[i];
        var lane = role ? role.lane : (i % 2 ? 1 : -1) * Math.ceil((i + 1) / 2);
        var s = lane * spec.spread * (role ? 1.46 : 1) * (isPack ? c.approach.spread : 1) / view.zoom;
        var a = span * (role ? .82 + i * .035 : isPack ? .79 + i * .04 : .43 + i * .085);
        var b = span * (role ? role.distance : isPack ? .46 + i * .085 : .87 + (i % 3) * .09);
        var start = side(path, a, s * (isPack ? 1 : .41));
        var end = side(path, b, s * (role ? .88 : isPack ? .56 : .71));
        var leg = join(start, end, path, [a, b]);
        leg.pride = role; leg.sex = role ? role.sex : c.sexes[d.id] ? (i % 2 ? 'female' : 'male') : null;
        return leg;
      });
    } else if (mode === 'observed') {
      var cue = c.observed, from = span * cue.near, to = span * cue.far;
      data.run = { path: path, start: from, end: to };
      data.motion = G.AnimalMotion.scene(d, 'land');
      if (data.motion === 'fly') data.run = { a: at(path, from), b: at(path, to) };
      var count = cue.groups[d.id];
      if (count) {
        data.followers = Array.from({ length: count - 1 }, function (_, i) {
          var air = data.motion === 'fly', offset = air ? (i % 2 ? 1 : -1) * (i+1) * G.FX.animalEncounter.approach.flock * c.mapSize[0] / view.zoom : 0;
          var a = side(path, from, offset), b = side(path, to, offset);
          return { run: air ? { a: a, b: b } : data.run, motion: data.motion, rank:i+1 };
        });
      }
      if (data.motion === 'climb') {
        var canopy = canopyLeg(view, data.run, goal);
        if (canopy) data.run = canopy;
        else data.motion = 'walk';
      }
    } else if (mode === 'pet') {
      var near = Math.min(span * .36, c.pet.near / view.zoom), far = span * .72;
      var greeting = side(path, near, Math.min(near * .4, 18 / view.zoom));
      var petStart = side(path, far, -22 / view.zoom);
      data.approach = join(petStart, greeting, path, [far, near]);
      data.guide = join(along(data.approach, 1), at(path, span), path, [near, span]);
      if (d.id === 'gibbon') data.canopy = canopyLeg(view, data.guide, goal);
    } else {
      var a = span * (sprint ? sprint.start : .42);
      var b = sprint ? span * sprint.end : Math.min(span * .86, a + (mode === 'mirage' ? .23 : .48) * span);
      var start = at(path, a), end = at(path, b), p = screen(view, start);
      var cover = G.TerrainArt && G.TerrainArt.wildlifeCover(p[0], p[1], c.coverSearch, c.coverWidth);
      if (cover) {
        var hidden = view.toWorld(cover.x + cover.w * .5, cover.foot - Math.min(cover.h * .24, 17));
        // 발견 지점 반대편으로 달아나거나 물을 건너 보이는 은신처는 고르지 않는다.
        if (dist(hidden, goal) >= dist(end, goal) && clear(here, hidden) && clear(hidden, end)) {
          start = hidden; data.covered = true;
        }
      }
      data.run = join(start, end, path, [a, b]);
    }
    return data;
  }

  function art(d) {
    var c = cfg(), pixels = c.scale[d.id] >= 2 ? c.largePixels :
      G.AnimalStride.sprints(d) ? c.predatorSprint.pixels : undefined;
    var profile = G.AnimalTracking.profile(d), image = G.AnimalTracking.sprite(d, false, pixels);
    if (!image) return null;
    if (!crop[d.id]) {
      var bounds = profile.bounds || (G.ANIMAL_TRACKING_BOUNDS[profile.sheet] || [])[profile.slot];
      var bottom = bounds ? .5 + .44 * bounds[3] / Math.max(bounds[2], bounds[3]) : .88;
      crop[d.id] = { image: image, bottom: bottom, dir: cfg().leftFacing.indexOf(d.id) >= 0 ? -1 : 1 };
    }
    return crop[d.id];
  }
  E.printWeight = function (distance) {
    var c = cfg().footprints;
    return 1 - ease((distance - c.near) / (c.far - c.near));
  };
  function footfall(view, d, q, angle, size, opt) {
    var land = view.stamps, c = cfg().footprints, key = opt.trackKey;
    if (!land || !key || opt.motion === 'idle' || opt.motion === 'swim' || opt.motion === 'fly') return null;
    var kind = G.AnimalStride.trackKind(d);
    return function (leg, step, x, y) {
      var id = key + ':' + leg, before = land.feet[id];
      if (before && before.step === step && before.motion === opt.motion && view.time - before.t < .74) return;
      var dx = angle.dir * angle.width * x, dy = y;
      if (opt.dorsal) {
        dx = x * Math.cos(angle.heading) - y * Math.sin(angle.heading);
        dy = x * Math.sin(angle.heading) + y * Math.cos(angle.heading);
      }
      var pos = view.toWorld(q[0] + dx * size, q[1] + dy * size);
      if (!clear(pos, pos)) return;
      var width = clamp(size * (kind === 'serpent' ? .18 : .108), c.size[0], c.size[1]);
      var repeats = before && dist(before.pos, pos) * view.zoom < width * (kind === 'serpent' ? .34 : .80);
      land.feet[id] = { step: step, motion: opt.motion, t: view.time, pos: repeats ? before.pos : pos };
      if (repeats) return;
      land.rows.push({ pos: pos, t: view.time, angle: angle.heading, width: width, kind: kind, disc: opt.native ? null : d.id,
        prev: kind === 'serpent' && before && view.time - before.t < .21 && dist(pos, before.pos) * view.zoom < width * 4 ? before.pos : null });
      if (land.rows.length > c.keep) land.rows.splice(0, land.rows.length - c.keep);
    };
  }
  E.drawFootprints = function (ctx, view, lon, lat) {
    var st = view.stamps, c = cfg().footprints, player = view.toScreen(lon, lat);
    st.rows = st.rows.filter(function (m) { return view.time - m.t < c.life && (!m.disc || !G.Disc.foundByMe(m.disc)); });
    st.rows.forEach(function (m) {
      var p = screen(view, m.pos), age = (view.time - m.t) / c.life;
      var alpha = (1 - ease(age)) * E.printWeight(Math.hypot(p[0] - player[0], p[1] - player[1])) * c.opacity;
      if (alpha < .018) return;
      ctx.save(); ctx.globalAlpha *= alpha;
      if (m.prev) {
        var a = screen(view, m.prev);
        ctx.strokeStyle = '#594632';ctx.lineWidth = m.width * .18;ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((p[0] + a[0]) / 2, (p[1] + a[1]) / 2 + 1, p[0], p[1]); ctx.stroke();
      }
      ctx.translate(p[0], p[1]); ctx.rotate(m.angle + Math.PI / 2); ctx.scale(m.width, m.width * .66);
      ctx.fillStyle = ctx.strokeStyle = '#493527'; G.AnimalStride.print(ctx, m.kind);
      ctx.translate(-.025, -.046);
      ctx.globalAlpha *= .27; ctx.fillStyle = ctx.strokeStyle = '#d2bc91'; G.AnimalStride.print(ctx, m.kind);
      ctx.restore();
    });
  }
  function drawAnimal(ctx, view, d, p, angle, t, opt) {
    if (opt.alpha < .015) return;
    var q = screen(view, p), c = cfg(), size = opt.size, motion = opt.motion || 'idle';
    if (q[0] < -size || q[0] > G.Viewport.width + size || q[1] < -size || q[1] > G.Viewport.height + size) return;
    var sp = G.Sprites, id = 'cb_' + d.id;
    var maneless = opt.pride && opt.pride.role !== 'male';
    var land = !!view.zoom && !opt.shimmer && !opt.native && motion !== 'swim';
    var flying = land && motion === 'fly' && G.AnimalMotion.kind(d, 'fly') !== 'buzz';
    var wild = land && !flying && G.Wildlife.art(d, opt);
    if (wild === G.Wildlife.pending) return;
    var native = !wild && !flying && (motion === 'charge' || opt.ancient || d.id === 'lion' || G.AnimalMotion.originalFlight(d)) &&
      !opt.pet && !maneless && (!opt.sex || !!opt.pride || opt.native) &&
      (!G.AnimalStride.sprints(d) || motion === 'charge');
    var sheet = native && sp && sp.meta(id) && sp.ready(id);
    var swimmer = motion === 'swim' && G.WildlifeMap.swimmer(d);
    var a = sheet || flying ? null : wild || swimmer || art(maneless ? G.DISC.puma : d);
    var insect = wild && wild.insect;
    if (insect && motion !== 'fly') size *= G.FX.wildlife.beetleScale;
    if (!scratch) scratch = document.createElement('canvas');
    var lift = opt.lift || 0, swimming = motion === 'swim';
    var vertical = swimming ? Math.abs(lift) * 2 : Math.max(0, lift);
    var diameter = Math.max(256, Math.ceil((size * 1.55 + vertical) / 64) * 64);
    // 큰 생물에도 같은 작업 판을 쓰되 날개와 꼬리 바깥까지 잡는다.
    if (scratch.height < diameter || scratch.height !== scratch.width) scratch.height = scratch.width = diameter;
    var sw = scratch.width, sh = scratch.height;
    // 땅짐승은 발밑을, 수중 동물은 물속으로 내려가는 몸까지 가운데에 두고 그린다.
    var s = scratch.getContext('2d'), pivot = [sw / 2, sh * (swimming ? .5 : .74)];
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.clearRect(0, 0, sw, sh);
    var running = motion === 'run' || motion === 'charge';
    var pitch = opt.lean || 0;
    var birds = G.Birds, birdKind = birds && birds.kinds[d.id];
    var birdArt = birds && !opt.ancient && !opt.shimmer &&
      (birdKind === 'run' || birdKind === 'swim');
    opt.dorsal = insect;
    opt.foot = footfall(view, d, q, angle, size, opt);
    opt.depth = Math.sin(angle.heading || 0) * angle.dir;
    s.save();
    s.translate(pivot[0], pivot[1] - lift);
    s.rotate(insect ? angle.heading + Math.PI / 2 + pitch : angle.dir * pitch);
    s.scale(insect ? 1 : angle.width, 1);
    if (insect) {
      s.scale(size, size);
      G.Wildlife.insect(s, a, t, opt);
    } else if (flying) {
      s.scale(size * angle.dir, size);
      if (!G.Wildlife.flight(s, d, t, opt)) { s.restore(); return; }
    } else if (sheet) {
      var hz = running ? 8 : 5, action = motion === 'fly' ? 'run' : motion;
      var frame = sp.at(id, 0, action, t, hz, motion !== 'charge');
      sp.draw(s, id, 0, frame, 0, 0, size / 242, angle.dir < 0);
      if (opt.foot) {
        var step = Math.floor(t * hz);
        opt.foot(step % 2, step, step % 2 ? .14 : -.135, step % 2 ? 0 : -.045);
      }
    } else {
      s.scale(size * angle.dir, size);
      if (birdArt && birds.drawGroundMotion(s, d, t, motion, opt.sex)) {
        if (opt.foot) G.AnimalStride.birdFeet(d, t, opt);
      } else {
        if (motion === 'swim') s.translate(0, swimmer ? swimmer.bottom-.5 : .5);
        if (motion === 'fly' && !opt.shimmer && !G.AnimalMotion.originalFlight(d)) s.translate(0, .44);
        if (!G.AnimalStride.draw(s, d, a, t, opt)) { s.restore(); return; }
      }
    }
    s.restore();
    if (opt.ink) {
      s.globalCompositeOperation = 'source-atop'; s.globalAlpha = opt.shade == null ? 1 : opt.shade;
      s.fillStyle = opt.ink; s.fillRect(0, 0, sw, sh);
      s.globalAlpha = 1; s.globalCompositeOperation = 'source-over';
    }
    if (opt.waterTint) {
      s.globalCompositeOperation = 'source-atop'; s.globalAlpha = opt.waterTint;
      s.fillStyle = G.FX.animalMotion.sea.tint; s.fillRect(0, 0, sw, sh);
      s.globalAlpha = 1; s.globalCompositeOperation = 'source-over';
    }
    if (motion !== 'swim' && (land || opt.sprintShadow || (!opt.ink && !opt.shimmer)) && G.Art && G.Art.drawGroundShadow) {
      var airborne = size * (opt.airborne != null ? opt.airborne : opt.sprintShadow ? G.AnimalStride.sprintLift(t) : 0);
      s.globalCompositeOperation = 'destination-over';
      var radius = insect ? .19 : .28;
      G.Art.drawGroundShadow(s, pivot[0], pivot[1], size * radius, size * (insect ? .14 : .061),
        opt.sprintShadow || (land ? G.FX.wildlife.shadow : .47), lift + airborne);
      s.globalCompositeOperation = 'source-over';
    }
    if (view.cover && (motion !== 'fly' || opt.shimmer) && G.TerrainArt && G.TerrainArt.maskWildlife) {
      G.TerrainArt.maskWildlife(s, q[0], q[1], pivot, size);
    }
    ctx.save(); ctx.globalAlpha *= opt.alpha;
    var x = q[0] - pivot[0], y = q[1] - pivot[1];
    if (opt.shimmer) {
      var top = Math.max(0, Math.floor(pivot[1] - size * 1.21 - lift));
      var h = Math.ceil((pivot[1] + size * (swimming ? .64 : .14) - top) / c.mirage.slices);
      for (var i = 0; i < c.mirage.slices; i++) {
        var sy = top + h * i;
        var wave = Math.sin(i * 2.15 + t * 19) * opt.shimmer * c.mirage.offset;
        ctx.drawImage(scratch, 0, sy, sw, h, x + wave, y + sy, sw, h);
      }
    } else ctx.drawImage(scratch, x, y);
    ctx.restore();
  }

  // 실제 나무가 드문 곳에서는 동선 끝의 바위를 앞에 그린다. 멈춘 뒤 가장자리로 고개를 내민다.
  function hide(ctx,view,d,data,t,size) {
    var c=cfg().hideAtEnd, leg=data.run, goal=along(leg,1), q=screen(view,goal);
    var insect=G.AnimalTracking.profile(d).kind==='insect';
    var cover=leg.tree ? null : G.Img.get('animal-tracking/reel-cover');
    var w=leg.tree ? leg.tree*view.zoom : size*(insect ? c.insect : c.cover);
    var peek=fade(t,c.peek,c.peek+c.peekTime,c.fade);
    var u=G.WildlifeMap.travel('dash',t/c.travel), p=along(leg,u);
    var angle=motionFace(view,leg,u), alpha=fade(t,0,c.seconds,c.fade);
    var offset=peek*Math.min(w,size)*c.peekWidth;
    if (peek) {
      var target=view.toWorld(q[0]+angle.dir*offset,q[1]);
      if (clear(goal,target)) p=target;
    }
    var idle=t>=c.travel, lift=peek*c.peekRise*size;
    drawAnimal(ctx,view,d,p,angle,t,{size:size,alpha:alpha,lift:lift,trackKey:d.id,
      motion:idle?'idle':insect?'walk':'run',travel:travel(view,leg,u)+offset});
    if (!cover || !alpha) return;
    ctx.save();ctx.globalAlpha*=alpha;
    ctx.drawImage(cover,q[0]-w/2,q[1]-w*(2/3-c.foot),w,w*2/3);
    ctx.restore();
  }
  // 깃털과 나비의 단서가 나타나는 범위는 그대로 두고, 그 둘레 하늘을 가로지른다.
  E.flyBy = function (ctx, view, d, pos, t, progress) {
    var sky = G.FX.wildlife.sky, phase = (G.U.strHash(d.id) >>> 0) / 4294967296;
    var flutter = G.Birds.isButterfly(d), duration = flutter ? sky.flutter : sky.crossing;
    var clock = t / duration + phase, u = clock - Math.floor(clock);
    var dir = Math.floor(clock) % 2 ? -1 : 1;
    var size = clamp(28 + Math.sqrt(view.zoom) * 2.35, cfg().mapSize[0], cfg().mapSize[1]);
    var center = view.toScreen(pos.lon, pos.lat), kind=G.AnimalMotion.kind(d,'fly');
    var track = flutter || kind==='hover' ? 'hover' : /^(glide|soar)$/.test(kind) ? 'soar' : 'swoop';
    var group = cfg().flyGroup, count = flutter ? group.butterflies : group.birds[d.id] || 1;
    var span = size*(flutter ? sky.flutterSpan*group.flutter : sky.travel*group.travel);
    for (var i=count-1;i>=0;i--) {
      var follow = u-i*group.stagger;
      if (follow<=0) continue;
      var tick=t+duration*phase+i*group.phase, pose=G.AnimalMotion.flight(d,tick);
      var lane = i ? (i%2 ? 1 : -1)*size*group.spacing : 0;
      var wave = follow*Math.PI*(flutter ? 4 : 2);
      var glide=G.WildlifeMap.travel(track,follow), turn=Math.cos(wave)*sky.bank;
      var reach=G.U.lerp(follow,glide,flutter ? group.hover : group.swoop);
      var x=center[0]+dir*(reach-.5)*span;
      var y=center[1]+lane+Math.sin(wave)*size*sky.arc*(flutter ? 1 : .45);
      var at = view.toWorld(x,y), depth=G.WildlifeMap.depth(track,follow);
      var scale=(i ? group.scale : 1)*(1-group.depth*(1-depth));
      var lift=pose.lift*scale+G.WildlifeMap.height(track,follow)*size*(flutter ? group.hover : group.swoop);
      drawAnimal(ctx,view,d,at,{dir:dir,width:1-Math.abs(turn)*group.bank},tick,
        {motion:'fly',lean:pose.pitch+turn,lift:lift,
          size:size*pose.scale*G.FX.wildlife.flightScale*scale,
          alpha:fade(u,i*group.stagger,1,sky.fade)*(.83+.17*progress)});
    }
  };

  function group(ctx, view, d, data, here, t, size, mode) {
    var c = cfg()[mode], pack = mode === 'pack', entry=cfg().approach;
    var members = data.members.map(function (leg, i) {
      var cub=leg.pride && /Cub$/.test(leg.pride.role);
      var age = t - i * c.stagger - (cub ? entry.cubLag : 0);
      var progress = G.AnimalMotion.progress(d, age, pack ? c.enter*entry.slow : c.flee, pack ? 'walk' : 'run');
      var move = pack ? G.WildlifeMap.travel('meet',progress) : Math.pow(progress,1.3);
      var p = along(leg, move), hold = pack && move >= .94;
      var alpha = pack ? ease(age / .38) : fade(age, 0, c.flee + .23, .43);
      var scale = leg.pride ? leg.pride.size : (1 - i * .037) * (leg.sex === 'female' ? .87 : 1);
      if (pack) scale*=G.U.lerp(entry.scale,entry.nearby,G.WildlifeMap.depth('meet',progress));
      var bound=cub && !hold ? Math.max(0,Math.sin(age*Math.PI*2))*size*entry.leap : 0;
      var fly = (d.id === 'paradise' || d.id === 'mallard') && move > .22;
      var pause = d.id === 'roadrunner' && progress > .639 && progress < .641;
      return { p: p, y: screen(view, p)[1], angle: hold ? face(view, p, here) : motionFace(view, leg, move),
        time: t + i * .113, opt: { size: size * scale, alpha: alpha * (pack ? .93 : .86), motion: fly ? 'fly' : hold || pause ? 'idle' : pack ? 'walk' : 'run',
          lift: fly ? size * .56 * ease((move - .22) / .39) : bound,
          travel: travel(view, leg, move), pride: leg.pride, sex: leg.sex, trackKey: d.id + ':' + i } };
    });
    members.sort(function (a, b) { return a.y - b.y; }).forEach(function (m) {
      drawAnimal(ctx, view, d, m.p, m.angle, m.time, m.opt);
    });
  }
  function shadow(ctx, view, d, data, t, size, mode) {
    var c = cfg(), mirage = mode === 'mirage', ex = c.extinct.indexOf(d.id) >= 0;
    var sprint = !mirage && G.AnimalStride.sprints(d) ? c.predatorSprint : null;
    var linger = (sprint || c.solitary).linger, running = t >= linger;
    if (!mirage) {
      var advance = (sprint || c.solitary).advance;
      var run = unit((t - linger) / (sprint ? sprint.duration : 1.8));
      var move = running ? advance + (1 - advance) * (sprint ? G.WildlifeMap.travel('dash',run) : Math.pow(run,1.28)) : advance * ease(t / linger);
      var alpha = sprint ? ease(t / (data.covered ? .22 : .39)) * ease((linger + sprint.duration - t) / sprint.fade) :
        fade(t, 0, 3.32, data.covered ? .22 : .59);
      var direction = motionFace(view, data.run, move), shown = sprint && running ? sprint.coat * ease((t - linger) / sprint.reveal) : 0;
      if (shown) direction.width = Math.max(direction.width, sprint.profileWidth);
      var light = G.FX.wildlife, shade = sprint ? 1 - shown :
        light.shadeAtStart + (light.shadeAtRun - light.shadeAtStart) * ease(t / light.reveal);
      // 먼지는 몸을 따라붙지 않고 디딘 곳에서 흩어진다.
      if (running && alpha>0 && (sprint || G.AnimalTracking.profile(d).kind==='dog')) {
        var fx=cfg().approach, elapsed=t-linger;
        ctx.save(); ctx.fillStyle=fx.powder;
        for (var j=0;j<fx.particles;j++) {
          var age=(elapsed/fx.trail+j/fx.particles)%1, step=elapsed-age*fx.trail;
          if (step<0) continue;
          var past=unit(step/(sprint ? sprint.duration : 1.8));
          var foot=screen(view,along(data.run,advance+(1-advance)*(sprint ? G.WildlifeMap.travel('dash',past) : Math.pow(past,1.28))));
          ctx.globalAlpha=alpha*fx.dust*(1-age);
          ctx.beginPath(); ctx.arc(foot[0]-direction.dir*size*fx.drift,foot[1]-age*size*fx.lift,size*fx.size*(1+age),0,2*Math.PI);ctx.fill();
        }
        ctx.restore();
      }
      drawAnimal(ctx, view, d, along(data.run, move), direction, sprint && running ? t - linger : t,
        { size: size, alpha: alpha * .94, ink: '#141719', shade: shade, sprintShadow: shown ? sprint.shadow * shown : 0,
          travel: travel(view, data.run, running ? move - advance : move), motion: running ? 'run' : 'walk', trackKey: d.id, lean: running ? 0 : .045 });
      return;
    }
    // 같은 자리를 번져 나가며 지운 뒤, 비어 있는 한 박자를 두고 발견물 쪽에서 다시 선다.
    var second = t >= 2.65, age = second ? t - 2.65 : t;
    var proto = second ? .91 + ease(age / 1.95) * .09 : ease(age / 1.95) * (ex ? .44 : .14);
    var p = second ? at(data.path, data.span * proto) : along(data.run, proto);
    var toward = at(data.path, Math.min(data.path.length, data.span * 1.16));
    var opacity = fade(age, 0, 2.05, .42), ripple = 1 - opacity * .82;
    var dragon = /dragon|yelbegen/.test(d.id), takingFlight = dragon && age >= .35;
    drawAnimal(ctx, view, d, p, face(view, p, toward), t,
      { size: size * 1.12, alpha: opacity * (.87 - c.mirage.flicker * ripple * Math.sin(t * 43)),
        ink: ex ? '#141923' : null, shimmer: ripple, ancient: ex,
        motion: takingFlight ? 'fly' : ex && !second && age > .58 ? 'run' : 'idle',
        lift: takingFlight ? size * (.095 + .051 * Math.sin(age * 5.8)) : 0, trackKey: d.id });
  }
  function petPose(kind, t, greeting, slowing) {
    var dog = kind === 'dog', cat = kind === 'cat', bird = kind === 'bird';
    var nod = greeting ? Math.max(0, Math.sin(t * (dog ? 8 : cat ? 5 : 11))) : 0;
    return { pet: kind, greet: greeting, motion: greeting ? 'idle' : bird ? 'fly' : (dog || kind === 'monkey') && !slowing ? 'run' : 'walk',
      lean: nod * (dog ? .075 : cat ? .052 : .11), lift: bird ? (greeting ? nod * 3 : 16 + Math.sin(t * 24) * 6) : greeting && kind === 'monkey' ? nod * 4 : 0 };
  }
  function guidePet(ctx, view, d, data, here, t, size) {
    var kind = E.petGroup(d), leaving = t > 2.57, greeting = t > 1.34 && !leaving;
    var leg = leaving ? data.guide : data.approach;
    var move = leaving ? ease((t - 2.57) / 1.95) : ease(t / (kind === 'dog' ? .92 : 1.43));
    var p = along(leg, move), opt = petPose(kind, t, greeting || (move >= .999 && !leaving), !leaving && move > .59);
    opt.travel = travel(view, leg, move); opt.size = size * .83; opt.alpha = fade(t, 0, 4.82, .36); opt.trackKey = d.id;
    if (leaving && data.canopy) {
      leg = data.canopy;
      p = along(leg, move);
      opt.motion = 'climb';
      opt.lift = canopyHeight(leg, move, t, view.zoom) * ease((t - 2.57) / .42);
    }
    drawAnimal(ctx, view, d, p, greeting ? face(view, p, here) : motionFace(view, leg, move), t, opt);
  }
  function canopyHeight(leg, move, t, zoom) {
    var c = G.FX.animalMotion.canopy, swing = Math.sin(t * c[0] * Math.PI * 2);
    var height = (leg.heights[0] + (leg.heights[1] - leg.heights[0]) * move) * zoom;
    return height - Math.abs(swing) * c[2] * .22;
  }
  function observed(ctx, view, d, data, t, size) {
    var c = cfg().observed, motion = data.motion, fly = motion === 'fly', swim = motion === 'swim';
    var name = G.AnimalMotion.kind(d, motion), duration = c.seconds - .9;
    var slow = name === 'anchored' ? 0 : /^(tortoise|sloth|lowWalk|waterWalk|jelly|float|seahorse|drift)$/.test(name) ? .54 : 1;
    var seaFx=G.FX.animalMotion.sea, surfacing=swim && (name==='fluke' || d.id==='ds_806');
    if (surfacing) duration=seaFx.surface.duration;
    if (d.id==='ds_518') {
      duration=cfg().approach.antTime;
      size*=cfg().approach.antScale;
    }
    var move = G.AnimalMotion.progress(d, t, duration, motion) * slow;
    if (surfacing) move=G.WildlifeMap.travel('surface',move);
    var p = along(data.run, slow ? move : .69), angle = motionFace(view, data.run, slow ? move : .69);
    var opt = { size: size, alpha: fade(t, 0, duration + .18, .61) * .91, motion: motion, trackKey: d.id };
    if (motion === 'walk') opt.travel = travel(view, data.run, move);
    if (fly) {
      var pose = G.AnimalMotion.flight(d, t);
      var bow = Math.sin(move * Math.PI);
      var bend = bow * pose.pitch * size;
      var q = screen(view, p), ahead = screen(view, along(data.run, Math.min(1, move + .08)));
      var dx = ahead[0] - q[0], dy = ahead[1] - q[1], mag = Math.hypot(dx, dy) || 1;
      if (view.toWorld) p = view.toWorld(q[0] - dy / mag * bend, q[1] + dx / mag * bend);
      opt.lift = pose.lift; opt.lean = pose.pitch; opt.size *= pose.scale * G.FX.wildlife.flightScale;
      if (name==='buzz') {
        var group=cfg().approach, n=data.rank||0;
        opt.lift+=size*group.beeSwing*Math.sin(t*group.beeHz+n);
        opt.lean+=group.beeSwing*Math.cos(t*group.beeHz+n);
      }
      angle.width = Math.max(.81, angle.width);
    } else if (swim) {
      var water = G.FX.animalMotion.water[name], sea = G.FX.animalMotion.sea;
      var shoreline = G.Geo.sdf(p[0], p[1]);
      if (shoreline >= 0 || G.Geo.seaIce(p[0], p[1])) return;
      opt.alpha *= ease(-shoreline / (surfacing ? sea.surface.shore : c.shoreFade));
      var beat = Math.sin(t * water[0] * Math.PI * 2);
      opt.lift = -sea.depth * water[2] + beat * water[1] * size * .27;
      opt.lean = beat * water[1] * .62;
      opt.waterTint = G.FX.animalMotion.sea.tintStrength * water[2] * ease(.33 - opt.lift / sea.depth);
      if (surfacing && opt.alpha>0) {
        G.WildlifeMap.surface(ctx,d,opt,t,size,function (u) {
          var at=along(data.run,G.WildlifeMap.travel('surface',u));
          if (G.Geo.sdf(at[0],at[1])>=0 || G.Geo.seaIce(at[0],at[1])) return null;
          return screen(view,at);
        },angle.heading,data.young);
      }
    } else if (motion === 'climb') {
      var swing = Math.sin(t * G.FX.animalMotion.canopy[0] * Math.PI * 2);
      opt.lift = canopyHeight(data.run, move, t, view.zoom);
      opt.lean = swing * .16;
    }
    var motionTime = name === 'dodo' ? t + .28 * Math.max(0, t - 1.1) : t;
    drawAnimal(ctx, view, d, p, angle, motionTime, opt);
    if (d.id === 'ds_808' && opt.alpha > .05) {
      var atReef = screen(view, p);
      ctx.save(); ctx.translate(atReef[0], atReef[1]);
      ctx.fillStyle = '#f6c5c1';
      for (var i = 0; i < 12; i++) {
        var f = unit((t - .5 - i * .13) / 2.9);
        var x = (Math.sin(i * 2.4) * (.20 + f * .23) + f * f * .41) * size;
        ctx.globalAlpha = opt.alpha * Math.sin(f * Math.PI) * .68;
        ctx.fillRect(x, -f * size * .73 + Math.cos(i * 1.84) * 4, 1.5, 1);
      }
      ctx.restore();
    }
  }
  /** frame이 소유하는 단서 위치는 장면을 떠나면 함께 사라진다. */
  E.draw = function (ctx, view, d, pos, lon, lat, t, mode) {
    var here = [lon, lat], goal = [pos.lon, pos.lat], cache = view.cache, c = cfg();
    var row = cache[d.id], moved = row ? dist(row.here, here) : 0;
    var life = c[mode].seconds, age = row ? t - row.born : 0;
    if (!row || dist(row.goal, goal) > .01 || age < 0 ||
        (row.plan ? (!row.plan.lair && moved > c.restartDistance * 2) || (age > life && (mode !== 'pack' || moved > c.restartDistance)) : !row.steps && age > life)) {
      row = cache[d.id] = { born: t, here: here, goal: goal, steps: plan(mode, d, here, goal, view) };
      age = 0;
    }
    if(row.steps){
      // 한 화면에 여러 무리가 나타나도 길 찾기에 쓰는 시간은 함께 센다.
      if(view.routeTime!==t){view.routeTime=t;view.routeUntil=performance.now()+G.FX.loop.workBudgetMs;}
      while(performance.now()<view.routeUntil){
        var part=row.steps.next();
        if(part.done){row.plan=part.value;row.steps=null;row.born=t;age=0;break;}
      }
    }
    var data = row.plan;
    if (!data) return;
    if (data.lair) {
      G.MythEncounter.draw(ctx, d.id, screen(view,data.lair), screen(view,row.here), age, view.zoom, view.cover, false);
      return;
    }
    var size = clamp(28 + Math.sqrt(view.zoom) * 2.35, c.mapSize[0], c.mapSize[1]) * (c.scale[d.id] || 1);
    if (data.motion !== 'fly' && mode !== 'mirage') size *= G.FX.wildlife.groundScale;
    if (mode==='freshwater') {
      var river=c.freshwater;
      for (var n=river.count[d.id]-1;n>=0;n--) {
        var elapsed=age-river.follow*n, alpha=fade(elapsed,0,river.duration,river.fade);
        if (!alpha) continue;
        var progress=elapsed/river.duration, loc=along(data.run,progress), px=screen(view,loc);
        var facing=motionFace(view,data.run,progress), length=size*river.size[d.id]*(n?river.young:1);
        var beat=Math.sin(2*Math.PI*elapsed);
        if (G.WaterSplash) G.WaterSplash.ripple(ctx,px[0],px[1],length*river.ring,elapsed%1,n);
        drawAnimal(ctx,view,d,loc,facing,elapsed,{motion:'swim',alpha:alpha,size:length,
          waterTint:river.tint*(1-progress),lift:length*(d.id==='boto' ? river.rise : river.sway)*beat,lean:beat*river.pitch});
      }
    }
    else if (mode === 'hideAtEnd') hide(ctx, view, d, data, age, size);
    else if (mode === 'pack' || mode === 'herd') group(ctx, view, d, data, here, age, size, mode);
    else if (mode === 'pet') guidePet(ctx, view, d, data, here, age, size);
    else if (mode === 'observed') {
      if (data.followers) data.followers.forEach(function (p, i) {
        var lag=(d.id==='ds_518' ? c.approach.antGap : .19) * (i+1);
        if (age>lag) observed(ctx, view, d, p, age-lag, size * (.84 - i * .031));
      });
      observed(ctx, view, d, data, age, size);
    }
    else shadow(ctx, view, d, data, age, size, mode);
  };

  function seaZoom(toScreen, here) {
    var a = toScreen(here[0], here[1]), b = toScreen(G.Geo.wrapLon(here[0] + .1), here[1]);
    return Math.abs(b[0] - a[0]) * 10 || G.FX.ship.zoom.start;
  }
  function seaFraming(v, zoom) {
    var px = cfg().observed.seaLeadPx;
    return 1 / Math.max(1, Math.abs(v[0]) * zoom / px[0], Math.abs(v[1]) * zoom / px[1]);
  }
  function seaPlan(d, here, goal, zoom) {
    var c = cfg().observed;
    var v = delta(here, goal), distance = Math.hypot(v[0], v[1]);
    if (distance < .001) return;
    var span = Math.min(c.seaSpan / distance, seaFraming(v, zoom)), dxy = [-v[1] / distance, v[0] / distance];
    var motion = G.AnimalMotion.scene(d, 'sea'), fly = motion === 'fly';
    var near = mix(here, goal, span * c.near), far = mix(here, goal, span * c.far);
    var sea = G.FX.animalMotion.sea, count = sea.pods[d.id];
    if (!fly) {
      // 해안이 가로막으면 같은 방향의 물길을 양옆에서 찾는다. 뭍에는 헤엄치는 몸체를 그리지 않는다.
      var leg = null, best = 0;
      for (var i = 0; i < 7; i++) {
        var side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * distance * span * .16;
        var a = [G.Geo.wrapLon(near[0] + dxy[0] * side), near[1] + dxy[1] * side];
        var b = [G.Geo.wrapLon(far[0] + dxy[0] * side * .70), far[1] + dxy[1] * side * .70];
        var depth = Infinity;
        for (var j = 0; j <= c.pathSamples; j++) {
          var p = mix(a, b, j / c.pathSamples);
          depth = Math.min(depth,-G.Geo.sdf(p[0],p[1]));
          if (depth<=best) break;
        }
        if (depth>best) { leg = { a: a, b: b }; best=depth; }
        // 무리가 나란히 헤엄칠 때만 양옆에 여유가 있는 물길을 찾는다.
        if (leg && (!count || best>=c.shoreFade)) break;
      }
      if (!leg) {
        // 바다에서 시작한 경로가 곶을 만나면 물이 이어지는 앞부분만 쓴다.
        var water = [], start = mix(here, near, .34);
        for (var k = 0; k <= c.pathSamples; k++) {
          var edge = mix(start, far, k / c.pathSamples);
          if (G.Geo.sdf(edge[0], edge[1]) >= 0) break;
          water.push(edge);
        }
        if (water.length < 4) return null;
        leg = { a: water[0], b: water[water.length - 1] };
      }
      near = leg.a; far = leg.b;
    }
    if (/^(dolphin|ds_803|sealion|ds_202|boto)$/.test(d.id)) {
      var swap = near; near = far; far = swap;
    }
    var plan = { run: { a: near, b: far }, motion: motion };
    if (count) {
      plan.pod = [];
      var lane = Math.max(c.seaLanePx, sea.size*(sea.scale[d.id]||1)*sea.surface.lane);
      for (var member = 1; member < count; member++) {
        // 새끼는 어미의 숨줄기 아래쪽에서 따라온다. 얕은 물에 닿으면 대열을 좁힌다.
        var sign = count===2 ? (dxy[1]>=0 ? -1 : 1) : (member%2 ? 1 : -1);
        var shift = sign * Math.ceil(member / 2) * Math.min(sea.surface.gap, lane / zoom);
        var a = mix(near, far, .08 + member * .045), b = mix(near, far, .93 - member * .061);
        for(var k=0;k<=c.pathSamples;k++) {
          var at=mix(a,b,k/c.pathSamples);
          while(Math.abs(shift)>sea.surface.minGap &&
            G.Geo.sdf(G.Geo.wrapLon(at[0]+dxy[0]*shift),at[1]+dxy[1]*shift)>=0) shift*=sea.surface.narrow;
        }
        [a,b].forEach(function (pos) { pos[0]=G.Geo.wrapLon(pos[0]+dxy[0]*shift); pos[1]+=dxy[1]*shift; });
        plan.pod.push({ run: { a: a, b: b }, motion: motion, young:count===2 });
      }
    }
    return plan;
  }
  // 얼음새는 해안에서 줄을 나눠 배 쪽으로 배를 깔고 미끄러진다.
  function drawIcebirdFlock(ctx, toScreen, d, pos, boat, t) {
    var c = cfg().icebirdFlock, row = seaCues[d.id];
    if (!row || t < row.seen || t - row.seen > c.reappear) {
      var shore = G.Birds && G.Birds.groundPath(pos, 'run', 0);
      row = seaCues[d.id] = { born: t, origin: shore && shore[0] || [pos.lon, pos.lat] };
    }
    row.seen = t;
    var sprite = G.AnimalTracking.sprite(d, false);
    if (!sprite) return;
    var age = (t - row.born) % c.cycle, v = delta(boat, row.origin);
    var start = mix(boat, row.origin, seaFraming(v, seaZoom(toScreen, boat)));
    var a = toScreen(start[0], start[1]), b = toScreen(boat[0], boat[1]);
    var dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
    if (length < c.minRun) return;
    var ux = dx / length, uy = dy / length, heading = Math.atan2(dy, dx);
    for (var i = 0; i < c.members; i++) {
      var elapsed = age - i * c.stagger, alpha = fade(elapsed, 0, c.slide, c.fade);
      if (!alpha) continue;
      var rank = Math.floor(i / c.columns), lane = (i % c.columns - (c.columns - 1) / 2) * c.lane;
      var stop = Math.min(c.stop + rank * c.spacing, length * c.maxStopFraction);
      var first = rank ? 0 : Math.min(c.spacing, length * c.firstFraction);
      var progress = ease(elapsed / c.slide), along = first + (length - stop - first) * progress;
      var side = lane * (1 - c.converge * progress) + (rank ? c.lane * c.rearOffset : 0);
      var x = a[0] + ux * along - uy * side, y = a[1] + uy * along + ux * side;
      var point = mix(start, boat, along / length);
      var ice = G.Geo.isLand(point[0], point[1]) || G.Geo.seaIce(point[0], point[1]);
      var size = c.size * (rank ? c.rearSize : 1);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(heading);
      ctx.globalAlpha *= alpha;
      ctx.strokeStyle = ice ? c.snow : c.wake;
      ctx.lineWidth = c.trailWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-size * .25, size * .12);
      ctx.quadraticCurveTo(-size * .5, size * .21, -size * .5 - c.trail, size * .32);
      ctx.moveTo(-size * .25, -size * .12);
      ctx.quadraticCurveTo(-size * .5, -size * .19, -size * .5 - c.trail, -size * .28);
      ctx.stroke();
      ctx.scale(1, ux < 0 ? -c.flatten : c.flatten);
      ctx.rotate(c.tilt);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }
  E.drawSea = function (ctx, toScreen, d, pos, lon, lat, t) {
    var here = [lon, lat], goal = [pos.lon, pos.lat], c = cfg().observed, owner = G.Game.state;
    if (owner !== seaOwner) { seaCues = {}; seaOwner = owner; }
    if (d.id === 'antpeople') { drawIcebirdFlock(ctx, toScreen, d, pos, here, t); return; }
    var zoom = seaZoom(toScreen, here);
    var row = seaCues[d.id], age = row ? t - row.born : 0;
    if (!row || age < 0 || age >= c.seconds || dist(row.goal, goal) > .01 || dist(here, row.here) > c.seaSpan * .6) {
      row = seaCues[d.id] = { born: t, here: here, goal: goal, zoom: zoom, plan: seaPlan(d, here, goal, zoom) };
      age = 0;
    } else if (Math.abs(zoom / row.zoom - 1) >= c.seaZoomStep) {
      // 지도만 확대할 때는 헤엄의 시계를 유지하며 화면에 들어오는 물길 길이만 다시 맞춘다.
      row.plan = seaPlan(d, row.here, row.goal, zoom);
      row.zoom = zoom;
    }
    if (!row.plan) return;
    if (G.MythEncounter && G.MythEncounter.has(d.id)) {
      var lair = along(row.plan.run, G.FX.mythEncounter.lead);
      if (!G.Geo.isLand(lair[0],lair[1])) {
        G.MythEncounter.draw(ctx,d.id,toScreen(lair[0],lair[1]),toScreen(lon,lat),age,zoom,false,true);
      }
      return;
    }
    var sea = G.FX.animalMotion.sea;
    var view = { toScreen: toScreen }, size = sea.size * (sea.scale[d.id] || 1);
    if (row.plan.pod) row.plan.pod.forEach(function (p, i) {
      var pair=sea.pods[d.id]===2, delay=(pair ? sea.delay : sea.surface.delay)*(i+1);
      if (age>delay) observed(ctx,view,d,p,age-delay,size*(pair ? sea.calf : .86-i*.046));
    });
    observed(ctx, view, d, row.plan, age, size);
  };

  E.drawSeaDragon = function (ctx, toScreen, d, pos, lon, lat, t) {
    var c = cfg(), here = [lon, lat], goal = [pos.lon, pos.lat], cycle = t % c.mirage.seconds;
    var relayed = cycle >= 2.65, age = cycle - (relayed ? 2.65 : 0);
    var framing = seaFraming(delta(here, goal), seaZoom(toScreen, here));
    var p = mix(here, goal, ((relayed ? .8 : .46) + ease(age / 2.05) * .13) * framing);
    if (G.Geo.isLand(p[0], p[1])) return;
    var view = { toScreen: toScreen }, alpha = fade(age, 0, 2.05, .53);
    drawAnimal(ctx, view, d, p, face(view, p, goal), t,
      { size: 73 * c.scale.dragon, alpha: .88 * alpha, shimmer: 1 - .72 * alpha, motion: 'swim', lift: 12 });
  };
  // 바다에서 찾는 펭귄도 물가 가까이 오면 해안의 바위와 뭍을 걸어 다닌다.
  E.drawPenguinShore = function (ctx, toScreen, d, pos, lon, lat, t) {
    if (!G.Birds || !G.Hydro || !G.Hydro.ready || G.Geo.dist(lon, lat, pos.lon, pos.lat) > 2.25) return false;
    var key = d.id + ':' + pos.lon + ':' + pos.lat;
    var paths = penguinShore[key] || (penguinShore[key] = Array.from({ length: 4 }, function (_, i) {
      var route = G.Birds.groundPath(pos, 'run', i, .64);
      return route.filter(function (p, j) { return clear(p, p) && (j === 0 || clear(route[j - 1], p)); });
    }));
    if (!paths.some(function (p) { return p.length > 1; })) return false;
    var view = { toScreen: toScreen }, age = t % 4.8;
    paths.forEach(function (points, i) {
      if (points.length < 2) return;
      var a = (age - i * .29), progress = unit(a / 2.73) * (points.length - 1);
      var j = Math.min(points.length - 2, Math.floor(progress)), start = points[j], end = points[j + 1];
      if (!clear(start, end)) return;
      drawAnimal(ctx, view, d, mix(start, end, progress - j), face(view, start, end), t + i * .2,
        { size: d.id === 'emperorpenguin' ? 59 : 45, alpha: fade(a, 0, 3.55, .44) * .92, motion: progress >= points.length - 1 ? 'idle' : 'run' });
    });
    return true;
  };

  /** 이미 결정된 습격이나 전투의 마지막 접근. 이 함수는 교전 여부를 결정하지 않는다. */
  E.prepareCharge = function (view, here, source, ids, t) {
    var c = cfg().charge, heading = source ? delta(here, source) : [1, .42];
    var angle = Math.atan2(heading[1], heading[0]), reach = c.reach / view.zoom;
    var charge = { born: t, until: t + c.seconds, party: here, animals: [] };
    for (var i = 0; i < (ids.length === 1 ? 1 : c.members); i++) {
      var id = ids[i % ids.length], d = G.DISC[id] || G.DISC[regionalArt[id]];
      if (!d || !G.AnimalTracking.is(d)) continue;
      var end = here, start, base = angle + (i === 0 ? 0 : i === 1 ? -.25 : .29);
      for (var j = 0; j < 12; j++) {
        var a = base + (j % 2 ? -1 : 1) * Math.ceil(j / 2) * .51;
        var len = reach * (1 - Math.floor(j / 4) * .22) * (1 - i * .08);
        start = [G.Geo.wrapLon(here[0] + Math.cos(a) * len), here[1] + Math.sin(a) * len];
        var finish = (c.finish + (i ? c.spread * .28 : 0)) / view.zoom;
        end = mix(here, start, Math.min(.6, finish / len));
        if (clear(start, end) && clear(end, here)) break;
      }
      if (j < 12) {
        var lion = d.id === 'lion' && charge.animals.some(function (a) { return a.d.id === 'lion'; });
        charge.animals.push({ d: d, a: start, b: end, i: i, pride: lion ? cfg().lionPride[1] : null });
      }
    }
    return charge.animals.length ? charge : null;
  };
  E.drawCharge = function (ctx, view, charge, t) {
    var elapsed = t - charge.born, c = cfg().charge;
    charge.animals.forEach(function (a) {
      var t = elapsed - a.i * .095, progress = unit((t - .12) / (c.seconds - .27)),
          p = along(a, Math.pow(progress, 1.68)), leap = ease((progress - .65) / .35);
      drawAnimal(ctx, view, a.d, p, face(view, p, charge.party), t,
        { size: c.size * (1 + progress * .27 - a.i * .11) * (cfg().scale[a.d.id] || 1), alpha: ease(t / .17),
          motion: progress > .63 ? 'charge' : progress > 0 ? 'run' : 'idle', lift: leap * 14, lean: leap * .085,
          pride: a.pride, trackKey: 'charge:' + a.i, native: true });
    });
  };

  /** 도시에서 발견한 반려동물이 제독 쪽으로 와 반기는 짧은 장면. */
  E.welcomeCity = async function (d) {
    var kind = E.petGroup(d), stage = document.getElementById('stage'), ui = document.getElementById('ui');
    if (!kind || !G.AnimalTracking.is(d) || !stage || !ui || G.Game.sceneName !== 'city') return;
    var loc = G.Game.state.loc;
    if (!loc) return;
    await G.AnimalTracking.preload(d);
    if (G.Game.sceneName !== 'city' || G.Game.state.loc !== loc || !art(d)) return;
    var c = cfg().pet, city = loc.city;
    var anchor = G.Town && G.Town.welcomeAnchor(), direction = 1;
    if (anchor && (anchor[0] > G.Viewport.width - c.reach - c.near || (anchor[0] > c.reach + c.near && anchor[2] < 0))) direction = -1;
    var canvas = document.createElement('canvas'), size = 540, height = 260;
    canvas.width = size; canvas.height = height;
    canvas.className = 'pet-welcome';
    canvas.style.cssText = 'position:absolute;pointer-events:none;width:540px;height:260px';
    stage.insertBefore(canvas, ui);
    var ctx = canvas.getContext('2d'), start = performance.now();
    var view = { toScreen: function (x, y) { return [x, y]; } };
    return new Promise(function (resolve) {
      function tick() {
        var age = (performance.now() - start) / 1000;
        if (age >= c.welcome || G.Game.sceneName !== 'city' || !G.Game.state.loc || G.Game.state.loc.city !== city || !canvas.isConnected) {
          canvas.remove(); resolve(); return;
        }
        var at = G.Town && G.Town.welcomeAnchor();
        var x = at ? at[0] : G.Viewport.cx, y = at ? at[1] - c.streetDepth : G.Viewport.height * 740 / 900;
        canvas.style.left = (x - size / 2) + 'px'; canvas.style.top = (y - height + 22) + 'px';
        var arrive = kind === 'dog' ? 1.03 : kind === 'cat' ? 1.36 : .96;
        var u = ease(age / arrive), greet = age > arrive, pose = petPose(kind, age, greet, u > .57);
        var side = direction * (c.near + (1 - u) * c.reach), nod = greet ? Math.sin((age - arrive) * 9) : 0;
        pose.size = c.size; pose.alpha = fade(age, 0, c.welcome, .25);
        ctx.clearRect(0, 0, size, height);
        drawAnimal(ctx, view, d, [size / 2 + side - nod * direction * 5, height - 18 - (1 - u) * 13],
          { dir: -direction, width: kind === 'cat' && greet ? .92 : 1 }, age, pose);
        setTimeout(tick, 28);
      }
      tick();
    });
  };
})(window.G = window.G || {});
