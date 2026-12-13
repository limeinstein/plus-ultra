/* 타이틀의 해도와 항해 장면, 항해 계기에서도 쓰는 나침반 시곗바늘 */
(function (G) {
  'use strict';
  var V = G.TitleVoyage = {};
  var A = G.Art, I = G.Img, K = G.FX.title, TAU = Math.PI * 2;
  var atlas = 'ui/storyselect/map-world';
  var chapters = [
    { name: '항해', title: '물결 아래 잠든 해도', icon: 'sail' },
    { name: '해전', title: '검은 돛과 마주치다', icon: 'sword',
      art: ['jhook/cuts/extra-20261122/01_blackwell_broadside'] },
    { name: '탐험', title: '안데스 산길을 넘다', icon: 'compass',
      art: ['legend-events/potosi_caravan'] },
    { name: '교역', title: '동서양 장터를 잇다', icon: 'coin',
      art: ['achievement-events/complete_trade', 'legend-events/xy_market'], places: ['서양 항구', '아유타야'] },
    { name: '이야기', title: '아버지의 사진', icon: 'scroll',
      art: ['story/cuts/prologue'] }
  ];
  var box = { x: 380, y: 385, w: 650, h: 374 };

  // 참고 그림의 투각 무늬를 그리고 두 바늘 끝을 모두 12시 방향으로 맞춘다.
  var hourOutline = [
    'M17 136 Q19 134 25 140 L38 150 L64 158 Q70 150 81 152 L89 151 L88 157',
    'Q95 166 89 174 L96 182 L90 185 L91 191 L103 197 L106 193 L110 195 L108 201',
    'L117 211 L121 207 L126 210 L123 217 L139 224 L133 231 L119 221 L115 225',
    'L111 221 L114 216 L100 204 Q93 202 89 197 L80 193 Q78 202 69 200 L64 203',
    'L60 199 Q49 195 52 184 L54 178 L46 175 L39 176 L41 171 L34 155 L21 143 Z',
    'M40 156 L46 170 Q53 170 59 161 Z',
    'M54 174 Q59 170 62 164 Q61 171 67 178 Q62 175 54 174 Z',
    'M67 165 A10 9 0 1 1 87 165 A10 9 0 1 1 67 165 Z',
    'M56 186 A9 9 0 1 1 74 186 A9 9 0 1 1 56 186 Z',
    'M76 179 L82 176 L88 183 L84 191 L80 189 Z'
  ].join(' ');
  var minuteOutline = [
    'M137 222 L151 207 L146 204 L149 200 L155 201 Q167 188 164 181',
    'L170 180 Q173 170 183 172 L179 166 L182 163 L189 168 Q197 165 202 155',
    'Q211 139 201 135 L203 130 L210 134 Q211 125 223 121 L239 107 L237 104',
    'L248 98 L277 65 Q280 62 282 65 L253 101 L249 113 L244 110 L228 126',
    'L228 134 L222 130 Q215 129 213 138 Q215 147 206 161 Q203 171 194 175',
    'L191 182 L185 187 L190 190 L186 193 L178 191 Q176 201 164 207 L158 211',
    'L155 212 L143 230 Z',
    'M173 179 Q174 175 180 176 Q187 178 181 183 Q176 186 173 182 Z',
    'M158 204 Q169 196 169 188 L174 185 Q176 192 169 200 Z'
  ].join(' ');

  A.titleClockHands = function (handLight) {
    var style = K.sand.hands, center = style.diameter / 2;
    function draw(name, outline, fromTipX, fromTipY) {
      var paint = handLight ? handLight[name] : style[name], pivotX = 135, pivotY = 225;
      var canvas = A.canvas(style.diameter, style.diameter);
      canvas.className = 'title-hand title-hand-' + name;
      var ctx = canvas.getContext('2d');
      ctx.save();
      ctx.translate(center, center);
      if (handLight) ctx.scale(handLight.widthScale, 1);
      ctx.rotate(-Math.atan2(fromTipX - pivotX, pivotY - fromTipY));
      ctx.scale(style[name].scale, style[name].scale);
      ctx.translate(-pivotX, -pivotY);
      var finish = ctx.createLinearGradient(fromTipX - 18, fromTipY + 18, fromTipX + 18, fromTipY - 18);
      finish.addColorStop(0, paint.face);
      finish.addColorStop(.52, paint.light);
      finish.addColorStop(1, paint.dark);
      var shape = new Path2D(outline);
      ctx.lineJoin = 'round';
      if (handLight) {
        ctx.save();
        ctx.strokeStyle = paint.edge; ctx.lineWidth = handLight.rimWidth;
        ctx.shadowColor = paint.face; ctx.shadowBlur = handLight.glowBlur;
        ctx.stroke(shape);
        ctx.restore();
      }
      ctx.fillStyle = finish;
      ctx.fill(shape, 'evenodd');
      ctx.lineWidth = handLight ? handLight.coreWidth : 1.25;
      ctx.strokeStyle = handLight ? paint.face : paint.dark;
      ctx.stroke(shape);
      ctx.restore();
      return canvas;
    }
    return { hour: draw('hour', hourOutline, 18, 136), minute: draw('minute', minuteOutline, 281, 65) };
  };

  function compass(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#efca7f';
    [1, .87, .27].forEach(function (size) {
      ctx.beginPath(); ctx.arc(0, 0, r * size, 0, TAU); ctx.stroke();
    });
    for (var i = 0; i < 16; i++) {
      var tip = r * (i % 4 === 0 ? 1.25 : i % 2 === 0 ? .87 : .61);
      ctx.rotate(TAU / 16);
      ctx.beginPath(); ctx.moveTo(0, -tip); ctx.lineTo(r * .11, -r * .16); ctx.lineTo(0, 0);
      ctx.lineTo(-r * .11, -r * .16); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#397767' : '#d7ad69';
      ctx.fill(); ctx.stroke();
    }
    ctx.font = '16px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f6de9f';
    ctx.fillText('N', 0, -r * 1.41);
    ctx.restore();
  }

  function seaEdge(ctx) {
    ctx.beginPath();
    ctx.moveTo(-8, 22);
    ctx.bezierCurveTo(184, -6, 480, -14, 636, 17);
    ctx.bezierCurveTo(668, 41, 569, 57, 549, 91);
    ctx.bezierCurveTo(501, 116, 581, 126, 512, 156);
    ctx.bezierCurveTo(475, 189, 409, 223, 403, 258);
    ctx.bezierCurveTo(376, 297, 283, 333, 171, 361);
    ctx.bezierCurveTo(145, 374, 103, 355, 105, 320);
    ctx.bezierCurveTo(136, 254, 71, 236, -8, 202);
    ctx.closePath();
  }

  function makeChart(map) {
    var canvas = document.createElement('canvas');
    canvas.width = box.w; canvas.height = box.h;
    var ctx = canvas.getContext('2d'), w = box.w, h = box.h;
    ctx.save(); seaEdge(ctx); ctx.clip();
    if (map) {
      ctx.globalAlpha = .97;
      ctx.drawImage(map, map.naturalWidth * .18, map.naturalHeight * .05,
        map.naturalWidth * .78, map.naturalHeight * .94, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = 'rgba(247,215,154,.30)';
    ctx.lineWidth = .8;
    for (var x = -144; x < w; x += 48) {
      ctx.beginPath(); ctx.moveTo(x + 140, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (var y = 16; y < h; y += 27) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y - 15); ctx.stroke();
    }
    ctx.save();
    ctx.setLineDash([4, 7]);
    ctx.strokeStyle = '#ffe099'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(143, 140); ctx.bezierCurveTo(215, 186, 360, 257, 496, 142); ctx.stroke();
    ctx.restore();
    compass(ctx, 235, 225, 37);
    ctx.restore();
    // 해안선과 수평선에서 잉크가 먼저 사라지고 얕은 물 안쪽에서 선명해진다.
    ctx.globalCompositeOperation = 'destination-in';
    var water = ctx.createRadialGradient(295, 216, 56, 295, 198, 324);
    water.addColorStop(0, '#fff'); water.addColorStop(.6, 'rgba(255,255,255,.88)');
    water.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = water; ctx.fillRect(0, 0, w, h);
    var depth = ctx.createLinearGradient(0, 0, 0, h);
    depth.addColorStop(0, 'rgba(255,255,255,0)'); depth.addColorStop(.25, 'rgba(255,255,255,.34)');
    depth.addColorStop(.63, '#fff'); depth.addColorStop(.83, 'rgba(255,255,255,.83)');
    depth.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = depth; ctx.fillRect(0, 0, w, h);
    return canvas;
  }

  function submerged(ctx, chart, t) {
    ctx.save();
    ctx.globalAlpha = K.chartOpacity;
    for (var y = 0; y < box.h; y += K.strip) {
      var dx = K.refraction * (Math.sin(y * .055 + t * 1.8) + .45 * Math.sin(y * .117 - t * 1.2));
      var dy = Math.min(K.strip, box.h - y);
      ctx.drawImage(chart, 0, y, box.w, dy, box.x + dx, box.y + y, box.w, dy);
    }
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(box.x, box.y);
    seaEdge(ctx); ctx.clip();
    ctx.lineWidth = 1.1;
    for (var i = 0; i < 32; i++) {
      var p = (i * 97.3 + t * (8 + i % 4)) % 620;
      var py = 44 + (i * 31.7) % 290;
      ctx.globalAlpha = (.2 + .18 * Math.sin(t * 1.5 + i)) * Math.sin(Math.PI * p / 620);
      ctx.strokeStyle = '#a1ead7';
      ctx.beginPath(); ctx.moveTo(p, py);
      ctx.quadraticCurveTo(p + 14, py + 2.6, p + 27 + i % 9, py - 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function wake(ctx, x, y, course, len, t) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-course);
    var foam = ctx.createLinearGradient(-len * .5, 0, -len * 1.45, 0);
    foam.addColorStop(0, 'rgba(214,251,238,.72)'); foam.addColorStop(1, 'rgba(214,251,238,0)');
    ctx.strokeStyle = foam; ctx.lineWidth = 1.7;
    for (var i = 0; i < 6; i++) {
      var a = (i + t * 1.9) % 6 / 6, end = -len * (.49 + a * 1.05), width = len * (.045 + .25 * a);
      ctx.beginPath(); ctx.moveTo(end + len * .19, -width);
      ctx.quadraticCurveTo(end - len * .14, 0, end + len * .2, width); ctx.stroke();
    }
    ctx.restore();
  }
  V.drawWake = wake;

  function glow(ctx, x, y, radius, inner, outer) {
    var light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, inner); light.addColorStop(1, outer);
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function broadside(ctx, t, from, to, direction) {
    if (t < 0 || t > 2.4) return;
    var visibility = Math.min(from.alpha, to.alpha);
    ctx.save();
    for (var i = 0; i < 5; i++) {
      var p = t - i * .064;
      if (p < 0) continue;
      var x = from.x + (i - 2) * from.len * .115, y = from.y + direction * from.len * .095;
      if (p < .19) {
        ctx.globalAlpha = (1 - p / .19) * visibility;
        glow(ctx, x, y, 20, '#fffbdd', 'rgba(248,114,25,0)');
      }
      if (p < 1.9) {
        ctx.globalAlpha = .64 * (1 - p / 1.9) * visibility;
        glow(ctx, x + p * 12, y + direction * p * 8, 9 + p * 15, '#e6d8bf', 'rgba(176,178,159,0)');
      }
      var hitX = to.x + (i - 2) * to.len * .14, hitY = to.y - direction * to.len * .14;
      if (p > .1 && p < .55) {
        var q = (p - .1) / .45;
        ctx.globalAlpha = .82 * visibility;
        ctx.strokeStyle = '#fff1c7'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(x + (hitX - x) * q, y + (hitY - y) * q - Math.sin(Math.PI * q) * 11);
        ctx.lineTo(x + (hitX - x) * (q - .073), y + (hitY - y) * (q - .073) - Math.sin(Math.PI * q) * 11);
        ctx.stroke();
      }
      if (p > .55 && p < 1.28) {
        var impact = (p - .55) / .73;
        ctx.globalAlpha = (1 - impact) * visibility;
        ctx.strokeStyle = '#d5f4e9'; ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.ellipse(hitX, hitY, 4 + 29 * impact, 1.8 + 8 * impact, 0, 0, TAU); ctx.stroke();
        glow(ctx, hitX, hitY - impact * 21, 7 + impact * 8, '#e6fff9', 'rgba(180,238,230,0)');
      }
    }
    ctx.restore();
  }

  function fleet(ctx, specs, t) {
    var points = K.ships.map(function (ship, i) {
      var phase = (t / ship.period + ship.phase) % 1, distance = (phase - .5) * ship.reach;
      return {
        x: ship.x + Math.cos(ship.course) * distance,
        y: ship.y - Math.sin(ship.course) * distance + Math.sin(t * 2.2 + i) * 2.3,
        alpha: Math.min(1, phase * 8, (1 - phase) * 8),
        course: ship.course + Math.sin(t * .67 + i) * .052, len: ship.len, spec: specs[i]
      };
    });
    points.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (p) {
      ctx.save(); ctx.globalAlpha = p.alpha;
      wake(ctx, p.x, p.y, p.course, p.len, t);
      A.shipTop(ctx, p.x, p.y, p.course, p.len, p.spec, t);
      ctx.restore();
    });
    var volley = (t + .62) % K.broadsideEvery;
    broadside(ctx, volley, points[0], points[1], 1);
    broadside(ctx, volley - 1.35, points[1], points[0], -1);
  }

  V.mount = function (game, wrap) {
    var cover = A.titleScene(), chart = makeChart(null), ctx = game.sceneCtx();
    var specs = K.ships.map(function (ship) { return A.shipLook(ship.type, { noWake: true }); });
    var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var index = 0, time = 0, elapsed = 0, frame = 0, paused = motion.matches, active = true;
    var artwork = wrap.querySelector('.title-vignette'), caption = wrap.querySelector('.title-caption');
    var tiles = wrap.querySelector('.title-chapters'), toggle = wrap.querySelector('.title-motion');
    artwork.style.setProperty('--title-fade', K.fade + 's');

    function paint() {
      ctx.drawImage(cover, 0, 0, 1600, 900);
      submerged(ctx, chart, time);
      fleet(ctx, specs, time);
    }
    function show(i) {
      index = i; elapsed = 0;
      var chapter = chapters[i];
      caption.textContent = G.T(chapter.title);
      artwork.replaceChildren();
      artwork.hidden = !chapter.art;
      if (chapter.art) chapter.art.forEach(function (key, j) {
        var panel = G.U.el('div', 'title-vignette-panel');
        if (chapter.places) panel.appendChild(G.U.el('span', 'title-place', G.U.esc(G.T(chapter.places[j]))));
        artwork.appendChild(panel);
        I.load(key).then(function (im) {
          if (im && panel.isConnected) panel.style.backgroundImage = 'url("' + im.currentSrc + '")';
        });
      });
      Array.prototype.forEach.call(tiles.children, function (button, j) {
        button.setAttribute('aria-pressed', String(i === j));
      });
    }
    function setPaused(value) {
      paused = value;
      toggle.innerHTML = G.icon(paused ? 'play' : 'pause') + '<span>' + G.U.esc(G.T(paused ? '장면 재생' : '장면 멈춤')) + '</span>';
    }
    var pictures = chapters.map(function (ch, i) {
      var button = G.U.el('button', 'title-chapter', '<span>' + G.icon(ch.icon) + G.U.esc(G.T(ch.name)) + '</span>');
      button.type = 'button';
      button.onclick = function () { show(i); setPaused(true); };
      tiles.appendChild(button);
      return button;
    });
    var coverReady = I.resolve(I.chain.title()).then(function (result) {
      if (!active || !result) return;
      cover = result.img; pictures[0].style.backgroundImage = 'url("' + cover.currentSrc + '")'; paint();
    });
    var chartReady = I.load(atlas).then(function (im) {
      if (!active || !im) return;
      chart = makeChart(im); paint();
    });
    chapters.slice(1).forEach(function (chapter, i) {
      I.load(chapter.art[0]).then(function (im) {
        if (active && im) pictures[i + 1].style.backgroundImage = 'url("' + im.currentSrc + '")';
      });
    });
    G.ShipSprite.preload(K.ships.map(function (ship) { return ship.type; })).then(function () {
      if (active) paint();
    });
    function motionChanged(event) { setPaused(event.matches); }
    motion.addEventListener('change', motionChanged);
    toggle.onclick = function () { setPaused(!paused); };
    setPaused(paused); show(0); game.setScene(null); paint();
    var canvas = game.canvases().scene;
    canvas.addEventListener('contextrestored', paint);
    return {
      ready: Promise.all([coverReady, chartReady]),
      update: function (dt) {
        if (paused || document.hidden || G.UI.busy() || (G.Loader && G.Loader.busy())) return;
        time += dt; elapsed += dt; frame += dt;
        if (elapsed >= K.dwell) show((index + 1) % chapters.length);
        if (frame >= 1 / K.fps) { frame %= 1 / K.fps; paint(); }
      },
      dispose: function () {
        active = false;
        motion.removeEventListener('change', motionChanged);
        canvas.removeEventListener('contextrestored', paint);
      }
    };
  };
})(window.G = window.G || {});
