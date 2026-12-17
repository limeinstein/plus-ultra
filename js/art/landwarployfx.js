/* 육상전 계략과 타격 연출 (2026-12-18).
   불길·물머리·바위·계략 메달은 Blender로 구운 시트(images/sprites/lw_ploy_*.webp, 원본 art_sources/landwar-ploys-20261218)를 쓰고,
   시트를 못 읽으면 코드 그림으로 대신한다. 조정값은 G.FX.landwar.ploy (js/data/seafx.js). 규칙은 건드리지 않는다. */
(function (G) {
  'use strict';
  var F = G.LandPloyFx = {}, TAU = Math.PI * 2;
  var KEYS = { fire: 'sprites/lw_ploy_fire', wave: 'sprites/lw_ploy_wave', rock: 'sprites/lw_ploy_rock', marks: 'sprites/lw_ploy_marks' };
  var MARKS = ['fire', 'flood', 'rock', 'lure', 'cheer'];
  var TINT = { fire: '255,128,48', flood: '86,170,255', rock: '214,190,150', lure: '206,130,255', cheer: '255,214,110', dam: '86,170,255', wind: '160,236,255', spread: '255,128,48' };
  function cfg() { return G.FX.landwar.ploy; }
  /** 그림 효과 「가볍게」(설정에서 골랐거나 느린 기기에 맞춘 값 — main.js Game.applyFx) */
  function lite() { return !!(G.Game && G.Game.fxLite); }
  function rnd(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function ease(p) { return 1 - Math.pow(1 - clamp(p), 3); }
  function sheet(name) { return G.Img.get(KEYS[name]); }
  F.keys = KEYS; F.tint = TINT;
  /** 실제 시간으로 흐르는 연출 (landwar.js advance). 나머지 전장 연출은 전투 시계를 따른다 */
  F.REAL = { fireArrow: 1, flameBurst: 1, emberGust: 1, boulder: 1, floodFront: 1, splash: 1, hitSpark: 1, shock: 1, stamp: 1, numPop: 1, gust: 1, pulse: 1, starburst: 1 };
  F.want = function () { Object.keys(KEYS).forEach(function (k) { G.Img.want(KEYS[k]); }); };
  F.ready = function () { return Object.keys(KEYS).every(function (k) { return !G.Img.has(KEYS[k]) || G.Img.get(KEYS[k]); }); };
  function cell(name, index) {
    var img = sheet(name); if (!img) return null;
    var g = cfg().sheets[name], w = img.width / g[0], h = img.height / g[1];
    return { img: img, x: (index % g[0]) * w, y: Math.floor(index / g[0]) * h, w: w, h: h };
  }
  /** 계략 메달. 시트가 없으면 색 원에 글자를 쓴다. */
  F.mark = function (ctx, id, x, y, size, font) {
    var c = cell('marks', Math.max(0, MARKS.indexOf(id)));
    if (c) { ctx.drawImage(c.img, c.x, c.y, c.w, c.h, x - size / 2, y - size / 2, size, size); return; }
    var p = G.LANDWAR_PLOYS.BY[id] || { mark: '令' };
    ctx.save();
    ctx.fillStyle = 'rgb(' + (TINT[id] || TINT.cheer) + ')'; ctx.strokeStyle = '#f3cf7a'; ctx.lineWidth = size * .07;
    ctx.beginPath(); ctx.arc(x, y, size * .44, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a1608'; ctx.font = (font || function (w, px) { return w + ' ' + px + 'px serif'; })(900, Math.round(size * .5));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.mark, x, y + size * .03); ctx.restore();
  };
  /** 메달 한 칸을 단추에 붙일 그림으로 (없으면 null) */
  F.markUrl = function (id) {
    var c = cell('marks', MARKS.indexOf(id)); if (!c) return null;
    var cv = document.createElement('canvas'); cv.width = cv.height = 96;
    cv.getContext('2d').drawImage(c.img, c.x, c.y, c.w, c.h, 0, 0, 96, 96);
    return cv;
  };

  // ------------------------------------------------------------ 불
  function flame(ctx, x, y, h, phase, alpha, lean) {
    var K = cfg().fire, n = cfg().sheets.fire[0] * cfg().sheets.fire[1], f = (phase * K.fps) % n, i = Math.floor(f);
    var c = cell('fire', i), w = h * 192 / 288;
    ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -(lean || 0), 1, 0, 0); ctx.globalAlpha *= alpha;
    if (c) {
      ctx.drawImage(c.img, c.x, c.y, c.w, c.h, -w / 2, -h * .955, w, h);
      if (!lite()) {                                // 앞뒤 장을 섞어 부드럽게 (가볍게에서는 한 장만)
        var c2 = cell('fire', (i + 1) % n);
        ctx.globalAlpha *= f - i; ctx.drawImage(c2.img, c2.x, c2.y, c2.w, c2.h, -w / 2, -h * .955, w, h);
      }
    } else {
      var sway = Math.sin(phase * 9) * w * .08, g = ctx.createLinearGradient(0, 0, 0, -h);
      g.addColorStop(0, 'rgba(255,244,190,.95)'); g.addColorStop(.35, 'rgba(255,168,40,.9)'); g.addColorStop(.8, 'rgba(226,58,10,.6)'); g.addColorStop(1, 'rgba(160,20,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w * .38, 0);
      ctx.bezierCurveTo(-w * .5, -h * .4, -w * .1 + sway, -h * .6, sway * 2, -h);
      ctx.bezierCurveTo(w * .16 + sway, -h * .6, w * .5, -h * .4, w * .38, 0); ctx.fill();
    }
    ctx.restore();
  }
  F.flame = flame;
  function windLean(wind) { return wind === 'tail' ? .28 : wind === 'head' ? -.28 : 0; }
  /** 불붙은 칸. part: 'ground' 그을음과 불빛 · 'back' 부대 뒤 불길 · 'front' 부대 앞 불길과 불티 */
  F.fireTile = function (ctx, x, y, t, tile, wind, part) {
    var K = cfg().fire, low = lite() ? cfg().lite : null, seed = tile.line * 7 + tile.lane * 13 + (tile.side === 'me' ? 31 : 0);
    var flames = low ? Math.min(K.flames, low.flames) : K.flames, embers = low ? Math.min(K.embers, low.embers) : K.embers;
    var grow = clamp((tile.age == null ? 1 : tile.age) / .5), fade = tile.t <= 1 ? .82 : 1, lean = windLean(wind);
    if (part === 'ground') {
      ctx.save();
      ctx.fillStyle = 'rgba(24,14,8,' + .42 * grow + ')'; ctx.beginPath(); ctx.ellipse(x, y + 4, K.spread * 1.25, 21, 0, 0, TAU); ctx.fill();
      if (low) { ctx.restore(); return; }           // 가볍게: 그을음만 두고 불빛 번짐은 그리지 않는다
      ctx.globalCompositeOperation = 'lighter';
      var pulse = .82 + .18 * Math.sin(t * 9 + seed), g = ctx.createRadialGradient(x, y - 8, 0, x, y - 8, K.glow);
      g.addColorStop(0, 'rgba(255,170,60,' + .5 * grow * pulse + ')'); g.addColorStop(.5, 'rgba(255,96,24,' + .2 * grow * pulse + ')'); g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - K.glow, y - 8 - K.glow * .7, K.glow * 2, K.glow * 1.4);
      ctx.restore(); return;
    }
    var list = [];
    for (var i = 0; i < flames; i++) {
      var a = i / flames * TAU + seed, fy = Math.sin(a) * 15, fx = Math.cos(a) * K.spread * (.55 + .45 * rnd(seed + i));
      if ((fy < 0) === (part === 'back')) list.push({ x: x + fx, y: y + fy + 6, h: K.height * (.62 + .5 * rnd(seed + i * 3)) * grow * fade, p: t + rnd(seed + i * 5) * 3 });
    }
    list.sort(function (p, q) { return p.y - q.y; }).forEach(function (f) {
      flame(ctx, f.x, f.y, f.h, f.p, .94, lean);
      if (!low) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; flame(ctx, f.x, f.y, f.h * .9, f.p, .14, lean); ctx.restore(); }
    });
    if (part !== 'front') return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var e = 0; e < embers * 4; e++) {      // 불티: 시간에서 바로 구해 멈춘 화면에서도 같은 자리에 있다
      var life = 1.1 + rnd(seed + e) * .9, q = ((t + rnd(seed + e * 9) * life) % life) / life;
      var ex = x + (rnd(seed + e * 2) - .5) * K.spread * 1.7 + (lean * 90 + Math.sin(q * 7 + e) * 9) * q, ey = y - 14 - q * (70 + 60 * rnd(seed + e * 4));
      ctx.fillStyle = 'rgba(255,' + Math.round(210 - q * 120) + ',90,' + (1 - q) * .85 * grow + ')';
      ctx.fillRect(ex, ey, 2.2, 2.2);
    }
    ctx.restore();
    ctx.save();                                    // 연기
    for (var s = 0; s < 3; s++) {
      var sl = 2.2, sq = ((t * .8 + s * .73 + rnd(seed + s)) % sl) / sl, sx = x + (rnd(seed + s * 6) - .5) * 50 + lean * 160 * sq, sy = y - 70 - sq * 86;
      var sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 20 + sq * 30);
      sg.addColorStop(0, 'rgba(46,40,36,' + .3 * Math.sin(sq * Math.PI) * grow + ')'); sg.addColorStop(1, 'rgba(46,40,36,0)');
      ctx.fillStyle = sg; ctx.fillRect(sx - 52, sy - 52, 104, 104);
    }
    ctx.restore();
  };

  // ------------------------------------------------------------ 물
  function wave(ctx, x, y, band, phase, alpha) {
    var K = cfg().flood, n = cfg().sheets.wave[0] * cfg().sheets.wave[1], f = (phase * K.fps) % n, i = Math.floor(f);
    var c = cell('wave', i), k = band / 158, w = 448 * k, h = 256 * k;
    ctx.save(); ctx.globalAlpha *= alpha;
    if (c) {
      // 시트에서 물마루는 가로 0.76, 줄 한가운데의 땅은 세로 0.54 자리다
      ctx.drawImage(c.img, c.x, c.y, c.w, c.h, x - w * .76, y - h * .54, w, h);
      var c2 = cell('wave', (i + 1) % n);
      ctx.globalAlpha *= f - i; ctx.drawImage(c2.img, c2.x, c2.y, c2.w, c2.h, x - w * .76, y - h * .54, w, h);
    } else {
      var g = ctx.createLinearGradient(x - band * 1.6, 0, x + band * .2, 0);
      g.addColorStop(0, 'rgba(40,110,140,0)'); g.addColorStop(.7, 'rgba(46,128,150,.8)'); g.addColorStop(.92, 'rgba(210,240,250,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x - band * .6, y, band * .9, band * .46, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  /** 젖은 줄: 적 쪽 절반에 물기가 남는다 */
  F.wet = function (ctx, x0, x1, y, band, t, alpha) {
    ctx.save(); ctx.globalAlpha *= alpha;
    var g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(70,140,170,0)'); g.addColorStop(.12, 'rgba(70,140,170,.26)'); g.addColorStop(.9, 'rgba(70,140,170,.2)'); g.addColorStop(1, 'rgba(70,140,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse((x0 + x1) / 2, y - 12, (x1 - x0) / 2, band * .42, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(214,240,248,.34)'; ctx.lineWidth = 1.4;
    for (var i = 0; i < 9; i++) {
      var px = x0 + (x1 - x0) * (.1 + .8 * rnd(i * 3 + y)), py = y - 12 + (rnd(i * 5 + y) - .5) * band * .6, q = (t * .6 + rnd(i + y)) % 1;
      ctx.globalAlpha = alpha * (1 - q) * .8; ctx.beginPath(); ctx.ellipse(px, py, 6 + q * 22, 2 + q * 6, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  };
  /** 둑: 말뚝과 가둔 물. level 0(쌓는 중)~3 */
  F.dam = function (ctx, x, y, band, level, t, font) {
    var K = cfg().flood, top = y - band * .62, bottom = y + band * .2;
    ctx.save();
    var swell = 12 + level * 13 + Math.sin(t * 2.4) * 2;
    var g = ctx.createRadialGradient(x - 22, y - 16, 4, x - 22, y - 16, 46 + level * 16);
    g.addColorStop(0, 'rgba(120,200,232,' + (.32 + level * .14) + ')'); g.addColorStop(1, 'rgba(60,140,190,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x - 20, y - 16, 40 + swell, band * .44, 0, 0, TAU); ctx.fill();
    for (var i = 0; i < K.damPosts; i++) {
      var k = i / (K.damPosts - 1), px = x + 10 + Math.sin(k * 3 + 1) * 5 + k * 10, py = top + (bottom - top) * k;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px - 2, py - 1, 13, 4);
      ctx.fillStyle = i % 2 ? '#6a4a2a' : '#7c5932'; ctx.fillRect(px, py - 27, 6, 28);
      ctx.fillStyle = '#b08a52'; ctx.fillRect(px, py - 27, 6, 3);
      if (i) { ctx.strokeStyle = '#4d3520'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px + 3, py - 17); ctx.lineTo(px - 2 - Math.sin((k - .2) * 3 + 1) * 5, py - 17 - (bottom - top) / (K.damPosts - 1)); ctx.stroke(); }
    }
    ctx.font = font(800, 14); ctx.textAlign = 'center';
    var text = level ? '개울 · 물 ' + level + '단' : '개울 · 물이 차는 중', tw = ctx.measureText(text).width + 14, ly = y - band * .56;
    ctx.fillStyle = 'rgba(12,44,66,.9)'; ctx.beginPath(); ctx.roundRect(x - tw / 2, ly - 15, tw, 21, 6); ctx.fill();
    ctx.strokeStyle = level >= 3 ? '#ffe08a' : '#9bd6f2'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = level >= 3 ? '#ffe9a8' : '#d9f3ff'; ctx.fillText(text, x, ly);
    ctx.restore();
  };

  // ------------------------------------------------------------ 바위
  function rock(ctx, x, y, size, variant, spin) {
    var c = cell('rock', (variant % 2) * 8 + ((Math.floor(spin) % 8) + 8) % 8);
    if (c) { ctx.drawImage(c.img, c.x, c.y, c.w, c.h, x - size / 2, y - size / 2, size, size); return; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin * .8);
    ctx.fillStyle = '#8f8676'; ctx.beginPath(); ctx.ellipse(0, 0, size * .4, size * .33, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(40,34,28,.4)'; ctx.beginPath(); ctx.ellipse(size * .08, size * .1, size * .28, size * .2, 0, 0, TAU); ctx.fill(); ctx.restore();
  }

  // ------------------------------------------------------------ 바람
  /** 바람에 실려 가는 티끌. wind: tail 오른쪽 · head 왼쪽 · up 위 · down 아래 */
  F.wind = function (ctx, wind, t, W, H, top) {
    if (wind === 'calm') return;
    var K = cfg().wind, motes = lite() ? Math.min(K.motes, cfg().lite.motes) : K.motes, dx = wind === 'tail' ? 1 : wind === 'head' ? -1 : 0, dy = wind === 'down' ? 1 : wind === 'up' ? -1 : 0;
    ctx.save(); ctx.lineCap = 'round';
    for (var i = 0; i < motes; i++) {
      var sp = K.speed * (.6 + .8 * rnd(i * 3)), life = 2.6 + rnd(i) * 1.6, q = ((t + rnd(i * 7) * life) % life) / life;
      var x0 = rnd(i * 11) * W, y0 = top + rnd(i * 13) * (H - top);
      var x = ((x0 + dx * sp * q * life) % W + W) % W, y = top + ((y0 - top + dy * sp * .45 * q * life) % (H - top) + (H - top)) % (H - top);
      y += Math.sin(q * 9 + i) * 5;
      ctx.strokeStyle = 'rgba(244,244,222,' + .34 * Math.sin(q * Math.PI) + ')'; ctx.lineWidth = 1 + rnd(i * 5);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx * K.length - dy * 3, y - dy * K.length * .5 + dx * 1.5); ctx.stroke();
    }
    ctx.restore();
  };
  /** 바람 표지 (화면 위 가운데). 화살표가 바람이 가는 쪽을 가리킨다 */
  F.windSign = function (ctx, wind, x, y, t, font, hot) {
    var P = G.LANDWAR_PLOYS, text = P.WIND[wind] + (wind === 'calm' ? '' : ' · ' + P.WIND_NOTE[wind]);
    ctx.save(); ctx.font = font(700, 14); ctx.textAlign = 'left';
    var tw = ctx.measureText(text).width, w = tw + 52;
    ctx.fillStyle = 'rgba(14,20,24,.74)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 14, w, 28, 14); ctx.fill();
    ctx.strokeStyle = hot ? '#ffd27a' : 'rgba(220,200,150,.6)'; ctx.lineWidth = hot ? 2 : 1; ctx.stroke();
    var ax = x - w / 2 + 20, ang = wind === 'tail' ? 0 : wind === 'head' ? Math.PI : wind === 'up' ? -Math.PI / 2 : Math.PI / 2;
    ctx.save(); ctx.translate(ax, y);
    if (wind === 'calm') { ctx.strokeStyle = '#cfd6d2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.stroke(); }
    else {
      ctx.rotate(ang); ctx.translate(Math.sin(t * 5) * 1.6, 0);
      ctx.fillStyle = wind === 'head' ? '#ff9f86' : wind === 'tail' ? '#a6f0c0' : '#ffe59a';
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(0, -7); ctx.lineTo(0, -2.5); ctx.lineTo(-10, -2.5); ctx.lineTo(-10, 2.5); ctx.lineTo(0, 2.5); ctx.lineTo(0, 7); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#fff4d6'; ctx.fillText(text, x - w / 2 + 38, y + 5); ctx.restore();
  };

  // ------------------------------------------------------------ 전장 위 연출 (fx 목록)
  F.draw = function (ctx, e, font) {
    if (e.t < 0) return !!e.ploy;
    var p = clamp(e.t / e.life), K = cfg(), i, a;
    switch (e.kind) {
      case 'fireArrow': {
        var gx = e.x0 + (e.x1 - e.x0) * p, gy = e.y0 + (e.y1 - e.y0) * p - Math.sin(p * Math.PI) * e.arc;
        var q = Math.max(0, p - .05), bx = e.x0 + (e.x1 - e.x0) * q, by = e.y0 + (e.y1 - e.y0) * q - Math.sin(q * Math.PI) * e.arc;
        ctx.save(); ctx.lineCap = 'round';
        ctx.strokeStyle = '#5a3c1e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < 6; i++) {
          var tq = Math.max(0, p - i * .028), tx = e.x0 + (e.x1 - e.x0) * tq, ty = e.y0 + (e.y1 - e.y0) * tq - Math.sin(tq * Math.PI) * e.arc;
          ctx.fillStyle = 'rgba(255,' + (190 - i * 22) + ',70,' + (.8 - i * .12) + ')'; ctx.beginPath(); ctx.arc(tx, ty, 4.2 - i * .5, 0, TAU); ctx.fill();
        }
        ctx.restore(); return true;
      }
      case 'flameBurst': {
        var s = e.s || 1, grow = ease(p * 1.6);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        var g = ctx.createRadialGradient(e.x, e.y - 20, 0, e.x, e.y - 20, 120 * s * (.4 + grow));
        g.addColorStop(0, 'rgba(255,236,170,' + (1 - p) * .9 + ')'); g.addColorStop(.4, 'rgba(255,130,40,' + (1 - p) * .5 + ')'); g.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = g; ctx.fillRect(e.x - 170 * s, e.y - 190 * s, 340 * s, 340 * s);
        ctx.restore();
        for (i = 0; i < 7; i++) {
          a = i / 7 * TAU + e.x; var r = (18 + 44 * grow) * s;
          flame(ctx, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * .32 + 8, (70 + 80 * rnd(i + e.x)) * s * Math.sin(Math.min(1, p * 1.5 + .25) * Math.PI), e.t + i * .4, 1 - p * .5, 0);
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,190,90,' + (1 - p) + ')'; ctx.lineWidth = 5 * (1 - p) + 1;
        ctx.beginPath(); ctx.ellipse(e.x, e.y + 6, 110 * s * grow, 30 * s * grow, 0, 0, TAU); ctx.stroke();
        for (i = 0; i < 16; i++) {
          a = rnd(i + e.y) * TAU; var d = (30 + 130 * rnd(i * 3 + e.x)) * grow * s, ex = e.x + Math.cos(a) * d, ey = e.y - 10 - Math.abs(Math.sin(a)) * d * .9 + 140 * p * p;
          ctx.fillStyle = 'rgba(255,' + Math.round(220 - p * 120) + ',100,' + (1 - p) + ')'; ctx.fillRect(ex, ey, 3, 3);
        }
        ctx.restore(); return true;
      }
      case 'emberGust': {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < 22; i++) {
          var eq = clamp(p * 1.25 - rnd(i) * .25), px = e.x0 + (e.x1 - e.x0) * eq + (rnd(i * 3) - .5) * 60, py = e.y0 + (e.y1 - e.y0) * eq - 20 - Math.sin(eq * Math.PI) * (30 + 40 * rnd(i * 7)) + (rnd(i * 5) - .5) * 30;
          ctx.fillStyle = 'rgba(255,' + Math.round(150 + 80 * rnd(i)) + ',60,' + Math.sin(clamp(eq) * Math.PI) * .95 + ')'; ctx.beginPath(); ctx.arc(px, py, 2 + 2.5 * rnd(i * 2), 0, TAU); ctx.fill();
        }
        ctx.restore(); return true;
      }
      case 'boulder': {
        var hop = Math.abs(Math.sin(p * Math.PI * e.bounces)) * e.high * (1 - p * .6), x = e.x0 + (e.x1 - e.x0) * (p * p * .35 + p * .65), y = e.y0 + (e.y1 - e.y0) * p;
        ctx.fillStyle = 'rgba(0,0,0,' + (.3 - hop / e.high * .16) + ')'; ctx.beginPath(); ctx.ellipse(x, y + e.size * .34, e.size * (.4 - hop / e.high * .1), e.size * .12, 0, 0, TAU); ctx.fill();
        rock(ctx, x, y - hop, e.size, e.v, (x - e.x0) / (e.size * .42));
        if (hop < 5 && p < .97) {
          ctx.save(); ctx.fillStyle = 'rgba(170,150,110,.5)';
          for (i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x - 12 - rnd(i + Math.floor(p * 20)) * 26, y + e.size * .3 - rnd(i * 3 + p) * 12, 5 + rnd(i) * 8, 0, TAU); ctx.fill(); }
          ctx.restore();
        }
        return true;
      }
      case 'floodFront': {
        var F2 = K.flood, front = e.x0 + (e.x1 - e.x0) * p, fadeOut = clamp((1 - p) * 4);
        e.lanes.forEach(function (ln, n) {
          var k = ln.k == null ? 1 : ln.k, band = e.band * (.7 + .3 * k), lead = front - (1 - k) * 90;
          if (lead <= e.x0) return;
          ctx.save();                              // 물마루 뒤로 깔리는 물
          var g = ctx.createLinearGradient(e.x0, 0, lead, 0);
          g.addColorStop(0, 'rgba(60,140,170,' + .1 * fadeOut + ')'); g.addColorStop(.6, 'rgba(56,138,168,' + .5 * k * fadeOut + ')'); g.addColorStop(1, 'rgba(70,160,186,' + .66 * k * fadeOut + ')');
          ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(e.x0 - 20, ln.y - band * .58, Math.max(0, lead - e.x0 - 30), band * .86, band * .3); ctx.fill();
          ctx.strokeStyle = 'rgba(232,248,255,' + .55 * fadeOut + ')'; ctx.lineWidth = 2; ctx.lineCap = 'round';
          for (var f = 0; f < 11; f++) {
            var fx = e.x0 + ((rnd(f * 3 + n) * 900 + e.t * F2.speed * (.55 + .4 * rnd(f + n))) % Math.max(40, lead - e.x0 - 60)), fy = ln.y - band * .5 + rnd(f * 7 + n) * band * .7;
            ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 26 + 30 * rnd(f), fy + (rnd(f * 2) - .5) * 4); ctx.stroke();
          }
          ctx.restore();
          wave(ctx, lead, ln.y - 19, band * 1.18, e.t + n * .3, k * fadeOut);
        });
        return true;
      }
      case 'splash': {
        ctx.save();
        var sp = ease(p);
        ctx.strokeStyle = 'rgba(226,246,255,' + (1 - p) * .9 + ')'; ctx.lineWidth = 3 * (1 - p) + 1;
        ctx.beginPath(); ctx.ellipse(e.x, e.y + 8, 20 + 60 * sp, 6 + 16 * sp, 0, 0, TAU); ctx.stroke();
        for (i = 0; i < K.flood.drops; i++) {
          a = -Math.PI / 2 + (rnd(i + e.x) - .5) * 2.4; var v = 120 + 260 * rnd(i * 3 + e.y), dx = Math.cos(a) * v * e.t, dy = Math.sin(a) * v * e.t + 520 * e.t * e.t;
          ctx.fillStyle = 'rgba(' + (i % 3 ? '214,240,252' : '120,196,226') + ',' + (1 - p) + ')'; ctx.beginPath(); ctx.ellipse(e.x + dx, e.y - 8 + dy, 2.5 + rnd(i) * 2.5, 3.5 + rnd(i) * 3, a, 0, TAU); ctx.fill();
        }
        ctx.restore(); return true;
      }
      case 'hitSpark': {                           // 맞는 순간: 방향이 있는 불꽃 줄과 흰 섬광
        var tier = e.tier || 1, n2 = K.hit.spark + tier * 3, reach = 26 + tier * 16;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        if (p < .3) { var fl = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, 26 + tier * 12); fl.addColorStop(0, 'rgba(255,255,240,' + (1 - p / .3) + ')'); fl.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = fl; ctx.fillRect(e.x - 70, e.y - 70, 140, 140); }
        for (i = 0; i < n2; i++) {
          a = (rnd(i + e.x) - .5) * 2.2 + (e.d > 0 ? 0 : Math.PI); var r0 = reach * ease(p) * (.4 + rnd(i * 3 + e.y)), len = (10 + tier * 5) * (1 - p);
          ctx.strokeStyle = 'rgba(' + (i % 3 === 0 ? '255,255,255' : e.col || '255,214,130') + ',' + (1 - p) + ')'; ctx.lineWidth = 2.6 * (1 - p) + .6;
          ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * r0, e.y + Math.sin(a) * r0 * .8 + 40 * p * p); ctx.lineTo(e.x + Math.cos(a) * (r0 + len), e.y + Math.sin(a) * (r0 + len) * .8 + 40 * p * p); ctx.stroke();
        }
        ctx.restore(); return true;
      }
      case 'shock': {                              // 땅을 치는 고리와 흙먼지
        var sr = ease(p), sz = e.s || 1;
        ctx.save();
        ctx.strokeStyle = 'rgba(' + (e.col || '255,240,200') + ',' + (1 - p) * .85 + ')'; ctx.lineWidth = 6 * (1 - p) + 1;
        ctx.beginPath(); ctx.ellipse(e.x, e.y + 5, 30 + 110 * sr * sz, 8 + 30 * sr * sz, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(176,156,118,' + (1 - p) * .5 + ')';
        for (i = 0; i < 10; i++) { a = i / 10 * TAU; ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * (24 + 90 * sr * sz), e.y + 4 + Math.sin(a) * (7 + 24 * sr * sz) - p * 12, (6 + rnd(i) * 9) * (1 + p), 0, TAU); ctx.fill(); }
        ctx.restore(); return true;
      }
      case 'stamp': {                              // 「격파!」 — 도장처럼 찍힌다
        var k2 = p < .12 ? 2.4 - 1.4 * (p / .12) : 1 + .04 * Math.sin(p * 30) * (1 - p), al = p > .75 ? (1 - p) / .25 : 1;
        ctx.save(); ctx.translate(e.x, e.y - p * 10); ctx.rotate(-.09); ctx.scale(k2, k2); ctx.globalAlpha = al;
        ctx.font = font(900, e.size || 40); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var w = ctx.measureText(e.text).width + 26, h = (e.size || 40) * 1.28;
        ctx.fillStyle = e.me ? 'rgba(20,30,56,.86)' : 'rgba(112,18,10,.88)'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 7); ctx.fill();
        ctx.strokeStyle = e.me ? '#a8c8ff' : '#ffd88a'; ctx.lineWidth = 3; ctx.stroke();
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(30,8,0,.9)'; ctx.strokeText(e.text, 0, 2);
        ctx.fillStyle = e.me ? '#d8e6ff' : '#fff0b8'; ctx.fillText(e.text, 0, 2); ctx.restore(); return true;
      }
      case 'numPop': {                             // 피해 숫자: 튀어나왔다가 떠오른다
        var sc = p < .14 ? .5 + 1.1 * (p / .14) : p < .26 ? 1.6 - .6 * ((p - .14) / .12) : 1, ny = Math.max(e.size + (e.tag ? e.size * .6 : 0) + 6, e.y - ease(p) * (18 + e.size * .7) - (e.rise || 0));
        ctx.save(); ctx.translate(e.x + (e.dx || 0) * ease(p), ny); ctx.scale(sc, sc); ctx.globalAlpha = p > .7 ? (1 - p) / .3 : 1;
        ctx.font = font(900, e.size); ctx.textAlign = 'center'; ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(4, e.size * .2); ctx.strokeStyle = 'rgba(24,8,2,.95)'; ctx.strokeText(e.text, 0, 0);
        ctx.fillStyle = 'rgb(' + e.col + ')'; ctx.fillText(e.text, 0, 0);
        if (e.tag) { ctx.font = font(800, Math.round(e.size * .46)); ctx.lineWidth = 3; ctx.strokeText(e.tag, 0, -e.size * .86); ctx.fillStyle = '#ffe9a6'; ctx.fillText(e.tag, 0, -e.size * .86); }
        ctx.restore(); return true;
      }
      case 'gust': {                               // 바람이 바뀐다
        ctx.save(); ctx.lineCap = 'round';
        for (i = 0; i < 26; i++) {
          var gq = clamp(p * 1.5 - rnd(i) * .5), y2 = e.top + rnd(i * 3) * (e.h - e.top), x2 = -80 + (e.w + 160) * gq;
          ctx.strokeStyle = 'rgba(170,240,255,' + Math.sin(gq * Math.PI) * .7 + ')'; ctx.lineWidth = 1.5 + 2 * rnd(i * 5);
          ctx.beginPath(); ctx.moveTo(x2, y2); ctx.quadraticCurveTo(x2 - 60, y2 + Math.sin(i) * 14, x2 - 130 - 80 * rnd(i), y2); ctx.stroke();
        }
        ctx.restore(); return true;
      }
      case 'pulse': {                              // 격려·유인의 고리
        ctx.save(); ctx.strokeStyle = 'rgba(' + e.col + ',' + (1 - p) + ')'; ctx.lineWidth = 4 * (1 - p) + 1;
        for (i = 0; i < 2; i++) { var pr = ease(clamp(p * 1.3 - i * .22)); ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, 24 + 52 * pr, 7 + 15 * pr, 0, 0, TAU); ctx.stroke(); }
        ctx.restore(); return true;
      }
      case 'starburst': {                          // 묶인 적 머리 위의 별
        ctx.save(); ctx.fillStyle = 'rgba(255,236,150,' + (p > .8 ? (1 - p) / .2 : 1) + ')';
        for (i = 0; i < 3; i++) { a = e.t * 5 + i * TAU / 3; var sx = e.x + Math.cos(a) * 22, sy = e.y - 70 + Math.sin(a) * 7;
          ctx.beginPath(); for (var q2 = 0; q2 < 10; q2++) { var rr = q2 % 2 ? 2.6 : 6.5, aa = q2 / 10 * TAU - Math.PI / 2; ctx.lineTo(sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr); } ctx.fill(); }
        ctx.restore(); return true;
      }
    }
    return false;
  };

  // ------------------------------------------------------------ 화면에 붙는 연출
  /** 계략 이름판: 메달이 찍히고 이름이 옆으로 펼쳐진다 */
  F.cut = function (ctx, e, W, H, font) {
    var p = clamp(e.t / e.life), K = cfg().cut, col = TINT[e.id] || TINT.cheer;
    var inn = ease(p / .18), out = p > .8 ? (1 - p) / .2 : 1, y = K.y;
    ctx.save(); ctx.globalAlpha = out;
    var band = ctx.createLinearGradient(0, 0, W, 0);
    band.addColorStop(0, 'rgba(10,8,6,0)'); band.addColorStop(.25, 'rgba(10,8,6,.78)'); band.addColorStop(.75, 'rgba(10,8,6,.78)'); band.addColorStop(1, 'rgba(10,8,6,0)');
    ctx.fillStyle = band; ctx.fillRect(0, y - 44 * inn, W, 88 * inn);
    ctx.fillStyle = 'rgba(' + col + ',.85)'; ctx.fillRect(W * .2, y - 44 * inn, W * .6, 2); ctx.fillRect(W * .2, y + 44 * inn - 2, W * .6, 2);
    var size = K.size * (p < .16 ? 1.9 - .9 * (p / .16) : 1), mx = W / 2 - 150;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(mx, y, 0, mx, y, size);
    glow.addColorStop(0, 'rgba(' + col + ',' + .55 * (1 - p * .6) + ')'); glow.addColorStop(1, 'rgba(' + col + ',0)'); ctx.fillStyle = glow; ctx.fillRect(mx - size, y - size, size * 2, size * 2);
    ctx.restore();
    F.mark(ctx, e.id === 'dam' ? 'flood' : e.id === 'spread' ? 'fire' : e.id === 'wind' ? 'cheer' : e.id, mx, y, size, font);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = font(900, 42); ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(20,8,0,.95)';
    var tx = mx + 70 + (1 - inn) * 60;
    ctx.globalAlpha = out * inn; ctx.strokeText(e.title, tx, y - (e.sub ? 10 : 0)); ctx.fillStyle = 'rgb(' + col + ')'; ctx.fillText(e.title, tx, y - (e.sub ? 10 : 0));
    ctx.fillStyle = 'rgba(255,250,232,.5)'; ctx.fillText(e.title, tx, y - (e.sub ? 12 : 2));
    if (e.sub) { ctx.font = font(700, 17); ctx.lineWidth = 4; ctx.strokeText(e.sub, tx + 3, y + 26); ctx.fillStyle = '#fff2d2'; ctx.fillText(e.sub, tx + 3, y + 26); }
    ctx.restore();
  };
  /** 화면 가장자리에 번지는 빛 (불 = 주황, 물 = 파랑) */
  F.rim = function (ctx, e, W, H) {
    var p = clamp(e.t / e.life), g = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .56);
    g.addColorStop(0, 'rgba(' + e.col + ',0)'); g.addColorStop(1, 'rgba(' + e.col + ',' + (1 - p) * (e.a || .4) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  };
  /** 줄을 고를 때: 적 쪽 줄에 등급 빛과 예상 글 */
  F.lane = function (ctx, x0, x1, y, band, l, picked, hover, t, font) {
    var col = !l.ok ? '120,120,120' : l.grade === 'risk' ? '255,110,90' : l.grade === 'best' ? '255,214,110' : '190,236,255';
    ctx.save();
    var pulse = l.ok ? .16 + .08 * Math.sin(t * 5) : .05, top = y - band * .68;
    ctx.fillStyle = 'rgba(' + col + ',' + (picked ? .34 : hover && l.ok ? .26 : pulse) + ')';
    ctx.beginPath(); ctx.roundRect(x0, top, x1 - x0, band, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(' + col + ',' + (l.ok ? .95 : .3) + ')'; ctx.lineWidth = picked ? 4 : 2; ctx.setLineDash(picked || !l.ok ? [] : [10, 6]); ctx.lineDashOffset = -t * 30; ctx.stroke(); ctx.setLineDash([]);
    ctx.font = font(800, 15); ctx.textAlign = 'center';
    var text = (picked ? '✔ ' : '') + (l.ok ? (l.grade === 'best' ? '◎ ' : l.grade === 'risk' ? '⚠ ' : '') + l.note + (l.est >= 1 ? '  −' + Math.round(l.est) + '명쯤' : '') : '✕ ' + l.note);
    var tw = Math.min(x1 - x0 - 10, ctx.measureText(text).width + 16), cx = (x0 + x1) / 2;
    ctx.fillStyle = 'rgba(12,10,8,.82)'; ctx.beginPath(); ctx.roundRect(cx - tw / 2, top + 4, tw, 23, 6); ctx.fill();
    ctx.fillStyle = 'rgb(' + col + ')'; ctx.fillText(text, cx, top + 21, tw - 10);
    ctx.restore();
  };
})(window.G = window.G || {});
