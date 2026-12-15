/* 대원마다 한 발을 땅에 짚고 다른 발을 옮긴다. 사람 키 52를 기준으로 관절과 원화를 함께 그린다. */
(function (G) {
  'use strict';
  var P = G.ExpeditionPose = {}, TAU = Math.PI * 2;
  function cycle(t) { return t - Math.floor(t); }
  function smooth(t) { return t * t * (3 - 2 * t); }

  // 지지하는 동안에는 땅이 지나간 만큼만 발을 뒤로 보낸다. 뗀 발은 무릎을 접어 넘긴다.
  function step(phase, stride, stance, lift) {
    var f = cycle(phase), swing = Math.max(0, (f - stance) / (1 - stance));
    var x = swing ? (smooth(swing) - .5) * stance : stance / 2 - f;
    return { x:x * stride, up:lift * Math.sin(Math.PI * swing) };
  }
  function line(ctx, x, y, x2, y2, width, ink) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2);
    ctx.lineWidth = width; ctx.strokeStyle = ink; ctx.stroke();
  }
  // 관절 사이는 근육에서 발목으로 갈수록 가늘어진다. 바깥 윤곽과 왼쪽에서 온 빛을 함께 그린다.
  function limb(ctx, x, y, x2, y2, width, end, ink, far) {
    var length = Math.hypot(x2 - x, y2 - y);
    ctx.save(); ctx.translate(x,y); ctx.rotate(Math.atan2(x - x2,y2 - y));
    var light = ctx.createLinearGradient(-width/2,0,width/2,0);
    light.addColorStop(0,'rgba(36,18,9,.65)'); light.addColorStop(.28,'rgba(255,225,184,.24)');
    light.addColorStop(.64,'rgba(56,27,14,.08)'); light.addColorStop(1,'rgba(23,12,6,.55)');
    ctx.beginPath(); ctx.arc(0,0,width/2,Math.PI,TAU); ctx.lineTo(end/2,length);
    ctx.arc(0,length,end/2,0,Math.PI); ctx.closePath();
    ctx.fillStyle = ink; ctx.fill(); ctx.fillStyle = light; ctx.fill();
    ctx.strokeStyle = 'rgba(50,28,17,.26)'; ctx.lineWidth = .42; ctx.stroke();
    if (far) { ctx.fillStyle = 'rgba(37,22,14,.33)'; ctx.fill(); }
    ctx.restore();
  }

  P.prepare = function (it, u, size) {
    var fx = G.FX.party, c = fx.pose, cfg = fx.effort, m = it.motion, p = m.profile;
    var tired = m.tired, moving = it.moving, fast = it.gait === 'run', water = it.water;
    var grade = m.grade, load = Math.max(m.value, water ? water.effort : 0);
    var ground = m.terrain, sand = ground === 'desert', brush = ground === 'jungle' || ground === 'forest';
    var climb = ground === 'mountain' || Math.abs(grade) >= c.highStep;
    var phase = it.phase, beat = TAU * phase, across = Math.cos(it.heading), away = Math.sin(it.heading);
    var breath = Math.sin(TAU * ((u.t || 0) * (c.breath[0] + (c.breath[1] - c.breath[0]) * tired) + it.index / 4));
    var roll = moving ? Math.sin(beat) * p.roll : 0;
    var plant = moving ? .5 + .5 * Math.cos(2 * beat) : 0;
    var high = water ? water.immersion : climb ? Math.max(Math.abs(grade), load) : brush ? load : 0;
    var lean = load * cfg.roughLean * (1 - Math.max(0, -grade)) +
      Math.max(0, grade) * cfg.climbLean + Math.min(0, grade) * cfg.descentLean;
    lean += tired * c.tiredLean + (moving && sand ? c.sandDrag * load : 0);
    if (water) lean += water.immersion * fx.wading.brace;
    var resistance = water ? water.flow[0] * water.immersion * fx.wading.currentLean : 0;
    var sway = breath * (.25 + tired) * c.rollAngle;
    var r = it.pose = { size:size, x:away * roll, y:0, angle:0, pivot:0, stride:m.stride, high:high,
      fast:fast, plant:plant, sign:across < 0 ? -1 : 1, across:across, away:away, grade:grade };
    it.activity = !moving ? 'idle' : water ? 'ford' : climb ? grade < 0 ? 'descent' : 'climb' :
      brush ? 'brush' : sand ? 'sand' : tired >= c.tiredWalk ? 'tired' : it.gait;
    it.lean = 0; it.pitch = 0; it.heightScale = 1;
    it.sink = water ? size * p.sink * water.immersion : 0;
    if (it.onFoot) {
      it.lean = across * lean - resistance;
      r.angle = it.lean + sway;
      r.hike = moving && !fast && (climb || !!water || brush || sand || tired > 0);
      if (r.hike) {
        r.pivot = c.hip;
        r.lift = c.bootLift + high * c.kneeLift;
        r.staff = (climb || !!water) && (it.kind !== 'porter' || it.leader);
        r.y = (load * (cfg.crouch + plant * cfg.plantStep) + away * lean * .25) * c.hip;
        r.y -= (1 - plant) * (1 + high);
      }
      if (r.hike) r.y += breath * tired * c.breathDrop;
      else r.angle += breath * tired * c.rollAngle;
    } else if (it.rigid) {
      // 앞바퀴가 턱을 넘을 때 가볍게 들리고 뒷바퀴가 넘으면 반대로 기운다.
      var bump = it.kind === 'reindeer' ? cfg.sledPitch : cfg.wagonPitch;
      var bumpLoad = load + (fast ? c.fastBump : 0);
      r.angle = it.pitch = across * (Math.sin(beat * 2) * bump * bumpLoad - grade * cfg.slopePitch);
      r.y = moving ? (plant - .5) * bumpLoad * c.trotLift : 0;
    } else {
      var camel = it.kind === 'camel' || it.kind === 'camel2', gallop = fast && it.kind === 'horse' && it.speed >= c.gallopPx;
      r.gallop = gallop;
      var weight = it.kind === 'elephant' ? cfg.elephantLoad : cfg.riderLoad;
      it.lean = (across * lean - resistance) * weight;
      var tilt = moving ? (camel ? roll : Math.sin(beat * (gallop ? 1 : 2))) * c.rollAngle : sway;
      r.angle = it.pitch = across * (tilt - grade * c.climbPitch) + it.lean * .22;
      r.y = moving ? (plant - .5) * c.trotLift * weight * (fast ? p.fast : 1) : 0;
      if (gallop) r.y -= Math.max(0, Math.sin(beat)) * c.gallopLift;
      // 옆모습에서는 발굽과 무릎을 따로 잇는다. 비스듬한 방향은 가림 순서가 그려진 원화를 쓴다.
      if (moving && (it.direction === 2 || it.direction === 6)) r.legs = c.legs[it.kind];
    }
    return r;
  };

  function walker(ctx, it, r, c) {
    var hem = c.hem[it.appearance] || c.hem.porter;
    var coat = it.trousers || (it.leader ? it.gender === 'f' ? '#763e3a' : '#d6bf9d' : '#a47b51');
    var back = r.across < 0 ? 1 : -1;
    for (var i = 0; i < 2; i++) {
      var side = i ? -back : back, foot = step(it.phase + (side > 0 ? .5 : 0), r.stride, c.stance, r.lift);
      var hipX = r.x + side * r.away * it.motion.profile.width, hipY = r.y - c.hip;
      var x = hipX + foot.x * r.across, y = -c.ankle - foot.up - r.away * foot.x * .26;
      y -= foot.x * r.grade * .14;
      // 두 관절 사이의 거리로 무릎 위치를 구한다. 발이 높아지면 무릎이 앞쪽으로 접힌다.
      var dx = x - hipX, dy = y - hipY, d = Math.max(1, Math.hypot(dx, dy));
      var bend = Math.sqrt(Math.max(0, c.leg * c.leg - d * d / 4)) * r.across / d;
      var kx = hipX + dx / 2 + dy * bend, ky = hipY + dy / 2 - dx * bend;
      var boot = it.leather || (it.leader && it.gender === 'f' ? '#674238' : '#553727');
      limb(ctx, hipX, hipY, kx, ky, 6.3, 5.1, coat, !i);
      limb(ctx, kx, ky, x, y, 5.1, 3.5, boot, !i);
      // 장화 윗단은 무릎 바로 아래를 감싸고 바닥에 닿은 신발은 앞코가 뭉개지지 않도록 한다.
      ctx.save(); ctx.translate(kx,ky); ctx.rotate(Math.atan2(kx-x,y-ky));
      line(ctx,-2.55,1.3,2.55,1.3,1.8,'#38241b');
      line(ctx,-2.4,.7,2.4,.7,.85,i?'#896546':'#61402c');
      line(ctx,-1,2.6,-.8,(y-ky)*.69,.6,'#f7d39a40'); ctx.restore();
      var toe = x + r.across * c.toe, toeY = y + .8 - r.away * .5;
      line(ctx,x,y+1,toe,toeY+.3,3,'#281a15');
      limb(ctx,x,y,toe,toeY-.5,4.1,3.2,boot,!i);
      line(ctx,x-.75,y-.5,toe-.35,toeY-1.25,.7,'#edceb450');
    }
    if (r.staff) {
      var pole = step(it.phase, r.stride, c.stance, c.bootLift);
      var col = Math.min(it.direction,8-it.direction), hand = c.grip[it.appearance] || c.grip.crew_m;
      var grip = r.x + hand[col] * (it.direction > 4 ? -1 : 1);
      var tip = grip + r.across * (pole.x + c.staffAhead/2), ground = -pole.up - r.grade * c.staffAhead * .28;
      var top = tip + (grip-tip)*c.staff / Math.max(c.hip/2,ground+c.hip-r.y);
      line(ctx, tip, ground, top, ground - c.staff, 1.6, '#422c20');
      line(ctx, tip - .25, ground - 1, top - .25, ground - c.staff, .6, '#cfa86c');
    }
    return hem;
  }
  P.walker = walker;

  // 디딘 동안에는 지면에 대해 발이 정지한다. 공중에서는 발을 회수하고 다시
  // 땅에 닿을 때 발의 상대 속도가 디딘 발과 같아지도록 양 끝의 기울기를 맞춘다.
  function ramp(v) { return smooth(Math.max(0,Math.min(1,v))); }
  P.walkCycle = function (it,r,weight) {
    var fx=G.FX.party, c=fx.voyagers.walk, p=fx.pose, stance=p.stance;
    var phase=cycle(it.phase), beat=TAU*(phase-c.loadPhase), high=r.high;
    var load=it.motion.value, w=weight, k=Math.min(1, r.stride/G.FX.sprites.expedition.formation.follow.strides.foot);
    var carrying=it.kind==='porter'||!it.onFoot;
    var rise=c.rise*Math.cos(2*beat)*w*k;
    var sway=-Math.sin(beat)*w*c.sway;
    var shift=rise + r.y*fx.voyagers.sideBob + (c.hip-p.hip)*(1-w);
    var depth=c.depth, width=it.kind==='porter'?fx.march.porter.width:c.width;
    var arm=Math.cos(beat-TAU*c.armLag)*w*k*(1-load*c.strain)*(carrying?c.packSwing:1);
    var span=r.stride*w, lift=(c.lift+high*p.kneeLift)*w;
    var pose={y:shift,x:sway*r.away,arm:arm,legs:[],weight:w,beat:beat};
    for(var i=0;i<2;i++){
      var side=(i?1:-1)*r.sign, f=cycle(phase+(side>0?.5:0));
      var t=Math.max(0,(f-stance)/(1-stance)), swing=t*t*t*(10+t*(6*t-15));
      var along=(stance/2-f+swing)*span;
      // 발뒤꿈치부터 닿고, 뒤로 밀 때는 발끝을 축으로 뒤꿈치를 들고 나간다.
      var pitch=f<stance ? c.toeOff*ramp((f-c.rollAt)/(stance-c.rollAt))-c.heelStrike*(1-ramp(f/.10)) :
        c.toeOff-(c.toeOff+c.heelStrike)*ramp((t-.16)/.78);
      pitch*=w;
      var pivot=pitch>0?c.toe:-c.heel, sine=Math.sin(pitch), cos=Math.cos(pitch);
      var height=c.ankle*cos + pivot*sine + lift*Math.pow(Math.sin(t*Math.PI),2);
      var ankle=along+pivot*(1-cos)+c.ankle*sine;
      // 먼저 계산한 옆모습의 관절을 진행 방향으로 투영한다. 정면에서도 무릎이 거꾸로 꺾이지 않는다.
      var hip=c.hip-shift, gap=hip-height, dist=Math.max(1,Math.hypot(ankle,gap));
      var bend=Math.sqrt(Math.max(0,c.leg*c.leg-dist*dist/4))/dist;
      var knee=ankle*.5+gap*bend, kneeHeight=hip-gap*.5+ankle*bend;
      var lateral=side*width, offset=lateral*r.across*depth;
      var incline=r.away*depth+r.grade*.14;
      var ground=along+(c.toe-c.heel)/2;
      var leg={side:side,far:!i,contact:f<stance,along:along,pitch:pitch,
        groundX:lateral*r.away+ground*r.across,groundY:offset-ground*incline,
        hx:pose.x+lateral*r.away,hy:-hip+offset,
        kx:(lateral+sway*.43)*r.away+knee*r.across,ky:-kneeHeight-knee*incline+offset,
        x:lateral*r.away+ankle*r.across,y:-height-ankle*incline+offset};
      pose.legs.push(leg);
    }
    return pose;
  };

  function shoe(ctx,r,l,c,leather) {
    var front=Math.abs(r.away), len=c.toe*Math.abs(r.across)+front*1.93;
    var heel=c.heel+front*.35, sole=c.ankle;
    ctx.save();ctx.translate(l.x,l.y);ctx.scale(r.sign,1);
    if(front>.93){
      var y=r.away<0?sole+.5:sole-.56;
      ctx.fillStyle='#27180f';ctx.beginPath();ctx.ellipse(0,y-.7,2.08,1.04,0,0,TAU);ctx.fill();
      limb(ctx,0,-.86,0,y-1.65,3.12,3.94,leather,l.far);
      line(ctx,-1.51,.5,1.34,.5,.48,r.away<0?'#efbf804f':'#321f14');
      ctx.restore();return;
    }
    ctx.rotate(l.pitch*Math.abs(r.across)-r.away*.16*Math.abs(r.across)-r.grade*.09);
    // 굽, 아치, 발볼을 나누고 돌려 본 장화의 앞코는 짧고 둥글게 그린다.
    ctx.beginPath();ctx.moveTo(-heel,-2.1);
    ctx.quadraticCurveTo(-heel-.4,.05,-heel,sole-.32);
    ctx.lineTo(-.2,sole-.33);ctx.lineTo(.35,sole-.68);
    ctx.quadraticCurveTo(len*.75,sole-.1,len,sole-.56);
    ctx.quadraticCurveTo(len+.32,.18,Math.max(1.45,len*.67),-.08);
    ctx.lineTo(1.28,-1.42);ctx.lineTo(.88,-2.38);ctx.closePath();
    ctx.fillStyle=leather;ctx.fill();ctx.strokeStyle='#291a13';ctx.lineWidth=.36;ctx.stroke();
    line(ctx,-heel+.08,sole-.31,-.32,sole-.31,.62,'#261811');
    line(ctx,.22,sole-.42,len-.12,sole-.42,.49,'#271812');
    line(ctx,.96,-.12,Math.max(1.38,len*.79),.45,.52,l.far?'#90663666':'#ffdeac6b');
    ctx.restore();
  }
  P.walkLegs = function (ctx,it,r,pose) {
    var c=G.FX.party.voyagers.walk;
    pose.legs.forEach(function(l){
      var ink=it.trousers, leather=it.leather;
      limb(ctx,l.hx,l.hy,l.kx,l.ky,5.85,4.36,ink,l.far);
      // 장화 윗단과 무릎 사이에 바지 주름을 남긴다.
      var dx=l.x-l.kx,dy=l.y-l.ky,len=Math.hypot(dx,dy);
      var band=Math.min(.29,2.1/Math.max(1,len));
      limb(ctx,l.kx+dx*band,l.ky+dy*band,l.x,l.y,4.42,3.05,leather,l.far);
      ctx.save();ctx.translate(l.kx,l.ky);ctx.rotate(Math.atan2(-dx,dy));
      line(ctx,-1.64,.1,1.42,-.45,.64,'#24161166');
      line(ctx,-2.18,1.3,2.18,1.3,1.28,'#322015');
      line(ctx,-2,1.02,1.95,1.02,.54,l.far?'#704c32':'#ad7c4d');
      line(ctx,-1.25,2.2,-.85,len*.77,.57,'#ffd3a135');
      line(ctx,-1.52,len-1.35,1.24,len-1.12,.64,'#26190d77');ctx.restore();
      shoe(ctx,r,l,c,leather);
    });
  };

  function animal(ctx, it, r, c) {
    var a = r.legs, camel = it.kind === 'camel' || it.kind === 'camel2';
    // 먼 쪽 뒷발부터. 낙타는 같은 쪽 두 발, 속보는 대각선 두 발, 빠른 말은 앞뒤 한 쌍씩 딛는다.
    var gallop = r.gallop;
    var offsets = camel ? c.gait.pace : gallop ? c.gait.gallop : r.fast ? c.gait.trot : c.gait.walk;
    var stance = gallop ? c.gallopStance : c.stance;
    var length = Math.min(r.stride, a.belly * (gallop ? c.gallopReach : c.walkReach));
    for (var i = 0; i < 4; i++) {
      var near = i > 1, front = i % 2, width = a.thick * (near ? 1 : .9);
      var foot = step(it.phase + offsets[i], length, stance, c.bootLift + r.high * c.kneeLift);
      var joint = (a.joints[front] + (near ? 0 : (front ? -3 : 3))) * r.sign;
      var x = r.x + joint * Math.cos(r.angle) + a.belly * Math.sin(r.angle);
      var y = r.y - a.belly * Math.cos(r.angle) + joint * Math.sin(r.angle);
      var endX = x + foot.x * r.sign, endY = -foot.up - (near ? 0 : 2) - width * .43;
      if (gallop) endY += r.y;
      var bend = (front ? 1 : -1) * .68 * (foot.up + 2) * r.sign;
      var kx = (x + endX) / 2 + bend, ky = (y + endY) / 2;
      limb(ctx,x,y-width*.48,kx,ky,width*(front?1.5:1.85),width*.84,a.coat,!near);
      limb(ctx,kx,ky,endX,endY,width*.86,width*.55,a.sock,!near);
      // 발목의 가는 부분과 땅에 닿는 넓은 부분을 나눈다. 낙타는 발바닥이 길고 납작하다.
      ctx.save(); ctx.translate(endX,endY); ctx.scale(r.sign*width,width);
      ctx.rotate((kx-endX)*.025);
      ctx.fillStyle = a.hoof; ctx.beginPath(); ctx.moveTo(-.32,-.1);
      ctx.quadraticCurveTo(0,-.24,.28,-.12);
      ctx.quadraticCurveTo(camel ? .97 : .6,.03,camel ? .79 : .54,.39);
      ctx.quadraticCurveTo(.1,.5,-.4,.35); ctx.closePath(); ctx.fill();
      line(ctx,-.18,.01,.14,-.02,.1,'#edcaa43d'); ctx.restore();
    }
    return a.belly;
  }

  // 꼬리 끝은 원화의 털이 흐르는 방향으로 이어 주고 몸통과 함께 기울인다.
  function tail(ctx, it, r) {
    var a = r.legs, sway = Math.sin(TAU * it.phase);
    ctx.save(); ctx.scale(r.sign,1); ctx.translate(a.tail,-a.belly);
    var w = a.tailWidth, t = a.tailDrop, end = -w * .85 + sway * w * .26;
    var hair = ctx.createLinearGradient(-w,0,0,t);
    hair.addColorStop(0,a.tailLight); hair.addColorStop(.6,a.tailDark); hair.addColorStop(1,a.tailLight);
    ctx.fillStyle = hair; ctx.beginPath(); ctx.moveTo(0,-w*.7);
    ctx.quadraticCurveTo(-w*1.15,-w*.2,end,t);
    ctx.quadraticCurveTo(-w*.5,t*.72,0,t*.16); ctx.closePath(); ctx.fill();
    for (var i=1; i<4; i++) {
      ctx.strokeStyle = i%2 ? '#28180f66' : '#edcaa438'; ctx.lineWidth = .52;
      ctx.beginPath(); ctx.moveTo(-w*i/5,-2);
      ctx.quadraticCurveTo(-w*(i+1)/5,t*.36,end+(3-i)*.8,t-i*.4); ctx.stroke();
    }
    ctx.restore();
  }

  // 상체·짐칸은 형태를 바꾸지 않고 관절 또는 차축을 중심으로 돌린다.
  P.draw = function (ctx, it, body) {
    var r = it.pose, c = G.FX.party.pose, s = r.size, cut = 0;
    ctx.save(); ctx.scale(s, s); ctx.lineCap = 'round';
    if (r.hike) cut = walker(ctx, it, r, c);
    if (r.legs) cut = animal(ctx, it, r, c);
    ctx.translate(r.x, r.y - r.pivot); ctx.rotate(r.angle); ctx.translate(0, r.pivot);
    if (r.legs) tail(ctx, it, r);
    if (cut) {
      var width = it.cell[2] * it.scale / s, height = it.cell[3] * it.scale / s;
      var side = r.legs ? r.sign : 1;
      ctx.beginPath(); ctx.moveTo(-side*width,-height); ctx.lineTo(side*width,-height);
      if (r.legs) {
        // 꼬리를 남기고 허벅지 위쪽은 둥글게 이어 준다.
        var a = r.legs, edge = -cut, w = a.thick;
        ctx.lineTo(r.sign*width,edge-w);
        ctx.lineTo(a.nose*r.sign,edge-w);
        ctx.quadraticCurveTo(a.joints[1]*r.sign,edge+w*.6,0,edge);
        ctx.quadraticCurveTo(a.joints[0]*r.sign,edge+w*.25,a.tail*r.sign,edge-w*.56);
        ctx.quadraticCurveTo((a.tail-a.tailWidth*.5)*r.sign,edge+w*.4,(a.tail-a.tailWidth)*r.sign,edge-w*.12);
        ctx.lineTo(-r.sign*width,edge-w);
      } else {
        ctx.lineTo(width,-cut); ctx.lineTo(16,-cut-2);
        ctx.quadraticCurveTo(11,-cut+2,5,-cut+.2);
        ctx.quadraticCurveTo(0,-cut-2,-5,-cut+.2);
        ctx.quadraticCurveTo(-11,-cut+2,-16,-cut-2); ctx.lineTo(-width,-cut);
      }
      ctx.closePath(); ctx.clip();
    }
    ctx.scale(1 / s, 1 / s); body(ctx); ctx.restore();
  };
})(window.G = window.G || {});
