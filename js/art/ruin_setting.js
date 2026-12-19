/* 탐험 중 발견한 건축물의 터, 드러난 돌과 수풀. 원래 발견 좌표와 이동 목적지는 바꾸지 않는다. */
(function(G){
  'use strict';
  var S=G.RuinSetting={},cache=new Map(),banks=new WeakMap();
  function fx(){return G.FX.ruinSetting;}
  function list(names){return new Set(names.split(' '));}
  // 다리, 수문, 섬 위의 건물은 물을 가로질러야 하므로 발치를 움직이지 않는다.
  var overWater=list('qeswachaka anjiqiao ds_678 ds_329 marib lelu nanmadol tanahlot montstmichel biskupin');
  var bare=list('nazca serpentmound shamanrock reykholt roopkund coavalley tanum camonica sikachi bangudae cuevamanos pedrainga seobul tamgaly gwiongwion laasgeel twyfelfontein swimmerscave');
  var red=list('petra edom hegra shabwa mesaverde pueblo ds_083');
  var hills=list('machupicchu kuelap choquequirao pisac ollantaytambo rila sigiriya sumela seokguram ds_690 wudang');
  var fields=list('stonehenge carnac alesstenar almendres callanish');
  var dry=list('persepolis ds_308 luxor thebes pyramid giza sphinx kings abusimbel');
  var large=list('angkor machupicchu giza chichen borobudur tikal petra seokguram');
  var groves=[
    ['beech oak reg-4 birch','bank-fern plant-berry bank-moss'],
    ['reg-3 palm tropical kapok','detail-fern-amazon plant-heliconia detail-broadleaf-amazon'],
    ['umbrella reg-1','plant-steppe plant-straw detail-grass-plume'],
    ['','bank-gravel plant-sage'],
    ['','bank-shingle plant-straw'],
    ['reg-6','plant-lichen bank-granite plant-steppe'],
    ['cliff pine reg-0 cedar','plant-fern bank-moss bank-granite'],
    ['','bank-slate bank-snow bank-granite']
  ].map(function(pair){return pair.map(function(s){return s?s.split(' '):[];});});
  var tones=['#536431','#304623','#97844a','#c79859','#914729','#696957','#455537','#8e9ba6'];
  function context(w,h){
    var cv=document.createElement('canvas');
    cv.width=Math.ceil(w);cv.height=Math.ceil(h);
    return cv.getContext('2d');
  }
  function rowFor(d,p){
    var t=G.Terrain.sample(p[0],p[1]),b=t.biome,h=t.elevation,f=fx();
    if(red.has(d.id))return 4;
    if(dry.has(d.id)||b===13)return 3;
    if(fields.has(d.id))return 2;
    if(h>G.Terrain.heightLimits(p[1]).snow||G.Terrain.snowCover(p[0],p[1],b)>f.snow)return 7;
    if(h>f.high||b===10||b===11)return 5;
    if(hills.has(d.id)||h>f.hill)return 6;
    if(b===1||b===2||b===3||b===14||!b&&Math.abs(p[1])<24)return 1;
    if(b>=7&&b<=9||b===12)return 2;
    return 0;
  }
  S.applies=function(d){
    return d.how==='land'&&d.cat==='ruin'&&d.id!=='greatwall'&&!bare.has(d.id)&&
      !!(G.RUIN_MODELS&&G.RUIN_MODELS[d.id]||G.RUIN_ADDITIONS&&G.RUIN_ADDITIONS[d.id]);
  };
  S.reach=function(){
    var f=fx();return f.bank.step*f.bank.rings+f.width[2]*(1+f.margin);
  };
  function dryAt(x,y){
    return G.Terrain.isLake(x,y)?-1:G.Geo.sdf(x,y)/G.Geo.TEX_PER_DEG;
  }
  // 땅 위의 원래 위치에서 출발해, 기단을 받칠 수 있는 가장 가까운 둑을 한 번만 찾는다.
  function bank(d,p,width){
    var known=banks.get(d);
    if(known)return known;
    var f=fx().bank,best=dryAt(p[0],p[1]),point=p,need=f.radius*width;
    if(!overWater.has(d.id)){
      for(var i=1;i<=f.rings&&best<need;i++){
        for(var j=0;j<f.directions;j++){
          var a=j*2*Math.PI/f.directions;
          var x=G.Geo.wrapLon(p[0]+Math.cos(a)*i*f.step),y=p[1]+Math.sin(a)*i*f.step;
          var gap=dryAt(x,y);
          if(gap>best){point=[x,y];best=gap;}
        }
      }
    }
    var result={dx:G.Geo.wrapLon(point[0]-p[0]),dy:G.Terrain.project(p[0],p[1])[1]-G.Terrain.project(point[0],point[1])[1]};
    banks.set(d,result);return result;
  }
  S.metrics=function(d,r,m,z){
    if(!G.Terrain||!G.Terrain.ready||!G.TerrainArt||!G.TERRAIN_ART||!G.TERRAIN_ART.sprites['ruin-ground-0-0'])return m;
    var f=fx(),gain=G.U.smooth(f.far,f.near,z),span=f.width[r[7]],p=G.DiscoveryIcon.position(d);
    var w=Math.max(m.width,z*span),fit=bank(d,p,span),dx=fit.dx*gain*z,dy=fit.dy*gain*z;
    var detail=large.has(d.id)&&G.TerrainArt.metrics('ruin-detail-'+d.id,w);
    var h=detail?detail.height:w*r[4]/r[3];
    var left=(detail?-w*.5:-w*r[5])+dx,top=dy-(detail?h-w*.21:w*r[6]);
    return {left:left,right:left+w,top:top,base:top+h,width:w,height:h,radius:Math.max(w,h)*.46,
      site:{dx:dx,dy:dy,detail:!!detail,gain:gain,point:p}};
  };
  function wash(c,x,y,w,h,ink,alpha){
    c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha=alpha;
    var fill=c.createRadialGradient(0,0,0,0,0,1);
    fill.addColorStop(0,ink);fill.addColorStop(.55,ink+'a0');fill.addColorStop(1,ink+'00');
    c.fillStyle=fill;c.fillRect(-1,-1,2,2);c.restore();
  }
  function sprite(c,id,x,y,w,h,alpha,foot){
    c.globalAlpha=alpha;
    G.TerrainArt.sprite(c,id,x-w*.5,y-h*foot,w,h);
    c.globalAlpha=1;
  }
  function bed(c,p,rand){
    var row=p.row,steep=row>=5,desert=row===3,redRock=row===4;
    var f=fx(),size=f.ground[row],b=p.b,ground='ruin-ground-'+row+'-';
    if(p.bridge)return;
    wash(c,.5,b,size*.63,steep?.49:.35,tones[row],f.wash);
    var side=rand()>.5?1:-1;
    if(steep||redRock){
      // 산등성이를 따라 큰 바위는 뒤에, 끊어진 짧은 사면은 앞에 붙인다.
      sprite(c,ground+4,.5+side*.34,b-.04,.85,.90,.92,.66);
      sprite(c,ground+5,.5-side*.39,b+.06,.68,.54,.86,.65);
    }
    sprite(c,ground+Math.floor(rand()*4),.5,b+.035,size,steep?1.49:desert?.92:1.14,steep?.92:desert?.70:.76,steep?.45:.49);
    // 비탈의 모서리만 흐린다. 그 위에 얹는 풀과 길, 접촉 그림자는 또렷하게 남긴다.
    var rim=steep?f.rim:f.terrace;
    c.save();c.translate(.5,b);c.scale(1,.74);
    var edge=c.createRadialGradient(0,0,rim[0],0,0,rim[1]);
    edge.addColorStop(0,'#000');edge.addColorStop(1,'transparent');
    c.globalCompositeOperation='destination-in';c.fillStyle=edge;c.fillRect(-2,-2,4,4);c.restore();
    // 제단과 지상화의 둘레는 비우고 문이 있는 건물에만 짧고 닳은 길을 잇는다.
    if(!p.door)return;
    var path=f.path,start=p.door[0],end=p.door[1],turn=rand()-.5;
    for(var i=0;i<path.steps;i++){
      var t=i/path.steps,x=start+turn*t*t+.041*Math.sin(t*6),y=end+t*path.length;
      wash(c,x,y,path.width*(1+rand()*.4),.037,desert?'#f2cb91':'#c19f6b',path.opacity*(1-t));
      if(i%3===0)wash(c,x+path.width*.7,y,.013,.009,'#493629',.42*(1-t));
    }
  }
  function pick(arr,rand){return arr[Math.floor(rand()*arr.length)];}
  function plantId(p,tall,rand){
    var choices=groves[p.row][tall?0:1],key=pick(choices,rand);
    if(tall){
      if(p.row===0&&p.east)key=pick(['pine','reg-0','cedar'],rand);
      if(p.row===2&&p.savanna)return 'tree-flat-'+Math.floor(rand()*8);
      return 'tree-'+key+'-'+Math.floor(rand()*(key==='cliff'?8:key.indexOf('reg-')===0?4:2));
    }
    return key==='detail-grass-plume'?key+'-'+Math.floor(rand()*8):key;
  }
  // 기단 앞의 돌과 이끼는 조감도에서 튀어나온 모서리를 따라 놓는다.
  function rubble(p,c,rand){
    if(p.bridge)return;
    var f=fx(),rock=p.row===3?'bank-gravel':p.row===7?'bank-snow':p.row===4?'bank-shingle':p.row===5?'bank-granite':'bank-moss';
    var base=p.ratio-p.b;
    for(var i=0;i<9;i++){
      var x=.06+i*.11+(rand()-.5)*.09;
      if(p.door&&Math.abs(x-p.door[0])<.10)continue;
      var w=f.rock[0]+rand()*(f.rock[1]-f.rock[0]);
      var v=p.b+base*(p.detail?1-Math.abs(x-.56)*2.41:.61)+(rand()-.43)*.052;
      if(i%3===0||p.field)w*=.64;
      var type=i%2===0||p.row===4||p.row>=5?rock:plantId(p,false,rand);
      wash(c,x,v,w*.56,w*.14,'#282013',.34);
      sprite(c,type,x,v+w*.12,w,w*.50,.88,f.foot);
    }
  }
  function plants(p,back,front,rand){
    var f=fx(),kind=p.row,woods=f.groves[kind],shrubs=kind===3||kind===4?4:10;
    var spots=[],side=rand()>.5?1:-1;
    if(p.bridge||p.field||p.height>f.wood)woods=0;
    for(var i=0;i<woods+shrubs;i++){
      var tall=i<woods,sign=i%2?side:-side;
      var x=.5+sign*(.39+rand()*.34),y=p.b+(tall?-.29+.39*rand():-.10+.29*rand());
      if(i>=woods&&i%3===0){x=.07+.86*rand();y=p.b+.04+rand()*.13;}
      if(p.door&&Math.abs(x-p.door[0])<.14&&y>=p.b-.04)continue;
      var count=tall?3:2;
      for(var j=0;j<count;j++){
        var u=x+(rand()-.5)*.15,v=y+(rand()-.5)*.066,isTree=tall&&!j;
        var range=isTree?f.tree:f.low;
        var w=Math.min(isTree?.39:.22,(range[0]+rand()*(range[1]-range[0]))/p.world);
        var h=w*(isTree?(kind===1?1.07:1.22):.71);
        if(isTree&&Math.abs(u-.5)<f.edge)continue;
        if(!p.inland&&dryAt(p.west+u*p.world,p.north-v*p.world)<w*p.world*.35+f.bank.lip)continue;
        var id=plantId(p,isTree,rand);
        spots.push({id:id,x:u,y:v,w:w,h:h,tall:isTree});
      }
    }
    spots.sort(function(a,b){return a.y-b.y;}).forEach(function(s){
      var c=s.y>p.b-.025?front:back;
      wash(c,s.x+s.w*.14,s.y,s.w*.64,s.h*.17,'#182217',s.tall?.55:.32);
      sprite(c,s.id,s.x,s.y,s.w,s.h,s.tall?1:.92,f.foot);
    });
  }
  // 바다와 하천에 겹치는 흙·나무는 지우고, 기단 주변의 바깥쪽 결을 실제 땅으로 풀어 준다.
  function mask(p){
    var f=fx(),a=f.bank,n=a.grid,c=context(p.w*n,p.h*n),w=c.canvas.width,h=c.canvas.height;
    var img=c.createImageData(w,h),lip=Math.max(a.lip,p.world*1.65/n);
    for(var j=0;j<h;j++)for(var i=0;i<w;i++){
      var x=(i+.5)*p.w/w-f.margin,y=(j+.5)*p.h/h-f.above;
      var d=Math.hypot(x-.5,(y-p.b)*1.52);
      var grade=1-G.U.smooth(.57,1.02,d+.08*(G.Geo.vnoise(i*.3,j*.3)-.5));
      if(!p.inland&&grade){
        var gap=dryAt(G.Geo.wrapLon(p.west+x*p.world),p.north-y*p.world);
        grade*=G.U.smooth(lip,lip+a.edge,gap);
      }
      img.data[(j*w+i)*4+3]=Math.round(255*grade);
    }
    c.putImageData(img,0,0);
    return c.canvas;
  }
  function body(p,r,im){
    var f=fx(),size=f.pixels,c=context(size,size*p.ratio),h=c.canvas.height;
    if(p.detail)G.TerrainArt.sprite(c,'ruin-detail-'+p.id,0,0,size,h);
    else c.drawImage(im,r[1],r[2],r[3],r[4],0,0,size,h);
    // 바닥에 가까운 돌에만 흙빛이 반사된다. 가장 아래의 잘린 선은 가볍게 흐린다.
    var tint=c.createLinearGradient(0,h*.51,0,h);
    tint.addColorStop(0,tones[p.row]+'00');tint.addColorStop(1,tones[p.row]);
    c.globalCompositeOperation='source-atop';c.globalAlpha=f.reflected;
    c.fillStyle=tint;c.fillRect(0,0,size,h);
    var fade=c.createLinearGradient(0,h*.89,0,h);
    fade.addColorStop(0,'#000');fade.addColorStop(1,'rgba(0,0,0,.36)');
    c.globalAlpha=1;c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,0,size,h);
    return c.canvas;
  }
  function shadows(p,c){
    var f=fx(),sil=context(p.core.width,p.core.height);
    sil.filter='blur('+f.softness*p.core.width+'px)';sil.drawImage(p.core,0,0);sil.filter='none';
    sil.globalCompositeOperation='source-in';sil.fillStyle='#171c17';sil.fillRect(0,0,sil.canvas.width,sil.canvas.height);
    // 같은 건물 윤곽을 햇빛 반대쪽으로 눕힌 그림자와 바로 아래 좁은 그늘로 나눈다.
    c.save();c.translate(.055,p.b-.04);c.transform(1,.027,-.31,-.11,0,0);
    c.globalAlpha=f.shade;c.drawImage(sil.canvas,0,-p.b,1,p.ratio);c.restore();
    c.save();c.globalAlpha=f.contact;c.drawImage(sil.canvas,.013,.017,1,p.ratio);c.restore();
    wash(c,.51,p.b,.54,.142,'#1a1c13',f.contact);
  }
  // 3D 모형의 입구와 선돌처럼 원래 비워 두어야 하는 마당을 구분한다.
  var doors={angkor:[.27,.79],machupicchu:[.38,.86],seokguram:[.25,.68],petra:[.44,.83],
    chichen:[.30,.88],tikal:[.34,1.01],borobudur:[.32,.53],persepolis:[.36,.70],
    mycenae:[.52,.62],bulguksa:[.49,.66],tajmahal:[.50,.78],himeji:[.47,.75],ishtar:[.45,.82]};
  function make(d,m,im,r,z,row){
    var f=fx(),site=m.site,point=site.point,seed=0,step=0;
    for(var i=0;i<d.id.length;i++)seed=(Math.imul(31,seed)+d.id.charCodeAt(i))|0;
    function rand(){return G.Geo.hash2(seed,++step);}
    var ratio=m.height/m.width,world=m.width/z;
    var west=point[0]+m.left/z,north=G.Terrain.project(point[0],point[1])[1]-m.top/z;
    var b=ratio-(r[8]==='blender'?Math.min(.18,ratio*.22):.066);
    var p={id:d.id,w:1+2*f.margin,h:ratio+f.above+f.below,world:world,west:west,north:north,gain:site.gain,
      ratio:ratio,b:b,row:row,field:fields.has(d.id),bridge:overWater.has(d.id),door:doors[d.id],
      east:point[0]>99&&point[0]<150,savanna:G.Terrain.species(point[0],point[1]).form==='acacia',
      detail:site.detail,im:im,height:G.Terrain.sample(point[0],point[1]).elevation};
    p.inland=dryAt(west+.5*world,north-b*world)>world*1.8;
    var n=f.pixels,back=context(n*p.w,n*p.h),front=context(n*p.w,n*p.h);
    [back,front].forEach(function(c){c.scale(n,n);c.translate(f.margin,f.above);});
    p.core=body(p,r,im);
    bed(back,p,rand);
    shadows(p,back);
    plants(p,back,front,rand);
    rubble(p,front,rand);
    var edge=mask(p);
    [back,front].forEach(function(c){
      c.globalCompositeOperation='destination-in';c.drawImage(edge,-f.margin,-f.above,p.w,p.h);
    });
    p.back=back.canvas;p.front=front.canvas;
    cache.delete(d.id);
    if(cache.size>=f.cache)cache.delete(cache.keys().next().value);
    cache.set(d.id,p);
    return p;
  }
  S.clear=function(){cache.clear();banks=new WeakMap();};
  S.draw=function(ctx,d,r,im,m,x,y,opts){
    var f=fx(),s=m.site,w=m.width,h=m.height,l=x+m.left,t=y+m.top,z=opts.zoom;
    if(!s.gain){
      if(s.detail)G.TerrainArt.sprite(ctx,'ruin-detail-'+d.id,l,t,w,h);
      else ctx.drawImage(im,r[1],r[2],r[3],r[4],l,t,w,h);
      return;
    }
    var p=cache.get(d.id),row=rowFor(d,s.point);
    // 배율을 바꾸는 동안은 가까운 크기의 그림을 쓴다. 멈춘 자리에서 물가 경계를 다시 맞춘다.
    var tolerance=opts.zooming?f.zoomReuse:1e-6;
    if(!p||p.im!==im||p.row!==row||p.detail!==s.detail||Math.abs(w/z/p.world-1)>tolerance||
       (s.dx||s.dy)&&Math.abs(p.gain-s.gain)>tolerance)
      p=make(d,m,im,r,z,row);
    var rect=[l-w*f.margin,t-w*f.above,p.w*w,p.h*w],foot=t+p.b*w;
    G.TerrainArt.withForeground(ctx,rect,foot,function(c){
      c.save();
      var alpha=c.globalAlpha;
      c.globalAlpha=alpha*s.gain;c.drawImage(p.back,rect[0],rect[1],rect[2],rect[3]);
      c.globalAlpha=alpha;c.drawImage(p.core,l,t,w,h);
      c.globalAlpha=alpha*s.gain;c.drawImage(p.front,rect[0],rect[1],rect[2],rect[3]);
      c.restore();
    },foot,'ruin:'+d.id,[t,h,f.foliage]);
  };
})(window.G=window.G||{});
