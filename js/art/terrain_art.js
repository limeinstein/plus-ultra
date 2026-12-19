/* 지도 배율이 달라져도 같은 좌표의 수목과 지형 부품을 같은 원화로 그린다. */
(function(G){
  'use strict';
  var A=G.TerrainArt={},data=G.TERRAIN_ART,images=[],chunks=new Map(),crossingArt=new Map(),last=null,plate=null,scratch=null,fadeHole=null,styleJson='',styleAt=-1e9;
  var plateJob=null,spareCanvas=null;
  var chunkStyle=null,detailTiles=new Map(),foliageView=null,wildlifeView=null,depthView=null;
  var unitCanvas=null,plantsCanvas=null,stats={trees:0,candidates:0,buildMs:0,drawMs:0};
  var foliage=/^(?:tree-|detail-(?:grass|shrub|snowshrub|fern|fanpalm|broadleaf|bankleaves|reeds|reed-tall|miscanthus|wheat|barley|cactus)-)/;
  var soilPatterns=new WeakMap(),regions=G.BiomeArt;
  var nativePart=/^detail-(herb|relief|stonelet|tuft)-/;
  function fx(){return G.FX.terrainWorld;}
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function hash(x,y){return G.Geo.hash2(x,y);}
  function coverCells(x,y,w,h,each){
    var side=G.FX.party.cover.bucket;
    for(var j=Math.floor(y/side);j<=Math.floor((y+h)/side);j++){
      for(var i=Math.floor(x/side);i<=Math.floor((x+w)/side);i++)each(i+':'+j);
    }
  }
  function prepareLayer(canvas,w,h,scale,x,y){
    if(canvas.width<w)canvas.width=w;
    if(canvas.height<h)canvas.height=h;
    var c=canvas.getContext('2d');c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
    c.clearRect(0,0,w,h);c.setTransform(scale,0,0,scale,-x*scale,-y*scale);return c;
  }
  // 앞에 서 있는 나무와 풀만 대원의 윤곽 안에 겹친다. 옆의 숲과 뒤쪽 나무의 명암은 이어진다.
  var coverSeen=new Set(),coverMasks=new Map();
  function maskMatches(m,l,t,w,h,it,dx,dy,ratio,scale){
    return m&&m.plate===stats.plateBuilds&&m.ratio===ratio&&m.scale===scale&&m.w===w&&m.h===h&&
      Math.abs(m.left-(l-dx))<1e-6&&Math.abs(m.top-(t-dy))<1e-6&&
      Math.abs(m.foot-(it.y-dy))<1e-6&&Math.abs(m.ground-(it.groundY-dy))<1e-6;
  }
  function coverMember(ctx,it,rect,draw,tiles,dx,dy,ratio,fade){
    var padding=it.leader?2:0;
    // 고정 경관은 숲 판을 기준으로 화소 경계를 맞춘다. 걸어갈 때도 앞을 가린 잎은 같은 자리에 남는다.
    var ox=it.maskKey?dx:0,oy=it.maskKey?dy:0;
    var left=Math.floor(rect[0]-ox)-padding,top=Math.floor(rect[1]-oy)-padding;
    var l=left+ox,t=top+oy;
    var w=Math.ceil(rect[0]+rect[2]-ox)-left+padding,h=Math.ceil(rect[1]+rect[3]-oy)-top+padding;
    var scale=G.Game&&G.Game.overlayScale||1,sw=Math.ceil(w*scale),sh=Math.ceil(h*scale);
    var cached=it.maskKey&&coverMasks.get(it.maskKey),unit;
    // 같은 숲 판에서 같은 위치에 겹친 잎의 윤곽만 보관한다. 경관과 날씨는 계속 움직인다.
    if(maskMatches(cached,l,t,w,h,it,dx,dy,ratio,scale)){
      if(!cached.canvas){draw(ctx);return false;}
      unit=prepareLayer(unitCanvas,sw,sh,scale,l,t);draw(unit);
      unit.setTransform(1,0,0,1,0,0);unit.globalCompositeOperation='destination-out';
      unit.globalAlpha=fade*G.FX.natureLandmark.foliageOpacity;unit.drawImage(cached.canvas,0,0);
      ctx.drawImage(unitCanvas,0,0,sw,sh,l,t,sw/scale,sh/scale);
      return true;
    }
    var look=G.FX.party.cover,plants=[];
    tiles.forEach(function(view){
      var s=view.scale*ratio,ox=view.x*ratio+dx,oy=view.y*ratio+dy;
      var left=(l-ox)/s,top=(t-oy)/s,right=left+w/s,bottom=top+h/s;
      var tile=view.tile;
      if(right<tile.left||left>tile.right||bottom<tile.top||top>tile.bottom)return;
      var seen=coverSeen;seen.clear();
      coverCells(left,top,w/s,h/s,function(key){
        var list=tile.grid.get(key);
        if(list)list.forEach(function(p){
          var solid=it.landmark&&p.form==='cactus',foot=oy+p.foot*s;
          var minFoot=solid?it.groundY:it.y+look.footGap;
          if(seen.has(p)||foot<=minFoot||p.x>=right||p.x+p.w<=left||p.y>=bottom||p.y+p.h<=top)return;
          seen.add(p);plants.push({id:p.id,shape:p.shape,tint:p.tint,group:p.group,x:ox+p.x*s,y:oy+p.y*s,w:p.w*s,h:p.h*s,foot:foot,opacity:p.opacity,solid:solid});
        });
      });
    });
    coverSeen.clear();
    var entry;
    if(it.maskKey&&sw*sh<=G.FX.mapRuins.coverPixels){
      entry={plate:stats.plateBuilds,ratio:ratio,scale:scale,w:w,h:h,left:l-dx,top:t-dy,foot:it.y-dy,ground:it.groundY-dy};
      if(!plants.length)saveMask(it.maskKey,entry);
    }
    if(!plants.length){draw(ctx);return false;}
    if(!unitCanvas){unitCanvas=document.createElement('canvas');plantsCanvas=document.createElement('canvas');}
    unit=prepareLayer(unitCanvas,sw,sh,scale,l,t);
    var leaves=prepareLayer(plantsCanvas,sw,sh,scale,l,t);
    draw(unit);
    var stems=[];
    plants.sort(function(a,b){return a.foot-b.foot;}).forEach(function(prop){
      if(prop.solid){stems.push(prop);return;}
      leaves.globalAlpha=prop.opacity;A.sprite(leaves,prop.id,prop.x,prop.y,prop.w,prop.h,prop.shape,prop.tint,prop.group);
    });
    if(it.landmark||it.camp||it.onFoot===false){
      // 명소 주변 비탈을 넓혀도 수관의 가림 높이는 원래 정상과 발치에 맞춘다.
      var zone=it.slope,mask=zone?leaves.createLinearGradient(0,zone[0],0,zone[0]+zone[1]):leaves.createLinearGradient(0,t,0,t+h);
      if(it.landmark){
        var slopes=G.FX.natureLandmark;
        // 건물은 지붕과 출입구가 읽히게 하고 앞쪽 수풀만 기단을 덮는다.
        var cover=zone&&zone[2];
        mask.addColorStop(0,'rgba(0,0,0,'+(cover?cover[0]:slopes.foliageSummit)+')');
        mask.addColorStop(.55,'rgba(0,0,0,'+(cover?cover[1]:slopes.foliageSlope)+')');
        mask.addColorStop(1,cover?'rgba(0,0,0,'+cover[2]+')':'#000');
      }else{
        mask.addColorStop(0,'rgba(0,0,0,'+look.upperAlpha+')');mask.addColorStop(.42,'rgba(0,0,0,'+look.upperAlpha+')');mask.addColorStop(.85,'#000');
      }
      leaves.globalAlpha=1;leaves.globalCompositeOperation='destination-in';leaves.fillStyle=mask;leaves.fillRect(l,t,w,h);
    }
    if(entry&&!stems.length){
      var cv=entry.canvas=cached&&cached.canvas||document.createElement('canvas');
      if(cv.width!==sw)cv.width=sw;
      if(cv.height!==sh)cv.height=sh;
      var maskCtx=cv.getContext('2d');maskCtx.globalCompositeOperation='copy';
      maskCtx.drawImage(plantsCanvas,0,0,sw,sh,0,0,sw,sh);saveMask(it.maskKey,entry);
    }
    var shade=it.camp?look.camp:it.leader?look.leader:it.onFoot===false?look.mount:look.follower;
    unit.setTransform(1,0,0,1,0,0);
    unit.globalCompositeOperation=it.landmark?'destination-out':'source-atop';
    unit.globalAlpha=fade*(it.landmark?G.FX.natureLandmark.foliageOpacity:shade);
    unit.drawImage(plantsCanvas,0,0,sw,sh,0,0,sw,sh);
    // 밑동이 앞에 있는 선인장은 줄기와 팔의 실제 윤곽만큼 경관과 그 위의 모래바람을 가린다.
    if(stems.length){
      unit.setTransform(scale,0,0,scale,-l*scale,-t*scale);
      stems.forEach(function(p){unit.globalAlpha=fade*p.opacity;A.sprite(unit,p.id,p.x,p.y,p.w,p.h,p.shape,p.tint,p.group);});
    }
    if(it.leader){
      // 짙은 잎에서도 대장의 자세를 읽을 수 있도록 몸 바깥에만 얇은 가장자리를 남긴다.
      leaves.setTransform(1,0,0,1,0,0);leaves.globalAlpha=1;leaves.globalCompositeOperation='source-over';leaves.clearRect(0,0,sw,sh);
      var edge=scale*look.leaderEdge;
      leaves.drawImage(unitCanvas,0,0,sw,sh,-edge,0,sw,sh);
      leaves.drawImage(unitCanvas,0,0,sw,sh,edge,0,sw,sh);
      leaves.drawImage(unitCanvas,0,0,sw,sh,0,-edge,sw,sh);
      leaves.drawImage(unitCanvas,0,0,sw,sh,0,edge,sw,sh);
      leaves.globalCompositeOperation='source-in';leaves.fillStyle=look.leaderEdgeColor;leaves.fillRect(0,0,sw,sh);
      unit.globalCompositeOperation='destination-over';unit.globalAlpha=fade;
      unit.drawImage(plantsCanvas,0,0,sw,sh,0,0,sw,sh);
    }
    ctx.drawImage(unitCanvas,0,0,sw,sh,l,t,sw/scale,sh/scale);
    return true;
  }
  function saveMask(key,entry){
    if(coverMasks.size>=G.FX.mapRuins.coverCache)coverMasks.delete(coverMasks.keys().next().value);
    coverMasks.set(key,entry);
  }
  function isOpenLand(biome){return biome>=7&&biome<=10||biome===12;}
  // 산기슭보다 앞에 뿌리를 내린 나무만 본래 숲 판에서 비쳐 보인다.
  A.withForeground=function(ctx,rect,foot,draw,groundY,maskKey,slope){
    if(!depthView){draw(ctx);return;}
    var v=depthView;
    coverMember(ctx,{landmark:true,maskKey:maskKey,slope:slope,y:foot,groundY:groundY==null?foot:groundY},rect,draw,v.tiles,v.dx,v.dy,v.ratio,v.fade);
  };
  function rockDetail(t,lon,lat,shore,slope,roll,look){
    if(t.biome===13)return null;
    if(roll<look.bankChance&&shore>=look.banks[0]&&shore<look.banks[1]){
      var river=G.Hydro.at(lon,lat);
      if(river&&river.signed>=look.banks[0]&&river.signed<look.banks[1])return 'cobbles';
    }
    var open=isOpenLand(t.biome);
    var chance=t.biome===11?look.tundraChance:slope>G.FX.terrainBiomes.stoneMinSlope?look.looseChance:
      open&&slope>look.outcropSlope?look.outcropChance:open?look.plainChance:0;
    if(roll>=chance||t.elevation>=G.Terrain.heightLimits(lat).snow)return null;
    var patch=G.Geo.vnoise(lon*2.7-14,lat*2.7+21);
    if(patch<.48)return null;
    if(t.biome===11)return 'erratic';
    if(slope>G.FX.terrainBiomes.stoneMinSlope)return 'talus';
    return slope>look.outcropSlope||patch>.65?'slab':'erratic';
  }
  // 밭을 낼 수 있는 도시만 날짜가 바뀔 때 확인한다. 남반구의 철과 도시의 건설·소멸일도 반영한다.
  var cropDate=0,cropCities=[],cropVersion=0;
  function refreshCrops(look){
    var date=G.Game&&G.Game.state&&G.Game.state.date||{y:1480,m:5,d:1};
    var stamp=date.y*10000+date.m*100+(date.d||1);
    if(cropDate===stamp)return;
    cropDate=stamp;
    var next=(G.CITY_DATA||[]).filter(function(city){
      if(!city||!city.goods||city.goods.indexOf('wheat')<0)return false;
      var month=city.lat<0?(date.m+5)%12+1:date.m;
      return look.cropMonths.indexOf(month)>=0&&(G.R&&G.R.cityExists?G.R.cityExists(city,date):!city.founded||date.y>=city.founded);
    });
    if(next.length!==cropCities.length||next.some(function(c,i){return c!==cropCities[i];})){
      cropCities=next;cropVersion++;
    }
  }
  function cropCenters(cx,cy,look){
    return cropCities.filter(function(city){
      if(Math.abs(city.lat-(cy*2+1))>1+look.cropRadius[1])return false;
      var cosLat=Math.max(.3,Math.cos(city.lat*Math.PI/180));
      return Math.abs(G.Geo.wrapLon(city.lon-(cx*2+1)))<=1+look.cropRadius[1]/cosLat;
    });
  }
  function cropAt(lon,lat,places,look){
    for(var i=0;i<places.length;i++){
      var city=places[i],d=G.Geo.dist(lon,lat,city.lon,city.lat);
      if(d<look.cropRadius[0]||d>look.cropRadius[1])continue;
      var mark=G.Geo.vnoise(G.Geo.wrapLon(lon-city.lon)*look.cropFrequency+city.id, (lat-city.lat)*look.cropFrequency+11);
      if(mark>look.cropPatch)return mark>.68?'barley':'wheat';
    }
    return null;
  }
  if(data)(G.LANDSCAPE_SPRITES||[]).forEach(function(sprite){
    data.sprites[sprite.id]={sheet:data.sheets.length,x:0,y:0,w:sprite.w,h:sprite.h};
    data.sheets.push(sprite.src);
  });
  var sheets=data?data.sheets.map(function(src,i){return new Promise(function(resolve){var im=new Image();images[i]=im;im.onload=resolve;im.onerror=resolve;im.src=src;});}):[];
  var regionalSheets=new Set();
  // 한 번만 잎의 밝기를 지면에 맞춘다. 눈 덮인 가지와 늪지 뿌리의 본래 색은 남긴다.
  function forestLight(im,atlas){
    var cv=document.createElement('canvas'),look=G.FX.terrainBiomes.foothills,light=look.treeLight;
    cv.width=atlas.width;cv.height=atlas.height;
    var c=cv.getContext('2d',{willReadFrequently:true});
    atlas.parts.forEach(function(p){
      if(atlas===G.AMAZON_FOLIAGE){
        var cut=look.amazonTrim[p[0]],x=p[1],y=p[2],w=p[3],h=p[4];
        if(!cut){c.drawImage(im,x,y,w,h,x,y,w,h);return;}
        // 아마존판의 원목도 같은 높이에서 흙 속으로 숨긴다. 원래 숲 바닥과 잎 단서 크기는 유지한다.
        var foot=h*G.FX.terrainBiomes.formationFoot;
        c.drawImage(im,x,y,w,h*cut,x,y,w,foot);
        c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
        var fade=c.createLinearGradient(0,y+foot-h*look.footBlend,0,y+foot);
        fade.addColorStop(0,'#000');fade.addColorStop(1,'transparent');
        c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(x,y,w,h);c.restore();
        return;
      }
      c.filter=/-(beech|willow|bamboo|poplar)-/.test(p[0])?light.broad:
        /-(oak|birch|umbrella|tamarisk|tropical|palm)-/.test(p[0])?light.green:light.neutral;
      c.drawImage(im,p[1],p[2],p[3],p[4],p[1],p[2],p[3],p[4]);
    });
    return cv;
  }
  // 골 아래는 실제 지면에 스며들도록 한 번만 흐린다. 나무 쪽의 투명도는 그대로 둔다.
  function regionalLight(im,atlas){
    var f=G.FX.terrainBiomes.localArt,cv=document.createElement('canvas');
    cv.width=atlas.width;cv.height=atlas.height;
    var c=cv.getContext('2d',{willReadFrequently:true});
    c.drawImage(im,0,0);c.globalCompositeOperation='destination-in';
    atlas.parts.forEach(function(p){
      var low=/^(kopje|shelf)-/.test(p[0]);
      var slope=atlas===G.NATURE_SLOPES;
      if(!slope&&!low&&p[0].indexOf('ridge-')!==0)return;
      var fade=slope?G.FX.natureSetting.fade:low?f.lowFade:f.toeFade;
      var x=p[1],y=p[2],w=p[3],h=p[4],a=c.createLinearGradient(0,y+h*fade[0],0,y+h*fade[1]);
      // 밑동을 흐릴 때 다른 칸의 산과 나무까지 지우지 않는다.
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      a.addColorStop(0,'#000');a.addColorStop(1,'transparent');
      c.fillStyle=a;c.fillRect(x,y,w,h);
      var b=c.createLinearGradient(x,0,x+w,0);
      b.addColorStop(0,'transparent');b.addColorStop(f.sideFade,'#000');
      b.addColorStop(1-f.sideFade,'#000');b.addColorStop(1,'transparent');
      c.fillStyle=b;c.fillRect(x,y,w,h);c.restore();
    });
    return cv;
  }
  [G.RUIN_GROUNDS,G.RUIN_DETAILS,G.NATURE_SLOPES,G.GRASSLAND,G.EXPLORATION_REGIONS,G.AMAZON_FOLIAGE,G.SAVANNA_FOLIAGE,G.LANDSCAPE_FROST,
    G.EXPLORATION_TREES,G.EXPLORATION_CANOPY,G.EXPLORATION_ALPINE,G.EXPLORATION_RELIEF,G.EXPLORATION_PLANTS,G.EXPLORATION_RIVER].forEach(function(atlas){
    if(!data||!atlas||!G.Img||!G.Img.has(atlas.key))return;
    sheets.push(G.Img.load(atlas.key).then(function(im){
      if(!im||im.naturalWidth!==atlas.width||im.naturalHeight!==atlas.height)return;
      var forest=atlas===G.EXPLORATION_TREES||atlas===G.EXPLORATION_CANOPY||atlas===G.AMAZON_FOLIAGE;
      var rocks=atlas===G.EXPLORATION_REGIONS||atlas===G.GRASSLAND||atlas===G.NATURE_SLOPES;
      var sheet=images.push(forest?forestLight(im,atlas):rocks?regionalLight(im,atlas):im)-1;
      atlas.parts.forEach(function(part){
        data.sprites[part[0]]={sheet:sheet,x:part[1],y:part[2],w:part[3],h:part[4]};
      });
      regionalSheets.add(atlas);
    }));
  });
  A.ready=Promise.all(sheets);
  A.ready.then(function(){
    treeForms.clear();treeShadows.clear();
    if(regions)regions.clear();
    if(G.NatureSetting)G.NatureSetting.clear();
    if(G.RuinSetting)G.RuinSetting.clear();
    A.invalidate();
  });
  A.has=function(id){return !!(data&&data.sprites['wonder-'+id]);};
  A.sprite=function(ctx,id,x,y,w,h,shape,tint,group){
    if(nativePart.test(id)){
      ctx.drawImage(regions.picture(id),x,y,w,h);return true;
    }
    var r=data&&data.sprites[id],im=r&&images[r.sheet];
    if((shape||tint||shape===0&&/^tree-(acacia|emergent|fanpalm)-/.test(id))&&data&&data.sprites[id]){
      var crown=treeCrown(id,shape,tint);
      if(crown){im=crown;r={x:0,y:0,w:im.width,h:im.height};}
    }
    if(!im||(im.complete!==undefined&&(!im.complete||!im.naturalWidth)))return false;
    if(group){regions.group(ctx,im,r,x,y,w,h,group);return true;}
    ctx.drawImage(im,r.x,r.y,r.w,r.h,x,y,w,h);return true;
  };
  A.metrics=function(id,width){
    if(nativePart.test(id))return regions.metrics(id,width);
    var r=data&&data.sprites[id];return r?{width:width,height:width*r.h/r.w}:null;
  };
  A.drawFrost=function(ctx,d,view,x,y){
    var key='frost-'+d.id;
    if(!view||!data||!data.sprites[key]||!G.Terrain.ready)return;
    var p=view.point,m=view.metrics,amount=G.Terrain.snowCover(p[0],p[1]);
    var s=G.Game.state,look=G.FX.natureLandmark.frost;
    if(s&&s.date){
      var winter=G.FX.natureAir.season[(s.date.m-1+(p[1]<0?6:0))%12];
      // 물가 한 칸의 바탕이 물이어도 그 안에 그린 높은 산기슭에는 따로 서리가 앉는다.
      amount=Math.max(amount,winter*(G.Geo.terrain(p[0],p[1])==='snow'?1:look.winterShore));
    }
    if(G.Rain&&s&&s.loc&&G.Rain.snowing(s.loc.mode==='land'?'land':'sea'))amount=Math.max(amount,look.snowfall);
    if(!amount)return;
    ctx.save();ctx.globalAlpha*=amount*look.opacity;
    A.sprite(ctx,key,x+m.left,y+m.top,m.width,m.height);ctx.restore();
  };
  A.formationId=function(formation){return 'detail-'+formation.kind+'-'+(formation.variant||0);};
  A.formationFoot=function(formation){return formation&&formation.foot!=null?formation.foot:G.FX.terrainBiomes.formationFoot;};
  var mistTexture;
  function cloudBank(){
    var canvas=document.createElement('canvas');
    canvas.width=256;canvas.height=96;
    var context=canvas.getContext('2d'),pixels=context.createImageData(canvas.width,canvas.height);
    for(var y=0;y<canvas.height;y++)for(var x=0;x<canvas.width;x++){
      var u=x/(canvas.width-1),v=y/(canvas.height-1);
      var noise=G.Geo.vnoise(u*7,v*4)*.58+G.Geo.vnoise(u*17+3,v*9)*.28+G.Geo.vnoise(u*43,v*20+6)*.14;
      var edge=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
      var density=clamp(edge*2.15-.17,0,1)*clamp((noise-.23)*1.82,0,1);
      var i=(y*canvas.width+x)*4;
      pixels.data[i]=211+noise*26;pixels.data[i+1]=230+noise*18;
      pixels.data[i+2]=239+noise*12;pixels.data[i+3]=density*255;
    }
    context.putImageData(pixels,0,0);
    return canvas;
  }
  A.drawMountainMist=function(ctx,cam,toScreen,time){
    var look=G.FX.huangshanMist,zoom=cam.zoom;
    if(!look||zoom<=look.minZoom)return;
    var p=toScreen(look.center[0],look.center[1]),pad=zoom;
    if(p[0]<-pad||p[0]>G.Viewport.width+pad||p[1]<-pad||p[1]>G.Viewport.height+pad)return;
    if(!mistTexture)mistTexture=cloudBank();
    var visible=clamp((zoom-look.minZoom)/(look.fullZoom-look.minZoom),0,1);
    ctx.save();
    look.banks.forEach(function(bank,i){
      var w=bank[2]*zoom,h=bank[3]*zoom;
      var drift=Math.sin(time*(.16+i*.024)+i*2.1)*look.drift;
      ctx.globalAlpha=bank[4]*visible;
      ctx.drawImage(mistTexture,p[0]+(bank[0]+drift)*zoom-w/2,p[1]+bank[1]*zoom-h/2,w,h);
    });
    ctx.restore();
  };
  function bayMist(ctx,banks,time,look,alpha){
    if(!mistTexture)mistTexture=cloudBank();
    banks.forEach(function(bank,i){
      var a=time/look.mistSeconds*Math.PI*2+i*2.3;
      ctx.globalAlpha=alpha*bank[4];
      var x=bank[0]+Math.sin(a)*look.drift-bank[2]/2;
      ctx.drawImage(mistTexture,x,bank[1]-bank[3]/2,bank[2],bank[3]);
    });
  }
  var foamStrips=[];
  function foamStrip(seed){
    if(foamStrips[seed])return foamStrips[seed];
    var c=document.createElement('canvas');c.width=192;c.height=40;
    var g=c.getContext('2d'),img=g.createImageData(c.width,c.height);
    for(var x=0;x<c.width;x++){
      var u=x/(c.width-1),end=Math.sin(Math.PI*u),a=u*18+seed*3.8;
      var crest=.20+.46*end+.18*(G.Geo.vnoise(a,seed)-.5);
      var breaks=G.U.smooth(.25,.71,G.Geo.vnoise(a*.53,seed+.5));
      for(var y=0;y<c.height;y++){
        var v=y/(c.height-1),n=G.Geo.vnoise(a*3.7,v*7+seed),d=v-crest-(n-.5)*.16;
        var glint=Math.exp(-d*d*275)*breaks*(.34+.66*n);
        var wash=Math.exp(-(d+.16)*(d+.16)*22)*(.12+.23*n);
        var k=(y*c.width+x)*4;
        img.data[k]=146+glint*108;img.data[k+1]=214+glint*38;img.data[k+2]=211+glint*39;
        img.data[k+3]=255*end*Math.min(1,wash+glint);
      }
    }
    g.putImageData(img,0,0);foamStrips[seed]=c;return c;
  }
  function bayWater(ctx,water,time,look,alpha,aspect,run){
    water.forEach(function(foot,i){
      // 하얀 물마루와 그 뒤의 청록색 물살을 같은 수면에 얹는다. 작은 바위일수록 파문도 작다.
      for(var j=0;j<2;j++){
        var angle=(time/look.waveSeconds+i*.37+j*.42)*Math.PI*2;
        var swell=.5+.5*Math.cos(angle-.32*Math.sin(angle));
        var r=foot[2]*(1.01+swell*.30),depth=(.027+r*.28)*aspect;
        var y=foot[1]-look.contactInset+look.reach*(swell*.44+(1-run)*.56)*(j?.72:1);
        var drift=look.sideDrift*Math.sin(angle*.5+i);
        ctx.save();ctx.translate(foot[0]+drift,y);ctx.transform(1,foot[3]/r,0,1,0,0);
        ctx.globalAlpha=alpha*(.4+.6*(1-swell))*(j?.65:1)*look.crestOpacity;
        ctx.drawImage(foamStrip((i+j)%4),-r,-depth*.36,2*r,depth);ctx.restore();
      }
    });
  }
  var contactLights=new WeakMap();
  function contactLight(edge,depth){
    if(contactLights.has(edge))return contactLights.get(edge);
    var top=Math.min.apply(null,edge),height=Math.max.apply(null,edge)-top+depth;
    var c=document.createElement('canvas');c.width=160;c.height=48;
    var g=c.getContext('2d'),img=g.createImageData(c.width,c.height);
    for(var x=0;x<c.width;x++){
      var u=x/(c.width-1),p=u*(edge.length-1),i=Math.min(Math.floor(p),edge.length-2);
      var lip=G.U.lerp(edge[i],edge[i+1],p-i),taper=Math.sin(Math.PI*u);
      for(var y=0;y<c.height;y++){
        var v=(top+height*y/(c.height-1)-lip)/depth;
        if(v<=0||v>=1)continue;
        var n=G.Geo.vnoise(u*14,v*4),fold=Math.cos(v*24+n*4+u*5);
        var light=Math.pow(Math.max(0,fold),3)*(.25+.75*n);
        var k=(y*c.width+x)*4;
        img.data[k]=49+light*194;img.data[k+1]=112+light*138;img.data[k+2]=105+light*135;
        img.data[k+3]=255*taper*(1-v)*G.U.smooth(0,.08,v)*(.43+light*.57);
      }
    }
    g.putImageData(img,0,0);
    var strip={canvas:c,top:top,height:height};contactLights.set(edge,strip);return strip;
  }
  function bayContact(ctx,site,time,look,alpha){
    site.water.forEach(function(foot,i){
      var angle=(time/look.waveSeconds+i*.37)*Math.PI*2,surge=.5-.5*Math.cos(angle);
      var strip=contactLight(site.lips[i],look.reflectionDepth),r=foot[2]*look.contactSpan;
      var dx=look.sideDrift*.45*Math.sin(angle*.5+i),dy=look.lapHeight*(.52-surge);
      ctx.globalAlpha=alpha*(.65+.30*surge);
      ctx.drawImage(strip.canvas,foot[0]-r+dx,strip.top+dy,2*r,strip.height*(1.15-.38*surge));
    });
  }
  A.drawLocalWater=function(ctx,id,x,y,w,h,time){
    var pools=G.LANDSCAPE_POOL_LIGHTS[id],falls=G.LANDSCAPE_FALLS[id];
    if(!pools&&!falls)return;
    var look=G.FX.natureSea.localWater,alpha=ctx.globalAlpha*G.U.smooth(look.minWidth,look.fullWidth,w);
    if(!alpha)return;
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);ctx.lineCap='round';
    if(pools)pools.forEach(function(pool,k){
      ctx.save();ctx.translate(pool[0],pool[1]);ctx.scale(pool[2],pool[3]);
      ctx.beginPath();ctx.ellipse(0,0,1,1,0,0,Math.PI*2);ctx.clip();
      ctx.strokeStyle='#daede5';ctx.lineWidth=Math.min(.16,.7/(pool[3]*h));
      for(var i=0;i<look.ripples;i++){
        var seed=(i*.618034+k*.419)%1,p=(time/look.seconds*(.76+.28*seed)+seed)%1;
        var px=.68*Math.sin(i*4.28+k)+.26*(p-.5),py=((i*.754878+k*.219)%1-.5)*1.51+.12*Math.sin(p*6.283);
        ctx.globalAlpha=alpha*look.glint*Math.pow(Math.sin(Math.PI*p),2);
        ctx.beginPath();ctx.moveTo(px-.19,py);ctx.quadraticCurveTo(px,py-.032,px+.22,py+.019);ctx.stroke();
      }ctx.restore();
    });
    if(falls)falls.forEach(function(f,k){
      ctx.strokeStyle=G.LANDSCAPE_FALL_TINT[id]||'#f3f8ee';ctx.lineWidth=Math.max(.0013,.57/w);
      for(var i=0;i<look.fallStreaks;i++){
        var seed=(i*.618034+k*.318)%1,p=(time/look.fallSeconds*(.78+seed*.63)+seed*3)%1;
        var end=p*p,start=Math.max(0,end-.13-.12*seed),dx=(seed-.5)*f[4]*2;
        ctx.globalAlpha=alpha*look.fallLight*Math.sin(Math.PI*p);
        ctx.beginPath();ctx.moveTo(f[0]+dx+(f[2]-f[0])*start,f[1]+(f[3]-f[1])*start);
        ctx.lineTo(f[0]+dx+(f[2]-f[0])*end,f[1]+(f[3]-f[1])*end);ctx.stroke();
      }
    });
    ctx.restore();
  };
  A.drawFormation=function(ctx,id,x,y,w,h,time){
    var look=G.FX.karstBays,site=time!=null&&look.sites[id];
    if(!site){
      var drawnSprite=A.sprite(ctx,id,x,y,w,h);
      if(drawnSprite&&time!=null)A.drawLocalWater(ctx,id,x,y,w,h,time);
      if(drawnSprite&&time!=null&&G.FX.shoreSurf.sites[id]){
        var rect=[x,y,w,h];
        if(id==='detail-surtsey-0')A.drawSurtseyWeather(ctx,rect,time);
        else{
          A.drawCoastalSurf(ctx,id,rect,time);
          if(id==='detail-mapuavaea-0')drawBlowhole(ctx,rect,time);
        }
      }
      return drawnSprite;
    }
    var alpha=ctx.globalAlpha*G.U.smooth(look.fadeWidth[0],look.fadeWidth[1],w);
    var formation=G.Terrain.formationFor(site.discovery),run=G.Waves.shoreRun(G.Waves.shorePhase(formation.lon,formation.lat,time));
    var wet=alpha*G.U.smooth(0,.55,run);
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    bayMist(ctx,site.back,time,look,alpha);
    if(wet)bayWater(ctx,site.water,time,look,wet,w/h,run);
    ctx.restore();
    var drawn=A.sprite(ctx,id,x,y,w,h);
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    if(wet)bayContact(ctx,site,time,look,wet);
    bayMist(ctx,site.front,time,look,alpha);
    ctx.restore();
    return drawn;
  };
  // 원화의 물가를 따라 얇은 물막과 잘게 갈라지는 거품을 한 번 그려 둔다.
  // 물결 한 폭을 서로 겹치는 조각으로 나누면 양쪽 만입부에 물이 닿는 시간이 조금 다르다.
  var surfCache=new Map();
  function buildSurf(id,aspect,look){
    var strips=[],settings=G.FX.shoreSurf;
    G.LANDSCAPE_WATERLINES[id].forEach(function(edge,line){
      var start=edge[0],end=edge[1],ys=edge.slice(2),count=Math.ceil((end-start)/settings.packetWidth);
      for(var i=0;i<count;i++){
        var part=(end-start)/count,left=Math.max(start,start+part*(i-.32)),right=Math.min(end,start+part*(i+1.32));
        var top=Math.min.apply(null,ys)*aspect-look.band*.26;
        var bottom=Math.max.apply(null,ys)*aspect+look.band*1.52;
        var c=document.createElement('canvas');c.width=Math.max(8,Math.ceil((right-left)*settings.textureScale));
        c.height=Math.max(8,Math.ceil((bottom-top)*settings.textureScale));
        var g=c.getContext('2d'),pix=g.createImageData(c.width,c.height);
        var sheet=document.createElement('canvas');sheet.width=c.width;sheet.height=c.height;
        var water=sheet.getContext('2d'),film=water.createImageData(c.width,c.height);
        for(var x=0;x<c.width;x++){
          var u=x/(c.width-1),wx=G.U.lerp(left,right,u),sample=(wx-start)/(end-start)*(ys.length-1);
          var k=Math.min(ys.length-2,Math.floor(sample)),level=G.U.lerp(ys[k],ys[k+1],sample-k)*aspect;
          var taper=G.U.smooth(0,.17,u)*G.U.smooth(0,.17,1-u);
          var bend=G.Geo.vnoise(wx*38,line+1.7),split=G.Geo.vnoise(wx*67,3.2+line);
          for(var y=0;y<c.height;y++){
            var d=(G.U.lerp(top,bottom,y/(c.height-1))-level)/look.band;
            // 바위와 나란한 방향으로 거품이 갈라진다. 짧은 잔거품 뒤로 원래 수면이 비친다.
            var n=G.Geo.vnoise(wx*settings.foamGrain[0]+split*.60,d*settings.foamGrain[1]+bend*.83+line);
            var fleck=G.Geo.vnoise(wx*settings.foamFlecks[0]+n*.90,d*settings.foamFlecks[1]+line);
            var crest=d-.14-.20*bend-.08*n;
            var head=Math.exp(-crest*crest*settings.foamRim[0])*(.23+.64*split);
            var lace=Math.exp(-Math.pow(crest-.14,2)*settings.foamRim[1])*G.U.smooth(.40,.71,n+(fleck-.5)*.20)*.57;
            var tail=Math.exp(-Math.pow(crest-.28,2)*settings.foamRim[2])*(.10+.14*fleck);
            var white=Math.min(1,head+lace),p=(y*c.width+x)*4;
            pix.data[p]=99+154*white;pix.data[p+1]=192+61*white;pix.data[p+2]=191+58*white;
            pix.data[p+3]=255*taper*Math.min(1,white+tail);
            // 바위 끝에서 실제 바다까지 이어지는 투명한 수막. 바다 쪽으로 갈수록 본래 물빛이 드러난다.
            var lip=G.U.smooth(-.15,.10,d),deep=G.U.smooth(0,1.42,d);
            var glint=Math.pow(Math.max(0,Math.cos(d*24+n*5+bend*3)),5);
            film.data[p]=85+75*glint;film.data[p+1]=165+49*glint;film.data[p+2]=162+53*glint;
            film.data[p+3]=255*taper*lip*(1-deep)*(.37+settings.filmGlint*glint);
          }
        }
        g.putImageData(pix,0,0);water.putImageData(film,0,0);
        strips.push({image:c,film:sheet,x:left,y:top,w:right-left,h:bottom-top,phase:line*.019+i*.007});
      }
    });
    var formation=G.LANDSCAPE_FORMATIONS.find(function(site){return A.formationId(site)===id;});
    var coast={strips:strips,lon:formation.lon,lat:formation.lat};surfCache.set(id,coast);return coast;
  }
  A.drawCoastalSurf=function(ctx,id,rect,time){
    var look=G.FX.shoreSurf.sites[id],w=rect[2],alpha=ctx.globalAlpha*look.strength*
      G.U.smooth(G.FX.shoreSurf.fadeWidth[0],G.FX.shoreSurf.fadeWidth[1],w);
    if(!alpha)return;
    var coast=surfCache.get(id)||buildSurf(id,rect[3]/w,look);
    var phase=G.Waves.shorePhase(coast.lon,coast.lat,time);
    ctx.save();ctx.translate(rect[0],rect[1]);ctx.scale(w,w);
    coast.strips.forEach(function(s){
      var run=G.Waves.shoreRun(phase+s.phase);
      if(run<=0)return;
      var fade=G.U.smooth(0,.28,run),retreat=1-run;
      ctx.globalAlpha=alpha*fade*(.43+.51*run);
      ctx.drawImage(s.film,s.x,s.y-look.band*.10*run,s.w,s.h);
      ctx.globalAlpha=alpha*fade*(.11+.12*retreat);
      ctx.drawImage(s.image,s.x,s.y+look.reach*(1.05-.48*run),s.w,s.h);
      ctx.globalAlpha=alpha*fade*(.44+.48*run);
      ctx.drawImage(s.image,s.x+.002*Math.sin(phase*Math.PI*2),s.y+look.reach*retreat-look.band*.34,s.w,s.h);
    });
    ctx.restore();
  };
  function drawBlowhole(ctx,rect,time){
    var look=G.FX.tongaBlowhole,coast=G.Terrain.formationFor('mapuavaea');
    var phase=(G.Waves.shorePhase(coast.lon,coast.lat,time)+.72)%1,w=rect[2],x=rect[0]+w*look.vent[0],y=rect[1]+rect[3]*look.vent[1];
    var alpha=ctx.globalAlpha,jet=Math.pow(Math.max(0,Math.cos((phase-.18)*Math.PI*2)),2);
    if(!mistTexture)mistTexture=cloudBank();
    ctx.save();ctx.fillStyle='#efffff';
    for(var i=0;i<look.drops;i++){
      var age=(phase-.045*(i%7)+1)%1;
      if(age>.47)continue;
      var t=age/.47,spread=Math.sin(i*19.1)*look.width*w;
      var rise=4*t*(1-t)*look.height*w*(.48+.52*(i%5)/4);
      ctx.globalAlpha=alpha*look.opacity*Math.sin(Math.PI*t);
      ctx.beginPath();ctx.arc(x+t*spread,y-rise,Math.max(.45,w*.0035*(1-t)),0,Math.PI*2);ctx.fill();
    }
    if(jet){
      ctx.globalAlpha=alpha*jet*look.opacity;
      ctx.drawImage(mistTexture,x-w*look.width*.43,y-w*look.height*jet,w*look.width*.86,w*look.height*jet);
    }
    ctx.restore();
  }
  A.drawSurtseyWeather=function(ctx,rect,time){
    var look=G.FX.surtsey,x=rect[0],y=rect[1],w=rect[2],h=rect[3];
    A.drawCoastalSurf(ctx,'detail-surtsey-0',rect,time);
    ctx.save();
    var alpha=ctx.globalAlpha;
    if(!mistTexture)mistTexture=cloudBank();
    for(var i=0;i<look.puffs;i++){
      var age=(time/look.steamSeconds+i/look.puffs)%1;
      var size=w*(look.steamWidth[0]+age*look.steamWidth[1]);
      var cx=x+w*(look.vent[0]+age*age*look.drift),cy=y+h*(look.vent[1]-age*look.rise);
      ctx.globalAlpha=alpha*look.steamAlpha*Math.sin(Math.PI*age);
      ctx.drawImage(mistTexture,cx-size/2,cy-size/2,size,size);
    }
    ctx.restore();
  };
  A.trailSoilAt=function(lon,lat){
    var look=G.FX.terrainBiomes.plains.trail;
    if(G.Geo.sdf(lon,lat)<=look.waterMargin*G.Geo.TEX_PER_DEG)return false;
    var terrain=G.Geo.terrain(lon,lat);
    return terrain==='steppe'||terrain==='grass';
  };
  A.drawSoilTrail=function(ctx,trail,cam,toScreen,time,project){
    var look=G.FX.terrainBiomes.plains.trail,source=G.TerrainMaterials&&G.TerrainMaterials.soilCanvas();
    if(cam.zoom<look.nearZoom||!source||trail.length<2)return false;
    var pattern=soilPatterns.get(ctx);
    if(!pattern){pattern=ctx.createPattern(source,'repeat');if(!pattern)return false;soilPatterns.set(ctx,pattern);}
    var origin=toScreen(cam.lon,cam.lat),scale=look.strokeGrain*cam.zoom/source.width;
    pattern.setTransform(new DOMMatrix().translate(origin[0]-cam.lon*cam.zoom,origin[1]+cam.lat*cam.zoom).scale(scale));
    var runs=[],run=[],previous=null;
    trail.forEach(function(point,i){
      var fade=point[3]&&G.Party.trackFade(time-point[2]),screen=fade&&(project?project(i):toScreen(point[0],point[1]));
      if(!screen||previous&&Math.hypot(screen[0]-previous[0],screen[1]-previous[1])>80){
        if(run.length>1)runs.push(run);
        run=[];
      }
      if(screen)run.push([screen[0],screen[1],fade]);
      previous=screen;
    });
    if(run.length>1)runs.push(run);
    if(!runs.length)return true;
    // 지나온 좌표를 따라 풀 사이로 눌린 흙이 이어진다. 가느다란 가장자리는 바깥 풀빛과 겹친다.
    ctx.save();
    var width=cam.zoom*look.width;
    runs.forEach(function(line){
      function outline(scale){
        var left=[],right=[];
        for(var i=0;i<line.length;i++){
          var a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],p=line[i];
          var dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
          var taper=Math.min(1,(i+1)*.65,(line.length-i)*.65);
          var radius=width*scale*(.44+.07*Math.sin(i*1.72))*p[2]*taper/length;
          left.push([p[0]-dy*radius,p[1]+dx*radius]);right.push([p[0]+dy*radius,p[1]-dx*radius]);
        }
        ctx.beginPath();ctx.moveTo(left[0][0],left[0][1]);
        left.slice(1).concat(right.reverse()).forEach(function(p){ctx.lineTo(p[0],p[1]);});ctx.closePath();ctx.fill();
      }
      ctx.fillStyle=pattern;ctx.globalAlpha=look.edgeOpacity;outline(1.40);
      ctx.globalAlpha=look.soilOpacity;outline(1);
    });
    ctx.restore();
    return true;
  };
  function crossingBanks(r,c){
    var id=r.id+':'+c.lon+':'+c.lat;if(crossingArt.has(id))return crossingArt.get(id);
    var q=G.Hydro.at(c.lon,c.lat),f=fx(),banks=[];if(!q)return null;
    var k=Math.max(.2,Math.cos(c.lat*Math.PI/180)),normal=[-q.flow[1]/k,q.flow[0]];
    for(var side=-1;side<=1;side+=2){
      var found=null;for(var d=0;d<=f.ferrySearch;d+=f.ferryStep){var lon=q.point[0]+normal[0]*d*side,lat=q.point[1]+normal[1]*d*side;if(G.Geo.sdf(lon,lat)>0){found=[lon,lat];break;}}
      if(found)banks.push(found);
    }
    var art=banks.length===2?{banks:banks,span:G.Geo.dist(banks[0][0],banks[0][1],banks[1][0],banks[1][1])}:null;
    crossingArt.set(id,art);return art;
  }
  function mixedForm(base,t,lon,lat,shore,coastPalm,desertBank,oasis,roll,style){
    var biome=t.biome;
    if(coastPalm)return roll<style.fanPalm?'fanpalm':'palm';
    if(biome===13&&desertBank){
      var oldWorldDry=lon>=-18&&lon<=65&&lat>=17&&lat<=42;
      if(oldWorldDry&&oasis<G.BALANCE.terrainLevels.oasisGreen+style.oasisFringe){
        return oasis>G.BALANCE.terrainLevels.oasisGreen?'tamarisk':'palm';
      }
      // 사막 강변이라도 서늘한 대륙 내부와 고지의 물가에는 야자가 자라지 않는다.
      if(!oldWorldDry&&(Math.abs(lat)>style.rainforest.latitude||t.elevation>style.rainforest.highland))return 'poplar';
      return oldWorldDry&&roll<style.desertShrubTree?'tamarisk':'palm';
    }
    if(biome===1||biome===2){
      if(roll<style.junglePalm)return roll<style.junglePalm*style.fanPalm?'fanpalm':'palm';
      if(roll<style.jungleHigh)return lon<-32||lon<32&&lon>-20?'kapok':'emergent';
      return base;
    }
    if(biome>=4&&biome<=6){
      if(biome===6&&G.Terrain.snowCover(lon,lat,biome)>.55)return 'snowpine';
      if(roll<style.wetWillow&&biome!==6&&shore<style.willowBank[1]&&t.elevation<style.willowElevation){
        var river=G.Hydro.at(lon,lat),distance=river&&river.signed;
        if(river&&distance>style.willowBank[0]&&distance<style.willowBank[1])return 'willow';
      }
      if(base==='pine'&&roll<style.firShare)return 'fir';
      if(roll>1-style.birchShare&&(biome===6||Math.abs(lat)>40||t.elevation>style.birchSlopeStart))return 'birch';
      if(base==='oak'&&roll<style.beechShare)return 'beech';
    }
    return base;
  }
  A.isAmazonForest=function(lon,lat,biome){
    var look=G.FX.terrainBiomes.vegetation.rainforest.amazon;
    var x=(lon-look.center[0])/look.radius[0],y=(lat-look.center[1])/look.radius[1];
    if(x*x+y*y>1)return false;
    if(biome==null)biome=G.Terrain.biome(lon,lat);
    return biome===1||biome===2;
  };
  function rainforestRegion(lon,lat,biome,look){
    // 지형 자료의 1번은 습윤 활엽수림, 2번은 건조 활엽수림이다.
    if(biome!==1&&biome!==2)return null;
    if(A.isAmazonForest(lon,lat,biome))return look.amazon;
    return biome===1&&Math.abs(lat)<=look.latitude?look:null;
  }
  A.rainforestTrailAt=function(lon,lat){
    var look=G.FX.terrainBiomes.vegetation.rainforest,biome=G.Terrain.biome(lon,lat);
    var region=rainforestRegion(lon,lat,biome,look);
    if(!region)return null;
    return region===look.amazon||G.Terrain.sample(lon,lat).elevation<look.highland?look:null;
  };
  // 발치만 물 밖에 있고 수관은 물길을 덮는 경우까지 거른다. 그림의 가로·세로 비율은 수종마다 다르다.
  function dryPlantWidth(id,width,shore,look,rootX){
    var sprite=data.sprites[id],reach=rootX==null?Math.hypot(.5,.93*sprite.h/sprite.w):
      Math.hypot(Math.max(rootX,1-rootX),sprite.h/sprite.w);
    return Math.min(width,Math.max(0,Math.min(shore,look.bankReach)-look.bankGap)/reach);
  }
  // 우림의 강이 맹그로브와 연안 격자를 지나 바다로 나갈 때도 강줄기만큼은 비워 둔다.
  function estuaryPlantWidth(id,width,lon,lat,biome,look,waterway){
    if((biome!==14&&biome!==0)||Math.abs(lat)>look.latitude)return width;
    var river=waterway||G.Hydro.at(lon,lat);
    if(!river||river.strait||river.signed>=look.bankReach)return width;
    return dryPlantWidth(id,width,river.signed,look);
  }
  // 이웃한 네 자리는 서로 다른 확률 구간을 써서 같은 수형이 연달아 서는 일을 줄인다.
  function plantMix(ix,iy,seed){
    var bx=Math.floor(ix/2),by=Math.floor(iy/2);
    var offset=Math.floor(hash(bx+seed,by)*4),slot=(offset+ix-2*bx+2*(iy-2*by))%4;
    return (slot+hash(ix,iy+seed))/4;
  }
  function emergentSite(ix,iy,side){
    var x=Math.floor(ix/side),y=Math.floor(iy/side),inside=side-2;
    return ix-x*side===1+Math.floor(hash(x+19,y)*inside)&&iy-y*side===1+Math.floor(hash(x,y+41)*inside);
  }
  function addForestFloor(out,plant,lon,lat,width,shore,priority,look){
    width=dryPlantWidth(plant[0],width,shore,look);
    if(width>0)out.push({lon:lon,lat:lat,id:plant[0],form:plant[1],worldSize:width,priority:priority});
  }
  function savannaAt(lon,lat,biome,bounds){
    return (biome===7||biome===9)&&lon>=bounds[0]&&lat>=bounds[1]&&lon<=bounds[2]&&lat<=bounds[3];
  }
  function savannaPlant(lon,lat,ix,iy,shore,growth,kind,look){
    var tree=kind==='acacia',form=kind;
    var wet=kind==='grass'&&shore<look.bank&&hash(ix+83,iy)<1-G.U.smooth(look.bankGap,look.bank,shore);
    var widths=tree?look.treeWidth:kind==='shrub'?look.shrubWidth:wet?look.wetWidth:look.dryWidth;
    var variant=Math.floor(plantMix(ix,iy,113)*widths.length);
    var id=(tree?'tree-':'detail-')+kind+'-savanna-'+(wet?'wet-':'')+variant;
    var rootX=null;
    if(tree){
      var species=G.Terrain.species(lon,lat);
      form=species.id;
      if(species.form==='palm')id='tree-palm-'+(variant%2);
      else rootX=look.treeRootX[variant];
    }
    var width=dryPlantWidth(id,widths[variant]*growth,shore,look,rootX);
    if(width<=0)return null;
    var plant={lon:lon,lat:lat,id:id,form:form,priority:hash(ix,iy+19)};
    if(tree){plant.size=width/fx().treeWorld;plant.rootX=rootX;}
    else{
      plant.worldSize=width;
      var alpha=kind==='grass'&&!wet?look.strawOpacity:look.floorOpacity;
      plant.opacity=G.U.lerp(alpha[0],alpha[1],hash(ix+17,iy));
    }
    return plant;
  }
  var namedRidges,coastalSites=new WeakMap();
  // 그림의 발치부터 솟은 꼭대기까지 검사한다. 해도에는 높이 투영이 없어 두 범위를 합친다.
  // 바다의 굴곡을 포함하되 내륙 하천은 산맥의 경계로 쓰지 않는다.
  function outline(id){
    var mask=G.NATURE_HIT_SHAPES&&G.NATURE_HIT_SHAPES[id];
    if(!mask)return null;
    var w=mask[0],h=mask[1],stride=Math.ceil(w/8),bits=atob(mask[2]),rows=[];
    for(var j=0;j<h;j++){
      var lo=w,hi=0;
      for(var i=0;i<w;i++)if(bits.charCodeAt(j*stride+(i>>3))&(128>>(i&7))){
        lo=Math.min(lo,i);hi=i+1;
      }
      // 선택 윤곽 가장자리의 흐린 한 칸까지 넣는다.
      if(hi>lo)rows.push([Math.max(0,lo-1)/w-.5,Math.min(w,hi+1)/w-.5,(j+.5)/h]);
    }
    return rows.length?rows:null;
  }
  function dryRidge(x,y,w,h,foot,look,rows){
    var g=G.Geo,rise=G.Terrain.lift(x,y),half=w*.5,top=h*foot+rise,bottom=h*(1-foot);
    var reach=Math.hypot(half,Math.max(top,bottom));
    if(g.baseSdfRaw(x,y)/g.TEX_PER_DEG>reach+look.rawSlack)return true;
    var gap=look.gap*g.TEX_PER_DEG;
    if(g.baseSdf(x,y)<gap)return false;
    if(rows){
      // 산꼭대기 옆의 투명한 모서리에는 바다가 보여도 된다. 지면과 높이 투영 사이도 함께 살핀다.
      var levels=Math.max(1,Math.ceil(rise/look.step));
      for(var r=0;r<rows.length;r++){
        var row=rows[r],a=x+w*row[0],span=w*(row[1]-row[0]),count=Math.ceil(span/look.step);
        var base=y+(foot-row[2])*h;
        for(var k=0;k<=(rise?levels:0);k++){
          var line=base+rise*k/levels;
          if(g.baseSdf(g.wrapLon(a),line)<gap||g.baseSdf(g.wrapLon(a+span),line)<gap)return false;
          for(var q=1;q<count;q++)if(g.baseSdf(g.wrapLon(a+span*q/count),line)<gap)return false;
        }
      }
      return true;
    }
    var left=g.wrapLon(x-half),right=g.wrapLon(x+half),north=y+top,south=y-bottom;
    if(g.baseSdf(left,north)<gap||g.baseSdf(right,north)<gap||
       g.baseSdf(left,south)<gap||g.baseSdf(right,south)<gap)return false;
    var nx=Math.ceil(w/look.step),ny=Math.ceil((top+bottom)/look.step);
    // 모서리가 모두 뭍이어도 그림 한가운데로 좁은 만이 들어올 수 있다.
    for(var j=0;j<=ny;j++){
      var lat=south+(top+bottom)*j/ny;
      for(var i=0;i<=nx;i++)if(g.baseSdf(g.wrapLon(x-half+w*i/nx),lat)<gap)return false;
    }
    return true;
  }
  // 발견 좌표는 그대로 둔다. 지정 경관, 발견 후 그림, 해도와 선택 판정에서 같은 표시 위치를 쓴다.
  A.ridgeSite=function(r,d){
    var key=r||d,saved=coastalSites.get(key);
    if(saved)return saved;
    var src=r||{lon:d.lon,lat:d.lat,width:G.FX.natureLandmark.peakWidth};
    if(!G.Terrain.ready||!G.Geo.baseSdf)return src;
    var id=r?A.formationId(r):'wonder-'+d.id,art=A.metrics(id,src.width);
    if(!art)return src;
    var f=G.FX.terrainBiomes.coastFit,foot=A.formationFoot(r),fit=src,rows;
    if(!d&&r.discovery)d=G.DISC[r.discovery];
    // 물과 맞닿는 것이 경관의 일부인 섬, 호숫가, 파도가 부서지는 절벽은 옮기지 않는다.
    if(!src.lakeFront&&!src.lakeIslet&&!src.headland&&!src.islandGrove&&
       !(d&&(d.how==='sea'||d.how==='special'))&&!G.FX.shoreSurf.sites[id]&&
       !dryRidge(src.lon,src.lat,src.width,art.height,foot,f)){
      rows=outline(id);
      var best=Infinity;
      for(var k=0;k<f.scales.length;k++){
        var scale=f.scales[k],width=src.width*scale,loss=src.width-width;
        if(loss>=best)break;
        for(var j=-1;j<f.move.length;j++){
          var travel=j<0?0:f.move[j],cost=loss+travel*f.travelCost;
          if(cost>=best||d&&d.r&&travel>d.r)break;
          for(var i=0;i<(travel?f.directions:1);i++){
            var angle=i*2*Math.PI/f.directions;
            var lon=G.Geo.wrapLon(src.lon+travel*Math.cos(angle)),lat=src.lat+travel*Math.sin(angle);
            if(!dryRidge(lon,lat,width,art.height*scale,foot,f,rows)||!G.Geo.isLand(lon,lat)||G.Terrain.isLake(lon,lat))continue;
            if(travel||scale!==1)fit=Object.assign({},src,{lon:lon,lat:lat,width:width});
            best=cost;break;
          }
        }
      }
    }
    coastalSites.set(key,fit);
    return fit;
  };
  // 해안을 피해 옮길 수 있는 거리까지 넉넉히 잡고, 가까운 경관만 실제 윤곽을 대조한다.
  function outsideRidge(site,x,y,rx,ry){
    var move=G.FX.terrainBiomes.coastFit.move,pad=move[move.length-1]||0;
    return Math.abs(site.lat-y)>ry+pad||Math.abs(G.Geo.wrapLon(site.lon-x))>rx+pad;
  }
  function ridgesNear(cx,cy){
    if(!namedRidges){
      namedRidges=(G.LANDSCAPE_FORMATIONS||[]).map(function(f){
        return {src:f,formation:f};
      });
      (G.LANDSCAPE_PEAKS||[]).forEach(function(id){
        var d=G.DISC&&G.DISC[id];if(d)namedRidges.push({src:d,peak:d});
      });
    }
    var x=cx*2+1,y=cy*2+1,near=[];
    for(var i=0;i<namedRidges.length;i++){
      var item=namedRidges[i];
      if(outsideRidge(item.src,x,y,2,2))continue;
      if(!item.site){
        var r=A.ridgeSite(item.formation,item.peak);
        var art=item.peak&&A.metrics('wonder-'+item.peak.id,r.width);
        if(item.peak&&!art)continue;
        item.site={lon:r.lon,lat:r.lat,north:r.lat+G.Terrain.lift(r.lon,r.lat),width:r.width,summit:art&&art.height};
      }
      var s=item.site;
      if(Math.abs(G.Geo.wrapLon(s.lon-x))<2&&Math.abs(s.lat-y)<2)near.push(s);
    }
    return near;
  }
  function coversRidge(sites,lon,lat,size,look,summitOnly){
    // 자갈 무리는 실제로 그릴 정상의 높이에 걸친 것만 비워 산기슭의 작은 돌을 살린다.
    if(!sites.length)return false;
    var north=lat+G.Terrain.lift(lon,lat);
    return sites.some(function(s){
      var dy=north-s.north;
      if(summitOnly)return s.summit&&Math.abs(G.Geo.wrapLon(lon-s.lon))<s.width*look.summitSide&&
        dy+size>s.summit*look.summitLower&&dy<s.summit*look.summitUpper;
      return Math.abs(G.Geo.wrapLon(lon-s.lon))<(s.width+size)*look.side&&
        dy> -s.width*look.foot-size*look.height&&dy<s.width*look.height+size*look.foot;
    });
  }
  // 지도용 작은 암봉. 바위 높이를 앞쪽으로 훑으며 그늘과 이끼를 입힌 뒤 한 번만 판에 굽는다.
  // 산이 서는 땅의 고도, 이동 판정과 포인터 좌표에는 영향을 주지 않는다.
  function* bakeCrag(variant,look){
    var id='detail-granite-crag-'+variant;
    if(data.sprites[id])return id;
    var n=look.side,cv=document.createElement('canvas');
    cv.width=cv.height=n;
    var c=cv.getContext('2d',{willReadFrequently:true}),pixels=c.createImageData(n,n);
    var h=new Float32Array(n*n),grain=new Float32Array(n*n),noise=G.Geo.vnoise;
    var form=look.profiles[Math.floor(variant/look.seeds)];
    var seed=(variant%look.seeds)*71+17,lean=hash(seed,21)*.45-.225,side=lean<0?1:-1;
    var shoulder=form[1]*(.84+.20*hash(seed,13)),rise=form[0]*(.80+.21*hash(seed,24));
    var breadth=form[3]*(.82+.30*hash(seed,33)),face=.16+.22*hash(seed,31);
    for(var j=0;j<n;j++){
      if(j%look.rows===0)yield;
      for(var i=0;i<n;i++){
        var x=i*2/n-1,z=j*2/n-1,idx=j*n+i;
        var a=noise(x*3+seed,z*3+14)-.5,b=noise(x*5,z*4+seed)-.5;
        var u=x+.13*b,v=z+.16*a;
        var core=rise-1.04*Math.hypot((u-lean)*breadth,(v+.10)*.86);
        var spur=shoulder-1.18*Math.hypot(u-side*.37,v-.03);
        var toe=form[2]-1.11*Math.hypot(u+side*.51,v-.24);
        var level=Math.min(form[4]+.075*u,Math.max(core,spur,toe));
        if(level<-.21)continue;
        var ribs=1-Math.abs(2*noise(u*9+seed,v*5)-1);
        var broken=1-Math.abs(2*noise(u*16+v*3,v*12+seed)-1);
        grain[idx]=noise(x*49+seed,z*30)-.5;
        var rock=level+.19*a+.14*b+.092*(ribs-.55)+.05*(broken-.55)+.020*grain[idx];
        h[idx]=Math.max(0,rock*(1-G.U.smooth(.75,1,Math.max(Math.abs(x),Math.abs(z)))));
      }
    }
    var lastY=new Int32Array(n);lastY.fill(n);
    for(var j=1;j<n-1;j++){
      if(j%look.rows===0)yield;
      for(var i=1;i<n-1;i++){
        var idx=j*n+i,level=h[idx],y=Math.round(n*.79+(j-n*.5)*.34-level*n*.55);
        var top=Math.min(y,lastY[i]),bottom=Math.max(y,lastY[i]);lastY[i]=y;
        if(level<=0)continue;
        var gx=(h[idx+1]-h[idx-1])*n*.25,gz=(h[idx+n]-h[idx-n])*n*.25;
        var norm=Math.sqrt(1+gx*gx+gz*gz);
        var light=Math.max(0,(.78*gx-face*gz+.57)/norm),shade=0;
        for(var k=2;k<=i&&k<n/3;k*=2){
          var dz=Math.floor(k*.48);if(j<dz)break;
          shade=Math.max(shade,h[idx-k-dz*n]-level-k*1.32/n);
        }
        light*=1-G.U.smooth(0,.18,shade)*.63;
        var fleck=grain[idx],vein=noise(i*.24+seed,j*.095)-.5;
        var warm=light*(.72+.28*level),brightness=(.82+.26*level+.27*fleck+.19*vein);
        var green=G.U.smooth(.52,.98,noise(i*.055+seed,j*.063)+.29*fleck+.20/norm-.38*level);
        var r=(76+146*warm-26*green)*brightness,g=(79+122*warm+3*green)*brightness,b=(84+88*warm-44*green)*brightness;
        var alpha=255*G.U.smooth(.012,.263,level);
        for(var py=Math.max(0,top);py<=bottom&&py<n;py++){
          var o=(py*n+i)*4;
          var grit=.76+.47*hash(i+seed,py);
          pixels.data[o]=r*grit;pixels.data[o+1]=g*grit;pixels.data[o+2]=b*grit;pixels.data[o+3]=alpha;
        }
      }
    }
    c.putImageData(pixels,0,0);
    data.sprites[id]={sheet:images.push(cv)-1,x:0,y:0,w:n,h:n};
    return id;
  }
  function temperateLand(b){return b===4||b===5||b===12;}
  function* chunk(cx,cy,grainPlaces){
    var f=fx();
    var out=[],N=Math.round(2/f.treeCell),cell=2/N,coastFx=G.FX.terrainCoast;
    var dfx=G.FX.terrainBiomes,style=dfx.vegetation,plains=dfx.plains,rocks=dfx.rocks,ridges=ridgesNear(cx,cy);
    var hillside=dfx.foothills,rockLook=hillside.crag,belt=hillside.shoulder,height=hillside.elevation;
    var tall=plains.tall,rainforest=style.rainforest;
    var local=dfx.localArt,regional=regionalSheets.has(G.EXPLORATION_REGIONS);
    var belts=regional?regions.belts(cx,cy):[];
    var grassArt=regionalSheets.has(G.GRASSLAND);
    var forestArt=regionalSheets.has(G.AMAZON_FOLIAGE),savannaArt=regionalSheets.has(G.SAVANNA_FOLIAGE),savanna=style.savanna;
    var stonehenge=G.DISC&&G.DISC.stonehenge, clearing=G.FX.mapRuins.stonehengeClearing;
    if(stonehenge&&(Math.abs(stonehenge.lon-(cx*2+1))>1+clearing[0]||Math.abs(stonehenge.lat-(cy*2+1))>1+clearing[1]))stonehenge=null;
    for(var j=0;j<N;j++){
      yield;
      for(var i=0;i<N;i++){
        var ix=cx*N+i,iy=cy*N+j,k=hash(ix,iy),lon=G.Geo.wrapLon((ix+.15+hash(ix+31,iy)*.70)*cell),lat=(iy+.15+hash(ix,iy+71)*.70)*cell;
        if(lat<-82||lat>82)continue;
        // 물속의 후보는 숲과 경사를 조사하기 전에 거른다. 갯벌의 맹그로브는 얕은 물까지 남긴다.
        var shore=G.Geo.sdf(lon,lat)/G.Geo.TEX_PER_DEG;
        if(shore<=-.10)continue;
        var b=G.Terrain.biome(lon,lat),bank=false,oasis=Infinity,nearSpring=false;
        if(shore<=0&&b!==14)continue;
        if(b===13){
          var q=G.Hydro.at(lon,lat);
          oasis=G.Terrain.oasisDistance(lon,lat);
          nearSpring=oasis<G.BALANCE.terrainLevels.oasisGreen+style.oasisFringe;
          bank=nearSpring||q&&q.signed<.12;
        }
        var area=belts.length?regions.province(lon,lat,belts):null;
        var forest=b>=1&&b<=6||b===14,grove=G.Geo.vnoise(lon*2+11,lat*2+4);
        var density=forest?clamp((grove-.30)*3,0,.92):nearSpring?style.oasisTreeDensity:b===13&&bank?.48:0;
        if(isOpenLand(b)&&plains.treeChance[b]){
          var edge=plains.treeClump;
          density=plains.treeChance[b]*clamp((grove-edge[0])/(edge[1]-edge[0]),0,1);
        }
        // 이웃한 산자락에 나무를 모으고 평탄한 곳에는 해가 드는 빈터를 남긴다.
        var temperate=temperateLand(b),stand=1;
        if(temperate){
          var patches=G.Geo.vnoise(lon*7+2,lat*7+8);
          var woodland=G.U.lerp(grove,patches,hillside.patchMix);
          var above=G.U.smooth(height[0],height[1],G.Terrain.coarseHeight(lon,lat));
          woodland+=above*hillside.upland-(1-above)*hillside.lowland;
          stand=G.U.smooth(hillside.grove[0],hillside.grove[1],woodland);
          density=stand*(b===12?hillside.scrub:1);
        }else density*=.65+.35*G.Geo.vnoise(lon*7+2,lat*7+8);
        if(stonehenge){
          var distance=Math.hypot((lon-stonehenge.lon)/clearing[0],(lat-stonehenge.lat)/clearing[1]);
          density*=clamp((distance-.78)/.22,0,1);
        }
        if(b===1)density*=f.tropicalDensity;
        if(area&&area[5]==='juniper'&&b===13)density=bank?density*local.bankDensity:local.dryDensity*grove;
        if(area&&area[5]==='gum')density*=local.gumDensity;
        var coast=G.Terrain.coastAt(lon,lat),coastPalm=coast.strength>.12&&Math.abs(lat)<30&&shore>coastFx.palmBand[0]&&shore<coastFx.palmBand[1];
        var island=dfx.regions.cliffs.basalt.island;
        if(coast.type===4||Math.abs(lon-island[0])<island[2]&&Math.abs(lat-island[1])<island[3]){
          var basalt=regions.basalt(lon,lat,shore,coast,ix,iy);
          if(basalt){out.push(basalt);continue;}
        }
        if(shore>f.fresh.verge.gap&&shore<f.fresh.verge.reach){
          var verge=regions.bank(lon,lat,shore,ix,iy,f.fresh.verge);
          if(verge){out.push(verge);continue;}
        }
        if(coastPalm)density=Math.max(density,coastFx.palmDensity);
        var region=forestArt&&rainforestRegion(lon,lat,b,rainforest);
        // 저지대 강둑에는 작은 야자와 넓은잎 풀이 띠를 이루고, 숲 안에서는 기존 빈터를 따라 성긴 곳이 남는다.
        var floorChance=region?(shore<rainforest.bank?rainforest.bankFloor:rainforest.forestFloor[0]+density*rainforest.forestFloor[1]):0;
        var floorPlant=region&&shore>rainforest.bankGap&&hash(ix+181,iy+47)<floorChance;
        var treeCandidate=k<=density*f.forestDensity;
        var inSavanna=savannaArt&&!coastPalm&&savannaAt(lon,lat,b,savanna.bounds),savannaKind=null;
        if(inSavanna){
          var edges=savanna.patchEdge,thicket=G.U.smooth(edges[0],edges[1],grove);
          var acacias=G.U.lerp(savanna.treeChance[0],savanna.treeChance[1],thicket)*f.forestDensity;
          var scrub=acacias+G.U.lerp(savanna.shrubChance[0],savanna.shrubChance[1],thicket);
          var meadow=G.Geo.vnoise(lon*savanna.grassFrequency+31,lat*savanna.grassFrequency+9);
          var grasses=scrub+G.U.lerp(savanna.grassChance[0],savanna.grassChance[1],G.U.smooth(edges[0],edges[1],meadow));
          if(k>=grasses)continue;
          savannaKind=k<acacias?'acacia':k<scrub?'shrub':'grass';
        }
        if(!savannaKind&&!treeCandidate&&!floorPlant)continue;
        var t=G.Terrain.sample(lon,lat),lim=G.Terrain.heightLimits(lat).tree;
        // 고산 침엽수림은 지형 자료상 숲인 곳에서만 한계 높이까지 이어 간다.
        if(area&&area[4]==='western'&&b===5)lim=Math.max(lim,local.forestLimit);
        var mangrove=b===14&&t.elevation<30,nav=mangrove&&G.Hydro.at(lon,lat);
        if(t.elevation>lim||t.lake||shore<(coast.strength>.1?coastFx.coastTreeMargin:.035)&&!mangrove||nav&&nav.route&&nav.signed<.025||regions.ice(lon,lat))continue;
        var hillTree=temperate&&!coastPalm;
        var treeSlope=t.elevation>hillside.steepHeight||hillTree&&t.elevation>height[0]?G.Terrain.slope(lon,lat,t.elevation):0;
        if(t.elevation>hillside.steepHeight&&treeSlope>hillside.steepSlope)continue;
        if(hillTree&&t.elevation>height[0]){
          var rock=G.U.smooth(belt[2],belt[3],treeSlope)*G.U.smooth(height[0],height[1],t.elevation);
          var limit=G.U.smooth(lim-height[0],lim,t.elevation);
          if(k>density*f.forestDensity*(1-rock)*(1-limit))continue;
          stand*=1-rock;
        }
        if(grainPlaces.length&&shore>.075&&t.elevation<tall.cropHighest&&(isOpenLand(b)||b===4||b===5)&&cropAt(lon,lat,grainPlaces,tall)&&G.Terrain.slope(lon,lat,t.elevation)<tall.cropSlope)continue;
        var age=hash(ix+29,iy),range=age<style.youngShare?style.young:age>style.oldStart?style.old:style.mature;
        var growth=range[0]+hash(ix+121,iy)*(range[1]-range[0]);
        var treeRoll=hash(ix+334,iy+100);
        if(area)treeRoll=G.U.lerp(treeRoll,G.Geo.vnoise(lon*local.groveFrequency,lat*local.groveFrequency),local.mixNoise);
        var seed=Math.floor(hash(ix+618,iy-97)*4);
        if(savannaKind){
          var savannaProp=savannaPlant(lon,lat,ix,iy,shore,growth,savannaKind,savanna);
          if(savannaProp&&savannaKind==='acacia'&&savannaProp.rootX!=null){
            // 바오바브 무리는 남쪽의 건조 수림에만 드문드문 두고, 열린 풀밭에는 우산 모양 수관을 세운다.
            var dry=savanna.dryTrees,baobab=area&&area[5]==='acacia'&&shore>savanna.bank&&
              lon>dry[0]&&lon<dry[2]&&lat>dry[1]&&lat<dry[3]&&treeRoll<local.baobab;
            if(baobab||grassArt&&treeRoll<savanna.umbrellaShare){
              savannaProp.id=baobab?'tree-reg-2-'+seed:'tree-flat-'+Math.floor(hash(ix-77,iy+643)*8);
              savannaProp.rootX=null;savannaProp.form='acacia';savannaProp.zone='local';
              var spread=baobab?savannaProp.size*f.treeWorld*local.width[2]:
                growth*G.U.lerp(savanna.umbrellaWidth[0],savanna.umbrellaWidth[1],hash(ix-193,iy));
              savannaProp.size=dryPlantWidth(savannaProp.id,spread,shore,rainforest)/f.treeWorld;
            }
          }else if(grassArt&&savannaProp&&savannaKind==='grass'&&shore>savanna.bank&&treeRoll<savanna.stalkShare){
            var standGrass=G.U.smooth(savanna.grassPatches[0],savanna.grassPatches[1],meadow);
            var plume='detail-grass-plume-'+Math.floor(hash(ix-15,iy+106)*(standGrass>.5?6:8));
            savannaProp.id=plume;savannaProp.zone='local';
            savannaProp.worldSize=dryPlantWidth(plume,G.U.lerp(savanna.stalkWidth[0],savanna.stalkWidth[1],
              .44*standGrass+.56*hash(ix-460,iy)),shore,savanna);
            savannaProp.opacity=G.U.lerp(savanna.stalkAlpha[0],savanna.stalkAlpha[1],standGrass);
          }
          if(savannaProp)out.push(savannaProp);
          continue;
        }
        if(region&&t.elevation<rainforest.highland){
          var damp=regions.marsh(lon,lat,shore,G.Terrain.coarseHeight(lon,lat));
          if(damp>.61&&hash(ix+64,iy)<G.U.smooth(.61,.84,damp)*.84)continue;
          var ground=rainforest.floor[Math.floor(plantMix(ix,iy,73)*rainforest.floor.length)];
          var priority=hash(ix,iy+19);
          if(floorPlant){
            addForestFloor(out,ground,lon,lat,ground[2]*growth,shore,priority,rainforest);
            continue;
          }
          if(hash(ix+131,iy)>rainforest.canopyDensity)continue;
          var forms=rainforest.crowns,palmShare=shore<rainforest.bank?rainforest.bankPalmShare:rainforest.palmShare;
          if(shore>=rainforest.bank&&emergentSite(ix,iy,rainforest.emergentCell))forms=region.emergents;
          else if(plantMix(ix,iy,53)<palmShare)forms=region.palms;
          var plant=forms[Math.floor(plantMix(ix,iy,93)*forms.length)];
          var spriteId=plant[0],leafForm=plant[1];
          if(region!==rainforest.amazon&&spriteId.indexOf('tree-tropical-')===0){
            // 기존 지역 나무 자리에는 그곳 수종의 원화와 잎 단서를 함께 유지한다.
            var nativeTree=G.Terrain.species(lon,lat,t);
            spriteId='tree-'+nativeTree.form+'-'+spriteId.slice(-1);leafForm=nativeTree.id;
          }
          var choice=region!==rainforest.amazon&&area?regions.localTree(area,leafForm,treeRoll,b,t.elevation):null;
          if(choice!=null){
            spriteId=typeof choice==='number'?'tree-reg-'+choice+'-'+seed:'tree-'+choice+'-'+seed%2;
            leafForm=typeof choice==='number'?local.foliage[choice]:choice;
          }
          var width=dryPlantWidth(spriteId,plant[2]*growth*(typeof choice==='number'?local.width[choice]:1),shore,rainforest);
          if(width<rainforest.minTreeWidth)continue;
          out.push({lon:lon,lat:lat,id:spriteId,form:leafForm,size:width/f.treeWorld,priority:priority});
          if(forms!==rainforest.crowns&&hash(ix+101,iy)<rainforest.rootCoverShare){
            var footLon=lon+(hash(ix+109,iy)-.5)*width*rainforest.rootOffset[0],footLat=lat-width*rainforest.rootOffset[1];
            var footShore=G.Geo.sdf(footLon,footLat)/G.Geo.TEX_PER_DEG;
            if(!G.Terrain.isLake(footLon,footLat))addForestFloor(out,ground,footLon,footLat,width*rainforest.rootCoverWidth,footShore,priority,rainforest);
          }
          continue;
        }
        if(!treeCandidate)continue;
        var species=G.Terrain.species(lon,lat,t),roll=hash(ix+93,iy);
        if(!bank&&!coastPalm&&hash(ix,iy+97)<style.groveMix){
          var patch=G.Geo.vnoise(lon*style.groveFrequency+43,lat*style.groveFrequency-26);
          roll=clamp(.5+(patch-.5)*1.7,0,1);
        }
        var form=mixedForm(species.form,t,lon,lat,shore,coastPalm,bank,oasis,roll,style);
        var native=regional&&!coastPalm?regions.localTree(area,form,treeRoll,b,t.elevation):null;
        var special=typeof native==='number';
        if(native!=null)form=special?local.foliage[native]:native;
        var size=growth*(special?local.width[native]:style.treeScale[form]||1)*(b===1?f.tropicalScale:1);
        var treeId=special?'tree-reg-'+native+'-'+seed:'tree-'+form+'-'+(hash(ix+77,iy)>0.5?1:0);
        if(grassArt&&native===0&&hash(ix+803,iy-219)<local.pineSpread){
          treeId='tree-cliff-'+Math.floor(hash(ix-481,iy)*8);
          size*=local.pineHeight;
        }
        if(hillTree)size*=G.U.lerp(hillside.size[0],hillside.size[1],Math.sqrt(stand));
        if(special){
          size=dryPlantWidth(treeId,size*f.treeWorld,shore,rainforest)/f.treeWorld;
          if(size<rainforest.minTreeWidth/f.treeWorld)continue;
        }
        if(forestArt&&(b===14||b===0)){
          size=estuaryPlantWidth(treeId,size*f.treeWorld,lon,lat,b,rainforest,nav)/f.treeWorld;
          if(size<=0)continue;
        }
        // 잎의 농담은 수종 추첨과 분리해 같은 비탈에서 자란 나무끼리 빛이 이어지게 한다.
        var light=hillTree?stand*(.5+.5*patches):0;
        if(hillTree&&area&&local.companions[area[4]]&&treeSlope>rockLook.slope&&
           hash(ix-274,iy+28)<local.saplings[0]){
          var sap=local.saplings,angle=hash(ix+154,iy+372)*Math.PI*2;
          var spacing=size*f.treeWorld*sap[1],sx=G.Geo.wrapLon(lon+spacing*Math.cos(angle)),sy=lat+spacing*Math.sin(angle);
          var shoot=(area[5]==='fir'||area[5]==='andes'?'fir':'pine');
          var sid='tree-'+shoot+'-'+(seed%2),safe=G.Geo.sdf(sx,sy)/G.Geo.TEX_PER_DEG;
          var young=dryPlantWidth(sid,size*f.treeWorld*G.U.lerp(sap[2],sap[3],hash(ix,iy-16)),safe,rainforest);
          if(young>rainforest.minTreeWidth&&G.Terrain.coarseHeight(sx,sy)<lim&&!G.Terrain.isLake(sx,sy)){
            out.push({lon:sx,lat:sy,id:sid,form:shoot,size:young/f.treeWorld,priority:hash(ix-19,iy+61),tint:1});
          }
        }
        if(native===8&&hash(ix-871,iy+81)<local.youngPalm[0]){
          // 대추야자의 곁순은 바로 옆 마른 땅에만 놓는다.
          var lean=hash(ix-187,iy)>.5?1:-1;
          var offset=size*f.treeWorld*local.youngPalm[1],px=G.Geo.wrapLon(lon+lean*offset),py=lat+offset*.24;
          var sibling='tree-reg-8-'+(seed+1)%4,margin=G.Geo.sdf(px,py)/G.Geo.TEX_PER_DEG;
          var dw=dryPlantWidth(sibling,size*f.treeWorld*G.U.lerp(local.youngPalm[2],local.youngPalm[3],hash(ix-281,iy)),margin,rainforest);
          if(dw>rainforest.minTreeWidth&&!G.Terrain.isLake(px,py))out.push({lon:px,lat:py,id:sibling,
            form:'palm',size:dw/f.treeWorld,priority:hash(ix,iy+31)});
        }
        out.push({lon:lon,lat:lat,id:treeId,
          form:species.form===form?species.id:form,size:size,priority:hash(ix,iy+19),
          tint:hillTree&&!special?(light<hillside.leafBreaks[0]?3:light>hillside.leafBreaks[1]?2:1):0});
      }
    }
    var DN=Math.ceil(2/dfx.decorCell),dc=2/DN;
    for(var j=0;j<DN;j++){
      yield;
      for(var i=0;i<DN;i++){
        var ix=cx*DN+i,iy=cy*DN+j,lon=G.Geo.wrapLon((ix+.12+hash(ix+4,iy)*.76)*dc),lat=(iy+.12+hash(ix,iy+8)*.76)*dc,k=hash(ix+51,iy+31);
        var s=G.Geo.sdf(lon,lat)/G.Geo.TEX_PER_DEG;if(s<.025||Math.abs(lat)>82)continue;
        var t=G.Terrain.sample(lon,lat);if(t.lake)continue;
        var ice=regions.ice(lon,lat);
        var slope=ice||t.elevation>dfx.regions.cliffs.coastBase||isOpenLand(t.biome)||grainPlaces.length?G.Terrain.slope(lon,lat,t.elevation):0,kind=null,size=0,opacity=1;
        var grain=grainPlaces.length&&s>.075&&slope<tall.cropSlope&&t.elevation<tall.cropHighest&&
          (isOpenLand(t.biome)||t.biome===4||t.biome===5)&&cropAt(lon,lat,grainPlaces,tall);
        var extra=regions.select(lon,lat,t,s,slope,ix,iy,grain,ice);
        var area=belts.length?regions.province(lon,lat,belts):null;
        if(area&&!ice&&!grain)extra=regions.localRidge(area,lon,lat,t,s,slope,ix,iy,extra);
        if(!extra&&!grain)extra=regions.scatter(lon,lat,t,s,slope,ix,iy,ice);
        if(extra&&(!extra.crag||!coversRidge(ridges,lon,lat,extra.worldSize,dfx.ridgeClearance,true))){
          out.push(extra);
          if(extra.crag||ice)continue;
        }
        if(ice)continue;
        var b=tall.miscanthusBox,grove=G.Geo.vnoise(lon*2+11,lat*2+4);
        var easternMeadow=lon>=b[0]&&lon<=b[1]&&lat>=b[2]&&lat<=b[3]&&(isOpenLand(t.biome)||t.biome===4||t.biome===5);
        var rocky=rockDetail(t,lon,lat,s,slope,k,rocks);
        var river=s<plains.reedBand[1]&&G.Hydro.at(lon,lat);
        var wetBank=s>plains.reedBand[0]&&s<plains.reedBand[1]&&
          (river&&river.signed>plains.reedBand[0]&&river.signed<plains.reedBand[1]||G.Terrain.nearLake(lon,lat));
        var plantCover=clamp((grove-.25)/.42,0,1),plantOpacity=tall.opacity[0]+plantCover*(tall.opacity[1]-tall.opacity[0]);
        var localRange=area&&local.relief[area[4]]&&area[4]!=='alps'&&
          !(hash(ix+333,iy-307)<local.companions[area[4]]);
        var mountain=!localRange&&temperateLand(t.biome)&&t.elevation>rockLook.start&&
          t.elevation<G.Terrain.heightLimits(lat).snow&&slope>rockLook.slope;
        // 강가와 해안, 이름 있는 봉우리 주위에는 암봉을 추가하지 않는다.
        if(mountain&&k<rockLook.chance*G.U.smooth(rockLook.start,rockLook.full,t.elevation)&&
           G.Terrain.rockForm(lon,lat,t.elevation)==='granite'){
          var w=G.U.lerp(rockLook.width[0],rockLook.width[1],hash(ix+301,iy));
          var pass=s>w*rockLook.footGap&&!coversRidge(ridges,lon,lat,w,dfx.ridgeClearance);
          if(pass){
            var summit=lat+w*rockLook.crownRise;
            pass=G.Geo.sdf(lon,summit)/(4096/360)>w*rockLook.crownGap&&!G.Terrain.isLake(lon,summit);
          }
          if(pass){
            var bare=G.U.smooth(rockLook.bareSlope[0],rockLook.bareSlope[1],slope);
            if(t.elevation<G.Terrain.heightLimits(lat).tree&&hash(ix+613,iy)<rockLook.woodedShare*(1-bare)){
              // 같은 암봉이 줄지어 서는 대신 나무가 자랄 수 있는 고도에 숲이 덮인 낮은 능선을 섞는다.
              var family=bare>hash(ix+144,iy)?0:2;
              var rid=regions.id('temperate',false,family,Math.floor(hash(ix,iy+410)*dfx.regions.scenery.length));
              out.push({lon:lon,lat:lat,id:rid,form:'granite',worldSize:w,zone:'temperate',
                size:1,opacity:rockLook.opacity,priority:0,crag:true});
              continue;
            }
            var styleId=Math.floor(hash(ix+91,iy+139)*rockLook.seeds*rockLook.profiles.length);
            var crag=yield* bakeCrag(styleId,rockLook);
            out.push({lon:lon,lat:lat,id:crag,form:'granite',worldSize:w,
              size:1,opacity:rockLook.opacity,priority:0,crag:true});
            continue;
          }
        }
        // 사막의 암반은 실제 경사 음영과 지정 경관에서만 드러낸다.
        if(!localRange&&t.biome!==13&&t.elevation>800&&slope>.30&&s>dfx.ridgeWorld*.55&&k<dfx.ridgeChance){
          var rock=G.Terrain.rockForm(lon,lat,t.elevation);
          if(rock!=='snowridge'){
            kind=rock;size=dfx.ridgeWorld*(.8+hash(ix,iy+43)*.4);
            if(ridges.length&&coversRidge(ridges,lon,lat,size,dfx.ridgeClearance))continue;
          }
        }
        else if(t.biome===13&&lon>-118&&lon<-103&&lat>22&&lat<35&&k<dfx.cactusChance){kind='cactus';size=dfx.shrubWorld*1.6;}
        else if(grain&&k<tall.cropChance*(.64+.36*plantCover)){
          kind=grain;size=tall.cropWidth*(.72+hash(ix+69,iy)*.27);opacity=plantOpacity;
        }
        else if(rocky){kind=rocky;size=rocks.width[kind]*(.73+.40*hash(ix+27,iy));}
        else if(wetBank&&t.biome!==11&&t.elevation<G.Terrain.heightLimits(lat).tree&&k<tall.reedChance*(.58+.42*plantCover)){
          kind='reed-tall';size=tall.reedWidth*(.72+hash(ix+31,iy)*.32);opacity=plantOpacity;
        }
        else if(easternMeadow&&grove>.29&&grove<.64&&t.elevation<G.Terrain.heightLimits(lat).tree&&k<tall.miscanthusChance*(.62+.38*plantCover)){
          kind='miscanthus';size=tall.miscanthusWidth*(.66+hash(ix+36,iy)*.35);opacity=plantOpacity;
        }
        else if(t.biome===11&&t.elevation<G.Terrain.heightLimits(lat).tree&&k<dfx.shrubChance){kind=G.Terrain.snowCover(lon,lat,t.biome)>.5?'snowshrub':'shrub';size=dfx.shrubWorld;}
        else if((t.biome===1||t.biome===2)&&t.elevation<G.Terrain.heightLimits(lat).tree&&k<dfx.shrubChance){kind=k<dfx.shrubChance*.45?'fern':'broadleaf';size=dfx.shrubWorld*1.4;}
        else if(temperateLand(t.biome)&&slope<belt[1]&&
                t.elevation<G.Terrain.heightLimits(lat).tree&&grove<hillside.grove[1]&&k<hillside.tufts){
          kind='grass';size=hillside.tuftWidth*(.55+.55*hash(ix,iy+17));opacity=plantOpacity;
        }
        else if(t.biome>=4&&t.biome<=6&&slope<dfx.stoneMinSlope&&t.elevation<G.Terrain.heightLimits(lat).tree&&k<style.forestUnderstory){
          if(grove>.32&&grove<.59){kind=t.biome===6?'shrub':k<style.forestUnderstory*.45?'fern':'shrub';size=dfx.shrubWorld*(.7+.6*hash(ix,iy+17));}
        }
        else if(t.biome===14&&k<dfx.shrubChance){kind='reeds';size=dfx.shrubWorld;}
        else if(isOpenLand(t.biome)&&t.elevation<G.Terrain.heightLimits(lat).snow&&k<dfx.grassChance&&
          !(savannaArt&&savannaAt(lon,lat,t.biome,savanna.bounds))){
          var clump=G.Geo.vnoise(lon*4+31,lat*4+9),edges=plains.grassClump;
          var cover=clamp((clump-edges[0])/(edges[1]-edges[0]),0,1);
          if(k<dfx.grassChance*(plains.grassMin+(1-plains.grassMin)*cover)){
            kind='grass';size=dfx.grassWorld*(.48+cover*.46);opacity=plains.grassOpacity[0]+cover*(plains.grassOpacity[1]-plains.grassOpacity[0]);
          }
        }
        if(kind&&data.sprites['detail-'+kind+'-0']){
          var layouts=rocks.width[kind]?rocks.layoutScale:null;
          var variants=layouts?layouts.length:2;
          var variant=Math.floor(hash(ix+92,iy)*variants),id='detail-'+kind+'-'+variant;
          if(!data.sprites[id])id='detail-'+kind+'-0';
          else if(layouts)size*=layouts[variant];
          if(layouts&&ridges.length&&coversRidge(ridges,lon,lat,size,dfx.ridgeClearance,true))continue;
          if(forestArt&&foliage.test(id)&&t.elevation<rainforest.highland){
            if(rainforestRegion(lon,lat,t.biome,rainforest))size=dryPlantWidth(id,size,s,rainforest);
            else size=estuaryPlantWidth(id,size,lon,lat,t.biome,rainforest,river);
            if(size<=0)continue;
          }
          out.push({lon:lon,lat:lat,id:id,form:kind,size:1,worldSize:size,opacity:opacity,priority:hash(ix+13,iy+19)});
        }
      }
    }
    // 한 구역의 수목을 한 번 정해 두면 줌이나 이웃 구역의 밀도가 달라져도 같은 나무가 남는다.
    if(out.length>f.plantsPerChunk){out.sort(function(a,b){return a.priority-b.priority;});out.length=f.plantsPerChunk;}
    // 새 경관을 그리는 비용이 첫 화면 한 장에 몰리지 않게 구역 준비 시간 안에서 나눈다.
    for(var i=0;i<out.length;i++){
      if(out[i].zone&&nativePart.test(out[i].id)&&!regions.ready(out[i].id)){yield* regions.preparePicture(out[i].id);yield;}
    }
    var lon=cx*2+1,lat=cy*2+1,origin=lat+G.Terrain.lift(lon,lat),z=f.forestTileZoom;
    var tile={lon:lon,lat:lat,plants:[],grid:new Map(),left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
    for(var n=0;n<out.length;n++){
      if(n&&n%dfx.regions.placeBatch===0)yield;
      var t=out[n],w=z*(t.worldSize||f.treeWorld*t.size),m=A.metrics(t.id,w);if(!m)continue;
      if(t.aspect)m.height=w*t.aspect;
      // 작은 암봉은 원래 자리에 둔다. 바다 쪽으로 삐져나간 만큼만 줄이고, 작은 섬에는 무리하게 넣지 않는다.
      if(t.crag||/^detail-(granite|karst|pillar|volcano|wall|sandstone|snowridge)-/.test(t.id)){
        var shore=dfx.coastFit;
        if(!dryRidge(t.lon,t.lat,w/z,m.height/z,dfx.formationFoot,shore)){
          var scale=1;
          for(var step=1;step<shore.scales.length;step++){
            scale=shore.scales[step];
            if(scale<shore.smallest||dryRidge(t.lon,t.lat,w*scale/z,m.height*scale/z,dfx.formationFoot,shore))break;
          }
          if(scale<shore.smallest)continue;
          w*=scale;m.height*=scale;
        }
      }
      var x=G.Geo.wrapLon(t.lon-lon)*z,foot=(origin-t.lat-G.Terrain.lift(t.lon,t.lat))*z;
      var p={id:t.id,x:x-w/2,y:foot-m.height*dfx.formationFoot,foot:foot,w:w,h:m.height,
        tree:!t.worldSize,crag:t.crag,tint:t.tint||0,shape:0,opacity:t.opacity==null?1:t.opacity};
      // 좌표에 고정한 수형으로 확대·축소와 구역 재진입을 맞춘다. 강변·사바나 전용 그림판은 고유 밑동을 유지한다.
      if(p.tree&&/^tree-[a-z]+-[01]$/.test(t.id)){
        var variation=hash(Math.floor((t.lon+180)*256),Math.floor((t.lat+90)*256));
        p.shape=Math.floor(variation*hillside.crowns.length);
      }
      // 구역을 넘거나 되돌아와도 같은 군락. 원화 발치 기준과 그림자도 함께 옮긴다.
      if(!t.zone&&!/^tree-(reg|cliff)-/.test(t.id)){
        var kind=G.Terrain.biome(t.lon,t.lat);
        if(kind!==4&&kind!==5&&kind!==6||t.crag||G.Terrain.coarseHeight(t.lon,t.lat)>dfx.regions.highStart){
          p.group=Math.floor(hash(Math.floor((t.lon+180)*731),Math.floor((t.lat+90)*613))*dfx.regions.groups.length);
        }
      }
      if(t.rootX!=null){
        p.x=x-w*t.rootX;p.y=foot-m.height;
        var main=dfx.regions.groups[p.group||0][0];
        p.shadowX=p.x+w*(main[0]+main[1]*t.rootX);
      }
      tile.plants.push(p);
      tile.left=Math.min(tile.left,p.x);tile.top=Math.min(tile.top,p.y,p.foot-p.w*.24);
      tile.right=Math.max(tile.right,p.x+p.w*(p.tint?1.2:1.1));tile.bottom=Math.max(tile.bottom,p.y+p.h,p.foot+p.w*(p.tint?.33:.24));
      if(t.herb||foliage.test(p.id)){
        if(!t.herb)p.form=t.form;
        coverCells(p.x,p.y,p.w,p.h,function(key){
          if(!tile.grid.has(key))tile.grid.set(key,[]);tile.grid.get(key).push(p);
        });
      }
    }
    tile.plants.sort(function(a,b){return a.foot-b.foot;});
    return tile;
  }
  // 성긴 아카시아는 줄기의 실제 발치에서 시작해 오른쪽으로 옅어지는 그림자를 쓴다.
  var acaciaShade;
  function acaciaShadow(){
    if(acaciaShade)return acaciaShade;
    acaciaShade=document.createElement('canvas');acaciaShade.width=64;acaciaShade.height=32;
    var c=acaciaShade.getContext('2d',{willReadFrequently:true});c.scale(2,1);
    var shade=c.createRadialGradient(9,16,0,16,16,16);
    shade.addColorStop(0,'#17200b');shade.addColorStop(.62,'rgba(29,35,14,.64)');
    shade.addColorStop(1,'rgba(29,35,14,0)');c.fillStyle=shade;c.fillRect(0,0,32,32);
    return acaciaShade;
  }
  // 같은 수종의 원형 두 장으로 줄기와 곁가지를 합친다. 숲을 그릴 때와 대원·동물을 가릴 때 같은 판을 쓴다.
  var treeForms=new Map();
  // 지역 전용 나무가 있는 경우 같은 잎을 일반 산지와 초원의 수형에도 쓴다.
  var crownPieces={
    'tree-emergent-0':'tree-kapok-amazon','tree-emergent-1':'tree-fig-amazon',
    'tree-fanpalm-0':'detail-fanpalm-amazon','tree-fanpalm-1':'tree-palmgrove-amazon',
    'tree-acacia-0':'tree-acacia-savanna-0','tree-acacia-1':'tree-acacia-savanna-2'
  };
  function treeCrown(id,shape,tint){
    var look=G.FX.terrainBiomes.foothills,key=id+':'+shape+':'+tint;
    if(treeForms.has(key))return treeForms.get(key);
    var src=data.sprites[id],cv=document.createElement('canvas');
    var scale=Math.min(1,look.crownPixels/Math.max(src.w,src.h));
    cv.width=Math.round(src.w*scale);cv.height=Math.round(src.h*scale);
    var c=cv.getContext('2d',{willReadFrequently:true}),branches=look.crowns[shape];
    var other=id.slice(0,-1)+(id.endsWith('1')?'0':'1');
    var root=cv.height*G.FX.terrainBiomes.formationFoot;
    var acacia=id.indexOf('tree-acacia-')===0?look.acacia:null;
    // 기본 아카시아는 높은 줄기에서 갈라지는 가지 끝에 납작한 수관을 얹는다.
    if(acacia){
      var fork=branches[branches.length-1][2]*acacia.spread+.5;
      c.setTransform(cv.width,0,0,cv.height,0,0);
      c.strokeStyle=acacia.bark;c.lineCap='round';c.lineWidth=acacia.trunk;
      c.beginPath();c.moveTo(.5,root/cv.height);c.lineTo(fork,acacia.fork);c.stroke();
      c.lineWidth*=.53;
      for(var j=-1;j<=1;j++){
        c.beginPath();c.moveTo(fork,acacia.fork);
        c.quadraticCurveTo(fork+j*acacia.spread*.68,acacia.fork-.1,fork+j*acacia.spread,acacia.fork-.28);
        c.stroke();
      }
    }
    if(tint)c.filter=look.leafFilters[tint-1];
    for(var i=0;i<branches.length;i++){
      var limb=branches[i],dx=limb[2]*cv.width;
      // 그림 위쪽만 좌우로 옮겨 갈래를 벌린다. 밑동과 아래 그림자의 기준점은 고정한다.
      var sy=acacia?limb[1]*acacia.crownHeight:limb[1],base=acacia?cv.height*acacia.fork:root;
      c.setTransform(limb[0],0,-dx/root,sy,cv.width*(1-limb[0])*.5+dx,base-root*sy);
      var source=i===branches.length-1?id:other;
      // 곁가지는 잎만 얹고 한가운데 줄기만 흙에 닿게 한다.
      var piece=crownPieces[source],local=piece&&data.sprites[piece];
      var cut=local?(acacia?look.acacia.cuts[+source.slice(-1)]:0):look.rootTrim[source.split('-')[1]];
      if(local)source=piece;
      if(cut||i<branches.length-1&&!local&&source.endsWith('-0')){
        var r=data.sprites[source],im=r&&images[r.sheet];
        if(!im||(im.complete!==undefined&&(!im.complete||!im.naturalWidth)))return null;
        var fraction=i<branches.length-1?Math.min(cut||1,look.branchTrim):cut;
        c.drawImage(im,r.x,r.y,r.w,r.h*fraction,0,0,cv.width,root);
      }else if(!A.sprite(c,source,0,0,cv.width,cv.height))return null;
    }
    c.resetTransform();c.filter='none';
    var fade=c.createLinearGradient(0,root-cv.height*look.footBlend,0,root);
    fade.addColorStop(0,'#000');fade.addColorStop(1,'transparent');
    c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,0,cv.width,cv.height);
    // 가지 끝은 빛을 받고, 겹친 아랫잎에는 하늘빛이 남는다. 가림 판과 같은 수관을 쓴다.
    var sun=c.createLinearGradient(cv.width*.28,0,cv.width*.62,root);
    sun.addColorStop(0,look.crownSun);sun.addColorStop(.39,'transparent');sun.addColorStop(1,look.crownShade);
    c.globalCompositeOperation='source-atop';c.fillStyle=sun;c.fillRect(0,0,cv.width,cv.height);
    treeForms.set(key,cv);
    return cv;
  }
  // 수종마다 실제 잎 실루엣을 한 번만 눕혀 그늘을 만든다. 숲 판을 다시 쓸 때는 계산하지 않는다.
  var treeShadows=new Map();
  function crownShadow(id){
    if(treeShadows.has(id))return treeShadows.get(id);
    var look=G.FX.terrainBiomes.foothills;
    var cv=document.createElement('canvas');
    cv.width=look.shadePixels;cv.height=cv.width/2;
    // 숲 조각과 같은 메모리에서 읽어 나무마다 그래픽 카드와 그림을 주고받지 않는다.
    var c=cv.getContext('2d',{willReadFrequently:true}),w=cv.width,h=cv.height;
    c.setTransform(.61,0,-.37,-.58,.37*w,.77*h);
    if(!A.sprite(c,id,0,0,w,h))return null;
    c.resetTransform();c.globalCompositeOperation='source-in';c.fillStyle=look.shadeColor;
    c.fillRect(0,0,w,h);
    treeShadows.set(id,cv);
    return cv;
  }
  var canReadTile=true;
  function* paintPlants(ctx,plants,raster){
    ctx.globalAlpha=.17;
    var batch=fx().forestPaintBatch;
    for(var i=0;i<plants.length;i++){
      if(i%batch===0)yield;
      var p=plants[i];
      if(p.crag){
        var low=/^(kopje|shelf)-/.test(p.id);
        ctx.globalAlpha=G.FX.terrainBiomes.foothills.crag.baseShade*(low?G.FX.terrainBiomes.localArt.lowShade:nativePart.test(p.id)?.41:1);
        ctx.drawImage(acaciaShadow(),p.x+p.w*.10,p.foot-p.h*.39,p.w*.98,p.h*.43);
        ctx.globalAlpha=.17;
      }
      if(!p.tree)continue;
      if(p.shadowX!=null){
        var span=G.FX.terrainBiomes.vegetation.savanna.shadowSize,sw=p.w*span[0],sh=p.w*span[1];
        ctx.drawImage(acaciaShadow(),p.shadowX-sw*.28,p.foot-sh*.5,sw,sh);
        continue;
      }
      // 밑동 바로 아래는 짙고 가지 끝으로 갈수록 풀과 흙이 비치는 그늘.
      var look=G.FX.terrainBiomes.foothills;
      ctx.globalAlpha=p.tint?look.shadow:.22;
      ctx.drawImage(acaciaShadow(),p.x+p.w*.12,p.foot-p.w*.23,p.w*1.08,p.w*.47);
      var silhouette=crownShadow(p.id),cast=look.canopyShade;
      if(silhouette){
        ctx.globalAlpha=cast[2];
        ctx.drawImage(silhouette,p.x+p.w*.03,p.foot-p.w*.14,p.w*cast[0],p.w*cast[1]);
      }
      ctx.globalAlpha=look.rootShade;
      var feet=p.group?G.FX.terrainBiomes.regions.groups[p.group]:null;
      // 군락 안의 작은 나무도 각자의 줄기가 끝나는 지점에 그림자가 닿는다.
      for(var k=0;k<(feet?feet.length:1);k++){
        var f=feet&&feet[k],base=f?p.foot-p.h*f[3]:p.foot;
        var w=f?p.w*f[1]:p.w,x=f?p.x+p.w*f[0]:p.x;
        ctx.drawImage(acaciaShadow(),x+w*.24,base-w*.13,w*.65,w*.23);
      }
      ctx.globalAlpha=.17;
    }
    for(var i=0;i<plants.length;i++){
      if(i%batch===0){
        // 캔버스는 그리기를 복사 순간까지 미룬다. 작은 조각마다 실제 픽셀까지 마쳐 첫 합성에 쌓이지 않게 한다.
        // 파일판에서 다른 로컬 그림을 얹으면 픽셀 읽기가 막힐 수 있다. 그리기는 계속한다.
        if(raster&&canReadTile){
          try{ctx.getImageData(0,0,1,1);}
          catch(e){if(e.name!=='SecurityError')throw e;canReadTile=false;}
        }
        yield;
      }
      var p=plants[i];ctx.globalAlpha=p.opacity;A.sprite(ctx,p.id,p.x,p.y,p.w,p.h,p.shape,p.tint,p.group);
    }
    ctx.globalAlpha=1;
  }
  function* rasterTile(tile,res){
    var cv=document.createElement('canvas');
    cv.width=Math.ceil((tile.right-tile.left+2)*res);cv.height=Math.ceil((tile.bottom-tile.top+2)*res);
    var tc=cv.getContext('2d',{willReadFrequently:true});tc.setTransform(res,0,0,res,(1-tile.left)*res,(1-tile.top)*res);
    yield* paintPlants(tc,tile.plants,true);return cv;
  }
  // 두 해상도의 판은 같은 수목과 같은 발치를 쓴다. 더 가까이에서는 원화를 직접 그린다.
  function* paintTile(ctx,tile,scale,left,top,right,bottom){
    var f=fx(),detail=f.forestDetailZoom/f.forestTileZoom,cv,res;
    if(scale<=1){
      res=1;cv=tile.canvas||(tile.canvas=yield* rasterTile(tile,res));
    }else if(scale<=detail){
      res=detail;cv=detailTiles.get(tile);
      if(cv)detailTiles.delete(tile);else cv=yield* rasterTile(tile,res);
      detailTiles.set(tile,cv);
      if(detailTiles.size>f.forestDetailTiles)detailTiles.delete(detailTiles.keys().next().value);
    }
    if(cv){
      ctx.drawImage(cv,tile.left-1,tile.top-1,cv.width/res,cv.height/res);
    }else{
      yield* paintPlants(ctx,tile.plants.filter(function(p){
        return p.x+p.w*(p.tint?1.2:1.1)>=left&&p.x<=right&&Math.max(p.y+p.h,p.foot+p.w*(p.tint?.33:.24))>=top&&p.y<=bottom;
      }));
    }
  }
  // 잎 단서는 지도에 배치한 나무와 풀에서 가까운 종류를 고른다.
  A.nearbyFoliage=function(lon,lat,radius){
    if(!last||!G.Terrain.ready)return null;
    var z=fx().forestTileZoom,reach=radius*z,weights=new Map();
    var left=Math.floor((lon-radius)/2),right=Math.floor((lon+radius)/2);
    var bottom=Math.max(-41,Math.floor((lat-radius)/2)),top=Math.min(40,Math.floor((lat+radius)/2));
    for(var cy=bottom;cy<=top;cy++)for(var cx=left;cx<=right;cx++){
      var wrapped=((cx+90)%180+180)%180-90,tile=chunks.get(wrapped+':'+cy);
      if(!tile)return null;
      var x=G.Geo.wrapLon(lon-tile.lon)*z;
      var y=(tile.lat+G.Terrain.lift(tile.lon,tile.lat)-lat-G.Terrain.lift(lon,lat))*z;
      tile.plants.forEach(function(p){
        if(!p.form)return;
        var distance=Math.hypot(p.x+p.w/2-x,p.foot-y);
        if(distance<reach)weights.set(p.form,(weights.get(p.form)||0)+(1-distance/reach)*(p.tree?2:1));
      });
    }
    return Array.from(weights.keys()).sort(function(a,b){return weights.get(b)-weights.get(a);});
  };
  // 화면에 그린 수목 판의 투명도를 잎 단서 판에만 겹쳐, 수관에 닿는 잎을 가린다.
  A.maskFoliage=function(ctx,x,y,w,h,opacity){
    if(!foliageView)return;
    var v=foliageView,s=v.scale;
    ctx.save();ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=v.fade*opacity;
    ctx.drawImage(v.canvas,(x-v.x)/s,(y-v.y)/s,w/s,h/s,0,0,w,h);
    ctx.restore();
  };
  // 동물보다 앞에 있는 수목과 바위의 실제 윤곽으로 동물 그림을 가린다.
  function wildlifeProps(x,y,w,h,visit){
    var v=wildlifeView;if(!v)return;
    v.rocks.forEach(function(p){if(p.x<x+w&&p.x+p.w>x&&p.y<y+h&&p.y+p.h>y)visit(p);});
    v.tiles.forEach(function(view){
      var s=view.scale*v.ratio,ox=view.x*v.ratio+v.dx,oy=view.y*v.ratio+v.dy,tile=view.tile;
      var left=(x-ox)/s,top=(y-oy)/s,right=left+w/s,bottom=top+h/s;
      if(right<tile.left||left>tile.right||bottom<tile.top||top>tile.bottom)return;
      tile.plants.forEach(function(p){
        if(p.x>=right||p.x+p.w<=left||p.y>=bottom||p.y+p.h<=top)return;
        if(p.tree||p.crag||/^detail-(?:stone|granite|sandstone|basalt|limestone|snowridge|boulder|rock)/.test(p.id))
          visit({id:p.id,shape:p.shape,tint:p.tint,group:p.group,x:ox+p.x*s,y:oy+p.y*s,w:p.w*s,h:p.h*s,foot:oy+p.foot*s,opacity:p.opacity});
      });
    });
  }
  A.wildlifeCover=function(x,y,radius,minWidth){
    var best=null,dist=radius;
    wildlifeProps(x-radius,y-radius,radius*2,radius*2,function(p){
      if(p.w<minWidth||p.h<minWidth*.72)return;
      var d=Math.hypot(p.x+p.w/2-x,p.foot-y);
      if(d<dist){best=p;dist=d;}
    });
    return best;
  };
  A.maskWildlife=function(ctx,x,y,pivot,size,strength){
    if(!wildlifeView)return;
    ctx.save();ctx.globalCompositeOperation='destination-out';
    wildlifeProps(x-size*.72,y-size*1.3,size*1.44,size*1.43,function(p){
      if(p.foot<y+1)return;
      ctx.globalAlpha=wildlifeView.fade*p.opacity*(strength==null?1:strength);
      A.sprite(ctx,p.id,p.x-x+pivot[0],p.y-y+pivot[1],p.w,p.h,p.shape,p.tint,p.group);
    });
    ctx.restore();
  };
  // 판을 시작할 때 좌표를 고정한다. 카메라가 움직여도 새 판과 그 안의 나무가 함께 움직인다.
  function startPlate(cam,toScreen,width,height,margin,sx,sy,key){
    var w=width+margin*2,h=height+margin*2;
    var scale=cam.zoom/fx().forestTileZoom,views=[],count=0,candidates=0;
    last.tiles.slice().sort(function(a,b){return b.lat-a.lat||a.lon-b.lon;}).forEach(function(tile){
      candidates+=tile.plants.length;
      var p=toScreen(tile.lon,tile.lat),left=(-margin-p[0])/scale,top=(-margin-p[1])/scale;
      var right=left+w/scale,bottom=top+h/scale;
      if(tile.right<left||tile.bottom<top||tile.left>right||tile.top>bottom)return;
      views.push({tile:tile,x:p[0],y:p[1],scale:scale,left:left,top:top,right:right,bottom:bottom});
      count+=tile.plants.length;
    });
    var formations=[];
    (G.LANDSCAPE_FORMATIONS||[]).forEach(function(site){
      if(outsideRidge(site,cam.lon,cam.lat,sx,sy))return;
      var r=A.ridgeSite(site);
      if(Math.abs(G.Geo.wrapLon(r.lon-cam.lon))>sx||Math.abs(r.lat-cam.lat)>sy)return;
      var p=toScreen(r.lon,r.lat),w=Math.min(r.width*cam.zoom,G.FX.terrainBiomes.detailMaxPx);
      var id=A.formationId(r),m=A.metrics(id,w);if(!m)return;
      var x=p[0]-w/2,y=p[1]-m.height*A.formationFoot(r);
      if(x+w>=-margin&&x<=width+margin&&y+m.height>=-margin&&y<=height+margin)
        formations.push(r);
    });
    var canvas=null,pc=null;
    if(views.length){
      canvas=spareCanvas||document.createElement('canvas');spareCanvas=null;
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==h)canvas.height=h;
      pc=canvas.getContext('2d');pc.setTransform(1,0,0,1,0,0);pc.globalAlpha=1;pc.clearRect(0,0,w,h);
    }
    var next={canvas:canvas,width:width,height:height,key:key,region:last.key,zoom:cam.zoom,lon:cam.lon,lat:cam.lat,
      anchor:toScreen(cam.lon,cam.lat),trees:count,formations:formations,tiles:views,candidates:candidates,
      assembled:last.tiles.length,complete:!last.pending.length};
    function* paint(){
      for(var i=0;i<views.length;i++){
        var v=views[i];
        pc.setTransform(scale,0,0,scale,margin+v.x,margin+v.y);
        yield* paintTile(pc,v.tile,scale,v.left,v.top,v.right,v.bottom);
        yield;
      }
    }
    return {plate:next,steps:paint(),region:last.key};
  }
  A.draw=function(ctx,cam,toScreen,actor,time){
    foliageView=null;wildlifeView=null;depthView=null;
    var f=fx();if(!data||!G.Terrain.ready||!f.enabled||cam.zoom<=f.farZoom){stats.trees=0;stats.candidates=0;stats.visibleChunks=0;stats.drawMs=0;stats.pendingChunks=0;return;}
    var width=G.Viewport.width,height=G.Viewport.height;
    // 수면은 숲과 다리 아래에 놓고 숲 판이 준비되는 중에도 물결은 계속 흐르게 한다.
    if(ctx&&actor&&time!=null&&G.RiverArt)G.RiverArt.draw(ctx,cam,toScreen,time);
    var now=performance.now(),margin=f.forestCacheMargin,fade=clamp((cam.zoom-f.farZoom)/(f.nearZoom-f.farZoom),0,1),sx=(width+200+margin*2)/cam.zoom,sy=(height+200+margin*2)/cam.zoom;
    fade=fade*fade*(3-2*fade);
    var left=Math.floor((cam.lon-sx/2)/2),right=Math.floor((cam.lon+sx/2)/2);
    var bottom=Math.max(-41,Math.floor((cam.lat-sy/2-f.reliefMax-f.treeWorld*3)/2)),top=Math.min(40,Math.floor((cam.lat+sy/2)/2));
    // 조정값 글(JSON)은 1초에 한 번만 다시 만든다 — 장면마다 2천 자 글을 세 번 만들던 것 (성능 점검 12번)
    if(now-styleAt>1000){
      styleAt=now;
      var styleKey=[JSON.stringify(f),JSON.stringify(G.FX.terrainBiomes),JSON.stringify(G.FX.terrainCoast)].join(':');
      if(styleKey!==styleJson){treeForms.clear();treeShadows.clear();regions.clear();}
      styleJson=styleKey;
    }
    if(styleJson!==chunkStyle){A.invalidate();chunkStyle=styleJson;}
    var tall=G.FX.terrainBiomes.plains.tall;
    refreshCrops(tall);
    var key=[left,right,bottom,top].join(':');
    if(!last||last.key!==key||last.crops!==cropVersion){
      var pending=[],tiles=[],unfinished=last&&last.pending[0];
      for(var y=bottom;y<=top;y++)for(var x=left;x<=right;x++){
        var cx=((x+90)%180+180)%180-90, id=cx+':'+y, saved=chunks.get(id);
        var centers=cropCenters(cx,y,tall),grain=centers.map(function(city){return city.id;}).join(',');
        if(saved){chunks.delete(id);chunks.set(id,saved);if(saved.plants.length)tiles.push(saved);}
        // 만들다 만 조각도 밭의 조건이 같을 때만 이어 만든다. 새 조각이 끝날 때까지 옛 조각을 둔다.
        if(!saved||saved.grain!==grain)pending.push({x:cx,y:y,id:id,grain:grain,centers:centers,old:saved,
          work:unfinished&&unfinished.id===id&&unfinished.grain===grain?unfinished.work:null,
          distance:Math.hypot(x*2+1-cam.lon,y*2+1-cam.lat)});
      }
      pending.sort(function(a,b){return Number(!!b.work)-Number(!!a.work)||a.distance-b.distance;});
      last={key:key,crops:cropVersion,tiles:tiles,pending:pending,
        cropsOnly:pending.length>0&&pending.every(function(cell){return !!cell.old;}),keep:Math.max(160,(right-left+1)*(top-bottom+1))};
      while(chunks.size>last.keep)chunks.delete(chunks.keys().next().value);
    }
    var buildStart=performance.now(),budget=G.Game&&G.Game.sceneryBusy?f.busyBudget:1;
    // 밀림 한 칸을 통째로 만들면 한 프레임을 다 쓴다. 나무와 풀이 놓일 줄을 나눠 같은 순서로 계산한다.
    while(last.pending.length){
      var cell=last.pending[0];
      if(!cell.work)cell.work=chunk(cell.x,cell.y,cell.centers);
      var part=cell.work.next();
      if(part.done){
        last.pending.shift();
        part.value.grain=cell.grain;
        if(cell.old){
          detailTiles.delete(cell.old);
          var index=last.tiles.indexOf(cell.old);
          if(index>=0)last.tiles.splice(index,1);
          stats.cropRebuilds=(stats.cropRebuilds||0)+1;
        }
        stats.chunkBuilds=(stats.chunkBuilds||0)+1;
        chunks.set(cell.id,part.value);
        if(chunks.size>last.keep)chunks.delete(chunks.keys().next().value);
        if(part.value.plants.length)last.tiles.push(part.value);
      }
      if(performance.now()-buildStart>f.chunkBudgetMs*budget)break;
    }
    stats.buildMs=performance.now()-buildStart;stats.pendingChunks=last.pending.length;
    var cacheKey=[last.key,last.tiles.length,stats.cropRebuilds||0,width,height].join(':'),anchor=plate&&toScreen(plate.lon,plate.lat);
    var ratio=plate?cam.zoom/plate.zoom:1;
    var dx=plate?anchor[0]-plate.anchor[0]*ratio:0,dy=plate?anchor[1]-plate.anchor[1]*ratio:0;
    // 확대 애니메이션 동안은 완성된 숲 판을 지면에 맞춰 옮긴다. 화면 끝이 드러나거나 확대가 끝나면 원화로 다시 그린다.
    var reuse=plate&&plate.width===width&&plate.height===height&&plate.complete&&cam.zoomT&&ratio!==1&&ratio<=f.forestZoomReuse&&ratio>=1/f.forestZoomReuse&&
      dx-margin*ratio<=0&&dy-margin*ratio<=0&&dx+(width+margin)*ratio>=width&&dy+(height+margin)*ratio>=height;
    if(plateJob&&(plateJob.region!==last.key||plateJob.plate.width!==width||plateJob.plate.height!==height||
       (!cam.zoomT&&plateJob.plate.zoom!==cam.zoom))){
      spareCanvas=plateJob.plate.canvas;plateJob=null;
    }
    // 같은 자리에서 밭 여러 조각이 함께 바뀌면 숲 판은 마지막에 한 번만 교체한다.
    var waitForCrops=last.cropsOnly&&last.pending.length&&plate&&plate.complete&&plate.region===last.key;
    // 출항 준비 중에는 마지막 합성 한 번이면 된다. 이동 중에는 가까운 풍경부터 보여 준다.
    if(!ctx&&last.pending.length&&!plateJob)return;
    var collecting=last.pending.length&&plate&&plate.region===last.key&&plate.trees&&
      last.tiles.length-plate.assembled<f.plateBatch;
    if(!plateJob&&!reuse&&(!plate||(!waitForCrops&&!collecting&&plate.key!==cacheKey)||plate.width!==width||plate.height!==height||
        plate.zoom!==cam.zoom||Math.abs(dx)>margin*.6||Math.abs(dy)>margin*.6)){
      plateJob=startPlate(cam,toScreen,width,height,margin,sx,sy,cacheKey);
    }
    if(plateJob){
      var until=performance.now()+f.forestPaintBudgetMs*budget;
      do{
        if(plateJob.steps.next().done){
          if(plate&&plate.canvas)spareCanvas=plate.canvas;
          plate=plateJob.plate;plateJob=null;
          stats.candidates=plate.candidates;stats.visibleChunks=plate.tiles.length;stats.plateBuilds=(stats.plateBuilds||0)+1;
          anchor=toScreen(plate.lon,plate.lat);ratio=cam.zoom/plate.zoom;
          dx=anchor[0]-plate.anchor[0]*ratio;dy=anchor[1]-plate.anchor[1]*ratio;
          break;
        }
      }while(performance.now()<until);
    }
    if(plateJob||!plate||(!reuse&&plate.key!==cacheKey))stats.pendingChunks++;
    if(!plate){stats.trees=0;stats.drawMs=performance.now()-now;return;}
    // 크게 축소하면 이전 숲 판의 네 변이 지도 한복판에 드러난다. 새 판을 그리는 동안은 지면을 보여 준다.
    if((width+2*margin)*ratio<width||(height+2*margin)*ratio<height){
      stats.trees=0;stats.drawMs=performance.now()-now;return;
    }
    if(plate.key===cacheKey&&!last.pending.length)plate.complete=true;
    if(!ctx)return;   // 출항 준비는 판까지만 만든다. 움직이는 배와 동물은 실제 장면에서 그린다.
    depthView={tiles:plate.tiles,dx:dx,dy:dy,ratio:ratio,fade:fade};
    var expedition=actor&&actor.mode==='land',ap=actor&&!expedition&&toScreen(actor.lon,actor.lat);
    if(expedition)wildlifeView={rocks:[],tiles:plate.tiles,dx:dx,dy:dy,ratio:ratio,fade:fade};
    ctx.save();ctx.globalAlpha=fade;
    plate.formations.forEach(function(r){
      if(r.afterDiscovery)return;  // 신기루로도 만나는 섬은 발견 상태에서만 그린다.
      if(r.discovery&&G.VolcanoArt&&G.VolcanoArt.landmark(r.discovery,cam.zoom))return;
      if(r.discovery&&G.DiscoveryIcon&&G.DiscoveryIcon.replacesFormation(r.discovery))return;
      var p=toScreen(r.lon,r.lat),id=A.formationId(r),w=Math.min(r.width*cam.zoom,G.FX.terrainBiomes.detailMaxPx),m=A.metrics(id,w);
      if(!m)return;
      var x=p[0]-w/2,y=p[1]-m.height*A.formationFoot(r);
      A.drawFormation(ctx,id,x,y,w,m.height,time||0);
      if(wildlifeView)wildlifeView.rocks.push({id:id,x:x,y:y,w:w,h:m.height,foot:p[1],opacity:1});
    });
    if(ap && plate.trees && G.Game.sceneName === "land"){
      if(!scratch)scratch=document.createElement('canvas');
      if(scratch.width!==width)scratch.width=width;
      if(scratch.height!==height)scratch.height=height;
      var sc=scratch.getContext('2d');sc.clearRect(0,0,width,height);sc.drawImage(plate.canvas,dx-margin*ratio,dy-margin*ratio,plate.canvas.width*ratio,plate.canvas.height*ratio);
      var fadeActor=sc.createRadialGradient(ap[0],ap[1],25,ap[0],ap[1],95);fadeActor.addColorStop(0,'rgba(0,0,0,.78)');fadeActor.addColorStop(1,'rgba(0,0,0,0)');
      sc.globalCompositeOperation='destination-out';sc.fillStyle=fadeActor;sc.fillRect(ap[0]-95,ap[1]-95,190,190);sc.globalCompositeOperation='source-over';
      ctx.drawImage(scratch,0,0);
      foliageView={canvas:scratch,x:0,y:0,scale:1,fade:fade};
    }else if(ap&&plate.trees){
      /* 배 둘레만 따로 (2026-12-13 성능 점검 4번 — 바뀐 곳만 다시 그리기): 예전에는 장면마다 화면 크기 판을 지우고 숲 판을 옮기고
         배 둘레를 둥글게 지운 뒤 다시 옮겼다(화면 크기 복사 2번). 이제 배 둘레 네모를 뺀 숲 판을 한 번 옮기고, 그 네모만 작은 판에서 지운다. */
      var forestX=dx-margin*ratio,forestY=dy-margin*ratio;
      var R=95,bx=Math.floor(ap[0]-R),by=Math.floor(ap[1]-R),bw=R*2,pw=plate.canvas.width*ratio,ph=plate.canvas.height*ratio;
      ctx.save();ctx.beginPath();ctx.rect(forestX,forestY,pw,ph);ctx.rect(bx+bw,by,-bw,bw);ctx.clip('evenodd');
      ctx.drawImage(plate.canvas,forestX,forestY,pw,ph);ctx.restore();
      if(!scratch)scratch=document.createElement('canvas');
      if(scratch.width!==bw)scratch.width=bw;
      if(scratch.height!==bw)scratch.height=bw;
      var sc=scratch.getContext('2d');sc.setTransform(1,0,0,1,0,0);sc.globalCompositeOperation='source-over';sc.clearRect(0,0,bw,bw);
      sc.drawImage(plate.canvas,(bx-forestX)/ratio,(by-forestY)/ratio,bw/ratio,bw/ratio,0,0,bw,bw);
      if(!fadeHole){fadeHole=sc.createRadialGradient(R,R,25,R,R,R);fadeHole.addColorStop(0,'rgba(0,0,0,.78)');fadeHole.addColorStop(1,'rgba(0,0,0,0)');}
      sc.globalCompositeOperation='destination-out';sc.fillStyle=fadeHole;sc.fillRect(0,0,bw,bw);sc.globalCompositeOperation='source-over';
      ctx.drawImage(scratch,bx,by);
      foliageView={canvas:plate.canvas,x:forestX,y:forestY,scale:ratio,fade:fade};
    }else if(plate.trees){
      var forestX=dx-margin*ratio,forestY=dy-margin*ratio;
      ctx.drawImage(plate.canvas,forestX,forestY,plate.canvas.width*ratio,plate.canvas.height*ratio);
      foliageView={canvas:plate.canvas,x:forestX,y:forestY,scale:ratio,fade:fade};
    }
    ctx.restore();stats.trees=plate.trees;stats.drawMs=performance.now()-now;
    // 건널 수 있는 도시의 다리·나루도 통행 판정에 등록된 위치를 쓴다.
    ctx.save();ctx.globalAlpha*=fade;ctx.lineCap='round';G.Hydro.routes().forEach(function(r){r.crossings.forEach(function(c){
      if(!G.Hydro.crossingOpen(c))return;
      var p=toScreen(c.lon,c.lat);if(p[0]<-500||p[0]>width+500||p[1]<-500||p[1]>height+500)return;
      var art=crossingBanks(r,c);if(!art)return;
      var a=toScreen(art.banks[0][0],art.banks[0][1]),b=toScreen(art.banks[1][0],art.banks[1][1]),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy),pier=Math.min(.18,f.ferryPierLength/Math.max(.01,art.span));
      // 넓은 강은 물 위의 긴 막대 다리 대신 두 물가에 붙은 나루를 그린다.
      var deck=f.bridgeWidth*cam.zoom,plank=deck*.375;
      ctx.strokeStyle='#393125';ctx.lineWidth=deck;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(a[0]+dx*(art.span<=f.bridgeMaxSpan?1:pier),a[1]+dy*(art.span<=f.bridgeMaxSpan?1:pier));
      if(art.span>f.bridgeMaxSpan){ctx.moveTo(b[0],b[1]);ctx.lineTo(b[0]-dx*pier,b[1]-dy*pier);}ctx.stroke();ctx.strokeStyle='#a38c64';ctx.lineWidth=deck*.625;ctx.stroke();
      if(length>plank){ctx.strokeStyle='#64543d';ctx.lineWidth=deck*.125;for(var t=0;t<=1;t+=Math.max(.015,deck*.625/length)){if(art.span>f.bridgeMaxSpan&&t>pier&&t<1-pier)continue;var x=a[0]+dx*t,y=a[1]+dy*t;ctx.beginPath();ctx.moveTo(x-dy/length*plank,y+dx/length*plank);ctx.lineTo(x+dy/length*plank,y-dx/length*plank);ctx.stroke();}}
    });});ctx.restore();
    if(expedition){
      var views=plate.tiles;
      return function(target,member,bounds,draw){return coverMember(target,member,bounds,draw,views,dx,dy,ratio,fade);};
    }
  };
  A.stats=function(){return Object.assign({},stats,{chunks:chunks.size});};
  A.invalidate=function(){namedRidges=null;coastalSites=new WeakMap();if(G.RiverArt)G.RiverArt.clear();cropDate=0;coverMasks.clear();chunks.clear();detailTiles.clear();crossingArt.clear();last=null;plate=null;plateJob=null;spareCanvas=null;foliageView=null;wildlifeView=null;depthView=null;};
})(window.G=window.G||{});
