/* 8방향 선박 스프라이트: 정박·표류·질주 동작 프레임을 그린다.
   그림을 아직 못 읽었거나 빠졌으면 기존 A.shipTop(코드 그림)으로 자동 복귀한다.

   늦게 나오거나 끊기지 않게 하는 장치
   - 큰 배는 ImageBitmap으로 준비한다. 작은 배는 이미 읽은 그림을 축소 캔버스로 보관해 다시 해독하지 않는다.
     <img>를 그대로 그리면 처음 그릴 때 그 자리에서 1792×3584를 풀어 한 장면이 멈칫하고,
     브라우저가 메모리를 아끼려고 풀어 둔 것을 버리면 다시 멈칫한다.
   - 작게 그릴 때(다른 배·먼 배)는 반으로 줄인 사본을 쓴다 — 계단 현상이 줄고 GPU가 읽는 양도 준다.
   - 항해를 나서기 전(도시)·바다에 들어설 때·배가 화면 밖에서 나타날 때 미리 읽는다(S.want).
   - 받는 동안에는 각진 코드 그림을 내보이지 않고 그림자만 둔다(I.pending). 끝내 못 받았을 때에만 코드 그림.
   - 풀어 둔 시트가 많아지면 오래 안 쓴 것부터 놓아 준다(trim) — 그림 장치 메모리가 바닥나지 않게.
   - 방위 칸이 바뀌는 경계에서 뱃머리가 조금씩 흔들려도 두 그림 사이를 오가며 깜박이지 않게,
     배마다(spec.sid) 먼저 쓰던 칸을 조금 더 붙잡는다(히스테리시스). 칸 사이의 나머지 각도는 그림을 돌려 메운다. */
(function (G) {
  'use strict';
  var A = G.Art, I = G.Img, TAU = Math.PI * 2;
  var oldTop = A.shipTop;
  var S = {};
  G.ShipSprite = S;

  function CF() { return (G.FX && G.FX.sprite) || {}; }
  function wrap(a) { a %= TAU; return a < 0 ? a + TAU : a; }
  function angd(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }

  /* ── 시트 준비: 키 → {st:'loading'|'ok'|'fail', full, half, img} ── */
  var sheets = {}, trimTimer = null;
  var canBitmap = typeof window.createImageBitmap === 'function';
  function bitmap(img, w, h) {
    if (!canBitmap) return Promise.resolve(null);
    try {
      var p = w ? createImageBitmap(img, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high', premultiplyAlpha: 'premultiply' })
        : createImageBitmap(img, { premultiplyAlpha: 'premultiply' });
      return p.catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function fullSize(sh) {
    if (sh.full || sh.img || sh.fullPending) return sh.fullPending;
    // 먼 배의 원본은 공용 그림 보관함에서만 관리한다. 확대할 때만 다시 가져온다.
    sh.fullPending = I.load(sh.key).then(function (img) {
      if (!img || sheets[sh.key] !== sh) return;
      return bitmap(img).then(function (full) {
        if (sheets[sh.key] !== sh) { if (full && full.close) full.close(); return; }
        if (full) sh.full = full;
        else sh.img = img;   // 비트맵을 만들 수 없는 환경에서도 원래 크기로 그린다
      });
    }).then(function () {
      sh.fullPending = null;
    });
    return sh.fullPending;
  }
  function smallCanvas(img, w, h) {
    // 이미 decode가 끝난 그림을 GPU에서 축소해 보관한다. 대형 시트를
    // createImageBitmap의 고품질 리사이저로 다시 풀며 주 스레드를 막지 않는다.
    var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w / 2)); cv.height = Math.max(1, Math.round(h / 2));
    var ctx = cv.getContext('2d'); if (!ctx) return img; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, cv.width, cv.height); return cv;
  }
  function prepare(key, small) {
    var sh = sheets[key];
    if (sh) {
      sh.used = nowS();
      if (small || sh.full) return sh.p;
      // 작은 배를 준비하는 도중에 출항하면 큰 그림까지 기다린다.
      return sh.p.then(function () {
        if (sheets[key] === sh && sh.st === 'ok') return fullSize(sh);
      }).then(function () { return sh; });
    }
    sh = sheets[key] = { key: key, st: 'loading', used: nowS() };
    sh.p = I.load(key).then(function (img) {
      if (sheets[key] !== sh) return sh;
      if (!img) { delete sheets[key]; return sh; }
      sh.img = img;
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      sh.w = w; sh.h = h;
      var halfOnly = small && CF().halfBelow > 0;
      // 작은 배는 기존 축소본만 준비한다. 큰 화면에서 필요해질 때 원본을 푼다.
      return (halfOnly ? Promise.resolve(smallCanvas(img, w, h)) : bitmap(img)).then(function (image) {
        if (sheets[key] !== sh) { if (image && image.close) image.close(); return sh; }
        if (halfOnly) sh.half = image;
        else sh.full = image;
        // 그릴 사본이 완성되면 보관함에서 내보낸 원본(한 장 24.5MiB)을 붙잡지 않는다.
        if (image && image !== img) sh.img = null;
        sh.st = 'ok';
        var hk = CF().halfBelow == null ? 0.55 : CF().halfBelow;
        if (!halfOnly && hk > 0) bitmap(img, Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2))).then(function (half) {
          if (sheets[key] !== sh) { if (half && half.close) half.close(); return; }
          sh.half = half;
        });
        trim(); return sh;
      });
    });
    return sh.p;
  }
  /* 풀어 둔 시트는 한 장에 약 25MB(반 크기 사본까지 31MB)다. 36종을 다 풀어 두면 1GB를 넘겨 그림 장치 메모리가 바닥나고
     (바다가 검게 나오거나 다른 그림이 안 나오는 원인), 그래서 가장 오래 안 쓴 것부터 놓아 준다.
     keep: 풀어 둘 시트 수 · keepSec: 이 시간 안에 쓴 시트는 수가 넘어도 놓지 않는다 */
  function trim() {
    var keep = CF().keep == null ? 12 : CF().keep, hold = CF().keepSec == null ? 20 : CF().keepSec, t = nowS();
    var ks = Object.keys(sheets).filter(function (k) { return sheets[k].st === 'ok'; });
    if (ks.length <= keep) return;
    ks.sort(function (a, b) { return sheets[a].used - sheets[b].used; });
    for (var i = 0; i < ks.length - keep; i++) {
      var sh = sheets[ks[i]];
      if (t - sh.used < hold) {
        // 여러 장이 함께 도착한 뒤 새로 읽는 그림이 없어도 보존 시간이 지나면 다시 살핀다.
        if (!trimTimer) trimTimer = setTimeout(function () {
          trimTimer = null; trim();
        }, Math.ceil((hold - (t - sh.used)) * 1000));
        break;
      }
      if (sh.full && sh.full.close) sh.full.close();
      if (sh.half && sh.half.close) sh.half.close();
      else if (sh.half && sh.half !== sh.img) sh.half.width = 0;
      delete sheets[ks[i]];
    }
  }
  S.loaded = function () { return Object.keys(sheets).filter(function (k) { return sheets[k].st === 'ok'; }).length; };
  /** 그릴 수 있는 시트. 아직 받는 중이면 WAIT(코드 그림을 내보이지 않고 기다림), 그림이 없거나 못 받았으면 null */
  var WAIT = {};
  function ready(meta, small) {
    if (!meta || !I || !I.has(meta.key)) return null;
    var sh = sheets[meta.key];
    if (!sh) { prepare(meta.key, small); sh = sheets[meta.key]; }
    if (!sh) return null;
    sh.used = nowS();
    if (sh.st === 'ok') return sh;
    return I.pending && I.pending(meta.key) ? WAIT : (sh.img ? WAIT : null);
  }
  S.status = function (type) {
    var meta = G.SHIP_ART && G.SHIP_ART[type];
    if (!meta || !I || !I.has(meta.key)) return 'none';
    var sh = sheets[meta.key]; return sh ? sh.st : 'idle';
  };

  /** 미리 읽기: 배 종류 목록(중복·없는 것은 건너뜀). 다 준비되면(또는 ms가 지나면) 풀린다 */
  function uses3D(id, prefer3d) { return prefer3d && G.Ship3D && G.Ship3D.canRender && G.Ship3D.canRender(id); }
  S.preload = function (ids, ms, prefer3d) {
    var seen = {}, ps = [];
    (ids || []).forEach(function (id) {
      var meta = G.SHIP_ART && G.SHIP_ART[id];
      if (!id || seen[id] || !meta || !I || !I.has(meta.key) || uses3D(id, prefer3d)) return;
      seen[id] = true; ps.push(prepare(meta.key));
    });
    if (!ps.length) return Promise.resolve();
    var all = Promise.all(ps), timer;
    if (!ms) return all;
    var ready = Promise.race([all, new Promise(function (r) { timer = setTimeout(r, ms); })]);
    function finish() { clearTimeout(timer); }
    ready.then(finish, finish);
    return ready;
  };
  /** 곧 그릴 배(화면 밖에서 다가오는 배 등): 기다리지 않고 읽기만 시작한다. 매 장면 불러도 가볍다 */
  S.want = function (ids, prefer3d, small) {
    if (!ids) return;
    for (var i = 0; i < ids.length; i++) {
      var meta = G.SHIP_ART && G.SHIP_ART[ids[i]];
      if (uses3D(ids[i], prefer3d)) { if (G.Ship3D.warm) G.Ship3D.warm([ids[i]]); continue; }   // 3D 모형은 쉬는 틈에 미리 짓는다 (js/art/ship3d.js P.warm)
      if (!meta || !I) continue;
      var sh = sheets[meta.key];
      if (sh) sh.used = nowS(); else if (I.has(meta.key)) prepare(meta.key, small);
    }
  };
  /** 제독 함대의 배 종류 */
  S.fleetTypes = function () {
    var s = G.Game && G.Game.state; if (!s || !s.fleet || !s.fleet.ships) return [];
    return s.fleet.ships.map(function (sh) { return sh.type; });
  };

  /* ── 방위 칸 고르기 (배마다 히스테리시스) ── */
  //   칸이 바뀌면 앞 칸 위에 새 칸을 잠깐(FX.sprite.fade초) 겹쳐 올려 그림이 툭 바뀌지 않게 한다
  var held = {}, heldN = 0;
  function nowS() { return (window.performance ? performance.now() : Date.now()) / 1000; }
  function pickDir(meta, a, sid) {
    var step = TAU / meta.dirs, raw = a / step, dir = Math.round(raw) % meta.dirs;
    if (sid == null) return { dir: dir, from: dir, k: 1 };
    var key = meta.key + '|' + sid, h = held[key];
    if (h && h.dir !== dir) {
      var hy = CF().hold == null ? 0.12 : CF().hold;          // 칸 폭의 몇 배만큼 더 붙잡나
      if (Math.abs(angd(a - h.dir * step)) < step * (0.5 + hy)) dir = h.dir;
    }
    if (!h) { if (++heldN > 400) { held = {}; heldN = 0; } h = held[key] = { dir: dir, from: dir, t0: -9 }; }   // 오래된 배는 가끔 비운다
    else if (h.dir !== dir) { h.from = h.dir; h.dir = dir; h.t0 = nowS(); }
    var fd = CF().fade == null ? 0.14 : CF().fade, k = fd > 0 ? Math.min(1, (nowS() - h.t0) / fd) : 1;
    return { dir: dir, from: h.from, k: k };
  }

  function sourceFor(sh, meta, drawScale) {
    // 화면(장치 픽셀) 기준 배율이 halfBelow보다 작으면 반 크기 사본
    var hk = CF().halfBelow == null ? 0.55 : CF().halfBelow;
    if (sh.half && drawScale < hk) return { src: sh.half, k: sh.half.width / (meta.cols * meta.cell) };
    if (!sh.full && !sh.img) {
      fullSize(sh);
      return { src: sh.half, k: sh.half.width / (meta.cols * meta.cell) };
    }
    var src = sh.full || sh.img;
    return { src: src, k: (sh.w || src.width) / (meta.cols * meta.cell) };
  }
  function frame(ctx, so, meta, dir, action, index, scale, residual, alpha, wobble) {
    if (alpha <= 0.001) return;
    var c = meta.cell, k = so.k, row = action.row + dir;
    var sx = ((action.col || 0) + index) * c * k, sy = row * c * k, sc = c * k;
    var ax = meta.anchor[0], ay = meta.anchor[1];
    ctx.save();
    if (alpha < 1) ctx.globalAlpha *= alpha;
    ctx.rotate(-residual + (wobble || 0));
    ctx.drawImage(so.src, sx, sy, sc, sc, -ax * scale, -ay * scale, c * scale, c * scale);
    ctx.restore();
  }
  function motion(meta, spec) {
    var actions = meta.actions || {}, cf = CF(), name;
    if ((spec.furl || 0) >= 0.55) name = 'idle';
    else if (spec.motion && actions[spec.motion]) name = spec.motion;
    else name = (spec.motionSpeed || 0) >= (cf.dashAt == null ? 0.72 : cf.dashAt) ? 'dash' : 'drift';
    return { name: name, data: actions[name] || actions.drift || actions.idle };
  }
  function drawDirection(ctx, so, meta, dir, ang, scale, spec, t, alpha) {
    var step = TAU / meta.dirs, residual = angd(ang - dir * step);
    var rig = spec.rig || {}, luff = Math.max(0, Math.min(1, rig.luff || 0));
    var wobble = Math.sin(t * 18 + dir * 0.7) * 0.018 * luff;
    var mv = motion(meta, spec), act = mv.data; if (!act) return;
    var fps = CF().fps && CF().fps[mv.name] || act.fps || 4;
    var rate = spec.motionRate == null ? 1 : Math.max(0.25, Math.min(2, spec.motionRate));
    var index = Math.floor(Math.max(0, t || 0) * fps * rate) % act.frames;
    frame(ctx, so, meta, dir, act, index, scale, residual, alpha, wobble);
  }
  /* 그림자·물살 자국: 뱃머리 쪽으로 돌린다. 내려다보는 각도(약 55°)만큼 남북 방향은 짧아 보인다 */
  var FORE = 0.82;
  function shadow(ctx, len, ang, spec) {
    if (ctx.globalCompositeOperation === 'lighter') return;     // 맞은 배를 밝게 겹칠 때는 그림자를 다시 그리지 않는다
    var ps = spec.pose || {}, W = len * 0.34;
    var ca = Math.cos(ang), sa = Math.sin(ang) * FORE, sa2 = Math.atan2(sa, ca), fl = Math.sqrt(ca * ca + sa * sa);
    ctx.save(); ctx.rotate(-sa2);
    if (!spec.noWake) {
      ctx.fillStyle = 'rgba(255,255,255,0.11)'; ctx.beginPath();
      ctx.moveTo(-len * 0.5 * fl, 0); ctx.lineTo(-len * 1.05 * fl, -W * 0.9); ctx.lineTo(-len * 1.05 * fl, W * 0.9); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (spec.voyageLight) { A.shipWaterShadow(ctx, 0, 0, ang, len, W, spec.voyageLight, false); return; }
    // 그림자는 물 위(화면 아래쪽)로 조금 비껴 떨어진다 — 비낌은 화면 기준, 모양은 뱃머리 쪽으로
    ctx.save(); ctx.translate(0, W * (0.34 - (ps.roll || 0) * 0.55)); ctx.rotate(-sa2);
    ctx.fillStyle = 'rgba(0,12,28,0.28)'; ctx.beginPath();
    ctx.ellipse(len * 0.03 * fl, 0, Math.max(W * 0.62, len * 0.52 * fl), W * 0.58, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function flags(ctx, x, y, ang, len, spec, t) {
    if (!spec.flag || !A.streamer) return;
    var rig = spec.rig || {}, wa = -ang + (rig.wind || 0), aws = rig.aws == null ? 0.6 : rig.aws;
    A.streamer(ctx, x, y - len * 0.59, wa, len * 0.22, Math.max(1.5, len * 0.024), t, spec.pennant || '#c8312a', aws);
    var bx = x - Math.cos(ang) * len * 0.45, by = y + Math.sin(ang) * len * 0.45 * FORE - len * 0.11;
    A.streamer(ctx, bx, by, wa, len * 0.13, Math.max(1.2, len * 0.02), t + 1.3, spec.flag, aws);
  }

  /** 같은 인수의 A.shipTop 대체 그림. 그렸으면 true (spec.sid = 배마다 다른 이름이면 방위 칸이 덜 깜박인다) */
  S.draw = function (ctx, x, y, ang, len, spec, t) {
    spec = spec || {};
    // 촬영된 시트에는 원래 돛 색이 박혀 있다. 해적 도색은 같은 돛 색의 코드 그림으로 복귀한다.
    if (spec.pirateLivery || spec.sailColor || spec.sailDesign || (G.SailDesign && G.SailDesign.rigKey(spec.type,spec))) return false;
    var meta = G.SHIP_ART && G.SHIP_ART[spec.type];
    var transform = ctx.getTransform ? ctx.getTransform() : null, device = transform ? Math.hypot(transform.a, transform.b) : 1;
    var sh = ready(meta, !!meta && len / meta.baseLen * device < CF().halfBelow);
    if (meta && meta.layout !== 'motion-v2') return false;
    if (!sh) return false;
    if (sh === WAIT) {       // 시트를 받는 중: 각진 코드 그림 대신 물 위 그림자만 두고 기다린다
      ctx.save(); ctx.translate(x, y); shadow(ctx, len, wrap(ang), spec); ctx.restore();
      return true;
    }
    var a = wrap(ang), step = TAU / meta.dirs;
    // 옆모습(spec.face: 1 오른쪽 · -1 왼쪽): 동·서 칸을 쓰고 나머지 각도(기울기)만 돌린다
    var pk = spec.face ? { dir: spec.face > 0 ? 0 : meta.dirs / 2, from: 0, k: 1 } : pickDir(meta, a, spec.sid), dir = pk.dir;
    var ps = spec.pose || {}, hv = 1 + (ps.heave || 0), scale = len / meta.baseLen;
    var m = ctx.getTransform ? ctx.getTransform() : null, dev = m ? Math.sqrt(m.a * m.a + m.b * m.b) : 1;
    var so = sourceFor(sh, meta, scale * dev);
    // 경계 바로 앞 아주 좁은 폭만 두 칸을 겹쳐 튀지 않게 한다 (붙잡은 칸이면 겹치지 않는다)
    var residual = angd(a - dir * step), blend = 0, other = dir;
    var edge = CF().blend == null ? 0.02 : CF().blend;
    if (spec.sid == null && edge > 0) {
      var e0 = step * (0.5 - edge), ar = Math.abs(residual);
      if (ar > e0) { blend = Math.min(0.5, (ar - e0) / (step * edge) * 0.5); other = (dir + (residual >= 0 ? 1 : -1) + meta.dirs) % meta.dirs; }
    }
    ctx.save(); ctx.translate(x, y);
    if (spec.squash != null && spec.squash < 0.999) ctx.scale(spec.squash, 1);     // 좌우로 돌아서는 중
    shadow(ctx, len, a, spec);
    ctx.scale(hv, hv * (1 - Math.abs(ps.roll || 0) * 0.32));
    ctx.translate(-(ps.pitch || 0) * len * 0.10, -(ps.roll || 0) * len * 0.24);
    ctx.imageSmoothingEnabled = true;
    if (spec.voyageLight) ctx.filter = A.shipVoyageFilter(spec.voyageLight);
    if (pk.k < 1 && pk.from !== dir) { drawDirection(ctx, so, meta, pk.from, a, scale, spec, t || 0, 1); drawDirection(ctx, so, meta, dir, a, scale, spec, t || 0, pk.k * pk.k * (3 - 2 * pk.k)); }   // 앞 칸 위에 새 칸을 서서히
    else drawDirection(ctx, so, meta, dir, a, scale, spec, t || 0, 1 - blend);
    if (blend > 0.001) drawDirection(ctx, so, meta, other, a, scale, spec, t || 0, blend);
    ctx.restore();
    flags(ctx, x, y, ang, len, spec, t || 0);
    return true;
  };

  // 3D 첫 그림을 기다리는 짧은 동안에는 큰 방향별 시트를 새로 풀지 않는다.
  S.drawPreview = oldTop;
  A.shipTop = function (ctx, x, y, ang, len, spec, t) {
    if (!S.draw(ctx, x, y, ang, len, spec, t)) oldTop(ctx, x, y, ang, len, spec, t);
  };
})(window.G = window.G || {});
