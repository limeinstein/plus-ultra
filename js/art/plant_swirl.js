/* 식물 발견 단서의 잎과 꽃잎이 바람을 따라 수관 사이로 흩어진다. */
(function (G) {
  'use strict';
  var F = G.FX.plantSwirl, TAU = Math.PI * 2, appearances = new Map(), places = new WeakMap();
  var layer, glint, signMask, wind = F.wind;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  // 지역 이름과 잎의 기본 색조
  var regions = {
    iberia: ['이베리아', 89],
    north: ['북유럽', 98],
    greece: ['그리스', 111],
    mediterranean: ['지중해', 105],
    africa: ['아프리카', 92],
    middleeast: ['중동', 79],
    egypt: ['이집트', 76],
    india: ['인도', 122],
    joseon: ['조선', 102],
    ming: ['명', 125],
    mongolia: ['몽골', 66],
    centralasia: ['중앙아시아', 74],
    southeast: ['동남아시아', 136],
    japan: ['왜', 113],
    america: ['아메리카', 119]
  };
  // 이름, 색상 이동, 채도 이동, 밝기 이동, 너비 배율, 잎 수 배율
  var terrains = {
    desert: ['사막', -29, -12, 9, .63, .68],
    steppe: ['초원', -13, -8, 7, .66, .86],
    forest: ['숲', 8, 7, -4, 1.08, 1],
    coast: ['해안가', 24, -16, 9, .83, .91],
    highland: ['고산지대', -7, -10, 8, .73, .82],
    tundra: ['툰드라', -18, -23, 13, .84, .71],
    jungle: ['밀림', 21, 14, -3, 1.16, 1.12]
  };
  var regionKeys = ['iberia', 'north', 'mediterranean', 'africa', 'middleeast',
    'india', 'ming', 'centralasia', 'southeast', 'japan', 'america'];
  var terrainKeys = { forest: 'forest', grass: 'steppe', steppe: 'steppe', desert: 'desert',
    mountain: 'highland', snow: 'highland', tundra: 'tundra', ice: 'tundra', jungle: 'jungle', sea: 'coast' };
  // 잎 폭·톱니 수·깊이·색상, 별도 윤곽과 고유 채도·밝기. 마지막 두 값이 없으면 지역색을 섞는다.
  var leafForms = {
    oak: [.35, 5, .37, 86], beech: [.35, 7, .09, 99], birch: [.36, 11, .17, 92],
    sakura: [.42, 13, .10, 96], willow: [.14, 12, .08, 104], poplar: [.49, 9, .10, 106],
    broadleaf: [.44, 0, 0, 116], tropical: [.38, 0, 0, 128], mangrove: [.38, 0, 0, 111],
    bamboo: [.13, 0, 0, 104], grass: [.10, 0, 0, 81], reed: [.13, 0, 0, 77],
    shrub: [.24, 6, .09, 90], tamarisk: [.22, 0, 0, 83, 'fern'],
    pine: [.13, 0, 0, 93, 'needle'], fir: [.24, 0, 0, 114, 'fern'],
    cedar: [.23, 0, 0, 101, 'needle'], palm: [.41, 0, 0, 98, 'fern'],
    fanpalm: [.50, 0, 0, 95, 'fan'], ginkgo: [.49, 0, 0, 91, 'fan'],
    goldFan: [.50, 0, 0, 46, 'goldFan', 95, 60], maple: [.50, 0, 0, 14, 'maple', 89, 56],
    larch: [.25, 0, 0, 47, 'fern', 88, 58],
    fern: [.38, 0, 0, 110, 'fern'], kapok: [.45, 0, 0, 108, 'fern'],
    acacia: [.26, 0, 0, 85, 'fern']
  };
  var aliases = {
    corkoak: 'oak', majoroak: 'oak', gumarabic: 'acacia', stonepine: 'pine', umbrella: 'pine',
    redpine: 'pine', snowpine: 'pine', boreal: 'pine', teak: 'broadleaf', camphor: 'tropical',
    brazilwood: 'tropical', emergent: 'tropical', populus: 'poplar',
    reeds: 'reed', 'reed-tall': 'reed', miscanthus: 'grass', wheat: 'grass', barley: 'grass', snowshrub: 'shrub'
  };
  var terrainForms = {
    desert: ['tamarisk', 'reed'], steppe: ['grass', 'shrub'], forest: ['oak', 'beech', 'fern'],
    coast: ['reed', 'grass'], highland: ['pine', 'shrub', 'grass'], tundra: ['shrub', 'grass'],
    jungle: ['tropical', 'palm', 'fern']
  };
  var forestForms = { north: ['birch', 'pine', 'beech'], joseon: ['pine', 'oak', 'bamboo'],
    ming: ['ginkgo', 'oak', 'bamboo'], japan: ['sakura', 'pine', 'bamboo'] };

  function location(d) {
    if (places.has(d)) return places.get(d);
    var lon = d.lon, lat = d.lat, reg = d.reg, region = regionKeys[reg] || 'iberia';
    if (reg === 6 && G.subRegionAt(reg, lon, lat) === '조선') region = 'joseon';
    if (reg === 2 && lon >= 19 && lon < 30 && lat >= 34 && lat < 43) region = 'greece';
    if ((reg === 3 || reg === 4 || reg === 2) && lon >= 25 && lon < 37 && lat >= 21 && lat < 32) region = 'egypt';
    if ((reg === 6 || reg === 7) && lon >= 87 && lon < 120 && lat >= 41 && lat < 53 && region !== 'joseon') region = 'mongolia';
    var terrain = terrainKeys[G.Geo.terrain(lon, lat)] || 'steppe';
    if (terrain === 'steppe' || terrain === 'forest') {
      if (G.Geo.sdf(lon, lat) < F.coast) terrain = 'coast';
    }
    var place = { region: region, terrain: terrain };
    places.set(d, place);
    return place;
  }

  function localForms(d, place) {
    if (!place.forms && G.TerrainArt && G.TerrainArt.nearbyFoliage) {
      var nearby = G.TerrainArt.nearbyFoliage(d.lon, d.lat, F.floraRadius);
      if (nearby) place.forms = Array.from(new Set(nearby.map(function (form) {
        return aliases[form] || form;
      }).filter(function (form) { return leafForms[form]; }))).slice(0, F.floraKinds);
    }
    return place.forms && place.forms.length ? place.forms : undefined;
  }

  function leaf(ctx, width, lobes, depth, hue, sat, light, bend, kind) {
    function color(dl) { return 'hsl(' + hue + ',' + sat + '%,' + (light + dl) + '%)'; }
    var mid = -.05 + bend * .25;
    var grad = ctx.createLinearGradient(0, -width / 2, .16, width / 2);
    grad.addColorStop(0, color(17)); grad.addColorStop(.17, color(-8)); grad.addColorStop(.44, color(9));
    grad.addColorStop(.54, color(1)); grad.addColorStop(1, color(-18));
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-.48, 0);
    if (kind === 'goldFan') {
      // 은행의 가운데가 갈라진 부채와 사탕단풍의 다섯 갈래.
      ctx.beginPath(); ctx.moveTo(-.29, 0);
      ctx.bezierCurveTo(-.04,-.03,-.04,-.34,.16,-.49);
      ctx.bezierCurveTo(.35,-.44,.52,-.26,.50,-.05);
      ctx.lineTo(.36,0); ctx.lineTo(.50,.05);
      ctx.bezierCurveTo(.52,.26,.35,.44,.16,.49);
      ctx.bezierCurveTo(-.04,.34,-.04,.03,-.29,0);
    } else if (kind === 'maple') {
      ctx.beginPath(); ctx.moveTo(-.29, 0);
      var edge = [[-.24,-.31],[-.11,-.26],[-.08,-.48],[.05,-.39],[.17,-.49],
        [.13,-.23],[.34,-.33],[.29,-.14],[.55,0]];
      for (var side = -1; side <= 1; side += 2) {
        for (var j = 0; j < edge.length; j++) {
          var point = edge[side < 0 ? j : edge.length - 1 - j];
          ctx.lineTo(point[0], -side * point[1]);
        }
      }
    } else if (kind === 'needle') {
      for (var i = -1; i <= 1; i++) {
        ctx.moveTo(-.48, 0);
        ctx.quadraticCurveTo(-.04, i * width * .65 - .022, .50 - Math.abs(i) * .09, i * width + bend);
        ctx.quadraticCurveTo(-.05, i * width * .48 + .023, -.48, 0);
        ctx.closePath();
      }
    } else if (kind === 'fan') {
      for (var i = 0; i <= 12; i++) {
        var u = i / 12, side = u * 2 - 1;
        ctx.lineTo(.13 + .34 * Math.sin(u * Math.PI) - (i % 2) * depth,
          side * width + bend);
      }
    } else if (kind === 'fern') {
      for (var i = 0; i < 7; i++) {
        var u = i / 7, x = -.38 + u * .85, spread = width * (1 - u * .81);
        for (var side = -1; side <= 1; side += 2) {
          ctx.moveTo(x - .07, bend * u);
          ctx.quadraticCurveTo(x - .05, side * spread, x + .14, side * spread + bend * u);
          ctx.quadraticCurveTo(x + .08, side * spread * .40, x + .03, bend * u);
          ctx.closePath();
        }
      }
    } else if (!lobes) {
      ctx.bezierCurveTo(-.3, -width, .22, -width * .78 + bend, .52, bend);
      ctx.bezierCurveTo(.25, width * .63 + bend, -.27, width * .76, -.48, 0);
    } else {
      // 잎 끝과 잎자루 쪽은 좁게, 중간의 굴곡은 종류마다 다르게 그린다.
      for (var side = -1; side <= 1; side += 2) {
        for (var j = 1; j <= 24; j++) {
          var u = side < 0 ? j / 24 : 1 - j / 24;
          var w = Math.pow(Math.sin(u * Math.PI), .9) * width * .72;
          var edge = 1 + depth * Math.cos(u * TAU * lobes);
          ctx.lineTo(u - .48, bend * u + side * w * edge);
        }
      }
    }
    ctx.closePath(); ctx.fill();
    ctx.lineCap = 'round'; ctx.lineWidth = .029;
    ctx.strokeStyle = color(-29); ctx.stroke();
    if (kind === 'goldFan' || kind === 'maple') {
      ctx.beginPath(); ctx.moveTo(-.59,.06); ctx.quadraticCurveTo(-.38,.025,-.29,0);
      ctx.strokeStyle = color(-11); ctx.lineWidth = .036; ctx.stroke();
      ctx.strokeStyle = color(24); ctx.lineWidth = .019; ctx.beginPath();
      for (var j = -3; j <= 3; j++) {
        ctx.moveTo(-.29,0);
        ctx.quadraticCurveTo(-.02,j*.054,(kind === 'goldFan' ? .38 : .47) - j*j*(kind === 'goldFan' ? .025 : .066),j*.095);
      }
      ctx.stroke(); return;
    }
    ctx.strokeStyle = color(20); ctx.lineWidth = .028;
    ctx.beginPath(); ctx.moveTo(-.57, .025); ctx.quadraticCurveTo(mid, bend * .08, .43, bend * .9); ctx.stroke();
    if (kind) return;
    ctx.strokeStyle = color(11); ctx.lineWidth = .014;
    ctx.beginPath();
    for (var i = 0; i < 4; i++) {
      var x = -.27 + i * .15, y = bend * (x + .43) * (x + .43);
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x + .1, y - width * .12, x + .16, y - width * .37);
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x + .1, y + width * .12, x + .14, y + width * .28);
    }
    ctx.stroke();
  }

  function petal(ctx, shape, q, v) {
    var hue = shape[0], saturation = shape[1], light = shape[2] + (q - .5) * 9;
    var width = shape[3] * (.87 + q * .24), tip = shape[4], notch = shape[5];
    var bend = (v - .5) * .17;
    function color(delta) { return 'hsl(' + hue + ',' + saturation + '%,' + (light + delta) + '%)'; }
    var shade = ctx.createLinearGradient(-.37, .06, tip, -.26);
    shade.addColorStop(0, color(-24));
    shade.addColorStop(.37, color(-6));
    shade.addColorStop(1, color(10));
    ctx.fillStyle = shade;
    ctx.beginPath(); ctx.moveTo(-.47, 0);
    ctx.bezierCurveTo(-.31, -.11, -.12, -width * .93, .19, -width);
    ctx.bezierCurveTo(tip, -width * .98, tip + .04, -width * .58, tip, bend - width * .26);
    ctx.quadraticCurveTo(tip - notch * .20, bend - width * .12, tip - notch, bend);
    ctx.quadraticCurveTo(tip - notch * .20, bend + width * .13, tip, bend + width * .28);
    ctx.bezierCurveTo(tip + .01, width * .65, .27, width * 1.05, .06, width * .89);
    ctx.bezierCurveTo(-.17, width * .74, -.32, .15, -.47, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = color(-23); ctx.lineWidth = .019; ctx.stroke();
    // 꽃잎 밑동에서 번지는 그늘과 가장자리에 비치는 빛.
    ctx.beginPath(); ctx.moveTo(-.35, .008); ctx.quadraticCurveTo(-.11, -width * .22, .18, bend - width * .46);
    ctx.strokeStyle = color(-9); ctx.lineWidth = .034; ctx.lineCap = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(.10, -width * .75); ctx.quadraticCurveTo(.27, -width * .90, tip - .03, bend - width * .38);
    ctx.strokeStyle = color(12); ctx.lineWidth = .029; ctx.stroke();
  }

  function blossom(ctx, shape, flower, q) {
    var count = shape[6], rose = flower.endsWith('rose');
    function ring(n, scale, turn) {
      ctx.save(); ctx.rotate(turn); ctx.scale(scale, scale);
      for (var i = 0; i < n; i++) {
        ctx.rotate(TAU / n); ctx.save(); ctx.translate(.46, 0);
        petal(ctx, shape, (q + i * .37) % 1, .5);
        ctx.restore();
      }
      ctx.restore();
    }
    ring(count, .58, q);
    if (rose || count >= 9) ring(count - 2, .37, q + Math.PI / count);
    if (rose) ring(4, .21, q);
    var sun = flower === 'sunflower';
    ctx.fillStyle = sun ? '#713413' : rose ? 'hsl(' + shape[0] + ',72%,46%)' : '#ee9b38';
    ctx.beginPath(); ctx.arc(0, 0, sun ? .23 : .11, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff4ad';
    for (var i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6); ctx.fillRect(sun ? .14 : .08, 0, .048, .045);
    }
  }

  function appearance(region, terrain, forms, flower, signature) {
    // 바늘잎이나 풀만 자라는 곳에서도 평범한 잎이 바람결을 보여 준다.
    forms = forms || (terrain === 'forest' && forestForms[region]) || terrainForms[terrain];
    var key = [region, terrain, signature || 'local:' + forms.join(','), flower].join('-');
    var cached = appearances.get(key);
    if (cached) { appearances.delete(key); appearances.set(key, cached); return cached; }
    var r = regions[region], b = terrains[terrain], color = F.color;
    var count = flower ? F.petals.count : Math.round(F.leaves * b[5]), particles = [];
    for (var i = 0; i < count; i++) {
      var q = (i * .61803398875 + .29) % 1, v = (i * .41421356 + .43) % 1;
      var bloom = flower && i % F.petals.bloomEvery === 0;
      var floral = flower && (bloom || i % F.petals.leafEvery !== 1);
      var foliage = document.createElement('canvas');
      foliage.width = foliage.height = 64;
      var lc = foliage.getContext('2d');
      lc.translate(32, 32); lc.scale(48, 48);
      if (bloom) blossom(lc, F.petals.styles[flower], flower, q);
      else if (floral) petal(lc, F.petals.styles[flower], q, v);
      else {
        var form = signature || (i % 2 ? forms[Math.floor(i/2) % forms.length] : 'beech'), shape = leafForms[form];
        var hue = shape[3] + (shape[5] ? 0 : (r[1] - shape[3]) * color.regionalHue + b[1]);
        var width = Math.min(.54, shape[0] * b[4] * (.87 + q * .26));
        leaf(lc, width, shape[1], form === 'fanpalm' ? .22 : shape[2], hue + (v - .5) * color.hueVariation,
          shape[5] || color.saturation + b[2], (shape[6] || color.light + b[3]) + (q - .5) * color.lightVariation,
          (v - .5) * .23, shape[4]);
      }
      // 같은 바람에 앞선 잎과 뒤늦게 따라붙는 잎이 섞인다.
      var delay = (i + v * .6) / count;
      delay -= wind.bunch * Math.sin(delay * wind.gusts * TAU) / (wind.gusts * TAU);
      particles.push({ image: foliage, delay: delay, shape: q, lane: v, bloom: bloom,
        motion: floral ? F.petals : F });
    }
    cached = { particles: particles };
    appearances.set(key, cached);
    if (appearances.size > F.cache) appearances.delete(appearances.keys().next().value);
    return cached;
  }

  // 굽이의 길이에 따라 표본을 고르게 나눈다. 손잡이가 짧은 곳에서도 속도가 갑자기 바뀌지 않는다.
  function makePath(points) {
    var samples = [], total = 0, path = [];
    for (var i = 0; i < points.length - 1; i += 3) {
      for (var j = i ? 1 : 0; j <= 32; j++) {
        var u = j / 32, v = 1 - u;
        var pos = points[i].map(function (p, k) {
          return p*v*v*v + 3*points[i+1][k]*v*v*u + 3*points[i+2][k]*v*u*u + points[i+3][k]*u*u*u;
        });
        var last = samples[samples.length - 1];
        if (last) total += Math.hypot(pos[0] - last[0], pos[1] - last[1]);
        pos.push(total); samples.push(pos);
      }
    }
    for (var j = 0, n = 1; j <= 256; j++) {
      var d = total * (j / 256);
      while (samples[n][3] < d) n++;
      var a = samples[n-1], b = samples[n], u = (d-a[3]) / (b[3]-a[3]);
      path.push([a[0]+u*(b[0]-a[0]), a[1]+u*(b[1]-a[1]), a[2]+u*(b[2]-a[2])]);
    }
    // 선분 사이에서도 잎이 매끄럽게 돌도록 양옆 점으로 접선을 구한다.
    path.forEach(function (p, i) {
      var a = path[Math.max(0,i-1)], b = path[Math.min(path.length-1,i+1)];
      var scale = (i === 0 || i === path.length-1 ? 1 : .5) * (path.length-1);
      p.push((b[0]-a[0])*scale, (b[1]-a[1])*scale);
    });
    return path;
  }
  var path = makePath(F.path);
  var pathHeight = Math.max.apply(null, F.path.map(function (p) { return Math.abs(p[1]); }));

  // 각 잎의 위치와 기울기, 빛의 꼬리는 모두 같은 순간의 바람길을 따른다.
  function current(u, phase) {
    var k = u * (path.length - 1), i = Math.min(Math.floor(k), path.length - 2);
    var a = path[i], b = path[i+1], f = k-i;
    var wave = phase - TAU*u, lift = wind.lift * Math.sin(wave);
    var dx = (a[3]+(b[3]-a[3])*f)*F.travel/2, dy = a[4]+(b[4]-a[4])*f - wind.lift*TAU*Math.cos(wave);
    return { x: (a[0]+(b[0]-a[0])*f)*F.travel/2, y: a[1]+(b[1]-a[1])*f+lift,
      z: a[2]+(b[2]-a[2])*f, angle: Math.atan2(dy,dx) };
  }

  function fade(u) {
    var f = Math.min(1, u/F.fade, (1-u)/F.fade);
    return f*f*(3-2*f);
  }

  function light(ctx, x, y, r) {
    if (!glint) {
      glint = document.createElement('canvas');
      glint.width = glint.height = 32;
      var c = glint.getContext('2d'), g = c.createRadialGradient(16,16,0,16,16,16);
      g.addColorStop(0,'#fffef1'); g.addColorStop(.18,wind.tint);
      g.addColorStop(.34,'rgba(255,219,118,.38)'); g.addColorStop(1,'rgba(255,204,90,0)');
      c.fillStyle = g; c.fillRect(0,0,32,32);
    }
    ctx.drawImage(glint,x-r,y-r,r*2,r*2);
  }

  // 잎 무리의 머리에서만 잠깐 빛나는 두 가닥. 지나간 곳에 원이나 경계선이 남지 않는다.
  function wisps(ctx, size, cycle, phase, gust, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = wind.tint;
    for (var i = 0; i < wind.gusts; i++) {
      var head = (cycle + i/wind.gusts + wind.trail*.5) % 1;
      var strength = alpha * wind.shine * fade(head) * gust;
      if (!strength) continue;
      var gustPath = [];
      for (var j = 0; j <= wind.steps; j++) {
        var v = j/wind.steps, u = head - Math.min(head, wind.trail) * (1-v);
        var pos = current(u, phase);
        pos.nx = -Math.sin(pos.angle); pos.ny = Math.cos(pos.angle);
        pos.twist = Math.sin(v*TAU+phase) * (1-v)*F.sway;
        pos.width = Math.sin(v*Math.PI) * wind.width;
        gustPath.push(pos);
      }
      // 너른 빛 위에서 가는 두 줄기가 엇갈린다. 양 끝은 실처럼 가늘어진다.
      for (var lane = -1; lane <= 1; lane++) {
        ctx.beginPath();
        for (var side = -1; side <= 1; side += 2) {
          for (var j = 0; j <= wind.steps; j++) {
            var p = gustPath[side < 0 ? j : wind.steps-j];
            var offset = lane*p.twist + side*p.width*(lane ? .52 : 3.6);
            ctx.lineTo(size*(p.x+offset*p.nx), size*(p.y+offset*p.ny));
          }
        }
        ctx.globalAlpha = strength * (lane === 0 ? .14 : lane < 0 ? .46 : 1);
        ctx.fill();
      }
      var tip = gustPath[wind.steps];
      light(ctx, tip.x*size, tip.y*size, Math.min(16,size*.08));
    }
    for (var i = 0; i < wind.pollen; i++) {
      var u = (cycle+i*.61803399)%1, pos = current(u,phase), wave = i*2.4+phase*2;
      ctx.globalAlpha = alpha * fade(u) * (.48+.44*Math.sin(wave));
      light(ctx, size*(pos.x+F.sway*Math.cos(wave)), size*(pos.y+F.spread*Math.sin(wave*.5)), Math.min(6,size*.034));
    }
    ctx.restore();
  }

  function paint(ctx, style, x, y, size, t) {
    var cycle = t/F.seconds - Math.floor(t/F.seconds), phase = cycle*TAU, alpha = ctx.globalAlpha;
    // 같은 시간에 함께 속도를 올리고, 뜸을 들였다가 다음 무리가 따라온다.
    var pulse = phase * wind.gusts;
    cycle += wind.surge * Math.sin(pulse) / (TAU * wind.gusts);
    ctx.save(); ctx.translate(x,y);
    wisps(ctx, size, cycle, phase, .62+.38*Math.cos(pulse), alpha);
    style.particles.forEach(function (p) {
      var u = (cycle+p.delay)%1, pos = current(u,phase), m = p.motion;
      var sway = (p.lane+u*wind.turns)*TAU, roll = sway + p.shape*TAU + phase;
      var offset = (p.lane-.5)*F.spread + F.sway*Math.sin(sway);
      var depth = 1 + wind.depth * pos.z;
      var length = size * (m.size[0] + (m.size[1]-m.size[0])*p.shape);
      var scale = Math.min(F.leafMax, length) * depth * (p.bloom ? F.petals.bloomScale : 1);
      ctx.save();
      ctx.translate(size*(pos.x-offset*Math.sin(pos.angle)), size*(pos.y+offset*Math.cos(pos.angle)));
      ctx.rotate(pos.angle + m.tilt*Math.sin(sway) + (p.bloom ? phase : 0));
      // 잎이 옆으로 돌아가는 동안 가장자리가 먼저 들리고, 가까운 꽃송이는 더 환해진다.
      var fold = m.fold * (p.bloom ? .48 : 1) * Math.sin(roll)**2;
      ctx.transform(1,0,Math.sin(roll*2)*.23,1-fold,0,0);
      ctx.globalAlpha = alpha * m.alpha * fade(u) * Math.min(1, depth);
      ctx.drawImage(p.image,-scale/2,-scale/2,scale,scale);
      ctx.restore();
    });
    ctx.restore();
  }

  function sheet(region, terrain) {
    var style = appearance(region, terrain);
    if (style.sheet) return style.sheet;
    var canvas = document.createElement('canvas'), n = F.cell;
    canvas.width = n * F.columns; canvas.height = n * F.rows;
    var ctx = canvas.getContext('2d'), frames = F.columns * F.rows;
    for (var f = 0; f < frames; f++) {
      paint(ctx, style, (f % F.columns + .5) * n, (Math.floor(f / F.columns) + .5) * n,
        n / (F.travel + F.size[1]), f / frames * F.seconds);
    }
    style.sheet = canvas;
    return canvas;
  }

  function frame(ctx, canvas, x, y, size, t) {
    var count = F.columns * F.rows, n = F.cell;
    var index = Math.floor(t / F.seconds * count);
    var f = ((index % count) + count) % count;
    ctx.drawImage(canvas, f % F.columns * n, Math.floor(f / F.columns) * n, n, n,
      x - size / 2, y - size / 2, size, size);
  }

  // 물음표는 가운데가 살짝 비치도록 하고, 도시 이름 뒤로 잎이 지나가게 한다.
  function clearLabels(ctx, x, y, halfW, halfH, showSign) {
    if (showSign) {
      var size = G.FX.discoverySign.plant;
      if (!signMask || signMask.width !== size) {
        signMask = document.createElement('canvas');
        signMask.width = signMask.height = size;
        var mc = signMask.getContext('2d'), r = size/2;
        var fade = mc.createRadialGradient(r,r,0,r,r,r);
        fade.addColorStop(0,'#000'); fade.addColorStop(.56,'rgba(0,0,0,.88)');
        fade.addColorStop(1,'transparent');
        mc.fillStyle = fade; mc.fillRect(0,0,size,size);
      }
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(signMask, halfW-size/2, halfH-size/2); ctx.restore();
    }
    var scene = G.Game.scene;
    var st = scene && scene.runtime && scene.runtime();
    if (!st || !st.cityMarks) return;
    for (var id in st.cityMarks) {
      var label = st.cityMarks[id].label;
      if (label) ctx.clearRect(label[0]-x, label[1]-y, label[2], label[3]);
    }
  }

  G.PlantSwirl = {
    regions: regions, terrains: terrains, sheet: sheet, frame: frame, location: location,
    preview: function (ctx, keys, x, y, width, t) {
      paint(ctx, appearance(keys[0], keys[1]), x, y, width / (F.travel + F.size[1]), t);
    },
    draw: function (ctx, d, p, radius, t, alpha) {
      var size = Math.max(F.radiusMin, Math.min(F.radiusMax, radius)) * 2;
      var flower = F.petals.styles[d.id] ? d.id : d.flower ? 'generic' : '';
      var halfW = Math.ceil(size * F.travel / 2 + F.leafMax);
      var halfH = Math.ceil(size * (pathHeight + wind.lift + F.spread + F.sway) + F.leafMax);
      if (p[0] < -halfW || p[0] > G.Viewport.width + halfW || p[1] < -halfH || p[1] > G.Viewport.height + halfH) return;
      var place = location(d);
      var offset = (G.U.strHash(d.id) >>> 0) % 100 / 100 * F.seconds;
      var form = F.forms[d.id];
      var style = appearance(place.region, place.terrain, !form && localForms(d, place), flower, form);
      var width = halfW * 2, height = halfH * 2, x = p[0] - halfW, y = p[1] - halfH;
      if (!layer) layer = document.createElement('canvas');
      if (layer.width < width) layer.width = width;
      if (layer.height < height) layer.height = height;
      var lc = layer.getContext('2d');
      lc.clearRect(0, 0, width, height);
      paint(lc, style, halfW, halfH, size, t * (reduced && reduced.matches ? wind.reducedSpeed : 1) + offset);
      if (G.TerrainArt) G.TerrainArt.maskFoliage(lc, x, y, width, height, F.canopy);
      clearLabels(lc, x, y, halfW, halfH, alpha == null);
      ctx.save();
      ctx.globalAlpha *= alpha == null ? 1 : alpha;
      ctx.drawImage(layer, 0, 0, width, height, x, y, width, height);
      ctx.restore();
    }
  };
})(window.G = window.G || {});
