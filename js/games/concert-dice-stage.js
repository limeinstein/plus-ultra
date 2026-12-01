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
      const color = face.value ? model.color : '#9e453b';
      polygon(ctx, points);
      ctx.fillStyle = tint(color, light);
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
      if (normal[2] < .31) continue;
      const up = rotate(q, faceUp(face.normal));
      const typeScale = face.ids.length === 3 ? .36 : face.ids.length === 5 ? .43 : .52;
      ctx.save();
      ctx.translate(...mid);
      ctx.rotate(Math.atan2(up[0], up[1]));
      ctx.scale(Math.sqrt(normal[2]), 1);
      ctx.font = 'bold ' + (radius * typeScale) + 'px Georgia';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillStyle = face.value ? '#201710' : '#ffe0ac';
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
      this.particles = [];
      this.waves = [];
      this.labels = [];
      this.hands = [];
      this.shake = 0;
      this.shakeDir = 0;
      this.shakeTime = 0;
      this.render();
    }

    launch(model, values, direction) {
      this.clear();
      this.dice = values.map((value, i) => {
        const offset = i - (values.length - 1) / 2;
        const swing = direction || (values.length === 1 ? .25 : Math.sign(offset) || .25);
        return {
          model, index: i, value, radius: RADIUS,
          delay: i * .15, x: 500 + offset * 102 + direction * 104,
          y: 310 - (i % 3) * 27, vx: direction ? swing * (370 + i * 14) : swing * (85 + i * 24),
          vy: 32 - i * 10, spin: [3.5 + i * .33, 5 * swing, -3.2 * swing],
          q: axisAngle(unit([.4 + i * .2, .8, .3]), 1.3 + i * .73),
          bounces: 0, boosted: false, rest: 0, settled: false, trail: [], trailClock: 0
        };
      });
    }

    activate(die) {
      const target = document.createElement('button');
      target.type = 'button';
      target.className = 'die-target';
      target.setAttribute('aria-label', G.T(die.value ? '{n}번 주사위 받아치기' : '{n}번 주사위 받아치기 · 꽝 징조', { n: die.index + 1 }));
      target.style.zIndex = die.value ? '1' : '2';
      target.addEventListener('pointerdown', event => {
        if (event.button === 0) this.onBoost(die);
      });
      target.addEventListener('click', event => {
        if (event.detail === 0) this.onBoost(die);
      });
      this.targets.append(target);
      die.target = target;
    }

    boost(die, nextValue) {
      const saved = !die.value && nextValue;
      die.value = nextValue;
      die.boosted = true;
      die.bounces = 0;
      // 천장에 바짝 붙어 있으면 먼저 안쪽으로 비켜 낸다.
      const apex = Math.max(die.y + 15, CEILING - die.radius * .60);
      die.vy = clamp(Math.sqrt(2 * GRAVITY * (apex - die.y)), 130, 352);
      const inward = die.x < W / 2 ? 1 : -1;
      die.vx = die.x < 160 || die.x > W - 160 ? inward * 208 : die.vx * .47 + inward * 55;
      die.spin = [die.spin[0] + 4.7, die.spin[1] + inward * 3.3, die.spin[2] + inward * 3.6];
      this.removeTarget(die);
      this.burst(die.x, FLOOR - die.y, saved ? '#a5eed4' : '#ffe1a1', 1, 0, -1, 'boost');
      this.label(die.x, FLOOR - die.y - 34, saved ? G.T('꽝 구제') : '♪', saved ? '#b2f7df' : '#ffdfa0');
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
      die.value = value;
      die.vy = 225;
      die.vx = die.vx * .62 + (die.x < W / 2 ? 48 : -48);
      die.bounces = 0;
      die.spin[0] += 4.5;
      die.spin[2] += 3.6;
      if (die.target) {
        die.target.style.zIndex = '1';
        die.target.setAttribute('aria-label', G.T('{n}번 주사위 받아치기', { n: die.index + 1 }));
      }
      this.burst(die.x, y, '#b2f7df', .8, 0, -1, 'boost');
      this.label(die.x, y - 37, G.T('관객의 손길'), '#b2f7df');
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

    burst(x, y, color, power, nx, ny, type) {
      const reduced = this.motion.matches;
      const count = reduced ? 4 : Math.round(5 + power * 13);
      const angle = Math.atan2(ny, nx);
      for (let i = 0; i < count; i++) {
        const direction = angle + (Math.random() - .5) * (type === 'boost' ? Math.PI * 2 : 2.2);
        const velocity = (46 + Math.random() * 202) * (0.5 + power * .55);
        const life = .14 + Math.random() * .29;
        this.particles.push({ x, y, color, vx: Math.cos(direction) * velocity,
          vy: Math.sin(direction) * velocity, life, duration: life, size: .85 + Math.random() * 2.7 });
      }
      this.waves.push({x, y, color, life: .29, power, type});
    }

    label(x, y, text, color) {
      this.labels.push({ x: clamp(x, 58, W - 58), y, text, color, life: .78 });
    }

    impact(type, x, y, speed, direction) {
      const wall = type === 'wall';
      const power = clamp(speed / (wall ? 420 : 460), .10, 1.14);
      const color = wall ? '#ffd27c' : '#e2a66a';
      this.burst(x, y, color, power, wall ? direction : 0, wall ? 0 : -1, type);
      this.onHit(type, power, x);
      if (this.motion.matches) return;
      this.shake = Math.max(this.shake, power * (wall ? 7.2 : 4.1));
      this.shakeDir = wall ? direction : 0;
      this.shakeTime = 0;
      if (wall) {
        const rail = this.rails[direction > 0 ? 0 : 1];
        rail.getAnimations().forEach(animation => animation.cancel());
        rail.animate([
          { transform: 'scaleX(1.13)', filter: 'brightness(2)' },
          { transform: 'scaleX(.95)', filter: 'brightness(1.33)', offset: .40 },
          { transform: 'scaleX(1)', filter: 'brightness(1)' }
        ], { duration: 185 });
      }
    }

    tickDie(die, dt) {
      if (die.cancelled || die.settled) return;
      if (!die.active) {
        die.delay -= dt;
        if (die.delay > 0) return;
        die.active = true;
        this.activate(die);
      }
      if (die.rest) {
        die.rest += dt;
        const t = Math.min(1, die.rest / REST_TIME);
        die.q = interpolatePose(die.from, die.to, 1 - (1 - t) ** 2);
        die.y = -Math.min(...die.model.vertices.map(v => rotate(die.q, v)[1])) * die.radius;
        die.x = mix(die.restX, die.restEndX, t);
        if (t === 1) {
          die.settled = true;
          this.onRest(die);
        }
        return;
      }
      if (die.hitPause > 0) {
        die.hitPause -= dt;
        return;
      }
      die.vy -= GRAVITY * dt;
      die.x += die.vx * dt;
      die.y += die.vy * dt;
      die.q = unit(around(axisAngle(unit(die.spin), length(die.spin) * dt), die.q));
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
          this.impact('wall', boundary, FLOOR - die.y - edge[1], speed, wall);
          die.vx = wall * speed * .76;
          die.vy += 36 * clamp(speed / 300, .4, 1.4);
          die.spin = [die.spin[0] * .78 + edge[2] * .055,
            die.spin[1] * -.47 + wall * 5.4, die.spin[2] * -.53 + wall * 6.8];
          die.hitPause = this.motion.matches ? 0 : .028;
        }
      }
      if (die.y + top > CEILING) {
        die.y = CEILING - top;
        if (die.vy > 0) die.vy *= -.35;
      }
      const altitude = die.y + low[1];
      if (die.vy < 0 && altitude > 0 && altitude < fx.helpHeight && this.nearFloor(die)) return;
      if (die.y + low[1] <= 0) {
        die.y = -low[1];
        if (die.vy < 0) {
          const speed = -die.vy;
          this.impact('floor', die.x + low[0], FLOOR, speed, 0);
          die.bounces++;
          if (die.bounces >= 3 || (die.bounces >= 2 && speed < 79)) {
            this.removeTarget(die);
            die.rest = dt;
            die.from = die.q;
            const rolled = die.model.faces.filter(face => face.value === die.value);
            const nearest = rolled.reduce((a, b) => rotate(die.q, a.normal)[2] > rotate(die.q, b.normal)[2] ? a : b);
            die.to = around(axisAngle([1, 0, 0], -.27), frontPose(nearest));
            die.restX = die.x;
            die.restEndX = clamp(die.x + die.vx * .10, LEFT + die.radius, RIGHT - die.radius);
            return;
          }
          die.vy = speed * (die.bounces === 1 ? .51 : .37);
          die.vx *= .71;
          die.spin = [die.spin[0] * .65 + low[2] * .10, die.spin[1] * .67, die.spin[2] * .65 - low[0] * .10];
        }
      }
      die.trailClock += dt;
      if (die.trailClock >= .028) {
        die.trailClock = 0;
        die.trail.push([die.x, FLOOR - die.y]);
        if (die.trail.length > 9) die.trail.shift();
      }
    }

    tick(dt) {
      this.clock += dt;
      for (const die of this.dice) this.tickDie(die, dt);
      this.shake *= Math.exp(-dt * 17);
      this.shakeTime += dt;
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 350 * dt;
        p.life -= dt;
      }
      for (const effect of [...this.waves, ...this.labels]) effect.life -= dt;
      this.particles = this.particles.filter(p => p.life > 0);
      this.waves = this.waves.filter(p => p.life > 0);
      this.labels = this.labels.filter(p => p.life > 0);
      for (const hand of this.hands) hand.life -= dt;
      this.hands = this.hands.filter(hand => hand.life > 0);
    }

    render() {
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
      for (const wave of this.waves) {
        const t = 1 - wave.life / .29;
        ctx.beginPath();
        ctx.globalAlpha = (1 - t) * .84;
        const r = (7 + t * 53) * (.65 + wave.power * .42);
        const horizontal = wave.type === 'wall' ? .21 : 1;
        const vertical = wave.type === 'floor' ? .27 : 1;
        ctx.ellipse(wave.x, wave.y, r * horizontal, r * vertical, 0, 0, Math.PI * 2);
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = 1.2 + wave.power * 1.65;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const visible = this.dice.filter(die => die.active && !die.cancelled);
      for (const die of visible) this.drawShadow(die);
      // 붉은 징조가 있는 주사위는 겹쳐도 위에 그린다.
      visible.sort((a, b) => Number(!a.value && !a.boosted) - Number(!b.value && !b.boosted));
      for (const die of visible) this.drawMovingDie(die, shiftX, shiftY);
      for (const p of this.particles) {
        ctx.globalAlpha = p.life / p.duration;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * .024, p.y - p.vy * .024);
        ctx.stroke();
      }
      for (const label of this.labels) {
        ctx.globalAlpha = Math.min(1, label.life * 3);
        ctx.font = '700 24px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#2b1813';
        ctx.fillStyle = label.color;
        const y = label.y - (1 - label.life / .78) * 38;
        ctx.strokeText(label.text, label.x, y);
        ctx.fillText(label.text, label.x, y);
      }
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

    drawMovingDie(die, shiftX, shiftY) {
      const ctx = this.ctx;
      const y = FLOOR - die.y;
      if (!die.rest && !this.motion.matches) {
        const count = die.trail.length;
        for (let i = 0; i < count - 1; i++) {
          ctx.globalAlpha = (i + 1) / count * .28;
          ctx.strokeStyle = die.boosted ? '#ffe0a1' : die.model.color;
          ctx.lineWidth = 2.5 + i * .77;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(...die.trail[i]);
          ctx.lineTo(...die.trail[i + 1]);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      drawDie(ctx, die.model, die.q, die.x, y, die.radius, true);
      if (die.target) {
        const target = die.target;
        target.style.left = ((die.x + shiftX) / W * 100) + '%';
        target.style.top = ((y + shiftY) / H * 100) + '%';
        target.style.width = (die.radius * 2 / W * 100) + '%';
        target.style.height = (die.radius * 2 / H * 100) + '%';
      }
      if (die.rest || (!die.target && !die.boosted)) return;
      const danger = !die.value;
      const text = die.boosted ? (danger ? '!' : '♪') : (die.index + 1) + (danger ? ' !' : '');
      ctx.font = 'bold 19px Georgia, serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      const width = ctx.measureText(text).width + 17;
      const tagY = y < 65 ? y + die.radius + 15 : y - die.radius - 12;
      ctx.beginPath();
      ctx.roundRect(die.x - width / 2, tagY - 11, width, 22, 6);
      ctx.fillStyle = danger ? '#6f2925' : '#2c2017';
      ctx.fill();
      ctx.strokeStyle = danger ? '#ffad92' : '#c89550';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = danger ? '#ffdacc' : '#ffe2a7';
      ctx.fillText(text, die.x, tagY + 1);
    }
  }

  Stage.step = STEP;
  Stage.floor = FLOOR;
  Stage.icon = icon;
  G.HarborDiceStage = Stage;
})(window.G = window.G || {});
