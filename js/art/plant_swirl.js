/* 식물 발견 단서의 잎과 꽃잎이 바람을 따라 수관 사이로 흩어진다. */
(function (G) {
  'use strict';
  var F = G.FX.plantSwirl, TAU = Math.PI * 2, appearances = new Map(), places = new WeakMap();
  var layer;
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
  // 식생 자료의 이름을 잎 폭·톱니·색과 연결한다. 바늘잎·부채·겹잎은 윤곽도 따로 쓴다.
  var leafForms = {
    oak: [.35, 5, .37, 86], beech: [.35, 7, .09, 99], birch: [.36, 11, .17, 92],
    sakura: [.42, 13, .10, 96], willow: [.14, 12, .08, 104], poplar: [.49, 9, .10, 106],
    broadleaf: [.44, 0, 0, 116], tropical: [.38, 0, 0, 128], mangrove: [.38, 0, 0, 111],
    bamboo: [.13, 0, 0, 104], grass: [.10, 0, 0, 81], reed: [.13, 0, 0, 77],
    shrub: [.24, 6, .09, 90], tamarisk: [.22, 0, 0, 83, 'fern'],
    pine: [.13, 0, 0, 93, 'needle'], fir: [.24, 0, 0, 114, 'fern'],
    cedar: [.23, 0, 0, 101, 'needle'], palm: [.41, 0, 0, 98, 'fern'],
    fanpalm: [.50, 0, 0, 95, 'fan'], ginkgo: [.49, 0, 0, 91, 'fan'],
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
    grad.addColorStop(0, color(-24)); grad.addColorStop(.44, color(8));
    grad.addColorStop(.54, color(1)); grad.addColorStop(1, color(-18));
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-.48, 0);
    if (kind === 'needle') {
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

  function appearance(region, terrain, forms, flower) {
    if (!flower) forms = forms || (terrain === 'forest' && forestForms[region]) || terrainForms[terrain];
    var key = flower ? 'petal:' + flower : [region, terrain, forms.join(',')].join('-');
    var cached = appearances.get(key);
    if (cached) { appearances.delete(key); appearances.set(key, cached); return cached; }
    var r = regions[region], b = terrains[terrain], color = F.color;
    var count = flower ? F.petals.count : Math.round(F.leaves * b[5]), particles = [];
    for (var i = 0; i < count; i++) {
      var q = (i * .61803398875) % 1, v = (i * .38196601125 + .43) % 1;
      var foliage = document.createElement('canvas');
      foliage.width = foliage.height = 64;
      var lc = foliage.getContext('2d');
      lc.translate(32, 32); lc.scale(48, 48);
      if (flower) petal(lc, F.petals.styles[flower], q, v);
      else {
        var form = forms[Math.max(0, i % (forms.length + 1) - 1)], shape = leafForms[form];
        var hue = shape[3] + (r[1] - shape[3]) * color.regionalHue + b[1] + (v - .5) * color.hueVariation;
        var width = Math.min(.54, shape[0] * b[4] * (.87 + q * .26));
        leaf(lc, width, shape[1], form === 'fanpalm' ? .22 : shape[2], hue,
          color.saturation + b[2], color.light + b[3] + (q - .5) * color.lightVariation, (v - .5) * .23, shape[4]);
      }
      particles.push({ image: foliage, delay: (i + v) / count, shape: q, lane: v,
        life: F.life[0] + (F.life[1] - F.life[0]) * v });
    }
    cached = { particles: particles, motion: flower ? F.petals : F };
    appearances.set(key, cached);
    if (appearances.size > F.cache) appearances.delete(appearances.keys().next().value);
    return cached;
  }

  function paint(ctx, style, x, y, size, t) {
    var cycle = t / F.seconds, alpha = ctx.globalAlpha, motion = style.motion;
    var heading = -Math.atan2(motion.rise, F.travel);
    style.particles.forEach(function (p) {
      var age = cycle + p.delay;
      var progress = (age - Math.floor(age)) / p.life;
      if (progress >= 1) return;
      // 잎마다 출발 시각과 높이가 다르고, 양끝에서는 바람에 섞이듯 나타났다 사라진다.
      var fade = Math.min(1, progress / F.fade, (1 - progress) / F.fade);
      var forward = progress - .5, sway = (p.shape + progress) * TAU;
      var flutter = (p.lane + progress * 2) * TAU;
      var leafSize = Math.min(F.leafMax, size * (motion.size[0] + (motion.size[1] - motion.size[0]) * p.shape));
      ctx.save();
      ctx.translate(x + size * forward * F.travel,
        y + size * ((p.lane - .5) * F.spread - forward * motion.rise + Math.sin(sway) * motion.sway));
      ctx.rotate(heading + Math.sin(flutter) * motion.tilt);
      // 잎몸이 바람에 살짝 접혔다 펴진다.
      ctx.scale(1, 1 - motion.fold * Math.sin(flutter + sway) ** 2);
      ctx.globalAlpha = alpha * motion.alpha * fade * fade * (3 - 2 * fade);
      ctx.drawImage(p.image, -leafSize / 2, -leafSize / 2, leafSize, leafSize);
      ctx.restore();
    });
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

  G.PlantSwirl = {
    regions: regions, terrains: terrains, sheet: sheet, frame: frame, location: location,
    preview: function (ctx, keys, x, y, width, t) {
      paint(ctx, appearance(keys[0], keys[1]), x, y, width / (F.travel + F.size[1]), t);
    },
    draw: function (ctx, d, p, radius, t, alpha) {
      var size = Math.max(F.radiusMin, Math.min(F.radiusMax, radius)) * 2;
      var flower = F.petals.styles[d.id] ? d.id : d.flower ? 'generic' : '';
      var motion = flower ? F.petals : F;
      var halfW = Math.ceil(size * F.travel / 2 + F.leafMax);
      var halfH = Math.ceil(size * ((F.spread + Math.abs(motion.rise)) / 2 + motion.sway) + F.leafMax);
      if (p[0] < -halfW || p[0] > G.Viewport.width + halfW || p[1] < -halfH || p[1] > G.Viewport.height + halfH) return;
      var place = location(d);
      var offset = (G.U.strHash(d.id) >>> 0) % 100 / 100 * F.seconds;
      var style = appearance(place.region, place.terrain, flower ? null : localForms(d, place), flower);
      var width = halfW * 2, height = halfH * 2, x = p[0] - halfW, y = p[1] - halfH;
      if (!layer) layer = document.createElement('canvas');
      if (layer.width < width) layer.width = width;
      if (layer.height < height) layer.height = height;
      var lc = layer.getContext('2d');
      lc.clearRect(0, 0, width, height);
      paint(lc, style, halfW, halfH, size, t + offset);
      if (G.TerrainArt) G.TerrainArt.maskFoliage(lc, x, y, width, height, F.canopy);
      ctx.save();
      ctx.globalAlpha *= alpha == null ? 1 : alpha;
      ctx.drawImage(layer, 0, 0, width, height, x, y, width, height);
      ctx.restore();
    }
  };
})(window.G = window.G || {});
