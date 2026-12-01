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

  function drawDie(ctx, model, q, x, y, radius, detailed) {
    const vertices = model.vertices.map(v => rotate(q, v));
    const lit = model.faces.map(face => ({ face, normal: rotate(q, face.normal) }))
      .filter(item => item.normal[2] > .001)
      .sort((a, b) => a.normal[2] - b.normal[2]);
    for (const {face, normal} of lit) {
      const points = face.ids.map(id => [x + vertices[id][0] * radius, y - vertices[id][1] * radius]);
      const mid = points.reduce(([sx, sy], p) => [sx + p[0] / points.length, sy + p[1] / points.length], [0, 0]);
      const light = .61 + .55 * Math.max(0, dot(normal, [-.36, .60, .71]));
      const color = face.value ? model.color : '#be453f';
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
      ctx.translate(...mid);
      ctx.rotate(Math.atan2(up[0], up[1]));
      ctx.scale(Math.sqrt(normal[2]), 1);
      ctx.font = '900 ' + (radius * typeScale) + 'px "Malgun Gothic", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3cd';
      ctx.strokeStyle = face.value ? '#211828' : '#4a1119';
      ctx.lineWidth = face.ids.length === 3 ? 2 : 2.8;
      ctx.strokeText(face.value || '×', 0, .5);
      ctx.fillText(face.value || '×', 0, .5);
      ctx.restore();
    }
  }

  function icon(canvas, model) {
    const ctx = canvas.getContext('2d');
    const face = model.faces.find(face => face.value);
    const rotation = around(axisAngle(unit([1, 1, 0]), .47), frontPose(face));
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
      this.blank = G.T('꽝');
      this.crowd = 0;
      this.births = [];
      this.clock = 0;
      this.clear();
      this.resize = new ResizeObserver(() => {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(canvas.clientWidth * ratio);
        canvas.height = Math.round(canvas.clientHeight * ratio);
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

    dropWave(model, count, batch, effects, roll) {
      const used = new Set(this.dice.filter(die => !die.settled && !die.cancelled).map(die => die.index));
      const size = Math.min(batch, count - used.size, fx.dropLanes.length);
      if (size <= 0) return 0;
      const lanes = [...fx.dropLanes];
      let dropped = 0;
      for (let index = 0; index < count && dropped < size; index++) {
        if (used.has(index)) continue;
        const [lane] = lanes.splice(Math.floor(Math.random() * lanes.length), 1);
        this.drop(model, roll(model), index, lane, effects);
        dropped++;
      }
      return dropped;
    }

    drop(model, value, index, lane, effects) {
      const beat = Math.sin(this.clock * 2.9 + index * 2.4);
      const swing = Math.abs(lane) === 1 ? -lane : Math.sign(lane) || (beat < 0 ? -.48 : .48);
      const die = {
        model, index, value, effects, maxFace: Math.max(...model.faces.map(face => face.value)),
        born: this.clock, revealAt: value ? this.clock + fx.rollReveal : this.clock, changeAt: -Infinity,
        radius: RADIUS, x: W / 2 + lane * fx.dropSpread + beat * 12, y: 306 + beat * 20,
        vx: swing * (407 + index * 12 + beat * 32), vy: 28 + beat * 25,
        spin: [3.8 + index * .44, 4.7 * swing, -4.1 * swing],
        q: axisAngle(unit([.4 + index * .2, .8, .3]), 1.3 + index * .73 + beat * .35),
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
      die.target.style.zIndex = die.value ? '1' : '2';
      die.target.setAttribute('aria-label', G.T(die.value ? '{n}번 주사위 받아치기 · 눈 {face}' : '{n}번 주사위 받아치기 · 꽝 징조', {
        n: die.index + 1, face: die.value
      }));
    }

    showValue(die, value, color) {
      const changed = die.value !== value || this.clock < die.revealAt;
      die.value = value;
      die.revealAt = this.clock;
      if (!changed) return;
      die.changeAt = this.clock;
      die.changeColor = color;
      this.describeTarget(die);
    }

    boost(die, nextValue) {
      const saved = !die.value && nextValue;
      this.showValue(die, nextValue, saved ? '#81f1c8' : '#ffe7a6');
      die.boosted = true;
      this.relaunch(die, saved ? 'rescue' : 'tap', bounce.tapSpeed);
      this.actionLabel(die, saved ? G.T('꽝 구제') : '♪', saved ? '#b2f7df' : '#ffdfa0');
    }

    relaunch(die, type, speed) {
      die.bounces = 0;
      die.rest = 0;
      const apex = Math.max(die.y + 14, CEILING - die.radius - 12);
      const inward = die.x < W / 2 ? 1 : -1;
      die.vy = clamp(Math.sqrt(2 * GRAVITY * (apex - die.y)), 115, speed);
      die.vx = die.x < 155 || die.x > W - 155 ? inward * 244 : die.vx * .58 + inward * 70;
      die.spin = [die.spin[0] * .55 + 5.3, die.spin[1] * .56 + inward * 3.3, die.spin[2] * .68 + inward * 5.3];
      die.spring = { axis: 'floor', until: this.clock + .16, span: .16, strength: .16 };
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

    rescue(die, value) {
      let helper = 0;
      for (let i = 1; i < this.crowd; i++) {
        if (Math.abs(this.crowdX(i) - die.x) < Math.abs(this.crowdX(helper) - die.x)) helper = i;
      }
      const y = FLOOR - die.y;
      this.hands.push({ helper, x: die.x, y, life: fx.helpLife });
      this.showValue(die, value, '#81f1c8');
      this.relaunch(die, 'rescue', bounce.saveSpeed);
      this.actionLabel(die, G.T('관객의 손길'), '#b2f7df');
    }

    removeTarget(die) {
      if (!die.target) return;
      die.target.remove();
      die.target = null;
    }

    stop() {
      for (const die of this.dice) {
        if (die.settled) continue;
        this.removeTarget(die);
        die.cancelled = true;
      }
    }

    burst(type, x, y, power, nx = 0, ny = -1) {
      const { color, white, life: span, sparks } = fx.flare[type];
      const reduced = this.motion.matches;
      const count = reduced ? 3 : Math.round(sparks * (.52 + power * .48));
      const angle = Math.atan2(ny, nx);
      const spread = type === 'wall' || type === 'rescue' ? Math.PI * .99 : Math.PI * .81;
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
        const velocity = (56 + mote() * 282) * (.46 + power * .69);
        const life = span * (.40 + mote() * .72);
        const glint = !reduced && i % 5 === 0;
        this.particles.push({ x, y, color: glint || i % 3 === 0 ? white : color,
          vx: Math.cos(direction) * velocity, vy: Math.sin(direction) * velocity,
          gravity: type === 'rescue' ? 236 : 406, life, duration: life, glint, size: .85 + mote() * 2.7 });
      }
      this.waves.push({ x, y, nx, color, white, life: span, span, power, type });
    }

    label(x, y, text, color) {
      this.labels.push({ x: clamp(x, 58, W - 58), y, text, color, life: .78 });
    }

    actionLabel(die, text, color) {
      const y = FLOOR - die.y;
      const gap = die.radius + 48;
      this.label(die.x, y - gap > 48 ? y - gap : y + gap, text, color);
    }

    impact(type, x, y, speed, direction) {
      const wall = type === 'wall';
      const power = clamp(speed / (wall ? 410 : 550), .10, 1.18);
      this.burst(type, x, y, power, wall ? direction : 0, wall ? 0 : -1);
      this.onHit(type, power, x);
      if (this.motion.matches) return;
      this.shake = Math.max(this.shake, power * fx.flare[type].shake);
      this.shakeDir = wall ? direction : 0;
      this.shakeTime = 0;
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

    strike(die, type, x, y, speed, direction) {
      const span = type === 'wall' ? .18 : .14;
      const strength = clamp(speed / 530, .12, 1) * (type === 'wall' ? .27 : .24);
      die.spring = { axis: type, normal: direction, until: this.clock + span, span, strength };
      die.trail.push([die.x, FLOOR - die.y]);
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
          this.removeTarget(die);
          this.onRest(die);
        }
        return;
      }
      die.vx *= Math.exp(-bounce.airDrag * dt);
      die.vy -= GRAVITY * dt;
      die.x += die.vx * dt;
      die.y += die.vy * dt;
      const spin = length(die.spin);
      if (spin > .001) die.q = unit(around(axisAngle(die.spin.map(n => n / spin), spin * dt), die.q));
      die.spin = die.spin.map(n => n * Math.exp(-bounce.spinDrag * dt));
      const vertices = die.model.vertices.map(v => rotate(die.q, v).map(n => n * die.radius));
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
      if (die.y + top > CEILING) {
        die.y = CEILING - top;
        if (die.vy > 0) die.vy *= -bounce.ceiling;
      }
      const altitude = die.y + low[1];
      if (die.vy < 0 && altitude > 0 && altitude < fx.helpHeight && this.nearFloor(die)) return;
      if (die.y + low[1] <= 0) {
        die.y = -low[1];
        if (die.vy < 0) {
          const speed = -die.vy;
          this.strike(die, 'floor', die.x + low[0], FLOOR, speed, 0);
          die.bounces++;
          if (die.bounces > bounce.floor.length || (die.bounces >= 2 && speed < bounce.stopSpeed)) {
            die.rest = dt;
            die.from = die.q;
            const rolled = die.model.faces.filter(face => face.value === die.value);
            const nearest = rolled.reduce((a, b) => rotate(die.q, a.normal)[2] > rotate(die.q, b.normal)[2] ? a : b);
            die.to = around(axisAngle([1, 0, 0], -.27), frontPose(nearest));
            die.restX = die.x;
            die.restEndX = this.landingSpot(die);
            die.restDuration = REST_TIME + Math.min(.24, Math.abs(die.restEndX - die.x) * .0018);
            return;
          }
          die.vy = speed * bounce.floor[die.bounces - 1];
          die.vx *= die.bounces === 1 ? .86 : .75;
          die.spin = [die.spin[0] * .67 + low[2] * .082, die.spin[1] * .71,
            die.spin[2] * .48 - low[0] * .090 + die.vx / die.radius * .26];
        }
      }
      die.trailClock += dt;
      if (die.trailClock >= .028) {
        die.trailClock = 0;
        die.trail.push([die.x, FLOOR - die.y]);
        if (die.trail.length > 9) die.trail.shift();
      }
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
      for (let i = 0; i < present.length; i++) {
        const a = present[i];
        for (let j = i + 1; j < present.length; j++) {
          const b = present[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const distance = Math.hypot(dx, dy);
          const contact = (a.radius + b.radius) * bounce.diceRadius;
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
          if (-speed >= bounce.clashSpeed && !this.contacts.has(pair)) this.clash(a, b, -speed);
        }
      }
      this.contacts = touching;
    }

    clash(a, b, speed) {
      const x = (a.x + b.x) / 2, y = FLOOR - (a.y + b.y) / 2;
      this.burst('clash', x, y, clamp(speed / 440, .45, 1));
      this.onHit('clash', clamp(speed / 520, .18, .55), x);
      for (const die of [a, b]) {
        if (!die.value || die.value >= die.maxFace) continue;
        this.showValue(die, die.value + 1, '#8eceff');
        this.actionLabel(die, '+1', '#bae7ff');
      }
    }

    pushDie(die, nx, ny, impulse, correction) {
      die.x = clamp(die.x + nx * correction, LEFT + die.radius * .65, RIGHT - die.radius * .65);
      die.y = Math.max(0, die.y + ny * correction);
      die.vx += nx * impulse;
      die.vy += ny * impulse;
      die.spin[2] += nx * impulse / (die.radius * 3);
    }

    tick(dt) {
      this.clock += dt;
      for (const die of this.dice) this.tickDie(die, dt);
      this.collideDice();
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

    render(alpha = 1) {
      const {ctx, canvas} = this;
      if (!canvas.width || !canvas.height) return;
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      this.drawCrowd();
      const motion = this.motion.matches ? 0 : this.shake;
      const shiftX = this.shakeDir * motion * Math.cos(this.shakeTime * 79);
      const shiftY = motion * Math.sin(this.shakeTime * 93) * .66;
      ctx.translate(shiftX, shiftY);
      for (const wave of this.waves) this.drawFlare(wave);
      const visible = this.dice.filter(die => !die.cancelled).map(die => {
        const past = die.previous || die;
        return { die, x: mix(past.x, die.x, alpha), y: mix(past.y, die.y, alpha),
          q: alpha === 1 || past.q === die.q ? die.q : interpolatePose(past.q, die.q, alpha) };
      });
      for (const view of visible) this.drawShadow(view);
      // 붉은 징조가 있는 주사위는 겹쳐도 위에 그린다.
      visible.sort((a, b) => Number(!a.die.value) - Number(!b.die.value));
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
        ctx.strokeText(label.text, x, y);
        ctx.fillText(label.text, x, y);
      }
      ctx.globalAlpha = 1;
      const badges = [];
      const badgeOrder = visible.slice().reverse().sort((a, b) => Number(a.die.settled) - Number(b.die.settled));
      for (const view of badgeOrder) badges.push(this.placeBadge(view, badges));
      for (const badge of badges.reverse()) this.drawBadge(badge);
      ctx.restore();
    }

    drawFlare({ x, y, nx, type, color, white, life, span, power }) {
      const ctx = this.ctx;
      const reduced = this.motion.matches;
      const t = 1 - life / span;
      const wall = type === 'wall';
      const floor = type === 'floor';
      const rescue = type === 'rescue';
      const radius = (wall ? 91 : floor ? 53 : rescue ? 134 : 92) * (.68 + power * .32);
      ctx.save();
      if (!reduced) {
        const glowRadius = radius * (.33 + t * .72);
        const glow = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
        glow.addColorStop(0, white);
        glow.addColorStop(.23, color);
        glow.addColorStop(1, 'transparent');
        ctx.globalAlpha = (floor ? .20 : .51) * (1 - t) ** 2;
        ctx.fillStyle = glow;
        ctx.fillRect(x - glowRadius, y - glowRadius, glowRadius * 2, glowRadius * 2);
      }
      const rings = reduced || floor ? 1 : rescue ? 3 : 2;
      const start = wall && nx < 0 ? Math.PI / 2 : -Math.PI / 2;
      for (let i = 0; i < rings; i++) {
        const wave = (t - i * .095) / (1 - i * .095);
        if (wave < 0) continue;
        const r = radius * (.11 + .89 * (1 - (1 - wave) ** 2));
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

    drawMovingDie(view, shiftX, shiftY) {
      const ctx = this.ctx;
      const { die, x, q } = view;
      const y = FLOOR - view.y;
      if (!die.rest && !this.motion.matches) {
        const count = die.trail.length;
        const flare = die.flare && die.flare.until > this.clock ? fx.flare[die.flare.type] : null;
        for (let i = 0; i < count - 1; i++) {
          const amount = (i + 1) / count;
          ctx.globalAlpha = amount ** 2 * (flare ? .81 : .40);
          ctx.strokeStyle = flare ? (i > count - 4 ? flare.white : flare.color) : die.value ? die.model.color : '#f27464';
          ctx.lineWidth = 1.5 + amount * (flare ? 15 : 8);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(...die.trail[i]);
          ctx.lineTo(...die.trail[i + 1]);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      let sx = 1, sy = 1, dx = 0, dy = 0;
      const spring = die.spring;
      if (!this.motion.matches && spring && spring.until > this.clock && !die.settled) {
        const remain = (spring.until - this.clock) / spring.span;
        const squeeze = Math.cos((1 - remain) * Math.PI * 2) * remain * spring.strength;
        if (spring.axis === 'wall') {
          sx -= squeeze; sy += squeeze * .72; dx -= squeeze * spring.normal * die.radius * .80;
        } else {
          sy -= squeeze; sx += squeeze * .72; dy += squeeze * die.radius * .80;
        }
      }
      ctx.save();
      ctx.translate(x + dx, y + dy);
      ctx.scale(sx, sy);
      if (!die.rest && !this.motion.matches) {
        const tilt = Math.atan2(-die.vy, die.vx);
        const stretch = clamp(Math.hypot(die.vx, die.vy) / 680, 0, 1) * .11;
        ctx.rotate(tilt);
        ctx.scale(1 + stretch, 1 - stretch * .44);
        ctx.rotate(-tilt);
      }
      drawDie(ctx, die.model, q, 0, 0, die.radius, true);
      ctx.restore();
      if (die.target) {
        const target = die.target;
        target.style.left = ((x + shiftX) / W * 100) + '%';
        target.style.top = ((y + shiftY) / H * 100) + '%';
        target.style.width = (die.radius * 2 / W * 100) + '%';
        target.style.height = (die.radius * 2 / H * 100) + '%';
      }
    }

    placeBadge(view, occupied) {
      const ctx = this.ctx;
      const { die, x } = view;
      const y = FLOOR - view.y;
      const danger = !die.value;
      const rolling = !danger && !this.motion.matches && this.clock < die.revealAt;
      const beat = Math.floor((this.clock - die.born) / fx.rollBeat);
      const face = rolling ? (die.value + beat + die.index) % die.maxFace + 1 : die.value;
      const text = danger ? '! ' + this.blank : String(face);
      const changed = clamp(1 - (this.clock - die.changeAt) / fx.valueFlash, 0, 1);
      const reveal = rolling || danger || die.changeColor ? 0 : clamp(1 - (this.clock - die.revealAt) / fx.valueFlash, 0, 1);
      const key = die.target ? '#' + (die.index + 1) : '';
      const font = '900 ' + (danger ? 23 : 29) + 'px "Malgun Gothic", sans-serif';
      ctx.font = font;
      const width = Math.max(40, Math.ceil(ctx.measureText(text).width) + 18) + (key ? 27 : 0);
      const gap = die.radius + 13;
      const baseY = y - gap;
      const inner = Math.min(width / 2 + 4, 100);
      const choices = [[0, 0], [0, -38], [-width * .76, 0], [width * .76, 0], [0, -76],
        [-width * .80, -38], [width * .80, -38], [0, gap * 2]];
      let screenX, screenY;
      for (const [dx, dy] of choices) {
        screenX = clamp(x + dx, LEFT + inner, RIGHT - inner);
        screenY = clamp(baseY + dy, 20, FLOOR - 1);
        if (!occupied.some(b => Math.abs(b.x - screenX) < (b.width + width) / 2 + 4 &&
          Math.abs(b.y - screenY) < 36)) break;
      }
      return { x: screenX, y: screenY, dieX: x, dieY: y, width, key, font, text, danger, rolling,
        flash: Math.max(changed, reveal), flashColor: die.changeColor || '#ffe7a6' };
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
