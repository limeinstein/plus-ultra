/* 타이틀 백사장에 밀려오는 얕은 물과 흰 물보라 */
(function (G) {
  'use strict';
  var K = G.FX.title.sand.surf, W = 1600, H = 900;
  var surface = null;

  function ease(x) {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  }

  function inStage(el, bounds) {
    var box = el.getBoundingClientRect();
    return {
      left: (box.left - bounds.left) / bounds.width * W,
      right: (box.right - bounds.left) / bounds.width * W,
      top: (box.top - bounds.top) / bounds.height * H,
      bottom: (box.bottom - bounds.top) / bounds.height * H
    };
  }

  function shoreline(points, elapsed, run, dryZones, left, width) {
    for (var i = 0; i < points.length; i++) {
      var x = left + (i + .5) * width / points.length;
      var crest = Math.sin(x * .011 + elapsed * .74) * 14 +
        Math.sin(x * .028 - elapsed * .91) * 7 + Math.sin(x * .061 + elapsed * 1.2) * 3;
      // 물이 깊어지는 오른쪽 빈 모래밭으로 큰 물결이 먼저 번진다.
      var position = Math.max(0, Math.min(1, x / W));
      var coast = K.reach - K.slope * (position - .5) + K.shoal * (1 - ease((position - K.openFrom) / K.openWidth));
      var shore = H + (coast - H) * run + crest * Math.min(1, run * 5);
      dryZones.forEach(function (zone) {
        var distance = Math.max(zone.left - K.dryPadding - x, x - zone.right - K.dryPadding, 0);
        var floor = zone.bottom + K.dryGap;
        shore += Math.max(0, floor - shore) * (1 - ease(distance / K.dryShoulder));
      });
      points[i] = shore;
    }
  }

  var vertex = `
    attribute vec2 aCorner;
    varying vec2 vUv;
    void main() {
      vUv = aCorner * vec2(.5, -.5) + .5;
      gl_Position = vec4(aCorner, 0., 1.);
    }`;

  var fragment = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uShore;
    uniform vec2 uStage;
    uniform float uMaxY, uTime, uSurge, uSpray;
    uniform vec4 uOpacity;

    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * .1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float noise(vec2 p) {
      vec2 c = floor(p), f = fract(p);
      vec2 s = f * f * (3. - 2. * f);
      return mix(mix(hash(c), hash(c + vec2(1, 0)), s.x),
                 mix(hash(c + vec2(0, 1)), hash(c + 1.), s.x), s.y);
    }

    // 서로 이웃한 거품 구멍의 경계를 얇고 불규칙한 흰 망으로 잇는다.
    float lace(vec2 p) {
      vec2 c = floor(p), f = fract(p);
      float near = 8., next = 8.;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 n = vec2(float(i), float(j));
          vec2 id = c + n;
          vec2 q = n + .12 + .76 * vec2(hash(id), hash(id + 19.7)) - f;
          float d = dot(q, q);
          next = min(next, max(near, d));
          near = min(near, d);
        }
      }
      return 1. - smoothstep(.015, .22, next - near);
    }

    void main() {
      vec2 p = vUv * uStage;
      vec2 encoded = texture2D(uShore, vec2(vUv.x, .5)).rg;
      float depth = p.y - dot(encoded, vec2(65280., 255.)) / 65535. * uMaxY;
      if (depth < -uSpray) discard;

      float grain = noise(p * .28 + vec2(uTime * .55, -uTime * 1.35));
      float swell = noise(p * vec2(.018, .031) - vec2(uTime * .19, uTime * .26));
      float edge = depth + (grain - .5) * 6.;
      float deep = smoothstep(10., 275., edge);
      float detail = noise(p * .066 + vec2(uTime * .27, -uTime * .57));
      float light = sin(p.y * .122 + p.x * .014 + swell * 9. + detail * 1.4 + uTime * 1.85);
      float glint = pow(.5 + .5 * light, 12.) * (.18 + .57 * grain + .25 * detail);
      vec3 water = mix(vec3(.53, .76, .67), vec3(.095, .57, .63), deep);
      water += (swell - .5) * vec3(.18, .15, .12) + glint * vec3(.18, .20, .17);
      float wet = smoothstep(-3., 6., edge) * (mix(uOpacity.x, uOpacity.y, deep) + glint * uOpacity.z);

      float foam = 0.;
      if (depth < 180.) {
        vec2 flow = vec2(p.x * .072, depth * .106);
        flow += vec2(2.1 * swell + .58 * detail + uTime * .18, 1.7 * noise(p * .021 + 8.) - uTime * .37);
        float net = lace(flow);
        float islands = smoothstep(.23, .68, noise(flow * .31 + 2.));
        float ribs = .5 + .5 * sin(depth * .209 + swell * 9. - uTime * 1.5);
        float wash = net * islands * (1. - smoothstep(18., 164., edge)) * (.65 + .25 * ribs);
        float whitecap = 1. - smoothstep(2., 16. + 10. * swell, abs(edge - 6.));
        float broken = (.58 + .25 * grain + .16 * net) * (.64 + .36 * uSurge);
        foam = (whitecap * broken + wash * (.62 + .37 * uSurge)) * smoothstep(-5., 4., edge);
      }

      if (depth < 3. && depth > -uSpray) {
        vec2 grid = vec2(p.x, depth) / vec2(11., 7.);
        vec2 cell = floor(grid);
        float seed = hash(cell);
        float flicker = fract(uTime * (.72 + seed * .65) + seed * 11.);
        vec2 drop = vec2(.18 + .64 * hash(cell + 6.4), .2 + .52 * flicker);
        float bead = 1. - smoothstep(.6, 1.35 + seed * 1.08, length((fract(grid) - drop) * vec2(11., 7.)));
        float scatter = smoothstep(.49, .95, seed) * sin(flicker * 3.14159) * smoothstep(-uSpray, -4., depth);
        foam += bead * scatter * (.49 + .47 * uSurge);
        wet = max(wet, bead * scatter * .34);
      }

      foam = clamp(foam, 0., 1.) * uOpacity.w;
      float waterAlpha = wet * (1. - foam);
      vec3 rgb = clamp(water, 0., 1.) * waterAlpha + vec3(.95, .99, .985) * foam;
      gl_FragColor = vec4(rgb, waterAlpha + foam);
    }`;

  function gpuPainter(canvas) {
    // 브라우저가 백사장과 합성할 때 쓰는 형식대로 색에 알파를 곱해 내보낸다.
    var gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
    if (!gl) return null;
    var program = gl.createProgram();
    [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(function (src) {
      var shader = gl.createShader(src[0]);
      gl.shaderSource(shader, src[1]);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    var uniforms = {};
    ['uShore', 'uStage', 'uMaxY', 'uTime', 'uSurge', 'uSpray', 'uOpacity'].forEach(function (key) {
      uniforms[key] = gl.getUniformLocation(program, key);
    });
    var buffer = gl.createBuffer(), aCorner = gl.getAttribLocation(program, 'aCorner');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aCorner);
    gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 0, 0);
    var texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    var texels = new Uint8Array(K.samples * 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, K.samples, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, texels);
    gl.uniform1i(uniforms.uShore, 0);
    gl.uniform1f(uniforms.uMaxY, K.maxShoreY);
    gl.uniform1f(uniforms.uSpray, K.sprayReach);
    gl.uniform4f(uniforms.uOpacity, K.opacity.shallow, K.opacity.deep, K.opacity.glint, K.opacity.foam);
    gl.viewport(0, 0, canvas.width, canvas.height);
    return function (points, t, surge, width) {
      if (gl.isContextLost()) return;
      for (var i = 0; i < points.length; i++) {
        var y = Math.round(Math.max(0, Math.min(1, points[i] / K.maxShoreY)) * 65535);
        texels[i * 4] = y >> 8;
        texels[i * 4 + 1] = y & 255;
      }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, K.samples, 1, gl.RGBA, gl.UNSIGNED_BYTE, texels);
      gl.uniform2f(uniforms.uStage, width, H);
      gl.uniform1f(uniforms.uTime, t);
      gl.uniform1f(uniforms.uSurge, surge);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  function canvasPainter(canvas) {
    var ctx = canvas.getContext('2d');
    var water = ctx.createLinearGradient(0, K.reach, 0, H);
    water.addColorStop(0, 'rgba(145,212,194,' + K.opacity.shallow + ')');
    water.addColorStop(1, 'rgba(52,168,169,' + K.opacity.deep + ')');
    return function (points, t, surge, width) {
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / H, 0, 0);
      ctx.clearRect(0, 0, width, H);
      var edge = new Path2D(), bubbles = new Path2D();
      edge.moveTo(0, points[0]);
      points.forEach(function (y, i) {
        var x = (i + .5) * width / points.length;
        edge.lineTo(x, y);
        var spray = Math.sin(i * 43.2 + t * 4);
        if (spray > .4) {
          var r = 1 + spray * 1.4;
          var drop = y - spray * K.sprayReach * .66;
          bubbles.moveTo(x + r, drop);
          bubbles.ellipse(x, drop, r, r * .68, 0, 0, Math.PI * 2);
        }
      });
      edge.lineTo(width, points[points.length - 1]);
      var area = new Path2D(edge);
      area.lineTo(width, H + K.sprayReach);
      area.lineTo(0, H + K.sprayReach);
      area.closePath();
      ctx.fillStyle = water;
      ctx.fill(area);
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(238,252,247,' + (.37 + .20 * surge) + ')';
      ctx.stroke(edge);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(248,255,253,.72)';
      ctx.stroke(edge);
      ctx.fillStyle = 'rgba(250,255,253,.62)';
      ctx.fill(bubbles);
    };
  }

  function makeSurface() {
    var height = Math.round(K.width * H / W);
    var canvas = G.Art.canvas(K.width, height);
    var paint = gpuPainter(canvas);
    if (paint) {
      canvas.addEventListener('webglcontextlost', function (event) { event.preventDefault(); });
      canvas.addEventListener('webglcontextrestored', function () { paint = gpuPainter(canvas); });
    } else {
      canvas = G.Art.canvas(K.width, height);
      paint = canvasPainter(canvas);
    }
    canvas.className = 'title-surf';
    canvas.setAttribute('aria-hidden', 'true');
    return { canvas: canvas, draw: function (points, t, surge, width) { if (paint) paint(points, t, surge, width); } };
  }

  G.TitleSurf = {
    mount: function (wrap) {
      var beach = wrap.querySelector('.title-beach');
      var travel = G.TitleTravel.mount(beach, W, H);
      var clock = wrap.querySelector('.title-compass-clock');
      var controls = Array.from(wrap.querySelectorAll('.title-menu, .title-tools, .title-bottom button, .title-bottom a'));
      var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      var points = new Float32Array(K.samples), started = null, paintedAt = -Infinity;
      var widePoints = new Float32Array(K.samples);
      var cycle = K.rise + K.retreat + K.rest;
      function reset() {
        started = null;
        paintedAt = -Infinity;
        if (surface && surface.canvas.parentNode === beach) surface.canvas.hidden = true;
        travel.hide();
      }
      function update(now) {
        if (motion.matches) {
          if (started !== null) reset();
          return;
        }
        if (started === null) started = now;
        var elapsed = Math.max(0, now - started) / 1000;
        var phase = elapsed % cycle;
        if (phase >= K.rise + K.retreat) {
          if (surface) surface.canvas.hidden = true;
          travel.hide();
          return;
        }
        if (now - paintedAt < 1000 / K.fps) return;
        paintedAt = now;
        if (!surface) surface = makeSurface();
        if (surface.canvas.parentNode !== beach) beach.prepend(surface.canvas);
        var bounds = beach.getBoundingClientRect(), menu = { left: W, right: 0, top: H, bottom: 0 };
        if (!bounds.width || !bounds.height) return;
        controls.forEach(function (el) {
          var box = inStage(el, bounds);
          menu.left = Math.min(menu.left, box.left);
          menu.right = Math.max(menu.right, box.right);
          menu.top = Math.min(menu.top, box.top);
          menu.bottom = Math.max(menu.bottom, box.bottom);
        });
        var rising = phase < K.rise;
        var run = ease(rising ? phase / K.rise : 1 - (phase - K.rise) / K.retreat);
        surface.canvas.hidden = false;
        var width = W * surface.canvas.getBoundingClientRect().width / bounds.width;
        var zones = [menu, inStage(clock, bounds)], t = elapsed % (cycle * 100);
        shoreline(points, t, run, zones, 0, W);
        var extended = width > W + 1;
        if (extended) shoreline(widePoints, t, run, zones, (W - width) / 2, width);
        surface.canvas.style.opacity = ease(run / K.fadeAtEdge);
        surface.draw(extended ? widePoints : points, t, rising ? 1 : .33, width);
        travel.draw(phase, points, Math.floor(elapsed / cycle), menu.top);
      }
      return { update: update, reset: reset };
    }
  };
})(window.G = window.G || {});
