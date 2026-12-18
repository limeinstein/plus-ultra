/* 가족 사건 (G.FamEv) — 아내·애인과의 데이트, 혼례, 임신, 출산, 귀환, 가족의 일상을 그림 한 장과 대화로 보여 준다.
   사건과 대사는 js/data/familyevents.js (G.FAMILY_EVENTS), 그림은 images/family-events/.

   누가 나오나 (cast): 그 자리에 함께 있는 사람만 —
   · 바다·술집·항구: 배에 탄 아내(본처 p.wifeAboard 또는 둘째 부인 G.Wives.aboard()), 견습으로 탄 아이(G.Family.aboard()), 부관
   · 집: 그 집의 아내(본처 자택 / 둘째 부인의 집)와 그 집에 사는 아이들, 갓난아기
   · 술집 데이트: 여급(애인 — 아직 결혼하지 않았다)
   대사 한 줄마다 말하는 사람·조건이 있어, 그 사람이 없거나 조건이 맞지 않으면 그 줄은 빠진다.

   언제 (조정값 G.BALANCE.famEv):
   · 바다: 아내가 배에 있을 때 날마다 seaChance (앞 사건에서 seaGap일 넘게 지났을 때)
   · 술집: 여급 메뉴 「함께 시간을 보낸다」(호감 dateAff 이상, 같은 사람과 dateGap일에 한 번)
   · 고향 부두: 아내가 집에 있고 dockDays일 넘게 떠나 있었으면 · 집에 돌아온 날: returnDays일 넘게 떠나 있었으면
   · 임신: 아기 소식을 들은 날(소식 장면), 그 뒤 집에 들르면 한 번씩(배를 감싸는 손 · 해산 cradleDays일 앞이면 요람)
   · 출산: 해산을 지켜보았으면 「두 사람의 손에 안긴 아기」, 놓쳤으면 「요람 곁의 첫 밤」
   · 집의 하루: 다른 일이 없던 날 homeChance (homeGap일에 한 번까지) · 항구: 아이가 배에 탔으면 portChance (portGap일)
   · 혼례: 청혼을 받아들인 날 (여급 → 술집 잔치, 부하 → 갑판 혼례)
   저장: p.famEv = {seen: {id: 횟수}, last, sea, home, port, ret, dates: {여급 id: 날}} · 아내와의 정: p.wifeLove · 둘째 부인 w.love (옛 저장엔 없다 — 쓸 때 만든다) */
(function (G) {
  'use strict';
  // UI 층 크기 (글씨·창 크기를 키우면 1600×900보다 작다 — js/main.js Game.uiW)
  function UIW() { return G.Game && G.Game.uiW ? G.Game.uiW() : 1600; }
  function UIH() { return G.Game && G.Game.uiH ? G.Game.uiH() : 900; }
  var U = G.U, UI = G.UI;
  var FE = G.FamEv = {};
  function S() { return G.Game.state; }
  function P() { return S().player; }
  function K() { return (G.BALANCE && G.BALANCE.famEv) || {}; }
  function Fm() { return G.Family; }
  function HL() { return G.HomeLife; }
  function T() { return G.Scenes.city && G.Scenes.city.B && G.Scenes.city.B.tavern; }
  function mem() { var p = P(); return p.famEv || (p.famEv = { seen: {}, dates: {} }); }
  FE.mem = mem;
  FE.EV = function (id) { return (G.FAMILY_EVENTS || []).filter(function (e) { return e.id === id; })[0] || null; };

  // ---------------------------------------------------------------- 누가 있나
  /** 아내·애인 → {kind:'wife'|'wife2'|'lover', id, name, speaker, mate, maid, preg, w, m} */
  FE.mainWife = function () {
    if (G.R.heroFemale()) return FE.husband();
    var p = P(); if (!p.wife) return null;
    return { kind: 'wife', id: p.wife, name: Fm().wifeName(), speaker: Fm().wifeSpeaker(), mate: !!Fm().wifeMate(), maid: !!G.MAID[p.wife], preg: !!(p.preg && p.preg.told) };
  };
  /** 여성 제독의 동반자. 배우자도 기존 사건의 조건·효과·재생 간격을 함께 쓴다. */
  FE.husband = function (id, lover) {
    var hs = G.Husbands ? G.Husbands.list() : [], h = id ? hs.filter(function (x) { return x.id === id; })[0] : hs[0];
    id = id || (h && h.id); var d = id && G.MATE[id];
    if (!d) return null;
    return { kind: lover ? 'lover' : 'husband', male: true, id: id, name: d.name, speaker: G.Husbands.speaker(id), mate: true, maid: false, preg: !!(P().pregSelf && P().pregSelf.told) };
  };
  FE.wife2 = function (w) {
    if (!w || !G.Wives) return null;
    return { kind: 'wife2', id: w.id, w: w, name: G.Wives.name(w), speaker: G.Wives.speaker(w), mate: w.kind === 'mate', maid: w.kind === 'maid', preg: !!(w.preg && w.preg.told) };
  };
  FE.lover = function (m) {
    if (!m) return null;
    return { kind: 'lover', id: m.id, m: m, name: m.name, speaker: T() ? T().maidSpeaker(m) : { name: m.name }, mate: false, maid: true, preg: false };
  };
  /** 배에 탄 아내 (본처가 먼저). 둘째 부인이 여럿 타고 있으면 돌아가며 — kind('tavern'·'sea'·'port')마다 가장 오래 함께하지 못한 사람.
      한 번도 함께하지 않은 사람이 먼저, 같으면 먼저 맞은 사람부터. 기록: p.famEv.turn = {'tavern:id': 날} */
  FE.aboardWife = function (kind) {
    if (G.R.heroFemale()) {
      var hs = G.Husbands ? G.Husbands.list().slice() : [], turns = mem().turn || {}, prefix = (kind || 'sea') + ':';
      hs.sort(function (a, b) { return (turns[prefix + a.id] == null ? -1 : turns[prefix + a.id]) - (turns[prefix + b.id] == null ? -1 : turns[prefix + b.id]); });
      return hs.length ? FE.husband(hs[0].id) : null;
    }
    var p = P();
    if (p.wife && p.wifeAboard) return FE.mainWife();
    var ab = G.Wives ? G.Wives.aboard() : []; if (!ab.length) return null;
    if (ab.length === 1) return FE.wife2(ab[0]);
    var t = mem().turn || {}, k = (kind || 'tavern') + ':';
    function last(w) { var v = t[k + w.id]; return v == null ? -1 : v; }
    return FE.wife2(ab.slice().sort(function (a, b) { return last(a) - last(b); })[0]);
  };
  /** 그 아내와 함께한 날을 적는다 (다음에는 다른 둘째 부인 차례) */
  function markTurn(kind, L) { if (!L) return; var m = mem(); m.turn = m.turn || {}; m.turn[kind + ':' + L.id] = S().day; }
  FE.markTurn = markTurn;
  function named(k) { return !k.unnamed && Fm().kidAge(k) >= 3; }
  function byAge(a, b) { return Fm().kidAge(b) - Fm().kidAge(a); }
  /** 집에 있는 아이들 [이름 있는 3살 넘은 아이, 갓난아기] — w 가 있으면 그 둘째 부인의 집 */
  FE.homeKids = function (w) {
    var p = P(), list = (w ? (G.Wives ? G.Wives.kidsOf(w) : []) : (p.kids || []).filter(function (k) { return !k.aboard && !k.nest && k.house == null && !k.away; }))
      .filter(function (k) { return !k.married && !k.lost; });   // 시집간 딸·섬에서 사라진 아이는 집 장면에 나오지 않는다 (2026-10-26)
    return { kids: list.filter(named).sort(byAge), babies: list.filter(function (k) { return !named(k); }) };
  };
  FE.aboardKids = function () {
    var list = (Fm().aboard() || []).slice();
    if (G.R.heroFemale() && G.SeaNest) G.SeaNest.list().forEach(function (k) { if (list.indexOf(k) < 0) list.push(k); });
    return list.filter(named).sort(byAge);
  };
  function hasMate() { var s = S(); return (s.mates || []).some(function (m) { return m.role === 'first' && !(G.R.mateHidden && G.R.mateHidden(m)); }); }

  /** 장면에 나오는 사람들 */
  FE.cast = function (o) {
    o = o || {};
    var s = S(), p = P(), c = o.city != null ? G.CITY_DATA[o.city] : (s.loc && s.loc.mode === 'city' ? G.CITY_DATA[s.loc.city] : null);
    var home = G.CITY_DATA[G.R.seat ? G.R.seat() : p.home];
    return { at: o.at, love: o.love || null, kids: (o.kids || []).slice(), babies: o.babies || [], aboard: !!o.aboard, mate: o.mate == null ? false : !!o.mate,
      city: c ? c.name : '', home: home ? home.name : '', days: o.days || 0, witness: !!o.witness, second: !!o.second, npc: o.npc || null, together: !!o.together };   // together: 아내와 함께 항해하고 같이 집에 돌아왔다
  };

  // ---------------------------------------------------------------- 조건
  function ageOf(k) { return k ? Fm().kidAge(k) : -1; }
  function test(tok, cs) {
    var not = tok.charAt(0) === '!', t = not ? tok.slice(1) : tok, L = cs.love, k1 = cs.kids[0], r;
    switch (t) {
      case 'wife': r = !!L && (L.kind === 'wife' || L.kind === 'husband'); break;
      case 'wife2': r = !!L && L.kind === 'wife2'; break;
      case 'lover': r = !!L && L.kind === 'lover'; break;
      case 'married': r = !!L && L.kind !== 'lover'; break;
      case 'matewife': r = !!L && L.mate; break;
      case 'maidwife': r = !!L && L.maid; break;
      case 'k1': r = cs.kids.length >= 1; break;
      case 'k2': r = cs.kids.length >= 2; break;
      case 'k3': r = cs.kids.length >= 3; break;
      case 'nokids': r = !cs.kids.length; break;
      case 'girl': r = !!k1 && k1.sex === 'f'; break;
      case 'boy': r = !!k1 && k1.sex !== 'f'; break;
      case 'small': r = !!k1 && ageOf(k1) < 8; break;
      case 'big': r = !!k1 && ageOf(k1) >= 12; break;
      case 'baby': r = cs.babies.length > 0; break;
      case 'preg': r = !!L && !!L.preg; break;
      case 'mate': r = cs.mate; break;
      case 'aboard': r = cs.aboard && cs.kids.length > 0; break;
      case 'second': r = cs.second; break;
      case 'witness': r = cs.witness; break;
      case 'rich': r = P().gold > 10000; break;
      case 'long': r = cs.days > 150; break;
      case 'together': r = !!cs.together; break;
      default: r = true;
    }
    return not ? !r : r;
  }
  function all(list, cs) { return !list || list.every(function (t) { return test(t, cs); }); }
  /** 그 사건이 지금 사람들로 일어날 수 있나 — kid 범위가 있으면 맞는 아이를 맏이 자리(k1)로 옮긴 cast 를 돌려준다 */
  FE.fits = function (ev, cs) {
    if (!ev || (cs.at && ev.at !== cs.at)) return null;
    var c2 = cs;
    if (ev.kid) {
      var pickK = cs.kids.filter(function (k) { var a = ageOf(k); return a >= ev.kid[0] && a <= ev.kid[1]; })[0];
      if (!pickK) return null;
      c2 = Object.assign({}, cs, { kids: [pickK].concat(cs.kids.filter(function (k) { return k !== pickK; })) });
    }
    if (!c2.love && ev.at !== 'home' && ev.at !== 'port' && !(G.R.heroFemale() && (ev.at === 'preg' || ev.at === 'birth'))) return null;
    return all(ev.need, c2) ? c2 : null;
  };
  /** 어울리는 사건 하나를 고른다 (많이 본 것일수록 덜, 바로 앞에 본 것은 빼고) */
  FE.choose = function (at, cs) {
    var m = mem(), cands = [];
    (G.FAMILY_EVENTS || []).forEach(function (ev) {
      if (ev.at !== at) return;
      var c2 = FE.fits(ev, cs); if (!c2) return;
      cands.push({ ev: ev, cs: c2, w: (ev.w || 1) / (1 + (m.seen[ev.id] || 0) * 2) * (ev.id === m.lastId ? 0.15 : 1) });
    });
    if (!cands.length) return null;
    var tot = cands.reduce(function (a, x) { return a + x.w; }, 0), r = U.rand() * tot;
    for (var i = 0; i < cands.length; i++) { r -= cands[i].w; if (r <= 0) return cands[i]; }
    return cands[cands.length - 1];
  };

  // ---------------------------------------------------------------- 글
  function kname(k) { return k ? Fm().kidName(k) : ''; }
  FE.fill = function (t, cs) {
    var L = cs.love, k = cs.kids, p = P();
    var V = {
      me: p.name, love: L ? L.name : '가족', you: L && L.kind === 'lover' ? '선장님' : '당신',
      k1: kname(k[0]), k2: kname(k[1]), k3: kname(k[2]), kids: k.map(kname).join('·') || '얘들아', child: k[0] ? (k[0].sex === 'f' ? '딸' : '아들') : '',
      baby: cs.babies.length ? kname(cs.babies[0]) : '아기', mate: (function () { var sp = G.Scenes.mateSpeaker('first'); return sp ? sp.name : ''; })(),
      city: cs.city, home: cs.home, days: String(cs.days || '')
    };
    return String(t).replace(/\{(\w+)(?:\|([^}]*))?\}/g, function (all0, key, post) {
      var v = V[key] == null ? '' : V[key];
      if (post == null) return v;
      return v + (post.indexOf('/') >= 0 ? U.jx(v, post) : post);
    });
  };
  /** 말하는 사람 → UI.say 의 화자 (없으면 null = 그 줄을 건너뛴다) */
  FE.speaker = function (w, cs) {
    var T0 = T();
    switch (w) {
      case 'n': return {};
      case 'me': return T0 && T0.playerSpeaker ? T0.playerSpeaker() : { name: P().name, portrait: P().portrait };
      case 'love': return cs.love ? cs.love.speaker : null;
      case 'k1': case 'k2': case 'k3': { var k = cs.kids[+w.charAt(1) - 1]; return k && HL() ? HL().speaker(k) : null; }
      case 'kids': { if (!cs.kids.length || !HL()) return null; var sp = Object.assign({}, HL().speaker(cs.kids[0])); if (cs.kids.length > 1) sp.name = cs.kids.map(kname).join('·'); return sp; }
      case 'mate': return cs.mate ? G.Scenes.mateSpeaker('first') : null;
      case 'npc': return cs.npc || null;
    }
    return null;
  };
  /** 장면 그림을 가리지 않게: 대화창 위에 서는 무릎상(half)은 빼고 대화창 안의 얼굴만 */
  FE.face = function (sp) { if (!sp) return sp; var o = Object.assign({}, sp); delete o.half; delete o.rigId; delete o.standScale; o.noStand = true; return o; };
  /** 실제로 나올 줄들 [[화자, 글]] (시험·미리보기) */
  FE.lines = function (ev, cs) {
    var out = [];
    var femaleLines = G.R.heroFemale() && G.FAMILY_FEMALE_LINES && G.FAMILY_FEMALE_LINES[ev.id];
    (femaleLines || ev.lines || []).forEach(function (ln) {
      if (!all(ln.if, cs)) return;
      var sp = FE.speaker(ln.w, cs); if (!sp) return;
      out.push([FE.face(sp), FE.fill(ln.t, cs), ln.w]);
    });
    return out;
  };

  // ---------------------------------------------------------------- 그림
  var curPic = null;
  /** 다른 가족 사건(성인 자녀·후계자 포함)도 같은 성별 규칙으로 그림을 고른다. */
  FE.imageKey = function (key) {
    if (G.R.heroFemale() && /^family-events\/(?!female\/)/.test(key || '')) {
      var fk = key.replace('family-events/', 'family-events/female/');
      if (G.Img && G.Img.file(fk)) return fk;
    }
    return key;
  };
  FE.showPic = function (ev) {
    ev = Object.assign({}, ev, { img: FE.imageKey(ev.img) });
    var root = document.getElementById('ui'), I = G.Img;
    if (!root || (!ev.canvas && (!ev.img || !I || !I.file(ev.img)))) return { stop: function () { return Promise.resolve(); } };   // ev.canvas: 꾸린 장면 (js/art/eventshot.js)
    if (curPic) curPic.stop();
    var fx = (G.FX && G.FX.famScene) || { w: 1008, top: 74 }, w = fx.w || 1008, h = Math.round(w * 256 / 576);
    // 손이나 해도가 아래쪽에 있는 원화는 대화창 위에 그림 전체를 맞춘다.
    if (ev.aboveDialog && fx.dialogGap && G.Game.uiH) {
      var room = G.Game.uiH() - fx.top - G.FX.dialogPanel.height - fx.dialogGap;
      w = Math.min(w, Math.floor(room * 576 / 256), Math.floor(UIW() - 20));
      h = Math.round(w * 256 / 576);
    }
    // 잔치처럼 원화가 더 좁은 장면은 대화창 위 높이를 유지하고 액자의 폭을 맞춘다.
    if (ev.aspectRatio > 0) w = Math.min(w, Math.round(h * ev.aspectRatio));
    var box = document.createElement('div');
    box.className = 'famscene wood brass-frame';
    box.style.cssText = 'left:' + Math.round((UIW() - w - 20) / 2) + 'px;top:' + (fx.top || 74) + 'px';
    var img = ev.canvas || document.createElement('img'); if (!ev.canvas) { img.src = I.src(ev.img); img.alt = ev.title || ''; } img.style.width = w + 'px'; img.style.height = h + 'px'; img.style.display = 'block';
    if (ev.objectPosition) { img.style.objectPosition=ev.objectPosition; img.style.transformOrigin=ev.objectPosition; }
    if (ev.objectFit) { img.style.objectFit=ev.objectFit; if(ev.objectFit==='contain')img.style.animation='none'; }
    var clip = document.createElement('div'); clip.className = 'fs-clip'; clip.style.width = w + 'px'; clip.style.height = h + 'px'; clip.appendChild(img);
    box.appendChild(clip);
    if (ev.title) { var t = document.createElement('div'); t.className = 'eventfx-title'; t.textContent = ev.title; box.appendChild(t); }
    root.appendChild(box); root.classList.add('homeart-on');
    // 옛이야기·전설 장면 그림(legend-events)은 그림 속 사람이 주인공이다 — 대화하는 사람은 그림 앞에 세우지 않고 대화창 얼굴로 (UI dialogShell)
    var cover = ev.noStand != null ? !!ev.noStand : String(ev.img).indexOf('legend-events/') === 0;
    if (cover) root.classList.add('scenepic-on');
    requestAnimationFrame(function () { box.classList.add('on'); });
    var hd = { box: box, cover: cover, stopped: false, pending: !ev.canvas };
    // 건물 창(도서관 서가·교역소·왕궁 메뉴 등)이 열린 채 사건이 시작되면 장면 그림(#ui 안, 창보다 아래 층)이 그 창에 가려 보이지 않았다
    //   (셰헤라자드: 서가에서 다섯 번째 책을 덮는 순간 — 2026-11-02 사용자 피드백). 그림을 띄우는 동안 이미 열린 창은 잠깐 감추고, 그림을 걷을 때 되돌린다.
    //   대화창은 창(.win)이 아니라 그대로 보이고, 장면 도중에 새로 뜨는 창(부하로 맞을지 묻기 등)도 감추지 않는다.
    hd.under = [].slice.call(document.querySelectorAll('.modal-back')).filter(function (m) {
      return m.querySelector(':scope > .win') && m.style.visibility !== 'hidden';
    });
    hd.under.forEach(function (m) { m.style.visibility = 'hidden'; });
    // 처음 보는 장면도 공용 로더의 재시도·미리 풀기를 거친다. 대화는 준비가 끝난 뒤 시작한다.
    hd.ready = ev.canvas ? Promise.resolve(ev.canvas) : I.wait(I.load(ev.img).then(function (loaded) {
      if (!loaded || hd.stopped) return loaded;
      if (img.src !== loaded.src) img.src = loaded.src;
      // 같은 주소라도 화면의 <img>는 따로 받아 풀 수 있다. 화면에 놓인 그림 자체가 풀릴 때까지 기다린다.
      return (img.decode ? img.decode() : Promise.resolve()).then(function () { return loaded; }, function () { return loaded; });
    })).then(function (loaded) {
      hd.pending = false;
      return loaded;
    }, function () { hd.pending = false; return null; });
    hd.stop = function () {
      if (hd.stopping) return hd.stopping;
      hd.stopped = true;
      (hd.under || []).forEach(function (m) { if (m.isConnected) m.style.visibility = ''; });   // 감춰 둔 창을 되돌린다
      hd.under = null;
      if (curPic === hd) { curPic = null; root.classList.remove('homeart-on'); root.classList.remove('scenepic-on'); }
      box.classList.remove('on');
      hd.stopping = new Promise(function (res) { setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); res(); }, 260); });
      return hd.stopping;
    };
    curPic = hd;
    return hd;
  };

  /** 떠 있는 장면 그림을 걷는다 */
  FE.stopPic = function () { return curPic ? curPic.stop() : Promise.resolve(); };
  /** 대화가 시작되기 전에 지금 장면 그림의 준비를 기다린다. 없는 파일 때문에 계속 막히지는 않는다. */
  FE.pendingPic = function () { return curPic && curPic.pending ? curPic.ready : null; };
  /** 업적처럼 다른 사건 안에서 열리는 장면: 원래 그림을 보관했다가 끝난 뒤 되돌린다. */
  FE.suspendPic = function () {
    var saved = curPic, restored = false;
    if (saved) { curPic = null; saved.box.hidden = true; }
    return { restore: function () {
      if (restored) return;
      restored = true;
      if (!saved || saved.stopped || !saved.box.isConnected || curPic) return;
      curPic = saved; saved.box.hidden = false;
      var root = document.getElementById('ui');
      if (root) { root.classList.add('homeart-on'); root.classList.toggle('scenepic-on', saved.cover); }
    } };
  };

  // ---------------------------------------------------------------- 효과
  function addLove(L, n) {
    if (!L || !n) return;
    if (G.Hell) n = G.Hell.aff(n);   // 헬: 하트가 세 배 더디다
    if (L.resident) { L.resident.aff = Math.min(100, (L.resident.aff || 0) + n); }
    else if (L.male) { var mate = (S().mates || []).filter(function (x) { return x.id === L.id; })[0]; if (mate) mate.aff = Math.min(100, (mate.aff || 0) + n); }
    else if (L.kind === 'lover') { var st = S().maids[L.id] || (S().maids[L.id] = { aff: 0, met: 0 }); st.aff = Math.min(100, (st.aff || 0) + n); }
    else if (L.kind === 'wife2' && L.w) L.w.love = Math.min(100, (L.w.love == null ? 70 : L.w.love) + n);
    else { var p = P(); p.wifeLove = Math.min(100, (p.wifeLove == null ? 70 : p.wifeLove) + n); }
  }
  FE.apply = function (fx, cs) {
    if (!fx) return '';
    var s = S(), p = P(), out = [];
    if (fx.aff && cs.love) { addLove(cs.love, fx.aff); out.push(cs.love.name + U.jx(cs.love.name, '와/과') + '의 정 +' + fx.aff); }
    if (fx.bond) { var ks = cs.kids.concat(cs.babies); ks.forEach(function (k) { Fm().addBond(k, fx.bond); }); if (ks.length) out.push('아이와의 사이 +' + fx.bond); }
    if (fx.fatigue && s.fleet) { s.fleet.fatigue = U.clamp((s.fleet.fatigue || 0) + fx.fatigue, 0, 100); out.push('피로 ' + fx.fatigue); }
    if (fx.hp) { p.hp = Math.min(100, (p.hp == null ? 100 : p.hp) + fx.hp); out.push('체력 +' + fx.hp); }
    if (fx.luck) { p.luck = Math.min(99, (p.luck || 50) + fx.luck); out.push('행운 +' + fx.luck); }
    return out.join(' · ');
  };

  // ---------------------------------------------------------------- 보여 주기
  FE.busy = false;
  /** 사건 하나를 그림과 함께 펼친다. evOrId: 사건 또는 id, cs: FE.cast(...) */
  FE.play = async function (evOrId, cs) {
    var ev = typeof evOrId === 'string' ? FE.EV(evOrId) : evOrId; if (!ev) return false;
    var c2 = FE.fits(ev, Object.assign({}, cs, { at: ev.at })); if (!c2) return false;
    var m = mem(), s = S();
    m.seen[ev.id] = (m.seen[ev.id] || 0) + 1; m.last = s.day; m.lastId = ev.id;
    FE.busy = true;
    if (G.Img && G.Img.preload) { try { await G.Img.preload([[FE.imageKey(ev.img)]], 1200); } catch (e) { /* 그림이 늦으면 글부터 */ } }
    var pic = FE.showPic(ev), res = '', fx = Object.assign({}, ev.fx || {});
    try {
      var ls = FE.lines(ev, c2);
      for (var i = 0; i < ls.length; i++) await UI.say(ls[i][1], ls[i][0]);
      if (ev.pick) {
        var opts = ev.pick.opts.map(function (o, j) { return { label: FE.fill(o.label, c2), value: j }; });
        var v = await UI.ask(FE.fill(ev.pick.text, c2), opts, FE.face(FE.speaker('me', c2))), o = ev.pick.opts[v] || ev.pick.opts[0];
        for (var key in (o.fx || {})) fx[key] = (fx[key] || 0) + o.fx[key];
        if (o.t) { var sp = FE.face(FE.speaker(o.t[0], c2)); if (sp) await UI.say(FE.fill(o.t[1], c2), sp); }
      }
      res = FE.apply(fx, c2);
    } catch (e) { console.error(e); }
    await pic.stop();
    FE.busy = false;
    if (res) UI.toast(ev.title + ' — ' + res, 'heart', 4500);
    G.State.log('「' + ev.title + '」 — ' + (c2.love ? c2.love.name + U.jx(c2.love.name, '와/과') + ' 함께' : '가족과 함께') + ' 보낸 시간.');
    if (G.Game.refreshHud) G.Game.refreshHud();
    return true;
  };
  /** 그 자리에 맞는 사건을 골라 펼친다 */
  FE.run = async function (at, cs) {
    var pk = FE.choose(at, Object.assign({}, cs, { at: at }));
    if (!pk) return false;
    return FE.play(pk.ev, pk.cs);
  };

  // ================================================================ 언제
  /** 바다 위 하루 (js/scenes/sea.js) — 배에 아내가 있으면 가끔 */
  FE.atSea = async function () {
    var s = S(), k = K(), m = mem(), L = FE.aboardWife('sea');
    if (!L || (G.Tutorial && G.Tutorial.active && G.Tutorial.active())) return false;
    if (m.sea != null && s.day - m.sea < (k.seaGap == null ? 20 : k.seaGap)) return false;
    if (!U.chance(k.seaChance == null ? 0.06 : k.seaChance)) return false;
    m.sea = s.day; markTurn('sea', L);
    return FE.run('sea', FE.cast({ love: L, kids: FE.aboardKids(), aboard: true, mate: hasMate() }));
  };
  /** 술집: 여급과 함께 시간을 보낸다 (js/city/tavern.js 여급 메뉴) — 할 수 있나 */
  FE.canDate = function (mid) {
    if (G.R.heroFemale()) return null;   // 여성 제독은 여급과 「함께 시간을 보낸다」(애인 장면)가 없다 — 메뉴에서 빠진다 (2026-11-23)
    var s = S(), st = s.maids && s.maids[mid], k = K(), d = mem().dates[mid];
    if (!st || (st.aff || 0) < (k.dateAff == null ? 40 : k.dateAff)) return { ok: false, why: '조금 더 가까워지면' };
    if (d != null && s.day - d < (k.dateGap == null ? 7 : k.dateGap)) return { ok: false, why: (k.dateGap || 7) - (s.day - d) + '일 뒤에' };
    return { ok: true };
  };
  FE.date = async function (c, maid) {
    var s = S();
    mem().dates[maid.id] = s.day;
    return FE.run('tavern', FE.cast({ city: c.id, love: FE.lover(maid), kids: [], mate: false }));
  };
  FE.canMateDate = function (d) {
    if (!G.R.heroFemale() || !G.Husbands || !G.Husbands.loveable(d)) return false;
    var m = (S().mates || []).filter(function (x) { return x.id === d.id; })[0], last = mem().dates['mate:' + d.id];
    var shared = (mem().turn || {})['tavern:' + d.id];
    if (shared != null) last = last == null ? shared : Math.max(last, shared);
    var pair = G.Romance && G.Romance.pairOf ? G.Romance.pairOf(d.id) : null;
    return !!(m && !(G.R.mateHidden && G.R.mateHidden(m)) && (!pair || (pair.stage !== 'wed' && pair.stage !== 'lover')) && (G.Husbands.is(d.id) || (m.aff || 0) >= (K().dateAff || 40)) && (last == null || S().day - last >= (K().dateGap || 7)));
  };
  FE.mateDate = async function (c, d) {
    if (!FE.canMateDate(d)) return false;
    mem().dates['mate:' + d.id] = S().day;
    var L = FE.husband(d.id, !G.Husbands.is(d.id));
    markTurn('tavern', L);
    return FE.run('tavern', FE.cast({ city: c.id, love: L, mate: false }));
  };
  /** 술집: 배에 탄 아내와 한잔 — 둘째 부인이 여럿이면 돌아가며, 저마다 dateGap일에 한 번 (본처·한 사람뿐이면 예전처럼) */
  function wifeLast(L) { var m = mem(), t = m.turn || {}, v = t['tavern:' + L.id]; return v != null ? v : (G.Wives && G.Wives.aboard().length > 1 ? null : m.dates._wife); }
  FE.canWifeDate = function () { var L = FE.aboardWife('tavern'), s = S(); if (!L) return false; var d = wifeLast(L); return d == null || s.day - d >= (K().dateGap || 7); };
  /** 다음에 함께할 수 있기까지 남은 날 (0 = 지금) */
  FE.wifeDateWait = function () { var L = FE.aboardWife('tavern'); if (!L) return 0; var d = wifeLast(L); return d == null ? 0 : Math.max(0, (K().dateGap || 7) - (S().day - d)); };
  FE.wifeDate = async function (c) {
    var L = FE.aboardWife('tavern'); if (!L) return false;
    mem().dates._wife = S().day; markTurn('tavern', L);
    if (L.male) mem().dates['mate:' + L.id] = S().day;
    return FE.run('tavern', FE.cast({ city: c.id, love: L, kids: FE.aboardKids(), aboard: true, mate: hasMate() }));
  };
  function awayDays() { var p = P(), m = mem(); var last = Math.max(p.homeSeen == null ? -1 : p.homeSeen, m.home == null ? -1 : m.home); return last < 0 ? 0 : S().day - last; }
  FE.awayDays = awayDays;
  /** 항구에 들어온 날 (js/scenes/city.js C.arrival) — 고향 부두의 마중, 배에 탄 아이와 빨래 */
  FE.arrive = async function (c) {
    var s = S(), p = P(), k = K(), m = mem();
    if (G.Tutorial && G.Tutorial.active && G.Tutorial.active()) return false;
    if (c.id === (G.R.seat ? G.R.seat() : p.home) && p.wife && !p.wifeAboard) {
      var away = awayDays();
      if (away >= (k.dockDays == null ? 120 : k.dockDays) && U.chance(k.dockChance == null ? 0.7 : k.dockChance)) {
        var hk = FE.homeKids();
        m.ret = s.day;
        return FE.play('dock_embrace', FE.cast({ at: 'dock', city: c.id, love: FE.mainWife(), kids: hk.kids, babies: hk.babies, mate: hasMate(), days: away }));
      }
    }
    var ak = FE.aboardKids();
    if (ak.length && c.port && (m.port == null || s.day - m.port >= (k.portGap == null ? 30 : k.portGap)) && U.chance(k.portChance == null ? 0.2 : k.portChance)) {
      m.port = s.day;
      var LP = FE.aboardWife('port'); markTurn('port', LP);
      return FE.run('port', FE.cast({ city: c.id, love: LP, kids: ak, aboard: true, mate: hasMate() }));
    }
    return false;
  };
  /** 집 문을 연 때 (js/city/misc.js 자택 · js/systems/wives.js 둘째 부인의 집) — 오래 떠났다 돌아왔으면 귀환 장면.
      w: 둘째 부인 (없으면 본처의 자택) */
  FE.homeReturn = async function (w) {
    var s = S(), p = P(), k = K(), m = mem();
    FE.entry = { day: s.day, played: false };
    var L = w ? FE.wife2(w) : FE.mainWife(); if (!L) return false;
    var away = w ? (w.seen == null ? 0 : s.day - w.seen) : awayDays();
    if (w) w.seen = s.day;
    if (!w && m.ret != null && s.day - m.ret <= 5) { m.home = s.day; return false; }   // 부두에서 막 마중을 받았다
    if (!w) m.home = s.day;
    if (away < (k.returnDays == null ? 45 : k.returnDays)) return false;
    var hk = FE.homeKids(w), together = w ? !!w.aboard : (G.R.heroFemale() ? true : !!p.wifeAboard);
    var ok = await FE.run('return', FE.cast({ love: L, kids: hk.kids, babies: hk.babies, days: away, together: together }));
    if (ok) { FE.entry.played = true; if (!w) m.ret = s.day; }
    return ok;
  };
  /** 아기 소식을 들은 날 (family.js·wives.js 의 「아기가 생겼어요」 대신) */
  FE.pregNews = async function (w) {
    var pr = P().pregSelf;
    var L = G.R.heroFemale() && pr ? FE.husband(pr.dad) : w ? FE.wife2(w) : FE.mainWife(); if (!L && !G.R.heroFemale()) return false;
    if (L) L.preg = true;
    var hk = FE.homeKids(w), ok = await FE.play('preg_news', FE.cast({ at: 'preg', love: L, kids: hk.kids, babies: hk.babies }));
    if (ok && FE.entry) FE.entry.played = true;
    return ok;
  };
  /** 해산 뒤 (family.js birthScene · firstMeet, wives.js) */
  FE.birth = async function (born, witness, w) {
    var L = w ? FE.wife2(w) : FE.mainWife(); if (!L && !G.R.heroFemale()) return false;
    var hk = FE.homeKids(w), others = hk.kids.filter(function (k) { return born.indexOf(k) < 0; });
    var ok = await FE.play(witness ? 'birth_hands' : 'birth_night', FE.cast({ at: 'birth', love: L, kids: others, babies: born, witness: witness }));
    if (ok && FE.entry) FE.entry.played = true;
    return ok;
  };
  /** 집에서의 하루 (자택·둘째 부인의 집에 들어가 다른 일이 끝난 뒤) — 임신 중이면 그 장면, 아니면 가족의 일상 */
  FE.homeDay = async function (w) {
    var s = S(), p = P(), k = K(), m = mem(), e = FE.entry;
    if (e && e.day === s.day && e.played) return false;
    var L = w ? FE.wife2(w) : FE.mainWife();
    if (!L && !G.R.heroFemale()) return false;
    var hk = FE.homeKids(w), pr = w ? w.preg : G.R.heroFemale() ? p.pregSelf : p.preg;
    if (G.R.heroFemale() && pr && pr.dad) L = FE.husband(pr.dad);
    if (pr && pr.told) {
      pr.fe = pr.fe || {};
      var id = pr.due - s.day <= (k.cradleDays == null ? 60 : k.cradleDays) ? (pr.fe.cradle ? null : 'preg_cradle') : (pr.fe.touch ? null : 'preg_touch');
      if (id) { pr.fe[id === 'preg_cradle' ? 'cradle' : 'touch'] = 1; if (L) L.preg = true; var ok0 = await FE.play(id, FE.cast({ at: 'preg', love: L, kids: hk.kids, babies: hk.babies })); if (ok0 && e) e.played = true; return ok0; }
    }
    if (!hk.kids.length) return false;
    if (!w && p.homeEvt === s.day) return false;                  // 아이와 얽힌 다른 일(homelife.js)이 오늘 있었다
    if (m.home2 != null && s.day - m.home2 < (k.homeGap == null ? 25 : k.homeGap)) return false;
    if (!U.chance(k.homeChance == null ? 0.5 : k.homeChance)) return false;
    m.home2 = s.day;
    var ok = await FE.run('home', FE.cast({ love: L, kids: hk.kids, babies: hk.babies }));
    if (ok && e) e.played = true;
    return ok;
  };
  /** 혼례 (청혼을 받아들인 직후) — o: {id, second, city} */
  FE.wedding = async function (o) {
    var s = S(), c = G.CITY_DATA[o.city != null ? o.city : s.loc.city], L;
    if (G.R.heroFemale()) L = FE.husband(o.id);
    else if (o.second && G.Wives) L = FE.wife2(G.Wives.of(o.id)); else L = FE.mainWife();
    if (!L) return false;
    var A = G.Art, npc = L.maid
      ? { name: '술집 주인', portrait: A.withImg(A.npcSpec('wedkeeper' + (c ? c.id : 0), 'keeper', c ? G.Img.folkStyle(c) : 'ib', 'm'), G.Img.chain.npc('innkeeper', c)), lang: 3 }
      : { name: '갑판장', portrait: A.withImg(A.npcSpec('boatswain', 'sailor', 'ib', 'm'), G.Img.chain.npc('boatswain')), lang: 3 };
    return FE.play(L.maid ? 'wed_tavern' : 'wed_ship', FE.cast({ at: 'wed', city: c ? c.id : null, love: L, mate: hasMate(), second: !!o.second, npc: npc }));
  };
})(window.G = window.G || {});
