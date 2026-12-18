/* 육상전의 발 디딤과 대형. 실제 인원과 명령은 전투가 맡고, 그림은 전투 시계만 읽는다. */
(function (G) {
  'use strict';
  var A = G.LandWarPose = {}, TAU = Math.PI * 2, shadows = new Map();
  function clamp(n) { return Math.max(0, Math.min(n, 1)); }
  function ease(n) { n = clamp(n); return n*n*(3-2*n); }
  function config() { return G.FX.landwar.motion; }
  A.height = function (sp) {
    var S=G.FX.sprites, meta=G.Sprites.meta(sp.id), height=S.unitH;
    if (sp.mounted) height*=S.mountRatio[sp.mounted] || S.mountRatio['말'];
    if (sp.beast) {
      var b=S.animalRatio, ratio=b[meta.rows[sp.row]] || b.default;
      height*=Math.min(b.giantLimit,ratio*(sp.giant||1));
    }
    return height;
  };
  A.scale = function (sp) {
    var measured=G.FX.sprites.standingH[sp.id.replace(/_enemy$/,'')];
    return A.height(sp)/(measured && measured[sp.row] || G.Sprites.bodyH(sp.id,sp.row));
  };
  A.layout = function (u, sp, x, y, face, cannon, count) {
    var f = G.FX.landwar, m = f.motion, S = G.FX.sprites, mount = sp.mounted;
    if (!sp.giant && !sp.beast && !sp.party && G.LandSquad && G.LandSquad.cell(u) != null)
      return G.LandSquad.layout(u,x,y,face,count == null ? u.n : count);
    var cap = sp.giant || sp.party ? 1 : mount ? S.mountN[mount] || 2 : cannon ? 2 : sp.beast ? 3 : m.ranks[0]+m.ranks[1];
    var gap = mount ? S.mountGap[mount] || f.artilleryGap : cannon ? f.artilleryGap : sp.beast ? f.beastGap : f.infantryGap;
    var n = Math.min(cap, Math.ceil((count == null ? u.n : count)/4)), out = [];
    // 앞줄 가운데 빈틈에 뒷줄의 머리와 어깨가 보이게 한다.
    var width = n>m.ranks[0] ? Math.ceil(n/2) : n;
    for (var i=0; i<n; i++) {
      var back=i>=width, col=i%width, a=back?n-width:width;
      var across=(col-(a-1)*.5)*gap, dx=across+(back?-m.stagger:0);
      var dy=back?-m.backRank:0;
      dy+=across*(mount||cannon? .22:.14);
      if (mount && col===0 && n>1) dy-=5;
      out.push([x+dx*face,y+dy]);
    }
    return out;
  };
  A.rush = function (r) {
    if (!r) return [0,0];
    var f=G.FX.landwar, m=f.motion, t=r.t, load=r.heavy?m.heavyLoad:m.load, hit=f.chargeContact;
    var progress=clamp((t-load)/(hit-load)), retreat=ease((t-hit-m.contactHold)/(f.chargeLife-hit-m.contactHold));
    // 축을 낮추며 한 걸음 뒤로, 가속한 뒤 접촉점에 머물렀다가 흩어지지 않고 복귀한다.
    var k=progress*progress*(2-progress)-retreat;
    var coil=ease(t/load)*(1-ease(progress*3))*(r.heavy?m.advance.heavy:m.advance.cut);
    return [r.dx*k-r.face*coil,r.dy*k+Math.sin(k*Math.PI)*r.curve];
  };
  function pose(act,t) {
    return {act:act,time:t,frame:-1,x:0,y:0,tilt:0,height:1,stage:act,fold:0};
  }
  A.soldier = function (u, act, kind, sp, i, t) {
    var f=G.FX.landwar, m=f.motion, p=pose(act,u.actT||0), r=u.rush;
    var mounted=sp.mounted || sp.beast, artillery=kind==='cannon';
    var cols=G.LandSquad && !sp.beast ? G.LandSquad.front(u) : 3;
    var row=i>=cols?1:0, step=i%cols*m.stepPhase+row*m.rowPhase, lag=i*m.rankFollow;
    var seed=step+(u.lane||0)*.32+(u.line||0)*.13+(u.side==='en'? .41:0);
    var stride=mounted?m.mountStride:m.footStride;
    var at=p.time-(u.attackStart||0);
    if (act === 'victory') {
      var cheer = (t / f.squad.salute + seed) % 1;
      p.y = -Math.max(0, Math.sin(cheer * TAU)) * f.squad.rise * (artillery ? .12 : 1);
      p.tilt = Math.sin(cheer * TAU) * (artillery ? .01 : .08);
      p.act = 'ready'; p.frame = 0;
    } else if (act === 'defeat' || act === 'retreat') {
      p.act = 'walk'; p.stage = act; p.time = t * m.strideMax + step;
      p.y = -Math.abs(Math.sin(p.time * TAU)) * m.stepLift;
      p.tilt = artillery ? 0 : act === 'defeat' ? m.runTilt : m.stepTilt;
    } else if (act === 'reload') {
      // 장전: 총을 세워 꽂을대를 내리친다. 포는 포수들이 번갈아 움직인다. 그림은 사격 동작의 마지막 장(장전)을 쓴다.
      var ram=((u.reloadT||0)*f.fieldBattle.front.order.reloadBeat+seed)%1, down=Math.sin(ram*Math.PI);
      p.act='attack'; p.frame=3; p.stage='reload'; p.time=0;
      p.height=1-(artillery?.02:.05)*down; p.tilt=(artillery?0:-.04)+.05*down*(i%2?1:-1)*(artillery?.3:1); p.y=-1.5*down;
    } else if (act === 'aside') {
      p.act = 'walk'; p.stage = 'aside'; p.time = step + u.part;
      p.tilt = (i < cols ? -1 : 1) * m.stepTilt * u.part;
      p.y = -Math.abs(Math.sin(p.time * TAU)) * m.stepLift;
    } else if (act==='idle' || act==='ready') {
      var brace=act==='ready', b=f.breath, gun=artillery && i===1;
      var lungs=u.lungs==null?t/(brace?m.readyCycle:m.idleCycle):u.lungs;
      var cycle=(lungs*(1+.039*Math.sin(seed*17))+seed)%1;
      // 짧게 들이쉬고 길게 내쉰다. 돌격에서 돌아온 병사는 어깨도 크게 움직인다.
      var breath=-Math.cos(Math.PI*(cycle<b.mist?cycle/b.mist:1+(cycle-b.mist)/(1-b.mist)));
      var shift=Math.sin(TAU*cycle), size=gun?0:(mounted ? .48:1)*(1+b.strain*(u.exertion||0));
      p.time=lungs*b.rest+seed;
      p.height=1+size*b.lift*breath-(brace? .047:0);
      p.tilt=size*b.lean*shift+(brace?m.braceTilt*.43:0);
      p.x=gun?0:shift*m.weightShift;
      if(u.cold && !gun && cycle>b.mist)p.exhale=(cycle-b.mist)/(1-b.mist);
      if (brace) p.frame=0;
    } else if (act==='walk'||act==='back'||act==='charge'||(act==='attack' && r && at>m.meleeFollow+lag)) {
      var running=act==='charge', returning=r&&!running, progress=r?clamp(r.t/f.chargeContact):0;
      var load=(r&&r.heavy?m.heavyLoad:m.load)/f.chargeContact;
      var phase=(u.walked||0)/stride;
      if (r) {
        var offset=A.rush(r), steps=Math.hypot(offset[0],offset[1])/stride;
        phase=returning?Math.min(Math.max(0,at-m.contactHold)*m.strideMax,Math.max(0,Math.hypot(r.dx,r.dy)/stride-steps)):
          Math.min(steps,Math.max(0,progress-load)*f.chargeContact*m.strideMax);
      }
      p.time=phase+step;
      var beat=Math.sin(TAU*p.time), foot=mounted?Math.max(0,beat):Math.abs(beat);
      var lift=r?(running?f.gaitBob:m.returnLift):m.stepLift*clamp((u.moveSpeed||0)*m.settle/stride);
      p.y=-foot*lift*(artillery? .13:mounted?1.56:1);
      p.x=beat*(mounted?2:1); p.tilt=artillery?0:act==='back'?-m.stepTilt*.6:running?m.runTilt:m.stepTilt;
      if (running) {
        var crouch=ease(progress/load), go=ease((progress-load)/load), wind=ease((progress-m.braceAt)/(1-m.braceAt));
        p.stage=progress<load?'gather':progress<m.braceAt?r.heavy?'charge':'advance':'windup';
        if (progress<load) { p.act='ready'; p.frame=0; }
        if (progress>=m.braceAt) { p.act='attack'; p.frame=0; }
        p.height-=.066*(crouch*(1-go)+wind);
        p.tilt=(m.runTilt*go*(r.heavy?1:.7)-m.stepTilt*(1-go))*(1-wind);
        p.x-=(i%cols)*m.stagger*.5*Math.sin(progress*Math.PI);
        p.y*=go*(1-wind);
      } else if (returning) {
        p.act='back'; p.stage='return'; p.tilt=-m.stepTilt*(1-ease(at/(f.chargeLife-f.chargeContact)));
      }
    } else if (act==='attack') {
      if (u.attackKind==='melee'||u.attackKind==='counter') {
        var hit=u.attackKind==='counter'?at-f.release:at;
        var delay=Math.min(lag,m.meleeHold*.8), age=hit-delay, thrust=m.advance[mounted?'heavy':kind]||m.advance.cut;
        p.frame=age<0?0:age<m.meleeHold?1:age<m.meleeFollow?2:3;
        p.stage=['windup','impact','follow','recover'][p.frame];
        var push=age<0?0:1-ease(age/m.meleeFollow);
        p.x=push*thrust; p.tilt=push*m.braceTilt; p.height-=.045*push;
      } else {
        var fire=at-i*f.volleyGap, aim=(m.aim[kind]||m.aim.throw)*f.release;
        var kick=clamp((fire-f.release)/f.recoilHold);
        var recoil=Math.sin(Math.sqrt(kick)*Math.PI), raise=ease(fire/aim);
        p.act=fire<aim?'idle':'attack';
        p.frame=fire<f.release?0:fire<f.release+f.recoilHold?1:fire<f.reloadAt?2:3;
        p.stage=fire<aim?'prepare':['aim','release','recoil','reload'][p.frame];
        p.x=-(m.recoil[kind]||m.recoil.throw)*recoil;
        p.tilt=(artillery?-.026:-m.braceTilt)*recoil;
        p.height-=.05*recoil+.034*raise*(1-ease((fire-aim)/(f.release-aim)));
      }
    } else if (act==='hurt' || act==='blocked') {
      var block=act==='blocked', age=clamp((p.time-lag*.5)/m.hurtLife), peak=mounted? .25:.19;
      var flinch=ease(age/peak)*(1-ease((age-peak)/(1-peak)));
      p.act=block?'ready':age>.68?'idle':'hurt';p.frame=0;
      p.stage=block?'block':age<peak?'flinch':'balance';
      p.tilt=-m.hurtLean*flinch*(block? .35:artillery? .15:.8);
      p.height-=(block? .075:.09)*flinch;
      p.x=-m.pushBack*flinch*(block? .34:u.hardHit?1.4:1);
    }
    return p;
  };
  // 넘어지는 병사는 타격 시점의 위치에서 독립적으로 움직인다. 산 사람의 대형이 바뀌어도 끌려가지 않는다.
  A.fall = function (d) {
    var m=config(), k=m.fall, large=d.sp.mounted||d.sp.beast, gun=d.cannon;
    var q=clamp(d.t/d.duration), p=pose('hurt',Math.max(0,d.t));
    var buckle=ease((q-.12)/.48), land=ease((q-.29)/.45), settle=ease((q-.74)/.26);
    p.stage=q<.16?'flinch':q<.48?'buckle':q<.74?'fall':'ground';
    p.x=-k.skid*(d.hard?1.28:.78)*ease(q/.7);
    p.y=-(d.hard?4:1.5)*Math.sin(Math.PI*clamp(q/.52));
    p.tilt=-m.hurtLean*ease(q/.17)*(1-land);
    p.fold=gun||large?0:buckle;
    p.tilt+=land*d.side*(gun? .12:large? .42:k.tilt);
    p.height=1-buckle*(gun? .08:large? .52:.1)+.044*Math.sin(Math.PI*settle);
    if (d.launched) {
      var b=G.FX.landwar.fieldBattle;
      p.x-=b.launchDistance*ease(q);
      p.y-=b.launchHeight*Math.sin(Math.PI*q);
      p.tilt+=d.side*Math.PI*ease(q);
    }
    p.land=land;
    p.side=d.side;
    p.alpha=1-ease((d.t-d.duration-k.hold)/k.fade);
    return p;
  };
  // 시트의 투명 윤곽으로 그림자만 만들어 돌려 쓴다. 앞줄·뒷줄의 발 위치는 각자 고정한다.
  A.shadow = function (ctx, sp, frame, x, y, k, face, alpha) {
    var s=G.Sprites, id=sp.id, m=s.meta(id), sh=config().shadow;
    if (!m || !s.ready(id)) return;
    var key=id+'/'+sp.row+'/'+frame, im=shadows.get(key), scale=sh.size/Math.max(m.cw,m.ch);
    if (!im) {
      im=document.createElement('canvas'); im.width=im.height=sh.size;
      var c=im.getContext('2d');
      s.draw(c,id,sp.row,frame,m.px*scale,m.py*scale,scale);
      c.globalCompositeOperation='source-in'; c.fillStyle='#171a22'; c.fillRect(0,0,im.width,im.height);
      if (shadows.size>=sh.cache) shadows.delete(shadows.keys().next().value);
      shadows.set(key,im);
    }
    ctx.save(); ctx.translate(x,y); ctx.transform(face,0,-sh.lean,-sh.rise,0,0);
    ctx.globalAlpha*=sh.opacity*alpha;
    ctx.drawImage(im,-m.px*k,-m.py*k,k*im.width/scale,k*im.height/scale);
    ctx.restore();
  };
  A.paint = function (c, sp, p, frame, x, y, k, face) {
    var s=G.Sprites;
    c.save(); c.translate(x+p.x*face,y+p.y); c.scale(face,1);
    if (p.alpha!=null) c.globalAlpha*=p.alpha;
    if (sp.party) {
      c.rotate(p.tilt);c.scale(1,p.height);
      s.drawParty(c,sp.party,2,frame,0,0,k);
    } else if (p.fold>0 && s.meta(sp.id).hd) {
      // 발·무릎·허리의 경계선을 공유해 넘어지며 다리를 접어도 옷과 팔다리가 갈라지지 않는다.
      var h=G.FX.sprites.unitH, joint=h*.225;
      var fall=config().fall, bend=p.fold*fall.bend*(1-.56*p.land)*-p.side;
      c.save();c.globalAlpha*=fall.contactShade*p.fold;
      c.fillStyle='#191b22';c.beginPath();
      c.ellipse(h*.36*Math.sin(p.tilt),0,h*.47,h*.085,0,0,TAU);c.fill();c.restore();
      c.translate(0,-h*.085*p.land);
      c.rotate(p.tilt);c.scale(1-.18*p.land,p.height);
      var leg=1-p.fold*(.64-.48*p.land);
      function segment(bottom,top,lean,length) {
        c.save();c.transform(1,0,-lean,length,0,0);
        c.beginPath();c.rect(-h*3,bottom-top-.35,h*6,top-bottom+.7);c.clip();
        s.draw(c,sp.id,sp.row,frame,0,bottom,k,false);c.restore();
        c.translate(lean*(top-bottom),-length*(top-bottom));
      }
      c.translate(0,h*.25);segment(-h*.25,0,0,1);
      segment(0,joint,bend,leg);
      segment(joint,2*joint,-bend,leg);
      segment(2*joint,3*h,0,1);
    } else {
      c.rotate(p.tilt);c.scale(1,p.height);
      s.draw(c,sp.id,sp.row,frame,0,0,k,false);
    }
    c.restore();
  };
  A.flag = function (c,u,x,y,face,t,extent) {
    var m=config(), g=m.guidon, s=u.leader?1.12:.84;
    var h=g.height+(extent||0), w=g.width, phase=g.wind*t+x*.05;
    c.save(); c.translate(x-face*g.offset,y-6); c.scale(-face*s,s);
    c.fillStyle='#392a1d'; c.fillRect(-1,-h,2,h);
    c.fillStyle=m.colors.trim;c.fillRect(-.55,-h,.65,h-2);
    c.beginPath();c.moveTo(0,-h-6);c.lineTo(2,-h-2);c.lineTo(0,-h);c.lineTo(-2,-h-2);c.fill();
    c.translate(0,-h);
    function wave(a){return Math.sin(phase-3*a)*2*a+a*1.6;}
    c.beginPath();c.moveTo(0,0);
    for(var j=1;j<=8;j++) c.lineTo(j*w/8,wave(j/8));
    c.lineTo(w*.73,7+wave(.73));
    for(var i=8;i>=0;i--) c.lineTo(i*w/8,14+wave(i/8));
    c.closePath(); c.fillStyle=m.colors[u.ally?'ally':u.side];c.fill();
    c.lineWidth=.85;c.strokeStyle=m.colors.trim;c.stroke();
    c.translate(7,7+wave(.32));c.rotate(Math.PI/4);c.fillStyle=u.leader?'#ffd273':'#ffefd4';
    c.fillRect(-2.35,-2.35,4.7,4.7);if(u.leader)c.strokeRect(-3.8,-3.8,7.6,7.6);
    c.restore();
  };
})(window.G = window.G || {});
