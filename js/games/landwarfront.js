/* 편성 칸에서 출발한 병사의 발 위치·충돌·추격. 사상자와 특기 판정은 LandBoard에 남긴다.
   x는 좌우, z는 카메라 쪽 거리, h는 지면 높이. 바닥에 투영한 sx,sy가 탄착·발자국·그림자의 공통 기준이다. */
(function (G) {
  'use strict';
  var L=G.FX.landwar, F=L.fieldBattle, K=F.front, W=L.grid.worldW, C=W/2;
  var up=Math.sin(K.pitch), deep=Math.cos(K.pitch);
  function clamp(x,a,b) { return Math.max(a,Math.min(x,b)); }
  function depth(y) { return (y-K.center)/(up+(y-K.center)*deep/K.lens); }
  var far=depth(K.far), near=depth(K.near);

  G.LandFront = function (mine,foes,features,board) {
    var units=mine.concat(foes), people=[], focus=C, zoom=1, edge=C;
    function project(p) {
      var soil=features[p.band], a=p.x/W;
      p.h=K.relief*Math.sin(a*14+p.z*.012)*Math.sin(a*9-p.z*.02);
      if (soil==='hill') p.h+=K.ridge*Math.pow(Math.sin(a*Math.PI),2);
      p.scale=K.lens/(K.lens-p.z*deep-p.h*up);
      p.sx=C+(p.x-C)*p.scale;
      p.sy=K.center+(p.z*up-p.h*deep)*p.scale;
    }
    function enlist(u) {
      var f=u.troop, rank=f.rank;
      var count=u.miniatures?G.LandSquad.count(u.n):+(u.n>0);
      if (rank.length>count) rank.length=count;
      while (rank.length<count) {
        var i=rank.length, line=Math.floor(i/3), col=[0,-1,1][i%3];
        var y=u.y+col*K.part, z=depth(clamp(y,K.far,K.near));
        var x=C+(u.x-C+f.sign*(.5-line)*K.spacing)*(1-z*deep/K.lens);
        var p={x:x,z:z,band:u.lane,face:f.sign,walk:0,pace:0,
          vx:0,vz:0,shock:0,dust:0,phase:(i*.31+u.lane*.22+u.line*.18+(f.sign<0?.45:0))%1};
        project(p);rank.push(p);
      }
    }
    units.forEach(function (u) {
      var group=G.LandBoard.group(u), side=u.side==='me'?1:-1;
      u.troop={rank:[],sign:side,group:group,gun:group==='gun',art:group==='art',horse:group==='cav',
        aim:null,face:side,wait:0,spent:false,attackers:[]};
      enlist(u);
    });
    function distance(a,b) { return Math.hypot(b.sx-a.sx,b.sy-a.sy); }
    // 같은 길의 차례를 우선하되 옆에서 부딪힌 적도 받아친다. 적 전열에 구멍이 나면 후열까지 쫓는다.
    function enemy(u,t) {
      var f=u.troop;
      if (f.aim && f.aim.n>0) return f.aim;
      var army=u.side==='me'?foes:mine, target=null, best=Infinity;
      for (var i=0;i<army.length;i++) {
        var v=army[i];
        if (v.n<=0 || v.hiddenUntil>t) continue;
        var d=Math.hypot(v.x-u.x,v.y-u.y);
        if (d>K.engage) d+=Math.abs(u.lane-v.lane)*K.laneWeight+(v.leader?K.escort:0);
        if (d<best) { best=d;target=v; }
      }
      return target;
    }
    // 한 적에게 여러 부대가 붙으면 빈 측면과 뒤쪽 줄부터 채운다. 공격 차례에는 앞으로 나온다.
    function assignments(t) {
      var watch=board && board.watch();
      units.forEach(function (u) { u.troop.attackers.length=0; });
      units.forEach(function (u) {
        if (!u.n) return;
        var f=u.troop;
        f.covering=!!(watch && watch.target && watch.guards.includes(u) && !f.aim);
        var v=f.enemy=f.covering ? watch.target : enemy(u,t);
        if (v && !f.art && !f.gun && (!u.leader || f.spent)) v.troop.attackers.push(u);
      });
      units.forEach(function (u) {
        var line=u.troop.attackers;
        line.sort(function (a,b) { return a.lane-b.lane || a.line-b.line; });
        line.forEach(function (v,i) {
          var f=v.troop;
          f.wing=(i-(line.length-1)/2)*Math.min(K.wings,2*K.spread/line.length);
          f.reserve=Math.floor(Math.abs(i-(line.length-1)/2));
        });
      });
    }
    function drive(u,dt,t) {
      var f=u.troop, rank=f.rank, v=f.enemy, forced=f.aim===v&&!!v;
      var pause=(u.stun && !forced) || !v || f.art || u.hiddenUntil>t || f.wait>0 ||
        (u.act==='attack' && u.attackKind==='ranged');
      f.wait=Math.max(0,f.wait-dt);
      var dir=f.sign;
      if (v && Math.abs(v.x-u.x)>K.turn) dir=Math.sign(v.x-u.x);
      else if (v) dir=f.face;
      f.face=dir;
      var guard=u.leader && (u.side==='me' || !f.spent && !forced && !u.giant);
      var pace=K.pace[f.group];
      if (forced) pace=f.gun?K.gunRun:u.leader?K.dash:f.horse?K.gallop:K.charge;
      if (u.combat) {
        if (f.horse) pace=(forced?K.charge:K.pace.inf)*u.combat.speed;
        else pace*=f.gun ? u.combat.speed : u.combat.tempo;
      }
      if (forced && u.manoeuvre) pace*=L.tactics.gallop;
      if (f.art || pause) pace=0;
      var targets=v?v.troop.rank:[];
      for (var i=0;i<rank.length;i++) {
        var p=rank[i], mark=null, best=Infinity;
        p.paired=false;p.locked=!pace;
        if (u.hiddenUntil>t || (u.detached && (!i || i===1 && u.leader && u.cmdr))) continue;
        people.push(p);
        for (var j=0;j<targets.length;j++) {
          var other=targets[j];
          if (!j && v.detached) continue;
          var d=distance(p,other)+(j===i%targets.length?0:K.spacing*.6);
          if (d<best) { mark=other;best=d; }
        }
        var dx=0,dz=0;
        if (mark) {
          var range=distance(p,mark), side=Math.abs(mark.sx-p.sx)<K.turn?dir:Math.sign(mark.sx-p.sx);
          p.face=f.gun||f.art?dir:side;
          var col=[0,-1,1][i%3], row=Math.floor(i/3), band=depth(K.lane[u.lane]);
          var lane=band+col*K.row+Math.sin(p.phase*Math.PI*2)*K.relief;
          var gap=f.horse?K.horseWidth:K.frontage;
          var crowded=targets.length<rank.length;
          var spread=crowded?(i-(rank.length-1)/2)*K.slip:col*K.slip*.35;
          if (f.gun) {
            // 사거리까지 전진한다. 발사·재장전 중에는 양발을 고정한다.
            var firing=forced?mark.z+(lane-mark.z)*.38:lane;
            var shoot=Math.sqrt(Math.max(0,F.gunReach*F.gunReach-Math.pow((mark.sy-p.sy),2)));
            dx=side*Math.max(0,(mark.x-p.x)*side-shoot/p.scale-(forced?0:row*K.spacing));
            dz=firing-p.z;
          } else if (guard) {
            var base=C-f.sign*(C-K.guard);
            dx=base+f.sign*(.5-row)*K.spacing-p.x;
            dz=depth(K.lane[1])+col*K.row-p.z;
            if (u.side==='me' && i===1 && u.cmdr) {
              var adm=rank[0], theta=Math.atan2(mark.z-adm.z,mark.x-adm.x);
              dx=adm.x+Math.cos(theta)*L.impact.guardGap-p.x;
              dz=adm.z+Math.sin(theta)*L.impact.guardGap-p.z;
            }
            p.paired=i>0 && range<K.reach && !u.stun && !f.wait;
          } else {
            var closing=forced?1:clamp((K.chase*2-range)/K.chase,0,1);
            var wing=forced?0:(f.wing||0), back=forced?0:(f.reserve||0);
            var reach=gap+row*K.spacing*(1-.6*closing)+back*K.file;
            var across=mark.z+clamp(spread,-K.row,K.row)+wing;
            // 두 날개가 적장 곁을 감싸도 후열은 공격 중인 장수의 길을 비워 둔다.
            if (v.leader && !forced) {
              var angle=wing/K.spread*K.arch;
              across=depth(K.lane[1])+Math.sin(angle)*(K.wings+reach)+col*K.row;
              reach*=Math.cos(angle);
            }
            dx=mark.x-side*reach-p.x;
            if (forced && u.manoeuvre==='raid' && Math.abs(dx)>L.tactics.flank) {
              // 기습은 적진 바깥 가장자리를 따라 후열부터 노린다.
              across=(v.lane===0?far:near)+col*K.slip;
            }
            if (u.lane!==v.lane) lane+=(across-lane)*.63;
            dz=(lane*(1-closing)+clamp(across,far,near)*closing)-p.z;
            p.paired=range<K.reach && !u.stun && !f.wait;
          }
          if (u.part) dz+=(col||1)*K.part*u.part;
        }
        var len=Math.hypot(dx,dz), rate=Math.min(pace/Math.max(1,len),K.brake);
        var smooth=Math.min(1,dt*K.brake*(forced?2:1));
        p.vx+=(dx*rate-p.vx)*smooth;p.vz+=(dz*rate-p.vz)*smooth;
        if (pause) p.vx=p.vz=0;
        p.x+=p.vx*dt+p.shock*Math.min(1,dt*K.brake);
        p.shock*=Math.max(0,1-dt*K.brake);
        p.z+=p.vz*dt;
        p.pace=Math.hypot(p.vx,p.vz);p.walk+=p.pace*dt;
      }
    }
    // 가로로 가까운 발만 비교한다. 마주친 두 사람은 옆으로 비키고, 고정된 포는 밀려나지 않는다.
    function separate() {
      people.sort(function (a,b) { return a.x-b.x; });
      for (var i=0;i<people.length;i++) {
        var a=people[i];
        for (var j=i+1;j<people.length;j++) {
          var b=people[j], dx=(b.x-a.x)/K.spacing;
          if (dx>=1) break;
          var dz=(b.z-a.z)/K.depth;
          if (Math.abs(dz)>=1 || a.locked&&b.locked) continue;
          var r=Math.sqrt(dx*dx+dz*dz);
          if (r>=1) continue;
          if (!r) { dz=.01;r=.01; }
          var k=(1-r)*K.yield/r;
          var x=dx*k*K.spacing,z=dz*k*K.depth;
          if (!a.locked) { a.x-=x;a.z-=z; }
          if (!b.locked) { b.x+=x;b.z+=z; }
        }
      }
    }
    function update(u) {
      var f=u.troop, rank=f.rank;
      if (!rank.length) return;
      var x=0,y=0,pace=0;
      rank.forEach(function (p) {
        p.z=clamp(p.z,far,near);
        var radius=(C-K.edge)*(1-p.z*deep/K.lens);
        p.x=clamp(p.x,C-radius,C+radius);
        project(p);x+=p.sx;y+=p.sy;pace+=p.pace;
      });
      u.x=u.tx=x/rank.length;u.y=u.ty=y/rank.length;
      u.moveSpeed=pace/rank.length;u.walked=rank[0].walk;
      u.march=u.moveSpeed>L.motion.stopSpeed;
    }
    function step(dt,t) {
      units.forEach(enlist);
      while (dt>0) {
        var tick=Math.min(K.step,dt);dt-=tick;
        people.length=0;
        assignments(t);
        units.forEach(function (u) { if (u.n>0) drive(u,tick,t); });
        separate();
        units.forEach(update);
      }
    }
    function spring(u,v) {
      // 숨었던 병사가 적의 옆에서 나타난다. 편성 칸은 유지한다.
      var a=L.tactics, side=v.lane===0?1:-1;
      u.troop.rank.forEach(function (p,i) {
        p.z=clamp(depth(v.y+side*a.wing)+(i%3-1)*K.row,far,near);
        p.x=C+(v.x-C-a.ambushGap-Math.floor(i/3)*K.spacing)*(1-p.z*deep/K.lens);
        p.vx=p.vz=0;project(p);
      });
      update(u);u.hiddenUntil=0;
    }
    function order(u,v) {
      var f=u.troop;
      f.aim=v; f.spent=true; f.wait=0;
      f.face=Math.sign(v.x-u.x)||f.sign;
    }
    function ready(u,v) {
      if (!u.n || !v.n) return true;
      var limit=u.troop.gun?F.gunReach+K.spacing:K.reach;
      return u.troop.rank.some(function (p) {
        return v.troop.rank.some(function (q) { return distance(p,q)<limit; });
      });
    }
    function repel(u,attacker,n,heavy,strength) {
      if (!attacker || attacker===u || u.giant || u.troop.art) return;
      var f=u.troop,d=Math.sign(u.x-attacker.x)||-f.sign;
      f.wait=K.pushLife;
      f.rank.forEach(function (p,i) {
        p.shock=d*(strength||1)*(heavy?K.knock:K.push)*(.7+Math.min(1,n/u.n))*(1+p.phase*.3);
      });
    }
    function follow(dt,wide,still) {
      var blue=-Infinity,red=Infinity;
      units.forEach(function (u) {
        if (!u.n || u.troop.art || u.hiddenUntil>0 && !u.troop.spent) return;
        if (u.side==='me') blue=Math.max(blue,u.x);
        else red=Math.min(red,u.x);
      });
      var line=Number.isFinite(blue+red)?(blue+red)/2:edge;
      var open=clamp(Math.abs(line-C)/(C*.62),0,1);
      var target=wide+(K.focus-wide)*open;
      if (still) target=1;
      var speed=1-Math.exp(-dt*K.pan);
      zoom+=(target-zoom)*speed;
      var span=Math.max(0,C-C/zoom);
      focus+=(clamp(line,C-span,C+span)-focus)*speed;
      focus=clamp(focus,C-span,C+span);edge=line;
    }
    function clearPath(u,targets) {
      if (!u.troop.gun) return [];
      return (u.side==='me'?mine:foes).filter(function (v) {
        if (!v.n || v===u || v.troop.art) return false;
        return targets.some(function (d) {
          var dx=d.x-u.x,dy=d.y-u.y, span=dx*dx+dy*dy;
          if (!span) return false;
          var k=((v.x-u.x)*dx+(v.y-u.y)*dy)/span;
          return k>0 && k<1 && Math.hypot(v.x-u.x-k*dx,v.y-u.y-k*dy)<K.spacing;
        });
      });
    }
    return {step:step,spring:spring,order:order,ready:ready,repel:repel,follow:follow,clearPath:clearPath,
      camera:function () {return {x:focus,zoom:zoom,line:edge};},
      release:function (u) { u.troop.aim=null; }};
  };
})(window.G = window.G || {});
