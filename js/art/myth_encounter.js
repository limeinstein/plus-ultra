/* 발견 전의 전설 생물. 실제 위치와 추적 기록은 AnimalTracking이 관리한다.
   원화의 발밑을 지면에 고정하고, 앞쪽 나무와 바위에 가릴 몸통만 작은 판에 그린다. */
(function (G) {
  'use strict';
  var M = G.MythEncounter = {}, layer, prefix = 'animal-tracking/myth/';
  function cfg() { return G.FX.mythEncounter; }
  function unit(x) { return Math.max(0, Math.min(1, x)); }
  function ease(x) { x = unit(x); return x*x*(3-2*x); }
  function pulse(t, a, b, edge) { return ease((t-a)/edge)*ease((b-t)/edge); }
  function image(id) {
    var key = prefix+id, im = G.Img.get(key);
    if (!im) G.Img.want(key);
    return im;
  }
  M.has = function (id) { return !!cfg().bodies[id] && G.Img.has(prefix+id); };
  function tile(ctx, im, n, x, y, w, h) {
    var sw = im.naturalWidth/4, sh = im.naturalHeight/3;
    ctx.drawImage(im, (n%4)*sw+.5, Math.floor(n/4)*sh+.5, sw-1, sh-1, x,y,w,h);
  }
  function light(ctx, x, y, r, color, a) {
    if (a <= 0) return;
    var g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color+'00');
    ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = g;
    ctx.fillRect(x-r,y-r,r*2,r*2); ctx.restore();
  }
  function plume(ctx, id, t, x, y, angle, w, h, a) {
    if (a <= 0 || w <= 0) return;
    var im = image(id);
    if (!im) return;
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle); ctx.globalAlpha *= a;
    tile(ctx,im,Math.floor(t*cfg().volumeFps)%12,0,-h/2,w,h);
    ctx.restore();
  }
  // 원화 한 장마다 턱 위치가 다르다. 뿜기 직전에는 입안의 불씨만 밝힌다.
  function blast(ctx, id, t, frame, top, aim) {
    var c = cfg(), path = c.mouths[id], n = frame-path[0], p = path[n+1];
    if (n < 0 || !p) return;
    var cold = id === 'blackdragon', color = cold ? '#61dcff' : '#ff6a10';
    var a = pulse(n,-1,path.length-1,2), len = 120*c.flameLength*a;
    ctx.save(); ctx.translate(p[0]-60,top+p[1]); ctx.rotate(aim);
    light(ctx,0,0,27,color,.62*a);
    light(ctx,0,0,7,'#fff8d0',a);
    light(ctx,len*.59,0,len*.45,color,.27*a);
    plume(ctx,cold?'mist':'flame',t,-2,0,0,len,len*c.flameHeight,1);
    if (cold) plume(ctx,'mist',t+.25,0,0,0,len*.92,len*.32,.69);
    for (var i=0; i<c.sparks; i++) {
      var u = (i*.618+t*1.72)%1;
      var x = u*len, y = len*u*(Math.sin(i*42)*.22-u*.12);
      ctx.fillStyle = i%2 ? color : '#fff9c7';
      ctx.fillRect(x,y,3*(1-u),1);
    }
    ctx.restore();
  }
  // 불빛이 몸 앞뒤를 번갈아 지나며 하늘로 올라간다.
  function souls(ctx, t, front) {
    var c = cfg();
    for (var i=0; i<c.soulCount; i++) {
      var phase = t*c.orbit+i*2.4, depth = Math.sin(phase);
      if ((depth>0)!==front) continue;
      var u = (i*.38+t*.39)%1, a = Math.sin(u*Math.PI);
      var x = Math.cos(phase)*120*c.soulRadius, y = -u*120*c.soulRise;
      var r = 10+depth*4;
      plume(ctx,'mist',t+i,x,y,1.57-depth*.87,r*3.8,r*1.4,.84*a);
      light(ctx,x,y,r,'#40faff',.88*a);
      light(ctx,x,y,r*.34,'#edffff',a);
    }
  }
  function eyes(ctx, spec, t, frame, top) {
    if (!spec[3] || frame>1) return;
    var c = cfg(), x = spec[3]+(spec[5]-spec[3])*frame-60;
    var y = top+spec[4]+(spec[6]-spec[4])*frame, half = spec[7];
    var a = pulse(t,0,c.attack,.45)*c.eyeLight;
    if (a <= 0) return;
    for (var i=0; i<(half?2:1); i++) {
      var xx = x+(i?half:-half);
      light(ctx,xx,y,c.eyeRadius*(half?1:1.42),spec[8],a);
      ctx.save(); ctx.translate(xx,y); ctx.scale(1,half ? .56:.8);
      light(ctx,0,0,half?2.5:3.6,'#fffde0',a); ctx.restore();
    }
    var f = (t-c.breath)/c.breathLength;
    if (f>0 && f<1) {
      plume(ctx,'mist',t,x+f*8,y+8-f*3,-.26,18+f*33,14+f*13,c.condensation*Math.sin(f*Math.PI));
    }
  }
  function spray(ctx, t, impact) {
    var c = cfg(), foam = c.foam, W = G.WaterSplash;
    ctx.save();
    if (W && G.FX.waterSplash.on) {
      if (W.status('emerge')==='none') W.preload(['emerge','dive']);
      var dive = t>=foam.ebb;
      ctx.save(); ctx.scale(1,foam.height);
      W.draw(ctx,{ style:dive?'dive':'emerge', size:foam.width, angle:0,
        t:t-(dive?foam.ebb:foam.start), life:foam.duration },0,0);
      for (var i=0; i<foam.rings; i++) W.ripple(ctx,0,0,foam.width*.6,(t*.65+i/foam.rings)%1,i);
      ctx.restore();
    }
    ctx.fillStyle = '#d3f6ff';
    for (var j=0; j<c.spray; j++) {
      var f = (t*1.6+j*.63)%1, x = (j%2?1:-1)*(10+Math.sin(j*7)*12+f*41);
      var y = -f*(1-f)*(18+impact*(42+Math.sin(j)*33));
      ctx.fillRect(x,y,1,2*(1-f));
    }
    ctx.restore();
  }
  function pose(kind,t) {
    var c = cfg();
    if (kind==='wing') return Math.floor(t*12*c.wingRate)%12;
    if (t<c.attack) return ease(t/c.inhalation);
    if (t<c.sweep) return 1+Math.floor(4*(t-c.attack)/(c.sweep-c.attack));
    if (t<c.recovery) return 5+Math.floor(4*(t-c.sweep)/(c.recovery-c.sweep));
    return 9+Math.floor(2.99*unit((t-c.recovery)/(c.settle-c.recovery)));
  }
  // 날개가 내려오거나 발을 구를 때에만 먼지가 양옆으로 밀린다.
  function gust(ctx,t) {
    var c = cfg(), f = unit((t-c.sweep)/c.gust);
    if (f<=0 || f>=1) return;
    for (var dir=-1; dir<=1; dir+=2) {
      var x = dir*(14+f*44), r = c.gustWidth*120;
      var a = c.impact*Math.sin(Math.PI*f);
      plume(ctx,'mist',t,x,0,dir===1?-.16:Math.PI+.16,r,13+10*f,a*.48);
      ctx.save(); ctx.scale(1,.26); light(ctx,x,-8,r*.62,'#c5ad86',a); ctx.restore();
    }
  }
  function body(b,im,id,pose,top) {
    var f = Math.floor(pose), mix = pose-f, h = 120*im.naturalHeight*4/(im.naturalWidth*3);
    b.globalAlpha = 1-mix;
    tile(b,im,f,-60,top,120,h);
    if (mix) {
      b.globalAlpha = mix; b.globalCompositeOperation = 'lighter';
      tile(b,im,f+1,-60,top,120,h);
      b.globalAlpha = 1;
    }
    // 날개 끝이 원화 경계에 닿는 동작에서는 가장자리가 바람 속으로 흩어진다.
    if (id==='reddragon'||id==='roc') {
      var edge = b.createLinearGradient(-60,0,60,0), fade = cfg().wingEdge;
      edge.addColorStop(0,'transparent'); edge.addColorStop(fade,'black');
      if (id==='roc') edge.addColorStop(1-fade,'black');
      edge.addColorStop(1,id==='roc'?'transparent':'black');
      b.globalCompositeOperation = 'destination-in';
      b.fillStyle=edge; b.fillRect(-60,top,120,h);
    }
  }
  // 수면 아래의 몸은 지우고 포말을 앞에 놓는다. 지형 가림은 화면 좌표로만 계산한다.
  M.draw = function (ctx, id, q, target, age, zoom, cover, water) {
    var c = cfg(), spec = c.bodies[id], im = image(id);
    var kind = spec[0], spirit = kind==='spirit', ship = kind==='ship', wing = kind==='wing';
    var wet = water || kind==='lake', t = age%G.FX.animalEncounter.mirage.seconds;
    var a = ease(t/c.fadeIn)*ease((c.retreat+c.fadeOut-t)/c.fadeOut);
    if (!im || a<=0) return;
    var rise = ease((t-c.show)/c.rise), hit = pulse(t,c.attack,c.settle,.61);
    var scale = Math.max(c.zoom[0],Math.min(c.zoom[1],Math.sqrt(zoom/G.FX.party.zoom.start)));
    var w = spec[1]*scale, dx = target[0]-q[0], dy = target[1]-q[1], dir = dx<0?-1:1;
    var frame = pose(kind,t), top = -spec[2], k = w/120;
    var advance = hit*c.step*w;
    if (kind==='hunt'||kind==='snake'||kind==='hydra') advance *= 1.6;
    if (spirit) advance = rise*w*.26;
    if (wing) advance = w*(rise-.5)*.61;
    if (kind==='giant'||kind==='rear'||ship) advance = 0;
    var x = q[0]+dir*advance, y = q[1];
    if (wing) top -= 120*c.flight+Math.sin(t*2*Math.PI*c.wingRate)*5;
    if (spirit) top -= 9+5*Math.sin(t*2);
    if (wet) top += (1-rise)*spec[2]*.66-hit*120*c.surge*(ship ? .16:1)+Math.sin(t*4)*2;
    if (!layer) layer = document.createElement('canvas');
    var size = Math.ceil(w*1.65), px = Math.floor(size/2), py = Math.floor(size*.86);
    if (layer.width<size || layer.height<size) layer.width = layer.height = size;
    var b = layer.getContext('2d');
    b.clearRect(0,0,layer.width,layer.height);
    b.save(); b.translate(px,py); b.scale(k*dir,k);
    if (wet) { b.beginPath(); b.rect(-65,-155,130,156); b.clip(); }
    body(b,im,id,frame,top);
    b.globalCompositeOperation = 'source-atop';
    b.globalAlpha = c.shadow*(1-rise)*(spirit ? .52:1);
    b.fillStyle = '#09121b'; b.fillRect(-60,top,120,120);
    b.globalAlpha = 1;
    var path = c.mouths[id], mouth = path && frame>=path[0] && path[frame-path[0]+1];
    if (mouth) {
      light(b,mouth[0]-60,top+mouth[1],58,kind==='fire'?'#ff7316':'#77ddff',.55);
    }
    b.globalCompositeOperation = 'source-over';
    eyes(b,spec,t,frame,top);
    b.restore();
    if (cover && !wing && G.TerrainArt && G.TerrainArt.maskWildlife) {
      G.TerrainArt.maskWildlife(b,x,y,[px,py],w,c.mask);
    }
    ctx.save(); ctx.globalAlpha *= a;
    ctx.translate(x,y); ctx.scale(k*dir,k);
    light(ctx,0,-41,87,'#061517',.32);
    ctx.save(); ctx.scale(1,.23); light(ctx,0,0,57,'#020913',wing ? .34:.78); ctx.restore();
    if (spirit||ship) {
      light(ctx,0,-46,71,'#70ffea',.35);
      souls(ctx,t,false);
    }
    if (id==='phoenixw') light(ctx,0,top+59,75,'#ff6815',.79);
    ctx.save(); ctx.scale(dir/k,1/k);
    ctx.globalAlpha *= spirit ? .74:ship ? .84:1;
    ctx.drawImage(layer,0,0,size,size,-px,-py,size,size); ctx.restore();
    if (wet) spray(ctx,t,hit);
    else if (kind==='fire'||kind==='ambush'||kind==='rear'||kind==='giant') gust(ctx,t);
    if (spirit||ship) {
      souls(ctx,t,true);
      plume(ctx,'mist',t,-49,-5,-.06,117,31,.58);
    }
    if (mouth) {
      var aim = Math.atan2(dy-(top+mouth[1])*k,Math.max(w*.26,Math.abs(dx)-advance-(mouth[0]-60)*k));
      blast(ctx,id,t,frame,top,aim);
    }
    ctx.restore();
  };
})(window.G = window.G || {});
