/* 편성 칸에서 출발한 병사의 발 위치·대형·추격. 사상자와 특기 판정은 LandBoard에 남긴다.
   x는 좌우, z는 카메라 쪽 거리, h는 지면 높이. 바닥에 투영한 sx,sy가 탄착·발자국·그림자의 공통 기준이다.
   투영·충돌·시점은 코덱스 검토판(codex/landwar-miniatures 581af13)의 것이고, 움직임은 차례에 맞춘 대형 이동으로 바꿨다 (2026-12-18).
   - 부대마다 대형의 기준점(ax,az)이 있고 병사는 그 안의 제자리를 따라간다. 기준점은 명령을 받을 때에만 움직인다
     (예외: 맞닿아 싸우다 밀려 벌어진 작은 틈은 차례 안에서도 다시 좁힌다 — press).
   - 차례가 시작되면 양군이 한 걸음씩 다가선다(advance). 보병은 맞닿으면 멈추고, 같은 길의 아군 뒤에서는 간격을 지킨다.
   - 공격 명령(order)을 받으면 달려가 닿는다. 제 길의 선두 보병은 그 자리를 지키고, 뒤에서 나온 부대는 제 줄로 돌아간다.
   - 기병은 부딪친 뒤 크게 돌아 보병 뒤로 물러나 다음 돌격의 거리를 번다. 총병·포병은 서서 다시 잰다(장전 동작은 landwar.js).
   - 맞은 부대는 조금씩 밀려난다. 편성 칸·피해·차례는 바꾸지 않는다. 조정값은 G.FX.landwar.fieldBattle.front (order는 대형 이동).
   - 맞닿은 대형의 앞줄은 차례를 기다리는 동안에도 양쪽이 함께 겨룬다(engage → bouts). 창과 칼을 든 부대만이고, 총병·포병은 서서 다시 잰다.
   - 기병은 부딪친 뒤 말머리를 돌려(U턴) 옆 통로로 달려 돌아오고, 제자리 앞에서 다시 돌아 적을 본다. 도는 동안 대열이 선두를 따라 휜다. */
(function (G) {
  'use strict';
  var L=G.FX.landwar, F=L.fieldBattle, K=F.front, R=K.order, W=L.grid.worldW, C=W/2;
  var up=Math.sin(K.pitch), deep=Math.cos(K.pitch);
  function clamp(x,a,b) { return Math.max(a,Math.min(x,b)); }
  function depth(y) { return (y-K.center)/(up+(y-K.center)*deep/K.lens); }
  var far=depth(K.far), near=depth(K.near);

  G.LandFront = function (mine,foes,features) {
    var units=mine.concat(foes), people=[], bouts=[], focus=C, zoom=1, edge=C, laneZ=K.lane.map(depth), look=null, pressing=true;
    function project(p) {
      var soil=features[p.band], a=p.x/W;
      p.h=K.relief*Math.sin(a*14+p.z*.012)*Math.sin(a*9-p.z*.02);
      if (soil==='hill') p.h+=K.ridge*Math.pow(Math.sin(a*Math.PI),2);
      p.scale=K.lens/(K.lens-p.z*deep-p.h*up);
      p.sx=C+(p.x-C)*p.scale;
      p.sy=K.center+(p.z*up-p.h*deep)*p.scale;
    }
    function reach(z) { return (C-K.edge)*(1-z*deep/K.lens); }          // 그 깊이에서 갈 수 있는 좌우 폭
    function limit(x,z) { var r=reach(z); return clamp(x,C-r,C+r); }
    // 대형 안의 제자리: 앞줄 가운데가 부대장, 석 줄로 서고 뒤로 이어 붙는다
    function slot(f,i) {
      var row=Math.floor(i/3), col=[0,-1,1][i%3];
      // 말머리를 돌리는 동안에는 대열이 나아가는 쪽(hx,hz)을 따라 휜다
      if (f.hx!=null) return { x:f.ax-f.hx*(row-.5)*K.spacing-f.hz*f.sign*col*f.gap, z:f.az-f.hz*(row-.5)*K.spacing+f.hx*f.sign*col*f.gap };
      return { x:f.ax-f.face*(row-.5)*K.spacing, z:f.az+col*f.gap };
    }
    function enlist(u) {
      var f=u.troop, rank=f.rank;
      var count=u.miniatures?G.LandSquad.count(u.n):+(u.n>0);
      if (rank.length>count) rank.length=count;
      while (rank.length<count) {
        var i=rank.length, s=slot(f,i);
        var p={x:s.x,z:clamp(s.z,far,near),band:u.lane,face:f.face,walk:0,pace:0,
          vx:0,vz:0,shock:0,dust:0,phase:(i*.31+u.lane*.22+u.line*.18+(f.sign<0?.45:0))%1};
        project(p);rank.push(p);
      }
    }
    units.forEach(function (u) {
      var group=G.LandBoard.group(u), side=u.side==='me'?1:-1, z=depth(clamp(u.y,K.far,K.near));
      var x=C+(u.x-C)*(1-z*deep/K.lens);
      u.troop={rank:[],sign:side,face:side,group:group,gun:group==='gun',art:group==='art',
        horse:group==='cav'&&!u.giant&&u.look!=='beast',
        ax:x,az:z,gap:K.part/up,mode:'hold',path:[],home:{x:x,z:z},post:null,
        aim:null,enemy:null,attackers:[],spent:false,wait:0,drive:1,flip:u.line%2===0};
      enlist(u);
      // 병사들의 한가운데가 편성 칸의 자리에 오도록 대형을 옮겨 둔다 (전투 개시 때 부대가 튀지 않게)
      var f=u.troop, rank=f.rank;
      if (rank.length) {
        var mx=0,mz=0;
        rank.forEach(function (p) { mx+=p.x;mz+=p.z; });
        mx=x-mx/rank.length;mz=z-mz/rank.length;
        f.ax+=mx;f.az+=mz;f.home={x:f.ax,z:f.az};
        rank.forEach(function (p) { p.x+=mx;p.z+=mz;project(p); });
      }
    });
    function distance(a,b) { return Math.hypot(b.sx-a.sx,b.sy-a.sy); }
    function alive(u) { return u.n>0; }
    function friends(u) { return u.side==='me'?mine:foes; }
    function enemies(u) { return u.side==='me'?foes:mine; }
    function foot(u) { var f=u.troop; return !u.leader && !f.art && !f.horse; }   // 걸어서 전선을 이루는 부대
    // 같은 길에서 앞에 선 적을 먼저 보고, 길이 비었으면 가로로 가장 가까운 적을 본다
    function ahead(u) {
      var f=u.troop, best=null, score=Infinity;
      enemies(u).forEach(function (v) {
        if (!alive(v)) return;
        var d=Math.abs(v.troop.ax-f.ax)+(v.lane===u.lane?0:K.laneWeight*Math.abs(v.lane-u.lane))+(v.leader?K.escort:0);
        if (d<score) { score=d;best=v; }
      });
      return best;
    }
    // 같은 길에서 바로 앞에 선 아군 (간격을 지킬 상대)
    function fileLeader(u) {
      var f=u.troop, best=null, gap=Infinity;
      friends(u).forEach(function (v) {
        if (v===u || !alive(v) || v.lane!==u.lane || !foot(v) || v.troop.mode==='back') return;
        var d=(v.troop.ax-f.ax)*f.sign;
        if (d>0 && d<gap) { gap=d;best=v; }
      });
      return best;
    }
    function depthOf(u) { return Math.ceil(u.troop.rank.length/3)*K.spacing; }
    // 아군 보병 전선의 맨 앞. 기병이 물러설 자리의 기준이다
    function frontLine(u) {
      var f=u.troop, line=null;
      friends(u).forEach(function (v) {
        if (!alive(v) || !foot(v)) return;
        var x=v.troop.ax;
        if (line==null || (x-line)*f.sign>0) line=x;
      });
      return line;
    }
    function rally(u) {
      var f=u.troop, z=laneZ[u.lane], line=frontLine(u);
      var x=line-f.sign*f.lag;
      if (line==null) {
        // 보병이 남지 않았으면 처음 자리에서, 가장 가까운 적과 달려들 거리만큼은 떨어져 선다
        var v=ahead(u), run=v?v.troop.ax-f.sign*R.cavRun:f.home.x;
        x=(run-f.home.x)*f.sign>0?run:f.home.x;
      }
      // 지휘부 뒤로는 물러나지 않는다
      var rear=C-f.sign*(C-K.edge-R.rear);
      if ((x-rear)*f.sign<0) x=rear;
      return {x:limit(x,z),z:z};
    }
    // 기병은 처음 편성에서 보병 전선보다 물러나 있던 만큼을 지킨다 (적어도 cavBack)
    units.forEach(function (u) {
      var f=u.troop, line=frontLine(u);
      f.lag=Math.max(R.cavBack,line==null?0:(line-f.ax)*f.sign);
    });
    function go(u,path,mode) {
      var f=u.troop;
      f.path=path.map(function (p) { var z=clamp(p.z,far,near); return {x:limit(p.x,z),z:z}; });
      f.mode=mode;
    }
    function halt(u) { var f=u.troop; f.path.length=0; f.mode='hold'; f.hx=null; }
    // 반원으로 말머리를 돌리는 길. (x,z)에서 dir 쪽으로 가다가 out 쪽으로 돌아 반대로 나온다
    function uTurn(x,z,dir,out,r,list) {
      for (var i=1;i<=R.uTurnSteps;i++) {
        var a=Math.PI*i/R.uTurnSteps;
        list.push({x:x+dir*r*Math.sin(a),z:z+out*r*(1-Math.cos(a))});
      }
    }
    function pace(u) {
      var f=u.troop;
      if (f.mode==='charge') return f.gun?K.gunRun:u.leader?K.dash:f.horse?K.gallop:K.charge;
      if (f.mode==='wheel') return R.wheelPace;
      if (f.mode==='back') return u.leader?R.backPace*1.3:R.backPace;
      return K.pace[f.group]*R.marchRate;
    }
    // 차례의 첫머리: 양군이 한 걸음씩 다가선다. 앞선 부대부터 정해 뒤따르는 부대가 그 뒤를 지키게 한다
    function advance() {
      var list=units.filter(alive).sort(function (a,b) { return b.troop.ax*b.troop.sign-a.troop.ax*a.troop.sign; });
      list.forEach(function (u) { u.troop.plan=null; });
      list.forEach(function (u) {
        var f=u.troop;
        if (f.art || u.stun || f.mode==='charge') return;
        f.gap=K.row;
        var z=laneZ[u.lane];
        if (u.leader) { if (f.mode==='hold' && f.spent) go(u,[f.home],'back'); return; }
        if (f.horse) {
          if (f.mode==='wheel') return;
          var r=rally(u);
          if (Math.hypot(r.x-f.ax,r.z-f.az)>R.stride*.4) go(u,[r],'march');
          return;
        }
        var v=ahead(u), step=0;
        if (v) {
          var g=v.troop, dist=(g.ax-f.ax)*f.sign;          // 앞으로 남은 거리 (적이 뒤에 있으면 음수)
          var keep=f.gun?R.gunStand:R.contact;
          var mutual=!f.gun && v.lane===u.lane && foot(v) && !g.gun && !v.stun && !fileLeader(v) && !fileLeader(u);
          step=Math.min(R.stride*(f.gun?R.gunStep:mutual?1:R.pursuit),Math.max(0,dist-keep)*(mutual?.5:1));
        }
        var lead=fileLeader(u);
        if (lead) {
          var ahead0=lead.troop.plan!=null?lead.troop.plan:lead.troop.ax;
          step=Math.min(step,Math.max(0,(ahead0-f.ax)*f.sign-depthOf(lead)-R.fileGap));
        }
        f.plan=f.ax+f.sign*step;
        go(u,[{x:f.plan,z:z}],'march');
      });
    }
    function settled() {
      return units.every(function (u) { return !alive(u) || u.troop.mode!=='march'; });
    }
    // 공격 명령: 달려가 닿는다
    function order(u,v) {
      var f=u.troop, g=v.troop;
      f.aim=v; f.spent=true; f.wait=0; f.gap=K.row;
      if (f.mode!=='charge') f.post={x:f.mode==='hold'?f.ax:(f.path.length?f.path[f.path.length-1].x:f.ax),
        z:f.mode==='hold'?f.az:(f.path.length?f.path[f.path.length-1].z:f.az)};
      var dir=Math.sign(g.ax-f.ax)||f.sign;
      f.face=dir;
      if (f.art) return;
      if (f.gun) {
        if (Math.abs(g.ax-f.ax)>R.gunStand) go(u,[{x:g.ax-dir*R.gunStand,z:f.az}],'charge');
        return;
      }
      var side=Math.sign(u.lane-v.lane), support=!side && fileLeader(u);
      if (support) side=(f.flip=!f.flip)?1:-1;       // 앞선 아군이 붙어 있으면 그 곁으로 나선다
      go(u,[{x:g.ax-dir*R.contact*(side?.6:1),z:g.az+side*R.flank}],'charge');
    }
    function ready(u,v) {
      if (!u.n || !v.n) return true;
      var f=u.troop;
      if (f.art) return true;
      if (f.gun && f.mode==='hold') return true;
      var limit=f.gun?F.gunReach+K.spacing:K.reach;
      return f.rank.some(function (p) {
        return v.troop.rank.some(function (q) { return distance(p,q)<limit; });
      });
    }
    // 공격을 마친 뒤: 선두 보병은 그 자리를 지키고, 기병은 크게 돌아 물러나고, 나머지는 제 줄로 돌아간다
    function release(u) {
      var f=u.troop, v=f.aim;
      f.aim=null;
      if (!alive(u) || f.art) return;
      if (f.gun) { halt(u);f.face=f.sign; return; }
      if (u.leader) { go(u,[f.home],'back'); return; }
      if (f.horse) {
        // 부딪친 뒤 조금 지나쳐 말머리를 돌리고(U턴), 옆 통로로 달려 돌아와 제자리 앞에서 다시 돌아 적을 본다.
        // 바깥 줄은 전장 안쪽으로, 가운데 줄은 번갈아 돈다 (가장자리에는 돌 자리가 없다)
        var r=rally(u), out=u.lane===0?1:u.lane===2?-1:(f.flip=!f.flip)?1:-1, dir=f.face||f.sign;
        var lead=f.ax+dir*R.wheelLead, track=r.z+out*R.uTurn*2, way=[{x:lead,z:f.az}];
        uTurn(lead,f.az,dir,Math.sign(track-f.az)||out,clamp(Math.abs(track-f.az)/2,R.uTurn*.7,R.uTurn*1.6),way);
        var back=r.x-f.sign*R.uTurn*.2;
        if ((lead-back)*f.sign>R.uTurn) way.push({x:back,z:track});
        uTurn(way[way.length-1].x,track,-f.sign,-out,R.uTurn,way);
        way.push(r);
        f.drive=0;f.run=0;f.hx=dir;f.hz=0;f.gap=K.row*R.wheelFile;      // 도는 동안에는 대열을 좁힌다
        go(u,way,'wheel');
        f.course=0;
        for (var i=0,px=f.ax,pz=f.az;i<f.path.length;i++) { f.course+=Math.hypot(f.path[i].x-px,f.path[i].z-pz);px=f.path[i].x;pz=f.path[i].z; }
        return;
      }
      var own=v && !fileLeader(u) && (v.lane===u.lane || v.leader) && !v.troop.horse;
      if (own || !f.post) { halt(u); return; }
      go(u,[f.post],'back');
    }
    // 맞닿아 싸우던 두 대형이 맞고 밀려 틈이 벌어지면 다시 다가붙는다 (밀고 밀리는 전선). 앞의 적이 무너져 멀어진 틈은 다음 차례의 걸음으로 쫓는다
    function press(u,dt) {
      var f=u.troop, v=f.enemy;
      if (!pressing || f.wait>0 || f.aim || u.stun || !foot(u) || f.gun || !v || !alive(v) || v.lane!==u.lane || v.troop.art || fileLeader(u)) return;
      var g=v.troop, gap=(g.ax-f.ax)*f.sign-R.contact;
      if (gap<R.pressSlack || gap>R.pressReach || g.mode==='march' || g.mode==='charge') return;
      var both=foot(v) && !g.gun && g.mode==='hold' && !v.stun && !(g.wait>0) && !fileLeader(v);
      f.ax=limit(f.ax+f.sign*Math.min(R.pressPace*dt,gap*(both?.5:1)),f.az);
    }
    function move(u,dt) {
      var f=u.troop;
      f.wait=Math.max(0,f.wait-dt);
      if (f.mode==='hold') press(u,dt);
      if (f.mode==='hold' || f.wait>0 && f.mode!=='wheel') return 0;
      var goal=f.path[0];
      if (!goal) { f.mode='hold'; return 0; }
      var speed=pace(u), dx=goal.x-f.ax, dz=goal.z-f.az, len=Math.hypot(dx,dz), stepLen=speed*dt;
      if (len<=stepLen) {
        f.ax=goal.x;f.az=goal.z;f.path.shift();
        if (!f.path.length) {
          var was=f.mode;
          f.mode='hold';
          if (was!=='charge') f.face=f.sign;
          if (was==='wheel') { f.drive=1;f.filled=true;f.hx=null;f.gap=K.row; }
        }
      } else {
        f.ax+=dx/len*stepLen;f.az+=dz/len*stepLen;
        if (f.mode==='wheel') {
          // 나아가는 쪽으로 말머리가 천천히 돈다. 옆을 볼 만큼 돌았을 때 그림의 좌우가 바뀐다
          var turn=Math.min(1,dt*R.wheelTurn), hx=f.hx+(dx/len-f.hx)*turn, hz=f.hz+(dz/len-f.hz)*turn, h=Math.hypot(hx,hz)||1;
          f.hx=hx/h;f.hz=hz/h;
          if (Math.abs(f.hx)>R.uTurnFlip) f.face=Math.sign(f.hx);
          f.run+=stepLen;f.drive=Math.min(.95,f.run/Math.max(1,f.course));
        } else if (Math.abs(dx)>K.turn*.5 && f.mode!=='back') f.face=Math.sign(dx);
      }
      return speed;
    }
    function drive(u,dt) {
      var f=u.troop, rank=f.rank, speed=move(u,dt), moving=f.mode!=='hold';
      var top=(moving?speed:K.pace.inf)*R.catchUp;
      // 서 있을 때에는 가까운 적 쪽을 본다 (적진 깊숙이 들어간 뒤에도 등을 보이지 않게)
      if (!moving && !f.aim) {
        var v=f.enemy=ahead(u);
        if (v && Math.abs(v.troop.ax-f.ax)>K.turn) f.face=Math.sign(v.troop.ax-f.ax);
      }
      for (var i=0;i<rank.length;i++) {
        var p=rank[i], s=slot(f,i);
        p.paired=false;p.locked=f.art||(!moving&&u.leader);
        if (u.detached && !i) continue;
        people.push(p);
        var sway=Math.sin(p.phase*Math.PI*2)*K.relief;
        var dx=s.x-p.x, dz=s.z+sway-p.z, len=Math.hypot(dx,dz);
        var rate=Math.min(top/Math.max(1,len),K.brake);
        var smooth=Math.min(1,dt*K.brake*(f.mode==='charge'?2:1));
        p.vx+=(dx*rate-p.vx)*smooth;p.vz+=(dz*rate-p.vz)*smooth;
        if (f.art) p.vx=p.vz=0;
        p.x+=p.vx*dt+p.shock*Math.min(1,dt*K.brake);
        p.shock*=Math.max(0,1-dt*K.brake);
        p.z+=p.vz*dt;
        p.pace=Math.hypot(p.vx,p.vz);p.walk+=p.pace*dt;
        p.face=p.pace>L.motion.stopSpeed && Math.abs(p.vx)>Math.abs(p.vz)*.4 && f.mode!=='back' ? Math.sign(p.vx)||f.face : f.mode==='wheel' ? p.face : f.face;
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
    // 맞닿은 두 대형의 앞줄은 차례를 기다리는 동안에도 겨룬다 — 양쪽 모두. 보이는 모습일 뿐이고 피해는 차례의 공격이 정한다.
    // 창·칼을 든 부대만 겨루고, 총병·포병은 서서 다시 잰다. 묶인 부대(stun)는 손을 쓰지 못한다
    function fences(u) { var f=u.troop; return !f.art && !f.gun && !u.stun && !u.giant && u.look!=='beast' && !u.detached; }
    function busy(f) { return f.mode==='march' || f.mode==='wheel' || f.mode==='back'; }
    function engage() {
      bouts.length=0;
      mine.forEach(function (u) {
        var f=u.troop;
        if (!alive(u) || f.art || busy(f)) return;
        foes.forEach(function (v) {
          var g=v.troop;
          if (!alive(v) || g.art || busy(g)) return;
          if (Math.abs(g.ax-f.ax)>R.contact+K.spacing*2 || Math.abs(g.az-f.az)>K.row*2.4) return;
          var a=fences(u), b=fences(v), met=0;
          if (!a && !b) return;
          f.rank.forEach(function (p) {
            g.rank.forEach(function (q) {
              if (Math.abs(q.x-p.x)>K.spacing*R.boutReach || Math.abs(q.z-p.z)>K.depth*R.boutFile) return;
              if (a) p.paired=true;
              if (b) q.paired=true;
              if (!met++) bouts.push({x:(p.sx+q.sx)/2,y:(p.sy+q.sy)/2,scale:(p.scale+q.scale)/2,a:u,b:v,both:a&&b});
            });
          });
        });
      });
    }
    function update(u) {
      var f=u.troop, rank=f.rank;
      if (!rank.length) return;
      var x=0,y=0,speed=0;
      rank.forEach(function (p) {
        p.z=clamp(p.z,far,near);
        p.x=limit(p.x,p.z);
        project(p);x+=p.sx;y+=p.sy;speed+=p.pace;
      });
      u.x=u.tx=x/rank.length;u.y=u.ty=y/rank.length;
      u.moveSpeed=speed/rank.length;u.walked=rank[0].walk;
      u.march=u.moveSpeed>L.motion.stopSpeed;
    }
    function step(dt,still) {
      pressing=!still;                 // 계략을 고르는 동안에는 대형이 움직이지 않는다
      units.forEach(enlist);
      while (dt>0) {
        var tick=Math.min(K.step,dt);dt-=tick;
        people.length=0;
        units.forEach(function (u) { if (alive(u)) drive(u,tick); });
        separate();
        units.forEach(update);
      }
      engage();
    }
    // 맞은 부대는 병사가 튕기고, 대형도 조금 물러난다 (전선이 밀린다)
    function repel(u,attacker,n,heavy) {
      if (!attacker || attacker===u || u.giant || u.troop.art) return;
      var f=u.troop,d=Math.sign(u.x-attacker.x)||-f.sign;
      var share=Math.min(1,n/Math.max(1,u.n+n));
      f.wait=K.pushLife;
      f.rank.forEach(function (p) {
        p.shock=d*(heavy?K.knock:K.push)*(.7+Math.min(1,n/Math.max(1,u.n)))*(1+p.phase*.3);
      });
      // 맞붙어 싸울 때에만 대형이 밀린다. 멀리서 쏜 탄에는 병사만 움찔한다
      var close=Math.abs(attacker.troop.ax-f.ax)<R.contact*2.2 && !attacker.troop.gun && !attacker.troop.art;
      if (close && f.mode==='hold' && !u.leader) f.ax=limit(f.ax+d*(heavy?R.yieldHeavy:R.yield)*(.3+.7*share),f.az);
    }
    function follow(dt,wide,still) {
      var blue=-Infinity,red=Infinity;
      units.forEach(function (u) {
        if (!alive(u) || u.troop.art || u.troop.mode==='wheel') return;
        if (u.side==='me') blue=Math.max(blue,u.x);
        else red=Math.min(red,u.x);
      });
      var line=Number.isFinite(blue+red)?(blue+red)/2:edge;
      var open=clamp(Math.abs(line-C)/(C*.62),0,1);
      var target=wide+(K.focus-wide)*open, aim=line;
      // 공격이 벌어지는 곳으로 조금 당겨 본다 (watch). 계략을 고를 때에는 전장 전체를 보여 준다
      if (look) { target=Math.max(target,look.zoom);aim=look.x; }
      if (still) target=1;
      var speed=1-Math.exp(-dt*K.pan);
      zoom+=(target-zoom)*speed;
      var span=Math.max(0,C-C/zoom);
      focus+=(clamp(aim,C-span,C+span)-focus)*speed;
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
    return {step:step,advance:advance,settled:settled,order:order,ready:ready,release:release,
      watch:function (x,k) { look=x==null||!(k>1)?null:{x:x,zoom:k}; },
      repel:repel,follow:follow,clearPath:clearPath,bouts:function () { return bouts; },
      camera:function () {return {x:focus,zoom:zoom,line:edge};},
      laneY:function (lane) { return K.lane[lane]; }};
  };
})(window.G = window.G || {});
