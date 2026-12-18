/* 탐험·항해 공용의 지역별 작은 경관. 같은 땅은 같은 모양을 쓴다. */
(function(G){
  'use strict';
  var B=G.BiomeArt={}, painted=new Map(), edges=new Map();
  function fx(){return G.FX.terrainBiomes.regions;}
  function hash(a,b){return G.Geo.hash2(a,b);}
  function smooth(a,b,x){return G.U.smooth(a,b,x);}
  function mix(a,b,t){return a+(b-a)*t;}
  function limit(x){return Math.min(1,Math.max(0,x));}
  function canvas(w,h){
    var cv=document.createElement('canvas');cv.width=w;cv.height=h;
    return cv.getContext('2d',{willReadFrequently:true});
  }

  // 같은 부품도 한 그루, 곁가지, 쌍둥이, 낮은 무리, 긴 줄로 나뉜다.
  // 그림판의 경계를 지켜 강줄기와 인물 앞의 가림 영역이 바뀌지 않게 한다.
  B.group=function(ctx,im,r,x,y,w,h,mixId){
    var rows=fx().groups[mixId],foot=G.FX.terrainBiomes.formationFoot;
    for(var i=0;i<rows.length;i++){
      var a=rows[i];
      ctx.drawImage(im,r.x,r.y,r.w,r.h,x+w*a[0],y+h*((1-a[2])*foot-a[3]),w*a[1],h*a[2]);
    }
  };
  // 2도 구역에 닿는 띠만 살핀다. 경계는 지면에 고정한 잡음으로 풀어 이웃 군락이 섞인다.
  B.belts=function(cx,cy){
    return G.FX.terrainBiomes.localArt.belts.filter(function(b){
      return cx*2<b[1]&&cx*2+2>b[0]&&cy*2<b[3]&&cy*2+2>b[2];
    });
  };
  B.province=function(x,y,belts){
    var f=G.FX.terrainBiomes.localArt;
    for(var i=0;i<belts.length;i++){
      var b=belts[i],margin=Math.min(x-b[0],b[1]-x,y-b[2],b[3]-y);
      if(margin>0&&(margin>=f.feather||margin>G.Geo.vnoise(x*3,y*3)*f.feather))return b;
    }
    return null;
  };
  B.localTree=function(area,form,roll,biome,height){
    var f=G.FX.terrainBiomes.localArt,zone=area&&area[5];
    if(form==='snowpine'||form==='willow'||form==='mangrove'||biome===14)return;
    if(zone==='date')return form==='palm'||form==='fanpalm'?8:undefined;
    if(zone==='gum'&&(form==='palm'||form==='fanpalm'))return;
    if(zone==='juniper'&&height>f.forestLimit)return 'fir';
    if(biome===6)zone='boreal';
    if(zone==='fir'&&biome===4&&height<G.FX.terrainBiomes.foothills.elevation[1])return;
    if(zone==='andes'&&height<G.FX.terrainBiomes.vegetation.rainforest.highland)return;
    if(zone==='monsoon'||zone==='basin'){
      if(form==='palm'||form==='fanpalm')return;
    }
    var choices=f.forest[zone];
    if(choices)for(var i=0;i<choices.length;i++)if(roll<=choices[i][0])return choices[i][1];
  };
  // 초원에는 멀리 솟은 봉우리 사이에 낮고 둥근 바위 언덕을 둔다. 강과 오아시스 둘레는 비운다.
  function outcrop(id,x,y,s,slope,ix,iy,height,look,force){
    var f=G.FX.terrainBiomes.localArt;
    if(height<look.base||height>=look.limit||slope<look.slope||s<fx().gap)return;
    if(!force&&(!isolated(ix-816,iy+11,look.spacing)||hash(ix-816,iy+11)>look.chance))return;
    var form=id+'-'+Math.floor(hash(ix+731,iy-819)*8);
    if(!G.TerrainArt.metrics(form,1))return;
    var w=Math.min(mix(look.width[0],look.width[1],hash(ix-652,iy+252)),(s-fx().gap)/Math.hypot(.52,look.aspect));
    if(w<look.width[0]*.71)return;
    return {id:form,zone:'local',lon:x,lat:y,worldSize:w,aspect:look.aspect,crag:true,
      form:'granite',size:1,priority:.03,opacity:f.rockFade};
  }
  // 일반 암봉을 지역 능선으로 바꾸거나, 경사와 높이가 맞는 빈 지면에 성긴 곁봉을 보탠다.
  B.localRidge=function(area,x,y,t,s,slope,ix,iy,extra){
    if(!area||!G.EXPLORATION_REGIONS||!G.TerrainArt.metrics('ridge-0-0',1))return extra;
    var f=G.FX.terrainBiomes.localArt,zone=area[4],r=f.relief[zone],h=t.elevation;
    if(!r||t.biome===14||s<fx().gap)return extra;
    if(zone==='atlas'&&t.biome===13&&s>f.desertGap&&G.Terrain.oasisDistance(x,y)>f.desertGap){
      var shelf=outcrop('shelf',x,y,s,slope,ix,iy,h,f.shelf,false);
      if(shelf)return shelf;
    }
    if(zone==='upland'&&h<f.kopje.limit){
      var knoll=outcrop('kopje',x,y,s,slope,ix,iy,h,f.kopje,extra&&extra.crag);
      return knoll||(extra&&extra.crag?null:extra);
    }
    if(h<r[0]||slope<r[1])return extra;
    var high=h>=r[6],old=extra&&extra.crag;
    // 오래된 암벽·겹산의 결을 남기고 주변에만 작은 가지 능선을 덧붙인다.
    if(old&&hash(ix-83,iy+119)<f.keep[zone])return extra;
    if(!old&&(!isolated(ix+707,iy-343,r[3])||hash(ix+707,iy-343)>r[2]*smooth(r[1]*.6,r[1]*2,slope)))return extra;
    // 빙하가 깎은 능선 사이에 기존 설봉을 섞고, 고도가 낮은 안부에는 눈을 남기지 않는다.
    if(high&&old&&extra.zone==='alpine'&&zone!=='rift'&&zone!=='volcano'&&hash(ix,iy+243)<f.mixedSnow)return extra;
    if(zone==='mesa'&&!isolated(ix+707,iy-343,1))return null;
    var pick=hash(ix-27,iy+522),family=r[7][Math.floor(pick*r[7].length)];
    if(high)family=(zone==='rift'||zone==='volcano'||zone==='andes'&&y<-14)?9:6;
    else if(h>r[6]*f.bareLine&&family===2)family=8;
    var width=mix(r[4],high?f.summitWidth:r[5],hash(ix+933,iy-859));
    if(!old&&!high&&f.companions[zone])width*=f.flankScale;
    var variant=(Math.floor(hash(ix+14,iy-237)*4)+ix+iy)&3;
    var id='ridge-'+family+'-'+variant,ratio=G.TerrainArt.metrics(id,1).height;
    width=Math.min(width,(s-fx().gap)/Math.hypot(.52,ratio*.93));
    if(width<r[4]*.61)return old?null:extra;
    return {id:id,lon:x,lat:y,worldSize:width,zone:'local',crag:true,form:'granite',size:1,priority:.032,opacity:fx().cliffs.opacity};
  };
  B.inAlps=function(x,y){
    var a=fx().alps;return x>a[0]&&x<a[1]&&y>a[2]&&y<a[3];
  };
  B.ice=function(x,y){
    var a=fx().frost;return Math.abs(y)>a[0]&&(y<-a[0]||G.Geo.climate(x,y).ice>a[1]);
  };
  // 지면 셰이더와 같은 저지대와 숲 무늬를 따라 얕은 물과 진흙 가장자리를 정한다.
  B.marsh=function(x,y,d,h){
    var a=fx().marsh,v=G.Geo.vnoise;
    var f=v(x*3+17,y*3-9)*.66+v(x*9+3,y*9+11)*.34;
    return (1-smooth(a[0],a[1],h))*(f+.22*(1-smooth(.02,a[2],d)));
  };
  function habitat(y,t,alpine,ice){
    var b=t.biome;
    if(ice)return y>0?'north':'south';
    if(alpine)return 'alpine';
    if(b===13)return 'sand';
    if(b===11)return 'tundra';
    if(b>=7&&b<=10||b===12)return 'field';
    if(b===1||b===2||b===14)return 'rain';
    return null;
  }
  // 종이 다른 잎, 습지와 모래톱, 설릉을 바위·풀과 같은 순서로 그린다.
  B.id=function(zone,herb,family,seed){
    return 'detail-'+(herb?'herb':'relief')+'-'+zone+'-'+family+'-'+seed;
  };
  // 격자 경계 바깥의 후보도 함께 비교한다. 겹치는 큰 봉우리와 사구는 하나만 남긴다.
  function isolated(i,j,n){
    var h=hash(i,j);
    for(var dy=-n;dy<=n;dy++)for(var dx=-n;dx<=n;dx++){
      if(dx*dx+dy*dy<=n*n&&hash(i+dx,j+dy)<h)return false;
    }
    return true;
  }
  function woodedRidge(x,y,t,s,slope,ix,iy,limit){
    var f=fx().cliffs,b=t.biome,h=t.elevation;
    if(h<f.coastBase||h>=limit.tree||slope<f.slope||s<.092||b===13||b===11||b===14)return;
    var tropic=b===1||b===2||b===3||b===7&&Math.abs(y)<25;
    if(!tropic&&b!==4&&b!==5&&b!==6&&b!==12)return;
    var bank=s<f.coast&&G.Geo.baseSdf(x,y)/G.Geo.TEX_PER_DEG<f.coast;
    if(!bank&&h<(tropic?f.tropicBase:f.base))return;
    var density=.22+.78*smooth(f.slope,.36,slope);
    if(hash(ix+905,iy+532)>density*f.chance||!isolated(ix+905,iy+532,f.spacing))return;
    var type=G.Terrain.rockForm(x,y,h),q=hash(ix+201,iy+47);
    var towers=type==='karst'||type==='pillar'||f.towerBelts.some(function(a){
      return x>a[0]&&x<a[1]&&y>a[2]&&y<a[3];
    });
    var family=bank?(q<.55?4:3):towers?(q<.64?1:3):type==='wall'?3:
      slope>.29?(q<.46?3:q<.77?0:1):q<.56?2:q<.88?0:4;
    var zone=tropic?'tropic':'temperate',variant=Math.floor(hash(ix,iy+705)*5);
    var w=mix(f.width[0],f.width[1],hash(ix+3,iy+312));
    w=Math.min(w,(s-fx().gap)/Math.hypot(.52,B.aspect(zone,false,family)*.93));
    if(w<f.width[0]*.56)return;
    return {id:B.id(zone,false,family,variant),lon:x,lat:y,worldSize:w,crag:true,
      zone:zone,form:'granite',size:1,priority:.036,opacity:f.opacity};
  }
  // 화산섬은 큰 산이 놓이지 않는 좁은 물가에도 낮은 현무암 벼랑을 만든다.
  B.basalt=function(x,y,s,coast,ix,iy){
    var f=fx().cliffs.basalt;
    if(s<f.strip[0]||s>f.strip[1]||G.Terrain.nearLake(x,y))return;
    var a=f.island,jeju=1-smooth(.76,1.12,Math.hypot((x-a[0])/a[2],(y-a[1])/a[3]));
    var cover=Math.max(jeju,coast.type===4?smooth(.02,.35,coast.strength):0),r=hash(ix+62,iy+82);
    if(r>cover*(f.chance+f.pine))return;
    var w=Math.min(s*1.27,mix(f.width[0],f.width[1],hash(ix+77,iy+182)));
    var wet=Math.abs(y)<26,v=Math.floor(hash(ix+70,iy+826)*5);
    if(r<cover*f.chance&&s<f.strip[1]*.67){
      var z=wet?'tropic':'temperate';
      return {id:B.id(z,false,4,v),zone:z,lon:x,lat:y,worldSize:w,priority:.06,crag:true,opacity:fx().cliffs.opacity};
    }
    var tree=wet?'palm':'pine';
    return {id:'tree-'+tree+'-'+v%2,lon:x,lat:y,form:tree,size:w/G.FX.terrainWorld.treeWorld,priority:.12};
  };
  // 강돌은 물에 가깝게, 풀은 그 뒤쪽에 모은다. 수로와 호수 위에는 그리지 않는다.
  B.bank=function(x,y,s,ix,iy,f){
    var patch=G.Geo.vnoise(x*9+23,y*9-28);
    if(hash(ix+82,iy+456)>f.chance*(.38+1.14*patch)||B.ice(x,y))return;
    var q=G.Hydro.at(x,y),d=f.reach;
    if(!(q&&!q.strait&&q.signed<d)&&!G.Terrain.nearLake(x,y)&&
      !G.Terrain.isLake(x+d,y)&&!G.Terrain.isLake(x-d,y)&&!G.Terrain.isLake(x,y+d)&&!G.Terrain.isLake(x,y-d))return;
    var t=G.Terrain.sample(x,y);
    if(t.lake||G.Terrain.snowCover(x,y,t.biome)>.5)return;
    var alpine=t.elevation>G.Terrain.heightLimits(y).tree;
    var z=habitat(y,t,alpine,false)||(Math.abs(y)<25?'tropic':'temperate');
    var grass=!alpine&&hash(ix+87,iy+11)<.17+.67*s/d;
    var w=Math.min((s-f.gap*.5)*1.14,mix(f.width[0],f.width[1],hash(ix+15,iy+821)));
    // 실제 물길에만 원화를 얹는다. 강폭과 고도를 물빛과 같이 읽고 호수와 해협에는 기존 자갈을 남긴다.
    if(q&&!q.strait&&q.signed<d&&G.EXPLORATION_RIVER&&hash(ix+405,iy)<f.artShare){
      var reach=G.FX.terrainWorld.fresh.reach,limits=G.Terrain.heightLimits(y);
      var high=smooth(reach[2],reach[3],t.elevation)*(1-.68*smooth(reach[0],reach[1],q.half));
      var upper=alpine||hash(ix+717,iy)<high;
      var fourth=upper?!grass&&t.elevation>limits.snow:!grass||Math.abs(y)<f.tropicalLat;
      var part=(upper?0:8)+(grass?4:0)+Math.floor(hash(ix+315,iy-23)*(fourth?4:3));
      var id=G.EXPLORATION_RIVER.parts[part][0];
      var size=G.TerrainArt&&G.TerrainArt.metrics(id,w);
      if(size){
        // 밑동부터 가장 먼 모서리까지도 물가 안쪽으로 둔다.
        w=Math.min(w*f.bankScale,(s-f.gap*.5)/Math.hypot(.5,size.height/w));
        return {id:id,lon:x,lat:y,form:grass?'grass':null,zone:z,herb:grass,
          worldSize:w,priority:.27,opacity:f.opacity};
      }
    }
    var j=Math.floor(hash(ix+472,iy+183)*fx().scatter.forms);
    return {id:'detail-'+(grass?'tuft':'stonelet')+'-'+z+'-'+j+'-0',lon:x,lat:y,form:grass?'grass':null,
      zone:z,herb:grass,worldSize:w,aspect:grass?null:f.stoneHeight,priority:.27,opacity:f.opacity};
  };
  B.scatter=function(x,y,t,s,slope,ix,iy,ice){
    var f=fx().scatter,r=hash(ix+74,iy+808);
    if(s<.048||r>.34)return null;
    var limits=G.Terrain.heightLimits(y),z=habitat(y,t,t.elevation>=limits.tree&&t.biome!==13,ice);
    if(!z)z=Math.abs(y)<25?'tropic':'temperate';
    if(z==='rain'&&slope>.12)z='tropic';
    var rates=f.rates[z],herb=r>=rates[0];
    if(r>=rates[0]+rates[1]||herb&&(slope>.32||t.elevation>=limits.tree))return null;
    if(ice&&(s>fx().frost[3]||t.elevation>fx().frost[2]||slope<.05))return null;
    if(z==='tundra'&&G.Terrain.snowCover(x,y,t.biome)>.62)return null;
    var w=Math.min((s-.012)*1.18,mix(f.width[0],f.width[1],hash(ix+821,iy+31)));
    var j=Math.floor(hash(ix+118,iy+145)*f.forms);
    return {id:'detail-'+(herb?'tuft':'stonelet')+'-'+z+'-'+j+'-0',lon:x,lat:y,form:herb?'grass':null,
      zone:z,herb:herb,size:1,worldSize:w,priority:.93,opacity:f.opacity};
  };
  B.select=function(x,y,t,s,slope,ix,iy,grain,ice){
    var f=fx(),lim=G.Terrain.heightLimits(y),a=f.relief;
    var alps=B.inAlps(x,y),high=t.elevation>(alps?f.highStart*.68:Math.max(f.highStart,lim.tree*.82))&&
      (alps||slope>a[0]||t.elevation>lim.snow*.89)&&t.biome!==13;
    if(!grain&&!ice&&!alps){
      var ridge=woodedRidge(x,y,t,s,slope,ix,iy,lim);
      if(ridge)return ridge;
    }
    var zone=habitat(y,t,high,ice);
    if(!zone||grain||s<f.gap)return null;
    var ca=f.zones[zone],n=G.Geo.vnoise(x*2.4+4,y*2.4-23);
    var r=hash(ix+335,iy+933),k=hash(ix-543,iy+19),q=hash(ix+407,iy-329);
    var form=Math.floor(q*5),variant=Math.floor(hash(ix-317,iy+159)*5);
    var ground=ca[0],plant=ca[3],herb=false,opacity=1,wet=0;
    var snow=t.elevation/lim.snow,clump=smooth(.26,.69,n),height=t.elevation;
    var nunatak=false;
    if(ice){
      // 영구 빙상에는 초목을 심지 않는다. 노출된 해안의 낮은 바위에만 이끼가 붙는다.
      var rim=s<f.frost[3]&&height<f.frost[2]&&height>0&&slope>.031;
      plant=rim?plant:0;
      nunatak=slope>f.drifts.peakSlope&&height>f.frost[2]&&s>.32;
      ground=nunatak?f.drifts.peakChance*(y>0?1:.65):ground*(.28+1.18*smooth(.30,.81,n));
      if(nunatak)form=3;
      else if(form===3)form=1;
    }else if(zone==='alpine'){
      var uplift=smooth(a[0]*.42,a[0]*1.8,slope);
      ground=(alps?a[1]:a[2])*(.36+.64*uplift);
      if(!alps&&snow>1.18)ground*=.76;
      if(snow<.56&&!alps)ground*=.67;
      if(alps)ground=Math.max(ground,ca[0]);
      plant*=snow>.83||slope>.37?0:.5+clump;
    }else if(zone==='rain'){
      wet=B.marsh(x,y,s,G.Terrain.coarseHeight(x,y));
      if(wet<.46)return null;
      plant*=smooth(.43,.68,wet);
      ground*=smooth(.44,.67,wet);
    }else if(zone==='tundra'){
      var cover=G.Terrain.snowCover(x,y,t.biome);
      plant*=(.14+1.1*clump)*(1-.91*cover);
      if(cover>.68)form=4;
      else if(form===3&&(slope>.09||k>.14))form=1;
    }else if(zone==='sand'){
      var spring=G.Terrain.oasisDistance(x,y);
      if(form<3&&hash(ix+33,iy-93)>.62)form=3+form%2;
      if(spring<G.BALANCE.terrainLevels.oasisGreen||s<.08)ground=0;
      else ground*=.35+1.14*smooth(.32,.75,n);
      plant*=spring<.28||s<.23?2.35:.054+.73*smooth(.50,.88,n);
    }else{
      plant*=.026+smooth(.37,.70,n)*1.05;
      ground*=.18+1.27*(1-clump);
      if(t.biome===7||t.biome===9)plant*=.56;
    }
    // 두 번의 추첨으로 풀이 바위나 빙벽을 밀어내지 않게 한다.
    if(r<ground&&(ice||zone==='sand')){
      // 이웃 구역에서도 같은 값을 겨룬다. 큰 모래등과 눈 언덕이 겹쳐 줄지어 찍히지 않게 한다.
      var span=nunatak?f.drifts.peakSpacing:ice?f.drifts.spacing:f.dunes.spacing;
      if(!isolated(ix+335,iy+933,span))ground=0;
    }
    if(r>=ground){
      if(k>=plant)return null;
      herb=true;
      if(zone==='rain'&&wet<.57&&form<2)form+=2;
      if(zone==='field'&&(t.biome===7||t.biome===9)&&form===2)form=0;
      opacity=.77+.22*hash(ix-27,iy+29);
    }
    var min=herb?ca[4]:ca[1],max=herb?ca[5]:ca[2];
    if(!herb&&nunatak){min=f.drifts.peakWidth*.65;max=f.drifts.peakWidth;}
    if(!herb&&zone==='alpine'){
      max=alps?a[3]:max;
      if(snow<.58+q*.08)form=4;
      else if(snow>f.iceStart&&form===4)form=1;
    }
    var w=mix(min,max,hash(ix+191,iy-73)),aspect=B.aspect(zone,herb,form);
    // 물가를 덮지 않는 최대 너비. 반대편 봉우리나 호수 위로도 넘어가지 않는다.
    w=Math.min(w,(s-f.gap)/Math.hypot(.52,aspect*.93));
    if(w<min*.54)return null;
    if(!herb&&zone==='alpine'&&t.elevation<lim.snow*.68)opacity=.92;
    if(zone==='field'||zone==='tundra')opacity*=herb?.83:.54;
    if(!herb&&ice)opacity=nunatak?.88:f.drifts.opacity;
    if(!herb&&zone==='sand')opacity=f.dunes.opacity;
    return {id:B.id(zone,herb,form,variant),lon:x,lat:y,form:herb?'grass':null,worldSize:w,
      crag:!herb&&(zone==='alpine'||nunatak),herb:herb,zone:zone,
      size:1,priority:herb?.31:.045,opacity:opacity};
  };
  B.aspect=function(z,herb,j){
    if(z==='temperate'||z==='tropic')return [.71,.96,.61,.76,.52][j];
    if(herb)return z==='rain'&&j>1?.87:z==='rain'&&j===0?.48:.62;
    if(z==='alpine')return j===4?.60:.84;
    if(z==='south'||z==='north')return j===3?.69:.45;
    if(z==='sand')return .65;
    if(z==='tundra'&&j===3)return .49;
    return .39;
  };
  B.metrics=function(id,w){
    var p=id.split('-'),ratio=p[1]==='tuft'?.72:p[1]==='stonelet'?.49:B.aspect(p[2],p[1]==='herb',+p[3]);
    return {width:w,height:w*ratio};
  };

  // 실제로 겹쳐 그릴 바위 높이를 만든다. 눈은 봉우리와 완만한 면, 틈에 남고 급사면은 노출된다.
  var profiles=[
    [[-.14,.92,.81],[.28,.73,.68],[-.53,.46,.56]],
    [[.15,1.03,.95],[-.31,.76,.68],[.57,.47,.56]],
    [[-.42,.59,.63],[-.06,.84,.58],[.25,.74,.55],[.59,.45,.41]],
    [[-.31,.82,.88],[.43,.80,.82],[0,.57,.65]],
    [[-.53,.48,.57],[.05,.69,.87],[.58,.41,.57]]
  ];
  function* massif(c,z,j,v){
    var w=c.canvas.width,h=c.canvas.height,image=c.createImageData(w,h),pix=image.data;
    var n=w,heights=new Float32Array(n*n),noise=G.Geo.vnoise;
    var polar=z==='north'||z==='south',woods=z==='temperate'||z==='tropic',wet=z==='tropic';
    var seed=31*v+j*19+7+(z==='south'?127:wet?85:0),spurs=profiles[polar?v:j],lean=(hash(seed,12)-.5)*.36,flip=v%2?-1:1;
    if(woods)spurs=spurs.map(function(p,index){
      return [p[0]+(hash(seed,index+12)-.5)*.21,p[1]*(.78+.28*hash(seed,index+4)),p[2]*(.81+.33*hash(seed,index+7))];
    });
    var rows=fx().rockRows;
    for(var b=0;b<n;b++){
      if(b%rows===0)yield;
      for(var i=0;i<n;i++){
        var x=i*2/n-1,y=b*2/n-1;
        var u=flip*x+lean*(1-x*x),g=noise(x*4+seed,y*4)-.5,k=noise(x*11,y*8+seed)-.5;
        var z0=y+g*.19,r=u+g*.15+k*.06;
        var top=-1;
        for(var l=0;l<spurs.length;l++){
          var f=spurs[l],dx=(r-f[0])/f[2],dy=z0+(l%2===0?.09:-.09);
          var d=Math.sqrt(dx*dx+dy*dy*(1.18+.29*l));
          var level=f[1]-d;
          if(woods){
            // 둥근 화강암, 홀쭉한 바위 탑, 숲 등성이, 평평한 층암, 주상절리.
            var radius=[.97,.45,1.14,.96,.86][j];
            var side=Math.max(0,1-d/radius);
            switch(j){
              case 0:level=f[1]*Math.sqrt(side);break;
              case 1:level=(f[1]+.06)*Math.pow(side,.34);break;
              case 2:level=f[1]*Math.pow(side,.78);break;
              case 3:level=f[1]*smooth(.04,.34,side);break;
              case 4:level=f[1]*smooth(.0,.24,side)*(.67+.17*noise(Math.floor(r*17),seed));break;
            }
          }
          top=Math.max(top,level);
        }
        if(top<-.15)continue;
        var thin=noise((r+z0*.17)*19+seed,z0*8)-.5;
        var rough=g*.21+k*.13+thin*.077;
        if(woods&&top<=0)continue;
        top+=rough*(woods&&j>=3?.61:1);
        var fade=1-smooth(.77,1,Math.max(Math.abs(x),Math.abs(y)));
        heights[b*n+i]=Math.max(0,top*fade);
      }
    }
    var line=new Int16Array(n);line.fill(h-1);
    for(var b=1;b<n-1;b++){
      if(b%rows===0)yield;
      for(var i=1;i<n-1;i++){
        var at=b*n+i,alt=heights[at],y0=Math.round(h*(.72+.35*(b/n-.5)-alt*.615));
        var y1=line[i];line[i]=y0;
        if(alt<=0)continue;
        var gx=(heights[at+1]-heights[at-1])*n*.25,gz=(heights[at+n]-heights[at-n])*n*.25;
        var norm=Math.sqrt(1+gx*gx+gz*gz),lit=limit((gx*.77-gz*.22+.65)/norm);
        var grain=noise(i*.13+seed,b*.11)-.5,split=noise(i*.44+seed,b*.084)-.5;
        var light=limit(lit*.83+.10+.18*grain+.13*split);
        var cap=smooth(.46,.69,alt+.28/norm+.25*grain+.15*split-(j===4?.31:.072));
        var red=mix(58+110*light,155+94*light,cap);
        var green=mix(61+96*light,178+73*light,cap);
        var blue=mix(69+79*light,202+51*light,cap);
        if(woods){
          var spine=noise(i*.24+seed,b*.026),courses=noise(i*.019,(y0+i*.04)*.30+seed);
          var facet=limit(light*.79+.35*(spine-.41)+.28*(courses-.5));
          if(j===4)facet*=.61;
          red=56+146*facet;green=54+133*facet;blue=55+113*facet;
          var crown=noise(i*.15+seed,b*.13)*.40+.30*(1-alt)+.49/norm;
          var shade=smooth(wet?.40:.52,wet?.65:.78,crown+(j===2?.20:0));
          red=mix(red,(wet?27:45)+77*light,shade);
          green=mix(green,(wet?58:61)+78*light,shade);
          blue=mix(blue,36+30*light,shade);
        }
        if(polar){
          //  빙상에 묻힌 발치는 푸른 눈으로 잇고 가파른 암벽만 돌빛을 드러낸다.
          var ledge=smooth(.29,.65,alt)*smooth(1.27,2.44,norm+.42*split);
          var frost=limit(.33+light*.65+grain*.22);
          red=mix(121+129*frost,45+61*light,ledge);
          green=mix(155+98*frost,62+62*light,ledge);
          blue=mix(202+53*frost,91+65*light,ledge);
        }
        var alpha=255*smooth(0,.23,alt)*(1-smooth(.61,.852,y0/h));
        for(var py=Math.max(0,Math.min(y0,y1));py<=Math.max(y0,y1)&&py<h;py++){
          var o=(py*n+i)*4,grain=1+(polar?.11:.22)*(hash(i+seed,py)-.5);
          pix[o]=red*grain;pix[o+1]=green*grain;pix[o+2]=blue*grain;
          pix[o+3]=woods?alpha*(1-smooth(.62,.79,py/h)):alpha;
        }
      }
    }
    c.putImageData(image,0,0);
    if(woods)ledgeTrees(c,pix,wet,j,seed);
  }
  // 능선의 실제 높이에 뿌리를 내린다. 수직면은 비워 두고 틈과 정상에만 수관을 얹는다.
  function ledgeTrees(c,pix,wet,j,seed){
    var w=c.canvas.width,h=c.canvas.height,art=G.TerrainArt;
    for(var i=0;i<(wet?52:33);i++){
      var x=Math.floor(w*(.08+hash(seed,i)*.84)),y=0;
      if(i%3===0)y=Math.floor(h*(.42+.28*hash(i,seed)));
      while(y<h&&pix[(y*w+x)*4+3]<149)y++;
      if(y>=h*.81||hash(i+637,seed)>(j===2?.96:j===4?.40:.69))continue;
      var k=hash(i+67,seed),form=wet?(k<.22?'kapok':'tropical'):k<.48?'pine':'oak';
      var id='tree-'+form+'-'+(i%2),width=w*(.044+.058*hash(i+44,seed));
      var m=art.metrics(id,width);
      if(!m)continue;
      soft(c,x,y+3,width*.74,width*.29,'#182012a6');
      art.sprite(c,id,x-width*.5,y+3-m.height,width,m.height);
    }
  }
  // 가로축은 바람에 직각인 거리, 세로축은 바람이 불어가는 거리다.
  // 바르한의 가운데는 높고 느리며, 양 끝으로 갈수록 낮아져 바람을 타고 앞서간다.
  function windBed(c,z,j,v){
    var snow=z!=='sand',w=c.canvas.width,h=c.canvas.height,img=c.createImageData(w,h),p=img.data;
    var d=fx().dunes,seed=(j+1)*32+v+(z==='north'?54:0);
    var angle=(snow?fx().drifts.wind:d.wind)+(v-2)*.041,cs=Math.cos(angle),sn=Math.sin(angle);
    var bend=[.68,.81,.51,.12,.19][j],skew=(v-2)*.106,phase=hash(seed,6)*6.28;
    for(var y=0;y<h;y++)for(var x=0;x<w;x++){
      var px=(x+.5)*2/w-1,py=(y+.5)*2/h-1;
      var u=snow?px*.95+py*.084:px*cs-py*sn*.78;
      var along=snow?py*.8-px*sn:px*sn+py*cs*.78;
      var t=u/(snow?.95:.78+.02*v),a=Math.abs(t);
      if(a>=1)continue;
      var wing=1-t*t;
      var drift=G.Geo.vnoise(t*4+seed,seed)-.5;
      var crest=j<3?-.225+bend*Math.pow(a,j===1?2.45:1.92)+skew*t:
        (j===3?.056:.082)*Math.sin(phase+t*(j===3?3.8:5.5))+bend*t*t-.05+skew*t;
      if(snow)crest=.105*Math.sin((j+1)*t+phase)+.12*t*t-.07+skew*t;
      crest+=drift*(snow?.084:.053);
      var q=along-crest,fall=Math.pow(wing,snow?.62:.72);
      var wind=snow?.38+.036*j:d.windward*(j===3?.8:1);
      var lee=snow?.235+.04*v:d.lee*(j===4?1.4:1);
      var k=q/((q<0?wind:lee)*fall);
      if(k< -1.18||k>1.62)continue;
      var lip=1-smooth(.002,snow?.108:.040,Math.abs(q+.014));
      var dark=smooth(snow?-.105:-.024,snow?.092:.036,q);
      var body=1-smooth(.01,1.04,Math.abs(k));
      var shade=(1-smooth(.57,1.58,k))*dark;
      var angleLight=Math.max(-1,Math.min(1,t*(j<3&&!snow?1.4:.38)));
      var ripple=Math.cos(132*along+drift*9+Math.sin(t*9+phase)*2);
      var grain=(hash(x+seed,y)-.5)*(snow?8:13);
      var glow=lip*(snow?9:6)+grain+ripple*(1-dark)*(snow?1.1:2.8);
      var light=(1-dark)*(.65+.35*body)+dark*(.27-.16*body+.17*angleLight);
      var fade=(1-smooth(.86,1,Math.max(Math.abs(px),Math.abs(py))))*smooth(.0,.31,wing);
      var alpha=Math.max(body,shade*.35)*fade*(snow?1:.70+.30*hash(seed,3));
      var o=(x+y*w)*4;
      if(snow){
        p[o]=122+128*light+glow;p[o+1]=157+95*light+glow;p[o+2]=191+64*light+glow;
      }else{
        p[o]=126+105*light+glow;p[o+1]=82+110*light+glow;p[o+2]=56+81*light+glow;
      }
      p[o+3]=255*alpha;
    }
    c.putImageData(img,0,0);
  }
  // 툰드라에서 드물게 솟는 핑고. 들린 흙 둔덕의 정상에는 얕은 움푹한 자리가 있다.
  function pingo(c,v){
    c.scale(c.canvas.width/100,c.canvas.height/100);
    var x=42+v*4,r=32+v*2;
    soft(c,x+6,69,48,28,'#30322988');
    for(var i=0;i<48;i++){
      var a=i/48,rx=r*(1-a*.72),y=64-a*(28+v*3);
      var g=c.createLinearGradient(x-rx,y,x+rx,y);
      g.addColorStop(0,'#b8a16d');g.addColorStop(.35,'#d6c084');
      g.addColorStop(.66,'#928451');g.addColorStop(1,'#474430');
      ellipse(c,x+Math.sin(a*7+v)*1.06,y,rx,rx*.44,0,g);
    }
    ellipse(c,x+1,36-v*3,8,3,-.06,'#635436');
    ellipse(c,x+1,37-v*3,6,2,0,'#797951');
  }
  function ellipse(c,x,y,rx,ry,angle,ink){
    c.fillStyle=ink;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill();
  }
  function brush(c,x,y,xx,yy,dx,dy,width,ink){
    c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(xx,yy,dx,dy);c.stroke();
  }
  function soft(c,x,y,w,h,ink){
    c.save();c.translate(x,y);c.scale(w,h);
    var g=c.createRadialGradient(0,0,.07,0,0,1);
    g.addColorStop(0,ink);g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  // 저습지, 이끼 언덕과 풀밭. 바닥의 그늘과 잔물결은 군락보다 먼저 그린다.
  function ground(c,z,j,v,roll){
    var rain=z==='rain',cold=z==='tundra',water=rain&&j<3,stone=j===4;
    var groundColor=rain?'#394936':cold?'#745e47':'#92794a';
    soft(c,51,65,49,34,water?'#203f37':groundColor+'96');
    var count=water?15:stone?19:62;
    for(var i=0;i<count;i++){
      var x=14+roll()*72,y=56+(roll()-.5)*44*(1-Math.abs(x-50)/46);
      if(j===0)y+=(x-50)*.45;
      if(j===1)y+=16*Math.sin(x*.076+v);
      if(j===2)x=50+(x-50)*.75+Math.sin(i)*8;
      if(j===3)y+=Math.cos(x*.17)*7;
      var r=(2+roll()*9)*(water?1.5:stone?.67:1);
      if(water){
        ellipse(c,x,y,r,r*(.38+.12*j),-.08,'rgba(46,82,69,.55)');
        ellipse(c,x,y-2,r*.97,r*.3,-.08,j===0?'#507b73':j===1?'#46665b':'#657b56');
        brush(c,x-r*.65,y-2,x,y,x+r*.72,y-4,.85,'#88a79a');
      }else if(stone){
        ellipse(c,x+1,y+r*.24,r*1.2,r*.66,.22,'#383a32a8');
        ellipse(c,x,y-1,r,r*.79,-.32,cold?'#77766a':'#85765d');
        ellipse(c,x-1,y-r*.34,r*.92,r*.48,-.3,cold?'#c3c5c1':'#bdb194');
      }else{
        var color=rain?['#375535','#334931','#506338','#837149','#859854']:
          cold?['#988b58','#804e39','#717345','#9c803c','#605944']:['#94804e','#8f984b','#707e42','#aba555','#897a59'];
        ellipse(c,x,y,r,r*.61,-.38,color[j]+'64');
        for(var k=0;k<4;k++){
          var p=x+(roll()-.5)*r*2,q=y+roll()*r;
          brush(c,p,q,p+.45,q-3,p+2+roll()*4,q-3-roll()*7,.78+roll(),roll()<.4?'#ddce9384':'#313e2790');
        }
      }
    }
  }
  // 근경의 수초, 넓은 잎, 드문 꽃대, 바람에 누운 풀, 낮은 이끼 쿠션
  var colors={
    temperate:['#2d3722','#48562b','#6c843f','#b3b568','#d9c994'],
    tropic:['#173b27','#2a5834','#51863c','#9db454','#db9762'],
    rain:['#123929','#276147','#688645','#a7b65a','#e48749'],
    field:['#3a4524','#626b31','#90904b','#d9c37c','#e8c685'],
    sand:['#483423','#6e6333','#90854e','#cfb16b','#ebcc92'],
    alpine:['#222f24','#3d583d','#6e8044','#b2b465','#d8cdf0'],
    tundra:['#422f24','#644c2d','#837136','#bea75f','#ebddc1'],
    north:['#393829','#52583a','#898650','#bfad74','#e1dcbd'],
    south:['#393731','#4e503d','#747644','#afa060','#d5c8a1']
  };
  function herb(c,z,j,v,roll){
    var pal=colors[z],tropic=z==='rain',polar=z==='north'||z==='south',dry=z==='sand';
    var rosette=j===2||tropic&&j===4,pad=tropic&&j===0;
    var cushion=!tropic&&(j===3||polar&&j!==1),wind=(v-2)*3;
    var groups=[1,2,3,4,2][v],breadth=groups===1?1:.65;
    soft(c,54,82,46,17,z==='field'?'#242a1959':'#121e1782');
    for(var a=0;a<groups;a++){
      var x=groups===1?50:26+48*a/(groups-1),y=82-roll()*10;
      var scale=(.8+roll()*.22)*(a===0?1:.48+roll()*.45);
      var count=pad?14:cushion?110:rosette?19:54;
      for(var i=0;i<count;i++){
        var f=(i+.5)/count,angle=(roll()-.5)*2;
        var dx=angle*38*breadth+(roll()-.5)*5,dy=(.40+roll()*.56)*(1-angle*angle*.62)*scale;
        var leaf=pal[1+Math.floor(roll()*3)],dark=pal[Math.floor(roll()*2)];
        if(pad){
          var cx=x+dx,cy=y-dy*59,r=4+roll()*7;
          ellipse(c,cx+1,cy+3,r*1.06,r*.85,.08,pal[0]);
          ellipse(c,cx,cy,r,r*.76,.08,pal[1]);
          c.fillStyle=leaf;c.beginPath();c.moveTo(cx,cy);c.ellipse(cx,cy-1,r*.95,r*.72,.08,.54,6.14);c.fill();
          if(i%7===0)ellipse(c,cx+1,cy-4,2,3,.5,'#e6c9ac');
        }else if(cushion){
          var cx=x+dx,cy=y-dy*(polar?18+6*j:42),r=(.9+roll()*5)*breadth;
          if(polar&&j===2)cy-=Math.abs(dx)*.32;
          if(polar&&j===4)cx+=Math.sin(cy*.32)*5;
          ellipse(c,cx,cy+3,r,r*1.56,-.24,dark);
          ellipse(c,cx-1,cy,r*.89,r*1.2,-.24,leaf);
          if(i%3===1)ellipse(c,cx-1,cy-3,1.8,2.1,0,pal[3]);
        }else{
          var xx=x+dx+wind*dy,yy=y-dy*(dry?55:68);
          if(z==='field'){xx+=dy*6;yy+=Math.abs(dx)*.17;}
          var bx=x+dx*.33,by=yy-(rosette?11:6)+roll()*8;
          var root=x+dx*(rosette?.07:.40);
          if(rosette){
            var tw=(tropic?6.8:3.1)*breadth;
            c.beginPath();c.moveTo(root,y);
            c.quadraticCurveTo(bx-tw,by,xx,yy);
            c.quadraticCurveTo(bx+tw,by+tw*2,root,y);c.fillStyle=leaf;c.fill();
            brush(c,root,y,bx,by+2,xx,yy,1,dark);
          }else{
            brush(c,root,y,bx+1,by+3,xx,yy,2.1,dark);
            brush(c,root,y,bx,by,xx-.7,yy,1.35,leaf);
          }
          if(j===1&&i%4===0||j===4&&i%5===1){
            var ink=j===1?pal[3]:pal[4];
            ellipse(c,xx,yy-1,j===1?1.5:2.4,j===1?5:2.7,angle*.53,ink);
          }
        }
      }
    }
  }
  var stoneTones={
    temperate:['#504b42','#948779','#c5b699'],tropic:['#35382a','#686958','#a8a578'],
    rain:['#1c2c26','#455548','#859783'],field:['#554937','#9e8c70','#d4bd8b'],
    alpine:['#353642','#737580','#bdbbb4'],tundra:['#443e34','#827461','#b4a786'],
    sand:['#775138','#b38156','#e6bc8a'],north:['#424654','#7c8593','#c7d4de'],south:['#374559','#627384','#b3cadd']
  };
  // 주변 흙에 묻힌 조약돌·돌무더기·얇은 판석과, 길이와 구부러짐이 다른 일곱 풀 무리.
  function smallPatch(c,z,j,tuft){
    var count=[1,3,5,2,8,4,6][j],seed=z.charCodeAt(1)*53+j,tones=stoneTones[z];
    var pal=colors[z],wet=z==='tropic'||z==='rain',cold=z==='north'||z==='south';
    var dry=z==='sand'||z==='tundra',sharp=z==='alpine'||cold;
    c.scale(c.canvas.width/100,c.canvas.height/100);
    for(var i=0;i<count;i++){
      var x=count===1?49:18+63*hash(seed,i),y=57+27*i/count;
      var r=(count===1?27:count<=3?17:11)*(.55+.65*hash(i+54,seed));
      soft(c,x+3,y,r*1.41,r*.52,'#211d19c2');
      if(!tuft){
        var ry=r*(sharp?1.42:dry?.74:1.06)*(j===3?.53:1);
        var cut=(hash(i,seed)*.62-.34)*r;
        c.fillStyle=tones[0];c.beginPath();c.moveTo(x-r,y);
        c.lineTo(x-r*.8,y-ry*.71);c.lineTo(x+cut,y-ry);c.lineTo(x+r*.74,y-ry*.72);
        c.lineTo(x+r,y-ry*.09);c.lineTo(x+cut,y+ry*.16);c.fill();
        c.fillStyle=tones[1];c.beginPath();c.moveTo(x-r,y);c.lineTo(x-r*.8,y-ry*.71);
        c.lineTo(x+cut,y-ry);c.lineTo(x+r*.3,y-ry*.48);c.lineTo(x+cut,y+ry*.16);c.fill();
        c.fillStyle=tones[2];c.beginPath();c.moveTo(x-r*.8,y-ry*.71);c.lineTo(x+cut,y-ry);
        c.lineTo(x+r*.74,y-ry*.72);c.lineTo(x+r*.3,y-ry*.48);c.fill();
      }else{
        var size=(count===1?1:.54+.32*hash(seed,53+i))*(cold?.36:dry?.78:1);
        for(var k=0;k<16;k++){
          var a=k/7.5-1,lean=(j-3)*3+a*(count===1?35:18);
          var h=size*(.45+.55*hash(i*29+k,seed))*(1-a*a*.53)*(wet?56:49);
          var xx=x+lean,yy=y-h;
          brush(c,x+a*6,y,x+lean*.45,y-h*1.14,xx,yy,wet?4:2.5,pal[k%4]);
          if((j===2||j===5)&&k%4===0)ellipse(c,xx,yy,1.7,4,a*.48,pal[4]);
        }
      }
    }
  }
  // 위치와 고도에 맞춰 이미 뽑은 종류를 따른다. 특히 열대와 고산의 바위, 맨바위와 설봉을 구분한다.
  var reliefArt={
    alpine:['spire','twin','serac','twin','slate'],
    temperate:['granite','karst','fold','granite','basalt'],
    tropic:['fold','karst','fold','karst','basalt'],
    sand:['crescent','erg','erg','crescent','erg'],
    north:[null,'glacier',null,'nunatak',null],south:[null,'glacier',null,'nunatak',null]
  };
  var plantArt={
    field:['steppe','oats','meadow','savanna',null],
    tundra:['berry','cotton','lichen',null,'juniper'],
    alpine:['dwarf','saxifrage',null,'lichen',null],
    rain:[null,'cattail','taro','fern','heliconia'],
    sand:['straw','sage',null,null,null]
  };
  // 다섯 갈래 중 두 갈래는 원래 절차 그림을 남긴다. 나머지는 발치를 고정하고 곁봉과 포기의 크기를 달리한다.
  function paintScenery(c,z,j,v,plant){
    var row=(plant?plantArt:reliefArt)[z],art=G.TerrainArt;
    var id=(plant?'plant-':'landform-')+row[j],w=c.canvas.width,h=c.canvas.height;
    var f=fx(),parts=f.scenery[v],height=f.profileHeight[z];
    var ratio=plant?f.plantHeight[j]:height?height[j]:1;
    if(plant){
      c.globalAlpha=f.plantShadow;
      soft(c,w*.51,h*.89,w*.45,h*.11,'#211e10');
      c.globalAlpha=1;
    }
    for(var i=0;i<parts.length;i++){
      var a=parts[i],dh=h*a[2]*ratio;
      var pick=id;
      if(i===0&&parts.length>1&&!plant){
        if(z==='alpine'&&j<4)pick='landform-'+row[(j+v)%3];
        if(z==='sand')pick='landform-'+(row[j]==='erg'?'crescent':'erg');
      }
      art.sprite(c,pick,a[0]*w,plant?(h-dh)*.88:h-dh,w*a[1],dh);
    }
    if(!plant){
      var feather=f.footFade[z==='sand'?'sand':z==='north'||z==='south'?'ice':'stone'];
      var fall=c.createLinearGradient(0,h*feather[0],0,h);
      fall.addColorStop(0,'#000');fall.addColorStop(1,'rgba(0,0,0,'+feather[1]+')');
      c.globalCompositeOperation='destination-in';c.fillStyle=fall;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='source-over';
    }
  }
  // 항해 중에는 암벽 높이와 채색을 몇 줄씩 나눈다. 완성된 그림만 보관한다.
  B.preparePicture=function*(id){
    if(painted.has(id))return painted.get(id);
    var p=id.split('-'),z=p[2],j=+p[3],v=+p[4],plant=p[1]==='herb';
    var area=fx(),w=plant?area.leafPixels:area.rockPixels;
    var small=p[1]==='tuft'||p[1]==='stonelet';
    if(small)w=area.scatter.pixels;
    else if(z==='temperate'||z==='tropic')w=area.cliffs.pixels;
    var drift=!plant&&(z==='sand'||(z==='north'||z==='south')&&j!==3);
    if(drift)w=z==='sand'?area.dunes.pixels:area.drifts.pixels;
    else if(!plant&&(z==='north'||z==='south'))w=area.drifts.pixels;
    // 수치로 그리는 바위와 원화의 크기를 분리한다. 원화는 크게 보아도 능선을 살린다.
    var row=(plant?plantArt:reliefArt)[z];
    // 겹겹이 누운 판암은 같은 기울기가 잇따르지 않도록 나머지 네 모양을 지형별로 깎아 그린다.
    var illustrated=!small&&row&&row[j]&&v<area.scenery.length&&(row[j]!=='slate'||v===0)&&G.TerrainArt&&
      G.TerrainArt.metrics((plant?'plant-':'landform-')+row[j],w);
    // 새 판을 읽기 전에는 기존 돌산을 그린다. 판이 도착하면 지형 캐시와 함께 다시 만든다.
    var summit=!small&&!plant&&z==='alpine'&&G.TerrainArt&&G.TerrainArt.metrics('massif-'+j+'-'+v,w);
    if(summit)w=area.summitPixels;
    else if(illustrated&&!plant)w=Math.max(w,area.stonePixels);
    var c=canvas(w,Math.round(B.metrics(id,w).height));
    if(small)smallPatch(c,z,j,p[1]==='tuft');
    else if(summit){
      var h=c.canvas.height,rise=area.profileHeight.alpine[j];
      G.TerrainArt.sprite(c,'massif-'+j+'-'+v,0,h*(1-rise),w,h*rise);
      // 골에서는 바탕 암반과 이어지되 봉우리의 들쭉날쭉한 윤곽을 남긴다.
      var fade=area.summitFade,foot=c.createLinearGradient(0,h*fade[0],0,h*fade[1]);
      foot.addColorStop(0,'#000');foot.addColorStop(1,'transparent');
      c.globalCompositeOperation='destination-in';c.fillStyle=foot;c.fillRect(0,0,w,h);
      var flank=c.createLinearGradient(0,0,w,0);
      flank.addColorStop(0,'transparent');flank.addColorStop(fade[2],'#000');
      flank.addColorStop(1-fade[2],'#000');flank.addColorStop(1,'transparent');
      c.fillStyle=flank;c.fillRect(0,0,w,h);
    }
    else if(illustrated)paintScenery(c,z,j,v,plant);
    else if(drift)windBed(c,z,j,v);
    else if(!plant&&z==='tundra'&&j===3)pingo(c,v);
    else if(!plant&&z!=='rain'&&z!=='field'&&z!=='tundra')yield* massif(c,z,j,v);
    else{
      var step=0,seed=(j+3)*217+v*31+z.charCodeAt(0);
      function roll(){return hash(seed,step++);}
      c.scale(c.canvas.width/100,c.canvas.height/100);
      if(plant)herb(c,z,j,v,roll);else ground(c,z,j,v,roll);
    }
    if(painted.size>=area.cacheLimit)painted.delete(painted.keys().next().value);
    painted.set(id,c.canvas);
    return c.canvas;
  };
  B.picture=function(id){
    if(painted.has(id))return painted.get(id);
    var steps=B.preparePicture(id),part;
    do{part=steps.next();}while(!part.done);
    return part.value;
  };
  B.clear=function(){painted.clear();edges.clear();};
  B.ready=function(id){return painted.has(id);};
  // 발견물의 옛 지면을 주변과 맞춘다. 명소의 원화 안에서만 음영을 바꿔 포인터 윤곽을 보존한다.
  function siteZone(d){
    var p=G.NatureWeather&&G.NatureWeather.profile(d),k=p&&p.kind;
    if(d.how==='sea'||d.how==='special')return 'sea';
    if(k==='sand'||k==='salt'||k==='duneLagoon')return 'sand';
    var x=d.lon,y=d.lat,t=G.Terrain.sample(x,y);
    if(B.ice(x,y))return y>0?'north':'south';
    if(k==='snow'||k==='winterPeak'||t.elevation>G.Terrain.heightLimits(y).tree)return 'alpine';
    if(t.biome===11)return 'tundra';
    if(k==='spray'||k==='lakeMist'||k==='winterLake'||t.biome===1||t.biome===14)return 'rain';
    return 'field';
  }
  var soil={sea:'#395c6f',rain:'#455941',field:'#737243',sand:'#c4935d',alpine:'#71737a',
    north:'#87abbe',south:'#86a7bf',tundra:'#867655'};
  B.grade=function(c,d){
    if(!G.Terrain.ready)return;
    var z=siteZone(d),f=fx().sites,w=c.canvas.width,h=c.canvas.height;
    var shade=c.createLinearGradient(.38*w,h*.16,.6*w,h);
    shade.addColorStop(0,'#ffffed36');shade.addColorStop(.41,'#eee4d627');
    shade.addColorStop(.72,soil[z]+'ce');shade.addColorStop(1,soil[z]);
    c.save();c.globalCompositeOperation='source-atop';c.globalAlpha=f.veil;
    c.fillStyle=shade;c.fillRect(0,0,w,h);c.restore();
  };
  // 물에 잠긴 경관은 새로운 해안선을 만들지 않고 기존 수면판 안에서 수심과 빛을 나눈다.
  B.water=function(c,view,w,h,phase){
    var site=view.seaSurface,kind=site.kind;
    if(!site.mask||kind==='vortex')return;
    var cold=Math.abs(view.point[1])>fx().frost[0],fresh=kind==='river'||kind==='lake'||kind==='bore';
    var bed=c.createRadialGradient(w*.48,h*.47,0,w*.5,h*.5,w*.48);
    bed.addColorStop(0,cold?'#294e69':fresh?'#0c425c':'#125769');
    bed.addColorStop(.61,cold?'#78acbc':fresh?'#45b4a1':'#46a293');
    bed.addColorStop(1,'rgba(136,180,158,0)');
    c.save();c.globalAlpha=fx().sites.waterTint;c.fillStyle=bed;c.fillRect(0,0,w,h);
    var count=Math.floor(w*.19);
    for(var i=0;i<count;i++){
      var a=hash(i+2,32)*Math.PI*2,x=w*(.5+.39*Math.cos(a)*hash(i,64));
      var y=h*(.5+.38*Math.sin(a)*hash(i,92)),r=w*(.009+.031*hash(i,26));
      var shine=.5+.5*Math.cos(phase*2*Math.PI+a*5);
      c.globalAlpha=fx().sites.waterTint*shine;
      brush(c,x-r,y,x,y+r*.3,x+r,y-r*.2,.45+w*.002,'#e6fff8');
    }
    c.restore();
  };
  // 2.5D 지도에서만 발치를 덧그린다. 넓은 원화도 물길·인접 해안을 벗어나지 않는다.
  B.site=function(target,d,view,x,y,zoom,front){
    if(!d||d.how!=='land'||!view||!view.point||!G.Terrain.ready)return;
    var f=fx().sites,m=view.metrics,gain=smooth(f.start,f.full,m.width);
    if(!gain)return;
    // 눈이 녹고 다시 쌓여도 똑같은 발치가 남도록 앞뒤를 따로 한 번씩만 그린다.
    var z=view.volcano?'alpine':siteZone(d),world=m.width/zoom;
    var key=[d.id,z,front,world.toFixed(5)].join('/'),image=edges.get(key);
    if(!image){
      var w=f.pixels,edge=document.createElement('canvas');
      edge.width=w*1.5;edge.height=w*.75;
      var c=edge.getContext('2d');
      paintEdge(c,d,view,z,w,world,front,f);
      if(edges.size>=f.limit)edges.delete(edges.keys().next().value);
      image=c.canvas;edges.set(key,image);
    }
    target.save();target.globalAlpha*=gain;
    target.drawImage(image,x+m.left-m.width*.25,y+m.top+m.height*f.foot-m.width*.625,m.width*1.5,m.width*.75);
    target.restore();
  };
  function paintEdge(c,d,view,z,w,world,front,f){
    var lon=view.point[0],lat=view.point[1],m=view.metrics;
    var left=w*.25,base=w*.625,zoom=w/world;
    var x=left-m.left*w/m.width,y=base-(m.top+m.height*f.foot)*w/m.width;
    var seed=0;
    for(var j=0;j<d.id.length;j++)seed=(seed*37+d.id.charCodeAt(j))|0;
    var mountain=z==='alpine'||z==='sand'||z==='south'||z==='north';
    for(var i=0;i<(front?8:5);i++){
      var u=(i+hash(seed,i)*.76)/(front?8:5),edge=Math.abs(u-.5)*2;
      if(!front&&edge<.48)continue;
      var width=w*(front?.09+.15*hash(seed+2,i):.25+edge*.15);
      var cx=left+w*(.07+.86*u),cy=base-w*(front?.02:.10)*hash(seed+7,i);
      var bx=lon+(cx-x)/zoom,by=lat+(y-cy)/zoom;
      if(G.Geo.sdf(bx,by)/G.Geo.TEX_PER_DEG<width/zoom||G.Terrain.isLake(bx,by))continue;
      var herb=front&&!mountain&&hash(seed+8,i)<.67;
      var family=Math.floor(hash(seed+4,i)*5);
      if(z==='rain')family=2+family%3;
      if(z==='alpine'&&(front||view.volcano))family=4;
      var im=B.picture(B.id(z,herb,family,Math.floor(hash(seed+1,i)*5)));
      var h=width*im.height/im.width;
      c.globalAlpha=f.shadow;
      soft(c,cx,cy-h*.16,width*.69,h*.46,'#101c26');
      c.globalAlpha=front?.74:.69;
      c.drawImage(im,cx-width*.5,cy-h,width,h);
    }
  }
})(window.G=window.G||{});
