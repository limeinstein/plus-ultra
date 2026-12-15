/* 전열 맨 앞 병사 한 명을 부대장으로 그린다. 발밑·돌격·피격은 대형과 같은 시계를 쓴다. */
(function (G) {
  'use strict';
  var O = G.LandOfficers = {}, K = G.FX.landwar.officer;
  // 그림판, 줄, 장수 빛깔, 타격 자취
  var roles = {
    guan_yu:['shu',0,'#54f4bd','cut'], zhang_fei:['shu',1,'#ff8749','thrust'],
    zhao_yun:['shu',2,'#8feaff','thrust'], liu_bei:['shu',3,'#ffda6b','twin'],
    athos:['swords',0,'#b4dcff','cut'], porthos:['swords',1,'#ffb74f','crush'],
    aramis:['swords',2,'#a6ffe5','thrust'], d_artagnan:['swords',3,'#68c0ff','twin'],
    zhuge_liang:['voyagers',0,'#8ef0ea','wind'], sy_hook:['voyagers',1,'#ff8970','hook'],
    don_quixote:['voyagers',2,'#ffe8a0','thrust'], sancho_panza:['voyagers',3,'#c7ef72','crush']
  };
  function key(id) { return 'sprites/lw_'+roles[id][0]; }
  function image(id) { return roles[id] && G.Img.get(key(id)); }
  function clamp(t) { return Math.min(1,Math.max(0,t)); }
  function ease(t) { t=clamp(t);return t*t*(3-2*t); }
  O.has = function (u) { return u.side==='me' && !!roles[u.cmdr]; };
  O.preload = function (units) {
    G.Img.want('sprites/lw_powder');
    units.forEach(function (u) {
      if (!O.has(u)) return;
      G.Img.want(key(u.cmdr));
      if (G.BALANCE.landwar.relief.callers.includes(u.cmdr)) G.Img.want(key('zhao_yun'));
    });
  };
  function figure(c,id,frame,size) {
    c.drawImage(image(id),frame*256,roles[id][1]*256,256,256,-size/2,-size*244/256,size,size);
  }
  function ellipse(c,x,y,w,h) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2);
  }
  function light(c,r,color) {
    var g=c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);
  }
  O.member = function (c,u,s,face,t) {
    if (!O.has(u) || !image(u.cmdr)) return false;
    if (u.detached) return true;
    var p=s.p, stage=p.stage, call=u.signalUntil>t, attack=u.act==='attack';
    var run=['charge','advance','return','walk','aside','retreat','defeat'].includes(stage);
    var pose=run?1:['impact','follow','release','recoil'].includes(stage)?3:
      ['windup','gather','aim','victory'].includes(stage)?2:0;
    if (call && !attack && !u.rush && stage==='idle') pose=u.signalUntil-t>K.skillLife*.6?2:3;
    var active=call||attack||!!u.rush, size=active?K.activeSize:K.size;
    var x=s.x+face*(p.x+(active&&!u.part?K.step:0)), y=s.y;
    c.save(); c.translate(x,y); c.scale(face,1);
    ellipse(c,-2,0,active?19:14,4);
    c.fillStyle='rgba(21,17,11,.55)'; c.fill();
    c.strokeStyle=roles[u.cmdr][2]; c.lineWidth=active?2:1; c.stroke();
    if(active){
      c.save(); c.translate(0,-size*.39); c.globalAlpha*=.52; light(c,size*.65,roles[u.cmdr][2]); c.restore();
    }
    c.translate(0,p.y);c.rotate(p.tilt);c.scale(1,p.height);
    figure(c,u.cmdr,pose,size);
    c.restore();
    return true;
  };
  // 화면 위쪽의 짧은 이름띠. 카메라와 무관하게 움직이고 마지막 동작 뒤에 사라진다.
  O.sign = function (c,e,font) {
    var p=e.t/e.life, id=e.id, col=roles[id][2];
    c.save();c.globalAlpha*=Math.min(1,.45+p*6,(1-p)*6);
    c.translate(14-40*(1-ease(p*7)),10);
    var g=c.createLinearGradient(0,0,325,0);
    g.addColorStop(0,'#0a1721');g.addColorStop(.67,'#162229ef');g.addColorStop(1,'#0e161d00');
    c.fillStyle=g;c.beginPath();c.moveTo(9,2);c.lineTo(323,2);c.lineTo(292,28);c.lineTo(310,30);c.lineTo(265,68);c.lineTo(0,68);c.fill();
    c.fillStyle=col;c.fillRect(9,2,255,2);c.fillRect(0,67,224,1);
    if(image(id)) { c.save();c.translate(46,73);figure(c,id,3,85);c.restore(); }
    c.textAlign='left';c.fillStyle=col;c.font=font(800,15);c.fillText(e.name,90,25,180);
    c.fillStyle='#fff2cd';c.font=font(900,23);c.fillText(e.action,89,54,177);
    c.restore();
  };
  O.strike = function (list,id,x,y) {
    G.LandWarFx.push(list,{kind:'officerHit',id:id,x:x,y:y,t:0,life:K.hitLife});
  };
  function sweep(c,p,col,style) {
    c.save();c.globalAlpha*=1-p;c.globalCompositeOperation='lighter';
    c.lineCap='round';c.lineWidth=2;c.strokeStyle=col;
    var r=30+ease(p*2)*26;
    if(style==='thrust'){
      for(var n=-1;n<=1;n++){
        c.beginPath();c.moveTo(-67,n*12+7);c.lineTo(r,2*n-10);c.stroke();
      }
    }else if(style==='crush'){
      for(var j=0;j<3;j++){ellipse(c,0,0,r-j*12,r*.55-j*5);c.stroke();}
    }else{
      for(var i=0;i<(style==='twin'?2:1);i++){
        c.save();if(i)c.scale(1,-1);
        c.rotate(-.75+p*.75);c.beginPath();c.moveTo(-r,-r*.85);
        c.bezierCurveTo(r,-r*.7,r,r*.54,-r*.5,r);
        c.bezierCurveTo(r*.58,r*.23,r*.48,-r*.43,-r,-r*.85);
        c.fillStyle=col;c.fill();c.restore();
      }
      if(style==='hook'){c.beginPath();c.arc(8,0,r*.56,-1.5,3.3);c.stroke();}
    }
    light(c,38*(1-p),'#ffe197');c.restore();
  }
  function aura(c,p,col,kind){
    var heal=kind==='heal', roar=kind==='silence', r=roar?140:58;
    c.globalCompositeOperation='lighter'; c.globalAlpha*=Math.sin(Math.PI*Math.sqrt(p));
    c.strokeStyle=col;c.lineWidth=2;c.fillStyle=col;
    // 일사불란의 표적에는 네 방향에서 검광이 모이고 포르토스 앞에는 방패가 솟는다.
    if(kind==='mark'){
      c.translate(0,-32);var d=80-57*ease(2*p);
      for(var j=0;j<4;j++){
        c.rotate(Math.PI/2);c.beginPath();c.moveTo(d,0);c.lineTo(d+32,4);c.lineTo(d+32,-4);c.fill();
      }
      ellipse(c,0,0,d,d);c.stroke();return;
    }
    if(kind==='taunt'){
      c.save();c.translate(r,-K.shieldHeight*.5);c.scale(ease(4*p),ease(4*p));
      var w=K.shieldWidth,h=K.shieldHeight;
      c.beginPath();c.moveTo(-w,-h*.43);c.lineTo(0,-h*.65);c.lineTo(w,-h*.43);
      c.quadraticCurveTo(w,h*.2,0,h*.58);c.quadraticCurveTo(-w,h*.2,-w,-h*.43);
      c.stroke();c.globalAlpha*=.23;c.fill();c.restore();
    }
    // 동남풍은 깃털 부채 쪽에서 시작해 적진으로 흐른다.
    if(kind==='barrage'){
      for(var a=0;a<9;a++){
        c.save();c.translate(59,-33);c.rotate((a-4)*.09-.2);
        var reach=K.windLength*ease(p),curl=Math.cos(p*7+a)*28;
        c.globalAlpha*=.55;c.beginPath();c.moveTo(0,0);
        c.bezierCurveTo(reach*.4,curl,reach*.65,-curl,reach,0);c.stroke();
        c.translate(reach,0);light(c,8,'#ffce69');c.restore();
      }
    }
    for(var i=0;i<3;i++){
      var v=(p+i/3)%1;
      ellipse(c,0,roar?-31:-v*17,r*(.24+v),r*(.24+v)*(roar ? .51 : .24)); c.stroke();
    }
    for(i=0;i<14;i++){
      var t=(i*.618+p)%1, x=Math.sin(i*41+p*3)*48, y=-t*83;
      c.fillRect(x-1,y-3,2,6);if(heal)c.fillRect(x-3,y-1,6,2);
    }
    c.translate(0,-22);c.globalAlpha*=.5;light(c,54,col);
  }
  O.draw = function (c,e) {
    if (!['officerHit','command','relief'].includes(e.kind)) return false;
    var p=clamp(e.t/e.life), role=roles[e.id];
    c.save();
    if(e.kind==='relief'){
      var run=e.t/K.reliefRun, back=(e.t-K.reliefRun)/K.reliefBack;
      var f=ease(run)-ease((back-.15)/.85), x=e.x+(e.toX-e.x)*f, y=e.y+(e.toY-e.y)*f;
      c.translate(x,y);c.globalAlpha*=Math.min(1,p*9,(1-p)*6);
      c.fillStyle='#221a1588';ellipse(c,0,0,26,6);c.fill();
      c.strokeStyle='#c3eeff';c.lineWidth=2; c.stroke();
      c.translate(0,-Math.abs(Math.sin(f*18))*3);
      c.save();c.translate(0,-34);c.globalAlpha*=.54;light(c,55,role[2]);c.restore();
      if(image(e.id))figure(c,e.id,back>.22?1:run>=1?3:run>.82?2:1,K.reliefSize);
      c.translate(0,-34); c.globalCompositeOperation='lighter';c.globalAlpha*=.46;
      c.strokeStyle=role[2];c.lineWidth=3;
      for(var k=0;k<5;k++){
        c.beginPath(); c.moveTo(0,k*5); c.lineTo((back>.22?1:-1)*(46+14*k),k*6+4); c.stroke();
      }
    }else{
      c.translate(e.x,e.y);
      if(e.kind==='command')aura(c,p,e.color||role[2],e.mode);
      else sweep(c,p,role[2],role[3]);
    }
    c.restore();return true;
  };
})(window.G = window.G || {});
