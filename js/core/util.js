/* Generic helpers: RNG, math, formatting, Korean josa, dates. */
(function (G) {
  'use strict';
  var U = {};
  G.U = U;

  // 무대 좌표를 지도·그림·입력이 함께 쓴다. 파일판의 독립 그림 예제는 기본 크기로 열린다.
  var view = G.Viewport = { width: 1600, height: 900, cx: 800, cy: 450 };
  view.point = function (event, canvas) {
    var r = canvas.getBoundingClientRect();
    return [(event.clientX - r.left) * view.width / r.width, (event.clientY - r.top) * view.height / r.height];
  };

  // ---------------------------------------------------------------- RNG (mulberry32)
  U.makeRng = function (seed) {
    var a = seed >>> 0;
    var f = function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.state = function () { return a; };
    f.setState = function (s) { a = s | 0; };
    return f;
  };
  U.rng = U.makeRng((Date.now() ^ 0x5bd1e995) >>> 0);
  U.rand = function () { return U.rng(); };
  U.ri = function (a, b) { return a + Math.floor(U.rng() * (b - a + 1)); };  // inclusive
  U.rf = function (a, b) { return a + U.rng() * (b - a); };
  U.chance = function (p) { return U.rng() < p; };
  U.pick = function (arr) { return arr[Math.floor(U.rng() * arr.length)]; };
  /** 같은 열쇠로 고를 때 바로 앞에 나온 것은 피한다 (대사가 연달아 똑같이 나오지 않게). mem: 기억해 둘 곳(없으면 모듈 안) */
  var lastPick = {};
  U.pickFresh = function (key, arr) {
    if (!arr || !arr.length) return undefined;
    if (arr.length === 1) return arr[0];
    var last = lastPick[key] || [], keep = Math.min(arr.length - 1, 2), cand = [];
    for (var i = 0; i < arr.length; i++) if (last.indexOf(i) < 0) cand.push(i);
    var k = cand.length ? cand[Math.floor(U.rng() * cand.length)] : Math.floor(U.rng() * arr.length);
    lastPick[key] = [k].concat(last).slice(0, keep);
    return arr[k];
  };
  /** 값의 배수를 말로: 1.3 → 「삼 할쯤」, 2 → 「곱절」 (사람이 하는 말·소식에 숫자 대신) */
  U.howMuch = function (m) {
    if (m >= 2.8) return '세 곱절';
    if (m >= 2.3) return '곱절 반';
    if (m >= 1.9) return '곱절';
    if (m >= 1.6) return '곱절 가까이';
    if (m >= 1.4) return '절반쯤 더';
    if (m >= 1.15) return '서너 할쯤 더';
    if (m <= 0.4) return '반의반';
    if (m <= 0.6) return '반값';
    if (m <= 0.85) return '삼 할쯤 덜';
    return '조금';
  };
  /** 날수를 말로: 12 → 「열흘 남짓」, 100 → 「석 달 남짓」 */
  U.howLong = function (days) {
    if (days <= 4) return '며칠';
    if (days <= 10) return '열흘쯤';
    if (days <= 20) return '보름쯤';
    if (days <= 40) return '한 달쯤';
    if (days <= 70) return '두 달쯤';
    if (days <= 110) return '석 달쯤';
    if (days <= 150) return '넉 달쯤';
    if (days <= 220) return '반년쯤';
    if (days <= 300) return '아홉 달쯤';
    return '한 해 남짓';
  };
  U.shuffle = function (arr, rand) {
    rand = rand || U.rng;
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  };
  U.weighted = function (items, wfn) {
    var tot = 0, i; for (i = 0; i < items.length; i++) tot += Math.max(0, wfn(items[i]));
    var r = U.rng() * tot;
    for (i = 0; i < items.length; i++) { r -= Math.max(0, wfn(items[i])); if (r <= 0) return items[i]; }
    return items[items.length - 1];
  };
  /** stable hash of a string -> 32bit */
  U.strHash = function (s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  // ---------------------------------------------------------------- math
  U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.smooth = function (a, b, x) { var t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  U.angDiff = function (a, b) { var d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  U.sum = function (arr, f) { var s = 0; for (var i = 0; i < arr.length; i++) s += f ? f(arr[i]) : arr[i]; return s; };

  // ---------------------------------------------------------------- formatting
  U.num = function (n) { n = Math.round(n); var s = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); return n < 0 ? '-' + s : s; };
  U.gold = function (n) { return '금화 ' + U.num(n) + '닢'; };
  U.pct = function (v) { return Math.round(v * 100) + '%'; };
  U.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // ---------------------------------------------------------------- Korean particles (josa)
  function hasBatchim(word) {
    if (!word) return false;
    var ch = word.charCodeAt(word.length - 1);
    if (ch >= 0xAC00 && ch <= 0xD7A3) return (ch - 0xAC00) % 28 !== 0;
    // digits / latin: approximate
    var c = word[word.length - 1];
    if (/[0-9]/.test(c)) return '013678'.indexOf(c) >= 0;
    if (/[lmnrLMNR]/.test(c)) return true;
    return false;
  }
  function rieulEnd(word) {
    var ch = word.charCodeAt(word.length - 1);
    return ch >= 0xAC00 && ch <= 0xD7A3 && (ch - 0xAC00) % 28 === 8;
  }
  /** U.j('리스본','을/를') -> '리스본을' */
  U.j = function (word, pair) {
    var p = pair.split('/');
    if (pair === '으로/로' || pair === '로/으로') {
      return word + ((hasBatchim(word) && !rieulEnd(word)) ? '으로' : '로');
    }
    return word + (hasBatchim(word) ? p[0] : p[1]);
  };
  /** particle only, judged by the last hangul/latin/digit char of the text (ignores closing quotes) */
  U.jx = function (text, pair) {
    var t = String(text).trim().replace(/\s*(?:\([^()]*\)\s*)+$/, '').replace(/[^가-힣A-Za-z0-9]+$/, '');
    if (!t) t = String(text).replace(/[^가-힣A-Za-z0-9]+$/, '');
    return U.j(t, pair).slice(t.length);
  };
  U.eul = function (w) { return U.j(w, '을/를'); };
  U.wa = function (w) { return U.j(w, '과/와'); };
  U.ro = function (w) { return U.j(w, '으로/로'); };
  /** 한국어 화면에서 같은 도시와 사람을 같은 이름으로 쓴다. 저장 열쇠에는 적용하지 않는다. */
  var koreanNames = { '콜롬부':'콜론', '콜럼버스':'콜론', '세비야':'세빌리아', '베니스':'베네치아',
    '마디라':'마데이라', '비엔나':'빈', '쓰시마섬':'대마도', '쓰시마 섬':'대마도', '쓰시마':'대마도',
    '일본해':'동해', '장백산':'백두산', '창바이산':'백두산' };
  var koreanNamePattern = /(콜롬부|콜럼버스|세비야|베니스|마디라|비엔나|쓰시마 ?섬|쓰시마|일본해|장백산|창바이산)(으로|로|은|는|이|가|을|를|과|와)?(?=$|[^가-힣]|의|에|에서|까지|부터|보다|만|도)/g;
  U.koreanNames = function (s) {
    if (typeof s !== 'string') return s;
    var particles = { 은:'은/는', 는:'은/는', 이:'이/가', 가:'이/가', 을:'을/를', 를:'을/를', 과:'과/와', 와:'과/와', 으로:'으로/로', 로:'으로/로' };
    return s.replace(koreanNamePattern, function (all, key, tail) {
      var name = koreanNames[key]; return name + (tail ? U.jx(name, particles[tail]) : '');
    });
  };
  U.withTitle = function (title, name) {
    if (!name || title.indexOf(name) >= 0) return title;
    return name.indexOf(title) >= 0 ? name : title + ' ' + name;
  };
  U.a = function (w) { return U.j(w, '아/야'); };

  // ---------------------------------------------------------------- calendar
  var MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  U.daysInMonth = function (y, m) { return (m === 2 && ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0)) ? 29 : MDAYS[m - 1]; };
  /** date object {y,m,d} add days (mutates copy) */
  U.addDays = function (date, n) {
    var y = date.y, m = date.m, d = date.d + n;
    while (d > U.daysInMonth(y, m)) { d -= U.daysInMonth(y, m); m++; if (m > 12) { m = 1; y++; } }
    while (d < 1) { m--; if (m < 1) { m = 12; y--; } d += U.daysInMonth(y, m); }
    return { y: y, m: m, d: d };
  };
  U.dateNum = function (dt) { return dt.y * 10000 + dt.m * 100 + dt.d; };
  U.dayIndex = function (dt) { // days since 1400-01-01
    var n = 0, y;
    for (y = 1400; y < dt.y; y++) n += ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
    for (var m = 1; m < dt.m; m++) n += U.daysInMonth(dt.y, m);
    return n + dt.d - 1;
  };
  U.dayOfYear = function (dt) { var n = 0; for (var m = 1; m < dt.m; m++) n += U.daysInMonth(dt.y, m); return n + dt.d; };
  U.fmtDate = function (dt) { return dt.y + '년 ' + dt.m + '월 ' + dt.d + '일'; };
  /** 거절한 부탁을 다시 꺼내기까지의 날 수 — n번째 거절 뒤 (G.BALANCE.reask: 30일 → 90일 → 1년 → 그 뒤로는 5년마다).
      돈키호테·심청·포카혼타스·무굴의 포술장처럼 거절해도 다시 찾아오는 사건이 같은 간격을 쓴다 (2026-11-01 사용자 요청) */
  U.reaskDays = function (n) { var a = (G.BALANCE && G.BALANCE.reask) || [30, 90, 365, 1825]; return a[Math.min(Math.max(1, n || 1), a.length) - 1]; };
  U.monthsBetween = function (a, b) { return (b.y - a.y) * 12 + (b.m - a.m) + (b.d - a.d) / 30; };

  // ---------------------------------------------------------------- coordinates
  U.fmtLat = function (lat) { return (lat >= 0 ? '북위 ' : '남위 ') + Math.abs(lat).toFixed(1) + '°'; };
  U.fmtLon = function (lon) { return (lon >= 0 ? '동경 ' : '서경 ') + Math.abs(lon).toFixed(1) + '°'; };
  var DIR8 = ['동', '북동', '북', '북서', '서', '남서', '남', '남동'];
  U.dirName = function (ang) { // radians, 0 = east, ccw
    var i = Math.round(((ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI / 4)) % 8;
    return DIR8[i];
  };

  // ---------------------------------------------------------------- misc
  U.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  U.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  U.el = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  U.$ = function (sel, root) { return (root || document).querySelector(sel); };
  U.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
})(window.G = window.G || {});
