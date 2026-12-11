/* 지도에서 아직 찾아내지 못한 유적의 벽돌, 기둥 밑동, 낮은 먼지. */
(function (G) {
  'use strict';
  var R = G.RuinTraces = {}, F = G.FX.ruinTraces, U = G.U, TAU = Math.PI * 2;
  var sites, nearby, shadowMask, plans = new WeakMap(), shadows = new Map(), special = Object.create(null);
  var regional = ['ashlar', 'ashlar', 'ashlar', 'dryStone', 'adobe', 'india', 'china', 'adobe', 'southeast', 'japan', 'maya'];
  var known = {
    classical: 'parthenon delphi olympia zeus artemis mausoleum colossus knossos mycenae troy celsus ephesus paestum pergamon baalbekstones pompeii hadrianvilla lepcis lepcismagna cyrene dougga timgad',
    megalith: 'stonehenge carnac callanish alesstenar almendres menga tudons ganghwadolmen hirebenakal wassu',
    nile: 'pyramid giza sphinx thebes luxor kings abusimbel philae osireion dendera saqqara barkal meroe',
    persian: 'persepolis pasargadae susa naqsherostam bisotun',
    glazed: 'ishtar babel hanging babylon',
    khmer: 'angkor angkorthom taprohm banteaysrei preahvihear watphou bengmealea kohker',
    andes: 'machupicchu sacsay tiwanaku ollantaytambo pisac chavin kuelap caral chan chan_chan ingapirca',
    adobe: 'pueblo casagrande chaco cahokia serpentmound mesaverde djenne sankore askia',
    basalt: 'nanmadol moai haamonga haleokeawe rapanui mu',
    iron: 'liberty eiffel battersea goldengate ponte25abril forthbridge bosphorusbridge akashibridge towerbridge hejazrail ugandarail baikalrail namsantower tokyotower berlintv cntower orientalpearl tashkenttv'
  };
  Object.keys(known).forEach(function (key) {
    known[key].split(' ').forEach(function (id) { special[id] = key; });
  });
  var forms = {
    ashlar:['wall','arch','brick','slab'], classical:['drum','wall','brick','slab'],
    megalith:['slab','flat','flat','brick'], nile:['carved','shaft','brick','flat'],
    dryStone:['wall','slab','brick','flat'], persian:['drum','carved','slab','brick'],
    glazed:['wall','carved','tile','brick'], adobe:['wall','plinth','brick','flat'],
    india:['carved','plinth','slab','brick'], khmer:['carved','plinth','wall','flat'],
    southeast:['plinth','wall','carved','brick'], china:['wall','plinth','tile','brick'],
    korea:['plinth','tile','wall','flat'], japan:['wall','plinth','tile','flat'],
    maya:['plinth','carved','wall','brick'], andes:['fitted','plinth','brick','flat'],
    basalt:['fitted','slab','flat','brick'], iron:['beam','plinth','beam','brick'],
    submerged:['wall','flat','brick','slab']
  };
  var shore = /^(colossus|goree|amundsen|goldengate|ponte25abril|forthbridge|corinthcanal|oceanomonaco|bosphorusbridge|suezcanal|kuwaittowers|gatewayindia|bochinatower|raffles|akashibridge|wtc)$/;

  R.is = function (d) { return !!d && d.cat === 'ruin'; };
  function waterSite(d) { return d.how === 'special' || (d.how === 'sea' && !shore.test(d.id)); }
  function style(d) {
    if (special[d.id]) return special[d.id];
    if (d.how === 'sea' && waterSite(d)) return 'submerged';
    var city = d.how === 'city' && G.CITY_DATA[d.city];
    if (city && G.subRegion(city) === '조선') return 'korea';
    if (G.subRegionAt(d.reg, d.lon, d.lat) === '조선') return 'korea';
    if (G.Disc.regName(d, true) === '오세아니아') return 'basalt';
    if (d.reg === 3 && d.lat >= 21 && d.lon > 24 && d.lon < 37) return 'nile';
    if (d.reg === 10 && d.lat < -2 && d.lon < -62 && d.lon > -82) return 'andes';
    return regional[d.reg] || 'ashlar';
  }
  function wet(lon, lat) {
    if (!G.Geo.isLand(lon, lat) || (G.Terrain && G.Terrain.isLake(lon, lat))) return true;
    return G.Hydro && G.Hydro.ready && G.Hydro.isWater(G.Hydro.at(lon, lat), lon, lat);
  }
  function match(p, submerged) { return !!wet(p[0], p[1]) === submerged; }
  function offset(p, x, y) { return [G.Geo.wrapLon(p[0] + x), p[1] + y]; }
  function anchor(d, submerged) {
    var p = G.DiscoveryIcon.position(d);
    if (match(p, submerged)) return p;
    for (var k = 1; k <= F.coastSteps; k++) {
      for (var i = 0; i < 12; i++) {
        var a = i * TAU / 12, r = k * F.coastStep;
        var q = offset(p, Math.cos(a) * r, Math.sin(a) * r);
        if (match(q, submerged)) return q;
      }
    }
    return null;
  }
  function layout(d) {
    if (plans.has(d)) return plans.get(d);
    var name = style(d), submerged = waterSite(d), center = anchor(d, submerged);
    if (!center) {
      // 작은 섬이나 항구의 지형선이 발견 좌표와 다르면 가까운 물가에 남은 부재로 표시한다.
      submerged = !submerged;
      center = anchor(d, submerged);
    }
    if (!center) return null;
    var rng = U.makeRng(U.strHash('ruin ground:' + d.id)), start = rng() * TAU, parts = [];
    var kinds = forms[name].concat(['brick', 'flat', 'brick']);
    kinds.forEach(function (form, i) {
      var a = start + i * 2.399 + (rng() - .5) * .35, r = F.area * (.24 + (i / kinds.length) * .81);
      for (var j = 0; j < 6; j++) {
        var b = a + j * 1.11, p = offset(center, Math.cos(b) * r, Math.sin(b) * r * .75);
        if (!match(p, submerged)) continue;
        parts.push({ p:p, form:form, detail:rng(), mirror:rng() < .5 ? -1 : 1,
          size:i < 2 ? .91 + rng() * .17 : .38 + rng() * .42 });
        break;
      }
    });
    var result = { center:center, submerged:submerged, colors:F.stone[submerged ? 'submerged' : name], parts:parts };
    plans.set(d, result);
    return result;
  }

  function fill(ctx, color, points) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath(); ctx.fill();
  }
  function line(ctx, color, points, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }
  function stone(ctx, c, x, y, w, h, d, nick, face) {
    var left = x - w/2, right = x + w/2, top = y - h, chip = nick * .16;
    fill(ctx, c[2], [right,y, right+d,y-d*.54, right+d,top-d*.55, right,top]);
    fill(ctx, c[0], [left,top, left+d*.72,top-d*.57, right+d*.77,top-d*.62, right,top, x+w*.22,top+chip*.23]);
    fill(ctx, face || c[1], [left,top, x+w*.22,top+chip*.23, right,top, right,y-chip*.25, x+w*.30,y, left+chip*.27,y-chip*.36]);
    if (h > .13 && w > .20) line(ctx, c[3], [x+w*.14,top+.012, x+w*.09,top+h*.35, x+w*.18,top+h*.48], .016);
    line(ctx, c[0], [left+.04,top+h*.65, left+w*.26,top+h*.60], .019);
  }
  function wall(ctx, c, detail) {
    stone(ctx,c,-.025,.05,.95,.19,.23,detail);
    for (var row = 0; row < 2; row++) {
      var count = row ? 2 : 3, w = row ? .24 : .29;
      for (var i = 0; i < count; i++) {
        var x = -.29 + i*(w+.022) + (row ? detail*.28 : 0);
        stone(ctx,c,x,-.10-row*.154,w,.153,.127,(i+detail)*.3,(i+row)%3 === 1 ? c[4] : c[1]);
      }
    }
  }
  function drum(ctx, c, detail, fluted) {
    stone(ctx,c,0,.05,.65,.135,.16,detail);
    var left = -.245, right = .30, top = -.79 - detail*.18;
    ctx.fillStyle = c[1]; ctx.beginPath();
    ctx.moveTo(left,-.095); ctx.quadraticCurveTo(.01,.014,right,-.106);
    ctx.lineTo(right,top-.035); ctx.lineTo(.08,top+.08); ctx.lineTo(-.03,top-.014); ctx.lineTo(left,top+.035);
    ctx.closePath(); ctx.fill();
    fill(ctx,c[2],[.17,-.064,.30,-.106,.30,top-.035,.17,top+.04]);
    fill(ctx,c[0],[left,top+.035,-.12,top-.105,.16,top-.12,right,top-.035,.08,top+.08,-.03,top-.014]);
    if (fluted) {
      for (var x = -.17; x < .22; x += .095) {
        line(ctx,c[2],[x,top+.13,x,-.13],.032);
        line(ctx,c[0],[x-.027,top+.13,x-.027,-.15],.013);
      }
    } else {
      for (var y = top + .17; y < -.20; y += .28) {
        line(ctx,c[2],[left+.015,y,-.06,y+.04,.13,y+.031,right,y-.012],.029);
        line(ctx,c[0],[left+.015,y+.04,-.06,y+.08,.13,y+.068],.016);
      }
    }
  }
  function fitted(ctx, c, detail) {
    var split = detail * .11 - .015;
    fill(ctx,c[2],[-.56,.025,-.52,-.22,-.35,-.35,-.17,-.35,.07,-.46,.30,-.42,.61,-.22,.57,.04]);
    fill(ctx,c[0],[-.52,-.22,-.36,-.34,-.14,-.31+split,.07,-.46,.30,-.42,.40,-.32,.55,-.25,.61,-.22,.52,-.15,.27,-.17,.20,-.27,-.06,-.28,-.24,-.19]);
    fill(ctx,c[1],[-.53,.025,-.49,-.20,-.28,-.20,-.15,-.27+split,-.11,-.13,-.20,.052,-.39,.056]);
    fill(ctx,c[4],[-.18,.053,-.09,-.13,-.13,-.27+split,.07,-.37,.20,-.27,.26,-.15,.20,.05,.02,.08]);
    fill(ctx,c[1],[.22,.051,.28,-.15,.22,-.26,.45,-.24,.59,-.15,.55,.022,.39,.062]);
    line(ctx,c[0],[-.45,-.13,-.34,-.15,-.29,-.18],.019);
    line(ctx,c[2],[.33,-.105,.42,-.12,.45,-.08],.021);
  }
  function piece(ctx, c, form, detail) {
    switch (form) {
      case 'wall': wall(ctx,c,detail); break;
      case 'drum':
      case 'shaft': drum(ctx,c,detail,form === 'drum'); break;
      case 'plinth':
        stone(ctx,c,-.06,.04,.92,.18,.23,detail);
        stone(ctx,c,-.01,-.13,.69,.16,.20,detail);
        stone(ctx,c,.04,-.28,.38,.15,.14,detail,c[4]);
        break;
      case 'carved':
        stone(ctx,c,0,.04,.73,.14,.17,detail);
        stone(ctx,c,.02,-.09,.53,.65+detail*.19,.14,detail,c[4]);
        line(ctx,c[0],[-.15,-.54,-.15,-.27,.20,-.27,.20,-.65],.035);
        line(ctx,c[2],[-.12,-.49,.13,-.49,.13,-.36,-.12,-.36],.045);
        break;
      case 'fitted':
        fitted(ctx,c,detail); break;
      case 'tile':
        fill(ctx,c[2],[-.38,.03,-.32,-.10,.38,-.23,.42,-.08,.10,.03]);
        fill(ctx,c[4],[-.40,-.01,-.22,-.19,.11,-.27,.38,-.23,.23,-.11,.07,.00]);
        line(ctx,c[0],[-.26,-.07,-.09,-.18,.25,-.23],.032);
        break;
      case 'beam':
        fill(ctx,c[2],[-.50,.04,-.45,-.17,-.27,-.17,.41,-.46,.52,-.35,.33,-.17,-.17,.04]);
        fill(ctx,c[4],[-.46,-.16,-.27,-.17,.35,-.46,.48,-.42,.38,-.36,-.28,-.07]);
        line(ctx,c[0],[-.38,-.135,-.22,-.12,.37,-.39],.028);
        line(ctx,c[0],[-.24,-.068,-.18,-.082],.027);
        line(ctx,c[0],[.19,-.26,.24,-.28],.027);
        break;
      case 'arch':
        stone(ctx,c,-.14,.04,.65,.21,.18,detail);
        fill(ctx,c[1],[-.22,-.17,-.12,-.44,.05,-.68,.26,-.54,.07,-.29,.05,-.16]);
        fill(ctx,c[0],[.05,-.68,.24,-.74,.42,-.62,.26,-.54]);
        fill(ctx,c[2],[.26,-.54,.42,-.62,.24,-.33,.07,-.29,.05,-.16,.23,-.18,.24,-.33]);
        line(ctx,c[3],[-.15,-.38,.14,-.34],.023);
        break;
      case 'slab':
        stone(ctx,c,0,.045,.46,.56+detail*.24,.18,detail,c[4]);
        line(ctx,c[2],[-.12,-.25,-.02,-.34,-.075,-.48],.034);
        break;
      default:
        stone(ctx,c,0,.035,form === 'flat' ? .86 : .62,form === 'flat' ? .13 : .24,.19,detail,c[4]);
    }
  }

  function dust(ctx, row, t) {
    var f = F.dust;
    for (var i = 0; i < f.motes; i++) {
      var phase = t / f.seconds + row.part.detail + i / f.motes, age = phase - Math.floor(phase);
      var x = (i % 2 ? -1 : 1) * (.31 + i * .04) + f.drift * age * age;
      var y = .02 - age * f.rise, w = .035 + .047 * age;
      ctx.globalAlpha = row.alpha * f.opacity * Math.sin(age * Math.PI);
      fill(ctx,row.colors[0],[x-w,y,x+w,y-.018,x+w*.8,y+.018,x-w*.77,y+.031]);
    }
  }
  function shadowSprite(part, submerged) {
    var sprite = shadows.get(part);
    if (sprite) return sprite;
    var f = F.shadow, k = f.density, light = G.FX.party.lighting;
    var projection = submerged ? f.underwater.projection : 1;
    var color = submerged ? f.underwater.color : 'rgb(' + light.shade + ')';
    if (!shadowMask) {
      shadowMask = document.createElement('canvas');
      shadowMask.width = f.tile[0]; shadowMask.height = f.tile[1];
    }
    sprite = document.createElement('canvas');
    sprite.width = shadowMask.width; sprite.height = shadowMask.height;
    var mask = shadowMask.getContext('2d');
    mask.resetTransform(); mask.clearRect(0, 0, sprite.width, sprite.height);
    // 조각의 윤곽을 탐험대와 같은 방향으로 지면에 눕힌 뒤 가장자리만 흐린다.
    mask.setTransform(k * part.mirror, 0, -k * projection * light.castX, -k * projection * light.castY,
      sprite.width/2, sprite.height/2);
    piece(mask,[color,color,color,color,color],part.form,part.detail);
    var ink = sprite.getContext('2d');
    ink.filter = 'blur(' + k * (submerged ? f.underwater.blur : f.blur) + 'px)';
    ink.drawImage(shadowMask,0,0);
    shadows.set(part,sprite);
    if (shadows.size > f.cache) shadows.delete(shadows.keys().next().value);
    return sprite;
  }
  function drawShadow(ctx, row, direct) {
    var f = F.shadow, art = shadowSprite(row.part,row.submerged), k = row.size / f.density;
    var w = art.width*k, h = art.height*k;
    ctx.save();
    ctx.globalAlpha *= row.alpha * f.opacity * direct * (row.submerged ? f.underwater.opacity : 1);
    ctx.drawImage(art,row.x-w/2,row.y-h/2,w,h);
    ctx.restore();
  }
  function drawPiece(ctx, row, t) {
    var p = row.part;
    ctx.save(); ctx.translate(row.x, row.y); ctx.scale(row.size * p.mirror, row.size);
    ctx.globalAlpha = row.alpha * F.shadow.contact;
    fill(ctx,row.colors[3],[-.59,.02,-.25,-.10,.54,-.07,.65,.06,.34,.13,-.44,.11]);
    ctx.globalAlpha = row.alpha;
    piece(ctx,row.colors,p.form,p.detail);
    if (row.dust) dust(ctx,row,t);
    ctx.restore();
  }
  function radius(d, mode) {
    var r = U.clamp((d.r || 0) + F.lead, F.reach[0], F.reach[1]);
    return mode === 'sea' && d.how === 'land' ? Math.min(r, F.coastReach) : r;
  }
  function candidates(mode, lon, lat, state) {
    if (nearby && nearby.mode === mode && nearby.state === state &&
        G.Geo.dist(lon,lat,nearby.lon,nearby.lat) < F.cacheMove) return nearby.rows;
    if (!sites) sites = G.DISCOVERIES.filter(function (d) {
      return R.is(d) && d.how !== 'city' && Number.isFinite(d.lon) && Number.isFinite(d.lat);
    });
    var rows = sites.filter(function (d) {
      return (mode === 'sea' || d.how === 'land') &&
        G.Geo.dist(lon,lat,d.lon,d.lat) < radius(d,mode) + F.cacheMove;
    });
    nearby = { mode:mode, lon:lon, lat:lat, state:state, rows:rows };
    return rows;
  }
  function pending(d, state) {
    var D = G.Disc;
    return !D.foundByMe(d.id) && (!d.tale || state.story) && (!d.song || state.song) && D.opened(d) && D.needMet(d);
  }
  function mapOpen(d, state) {
    var D = G.Disc, hint = D.hasHint(d.id), mirage = G.Mirage && G.Mirage.active(d);
    return pending(d,state) && (!(d.bookOnly || d.needHint || d.how === 'special') || hint) &&
      (mirage || (D.built(d) && !D.mirageNow(d))) && (hint || D.available(d));
  }
  function paint(ctx, pieces, t, direct) {
    pieces.forEach(function (row) { drawShadow(ctx,row,direct); });
    pieces.sort(function (a,b) { return a.y-b.y; });
    pieces.forEach(function (row) { drawPiece(ctx,row,t); });
  }
  R.draw = function (ctx, toScreen, mode, lon, lat, zoom, t, weather) {
    var state = G.Game.state;
    if (!state || !G.Geo.ready || zoom <= F.minZoom) return;
    var detail = U.smooth(F.minZoom,F.fullZoom,zoom), occupied = [], pieces = [];
    var sorted = candidates(mode,lon,lat,state).map(function (d) {
      return { d:d, dist:G.Geo.dist(lon,lat,d.lon,d.lat) };
    }).sort(function (a,b) { return a.dist - b.dist; });
    sorted.some(function (row) {
      var d = row.d, reach = radius(d,mode);
      if (row.dist >= reach || !mapOpen(d,state)) return false;
      var scene = layout(d);
      if (!scene || occupied.some(function (p) { return G.Geo.dist(p[0],p[1],scene.center[0],scene.center[1]) < F.siteGap; })) return false;
      var alpha = F.opacity * detail * (1-U.smooth(reach*.50,reach,row.dist)) * (scene.submerged ? F.underwater : 1);
      if (G.Disc.mirageNow(d) || G.Mirage && G.Mirage.active(d)) alpha *= F.mirage;
      var count = pieces.length;
      scene.parts.forEach(function (part,i) {
        var q = toScreen(part.p[0],part.p[1]), pad = F.screenPad;
        if (q[0] < -pad || q[0] > G.Viewport.width+pad || q[1] < -pad || q[1] > G.Viewport.height+pad) return;
        var size = U.clamp(F.pieceWorld*zoom,F.piecePx[0],F.piecePx[1]) * part.size;
        pieces.push({ part:part, colors:scene.colors, x:q[0], y:q[1], size:size, alpha:alpha,
          submerged:scene.submerged, dust:i < F.dust.pieces });
      });
      if (pieces.length > count) occupied.push(scene.center);
      return occupied.length >= F.sites;
    });
    var sky = weather ? U.clamp(Math.max(weather.cloud || 0, weather.storm || 0),0,1) : 0;
    var direct = 1 - G.FX.party.lighting.cloudLoss * sky;
    paint(ctx,pieces,t,direct);
  };
})(window.G = window.G || {});
