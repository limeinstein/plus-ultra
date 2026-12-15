/* 게임의 그림과 자세를 그대로 쓰는 부대·전장 미리보기. 저장 일지를 읽거나 바꾸지 않는다. */
(function (G) {
  'use strict';
  var A = G.LandSquad, P = G.LandWarPose, F = G.FX.landwar, M = F.motion, field = G.LandField;
  var $ = function (s) { return document.getElementById(s); };
  var c = document.querySelector('canvas').getContext('2d'), note = document.querySelectorAll('#note span');
  var allies = [], enemies = [], bg, serial = 0, empty = false, full = false;
  G.Img.base('../../images/');
  function ally(type, base, top, ride) {
    [base,top].forEach(function (name, i) {
      if (name) allies.push({side:'me', type:type, name:name, ride:ride, up:!!i, leader:type==='adm'});
    });
  }
  ally('inf','보병'); ally('gun','총병','머스킷총병'); ally('art','포병','캐논포병');
  ally('cav','기병','중장기병','말'); ally('cav','낙타 기병','중장 낙타 기병','낙타');
  ally('cav','코끼리대','중장 코끼리대','코끼리'); ally('drg','용기병','정예 용기병'); ally('adm','제독대','무적 제독대');
  [['blade','도적'],['musket','총잡이'],['pike','수비대 창병'],['musket','수비대 총병'],['cannon','수비대 포대'],
    ['spear','전사'],['bow','궁수'],['chief','두목','bandit'],['chief','족장','native'],['chief','수비대장','garrison']].forEach(function (a) {
    enemies.push({side:'en',look:a[0],name:a[1],army:a[2],leader:!!a[2]});
  });
  A.regions.forEach(function (key) {
    var sp = G.LANDWAR.SPECIAL[key], name = G.LANDWAR_ART.regions[key].name;
    enemies.push({side:'en',name:name+' · '+sp.name,region:key,special:sp,cls:sp.cls});
    $('region').add(new Option(name,key));
  });
  [allies,enemies].forEach(function (list,i) {
    list.forEach(function (u,j) { $(i?'red':'blue').add(new Option(u.name,j)); });
  });
  $('size').onchange=function () {
    allies.concat(enemies,localArmy).forEach(function (u) { u.figures=+$('size').value; });
    draw();
  };
  A.preload(allies.concat(enemies)); $('red').value='10';
  var localArmy = [], muster = $('muster'), profiles = G.LandForces.profiles;
  var regularCount = enemies.length, current = document.createElement('optgroup');
  current.label = '지금 전장의 적군';
  $('red').prepend(current);
  Object.keys(profiles).forEach(function (key) {
    if (profiles[key].land) $('region').add(new Option(profiles[key].name,key));
  });
  function formEnemies() {
    var key = $('region').value, city = $('mode').value === 'city', year = +$('year').value;
    localArmy = G.LandForces.form({kind:city?'garrison':'native', n:120},key,year);
    var chief = localArmy[localArmy.length-1], counts = {};
    localArmy.forEach(function (u) {
      u.figures = +$('size').value;
      if (!u.leader) counts[u.name] = (counts[u.name]||0)+1;
    });
    // 비교 목록 첫머리에는 지금 고른 지역·연도의 실제 부대만 모은다.
    var old = enemies[+$('red').value], selected = null, main = null, seen = new Set();
    current.replaceChildren();
    enemies.length = regularCount;
    localArmy.forEach(function (u) {
      if (seen.has(u.name)) return;
      seen.add(u.name);
      if (u.special) main = enemies.length;
      if (old && old.homeland === key && old.name === u.name) selected = enemies.length;
      current.append(new Option((profiles[key].name||G.LANDWAR_ART.regions[key].name)+' · '+u.name, enemies.length));
      enemies.push(u);
    });
    $('red').value=String(selected || main || regularCount);
    A.preload(localArmy);
    muster.replaceChildren();
    [chief,chief.deputy].forEach(function (officer,i) {
      var cell = document.createElement('div'), line = document.createElement('span'), label = document.createElement('strong');
      label.textContent = officer.name;
      line.append(label, document.createElement('br'), officer.skill ? officer.skill.name+' · '+officer.skill.desc :
        i ? '지휘부 지원' : city ? '도시 수비대' : '탐험 중 조우');
      G.Img.resolve([officer.face]).then(function (res) {
        if (res) { cell.prepend(res.img.cloneNode()); draw(); }
      });
      cell.append(line); muster.append(cell);
    });
    var desc = document.createElement('span');
    desc.className = 'units';
    desc.textContent = Object.keys(counts).map(function (name) { return name+' ×'+counts[name]; }).join('　');
    muster.append(desc);
    if (full) draw();
  }
  function background(reset) {
    var city = $('mode').value==='city', id = ++serial;
    if (reset) {
      $('variant').replaceChildren();
      field.names[city?'city':'field'].forEach(function (label,i) { $('variant').add(new Option((i+1)+' · '+label,i)); });
    }
    delete $('place').dataset.loaded;
    formEnemies();
    var region = $('region').value, p = profiles[region];
    var spot = p.town && G.CITY_DATA.find(function (c) { return c.name === p.town; });
    var spec = field.plan(p.land || region,city,+$('variant').value,null,spot);
    field.load(spec).then(function (image) { if (id===serial) { bg=image; $('place').dataset.loaded=String(id); draw(); } });
  }
  $('region').onchange = function () { background(false); };
  $('year').onchange = function () { formEnemies(); display(true,false); };
  $('mode').onchange = function () { background(true); };
  $('variant').onchange = function () { background(false); };
  function display(army,clear) {
    empty=clear; full=army; muster.hidden = !full;
    document.querySelector('.field').classList.toggle('full',full||empty);
    $('all').textContent=full?'두 부대 보기':'20부대 보기';
    $('clear').textContent=empty?'부대 보기':'풍경만 보기';
    $('all').classList.toggle('on',full);
    $('clear').classList.toggle('on',empty);
    draw();
  }
  $('all').onclick = function () { display(!full,false); };
  $('clear').onclick = function () { display(false,!empty); };
  var labels = {sequence:'공격 순서',idle:'정지',charge:'돌진',attack:'공격',hurt:'피격',dead:'사망',victory:'승리',defeat:'패배',retreat:'후퇴',aside:'길 비키기'};
  var action = 'sequence', paused = false, clock = 0, duration = 3.6, last = performance.now();
  function set(a) {
    action = a; clock = 0;
    duration = ({idle:4, charge:1.4, attack:1.7, hurt:1.4, dead:2.25, victory:2.4, retreat:2.2, defeat:2.2, aside:2.4})[a] || 3.6;
    document.querySelectorAll('[data-move]').forEach(function (b) { b.classList.toggle('on',b.dataset.move===a); });
    draw();
  }
  Object.keys(labels).forEach(function (a) {
    var b = document.createElement('button'); b.textContent=labels[a]; b.dataset.move=a;
    b.onclick=function () { display(false,false); play(true); set(a); };
    $('moves').insertBefore(b,$('pause'));
  });
  function play(on) { paused=!on; $('pause').textContent=paused?'재생':'멈춤'; }
  $('pause').onclick = function () { play(paused); };
  $('progress').oninput = function () { play(false); clock=+this.value*duration/1000; draw(); };
  $('blue').onchange=function () { set(action); };
  $('red').onchange=function () { display(false,false); set(action); };
  function clamp(n) {return Math.min(1,Math.max(0,n));}
  function kind(u) {
    if (u.type==='art'||u.look==='cannon'||u.cls==='art') return 'cannon';
    if (u.look==='musket'||u.type==='gun'||u.type==='drg'||[27,28,33,34].includes(A.cell(u))) return 'gun';
    if (u.look==='bow'||u.cls==='horsearcher'||u.cls==='missile') return 'bow';
    return 'cut';
  }
  function unit(base,act,x,age,open,dist) {
    var u=Object.assign({},base), face=u.side==='me'?1:-1, weapon=kind(u);
    var sp={mounted:!!u.ride||['cav','elephant','horsearcher'].includes(u.cls)};
    u.x=x;u.y=148;u.part=open||0;u.actT=age;
    u.attackKind=weapon==='cut'?'melee':'ranged';
    if (dist) {
      u.rush={t:age,heavy:sp.mounted,face:face,dx:dist*face,dy:0,curve:5};
      u.attackStart=F.chargeContact;
      u.x+=P.rush(u.rush)[0];
    }
    if (act==='defeat'||act==='retreat') {
      u.defeated=true; face=-face;u.x+=face*clamp(age/F.squad.retreat)*(act==='defeat'?150:89);
    }
    if (act==='attack' && !dist && weapon==='cut') { u.attackKind='counter'; }
    var pts=A.layout(u,u.x,u.y,face,A.size(u));
    if (act==='dead') {
      pts.forEach(function (p,i) {
        var d={region:u.region,cell:A.member(u,i),x:p[0],y:p[1],face:face,t:age-i*M.fall.scatter,sp:sp,side:-1,
          cannon:weapon==='cannon' && i===1,duration:sp.mounted?M.fall.mount:M.fall.length,hard:true};
        A.fall(c,d,P.fall(d));
      });
    } else {
      A.paint(c,u,face,pts,pts.map(function (_,i) {return P.soldier(u,act,weapon,sp,i,clock);}),clock);
    }
    if (act==='attack' && weapon!=='cut') {
      var art=weapon==='cannon', flight=art?F.cannonFlight:F.gunFlight;
      pts.forEach(function (q,i) {
        var t=(age-F.release-i*F.volleyGap)/flight;
        if (t<0||t>1||art&&i!==1) return;
        var x0=q[0]+face*20, y0=q[1]-30, x1=x0+face*(action==='sequence'?326:230)*t, y1=y0-(art?48:9)*Math.sin(t*Math.PI);
        c.fillStyle=art?'#322a22':'#ffefac'; c.beginPath();c.arc(x1,y1,art?4:1.8,0,7);c.fill();
        if (t<.35 && weapon==='gun') {c.fillStyle='#ffcf65';c.beginPath();c.arc(x0,y0,7*(1-t*2),0,7);c.fill();}
      });
    }
  }
  function armies() {
    var grid=F.grid;
    var troops=[[allies[+$('blue').value],allies[0],allies[0],allies[6],allies[5],allies[7],allies[2],allies[3],allies[13],allies[14]],
      localArmy];
    c.setTransform(1800/grid.worldW,0,0,740/grid.worldH,0,0);
    troops.forEach(function (army,side) {
      var face=side?-1:1;
      army.forEach(function (base,i) {
        var line=Math.floor(i/3), lane=i===9?1:i%3;
        var u=Object.assign({},base,{x:side?grid.worldW-grid.x[line]:grid.x[line],y:grid.y[lane],line:line,lane:lane});
        var pts=A.layout(u,u.x,u.y,face,A.size(u));
        A.paint(c,u,face,pts,pts.map(function (_,j) {return P.soldier(u,'idle',kind(u),{},j,clock);}),clock);
      });
    });
  }
  function draw() {
    c.setTransform(1800/560,0,0,740/230,0,0);
    if (bg) c.drawImage(bg,0,0,560,230);
    else {c.fillStyle='#575939';c.fillRect(0,0,560,230);}
    var a=allies[+$('blue').value],b=enemies[+$('red').value], label=labels[action];
    $('note').style.display=empty||full?'none':'flex';
    if (empty) return;
    if (full) { armies(); return; }
    var t=clock*.65;
    if (action==='sequence') {
      var melee=kind(a)==='cut', gun=kind(a)==='gun', age=t-.5;
      var impact=melee?F.chargeContact:F.release+(gun?F.gunFlight:F.cannonFlight);
      var busy=age>=0 && age<(melee?F.chargeLife:impact+.4);
      var state=busy?melee && age<impact?'charge':melee&&age>impact+M.contactHold?'back':'attack':'idle';
      var open=clamp((t-.1)/F.squad.sidestep)*clamp((1.95-t)/F.squad.sidestep);
      unit(b,age>=impact&&age<impact+M.hurtLife?'hurt':'idle',448,age-impact);
      if (gun) unit(allies[0],open?'aside':'idle',266,t,open);
      unit(a,state,90,age,0,busy&&melee?($('size').value==='8'?206:253):0);
      label=gun&&open&&!busy?'길 비키기':state==='back'?'복귀':labels[state];
    } else {
      var time=clock/duration, charge=action==='charge', open=action==='aside'?Math.min(clamp(time*4),clamp((1-time)*4)):0;
      [a,b].forEach(function (u,i) {
        unit(u,action,i?432:128,charge?F.chargeContact*time:Math.max(0,clock-.16),open,charge?($("size").value==='8'?78:100):0);
      });
    }
    note[0].textContent=a.name; note[1].textContent=label; note[2].textContent=b.name;
  }
  function tick(now) {
    if (!paused) { clock=(clock+Math.min(.05,(now-last)/1000))%duration; $('progress').value=clock/duration*1000;draw(); }
    last=now;requestAnimationFrame(tick);
  }
  $('region').value='korea';
  $('mode').value='city';
  set('sequence'); background(true); display(true,false); requestAnimationFrame(tick);
})(window.G = window.G || {});
