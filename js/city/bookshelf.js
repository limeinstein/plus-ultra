/* 도서관 서가 — 책장에 꽂힌 책 가운데서 골라 읽는다.
   책등 색: 검정 = 읽은 책, 노랑(빛남) = 지금 읽을 수 있는 책, 빨강 = 아직 때가 이르거나(간행 전·아직 모르는 땅) 읽을 힘(언어·학문)이 모자란 책.
   가까이 가면(마우스·방향키) 제목과 지은이, 누르면 펼쳐서 제목과 내용 → 이 책과 관계된 능력을 가진 부하들과의 이야기.
   다시 읽을 때는 그때 함께 읽은 부하를 제독이 떠올리는 한마디로 넘어간다. 기록은 s.bookLog[책] = {y, m, w:[부하], g:{부하: 떠올릴 말}} */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, C = G.Scenes.city;
  var LB = C.B.library;
  function S() { return G.Game.state; }

  // ---------------------------------------------------------------- 책의 상태
  /** 이 도서관의 서가에 꽂힌 책 전부 (아직 나오지 않은 책은 빨간 책등으로) */
  LB.shelfBooks = function (c) { return G.BOOKS.filter(function (b) { return b.libs.indexOf(c.id) >= 0; }); };
  /** 지금 언어 실력으로 읽어 낼 수 있는 대목(발견물 id) — 늘 같은 순서라 실력이 늘면 대목이 늘어난다 */
  LB.readable = function (b) {
    var s = S(), lv = R.langRead(b.lang), SQ = G.BookSeq;
    // 차례 책(js/data/cluebooks.js): 연작의 앞 책을 다 풀지 않았으면 읽히는 대목이 없고, 책 안에서도 앞 대목의 곳을 찾아야 다음 대목이 보인다
    var vis = SQ ? (SQ.open(b) ? SQ.visible(b) : []) : b.discs;
    // 사료 갈래(book)만 단서가 된다 — 이야기 갈래(talk)는 책에 나와도 주점·교역소·후원자에게 물어야 한다 (js/data/clues.js)
    var discs = vis.filter(function (id) { return G.DISC[id] && G.Disc.clueOk(G.DISC[id], 'book'); });
    var n = lv >= 3 ? discs.length : lv === 2 ? Math.ceil(discs.length * 0.7) : lv === 1 ? Math.ceil(discs.length * 0.35) : 0;
    var rng = U.makeRng(U.strHash(b.id + s.seed));
    var talk = vis.filter(function (id) { return G.DISC[id] && discs.indexOf(id) < 0 && !G.Disc.hasHint(id) && !G.Disc.foundByMe(id) && G.Disc.available(G.DISC[id]); });
    // 차례 책은 앞 대목부터 읽힌다 (뒤섞지 않는다)
    var part = b.seq ? discs.slice(0, n) : discs.slice().sort(function () { return rng() - 0.5; }).slice(0, n);
    return { all: discs, part: part, talk: talk, hidden: SQ && SQ.open(b) ? SQ.hidden(b) : 0 };
  };
  function tally(ids, b) {
    var o = { fresh: 0, known: 0, later: 0, laterIds: [], confirm: 0 };
    ids.forEach(function (id) {
      if (b && G.Disc.canStack(id, 'book:' + b.id)) { o.known++; o.confirm++; }   // 들은 이야기를 사료로 맞춰 볼 수 있다 (단서가 겹친다)
      else if (G.Disc.hasHint(id) || G.Disc.foundByMe(id)) o.known++;
      else if (G.Disc.available(G.DISC[id])) o.fresh++;
      else { o.later++; o.laterIds.push(id); }
    });
    return o;
  }
  function langNm(b) { return G.LANGS[b.lang]; }
  function talkWhere(ids) {
    var t = ids.some(function (id) { return G.clueVenue(G.DISC[id]) === 'tavern'; }), m = ids.some(function (id) { return G.clueVenue(G.DISC[id]) === 'trade'; });
    return (t && m ? '주점·교역소나' : m ? '교역소나' : '주점이나') + ' 후원자';
  }
  function lv0(b) { return R.langRead(b.lang) > 0; }
  /** 서가에서의 상태: kind = read(검정) · open(노랑) · again(노랑, 전에 읽었지만 새로 알아들을 대목이 생김) · lock(빨강), why = era·lang·skill·later */
  LB.shelfState = function (b) {
    if (b.jv) return { kind: 'jv', read: true, text: G.LogBooks.stateText(b.vol) + ' — 모항 도서관에 맡겨 둔 제독의 항해일지' };   // 항해일지 (js/systems/logbooks.js)
    var s = S(), y = s.date.y, read = !!s.flags['read_' + b.id];
    var oy = G.bookOpenY ? G.bookOpenY(b) : (b.y || 0);   // 필사본이 먼저 도는 책은 그 해부터 (js/data/clues.js)
    if (oy > y) return { kind: 'lock', why: 'era', read: read, text: G.bookEarly && G.bookEarly(b) ? '아직 필사본이 돌지 않는 책 — ' + oy + '년 무렵부터 읽을 수 있다' : '아직 쓰이지 않은 책 — ' + b.y + '년 무렵에야 나온다' };
    // 연작의 차례: 앞 책에 적힌 곳을 다 찾아야 이 책의 뜻이 이어진다 (js/data/cluebooks.js)
    var SQ = G.BookSeq, pv = SQ && SQ.prev(b);
    if (pv && !SQ.open(b)) return { kind: 'lock', why: 'seq', read: read, text: '「' + SQ.seriesName(b) + '」 연작 — 앞선 책 ' + pv.title + '에 적힌 곳을 먼저 찾아야 이 책의 뜻이 이어진다' };
    var lv = R.langRead(b.lang), L = langNm(b);
    if (!lv) return { kind: 'lock', why: 'lang', read: read, text: L + U.jx(L, '을/를') + ' 읽을 사람이 없다 — 제독이 배우거나, 그 말을 아는 부하를 데려오자' };
    if (b.sk && R.skillRead(b.sk) < (b.lv || 1)) {
      var sk = G.SKILL_BY_ID[b.sk].name;
      return { kind: 'lock', why: 'skill', read: read, text: sk + ' ' + (b.lv || 1) + '단계가 있어야 뜻을 푼다 — 제독이 배우거나, 그 학문을 아는 부하를 데려오자' };
    }
    var r = LB.readable(b), t = tally(r.part, b), rd = R.langBest(b.lang).who, by = rd ? ' · ' + L + U.jx(L, '은/는') + ' ' + rd + U.jx(rd, '이/가') + ' 읽어 준다' : '';
    if (t.fresh > 0) return { kind: read ? 'again' : 'open', read: read, t: t, text: (read ? '전에 읽은 책 — 이제는 새로 알아들을 대목이 있다' : '읽을 수 있다 — 새 단서가 있을지도 모른다') + (t.confirm ? ' · 들은 이야기 ' + t.confirm + '곳을 맞춰 볼 수 있다' : '') + by };
    if (t.confirm > 0) return { kind: read ? 'again' : 'open', read: read, t: t, text: '들은 이야기를 이 책으로 맞춰 볼 수 있다 — 단서가 겹친다' + by };
    if (read) return { kind: 'read', read: true, t: t, text: '읽은 책 — ' + recallShort(b) + (r.hidden ? ' · 앞 대목의 곳을 찾으면 다음 대목이 읽힌다' : '') };
    if (t.later > 0 && t.known === 0) {
      var d = G.DISC[t.laterIds[0]], f = G.Frontier && G.Frontier.of(d);
      return { kind: 'lock', why: 'later', read: false, t: t, text: '아직 알려지지 않은 땅의 이야기뿐이다 — ' + (f ? '〈' + f.name + '〉에 관한 소문이 돌기 시작하면' : '세상을 더 알게 되면') + ' 뜻이 통한다' };
    }
    return { kind: 'open', read: false, t: t, text: (t.known ? '읽을 수 있다 — 이미 아는 이야기가 많다' : '읽을 수 있다') + by };
  };

  // ---------------------------------------------------------------- 부하들
  var SHORT = { rocco: '루카', duarte: '두아르테', pinzon_m: '마르틴', pinzon_v: '비센테', lacosa: '라 코사', ibnmajid: '이븐 마지드', hasan: '하산',
    leonardo: '레오나르도', michelangelo: '미켈란젤로', raffaello: '라파엘로', piri: '피리 레이스', leoafricanus: '레오', manuel: '마누엘', ahmad: '아흐마드' };
  function short(id) { if (SHORT[id]) return SHORT[id]; var d = G.MATE[id]; if (!d) return '그 사람'; var p = d.name.split(' '); return p[p.length - 1]; }
  function inFleet(id) { return S().mates.some(function (m) { return m.id === id; }); }
  function joinNames(ids) { return ids.map(short).join('·'); }
  function mateSpk(id) { var d = G.MATE[id]; return { name: d ? d.name : short(id), portrait: G.Scenes.mateSpec(id), lang: 3 }; }
  function meSpk() { var p = S().player; return { name: p.name, portrait: p.portrait }; }

  // 발견물의 갈래 → 그 이야기에 밝은 특기
  var CAT_SK = { geo: ['survey', 'nav'], nature: ['sci'], creature: ['sci'], ruin: ['hist'], treasure: ['craft', 'hist'], people: ['speech', 'hist', 'music'], trade: ['acct', 'cook'] };
  function topics(b) {
    var t = {};
    if (b.sk) t[b.sk] = (t[b.sk] || 0) + 3;
    b.discs.forEach(function (id) { var d = G.DISC[id]; if (!d) return; (CAT_SK[d.cat] || []).forEach(function (k, i) { t[k] = (t[k] || 0) + (i ? 0.5 : 1); }); });
    return t;
  }
  /** 부하 한 사람이 이 책에 할 말이 있는 까닭들 (점수 순) */
  function reasons(m, b, tp) {
    var out = [], rel = G.BOOK_REL[b.id] && G.BOOK_REL[b.id][m.id];
    if (rel) out.push({ k: 'rel', sc: 100 - Object.keys(G.BOOK_REL[b.id]).indexOf(m.id), rel: rel });
    for (var k in tp) { var lv = R.mateSkill(m, k); if (lv > 0 && POOL[k]) out.push({ k: k, sc: tp[k] * 2 + lv * 3 + (k === b.sk ? 6 : 0) }); }
    var d = G.MATE[m.id], lg = d ? R.mateLang(m, b.lang) : 0;
    if (lg >= 3) out.push({ k: 'lang', sc: 8 });
    return out.filter(function (r) { return r.sc >= 8; }).sort(function (a, c) { return c.sc - a.sc; });
  }
  /** 이야기에 낄 부하 (1~3명, 되도록 서로 다른 까닭으로) */
  LB.speakers = function (b) {
    var tp = topics(b), cand = [];
    S().mates.forEach(function (m) { if (!G.MATE[m.id] || (R.mateHidden && R.mateHidden(m))) return; var rs = reasons(m, b, tp); if (rs.length) cand.push({ m: m, rs: rs }); });
    cand.sort(function (a, c) { return c.rs[0].sc - a.rs[0].sc; });
    // 이번에 입을 여는 사람은 1~3명 무작위 (G.DiscVoice.count) — 책과 인연이 있는 부하(BOOK_REL)는 빠지지 않는다 (2026-11-16)
    var nRel = cand.filter(function (x) { return x.rs[0].k === 'rel'; }).length;
    var cap = Math.min(3, Math.max(nRel, G.DiscVoice && G.DiscVoice.count ? G.DiscVoice.count() : 3));
    var out = [], usedK = {};
    while (out.length < cap && cand.length) {
      var best = null, bi = -1, br = null;
      cand.forEach(function (x, i) {
        x.rs.forEach(function (r) { var sc = r.sc - (usedK[r.k] ? 7 : 0); if (!best || sc > best) { best = sc; bi = i; br = r; } });
      });
      if (bi < 0 || best < 4) break;
      out.push({ id: cand[bi].m.id, r: br }); usedK[br.k] = 1; cand.splice(bi, 1);
    }
    return out;
  };

  // 까닭별 대사: [대사, 다시 읽을 때 떠올리는 말, {D}로 입에 올려도 되는 발견물 갈래(없으면 그 특기의 기본 갈래)].
  // {T} 책 이름, {A} 지은이, {D} 발견물, {R} 그 고장, {L} 책의 말. {A:은/는}처럼 조사를 붙인다
  var POOL = {
    survey: [
      ['이 책에 적힌 거리와 방위를 해도에 옮겨 보겠습니다. {D} 대목만 제대로 옮겨도 해도의 빈자리를 하나 채울 수 있겠군요.', '{D} 대목을 해도에 옮겨 보겠다고 했었지', ['geo']],
      ['{A:은/는} 옛 자료를 그대로 옮긴 곳이 많습니다. 위도는 믿되 경도는 한 번 더 재 봅시다.', '위도는 믿되 경도는 다시 재 보자고 했었지'],
      ['지명이 옛 이름이라 헷갈리는군요. 지금 뱃사람들이 부르는 이름으로 바꿔 적어 두겠습니다.', '옛 지명을 지금 이름으로 바꿔 적어 두겠다고 했었지'],
      ['{R}의 해안선이 이 책대로라면 지금 해도와는 꽤 다릅니다. 어느 쪽이 맞는지는 가 봐야 알겠지요.', '{R}의 해안선이 해도와 다르다고 했었지', ['geo', 'ruin', 'nature']]
    ],
    nav: [
      ['이런 책은 바람 이야기부터 봅니다. 계절풍이 언제 바뀌는지만 알아도 뱃길의 반은 간 셈이지요.', '바람이 바뀌는 때부터 보라고 했었지'],
      ['{R} 쪽으로 간다면 물과 식량을 넉넉히 실어야겠습니다. 책에 나오는 항구 사이가 생각보다 멉니다.', '{R} 쪽은 보급을 넉넉히 하자고 했었지', ['geo', 'trade', 'ruin']],
      ['배를 몰아 본 사람이 쓴 글인지 아닌지는 금방 압니다. 뱃길 대목만큼은 믿어도 좋겠군요.', '뱃길 대목만큼은 믿어도 좋다고 했었지']
    ],
    hist: [
      ['{A:은/는} 들은 이야기와 제 눈으로 본 것을 가려 쓰지 않았습니다. 둘을 나눠 읽어야 합니다.', '들은 이야기와 본 것을 나눠 읽으라고 했었지'],
      ['{D} 이야기가 여기도 나오는군요. 옛 기록이 이렇게 또렷하다면 폐허라도 남아 있을 겁니다.', '{D}의 자취가 남아 있을 거라고 했었지', ['ruin']],
      ['같은 이야기가 다른 옛 기록에도 나옵니다. 두 책이 서로 모르고 썼다면, 참말일 공산이 크지요.', '다른 옛 기록과 맞춰 보자고 했었지'],
      ['이 책이 쓰인 때를 생각하며 읽어야 합니다. {A:이/가} 살던 시절의 세상은 지금과 사뭇 달랐지요.', '지은이가 살던 시절을 생각하며 읽으라고 했었지'],
      ['{D} 대목은 그 고장 사람들이 대대로 전해 온 이야기일 겁니다. 가시거든 노인들에게 먼저 물어보십시오.', '{D} 이야기는 그 고장 노인들에게 물어보라고 했었지', ['people', 'treasure', 'ruin']]
    ],
    sci: [
      ['{D:이라니/라니}! 책의 설명은 엉성하지만 무언가 실제로 본 것을 적은 게 틀림없습니다. 제 눈으로 확인하고 싶군요.', '{D:을/를} 제 눈으로 확인하고 싶다고 했었지', ['creature', 'nature']],
      ['이 책의 자연 이야기는 절반은 관찰이고 절반은 소문입니다. 표본을 가져오면 가려낼 수 있지요.', '표본을 가져와 가려내자고 했었지'],
      ['{D} 대목을 보십시오. 이런 것이 정말 있다면 우리가 아는 자연의 이치를 고쳐 써야 할지도 모릅니다.', '{D} 때문에 자연의 이치를 고쳐 써야 할지 모른다고 했었지', ['creature', 'nature']]
    ],
    theo: [
      ['믿음이 다른 이들의 이야기라도 배울 것이 있습니다. 그곳 사람들을 대할 때 이 책의 말을 떠올리십시오.', '그곳 사람들을 대할 때 이 책의 말을 떠올리라고 했었지'],
      ['순례자들이 찾는 곳이 적혀 있군요. 성지로 가는 길에는 늘 사람과 물이 있기 마련입니다.', '순례자의 길을 따라가 보자고 했었지'],
      ['기적 이야기는 가려 들어야 합니다. 그래도 사람들이 무엇을 거룩하게 여기는지는 이 책이 잘 알려 주지요.', '사람들이 무엇을 거룩하게 여기는지 보라고 했었지']
    ],
    med: [
      ['약초 이야기가 많군요. 괴혈병에 듣는 것이 있는지 따로 적어 두겠습니다.', '괴혈병에 듣는 약초를 적어 두겠다고 했었지'],
      ['이 처방은 위험합니다. 양을 잘못 쓰면 약이 독이 되지요.', '처방의 양을 조심하라고 했었지']
    ],
    acct: [
      ['{D} 한 짐이면 값이 얼마나 나갈까요? 이 책에 적힌 게 사실이라면 큰 장사가 됩니다.', '{D:이/가} 큰 장사가 될 거라고 했었지', ['trade']],
      ['상인이라면 이 책의 시장 이야기부터 읽습니다. 무엇이 어디서 싸고 어디서 비싼지 다 들어 있지요.', '시장 이야기부터 읽으라고 했었지'],
      ['{R}의 물건값을 적어 둔 대목이 있군요. 오래된 값이지만, 무엇이 귀했는지는 지금도 크게 다르지 않을 겁니다.', '{R}에서 무엇이 귀했는지 눈여겨보라고 했었지', ['trade']]
    ],
    craft: [
      ['{D}의 솜씨를 적은 대목이 있군요. 진품이라면 한 번 손으로 만져 보고 싶습니다.', '{D}의 솜씨를 직접 보고 싶다고 했었지', ['treasure']],
      ['금은 세공 이야기가 나오면 저는 먼저 의심부터 합니다. 소문 속 보물은 늘 실물보다 크지요.', '소문 속 보물은 늘 실물보다 크다고 했었지']
    ],
    speech: [
      ['그곳 사람들의 인사와 예법이 적혀 있군요. 말 한마디로 싸움을 피할 수 있다면 이보다 값진 대목은 없지요.', '그곳 사람들의 예법을 익혀 두자고 했었지'],
      ['{D} 이야기를 보니, 그 사람들과는 서두르지 말고 선물부터 건네는 게 좋겠습니다.', '{D:과/와}는 선물부터 건네라고 했었지', ['people']]
    ],
    lang: [
      ['이건 제 고향 말로 쓴 책입니다. 옮긴 글로는 이 맛이 안 나지요. 어려운 대목은 제가 풀어 드리겠습니다.', '{L}로 된 어려운 대목을 풀어 주었었지'],
      ['{L}로 쓴 책을 여기서 보다니 반갑군요. 말투가 아주 옛것이라 요즘 사람들은 잘 못 읽습니다.', '옛 {L} 말투를 풀어 주었었지']
    ]
  };
  var OPEN = ['{T:을/를} 덮었다. 다들 어떻게 읽었나?', '{T}… 함께 읽어 보니 어떤가?', '{T}, 자네들 생각은 어떤가?'];
  var CLOSE = ['좋아, {M}의 말을 새겨 두지.', '다들 고맙네. 다음 항해 때 이 이야기를 떠올리자.', '과연… 책 한 권에 바다 하나가 들어 있군.'];
  function fmt(t, v) {
    return t.replace(/\{(\w)(?::([^}]+))?\}/g, function (_, k, j) { var x = v[k] != null ? String(v[k]) : ''; return j ? x + U.jx(x, j) : x; });
  }
  function needs(t) { var o = {}; t.replace(/\{(\w)/g, function (_, k) { o[k] = 1; }); return o; }

  /** 첫 열람 뒤의 이야기: [[말하는 이, 대사], …]와 기록 */
  LB.talk = function (b, got) {
    var s = S(), sp = LB.speakers(b), lines = [], log = { w: [], g: {} };
    // 이야기에 쓸 발견물: 방금 얻은 단서가 먼저, 없으면 이미 아는 것 (아직 모르는 땅의 이름은 흘리지 않는다)
    var ds = got.slice();
    b.discs.forEach(function (id) { var d = G.DISC[id]; if (d && ds.indexOf(d) < 0 && (G.Disc.hasHint(id) || G.Disc.foundByMe(id))) ds.push(d); });
    var rng = U.makeRng(U.strHash(b.id + ':' + s.day));
    var usedT = {}, usedD = [];
    sp.forEach(function (x, i) {
      var line = null, gist = null;
      if (x.r.k === 'rel') { line = x.r.rel[0]; gist = x.r.rel[1]; }
      else {
        // 대사마다 입에 올려도 되는 갈래의 발견물만 쓴다 (측량사는 지리, 학자는 유적, 과학자는 생물…)
        var k = x.r.k, opts = [];
        POOL[k].forEach(function (p, pi) {
          var n = needs(p[0] + p[1]), d = null;
          if (n.D || n.R) {
            var fit = ds.filter(function (q) { return (p[2] || []).indexOf(q.cat) >= 0 && (!n.R || (q.reg != null && G.REGIONS[q.reg])); });
            d = fit.filter(function (q) { return usedD.indexOf(q) < 0; })[0] || fit[0] || null;
            if (!d) return;
          }
          opts.push({ p: p, pi: pi, d: d });
        });
        var fresh = opts.filter(function (o) { return !usedT[k + o.pi]; });
        if (fresh.length) opts = fresh;
        if (!opts.length) return;
        // 발견물을 입에 올리는 대사를 조금 더 자주
        var wsum = 0; opts.forEach(function (o) { o.w = o.d ? 1.6 : 1; wsum += o.w; });
        var r0 = rng() * wsum, o = opts[opts.length - 1];
        for (var oi = 0; oi < opts.length; oi++) { r0 -= opts[oi].w; if (r0 <= 0) { o = opts[oi]; break; } }
        usedT[k + o.pi] = 1; if (o.d) usedD.push(o.d);
        var p = o.p, d = o.d;
        var v = { T: b.name, A: b.authorShort || b.author || '지은이', L: langNm(b), D: d ? d.name : null, R: d && d.reg != null ? G.Disc.regName(d, true) : null };   // 말 속의 고장 이름: 「조선의 해안선」
        line = fmt(p[0], v); gist = fmt(p[1], v);
      }
      lines.push([mateSpk(x.id), line]);
      log.w.push(x.id); log.g[x.id] = gist;
    });
    var me = meSpk();
    if (lines.length) {
      lines.unshift([me, fmt(OPEN[Math.floor(rng() * OPEN.length)], { T: b.name })]);
      lines.push([me, fmt(CLOSE[Math.floor(rng() * CLOSE.length)], { M: short(log.w[0]) })]);
    } else if (s.mates.length) {
      lines.push([me, '동료들에게 물어보았지만 이 책에 밝은 이는 없군. 이런 방면에 밝은 사람을 찾아봐야겠어.']);
    } else {
      lines.push([me, fmt('{T:을/를} 혼자 읽었다. 이런 책을 함께 풀어 볼 동료가 있으면 좋을 텐데.', { T: b.name })]);
    }
    return { lines: lines, log: log };
  };
  function whenOf(L) { return L.y + '년 ' + L.m + '월'; }
  function recallShort(b) {
    var L = S().bookLog && S().bookLog[b.id];
    if (!L) return '줄거리는 대강 기억난다';
    return whenOf(L) + (L.w.length ? ', ' + joinNames(L.w) + U.jx(joinNames(L.w), '과/와') + ' 함께' : ', 혼자') + ' 읽었다';
  }
  /** 다시 읽을 때 제독이 떠올리는 말 */
  LB.recall = function (b) {
    var L = S().bookLog && S().bookLog[b.id];
    if (!L) return b.name + '… 전에 읽은 책이다. 줄거리는 대강 기억난다.';
    if (!L.w.length) return whenOf(L) + '에 혼자 읽은 책이다. 줄거리는 대강 기억난다.';
    var who = joinNames(L.w), first = L.w[0], nm = short(first), gist = L.g && L.g[first];
    var txt = whenOf(L) + '에 ' + who + U.jx(who, '과/와') + ' 함께 읽은 책이다.' + (gist ? ' ' + nm + U.jx(nm, '이/가') + ' ' + gist + '.' : '');
    var gone = L.w.filter(function (id) { return !inFleet(id); });
    if (gone.length) txt += ' ' + joinNames(gone) + '도 이제는 곁에 없구나.';
    return txt;
  };

  // ---------------------------------------------------------------- 읽기
  // 초독 뒤에 합류한 당사자도 한 번은 자기 이야기를 한다. 첫 독서의 날짜와 동행 기록은 보존한다.
  async function reread(b, extra) {
    var s = S(), related = G.BOOK_REL[b.id], log = s.bookLog && s.bookLog[b.id];
    await UI.say(LB.recall(b) + (extra || ''), meSpk());
    if (!related || S() !== s) return;
    var id = Object.keys(related).find(function (who) {
      return s.mates.some(function (m) { return m.id === who && G.MATE[who] && !(R.mateHidden && R.mateHidden(m)); });
    });
    if (!id || (log && log.w.indexOf(id) >= 0)) return;
    var flag = 'reread_' + b.id + '_' + id;
    if (s.flags[flag]) return;
    s.flags[flag] = 1;
    await UI.say(related[id][0], mateSpk(id));
  }
  /** 읽어 낸 대목에서 단서를 얻는다 */
  function readOnce(b) {
    var s = S();
    var r = LB.readable(b), got = [];
    var more = [];
    r.part.forEach(function (id) { if (G.Disc.addHint(id, 'book:' + b.id)) got.push(G.DISC[id]); else if (G.Disc.lastMore === id) more.push(G.DISC[id]); });
    var later = r.part.filter(function (id) { return !G.Disc.hasHint(id) && !G.Disc.foundByMe(id) && !G.Disc.available(G.DISC[id]); }).length;
    var known = r.part.filter(function (id) { return got.indexOf(G.DISC[id]) < 0 && more.indexOf(G.DISC[id]) < 0 && (G.Disc.hasHint(id) || G.Disc.foundByMe(id)); }).length;
    if (!s.flags['read_' + b.id] && G.Growth) G.Growth.add('int', 12, '독서 — 「' + b.title + '」');   // 처음 읽는 책: 지력 경험
    s.flags['read_' + b.id] = 1;
    return { got: got, more: more, later: later, known: known, missed: r.all.length - r.part.length, talk: lv0(b) ? r.talk : [], hidden: r.hidden || 0 };
  }
  function metaLine(b) {
    var lb = R.langBest(b.lang), lang = b.originalLang ? b.originalLang + ' · ' + langNm(b) : langNm(b);
    var bits = [lang + ' ' + C.langPips(lb.lv) + (lb.who ? ' (' + lb.who + ')' : '')];
    bits.push(b.y > 1480 ? b.y + '년 무렵' + (G.bookEarly && G.bookEarly(b) && S().date.y < b.y ? ' (초고 필사본)' : '') : '옛 책');
    if (b.sk) bits.push(G.SKILL_BY_ID[b.sk].name + ' ' + (b.lv || 1));
    return bits.join(' · ');
  }
  /** 펼친 책: 왼쪽 쪽 = 제목·지은이, 오른쪽 쪽 = 내용, 아래 = 얻은 단서 */
  function openBook(b, res, note) {
    var gain = '';
    if (res) {
      var notes = [];
      if (res.known) notes.push('이미 아는 이야기 ' + res.known + '곳');
      if (res.missed) notes.push(langNm(b) + '가 서툴러 놓친 대목 ' + res.missed + '곳');
      if (res.later) notes.push('먼 나라 이야기라 아직 알아듣기 어려운 대목 ' + res.later + '곳');
      if (res.hidden) notes.push('앞 대목의 곳을 찾아야 읽히는 대목 ' + res.hidden + '곳');
      if (res.talk && res.talk.length) notes.push('사람들 입으로 전하는 이야기 ' + res.talk.length + '곳(' + res.talk.slice(0, 3).map(function (id) { return G.DISC[id].name; }).join('·') + (res.talk.length > 3 ? ' …' : '') + ') — ' + talkWhere(res.talk) + '에게 물어보자');
      var mo = res.more || [];
      gain = '<div class="bgain parch">' + (res.got.length ?
        '<div class="gh">' + (res.head || '이 책에서 얻은 단서') + '</div>' + res.got.map(function (d) { return '<div class="hint-item"><div class="nm">' + U.esc(d.name) + ' <span class="tag">' + G.DISC_CATS[d.cat] + '</span></div><div class="tx">' + U.esc(G.Disc.hintText(d)) + '</div></div>'; }).join('') :
        mo.length ? '' : '<div class="gh">' + (res.empty || '새로 알게 된 것은 없었다.') + '</div>') +
        (res.found && res.found.length ? '<div class="gh">이 책에 적힌 곳 가운데 이미 찾은 곳</div><div class="muted gn">' + res.found.map(function (d) { return U.esc(d.name); }).join(' · ') + '</div>' : '') +
        (mo.length ? '<div class="gh">들은 이야기와 맞아떨어진 대목 — 단서가 겹쳐 찾기가 쉬워졌다</div>' + mo.map(function (d) { return '<div class="hint-item"><div class="nm">' + U.esc(d.name) + ' <span class="tag">단서 ' + G.Disc.hintLv(d.id) + '겹</span></div><div class="tx">' + U.esc(G.Disc.hintText(d)) + '</div></div>'; }).join('') : '') +
        (notes.length ? '<div class="muted gn">' + notes.join(' · ') + '</div>' : '') + '</div>';
    }
    var html = '<div class="obook">' +
      '<div class="pg l"><div class="orn">✦ ✦ ✦</div><div class="bt">' + U.esc(b.name) + '</div><div class="ba">' + U.esc(b.author || '지은이 모름') + ' 지음</div>' +
      '<div class="bm">' + metaLine(b) + '</div><div class="orn low">✦</div></div>' +
      '<div class="pg r"><div class="tx">' + U.esc(b.text || b.title) + '</div></div></div>' + gain +
      (note ? '<div class="bnote">' + note + '</div>' : '');
    return UI.window({ title: b.title, icon: 'book', width: 1000, parch: false, html: html, buttons: [{ label: '책을 덮는다', value: 1, cls: 'navy' }] }).result;
  }
  /** 빨간 책: 표지만 보고 까닭을 듣는다 */
  function lockedBook(b, st) {
    var era = st.why === 'era';
    var html = '<div class="bshut"><div class="spine lock"></div><div><div class="bt">' + U.esc(b.name) + '</div><div class="ba">' + U.esc(b.author || '지은이 모름') + (era ? '' : ' 지음') + '</div>' +
      '<div class="bm">' + metaLine(b) + '</div><div class="why">' + U.esc(st.text) + '</div></div></div>';
    return UI.window({ title: era ? '아직 때가 이르다' : '지금은 읽을 수 없다', icon: 'book', width: 700, clickAny: true, html: html, buttons: [{ label: '책장에 도로 꽂는다', value: 1 }] }).result;
  }
  /** 서가에서 책 한 권을 골랐을 때 */
  LB.pick = async function (c, b) {
    if (b.jv) { G.CityWork.spend(G.CityWork.book(b)); await G.LogBooks.read(b.vol); return; }   // 모항 도서관의 항해일지
    var s = S(), st = LB.shelfState(b);
    if (G.Audio) G.Audio.sfx('page');
    if (st.kind === 'lock') { await lockedBook(b, st); return; }
    var hours = G.CityWork.spend(G.CityWork.book(b, st.kind === 'read'));
    if (st.kind === 'read') {
      await openBook(b, null, '다시 읽는 데 ' + hours + '시간이 걸렸다.');
      await reread(b);
      return;
    }
    var first = !st.read;
    var res = readOnce(b);
    await openBook(b, res, '읽는 데 ' + hours + '시간이 걸렸다.');
    // 이야기하는 동안 무슨 책에서 무엇을 읽었는지 위에 붙여 둔다
    var unpin = UI.pin('<div class="pn-t">' + G.icon('book') + ' 읽은 책 — <b>' + U.esc(b.title) + '</b> <span class="muted">(' + U.esc(b.author || '') + ')</span></div>' +
      (res.got.length ? '<div class="pn-g">얻은 단서: ' + res.got.map(function (d) { return '<b>' + U.esc(d.name) + '</b>'; }).join(' · ') + '</div>' : res.more.length ? '' : '<div class="pn-g muted">새로 알게 된 단서는 없었다' + (res.known ? ' (이미 아는 이야기 ' + res.known + '곳)' : '') + '</div>') +
      (res.more.length ? '<div class="pn-g">겹친 단서: ' + res.more.map(function (d) { return '<b>' + U.esc(d.name) + '</b> (' + G.Disc.hintLv(d.id) + '겹)'; }).join(' · ') + '</div>' : ''));
    try {
      if (first) {
        var t = LB.talk(b, res.got);
        s.bookLog = s.bookLog || {};
        s.bookLog[b.id] = { y: s.date.y, m: s.date.m, w: t.log.w, g: t.log.g };
        await UI.talk(t.lines);
      } else {
        await reread(b, res.got.length ? ' 그때는 몰랐던 대목이 이제는 눈에 들어온다.' : '');
      }
    } finally { unpin(); }
  };

  // ---------------------------------------------------------------- 자택 서고의 필사본 (js/systems/logbooks.js — 2026-10-26)
  /** 이 책에서 얻어 아직 풀지 못한 단서(hints)와, 이 책에 적힌 곳 가운데 이미 찾은 곳(found) — 둘 다 발견물 정의 */
  LB.fromBook = function (b) {
    var s = S(), src = 'book:' + b.id, hints = [], found = [];
    (b.discs || []).forEach(function (id) {
      var d = G.DISC[id]; if (!d) return;
      if (G.Disc.foundByMe(id)) { if (G.Disc.clueOk(d, 'book')) found.push(d); return; }
      if (!G.Disc.hasHint(id)) return;
      var h = s.hints[id];
      if (h.src === src || (h.more || []).some(function (x) { return x && x.src === src; })) hints.push(d);
    });
    return { hints: hints, found: found };
  };
  /** 집에서 필사본을 펼친다. 새 단서는 얻지 않는다 — 이 책에서 얻은 단서와 찾은 곳을 다시 본다 */
  LB.homeRead = async function (b) {
    if (!b) return;
    G.CityWork.spend('skim');
    var fb = LB.fromBook(b), st = LB.shelfState(b);
    if (G.Audio) G.Audio.sfx('page');
    var fresh = st && (st.kind === 'again' || st.kind === 'open') && st.t && st.t.fresh > 0;
    await openBook(b, { got: fb.hints, found: fb.found, more: [], head: '이 책에서 얻은 단서 — 아직 찾지 못한 곳',
      empty: fb.found.length ? '이 책에서 얻은 단서는 모두 풀었다.' : '이 책에서 얻은 단서는 없었다.' },
      '자택 서고에서 필사본을 다시 펼쳤다.' + (fresh ? '<br>이제는 새로 알아들을 대목이 있을 것 같다 — 도서관에서 다시 읽어 보자.' : ''));
    await reread(b);
  };

  // ---------------------------------------------------------------- 서가 화면
  var FILL = ['#70462f', '#35563b', '#875536', '#496044', '#593725', '#2c4935', '#684b31', '#4b3c31'];
  var BINDINGS = ['royal', 'atlas', 'scriptorium', 'marble', 'clasp'];
  function binding(i) { return BINDINGS[i % BINDINGS.length]; }

  /** 도서관과 자택 서고가 같은 책등을 쓰고, 책마다 제본 모양을 차례로 섞는다. */
  LB.bookSpine = function (cls, i, w, h, label, color) {
    return '<div class="bk real ' + cls + '" data-i="' + i + '" data-binding="' + binding(i) +
      '" style="width:' + w + 'px;height:' + h + 'px' + (color ? ';--c:' + color : '') + '">' +
      '<i class="lab">' + (label ? '<em>' + U.esc(label) + '</em>' : '') + '</i><i class="rib"></i></div>';
  };
  /** 책장 세 칸에 책등을 늘어놓는다 (도시마다 늘 같은 모양) */
  function layout(c, books) {
    var rng = U.makeRng(U.strHash('shelf:' + c.id)), ROWS = 3, W = 1120, GAP = 2;
    var rows = [[], [], []];
    books.slice().sort(function (a, b) { return a.lang - b.lang || (a.y || 0) - (b.y || 0); }).forEach(function (b, i) { rows[i % ROWS].push(b); });
    return rows.map(function (rb) {
      var items = [], used = 0, per = Math.max(1, Math.floor((26 - rb.length) / (rb.length + 1)));
      function filler() { var w = 18 + Math.floor(rng() * 20); items.push({ w: w, h: 108 + Math.floor(rng() * 42), c: FILL[Math.floor(rng() * FILL.length)], band: rng() < 0.6 }); used += w + GAP; }
      rb.forEach(function (b) {
        var n = 1 + Math.floor(rng() * per * 1.6);
        for (var i = 0; i < n; i++) filler();
        var w = 34 + Math.floor(rng() * 10);
        items.push({ w: w, h: 128 + Math.floor(rng() * 22), b: b }); used += w + GAP;
      });
      // 넘치면 뒤쪽 채움 책부터 뺀다
      for (var k = items.length - 1; used > W && k >= 0; k--) if (!items[k].b) { used -= items[k].w + GAP; items.splice(k, 1); }
      // 남으면 눕혀 쌓은 책 한 무더기와 채움 책
      if (W - used > 130 && rng() < 0.6) { items.push({ stack: 2 + Math.floor(rng() * 3), w: 100 }); used += 100 + GAP; }
      while (W - used > 20) { var w2 = Math.min(W - used - GAP, 18 + Math.floor(rng() * 20)); if (w2 < 14) break; items.push({ w: w2, h: 108 + Math.floor(rng() * 42), c: FILL[Math.floor(rng() * FILL.length)], band: rng() < 0.6 }); used += w2 + GAP; }
      return items;
    });
  }
  function spineHtml(it, idx) {
    if (it.stack) {
      var h = '';
      for (var i = 0; i < it.stack; i++) h += '<i style="width:' + (86 + (i * 7) % 16) + 'px;--c:' + FILL[(idx + i * 3) % FILL.length] + '"></i>';
      return '<div class="bstack">' + h + '</div>';
    }
    if (!it.b) return '<div class="bk fill' + (it.band ? ' band' : '') + '" style="width:' + it.w + 'px;height:' + it.h + 'px;--c:' + it.c + '"></div>';
    return LB.bookSpine('', idx, it.w, it.h);
  }
  function posIn(e, root) { var x = 0, y = 0; while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return [x, y]; }
  LB.shelf = async function (c, place) {
    var jv = G.LogBooks ? G.LogBooks.forLibrary(c) : [];   // 모항이면 제독의 항해일지(40년마다 한 권)가 맨 앞에 (2026-10-24)
    var books = jv.concat(LB.shelfBooks(c));
    if (!books.length) { await C.say(C.npc('librarian', '사서'), '안됐습니다만, 읽으실 만한 책이 없습니다.'); return; }
    var rows = layout(c, books), reals = [];
    var html = '<div class="bshelf-head">' + (jv.length ? '<span class="lg"><i class="bk jv"></i>항해일지</span>' : '') + '<span class="lg"><i class="bk read"></i>읽은 책</span><span class="lg"><i class="bk open"></i>읽을 수 있는 책</span><span class="lg"><i class="bk lock"></i>아직 읽을 수 없는 책</span>' +
      '<span class="cnt"></span></div><div class="bcase">';
    rows.forEach(function (items, ri) {
      html += '<div class="brow"><div class="bline">';
      items.forEach(function (it) { if (it.b) { it.row = ri; reals.push(it); } html += spineHtml(it, it.b ? reals.length - 1 : ri * 5 + items.indexOf(it)); });
      html += '</div><div class="bplank"></div></div>';
    });
    html += '<div class="btag hidden"></div></div><div class="bplate"></div>';
    var busy = false, focus = -1, hover = -1, api;
    function el(i) { return api.content.querySelector('.bk.real[data-i="' + i + '"]'); }
    function refresh() {
      var nOpen = 0;
      reals.forEach(function (it, i) {
        var st = LB.shelfState(it.b), e = el(i); it.st = st;
        e.className = 'bk real ' + (st.kind === 'again' ? 'open again' : st.kind) + (i === focus ? ' focus' : '');
        if (st.kind === 'open' || st.kind === 'again') nOpen++;
      });
      api.content.querySelector('.cnt').textContent = '서가의 책 ' + reals.length + '권 · 지금 읽을 수 있는 책 ' + nOpen + '권 · 권당 1∼3시간';
      plate(hover >= 0 ? hover : focus);
    }
    function plate(i) {
      var p = api.content.querySelector('.bplate'), tag = api.content.querySelector('.btag');
      if (i < 0 || !reals[i]) { p.textContent = ''; tag.classList.add('hidden'); return; }
      var it = reals[i], b = it.b, st = it.st || LB.shelfState(b), e = el(i);
      tag.innerHTML = '<b>' + U.esc(b.name) + '</b><span>' + U.esc(b.author || '지은이 모름') + '</span>';
      tag.className = 'btag ' + (st.kind === 'again' ? 'open' : st.kind);
      var cs = api.content.querySelector('.bcase'), q = posIn(e, cs), x = q[0] + e.offsetWidth / 2, y = q[1] - 18;
      tag.style.left = '0px'; tag.style.top = y + 'px';
      var tw = tag.offsetWidth, cw = cs.offsetWidth;
      tag.style.left = U.clamp(x - tw / 2, 6, cw - tw - 6) + 'px';
      p.innerHTML = '<span class="pk ' + (st.kind === 'again' ? 'open' : st.kind) + '"></span><b>' + U.esc(b.title) + '</b><span class="muted"> · ' + (b.jv ? '제독의 기록' : langNm(b)) + '</span><br><span class="st">' + U.esc(st.text) + (st.kind === 'lock' ? '' : ' · ' + G.CityWork.cost(G.CityWork.book(b, st.kind === 'read'))) + '</span>';
    }
    async function choose(i) {
      if (busy || !reals[i]) return;
      busy = true; focus = i;
      try { await LB.pick(c, reals[i].b); } catch (e) { console.error(e); }
      busy = false; hover = -1;
      if (G.CityWork.tired() || G.Game.timeStopped()) { api.close(); return; }
      if (api.content.isConnected) refresh();
    }
    function move(dx, dy) {
      if (!reals.length) return;
      if (focus < 0) focus = 0;
      else if (dx) focus = U.clamp(focus + dx, 0, reals.length - 1);
      else {
        var cur = reals[focus], row = cur.row + dy, x0 = el(focus).offsetLeft, best = -1, bd = 1e9;
        reals.forEach(function (it, i) { if (it.row !== row) return; var d = Math.abs(el(i).offsetLeft - x0); if (d < bd) { bd = d; best = i; } });
        if (best >= 0) focus = best;
      }
      hover = -1; refresh();
    }
    // reals는 줄 순서(위 칸 왼쪽부터)로 쌓였고 data-i도 같은 순서다 — 방향키 ←→는 이 순서를 따른다
    api = UI.window({ title: c.name + ' ' + (place || '도서관') + ' — 서가', icon: 'book', width: 1240, parch: false, html: '',
      help: '책에 가까이 가면 제목과 지은이가 보입니다. 눌러서 펼쳐 봅니다. (방향키로 고르고 Enter)', onKey: function (e) {
      if (busy) return false;
      if (G.Keys.is(e, 'left')) { move(-1, 0); return true; }
      if (G.Keys.is(e, 'right')) { move(1, 0); return true; }
      if (G.Keys.is(e, 'up')) { move(0, -1); return true; }
      if (G.Keys.is(e, 'down')) { move(0, 1); return true; }
      if ((G.Keys.is(e, 'confirm') || G.Keys.is(e, 'confirmAlt')) && focus >= 0) { choose(focus); return true; }
      return false;
    } });
    api.el.classList.add('shelfwin');
    api.content.innerHTML = html;
    api.content.querySelectorAll('.bk.real').forEach(function (e) {
      var i = +e.getAttribute('data-i');
      e.addEventListener('mouseenter', function () { if (busy) return; hover = i; plate(i); });
      e.addEventListener('mouseleave', function () { if (busy) return; hover = -1; plate(focus); });
      e.addEventListener('click', function () { choose(i); });
    });
    refresh();
    return api.result;
  };
})(window.G = window.G || {});
