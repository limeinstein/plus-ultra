/* 기존 동물 원화의 발·몸통·꼬리를 잇는 보행과 땅에 남는 발자국. */
(function (G) {
  'use strict';
  var A = G.AnimalStride = {}, tau = Math.PI * 2, frames = new Map();
  function cfg() { return G.FX.animalStride; }
  function unit(v) { return Math.max(0, Math.min(1, v)); }
  function frac(v) { return v - Math.floor(v); }
  function lerp(a, b, v) { return a + (b - a) * v; }
  function smooth(v) { v = unit(v); return v * v * (3 - 2 * v); }
  A.sprints = function (d) { return cfg().sprint.species.indexOf(d.id) >= 0; };

  function appearance(d, opt, h) {
    var trait = G.FX.animalEncounter.sexes[d.id], female = opt.sex === 'female', p = opt.pride;
    var look = { key: opt.sex || '', filter: 'none', top: -1, stride: 1, tail: 0, cub: false };
    if (p && p.role !== 'male') {
      look.key = p.role + p.lane; look.filter = p.filter;
      look.cub = /Cub$/.test(p.role);
      look.stride = look.cub ? .68 : .91;
    } else if (female) {
      if (trait === 'antlers' || trait === 'horns' || trait === 'winterAntlers') {
        look.top = -h * (trait === 'winterAntlers' ? .84 : (cfg().antlerLine[d.id] || .73));
      }
      if (trait === 'runner') look.filter = 'brightness(1.25) sepia(.69) saturate(.79)';
      if (trait === 'primate') look.filter = 'brightness(.88) saturate(.60)';
      if (trait === 'marsupial') look.filter = 'saturate(.62) brightness(1.10)';
      if (trait === 'plumage') {
        look.filter = 'sepia(.92) saturate(.71) brightness(.89)';
        look.tail = (d.id === 'mallard' ? .07 : .21);
        if (d.id === 'turkey' || d.id === 'paradise') look.top = -h * .80;
      }
      if (trait === 'tusks') look.filter = 'brightness(1.10) saturate(.78)';
    }
    return look;
  }
  function style(d, opt, profile) {
    var c = cfg(), kind = profile.kind, id = d.id;
    var m = G.FX.animalMotion, name = G.AnimalMotion.kind(d, opt.motion);
    if (G.AnimalMotion.originalFlight(d)) {
      if (opt.motion === 'fly') return { name: 'wing', hz: opt.pet ? c.wings.flapHz : 1.55, feet: [] };
      if (G.FX.animalEncounter.plumage[id]) {
        return { name: 'bird', hz: c.bird.hz, step: c.bird, feet: [-.025, .155], phases: [0, .5] };
      }
    }
    if (opt.motion === 'fly' || opt.motion === 'swim' || opt.motion === 'climb') {
      var rhythm = m.air[name] || m.water[name] || m.canopy;
      return { name: name, hz: rhythm[0], shape: rhythm[1], feet: [] };
    }
    if (name === 'frog') return { name: name, hz: m.frog[0], feet: [-.11, .15] };
    if (name === 'snake') return { name: name, hz: m.snake[0], shape: m.snake[1], feet: [] };
    if (kind === 'hop') return { name: 'hop', hz: c.hop.hz, feet: [.025, .125] };
    var moving = opt.motion === 'run' || opt.motion === 'charge';
    var source = opt.pride && opt.pride.role !== 'male' ? 'puma' : id;
    var paws = c.paws[source], observed = name === 'canopy' ? 'primate' : name;
    if (name === 'horse' && !moving) observed = 'horseWalk';
    if (name === 'bound' && !moving) observed = 'lowWalk';
    if (name === 'bear' && moving) observed = 'bearRun';
    if (name === 'heavyTrot' && !moving) observed = 'weight';
    var numbers = m.steps[observed], step;
    if (numbers) {
      step = { hz: numbers[0], contact: numbers[1], reach: numbers[2], swing: numbers[3], phases: numbers[4], arch: numbers[5] };
      var footRows = numbers[4].length === 2 ? [-.06, .10] :
        numbers[4].length === 6 ? [-.30, -.03, .12, .29, -.19, .02] : [-.27, .16, -.16, .29];
      return { name: observed, hz: step.hz, step: step, feet: paws || footRows, phases: step.phases };
    }
    if (name === 'waddle') return { name: name, hz: c.waddle.hz, step: c.waddle, feet: paws || [-.08, .075], phases: [0, .5] };
    name = moving ? (A.sprints(d) ? 'sprint' : kind === 'cat' ? 'gallop' : kind === 'dog' ? 'trot' : 'lope') : 'walk';
    step = c[name];
    var feet = name === 'sprint' ? step.paws[id] : paws || [-.27, .16, -.16, .29];
    return { name: name, hz: step.hz, step: step, feet: feet, phases: step.phases };
  }
  function swing(step, phase) {
    var p = frac(phase);
    if (p < step.contact) return [step.reach * (1 - 2 * p / step.contact), 0];
    var u = (p - step.contact) / (1 - step.contact);
    return [-step.reach * Math.cos(Math.PI * u), -step.swing * Math.sin(Math.PI * u)];
  }
  function sprintLift(c, phase) {
    return c.air.reduce(function (sum, flight) {
      var u = frac(phase - flight[0]) / flight[1];
      return sum + (u < 1 ? Math.sin(u * Math.PI) * flight[2] : 0);
    }, 0);
  }
  A.sprintLift = function (t) {
    var c = cfg().sprint;
    return sprintLift(c, Math.floor(frac(t * c.hz) * c.frames) / c.frames);
  };
  // 배 밑에서 앞발과 뒷발이 엇갈려도 원래 다리 그림은 서로 늘여 붙이지 않는다.
  function sprintPose(art, kind, phase) {
    var h = 2 * (art.bottom - .5), c = kind.step, paws = kind.feet;
    var seam = [(paws[1] + paws[2]) * .5, -h * c.split];
    var steps = kind.phases.map(function (p) { return swing(c, phase + p); });
    var extension = Math.cos((phase - .43) * tau), gathered = (1 - extension) / 2;
    var lift = sprintLift(c, phase), tailBeat = Math.sin((phase - .18 - c.tail.lag) * tau);
    function deform(x, y, side) {
      var legs = smooth((y + h * .55) / (h * .55));
      var front = smooth((x - seam[0] + .12) / .24);
      if (side != null) front = lerp(front, side, smooth((y - seam[1]) / (-seam[1] * .81)));
      var upper = smooth(-y / (h * .42));
      var spine = (1 - smooth(Math.abs(x + .11) / .34)) * upper;
      var rear = unit((x - paws[0]) / (paws[2] - paws[0])), fore = unit((x - paws[1]) / (paws[3] - paws[1]));
      function step(axis) {
        var hind = lerp(steps[0][axis], steps[2][axis], lerp(.5, rear, .54));
        var lead = lerp(steps[1][axis], steps[3][axis], lerp(.5, fore, .54));
        return lerp(hind, lead, front);
      }
      var torso = Math.max(-.27, Math.min(x, .26)), head = smooth((x - .19) / .24) * upper;
      var hip = smooth((-x - .025) / .26) * upper;
      var tail = smooth((-x + paws[0] - .028) / (.44 + paws[0] - .028));
      var stride = legs * (1 - tail), bend = 4 * legs * (1 - legs) * (1 - tail) * gathered * c.knee;
      var trailing = (-h * .47 - y) * c.tail.follow - c.tail.rise * (.48 + .52 * tailBeat);
      return [x + torso * extension * c.stretch + stride * step(0) * .96 + bend * (1 - front * 2) +
          head * c.head[0] - tail * c.tail.reach * (.7 + .3 * gathered),
        y - lift - spine * gathered * c.arch - hip * c.hips * (.30 + .70 * gathered) +
          head * c.head[1] + stride * step(1) * .88 + tail * trailing];
    }
    deform.seam = seam;
    return deform;
  }
  function swimming(art, kind, phase) {
    var name = kind.name, v = phase * tau, c = G.FX.animalMotion.water[name];
    var a = c[1], mid = .5 - art.bottom;
    return function (x, y) {
      var depth = y - mid, tail = smooth((.14 - x) / .61), dx = 0, dy = 0;
      if (name === 'ribbon' || name === 'fish' || name === 'fluke') {
        var ripple = Math.sin(v + x * (name === 'ribbon' ? 14 : 6));
        dy = a * ripple * (name === 'ribbon' ? .52 + .48 * tail : Math.pow(tail, name === 'fish' ? 2.2 : 1.35));
        if (name === 'fluke') dx = tail * .053 * Math.cos(v - tail);
      } else if (name === 'seahorse') {
        dx = smooth((depth + .09) / .42) * a * .43 * Math.sin(v + depth * 8);
        dy = smooth((-x + .08) / .34) * a * .32 * Math.cos(v);
      } else if (name === 'anchored' || name === 'float') {
        dy = name === 'anchored' ? Math.max(0, -depth) * .018 * Math.sin(v) : a * Math.sin(v + depth * 12) * Math.max(0, depth + .12);
        dx = name === 'float' ? Math.max(0, depth) * a * 2 * Math.sin(v - depth * 8) : 0;
      } else if (name === 'jet' || name === 'octopus' || name === 'jelly') {
        var squeeze = .5 + .5 * Math.sin(v), edge = smooth((y - mid + .09) / .43);
        dx = x * a * (name === 'jet' ? -1.65 : 1.9) * squeeze;
        dy = depth * a * .67 * Math.cos(v) + edge * a * .28 * Math.sin(v + x * 15);
        if (name === 'octopus') dx += edge * a * .42 * Math.sin(v + x * 12);
      } else {
        var fin = name === 'ray' ? smooth(Math.abs(depth) / .37) : smooth((depth + .06) / .40);
        var stroke = Math.sin(v + (name === 'paddle' ? x * 12 : x * 5));
        dx = fin * a * .77 * stroke;
        dy = fin * a * Math.cos(v + x * 5) * (name === 'waterWalk' ? .28 : 1);
        if (name === 'seal') dy += tail * a * .58 * Math.sin(v - .81);
      }
      return [x + dx, y + dy];
    };
  }
  function pose(art, opt, kind, phase, look) {
    if (kind.name === 'sprint') return sprintPose(art, kind, phase);
    if (opt.motion === 'swim') return swimming(art, kind, phase);
    var h = 2 * (art.bottom - .5), idle = opt.motion === 'idle';
    var step = kind.step, beats = kind.name, feline = beats === 'gallop';
    var wave = Math.sin(phase * tau), arch = Math.cos((phase - .19) * tau);
    var limb = !idle && step ? kind.feet.map(function (_, i) { return swing(step, phase + kind.phases[i]); }) : [];
    var stride = look.stride * (feline ? .61 : .52);
    var frog = G.FX.animalMotion.frog, hop = !idle && (beats === 'hop' || beats === 'frog');
    var inAir = hop ? unit(phase / (beats === 'frog' ? frog[1] : cfg().hop.air)) : 0;
    var lift = hop ? Math.sin(inAir * Math.PI) * (beats === 'frog' ? frog[2] : cfg().hop.long * .76) : 0;
    if (!idle && step && /^(horse|bound|giraffe|bearRun)$/.test(beats)) {
      var crest = beats === 'horse' ? .80 : .51;
      lift += step.arch * .8 * Math.pow(Math.max(0, Math.cos((phase - crest) * tau)), 2);
    }
    var tucks = hop ? Math.sin(inAir * tau) : 0;
    var chest = !idle && step ? (step.arch || .009) * (feline ? .64 : .39) * arch : 0;
    var flex = !idle && step ? (step.stretch || .016) * (feline ? .58 : .30) * arch : 0;
    var tail = (cfg().tail[opt.pet] || cfg().tail.wild).shape;
    return function (x, y) {
      var low = smooth((y + h * .39) / Math.max(.14, h * .39)), front = smooth((x + .04) / .52);
      var mid = smooth(-y / Math.max(.2, h * .42)), back = smooth((-x - .17) / .28);
      var dx = x * flex, dy = chest * mid - lift;
      if (limb.length && low) {
        var sum = 0, sx = 0, sy = 0;
        kind.feet.forEach(function (f, i) {
          var proximity = Math.max(0, 1 - Math.abs(x - f) / cfg().footBlend);
          var weight = proximity * proximity;
          sum += weight; sx += limb[i][0] * weight; sy += limb[i][1] * weight;
        });
        dx += low * stride * sx / Math.max(.44, sum);
        dy += low * stride * sy / Math.max(.44, sum);
      }
      if (beats === 'snake') dy += kind.shape * Math.sin(phase * tau + x * 13);
      if (beats === 'waddle' && !idle) { dx += mid * wave * .018; dy += low * x * wave * .08; }
      if (beats === 'dodo' && !idle) { dx += front * mid * wave * .027; dy += front * mid * arch * .012; }
      if (beats === 'inch' && !idle) { dx += x * arch * .13; dy -= smooth((.40 - Math.abs(x)) / .40) * Math.max(0, wave) * .057; }
      if (beats === 'giraffe' || beats === 'ostrich') dy += front * mid * arch * .016;
      if (beats === 'lowWalk' || beats === 'crawl' || beats === 'scuttle') dx += low * x * wave * .062;
      if (beats === 'canopy') {
        var reach = mid * smooth((x + .17) / .47);
        dx += reach * arch * kind.shape;
        dy -= reach * (wave * .5 + .5) * kind.shape;
        dy += low * (wave * .054 + x * arch * .11);
      }
      if (hop) { dx += low * tucks * .071; dy -= low * Math.max(0, tucks) * .026; dy -= (x + .09) * tucks * .039; }
      if (beats === 'wing') {
        var feathers = smooth((-x + .16) / .52) * smooth((y + h * .80) / Math.max(.19, h * .66));
        dx += feathers * wave * .015;
        dy += feathers * wave * (opt.pet ? cfg().wings.shape : .047);
      } else if (opt.motion === 'fly') {
        var feathers = smooth((-x + .16) / .52) * smooth((y + h * .80) / Math.max(.19, h * .66));
        if (beats === 'butterfly' || beats === 'buzz') feathers = smooth(Math.abs(x) / .43);
        dx += feathers * x * arch * kind.shape;
        dy += feathers * wave * kind.shape;
      } else {
        var raisedTail = back * smooth((-y - h * .21) / Math.max(.08, h * .24));
        dx += raisedTail * wave * tail * .53;
        dy += raisedTail * wave * tail;
      }
      dx += look.tail * back * back;
      if (look.cub) {
        dx += front * .049;
        dy -= front * mid * .045;
        dy += low * -y * .28;
      }
      return [x + dx, y + dy];
    };
  }
  function plain(ctx, art) {
    ctx.save(); ctx.scale(art.dir, 1);
    ctx.drawImage(art.image, -.5, -art.bottom, 1, 1); ctx.restore();
  }
  function triangle(ctx, art, x, y, w, h, a, b, c, flip) {
    var u = flip ? -w : w, v = flip ? -h : h;
    var px = flip ? x + w : x, py = flip ? y + h : y;
    var xx = (b[0] - a[0]) / u, xy = (b[1] - a[1]) / u, yx = (c[0] - a[0]) / v, yy = (c[1] - a[1]) / v;
    ctx.save();
    ctx.transform(xx, xy, yx, yy, a[0] - xx * px - yx * py, a[1] - xy * px - yy * py);
    // 같은 원화를 잇는 삼각형 경계를 살짝 겹쳐 투명한 금이 보이지 않게 한다.
    var pad = .004, sign = flip ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(px - sign * pad, py - sign * pad);
    ctx.lineTo(px + u + sign * pad * 2, py - sign * pad);
    ctx.lineTo(px - sign * pad, py + v + sign * pad * 2); ctx.closePath(); ctx.clip();
    plain(ctx, art); ctx.restore();
  }
  function renderFrame(art, deform, look) {
    var seam = deform.seam, padding = seam ? 1.48 : 1.36;
    var cv = document.createElement('canvas'), n = Math.round(art.image.width * padding), width = n / padding;
    cv.width = cv.height = n;
    var ctx = cv.getContext('2d'), originX = n * .5, originY = n * .76;
    ctx.setTransform(width, 0, 0, width, originX, originY);
    var bottom = 1 - art.bottom, top = Math.max(-art.bottom, look.top), h = 2 * (art.bottom - .5);
    var ys = [top, -.67 * h, -.39 * h, -.16 * h, 0, bottom].filter(function (y, i) {
      return i === 0 || y > top + .002;
    });
    var xs = cfg().columns;
    if (seam) {
      xs = xs.filter(function (x) { return Math.abs(x - seam[0]) > .015; }).concat(seam[0]).sort(function (a, b) { return a - b; });
      ys.push(seam[1]); ys.sort(function (a, b) { return a - b; });
    }
    function vertices(side, regular) {
      return ys.map(function (y, j) {
        if (regular && y <= seam[1]) return regular[j];
        return xs.map(function (x) { return deform(x, y, side); });
      });
    }
    var regular = vertices(null), rear = seam ? vertices(0, regular) : regular, front = seam ? vertices(1, regular) : regular;
    if (look.filter !== 'none') ctx.filter = look.filter;
    for (var j = 0; j < ys.length - 1; j++) {
      var y = ys[j], y2 = ys[j + 1], span = y2 - y;
      for (var i = 0; i < xs.length - 1; i++) {
        var x = xs[i], x2 = xs[i + 1], w = x2 - x;
        var grid = seam && y >= seam[1] ? (x < seam[0] ? rear : front) : regular;
        var row = grid[j], next = grid[j + 1];
        triangle(ctx, art, x, y, w, span, row[i], row[i + 1], next[i], false);
        triangle(ctx, art, x, y, w, span, next[i + 1], next[i], row[i + 1], true);
      }
    }
    return { canvas: cv, size: n / width, left: -originX / width, top: -originY / width };
  }
  function greeting(ctx, d, t, opt, height) {
    var dog = opt.pet === 'dog', guide = cfg().face[d.id];
    if (!guide || !opt.greet || !dog) return;
    var open = .5 + .5 * Math.sin(t * tau * cfg().mouth.dogHz);
    if (open < .37) return;
    var x = guide[0] - .011, y = -height * guide[1] + .012;
    ctx.strokeStyle = '#b5776b'; ctx.lineWidth = .011 + .007 * open; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + .009, y + .012, x - .011, y + .023 * open); ctx.stroke();
  }
  function recordFeet(opt, kind, cycle, fold, phase) {
    if (!opt.foot || opt.motion === 'idle') return;
    if (kind.name === 'snake') {
      opt.foot(0, Math.floor((cycle + phase) * 12), -.29, fold(-.29, 0)[1]);
      return;
    }
    if (!kind.feet.length) return;
    if (kind.name === 'hop' && phase < cfg().hop.air) return;
    if (kind.name === 'frog' && phase < G.FX.animalMotion.frog[1]) return;
    kind.feet.forEach(function (x, i) {
      var step = cycle + phase + (kind.phases ? kind.phases[i] : 0);
      if (kind.step && frac(step) >= kind.step.contact) return;
      var foot = fold(x, i % 2 ? 0 : -.018, kind.name === 'sprint' ? i % 2 : null);
      opt.foot(i, Math.floor(step), foot[0], foot[1]);
    });
  }
  A.birdFeet = function (d, t, opt) {
    var kind = style(d, opt, G.AnimalTracking.profile(d)), time = t * kind.hz;
    recordFeet(opt, kind, Math.floor(time), function (x, y) { return [x, y]; }, frac(time));
  };
  A.draw = function (ctx, d, art, t, opt) {
    if (!art) return false;
    var profile = G.AnimalTracking.profile(d);
    var idle = opt.motion === 'idle', h = 2 * (art.bottom - .5), look = appearance(d, opt, h);
    var kind = style(d, opt, profile);
    if (art.feet && G.Wildlife.walk(ctx, art, t, opt, kind)) {
      greeting(ctx, d, t, opt, h);
      return true;
    }
    if (idle && !opt.pet && look.filter === 'none' && !look.cub && look.top === -1) {
      plain(ctx, art);
      return true;
    }
    var tail = opt.pet && cfg().tail[opt.pet];
    var hz = idle ? (tail ? tail.hz : 1.15) : kind.hz;
    var cycle = t * hz, count = kind.step && kind.step.frames || cfg().frames;
    var index = Math.floor(frac(cycle) * count), phase = index / count;
    var deform = pose(art, opt, kind, phase, look);
    var key = d.id + ':' + look.key + ':' + (opt.pet || '') + ':' + opt.motion + ':' + kind.name + ':' + index;
    var cache = frames.get(art.image);
    if (cache) frames.delete(art.image);
    else cache = new Map();
    frames.set(art.image, cache);
    if (frames.size > cfg().cacheSpecies) frames.delete(frames.keys().next().value);
    var frame = cache.get(key);
    if (!frame) {
      frame = renderFrame(art, deform, look);
      cache.set(key, frame);
    }
    ctx.drawImage(frame.canvas, frame.left, frame.top, frame.size, frame.size);
    greeting(ctx, d, t, opt, h);
    recordFeet(opt, kind, Math.floor(cycle), deform, phase);
    return true;
  };
  A.trackKind = function (d) {
    var k = G.AnimalTracking.profile(d).kind;
    if (k === 'hoof') return 'hoof';
    if (k === 'split' || k === 'camel') return 'split';
    if (k === 'cat' || k === 'bear') return 'pad';
    if (k === 'dog') return 'claw';
    if (k === 'snake') return 'serpent';
    if (k === 'hop') return 'long';
    if (k === 'web') return 'web';
    if (k === 'ostrich' || k === 'bird' || k === 'raptor') return 'talon';
    if (k === 'elephant' || k === 'rhino' || k === 'hippo') return 'heavy';
    return 'small';
  };
  function toeImpression(ctx, x, y, angle, long, wide) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.moveTo(-wide * .85, long * .25);
    ctx.bezierCurveTo(-wide, -long * .39, -wide * .33, -long * .66, 0, -long * .58);
    ctx.bezierCurveTo(wide * .68, -long * .52, wide, -long * .05, wide * .61, long * .30);
    ctx.quadraticCurveTo(wide * .05, long * .66, -wide * .85, long * .25);
    ctx.closePath(); ctx.restore();
  }
  A.print = function (ctx, kind) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (kind === 'hoof') {
      // 말의 단단한 바깥 테두리와 가운데 비어 있는 발굽 바닥.
      ctx.moveTo(-.4, .39); ctx.bezierCurveTo(-.62, -.08, -.51, -.52, -.098, -.64);
      ctx.bezierCurveTo(.42, -.69, .64, -.20, .46, .37); ctx.lineTo(.235, .43);
      ctx.bezierCurveTo(.31, .14, .29, -.20, .133, -.28); ctx.quadraticCurveTo(-.04, -.43, -.19, -.229);
      ctx.bezierCurveTo(-.31, -.05, -.278, .19, -.187, .44); ctx.closePath(); ctx.fill();
    } else if (kind === 'split') {
      for (var s = -1; s <= 1; s += 2) {
        ctx.moveTo(.09 * s, .38); ctx.bezierCurveTo(.48 * s, .48, .48 * s, -.07, .19 * s, -.61);
        ctx.bezierCurveTo(.02 * s, -.48, .058 * s, -.21, .067 * s, .04); ctx.closePath();
      }
      ctx.fill();
    } else if (kind === 'pad' || kind === 'claw') {
      var narrow = kind === 'claw' ? .87 : 1;
      ctx.moveTo(-.38 * narrow, .31); ctx.quadraticCurveTo(-.395 * narrow, .17, -.208 * narrow, .103);
      ctx.bezierCurveTo(-.06 * narrow, -.115, .043 * narrow, -.115, .231 * narrow, .105);
      ctx.bezierCurveTo(.455 * narrow, .20, .408 * narrow, .50, .198 * narrow, .46);
      ctx.quadraticCurveTo(.113 * narrow, .36, .035 * narrow, .476);
      ctx.quadraticCurveTo(-.056 * narrow, .531, -.146 * narrow, .452);
      ctx.quadraticCurveTo(-.309 * narrow, .501, -.38 * narrow, .31); ctx.closePath();
      [-.40, -.165, .082, .341].forEach(function (x, i) {
        toeImpression(ctx, x * narrow, i === 0 || i === 3 ? -.18 : -.362, x * .63, .32, .103);
        if (kind === 'claw') {
          var tip = i === 0 || i === 3 ? -.421 : -.612;
          ctx.moveTo(x * .98 - .022, tip + .058); ctx.lineTo(x * .98 + .022, tip + .05);
          ctx.lineTo(x * 1.04, tip - .04); ctx.closePath();
        }
      });
      ctx.fill();
    } else if (kind === 'serpent') {
      ctx.moveTo(-.24, .59); ctx.bezierCurveTo(-.42, .14, .381, -.078, .223, -.62);
      ctx.bezierCurveTo(.54, -.096, -.216, .196, -.143, .55); ctx.closePath(); ctx.fill();
      ctx.lineWidth = .042; ctx.beginPath(); ctx.moveTo(-.291, .409); ctx.bezierCurveTo(-.127, .128, .492, -.141, .297, -.57); ctx.stroke();
    } else if (kind === 'talon' || kind === 'web') {
      if (kind === 'web') {
        ctx.moveTo(-.06, .43); ctx.quadraticCurveTo(-.16, .08, -.47, -.39);
        ctx.quadraticCurveTo(-.19, -.31, -.05, -.54); ctx.quadraticCurveTo(.119, -.32, .392, -.399);
        ctx.quadraticCurveTo(.185, .116, .03, .416); ctx.fill();
      }
      ctx.lineWidth = .083;
      ctx.beginPath(); ctx.moveTo(-.115, .53); ctx.quadraticCurveTo(-.031, .258, .006, .067);
      ctx.quadraticCurveTo(-.207, -.13, -.435, -.35);
      ctx.moveTo(.006, .067); ctx.quadraticCurveTo(.005, -.28, -.04, -.61);
      ctx.moveTo(.006, .067); ctx.quadraticCurveTo(.217, -.18, .386, -.329); ctx.stroke();
    } else if (kind === 'heavy') {
      ctx.moveTo(-.404, .257); ctx.lineTo(-.492, -.17); ctx.quadraticCurveTo(-.43, -.46, -.331, -.36);
      ctx.quadraticCurveTo(-.23, -.6, -.10, -.463); ctx.quadraticCurveTo(.068, -.67, .188, -.439);
      ctx.quadraticCurveTo(.338, -.521, .421, -.291); ctx.lineTo(.46, .083);
      ctx.quadraticCurveTo(.393, .441, .104, .454); ctx.quadraticCurveTo(-.128, .55, -.404, .257); ctx.fill();
    } else {
      // 앞이 가늘게 갈라지는 작은 짐승 또는 긴 뒷발로 내딛은 도약 자국.
      var long = kind === 'long' ? 1.24 : .86;
      ctx.save(); ctx.scale(kind === 'long' ? .78 : .94, long);
      ctx.moveTo(-.27, .302); ctx.lineTo(-.28, .103); ctx.quadraticCurveTo(-.197, -.036, -.09, -.151);
      ctx.quadraticCurveTo(.065, -.124, .21, .064); ctx.lineTo(.23, .192);
      ctx.lineTo(.09, .381); ctx.quadraticCurveTo(-.061, .513, -.27, .302); ctx.fill();
      ctx.beginPath(); ctx.lineWidth = kind === 'long' ? .077 : .068;
      [-.31, -.12, .083, .258].forEach(function (x, i) {
        var reach = i === 1 || i === 2 ? -.57 : -.441;
        ctx.moveTo(x * .56, -.025); ctx.quadraticCurveTo(x * .8, -.28, x, reach);
      });
      ctx.stroke(); ctx.restore();
    }
  };
})(window.G = window.G || {});
