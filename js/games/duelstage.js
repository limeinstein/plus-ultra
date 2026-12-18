/* 일기토 무대. 시간과 전투원의 현재 자세만 읽는다. 판정과 난수는 전투 쪽에서 맡는다. */
(function (G) {
  'use strict';
  var D = G.FX.duel, M = D.motion, A = D.arena, motion = G.DuelMotion;
  var marks = ['','경상','부상','중상'];

  function create(ctx, place, w, h) {
    var bridge = place === 'bridge', sea = place === 'deck' || bridge, room = place === 'tavern', field = place === 'land' || place === 'battle';
    var forest = place === 'explore' || place === 'exploration';
    var focus = 0, pan = 0, zoom = 1;
    var shade = ctx.createRadialGradient(w*.5,h*.52,h*.26,w*.5,h*.52,w*.56);
    shade.addColorStop(0,'rgba(17,18,20,0)'); shade.addColorStop(.74,'rgba(24,21,19,.12)'); shade.addColorStop(1,'rgba(10,12,18,.52)');
    var light = ctx.createLinearGradient(0,0,0,h);
    light.addColorStop(0,room ? '#160b0a42':'#10284440');
    light.addColorStop(.48,room ? '#ffb36010':'#ffdea512');
    light.addColorStop(1,'#140d1760');
    function board(x) {
      var u = Math.min(1,Math.abs(x/w-.5)/A.span);
      return -h*A.sag*u*u;
    }
    function slope(x) { return (board(x+1)-board(x-1))*.5; }
    function camera(a,b,dt,enabled,t) {
      var k = 1-Math.exp(-A.ease*dt);
      var near = Math.max(0, Math.min(1,(a.x+b.x)/D.spriteSize));
      focus += (near-focus)*k;
      zoom = enabled ? A.overscan + A.push*focus : 1;
      pan += ((a.x-b.x)*A.drift-pan)*k;
      var limit = w*(zoom-1)*.5;
      pan = Math.max(-limit,Math.min(limit,pan));
      ctx.translate(w*.5-pan,h*.57);
      ctx.scale(zoom,zoom);
      if (bridge && enabled) ctx.rotate(A.sway*Math.sin(t*.94));
      ctx.translate(-w*.5,-h*.57);
    }
    function glow(x,y,r,color,alpha) {
      var g = ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color); g.addColorStop(1,'transparent');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha;
      ctx.fillStyle = g; ctx.fillRect(x-r,y-r,r*2,r*2); ctx.restore();
    }
    function backdrop(im,t) {
      ctx.save();
      // 먼 곳의 움직임을 줄이고, 갑판에서는 수평선만 완만하게 기울인다.
      ctx.translate(w*.5+(bridge?0:pan*A.depth),h*.48);
      var z = bridge?1:1-(zoom-A.overscan)*A.depth;
      ctx.scale(z,z);
      if (sea && !bridge && zoom>1) ctx.rotate(A.sway*Math.sin(t*.94));
      ctx.translate(-w*.5,-h*.48);
      G.Img.drawCover(ctx,im,0,0,w,h,.5,.5);
      ctx.fillStyle = light; ctx.fillRect(0,0,w,h);
      if (room) {
        var flame = A.lamp*(1+.2*Math.sin(t*9)+.14*Math.sin(t*17));
        glow(w*.594,h*.46,h*.45,'#ff8931',flame);
        glow(w*.594,h*.68,h*.19,'#ffad44',flame*.47);
        [.083,.431,.618,.9].forEach(function(x) { glow(w*x,h*.13,h*.16,'#ffab45',flame*.74); });
      } else if (sea) {
        glow(w*(bridge ? .64:.23),h*.24,h*.82,'#ffd192',A.sun);
        ctx.globalCompositeOperation = 'lighter';
        for (var j=0;j<A.dust;j++) {
          ctx.fillStyle = 'rgba(255,237,186,'+Math.max(0,Math.sin(j*7+t*3))*.58+')';
          ctx.fillRect(w*(bridge ? .55:.16)+j*29%236+Math.sin(t*1.5+j)*5,h*(bridge ? .53:.278)+(j*31%24),2+j%8,1);
        }
      } else {
        glow(w*(forest ? .53:.35),h*.17,h*.83,field?'#ffd396':'#fff4c5',A.sun);
      }
      ctx.restore();
      ctx.fillStyle = shade; ctx.fillRect(0,0,w,h);
    }
    function air(t,front) {
      ctx.save();
      var leaves = forest || (front && place === 'city');
      var count = front ? A.leaves : A.dust;
      for (var i=0;i<count;i++) {
        var seed = i*71+(front?23:0), speed = (front?1.6:.6)*(1+i%4*.21);
        var x = (seed*193 + t*speed*(sea?63:21))%(w+70)-35;
        var y = ((seed*31 + t*speed*(leaves?27:field?-24:-10))%(h+60)+h+60)%(h+60)-30;
        y += Math.sin(i+t*speed)*(leaves?16:5);
        if (front && !leaves && y<h*.66) continue;
        ctx.globalAlpha = (front ? .35:.55)*(.65+.35*Math.sin(i+t*2));
        if (leaves) {
          ctx.fillStyle = ['#dca555','#d7d692','#7c8639','#f5d298'][i%4];
          ctx.beginPath(); ctx.ellipse(x,y,speed*2,.35+Math.abs(Math.cos(i+t*3)),i+t,0,7); ctx.fill();
        } else {
          ctx.fillStyle = field?'#ffaf59':room?'#f6b459':'#fff3c8';
          ctx.beginPath(); ctx.arc(x,y,speed*.92,0,7); ctx.fill();
        }
      }
      ctx.restore();
    }
    // 호의 양 끝은 준비한 칼끝과 움직이는 칼끝에 붙인다. 검이 멈추면 잔광만 남는다.
    function trail(e,tip) {
      var row = G.DUEL_PATHS[e.region][e.move], p = Math.min(1,e.t/e.swing);
      var fade = 1-Math.max(0,(e.t-e.swing)/(e.life-e.swing));
      var thrust = e.move==='thrust', overhead = e.move==='bash', start = 1-fade*(thrust ? .35 : .9);
      var end = tip || e, dy = end.y-e.startY, dx = end.x-e.startX;
      var bow = (row[6][5]-(row[4][5]+row[8][5])*.5)*e.unit;
      var bend = (row[6][4]-(row[4][4]+row[8][4])*.5)*e.unit;
      function point(u) {
        // 찌르기는 직선, 내려치기는 좁고 가파른 궤적, 베기는 어깨를 축으로 넓은 호를 그린다.
        var arc = thrust ? 0 : u*(1-u)*p*e.turn;
        var span = overhead ? M.cut.drop : 1+M.cut.arc;
        return [e.startX+dx*u+arc*e.dir*(bend+Math.abs(dy))*span,e.startY+dy*u-arc*bow*(overhead?1:2)];
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      var last = point(start);
      for (var i=1;i<=15;i++) {
        var q = i/15, now = point(start+q*(1-start));
        ctx.beginPath(); ctx.moveTo(last[0],last[1]); ctx.lineTo(now[0],now[1]);
        ctx.lineWidth = (1+Math.sin(Math.PI*q)*8)*fade; ctx.strokeStyle = '#e8b96b';
        ctx.globalAlpha = .21*q*fade; ctx.stroke();
        ctx.lineWidth = M.rig.edge*q; ctx.strokeStyle = '#fff6da'; ctx.globalAlpha = fade*q*.94; ctx.stroke();
        last = now;
      }
      ctx.restore();
    }
    return { camera:camera, backdrop:backdrop, air:air, trail:trail, wet:bridge?'plank':room || sea, board:board, slope:slope };
  }

  function posture(ctx,f,t) {
    var n = motion.injury(f), cfg = M.injury, path = motion.track(f,t);
    var idle = f.pose === 'idle', k = idle ? n/3 : 1;
    var breath = idle ? Math.sin(t*cfg.breath[n]+(f.side==='en'?1.5:0)) : 0;
    var dip = idle ? cfg.sink[n] : 0, lean = idle ? cfg.stoop[n] : 0;
    if (path && f.pose !== 'contact') {
      var attack = motion.columns[f.pose] != null;
      var weight = attack ? Math.sin(Math.PI*motion.phaseTime(f)) : k;
      if (f.female && path.length > 6) {
        // 공격 중에는 어깨를 열고, 방어 중에는 칼 아래로 파고든다. 칼이 닿는 칸에는 원래 위치로 돌아온다.
        var walking = motion.moving[f.pose], g = M.gather;
        weight = Math.sin(Math.PI*motion.phaseTime(f));
        if (walking) dip -= path[2]*g.strideLift*M.rig.dip*weight;
        else {
          lean += path[6]*g.lean*weight;
          ctx.translate(-path[6]*g.slip*weight,0);
        }
      }
      // 공격할 때는 접촉 순간에 각자의 원래 칼끝과 맞춘다.
      if (!attack && !idle && !motion.moving[f.pose]) ctx.translate(path[0]*(f.female ? M.gather.sidestep*weight : M.rig.step),0);
      lean += path[3]*M.rig.lean*weight;
      dip += path[1]*M.rig.dip*weight;
    }
    lean += f.pivot || 0;
    if (f.pose==='rebound') {
      var kick = Math.sin(Math.PI*f.pt)*(1-f.pt);
      lean -= kick*M.cut.rebound;
      dip += kick*M.cut.weight;
    }
    if (f.guardSink) {
      if (f.pose==='guard') dip += f.guardSink*f.pt;
      if (f.pose==='parry' || f.pose==='guardHit') dip += f.guardSink*(1-f.pt);
    }
    ctx.transform(1,0,-lean-breath*cfg.heave[n]*.5,1-dip+breath*cfg.heave[n],0,0);
  }
  // 한 번 그려 둔 작은 붓 자국을 쓴다. 천은 스며든 자국, 가죽은 패인 결, 쇠는 반사광을 남긴다.
  var brushes = {};
  function brush(mat, move, ink, i) {
    var key = [mat,move,ink,i].join('/');
    if (brushes[key]) return brushes[key];
    var c = document.createElement('canvas');
    c.width = c.height = 112;
    var g = c.getContext('2d'), metal = mat === 'armor', pierce = move === 'thrust', blunt = move === 'bash';
    var color = metal || !ink ? '#231b17' : mat === 'leather' ? '#440e08' : '#620f09';
    var seed = 54+i*41;
    function rand() { seed = seed*16807%2147483647; return seed/2147483647; }
    g.translate(56,56);
    var w = pierce ? 13 : blunt ? 25 : 36;
    g.save();
    g.scale(w,metal ? 7 : blunt ? 21 : 14);
    var blot = g.createRadialGradient(0,0,.02,0,0,1.47);
    blot.addColorStop(0,color+'db'); blot.addColorStop(.51,color+'67'); blot.addColorStop(1,color+'00');
    g.fillStyle = blot; g.fillRect(-1.5,-1.5,3,3);
    g.restore();
    g.fillStyle = color;
    if (!metal && ink) {
      for (var j=0;j<120;j++) {
        var x = (rand()+rand()-1)*w*1.27, y = (rand()+rand()-1)*23;
        g.globalAlpha = rand()*.46;
        g.beginPath(); g.ellipse(x,y,1+rand()*4,1+rand()*2,rand(),0,Math.PI*2); g.fill();
      }
    }
    g.globalAlpha = 1;
    g.beginPath(); g.moveTo(-w,1);
    for (var u=-w+4;u<w;u+=4) g.lineTo(u,Math.sin(u*.14)+rand()*3);
    g.lineTo(w,-1);
    g.strokeStyle = metal ? '#151519' : '#24100dda'; g.lineWidth = blunt ? 4 : 6; g.stroke();
    g.translate(0,2);
    g.strokeStyle = metal ? '#e7ddbfeb' : '#cd96767a'; g.lineWidth = metal ? 2.5 : 1.5; g.stroke();
    return (brushes[key]=c);
  }
  // 전투원마다 지금 쓰는 그림 한 칸만 보관한다. 호흡과 카메라 이동은 무대에서 그대로 적용한다.
  var surfaces = new WeakMap();
  function layer(old,L) {
    var cv = old ? old.canvas : document.createElement('canvas');
    if (cv.width !== Math.ceil(L.cw)) cv.width = Math.ceil(L.cw);
    if (cv.height !== Math.ceil(L.ch)) cv.height = Math.ceil(L.ch);
    var p = old || cv.getContext('2d');
    p.globalCompositeOperation = 'source-over';
    p.clearRect(0,0,cv.width,cv.height);
    return p;
  }
  function surface(ctx,f,im,sx,sy,L,k,wet,ink,mat) {
    var n = motion.injury(f), x = -L.px*k, y = -L.py*k, w = L.cw*k, h = L.ch*k;
    var cut = G.DUEL_CHEST[f.spriteId], cfg = M.injury;
    var saved = surfaces.get(f);
    if (!saved) { saved = {}; surfaces.set(f,saved); }
    if (saved.im !== im || saved.sx !== sx || saved.sy !== sy || saved.cw !== L.cw || saved.ch !== L.ch) {
      saved.im = im; saved.sx = sx; saved.sy = sy; saved.cw = L.cw; saved.ch = L.ch;
      var shadow = saved.shadow = layer(saved.shadow,L);
      shadow.drawImage(im,-sx,-sy);
      shadow.globalCompositeOperation = 'source-atop';
      shadow.fillStyle = '#120e12'; shadow.fillRect(0,0,L.cw,L.ch);
      saved.wound = null;
    }
    ctx.save();
    if (wet==='plank') {
      ctx.beginPath(); ctx.rect(x,-4,w,9); ctx.clip();
    }
    ctx.transform(1,0,wet ? .09:-A.cast,-A.cast,0,0);
    if (wet) {
      ctx.globalAlpha = A.reflection;
      ctx.drawImage(im,sx,sy,L.cw,L.ch,x,y,w,h);
    }
    ctx.globalAlpha = A.shadow;
    ctx.drawImage(saved.shadow.canvas,x,y,w,h);
    ctx.restore();
    if (!n || !cut) return;
    var offset = 3*((im===f.atkSheet?24:im===f.reactSheet?48:0)+Math.round(sy/L.ch)*6+Math.round(sx/L.cw));
    var size = motion.height(f)/k*cfg.size, prev = saved.wound;
    var same = prev && prev.cut === cut && prev.offset === offset && prev.size === size &&
      prev.n === n && prev.mat === mat && prev.ink === ink;
    for (var i=0;same && i<n;i++) {
      var scar = f.scars && f.scars[i];
      same = prev.moves[i] === (scar && scar.move) && prev.heights[i] === (scar && scar.y);
    }
    if (!same) {
      saved.mask = layer(saved.mask,L);
      var next = {cut:cut,offset:offset,size:size,n:n,mat:mat,ink:ink,moves:[],heights:[]};
      paintWounds(saved.mask,f,im,sx,sy,L,next);
      saved.wound = next;
    }
    return function () {
      ctx.save(); ctx.globalAlpha = cfg.wound[n];
      ctx.drawImage(saved.mask.canvas,x,y,w,h); ctx.restore();
    };
  }
  // 해당 칸의 윤곽 안에만 상처를 남긴다.
  function paintWounds(mask,f,im,sx,sy,L,info) {
    var cut = info.cut, offset = info.offset, cfg = M.injury;
    mask.save();
    mask.translate(cut[offset]*L.f,cut[offset+1]*L.f);
    mask.scale(info.size,info.size);
    for (var i=0;i<info.n;i++) {
      var scar = f.scars && f.scars[i], m = cfg.marks[i];
      info.moves[i] = scar && scar.move; info.heights[i] = scar && scar.y;
      var move = scar ? scar.move : ['slash','bash','thrust'][i];
      var shift = scar ? (scar.y+.66)/cfg.size : m[1];
      mask.save();
      mask.translate(m[0],Math.max(-.42,Math.min(1.18,shift)));
      mask.rotate(move === 'rise' ? .8 : m[2]);
      mask.drawImage(brush(info.mat,move,info.ink,i),-1,-1,2,2);
      mask.restore();
    }
    mask.restore();
    mask.globalCompositeOperation = 'destination-in';
    mask.drawImage(im,-sx,-sy);
  }
  G.DuelStage = { create:create, marks:marks, posture:posture, surface:surface };
})(window.G = window.G || {});
