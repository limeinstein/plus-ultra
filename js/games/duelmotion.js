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
  var moving = { approach: 1, pursue: 1, retreat: -1, flank: 1, return: 1, enter: 1, leave: -1 };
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
    if (f.pose === 'wind' && f.pt >= M.wind[f.variant || f.move]) col = 1;
    return col;
  }
  function sample(f) {
    var p = Math.max(0, Math.min(1, f.pt || 0)), col = column(f), mv = f.variant || f.move || 'slash';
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
  function stride(f) {
    var run = f.pose === 'enter' || f.pose === 'leave', reverse = f.pose === 'retreat';
    var length = run ? M.walk.runStride : M.walk.stride;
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
    return (data ? data.height : D.spriteSize) * D.spriteSize / 256;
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
    height: height, columns: columns, rows: rows, basic: basic, moving: moving };
})(window.G = window.G || {});
