/* 항해 중 물보라와 모항 배웅 갈매기
   · 배가 나아갈 때 — 뱃머리가 가른 물이 양옆으로 솟았다 선미 쪽으로 흩어진다
     속력이 붙거나 뱃머리가 파도에 닿는 순간엔 한 번 크게 튄다
   · 모항에서 출항할 때 — 갈매기 떼가 항구에서 날아올라 함대를 배웅한다(departure_gull.png, 8프레임 날갯짓)
     지난번 모항 출항에서 3개월(G.FX.voyage.sendoffMonths)이 지났을 때만 (매번은 아니다), 처음 출항도 포함
   조정값: G.FX.voyage (js/data/seafx.js). */
(function (G) {
  'use strict';
  var U = G.U;
  var VF = G.VoyageFX = {};
  function C() { return G.FX.voyage; }
  function S() { return G.Game.state; }

  // ---------------------------------------------------------------- 그림 시트
  var CELL = 256;
  function sheet(id) {
    var I = G.Img; if (!I) return null;
    var k = I.pick(I.chain && I.chain.effect ? I.chain.effect(id) : ['effects/' + id]); if (!k) return null;
    var got = I.get(k);
    if (!got) I.want(k);
    return got;
  }
  /** 갈매기 그림자 (검은 실루엣) — 한 번만 만든다 */
  function silhouette(img) {
    if (img._sil) return img._sil;
    var c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    var x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    img._sil = c; return c;
  }
  VF.preload = function () { sheet('departure_gull'); };
  function frame(ctx, img, f, dx, dy, dw, dh) {
    ctx.drawImage(img, (f % 4) * CELL, Math.floor(f / 4) * CELL, CELL, CELL, dx, dy, dw, dh);
  }

  // ---------------------------------------------------------------- 상태
  function V(st) { return st.vfx || (st.vfx = { I: 0, cd: 0, cutFlow: 0, cutWait: 0, cutSide: 1, t: 0, bursts: [], sendoff: null }); }
  VF.state = V;

  /** 모항에서 출항할 때 (sea.js enter). 배웅을 시작했으면 true */
  VF.onDepart = function (st, c) {
    var s = S(), cf = C(); VF.preload();
    if (!c || !s || !s.player || c.id !== s.player.home) return false;
    s.flags = s.flags || {};
    var last = s.flags.homeDepart, now = { y: s.date.y, m: s.date.m, d: s.date.d };
    s.flags.homeDepart = now;
    if (last && U.monthsBetween(last, now) < cf.sendoffMonths) return false;
    var v = V(st), rng = U.makeRng((s.day || 0) * 131 + c.id);
    var gulls = [];
    for (var i = 0; i < cf.gulls; i++) {
      var circle = i < 2;
      gulls.push({ circle: circle, delay: circle ? 0.4 + i * 0.35 : rng() * 1.3, T: circle ? cf.sendoffSec * 0.92 : cf.sendoffSec * (0.62 + rng() * 0.3),
        side: rng() < 0.5 ? -1 : 1, jx: rng() - 0.5, jy: rng() - 0.5, far: 5.5 + rng() * 3, spread: (rng() - 0.5) * 6,
        size: 0.8 + rng() * 0.4, phase: Math.floor(rng() * 8), flap: 0.85 + rng() * 0.35, a0: rng() * 6.28, dir: rng() < 0.5 ? -1 : 1, px: null, py: null });
    }
    v.sendoff = { t: 0, city: c.id, name: c.name, date: U.fmtDate(s.date), ships: s.fleet.ships.length, crew: s.fleet.crew, gulls: gulls };
    if (G.State && G.State.log) G.State.log('모항 ' + c.name + '에서 갈매기의 배웅을 받으며 출항했다.');
    return true;
  };

  /** 파도가 뱃머리에 닿았을 때 가장 큰 충격을 같은 프레임의 물보라에 넘긴다. */
  VF.slam = function (st, strength) {
    var v = V(st);
    v.impact = Math.max(v.impact || 0, strength);
  };

  VF.step = function (st, dt, info) {
    var v = V(st), cf = C(), speed = info.speed || 0;
    v.t += dt; v.cd -= dt; v.cutWait -= dt;
    for (var i = v.bursts.length - 1; i >= 0; i--) {
      var burst = v.bursts[i];
      burst.age += dt;
      if (burst.age > cf.plume.life) v.bursts.splice(i, 1);
    }
    var moving = cf.spray && dt > 0 && !st.paused && !info.frozen && speed > .03;
    var target = moving ? U.clamp(((st.accel || 0) - cf.accelFrom) / (cf.accelFull - cf.accelFrom), 0, 1) * Math.min(1, .35 + speed * 2.2) : 0;
    var prev = v.I;
    v.I += (target - v.I) * Math.min(1, dt * (target > v.I ? 6 : 2.2));
    var impact = Math.max(v.impact || 0, v.I > cf.burstFrom && prev <= cf.burstFrom ? .74 + v.I * .31 : 0);
    v.impact = 0;
    if (moving && impact && v.cd <= 0) {
      v.cd = cf.burstCool;
      v.bursts.push(newBurst(v.t, Math.min(1.45, impact), cf.plume));
    }
    var cut = cf.cut;
    var flow = moving ? U.clamp((speed - cut.from) / (G.FX.ship.refSpeed - cut.from), 0, 1) : 0;
    v.cutFlow = flow;
    if (flow && v.cutWait <= 0) {
      // 순항 중에도 양현에서 가는 물보라가 번갈아 일고, 속력이 붙을수록 촘촘해진다.
      v.cutWait = U.lerp(cut.gap[0], cut.gap[1], flow) * (.94 + .14 * Math.sin(v.t * 19));
      v.cutSide = -v.cutSide;
      var strength = U.lerp(cut.strength[0], cut.strength[1], flow) * (.94 + .16 * Math.sin(v.t * 9));
      v.bursts.push(newBurst(v.t + .013, strength, cut, v.cutSide));
    }
    if (v.sendoff) { v.sendoff.t += dt; if (v.sendoff.t > cf.sendoffSec + 1.5) v.sendoff = null; }
  };

  function newBurst(time, strength, shape, hand) {
    var rng = U.makeRng(Math.floor(time * 120391) + 101), pieces = [];
    for (var i = 0; i < shape.mist + shape.droplets; i++) {
      var mist = i < shape.mist, side = hand ? (rng() < .78 ? hand : -hand) : (i % 2 ? 1 : -1);
      pieces.push({ side:side, delay:rng() * (mist ? .035 : .055), root:.22 + rng() * .28, lift:.57 + rng() * .88,
        out:.27 + rng() * .72, back:.14 + rng() * .42, width:mist ? .10 + rng() * .16 : .009 + rng() * .019,
        mist:mist, phase:rng() * Math.PI * 2, lean:(rng() - .5) * .25 });
    }
    return { age:0, strength:strength, pieces:pieces, impact:!hand };
  }

  var mistTiles, beadTile;
  function sprayTile(mist, seed) {
    var canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    var ctx = canvas.getContext('2d'), rng = U.makeRng(seed);
    function haze(x, y, radius, color, alpha) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, 'rgba(' + color + ',' + alpha + ')');
      g.addColorStop(.51, 'rgba(' + color + ',' + alpha * .47 + ')');
      g.addColorStop(1, 'rgba(' + color + ',0)');
      ctx.fillStyle = g; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    if (mist) {
      // 가장자리가 보이지 않는 옅은 물안개. 겹치는 봉우리 높이를 달리해 한 덩이 구름처럼 굳지 않게 한다.
      for (var i = 0; i < 9; i++) {
        var x = 18 + i * 3.5, y = 31 + Math.sin(i * .69 + seed) * 7 + (rng() - .5) * 11;
        haze(x, y, 8 + rng() * 10, i % 3 ? '178,219,231' : '221,244,248', .17 + rng() * .16);
      }
    } else {
      haze(32, 32, 30, '130,195,210', .68);
      haze(29, 29, 23, '205,239,245', .98);
      haze(24, 24, 17, '248,255,255', 1);
    }
    return canvas;
  }
  function sprayFleck(ctx, x, y, width, height, angle, opacity, mist, phase) {
    if (!mistTiles) {
      mistTiles = [sprayTile(true,83), sprayTile(true,127), sprayTile(true,241)];
      beadTile = sprayTile(false,17);
    }
    var tile = mist ? mistTiles[Math.floor(phase * 3) % mistTiles.length] : beadTile;
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle); ctx.globalAlpha *= opacity;
    ctx.drawImage(tile,-width * .5,-height * .5,width,height); ctx.restore();
  }

  // 뒤쪽 물보라는 선체에 가리고 앞쪽 물보라는 외판 아래에 겹친다.
  function drawBowCrest(ctx, x, y, heading, length, tilt, flow, time, cut, rear, fan) {
    var bow = G.FX.wake.sea.bow, fx = Math.cos(heading), fy = -Math.sin(heading);
    for (var side = -1; side <= 1; side += 2) {
      if (rear !== undefined && rear !== (fx*side < 0)) continue;
      for (var i = 0; i < 4; i++) {
        var u = (time*cut.crestRate+i*.25+(side < 0 ? .41 : 0)) % 1;
        var curl = Math.sin(Math.PI*u), along = length*(bow - u*.19);
        var spread = side*length*(.025 + Math.sqrt(u)*(.21+cut.fanSpread*fan));
        var rise = length*(cut.crestLift*flow + cut.fanLift*fan)*curl;
        var px = x+fx*along-fy*spread, py = y+(fy*along+fx*spread)*tilt;
        var a = Math.atan2((fy - side*fx*.69)*tilt, fx + side*fy*.69);
        var w = length*(.17+u*.18+fan*.08), alpha = cut.crestOpacity*flow*curl;
        G.SeaFX.foam(ctx,px,py-rise*.40,a,w,side*(w*.62+rise),i*.25,alpha,1);
        sprayFleck(ctx,px,py-rise,w*.86,w*.55,a,alpha*.83,true,i);
      }
    }
  }

  // 물방울은 처음에는 배와 함께 움직이다 공기 저항에 느려진다.
  // 튀어 오른 순간의 위치·속도·바람을 저장하므로 변침하거나 카메라를 옮겨도 궤적이 꺾이지 않는다.
  VF.drawSpray = function (st, ctx, x, y, hull, length, course, project, unproject, zoom, water, rear) {
    var v = st.vfx;
    if (!v || (!v.cutFlow && !v.bursts.length)) return;
    var cf = C(), plume = cf.plume, tilt = water && water.tilt || 1;
    length *= water && water.scale || 1;
    if (v.cutFlow) {
      var fan = 0;
      for (var k = v.bursts.length-1; k >= 0; k--) {
        var burst = v.bursts[k];
        if (burst.age >= cf.cut.hitSeconds) break;
        if (burst.impact)
          fan = Math.max(fan,burst.strength*Math.sin(Math.PI*burst.age/cf.cut.hitSeconds));
      }
      drawBowCrest(ctx,x,y,hull,length,tilt,v.cutFlow,v.t,cf.cut,rear,fan);
    }
    for (var i = 0; i < v.bursts.length; i++) {
      var b = v.bursts[i];
      if (!b.origin) {
        var bow = length*G.FX.wake.sea.bow, wind = st.windVis;
        b.origin = unproject(x+Math.cos(hull)*bow, y-Math.sin(hull)*bow*tilt);
        b.length = length/zoom;
        b.fx = Math.cos(course); b.fy = -Math.sin(course);
        b.carry = (water && water.rate || 0)*plume.carry;
        b.wx = wind ? Math.cos(wind.dir)*wind.spd*plume.wind : 0;
        b.wy = wind ? -Math.sin(wind.dir)*wind.spd*plume.wind : 0;
        b.tilt = tilt;
      }
      var origin = project(b.origin[0],b.origin[1]), size = b.length*zoom;
      var fade = plume.opacity*Math.max(0,1-Math.pow(b.age/plume.life,2.3));
      if (fade <= 0) continue;
      for (var j = 0; j < b.pieces.length; j++) {
        var p = b.pieces[j], t = b.age-p.delay;
        if (t <= 0) continue;
        var lift = plume.height*p.lift*b.strength, flight = 2*lift/plume.gravity;
        var landed = t-flight;
        if (landed < 0 && rear !== undefined && rear !== (p.side*b.fx < 0)) continue;
        if (landed >= 0 && (p.mist || p.lift < 1 || landed >= plume.ringLife || rear === false)) continue;
        var air = Math.min(t,flight), drag = Math.exp(-plume.drag*air);
        var forward = b.carry*((1-drag)/plume.drag+p.delay) - p.back*air;
        var velocity = p.side*plume.drift*p.out+p.lean;
        var outward = p.side*p.root*.16+velocity*air;
        var drift = air*(1-drag)*(p.mist ? 1 : .42);
        var px = origin[0]+size*(b.fx*forward-b.fy*outward+b.wx*drift);
        var py = origin[1]+size*(b.fy*forward+b.fx*outward*b.tilt+b.wy*drift);
        if (landed >= 0) {
          // 물에 떨어진 자리에 얇은 고리가 벌어졌다 사라진다.
          var progress = landed/plume.ringLife;
          var radius = size*plume.ringSize*(.14+progress)*b.strength;
          if (radius < 1 || G.Game && G.Game.fxLite) continue;
          ctx.save(); ctx.globalAlpha *= fade*plume.ringAlpha*(1-progress);
          ctx.lineWidth = Math.max(.7,size*.004); ctx.strokeStyle = '#bcecef';
          ctx.beginPath(); ctx.ellipse(px,py,radius,radius*b.tilt,0,p.phase,p.phase+4.6);
          ctx.stroke(); ctx.restore();
          continue;
        }
        var rise = (lift-plume.gravity*air*.5)*air;
        var w = size*p.width*(p.mist ? 1+air*2 : .84+rise*.86);
        // 높이 날린 안개는 넓어지는 만큼 빠르게 옅어진다.
        var alpha = fade*Math.min(1,air*28,-landed*19)*(p.mist ? .78*drag : 1);
        var speed = b.carry*drag-p.back;
        var angle = Math.atan2(b.fy*speed+b.fx*velocity*b.tilt-lift+plume.gravity*air,b.fx*speed-b.fy*velocity);
        sprayFleck(ctx,px,py-size*rise,w*(p.mist ? 1 : 1.48),w*.73,angle,alpha,p.mist,p.phase);
      }
    }
  };

  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function bez(a, b, c, d, t) { var u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; }
  /** 하늘: 배웅하는 갈매기 떼와 글귀 (sea.js drawOverlay 맨 위). pp = 기함 화면 자리 */
  VF.drawSky = function (st, ctx, pp, h, L, toScreen) {
    var v = st.vfx, so = v && v.sendoff; if (!so) return;
    var cf = C(), img = sheet('departure_gull'), c = G.CITY_DATA[so.city];
    var cp = c && toScreen ? toScreen(c.lon, c.lat) : [pp[0] - Math.cos(h) * L * 3, pp[1] + Math.sin(h) * L * 3];
    var fx = Math.cos(h), fy = -Math.sin(h), lx = -Math.sin(h), ly = -Math.cos(h);
    if (img) {
      var sil = silhouette(img), list = [];
      so.gulls.forEach(function (g) {
        var tt = (so.t - g.delay) / g.T; if (tt <= 0 || tt >= 1) return;
        var x, y;
        if (g.circle) {
          // 항구에서 날아와 기함 위를 한 바퀴 반 돌고 앞으로 멀어진다
          var ang = g.a0 + g.dir * tt * Math.PI * 3, rr = L * (1.25 + 0.35 * Math.sin(tt * 7));
          var ox = pp[0] + fx * L * 0.2 + Math.cos(ang) * rr, oy = pp[1] + fy * L * 0.2 + Math.sin(ang) * rr * 0.78;
          var inK = U.clamp(tt / 0.22, 0, 1), outK = U.clamp((tt - 0.78) / 0.22, 0, 1);
          x = cp[0] + (ox - cp[0]) * ease(inK); y = cp[1] + (oy - cp[1]) * ease(inK);
          x += fx * L * 7 * outK * outK; y += fy * L * 7 * outK * outK;
        } else {
          // 항구 → 함대 위 → 뱃머리 앞쪽 멀리 (앞의 두 점은 항구, 뒤의 두 점은 지금 배의 자리와 방향을 따른다)
          var p0x = cp[0] + g.jx * L * 1.6, p0y = cp[1] + g.jy * L * 1.6;
          var p1x = (cp[0] + pp[0]) / 2 + lx * g.side * L * 1.8, p1y = (cp[1] + pp[1]) / 2 + ly * g.side * L * 1.8;
          var p2x = pp[0] + fx * L * 1.2 - lx * g.side * L * 1.3, p2y = pp[1] + fy * L * 1.2 - ly * g.side * L * 1.3;
          var p3x = pp[0] + fx * L * g.far + lx * L * g.spread, p3y = pp[1] + fy * L * g.far + ly * L * g.spread;
          var e = ease(tt);
          x = bez(p0x, p1x, p2x, p3x, e); y = bez(p0y, p1y, p2y, p3y, e);
        }
        var vx = g.px == null ? fx : x - g.px, vy = g.py == null ? fy : y - g.py; g.px = x; g.py = y;
        var near = g.circle ? 0.75 + 0.35 * Math.sin(Math.min(1, tt * 1.3) * Math.PI) + (tt > 0.78 ? (tt - 0.78) * 2.5 : 0) : 0.5 + 0.9 * ease(tt);
        var alpha = Math.min(1, tt / 0.08) * Math.min(1, (1 - tt) / 0.18);
        list.push({ g: g, x: x, y: y, vx: vx, vy: vy, near: near, alpha: alpha, tt: tt });
      });
      list.sort(function (a, b) { return a.near - b.near; });      // 가까운(큰) 갈매기를 나중에
      var tms = so.t * 1000;
      list.forEach(function (o) {
        var g = o.g, w = L * cf.gullSize * g.size * o.near, sc = w / CELL;
        var glide = Math.sin(so.t * 1.3 + g.a0) > 0.72 && o.tt > 0.2;          // 가끔 날개를 편 채 미끄러진다
        var f = glide ? 0 : (g.phase + Math.floor(tms / (cf.gullFrameMs * g.flap * (o.tt < 0.25 ? 0.8 : 1)))) % 8;
        var flip = o.vx < 0 ? -1 : 1, tilt = U.clamp(Math.atan2(o.vy, Math.abs(o.vx) + 1e-3), -0.45, 0.45) * flip;
        var alt = 0.35 + 0.65 * o.near;                                        // 높이 날수록 그림자가 멀고 옅다
        // 바다에 드리운 그림자
        ctx.save(); ctx.globalAlpha = 0.16 * o.alpha / (0.6 + alt * 0.5);
        ctx.translate(o.x + L * 0.55 * alt, o.y + L * 0.75 * alt); ctx.rotate(tilt); ctx.scale(flip * 0.85, 0.55);
        frame(ctx, sil, f, -CELL * sc / 2, -CELL * sc / 2, CELL * sc, CELL * sc);
        ctx.restore();
        // 갈매기
        ctx.save(); ctx.globalAlpha = o.alpha;
        ctx.translate(o.x, o.y); ctx.rotate(tilt); ctx.scale(flip, 1);
        frame(ctx, img, f, -CELL * sc / 2, -CELL * sc / 2, CELL * sc, CELL * sc);
        ctx.restore();
      });
    }
    // 글귀: 「모항 리스본을 떠나다」
    if (cf.title) {
      var t = so.t, a = U.clamp((t - 0.5) / 0.8, 0, 1) * U.clamp((cf.sendoffSec - 0.6 - t) / 1.2, 0, 1);
      if (a > 0) {
        var fam = getComputedStyle(document.body).fontFamily, cx = G.Viewport.cx, cy = 132;
        ctx.save(); ctx.globalAlpha = a;
        var g2 = ctx.createLinearGradient(cx - 420, 0, cx + 420, 0);
        g2.addColorStop(0, 'rgba(12,18,30,0)'); g2.addColorStop(0.2, 'rgba(12,18,30,.55)'); g2.addColorStop(0.8, 'rgba(12,18,30,.55)'); g2.addColorStop(1, 'rgba(12,18,30,0)');
        ctx.fillStyle = g2; ctx.fillRect(cx - 420, cy - 44, 840, 88);
        ctx.strokeStyle = 'rgba(217,180,95,.7)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx - 300, cy - 40); ctx.lineTo(cx + 300, cy - 40); ctx.moveTo(cx - 300, cy + 40); ctx.lineTo(cx + 300, cy + 40); ctx.stroke();
        ctx.textAlign = 'center';
        ctx.font = '700 34px ' + fam; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,8,4,.7)';
        var line = '모항 ' + so.name + U.jx(so.name, '을/를') + ' 떠나다';
        ctx.strokeText(line, cx, cy + 4); ctx.fillStyle = '#f3dc9c'; ctx.fillText(line, cx, cy + 4);
        ctx.font = '500 16px ' + fam; ctx.fillStyle = 'rgba(242,231,204,.9)';
        ctx.fillText(so.date + ' · 배 ' + so.ships + '척 · 선원 ' + so.crew + '명 — 갈매기들이 배웅한다', cx, cy + 30);
        ctx.restore();
      }
    }
  };
})(window.G = window.G || {});
