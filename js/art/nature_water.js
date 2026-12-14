/* 섬 사이의 소용돌이, 모자반, 은빛 바다와 극광. 지도의 물과 하늘을 비워 놓고 그 위에 그린다. */
(function(G){
  'use strict';
  var A=G.NatureWater={},tau=Math.PI*2,cache=new Map(),rafts=[];
  function frac(x){return x-Math.floor(x);}
  A.layout=function(d,zoom){
    var lake=G.LANDSCAPE_LAKE_POINTS[d.id],site=lake?G.FX.natureSea.lake:G.LANDSCAPE_RIVERS[d.id]||G.LANDSCAPE_SEAS[d.id];
    if(!site||!zoom)return null;
    var w=Math.min(G.FX.natureSea.maxWidth,site.span*zoom),h=w*site.aspect;
    return {point:lake||site.point||[d.lon,d.lat],seaSurface:site,metrics:{left:-w/2,right:w/2,top:-h/2,base:h/2,width:w,height:h,radius:w*.46}};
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
  // 투명한 모래톱·여밭·깊은 구멍만 그린다. 그 사이로 원래 지도의 파도가 계속 비친다.
  var beds=new Map();
  function seabed(site){
    var id=site.bed||site.kind;
    if(beds.has(id))return beds.get(id);
    var c=document.createElement('canvas');c.width=G.FX.natureSea.bedSamples;c.height=Math.round(c.width*site.aspect);
    var ctx=c.getContext('2d'),img=ctx.createImageData(c.width,c.height),noise=G.Geo.vnoise,smooth=G.U.smooth;
    for(var y=0;y<c.height;y++)for(var x=0;x<c.width;x++){
      var u=2*(x+.5)/c.width-1,v=2*(y+.5)/c.height-1,coarse=noise(u*5+31,v*5+8),grain=noise(u*34+9,v*32+5);
      var mottled=.72+.28*grain,rad=Math.hypot(u,v),strength=0,color;
      if(id==='bluehole'){
        var rim=rad+.054*(coarse-.5)+.023*Math.sin(Math.atan2(v,u)*7);
        var depth=1-smooth(.51,.67,rim),ledge=1-smooth(.11,.27,Math.abs(rim-.68));
        strength=.87*depth+.69*ledge*(1-depth);
        color=[(16+100*ledge)*(1-.64*depth),(61+138*ledge)*(1-.45*depth),97+53*ledge];
      }else if(id==='ridge'){
        var crest=v+u*.43+.14*Math.sin(u*4)+.16*(coarse-.5);
        var flank=Math.exp(-crest*crest*7)*(1-smooth(.58,1,Math.abs(u)));
        strength=flank*(.58+.22*grain);
        var light=smooth(-.17,.05,crest)-smooth(.05,.38,crest);
        color=[27+63*light,82+89*light,92+64*light];
      }else{
        var a=u*.91+v*.42,b=v*.91-u*.42,belt;
        if(id==='atolls'){
          var one=Math.hypot((a+.34)*2.2,(b+.11)*2.7),two=Math.hypot((a-.42)*3.5,(b-.12)*3.2);
          belt=Math.min(Math.abs(one-.67),Math.abs(two-.58))*.66;
        }else if(id==='shelf')belt=Math.abs(b-.17*Math.sin(a*5)+.08*Math.cos(a*8))*.68;
        else belt=Math.abs(b+.24*Math.sin(a*3.8)+.10*Math.sin(a*7));
        belt+=(coarse-.5)*(id==='shoal'?.15:.30);
        var edge=1-smooth(.08,.40,Math.abs(belt)),border=1-smooth(.68,1,rad);
        var patch=smooth(.22,.65,.68*coarse+.32*grain);
        if(id==='shoal')patch*=smooth(.10,.60,.52+.48*Math.sin(a*22+coarse*5));
        strength=border*edge*(.25+.65*patch);
        color=id==='shoal'?[145+73*patch,162+43*patch,109+34*patch]:
          [56+119*patch,148+42*patch,141-48*patch+34*grain];
      }
      var i=(y*c.width+x)*4;
      img.data[i]=color[0]*mottled;img.data[i+1]=color[1]*mottled;img.data[i+2]=color[2]*mottled;img.data[i+3]=255*strength;
    }
    ctx.putImageData(img,0,0);beds.set(id,c);return c;
  }
  function bedWater(ctx,p,w,h,site){
    var bed=seabed(site);ctx.drawImage(bed,-w/2,-h/2,w,h);
    // 빛은 바닥에 고정되지 않고 물결을 따라 끊겼다가 돌아온다.
    ctx.save();ctx.globalAlpha*=.74;sheen(ctx,p,w,h,false);ctx.restore();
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
  function tidalFront(ctx,p,w,h){
    var x=(p-.5)*w,fade=Math.sin(p*Math.PI),step=h/24,front=[];
    for(var i=-15;i<=15;i++){
      var y=i*step,span=y/h;
      var edge=x+w*(.08-.21*span*span+.017*Math.sin(12*span+p*tau)+.011*Math.cos(35*span-p*tau));
      front.push([edge,y]);
    }
    var light=ctx.createLinearGradient(x-w*.26,0,x+w*.10,0);
    light.addColorStop(0,'rgba(111,155,143,0)');light.addColorStop(.74,'rgba(198,213,188,.33)');light.addColorStop(1,'rgba(248,244,224,.64)');
    ctx.save();ctx.globalAlpha*=fade;
    ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(x-w*.27,front[0][1]);
    front.forEach(function(pt){ctx.lineTo(pt[0],pt[1]);});ctx.lineTo(x-w*.27,front[front.length-1][1]);ctx.fill();
    ctx.lineCap='round';
    for(var j=1;j<front.length;j++){
      var a=front[j-1],b=front[j],broken=.5+.5*Math.sin(j*1.61+p*tau);
      ctx.strokeStyle='rgba(244,243,216,'+(.29+.59*broken)+')';ctx.lineWidth=Math.max(.73,w*(.004+.008*broken));
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
      if(j%3){ctx.lineWidth=Math.max(.5,w*.003);ctx.strokeStyle='rgba(232,237,215,.45)';
        ctx.beginPath();ctx.moveTo(a[0]-w*.021,a[1]+step*.3);ctx.lineTo(b[0]-w*(.026+.013*broken),b[1]);ctx.stroke();}
    }
    ctx.restore();
  }
  function current(ctx,p,w,h,view){
    var site=view.seaSurface,flow=site.toward;
    if(!flow){
      var q=G.Hydro.at(view.point[0],view.point[1]);if(!q)return;
      flow=site.kind==='bore'?[-q.flow[0],-q.flow[1]]:q.flow;
    }
    ctx.save();ctx.rotate(Math.atan2(-flow[1],flow[0]));
    var reach=Math.max(w,h);
    if(site.kind!=='river'){tidalFront(ctx,p,reach,reach);ctx.restore();return;}
    for(var i=0;i<15;i++){
      var seed=frac(i*.618034),t=frac(p+seed),fade=Math.sin(t*Math.PI);
      var x=(t-.5)*reach,y=(frac(i*.754878)-.5)*reach;
      if(i<3){
        x=(t-.5)*reach*.25;y=(i-1)*h*.032;
      }
      ctx.strokeStyle='rgba(170,205,194,'+(.28*fade)+')';
      ctx.lineWidth=Math.max(.6,w*.005);ctx.lineCap='round';
      ctx.beginPath();
      ctx.moveTo(x-w*.053,y);ctx.quadraticCurveTo(x,y+h*.018*Math.sin(t*tau),x+w*.061,y-h*.009);
      ctx.stroke();
    }ctx.restore();
  }
  function maskKey(view){
    return [view.point[0],view.point[1],view.seaSurface.span,view.seaSurface.aspect,G.FX.natureSea.maskSamples].join(',');
  }
  A.makeMask=function(d,view,measure){
    var site=view.seaSurface,width=site.span,height=width*site.aspect;
    var size=G.FX.natureSea.maskSamples,c=document.createElement('canvas');
    c.width=size;c.height=Math.round(size*site.aspect);
    var ctx=c.getContext('2d'),img=ctx.createImageData(c.width,c.height),key=maskKey(view);
    var ready=!measure&&G.NATURE_WATER_MASKS&&G.NATURE_WATER_MASKS[d.id];
    if(ready&&ready[0]===key){
      var bytes=atob(ready[1]),offset=3;
      for(var i=0;i<bytes.length;i+=2){
        var count=bytes.charCodeAt(i),value=bytes.charCodeAt(i+1);
        for(var j=0;j<count;j++,offset+=4)img.data[offset]=value;
      }
    }else{
      var center=view.point,lift=G.Terrain.lift(center[0],center[1]);
      for(var y=0;y<c.height;y++)for(var x=0;x<c.width;x++){
        var lon=G.Geo.wrapLon(center[0]+((x+.5)/c.width-.5)*width);
        var lat=center[1]+lift+(.5-(y+.5)/c.height)*height;
        var at=G.Terrain.unproject(lon,lat),wet;
        if(site.kind==='lake')wet=Number(G.Terrain.isLake(at[0],at[1]));
        else if(G.LANDSCAPE_RIVERS[d.id]){
          var channel=G.Hydro.at(at[0],at[1]);
          wet=channel?G.U.smooth(.0001,width/size,-channel.signed):0;
        }else wet=G.U.smooth(.0005,width/size*2,-G.Geo.baseSdf(at[0],at[1])/G.Geo.TEX_PER_DEG);
        img.data[(y*c.width+x)*4+3]=255*wet;
      }
    }
    ctx.putImageData(img,0,0);return {key:key,canvas:c};
  };
  function waterMask(d,view){
    // 확대 상한에서도 같은 물가 판의 가운데를 쓴다.
    if(!cache.has(d.id))cache.set(d.id,A.makeMask(d,view,false).canvas);
    return cache.get(d.id);
  }
  var buffer;
  A.draw=function(ctx,d,x,y,view,zoom,time){
    var m=view.metrics,site=view.seaSurface,kind=site.kind,p=frac(time/G.FX.natureSea.periods[kind]);
    if((kind==='lake'||kind==='river'||kind==='bore')&&G.Hydro.season(null,view.point[0],view.point[1]).frozen)return;
    var alpha=ctx.globalAlpha;
    if((d.alwaysMirage||d.mirage50)&&G.Disc.mirageNow(d)&&G.Mirage)alpha*=G.Mirage.mapAlpha(d);
    if(!alpha)return;
    function draw(target,cx,cy){
      target.save();target.translate(cx,cy);
      if(kind==='vortex')vortex(target,p,m.width,m.height);
      else if(kind==='weed')weed(target,p,m.width,m.height);
      else if(kind==='curtain')curtain(target,p,m.width,m.height);
      else if(kind==='river'||kind==='bore'||kind==='estuary')current(target,p,m.width,m.height,view);
      else if(kind==='bluehole'||kind==='shoal'||kind==='reef'||kind==='ridge')bedWater(target,p,m.width,m.height,site);
      else sheen(target,p,m.width,m.height,kind==='glow');
      target.restore();
    }
    ctx.save();ctx.globalAlpha=alpha;
    if(site.mask){
      if(!buffer)buffer=document.createElement('canvas');
      var w=Math.max(1,Math.ceil(m.width)),h=Math.max(1,Math.ceil(m.height));
      if(buffer.width!==w)buffer.width=w;if(buffer.height!==h)buffer.height=h;
      var layer=buffer.getContext('2d');layer.clearRect(0,0,w,h);
      if(G.BiomeArt)G.BiomeArt.water(layer,view,w,h,p);
      draw(layer,w/2,h/2);
      var mask=waterMask(d,view),ratio=Math.min(1,m.width/(zoom*site.span)),sw=mask.width*ratio,sh=mask.height*ratio;
      layer.globalCompositeOperation='destination-in';layer.drawImage(mask,(mask.width-sw)/2,(mask.height-sh)/2,sw,sh,0,0,w,h);
      layer.globalCompositeOperation='source-over';ctx.drawImage(buffer,x+m.left,y+m.top,m.width,m.height);
    }else draw(ctx,x,y);
    ctx.restore();
  };
})(window.G=window.G||{});
