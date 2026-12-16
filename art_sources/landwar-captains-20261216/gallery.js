/* 게임에서 쓰는 무릎상과 전장 그림을 나란히 본다. 일지는 읽거나 쓰지 않는다. */
(function (G) {
  'use strict';
  var I=G.Img,C=G.LandCaptains,O=G.LandOfficers,F=G.FX.landwar,P=G.LandWarPose;
  var $=function(id){return document.getElementById(id);},c=document.querySelector('canvas').getContext('2d');
  I.base('../../images/');
  var all=[],list=[],bg,entry,unit,id,skill,seq=0,elapsed=0,paused=false,action='idle';
  var home={ib:'iberia',ne:'weurope',gr:'eeurope',ru:'russia',pe:'persia',tr:'ottoman',jp:'japan',kr:'korea',cn:'china',in:'india',se:'thai',sw:'swahili',af:'wafrica',az:'mexico',an:'andes',na:'plains',st:'afghan'};
  var unique='guan_yu zhang_fei zhao_yun liu_bei athos porthos aramis d_artagnan zhuge_liang sy_hook don_quixote sancho_panza'.split(' ').concat(C.people);
  var crew=C.people.slice(5,15), heroes=C.people.slice(0,5);
  G.CaptainList.forEach(function(row){
    var id=row[0],hero=heroes.includes(id)||id.startsWith('player_');
    var region=home[row[3]]||'iberia';
    if(id==='story_soyoung'||id==='player_joseon_courier')region='korea';
    if(id==='story_arslan')region='ottoman';
    all.push({id:id,name:row[1],portrait:row[2],region:region,hero:hero,genius:row[4],crew:crew.includes(id),custom:hero||unique.includes(id)});
  });
  var start=all.find(function(d){return d.id==='story_soyoung';});
  all.splice(all.indexOf(start),1);all.unshift(start);
  C.regions.forEach(function(key){
    var p=G.LandForces.profiles[key],region=p.land||key,kind=p.rite?'native':'garrison';
    var army=G.LandForces.form({kind:kind,n:90},key,1599),captain=army[army.length-1];
    var skill=Object.assign({},G.LANDWAR_SK.FOE[kind]);
    skill.cost*=G.BALANCE.landwar.gauge.foeCost;
    if(skill.kind==='volley')skill.name=army.some(function(u){return u.weapon==='bow';})?'집중 사격':'일제 사격';
    all.push({id:key,name:(p.name||G.LANDWAR_ART.regions[key].name)+' · '+p.captain,portrait:captain.face,region:region,enemy:true,ability:skill,city:kind==='garrison'});
  });
  function filter(){
    var query=$('query').value.trim().toLowerCase(),i=$('group').selectedIndex;
    list=all.filter(function(d){
      return [true,d.hero,d.crew,d.genius,!d.enemy&&!d.hero,d.enemy][i]&&(d.name+' '+d.id).toLowerCase().includes(query);
    });
    $('who').replaceChildren();
    list.forEach(function(d){$('who').add(new Option(d.name,d.id));});
    $('prev').disabled=$('next').disabled=list.length<2;
    if(!list.length){
      $('who').add(new Option('검색 결과 없음',''));$('count').textContent='0명';return;
    }
    select();
  }
  function select(){
    var d=list[$('who').selectedIndex],index=++seq;
    if(!d)return;
    entry=d;elapsed=0;$('progress').value=0;delete c.canvas.dataset.ready;
    $('count').textContent=($('who').selectedIndex+1)+' / '+list.length;
    $('tag').textContent=d.enemy?'지역 지휘관 초상':d.hero?'주인공 무릎상':'동료 무릎상';
    $('art').textContent=d.enemy?'지역 복식':d.custom?'전용 조형':'공용 복식 · 무릎상 배색';
    $('name').textContent=d.name;
    skill=d.ability||G.LANDWAR_SK.of(d.id);
    $('skill').textContent=skill.name;$('morale').textContent='사기 '+skill.cost;$('desc').textContent=skill.desc;
    var img=$('half');img.alt=d.name;img.removeAttribute('src');
    I.resolve([d.portrait]).then(function(r){if(index===seq&&r)img.src=r.img.src;});
    G.LandField.load(G.LandField.plan(d.region,!!d.city,0)).then(function(pic){
      if(index===seq){bg=pic;draw();c.canvas.dataset.ready=d.id;}
    });
    equip();
  }
  function equip(){
    var t=$('type').value,ride={cav:'말',camel:'낙타',elephant:'코끼리',drg:'말'}[t];
    $('up').disabled=t==='inf';
    unit={side:entry.enemy?'en':'me',homeland:entry.id,cmdr:entry.enemy?null:entry.id,type:ride&&t!=='drg'?'cav':t,
      ride:ride,up:t!=='inf'&&$('up').checked,leader:true};
    id=O.identity(unit);O.preload([unit]);draw();
  }
  var durations={idle:F.motion.idleCycle,walk:2,attack:F.chargeLife+.6,
    skill:F.grid.skill+F.officer.reliefRun+F.officer.reliefBack+F.recovery,hurt:F.motion.hurtLife+.5};
  function draw(){
    if(!unit)return;
    var w=c.canvas.width,h=c.canvas.height;
    c.clearRect(0,0,w,h);
    if(!bg)return;
    var sw=bg.height*w/h;
    c.drawImage(bg,(bg.width-sw)/2,0,sw,bg.height,0,0,w,h);
    c.fillStyle='#15223140';c.fillRect(0,0,w,h);
    var a=action,t=elapsed,d=entry.enemy?-1:1,u=Object.assign({},unit),mounted=!!u.ride;
    var kind=u.type==='art'?'cannon':u.type==='gun'||u.type==='drg'?'gun':'cut';
    u.actT=t;u.act=a;u.walked=t*(mounted?F.motion.mountStride:F.motion.footStride)*1.6;u.moveSpeed=96;
    var contact=kind==='cut'?F.chargeContact:F.release,x=0;
    var solo=action==='skill'&&['leader','burst','pierce','raid','cleave'].includes(skill.kind);
    if(a==='attack'){
      if(kind==='cut'){
        u.attackStart=contact;u.attackKind='melee';
        if(t<F.chargeLife){
          u.rush={t:t,face:d,dx:70*d,dy:0,curve:0,heavy:mounted};
          a=t<contact?'charge':'attack';x=P.rush(u.rush)[0]-d*35;
        }else{a='idle';x=-d*35;}
      }else{u.attackKind='ranged';if(t>F.reloadAt+.3)a='idle';}
    }
    if(a==='skill'){u.signalUntil=F.officer.skillLife;a='idle';}
    if(a==='hurt'&&t>F.motion.hurtLife)a='idle';
    u.act=a;
    var p=P.soldier(u,a,kind,{mounted:mounted},0,t);
    c.save();c.translate(w*.5,h*.81);c.scale(4.65,4.65);
    if(solo&&t>F.grid.skill){
      var run=t-F.grid.skill,mount=id==='don_quixote'?1:C.mount(u);
      if(run<F.officer.reliefRun+F.officer.reliefBack){
        u.detached=true;
        O.draw(c,{kind:'relief',id:id,mount:mount,x:0,y:0,toX:42,toY:0,t:run,life:F.officer.reliefRun+F.officer.reliefBack});
      }
    }
    if(!u.detached)O.member(c,u,{x:x,y:0,p:p},d,t);
    if(action==='skill'&&t<F.officer.auraLife){
      c.scale(d,1);O.draw(c,{kind:'command',id:id,source:true,x:0,y:0,mode:skill.kind,t:t,life:F.officer.auraLife});
    }
    var hit=solo?t-F.grid.skill-F.officer.reliefRun:t-contact;
    if((action==='attack'||solo)&&hit>=0&&hit<F.officer.hitLife){
      c.scale(d,1);
      if(!solo&&kind!=='cut'){
        var effects=[];
        G.LandWarFx.muzzle(effects,38,-38,1,kind==='cannon',0);
        effects.forEach(function(e){e.t=hit;if(hit<e.life)G.LandWarFx.draw(c,e);});
      }else O.draw(c,{kind:'officerHit',id:id,x:78,y:-32,t:hit,life:F.officer.hitLife});
    }
    c.restore();
  }
  function step(n){$('who').selectedIndex=($('who').selectedIndex+n+list.length)%list.length;select();}
  $('next').onclick=function(){step(1);};$('prev').onclick=function(){step(-1);};
  $('who').onchange=select;$('group').onchange=filter;$('query').oninput=filter;
  $('type').onchange=$('up').onchange=equip;
  function pause(v){paused=v;$('pause').textContent=paused?'재생':'멈춤';}
  $('pause').onclick=function(){pause(!paused);};
  $('progress').oninput=function(){pause(true);elapsed=durations[action]*this.value/1000;draw();};
  var buttons=document.querySelectorAll('[data-act]');
  buttons.forEach(function(b){b.onclick=function(){
    buttons.forEach(function(other){other.setAttribute('aria-pressed',String(b===other));});
    elapsed=0;action=b.dataset.act;pause(false);
  };});
  var then=0;
  function loop(now){
    if(!paused){
      elapsed=(elapsed+Math.min(.05,(now-then)/1000))%durations[action];
      $('progress').value=Math.round(elapsed*1000/durations[action]);
    }
    then=now;draw();requestAnimationFrame(loop);
  }
  filter();requestAnimationFrame(loop);
})(window.G = window.G || {});
