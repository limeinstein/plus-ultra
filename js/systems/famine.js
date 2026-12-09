/* 대기근 (G.Famine) — 2026-12-08 사용자 요청
   · 역사에 남은 기근 스무 가지(G.FAMINES, js/data/famines.js)가 그 해 그 달에 든다.
     가까이 있으면 그날 소식으로 듣고(멀면 일지에만), 그 도시들은 먹을거리 값이 크게 뛴다 —
     살아 있는 경제(js/systems/economy.js)의 시장 사건 「대기근」을 그 도시들에 건다(한 번에 waveDays일, 기근이 이어지면 다시).
     먹을거리를 실어다 팔면 값이 내려오는 것도 다른 모자람 사건과 같다.
   · 기근이 든 도시에 들어서면 한 번 굶주린 거리의 모습을 보고, 교역소 주인이 도움을 청한다(같은 교역소는 askDays마다 한 번).
   · 교역소 메뉴 「기근 구호」: 짐칸의 먹을거리를 나눠 주거나(1통 = 1점) 구황작물(감자·고구마·옥수수)을 모종·씨앗으로 전하면(1통 = seedPts점)
     그 기근의 구호 장부에 쌓인다. 최소 몫(need × minShare)을 채우면 사교 명성 minFame(1,000),
     장부를 다 채우면(need) 그 기근의 최대 명성(크기에 따라 2,000·3,000·4,000)까지 고르게 오른다. 명성은 오른 뒤의 값으로 맞춘다(사교 배수 G.Fame.MUL을 셈에 넣음).
     나눠 준 먹을거리는 그 도시의 모자람도 채운다(G.Econ.onSell) — 값이 내려온다.
   · 저장: s.famine = {on: {기근: 든 날}, over: {기근: 1}, wave: {기근: 마지막으로 건 시기 번호}, pts: {기근: 점수}, fame: {기근: 준 명성},
                       food·seed: {기근: 통}, seen: {'기근:도시': 1}, ask: {'기근:도시': 물은 날}} — 옛 저장에는 없고 쓸 때 만든다.
   조정값: G.BALANCE.famine · 검사: node tests/famine_smoke.cjs */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var FM = G.Famine = {};
  function S() { return G.Game && G.Game.state; }
  function K() { return (G.BALANCE && G.BALANCE.famine) || {}; }
  function st() {
    var s = S(); if (!s) return null;
    var T = s.famine || (s.famine = {});
    ['on', 'over', 'wave', 'pts', 'fame', 'food', 'seed', 'seen', 'ask'].forEach(function (k) { if (!T[k] || typeof T[k] !== 'object') T[k] = {}; });
    return T;
  }
  FM.state = st;
  function city(id) { return G.CITY_DATA[id]; }
  function today() { return U.dayIndex(S().date); }
  function di(y, m, d) { return U.dayIndex({ y: y, m: m, d: d || 1 }); }
  function monthEnd(y, m) { return m >= 12 ? di(y + 1, 1, 1) - 1 : di(y, m + 1, 1) - 1; }
  function dist(a, b, c, d) { return G.Geo && G.Geo.dist ? G.Geo.dist(a, b, c, d) : Math.hypot(a - c, b - d); }
  var BY = {}; (G.FAMINES || []).forEach(function (F) { BY[F.id] = F; });
  FM.get = function (id) { return BY[id] || null; };

  // ---------------------------------------------------------------- 기근 하나
  /** 크기별 값: {need, fame, k} */
  function sevOf(F) { var t = K().sev || {}; return t[F.sev] || t[2] || { need: 400, fame: 3000, k: 1 }; }
  FM.need = function (F) { return sevOf(F).need; };
  FM.maxFame = function (F) { return sevOf(F).fame; };
  FM.minPts = function (F) { return Math.ceil(sevOf(F).need * (K().minShare == null ? 0.2 : K().minShare)); };
  /** 이 기근의 도시 번호 (자료의 이름 → 번호, 그때 있는 도시만) */
  var nameId = null;
  function idsOf(F, all) {
    if (!nameId) { nameId = {}; G.CITY_DATA.forEach(function (c) { if (c && nameId[c.name] == null) nameId[c.name] = c.id; }); }
    var out = [];
    (F.cities || []).forEach(function (nm) { var id = nameId[nm]; if (id == null) return; var c = city(id); if (all || !R.cityExists || R.cityExists(c)) out.push(id); });
    return out;
  }
  FM.cities = idsOf;
  /** 기근이 드는 때: [[처음 날, 끝 날]…] (날 = U.dayIndex) */
  function periods(F) {
    if (F._per) return F._per;
    var a = di(F.from[0], F.from[1], 1), b = monthEnd(F.to[0], F.to[1]), out = [];
    if (F.waves && F.waves.length) F.waves.forEach(function (y) { var p = Math.max(a, di(y, F.from[1], 1)), q = Math.min(b, di(y, F.from[1], 1) + 364); if (q > p) out.push([p, q]); });
    else out.push([a, b]);
    return (F._per = out);
  }
  FM.periods = periods;
  /** 지금 이 기근이 든 때의 번호 (아니면 -1) */
  function periodNow(F, t) { var P = periods(F); for (var i = 0; i < P.length; i++) if (t >= P[i][0] && t <= P[i][1]) return i; return -1; }
  FM.active = function (F, t) { return periodNow(F, t == null ? today() : t) >= 0; };
  /** 도시 c에 지금 든 기근들 */
  FM.at = function (c) {
    if (!S() || !c) return [];
    var t = today();
    return (G.FAMINES || []).filter(function (F) { return periodNow(F, t) >= 0 && idsOf(F).indexOf(c.id) >= 0; });
  };
  FM.pts = function (F) { var T = st(); return T ? T.pts[F.id] || 0 : 0; };
  FM.given = function (F) { var T = st(); return T ? T.fame[F.id] || 0 : 0; };
  FM.done = function (F) { return FM.pts(F) >= FM.need(F); };
  /** 장부 점수 p일 때 오른 명성의 합 (오른 뒤의 값) */
  FM.fameFor = function (F, p) {
    var hi = FM.maxFame(F), lo = Math.min(hi, K().minFame || 1000), need = FM.need(F), mn = FM.minPts(F);
    if (p < mn) return 0;
    if (p >= need) return hi;
    return Math.round(lo + (hi - lo) * (p - mn) / Math.max(1, need - mn));
  };
  function title(F) { return F.name + ' (' + F.years + ')'; }
  FM.title = title;
  function cityNames(F) { return idsOf(F).map(function (id) { return city(id).name; }).join('·'); }

  // ---------------------------------------------------------------- 시장: 살아 있는 경제의 「대기근」 사건
  function econDef() {
    var k = K();
    return { id: 'famine', name: '대기근', scope: 'area', r: 0, dur: [k.waveDays || 300, k.waveDays || 300], lead: [0, 0],
      cats: { food: k.food || 2 }, goods: { sugar: 1, honey: 1, salt: 1.25, herbs: 1.5 },
      why: ['{place} 일대에 대기근이 들었다'] };
  }
  if (G.Econ && G.Econ.DEF && !G.Econ.DEF.famine) G.Econ.DEF.famine = econDef();   // 저절로 뽑는 사건 목록(G.ECON_EVENTS)에는 넣지 않는다
  function liveWave(F) {
    var E = G.Econ, T = E && E.state && E.state(); if (!T) return null;
    var d = S().day;
    for (var i = 0; i < T.ev.length; i++) { var e = T.ev[i]; if (e.type === 'famine' && e.fam === F.id && d < e.end) return e; }
    return null;
  }
  /** 기근이 든 동안 그 도시들에 시장 사건이 걸려 있게 한다 */
  function ensureWave(F, pi, t, near) {
    var E = G.Econ; if (!E || !E.start || !E.DEF || !E.DEF.famine || K().market === false) return null;
    if (liveWave(F)) return null;
    var ids = idsOf(F); if (!ids.length) return null;
    var end = periods(F)[pi][1], dur = Math.max(15, Math.min(K().waveDays || 300, end - t + 1));
    var e = E.start('famine', ids[0], { lead: 0, dur: dur, k: sevOf(F).k || 1 });
    if (!e) return null;
    e.cities = ids.slice(); e.fam = F.id; e.told = 1;
    e.why = F.name + U.jx(F.name, '이/가') + ' 들어 ' + cityNames(F) + '의 곳간이 바닥났다';
    if (near) E.learn(e);
    return e;
  }
  FM.ensureWave = function (F) { var t = today(), pi = periodNow(F, t); return pi >= 0 ? ensureWave(F, pi, t, false) : null; };

  // ---------------------------------------------------------------- 날마다 (G.World.daily를 감싼다)
  function nearTo(F) {
    var s = S(), l = s.loc || {}, lon = l.lon, lat = l.lat;
    if (l.mode === 'city' && city(l.city)) { lon = city(l.city).lon; lat = city(l.city).lat; }
    if (lon == null) return false;
    var nd = K().newsDist || 30;
    return idsOf(F).some(function (id) { var c = city(id); return l.mode === 'city' && l.city === id || dist(lon, lat, c.lon, c.lat) <= nd; });
  }
  FM.daily = function () {
    var s = S(), out = []; if (!s || !s.date || !G.FAMINES) return out;
    var T = st(), t = today();
    G.FAMINES.forEach(function (F) {
      if (!idsOf(F).length) return;
      var pi = periodNow(F, t), P = periods(F);
      if (pi >= 0) {
        var near = nearTo(F), first = T.on[F.id] == null, again = !first && T.wave[F.id] !== pi;
        if (first || again) {
          T.on[F.id] = T.on[F.id] == null ? t : T.on[F.id]; T.wave[F.id] = pi;
          var txt = first
            ? '【' + title(F) + '】 ' + F.t + ' — ' + cityNames(F) + '의 교역소에서 먹을거리와 구황작물 모종을 기다린다.'
            : '【' + F.name + '】 ' + U.pick(['올해도 굶주림이 찾아왔다.', '잠시 숨을 돌리던 들판에 다시 흉년이 들었다.', '굶주림이 다시 고개를 든다.']) + ' ' + cityNames(F) + '의 먹을거리 값이 다시 뛴다.';
          if (near) { out.push({ icon: 'bread', text: txt, history: true }); G.State.log(F.name + ' — ' + cityNames(F) + '에 기근이 들었다' + (first ? '' : ' (다시)')); }
          else if (G.Journal) G.Journal.add(F.name + ' — ' + cityNames(F) + '에 기근이 들었다는 소식이 들려온다.', 'C');
          else G.State.log(F.name + ' — ' + cityNames(F) + '에 기근이 들었다는 소식이 들려온다.');
        }
        ensureWave(F, pi, t, near);
      } else if (T.on[F.id] != null && !T.over[F.id] && t > P[P.length - 1][1]) {
        T.over[F.id] = 1;
        var p = FM.pts(F), fm = FM.given(F);
        G.State.log(F.name + U.jx(F.name, '이/가') + ' 잦아들었다.' + (p ? ' 제독이 구호 장부에 남긴 몫 ' + U.num(p) + '점' + (fm ? ' · 사교 명성 +' + U.num(fm) : '') + '.' : ''));
      }
    });
    return out;
  };

  // ---------------------------------------------------------------- 짐칸
  function seedSet() { var o = {}; (K().seeds || []).forEach(function (id) { o[id] = 1; }); return o; }
  /** 나눠 줄 수 있는 먹을거리: [{id, q}] (많은 순) */
  FM.foods = function () {
    var s = S(), no = {}; (K().notFood || []).forEach(function (id) { no[id] = 1; });
    var out = []; for (var id in s.fleet.cargo) { var g = G.GOOD[id], cg = s.fleet.cargo[id]; if (g && g.cat === 'food' && !no[id] && cg && cg.q > 0) out.push({ id: id, q: cg.q }); }
    return out.sort(function (a, b) { return b.q - a.q; });
  };
  /** 모종·씨앗으로 전할 수 있는 구황작물: [{id, q}] */
  FM.seeds = function () {
    var s = S(), ss = seedSet(), out = [];
    (K().seeds || []).forEach(function (id) { var cg = s.fleet.cargo[id]; if (G.GOOD[id] && cg && cg.q > 0 && ss[id]) out.push({ id: id, q: cg.q }); });
    return out;
  };
  function takeCargo(id, q) {
    var s = S(), cg = s.fleet.cargo[id]; if (!cg) return 0;
    q = Math.min(q, cg.q); if (q <= 0) return 0;
    if (R.takeCargoLots) R.takeCargoLots(cg, '__none', q, 0);
    cg.q -= q; if (cg.q <= 0) delete s.fleet.cargo[id];
    return q;
  }
  function seedName(id) { return { potato: '씨감자', sweetpotato: '고구마 순', maize: '옥수수 씨앗' }[id] || G.GOOD[id].name + ' 모종'; }
  FM.seedName = seedName;
  function thumbOf(id) { var g = G.GOOD[id], k = g && G.Img && G.Img.chain && G.Img.chain.good ? G.Img.pick(G.Img.chain.good(g)) : null; return k ? G.Img.src(k) : null; }

  // ---------------------------------------------------------------- 구호 (장부에 쌓고 명성을 준다)
  /** 명성 n(오른 뒤의 값)을 사교 갈래에 꼭 그만큼 더한다 */
  function addFame(n) {
    if (!(n > 0) || !G.Fame) return 0;
    var mul = (G.Fame.MUL && G.Fame.MUL.so) || 1, got = G.Fame.add('so', Math.floor(n / mul)), rest = n - got;
    if (rest > 0) { var p = S().player, b = G.Fame.sync(); b.so = (b.so || 0) + rest; p.fame = (p.fame || 0) + rest; }
    return n;
  }
  /** 구호: kind 'food'|'seed', 물건 id, 통 q, 도시 c — {q, pts, fame, reached: 'min'|'full'|null} */
  FM.give = function (F, kind, id, q, c) {
    var T = st(); if (!T || !F || FM.done(F)) return null;
    var w = kind === 'seed' ? (K().seedPts || 3) : 1, need = FM.need(F), p0 = FM.pts(F);
    q = Math.min(q, Math.ceil((need - p0) / w));
    q = takeCargo(id, q); if (!q) return null;
    var p1 = Math.min(need, p0 + q * w);
    T.pts[F.id] = p1;
    var bag = kind === 'seed' ? T.seed : T.food; bag[F.id] = (bag[F.id] || 0) + q;
    if (kind === 'food' && G.Econ && G.Econ.onSell && c) G.Econ.onSell(c, id, q);   // 나눠 준 먹을거리도 모자람을 채운다 — 값이 내려온다
    var want = FM.fameFor(F, p1), had = FM.given(F), fm = Math.max(0, want - had);
    if (fm) { addFame(fm); T.fame[F.id] = had + fm; }
    var mn = FM.minPts(F), reached = p1 >= need ? 'full' : p0 < mn && p1 >= mn ? 'min' : null;
    var gn = kind === 'seed' ? seedName(id) : G.GOOD[id].name;
    G.State.log(title(F) + ' — ' + (c ? c.name + ' 교역소에 ' : '') + gn + ' ' + U.num(q) + '통을 ' + (kind === 'seed' ? '모종으로 전했다' : '나눠 주었다') + '. 구호 장부 ' + U.num(p1) + '/' + U.num(need) + '점' + (fm ? ' · 사교 명성 +' + U.num(fm) : ''));
    if (G.Game && G.Game.refreshHud) G.Game.refreshHud();
    return { q: q, pts: q * w, fame: fm, reached: reached, p: p1 };
  };

  // ---------------------------------------------------------------- 교역소
  function CS() { return G.Scenes.city; }
  function keeper() { return CS().npc('trader', '교역소 주인'); }
  function bar(F) {
    var p = FM.pts(F), need = FM.need(F), mn = FM.minPts(F), pc = Math.round(p / need * 100), mpc = Math.round(mn / need * 100);
    return '<div style="position:relative;height:16px;border-radius:8px;background:rgba(0,0,0,.25);overflow:hidden;margin:6px 0 4px">' +
      '<i style="position:absolute;left:0;top:0;bottom:0;width:' + pc + '%;background:linear-gradient(90deg,#c9a860,#e8cf8a)"></i>' +
      '<i style="position:absolute;left:' + mpc + '%;top:0;bottom:0;width:2px;background:#fff;opacity:.7" title="최소 몫"></i></div>';
  }
  function head(F, c) {
    var p = FM.pts(F), need = FM.need(F), mn = FM.minPts(F), sp = K().seedPts || 3;
    return '<b>' + U.esc(title(F)) + '</b><br><span class="muted" style="font-size:16px">' + U.esc(F.t) + '</span>' +
      '<div style="margin-top:10px">구호 장부 <b>' + U.num(p) + '</b> / ' + U.num(need) + '점' + bar(F) +
      '<span style="font-size:16px">' + (p < mn ? '최소 몫 ' + U.num(mn) + '점을 채우면 사교 명성 <b>+' + U.num(FM.fameFor(F, mn)) + '</b>' : '오른 사교 명성 <b>' + U.num(FM.given(F)) + '</b>') +
      ' · 다 채우면 <b>' + U.num(FM.maxFame(F)) + '</b>까지</span></div>' +
      '<div class="muted" style="font-size:15px;margin-top:6px">먹을거리 1통 = 1점 · 구황작물(감자·고구마·옥수수) 모종 1통 = ' + sp + '점 · ' + U.esc(cityNames(F)) + ' 어느 교역소에서 내도 같은 장부에 적힌다</div>';
  }
  /** 메뉴 「기근 구호」 한 줄 */
  FM.menuItem = function (c) {
    var L = FM.at(c); if (!L.length) return null;
    var F = L.filter(function (x) { return !FM.done(x); })[0] || L[0];
    return { label: '기근 구호', icon: 'bread', sub: FM.done(F) ? F.name + ' · 구호를 마쳤다' : F.name + ' · 장부 ' + U.num(FM.pts(F)) + '/' + U.num(FM.need(F)), onClick: function () { return FM.visit(c, F); } };
  };
  /** 교역소 메뉴에서: 먹을거리를 나눠 주거나 모종을 전한다 */
  FM.visit = async function (c, F) {
    F = F || FM.at(c)[0]; if (!F) return;
    if (FM.done(F)) { await CS().say(keeper(), '이 고장 사람들은 자네가 실어 온 것으로 이번 굶주림을 넘기고 있네. 다들 자네 이름을 기도 속에 부른다네. 고맙네, 정말 고마워.'); return; }
    for (;;) {
      if (FM.done(F) || !FM.active(F)) return;
      var foods = FM.foods(), seeds = FM.seeds();
      var opts = [
        { label: '먹을거리를 나눠 준다', icon: 'bread', value: 'food', disabled: !foods.length, right: foods.length ? foods.length + '가지 · ' + U.num(U.sum(foods, function (x) { return x.q; })) + '통' : '<span class="muted">짐칸에 먹을거리가 없다</span>' },
        { label: '구황작물 모종을 전한다', icon: 'leaf', value: 'seed', disabled: !seeds.length, right: seeds.length ? seeds.map(function (x) { return seedName(x.id) + ' ' + U.num(x.q); }).join(' · ') : '<span class="muted">감자·고구마·옥수수가 없다</span>' },
        { label: '그만둔다', value: null }
      ];
      var v = await UI.choose('기근 구호 — ' + c.name + ' 교역소', opts, { icon: 'bread', width: 720, text: head(F, c) });
      if (!v) return;
      var list = v === 'seed' ? seeds : foods;
      var id = list.length === 1 ? list[0].id : await UI.choose(v === 'seed' ? '어느 구황작물을 전할까?' : '무엇을 나눠 줄까?', list.map(function (x) {
        return { label: v === 'seed' ? seedName(x.id) + ' (' + G.GOOD[x.id].name + ')' : G.GOOD[x.id].name, right: U.num(x.q) + '통', value: x.id, thumb: thumbOf(x.id) };
      }).concat([{ label: '돌아간다', value: null }]), { icon: v === 'seed' ? 'leaf' : 'bread', width: 560 });
      if (!id) continue;
      var w = v === 'seed' ? (K().seedPts || 3) : 1, have = (S().fleet.cargo[id] || {}).q || 0, room = Math.ceil((FM.need(F) - FM.pts(F)) / w), max = Math.min(have, room);
      if (max <= 0) continue;
      var mnLeft = Math.max(0, FM.minPts(F) - FM.pts(F)), toMin = Math.min(max, Math.ceil(mnLeft / w));
      var quick = [{ label: '1통', value: 1 }];
      if (toMin > 1 && toMin < max) quick.push({ label: '최소 몫까지 (' + U.num(toMin) + ')', value: toMin });
      quick.push({ label: max === have ? '모두 (' + U.num(max) + ')' : '장부를 다 채울 만큼 (' + U.num(max) + ')', value: max });
      var gname = v === 'seed' ? seedName(id) : G.GOOD[id].name;
      var q = await UI.number({ title: (v === 'seed' ? '모종으로 전할 ' : '나눠 줄 ') + gname, unit: '통', min: 1, max: max, value: toMin > 0 ? toMin : max, quick: quick,
        text: '짐칸에 ' + U.num(have) + '통 · 1통 = ' + w + '점',
        info: function (n) {
          var p1 = Math.min(FM.need(F), FM.pts(F) + n * w), d = FM.fameFor(F, p1) - FM.given(F);
          return '장부 ' + U.num(FM.pts(F)) + ' → <b>' + U.num(p1) + '</b> / ' + U.num(FM.need(F)) + '점 · ' + (d > 0 ? '사교 명성 <b>+' + U.num(d) + '</b>' : '<span class="muted">최소 몫(' + U.num(FM.minPts(F)) + '점)에 못 미쳐 장부에만 적힌다</span>');
        } });
      if (!q) continue;
      var r = FM.give(F, v, id, q, c);
      if (!r) continue;
      await thanks(F, c, v, id, r);
      if (r.reached === 'full') return;
    }
  };
  async function thanks(F, c, kind, id, r) {
    var k = keeper(), gn = kind === 'seed' ? seedName(id) : G.GOOD[id].name;
    if (kind === 'seed') await CS().say(k, F.crop || '이 덩이와 씨앗이 메마른 땅에서도 자란단 말이지? 한 뙈기에서 밀보다 몇 곱절을 거둔다니, 다음 흉년부터는 굶는 사람이 훨씬 줄겠군. 당장 성 밖 밭에 심겠네.');
    else await UI.say(U.pick([
      '부두에서 교역소 앞까지 ' + gn + ' 실은 수레가 줄지어 들어간다. 빈 그릇을 든 사람들이 조용히 줄을 선다.',
      '교역소 마당에 ' + gn + U.jx(gn, '이/가') + ' 쌓이자, 담벼락에 기대 있던 아이들이 하나둘 일어선다.',
      '사제와 마을 어른들이 ' + gn + U.jx(gn, '을/를') + ' 나눌 사람들의 이름을 적어 내려간다. 오늘 밤에는 솥에 불이 지펴질 것이다.']), {});
    if (r.reached === 'full') {
      await UI.say(c.name + '의 교회와 사원에서 종이 울린다. 굶주림의 고비를 넘긴 사람들이 거리로 나와 제독의 배를 가리키며 이름을 부른다.', {});
      await CS().say(k, '장부가 다 찼네. 자네가 실어 온 것으로 이 고장이 이번 겨울을 넘길 걸세. 이 은혜는 대대로 잊지 않겠네.');
      UI.toast(F.name + ' — 구호 장부를 다 채웠다! 사교 명성 +' + U.num(r.fame) + ' (합계 +' + U.num(FM.given(F)) + ')', 'people', 6000);
      if (G.Journal) G.Journal.add(F.name + ' — 제독의 구호로 ' + cityNames(F) + '의 사람들이 굶주림의 고비를 넘겼다.', 'A');
    } else if (r.fame) {
      if (r.reached === 'min') await CS().say(k, '고맙네, 제독. 이만하면 굶어 쓰러지던 사람들이 한숨을 돌리겠네. 사람들이 벌써 자네 배의 이름을 묻고 다니는군.');
      UI.toast(c.name + ' 사람들이 제독의 이름을 기억한다. (사교 명성 +' + U.num(r.fame) + ' · 장부 ' + U.num(r.p) + '/' + U.num(FM.need(F)) + ')', 'people', 5000);
    } else {
      await CS().say(k, '고맙네. 장부에 적어 두겠네. 조금만 더 모이면 마을마다 나눌 수 있겠어. (최소 몫까지 ' + U.num(FM.minPts(F) - r.p) + '점 남음)');
    }
  }
  /** 교역소에 들어설 때: 주인이 도움을 청한다 (같은 교역소에서는 askDays마다 한 번) */
  FM.atTrade = async function (c) {
    var L = FM.at(c).filter(function (F) { return !FM.done(F); }); if (!L.length) return;
    var F = L[0], T = st(), key = F.id + ':' + c.id, d = today();
    if (T.ask[key] != null && d - T.ask[key] < (K().askDays || 30)) return;
    T.ask[key] = d;
    var has = FM.foods().length + FM.seeds().length;
    var v = await CS().ask(keeper(), '제독, 보다시피 이 고장에 ' + F.name + U.jx(F.name, '이/가') + ' 들었네. ' + (FM.pts(F) ? '자네가 지난번에 실어 온 것은 벌써 다 나눴다네. ' : '') +
      (has ? '짐칸의 먹을거리를 조금 나눠 줄 수 없겠나? 감자나 고구마, 옥수수 같은 것이 있다면 모종으로 심어 다음 흉년에도 버틸 수 있을 걸세.'
        : '배에 먹을거리를 실어 오거나, 감자·고구마·옥수수 모종을 구해 와 준다면 이 고장 사람들이 결코 잊지 않을 걸세.'), [
      has ? { label: '구호 장부를 펼친다', value: 1, icon: 'bread' } : { label: '구해 오겠다', value: 0, icon: 'bread' },
      { label: '다음에 하겠다', value: 0 }]);
    if (v) await FM.visit(c, F);
    else UI.toast('교역소 메뉴 「기근 구호」에서 언제든 먹을거리·모종을 낼 수 있다', 'bread', 4200);
  };
  /** 도시에 들어설 때: 굶주린 거리 (기근마다 도시마다 한 번) */
  FM.arrival = async function (c) {
    var L = FM.at(c); if (!L.length) return;
    var T = st();
    for (var i = 0; i < L.length; i++) {
      var F = L[i], key = F.id + ':' + c.id; if (T.seen[key]) continue;
      T.seen[key] = 1;
      var pic = F.art && G.FamEv && G.FamEv.showPic({ img: 'legend-events/famine_' + F.art, title: F.name });
      try {
        await UI.say(c.name + '에도 ' + F.name + U.jx(F.name, '이/가') + ' 들었다. ' + U.pick([
          '성문 앞과 길가에 굶주린 사람들이 주저앉아 있고, 아이들이 빈 그릇을 들고 장터를 서성인다.',
          '장터의 곡물 자루는 텅 비었고, 곡식 값이 몇 곱절로 뛰었다. 사람들이 풀뿌리와 나무껍질을 캐러 성 밖으로 나간다.',
          '거리는 이상하리만치 조용하다. 문 닫힌 곡식 가게 앞에서 야윈 사람들이 말없이 줄을 서 있다.']) +
          (FM.done(F) ? ' 그래도 제독이 실어 온 것 덕분에 사람들의 얼굴에 조금은 핏기가 돌았다.' : ' 교역소에서 먹을거리를 나눠 주거나 구황작물 모종을 전할 수 있다.'), {});
      } finally {
        if (pic) await pic.stop();
      }
    }
  };

  // ---------------------------------------------------------------- 걸어 두기
  function hook() {
    if (FM.hooked) return;
    var W = G.World, C0 = G.Scenes && G.Scenes.city, T = C0 && C0.B && C0.B.trade;
    if (!W || !W.daily || !T || !C0.arrival) return;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(FM.daily()); } catch (e) { console.error(e); } return out; };
    var enter0 = T.enter, menu0 = T.menu;
    T.enter = async function (c) {
      var r = await enter0.apply(this, arguments);
      try { await FM.atTrade(c); } catch (e) { console.error(e); }
      return r;
    };
    T.menu = function (c) {
      var list = menu0.apply(this, arguments) || [], it = null;
      try { it = FM.menuItem(c); } catch (e) { console.error(e); }
      if (it) list.splice(Math.min(2, list.length), 0, it);
      return list;
    };
    var arr0 = C0.arrival;
    C0.arrival = async function (c) { var r0 = await arr0.apply(this, arguments); try { await FM.arrival(c); } catch (e) { console.error(e); } return r0; };
    FM.hooked = true;
  }
  hook();
})(window.G = window.G || {});
