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
  var C=G.LandCaptains, M=G.FX.landwar.captains;
  function clamp(t) { return Math.min(1,Math.max(0,t)); }
  function ease(t) { t=clamp(t);return t*t*(3-2*t); }
  function regional(row) {return 'region_'+row;}
  // 기존 전용 장수와 새 지휘관이 한 그림 좌표계를 쓴다.
  function role(id) {
    if(roles[id])return roles[id];
    var local=id.indexOf('region_')===0;
    var n=local?Number(id.slice(7)):C.row(id), index=(n+1)%M.colors.length;
    var kind=G.LANDWAR_SK&&!local?G.LANDWAR_SK.of(id).kind:'';
    var color={heal:'#8effbb',gauge:'#ffe082',curse:'#cda0ff',stun:'#ffac72',shield:'#74d7ff',fort:'#74d7ff'}[kind];
    return roles[id]=[C.key(n).slice(11),n%4,color||M.colors[index],
      ({pierce:'thrust',raid:'thrust',cleave:'twin',burst:'crush',counter:'crush'})[kind]||'cut',192];
  }
  function key(id) { return 'sprites/lw_'+role(id)[0]; }
  // 전용 그림이 없는 동료만 같은 문화권의 옷 위에 그 인물의 무릎상 색을 입힌다.
  var costumes=new Map();
  O.release=function(){costumes.clear();};
  function image(id) {
    if(costumes.has(id))return costumes.get(id);
    var base=G.Img.get(key(id)), palette=G.LAND_CAPTAIN_COLORS[id];
    if(!base){G.Img.want(key(id));return null;}
    if(!palette||C.people.includes(id)||role(id)[4]!==192)return base;
    // 네 줄짜리 원화에서 색을 입힐 한 사람의 동작만 보관한다.
    var cv=document.createElement('canvas'),c=cv.getContext('2d');
    cv.width=base.width;cv.height=192;
    var y=role(id)[1]*192;
    c.drawImage(base,0,y,cv.width,192,0,0,cv.width,192);
    c.globalCompositeOperation='source-atop';
    var fabric=c.createLinearGradient(0,0,0,192);
    fabric.addColorStop(.23,palette[1]+'00');fabric.addColorStop(.37,palette[1]+'73');
    fabric.addColorStop(.75,palette[1]+'45');fabric.addColorStop(.94,palette[1]+'00');
    c.fillStyle=fabric;c.fillRect(0,0,cv.width,192);
    if(costumes.size>=16)costumes.delete(costumes.keys().next().value);
    costumes.set(id,cv);return cv;
  }
  O.actor=function(u){return u.captain||u.cmdr;};
  O.has=function(u){return u.side==='me' && !!O.actor(u);};
  O.identity=function(u){
    if(O.has(u))return O.actor(u);
    var n=C.local(u);
    return n<0?null:regional(n);
  };
  O.preload = function (units) {
    G.Img.want('sprites/lw_powder');
    units.forEach(function (u) {
      var id=O.identity(u);
      if(!id)return;
      G.Img.want(key(id));
      if(u.leader&&u.cmdr)G.Img.want(key(u.cmdr));
      var relief=G.BALANCE.landwar.relief.callers.includes(id);
      if(C.mount(u)>=0||relief||id==='don_quixote'||id==='zhao_yun')G.Img.want(C.key(72));
      if(relief)G.Img.want(key('zhao_yun'));
    });
  };
  function figure(c,id,frame,size) {
    var info=role(id),d=info[4]||256;
    var src=image(id), y=costumes.has(id)?0:info[1]*d;
    var pic=G.LandSquad&&G.LandSquad.frameImage(c,src,frame*d,y,d,d,size,size);
    if(pic)c.drawImage(pic,-size/2,-size*244/256,size,size);
    else c.drawImage(src,frame*d,y,d,d,-size/2,-size*244/256,size,size);
  }
  function ellipse(c,x,y,w,h) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2);
  }
  function light(c,r,color) {
    var g=c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);
  }
  // 안장 위치를 기준으로 몸통과 고삐 쪽 다리를 따로 얹는다. 탈것과 지휘관은 각자 다른 박자로 움직인다.
  function mounted(c,id,m,pose,phase,active,branch,ally,up){
    var f=pose===1?M.stride[Math.floor(phase*4)%4]:0;
    var img=G.Img.get(C.key(72)), w=M.mount, z=M.rider*(active?1.1:1);
    var saddle=M.saddle[m],x=saddle[0],y=-saddle[1]+(f===2?7:f===3?4:0);
    if(branch==='cav'){
      c.save();c.translate(x,y+12);kit(c,branch,ally,pose,M.rider,phase,false,up);c.restore();
    }
    var pic=G.LandSquad&&G.LandSquad.frameImage(c,img,f*192,m*192,192,192,w,w);
    if(pic)c.drawImage(pic,-w*.5,-w*183/192,w,w);
    else c.drawImage(img,f*192,m*192,192,192,-w*.5,-w*183/192,w,w);
    c.save();c.translate(x,y);
    if(branch==='bow'){
      c.save();c.translate(-4,11);kit(c,branch,ally,pose,M.rider,phase,false,up);c.restore();
    }
    if(branch==='drg'){
      c.save();c.translate(-1,24);kit(c,branch,ally,pose,M.rider,phase,false,up);c.restore();
    }
    // 고삐 쪽 무릎과 등자를 안장에 붙인다. 달릴 때만 장화 끝이 약간 들린다.
    var toe=f?Math.sin(phase*Math.PI*2)*1.4:0;
    c.save();c.beginPath();c.rect(-z,-z,z*2,z+3);c.clip();
    if(pose===1)c.rotate(.12);
    c.translate(0,z*.40);figure(c,id,pose===1?0:pose,z);c.restore();
    var leather=c.createLinearGradient(2,0,9,2);
    leather.addColorStop(0,'#1a1518');leather.addColorStop(.44,'#815230');leather.addColorStop(1,'#251a17');
    c.fillStyle=leather;c.strokeStyle='#291913';c.lineWidth=.6;
    c.beginPath();c.moveTo(-4,-1);c.quadraticCurveTo(3,-1,8,4);
    c.lineTo(6+toe,13);c.quadraticCurveTo(10+toe,14,9+toe,15.6);
    c.lineTo(2+toe,15.6);c.lineTo(3,6);c.quadraticCurveTo(-4,5,-4,-1);c.fill();c.stroke();
    c.strokeStyle='#cfad65';c.lineWidth=.8;c.beginPath();c.moveTo(3,6);c.lineTo(8,5);
    c.moveTo(0,2);c.lineTo(3+toe,16);c.lineTo(8+toe,16);c.lineTo(8+toe,13);c.stroke();
    c.restore();
  }
  function badge(c,kind,up){
    // 병종의 작은 표식. 짧은 돌격선, 사격 조준점, 포격의 세 점, 제독의 별.
    c.save();c.strokeStyle=up?'#ffe292':'#f7e9cc';c.fillStyle=c.strokeStyle;c.lineWidth=1.25;
    if(kind==='art'){
      for(var i=-1;i<=1;i++){ellipse(c,i*5,-1+Math.abs(i)*2,1.65,1.65);c.fill();}
    }else if(kind==='gun'||kind==='drg'){
      ellipse(c,0,0,4,2.4);c.stroke();c.fillRect(-7,-.5,14,1);c.fillRect(-.5,-4,1,8);
    }else if(kind==='adm'){
      for(var j=0;j<4;j++){c.rotate(Math.PI/2);c.beginPath();c.moveTo(-2,0);c.lineTo(0,6);c.lineTo(2,0);c.fill();}
    }else{
      c.beginPath();c.moveTo(-6,-2);c.lineTo(0,2);c.lineTo(6,-2);c.stroke();
      if(kind==='cav'){c.translate(0,-3);c.stroke();}
    }
    c.restore();
  }
  function kit(c,kind,ally,pose,z,t,front,up){
    c.save();c.scale(z/65,z/65);
    var paint=ally?'#20558a':'#9d332b',trim=up?'#ffdb72':'#eed4a4';
    c.lineWidth=1.25;c.strokeStyle=trim;c.fillStyle=paint;
    if(!front&&(kind==='art'||kind==='adm'||kind==='cav')){
      var h=kind==='adm'?60:kind==='art'?57:50;
      var wave=2*Math.sin(t*6);
      c.translate(-10,0);c.strokeStyle='#543929';c.lineWidth=2;
      c.beginPath();c.moveTo(0,-14);c.lineTo(0,-h);c.stroke();
      c.strokeStyle=trim;c.lineWidth=.8;
      c.beginPath();c.moveTo(0,-h+2);c.quadraticCurveTo(-8,-h-1,-21,-h+wave);
      c.lineTo(-15,-h+6+wave);c.lineTo(-20,-h+12+wave);c.lineTo(0,-h+14);c.closePath();c.fill();c.stroke();
      c.fillStyle=trim;
      if(kind==='art')for(var i=0;i<3;i++){ellipse(c,-6-i*3,-h+7,1,1);c.fill();}
      else{c.translate(-8,-h+7);c.rotate(Math.PI/4);c.fillRect(-2,-2,4,4);}
    }else if(!front&&kind==='bow'){
      c.translate(-9,-29);c.rotate(-.38);
      c.lineWidth=1;
      for(var a=-1;a<=1;a++){
        c.beginPath();c.moveTo(a*2,0);c.lineTo(a*3,-15);c.stroke();
        c.fillRect(a*3-1,-15,2,4);
      }
      c.fillStyle='#683f29';c.fillRect(-4,-6,8,18);c.strokeRect(-4,-6,8,18);
      c.fillStyle=paint;c.fillRect(-4,-4,8,3);
    }else if(!front&&(kind==='gun'||kind==='drg')){
      //  등 뒤의 탄약 가방과 띠가 몸의 기울기를 따른다.
      c.translate(-9,-25);c.rotate(-.3);
      c.fillStyle='#583b28';c.fillRect(-5,-10,9,19);c.strokeRect(-5,-10,9,19);
      c.fillStyle=paint;c.fillRect(-5,-7,9,6);
      for(var j=0;j<3;j++){c.fillStyle=trim;c.fillRect(-4+j*2.5,-6,1.3,4);}
    }else if(front&&kind==='inf'){
      c.translate(pose===3?-7:-4,-22);c.rotate(pose===2?-.37:.15);
      c.beginPath();c.moveTo(-7,-8);c.lineTo(6,-9);c.quadraticCurveTo(9,6,0,11);c.quadraticCurveTo(-7,8,-7,-8);c.fill();c.stroke();
      c.fillStyle=trim;c.rotate(Math.PI/4);c.fillRect(-2,-2,4,4);
    }
    c.restore();
  }
  O.member = function (c,u,s,face,t,aide) {
    var id=aide?u.cmdr:O.identity(u);
    if(!id||!image(id))return false;
    if(!aide&&u.detached)return true;
    var p=s.p,stage=p.stage,call=!aide&&u.signalUntil>t,attack=u.act==='attack';
    var run=['charge','advance','return','walk','back','aside','retreat','defeat'].includes(stage);
    var pose=run?1:['impact','follow','release','recoil'].includes(stage)?3:
      ['windup','gather','aim','victory'].includes(stage)?2:0;
    if(call&&!attack&&!u.rush&&stage==='idle')pose=u.signalUntil-t>K.skillLife*.6?2:3;
    var active=!aide&&(call||attack||!!u.rush), named=O.has(u)||u.leader;
    var size=aide?M.aide:named?(active?K.activeSize:K.size):(active?K.size:M.rank);
    var x=s.x+face*(p.x+(active&&!u.part&&!u.troop?K.step:0)),y=s.y;
    var mount=C.mount(u), ally=u.side==='me', col=named&&ally?role(id)[2]:ally?'#62c5ff':'#ff916b';
    c.save();c.translate(x,y);c.scale(face,1);
    ellipse(c,-2,0,active?19:14,4);
    c.fillStyle='rgba(21,17,11,.55)';c.fill();
    if (!u.troop) { c.strokeStyle=col;c.lineWidth=active?2:1;c.stroke(); }
    if(active){
      c.save();c.translate(0,-size*.39);c.globalAlpha*=.46;light(c,size*.65,col);c.restore();
    }
    if(!aide && !u.troop){
      c.save();c.translate(0,4);
      c.fillStyle=ally?'#164470':'#70261d';ellipse(c,0,0,9,4);c.fill();
      badge(c,u.type||({missile:'gun',horsearcher:'drg'})[u.cls]||u.cls,u.up);
      c.restore();
    }
    c.translate(0,p.y);c.rotate(p.tilt);c.scale(1,p.height);
    var branch=u.type||(u.leader?'adm':({pike:'inf',blade:'inf',missile:'gun',horsearcher:'drg'})[u.cls]||u.cls);
    if(!u.leader&&u.weapon==='bow')branch='bow';
    if(mount>=0&&G.Img.get(C.key(72)))mounted(c,id,mount,pose,p.time,active,aide?null:branch,ally,u.up);
    else{
      if(run){c.translate(0,-M.strideBob*Math.abs(Math.sin(p.time*Math.PI*2)));c.rotate(.046*Math.sin(p.time*Math.PI*2));}
      if(pose===2)c.rotate(-.11);
      if(pose===3)c.rotate(.10);
      if(!aide)kit(c,branch,ally,pose,size,t,false,u.up);
      figure(c,id,pose,size);
      if(!aide)kit(c,branch,ally,pose,size,t,true,u.up);
    }
    c.restore();return true;
  };
  // 화면 위쪽의 짧은 이름띠. 카메라와 무관하게 움직이고 마지막 동작 뒤에 사라진다.
  O.sign = function (c,e,font) {
    var p=e.t/e.life, id=e.id, col=role(id)[2];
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
  // 여러 부대에 퍼지는 특기도 시작점을 알 수 있게 장수의 자리만 표시한다.
  function sigil(c,p,col,id,kind){
    var r=M.flare,h=M.emblem,i,x,y;
    c.save();c.translate(0,-r*1.4);c.scale(ease(p*5),ease(p*5));
    c.globalCompositeOperation='lighter';c.globalAlpha*=Math.sin(Math.PI*Math.sqrt(p))*.85;
    c.strokeStyle=col;c.fillStyle=col;c.lineWidth=1.5;
    if(['leonardo','edison','newton','gutenberg','galileo'].includes(id)){
      c.rotate(-p);
      for(i=0;i<3;i++){
        c.rotate(Math.PI/3);ellipse(c,0,0,r*1.55,h);c.stroke();
        x=Math.cos(p*9+i)*r*1.55;y=Math.sin(p*9+i)*h;
        ellipse(c,x,y,3,3);c.fill();
      }
    }else if(id==='story_soyoung'||id==='rosenthal'){
      c.strokeStyle=c.fillStyle='#ffce6a';
      for(i=0;i<5;i++){
        x=r*(i-2)*.78;y=-r*p+Math.sin(5*p+i*2)*h;
        ellipse(c,x,y,4.5,3);c.fill();c.beginPath();c.moveTo(x+4,y);
        c.lineTo(x+4,y-h);c.lineTo(x+10,y-h+3);c.stroke();
      }
    }else if(kind==='fort'||kind==='counter'){
      for(i=0;i<3;i++){
        x=(i-1)*r;y=-h*Math.sin(i*Math.PI/2);
        c.beginPath();c.moveTo(x-h,y-h);c.lineTo(x,y-h*1.4);c.lineTo(x+h,y-h);
        c.quadraticCurveTo(x+h,y+h,x,y+h*1.4);c.quadraticCurveTo(x-h,y+h,x-h,y-h);c.stroke();
      }
    }else if(kind==='gauge'||kind==='rally'||kind==='focus'||kind==='volley'){
      c.rotate(p*Math.PI);ellipse(c,0,0,r,r);c.stroke();
      for(i=0;i<8;i++){
        c.rotate(Math.PI/4);c.beginPath();c.moveTo(-5,-r+7);c.lineTo(0,-r-(i%2?4:h));
        c.lineTo(5,-r+7);c.lineTo(0,-r+2);c.fill();
      }
    }
    c.restore();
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
    var p=clamp(e.t/e.life), style=role(e.id);
    c.save();
    if(e.kind==='relief'){
      var run=e.t/K.reliefRun, back=(e.t-K.reliefRun)/K.reliefBack;
      var f=ease(run)-ease((back-.15)/.85), x=e.x+(e.toX-e.x)*f, y=e.y+(e.toY-e.y)*f;
      c.translate(x,y);c.globalAlpha*=Math.min(1,p*9,(1-p)*6);
      c.fillStyle='#221a1588';ellipse(c,0,0,26,6);c.fill();
      c.strokeStyle='#c3eeff';c.lineWidth=2; c.stroke();
      c.translate(0,-Math.abs(Math.sin(f*18))*3);
      c.save();c.translate(0,-34);c.globalAlpha*=.54;light(c,55,style[2]);c.restore();
      if(image(e.id)){
        var pose=back>.22?1:run>=1?3:run>.82?2:1;
        if(e.mount>=0&&G.Img.get(C.key(72))){
          c.save();c.scale(K.reliefSize/M.mount,K.reliefSize/M.mount);
          mounted(c,e.id,e.mount,pose,e.t*3,true);c.restore();
        }else figure(c,e.id,pose,K.reliefSize);
      }
      c.translate(0,-34); c.globalCompositeOperation='lighter';c.globalAlpha*=.46;
      c.strokeStyle=style[2];c.lineWidth=3;
      for(var k=0;k<5;k++){
        c.beginPath(); c.moveTo(0,k*5); c.lineTo((back>.22?1:-1)*(46+14*k),k*6+4); c.stroke();
      }
    }else{
      c.translate(e.x,e.y);
      if(e.kind==='command'){
        if(e.source)sigil(c,p,style[2],e.id,e.mode);
        aura(c,p,e.color||style[2],e.mode);
      }
      else sweep(c,p,style[2],style[3]);
    }
    c.restore();return true;
  };
})(window.G = window.G || {});
