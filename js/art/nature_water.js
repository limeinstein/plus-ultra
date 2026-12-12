/* 섬 사이의 소용돌이, 모자반, 은빛 바다와 극광. 지도의 물과 하늘을 비워 놓고 그 위에 그린다. */
(function(G){
  'use strict';
  var A=G.NatureWater={},tau=Math.PI*2,cache=new Map(),rafts=[];
  function frac(x){return x-Math.floor(x);}
  A.layout=function(d,zoom){
    var site=G.LANDSCAPE_SEAS[d.id];
    if(!site||!zoom)return null;
    var w=Math.min(G.FX.natureSea.maxWidth,site.span*zoom),h=w*site.aspect;
    return {point:[d.lon,d.lat],seaSurface:site,metrics:{left:-w/2,right:w/2,top:-h/2,base:h/2,width:w,height:h,radius:w*.46}};
  };
  function vortex(ctx,p,w,h){
    var arms=G.FX.natureSea.vortexArms;
    ctx.save();ctx.scale(w,h);
    var shade=ctx.createRadialGradient(0,0,0,0,0,.49);
    shade.addColorStop(0,'rgba(7,28,42,.74)');shade.addColorStop(.22,'rgba(11,55,64,.54)');
    shade.addColorStop(.7,'rgba(39,108,111,.22)');shade.addColorStop(1,'rgba(60,141,142,0)');
    ctx.fillStyle=shade;ctx.fillRect(-.5,-.5,1,1);ctx.lineCap='round';
    for(var i=0;i<arms*3;i++){
      var outer=i<arms,seed=frac(i*.618034),a0=p*tau+i*tau/arms+.26*Math.sin(i);
      var start=.06+seed*.14,end=(outer?.46:.32)-.06*seed;
      ctx.strokeStyle=outer?'rgba(197,233,229,'+(.30+.26*seed)+')':'rgba(144,204,208,'+(.20+.28*seed)+')';
      ctx.lineWidth=outer?.009:.004;ctx.beginPath();
      for(var j=0;j<=23;j++){
        var u=j/23,r=start+(end-start)*u,angle=a0+1.85*Math.log((r+.04)/.19);
        r+=.009*Math.sin(angle*3+i)+.005*Math.sin(u*11-p*tau);
        var x=r*Math.cos(angle),y=r*Math.sin(angle);if(j)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function sheen(ctx,p,w,h,glow){
    ctx.save();ctx.scale(w,h);
    for(var i=0;i<11;i++){
      var k=frac(i*.618034),u=frac(i*.754878),a=tau*(p+k);
      var x=(k-.5)*.73+.034*Math.sin(a),y=(u-.5)*.73+.025*Math.cos(a);
      ctx.save();ctx.translate(x,y);ctx.rotate(-.18+.23*k);ctx.scale(.26+u*.14,.075+.08*k);
      var light=ctx.createRadialGradient(0,0,0,0,0,1);
      light.addColorStop(0,glow?'rgba(181,249,229,'+(.29+.11*Math.sin(a))+')':'rgba(117,179,186,.12)');
      light.addColorStop(1,'rgba(163,235,224,0)');ctx.fillStyle=light;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    for(var j=0;j<26;j++){
      var s=frac(j*.73205),v=frac(j*.367879),t=(s+p)*tau,xx=(s-.5)*.86,yy=(v-.5)*.68+.018*Math.cos(t);
      ctx.strokeStyle=glow?'rgba(208,255,236,'+(.10+.14*(.5+.5*Math.sin(t)))+')':'rgba(116,174,185,.17)';
      ctx.lineWidth=.005;ctx.beginPath();ctx.moveTo(xx-.046,yy);ctx.quadraticCurveTo(xx,yy-.016,xx+.056,yy+.003*Math.sin(t));ctx.stroke();
    }
    ctx.restore();
  }
  function raft(n){
    if(rafts[n])return rafts[n];
    var c=document.createElement('canvas');c.width=94;c.height=52;var ctx=c.getContext('2d'),rng=G.U.makeRng(31+n*781);
    ctx.lineCap='round';
    for(var j=0;j<18;j++){
      var x=35+(rng()-.5)*41,y=26+(rng()-.5)*20,angle=(rng()-.5)*1.6;
      ctx.strokeStyle=j%2?'#817244':'#9e8640';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x,y);
      for(var k=0;k<4;k++){
        angle+=(rng()-.5)*.81;x+=Math.cos(angle)*5;y+=Math.sin(angle)*3;ctx.lineTo(x,y);
        ctx.fillStyle=j%3?'#ab954c':'#636839';
        ctx.save();ctx.translate(x,y);ctx.rotate(angle+(k%2?-.85:.60));ctx.fillRect(-1,-.9,3.5,1.8);ctx.restore();
      }ctx.stroke();
    }
    rafts[n]=c;return c;
  }
  function weed(ctx,p,w,h){
    for(var i=0;i<G.FX.natureSea.weedRafts;i++){
      var s=frac(i*.618034+.05),v=frac(i*.754878+.13),a=(p+s)*tau;
      var width=w*(.13+.13*v),x=w*((s-.5)*.74+.018*Math.sin(a)),y=h*((v-.5)*.77+.022*Math.cos(a));
      ctx.save();ctx.translate(x,y);ctx.rotate((s-.5)*.7+.065*Math.sin(a));
      ctx.drawImage(raft(i%5),-width/2,-width*.27,width,width*.54);ctx.restore();
    }
  }
  function curtain(ctx,p,w,h){
    var count=G.FX.natureSea.auroraRays;
    for(var i=0;i<count;i++){
      var u=i/(count-1),a=tau*(u*1.4+p),wave=Math.sin(a)*.12+Math.sin(a*2-u*13)*.06;
      var x=(u-.5)*w*.95,y=(.20+wave)*h,height=(.33+.30*(.5+.5*Math.cos(a+u*6)))*h;
      var fade=Math.pow(Math.sin(Math.PI*u),.7),g=ctx.createLinearGradient(x,y-height,x,y);
      g.addColorStop(0,'rgba(147,109,209,0)');g.addColorStop(.43,'rgba(121,155,224,'+(.14*fade)+')');
      g.addColorStop(.86,'rgba(95,232,170,'+(.43*fade)+')');g.addColorStop(1,'rgba(127,255,172,0)');
      ctx.strokeStyle=g;ctx.lineWidth=w/count*1.85;
      ctx.beginPath();ctx.moveTo(x+w*.021*Math.sin(a),y-height);ctx.quadraticCurveTo(x+w*.019,y-height*.4,x,y);ctx.stroke();
    }
  }
  function waterMask(d,view,zoom){
    var m=view.metrics,width=m.width/zoom,key=d.id+'-'+Math.round(width*256);
    if(cache.has(key))return cache.get(key);
    var size=G.FX.natureSea.maskSamples,c=document.createElement('canvas');
    c.width=size;c.height=Math.round(size*m.height/m.width);
    var ctx=c.getContext('2d'),img=ctx.createImageData(c.width,c.height),lift=G.Terrain.lift(d.lon,d.lat);
    for(var y=0;y<c.height;y++)for(var x=0;x<c.width;x++){
      var lon=G.Geo.wrapLon(d.lon+((x+.5)/c.width-.5)*width);
      var lat=d.lat+lift+(.5-(y+.5)/c.height)*m.height/zoom;
      var water=-G.Geo.sdf(lon,lat)/G.Geo.TEX_PER_DEG;
      img.data[(y*c.width+x)*4+3]=255*G.U.smooth(.0005,width/size*2,water);
    }
    ctx.putImageData(img,0,0);
    if(cache.size>=16)cache.delete(cache.keys().next().value);
    cache.set(key,c);return c;
  }
  var buffer;
  A.draw=function(ctx,d,x,y,view,zoom,time){
    var m=view.metrics,site=view.seaSurface,kind=site.kind,p=frac(time/G.FX.natureSea.periods[kind]);
    var alpha=ctx.globalAlpha;
    if((d.alwaysMirage||d.mirage50)&&G.Disc.mirageNow(d)&&G.Mirage)alpha*=G.Mirage.mapAlpha(d);
    if(!alpha)return;
    function draw(target,cx,cy){
      target.save();target.translate(cx,cy);
      if(kind==='vortex')vortex(target,p,m.width,m.height);
      else if(kind==='weed')weed(target,p,m.width,m.height);
      else if(kind==='curtain')curtain(target,p,m.width,m.height);
      else sheen(target,p,m.width,m.height,kind==='glow');
      target.restore();
    }
    ctx.save();ctx.globalAlpha=alpha;
    if(site.mask){
      if(!buffer)buffer=document.createElement('canvas');
      var w=Math.max(1,Math.ceil(m.width)),h=Math.max(1,Math.ceil(m.height));
      if(buffer.width!==w)buffer.width=w;if(buffer.height!==h)buffer.height=h;
      var layer=buffer.getContext('2d');layer.clearRect(0,0,w,h);draw(layer,w/2,h/2);
      layer.globalCompositeOperation='destination-in';layer.drawImage(waterMask(d,view,zoom),0,0,w,h);
      layer.globalCompositeOperation='source-over';ctx.drawImage(buffer,x+m.left,y+m.top,m.width,m.height);
    }else draw(ctx,x,y);
    ctx.restore();
  };
})(window.G=window.G||{});
