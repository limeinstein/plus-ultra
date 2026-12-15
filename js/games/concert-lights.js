/* 밤 항구 공연의 미러볼과 객석. 주사위 판과 별개로 그려서 조명이 입력과 물리에 관여하지 않는다. */
(function (G) {
  'use strict';

  const fx = G.FX.concertDice.lights, tau = Math.PI * 2;
  // 그릴 때마다 게임의 난수를 쓰지 않고 같은 자리에 관객과 거울 조각을 둔다.
  function seed(i) {
    const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  function halo(ctx, x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(.38, color + '65'); g.addColorStop(1, color + '00');
    ctx.globalAlpha = alpha; ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  function star(ctx, x, y, size, color, alpha) {
    ctx.fillStyle = color; ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * .14, y - size * .13);
    ctx.lineTo(x + size * .8, y);
    ctx.lineTo(x + size * .14, y + size * .13);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size * .14, y + size * .13);
    ctx.lineTo(x - size * .8, y);
    ctx.lineTo(x - size * .14, y - size * .13);
    ctx.fill();
  }

  // 위도별로 구면을 나눠 앞쪽 거울만 그린다. 조명은 고정하고 반사면의 방향을 돌린다.
  const rings = Array.from({ length: fx.rows + 1 }, (_, i) => {
    const a = Math.PI * (i / fx.rows - .5);
    return { y: Math.sin(a), r: Math.cos(a) };
  });
  function mirror(ctx, x, y, radius, angle, pulse) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f5ddac'; ctx.fillRect(x - 1, 0, 2, y);
    ctx.translate(x, y); ctx.rotate(-.19);
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, tau);
    ctx.fillStyle = '#111739'; ctx.fill();
    const step = tau / fx.columns;
    for (let j = 0; j < fx.columns; j++) {
      const a = j * step + angle;
      if (Math.cos(a) <= 0) continue;
      const l = Math.cos(a - step / 2) < 0 ? -1 : Math.sin(a - step / 2);
      const r = Math.cos(a + step / 2) < 0 ? 1 : Math.sin(a + step / 2);
      for (let i = 0; i < fx.rows; i++) {
        const top = rings[i], bottom = rings[i + 1];
        const nx = Math.sin(a) * (top.r + bottom.r) / 2, ny = (top.y + bottom.y) / 2;
        const jitter = seed(i * fx.columns + j);
        const left = Math.hypot(nx + .45, ny + .44), right = Math.hypot(nx - .54, ny - .21);
        const gloss = Math.max(0, 1 - Math.min(left, right) * 1.75);
        const rim = Math.pow(nx * nx + ny * ny, 4);
        const hue = nx + (jitter - .5) * .48 < 0 ? 181 + jitter * 53 : 249 + jitter * 93;
        const light = 15 + 39 * jitter + 28 * rim + 65 * gloss + 8 * pulse;
        ctx.fillStyle = 'hsl(' + hue + ',88%,' + Math.min(100, light) + '%)';
        ctx.beginPath();
        ctx.moveTo(l * top.r * radius, top.y * radius);
        ctx.lineTo(r * top.r * radius, top.y * radius);
        ctx.lineTo(r * bottom.r * radius, bottom.y * radius);
        ctx.lineTo(l * bottom.r * radius, bottom.y * radius);
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#dffaffb0'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, tau); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const dx = side * radius * .53, dy = radius * (side < 0 ? -.43 : .2);
      halo(ctx, dx, dy, radius * .64, side < 0 ? fx.colors[0] : fx.colors[1], .75);
      star(ctx, dx, dy, radius * (.47 + .22 * Math.sin(angle * 6 + side)), '#ffffff', .94);
    }
    ctx.restore();
  }

  function beam(ctx, x, y, endX, endY, width, color, intensity) {
    const fade = ctx.createLinearGradient(x, y, endX, endY);
    fade.addColorStop(0, color);
    fade.addColorStop(.56, color + '6e');
    fade.addColorStop(1, color + '00');
    ctx.globalAlpha = intensity; ctx.fillStyle = fade;
    ctx.beginPath(); ctx.moveTo(x - 1, y); ctx.lineTo(x + 1, y);
    ctx.lineTo(endX + width, endY); ctx.lineTo(endX - width, endY); ctx.fill();
  }

  // 빛으로 수놓은 꽃매듭. 후렴 첫 박에 양쪽 객석에서 비단 두 폭이 풀려 나와 가수 뒤에서 만난다.
  function embroidery() {
    const path = new Path2D();
    for (const scale of [1, .94, .72]) {
      path.moveTo(scale, 0); path.arc(0, 0, scale, 0, tau);
    }
    const petal = new Path2D();
    petal.moveTo(0, -.66);
    petal.bezierCurveTo(-.29, -.85, -.11, -.91, 0, -1.09);
    petal.bezierCurveTo(.11, -.91, .29, -.85, 0, -.66);
    petal.moveTo(0, -.75); petal.quadraticCurveTo(.12, -.9, 0, -.98);
    petal.quadraticCurveTo(-.12, -.9, 0, -.75);
    for (let i = 0; i < fx.petals; i++) path.addPath(petal, new DOMMatrix().rotate(i * 360 / fx.petals));
    return path;
  }
  let pattern;
  function blossom(ctx, w, h, angle, pulse, lift, colors) {
    const r = Math.min(w * .21, h * fx.bloomRadius) * (.65 + .35 * lift);
    ctx.save();
    ctx.translate(w / 2, h * .53);
    for (const side of [-1, 1]) {
      const color = colors[side < 0 ? 0 : 1];
      ctx.save(); ctx.scale(side, 1);
      halo(ctx, r * .75, 0, r * 1.45, color, lift * (.46 + .13 * pulse));
      for (let j = 0; j < 3; j++) {
        const bend = Math.sin(angle * 2.4 + j * .4 + side) * .15;
        ctx.beginPath(); ctx.moveTo(0, h * .22);
        ctx.bezierCurveTo(w * .22, h * (-.62 + bend), w * .3, h * (.46 - bend), w * .55, -h * (.17 + bend));
        ctx.lineWidth = h * .039; ctx.strokeStyle = color; ctx.globalAlpha = lift * .105; ctx.stroke();
        ctx.lineWidth = h * (j === 1 ? .005 : .002); ctx.globalAlpha = lift * .76; ctx.stroke();
      }
      ctx.restore();
    }
    ctx.rotate(angle * .29);
    ctx.scale(r, r);
    if (!pattern) pattern = embroidery();
    ctx.globalAlpha = lift * .26; ctx.strokeStyle = '#ff9e44'; ctx.lineWidth = .028; ctx.stroke(pattern);
    ctx.globalAlpha = lift * (.71 + pulse * .19); ctx.strokeStyle = '#ffe397'; ctx.lineWidth = .007; ctx.stroke(pattern);
    for (let i = 0; i < fx.petals; i++) {
      ctx.rotate(tau / fx.petals);
      star(ctx, 0, -1.1, i % 2 ? .036 : .07 + pulse * .055, '#ffefcc', lift);
    }
    ctx.restore();
  }

  // 무대 양쪽 관객의 불빛. 환호할 때 객석을 따라 바깥으로 번진다.
  function stands(ctx, w, h, seconds, beat, wave, heat, colors) {
    for (let side = 0; side < 2; side++) {
      const tint = colors[side];
      const edge = side ? w : 0, dir = side ? -1 : 1;
      for (let i = 0; i < fx.lightsPerSide; i++) {
        const k = i + side * fx.lightsPerSide, t = seed(k), row = seed(k + 521);
        const x = edge + dir * w * (.018 + t * .288);
        const y = h * (.3 + t * .39 + row * (.46 - t * .34));
        const flicker = .5 + .5 * Math.sin(seconds * (1 + row) + k * 5);
        const cheering = Math.max(0, 1 - 5 * Math.abs(wave * 1.5 + t - 1));
        const glow = Math.min(1, .12 + flicker ** 3 * .65 + heat * .24 + cheering);
        const size = h * (.004 + .008 * row + .01 * cheering);
        const light = i % 3 ? tint : fx.colors[2];
        ctx.globalAlpha = glow * .28; ctx.fillStyle = light;
        ctx.beginPath(); ctx.arc(x, y, size, 0, tau); ctx.fill();
        star(ctx, x, y, size * (.6 + flicker), '#fff9d2', glow);
      }
      // 무대 가장자리에서 관객이 등불과 응원봉을 흔든다. 가운데는 가사와 구제 손길을 위해 비워 둔다.
      ctx.save();
      ctx.lineCap = ctx.lineJoin = 'round';
      for (let i = 0; i < fx.nearPerSide; i++) {
        const k = i + side * fx.nearPerSide, row = i % 2;
        const t = (i + .4 * seed(k)) / fx.nearPerSide;
        const swing = Math.sin(beat * Math.PI / 2 + t * 4 + k % 3);
        const s = Math.min(h, w * .44) * (.018 + .004 * row + .006 * seed(k));
        const x = edge + dir * w * (.025 + t * .25);
        const y = h * (.9 + .05 * t + .035 * row - .016 * swing - heat * .019);
        const handX = x + s * (1.6 * dir + swing), handY = y - s * (2 + seed(k + 31) * 2);
        const cloth = row ? '#0b0c20' : '#191937';
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.moveTo(x, y + 2 * s);
        ctx.lineTo(x + dir * 2 * s, y + .2 * s); ctx.lineTo(handX, handY);
        ctx.strokeStyle = tint + 'ac'; ctx.lineWidth = .91 * s; ctx.stroke();
        ctx.strokeStyle = cloth; ctx.lineWidth = .7 * s; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(x, y, s, s * 1.22, 0, 0, tau);
        ctx.moveTo(x + s * 1.9, y + s * 3.4);
        ctx.ellipse(x, y + s * 3.4, s * 1.9, s * 2.55, 0, 0, tau);
        ctx.fillStyle = cloth; ctx.fill();
        ctx.strokeStyle = tint + '80'; ctx.lineWidth = .08 * s; ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        const a = .57 * swing;
        ctx.beginPath(); ctx.moveTo(handX, handY);
        const tipX = handX + Math.sin(a) * s * 2, tipY = handY - Math.cos(a) * s * 2;
        ctx.lineTo(tipX, tipY);
        ctx.strokeStyle = i % 4 ? tint : fx.colors[2];
        ctx.globalAlpha = .36; ctx.lineWidth = .78 * s; ctx.stroke();
        ctx.strokeStyle = '#fff9ed'; ctx.globalAlpha = .93; ctx.lineWidth = .25 * s; ctx.stroke();
        if (i % 3 === 0) {
          ctx.beginPath(); ctx.moveTo(tipX, tipY - s);
          ctx.lineTo(tipX + .66 * s, tipY); ctx.lineTo(tipX, tipY + s); ctx.lineTo(tipX - .66 * s, tipY);
          ctx.closePath(); ctx.fillStyle = i % 2 ? '#ffb243' : tint; ctx.fill();
          star(ctx, tipX, tipY, .7 * s, '#fff3cb', .9);
        }
      }
      ctx.restore();
    }
  }

  class HarborLights {
    constructor(parent, region) {
      this.colors = fx.lanternColors[region] || fx.colors;
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'cd-lights';
      this.canvas.setAttribute('aria-hidden', 'true');
      parent.insertBefore(this.canvas, parent.querySelector('.cast'));
      this.ctx = this.canvas.getContext('2d');
      this.motion = matchMedia('(prefers-reduced-motion: reduce)');
      this.start = performance.now();
      this.hit = this.wave = -Infinity;
      this.heat = 0;
      this.frame = now => {
        if (now - this.last >= 1000 / fx.fps - 1) this.draw(now);
        if (!this.motion.matches && !this.stopped) this.raf = requestAnimationFrame(this.frame);
      };
      this.refresh = () => {
        cancelAnimationFrame(this.raf);
        this.last = -Infinity;
        this.frame(performance.now());
      };
      this.resize = new ResizeObserver(() => {
        const cv = this.canvas;
        const ratio = Math.min(devicePixelRatio || 1, fx.maxPixels / Math.max(1, cv.clientWidth));
        cv.width = Math.round(cv.clientWidth * ratio);
        cv.height = Math.round(cv.clientHeight * ratio);
        this.refresh();
      });
      this.resize.observe(this.canvas);
      this.motion.addEventListener('change', this.refresh);
    }

    begin(audio, id, tempo, encore) {
      this.start = performance.now();
      this.audio = audio;
      this.timing = audio && fx.beats[id] || [tempo, 0];
      this.chorus = audio ? fx.chorus[id] : [fx.chorusBeats.map(b => b * 60 / tempo)];
      this.stopped = false;
      this.hit = this.wave = -Infinity;
      if (encore) this.accent('cheer', G.FX.concertDice.width / 2);
      this.refresh();
    }

    accent(kind, x) {
      if (this.motion.matches) return;
      this.hit = performance.now();
      this.color = fx.accent[kind] || fx.colors[2];
      this.target = x / G.FX.concertDice.width;
      if (kind === 'cheer' || kind === 'rescue') this.wave = this.hit;
    }

    stop() {
      this.stopped = true;
      this.audio = null;
      cancelAnimationFrame(this.raf);
    }

    dispose() {
      this.stop();
      this.resize.disconnect();
      this.motion.removeEventListener('change', this.refresh);
    }

    draw(now) {
      this.last = now;
      const ctx = this.ctx, w = this.canvas.width, h = this.canvas.height;
      if (!w || !h) return;
      const still = this.motion.matches;
      const elapsed = (now - this.start) / 1000;
      const seconds = still ? 0 : this.audio ? this.audio.currentTime : this.timing ? elapsed : elapsed * fx.previewSpeed;
      const beat = this.timing ? (seconds - this.timing[1]) * this.timing[0] / 60 : seconds;
      const pulse = still || !this.timing ? 0 : (.5 + .5 * Math.cos(beat * tau)) ** 4;
      let lift = 0;
      if (!still && this.chorus) {
        for (const [from, to] of this.chorus) {
          if (seconds > from && seconds < to) lift = Math.min(1, (seconds - from) / fx.bloomSeconds, (to - seconds) / fx.bloomSeconds);
        }
      }
      this.canvas.classList.toggle('chorus', lift > 0);
      const accent = still ? 0 : Math.max(0, 1 - (now - this.hit) / (1000 * fx.accentSeconds));
      const age = still ? Infinity : (now - this.wave) / 1000;
      const x = w / 2, y = h * fx.center, radius = Math.min(h * fx.radius, w * .065);
      const angle = seconds * tau / fx.turnSeconds;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      const power = .65 + pulse * .12 + this.heat * .22;
      halo(ctx, x, y, radius * 3.9, '#6095ff', power * .8);
      for (let i = 0; i < 12; i++) {
        const a = angle + tau * i / 12;
        beam(ctx, x, y, x + w * .66 * Math.sin(a), y + h * Math.cos(a),
          w * (.012 + .01 * (i % 3)), fx.colors[i % 4], power * .38);
      }
      for (const side of [-1, 1]) {
        const source = x + side * w * .26;
        const aim = x + side * w * (.13 + .18 * Math.sin(angle * 1.3));
        const color = this.colors[side === -1 ? 0 : 1];
        beam(ctx, source, 0, aim, h, w * .095, color, power * .56);
        beam(ctx, source, 0, aim, h, w * .042, '#ddf6ff', power * .24);
        halo(ctx, source, 0, h * .21, color, power * .78);
      }
      for (let i = 0; i < fx.flecks; i++) {
        const a = angle + tau * seed(i), d = .13 + .54 * seed(i + 315);
        const px = x + Math.cos(a) * d * w, py = y + (1 + Math.sin(a)) * d * h;
        const size = radius * (.02 + .044 * seed(i + 72));
        const alpha = (.18 + .64 * (.5 + .5 * Math.cos(a * 6 + i)) ** 4) * power;
        if (i % 7 === 0) star(ctx, px, py, size * 3.1, '#ffffff', alpha);
        else {
          ctx.globalAlpha = alpha; ctx.fillStyle = fx.colors[i % 4];
          ctx.beginPath(); ctx.ellipse(px, py, size * 1.6, size, a, 0, tau); ctx.fill();
        }
      }
      if (lift) blossom(ctx, w, h, angle, pulse, lift, this.colors);
      stands(ctx, w, h, seconds, beat, age / fx.waveSeconds, Math.max(this.heat, lift * .86), this.colors);
      if (accent) {
        beam(ctx, x, y, w * this.target, h, w * (.16 - .1 * accent), this.color, accent * .72);
        halo(ctx, w * this.target, h * .76, h * .41, this.color, accent * .6);
      }
      mirror(ctx, x, y, radius, angle, pulse);
      // 양쪽에서 쏘아 올린 색종이가 포물선을 그리며 떨어진다.
      const t = age / fx.ribbonSeconds;
      if (t < 1) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.min(1, (1 - t) * 4);
        for (let i = 0; i < fx.ribbons; i++) {
          const u = t * (1 + .32 * seed(i + 31));
          const dx = .06 + (.13 + seed(i) * .61) * u;
          const dy = .84 - (2 + 2.1 * seed(i + 101)) * u + 4 * u * u;
          ctx.save(); ctx.translate(w * (i % 2 ? dx : 1 - dx), h * dy);
          ctx.rotate(i + u * 9); ctx.fillStyle = fx.colors[i % 4];
          ctx.fillRect(-2, -3, h * .012 * Math.cos(u * 21 + i), h * .022);
          ctx.restore();
        }
      }
    }
  }

  G.HarborLights = HarborLights;
})(window.G = window.G || {});
