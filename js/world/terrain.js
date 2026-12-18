/* 실측 고도·생물군계와 공유 수로. 렌더러·충돌·뱃길·뭍길이 같은 원본을 읽는다. */
(function(G){
  'use strict';
  var H=G.Hydro={}, T=G.Terrain={}, segments=[], grid=Object.create(null), detail=null, patches=null, original=null;
  var patchRows=[];
  var routes=G.WATERWAYS||[], byId=Object.create(null), degrees=Math.PI/180;
  H.riverName=function(name){return name==='Loire'?'루아르강':name;};
  function rules(){return G.BALANCE.waterways;}
  function wrap(x){return G.Geo.wrapLon(x);}
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function hash(x,y){return G.Geo.hash2(x,y);}
  // 칸 번호는 숫자로 (부를 때마다 「경도:위도」 글을 만들던 것 — 성능 점검 5번)
  function key(x,y){return (Math.floor(y)+256)*1024+Math.floor(wrap(x))+512;}
  function state(){return G.Game&&G.Game.state;}
  function date(ctx){return ctx&&ctx.date||state()&&state().date||{y:1480,m:5,d:15};}
  function mount(ctx){return ctx&&ctx.mount||state()&&state().loc&&state().loc.mount||{id:'walk',n:0};}
  function pixels(lon,lat){return [(wrap(lon)+180)/360*detail.W-.5,(90-lat)/180*detail.H-.5];}
  function atChannel(x,y,c){
    if(x<0||x>=detail.W)x=((x%detail.W)+detail.W)%detail.W;
    y=clamp(y,0,detail.H-1);return detail.raw[(y*detail.W+x)*4+c];
  }
  T.coarseHeight=function(lon,lat){
    var q=pixels(lon,lat),x=Math.floor(q[0]),y=Math.floor(q[1]),a=q[0]-x,b=q[1]-y;
    function h(x,y){return atChannel(x,y,0)*256+atChannel(x,y,1)-12000;}
    return(h(x,y)*(1-a)+h(x+1,y)*a)*(1-b)+(h(x,y+1)*(1-a)+h(x+1,y+1)*a)*b;
  };
  T.sample=function(lon,lat){
    if(!detail)return {elevation:0,biome:0,lake:false};
    var q=pixels(lon,lat),x=Math.floor(q[0]),y=Math.floor(q[1]),a=q[0]-x,b=q[1]-y;
    function elev(ix,iy){return atChannel(ix,iy,0)*256+atChannel(ix,iy,1)-12000;}
    var n=elev(x,y)*(1-a)+elev(x+1,y)*a,s=elev(x,y+1)*(1-a)+elev(x+1,y+1)*a;
    var ix=Math.floor(q[0]+.5),iy=Math.floor(q[1]+.5);
    var height=n*(1-b)+s*b,row=patchRows[Math.floor(lat)+90],wrappedLon=row&&wrap(lon);
    if(row)for(var j=0;j<row.length;j++){
      var k=row[j];
      var r=patches.areas[k].rect,u=(wrappedLon-r[0])/r[2];if(u<0||u>1)continue;
      var v=(r[1]+r[3]-lat)/r[3];if(v<0||v>1)continue;
      var side=patches.side,fx=u*side-.5,fy=v*side-.5,px=Math.floor(fx),py=Math.floor(fy),tx=fx-px,ty=fy-py;
      function value(x,y){var i=(k*side*side+clamp(y,0,side-1)*side+clamp(x,0,side-1))*2;return patches.raw[i]*256+patches.raw[i+1]-12000;}
      var upper=value(px,py)*(1-tx)+value(px+1,py)*tx,lower=value(px,py+1)*(1-tx)+value(px+1,py+1)*tx;
      var edge=clamp(Math.min(u,v,1-u,1-v)/.08,0,1);edge=edge*edge*(3-2*edge);height+=(upper*(1-ty)+lower*ty-height)*edge;break;
    }
    return {elevation:height,biome:atChannel(ix,iy,2),lake:T.isLake(lon,lat)};
  };
  T.texture=function(){return detail&&detail.raw;};
  T.patches=function(){return patches;};
  function lakeField(lon,lat){if(!detail)return 0;var q=pixels(lon,lat),x=Math.floor(q[0]),y=Math.floor(q[1]),a=q[0]-x,b=q[1]-y;return(atChannel(x,y,3)*(1-a)+atChannel(x+1,y,3)*a)*(1-b)+(atChannel(x,y+1,3)*(1-a)+atChannel(x+1,y+1,3)*a)*b;}
  T.isLake=function(lon,lat){return lakeField(lon,lat)>128||T.oasisDistance(lon,lat)<0;};
  T.nearLake=function(lon,lat){return lakeField(lon,lat)>96;};
  T.size=function(){return detail?{W:detail.W,H:detail.H}:null;};
  T.biome=function(lon,lat){if(!detail)return 0;var q=pixels(lon,lat);return atChannel(Math.floor(q[0]+.5),Math.floor(q[1]+.5),2);};
  T.heightLimits=function(lat){var k=G.BALANCE.terrainLevels,i=Math.abs(lat)>k.latNorth?0:Math.abs(lat)>k.latTemperate?1:2;return {tree:k.tree[i],snow:k.snow[i],mountain:k.mountain};};
  T.snowCover=function(lon,lat,biome){var k=G.BALANCE.terrainLevels.seasonalSnow,b=biome==null?T.biome(lon,lat):biome;if(!k||Math.abs(lat)<k.latitude||b!==11&&b!==6)return 0;var m=date().m;if(lat<0)m=(m+5)%12+1;var threshold=1-k.cover[m-1],v=G.Geo.vnoise((lon+180)*k.scale+17,(lat+90)*k.scale+9),a=clamp((v-threshold)/k.feather,0,1);return a*a*(3-2*a);};
  T.inlandWater=function(lon,lat){if(!T.ready)return false;var f=G.FX&&G.FX.terrainWorld;return !!(f&&f.inlandWaterRegions.some(function(r){return lon>r[0]&&lon<r[2]&&lat>r[1]&&lat<r[3];})&&G.Geo.baseSdf(lon,lat)<=0);};
  var liftCache=new Map();
  T.projectionSize=function(){return liftCache.size;};
  T.invalidateProjection=function(){liftCache.clear();};
  function rememberLift(key,height,f){
    // 높이가 0인 해안도 같은 한도를 지킨다. 오래된 좌표를 묶어 빼면 매번 첫 키를 찾지 않아도 된다.
    if(liftCache.size>=f.projectionKeep){
      var keys=liftCache.keys(), n=Math.min(f.projectionTrim,liftCache.size);
      for(var i=0;i<n;i++)liftCache.delete(keys.next().value);
    }
    liftCache.set(key,height);
    return height;
  }
  // 산의 겉보기 높이만 투영한다. 세계 좌표·이동 거리·수로 판정은 유지한다.
  T.lift=function(lon,lat){
    var f=G.FX&&G.FX.terrainWorld;if(!T.ready||!f||!f.enabled)return 0;
    var key=(Math.round(wrap(lon)*1e5)+18000000)*18000001+Math.round(lat*1e5)+9000000;
    var cached=liftCache.get(key);if(cached!==undefined)return cached;
    // 해안 굴곡(coastNoise)의 최댓값은 0.96칸이고 수로·호수는 거리 값을 낮추기만 한다.
    // 한 칸 이상 바다 쪽인 물보라는 높이가 늘 0이라, 순간마다 바뀌는 그 좌표는 저장하지 않는다.
    if(f.reliefShoreStart>=0&&G.Geo.baseSdfRaw(lon,lat)<=-1)return 0;
    var s=G.Geo.sdf(lon,lat)/(4096/360);if(s<=f.reliefShoreStart)return rememberLift(key,0,f);
    // 투영은 완만한 큰 지형을 쓰고 세부 능선은 실제 고도 음영으로 보인다. 겹침·접힘을 막는다.
    var cell=f.reliefCell,x=Math.floor(lon/cell)*cell,y=Math.floor(lat/cell)*cell,a=(lon-x)/cell,b=(lat-y)/cell;
    var h=(T.coarseHeight(x,y)*(1-a)+T.coarseHeight(x+cell,y)*a)*(1-b)+(T.coarseHeight(x,y+cell)*(1-a)+T.coarseHeight(x+cell,y+cell)*a)*b;
    var lift=Math.min(f.reliefMax,Math.max(0,h-f.reliefBase)*f.reliefLift,Math.max(0,s-f.reliefShoreStart)*f.reliefShoreSlope);
    return rememberLift(key,lift,f);
  };
  T.project=function(lon,lat){return[lon,lat+T.lift(lon,lat)];};
  T.unproject=function(lon,lat){
    var y=lat;
    for(var i=0;i<12;i++){
      var lift=T.lift(lon,y);
      if(i===0&&lift<=0)break;
      var next=y+(lat-lift-y)*.65;
      if(next===y)break;
      y=next;
    }
    return[lon,y];
  };
  T.slope=function(lon,lat,elevation){var h=elevation==null?T.sample(lon,lat).elevation:elevation,dx=T.sample(lon+.025,lat).elevation-h,dy=T.sample(lon,lat+.025).elevation-h;return Math.hypot(dx,dy)/.025*.0000765;};
  var coastSites=null,coastGrid=Object.create(null);
  var microSites=null;
  T.microSites=function(){if(microSites)return microSites;microSites=[];(G.LANDSCAPE_MICRO||[]).forEach(function(r){var d=(G.DISCOVERIES||[]).find(function(d){return d.id===r.discovery;});if(d)microSites.push(Object.assign({},r,{lon:d.lon+(r.offset?r.offset[0]:0),lat:d.lat+(r.offset?r.offset[1]:0),name:d.name}));});return microSites;};
  T.oasisDistance=function(lon,lat){var a=T.microSites(),best=4;for(var i=0;i<a.length;i++){var r=a[i],dx=wrap(lon-r.lon)*Math.cos(lat*degrees)/1.15,dy=(lat-r.lat)*1.2;var d=Math.sqrt(dx*dx+dy*dy)-r.radius;if(d<best)best=d;}return best;};
  T.coastSites=function(){
    if(coastSites)return coastSites;var types=G.COAST_ART_TYPES||{};
    coastSites=(G.DISCOVERIES||[]).filter(function(d){return d.resort||d.id==='waikiki'||d.id==='joatinga'||(types.tidal||[]).indexOf(d.id)>=0;}).map(function(d){
      var type=1;if((types.cove||[]).indexOf(d.id)>=0)type=2;else if((types.volcanic||[]).indexOf(d.id)>=0)type=4;else if((types.temperate||[]).indexOf(d.id)>=0||Math.abs(d.lat)>35)type=3;
      if((types.tidal||[]).indexOf(d.id)>=0)type=5;
      return{id:d.id,name:d.name,lon:d.lon,lat:d.lat,radius:Math.min(1.1,Math.max(.4,(d.r||.5)*1.25)),type:type};
    });coastSites.forEach(function(r){var xr=r.radius/Math.max(.12,Math.cos(r.lat*degrees));for(var y=Math.floor(r.lat-r.radius);y<=Math.floor(r.lat+r.radius);y++)for(var x=Math.floor(r.lon-xr);x<=Math.floor(r.lon+xr);x++){var kk=key(x+.01,y);(coastGrid[kk]||(coastGrid[kk]=[])).push(r);}});return coastSites;
  };
  var NO_COAST=Object.freeze({strength:0,type:0});
  T.coastAt=function(lon,lat){if(!coastSites)T.coastSites();var sites=coastGrid[key(lon,lat)];if(!sites)return NO_COAST;var best=NO_COAST;for(var i=0;i<sites.length;i++){var r=sites[i],dx=wrap(lon-r.lon)*Math.cos(lat*degrees),dy=lat-r.lat,k=clamp(1-Math.hypot(dx,dy)/r.radius,0,1);k=k*k*(3-2*k);if(k>best.strength)best={strength:k,type:r.type,id:r.id};}return best;};
  T.rockForm=function(lon,lat,elevation){var p=G.LANDSCAPE_PROFILES||[];for(var i=0;i<p.length;i++){var b=p[i].box;if(lon>=b[0]&&lon<=b[1]&&lat>=b[2]&&lat<=b[3])return p[i].rock;}var h=elevation==null?T.sample(lon,lat).elevation:elevation;return h>G.BALANCE.terrainLevels.snow[Math.abs(lat)>55?0:Math.abs(lat)>35?1:2]?'snowridge':'granite';};
  var formationsByDiscovery;
  T.formationFor=function(id){
    if(!formationsByDiscovery){
      formationsByDiscovery=Object.create(null);
      (G.LANDSCAPE_FORMATIONS||[]).forEach(function(r){if(r.discovery)formationsByDiscovery[r.discovery]=r;});
    }
    return formationsByDiscovery[id];
  };
  T.landClass=function(lon,lat){
    var d=T.sample(lon,lat),c=original.climate(lon,lat),h=d.elevation,b=d.biome;
    if(c.ice>.6||h>4200&&Math.abs(lat)>55)return 'ice';
    var limits=T.heightLimits(lat);
    if(h>limits.snow)return 'snow';
    if(T.snowCover(lon,lat,b)>G.BALANCE.terrainLevels.seasonalSnow.terrainThreshold)return 'snow';
    if(h>limits.mountain&&T.slope(lon,lat,h)>G.BALANCE.terrainLevels.mountainSlope)return 'mountain';
    if(T.oasisDistance(lon,lat)<G.BALANCE.terrainLevels.oasisGreen)return 'grass';
    if(b===13)return 'desert';
    if(b===1||b===2||b===3||b===14)return 'jungle';
    if(b===4||b===5||b===6)return 'forest';
    if(b===11)return 'tundra';
    if(b===7||b===8||b===9||b===10)return 'steppe';
    if(b===12)return 'grass';
    return original.terrain(lon,lat);
  };
  T.species=function(lon,lat,sample){
    var d=sample||T.sample(lon,lat),p=G.REGIONAL_VEGETATION||[],choices=[];
    for(var i=0;i<p.length;i++){var r=p[i],b=r.box;if(lon>=b[0]&&lon<=b[1]&&lat>=b[2]&&lat<=b[3]&&r.biomes.indexOf(d.biome)>=0){if(r.id==='palm'){var q=H.at(lon,lat);if(!q||q.signed>rules().freshRadius)continue;}choices.push(r);}}
    if(choices.length)return choices[Math.floor(hash(Math.floor(lon*20),Math.floor(lat*20))*choices.length)%choices.length];
    var form=d.biome===6||d.biome===3||d.biome===5&&d.elevation>500?'pine':d.biome===1?'tropical':(d.biome===7||d.biome===9)&&lon>-20&&lon<55?'acacia':'oak';
    return {id:form,name:'지역 숲',form:form};
  };
  function add(a,b,r,index,nav){
    var dx=wrap(b[0]-a[0]),dy=b[1]-a[1];if(Math.abs(dx)>30||Math.hypot(dx,dy)<.00001)return;
    var s={a:a,b:[a[0]+dx,b[1]],dx:dx,dy:dy,r:r,index:index,nav:nav};var id=segments.length;segments.push(s);
    var pad=nav?r.displayHalf+.25:.26,xpad=pad/Math.max(.12,Math.cos(Math.max(Math.abs(a[1]),Math.abs(b[1]))*degrees));
    for(var y=Math.floor(Math.min(a[1],b[1])-pad);y<=Math.floor(Math.max(a[1],b[1])+pad);y++)
      for(var x=Math.floor(Math.min(a[0],a[0]+dx)-xpad);x<=Math.floor(Math.max(a[0],a[0]+dx)+xpad);x++){
        var k=key(x+.01,y+.01);(grid[k]||(grid[k]=[])).push(id);
      }
  }
  function section(s,t){
    var r=s.r,progress=s.nav?(r.lengths?(r.lengths[s.index]+(r.lengths[s.index+1]-r.lengths[s.index])*t)/r.total:(s.index+t)/Math.max(1,r.pts.length-1)):.5;
    var w=s.nav?r.displayHalf*(1-.52*progress):r.half;
    var depth=s.nav?r.depth[0]+(r.depth[1]-r.depth[0])*progress:0,turn=s.nav?r.turn*(1-.35*progress):0;
    if(s.nav&&r.harborUntil!=null&&progress<=r.harborUntil){depth=Math.max(depth,rules().harborDepth);turn=Math.max(turn,rules().harborTurn);}
    return {half:w,progress:progress,width:s.nav?r.width[0]+(r.width[1]-r.width[0])*progress:Math.max(8,25*(8-r.rank)),depth:depth,turn:turn};
  }
  // 후보를 비교할 때는 수심과 회전 폭을 계산하지 않고 강폭의 절반만 구한다.
  function halfAt(s,t){
    var r=s.r;if(!s.nav)return r.half;
    var progress=r.lengths?(r.lengths[s.index]+(r.lengths[s.index+1]-r.lengths[s.index])*t)/r.total:(s.index+t)/Math.max(1,r.pts.length-1);
    return r.displayHalf*(1-.52*progress);
  }
  // 한 칸 안의 강줄기마다 좌표와 수심 표를 만들지 않고, 가장 가까운 곳을 고른 뒤 한 번만 만든다.
  function nearestRiver(lon,lat,route,distanceOnly){
    var ids=grid[key(lon,lat)],best=null,bd=.20,bestT;
    if(!ids)return null;
    var cosLat=Math.max(.12,Math.cos(lat*degrees));
    for(var i=0;i<ids.length;i++){
      var s=segments[ids[i]];if(route&&s.r!==route)continue;
      // 같은 지도 칸 안에서도 강기슭에 닿을 수 없는 선분은 투영하지 않는다.
      var reach=(s.nav?s.r.displayHalf:s.r.half)+.20,dy=lat-s.a[1];
      if(dy<Math.min(0,s.dy)-reach||dy>Math.max(0,s.dy)+reach)continue;
      var dx=wrap(lon-s.a[0])*cosLat,vx=s.dx*cosLat;
      if(dx<Math.min(0,vx)-reach||dx>Math.max(0,vx)+reach)continue;
      var t=clamp((dx*vx+dy*s.dy)/(vx*vx+s.dy*s.dy),0,1);
      dx-=vx*t;dy-=s.dy*t;
      // 두 호출의 기존 반올림과 동점 순서를 유지한다.
      var sd=(distanceOnly?Math.sqrt(dx*dx+dy*dy):Math.hypot(dx,dy))-halfAt(s,t);
      if(sd<bd){bd=sd;best=s;bestT=t;}
    }
    if(!best)return null;
    if(distanceOnly)return bd;
    var len=Math.hypot(best.dx,best.dy),shape=section(best,bestT);
    return {id:best.r.id||'',name:best.r.name||'개울',route:best.nav&&!best.r.strait?best.r:null,strait:!!best.r.strait,
      segment:best,index:best.index,t:bestT,point:[wrap(best.a[0]+best.dx*bestT),best.a[1]+best.dy*bestT],
      signed:bd,half:shape.half,width:shape.width,
      depth:shape.depth,turn:shape.turn,progress:shape.progress,flow:[-best.dx/len,-best.dy/len]};
  }
  H.signed=function(lon,lat){return nearestRiver(lon,lat,null,true);};
  H.at=function(lon,lat,route){return nearestRiver(lon,lat,route,false);};
  /** 실제 강줄기를 따라 범람 구간을 잘라 온다. 바다에 닿는 부분은 육상 범람에서 뺀다. */
  H.floodReach=function(lon,lat,reach){
    var q=H.at(lon,lat), shore=G.Geo.landmassSdf;if(!q||q.strait||shore(q.point[0],q.point[1])<=0)return null;
    var points=q.segment.r.pts;
    function limb(dir){
      var from=q.point, room=reach, part=[];
      for(var i=q.index+(dir>0?1:0);i>=0&&i<points.length&&room>1e-5;i+=dir){
        var node=points[i], dx=wrap(node[0]-from[0]),dy=node[1]-from[1], len=Math.hypot(dx,dy);
        if(len<1e-5)continue;
        var used=Math.min(room,len), count=Math.ceil(used/.065);
        for(var j=1;j<=count;j++){
          var v=used*j/count/len, x=wrap(from[0]+dx*v),y=from[1]+dy*v;
          if(shore(x,y)<=0)return part;
          part.push([x,y]);
        }
        room-=used;from=node;
      }
      return part;
    }
    var path=limb(1).reverse().concat([q.point],limb(-1));
    return path.length>1?{points:path,name:q.name,half:q.half,center:q.point}:null;
  };
  H.isWater=function(q,lon,lat){
    if(!q)return false;
    return q.signed<=0;
  };
  // 가장 가까운 수로 지점에서 상류(+1)나 하류(-1) 쪽으로 굽이를 따라 재는 거리.
  H.channelAhead=function(q,direction,reach){
    var pts=q.route.pts, from=q.point, first=q.index+(direction>0?1:0), i=first;
    for(;i>=0&&i<pts.length;i+=direction){
      var to=pts[i],dx=wrap(to[0]-from[0]),dy=to[1]-from[1],length=Math.hypot(dx,dy);
      if(length>reach)return {point:[wrap(from[0]+dx*reach/length),from[1]+dy*reach/length],bend:i!==first,end:false};
      reach-=length;from=to;
    }
    return {point:from,bend:i-direction!==first,end:true};
  };
  H.season=function(q,lon,lat,ctx){
    var d=date(ctx),k=rules(),m=d.m||1;
    if(lat<0)m=(m+5)%12+1;
    var frozen=Math.abs(lat)>=k.freezeLatitude&&k.winterMonths.indexOf(m)>=0;
    // 하구를 잇는 물길이 바다까지 뻗어 있다. 본래 배가 다닐 수 있는 바다에는 강 얼음을 씌우지 않는다.
    if(frozen&&q&&q.route&&H.isWater(q,lon,lat)&&!T.isLake(lon,lat)&&original.isSea(lon,lat,.2))frozen=false;
    var flood=!!(q&&q.route&&q.route.flood.indexOf(d.m)>=0&&(d.d||1)<=k.floodDays&&!frozen);
    return {frozen:frozen,flood:flood};
  };
  H.fleetProfile=function(ships){
    ships=ships||state()&&state().fleet&&state().fleet.ships||[];
    var p={draft:1,beam:3,turn:28};
    ships.forEach(function(sh){var d=G.SHIP&&G.SHIP[sh.type],cap=d&&d.cap||sh.cap||100,c=Math.sqrt(cap),rr=rules();
      p.draft=Math.max(p.draft,rr.shipDraft[sh.type]||.75+c*.08);p.beam=Math.max(p.beam,3+c*.22);p.turn=Math.max(p.turn,(12+c*1.05)*rr.shipTurnSafety/Math.max(.6,d&&d.turn||1));
    });return p;
  };
  function routeRoot(r){return r.parent?routeRoot(byId[r.parent]):r;}
  function lakeInfo(lon,lat){
    if(!T.nearLake(lon,lat))return null;
    var list=G.TERRAIN_DETAIL.lakes;
    for(var i=0;i<list.length;i++){var b=list[i].box;if(lon>=b[0]-.1&&lon<=b[2]+.1&&lat>=b[1]-.1&&lat<=b[3]+.1)return list[i];}
    return {name:'호수'};
  }
  T.lakeAt=lakeInfo;
  var noWaterway='이 함대가 통과할 수 있는 이어진 수로가 없습니다.';
  H.sailBlock=function(lon,lat,profile,ctx,channel){
    var q=H.at(lon,lat),lake=T.isLake(lon,lat);
    var outside='이어진 물길을 벗어나 배가 지나갈 수 없습니다.';
    var frozen='수로가 얼어 배가 지나갈 수 없습니다.';
    if(channel){q=q&&q.route===channel?q:H.at(lon,lat,channel);if(!H.isWater(q,lon,lat))return outside;}
    if(lake&&!(q&&q.route&&H.isWater(q,lon,lat))){
      var l=lakeInfo(lon,lat);if(!l||!l.route)return noWaterway;
      if(H.season(null,lon,lat,ctx).frozen)return frozen;
    }
    if(q&&H.isWater(q,lon,lat)){
      if(q.strait)return null;
      if(q.route){
        if(!q.route.connected)return noWaterway;
        if(H.season(q,lon,lat,ctx).frozen)return frozen;
        var p=profile||H.fleetProfile();
        if(q.depth<p.draft)return '이 함대가 지나가기에는 수로의 수심이 얕습니다.';
        if(q.width<p.beam*rules().shipWidthSafety)return '이 함대가 지나가기에는 수로의 폭이 좁습니다.';
        if(q.turn<p.turn)return '이 함대가 뱃머리를 돌릴 선회 공간이 모자랍니다.';
        return null;
      }
    }
    return lake||original.isSea(lon,lat,.2)?null:outside;
  };
  H.canSail=function(lon,lat,profile,ctx,channel){
    return !H.sailBlock(lon,lat,profile,ctx,channel);
  };
  H.crossingOpen=function(c,ctx){var d=date(ctx),y=d.y||state()&&state().date.y||1480,city=c.city||{};return G.R&&G.R.cityExists?G.R.cityExists(city,{y:y,m:d.m,d:d.d}):!city.founded||city.founded<=y;};
  H.crossing=function(lon,lat,q,ctx){
    if(!q||!q.route)return null;var r=q.route,list=r.crossings||[];
    for(var i=0;i<list.length;i++)if(H.crossingOpen(list[i],ctx)&&G.Geo.dist(lon,lat,list[i].lon,list[i].lat)<.26)return list[i];
    return null;
  };
  H.landEffect=function(lon,lat,ctx){
    // 배가 드나들도록 바다까지 늘린 하구에는 여울·나루·결빙 통행을 적용하지 않는다.
    if(T.isLake(lon,lat)||original.sdf(lon,lat)<=0)return {allowed:false,speed:0,risk:0,river:null};
    var q=H.at(lon,lat);if(!q||!H.isWater(q,lon,lat))return {allowed:true,speed:1,risk:0,river:null};
    if(q.strait)return {allowed:false,speed:0,risk:0,river:null};
    var se=H.season(q,lon,lat,ctx),m=mount(ctx),id=m.id||m,bridge=H.crossing(lon,lat,q,ctx),k=rules();
    if(bridge)return {allowed:true,speed:1,risk:0,river:q,bridge:bridge};
    if(se.frozen)return {allowed:true,speed:id==='reindeer'?2.6:1.05,risk:id==='reindeer'?0:.008,river:q,frozen:true};
    if(se.flood)return {allowed:false,speed:0,risk:0,river:q,flood:true,reason:'불어난 강물 때문에 지금은 건널 수 없습니다.'};
    var big=q.width>250,a=k.mounts[id]||k.mounts.walk,allowed=!(big&&id==='wagon'),speed=a[big?1:0];
    // 건널 수 있는 여울에서만 속도 손실을 던다. 다리·결빙·홍수와 마차 제한은 그대로 둔다.
    if(allowed&&speed<1&&G.R&&G.R.inventionBonus)speed+=(1-speed)*G.R.inventionBonus('leo_waterwalk','river');
    return {allowed:allowed,speed:speed,risk:a[2]*(big?1:.4),river:q,
      reason:big&&id==='wagon'?'마차로 큰 강을 건널 수 없습니다. 다리나 나루가 있는 도시를 찾으십시오.':null};
  };
  H.canWalk=function(lon,lat,ctx){return H.landEffect(lon,lat,ctx).allowed;};
  // 한 번의 큰 걸음이 강 전체를 건너뛰어도 물속 구간에 든 시간을 지불한다.
  H.landStep=function(a,dir,length,startFactor){
    if(length<=0)return length;var n=Math.max(1,Math.ceil(length/.012)),ds=length/n,budget=length/Math.max(.01,startFactor),spent=0;
    for(var i=0;i<n;i++){
      var d=(i+.5)*ds,e=H.landEffect(a[0]+dir[0]*d,a[1]+dir[1]*d);
      if(!e.allowed)return length; // 기존 선분 충돌이 이동을 막고 안내한다.
      var cost=ds/Math.max(.01,e.river?e.speed:1);
      if(spent+cost>budget)return i*ds+(budget-spent)/cost*ds;
      spent+=cost;
    }
    return length;
  };
  H.freshwater=function(lon,lat){
    var springs=T.microSites();for(var i=0;i<springs.length;i++){var r=springs[i],dx=wrap(lon-r.lon)*Math.cos(lat*degrees)/1.15,dy=(lat-r.lat)*1.2;if(Math.hypot(dx,dy)<r.radius+r.freshRadius)return{name:r.name+'의 샘'};}
    var l=lakeInfo(lon,lat);if(l&&lakeField(lon,lat)>=128-rules().freshRadius*G.Geo.TEX_PER_DEG*16&&!/Caspian|Aral|Dead|Salt/i.test(l.name))return {name:l.name||'호수'};
    var q=H.at(lon,lat);if(q&&q.signed<rules().freshRadius&&(!q.route||q.progress>.12))return {name:q.name};
    return null;
  };
  H.landDay=function(s,msgs,rng){
    var l=s.loc,e=H.landEffect(l.lon,l.lat),fresh=H.freshwater(l.lon,l.lat),day=s.day||0;
    if(fresh){l.riverWaterUntil=day+rules().refillDays;if(l.riverWaterNotice!==fresh.name){msgs.push({icon:'drop',text:fresh.name+'에서 탐험대의 식수를 보충했다. 물을 구하는 경비가 줄어든다.'});l.riverWaterNotice=fresh.name;}}
    else l.riverWaterNotice=null;
    if(!e.river||!e.risk||e.bridge)return;
    var checked=day+':'+(e.river.id||e.river.name);
    if(l.riverRiskChecked===checked)return;
    l.riverRiskChecked=checked;
    if((rng?rng():Math.random())<e.risk){
      l.lastRiverLossDay=day;var m=l.mount;
      if(m&&m.n>0&&m.id!=='walk'&&m.id!=='porter'){m.n--;msgs.push({icon:'skull',text:'강을 건너다 '+G.Mounts.get(m.id).name+' 한 마리를 잃었다.'});if(m.n<=0)l.mount={id:'walk',n:0};}
      else {var lost=Math.min(s.player.gold,Math.max(1,Math.round(s.player.gold*rules().cargoLoss)));s.player.gold-=lost;msgs.push({icon:'sack',text:'강물에 짐을 놓쳐 금화 '+lost+'닢 상당을 잃었다.'});}
    }
  };
  H.movedLand=function(s,a,b){
    var dx=wrap(b[0]-a[0]),dy=b[1]-a[1],n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.012)),old=s.loc;
    for(var i=1;i<=n;i++){
      var x=wrap(a[0]+dx*i/n),y=a[1]+dy*i/n,e=H.landEffect(x,y);
      if(!e.river)continue;
      var saved=[old.lon,old.lat];old.lon=x;old.lat=y;var msgs=[];H.landDay(s,msgs);old.lon=saved[0];old.lat=saved[1];
      if(G.UI)msgs.forEach(function(m){G.UI.toast(m.text,m.icon,4000);});
      break;
    }
  };
  H.segmentBlock=function(a,b,profile,ctx,channel){
    var dx=wrap(b[0]-a[0]),dy=b[1]-a[1],n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.012));
    for(var i=0;i<=n;i++){
      var reason=H.sailBlock(a[0]+dx*i/n,a[1]+dy*i/n,profile,ctx,channel);
      if(reason)return reason;
    }
    return null;
  };
  H.clear=function(a,b,profile,ctx,channel){
    return !H.segmentBlock(a,b,profile,ctx,channel);
  };
  function projectRoute(r,p){
    var best=-1,bd=1e9,bestT,cosLat=Math.max(.12,Math.cos(p[1]*degrees));
    for(var i=1;i<r.full.length;i++){
      var a=r.full[i-1],b=r.full[i],dy=p[1]-a[1],vy=b[1]-a[1];
      if(dy<Math.min(0,vy)-bd||dy>Math.max(0,vy)+bd)continue;
      var dx=wrap(p[0]-a[0])*cosLat,vx=wrap(b[0]-a[0])*cosLat;
      var t=clamp((dx*vx+dy*vy)/(vx*vx+vy*vy),0,1),distance=Math.hypot(dx-vx*t,dy-vy*t);
      if(distance<bd){bd=distance;best=i-1;bestT=t;}
    }
    if(best<0)return null;
    var start=r.full[best],end=r.full[best+1];
    return {r:r,index:best,t:bestT,point:[wrap(start[0]+wrap(end[0]-start[0])*bestT),start[1]+(end[1]-start[1])*bestT]};
  }
  function tail(v){var out=[v.point];for(var i=v.index;i>=0;i--)out.push(v.r.full[i]);return out;}
  function head(v){return tail(v).reverse();}
  function lakeRoute(p){if(!T.isLake(p[0],p[1]))return null;var l=lakeInfo(p[0],p[1]);return l&&l.route?byId[l.route]:null;}
  H.path=function(a,b,base,profile){
    function* ocean(x,y,z,w){return base(x,y,z,w);}
    var status={},steps=H.pathSteps(a,b,ocean,profile,status),part;
    do {part=steps.next();} while(!part.done);
    H.lastReason=status.reason;return part.value;
  };
  H.pathSteps=function*(a,b,base,profile,status){
    profile=profile||H.fleetProfile();var qa=H.at(a[0],a[1]),qb=H.at(b[0],b[1]),ra=qa&&qa.route&&H.isWater(qa,a[0],a[1])?qa.route:lakeRoute(a),rb=qb&&qb.route&&H.isWater(qb,b[0],b[1])?qb.route:lakeRoute(b);
    var waterA=qa&&!qa.strait&&H.isWater(qa,a[0],a[1]),waterB=qb&&!qb.strait&&H.isWater(qb,b[0],b[1]),la=T.isLake(a[0],a[1]),lb=T.isLake(b[0],b[1]);
    status.reason=null;
    if(!(waterA||waterB||la||lb))return undefined;
    status.reason=((waterA||la)&&H.sailBlock(a[0],a[1],profile))||((waterB||lb)&&H.sailBlock(b[0],b[1],profile))||null;
    if(status.reason)return null;
    var pa=ra?projectRoute(ra,a):null,pb=rb?projectRoute(rb,b):null,out=[];
    if(pa&&pb&&ra===rb){
      var forward=pa.index+pa.t<=pb.index+pb.t;out=[a,pa.point];
      if(forward){for(var j=pa.index+1;j<=pb.index;j++)out.push(ra.full[j]);}
      else {for(var j=pa.index;j>pb.index;j--)out.push(ra.full[j]);}
      out.push(pb.point,b);
    }else if(pa&&pb&&routeRoot(ra)===routeRoot(rb)){
      var common=0;while(common<ra.full.length&&common<rb.full.length&&G.Geo.dist(ra.full[common][0],ra.full[common][1],rb.full[common][0],rb.full[common][1])<.02)common++;
      var junction=Math.min(common-1,pa.index,pb.index);out=[a,pa.point];for(var j=pa.index;j>=junction;j--)out.push(ra.full[j]);for(var j=junction+1;j<=pb.index;j++)out.push(rb.full[j]);out.push(pb.point,b);
    }else{
      var start=pa?ra.full[0]:a,end=pb?rb.full[0]:b,sea=yield* base(start[0],start[1],end[0],end[1]);
      if(!sea){status.reason=noWaterway;return null;}
      out=pa?[a].concat(tail(pa)):[];out=out.concat(sea);if(pb)out=out.concat(head(pb),[b]);
    }
    var clean=[];
    out.forEach(function(p){if(!clean.length||G.Geo.dist(p[0],p[1],clean[clean.length-1][0],clean[clean.length-1][1])>.0001)clean.push(p);});
    for(var i=1;i<clean.length;i++){
      yield;
      status.reason=H.segmentBlock(clean[i-1],clean[i],profile);
      if(status.reason)return null;
    }
    return clean;
  };
  // 화면보다 넓은 판에 수로 거리장을 굽는다. CPU 통행과 같은 선분·폭을 쓰며, 바다는 원래 해안선을 쓴다.
  H.raster=function(lon,lat,spanX,spanY,side){
    side=side||1024;var lo=lon-spanX/2,la=lat-spanY/2,dx=spanX/side,dy=spanY/side,N=side*side;
    var raw=new Uint8Array(N*4),field=new Float32Array(N);field.fill(4);
    for(var i=0;i<N;i++){raw[i*4]=255;raw[i*4+1]=255;}
    var set=Object.create(null),ids=[];
    for(var y=Math.floor(la-.3);y<=Math.ceil(la+spanY+.3);y++)for(var x=Math.floor(lo-.3);x<=Math.ceil(lo+spanX+.3);x++){
      var bucket=grid[key(x+.01,y+.01)]||[];for(var j=0;j<bucket.length;j++)if(!set[bucket[j]]){set[bucket[j]]=1;ids.push(bucket[j]);}
    }
    for(var k=0;k<ids.length;k++){
      var s=segments[ids[k]],ax=lon+wrap(s.a[0]-lon),bx=ax+s.dx,ay=s.a[1],by=s.b[1],rad=(s.nav?s.r.displayHalf:.04)+Math.max(dx,dy)*3+.07;
      var xrad=rad/Math.max(.12,Math.cos(Math.max(Math.abs(ay),Math.abs(by))*degrees));
      var x0=clamp(Math.floor((Math.min(ax,bx)-xrad-lo)/dx),0,side-1),x1=clamp(Math.ceil((Math.max(ax,bx)+xrad-lo)/dx),0,side-1);
      var y0=clamp(Math.floor((Math.min(ay,by)-rad-la)/dy),0,side-1),y1=clamp(Math.ceil((Math.max(ay,by)+rad-la)/dy),0,side-1);
      if(Math.max(ax,bx)+xrad<lo||Math.min(ax,bx)-xrad>lo+spanX||Math.max(ay,by)+rad<la||Math.min(ay,by)-rad>la+spanY)continue;
      var len=Math.hypot(s.dx,s.dy),angle=(Math.atan2(-s.dy,-s.dx)+Math.PI)/Math.PI/2;
      var flood=s.nav&&!s.r.strait&&H.season({route:s.r},0,(ay+by)/2).flood;
      for(var yy=y0;yy<=y1;yy++){var lat0=la+(yy+.5)*dy,cos=Math.max(.12,Math.cos(lat0*degrees)),vx=s.dx*cos,vy=s.dy,L=vx*vx+vy*vy;
        for(var xx=x0;xx<=x1;xx++){
          var px=(lo+(xx+.5)*dx-ax)*cos,py=lat0-ay,t=clamp((px*vx+py*vy)/L,0,1);
          var rp=!s.nav?.5:s.r.lengths?(s.r.lengths[s.index]+(s.r.lengths[s.index+1]-s.r.lengths[s.index])*t)/s.r.total:(s.index+t)/Math.max(1,s.r.pts.length-1);
          var half=s.nav?s.r.displayHalf*(1-.52*rp):s.r.half;
          var d=Math.hypot(px-vx*t,py-vy*t)-half,idx=yy*side+xx;
          if(d>=field[idx])continue;field[idx]=d;var n=clamp(Math.round(32768+d*8192),0,65535),o=idx*4;
          raw[o]=n>>8;raw[o+1]=n&255;raw[o+2]=s.r.strait?192:s.nav?(flood?144:128):64;raw[o+3]=Math.round(angle*255);
        }
      }
    }
    return {raw:raw,side:side,rect:[lo,la,spanX,spanY],segments:ids.length};
  };
  H.routes=function(){return routes;};
  // GPU 거리장도 아래 CPU 판과 같은 선분·끝점 폭·계절을 받는다. 픽셀 계산만 GPU가 맡는다.
  // 화면용 물결이 굽이를 돌 때도 위상이 이어지게 한 물줄기를 따라 거리를 누적한다.
  // 항행 수로는 하구부터 기록된다. 순서가 일정하지 않은 작은 지류만 양 끝의 고도로 방향을 잡는다.
  var courses=new WeakMap();
  function waterCourse(r){
    var found=courses.get(r);if(found)return found;
    var pts=r.pts,last=pts.length-1,dist=r.lengths,sign=-1;
    if(!dist){
      dist=new Float32Array(pts.length);
      for(var i=1;i<=last;i++)dist[i]=dist[i-1]+G.Geo.dist(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]);
      if(!r.strait&&T.coarseHeight(pts[0][0],pts[0][1])>=T.coarseHeight(pts[last][0],pts[last][1]))sign=1;
    }
    found={dist:dist,sign:sign};courses.set(r,found);return found;
  }
  H.rasterSegments=function(lon,lat,spanX,spanY,withCurrent){
    var lo=lon-spanX/2,la=lat-spanY/2,seen=Object.create(null),out=[];
    for(var y=Math.floor(la-.4);y<=Math.ceil(la+spanY+.4);y++)for(var x=Math.floor(lo-.4);x<=Math.ceil(lo+spanX+.4);x++){
      var ids=grid[key(x+.01,y+.01)]||[];for(var j=0;j<ids.length;j++){
        var id=ids[j];if(seen[id])continue;seen[id]=1;var s=segments[id],ax=lon+wrap(s.a[0]-lon)-lo,ay=s.a[1]-la,bx=ax+s.dx,by=ay+s.dy;
        var p=section(s,0),q=section(s,1),rad=Math.max(p.half,q.half)+.20,xrad=rad/Math.max(.12,Math.cos(Math.max(Math.abs(s.a[1]),Math.abs(s.b[1]))*degrees));
        if(Math.max(ax,bx)+xrad<0||Math.min(ax,bx)-xrad>spanX||Math.max(ay,by)+rad<0||Math.min(ay,by)-rad>spanY)continue;
        var flood=s.nav&&!s.r.strait&&H.season({route:s.r},0,(s.a[1]+s.b[1])/2).flood,flag=s.r.strait?192:s.nav?(flood?144:128):64;
        var course=withCurrent&&waterCourse(s.r),dir=course?course.sign:-1;
        out.push(ax,ay,bx,by,p.half,q.half,flag,(Math.atan2(dir*s.dy,dir*s.dx)+Math.PI)/Math.PI/2);
        if(course)out.push(dir*course.dist[s.index],dir*course.dist[s.index+1]);
      }
    }
    return {data:new Float32Array(out),rect:[lo,la,spanX,spanY],count:out.length/(withCurrent?10:8)};
  };
  H.stats=function(){return {segments:segments.length,buckets:Object.keys(grid).length,routes:routes.length};};
  T.decode=function(){
    var D=G.TERRAIN_DETAIL,P=G.TERRAIN_PATCHES;
    return D&&Promise.all([G.unpackB64Async(D.tex,D.W*D.H*4),
      P&&G.unpackB64Async(P.data,P.side*P.side*2*P.areas.length)]);
  };
  T.init=function(decoded){
    if(T.ready||!G.TERRAIN_DETAIL)return;
    var D=G.TERRAIN_DETAIL,geo=G.Geo;
    detail={W:D.W,H:D.H,raw:decoded?decoded[0]:G.unpackB64(D.tex,D.W*D.H*4)};
    var P=G.TERRAIN_PATCHES;if(P)patches={side:P.side,areas:P.areas,raw:decoded?decoded[1]:G.unpackB64(P.data,P.side*P.side*2*P.areas.length)};
    // 위도별로 걸치는 고도 자료만 찾는다. 경계가 겹치면 원래 목록의 앞쪽이 우선이다.
    if(patches)patches.areas.forEach(function(area,index){
      var r=area.rect;
      for(var y=Math.floor(r[1]);y<=Math.floor(r[1]+r[3]);y++){
        var row=y+90;
        (patchRows[row]||(patchRows[row]=[])).push(index);
      }
    });
    original={sdf:geo.sdf,sdfRaw:geo.sdfRaw,isSea:geo.isSea,climate:geo.climate,terrain:geo.terrain};
    var noisy=original.sdf;original.sdf=function(lon,lat){return T.nearLake(lon,lat)?original.sdfRaw(lon,lat):noisy(lon,lat);};
    // 옛 isSea 함수도 Geo.sdf를 참조하므로 그대로 붙잡으면 새 강을 바다로 오인한다.
    original.isSea=function(lon,lat,margin){return original.sdf(lon,lat)<-(margin||.25)&&!geo.seaIce(lon,lat);};
    geo.baseSdf=original.sdf;geo.baseSdfRaw=original.sdfRaw;geo.baseIsSea=original.isSea;
    // 운하는 제작 단계에서 제외한다. 가는 강도 표시와 도보 판정에 공용한다.
    D.rivers.forEach(function(row){var r={name:H.riverName(row[0])||'개울',rank:row[1],half:clamp(.031-row[1]*.002,.012,.028),pts:row[2]};for(var j=1;j<row[2].length;j++)add(row[2][j-1],row[2][j],r,j-1,false);});
    routes.forEach(function(r){byId[r.id]=r;r.crossings=[];r.full=r.pts;});
    routes.forEach(function(r){
      if(r.parent){var p=byId[r.parent],q=projectRoute(p,r.pts[0]);r.full=p.full.slice(0,q.index+1).concat([q.point],r.pts);r.connected=!!p.connected;}
      else {var a=r.pts[0],b=r.pts[1],vx=a[0]-b[0],vy=a[1]-b[1],L=Math.hypot(vx,vy)||1;
        for(var j=0;j<=30;j++){var x=wrap(a[0]+vx/L*j*.04),y=a[1]+vy/L*j*.04;if(original.sdf(x,y)<-.5){if(j)r.pts.unshift([x,y]);r.connected=true;break;}}
        r.full=r.pts;
      }
      r.lengths=[0];r.total=0;
      for(var j=1;j<r.pts.length;j++){r.total+=G.Geo.dist(r.pts[j-1][0],r.pts[j-1][1],r.pts[j][0],r.pts[j][1]);r.lengths.push(r.total);}
      for(var j=1;j<r.pts.length;j++)add(r.pts[j-1],r.pts[j],r,j-1,true);
    });
    (geo.CHANNELS||[]).forEach(function(c){
      if(!c.pts)return;var r={id:'strait-'+c.name,name:c.name,pts:c.pts,displayHalf:c.w,width:[2000,2000],depth:[20,20],turn:900,strait:true,connected:true};
      for(var j=1;j<c.pts.length;j++)add(c.pts[j-1],c.pts[j],r,j-1,true);
    });
    // 연결된 강이 실제 호수 폴리곤 안으로 들어가는 경우에만 그 호수를 배에 개방한다.
    D.lakes.forEach(function(l){l.route=null;var b=l.box;routes.forEach(function(r){if(!r.connected)return;for(var j=1;j<r.pts.length;j++){
      var a=r.pts[j-1],p=r.pts[j];if(Math.max(a[0],p[0])<b[0]||Math.min(a[0],p[0])>b[2]||Math.max(a[1],p[1])<b[1]||Math.min(a[1],p[1])>b[3])continue;
      var n=Math.max(1,Math.ceil(G.Geo.dist(a[0],a[1],p[0],p[1])/.02));for(var k=0;k<=n;k++){var x=a[0]+(p[0]-a[0])*k/n,y=a[1]+(p[1]-a[1])*k/n;if(x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]&&T.isLake(x,y)){l.route=r.id;break;}}
    }});});
    (G.CITY_DATA||[]).forEach(function(c){
      var best=null,bd=.26;routes.forEach(function(r){var p=projectRoute(r,[c.lon,c.lat]),d=Math.hypot(wrap(c.lon-p.point[0])*Math.cos(c.lat*degrees),c.lat-p.point[1]);if(d<bd){bd=d;best={r:r,p:p};}});if(!best)return;
      var r=best.r,p=best.p;r.crossings.push({id:c.id,city:c,name:c.name,lon:p.point[0],lat:p.point[1]});
      // 기존 항구에서 산 큰 배나 옛 일지의 함대가 갇히지 않도록 항구까지의 본류를 확보한다.
      if(c.port&&!r.parent){var progress=(r.lengths[p.index]+(r.lengths[p.index+1]-r.lengths[p.index])*p.t)/r.total;r.harborUntil=Math.max(r.harborUntil||0,Math.min(1,progress+rules().harborProgressPad));}
    });
    geo.sdf=function(lon,lat){var base=Math.min(original.sdf(lon,lat),T.oasisDistance(lon,lat)*geo.TEX_PER_DEG),q=H.signed(lon,lat);return q!=null?Math.min(base,q*geo.TEX_PER_DEG):base;};
    geo.sdfRaw=function(lon,lat){var base=Math.min(original.sdfRaw(lon,lat),T.oasisDistance(lon,lat)*geo.TEX_PER_DEG),q=H.signed(lon,lat);return q!=null?Math.min(base,q*geo.TEX_PER_DEG):base;};
    geo.isLand=function(lon,lat){return geo.sdf(lon,lat)>0;};
    geo.isSea=function(lon,lat,margin){var q=H.at(lon,lat);if(q&&H.isWater(q,lon,lat)||T.isLake(lon,lat))return H.canSail(lon,lat,{draft:1,beam:3,turn:28});return original.isSea(lon,lat,margin);};
    geo.canWalk=H.canWalk;
    geo.terrain=function(lon,lat){var q=H.at(lon,lat);if(q&&H.isWater(q,lon,lat))return H.season(q,lon,lat).frozen?'frozenriver':'river';if(geo.sdf(lon,lat)<=0)return 'sea';return T.landClass(lon,lat);};
    T.ready=H.ready=true;
  };
})(window.G=window.G||{});
