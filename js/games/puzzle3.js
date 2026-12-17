/* 유적의 장치 3 — 추격 · 줄다리 · 암호 석판 · 세 알 꿰기 (2026-12-17 사용자 요청: 미궁을 빼고 그 자리에 넣는다).
   G.Games.pz[종류](발견물, 난이도 1~3) → Promise<true 열림 | false 실패>. 어느 유적에 어느 장치가 걸리는지는 js/games/puzzle.js.
   · 추격(chase)   — 길목을 한 칸씩 번갈아 움직여 달아나는 도굴꾼을 붙잡는다 (경찰과 도둑)
   · 줄다리(bridge) — 섬 사이의 낡은 다리를 모두 꼭 한 번씩 건넌다 (한붓그리기)
   · 암호 석판(cipher) — 세 자리 수와 문양의 짝을 보고 규칙을 찾아 문양을 맞춘다
   · 세 알 꿰기(beads) — 구슬을 가로·세로 세 알씩 꿰어 한 알도 남기지 않는다
   판은 늘 풀 수 있게 만든다 — 만드는 함수와 풀이는 G.Games.pz3 (시험 tests/pz3_smoke.cjs).
   조정값: G.BALANCE.ruinPuzzles (기회·무르기·솜씨 보상·판 크기) · G.FX.minigames.pz3 (움직임 시간)
   그림: 장치별로 minigames/pz-*를 읽는다. 늦게 오거나 빠진 그림은 기존 코드 그림으로 표시한다. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI;
  var GM = G.Games = G.Games || {};
  GM.pz = GM.pz || {};
  var P3 = GM.pz3 = {};   // 판 만들기·풀이·이름. P3.last = 방금 연 판 (시험용)
  var INF = 1e9;
  function K() { return G.BALANCE.ruinPuzzles; }
  function FX() { return G.FX.minigames.pz3; }
  function animate(el, frames, ms, delay) { return G.MinigameArt && G.MinigameArt.animate(el, frames, ms, delay); }
  // 추격과 줄다리에서 같은 네 방향 걸음판을 쓴다.
  function walk(span, dx, dy, ms) {
    var sheet = G.FX.minigames.maze, frames = [];
    var dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
    span.style.backgroundPositionY = (dir / (sheet.rows - 1) * 100) + '%';
    for (var i = 0; i < sheet.columns; i++) frames.push({ backgroundPositionX: (i / (sheet.columns - 1) * 100) + '%',
      offset: i / sheet.columns, easing: 'steps(1, end)' });
    frames.push({ backgroundPositionX: '100%' });
    animate(span, frames, ms);
  }
  function T(name, lv) { return GM.pzTitle ? GM.pzTitle(name, lv) : '유적의 장치 — ' + name; }
  function sfx(n) { if (G.Audio) try { G.Audio.sfx(n); } catch (e) { /* 소리 없음 */ } }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function pickIn(range, rng) { return range[0] + Math.floor(rng() * (range[range.length - 1] - range[0] + 1)); }

  // ================================================================ 유적마다 어울리는 이름과 글
  // name: 창 제목 · lead: 측량사가 알리는 말 · intro: 돌판의 글 · 그 밖은 장치마다 쓰는 낱말
  var BASE = {
    chase: { name: '추격', icon: 'people', foe: '도굴꾼', foeArt: 'minigames/maze-raider',
      lead: '제독, 안쪽 통로에서 횃불 그림자가 움직입니다. 도굴꾼이 먼저 들어와 있습니다 — 달아나기 전에 길목을 막아야겠습니다.',
      intro: '먼저 숨어든 도굴꾼이 유물을 안고 통로로 달아난다. 길목을 읽어 앞을 막아라.' },
    bridge: { name: '끊어지는 줄다리', icon: 'anchor', node: '섬', edge: '다리', theme: 'sea',
      lead: '제독, 물길 위로 낡은 줄다리들이 걸려 있습니다. 한 번 건너면 끊어질 만큼 삭았군요. 다리를 모두 건너야 안쪽 문이 열린다고 새겨져 있습니다.',
      intro: '바위에 새겨진 글: 「삭은 다리는 한 번 건너면 끊어진다. 모든 다리를 꼭 한 번씩 건너 깃발이 선 섬에 닿아라.」' },
    cipher: { name: '암호 석판', icon: 'scroll',
      lead: '제독, 문에 숫자와 문양이 나란히 새겨진 석판이 박혀 있습니다. 규칙을 읽어 문양을 맞춰야 열리는 자물쇠 같습니다.',
      intro: '석판에는 세 자리 수와 문양이 짝지어 새겨져 있다. 마지막 줄의 문양만 비어 있다.' },
    beads: { name: '세 알 꿰기', icon: 'chest', bead: '진주', tone: 'pearl',
      lead: '제독, 제단 위 판에 구슬이 가득 박혀 있습니다. 세 알씩 한 줄로 꿰어 한 알도 남기지 않아야 한다고 새겨져 있습니다.',
      intro: '판에 새겨진 글: 「세 알씩 곧게 꿰어라. 한 알이라도 남으면 판은 다시 잠긴다.」' }
  };
  var SITE = {
    knossos: { name: '아리아드네의 실', node: '방', edge: '통로', theme: 'thread',
      lead: '제독, 입구에 붉은 실타래가 놓여 있습니다. 벽에는 방과 통로의 그림이 새겨져 있군요 — 실을 풀며 모든 통로를 지나야 안쪽 문이 열리는 모양입니다.',
      intro: '벽에 새겨진 글: 「실은 같은 통로를 두 번 지나지 못한다. 모든 통로를 꼭 한 번씩 지나 빛이 드는 방에 닿아라.」' },
    minotaur: { name: '미궁의 그림자', foe: '소머리 그림자', foeArt: 'minotaur',
      lead: '제독, 통로 저편에서 뿔 달린 그림자가 어른거립니다. 미궁의 주인이 우리를 살피고 있습니다 — 막다른 곳으로 몰아야 마주할 수 있겠습니다.',
      intro: '뿔 달린 그림자가 통로 저편으로 물러난다. 길목을 읽어 막다른 곳으로 몰아라.' },
    meroe: { lead: '제독, 피라미드 안쪽에서 곡괭이 소리가 납니다. 도굴꾼이 먼저 들어와 있습니다 — 부장품을 들고 달아나기 전에 길목을 막아야겠습니다.' },
    xiaohetomb: { lead: '제독, 모래 언덕의 말뚝 사이로 누군가 관을 헤집고 있습니다. 도굴꾼입니다 — 사막으로 달아나기 전에 붙잡아야겠습니다.' },
    ds_471: { name: '수레의 길', node: '갈림목', edge: '길', theme: 'thread',
      lead: '제독, 바닥에 수레바퀴 자국이 길처럼 새겨져 있습니다. 남쪽을 가리키는 수레가 모든 길을 한 번씩 지나야 문이 열린다고 적혀 있습니다.',
      intro: '바닥에 새겨진 글: 「수레는 지나온 길로 되돌아가지 않는다. 모든 길을 꼭 한 번씩 지나 남쪽 문에 닿아라.」' },
    luxor: { lead: '제독, 탑문 안쪽 벽에 숫자와 신성 문자가 나란히 새겨져 있습니다. 서기들이 쓰던 암호 같습니다 — 풀어야 문이 열리겠습니다.' },
    uxmal: { lead: '제독, 피라미드 계단 끝의 돌문에 점과 막대, 문양이 나란히 새겨져 있습니다. 규칙을 읽어 문양을 맞춰야 열리겠습니다.' },
    ds_689: { lead: '제독, 수도원 서고의 궤에 숫자와 문양을 맞추는 자물쇠가 달려 있습니다. 수도사들의 암호를 풀어야 열리겠습니다.' },
    ds_774: { lead: '제독, 책을 넣은 궤에 숫자와 문양을 맞추는 자물쇠가 달려 있습니다. 인문학자다운 장난이군요 — 규칙을 읽어야 열리겠습니다.' },
    daisenkofun: { bead: '굽은옥', tone: 'jade', lead: '제독, 돌방의 판에 푸른 굽은옥이 가득 박혀 있습니다. 세 알씩 한 줄로 꿰어 한 알도 남기지 않아야 돌문이 열린다고 합니다.' },
    kohinoor: { bead: '보석', tone: 'amber' },
    ds_429: { bead: '청금석', tone: 'lapis' },
    nagyszentmiklos: { bead: '금 구슬', tone: 'amber' }
  };
  function skin(kind, d) { return Object.assign({}, BASE[kind], (d && SITE[d.id]) || {}); }
  P3.name = function (kind, d) { return skin(kind, d).name; };
  P3.lead = function (kind, d) { return skin(kind, d).lead; };

  // ================================================================ 솜씨 보상 (사용자 요청 2026-12-17)
  // 첫 기회에 무르지 않고(추격은 가장 적은 수로, 암호는 첫 답에) 풀면, 그 유적에 숨은 칸이 있을 때 금화가 나온다.
  // 숨은 칸이 있는지는 항해(seed)와 유적마다 정해져 있어 다시 풀어도 바뀌지 않는다. 한 유적에서 한 번만.
  GM.pzBonus = function (d, kind, lv, clean) {
    var B = K().bonus, s = G.Game && G.Game.state;
    if (!clean || !s || !d) return 0;
    var flags = s.flags || (s.flags = {}), paid = flags.pzBonus || (flags.pzBonus = {}), key = '$' + d.id;
    if (paid[key]) return 0;
    var h = U.strHash('pz-bonus:' + s.seed + ':' + d.id);
    if ((h % 1000) / 1000 >= B.chance[lv - 1]) return 0;
    var steps = Math.floor((B.gold[1] - B.gold[0]) / B.step) + 1;
    var gold = B.gold[0] + B.step * ((h >>> 11) % steps);
    paid[key] = gold;
    s.player.gold += gold;
    if (G.State) G.State.log('「' + d.name + '」의 장치를 솜씨 좋게 풀어 숨은 칸에서 금화 ' + U.num(gold) + '닢을 찾았다.');
    if (G.Game.refreshHud) G.Game.refreshHud();
    return gold;
  };

  // ================================================================ 판 만들기 · 풀이
  // ---------------------------------------------------------------- 추격
  /** 누가 이기는가: W[c][r] = 탐험대 차례에 붙잡기까지의 수(못 잡으면 INF) · L[c][r] = 도굴꾼 차례 */
  P3.chaseSolve = function (adj, exits) {
    var n = adj.length, W = [], L = [], c, r, i;
    for (c = 0; c < n; c++) { W.push([]); L.push([]); for (r = 0; r < n; r++) { W[c].push(INF); L[c].push(INF); } }
    for (var round = 0, changed = true; changed && round < n * n + 8; round++) {
      changed = false;
      for (c = 0; c < n; c++) for (r = 0; r < n; r++) {
        if (c === r) continue;
        var worst = -1;
        for (i = 0; i < adj[r].length; i++) {
          var x = adj[r][i]; if (x === c) continue;
          var v = exits[x] ? INF : W[c][x];
          if (v > worst) worst = v;
        }
        var l = worst < 0 ? 0 : worst;           // 갈 곳이 없으면 그 자리에서 잡힌다
        if (l < L[c][r]) { L[c][r] = l; changed = true; }
        var best = INF;
        for (i = 0; i < adj[c].length; i++) {
          var y = adj[c][i], w = y === r ? 1 : (L[y][r] >= INF ? INF : 1 + L[y][r]);
          if (w < best) best = w;
        }
        if (best < W[c][r]) { W[c][r] = best; changed = true; }
      }
    }
    return { W: W, L: L };
  };
  function bfs(adj, from) {
    var dist = adj.map(function () { return INF; }), q = [from]; dist[from] = 0;
    for (var i = 0; i < q.length; i++) adj[q[i]].forEach(function (x) { if (dist[x] >= INF) { dist[x] = dist[q[i]] + 1; q.push(x); } });
    return dist;
  }
  /** 도굴꾼의 한 수: 가장 오래 버티는 길 → 탐험대에서 먼 길. 갈 곳이 없으면 -1 */
  P3.chaseFlee = function (B, c, r, rng) {
    var dist = bfs(B.adj, c), best = -1, bk = -1;
    B.adj[r].forEach(function (x) {
      if (x === c) return;
      var k = (B.exits[x] ? INF : Math.min(B.sol.W[c][x], INF - 1)) * 100 + Math.min(dist[x], 90) + (rng ? rng() * 0.5 : 0);
      if (k > bk) { bk = k; best = x; }
    });
    return best;
  };
  /** 눈앞의 도굴꾼만 쫓아가면(가장 가까워지는 칸으로) 몇 수에 잡는가 — 못 잡으면 INF */
  function chaseGreedy(B, limit) {
    var c = B.cop, r = B.thief;
    for (var m = 1; m <= limit; m++) {
      var dist = bfs(B.adj, r), next = B.adj[c].slice().sort(function (a, b) { return dist[a] - dist[b] || a - b; })[0];
      c = next; if (c === r) return m;
      var flee = P3.chaseFlee(B, c, r);
      if (flee < 0) return m;
      r = flee; if (B.exits[r]) return INF;
    }
    return INF;
  }
  function chaseTry(rng, P) {
    var cols = P.cols, rows = P.rows, want = pickIn(P.nodes, rng), cells = {}, list = [];
    function key(x, y) { return y * cols + x; }
    function add(x, y) { cells[key(x, y)] = true; list.push([x, y]); }
    add(Math.floor(rng() * cols), Math.floor(rng() * rows));
    for (var guard = 0; list.length < want && guard < 400; guard++) {
      var from = list[Math.floor(rng() * list.length)], dir = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rng() * 4)];
      var nx = from[0] + dir[0], ny = from[1] + dir[1];
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !cells[key(nx, ny)]) add(nx, ny);
    }
    list.sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
    var id = {}; list.forEach(function (p, i) { id[key(p[0], p[1])] = i; });
    var n = list.length, adj = list.map(function () { return []; }), edges = [], has = {};
    function link(a, b) { if (a === b || has[a + ':' + b]) return false; has[a + ':' + b] = has[b + ':' + a] = true; adj[a].push(b); adj[b].push(a); edges.push([a, b]); return true; }
    var orth = [], diag = [];
    list.forEach(function (p, i) {
      var e = id[key(p[0] + 1, p[1])], s = id[key(p[0], p[1] + 1)];
      if (p[0] + 1 < cols && e != null) orth.push([i, e]);
      if (p[1] + 1 < rows && s != null) orth.push([i, s]);
      var se = p[0] + 1 < cols && p[1] + 1 < rows ? id[key(p[0] + 1, p[1] + 1)] : null;
      if (se != null) diag.push([i, se, p[0], p[1]]);
      if (e != null && s != null && p[0] + 1 < cols && p[1] + 1 < rows) diag.push([e, s, p[0], p[1]]);
    });
    // 모든 칸을 잇는 뼈대 → 덧길 → 빗길(세모 길목)
    var root = list.map(function (_, i) { return i; });
    function find(a) { while (root[a] !== a) a = root[a] = root[root[a]]; return a; }
    U.shuffle(orth, rng);
    var spare = [];
    orth.forEach(function (e) { var a = find(e[0]), b = find(e[1]); if (a !== b) { root[a] = b; link(e[0], e[1]); } else spare.push(e); });
    spare.slice(0, P.extra).forEach(function (e) { link(e[0], e[1]); });
    var usedBlock = {};
    U.shuffle(diag, rng).some(function (e) {
      var block = e[2] + ',' + e[3];
      if (usedBlock[block]) return false;
      usedBlock[block] = true; link(e[0], e[1]);
      return Object.keys(usedBlock).length >= P.diag;
    });
    var order = U.shuffle(list.map(function (_, i) { return i; }), rng), cop = order[0], dc = bfs(adj, cop);
    var thief = order.filter(function (i) { return dc[i] >= 2 && dc[i] < INF; })[0];
    if (thief == null) return null;
    var dt = bfs(adj, thief), exits = list.map(function () { return false; });
    order.filter(function (i) { return i !== cop && i !== thief && dt[i] >= 2 && adj[i].length <= 2; }).slice(0, P.exits).forEach(function (i) { exits[i] = true; });
    if (exits.filter(Boolean).length < P.exits) return null;
    var B = { cols: cols, rows: rows, nodes: list, adj: adj, edges: edges, cop: cop, thief: thief, exits: exits };
    B.sol = P3.chaseSolve(adj, exits);
    B.best = B.sol.W[cop][thief];
    if (B.best < P.best[0] || B.best > P.best[1]) return null;
    B.limit = B.best + P.slack;
    if (P.think && chaseGreedy(B, B.limit) < INF) return null;   // 곧장 쫓아가기만 해서는 못 잡는 판
    return B;
  }
  // 300번 안에 판이 나오지 않을 때 쓰는 판 (사용자가 준 그림의 길 모양: 사다리 끝에 세모 길목)
  function chaseSpare(P) {
    var nodes = [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [3, 1], [2, 2], [3, 2]];
    var edges = [[0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [4, 5], [3, 6], [6, 8], [7, 8], [6, 7]];
    var adj = nodes.map(function () { return []; });
    edges.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    var B = { cols: 4, rows: 3, nodes: nodes, adj: adj, edges: edges, cop: 1, thief: 6, exits: nodes.map(function () { return false; }) };
    B.sol = P3.chaseSolve(adj, B.exits); B.best = B.sol.W[B.cop][B.thief]; B.limit = B.best + P.slack;
    return B;
  }
  P3.chaseBoard = function (rng, lv) {
    var P = K().chase[lv - 1];
    for (var i = 0; i < 600; i++) { var B = chaseTry(rng, P); if (B) return B; }
    return chaseSpare(P);
  };

  // ---------------------------------------------------------------- 줄다리 (한붓그리기)
  var ISLES = {
    3: { pos: [[170, 320], [500, 280], [830, 320]], pairs: [[0, 1], [1, 2]] },
    4: { pos: [[150, 300], [500, 125], [500, 475], [850, 300]], pairs: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]] },
    5: { pos: [[150, 140], [150, 460], [500, 300], [850, 140], [850, 460]], pairs: [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [3, 4]] },
    6: { pos: [[150, 135], [500, 105], [850, 135], [150, 465], [500, 495], [850, 465]], pairs: [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5], [0, 4], [1, 5]] },
    7: { pos: [[500, 300], [140, 300], [320, 110], [680, 110], [860, 300], [680, 490], [320, 490]], pairs: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1]] },
    8: { pos: [[125, 150], [375, 125], [625, 125], [875, 150], [125, 450], [375, 475], [625, 475], [875, 450]], pairs: [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [0, 4], [1, 5], [2, 6], [3, 7], [0, 5], [1, 6], [2, 7]] }
  };
  /** 아무 다리나 건넜을 때 끝까지 가는 비율 (0~1) — 판의 어려움을 잰다 */
  function bridgeLuck(B, rng, runs) {
    var ok = 0;
    for (var t = 0; t < runs; t++) {
      var used = B.edges.map(function () { return false; }), at = B.start, left = B.edges.length;
      for (;;) {
        var open = []; B.edges.forEach(function (e, i) { if (!used[i] && (e[0] === at || e[1] === at)) open.push(i); });
        if (!open.length) break;
        var pick = open[Math.floor(rng() * open.length)];
        used[pick] = true; left--; at = B.edges[pick][0] === at ? B.edges[pick][1] : B.edges[pick][0];
      }
      if (!left && at === B.goal) ok++;
    }
    return ok / runs;
  }
  function bridgeTry(rng, P) {
    var n = P.nodes[Math.floor(rng() * P.nodes.length)], tp = ISLES[n], edges = [], deg = tp.pos.map(function () { return 0; });
    tp.pairs.forEach(function (p, pi) {
      var roll = rng(), m = roll < P.none ? 0 : roll < P.none + P.one ? 1 : roll < 1 - P.three ? 2 : 3;
      for (var k = 0; k < m; k++) { edges.push([p[0], p[1], pi, k, m]); deg[p[0]]++; deg[p[1]]++; }
    });
    if (edges.length < P.bridges[0] || edges.length > P.bridges[1]) return null;
    if (deg.some(function (v) { return !v; })) return null;
    var adj = tp.pos.map(function () { return []; });
    edges.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    if (bfs(adj, 0).some(function (v) { return v >= INF; })) return null;
    var odd = []; deg.forEach(function (v, i) { if (v % 2) odd.push(i); });
    if (odd.length !== 2 && !(odd.length === 0 && P.loop)) return null;
    if (odd.length === 2 && rng() < 0.5) odd.reverse();
    var start = odd.length ? odd[0] : Math.floor(rng() * n);
    var B = { n: n, pos: tp.pos, edges: edges, start: start, goal: odd.length ? odd[1] : start };
    B.luck = bridgeLuck(B, rng, 240);
    if (B.luck < P.luck[0] || B.luck > P.luck[1]) return null;
    return B;
  }
  P3.bridgeBoard = function (rng, lv) {
    var P = K().bridge[lv - 1];
    for (var i = 0; i < 4000; i++) { var B = bridgeTry(rng, P); if (B) return B; }
    // 사용자가 준 문제 그대로: 마을 — 섬 — 마을, 다리 셋씩
    var e = []; [0, 1].forEach(function (pi) { for (var k = 0; k < 3; k++) e.push([pi, pi + 1, pi, k, 3]); });
    return { n: 3, pos: ISLES[3].pos, edges: e, start: 0, goal: 2, luck: 0.5 };
  };

  // ---------------------------------------------------------------- 암호 석판
  var SHAPES = ['circle', 'tri', 'dia', 'sq'];
  P3.SHAPE_NAME = { circle: '동그라미', tri: '세모', dia: '마름모', sq: '네모' };
  /** 예시만 보고 숫자의 뜻이 하나로 정해지는가 — 맞는 풀이의 수(2에서 멈춤) */
  function cipherCount(examples) {
    var VAL = ['c1', 'c2', 'c3', 's0', 's1', 's2', 's3', 'f0', 'f1'], cand = {}, d;
    for (d = 1; d <= 9; d++) cand[d] = VAL.slice();
    examples.forEach(function (ex) {
      var target = ['c' + ex.count, 's' + ex.shape, 'f' + (ex.fill ? 1 : 0)];
      ex.digits.forEach(function (x) { cand[x] = cand[x].filter(function (v) { return target.indexOf(v) >= 0; }); });
    });
    var used = {}, map = {}, total = 0;
    function ok() {
      return examples.every(function (ex) {
        var got = ex.digits.map(function (x) { return map[x]; }).sort().join();
        return got === ['c' + ex.count, 'f' + (ex.fill ? 1 : 0), 's' + ex.shape].sort().join();
      });
    }
    (function go(x) {
      if (total > 1) return;
      if (x > 9) { if (ok()) total++; return; }
      cand[x].forEach(function (v) { if (used[v] || total > 1) return; used[v] = true; map[x] = v; go(x + 1); used[v] = false; });
    })(1);
    return total;
  }
  P3.cipherBoard = function (rng, lv) {
    var P = K().cipher[lv - 1];
    for (var guard = 0; guard < 400; guard++) {
      var ds = U.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
      var cd = ds.slice(0, 3), sd = ds.slice(3, 7), fd = ds.slice(7, 9), all = [];
      for (var c = 0; c < 3; c++) for (var s = 0; s < 4; s++) for (var f = 0; f < 2; f++) {
        var digits = [cd[c], sd[s], fd[f]];
        if (!P.fixed) U.shuffle(digits, rng);
        all.push({ digits: digits, count: c + 1, shape: s, fill: !!f });
      }
      U.shuffle(all, rng);
      var asks = all.slice(0, P.asks), examples = all.slice(P.asks, P.asks + P.examples);
      // 묻는 수의 숫자는 모두 예시에 나와야 하고, 예시만으로 뜻이 하나로 정해져야 한다
      var seen = {}; examples.forEach(function (ex) { ex.digits.forEach(function (x) { seen[x] = (seen[x] || 0) + 1; }); });
      if (!asks.every(function (a) { return a.digits.every(function (x) { return seen[x]; }); })) continue;
      if (cipherCount(examples) !== 1) continue;
      for (var i = 0; i < (P.reverse || 0); i++) {
        var q = asks[asks.length - 1 - i], group = [cd, sd, fd], wrong = [], tries = 0;
        q.reverse = true;
        while (wrong.length < 3 && tries++ < 60) {
          var alt = q.digits.slice(), at = Math.floor(rng() * 3), g = group.filter(function (list) { return list.indexOf(alt[at]) >= 0; })[0];
          alt[at] = g.filter(function (x) { return x !== alt[at]; })[Math.floor(rng() * (g.length - 1))];
          var text = alt.join('');
          if (wrong.indexOf(text) < 0) wrong.push(text);
        }
        q.choices = U.shuffle(wrong.concat(q.digits.join('')), rng);
      }
      return { examples: examples, asks: asks, fixed: !!P.fixed };
    }
    return null;
  };

  // ---------------------------------------------------------------- 세 알 꿰기
  function beadTriples(cells, w, h) {
    var out = [];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var k = y * w + x;
      if (!cells[k]) continue;
      if (x + 2 < w && cells[k + 1] && cells[k + 2]) out.push([k, k + 1, k + 2]);
      if (y + 2 < h && cells[k + w] && cells[k + 2 * w]) out.push([k, k + w, k + 2 * w]);
    }
    return out;
  }
  P3.beadTriples = beadTriples;
  /** 아무렇게나 꿰었을 때 끝까지 가는 비율 (0~1) */
  function beadLuck(B, rng, runs) {
    var ok = 0;
    for (var t = 0; t < runs; t++) {
      var cells = B.cells.slice(), left = B.count;
      for (;;) {
        var open = beadTriples(cells, B.w, B.h);
        if (!open.length) break;
        open[Math.floor(rng() * open.length)].forEach(function (k) { cells[k] = 0; }); left -= 3;
      }
      if (!left) ok++;
    }
    return ok / runs;
  }
  function beadTry(rng, P) {
    var w = P.w, h = P.h, cells = [], pieces = [], i;
    for (i = 0; i < w * h; i++) cells.push(0);
    function fits(list, first) {
      var touch = first;
      for (var j = 0; j < 3; j++) {
        var k = list[j], x = k % w, y = Math.floor(k / w);
        if (cells[k]) return false;
        if ((x > 0 && cells[k - 1]) || (x < w - 1 && cells[k + 1]) || (y > 0 && cells[k - w]) || (y < h - 1 && cells[k + w])) touch = true;
      }
      return touch;
    }
    for (var guard = 0; pieces.length < P.pieces && guard < 900; guard++) {
      var horiz = rng() < 0.5, x = Math.floor(rng() * (horiz ? w - 2 : w)), y = Math.floor(rng() * (horiz ? h : h - 2)), k = y * w + x;
      var list = horiz ? [k, k + 1, k + 2] : [k, k + w, k + 2 * w];
      if (!fits(list, !pieces.length)) continue;
      list.forEach(function (c) { cells[c] = 1; }); pieces.push(list);
    }
    if (pieces.length < P.pieces) return null;
    // 빈 가장자리를 잘라 낸다
    var minX = w, maxX = 0, minY = h, maxY = 0;
    cells.forEach(function (v, c) { if (!v) return; var cx = c % w, cy = Math.floor(c / w); minX = Math.min(minX, cx); maxX = Math.max(maxX, cx); minY = Math.min(minY, cy); maxY = Math.max(maxY, cy); });
    var nw = maxX - minX + 1, nh = maxY - minY + 1, out = [];
    for (var yy = 0; yy < nh; yy++) for (var xx = 0; xx < nw; xx++) out.push(cells[(yy + minY) * w + xx + minX]);
    var B = { w: nw, h: nh, cells: out, count: P.pieces * 3 };
    B.answer = pieces.map(function (list) { return list.map(function (c) { return (Math.floor(c / w) - minY) * nw + c % w - minX; }); });
    B.luck = beadLuck(B, rng, 160);
    if (B.luck < P.luck[0] || B.luck > P.luck[1]) return null;
    return B;
  }
  P3.beadsBoard = function (rng, lv) {
    var P = K().beads[lv - 1], last = null;
    for (var i = 0; i < 1500; i++) { var B = beadTry(rng, P); if (B) return B; }
    for (i = 0; i < 200 && !last; i++) last = beadTry(rng, Object.assign({}, P, { luck: [0, 1] }));
    return last;
  };

  // ================================================================ 스타일
  var CSS = [
    '.win.pz3-win{min-width:0}',
    '.pz3 .pz-intro{font-size:17px;line-height:1.6;margin-bottom:10px}',
    '.pz3-wrap{display:flex;gap:16px;align-items:stretch}',
    '.pz3-stage{position:relative;flex:1;min-width:0;border:2px solid #806039;border-radius:6px;overflow:hidden;isolation:isolate;box-shadow:inset 0 0 38px #120c0799,0 2px 0 #f6e7c255}',
    '.pz3-stage.ruin{background:#33271c;background-image:radial-gradient(ellipse at 50% 58%,#100d11e6 0,#1b1212d9 46%,#25150b33 88%),var(--pz-scene,var(--mg-scene,none));background-size:cover;background-position:center}',
    '.pz3-stage.sea{background:#0d3140;background-image:linear-gradient(#0a38431f,#06243663),var(--pz-scene,none);background-size:cover;background-position:center}',
    '.pz3-stage.tray{background:#132a3a;background-image:linear-gradient(#0a1c2e22,#030f2144),var(--pz-scene,none);background-size:100% 100%}',
    '.pz3-board{position:relative;width:100%;margin:0 auto}.pz3-board>svg{display:block;width:100%;height:auto}',
    '.pz3-side{width:238px;flex:none;display:flex;flex-direction:column;gap:9px;font-size:15px;line-height:1.5}',
    '.pz3-card{border:1px solid #b79a6a;border-radius:5px;background:linear-gradient(180deg,#fff7e2b8,#ecd9aeb8);padding:8px 11px;color:#2a1f16}',
    '.pz3-card h4{margin:0 0 3px;font-size:13px;letter-spacing:.08em;color:#6e5c46;font-weight:700}',
    '.pz3-card b.n{font-size:21px;color:#1f4f7a;font-variant-numeric:tabular-nums}.pz3-card small{color:#6e5c46;font-size:13px}',
    '.pz3-pips{display:flex;gap:5px;margin-top:2px}.pz3-pips i{width:17px;height:17px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe9a8,#c28a1e 62%,#7a5210);box-shadow:0 1px 2px #0006}',
    '.pz3-pips i.off{background:#b9a98a;box-shadow:inset 0 1px 2px #0005;opacity:.55}',
    '.pz3-bonus{border-color:#b8862b;background:linear-gradient(180deg,#fff1c4,#f0d488);position:relative;padding-left:44px}',
    '.pz3-bonus svg.ic{position:absolute;left:10px;top:11px;width:25px;height:25px;color:#8a5a10}',
    '.pz3-bonus.lost{filter:grayscale(.85);opacity:.6}.pz3-bonus .lostline{display:none;color:#8a2a1e;font-weight:700}.pz3-bonus.lost .lostline{display:block}',
    '.pz3 .pz-stat{font-size:18px;margin-top:10px;text-align:center;min-height:28px}',
    '.pz3-prize{position:absolute;inset:0;z-index:30;display:grid;place-items:center;container-type:size;background:radial-gradient(circle,#3a210ede 0,#120b05f5 75%);animation:pz3fade .35s ease-out}',
    '.pz3-treasure{display:block}.art-prize .pz3-treasure{height:clamp(50px,calc(100cqh - 100px),200px);width:min(90cqw,330px);margin:0 auto 4px;background:var(--pz-prize) center/contain no-repeat;filter:drop-shadow(0 5px 10px #060202aa);animation:pz3pop .5s ease-out}.art-prize .pz3-treasure svg.ic{display:none}',
    '.pz3-prize div{text-align:center;color:#ffe9b0;font-size:19px;line-height:1.5;text-shadow:0 2px 6px #000}',
    '.pz3-prize b{display:block;font-size:34px;color:#ffd35c;letter-spacing:.03em}.pz3-prize svg.ic{width:62px;height:62px;color:#ffd35c;filter:drop-shadow(0 0 14px #ffc94a);animation:pz3pop .6s cubic-bezier(.2,1.5,.4,1)}',
    '@keyframes pz3fade{from{opacity:0}}@keyframes pz3pop{from{transform:scale(.3) rotate(-18deg);opacity:0}}@keyframes pz3pulse{50%{transform:translate(-50%,-50%) scale(1.14)}}@keyframes pz3glow{50%{opacity:.35}}',
    /* 추격 */
    '.pz3-node{position:absolute;transform:translate(-50%,-50%);width:11.5%;aspect-ratio:1;border-radius:50%;padding:0;border:2px solid #7d6748;background:radial-gradient(circle at 40% 32%,#d9c39a,#9c8258 62%,#5d4a30);box-shadow:0 3px 5px #0009,inset 0 -3px 5px #3a2a1899;cursor:default;font:700 13px var(--serif);color:#2a1f16}',
    '.pz3-node.can{cursor:pointer;border-color:#ffdf8f;box-shadow:0 0 0 3px #ffd97a66,0 0 16px #ffcf5e99,0 3px 5px #0009;animation:pz3pulse 1.5s ease-in-out infinite}',
    '.pz3-node.can:hover,.pz3-node.can.kbd-focus{background:radial-gradient(circle at 40% 32%,#fff1c9,#d8b572 62%,#8a6a36)}',
    '.pz3-node.exit{border-color:#7fd0a0;background:radial-gradient(circle at 40% 32%,#b9e3c0,#4f9a68 62%,#245237)}.pz3-node.exit::after{content:"출구";position:absolute;left:50%;top:104%;transform:translateX(-50%);font:700 12px var(--serif);color:#c9f3d5;text-shadow:0 1px 3px #000;white-space:nowrap}',
    '.pz3-node[disabled]{opacity:1}',
    '.pz3-token{position:absolute;transform:translate(-50%,-78%);width:13%;aspect-ratio:1;pointer-events:none;z-index:5;transition:left var(--pz3-step) ease-in-out,top var(--pz3-step) ease-in-out;filter:drop-shadow(0 5px 4px #000a)}',
    '.pz3-token span{position:absolute;inset:0;background-repeat:no-repeat;background-size:contain;background-position:center bottom}',
    '.pz3-token.plain span{inset:14% 14% 6%;border-radius:50% 50% 46% 46%;display:grid;place-items:center;font-size:150%;border:2px solid #fff2c9}',
    '.pz3-token.me.plain span{background:radial-gradient(circle at 40% 30%,#6fa6d8,#1f4f7a)}.pz3-token.foe.plain span{background:radial-gradient(circle at 40% 30%,#d9795c,#7a2418)}',
    '.pz3-token.foe{z-index:4}.pz3-token.caught{animation:pz3glow .3s 3}',
    '.pz3-token::after{content:attr(data-label);position:absolute;left:50%;bottom:101%;transform:translateX(-50%);padding:0 7px;border-radius:3px;font:700 12px var(--serif);white-space:nowrap;color:#fff1cf;background:#24180fd9;border:1px solid #a9834f}',
    '.pz3-token.foe::after{color:#ffd0c2;border-color:#b0563f}',
    '.pz3-crag{position:absolute;pointer-events:none;width:calc(var(--cell)*.98);aspect-ratio:.78;transform:translate(-50%,-12%);background:var(--pz-crag,none) center top/100% 100% no-repeat;mask-image:linear-gradient(#000 8%,#0009 38%,transparent 78%);filter:brightness(.8) saturate(.8)}',
    '.pz3-chase .pz3-board>svg{position:relative;filter:drop-shadow(0 4px 3px #130704cc)}',
    '.art-stone .pz3-node,.art-stone .pz3-node.can{width:calc(var(--cell)*.56);aspect-ratio:1.22;border:0;background:transparent;box-shadow:none;animation:none}',
    '.art-stone .pz3-node::before{content:"";position:absolute;inset:0;background:var(--pz-stone) center/100% 100% no-repeat;filter:drop-shadow(0 3px 2px #13090488)}',
    '.art-stone .pz3-node.can::before{background-image:var(--pz-stone-lit,var(--pz-stone));filter:drop-shadow(0 0 6px #ffbb31);transform:scale(1.08)}',
    '.art-stone .pz3-node.can:is(:hover,.kbd-focus)::before{filter:brightness(1.3) drop-shadow(0 0 9px #ffdd52);transform:scale(1.18)}',
    '.art-stone.art-stone-exit .pz3-node.exit::before{inset:-54% 0 0;background:var(--pz-stone-exit) center bottom/contain no-repeat;filter:drop-shadow(0 0 6px #ffd271aa)}',
    '.art-stone .pz3-node.exit::after{top:96%;color:#fff3c1;background:#24150de6;padding:0 5px;border-radius:4px}.art-stone .pz3-node.exit.can{box-shadow:0 0 0 2px #ffda64,0 0 12px 3px #ffca3f}',
    '.pz3-chase .pz3-token{width:calc(var(--cell)*.67);transform:translate(-50%,-85%)}.pz3-token.foe.shadow{filter:brightness(1.38) drop-shadow(0 0 3px #fe9450aa) drop-shadow(0 3px 2px #180904)}',
    '.pz3-token.foe.caught{animation:none;z-index:6}.pz3-token.foe.caught span{transform:translateX(-24%)}.pz3-token.foe.caught.together~.me span{transform:translateX(27%)}.pz3-token.foe.caught.together~.me::after{display:none}',
    '.art-thief-caught .pz3-token.foe.caught span{background:var(--pz-thief-caught) center bottom/contain no-repeat!important}',
    '.pz3-token.foe.caught::after{border-color:#ffd760;color:#ffe491}',
    /* 줄다리 */
    '.pz3-isle{position:absolute;transform:translate(-50%,-50%);width:19%;aspect-ratio:1.3;border-radius:50%;border:0;padding:0;background:none;cursor:default;font:700 14px var(--serif);color:#fff3d2;text-shadow:0 1px 3px #000,0 0 6px #000}',
    '.pz3-isle.can{cursor:pointer}.pz3-isle.can::before{content:"";position:absolute;inset:-4%;border-radius:50%;border:3px solid #ffdf8f;box-shadow:0 0 18px #ffcf5ecc,inset 0 0 14px #ffcf5e66;animation:pz3glow 1.4s ease-in-out infinite}',
    '.pz3-isle.can:hover::before,.pz3-isle.can.kbd-focus::before{background:#ffe9a833;animation:none}',
    '.pz3-isle b{position:absolute;left:50%;top:100%;transform:translate(-50%,-30%);white-space:nowrap;padding:0 8px;border-radius:3px;background:#0b2230d9;border:1px solid #6fa3b5;font-size:13px}',
    '.pz3-isle.goal b{border-color:#ffd97a;color:#ffe9a8}',
    '.pz3-stage.thread .pz3-isle b{background:#24180fd9;border-color:#a9834f}',
    '.pz3-board path.br{cursor:pointer}',
    '.art-scene .pz3-board .sea-lines{display:none}.pz3-board .isles,.pz3-board .mark{pointer-events:none}',
    '.pz3-board .isles image{filter:drop-shadow(0 5px 4px #081720aa)}.pz3-board .isles image.reach{filter:drop-shadow(0 0 3px #ffe9a2) drop-shadow(0 0 7px #ffc131)}',
    '.pz3-board .deck{filter:drop-shadow(0 4px 3px #011a29bb)}.pz3-board .deck.used image{filter:brightness(.7) saturate(.6)}.pz3-board .deck.live{filter:drop-shadow(0 0 3px #ffcf5f)}',
    '.pz3-board .deck.live:hover image{filter:brightness(1.3)}.pz3-board .mark image{filter:drop-shadow(0 3px 3px #3b0808aa)}',
    '.pz3-isle.painted.can::before{inset:4% 0 1%;border-width:2px}.pz3-isle.painted b{top:91%;z-index:1}',
    '.art-admiral .mark,.pz3-walker{display:none}.art-admiral .pz3-walker{display:block;position:absolute;transform:translate(-50%,-85%);aspect-ratio:1;background:var(--pz-admiral) 0 66.66667%/400% 400% no-repeat;filter:drop-shadow(0 3px 2px #311704aa) drop-shadow(0 0 3px #ffefac);pointer-events:none}',
    /* 암호 석판 */
    '.pz3-tablet{flex:1;min-width:0;display:grid;grid-template-columns:1fr 1fr;align-content:center;gap:8px 18px;padding:14px 18px;border:2px solid #806039;border-radius:6px;background:#57493a;background-image:linear-gradient(180deg,#4e371966,#33231799),var(--pz-scene,var(--mg-scene,none));background-size:cover;box-shadow:inset 0 0 30px #1a120a99}',
    '.pz3-row{display:flex;align-items:center;gap:8px;padding:5px 9px;border-radius:5px;background:linear-gradient(180deg,#eadcb9,#d3c092);box-shadow:inset 0 1px 0 #fff8,0 2px 3px #0006;min-height:46px}',
    '.pz3-num{display:flex;gap:3px;flex:none}.pz3-num i{width:27px;height:27px;border-radius:50%;display:grid;place-items:center;background:#2a1f16;color:#f4e6c6;font:700 16px Georgia,serif;font-style:normal;box-shadow:inset 0 -2px 3px #0008}',
    '.pz3-row .eq{color:#6e5c46;font-weight:700}.pz3-glyph{display:flex;gap:3px;align-items:center;min-height:30px}.pz3-glyph svg{width:30px;height:30px}',
    '.pz3-asks{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:12px;margin-top:12px}',
    '.pz3-ask{border:1px solid #b79a6a;border-radius:6px;background:linear-gradient(180deg,#fff7e2,#ecd9ae);padding:8px 10px}',
    '.pz3-ask.bad{border-color:#b04a2f;box-shadow:0 0 0 2px #b04a2f55}.pz3-ask.good{border-color:#2e6a36;box-shadow:0 0 0 2px #2e6a3655}',
    '.pz3-ask .top{display:flex;align-items:center;gap:8px;margin-bottom:6px}.pz3-ask .top .pz3-glyph{margin-left:auto;padding:2px 8px;border-radius:4px;background:#fffaf0;border:1px dashed #b79a6a;min-width:102px;justify-content:center}',
    '.pz3-ask .top .pz3-glyph.empty::before{content:"?";font:700 22px Georgia,serif;color:#b79a6a}',
    '.pz3-pick{display:flex;gap:4px;align-items:center;margin-top:4px}.pz3-pick>span{width:38px;font-size:13px;color:#6e5c46;flex:none}',
    '.pz3-pick button{flex:1;min-height:38px;padding:2px;border:1px solid #9c8258;border-radius:4px;background:#fffaf0;cursor:pointer;font:700 17px var(--serif);color:#2a1f16;display:grid;place-items:center}',
    '.pz3-pick button svg{width:24px;height:24px}.pz3-pick button.on{background:#2c4a6e;color:#fff3d2;border-color:#16304d;box-shadow:inset 0 0 0 2px #e3c68d}.pz3-pick button.on svg *{stroke:#fff3d2}.pz3-pick button.on svg .fl{fill:#fff3d2}',
    '.pz3-pick button:hover,.pz3-pick button.kbd-focus{border-color:#b8862b;box-shadow:0 0 0 2px #d9b45f88}',
    '.art-slab-row .pz3-row{background:none;border-image:var(--pz-slab-row) 19 76 fill / 9px 28px;box-shadow:none;filter:drop-shadow(0 3px 2px #211206aa);display:grid;grid-template-columns:auto auto 96px;justify-content:center;gap:12px}',
    '.art-numstones .pz3-num i{background:var(--pz-numstones) var(--digit) center/900% 100% no-repeat;width:30px;height:30px;color:transparent;box-shadow:none;filter:drop-shadow(0 1px 1px #3f230fa6)}',
    '.pz3-symbol{display:inline-flex;flex:none}.art-glyphs .pz3-symbol{background:var(--pz-glyphs) var(--shape) var(--fill)/400% 200% no-repeat;filter:drop-shadow(0 1px 1px #482106cc) drop-shadow(0 0 1px #60381399)}.art-glyphs .pz3-symbol svg{visibility:hidden}',
    '.art-glyphs .pz3-pick button.on .pz3-symbol{filter:drop-shadow(0 0 2px #ffdf8b)}',
    /* 세 알 꿰기 */
    '.pz3-beads .pz3-stage{display:grid;place-items:center;padding:18px 12px}',
    '.pz3-tray{position:relative;display:grid;grid-template-columns:repeat(var(--bw),var(--bs));grid-auto-rows:var(--bs);gap:0;padding:12px;border-radius:10px;background:linear-gradient(160deg,#17384b99,#061027bb);border:3px solid #b8862b;box-shadow:0 0 0 2px #5d4313,inset 0 0 26px #050d13,0 8px 18px #0009;touch-action:none;user-select:none}',
    '.pz3-tray svg{position:absolute;inset:12px;width:calc(100% - 24px);height:calc(100% - 24px);pointer-events:none;z-index:3}',
    '.pz3-bead{position:relative;border:0;padding:0;background:none;cursor:pointer;z-index:2}.pz3-bead::before{content:"";position:absolute;inset:9%;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0,var(--b1) 26%,var(--b2) 68%,var(--b3));box-shadow:0 3px 4px #000a,inset 0 -3px 5px #0004;transition:transform .16s,opacity .25s,filter .25s}',
    '.pz3-bead.sel::before{transform:scale(1.12);box-shadow:0 0 0 3px #ffdf8f,0 0 16px #ffcf5e}.pz3-bead.next::before{box-shadow:0 0 0 2px #ffdf8f99,0 3px 4px #000a}',
    '.pz3-bead.kbd-focus::before{box-shadow:0 0 0 3px #fff,0 0 12px #9fd6ff}',
    '.pz3-bead.out{cursor:default}.pz3-bead.out::before{transform:scale(.62);opacity:.38;filter:saturate(.4)}',
    '.pz3-hole{pointer-events:none}',
    '.tone-pearl{--b1:#fdfaf0;--b2:#d9d2c0;--b3:#8f8674}.tone-jade{--b1:#c9f2cf;--b2:#4fae72;--b3:#1c5a39}.tone-amber{--b1:#ffe9a8;--b2:#e0a326;--b3:#7a4f0c}.tone-lapis{--b1:#bcd6ff;--b2:#3c68c4;--b3:#162f6e}',
    '.tone-pearl{--bead:0%}.tone-jade{--bead:33.33333%}.tone-amber{--bead:66.66667%}.tone-lapis{--bead:100%}',
    '.pz3-bead i{position:absolute;inset:5%;pointer-events:none}.art-beads-sheet .pz3-bead::before,.art-beads-sheet .pz3-bead i{background:var(--pz-beads-sheet) var(--bead) 0/400% 200% no-repeat;inset:5%;filter:drop-shadow(0 3px 2px #030914aa)}',
    '.art-beads-sheet .pz3-bead:not(.sel,.next,.kbd-focus)::before{box-shadow:none}.art-beads-sheet .pz3-bead.out::before{background-position-y:100%;opacity:1;transform:none;filter:none}',
    '.art-beads-sheet .pz3-bead.sel::before{filter:brightness(1.2) drop-shadow(0 1px 5px #ffcf53)}',
    '@media (prefers-reduced-motion:reduce){.pz3-node.can,.pz3-isle.can::before,.pz3-prize svg.ic,.art-prize .pz3-treasure,.pz3-prize{animation:none}.pz3-token,.pz3-bead::before{transition:none}}'
  ].join('\n');
  function css() { if (document.getElementById('pz3-css')) return; var s = document.createElement('style'); s.id = 'pz3-css'; s.textContent = CSS; document.head.appendChild(s); }

  // ================================================================ 창 하나 (기회 · 솜씨 보상 · 끝내기)
  function seedOf(kind, d, lv) {
    var s = G.Game && G.Game.state, n = 0;
    if (s && d) {
      var flags = s.flags || (s.flags = {}), tries = flags.pz3Tries || (flags.pz3Tries = {});
      n = tries['$' + d.id] = (tries['$' + d.id] || 0) + 1;       // 다시 오면 다른 판
    }
    return U.strHash('pz3:' + kind + ':' + (d ? d.id : '') + ':' + lv + ':' + n + ':' + (s ? s.seed : 0));
  }
  function pictureKey(name) { return name.indexOf('/') < 0 ? 'minigames/pz-' + name : name; }
  // 그림 묶음판은 받아 온 뒤에야 주소가 정해진다.
  function picture(name) {
    var key = pictureKey(name);
    if (!G.Img || !G.Img.has(key)) return Promise.resolve(null);
    return G.Img.load(key).then(function (im) { return im && new URL(im.src, document.baseURI).href; });
  }
  function prop(root, name, file) {
    picture(file || name).then(function (src) {
      if (!src || !root.isConnected) return;
      root.style.setProperty('--pz-' + name, 'url("' + src + '")');
      root.classList.add('art-' + name);
    });
  }
  function admiral() {
    var s = G.Game && G.Game.state;
    return 'minigames/maze-admiral-' + (s && G.R && G.R.heroSex && G.R.heroSex(s.player) === 'f' ? 'f' : 'm');
  }
  function prizeArt(kind) { return kind === 'chase' || kind === 'bridge' ? 'prize-sack' : 'prize-drawer'; }
  // 측량사가 설명하는 동안 이번 장치에 쓸 그림만 받는다. 판을 만들거나 도전 횟수를 세지 않는다.
  function pictureKeys(kind, d, lv, islands) {
    var sk = skin(kind, d), names = [sk.theme === 'thread' ? 'chase' : kind, prizeArt(kind)];
    if (kind === 'chase') {
      names.push(admiral(), 'terrain/devils-tower', 'stone', 'stone-lit', 'plank');
      if (K().chase[lv - 1].exits) names.push('stone-exit');
      if (sk.foeArt === 'minotaur') names.push('shadow');
      else names.push('thief', 'thief-caught');
    } else if (kind === 'bridge') {
      if (sk.theme === 'thread') names.push('room', 'room-light', 'thread', 'slab-row');
      else {
        names.push(admiral(), 'plank', 'plank-broken');
        if (islands) names = names.concat(islands);
        else {
          names.push('isle-flag');
          for (var i = 1; i < Math.max.apply(null, K().bridge[lv - 1].nodes); i++) names.push(isleName(i - 1));
        }
      }
    } else if (kind === 'cipher') names.push('glyphs', 'numstones', 'slab-row');
    else if (kind === 'beads') names.push('beads-sheet', 'string');
    return Array.from(new Set(names.map(pictureKey)));
  }
  P3.warm = function (kind, d) {
    if (G.Img && GM.PUZZLE_NEW.indexOf(kind) >= 0) pictureKeys(kind, d, GM.puzzleLevel(d)).forEach(G.Img.want);
  };
  function loadScene(root, kind) {
    if (G.MinigameArt) G.MinigameArt.mount(root.parentNode, kind);
    prop(root, 'scene', root.querySelector('.thread') ? 'chase' : kind);
    prop(root, 'prize', prizeArt(kind));
  }
  // 널다리와 금실은 판과 같은 좌표로 그려 창 크기가 달라져도 두 끝이 맞는다.
  function strip(a, b, src, thick, inset, offset, hit, redThread) {
    var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) - 2 * inset;
    var angle = Math.atan2(dy, dx) * 180 / Math.PI;
    return '<g transform="translate(' + a[0] + ' ' + a[1] + ') rotate(' + angle + ') translate(' + inset + ' ' + offset + ')">' +
      '<image href="' + esc(src) + '" y="' + (-thick / 2) + '" width="' + len + '" height="' + thick + '" preserveAspectRatio="none" pointer-events="none"/>' +
      (redThread ? '<path d="M0 0H' + len + '" stroke="#61120a" stroke-width="8"/><path d="M0 0H' + len + '" stroke="#ff4633" stroke-width="4"/>' : '') +
      (hit == null ? '' : '<path class="br" data-k="' + hit + '" d="M0 0H' + len + '" stroke="transparent" stroke-width="' + thick + '" fill="none"/>') + '</g>';
  }
  /** o: { name, icon, width, intro, help, stage(판 HTML), below(판 아래 HTML), bonus(솜씨 보상의 조건 글), prize(보상이 나온 곳), buttons, onKey } → build(S) */
  async function session(kind, d, lv, o, build) {
    // 설명을 바로 넘겨도 첫 수부터 그림을 보인다. 제한 시간을 넘기면 기본 그림으로 시작하고 도착하는 대로 바꾼다.
    if (G.Img) await G.Img.preload(pictureKeys(kind, d, lv, o.islands));
    css();
    return new Promise(function (resolve) {
      var total = K().tries[lv - 1];
      var S = { kind: kind, lv: lv, tries: total, clean: true, done: false, lines: [] };
      var buttons = (o.buttons || []).concat([{ label: '포기한다', value: 'g', cls: 'ghost', onClick: function () { if (S.done) return false; S.done = true; GM.pzGaveUp = true; resolve(false); } }]);
      var win = UI.window({ title: T(o.name, lv), icon: o.icon, width: o.width || 960, closable: false, buttons: buttons, onKey: o.onKey, html:
        '<div class="pz3 pz3-' + kind + '"><div class="pz-intro">' + o.intro + '<br><span class="muted">' + o.help + '</span></div>' +
        '<div class="pz3-wrap">' + o.stage + '<aside class="pz3-side"></aside></div>' + (o.below || '') + '<div class="pz-stat" role="status" aria-live="polite"></div></div>' });
      win.el.classList.add('pz3-win');
      S.win = win; S.root = win.content.querySelector('.pz3'); S.side = S.root.querySelector('.pz3-side'); S.stat = S.root.querySelector('.pz-stat');
      S.root.style.setProperty('--pz3-step', FX().stepMs + 'ms');
      loadScene(S.root, kind);
      S.alive = function () { return !S.done && win.el.isConnected; };
      S.say = function (text, tone) { S.stat.innerHTML = tone ? '<span class="' + tone + '-text">' + text + '</span>' : text; };
      /** 옆 칸: 기회 · 장치마다의 셈 · 솜씨 보상 */
      S.paint = function () {
        var pips = ''; for (var i = 0; i < total; i++) pips += '<i' + (i < S.tries ? '' : ' class="off"') + '></i>';
        S.side.innerHTML = '<div class="pz3-card"><h4>남은 기회</h4><div class="pz3-pips" role="img" aria-label="남은 기회 ' + S.tries + '번">' + pips + '</div></div>' +
          S.lines.map(function (l) { return '<div class="pz3-card"><h4>' + l[0] + '</h4>' + l[1] + '</div>'; }).join('') +
          '<div class="pz3-card pz3-bonus' + (S.clean ? '' : ' lost') + '">' + G.icon('coin') + '<h4>솜씨 보상</h4>' + o.bonus + '<span class="lostline">이번에는 놓쳤다.</span></div>';
      };
      /** 기회 하나를 잃는다 → true면 장치가 닫힌다 */
      S.lose = function (why) {
        S.tries--; S.clean = false;
        if (S.tries > 0) { S.say(why + ' 처음부터 다시 — 남은 기회 ' + S.tries + '번.', 'warn'); S.paint(); return false; }
        S.done = true; S.paint();
        S.say(why + ' 장치가 굳어 더는 움직이지 않는다...', 'warn');
        setTimeout(function () { win.close(false); resolve(false); }, FX().loseMs);
        return true;
      };
      S.finish = function (line) {
        if (S.done) return;
        S.done = true; S.paint();
        var gold = GM.pzBonus(d, kind, lv, S.clean);
        S.say(line + (S.clean && !gold ? ' <span class="muted">솜씨는 깔끔했지만 숨은 칸은 없었다.</span>' : ''), 'good');
        sfx('latch');
        if (!gold) { setTimeout(function () { win.close(true); resolve(true); }, FX().winMs); return; }
        setTimeout(function () {
          if (!win.el.isConnected) { resolve(true); return; }
          var stage = S.root.querySelector('.pz3-stage, .pz3-tablet'), prize = U.el('div', 'pz3-prize',
            '<div><span class="pz3-treasure">' + G.icon('coin') + '</span>' + o.prize + '<b>금화 ' + U.num(gold) + '닢</b></div>');
          stage.style.position = 'relative'; stage.appendChild(prize);
          sfx('coin');
          UI.toast('솜씨 보상 — 숨은 칸에서 금화 ' + U.num(gold) + '닢!', 'coin', 4200);
          setTimeout(function () { win.close(true); resolve(true); }, FX().bonusMs);
        }, FX().winMs * 0.6);
      };
      build(S);
    });
  }

  // ================================================================ 추격
  GM.pz.chase = function (d, lv) {
    var sk = skin('chase', d), rng = U.makeRng(seedOf('chase', d, lv)), B = P3.last = P3.chaseBoard(rng, lv);
    var style = FX().chase, CELL = style.cell, PAD = style.pad, TOP = style.top;
    var W = PAD * 2 + (B.cols - 1) * CELL, H = PAD * 2 + (B.rows - 1) * CELL + TOP;   // TOP: 맨 윗줄 말의 이름표 자리
    function px(i) { return [PAD + B.nodes[i][0] * CELL, PAD + TOP + B.nodes[i][1] * CELL]; }
    var hasExit = B.exits.some(Boolean), foe = sk.foe, shadow = sk.foeArt === 'minotaur';
    var cliffs = B.nodes.map(function (_, i) {
      var p = px(i);
      return '<i aria-hidden="true" class="pz3-crag" style="left:' + p[0] / W * 100 + '%;top:' + p[1] / H * 100 + '%"></i>';
    }).join('');
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' + B.edges.map(function (e) {
      var a = px(e[0]), b = px(e[1]), line = 'x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"';
      return '<line ' + line + ' stroke="#0d0906" stroke-width="30" stroke-linecap="round" opacity=".75"/><line ' + line + ' stroke="#8d7550" stroke-width="20" stroke-linecap="round"/>' +
        '<line ' + line + ' stroke="#c9b189" stroke-width="12" stroke-linecap="round"/><line ' + line + ' stroke="#6b5636" stroke-width="2" stroke-dasharray="3 11" opacity=".8"/>';
    }).join('') + '</svg>';
    var nodes = B.nodes.map(function (_, i) {
      var p = px(i);
      return '<button type="button" class="pz3-node' + (B.exits[i] ? ' exit' : '') + '" data-i="' + i + '" style="left:' + (p[0] / W * 100) + '%;top:' + (p[1] / H * 100) + '%"></button>';
    }).join('');
    return session('chase', d, lv, {
      name: sk.name, icon: sk.icon, width: 980, intro: sk.intro,
      help: '탐험대와 ' + foe + U.jx(foe, '은/는') + ' 번갈아 <b>한 칸씩 반드시</b> 움직입니다(제자리에 머물 수 없습니다). 빛나는 칸을 눌러 움직이고, ' + foe + '의 칸에 들어서거나 갈 곳을 없애면 붙잡습니다.' +
        (hasExit ? ' ' + foe + U.jx(foe, '이/가') + ' <b>출구</b>에 닿으면 놓칩니다.' : '') + ' (' + B.limit + '수 이내)',
      stage: '<div class="pz3-stage ruin"><div class="pz3-board" style="max-width:' + W + 'px;--cell:' + CELL / W * 100 + '%">' + cliffs + svg + nodes +
        '<div class="pz3-token foe plain" data-label="' + esc(foe) + '"><span>☠</span></div><div class="pz3-token me plain" data-label="탐험대"><span>⚑</span></div></div></div>',
      bonus: '첫 기회에 <b>가장 적은 수(' + B.best + '수)</b>로 붙잡으면, ' + foe + U.jx(foe, '이/가') + ' 숨길 틈 없던 것을 빼앗을지도 모른다.',
      prize: foe + U.jx(foe, '이/가') + ' 떨어뜨린 자루에서'
    }, function (S) {
      var board = S.root.querySelector('.pz3-board'), btn = U.$$('.pz3-node', board);
      var me = board.querySelector('.pz3-token.me'), them = board.querySelector('.pz3-token.foe');
      var c, r, moves, busy, timer = null;
      var walking = G.FX.minigames.maze;
      prop(S.root, 'crag', 'terrain/devils-tower');
      prop(S.root, 'stone'); prop(S.root, 'stone-lit');
      if (hasExit) prop(S.root, 'stone-exit');
      if (!shadow) prop(S.root, 'thief-caught');
      picture('plank').then(function (src) {
        if (!src || !board.isConnected) return;
        board.querySelector('svg').innerHTML = B.edges.map(function (e) {
          return strip(px(e[0]), px(e[1]), src, style.plankWidth, style.inset, 0);
        }).join('');
      });
      // 두 말 모두 북·동·남·서 네 방향이다. 걸음판이 빠졌을 때만 옛 그림을 쓴다.
      function art(el, key, sheet, fallback) {
        if (!key) return;
        picture(key).then(function (src) {
          if (!board.isConnected) return;
          if (!src) { if (fallback) fallback(); return; }
          var span = el.firstChild;
          el.classList.remove('plain'); span.textContent = '';
          span.style.backgroundImage = 'url("' + src + '")';
          if (key === 'shadow') el.classList.add('shadow');
          if (sheet === 'walk') { span.style.backgroundSize = walking.columns * 100 + '% ' + walking.rows * 100 + '%'; span.style.backgroundPosition = '0% 66.7%'; el.sheet = true; }
          // 일기토 시트(6×4, 한 칸 432×304)의 맨 아랫줄 첫 칸 — 미궁에서 쓰던 자리 그대로
          if (sheet === 'duel') { span.style.backgroundSize = '600% 400%'; span.style.backgroundPosition = '0 100%'; el.style.width = '30%'; el.style.aspectRatio = '432 / 304'; el.style.transform = 'translate(-50%,-70%)'; }
        });
      }
      art(me, admiral(), 'walk');
      art(them, shadow ? 'shadow' : 'thief', 'walk', function () {
        if (shadow) art(them, G.DUEL_ART && G.DUEL_ART.fighterFiles && G.DUEL_ART.fighterFiles.minotaur, 'duel');
        else art(them, sk.foeArt);
      });
      function place(el, i) { var p = px(i); el.style.left = (p[0] / W * 100) + '%'; el.style.top = (p[1] / H * 100) + '%'; }
      function face(el, from, to) {
        var a = B.nodes[from], b = B.nodes[to], color = el === me ? '#ffdc7c' : '#f07a55';
        if (el.sheet) walk(el.firstChild, b[0] - a[0], b[1] - a[1], FX().stepMs);
        // 발이 닿는 순간에만 바닥에 발자국처럼 빛이 번진다.
        animate(btn[to], [{ boxShadow: '0 0 0 0 transparent' }, { boxShadow: '0 0 4px 2px ' + color, offset: .2 },
          { boxShadow: '0 0 8px 12px transparent' }], style.landingMs, FX().stepMs);
      }
      function draw() {
        btn.forEach(function (b, i) {
          var can = !busy && !S.done && B.adj[c].indexOf(i) >= 0;
          b.classList.toggle('can', can); b.disabled = !can;
          b.setAttribute('aria-label', (i === r ? foe + '의 칸' : i === c ? '탐험대의 칸' : B.exits[i] ? '출구' : '길목') + (can ? ' · 갈 수 있다' : ''));
        });
        place(me, c); place(them, r);
        S.lines = [['움직인 수', '<b class="n">' + moves + '</b> / ' + B.limit + ' <small>· 가장 적게는 ' + B.best + '수</small>']];
        S.paint();
      }
      function start() { c = B.cop; r = B.thief; moves = 0; busy = false; them.classList.remove('caught'); draw(); }
      function caught(line) {
        them.classList.add('caught'); them.classList.toggle('together', c === r);
        them.dataset.label = shadow ? '길목 차단' : '붙잡았다!';
        animate(them.firstChild, [{ filter: 'none' }, { filter: 'brightness(1.5) drop-shadow(0 0 9px #ffcc59)', offset: .25 },
          { filter: 'none' }], style.catchMs, c === r ? FX().stepMs : 0);
        if (moves > B.best) S.clean = false;
        S.finish(line + ' 길이 열렸다!');
      }
      function step(i) {
        if (busy || S.done || B.adj[c].indexOf(i) < 0) return;
        face(me, c, i); c = i; moves++; busy = true; sfx('click'); draw();
        if (c === r) { caught(foe + U.jx(foe, '을/를') + ' 붙잡았다!'); return; }
        timer = setTimeout(function () {
          timer = null;
          if (!S.alive()) return;
          var flee = P3.chaseFlee(B, c, r, rng);
          if (flee < 0) { caught(foe + U.jx(foe, '을/를') + ' 막다른 곳에 몰아넣었다!'); return; }
          face(them, r, flee); r = flee;
          // 기회를 잃고 판이 다시 놓일 때까지 갈 수 있는 발판을 밝히지 않는다.
          if (B.exits[r]) { draw(); if (!S.lose(foe + U.jx(foe, '이/가') + ' 출구로 빠져나갔다.')) timer = setTimeout(start, FX().resetMs); return; }
          if (moves >= B.limit) { draw(); if (!S.lose('횃불이 다 타 버렸다.')) timer = setTimeout(start, FX().resetMs); return; }
          busy = false;
          if (S.clean && moves + B.sol.W[c][r] > B.best) { S.clean = false; }
          draw();
        }, FX().stepMs + FX().thinkMs);
      }
      board.onclick = function (e) { var t = e.target.closest('.pz3-node'); if (t) step(+t.dataset.i); };
      S.say(foe + U.jx(foe, '이/가') + ' 이쪽을 살피고 있다. 먼저 움직이십시오.');
      start();
    });
  };

  // ================================================================ 줄다리
  function isleShape(p, i, theme, mark, k) {
    var x = p[0], y = p[1];
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ') translate(' + -x + ' ' + -y + ')">' + isleArt(x, y, i, theme) + '</g>' + (mark || '');
  }
  function isleArt(x, y, i, theme) {
    if (theme === 'thread') {
      return '<ellipse cx="' + x + '" cy="' + (y + 8) + '" rx="92" ry="70" fill="#0d0906" opacity=".7"/><ellipse cx="' + x + '" cy="' + y + '" rx="88" ry="66" fill="#8d7550" stroke="#4a3a24" stroke-width="5"/>' +
        '<ellipse cx="' + x + '" cy="' + y + '" rx="68" ry="50" fill="#c9b189" stroke="#6b5636" stroke-width="2" stroke-dasharray="4 9"/>';
    }
    var wob = [0, 9, -6, 7, -8, 5][i % 6];
    return '<ellipse cx="' + x + '" cy="' + (y + 10) + '" rx="' + (104 + wob) + '" ry="78" fill="#7fd6e6" opacity=".22"/><ellipse cx="' + x + '" cy="' + (y + 6) + '" rx="' + (94 + wob) + '" ry="70" fill="#e9d7a2" stroke="#b79a5e" stroke-width="3"/>' +
      '<ellipse cx="' + (x - 6) + '" cy="' + (y - 2) + '" rx="' + (70 + wob) + '" ry="48" fill="#6fae5c"/><ellipse cx="' + (x - 14) + '" cy="' + (y - 10) + '" rx="' + (46 + wob) + '" ry="28" fill="#8cc873" opacity=".8"/>' +
      '<path d="M' + (x + 34) + ' ' + (y + 6) + 'q-5 -30 4 -50" stroke="#6b4a24" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M' + (x + 38) + ' ' + (y - 44) + 'q-26 -14 -40 4 M' + (x + 38) + ' ' + (y - 44) + 'q26 -16 42 2 M' + (x + 38) + ' ' + (y - 44) + 'q-10 -26 -30 -22 M' + (x + 38) + ' ' + (y - 44) + 'q14 -24 32 -18" stroke="#2f7a3c" stroke-width="6" fill="none" stroke-linecap="round"/>';
  }
  function isleName(index) { return 'isle-' + (1 + index % 6); }
  GM.pz.bridge = function (d, lv) {
    var sk = skin('bridge', d), rng = U.makeRng(seedOf('bridge', d, lv)), B = P3.last = P3.bridgeBoard(rng, lv);
    var W = 1000, H = 600, thread = sk.theme === 'thread', node = sk.node, edge = sk.edge, undoMax = K().undos[lv - 1], small = B.n >= 7 ? 0.74 : B.n >= 5 ? 0.9 : 1;
    function curve(e) {
      var a = B.pos[e[0]], b = B.pos[e[1]], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), off = (e[3] - (e[4] - 1) / 2) * 62;
      var mx = (a[0] + b[0]) / 2 - dy / len * off, my = (a[1] + b[1]) / 2 + dx / len * off;
      return { d: 'M' + a[0] + ' ' + a[1] + 'Q' + mx + ' ' + my + ' ' + b[0] + ' ' + b[1], mx: (a[0] + 2 * mx + b[0]) / 4, my: (a[1] + 2 * my + b[1]) / 4 };
    }
    var curves = B.edges.map(curve), undoFn, againFn, style = FX().bridge;
    var target = thread ? (d.id === 'knossos' ? '빛이 드는 방' : '남쪽 문') : '깃발이 선 섬';
    var pictures = {}, islands = B.pos.map(function (_, i) {
      if (thread) return i === B.goal ? 'room-light' : 'room';
      return i === B.goal ? 'isle-flag' : isleName(i > B.goal ? i - 1 : i);
    });
    function island(p, i) {
      var src = pictures[islands[i]];
      if (!src) return '<g>' + isleShape(p, i, sk.theme, i === B.goal && B.goal !== B.start ? flag(p) : '', small) + '</g>';
      // 섬의 표식은 야자수 밑의 모래 위에, 돌방은 바닥 가운데 둔다.
      var sand = islands[i] === 'isle-3', w = (thread ? style.roomWidth : style.islandWidth) * small, h = w * (sand ? 1.02 : 400 / 512);
      return '<image href="' + esc(src) + '" x="' + (p[0] - w / 2) + '" y="' + (p[1] - h * (thread ? .5 : sand ? .635 : .6)) + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none"/>';
    }
    function lane(e) { return (e[3] - (e[4] - 1) / 2) * style.spacing[e[4] - 1] * small; }
    function deck(e, k, crossed, live) {
      var src = pictures[thread ? 'slab-row' : crossed ? 'plank-broken' : 'plank'];
      if (!src) return '';
      var a = B.pos[e[0]], b = B.pos[e[1]], lanes = e[4], offset = lane(e);
      var thick = style.width[lanes - 1] * small;
      // 한 섬에 다리가 여럿 닿아도 각각 그림 한가운데를 누를 수 있다.
      var bridge = strip(a, b, src, thick, style.inset * small, offset, live ? k : null, thread && crossed);
      if (crossed && !thread) {
        var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        var x = (a[0] + b[0]) / 2 - dy / len * offset, y = (a[1] + b[1]) / 2 + dx / len * offset;
        bridge += '<path d="M-7 -7L7 7M-7 7L7 -7" transform="translate(' + x + ' ' + y + ')" fill="none" stroke="#ff9676" stroke-width="4" stroke-linecap="round"/>';
      }
      return '<g data-edge="' + k + '" class="deck' + (crossed ? ' used' : live ? ' live' : '') + '">' + bridge + '</g>';
    }
    var sea = thread ? '' : '<g stroke="#bfeaf2" stroke-width="2" fill="none" opacity=".16">' + [70, 190, 330, 450, 560].map(function (y, i) {
      return '<path d="M' + (i % 2 ? 40 : 120) + ' ' + y + 'q30 -14 60 0t60 0t60 0M' + (i % 2 ? 620 : 520) + ' ' + (y + 34) + 'q30 -14 60 0t60 0t60 0"/>'; }).join('') + '</g>' +
      '<g transform="translate(925 78)" opacity=".5" stroke="#e9d7a2" fill="none" stroke-width="2"><circle r="38"/><circle r="27" stroke-dasharray="2 6"/><path d="M0 -50L9 0L0 50L-9 0Z" fill="#e9d7a2" stroke="none"/><path d="M-50 0L0 -9L50 0L0 9Z" fill="#e9d7a2" opacity=".55" stroke="none"/></g>';
    var flag = function (p) { return '<g transform="translate(' + (p[0] - 46 * small) + ' ' + (p[1] - 8) + ') scale(' + small + ')"><path d="M0 0V-62" stroke="#4a3210" stroke-width="5" stroke-linecap="round"/><path d="M2 -62q20 -10 38 0v24q-18 -10 -38 0z" fill="#d43d2a" stroke="#7a1e12" stroke-width="2"/></g>'; };
    return session('bridge', d, lv, {
      islands: islands,
      name: sk.name, icon: sk.icon, width: 1000, intro: sk.intro,
      help: '빛나는 ' + node + U.jx(node, '을/를') + ' 누르면 그리로 가는 ' + edge + ' 하나를 건넙니다. 건넌 ' + edge + U.jx(edge, '은/는') + ' 다시 쓸 수 없습니다. ' + edge + ' ' + B.edges.length + '개를 모두 건너 ' +
        (B.start === B.goal ? '<b>떠난 ' + node + '</b>' + U.jx(node, '으로/로') + ' 돌아오십시오.' : '<b>' + target + '</b>에 닿으십시오.') + ' 「한 수 무르기」는 ' + undoMax + '번까지.',
      stage: '<div class="pz3-stage ' + (thread ? 'ruin thread' : 'sea') + '"><div class="pz3-board"><svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><g class="sea-lines">' + sea + '</g><g class="brs"></g><g class="isles"></g><g class="mark"></g></svg>' +
        B.pos.map(function (p, i) { return '<button type="button" class="pz3-isle' + (i === B.goal ? ' goal' : '') + '" data-i="' + i + '" style="left:' + (p[0] / W * 100) + '%;top:' + (p[1] / H * 100) + '%;width:' + (19 * small) + '%"><b></b></button>'; }).join('') + '</div></div>',
      bonus: '첫 기회에 <b>한 번도 무르지 않고</b> 모두 건너면, 마지막 ' + node + '에서 숨은 틈을 살필 여유가 생긴다.',
      prize: '마지막 ' + node + '의 바위틈에서',
      buttons: [{ id: 'undo', label: '한 수 무르기', cls: 'ghost', keys: 'KeyZ Backspace', onClick: function () { undoFn(); return false; } },
        { label: '처음부터', cls: 'navy', onClick: function () { againFn(); return false; } }],
      onKey: function (e) { if (e.key === 'Backspace' || e.key === 'z' || e.key === 'Z') { undoFn(); return true; } return false; }
    }, function (S) {
      var board = S.root.querySelector('.pz3-board'), brs = board.querySelector('.brs'), mark = board.querySelector('.mark'), isles = U.$$('.pz3-isle', board);
      var used, at, hist, undos = undoMax;
      var land = board.querySelector('.isles');
      var walker = U.el('span', 'pz3-walker');
      if (!thread) {
        walker.style.width = (19 * small * .53) + '%';
        walker.setAttribute('aria-hidden', 'true');
        board.appendChild(walker);
        prop(S.root, 'admiral', admiral());
      }
      land.innerHTML = B.pos.map(island).join('');
      var names = Array.from(new Set(islands.concat(thread ? ['room', 'thread', 'slab-row'] : ['plank', 'plank-broken'])));
      Promise.all(names.map(picture)).then(function (urls) {
        if (!board.isConnected || !S.alive()) return;
        names.forEach(function (name, n) { pictures[name] = urls[n]; });
        land.innerHTML = B.pos.map(island).join('');
        draw();
      });
      function openAt(i) { var out = []; B.edges.forEach(function (e, k) { if (!used[k] && (e[0] === i || e[1] === i)) out.push(k); }); return out; }
      function draw() {
        var open = openAt(at), reach = {};
        open.forEach(function (k) { var e = B.edges[k], to = e[0] === at ? e[1] : e[0]; if (reach[to] == null) reach[to] = k; });
        brs.innerHTML = B.edges.map(function (e, k) {
          var c = curves[k], live = open.indexOf(k) >= 0;
          var plank = deck(e, k, used[k], live);
          if (plank) return plank;
          if (used[k]) return thread ? '<path d="' + c.d + '" stroke="#120c07" stroke-width="34" fill="none" opacity=".55"/><path d="' + c.d + '" stroke="#5d4a30" stroke-width="26" fill="none"/><path d="' + c.d + '" stroke="#8d7550" stroke-width="16" fill="none"/>' +
            '<path d="' + c.d + '" stroke="#5a0f09" stroke-width="7" fill="none" stroke-linecap="round" opacity=".6"/><path d="' + c.d + '" stroke="#e0382a" stroke-width="4" fill="none" stroke-linecap="round"/>' :
            '<path d="' + c.d + '" stroke="#0a1c26" stroke-width="18" fill="none" opacity=".35"/><path d="' + c.d + '" stroke="#8a6a3c" stroke-width="12" fill="none" stroke-dasharray="5 9" opacity=".42"/>' +
            '<circle cx="' + c.mx + '" cy="' + c.my + '" r="15" fill="#0b2230" stroke="#c96a52" stroke-width="2.5"/><path d="M' + (c.mx - 6) + ' ' + (c.my - 6) + 'l12 12M' + (c.mx + 6) + ' ' + (c.my - 6) + 'l-12 12" stroke="#ff9a82" stroke-width="3.2" stroke-linecap="round"/>';
          return '<path d="' + c.d + '" stroke="#120c07" stroke-width="' + (thread ? 34 : 28) + '" fill="none" opacity=".55"/>' +
            '<path d="' + c.d + '" stroke="' + (thread ? '#8d7550' : '#6b4a24') + '" stroke-width="' + (thread ? 26 : 20) + '" fill="none"/>' +
            '<path d="' + c.d + '" stroke="' + (thread ? '#c9b189' : '#d9b97a') + '" stroke-width="' + (thread ? 16 : 14) + '" fill="none" stroke-dasharray="' + (thread ? 'none' : '7 5') + '"/>' +
            (live ? '<path d="' + c.d + '" stroke="#ffdf8f" stroke-width="4" fill="none" opacity=".9" stroke-dasharray="2 10" stroke-linecap="round"/><path class="br" data-k="' + k + '" d="' + c.d + '" stroke="#000" stroke-opacity="0" stroke-width="40" fill="none"/>' : '');
        }).join('');
        var p = B.pos[at];
        walker.style.left = isles[at].style.left;
        walker.style.top = isles[at].style.top;
        [walker, mark].forEach(function (el) {
          if (el.getAnimations) el.getAnimations().forEach(function (a) { a.cancel(); });
        });
        mark.innerHTML = '<g transform="translate(' + p[0] + ' ' + (p[1] - 4) + ')"><ellipse cy="26" rx="26" ry="8" fill="#000" opacity=".35"/><circle r="23" fill="#1f4f7a" stroke="#fff2c9" stroke-width="4"/><path d="M-9 8V-13M-9 -13q11 -6 20 0v11q-9 -6 -20 0" stroke="#fff2c9" stroke-width="3.4" fill="#d43d2a" stroke-linejoin="round" stroke-linecap="round"/></g>';
        if (thread && pictures.thread) mark.innerHTML = '<image href="' + esc(pictures.thread) + '" x="' + (p[0] - 38 * small) + '" y="' + (p[1] - 46 * small) + '" width="' + 92 * small + '" height="' + 92 * small + '"/>';
        isles.forEach(function (b, i) {
          var can = !S.done && reach[i] != null;
          b.classList.toggle('can', can); b.disabled = !can;
          b.classList.toggle('painted', !!pictures[islands[i]]);
          b.classList.toggle('here', i === at);
          land.children[i].classList.toggle('reach', can);
          b.firstChild.textContent = i === at ? '탐험대' : i === B.goal ? (B.goal === B.start ? '돌아올 곳' : thread ? target : '깃발') : '';
          b.firstChild.hidden = !b.firstChild.textContent;
          b.setAttribute('aria-label', node + ' ' + (i + 1) + (i === at ? ' · 탐험대가 있다' : '') + (i === B.goal ? ' · 닿을 곳' : '') + (can ? ' · 건널 수 있다' : ''));
          b.dataset.k = can ? reach[i] : '';
        });
        var crossed = used.filter(Boolean).length;
        S.lines = [['건넌 ' + edge, '<b class="n">' + crossed + '</b> / ' + B.edges.length], ['무르기', '<b class="n">' + undos + '</b> 번 남음']];
        S.win.undo.disabled = !hist.length || undos <= 0 || S.done;
        S.paint();
      }
      function start() { used = B.edges.map(function () { return false; }); at = B.start; hist = []; draw(); }
      function crossing(k, from, intact) {
        var e = B.edges[k], a = B.pos[from], b = B.pos[at], dx = b[0] - a[0], dy = b[1] - a[1];
        var reverse = from === e[1], offset = lane(e) * (reverse ? -1 : 1) / Math.hypot(dx, dy);
        var deckNow = brs.querySelector('[data-edge="' + k + '"]');
        // 나란한 다리 중 누른 다리를 따라 걷는다. 실타래는 판의 좌표, 제독은 화면의 좌표를 쓴다.
        var actor = S.root.classList.contains('art-admiral') ? walker : mark;
        var scale = actor === walker ? board.clientWidth / W : 1;
        function point(t, side) {
          return { translate: ((dx * (t - 1) - dy * offset * side) * scale) + 'px ' +
            ((dy * (t - 1) + dx * offset * side) * scale) + 'px', offset: t };
        }
        if (!animate(actor, [point(0, 0), point(.2, 1), point(.8, 1), point(1, 0)], style.crossMs)) return;
        if (actor === walker) walk(walker, dx, dy, style.crossMs);
        if (!deckNow) return;
        if (thread) {
          U.$$('path', deckNow).forEach(function (line) {
            line.setAttribute('pathLength', '1');
            line.style.strokeDasharray = '1 1';
            animate(line, [{ strokeDashoffset: reverse ? -1 : 1 }, { strokeDashoffset: 0 }], style.crossMs);
          });
        } else if (intact) {
          // 탐험대가 지나간 뒤에만 원래 널판이 떨어지고 끊어진 그림이 드러난다.
          intact.querySelector('.br').remove();
          intact.removeAttribute('class');
          intact.removeAttribute('data-edge');
          brs.appendChild(intact);
          var delay = style.crossMs * .76;
          animate(deckNow, [{ opacity: 0 }, { opacity: 1 }], style.breakMs, delay);
          var fall = animate(intact, [{ transform: 'none', opacity: 1, easing: 'ease-in' },
            { transform: 'translateY(' + style.fall + 'px)', opacity: 0 }], style.breakMs, delay);
          if (fall) fall.onfinish = function () { intact.remove(); };
          else intact.remove();
        }
      }
      function cross(k) {
        if (S.done || used[k]) return;
        var e = B.edges[k]; if (e[0] !== at && e[1] !== at) return;
        var from = at, intact = brs.querySelector('.live[data-edge="' + k + '"]');
        hist.push([k, at]); used[k] = true; at = e[0] === at ? e[1] : e[0]; sfx('click');
        draw();
        crossing(k, from, intact);
        var left = used.filter(function (v) { return !v; }).length;
        if (!left && at === B.goal) { S.finish(edge + U.jx(edge, '을/를') + ' 모두 건넜다. 문이 열렸다!'); return; }
        if (!openAt(at).length) {
          if (undos > 0) { S.say('더 건널 ' + edge + U.jx(edge, '이/가') + ' 없는데 ' + left + '개가 남았다. 무르거나 처음부터 다시 하십시오.', 'warn'); return; }
          if (!S.lose('더 건널 ' + edge + U.jx(edge, '이/가') + ' 없다.')) start(); return;
        }
        S.say('');
      }
      undoFn = function () {
        if (S.done || !hist.length || undos <= 0) return;
        var h = hist.pop(); used[h[0]] = false; at = h[1]; undos--; S.clean = false; S.say('한 수 물렀다.'); draw();
      };
      againFn = function () { if (S.done) return; if (!hist.length) return; if (!S.lose('처음으로 돌아갔다.')) start(); };
      board.onclick = function (e) {
        var b = e.target.closest('.pz3-isle'), path = e.target.closest('path.br');
        if (b && b.dataset.k !== '') cross(+b.dataset.k); else if (path) cross(+path.dataset.k);
      };
      S.say(thread ? '실 끝을 쥐고 첫 ' + edge + U.jx(edge, '을/를') + ' 고르십시오.' : '어느 ' + edge + '부터 건널지 고르십시오.');
      start();
    });
  };

  // ================================================================ 암호 석판
  function glyph(shape, fill, count) {
    var S = { circle: '<circle cx="15" cy="15" r="10.5"', tri: '<path d="M15 4L27 25H3Z"', dia: '<path d="M15 3L27 15L15 27L3 15Z"', sq: '<rect x="4.5" y="4.5" width="21" height="21"' }[SHAPES[shape]];
    var one = '<svg viewBox="0 0 30 30" aria-hidden="true">' + S + ' class="' + (fill ? 'fl' : '') + '" fill="' + (fill ? '#2a1f16' : 'none') + '" stroke="#2a1f16" stroke-width="2.6" stroke-linejoin="round"/></svg>';
    one = '<span class="pz3-symbol" style="--shape:' + (shape / (SHAPES.length - 1) * 100) + '%;--fill:' + (fill ? 100 : 0) + '%">' + one + '</span>';
    var out = ''; for (var i = 0; i < count; i++) out += one;
    return out;
  }
  function glyphLabel(q) { return (q.fill ? '속이 찬 ' : '속이 빈 ') + P3.SHAPE_NAME[SHAPES[q.shape]] + ' ' + q.count + '개'; }
  function numChips(digits) {
    return '<span class="pz3-num" aria-label="' + digits.join('') + '">' + digits.map(function (x) {
      return '<i style="--digit:' + ((x - 1) / 8 * 100) + '%">' + x + '</i>';
    }).join('') + '</span>';
  }
  GM.pz.cipher = function (d, lv) {
    var sk = skin('cipher', d), rng = U.makeRng(seedOf('cipher', d, lv)), B = P3.last = P3.cipherBoard(rng, lv);
    var hint = B.fixed ? '숫자 하나하나가 <b>모양 · 속(빈/찬) · 개수</b> 가운데 하나를 뜻하고, 자리마다 뜻하는 것이 같습니다.' :
      '숫자 하나하나가 <b>모양 · 속(빈/찬) · 개수</b> 가운데 하나를 뜻합니다. 숫자가 놓인 자리는 상관없습니다.';
    var rows = B.examples.map(function (ex) {
      return '<div class="pz3-row" role="img" aria-label="' + ex.digits.join('') + ' — ' + glyphLabel(ex) + '">' + numChips(ex.digits) + '<span class="eq">:</span><span class="pz3-glyph">' + glyph(ex.shape, ex.fill, ex.count) + '</span></div>';
    }).join('');
    var asks = B.asks.map(function (q, i) {
      if (q.reverse) return '<div class="pz3-ask" data-q="' + i + '"><div class="top"><span class="pz3-glyph" style="margin-left:0" role="img" aria-label="' + glyphLabel(q) + '">' + glyph(q.shape, q.fill, q.count) + '</span><span class="eq">은 어느 수인가?</span></div>' +
        '<div class="pz3-pick" data-a="num">' + q.choices.map(function (c) { return '<button type="button" data-v="' + c + '">' + c + '</button>'; }).join('') + '</div></div>';
      return '<div class="pz3-ask" data-q="' + i + '"><div class="top">' + numChips(q.digits) + '<span class="eq">:</span><span class="pz3-glyph empty"></span></div>' +
        '<div class="pz3-pick" data-a="shape"><span>모양</span>' + SHAPES.map(function (s, k) { return '<button type="button" data-v="' + k + '" aria-label="' + P3.SHAPE_NAME[s] + '">' + glyph(k, false, 1) + '</button>'; }).join('') + '</div>' +
        '<div class="pz3-pick" data-a="fill"><span>속</span><button type="button" data-v="0" aria-label="속이 빈">' + glyph(0, false, 1) + '</button><button type="button" data-v="1" aria-label="속이 찬">' + glyph(0, true, 1) + '</button></div>' +
        '<div class="pz3-pick" data-a="count"><span>개수</span>' + [1, 2, 3].map(function (n) { return '<button type="button" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div></div>';
    }).join('');
    var submit;
    return session('cipher', d, lv, {
      name: sk.name, icon: sk.icon, width: 1000, intro: sk.intro,
      help: hint + ' 석판의 짝을 견주어 규칙을 찾고, 아래 물음마다 답을 골라 「맞춰 본다」를 누르십시오.',
      stage: '<div class="pz3-tablet">' + rows + '</div>', below: '<div class="pz3-asks">' + asks + '</div>',
      bonus: '<b>첫 답에</b> 모두 맞히면, 석판 뒤의 숨은 칸이 함께 열릴지도 모른다.',
      prize: '석판 뒤의 숨은 칸에서',
      buttons: [{ label: '맞춰 본다', cls: 'navy', onClick: function () { submit(); return false; } }]
    }, function (S) {
      prop(S.root, 'glyphs'); prop(S.root, 'numstones'); prop(S.root, 'slab-row');
      var answers = B.asks.map(function () { return {}; }), cards = U.$$('.pz3-ask', S.root), fx = FX().cipher;
      function draw(changed) {
        cards.forEach(function (card, i) {
          if (changed != null && changed !== i) return;
          var a = answers[i], q = B.asks[i];
          U.$$('.pz3-pick', card).forEach(function (row) {
            U.$$('button', row).forEach(function (b) { var on = String(a[row.dataset.a]) === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
          });
          if (q.reverse) {
            animate(card.querySelector('button.on'), [{ transform: 'translateY(-3px)' }, { transform: 'none' }], fx.stampMs);
            return;
          }
          var view = card.querySelector('.top .pz3-glyph'), ready = a.shape != null && a.fill != null && a.count != null;
          view.classList.toggle('empty', !ready);
          view.innerHTML = ready ? glyph(+a.shape, a.fill === '1', +a.count) : a.shape != null ? glyph(+a.shape, a.fill === '1', 1) : '';
          if (!ready && a.shape != null) view.classList.remove('empty');
          U.$$('.pz3-symbol', view).forEach(function (symbol, j) {
            animate(symbol, [{ transform: 'translateY(-6px) scale(1.3)', opacity: 0 },
              { transform: 'scale(.92)', opacity: 1, offset: .65 }, { transform: 'none' }], fx.stampMs, fx.gapMs * j);
          });
        });
        S.lines = []; S.paint();
      }
      function right(i) {
        var a = answers[i], q = B.asks[i];
        if (q.reverse) return a.num != null && a.num.split('').sort().join() === q.digits.slice().sort().join();
        return +a.shape === q.shape && (a.fill === '1') === q.fill && +a.count === q.count;
      }
      S.root.querySelector('.pz3-asks').onclick = function (e) {
        var b = e.target.closest('.pz3-pick button'); if (!b || S.done) return;
        var card = b.closest('.pz3-ask'), i = +card.dataset.q;
        answers[i][b.parentNode.dataset.a] = b.dataset.v; card.classList.remove('bad', 'good'); sfx('click'); draw(i);
      };
      submit = function () {
        if (S.done) return;
        var blank = answers.some(function (a, i) { return B.asks[i].reverse ? a.num == null : a.shape == null || a.fill == null || a.count == null; });
        if (blank) { S.say('아직 고르지 않은 칸이 있다.', 'warn'); return; }
        var wrong = 0;
        cards.forEach(function (card, i) {
          var ok = right(i); if (!ok) wrong++;
          card.classList.toggle('bad', !ok); card.classList.toggle('good', ok);
          animate(card, ok ? { boxShadow: ['inset 0 0 0 transparent', 'inset 0 0 22px #eca828aa', 'inset 0 0 0 transparent'] } :
            { translate: ['0', '-4px', '4px', '-2px', '2px', '0'] }, fx.checkMs);
        });
        if (!wrong) { S.finish('문양이 모두 맞았다. 철컥 — 자물쇠가 풀렸다!'); return; }
        S.lose('문양 ' + wrong + '개가 틀렸다.') ; if (!S.done) S.say('문양 ' + wrong + '개가 틀렸다. 붉게 표시된 물음을 다시 살피십시오 — 남은 기회 ' + S.tries + '번.', 'warn');
      };
      S.say('석판의 짝을 견주어 숫자의 뜻을 찾으십시오.');
      draw();
    });
  };

  // ================================================================ 세 알 꿰기
  GM.pz.beads = function (d, lv) {
    var sk = skin('beads', d), rng = U.makeRng(seedOf('beads', d, lv)), B = P3.last = P3.beadsBoard(rng, lv), bead = sk.bead, undoMax = K().undos[lv - 1];
    var size = Math.max(34, Math.min(54, Math.floor(430 / Math.max(B.w, B.h))));
    var cellsHtml = B.cells.map(function (v, k) { return v ? '<button type="button" class="pz3-bead" data-k="' + k + '"></button>' : '<span class="pz3-hole"></span>'; }).join('');
    var undoFn, againFn;
    return session('beads', d, lv, {
      name: sk.name, icon: sk.icon, width: 900, intro: sk.intro.replace('세 알씩', bead + U.jx(bead, '을/를') + ' 세 알씩'),
      help: bead + ' 위에서 <b>가로나 세로로 세 알을 끌어</b> 꿰십시오(또는 한쪽 끝과 반대쪽 끝을 차례로 누릅니다). 꿴 ' + bead + U.jx(bead, '은/는') + ' 다시 쓸 수 없고, 비스듬히는 꿸 수 없습니다. 「한 수 무르기」는 ' + undoMax + '번까지.',
      stage: '<div class="pz3-stage tray"><div class="pz3-tray tone-' + sk.tone + '" style="--bw:' + B.w + ';--bs:' + size + 'px">' + cellsHtml + '<svg viewBox="0 0 ' + B.w + ' ' + B.h + '" preserveAspectRatio="none"></svg></div></div>',
      bonus: '첫 기회에 <b>한 번도 무르지 않고</b> 모두 꿰면, 판 밑의 숨은 서랍이 열릴지도 모른다.',
      prize: '판 밑의 숨은 서랍에서',
      buttons: [{ id: 'undo', label: '한 수 무르기', cls: 'ghost', keys: 'KeyZ Backspace', onClick: function () { undoFn(); return false; } },
        { label: '처음부터', cls: 'navy', onClick: function () { againFn(); return false; } }],
      onKey: function (e) { if (e.key === 'Backspace' || e.key === 'z' || e.key === 'Z') { undoFn(); return true; } return false; }
    }, function (S) {
      var tray = S.root.querySelector('.pz3-tray'), lines = tray.querySelector('svg'), el = {}, cells, hist, sel, undos = undoMax, drag = null, thread;
      prop(S.root, 'beads-sheet');
      picture('string').then(function (src) {
        if (src && tray.isConnected) { thread = src; lines.replaceChildren(); drawLines(); }
      });
      U.$$('.pz3-bead', tray).forEach(function (b) { el[b.dataset.k] = b; });
      function xy(k) { return [k % B.w, Math.floor(k / B.w)]; }
      /** a에서 b까지 곧게 세 알인가 → [a, 가운데, b] */
      function triple(a, b) {
        var p = xy(a), q = xy(b), mid;
        if (p[1] === q[1] && Math.abs(p[0] - q[0]) === 2) mid = (a + b) / 2;
        else if (p[0] === q[0] && Math.abs(p[1] - q[1]) === 2) mid = (a + b) / 2;
        else return null;
        return cells[a] && cells[b] && cells[mid] ? [a, mid, b] : null;
      }
      function near(a, b) { var p = xy(a), q = xy(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) === 1; }
      function draw(preview) {
        var ends = {};
        if (sel.length === 1) Object.keys(el).forEach(function (k) { if (triple(sel[0], +k)) ends[k] = true; });
        Object.keys(el).forEach(function (k) {
          var b = el[k], out = !cells[k], on = sel.indexOf(+k) >= 0 || !!(preview && preview.indexOf(+k) >= 0);
          b.classList.toggle('out', out); b.classList.toggle('sel', !out && on); b.classList.toggle('next', !out && !on && !!ends[k]);
          if (!out && b.firstChild) b.replaceChildren();
          b.disabled = out || S.done;
          b.setAttribute('aria-label', bead + ' ' + (xy(+k)[1] + 1) + '줄 ' + (xy(+k)[0] + 1) + '번째' + (out ? ' · 꿰었다' : on ? ' · 골랐다' : ''));
        });
        drawLines();
        var left = cells.filter(Boolean).length;
        S.lines = [['남은 ' + bead, '<b class="n">' + left + '</b> / ' + B.count + '알'], ['무르기', '<b class="n">' + undos + '</b> 번 남음']];
        S.win.undo.disabled = !hist.length || undos <= 0 || S.done;
        S.paint();
      }
      function drawLines() {
        // 다음 줄을 고르는 동안에도 앞서 꿴 줄의 움직임은 이어진다. 무르면 맨 끝 줄만 걷는다.
        while (lines.childElementCount > hist.length) lines.lastElementChild.remove();
        hist.slice(lines.childElementCount).forEach(function (t) {
          var a = xy(t[0]), b = xy(t[2]);
          a[0] += .5; a[1] += .5; b[0] += .5; b[1] += .5;
          lines.insertAdjacentHTML('beforeend', thread ? strip(a, b, thread, FX().beads.threadWidth, -FX().beads.overhang, 0) :
            '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="#ffd97a" stroke-width=".09" stroke-linecap="round"/>');
        });
      }
      function pull(t) {
        var fx = FX().beads, line = lines.lastElementChild, strand = line.querySelector('image');
        // 금실 그림은 첫 알에서 마지막 알을 향하도록 이미 회전해 있다.
        if (strand) {
          strand.style.transformBox = 'fill-box';
          animate(strand, [{ clipPath: 'inset(0 100% 0 0) fill-box' }, { clipPath: 'inset(0 0% 0 0) fill-box' }], fx.stringMs);
        } else {
          line.setAttribute('pathLength', '1');
          line.style.strokeDasharray = '1 1';
          animate(line, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], fx.stringMs);
        }
        if (!S.root.classList.contains('art-beads-sheet')) return;
        t.forEach(function (k, j) {
          var gem = document.createElement('i');
          var lift = animate(gem, [{ transform: 'none' },
            { transform: 'translateY(-13%) scale(1.12)', filter: 'brightness(1.5) drop-shadow(0 0 4px #ffcb52)', opacity: 1, offset: .35 },
            { transform: 'scale(.25)', opacity: 0 }], fx.liftMs, j * fx.stringMs / (t.length - 1));
          if (!lift) return;
          el[k].appendChild(gem);
          lift.onfinish = function () { gem.remove(); };
        });
      }
      function start() { cells = B.cells.slice(); hist = []; sel = []; draw(); }
      function string(t) {
        t.forEach(function (k) { cells[k] = 0; }); hist.push(t); sel = []; sfx('click');
        draw(); pull(t);
        var left = cells.filter(Boolean).length;
        if (!left) { S.finish(bead + U.jx(bead, '을/를') + ' 한 알도 남기지 않고 꿰었다. 판이 열렸다!'); return; }
        if (!beadTriples(cells, B.w, B.h).length) {
          if (undos > 0) { S.say('더 꿸 수 있는 줄이 없는데 ' + left + '알이 남았다. 무르거나 처음부터 다시 하십시오.', 'warn'); return; }
          if (!S.lose('더 꿸 수 있는 줄이 없다.')) start(); return;
        }
        S.say('');
      }
      function tap(k) {
        if (S.done || !cells[k]) return;
        if (!sel.length) sel = [k];
        else if (sel.length === 1) {
          var t = triple(sel[0], k);
          if (k === sel[0]) sel = []; else if (t) { string(t); return; } else sel = near(sel[0], k) ? [sel[0], k] : [k];
        } else {
          var a = sel[0], b = sel[1], t2 = triple(a, k) || triple(b, k);
          if (t2 && t2.indexOf(a) >= 0 && t2.indexOf(b) >= 0) { string(t2); return; }
          sel = k === a || k === b ? [] : [k];
        }
        draw();
      }
      function beadAt(ev) { var t = document.elementFromPoint(ev.clientX, ev.clientY); t = t && t.closest && t.closest('.pz3-bead'); return t && tray.contains(t) ? +t.dataset.k : null; }
      tray.onpointerdown = function (ev) {
        var k = beadAt(ev); if (k == null || S.done || !cells[k] || !ev.isPrimary) return;
        drag = { from: k, id: ev.pointerId, moved: false, to: k };
      };
      tray.onpointermove = function (ev) {
        if (!drag || drag.id !== ev.pointerId) return;
        var k = beadAt(ev); if (k == null || k === drag.to) return;
        drag.to = k; drag.moved = true;
        var t = triple(drag.from, k);
        draw(t || (near(drag.from, k) ? [drag.from, k] : [drag.from]));
      };
      tray.onpointerup = tray.onpointercancel = function (ev) {
        if (!drag || drag.id !== ev.pointerId) return;
        var old = drag; drag = null;
        if (!old.moved || ev.type === 'pointercancel') { if (old.moved) draw(); return; }
        tray.skip = true; setTimeout(function () { tray.skip = false; }, 0);     // 끈 뒤에 따라오는 클릭은 버린다
        var t = triple(old.from, old.to);
        if (t) string(t); else { sel = []; draw(); }
      };
      tray.onclick = function (e) { if (tray.skip) return; var b = e.target.closest('.pz3-bead'); if (b) tap(+b.dataset.k); };
      undoFn = function () {
        if (S.done || !hist.length || undos <= 0) return;
        hist.pop().forEach(function (k) { cells[k] = 1; }); undos--; S.clean = false; sel = []; S.say('한 줄을 풀었다.'); draw();
      };
      againFn = function () { if (S.done || !hist.length) return; if (!S.lose('꿴 줄을 모두 풀었다.')) start(); };
      S.say('첫 줄을 고르십시오.');
      start();
    });
  };
})(window.G = window.G || {});
