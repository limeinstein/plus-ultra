/* 유적의 미궁. 필수 방은 선택 방을 밟지 않아도 모두 이어진다. */
(function (G) {
  'use strict';
  var GM = G.Games, U = G.U, UI = G.UI, K = G.BALANCE.ruinMaze;
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], WALLS = ['wn', 'we', 'ws', 'ww'];
  var DIRECTIONS = ['north', 'east', 'south', 'west'];
  var MOVE = { ArrowUp: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3 };
  var SYMBOL = { trap: '⚠', goblin: '♜', minotaur: '♉', raider: '⚔', up: '⇧', down: '⇩', exit: '▣' };
  var NAMES = { trap: '함정 방', goblin: '황금 고블린', minotaur: '미노타우로스', raider: '약탈꾼', gold: '금화 상자', item: '물건 상자', up: '위층 계단', down: '아래층 계단', exit: '탈출구' };
  var FOES = ['goblin', 'minotaur', 'raider'], ENCOUNTERS = FOES.concat('trap');
  var LANDMARKS = ['up', 'down', 'exit'];
  var LAYOUT_VERSION = 4;
  var CRETE = ['knossos', 'minotaur'];

  function floorPlan(tier, n, enemy, shuffle, legacy) {
    var size = n * n, entry = size - n, exit = n - 1;
    var rooms = Array.from({ length: size }, function (_, i) { return { id: i, links: [], walls: 0, event: '' }; });
    var cells = rooms.map(function (r) { return r.id; });
    var optional = new Set();
    function adjacent(i) {
      var x = i % n, y = Math.floor(i / n), options = [];
      for (var d = 0; d < 4; d++) {
        var xx = x + DX[d], yy = y + DY[d];
        if (xx >= 0 && yy >= 0 && xx < n && yy < n) options.push({ dir: d, to: yy * n + xx });
      }
      return options;
    }
    function connected() {
      var seen = new Set([entry]), q = [entry];
      for (var i = 0; i < q.length; i++) adjacent(q[i]).forEach(function (edge) {
        if (!optional.has(edge.to) && !seen.has(edge.to)) { seen.add(edge.to); q.push(edge.to); }
      });
      return seen.size === size - optional.size;
    }
    var special = Array(tier.deadEnds).fill('trap');
    if (enemy) special.unshift(enemy);
    function inner(i) { var x = i % n, y = Math.floor(i / n); return x > 0 && y > 0 && x < n - 1 && y < n - 1; }
    special.forEach(function (event) {
      var candidates = shuffle(cells.filter(function (i) { return i !== entry && i !== exit && !optional.has(i) && adjacent(i).every(function (e) { return !optional.has(e.to); }); }));
      function place(i) {
        optional.add(i);
        if (!connected()) { optional.delete(i); return false; }
        rooms[i].event = event;
        return true;
      }
      if (legacy || event === 'trap' || !candidates.filter(inner).some(place)) candidates.some(place);
    });
    function link(i, edge) {
      var back = (edge.dir + 2) % 4;
      rooms[i].links.push(edge);
      rooms[edge.to].links.push({ dir: back, to: i });
      rooms[i].walls |= 1 << edge.dir;
      rooms[edge.to].walls |= 1 << back;
    }
    var visited = new Set([entry]), stack = [entry];
    while (stack.length) {
      var i = stack[stack.length - 1];
      var next = shuffle(adjacent(i).filter(function (e) { return !optional.has(e.to) && !visited.has(e.to); }))[0];
      if (next) { link(i, next); visited.add(next.to); stack.push(next.to); }
      else stack.pop();
    }
    var shortcuts = [];
    cells.forEach(function (i) {
      if (optional.has(i)) { link(i, shuffle(adjacent(i))[0]); return; }
      adjacent(i).forEach(function (e) {
        if (i < e.to && !optional.has(e.to) && !(rooms[i].walls & (1 << e.dir))) shortcuts.push({ from: i, edge: e });
      });
    });
    shuffle(shortcuts).slice(0, Math.floor(n / 2)).forEach(function (e) { link(e.from, e.edge); });
    var caches = shuffle(cells.filter(function (i) { return i !== entry && i !== exit && !optional.has(i) && (legacy || inner(i)); }));
    rooms[caches[0]].event = 'gold'; rooms[caches[1]].event = 'item';
    return { width: n, entry: entry, exit: exit, rooms: rooms, required: cells.filter(function (i) { return !optional.has(i); }) };
  }

  function layoutRng(id, lv, version) {
    return U.makeRng(U.strHash('ruin-maze:' + (version < 3 ? 1 : version) + ':' + id + ':' + lv));
  }
  function oldFloorCount(tier, rng) {
    return tier.oldFloors[0] + Math.floor(rng() * (tier.oldFloors[1] - tier.oldFloors[0] + 1));
  }
  function savedMaze(id) {
    var s = G.Game && G.Game.state, logs = s && s.flags && s.flags.ruinMazes;
    var run = logs && logs['$' + id];
    return run && [1, 2, 3, LAYOUT_VERSION].includes(run.version) && K.tiers[run.level - 1] ? run : null;
  }
  function expeditionFloors(id) {
    var s = G.Game && G.Game.state;
    if (!s) return 1;
    var flags = s.flags || (s.flags = {});
    var depths = K.floorsByDifficulty[s.settings && s.settings.diff] || K.floorsByDifficulty.normal;
    var schedule = depths.join(',');
    if (!flags.ruinMazeDepths || flags.ruinMazeSchedule !== schedule) {
      var previous = flags.ruinMazeDepths || {}, logs = flags.ruinMazes || {};
      var plan = {}, remaining = depths.slice(), extra = 0;
      function takeDepth(n) {
        var i = remaining.indexOf(n);
        if (i < 0) return false;
        remaining.splice(i, 1);
        return true;
      }
      // 들어간 곳은 지도를 보존한다. 새 표의 같은 층수부터 한 자리씩 차감한다.
      Object.keys(logs).forEach(function (key) {
        var id = key.slice(1), run = savedMaze(id);
        if (!run) return;
        var n = run.version < 4 ? oldFloorCount(K.tiers[run.level - 1], layoutRng(id, run.level, run.version)) : previous[key] || 1;
        if (n === 1) return;
        plan[key] = n;
        if (!takeDepth(n)) extra++;
      });
      // 예전 6층처럼 새 표에 자리가 없는 미궁은 남은 가장 깊은 자리부터 대신한다.
      remaining.splice(Math.max(0, remaining.length - extra));
      var sites = G.DISCOVERIES.filter(function (d) {
        return GM.puzzleKind(d) === 'maze' && !logs['$' + d.id] && !(s.disc && s.disc[d.id] && s.disc[d.id].me);
      });
      var rng = U.makeRng(U.strHash('maze-sites:' + s.seed));
      U.shuffle(sites, rng);
      var unassigned = sites.filter(function (d) {
        var key = '$' + d.id;
        if (!takeDepth(previous[key])) return true;
        plan[key] = previous[key];
        return false;
      });
      unassigned.slice(0, remaining.length).forEach(function (d, i) { plan['$' + d.id] = remaining[i]; });
      flags.ruinMazeDepths = plan;
      flags.ruinMazeSchedule = schedule;
    }
    return flags.ruinMazeDepths['$' + id] || 1;
  }

  function baseLayout(id, lv, version) {
    var legacy = version < 3, tier = K.tiers[lv - 1];
    var rng = layoutRng(id, lv, version);
    function shuffle(a) { return U.shuffle(a, rng); }
    var count = version < 4 ? oldFloorCount(tier, rng) : expeditionFloors(id);
    var encounters = legacy ? shuffle(Array.from({ length: count }, function (_, i) { return i; })) : [];
    var width = legacy ? K.legacyWidths[lv - 1] : tier.width;
    return Array.from({ length: count }, function (_, i) {
      var enemy = legacy ? (i === encounters[0] ? 'goblin' : i === encounters[1] ? 'raider' : '') :
        (i === Math.floor((count - 1) / 2) ? (CRETE.includes(id) ? 'minotaur' : 'raider') : '');
      var floor = floorPlan(tier, width, enemy, shuffle, legacy);
      if (i > 0) floor.rooms[floor.entry].event = 'down';
      floor.rooms[floor.exit].event = i + 1 === count ? 'exit' : 'up';
      floor.gold = K.cacheGold[0] + Math.floor(rng() * (K.cacheGold[1] - K.cacheGold[0] + 1));
      floor.item = K.cacheItems[Math.floor(rng() * K.cacheItems.length)];
      return floor;
    });
  }

  function limitEncounters(floors, id, lv, legacy) {
    // 이미 걷던 길과 보물 위치를 보존하도록 방을 만든 뒤 사건만 추린다.
    var rng = U.makeRng(U.strHash('maze-encounters:' + id + ':' + lv) >>> 0);
    var odds = K.encountersByFloors[floors.length];
    var foeRoll = rng() * 100;
    var trapRoll = rng() * 100;
    var trapCount = odds.traps.filter(function (threshold) { return trapRoll >= threshold; }).length;
    var foes = [], traps = [];
    floors.forEach(function (floor) {
      floor.rooms.forEach(function (r) {
        if (r.event === 'trap') traps.push(r);
        else if (FOES.includes(r.event)) foes.push(r);
      });
    });
    function choose(rooms, count) {
      for (var i = 0; i < count && rooms.length; i++) rooms.splice(Math.floor(rng() * rooms.length), 1);
      rooms.forEach(function (r) { r.event = ''; });
    }
    if (legacy) choose(foes, foeRoll < odds.foe ? 1 : 0);
    choose(traps, trapCount);
    floors.forEach(function (floor) {
      floor.required = floor.rooms.filter(function (r) { return !ENCOUNTERS.includes(r.event); }).map(function (r) { return r.id; });
    });
    return floors;
  }
  GM.mazeLayout = function (id, lv, version) {
    var run = !version && savedMaze(id);
    if (run) { lv = run.level; version = run.version; }
    version = version || LAYOUT_VERSION;
    return limitEncounters(baseLayout(id, lv, version), id, lv, version < 3);
  };
  GM.mazeMonsterResult = function (id) {
    var logs = G.Game.state.flags && G.Game.state.flags.ruinMazes;
    return logs && logs['$' + id] && logs['$' + id].monsterResult;
  };

  GM.pz.maze = function (d, lv) {
    var s = G.Game.state, flags = s.flags || (s.flags = {});
    var logs = flags.ruinMazes || (flags.ruinMazes = {}), key = '$' + d.id;
    var run = savedMaze(d.id), busy = false, pendingTrap = null, message = '';
    if (run) lv = run.level;
    var version = run ? run.version : LAYOUT_VERSION, legacy = version < 3;
    var floors = baseLayout(d.id, lv, version);
    if (!run) {
      run = logs[key] = { version: LAYOUT_VERSION, level: lv, attempts: K.attempts, claimed: {}, defeated: {}, visited: [] };
      enter(0, floors[0].entry);
    } else if (run.version === 1) {
      var oldVisited = run.visited;
      run.version = 2;
      run.visited = floors.map(function (f, i) {
        if (i === run.floor) return oldVisited;
        var rooms = {};
        if (i < run.floor) f.required.forEach(function (roomId) { rooms[roomId] = true; });
        return rooms;
      });
    }
    if (run.complete) return Promise.resolve(true);
    limitEncounters(floors, d.id, lv, legacy);

    var multi = floors.length > 1, name = multi ? '다층 미궁' : '미궁';
    var intro = multi ? '계단으로 층을 오갈 수 있습니다. 모든 층의 일반 칸을 지나 마지막 층의 탈출구로 나가십시오.' : '일반 칸을 모두 지나 탈출구로 나가십시오.';
    var win = UI.window({ title: GM.pzTitle(name, lv), icon: 'gate', width: 860, closable: false,
      html: '<p class="maze-intro">' + intro + ' 전투와 함정 방은 건너뛸 수 있습니다.</p>' +
        '<div class="maze-expedition"><section class="maze-overview" aria-label="전체 층 지도"><h3>' + (multi ? '전체 층' : '미궁 지도') + '</h3><ol class="maze-overview-floors"></ol></section>' +
        '<div class="maze-expedition-map"><div class="maze-expedition-board"></div><div class="maze-admiral" aria-hidden="true"><span></span><i class="maze-party-icon">' + G.icon('people') + '</i></div></div><div class="maze-expedition-side"></div></div><div class="maze-expedition-status" role="status"></div>',
      buttons: [{ id: 'action', label: '조사한다', cls: 'navy', onClick: function () { void act(); return false; } },
        { label: '탐색을 멈춘다', value: false, cls: 'ghost', onClick: function () { if (busy) return false; GM.pzGaveUp = true; return true; } }],
      onKey: function (e) {
        var direction = MOVE[String(e.key).length === 1 ? e.key.toLowerCase() : e.key];
        if (direction == null || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return false;
        if (!e.repeat) move(direction);
        return true;
      } });
    win.el.classList.add('maze-expedition-win');
    var board = win.content.querySelector('.maze-expedition-board'), side = win.content.querySelector('.maze-expedition-side');
    var overview = win.content.querySelector('.maze-overview-floors');
    var status = win.content.querySelector('.maze-expedition-status'), actor = win.content.querySelector('.maze-admiral');
    var sprite = actor.firstChild, artKey = 'minigames/maze-admiral-' + (G.R.heroSex(s.player) === 'f' ? 'f' : 'm');
    var walking = G.FX.minigames.maze, canMove = window.matchMedia('(prefers-reduced-motion: no-preference)'), encounterArt = {};
    G.MinigameArt.mount(win.content, 'maze');
    G.Img.load(artKey).then(function (img) {
      if (!img || !win.el.isConnected) return;
      sprite.style.backgroundImage = 'url("' + new URL(img.src, document.baseURI).href + '")';
      sprite.style.backgroundSize = walking.columns * 100 + '% ' + walking.rows * 100 + '%';
      actor.classList.add('ready');
      draw();
    });
    var pictures = legacy ? ['goblin', 'raider', 'trap'] : [CRETE.includes(d.id) ? 'minotaur' : 'raider', 'trap'];
    Promise.all(pictures.map(function (event) {
      var key = event === 'minotaur' ? G.DUEL_ART.fighterFiles.minotaur : 'minigames/maze-' + event;
      return G.Img.load(key).then(function (img) {
        if (!img || !win.el.isConnected) return;
        encounterArt[event] = true;
        win.content.style.setProperty('--maze-' + event, 'url("' + new URL(img.src, document.baseURI).href + '")');
      });
    })).then(function () { if (win.el.isConnected) draw(); });

    function floor() { return floors[run.floor]; }
    function room() { return floor().rooms[run.pos]; }
    function token(i) { return run.floor + ':' + i; }
    function enter(i, pos) {
      run.floor = i; run.pos = pos; run.heading = 0;
      if (!run.visited[i]) run.visited[i] = {};
      run.visited[i][pos] = true;
      pendingTrap = null;
    }
    function missing(i) {
      var visited = run.visited[i] || {};
      return floors[i].required.filter(function (id) { return !visited[id]; }).length;
    }
    function totalMissing() { return floors.reduce(function (sum, f, i) { return sum + missing(i); }, 0); }
    function activeEvent(r) { return run.claimed[token(r.id)] ? '' : r.event; }
    function landmark(r) { return LANDMARKS.includes(r.event) ? r.event : ''; }
    function drawOverview() {
      overview.innerHTML = floors.map(function (f, i) {
        var label = (i + 1) + '층' + (i === floors.length - 1 ? ' · 탈출구' : '');
        var here = run.floor === i, visited = run.visited[i] || {};
        var cells = f.rooms.map(function (r) {
          var mark = landmark(r), cls = visited[r.id] ? 'seen' : 'shadow';
          if (here && run.pos === r.id) cls += ' position';
          return '<span class="' + cls + (mark ? ' ' + mark : '') + '">' + (SYMBOL[mark] || '') + '</span>';
        });
        return '<li data-floor="' + (i + 1) + '"' + (here ? ' aria-current="location"' : '') + '><b>' + label + '</b>' +
          '<div class="maze-overview-grid" style="--maze-width:' + f.width + '" aria-hidden="true">' + cells.join('') + '</div></li>';
      }).reverse().join('');
    }
    function actionLabel() {
      if (pendingTrap != null) return '함정을 피해서 지난다';
      var event = activeEvent(room());
      if (event === 'up') return '위층으로 올라간다';
      if (event === 'down') return '아래층으로 내려간다';
      if (event === 'exit') return '탈출한다';
      if (event === 'gold' || event === 'item' || (event && run.defeated[token(run.pos)])) return '보물을 챙긴다';
      if (event === 'goblin') return '황금 고블린에게 일기토를 건다';
      if (event === 'minotaur') return '미노타우로스와 맞선다';
      if (event === 'raider') return '약탈꾼과 육상전을 벌인다';
      return '';
    }
    function paintAdmiral(previous) {
      var n = floor().width, dir = run.heading || 0;
      function position(i) { return { left: ((i % n + 0.5) / n * 100) + '%', top: ((Math.floor(i / n) + 0.5) / n * 100) + '%' }; }
      var to = position(run.pos), row = dir / (walking.rows - 1) * 100;
      actor.style.left = to.left; actor.style.top = to.top;
      actor.style.width = (100 / n) + '%';
      actor.dataset.direction = DIRECTIONS[dir];
      sprite.style.backgroundPositionY = row + '%';
      if (previous != null || actor.dataset.floor !== board.dataset.floor) {
        actor.getAnimations().forEach(function (a) { a.cancel(); });
        sprite.getAnimations().forEach(function (a) { a.cancel(); });
        actor.dataset.floor = board.dataset.floor;
      }
      if (previous == null || !actor.classList.contains('ready') || !canMove.matches) return;
      actor.animate([position(previous), to], { duration: walking.walkMs, easing: 'ease-in-out' });
      var frames = Array.from({ length: walking.columns }, function (_, i) {
        return { backgroundPositionX: (i / (walking.columns - 1) * 100) + '%', offset: i / walking.columns, easing: 'steps(1, end)' };
      });
      frames.push({ backgroundPositionX: '100%', offset: 1 });
      sprite.animate(frames, { duration: walking.walkMs });
    }
    function draw(previous) {
      var f = floor(), current = room(), visited = run.visited[run.floor], unseen = missing(run.floor);
      var linked = new Set(current.links.map(function (e) { return e.to; }));
      var x = run.pos % f.width, y = Math.floor(run.pos / f.width);
      function lit(i) { return Math.abs(i % f.width - x) <= 1 && Math.abs(Math.floor(i / f.width) - y) <= 1; }
      board.style.setProperty('--maze-width', f.width);
      board.dataset.floor = run.floor + 1;
      board.innerHTML = f.rooms.map(function (r) {
        if (!visited[r.id] && !lit(r.id)) {
          var sign = landmark(r);
          return sign ? '<div class="exp-room fog" role="img" aria-label="' + NAMES[sign] + ' · 그림자"><span class="exp-mark ' + sign + '" aria-hidden="true">' + SYMBOL[sign] + '</span></div>' :
            '<div class="exp-room fog" aria-hidden="true"></div>';
        }
        var event = activeEvent(r), selected = r.id === run.pos, cls = 'exp-room ' + (selected ? 'current' : visited[r.id] ? 'visited' : 'near');
        var accessible = (selected ? '현재 위치' : visited[r.id] ? '방문한 방' : '횃불에 비친 방') + (event ? ' · ' + NAMES[event] : '');
        WALLS.forEach(function (wall, i) { if (!(r.walls & (1 << i))) cls += ' ' + wall; });
        var mark = event === 'gold' || event === 'item' ? '<span aria-hidden="true" class="exp-chest ' + event + '">' + G.icon('chest') + '</span>' :
          encounterArt[event] ? '<span aria-hidden="true" class="exp-event-art ' + event + '"></span>' :
          event ? '<span aria-hidden="true" class="exp-mark ' + event + '">' + SYMBOL[event] + '</span>' : '';
        if (selected && !actor.classList.contains('ready')) mark += G.MinigameArt.sprite('torch', 'exp-torch');
        return '<button type="button" class="' + cls + '" data-room="' + r.id + '" aria-label="' + accessible + '"' + (linked.has(r.id) && !busy ? '' : ' disabled') + '>' + mark + '</button>';
      }).join('');
      drawOverview();
      var total = floors.reduce(function (sum, plan) { return sum + plan.required.length; }, 0);
      var exhibit = pendingTrap != null ? 'trap' : activeEvent(current);
      side.innerHTML = '<div class="exp-floor">' + (run.floor + 1) + '층' + (multi ? ' <small>/ ' + floors.length + '층</small>' : '') + '</div>' +
        '<div class="exp-count">' + (multi ? '이 층' : '탐색한 칸') + ' <b>' + (f.required.length - unseen) + ' / ' + f.required.length + '</b></div>' +
        (multi ? '<div class="exp-count">전체 <b>' + (total - totalMissing()) + ' / ' + total + '</b></div>' : '') +
        '<div class="exp-count">남은 기회 <b>' + run.attempts + ' / ' + K.attempts + '</b></div>' +
        '<div class="padbtns"><span></span><button class="btn small" data-m="0" aria-label="위">↑</button><span></span><button class="btn small" data-m="3" aria-label="왼쪽">←</button><button class="btn small" data-m="2" aria-label="아래">↓</button><button class="btn small" data-m="1" aria-label="오른쪽">→</button></div>' +
        (encounterArt[exhibit] ? '<div class="exp-exhibit"><span aria-hidden="true" class="exp-event-art ' + exhibit + '"></span><b>' + NAMES[exhibit] + '</b></div>' :
          '<div class="exp-legend">' + (multi ? '⇧ ⇩ 계단 · ' : '') + '▣ 탈출구<br>' + G.icon('chest') + ' 금화 · 물건 상자</div>');
      var actLabel = actionLabel();
      win.action.hidden = !actLabel;
      win.action.disabled = busy;
      if (actLabel) win.action.textContent = actLabel;
      status.textContent = message;
      paintAdmiral(previous);
    }
    board.onclick = function (e) {
      var target = e.target.closest('[data-room]');
      if (!target) return;
      var edge = room().links.find(function (edge) { return edge.to === +target.dataset.room; });
      if (edge) move(edge.dir);
    };
    side.onclick = function (e) {
      var target = e.target.closest('[data-m]');
      if (target) move(+target.dataset.m);
    };
    function move(direction) {
      if (busy) return;
      pendingTrap = null;
      var edge = room().links.find(function (e) { return e.dir === direction; });
      if (!edge) { message = '벽이다. 다른 쪽을 살펴보자.'; draw(); return; }
      if (floor().rooms[edge.to].event === 'trap') {
        pendingTrap = edge.to;
        message = '앞방에 함정이 보인다. 돌아서거나, 가장자리로 조심히 지나갈 수 있다.';
        draw(); return;
      }
      arrive(edge.to);
    }
    function arrive(next) {
      pendingTrap = null;
      var previous = run.pos;
      run.heading = room().links.find(function (e) { return e.to === next; }).dir;
      run.pos = next; run.visited[run.floor][next] = true;
      var event = activeEvent(room());
      if (event === 'exit') {
        var unseen = totalMissing();
        message = unseen ? '아직 일반 칸 ' + unseen + '곳을 지나지 않았다. 지금 나가면 1층부터 다시 시작한다.' : '일반 칸을 모두 지났다. 이제 탈출할 수 있다.';
      } else if (event === 'up' || event === 'down') message = NAMES[event] + '이 보인다.';
      else if (event === 'trap') message = '함정을 밟지 않고 가장자리로 지나왔다.';
      else if (event) message = (run.defeated[token(next)] ? '남겨 둔 전리품' : NAMES[event]) + '이 보인다.';
      else message = '';
      if (G.Audio) G.Audio.sfx('click');
      draw(previous);
    }
    function casualties(n) {
      var mine = s.loc.mode === 'land' ? s.loc.party : s.fleet.crew;
      var lost = Math.max(0, Math.min(n, mine, s.fleet.crew));
      if (s.loc.mode === 'land') s.loc.party -= lost;
      s.fleet.crew -= lost;
      G.Game.refreshHud();
      return lost;
    }
    async function fail(reason) {
      run.attempts--;
      run.visited = [];
      enter(0, floors[0].entry);
      if (run.attempts > 0) {
        message = reason + ' 같은 미궁의 1층부터 다시 시작한다.'; draw(); return;
      }
      var lost = casualties(U.ri(K.casualties[0], K.casualties[1]));
      G.State.log('「' + d.name + '」 미궁 돌파 실패 · 탐험대 사상자 ' + lost + '명.');
      message = reason + ' 세 번의 기회를 다 썼다. 탈출하는 동안 탐험대에 사상자 ' + lost + '명이 발생했다.';
      run.attempts = K.attempts;
      busy = true; status.textContent = message; win.action.disabled = true;
      try { await UI.say(message, {}); }
      finally { win.close(false); }
    }
    function reward(r, gold, item) {
      if (item && !G.R.addItem(item)) { message = '소지품 칸이 가득 찼다. 전리품은 이 방에 남겨 두었다.'; return; }
      if (gold) s.player.gold += gold;
      run.claimed[token(r.id)] = true;
      message = (item ? '「' + G.ITEM[item].name + '」' : '금화 ' + U.num(gold) + '닢') + ' 획득!';
      G.State.log('「' + d.name + '」 ' + (run.floor + 1) + '층 · ' + message);
      G.Game.refreshHud();
    }
    async function fight(r) {
      var won = false, k = token(r.id);
      if (r.event === 'minotaur' && d.id === 'minotaur') {
        var result = await G.Monsters.meet(d, 'land');
        if (result.go) {
          run.monsterResult = result;
          run.defeated[k] = run.claimed[k] = true;
          message = '미노타우로스와의 결판을 마쳤다.';
        } else message = '미노타우로스에게서 물러났다.';
        return;
      }
      if (!run.defeated[k]) {
        if (r.event === 'goblin' || r.event === 'minotaur') {
          var foe = r.event === 'minotaur' ?
            Object.assign({ name: NAMES.minotaur, sprite: 'minotaur', look: 'rival' }, G.MONSTER_TALES.minotaur.duel) :
            Object.assign({ name: NAMES.goblin, look: 'brawler' }, K.goblin);
          won = (await GM.duel(foe, { place: 'explore' })) === 'win';
        } else {
          var party = s.loc.mode === 'land' ? s.loc.party : s.fleet.crew;
          var battle = await GM.landWar({ enemy: { name: NAMES.raider, kind: 'bandit', n: K.raiders[lv - 1], leader: '약탈꾼 두목' }, party: party, terr: 'mountain', guns: false, flee: false, prizeGold: K.prizeGold });
          casualties(Math.max(0, party - battle.left));
          won = battle.res === 'win';
          if ((s.loc.mode === 'land' && s.loc.party <= 0) || s.fleet.crew <= 0) { win.close(false); return; }
        }
        if (!won) { message = '전투에서 물러났다. 이 방을 피해도 미궁을 돌파할 수 있다.'; return; }
        run.defeated[k] = true;
      }
      if (r.event !== 'goblin') { reward(r, K.prizeGold); return; }
      var choice = await UI.choose('황금 고블린의 전리품을 하나 고르십시오.', [
        { label: '금화 ' + U.num(K.prizeGold) + '닢', value: 'gold', icon: 'coin' },
        { label: G.ITEM[K.prizeItem].name + ' (가치 ' + U.num(K.prizeGold) + '닢)', value: 'item', thumb: G.Img.itemSrc(K.prizeItem) }
      ]);
      if (choice === 'gold') reward(r, K.prizeGold);
      else if (choice === 'item') reward(r, 0, K.prizeItem);
      else message = '전리품은 이 방에 남겨 두었다.';
    }
    async function act() {
      if (busy) return;
      if (pendingTrap != null) { arrive(pendingTrap); return; }
      var r = room(), event = activeEvent(r);
      if (event === 'up') {
        var upper = run.floor + 1;
        enter(upper, floors[upper].entry); message = upper + 1 + '층으로 올라왔다.';
      } else if (event === 'down') {
        var lower = run.floor - 1;
        enter(lower, floors[lower].exit); message = lower + 1 + '층으로 내려왔다.';
      } else if (event === 'exit') {
        var unseen = totalMissing();
        if (unseen) { await fail('일반 칸 ' + unseen + '곳을 빠뜨렸다.'); return; }
        run.complete = true;
        G.State.log('「' + d.name + '」 ' + name + ' 돌파 · ' + floors.length + '층의 일반 칸을 모두 탐색했다.');
        UI.toast('미궁 ' + floors.length + '층을 모두 돌파했다!', 'gate');
        win.close(true); return;
      } else if (event === 'gold') reward(r, floor().gold);
      else if (event === 'item') reward(r, 0, floor().item);
      else if (FOES.includes(event)) {
        busy = true; draw();
        try { await fight(r); }
        finally { busy = false; if (win.el.isConnected) draw(); }
        return;
      }
      draw();
    }
    draw();
    return win.result;
  };
})(window.G = window.G || {});
