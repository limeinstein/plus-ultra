/* 선실에서 돌려 보는 배. 항해 모형과 돛 꾸밈을 쓰되 항해 중인 배의 자세와 그림은 건드리지 않는다. */
(function (G) {
  'use strict';
  var A = G.Art, U = G.U;

  // 시점에 따라 수평선을 옮길 수 있도록 위아래에 한 화면씩 그려 둔다.
  function coast(w, h) {
    var cv = A.canvas(w, h * 2), g = cv.getContext('2d'), rng = U.makeRng(1718);
    var sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#203956'); sky.addColorStop(.54, '#7b9eb1');
    sky.addColorStop(.86, '#ebc8a8'); sky.addColorStop(1, '#ffd99b');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    A.clouds(g, w, h, h * .25, h * .93, 24, rng, '#fff5df', .19);
    A.sun(g, w * .17, h * .86, h * .027, '#ffbb67');
    A.birds(g, w * .72, h * .56, w * .18, h * .1, 6, rng, 'rgba(57,54,57,.7)');
    // 햇빛이 드는 왼쪽은 탁 트인 바다, 양쪽 끝에는 옅은 안개에 잠긴 해안선.
    ['#a69797', '#757e89', '#425c69'].forEach(function (color, i) {
      var mist = g.createLinearGradient(0, h - 58, 0, h);
      mist.addColorStop(0, color); mist.addColorStop(1, A.rgba(A.mix(color, '#efcdaf', .46 - .15 * i)));
      g.fillStyle = mist; g.beginPath(); g.moveTo(0, h);
      for (var x = 0; x <= w; x++) {
        var d = Math.abs(x / w - .32), a = x * .018 + i * 7;
        var ridge = Math.cos(a) * 15 + Math.sin(a * 2.6) * 6 + Math.cos(a * 6) * 2 + rng() * 2;
        g.lineTo(x, h - Math.max(0, d * (120 - i * 15) - i * 12 - 13 + ridge));
      }
      g.lineTo(w, h); g.fill();
    });
    A.glow(g, w * .17, h * .87, w * .33, '#ffbc6b', .28);
    A.water(g, w, h, h * 2, '#548494', '#103047', rng, .08);
    for (var j = 0; j < w * 6; j++) {
      var depth = Math.pow(rng(), 2);
      g.fillStyle = A.rgba(j % 2 ? '#0a3246' : '#b5dddb', rng() * .32);
      g.fillRect(rng() * w, h * (1 + depth), (3 + depth * 34) * rng(), .5 + 2 * depth);
    }
    // 잔물결 위 햇빛이 수평선 가까이에서 가늘어지게 한다.
    for (var i = 0; i < w * 2; i++) {
      var t = Math.pow(rng(), 1.7), u = rng() + rng() - 1;
      g.fillStyle = A.rgba('#ffdf9c', (1 - Math.abs(u)) * (1 - t) * rng() * .72);
      g.fillRect(w * (.16 + u * (.09 + t * .3)), h * (1 + t), 2 + rng() * (9 + 26 * t), .7 + t * 2);
    }
    A.applyGrain(g, w, h * 2, .35);
    return cv;
  }

  // 돛과 선체를 따로 재야 사선에서 빈 모서리 때문에 배가 작아지지 않는다.
  // 노와 밧줄은 같은 모양을 여러 자리에 놓은 것이므로 각 변환까지 포함한다.
  function bounds(T, root) {
    var boxes = [], local = new T.Matrix4(), world = new T.Matrix4();
    root.updateMatrixWorld(true);
    root.traverse(function (o) {
      if (!o.isMesh) return;
      var geo = o.geometry;
      geo.computeBoundingBox();
      if (geo.boundingBox.isEmpty()) return;
      var box = new T.Box3();
      if (o.isInstancedMesh) {
        for (var i = 0; i < o.count; i++) {
          o.getMatrixAt(i, local);
          box.union(geo.boundingBox.clone().applyMatrix4(world.multiplyMatrices(o.matrixWorld, local)));
        }
      } else box.copy(geo.boundingBox).applyMatrix4(o.matrixWorld);
      if (!box.isEmpty()) boxes.push(box);
    });
    return boxes;
  }

  function bowPoint(T, model) {
    var h = model.ship.h, y = h.sheer(1), x = h.X(1, y);
    if (model.ship.q.bow === 'beak') { y *= .72; x = h.X(.985, y) + h.L * .066; }
    if (model.ship.s.id === 'geobukseon') y *= .64; // 용머리 아래
    return new T.Vector3(x, y, 0);
  }

  // 파일판에서도 원본 투명 그림을 그대로 쓴다. 고물에서 보면 선체가 조각을 가린다.
  function figure(g, image, x, y, size, mirror) {
    if (!image) return;
    g.save(); g.translate(x, y); if (mirror) g.scale(-1, 1);
    g.shadowColor = 'rgba(25,13,6,.8)'; g.shadowBlur = 3; g.shadowOffsetY = 2;
    g.drawImage(image, -size / 2, -size / 2, size, size); g.restore();
  }

  A.shipExterior = function (cv, onMode) {
    var c = G.FX.shipExterior, w = c.width, h = c.height, T = G.Three;
    var g = cv.getContext('2d'), backdrop = coast(w, h), renderer, scene, camera, sun, rim;
    var model, spec, wind, carving, bow, boxes, angle, tilt, zoom, view, lost = false, disposed = false;
    cv.width = w * c.density; cv.height = h * c.density;
    g.scale(c.density, c.density); g.imageSmoothingQuality = 'high';

    function init() {
      if (!T || !G.Ship3D) return;
      var surface = document.createElement('canvas');
      var gl = surface.getContext('webgl2', { alpha: true, antialias: true });
      if (!gl) return;
      renderer = new T.WebGLRenderer({ canvas: surface, context: gl, alpha: true, antialias: true });
      renderer.setSize(cv.width, cv.height, false);
      renderer.outputEncoding = T.sRGBEncoding;
      renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = c.exposure;
      scene = new T.Scene(); camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 3000);
      sun = new T.DirectionalLight(0xffe3ba, c.sunLight); rim = new T.DirectionalLight(0xb6dfff, c.rimLight);
      scene.add(new T.HemisphereLight(0xe9f3ff, 0x5a4541, c.skyLight), sun, rim);
      surface.addEventListener('webglcontextlost', function (e) {
        e.preventDefault(); lost = true; if (!disposed) select(spec);
      });
      surface.addEventListener('webglcontextrestored', function () {
        lost = false; if (!disposed) select(spec);
      });
    }
    function drop() {
      if (!model) return;
      scene.remove(model.root); model.dispose(); model = boxes = null;
      renderer.renderLists.dispose();
    }
    function select(next, keepView) {
      // 작업실에서 같은 배의 색과 문양을 고를 때는 보는 각도와 모형을 그대로 둔다.
      if (keepView && model && !lost && next.type === spec.type &&
          G.SailDesign.rigKey(next.type, next) === G.SailDesign.rigKey(spec.type, spec)) {
        spec = next; model.repaint(spec); draw(); return;
      }
      drop();
      if (next !== spec) carving = null;
      spec = next;
      if (renderer && !lost && G.Ship3D.supports(spec.type)) {
        try {
          model = G.Ship3D.buildInspection(spec.type, spec);
          scene.add(model.root); bow = bowPoint(T, model);
          // 조선식 살돛은 다른 살돛과 직각으로 달려서 반대쪽으로 돌려야 넓은 면이 보인다.
          wind = model.rig.sails.some(function (a) { return a.kr; }) ?
            Object.assign({}, c.rig, { brace: -c.rig.brace }) : c.rig;
          model.rig.update({ rig: wind }, c.time);
          boxes = bounds(T, model.root);
          if (spec.fig) boxes.push(new T.Box3().setFromCenterAndSize(bow, new T.Vector3().setScalar(model.ship.s.L * c.figureSize)));
        } catch (e) { drop(); console.warn('배 외관을 옆모습으로 대신합니다.', spec.type, e); }
      }
      onMode(!!model);
      focus('whole');
    }
    function focus(name) {
      view = name; zoom = 1; angle = c.views[name][0]; tilt = c.views[name][1];
      draw();
    }
    function frame() {
      var s = model.ship.s, target = new T.Vector3(), size = (c.views[view][2] || 0) * s.L;
      if (view === 'bow') target.copy(bow);
      if (view === 'deck') target.y = model.ship.h.H;
      if (view === 'sail') {
        var i = s.heights.indexOf(Math.max.apply(null, s.heights));
        target.set(s.masts[i], s.H + s.heights[i] * .55, 0);
      }
      var eye = new T.Vector3(Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt));
      camera.position.copy(eye).multiplyScalar(800).add(target); camera.lookAt(target); camera.updateMatrixWorld();
      // 햇빛이 화면 왼쪽에서 비치도록 카메라와 함께 돌린다.
      sun.position.set(-.75, 1.25, .83).applyQuaternion(camera.quaternion);
      rim.position.set(.6, .4, -1).applyQuaternion(camera.quaternion);
      var center = new T.Vector3();
      if (!size) {
        var box = new T.Box3(), tmp = new T.Box3();
        boxes.forEach(function (b) { box.union(tmp.copy(b).applyMatrix4(camera.matrixWorldInverse)); });
        box.getCenter(center);
        size = Math.max(box.max.y - box.min.y, (box.max.x - box.min.x) * h / w) * c.margin;
      }
      size /= zoom;
      camera.left = center.x - size * w / h / 2; camera.right = center.x + size * w / h / 2;
      camera.top = center.y + size / 2; camera.bottom = center.y - size / 2;
      camera.updateProjectionMatrix();
      return h / size;
    }
    function screen(p) {
      var v = p.clone().project(camera);
      return { x: (1 + v.x) * w / 2, y: (1 - v.y) * h / 2 };
    }
    function sea(y) {
      g.drawImage(backdrop, 0, Math.round(U.clamp(y, 0, h)) - h);
    }
    function shade(x, y, length, width, a, slope) {
      g.save(); g.translate(x, y); g.scale(1, slope); g.rotate(a); g.scale(length, width);
      var shadow = g.createRadialGradient(0, 0, 0, 0, 0, .64);
      shadow.addColorStop(0, 'rgba(9,26,32,.94)'); shadow.addColorStop(.7, 'rgba(9,26,32,.68)');
      shadow.addColorStop(1, 'rgba(9,26,32,0)');
      g.fillStyle = shadow; g.fillRect(-1, -1, 2, 2); g.restore();
    }
    function flat() {
      var side = Object.assign({}, spec), n = side.sails.length, kind = side.hullType;
      // 2D 그림의 길이는 선종과 돛대 수에 따라 달라진다(js/art/ships.js, paint.js).
      var pos = c.sideBow[kind] || [67 + n * 9, 17];
      if (kind === 'galley') pos = [side.big ? 124 : 104, 14];
      if (kind === 'dhow' || kind === 'jong') pos = [80 + n * 12, 20];
      if (kind === 'junk') pos = [70 + n * 11, 26];
      if (kind === 'jp') pos = [side.big ? 100 : 80, 21];
      var changed = G.SailDesign.rigKey(side.type, spec);
      side.sails = spec.sails.map(function (sail, i) {
        var m = G.FX.shipRig.profiles[side.type][i];
        var shape = changed ? side.sailShape : m && m[2];
        return shape === 'tanja' || shape === 'gaff' ? shape : sail;
      });
      var k = Math.min(w / 330, h / 166), y = h * .79;
      sea(h * .62);
      shade(w / 2, y + 8 * k, pos[0] * 2 * k, 40 * k, 0, .45);
      A.shipSide(g, w / 2, y, k, side, U.makeRng(1), -1);
      figure(g, carving, w / 2 - pos[0] * k, y - pos[1] * k, k * 31, c.facesLeft.indexOf(spec.fig) < 0);
    }
    function draw() {
      if (disposed || !spec) return;
      if (!model) { flat(); return; }
      var scale = frame(), s = model.ship.s, o = screen(new T.Vector3()), p = screen(bow);
      var size = s.L * scale * c.figureSize, side = Math.cos(angle);
      sea(o.y - Math.sin(tilt) * scale * s.L * 1.24);
      shade(o.x, o.y, s.L * scale, s.W * scale * 1.2, angle, Math.sin(tilt));
      function mount() {
        figure(g, carving, p.x + side * size * .17, p.y - size * .17 * Math.cos(tilt),
          size, (side < 0) !== (c.facesLeft.indexOf(spec.fig) >= 0));
      }
      var behind = Math.sin(angle) < -.08;
      if (behind) mount();
      renderer.render(scene, camera);
      g.drawImage(renderer.domElement, 0, 0, w, h);
      if (!behind) mount();
    }
    function dispose() {
      if (disposed) return;
      disposed = true; drop();
      if (renderer) { renderer.dispose(); renderer.forceContextLoss(); }
      window.removeEventListener('pagehide', dispose);
    }
    try { init(); } catch (e) { if (renderer) renderer.dispose(); renderer = null; }
    window.addEventListener('pagehide', dispose);
    return {
      select: select, focus: focus, dispose: dispose,
      figure: function (im) { carving = im; draw(); },
      turn: function (dx, dy) { angle -= dx * c.turn; tilt = U.clamp(tilt + dy * c.tilt, c.low, c.high); draw(); },
      zoom: function (factor) { zoom = U.clamp(zoom * factor, c.zoomMin, c.zoomMax); draw(); },
      fold: function (value) {
        if (model) { model.rig.update({ rig: wind, furl: value }, c.time); draw(); }
      }
    };
  };
})(window.G = window.G || {});
