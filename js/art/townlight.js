/* 도시의 시간과 조명. 같은 거리·건물·문을 두고 하늘과 불빛만 바꾼다. */
(function (G) {
  'use strict';
  var L = G.TownLight = {}, U = G.U, I = G.Img, F = G.FX.townLight;
  var points = G.TOWN_LIGHTS || {};
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  L.wrap = function (h) { return h >= 0 && h < 24 ? h : (h % 24 + 24) % 24; };
  L.hour = function (s) { return s && Number.isFinite(s.cityHour) ? L.wrap(s.cityHour) : F.start; };
  // 노을과 새벽에만 바탕을 조금씩 갱신한다. 한낮과 한밤에는 같은 그림을 쓴다.
  L.sample = function (s) {
    var h = L.hour(s), dawn = h < F.morning;
    var night = dawn ? (F.morning - h) / (F.morning - F.dawn) : (h - F.golden) / (F.night - F.golden);
    var step = Math.round(clamp(night) * F.steps);
    var t = step / F.steps, dark = t * t * (3 - 2 * t);
    return { key: dawn && t < 1 ? -step : step, dark: dark, warm: 4 * t * (1 - t), lamps: clamp((dark - .16) / .73),
      colors: dawn ? F.sunrise : F.sundown,
      phase: h < F.dawn || h >= F.night ? 'night' : dawn ? 'dawn' : h >= F.sunset ? 'dusk' : h >= F.golden ? 'golden' : 'day' };
  };

  function wash(p, color, opacity, blend) {
    if (opacity <= 0) return;
    p.save(); p.globalCompositeOperation = blend || 'source-over'; p.globalAlpha = opacity;
    p.fillStyle = color; p.fillRect(0, 0, p.canvas.width, p.canvas.height); p.restore();
  }
  function gradient(p, stops) {
    var g = p.createLinearGradient(0, 0, 0, p.canvas.height);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g;
  }
  // 빛 번짐은 단위 원으로 만들고 그릴 때만 위치와 크기를 바꾼다. 화면이 닫히면 함께 비운다.
  var lights = new WeakMap();
  function glow(p, x, y, w, h, color, alpha, blend) {
    if (alpha <= 0) return;
    var palette = lights.get(p);
    if (!palette) lights.set(p, palette = Object.create(null));
    var g = palette[color];
    if (!g) {
      g = palette[color] = p.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color); g.addColorStop(.42, color + '72'); g.addColorStop(1, color + '00');
    }
    p.save(); p.translate(x, y); p.scale(w, h); p.globalAlpha *= alpha;
    p.globalCompositeOperation = blend || 'screen';
    p.fillStyle = g; p.fillRect(-1, -1, 2, 2); p.restore();
  }
  function disk(p, x, y, radius, color) {
    p.fillStyle = color; p.beginPath(); p.arc(x, y, radius, 0, Math.PI * 2); p.fill();
  }
  L.tintView = function (p) {
    wash(p, gradient(p, [[0,'#152b50'],[.23,'#3a5885'],[.43,'#283960'],[1,'#172b4a']]), 1, 'multiply');
    wash(p, '#0e1a38', .28, 'screen');
  };

  // 실내 원본을 먼저 그린 뒤 빛을 입힌다. 늦게 받은 원화에도 입장 시각의 빛을 입힌다.
  L.room = function (p, sun, key) {
    if (!sun.key) return;
    var f = F.inside, n = sun.dark, w = p.canvas.width, h = p.canvas.height;
    var img = key && I.get(key), scale = img && Math.max(w / img.naturalWidth, h / img.naturalHeight);
    var dw = img ? scale * img.naturalWidth : w, dh = img ? scale * img.naturalHeight : h;
    wash(p, '#ffab70', f.warmth * sun.warm, 'multiply');
    wash(p, gradient(p, [[0,'#394478'],[.43,'#645a82'],[1,'#524f74']]), n * f.cool, 'multiply');
    wash(p, '#0f1934', n * .36, 'screen');
    // 열린 문과 큰 창을 통해 보이는 리스본 술집의 바깥.
    if (key === 'interiors/tavern_europe') {
      p.save();
      p.clip(new Path2D('M664 620 V457 Q665 414 722 415 Q739 415 750 425 L742 430 L741 610 L775 620 Z M445 116 L469 118 V204 L445 188 Z M503 120 H519 V212 H503 Z M1175 136 L1236 127 V190 L1175 226 Z M398 406 L435 410 V512 L398 510 Z M930 437 H981 V519 H930 Z'));
      wash(p, '#4068af', n, 'multiply'); wash(p, '#ffad63', sun.warm * .52, 'multiply');
      p.restore();
    }
    var lamps = points[key] || [];
    lamps.forEach(function (a) {
      var x = w / 2 + (a[0] / 1000 - .5) * dw, y = h / 2 + (a[1] / 1000 - .5) * dh;
      var r = key === 'interiors/tavern_europe' && a[0] === 943 ? f.glow * 2.2 : f.glow;
      glow(p, x, y, r, r, '#ff8124', sun.lamps * f.candle);
      glow(p, x, y, r * .27, r * .35, '#ffbe57', sun.lamps * f.candle);
    });
    if (!lamps.length) glow(p, w * .48, h * .64, w * .43, h * .51, '#ec8133', n * .27);
    G.Art.vignette(p, w, h, f.edge * n);
  };

  function reflection(p, rng, x, y, w, h, color, alpha) {
    glow(p, x, y + h * .31, w, h * .35, color, alpha * .26);
    p.save(); p.globalCompositeOperation = 'screen'; p.fillStyle = color;
    for (var i = 0; i < h; i++) {
      var t = rng(), d = w * (.16 + t * .78);
      p.globalAlpha = alpha * (1 - t) * (.14 + rng() * .78);
      p.fillRect(x + (rng() - .6) * d * 2, y + h * t, d * (.1 + rng() * .34), .6 + rng());
    }
    p.restore();
  }
  // 하늘이 열린 곳만 달을 놓고, 먼 마을의 불을 원화의 어두운 창 근처에 붙인다.
  function skyline(p, st, sun) {
    var data = points[st.scenery], sky = data && data[0], dots = data && data[1];
    var f = F.sky, k = sun.lamps, rng = U.makeRng(171 + st.city.id);
    var a = st.bgFrame, x, y, i, best = 0, height = 0;
    var shore = F.shore[st.scenery];
    p.save(); p.translate(a.x, 0); p.scale(a.w / 1600, a.h / 900);
    if (sky) {
      for (i = 1; i < sky.length - 1; i++) {
        var depth = Math.min(sky[i], Math.max(sky[i - 1], sky[i + 1])) * 900 / 216;
        var pos = (i + .5) / sky.length;
        var score = Math.min(depth, f.high + f.clearance) - Math.abs(pos - .44) * 150;
        if (pos < .31 || pos > .71 || score <= best) continue;
        best = score; x = pos * 1600; height = depth;
      }
    } else if (!st.scenery) { x = 740; height = 142; }
    if (sky || !st.scenery) {
      for (i = 0; i < f.stars; i++) {
        var u = rng(), v = rng() * .20;
        // 코드로 그린 도시에서는 양옆의 가까운 건물을 피한다.
        if (sky ? v + .005 > sky[Math.floor(u * sky.length)] / 216 : u < .2 || u > .8) continue;
        p.globalAlpha = k * (.25 + .67 * rng()); disk(p, u * 1600, v * 900, .35 + rng() * .9, '#fff6d5');
      }
      p.globalAlpha = 1;
    }
    if (height >= f.low + f.clearance) {
      y = Math.min(f.high, height - f.clearance);
      var moon = clamp((sun.dark - .62) / .38);
      var sunset = sun.warm * clamp((.65 - sun.dark) * 4);
      glow(p, x, y, f.glow * 2, f.glow, sun.colors.glow, sunset * .78);
      glow(p, x, y, f.glow, f.glow, '#84acff', moon * .56);
      glow(p, x, y, f.glow * .52, f.glow * .52, '#d6eaff', moon * .76);
      p.globalAlpha = sunset; disk(p, x, y, f.sun, '#fff5b9');
      p.globalAlpha = moon; disk(p, x, y, f.moon, '#fff7df'); p.globalAlpha = 1;
      if (shore) reflection(p, rng, x, shore, 104, 360, '#cee6ff', moon * F.street.reflection);
    }
    if (dots && k) dots.forEach(function (pt, j) {
      var px = pt[0] * 1600 / 384, py = pt[1] * 900 / 216;
      if (shore && py > shore || py < (F.firstLight[st.scenery] || 0)) return;
      var light = (.34 + rng() * .66) * k;
      glow(p, px, py, 9, 8, '#ff8929', light * .83);
      p.globalAlpha = light; p.fillStyle = '#ffe3a4'; p.fillRect(px - 1, py - 1, 2.6, 2.6);
      p.globalAlpha = 1;
      if (shore && j % 5 === 0 && py > shore - 90) reflection(p, rng, px, shore, 24, 112, '#ffba54', light * F.street.reflection);
    });
    p.restore();
  }
  L.background = function (st, sun) {
    if (!st.bgDay) return;
    if (!sun.key) { st.bgCv = st.bgDay; return; }
    if (!st.bgCv || st.bgCv === st.bgDay) st.bgCv = G.Art.canvas(st.bgDay.width, st.bgDay.height);
    var p = st.bgCv.getContext('2d');
    p.drawImage(st.bgDay, 0, 0);
    wash(p, gradient(p, [[0,'#122449'],[.21,'#395d92'],[.36,'#253b66'],[1,'#132e55']]), sun.dark, 'multiply');
    var colors = sun.colors;
    if (sun.warm) {
      wash(p, gradient(p, [[0,colors.top],[.26,colors.horizon],[1,colors.base]]), sun.warm * .62, 'multiply');
      wash(p, gradient(p, [[0,colors.glow + '00'],[.2,colors.glow],[.45,colors.glow + '00']]), sun.warm * .56, 'screen');
    }
    wash(p, '#092048', .23 * sun.dark, 'screen');
    skyline(p, st, sun);
  };
  // 창살을 새로 그리지 않고 원화의 밝기 차이로 창살 사이만 밝힌다.
  // 파일판에서도 화소를 읽어 올 필요가 없다. 처음 밤에 보일 때 한 번만 합성한다.
  L.paper = function (key, img, cv, fullHeight, flip) {
    var panes = G.TOWN_PAPER && G.TOWN_PAPER[key];
    if (!img || !panes) return null;
    var w = cv.width, h = cv.height, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    return function () {
      var f = F.paper, layer = G.Art.canvas(w, h), p = layer.getContext('2d');
      if (flip) { p.translate(w, 0); p.scale(-1, 1); }
      panes.forEach(function (box) {
        var x = box[0] * w / 1000, y = box[1] * fullHeight / 1000;
        var a = box[2] * w / 1000, b = box[3] * fullHeight / 1000;
        var sw = Math.max(1, Math.round(iw * box[2] / 1000));
        var sh = Math.max(1, Math.round(ih * box[3] / 1000));
        var tile = G.Art.canvas(sw, sh), t = tile.getContext('2d');
        // 창살·종이의 중간 밝기를 회색에 맞춘 뒤 두 값의 차이를 흑백으로 벌린다.
        var sum = box[4] + box[5], inverted = box[4] > box[5];
        t.filter = 'grayscale(1) brightness(' + (255 / sum) + ') contrast(' +
          (sum / Math.abs(box[4] - box[5])) + ')' + (inverted ? ' invert(1)' : '');
        t.drawImage(img, iw * box[0] / 1000, ih * box[1] / 1000, sw, sh, 0, 0, sw, sh);
        t.filter = 'none';
        t.scale(sw, sh);
        var light = t.createRadialGradient(.5, f.center, 0, .5, f.center, f.radius);
        light.addColorStop(0, f.core); light.addColorStop(f.falloff, f.middle); light.addColorStop(1, f.edge);
        t.globalCompositeOperation = 'multiply'; t.fillStyle = light; t.fillRect(0, 0, 1, 1);
        p.drawImage(tile, x, y, a, b);
        glow(p, x + a * .5, y + b * f.center, a * f.spread, b * f.spread, f.halo, f.spill);
      });
      return layer;
    };
  };
  // 별채는 본채 뒤에 선다. 그림과 같은 순서로 포개서 뒤쪽 불빛이 담장에 비치지 않게 한다.
  L.paperHome = function (base, mainLight, annex, sideLight, tier, door) {
    if (!mainLight && !sideLight) return null;
    function face(cv, light) {
      var layer = G.Art.canvas(cv.width, cv.height), p = layer.getContext('2d');
      p.drawImage(cv, 0, 0); p.globalCompositeOperation = 'source-in';
      p.fillStyle = '#000'; p.fillRect(0, 0, cv.width, cv.height);
      if (light) { p.globalCompositeOperation = 'screen'; p.drawImage(light(), 0, 0); }
      return layer;
    }
    return function () {
      return G.HomeBuilding.exterior(face(base, mainLight), face(annex, sideLight), tier, door).cv;
    };
  };

  // 길과 건물의 투명한 가장자리를 남겨 둔다. 원경은 맨 뒤에 붙인다.
  L.street = function (p, st, cam, w) {
    var sun = st.light, f = F.street;
    if (!sun.key) return;
    wash(p, sun.colors.walls, sun.warm * f.warm, 'source-atop');
    wash(p, gradient(p, [[0,'#1c3d6c'],[.46,'#0c2549'],[.78,'#060f2c'],[1,'#040e20']]), sun.dark * f.shade, 'source-atop');
    var k = sun.lamps;
    if (!k) return;
    st.items.forEach(function (it) {
      var x = it.x - cam;
      if (x < -it.w - 100 || x > w + 100 || it.site === 'skydoor' || it.kind === 'einstein') return;
      var dx = x + it.w * it.door.cx, base = it.base;
      var spots = it.lights && points[it.artKey];
      var radius = Math.min(it.w * .46, 156);
      glow(p, dx, base + 14, radius, 40, '#ff9c32', k * f.door);
      glow(p, dx, base - 36, radius * .69, 102, '#ff982d', k * (spots || it.paper ? .2 : .36));
      if (it.paper) {
        if (typeof it.paper === 'function') it.paper = it.paper();
        p.save(); p.globalCompositeOperation = 'screen'; p.globalAlpha = k * F.paper.strength;
        p.drawImage(it.paper, x, base - it.h);
        p.restore();
      }
      var lamps = it.lights && it.paper && G.TOWN_PAPER_LAMPS[it.artKey] || (spots && spots[0]);
      if (!lamps) return;
      p.save(); p.translate(x + (it.flip ? it.w : 0), base - it.h);
      if (it.flip) p.scale(-1, 1);
      lamps.forEach(function (pt) {
        var a = it.w * pt[0] / 1000, b = it.artH * pt[1] / 1000;
        var strength = k * f.lamp * (lamps.length > 5 ? .68 : 1);
        glow(p, a, b, 53, 62, '#ff8614', strength * .74);
        glow(p, a, b, 14, 18, '#ffc749', strength);
        glow(p, a, b, 4, 6, '#fff7bd', strength);
      });
      if (!it.paper) spots[1].forEach(function (pt) {
        var a = it.w * pt[0] / 1000, b = it.artH * pt[1] / 1000;
        var width = it.w * pt[2] / 1000, height = it.artH * pt[3] / 1000;
        glow(p, a + width / 2, b + height / 2, width * 1.5, height * 1.4, '#ff8324', k * .46);
        p.save(); p.globalCompositeOperation = 'screen'; p.globalAlpha = k * f.window;
        p.fillStyle = '#ffad42';
        var cols = width > 17 ? 2 : 1, rows = height > 38 ? 3 : 2;
        for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
          p.fillRect(a + i * width / cols + 1, b + j * height / rows + 1, width / cols - 2, height / rows - 2);
        }
        p.restore();
      });
      p.restore();
    });
  };

  // 부두 소품은 직접 눌러 들어가는 대상이 아니다. 먼 풍경보다 빠르게 지나간다.
  var phases = ['day', 'dusk', 'night'];
  function propStyle(c) {
    if (/^(ib|ne|it|gr|co|ru)$/.test(c.style)) return 'lamp';
    if (/^(cn|jp|kr|se)$/.test(c.style)) return 'paper';
    return 'fire';
  }
  function propKey(name, i) { return 'street-light/' + name + '-' + phases[i]; }
  L.chains = function (c) {
    var keys = [];
    [propStyle(c), 'cargo'].forEach(function (name) {
      if (name === 'cargo' && !c.port) return;
      phases.forEach(function (_, i) { var key = propKey(name, i); if (I.has(key)) keys.push([key]); });
    });
    return keys;
  };
  L.props = function (c, ready) {
    var out = {};
    L.chains(c).forEach(function (ch) {
      var key = ch[0]; out[key] = ready[key] && ready[key].img || I.get(key);
    });
    return out;
  };
  L.front = function (p, st, cam, w) {
    var f = F.near, sun = st.light, k = sun.lamps, hero = st.hero.x - cam;
    var style = propStyle(st.city);
    for (var i = Math.max(0, Math.floor((cam * f.speed - f.first - 180) / f.gap)); ; i++) {
      var x = f.first + i * f.gap - cam * f.speed;
      if (x > w + 180) break;
      if (x < -180) continue;
      var cargo = i % 2 && st.city.port, kind = cargo ? 'cargo' : style;
      if (!cargo && i % 2 && !st.city.port) continue;
      var distance = Math.abs(x - hero);
      var alpha = clamp((distance - f.hideAt) / (f.fadeAt - f.hideAt));
      st.items.forEach(function (it) {
        var d = Math.abs(x - (it.x + it.door.cx * it.w - cam));
        alpha = Math.min(alpha, clamp(d / f.hideAtDoor));
      });
      var index = sun.dark < .5 ? 0 : 1, blend = sun.dark * 2 - index;
      var a = st.props[propKey(kind, index)], b = st.props[propKey(kind, index + 1)];
      if (!alpha || !a || !b) continue;
      p.save(); p.globalAlpha = f.opacity * alpha;
      glow(p, x, f.base - 5, cargo ? 144 : 104, 21, '#100c13', .92, 'multiply');
      if (!cargo) glow(p, x, f.base - 22, 209, 53, '#ffa141', k * .51);
      var h = f.height[kind], width = h * a.naturalWidth / a.naturalHeight;
      if (blend < 1) p.drawImage(a, x - width / 2, f.base - h, width, h);
      if (blend) { p.save(); p.globalAlpha *= blend; p.drawImage(b, x - width / 2, f.base - h, width, h); p.restore(); }
      if (!cargo) glow(p, x, f.base - h * f.bulb[kind], 114, 126, '#ffab3a', k * .82);
      p.restore();
    }
  };
})(window.G = window.G || {});
