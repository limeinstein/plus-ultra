/* 강을 따라 일정 거리마다 놓은 여울. 바닥 돌은 지면에 고정하고 포말과 낙수만 흘려보낸다. */
(function(G){
  'use strict';
  var R=G.RiverArt={},cache=null,stats={};
  var tau=Math.PI*2;
  function clamp(x){return Math.max(0,Math.min(1,x));}
  function hash(a,b){return G.Geo.hash2(a,b);}
  function settings(){return G.FX.terrainWorld.fresh.rapids;}
  R.stats=function(){return Object.assign({},stats);};
  R.clear=function(){cache=null;};
  // 화면의 한 점에 입자를 쌓지 않는다. 수로의 누적 거리를 기준으로 카메라가 돌아와도 같은 돌을 찾는다.
  function survey(cam,w,h,f){
    var sx=w/cam.zoom+2*f.margin,sy=h/cam.zoom+2*f.margin;
    var land=G.Terrain,hydro=G.Hydro,wrap=G.Geo.wrapLon;
    var table=hydro.rasterSegments(cam.lon,cam.lat,sx,sy,true),a=table.data,sites=[];
    for(var i=0;i<a.length;i+=10){
      if(a[i+6]>=192)continue;
      var x0=a[i]+table.rect[0],y0=a[i+1]+table.rect[1],dx=a[i+2]-a[i],dy=a[i+3]-a[i+1];
      var start=a[i+8],end=a[i+9],length=Math.hypot(dx,dy);
      if(!length||end===start||!Number.isFinite(start+end))continue;
      var turn=end>start?1:-1,ux=turn*dx/length,uy=turn*dy/length;
      var first=Math.floor(Math.min(start,end)/f.spacing),last=Math.ceil(Math.max(start,end)/f.spacing);
      for(var k=first;k<last;k++){
        // 이웃 선분에서도 같은 표본을 고르되 일정한 간격으로 도장이 찍히지 않게 한다.
        var t=((k+f.jitter*hash(k,23))*f.spacing-start)/(end-start);
        if(t<0||t>=1)continue;
        var x=wrap(x0+t*dx),y=y0+t*dy;
        var ix=Math.round(x*100),iy=Math.round(y*100),seed=hash(ix,iy);
        if(seed>f.density||Math.abs(wrap(x-cam.lon))>sx*.5||Math.abs(y-cam.lat)>sy*.5)continue;
        var half=a[i+4]+(a[i+5]-a[i+4])*t,off=(hash(ix,iy+791)-.5)*half*f.scatter;
        x=wrap(x-uy*off);y+=ux*off;
        if(land.nearLake(x,y)||land.isLake(x,y)||G.Geo.baseSdf(x,y)<=0)continue;
        var q=hydro.at(x,y);
        if(!q||q.strait||q.signed>-f.gap||Math.abs(q.half-half)>.005||hydro.crossing(x,y,q))continue;
        var bank=Math.min(-q.signed,G.Geo.baseSdf(x,y)/G.Geo.TEX_PER_DEG);
        var reach=f.slopeReach;
        var high=land.coarseHeight(x,y);
        var fall=Math.abs(land.coarseHeight(wrap(x-ux*reach),y-uy*reach)-
                          land.coarseHeight(wrap(x+ux*reach),y+uy*reach));
        var energy=clamp(fall/f.slope+high/f.elevation);
        var force=(1-G.U.smooth(f.width[0],f.width[1],half))*(f.base+energy*(1-f.base));
        // 넓은 강심은 돌과 낙수 없이 길게 끊어지는 잔물결만 둔다.
        var rock=!q.route&&hash(ix-59,iy+13)<force*f.rockChance;
        sites.push({x:x,y:y,dx:ux,dy:-uy,seed:seed,force:force,rock:rock,room:bank});
      }
    }
    return {x:cam.lon,y:cam.lat,sx:sx,sy:sy,sites:sites};
  }
  function ripple(c,x,y,w,h,s,a){
    c.globalAlpha=a;c.beginPath();c.moveTo(x,y-w);
    c.bezierCurveTo(x-h,y-w*.74,x-h*.8,y+w*.34,x+s,y+w);
    c.stroke();
  }
  function drawPatch(c,p,t,r,zoom,opacity,f){
    var pulse=t*f.frequency*(.76+.45*p.seed)+p.seed*39,force=p.force;
    // 물살은 하류를 향하고 물방울의 높이는 화면 위로 잰다.
    c.save();c.transform(p.dx,p.dy,-p.dy,p.dx,0,0);
    c.lineCap='round';c.strokeStyle=f.white;c.lineWidth=Math.min(1.25,Math.max(.65,zoom*f.line));
    for(var n=0;n<3;n++){
      var phase=(pulse*.54+n*.353)%1;
      var crest=Math.sin(phase*Math.PI);
      ripple(c,r*(phase*1.12-.58),r*(n-1)*.19,r*(.18+.31*phase),r*.18,r*.09,opacity*crest*f.stroke);
    }
    if(!p.rock){c.restore();return;}
    var size=r*(.12+.07*p.seed);
    c.globalAlpha=.88*opacity;c.fillStyle=f.stone;
    c.beginPath();c.ellipse(-r*.16,0,size,size*.79,.41,0,tau);c.fill();
    c.fillStyle=f.wet;c.beginPath();c.ellipse(-r*.21,-size*.29,size*.67,size*.38,.16,0,tau);c.fill();
    // 상류에서 돌에 부딪혀 양옆으로 갈라지는 물거품.
    ripple(c,-r*.052,0,r*.33,r*.45,r*.08,opacity*(.59+.24*Math.sin(pulse*tau)));
    for(var side=-1;side<=1;side+=2){
      for(var i=0;i<f.foam;i++){
        var u=(pulse*.82+i*.618+side*.13+1)%1;
        var cross=side*(.18+.22*u+.054*Math.sin(17*u+12*i));
        var x=r*(-.23+.89*u),y=cross*r;
        c.globalAlpha=opacity*(1-u*u)*(.76+.18*Math.sin(i+pulse*5));
        c.beginPath();c.moveTo(x,y);c.lineTo(x+size*(.18+u*.55),y+side*size*.17);c.stroke();
      }
    }
    c.restore();
    // 튀어 오른 물방울이 포물선을 그리다 수면에 닿으면 파문이 번진다.
    c.fillStyle=f.white;c.strokeStyle=f.white;
    for(var j=0;j<f.drops;j++){
      var age=(pulse+3.0+j*.381)%1;
      var spread=Math.sin(j*16.8+p.seed*27),across=spread*r*(.09+age*.49);
      var forward=r*(age*(.32+.19*Math.sin(17*j))-.23);
      var px=forward*p.dx-across*p.dy,py=forward*p.dy+across*p.dx;
      var z=r*f.rise*force*(.5+.5*Math.cos(j*3.1+p.seed))*4*age*(1-age);
      c.globalAlpha=opacity*(1-age*age)*(.69+.31*force);
      var d=Math.min(f.dropMax,r*(.04+.051*(.5+.5*spread)));
      c.beginPath();c.ellipse(px,py-z,d,d*(1+Math.abs(.5-age)),0,0,tau);c.fill();
      if(age>.77){
        c.lineWidth=.67;c.beginPath();c.ellipse(px,py,(age-.76)*r,(age-.76)*r*.39,0,0,tau);c.stroke();
      }
    }
  }
  R.draw=function(ctx,cam,screen,time){
    var f=settings(),w=G.Viewport.width,h=G.Viewport.height,z=cam.zoom;
    stats={waves:0,rocks:0,drops:0};
    if(!f.enabled||z<=f.zoom[0]||!G.Hydro.ready)return;
    var bound=f.margin*.25;
    if(!cache||Math.abs(G.Geo.wrapLon(cam.lon-cache.x))+w/(2*z)+bound>cache.sx*.5||
       Math.abs(cam.lat-cache.y)+h/(2*z)+bound>cache.sy*.5)cache=survey(cam,w,h,f);
    var opacity=G.U.smooth(f.zoom[0],f.zoom[1],z)*ctx.globalAlpha;
    ctx.save();
    for(var i=0;i<cache.sites.length;i++){
      var p=cache.sites[i],at=screen(p.x,p.y);
      if(at[0]<-32||at[0]>w+32||at[1]<-32||at[1]>h+32||G.Hydro.season(null,p.x,p.y).frozen)continue;
      var r=Math.min(f.maxRadius,(p.room*z-1)*.85,z*f.radius);
      if(r<2)continue;
      ctx.save();ctx.translate(at[0],at[1]);
      if(p.rock){
        // 둑까지 남은 원 안에 공중의 물방울과 파문을 함께 담는다.
        ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.clip();
      }
      drawPatch(ctx,p,time,r,z,opacity,f);ctx.restore();
      stats.waves++;if(p.rock){stats.rocks++;stats.drops+=f.drops;}
    }
    ctx.restore();
  };
})(window.G=window.G||{});
