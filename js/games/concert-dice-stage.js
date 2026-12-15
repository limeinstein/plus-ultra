(function (G) {
  'use strict';

  const fx = G.FX.concertDice;
  const W = fx.width;
  const H = fx.height;
  const FLOOR = fx.floor;
  const LEFT = fx.left;
  const RIGHT = W - LEFT;
  const CEILING = fx.ceiling;
  const STEP = fx.step;
  const GRAVITY = fx.gravity;
  const REST_TIME = fx.restTime;
  const RADIUS = fx.radius;
  const bounce = fx.rebound;
  const instrumentFx = fx.instrument;
  const impact = fx.impact;
  // 등불 앞에서 모자 챙, 두건, 머리카락과 소매의 모양이 서로 다른 윤곽을 만든다.
  const fanHeads = [
    'M-11 14 -12 3 Q-18 1-20-1 L-14-6 -10-17 Q-1-20 12-16 L16-6 22-2 Q21 2 13 4 L11 14 7 18-6 18Z',
    'M-9 13 Q-17 9-16-3 Q-17-13-7-17 Q3-20 12-14 Q17-10 15-4 L18 2 13 3 Q14 12 7 14 L9 21-7 21Z',
    'M-12 15 Q-21 10-15 4 Q-20 0-17-5 Q-20-11-12-15 Q-10-21-5-18 Q2-21 7-17 Q15-18 15-11 Q20-9 16-4 Q20 0 15 4 Q20 12 12 16 L7 20-7 19Z',
    'M-15 12 Q-14 2-12-4 Q-18-12-8-17 Q4-22 14-12 Q18-6 15 0 Q16 7 19 9 L14 15 9 10 6 20-9 20Z',
    'M-9 16 Q-14 11-13 3 L-16 0-14-6 Q-13-14-3-17 Q8-20 13-11 L13-1 17 3 12 5 Q13 11 8 13 L7 19-7 19Z',
    'M-11 15 Q-13 8-12 1 L-17-2 Q-21-8-15-12 Q-9-17 4-15 Q16-17 18-8 L16 0 11 2 Q12 12 6 14 L7 19-7 19Z'
  ].map(path => new Path2D(path));
  const fanCoat = new Path2D('M-7 12 -12 17 Q-24 18-28 30 L-32 76 H32 L28 31 Q25 20 12 17 L7 12Z');
  const fanCollar = new Path2D('M-25 32 Q-21 23-11 20 L0 27 11 20 Q21 22 25 31 M-14 23 -10 31 0 29');
  const fanPalm = new Path2D('M-4 1 Q-6-2-6-5 L-9-9 Q-10-12-8-12 L-5-9-6-16 Q-6-19-4-18 L-2-11-1-20 Q0-22 1-20 L2-11 4-18 Q6-19 6-16 L5-9 8-13 Q10-13 9-10 L6-3 Q5 0 3 2Z');
  const fanFist = new Path2D('M-5 2 -6-5 Q-8-9-5-12 L3-12 Q8-11 7-7 L5 1 2 3Z');
  const fanClap = new Path2D('M-4 2 Q-4-3-6-6 L-7-12 Q-8-14-6-15 L-3-10-3-17 Q-2-19 0-18 L5-16 5-8 Q6-3 3 2Z');
  // 손 위치와 손 모양. 이웃끼리 같은 박자로 움직이지 않도록 각자 위상을 달리한다.
  const fanGestures = [
    [[26, -27, 'palm'], [23, 4, 'fist']],
    [[8, -41, 'clap'], [8, -41, 'clap']],
    [[23, -40, 'fist'], [32, -22, 'palm']],
    [[28, 2, 'palm'], [29, -32, 'palm']],
    [[36, -12, 'fist'], [12, -34, 'fist']],
    [[13, -35, 'clap'], [13, -35, 'clap']]
  ];
  const fanColors = [
    { cloth: '#231a24', shade: '#39303b', rim: '#aa7c5c7d' },
    { cloth: '#13121c', shade: '#262231', rim: '#9c725b73' },
    { cloth: '#261a24', shade: '#3c2833', rim: '#af785d80' },
    { cloth: '#171820', shade: '#2a3038', rim: '#ac815d75' }
  ];
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const length = v => Math.hypot(...v);
  function unit(v) {
    const norm = length(v);
    return v.map(n => n / norm);
  }
  const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
  const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
  const axisAngle = (axis, angle) => [...axis.map(n => n * Math.sin(angle / 2)), Math.cos(angle / 2)];
  const viewTilt = axisAngle([1, 0, 0], fx.viewTilt);
  const around = ([a, b, c, d], [x, y, z, w]) => [
    d * x + a * w + b * z - c * y,
    d * y - a * z + b * w + c * x,
    d * z + a * y - b * x + c * w,
    d * w - a * x - b * y - c * z
  ];

  function rotationBetween(from, to) {
    const cosine = dot(from, to);
    if (cosine < -0.99999) {
      const spare = Math.abs(from[0]) < .9 ? [1, 0, 0] : [0, 1, 0];
      return [...unit(cross(from, spare)), 0];
    }
    return unit([...cross(from, to), 1 + cosine]);
  }

  function rotate(q, v) {
    const qs = q.slice(0, 3);
    const twist = cross(qs, v).map(n => n * 2);
    const offset = cross(qs, twist);
    return v.map((n, i) => n + q[3] * twist[i] + offset[i]);
  }

  function randomPose() {
    const split = Math.random();
    const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 2;
    const lower = Math.sqrt(1 - split), upper = Math.sqrt(split);
    return [lower * Math.sin(a), lower * Math.cos(a), upper * Math.sin(b), upper * Math.cos(b)];
  }

  function facingFace(model, q, direction) {
    const local = rotate([-q[0], -q[1], -q[2], q[3]], direction);
    let best = -Infinity, result;
    for (const face of model.faces) {
      const alignment = dot(local, face.normal);
      if (alignment > best) { best = alignment; result = face; }
    }
    return result;
  }

  function faceNumber(face, bonuses) {
    return face.value + (bonuses?.get(face) || 0);
  }

  function faceValue(die, q) {
    // 사면체에서는 바닥 면의 맞은편 꼭짓점이 위로 드러난다.
    const direction = die.model.faces.length === 4 ? [0, -1, 0] : [0, 1, 0];
    return faceNumber(facingFace(die.model, q, direction), die.bonuses);
  }

  function faceUp(normal) {
    return Math.abs(normal[1]) > .96 ? [0, 0, 1] : [0, 1, 0];
  }

  function frontPose(face) {
    const q = rotationBetween(unit(face.normal), [0, 0, 1]);
    const up = rotate(q, faceUp(face.normal));
    return around(axisAngle([0, 0, 1], Math.atan2(up[0], up[1])), q);
  }

  function interpolatePose(a, b, t) {
    const sign = dot(a, b) < 0 ? -1 : 1;
    return unit(a.map((n, i) => mix(n, b[i] * sign, t)));
  }

  function tint(hex, light) {
    const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return 'rgb(' + channels.map(n => Math.round(clamp(n * light, 0, 255))).join(',') + ')';
  }

  function polygon(ctx, points) {
    ctx.beginPath();
    for (const [i, point] of points.entries()) {
      if (i === 0) ctx.moveTo(point[0], point[1]);
      else ctx.lineTo(point[0], point[1]);
    }
    ctx.closePath();
  }

  function drawDie(ctx, model, q, x, y, radius, detailed, danger, bonuses) {
    const vertices = model.vertices.map(v => rotate(q, v));
    const lit = model.faces.map(face => ({ face, normal: rotate(q, face.normal) }))
      .filter(item => item.normal[2] > .001)
      .sort((a, b) => a.normal[2] - b.normal[2]);
    for (const {face, normal} of lit) {
      const points = face.ids.map(id => [x + vertices[id][0] * radius, y - vertices[id][1] * radius]);
      const mid = points.reduce(([sx, sy], p) => [sx + p[0] / points.length, sy + p[1] / points.length], [0, 0]);
      const light = .61 + .55 * Math.max(0, dot(normal, [-.36, .60, .71]));
      const color = danger ? '#be453f' : model.color;
      polygon(ctx, points);
      if (detailed) {
        const polish = ctx.createLinearGradient(mid[0] - radius * .45, mid[1] - radius * .48,
          mid[0] + radius * .40, mid[1] + radius * .43);
        polish.addColorStop(0, tint(color, light + .27));
        polish.addColorStop(.48, tint(color, light));
        polish.addColorStop(1, tint(color, light * .58));
        ctx.fillStyle = polish;
      } else ctx.fillStyle = tint(color, light);
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.lineWidth = detailed ? 1.45 : 1.1;
      ctx.strokeStyle = '#29201a';
      ctx.stroke();
      if (!detailed) continue;
      const nearEdge = points.map(p => [mix(p[0], mid[0], .09), mix(p[1], mid[1], .09)]);
      polygon(ctx, nearEdge);
      ctx.lineWidth = 1;
      ctx.strokeStyle = tint(color, light + .31);
      ctx.stroke();
      if (normal[2] < .38) continue;
      const up = rotate(q, faceUp(face.normal));
      const typeScale = face.ids.length === 3 ? .39 : face.ids.length === 5 ? .50 : .59;
      polygon(ctx, nearEdge);
      ctx.save();
      ctx.clip();
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3cd';
      ctx.strokeStyle = danger ? '#4a1119' : '#211828';
      ctx.lineWidth = face.ids.length === 3 ? 2 : 2.8;
      if (model.faces.length === 4) {
        ctx.font = '900 ' + (radius * .29) + 'px "Malgun Gothic", sans-serif';
        for (const [i, [px, py]] of points.entries()) {
          const corner = model.faces.find(side => !side.ids.includes(face.ids[i]));
          const value = faceNumber(corner, bonuses);
          const tx = mix(mid[0], px, .57), ty = mix(mid[1], py, .57);
          ctx.strokeText(value, tx, ty);
          ctx.fillText(value, tx, ty);
        }
      } else {
        ctx.translate(...mid);
        ctx.rotate(Math.atan2(up[0], up[1]));
        ctx.scale(Math.sqrt(normal[2]), 1);
        ctx.font = '900 ' + (radius * typeScale) + 'px "Malgun Gothic", sans-serif';
        const value = faceNumber(face, bonuses);
        ctx.strokeText(value, 0, .5);
        ctx.fillText(value, 0, .5);
      }
      ctx.restore();
    }
  }

  function icon(canvas, model) {
    const ctx = canvas.getContext('2d');
    const rotation = around(axisAngle(unit([1, 1, 0]), .47), frontPose(model.faces[0]));
    drawDie(ctx, model, rotation, canvas.width / 2, canvas.height / 2, canvas.width * .45, false);
  }

  class Stage {
    constructor(canvas, targets, rails, onHit, onRest, onBoost, nearFloor) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.targets = targets;
      this.rails = rails;
      this.onHit = onHit;
      this.onRest = onRest;
      this.onBoost = onBoost;
      this.nearFloor = nearFloor;
      this.motion = matchMedia('(prefers-reduced-motion: reduce)');
      this.crowd = 0;
      this.aspect = 1;
      this.births = [];
      this.clock = 0;
      this.clear();
      this.resize = new ResizeObserver(() => {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(canvas.clientWidth * ratio);
        canvas.height = Math.round(canvas.clientHeight * ratio);
        // 넓고 낮은 무대에서도 주사위와 눈금이 납작해지지 않게 그릴 때만 비율을 보정한다.
        this.aspect = Math.sqrt(Math.max(1, canvas.width * H / (Math.max(1, canvas.height) * W)));
        this.render();
      });
      this.resize.observe(canvas);
    }

    destroy() {
      this.resize.disconnect();
      this.stop();
      for (const rail of this.rails) rail.getAnimations().forEach(animation => animation.cancel());
    }

    clear() {
      this.targets.replaceChildren();
      this.boardShake?.cancel();
      this.rubberUntil = 0;
      this.dice = [];
      this.contacts = new Set();
      this.particles = [];
      this.waves = [];
      this.labels = [];
      this.hands = [];
      this.shake = 0;
      this.shakeDir = 0;
      this.shakeTime = 0;
      this.render();
    }

    dropWave(model, count, batch, effects, blankChance) {
      const used = new Set(this.dice.filter(die => !die.settled && !die.cancelled).map(die => die.index));
      const size = Math.min(batch, count - used.size, fx.dropLanes.length);
      if (size <= 0) return 0;
      const lanes = [...fx.dropLanes];
      let dropped = 0;
      for (let index = 0; index < count && dropped < size; index++) {
        if (used.has(index)) continue;
        const [lane] = lanes.splice(Math.floor(Math.random() * lanes.length), 1);
        this.drop(model, index, lane, effects, Math.random() < blankChance);
        dropped++;
      }
      return dropped;
    }

    drop(model, index, lane, effects, danger) {
      const beat = Math.sin(this.clock * 2.9 + index * 2.4);
      const swing = Math.abs(lane) === 1 ? -lane : Math.sign(lane) || (beat < 0 ? -.48 : .48);
      const entry = fx.drop;
      const die = {
        model, index, effects, danger: danger && this.clock >= this.rubberUntil,
        bonuses: new Map(), born: this.clock, changeAt: -Infinity,
        radius: RADIUS, x: W / 2 + lane * fx.dropSpread + beat * 12, y: entry.height + beat * 20,
        vx: swing * (entry.across + index * 12 + beat * 32), vy: -entry.down + beat * 25,
        spin: [3.8 + index * .44, 4.7 * swing, -4.1 * swing].map(n => n * entry.spin),
        q: randomPose(),
        nextTapAt: 0, bounces: 0, boosted: false, rest: 0, settled: false, trail: [], trailClock: 0
      };
      const previous = this.dice.findIndex(d => d.index === index);
      if (previous < 0) this.dice.push(die);
      else this.dice[previous] = die;
      this.activate(die);
      return die;
    }

    activate(die) {
      const target = document.createElement('button');
      target.type = 'button';
      target.className = 'die-target';
      target.addEventListener('pointerdown', event => {
        if (event.button === 0) this.onBoost(die);
      });
      target.addEventListener('click', event => {
        if (event.detail === 0) this.onBoost(die);
      });
      this.targets.append(target);
      die.target = target;
      this.describeTarget(die);
    }

    describeTarget(die) {
      if (!die.target) return;
      const value = die.danger ? 0 : faceValue(die, die.q);
      if (die.targetValue === value) return;
      die.targetValue = value;
      die.target.style.zIndex = die.danger ? '2' : '1';
      const label = die.danger ? '{n}번 주사위 받아치기 · 0점 꽝' : '{n}번 주사위 받아치기 · 눈 {face}';
      die.target.setAttribute('aria-label', G.T(label, { n: die.index + 1, face: value }));
    }

    boost(die, saved) {
      if (saved) die.danger = false;
      die.changeAt = this.clock;
      die.changeColor = saved ? '#81f1c8' : '#ffe7a6';
      this.describeTarget(die);
      die.boosted = true;
      this.relaunch(die, saved ? 'rescue' : 'tap', bounce.tapSpeed);
      this.actionLabel(die, saved ? G.T('꽝 구제') : '♪', saved ? '#b2f7df' : '#ffdfa0');
    }

    playInstrument(family, duration) {
      const active = this.dice.filter(die => die.target);
      if (family === 'drum') this.shakeBoard(active);
      if (family === 'wind') this.liftDice(active);
      if (family === 'strings') this.makeDiceBounce(active, duration);
    }

    shakeBoard(dice) {
      for (const die of dice) {
        for (const face of die.model.faces) {
          die.bonuses.set(face, (die.bonuses.get(face) || 0) + 1);
        }
        this.describeTarget(die);
        this.actionLabel(die, '+1', '#ffe1a0');
      }
      this.burst('floor', W / 2, FLOOR, 1);
      this.onHit('floor', 1, W / 2);
      if (!this.canShake()) return;
      this.boardShake?.cancel();
      const span = instrumentFx.drumShake;
      this.boardShake = this.canvas.parentElement.animate(
        [0, -span, span, -span * .6, span * .3, 0].map(x => ({ transform: `translateX(${x}px)` })),
        { duration: instrumentFx.drumShakeMs });
    }

    liftDice(dice) {
      for (const die of dice) {
        die.rest = 0;
        die.bounces = 0;
        die.windborne = true;
        die.launched = false;
        const aim = FLOOR + die.radius * instrumentFx.windClearance;
        const lift = Math.sqrt(2 * GRAVITY * Math.max(0, aim - die.y)) * instrumentFx.windLift;
        die.vy = Math.max(die.vy, lift);
        this.burst('wind', die.x, FLOOR, 1);
      }
    }

    makeDiceBounce(dice, duration) {
      this.rubberUntil = this.clock + duration;
      for (const die of dice) {
        const saved = die.danger;
        die.danger = false;
        this.describeTarget(die);
        if (saved) this.actionLabel(die, G.T('꽝 구제'), '#b2f7df');
        if (die.rest) this.relaunch(die, 'tap', instrumentFx.stringMinBounce);
      }
    }

    relaunch(die, type, speed) {
      die.bounces = 0;
      die.rest = 0;
      const apex = Math.max(die.y + 14, CEILING - die.radius - 12);
      const inward = die.x < W / 2 ? 1 : -1;
      // 바닥에서는 높이 쏘고 천장에 가까우면 옆으로 보낸다. 꼭대기부터는 원래 중력으로 떨어진다.
      die.launched = !die.windborne;
      const launch = Math.min(speed, Math.sqrt(2 * bounce.riseGravity * (apex - die.y)));
      die.vy = die.windborne ? Math.max(die.vy, launch) : launch;
      const sideSpeed = bounce.tapSide * (1.35 - .65 * launch / bounce.tapSpeed);
      const direction = die.x < 155 || die.x > W - 155 ? inward : Math.sign(die.vx) || inward;
      die.vx = direction * (sideSpeed + .24 * Math.abs(die.vx));
      const axis = unit([die.spin[0] * .32 + 6, die.spin[1] * .31 + direction * 4, die.spin[2] * .28 + direction * 9]);
      die.spin = axis.map(n => n * bounce.tapSpin);
      die.trail.length = 0;
      this.recordTrail(die);
      this.recoil(die, 0, 1, 1);
      this.shakeAt(impact.tapShake, -direction);
      die.flare = { type, until: this.clock + fx.flare[type].life };
      this.burst(type, die.x, FLOOR - die.y, 1, 0, -1);
    }

    crowdX(i) {
      return W * (.075 + .85 * ((.5 + i * .618034) % 1));
    }

    setCrowd(count) {
      for (let i = this.crowd; i < count; i++) this.births[i] = this.clock;
      this.crowd = count;
    }

    rescue(die) {
      let helper = 0;
      for (let i = 1; i < this.crowd; i++) {
        if (Math.abs(this.crowdX(i) - die.x) < Math.abs(this.crowdX(helper) - die.x)) helper = i;
      }
      const y = FLOOR - die.y;
      this.hands.push({ helper, x: die.x, y, life: fx.helpLife });
      die.danger = false;
      die.changeAt = this.clock;
      die.changeColor = '#81f1c8';
      this.describeTarget(die);
      this.relaunch(die, 'rescue', bounce.saveSpeed);
      this.actionLabel(die, G.T('관객의 손길'), '#b2f7df');
    }

    removeTarget(die) {
      if (!die.target) return;
      die.target.remove();
      die.target = null;
    }

    stop() {
      this.boardShake?.cancel();
      this.rubberUntil = 0;
      for (const die of this.dice) {
        if (die.settled) continue;
        this.removeTarget(die);
        die.cancelled = true;
      }
    }

    burst(type, x, y, power, nx = 0, ny = -1) {
      const { color, white, life: span, sparks } = fx.flare[type];
      const reduced = !this.canShake();
      const count = reduced ? 3 : Math.round(sparks * (.52 + power * .48));
      const angle = Math.atan2(ny, nx);
      const wind = type === 'wind';
      const spread = Math.PI * (wind ? .23 : type === 'clash' ? 2 : type === 'wall' || type === 'rescue' ? .99 : .81);
      // 불꽃의 난수는 주사위 눈과 관객 구제 확률에 섞이지 않게 따로 만든다.
      let seed = (Math.round(this.clock * 120) * 1664525 ^ Math.round(x * 71 + y * 113)) || 1;
      const mote = () => {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        return (seed >>> 0) / 4294967296;
      };
      for (let i = 0; i < count; i++) {
        const direction = angle + (mote() - .5) * spread;
        const velocity = (56 + mote() * 282) * (wind ? 2 : .46 + power * .69);
        const life = span * (.40 + mote() * .72);
        const glint = !reduced && i % 5 === 0;
        this.particles.push({ x, y, color: glint || i % 3 === 0 ? white : color,
          vx: Math.cos(direction) * velocity, vy: Math.sin(direction) * velocity,
          gravity: wind ? 0 : type === 'rescue' ? 236 : 406, life, duration: life, glint, size: .85 + mote() * 2.7 });
      }
      this.waves.push({ x, y, nx, ny, color, white, life: span, span, power, type });
    }

    label(x, y, text, color) {
      this.labels.push({ x: clamp(x, 58, W - 58), y, text, color, life: .78 });
    }

    actionLabel(die, text, color) {
      const y = FLOOR - die.y;
      const gap = die.radius + 48;
      this.label(die.x, y - gap > 48 ? y - gap : y + gap, text, color);
    }

    canShake() {
      return !this.motion.matches && G.Game?.state?.settings?.shake !== false;
    }

    shakeAt(amount, direction) {
      if (!this.canShake() || amount < this.shake) return;
      this.shake = amount;
      this.shakeDir = direction;
      this.shakeTime = 0;
    }

    impact(type, x, y, speed, direction) {
      const wall = type === 'wall';
      const power = clamp(speed / (wall ? impact.wallSpeed : impact.floorSpeed), .10, 1.18);
      this.burst(type, x, y, power, wall ? direction : 0, wall ? 0 : -1);
      this.onHit(type, power, x);
      if (!this.canShake()) return;
      this.shakeAt(power * fx.flare[type].shake, wall ? direction : 0);
      if (wall) {
        const rail = this.rails[direction > 0 ? 0 : 1];
        rail.getAnimations().forEach(animation => animation.cancel());
        rail.animate([
          { transform: 'scaleX(1.14)', filter: 'brightness(2.45) drop-shadow(0 0 9px #ffd187)' },
          { transform: 'scaleX(.97)', filter: 'brightness(1.42) drop-shadow(0 0 5px #e8a351)', offset: .36 },
          { transform: 'scaleX(1)', filter: 'brightness(1) drop-shadow(0 0 0 transparent)' }
        ], { duration: 265 });
      }
    }

    // 1초에 120번 계산하는 위치를 따라가되 꺾이는 지점은 빠짐없이 남긴다.
    recordTrail(die) {
      die.trailClock = 0;
      if (this.motion.matches) return;
      die.trail.push([die.x, die.y]);
      if (die.trail.length > fx.trail.samples) die.trail.shift();
    }

    recoil(die, nx, ny, strength) {
      const span = impact.spring;
      die.spring = { nx, ny, until: this.clock + span, span, strength: strength * impact.recoil };
    }

    strike(die, type, x, y, speed, direction) {
      const wall = type === 'wall';
      const force = clamp(speed / (wall ? impact.wallSpeed : impact.floorSpeed), .08, 1);
      this.recoil(die, direction, wall ? 0 : 1, force);
      this.recordTrail(die);
      if (force >= impact.threshold) die.flare = { type, until: this.clock + fx.flare[type].life };
      this.impact(type, x, y, speed, direction);
    }

    tickDie(die, dt) {
      if (die.cancelled || die.settled) return;
      die.previous = { x: die.x, y: die.y, q: die.q };
      if (die.rest) {
        die.rest += dt;
        const t = Math.min(1, die.rest / die.restDuration);
        die.q = interpolatePose(die.from, die.to, t * t * (3 - 2 * t));
        const vertices = die.model.vertices.map(v => rotate(die.q, v).map(n => n * die.radius));
        die.y = -Math.min(...vertices.map(v => v[1]));
        die.x = clamp(mix(die.restX, die.restEndX, 1 - (1 - t) ** 3),
          LEFT - Math.min(...vertices.map(v => v[0])), RIGHT - Math.max(...vertices.map(v => v[0])));
        if (t === 1) {
          die.settled = true;
          die.value = die.danger ? 0 : faceValue(die, die.q);
          this.removeTarget(die);
          this.onRest(die);
        }
        return;
      }
      const entering = !die.bounces && !die.launched && !die.windborne && this.clock - die.born < fx.drop.brakeTime;
      die.vx *= Math.exp(-(bounce.airDrag + (entering ? fx.drop.brake : 0)) * dt);
      die.vy -= (die.launched ? bounce.riseGravity : GRAVITY) * dt;
      if (die.vy <= 0) die.launched = false;
      die.x += die.vx * dt;
      die.y += die.vy * dt;
      const spin = length(die.spin);
      if (spin > .001) die.q = unit(around(axisAngle(die.spin.map(n => n / spin), spin * dt), die.q));
      die.spin = die.spin.map(n => n * Math.exp(-bounce.spinDrag * dt));
      const rubber = this.clock < this.rubberUntil;
      const r = die.radius;
      const vertices = rubber ? [[0, -r, 0], [0, r, 0], [-r, 0, 0], [r, 0, 0]] :
        die.model.vertices.map(v => rotate(die.q, v).map(n => n * r));
      const low = vertices.reduce((a, b) => a[1] < b[1] ? a : b);
      const top = Math.max(...vertices.map(v => v[1]));
      const left = vertices.reduce((a, b) => a[0] < b[0] ? a : b);
      const right = vertices.reduce((a, b) => a[0] > b[0] ? a : b);
      const wall = die.x + left[0] < LEFT ? 1 : die.x + right[0] > RIGHT ? -1 : 0;
      if (wall) {
        const edge = wall === 1 ? left : right;
        const boundary = wall === 1 ? LEFT : RIGHT;
        die.x = boundary - edge[0];
        if (die.vx * wall < 0) {
          const speed = Math.abs(die.vx);
          if (speed > 34) this.strike(die, 'wall', boundary, FLOOR - die.y - edge[1], speed, wall);
          die.vx = wall * (speed * bounce.wall + bounce.wallKick * clamp(speed / 300, 0, 1));
          die.vy += bounce.wallLift * clamp(speed / 415, 0, 1);
          die.spin = [die.spin[0] * .69 + edge[2] * .067, die.spin[1] * .48 - wall * 5.6,
            die.spin[2] * -.34 + wall * 8.3];
        }
      }
      if (die.windborne && die.vy < 0 && die.y + top <= CEILING) die.windborne = false;
      if (!die.windborne && die.y + top > CEILING) {
        die.y = CEILING - top;
        if (die.vy > 0) die.vy *= -bounce.ceiling;
        die.launched = false;
      }
      const altitude = die.y + low[1];
      if (die.vy < 0 && altitude > 0 && altitude < fx.helpHeight && this.nearFloor(die)) return;
      if (die.y + low[1] <= 0) {
        die.y = -low[1];
        if (die.vy < 0) {
          const speed = -die.vy;
          this.strike(die, 'floor', die.x + low[0], FLOOR, speed, 0);
          die.bounces++;
          if (!rubber && (die.bounces > bounce.floor.length || (die.bounces >= 2 && speed < bounce.stopSpeed))) {
            die.rest = dt;
            die.from = die.q;
            const floorFace = facingFace(die.model, die.q, [0, -1, 0]);
            die.to = unit(around(rotationBetween(unit(rotate(die.q, floorFace.normal)), [0, -1, 0]), die.q));
            die.restX = die.x;
            die.restEndX = this.landingSpot(die);
            die.restDuration = REST_TIME + Math.min(.24, Math.abs(die.restEndX - die.x) * .0018);
            return;
          }
          die.vy = rubber ? Math.max(speed * instrumentFx.stringRebound, instrumentFx.stringMinBounce) :
            speed * bounce.floor[die.bounces - 1];
          die.vx *= die.bounces === 1 ? .86 : .75;
          die.spin = [die.spin[0] * .67 + low[2] * .082, die.spin[1] * .71,
            die.spin[2] * .48 - low[0] * .090 + die.vx / die.radius * .26];
        }
      }
      die.trailClock += dt;
      if (die.trailClock >= fx.trail.interval) this.recordTrail(die);
    }

    landingSpot(die) {
      const left = LEFT + die.radius, right = RIGHT - die.radius;
      const desired = clamp(die.x + die.vx * .10, left, right);
      const space = die.radius * 1.84;
      const others = this.dice.filter(d => d !== die && d.rest && !d.cancelled).map(d => d.restEndX);
      const choices = [desired, ...others.flatMap(x => [x - space, x + space])];
      const valid = choices.filter(x => x >= left && x <= right && others.every(other => Math.abs(other - x) >= space - .01));
      return valid.sort((a, b) => Math.abs(a - desired) - Math.abs(b - desired))[0] ?? desired;
    }

    collideDice() {
      // 이미 바닥에서 구르는 주사위 위에 다른 주사위가 계속 걸리는 일을 막는다.
      const present = this.dice.filter(die => !die.rest && !die.cancelled);
      const touching = new Set();
      const bodySize = this.clock < this.rubberUntil ? 1 : bounce.diceRadius;
      for (let i = 0; i < present.length; i++) {
        const a = present[i];
        for (let j = i + 1; j < present.length; j++) {
          const b = present[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const distance = Math.hypot(dx, dy);
          const contact = (a.radius + b.radius) * bodySize;
          if (distance >= contact) continue;
          const pair = Math.min(a.index, b.index) + ':' + Math.max(a.index, b.index);
          touching.add(pair);
          const nx = distance > .001 ? dx / distance : 1;
          const ny = distance > .001 ? dy / distance : 0;
          const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          const impulse = Math.max(0, -speed) * (1 + bounce.diceRestitution) / 2;
          const correction = (contact - distance) / 2;
          this.pushDie(a, -nx, -ny, impulse, correction);
          this.pushDie(b, nx, ny, impulse, correction);
          if (speed < 0 && !this.contacts.has(pair)) this.clash(a, b, -speed, nx, ny);
        }
      }
      this.contacts = touching;
    }

    clash(a, b, speed, nx, ny) {
      this.addFacePoint(a, [nx, ny, 0]);
      this.addFacePoint(b, [-nx, -ny, 0]);
      if (speed < bounce.clashSpeed) return;
      const x = (a.x + b.x) / 2, y = FLOOR - (a.y + b.y) / 2;
      const power = clamp(speed / impact.clashSpeed, .25, 1);
      this.recoil(a, -nx, -ny, power);
      this.recoil(b, nx, ny, power);
      this.burst('clash', x, y, power, nx, -ny);
      this.onHit('clash', clamp(speed / 520, .18, .55), x);
    }

    addFacePoint(die, direction) {
      const face = facingFace(die.model, die.q, direction);
      const before = faceNumber(face, die.bonuses);
      die.bonuses.set(face, (die.bonuses.get(face) || 0) + 1);
      this.actionLabel(die, before + ' → ' + (before + 1), '#bae7ff');
    }

    pushDie(die, nx, ny, impulse, correction) {
      die.x = clamp(die.x + nx * correction, LEFT + die.radius * .65, RIGHT - die.radius * .65);
      die.y = Math.max(0, die.y + ny * correction);
      die.vx += nx * impulse;
      die.vy += ny * impulse;
      die.spin[2] = clamp(die.spin[2] + nx * impulse / die.radius * bounce.spinKick, -bounce.spinMax, bounce.spinMax);
    }

    tick(dt) {
      this.clock += dt;
      for (const die of this.dice) this.tickDie(die, dt);
      this.collideDice();
      for (const die of this.dice) this.describeTarget(die);
      this.shake *= Math.exp(-dt * 17);
      this.shakeTime += dt;
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        p.life -= dt;
      }
      for (const effect of [...this.waves, ...this.labels]) effect.life -= dt;
      this.particles = this.particles.filter(p => p.life > 0);
      this.waves = this.waves.filter(p => p.life > 0);
      this.labels = this.labels.filter(p => p.life > 0);
      for (const hand of this.hands) hand.life -= dt;
      this.hands = this.hands.filter(hand => hand.life > 0);
    }

    displayHeight(y, radius) {
      return y + (this.aspect - 1) * radius * clamp(1 - y / FLOOR, 0, 1);
    }

    render(alpha = 1) {
      const {ctx, canvas} = this;
      if (!canvas.width || !canvas.height) return;
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      this.drawCrowd();
      const motion = this.canShake() ? this.shake : 0;
      const shiftX = this.shakeDir * motion * Math.cos(this.shakeTime * 79);
      const shiftY = motion * Math.sin(this.shakeTime * 93) * .66;
      ctx.translate(shiftX, shiftY);
      for (const wave of this.waves) this.drawFlare(wave);
      const visible = this.dice.filter(die => !die.cancelled).map(die => {
        const past = die.previous || die;
        const y = mix(past.y, die.y, alpha);
        return { die, x: mix(past.x, die.x, alpha),
          y: this.displayHeight(y, die.radius),
          q: die.settled || alpha === 1 || past.q === die.q ? die.q : interpolatePose(past.q, die.q, alpha) };
      });
      for (const view of visible) this.drawShadow(view);
      // 빛꼬리는 모든 주사위 뒤에 둔다. 다른 주사위를 가로질러도 윗면과 번호를 읽을 수 있다.
      if (!this.motion.matches) for (const view of visible) this.drawTrail(view);
      // 붉은 징조가 있는 주사위는 겹쳐도 위에 그린다.
      visible.sort((a, b) => Number(a.die.danger) - Number(b.die.danger));
      for (const view of visible) this.drawMovingDie(view, shiftX, shiftY);
      for (const p of this.particles) {
        ctx.globalAlpha = p.life / p.duration;
        if (p.glint) {
          ctx.fillStyle = p.color;
          this.drawSpark(p.x, p.y, p.size * 2.1, Math.atan2(p.vy, p.vx));
        } else {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * .033, p.y - p.vy * .033);
          ctx.stroke();
        }
      }
      for (const label of this.labels) {
        ctx.globalAlpha = Math.min(1, label.life * 3);
        ctx.font = '700 24px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#2b1813';
        ctx.fillStyle = label.color;
        const y = label.y - (1 - label.life / .78) * 38;
        const halfWidth = ctx.measureText(label.text).width / 2 + 12;
        const x = clamp(label.x, halfWidth, W - halfWidth);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1 / this.aspect, this.aspect);
        ctx.strokeText(label.text, 0, 0);
        ctx.fillText(label.text, 0, 0);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      const badges = [];
      const badgeOrder = visible.slice().reverse().sort((a, b) => Number(a.die.settled) - Number(b.die.settled));
      for (const view of badgeOrder) badges.push(this.placeBadge(view, badges));
      for (const badge of badges.reverse()) this.drawBadge(badge);
      ctx.restore();
    }

    // 강한 타격이 닿은 곳에서만 부채살처럼 빛이 뻗는다. 벽과 바닥이면 무대 안쪽 절반만 그린다.
    drawRays(x, y, nx, ny, type, power, color, white, age) {
      const ctx = this.ctx, edge = type === 'floor' || type === 'wall';
      const t = age / impact.seconds;
      const reach = impact.radius * power * (1 - (1 - t) ** 3);
      const full = Math.PI * 2, step = full / impact.rays;
      const count = edge ? impact.rays / 2 : impact.rays;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1 / this.aspect, this.aspect);
      ctx.rotate(Math.atan2(ny, nx) + (edge ? (step - Math.PI) / 2 : 0));
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < count; i++) {
        const outer = reach * (i % 2 ? .72 : 1.12);
        const inner = outer * t * t;
        const half = (outer - inner) * .074;
        ctx.globalAlpha = (1 - t) * .93;
        ctx.fillStyle = i % 2 ? white : color;
        ctx.beginPath(); ctx.moveTo(inner, 0);
        ctx.lineTo(inner + half, -half); ctx.lineTo(outer, 0);
        ctx.lineTo(inner + half, half); ctx.closePath(); ctx.fill();
        ctx.rotate(step);
      }
      ctx.restore();
    }

    drawFlare({ x, y, nx, ny, type, color, white, life, span, power }) {
      const ctx = this.ctx;
      const reduced = !this.canShake();
      const t = 1 - life / span;
      const wall = type === 'wall';
      const floor = type === 'floor';
      const rescue = type === 'rescue';
      const strong = power >= impact.threshold;
      const radius = (wall ? 91 : floor ? 53 : rescue ? 134 : 92) * (.68 + power * .32);
      ctx.save();
      if (type === 'wind') {
        ctx.globalAlpha = (1 - t) * .72;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        for (const offset of [-28, 0, 28]) {
          const start = x + offset, rise = (65 + 240 * t) * (offset ? .78 : 1);
          ctx.beginPath();
          ctx.moveTo(start, y);
          ctx.bezierCurveTo(start - offset, y - rise * .28, start + offset, y - rise * .66, start, y - rise);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }
      if (!reduced) {
        if (strong && span - life < impact.seconds) {
          this.drawRays(x, y, nx, ny, type, power, color, white, span - life);
        }
        const glowRadius = radius * (.33 + t * .72);
        const glow = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
        glow.addColorStop(0, white);
        glow.addColorStop(.23, color);
        glow.addColorStop(1, 'transparent');
        ctx.globalAlpha = (floor ? .20 : .51) * (1 - t) ** 2;
        ctx.fillStyle = glow;
        ctx.fillRect(x - glowRadius, y - glowRadius, glowRadius * 2, glowRadius * 2);
      }
      const rings = reduced || (floor && !strong) ? 1 : rescue ? 3 : 2;
      const start = wall && nx < 0 ? Math.PI / 2 : -Math.PI / 2;
      for (let i = 0; i < rings; i++) {
        const wave = (t - i * .095) / (1 - i * .095);
        if (wave < 0) continue;
        const reach = strong && !reduced ? Math.max(radius, impact.radius) : radius;
        const r = reach * (.11 + .89 * (1 - (1 - wave) ** 2));
        ctx.globalAlpha = (1 - wave) ** 1.8 * (reduced ? .41 : .92 - i * .17);
        ctx.lineWidth = (i === 0 ? 2.9 : 1.4) * (.65 + power * .35);
        ctx.strokeStyle = i === 0 ? white : color;
        ctx.beginPath();
        ctx.ellipse(x, y, wall ? r * .69 : r, floor ? r * .23 : wall ? r : r * .78,
          0, start, start + (wall ? Math.PI : Math.PI * 2));
        ctx.stroke();
      }
      if (!reduced && !floor && t < .43) {
        ctx.globalAlpha = (1 - t / .43) * .90;
        ctx.fillStyle = white;
        this.drawSpark(x, y, (wall ? 30 : 23) * power * (1 - t * .65), type === 'rescue' ? .28 : 0);
      }
      ctx.restore();
    }

    drawSpark(x, y, size, angle) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      polygon(ctx, [[-size, 0], [-size * .14, -size * .14], [0, -size * .62],
        [size * .14, -size * .14], [size, 0], [size * .14, size * .14],
        [0, size * .62], [-size * .14, size * .14]]);
      ctx.fill();
      ctx.restore();
    }
    drawCrowd() {
      // 빛을 등진 사람들을 두 줄로 겹쳐, 머리와 손의 윤곽만 드러낸다.
      for (let row = 0; row < 2; row++) {
        for (let i = row; i < this.crowd; i += 2) this.drawFan(i, row);
      }
    }

    drawFan(i, row) {
      const ctx = this.ctx;
      const still = this.motion.matches;
      const age = still ? 1 : clamp((this.clock - this.births[i]) / fx.fanRise, 0, 1);
      const pulse = still ? 0 : Math.sin(this.clock * (fx.fanPulse + i % 4 * .63) + i * 1.9);
      const pose = fanGestures[i % fanGestures.length];
      const s = (row ? 1.06 : .85) + (i % 4 - 1.5) * .055;
      const hand = this.hands.find(hand => hand.helper === i);
      const reachLife = hand ? Math.min(1, hand.life / fx.helpLife * 1.45) : 0;
      const homeX = this.crowdX(i);
      const homeY = H - (row ? 27 : 48) + i % 3 * 4 + (1 - age) ** 2 * 64;
      const lean = hand ? (hand.x - homeX) * .69 * reachLife : pulse * 2.4;
      const lift = hand ? Math.max(0, homeY - hand.y - 52) * reachLife : Math.max(0, pulse) * 4.4;
      const x = homeX + lean;
      const y = homeY - lift;
      const look = fanColors[(Math.floor(i / 2) + row) % fanColors.length];
      ctx.save();
      ctx.globalAlpha = age;
      ctx.lineCap = 'round';
      if (hand) {
        ctx.beginPath();
        ctx.moveTo(x - 22 * s, y + 32 * s);
        ctx.lineTo(x + 22 * s, y + 32 * s);
        ctx.quadraticCurveTo(x + 28 * s, y + 69 * s, homeX + 26 * s, H + 6);
        ctx.lineTo(homeX - 26 * s, H + 6);
        ctx.quadraticCurveTo(x - 27 * s, y + 70 * s, x - 22 * s, y + 32 * s);
        ctx.fillStyle = look.cloth;
        ctx.fill();
      }
      for (const [j, side] of [-1, 1].entries()) {
        const [spread, height, shape] = pose[j];
        const reaching = hand && side === (hand.x < homeX ? -1 : 1);
        const reach = reaching ? reachLife : 0;
        const wave = shape === 'clap' ? 5 * pulse : 4.5 * pulse * side;
        const ex = mix(x + side * (spread + wave) * s, hand ? hand.x : x, reach);
        const ey = mix(y + (height - pulse * 5) * s, hand ? hand.y : y, reach);
        const elbowX = mix(x + side * 32 * s, ex, reach * .56);
        const elbowY = mix(y + 12 * s, ey, .42);
        const upper = [x + side * 17 * s, y + 24 * s];
        ctx.beginPath();
        ctx.moveTo(...upper);
        ctx.lineTo(elbowX, elbowY);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = look.rim; ctx.lineWidth = 9.9 * s; ctx.stroke();
        ctx.strokeStyle = look.cloth; ctx.lineWidth = 7.8 * s; ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(...upper);
        ctx.lineTo(elbowX, elbowY);
        ctx.strokeStyle = look.rim; ctx.lineWidth = 15.4 * s; ctx.stroke();
        ctx.strokeStyle = look.cloth; ctx.lineWidth = 13.4 * s; ctx.stroke();
        ctx.fillStyle = look.cloth;
        this.drawHand(ex, ey, Math.atan2(ex - elbowX, elbowY - ey), s,
          reaching ? fanPalm : shape === 'clap' ? fanClap : shape === 'fist' ? fanFist : fanPalm, look.rim);
      }
      ctx.translate(x, y);
      ctx.rotate(still ? 0 : pulse * .057);
      ctx.scale(s, s);
      ctx.fillStyle = look.cloth;
      ctx.strokeStyle = look.rim;
      ctx.lineWidth = 1.3;
      ctx.fill(fanCoat); ctx.stroke(fanCoat);
      const coatLight = ctx.createLinearGradient(-24, 10, 16, 65);
      coatLight.addColorStop(0, look.shade);
      coatLight.addColorStop(1, look.cloth);
      ctx.fillStyle = coatLight; ctx.fill(fanCoat);
      ctx.strokeStyle = look.rim; ctx.lineWidth = 1.25; ctx.stroke(fanCollar);
      if (i % 3 === 1) {
        ctx.beginPath(); ctx.moveTo(-21, 27); ctx.quadraticCurveTo(-14, 43, 12, 66);
        ctx.strokeStyle = look.shade; ctx.lineWidth = 3.5;
        ctx.stroke();
      }
      if (Math.floor(i / 2) % 2) ctx.scale(-1, 1);
      const profile = fanHeads[(i * 5) % fanHeads.length];
      ctx.fillStyle = look.cloth; ctx.strokeStyle = look.rim; ctx.lineWidth = 1.55;
      ctx.fill(profile); ctx.stroke(profile);
      ctx.restore();
    }

    drawHand(x, y, angle, scale, path, rim) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.fill(path);
      ctx.strokeStyle = rim; ctx.lineWidth = 1.2; ctx.stroke(path);
      ctx.restore();
    }

    drawShadow(die) {
      const ctx = this.ctx;
      const height = clamp(die.y / 390, 0, 1);
      ctx.beginPath();
      ctx.ellipse(die.x, FLOOR + 3, 29 + height * 23, 5 + height * 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(16,8,5,' + (0.52 - height * .37) + ')';
      ctx.fill();
    }

    drawTrail({ die, x, y }) {
      if (die.rest || die.trail.length < 2) return;
      const fxTrail = fx.trail;
      const speed = clamp((Math.hypot(die.vx, die.vy) - fxTrail.threshold) / (fxTrail.fullSpeed - fxTrail.threshold), 0, 1);
      if (!speed) return;
      const ctx = this.ctx;
      const flare = die.flare && die.flare.until > this.clock ? fx.flare[die.flare.type] : null;
      const color = die.danger ? '#ff5547' : flare ? flare.color : die.model.color;
      const points = die.trail.map(([px, py]) => [px, FLOOR - this.displayHeight(py, die.radius)]);
      points.push([x, FLOOR - y]);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      // 각 구간의 진행 방향에 직각으로 두 가닥을 벌려, 벽을 맞고 꺾여도 빛이 튕긴 자리를 따라간다.
      for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1], [x1, y1] = points[i];
        const dx = x1 - x0, dy = y1 - y0, length = Math.hypot(dx, dy);
        if (!length) continue;
        const t = i / (points.length - 1), strength = speed * t;
        const width = fxTrail.width * (flare ? 1.3 : .88) * (.15 + .85 * strength);
        ctx.strokeStyle = color;
        ctx.globalAlpha = strength * (flare ? .50 : .34);
        ctx.lineWidth = width * 1.7;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.strokeStyle = flare ? flare.white : color;
        ctx.globalAlpha = strength * .89;
        ctx.lineWidth = width * .23;
        ctx.stroke();
        if (strength > .12) {
          ctx.lineWidth = width * .1;
          ctx.beginPath();
          for (const side of [-1, 1]) {
            const offset = side * width * 1.18 / length;
            ctx.moveTo(x0 - dy * offset, y0 + dx * offset);
            ctx.lineTo(x1 - dy * offset, y1 + dx * offset);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    drawMovingDie(view, shiftX, shiftY) {
      const ctx = this.ctx;
      const { die, x, q } = view;
      const y = FLOOR - view.y;
      let dx = 0, dy = 0, squeeze = 0;
      const spring = die.spring;
      if (!this.motion.matches && spring && spring.until > this.clock && !die.settled) {
        const remain = (spring.until - this.clock) / spring.span;
        squeeze = Math.cos((1 - remain) * Math.PI * 2) * remain * spring.strength;
        dx = -squeeze * spring.nx * die.radius * .8 / this.aspect;
        dy = squeeze * spring.ny * die.radius * .8 * this.aspect;
      }
      ctx.save();
      ctx.translate(x + dx, y + dy);
      ctx.scale(1 / this.aspect, this.aspect);
      if (squeeze) {
        const angle = Math.atan2(-spring.ny, spring.nx);
        ctx.rotate(angle);
        ctx.scale(1 - squeeze, 1 + squeeze * .72);
        ctx.rotate(-angle);
      }
      if (!die.rest && !this.motion.matches) {
        const tilt = Math.atan2(-die.vy, die.vx);
        const stretch = clamp(Math.hypot(die.vx, die.vy) / fx.trail.fullSpeed, 0, 1) * fx.trail.stretch;
        ctx.rotate(tilt);
        ctx.scale(1 + stretch, 1 - stretch * .44);
        ctx.rotate(-tilt);
      }
      if (!die.settled && this.clock < this.rubberUntil) this.drawRubberBall(die, q);
      else drawDie(ctx, die.model, around(viewTilt, q), 0, 0, die.radius, true, die.danger, die.bonuses);
      ctx.restore();
      if (die.target) {
        const target = die.target;
        target.style.left = ((x + dx + shiftX) / W * 100) + '%';
        target.style.top = ((y + dy + shiftY) / H * 100) + '%';
        target.style.width = (die.radius * 2 / W * 100) + '%';
        target.style.height = (die.radius * 2 * this.aspect / H * 100) + '%';
      }
    }

    drawRubberBall(die, q) {
      const ctx = this.ctx, r = die.radius;
      const surface = ctx.createRadialGradient(-r * .32, -r * .43, r * .06, 0, 0, r);
      surface.addColorStop(0, '#f9fff7');
      surface.addColorStop(.38, tint(die.model.color, 1.3));
      surface.addColorStop(1, tint(die.model.color, .43));
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = surface;
      ctx.fill();
      ctx.strokeStyle = '#d0ffed';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `900 ${r * .68}px "Malgun Gothic", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#17222a';
      ctx.fillText(faceValue(die, q), 0, 1);
    }

    placeBadge(view, occupied) {
      const ctx = this.ctx;
      const { die, x } = view;
      const y = FLOOR - view.y;
      const danger = die.danger;
      const rolling = !danger && !die.settled;
      const text = String(danger ? 0 : die.value ?? faceValue(die, view.q ?? die.q));
      const changed = clamp(1 - (this.clock - die.changeAt) / fx.valueFlash, 0, 1);
      const key = die.target ? '#' + (die.index + 1) : '';
      const font = '900 ' + (danger ? 23 : 29) + 'px "Malgun Gothic", sans-serif';
      ctx.font = font;
      const width = Math.max(40, Math.ceil(ctx.measureText(text).width) + 18) + (key ? 27 : 0);
      const gap = die.radius + 13;
      const baseY = y - gap * this.aspect;
      const inner = Math.min(width / 2 + 4, 100);
      const choices = [[0, 0], [0, -38], [-width * .76, 0], [width * .76, 0], [0, -76],
        [-width * .80, -38], [width * .80, -38], [0, gap * 2]];
      let screenX, screenY;
      for (const [dx, dy] of choices) {
        screenX = clamp(x + dx, LEFT + inner, RIGHT - inner);
        screenY = clamp(baseY + dy * this.aspect, 20 * this.aspect, FLOOR - 1);
        if (!occupied.some(b => Math.abs(b.x - screenX) < (b.width + width) / 2 + 4 &&
          Math.abs(b.y - screenY) < 36 * this.aspect)) break;
      }
      return { x: screenX, y: screenY, dieX: x, dieY: y, width, key, font, text, danger, rolling,
        flash: changed, flashColor: die.changeColor || '#ffe7a6' };
    }

    drawBadge(badge) {
      const ctx = this.ctx;
      const { x, y, width, key, font, text, danger, rolling, flash, flashColor } = badge;
      const edge = danger ? '#ff9579' : flash > .08 ? flashColor : '#e9bd75';
      ctx.save();
      if (Math.abs(x - badge.dieX) > 21 || Math.abs(y - badge.dieY) > RADIUS + 23) {
        const dx = badge.dieX - x, dy = badge.dieY - y;
        const radius = Math.hypot(dx, dy) || 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(badge.dieX - dx / radius * RADIUS * .68, badge.dieY - dy / radius * RADIUS * .68);
        ctx.strokeStyle = danger ? '#ff9179c0' : '#e9bd759c';
        ctx.lineWidth = 1.4; ctx.stroke();
      }
      ctx.translate(x, y);
      ctx.scale(1 / this.aspect, this.aspect);
      ctx.translate(-x, -y);
      const panel = ctx.createLinearGradient(x, y - 16, x, y + 16);
      panel.addColorStop(0, danger ? '#9a342d' : '#293145');
      panel.addColorStop(1, danger ? '#4c1b23' : '#171a2a');
      ctx.beginPath();
      ctx.roundRect(x - width / 2, y - 16, width, 32, 6);
      ctx.fillStyle = panel;
      ctx.shadowColor = '#130c1bdd'; ctx.shadowBlur = 6;
      ctx.fill();
      if (flash > 0 && !this.motion.matches) {
        ctx.shadowBlur = 0;
        ctx.globalAlpha = flash * .29;
        ctx.fillStyle = flashColor;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.shadowBlur = 0;
      ctx.strokeStyle = edge;
      ctx.lineWidth = danger ? 2.1 : 1.6 + flash * 1.2;
      if (rolling) ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = font;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff5d5';
      ctx.fillText(text, x - (key ? 13 : 0), y);
      if (key) {
        const divider = x + width / 2 - 25;
        ctx.beginPath();
        ctx.moveTo(divider, y - 10); ctx.lineTo(divider, y + 10);
        ctx.lineWidth = 1; ctx.strokeStyle = edge; ctx.stroke();
        ctx.font = '700 13px "Malgun Gothic", sans-serif';
        ctx.fillStyle = danger ? '#ffddbe' : '#edc888';
        ctx.fillText(key, divider + 12, y);
      }
      ctx.restore();
    }
  }

  Stage.step = STEP;
  Stage.floor = FLOOR;
  Stage.icon = icon;
  G.HarborDiceStage = Stage;
})(window.G = window.G || {});
