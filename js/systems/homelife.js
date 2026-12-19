/* 자택에서 아이와 보내는 시간 (G.HomeLife) — 나이·고장에 맞는 아이 그림, 「아이와 함께」 할 일, 집에 들어설 때 생기는 일, 추억의 물건.
   내용은 js/data/homelife.js, 장면 그림은 js/art/homeart.js, 조정값은 G.BALANCE.homelife.

   저장 상태 (옛 저장에는 없다 — 쓸 때 만든다)
   · 아이: k.edu['해:h:할 일'] = 올해 했다, k.playDay = 마지막으로 함께한 날, k.aim = 꿈(str·int·mar·cha), k.once = {한 번뿐인 일},
           k.parentRegions = 출생 때 부모의 고장, k.portraitOptions = 한 번 뽑은 외형 번호들,
           k.birthPortrait = 자동 배정, k.portraitChoice = 직접 지정
           이전 일지의 portraitVariant·lookFolder·artFamily·daughterPortrait도 읽는다.
           k.touch = 아버지와 함께한 횟수(할 일·집에서 생긴 일마다 1 — 옛 저장은 지금까지 한 일 수로 시작). 딸은 50번을 넘으면 왕실이 탐내는 신부감 (js/systems/kidwed.js)
   · 제독: p.keeps = [{id, kid, y}] 추억의 물건, p.homeEvt = 집에서 일이 생긴 마지막 날, p.homeSeen = 집에 마지막으로 들른 날,
           p.homeGap = {dinner: 날, portrait: 해} */
(function (G) {
  'use strict';
  var U = G.U, HL = {};
  G.HomeLife = HL;
  function S() { return G.Game.state; }
  function F() { return G.Family; }
  function B() { return (G.BALANCE && G.BALANCE.homelife) || {}; }
  function LOOK() { return G.FAMILY_LOOK || { stages: [[3, 5], [8, 10], [13, 15], [20, 20]], scale: {}, region: {} }; }

  // ---------------------------------------------------------------- 아이 그림
  /** 세 살 아래는 자택에 직접 서지 않는다. */
  HL.stage = function (k) {
    var age = F().kidAge(k);
    return age < LOOK().stages[0][0] ? 0 : G.Img.childStage(age);
  };
  /** 딸 그림 폴더: 어머니의 고장 — 여급 그림 묶음과 같은 이름(images/maid-styles/<고장>, I.maidStyle). '' = 기본 */
  HL.region = function (k) {
    var p = S().player, w = (k && k.mother) || p.wife, I = G.Img;     // 둘째 부인의 아이는 그 어머니의 고장 (wives.js)
    try {
      if (w && G.MAID[w]) return I.maidStyle(w, G.CITY_DATA[G.MAID[w].city]) || '';
      if (w && G.MATE[w]) { var pool = I.MAID_POOL[(G.Art.mateSpec(w) || {}).style]; return (pool && pool[0]) || ''; }
    } catch (e) { /* 그림 규칙이 없으면 기본 그림 */ }
    return '';
  };
  /** 아이 그림 폴더: 딸은 생김새로 고른 지역 그림(HL.variant가 정함) 또는 어머니의 고장, 아들은 아버지(제독)의 생김새 (images/portraits/family/<폴더>/) */
  HL.folder = function (k) {
    if (k.artFolder != null) return k.artFolder;   // 동생이 된 아이는 아이 때 폴더 그대로 (siblings.js)
    if (k.sex !== 'f') return G.Img.heroLook ? G.Img.heroLook() : '';
    HL.variant(k);
    return k.lookFolder || HL.region(k);
  };

  // ---------------------------------------------------------------- 생김새: 어머니의 국적·고장에 맞는 피부색·머리색 (G.KID_LOOK — 2026-11-11 베타 피드백 #174)
  var LOOKV = 1;    // 이 규칙으로 정한 아이 (k.lookOk) — 규칙이 바뀌면 올려 다시 고르게 한다
  function KL() { return G.KID_LOOK || null; }
  function union(list) {
    var sk = {}, hr = {};
    list.forEach(function (x) { if (!x) return; x.skin.forEach(function (v) { sk[v] = 1; }); x.hair.forEach(function (v) { hr[v] = 1; }); });
    return { skin: Object.keys(sk), hair: Object.keys(hr) };
  }
  /** 그 사람의 고장들 (여급 그림 묶음 이름): 여급은 그 여급의 묶음, 부하는 양식(style)의 묶음 후보 모두 */
  function regionsOf(id) {
    var I = G.Img;
    try {
      if (id && G.MAID[id]) { var r = I.maidStyle(id, G.CITY_DATA[G.MAID[id].city]); return r ? [r] : []; }
      if (id && G.MATE[id]) { var st = (G.Art.mateSpec(id) || {}).style || G.MATE[id].style; return (I.MAID_POOL[st] || []).slice(); }
    } catch (e) { /* 그림 규칙이 없으면 모른다 */ }
    return [];
  }
  /** 그 사람이 가질 수 있는 피부색·머리색 {skin:[], hair:[]} — 사람마다 정한 것 → 고장들을 합친 것. 모르면 null */
  HL.personLook = function (id) {
    var L = KL(); if (!L || !id) return null;
    if (L.person[id]) return L.person[id];
    var rs = regionsOf(id).map(function (r) { return L.region[r]; }).filter(Boolean);
    return rs.length ? union(rs) : null;
  };
  /** 제독(아버지)의 고장들: 고향 도시 양식의 묶음 */
  function fatherRegions() {
    var p = S().player, c = G.CITY_DATA[p.home];
    try { return c ? (G.Img.MAID_POOL[G.Img.folkStyle(c)] || []).slice() : []; } catch (e) { return []; }
  }
  function fits(t, want) {
    return !!(t && want && t.skin.some(function (v) { return want.skin.indexOf(v) >= 0; }) && t.hair.some(function (v) { return want.hair.indexOf(v) >= 0; }));
  }
  /** 옛 일지에서 어머니의 생김새에 맞춰 주던 변형 번호와 지역 폴더를 복원한다. */
  HL.lookOptions = function (k) {
    var L = KL(), sx = k && k.sex === 'f' ? 'f' : 'm';
    if (!L || !k || sx !== 'f') return null;
    var mom = k.mother || S().player.wife, want = HL.personLook(mom);
    if (!want) return null;
    var out = [];
    for (var v = 1; v <= 5; v++) if (fits(L.variant[sx][v], want)) out.push({ v: v });
    regionsOf(mom).concat(fatherRegions()).forEach(function (r) {
      if (L.folder[r] && fits(L.folder[r], want) && !out.some(function (o) { return o.folder === r; })) out.push({ folder: r });
    });
    if (!out.length) { var r0 = HL.region(k); if (r0 && L.folder[r0]) out.push({ folder: r0 }); }   // 맞는 그림이 없으면 어머니 고장의 그림
    return out.length ? out : null;
  };
  /** 생김새에 맞는 공용 변형 번호들 (동생들이 서로 다른 얼굴을 고를 때 — siblings.js). null = 제한 없음 */
  HL.variantChoices = function (k) {
    var o = HL.lookOptions(k); if (!o) return null;
    return o.filter(function (x) { return x.v; }).map(function (x) { return x.v; });
  };
  function seedHash(k) {
    var b = k.born || {}, seed = [k.name || '', b.y || 0, b.m || 0, b.d || 0, k.mother || '', order(k)].join('|'), h = 2166136261;
    for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function order(k) {
    if (k.sibOrder) return k.sibOrder;
    var same = (S().player.kids || []).filter(function (x) { return (x.sex === 'f') === (k.sex === 'f'); });
    return Math.max(1, same.indexOf(k) + 1);
  }
  /** 같은 어머니에게서 태어난 아들·딸별 초상 폴더. 둘째부터는 자기 순번의 그림을 찾는다. */
  HL.portraitFamily = function (k) {
    if (k.artFamily != null) return k.artFamily;
    var p = S().player, mother = k.mother || p.wife;
    if (!mother) return '';
    var children = (p.kids || []).filter(function (kid) {
      return kid.sex === k.sex && (kid.mother || p.wife) === mother;
    });
    var n = k.sib ? k.sibOrder : children.indexOf(k) + 1;
    return 'from_' + mother + (n > 1 ? '_' + n : '');
  };
  function hometown(c) {
    if (!c) return '';
    var towns = KL().hometowns;
    return Object.keys(towns).find(function (r) { return towns[r].indexOf(c.id) >= 0; }) ||
      (G.Img.maidPool(c) || [])[0] || '';
  }
  function parentRegion(id) {
    if (!id) return '';
    var growth = KL().growth['mate:' + id];
    if (growth) return growth.home;
    // 여급의 임시 그림 묶음이나 이야기 동료가 합류한 항구는 본인의 출신지와 다를 수 있다.
    var maid = G.MAID[id], mate = G.MATE[id], range = G.MATE_RANGE && G.MATE_RANGE[id];
    var city = maid ? maid.city : mate && mate.home;
    if (city == null && mate && range) {
      // 같은 양식을 쓰는 런던·함부르크·암스테르담도 처음 머물던 항구로 가른다.
      // 고유 복식이 따로 있는 타지 사람의 경우에는 그 고장과 맞을 때만 쓴다.
      var town = G.CITY_DATA[range.home], local = hometown(town);
      if (town && (!mate.style || G.Img.folkStyle(town) === mate.style || regionsOf(id).indexOf(local) >= 0)) return local;
    }
    return hometown(G.CITY_DATA[city]) || regionsOf(id)[0];
  }
  // 제독의 고향과 아이의 실제 부모를 함께 본다. 옛 일지에 도시 양식의 여러 고장이 섞여 있으면 다시 찾는다.
  HL.parentRegions = function (k) {
    if (k.parentRegions && k.parentRegions.length && k.parentRegions.length <= 2) return k.parentRegions.slice();
    var p = S().player, c = G.CITY_DATA[p.home] || G.CITY_DATA[(G.NATIONS[p.nation] || {}).home], result = [];
    function add(r) { if (r && result.indexOf(r) < 0) result.push(r); }
    var saved = (k.artFamily || '').replace(/^from_/, '');
    if (saved && !G.MAID[saved] && !G.MATE[saved]) saved = saved.replace(/_\d+$/, '');
    var other = k.father || k.mother || (G.MAID[saved] || G.MATE[saved] ? saved : p.wife);
    add(parentRegion(other));
    add(hometown(c));
    return result;
  };
  function chosen(k) {
    return k.portraitChoice || (k.sex === 'f' && KL().daughterGrowth[k.daughterPortrait] ? 'v' + k.daughterPortrait : '');
  }
  // 제독·동료 그림이 빠져 원래 나이의 그림으로 대체된 경우도 걸러 낸다.
  function completePortrait(sex, id) {
    if (!KL().growth[id]) return LOOK().stages.every(function (entry) { return G.Img.childPair(sex, id, entry[1]); });
    var faces = new Set(), halves = new Set();
    return Object.values(G.FX.heroPortraitAge).every(function (age) {
      var pair = G.Img.childPair(sex, id, age);
      if (!pair || faces.has(pair.img) || halves.has(pair.half)) return false;
      faces.add(pair.img); halves.add(pair.half);
      return true;
    });
  }
  /** 양쪽 고장에 모두 맞는 사람도 목록에서 한 번만 센다. */
  HL.portraitPool = function (k) {
    var L = KL(), sex = k.sex === 'f' ? 'f' : 'm', regions = HL.parentRegions(k);
    return L.portraits[sex].concat(L.families).filter(function (item) {
      return L.matches(item[2], regions) && completePortrait(sex, item[0]);
    });
  };
  // 남은 후보 수로 똑같이 나뉘지 않는 끝부분은 버린다. 항해·사건의 난수 순서는 바꾸지 않는다.
  function randomIndex(n) {
    if (!window.crypto || !window.crypto.getRandomValues) return Math.floor(Math.random() * n);
    var word = new Uint32Array(1), limit = 0x100000000 - 0x100000000 % n;
    do { window.crypto.getRandomValues(word); } while (word[0] >= limit);
    return word[0] % n;
  }
  // 한 아이에게 한 번만 뽑는다. 옛 일지는 처음 창을 열 때 뽑고 현재 모습은 그대로 둔다.
  function portraitOptions(k, pool) {
    var available = pool.slice(), result = [], count = Math.min(G.BALANCE.family.portraitChoices, pool.length);
    (k.portraitOptions || []).forEach(function (id) {
      var i = available.findIndex(function (item) { return item[0] === id; });
      if (i >= 0 && result.length < count) result.push(available.splice(i, 1)[0]);
    });
    while (result.length < count) result.push(available.splice(randomIndex(available.length), 1)[0]);
    k.portraitOptions = result.map(function (item) { return item[0]; });
    return result;
  }
  HL.portraitChoices = function (k) {
    k.parentRegions = HL.parentRegions(k);
    // 이미 뽑은 네 명은 고장표를 고쳐도 그대로다. 옛 일지에 기록한 순서를 우선한다.
    var ids = k.portraitOptions, L = KL(), sex = k.sex === 'f' ? 'f' : 'm';
    if (Array.isArray(ids) && ids.length === G.BALANCE.family.portraitChoices && new Set(ids).size === ids.length) {
      var all = L.portraits[sex].concat(L.families);
      var saved = ids.map(function (id) { return all.find(function (item) { return item[0] === id; }); });
      if (saved.every(function (item) { return item && completePortrait(sex, item[0]); })) return saved;
    }
    return portraitOptions(k, HL.portraitPool(k));
  };
  /** 직접 지정 > 이전 딸 성장 초상 > 태어날 때의 모습 > 이전 일지의 전용 그림·변형·지역 순서. */
  HL.portraitId = function (k) {
    var pick = chosen(k) || k.birthPortrait;
    if (pick) return pick;
    var v = HL.variant(k), family = HL.portraitFamily(k);
    if (k.sex === 'f' && KL().daughterGrowth[v]) return 'v' + v;
    if (G.Img.familyPortrait(family, k.sex, 10, false)) return family;
    return v ? 'v' + v : k.lookFolder || k.artFolder || '';
  };
  HL.assignPortrait = function (k) {
    k.parentRegions = HL.parentRegions(k);
    var pool = HL.portraitPool(k);
    portraitOptions(k, pool);
    if (pool.some(function (item) { return item[0] === k.artFamily; })) {
      k.birthPortrait = k.artFamily;
      return;
    }
    var used = (S().player.kids || []).filter(function (kid) { return kid !== k && kid.sex === k.sex; }).map(HL.portraitId);
    var fresh = pool.filter(function (item) { return used.indexOf(item[0]) < 0; });
    if (fresh.length) pool = fresh;
    if (!pool.length) return;
    // 어머니에게 전해진 생김새 조건을 충족하는 그림이 있으면 자동 배정에서 먼저 쓴다.
    var L = KL(), mother = k.mother || S().player.wife, want = HL.personLook(mother);
    var close = pool.filter(function (item) {
      var id = item[0], v = +id.slice(1);
      return fits(k.sex === 'f' && L.daughterGrowth[v] || L.variant[k.sex][v] || L.folder[id], want);
    });
    var growth = close.filter(function (item) { return k.sex === 'f' && L.daughterGrowth[+item[0].slice(1)]; });
    if (growth.length || close.length) pool = growth.length ? growth : close;
    k.birthPortrait = pool[randomIndex(pool.length)][0];
    if (/^v\d+$/.test(k.birthPortrait)) k.portraitVariant = +k.birthPortrait.slice(1);
    k.lookOk = LOOKV;
  };

  /** 옛 일지의 공용 번호를 읽는다. 어머니 전용 그림이 따로 있는 경우 이 값은 예비 그림이다. */
  HL.variant = function (k) {
    if (!k) return 0;
    var id = chosen(k) || k.birthPortrait;
    if (id) return /^v\d+$/.test(id) ? +id.slice(1) : 0;
    if (k.lookOk === LOOKV) return k.lookFolder ? 0 : (+k.portraitVariant || 0);
    if (k.sex === 'f' && KL().daughterGrowth[k.portraitVariant]) return +k.portraitVariant;
    var opts = HL.lookOptions(k);
    if (opts) {
      var cur = +k.portraitVariant, keep = opts.filter(function (o) { return k.lookFolder ? o.folder === k.lookFolder : (o.v && o.v === cur); })[0];
      var pick = keep || opts[seedHash(k) % opts.length];
      k.portraitVariant = pick.v || 0;
      if (pick.folder) k.lookFolder = pick.folder; else delete k.lookFolder;
      k.lookOk = LOOKV;
      return k.portraitVariant;
    }
    var saved = +k.portraitVariant;
    if (saved >= 1 && saved <= 5) return saved;
    k.portraitVariant = seedHash(k) % 5 + 1;
    return k.portraitVariant;
  };
  /** 아이 그림 후보 (half = 무릎상) */
  HL.chain = function (k, half) {
    var st = HL.stage(k) || 5, id = HL.portraitId(k);
    var key = G.Img.childPortrait(k.sex, id, st, half);
    var out = G.Img.chain.kid(k.sex, order(k), st, HL.folder(k), half, HL.variant(k));
    if (key && out[0] !== key) out.unshift(key);
    return out;
  };
  /** 대화에서 말하는 아이 */
  HL.speaker = function (k, withAge) {
    var st = HL.stage(k), age = F().kidAge(k);
    return { name: k.name + (withAge ? ' (' + age + '세 · ' + F().bondWord(k) + ')' : ''), portrait: F().kidSpec(k), half: HL.chain(k, true), standScale: LOOK().scale[st] || 1, lang: 3 };
  };
  /** 집에 있는 아이들 (이름이 있고, 세 살부터, 견습으로 나가 있지 않은) */
  HL.kidsHome = function () {
    return (S().player.kids || []).filter(function (k) { return !k.unnamed && !k.aboard && !k.nest && k.house == null && !k.married && !k.away && F().kidAge(k) >= 3; });   // 시집간 딸은 집에 없다 (kidwed.js)
  };

  // ---------------------------------------------------------------- 집 안에 서 있는 가족
  /** 자택 화면에 세울 사람들 [{who:'wife'|'kid', k, name, sub, chain, scale}] — 아내와 집에 있는 아이들(어린 순). 아기는 아내 곁의 이름표로만 */
  HL.family = function () {
    var s = S(), p = s.player, out = [], Fm = F();
    var sibs = G.Siblings ? G.Siblings.family() : [];   // 새 제독의 동생들 (js/systems/siblings.js)
    if (!p.wife) return sibs;
    var ws = Fm.wifeSpeaker(), babies = (p.kids || []).filter(function (k) { return !k.aboard && !k.nest && k.house == null && Fm.kidAge(k) < 3; });
    var wchain = ws.half || [];
    if (!wchain.length && ws.portrait && G.Art.portraitKeys) { try { wchain = G.Img.chain.halfFor(G.Art.portraitKeys(ws.portrait)); } catch (e) { wchain = []; } }
    out.push({ who: 'wife', name: Fm.wifeName(), sub: babies.length ? babies.map(function (k, i) { var nm = Fm.kidName(k); return i === babies.length - 1 ? U.j(nm, '을/를') : nm; }).join('·') + ' 안고 있다' : (p.preg && p.preg.told ? '아기를 기다리는 중' : '아내'), chain: wchain, portrait: ws.portrait, scale: 1 });
    HL.kidsHome().slice().sort(function (a, b) { return Fm.kidAge(a) - Fm.kidAge(b); }).forEach(function (k) {
      out.push({ who: 'kid', k: k, name: k.name, sub: Fm.kidAge(k) + '세 ' + Fm.bondHearts(k), chain: HL.chain(k, true), portrait: Fm.kidSpec(k), scale: LOOK().scale[HL.stage(k)] || 1 });
    });
    return out.concat(sibs);
  };
  /** 자택 메뉴 화면의 가족 (misc.js HM.panel): 아내와 아이들이 방 안에 서 있다. 누르면 그 사람과 이야기한다 */
  HL.familyPanel = function (list0) {
    var list = list0 || HL.family(); if (!list.length) return null;     // list0: 다른 집의 사람들 (둘째 부인의 집 — wives.js)
    var fx = (G.FX && G.FX.homeFamily) || { h: 610, width: 1150, left: 50, bottom: 0, overlap: 0.3 };
    var el = U.el('div', 'home-family');
    el.style.cssText = 'left:' + fx.left + 'px;bottom:' + fx.bottom + 'px;width:' + fx.width + 'px;height:' + fx.h + 'px';
    // 사람이 많으면 겹쳐 세우고, 그래도 넘치면 모두 조금 줄인다
    var ws = list.map(function (f) { return fx.h * f.scale * 2 / 3; }), n = list.length;
    var total = ws.reduce(function (a, b) { return a + b; }, 0) * (1 - fx.overlap) + ws[n - 1] * fx.overlap;
    var k = Math.min(1, fx.width / total);
    list.forEach(function (f, i) {
      var h = Math.round(fx.h * f.scale * k), w = Math.round(h * 2 / 3);
      var one = U.el('div', 'hf-one ' + f.who);
      one.style.width = w + 'px'; one.style.height = h + 'px';
      if (i) one.style.marginLeft = -Math.round(w * fx.overlap) + 'px';
      one.style.zIndex = f.who === 'wife' ? 1 : 2 + i;
      one.style.animationDelay = (-i * 0.9) + 's';
      var key = G.Img.pick(f.chain), cv;
      if (key) cv = G.Img.make(f.chain, w * 2, h * 2, function () { return document.createElement('canvas'); }, { fit: 'contain' });
      else { one.classList.add('bust'); try { cv = G.Art.portraitCanvas(f.portrait, 200); } catch (e) { cv = document.createElement('canvas'); } }
      one.appendChild(cv);
      one.appendChild(U.el('div', 'hf-name wood', '<b>' + U.esc(f.name) + '</b><small>' + f.sub + '</small>'));
      one.title = f.who === 'wife' ? '아내와 이야기한다' : f.name + U.jx(f.name, '과/와') + ' 시간을 보낸다';
      one.onclick = function () {
        var C = G.Scenes.city;
        C.run(function () { return f.onClick ? f.onClick() : f.who === 'wife' ? F().talk() : HL.kidMenu(f.k); });
      };
      el.appendChild(one);
    });
    return el;
  };

  // ---------------------------------------------------------------- 글
  function fill(t, k) {
    var nm = k ? (G.Family && G.Family.given ? G.Family.given(k) : k.name) : '아이';   // 집 안의 장면은 성 없이 이름으로 (성은 아버지를 따라 붙는다 — family.js 2026-10-26)
    return fillName(t, nm);
  }
  function fillName(t, nm) {
    return String(t).replace(/\{name(?::([^}]+))?\}/g, function (_, pair) { return pair ? U.j(nm, pair) : nm; });
  }
  /** 줄 하나를 말한다: 'k:…' 아이 · 'w:…' 아내 · 'n:…' 설명 */
  function momSpeaker(k) {
    if (G.Wives && G.Wives.momSpeaker) return G.Wives.momSpeaker(k);
    return S().player.wife ? F().wifeSpeaker() : null;
  }
  async function line(l, k) {
    if (Array.isArray(l)) l = U.pick(l);
    var who = l.slice(0, 2), t = fill(l.slice(2), k), UI = G.UI;
    if (who === 'k:') { if (k) await UI.say(t, HL.speaker(k)); }
    else if (who === 'w:') { var ms = momSpeaker(k); if (ms) await UI.say(t, ms); }   // 그 아이와 한집에 사는 어머니 (둘째 이하 부인의 집이면 그 부인 — wives.js W.momSpeaker)
    else await UI.say(t, {});
  }
  async function lines(list, k) { for (var i = 0; i < (list || []).length; i++) await line(list[i], k); }
  HL.say = lines;   // 시험·다른 장면에서도 같은 규칙으로

  // ---------------------------------------------------------------- 아버지와 함께한 횟수
  HL.touch = function (k) {
    if (!k) return 0;
    if (k.touch == null) k.touch = Object.keys(k.edu || {}).filter(function (x) { return /:h:/.test(x); }).length;   // 옛 저장: 지금까지 함께한 일
    return k.touch;
  };
  HL.addTouch = function (k, n) { if (!k) return 0; k.touch = HL.touch(k) + (n == null ? 1 : n); return k.touch; };

  // ---------------------------------------------------------------- 결과
  var STAT = { str: '체력', 'int': '지력', mar: '무력', cha: '매력' };
  /** 제독도 아이와 함께하며 조금씩 다시 배운다 — pst: {능력치: n}, 저마다 절반 확률 (G.BALANCE.homelife.adultChance) */
  //   능력치를 곧바로 +1(상한 99) 하던 것이 성장 한도(G.Growth — 하루·한 해 한도, 높을수록 비싼 값)를 건너뛰었다 — 경험으로 돌린다 (QA 2026-10-23)
  //   ADULT_XP: +1 한 번에 쌓는 경험 (능력 60 아래에서 1 오르는 데 120 — 세 번쯤 함께하면 1, 높을수록 더디다 · 하루 한도 45)
  //   G.Growth 가 없으면(옛 구성) 능력마다 한 해 ADULT_YEAR 까지만 곧바로 오른다
  var ADULT_XP = 40, ADULT_YEAR = 2;
  function adult(pst) {
    var s = S(), p = s.player, out = [], ch = B().adultChance == null ? 0.5 : B().adultChance, GR = G.Growth;
    Object.keys(pst || {}).forEach(function (x) {
      if (!p.st || p.st[x] == null || !U.chance(ch)) return;
      var before = p.st[x];
      if (GR && GR.add && GR.state) {
        var xs = GR.state(), y0 = xs && xs.y && xs.y.n === s.date.y ? (xs.y[x] || 0) : 0;
        GR.add(x, ADULT_XP * pst[x], '아이와 함께하며 다시 배운다');
        var xs2 = GR.state(), y1 = xs2 && xs2.y && xs2.y.n === s.date.y ? (xs2.y[x] || 0) : 0;
        if (p.st[x] > before) out.push('제독 ' + STAT[x] + ' +' + (p.st[x] - before));
        else if (y1 > y0) out.push('제독 ' + STAT[x] + ' 경험 +' + (y1 - y0));
        return;
      }
      var yr = p.homeSt && p.homeSt.y === s.date.y ? p.homeSt : (p.homeSt = { y: s.date.y });
      var n = Math.min(pst[x], ADULT_YEAR - (yr[x] || 0)); if (n <= 0) return;
      p.st[x] = Math.min(B().adultMax || 99, p.st[x] + n);
      yr[x] = (yr[x] || 0) + (p.st[x] - before);
      if (p.st[x] > before) out.push('제독 ' + STAT[x] + ' +' + (p.st[x] - before));
    });
    return out;
  }
  HL.adult = adult;
  function homeCap(id, cap) { return Math.min(cap, Math.max(G.R.skill(id), 1)); }
  function skillHint(k, fx) {
    if (!fx || !fx.sk || !G.KidGrow) return '';
    return Object.keys(fx.sk).map(function (id) {
      var note = G.KidGrow.skillNote(k, id, homeCap(id, fx.sk[id]));
      return note ? ' <small>· ' + G.SKILL_BY_ID[id].name + note + '</small>' : '';
    }).join('');
  }
  /** fx를 아이에게 적용하고, 바뀐 것을 한 줄로 돌려준다 */
  function apply(fx, k, all) {
    var s = S(), p = s.player, out = [], b = B();
    if (!fx) return '';
    var kids = all ? HL.kidsHome() : [k];
    if (fx.bond) { kids.forEach(function (x) { F().addBond(x, fx.bond); }); out.push('사이 ' + (fx.bond > 0 ? '+' : '') + fx.bond); }
    if (k && !all) {
      if (!k.st) k.st = { str: 50, 'int': 50, mar: 50, cha: 50 };
      Object.keys(STAT).forEach(function (x) { if (fx[x]) { var gx = G.KidGrow ? G.KidGrow.statAdd(k, x, fx[x]) : (function () { var b0 = k.st[x]; k.st[x] = U.clamp(k.st[x] + fx[x], 1, b.statMax || 90); return k.st[x] - b0; })(); if (gx) out.push(STAT[x] + ' ' + (gx > 0 ? '+' : '') + gx); } });   // 타고난 그릇과 운 (js/systems/kidgrow.js)
      // 특기: 첫 단계는 누구나 가르칠 수 있고, 그 위는 제독(함대)이 아는 만큼만 — 할 일마다 상한이 있다
      if (fx.sk) Object.keys(fx.sk).forEach(function (id) {
        var cap = homeCap(id, fx.sk[id]);
        k.sk = k.sk || {};
        if (G.KidGrow ? G.KidGrow.skill(k, id, b.skillChance == null ? 0.6 : b.skillChance, cap) : ((k.sk[id] || 0) < cap && U.chance(b.skillChance == null ? 0.6 : b.skillChance) && (k.sk[id] = (k.sk[id] || 0) + 1))) { out.push(G.SKILL_BY_ID[id].name + ' ' + k.sk[id]); }
      });
      if (fx.lang) {
        var li = HL.teachLang(k);
        if (li != null) { k.lg = k.lg || {}; k.lg[li] = (k.lg[li] || 0) + 1; out.push(G.LANGS[li] + ' ' + G.LANG_LV[k.lg[li]]); }
      }
      if (fx.gold) { var g = Math.round((k.st['int'] || 50) * (b.ledgerGold || 4)); p.gold += g; out.push('금화 +' + U.num(g)); }
    }
    if (fx.pst) out = out.concat(adult(fx.pst));
    if (fx.rest) { s.fleet.fatigue = Math.max(0, (s.fleet.fatigue || 0) - (b.dinnerRest || 10)); }
    if (fx.keep) { if (HL.addKeep(fx.keep, all ? null : k)) out.push(fill(G.HOME_KEEPS[fx.keep].name, k) + U.jx(fill(G.HOME_KEEPS[fx.keep].name, k), '을/를') + ' 얻었다'); }
    return out.join(' · ');
  }
  /** 아이에게 가르칠 수 있는 말: 제독이 보통(2) 이상 하고 아이가 그보다 못하는 말 (아이는 보통까지) */
  HL.teachLang = function (k) {
    var p = S().player, best = null;
    (p.lg || []).forEach(function (lv, li) {
      var kl = (k.lg && k.lg[li]) || 0;
      if (lv >= 2 && kl < Math.min(2, lv) && li !== G.R.nativeLang(p.nation) && (best == null || lv > p.lg[best])) best = li;
    });
    return best;
  };
  HL.addKeep = function (id, k) {
    var p = S().player; p.keeps = p.keeps || [];
    if (p.keeps.some(function (x) { return x.id === id && (x.kid || '') === (k ? k.name : ''); })) return false;
    p.keeps.push({ id: id, kid: k ? k.name : '', y: S().date.y });
    return true;
  };

  // ---------------------------------------------------------------- 할 일
  function yearKey(a) { return S().date.y + ':h:' + a.id; }
  /** 이 아이와 지금 할 수 있는가 — {ok, why} */
  HL.can = function (a, k) {
    var s = S(), p = s.player, age = k ? F().kidAge(k) : 0;
    if (a.family) {
      if (!p.wife || !HL.kidsHome().length) return { ok: false, hide: true };
      p.homeGap = p.homeGap || {};
      if (a.gap && p.homeGap[a.id] != null && s.day - p.homeGap[a.id] < a.gap) return { ok: false, why: (a.gap - (s.day - p.homeGap[a.id])) + '일 뒤에' };
      if (a.gapYears && p.homeGap[a.id] != null && s.date.y - p.homeGap[a.id] < a.gapYears) return { ok: false, why: (p.homeGap[a.id] + a.gapYears) + '년에' };
      return { ok: true };
    }
    if (age < a.min || age > a.max) return { ok: false, hide: true };
    if (a.need === 'lang' && HL.teachLang(k) == null) return { ok: false, hide: true };
    if (a.need === 'sneak' && !p.wife) return { ok: false, hide: true };
    if (k.edu && k.edu[yearKey(a)]) return { ok: false, why: '올해는 했다' };
    return { ok: true };
  };
  function costText(a) { return (a.cost ? U.num(a.cost) + '닢' : '') + (a.cost && a.days ? ' · ' : '') + (a.days ? a.days + '일' : ''); }

  /** 체스: 아이의 지력과 제독의 지력을 견준다 */
  async function chess(k) {
    var me = G.R.stat('int') + U.ri(-12, 12), kid = (k.st['int'] || 50) + U.ri(-12, 12), UI = G.UI;
    var v = await UI.ask(fill('{name}의 기사가 깊숙이 들어왔다. 어떻게 둘까?', k), [{ label: '정석대로 받아친다', value: 'a' }, { label: '일부러 길을 열어 준다', value: 'b' }], HL.speaker(k));
    if (v === 'b' || kid > me) { await line(['k:외통수! …제가 이긴 거 맞죠?', 'k:이겼다! 아버지, 한 판 더 하실래요?'], k); return apply({ bond: v === 'b' ? 4 : 7, 'int': 2 }, k); }
    await line(['k:아… 거기에 성장이 있었네요. 졌습니다.', 'k:다음에는 그 수에 안 당할 거예요.'], k);
    return apply({ bond: 5, 'int': 1 }, k);
  }
  /** 앞날 이야기: 아이의 꿈을 듣는다 */
  async function dream(k) {
    var UI = G.UI, best = 'str';
    Object.keys(STAT).forEach(function (x) { if ((k.st[x] || 0) > (k.st[best] || 0)) best = x; });
    var aim = G.HOME_AIMS[k.aim || best], sp = HL.speaker(k);
    await UI.say(aim.say, sp);
    var v = await UI.ask(fill('{name:은/는} ' + aim.name + U.jx(aim.name, '이/가') + ' 되고 싶어 한다.', k), [
      { label: '「네 뜻대로 해 보아라. 내가 돕겠다.」', value: 'own' },
      { label: '「먼저 내 뒤를 이어 함대를 맡아 다오.」', value: 'heir' }], sp);
    if (v === 'own') {
      k.aim = k.aim || best;
      await UI.say('…정말입니까? 고맙습니다, 아버지. 부끄럽지 않게 하겠습니다.', sp);
      return apply({ bond: 8 }, k) + ' · 꿈: ' + aim.name + ' (해마다 ' + STAT[k.aim] + '이 더 자란다)';
    }
    var good = F().bond(k) >= 65;
    await UI.say(good ? '아버지의 배라면… 좋습니다. 그 길 위에서 제 꿈도 찾겠습니다.' : '…그럴 줄 알았습니다. 알겠습니다.', sp);
    return apply({ bond: good ? 3 : -4 }, k);
  }

  /** 아버지가 들려줄 수 있는 명언 — 제독이 3단계 이상 익힌 특기(말은 특기가 아니다)마다 하나. 없으면 공자 */
  HL.quotes = function () {
    var p = S().player, Q = G.HOME_QUOTES || {}, out = [];
    G.SKILLS.forEach(function (sk) { if ((p.sk && p.sk[sk.id] || 0) >= 3 && Q[sk.id]) out.push({ sk: sk.id, q: Q[sk.id] }); });
    if (!out.length && Q.nil) out.push({ sk: null, q: Q.nil });
    return out;
  };
  /** 가르침: 무엇을 가르칠지 고르고, 명언 하나를 들려준다 */
  async function lesson(k) {
    var UI = G.UI, sp = HL.speaker(k), L = G.HOME_LESSONS;
    var v = await UI.ask(fill('{name}에게 무엇을 가르칠까?', k), L.map(function (o, i) { return { label: o.label + skillHint(k, o.fx), value: i }; }), sp);
    var o = L[v] || L[0], res = [apply(o.fx, k)].concat(adult(o.pst));
    await line(o.say, k);
    var qs = HL.quotes(), cap = B().quoteSkillMax;
    var qi = await UI.ask('끝으로 어떤 말을 들려줄까?', qs.map(function (x, i) {
      var note = x.sk && G.KidGrow ? G.KidGrow.skillNote(k, x.sk, homeCap(x.sk, cap)) : '';
      return { label: x.q.who + (x.sk ? ' <small>(' + G.SKILL_BY_ID[x.sk].name + ')</small>' + note : ''), value: i };
    }), sp);
    var pick = qs[qi] || qs[0], q = pick.q;
    await UI.say('「' + q.ko + '」\n— ' + q.who + ', ' + q.src + '\n' + q.orig, playerSpeaker(k));
    await UI.say(q.why, playerSpeaker(k));
    await line(['k:…' + q.who + '. 그 이름, 잊지 않을게요.', 'k:그 말, 마음에 새겨 둘게요. 아버지 목소리로요.', 'k:어려운데… 조금은 알 것 같아요.'], k);
    k.quotes = k.quotes || []; if (k.quotes.indexOf(q.who + ':' + (pick.sk || 'nil')) < 0) k.quotes.push(q.who + ':' + (pick.sk || 'nil'));   // 들은 명언 (수첩·뒤를 이을 때)
    var fx = { bond: 2 }; if (pick.sk) { fx.sk = {}; fx.sk[pick.sk] = cap; }
    res.push(apply(fx, k));
    return res.filter(Boolean).join(' · ');
  }
  /** 대화창에서 제독이 말한다 (아이와 마주 선다) */
  function playerSpeaker(k) {
    var p = S().player, me = { name: p.name, rigId: 'player', portrait: p.portrait, half: G.Img.chain.heroHalf ? G.Img.chain.heroHalf() : null, lang: 3 };
    if (!k) return me;
    var kid = HL.speaker(k);
    me.layout = 'duo'; me.side = 'left'; me.partner = kid;
    return me;
  }
  /** 엄마 몰래: 어디로 갈지 고르고, 돌아올 때 들키기도 한다 */
  async function sneak(k) {
    var UI = G.UI, p = S().player, L = G.HOME_SNEAK, sp = HL.speaker(k);
    var v = await UI.ask(fill('{name:과/와} 어디로 몰래 다녀올까?', k), L.map(function (o, i) { return { label: o.label + (o.cost ? ' (금화 ' + U.num(o.cost) + '닢)' : ''), value: i }; }), sp);
    var o = L[v] || L[0];
    if (o.cost && p.gold < o.cost) { UI.toast('주머니가 비어 장터 대신 바닷가로 갔다.', 'coin'); o = L[0]; }
    if (o.cost) p.gold -= o.cost;
    await line(o.say, k);
    var res = [apply(o.fx, k)].concat(adult(o.pst));
    S().fleet.fatigue = Math.max(0, (S().fleet.fatigue || 0) - (B().sneakRest || 5));      // 제독도 바람을 쐬었다
    var C = G.HOME_SNEAK_CAUGHT;
    if (U.chance(B().sneakCaught == null ? 0.4 : B().sneakCaught)) { await lines(C.lines, k); F().addBond(k, 2); res.push('들켰다 — 그래도 사이 +2'); }
    else await lines(C.safe, k);
    return res.filter(Boolean).join(' · ');
  }

  /** 할 일 하나를 한다 */
  HL.run = async function (a, k) {
    var s = S(), p = s.player, UI = G.UI, b = B();
    if (a.cost && p.gold < a.cost) { UI.toast('금화가 모자랍니다. (' + U.num(a.cost) + '닢)', 'coin'); return; }
    var art = G.HomeArt ? G.HomeArt.show(a.pic, { title: a.name }) : null;
    var res = '';
    try {
      var cold = k && !a.family && F().bond(k) < (b.cold || 30) && a.cold;
      if (a.cost) p.gold -= a.cost;
      if (a.family) {
        var ks = HL.kidsHome(), kk = U.pick(ks);
        await lines(a.intro, kk);
        res = apply(a.fx, null, true);
        ks.forEach(function (x) { HL.addTouch(x); });
        await lines(a.done, kk);
        p.homeGap = p.homeGap || {}; p.homeGap[a.id] = a.gapYears ? s.date.y : s.day;
      } else {
        await line(a.intro[0], k);
        if (cold) await lines(a.cold, k); else await lines(a.intro.slice(1), k);
        if (a.need === 'chess') res = await chess(k);
        else if (a.need === 'dream') res = await dream(k);
        else if (a.need === 'lesson') res = await lesson(k);
        else if (a.need === 'sneak') res = await sneak(k);
        else if (a.pick) {
          var opts = a.pick.opts.map(function (o, i) { return { label: o.label + (o.cost ? ' (금화 ' + U.num(o.cost) + '닢)' : '') + skillHint(k, o.fx), value: i }; });
          var v = await UI.ask(fill(a.pick.text, k), opts, HL.speaker(k)), o = a.pick.opts[v] || a.pick.opts[0];
          if (o.cost && p.gold < o.cost) { UI.toast('금화가 모자라 구경만 하고 돌아왔다.', 'coin'); o = a.pick.opts[a.pick.opts.length - 1]; }
          if (o.cost) p.gold -= o.cost;
          res = apply(o.fx, k);
          if (o.say) await line(o.say, k);
        } else {
          res = apply(a.fx, k);
          await lines(a.done, k);
        }
        if (cold) F().addBond(k, b.coldBonus || 2);          // 서먹한 아이일수록 함께한 시간이 크다
        k.edu = k.edu || {}; HL.touch(k); k.edu[yearKey(a)] = 1; k.playDay = s.day; HL.addTouch(k);
      }
    } catch (e) { console.error(e); }
    if (art) await art.stop();
    if (a.days) await UI.fade(function () { return G.Game.passDays(a.days, true); });
    if (res) UI.toast((k && !a.family ? k.name + ' — ' : '가족 — ') + res, 'heart', 5000);
    if (k && !a.family) G.State.log('자택 — ' + k.name + ': ' + a.name + '.');
    if (G.Game.cityHud) G.Game.cityHud();
  };

  /** 자택 메뉴 「아이와 함께」 */
  HL.menu = async function () {
    var UI = G.UI, s = S();
    for (;;) {
      var kids = HL.kidsHome();
      if (!kids.length) { UI.toast('집에 함께 시간을 보낼 아이가 없습니다.', 'heart'); return; }
      var opts = kids.map(function (k, i) {
        return { label: k.name + ' <small class="muted">' + F().kidAge(k) + '세 · ' + (k.sex === 'f' ? '딸' : '아들') + (k.aim ? ' · 꿈: ' + G.HOME_AIMS[k.aim].name : '') + '</small>', right: F().bondHearts(k), value: i, thumb: kidThumb(k), icon: 'heart' };
      });
      G.HOME_ACTS.filter(function (a) { return a.family; }).forEach(function (a) {
        var c = HL.can(a); if (c.hide) return;
        opts.push({ label: a.name, right: c.ok ? costText(a) : c.why, value: 'f:' + a.id, icon: a.icon, disabled: !c.ok });
      });
      if ((s.player.keeps || []).length) opts.push({ label: '추억 상자를 열어 본다', right: s.player.keeps.length + '점', value: 'keeps', icon: 'chest' });
      var v = await UI.choose('아이와 함께', opts, { width: 620, icon: 'heart', text: '누구와 시간을 보낼까요? 같은 일은 아이마다 한 해에 한 번씩 할 수 있습니다.' });
      if (v == null) return;
      if (v === 'keeps') { await HL.keeps(); continue; }
      if (typeof v === 'string') { var fa = G.HOME_ACTS.filter(function (a) { return 'f:' + a.id === v; })[0]; if (fa && HL.can(fa).ok) await HL.run(fa); continue; }
      await HL.kidMenu(kids[v]);
    }
  };
  function kidThumb(k) { var key = G.Img.pick(HL.chain(k, false)); return key ? G.Img.src(key) : null; }
  HL.chooseKidPortrait = async function (k) {
    var current = chosen(k), stage = HL.stage(k) || 5;
    var opts = HL.portraitChoices(k).map(function (item) {
      var pair = G.Img.childPair(k.sex, item[0], stage);
      var active = current === item[0];
      return { label: item[1], value: item[0], cls: 'kid-look' + (active ? ' selected' : ''),
        html: '<div class="kid-look-art"><img class="kid-knee" alt="" src="' + U.esc(G.Img.src(pair.half)) +
          '"><img class="choice-thumb" alt="" src="' + U.esc(G.Img.src(pair.img)) + '"></div><span>' + U.esc(item[1]) +
          '</span>' + (active ? '<small>선택 중</small>' : '') };
    });
    opts.push({ label: '자동 배정', value: 0, right: current ? '' : '선택 중', icon: 'heart' });
    var choice = await G.UI.choose((k.sex === 'f' ? '딸' : '아들') + '의 성장 초상', opts, {
      width: 780, icon: 'heart', cls: 'kid-looks', text: '부모의 고장에 어울리는 모습입니다. 자라면서 얼굴과 옷차림이 달라집니다.'
    });
    if (choice == null) return;
    delete k.daughterPortrait;
    if (choice === 0) delete k.portraitChoice;
    else k.portraitChoice = choice;
  };
  HL.kidMenu = async function (k) {
    var UI = G.UI;
    for (;;) {
      var list = G.HOME_ACTS.filter(function (a) { return !a.family && !HL.can(a, k).hide; });
      var opts = list.map(function (a) {
        var c = HL.can(a, k);
        return { label: a.name + skillHint(k, a.fx), right: c.ok ? costText(a) : c.why, value: a.id, icon: a.icon, disabled: !c.ok };
      });
      opts.push({ label: '성장 초상 고르기', value: 'portrait', thumb: kidThumb(k) });
      var st = k.st || {};
      var v = await UI.choose(k.name + ' (' + F().kidAge(k) + '세)', opts, { width: 600, icon: 'heart',
        text: F().bondHearts(k) + ' ' + F().bondWord(k) + ' · 함께한 시간 ' + HL.touch(k) + '번 — 체력 ' + (st.str || 0) + ' · 지력 ' + (st['int'] || 0) + ' · 무력 ' + (st.mar || 0) + ' · 매력 ' + (st.cha || 0) +
          (Object.keys(k.sk || {}).length ? '<br><small class="muted">' + Object.keys(k.sk).map(function (id) { return (G.SKILL_BY_ID[id] || { name: id }).name + ' ' + k.sk[id]; }).join(' · ') + '</small>' : '') });
      if (v == null) return;
      if (v === 'portrait') { await HL.chooseKidPortrait(k); continue; }
      var a = list.filter(function (x) { return x.id === v; })[0];
      if (!a || !HL.can(a, k).ok) continue;
      await HL.run(a, k);
    }
  };
  /** 추억 상자 */
  HL.keeps = async function () {
    var p = S().player, UI = G.UI;
    var html = (p.keeps || []).map(function (x) {
      var d = G.HOME_KEEPS[x.id] || { name: x.id, icon: 'heart' }, nm = fillName(d.name, x.kid || '아이');
      return '<div class="choice" style="cursor:default">' + G.icon(d.icon) + '<span>' + U.esc(nm) + '</span><span class="r">' + (x.kid ? U.esc(x.kid) + ' · ' : '') + x.y + '년</span></div>';
    }).join('');
    await UI.window({ title: '추억 상자', icon: 'chest', width: 520, html: '<div class="choices">' + html + '</div><div class="muted" style="margin-top:10px;font-size:15px">먼 바다에서 가끔 꺼내 보면 피로가 조금 풀린다.</div>', buttons: [{ label: '닫는다', value: 1 }] }).result;
  };

  // ---------------------------------------------------------------- 집에 들어설 때 생기는 일
  function eligible(h, k) {
    var s = S(), p = s.player, age = F().kidAge(k), b = B(), bond = F().bond(k);
    if (age < h.min || age > h.max) return false;
    if (h.when === 'longAway') return p.homeSeen != null && s.day - p.homeSeen >= (b.longAway || 300);
    if (h.when === 'birthday') {
      if (k.bday === s.date.y) return false;
      var d = Math.abs((s.date.m - k.born.m) * 30 + (s.date.d - k.born.d)); d = Math.min(d, 360 - d);
      return d <= (b.birthdayDays || 10);
    }
    if (h.when === 'lowBond') return bond < 45;
    if (h.when === 'highBond') return bond >= 60;
    if (h.when === 'tutor') return !!(k.edu && (k.edu[s.date.y] || k.edu[s.date.y - 1]));
    return true;
  }
  /** 자택에 들어섰을 때 (misc.js HM.enter): 가끔 아이와 얽힌 일이 생긴다 */
  HL.happen = async function () {
    var s = S(), p = s.player, b = B(), UI = G.UI;
    p.homeGap = p.homeSeen == null ? 0 : s.day - p.homeSeen; p.homeGapDay = s.day;   // 얼마 만에 집에 왔나 — 아내의 「오래 비웠다 돌아온」 말 (family.js F.talk · voice.js)
    if (G.Siblings) { try { if (await G.Siblings.check()) { p.homeSeen = s.day; return; } } catch (e) { console.error(e); } }   // 스물두 살이 넘은 동생이 떠난다 (js/systems/siblings.js)
    if (G.KidWed) { try { if (await G.KidWed.check()) { p.homeSeen = s.day; return; } } catch (e) { console.error(e); } }   // 열여덟 살이 된 딸의 혼례 (js/systems/kidwed.js)
    var kids = HL.kidsHome(), seen = p.homeSeen;
    if (!p.wife || !kids.length) { p.homeSeen = s.day; return; }
    var gap = b.happenGap == null ? 20 : b.happenGap;
    var list = [];
    G.HOME_HAPPEN.forEach(function (h) { kids.forEach(function (k) { if (eligible(h, k)) list.push([h, k]); }); });
    p.homeSeen = s.day;
    // 오래 떠나 있다 돌아온 날·생일은 꼭, 그 밖에는 가끔
    var must = list.filter(function (x) { return x[0].when === 'longAway' || x[0].when === 'birthday'; });
    if (!must.length && ((p.homeEvt != null && s.day - p.homeEvt < gap) || !U.chance(b.happenChance == null ? 0.55 : b.happenChance))) return;
    var pickd = must.length ? must[0] : U.pick(list.filter(function (x) { return x[0].id !== p.homeLast; }));
    if (!pickd) return;
    var h = pickd[0], k = pickd[1];
    p.homeEvt = s.day; p.homeLast = h.id; void seen;
    if (h.when === 'birthday') k.bday = s.date.y;
    HL.addTouch(k);
    var art = G.HomeArt ? G.HomeArt.show(h.pic, {}) : null, res = '';
    try {
      await lines(h.lines, k);
      var opts = h.pick.opts.map(function (o, i) { return { label: fill(o.label, k) + (o.cost ? ' (금화 ' + U.num(o.cost) + '닢)' : '') + (o.days ? ' (' + o.days + '일)' : ''), value: i }; });
      var v = await UI.ask(fill(h.pick.text, k), opts, HL.speaker(k)), o = h.pick.opts[v] || h.pick.opts[0];
      if (o.cost && p.gold < o.cost) { UI.toast('금화가 모자랍니다.', 'coin'); o = h.pick.opts[h.pick.opts.length - 1]; }
      if (o.cost) p.gold -= o.cost;
      res = apply(o.fx, k);
      if (o.say) await line(o.say, k);
      if (o.days) await UI.fade(function () { return G.Game.passDays(o.days, true); });
    } catch (e) { console.error(e); }
    if (art) await art.stop();
    if (res) UI.toast(k.name + ' — ' + res, 'heart', 5000);
    if (G.Game.cityHud) G.Game.cityHud();
  };

  // ---------------------------------------------------------------- 날·해
  /** 날마다 (W.daily): 먼 바다에서 가끔 추억의 물건을 꺼내 본다 */
  HL.daily = function () {
    var s = S(), p = s.player, b = B(), out = [];
    var keeps = (p.keeps || []).filter(function (x) { return G.HOME_KEEPS[x.id] && G.HOME_KEEPS[x.id].sea; });
    if (!keeps.length || !s.loc || s.loc.mode !== 'sea' || (s.fleet.fatigue || 0) < (b.keepFatigue || 25)) return out;
    if (!U.chance(b.keepChance == null ? 0.03 : b.keepChance)) return out;
    var x = U.pick(keeps);
    s.fleet.fatigue = Math.max(0, s.fleet.fatigue - (b.keepRest || 4));
    out.push({ icon: 'heart', text: fillName(G.HOME_KEEPS[x.id].sea, x.kid || '아이') });
    return out;
  };
  /** 해마다 (W.newYear): 꿈을 정한 아이는 그 능력이 하나 더 자란다 */
  HL.newYear = function () {
    (S().player.kids || []).forEach(function (k) {
      if (k.aim && k.st && k.st[k.aim] != null && !k.away && !k.crew) { if (G.KidGrow) G.KidGrow.stat(k, k.aim, 1); else k.st[k.aim] = Math.min(B().statMax || 90, k.st[k.aim] + 1); }
    });
    return [];
  };
})(window.G = window.G || {});
