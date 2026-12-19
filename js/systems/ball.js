/* 무도회 · 데뷔탕트 (G.Ball) — 자료·대사·조정값: js/data/ball.js (G.BALL_LADIES · G.BALL_LINES · G.BALANCE.ball) — 2026-11-03 사용자 요청
   ■ 언제: 작위를 하나라도 받으면(G.Court.best()) 자택 메뉴에 「무도회를 연다」(gap일에 한 번, 비용은 작위가 높을수록 크다).
     열다섯~열일곱 살 딸이 집에 있으면 「데뷔탕트를 준비한다」 — 딸마다 한 번, 드레스를 골라 그 딸을 위한 무도회를 연다.
     처음 작위를 받고 집에 들르면 집사가, 딸이 데뷔할 나이가 되면 아내가 귀띔한다.
   ■ 무도회 한 번
     ① 손님 아가씨 guests명(데뷔탕트 guestsDebut명)이 온다 — 「미인 갤러리」의 미인들과 합스부르크 대공녀들(시대를 앞당겨 언제든).
     ② (데뷔탕트) 딸이 계단을 내려온다 — 딸의 매력·드레스·아버지와의 사이로 점수. belle 이상이면 「사교계의 꽃」 → 열여덟 살 혼례에서 왕궁의 청혼이 쉬워진다(js/systems/kidwed.js).
     ③ 아가씨 하나가 다가와 제독(남자 제독)이나 다 자란 아들을 꼬신다. 제독은 춤·바다 이야기·정치와 학문·음악 가운데 하나로 다가간다 —
        아가씨마다 좋아하는 것이 있어 그것이면 호감이 크게 오른다. 아들을 소개해 아들 쪽으로 돌릴 수도 있다.
        · 시기: 한 아가씨를 아끼면 그 맞수가 시샘한다(envy). 아내가 있으면 아내도 시샘한다(정 −).
        · 정치: 아끼면 그 아가씨 나라 군주의 신뢰 +, 혼인하면 크게 +, 청혼을 물리치면 −, 혼인하면 맞수의 나라는 −.
     ④ 시샘이 envyScheme 넘게 쌓인 아가씨가 손님 가운데 있으면 일을 꾸민다 — 뒷말·고자질·술잔 엎기·토라짐. 맞받아치거나 달래거나 모른 척한다.
     ⑤ 초대받지 못한 마녀(엉겅퀴 마녀 그리젤다)가 쳐들어온다 (witch · 데뷔탕트 witchDebut · witchSure번 안 오면 반드시) —
        춤을 청하거나, 사과하고 상석을 내주거나, 칼로 맞서 감명을 주면 동료가 되기를 청한다. 위병으로 내쫓으면 망친다.
     ⑥ 호감이 affWed에 이른 아가씨는 청혼한다 — 제독이 혼자면 본처, 아내가 있으면 둘째 부인(그 아가씨 고장에 집), 아들이면 아들의 신부.
        아들의 신부는 집에서 기다리다가 그 아들이 뒤를 이으면 새 제독의 아내가 된다(js/systems/family.js F.succeed).
   ■ 저장: state.ball = { n, last, hinted, witch: {tries, fails, joined}, ladies: {id: {aff, envy, met, tgt: 'p'|'s', wed: 'p'|'s'}} }
           딸 k.debut = {y, belle, score} · k.debutHinted · 아들 k.bride = {id, y}
     옛 저장에는 없다 — 쓸 때 만든다. 아가씨는 G.MAID에도 오른다(아내가 되면 다른 아내와 똑같이 — 술집에는 나오지 않는다).
   ■ 2026-12-13 두 갈래(BL.mode): 유럽식 「무도회」와 동아시아 자택의 「잔치」(js/systems/feast.js · js/data/feast.js).
     잔치는 메뉴가 아니라 사건으로 열린다 — 경사(품계가 오름·회갑)·딸의 계례·오래 잔치를 안 열었을 때, 자택에 들어서면 청지기나 아내가 권한다(BL.homeHint → feastEvent).
     유럽 작위로 받은 저택(js/systems/titlehome.js)에서는 무도회. 저장: state.ball.feastLast · feastRank · feastAsk · hwangap · goblin */
(function (G) {
  'use strict';
  var U = G.U, BL = {};
  G.Ball = BL;
  function S() { return G.Game && G.Game.state; }
  /* 갈래 — 무도회(기본) · 잔치(G.Feast.mode). 공개 진입점(menuItem·debutItem·homeHint·host·debut)이 그 도시에 맞춰 M을 정한다 */
  function ballMode() {
    return { id: 'ball', ladies: G.BALL_LADIES, gents: G.BALL_GENTS || [], lady: G.BALL_LADY, lines: G.BALL_LINES, gentLines: G.BALL_GENT_LINES || {}, approach: G.BALL_APPROACH,
      K: G.BALANCE.ball, steward: '집사', stewardRole: 'official', conservative: false,
      pics: { open: 'events/ball/ball_open', debut: 'events/ball/debut', extra: 'events/ball/witch', proposal: 'events/ball/proposal' },
      W: { event: '무도회', open: '무도회를 연다', debut: '데뷔탕트', debutMenu: '데뷔탕트를 준비한다', debutOf: '의 데뷔탕트', debutDone: '데뷔탕트를 마치고', after: '무도회를 마치고',
        hostLog: '자택에서 무도회를 열었다', debutLog: '의 데뷔탕트 무도회를 열었다', met: '무도회에서 만난', belle: '「사교계의 꽃」 (열여덟 살 혼례에서 왕궁의 청혼이 쉬워진다)',
        dowry: '지참금', wedHome: '혼인했다 — 자택에서 기다린다', extraTitle: '초대받지 못한 손님', proposalOf: '의 청혼',
        confirmGuests: function (m) { return m ? '다른 나라의 공주와 귀족 아가씨들이 옵니다.' : '다른 나라의 왕자와 귀공자들이 옵니다.'; },
        notYet: '지난 무도회의 소문이 아직 가라앉지 않았습니다.', noGold: '{call}, 무도회를 열려면 금화 {cost}닢이 듭니다. 지금은 모자랍니다.',
        debutNoGold: '{call}, 금화 {cost}닢이 모자랍니다 (드레스와 무도회 비용).' },
      lastKey: 'last', hintKey: 'hinted', extra: null };
  }
  var M = null;
  function MM() { return M || (M = ballMode()); }
  /** 이 도시의 자택(저택)에서 여는 갈래 */
  BL.mode = function (c) { var f = G.Feast && G.Feast.mode && G.Feast.mode(c); return f || ballMode(); };
  BL.useMode = function (c) { var mode = BL.mode(c); if (!BL.running) M = mode; return mode; };
  BL.current = MM;
  function K() { return MM().K; }
  function L() { return MM().lines; }
  function UI() { return G.UI; }
  function R() { return G.R; }

  // 아내가 될 수 있도록 G.MAID에 올린다 (그림: portraits/maids/<id> → 없으면 궁정 공주 그림)
  G.BALL_LADIES.forEach(function (l) {
    if (G.MAID && !G.MAID[l.id]) G.MAID[l.id] = { id: l.id, city: l.city, name: l.name, like: 'brave', lady: true, pic: 'portraits/princesses/court_princess_' + l.pic };
  });

  function st() {
    var s = S(), b = s.ball || (s.ball = { n: 0, last: null, ladies: {}, witch: { tries: 0, fails: 0 } });
    b.ladies = b.ladies || {}; b.witch = b.witch || { tries: 0, fails: 0 };
    return b;
  }
  BL.state = st;
  function rec(id) { var b = st(); return b.ladies[id] || (b.ladies[id] = { aff: 0, envy: 0, met: 0 }); }
  BL.rec = rec;

  // ---------------------------------------------------------------- 누가 · 언제
  BL.best = function () { return G.Court && G.Court.best ? G.Court.best() : null; };
  BL.noble = function () { return !!BL.best(); };
  function rankN() { var t = BL.best(); return t ? t.n : 0; }
  BL.cost = function () { var k = K(); return k.cost[0] + k.cost[1] * rankN(); };
  BL.left = function (mode) {
    mode = mode || MM();
    var b = st(), s = S(), last = b[mode.lastKey];
    return last == null ? 0 : Math.max(0, last + mode.K.gap - s.day);
  };
  function callName() {
    var t = BL.best();
    if (MM().id === 'feast' && t) return t.realm && t.realm.kind === 'as' && t.adr ? t.adr : t.call ? t.call + ' 영감' : '영감';   // 잔치: 나리·영감·대감
    return t && t.call ? t.call + '님' : '제독님';
  }
  function male() { return !G.R.heroFemale(); }   // 성별은 R.heroSex 한 곳에서 (뒤를 이은 딸·옛 저장 포함 — js/core/rules.js)
  function single() { var p = S().player; return !p.wife && male(); }
  function playerCanWed() {
    if (male() && MM().conservative) return !S().player.wife;   // 잔치: 양반 댁은 아내 있는 집에 딸을 보내지 않는다
    return male() ? (!S().player.wife || (G.Wives && G.Wives.canMarry())) : !!(G.Husbands && G.Husbands.canMarry());
  }   // 여성 제독: 남편 자리가 남았나 (js/systems/husbands.js)
  function GL() { return MM().gentLines || {}; }   // 귀공자에게 쓰는 공용 대사 (js/data/ballgents.js)
  function age(k) { return G.Family.kidAge(k); }
  /** 꼬실 수 있는 아들: 다 자랐고, 신부가 없다 */
  BL.sons = function () {
    var ad = (G.BALANCE.family && G.BALANCE.family.adult) || 16;
    return (S().player.kids || []).filter(function (k) { return k.sex !== 'f' && !k.unnamed && !k.lost && !k.bride && !k.away && age(k) >= ad; })
      .sort(function (a, b) { return age(b) - age(a); });
  };
  /** 데뷔탕트를 치를 딸: 열다섯~열일곱, 자택에 산다, 아직 데뷔하지 않았다 */
  BL.debutKids = function (mode) {
    var a = (mode || MM()).K.debutAge;
    return (S().player.kids || []).filter(function (k) { return k.sex === 'f' && !k.unnamed && !k.lost && !k.married && !k.debut && k.house == null && age(k) >= a[0] && age(k) <= a[1]; });
  };

  // ---------------------------------------------------------------- 말하는 사람
  function fill(t, x) {
    var s = S(), o = { P: s.player.name, call: callName() };
    for (var key in x || {}) o[key] = x[key];
    if (!male()) t = String(t).replace(/아버지/g, '어머니');   // 무도회 글의 「아버지」는 집주인(제독)이다
    return String(t).replace(/\{([A-Za-z]+)\}\{\1([^}A-Za-z][^}]*)\}/g, '{$1$2}')   // 「{name}{name이/가}」로 적힌 줄에서 이름이 두 번 나오던 것 (2026-11-23)
      .replace(/\{([A-Za-z]+)([^}]*)\}/g, function (all, key, pair) {
      if (o[key] == null) return all;
      var w = String(o[key]); return pair ? U.j(w, pair) : w;
    });
  }
  BL.fill = fill;
  function ladySp(l, emo) {
    var A = G.Art, man = l.g === 'm', key = (man ? 'portraits/mates/' : 'portraits/maids/') + l.id, pk = man || !l.pic ? key : 'portraits/princesses/court_princess_' + l.pic;   // 귀공자(여성 제독의 손님)는 동료 그림 자리
    var chain = [key, pk], half = [key + '_half', pk + '_half'];
    if (!man && !l.pic && G.Img.maidPic) { var mp = G.Img.maidPic(l.id, G.CITY_DATA[l.city]); if (mp) { chain.push(mp); half.push(mp + '_half'); } }   // 잔치의 규수: 그 고장 여인 그림 (아내가 되어도 같은 얼굴)
    var sp = { name: l.name, portrait: A.withImg(A.npcSpec('ball:' + l.id, 'noble', l.style, man ? 'm' : 'f'), chain), half: half, lang: 3, special: true, emotion: emo || null };
    var T = G.Scenes.city && G.Scenes.city.B.tavern;
    return T && T.duo ? T.duo(sp, emo || 'warm') : sp;
  }
  BL.ladySp = ladySp;
  var hostCity = null;   // 지금 잔치·무도회를 여는 집의 도시 (작위 저택이면 그 도시)
  function butler() {
    var c = hostCity || G.CITY_DATA[S().player.home] || G.CITY_DATA[0], A = G.Art;
    return { name: MM().steward, portrait: A.withImg(A.npcSpec('ball_butler_' + c.id, MM().stewardRole, G.Img.folkStyle(c), 'm'), []), lang: 3 };
  }
  BL.butler = butler;
  /** 매파 (잔치의 혼담을 넣으러 온 사람) */
  function matchmaker(l) {
    var c = G.CITY_DATA[l.city] || hostCity || G.CITY_DATA[S().player.home];
    return { name: l.far ? (l.house + '에서 온 사람') : '매파 (' + l.house + ')', portrait: G.Art.withImg(G.Art.npcSpec('feast_mae_' + l.id, 'keeper', l.style || G.Img.folkStyle(c), l.far ? 'm' : 'f'), []), lang: 3 };
  }
  function witchSp(emo) {
    var id = G.BALL_WITCH.id;
    return { name: G.MATE[id].name, portrait: G.Art.mateSpec(id), half: G.Img.chain.mateHalf ? G.Img.chain.mateHalf(id) : null, lang: 3, special: true, emotion: emo || null };
  }
  function kidSp(k) { return G.HomeLife && G.HomeLife.speaker ? G.HomeLife.speaker(k) : { name: k.name }; }
  function wifeSp() { return S().player.wife ? G.Family.wifeSpeaker() : null; }
  function say(t, who, x) { return UI().say(fill(t, x), who || {}); }
  async function sayAll(list, who, x) { list = [].concat(list || []); for (var i = 0; i < list.length; i++) await say(list[i], who, x); }
  function pic(key, title) {
    if (!G.FamEv || !G.FamEv.showPic) return null;
    try { return G.FamEv.showPic(Object.assign({ img: key, title: title, noStand: true }, MM().picFrame)); } catch (e) { return null; }
  }
  async function stopPic(p) { if (p && p.stop) { try { await p.stop(); } catch (e) { /* */ } } }

  // 입장 인사가 끝나면 청지기는 다시 개막 또는 계례 그림 앞에서 다음 손님을 알린다.
  async function guestEntry(l) {
    var state = S(), prefix = MM().pics.guests, key = prefix && prefix + l.id;
    var ev = G.FamEv, saved = null, shot = null;
    try {
      if (key && ev && ev.suspendPic && G.Img.file(key) && await G.Img.load(key)) {
        if (S() !== state) return;
        saved = ev.suspendPic();
        shot = pic(key, l.name);
      }
      if (S() === state) await say(l.lines.entry, ladySp(l));
    } finally {
      await stopPic(shot);
      if (saved) saved.restore();
    }
  }

  // ---------------------------------------------------------------- 정치: 그 나라 군주의 신뢰
  function realmSponsor(realmId) {
    var r = realmId && G.COURT && G.COURT.realms[realmId], id = r && r.sponsors && r.sponsors[0];
    return id && G.SPONSOR && G.SPONSOR[id] || null;
  }
  function trust(realmId, n, out) {
    var sp = realmSponsor(realmId), SP = G.Sponsor; if (!sp || !SP || !SP.rel || !n) return;
    SP.addTrust(SP.rel(sp.id), n);
    if (out) out.push((G.COURT.realms[realmId].name) + ' 군주의 신뢰 ' + (n > 0 ? '+' : '') + n);
  }
  BL.trust = trust;
  function fame(n, out, why) {
    var got = G.Fame.add('so', n);
    if (out && got) out.push((why ? why + ' — ' : '') + '사교 명성 ' + (got > 0 ? '+' : '') + got);
    return got;
  }

  // ---------------------------------------------------------------- 손님
  function free(l) {
    var r = rec(l.id);
    return !r.wed && (!l.prince || (!r.sailed && !S().mates.some(function (m) { return m.id === l.id; })));
  }
  function onGuestList(l) {
    var year = S().date.y, years = l.prince && l.prince.years;
    return (!years || (year >= years[0] && year <= years[1])) && free(l);
  }
  function availablePrinces() {
    return (G.BALL_GENTS || []).filter(function (l) { return l.prince && onGuestList(l); });
  }
  async function invitePrince() {
    var rows = availablePrinces().map(function (l) {
      var key = G.Img.pick(G.Img.chain.mate(l.id));
      return { label: l.short, thumb: key && G.Img.src(key), right: l.house, desc: l.look, value: l.id };
    });
    if (rows.length < 2) return null;
    rows.push({ label: '초대 명단을 집사에게 맡긴다', value: 'auto' });
    return G.BALL_GENT[await UI().choose('어느 왕자에게 초대장을 보낼까요?', rows, { width: 540 })] || null;
  }
  function pickGuests(n, invited) {
    var m = MM(), pool = (male() ? m.ladies : (m.gents || [])).filter(onGuestList), out = [];
    if (m.id === 'feast') {   // 잔치: 그 고장 손님이 먼저, 바다 건너 온 손님은 far 사람까지 (그것도 farChance로)
      var k = K(), far = pool.filter(function (l) { return l.far; }), near = pool.filter(function (l) { return !l.far; });
      far = U.shuffle ? U.shuffle(far) : far;
      var nf = 0; for (var fi = 0; fi < far.length && nf < k.far; fi++) if (U.chance(k.farChance) || rec(far[fi].id).aff > 0) { out.push(far[fi]); nf++; }
      pool = near; n = Math.max(0, n - out.length);
      var got = [];
      while (got.length < n && pool.length) { var j = U.ri(0, pool.length - 1); got.push(pool.splice(j, 1)[0]); }
      return got.concat(out);
    }   // 여성 제독의 무도회에는 귀공자들이 온다 (js/data/ballgents.js)
    if (invited && n > 0 && pool.indexOf(invited) >= 0) out.push(pool.splice(pool.indexOf(invited), 1)[0]);
    while (out.length < n && pool.length) {
      var royals = out.length < K().princes.seats && pool.filter(function (l) { return l.prince; });
      var candidates = royals && royals.length ? royals : pool;
      var tot = 0, w = candidates.map(function (l) { var r = rec(l.id), x = 1 + (r.aff > 0 ? 1.5 : 0) + (r.envy > 0 ? 0.8 : 0); tot += x; return x; });
      var roll = U.rand() * tot, i = 0;
      for (; i < candidates.length - 1; i++) { roll -= w[i]; if (roll <= 0) break; }
      out.push(pool.splice(pool.indexOf(candidates[i]), 1)[0]);
    }
    return out;
  }
  BL.pickGuests = pickGuests;

  /** 메뉴 (자택) */
  BL.menuItem = function (c) {
    if (!BL.noble() || S().regency) return null;
    if (BL.useMode(c).id === 'feast') return null;   // 잔치는 메뉴가 아니라 사건으로 (BL.homeHint → feastEvent)
    var left = BL.left();
    return { label: MM().W.open, icon: 'note', sub: left > 0 ? left + '일 뒤에 다시' : '금화 ' + U.num(BL.cost()) + '닢', dim: left > 0, onClick: function () { return BL.host(c); } };
  };
  BL.debutItem = function (c) {
    if (!BL.noble() || S().regency) return null;
    if (BL.useMode(c).id === 'feast') return null;   // 계례도 사건으로
    var ks = BL.debutKids(); if (!ks.length) return null;
    return { label: MM().W.debutMenu, icon: 'star', sub: ks.map(function (k) { return G.Family.given(k); }).join('·'), onClick: function () { return BL.debut(c); } };
  };

  /** 자택에 들어설 때: 집사·아내의 귀띔 (한 번씩) */
  BL.homeHint = async function (c) {
    var s = S(); if (!BL.noble() || s.regency) return;
    if (BL.useMode(c).id === 'feast') return feastEvent(c);
    var b = st();
    if (!b.hinted && !b.n) { b.hinted = true; await say(L().butlerHint, butler()); return; }
    var k = BL.debutKids().filter(function (x) { return !x.debutHinted; })[0];
    if (k && s.player.wife) { k.debutHinted = true; await say(L().wifeDebutHint, wifeSp(), { d: G.Family.given(k) }); }
  };

  // ---------------------------------------------------------------- 무도회
  /** opts: {debut: 딸, dress: 0~2} — 데뷔탕트는 BL.debut에서 값을 치르고 부른다 */
  BL.host = async function (c, opts) {
    opts = opts || {};
    if (BL.running) return false;
    if (c && !opts.keepMode) BL.useMode(c);
    var s = S(), b = st(), k = K(), Ln = L(), out = [], W = MM().W;
    if (!BL.noble() || BL.running) return false;
    if (!opts.debut && !opts.paid) {
      var left = BL.left();
      if (left > 0) { UI().toast(W.notYet + ' ' + left + '일 뒤에 다시 열 수 있습니다.', 'note', 4200); return false; }
      var cost = BL.cost();
      if (s.player.gold < cost) { await say(W.noGold.replace('{cost}', U.num(cost)), butler()); return false; }
      if (!(await UI().confirm(W.event + U.jx(W.event, '을/를') + ' 엽니다. 금화 ' + U.num(cost) + '닢이 들고 하루가 지납니다.<br><small class="muted">' + W.confirmGuests(male()) + ' ' + (MM().id === 'feast' ? '청하지 않은 손님' : '초대하지 않은 손님') + '이 올지도 모릅니다.</small>', '연다', '그만둔다'))) return false;
      s.player.gold -= cost;
    }
    b.n = (b.n || 0) + 1; b[MM().lastKey] = s.day;
    if (MM().id === 'feast') b.feastRank = Math.max(b.feastRank || 0, rankN());
    BL.running = s; hostCity = c || null;
    var shot = null, player = s.player;
    try {
      var invited = MM().id === 'ball' && !male() ? await invitePrince() : null;
      if (S() !== s || s.player !== player) return true;
      var guests = BL.pickGuests(opts.debut ? k.guestsDebut : k.guests, invited);
      var ctx = { guests: guests, debut: opts.debut || null, dress: opts.dress || 0, out: out, wifeHurt: false, fav: null, score: 0, occasion: opts.occasion || null };
      shot = pic(opts.debut ? MM().pics.debut : MM().pics.open, opts.debut ? G.Family.given(opts.debut) + W.debutOf : W.event);
      var openL = opts.debut ? Ln.openDebut : (opts.occasion && Ln['open_' + opts.occasion]) || Ln.open;
      await sayAll(openL, {}, { d: opts.debut ? G.Family.given(opts.debut) : '', t: (BL.best() || {}).ko || '' });
      for (var i = 0; i < guests.length; i++) {
        var l = guests[i]; rec(l.id).met++;
        if (S() !== s) return true;
        await say(l.far && Ln.heraldFar ? Ln.heraldFar : l.g === 'm' && Ln.heraldM ? Ln.heraldM : Ln.herald, butler(), { house: l.house, name: l.name, title: l.title });
        await guestEntry(l);
      }
      if (opts.debut) await debutScene(ctx);
      await spotlight(ctx);
      await scheme(ctx);
      if (MM().extra) await MM().extra(c, ctx, helpers); else await witch(c, ctx);
      if (ctx.fav && ctx.fav.prince && S() === s && s.player === player) {
        await stopPic(shot); shot = null;
        await princeAffair(ctx.fav, ctx);
      }
      if (S() !== s || s.player !== player) return true;
      await proposal(ctx);
      if (S() !== s) return true;
      await stopPic(shot); shot = null;
      var royalGuest = MM().id === 'ball' && G.RoyalCourtship && await G.RoyalCourtship.ball();   // 잔치에는 왕녀가 오지 않는다
      if (S() !== s) return true;
      await say(Ln.closing, {});
      if (opts.occasion && Ln['close_' + opts.occasion]) await say(Ln['close_' + opts.occasion], {});
      fame(k.fame[0] + k.fame[1] * rankN() + (opts.debut ? 100 : 0) + (opts.occasion === 'hwangap' ? 150 : 0), out, opts.debut ? W.debut : W.event);
      if (s.player.wife && !ctx.wifeHurt) s.player.wifeLove = Math.min(100, (s.player.wifeLove == null ? 70 : s.player.wifeLove) + 3);
      var names = guests.map(function (x) { return x.short; });
      if (royalGuest) names.push(royalGuest.name);
      G.State.log((opts.debut ? G.Family.given(opts.debut) + W.debutLog : opts.logText || (hostCity && hostCity.id !== S().player.home ? hostCity.name + ' 저택에서 ' + W.event + U.jx(W.event, '을/를') + ' 열었다' : W.hostLog)) +
        (names.length ? ' — ' + names.join('·') + U.jx(names[names.length - 1], '이/가') + ' 왔다.' : '.'));
      await UI().fade(function () { G.Game.passDays(1); });
      if (S() !== s) return true;
      if (G.Game.refreshHud) G.Game.refreshHud();
      if (out.length) await UI().alert(out.map(function (x) { return '· ' + U.esc(x); }).join('<br>'), opts.debut ? W.debutDone : W.after);
      return true;
    } finally { await stopPic(shot); if (BL.running === s) BL.running = null; hostCity = null; }
  };

  // ---------------------------------------------------------------- ② 데뷔탕트
  BL.debut = async function (c, only) {
    if (c) BL.useMode(c);
    var s = S(), k = K(), Ln = L(), ks = only ? [only] : BL.debutKids(); if (!ks.length || BL.running) return false;
    var kid = ks[0];
    if (ks.length > 1) {
      var ki = await UI().choose('데뷔탕트를 치를 딸', ks.map(function (x, i) { return { label: G.Family.given(x), right: age(x) + '살', value: i, icon: 'star' }; }), { width: 520 });
      if (ki == null) return false; kid = ks[ki];
    }
    var nm = G.Family.given(kid), base = BL.cost();
    var v = await UI().ask(fill(Ln.dressAsk, { d: nm }), k.dress.map(function (g, i) { return { label: Ln.dressOpts[i], right: '금화 ' + U.num(g + base) + '닢', value: i }; }).concat([{ label: '다음에', value: -1 }]), {});
    if (v == null || v < 0) return false;
    var cost = base + k.dress[v];
    if (s.player.gold < cost) { await say(MM().W.debutNoGold.replace('{cost}', U.num(cost)), butler()); return false; }
    s.player.gold -= cost;
    return BL.host(c, { debut: kid, dress: v, keepMode: true });
  };
  async function debutScene(ctx) {
    var kid = ctx.debut, k = K(), Ln = L(), nm = G.Family.given(kid), x = { d: nm };
    await say(Ln.debutStep, {}, x);
    var kst = kid.st || {}, bond = G.Family.bond(kid), msk = (kid.sk && kid.sk.music) || 0;
    var score = Math.round((kst.cha || 50) * 0.6 + k.dressScore[ctx.dress || 0] + bond * 0.2 + (R().stat('cha') || 50) * 0.1 + msk * 4 + U.ri(-8, 8));
    ctx.score = score;
    var belle = score >= k.belle;
    await sayAll(belle ? Ln.debutBelle : score >= k.belle - 15 ? Ln.debutGood : Ln.debutPlain, {}, x);
    // 시샘하는 아가씨 — 뒷말·고자질을 하는 사람이 먼저
    var jl = ctx.guests.filter(function (l) { return l.scheme === 'gossip' || l.scheme === 'politics'; })[0];
    if (jl && belle && jl.g !== 'm') { await say(Ln.debutEnvy, ladySp(jl, 'angry'), x); rec(jl.id).envy += 1; }
    kid.debut = { y: S().date.y, belle: belle, score: score };
    G.Family.addBond(kid, 5);
    await say(Ln.kidThanks, kidSp(kid));
    ctx.out.push(nm + MM().W.debutOf + ' — ' + (belle ? MM().W.belle : '무사히 마쳤다') + ' · 점수 ' + score + ' · ' + G.R.heroParent() + '와의 사이 +5');
  }

  // ---------------------------------------------------------------- ③ 아가씨가 다가온다
  function sonByName(name) { return BL.sons().filter(function (k) { return k.name === name; })[0] || null; }
  function gainOf(l, ap, who) {
    var a = K().aff, d = MM().approach[ap], stat, skill;
    if (who) { stat = (who.st && who.st[d.stat]) || 50; skill = (who.sk && who.sk[d.skill]) || 0; }
    else { stat = R().stat(d.stat) || 50; skill = R().skill(d.skill) || 0; }
    return Math.max(1, Math.round((a.base + stat * a.stat + skill * a.skill) * (l.like === ap ? a.like : a.other)));
  }
  BL.gainOf = gainOf;
  async function spotlight(ctx) {
    var s = S(), player = s.player, Ln = L(), k = K(), guests = ctx.guests; if (!guests.length) return;
    var sons = male() ? BL.sons() : [], canP = playerCanWed();   // 귀공자는 제독에게만 다가온다
    if (!canP && !sons.length) return;   // 꼬실 사람이 없다 (여자 제독에 다 자란 아들이 없음 · 배우자 자리가 가득)
    // 호감이 쌓인 아가씨가 먼저 다가온다
    var by = guests.slice().sort(function (a, b) { return rec(b.id).aff - rec(a.id).aff; });
    var l = by[0] && rec(by[0].id).aff > 0 && U.chance(0.7) ? by[0] : U.pick(guests);
    if (!male() && guests.length > 1 && guests.some(function (g) { return g.prince; })) {
      var choices = guests.map(function (g) { return { label: g.short, right: g.house, value: g.id }; });
      choices.push({ label: '오늘은 손님들과 두루 인사한다', value: 'back' });
      var id = await UI().ask('누구와 시간을 보내겠습니까?', choices, {});
      if (S() !== s || s.player !== player) return;
      l = guests.find(function (g) { return g.id === id; });
      if (!l) return;
    }
    var r = rec(l.id);
    var son = r.tgt === 's' && r.son ? sonByName(r.son) : null;
    var tgt = r.tgt === 's' && son ? 's' : r.tgt === 'p' && canP ? 'p' : null;
    if (!tgt) { tgt = canP && (!sons.length || single() || U.chance(0.5)) ? 'p' : 's'; son = tgt === 's' ? sons[0] : null; }
    var x = { son: son ? son.name : '', name: l.short };
    await say(tgt === 'p' ? l.lines.flirtP : l.lines.flirtS, ladySp(l, 'warm'), x);
    // 고를 것: 좋아하는 것 + 다른 둘 (섞어서) · 아들 소개 · 물러서기
    var APP = MM().approach, aps = Object.keys(APP), others = U.shuffle ? U.shuffle(aps.filter(function (a) { return a !== l.like; })) : aps.filter(function (a) { return a !== l.like; });
    var shown = [l.like].concat(others.slice(0, 2));
    if (l.prince && shown.indexOf('dance') < 0) shown[shown.length - 1] = 'dance';
    if (U.shuffle) shown = U.shuffle(shown); else shown.sort(function () { return U.rand() - 0.5; });
    var opts = shown.map(function (a) { var d = APP[a]; return { label: tgt === 's' ? son.name + '에게 — ' + d.label : d.label, value: a }; });
    if (tgt === 'p' && sons.length) opts.push({ label: fill(Ln.introduceSon, { son: sons[0].name }), value: 'son' });
    opts.push({ label: Ln.stepBack, value: 'back' });
    var askT = l.g === 'm' && Ln.approachAskM ? Ln.approachAskM : Ln.approachAsk;
    var v = await UI().ask(fill(askT, { name: l.short }), opts, {});
    if (S() !== s) return;
    if (v === 'back' || v == null) { r.aff = Math.max(0, r.aff - 3); await say(l.g === 'm' ? GL().stepBackLine : Ln.stepBackLine, ladySp(l, 'sad')); return; }
    if (v === 'son') {
      tgt = 's'; son = sons[0]; x.son = son.name;
      await say(l.lines.flirtS, ladySp(l, 'warm'), x);
      v = await UI().ask(fill(askT, { name: l.short }), shown.map(function (a) { return { label: son.name + '에게 — ' + APP[a].label, value: a }; }), {});
      if (S() !== s || v == null) return;
    }
    r.tgt = tgt; if (tgt === 's') r.son = son.name; else delete r.son;
    var g = gainOf(l, v, tgt === 's' ? son : null);
    r.aff = Math.min(k.affWed, r.aff + g);
    ctx.fav = l;
    await say(v === l.like ? l.lines.happy : l.lines.cool, ladySp(l, v === l.like ? 'happy' : 'neutral'), x);
    if (v === 'dance' && tgt === 'p' && l.prince && S() === s && s.player === player) await princeWhisper(l, ctx);
    if (S() !== s || s.player !== player) return;
    ctx.out.push(l.short + '의 호감 +' + g + ' (' + r.aff + '/' + k.affWed + (tgt === 's' ? ' · ' + son.name + '에게' : '') + ')' + (v === l.like ? ' — 좋아하는 것을 알아맞혔다' : ''));
    trust(l.realm, k.trust.favor, ctx.out);
    // 시기: 맞수
    var rv = l.rival && MM().lady[l.rival];
    if (rv && free(rv)) {
      rec(rv.id).envy += 1;
      if (guests.indexOf(rv) >= 0) await say(rv.lines.envy, ladySp(rv, 'angry'), { name: rv.short, fav: l.short });
      ctx.out.push(rv.short + '의 시샘 +1 (맞수 ' + l.short + U.jx(l.short, '을/를') + ' 아꼈다)');
    }
    // 시기: 아내
    if (tgt === 'p' && s.player.wife && g >= 10) {
      var w = wifeSp(); ctx.wifeHurt = true;
      s.player.wifeLove = Math.max(0, (s.player.wifeLove == null ? 70 : s.player.wifeLove) - k.wifeJealous);
      if (w) await sayAll(L().wifeJealous, w);
      ctx.out.push('아내가 시샘했다 — 아내의 정 −' + k.wifeJealous);
    }
  }

  async function princeWhisper(l, ctx) {
    var story = (G.BALL_PRINCE_STORIES || {})[l.id];
    if (!story || ctx.whisper === l.id) return;
    var s = S(), p = s.player;
    ctx.whisper = l.id;
    var saved = G.FamEv && G.FamEv.suspendPic ? G.FamEv.suspendPic() : null, shot = null;
    try {
      shot = pic('events/ball/princes/dance_whisper', '춤추며 건넨 말');
      await say('악단이 박자를 높이자, 그는 춤의 걸음을 이어 가며 제독의 귓가에 몸을 기울인다.');
      if (S() === s && s.player === p) await say(story.whisper, ladySp(l, 'warm'));
    } finally {
      await stopPic(shot);
      if (saved && S() === s && s.player === p) saved.restore();
    }
  }

  // 무도회가 끝나고 남은 편지는 제독에게 귀속한다. 다음 출항 때 왕자가 배에 숨어든다.
  function princeTies(p) { return p.ballPrinceTies || (p.ballPrinceTies = {}); }
  async function princeAffair(l, ctx) {
    var s = S(), p = s.player, r = rec(l.id), k = K().princes;
    if (male() || !free(l) || p.ballPrincePassage || r.aff < k.affairAff) return;
    await say('악단이 악기를 내려놓자 집사가 다가왔다. 「아직 대문을 나서지 않은 왕자가 있습니다. 두 분을 지켜보던 손님들도 남았고요.」', butler());
    await say(l.prince.letter, ladySp(l, 'warm'));
    var v = await UI().ask(l.short + '에게 어떻게 답할까요?', [
      { label: '손님들 앞에서 마지막 춤을 청한다 <small>염문 · 사교 명성 −' + k.gossip + '</small>', value: 'public' },
      { label: '둘만 아는 연서를 건넨다', value: 'private' },
      { label: '오늘 밤의 추억으로 남긴다', value: 'back' }
    ], ladySp(l, 'warm'));
    if (S() !== s || s.player !== p || (v !== 'public' && v !== 'private')) return;
    p.ballPrincePassage = l.id;
    princeTies(p)[l.id] = { stage: 'letter', approach: v };
    if (v === 'public') {
      fame(-k.gossip, ctx.out, '왕자와의 염문');
      await say('멈추었던 악단이 다시 연주한다. 왕자의 손을 잡고 홀을 가로지르자, 왕실 사절들이 낮은 목소리로 두 사람의 이름을 주고받는다.', {});
      if (S() === s && s.player === p) await princeWhisper(l, ctx);
      if (S() !== s || s.player !== p) return;
      G.State.log(l.short + U.jx(l.short, '과/와') + ' 마지막 춤을 췄다. 왕자와 제독의 염문이 궁정에 퍼졌다.');
    } else {
      G.State.log(l.short + '에게 둘만 아는 연서를 보냈다.');
    }
    ctx.out.push(l.short + '에게 마음을 전했다. 다음 출항 때 다시 만날 수 있다.');
  }
  BL.princePending = function () {
    var s = S();
    return !!(s && !male() && s.player.ballPrincePassage && s.loc.mode === 'sea');
  };
  BL.princeAboard = async function () {
    if (!BL.princePending()) return false;
    var s = S(), p = s.player, id = p.ballPrincePassage, l = G.BALL_GENT[id], k = K().princes;
    if (!l || !l.prince || s.date.y > l.prince.died || !free(l)) {
      delete p.ballPrincePassage;
      if (p.ballPrinceTies && p.ballPrinceTies[id] && p.ballPrinceTies[id].stage === 'letter') delete p.ballPrinceTies[id];
      return false;
    }
    var who = ladySp(l, 'warm');
    who.cancel = false;
    await say(l.prince.reveal, {});
    await say('그대가 남긴 답을 읽고 짐꾼들 틈에 섞였소. 내 맘대로 이름을 올릴 수는 없으니, 이제 그대가 정해 주시오.', who);
    var v = await UI().ask(l.short + U.jx(l.short, '을/를') + ' 어떻게 할까요?', [
      { label: '함대의 동료로 받아들인다', value: 'join' },
      { label: '다음 항구에서 돌아가게 한다', value: 'leave' }
    ], who);
    if (S() !== s || s.player !== p || s.loc.mode !== 'sea' || p.ballPrincePassage !== id) return false;
    if (v !== 'join' && v !== 'leave') return false;
    delete p.ballPrincePassage;
    if (v === 'leave') {
      if (p.ballPrinceTies) delete p.ballPrinceTies[id];
      G.State.log(l.short + U.jx(l.short, '을/를') + ' 다음 항구에서 왕실로 돌려보내기로 했다.');
      await say('뜻은 알겠소. 다음 항구에서 내리겠소. 그대의 항해가 평안하기를.', who);
      return true;
    }
    var r = rec(id);
    r.sailed = true;
    var ties = princeTies(p), tie = ties[id] || (ties[id] = {});
    tie.stage = 'aboard';
    G.State.recruitMate(s, { id: id, role: 'none', joined: U.dateNum(s.date), loyal: k.loyal, aff: k.aboardAff, from: s.loc.from }, 'event');
    G.State.log(l.short + U.jx(l.short, '이/가') + ' 왕실 몰래 배에 올라 함께 항해하게 되었다.');
    await say(l.prince.work, who);
    UI().toast(l.short + ' 합류 · 다른 항구에 닿으면 둘만의 이야기가 이어진다', 'heart', 5000);
    return true;
  };

  // 다른 항구에 배를 댄 뒤 비밀 승선과 무도회에서 남은 마음을 한 사람씩 이야기한다.
  var princeAtPort = null;
  BL.princePort = async function (c) {
    var s = S(), stories = G.BALL_PRINCE_STORIES;
    if (!s || !stories || male() || !c.port || s.loc.mode !== 'city' || s.loc.city !== c.id || s.loc.via === 'land') return false;
    var p = s.player;
    if (princeAtPort === p) return false;
    var ties = p.ballPrinceTies || {}, husbands = G.Husbands ? G.Husbands.ids() : [];
    var m = s.mates.find(function (row) {
      if (!stories[row.id]) return false;
      var r = ties[row.id], old = s.ball && s.ball.ladies && s.ball.ladies[row.id];
      if (row.from === c.id && (!r || r.visit == null)) return false;
      return r ? r.stage === 'aboard' && (r.visit == null || r.visit !== s.portVisit) : (old && old.sailed) || husbands.indexOf(row.id) >= 0;
    });
    if (!m) return false;
    var l = G.BALL_GENT[m.id], story = stories[m.id], married = husbands.indexOf(m.id) >= 0, k = K().princes;
    var pair = G.Romance && G.Romance.pairOf(m.id), taken = pair && (pair.stage === 'lover' || pair.stage === 'wed');
    var seen = ties[m.id] || { stage: 'aboard' };
    function samePort() { return S() === s && s.player === p && s.loc.mode === 'city' && s.loc.city === c.id; }
    princeAtPort = p;
    var shot = null;
    try {
      shot = pic('events/ball/princes/' + m.id, story.title);
      if (seen.visit != null) await say('닻을 내리자 지난 입항에서 끝맺지 못한 이야기가 떠오른다. ' + l.short + U.jx(l.short, '이/가') + ' 기다리고 있다.');
      else if (seen.approach === 'public') await say('부두의 객주가 무도회에서 두 사람이 마지막 춤을 췄다는 말을 꺼낸다. 소문은 배보다 먼저 이 항구에 닿았다.');
      else if (seen.approach === 'private') await say('연서에 쓰였던 낯익은 봉랍이 쪽지 끝에 찍혀 있다. 사람들의 눈을 피해 부두에서 잠깐 만나자는 전갈이다.');
      if (!samePort()) return false;
      if (seen.visit == null) await say(story.open);
      if (!samePort()) return false;
      var v = await UI().ask(story.ask, [
        { label: story.love, value: 'lover', dis: !married && !!taken },
        { label: story.friend, value: 'friend' },
        { label: '다음 입항 때 답하겠다고 한다', value: 'later' }
      ], ladySp(l, 'warm'));
      if (!samePort() || s.mates.indexOf(m) < 0) return false;
      if (v !== 'lover' && v !== 'friend' && v !== 'later') return false;
      if (v === 'lover' && taken && !married) return false;
      seen.visit = s.portVisit;
      princeTies(p)[m.id] = seen;
      if (v === 'later') {
        await say('알겠소. 출항부터 챙기시오. 우리 다음에 닻을 내리면 여기서부터 다시 이야기합시다.', ladySp(l));
        return true;
      }
      seen.stage = married ? 'spouse' : v;
      if (v === 'lover') m.aff = Math.min(100, (m.aff || 0) + k.loveGain);
      else {
        if (!married) m.aff = Math.min(m.aff || 0, k.friendAff);
        R().setLoyal(m, (m.loyal == null ? k.loyal : m.loyal) + k.friendLoyal);
      }
      G.State.log('「' + story.title + '」 ' + c.name + '에서 ' + l.short + U.jx(l.short, '과/와') +
        (married ? ' 항해의 약속을 다시 나눴다.' : v === 'lover' ? ' 마음을 확인하고 연인이 되었다.' : ' 친구로서 함께 항해하기로 했다.'));
      await say(v === 'lover' ? story.yes : story.no, ladySp(l, 'happy'));
      if (samePort()) G.Game.refreshHud();
      return true;
    } finally {
      await stopPic(shot);
      if (princeAtPort === p) princeAtPort = null;
    }
  };

  BL.princeLover = function (id) {
    var s = S(), r = s && (s.player.ballPrinceTies || {})[id];
    return !!(r && r.stage === 'lover');
  };
  BL.princeInfo = function () {
    var s = S(), p = s.player, ties = p.ballPrinceTies || {}, husbands = G.Husbands ? G.Husbands.ids() : [];
    var labels = { letter: '연서를 보냄 · 다음 출항', aboard: '함께 항해 중 · 다른 항구에 입항', lover: '연인', friend: '친구', spouse: '배우자' };
    var rows = Object.keys(ties).map(function (id) {
      var l = G.BALL_GENT[id], r = ties[id]; if (!l || !labels[r.stage]) return '';
      if (r.stage !== 'letter' && !s.mates.some(function (m) { return m.id === id; })) return '';
      if (r.stage === 'letter' && p.ballPrincePassage !== id) return '';
      var status = r.stage === 'aboard' && r.visit != null ? '답을 미룸 · 다음 입항' : labels[r.stage];
      var mate = s.mates.find(function (m) { return m.id === id; });
      return U.esc(l.short + ' · ' + (husbands.indexOf(id) >= 0 ? labels.spouse : status)) +
        (r.stage === 'lover' && mate && husbands.indexOf(id) < 0 ? ' ' + G.Family.loveHearts(mate.aff || 0) : '');
    }).filter(Boolean);
    return rows.length ? '<div>왕자와의 인연</div><div style="grid-column:span 3">' + rows.join('<br>') + '</div>' : '';
  };

  // ---------------------------------------------------------------- ④ 꾸밈 (시기와 질투, 정치질)
  async function scheme(ctx) {
    var s = S(), k = K(), Ln = L();
    var l = ctx.guests.filter(function (x) { return rec(x.id).envy >= k.envyScheme; }).sort(function (a, b) { return rec(b.id).envy - rec(a.id).envy; })[0];
    if (!l) return;
    var r = rec(l.id), rv = l.rival && MM().lady[l.rival], x = { rival: rv ? rv.short : '', name: l.short };
    await say(l.lines.scheme, l.scheme === 'gossip' ? {} : ladySp(l, 'angry'), x);
    var O = Ln.schemeOpts;
    var v = await UI().ask(fill(Ln.schemeAsk, x), [{ label: O.counter, value: 'counter' }, { label: fill(O.soothe, x), value: 'soothe' }, { label: O.ignore, value: 'ignore' }], {});
    if (S() !== s) return;
    if (v === 'soothe') {
      r.envy = 0; r.aff = Math.min(k.affWed, r.aff + 6);
      if (rv && free(rv)) rec(rv.id).aff = Math.max(0, rec(rv.id).aff - 4);
      await say(l.g === 'm' ? GL().sootheLine : Ln.sootheLine, ladySp(l, 'shy'));
      ctx.out.push(l.short + U.jx(l.short, '을/를') + ' 달랬다 — 호감 +6' + (rv ? ' · ' + rv.short + '의 호감 −4' : ''));
      return;
    }
    var mult = 1;
    if (v === 'counter') {
      var ch = U.clamp(0.35 + (R().skill('speech') || 0) * 0.15 + ((R().stat('cha') || 50) - 50) / 200, 0.1, 0.9);
      if (U.chance(ch)) { r.envy = 0; await say(Ln.counterWin, {}); fame(40, ctx.out, l.short + '의 꾀를 웃음으로 넘겼다'); return; }
      await say(Ln.counterLose, {}); mult = 1.5;
    }
    r.envy = 0;
    if (l.scheme === 'gossip') fame(-Math.round(k.gossip * mult), ctx.out, l.short + '의 뒷말');
    else if (l.scheme === 'politics') {
      var realm = l.realm || homeRealm();   // 나라가 없는 아가씨(무희·구두장이 딸)는 제독 나라의 궁정에 고자질한다
      trust(realm, Math.round(k.trust.politics * mult), ctx.out);
      if (!realmSponsor(realm)) fame(-Math.round(k.gossip * mult), ctx.out, l.short + '의 고자질');
    } else if (l.scheme === 'spill') {
      if (rv && free(rv)) { var lost = Math.round(8 * mult); rec(rv.id).aff = Math.max(0, rec(rv.id).aff - lost); ctx.out.push(rv.short + U.jx(rv.short, '이/가') + ' 망신을 당했다 — 호감 −' + lost); }
    } else { var l2 = Math.round(8 * mult); r.aff = Math.max(0, r.aff - l2); ctx.out.push(l.short + U.jx(l.short, '이/가') + ' 토라져 먼저 돌아갔다 — 호감 −' + l2); }
  }
  function homeRealm() {
    var nat = S().player.nation, rs = G.COURT && G.COURT.realms;
    for (var id in rs || {}) if (rs[id].nation === nat || (G.Court && G.Court.isHome && G.Court.isHome(rs[id]))) return id;
    return null;
  }

  // ---------------------------------------------------------------- ⑤ 초대받지 못한 마녀
  BL.witchJoined = function () { var id = G.BALL_WITCH.id, s = S(); return s.mates.some(function (m) { return m.id === id; }) || !!s.flags['wed_' + id] || !!st().witch.joined; };
  async function witch(c, ctx) {
    var s = S(), k = K(), b = st(), Ln = L(), w = b.witch;
    if (BL.witchJoined()) return;
    if (BL.forceWitch === 'none') return;
    var ch = ctx.debut ? k.witchDebut : k.witch;
    if (!(w.tries + 1 >= k.witchSure || U.chance(ch) || BL.forceWitch)) { w.tries++; return; }
    w.tries = 0;
    var shot = pic(MM().pics.extra, MM().W.extraTitle);
    try {
      await say(Ln.witchCome[0], {});
      await say(Ln.witchCome[1], witchSp('happy'));
      await say(Ln.witchCome[2], {});
      if (ctx.debut) await say(Ln.witchDebut, witchSp('happy'), { d: G.Family.given(ctx.debut) });
      await say(Ln.witchMenace, witchSp());
      var O = Ln.witchOpts;
      var v = await UI().ask(Ln.witchAsk, [{ label: O.dance, value: 'dance' }, { label: O.talk, value: 'talk' }, { label: O.duel, value: 'duel' }, { label: O.guard, value: 'guard' }], {});
      if (S() !== s) return;
      var win = false, cha = R().stat('cha') || 50;
      if (v === 'dance') win = U.chance(U.clamp(0.3 + (cha - 50) / 100 + (R().skill('music') || 0) * 0.12, 0.1, 0.95));
      else if (v === 'talk') win = U.chance(U.clamp(0.3 + (cha - 50) / 120 + (R().skill('speech') || 0) * 0.15, 0.1, 0.95));
      else if (v === 'duel') {
        if (G.Games && G.Games.duel && !BL.noDuel) {
          var m = G.MATE[G.BALL_WITCH.id];
          var res = await G.Games.duel({ name: m.name, portrait: G.Art.mateSpec(m.id), look: 'rival', str: m.st[0], atk: 10, def: 6, skill: 2, mar: m.st[2], int: m.st[1], cha: m.st[3], style: 'slash' }, { place: 'city', noSwap: true });
          win = res === 'win';
        } else win = U.chance(U.clamp(0.3 + (R().skill('sword') || 0) * 0.18, 0.1, 0.9));
      }
      if (S() !== s) return;
      if (BL.forceWitch === 'win') win = true; else if (BL.forceWitch === 'lose') win = false;
      if (win) {
        await sayAll(v === 'dance' ? Ln.witchDanceWin : v === 'talk' ? Ln.witchTalkWin : Ln.witchDuelWin, witchSp('happy'));
        fame(80, ctx.out, '마녀의 소동을 멋지게 넘겼다');
        await say(Ln.witchJoin, witchSp('shy'));
        var ok = BL.autoJoin != null ? BL.autoJoin : await UI().confirm(fill(Ln.witchJoinAsk, { witch: G.BALL_WITCH.name }) + ' (월급 금화 ' + U.num(G.R.mateWage(G.BALL_WITCH.id)) + '닢)', '동료로 맞는다', '다음에');
        if (ok && G.Legend && G.Legend.join) {
          var j = G.Legend.join(G.BALL_WITCH.id, c);
          if (j) { j.loyal = 85; w.joined = true; ctx.out.push(G.BALL_WITCH.name + ' — 동료가 되었다'); G.State.log('무도회에 쳐들어온 ' + G.BALL_WITCH.name + U.jx(G.BALL_WITCH.name, '이/가') + ' 제독에게 감명받아 동료가 되었다.'); }
        } else await say(Ln.witchJoinNo, witchSp());
      } else {
        await sayAll(Ln.witchFail, witchSp('happy'));
        if (ctx.debut) { await say(Ln.witchFailDebut, {}, { d: G.Family.given(ctx.debut) }); if (ctx.debut.debut) { ctx.debut.debut.score -= 15; ctx.debut.debut.belle = ctx.debut.debut.score >= k.belle; } }
        w.fails = (w.fails || 0) + 1;
        ctx.guests.forEach(function (l) { var r = rec(l.id); r.aff = Math.max(0, r.aff - 3); });
        fame(-k.witchFail, ctx.out, '마녀가 무도회를 망쳤다');
        ctx.out.push(Ln.witchNote);
      }
    } finally { await stopPic(shot); }
  }

  // ---------------------------------------------------------------- ⑥ 청혼
  async function proposal(ctx) {
    var s = S(), k = K(), Ln = L();
    var l = ctx.guests.filter(function (x) { var r = rec(x.id); return x.id !== s.player.ballPrincePassage && free(x) && r.aff >= k.affWed && (r.tgt === 'p' ? playerCanWed() : r.tgt === 's' && !!sonByName(r.son)); })
      .sort(function (a, b) { return rec(b.id).aff - rec(a.id).aff; })[0];
    if (!l) return;
    var r = rec(l.id), son = r.tgt === 's' ? sonByName(r.son) : null, x = { son: son ? son.name : '', name: l.short, city: (G.CITY_DATA[l.city] || {}).name || '' };
    var shot = pic(MM().pics.proposal, l.short + MM().W.proposalOf);
    try {
      var asker = MM().conservative ? matchmaker(l) : ladySp(l, 'shy');   // 잔치: 혼담은 매파가 넣는다
      await say(son ? l.lines.proposeS : l.lines.proposeP, asker, x);
      if (son) { await say(Ln.sonAsk, {}, x); await say(Ln.sonYes, kidSp(son), x); }
      var v = BL.autoWed != null ? (BL.autoWed ? 'yes' : 'no') : await UI().ask(fill(Ln.proposeAsk, x), [{ label: Ln.proposeYes, value: 'yes' }, { label: Ln.proposeNo, value: 'no' }], {});
      if (S() !== s) return;
      if (v !== 'yes') {
        r.aff = 40; r.envy = 0;
        await say(l.lines.refused, MM().conservative ? {} : ladySp(l, 'sad'));
        trust(l.realm, k.trust.refuse, ctx.out);
        ctx.out.push(l.short + '의 청혼을 사양했다');
        return;
      }
      await wed(l, son, ctx);
    } finally { await stopPic(shot); }
  }
  async function wed(l, son, ctx) {
    var s = S(), p = s.player, k = K(), Ln = L(), r = rec(l.id), x = { name: l.short, city: (G.CITY_DATA[l.city] || {}).name || '' };
    var dowry = k.dowry[l.rank] || 0;
    if (l.g === 'm') {   // 여성 제독: 귀공자는 남편이 되어 부하로 배에 오른다 (js/systems/husbands.js H.wedGuest)
      var hno = G.Husbands.wedGuest(l.id), hord = G.Husbands.count() > 1 ? G.Husbands.ordinal(hno) : '남편';
      if (hno && G.FamEv) await G.FamEv.wedding({ id: l.id, city: s.loc.city });
      r.wed = 'p';
      G.State.log(fill(GL().wedLog, { name: l.name, ord: hord }));
      ctx.out.push(fill(GL().wedOut, { name: l.name }));
    } else if (son) {
      son.bride = { id: l.id, y: s.date.y };
      r.wed = 's';
      G.State.log(son.name + U.jx(son.name, '이/가') + ' ' + MM().W.met + ' ' + l.name + U.jx(l.name, '과/와') + ' 혼약했다. 그가 뒤를 이으면 아내로 맞는다.');
      ctx.out.push(son.name + U.jx(son.name, '과/와') + ' ' + l.name + '의 혼약 — 뒤를 이으면 아내가 된다');
    } else if (!p.wife) {
      p.wife = l.id;
      if (G.Achieve && G.Achieve.recordMarriage) G.Achieve.recordMarriage(l.id);
      s.maids = s.maids || {}; s.maids[l.id] = { aff: 100 };
      if (G.Growth) G.Growth.once('wed', 'cha', 1, '혼인 — 한 집안의 가장이 되었다');
      r.wed = 'p';
      G.State.log(MM().W.met + ' ' + l.name + U.jx(l.name, '과/와') + ' 혼인했다.');
      ctx.out.push(l.name + U.jx(l.name, '과/와') + ' ' + MM().W.wedHome);
    } else {
      var W = G.Wives;
      W.list().push({ id: l.id, kind: 'maid', city: l.city, house: true, aboard: false, wed: s.day, no: W.nextNo() });
      s.maids = s.maids || {}; s.maids[l.id] = { aff: 100 };
      r.wed = 'p';
      p.wifeLove = Math.max(0, (p.wifeLove == null ? 70 : p.wifeLove) - 15);
      await say(Ln.married, {}, x);
      G.State.log(l.name + U.jx(l.name, '을/를') + ' ' + W.ordinal(W.list()[W.list().length - 1]) + '으로 맞았다. ' + x.city + '에 집이 생겼다.');
      ctx.out.push(l.name + ' — ' + W.ordinal(W.list()[W.list().length - 1]) + ' (' + x.city + '에 집) · 아내의 정 −15');
    }
    await say(l.lines.wed, ladySp(l, 'happy'));
    if (dowry) { p.gold += dowry; ctx.out.push(MM().W.dowry + ' 금화 +' + U.num(dowry)); }
    fame(l.rank === 'royal' ? 600 : 300, ctx.out, '혼인');
    trust(l.realm, k.trust.wed, ctx.out);
    var rv = l.rival && MM().lady[l.rival];
    if (rv && free(rv)) {
      rec(rv.id).envy = 0;
      await say(l.g === 'm' ? GL().rivalWed : Ln.rivalWed, {}, { name: rv.short });
      trust(rv.realm, k.trust.rivalWed, ctx.out);
    }
    if (!son && G.Achieve && G.Achieve.afterWed) { try { await G.Achieve.afterWed(l.id); } catch (e) { console.error(e); } }
    if (G.Audio) G.Audio.sfx('discover');
    if (G.Game.cityHud) G.Game.cityHud();
  }

  var helpers = { K: K, L: L, M: MM, say: say, sayAll: sayAll, pic: pic, stopPic: stopPic, fame: fame, butler: butler };
  BL._h = helpers;

  // ---------------------------------------------------------------- 잔치는 사건으로 (자택에 들어설 때)
  /* 경사가 있으면 청지기(계례는 아내)가 잔치를 권한다. 차례: 딸의 계례 → 회갑 → 품계가 오름 → 오래 잔치를 안 엶.
     물리치면 feastAsk일 동안 다시 권하지 않는다(새 경사는 예외 — 품계가 또 오르거나 다른 딸). 비용·간격(gap)은 잔치와 같다. */
  function feastOccasion(c) {
    var mode = BL.mode(c);
    if (mode.id !== 'feast') return null;
    var s = S(), b = st(), k = mode.K, day = s.day, rank = rankN();
    var ask = b.feastAsk || {}, quiet = function (key) { return ask[key] != null && day - ask[key] < (k.askAgain || 60); };
    var kid = BL.debutKids(mode).filter(function (x) { return !quiet('gyerye_' + x.name); })[0];
    if (kid) return { kind: 'gyerye', key: 'gyerye_' + kid.name, kid: kid };
    if (BL.left(mode) > 0) return null;
    var age = G.R.age ? G.R.age() : (s.player.age || 0);
    if (age >= (k.hwangapAge || 60) && !b.hwangap && !quiet('hwangap')) return { kind: 'hwangap', key: 'hwangap' };
    if (rank > (b.feastRank || 0) && !quiet('promo_' + rank)) return { kind: 'promo', key: 'promo_' + rank };
    var last = b.feastLast;
    if (last != null && day - last >= (k.longAgo || 365) && !quiet('long') && U.chance(k.longChance || 0.5)) return { kind: 'long', key: 'long' };
    return null;
  }
  BL.feastOccasion = feastOccasion;
  async function feastEvent(c) {
    if (BL.running) return false;
    BL.useMode(c);
    var s = S(), b = st(), Ln = L(), occ = feastOccasion(c);
    if (!occ) return false;
    hostCity = c;
    try {
      b.feastAsk = b.feastAsk || {};
      var later = function () { b.feastAsk[occ.key] = s.day; };
      if (occ.kind === 'gyerye') {
        var who = s.player.wife ? wifeSp() : butler(), nm = G.Family.given(occ.kid);
        await say(s.player.wife ? Ln.wifeDebutHint : Ln.gyeryeHintSteward, who, { d: nm });
        later();   // 고르지 않고 물러나도 한동안 다시 묻지 않는다
        return await BL.debut(c, occ.kid);
      }
      var cost = BL.cost(), t = BL.best();
      await say(Ln['ask_' + occ.kind], butler(), { t: t ? t.ko : '' });
      if (s.player.gold < cost) { await say(MM().W.noGold.replace('{cost}', U.num(cost)), butler()); later(); return false; }
      var v = await UI().ask(fill(Ln.askChoice, { cost: U.num(cost) }), [{ label: Ln.askYes + ' (금화 ' + U.num(cost) + '닢 · 하루)', value: 'yes' }, { label: Ln.askNo, value: 'no' }], {});
      if (S() !== s) return false;
      if (v !== 'yes') { await say(Ln.askNoLine, butler()); later(); return false; }
      s.player.gold -= cost;
      if (occ.kind === 'hwangap') b.hwangap = s.date.y;
      var logs = { promo: '품계가 올라 ' + (t ? t.ko + U.jx(t.ko, '이/가') + ' 된 것을 기려 ' : '') + '자택에서 잔치를 열었다', hwangap: '회갑을 맞아 자택에서 회갑연을 열었다', long: '오랜만에 자택에서 잔치를 열었다' };
      return await BL.host(c, { paid: true, keepMode: true, occasion: occ.kind, logText: logs[occ.kind] });
    } finally { hostCity = null; }
  }
  BL.feastEvent = feastEvent;

  BL._t = { spotlight: spotlight, scheme: scheme, witch: witch, proposal: proposal, debutScene: debutScene, pickGuests: pickGuests };   // 시험용
})(window.G = window.G || {});
