/* 일기토 동작표. 기본 시트의 칸 번호는 십의 자리가 행, 일의 자리가 열(0부터).
   상대를 향한 방향과 발밑은 그리는 쪽에서 맞춘다. 판정이나 난수는 쓰지 않는다. */
(function (G) {
  'use strict';
  var D = G.FX.duel, M = D.motion, art = G.DUEL_ART;
  var columns = { wind: 0, swing: 2, contact: 3, follow: 4, recover: 5 };
  var rows = { slash: 0, thrust: 1, bash: 2, rise: 3 };
  // 공격 전용 시트가 없는 해적·괴물도 서로 다른 준비·타격·회수 자세를 쓴다.
  var basic = {
    slash:  [0, 1, 2, 3, 4, 5],
    thrust: [10, 11, 1, 3, 3, 11],
    bash:   [0, 2, 3, 4, 4, 5],
    rise:   [5, 4, 4, 3, 2, 1]
  };
  var clips = {
    ready: [30, 10, 31, 32, 31, 30], guard: [10, 11, 12], guardHit: [12, 13, 11, 10],
    parry: [11, 12, 13], rebound: [13, 20, 10], block: [10, 11, 12, 13],
    first: [30, 31, 32, 32], turn: [35, 10, 31], resist: [10, 12, 13, 10],
    whiff: [1, 2, 3, 4, 4], exposed: [4, 5, 11, 10],
    seize: [31, 11, 12, 3], lock: [3, 4, 4, 5], bound: [20, 20, 21, 21, 21],
    keep: [5, 10, 32, 32], release: [32, 31, 10, 30],
    parley: [10, 30, 34, 34, 34, 35, 30], listen: [31, 10, 30, 35],
    yield: [32, 31, 10, 30, 21, 21], accept: [34, 35, 30],
    bluff: [31, 32, 34, 34, 32, 31], startled: [10, 20, 35, 20, 10],
    roar: [10, 31, 34, 34, 34, 34, 31], dazed: [20, 20, 11, 10],
    lure: [32, 10, 34, 32, 10], trip: [31, 20, 21, 21, 21, 10],
    draw: [30, 10, 31], shoot: [32, 32, 20], toss: [1, 2, 3, 4],
    pocket: [5, 10, 30], flourish: [30, 31, 1, 2], victory: [5, 31, 34, 34, 35],
    check: [11, 12, 10]
  };
  var moving = { approach: 1, pursue: 1, retreat: -1, return: 1, enter: 1, leave: -1 };
  // 준비 자세, 칼을 받아내는 세 칸, 유인·설득의 손짓. 오른쪽 전투원은 발을 축으로 뒤집는다.
  var forms = {
    eu:[[30,31,11,32],[10,11,12],[32,10,34,31],[10,30,34,35]],
    kr:[[30,10,12,11],[11,12,13],[31,32,10,30],[11,10,34,30]],
    jp:[[31,30,11,10],[10,12,11],[10,31,30,32],[11,31,30,34]],
    cn:[[30,32,13,11],[13,11,10],[32,34,31,10],[12,11,34,35]],
    is:[[31,32,10,13],[11,13,12],[11,10,31,32],[13,30,34,31]],
    in:[[30,13,12,10],[13,12,10],[13,11,32,30],[10,31,34,32]],
    se:[[30,31,32,11],[10,13,11],[30,32,31,34],[11,30,34,32]],
    af:[[30,10,13,12],[12,10,11],[12,13,30,31],[12,10,34,30]],
    am:[[31,11,10,12],[11,10,13],[31,10,34,30],[13,11,34,30]]
  };
  function injury(f) {
    var ratio = f.hp / f.maxHp, h = M.injury.hp;
    return ratio <= h[2] ? 3 : ratio <= h[1] ? 2 : ratio <= h[0] ? 1 : 0;
  }
  // 17개 관절 표본 중 현재 구간의 앞뒤 두 칸을 보간한다. 접촉은 늘 8번 칸이다.
  var phases = { wind:[0,4], swing:[4,8], contact:[8,8], follow:[8,10], recover:[10,16] };
  function pathKey(f, name) {
    var id = f.school.id;
    var variant = id+'_'+f.method+(f.female ? '_f' : '');
    if (G.DUEL_PATHS[variant] && G.DUEL_PATHS[variant][name]) return variant;
    return f.female && G.DUEL_PATHS[id+'_f'][name] ? id+'_f' : id;
  }
  function method(f) { return M.methods[f.method] || M.methods.even; }
  function strongCut(f) { return f.variant==='bash' || (f.variant==='slash' && f.method==='heavy'); }
  // 휘두르기 전의 짧은 정지. 실제 시간을 추가하지 않고 준비 동작 안에 배분한다.
  function phaseTime(f) {
    var p = f.pt || 0;
    if (f.pose==='wind' && strongCut(f)) return Math.min(1,p/(1-M.cut.hold));
    return p;
  }
  function rhythm(f, timing, kind, opts) {
    var m = method(f), p = M.tempo[f.school.id], repeat = f.twice;
    if (f.female) p = p.map(function (v,i) { return v*M.gather.tempo[i]; });
    var chain = opts.combo, scale = chain ? M.comboTempo : 1, E = M.exchange;
    var w = (timing.wind+(timing.peakHold||0))*p[0]*scale, s = timing.swing*p[1]*scale;
    var end = kind==='hit' ? timing.follow*p[2]+timing.recover*p[3] : D.impact.gapAfter[kind];
    if (chain && chain.i<chain.n-1) end *= scale;
    var total = w+s+end, t = m.tempo, paired = opts.opening || opts.reply;
    var wind = w*t[0]*(repeat ? M.repeat.wind : 1)*(opts.reply ? E.answer : paired ? E.first : 1);
    var swing = s*t[1]*(paired ? E.swing : 1);
    var gap = end*(opts.opening ? E.openingEnd : opts.reply ? E.replyEnd : 1);
    // 큰 동작은 준비에, 짧은 동작은 검을 되찾는 데에 더 쓴다.
    if (!paired) gap = Math.max(end*E.deflect,total-wind-swing);
    if (wind+swing+gap>total) wind = total-swing-gap;
    var follow = Math.min(gap*M.cut.low,timing.follow*p[2]*t[2]/t[3]*(repeat ? M.repeat.follow : 1));
    return {wind:wind,swing:swing,gap:gap,follow:follow,rest:Math.max(0,total-wind-swing-gap),total:total};
  }
  function track(f, time) {
    var phase = phases[f.pose], name = phase ? f.variant || f.move :
      ({flank:'guard',guardHit:'guard',block:'guard',idle:'tired'})[f.pose] || f.pose;
    if (f.female && moving[f.pose] && f.pose !== 'retreat') name = 'walk';
    var path = G.DUEL_PATHS[pathKey(f,name)][name];
    if (!path || (f.pose === 'idle' && !injury(f))) return null;
    var p = phaseTime(f);
    if (name === 'walk') p = stride(f).phase;
    if (f.pose === 'idle') p = time * M.injury.breath[injury(f)] / (2*Math.PI) % 1;
    if (f.pose === 'guard' || f.pose === 'flank') p *= .5;
    if (f.pose === 'guardHit') p = .5 + p*.5;
    var at = phase ? phase[0] + p*(phase[1]-phase[0]) : 16*p;
    var i = Math.min(15, Math.floor(at));
    return path[i].map(function (n,j) { return n+(path[i+1][j]-n)*(at-i); });
  }
  // 발을 모을 때 속도를 늦추고 발끝으로 밀 때 가속한다. 한 걸음마다 이동 거리는 같다.
  function gait(f, p, span) {
    if (!span) return p;
    var stride = stepLength(f)/2, steps = Math.max(1,Math.round(Math.abs(span)/stride));
    var angle = steps*2*Math.PI;
    return p - ((f.female ? M.gather.cadence : 0)+method(f).gather)*Math.sin(p*angle)/angle;
  }
  function travel(f, ease) {
    if (moving[f.pose]) ease = gait(f,ease,f.travel.to-f.travel.from);
    if (f.pose !== 'swing' && f.pose !== 'retreat' && f.pose !== 'recover') return ease;
    var p = track(f,0), path = G.DUEL_PATHS[pathKey(f,f.pose === 'retreat' ? 'retreat' : f.variant)];
    if (!p) return ease;
    if (f.pose === 'retreat') return ease+(p[0]/path.retreat[16][0]-ease)*M.rig.retreat;
    var row = path[f.variant];
    if (f.pose === 'recover') return Math.max(0,Math.min(1,1-p[0]/row[10][0]));
    var span = row[8][4]-row[4][4], edge = span ? (p[4]-row[4][4])/span : ease;
    return ease+(Math.min(1,Math.max(0,edge))-ease)*M.rig.reach;
  }
  var extended = {
    parry: [20, 21, 22], trip: [10, 11, 32, 32, 33, 35, 23],
    bound: [30, 31, 32, 33, 33], dazed: [0, 1, 2, 1], startled: [23, 0, 24, 25]
  };
  var recoil = {
    slash:  [[1, 2], [0, 1, 2], [0, 0, 1, 2]],
    thrust: [[3, 5], [3, 4, 5], [3, 4, 4, 5]],
    bash:   [[10, 12], [10, 11, 12], [10, 11, 11, 12]],
    rise:   [[13, 15], [13, 14, 15], [13, 14, 14, 15]]
  };
  var baseHits = { slash: [20, 20, 10], thrust: [20, 13, 10], bash: [20, 11, 10], rise: [13, 20, 10] };

  function frame(seq, p, img) {
    var n = seq[Math.min(seq.length - 1, Math.floor(p * seq.length))];
    return [Math.floor(n / 10), n % 10, img];
  }
  function column(f) {
    var col = columns[f.pose];
    if (f.pose === 'wind' && phaseTime(f) >= M.wind[f.variant || f.move]) col = 1;
    if (f.pose === 'swing' && f.pt >= M.extend[f.variant || f.move]) col = 3;
    if (f.pose === 'follow' && f.pt < (strongCut(f) ? M.cut.low : M.followHold)) col = 3;
    if (f.pose === 'recover' && f.pt < M.followHold) col = 4;
    return col;
  }
  function sample(f) {
    var p = Math.max(0, Math.min(1, f.pt || 0)), col = column(f), mv = f.variant || f.move || 'slash';
    var form = forms[f.school && f.school.id || 'eu'];
    var quick = f.method==='quick', heavy = f.method==='heavy';
    if (f.pose==='measure') return frame(quick ? [13,31,form[0][2],30] : heavy ? [11,10,form[0][1],30] : form[0],p);
    if (f.pose==='read') return frame([form[0][1],quick ? 13 : 11,form[1][0]],p);
    if (f.pose==='wind' && p<M.cut.release && (quick || heavy || f.twice))
      return [1,f.twice ? 2 : quick ? 3 : 1];
    if (f.female && f.pose === 'ready') return frame([31,form[0][2],form[0][1],30],p);
    if (f.pose === 'ready' || f.pose === 'first') return frame(form[0], p);
    var guard = f.guardPoint || f.spriteId && G.DUEL_GUARD[f.spriteId];
    if (guard && ((f.pose === 'guard' && p > M.cut.low) || ((f.pose === 'guardHit' || f.pose === 'parry') && p < M.cut.contact)))
      return [1,guard[0]];
    if (f.pose==='guard' || f.pose==='flank' || f.pose==='block') {
      if (quick) return frame([f.female?31:13,form[1][2],10,12],p);
      if (heavy) return frame([f.female?32:10,11,form[1][0],13],p);
    }
    if (f.pose==='parry' && f.incoming) return frame(f.incoming==='bash' ? [13,12,11,31] : [12,13,10,f.female?31:30],p);
    if (f.female) {
      if (f.pose === 'flank') return frame([31,form[1][0],form[1][1]],p);
      if (f.pose === 'guard' || f.pose === 'block') return frame([form[1][1],13,form[1][2]],p);
      if (f.pose === 'parry' || f.pose === 'guardHit') return frame([form[1][2],12,form[0][1],31],p);
      if (f.pose === 'wind' && p < M.gather.draw) return frame([form[0][1]],0);
      if (f.pose === 'recover' && p > M.gather.return) return frame([mv === 'thrust' ? 12 : 31],0);
    }
    if (f.pose === 'flank' || f.pose === 'guard' || f.pose === 'block') return frame(form[1],p);
    if (f.pose === 'lure') return frame(form[2],p);
    if (f.pose === 'parley') return frame(form[3],p);
    if (f.pose === 'idle' && !f.stun && injury(f) >= 2) {
      if (injury(f) === 3 && f.reactSheet) return [1,0,f.reactSheet];
      return [3,1];
    }
    if (col != null) {
      if (!f.atkSheet) return frame(basic[mv], col / basic[mv].length);
      if (mv === 'rise') return [3, col < 3 ? 0 : col === 3 ? 1 : 2, f.atkSheet];
      return [rows[mv], col, f.atkSheet];
    }
    if (f.preFall > 0 && !f.fly) {
      var before = 1 - f.preFall / f.preTotal;
      return f.reactSheet ? frame([30, 31], before, f.reactSheet) : [2, 0];
    }
    if (f.pose === 'hit') {
      var hit = f.reaction;
      if (!hit) return [3, D.idleFrame]; // 비밀무기는 선 자세로 움찔한다.
      var band = f.hardHit ? 2 : f.matchup < 0 ? 0 : 1;
      if (f.reactSheet) return frame(recoil[hit][band], p, f.reactSheet);
      return frame(baseHits[hit], Math.pow(p, M.hitEase[band]));
    }
    if (f.pose === 'rebound' && f.atkSheet) return frame([33, 34, 35], p, f.atkSheet);
    if (f.reactSheet && extended[f.pose]) return frame(extended[f.pose], p, f.reactSheet);
    if (moving[f.pose]) {
      // 별도 보행 그림이 없는 전투원은 자기 그림의 디딤·교차·회수 자세를 잇는다.
      var cycle = art.fighterFiles[f.spriteId] ? [30,31,32,33,34,35,32,31] : [30,10,31,32,13,32,31,10];
      if (f.female && !art.fighterFiles[f.spriteId]) cycle = [31,10,30,31,32,12,32,31];
      return frame(cycle, stride(f).phase);
    }
    if (clips[f.pose]) return frame(clips[f.pose], p);
    if (f.stun > 0) return f.reactSheet ? [0, 2, f.reactSheet] : [1, 1];
    return [3, D.idleFrame == null ? 0 : D.idleFrame];
  }

  function loadSteps(f) {
    var id = f.spriteId, key = id === 'main_admiral' ? 'admiral' : id;
    var cfg = G.HERO_MOTION && G.HERO_MOTION[key], mate = G.MATE_WALKS && G.MATE_WALKS[id];
    var steps = f.steps = {};
    function read(kind, file, loop, align, height, floor) {
      if (!G.Img.has(file)) return;
      G.Img.load(file).then(function (im) {
        if (im && f.steps === steps) steps[kind] = { img: im, loop: loop, align: align, height: height, floor: floor };
      });
    }
    var W = M.walk;
    if (cfg && cfg.loops) {
      ['walk','run'].forEach(function (kind) {
        var name = 'stride_' + kind;
        if (cfg.loops[kind]) read(kind, 'characters/' + key + '/motion/' + name, cfg.loops[kind],
          cfg.align && cfg.align[name], W.height, W.floor);
      });
    } else if (mate) {
      var story = id.indexOf('ar_') === 0;
      read('walk', mate.key, { cols: mate.columns || 4, rows: mate.rows || 2, count: mate.frames },
        null, story ? W.storyHeight : W.mateHeight, story ? W.storyFloor : W.mateFloor);
    }
  }
  function stepLength(f) {
    var run = f.pose === 'enter' || f.pose === 'leave';
    return (run ? M.walk.runStride : M.walk.stride) * (f.female ? (run ? M.gather.run : M.gather.stride) : 1)*method(f).stride;
  }
  function stride(f) {
    var run = f.pose === 'enter' || f.pose === 'leave', reverse = f.pose === 'retreat';
    var length = stepLength(f);
    var distance = Math.abs(f.x - (f.stepStart || 0));
    var phase = (distance / length) % 1;
    return { phase: reverse ? (1 - phase) % 1 : phase, run: run, flip: f.pose === 'leave' };
  }
  function stepFrame(f) {
    if (!moving[f.pose]) return null;
    var st = stride(f), source = f.steps && ((st.run && f.steps.run) || f.steps.walk);
    var loop = source && source.loop, i = Math.floor(st.phase * (loop ? loop.count : M.walk.cycle));
    if (loop && loop.times) {
      i = 0;
      while (i + 1 < loop.count && loop.times[i + 1] <= st.phase) i++;
    }
    var lift = !loop ? M.walk.stepLift * Math.pow(Math.sin(st.phase * Math.PI * 2), 2) :
      loop.lift ? loop.lift[i] * height(f) / source.height : 0;
    return { source: source, index: i, flip: st.flip, lift: lift };
  }
  function height(f) {
    var data = art.contact[f.spriteId];
    var s = D.stature;
    // 대기 그림에서 잰 키로 전투 내내 같은 배율을 쓴다. 웅크려도 키를 다시 키우지 않는다.
    var h = data ? s.standard + (data.height-s.standard)*s.retain : s.standard;
    return (s.giants[f.spriteId] || h) * D.spriteSize/256;
  }
  function scale(f) {
    var data = art.contact[f.spriteId];
    return height(f)/(data ? data.height : D.stature.standard);
  }
  function drawStep(ctx, f, step) {
    var src = step.source, im = src.img, loop = src.loop, i = step.index;
    var w = im.width / loop.cols, h = im.height / loop.rows, a = src.align;
    var k = height(f) / src.height, unit = (a ? a.h : M.walk.mateCellHeight) / h;
    var dx = a ? a.xy[i*2] : 0, dy = a ? a.xy[i*2+1] : 0;
    ctx.drawImage(im, (i % loop.cols)*w, Math.floor(i/loop.cols)*h, w, h,
      (dx - w*unit/2)*k, (dy - src.floor)*k, w*unit*k, h*unit*k);
  }
  G.DuelMotion = { sample: sample, loadSteps: loadSteps, stepFrame: stepFrame, drawStep: drawStep,
    height: height, columns: columns, rows: rows, basic: basic, moving: moving,
    injury: injury, track: track, travel: travel, scale: scale, pathKey: pathKey, gait: gait,
    method:method, phaseTime:phaseTime, rhythm:rhythm, strongCut:strongCut };
})(window.G = window.G || {});
