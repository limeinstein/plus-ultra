/* 제독의 무역회사 (G.Firm) — 2026-12-04 사용자 요청
   「해적본부·개척지의 상선대·해적단을 바탕으로 회사를 세운다 · 회사의 영향도에 따라 동맹항 영향력을 다투고 교역로를 꾸준히 돌린다 ·
     후반에 너무 복잡하면 안 된다 · 경쟁사는 역사의 회사(동인도 회사 등)와 가상의 회사 — 가상의 회사는 고용되지 않은 유럽·아시아 항해사가 세우고
     대표가 되면 능력치와 특기가 오른다 · 설립은 1600년(잉글랜드)·1602년(네덜란드)부터, 1598년까지 개척 도시 가까이 해적 본부가 있으면 일찍」
   2026-12-04 QA 뒤 고침 「역사 회사는 상선대를 많이 꾸리고 전략적으로 · 가상 회사는 본거지를 사수 · 제독의 본부도 사수 · 가상 회사는 역사 회사에 합병 ·
     경쟁사끼리도 해적단으로 싸운다 · 소문은 동맹항이 빼앗길 때만 · 수익이 나야 하고 적자 사업은 이어 가지 않게 · 인수는 시시하지 않게」
   자료·조정값: js/data/firm.js (G.BALANCE.firm · G.FIRM_EVENTS) · 사건: js/systems/firmui.js · 회사 장부(재정·동맹항 지도·교역로·함대): js/systems/firmbook.js
   ■ 숫자는 셋뿐
     ① 항구 영향력 — 항구마다 회사들의 점수. 내 몫 = 내 점수 ÷ (모든 회사 점수 + 현지 상인).
        내 점수 = 장사 점수(달마다 ×0.95) + 투자 지분(달마다 ×0.985) + 본부·지사가 늘 지닌 점수.
        오르는 길: 그 항구에서 판다(제독이 직접 팔면 3배 · 그날 처음 팔면 +4) · 투자한다 · 우리 상선대가 드나든다.
        단계: 우호항(30%~) · 동맹항(50%를 넘으면 되고 40% 밑이면 잃음). 우호항·동맹항은 달마다 상관 수익을 회사 금고(본부 금고)에 넣는다.
        본부·지사는 내 몫이 55% 아래로 내려가면 회사 금고로 지분을 사서 지킨다.
     ② 교역로 단골 등급 ★1~5 — 우리 상선대가 두 항구를 오간 왕복(뱃길 10°가 한 왕복 · 짧은 항로는 덜 쌓임). 이익에 +10·20·35·50%.
        끊기면(양 끝의 동맹항을 잃음 · 상선대 멈춤/막힘/피항 · 배 없음) 석 달마다 ★ 하나씩 떨어진다.
     ③ 경쟁사 기세 0~100 — 한 달에 「기세×0.15 + 상선대×0.8」만큼 밀어 넣는다: 먼저 사수 항구(역사 회사: 본부·큰 상관 · 가상 회사: 본거지)를 지키고, 남는 힘으로 노리는 항구에.
   ■ 경쟁사: 역사의 특허 회사(G.COMPANIES — 시대마다 상선대 수가 늘고 줄며 몰락하지 않는다) + 고용되지 않은 유럽·아시아 항해사가 세운 가상의 회사.
     · 해적단: 경쟁사들은 서로·제독에게 해적단을 보낸다(전쟁 중인 나라의 회사를 더 노림). 제독의 해적단이 그 바다에 있으면 절반은 막아 낸다.
     · 매물·합병: 가상 회사가 기울면(기세 15 아래로 여섯 달 · 0) 매물로 나온다 → 제독이 180일 안에 인수하지 않으면 그 바다의 역사 회사가 합병한다(상선대·본거지가 넘어감).
     · 인수: 본거지가 제독의 지사가 되고(늘 지닌 점수·사수·상관 수익 ×1.25), 영향력과 교역로(★)를 넘겨받으며, 살아 있는 회사를 사면 대표가 제독의 부하가 된다.
   ■ 저장: s.firm = { name, color, founded, base, earlyQ, inf: {도시: {me, inv, r: {경쟁사: 점수}, mono, inc, visit}}, ally: {도시: 1|2}, rally: {도시: 경쟁사}, lost: {도시: {rival, low}}, warned: {},
                      routes: {'a-b': {a, b, n, len, since, brk, drop, boom}}, rivals: [...], boost: {항해사: {st, sk, base}}, seq, pend: [사건], told: {}, branch: {도시: {rid, day, boss}},
                      book: {cur: {갈래: 금화}, hist: [{ym, 갈래…}]}, seaLog: [{d, t}], evLast: {사건: 날}, evMemo: {}, evDone: {},
                      year: {profit, gained, lost, fell, ev}, pSnap: {함대: 남긴 돈}, annals: [], evDay, charter }
     없으면 아직 아무 일도 없다 (옛 저장 그대로 열린다). */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var FM = G.Firm = {};
  function K() { return G.BALANCE.firm; }
  function S() { return G.Game && G.Game.state; }
  function today() { return U.dateNum(S().date); }
  function city(id) { return G.CITY_DATA[id]; }
  function cname(id) { var c = city(id); return c ? c.name : '어느 항구'; }
  function zoneOf(c) { return c && G.Ships ? G.Ships.zone(c.lon, c.lat) : null; }
  function zoneName(z) { return (G.Ships && G.Ships.ZONE_NAME && G.Ships.ZONE_NAME[z]) || '바다'; }
  function portOk(c) { return !!(c && c.port && R.cityExists(c)); }
  function r2(v) { return Math.round(v * 100) / 100; }
  FM.zoneName = zoneName;
  /** 시대 배수 (사건 값·인수 값·상관 수익) */
  FM.era = function () { var s = S(); return 1 + Math.max(0, ((s && s.date.y) || 1500) - 1500) * K().era; };

  function st() {
    var s = S(); if (!s) return null;
    var f = s.firm || (s.firm = {});
    ['inf', 'ally', 'rally', 'lost', 'warned', 'routes', 'boost', 'told', 'pSnap', 'branch', 'evLast', 'evMemo', 'evDone'].forEach(function (k) { if (!f[k] || typeof f[k] !== 'object' || Array.isArray(f[k])) f[k] = {}; });
    if (!Array.isArray(f.rivals)) f.rivals = [];
    if (!Array.isArray(f.annals)) f.annals = [];
    if (!Array.isArray(f.pend)) f.pend = [];
    if (!Array.isArray(f.seaLog)) f.seaLog = [];
    if (!f.year || typeof f.year !== 'object') f.year = { profit: 0, gained: [], lost: [], fell: [], ev: [] };
    if (!f.book || typeof f.book !== 'object') f.book = { cur: {}, hist: [] };
    if (!f.book.cur) f.book.cur = {};
    if (!Array.isArray(f.book.hist)) f.book.hist = [];
    return f;
  }
  FM.st = st;
  FM.founded = function () { var s = S(); return !!(s && s.firm && s.firm.name); };
  FM.name = function () { var f = st(); return f && f.name ? f.name : ''; };
  FM.color = function () { var f = st(); return (f && f.color) || K().colors[0][0]; };
  function log(t) { G.State.log(t); }
  /** 회사 장부에 금화를 적는다 (갈래: squads 함대 순익 · bonus 단골 덤 · income 상관 수익 · defense 사수 · invest 투자 · events 사건 · ships 배 · acquire 인수 · raid 습격) */
  FM.bookAdd = function (cat, v) { if (!FM.founded() || !v) return; var c = st().book.cur; c[cat] = Math.round((c[cat] || 0) + v); };
  /** 바다 소식 (회사 장부 「경쟁사」 아래 — 알림으로 띄우지 않는 경쟁사끼리의 일) */
  function seaLog(t) { var f = st(); f.seaLog.push({ d: today(), t: t }); while (f.seaLog.length > K().seaLogKeep) f.seaLog.shift(); }
  FM.seaLog = seaLog;

  // ================================================================ 함대 · 본부 · 금고
  /** 회사에 속한 상선대·해적단 — 특허 회사 본부의 개인 상선대는 빼고 */
  FM.squads = function () { return G.Squads ? G.Squads.list().filter(function (q) { return !q.company; }) : []; };
  /** 제독 고향의 주인 나라 */
  FM.nation = function () { var s = S(), hc = s && city(s.player.home); return hc ? R.cityOwner(hc) : null; };
  /** 회사 금고 = 회사를 세운 본부의 금고 (상선대·해적단이 벌어 온 돈 · 상관 수익이 쌓이고, 본부 사수에 쓴다) */
  FM.treasury = function () { var f = st(); return f && f.base != null && G.Squads ? G.Squads.vault(f.base) : 0; };
  function treasuryAdd(v) { var f = st(); if (f.base != null && G.Squads && G.Squads.addVault) G.Squads.addVault(f.base, v); }
  /** 본부들: 회사를 세운 곳 · 회사 함대가 있는 총독부·해적 본부 — {도시: 'hq'|'base'} 와 지사 {도시: 'branch'} */
  FM.homes = function () {
    var f = st(), out = {}; if (!FM.founded()) return out;
    Object.keys(f.branch).forEach(function (cid) { if (portOk(city(+cid))) out[cid] = 'branch'; });
    FM.squads().forEach(function (q) { var c = city(q.base); if (c && R.cityExists(c)) out[q.base] = 'base'; });
    if (f.base != null && city(f.base) && R.cityExists(city(f.base))) out[f.base] = 'hq';
    return out;
  };
  function homePts(cid) {
    var h = FM.homes()[cid]; if (!h) return 0;
    return h === 'branch' ? K().home.branchPts : K().home.pts;
  }
  FM.homePts = homePts;
  function lairCities() {
    if (!G.Lair) return [];
    return G.Lair.list().filter(function (d) { return G.Lair.held(d.zone); }).map(function (d) { return city(d.id); }).filter(Boolean);
  }
  function colonyCities() {
    if (!G.Colony) return [];
    return G.Colony.list().filter(function (e) { return e.stage >= 1; }).map(function (e) { return city(e.id); }).filter(Boolean);
  }
  /** 제독의 섬·개척 도시 (현지 군주·경쟁사의 값 후려치기 같은 사건이 일어나지 않는 곳) */
  FM.ownCity = function (cid) { var c = city(cid); return !!(c && (c.colony != null || c.lair || FM.homes()[cid])); };
  /** 개척 도시와 near° 안에 있는 해적 본부 {lair, colony, d} 또는 null */
  FM.earlyPair = function () {
    var near = K().early.near, best = null;
    lairCities().forEach(function (l) {
      colonyCities().forEach(function (c) {
        var d = G.Geo.dist(l.lon, l.lat, c.lon, c.lat);
        if (d <= near && (!best || d < best.d)) best = { lair: l, colony: c, d: d };
      });
    });
    return best;
  };
  FM.openDate = function () { var n = FM.nation(); return (n && K().openBy[n]) || K().open; };
  function checkEarly() {
    var f = st(); if (!f || f.earlyQ) return !!(f && f.earlyQ);
    if (today() > K().early.by) return false;
    if (FM.earlyPair()) { f.earlyQ = today(); return true; }
    return false;
  }
  FM.checkEarly = checkEarly;
  /** 지금 세울 수 있는가 — {ok, why: [모자란 것], early} (일찍 세우는 길은 게임 안 가이드북에만 적는다) */
  FM.canFound = function (c) {
    var why = [];
    if (FM.founded()) return { ok: false, why: ['이미 회사가 있다'] };
    var early = checkEarly(), open = today() >= FM.openDate();
    if (!open && !early) { var od = FM.openDate(); why.push(Math.floor(od / 10000) + '년 ' + (Math.floor(od / 100) % 100) + '월 ' + (od % 100) + '일부터 (동인도 회사가 선 뒤)'); }
    var n = FM.squads().length;
    if (n < K().needSquads) why.push('상선대·해적단 ' + K().needSquads + '개 이상 (지금 ' + n + '개)');
    if (c && G.Squads && !G.Squads.base(c)) why.push('총독부나 해적 본부에서 세운다');
    return { ok: !why.length, why: why, early: early && !open };
  };
  FM.kind = function () {
    var m = 0, p = 0; FM.squads().forEach(function (q) { if (q.kind === 'pirate') p++; else m++; });
    return p > m ? '사략 회사' : p && m ? '상회 · 사략' : '상회';
  };

  // ================================================================ ① 항구 영향력
  function row(cid) { var f = st(), e = f.inf[cid]; if (!e) e = f.inf[cid] = { me: 0, r: {} }; if (!e.r) e.r = {}; return e; }
  function addMe(cid, v) { if (!FM.founded() || !(v > 0) || !portOk(city(cid))) return 0; var e = row(cid); e.me = r2((e.me || 0) + v); return v; }
  FM.addMe = addMe;
  function addInv(cid, v) { if (!FM.founded() || !(v > 0) || !portOk(city(cid))) return 0; var e = row(cid); e.inv = r2((e.inv || 0) + v); return v; }
  FM.addInv = addInv;
  /** 판 물건은 그 항구의 영향력이 된다 — who: 'squad' 우리 상선대 · 'escort' 호위한 상인 · 없으면 제독이 직접 (trade.js) */
  FM.onSale = function (c, goodId, q, who) {
    if (!c || !(q > 0) || !FM.founded()) return;
    var k = K().inf, good = G.GOOD[goodId], pts = q * (good ? good.p : 40) / k.sellDiv;
    if (!who) {
      pts *= k.playerSell;
      var e = row(c.id), s = S();
      if (e.visit !== s.day) { e.visit = s.day; pts += k.playerVisit; }
    }
    addMe(c.id, pts);
  };
  function addRival(r, cid, v) { if (!(v > 0)) return; var e = row(cid); e.r[r.id] = r2((e.r[r.id] || 0) + v); }
  function localPts(c) { return K().inf.local + (c ? (c.size || 1) * K().inf.localSize : 0); }
  /** 경쟁사가 늘 지닌 점수 (역사 회사의 본부·상관·합병한 본거지 · 가상 회사의 본거지) */
  function basePts(r, cid) {
    if (r.dead) return 0;
    if (r.real) {
      var co = G.COMPANY[r.real]; if (!co || !G.Company || !G.Company.active(co)) return 0;
      if (co.hq === cid) return K().rival.realBase.hq;
      if (G.Company.postAt(co, cid)) return K().rival.realBase.post;
      return (r.extra && r.extra[cid]) || 0;
    }
    return r.home === cid ? K().rival.virtBase : 0;
  }
  FM.rivalPts = function (r, cid) { var f = st(), e = f.inf[cid]; return r.dead ? 0 : ((e && e.r && e.r[r.id]) || 0) + basePts(r, cid); };
  function myPts(cid) { var e = st().inf[cid]; return ((e && e.me) || 0) + ((e && e.inv) || 0) + homePts(cid); }
  FM.myPts = myPts;
  /** 이 항구의 나눔 {me, local, total, list: [{r, v}] (큰 것부터)} */
  FM.shares = function (cid) {
    var f = st(), c = city(cid), me = myPts(cid), L = localPts(c), list = [];
    f.rivals.forEach(function (r) { var v = FM.rivalPts(r, cid); if (v > 0) list.push({ r: r, v: v }); });
    list.sort(function (a, b) { return b.v - a.v; });
    var tot = me + L + U.sum(list, function (x) { return x.v; });
    return { me: me, local: L, total: tot, list: list };
  };
  FM.share = function (cid) { var x = FM.shares(cid); return x.total > 0 ? x.me / x.total * 100 : 0; };
  FM.rivalShare = function (r, cid) { var x = FM.shares(cid); return x.total > 0 ? FM.rivalPts(r, cid) / x.total * 100 : 0; };
  FM.tierName = function (t) { return t === 2 ? '동맹항' : t === 1 ? '우호항' : '일반'; };
  FM.tier = function (cid) { var f = S() && S().firm; return (f && f.ally && f.ally[cid]) || 0; };
  /** 단계를 다시 잰다 — 바뀌면 알릴 글 [{icon, text}] */
  function evalPort(cid, out) {
    var f = st(), k = K().inf, me = FM.share(cid), was = f.ally[cid] || 0, now;
    if (was === 2) now = me < k.allyOut ? (me >= k.friend ? 1 : 0) : 2;
    else now = me > k.allyIn ? 2 : me >= k.friend ? 1 : 0;
    if (now) f.ally[cid] = now; else delete f.ally[cid];
    var nm = cname(cid);
    if (now === 2 && was !== 2) {
      delete f.lost[cid]; delete f.warned[cid];
      f.year.gained.push(nm);
      out.push({ icon: 'flag', text: nm + U.jx(nm, '이/가') + ' ' + f.name + '의 동맹항이 되었다! (영향력 ' + Math.round(me) + '%) 사는 값 −' + Math.round(K().perk.ally.buy * 100) + '% · 재고 +' + Math.round(K().perk.ally.stock * 100) + '% · 달마다 상관 수익 · 이 항구를 잇는 교역로의 단골이 두 배로 쌓인다.' });
    } else if (was === 2 && now !== 2) {
      var top = FM.shares(cid).list[0];
      f.lost[cid] = { rival: top ? top.r.id : null, low: me };
      delete f.warned[cid];
      f.year.lost.push(nm);
      out.push({ icon: 'skull', text: nm + U.jx(nm, '을/를') + ' 동맹항에서 잃었다 (영향력 ' + Math.round(me) + '%)' + (top ? ' — ' + top.r.name + U.jx(top.r.name, '이/가') + ' 앞섰다' : '') + '. 이 항구를 잇는 교역로가 끊긴다. 영향력을 우호 수준(' + k.friend + '%) 이상으로 회복하면 이어진다.' });
    } else if (now === 1 && was === 0 && me >= k.friend) {
      out.push({ icon: 'handshake', text: nm + U.jx(nm, '이/가') + ' ' + f.name + '의 우호항이 되었다 (영향력 ' + Math.round(me) + '%).', line: true });
    }
    var loss = f.lost[cid];
    if (loss && me >= k.friend && (typeof loss === 'string' || me > loss.low)) {
      delete f.lost[cid];
      out.push({ icon: 'anchor', text: nm + '에서 영향력을 되찾았다 (' + Math.round(me) + '%).' });
    } else if (loss && typeof loss === 'object') loss.low = Math.min(loss.low, me);
    if (now === 2 && me < k.warn && !f.warned[cid]) {
      f.warned[cid] = 1;
      var tp = FM.shares(cid).list[0];
      out.push({ icon: 'skull', text: '【동맹항 위기】 ' + nm + ' 영향력 ' + Math.round(me) + '% — ' + k.allyOut + '% 밑으로 떨어지면 동맹항을 잃는다.' + (tp ? ' ' + tp.r.name + U.jx(tp.r.name, '이/가') + ' 손을 뻗고 있다.' : '') + ' 직접 가서 팔거나, 회사 장부에서 투자하거나, 해적단을 보낼 수 있다.' });
    }
    if (now === 2 && me >= k.allyIn) delete f.warned[cid];
    return now;
  }
  FM.evalPort = function (cid) { var out = []; evalPort(cid, out); return out; };
  /** 견줄 항구: 점수가 있는 곳 · 동맹항 · 본부·지사 · 경쟁사가 자리 잡은 곳 */
  function portsInPlay() {
    var f = st(), set = {};
    Object.keys(f.inf).forEach(function (k) { set[k] = 1; });
    Object.keys(f.ally).forEach(function (k) { set[k] = 1; });
    Object.keys(FM.homes()).forEach(function (k) { set[k] = 1; });
    f.rivals.forEach(function (r) { if (!r.dead) rivalPorts(r).forEach(function (cid) { set[cid] = 1; }); });
    return Object.keys(set).map(Number).filter(function (cid) { return portOk(city(cid)); });
  }
  FM.portsInPlay = portsInPlay;
  FM.mult = function (c, side) {
    if (!c) return 1;
    var t = FM.tier(c.id); if (!t) return 1;
    var p = t === 2 ? K().perk.ally : K().perk.friend;
    if (side === 'buy') return 1 - p.buy;
    if (side === 'stock') return 1 + p.stock;
    return 1;
  };
  /** 투자한다: 금화 → 천천히 주는 지분 (상관 수익으로 돌아온다) */
  FM.invest = function (cid, gold) {
    var s = S(), k = K().inf; gold = Math.floor(gold);
    if (!FM.founded() || gold < k.investMin || s.player.gold < gold) return 0;
    s.player.gold -= gold;
    var pts = gold / k.investDiv;
    addInv(cid, pts);
    FM.bookAdd('invest', -gold);
    st().year.ev.push(cname(cid) + '에 금화 ' + U.num(gold) + '닢 투자');
    return pts;
  };
  /** 이 항구의 한 달 상관 수익 (우호항·동맹항) */
  FM.portIncome = function (cid) {
    var t = FM.tier(cid), c = city(cid); if (!t || !c) return 0;
    var k = K().income, h = FM.homes()[cid], f = st();
    var v = (c.size || 1) * (t === 2 ? k.ally : k.friend) * FM.share(cid) / 100 * FM.era();
    if (h === 'branch') v *= (f.branch[cid] && f.branch[cid].boss) ? k.branchK * 1.2 : k.branchK;
    return Math.round(v);
  };
  /** 투자 한 건이 몇 달 만에 돌아오는가 (동맹항이 될 때 · 지금 경쟁이 그대로라면) — 투자 창의 어림 */
  FM.payback = function (cid, gold) {
    var sh = FM.shares(cid), pts = gold / K().inf.investDiv, after = (sh.me + pts) / (sh.total + pts) * 100, c = city(cid);
    var t = after > K().inf.allyIn ? 2 : after >= K().inf.friend ? 1 : 0;
    var inc = t ? (c.size || 1) * (t === 2 ? K().income.ally : K().income.friend) * after / 100 * FM.era() : 0;
    return { after: after, tier: t, income: Math.round(inc), months: inc > 0 ? Math.ceil(gold / inc) : null };
  };
  /** 회사가 서서 다투는 바다들 (본부 · 우리 함대의 항로·본부 · 동맹항 · 지사 · 점수 5 이상인 항구) — 바다를 넘어 장사하면 그 바다도 들어온다 */
  FM.zones = function () {
    var f = st(), z = {};
    function add(cid) { var c = city(cid), zz = zoneOf(c); if (zz) z[zz] = 1; }
    if (f.base != null) add(f.base);
    FM.squads().forEach(function (q) { add(q.base); if (q.route) { add(q.route.a); add(q.route.b); } if (q.kind === 'pirate' && q.zone) z[q.zone] = 1; });
    Object.keys(f.ally).forEach(function (cid) { add(+cid); });
    Object.keys(f.branch).forEach(function (cid) { add(+cid); });
    Object.keys(f.inf).forEach(function (cid) { if ((f.inf[cid].me || 0) + (f.inf[cid].inv || 0) >= 5) add(+cid); });
    return Object.keys(z);
  };

  // ================================================================ ② 교역로
  function rkey(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
  FM.rkey = rkey;
  FM.route = function (a, b) { var f = st(); return f.routes[rkey(a, b)] || null; };
  function ensureRoute(a, b) {
    var f = st(), key = rkey(a, b);
    return f.routes[key] || (f.routes[key] = { a: Math.min(a, b), b: Math.max(a, b), n: 0, since: today(), brk: 0, drop: 0 });
  }
  FM.ensureRoute = ensureRoute;
  FM.starOf = function (n) { var T = K().route.stars, s = 1; for (var i = 0; i < T.length; i++) if (n >= T[i]) s = i + 1; return s; };
  FM.bonusOf = function (rec) {
    var s = S(), b = K().route.bonus[FM.starOf(rec.n) - 1] || 0;
    if (rec.boom && s.day < rec.boom) b = Math.max(0.25, b * 2);
    return b;
  };
  function squadsOn(rec) { return FM.squads().filter(function (q) { return q.kind === 'merchant' && q.route && rkey(q.route.a, q.route.b) === rkey(rec.a, rec.b); }); }
  FM.squadsOn = squadsOn;
  FM.brokenWhy = function (rec) {
    var f = st();
    var la = f.lost[rec.a], lb = f.lost[rec.b];
    if (la || lb) {
      var loss = la || lb, name = cname(la ? rec.a : rec.b);
      var who = FM.rivalById(typeof loss === 'string' ? loss : loss.rival);
      return name + U.jx(name, '을/를') + (who ? ' ' + who.name + '에 빼앗김' : ' 동맹항에서 잃음');
    }
    var qs = squadsOn(rec);
    if (!qs.length) return '배가 다니지 않는다';
    var ok = qs.filter(function (q) { return !q.routeBlocked && !(q.at && q.at.mode === 'hold') && !(G.Squads.problem(q)); });
    if (!ok.length) return qs[0].routeBlocked || (G.Squads.problem(qs[0])) || '항로가 막혔다';
    return null;
  };
  function sailedRoute(q, from, to) {
    var r = q.route;
    return r && ((from === r.a && to === r.b) || (from === r.b && to === r.a));
  }
  /** 한 구간(편도)이 쌓는 왕복 — 뱃길 10°가 한 왕복의 절반 (짧은 항로는 덜, 먼 항로는 더) */
  function legCredit(q, rec) {
    var k = K().route;
    if (!rec.len) {
      var d = 0;
      try { d = G.Squads.legDays(q, rec.a, rec.b) * Math.max(0.2, G.Squads.speed(q)); } catch (e) { d = 0; }
      if (!(d > 0)) { var A = city(rec.a), B = city(rec.b); d = A && B ? G.Geo.dist(A.lon, A.lat, B.lon, B.lat) * 1.3 : k.legDeg; }
      rec.len = Math.round(d * 10) / 10;
    }
    return 0.5 * U.clamp(rec.len / k.legDeg, k.legMin, k.legMax);
  }
  FM.legCredit = legCredit;
  /** 우리 상선대가 항구에 닿았다 (js/systems/squads.js finishVisit) — 단골 덤(금화)을 돌려준다 */
  FM.onSquadVisit = function (q, from, to, profit) {
    if (!FM.founded() || q.company || q.kind !== 'merchant') return 0;
    var k = K();
    addMe(to, k.inf.legPts);
    if (!sailedRoute(q, from, to)) return 0;
    var rec = ensureRoute(q.route.a, q.route.b);
    if (FM.brokenWhy(rec)) return 0;
    var before = FM.starOf(rec.n);
    rec.n = r2(rec.n + legCredit(q, rec) * (FM.tier(to) === 2 ? k.route.allyK : 1));
    rec.last = today();
    var after = FM.starOf(rec.n);
    if (after > before) {
      var t = cname(rec.a) + ' ⇄ ' + cname(rec.b) + ' 교역로가 ' + '★'.repeat(after) + U.jx('★', '이/가') + ' 되었다 — 이익 +' + Math.round(k.route.bonus[after - 1] * 100) + '%.';
      q.alerts = (q.alerts || []).concat([{ icon: 'star', text: q.name + ': ' + t }]);
      log(t);
    }
    var b = FM.bonusOf(rec), extra = profit > 0 && b > 0 ? Math.round(profit * b) : 0;
    if (extra) FM.bookAdd('bonus', extra);
    return extra;
  };
  FM.onRaid = function (q, from, to) {
    if (!FM.founded() || q.company || !sailedRoute(q, from, to)) return;
    var rec = FM.route(q.route.a, q.route.b); if (rec) rec.n = Math.max(0, rec.n - K().route.raidLoss);
  };
  function tickRoutes(out) {
    var f = st(), s = S(), T = K().route.stars, D = K().route.dropDays;
    Object.keys(f.routes).forEach(function (key) {
      var rec = f.routes[key], why = FM.brokenWhy(rec), nm = cname(rec.a) + ' ⇄ ' + cname(rec.b);
      if (!why) {
        if (rec.brk && squadsOn(rec).length) out.push({ icon: 'anchor', text: nm + ' 교역로가 다시 이어졌다 (' + '★'.repeat(FM.starOf(rec.n)) + ').' });
        rec.brk = 0; rec.drop = 0; return;
      }
      if (!rec.brk) {
        rec.brk = s.day; rec.drop = s.day;
        if (squadsOn(rec).length) out.push({ icon: 'skull', text: '【교역로 끊김】 ' + nm + ' — ' + why + '. 석 달마다 ★이 하나씩 떨어진다.' });
        return;
      }
      if (s.day - rec.drop < D) return;
      rec.drop = s.day;
      var star = FM.starOf(rec.n);
      if (star <= 1) { if (rec.n > 0) rec.n = 0; if (!squadsOn(rec).length) delete f.routes[key]; return; }
      rec.n = T[star - 2];
      if (squadsOn(rec).length || star >= 3) out.push({ icon: 'skull', text: nm + ' 교역로가 끊긴 채 석 달이 지나 ' + '★'.repeat(star - 1) + U.jx('★', '으로/로') + ' 내려앉았다 (' + why + ').', line: true });
    });
  }

  // ================================================================ 본부 사수 · 상관 수익 · 적자 경보 (달마다)
  /** 본부·지사의 내 몫이 keep% 아래면 회사 금고로 지분을 사서 지킨다 */
  function defendHomes(out) {
    var f = st(), k = K().home, H = FM.homes();
    Object.keys(H).forEach(function (key) {
      var cid = +key, sh = FM.shares(cid), me = sh.total > 0 ? sh.me / sh.total * 100 : 0;
      if (me >= k.keep) { delete f.told['broke' + cid]; return; }
      var want = Math.max(0, (0.6 * sh.total - sh.me) / 0.4), pts = Math.min(k.maxPts, want), cost = Math.round(pts * k.cost * FM.era());
      var have = FM.treasury();
      if (have < cost) { pts = have / (k.cost * FM.era()); cost = Math.floor(have); }
      if (pts < 0.5) {
        if (!f.told['broke' + cid]) { f.told['broke' + cid] = 1; out.push({ icon: 'coin', text: '회사 금고가 비어 ' + cname(cid) + ' ' + (H[key] === 'branch' ? '지사' : '본부') + '를 지킬 돈이 없다 (영향력 ' + Math.round(me) + '%). 본부 금고에 돈을 넣으십시오.' }); }
        return;
      }
      treasuryAdd(-cost); addInv(cid, pts);
      FM.bookAdd('defense', -cost);
    });
  }
  /** 우호항·동맹항의 상관 수익을 회사 금고로 */
  function collectIncome() {
    var f = st(), sum = 0;
    Object.keys(f.ally).forEach(function (cid) {
      var v = FM.portIncome(+cid); if (!v) return;
      var e = row(+cid); e.inc = v; sum += v;
    });
    Object.keys(f.inf).forEach(function (cid) { if (!f.ally[cid] && f.inf[cid].inc) delete f.inf[cid].inc; });
    if (sum > 0) { treasuryAdd(sum); FM.bookAdd('income', sum); }
    return sum;
  }
  /** 함대의 한 달 순익(임금 포함)을 장부에 적고, 석 달 합이 적자인 달이 이어지면 짐을 바꾸고 알린다 */
  function squadLedger(out) {
    var L = K().loss;
    FM.squads().forEach(function (q) {
      var net = Math.round((q.lastMonth || 0) - (G.Squads.wage ? G.Squads.wage(q) : 0));
      q.pl = (q.pl || []).concat([net]).slice(-12);
      FM.bookAdd('squads', net);
      if (q.kind !== 'merchant') return;
      var three = U.sum(q.pl.slice(-3), function (v) { return v; });
      q.lossM = q.pl.length >= 3 && three < 0 ? (q.lossM || 0) + 1 : 0;
      if (q.lossM === L.months && q.route && (q.route.ga !== 'auto' || (q.route.gb && q.route.gb !== 'auto'))) {
        q.route.ga = 'auto'; if (q.route.gb) q.route.gb = 'auto';
        out.push({ icon: 'coin', text: q.name + ': 석 달 내리 적자라 실을 짐을 「알아서 — 가장 남는 물건」으로 바꿨다.' });
      }
      q.blockM = q.routeBlocked ? (q.blockM || 0) + 1 : 0;
      var why = q.blockM >= L.block ? 'block' : q.lossM >= L.alarm ? 'loss' : null;
      if (why && !(q.rerouteM != null && monthNo() - q.rerouteM < L.again)) {
        q.rerouteM = monthNo();
        var nr = FM.betterRoute(q);
        if (nr) {
          var oldTxt = q.route ? cname(q.route.a) + '⇄' + cname(q.route.b) : '항로 없음';
          var blockTxt = q.routeBlocked || '출항할 수 없다';
          G.Squads.setRoute(q, nr.a, nr.b, 'auto', 'auto');
          q.lossM = 0; q.pl = []; q.blockM = 0;
          var t = '【회사 서기】 ' + q.name + ': ' + (why === 'block' ? blockTxt + ' — 두 달째 출항하지 못해' : '여섯 달 내리 적자라') + ' ' + oldTxt + ' 항로를 접고 ' + cname(nr.a) + '⇄' + cname(nr.b) + ' 항로로 바꿨다 (편도 ' + nr.leg + '일 · 한 왕복 어림 이익 ' + U.num(nr.profit) + '닢). 장부 「함대」에서 다시 바꿀 수 있다.';
          out.push({ icon: 'coin', text: t });
          st().year.ev.push(q.name + ' 항로 변경 → ' + cname(nr.a) + '⇄' + cname(nr.b));
          return;
        }
      }
      if (q.lossM === L.alarm) out.push({ icon: 'coin', text: '【적자 사업】 ' + q.name + U.jx(q.name, '이/가') + ' 여섯 달 내리 적자다 — 서기도 더 나은 항로를 찾지 못했다. 회사 장부 「함대」에서 형편을 보고 항로를 바꾸거나 해산을 생각하십시오.' });
    });
  }
  function monthNo() { var d = S().date; return d.y * 12 + d.m; }
  /** 회사 서기가 고르는 더 남는 항로 {a, b, leg, profit, perMonth} — 없으면 null */
  FM.betterRoute = function (q) {
    var SQ = G.Squads, L = K().loss, f = st(), base = city(q.base); if (!SQ || !SQ.roundTrip || !base) return null;
    var set = {};
    [q.base].concat(Object.keys(f.ally), Object.keys(FM.homes()), q.route ? [q.route.a, q.route.b] : []).forEach(function (cid) { set[+cid] = 1; });
    (S().known || []).forEach(function (cid) { var c = city(cid); if (c && (c.size || 1) >= 2) set[cid] = 1; });
    function dist(cid) { var c = city(cid); return G.Geo.dist(c.lon, c.lat, base.lon, base.lat) - (f.ally[cid] ? 8 : 0); }
    // 본부에서 reach° 안만 (다른 바다의 동맹항으로 빈 배를 끌고 가지 않는다)
    var ports = Object.keys(set).map(Number).filter(function (cid) { var c = city(cid); return c && portOk(c) && !SQ.portProblem(cid) && G.Geo.dist(c.lon, c.lat, base.lon, base.lat) <= L.reach; })
      .sort(function (a, b) { return dist(a) - dist(b); }).slice(0, L.ports);
    var wage = SQ.wage(q), cur = null, best = null;
    function score(a, b) {
      if (SQ.routeProblem(a, b)) return null;
      var leg = SQ.legDays(q, a, b); if (leg > L.maxDays) return null;
      var rt = SQ.roundTrip(q, a, b), k = (f.ally[a] === 2 || f.ally[b] === 2) ? 1.1 : 1;
      return { a: a, b: b, leg: leg, profit: Math.round(rt.profit), perMonth: rt.profit * k * 30 / Math.max(1, rt.days) };
    }
    if (q.route && !q.routeBlocked) cur = score(q.route.a, q.route.b);
    for (var i = 0; i < ports.length; i++) for (var j = i + 1; j < ports.length; j++) {
      var x = score(ports[i], ports[j]); if (!x) continue;
      if (q.route && ((x.a === q.route.a && x.b === q.route.b) || (x.a === q.route.b && x.b === q.route.a))) continue;
      if (!best || x.perMonth > best.perMonth) best = x;
    }
    if (!best || best.perMonth < wage * L.minK) return null;
    if (cur && best.perMonth < Math.max(cur.perMonth, 0) * L.better) return null;
    return best;
  };
  FM.lossAlarm = function (q) { return (q.lossM || 0) >= K().loss.alarm; };
  function closeBook(s) {
    var f = st(), b = f.book, d = s.date, ym = d.m === 1 ? (d.y - 1) * 100 + 12 : d.y * 100 + d.m - 1;
    var rec = Object.assign({ ym: ym }, b.cur);
    rec.net = U.sum(Object.keys(b.cur).filter(function (k) { return k !== 'bonus' && k !== 'raid'; }), function (k) { return b.cur[k]; });   // 단골 덤·습격 피해는 함대 순익 안에 이미 들어 있다
    rec.cash = FM.treasury();
    b.hist.push(rec); while (b.hist.length > K().bookKeep) b.hist.shift();
    b.cur = {};
  }

  // ================================================================ ③ 경쟁사
  FM.rivalById = function (id) { var f = st(); return f.rivals.filter(function (r) { return r.id === id; })[0] || null; };
  FM.alive = function () { return st().rivals.filter(function (r) { return !r.dead; }); };
  function rivalPorts(r) {
    if (r.dead) return [];
    if (r.real) {
      var co = G.COMPANY[r.real]; if (!co || !G.Company || !G.Company.active(co)) return [];
      return [co.hq].concat(G.Company.posts(co).map(function (p) { return p.c; })).concat(Object.keys(r.extra || {}).map(Number))
        .filter(function (cid, i, a) { return a.indexOf(cid) === i && portOk(city(cid)); });
    }
    return r.home != null ? [r.home] : [];
  }
  FM.rivalPorts = rivalPorts;
  function rivalZones(r) {
    var z = {}; rivalPorts(r).forEach(function (cid) { var zz = zoneOf(city(cid)); if (zz) z[zz] = 1; });
    if (r.zone) z[r.zone] = 1;
    return Object.keys(z);
  }
  FM.rivalZones = rivalZones;
  /** 상선대 수 — 역사 회사: 시대 곡선 × √형편 + 합병해 얻은 것 − 해적에게 잃은 것 · 가상 회사: 제 것 */
  function interp(T, y) {
    if (!T || !T.length) return 0;
    if (y <= T[0][0]) return T[0][1];
    for (var i = 1; i < T.length; i++) if (y <= T[i][0]) { var a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); }
    return T[T.length - 1][1];
  }
  FM.fleets = function (r) {
    if (r.dead) return 0;
    if (r.real) {
      var y = S().date.y + (S().date.m - 1) / 12, h = G.Company && G.Company.health ? G.Company.health(r.real) : 1;
      return Math.max(1, Math.round(interp(K().realFleets[r.real], y) * Math.sqrt(Math.max(0.2, h)) + (r.addF || 0) - (r.lossF || 0)));
    }
    return Math.max(0, r.fleets == null ? 1 : r.fleets);
  };
  /** 사수 항구 — 역사 회사: 본부 + 상선대 8척마다 큰 상관 하나(최대 4) + 합병한 본거지 · 가상 회사: 본거지 */
  FM.keepPorts = function (r) {
    if (r.dead) return [];
    if (!r.real) return r.home != null && portOk(city(r.home)) ? [r.home] : [];
    var co = G.COMPANY[r.real], kp = K().rival.keepPorts, n = Math.min(kp[2], kp[0] + Math.ceil(FM.fleets(r) / kp[1]));
    var posts = G.Company.posts(co).map(function (p) { return p.c; }).filter(function (cid) { return portOk(city(cid)) && cid !== co.hq; })
      .sort(function (a, b) { return (city(b).size || 1) - (city(a).size || 1); });
    // 본부를 함께 쓰는 같은 나라 회사(런던의 머스코비·레반트·동인도)는 서로 다투지 않는다 — 상선대가 가장 많은 회사가 본부를 맡는다
    var senior = FM.alive().filter(function (x) { return x.real && G.COMPANY[x.real] && G.COMPANY[x.real].hq === co.hq; }).sort(function (a, b) { return FM.fleets(b) - FM.fleets(a); })[0];
    var out = portOk(city(co.hq)) && (!senior || senior === r) ? [co.hq] : [];
    out = out.concat(posts.slice(0, Math.max(0, n - out.length)));
    Object.keys(r.extra || {}).forEach(function (cid) { cid = +cid; if (out.indexOf(cid) < 0 && portOk(city(cid))) out.push(cid); });
    return out;
  };
  FM.budget = function (r) { var k = K().rival; return r.vigor * k.push + FM.fleets(r) * k.perFleet; };
  FM.rivalsHere = function () {
    var zs = FM.zones();
    return FM.alive().filter(function (r) { return rivalZones(r).some(function (z) { return zs.indexOf(z) >= 0; }); }).sort(function (a, b) { return FM.budget(b) - FM.budget(a); });
  };
  FM.allyCount = function (r) { var f = st(); return Object.keys(f.rally).filter(function (cid) { return f.rally[cid] === r.id; }).length; };
  FM.myAllies = function () { var f = st(); return Object.keys(f.ally).filter(function (cid) { return f.ally[cid] === 2; }).map(Number); };
  /** 이 회사의 나라 기호 (PT·ES·EN·NL·FR…) */
  function natCode(r) {
    if (r.real) { var co = G.COMPANY[r.real]; return co && G.Influence ? G.Influence.code(co.nation) : null; }
    var g = G.SEA_GROUPS && G.SEA_GROUPS[r.nat];
    return g && G.Influence ? G.Influence.code(g.al[0]) || r.nat : r.nat;
  }
  /** 두 회사(또는 회사와 제독)가 싸우는 사이인가 — 나라끼리 전쟁 · 역사의 회사끼리 싸움 */
  function atWar(a, b) {
    var ca = a === 'me' ? (G.Colony && G.Colony.natCode ? G.Colony.natCode() : null) : natCode(a), cb = b === 'me' ? (G.Colony && G.Colony.natCode ? G.Colony.natCode() : null) : natCode(b);
    if (ca && cb && ca !== cb && G.Rel && G.Rel.atWar) { try { if (G.Rel.atWar(ca, cb)) return true; } catch (e) { /* */ } }
    var W = (G.BALANCE.company && G.BALANCE.company.rivalWars) || [], t = today();
    var ia = a !== 'me' && a.real, ib = b !== 'me' && b.real;
    return !!(ia && ib && W.some(function (w) { return t >= w[2] && t < w[3] && ((w[0] === ia && w[1] === ib) || (w[0] === ib && w[1] === ia)); }));
  }
  FM.atWar = atWar;
  function syncReal(out) {
    if (!G.Company || !G.COMPANIES) return;
    var f = st(), zs = FM.founded() ? FM.zones() : [];
    G.COMPANIES.forEach(function (co) {
      if (!G.Company.active(co) || FM.rivalById('co:' + co.id)) return;
      var r = { id: 'co:' + co.id, real: co.id, name: co.name, short: co.short, nation: co.nation, mood: K().realMood[co.id] || 'grow',
        vigor: realTarget(co), born: today(), extra: {}, addF: 0, lossF: 0 };
      f.rivals.push(r);
      var here = rivalZones(r).some(function (z) { return zs.indexOf(z) >= 0; });
      var t = co.name + U.jx(co.name, '이/가') + ' ' + f.name + '의 경쟁사 명단에 올랐다 — 상선대 ' + FM.fleets(r) + ' · ' + K().moodName[r.mood] + ' (' + K().moodDesc[r.mood] + ').';
      if (out && FM.founded() && here) out.push({ icon: 'seal', text: t, line: true });
      else if (FM.founded()) seaLog(t);
    });
  }
  function realTarget(co) {
    var h = G.Company && G.Company.health ? G.Company.health(co) : 1;
    return U.clamp(Math.round(50 * h), 20, 90);
  }

  // ---------------------------------------------------------------- 가상의 회사 · 대표 (고용되지 않은 유럽·아시아 항해사)
  var BASE0 = {};
  function statsOf(d) { return { st: (d.st || []).slice(), sk: Object.assign({}, d.sk || {}) }; }
  function restoreAll() {
    Object.keys(BASE0).forEach(function (id) { var d = G.MATE[id], o = BASE0[id]; if (d) { d.st = o.st.slice(); d.sk = Object.assign({}, o.sk); } });
    BASE0 = {};
  }
  function applyBoost(id) {
    var s = S(), b = s.firm && s.firm.boost[id], d = G.MATE[id]; if (!b || !d) return;
    var def = s.wander && s.wander.defs && s.wander.defs[id], o;
    if (def) {
      if (!b.base) {
        // 초기 작업본 일지에는 보너스가 반영된 철새 정의가 저장된다.
        b.base = statsOf(def);
        b.base.st = b.base.st.map(function (v, i) { return v == null ? v : v - ((b.st && b.st[i]) || 0); });
        Object.keys(b.sk || {}).forEach(function (sk) { b.base.sk[sk] = Math.max(0, (b.base.sk[sk] || 0) - b.sk[sk]); });
        def.st = b.base.st.slice();
        def.sk = Object.assign({}, b.base.sk);
      }
      if (d === def) {
        var i = G.MATES.indexOf(d);
        d = G.MATE[id] = Object.assign({}, def);
        if (i >= 0) G.MATES[i] = d;
      }
      o = b.base;
    } else {
      if (!BASE0[id]) BASE0[id] = statsOf(d);
      o = BASE0[id];
    }
    d.st = o.st.map(function (v, i) { return v == null ? v : Math.min(99, v + ((b.st && b.st[i]) || 0)); });
    d.sk = Object.assign({}, o.sk);
    Object.keys(b.sk || {}).forEach(function (sk) { d.sk[sk] = Math.min(3, (o.sk[sk] || 0) + b.sk[sk]); });
  }
  FM.apply = function () {
    restoreAll();
    var s = S(), f = s && s.firm; if (!f || !f.boost) return;
    Object.keys(f.boost).forEach(applyBoost);
  };
  FM.baseStats = function (id) {
    var f = S() && S().firm, b = f && f.boost && f.boost[id];
    return (b && b.base) || BASE0[id] || null;
  };
  FM.isBoss = function (id) { var s = S(), f = s && s.firm; return !!(f && Array.isArray(f.rivals) && f.rivals.some(function (r) { return !r.dead && r.boss === id; })); };
  function natGroup(d) { return G.Captains && G.Captains.natOfMate ? G.Captains.natOfMate(d) : null; }
  function westOrAsia(nat) { return G.FIRM_WEST.indexOf(nat) >= 0 || G.FIRM_ASIA.indexOf(nat) >= 0; }
  function unhired(d, y) {
    var s = S();
    if (!d || d.witch || d.tale || d.eventOnly || d.noWander || d.id === 'rocco') return false;
    if (s.flags['gone_' + d.id] || FM.isBoss(d.id)) return false;
    if (s.mates.some(function (m) { return m && m.id === d.id; })) return false;
    if (G.Squads && G.Squads.has(d.id)) return false;
    if (R.isSpouse && R.isSpouse(d.id)) return false;
    if (s.capRoster && s.capRoster.prom && s.capRoster.prom[d.id]) return false;
    return d.wd ? true : (G.Frontier && G.Frontier.mateReady ? G.Frontier.mateReady(d, y) : !!(d.y && y >= d.y[0] && y <= d.y[1]));
  }
  FM.unhired = unhired;
  function famName(d, nat) {
    var parts = String(d.name || '').split(/\s+/).filter(Boolean);
    if (G.FIRM_WEST.indexOf(nat) >= 0) return parts[parts.length - 1] || d.name;
    if (nat === 'CN' || nat === 'KR') return parts.length > 1 ? parts[0] : String(d.name).charAt(0);
    return parts[0] || d.name;
  }
  function firmNamePatterns(nat) {
    var t = G.FIRM_RIVAL_NAMES;
    return G.FIRM_WEST.indexOf(nat) >= 0 ? t.eu : t[nat] || t.as;
  }
  function firmNameFor(d, nat, used) {
    var list = firmNamePatterns(nat), fam = famName(d, nat);
    var opts = list.map(function (t) { return t.replace('{fam}', fam); }).filter(function (n) { return used.indexOf(n) < 0; });
    return opts.length ? U.pick(opts) : fam + ' 상회 ' + (used.length + 1);
  }
  // 옛 일지의 회사 이름은 바꾸지 않고, 대표와 지을 때 쓴 틀로 화면의 이름만 옮긴다.
  FM.rivalName = function (r, short) {
    var name = short && r.short || r.name;
    if (!r.boss || !r.bossName || G.I18N.isKo()) return G.I18N.tx(name);
    var native = famName({ name: r.bossName }, r.nat);
    var localized = G.I18N.tx(r.bossName);
    if (localized === r.bossName) return G.N(name);
    var localizedName = G.FIRM_WEST.indexOf(r.nat) >= 0 ? localized.replace(/・/g, ' ') : localized;
    var fam = famName({ name: localizedName }, r.nat);
    var pattern = firmNamePatterns(r.nat).find(function (t) { return t.replace('{fam}', native) === name; });
    if (pattern) return G.T(pattern, { fam: fam });
    var prefix = native + ' 상회 ';
    return name.indexOf(prefix) === 0 ? G.T('{fam} 상회 {n}', { fam: fam, n: name.slice(prefix.length) }) : G.N(name);
  };
  FM.localText = function (text) {
    if (!text || G.I18N.isKo()) return text;
    var f = st();
    (f && f.rivals || []).filter(function (r) { return r.name && text.indexOf(r.name) >= 0; })
      .sort(function (a, b) { return b.name.length - a.name.length; }).forEach(function (r) {
        text = text.split(r.name).join(FM.rivalName(r));
      });
    return G.I18N.tx(text);
  };
  function homePortIn(zone, d) {
    var at = G.MateMove && G.MateMove.where ? G.MateMove.where(d.id) : null;
    var s = S(), H = FM.homes(), taken = FM.alive().map(function (r) { return r.home; });
    var realAt = function (cid) { return FM.alive().some(function (r) { return r.real && rivalPorts(r).indexOf(cid) >= 0; }); };
    var okHome = function (c) { return portOk(c) && zoneOf(c) === zone && c.colony == null && !c.lair && !H[c.id] && taken.indexOf(c.id) < 0 && !realAt(c.id); };
    if (at && okHome(at) && (at.size || 1) <= 4) return at.id;
    // 역사 회사의 본부·상관이 아닌 중간 크기 항구 (지킬 수 있는 곳)
    var cand = G.CITY_DATA.filter(function (c) { return okHome(c) && (c.size || 1) >= 2 && (c.size || 1) <= 3 && s.known.indexOf(c.id) >= 0; });
    if (!cand.length) cand = G.CITY_DATA.filter(function (c) { return okHome(c) && (c.size || 1) >= 2; });
    return cand.length ? U.pick(cand).id : null;
  }
  function spawnVirtual(zone, out) {
    var s = S(), f = st(), y = s.date.y, seen = (s.capRoster && s.capRoster.seen) || {}, k = K().rival;
    var all = G.MATES.filter(function (d) { var nat = natGroup(d); return nat && westOrAsia(nat) && unhired(d, y); });
    function inZone(d) { var c = G.MateMove && G.MateMove.where ? G.MateMove.where(d.id) : null; return c && zoneOf(c) === zone; }
    var pool = all.filter(function (d) { return inZone(d) && seen[d.id] != null && y - seen[d.id] >= k.unhiredYears; });
    if (!pool.length) pool = all.filter(inZone);
    if (!pool.length) pool = all;
    if (!pool.length) return null;
    var d = U.pick(pool), nat = natGroup(d), home = homePortIn(zone, d);
    if (home == null) return null;
    f.seq = (f.seq || 0) + 1;
    var used = f.rivals.map(function (r) { return r.name; });
    var grp = G.SEA_GROUPS && G.SEA_GROUPS[nat];
    var r = { id: 'v' + f.seq, real: null, name: firmNameFor(d, nat, used), boss: d.id, bossName: d.name, nat: nat, nation: grp ? grp.al[0] : null,
      zone: zone, home: home, mood: U.weighted(['grow', 'bite', 'raid'], function (m) { return m === 'grow' ? 4 : m === 'bite' ? 3 : 2; }),
      vigor: U.ri(k.vigorStart[0], k.vigorStart[1]), fleets: U.ri(k.virtFleets[0], k.virtFleets[1]), born: today(), routes: [] };
    r.short = r.name;
    var hc = city(home), nR = U.ri(k.routes[0], k.routes[1]);
    var far = G.CITY_DATA.filter(function (c) { if (!portOk(c) || c.id === home || c.colony != null || c.lair) return false; var dd = G.Geo.dist(hc.lon, hc.lat, c.lon, c.lat); return dd >= k.routeDist[0] && dd <= k.routeDist[1]; });
    for (var i = 0; i < nR && far.length; i++) { var t = far.splice(Math.floor(Math.random() * far.length), 1)[0]; r.routes.push({ a: home, b: t.id, star: U.ri(1, 2) }); }
    f.rivals.push(r);
    f.boost[d.id] = { st: k.boost.st.slice(), sk: Object.assign({}, k.boost.sk) };
    if (s.wander && s.wander.defs && s.wander.defs[d.id]) f.boost[d.id].base = statsOf(s.wander.defs[d.id]);
    applyBoost(d.id);
    s.flags['gone_' + d.id] = 1;
    var t2 = (d.wd ? '철새 ' : '항해사 ') + d.name + U.jx(d.name, '이/가') + ' ' + cname(home) + '에서 「' + r.name + '」' + U.jx(r.name, '을/를') + ' 세웠다 — 술집에서 일자리를 기다리던 사람이 대표가 되어 지력·매력이 오르고 회계·웅변이 늘었다. ' +
      K().moodName[r.mood] + ' · 상선대 ' + r.fleets + ' · 본거지 ' + cname(home) + U.jx(cname(home), '을/를') + ' 지킨다.';
    if (out) out.push({ icon: 'seal', text: t2, line: true });
    log(t2);
    return r;
  }
  FM.spawnVirtual = spawnVirtual;
  function releaseBoss(r) {
    var s = S(); if (!r.boss) return;
    delete s.flags['gone_' + r.boss];
    if (G.MateMove && portOk(city(r.home))) {
      var d = G.MATE[r.boss];
      if (d && d.wd) {
        var stays = s.mateRumorStay || (s.mateRumorStay = {});
        stays[r.boss] = { city: r.home, until: s.day + G.BALANCE.wander.rumorStayDays };
      }
      G.MateMove.locs()[r.boss] = r.home;
    }
    if (s.capRoster && s.capRoster.seen) s.capRoster.seen[r.boss] = s.date.y;
  }
  /** 무너진다 (기세 0 — 해적단·사건) : 대표는 철새가 되고, 남은 장부는 offerDays 동안 매물로 남는다 */
  function collapse(r, out) {
    var f = st();
    r.dead = today(); r.vigor = 0; r.focus = null; r.focus2 = null;
    if (!r.sale) r.sale = S().day;
    r.remnant = true;
    Object.keys(f.inf).forEach(function (cid) { var e = f.inf[cid]; if (e.r && e.r[r.id]) { (r.left = r.left || {})[cid] = e.r[r.id]; delete e.r[r.id]; } });
    releaseBoss(r);
    f.year.fell.push(r.name);
    var t = '「' + r.name + '」' + U.jx(r.name, '이/가') + ' 무너졌다! ' + (r.bossName ? '대표였던 ' + r.bossName + U.jx(r.bossName, '은/는') + ' 회사를 잃고 ' + cname(r.home) + '의 술집을 떠돈다 — 대표 시절에 오른 능력 그대로 부하로 맞을 수 있다. ' : '') +
      '남은 장부와 교역로는 반년 동안 매물로 남는다.';
    out.push({ icon: 'skull', text: t });
    log(t);
  }
  FM.collapse = collapse;
  /** 매물로 내놓는다 (살아 있는 채로 — 기세가 오래 바닥) */
  function putOnSale(r, out) {
    if (r.sale || r.real) return;
    r.sale = S().day;
    var zs = FM.zones(), here = rivalZones(r).some(function (z) { return zs.indexOf(z) >= 0; });
    var t = '「' + r.name + '」' + U.jx(r.name, '이/가') + ' 기울어 매물로 나왔다 — 반년 안에 아무도 사지 않으면 ' + (mergerFor(r) ? '「' + mergerFor(r).name + '」' + U.jx(mergerFor(r).name, '이/가') + ' 합병할 것이다' : '문을 닫을 것이다') + '. (회사 장부 「경쟁사」)';
    if (here && FM.founded()) out.push({ icon: 'seal', text: t }); else seaLog(t);
  }
  /** 합병할 역사 회사: 같은 바다에 자리 잡은 회사 가운데 같은 나라 → 상선대가 많은 회사 */
  function mergerFor(r) {
    var zs = rivalZones(r), code = natCode(r);
    var L = FM.alive().filter(function (x) { return x.real && rivalZones(x).some(function (z) { return zs.indexOf(z) >= 0; }); });
    if (!L.length) return null;
    L.sort(function (a, b) { return ((natCode(b) === code) - (natCode(a) === code)) || FM.fleets(b) - FM.fleets(a); });
    return L[0];
  }
  FM.mergerFor = mergerFor;
  function merge(r, into, out) {
    var f = st();
    var wasDead = !!r.dead;
    r.dead = r.dead || today(); r.merged = into.id; r.focus = null; r.focus2 = null; r.sold = 'merged';
    into.addF = (into.addF || 0) + Math.max(1, r.fleets || 1);
    into.extra = into.extra || {};
    if (r.home != null && portOk(city(r.home))) into.extra[r.home] = K().rival.realBase.post;
    Object.keys(f.inf).forEach(function (cid) { var e = f.inf[cid]; if (e.r && e.r[r.id]) { e.r[into.id] = r2((e.r[into.id] || 0) + e.r[r.id]); delete e.r[r.id]; } });
    Object.keys(r.left || {}).forEach(function (cid) { var e = row(+cid); e.r[into.id] = r2((e.r[into.id] || 0) + r.left[cid]); });
    r.left = {};
    if (!wasDead && r.boss) { r.bossTo = into.id; }   // 대표는 그 회사의 이사가 된다 (술집에 돌아오지 않는다)
    f.year.fell.push(r.name);
    var zs = FM.zones(), here = rivalZones(r).some(function (z) { return zs.indexOf(z) >= 0; });
    var t = '「' + r.name + '」' + U.jx(r.name, '이/가') + ' 「' + into.name + '」에 합병되었다 — 상선대와 ' + cname(r.home) + '의 거점이 넘어갔다' + (r.bossTo ? ', 대표 ' + r.bossName + U.jx(r.bossName, '은/는') + ' 그 회사의 이사가 되었다' : '') + '.';
    if (here && FM.founded()) out.push({ icon: 'seal', text: t }); else seaLog(t);
    log(t);
  }
  FM.merge = merge;
  /** 인수 제안이 살아 있는 회사 */
  FM.offers = function () {
    var s = S(), days = K().rival.offerDays;
    return st().rivals.filter(function (r) { return !r.real && r.sale != null && r.sold !== 'me' && r.sold !== 'merged' && !r.merged && s.day - r.sale <= days; });
  };
  FM.acquirePrice = function (r) {
    var k = K().rival.acquire, n = (r.routes || []).length, fl = r.remnant ? 0 : Math.max(1, r.fleets || 1);
    var v = (k.base + k.perRoute * n + k.perFleet * fl) * FM.era() * (r.remnant ? 0.6 : 1);
    return Math.round(v / 100) * 100;
  };
  /** 인수: 본거지가 지사가 되고, 영향력·교역로(★)를 넘겨받고, 살아 있는 회사면 대표가 부하가 된다 */
  FM.acquire = function (r) {
    var s = S(), f = st(), k = K().rival, price = FM.acquirePrice(r);
    if (FM.offers().indexOf(r) < 0 || s.player.gold < price) return false;
    s.player.gold -= price; r.sold = 'me';
    FM.bookAdd('acquire', -price);
    var alive = !r.dead;
    // 영향력: 살아 있으면 지금 점수, 무너졌으면 남은 장부
    var pts = {};
    Object.keys(f.inf).forEach(function (cid) { var e = f.inf[cid]; if (e.r && e.r[r.id]) { pts[cid] = e.r[r.id]; delete e.r[r.id]; } });
    Object.keys(r.left || {}).forEach(function (cid) { pts[cid] = (pts[cid] || 0) + r.left[cid]; });
    if (r.home != null) pts[r.home] = (pts[r.home] || 0) + K().rival.virtBase;
    Object.keys(pts).forEach(function (cid) { addInv(+cid, pts[cid] * k.infKeep); });
    r.left = {};
    // 지사
    var branch = null;
    if (r.home != null && portOk(city(r.home)) && !FM.homes()[r.home]) { branch = r.home; f.branch[r.home] = { rid: r.id, day: today() }; }
    // 교역로: 살아 있으면 ★ 그대로(최소 2), 무너졌으면 하나 덜(최소 1)
    var got = [];
    (r.routes || []).forEach(function (rt) {
      if (!portOk(city(rt.a)) || !portOk(city(rt.b))) return;
      var keep = alive ? Math.max(2, rt.star) : Math.max(1, rt.star - 1), rec = ensureRoute(rt.a, rt.b), n = K().route.stars[keep - 1];
      if (rec.n < n) rec.n = n;
      got.push(cname(rt.a) + '⇄' + cname(rt.b) + ' ' + '★'.repeat(FM.starOf(rec.n)));
    });
    // 대표: 살아 있는 회사를 사면 제독의 부하가 된다 (자리가 없으면 지사장으로 남는다 — 지사 수익 ×1.2)
    var boss = null;
    if (alive && r.boss && G.MATE[r.boss]) {
      r.dead = today();
      var room = s.mates.length < (G.MAX_MATES || 8);
      if (room && !(G.Arslan && G.Arslan.refuses(r.boss)) &&
          G.State.recruitMate(s, { id: r.boss, role: 'none', joined: s.day, loyal: 70 }, 'event')) {
        delete s.flags['gone_' + r.boss];
        boss = { name: r.bossName, joined: true };
      } else {
        if (branch != null) f.branch[branch].boss = r.boss;
        boss = { name: r.bossName, joined: false };
      }
    } else if (alive) r.dead = today();
    f.year.ev.push(r.name + ' 인수');
    log(f.name + U.jx(f.name, '이/가') + ' 「' + r.name + '」' + U.jx(r.name, '을/를') + ' 금화 ' + U.num(price) + '닢에 인수했다.' + (branch != null ? ' ' + cname(branch) + U.jx(cname(branch), '이/가') + ' 지사가 되었다.' : '') + (got.length ? ' 넘겨받은 교역로: ' + got.join(', ') : ''));
    if (branch != null) evalPort(branch, []);
    return { price: price, routes: got, branch: branch, boss: boss };
  };

  // ---------------------------------------------------------------- 달마다: 사수하고, 노리고, 해적단을 보낸다
  function playerFriendly(r) { return (r.truce && S().day < r.truce) || r.lent || (r.real && G.Company && G.Company.isMember && G.Company.isMember(r.real)); }
  FM.friendly = playerFriendly;
  /** 노릴 만한 항구 — 자리 잡은 항구에서 reach° 안의 큰 항구 · 지금 다투는 항구 (그 회사의 바다) */
  function candidates(r) {
    var f = st(), zs = rivalZones(r), own = rivalPorts(r), reach = K().rival.reach, out = {};
    Object.keys(f.inf).forEach(function (cid) { out[cid] = 1; });
    Object.keys(f.ally).forEach(function (cid) { out[cid] = 1; });
    var anchors = own.map(city).filter(Boolean);
    G.CITY_DATA.forEach(function (c) {
      if (!portOk(c) || (c.size || 1) < 3 || c.colony != null || c.lair) return;
      if (anchors.some(function (a) { return G.Geo.dist(a.lon, a.lat, c.lon, c.lat) <= reach; })) out[c.id] = 1;
    });
    var mates = r.real ? FM.alive().filter(function (x) { return x !== r && x.real && G.COMPANY[x.real] && G.COMPANY[r.real] && G.COMPANY[x.real].hq === G.COMPANY[r.real].hq; }) : [];
    var shared = mates.length ? G.COMPANY[r.real].hq : null;
    return Object.keys(out).map(Number).filter(function (cid) { var c = city(cid); return portOk(c) && zs.indexOf(zoneOf(c)) >= 0 && cid !== shared; });
  }
  /** 이 항구를 노리는 값 (전략) */
  function targetScore(r, cid, ownerOf) {
    var c = city(cid), x = FM.shares(cid), mine = FM.rivalPts(r, cid) / x.total * 100, owner = ownerOf[cid], k = K().rival;
    if (owner === r.id && mine > 65) return -1;                  // 이미 넉넉한 곳
    var v = (c.size || 1) * 2 + Math.random() * 3;
    var lead = x.list[0] ? x.list[0].v / x.total * 100 : 0, meShare = x.me / x.total * 100;
    var top = Math.max(lead, meShare);
    if (top - mine < 15) v += 4;                                  // 조금만 밀면 앞설 수 있는 곳
    if (!owner) v += r.mood === 'grow' ? 4 : 1;                   // 아무의 동맹항도 아닌 곳
    else if (owner !== r.id) {
      var enemy = owner === 'me' ? 'me' : FM.rivalById(owner);
      if (r.mood === 'bite') v += 5;
      if (enemy && atWar(r, enemy)) v += 6;                      // 전쟁 중인 나라의 회사
      if (owner === 'me' && playerFriendly(r)) return -1;
    }
    var near = 1e9; rivalPorts(r).forEach(function (p) { var a = city(p); if (a) near = Math.min(near, G.Geo.dist(a.lon, a.lat, c.lon, c.lat)); });
    if (near < 8) v += 3;
    v -= Math.min(8, near / 5);                                  // 멀리 있는 항구는 덜 노린다
    return v;
  }
  function chooseFocus(r, ownerOf, not) {
    var soft = playerFriendly(r), best = null, bv = 0, keep = FM.keepPorts(r);
    candidates(r).forEach(function (cid) {
      if (cid === not || keep.indexOf(cid) >= 0) return;   // 사수 항구는 지키기로 다룬다
      if (soft && FM.tier(cid)) return;
      var v = targetScore(r, cid, ownerOf);
      if (v > bv) { bv = v; best = cid; }
    });
    if (best == null) return null;
    return { c: best, left: U.ri(K().rival.focus[0], K().rival.focus[1]) };
  }
  function ownerMap() {
    var f = st(), m = {};
    Object.keys(f.rally).forEach(function (cid) { m[cid] = f.rally[cid]; });
    Object.keys(f.ally).forEach(function (cid) { if (f.ally[cid] === 2) m[cid] = 'me'; });
    return m;
  }
  function actRival(r, ownerOf) {
    var k = K().rival, soft = playerFriendly(r), B = FM.budget(r), used = 0;
    // 1. 사수: 사수 항구의 몫이 keep% 아래면 60%까지 (힘의 defend까지)
    FM.keepPorts(r).forEach(function (cid) {
      if (soft && FM.tier(cid)) return;
      var x = FM.shares(cid), mine = FM.rivalPts(r, cid), sh = mine / x.total * 100;
      if (sh >= k.keep) return;
      var need = Math.max(0, (0.6 * x.total - mine) / 0.4), give = Math.min(need, B * (r.real ? k.defend : k.defendVirt) - used);
      if (give > 0) { addRival(r, cid, give); used += give; }
    });
    // 2. 노림: 남는 힘을 노리는 항구에 (상선대가 많으면 두 곳)
    var left = Math.max(0, B - used);
    if (left <= 0.1) return;
    if (!r.focus || r.focus.left <= 0 || !portOk(city(r.focus.c)) || (soft && FM.tier(r.focus.c))) r.focus = chooseFocus(r, ownerOf, null);
    var two = FM.fleets(r) > k.targets[1];
    if (two && (!r.focus2 || r.focus2.left <= 0 || !portOk(city(r.focus2.c)) || (soft && FM.tier(r.focus2.c)) || (r.focus && r.focus2.c === r.focus.c))) r.focus2 = chooseFocus(r, ownerOf, r.focus && r.focus.c);
    if (!two) r.focus2 = null;
    var tg = [r.focus, r.focus2].filter(Boolean);
    if (!tg.length) return;
    var each = left * (r.mood === 'raid' ? 0.75 : 1) / tg.length;
    tg.forEach(function (t) { t.left--; addRival(r, t.c, each); });
  }
  /** 경쟁사의 해적단 — 경쟁사끼리 · 제독에게. 결과 [{icon, text}] (제독이 당한 일만 알린다) */
  function raids(out) {
    var f = st(), k = K().raid, zs = FM.zones(), ownerOf = ownerMap();
    var alive = FM.alive();
    alive.forEach(function (r) {
      // 잃은 상선대를 되찾는다
      if (r.lossF > 0 && (S().date.m % k.recover === 0)) r.lossF--;
      var wars = alive.filter(function (x) { return x !== r && atWar(r, x); });
      var p = k.base + (r.mood === 'raid' ? k.raid : 0) + (wars.length ? k.war : 0) + (r.real ? FM.fleets(r) / 10 * k.fleetK : 0);
      if (!U.chance(Math.min(k.max, p))) return;
      var rz = rivalZones(r), cands = [];
      alive.forEach(function (x) {
        if (x === r || !rivalZones(x).some(function (z) { return rz.indexOf(z) >= 0; })) return;
        var w = 1 + (atWar(r, x) ? 3 : 0) + ((r.focus && ownerOf[r.focus.c] === x.id) ? 2 : 0);
        cands.push({ t: x, w: w });
      });
      if (FM.founded() && !playerFriendly(r) && rz.some(function (z) { return zs.indexOf(z) >= 0; })) {
        var mq = FM.squads().filter(function (q) { return q.kind === 'merchant' && q.route && !G.Squads.problem(q) && [q.route.a, q.route.b].some(function (cid) { return rz.indexOf(zoneOf(city(cid))) >= 0; }); });
        if (mq.length) cands.push({ t: 'me', q: mq, w: 1 + (atWar(r, 'me') ? 3 : 0) + ((r.focus && ownerOf[r.focus.c] === 'me') ? 2 : 0) });
      }
      if (!cands.length) return;
      var pick = U.weighted(cands, function (c) { return c.w; });
      if (pick.t === 'me') raidPlayer(r, pick.q, out);
      else {
        var T = pick.t, cut = U.ri(k.vigor[0], k.vigor[1]);
        T.vigor = Math.max(T.real ? K().rival.realFloor : 0, T.vigor - cut);
        var lost = U.chance(k.fleetLoss);
        if (lost) { if (T.real) T.lossF = (T.lossF || 0) + 1; else T.fleets = Math.max(0, (T.fleets || 1) - 1); }
        r.vigor = Math.min(100, r.vigor + 1);
        seaLog('「' + r.name + '」의 해적단이 「' + T.name + '」의 상선을 털었다 — 기세 −' + cut + (lost ? ' · 상선대 하나를 잃었다' : '') + (atWar(r, T) ? ' (전쟁 중)' : ''));
      }
    });
  }
  function raidPlayer(r, qs, out) {
    var k = K().raid, q = U.pick(qs), f = st();
    var guard = FM.squads().some(function (p) { return p.kind === 'pirate' && !G.Squads.problem(p) && [q.route.a, q.route.b].some(function (cid) { return zoneOf(city(cid)) === p.zone; }); });
    if (guard && U.chance(k.guard)) {
      out.push({ icon: 'skull', text: '「' + r.name + '」의 해적단이 ' + q.name + U.jx(q.name, '을/를') + ' 노렸지만 우리 해적단이 쫓아냈다.', line: true });
      seaLog('「' + r.name + '」의 해적단이 우리 ' + q.name + U.jx(q.name, '을/를') + ' 노렸다 — 우리 해적단이 막았다');
      return;
    }
    var loot = Math.round(Math.min(Math.max(0, q.purse) * 0.3, U.rf(k.loot[0], k.loot[1]) * FM.era()));
    q.purse -= loot; q.profit = (q.profit || 0) - loot; q.monthProfit = (q.monthProfit || 0) - loot;
    FM.bookAdd('raid', -loot);
    var rec = FM.route(q.route.a, q.route.b); if (rec) rec.n = Math.max(0, rec.n - K().route.raidLoss);
    var sunk = null;
    if (U.chance(k.sink) && G.Squads.loseShip) { var sh = G.Squads.loseShip(q); if (sh) sunk = sh.name; }
    r.vigor = Math.min(100, r.vigor + 1);
    var t = '【습격】 「' + r.name + '」의 해적단이 ' + q.name + U.jx(q.name, '을/를') + ' 덮쳤다 — 금화 ' + U.num(loot) + '닢 · 단골 왕복 하나' + (sunk ? ' · ' + sunk + '호가 가라앉았다' : '') + '. 그 바다에 우리 해적단을 두면 절반은 막아 낸다.';
    out.push({ icon: 'skull', text: t });
    seaLog(t.replace('【습격】 ', ''));
    f.year.ev.push(r.name + '의 습격');
  }
  function moveVigor(r, gained, lost) {
    var k = K().rival, target;
    if (r.real) target = Math.min(90, realTarget(G.COMPANY[r.real]) + FM.fleets(r) * 0.3);
    else {
      target = Math.min(k.virtMax, k.virtTarget + FM.allyCount(r) * k.virtPerAlly);
      var f = st(); r.homeLost = f.rally[r.home] === r.id ? 0 : (r.homeLost || 0) + 1;
      if (r.homeLost > k.homeless) target -= (r.homeLost - k.homeless) * k.homelessK * 4;
      if (!(r.fleets > 0)) target -= 10;
    }
    var v = r.vigor + (target - r.vigor) * k.drift + U.rf(-k.noise, k.noise) + gained * k.allyGain - lost * k.allyLose;
    if (r.real) v = Math.max(k.realFloor, v);
    r.vigor = Math.round(U.clamp(v, 0, 100) * 10) / 10;
  }
  /** 경쟁사들의 동맹항(50% 넘는 곳)을 다시 센다 — 경쟁사마다 {g, l}. 남의 동맹항을 빼앗은 일은 (제독의 바다라면) 소문으로 */
  function evalRivals(out) {
    var f = st(), was = f.rally, now = {}, diff = {}, zs = FM.zones();
    portsInPlay().forEach(function (cid) {
      var x = FM.shares(cid), top = x.list[0];
      if (top && top.v / x.total * 100 > K().inf.allyIn) now[cid] = top.r.id;
    });
    var prev = f.rprev || (f.rprev = {}), day = S().day;
    Object.keys(now).forEach(function (cid) {
      var pv = prev[cid]; prev[cid] = { rid: now[cid], day: day };
      if (was[cid] === now[cid]) return;
      (diff[now[cid]] = diff[now[cid]] || { g: 0, l: 0 }).g++;
      // 소문: 다른 회사의 동맹항을 빼앗았을 때만 (한 해 안에 주인이 바뀐 곳)
      var fromId = was[cid] || (pv && pv.rid !== now[cid] && day - pv.day < 365 ? pv.rid : null);
      var from = fromId ? FM.rivalById(fromId) : null, taker = FM.rivalById(now[cid]);
      var c = city(+cid);
      if (out && taker && from && zs.indexOf(zoneOf(c)) >= 0) out.push({ icon: 'mug', text: '소문: 「' + taker.name + '」' + U.jx(taker.name, '이/가') + ' 「' + from.name + '」의 동맹항 ' + c.name + U.jx(c.name, '을/를') + ' 빼앗았다고 한다.', line: true });
      else if (taker && from) seaLog('「' + taker.name + '」' + U.jx(taker.name, '이/가') + ' 「' + from.name + '」의 동맹항 ' + c.name + U.jx(c.name, '을/를') + ' 빼앗았다');
    });
    Object.keys(was).forEach(function (cid) { if (now[cid] !== was[cid]) (diff[was[cid]] = diff[was[cid]] || { g: 0, l: 0 }).l++; });
    f.rally = now;
    return diff;
  }
  /** 매물·합병 (가상 회사) */
  function tickMarket(out) {
    var s = S(), k = K().rival;
    FM.alive().concat(st().rivals.filter(function (r) { return r.dead && r.remnant && !r.merged && r.sold == null; })).forEach(function (r) {
      if (r.real) return;
      if (!r.dead) {
        r.weakM = r.vigor < k.sale ? (r.weakM || 0) + 1 : 0;
        if (r.vigor <= 0) { collapse(r, out); return; }
        if (r.weakM >= k.weakMonths) putOnSale(r, out);
        else if (r.sale && r.vigor >= k.sale + 10 && !r.remnant) { r.sale = null; seaLog('「' + r.name + '」' + U.jx(r.name, '이/가') + ' 다시 일어서 매물에서 내려왔다'); }
      }
      if (r.sale != null && s.day - r.sale > k.offerDays && r.sold !== 'me') {
        var into = mergerFor(r);
        if (into) merge(r, into, out);
        else if (!r.dead) collapse(r, out);
        else r.sold = 'none';
      }
    });
  }

  // ================================================================ 달마다 · 해마다
  FM.newMonth = function () {
    var s = S(), out = []; if (!s || !s.player) return out;
    var f = st();
    if (!FM.founded()) {
      if (!f.told.open && today() >= FM.openDate()) {
        f.told.open = 1;
        if (G.Squads && (lairCities().length || colonyCities().length)) out.push({ icon: 'seal', text: '동인도 회사들이 바다를 나누기 시작했다 — 이제 상선대·해적단을 ' + K().needSquads + '개 이상 거느렸다면 총독부나 해적 본부에서 제독의 무역회사를 세울 수 있다.' });
      }
      checkEarly();
      return out;
    }
    syncReal(out);
    var k = K();
    // ① 장사 점수는 ×0.95, 투자 지분은 ×0.985
    Object.keys(f.inf).forEach(function (cid) {
      var e = f.inf[cid]; e.me = r2((e.me || 0) * k.inf.decay); if (e.me < k.inf.prune) e.me = 0;
      if (e.inv) { e.inv = r2(e.inv * k.inf.invDecay); if (e.inv < k.inf.prune) delete e.inv; }
      Object.keys(e.r || {}).forEach(function (rid) { e.r[rid] = r2(e.r[rid] * k.inf.decay); if (e.r[rid] < k.inf.prune) delete e.r[rid]; });
      if (!e.me && !e.inv && !Object.keys(e.r || {}).length && !f.ally[cid]) delete f.inf[cid];
    });
    // ③ 경쟁사: 사수 → 노림
    var ownerOf = ownerMap();
    FM.alive().forEach(function (r) { try { actRival(r, ownerOf); } catch (e) { console.error(e); } });
    // ① 본부·지사 사수 (회사 금고)
    defendHomes(out);
    // ① 단계를 다시 잰다
    portsInPlay().forEach(function (cid) { evalPort(cid, out); });
    var diff = evalRivals(out);
    // ③ 해적단 · 기세 · 매물·합병
    raids(out);
    FM.alive().forEach(function (r) { var d = diff[r.id] || { g: 0, l: 0 }; moveVigor(r, d.g, d.l); });
    tickMarket(out);
    // ② 교역로 · 상관 수익 · 함대 순익
    tickRoutes(out);
    collectIncome();
    squadLedger(out);
    closeBook(s);
    if (G.FirmUI && G.FirmUI.rollEvent) try { G.FirmUI.rollEvent(); } catch (e) { console.error(e); }
    return out;
  };
  FM.newYear = function () {
    var s = S(), out = []; if (!s || !FM.founded()) return out;
    var f = st(), k = K().rival, y = s.date.y - 1;
    var profit = f.year.profit || 0;
    FM.squads().forEach(function (q) { profit += (q.profit || 0) - (f.pSnap[q.id] || 0); f.pSnap[q.id] = q.profit || 0; });
    var yr = f.year, allies = FM.myAllies().length, routes = Object.keys(f.routes).length;
    var stars = U.sum(Object.keys(f.routes), function (key) { return f.routes[key].n > 0 ? FM.starOf(f.routes[key].n) : 0; });
    var income = U.sum(f.book.hist.filter(function (h) { return Math.floor(h.ym / 100) === y; }), function (h) { return h.income || 0; });
    var head = yr.fell.length ? '「' + yr.fell[0] + '」' + U.jx(yr.fell[0], '이/가') + ' 사라진 해' :
      yr.gained.length >= 2 ? '동맹항 ' + yr.gained.length + '곳을 새로 얻은 해' :
      yr.lost.length ? yr.lost[0] + U.jx(yr.lost[0], '을/를') + ' 잃은 해' :
      yr.gained.length ? yr.gained[0] + U.jx(yr.gained[0], '이/가') + ' 동맹항이 된 해' :
      profit > 0 ? '바다가 조용했던 해 — 장부는 흑자' : '견디는 해';
    var entry = { y: y, profit: Math.round(profit), income: Math.round(income), allies: allies, routes: routes, stars: stars, gained: yr.gained.slice(), lost: yr.lost.slice(), fell: yr.fell.slice(), ev: yr.ev.slice(0, 6), head: head,
      rivals: FM.rivalsHere().slice(0, 3).map(function (r) { return r.name + ' ' + Math.round(r.vigor); }) };
    if (Math.floor(f.founded / 10000) <= y) {
      f.annals.push(entry);
      while (f.annals.length > K().annalsKeep) f.annals.shift();
      out.push({ icon: 'book', text: '【' + f.name + ' 연보 ' + y + '년】 ' + head + ' · 함대가 남긴 돈 ' + U.num(entry.profit) + '닢 · 상관 수익 ' + U.num(entry.income) + '닢 · 동맹항 ' + allies + '곳 · 교역로 ' + routes + '개. (회사 장부 「연보」)' });
    }
    f.year = { profit: 0, gained: [], lost: [], fell: [], ev: [] };
    FM.alive().forEach(function (r) {
      (r.routes || []).forEach(function (rt) { if (rt.star < 4 && U.chance(1 / k.routeGrow)) rt.star++; });
      if (!r.real) {   // 가상 회사의 상선대: 동맹항이 둘 넘으면 늘고, 하나도 없으면 준다
        var a = FM.allyCount(r);
        if (a >= 2 && (r.fleets || 0) < 4) r.fleets = (r.fleets || 0) + 1;
        else if (!a && (r.fleets || 0) > 1) r.fleets--;
      }
      if (r.lent && y + 1 - r.lent.y >= 3 && !r.lent.paid) {
        r.lent.paid = 1; var back = Math.round(r.lent.gold * 1.3); s.player.bank = (s.player.bank || 0) + back;
        out.push({ icon: 'coin', text: '「' + r.name + '」' + U.jx(r.name, '이/가') + ' 빌려 간 돈에 이자를 붙여 금화 ' + U.num(back) + '닢을 은행으로 갚았다. ' + (r.bossName || '') + ': 「은혜는 잊지 않겠소.」' });
      }
    });
    FM.zones().forEach(function (z) {
      var n = FM.alive().filter(function (r) { return !r.real && rivalZones(r).indexOf(z) >= 0; }).length;
      if (n < k.perZone && U.chance(k.spawnP)) spawnVirtual(z, out);
    });
    return out;
  };
  FM.onSquadDisband = function (q) {
    if (!FM.founded() || q.company) return;
    var f = st();
    f.year.profit = (f.year.profit || 0) + (q.profit || 0) - (f.pSnap[q.id] || 0);
    delete f.pSnap[q.id];
  };

  // ================================================================ 세우기
  FM.found = function (c, name, color) {
    var f = st();
    if (!FM.canFound(c).ok) return false;
    f.name = name; f.color = color || K().colors[0][0]; f.founded = today(); f.base = c.id;
    var out = [];
    addMe(c.id, 30);
    FM.squads().forEach(function (q) {
      addMe(q.base, 10);
      if (q.kind === 'merchant' && q.route) { addMe(q.route.a, 8); addMe(q.route.b, 8); ensureRoute(q.route.a, q.route.b); }
      f.pSnap[q.id] = q.profit || 0;
    });
    syncReal(null);
    spawnVirtual(zoneOf(c), out);
    portsInPlay().forEach(function (cid) { evalPort(cid, []); });
    evalRivals(null);
    // 이 바다의 경쟁사만 알린다 (다른 바다의 회사는 장사를 넓히면 나타난다)
    var here = FM.rivalsHere().map(function (r) { return r.name + '(상선대 ' + FM.fleets(r) + ')'; });
    if (here.length) out.unshift({ icon: 'seal', text: f.name + '의 바다에서 다툴 회사: ' + here.join(' · ') + '.' });
    log(f.name + U.jx(f.name, '을/를') + ' ' + c.name + '에 세웠다' + (f.earlyQ && today() < FM.openDate() ? ' — 동인도 회사보다 먼저' : '') + '.');
    if (G.Fame) G.Fame.add('tr', 300);
    FM._foundNews = out;
    return true;
  };

  // ================================================================ 해적단 견제 (제독이)
  FM.harassable = function (q) {
    if (!q || q.kind !== 'pirate' || (G.Squads && G.Squads.problem(q))) return [];
    return FM.alive().filter(function (r) { return rivalZones(r).indexOf(q.zone) >= 0; });
  };
  FM.harassReady = function (q) { var s = S(); return !q.harassM || q.harassM !== s.date.y * 12 + s.date.m; };
  FM.harass = function (q, r) {
    var s = S(), f = st(), h = K().harass;
    if (!FM.harassReady(q) || FM.harassable(q).indexOf(r) < 0) return null;
    q.harassM = s.date.y * 12 + s.date.m;
    var again = r.hitDay != null && s.day - r.hitDay < h.again, kk = again ? h.againK : 1;   // 같은 회사를 잇달아 치면 덜 먹힌다
    r.hitDay = s.day;
    var cut = Math.round(U.rf(h.vigor[0], h.vigor[1]) * kk);
    r.vigor = Math.max(r.real ? K().rival.realFloor : 0, r.vigor - cut);
    Object.keys(f.inf).forEach(function (cid) { var e = f.inf[cid]; if (e.r && e.r[r.id] && zoneOf(city(+cid)) === q.zone) e.r[r.id] = r2(e.r[r.id] * (1 - h.cut * kk)); });
    var exposed = U.chance(h.expose), noto = h.noto + (exposed ? h.exposeNoto : 0);
    s.player.notoriety = (s.player.notoriety || 0) + noto;
    if (exposed && r.nation && G.Hostile) G.Hostile.add(r.nation, h.hostile, f.name + '의 해적단이 ' + r.name + '의 배를 털었다');
    if (r.real && G.Company && G.Company.move) try { G.Company.move(r.real, h.realHealth * kk); } catch (e) { console.error(e); }
    f.year.ev.push(q.name + U.jx(q.name, '이/가') + ' ' + r.name + ' 견제');
    var t = q.name + U.jx(q.name, '이/가') + ' 「' + r.name + '」의 상선을 털었다 — 기세 −' + cut + ' (' + Math.round(r.vigor) + ') · ' + zoneName(q.zone) + '의 영향력 −' + Math.round(h.cut * kk * 100) + '% · 악명 +' + noto +
      (again ? ' · 잇달아 쳐서 효과가 절반' : '') + (exposed ? ' · 정체가 드러나 ' + (r.nation || '그 나라') + '의 적대가 올랐다' : '');
    log(t); seaLog(t);
    var col = [];
    if (!r.real && r.vigor <= 0) collapse(r, col);
    return { text: t, cut: cut, exposed: exposed, fell: col };
  };

  // ================================================================ 다른 코드에 잇기
  function hookAll() {
    if (FM.hooked) return;
    var C = G.Scenes && G.Scenes.city, IF = G.Influence, W = G.World;
    if (!C || !C.B || !C.B.govhall || !C.B.lairhq || !IF || !W || !G.Info || !G.Wander || !G.Frontier) return;
    FM.hooked = true;
    var om = W.newMonth, oy = W.newYear;
    W.newMonth = function () { var out = om.apply(this, arguments) || []; try { out = out.concat(FM.newMonth()); } catch (e) { console.error(e); } return out; };
    W.newYear = function () { var out = oy.apply(this, arguments) || []; try { out = out.concat(FM.newYear()); } catch (e) { console.error(e); } return out; };
    var mult = IF.mult;
    IF.mult = function (c, goodId, side) { var v = mult.apply(this, arguments); try { if (FM.founded()) v *= FM.mult(c, side); } catch (e) { console.error(e); } return v; };
    var mr = G.Frontier.mateReady;
    G.Frontier.mateReady = function (m) { if (m && S() && FM.isBoss(m.id)) return false; return mr.apply(this, arguments); };
    var wa = G.Wander.apply;
    G.Wander.apply = function () { var r0 = wa.apply(this, arguments); try { FM.apply(); } catch (e) { console.error(e); } return r0; };
    var T = C.B.trade;
    if (T && !T._firm) {
      T._firm = true;
      var ts = T.sub;
      T.sub = function (c) { var a = ts ? ts.apply(this, arguments) : '', t = ''; try { t = FM.tag(c); } catch (e) { console.error(e); } return t ? (a ? a + ' · ' : '') + t : a; };
    }
    var cm = G.Info.chartMarks;
    G.Info.chartMarks = function (ctx, px, fs, spanLon, w, h) {
      var drawn = cm.apply(this, arguments);
      try { FM.drawFlags(ctx, px, fs, w, h); } catch (e) { console.error(e); }
      return drawn;
    };
    if (G.FirmUI && G.FirmUI.hook) G.FirmUI.hook(C);
  }
  FM.hook = hookAll;
  FM.tag = function (c) {
    if (!c || !FM.founded()) return '';
    var f = st(); if (!f.inf[c.id] && !f.ally[c.id] && !FM.homes()[c.id]) return '';
    var t = FM.tier(c.id);
    return f.name + ' ' + Math.round(FM.share(c.id)) + '%' + (t ? ' · ' + FM.tierName(t) : '');
  };
  /** 경쟁사의 빛깔 (장부·지도) */
  FM.rivalColor = function (r) {
    var C = G.FIRM_RIVAL_COLORS; if (!r) return '#888';
    if (r.real) return C[r.real] || '#555';
    var i = parseInt(String(r.id).replace(/\D/g, ''), 10) || 0;
    return C.virt[i % C.virt.length];
  };
  FM.drawFlags = function (ctx, px, fs, w, h) {
    if (!FM.founded()) return;
    var col = FM.color(), L = FM.myAllies(); if (!L.length) return;
    ctx.save();
    L.forEach(function (cid) {
      var c = city(cid); if (!c) return;
      var p = px(c.lon, c.lat); if (p[0] < -10 || p[0] > w + 10 || p[1] < -20 || p[1] > h + 10) return;
      var hgt = Math.max(10, fs * 1.2);
      ctx.strokeStyle = '#2a1c0c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - hgt); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p[0], p[1] - hgt); ctx.lineTo(p[0] + hgt * 0.75, p[1] - hgt * 0.78); ctx.lineTo(p[0], p[1] - hgt * 0.56); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f2e7cc'; ctx.lineWidth = 0.8; ctx.stroke();
    });
    ctx.restore();
  };
  hookAll();
  if (!FM.hooked) document.addEventListener('DOMContentLoaded', hookAll);
})(window.G = window.G || {});
