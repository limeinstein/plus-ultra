/* 산타 마을과 썰매 길의 코드 그림 (G.SantaArt) — 사건 js/systems/santa.js가 장면 액자(G.FamEv.showPic {canvas})에 띄운다. 2026-12-05
   · village(): 오로라 아래 눈 덮인 통나무 마을 · 불 켜진 창 · 성탄 나무 · 마구간의 순록과 썰매 · 내리는 눈 (그림 legend-events/santa_village가 있으면 그 그림을 쓴다)
   · tour(stops): 밤의 세계 해도 위를 썰매가 서쪽으로 한 바퀴 돈다. fly(i)로 i번째 들르는 곳까지 날고, mark(i, 'gift'|'tear')로 선물·울보 표시를 남긴다.
     바탕은 G.Geo 땅 모양(sdf)을 반 도 간격으로 떠서 밤빛으로 칠하고(높은 위도는 눈빛) 도시마다 불빛을 켠다. 카메라가 썰매를 따라 옆으로 흐르며 경도 ±180°를 이어 붙인다.
   · 그리기는 requestAnimationFrame, 약속(fly)은 setTimeout으로 끝난다 — 시험에서 rAF를 막아도 사건은 멈추지 않는다.
   조정값: 그림 크기는 G.FX.famScene(액자)과 같다(1008 × 448) · K 해상도 배율 */
(function (G) {
  'use strict';
  var A = G.SantaArt = {};
  var W = 1008, H = 448, K = 1.5;
  function sizeFromFx() { var fx = (G.FX && G.FX.famScene) || {}; W = fx.w || 1008; H = Math.round(W * 256 / 576); }
  function mk(w, h, k) { var c = document.createElement('canvas'); c.width = Math.round(w * (k || 1)); c.height = Math.round(h * (k || 1)); return c; }
  function rng(seed) { var x = seed >>> 0 || 1; return function () { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
  function font(px, bold) { var f = 'sans-serif'; try { f = getComputedStyle(document.body).fontFamily || f; } catch (e) { /* 글꼴은 기본으로 */ } return (bold ? 'bold ' : '') + px + 'px ' + f; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function now() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }

  /** 그리기 고리: rAF가 있으면 rAF로, 멈추면 더 그리지 않는다 */
  function loop(draw) {
    var alive = true, raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : function (f) { return setTimeout(function () { f(); }, 33); };
    function tick() { if (!alive) return; try { draw(now()); } catch (e) { alive = false; console.error(e); return; } raf(tick); }
    draw(now()); raf(tick);
    return { stop: function () { alive = false; }, draw: function () { if (alive) draw(now()); } };
  }

  // ================================================================ 오로라 (두 장면이 함께 쓴다)
  function aurora(ctx, t, top, height, alpha) {
    if (alpha <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var bands = [['rgba(90,255,170,', 0, 1], ['rgba(120,200,255,', 1.7, 0.7], ['rgba(190,120,255,', 3.1, 0.45]];
    bands.forEach(function (b, bi) {
      for (var x = -20; x < W + 20; x += 6) {
        var y = top + height * (0.35 + 0.18 * Math.sin(x * 0.006 + t * 0.35 + b[1]) + 0.08 * Math.sin(x * 0.019 - t * 0.6 + bi));
        var len = height * (0.45 + 0.25 * Math.sin(x * 0.011 + t * 0.5 + b[1] * 2));
        var g = ctx.createLinearGradient(0, y - len, 0, y + 6);
        g.addColorStop(0, b[0] + '0)'); g.addColorStop(0.7, b[0] + (0.10 * alpha * b[2]).toFixed(3) + ')'); g.addColorStop(1, b[0] + (0.22 * alpha * b[2]).toFixed(3) + ')');
        ctx.fillStyle = g; ctx.fillRect(x, y - len, 7, len + 6);
      }
    });
    ctx.restore();
  }
  function stars(ctx, t, list, alpha) {
    ctx.save();
    list.forEach(function (s) {
      var a = alpha * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s[3] + s[4])));
      ctx.fillStyle = 'rgba(255,250,235,' + a.toFixed(3) + ')';
      ctx.fillRect(s[0], s[1], s[2], s[2]);
    });
    ctx.restore();
  }
  function starList(n, seed, maxY) { var r = rng(seed), out = []; for (var i = 0; i < n; i++) out.push([r() * W, r() * maxY, r() < 0.12 ? 2 : 1, 0.6 + r() * 2.2, r() * 6.28]); return out; }

  // ================================================================ 썰매와 순록
  /** (x, y)에 썰매. dir 1 = 오른쪽으로, -1 = 왼쪽으로. sc 크기 */
  A.drawSleigh = function (ctx, x, y, dir, t, sc) {
    sc = sc || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * sc, sc);
    // 빛 무리
    var gl = ctx.createRadialGradient(10, 0, 4, 10, 0, 90);
    gl.addColorStop(0, 'rgba(255,230,160,.35)'); gl.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(10, 0, 90, 0, 7); ctx.fill();
    // 고삐
    ctx.strokeStyle = 'rgba(240,210,140,.9)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-2, -9); ctx.quadraticCurveTo(30, -18, 64, -6 + Math.sin(t * 9) * 1.2); ctx.stroke();
    // 순록 네 쌍 (앞에서 뒤로 그린다 — 뒤의 것이 앞을 가리게)
    for (var i = 3; i >= 0; i--) {
      for (var j = 1; j >= 0; j--) {
        var rx = 34 + i * 17 + j * 3, ry = -4 - i * 2.2 - j * 3 + Math.sin(t * 7 + i * 0.9 + j) * 1.6;
        reindeer(ctx, rx, ry, t * 9 + i * 1.3 + j * 2.1, j ? 0.85 : 1, i === 3 && j === 0);
      }
    }
    // 선물 자루
    ctx.fillStyle = '#7a5530'; ctx.beginPath(); ctx.ellipse(-20, -10, 10, 11, -0.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-27, -24, 7, 6); ctx.fillStyle = '#2e8b57'; ctx.fillRect(-19, -25, 6, 7);
    ctx.fillStyle = '#f1c40f'; ctx.fillRect(-24.5, -24, 2, 6);
    // 썰매 몸통
    ctx.fillStyle = '#b3201b';
    ctx.beginPath(); ctx.moveTo(-28, -6); ctx.quadraticCurveTo(-30, 6, -14, 8); ctx.lineTo(14, 8); ctx.quadraticCurveTo(22, 6, 22, -6); ctx.lineTo(12, -4); ctx.lineTo(-18, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f0c75e'; ctx.lineWidth = 1.4; ctx.stroke();
    // 썰매 날
    ctx.strokeStyle = '#e8c15a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-26, 13); ctx.lineTo(18, 13); ctx.quadraticCurveTo(28, 13, 27, 5); ctx.quadraticCurveTo(26, 1, 22, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(-10, 13); ctx.moveTo(8, 8); ctx.lineTo(8, 13); ctx.stroke();
    // 산타 (뒤) — 붉은 몸, 흰 수염, 모자
    ctx.fillStyle = '#c62828'; ctx.beginPath(); ctx.ellipse(-8, -12, 8, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f3d2b5'; ctx.beginPath(); ctx.arc(-6, -24, 4.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-10, -23); ctx.quadraticCurveTo(-6, -12, -1, -22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c62828'; ctx.beginPath(); ctx.moveTo(-10.5, -26); ctx.quadraticCurveTo(-6, -33, -1.5, -26); ctx.quadraticCurveTo(-9, -31 - Math.sin(t * 5), -14, -27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-10.8, -27.2, 9.6, 1.8); ctx.beginPath(); ctx.arc(-14, -27, 1.6, 0, 7); ctx.fill();
    // 선장 (앞) — 남색 외투, 삼각모
    ctx.fillStyle = '#23395b'; ctx.beginPath(); ctx.ellipse(8, -11, 6, 7.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f0cfae'; ctx.beginPath(); ctx.arc(9, -21, 3.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1a22'; ctx.beginPath(); ctx.moveTo(4, -23); ctx.lineTo(14, -23); ctx.lineTo(9, -28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e1c16e'; ctx.fillRect(4, -23.4, 10, 0.9);
    ctx.restore();
  };
  function reindeer(ctx, x, y, ph, k, lead) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.strokeStyle = '#5a3b22'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    var a = Math.sin(ph) * 0.7, b = Math.sin(ph + Math.PI) * 0.7;
    // 다리 (나는 걸음)
    [[-4, a], [-2, b], [4, b], [6, a]].forEach(function (l) { ctx.beginPath(); ctx.moveTo(l[0], 2); ctx.lineTo(l[0] + Math.sin(l[1]) * 4, 8 + Math.cos(l[1]) * 1.2); ctx.stroke(); });
    // 몸·목·머리
    ctx.fillStyle = '#8b5a33'; ctx.beginPath(); ctx.ellipse(1, 0, 7.5, 3.8, -0.08, 0, 7); ctx.fill();
    ctx.fillStyle = '#f1e3cf'; ctx.beginPath(); ctx.ellipse(-6, -1, 2, 2.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8b5a33'; ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(10, -8); ctx.lineTo(13, -7); ctx.lineTo(9, -1); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12.5, -8.5, 3.2, 2, 0.25, 0, 7); ctx.fill();
    ctx.fillStyle = lead ? '#e8463c' : '#3b2414'; ctx.beginPath(); ctx.arc(15.3, -7.8, lead ? 1.1 : 0.8, 0, 7); ctx.fill();
    // 뿔
    ctx.strokeStyle = '#d9c39b'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(11, -10); ctx.lineTo(9, -15); ctx.lineTo(7, -16); ctx.moveTo(9.6, -13.4); ctx.lineTo(11.5, -16);
    ctx.moveTo(12.5, -10.5); ctx.lineTo(12.5, -15.5); ctx.lineTo(14.5, -17); ctx.moveTo(12.5, -13.5); ctx.lineTo(10.8, -15.6); ctx.stroke();
    // 방울 띠
    ctx.fillStyle = '#c0392b'; ctx.fillRect(6.5, -4.2, 1.8, 4);
    ctx.fillStyle = '#f5d76e'; ctx.beginPath(); ctx.arc(7.4, 0.6, 0.9, 0, 7); ctx.fill();
    ctx.restore();
  }

  // ================================================================ ① 산타 마을
  A.village = function () {
    sizeFromFx();
    var cv = mk(W, H, K), ctx = cv.getContext('2d'), r = rng(1224);
    var sky = starList(120, 77, H * 0.55);
    var pines = []; for (var i = 0; i < 46; i++) pines.push([r() * W, H * (0.56 + r() * 0.06), 14 + r() * 26, r() < 0.5 ? 0 : 1]);
    pines.sort(function (a, b) { return a[1] - b[1]; });
    var flakes = []; for (i = 0; i < 160; i++) flakes.push([r() * W, r() * H, 0.6 + r() * 1.8, 8 + r() * 22, r() * 6.28]);
    var cabins = [[90, 335, 1.0], [235, 352, 1.15], [880, 347, 1.15]];
    var lights = []; for (i = 0; i < 26; i++) { var f = i / 25; lights.push([Math.sin(i * 2.4) * (6 + f * 55), 80 + f * 225, ['#ff5252', '#ffd54f', '#69f0ae', '#40c4ff'][i % 4], r() * 6.28]); }
    function draw(t) {
      ctx.setTransform(K, 0, 0, K, 0, 0);
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#050b1f'); g.addColorStop(0.45, '#0d2140'); g.addColorStop(0.62, '#1d3b5c'); g.addColorStop(0.63, '#dfe9f2'); g.addColorStop(1, '#f7fbff');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      stars(ctx, t, sky, 0.9);
      aurora(ctx, t, 10, H * 0.42, 1);
      // 달
      ctx.fillStyle = 'rgba(255,248,225,.95)'; ctx.beginPath(); ctx.arc(W * 0.87, 62, 18, 0, 7); ctx.fill();
      ctx.fillStyle = '#0b1a34'; ctx.beginPath(); ctx.arc(W * 0.87 + 7, 57, 16, 0, 7); ctx.fill();
      // 먼 언덕
      ctx.fillStyle = '#c9d8e6'; ctx.beginPath(); ctx.moveTo(0, H * 0.6);
      for (var x = 0; x <= W; x += 24) ctx.lineTo(x, H * 0.585 - 16 * Math.sin(x * 0.006) - 9 * Math.sin(x * 0.017 + 1));
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
      // 가문비나무 숲
      pines.forEach(function (p) {
        ctx.fillStyle = p[3] ? '#163223' : '#1c3d2b';
        for (var k = 0; k < 3; k++) { var w = p[2] * (0.55 - k * 0.13), y0 = p[1] - k * p[2] * 0.33; ctx.beginPath(); ctx.moveTo(p[0] - w, y0); ctx.lineTo(p[0], y0 - p[2] * 0.55); ctx.lineTo(p[0] + w, y0); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = 'rgba(240,248,255,.85)'; ctx.beginPath(); ctx.moveTo(p[0] - p[2] * 0.12, p[1] - p[2] * 1.02); ctx.lineTo(p[0], p[1] - p[2] * 1.2); ctx.lineTo(p[0] + p[2] * 0.12, p[1] - p[2] * 1.02); ctx.closePath(); ctx.fill();
      });
      // 눈밭
      ctx.fillStyle = '#eef4fa'; ctx.beginPath(); ctx.moveTo(0, H * 0.66);
      for (x = 0; x <= W; x += 30) ctx.lineTo(x, H * 0.655 + 6 * Math.sin(x * 0.01 + 2));
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
      // 북극권 선
      ctx.strokeStyle = 'rgba(70,110,160,.55)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, H * 0.86); ctx.lineTo(W, H * 0.83); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(40,70,110,.8)'; ctx.font = font(13, true); ctx.fillText(G.T('북극권 66°33′'), 18, H * 0.86 - 8);
      // 통나무집
      cabins.forEach(function (c, ci) { cabin(ctx, c[0], c[1], c[2], t, ci); });
      // 성탄 나무
      tree(ctx, W * 0.47, H * 0.86, t, lights);
      // 마구간과 썰매
      stable(ctx, W * 0.6, H * 0.8, t);
      // 눈
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      flakes.forEach(function (f) {
        var y = (f[1] + t * f[3]) % H, x = (f[0] + Math.sin(t * 0.8 + f[4]) * 10 + W) % W;
        ctx.beginPath(); ctx.arc(x, y, f[2], 0, 7); ctx.fill();
      });
    }
    var lp = loop(draw);
    return { canvas: cv, stop: lp.stop };
  };
  function cabin(ctx, x, y, s, t, i) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    // 연기
    for (var k = 0; k < 6; k++) {
      var ph = (t * 0.35 + k / 6 + i * 0.13) % 1;
      ctx.fillStyle = 'rgba(220,225,235,' + (0.35 * (1 - ph)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(26 + Math.sin(ph * 6 + i) * 6 * ph, -58 - ph * 60, 5 + ph * 9, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#5b3a22'; ctx.fillRect(22, -58, 8, 16);
    ctx.fillStyle = '#7a4b2a'; ctx.fillRect(-40, -30, 80, 34);
    ctx.strokeStyle = 'rgba(40,22,10,.55)'; ctx.lineWidth = 1;
    for (var yy = -26; yy < 4; yy += 6) { ctx.beginPath(); ctx.moveTo(-40, yy); ctx.lineTo(40, yy); ctx.stroke(); }
    ctx.fillStyle = '#f7fbff'; ctx.beginPath(); ctx.moveTo(-50, -28); ctx.lineTo(0, -60); ctx.lineTo(50, -28); ctx.lineTo(44, -24); ctx.lineTo(0, -52); ctx.lineTo(-44, -24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a2c18'; ctx.beginPath(); ctx.moveTo(-44, -24); ctx.lineTo(0, -52); ctx.lineTo(44, -24); ctx.lineTo(40, -30); ctx.lineTo(-40, -30); ctx.closePath(); ctx.fill();
    var fl = 0.85 + 0.15 * Math.sin(t * 7 + i * 2);
    var gw = ctx.createRadialGradient(-18, -14, 1, -18, -14, 26); gw.addColorStop(0, 'rgba(255,200,90,' + (0.55 * fl).toFixed(3) + ')'); gw.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = gw; ctx.fillRect(-46, -40, 56, 52);
    ctx.fillStyle = 'rgb(255,' + Math.round(196 * fl) + ',96)'; ctx.fillRect(-26, -20, 14, 12); ctx.fillRect(14, -20, 14, 12);
    ctx.fillStyle = '#3a2314'; ctx.fillRect(-19.6, -20, 1.2, 12); ctx.fillRect(20.4, -20, 1.2, 12); ctx.fillRect(-26, -14.6, 14, 1.2); ctx.fillRect(14, -14.6, 14, 1.2);
    ctx.fillStyle = '#3a2314'; ctx.fillRect(-6, -16, 12, 20);
    ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.arc(0, -10, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#c62828'; ctx.fillRect(-1, -7, 2, 2);
    ctx.fillStyle = '#f7fbff'; ctx.fillRect(-46, 2, 92, 4);
    ctx.restore();
  }
  function tree(ctx, x, y, t, lights) {
    ctx.save(); ctx.translate(x, y); ctx.scale(0.82, 0.82); ctx.translate(0, -322);
    ctx.fillStyle = '#4e342e'; ctx.fillRect(-7, 300, 14, 22);
    ctx.fillStyle = '#1b5e20';
    for (var k = 0; k < 5; k++) { var w = 22 + k * 13, y0 = 70 + k * 50; ctx.beginPath(); ctx.moveTo(-w, y0 + 40); ctx.lineTo(0, y0 - 30); ctx.lineTo(w, y0 + 40); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = 'rgba(245,250,255,.8)';
    for (k = 0; k < 5; k++) { var w2 = 22 + k * 13, y2 = 70 + k * 50; ctx.beginPath(); ctx.moveTo(-w2, y2 + 40); ctx.quadraticCurveTo(0, y2 + 30, w2, y2 + 40); ctx.lineTo(w2 - 4, y2 + 36); ctx.quadraticCurveTo(0, y2 + 27, -w2 + 4, y2 + 36); ctx.closePath(); ctx.fill(); }
    lights.forEach(function (l) {
      var on = 0.5 + 0.5 * Math.sin(t * 3 + l[3]);
      ctx.fillStyle = l[2]; ctx.globalAlpha = 0.45 + 0.55 * on; ctx.beginPath(); ctx.arc(l[0], l[1], 2.6, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // 꼭대기 별
    var sg = ctx.createRadialGradient(0, 36, 1, 0, 36, 22 + Math.sin(t * 2) * 3); sg.addColorStop(0, 'rgba(255,236,140,.9)'); sg.addColorStop(1, 'rgba(255,236,140,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 36, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe066'; ctx.beginPath();
    for (var p = 0; p < 10; p++) { var rr = p % 2 ? 4 : 10, a = -Math.PI / 2 + p * Math.PI / 5; ctx.lineTo(Math.cos(a) * rr, 36 + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
    // 선물 상자
    [[-30, 312, '#c62828', '#ffd54f'], [-8, 316, '#1565c0', '#fff'], [16, 310, '#2e7d32', '#ffd54f'], [34, 316, '#8e24aa', '#fff']].forEach(function (b) {
      ctx.fillStyle = b[2]; ctx.fillRect(b[0], b[1], 16, 12); ctx.fillStyle = b[3]; ctx.fillRect(b[0] + 7, b[1], 2, 12); ctx.fillRect(b[0], b[1] + 5, 16, 2);
    });
    ctx.restore();
  }
  function stable(ctx, x, y, t) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#6d4426'; ctx.fillRect(40, -60, 90, 60);
    ctx.fillStyle = '#f7fbff'; ctx.beginPath(); ctx.moveTo(32, -58); ctx.lineTo(85, -88); ctx.lineTo(138, -58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a170b'; ctx.fillRect(66, -40, 38, 40);
    ctx.fillStyle = 'rgba(255,210,120,.5)'; ctx.fillRect(70, -36, 30, 36);
    A.drawSleigh(ctx, -10, -8, -1, t * 0.15, 1.1);
    ctx.restore();
  }

  // ================================================================ ② 썰매 길 (밤의 세계 해도)
  var SPAN = 240, LAT_C = 26;
  /** stops: [[이름, 경도, 위도], …] 차례로 — 경도를 이어 붙여(서쪽 −, 동쪽 +) 한 바퀴 길을 만든다 */
  A.tour = function (stops) {
    sizeFromFx();
    var latSpan = SPAN * H / W, lat1 = LAT_C + latSpan / 2, lat0 = LAT_C - latSpan / 2, ppd = W / SPAN;
    var cv = mk(W, H, K), ctx = cv.getContext('2d');
    var path = [], acc = stops[0][1];
    stops.forEach(function (s, i) {
      if (i) { var d = s[1] - stops[i - 1][1]; while (d > 180) d -= 360; while (d <= -180) d += 360; acc += d; }
      path.push({ name: G.N(s[0]), lonU: acc, lat: s[2], mark: null });
    });
    var world = nightWorld(lat0, lat1), WT = world ? world.width : W * 360 / SPAN;
    var sky = starList(140, 4242, H);
    var cur = { lonU: path[0].lonU, lat: path[0].lat }, cam = cur.lonU, from = null, to = null, t0 = 0, dur = 1, trail = [[cur.lonU, cur.lat]];
    var label = path[0].name, counts = { gift: 0, tear: 0 }, dir = -1, idx = 0;
    function sx(lonU) { return (lonU - cam) * ppd + W / 2; }
    function sy(lat) { return (lat1 - lat) * ppd; }
    function draw(t) {
      ctx.setTransform(K, 0, 0, K, 0, 0);
      // 날기
      if (to) {
        var k = clamp((t - t0) / dur, 0, 1), e = ease(k);
        cur.lonU = from.lonU + (to.lonU - from.lonU) * e;
        cur.lat = Math.min(lat1 - 7, from.lat + (to.lat - from.lat) * e + Math.sin(k * Math.PI) * Math.min(14, Math.abs(to.lonU - from.lonU) * 0.12));
        var last = trail[trail.length - 1];
        if (Math.abs(last[0] - cur.lonU) + Math.abs(last[1] - cur.lat) > 0.6) trail.push([cur.lonU, cur.lat]);
        if (k >= 1) { from = null; to = null; }
      }
      cam += (cur.lonU - cam) * 0.08;
      if (Math.abs(cur.lonU - cam) > 100) cam = cur.lonU - Math.sign(cur.lonU - cam) * 100;
      // 바탕: 밤의 해도 — 옆으로 이어 붙인다
      ctx.fillStyle = '#061226'; ctx.fillRect(0, 0, W, H);
      if (world) {
        var left = cam - SPAN / 2, ox = -((((left + 180) % 360) + 360) % 360) / 360 * WT;
        for (var o = ox; o < W; o += WT) ctx.drawImage(world, o, 0, WT, H);
      }
      stars(ctx, t, sky, 0.35);
      aurora(ctx, t, -10, H * 0.38, clamp((cur.lat - 48) / 16, 0, 1) * 0.9);
      // 달
      ctx.fillStyle = 'rgba(255,248,225,.92)'; ctx.beginPath(); ctx.arc(W - 46, 40, 15, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(6,18,38,.96)'; ctx.beginPath(); ctx.arc(W - 40, 36, 13.5, 0, 7); ctx.fill();
      // 지나온 금빛 길 (−360·0·+360으로 이어 그린다)
      [-360, 0, 360].forEach(function (off) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,214,120,.22)'; ctx.lineWidth = 7; line(off); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,232,170,.85)'; ctx.lineWidth = 1.6; line(off); ctx.stroke();
        ctx.restore();
        // 들른 곳 표시
        path.forEach(function (p) {
          if (!p.mark) return;
          var x = sx(p.lonU + off), y = sy(p.lat);
          if (x < -20 || x > W + 20) return;
          if (p.mark === 'gift') giftIcon(ctx, x, y, t); else if (p.mark === 'tear') tearIcon(ctx, x, y); else dot(ctx, x, y);
        });
      });
      // 반짝이 가루
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 14; i++) {
        var ph = (t * 1.6 + i / 14) % 1, bx = sx(cur.lonU) - dir * ph * 60, by = sy(cur.lat) + 6 + ph * 22 + Math.sin(i * 3 + t * 4) * 4;
        ctx.fillStyle = 'rgba(255,240,180,' + (0.8 * (1 - ph)).toFixed(3) + ')'; ctx.fillRect(bx + Math.sin(i * 7) * 8, by, 2, 2);
      }
      ctx.restore();
      // 썰매
      A.drawSleigh(ctx, sx(cur.lonU), sy(cur.lat), dir, t, 1.05);
      // 이름표와 셈
      plate(ctx, 14, 14, '⟡ ' + label, true);
      plate(ctx, 14, 48, G.T('선물 {gift} · 울보 명단 {tear}', counts), false);
    }
    function line(off) {
      ctx.beginPath();
      trail.concat(to ? [[cur.lonU, cur.lat]] : []).forEach(function (p, i) { var x = sx(p[0] + off), y = sy(p[1]); if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    }
    var lp = loop(draw);
    var api = {
      canvas: cv,
      /** i번째 들르는 곳까지 날아간다 (ms 동안) */
      fly: function (i, ms) {
        i = clamp(i | 0, 0, path.length - 1);
        var tgt = path[i]; ms = ms || 1500;
        from = { lonU: cur.lonU, lat: cur.lat }; to = { lonU: tgt.lonU, lat: tgt.lat }; t0 = now(); dur = ms / 1000;
        dir = tgt.lonU < cur.lonU ? -1 : 1; idx = i; label = tgt.name;
        if (G.Audio && G.Audio.sfx) { try { G.Audio.sfx('bell'); } catch (e) { /* 소리 없이 */ } }
        return new Promise(function (res) {
          setTimeout(function () {
            cur.lonU = tgt.lonU; cur.lat = tgt.lat; from = null; to = null; trail.push([cur.lonU, cur.lat]);
            res();
          }, ms + 40);
        });
      },
      mark: function (i, kind) { var p = path[i]; if (!p || p.mark === kind) return; if (p.mark && counts[p.mark] != null) counts[p.mark]--; p.mark = kind; if (counts[kind] != null) counts[kind]++; },
      label: function (txt) { label = G.N(txt); },
      count: function () { return { gift: counts.gift, tear: counts.tear }; },
      /** 시험용: 이어 붙인 경도의 합 (한 바퀴면 −360) */
      lonSpan: function () { return path[path.length - 1].lonU - path[0].lonU; },
      at: function () { return idx; },
      stop: lp.stop
    };
    return api;
  };
  function nightWorld(lat0, lat1) {
    var WT = Math.round(W * 360 / SPAN), Ht = H;
    var c = mk(WT, Ht, 1), x = c.getContext('2d');
    // 바다와 뭍: G.Geo 땅 모양(sdf)을 반 도 간격으로 떠서 밤빛으로 칠하고 부드럽게 늘린다
    var step = 0.5, gw = Math.round(360 / step), gh = Math.max(2, Math.round((lat1 - lat0) / step));
    var m = mk(gw, gh, 1), mx = m.getContext('2d'), img = mx.createImageData(gw, gh), px = img.data;
    var sdf = G.Geo && (G.Geo.landmassSdf || G.Geo.sdf);
    for (var yy = 0; yy < gh; yy++) {
      var lat = lat1 - (yy + 0.5) * step, snow = clamp((Math.abs(lat) - 52) / 14, 0, 1);
      for (var xx = 0; xx < gw; xx++) {
        var lon = -180 + (xx + 0.5) * step, v = -2;
        if (sdf) { try { v = sdf(lon, lat); } catch (e) { v = -2; } }
        var o = (yy * gw + xx) * 4, r, g, b;
        if (v > 0) {   // 뭍 — 달빛 받은 잿빛 푸른 땅, 높은 위도는 눈빛
          var inland = clamp(v / 3, 0, 1);
          r = 46 + 60 * snow - 10 * inland; g = 62 + 66 * snow - 8 * inland; b = 92 + 70 * snow - 6 * inland;
        } else {       // 바다 — 물가에 가까울수록 조금 밝게
          var shore = clamp(1 + v / 1.6, 0, 1);
          r = 8 + 14 * shore; g = 18 + 22 * shore; b = 42 + 30 * shore;
        }
        px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255;
      }
    }
    mx.putImageData(img, 0, 0);
    x.imageSmoothingEnabled = true; x.drawImage(m, 0, 0, WT, Ht);
    // 도시마다 등불
    x.globalCompositeOperation = 'lighter';
    (G.CITY_DATA || []).forEach(function (cd) {
      if (!cd || cd.lat == null) return;
      try { if (G.R && G.R.cityExists && G.Game && G.Game.state && !G.R.cityExists(cd)) return; } catch (e) { /* 상태가 없으면 모든 도시 */ }
      var px = (cd.lon + 180) / 360 * WT, py = (lat1 - cd.lat) / (lat1 - lat0) * Ht;
      if (py < 0 || py > Ht) return;
      var rr = 1.3 + (cd.size || 1) * 0.8, g = x.createRadialGradient(px, py, 0, px, py, rr * 2.4);
      g.addColorStop(0, 'rgba(255,214,140,.75)'); g.addColorStop(1, 'rgba(255,170,80,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, rr * 2.4, 0, 7); x.fill();
    });
    x.globalCompositeOperation = 'source-over';
    // 경위선
    x.strokeStyle = 'rgba(150,180,230,.08)'; x.lineWidth = 1;
    for (var lo = -180; lo <= 180; lo += 30) { var gx = (lo + 180) / 360 * WT; x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, Ht); x.stroke(); }
    for (var la = -30; la <= 90; la += 30) { var gy = (lat1 - la) / (lat1 - lat0) * Ht; x.beginPath(); x.moveTo(0, gy); x.lineTo(WT, gy); x.stroke(); }
    // 북극권 선
    var ay = (lat1 - 66.56) / (lat1 - lat0) * Ht; x.setLineDash([6, 6]); x.strokeStyle = 'rgba(150,220,255,.25)'; x.beginPath(); x.moveTo(0, ay); x.lineTo(WT, ay); x.stroke(); x.setLineDash([]);
    return c;
  }
  function giftIcon(ctx, x, y, t) {
    var b = Math.sin(t * 3 + x) * 0.8;
    ctx.save(); ctx.translate(x, y - 8 + b);
    var g = ctx.createRadialGradient(0, 4, 1, 0, 4, 16); g.addColorStop(0, 'rgba(255,220,120,.45)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 4, 16, 0, 7); ctx.fill();
    ctx.fillStyle = '#d32f2f'; ctx.fillRect(-6, 0, 12, 9); ctx.fillStyle = '#ffd54f'; ctx.fillRect(-1, 0, 2, 9); ctx.fillRect(-6, 3.5, 12, 2);
    ctx.beginPath(); ctx.ellipse(-2.5, -1, 2.5, 1.6, -0.5, 0, 7); ctx.ellipse(2.5, -1, 2.5, 1.6, 0.5, 0, 7); ctx.fill();
    ctx.restore();
  }
  function tearIcon(ctx, x, y) {
    ctx.save(); ctx.translate(x, y - 8);
    ctx.fillStyle = 'rgba(120,190,255,.9)'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(6, 2, 0, 6); ctx.quadraticCurveTo(-6, 2, 0, -6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(-1.4, 1.5, 1.2, 0, 7); ctx.fill();
    ctx.restore();
  }
  function dot(ctx, x, y) { ctx.fillStyle = 'rgba(255,236,180,.8)'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fill(); }
  function plate(ctx, x, y, text, big) {
    ctx.save(); ctx.font = font(big ? 17 : 13, big);
    var w = ctx.measureText(text).width + 22, h = big ? 28 : 22;
    ctx.fillStyle = 'rgba(8,16,36,.72)'; ctx.strokeStyle = 'rgba(232,193,90,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, 6); else ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = big ? '#ffe7a3' : '#dfe8ff'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + 11, y + h / 2 + 1);
    ctx.restore();
  }
})(window.G = window.G || {});
