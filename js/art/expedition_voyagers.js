/* 제독과 선원의 몸, 안장, 짐승, 짐칸을 같은 발 위치에 맞춰 그린다. */
(function (G) {
  'use strict';
  var V = G.ExpeditionVoyagers = {}, tau = Math.PI * 2;
  var characters = ['captain_m','captain_f','east_m','east_f','west_m','west_f','africa_m','africa_f'];
  var views = [3,2,1,0,4,0,1,2];
  var base = ['castA','backs','sprint','hike','trek','rest','ford','carts','deck','brush','front'];
  var sets = {foot:base,pack:base.concat('pack','toward'),steeds:base.concat('steeds','toward','ride','rideBack'),
    carts:base.concat('toward','ride','rideBack')};
  // 천막과 모닥불, 앉은 자세는 야영할 때만 읽는다. 짐꾼과 수레는 행군 중에도 짐칸이 필요하다.
  var march = ['castA','hike','backs','deck'];
  var walking = {foot:march,porter:march.concat('carts'),pack:march.concat('pack','toward'),
    steeds:march.concat('steeds','toward','ride','rideBack','ford'),carts:march.concat('carts','toward','ride','rideBack','ford')};
  function cfg() { return G.FX.party.voyagers; }
  function key(name) { return 'sprites/expedition-voyagers/' + name; }
  function files(u) {
    var kind = G.ExpeditionFormation.variant(u), a = cfg().mounts[kind];
    if ((u.follow || u.preview) && !u.camping) return walking[a ? a.sheet : kind] || march;
    return a ? sets[a.sheet] : base;
  }
  V.available = function (u) {
    return !!(G.EXPEDITION_ATLAS && G.Img && G.CrewOrigins && cfg() &&
      files(u).every(function (n) { return G.Img.has(key(n)); }));
  };
  function load(list,hold) {
    var ok = true;
    list.forEach(function (n) {
      var image=G.Img.get(key(n)) || (hold && hold[n]);
      if (!image) { G.Img.want(key(n)); ok = false; }
      else if (hold) hold[n]=image;
    });
    return ok;
  }
  V.ready = function (u) {
    var list=files(u), cache=(u.follow || u.preview) && u.cache;
    // 이동 중 배경을 읽으며 공용 그림 캐시가 정리돼도 지금 걷는 대열은 사라지지 않는다.
    // 탈것을 바꾸거나 육상 장면을 떠나면 함께 놓이는 참조다.
    if(cache && (!cache.walkArt || (!u.camping && cache.walkList!==list))){
      cache.walkList=list;cache.walkArt={};cache.voyagers={};
      cache.walkFrames=G.Img.frameCache && G.Img.frameCache(cfg().density,cfg().frameMiB);
    }
    return load(list,cache && cache.walkArt);
  };
  V.allReady = function () { return load(Object.keys(G.EXPEDITION_ATLAS)); };
  function sprite(sheet,i,h) {
    var cell = G.EXPEDITION_ATLAS[sheet][i], k = h / cell[3];
    return { name:sheet, index:i, im:G.Img.get(key(sheet)), cell:cell, h:h, w:cell[2]*k };
  }
  function paint(ctx,a,x,y,flip) {
    var cell = a.cell;
    ctx.save(); ctx.translate(x,y);
    if (flip) ctx.scale(-1,1);
    var im=a.im || ctx.canvas.walkArt[a.name];
    // 팔과 다리를 잘라 움직일 때에도 같은 원화 칸을 쓴다. 자세와 가림은 매번 합성한다.
    var frame=ctx.canvas.walkFrames, pic=frame && (a.small || (a.small=frame(im,cell[0],cell[1],cell[2],cell[3],a.w,a.h)));
    if(pic)ctx.drawImage(pic,-a.w/2,-a.h,a.w,a.h);
    else ctx.drawImage(im,cell[0],cell[1],cell[2],cell[3],-a.w/2,-a.h,a.w,a.h);
    ctx.restore();
  }
  function mounted(a,v,h) {
    if (v===4) return sprite('toward',({steeds:0,pack:4,carts:8})[a.sheet]+a.row,h);
    if (v===3 && a.sheet==='carts') return sprite('toward',12+a.row,h);
    return sprite(a.sheet,4*a.row+v,h);
  }
  function height(a,u) {
    return a.sheet==='carts' && a.row<2 ? a.h*(u.wagonScale||G.FX.party.wagonScale.start)/G.FX.party.wagonScale.start : a.h;
  }
  V.park = function (kind,u) {
    var a=cfg().mounts[kind], body=mounted(a,1,height(a,u));
    return {key:key(body.name),cell:body.cell,height:body.h,im:body.im || (u.cache.walkArt && u.cache.walkArt[body.name])};
  };
  // 대원별 합성판은 그림자와 나무 가림에도 함께 쓰고 다음 화면에서 다시 쓴다.
  function canvas(it,u,s,w,above,below) {
    var d = u.detail ? cfg().detail : cfg().density, cache = u.cache || {}, pool = cache.voyagers || (cache.voyagers = {});
    var id = it.camp ? 'camp' : it.index, cv = pool[id] || (pool[id] = document.createElement('canvas'));
    cv.walkArt=cache.walkArt;
    cv.walkFrames=(u.follow || u.preview) && !u.detail && cache.walkFrames;
    if (cv.width!==w*d || cv.height!==(above+below)*d) { cv.width=w*d; cv.height=(above+below)*d; }
    var ctx=cv.getContext('2d');
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,cv.width,cv.height);
    ctx.setTransform(d,0,0,d,w*d/2,above*d); ctx.lineCap='round';
    it.im=cv; it.scale=s/d; it.cell=[0,0,cv.width,cv.height,w*d/2,above*d]; it.voyager=true;
    return ctx;
  }
  function humanFrame(it,v) {
    var id = characters.indexOf(it.costume), i=id%4+(id>=4?8:0), c=cfg();
    var side=v===1||v===0, h=c.portrait;
    if (it.camp) return id===4 ? sprite('rest',8,c.portrait) : sprite('rest',i+4,c.seated);
    if (it.riding) {
      if (v===4) return id<4?sprite('ford',id,c.seated):sprite('deck',i+4,c.seated*1.16);
      if (v>=2) return sprite('rideBack',v===2?i:[0,5,6,7,12,13,14,15][id],c.seated);
      return sprite('ride',i+(v===1?4:0),c.seated);
    }
    if (it.activity==='ford' && (side||v===4)) return sprite('ford',i+4,h*1.08);
    if (side && it.motion.tired>=G.FX.party.pose.tiredWalk && !it.water) return sprite('trek',i+4,h*.86);
    if (side && it.activity==='climb') return sprite('hike',i,h*.96);
    if (side && it.activity==='sand') return sprite('trek',i,h);
    if (side && it.activity==='brush') return sprite('brush',i,h);
    if (side && it.activity==='descent' && id!==0) return sprite('brush',i+4,h*.96);
    if (v===1 && it.gait!=='run') return sprite('hike',i+4,h);
    if (v===4) return sprite('deck',i,h);
    if (v>=2) return sprite('backs',v===2?i:[0,12,6,13,8,14,10,15][id],h);
    if (it.gait==='run') return sprite('sprint',i+(v===1?4:0),h*.95);
    return sprite('castA',i+(v===1?4:0),h);
  }

  // 서 있는 옆모습의 소매에서 어깨와 팔꿈치만 따로 움직인다.
  function sleevePath(ctx,s,top,bottom) {
    var x=s[0],y=-s[1],ex=s[2],ey=-s[3],hx=s[4],hy=-s[5],w=s[6];
    ctx.beginPath();
    if(top){
      ctx.moveTo(x-w,y+.3);ctx.quadraticCurveTo(x,y-w*1.35,x+w,y);
      ctx.lineTo(ex+w,ey+1.4);
    }else{ctx.moveTo(ex-w,ey-.42);ctx.lineTo(ex+w,ey-.42);}
    if(bottom){
      ctx.lineTo(hx+1.76,hy-.8);ctx.quadraticCurveTo(hx+.24,hy+3.4,hx-1.9,hy);
      ctx.lineTo(ex-w,ey+1.4);
    }else ctx.lineTo(ex-w,ey+1.4);
    ctx.closePath();
  }
  function sideArm(ctx,person,points,arm,far,c,diagonal) {
    var x=points[0],y=-points[1],ex=points[2],ey=-points[3];
    var swing=far?-arm:arm;
    ctx.save();ctx.translate(x+(far?2.3:0),y);
    var neutral=diagonal ? Math.atan2(points[4]-x,points[1]-points[5])+.035 : .075;
    ctx.rotate(neutral-swing*c.shoulder*(diagonal?.69:1));ctx.translate(-x,-y);
    ctx.save();sleevePath(ctx,points,true,false);ctx.clip();paint(ctx,person,0,0);ctx.restore();
    ctx.translate(ex,ey);
    ctx.rotate(-c.elbow*Math.max(0,swing));ctx.translate(-ex,-ey);
    sleevePath(ctx,points,false,true);ctx.clip();paint(ctx,person,0,0);ctx.restore();
  }
  function sideCoat(ctx,person,idx,s,c) {
    var w=person.w/2, left=Math.max(-w+.25,s[2]-s[6]), right=s[4]+1.9;
    // 소매가 지나간 자리의 옷 주름과 허리띠를 이어서 손의 잔상이 남지 않게 한다.
    ctx.save();ctx.beginPath();
    ctx.moveTo(-w,-person.h);ctx.lineTo(w,-person.h);ctx.lineTo(w,-s[7]-1);
    ctx.quadraticCurveTo(0,-s[7]+1.65,-w,-s[7]);ctx.closePath();ctx.clip();
    paint(ctx,person,0,0);
    ctx.beginPath();ctx.moveTo(s[0]-s[6]+.25,-s[1]);
    ctx.quadraticCurveTo(s[0],-s[1]-2,s[0]+s[6],-s[1]);
    ctx.lineTo(s[2]+s[6]+.2,-s[3]);ctx.lineTo(right,-21.8);
    ctx.lineTo(right-.2,-s[7]+.2);ctx.lineTo(left,-s[7]+.3);
    ctx.lineTo(left+.5,-27);ctx.lineTo(left,-s[3]);ctx.closePath();ctx.clip();
    ctx.fillStyle=c.cloth[idx];ctx.fill();
    var cloth=ctx.createLinearGradient(left,-28,right,-29);
    cloth.addColorStop(0,'#0e0b1485');cloth.addColorStop(.32,'#14152230');
    cloth.addColorStop(.54,'#efd29f1a');cloth.addColorStop(.63,'#15102322');
    cloth.addColorStop(.88,'#ffcf812a');cloth.addColorStop(1,'#28180d73');
    ctx.fillStyle=cloth;ctx.fill();
    ctx.fillStyle='#352115';ctx.fillRect(left,-28,right-left,2.1);
    ctx.fillStyle='#b59155';ctx.fillRect(left,-27.85,right-left,.41);
    ctx.fillStyle='#25150c';ctx.fillRect(left+.4,-26.3,4.95,5.4);
    ctx.fillStyle='#64412b';ctx.fillRect(left+.73,-26.25,4.25,4.65);
    ctx.fillStyle='#93643f';ctx.fillRect(left+.55,-26.2,4.62,1.81);
    ctx.fillStyle='#e8bc71';ctx.fillRect(left+2.6,-24.94,.64,1.04);
    if(idx<2){ctx.fillStyle='#b59757';ctx.fillRect(right-.66,-26.2,.34,13);}
    ctx.restore();
  }
  // 앞 사선 원화는 두 팔의 길이와 위치가 다르다. 망토는 어깨에 남겨 두고 팔만 꺼낸다.
  function diagonalCoat(ctx,person,idx,arm,c) {
    var s=c.diagonal[idx], w=person.w/2, edge=s[8], cape=idx===0;
    ctx.save();ctx.translate(edge,-36);
    ctx.rotate((cape?.08:.42)+arm*(cape?.16:.32));ctx.translate(-edge,36);
    ctx.beginPath();ctx.moveTo(edge-1,-38);ctx.lineTo(w,-38);ctx.lineTo(w,-20.2);
    ctx.lineTo(edge+1.5,-20.2);ctx.lineTo(edge,-29);ctx.closePath();ctx.clip();
    paint(ctx,person,0,0);ctx.restore();
    // 의복 아래에 가려진 부분만 소매와 같은 색으로 잇는다.
    ctx.save();sleevePath(ctx,s,true,true);ctx.clip();
    ctx.fillStyle=c.cloth[idx];ctx.fillRect(cape?-11:-6.5,-39,12,21);
    ctx.fillStyle='#361e12';ctx.fillRect(-6.1,-28.5,9,2.1);ctx.restore();
    ctx.save();ctx.beginPath();ctx.moveTo(-w,-person.h);ctx.lineTo(w,-person.h);
    ctx.lineTo(w,-38);ctx.lineTo(edge,-38);ctx.lineTo(edge+.4,-29);
    ctx.lineTo(edge+1.5,-s[7]-1);ctx.quadraticCurveTo(-1,-s[7]-.4,cape?-w:s[7]>18?-7:-10,-s[7]+1);
    if(!cape){
      ctx.lineTo(-6.4,-21);ctx.lineTo(-6.4,-35.5);ctx.lineTo(-4.6,-38.6);ctx.lineTo(-w,-40);
    }
    ctx.closePath();ctx.clip();
    sleevePath(ctx,s,true,true);ctx.rect(-w,-person.h,2*w,person.h);ctx.clip('evenodd');
    paint(ctx,person,0,0);ctx.restore();
    sideArm(ctx,person,s,arm,false,c,true);
  }
  // 정면과 뒷면에서는 팔을 몸 쪽으로 모으면서 단축 원근을 적용한다.
  function facing(ctx,person,idx,dir,arm,c) {
    if(dir===3||dir===5){diagonalCoat(ctx,person,idx,arm,c);return;}
    var rear=dir!==4;
    var hem=idx===0?13.6:idx===1||idx===3||idx===7?16:19;
    var reach=person.w/2+.4, shoulder=idx===0?7.2:idx===4||idx===6?6.5:5.6;
    var cut=shoulder-1.36, joint=-37.2;
    if(rear&&idx===0){
      ctx.save();ctx.translate(0,joint);ctx.rotate(-arm*c.coatSway*.48);ctx.translate(0,-joint);ctx.beginPath();
      ctx.rect(-reach,-person.h,2*reach,person.h-12);ctx.clip();paint(ctx,person,0,0);ctx.restore();return;
    }
    function sleeve(side){
      var swing=arm*side*(rear?-1:1), x=side*shoulder;
      ctx.save();ctx.translate(x,joint);
      ctx.rotate(.106*swing);
      ctx.scale(1,1-.08*swing*swing-.065*swing*side);ctx.translate(-x,-joint);
      ctx.beginPath();ctx.moveTo(x-side*1.8,joint-2.4);ctx.lineTo(side*reach,joint-2.4);
      ctx.lineTo(side*reach,-20.7);ctx.lineTo(side*(cut+2.7),-20.7);
      ctx.lineTo(side*(cut-.7),-27);ctx.closePath();ctx.clip();
      paint(ctx,person,0,0);ctx.restore();
    }
    if(idx===0){
      ctx.save();ctx.beginPath();ctx.moveTo(-6,-36);ctx.lineTo(6,-36);ctx.lineTo(13+arm,-12);
      ctx.quadraticCurveTo(0,-9,-13+arm,-12);ctx.closePath();ctx.fillStyle='#182641';ctx.fill();ctx.restore();
    }
    sleeve(1);sleeve(-1);
    ctx.save();ctx.beginPath();ctx.moveTo(-reach,-person.h);
    ctx.lineTo(reach,-person.h);ctx.lineTo(reach,joint-2.4);
    ctx.lineTo(shoulder+.6,joint-2.4);ctx.lineTo(cut+.35,-28);
    ctx.lineTo(cut+1,-21);ctx.lineTo(cut+2,-hem);
    ctx.quadraticCurveTo(0,-hem+1.45,-cut-2,-hem);
    ctx.lineTo(-cut-1,-21);ctx.lineTo(-cut-.35,-28);
    ctx.lineTo(-shoulder-.6,joint-2.4);ctx.lineTo(-reach,joint-2.4);
    ctx.closePath();ctx.clip();paint(ctx,person,0,0);ctx.restore();
  }

  function walker(ctx,it,person,x,y) {
    var c=cfg(), p=G.FX.party.pose, r=it.pose, flip=it.direction>4, beat=tau*it.phase;
    var back=it.direction===0||it.direction===1||it.direction===7;
    var pack=it.kind==='porter'&&!it.leader, tired=person.name==='trek' && person.index%8>=4;
    var hike=person.name==='hike' && person.index%8<4, wading=person.name==='ford';
    var size=person.h, idx=characters.indexOf(it.costume), gait=c.walk;
    var walking=it.gait!=='run', normal=walking&&(person.name==='hike'&&!hike||person.name==='castA'||person.name==='deck'||person.name==='backs');
    var stride=walking && G.ExpeditionPose.walkCycle(it,r,it.walkWeight);
    var rig=Object.assign({},r,{x:0,y:walking?stride.y:(r.plant-.5)*c.stepRise+r.y*c.sideBob,staff:false,
      lift:r.lift || p.bootLift+p.kneeLift});
    it.trousers=walking?gait.pants[idx]:c.hues[idx]; it.leather=c.boots[idx];
    var hand=pack ? sprite('carts',back?15:14,c.pack) : null;
    var angle = r.angle*(hike||tired||wading ? .22:.76) + (pack?c.forwardLean*r.across:0);
    if (walking) {
      it.walkPose=stride;
      angle+=gait.twist*stride.arm*r.away+gait.bodyLean*r.across*stride.weight;
    } else if (it.moving) angle += c.armSwing*Math.sin(beat)*r.across;
    ctx.save();ctx.translate(x,y);
    if (walking) G.ExpeditionPose.walkLegs(ctx,it,r,stride);
    else if (it.moving) G.ExpeditionPose.walker(ctx,it,rig,p);
    ctx.translate(walking?stride.x:0,rig.y-p.hip);ctx.rotate(angle);ctx.translate(0,p.hip);
    if (hand&&!back&&!wading) paint(ctx,hand,-r.across*c.pack*.53,-p.hip,flip);
    ctx.save();
    if(normal){
      if(flip)ctx.scale(-1,1);
      var swing=stride.arm*(flip?-1:1);
      if(person.name==='hike'){
        var points=gait.sleeves[idx];
        sideArm(ctx,person,points,swing,true,gait);
        sideCoat(ctx,person,idx,points,gait);
        sideArm(ctx,person,points,swing,false,gait);
      }else facing(ctx,person,idx,it.direction,swing,gait);
    }else if(it.moving||walking){
      // 옷자락 아래에서 두 다리를 바꾼다. 등산용 지팡이는 손에서 땅까지 남긴다.
      var hem=tired?c.hem.stooped:it.leader && it.gait!=='run'?c.hem.cloak:c.hem.short;
      var edge=(flip?-1:1)*person.w/2;
      ctx.beginPath();ctx.moveTo(-edge,-size);ctx.lineTo(edge,-size);ctx.lineTo(edge,-hem-2);
      ctx.quadraticCurveTo(0,-hem-4,-edge,-hem+2);ctx.closePath();
      ctx.clip();
    }
    if(!normal)paint(ctx,person,0,0,flip);
    ctx.restore();
    if(hike) {
      var ax=(flip?-1:1)*person.w*.42, end=ax+r.across*2*Math.sin(beat);
      ctx.beginPath();ctx.moveTo(ax,-size*.52);ctx.lineTo(end,-r.high*p.bootLift);
      ctx.strokeStyle='#49301a';ctx.lineWidth=1.4;ctx.stroke();
      ctx.strokeStyle='#c19050';ctx.lineWidth=.5;ctx.stroke();
    }
    if(hand&&back)paint(ctx,hand,-r.across*c.pack*.36,-p.hip,flip);
    ctx.restore();
  }
  // 발을 딛는 순서에 맞춰 무릎 위와 아래를 따로 돌린다. 끄는 동물과 차체의 축은 서로 다르다.
  function animal(ctx,it,body,a,v) {
    var c=cfg(), r=it.pose, w=body.w, h=body.h;
    var b=tau*it.phase, camel=it.kind==='camel'||it.kind==='camel2';
    var gait=G.FX.party.pose.gait, offsets=camel?gait.pace:r.gallop?gait.gallop:r.fast?gait.trot:gait.walk;
    var spans=(G.EXPEDITION_JOINTS[body.name]||[])[body.index];
    ctx.save();if(it.direction>4)ctx.scale(-1,1);
    if (!it.moving||!spans||!spans.length) paint(ctx,body,0,0);
    else {
      ctx.save();ctx.beginPath();ctx.rect(-w,-h*2,w*2,h*3);
      spans.forEach(function(a){ctx.rect((a[0]-.5)*w,(a[3]-1)*h,(a[1]-a[0])*w,h);});
      ctx.clip('evenodd');paint(ctx,body,0,0);ctx.restore();
      spans.forEach(function(a,i){
        var x=(a[0]-.5)*w, dx=(a[2]-.5)*w, y=(a[3]-1)*h, gap=(a[1]-a[0])*w;
        var wave=b+tau*(spans.length===2?i/2:offsets[[0,2,1,3][i%4]]);
        var bend=Math.max(0,-Math.cos(wave)), amp=c.strideAngle*(r.fast?1.2:.78);
        var knee=y*.48, swing=Math.sin(wave)*amp*(v===1?1:v>=3 ? c.rearSwing:c.diagonalSwing);
        var up=bend*(1+r.high)*h*.017;
        ctx.save();ctx.translate(dx,y-up);ctx.rotate(swing);ctx.translate(-dx,-y);
        ctx.save();ctx.beginPath();ctx.rect(x,y-1.1,gap,knee-y+1.5);ctx.clip();paint(ctx,body,0,0);ctx.restore();
        ctx.translate(dx,knee);ctx.rotate(-bend*c.kneeAngle*(v===1 ? .52:.19));ctx.translate(-dx,-knee);
        ctx.beginPath();ctx.rect(x,knee-.6,gap,-knee+1);ctx.clip();paint(ctx,body,0,0);ctx.restore();
      });
    }
    if(it.moving && v===1 && c.wheels[it.kind]) c.wheels[it.kind].forEach(function(wheel){
      var x=(wheel[0]-.5)*w,y=(wheel[1]-1)*h;
      ctx.save();ctx.translate(x,y);ctx.scale(wheel[2]/wheel[3],1);
      ctx.beginPath();ctx.arc(0,0,h*wheel[3],0,tau);ctx.clip();
      ctx.rotate(b);ctx.scale(wheel[3]/wheel[2],1);paint(ctx,body,-x,-y);ctx.restore();
    });
    ctx.restore();
  }

  //  앞쪽에서는 말 목과 코끼리 난간이 무릎을 가리고 뒤에서는 등짐과 마차 덮개가 가린다.
  function ride(ctx,it,person,body,a,v,seat) {
    var flip=it.direction>4, sign=flip?-1:1, x=(seat[0]-.5)*body.w*sign, y=(seat[1]-1)*body.h;
    var r=it.pose, c=cfg(), beat=tau*it.phase, cart=a.sheet==='carts';
    var bob=it.moving ? (r.plant-.5)*c.stepRise*(r.fast?1.6:1) : 0;
    ctx.save();ctx.translate(x,y+bob);
    var tilt=it.lean + c.forwardLean*(it.motion.tired+it.motion.value+(r.fast?1:0))*r.across;
    if(it.moving)tilt+=c.riderSwing*Math.sin(beat);
    ctx.rotate(tilt-r.angle*.55);
    if(person.name==='deck'){
      // 정면 원화 안의 작은 말 머리가 다른 안장이나 마부석에 겹치지 않게 허리 아래를 가린다.
      ctx.beginPath();ctx.rect(-person.w,-person.h,person.w*2,person.h*.96);ctx.clip();
    }
    paint(ctx,person,0,person.h*(person.name==='deck' ? .44:.37),flip);ctx.restore();
    ctx.save();
    if(flip)ctx.scale(-1,1);
    var behind=v===2||v===3;
    if(cart && behind) {
      ctx.beginPath();ctx.rect(-body.w/2,-body.h,body.w*(v===3?1:.68),body.h);
    } else if (it.kind==='elephant') {
      ctx.beginPath();ctx.rect(-body.w/2,-body.h,body.w,body.h*.34);
    } else if (v===4 || v===0) {
      ctx.beginPath();
      if (v===4) ctx.rect(-body.w*.27,-body.h,body.w*.54,body.h*.66);
      else ctx.rect(x*sign+person.w*.18,-body.h,body.w,body.h*.64);
    } else { ctx.restore(); return; }
    ctx.clip();paint(ctx,body,0,0);ctx.restore();
  }
  V.compose = function (it,u,s) {
    var c=cfg(), v=views[it.direction], kind=it.kind, a=c.mounts[kind], r=it.pose;
    var ctx=canvas(it,u,s,!a?78:it.rigid?172:158,!a?70:kind==='elephant'?145:112,a&&a.lead?28:16);
    it.riding=!!(a&&a.seat);
    // 정지한 발과 팔을 제자리로 모은다. 보행 주기와 이동 거리는 그대로 둔다.
    if(!it.riding){
      var time=u.t||0, cache=u.cache||{};
      var steps=cache.walkers||(cache.walkers=[]), old=steps[it.index];
      var goal=it.moving&&(!u.follow||!old||it.phase!==old.phase)?1:0;
      var mix=old&&u.follow&&time>=old.time?Math.min(1,(time-old.time)/c.walk.settle):1;
      it.walkWeight=mix===1?goal:old.weight+Math.max(-mix,Math.min(mix,goal-old.weight));
      steps[it.index]={time:time,phase:it.phase,weight:it.walkWeight};
    }
    var person=humanFrame(it,v);
    // 달리기·도하·등산·수풀 자세는 실제 필요한 순간에만 받는다.
    // 아직 도착하지 않은 동안에도 같은 인물의 같은 방향 보행을 이어 간다.
    if((u.follow || u.preview) && !it.riding && !march.includes(person.name)){
      var held=ctx.canvas.walkArt;
      if(person.im && held)held[person.name]=person.im;
      if(!person.im && !(held && held[person.name])){
        G.Img.want(key(person.name));
        var id=characters.indexOf(it.costume), slot=id%4+(id>=4?8:0);
        person=v===4?sprite('deck',slot,c.portrait):sprite('castA',slot+(v===1?4:0),c.portrait);
      }
    }
    it.sheet={key:key(person.name),character:it.costume,kind:a?kind:null,action:it.gait,targetHeight:c.portrait};
    it.tile=person.index;
    if(!a) { walker(ctx,it,person,0,0); return; }
    var body=mounted(a,v,height(a,u));
    it.mountTile=[body.name,body.index];
    var spread=a.lead||0, px=spread*(.78*r.across+.56*r.away), py=spread*(-.46*r.away+.20*r.across);
    if(spread&&py<0) walker(ctx,it,person,px,py);
    ctx.save();
    ctx.translate(-px*.64+r.x,-py*.64+r.y);
    ctx.rotate(r.angle);
    animal(ctx,it,body,a,v);
    if(it.riding) ride(ctx,it,person,body,a,v,a.seat[v]);
    ctx.restore();
    if(spread&&py>=0) walker(ctx,it,person,px,py);
  };
  V.camp = function (u,chosen) {
    var c=cfg(), size=u.size||G.FX.party.size, t=u.t||0;
    var slots=G.CrewOrigins.roster(u,G.ExpeditionFormation.count(u.party));
    var it={x:u.pts[0][0],y:u.pts[0][1],heading:chosen.heading,camp:true,leader:true,
      roster:slots,costume:slots[0],m:{t:'person'},frame:chosen.index,flip:false};
    var ctx=canvas(it,u,size,112,94,20);
    paint(ctx,sprite('carts',12,c.tent),0,-26);
    paint(ctx,sprite('front',15,c.baggage),-41,-17);
    var wood=sprite('carts',13,c.fire), glow=ctx.createRadialGradient(0,-12,0,0,-12,c.fire*1.58);
    glow.addColorStop(0,'#ffb5419c');glow.addColorStop(1,'#ffac3600');
    ctx.fillStyle=glow;ctx.fillRect(-44,-56,88,88);
    slots.forEach(function (costume,i) {
      var seat=c.campSeats[i], who={costume:costume,camp:true};
      ctx.save();ctx.translate(seat[0],seat[1]);ctx.rotate(Math.sin(t*2+i)*G.FX.party.pose.rollAngle);
      paint(ctx,humanFrame(who,0),0,0,seat[0]>0);ctx.restore();
    });
    if (u.mount && u.mount.id==='porter') paint(ctx,sprite('carts',14,c.baggage),-21,13);
    ctx.save();ctx.scale(1,1+Math.sin(t*12)*.065);paint(ctx,wood,0,1);ctx.restore();
    return it;
  };
})(window.G = window.G || {});
