/* 발견 단서. 바람에 조금씩 풀리는 안개로 물음표의 굽이와 떨어진 점을 그린다. */
(function (G) {
  'use strict';
  var F = G.FX.discoverySign, sign = G.DiscoverySign = {};
  var size = F.tile, frames = [], sheets = new Map(), palettes = new Map();
  var ring = F.chartRing, ringField;
  var ringPad = Math.ceil(size * (ring.radius + ring.feather + ring.drift - .5));
  var chartTileSize = size + 2 * ringPad;
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var profile, grain = new Float32Array(64 * 64), rng = G.U.makeRng(73129);
  for (var i = 0; i < grain.length; i++) grain[i] = rng();

  function noise(x, y) {
    var ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy;
    u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    var a = (iy & 63) * 64, b = ((iy + 1) & 63) * 64;
    var l = ix & 63, r = (ix + 1) & 63;
    return (grain[a+l] * (1-u) + grain[a+r] * u) * (1-v) + (grain[b+l] * (1-u) + grain[b+r] * u) * v;
  }

  // 연기 중심선에서의 거리를 한 번만 잰다. 굽이 안쪽과 아래 점 사이에는 빈 공간을 둔다.
  function makeProfile() {
    var points = [];
    function bend(p, a, b, q, startWidth, endWidth) {
      for (var i = 0; i <= 20; i++) {
        var t = i / 20, s = 1 - t;
        points.push([s*s*s*p[0]+3*s*s*t*a[0]+3*s*t*t*b[0]+t*t*t*q[0],
          s*s*s*p[1]+3*s*s*t*a[1]+3*s*t*t*b[1]+t*t*t*q[1], startWidth*s+endWidth*t]);
      }
    }
    bend([.255,.33],[.26,.12],[.49,.08],[.64,.16],.061,.09);
    bend([.64,.16],[.81,.25],[.76,.39],[.60,.48],.09,.071);
    bend([.60,.48],[.50,.54],[.485,.575],[.475,.645],.071,.050);
    points.push([.471,.844,.066]);
    var field = new Float32Array(size * size);
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var best = 16;
      for (var k = 0; k < points.length; k++) {
        var p = points[k], dx = (x+.5)/size-p[0], dy = (y+.5)/size-p[1];
        best = Math.min(best, (dx*dx + dy*dy)/(p[2]*p[2]));
      }
      field[y*size+x] = Math.sqrt(best);
    }
    return field;
  }

  // 같은 밀도·명암 판을 모든 색이 나누어 쓴다. 두 겹의 소용돌이가 안개 가장자리를 잘게 풀어 준다.
  function mist(frame) {
    if (frames[frame]) return frames[frame];
    if (!profile) profile = makeProfile();
    var phase = 2 * Math.PI * frame / F.frames, dx = Math.cos(phase)*.42, dy = Math.sin(phase)*.42;
    var field = new Uint8Array(size * size * 2);
    for (var y = 1; y < size-1; y++) for (var x = 1; x < size-1; x++) {
      var u = x/size, v = y/size;
      if (profile[y*size+x] > 2.5) continue;
      var eddy = noise(u*8+dx, v*8+dy), curl = noise(u*8+15-dy, v*8+5+dx);
      var xx = Math.max(0, Math.min(size-2, x + (eddy-.5)*size*.10));
      var yy = Math.max(0, Math.min(size-2, y + (curl-.5)*size*.09));
      var k = Math.floor(yy)*size+Math.floor(xx), h = xx%1, j = yy%1;
      var dist = (profile[k]*(1-h)+profile[k+1]*h)*(1-j)+(profile[k+size]*(1-h)+profile[k+size+1]*h)*j;
      var billow = noise(u*21+2.5*curl+dy*.55, v*21+3*eddy-dx*.55);
      var fleck = noise(u*49+2*billow-dx*.6, v*49+2*curl+dy*.6);
      var fold = 1-Math.abs(2*billow-1);
      var edge = Math.max(0, Math.min(1, (1.57-dist+(billow-.5)*.85+(fleck-.5)*.34)/1.28));
      var alpha = edge*edge*(3-2*edge) * (.32+.35*billow+.20*fold+.13*fleck);
      var idx = (y*size+x)*2;
      field[idx] = Math.round(255*alpha);
      field[idx+1] = Math.round(255*(.12+.44*billow+.23*fold+.21*fleck));
    }
    frames[frame] = field;
    return field;
  }

  function tone(d) {
    if (G.Disc.isPlant(d)) {
      if (G.FX.plantSwirl.petals.styles[d.id]) return d.id;
      return d.flower ? 'generic' : 'leaf';
    }
    if (d.how === 'sea' && (d.cat === 'geo' || d.cat === 'nature' || d.cat === 'creature')) return 'water';
    return F.colors[d.cat] ? d.cat : 'geo';
  }

  // 원래 크기의 물음표 바깥에 연기를 두른다. 안팎의 가장자리와 짙은 마디가 조금씩 어긋난다.
  function chartMist() {
    if (ringField) return ringField;
    var side = chartTileSize, field = new Uint8Array(side * side * 2), core = mist(0);
    for (var row = 0; row < size; row++) {
      field.set(core.subarray(row * size * 2, (row + 1) * size * 2), ((row + ringPad) * side + ringPad) * 2);
    }
    for (var y = 0; y < side; y++) for (var x = 0; x < side; x++) {
      var u = (x + .5 - side / 2) / size, v = (y + .5 - side / 2) / size;
      var offset = Math.hypot(u, v) - ring.radius;
      if (Math.abs(offset) >= ring.feather + ring.drift) continue;
      var cloud = noise(u * 5 + 17, v * 5 + 29);
      var curl = noise(u * 19 + 2 * cloud, v * 19 - 2 * cloud);
      var ridge = offset - ring.drift * (.65 * cloud + .35 * curl - .5);
      var width = ring.feather * (.36 + .44 * cloud + .20 * curl);
      var across = ridge / width, edge = Math.max(0, 1 - Math.abs(across));
      var wisp = Math.max(0, 1 - Math.abs(across - .82 + .40 * curl) * 3);
      edge = Math.max(edge * edge * (3 - 2 * edge), wisp * (.08 + .32 * cloud));
      if (!edge) continue;
      var idx = (y * side + x) * 2;
      field[idx] = Math.round(255 * ring.opacity * edge * (.16 + .54 * cloud + .30 * curl));
      field[idx + 1] = Math.round(255 * (.25 + .50 * cloud + .25 * curl));
    }
    ringField = field;
    return field;
  }

  function palette(key, paper) {
    var id = key + (paper ? '/paper' : '');
    if (palettes.has(id)) return palettes.get(id);
    var cv = document.createElement('canvas');
    cv.width = 256; cv.height = 1;
    // 색상표는 한 줄을 그려 즉시 읽는다. 바다와 선박을 그리는 GPU의 대기를 피한다.
    var ctx = cv.getContext('2d', {willReadFrequently:true}), gradient = ctx.createLinearGradient(0,0,256,0);
    var colors = F.colors[key];
    if (!colors) {
      var petal = G.FX.plantSwirl.petals.styles[key];
      var hsl = 'hsl(' + petal[0] + ',' + petal[1] + '%,';
      colors = [hsl + (petal[2]-38) + '%)', hsl + Math.min(96,petal[2]+10) + '%)'];
    }
    gradient.addColorStop(0, colors[0]); gradient.addColorStop(1, colors[1]);
    ctx.fillStyle = gradient; ctx.fillRect(0,0,256,1);
    var ramp = ctx.getImageData(0,0,256,1).data;
    // 밝은 해도 종이에서는 그을음색을 섞어 작은 연기 자국도 읽을 수 있게 한다.
    if (paper) for (var i = 0; i < ramp.length; i++) if (i%4 !== 3) ramp[i] *= F.paperTone;
    palettes.set(id, ramp);
    return ramp;
  }

  function tile(key, paper, frame, ringed) {
    var id = key + '/' + (ringed ? 'chart' : paper ? 'paper' : frame);
    if (sheets.has(id)) return sheets.get(id);
    var cv = document.createElement('canvas');
    var side = ringed ? chartTileSize : size;
    cv.width = cv.height = side;
    // 작은 원본은 메모리에 남겨 두고 그래픽 장치 복구 때 빈 판이 재사용되지 않게 한다.
    var ctx = cv.getContext('2d', {willReadFrequently:true}), image = ctx.createImageData(side,side);
    cv.addEventListener('contextlost', function () { if (sheets.get(id) === cv) sheets.delete(id); });
    var field = ringed ? chartMist() : mist(frame), colors = palette(key,paper), opacity = paper ? F.chartAlpha : F.worldAlpha;
    for (var i = 0; i < side*side; i++) {
      var dest = i*4, src = field[i*2+1]*4;
      image.data[dest] = colors[src]; image.data[dest+1] = colors[src+1]; image.data[dest+2] = colors[src+2];
      image.data[dest+3] = field[i*2]*opacity;
    }
    ctx.putImageData(image,0,0);
    sheets.set(id,cv);
    return cv;
  }

  sign.chartRadius = function (glyphSize) { return glyphSize * chartTileSize / (2 * size); };
  sign.drawChart = function (ctx, d, x, y, radius) {
    ctx.drawImage(tile(tone(d), true, 0, true), x - radius, y - radius, 2 * radius, 2 * radius);
  };

  sign.draw = function (ctx, d, x, y, paperSize, time, tint) {
    var paper = !!paperSize, key = tint || tone(d);
    var extent = paperSize || (G.Disc.isPlant(d) ? F.plant : F.world);
    var phase = paper ? 0 : (time || 0) / F.seconds;
    var frame = Math.floor((phase % 1)*F.frames);
    var alpha = ctx.globalAlpha;
    if (!paper && !(reducedMotion && reducedMotion.matches)) {
      var wave = (1 + Math.cos(2 * Math.PI * (time || 0) / F.blinkSeconds)) / 2;
      ctx.globalAlpha = alpha * (F.blinkMin + (1 - F.blinkMin) * wave);
    }
    ctx.drawImage(tile(key,paper,frame), x-extent/2, y-extent/2, extent, extent);
    ctx.globalAlpha = alpha;
  };

  // 정지해 있는 해도는 종이와 지명 사이의 연기 판만 흐려진다. 확대하거나 창을 닫을 때 별도 타이머가 필요 없다.
  sign.paperLayers = function (front, w, h, repaint) {
    var stack = document.createElement('div');
    stack.className = 'discovery-map-layers';
    stack.style.setProperty('--mist-period', F.blinkSeconds + 's');
    stack.style.setProperty('--mist-low', F.blinkMin);
    front.replaceWith(stack);
    stack.appendChild(front);
    function layer(name) {
      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.className = name; cv.setAttribute('aria-hidden','true');
      stack.appendChild(cv);
      return cv.getContext('2d');
    }
    var layers = { ground:layer('discovery-map-ground'), mist:layer('discovery-map-mist') };
    // 브라우저가 잃었던 2D 판을 돌려줄 때는 내용이 비어 있다. 세 겹이 함께 돌아와도 한 번만 그린다.
    if (repaint) {
      var queued = false;
      function restore() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () {
          queued = false;
          if (stack.isConnected) repaint();
        });
      }
      [front, layers.ground.canvas, layers.mist.canvas].forEach(function (canvas) {
        canvas.addEventListener('contextrestored', restore);
      });
      stack.addEventListener('restorechart', restore);
    }
    return layers;
  };
  // 그래픽 장치가 재시작되거나 잠자던 탭으로 돌아오면 배가 제자리에 있어도 표식을 확인한다.
  function refreshCharts() {
    if (document.hidden) return;
    document.querySelectorAll('.discovery-map-layers').forEach(function (stack) {
      stack.dispatchEvent(new Event('restorechart'));
    });
  }
  document.addEventListener('visibilitychange', refreshCharts);
  document.addEventListener('webglcontextrestored', function (ev) {
    if (ev.target.id === 'world') refreshCharts();
  }, true);
})(window.G = window.G || {});
