/* 물보라와 항적 (G.SeaFX) — 모든 함선이 물을 밀어내는 모습.
   · 항적(trail): 배가 실제로 지나간 자리(선미)를 일정한 거리마다 기록한다. 점마다 그때의 선수 방향·속력·선회·옆 미끄러짐을 담아,
                  선회해도 지나온 항적은 제자리에 남는다. 그릴 때 나이만큼 옆으로 퍼지고(선미 V자 파문 = 켈빈 파) 옅어지며 끊어진다.
                  가운데는 거품 섞인 물길, 선회 때는 바깥쪽이 두껍다.
   · 입자(parts): 선수 물보라(좌우로 갈라져 튀는 짧은 물보라), 선측 물살(선체 옆에 생겨 제자리에 남아 뒤로 흐르는 것처럼 보이는 접촉 포말),
                  선미 거품, 선회 물보라(선체가 옆으로 밀리는 쪽). 이동 거리로 만들어 장면 수·배속과 상관없이 같은 양이 생긴다.
   · 선수 파도·선측 물줄기는 선체에 붙여 그린다 (속력에 비례).
   크기는 선체 길이·폭 기준(항해 ° / 해전 px), 수명은 실제 초. 조정값은 G.FX.wake / G.FX.spray. */
(function (G) {
  'use strict';
  var FXS = {};
  G.SeaFX = FXS;
  function W() { return (G.FX && G.FX.wake) || { spacing: 0.012, life: 3, spread: 0.31, foamWidth: 0.34, foamGrow: 0.82, alpha: 0.72, bubbles: 0.7, maxPoints: 420 }; }
  function SP() { return (G.FX && G.FX.spray) || { bow: 1.08, side: 0.72, stern: 0.72, turn: 0.94, maxParticles: 700, size: 0.84 }; }
  function wrap(d) { d = (d + 180) % 360; if (d < 0) d += 360; return d - 180; }
  var seedN = 1;
  function rnd() { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; }

  /** cfg (선택): 해전에서 단위를 바꿔 쓴다 — {spacing(세상 단위), life(실제 초), maxPoints, kz(퍼짐 배율, 없으면 배 그림 크기로)} */
  FXS.create = function (cfg) { return { trail: [], parts: [], et: 0, acc: { bow: 0, side: 0, stern: 0, turn: 0 }, rest: 0, flow: rnd(), cfg: cfg || null, ref: 1.1 }; };
  function WF(F) { var w = W(); if (!F.cfg) return w; var o = {}, k; for (k in w) o[k] = w[k]; for (k in F.cfg) o[k] = F.cfg[k]; return o; }
  FXS.fade = function (age, cfg) {
    var w = cfg || W(), hold = w.hold == null ? 1 : w.hold;
    var v = Math.max(0, Math.min(1, (age - hold) / Math.max(0.01, w.life - hold)));
    return 1 - v * v * (3 - 2 * v);
  };
  FXS.profile = function (type) {
    var sh = G.SHIP && G.SHIP[type] || {}, hull = sh.hull || 'west';
    var kind = sh.oar || (sh.traits || []).indexOf('oar') >= 0 ? 'oared' : sh.cap >= 550 ? 'heavy' : /junk|jong|turtle|jp|kr|panok|atake/.test(hull) ? 'broad' : hull === 'dhow' || sh.spd >= 1.4 ? 'slender' : 'light';
    return W().profiles[kind];
  };
  /** 실제 소유 선박의 이동으로만 발생. 카메라·배율·대열 보간은 새 물길을 만들지 않는다. */
  FXS.follow = function (F, o, g) {
    F.voyage = true;
    var prev = F.observed; F.profile = FXS.profile(g.type);
    if (prev && prev.time === o.time) return;
    F.observed = { x: o.baseX, y: o.baseY, time: o.time, len: g.len, h: o.h };
    var dx = prev ? wrap(o.baseX - prev.x) : 0, dy = prev ? o.baseY - prev.y : 0, d = Math.hypot(dx, dy);
    F.last = F.last || {}; F.last.sr = 0;
    if (!prev || o.time <= prev.time || d < 1e-8 || d > Math.max(2, g.len * 4)) return;
    if (Math.abs(g.len / prev.len - 1) > 0.08) { F.trail.length = 0; F.parts.length = 0; F.rest = 0; return; }
    // 빠른 배속에서도 오래된 점을 1초 전에 밀어내지 않도록 표본 간격을 조절한다.
    var rate=d/Math.max(.001,o.time-prev.time),w=W();F.cfg=F.cfg||{};
    F.cfg.spacing=Math.max(w.spacing,g.len*w.sea.stride,rate*w.life/(w.maxPoints*.8));
    F.rate=rate/g.len;
    F.emissionScale=Math.min(1,w.shipParticles/(w.life*60*rate/g.len));
    var speed = Math.max(0, o.speed), vx = dx / d * speed, vy = dy / d * speed;
    FXS.step(F, { x0: o.x - dx, y0: o.y - dy, x: o.x, y: o.y, h: o.h, hullH: o.hullH,
      course: Math.atan2(dy, dx), vx: vx, vy: vy,
      lat: -Math.sin(o.h) * vx + Math.cos(o.h) * vy, turn: Math.atan2(Math.sin(o.h-prev.h),Math.cos(o.h-prev.h)) / Math.max(.016,o.time-prev.time) }, g);
  };

  function spawn(F, x, y, vx, vy, life, s0, s1, a0, kind) {
    var P = F.parts, max = W().shipParticles || SP().maxParticles;
    if (P.length >= max) P.shift();
    P.push({ x: x, y: y, vx: vx, vy: vy, angle: Math.atan2(-vy,vx), seed: rnd(), age: 0, life: 1 + life * 2, s0: s0, s1: s1, a0: a0, k: kind });
  }

  /** 한 걸음 움직였을 때: o = {x0,y0 → x,y, h (선수 rad), vx,vy (°/d), lat (선체 기준 옆 속도, +왼쪽), fwd, turn (rad/d), days}, g = {len, wid, ref} */
  FXS.step = function (F, o, g) {
    var Wk = WF(F), S = SP();
    F.ref = g.ref; F.profile = FXS.profile(g.type || F.type); F.type = g.type || F.type;
    var profile = F.profile, dx = Wk.kz === 1 ? o.x - o.x0 : wrap(o.x - o.x0), dy = o.y - o.y0, dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= 0) return;
    var sp = Math.sqrt(o.vx * o.vx + o.vy * o.vy), sr = Math.min(1.5, sp / g.ref);
    var hx = Math.cos(o.h), hy = Math.sin(o.h), px = -hy, py = hx;
    var track = o.course == null ? o.h : o.course, cx = Math.cos(track), cy = Math.sin(track);
    var hull = o.hullH == null ? o.h : o.hullH, bxDir = Math.cos(hull), byDir = Math.sin(hull);
    var L = g.len, Wd = g.wid, hullLength = L * (g.squash == null ? 1 : g.squash), tilt = F.tilt || 1;
    var slip = Math.min(1.2, Math.abs(o.lat) / g.ref * 2.2);          // 옆 미끄러짐 세기
    var turnK = Math.min(1.2, Math.abs(o.turn) * sr * 0.35);           // 선회 세기 (선회율 × 속력)
    // ---------- 항적 점: 실제로 지나온 물길을 따라 선박 뒤에 남긴다.
    var aft = L * 0.46;
    if (o.hullH != null) {
      // 진행 방향의 반대편에서 그려진 선체의 타원형 수선과 만나는 점.
      var reach = F.tilt ? Wk.sea.stern : .46;
      aft = reach / Math.hypot((cx * bxDir + cy / tilt * byDir) / hullLength, (cy / tilt * bxDir - cx * byDir) / Wd);
    }
    var sx0 = o.x0 - cx * aft, sy0 = o.y0 - cy * aft;
    F.rest += dist;
    var n = 0;
    while (F.rest >= Wk.spacing && n < 40) {
      F.rest -= Wk.spacing; n++;
      var f = 1 - F.rest / dist; if (f < 0) f = 0; if (f > 1) f = 1;
      var tx = sx0 + dx * f, ty = sy0 + dy * f;
      F.trail.push({ x: tx, y: ty, px: -cy, py: cx, s: sr, lat: o.lat / g.ref, t0: F.et, seed: rnd(), side: o.lat >= 0 ? 1 : -1, slip: slip, turn: turnK,
        rate: F.rate, spacing: Wk.spacing });
      if (F.trail.length > Wk.maxPoints) F.trail.shift();
    }
    // ---------- 입자: 이동 거리(선체 길이 단위)에 비례해 만든다
    var dl = dist / L * (F.emissionScale == null ? 1 : F.emissionScale);
    // 선수 물보라: 속력의 제곱에 비례, 좌우로 갈라져 튄다
    F.acc.bow += dl * 9 * sr * sr * S.bow * profile.bow;
    while (F.acc.bow >= 1) {
      F.acc.bow -= 1;
      var sd = rnd() < 0.5 ? -1 : 1, bow = hullLength * ((F.tilt ? Wk.sea.bow : .46) + rnd() * .06);
      var bx = o.x + bxDir * bow - byDir * sd * Wd * 0.18, by = o.y + (byDir * bow + bxDir * sd * Wd * 0.18) * tilt;
      var out = (0.22 + 0.25 * rnd()) * sp, fw = (0.35 + 0.2 * rnd()) * sp;
      if (o.course != null) fw = -fw;
      spawn(F, bx, by, cx * fw - cy * sd * out, cy * fw + cx * sd * out, 0.12 + 0.12 * rnd(), Wd * 0.12 * S.size, Wd * (0.34 + 0.30 * sr) * S.size, 0.6 + 0.3 * Math.min(1, sr), 0);
    }
    // 선측 물살: 선체 옆에서 생겨 제자리에 남는다 → 배가 지나가면 뒤로 흐르는 것처럼
    F.acc.side += dl * 16 * sr * S.side;
    while (F.acc.side >= 1) {
      F.acc.side -= 1;
      var sd2 = rnd() < 0.5 ? -1 : 1, along = -0.30 + rnd() * 0.72;
      var sideOffset = sd2 * Wd * (0.50 + 0.06 * rnd());
      var ex = o.x + bxDir * hullLength * along - byDir * sideOffset, ey = o.y + (byDir * hullLength * along + bxDir * sideOffset) * tilt;
      var ob = 0.05 * sp;
      spawn(F, ex, ey, px * sd2 * ob, py * sd2 * ob, 0.22 + 0.18 * rnd(), Wd * 0.07 * S.size, Wd * 0.16 * S.size, 0.45 + 0.25 * Math.min(1, sr), 1);
    }
    // 선미 거품
    F.acc.stern += dl * 7 * Math.min(1, sr) * S.stern;
    while (F.acc.stern >= 1) {
      F.acc.stern -= 1;
      var sx = o.x - hx * L * 0.48 + px * (rnd() - 0.5) * Wd * 0.7, sy = o.y + (-hy * L * 0.48 + py * (rnd() - 0.5) * Wd * 0.7) * tilt;
      spawn(F, sx, sy, -hx * 0.06 * sp + px * (rnd() - 0.5) * 0.08 * sp, -hy * 0.06 * sp + py * (rnd() - 0.5) * 0.08 * sp, 0.35 + 0.3 * rnd(), Wd * 0.14 * S.size, Wd * 0.34 * S.size, 0.40 + 0.2 * Math.min(1, sr), 2);
    }
    // 선회 물보라: 선체가 옆으로 밀리는 쪽에서 물을 밀어낸다 (옆 미끄러짐 × 속력, 거의 서 있으면 없다)
    var tk = Math.max(slip * 0.8, turnK) * Math.min(1, sr * 1.5);
    F.acc.turn += dl * 22 * tk * S.turn;
    var sideT = o.lat >= 0 ? 1 : -1;
    while (F.acc.turn >= 1) {
      F.acc.turn -= 1;
      var along2 = -0.35 + rnd() * 0.75;
      var qx = o.x + hx * L * along2 + px * sideT * Wd * 0.55, qy = o.y + (hy * L * along2 + py * sideT * Wd * 0.55) * tilt;
      var push = (0.25 + 0.35 * rnd()) * (Math.abs(o.lat) + 0.15 * sp);
      spawn(F, qx, qy, px * sideT * push + hx * 0.12 * sp, py * sideT * push + hy * 0.12 * sp, 0.14 + 0.12 * rnd(), Wd * 0.14 * S.size, Wd * (0.35 + 0.35 * tk) * S.size, 0.5 + 0.3 * Math.min(1, tk), 3);
    }
    F.last = { x: o.x, y: o.y, h: o.h, course: track, sr: sr, slip: slip, turnK: turnK, side: sideT };
  };

  /** 선수가 파도에 박힐 때 한꺼번에 튀는 물보라 (G.Waves가 앞뒤 흔들림으로 판정).
      (x, y) 배 가운데, h 선수 방향, g = {len, wid, ref}, sp = 속력(세상 단위/d), amt = 세기(0.5~2) */
  FXS.burst = function (F, x, y, h, g, sp, amt) {
    var S = SP(), L = g.len, Wd = g.wid, hx = Math.cos(h), hy = Math.sin(h), px = -hy, py = hx;
    var n = Math.round(10 * amt * (S.bow == null ? 1 : S.bow)), v = Math.max(sp, g.ref * 0.35);
    for (var i = 0; i < n; i++) {
      var sd = i % 2 ? 1 : -1, bx = x + hx * L * (0.40 + rnd() * 0.12) + px * sd * Wd * (0.1 + 0.3 * rnd()), by = y + (hy * L * (0.40 + rnd() * 0.12) + py * sd * Wd * (0.1 + 0.3 * rnd())) * (F.tilt || 1);
      var out = (0.35 + 0.45 * rnd()) * v, fw = (0.2 + 0.35 * rnd()) * v;
      spawn(F, bx, by, hx * fw + px * sd * out, hy * fw + py * sd * out, 0.18 + 0.18 * rnd(), Wd * 0.16 * S.size, Wd * (0.55 + 0.45 * rnd()) * Math.min(1.6, amt) * S.size, 0.75, 0);
    }
  };

  /** 실제 시간으로 한 프레임에 한 번. 배속·정지 상태와 무관한 수명. */
  FXS.age = function (F, seconds) {
    if (!(seconds > 0)) return;
    F.et += seconds;
    var days = seconds * W().motionSeconds, P = F.parts, k = Math.exp(-days / 0.18), j = 0;
    for (var i = 0; i < P.length; i++) {
      var p = P[i]; p.age += seconds;
      if (p.age >= p.life) continue;
      p.x += p.vx * days; p.y += p.vy * days; p.vx *= k; p.vy *= k;
      P[j++] = p;
    }
    P.length = j;
    var life = WF(F).life, T = F.trail, c = 0;
    while (c < T.length && F.et - T[c].t0 > life) c++;
    if (c) T.splice(0, c);
    F.flow += seconds;
  };

  // Blender Ocean에서 뽑은 농도 한 벌로 물밑의 푸른 거품과 표면의 흰 거품을 만든다.
  // 한 번 색을 입힌 판만 재사용한다. 옛 화면 시험처럼 원본이 없을 때도 물살은 보인다.
  var foams;
  function foamTiles() {
    if (foams) return foams;
    var data = G.VoyageFoam, raw = data && atob(data.data), w = data ? data.width : 96, h = data ? data.height : 48;
    var tones = W().sea.colors, tiles = [];
    for (var k = 0; k < (data ? data.count : 1); k++) {
      var pair = [];
      for (var bright = 0; bright < 2; bright++) {
        var tile = document.createElement('canvas');
        tile.width = w; tile.height = h;
        var ctx = tile.getContext('2d'), img = ctx.createImageData(w, h);
        for (var i = 0; i < w*h; i++) {
          var a = raw ? raw.charCodeAt(k*w*h+i)/255 :
            Math.max(0, 1 - Math.hypot(i%w/w-.5, (i/w/h-.5)*1.5)*2);
          var f = Math.min(1, a*1.45);
          for (var c = 0; c < 3; c++) img.data[4*i+c] = tones[bright][c]*(1-f) + tones[bright+1][c]*f;
          img.data[4*i+3] = 255 * (bright ? a : Math.sqrt(a));
        }
        ctx.putImageData(img, 0, 0);
        pair.push(tile);
      }
      tiles.push(pair);
    }
    return foams = tiles;
  }
  function visibleFoam(opacity, length) { return opacity >= .015 && length >= 1; }
  function foam(ctx, x, y, angle, length, width, seed, opacity, bright) {
    if (!visibleFoam(opacity, length)) return;
    var tiles = foamTiles(), tile = tiles[Math.floor(seed * tiles.length) % tiles.length][bright];
    ctx.save();
    ctx.globalAlpha *= Math.min(1, opacity);
    ctx.translate(x, y); ctx.rotate(angle);
    if (width < 0) ctx.scale(1,-1);
    ctx.drawImage(tile, -length*.5, -Math.abs(width)*.5, length, Math.abs(width));
    ctx.restore();
  }
  FXS.foam = foam;

  function drawSeaWake(F, ctx, project, zoom, length, look) {
    var trail = F.trail, profile = F.profile, beam = length * (F.beam || profile.width);
    var lite = length < look.detailPx || G.Game && G.Game.fxLite;
    // 각 점을 만들 당시의 이동 속도와 방향을 쓴다. 선회하거나 멈춰도 바깥 물결은 계속 퍼진다.
    for (var j = 0; j < trail.length; j++) {
      var q = trail[j], age = F.et - q.t0, seed = q.seed, strength = Math.min(1, q.s*1.35);
      var alpha = strength * FXS.fade(age);
      if (alpha < .02) continue;
      var p = project(q.x, q.y), x = p[0], y = p[1];
      var reach = length * (1 + age*look.wingSpeed);
      if (x < -reach || x > G.Viewport.width+reach || y < -reach || y > G.Viewport.height+reach) continue;
      var nx = q.px, ny = -q.py, angle = Math.atan2(q.px, q.py);
      var width = beam * (look.width + age*look.spread) * (.45+.55*strength) * profile.foam;
      var extent = Math.max(length*look.patchLength, q.spacing*zoom*2.6);
      var spin = Math.sin(age*2.1+seed*24), eddy = (seed-.5+spin*age*.12 + q.side*q.slip*.23)*width;
      var wash = alpha / (1 + age*1.58);
      foam(ctx,x+nx*eddy*.53,y+ny*eddy*.53,angle+spin*.17,extent*1.65,width*1.55,seed,wash*look.washAlpha,0);
      foam(ctx,x+nx*eddy,y+ny*eddy,angle+spin*.25,extent*(.85+seed*.55),width,seed,wash*look.crestAlpha,1);
      if (lite && seed < .54) continue;
      // 가운데 물길과 양쪽 물마루 사이에 짙은 수면이 비치도록 한다.
      var rate = Math.min(look.wingSpeed, q.rate*look.diverge);
      var arm = (beam*.74 + length*rate*age)*(.72+.28*profile.spread);
      for (var side = -1; side <= 1; side += 2) {
        var wobble = Math.sin(q.t0*8 + side*1.7 + age*2.5);
        var radius = side*(arm + beam*(wobble*.19 + (seed-.5)*.37));
        var power = alpha*look.wingAlpha*(.66+.34*wobble + (side === q.side ? q.turn*.25 : 0));
        var curl = .5+.5*Math.sin(q.t0*18+age*3.2+side*.7);
        foam(ctx,x+nx*radius,y+ny*radius,angle+side*(look.diverge+spin*.28),
          extent*(.70+.49*seed),side*length*look.wingWidth*(1+age*.38),seed,power*(.28+curl)/(1+age),1);
        if (!lite && seed > .56) {
          var inner = radius*(.72+.13*curl);
          foam(ctx,x+nx*inner,y+ny*inner,angle+side*.52,extent*1.2,side*length*.21,seed,power*.57,0);
        }
      }
    }
    // 선회와 파도 충격으로 떨어진 작은 포말은 물에 남는다.
    for (var i = 0; i < F.parts.length; i++) {
      var part = F.parts[i];
      if (lite && part.k !== 3) continue;
      var fade = (1-part.age/part.life)*part.a0;
      var size = Math.min(length*.085,part.s1*zoom), span = size*(1+part.seed);
      if (!visibleFoam(fade, span)) continue;   // 보이지 않는 포말에는 해안 지형을 조회하지 않는다.
      var at = project(part.x,part.y);
      foam(ctx,at[0],at[1],part.angle,span,size,part.seed,fade,1);
    }
  }

  /** 그리기: ctx(화면 px, 1600x900 기준), toScreen(lon,lat)->[x,y], zoom(px/세상 단위), shipPx(배 그림 길이 px) */
  // 그림을 다 그린 뒤 다음 배가 같은 좌표 판을 쓴다. 항해의 지형 투영은 원래 함수를 거친다.
  var wakePoints=[],drop=[0,0],sprayFade={hold:1,life:1},colors=[
    '32,107,128','206,237,239','232,244,250','92,176,192','226,243,244','235,247,247','226,244,245','214,242,245','242,248,250'
  ],palette=colors.map(function(){return [];});
  function ink(tone,a){
    return palette[tone][a]||(palette[tone][a]='rgba('+colors[tone]+','+(a/1000).toFixed(3)+')');
  }
  FXS.draw = function (F, ctx, toScreen, zoom, shipPx, maxPoints, linear) {
    if (F.voyage && W().sea) return drawSeaWake(F, ctx, toScreen, zoom, shipPx || 38, W().sea);
    var Wk = WF(F), T = F.trail, life = Wk.life, n = T.length, profile = F.profile || FXS.profile(F.type);
    // 빠른 해전에서 촘촘해진 중간 점은 건너뛴다. 물길의 시작과 끝, 길이와 수명은 그대로 쓴다.
    if (maxPoints && n > maxPoints) {
      var span = (n - 1) / (maxPoints - 1);
      n = maxPoints;
    }
    var sPx = shipPx || 38, lk = Math.sqrt(sPx / 38);              // 배 그림이 클수록 선도 조금 굵게 (길이의 제곱근)
    var Lw = sPx / zoom, halfW = Lw * 0.17, kz = Wk.kz != null ? Wk.kz : Lw / 0.345;   // 세상 좌표의 선체 길이·반폭 (배 그림이 실제보다 크면 그만큼 파문도 넓게)
    var refV = F.ref || 1.1;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // 같은 빛깔·굵기의 선은 한 번에 긋는다 (항해 버벅임 2026-11-01): 마디마다 stroke()를 부르면 배 4척에 한 프레임 수백~천 번이라
    //   그래픽 장치가 밀려 초당 30장 안팎으로 떨어졌다. 빛깔과 굵기를 몇 단계로 맞춰 묶고, 층(layer) 차례대로 그린다.
    var origin,ex,ey;
    if(linear){
      origin=toScreen(0,0);ex=toScreen(1,0);ey=toScreen(0,1);
      ex[0]-=origin[0];ex[1]-=origin[1];ey[0]-=origin[0];ey[1]-=origin[1];
    }
    function project(out,x,y){
      if(!linear){var p=toScreen(x,y);out[0]=p[0];out[1]=p[1];}
      else{out[0]=origin[0]+x*ex[0]+y*ey[0];out[1]=origin[1]+x*ex[1]+y*ey[1];}
      return out;
    }
    var BK = [], BI = new Map();
    function bk(tone, alpha, w, layer, fill) {
      // 각 색은 한 층·한 칠법에만 쓴다. 굵기는 1/4 화소 단위다.
      var key=(w*4*16+tone)*1024+alpha, b=BI.get(key);
      if(!b){ b={s:ink(tone,alpha),w:w,f:fill,l:layer,i:BK.length,p:new Path2D()}; BI.set(key,b);BK.push(b); }
      return b.p;
    }
    function flush() {
      BK.sort(function (a, b) { return a.l - b.l || a.i - b.i; });
      for (var bi = 0; bi < BK.length; bi++) { var b = BK[bi]; if (b.f) { ctx.fillStyle = b.s; ctx.fill(b.p); } else { ctx.strokeStyle = b.s; ctx.lineWidth = b.w; ctx.stroke(b.p); } }
      BK.length=0; BI.clear();
    }
    function aq(a) { var st = a < 0.03 ? 200 : a < 0.12 ? 100 : 40; return Math.round(a * st) * (1000 / st); }   // 옅을수록 잘게, 짙을수록 굵게 나눈다
    function qw(w) { return w < 2 ? Math.max(0.25, Math.round(w * 4) / 4) : Math.round(w * (w < 6 ? 2 : 1)) / (w < 6 ? 2 : 1); }
    if (n > 1) {
      var pts = wakePoints;
      for (var i = 0; i < n; i++) {
        var q = T[span ? Math.round(i*span) : i], seconds = Math.max(0,F.et - q.t0), ag = seconds * W().motionSeconds, a = seconds / life;
        var spread = (halfW * (0.9 + 0.3 * q.s) + Wk.spread * q.s * refV * ag * kz) * profile.spread;
        var off = q.side * Math.min(q.slip, 1) * halfW * 1.3 * Math.min(1, ag * 5);
        var pt0=pts[i]||(pts[i]={c:[0,0],l:[0,0],r:[0,0]});
        project(pt0.c,q.x+q.px*off,q.y+q.py*off);
        project(pt0.l,q.x+q.px*spread,q.y+q.py*spread);
        project(pt0.r,q.x-q.px*spread,q.y-q.py*spread);
        pt0.a=a;pt0.ag=ag;pt0.fade=FXS.fade(seconds,Wk);pt0.q=q;
      }
      // 1) 선미 V자 파문: 두 팔이 매끈한 곡선으로 퍼지며, 마디마다 끊기고 옅어진다
      var CH = 5;
      for (var side = -1; side <= 1; side += 2) {
        for (var c0 = 0; c0 < n - 1; c0 += CH) {
          var c1 = Math.min(n - 1, c0 + CH), mid = pts[Math.min(n - 1, c0 + 2)], qa = mid.q;
          if (((qa.seed * 13.7) % 1) < 0.16) continue;            // 끊긴 마디
          var fade = mid.fade;
          var al = Wk.alpha * 0.6 * Math.min(1, qa.s * 1.4) * fade;
          if (al < 0.02) continue;
          var wrapJump = false;
          for (var j = c0 + 1; j <= c1; j++) if (Math.abs(pts[j].c[0] - pts[j - 1].c[0]) > 200) wrapJump = true;
          if (wrapJump) continue;
          for (var pass = 0; pass < 2; pass++) {
            var pth = bk(pass, aq(al*(pass ? 0.78 : 0.16)), qw((pass ? 0.9 + qa.s * 0.7 : 2.2) * lk), pass);
            var e0 = side < 0 ? pts[c0].l : pts[c0].r, sh = pass ? 0 : side * 1.3;
            pth.moveTo(e0[0] + sh, e0[1]);
            for (var j2 = c0 + 1; j2 < c1; j2++) {
              var ea = side < 0 ? pts[j2].l : pts[j2].r, eb = side < 0 ? pts[j2 + 1].l : pts[j2 + 1].r;
              pth.quadraticCurveTo(ea[0] + sh, ea[1], (ea[0] + eb[0]) / 2 + sh, (ea[1] + eb[1]) / 2);
            }
            var eL = side < 0 ? pts[c1].l : pts[c1].r; pth.lineTo(eL[0] + sh, eL[1]);
          }
        }
      }
      // 1-b) 팔을 따라 깃털처럼 비스듬한 짧은 물마루 (선미 V자 파문의 결)
      for (var i4 = 2; i4 < n; i4 += 4) {
        var Pq = pts[i4], qq = Pq.q;
        if (qq.seed < 0.62) continue;
        var fq = Pq.fade * Math.min(1, qq.s * 1.3);
        if (fq < 0.05) continue;
        var dxv = pts[i4 - 1].c[0] - pts[i4].c[0], dyv = pts[i4 - 1].c[1] - pts[i4].c[1], dl2 = Math.hypot(dxv, dyv) || 1; dxv /= dl2; dyv /= dl2;   // 배 쪽(앞)
        for (var sd4 = -1; sd4 <= 1; sd4 += 2) {
          var E = sd4 < 0 ? Pq.l : Pq.r, ix = Pq.c[0] - E[0], iy = Pq.c[1] - E[1], il = Math.hypot(ix, iy) || 1;
          var len4 = Math.min((3 + qq.seed * 3) * lk, il * 0.25);
          ix /= il; iy /= il;
          var pf = bk(2,aq(0.16 * fq), qw(lk * .7), 2);
          pf.moveTo(E[0], E[1]); pf.quadraticCurveTo(E[0]-dxv*len4*.4,E[1]-dyv*len4*.4,E[0] + (ix * 0.8 - dxv * 0.6) * len4, E[1] + (iy * 0.8 - dyv * 0.6) * len4);
        }
      }
      flush();
      // 2) 가운데 거품 물길: 겹친 원 대신 가늘고 끊어진 두 겹의 선으로 이어진다.
      //    선미 가까이는 청백색 중심이 또렷하고, 멀어질수록 청록빛 가장자리와 작은 거품만 남는다.
      for (var i3 = 1; i3 < n; i3++) {
        var P0 = pts[i3 - 1], P1 = pts[i3], q1 = P1.q, ag1 = P1.ag;
        if (Math.abs(P1.c[0] - P0.c[0]) > 200 || ((q1.seed * 19.7) % 1) < 0.04 + P1.a * 0.08) continue;
        var fa = P1.fade;
        if (fa <= 0.02) continue;
        var nx = P1.l[0] - P1.r[0], ny = P1.l[1] - P1.r[1], nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        var wpx = halfW * zoom * (Wk.foamWidth + Wk.foamGrow * ag1 * kz) * (0.6 + 0.5 * q1.s) * (1 + q1.slip * 0.45) * profile.foam;
        var strong = Math.min(1, q1.s * 1.4 + 0.1);
        var pulse = 0.82 + 0.18 * ((q1.seed * 7.13) % 1), baseA = Wk.alpha * fa * strong * pulse;
        var pw = bk(3,aq(baseA * 0.18), qw(Math.max(0.9, wpx * 0.76)), 0); pw.moveTo(P0.c[0], P0.c[1]); pw.lineTo(P1.c[0], P1.c[1]);
        var pc = bk(4,aq(baseA * 0.44), qw(Math.max(0.7, wpx * (0.20 + 0.08 * strong))), 1); pc.moveTo(P0.c[0], P0.c[1]); pc.lineTo(P1.c[0], P1.c[1]);

        // 중심선 가장자리에서 떨어져 나오는 작은 거품. 나이가 들수록 수가 줄고 폭은 조금 퍼진다.
        var nb = Math.floor((Wk.bubbles == null ? 0.7 : Wk.bubbles) * (q1.seed * 2.2 * strong + (ag1 < 0.18 ? 1.2 : 0.15)));
        for (var b = 0; b < nb; b++) {
          var ss = (q1.seed * (b + 1) * 7.31 + b * 0.37) % 1, ss2 = (q1.seed * (b + 3) * 3.17) % 1;
          if (ss2 < 0.30 * Math.min(1, ag1 * 2)) continue;
          var ofs = (ss - 0.5) * wpx * 1.5;
          var bx = P1.c[0] + nx * ofs, by = P1.c[1] + ny * ofs;
          var rad = Math.max(0.55, (0.45 + ss2 * 0.75) * lk * (1 + ag1 * 0.55 * kz) * Math.min(1.2, 0.45 + q1.s));
          var pb = bk(5,aq(baseA * 0.44 * (0.35 + 0.65 * ss2)), 0, 3, true);
          pb.moveTo(bx + rad, by); pb.arc(bx, by, rad, 0, 6.2832);
        }
        // 선회 때 바깥쪽의 두꺼운 포말
        var tk = Math.min(1, Math.max(q1.slip, q1.turn));
        if (tk > 0.12) {
          var sd = q1.side, endX = P1.c[0] + nx * sd * wpx * 0.9, endY = P1.c[1] + ny * sd * wpx * 0.9;
          var pt = bk(6,aq(0.28 * tk * fa), qw(Math.max(0.8, wpx * (0.18 + 0.25 * tk))), 2);
          pt.moveTo(P1.c[0], P1.c[1]); pt.lineTo(endX, endY);
        }
      }
      flush();
    }
    // 3) 입자 (선수 물보라·선측 물살·선미 거품·선회 물보라)
    var Pp = F.parts;
    for (var k = 0; k < Pp.length; k++) {
      var p = Pp[k], t = Math.max(0, p.age / p.life);
      var sp2 = project(drop,p.x,p.y);
      if (sp2[0] < -50 || sp2[0] > 1650 || sp2[1] < -50 || sp2[1] > 950) continue;
      var r = Math.max(0.7, Math.min(sPx * 0.045, (p.s0 + (p.s1 - p.s0) * Math.sqrt(t)) * zoom));
      sprayFade.life=p.life;
      var al2 = p.a0 * FXS.fade(p.age, sprayFade);
      if (al2 < 0.02) continue;
      var x=sp2[0],y=sp2[1],angle=p.angle;
      if(p.k===2){
        ctx.strokeStyle=ink(7,Math.round(al2*650));ctx.lineWidth=Math.max(.6,lk*.65);
        ctx.beginPath();ctx.ellipse(x,y,r,r*.38,angle,p.seed*3,p.seed*3+3.5);ctx.stroke();
      }else{
        ctx.fillStyle=ink(8,Math.round(al2*550));
        ctx.beginPath();ctx.ellipse(x,y,r,r*(p.k===1?.18:.3),angle,0,6.2832);ctx.fill();
        if(p.k===0||p.k===3){
          var co=Math.cos(angle),si=Math.sin(angle);
          ctx.beginPath();ctx.ellipse(x+r*(.8*co-.5*si),y+r*(.8*si+.5*co),r*.23,r*.12,angle,0,6.2832);ctx.fill();
        }
      }
    }
    ctx.restore();
  };

  /** 선체에 붙어 있는 물: 선수 파도(좌우로 갈라지는 물결)와 선측 물줄기(뒤로 흐름). 배를 그리기 바로 전에 */
  FXS.drawHull = function (F, ctx, x, y, ang, lenPx, sr, slip, side, t) {
    if (sr < 0.04) return;
    var profile = F.profile || FXS.profile(F.type), L = lenPx, Wd = lenPx * profile.width, k = Math.min(1, sr), lk = Math.sqrt(lenPx / 38);
    if (F.voyage && W().sea) {
      drawSeaHull(ctx, x, y, ang, L, L * (F.beam || profile.width), k, slip, side, t, F.flow, profile, F.tilt || 1);
      return;
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(-ang);
    ctx.lineCap = 'round';
    // 선수에서 얕은 각도로 갈라져 선체를 감싸는 파문. 확대해도 굵은 화살표가 되지 않게 한다.
    for (var s = -1; s <= 1; s += 2) {
      var spread = Wd * (0.55 + 0.38 * k) + (s === side ? slip * Wd * 0.28 : 0);
      for(var pass=0;pass<2;pass++){
        ctx.strokeStyle=pass?'rgba(221,246,245,'+(.46*k).toFixed(3)+')':'rgba(78,162,181,'+(.22*k).toFixed(3)+')';
        ctx.lineWidth=(pass?.65:2.1)*lk;
        if(pass)ctx.setLineDash([L*.09,L*.018,L*.16,L*.035]);
        ctx.beginPath();ctx.moveTo(L*.49,0);ctx.bezierCurveTo(L*.36,s*Wd*.44,-L*.12,s*spread*.72,-L*.62,s*spread);ctx.stroke();ctx.setLineDash([]);
      }
    }
    // 선측 물줄기: 선체 옆을 따라 뒤로 흐르는 끊긴 흰 줄 (흐르는 빠르기 = 배 속력)
    ctx.setLineDash([(3 + 4 * k) * lk, (5 + 3 * k) * lk]);
    ctx.lineDashOffset = -((F.flow || 0) * sr * 260 * lk) % (100 * lk);
    for (var s2 = -1; s2 <= 1; s2 += 2) {
      var extra = s2 === side ? slip * 0.7 : 0;
      ctx.strokeStyle = 'rgba(236,246,250,' + (0.26 * k + 0.2 * extra).toFixed(3) + ')'; ctx.lineWidth = (0.4 + k * .3 + extra) * lk;
      ctx.beginPath(); ctx.moveTo(L * 0.34, s2 * Wd * 0.52); ctx.quadraticCurveTo(L * 0.0, s2 * Wd * (0.60 + extra * 0.5), -L * 0.48, s2 * Wd * (0.46 + extra * 0.4)); ctx.stroke();
    }
    ctx.setLineDash([]);
    // 노를 젓는 배의 양현에 차례로 퍼지는 작은 타원 파문.
    if (profile.oars) for (var oi=0;oi<profile.oars;oi++) for(var os=-1;os<=1;os+=2) {
      var pulse=((t||0)*1.2+oi*.19)%1, ox=L*(.25-oi*.12), oy=os*Wd*(.8+pulse*.38);
      ctx.strokeStyle='rgba(210,239,241,'+(.34*k*(1-pulse)).toFixed(3)+')';ctx.lineWidth=lk*.8;
      ctx.beginPath();ctx.ellipse(ox,oy,L*(.015+pulse*.035),Wd*(.025+pulse*.09),0,0,Math.PI*1.7);ctx.stroke();
    }
    // 선수 뒤로 흩어지는 짧은 물마루. 배마다 흐름 위상이 다르다.
    for(var ci=0;ci<3;ci++)for(var cs=-1;cs<=1;cs+=2){
      var phase=((F.flow||0)*.9+ci/3)%1;
      ctx.strokeStyle='rgba(227,247,247,'+(.25*k*(1-phase)).toFixed(3)+')';ctx.lineWidth=lk;
      ctx.beginPath();ctx.moveTo(L*(.43-phase*.55),cs*Wd*(.48+phase*.6));ctx.lineTo(L*(.34-phase*.55),cs*Wd*(.6+phase*.6));ctx.stroke();
    }
    ctx.restore();
  };

  function drawSeaHull(ctx, x, y, heading, length, beam, speed, slip, slippingSide, t, phase, profile, tilt) {
    var look = W().sea, lite = length < look.detailPx || G.Game && G.Game.fxLite;
    ctx.save(); ctx.translate(x,y); ctx.scale(1,tilt); ctx.rotate(-heading);
    for (var side = -1; side <= 1; side += 2) {
      var push = side === slippingSide ? slip : 0;
      var spread = beam*(.47 + push*.21);
      var count = lite ? 5 : 9 + profile.oars;
      for (var i = 0; i < count; i++) {
        // 선수 가까이에서 솟은 물이 선측을 타고 흐른 뒤 선미의 파문으로 이어진다.
        var u = (phase * look.flowRate + i/count + (side > 0 ? .27 : 0)) % 1;
        var a = length*(look.bow - (look.bow+look.stern+.18)*u);
        var ripple = Math.sin(i*2.13 + t*5.7);
        var b = side*(spread*Math.sqrt(Math.min(1,u*4)) + length*u*look.curl*(.55+.28*speed) + beam*ripple*.055);
        var slope = -side*(.22 + .52*Math.exp(-u*7) + ripple*.07);
        var len = length*(.29+.29*u), width = beam*(.78+.65*u);
        var alpha = Math.sin(u*Math.PI)**.48 * speed;
        if (!lite) foam(ctx,a,b,slope,len*1.2,side*width*1.4,i*.31,look.washAlpha*alpha,0);
        foam(ctx,a,b,slope,len,side*width,i*.47,look.bowAlpha*alpha*(1-.35*u),1);
      }
      foam(ctx,-length*look.stern,side*beam*.22,-side*.15,length*.48,side*beam,side > 0 ? .25 : .75,
        speed*look.crestAlpha,1);
    }
    ctx.restore();
  }
})(window.G = window.G || {});
