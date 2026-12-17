/* 육상전의 화약·흙먼지. 해전 cannonImpact와 같은 다중 난류 질감·화염 덩어리를 사용한다.
   처음 만든 질감은 재사용하고 난수는 씨앗으로 고정해 멈춘 화면에서 지글거리지 않는다. */
(function (G) {
  'use strict';
  var F = G.LandWarFx = {}, cache = {}, TAU = Math.PI * 2;
  function cfg() { return G.FX.landwar; }
  function rnd(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function clamp(n) { return Math.max(0, Math.min(1, n)); }
  function texture(kind, variant) {
    var key = kind + variant; if (cache[key]) return cache[key];
    var N = cfg().textureSize, c = document.createElement('canvas'); c.width = c.height = N;
    var ctx = c.getContext('2d'), data = ctx.createImageData(N, N);
    var layers = [4, 8, 16, 32].map(function (n, l) { var a = []; for (var i = 0; i < (n + 1) * (n + 1); i++) a.push(rnd(i + variant * 173 + l * 271)); return { n: n, a: a }; });
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var noise = 0, sum = 0;
      layers.forEach(function (l, i) {
        var xx = x / N * l.n, yy = y / N * l.n, ix = Math.floor(xx), iy = Math.floor(yy), fx = xx - ix, fy = yy - iy;
        fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
        var at = iy * (l.n + 1) + ix, a = l.a, next = l.n + 1, w = 1 / (1 << i);
        noise += ((a[at] * (1 - fx) + a[at + 1] * fx) * (1 - fy) + (a[at + next] * (1 - fx) + a[at + next + 1] * fx) * fy) * w; sum += w;
      });
      noise /= sum;
      var dx = (x - N / 2) / (N / 2), dy = (y - N / 2) / (N / 2), d = Math.sqrt(dx * dx + dy * dy);
      var mask = clamp((.85 - d + (noise - .5) * .75) * 5), heat = clamp(noise * 1.5 + (1 - d) * .3 - .28), off = (y * N + x) * 4;
      if (kind === 'fire') { data.data[off] = 190 + heat * 65; data.data[off + 1] = 34 + Math.pow(heat, 1.3) * 215; data.data[off + 2] = 5 + Math.pow(heat, 3.3) * 170; }
      else if (kind==='water') {
        var foam=clamp((noise-.32-dy*.15)*1.8);
        data.data[off]=15+120*foam*foam;data.data[off+1]=73+146*foam;data.data[off+2]=79+144*foam;
        mask*=clamp((1-d)*2.8);
      }
      else if (kind==='steam' || kind==='soot') {
        var value=(kind==='steam'?156:21)+noise*95-dy*24;
        data.data[off]=value+4; data.data[off+1]=value; data.data[off+2]=value-5;
        mask*=clamp((1-d)*2.6);
      }
      else { var gray = (kind === 'dust' ? 101 : 65) + noise * 95; data.data[off] = gray; data.data[off + 1] = gray * (kind === 'dust' ? .83 : .96); data.data[off + 2] = gray * (kind === 'dust' ? .57 : .90); }
      data.data[off + 3] = mask * clamp((noise - .2) * 2.4) * (kind === 'fire' ? 235 : 170);
    }
    ctx.putImageData(data, 0, 0); return cache[key] = c;
  }
  function puff(ctx, kind, x, y, r, alpha, seed, stretch) {
    ctx.save(); ctx.globalAlpha *= clamp(alpha); ctx.translate(x, y); ctx.rotate(seed);
    ctx.drawImage(texture(kind, Math.abs(seed * 13 | 0) % 3), -r, -r * (stretch || 1), r * 2, r * 2 * (stretch || 1)); ctx.restore();
  }
  // 화약 연기는 파편보다 오래 남는다. 같은 자리에서 잇따라 쏘면 기존 구름을 키운다.
  F.cloud = function (list,kind,x,y,dir,clock) {
    var k=cfg().air;
    var near=list.find(function(a){
      return a.kind===kind && a.t<k.mergeTime && Math.hypot(x-a.x,y-a.y)<k.merge;
    });
    if(near){near.mass=Math.min(1.5,near.mass+.18);return;}
    if(list.length>=k.limit)list.shift();
    list.push({x:x,y:y,d:dir,kind:kind,t:0,life:k.life[kind],seed:x*.13+y*.31+clock,mass:1});
  };
  F.stepClouds = function (list,dt,rain) {
    var rate=rain?cfg().air.rain:1;
    for(var i=list.length-1;i>=0;i--){
      var a=list[i]; a.t+=dt*rate;
      if(a.t>=a.life)list.splice(i,1);
    }
  };
  F.drawClouds = function (ctx,list,front) {
    var k=cfg().air;
    list.forEach(function (a) {
      var p=a.t/a.life, blast=a.kind==='blast', r=k.radius[a.kind]*a.mass;
      var swell=1-Math.exp(-a.t*4/k.bloom), drift=k.drift*a.t*(.6+.4*rnd(a.seed));
      var x=a.x+drift+a.d*swell*r*1.33, y=a.y-(k.rise*p+r*.6*swell)*(blast?1:.64);
      var density=swell*Math.pow(1-p,1.32);
      if(front){
        // 병사가 보이도록 낮게 흘러 나오는 가는 가닥만 앞에 둔다.
        puff(ctx,blast?'smoke':'steam',x-drift*.5,a.y+(y-a.y)*.46,r*(.66+p),.43*density,Math.sin(a.seed)*.24,.52);
        return;
      }
      for(var i=0;i<k.wisps;i++){
        var seed=a.seed+i*17, side=i%2?-1:1, level=i/k.wisps;
        var reach=(.14+level*.53)*swell, roll=(.3+p)*side;
        var dx=side*(reach+p*.38)+Math.sin(p*6+seed)*.17;
        var dy=(.66-level*1.42)*swell+Math.cos(p*4+seed)*.18;
        ctx.save();
        ctx.translate(x+dx*r+drift*(level-.5),y+dy*r);
        ctx.rotate(roll);
        puff(ctx,blast?'soot':'steam',0,0,r*(.34+.38*swell+p*.57)*(.83+rnd(seed)*.43),
          density*(blast ? .77:.68),seed,.89);
        ctx.restore();
      }
      if(blast && a.t<k.bloom*2){
        ctx.save();ctx.globalCompositeOperation='lighter';
        puff(ctx,'fire',x,y+r*.55,r*.68,.48*density*(1-a.t/(k.bloom*2)),a.seed);
        ctx.restore();
      }
    });
  };
  F.breath = function (ctx,x,y,face,p) {
    var b=cfg().breath;
    puff(ctx,'steam',x+face*b.mistReach*p,y-b.mistRise*p*p,3+p*11,
      .72*Math.sin(Math.PI*p),-face*.46,.61);
  };
  F.push = function (list, e) {
    // 숫자와 대사는 보존하고 오래된 연기부터 줄인다.
    if (list.length >= cfg().maxFx) { var i = list.findIndex(function (f) { return f.kind === 'smoke' || f.kind === 'dust' || f.kind === 'ember' || f.kind === 'debris'; }); if (i >= 0) list.splice(i, 1); else return false; }
    list.push(e); return true;
  };
  F.blast = function (list, x, y, power) {
    var K = cfg(), seed = x * .13 + y * .37;
    F.push(list, { kind: 'boom', x: x, y: y, t: 0, life: K.blastLife, s: power || 1, seed: seed });
    for (var i = 0; i < K.sparks; i++) {
      var a = rnd(i + seed) * TAU, speed = K.sparkSpeed[0] + rnd(i + seed + 17) * (K.sparkSpeed[1] - K.sparkSpeed[0]);
      F.push(list, { kind: 'ember', x: x, y: y, vx: Math.cos(a) * speed, vy: -Math.abs(Math.sin(a)) * speed - 35, t: 0, life: K.sparkLife[0] + rnd(seed + i + 3) * (K.sparkLife[1] - K.sparkLife[0]), seed: i });
    }
    for (i = 0; i < K.debris; i++) F.push(list, { kind: 'debris', x: x, y: y, vx: (rnd(i + seed + 4) - .5) * 280, vy: -90 - rnd(i + seed + 91) * 180, t: 0, life: K.debrisLife, seed: i });
  };
  F.muzzle = function (list, x, y, dir, cannon, delay) {
    var K = cfg();
    F.push(list, { kind:'flameJet', x:x, y:y, d:dir, cannon:cannon, t:-(delay||0), life:K.powder.muzzleLife });
    F.push(list, { kind: 'flash', x: x, y: y, d: dir, cannon: cannon, t: -(delay || 0), life: cannon ? K.cannonFlashLife : K.gunFlashLife, r: cannon ? K.cannonFlashRadius : K.gunFlashRadius });
    F.push(list, { kind: 'smoke', x: x, y: y, d: dir, cannon: cannon, t: -(delay || 0), life: cfg().smokeLife, seed: x * .1 + y * .3 });
  };
  F.ignite = function (list, x, y, size, delay) {
    var K = cfg().groundFire, close = list.find(function (p) { return Math.hypot(p.x - x, p.y - y) < K.overlap; });
    if (close) { close.t = Math.min(close.t, K.growth); return; }
    if (list.length >= K.limit) list.shift();
    list.push({ x: x, y: y, t: -delay, r: K.radius * size, seed: x * .17 + y * .21 });
  };
  F.stepFires = function (list, dt, rain) {
    var K = cfg().groundFire;
    for (var i = list.length - 1; i >= 0; i--) {
      var site = list[i];
      site.t += rain ? dt * 4 : dt;
      if (site.t >= K.life) list.splice(i, 1);
    }
  };
  F.drawFires = function (ctx, list) {
    if (!list.length) return;
    var A = G.GroundFireFx, K = cfg().groundFire;
    var sites = list.filter(function (p) { return p.t >= 0; }).map(function (p) {
      var grow = clamp(p.t / K.growth), cool = clamp((K.life - p.t) / K.fade);
      return {x:p.x,y:p.y,t:p.t,r:p.r*(.54+.46*grow),seed:p.seed,wind:K.wind,
        heat:(.34+.66*grow)*cool,scorch:clamp(p.t*1.2)*Math.sqrt(cool),smoke:(.3+.65*grow)*Math.sqrt(cool)};
    });
    sites.sort(function (a, b) { return a.y - b.y; });
    sites.forEach(function (p) { A.ground(ctx,p); });
    sites.forEach(function (p) { A.air(ctx,p); });
    sites.forEach(function (p) { A.flames(ctx,p); });
  };
  // 불꽃이 부풀었다가 연기로 바뀌는 네 장을 섞는다. 흙기둥은 화염보다 낮고 넓게 퍼진다.
  function sequence(c, row, age, width, base) {
    var img=G.Img.get('sprites/lw_powder');
    if (!img) return;
    var a=clamp(age)*3, i=Math.floor(a), f=a-i;
    for(var k=0;k<2 && i+k<4;k++){
      c.save();c.globalAlpha*=k?f:1-f;
      c.drawImage(img,(i+k)*256,row*256,256,256,-width*base[0],-width*base[1],width,width);
      c.restore();
    }
  }
  F.trail = function (c,e,p,arc) {
    var ball=e.kind==='ball', size=cfg().powder.trail;
    c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
    for(var i=0;i<6;i++){
      var t=Math.max(0,p-i*size/6), before=Math.max(0,t-size/6);
      var dx=e.x1-e.x0,dy=e.y1-e.y0;
      c.beginPath();c.moveTo(e.x0+dx*before,e.y0+dy*before-Math.sin(before*Math.PI)*arc);
      c.lineTo(e.x0+dx*t,e.y0+dy*t-Math.sin(t*Math.PI)*arc);
      c.strokeStyle=e.wind?'#5decfb':ball?'#ff8023':'#ffd970';c.globalAlpha=(1-i/6)*.44;
      c.lineWidth=ball?8:4;c.stroke();
      c.strokeStyle='#fff7d2';c.lineWidth=ball?2.6:1.3;c.stroke();
    }
    c.restore();
  };
  F.hitLight = function (ctx,x,y,p,me) {
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha*=1-p;
    var g=ctx.createRadialGradient(x,y,0,x,y,56);
    g.addColorStop(0,'#fff7c8');g.addColorStop(.42,me?'#ff512875':'#8cdeff75');g.addColorStop(1,'#00000000');
    ctx.fillStyle=g;ctx.fillRect(x-56,y-56,112,112);ctx.restore();
  };
  // 밝은 쐐기가 먼저 갈라지고, 작은 불티와 무거운 파편은 다른 포물선을 그린다.
  function splinters(c,e,p,seed){
    var k=cfg().impact, reach=k.streak*(e.big?1.45:.9);
    c.save();c.translate(e.x,e.y);c.scale(e.d,1);
    c.globalCompositeOperation='lighter';c.globalAlpha*=Math.pow(1-p,1.26);
    for(var i=0;i<k.shards;i++){
      var a=(rnd(seed+i)-.52)*3.8, r=(.35+rnd(seed-i))*reach;
      var t=1-(1-p)*(1-p),length=r*(.5-.43*p);
      c.save();c.translate(Math.cos(a)*r*t,Math.sin(a)*r*t+reach*p*p*.59);c.rotate(a+p*.66);
      c.fillStyle=i%3===0?'#83e8ff':i%3===1?'#ffb448':'#fff4ca';
      c.beginPath();c.moveTo(-length,0);c.lineTo(0,-1.7);c.lineTo(length*.23,0);c.lineTo(0,1.7);c.fill();
      c.restore();
    }
    c.restore();
  }
  // 같은 시계로 불화살의 포물선, 무너지는 돌과 물마루를 그린다. 표적은 첫 충돌까지 따라간다.
  function fireArrows(c,e,k) {
    for (var i=0;i<k.arrows;i++) {
      var seed=e.seed*81+i*17, f=e.t/k.travel-i*.056;
      if (f<0 || f>1.65) continue;
      var x=e.x+(i?(rnd(seed)-.5)*131:0), y=e.y+(rnd(seed+1)-.5)*51;
      var dx=x-e.x0, dy=y-e.y0, arc=k.arc*(.53+rnd(seed+3)*.55);
      if (f>1) {
        var heat=clamp(1-(f-1)*1.55);
        puff(c,'fire',x,y-19,22,heat,seed,1.45);
        for (var j=0;j<7;j++) {
          var q=f-1;
          c.fillStyle=j%2?'#fff8a9':'#ff881c';
          c.fillRect(x+q*(rnd(j+seed)-.5)*124,y-q*(101+rnd(j+37)*148)+q*q*144,2,4);
        }
        continue;
      }
      // 가까운 불씨일수록 크고 밝다.
      var px=e.x0+dx*f, py=e.y0+dy*f-4*arc*f*(1-f);
      c.save();c.translate(px,py);c.rotate(Math.atan2(dy+4*arc*(2*f-1),dx));
      var trail=c.createLinearGradient(-82,0,8,0);
      trail.addColorStop(0,'#ff682000');trail.addColorStop(.68,'#ff6917c2');trail.addColorStop(1,'#fff7bc');
      c.fillStyle=trail;c.beginPath();c.moveTo(-82,0);c.lineTo(2,-3);c.lineTo(5,3);c.fill();
      c.strokeStyle='#48220c';c.lineWidth=1.5;c.beginPath();c.moveTo(-19,0);c.lineTo(5,0);c.stroke();
      puff(c,'fire',-4,0,12,.98,0,.6);
      c.fillStyle='#fffbd5';c.fillRect(-6,-1,12,2);c.restore();
    }
  }
  function boulder(c,x,y,r,seed,spin) {
    var v=[];
    c.save();c.translate(x,y);c.rotate(spin);
    for (var i=0;i<10;i++) {
      var a=i*TAU/10, len=r*(.72+.33*rnd(seed+i));
      v.push([Math.cos(a)*len,Math.sin(a)*len]);
    }
    c.beginPath();v.forEach(function (p) {c.lineTo(p[0],p[1]);});c.closePath();
    c.strokeStyle='#32281e';c.lineWidth=1.8;c.stroke();
    var colors=['#3a322d','#50453b','#67594a','#8c806c','#ae9b7e','#d7c5a4'];
    v.forEach(function (p,i) {
      var b=v[(i+1)%v.length], light=Math.cos(i*TAU/v.length+spin+2.5);
      c.fillStyle=colors[Math.floor(clamp((light+1)*.39+rnd(seed+i)*.2)*colors.length)];
      c.beginPath();c.moveTo(-r*.22,-r*.17);c.lineTo(p[0],p[1]);c.lineTo(b[0],b[1]);c.fill();
    });
    c.fillStyle='#5f564b';c.beginPath();
    v.forEach(function (p,i) { c.lineTo(p[0]*(i%2?.43:.53),p[1]*.45); });c.closePath();c.fill();
    c.strokeStyle='#baa88c';c.lineWidth=1.3;
    c.beginPath();c.moveTo(-r*.48,-r*.05);c.lineTo(-r*.14,-r*.44);c.lineTo(r*.28,-r*.42);c.stroke();
    c.restore();
  }
  function rockfall(c,e,k) {
    for (var i=0;i<k.stones;i++) {
      var a=e.seed*31+i*7, t=e.t/k.travel-i*.104;
      if (t<0) continue;
      var x=e.x+(i?(rnd(a)-.5)*168:0),y=e.y+27*(rnd(a+3)-.5),r=k.stoneSize*(.67+rnd(a+2)*.63);
      var fall=clamp(t),slide=Math.max(0,t-1),h=k.drop*(1-fall*fall)+Math.abs(Math.sin(slide*8))*42*Math.exp(-slide*3.6);
      var bx=x-(1-fall)*141+slide*66,by=y-h-r*.58;
      c.fillStyle='rgba(34,23,15,'+(.07+.35*fall)+')';c.beginPath();
      c.ellipse(bx,y,r*1.03,r*.33,0,0,TAU);c.fill();
      if (t<1) puff(c,'dust',bx-10,by-12,r*1.55,.49,a,1.45);
      boulder(c,bx,by,r,a,a+t*3.8);
      if (slide<=0 || slide>1) continue;
      puff(c,'dust',x+slide*21,y-18*slide,r*(1.2+slide*1.4),1-slide,a,.62);
      for (var j=0;j<5;j++) {
        var p=clamp(slide*1.45), q=rnd(j+a*2);
        boulder(c,x+(q-.42)*155*p,y-(45+rnd(j+a)*43)*4*p*(1-p),r*(.085+.14*q),a+j,7*p);
      }
    }
  }
  // 물결의 앞뒤 길이와 거품은 화면에 그려진 표적의 발 위치를 기준으로 한다.
  function torrent(c,e,k,front) {
    var time=e.t/k.travel, x=e.x+(time-1)*k.wave, y=e.y, seed=e.seed*31;
    var depth=k.crest, band=depth*(.96+.12*Math.sin(time*3+seed));
    c.save();c.translate(x,y);c.globalAlpha*=clamp(time*3)*clamp((2.25-time)*1.5);
    // 큰 물살은 발밑으로 흐르고, 튀는 물보라만 사람 앞으로 넘어온다.
    for (var j=0;j<6;j++) {
      var off=(j-2.5)*band*.35, reach=Math.sin(j*1.7+seed+time*3)*21;
      var rise=depth*(.45+.39*rnd(seed+j)+.2*Math.sin(j+time*4));
      var a=seed+64*j;
      if (!front) {
        for (var i=0;i<7;i++) {
          var p=(i+1-(time*3)%1)/7, tail=p*k.wave;
          var h=rise*Math.exp(-tail/56);
          puff(c,'water',reach-tail,off-h*.58,59,(1-p*p)*.96,-.06-h*.006,.25+h*.006);
        }
      }
      for (var r=0;r<9;r++) {
        var b=a+r, f=(rnd(b+7)+time*1.27)%1, ahead=reach+f*46-18;
        var level=off-rise*(1-f*f)+8*(rnd(b)-.4), fade=Math.sin(f*Math.PI);
        if (!front || j>=3) {
          puff(c,'water',ahead-6,level+10,21+rnd(b)*12,fade*(front?.37:.89),-.5+f,.62);
          puff(c,'steam',ahead,level,8+rnd(b+3)*13,fade*(front?.64:.86),b+time*3,.66);
        }
        var tx=-((rnd(b+6)-time*.45)%1+1)%1*k.wave+reach;
        var ty=off+17*rnd(b)-rise*.63*Math.exp((tx-reach)/67);
        if (front && (j<2 || tx<-115)) continue;
        c.lineWidth=.7+1.6*rnd(b+9);c.strokeStyle=front?'#cef7ed88':'#b2ebe9b9';
        c.beginPath();c.moveTo(tx,ty);c.quadraticCurveTo(tx+13,ty-4,tx+17,ty-2);c.stroke();
      }
    }
    if (front) {
      c.fillStyle='#edfffc';
      for (var n=seed;n<seed+k.spray;n++) {
        var q=(rnd(n)+time*1.2)%1;
        var xx=68*q+rnd(n+4)*101-38, yy=band*(rnd(n+6)*2-1)-4*q*(1-q)*depth*(.6+.92*rnd(n+8));
        c.beginPath();c.ellipse(xx,yy,1+rnd(n+5),1.7+rnd(n+1)*2.2,.85,0,TAU);c.fill();
      }
    }
    c.restore();
  }
  F.drawWater = function (ctx,e) {
    if (e.kind==='tactic' && e.order==='flood' && e.t>=0) torrent(ctx,e,cfg().tactics,false);
  };
  function tactic(c,e) {
    var k=cfg().tactics;
    c.save();c.globalAlpha*=clamp((e.life-e.t)/.52);
    if (e.order==='fire') fireArrows(c,e,k);
    if (e.order==='rock') rockfall(c,e,k);
    if (e.order==='flood') torrent(c,e,k,true);
    c.restore();
  }
  F.draw = function (ctx, e) {
    if (e.t < 0) return true;
    var p = clamp(e.t / e.life), K = cfg(), seed = e.seed == null ? e.x * .17 + e.y * .21 : e.seed;
    if(e.kind==='tactic'){tactic(ctx,e);return true;}
    if(e.kind==='rushAir'){
      ctx.save();ctx.translate(e.x,e.y);ctx.scale(e.d,1);
      puff(ctx,'dust',-17-p*43,-5,20+13*p,(1-p)*.65,seed,.38);
      ctx.strokeStyle='#fff7d6';ctx.lineWidth=1.5;ctx.globalAlpha*=(1-p)*.58;
      for(var line=0;line<4;line++){
        var sy=-(6+38*rnd(seed+line));
        ctx.beginPath();ctx.moveTo(14,sy);ctx.quadraticCurveTo(-14,sy+2,-42-rnd(seed+line*2)*34,sy-3);ctx.stroke();
      }
      ctx.restore();return true;
    }
    if(e.kind==='shards'){splinters(ctx,e,p,seed);return true;}
    if (e.kind === 'flameJet') {
      ctx.save();ctx.translate(e.x,e.y);ctx.scale(e.d,1);
      ctx.globalAlpha*=Math.min(1,(1-p)*1.7);
      sequence(ctx,1,p,(e.cannon?K.powder.cannonWidth:K.powder.gunWidth)*(.85+p*.42),[.08,.5]);
      ctx.restore();return true;
    }
    if (e.kind === 'leadHit') {
      ctx.save();ctx.translate(e.x,e.y);ctx.globalAlpha*=1-p;
      puff(ctx,'dust',0,-p*14,7+p*15,.7,seed);
      ctx.globalCompositeOperation='lighter';ctx.strokeStyle='#ffbf57';ctx.lineWidth=1.8;
      for(var b=0;b<7;b++){
        var theta=seed+b*2.4, reach2=(6+24*p)*(.7+rnd(b+seed)*.6);
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(theta)*reach2,Math.sin(theta)*reach2);ctx.stroke();
      }
      ctx.restore();return true;
    }
    if (e.kind === 'boom') {
      var r = K.blastRadius * (e.s || 1), fireAge = clamp(e.t / G.FX.cannonImpact.flameLife), expand = 1 - Math.exp(-fireAge * 14), lobes = G.FX.cannonImpact.flameLobes;
      ctx.save();
      // 지면 섬광과 낮은 흙먼지 고리 뒤로 솟는 화염 덩어리·검은 연기.
      for (var d = 0; d < 9; d++) { var da = d / 9 * TAU; puff(ctx, 'dust', e.x + Math.cos(da) * r * p * 1.7, e.y + Math.sin(da) * r * p * .28 + 12, r * (.2 + p * .45), (1 - p) * .72, d + seed, .55); }
      for (var i = 0; i < lobes; i++) {
        var a = -Math.PI / 2 + Math.sin(seed + i * 2.3) * 1.5, reach = r * expand * (.15 + i * .13), fr = r * (.35 + i % 3 * .08) * (.55 + expand * .8);
        var x = e.x + Math.cos(a) * reach, y = e.y + Math.sin(a) * reach - fireAge * r * .4;
        if (fireAge < 1) puff(ctx, 'fire', x, y, fr, Math.pow(1 - fireAge, 1.45), seed + i);
        if (p > .06) puff(ctx, 'smoke', x + p * 12, y - p * 38, fr * (.6 + p), Math.sin(p * Math.PI) * .85, seed + i);
      }
      if (e.t < K.impact.flash) {
        var radius=r*1.7, fade=1-e.t/K.impact.flash;
        ctx.globalCompositeOperation = 'lighter'; var flash = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, radius);
        flash.addColorStop(0, 'rgba(255,255,225,' + fade + ')');
        flash.addColorStop(.45, 'rgba(255,151,55,' + fade*.44 + ')');
        flash.addColorStop(1, 'rgba(255,160,30,0)'); ctx.fillStyle = flash;
        ctx.fillRect(e.x-radius,e.y-radius,radius*2,radius*2);
      }
      ctx.restore();
      ctx.save();ctx.translate(e.x,e.y+10);
      var blast=K.powder.blastWidth*(e.s||1)*(.87+rnd(seed)*.28), dirt=rnd(seed+9)<.38;
      if(p<K.powder.wave){
        var rise=p/K.powder.wave;
        ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha*=1-rise;
        for(var ray=0;ray<7;ray++){
          var tall=K.impact.column*(.48+.7*rnd(seed+ray))*(.42+Math.sqrt(rise));
          ctx.save();ctx.rotate((ray-3)*.29);
          ctx.fillStyle=ray%2?'#ff7648':'#ffe08a';
          ctx.beginPath();ctx.moveTo(-9,0);ctx.lineTo(0,-tall);ctx.lineTo(9,0);ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.globalAlpha*=Math.min(1,(1-p)*2.4);ctx.scale(rnd(seed+2)>.5?-1:1,dirt ? .84 : 1);
      sequence(ctx,dirt?2:0,Math.pow(p,.68),blast,[.5,.91]);
      if(p<K.powder.wave){
        var wave=Math.sqrt(p/K.powder.wave);
        ctx.globalAlpha*=.7*(1-wave);ctx.globalCompositeOperation='lighter';
        ctx.strokeStyle='#ffbc66';ctx.lineWidth=5-4*wave;ctx.beginPath();
        ctx.ellipse(0,0,blast*wave*.72,blast*wave*.17,0,0,TAU);ctx.stroke();
      }
      ctx.restore();return true;
    }
    if (e.kind === 'smoke') {
      for (var j = 0; j < 5; j++) { var q = clamp((e.t - j * .035) / e.life), radius = (e.cannon ? K.smokeRadius : K.smokeRadius * .65) * (.35 + q * 1.8); puff(ctx, 'smoke', e.x + (e.d || 1) * (j * 6 + q * 32), e.y - q * K.smokeRise + Math.sin(seed + j) * 5, radius, Math.sin(q * Math.PI) * .62, seed + j); } return true;
    }
    if (e.kind === 'dust') { puff(ctx, 'dust', e.x + (e.vx || 0) * e.t, e.y + (e.vy || 0) * e.t, (e.r || 7) * (1 + p * 1.8), (1 - p) * .8, seed); return true; }
    if (e.kind === 'flash') {
      ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.d || 1, 1);
      puff(ctx, 'fire', (e.r || 8) * .7, 0, (e.r || 8) * (1 - p * .6), 1 - p, 0, .45); ctx.restore(); return true;
    }
    if (e.kind === 'thrust') {
      var reach = Math.min(1, p * 4), tip = e.x + e.d * (reach * K.motion.advance.thrust - 8);
      ctx.save();
      ctx.globalAlpha *= (1 - p) * .83; ctx.strokeStyle = '#fff0d2'; ctx.lineWidth = (1 - p) * 1.8 + .8;
      for (var k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.moveTo(tip - e.d * (26 - k * 6), e.y + (k - 1) * 6 + 3);
        ctx.lineTo(tip - e.d * k * 3, e.y + (k - 1) * 3); ctx.stroke();
      }
      ctx.restore(); return true;
    }
    if (e.kind === 'ember') {
      var ex = e.x + e.vx * e.t, ey = e.y + e.vy * e.t + 180 * e.t * e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 1 - p; ctx.strokeStyle = '#ffc56b'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - e.vx * .028, ey - (e.vy + 360 * e.t) * .028); ctx.stroke(); ctx.restore(); return true;
    }
    if (e.kind === 'debris') {
      ctx.save(); ctx.translate(e.x + e.vx * e.t, e.y + e.vy * e.t + K.debrisGravity * e.t * e.t); ctx.rotate(seed + e.t * 9); ctx.globalAlpha *= 1 - p; ctx.fillStyle = seed % 2 ? '#7d6243' : '#352c25'; ctx.fillRect(-2, -1.5, 5, 3); ctx.restore(); return true;
    }
    return false;
  };
})(window.G = window.G || {});
