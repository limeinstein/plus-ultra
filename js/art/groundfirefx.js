/* 땅에 붙은 불. 불길과 그을음은 지면에서, 연기와 불티는 그 위에서 그린다. */
(function (G) {
  'use strict';
  var A = G.GroundFireFx = {}, U = G.U, stamps = {};
  function cfg() { return G.FX.groundFire; }
  function frac(x) { return x - Math.floor(x); }
  function rand(seed) { return frac(Math.sin(seed * 72.37 + 2.11) * 43758.5453); }
  function valueNoise(x, y, seed) {
    var i = Math.floor(x), j = Math.floor(y), a = frac(x), b = frac(y), at = i + j * 59 + seed;
    a *= a * (3 - 2 * a); b *= b * (3 - 2 * b);
    return U.lerp(U.lerp(rand(at), rand(at + 1), a), U.lerp(rand(at + 59), rand(at + 60), a), b);
  }
  function flameStamp(variant) {
    var key = 'flame' + variant;
    if (stamps[key]) return stamps[key];
    var K = cfg(), size = K.stamp, tex = document.createElement('canvas'), seed = variant * 137;
    tex.width = size; tex.height = Math.round(size * 1.45);
    var ctx = tex.getContext('2d'), pixels = ctx.createImageData(size, tex.height);
    for (var y = 0; y < tex.height; y++) {
      var v = 1 - (y + .5) / tex.height;
      var center = Math.sin(v * 6.5 + variant) * v * .19 + v * v * (rand(seed + 1) - .5) * .20;
      var width = Math.pow(1 - v, .94) * (.19 + .25 * Math.sin(v * Math.PI) + v * .11);
      for (var x = 0; x < size; x++) {
        var u = (x + .5) / size - .5, n = valueNoise(u * 9, v * 10, seed);
        var grain = .68 * n + .32 * valueNoise(u * 23, v * 27, seed + 29);
        var body = width - Math.abs(u - center + (grain - .5) * (.11 + v * .13));
        var heat = U.clamp(body * 4.9 + n * .47 - v * .35, 0, 1);
        var at = (y * size + x) * 4;
        for (var c = 0; c < 3; c++) {
          pixels.data[at + c] = U.lerp(U.lerp(K.edge[c], K.warm[c], Math.min(1, heat * 2.5)), K.hot[c], heat * heat);
        }
        pixels.data[at + 3] = 255 * U.clamp(body * 14 + (grain - .56) * 1.3, 0, 1)
          * U.clamp(v * 10 + .06, 0, 1) * (.50 + grain * .50);
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return stamps[key] = tex;
  }
  function stamp(id, stops) {
    if (stamps[id]) return stamps[id];
    var size = cfg().stamp, c = document.createElement('canvas'), h = size / 2;
    c.width = c.height = size;
    var ctx = c.getContext('2d');
    if (id === 'smoke') {
      // 겹치는 잔연기는 한 번 그려 두고 회전과 크기만 달리한다.
      for (var i = 0; i < 9; i++) {
        var x = h + (rand(i + 71) - .5) * h, y = h + (rand(i + 47) - .5) * h;
        var r = h * (.29 + rand(i + 14) * .34), g = ctx.createRadialGradient(x, y, 0, x, y, r);
        var grey = Math.round(38 + rand(i) * 40);
        g.addColorStop(0, 'rgba(' + grey + ',' + (grey - 5) + ',' + (grey - 8) + ',.56)');
        g.addColorStop(.54, 'rgba(' + grey + ',' + (grey - 5) + ',' + (grey - 8) + ',.29)');
        g.addColorStop(1, 'rgba(' + grey + ',' + (grey - 5) + ',' + (grey - 8) + ',0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    } else {
      var gradient = ctx.createRadialGradient(h, h, 0, h, h, h);
      stops.forEach(function (color, i) { gradient.addColorStop(i / (stops.length - 1), color); });
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, size, size);
    }
    return stamps[id] = c;
  }
  function mark(ctx, img, x, y, rx, ry) {
    ctx.drawImage(img, x - rx, y - ry, 2 * rx, 2 * ry);
  }
  A.ground = function (ctx, p) {
    var x = p.x, y = p.y, r = p.r, seed = p.seed;
    var char = stamp('char', ['rgba(25,18,14,.86)', 'rgba(40,27,17,.60)', 'rgba(61,35,18,.24)', 'rgba(68,32,17,0)']);
    ctx.save();
    ctx.globalAlpha *= p.scorch;
    for (var i = 0; i < 3; i++) {
      mark(ctx, char, x + (i - 1) * r * .49, y + (rand(seed + i) - .5) * r * .45, r * (.55 + rand(seed + i + 8) * .39), r * .45);
    }
    ctx.restore();
    if (p.heat <= .03) return;
    var light = stamp('light', ['rgba(255,181,74,.72)', 'rgba(255,107,30,.49)', 'rgba(240,55,12,.22)', 'rgba(255,74,13,0)']);
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha *= p.heat * (.83 + Math.sin(p.t * 9 + seed) * .10 + Math.sin(p.t * 15 + seed) * .07);
    mark(ctx, light, x, y - r * .17, r * 1.85, r * 1.05);
    ctx.restore();
  };
  A.flames = function (ctx, p) {
    if (p.heat <= .03) return;
    var c = cfg(), r = p.r, count = r >= c.tiny ? c.tongues : Math.ceil(c.tongues / 2);
    var halo = stamp('halo', ['rgba(255,138,40,.51)', 'rgba(255,109,30,.22)', 'rgba(255,92,8,0)']);
    ctx.save(); ctx.globalAlpha *= p.heat;
    mark(ctx, halo, p.x + r * p.wind * .35, p.y - r * .4, r * 1.52, r * 1.04);
    for (var i = 0; i < count; i++) {
      var n = p.seed + i * 7.31, depth = i / (count - 1), wave = p.t * (9 + rand(n + 1) * 7) + n;
      var x = p.x + (rand(n) - .5) * r * 1.65, y = p.y + (depth - .5) * r * .68;
      var phase = Math.sin(wave) * .18 + Math.cos(wave * 1.67) * .16;
      var h = r * (.57 + rand(n + 4) * .91) * (.83 + phase) * p.heat;
      var lean = p.wind + Math.sin(wave * .58) * .40, w = h * (.75 + rand(n + 8) * .46);
      var tex = flameStamp(Math.floor(rand(n + 71) * c.flameVariants));
      ctx.save(); ctx.transform(1, 0, -lean, 1, x, y);
      ctx.drawImage(tex, -w / 2, -h, w, h);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .76;
      ctx.drawImage(tex, -w * .32, -h * .68, w * .61, h * .72);
      ctx.restore();
    }
    ctx.restore();
  };
  A.air = function (ctx, p) {
    if (p.smoke <= .03) return;
    var c = cfg(), r = p.r, n = r >= c.tiny ? c.smoke : Math.ceil(c.smoke / 2), base = ctx.globalAlpha;
    var img = stamp('smoke');
    ctx.save();
    for (var i = 0; i < n; i++) {
      var seed = p.seed + i * 9.03, age = frac(p.t * (.53 + .16 * rand(seed)) + i / n);
      var x = p.x + (rand(seed + 1) - .5) * r * .99 + p.wind * r * age * 1.85;
      var y = p.y - r * (.38 + age * (1.83 + .7 * p.heat)), size = r * (.56 + age * 1.24);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rand(seed + 2) * Math.PI + age * .55);
      ctx.globalAlpha = base * p.smoke * Math.sin(age * Math.PI) * (.80 - age * .28);
      mark(ctx, img, 0, 0, size, size * .74);
      ctx.restore();
    }
    ctx.fillStyle = c.ember;
    for (var j = 0; j < c.sparks && p.heat > .10; j++) {
      var v = p.seed + j * 21, s = frac(p.t * (.65 + rand(v) * .54) + rand(v + 1));
      var sx = p.x + r * ((rand(v + 5) - .5) * 1.22 + s * p.wind * 1.9 + .11 * Math.sin(s * 9 + v));
      var sy = p.y - r * s * (1.2 + rand(v + 10) * 1.7), width = U.clamp(r * .045, 1, 3);
      ctx.globalAlpha = base * p.heat * (1 - s) * (.60 + Math.sin(p.t * 19 + v) * .35);
      ctx.fillRect(sx, sy, width, width * .7);
    }
    ctx.restore();
  };
})(window.G = window.G || {});
