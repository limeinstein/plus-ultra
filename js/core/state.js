/* Game state: creation, persistence, time. */
(function (G) {
  'use strict';
  var U = G.U, R = G.R;
  var ST = {};
  G.State = ST;

  // 실제 영입에서만 호출한다. 시작 일행 배치와 분함대 복귀는 영입에 포함하지 않는다.
  ST.recruitMate = function (s, row, source) {
    // 사건이 명부에 바로 넣거나 영입 실패 뒤 다시 시도해도 같은 조건을 적용한다.
    if (s.arslan && G.Arslan && G.Arslan.rejectJoin(row, s)) return null;
    s.mates.push(row);
    if (G.RecruitPoll) G.RecruitPoll.hired(s, row, source);
    return row;
  };

  var CHART_W = 720, CHART_H = 360; // 0.5 degree cells
  ST.CHART_W = CHART_W; ST.CHART_H = CHART_H;

  // 회차 규칙(diff·speed)은 저장에, 개인 취향은 이 기기에 따로 둔다. 옛 저장에는 새 필드가 필요 없다.
  var PREF_KEY = 'plusultra_preferences', prefs = null;
  var prefBools = ['autosave', 'shake', 'banter', 'discoveryLetters', 'mouseFollow', 'noticeHideLine', 'statusOpen', 'saveFile'];   // saveFile: 여관 일지를 파일로도 (2026-11-07)   // 알림·상태판 설정 (js/ui/ui.js — 2026-11-01)
  var prefEnums = { musicSrc: ['base', 'ost'], keyMode: ['dir', 'helm'], ctrlSens: ['slow', 'normal', 'fast'], portAsk: ['notify', 'stop', 'ask'], tackMode: ['off', 'open', 'on'], noticeSize: ['normal', 'small'], noticePos: ['auto', 'top', 'bottom'], fx: ['full', 'lite'] };   // fx: 그림 효과 가득·가볍게 (성능 점검 11번)
  function readPrefs() {
    if (prefs) return prefs;
    prefs = {};
    try { copyPrefs(JSON.parse(lsGet(PREF_KEY) || '{}'), prefs); } catch (e) { /* 잘못된 개인 설정은 기본값 */ }
    return prefs;
  }
  function copyPrefs(src, dst) {
    if (!src || typeof src !== 'object') return;
    ['sound', 'music', 'res'].forEach(function (k) { var v = src[k]; if (typeof v === 'number' && isFinite(v) && v >= (k === 'res' ? 0.1 : 0) && v <= 1) dst[k] = v; });
    prefBools.forEach(function (k) { if (typeof src[k] === 'boolean') dst[k] = src[k]; });
    Object.keys(prefEnums).forEach(function (k) { if (prefEnums[k].indexOf(src[k]) >= 0) dst[k] = src[k]; });
    if (src.keys && typeof src.keys === 'object') {
      var keys = G.Keys ? G.Keys.defaults() : {};
      Object.keys(keys).forEach(function (k) {
        if (typeof src.keys[k] === 'string' && /^[A-Za-z][A-Za-z0-9]{0,30}$/.test(src.keys[k])) keys[k] = src.keys[k];
        else if (src.keys[k] === '' && G.Keys && G.Keys.optional(k)) keys[k] = '';   // 뺀 단축키(수첩 등)는 「없음」 그대로 (2026-10-30)
      });
      dst.keys = keys;
    }
  }
  ST.rememberSettings = function (st) { var p = readPrefs(); copyPrefs(st, p); lsSet(PREF_KEY, JSON.stringify(p)); };
  /** 고른 값을 지워 「자동」으로 되돌린다 (화질 res · 그림 효과 fx — js/core/perf.js) */
  ST.forgetSetting = function (st, k) { if (st) delete st[k]; var p = readPrefs(); delete p[k]; lsSet(PREF_KEY, JSON.stringify(p)); };
  ST.newSettings = function (diff) {
    var st = { diff: diff || 'normal', speed: 1, sound: 0.5, music: 0.35, keys: G.Keys ? G.Keys.defaults() : { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', confirm: 'Enter', confirmAlt: 'Space', cancel: 'Escape', speed1: 'Digit1', speed2: 'Digit2', speed3: 'Digit3' } };
    // 개인 설정을 따로 적기 전의 저장도 한 번 이어받는다. 이미 기기에 기억한 설정은 덮지 않는다.
    if (!Object.keys(readPrefs()).length && G.Game && G.Game.state && G.Game.state.settings) ST.rememberSettings(G.Game.state.settings);
    copyPrefs(readPrefs(), st);
    return st;
  };
  ST.introSeen = function () { return lsGet('plusultra_intro_seen') === '1'; };
  ST.markIntroSeen = function () { lsSet('plusultra_intro_seen', '1'); };

  /** params: {name, nation, job, age, birth:{m,d}, st:{...}, sk:{...}, lg:[...], diff, g: 'm'|'f' (없으면 남성),
               byNation: true면 고향·첫 배·부관·아는 고장을 그 나라 것(G.NATIONS — js/data/base.js)으로 (제독 만들기). 없으면 예전처럼 리스본/세빌리아 (이야기 모드·튜토리얼·시험)} */
  ST.newGame = function (p) {
    var N = p.byNation && G.NATIONS ? G.NATIONS[p.nation] : null;   // 제독 만들기에서 고른 나라 (2026-11-24 국적 여섯)
    var home = N ? N.home : p.nation === 'PT' ? 0 : 7;
    var S = {
      version: 1,
      tradeGoodsVersion: 2,   // 이미 나뉜 교역품과 도시별 판매품을 다시 보정하지 않는다.
      seed: Math.floor(U.rand() * 1e9),
      date: { y: 1480, m: 5, d: 1 },
      day: 0,
      yardLegacy: {},   // 옛 일지에서 이미 마지막 승급 공사에 돈을 댄 도시
      player: {
        name: p.name,
        // 제독 만들기에서 따로 받은 이름·성을 저장한다. 이 값이 빠지면 한국식 이름은 첫 출산/승계 때 성을 다시 물어보게 된다.
        // 테스트·옛 호출부처럼 name만 넘긴 새 게임은 성 없는 이름으로 시작하고, 실제 옛 저장은 Family.fixNames/askSurname가 보정한다.
        given: p.given != null ? p.given : p.name, surname: p.surname != null ? p.surname : '',
        g: p.g === 'f' ? 'f' : 'm',   // 성별 — 가리는 곳은 R.heroSex (옛 저장에는 없다 = 남성)
        nation: p.nation, job: p.job, born: { y: 1480 - p.age, m: p.birth.m, d: p.birth.d },
        st: p.st, luck: U.ri(30, 70), sk: p.sk, lg: p.lg,
        fame: 0, notoriety: 0, gold: p.gold || 3000, bank: 0, items: [], equip: { weapon: 'rapier', armor: null },
        hp: 100, home: home, wife: null, kids: [], generation: 1, jailed: 0
      },
      fleet: { ships: [], crew: 0, food: 0, water: 0, cargo: {}, fatigue: 0, discipline: 80, daysOut: 0, sick: 0, scurvy: 0, rats: 0 },
      mates: [],
      loc: { mode: 'city', city: home, lon: G.CITY_DATA[home].lon, lat: G.CITY_DATA[home].lat, heading: Math.PI },
      contract: null,
      originNation: p.nation,   // 처음 국적 — 발견 명성의 고향 문화권(G.Disc.homeSphere). 후계자도 그대로 이어 간다 (2026-11-24)
      disc: {}, hints: {},
      known: [], chart: null,
      market: {}, sponsors: {}, maids: {}, owners: {},
      flags: { shipRefund0310: -1 }, log: [], history: 0,   // 새 게임은 0.306~0.309 배값 차액 환급 대상이 아니다 (산 값이 기본값보다 비싸도 — 남의 조선소·물가)
      stats: { trades: 0, profit: 0, battles: 0, wins: 0, sunk: 0, captured: 0, distance: 0, found: 0 },
      circ: null,
      settings: ST.newSettings(p.diff)
    };
    S.player.items.push({ id: 'rapier' });
    S.player.items.push({ id: 'compass' });
    // starting ship depends on job (p.ships가 있으면 그 배들로 시작 — 앞의 것이 기함, 테스트용 캐릭터)
    var job0 = (G.JOBS || []).filter(function (j) { return j.id === p.job; })[0];
    var shipType = (job0 && job0.ship && G.SHIP[job0.ship]) ? job0.ship : 'caravel';   // 직업별 첫 배는 js/data/base.js G.JOBS 의 ship
    if (N && N.shipType && G.SHIP[N.shipType]) shipType = N.shipType;   // 그 나라의 배로 시작한다 (조선: 맹선)
      var types = (p.ships || []).filter(function (id) { return G.SHIP[id]; }).slice(0, G.BALANCE.fleetSize);
    if (!types.length) types = [shipType];
    var hc = G.CITY_DATA[S.player.home], wood = hc && G.Ships ? G.Ships.localWood(hc).id : null;
    types.forEach(function (id, i) {
      var ship = R.newShip(id, i ? null : N ? N.ship : p.nation === 'PT' ? '산 가브리엘' : '산타 클라라', wood);
      ship.guns = { type: 'saker', n: 4 };
      S.fleet.ships.push(ship);
    });
    S.fleet.crew = Math.min(U.sum(S.fleet.ships, function (s) { return s.crewMax; }), U.sum(S.fleet.ships, function (s) { return s.crewMin; }) + 8);
    if (G.CrewOrigins) G.CrewOrigins.join(S, S.fleet.crew, hc);
    S.fleet.food = Math.ceil(R.dailyUse(S.fleet.crew, S.fleet) * 20);
    S.fleet.water = Math.ceil(R.dailyUse(S.fleet.crew, S.fleet) * 20);
    S.fleet.mat = (G.BALANCE && G.BALANCE.matStart) || 10;     // 자재(수리용 목재·밧줄·돛천) — 바다 위 수리에 쓴다
    S.fleet.cargo = {};
    // starting mate
    // 첫 부관: 루카. 그 나라에 따로 정한 사람이 있으면 그 사람(조선: 역관 김서진) — founder: 루카처럼 해고할 수 없고 제 발로 떠나지 않는다
    if (N && N.mate && G.MATE && G.MATE[N.mate]) S.mates.push({ id: N.mate, role: 'first', joined: 0, loyal: 80, founder: 1, from: home });
    else S.mates.push({ id: 'rocco', role: 'first', joined: 0, loyal: 80 });
    // known cities: Iberia, western Med, Atlantic islands; home region (그 나라의 아는 고장이 따로 있으면 그것 — G.NATIONS.known)
    var kn = N && N.known;
    G.CITY_DATA.forEach(function (c) {
      if (!c) return;
      if (kn ? (kn.all.indexOf(c.region) >= 0 || (kn.ports.indexOf(c.region) >= 0 && c.port) || kn.more.indexOf(c.id) >= 0)
        : (c.region === 0 || c.region === 2 || (c.region === 1 && c.port) || [78, 79, 81, 82, 83, 85].indexOf(c.id) >= 0)) S.known.push(c.id);
    });
    if (S.known.indexOf(home) < 0) S.known.push(home);
    ST.chartInit(S);
    // reveal home waters on chart
    G.Game.state = S;
    if (G.Names) G.Names.apply();       // 이름(대륙·곶·해협)은 이 게임의 것으로 다시 입힌다
    if (G.Colony) G.Colony.apply();     // 지난 게임의 개척 도시를 걷어 낸다
    if (G.Lair) G.Lair.apply();         // 지난 게임의 해적 소굴을 걷어 낸다 (js/systems/pirate_lair.js)
    if (G.Wanted) G.Wanted.applyRecruits();
    if (G.ColonySp) G.ColonySp.apply();   // 식민지의 후원자 — 지난 게임의 것을 걷어 내고 이 게임의 것으로 (js/systems/colonysponsor.js)
    if (G.Wander) G.Wander.apply();     // 철새(떠돌이 항해사)를 이 게임의 것으로
    if (G.Siblings) G.Siblings.apply();   // 동생 항해사 (js/systems/siblings.js)
    if (N && N.reveal) N.reveal.forEach(function (r) { ST.revealChart(r[0], r[1], r[2]); });
    else {
      ST.revealChart(-12, 38, 9);
      ST.revealChart(0, 40, 9);
      ST.revealChart(12, 38, 8);
      ST.revealChart(24, 37, 7);
      ST.revealChart(-2, 50, 7);
      ST.revealChart(-16, 30, 7);
    }
    // 이야기 모드는 시작 연도와 도시, 일행을 모두 정한 뒤에 따로 채운다.
    if (N && G.RegionFolk) G.RegionFolk.fillStart();
    ST.log('항해자 ' + p.name + U.j(p.name, '이/가').slice(p.name.length) + ' ' + G.CITY_DATA[home].name + '에서 모험의 첫걸음을 내디뎠다.');
    return S;
  };

  // ---------------------------------------------------------------- sea chart bitset
  ST.chartInit = function (S) {
    S.chartBits = new Uint8Array(CHART_W * CHART_H / 8);
    S.chartPasses = new Uint8Array(CHART_W * CHART_H); S.chartLast = null; S.chartRevision = 0;
  };
  ST.revealChart = function (lon, lat, r) {
    var S = G.Game.state; if (!S.chartBits) ST.chartInit(S);
    var cx = Math.floor((lon + 180) * 2), cy = Math.floor((90 - lat) * 2), rr = Math.ceil(r * 2), n = 0;
    for (var y = cy - rr; y <= cy + rr; y++) {
      if (y < 0 || y >= CHART_H) continue;
      for (var x = cx - rr; x <= cx + rr; x++) {
        var dx = x - cx, dy = y - cy; if (dx * dx + dy * dy > rr * rr) continue;
        var xx = ((x % CHART_W) + CHART_W) % CHART_W, i = y * CHART_W + xx;
        if (!(S.chartBits[i >> 3] & (1 << (i & 7)))) { S.chartBits[i >> 3] |= 1 << (i & 7); n++; }
      }
    }
    if (n) { S.chartDirty = true; S.chartRevision = (S.chartRevision || 0) + 1; }
    return n;
  };
  /** 실제 이동 때만 호출한다. 같은 시야의 겹치는 칸은 처음 들어올 때 한 번만 기록한다. */
  ST.surveyChart = function (lon, lat, r) {
    var S = G.Game.state; if (!S.chartBits) ST.chartInit(S);
    if (!S.chartPasses) S.chartPasses = new Uint8Array(CHART_W * CHART_H);
    var cx = Math.floor((G.Geo.wrapLon(lon) + 180) * 2), cy = Math.floor((90 - lat) * 2), rr = Math.ceil(r * 2);
    var prev = S.chartLast, changed = 0, cap = G.BALANCE.chartSurvey.max;
    if (prev && prev.x === cx && prev.y === cy && prev.r === rr) return 0;
    for (var y = Math.max(0, cy - rr); y <= Math.min(CHART_H - 1, cy + rr); y++) {
      for (var x = cx - rr; x <= cx + rr; x++) {
        var dx = x - cx, dy = y - cy; if (dx * dx + dy * dy > rr * rr) continue;
        var xx = ((x % CHART_W) + CHART_W) % CHART_W, i = y * CHART_W + xx;
        if (prev) {
          var pdx = Math.abs(xx - prev.x); pdx = Math.min(pdx, CHART_W - pdx);
          var pdy = y - prev.y;
          if (pdx * pdx + pdy * pdy <= prev.r * prev.r) continue;
        }
        if (S.chartPasses[i] < cap) { S.chartPasses[i]++; changed++; }
        S.chartBits[i >> 3] |= 1 << (i & 7);
      }
    }
    S.chartLast = { x: cx, y: cy, r: rr };
    if (changed) { S.chartDirty = true; S.chartRevision = (S.chartRevision || 0) + 1; }
    return changed;
  };
  ST.chartLevel = function (lon, lat) {
    var S = G.Game.state, x = Math.floor((G.Geo.wrapLon(lon) + 180) * 2), y = Math.floor((90 - lat) * 2);
    if (y < 0 || y >= CHART_H) return 0;
    var i = y * CHART_W + x;
    return Math.max(S.chartPasses ? S.chartPasses[i] || 0 : 0, S.chartBits && (S.chartBits[i >> 3] & (1 << (i & 7))) ? 1 : 0);
  };
  ST.charted = function (lon, lat) {
    var S = G.Game.state; if (!S.chartBits) return false;
    var x = Math.floor((G.Geo.wrapLon(lon) + 180) * 2), y = Math.floor((90 - lat) * 2);
    if (y < 0 || y >= CHART_H) return false;
    var i = y * CHART_W + x; return !!(S.chartBits[i >> 3] & (1 << (i & 7)));
  };
  ST.chartPercent = function () {
    var S = G.Game.state, n = 0; for (var i = 0; i < S.chartBits.length; i++) { var b = S.chartBits[i]; while (b) { n += b & 1; b >>= 1; } }
    return n / (CHART_W * CHART_H);
  };

  // ---------------------------------------------------------------- log
  /** 일지에 한 줄 — g: 중요도 A 발견·탐험 · B 전쟁·정치 · C 재해·세상 · D 일상 (없으면 글을 보고 가린다 — js/systems/journal.js) */
  ST.log = function (text, g) {
    var S = G.Game.state, J = G.Journal, e = { d: U.dateNum(S.date), t: text };
    e.g = g || (J && J.grade ? J.grade(text) : 'D');
    S.log.push(e);
    if (J && J.onLog) J.onLog(e);
    var cap = (G.BALANCE && G.BALANCE.journal && G.BALANCE.journal.cap) || 800;
    // 넘치면 등급마다의 몫을 가장 많이 넘은 등급의 오래된 줄부터 지운다 — 한 갈래가 일지를 다 차지하지 않는다 (js/systems/journal.js J.trim, QA 1)
    // (작은 소식 — 나라끼리의 해전 분위기 소식 — 은 넘치지 않아도 G.BALANCE.journal.minor 줄까지만)
    if (J && J.trim) { if (e.k === 'sea' || S.log.length > cap || J.minor(e)) J.trim(S.log, cap); return; }
    while (S.log.length > cap) S.log.shift();
  };

  // 날짜를 넘길 때 나오는 소식과 달리, 바로 결정된 일은 일지와 기록함에 함께 남긴다.
  ST.logHistory = function (text, historyType) {
    ST.log(text);
    if (G.Records) G.Records.add('history', { text: text, historyType: historyType, source: '항해 일지' });
  };

  // ---------------------------------------------------------------- persistence
  /* 저장 (항해 일지)
     · 브라우저 저장소(localStorage)에 압축해서 넣는다 — 15비트 LZ 압축(lz-string의 UTF-16 방식)으로 약 1/6 크기.
       예전 저장(압축 안 함)도 그대로 읽는다.
     · IndexedDB에도 같은 것을 한 벌 더 넣어 둔다. localStorage가 가득 찼거나 막혀 있어도(사생활 보호 창, 다른 게임과 같은
       github.io 주소를 함께 써서 5MB가 찬 경우 등) 일지가 남고, 한쪽이 지워져도 다른 쪽에서 되살린다.
     · 브라우저에 「지우지 말아 달라」고 부탁한다(navigator.storage.persist — 아이폰 사파리는 7일 넘게 안 열면 지우기도 한다).
     · 일지를 파일로 내려받고 파일에서 불러올 수 있다 (기기를 옮기거나 웹판↔파일판을 오갈 때). */
  var KEY = 'plusultra_save_', PACK = '\u0001LZ1:';
  var AUTO_SLOTS = ['auto1', 'auto2', 'auto3', 'auto4', 'auto5'];
  var JOURNAL_SLOTS = ['journal1', 'journal2', 'journal3', 'journal4', 'journal5'];
  ST.AUTO_SLOTS = AUTO_SLOTS.slice();
  ST.JOURNAL_SLOTS = JOURNAL_SLOTS.slice();
  function b64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
  function unb64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function lzPack(input) {
    if (input == null) return '';
    var BITS = 15, out = [], val = 0, pos = 0;
    function bit(b) { val = (val << 1) | b; if (pos === BITS - 1) { pos = 0; out.push(String.fromCharCode(val + 32)); val = 0; } else pos++; }
    function bitsOf(v, n) { for (var i = 0; i < n; i++) { bit(v & 1); v >>= 1; } }
    var dict = {}, fresh = {}, w = '', enlarge = 2, dictSize = 3, numBits = 2, c, wc, i;
    function emit(w) {
      if (Object.prototype.hasOwnProperty.call(fresh, w)) {
        var code = w.charCodeAt(0);
        if (code < 256) { bitsOf(0, numBits); bitsOf(code, 8); } else { bitsOf(1, numBits); bitsOf(code, 16); }
        if (--enlarge === 0) { enlarge = Math.pow(2, numBits); numBits++; }
        delete fresh[w];
      } else bitsOf(dict[w], numBits);
      if (--enlarge === 0) { enlarge = Math.pow(2, numBits); numBits++; }
    }
    for (i = 0; i < input.length; i++) {
      c = input.charAt(i);
      if (!Object.prototype.hasOwnProperty.call(dict, c)) { dict[c] = dictSize++; fresh[c] = true; }
      wc = w + c;
      if (Object.prototype.hasOwnProperty.call(dict, wc)) w = wc;
      else { emit(w); dict[wc] = dictSize++; w = c; }
    }
    if (w !== '') emit(w);
    bitsOf(2, numBits);
    while (true) { val = val << 1; if (pos === BITS - 1) { out.push(String.fromCharCode(val + 32)); break; } else pos++; }
    return out.join('') + ' ';
  }
  function lzUnpack(s) {
    if (!s) return '';
    var BITS = 15, RESET = 16384, length = s.length;
    var dict = [], enlarge = 4, dictSize = 4, numBits = 3, entry = '', result = [], w, c, i;
    var data = { val: s.charCodeAt(0) - 32, pos: RESET, idx: 1 };
    function read(n) {
      var bits = 0, max = Math.pow(2, n), p = 1;
      while (p !== max) {
        var b = data.val & data.pos;
        data.pos >>= 1;
        if (data.pos === 0) { data.pos = RESET; data.val = data.idx < length ? s.charCodeAt(data.idx++) - 32 : 0; }
        bits |= (b > 0 ? 1 : 0) * p; p <<= 1;
      }
      return bits;
    }
    for (i = 0; i < 3; i++) dict[i] = i;
    var next = read(2);
    if (next === 0) c = String.fromCharCode(read(8));
    else if (next === 1) c = String.fromCharCode(read(16));
    else return '';
    dict[3] = c; w = c; result.push(c);
    while (true) {
      if (data.idx > length) return '';
      var cc = read(numBits);
      if (cc === 0) { dict[dictSize++] = String.fromCharCode(read(8)); cc = dictSize - 1; enlarge--; }
      else if (cc === 1) { dict[dictSize++] = String.fromCharCode(read(16)); cc = dictSize - 1; enlarge--; }
      else if (cc === 2) return result.join('');
      if (enlarge === 0) { enlarge = Math.pow(2, numBits); numBits++; }
      if (dict[cc]) entry = dict[cc];
      else if (cc === dictSize) entry = w + w.charAt(0);
      else return null;
      result.push(entry);
      dict[dictSize++] = w + entry.charAt(0);
      enlarge--;
      w = entry;
      if (enlarge === 0) { enlarge = Math.pow(2, numBits); numBits++; }
    }
  }
  /** 저장할 수 없는 것(화면 요소·함수·서로 가리키는 고리)이 섞여 있어도 일지가 깨지지 않게 건너뛴다 (어디서 걸렸는지 알린다) */
  function safeStringify(obj) {
    try { return JSON.stringify(obj); } catch (e) { /* 아래에서 다시 */ }
    // 고리(자기를 다시 가리키는 것)만 끊는다 — 같은 물건을 두 곳에서 가리키는 것은 고리가 아니니 두 번 다 적는다
    // (예전에는 두 번째로 나온 것을 모두 버려, 한 번 이 길로 들어오면 의뢰·부하 같은 것이 저장에서 빠질 수 있었다)
    var stack = [], bad = [];
    var out = JSON.stringify(obj, function (k, v) {
      if (typeof v === 'function' || (typeof Node !== 'undefined' && v instanceof Node)) { bad.push(k); return undefined; }
      if (v && typeof v === 'object') {
        var at = stack.indexOf(this);
        if (at >= 0) stack.length = at + 1; else stack.push(this);
        if (stack.indexOf(v) >= 0) { bad.push(k); return undefined; }
      }
      return v;
    });
    if (bad.length && window.console) console.warn('[저장] 저장할 수 없는 값을 건너뛰었습니다: ' + bad.slice(0, 8).join(', '));
    return out;
  }
  var chartText = null;
  ST.serialize = function () {
    var S = G.Game.state;
    var copy = {}; for (var k in S) if (k !== 'chartBits' && k !== 'chartPasses' && k !== 'chartDirty') copy[k] = S[k];
    // 마지막 일지를 쓰는 순간에도 현재 화면에서는 종막이 이어지지만, 일지에서는 바로 본 항해를 시작한다.
    if (G.Tutorial && G.Tutorial.completedSave(copy.tut)) delete copy.tut;
    var battle = G.Scenes && G.Scenes.battle, snap = battle && battle.snapshot && battle.snapshot();
    if (snap) {
      copy.battle = snap;
      // 전투가 끝나기 전에도 일지의 함대에는 현재 피해를 적는다. 실제 함대 정산은 해전 종료 때 한 번만 한다.
      copy.fleet = Object.assign({}, S.fleet);
      copy.fleet.ships = S.fleet.ships.map(function (sh, i) {
        var b = snap.ships.filter(function (b) { return b.fleetIndex === i; })[0];
        return b ? Object.assign({}, sh, { hp: Math.max(0, b.hp) }) : sh;
      });
      copy.fleet.crew = (snap.spare || 0) + U.sum(snap.ships.filter(function (b) { return b.side === 'me' && !b.escort && !b.ally && !b.sunk && !b.lostBoard; }), function (b) { return b.crew; });
    }
    if (G.shipBuffKeys) copy.shipBuffs = G.shipBuffKeys();   // 메모리의 게임은 늘 지금 성능 — 불러올 때 다시 올리지 않게
    // 해도 두 판(약 35만 자)은 바뀌었을 때만 다시 글로 바꾼다 (성능 점검 9번 — 자동 저장마다 화면 스레드에서 다시 만들던 것)
    var cc = chartText, rev = S.chartRevision || 0;
    if (!cc || cc.bits !== S.chartBits || cc.pas !== S.chartPasses || cc.rev !== rev) cc = chartText = { bits: S.chartBits, pas: S.chartPasses, rev: rev, chart: b64(S.chartBits), survey: S.chartPasses ? b64(S.chartPasses) : null };
    copy.chart = cc.chart;
    if (cc.survey) copy.chartSurvey = cc.survey;
    return safeStringify(copy);
  };
  /* 합친 발견물·유물 (2026-11-11 날치 flyingfish → 나는 물고기 f_flying — G.DISC_ALIAS · G.ITEM_ALIAS): 옛 저장의 id를 새 id로 옮긴다.
     발견 기록(s.disc)·단서(s.hints)는 합치고(어느 한쪽이라도 찾았거나 보고했으면 그대로 — 두 번 보상받지 않게), 나머지 자리(소지품·계약·일지 등)는 id 글자를 바꾼다 */
  function mergeRec(a, b) {
    Object.keys(b).forEach(function (k) {
      var x = a[k], y = b[k];
      if (Array.isArray(x) && Array.isArray(y)) y.forEach(function (v) { if (x.indexOf(v) < 0) x.push(v); });
      else if (x == null || x === false || x === 0 || x === '') a[k] = y;
    });
  }
  ST.migrateAlias = function (S) {
    var DA = G.DISC_ALIAS || {}, IA = G.ITEM_ALIAS || {}, olds = Object.keys(DA), oldI = Object.keys(IA);
    if (!S || (!olds.length && !oldI.length)) return S;
    var txt = JSON.stringify(S);
    if (!olds.concat(oldI).some(function (k) { return txt.indexOf('"' + k + '"') >= 0; })) return S;
    olds.forEach(function (o) {
      var n = DA[o];
      ['disc', 'hints'].forEach(function (key) {
        var m = S[key]; if (!m || m[o] == null) return;
        if (m[n] == null) m[n] = m[o];
        else if (Array.isArray(m[n]) && Array.isArray(m[o])) {
          m[o].forEach(function (v) { var text = JSON.stringify(v); if (!m[n].some(function (x) { return JSON.stringify(x) === text; })) m[n].push(v); });
        } else if (typeof m[n] === 'object' && typeof m[o] === 'object') mergeRec(m[n], m[o]);
        delete m[o];
      });
    });
    // ID 참조만 바꾼다. 제독 이름이나 일지 글이 우연히 옛 ID와 같아도 고치지 않는다.
    var display = { name: 1, given: 1, surname: 1, text: 1, title: 1, desc: 1, note: 1, body: 1 };
    function walk(v, key) {
      if (typeof v === 'string') return display[key] ? v : (DA[v] || IA[v] || v);
      if (Array.isArray(v)) return v.map(function (x) { return walk(x, key); });
      if (v && typeof v === 'object') {
        var out = {};
        Object.keys(v).forEach(function (k) { out[DA[k] || IA[k] || k] = walk(v[k], k); });
        return out;
      }
      return v;
    }
    return walk(S, '');
  };
  ST.deserialize = function (json) {
    var S = ST.migrateAlias(JSON.parse(json));
    if (G.Ships && G.Ships.migrateTech) G.Ships.migrateTech(S);
    if (G.YardResearch) G.YardResearch.remember(S);   // 옛 일지의 실적이 명성 하락이나 교역 손실로 바뀌기 전에 보존
    if (G.Tutorial && G.Tutorial.completedSave(S.tut)) delete S.tut;
    if (G.DiscoveryProofs) G.DiscoveryProofs.migrate(S);
    if (S.life && G.Story && G.Story.noHeirs(S)) delete S.life.end;
    if (S.eraEnd && G.EraEnd && !G.EraEnd.over(S)) delete S.eraEnd;
    if (S.arslan && G.Arslan) G.Arslan.restoreSave(S);
    if (G.VoyagePlans) G.VoyagePlans.migrate(S);   // 옛 일지에서 지워졌던 경쟁자 발표 단서를 재조사 정보로 복구한다.
    if (G.TradeGoods) G.TradeGoods.migrate(S);     // 나뉜 교역품 (도자기 → 중국 도자기·유럽 도기 …)
    if (G.TradeKing) G.TradeKing.migrate(S);       // 매각 도시를 기준으로 옛 교역 기록을 새 권역에 옮긴다.
    if (G.R && G.R.mergeItemList && S.player && S.player.items) G.R.mergeItemList(S.player.items);   // 같은 물건은 한 칸 (2026-10-20)
    if (G.R && G.R.mergeItemList) (S.mates || []).forEach(function (m) { if (Array.isArray(m.items)) G.R.mergeItemList(m.items); });
    if (G.R && G.R.refundShipOverprice) { try { G.R.refundShipOverprice(S); } catch (e) { console.warn(e); } }   // 0.306~0.309의 비싼 배값 차액 (0.310, 한 번)
    if (G.applyShipBuffs && S.fleet) G.applyShipBuffs(S);     // 성능을 올린 배 종류(프리깃·플류트 2026-10-21)를 이미 가진 배에도
    if (G.Cabins) G.Cabins.restoreStoreOccupants(S);
    if (G.Journal && G.Journal.migrate) { try { G.Journal.migrate(S); } catch (e) { console.warn(e); } }   // 일지 줄마다 등급 · 가문 줄 (한 번 — 2026-10-23)
    if (G.FamilyTree && G.FamilyTree.migrate) { try { G.FamilyTree.migrate(S); } catch (e) { console.warn(e); } }   // 옛 저장의 선대를 일지에서 한 번 찾아 s.lineage 에 (한 번)
    if (G.MaidSwap) G.MaidSwap.register(S);       // 대가 바뀌며 새로 들어온 술집 여급 (2026-10-22)
    S.chartBits = S.chart ? unb64(S.chart) : new Uint8Array(CHART_W * CHART_H / 8);
    S.chartPasses = S.chartSurvey ? unb64(S.chartSurvey) : new Uint8Array(CHART_W * CHART_H);
    if (S.chartPasses.length !== CHART_W * CHART_H) S.chartPasses = new Uint8Array(CHART_W * CHART_H);
    delete S.chartSurvey;
    delete S.chart;
    return S;
  };
  function packed(data) { return PACK + lzPack(data); }
  function unpack(v) { if (!v) return null; if (v.indexOf(PACK) === 0) return lzUnpack(v.slice(PACK.length)); return v; }
  // 파일판과 웹판에서 같은 압축 코드를 쓴다. 자동 저장 때는 화면을 그리는 스레드에서 압축하지 않는다.
  // 압축 일꾼 하나를 띄워 두고 다시 쓴다 (저장마다 새로 띄우던 것 — 성능 점검 9번). 띄울 수 없으면 예전처럼 화면 스레드에서 압축한다.
  var packWorker = null, packSeq = 0, packWait = {};
  function packWorkerGet() {
    if (packWorker) return packWorker;
    var source = 'self.onmessage = function (e) { var r; try { r = (' + lzPack.toString() + ')(e.data.raw); } catch (x) { r = null; } self.postMessage({ id: e.data.id, data: r }); };';
    var url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    try { packWorker = new Worker(url); } finally { setTimeout(function () { URL.revokeObjectURL(url); }, 30000); }
    packWorker.onmessage = function (e) { var w = packWait[e.data.id]; delete packWait[e.data.id]; if (!w) return; if (e.data.data == null) w.reject(new Error('pack')); else w.resolve(PACK + e.data.data); };
    packWorker.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); var all = packWait; packWait = {}; try { packWorker.terminate(); } catch (x) { /* 이미 멈춤 */ } packWorker = null; Object.keys(all).forEach(function (k) { all[k].reject(e); }); };
    return packWorker;
  }
  function packInWorker(raw) {
    return new Promise(function (resolve, reject) {
      try { var w = packWorkerGet(), id = ++packSeq; packWait[id] = { resolve: resolve, reject: reject }; w.postMessage({ id: id, raw: raw }); }
      catch (e) { delete packWait[id]; reject(e); }
    }).catch(function () { return packed(raw); });
  }
  function metaNow() {
    var S = G.Game.state;
    return { name: S.player.name, date: U.fmtDate(S.date), place: S.loc.mode === 'city' ? G.CITY_DATA[S.loc.city].name : S.loc.mode === 'land' ? '뭍 탐험 중' : '해상', fame: S.player.fame, t: Date.now() };
  }
  function lsGet(k) { try { return window.localStorage ? localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return null; } catch (e) { return e || new Error('localStorage'); } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } }

  // ---- IndexedDB 한 벌 (비동기). 쓸 수 없는 브라우저면 조용히 빠진다
  var idbP = null, mem = {};      // mem[slot] = {meta, data} — IndexedDB에서 읽어 둔 것
  function idb() {
    if (idbP) return idbP;
    idbP = new Promise(function (res) {
      try {
        if (!window.indexedDB) return res(null);
        var rq = indexedDB.open('plusultra', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('saves'); };
        rq.onsuccess = function () { res(rq.result); };
        rq.onerror = rq.onblocked = function () { res(null); };
      } catch (e) { res(null); }
    });
    return idbP;
  }
  function idbPut(slot, rec) {
    return idb().then(function (db) {
      if (!db) return false;
      return new Promise(function (res) {
        try { var tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(rec, 'slot' + slot); tx.oncomplete = function () { res(true); }; tx.onerror = tx.onabort = function () { res(false); }; }
        catch (e) { res(false); }
      });
    });
  }
  function idbAll() {
    return idb().then(function (db) {
      if (!db) return {};
      return new Promise(function (res) {
        var out = {};
        try {
          var rq = db.transaction('saves', 'readonly').objectStore('saves').openCursor();
          rq.onsuccess = function () { var c = rq.result; if (c) { out[String(c.key).replace('slot', '')] = c.value; c.continue(); } else res(out); };
          rq.onerror = function () { res(out); };
        } catch (e) { res(out); }
      });
    });
  }
  /** 처음 열 때 IndexedDB의 일지를 읽어 둔다 (localStorage에 없는 일지도 목록에 나오게) */
  ST.ready = idbAll().then(function (all) { for (var k in all) if (all[k] && all[k].data) mem[k] = all[k]; }).catch(function () {});
  var askedPersist = false;
  function persist() {
    if (askedPersist) return; askedPersist = true;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* 무시 */ }
  }
  /** 이 주소(같은 github.io를 쓰는 다른 페이지 포함)의 localStorage를 누가 얼마나 쓰나 — 글자 수 */
  ST.storageReport = function () {
    var r = { ours: 0, others: 0, top: [] };
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i), n = k.length + (localStorage.getItem(k) || '').length;
        if (k.indexOf(KEY) === 0) r.ours += n; else { r.others += n; r.top.push([k, n]); }
      }
    } catch (e) { /* 무시 */ }
    r.top.sort(function (a, b) { return b[1] - a[1]; }); r.top = r.top.slice(0, 5);
    return r;
  };
  function man(n) { return n >= 10000 ? Math.round(n / 10000) + '만' : String(n); }
  function why(e) {
    var n = e && (e.name || ''), m = String(e && e.message || e || '');
    if (/Quota|quota|exceed/i.test(n + m)) {
      var r = ST.storageReport();
      if (r.top.length) console.warn('[저장] 가장 큰 항목:', r.top[0][0]);   // 저장소 열쇠 이름은 화면에 내지 않는다 (2026-12-11 QA)
      return '브라우저 저장 공간이 가득 찼습니다 (이 주소에서 Loop of Good Hope 일지 ' + man(r.ours) + '자 · 같은 사이트의 다른 페이지 ' + man(r.others) + '자)';
    }
    if (/Security|denied|access/i.test(n + m)) return '이 브라우저(사생활 보호 창·앱 안 브라우저 등)가 저장을 막고 있습니다';
    console.warn('[저장] 브라우저 저장소 오류:', n || m);   // 오류 이름(영어)은 콘솔에만
    return '브라우저 저장소에 쓰지 못했습니다';
  }
  /** 예전 형식(압축 안 함)으로 남은 일지를 압축해 자리를 만든다 */
  function repackOld() {
    for (var i = 0; i < 4; i++) { var v = lsGet(KEY + i); if (v && v.indexOf(PACK) !== 0) lsSet(KEY + i, packed(v)); }
  }

  // 2026-10-13 이전 일지(자동 0, 수동 1~3)는 새 슬롯 이름으로도 그대로 보인다.
  function legacySlot(slot) {
    var a = /^auto([1-5])$/.exec(String(slot));
    if (a && Number(a[1]) === 1) return 0;
    var j = /^journal([1-5])$/.exec(String(slot));
    if (j && Number(j[1]) <= 3) return Number(j[1]);
    return null;
  }
  function metaDirect(slot) {
    var a = ST.metaLocal(slot), b = mem[slot] && mem[slot].meta;
    if (a && lsGet(KEY + slot)) return b && b.t > a.t + 1000 ? b : a;
    return b || null;
  }
  function rawDirect(slot) {
    var v = lsGet(KEY + slot), m = mem[slot], lm = ST.metaLocal(slot);
    // 두 곳 가운데 더 새것 (한쪽만 지워졌거나 한쪽 쓰기가 실패했을 때)
    if (v && m && m.meta && lm && m.meta.t > lm.t + 1000) return m.data;
    return v || (m && m.data) || null;
  }
  function nextAutoSlot() {
    var oldest = AUTO_SLOTS[0], oldestTime = Infinity;
    for (var i = 0; i < AUTO_SLOTS.length; i++) {
      var m = metaDirect(AUTO_SLOTS[i]);
      if (!m) return AUTO_SLOTS[i];
      if ((m.t || 0) < oldestTime) { oldestTime = m.t || 0; oldest = AUTO_SLOTS[i]; }
    }
    return oldest;
  }
  ST.nextAutoSlot = nextAutoSlot;

  // 같은 여관 칸에 다시 기록하면 압축이 늦게 끝난 옛 일지가 새 일지를 덮지 않게 한다.
  var journalWrites = Object.create(null);
  function writeJournal(slot, background) {
    var raw = ST.serialize(), meta = metaNow(), entry = {};
    journalWrites[slot] = entry;
    entry.result = background ? packInWorker(raw).then(function (data) {
      return journalWrites[slot] === entry ? writeSave(slot, data, meta) : journalWrites[slot].result;
    }) : writeSave(slot, packed(raw), meta);
    return entry.result;
  }

  /** 저장: 결과 {ok, where:'browser'|'backup'|null, msg} — 브라우저 저장소가 막혀도 IndexedDB에 남으면 ok */
  ST.saveAsync = function (slot) {
    if (battleSaveBlocked()) return Promise.resolve({ ok: false, where: null, msg: '백병전이나 해전 결과를 처리하는 중에는 잠시 저장할 수 없습니다.' });
    if (slot === 0 && G.Hell && G.Hell.on()) return Promise.resolve({ ok: false, where: null, msg: '헬 난이도에서는 자동 저장을 할 수 없습니다.' });
    if (slot === 0) return queueAutoSave();
    persist();
    // 지금 상태는 바로 글로 담고, 압축은 자동 저장처럼 워커에서 한다 (성능 점검 9번 — 여관 저장 때 화면이 100ms 넘게 멈추던 것)
    try { return writeJournal(slot, true).catch(saveFailed); }
    catch (e) { return Promise.resolve(saveFailed(e)); }
  };
  function saveFailed(e) {
    console.error(e);
    ST.lastError = '일지를 만들지 못했습니다';   // 오류 원문은 위 console.error
    return { ok: false, where: null, msg: ST.lastError };
  }
  function writeSave(slot, data, meta) {
    var err = lsSet(KEY + slot, data);
    if (err) { repackOld(); err = lsSet(KEY + slot, data); }
    if (!err) err = lsSet(KEY + slot + '_meta', JSON.stringify(meta));
    if (err) { lsDel(KEY + slot); console.warn('[저장] localStorage: ', err); }
    var rec = { meta: meta, data: data, t: meta.t };
    mem[slot] = rec;
    return idbPut(slot, rec).then(function (ok2) {
      if (!err) { ST.lastError = ''; return { ok: true, where: 'browser', msg: '', meta: meta, slot: slot }; }
      ST.lastError = why(err);
      if (ok2) return { ok: true, where: 'backup', msg: ST.lastError + ' — 대신 보조 저장소에 기록했습니다.', meta: meta, slot: slot };
      if (mem[slot] === rec) delete mem[slot];
      return { ok: false, where: null, msg: ST.lastError + '. 「일지를 파일로 내려받기」로 남겨 두십시오.' };
    });
  }
  /** 저장했다는 한 줄 — 「1480년 5월 1일 이강희 리스본 저장되었습니다.」 (사용자 요청 2026-11-07: 이것만 띄운다) */
  ST.savedLine = function (meta) {
    meta = meta || {};
    return [meta.date, meta.name, meta.place].filter(function (x) { return x != null && x !== ''; }).join(' ') + ' 저장되었습니다.';
  };
  /** 이 창이 닫히면 저장이 지워지는 창(시크릿·InPrivate·사생활 보호 창)인 것 같은가 — 모르면 false (2026-11-07)
     · 크롬·엣지 시크릿 창은 저장 한도가 기기 메모리 크기쯤으로 작게 잡힌다(보통 창은 디스크의 수십 %, 수십 GB).
     · 파이어폭스 사생활 보호 창은 서비스 워커를 쓰지 못한다(https에서만 따진다).
     「닫을 때 사이트 데이터 삭제」 설정이나 PC 최적화 프로그램이 지우는 것은 페이지가 알 길이 없다 — 불러오기 창 안내로 돕는다. */
  ST.privateWindow = function () {
    return new Promise(function (res) {
      try {
        var ff = typeof InstallTrigger !== 'undefined' || /firefox/i.test(navigator.userAgent || '');
        if (ff) return res(location.protocol === 'https:' && !('serviceWorker' in navigator));
        var heap = (window.performance && performance.memory && performance.memory.jsHeapSizeLimit) || 1073741824;
        if (navigator.storage && navigator.storage.estimate && /Chrome\//.test(navigator.userAgent || '') && location.protocol !== 'file:') {
          navigator.storage.estimate().then(function (e) { res(!!(e && e.quota && e.quota < heap * 2)); }, function () { res(false); });
        } else res(false);
      } catch (e) { res(false); }
    });
  };
  function reportAutoSave(r) {
    if (!r.ok && G.UI && G.UI.toast) G.UI.toast('자동 저장 실패 — ' + r.msg, 'book', 6000);
    return r.ok;
  }
  var autoPending = Promise.resolve();
  function queueAutoSave() {
    var raw, meta;
    try { raw = ST.serialize(); meta = metaNow(); }
    catch (e) { return Promise.resolve(saveFailed(e)); }
    persist();
    // 지금 상태를 담아 두고, 앞서 요청한 일지가 기록된 뒤 다음 칸에 쓴다.
    autoPending = autoPending.then(function () { return packInWorker(raw); }).then(function (data) {
      return writeSave(nextAutoSlot(), data, meta);
    }).catch(saveFailed);
    return autoPending;
  }
  /** 자동 저장은 요청을 맡기면 true. 다른 칸은 브라우저 저장소에 바로 기록한 뒤 돌려준다. */
  ST.save = function (slot) {
    if (battleSaveBlocked()) return false;
    if (slot === 0 && G.Hell && G.Hell.on()) return false;
    if (slot === 0) { ST.saveAsync(slot).then(reportAutoSave); return true; }
    // 동기 저장 호출은 끝나자마자 같은 칸을 읽을 수 있어야 한다.
    persist();
    try { writeJournal(slot, false).then(reportAutoSave); }
    catch (e) { reportAutoSave(saveFailed(e)); return false; }
    return !!lsGet(KEY + slot + '_meta') || !!mem[slot];
  };
  function rawOf(slot) {
    var v = rawDirect(slot), old = legacySlot(slot);
    return v || (old == null ? null : rawDirect(old));
  }
  ST.load = function (slot) {
    try {
      var data = unpack(rawOf(slot));
      if (!data) return null;
      return ST.deserialize(data);
    } catch (e) { console.error(e); return null; }
  };
  ST.loadAsync = function (slot) { return ST.ready.then(function () { return ST.load(slot); }); };
  ST.metaLocal = function (slot) { try { var m = lsGet(KEY + slot + '_meta'); return m ? JSON.parse(m) : null; } catch (e) { return null; } };
  ST.meta = function (slot) {
    var m = metaDirect(slot), old = legacySlot(slot);
    return m || (old == null ? null : metaDirect(old));
  };
  ST.latestAutoSlot = function () {
    var newest = null, newestTime = -Infinity;
    for (var i = 0; i < AUTO_SLOTS.length; i++) {
      var m = ST.meta(AUTO_SLOTS[i]);
      if (m && (m.t || 0) > newestTime) { newestTime = m.t || 0; newest = AUTO_SLOTS[i]; }
    }
    return newest;
  };
  ST.hasAnySave = function () {
    var slots = AUTO_SLOTS.concat(JOURNAL_SLOTS);
    for (var i = 0; i < slots.length; i++) if (ST.meta(slots[i])) return true;
    return false;
  };

  // 플레이 중 1분마다 자동 저장한다. 5칸이 찬 뒤에는 가장 오래된 칸부터 덮어쓴다.
  ST.AUTO_INTERVAL_MS = 60000;
  ST.autoSaveNow = async function () {
    var game = G.Game, S = game && game.state, scene = game && game.sceneName;
    if (!S || !S.player || game.passingDays || scene === 'title' || scene === 'create' || (S.settings && S.settings.autosave === false)) return false;
    if (battleSaveBlocked()) return false;
    if (G.Hell && G.Hell.on(S)) return false;
    return reportAutoSave(await queueAutoSave());
  };
  /** 지금 사건·대화 한가운데인가 — 창이 떠 있거나(G.UI.busy) 도시 건물 일을 치르는 중(G.Scenes.city.isBusy) */
  ST.midEvent = function () {
    if (G.Game && G.Game.passingDays) return true;
    try {
      if (battleSaveBlocked()) return true;
      if (G.UI && G.UI.busy && G.UI.busy()) return true;
      var C = G.Scenes && G.Scenes.city;
      if (G.Game && G.Game.sceneName === 'city' && C && C.isBusy && C.isBusy()) return true;
    } catch (e) { /* 모르면 저장한다 */ }
    return false;
  };
  function battleSaveBlocked() {
    var B = G.Scenes && G.Scenes.battle;
    return !!(B && B.saveBlocked && B.saveBlocked());
  }
  // 사건 한가운데서도 1분마다 저장해, 불러오면 사건 앞뒤가 어긋나던 것 — 그때는 건너뛰고 틈이 나면 곧 저장한다 (QA 2026-10-23)
  var autoWait = null;
  function autoTick() {
    if (autoWait) { clearTimeout(autoWait); autoWait = null; }
    if (ST.midEvent()) { autoWait = setTimeout(autoTick, 5000); return; }
    ST.autoSaveNow();
  }
  ST.autoTick = autoTick;
  setInterval(autoTick, ST.AUTO_INTERVAL_MS);

  // ---- 파일로 내려받기 / 파일에서 불러오기
  ST.exportSlot = function (slot) {
    var raw = rawOf(slot), meta = ST.meta(slot);
    if (!raw || !meta) return false;
    return download(raw.indexOf(PACK) === 0 ? raw : packed(raw), meta, slot);
  };
  /** 지금 진행을 곧바로 파일로 (브라우저 저장소가 모두 막혔을 때) */
  ST.exportNow = function () {
    if (battleSaveBlocked()) { if (G.UI && G.UI.toast) G.UI.toast('백병전이나 해전 결과 처리가 끝난 뒤 저장하십시오.', 'book'); return false; }
    try { return download(packed(ST.serialize()), metaNow(), null); } catch (e) { console.error(e); return false; }
  };
  function download(data, meta, slot) {
    var body = JSON.stringify({ format: 'plusultra-save', v: 1, slot: slot, meta: meta, data: data });
    var d = new Date(meta.t || Date.now()), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    // 파일 이름은 영문·숫자만 (한글 이름은 브라우저에 따라 「download」로 바뀌어 버린다): 게임 날짜 + 저장한 날
    var slotName = slot == null ? 'now' : /^auto[1-5]$/.test(String(slot)) ? String(slot).replace('auto', 'auto-') : /^journal[1-5]$/.test(String(slot)) ? String(slot).replace('journal', 'journal-') : slot === 0 ? 'auto' : 'slot' + slot;
    var name = 'LoopOfGoodHope_' + slotName + '_' + String(meta.date || '').replace(/[^0-9]+/g, '-').replace(/^-|-$/g, '') + '_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.json';
    try {
      var url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
      var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
      return name;
    } catch (e) { console.error(e); return false; }
  };
  /** 파일 고르기 창 → {state, meta} (취소하면 null) */
  ST.importFile = function () {
    return new Promise(function (res0, rej0) {
      // 파일 창을 그냥 닫아도 끝나야 한다 — 끝나지 않으면 이 일을 부른 건물 메뉴가 계속 바쁜 채로 잠긴다 (QA 2026-10-10)
      var settled = false;
      function res(v) { if (!settled) { settled = true; window.removeEventListener('focus', onFocus); res0(v); } }
      function rej(e) { if (!settled) { settled = true; window.removeEventListener('focus', onFocus); rej0(e); } }
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.addEventListener('cancel', function () { res(null); });          // 요즘 브라우저: 취소하면 cancel
      // cancel을 모르는 브라우저: 파일 창이 닫혀 페이지에 다시 초점이 오고 잠시 뒤에도 고른 파일이 없으면 취소로 본다
      function onFocus() { setTimeout(function () { if (!(inp.files && inp.files.length)) res(null); }, 1500); }
      setTimeout(function () { if (!settled) window.addEventListener('focus', onFocus); }, 300);
      inp.onchange = function () {
        var f = inp.files && inp.files[0]; if (!f) return res(null);
        var rd = new FileReader();
        rd.onload = function () {
          try {
            var o = JSON.parse(rd.result), raw;
            if (o && o.format === 'plusultra-save') raw = unpack(o.data);
            else if (o && o.player && o.date) raw = rd.result;          // 압축하지 않은 상태 그대로
            if (!raw) throw new Error('항해 일지 파일이 아닙니다');
            var S = ST.deserialize(raw);
            if (!S || !S.player || !S.date) throw new Error('일지 내용이 맞지 않습니다');
            res({ state: S, meta: o.meta || null });
          } catch (e) { rej(e); }
        };
        rd.onerror = function () { rej(rd.error || new Error('파일을 읽지 못했습니다')); };
        rd.readAsText(f);
      };
      inp.click();
    });
  };
})(window.G = window.G || {});
