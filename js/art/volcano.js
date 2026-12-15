/* 실제 화산 좌표에 얹는 분화구와 산기슭. 보이는 곳의 그림만 미리 그려 재사용한다. */
(function(G){
  'use strict';
  var A=G.VolcanoArt={},U=G.U,cache=new Map(),TAU=Math.PI*2;
  var profiles=[
    {width:1,height:.90,bowl:.18,slope:1.38},
    {width:1.22,height:.55,bowl:.25,slope:2.1},
    {width:1.05,height:.61,bowl:.36,slope:1.33},
    {width:1.16,height:.36,bowl:.28,slope:1.1}
  ];
  var discoveries=G.LANDSCAPE_VOLCANOES, scenic=G.LANDSCAPE_CRATERS;
  var sites=G.VOLCANOES.concat(Object.values(scenic));
  var siteIds={},discoveryFor={};
  sites.forEach(function(v){siteIds[v.id]=v;});
  Object.keys(discoveries).forEach(function(id){discoveryFor[discoveries[id]]=id;});
  Object.keys(scenic).forEach(function(id){discoveryFor[scenic[id].id]=id;});
  var rock={
    desert:[132,103,77],steppe:[112,100,72],grass:[94,92,71],forest:[76,88,62],
    jungle:[65,83,58],mountain:[99,96,86],tundra:[110,109,105],snow:[137,142,145],ice:[141,151,155]
  };
  function conf(){return G.FX.groundDisaster.volcano;}
  A.skin=function(site){
    var c=conf(),local=c.craterLakes[site.id]||c.summitArt[discoveryFor[site.id]]||c.nearbyArt[site.id];
    // 넓은 칼데라와 갈라진 지형은 개별 지형을 계산해 그린다.
    if(local||site.shape>1||!G.Terrain||!G.Terrain.ready||!G.TerrainArt||!G.TerrainArt.metrics(c.cones.bare.sprite,1))return local;
    var ground=G.Geo.terrain(site.lon,site.lat);
    if(site.elevation>G.Terrain.heightLimits(site.lat).snow||ground==='ice')return c.cones.snow;
    if(site.shape===1)return c.cones.broad;
    return ground==='jungle'||ground==='forest'||ground==='grass'?c.cones.green:c.cones.bare;
  };
  A.radius=function(site,zoom){
    var c=conf(), scale=site?U.clamp(.72+site.elevation/9900,.73,1.27):1;
    if(site&&site.smallIsland)scale*=.52;
    if(site&&G.Geo.ready){
      var coast=G.Geo.sdf(site.lon,site.lat)/G.Geo.TEX_PER_DEG;
      scale*=.48+.52*U.smooth(0,.12,coast);
    }
    var nearby=site&&c.nearbyArt[site.id];
    return Math.min(c.maxRadius,zoom*c.scale*scale)*(nearby&&nearby.radiusScale||1);
  };
  A.landmark=function(id,zoom){
    if(!zoom)return null;
    return scenic[id]||siteIds[discoveries[id]];
  };
  function color(rgb,luminance,alpha){
    var shade=rgb.map(function(n){return Math.round(U.clamp(n*luminance,0,255));});
    return 'rgba('+shade.join(',')+','+alpha+')';
  }
  function point(p){return [152+p[0]*77,84+(p[1]*.56-p[2])*77];}
  function path(ctx,pts){
    ctx.beginPath();
    pts.forEach(function(p,i){p=point(p);if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);});
    ctx.closePath();
  }
  function lithology(site){
    var terrain=G.Geo.terrain(site.lon,site.lat), climate=G.Geo.climate(site.lon,site.lat);
    var snowy=terrain==='ice'||terrain==='snow'||(Math.abs(site.lat)>36&&site.elevation>2900);
    return {ground:rock[terrain]||rock.grass,
      core:climate.t<.25?[84,80,79]:[98,81,66],snow:snowy};
  }
  // 지층의 가는 결 사이로 퇴적재와 돌의 색이 얼룩처럼 이어지게 한다.
  function* grain(ctx,w,h,seed){
    var image=ctx.getImageData(0,0,w,h), data=image.data, rng=U.makeRng(seed);
    var grid=Float32Array.from({length:40*29},rng);
    function noise(x,y){
      var i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,k=j*40+i;
      return U.lerp(U.lerp(grid[k],grid[k+1],u),U.lerp(grid[k+40],grid[k+41],u),v);
    }
    for(var y=55;y<h;y++){
      if(y%conf().grainRows===0)yield;
      for(var x=0;x<w;x++){
        var i=4*(y*w+x);
        if(!data[i+3])continue;
        var u=x/w,v=y/h, direction=(u-.5)/(.42+.92*v);
        var bed=noise(u*13,v*11), grit=noise(u*36,v*24);
        var ribs=noise(U.clamp(direction*28+18,0,38),8+v*3.2);
        var shade=(bed-.50)*28+(grit-.5)*20+(ribs-.5)*28+(rng()-.50)*14;
        for(var k=0;k<3;k++)data[i+k]=data[i+k]+shade;
      }
    }
    ctx.putImageData(image,0,0);
  }
  function* build(site){
    var canvas=document.createElement('canvas');canvas.width=304;canvas.height=232;
    // 곧바로 결을 넣으려고 픽셀을 읽는다. 앞서 그린 바다까지 GPU에서 마치기를 기다리지 않는다.
    var ctx=canvas.getContext('2d',{willReadFrequently:true}), rng=U.makeRng(site.id), land=lithology(site);
    var profile=conf().relief[discoveryFor[site.id]]||profiles[site.shape],lake=conf().craterLakes[site.id];
    var bowl=lake?lake.bowl:profile.bowl,rough=profile.rough==null?1:profile.rough;
    if(lake||profile.rock)land.core=lake?lake.rock:profile.rock;
    var count=59, ring=[], faces=[], ridge=[], rockTone=[];
    var seed=rng()*12, direction=rng()*TAU, oval=site.shape===3?.48:.72+rng()*.31;
    for(var i=0;i<count;i++){
      ridge.push(((rng()-.5)*.17+.10*Math.sin(i*.53+seed))*rough);rockTone.push(.92+rng()*.16);
    }
    // 분화구 안쪽에서 흙과 숲이 있는 산기슭까지 이은 바위 능선.
    var bands=[bowl*(lake ? .75 : .53),bowl,U.lerp(bowl,.60,.47),.60,.78,.97,1.32];
    bands.forEach(function(r,k){
      var verts=[];
      for(var i=0;i<count;i++){
        var a=i*TAU/count+.09*Math.sin(k*.8+i*.32), slump=Math.cos(a-direction), jag=ridge[i];
        var w=r*profile.width*(1+jag*(k===0?1.1:.67)+rough*(.18*Math.sin(a*3+seed)+.11*slump));
        var z=k===0?-.075+ridge[i]*.25:
          -profile.height*(1-Math.pow(Math.max(0,1-(r-bowl)/(1.18-bowl)),profile.slope));
        if(k>0)z+=(.17+.38*Math.sin(Math.PI*r))*jag;
        if(profile.spur&&k>1){
          var spur=profile.spur,spread=conf().spurSpread;
          var radial=(r-spur[0])/spread[0],angle=Math.sin((a-spur[1])/2)*2/spread[1];
          z+=spur[2]*Math.exp(-radial*radial-angle*angle);
        }
        verts.push([Math.cos(a)*w+(k>1?.17*slump*r*rough:0),Math.sin(a)*w*oval,z]);
      }
      ring.push(verts);
    });
    var basin=[];
    ring[0].forEach(function(p){basin.push(p);});
    path(ctx,basin);ctx.fillStyle=color(land.core,.34,1);ctx.fill();
    for(var j=1;j<ring.length;j++){
      yield;
      for(var n=0;n<count;n++){
        var m=(n+1)%count, a=ring[j-1][n],b=ring[j][n],d=ring[j][m],c=ring[j-1][m];
        var ex=b[0]-a[0],ey=b[1]-a[1],ez=b[2]-a[2],fx=c[0]-a[0],fy=c[1]-a[1],fz=c[2]-a[2];
        var nx=ey*fz-ez*fy,ny=ez*fx-ex*fz,nz=ex*fy-ey*fx;
        var light=(.57+(-nx*.37-ny*.43+nz*.82)/Math.max(.001,Math.hypot(nx,ny,nz))*.28)*rockTone[n];
        if(j===1)light*=.76;
        var blend=U.smooth(1,6,j);
        var rgb=land.core.map(function(v,i){return U.lerp(v,land.ground[i],blend);});
        if((land.snow||lake&&lake.snow)&&j<=5){
          var snow=U.clamp(.40+.29*Math.sin(n*.58+seed)+.15*rng()-(j-2)*.15,0,.64);
          if(j===1)snow*=.18;
          if(lake)snow*=lake.snow;
          rgb=rgb.map(function(v,i){return U.lerp(v,[200,205,205][i],snow);});
        }
        faces.push({pts:[a,b,d,c], shade:rgb, light:light+.27,
          edge:j===ring.length-1, depth:(a[1]+b[1]+c[1]+d[1])*.25+(a[2]+b[2]+c[2]+d[2])*.13});
      }
    }
    faces.sort(function(a,b){return a.depth-b.depth;});
    for(var fi=0;fi<faces.length;fi++){
      if(fi%conf().faceBatch===0)yield;
      var f=faces[fi];
      path(ctx,f.pts);
      if(f.edge){
        var a=point(f.pts[0]),b=point(f.pts[1]),c=point(f.pts[2]),d=point(f.pts[3]);
        var fade=ctx.createLinearGradient((a[0]+d[0])/2,(a[1]+d[1])/2,(b[0]+c[0])/2,(b[1]+c[1])/2);
        fade.addColorStop(0,color(f.shade,f.light,.94));fade.addColorStop(1,color(f.shade,f.light,0));
        ctx.fillStyle=fade;
      }else{
        var inner=point(f.pts[0]),outer=point(f.pts[2]);
        var grad=ctx.createLinearGradient(inner[0],inner[1],outer[0],outer[1]);
        grad.addColorStop(0,color(f.shade,f.light*(.91+.09*rng()),1));
        grad.addColorStop(1,color(f.shade,f.light*(.97+.13*rng()),1));
        ctx.fillStyle=grad;ctx.strokeStyle=grad;ctx.lineJoin='bevel';ctx.lineWidth=.73;ctx.stroke();
      }
      ctx.fill();
    }
    ctx.globalCompositeOperation='source-atop';
    for(var i=0;i<890;i++){
      if(i%conf().faceBatch===0)yield;
      var x=18+rng()*268,y=62+rng()*152,h=.25+rng()*1.24;
      ctx.fillStyle=i%3?'rgba(32,25,20,.17)':'rgba(229,215,194,.18)';
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(x-152)*.047,y+h*2.6);
      ctx.lineTo(x+h*1.5,y+h*.33);ctx.fill();
    }
    yield* grain(ctx,canvas.width,canvas.height,site.id+901);
    if(lake){
      var water=ctx.createLinearGradient(0,68,0,99);
      water.addColorStop(0,lake.water[0]);water.addColorStop(1,lake.water[1]);
      path(ctx,basin);ctx.fillStyle=water;ctx.fill();
    }
    return canvas;
  }
  // 바위와 분화구는 날짜와 무관하다. 계절에 따른 눈은 summitPicture에서 별도로 입힌다.
  var pending=new Map();
  function pictureFor(v,until){
    if(cache.has(v.id))return cache.get(v.id);
    if(until!=null&&performance.now()>=until)return null;
    var steps=pending.get(v.id), part;
    if(!steps){
      if(pending.size>=conf().terrainCache)pending.delete(pending.keys().next().value);
      pending.set(v.id,steps=build(v));
    }
    do {part=steps.next();} while(!part.done&&(until==null||performance.now()<until));
    if(!part.done)return null;
    pending.delete(v.id);
    if(cache.size>=conf().terrainCache)cache.delete(cache.keys().next().value);
    cache.set(v.id,part.value);
    return part.value;
  }
  A.prepare=function(cam){
    if(!G.Geo.ready||cam.zoom<=conf().minZoom)return true;
    var until=performance.now()+G.FX.loop.workBudgetMs;
    for(var i=0;i<sites.length;i++){
      var v=sites[i];
      if(Math.abs(v.lat-cam.lat)>630/cam.zoom||Math.abs(G.Geo.wrapLon(v.lon-cam.lon))>910/cam.zoom)continue;
      if(!summitPicture(v,true)&&!pictureFor(v,until))return false;
    }
    return true;
  };
  var summitPictures=new Map();
  A.metrics=function(site,r){
    var skin=A.skin(site),w=r*2.5;
    var size=skin&&G.TerrainArt&&G.TerrainArt.metrics(skin.sprite,w);
    if(!size)return {width:w,height:r*1.7,left:-w/2,right:w/2,top:-r*.18,base:r*1.52,radius:r};
    var h=skin.aspect?w*skin.aspect:size.height,left=-w*skin.center[0],top=-h*skin.center[1];
    return {width:w,height:h,left:left,right:left+w,top:top,base:top+h,radius:r};
  };
  function summitPicture(v,wintry){
    var skin=A.skin(v);
    if(!skin||!G.TerrainArt)return null;
    var month=G.Game&&G.Game.state&&G.Game.state.date?G.Game.state.date.m:5;
    var season=wintry&&(skin.summerSprite||skin.frost)?Math.round(G.FX.natureAir.season[(month-1+(v.lat<0?6:0))%12]*4):0;
    var key=skin.sprite+'-'+season;
    if(summitPictures.has(key))return summitPictures.get(key);
    var w=360,size=G.TerrainArt.metrics(skin.sprite,w);if(!size)return null;
    var c=document.createElement('canvas');c.width=w;c.height=Math.round(skin.aspect?w*skin.aspect:size.height);
    var ctx=c.getContext('2d');
    if(!G.TerrainArt.sprite(ctx,skin.summerSprite||skin.sprite,0,0,c.width,c.height))return null;
    if(skin.summerSprite&&season){
      ctx.globalAlpha=season/4;ctx.globalCompositeOperation='source-atop';
      if(!G.TerrainArt.sprite(ctx,skin.sprite,0,0,c.width,c.height))return null;
    }else if(season&&skin.frost){
      var dust=document.createElement('canvas');dust.width=w;dust.height=c.height;
      var snow=dust.getContext('2d'),image=snow.createImageData(w,c.height),clear=skin.frostClear||skin.lakeRadius;
      for(var y=0;y<c.height;y++)for(var x=0;x<w;x++){
        var u=x/w,t=y/c.height,dx=(u-skin.center[0])/clear[0],dy=(t-skin.center[1])/clear[1];
        var n=G.Geo.vnoise(u*34,t*17)*.62+G.Geo.vnoise(u*93,t*41)*.38;
        var ridge=Math.abs(u-skin.center[0])*.72+t*.83;
        var cover=U.smooth(.03,.31,season*.17-ridge+(n-.5)*.41)*U.smooth(.92,1.20,Math.hypot(dx,dy));
        var k=(y*w+x)*4;image.data[k]=219+n*28;image.data[k+1]=229+n*18;image.data[k+2]=235+n*15;
        image.data[k+3]=255*cover*skin.frost;
      }
      snow.putImageData(image,0,0);ctx.globalCompositeOperation='source-atop';ctx.drawImage(dust,0,0);
    }
    summitPictures.set(key,c);return c;
  }
  A.drawChart=function(ctx,site,x,y,radius){
    var relief=summitPicture(site,false);
    if(relief){var m=A.metrics(site,radius);ctx.drawImage(relief,x+m.left,y+m.top,m.width,m.height);return;}
    var im=pictureFor(site),s=radius/77;
    ctx.drawImage(im,x-152*s,y-84*s,im.width*s,im.height*s);
  };
  A.map=function(ctx,cam,toScreen){
    var c=conf();
    if(!G.Geo.ready)return;
    var opacity=U.smooth(c.minZoom,c.fullZoom,cam.zoom);
    ctx.save();
    var viewX=910/cam.zoom,viewY=630/cam.zoom,visible=[],until=performance.now()+G.FX.loop.workBudgetMs;
    for(var i=0;i<sites.length;i++){
      var v=sites[i];
      if(Math.abs(v.lat-cam.lat)>viewY||Math.abs(G.Geo.wrapLon(v.lon-cam.lon))>viewX)continue;
      var known=discoveryFor[v.id]&&G.Disc&&G.Disc.foundByMe(discoveryFor[v.id]);
      if(!opacity&&!known)continue;
      var at=toScreen(v.lon,v.lat),radius=A.radius(v,cam.zoom),r=radius/77;
      var relief=summitPicture(v,true),picture=relief||pictureFor(v,until),m=relief&&A.metrics(v,radius);
      if(!picture)continue;
      var rect=m?[at[0]+m.left,at[1]+m.top,m.width,m.height]:[at[0]-152*r,at[1]-84*r,picture.width*r,picture.height*r];
      var foot=m?rect[1]+m.height*c.artFoot:at[1]+r*55;
      var d=discoveryFor[v.id]&&G.DISC&&G.DISC[discoveryFor[v.id]];
      var base=d&&{point:[v.lon,v.lat],volcano:true,metrics:{
        left:rect[0]-at[0],top:rect[1]-at[1],width:rect[2],height:rect[3]}};
      visible.push({key:'volcano:'+v.id,picture:picture,rect:rect,foot:foot,alpha:known?1:opacity,base:base,at:at,d:d});
    }
    // 가까이 붙은 서로 다른 화산과 숲도 실제 비탈의 발치를 따라 뒤에서부터 그린다.
    visible.sort(function(a,b){return a.foot-b.foot;});
    visible.forEach(function(layer){
      var rect=layer.rect;ctx.globalAlpha=layer.alpha;
      G.TerrainArt.withForeground(ctx,rect,layer.foot,function(target){
        if(layer.base&&G.BiomeArt)G.BiomeArt.site(target,layer.d,layer.base,layer.at[0],layer.at[1],cam.zoom,false);
        target.drawImage(layer.picture,rect[0],rect[1],rect[2],rect[3]);
        if(layer.base&&G.BiomeArt)G.BiomeArt.site(target,layer.d,layer.base,layer.at[0],layer.at[1],cam.zoom,true);
      },layer.foot,layer.key);
    });
    ctx.restore();
  };
})(window.G=window.G||{});
