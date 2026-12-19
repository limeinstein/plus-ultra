/* 탐험 지도에서만 쓰는 동선과 물 위의 움직임. 발자국, 발견 좌표와 항해 시간은 건드리지 않는다. */
(function (G) {
  'use strict';
  var W = G.WildlifeMap = {}, tiles = {}, cache = new WeakMap();
  function sheet(file, ids) {
    ids.split(' ').forEach(function (id, i) { tiles[id] = ['animal-tracking/' + file, i]; });
  }
  sheet('reel-fish', 'f_bluefin f_swordfish f_sturgeon f_flying f_sunfish f_marlin f_puffer f_oarfish f_seadragon coelacanth shiri piranha angelfish clownfish bluetang lionfish');
  sheet('reel-marine', 'narwhal humpback whale dolphin sealion walrus baikalseal seaotter dugong manatee boto electriceel lobster manta jellyfish f_giantsquid');
  tiles.pufferfish = tiles.f_puffer;
  tiles.angelfish = ['animal-tracking/animals-11', 0];
  tiles.sailfish = ['animal-tracking/animals-10', 11];

  // Blender에서 3프레임마다 기록한 화면 좌표, 몸집과 이동 거리 사이를 보간한다.
  function sample(track, t, column) {
    var f = Math.max(0, Math.min(1, t)) * (track.length - 1), i = Math.min(track.length - 2, Math.floor(f));
    return G.U.lerp(track[i][column], track[i+1][column], f-i);
  }
  W.travel = function (name, t) {
    var a = G.FAUNA_PATHS[name];
    return sample(a, t, 3) / a[a.length-1][3];
  };
  W.depth = function (name, t) {
    var a = G.FAUNA_PATHS[name];
    return (sample(a,t,2) - a[0][2]) / (a[a.length-1][2] - a[0][2]);
  };
  W.height = function (name, t) {
    var a = G.FAUNA_PATHS[name];
    return (a[0][1] - sample(a,t,1)) / sample(a,t,2);
  };
  W.swimmer = function (d) {
    var cell = tiles[d.id];
    if (!cell) return null;
    var im = G.Img.get(cell[0]);
    if (!im) { G.Img.want(cell[0]); return null; }
    var row = cache.get(im);
    if (!row) { row = []; cache.set(im, row); }
    var slot = cell[1];
    if (row[slot]) return row[slot];
    var cv = document.createElement('canvas'), w = im.width/4, h = im.height/4;
    cv.width = cv.height = G.FX.animalTracking.spritePixels;
    cv.getContext('2d').drawImage(im, slot%4*w, Math.floor(slot/4)*h, w,h, 0,0,cv.width,cv.height);
    return row[slot] = { image: cv, bottom: .87, dir: 1 };
  };

  // 앞으로 솟을 때와 다시 잠길 때 물보라가 생기는 위치는 물 위에 남는다.
  W.surface = function (ctx, d, opt, age, size, waterPoint, heading, young) {
    var c = G.FX.animalMotion.sea.surface, splash = G.WaterSplash;
    var jump = /^(dolphin|boto|ds_803|ds_806|ds_202)$/.test(d.id);
    var blow = !young && /^(humpback|whale|ds_801|ds_802)$/.test(d.id);
    var t = age / c.duration, f = (t-c.start)/(c.end-c.start);
    var u = Math.max(0, Math.min(1, f)), angle = Math.PI*u;
    var height = jump ? Math.sin(angle)*Math.sin(angle) : G.U.smooth(0,.46,u)*(1-G.U.smooth(.53,1,u));
    var opacity = opt.alpha, q = waterPoint(Math.min(1,t)), radius = size*c.ring;
    if (!q) return;
    var wet = c.dive * (1-height);
    opt.alpha *= 1-wet;
    opt.waterTint = Math.max(opt.waterTint*(1-height), wet);
    opt.lean -= Math.sin(2*angle)*(jump ? c.roll : c.crest);
    opt.lift += size*(jump ? c.leap : c.crest)*height;
    ctx.save();
    ctx.globalAlpha *= opacity;
    if (height > 0) {
      ctx.save(); ctx.translate(q[0],q[1]); ctx.rotate(heading);
      ctx.fillStyle = c.shadow; ctx.globalAlpha *= c.shade*height;
      ctx.beginPath(); ctx.ellipse(0,0,radius*.77,radius*.19,0,0,2*Math.PI); ctx.fill();
      ctx.restore();
    }
    if (splash) {
      for (var i=0; i<2; i++) {
        var at = i ? c.end : c.start, time = age-at*c.duration;
        if (time<0 || time>c.sprayTime) continue;
        var pos = waterPoint(at), type=i?'dive':'emerge';
        if (!pos) continue;
        splash.ripple(ctx,pos[0],pos[1],radius,time/c.sprayTime,heading);
        if (splash.status(type)==='none') splash.preload([type]);
        splash.draw(ctx,{style:type, t:time, life:c.sprayTime, size:size*c.foam, angle:heading},pos[0],pos[1]);
      }
    }
    if (blow) {
      var breath=(age-c.duration*c.plume)/c.sprayTime;
      if (breath>0 && breath<1) {
        var x=q[0]+Math.cos(heading)*size*.17, y=q[1]-opt.lift-size*.05;
        ctx.fillStyle=ctx.strokeStyle=c.breath;
        ctx.globalAlpha *= Math.sin(Math.PI*breath);
        ctx.save(); ctx.globalAlpha*=.28;ctx.lineCap='round';
        for (var k=-2;k<=2;k++) {
          var high=size*c.spray*Math.sin(Math.PI*breath*.76);
          ctx.lineWidth=size*(.018+.008*Math.abs(k));
          ctx.beginPath();ctx.moveTo(x,y);
          ctx.quadraticCurveTo(x,y-high*.83,x+k*high*.14,y-high*(1-.08*Math.abs(k)));
          ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha*=.68;
        for (var j=0; j<c.droplets; j++) {
          var v=breath*(.66+.34*Math.sin(j*5)), dx=Math.sin(j*17)*v*v*size*.36;
          var dy=size*c.spray*v*(2-1.2*v);
          ctx.beginPath();ctx.arc(x+dx,y-dy,size*(.009+.014*v),0,2*Math.PI);ctx.fill();
        }
      }
    }
    ctx.restore();
  };
})(window.G = window.G || {});
