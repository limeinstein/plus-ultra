/* 발견한 명소를 둘러싼 비탈·수풀과 폭포 아래의 물길. 지도 지형과 발견 판정은 그대로 둔다. */
(function(G){
  'use strict';
  var S=G.NatureSetting={},groups=Object.create(null),cache=new Map();
  var tau=2*Math.PI;
  function fx(){return G.FX.natureSetting;}
  function canvas(w,h){
    var cv=document.createElement('canvas');
    cv.width=Math.ceil(w);cv.height=Math.ceil(h);
    return cv.getContext('2d');
  }
  Object.keys(G.LANDSCAPE_HABITATS).forEach(function(name){
    var h=G.LANDSCAPE_HABITATS[name];
    var group={name:name,slope:h.slope,soil:h.soil,trees:h.trees?h.trees.split(' '):[],low:h.low.split(' ')};
    h.sites.split(' ').forEach(function(id){groups[id]=group;});
  });
  // 해변과 활화산은 바닷물과 맞물리는 전용 그림을 쓴다.
  S.group=function(d){return d.how==='land'&&groups[d.id];};
  S.clear=function(){cache.clear();};
  function wash(c,x,y,w,h,ink,opacity){
    c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha=opacity;
    var g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,ink);g.addColorStop(.54,ink+'9c');g.addColorStop(1,ink+'00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  // 지형 높이가 반영된 화면 좌표에서 물가를 다시 찾는다. 나무 꼭대기와 바위 그림자에도 같은 경계를 쓴다.
  function landMask(p){
    var f=fx(),g=G.Geo,n=f.terrainGrid,mask=canvas(p.w*n,p.h*n),w=mask.canvas.width,h=mask.canvas.height;
    var field=mask.createImageData(w,h),dist=g.TEX_PER_DEG,span=p.world;
    var step=Math.max(p.w/w,p.h/h)*span,lip=Math.max(f.bank,step*1.8),min=lip+f.feather;
    // 원화 캔버스 끝의 희미한 가로·세로 줄도 화면에 남지 않게 한다.
    for(var j=1;j<h-1;j++){
      var y=p.north-((j+.5)*p.h/h-f.above)*span;
      for(var i=1;i<w-1;i++){
        var x=g.wrapLon(p.west+((i+.5)*p.w/w-f.margin)*span);
        var s=g.sdf(x,y)/dist;
        if(s<=lip||G.Terrain.isLake(x,y))continue;
        var edge=Math.min(j,i,h-1-j,w-1-i);
        field.data[(j*w+i)*4+3]=255*G.U.smooth(lip,min,s)*G.U.smooth(0,n*f.cover.edgeFade,edge);
      }
    }
    mask.putImageData(field,0,0);return mask.canvas;
  }
  // 절벽의 고유한 윤곽은 남기고 흙과 맞닿는 낮은 자리에만 섞이는 폭을 넓힌다.
  function weathered(p,c){
    var f=fx(),mask=canvas(136,Math.ceil(136*p.ratio)),w=mask.canvas.width,h=mask.canvas.height;
    var shape=mask.createImageData(w,h),broad=p.flat,seed=p.seed%41;
    var dry=p.group.slope===4,rock=p.group.slope===3;
    for(var y=0;y<h;y++)for(var x=0;x<w;x++){
      var u=(x+.5)/w,v=(y+.5)/h;
      var n=G.Geo.vnoise(u*8+seed,v*6)*.58+G.Geo.vnoise(u*24,v*34+seed)*.28+G.Geo.vnoise(u*81+seed,v*86)*.14-.5;
      var side=Math.min(u,1-u),width=f.edge*(dry?1.81:broad?1.35:.38+v*1.14);
      var a=G.U.smooth(.002,width,side*(1+n*1.37));
      var toe=broad?.63:rock?.69:f.foot;
      var dist=p.pool?Math.abs(u-p.pool[0])/p.pool[2]:1;
      if(dist<.63)toe+=(.83-toe)*(1-G.U.smooth(.18,.63,dist));
      a*=1-G.U.smooth(toe,.998,v+n*.23*Math.min(1,7*(1-v)));
      if(broad)a*=G.U.smooth(0,dry?.28:.24,v*(1+n));
      shape.data[(y*w+x)*4+3]=a*255;
    }
    mask.putImageData(shape,0,0);c.globalCompositeOperation='destination-in';
    c.drawImage(mask.canvas,0,0,c.canvas.width,c.canvas.height);
    // 바위 아래는 해당 지역의 흙빛을 받아 조금씩 어두워진다.
    var tone=c.createLinearGradient(0,c.canvas.height*.46,0,c.canvas.height);
    tone.addColorStop(0,p.group.soil+'00');tone.addColorStop(1,p.group.soil);
    c.globalCompositeOperation='source-atop';c.globalAlpha=f.cover.light;
    c.fillStyle=tone;c.fillRect(0,0,c.canvas.width,c.canvas.height);
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
  }
  function stamp(c,id,x,y,w,h,alpha,foot){
    c.globalAlpha=alpha;
    G.TerrainArt.sprite(c,id,x-w*.5,y-h*foot,w,h);
    c.globalAlpha=1;
  }
  // 바닥의 밝은 모래·마른 흙과 젖은 응달을 능선의 방향에 맞춰 가늘게 풀어 놓는다.
  function soil(p){
    var g=p.group,seed=p.seed%73,sand=g.slope===4;
    var bed=canvas(168,90),w=bed.canvas.width,h=bed.canvas.height,pix=bed.createImageData(w,h);
    var ink=parseInt(g.soil.slice(1),16),red=ink>>16,green=ink>>8&255,blue=ink&255;
    for(var j=0;j<h;j++)for(var i=0;i<w;i++){
      var x=(i+.5)/w*2-1,y=(j+.5)/h*2-1;
      var grain=G.Geo.vnoise(x*61+seed,y*51),ridge=G.Geo.vnoise(x*6+seed,y*9+1);
      var cut=G.Geo.vnoise(x*3+seed,y*4)+.40*ridge+.22*grain-.81;
      var v=y+p.tilt*x*.72+cut*.27,d=Math.hypot(x,v*(sand?1.24:1.49));
      var weight=1-G.U.smooth(.34,.92,d+cut*.31),light=grain*23+ridge*16-19;
      if(sand)light+=Math.sin(x*48+y*93+cut*5)*5;
      var k=(j*w+i)*4;
      pix.data[k]=red+light;pix.data[k+1]=green+light;pix.data[k+2]=blue+light*.72;
      pix.data[k+3]=255*weight*(.34+cut*.35);
    }
    bed.putImageData(pix,0,0);
    return bed.canvas;
  }
  function ground(p,c){
    if(!p.bed)p.bed=soil(p);
    c.drawImage(p.bed,-.71,p.base-.68,2.42,1.12);
    if(!p.core||p.flat)return;
    // 원화의 투명 윤곽을 남동쪽으로 짧게 눕혀 봉우리별 그늘을 만든다.
    var shade=canvas(164,Math.ceil(164*p.ratio)),sh=shade.canvas.height;
    shade.filter='blur(3px)';shade.drawImage(p.core,0,0,164,sh);shade.filter='none';
    shade.globalCompositeOperation='source-in';shade.fillStyle='#17201a';shade.fillRect(0,0,164,sh);
    c.save();c.translate(.083,p.base+.042);c.transform(1,-.025,-.20,.24,0,0);
    c.globalAlpha=fx().shade;c.drawImage(shade.canvas,0,-p.base,1,p.ratio);c.restore();
  }
  function slopes(p,c,random){
    var g=p.group,s=g.slope,b=p.base,k=p.flat?.53:Math.min(1,p.ratio*1.13);
    ground(p,c);
    var rows=G.LANDSCAPE_SPURS[p.id];
    if(!rows){
      rows=[];
      // 한쪽에 주능선을 두고 반대편은 짧은 곁가지로 마무리한다.
      var sign=p.tilt>0?1:-1,n=s===4?5:3;
      for(var i=0;i<n;i++){
        var dir=(i%2?1:-1)*sign,reach=.34+.12*random()+.14*(i>>1);
        var h=(i===0?.73:i===1?.46:.33)*k*(.79+.37*random());
        var w=(.66+random()*.4)*(i===1?.81:1);
        var dy=-.04-random()*.12+reach*dir*p.tilt*.45;
        if(s===4){h=(.22+random()*.25);dy=dir*reach*p.tilt*.41-random()*.21;}
        if(s===6)h*=.48;
        rows.push([.5+dir*reach,dy,w,h,s]);
      }
    }
    rows.forEach(function(row,i){
      var v=Math.floor(random()*8),x=row[0],y=b+row[1],w=row[2],h=row[3];
      var density=s===6?.33:s===4?.64:g.name==='snow'?.67:.88;
      stamp(c,'slope-'+row[4]+'-'+v,x,y,w,h,density,.71);
      if((g.name==='karst'||g.name==='granite')&&i!==1&&!p.pool){
        var j=g.name==='granite'?0:1;
        stamp(c,'ridge-'+j+'-'+v%4,x,y+.04,w*(.40+random()*.28),h*(.66+random()*.55),.91,.78);
      }
    });
    if(s===4){
      // 여러 갈래로 갈라진 사구의 긴 끝은 모래결과 나란히 간다.
      c.save();c.translate(.49,b-.14);c.rotate(p.tilt*.37);
      for(var k=0;k<28;k++){
        var line=random()-.5,x=random()*1.60-.80;
        wash(c,x,line*.40+Math.sin(x*6)*.038,.13+random()*.28,.009+random()*.026,k%2?'#ffdda0':'#774525',.14);
      }
      c.restore();
    }
  }
  function species(names,random,tall){
    var id=names[Math.floor(random()*names.length)];
    if(tall){
      var n=id==='cliff'||id==='flat'?8:id.indexOf('reg-')===0?4:2;
      return 'tree-'+id+'-'+Math.floor(random()*n);
    }
    if(id==='detail-grass-plume'||id==='shelf')return id+'-'+Math.floor(random()*8);
    if(id==='detail-grass-savanna')return id+'-'+Math.floor(random()*4);
    return id;
  }
  function besideFlow(p,x,y,gap){
    if(!p.flow)return false;
    for(var i=0;i<p.flow.length;i+=2){
      var a=p.flow[i];
      if(Math.abs(a[0]-x)<gap&&Math.abs(a[1]-y)<gap)return true;
    }
    return false;
  }
  // 수관의 크기는 지도의 다른 나무와 같은 거리 단위를 쓴다. 큰 나무 옆으로 어린나무와 풀이 모인다.
  function fringe(p,c,random,front){
    var g=p.group,f=fx().cover,b=p.base,trees=g.trees;
    var prairie=g.name==='savanna',desert=g.slope===4,stone=!trees.length;
    var clusters=desert?2:stone?f.density[2]:front?f.density[1]:f.density[0];
    var plants=[],woods=[],span=Math.min(.33,f.tree/p.world),small=Math.min(.17,f.low/p.world);
    // 폭포 위의 수림은 낙차를 따라 굽는다. 한가운데 물이 떨어지는 부분은 본체가 덮는다.
    var crest=!front&&p.pool&&trees.length&&!prairie;
    if(crest)clusters+=f.crest.length;
    for(var j=0;j<clusters;j++){
      var side=j%2?1:-1;
      var u=.5+side*(.34+random()*.52),v=b+(front?.18*random()-.03:-.04-.44*random())+.15*p.tilt*side;
      if(front&&j%3===1){u=.15+.70*random();v=b+.012+random()*.078;}
      var rear=crest&&j<f.crest.length;
      if(rear){u=f.crest[j][0]+(random()-.5)*.09;v=f.crest[j][1]*p.ratio+random()*.071;}
      var thick=rear||!stone&&Math.abs(u-.5)>.34&&random()<(prairie?.19:front?.53:.94);
      var size=stone?2:Math.floor(f.grove[0]+random()*(f.grove[1]-f.grove[0]));
      if(prairie)size+=3;
      if(desert||g.slope===6)size=2;
      var parent=rear?.78+random()*.37:.66+random()*.59;
      for(var k=0;k<size;k++){
        var angle=k*2.4+j,drift=Math.sqrt(k/size)*f.spread;
        var x=u+Math.cos(angle)*drift,y=v+Math.sin(angle)*drift*.58;
        var tall=thick&&k<(prairie?1:front?2:4);
        if(!rear&&tall&&Math.abs(x-.5)<.34)tall=false;
        var w=tall?span*parent*(k?.51+random()*.43:1):small*(.43+random()*.64);
        if(stone)w*=g.name==='snow'?.49:.77;
        if(g.name==='snow'&&k>0)continue;
        if(p.pool&&front&&Math.abs(x-p.pool[0])<p.pool[2]*.60+w*.47)continue;
        if(besideFlow(p,x,y,.055+w*.28))continue;
        if(tall&&woods.some(function(t){return Math.hypot(x-t.x,y-t.y)<Math.min(w,t.w)*f.treeGap;}))continue;
        var id=species(tall?trees:g.low,random,tall);
        var h=w*(tall?(prairie?.83:g.name==='conifer'?1.32:1.12):id.indexOf('shelf')===0?.49:prairie?.60:.74);
        // 물가에 걸려 밑동만 사라지는 나무는 처음부터 심지 않는다.
        if(tall){
          var lon=p.west+x*p.world,lat=p.north-y*p.world;
          if(G.Geo.sdf(lon,lat)/G.Geo.TEX_PER_DEG<fx().bank+w*p.world*.38||G.Terrain.isLake(lon,lat))continue;
          woods.push({x:x,y:y,w:w});
        }
        plants.push({id:id,x:x,y:y,w:w,h:h,tall:tall});
      }
    }
    plants.sort(function(a,b){return a.y-b.y;}).forEach(function(a){
      wash(c,a.x+a.w*.13,a.y,a.w*.56,a.h*.16,'#18211a',a.tall?f.shadow:.25);
      if(a.tall)wash(c,a.x+.04,a.y-.031,a.w*.75,a.h*.4,g.soil,.35);
      stamp(c,a.id,a.x,a.y,a.w,a.h,a.tall?.99:.87,.91);
    });
  }
  // 초원은 작은 풍경판의 지평선을 지운 뒤 탐험 지도와 같은 크기의 아카시아·둥근 바위·풀로 다시 세운다.
  function plain(c,random,b){
    for(var i=0;i<8;i++){
      var x=.09+random()*.82,y=b-.10-random()*.33;
      stamp(c,'slope-5-'+i,x,y,.75,.36,.76,.67);
    }
    stamp(c,'kopje-3',.45,b-.082,.85,.62,1,.88);
    stamp(c,'kopje-6',.68,b-.13,.41,.30,1,.88);
    [[.73,.35,.28,5],[.39,.218,.68,1],[.67,.09,.36,4]].forEach(function(a){
      wash(c,a[0]+.04,b-a[1],a[2]*.62,.068,'#312718',.63);
      stamp(c,'tree-flat-'+a[3],a[0],b-a[1],a[2],a[2]*.89,1,.93);
    });
    for(var j=0;j<21;j++)stamp(c,'detail-grass-plume-'+j%8,random(),b-random()*.15,.17,.094,.93,.89);
  }
  // 폭포 바로 아래에서는 물이 넓게 돌고, 소를 빠져나간 뒤 돌이 튀어나온 곳에서 좁아진다.
  function channel(p){
    var pool=p.pool,f=fx().water,g=G.Geo,px=pool[0],py=pool[1]*p.ratio;
    p.flow=[];p.boulders=[];
    p.breadth=f.width*(f.widthScale[p.id]||1);
    if(pool.length<4)return;
    for(var j=0;j<=34;j++){
      var k=j/32,dx=pool[3]*k/p.world,dy=pool[4]*k/p.world;
      var x=p.west+(px+dx)*p.world,y=p.north-(py+dy)*p.world;
      if(g.baseSdf(x,y)<=0)return;
      if(g.sdf(x,y)>0&&!G.Terrain.isLake(x,y))continue;
      var reach=Math.hypot(dx,dy),len=f.samples;
      if(reach<p.breadth){p.flow.push([px+dx,py+dy]);return;}
      var bend=Math.min(.13,reach*.31);
      for(var i=0;i<=len;i++){
        var t=i/len,arc=Math.sin(t*Math.PI),s=arc*(.79+.35*Math.sin(t*9))*bend;
        p.flow.push([px+t*dx+dy/reach*s,py+t*dy-dx/reach*s+arc*bend*.51]);
      }
      p.flow.forEach(function(pt,i){
        var a=p.flow[Math.max(0,i-1)],b=p.flow[Math.min(len,i+1)],t=i/len;
        var l=Math.max(.000001,Math.hypot(b[0]-a[0],b[1]-a[1]));
        pt.push((b[0]-a[0])/l,(b[1]-a[1])/l,p.breadth*.5*
          (.85+.74*Math.pow(1-t,5)+.36*t*t+.13*Math.sin(t*15)+.21*g.vnoise(p.seed%53,t*7)));
      });
      return;
    }
  }
  function bounds(p){
    var pool=p.pool,x=pool[0],y=pool[1]*p.ratio,reach=pool[2]*.79;
    var left=x-reach,top=y-reach*.62,right=x+reach,bottom=y+reach*.62;
    p.flow.forEach(function(pt){
      left=Math.min(left,pt[0]);right=Math.max(right,pt[0]);top=Math.min(top,pt[1]);bottom=Math.max(bottom,pt[1]);
    });
    var rim=p.breadth*1.5;
    return [left-rim,top-rim,right-left+2*rim,bottom-top+2*rim];
  }
  // 물길에 가장 가까운 중심선과의 거리를 구해 여울의 속과 얕은 물, 젖은 모래를 하나의 바닥에 그린다.
  function riverBed(p,c){
    var f=fx().water,n=fx().pixels,pool=p.pool,area=bounds(p);
    var w=Math.ceil(n*area[2]),h=Math.ceil(n*area[3]),bed=canvas(w,h),img=bed.createImageData(w,h);
    var dist=new Float32Array(w*h).fill(9),where=new Float32Array(w*h),path=p.flow,len=path.length-1;
    for(var i=0;i<len;i++){
      var a=path[i],b=path[i+1],dx=b[0]-a[0],dy=b[1]-a[1],sq=Math.max(1e-12,dx*dx+dy*dy);
      var limit=Math.max(a[4],b[4])*2.2;
      var x0=Math.max(0,Math.floor((Math.min(a[0],b[0])-limit-area[0])*n));
      var y0=Math.max(0,Math.floor((Math.min(a[1],b[1])-limit-area[1])*n));
      var x1=Math.min(w,Math.ceil((Math.max(a[0],b[0])+limit-area[0])*n));
      var y1=Math.min(h,Math.ceil((Math.max(a[1],b[1])+limit-area[1])*n));
      for(var y=y0;y<y1;y++)for(var x=x0;x<x1;x++){
        var u=area[0]+(x+.5)/n-a[0],v=area[1]+(y+.5)/n-a[1],idx=y*w+x;
        var t=Math.max(0,Math.min(1,(u*dx+v*dy)/sq)),rx=u-dx*t,ry=v-dy*t;
        var d=Math.sqrt(rx*rx+ry*ry)/G.U.lerp(a[4],b[4],t);
        if(d<dist[idx]){dist[idx]=d;where[idx]=(i+t)/len;}
      }
    }
    var clay=p.id==='hukou',ink=clay?f.ochre:f.blue,seed=p.seed%31;
    var sx=pool[0],sy=pool[1]*p.ratio,smooth=G.U.smooth,noise=G.Geo.vnoise;
    for(var y=0;y<h;y++)for(var x=0;x<w;x++){
      var k=y*w+x,u=area[0]+(x+.5)/n,v=area[1]+(y+.5)/n;
      var du=2*(u-sx)/pool[2],dv=2*(v-sy)/(pool[2]*f.depth);
      var r=Math.sqrt(du*du+dv*dv),cur=dist[k],q=where[k];
      if(r>2&&cur>2)continue;
      var broad=noise(u*16+seed,v*21)-.5,fine=noise(78*u,103*v+seed)-.5;
      var edge=broad*.37+fine*.19;
      // 물이 도는 소와 여울 사이에 선이 생기지 않도록 두 수심을 완만하게 잇는다.
      var blend=Math.max(0,.37-Math.abs(cur-r)),z=Math.min(cur,r)-blend*blend/.37*.25+edge;
      if(z>=f.bankSpread)continue;
      var sun=21*broad+22*fine+9*Math.sin(v*180+q*9+edge*6);
      var shelf=smooth(.24,.97,z)*.65+f.shallows*(1-smooth(.10,.53,r));
      var bank=smooth(.94,1.15,z),dark=smooth(.72,1.06,z)*(1-smooth(1.06,1.28,z));
      var froth=(1-smooth(.10,.84,r+edge))*Math.max(.16,.61+fine*.83+broad);
      var depth=1-smooth(.99,f.bankSpread,z);
      var mouth=smooth(.80,1,q);
      var alpha=depth*(1-mouth*(.46+bank*.54))*(1-smooth(1.10,1.91,r)*smooth(1.11,1.69,cur));
      for(var j=0;j<3;j++){
        var light=G.U.lerp(ink[0][j],ink[1][j],shelf);
        light=G.U.lerp(light,ink[2][j],bank)+sun*(1+bank)-dark*24;
        img.data[k*4+j]=G.U.lerp(light,ink[3][j],froth);
      }
      img.data[k*4+3]=255*alpha;
    }
    bed.putImageData(img,0,0);c.drawImage(bed.canvas,area[0],area[1],w/n,h/n);
  }
  function outlet(p,c,random){
    var f=fx().water,pool=p.pool,r=pool[2],b=pool[1]*p.ratio,px=pool[0];
    channel(p);riverBed(p,c);
    var len=p.flow.length-1,stones=[];
    for(var i=0;i<f.pebbles;i++){
      var a=random()*Math.PI,radius=r*(.50+random()*.065);
      var x=px+Math.cos(a)*radius,y=b+Math.sin(a)*radius*f.depth;
      if(besideFlow(p,x,y,p.breadth*.72)||G.Geo.sdf(p.west+x*p.world,p.north-y*p.world)<=0)continue;
      stones.push([x,y,Math.min(.09,r*(.072+random()*.14))]);
    }
    if(len>0){
      // 짧은 여울에 같은 수의 돌이 몰려 수면을 가리지 않게 물길의 길이에 맞춰 간격을 둔다.
      var length=0;
      for(var j=1;j<=len;j++)length+=Math.hypot(p.flow[j][0]-p.flow[j-1][0],p.flow[j][1]-p.flow[j-1][1]);
      var step=Math.max(2,Math.ceil(len*f.rockGap/length));
      for(var i=3;i<len-3;i+=step){
        var pt=p.flow[i],side=random()>.5?-1:1;
        var size=f.tail*(.38+.54*random()),offset=pt[4]*side*(.92+.37*random());
        var x=pt[0]+pt[3]*offset,y=pt[1]-pt[2]*offset;
        if(i>len*.22&&i<len*.77&&random()<f.rockChance){
          // 물속 바위가 물길을 가르면 그 바로 뒤에서 포말이 갈라진다.
          offset*=.52;x=pt[0]+pt[3]*offset;y=pt[1]-pt[2]*offset;
          p.boulders.push([x,y,pt[2],pt[3],size]);
        }
        stones.push([x,y,size]);
      }
    }
    stones.sort(function(a,b){return a[1]-b[1];}).forEach(function(st,i){
      var x=st[0],y=st[1],w=st[2];
      wash(c,x+w*.06,y,w*.59,w*.29,'#15291e',.60);
      stamp(c,i%4===0?'bank-moss':i%3?'bank-shingle':'bank-slate',x,y,w,w*.65,.90,.74);
    });
  }
  // 물길의 접선을 따라 움직이고, 좌우 속도를 달리해 만곡 안쪽으로 거품이 모이게 한다.
  function waterLight(c,p,x,y,w,time){
    var f=fx().water,pool=p.pool,alpha=c.globalAlpha,len=p.flow.length-1;
    c.save();c.translate(x,y);c.scale(w,w);c.lineCap='round';c.lineWidth=Math.max(.002,.71/w);
    c.strokeStyle=p.id==='hukou'?'#ffeaca':'#e0fff6';
    var sx=pool[0],sy=pool[1]*p.ratio,r=pool[2],depth=f.depth;
    for(var i=0;i<f.foam;i++){
      var u=(i*.754878+.21)%1-.50,q=(time/f.period*(.9+.47*(i%4)/3)+i*.618034)%1;
      var glint=alpha*Math.sin(q*Math.PI);
      var a=sx+r*(u*.83+.033*Math.sin(q*tau+i)),b=sy+r*depth*(q-.50)*.81;
      c.globalAlpha=glint*.71;
      c.beginPath();c.moveTo(a-r*.055,b);c.quadraticCurveTo(a,b+.006,a+r*.052,b-.003);c.stroke();
      if(len<=0)continue;
      var j=Math.min(len-1,Math.floor(q*len)),t=q*len-j,from=p.flow[j],to=p.flow[j+1];
      var dx=G.U.lerp(from[2],to[2],t),dy=G.U.lerp(from[3],to[3],t);
      var off=(1.41*u+.14*Math.sin(i+q*11))*G.U.lerp(from[4],to[4],t);
      a=G.U.lerp(from[0],to[0],t)+dy*off;
      b=G.U.lerp(from[1],to[1],t)-dx*off;
      var s=f.tail*(.09+.19*Math.sin(q*Math.PI));
      c.globalAlpha=glint*(.24+.48*Math.pow(Math.cos(q*15+i),4));
      c.beginPath();c.moveTo(a-s*dx,b-s*dy);c.quadraticCurveTo(a+s*.35*dy,b-s*.35*dx,a+s*dx,b+s*dy);c.stroke();
    }
    p.boulders.forEach(function(st,i){
      var q=(time*1.19+i*.618)%1,dist=st[4]*(.10+.91*q),spread=st[4]*(.18+.36*q);
      var a=st[0]+st[2]*dist,b=st[1]+st[3]*dist;
      c.globalAlpha=alpha*Math.sin(q*Math.PI)*.84;
      c.beginPath();c.moveTo(a+st[3]*spread,b-st[2]*spread);
      c.quadraticCurveTo(a-st[2]*spread,b-st[3]*spread,a-st[3]*spread,b+st[2]*spread);c.stroke();
    });
    c.restore();
  }
  S.prepare=function(d,v,zoom){
    var im=!v.formationSprite&&!v.seaSurface&&G.Img.get(G.NATURE_LANDMARKS[d.id][0]);
    if(!v.formationSprite&&!v.seaSurface&&!im)return;
    var f=fx(),m=v.metrics,world=m.width/zoom,r=m.height/m.width,habitat=groups[d.id],water=!!v.seaSurface;
    var old=cache.get(d.id);
    var same=old&&old.image===im&&old.sprite===v.formationSprite&&old.river===water&&
      Math.abs(old.ratio-r)<1e-10;
    if(same&&Math.abs(old.world-world)<.0001){
      // 자주 보이는 곳은 남겨 두고 가장 오래 보지 않은 곳부터 비운다.
      cache.delete(d.id);cache.set(d.id,old);
      return old;
    }
    var seed=G.U.strHash(d.id)>>>0,i=0;
    function random(){return G.Geo.hash2(seed%32767,i++);}
    var p={id:d.id,image:im,sprite:v.formationSprite,world:world,group:habitat,ratio:r,seed:seed,river:water,
      flat:habitat.slope===4||habitat.slope===6||d.id==='serengeti'||water,pool:G.LANDSCAPE_OUTLETS[d.id],
      west:v.point[0]+m.left/zoom,north:G.Terrain.project(v.point[0],v.point[1])[1]-m.top/zoom,
      base:r*(water?.73:.88),w:1+2*f.margin,h:r+f.above+f.below};
    if(p.pool&&p.pool[4])p.h+=Math.max(0,p.pool[4]/p.world-f.below+.12);
    var n=f.pixels,back=canvas(p.w*n,p.h*n);
    back.scale(n,n);back.translate(f.margin,f.above);
    p.tilt=(seed%2?1:-1)*(.20+random()*.44);
    // 산 그림이 최대 크기에 닿아도 원화와 흙 무늬는 같다. 물길과 수풀은 새 배율로 다시 맞춘다.
    if(same){p.core=old.core;p.bed=old.bed;}
    if(!p.core&&!water&&d.id!=='serengeti'){
      var record=G.NATURE_LANDMARKS[d.id],size=v.formationSprite?f.core:record[3];
      var core=canvas(size,Math.round(size*r));
      if(v.formationSprite){
        if(!G.TerrainArt.sprite(core,v.formationSprite,0,0,core.canvas.width,core.canvas.height))return;
      }else core.drawImage(im,record[1],record[2],record[3],record[4],0,0,record[3],record[4]);
      weathered(p,core);
      if(G.BiomeArt)G.BiomeArt.grade(core,d);
      p.core=core.canvas;
    }
    if(!water)slopes(p,back,random);
    if(p.pool){
      var stream=canvas(p.w*n,p.h*n);
      stream.scale(n,n);stream.translate(f.margin,f.above);
      var step=0;
      outlet(p,stream,function(){return G.Geo.hash2(seed%31379,step++);});
      p.stream=stream.canvas;
    }
    fringe(p,back,random,false);
    if(d.id==='serengeti')plain(back,random,p.base);
    var front=canvas(p.w*n,p.h*n);
    front.scale(n,n);front.translate(f.margin,f.above);
    fringe(p,front,random,true);
    var mask=landMask(p);
    [back,front].forEach(function(c){
      c.globalCompositeOperation='destination-in';
      c.drawImage(mask,-f.margin,-f.above,p.w,p.h);
      c.globalCompositeOperation='source-over';
    });
    // 몸체는 원래 육지 윤곽을 따르고, 발치만 물과 맞물린다. 그림 외부의 사면과 수풀은 물 위에 남지 않는다.
    p.back=back.canvas;p.front=front.canvas;
    if(cache.size>=f.limit&&!old)cache.delete(cache.keys().next().value);
    cache.set(d.id,p);return p;
  };
  S.draw=function(ctx,d,x,y,opts){
    var v=opts.layout,m=v.metrics,z=opts.zoom,f=fx(),art=G.TerrainArt;
    if(!art||!G.Terrain.ready||!G.TERRAIN_ART.sprites['slope-0-0']||v.marker||v.hidden)return false;
    if(v.seaSurface&&m.width<=f.start)return true;
    var p=S.prepare(d,v,z);
    if(!p)return false;
    var w=m.width,h=m.height,l=x+m.left,t=y+m.top,time=opts.time||0;
    var rect=[l-w*f.margin,t-w*f.above,w*p.w,w*p.h];
    art.withForeground(ctx,rect,v.formationSprite?y:y+m.base,function(c){
      c.save();
      if((d.mirage50||d.alwaysMirage)&&G.Disc.mirageNow(d)&&G.Mirage)c.globalAlpha*=G.Mirage.mapAlpha(d);
      var alpha=c.globalAlpha,gain=G.U.smooth(f.start,f.full,w);
      c.globalAlpha=alpha*(p.core||p.river?gain:1);
      c.drawImage(p.back,rect[0],rect[1],rect[2],rect[3]);
      if(p.stream)c.drawImage(p.stream,rect[0],rect[1],rect[2],rect[3]);
      c.globalAlpha=alpha;
      if(p.core)c.drawImage(p.core,l,t,w,h);
      if(!p.river){
        art.drawLocalWater(c,v.formationSprite||d.id,l,t,w,h,time);
        if(p.pool&&gain){c.globalAlpha=alpha*gain;waterLight(c,p,l,t,w,time);c.globalAlpha=alpha;}
        art.drawFrost(c,d,v,x,y);
      }
      c.globalAlpha=alpha*gain;c.drawImage(p.front,rect[0],rect[1],rect[2],rect[3]);
      c.restore();
    },y,d.id,[t,h]);
    return true;
  };
})(window.G=window.G||{});
