/* 육상전의 지역별 개울·언덕·숲. 땅·나무 원화는 저장하고,
   물 표면 전체를 물길 따라 흘리며 나무는 뿌리를 고정한 채 줄기·가지·수관을 휜다. */
(function (G) {
  'use strict';
  var A = G.LandWarTerrain = {}, TAU = Math.PI * 2, grains = {};
  function rnd(n) { var v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function rgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); }); }
  function rgba(hex, a) { return 'rgba(' + rgb(hex).join(',') + ',' + a + ')'; }
  function oval(c, x, y, w, h, color) { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, TAU); c.fill(); }
  function noise(x, y, seed, cell) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    // 같은 격자 안에서 옆 화소로 갈 때 네 꼭짓점의 무늬 값은 바뀌지 않는다.
    var index = ix + iy * 157;
    if (cell && cell.index === index && cell.seed === seed)
      return mix(mix(cell.a, cell.b, fx), mix(cell.c, cell.d, fx), fy);
    var a = rnd(index + seed), b = rnd(index + 1 + seed);
    var c = rnd(index + 157 + seed), d = rnd(index + 158 + seed);
    if (cell) {
      cell.index = index; cell.seed = seed; cell.a = a; cell.b = b; cell.c = c; cell.d = d;
    }
    return mix(mix(a, b, fx), mix(c, d, fx), fy);
  }
  function foliage(K, P, variant) {
    var key = 'leaf' + P.leaf + P.light + P.dark + variant; if (grains[key]) return grains[key];
    var c = document.createElement('canvas'), N = K.textureSize; c.width = c.height = N;
    var cx = c.getContext('2d'), im = cx.createImageData(N, N), light = rgb(P.light), leaf = rgb(P.leaf), dark = rgb(P.dark);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var dx = x / N * 2 - 1, dy = y / N * 2 - 1, d = Math.sqrt(dx * dx + dy * dy);
      var large = noise(x / 19, y / 19, variant * 31), fine = noise(x / 3, y / 3, 91 + variant * 7);
      var mask = Math.max(0, Math.min(1, (.83 - d + (large - .5) * .65 + (fine - .5) * .24) * 18));
      var value = Math.max(0, Math.min(1, .46 - dx * .20 - dy * .23 + (large - .5) * .6 + (fine - .5) * .7));
      var at = (y * N + x) * 4;
      for (var j = 0; j < 3; j++) im.data[at + j] = value < .55 ? mix(dark[j], leaf[j], value / .55) : mix(leaf[j], light[j], (value - .55) / .45 * .65);
      im.data[at + 3] = mask * 255;
    }
    cx.putImageData(im, 0, 0); return grains[key] = c;
  }
  function currentTexture(K, P) {
    var key = 'flow' + P.water + P.shallow; if (grains[key]) return grains[key];
    var c = document.createElement('canvas'), N = K.textureSize; c.width = N; c.height = N * 4;
    var cx = c.getContext('2d'), im = cx.createImageData(N, N * 2), col = rgb(P.shallow);
    for (var y = 0; y < N * 2; y++) for (var x = 0; x < N; x++) {
      var phase = y / (N * 2) * TAU;
      var n = noise(x / 13 + Math.sin(phase) * 2, Math.cos(phase) * 3 + 9, 73);
      var wave = Math.sin(phase * 12 + x * .19 + n * 5), streak = Math.pow(Math.max(0, wave), 9);
      var fine = noise(x / 3, Math.sin(phase) * 11 + 20, 31), off = (y * N + x) * 4;
      for (var j = 0; j < 3; j++) im.data[off + j] = Math.min(255, col[j] * (.72 + streak * .65 + fine * .22));
      im.data[off + 3] = (streak * .65 + fine * .17) * 255;
    }
    cx.putImageData(im, 0, 0); cx.putImageData(im, 0, N * 2); return grains[key] = c;
  }
  function ribbon(c, pts, grow) {
    c.beginPath();
    pts.forEach(function (p, i) { var x = p.x - p.w / 2 - grow; if (i) c.lineTo(x, p.y); else c.moveTo(x, p.y); });
    for (var i = pts.length - 1; i >= 0; i--) c.lineTo(pts[i].x + pts[i].w / 2 + grow, pts[i].y);
    c.closePath();
  }
  function fade(c, y0, y1, left, width) {
    var g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(G.FX.landwar.terrain.stream.headFade, '#fff');
    g.addColorStop(1, '#fff');
    c.globalCompositeOperation = 'destination-in'; c.fillStyle = g; c.fillRect(left, y0, width, y1 - y0);
    c.globalCompositeOperation = 'source-over';
  }
  function rock(c, x, y, size, P, seed) {
    oval(c, x + 2, y + 2, size * 1.6, size * .55, 'rgba(20,27,19,.25)');
    var g = c.createLinearGradient(x - size, y - size, x + size, y + size);
    g.addColorStop(0, P.light); g.addColorStop(.35, P.rock); g.addColorStop(1, P.earth);
    c.fillStyle = g; c.beginPath(); c.moveTo(x - size, y);
    c.lineTo(x - size * .7, y - size * .68); c.lineTo(x + size * .1, y - size * (.8 + rnd(seed) * .3));
    c.lineTo(x + size, y - size * .3); c.lineTo(x + size * .85, y + size * .35); c.lineTo(x - size * .4, y + size * .4); c.closePath(); c.fill();
    c.strokeStyle = rgba(P.light, .45); c.lineWidth = .7; c.beginPath(); c.moveTo(x - size * .65, y - size * .6); c.lineTo(x, y - size * .78); c.lineTo(x + size * .6, y - size * .35); c.stroke();
  }
  A.create = function (terr, W, H) {
    var K = G.FX.landwar.terrain, R = K.regions[terr] || K.regions.grass, P = R.colors;
    var layer = null, floor = null, backdrop = null, sourceArt = null, signature = '', streams = [], trees = [], flowingTexture = null;
    function top() { return Math.max(K.groundY, R.groundY); }
    function buildBackdrop(img) {
      var b = K.floor.frameBleed, w = W + b * 2, h = H + b * 2;
      var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      var fit = Math.max(w / iw, h / ih), sw = w / fit, sh = h / fit, sx = (iw - sw) / 2, sy = (ih - sh) / 2;
      var split = (b + top() + H * K.floor.sourceShift) / h, horizon = (b + K.floor.horizon) / h;
      var min = K.floor.minScale, curve = Math.log(1 - (split - horizon * min) / (1 - min)) / Math.log(1 - horizon);
      backdrop = document.createElement('canvas'); backdrop.width = w * K.resolution; backdrop.height = h * K.resolution;
      var c = backdrop.getContext('2d'); c.scale(K.resolution, K.resolution); c.imageSmoothingQuality = 'high';
      // 산등성이와 하늘을 위에 모으고 뒤쪽 부대의 발밑까지 지면이 이어지게 구도를 잡는다.
      function sourceAt(d) { return sh * (d * min + (1 - min) * (1 - Math.pow(1 - d, curve))); }
      for (var n = 0; n < K.floor.frameBands; n++) {
        var a = n / K.floor.frameBands, b1 = Math.min(1, (n + 1) / K.floor.frameBands + .5 / h);
        var start = sourceAt(a), end = sourceAt(b1);
        c.drawImage(img, sx, sy + start, sw, end - start, 0, a * h, w, (b1 - a) * h);
      }
      sourceArt = img;
    }
    // 전투 구역 바깥의 야영지. 출발 위치가 달라도 병사가 지나는 중앙은 가리지 않는다.
    function camp(c,x,y,side) {
      var tent=side<0?'#365a79':'#934331', sun='#e1c494', roof='#b9a580';
      function poly(color,coords) {
        c.fillStyle=color;c.beginPath();c.moveTo(coords[0],coords[1]);
        for(var j=2;j<coords.length;j+=2)c.lineTo(coords[j],coords[j+1]);
        c.closePath();c.fill();
      }
      c.save();c.translate(x,y);c.scale(-side,1);
      for(var i=0;i<3;i++){
        c.save();c.translate((i-1)*25,i===1?8:0);c.scale(i===1?1.2:.73,i===1?1.2:.73);
        oval(c,-3,0,24,4,'rgba(36,28,17,.34)');
        poly('#67563f',[-16,-8,4,-10,17,-7,16,0,3,3,-16,0]);
        poly(roof,[-19,-8,-4,-24,4,-9,3,3,-17,0]);
        poly(sun,[-4,-24,18,-8,6,-6,-19,-8]);
        poly('#947957',[-4,-24,18,-8,7,-6]);
        poly(tent,[-4,-24,-7,-7,-2,-7,-4,-19,10,-7,13,-8]);
        poly('#312922',[6,-8,12,.8,2,3]);
        c.fillStyle='#412d1e';c.fillRect(-4.5,-34,1,12);
        poly(tent,[-4,-34,7,-32,-4,-29]);
        c.strokeStyle='rgba(59,39,19,.75)';c.lineWidth=.7;
        for(var p=-1;p<=1;p+=2){c.beginPath();c.moveTo(p*17,-8);c.lineTo(p*23,3);c.stroke();}
        c.restore();
      }
      for(i=0;i<16;i++){
        var xx=-47+i*6, yy=13+Math.sin(i*.4)*3;
        if(i>6&&i<11)continue;
        c.fillStyle='#463828';c.fillRect(xx,yy-7,2,10);
        c.fillStyle='#a08358';c.fillRect(xx,yy-7,.8,9);
        if(i!==6&&i!==15){c.fillStyle='#594631';c.fillRect(xx,yy-4,6,1.8);}
      }
      c.restore();
    }
    // 전장 전체의 바닥을 하나의 높이·재질 그림으로 만든다. 양 진영으로 이어지는 흙길과
    // 양옆의 단차는 같은 좌표에서 평가해 발밑의 풀과 바위가 길 위로 번지지 않게 한다.
    function* buildFloor() {
      var F=K.floor, height=H-F.horizon, seed=R.course[0]+121;
      var soil=document.createElement('canvas'), rockFace=rgb(P.rock), light=rgb(P.light);
      var loam=rgb(P.earth), grass=rgb(P.grass), dark=rgb(P.dark);
      var sand=terr==='desert', ice=terr==='ice', cold=ice||terr==='snow';
      var zone=F.zone[terr], ridge=sand? .25:cold? .62:terr==='mountain'?1:.73;
      function sat(x){return Math.max(0,Math.min(x,1));}
      function road(u,d,warp) {
        var y=d+(warp-.5)*.115+Math.sin(u*7+seed)*.024, dist=1;
        for(var k=0;k<F.tracks.length;k++)dist=Math.min(dist,Math.abs(y-F.tracks[k]));
        var bend=Math.abs(u-.5)-.21-.055*Math.sin(d*6+seed);
        return Math.min(dist,Math.abs(bend)*2.8);
      }
      soil.width=F.width;soil.height=Math.round(F.width*height/W);
      var s=soil.getContext('2d'), im=s.createImageData(soil.width,soil.height);
      var broad={},middle={},fine={};
      for(var y=0;y<soil.height;y++){
        yield;
        var d=y/soil.height, perspective=.62+d*.58;
        for(var x=0;x<soil.width;x++){
          var u=x/soil.width, warp=noise(u*8,d*6,seed,broad);
          var patch=noise(21*u+warp,18*d,seed+9,middle), grit=noise(86*u,74*d,seed+58,fine);
          var dist=road(u,d,warp), trail=sat(1-dist/(F.trackWidth*perspective+patch*.025));
          var cut=Math.abs(u-.5)*W-W*.5+F.ridgeWidth*(.28+.62*d+.32*Math.sin(7*d+3*u+seed)+.6*(warp-.46));
          var edge=sat((cut+32)/47), ledge=sat(1-Math.abs(cut+6*(patch-.5))/16)*ridge;
          var grain=rnd(y*soil.width+x);
          var glade=warp*.7+patch*.3;
          var sun=.99+(glade-.48)*F.relief+(grit-.5)*.115+(grain-.5)*.092;
          var ruts=sat(1-Math.abs(dist-.014*perspective)*540)*(.12+.27*patch);
          var green=sand||cold? .06:sat(.79+.65*(glade-.5)-trail*.83);
          var glint=trail*.59+sat(glade-.51)*.55;
          if(cold)glint=.74-.28*trail+glade*.13;
          if(sand)glint=.54+.15*Math.sin(d*19+u*14+warp*3);
          sun-=ruts*(sand? .12:.25)+edge*F.shade;
          sun+=ledge*(cut>0? .28:-.35)+ledge*(grit-.5)*.86;
          var idx=(y*soil.width+x)*4;
          for(var j=0;j<3;j++) {
            var color=mix(mix(loam[j],grass[j],green),light[j],glint);
            im.data[idx+j]=mix(color,rockFace[j],ledge)*sun;
          }
          im.data[idx+3]=255*sat(d*height/F.fade)*(F.opacity-.15*(1-d));
        }
      }
      s.putImageData(im,0,0);
      var result=document.createElement('canvas');result.width=W*K.resolution;result.height=height*K.resolution;
      var c=result.getContext('2d');c.scale(K.resolution,K.resolution);c.drawImage(soil,0,0,W,height);
      // 가까운 곳의 잔풀과 돌은 탐험 지도에서 쓰는 같은 지역 그림을 재사용한다.
      for(var i=0;i<F.grain;i++){
        if(i%128===0)yield;
        var a=seed+i*13, xx=rnd(a)*W, dd=rnd(a+1), yy=dd*height;
        var onRoad=road(xx/W,dd,noise(xx/W*8,dd*6,seed))<F.trackWidth;
        var blade=!cold&&!sand&&!onRoad&&rnd(a+2)<R.tufts*.63;
        var length=(.3+dd)*(1+rnd(a+3)*3);
        c.strokeStyle=rgba(i%3?P.light:P.dark,Math.min(.46,dd*2)*(.2+.63*rnd(a+4)));
        c.lineWidth=.3+dd*.6;c.beginPath();c.moveTo(xx,yy);
        if(blade)c.lineTo(xx+length*.39,yy-length);
        else c.lineTo(xx+length*(sand?2:1),yy+length*(onRoad? .15:-.20));
        c.stroke();
      }
      for(var n=0;n<F.clusters;n++) {
        yield;
        var h=n*61+seed, du=rnd(h), dep=.07+rnd(h+1)*.93;
        if(road(du,dep,noise(du*8,dep*6,seed))<F.trackWidth)continue;
        var ww=mix(F.rockSize[0],F.rockSize[1],rnd(h+2))*(.53+dep)*1.65;
        var leaf=!cold&&rnd(h+3)<R.tufts*.74;
        if(sand&&rnd(h+6)<.76)continue;
        if(!G.BiomeArt)continue;
        var im1=G.BiomeArt.picture('detail-'+(leaf?'tuft':'stonelet')+'-'+zone+'-'+n%7+'-0');
        var hh=ww*im1.height/im1.width;
        c.globalAlpha=.54+dep*.36;c.drawImage(im1,du*W-ww*.5,dep*height-hh,ww,hh);
      }
      c.globalAlpha=1;
      for(var side=-1;side<=1;side+=2) {
        // 양옆 지형을 감싸는 바위턱과 숲. 가운데 인원과 이동 경로는 비운다.
        for(var j=0;j<F.fringe;j++){
          yield;
          var a=seed+73*j+side,dep=(j+rnd(a))/F.fringe;
          var x=(side<0?0:W)-side*(rnd(a+1)*.68*F.ridgeWidth-15),y=dep*height;
          var wide=(18+rnd(a+2)*39)*(.5+dep);
          if(ice&&rnd(a+5)<.66)continue;
          if(sand&&rnd(a+3)<.8)continue;
          if(G.BiomeArt){
            var stamp=G.BiomeArt.picture('detail-stonelet-'+zone+'-'+j%7+'-0');
            var h=wide*stamp.height/stamp.width;
            c.drawImage(stamp,x-wide*.5,y-h*.88,wide,h);
          }
        }
        if(terr==='steppe'||terr==='grass'||terr==='mountain'||sand)camp(c,side<0?55:W-55,51,side);
        if(!ice && !sand)for(var m=0;m<F.canopy*R.trees;m++){
          yield;
          var v=seed+m*31+side*177,t=(m+rnd(v))/(F.canopy*R.trees);
          var tree={x:(side<0?0:W)-side*(rnd(v+1)*52-10),y:t*height+26,
            h:K.woods.height*R.treeHeight*(.62+.73*t+.27*rnd(v+2)),seed:v,
            kind:R.tree==='mixed'?(m%2?'fir':'oak'):R.tree==='tropical'&&m%3===0?'palm':R.tree};
          treeSprite(tree);
          oval(c,tree.x,tree.y,tree.h*.51,tree.h*.17,rgba(P.dark,.23));
          c.drawImage(tree.canvas,tree.left,tree.top,tree.width,tree.height);
        }
      }
      return result;
    }
    // 그림을 읽는 동안 바닥을 나눠 만들고 완성한 뒤에만 보여 준다.
    // 도감과 단독 그리기는 같은 계산을 한 번에 끝낸다.
    var floorJob = null;
    function advanceFloor(deadline) {
      if (floor) return true;
      if (!floorJob) floorJob = buildFloor();
      do {
        var next = floorJob.next();
        if (next.done) { floor = next.value; floorJob = null; return true; }
      } while (!deadline || performance.now() < deadline);
      return false;
    }
    async function prepare(active) {
      while (active()) {
        if (advanceFloor(performance.now() + G.FX.landwar.render.floorBudgetMs)) return true;
        await new Promise(function (resolve) { setTimeout(resolve, 0); });
      }
      floorJob = null;
      return false;
    }
    function course(k) {
      var points = R.course, f = Math.max(0, Math.min(1, k)) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(f)), u = f - i;
      var a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
      if (R.hill === 'ice') return mix(b, c, u);
      return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    }
    function path() {
      var S = K.stream, y0 = top(), y1 = H + S.foregroundBleed, pts = [];
      for (var i = 0; i <= S.segments; i++) {
        var k = i / S.segments, py = mix(y0, y1, k), depth = Math.max(0, Math.min(1, (py - y0) / (H - y0)));
        pts.push({x: W / 2 + course(depth), y: py,
          w: mix(S.width[0], S.width[1], Math.pow(depth, .8)) * R.width * (.94 + .06 * Math.sin(depth * 15))});
      }
      return pts;
    }
    function at(pts, k) {
      var f = Math.max(0, Math.min(.99999, k)) * (pts.length - 1), i = Math.floor(f), a = pts[i], b = pts[i + 1];
      return {x: mix(a.x, b.x, f - i), y: mix(a.y, b.y, f - i), w: mix(a.w, b.w, f - i)};
    }
    function stream(c) {
      var S = K.stream, pts = path(), y0 = pts[0].y, y1 = pts[pts.length - 1].y;
      // 칸마다 자르지 않고 먼 땅에서 화면 밖까지 이어지는 물길을 한 번만 그린다.
      var patch = document.createElement('canvas'), scale = K.resolution, bank = S.bank * R.bank;
      var left = Math.floor(Math.min.apply(null, pts.map(function (p) { return p.x - p.w / 2; })) - bank * 2);
      var right = Math.ceil(Math.max.apply(null, pts.map(function (p) { return p.x + p.w / 2; })) + bank * 2);
      patch.width = Math.ceil((right - left) * scale); patch.height = Math.ceil((y1 - y0) * scale);
      var b = patch.getContext('2d'); b.scale(scale, scale); b.translate(-left, -y0);
      // 물과 둑을 픽셀 재질로 함께 만든다. 가장자리·깊이·작은 굴절이 서로 다른 크기의 난류를 쓴다.
      var surface = document.createElement('canvas'); surface.width = patch.width; surface.height = patch.height;
      var sc = surface.getContext('2d'), im = sc.createImageData(surface.width, surface.height);
      var water = rgb(P.water), shallow = rgb(P.shallow), earth = rgb(P.earth), grass = rgb(P.grass);
      var fresh=G.FX.terrainWorld.fresh;
      var broad={},detail={};
      for(var ch=0;ch<3;ch++){
        water[ch]=mix(water[ch],fresh.channel[ch]*255,.68);
        shallow[ch]=mix(shallow[ch],fresh.shelf[ch]*255,.61);
      }
      for (var py = 0; py < surface.height; py++) {
        var yy = y0 + py / scale, center = at(pts, py / surface.height);
        for (var px = 0; px < surface.width; px++) {
          var xx = left + px / scale, sd = xx < center.x ? -1 : 1;
          var n = noise(xx / 9, yy / 7, 3, broad), fine = noise(xx / 1.4, yy / 1.2, 97, detail);
          var edge = Math.abs(xx - center.x) - center.w * .5 + (n - .5) * 4;
          var alpha = Math.max(0, Math.min(1, 1 - edge / bank)), col, light = .8 + n * .26 + (fine - .5) * .26;
          if (edge < 0) {
            var depth = Math.min(1, -edge / (center.w * .35)), reflection = Math.pow(Math.max(0, Math.sin(yy * 2.3 + n * 8 + xx * .22)), 8) * .16;
            col = water.map(function (v, j) { return mix(shallow[j], v, depth) + reflection * 110; });
            // 왼쪽 둑의 그림자와 얕은 물에 비치는 모래·자갈.
            if (sd < 0 && edge > -3) light *= .62;
            light += (1 - depth) * (fine - .5) * .5;
          } else {
            var blend = Math.min(1, edge / bank);
            col = earth.map(function (v, j) { return mix(v, grass[j], blend); });
            if (R.snow > .5) col = col.map(function (v, j) { return mix(v, rgb(P.light)[j], R.snow * (.4 + n * .4)); });
            light *= edge < 2 ? .6 : 1;
            alpha *= .7 + n * .3;
          }
          var off = (py * surface.width + px) * 4;
          for (var j = 0; j < 3; j++) im.data[off + j] = Math.min(255, col[j] * light);
          im.data[off + 3] = alpha * 255;
        }
      }
      sc.putImageData(im, 0, 0); b.drawImage(surface, left, y0, patch.width / scale, patch.height / scale);
      // 얕은 물가의 돌도 고정 난수로 배치하고 젖은 아랫면에 그림자를 둔다.
      for (var i = 0; i < S.stones; i++) {
        var k = .08 + rnd(i + 53) * .9, p0 = at(pts, k), side = i % 2 ? -1 : 1;
        rock(b, p0.x + side * (p0.w * .5 + rnd(i + 12) * bank * .65), p0.y, 1.8 + rnd(i + 31) * p0.w * .14, P, i);
      }
      b.save(); fade(b, y0, y1, left, patch.width / scale); b.restore();
      c.drawImage(patch, left, y0, patch.width / scale, patch.height / scale);
      streams.push({pts: pts, lane: 0});
      if (!flowingTexture) flowingTexture = currentTexture(K, P);
    }
    function hill(c, ln, y, side) {
      var x = side === 'me' ? 280 : W - 280, w = K.hill.width, h = K.hill.height * R.hillHeight, seed = ln * 171 + x;
      var base = Math.max(y + 10, R.groundY + 16);
      function ridge(u) {
        var shape = R.hill === 'dune' ? .9 : R.hill === 'scree' || R.hill === 'ice' ? .55 : .7;
        var rough = R.hill === 'scree' || R.hill === 'ice' ? .18 * Math.sin(u * 19 + ln) : .07 * Math.sin(u * 5 + ln);
        return base - h * Math.pow(Math.max(0, 1 - u * u), shape) * (1 + rough);
      }
      var shadow = c.createRadialGradient(x, base + 4, 4, x, base + 4, w);
      shadow.addColorStop(0, 'rgba(29,31,20,.24)'); shadow.addColorStop(1, 'rgba(29,31,20,0)'); oval(c, x + 10, base + 5, w * 1.12, h * .55, shadow);
      c.save(); c.beginPath(); c.moveTo(x - w, base);
      for (var i = 0; i <= 80; i++) { var u = i / 40 - 1; c.lineTo(x + u * w, ridge(u)); }
      c.quadraticCurveTo(x + w * .75, base + 17, x, base + 15); c.quadraticCurveTo(x - w * .75, base + 12, x - w, base); c.closePath(); c.clip();
      // 지면으로 번지는 흙·풀의 재질. 아래·옆은 부드럽게 섞고 능선은 작은 풀 결로 끊는다.
      var surface = document.createElement('canvas'), scale = K.resolution, sy = base - h * 1.3;
      surface.width = w * 2 * scale; surface.height = Math.ceil(h * 2 * scale);
      var sc = surface.getContext('2d'), im = sc.createImageData(surface.width, surface.height);
      var light = rgb(P.light), soil = rgb(P.earth), grass = rgb(P.grass);
      var crests = new Float64Array(surface.width), broad = {}, detail = {};
      for (var py = 0; py < surface.height; py++) for (var px = 0; px < surface.width; px++) {
        var xx = x - w + px / scale, yy = sy + py / scale, u0 = (xx - x) / w;
        if (py === 0) crests[px] = ridge(u0);
        var crest = crests[px], down = (yy - crest) / Math.max(1, base + 15 - crest);
        var n = noise(xx / 23, yy / 12, seed, broad), fine = noise(xx / 3 + n, yy / 1.3 + u0, 43, detail);
        var alpha = Math.max(0, Math.min(1, (yy - crest + (n - .5) * 3) * .5)) * Math.max(0, Math.min(1, (1 - down) * 3));
        alpha *= Math.max(0, Math.min(1, (1 - Math.abs(u0)) * 8));
        var shade = .86 + n * .16 + (fine - .5) * (R.hill === 'dune' ? .06 : R.hill === 'scree' ? .22 : .14), at0 = (py * surface.width + px) * 4;
        if (R.hill === 'dune') shade += Math.sin(xx * .12 + yy * .9 + n) * .035;
        if (R.hill === 'ice') shade += Math.pow(Math.max(0, Math.sin(xx * .08 + yy * .6 + n * 3)), 16) * .24;
        for (var j = 0; j < 3; j++) im.data[at0 + j] = mix(mix(light[j], grass[j], Math.min(1, down * 2.8)), soil[j], Math.max(0, down - .35) * .7) * shade;
        im.data[at0 + 3] = alpha * (181 - 58 * Math.max(0, down));
      }
      sc.putImageData(im, 0, 0); c.drawImage(surface, x - w, sy, w * 2, surface.height / scale);
      // 비탈의 골은 굴곡을 따라 내려오고 가장자리는 땅에 스며든다.
      for (i = 0; i < 34; i++) {
        var u0 = rnd(seed + i) * 1.9 - .95, xx = x + u0 * w, yy = ridge(u0) + 3 + rnd(i + 73) * 17;
        c.strokeStyle = rgba(i % 3 ? P.dark : P.light, .10); c.lineWidth = .5 + rnd(i + 9) * 2;
        c.beginPath(); c.moveTo(xx, yy); c.quadraticCurveTo(xx + 5, yy + 12, xx + 20 + rnd(i) * 15, base + 9); c.stroke();
      }
      for (i = 0; i < K.hill.tufts * R.tufts; i++) {
        var u1 = rnd(seed + i * 3) * 2 - 1, xx1 = x + u1 * w, yy1 = mix(ridge(u1), base + 12, rnd(i * 7 + seed));
        c.strokeStyle = rgba(i % 4 ? P.light : P.dark, .3); c.lineWidth = .7;
        c.beginPath(); c.moveTo(xx1, yy1); c.lineTo(xx1 - 1.5, yy1 - 2 - rnd(i + 61) * 3); c.stroke();
      }
      c.restore();
      for (i = 0; i < K.hill.stones * R.rocks; i++) {
        var u2 = rnd(seed + i * 17) * 1.8 - .9;
        rock(c, x + u2 * w, base + rnd(i + 90) * 7, 1.2 + rnd(i + 60) * 3.3, P, i);
      }
    }
    function treeSprite(tree) {
      var h = tree.h, seed = tree.seed, kind = tree.kind, scale = K.resolution;
      var canvas = document.createElement('canvas'), size = h * 2, height = h * 1.5;
      canvas.width = Math.ceil(size * scale); canvas.height = Math.ceil(height * scale);
      var c = canvas.getContext('2d'); c.scale(scale, scale); c.translate(h, h * 1.35);
      var trunk = c.createLinearGradient(-3, 0, 4, 0);
      trunk.addColorStop(0, P.rock); trunk.addColorStop(.4, P.earth); trunk.addColorStop(1, P.dark);
      c.strokeStyle = trunk; c.lineCap = 'round'; c.lineWidth = h * .055;
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-h * .04, -h * .3, h * .07, -h * .6, h * .025, -h); c.stroke();
      var pine = kind === 'fir' || kind === 'spruce';
      // 가지도 잎 아래까지 이어 그려 나무 전체와 함께 휘게 한다.
      for (var b = 0; kind!=='palm' && b < 8; b++) {
        var side = b % 2 ? -1 : 1, k = b / 8, by = -h * ((pine? .21:.42) + k * .41 + rnd(seed+b+18)*.08);
        c.lineWidth = h * (.021 - k * .015); c.beginPath(); c.moveTo(0, by);
        c.quadraticCurveTo(side * h * .15, by - h * .08, side * h * (pine ? .32 * (1 - k) : .2 + rnd(seed + b) * .16), by - h * .18); c.stroke();
      }
      if (kind === 'palm') {
        for (var f = 0; f < 9; f++) {
          var angle = f / 8 * Math.PI + .15, dir = f < 4 ? -1 : 1;
          var endX = Math.cos(angle) * h * .55, endY = -h + Math.sin(angle) * h * .2;
          c.strokeStyle = P.leaf; c.lineWidth = 1.4; c.beginPath(); c.moveTo(h * .025, -h);
          c.quadraticCurveTo(endX * .55, -h * 1.25, endX, endY); c.stroke();
          for (var leaf = 1; leaf < 10; leaf++) {
            var t = leaf / 10, lx = endX * t, ly = -h + (-h * .5 * t * (1 - t)) + (endY + h) * t;
            c.strokeStyle = leaf % 3 ? P.leaf : P.grass; c.lineWidth = 1;
            c.beginPath(); c.moveTo(lx, ly); c.quadraticCurveTo(lx + dir * 4, ly + h * .07, lx + dir * 2, ly + h * (.12 - t * .06)); c.stroke();
          }
        }
      } else if (kind !== 'bare') {
        var count = kind === 'dwarf' || kind === 'scrub' ? K.woods.foliage * .55 : K.woods.foliage;
        for (var j = 0; j < count; j++) {
          var k = j / count, a = j * 2.4, r = h * (.1 + rnd(seed + j * 7) * .12), fx, fy;
          if (pine) { fy = -h * (.26 + k * .79); fx = Math.sin(a) * h * .36 * (1 - k); r *= .87 - k * .4; }
          else if (kind === 'acacia') { fx = Math.cos(a) * h * .5 * Math.sqrt(k); fy = -h * .82 + Math.sin(a) * h * .09; r *= 1.05; }
          else if (kind === 'dwarf' || kind === 'scrub') { fx = Math.cos(a) * h * .44 * Math.sqrt(k); fy = -h * .52 + Math.sin(a) * h * .3; r *= .8; }
          else { fx = Math.cos(a) * h * .33 * Math.sqrt(k); fy = -h * .76 + Math.sin(a) * h * .25 * Math.sqrt(k); }
          c.drawImage(foliage(K, P, j % 3), fx - r * 1.15, fy - r * .9, r * 2.3, r * 1.8);
          if (R.snow > .4 && j % 3 === 0) {
            var snow = {leaf: P.light, light: '#f4f7f3', dark: P.shallow};
            c.drawImage(foliage(K, snow, j % 3), fx - r, fy - r * .7, r * 1.7, r * .5);
          }
        }
      }
      if (kind === 'tropical') {
        c.strokeStyle = rgba(P.dark, .65); c.lineWidth = .8;
        for (var v = 0; v < 3; v++) { var vx = (rnd(seed + v) - .5) * h * .5; c.beginPath(); c.moveTo(vx, -h * .7); c.bezierCurveTo(vx - 4, -h * .5, vx + 4, -h * .4, vx, -h * .2); c.stroke(); }
      }
      tree.canvas = canvas; tree.left = tree.x - h; tree.top = tree.y - h * 1.35;
      tree.width = size; tree.height = height;
    }
    function woods(c, ln, y) {
      y = Math.max(y, R.groundY + 17);
      [-1, 1].forEach(function (side) {
        var center = side < 0 ? 164 : W - 164, count = Math.max(2, Math.round(K.woods.trees * R.trees));
        for (var i = 0; i < count; i++) {
          var seed = ln * 171 + i * 19 + (side + 1) * 43;
          // 앞뒤 두 줄의 불규칙한 숲 가장자리로 배치한다.
          var kind = R.tree === 'mixed' ? (i % 3 === 0 ? 'fir' : 'oak') : R.tree === 'tropical' && i % 3 === 0 ? 'palm' : R.tree;
          var tree = {x: center - K.woods.spread + (i + .2 + rnd(seed) * .55) / count * K.woods.spread * 2,
            y: y-22+Math.sin(i*1.76)*13+rnd(seed+1)*16,
            h: K.woods.height * R.treeHeight * (.72 + rnd(seed + 2) * .45), seed: seed, kind: kind};
          oval(c, tree.x + 8, tree.y + 2, tree.h * .52, tree.h * .11, rgba(P.dark, .17));
          treeSprite(tree); trees.push(tree);
          for (var g2 = 0; g2 < 7; g2++) {
            c.strokeStyle = rgba(P.grass, .55); c.lineWidth = .8; c.beginPath();
            var gx = tree.x + (rnd(seed + g2) - .5) * tree.h;
            c.moveTo(gx, tree.y + 2); c.lineTo(gx + 2, tree.y - 2 - rnd(g2 + seed + 21) * 5); c.stroke();
          }
        }
      });
      trees.sort(function (a, b) { return a.y - b.y; });
    }
    function wavingTree(c, tree, t) {
      var Kt = K.woods, h = tree.h, seed = tree.seed;
      var wind = Math.sin(t * Kt.windRate + tree.x * .009) * .7 + Math.sin(t * Kt.gustRate + seed * .03) * .3;
      var bend = wind * Kt.sway * R.wind * (h / Kt.height);
      // 뿌리의 변위는 0으로 두고 줄기·가지·잎을 위로 갈수록 크게 휜다.
      var strips = Kt.bendStrips, sh = tree.canvas.height / strips, dh = tree.height / strips;
      for (var n = 0; n < strips; n++) {
        var yy = tree.top + n * dh, reach = Math.max(0, Math.min(1, ((tree.y - yy) / h - .12) / .88));
        var shift = bend * reach * reach + Math.sin(t * Kt.windRate * 1.8 + seed) * reach * reach * .35;
        c.drawImage(tree.canvas, 0, n * sh, tree.canvas.width, Math.min(sh + 1, tree.canvas.height - n * sh),
          tree.left + shift, yy, tree.width, Math.min(dh + 1 / K.resolution, tree.height - n * dh));
      }
    }
    function build(feats, sides, lanes) {
      layer = document.createElement('canvas'); layer.width = W * K.resolution; layer.height = H * K.resolution;
      var c = layer.getContext('2d'); c.scale(K.resolution, K.resolution); streams = []; trees = [];
      feats.forEach(function (f, ln) { if (f === 'hill') hill(c, ln, lanes[ln], sides[ln]); else if (f === 'woods') woods(c, ln, lanes[ln]); });
      if (feats.indexOf('stream') >= 0) stream(c);
    }
    function flowing(c, s, t) {
      var S = K.stream, pts = s.pts;
      c.save(); c.beginPath(); c.rect(0, Math.max(K.groundY, R.groundY), W, H - Math.max(K.groundY, R.groundY)); c.clip();
      c.save(); ribbon(c, pts, 0); c.clip(); c.lineCap = 'round';
      // 수면 전체의 명암을 물길을 따라 흘려 보내 물 자체가 움직이게 한다.
      var N = K.textureSize, period = N * 2;
      for (var row = 0; row < pts.length - 1; row++) {
        var p0 = pts[row], q0 = pts[row + 1], yy0 = p0.y, dy0 = q0.y - p0.y;
        var age0 = row / (pts.length - 1), edge0 = Math.min(1, age0 / S.headFade);
        var sy0 = ((yy0 * 1.3 - t * S.textureSpeed * R.flow) % period + period) % period;
        c.globalAlpha = edge0 * S.textureOpacity;
        c.drawImage(flowingTexture, 0, sy0, N, dy0 * 1.3 + 1, p0.x - p0.w * .5, yy0, p0.w, dy0 + .6);
      }
      c.globalAlpha = 1;
      for (var i = 0; i < S.ripples; i++) {
        var k = (rnd(i * 7 + s.lane * 61) + t * S.flowSpeed * R.flow * (.7 + rnd(i + 19) * .6)) % 1;
        var p = at(pts, k), edge = Math.min(1, k / S.headFade), off = Math.sin(i * 2.3) * p.w * .36;
        var x = p.x + off, len = 1.2 + rnd(i + 42) * p.w * .18;
        c.strokeStyle = rgba(i % 3 ? P.light : P.dark, edge * (.20 + .28 * Math.pow(.5 + .5 * Math.sin(t * 2.5 + i), 2)));
        c.lineWidth = .6 + rnd(i + 16) * .65;
        var tail = at(pts, Math.max(0, k - .035));
        c.beginPath();
        if (i % 3 === 0) { c.moveTo(tail.x + off, tail.y); c.quadraticCurveTo(x + len, p.y - 2, x, p.y + 2); }
        else { c.moveTo(x - len, p.y); c.quadraticCurveTo(x, p.y - 1.3, x + len, p.y + .4); }
        c.stroke();
      }
      // 돌에 부딪힌 흰 물살과 아래로 퍼지는 작은 잔물결.
      for (i = 0; i < S.foam; i++) {
        var k0 = .2 + rnd(i * 17 + s.lane * 41) * .6, p0 = at(pts, k0), side = i % 2 ? -1 : 1;
        var age = (t * .65 * R.flow + rnd(i + 23)) % 1, yy = p0.y + age * 10;
        c.strokeStyle = rgba(P.light, (1 - age) * .48); c.lineWidth = .8;
        c.beginPath(); c.ellipse(p0.x + side * p0.w * .4, yy, 1.5 + age * 4, .6 + age * 1.2, .2, .1, Math.PI); c.stroke();
      }
      c.restore();
      for (i = 0; i < S.reeds * R.reeds; i++) {
        var p1 = at(pts, .13 + rnd(i * 3 + s.lane * 127) * .72), sd = i % 2 ? -1 : 1;
        var gx = p1.x + sd * (p1.w * .5 + 4 + rnd(i + 72) * S.bank * R.bank), h = 3 + rnd(i + 31) * 10;
        var wind = Math.sin(t * K.woods.windRate + gx * .06) * h * .20 * R.wind;
        c.strokeStyle = rgba(i % 4 ? P.grass : P.light, .8); c.lineWidth = .8;
        c.beginPath(); c.moveTo(gx, p1.y + 2); c.quadraticCurveTo(gx + sd * 2, p1.y - h * .6, gx + sd * 3 + wind, p1.y - h); c.stroke();
        if (i % 5 === 0) { c.strokeStyle = rgba(P.earth, .8); c.lineWidth = 1.7; c.beginPath(); c.moveTo(gx + sd * 3 + wind, p1.y - h); c.lineTo(gx + sd * 3 + wind, p1.y - h - 2.5); c.stroke(); }
      }
      c.restore();
    }
    function fixed(c, feats, sides, lanes) {
      var key = feats.join(',') + sides.join(',') + lanes.join(',');
      if (!layer || key !== signature) { signature = key; build(feats, sides, lanes); }
      c.drawImage(layer, 0, 0, W, H);
    }
    function motion(c, t) {
      streams.forEach(function (s) { flowing(c, s, t); });
      trees.forEach(function (tree) { wavingTree(c, tree, t); });
    }
    return {
      top: top,
      prepare: prepare,
      background: function (c, img) {
        if (img !== sourceArt) buildBackdrop(img);
        var b = K.floor.frameBleed;
        c.drawImage(backdrop, -b, -b, W + b * 2, H + b * 2);
      },
      ground: function (c) {
        if (!floor) advanceFloor();
        c.drawImage(floor, 0, K.floor.horizon, W, H - K.floor.horizon);
      },
      wetAt: function (x, y) {
        if (!streams.length || y < top()) return false;
        var p = at(streams[0].pts, (y - top()) / (H + K.stream.foregroundBleed - top()));
        return Math.abs(x - p.x) < p.w / 2;
      },
      // 전장 전용 배경에 바닥과 고정 지형을 옮긴 뒤 큰 중간 그림 두 장은 놓는다.
      // 물길 판정과 흔들리는 나무에 쓰는 자료는 남겨 둔다.
      compose: function (c, feats, sides, lanes, floorAlpha, fieldAlpha) {
        c.save();
        c.globalAlpha = floorAlpha; this.ground(c);
        c.globalAlpha = fieldAlpha; fixed(c, feats, sides, lanes);
        c.restore();
        floor = layer = null;
      },
      motion: motion,
      draw: function (c, feats, sides, lanes, t) {
        c.save(); fixed(c, feats, sides, lanes); motion(c, t); c.restore();
      }
    };
  };
})(window.G = window.G || {});
