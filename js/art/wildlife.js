/* 육상에서 가까이 만나는 동물. 발과 날개의 위치는 그릴 때만 계산한다. */
(function (G) {
  'use strict';
  var W = G.Wildlife = {}, tau = Math.PI * 2, art = {};
  function cfg() { return G.FX.wildlife; }
  function unit(x) { return Math.max(0, Math.min(1, x)); }
  function frac(x) { return x - Math.floor(x); }

  // 원화를 한 번만 잘라 둔다. 축소된 배포판의 좌표도 같은 기준으로 복원한다.
  function sprite(id) {
    var r = G.WILD_ATLAS[id];
    if (!r) return null;
    if (art[id]) return art[id];
    var key = 'animal-tracking/wild-' + r[0], img = G.Img.get(key);
    if (!img) return G.Img.pending(key) ? W.pending : null;
    var c = document.createElement('canvas'), w = r[3], h = r[4];
    c.width = c.height = 200;
    var x = (c.width - w) / 2, y = (c.height - h) / 2;
    var sx = img.naturalWidth / 768, sy = img.naturalHeight / 1152;
    c.getContext('2d').drawImage(img, r[1] * sx, r[2] * sy, w * sx, h * sy, x, y, w, h);
    var legs;
    if (r[6]) {
      legs = document.createElement('canvas');
      legs.width = 192; legs.height = 96;
      legs.getContext('2d').drawImage(img, (r[1] - 3) * sx, (r[2] + 189) * sy, 192 * sx, 96 * sy, 0, 0, 192, 96);
    }
    return art[id] = { image: c, legs: legs, id: id, dir: 1, bottom: (y + h) / c.height,
      x: x, y: y, w: w, h: h, joint: r[5], feet: r[6], tailEnd: r[7], noseEnd: r[8], insect: r[0] === 'insects' };
  }
  W.pending = {};
  W.art = function (d, opt) {
    var id = d.id;
    if (opt.pride) id = opt.pride.role === 'male' ? 'lion' : opt.pride.role === 'lioness' ? 'lioness' : 'lionCub';
    if (opt.sex === 'female' && cfg().females[id]) id = cfg().females[id];
    if (G.FX.animalEncounter.plumage[id] && opt.sex !== 'female') id += 'Male';
    if (opt.motion === 'idle' && (id === 'parrot' || id === 'budgie')) id += 'Idle';
    if (id === 'kingcobra') id = 'cobra';
    if (id === 'yak') id = 'yakNew';
    return sprite(id);
  };

  // 원화 속 두 관절의 중심을 실제로 디딜 위치에 맞춘다. 이음새는 살짝 겹친다.
  function bone(ctx, a, j, y, y2, x0, y0, x1, y1) {
    var angle = Math.atan2(x0 - x1, y1 - y0), length = Math.hypot(x1 - x0, y1 - y0);
    var overlap = Math.min(4, (y2 - y) * .52);
    var top = y === a.joint ? 0 : overlap, end = y2 === a.feet[j][2] ? 0 : overlap;
    ctx.save();
    ctx.translate(x0, y0); ctx.rotate(angle);
    ctx.drawImage(a.legs, j * 48, 4 + y - a.joint - top, 48, y2 - y + top + end,
      -24, -top - (top ? 0 : 4), 48, length + top + end + (top ? 0 : 4));
    ctx.restore();
  }
  W.walk = function (ctx, a, t, opt, kind) {
    var c = cfg().legs, step = kind.step, idle = opt.motion === 'idle';
    if (!a.feet || !step || opt.motion === 'climb') return false;
    var count = a.feet.length, n = a.image.width;
    var stride = Math.min(step.reach * n, (a.h - a.joint) * c.reach);
    var cycle = idle ? t * c.breath : t * kind.hz;
    // 길이 짧거나 출발·정지할 때도 걸은 거리만큼 발을 뒤로 민다.
    if (!idle && opt.travel != null) cycle = opt.travel / opt.size * n * step.contact / (2 * stride);
    var beat = cycle * tau;
    var pitch = Math.sin(beat) * c.roll * (idle ? .55 : 1);
    var sway = pitch * a.w * c.approach;
    var airborne = !idle && !kind.phases.some(function (offset) { return frac(cycle + offset) < step.contact; });
    var up = idle ? 0 : (a.h - a.joint) * c.bounce * Math.sin(beat * 2);
    if (airborne) {
      var hang = 1;
      kind.phases.forEach(function (offset) {
        var phase = frac(cycle + offset);
        hang = Math.min(hang, Math.min(phase - step.contact, 1 - phase) / c.takeoff);
      });
      up += unit(hang) * (kind.name === 'sprint' ? G.AnimalStride.sprintLift(cycle / kind.hz) : (step.arch || 0)) * n;
    }
    opt.airborne = airborne ? Math.max(0, up / n) : 0;
    function limb(i) {
      var l = a.feet[i], fore = count > 2 && i >= count / 2;
      var index = count === 2 ? i : [0, 2, 1, 3][i];
      var f = cycle + (kind.phases[index] || 0), p = frac(f);
      var planted = idle || p < step.contact, arc = unit((p - step.contact) / (1 - step.contact));
      var sweep = planted ? 1 - 2 * p / step.contact : -Math.cos(Math.PI * arc);
      var len = l[2] - a.joint, raised = planted ? 0 : Math.sin(arc * Math.PI);
      var lift = Math.min(len * c.swing, step.swing * n) * raised;
      var depth = (i % 2 ? -1 : 1) * (opt.depth || 0) * c.depth * len;
      var stepX = idle ? 0 : stride * sweep + depth;
      var stepY = -lift - (airborne ? up : 0);
      var hx = l[3] + sway, hy = a.joint - up + pitch * (l[3] - a.w / 2);
      var knee = a.joint + len * c.knee, ankle = a.joint + len * c.ankle;
      var ax = l[5] + stepX - len * c.toe * raised, ay = ankle + stepY;
      // 두 마디 길이와 발목까지의 거리로 무릎을 푼다. 앞발목과 뒷발목은 반대쪽으로 접힌다.
      var dx = ax - hx, dy = ay - hy, d = Math.max(1, Math.hypot(dx, dy));
      var top = Math.hypot(l[4] - l[3], knee - a.joint);
      var bottom = Math.hypot(l[5] - l[4], ankle - knee);
      var along = unit((top * top - bottom * bottom + d * d) / (2 * d * d));
      var bend = Math.min(len * c.bend, Math.sqrt(Math.max(0, top * top - along * along * d * d))) * (fore ? 1 : -1);
      var kx = hx + dx * along + bend * dy / d, ky = hy + dy * along - bend * dx / d;
      if (planted) {
        ctx.save(); ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#2d1f13'; ctx.globalAlpha *= c.pawShadow;
        ctx.beginPath(); ctx.ellipse(l[6] + stepX, l[2], Math.max(4, len * .21), 1.8, 0, 0, tau);
        ctx.fill(); ctx.restore();
      }
      bone(ctx, a, i, a.joint, knee, hx, hy, kx, ky);
      bone(ctx, a, i, knee, ankle, kx, ky, ax, ay);
      bone(ctx, a, i, ankle, l[2], ax, ay, l[6] + stepX, l[2] + stepY);
      if (planted && !idle && opt.foot) {
        opt.foot(i, Math.floor(f), (l[6] + stepX - a.w / 2) / n, (l[2] - a.h) / n);
      }
    }
    ctx.save(); ctx.scale(1 / n, 1 / n); ctx.translate(-a.w / 2, -a.h);
    for (var j = 1; j < count; j += 2) limb(j);
    // 등과 가슴은 숨을 쉬고 꼬리는 한 박자 늦게 따른다. 배 밑에서만 다리를 떼어 그린다.
    ctx.save();
    ctx.translate(a.w / 2 + sway, a.joint - up);
    ctx.rotate(pitch);
    ctx.scale(1, 1 + Math.sin(beat) * c.roll * (idle ? 1 : .5));
    ctx.translate(-a.w / 2, -a.joint);
    var tail = a.feet[0][0], nose = a.feet[count - 1][1];
    if (tail) {
      ctx.save(); ctx.translate(tail, a.joint); ctx.rotate(Math.sin(beat - 1) * c.sweep);
      ctx.drawImage(a.image, a.x, a.y, tail + 1, a.tailEnd, -tail, -a.joint, tail + 1, a.tailEnd);
      ctx.restore();
    }
    if (nose < a.w) ctx.drawImage(a.image, a.x + nose, a.y, a.w - nose, a.noseEnd, nose, 0, a.w - nose, a.noseEnd);
    ctx.drawImage(a.image, a.x + tail, a.y, nose - tail, a.joint + 3, tail, 0, nose - tail, a.joint + 3);
    ctx.restore();
    for (var i = 0; i < count; i += 2) limb(i);
    ctx.restore();
    return true;
  };
  function stroke(ctx, points, width, color) {
    ctx.lineWidth = width; ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }
  // 마디의 가운데는 둥글게 솟고 발끝으로 가늘어진다. 거미의 짧은 털은 마디를 따라 움직인다.
  function segment(ctx, x, y, u, v, width, shell, hairy) {
    var length = Math.hypot(u - x, v - y), r = width / 2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(v - y, u - x));
    ctx.fillStyle = shell; ctx.beginPath();
    ctx.moveTo(0, -r * .76);
    ctx.quadraticCurveTo(length * .46, -r * 1.43, length, -r * .54);
    ctx.quadraticCurveTo(length + r, 0, length, r * .54);
    ctx.quadraticCurveTo(length * .46, r * 1.36, 0, r * .76);
    ctx.quadraticCurveTo(-r * 1.45, 0, 0, -r * .76); ctx.fill();
    ctx.strokeStyle = hairy ? '#d99a5a99' : '#e9bc7999'; ctx.lineWidth = width * .16;
    ctx.beginPath(); ctx.moveTo(length * .06, -r * .56);
    ctx.quadraticCurveTo(length * .4, -r * .89, length * .8, -r * .4); ctx.stroke();
    if (hairy) {
      ctx.strokeStyle = '#311d18a6'; ctx.lineWidth = width * .098; ctx.beginPath();
      for (var h = 1; h < 15; h++) {
        var at = length * h / 16, sign = h % 2 ? 1 : -1;
        ctx.moveTo(at, sign * r * .68);
        ctx.lineTo(at + r * .59, sign * r * (h % 3 ? 1.19 : 1.43));
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // 등 쪽에서 본 벌레. 여섯 다리는 좌우 세 발씩 엇갈리고 거미는 네 쌍을 쓴다.
  W.insect = function (ctx, a, t, opt) {
    var c = cfg().insect, id = a.id, spider = id === 'tarantula', pairs = spider ? 4 : 3;
    var fly = opt.motion === 'fly', flight = fly && G.AnimalMotion.flight({ id: id }, t);
    var f = t * c.walkHz, wave = Math.sin(tau * f), firefly = id === 'fireflyriver';
    if (!fly && opt.travel != null) f = opt.travel / (opt.size * cfg().beetleScale * 4 * c.reach);
    var width = spider ? c.webWidth : c.legWidth;
    var shell = id === 'ds_518' ? '#642115' : spider ? '#4b291c' : id === 'ds_517' ? '#94511a' : '#2e211a';
    var mid = id === 'hercules' || id === 'giraffestag' ? .08 : -.015;
    var center = (a.w * .5 - a.joint) / a.image.width;
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
    ctx.rotate(wave * c.footLift);
    if (firefly) {
      var glow = ctx.createRadialGradient(0, .24, 0, 0, .24, .71);
      glow.addColorStop(0, c.glow); glow.addColorStop(.36, c.cast + '9e'); glow.addColorStop(1, c.cast + '00');
      ctx.globalAlpha = .68 + .32 * Math.sin(t * tau * c.pulseHz);
      ctx.fillStyle = glow; ctx.fillRect(-.73, -.5, 1.46, 1.5); ctx.globalAlpha = 1;
    }
    for (var side = -1; side <= 1; side += 2) {
      for (var i = 0; i < pairs; i++) {
        var row = 2 * i / (pairs - 1) - 1;
        var phase = frac(f + .5 * (i + (side > 0 ? 1 : 0)));
        var motion = fly ? .18 : 1;
        var planted = phase >= .25 && phase < .75;
        var reach = (planted ? (phase - .5) * 4 : -Math.sin(tau * phase)) * c.reach * motion;
        var raised = Math.max(0, Math.cos(tau * phase)) * c.footLift * motion;
        var spread = (fly ? .29 : .46) - .08 * Math.abs(row) - raised;
        var y = mid + row * .1, knee = mid + row * .22 + reach * .43;
        var end = mid + row * (fly ? .22 : .39) + reach + (fly ? .105 : 0);
        var joint = side * spread * (spider ? .65 : .62), toe = side * spread;
        var bend = row * (spider ? .083 : .055) - raised - (fly ? .05 : 0);
        segment(ctx, side * .065, y, joint, knee + bend, width * 1.15, shell, spider);
        segment(ctx, joint, knee + bend, toe, end, width * .81, shell, spider);
        segment(ctx, toe, end, toe + side * .025, end + row * .044 + .022, width * .51, '#2a1c17', false);
        if (!fly && opt.foot && planted) {
          // 더듬이 쪽을 앞으로 본 좌표다.
          opt.foot(i + (side > 0 ? pairs : 0), Math.floor(f + .5 * (i + (side > 0 ? 1 : 0))), -end, side * spread);
        }
      }
      if (!spider) {
        var tip = id === 'titanus' ? .55 : .23;
        stroke(ctx, [side * .035, -.28 + mid, side * .14, -.45 + mid, side * tip, -.49 + mid + .04 * wave], .013, shell);
      }
    }
    ctx.drawImage(a.image, center - .5, -.46, 1, 1);
    if (fly) {
      var beat = tau * flight.phase;
      for (var j = -1; j <= 1; j += 2) {
        ctx.save(); ctx.scale(j, 1); ctx.translate(.08, -.12);
        ctx.rotate(.18 + c.angle * Math.cos(beat));
        var span = c.wingLength * (.78 + .21 * Math.sin(beat));
        var wing = ctx.createLinearGradient(0, 0, span, 0);
        wing.addColorStop(0, '#efdca170'); wing.addColorStop(1, '#e9fffcbe');
        ctx.fillStyle = wing; ctx.strokeStyle = '#493520a0'; ctx.lineWidth = .012;
        ctx.beginPath(); ctx.ellipse(span / 2, 0, span / 2, c.wingWidth * (.68 + .28 * Math.sin(beat)), 0, 0, tau);
        ctx.fill(); ctx.stroke(); stroke(ctx, [0, 0, span * .85, -.03], .011, '#fff9dbcd');
        ctx.restore();
      }
    }
    if (id === 'ds_518') {
      ctx.save(); ctx.translate(0, -.3); ctx.rotate(wave * .13); ctx.fillStyle = '#699832';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-.38, -.03, -.41, -.48);
      ctx.quadraticCurveTo(.05, -.44, 0, 0); ctx.fill();
      stroke(ctx, [0, 0, -.38, -.45], .018, '#c0d374'); ctx.restore();
    }
    ctx.restore();
  };

  // 날갯짓마다 날개 끝은 높이가 크게 달라져도 가슴이 지나가는 선은 이어져야 한다.
  W.flight = function (ctx, d, t, opt) {
    var sky = cfg().sky, pose = G.AnimalMotion.flight(d, t);
    var bat = d.id === 'flyingfox';
    if (sky.anchors[d.id]) {
      var order = bat ? sky.batOrder : sky.craneOrder;
      var k = pose.active < sky.glideThreshold ? 1 : order[Math.floor(pose.phase * order.length)], a = sprite(d.id + k);
      if (!a || a === W.pending) return false;
      var anchor = sky.anchors[d.id][k];
      ctx.drawImage(a.image, -.5, -(a.y + a.h * anchor) / a.image.height, 1, 1);
      return true;
    }
    return G.Birds && G.Birds.drawFlight(ctx, d, pose, opt.sex);
  };
})(window.G = window.G || {});
