/* 가로 전장의 4+4명과 3+2명 대형. 그림판 한 칸은 320×320, 발은 (160,306)에 모은다.
   원화 이름과 배치표는 art_sources/landwar-grid-20261215에 있다. */
(function (G) {
  'use strict';
  var A = G.LandSquad = {}, fx = G.FX.landwar, m = fx.squad;
  var stores = new WeakMap(), shadeCache = new WeakMap();
  A.prepare = function (c, scale) {
    if (G.Img.frameCache) stores.set(c, G.Img.frameCache(scale * fx.render.headroom, fx.render.frameMiB));
  };
  A.release = function (c) { stores.delete(c);shadeCache.delete(c); };
  A.frameImage = function (c, im, x, y, w, h, dw, dh) {
    var frame = stores.get(c);
    return frame && frame(im, x, y, w, h, dw, dh);
  };
  // 그림 수만 정한다. 실제 인원과 전투력은 부대 정보에 남는다.
  A.size = function (u) { return u.miniatures ? m.miniatures : u.figures === m.small ? m.small : m.size; };
  // 큰 부대는 전투 중 뒤쪽 줄을 더 펼친다. 편성판은 원래의 한 칸을 유지한다.
  A.count = function (n) {
    return n>0 ? 1+Math.min(fx.fieldBattle.front.muster-1,Math.ceil((n-1)/m.represented)) : 0;
  };
  A.front = function (u) { return u.miniatures ? 2 : Math.ceil(A.size(u)/2); };
  A.leader = function (u) { return u.miniatures ? 0 : u.side === 'en' && u.leader ? 1 : A.front(u)-1; };
  var pages = ['crew', 'ranks', 'east', 'south', 'west', 'action'];
  var regions = [
    'iberia','weurope','eeurope','russia','ottoman','persia','afghan','india','thai','vietnam','china','korea',
    'japan','malay','java','moluccas','wafrica','sahel','congo','ethiopia','swahili','mexico','maya','caribbean',
    'andes','amazon','woodland','plains','pueblo','northwest','maori','polynesia','micronesia','papua','australia'
  ];
  var blue = { inf: [0, 0], gun: [1, 5], art: [2, 12], cav: [3, 7], adm: [4, 14], drg: [6, 13], 낙타: [10,15], 코끼리: [11,16] };
  var red = { blade:17, musket:18, pike:19, cannon:20, bow:21, spear:19, chief:22 };
  var action = { 0:60, 1:61, 2:62, 3:63, 4:64, 5:65, 6:66, 7:67, 8:60, 12:62, 13:66, 14:64, 17:69, 18:70, 19:68, 21:71 };
  // 새 부대 그림과 기존 지역별 8장 동작 시트를 한 대형 안에서 함께 쓴다.
  var rows = new Map();
  function localRow(pair) {
    if (!pair) return null;
    var key = pair.join('/');
    if (rows.has(key)) return rows.get(key);
    var meta = G.LANDWAR_HD && G.LANDWAR_HD[pair[0]], row = meta ? meta.rows.indexOf(pair[1]) : -1;
    if (row < 0) return null;
    var cell = { id:pair[0], row:row, meta:meta, mounted:meta.mounts[row], weapon:meta.weapons[row] };
    rows.set(key,cell);
    return cell;
  }
  function localCell(u) {
    var region = u.region, hd = (G.LANDWAR_REGIONAL_HD || {})[region], reg = G.LANDWAR_ART.regions[region];
    if (u.homeland === 'nile' || u.homeland === 'maghreb') {
      if (u.leader) return localRow(reg.l);
      if (u.weapon === 'spear') return 43;
    }
    if (u.leader) return localRow((hd || reg).l);
    if (u.weapon === 'crossbow') return localRow(['west_europe','crossbow']);
    if (u.cls === 'horsearcher') return region === 'persia' ? 29 : 30;
    if (u.cls === 'cav') return 26;
    if (u.weapon === 'gun') {
      if (region === 'russia') return 27;
      if (region === 'ottoman') return 28;
      if (region === 'india') return localRow(reg.r);
      if (region === 'china') return 34;
      return 18;
    }
    if (u.weapon === 'cannon') return 20;
    var shot = u.cls === 'missile', row = localRow((hd || reg)[shot ? 'r' : 'm']);
    if (row && row.weapon === u.weapon) return row;
    if (u.weapon === 'bow') {
      if (region === 'andes') return localRow(['regional_america_a','maya_r']);
      return 21;
    }
    if (u.weapon === 'spear') {
      if (hd && regions.indexOf(region) < regions.indexOf('mexico')) return localRow(['regional_africa_a','wafrica_m']);
      if (hd && regions.indexOf(region) >= regions.indexOf('maori')) return localRow(['regional_pacific_b','papua_m']);
      if (hd) return localRow(['regional_america_b','amazon_m']);
      if (['korea','china','japan'].includes(region)) return localRow(['east_fighters','spearman']);
      if (['java','malay','moluccas'].includes(region)) return localRow(['southeast_asia','ayutthaya']);
      if (['persia','india','afghan'].includes(region)) return localRow(['india_central','afghan']);
    }
    return red[u.look] || 17;
  }
  function page(n) { return n && n.meta ? 'sprites/' + n.meta.image : 'sprites/lw_squad_' + pages[Math.floor(n / 12)]; }
  function clamp(t) { return Math.max(0, Math.min(1, t)); }
  function ease(t) { t = clamp(t); return t*t*(3-2*t); }
  A.cell = function (u) {
    if (u.side === 'me') {
      var key = u.type === 'cav' && u.ride && u.ride !== '말' ? u.ride : u.type;
      return blue[key] ? blue[key][+!!u.up] : null;
    }
    if (u.giant || u.look === 'beast') return null;
    var region = regions.indexOf(u.region);
    if (u.special && !u.special.early && !u.special.local && region >= 0) return 24 + region;
    if (u.local && region >= 0) return localCell(u);
    if (u.leader) return u.army === 'native' ? 59 : u.army === 'garrison' ? 23 : 22;
    return red[u.look] || 17;
  };
  // 중앙의 장교와 포수는 같은 부대의 호위와 함께 선다. 지역별 복식은 소속 부대만 쓴다.
  function member(u, i) {
    var n = A.cell(u);
    if (u.miniatures && i === A.leader(u) && (gun(n) || n === 35))
      return u.side === 'me' ? 4 : 22;
    if (i === 1) return n;
    if (u.local && u.leader) {
      if (u.clan && u.deputy && i === 2) return u.region === 'andes' ? localRow(['regional_pacific_c','andes_l']) :
        regions.indexOf(u.region) >= regions.indexOf('mexico') ? 59 : localRow(['regional_pacific_c','congo_l']);
      if (u.guard) return A.cell(u.guard);
      return n;
    }
    if (n === 35) return localRow(['east_fighters','spearman']);
    if (n === 2 || n === 12) return i < A.front(u) ? 6 : 1;
    if (n === 20) return 18;
    if (n === 4 || n === 14) return i < A.front(u) ? 0 : 8;
    if (n === 22 || n === 23 || n === 59) return i < A.front(u) ? 17 : 19;
    if (!u.miniatures && n === 0 && i >= A.front(u)) return 8;
    return n;
  }
  A.preload = function (units) {
    var keys = new Set([page(60)]);
    if (G.LandOfficers) G.LandOfficers.preload(units);
    units.forEach(function (u) {
      if (A.cell(u) == null) return;
      for (var i=0; i<A.size(u); i++) keys.add(page(member(u, i)));
    });
    keys.forEach(function (k) { if (G.Img.has(k)) G.Img.want(k); });
  };
  A.key = page;
  A.loading = function (u) {
    var slow = false;
    for (var i=0; i<A.size(u); i++) {
      var k = page(member(u,i));
      if (G.Img.pending(k)) return 'pending';
      if (G.Img.status(k) === 'loading') slow = true;
    }
    return slow ? 'slow' : null;
  };
  function mounted(n) { return (n && n.mounted) || [3,7,10,11,15,16,26,29,30,31,32,41].includes(n); }
  function gun(n) { return [2,12,20,35].includes(n); }
  function height(n) { return mounted(n) ? m.ride : gun(n) ? m.gun : m.foot; }
  // 요격을 피하는 동안 두 갈래로 갈라졌다가 원래의 발 위치로 되돌아온다.
  A.layout = function (u, x, y, face, count) {
    if (count <= 0) return [];
    var out = [], n = A.cell(u), gap = mounted(n) ? m.rideGap : m.gap;
    if (u.troop && u.miniatures) {
      return u.troop.rank.slice(0,A.count(count)).map(function (p) {
        return [x+(p.ox==null?p.sx-u.x:p.ox),y+(p.oy==null?p.sy-u.y:p.oy)];
      });
    }
    if (u.miniatures) {
      var battle = fx.fieldBattle, spread = mounted(n) ? m.rideGap : battle.pairGap;
      var members = Math.min(m.miniatures - 1, Math.ceil((count - 1) / m.represented));
      var points = [[x + spread * face, y]];
      for (var j = 0; j < members; j++) {
        var dy = battle.pairRows[j] + (u.part || 0) * Math.sign(battle.pairRows[j] || 1) * m.open;
        var dx = (j === 0 ? -1 : -.24) * spread;
        if (j === 0 && gun(n)) dx = -m.gunFront;
        points.push([x + dx*face, y + dy]);
      }
      return points;
    }
    var split = u.part || 0, size = A.size(u), cols = A.front(u);
    for (var i=0; i<size; i++) {
      var back = i >= cols, across = back ? i - cols - (size-cols-1)/2 : i - (cols-1)/2;
      var dx = across * gap;
      if (size === m.size) dx += (back ? -1 : 1) * m.offset / 2;
      var dy = (back ? -m.depth : 0) + across * m.slope;
      if (gun(n) && i === 1) { dx += m.gunFront; dy += m.gunDown; }
      if (split) {
        dy += (back ? -1 : 1) * split * (m.open + (i%2) * m.stagger);
        dx -= split * m.stagger * (i%2);
      }
      out.push([x+dx*face, y+dy]);
    }
    return out;
  };
  function frame(n, pose) {
    var p = pose.stage;
    var active = p === 'release' || p === 'recoil' || p === 'aim' || p === 'impact' || p === 'follow' ||
      p === 'advance' || p === 'charge' || p === 'windup';
    return active && action[n] != null && G.Img.get(page(action[n])) ? action[n] : n;
  }
  // 걸음을 내디딜 때 뒷발과 앞발의 지면 접촉 시점을 어긋나게 한다. 기수는 말의 보폭과 다른 주기로 반동을 받는다.
  function step(c, source, x, y, size, pose, ride, cell) {
    var phase = pose.time * Math.PI * 2, top = size * (ride ? .78 : .70);
    c.drawImage(source,x,y,cell,cell*top/size,0,0,size,top);
    var legs = ride ? 4 : 2, span = size / legs;
    for (var i = 0; i < legs; i++) {
      var beat = phase + (ride ? [0, .73, 3.14, 3.87][i] : i * Math.PI);
      var pivot = (i+.5) * span;
      c.save(); c.translate(pivot,top-.5); c.rotate(m.swing * Math.sin(beat));
      c.drawImage(source,x+i*cell/legs,y+cell*top/size,cell/legs,cell*(1-top/size),-span/2,0,span,size-top);
      c.restore();
    }
  }
  function localFrame(c, n, im, p, height) {
    var meta = n.meta, anim = meta.acts[p.act] || meta.acts.idle;
    var walk = ['walk','charge','back'].includes(p.act);
    var j = walk ? Math.floor(Math.abs(p.time) * anim.length) % anim.length : Math.max(0, Math.min(anim.length-1,p.frame));
    var ratio = height / meta.bhs[n.row];
    var w=meta.cw*ratio,h=meta.ch*ratio;
    var pic=A.frameImage(c,im,anim[j]*meta.cw,n.row*meta.ch,meta.cw,meta.ch,w,h);
    if(pic)c.drawImage(pic,-meta.px*ratio,-meta.py*ratio,w,h);
    else c.drawImage(im,anim[j]*meta.cw,n.row*meta.ch,meta.cw,meta.ch,-meta.px*ratio,-meta.py*ratio,w,h);
  }
  // 공용 궁병·총병의 머리 위치에 전립, 삿갓, 투구를 맞춘다. 당긴 자세에서는 머리도 앞으로 숙인다.
  var headAt = { 21:[137,51], 71:[129,101], 18:[123,51], 70:[111,63] };
  var hats = { korea:'brim', japan:'lacquer', china:'iron', vietnam:'reed', thai:'reed' };
  var hatCache = {};
  function headwear(c,region,cell) {
    var at=headAt[cell], style=hats[region];
    if (!at || !style) return;
    if (!hatCache[style]) {
      var layer=document.createElement('canvas');
      layer.width=124; layer.height=80;
      var d=layer.getContext('2d'), straw=style==='reed', dark=style==='lacquer';
      d.translate(62,64);
      var shade=d.createLinearGradient(-34,0,30,0);
      shade.addColorStop(0,straw?'#79502b':'#11121a');
      shade.addColorStop(.65,straw?'#eec982':style==='iron'?'#9097a2':'#43414a');
      shade.addColorStop(1,straw?'#9f7540':'#151821');
      d.strokeStyle=straw?'#593a21':'#100f14'; d.lineWidth=2; d.fillStyle=shade;
      d.beginPath();
      if (straw || dark) {
        d.moveTo(-52,0); d.lineTo(0,-39); d.lineTo(52,0); d.quadraticCurveTo(0,13,-52,0);
      } else {
        d.moveTo(-25,0); d.bezierCurveTo(-23,-48,21,-48,25,0);
      }
      d.fill();d.stroke();
      if (style==='brim') {
        d.fillStyle='#aa3025'; d.fillRect(-23,-12,46,7);
        d.fillStyle='#22232c'; d.beginPath(); d.ellipse(0,0,48,6,0,0,Math.PI*2);d.fill();d.stroke();
        d.beginPath();d.moveTo(-16,-19);d.quadraticCurveTo(-29,-62,-58,-48);d.lineTo(-16,-19);d.fill();
      }
      d.strokeStyle='#cb9f58';d.lineWidth=2;d.beginPath();d.moveTo(-22,1);d.lineTo(24,1);d.stroke();
      d.fillStyle='#e8bd67';d.beginPath();d.arc(12,-9,4,0,Math.PI*2);d.fill();
      if (style==='iron') {
        d.fillStyle='#8e171c'; d.beginPath();d.moveTo(0,-31);d.quadraticCurveTo(-18,-63,-41,-42);
        d.lineTo(-32,-34);d.lineTo(0,-31);d.fill();
      }
      hatCache[style]=layer;
    }
    c.drawImage(hatCache[style],at[0]-62,at[1]-64);
  }
  A.thumbnail = function (c, im, n, span, region) {
    if (n.meta) {
      var h = n.meta.bhs[n.row], w = h * span / 300;
      c.drawImage(im, n.meta.px-w/2, n.row*n.meta.ch + n.meta.py-h, w,w,0,0,128,128);
    } else {
      c.drawImage(im, n%4*320+(320-span)/2, Math.floor(n%12/4)*320+10, span,span,0,0,128,128);
      c.save(); c.scale(128/span,128/span); c.translate((span-320)/2,-10);
      headwear(c,region,n); c.restore();
    }
  };
  function paint(c, u, s, face) {
    var p = s.p, n = s.n, source = G.Img.get(page(s.frame)), z = height(n);
    if (n.meta) {
      c.save(); c.translate(s.x+face*p.x,s.y+p.y); c.scale(face,1); c.rotate(p.tilt); c.scale(1,p.height);
      localFrame(c,n,source,p,z*m.localScale);
      c.restore(); return;
    }
    var x = (s.frame%4)*320, y = Math.floor(s.frame%12/4)*320;
    var moving = ['advance','charge','return','walk','back','aside','retreat','defeat'].includes(p.stage);
    c.save();
    c.translate(s.x + face*p.x, s.y + p.y);
    c.scale(face, 1); c.rotate(p.tilt); c.scale(1, p.height);
    c.translate(-z/2,-z*306/320);
    var pic=A.frameImage(c,source,x,y,320,320,z,z);
    if (moving && !gun(n)) step(c,pic||source,pic?0:x,pic?0:y,z,p,mounted(n),pic?pic.width:320);
    else if(pic)c.drawImage(pic,0,0,z,z);
    else c.drawImage(source,x,y,320,320,0,0,z,z);
    if (u && u.region && headAt[s.frame]) { c.scale(z/320,z/320); headwear(c,u.region,s.frame); }
    c.restore();
  }
  A.paint = function (ctx,u,face,layout,poses,t,queue) {
    var people = layout.map(function (at,i) {
      var n = member(u,i);
      var p = poses[i];
      var agent=u.troop && u.troop.rank[i];
      return {n:n, frame:frame(n,p), p:p, x:at[0], y:at[1], face:agent&&!u.defeated&&!u.retreat?agent.face:face,
        lead:i===A.leader(u),aide:!u.miniatures&&u.side==='me'&&u.leader&&u.cmdr&&i===1};
    }).sort(function (a,b) { return a.y+a.p.y-b.y-b.p.y; });
    if (people.some(function (s) {
      var key=page(s.frame);
      if(G.Img.get(key))return false;
      G.Img.want(key);return true;
    })) return false;
    if (queue) {
      people.forEach(function (s) {
        if (s.lead && u.detached) return;
        s.u=u;
        queue.push(s);
      });
      return true;
    }
    ctx.save();
    people.forEach(function (s) {
      var wide = mounted(s.n) || gun(s.n);
      ctx.fillStyle = 'rgba(21,22,19,.32)'; ctx.beginPath();
      var scale = s.p.scale || 1;
      ctx.ellipse(s.x+s.p.x*face-3, s.y, (wide ? 18 : 10)*scale, (wide ? 4 : 3)*scale, -.12, 0, Math.PI*2); ctx.fill();
    });
    if (!u.rush && !u.defeated && !u.part) G.LandWarPose.flag(ctx,u,u.x-face*(A.size(u)===m.size ? m.offset : 0),u.y,face,t,A.size(u)===m.size ? m.depth : 0);
    people.forEach(function (s) { drawMember(ctx,u,s,face,t); });
    ctx.restore();
    return true;
  };
  // 원화의 투명한 윤곽을 빛이 비치는 반대쪽 땅에 눕힌다. 같은 동작의 병사는 작은 그림을 공유한다.
  function castShadow(ctx,s) {
    var cache=shadeCache.get(ctx), sh=fx.motion.shadow;
    if (!cache) {cache=new Map();shadeCache.set(ctx,cache);}
    var cell=s.frame, frame=cell.meta?cell.id+'/'+cell.row+'/'+s.p.act+'/'+s.p.frame:cell;
    var pic=cache.get(frame);
    if (!pic) {
      pic=document.createElement('canvas');
      var span=pic.width=pic.height=sh.size, c=pic.getContext('2d');
      var pose=Object.assign({},s.p,{x:0,y:0,tilt:0,height:1,time:0,stage:'idle'});
      paint(c,s.u,{x:span/2,y:span*.8,n:s.n,frame:cell,p:pose},1);
      c.globalCompositeOperation='source-in';
      c.fillStyle='#21191c';c.fillRect(0,0,span,span);
      if (cache.size>=sh.cache) cache.delete(cache.keys().next().value);
      cache.set(frame,pic);
    }
    ctx.save();ctx.globalAlpha*=sh.opacity;
    ctx.transform(s.face,0,-sh.lean,-sh.rise,0,0);
    ctx.drawImage(pic,-sh.size/2,-sh.size*.8);
    ctx.restore();
  }
  // 양군의 발을 함께 정렬해 기병 사이로 보병이 지나가도 가까운 쪽이 앞에 그려진다.
  A.paintField = function (ctx,list,t) {
    var f=fx.fieldBattle.front;
    ctx.save();
    list.sort(function (a,b) { return a.y-b.y; });
    list.forEach(function (s) {
      var k=s.p.scale, wide=mounted(s.n)||gun(s.n);
      ctx.save(); ctx.translate(s.x+s.face*s.p.x*k,s.y); ctx.scale(k,k);
      if (!(G.Game && G.Game.fxLite)) castShadow(ctx,s);     // 그림 효과 「가볍게」에서는 발밑 그늘만 남긴다
      ctx.fillStyle='rgba(20,16,13,.4)'; ctx.beginPath();
      ctx.ellipse(0,0,wide?18:10,wide?4:3,0,0,Math.PI*2); ctx.fill();
      ctx.restore();
    });
    list.forEach(function (s) {
      if (s.lead && !s.u.defeated && !s.u.retreat) {
        ctx.save();ctx.translate(s.x,s.y);ctx.scale(s.p.scale,s.p.scale);
        G.LandWarPose.flag(ctx,s.u,s.u.troop.sign*(fx.motion.guidon.offset-f.flags),0,s.u.troop.sign,t,f.flags);
        ctx.restore();
      }
      drawMember(ctx,s.u,s,s.face,t);
    });
    ctx.restore();
  };
  function drawMember(ctx,u,s,face,t) {
      if (s.lead && u.detached) return;
      var scale = s.p.scale || 1;
      ctx.save();
      ctx.translate(s.x,s.y); ctx.scale(scale,scale); ctx.translate(-s.x,-s.y);
      var officer=(s.lead||s.aide) && !(u.miniatures && !u.leader && !u.cmdr && u.side==='me') &&
        G.LandOfficers && G.LandOfficers.member(ctx,u,s,face,t,s.aide);
      if (!officer) paint(ctx,u,s,face);
      if (s.lead && u.miniatures && !u.troop && !officer) G.LandWarPose.flag(ctx,u,s.x,s.y,face,t,0);
      if (s.p.exhale && !gun(s.n) && !(officer && u.signalUntil>t)) {
        var z=officer?fx.officer.size:height(s.n);
        G.LandWarFx.breath(ctx,s.x+face*(s.p.x+5),s.y-z*s.p.height*.78,face,s.p.exhale);
      }
      ctx.restore();
  }
  A.fall = function (ctx, d, p) {
    var n = d.cell;
    if (n == null || !G.Img.get(page(n))) return false;
    ctx.save(); ctx.globalAlpha *= p.alpha;
    if (d.scale) {ctx.translate(d.x,d.y);ctx.scale(d.scale,d.scale);ctx.translate(-d.x,-d.y);}
    paint(ctx,d,{x:d.x, y:d.y, p:p, n:n, frame:n},d.face);
    ctx.restore(); return true;
  };
  A.member = member;
  A.regions = regions;
})(window.G = window.G || {});
