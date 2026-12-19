/* Family, succession, retirement and endings. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, A = G.Art;
  var F = {};
  G.Family = F;
  function S() { return G.Game.state; }

  /** 아내: 여급(G.MAID) 또는 부하였던 사람(G.MATE — 여성 항해사·철새·마녀) */
  F.wifeMate = function () { var w = S().player.wife; return w && !G.MAID[w] && G.MATE[w] ? G.MATE[w] : null; };
  F.wifeName = function () {
    var w = S().player.wife; if (!w) return '';
    return G.MAID[w] ? G.MAID[w].name : G.MATE[w] ? G.MATE[w].name : '아내';
  };
  F.wifeSpeaker = function () {
    var s = S(), m = G.MAID[s.player.wife];
    if (m && m.royal && G.Princess) return G.Princess.speaker(m.id);
    if (m) return G.Scenes.city.B.tavern.maidSpeaker(m);
    var md = F.wifeMate();
    if (md) return { name: md.name, rigId: 'mate:' + md.id, portrait: G.Scenes.mateSpec(md.id), half: G.Img.chain.mateHalf ? G.Img.chain.mateHalf(md.id) : null, lang: 3 };
    return { name: '', portrait: null };
  };
  F.kidAge = function (k) { var s = S(); return s.date.y - k.born.y - ((s.date.m < k.born.m || (s.date.m === k.born.m && s.date.d < k.born.d)) ? 1 : 0); };
  F.kidSpec = function (k) {
    var sp = A.portraitSpec({ seed: 'kid_' + k.name + k.born.y, culture: 'med', g: k.sex === 'f' ? 'f' : 'm', age: 'young', beard: 0 });
    var kids = (S().player.kids || []).filter(function (x) { return (x.sex === 'f') === (k.sex === 'f'); });
    var order = Math.max(1, kids.indexOf(k) + 1);
    return A.withImg(sp, G.HomeLife ? G.HomeLife.chain(k, false) : G.Img.chain.kid(k.sex, order));   // 나이·부모 고장에 맞는 그림 (homelife.js)
  };

  function cfg() { return (G.BALANCE && G.BALANCE.family) || {}; }
  var NAMES = {
    PT: { m: ['주앙', '마누엘', '디오구', '페드루', '안토니우', '프란시스쿠', '루이스', '가스파르', '베르나르두'], f: ['마리아', '이자벨', '레오노르', '베아트리스', '카타리나', '이네스', '주아나', '브리테스'] },
    ES: { m: ['후안', '페드로', '루이스', '디에고', '안토니오', '프란시스코', '알론소', '곤살로', '에르난도'], f: ['마리아', '이사벨', '레오노르', '베아트리스', '카탈리나', '이네스', '후아나', '엘비라'] }
  };
  F.names = function (sex) { var nat = S().player.nation, N = G.NATIONS && G.NATIONS[nat], n = NAMES[nat] || (N && N.kids) || NAMES.PT; return n[sex === 'f' ? 'f' : 'm']; };   // 잉글랜드·네덜란드·오스만·조선의 아이 이름은 G.NATIONS.kids (js/data/base.js)
  F.kidName = function (k) { return k.unnamed ? (k.sex === 'f' ? '갓 태어난 딸' : '갓 태어난 아들') : k.name; };

  // ---------------------------------------------------------------- 성: 아이는 아버지의 성을 물려받는다 (사용자 요청 2026-10-26)
  /* 이름은 지어 주고 성은 아버지에게서 — k.given(지은 이름) · k.surname(아버지의 성) · k.name(부르는 이름 = 둘을 붙인 것, 만들기 화면과 같은 규칙).
     뒤를 이은 아이는 그 이름·성 그대로 새 제독(p.given · p.surname · p.name)이 되어 그 아이들에게 다시 성을 물려준다.
     예전에는 이름만 지어 성이 사라졌다. 옛 저장(제독의 성이 적혀 있지 않은 일지 — 대를 이은 제독 등):
       첫 제독의 이름이 「이름 성」꼴이면 그 성을 불러올 때 붙이고(F.fixNames), 아니면 아기 이름을 지을 때·대를 이을 때 한 번 묻는다(F.askSurname) */
  F.fullName = function (given, sur) {
    var C = G.Scenes && G.Scenes.create, ko = /^[가-힣]+$/, p = S() && S().player;
    given = String(given || '').trim(); sur = String(sur || '').trim();
    // 성을 앞에 붙여 부르는 집안(이강희처럼)이면 아이 이름도 성을 앞에 — 프란시스쿠처럼 긴 이름이어도 한 집안이 같은 꼴로 (이프란시스쿠)
    if (sur && given && ko.test(sur) && ko.test(given) && p && p.surname === sur && p.given != null && p.name === sur + p.given) return sur + given;
    return C && C.fullName ? C.fullName(given, sur) : [given, sur].filter(Boolean).join(' ');
  };
  /** 성을 뺀 이름 (지은 이름) — 옛 아이는 이름이 곧 지은 이름 */
  F.given = function (k) { return !k ? '' : k.given != null ? k.given : (k.name || ''); };
  /** 집안의 성 — 모르면 null */
  F.surname = function () { var p = S().player; return p && typeof p.surname === 'string' ? p.surname : null; };
  /** 지은 이름에 집안의 성을 붙여 아이의 이름으로 (성을 모르면 이름만 — 나중에 성을 정하면 붙는다) */
  F.setKidName = function (k, given) {
    var sur = F.surname();
    given = stripSurname(String(given || '').trim(), sur);   // 성까지 넣어 지었어도 두 번 붙지 않게
    k.given = given; if (sur != null) k.surname = sur; else delete k.surname;
    k.name = F.fullName(given, sur || ''); k.unnamed = false;
    return k.name;
  };
  function stripSurname(name, sur) {
    name = String(name || ''); if (!sur) return name;
    if (name.length > sur.length + 1 && name.slice(-(sur.length + 1)) === ' ' + sur) return name.slice(0, -(sur.length + 1)).trim();
    if (/^[가-힣]+$/.test(name) && name.length > sur.length && name.indexOf(sur) === 0 && /^[가-힣]+$/.test(sur)) return name.slice(sur.length);
    return name;
  }
  function founderName() { var s = S(), l = s.lineage; return String((l && l.length && l[0].name) || s.player.name || ''); }
  /** 첫 제독의 이름이 「이름 성」꼴(띄어 씀)이면 그 성 — 만들기 화면이 서양식 이름을 이렇게 붙인다 */
  function sureSurname() { var n = founderName(), i = n.indexOf(' '); return i > 0 ? n.slice(i + 1).trim() : null; }
  var KO_SUR = '김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반라왕금옥육인맹제모탁국어은편용예경봉사부가복태목형피두감음빈동온호범좌팽승간상갈시화',
    KO_SUR2 = ['남궁', '황보', '제갈', '선우', '독고', '사공', '서문', '동방'];
  /** 물어볼 때 미리 넣어 둘 성 (한국식 이름이면 앞 글자) */
  function guessSurname() {
    var n = founderName(), sure = sureSurname(); if (sure != null) return sure;
    if (/^[가-힣]{3,5}$/.test(n)) { if (KO_SUR2.indexOf(n.slice(0, 2)) >= 0) return n.slice(0, 2); if (KO_SUR.indexOf(n[0]) >= 0 && n.length <= 4) return n[0]; }
    return '';
  }
  /** 집안의 성을 정한다 — 지금 제독과, 성이 아직 붙지 않은 아이·동생에게 붙인다 */
  function applySurname(sur) {
    var p = S().player;
    if (p.given == null) p.given = stripSurname(p.name, sur);
    p.surname = sur; p.name = F.fullName(p.given, sur);
    (p.kids || []).concat(p.siblings || []).forEach(function (k) {
      if (!k || k.unnamed || k.surname != null) return;
      k.given = F.given(k); k.surname = sur; k.name = F.fullName(k.given, sur);
    });
  }
  /** 불러온 일지: 성을 알면(만들기 화면에서 정한 성 · 첫 제독 이름이 「이름 성」꼴) 성이 없는 아이·동생에게 붙인다 (G.Game.resume) */
  F.fixNames = function () {
    var p = S() && S().player; if (!p) return;
    var sur = F.surname(); if (sur == null) sur = sureSurname();
    if (sur != null) applySurname(sur);
  };
  /** 집안의 성 → 정한 성. 성을 모르는 옛 일지면 한 번 묻는다(취소하면 짐작한 성). 성이 아직 붙지 않은 아이·동생에게도 붙인다 */
  F.askSurname = async function () {
    var sur = F.surname();
    if (sur == null) {
      sur = sureSurname();
      if (sur == null) {
        var g = guessSurname(), v = await UI.prompt('집안의 성 — 아이들이 물려받는다', g, 12);
        sur = v == null ? g : v;
      }
      G.State.log('집안의 성을 「' + (sur || '없음') + '」' + U.jx(sur || '없음', '으로/로') + ' 정했다.');
    }
    applySurname(sur);
    return sur;
  };
  /** 갓난아기의 이름을 고른다(이름 넷 + 직접 짓기) — 성은 아버지를 따라 붙는다. 붙인 이름을 돌려준다 (자택·둘째 부인의 집) */
  F.chooseKidGiven = async function (k, sur, title) {
    var p = S().player;
    var taken = function (n) { return n === F.given(p) || p.kids.some(function (o) { return o !== k && !o.unnamed && F.given(o) === n; }); };
    var pool = U.shuffle(F.names(k.sex).filter(function (n) { return !taken(n); })).slice(0, 4);
    if (!pool.length) pool = F.names(k.sex).slice(0, 4);
    var opts = pool.map(function (n) { return { label: F.fullName(n, sur), value: n, icon: 'heart' }; });
    opts.push({ label: '직접 짓는다', value: '_', icon: 'scroll' });
    if (G.HomeLife) opts.push({ label: '성장 초상 고르기', value: '_portrait', icon: 'heart' });
    var v;
    do {
      v = await UI.choose(title, opts, { width: 460, cancel: false });
      if (v === '_portrait') await G.HomeLife.chooseKidPortrait(k);
    } while (v === '_portrait');
    if (v === '_' || !v) v = (await UI.prompt('아이의 이름' + (sur ? ' (성: ' + sur + ')' : ''), pool[0], 10)) || pool[0];
    return v;
  };
  F.chooseKidName = async function (k) {
    var sur = await F.askSurname();
    var title = (k.sex === 'f' ? '딸' : '아들') + '의 이름' + (sur ? ' · 성 「' + sur + '」' : '');
    return F.setKidName(k, await F.chooseKidGiven(k, sur, title));
  };

  // ---------------------------------------------------------------- 아이와 제독의 사이 (k.bond 0~100)
  /* 아이는 제독을 보고 자란다. 집에 자주 들르고, 놀아 주고, 가르치고, 견습으로 데리고 다니면 가까워지고
     오래 떨어져 지내면 서먹해진다. 사이가 좋을수록 뒤를 이을 때 특기를 많이 물려받는다. */
  F.bond = function (k) { return k.bond == null ? 50 : k.bond; };
  F.addBond = function (k, n) { k.bond = Math.max(0, Math.min(100, F.bond(k) + n)); return k.bond; };
  F.bondWord = function (k) { var b = F.bond(k); var pw = G.R.heroParent(); return b >= 85 ? pw + '를 존경함' : b >= 65 ? pw + '를 따름' : b >= 40 ? '보통' : b >= 20 ? '서먹함' : '마음을 닫음'; };
  F.loveHearts = function (value, label) {
    var b = U.clamp(Math.round(value == null ? 70 : value), 0, 100), n = Math.round(b / 20);
    var text = U.esc((label || '호감도') + ' (' + b + ')');
    return '<span class="kid-bond" role="img" aria-label="' + text + '" title="' + text + '">' +
      '♥'.repeat(n) + '<span class="muted">' + '♡'.repeat(5 - n) + '</span></span>';
  };
  F.bondHearts = function (k) { return F.loveHearts(F.bond(k), F.bondWord(k)); };
  function atHome() { var s = S(); return s.loc && s.loc.mode === 'city' && s.loc.city === (G.R.seat ? G.R.seat() : s.player.home); }   // 가족이 사는 도시 (총독 관저로 옮겼으면 그 개척 도시 — js/systems/colony.js)
  F.atHome = atHome;
  /** 지금 견습으로 배에 타고 있는 아이들 */
  F.aboard = function () { return (S().player.kids || []).filter(function (k) { return k.aboard && !k.lost; }); };   // k.lost: 섬에서 사라진 아이 (js/systems/peterpan.js)

  /* ---------------------------------------------------------------- 물려받는 능력 (2026-11-08 사용자 요청)
     아이가 생길 때(임신) 아버지와 어머니의 능력·나이를 적어 두고(pr.gen — F.genSnap), 태어날 때 그것으로 타고난 능력을 정한다(F.inherit).
     · 능력마다 아버지 쪽 비중을 faW 사이에서 굴린다 — 어느 능력은 아버지를, 어느 능력은 어머니를 더 닮는다
     · 흔들림(noise — 가운데가 잦은 종 모양) · 모두의 평균(mean)으로 조금 당김(pull) — 뛰어난 부모의 아이도 부모만 못할 수 있다
     · gift 확률로 한 능력이 타고나게 뛰어나고(+giftAmt), 같은 확률로 한 능력이 처진다
     · 출산 나이: 어머니 momOld살부터 해마다 momPer, momVery살부터 momVeryPer를 더 · 아버지 dadOld살부터 해마다 dadPer · 어머니가 momYoung살보다 어리면 해마다 youngPer
       → 합(penMax까지)을 능력마다 penChance 확률로 0.5~1.5배 뺀다. 아버지 능력은 나이 들수록 오르지만 늦둥이가 무조건 낫지는 않다
     · 어머니 능력: 부하였던 항해사면 그 사람의 능력, 여급·아가씨는 성품(like)에 맞춘 타고난 능력 (이름으로 정해져 늘 같다)
     · 어머니 나이: 항해사의 bornY가 있으면 그것, 없으면 처음 아이를 가질 때 아버지 나이에 맞춰 정해 두고(s.momAge) 해마다 한 살씩 든다
     옛 저장의 임신(gen 없음)은 태어날 때의 부모로 셈한다 */
  var STK = ['str', 'int', 'mar', 'cha'];
  var LIKE_ST = { brave: 'mar', bold: 'mar', strong: 'str', willful: 'str', delicate: 'int', steady: 'int', kind: 'cha', generous: 'cha' };
  function IK() {
    var d = { faW: [0.3, 0.7], noise: 6, mean: 55, pull: 0.15, gift: 0.1, giftAmt: [5, 12], lo: 25, hi: 90,
      momYoung: 17, youngPer: 1.5, momOld: 35, momPer: 1.2, momVery: 40, momVeryPer: 1.5, dadOld: 45, dadPer: 0.6, penMax: 18, penChance: 0.75, momMax: 45 };
    var c = cfg().inherit || {}; Object.keys(c).forEach(function (k) { d[k] = c[k]; });
    return d;
  }
  /** 어머니의 능력 {str,int,mar,cha} */
  F.momStats = function (id) {
    var md = id && G.MATE[id];
    if (md && md.st) return { str: md.st[0], int: md.st[1], mar: md.st[2], cha: md.st[3] };
    var o = {}, m = id && G.MAID && G.MAID[id], lk = m && LIKE_ST[m.like];
    STK.forEach(function (k) { o[k] = 44 + (U.strHash(String(id || 'wife') + ':' + k) % 19); });   // 44~62
    if (lk) o[lk] += 10;
    return o;
  };
  /** 어머니의 지금 나이 */
  F.momAge = function (id) {
    var s = S(), md = id && G.MATE[id];
    if (md && md.bornY) return s.date.y - md.bornY;
    var L = s.momAge || (s.momAge = {}), key = String(id || 'wife'), e = L[key];
    if (!e) { var fa = R.age ? R.age() : 30; e = L[key] = { a: U.clamp(Math.min(fa - 3, 24) + (U.strHash(key) % 7) - 2, 16, 34), y: s.date.y }; }
    return e.a + (s.date.y - e.y);
  };
  /** 아이가 생긴 그때의 부모 (임신에 적어 둔다 — js/systems/wives.js W.newPreg) */
  F.genSnap = function (momId) {
    var p = S().player, st = p.st || {}, fa = {};
    STK.forEach(function (k) { fa[k] = st[k] || 55; });
    return { fa: fa, faAge: R.age ? R.age() : 30, mo: F.momStats(momId), moAge: F.momAge(momId), mom: momId || null, y: S().date.y };
  };
  /** 출산 나이로 깎일 값 (능력마다 이 값의 0.5~1.5배를 penChance 확률로) */
  F.agePenalty = function (g) {
    var K = IK(), mo = g.moAge || 25, fa = g.faAge || 30;
    return Math.min(K.penMax, Math.max(0, mo - K.momOld) * K.momPer + Math.max(0, mo - K.momVery) * K.momVeryPer + Math.max(0, fa - K.dadOld) * K.dadPer + Math.max(0, K.momYoung - mo) * K.youngPer);
  };
  /** 타고난 능력: {st, info: {fa: 아버지를 닮은 정도 %, pen, gift, flaw, faAge, moAge}} */
  F.inherit = function (g) {
    var K = IK(), st = {}, pen = F.agePenalty(g), faSum = 0;
    var gift = U.chance(K.gift) ? U.pick(STK) : null, flaw = U.chance(K.gift) ? U.pick(STK.filter(function (x) { return x !== gift; })) : null;
    STK.forEach(function (k) {
      var fw = g.faW || K.faW, w = U.rf(fw[0], fw[1]); faSum += w;   // 여성 제독의 아이는 어머니(제독) 쪽 비중이 크다 (g.faW — js/systems/motherhood.js)
      var v = w * g.fa[k] + (1 - w) * g.mo[k];
      v += (U.rand() + U.rand() + U.rand() - 1.5) * K.noise * 2;
      v += (K.mean - v) * K.pull;
      if (k === gift) v += U.rf(K.giftAmt[0], K.giftAmt[1]);
      if (k === flaw) v -= U.rf(K.giftAmt[0], K.giftAmt[1]);
      if (pen > 0 && U.chance(K.penChance)) v -= pen * U.rf(0.5, 1.5);
      st[k] = Math.round(U.clamp(v, K.lo, K.hi));
    });
    return { st: st, info: { fa: Math.round(faSum / 4 * 100), pen: Math.round(pen), gift: gift, flaw: flaw, faAge: g.faAge, moAge: g.moAge } };
  };
  /** 태어난 아이 하나 — 임신 때 적어 둔 부모(gen)로 (없으면 지금의 부모로) */
  F.bornStats = function (k, gen, momId) {
    var r = F.inherit(gen || F.genSnap(momId != null ? momId : S().player.wife));
    k.st = r.st; k.gen = r.info;
    return k;
  };
  /** 태어난 순서대로 같은 어머니의 아들·딸 그림을 정해 저장한다. 쌍둥이도 각자 순번이 있다. */
  F.registerBirth = function (k) {
    S().player.kids.push(k);
    if (G.HomeLife) {
      k.artFamily = G.HomeLife.portraitFamily(k);
      G.HomeLife.assignPortrait(k);
    }
  };
  /** 출생 소식에 붙는 한 줄: 누구를 닮았나 · 타고난 재주 · 늦둥이 */
  F.inheritNote = function (k) {
    var g = k && k.gen; if (!g) return '';
    var nm = function (id) { return (G.STATS.filter(function (x) { return x.id === id; })[0] || {}).name || id; };
    var t = g.fa >= 56 ? '아버지를 많이 닮았다' : g.fa <= 44 ? '어머니를 많이 닮았다' : '부모를 고루 닮았다';
    if (g.gift) t += ' · 타고난 ' + nm(g.gift) + U.jx(nm(g.gift), '이/가') + ' 남다르다';
    if (g.flaw) t += ' · ' + nm(g.flaw) + U.jx(nm(g.flaw), '은/는') + ' 조금 처진다';
    if (g.pen >= 4) t += ' · ' + (g.moAge >= 35 ? '늦게 얻은 아이라' : g.moAge < 17 ? '어머니가 너무 어려' : '아버지가 늦게 얻은 아이라') + ' 몸이 조금 약하다';
    return t;
  };
  /** 아이의 능력 한 줄 (정보 창 툴팁) */
  F.kidStatLine = function (k) {
    if (!k || !k.st) return '';
    var t = G.STATS.map(function (x) { return x.name + ' ' + k.st[x.id]; }).join(' · ');
    var g = k.gen; if (g) t += ' — ' + F.inheritNote(k) + ' (아이가 생길 때 아버지 ' + g.faAge + '세 · 어머니 ' + g.moAge + '세)';
    return t;
  };
  /** 아이의 능력을 키운다 — 타고난 그릇과 운을 거친다 (js/systems/kidgrow.js) */
  function grow(k, x, n) { if (G.KidGrow) return G.KidGrow.stat(k, x, n); var b = k.st[x]; k.st[x] = Math.min(90, b + n); return k.st[x] - b; }
  F.grow = grow;
  /** 아이의 타고난 능력 (옛 저장의 능력 없는 아이) */
  function inborn() { return F.inherit(F.genSnap(S().player.wife)).st; }
  function newKid(sex, gen) {
    var s = S();
    var k = { name: '', unnamed: true, sex: sex, born: { y: s.date.y, m: s.date.m, d: s.date.d }, sk: {}, lg: {}, st: null, edu: {} };
    F.bornStats(k, gen, s.player.wife);
    if (G.KidVoy) k.temper = G.KidVoy.rollTemper(k, U.rand());   // 타고난 성격 (js/systems/kidvoyage.js)
    return k;
  }

  /** 매일 (W.daily): 임신 소식·출산 */
  F.daily = function () {
    if (G.MaidSwap && !S().pwMig) G.MaidSwap.migrate();   // 옛 저장: 지난 대의 아내들 (js/systems/maidswap.js)
    var s = S(), p = s.player, out = [], c = cfg();
    if (!p.wife || !p.preg) return out;
    var pr = p.preg, days = s.day - pr.since, atHome = F.atHome();
    if (!pr.told && days >= 75 && !atHome) {
      pr.told = true;
      out.push({ icon: 'heart', text: '고향 ' + G.CITY_DATA[p.home].name + '의 아내에게서 편지가 왔다. 「당신, 우리에게 아기가 생겼어요. 몸조심하고 꼭 돌아와요.」' });
      G.State.log('아내에게서 아기가 생겼다는 편지를 받았다.');
    }
    // 해산이 가까워지면 (한 달 앞) — 집에 돌아가 곁을 지켜 주면 아이와 처음부터 가깝다
    if (pr.told && !pr.near && pr.due - s.day <= (c.nearDays || 30)) {
      pr.near = true;
      if (!atHome) out.push({ icon: 'heart', text: '고향의 아내가 곧 해산한다 (약 ' + Math.max(1, pr.due - s.day) + '일 뒤). 집에 돌아가 곁을 지켜 주자.' });
    }
    if (s.day >= pr.due) {
      // 아들·딸은 임신 때 정해 두었다 (부인마다 5명 · 아들 모두 5명 · 딸 부인마다 2명 — wives.js W.birthSexes)
      var sexes = G.Wives && G.Wives.birthSexes ? G.Wives.birthSexes('main', pr, U.chance(c.twins == null ? 0.03 : c.twins)) : [U.pick(['m', 'f'])], twins = sexes.length > 1, born = [];
      for (var t = 0; t < sexes.length; t++) {
        var sex = sexes[t]; var k = newKid(sex, pr.gen);   // 아이가 생길 때 적어 둔 부모의 능력·나이로 (F.inherit)
        k.witness = !!atHome;                                         // 제독이 해산을 지켜보았나 — 출산 장면·첫 사이
        k.bond = atHome ? (c.bondBorn || 60) : (c.bondMissed || 40);
        F.registerBirth(k); born.push(k);
      }
      p.preg = null; p.lastBirth = s.day;
      var what = twins ? '쌍둥이가' : (born[0].sex === 'f' ? '딸이' : '아들이');
      out.push({ icon: 'heart', text: (atHome ? '집에서 ' : '고향 ' + G.CITY_DATA[p.home].name + '에서 ') + what + ' 태어났다! ' + (atHome ? '자택에서 이름을 지어 주자.' : '집에 돌아가 이름을 지어 주자.') +
        born.map(function (k) { var n = F.inheritNote(k); return n ? ' (' + (twins ? (k.sex === 'f' ? '딸' : '아들') + ': ' : '') + n + ')' : ''; }).join('') });
      G.State.log((twins ? '쌍둥이' : born[0].sex === 'f' ? '딸' : '아들') + '이 태어났다.');
    }
    return out;
  };
  /** 해마다 (W.newYear): 아이들이 자란다 */
  F.newYear = function () {
    var s = S(), out = [], c = cfg();
    (s.player.kids || []).forEach(function (k) {
      if (!k.st) k.st = inborn();
      var age = F.kidAge(k);
      F.prepareHeir(k);
      var yr = G.KidGrow && !k.unnamed && !k.away && !k.crew ? G.KidGrow.year(k, out) : null;   // 해마다의 운 — 좋은 해 · 힘든 해 (js/systems/kidgrow.js)
      if (age >= 3 && yr !== 'bad' && !k.crew) ['str', 'int', 'mar', 'cha'].forEach(function (x) { if (U.chance(0.5)) grow(k, x, 1); });
      if (G.KidGrow && !k.crew) G.KidGrow.fromMother(k, out);   // 함께 사는 어머니의 말·특기
      if (!k.unnamed && (age === 6 || age === 12)) out.push({ icon: 'heart', text: k.name + U.jx(k.name, '이/가') + ' ' + age + '살이 되었다. ' + (age === 6 ? '글을 배우기 시작할 나이다.' : '바다를 동경하는 눈빛이 제법 날카롭다.') });
      if (!k.unnamed && age === (c.adult || 16)) out.push({ icon: 'star', text: k.name + U.jx(k.name, '이/가') + ' 어른이 되었다. 이제 제독의 뒤를 이을 수 있다.' });
    });
    return out;
  };

  /** 달마다 (W.newMonth): 떨어져 지내면 사이가 멀어지고, 견습으로 배에 탄 아이는 배우며 가까워진다 */
  F.newMonth = function () {
    var s = S(), p = s.player, out = [], c = cfg(), home = F.atHome();
    (p.kids || []).forEach(function (k) {
      if (k.unnamed || k.lost) return;                             // 섬에서 사라진 아이 (js/systems/peterpan.js)
      if (k.away) return;                                          // 서른 넘어 독립한 아들 — 제 삶을 산다 (js/systems/kidcrew.js)
      if (k.married) return;                                       // 시집간 딸: 제 집에 사니 아버지가 집을 비워도 사이가 식지 않는다 (2026-10-28 피드백) — 편지로 가까워진다 (marriedLetter)
      if (k.nest && G.SeaNest) { G.SeaNest.month(k, out); return; }   // 여성 제독의 배에서 자라는 아이 — 어머니 곁 (js/systems/seanest.js)
      var age = F.kidAge(k);
      if (k.aboard) {
        k.sea = (k.sea || 0) + 1;                                    // 함께 바다에 나간 달 수
        F.addBond(k, c.bondAboard || 2);
        if (k.crew) return;                                        // 정식 항해사가 된 자식은 선실에서 배운다 (js/systems/kidcrew.js)
        if (U.chance(0.5)) { var x = U.pick(['str', 'int', 'mar', 'cha']); grow(k, x, 1); }
        {
          var sk = U.pick(['nav', 'survey', 'sword', 'ops', 'gunnery'].filter(function (id) { return G.SKILL && G.SKILL[id] ? true : G.SKILLS.some(function (x) { return x.id === id; }); }));
          // 견습의 특기 — 단계가 높을수록 · 지력이 낮을수록 어렵고, 어른 전에는 2단계까지 (js/systems/kidgrow.js)
          var learnt = sk && (G.KidGrow ? G.KidGrow.skill(k, sk, G.KidGrow.K().apprSkill)
            : ((k.sk[sk] || 0) < 3 && U.chance(c.apprenticeSkill || 0.22) && (k.sk[sk] = (k.sk[sk] || 0) + 1)));
          if (learnt) {
            var nm = (G.SKILLS.filter(function (x) { return x.id === sk; })[0] || {}).name || sk;
            out.push({ icon: 'star', text: '견습 ' + k.name + U.jx(k.name, '이/가') + ' 선원들 틈에서 ' + nm + U.jx(nm, '을/를') + ' 익혔다. (' + nm + ' ' + k.sk[sk] + ')' });
          }
        }
      } else if (k.house === -1) { /* 본국으로 가는 배 위 — 아버지 곁 */ }
      else if (!(k.house != null ? (s.loc.mode === 'city' && s.loc.city === k.house) : home) && age >= 3) F.addBond(k, -(c.bondAway || 1));    // 집을 비운 달 (둘째 부인의 아이는 그 집)
    });
    return out;
  };

  /** 해산 장면 — 제독이 집에 있을 때 (곁을 지킬지 고른다) */
  async function birthScene(born) {
    var w = F.wifeSpeaker(), seatC = G.CITY_DATA[G.R.seat ? G.R.seat() : S().player.home], mid = { name: '산파', portrait: A.withImg(A.npcSpec('midwife' + seatC.id, 'keeper', G.Img.folkStyle(seatC), 'f'), []), lang: 3 };
    await UI.say('나리, 마님께서 진통을 시작하셨습니다! 물을 끓이고 깨끗한 천을 가져오십시오!', mid);
    var v = await UI.ask('아내의 해산이 시작되었다. 어떻게 할까?', [
      { label: '방에 들어가 아내의 손을 잡아 준다', value: 'hand' },
      { label: '문밖에서 기도하며 기다린다', value: 'pray' },
      { label: '의원을 부르러 달려간다 (금화 300닢)', value: 'doc' }], {});
    var p = S().player;
    if (v === 'hand') { await UI.say('당신… 와 줬군요. 손을 놓지 말아요…', w); born.forEach(function (k) { F.addBond(k, 10); }); }
    else if (v === 'doc') {
      if (p.gold >= 300) { p.gold -= 300; await UI.say('의원이 왔으니 이제 안심하십시오. 산모도 아기도 튼튼합니다.', mid); born.forEach(function (k) { ['str', 'cha'].forEach(function (x) { k.st[x] = Math.min(90, k.st[x] + 2); }); }); }
      else await UI.say('…주머니가 비어 의원을 부르지 못했다. 문밖에서 기다릴 수밖에 없다.', {});
    } else await UI.say('긴 밤이 지나도록 문밖을 서성였다. 바다의 폭풍보다 길게 느껴진다.', {});
    await UI.say((born.length > 1 ? '응애—! 응애—! 두 울음소리가 겹쳐 울린다!' : '응애—! 힘찬 울음소리가 집 안에 울려 퍼졌다!'), {});
    await UI.say('나리, 축하드립니다! ' + (born.length > 1 ? '쌍둥이 ' + born.map(function (k) { return k.sex === 'f' ? '따님' : '아드님'; }).join('과 ') + '입니다!' : (born[0].sex === 'f' ? '예쁜 따님입니다!' : '튼튼한 아드님입니다!')), mid);
    await UI.say('당신… 우리 아기예요. 안아 봐요.', w);
  }
  /** 해산을 놓친 제독이 집에 돌아와 아이를 처음 만난다 */
  async function firstMeet(born) {
    var w = F.wifeSpeaker();
    await UI.say('당신이 바다에 있는 동안 이 아이가 태어났어요. ' + (born.length > 1 ? '둘이나요!' : '') + ' 처음엔 당신 얼굴을 낯설어할지도 몰라요. 자주 안아 줘요.', w);
  }

  /** 자택에 들렀을 때: 아이가 생기거나, 소식을 듣거나, 갓난아이의 이름을 짓는다 */
  F.homeVisit = async function (rest) {
    var s = S(), p = s.player, c = cfg();
    if (!p.wife) return;
    var w = F.wifeSpeaker();
    // 갓 태어난 아기: 해산 장면(곁에 있었으면) 또는 첫 만남
    var fresh = p.kids.filter(function (k) { return k.unnamed && !k.met && k.house == null; });   // 둘째 부인의 집 아이(k.house)는 그 집에서 (wives.js)
    var sawBirth = fresh.some(function (k) { return k.witness; });
    if (fresh.length) {
      if (sawBirth) await birthScene(fresh); else await firstMeet(fresh);
      fresh.forEach(function (k) { k.met = true; });
    }
    // 집에 들르면 아이들과 가까워진다 (보름에 한 번)
    if (p.lastHomeBond == null || s.day - p.lastHomeBond >= 15) {
      p.lastHomeBond = s.day;
      p.kids.forEach(function (k) { if (!k.unnamed && !k.aboard && !k.nest && k.house == null && !k.married && !k.away) F.addBond(k, c.bondVisit || 3); });
    }
    // 이름 없는 아기
    for (var i = 0; i < p.kids.length; i++) {
      var k = p.kids[i]; if (!k.unnamed || k.house != null) continue;
      await UI.say(U.pick(['당신, 우리 아기 좀 봐요. 당신을 꼭 닮았어요.', '이 아이가 당신을 기다렸어요. 이름을 지어 주세요.']), w);
      var full = await F.chooseKidName(k), v = F.given(k);   // 이름은 짓고 성은 아버지를 따른다
      G.State.log((k.sex === 'f' ? '딸' : '아들') + '에게 「' + full + '」' + U.jx(full, '이라는/라는') + ' 이름을 지어 주었다.');
      await UI.say(v + '… 좋은 이름이에요. ' + (k.sex === 'f' ? '분명 당신처럼 용감한 아이로 자랄 거예요.' : '언젠가 당신처럼 먼 바다로 나가겠죠.'), w);
    }
    // 갓난아기와 맞는 첫 장면 (이름을 지은 뒤) — 두 사람의 손에 안긴 아기 · 요람 곁의 첫 밤 (familyevent.js)
    if (fresh.length && G.FamEv) { try { await G.FamEv.birth(fresh, sawBirth); } catch (e) { console.error(e); } }
    // 아기 소식
    if (p.preg && !p.preg.told && s.day - p.preg.since >= 40) {
      p.preg.told = true;
      var shown = false; if (G.FamEv) { try { shown = await G.FamEv.pregNews(); } catch (e) { console.error(e); } }
      if (!shown) await UI.say('당신… 할 이야기가 있어요. 우리에게 아기가 생겼어요.', w);
      await UI.alert('아내가 아이를 가졌다. ' + Math.max(1, Math.round((p.preg.due - s.day) / 30)) + '달쯤 뒤에 태어난다.', '기쁜 소식');
      G.State.log('아내가 아이를 가졌다.');
    }
    // 아이가 생긴다
    // 본처의 아이 5명까지 · 아들은 둘째 부인의 아이까지 모두 합쳐 5명 · 딸은 2명 (wives.js W.sexesOpen)
    var today = s.day, room = G.Wives && G.Wives.canConceive ? G.Wives.canConceive('main') : p.kids.length + (p.preg ? 1 : 0) < (c.perMother || 5), wm = F.wifeMate();
    var tooOld = (wm && (wm.old || (wm.bornY && s.date.y - wm.bornY > 45))) || F.momAge(p.wife) > (IK().momMax || 45);   // 늙은 마녀·나이 든 아내 — 여급·아가씨도 어머니 나이(F.momAge)로 (2026-11-08)
    var cold = G.Wives && G.Wives.isWifeCold && G.Wives.isWifeCold();   // 숨은 거처를 들킨 뒤 한동안 (wives.js W.lodgeCaught)
    // 여성 제독의 「아내」에게는 아이가 생기지 않는다 — 옛 저장에 남은 혼인만 해당 (2026-11-23)
    if (!p.preg && !tooOld && !cold && room && !G.R.heroFemale(p) && (p.lastBirth == null || today - p.lastBirth >= (c.gapDays || 300)) &&
        (p.tryDay == null || today - p.tryDay >= (rest ? 3 : 20))) {
      p.tryDay = today;
      if (U.chance((c.conceive || 0.35) * (rest ? 1.2 : 1))) p.preg = G.Wives && G.Wives.newPreg ? G.Wives.newPreg('main', today, c.gestation || 266) : { since: today, due: today + (c.gestation || 266), told: false };
    }
  };

  function tutorChoice(k, id, label) {
    return { label: label + (G.KidGrow ? G.KidGrow.skillNote(k, id) : ''), value: id };
  }
  F.talk = async function () {
    var s = S(), p = s.player, w = F.wifeSpeaker(), c = cfg();
    // 아내의 말은 그 사람의 성품대로 (여급 like · 부하였던 아내는 말투 갈래나 고유 말 — js/systems/voice.js)
    var VO = G.Voice, wl = function (kind, sub, fb) { return (VO && VO.wifeLine(p.wife, kind, sub)) || fb; };
    var away = p.homeGapDay === s.day && p.homeGap >= ((G.BALANCE.homelife || {}).longAway || 300) && p.awaySaid !== s.day;
    if (away) p.awaySaid = s.day;
    await UI.say(away ? wl('away', null, '얼마 만이에요… 정말 오래 걸렸네요. 얼굴 좀 보여 줘요.') : wl('greet', null, U.pick(['당신, 이번 항해는 어땠어요? 이야기 들려주세요.', '아이들이 당신을 많이 보고 싶어 했어요.', '몸 건강히 돌아와 줘서 고마워요.'])), w);
    if (p.preg) { var pn = Math.max(1, Math.round((p.preg.due - s.day) / 30)); await UI.say(p.preg.told ? wl('preg', { n: pn }, '배 속의 아기가 오늘 발로 찼어요. ' + pn + '달만 기다리면 만나요.') : wl('pregHint', null, U.pick(['요즘 이상하게 신 것이 당겨요.', '요즘 몸이 조금 나른해요.'])), w); }
    if (!p.kids.length && !p.preg) await UI.say(wl('nokids', null, U.pick(['우리에게도 아이가 생기면 좋겠어요. 집에 자주 들러 줘요.', '당신이 집에 오래 있으면 좋겠어요.'])), w);
    var low = p.kids.filter(function (k) { return !k.unnamed && !k.aboard && !k.nest && k.house == null && !k.married && !k.away && F.kidAge(k) >= 4 && F.bond(k) < 30; })[0];
    if (low) await UI.say(wl('lowKid', { kid: F.given(low) }, F.given(low) + U.jx(F.given(low), '이/가') + ' 요즘 당신 이야기를 잘 안 해요. 아버지 얼굴이 가물가물한가 봐요. 집에 좀 더 자주 와 줘요.'), w);
    var kv = function (k, age, b, fb) { return (VO && VO.kid(k, age, b)) || fb; }, kr = function (k, kind, fb) { return (VO && VO.kidReact(k, kind)) || fb; };
    for (var i = 0; i < p.kids.length; i++) {
      var k = p.kids[i], age = F.kidAge(k), b; if (!k.st) k.st = inborn(); if (!k.edu) k.edu = {};
      if (k.unnamed || k.house != null) continue;          // 둘째 부인의 집에 사는 아이는 그 집에서 만난다
      if (k.away) { if (G.KidCrew) await G.KidCrew.awayTalk(k, G.CITY_DATA[s.loc.city] || null); continue; }   // 서른 넘어 독립한 아들 — 편지 · 배로 부른다 (js/systems/kidcrew.js)
      if (k.married) { await marriedLetter(k, w); continue; }   // 시집간 딸은 집에 없다 — 아내가 그 딸의 편지를 전하고, 답장으로 가까워진다 (2026-10-28 피드백)
      if (k.lost) { if (G.Peter) await UI.say(G.Peter.homeLine(k), w); continue; }   // 섬에서 사라진 아이 (js/systems/peterpan.js)
      b = F.bond(k);
      var sp = G.HomeLife ? G.HomeLife.speaker(k, true) : { name: k.name + ' (' + age + '세 · ' + F.bondWord(k) + ')', portrait: F.kidSpec(k), lang: 3 };
      if (k.aboard) {
        await UI.say((VO && VO.kidAboard(k)) || U.pick(['아버지, 다음 항해는 어디로 가요? 저 밧줄 매는 법 다 익혔어요!', '아버지, 바다는 정말 넓어요. 고래도 봤어요!', '선원 아저씨들이 저더러 제법이래요.']), sp);
        var abOpts = [{ label: '계속 데리고 다닌다', value: 1 }];
        if (G.Retainer && G.Retainer.kidOk(k) && G.Retainer.mentorCands(k).length) abOpts.push({ label: '스승을 정한다' + (k.mentor && G.MATE[k.mentor.id] ? ' (지금 ' + G.MATE[k.mentor.id].name + ')' : ''), value: 2 });   // js/systems/retainer.js
        abOpts.push({ label: '집에 남게 한다', value: 0 });
        var ab = await UI.ask(k.name + U.jx(k.name, '은/는') + (k.crew ? ' 항해사로' : ' 견습으로') + ' 함대에 타고 있다 (' + (k.sea || 0) + '달째' + (k.mentor && G.MATE[k.mentor.id] ? ' · 스승 ' + G.MATE[k.mentor.id].name : '') + ').', abOpts, sp);
        if (ab === 2) { await G.Retainer.pickMentor(k); continue; }
        if (ab === 0) { if (k.crew && G.KidCrew) G.KidCrew.home(k); k.aboard = false; await UI.say(b >= 60 ? '…알겠어요. 다음에 또 데려가 주세요, 아버지.' : '네.', sp); UI.toast(k.name + U.jx(k.name, '이/가') + ' 집에 남았다.', 'house'); }
        continue;
      }
      if (age < 3) { await UI.say(wl('baby', { kid: F.given(k) }, U.pick(['아기가 당신을 보고 방긋 웃어요. 안아 줘요.', '밤마다 조금 울지만, 당신 목소리를 들으면 금방 그쳐요.'])), w); continue; }
      if (age < 6) {
        await UI.say(kv(k, age, b, b >= 40 ? U.pick(['아빠! 아빠! 안아 줘!', '아빠 배 타고 싶어!', '아빠, 바다에 고래 있어?']) : U.pick(['……(엄마 치마 뒤에 숨는다)', '아저씨 누구야?'])), sp);
        var play = await UI.ask(k.name + U.jx(k.name, '과/와') + ' 무엇을 할까?', [{ label: '함께 놀아 준다', value: 'play' }, { label: '옛날이야기를 들려준다', value: 'tale' }, { label: '그냥 둔다', value: null }], sp);
        if (play && k.edu[s.date.y + ':' + play] == null) {
          k.edu[s.date.y + ':' + play] = 1; F.addBond(k, 6);
          if (play === 'play') { grow(k, 'str', 2); grow(k, 'cha', 1); if (G.Audio) G.Audio.sfx('children'); await UI.say(kr(k, 'play', '아빠 최고! 또 놀아 줘!'), sp); }
          else { grow(k, 'int', 2); await UI.say(kr(k, 'tale', '그래서 그 배는 어떻게 됐어? 또 들려줘!'), sp); }
        } else if (play) await UI.say('올해는 벌써 많이 놀았어요. 이제 자야 해요.', w);
        continue;
      }
      if (age < (c.adult || 16)) {
        await UI.say(kv(k, age, b, b >= 65 ? U.pick(['아버지, 저도 크면 아버지처럼 먼 바다로 나갈 거예요.', '아버지, 바다 이야기 해 주세요!', '오늘 선생님께 지도 읽는 법을 배웠어요.'])
          : b >= 30 ? U.pick(['아버지, 오셨어요?', '이번에는 오래 계세요?', '오늘 선생님께 지도 읽는 법을 배웠어요.'])
          : U.pick(['…아버지는 늘 바다에만 계시잖아요.', '어머니가 아버지 이야기를 해 주셨어요. 잘 기억이 안 나요.'])), sp);
        var opts = [];
        if (!k.edu[s.date.y]) opts.push({ label: '가정교사를 붙인다 (금화 ' + U.num(c.eduCost || 800) + '닢)', value: 'edu' });
        if (!k.edu[s.date.y + ':story']) opts.push({ label: '항해 이야기를 들려준다', value: 'story' });
        if (age >= (c.apprenticeAge || 12)) opts.push({ label: '견습으로 배에 태운다', value: 'aboard' });
        opts.push({ label: '그냥 둔다', value: null });
        var act = await UI.ask(k.name + U.jx(k.name, '과/와') + ' 무엇을 할까?', opts, sp);
        if (act === 'story') {
          k.edu[s.date.y + ':story'] = 1; F.addBond(k, 5); grow(k, 'int', 1);
          await UI.say(b >= 30 ? kr(k, 'story', '정말요? 그 바다 끝에 그런 게 있었어요? 저도 언젠가 꼭 가 볼래요!') : kr(k, 'storyCold', '……그런 일이 있었군요. (조금 귀를 기울인다)'), sp);
        } else if (act === 'aboard') {
          if (b < 30) { await UI.say('…아버지 배에요? 저는… 아직 잘 모르겠어요.', sp); F.addBond(k, 2); continue; }
          var okA = await UI.confirm(k.name + U.jx(k.name, '을/를') + ' 견습 선원으로 함대에 태울까요?<br><small class="muted">함께 바다에 있는 동안 달마다 사이가 가까워지고 항해술·측량·검술 같은 특기를 익힙니다. 자택 「가족」에서 집에 남게 할 수 있습니다.</small>', '태운다', '그만둔다');
          if (okA) { k.aboard = true; F.addBond(k, 4); G.State.log(k.name + U.jx(k.name, '이/가') + ' 견습 선원이 되어 함대에 올랐다.'); await UI.say('정말요?! 아버지 배에 타는 거예요? 열심히 할게요!', sp); if (G.Retainer) await G.Retainer.offerMentor(k); }   // 신임하는 부하에게 교육을 맡긴다 (js/systems/retainer.js)
        } else if (act === 'edu') {
          var v = await UI.ask(k.name + '의 교육 (올해 한 가지, 금화 ' + U.num(c.eduCost || 800) + '닢)', [
            tutorChoice(k, 'nav', '항해술을 가르친다'), tutorChoice(k, 'sword', '검술을 가르친다'),
            { label: '글과 말을 가르친다', value: 'lang' }, tutorChoice(k, 'speech', '예법과 말솜씨를 가르친다'),
            { label: '그만둔다', value: null }], sp);
          if (v) {
            var cost = c.eduCost || 800;
            if (p.gold < cost) { UI.toast('교육비(금화 ' + U.num(cost) + '닢)가 모자랍니다.', 'coin'); continue; }
            p.gold -= cost; k.edu[s.date.y] = v; F.addBond(k, 2);
            if (v === 'lang') { var li = U.pick([0, 1, 2, 3, 5]), oldLv = k.lg[li] || 0; if (!G.KidGrow || U.chance(G.KidGrow.K().tutorSkill)) k.lg[li] = Math.max(oldLv, Math.min(G.KidGrow ? 2 : 3, oldLv + 1)); grow(k, 'int', 2); }
            else {
              // 가정교사도 해마다 반드시 붙지는 않는다 — 단계가 높을수록 어렵고, 지력이 높을수록 잘 배운다 · 어른이 되기 전에는 2단계까지 (js/systems/kidgrow.js)
              var learned = G.KidGrow ? G.KidGrow.skill(k, v, G.KidGrow.K().tutorSkill) : (k.sk[v] = Math.min(3, (k.sk[v] || 0) + 1), true);
              if (!learned) UI.toast(k.name + '의 ' + ((G.SKILL_BY_ID[v] || {}).name || v) + ' 공부는 올해 신통치 않았다' + ((k.sk[v] || 0) >= (G.KidGrow ? G.KidGrow.skillCap(k) : 3) ? ' (어른이 되기 전에는 ' + (G.KidGrow ? G.KidGrow.skillCap(k) : 3) + '단계까지)' : '') + '.', 'book', 4200);
              if (v === 'sword') grow(k, 'str', 2);
              if (v === 'nav') grow(k, 'int', 1);
              if (v === 'speech') grow(k, 'cha', 2);
            }
            UI.toast(k.name + '에게 가정교사를 붙였다. (금화 ' + U.num(cost) + '닢)', 'book');
          }
        }
        continue;
      }
      // 어른
      await UI.say(kv(k, age, b, b >= 65 ? U.pick(['아버지, 이제 저도 어엿한 어른입니다. 언제든 배를 맡겨 주십시오.', '아버지의 뒤를 잇는 것이 제 꿈입니다.'])
        : b >= 30 ? U.pick(['아버지, 다녀오셨습니까.', '아버지의 배를 맡게 된다면 부끄럽지 않게 하겠습니다.'])
        : U.pick(['…아버지는 저보다 바다를 더 사랑하시지요.', '뒤를 이으라 하시면 따르겠습니다. 그게 집안의 일이니까요.'])), sp);
      if (!k.aboard) {
        // 항해 이야기는 해마다 한 번, 배에 태우는 선택은 언제든 할 수 있다.
        var adultOpts = [];
        if (!k.edu[s.date.y + ':story']) adultOpts.push({ label: '항해 이야기를 나눈다', value: 'story' });
        adultOpts.push({ label: '배에 태워 함께 다닌다', value: 'aboard' }, { label: '그냥 둔다', value: null });
        var ad = await UI.ask(k.name + U.jx(k.name, '과/와') + ' 무엇을 할까?', adultOpts, sp);
        if (ad === 'story') { k.edu[s.date.y + ':story'] = 1; F.addBond(k, 5); }
        else if (ad === 'aboard') { if (G.KidCrew && G.KidCrew.board(k, G.CITY_DATA[s.loc.city] || null)) F.addBond(k, 3); else { k.aboard = true; F.addBond(k, 3); UI.toast(k.name + U.jx(k.name, '이/가') + ' 함대에 올랐다.', 'ship'); } }   // 부하처럼 함께 항해 (js/systems/kidcrew.js)
      }
    }
  };

  /** 시집간 딸 (js/systems/kidwed.js k.married): 집에 없으니 아내가 편지를 전한다. 해마다 한 번 답장 — 사이가 가까워진다 (G.BALANCE.family.letterBond · giftBond · giftCost) */
  async function marriedLetter(k, w) {
    var s = S(), p = s.player, c = cfg(), b = F.bond(k), nm = F.given(k), mw = k.married || {}, where = mw.title ? mw.title + '에서' : '시댁에서';
    if (!k.edu) k.edu = {};
    var key = s.date.y + ':letter';
    if (k.edu[key]) { await UI.say(nm + U.jx(nm, '은/는') + ' ' + where + ' 잘 지낸대요. 올해 보낸 답장도 받았다고 하더라고요.', w); return; }
    var line = mw.kind === 'away' && b < 30 ? nm + ' 소식은 아직 뜸해요. 떠날 때 남긴 그 편지가 마지막이었죠…. 그래도 당신이 먼저 편지를 써 보면 어떨까요? 아버지 글씨를 보면 마음이 풀릴지도 몰라요.'
      : b >= 65 ? nm + U.jx(nm, '이/가') + ' 편지를 보냈어요! ' + where + ' 잘 지낸대요. 끝에 「아버지 항해 이야기도 들려주세요」라고 적었네요.'
      : b >= 30 ? nm + U.jx(nm, '이/가') + ' 편지를 보냈어요. ' + where + ' 잘 지낸대요. 당신 안부도 묻네요.'
      : nm + '한테서 짧은 편지가 왔어요. …당신 이야기는 한 줄도 없네요. 먼저 답장을 써 줘요. 시집간 딸한테 아버지 편지만큼 반가운 것도 없어요.';
    await UI.say(line, w);
    var gc = c.giftCost || 500, lb = c.letterBond || 6, gb = c.giftBond || 12;
    var v = await UI.ask(nm + '에게 답장을 보낼까? (지금 사이: ' + F.bondWord(k) + ')', [
      { label: '답장을 쓴다 (사이 +' + lb + ')', value: 'letter' },
      { label: '선물과 함께 편지를 보낸다 — 금화 ' + U.num(gc) + '닢 (사이 +' + gb + ')', value: 'gift', dis: p.gold < gc },
      { label: '다음에 쓴다', value: null }], w);
    if (!v) return;
    if (v === 'gift') { if (p.gold < gc) { UI.toast('금화가 모자랍니다.', 'coin'); return; } p.gold -= gc; }
    k.edu[key] = v; F.addBond(k, v === 'gift' ? gb : lb);
    await UI.say(v === 'gift' ? '선물까지요? ' + nm + U.jx(nm, '이/가') + ' 무척 기뻐하겠어요. 내일 아침 배편에 부칠게요.' : '당신 글씨를 보면 ' + nm + U.jx(nm, '이/가') + ' 좋아할 거예요. 내일 부칠게요.', w);
    UI.toast(nm + U.jx(nm, '과/와') + '의 사이가 가까워졌다 (' + F.bondWord(k) + ')', 'heart', 3800);
    if (G.Game.refreshHud) G.Game.refreshHud();
  }
  F.marriedLetter = marriedLetter;

  /** 해산이 한 달 안으로 다가왔고 집에 있으면: 집에서 기다린다 (날이 지나 해산 → 출산 장면) */
  F.canAwait = function () { var p = S().player, pr = p.preg; return !!(p.wife && pr && pr.told && pr.due - S().day <= (cfg().nearDays || 30) && F.atHome()); };
  F.awaitBirth = async function () {
    var s = S(), p = s.player, pr = p.preg; if (!F.canAwait()) return;
    var n = Math.max(1, pr.due - s.day);
    var ok = await UI.confirm('아내의 해산까지 약 ' + n + '일 남았습니다. 집에서 곁을 지키며 기다릴까요?', '기다린다', '그만둔다');
    if (!ok) return;
    await UI.fade(function () { return G.Game.passDays(n, true); });
    s.player.hp = 100;
    await F.homeVisit(true);
  };

  F.innEvent = async function (c) {
    var s = S(), kids = (s.player.kids || []).filter(function (k) { return !k.unnamed && !k.married && !k.aboard && F.kidAge(k) >= 3; });
    if (!kids.length || c.id !== (G.R.seat ? G.R.seat() : s.player.home)) return;
    if (U.chance(0.3)) { var k = U.pick(kids); await UI.say(U.pick(['앗, 아버지! 지금 여관 아주머니가 과자 주셨어요.', '아버지는 이 여관에 머문 적 있어요?']), G.HomeLife ? G.HomeLife.speaker(k) : { name: k.name, portrait: F.kidSpec(k), lang: 3 }); }
  };

  /** 뒤를 이을 수 있는 아이: 어른이 된 아들과 시집가지 않은 딸 (2026-11-23 — 예전에는 아들만). 양자(F.kinHeir)는 남자 */
  /** 집안의 항해 일지로 기초를 배운다. 직접 교육한 능력은 이 기본 보장에 더해진다. */
  F.prepareHeir = function (k) {
    var c = G.BALANCE.voyagePlans, p = S().player;
    k.sk = k.sk || {}; k.lg = k.lg || []; k.edu = k.edu || {};
    k.st = k.st || inborn();
    if (F.kidAge(k) < (cfg().adult || 16)) return k;
    if (k.unnamed && !k.lost) { var names = F.names(k.sex).filter(function (n) { return n !== F.given(p) && !(p.kids || []).some(function (x) { return !x.unnamed && F.given(x) === n; }); }); F.setKidName(k, names[0] || F.names(k.sex)[0]); }
    ['str', 'int', 'mar', 'cha'].forEach(function (id) { k.st[id] = Math.max(k.st[id] || 0, c.heirStat); });
    ['nav', 'survey', 'hist', 'acct'].forEach(function (id) { k.sk[id] = Math.max(k.sk[id] || 0, c.heirSkill); });
    k.lg[R.nativeLang(p.nation)] = 3; return k;
  };
  /** 결혼·출산 시기와 상관없이 성인 친족에게 가문의 항해를 맡길 수 있다. */
  F.kinHeir = function () {
    var p = S().player, c = G.BALANCE.voyagePlans;
    if (p.kinHeir) return F.prepareHeir(p.kinHeir);
    var given = F.names('m').filter(function (n) { return n !== F.given(p); })[0], surname = p.surname == null ? null : p.surname;
    var k = { given: given, surname: surname, name: F.fullName(given, surname || ''), sex: 'm', kin: true, adopted: true,
      born: { y: S().date.y - c.heirAge, m: S().date.m, d: S().date.d }, st: {}, sk: {}, lg: [], edu: {}, bond: 50, met: true };
    p.kinHeir = k; return F.prepareHeir(k);
  };
  F.heirs = function () { var ad = cfg().adult || 16; return S().player.kids.filter(function (k) { return !k.unnamed && !k.lost && (k.sex !== 'f' || !k.married) && F.kidAge(k) >= ad; }); };

  F.retire = async function (forced, cause) {
    if (forced && G.EraEnd && G.EraEnd.over(S())) return;
    if (forced && G.Ending && G.Ending.playDeath) await G.Ending.playDeath(cause);
    // 이야기의 주인공은 엔딩 전까지 제독의 자리를 물려줄 수 없다.
    if (G.Story && G.Story.noHeirs()) {
      if (!forced) { await UI.alert('이야기의 엔딩을 보기 전에는 제독의 자리를 물려줄 수 없다.', '은퇴'); return; }
      return G.Ending.show('death');
    }
    var s = S(), p = s.player;
    // 후원 계약이 끝나지 않았으면 물러날 수 없다 (계약 중에는 세대교체 불가)
    if (!forced && s.contract) {
      var kd = G.Errand.name(s.contract);
      await UI.alert('후원자와 맺은 계약(「' + kd + '」)이 아직 끝나지 않았습니다.<br>후원자에게 보고하거나 계약을 포기한 뒤에 물러날 수 있습니다.', '은퇴할 수 없습니다');
      return;
    }
    if (forced && s.contract) {
      // 쓰러지면 계약은 실패로 끝나고, 빌린 배는 후원자가 거두어 간다
      var sp0 = G.SPONSOR[s.contract.sponsor];
      if (sp0 && G.Sponsor) { var r0 = G.Sponsor.rel(sp0.id); r0.fail = (r0.fail || 0) + 1; r0.trust = Math.max(0, r0.trust - 10); if (G.Sponsor.returnLoan) G.Sponsor.returnLoan(s.contract); }
    }
    var young = F.heirs().length ? null : F.minorSon();
    if (!forced) {
      var ok = await UI.confirm('제독의 자리에서 물러나 은퇴하겠습니까?' + (F.heirs().length ? '<br>어른이 된 자녀에게 뒤를 잇게 할 수 있습니다.'
        : young ? '<br>' + (young.sex === 'f' ? '맏딸 ' : '맏아들 ') + F.kidName(young) + U.jx(F.kidName(young), '은/는') + ' 아직 ' + F.kidAge(young) + '세입니다. 열여섯 살이 될 때까지 약 ' + F.waitText(young) + ' 세월이 흐른 뒤, 그날 뒤를 잇습니다.'
        : '<br>성인 친족에게 가문의 함대와 항해 기록을 맡겨 계속할 수도 있습니다.'), '은퇴한다', '그만둔다');
      if (!ok) return;
    }
    var heirs = F.heirs();
    if (heirs.length) {
      var i = heirs.length > 1 ? await UI.choose('뒤를 이을 아이', heirs.map(function (k, j) { return { label: k.name, right: (k.sex === 'f' ? '딸 · ' : '아들 · ') + F.kidAge(k) + '세 · ' + F.bondWord(k) + (G.KidCrew ? G.KidCrew.heirNote(k) : ''), value: j }; }), { width: 520, cancel: false }) : 0;
      if (i == null) i = 0;
      return F.succeed(heirs[i], forced);
    }
    // 맏아들이 아직 어리면 열여섯 살이 될 때까지 세월이 흐른 뒤 뒤를 잇는다 · 아들이 없어도 성인 친족 계승을 선택할 수 있다
    young = F.minorSon();
    return F.continueFamily(young, forced);
  };

  F.continueFamily = async function (young, forced) {
    var next = await UI.choose('가문의 항해를 이어 갈 사람', [
      { label: '성인 친족을 양자로 맞아 ' + (forced && S().fleet.crew <= 0 ? '항해 기록을' : '함대와 항해 기록을') + ' 맡긴다', value: 'kin' },
      young ? { label: (young.sex === 'f' ? '어린 딸' : '어린 아들') + '이 자랄 때까지 기다린다 (' + F.waitText(young) + ')', value: 'wait' } : null,
      { label: '이 제독의 이야기로 마친다', value: 'end' }
    ].filter(Boolean), { width: 620, cancel: false });
    if (next === 'end') return G.Ending.show(forced ? 'death' : 'retire');
    if (next === 'wait' && young) return F.regency(young, forced);
    return F.succeed(F.kinHeir(), forced);
  };

  /* 어린 맏아들의 계승 (2026-10-25 사용자 요청)
     은퇴하거나 쓰러졌을 때 어른(16세)이 된 아들이 없어도, 아직 어린 아들이 있으면 모험이 끝나지 않는다.
     · 맏아들(가장 먼저 태어난 아들 — 둘째 부인의 아들도 셈한다, 섬에서 사라진 아이는 빼고)이 열여섯 살이 되는 날까지 세월이 그냥 흐른다.
       그동안 함대는 고향 항구에 닻을 내리고(급료·선실 충성은 멈춘다 — js/systems/world.js s.regency), 세상은 그대로 움직인다(역사·경쟁자·시세·조약…).
     · 그날 맏아들이 뒤를 잇는다(F.succeed) — 이름이 없던 갓난아기면 집안 어른들이 이름을 지어 둔다.
     · 아들이 하나도 없으면 성인 친족을 양자로 맞아 계속할 수 있다. */
  F.minorSon = function () {
    var ad = cfg().adult || 16;
    return S().player.kids.filter(function (k) { return !k.lost && (k.sex !== 'f' || !k.married) && (k.unnamed || F.kidAge(k) < ad); })
      .sort(function (a, b) { return U.dayIndex(a.born) - U.dayIndex(b.born); })[0] || null;
  };
  /** 아이가 열여섯 살이 되는 날까지 남은 날 */
  F.daysToAdult = function (k) { var ad = cfg().adult || 16; return Math.max(0, U.dayIndex({ y: k.born.y + ad, m: k.born.m, d: Math.min(k.born.d, U.daysInMonth(k.born.y + ad, k.born.m)) }) - U.dayIndex(S().date)); };
  F.waitText = function (k) { var n = F.daysToAdult(k), y = Math.floor(n / 365), m = Math.floor((n - y * 365) / 30.4); return (y ? y + '년' : '') + (y && m ? ' ' : '') + (m ? m + '달' : '') + (!y && !m ? '며칠' : ''); };
  F.regency = async function (k, forced) {
    if (G.Story && G.Story.noHeirs()) return false;
    var s = S(), p = s.player, ad = cfg().adult || 16;
    if (k.unnamed) {   // 이름을 짓지 못한 갓난아기 — 집안 어른들이 이름을 지어 둔다
      var pool = F.names(k.sex).filter(function (n) { return n !== F.given(p) && !p.kids.some(function (o) { return !o.unnamed && F.given(o) === n; }); });
      F.setKidName(k, pool[0] || F.names(k.sex)[0]); k.met = true;   // 성은 아버지를 따른다 (성을 모르는 옛 일지는 대를 이을 때 묻고 붙인다)
      G.State.log((k.sex === 'f' ? '딸' : '아들') + '에게 「' + k.name + '」' + U.jx(k.name, '이라는/라는') + ' 이름이 지어졌다.');
    }
    var old = p.name, home = G.CITY_DATA[p.home] ? p.home : (s.loc.city != null ? s.loc.city : 0), hc = G.CITY_DATA[home];
    var wait = F.waitText(k), age0 = F.kidAge(k), from = U.clone ? U.clone(s.date) : { y: s.date.y, m: s.date.m, d: s.date.d };
    G.State.log(old + U.j(old, '이/가').slice(old.length) + (forced ? ' 세상을 떠났다' : ' 은퇴했다') + '. 맏아들 ' + k.name + U.jx(k.name, '이/가') + ' 자랄 때까지 집안이 ' + (s.fleet.crew <= 0 ? '항해 기록을' : '함대를') + ' 지킨다.');
    await UI.alert((forced ? old + '의 모험은 여기서 막을 내렸다.' : old + U.jx(old, '은/는') + ' 제독의 자리에서 물러났다.') + '<br>뒤를 이을 맏아들 <b>' + k.name + '</b>' + U.jx(k.name, '은/는') + ' 아직 ' + age0 + '세.<br><br>' +
      (s.fleet.crew <= 0 ? '집안은 ' + (hc ? hc.name : '고향 항구') + '에서 새 배를 마련할 날을 기다린다.' : '함대는 고향 ' + (hc ? hc.name : '항구') + '에 닻을 내리고, 집안은 아이가 열여섯 살이 되기를 기다린다.') + '<br>그동안에도 세상은 멈추지 않는다 — 약 ' + wait + '의 세월이 흐른다.' +
      '<br><span class="muted">기다리는 동안 부하·선원의 급료는 나가지 않는다.</span>', '세월이 흐른다');
    // 함대는 고향 항구로
    delete s.landReturn;
    p.kids.forEach(function (x) { x.aboard = false; });   // 견습으로 배에 타던 아이들도 집으로
    if (G.SeaNest) G.SeaNest.allHome();                    // 배에서 자라던 아이들도 (js/systems/seanest.js)
    if (hc) s.loc = { mode: 'city', city: home, lon: hc.lon, lat: hc.lat };
    s.regency = { heir: k.name, from: from, forced: !!forced };
    // 세월이 흐른다 — 창에 해·달과 아이의 나이를 보여 주며 하루씩 넘긴다 (세상의 일은 모아 두었다가 끝에 몇 가지만 보여 준다)
    var total = Math.max(1, F.daysToAdult(k)), done = 0, hist = [];
    var win = UI.window({ title: '세월이 흐른다', icon: 'hourglass', width: 560, closable: false,
      html: '<div class="regency"><div class="rg-date"></div><div class="rg-kid"></div><div class="rg-bar"><i></i></div><div class="rg-news muted"></div></div>' });
    var el = win.content;
    function show() {
      var a = F.kidAge(k);
      el.querySelector('.rg-date').textContent = s.date.y + '년 ' + s.date.m + '월';
      el.querySelector('.rg-kid').textContent = k.name + ' ' + a + '세' + (a >= 12 ? ' — 바다를 동경하는 눈빛이 날카롭다' : a >= 6 ? ' — 글과 지도를 배운다' : ' — 어머니 곁에서 자란다');
      el.querySelector('.rg-bar i').style.width = Math.min(100, Math.round(done / total * 100)) + '%';
      if (hist.length) el.querySelector('.rg-news').textContent = hist[hist.length - 1];
    }
    show();
    try {
      for (var guard = 0; F.kidAge(k) < ad && !k.lost && guard < 366 * (ad + 2) && !(G.EraEnd && G.EraEnd.over(s)); guard++) {
        var msgs = G.Game.newDay(); done++;
        (msgs || []).forEach(function (m) { if (m && m.history && m.text) hist.push(s.date.y + '년 — ' + String(m.text).replace(/<[^>]+>/g, '')); });
        if (s.life) { delete s.life.end; delete s.life.bday; }   // 물러난 제독의 수명·생일 선물은 세지 않는다
        if (done % 20 === 0) { show(); await new Promise(function (r) { setTimeout(r, 0); }); }
      }
    } finally { delete s.regency; }
    show(); win.close();
    if (G.EraEnd && G.EraEnd.over(s)) { if (hc) UI.fade(function () { G.Game.go('city', { cityId: home }); }); return; }   // 아이가 자라기 전에 대항해시대가 끝났다 — 끝 장면은 G.EraEnd.tick (js/systems/eraend.js)
    if (k.lost || F.kidAge(k) < ad) {   // 기다리는 동안 아이를 잃었다면 다음 아들 · 없으면 끝
      var next = F.heirs()[0] || F.minorSon();
      if (next && next !== k) return next.unnamed || F.kidAge(next) < ad ? F.regency(next, forced) : F.succeed(next, forced);
      return F.continueFamily(null, forced);
    }
    var news = []; for (var ni = 0, nn = Math.min(6, hist.length); ni < nn; ni++) news.push(hist[Math.floor((ni + 0.5) * hist.length / nn)]);   // 흐른 세월 전체에서 고르게 몇 가지
    await UI.alert(U.fmtDate(from) + '부터 ' + U.fmtDate(s.date) + '까지, 세월이 흘렀다.<br><b>' + k.name + U.jx(k.name, '이/가') + ' 열여섯 살이 되었다.</b>' +
      (news.length ? '<br><br><span class="muted">그 사이 세상에서는…</span><div style="font-size:15px;line-height:1.6;margin-top:4px">' + news.map(function (t) { return '· ' + U.esc(t); }).join('<br>') + '</div>' : ''), '열여섯 살');
    var restart = !s.fleet.ships.length || s.fleet.crew <= 0;   // 이때는 F.succeed가 새 배로 고향에서 시작한다
    await F.succeed(k, forced);
    if (!restart) UI.fade(function () { G.Game.go('city', { cityId: home }); });
  };

  /* 자택 보관함 물려주기 (2026-10-21 사용자 요청): 은퇴하면 보관함(s.player.storage)은 비지만, 새 제독에게 물려줄 물건을 고를 수 있다.
     · 고른 것만 / 모두 / 하나도 물려주지 않는다 — 처음에는 모두 골라져 있다. 같은 물건이 쌓인 칸은 칸째로 고른다.
     · 물려주지 않은 물건은 은퇴한 제독이 여생에 가져간다(사라진다) — 하나라도 남기면 한 번 더 묻는다.
     · 창은 ✕·Esc로 닫지 않는다 (실수로 다 잃지 않게). 보관함이 비었으면 묻지 않는다.
     돌려주는 것: 새 제독의 보관함 목록 (물건 객체는 그대로 옮긴다) */
  F.pickStorage = async function (heirName) {
    var st = (S().player.storage || []).slice();
    if (!st.length) return [];
    var sel = st.map(function () { return true; });
    function n() { return sel.filter(Boolean).length; }
    function row(it, i) {
      var d = G.ITEM[it.id] || {}, rl = G.RELIC && G.RELIC[it.id], kind = d.kind || it.kind || (rl ? 'relic' : '');
      var src = G.Img && G.Img.itemSrc ? G.Img.itemSrc(it) : null, q = R.itemQty ? R.itemQty(it) : 1;
      return '<tr class="click" data-pk="' + i + '"><td class="pick" style="width:28px"><input type="checkbox" data-pk="' + i + '"' + (sel[i] ? ' checked' : '') + '></td>' +
        '<td style="width:40px">' + (src ? '<img src="' + src + '" alt="" style="width:34px;height:34px;object-fit:contain">' : '') + '</td>' +
        '<td><b>' + U.esc(R.itemName ? R.itemName(it) : (d.name || it.name || it.id)) + '</b>' + (q > 1 ? ' ×' + q : '') + (rl ? ' <span class="tag">유물</span>' : '') +
        '<div class="muted" style="font-size:13px">' + U.esc((G.ITEM_KIND && G.ITEM_KIND[kind]) || (rl ? '발견 유물' : '')) + '</div></td></tr>';
    }
    function html() {
      return '<div class="muted" style="margin-bottom:8px">은퇴하면 자택 보관함은 비워집니다. ' + U.esc(heirName) + '에게 물려줄 물건을 고르십시오 — 물려주지 않은 물건은 사라집니다.</div>' +
        '<div class="flex" style="gap:8px;align-items:center;margin-bottom:6px"><b>' + n() + ' / ' + st.length + '칸 고름</b>' +
        '<button class="btn small" data-pa="1">모두 고르기</button><button class="btn small ghost" data-pa="0">모두 풀기</button></div>' +
        '<div style="max-height:52vh;overflow:auto"><table class="tbl">' + st.map(row).join('') + '</table></div>';
    }
    var win = UI.window({ title: '보관함 물려주기', icon: 'chest', width: 760, closable: false, html: html(),
      buttons: [{ label: '고른 것을 물려준다', value: 'pick' }, { label: '모두 물려준다', value: 'all' }, { label: '물려주지 않는다', value: 'none', cls: 'ghost' }],
      onBuild: function (el, w) {
        function box() { return w.content || el; }
        function redraw() { box().innerHTML = html(); wire(); }
        function wire() {
          U.$$('tr[data-pk]', box()).forEach(function (tr) { tr.onclick = function () { var i = +tr.dataset.pk; sel[i] = !sel[i]; redraw(); }; });
          U.$$('[data-pa]', box()).forEach(function (b) { b.onclick = function () { var on = b.dataset.pa === '1'; sel = st.map(function () { return on; }); redraw(); }; });
        }
        wire();
      } });
    var v = await win.result;
    var keep = v === 'all' ? st : v === 'none' ? [] : st.filter(function (it, i) { return sel[i]; });
    var drop = st.length - keep.length;
    if (drop > 0 && !(await UI.confirm('물려주지 않은 물건 ' + drop + '칸은 사라집니다.' + (keep.length ? '<br>' + keep.length + '칸만 ' + U.esc(heirName) + '에게 물려줍니다.' : '<br>보관함을 하나도 물려주지 않습니다.'), '그대로 한다', '다시 고른다'))) {
      S().player.storage = st;   // 다시 고르기 — 목록은 그대로
      return F.pickStorage(heirName);
    }
    G.State.log('자택 보관함 — ' + keep.length + '칸을 ' + heirName + '에게 물려주었다' + (drop ? ' (' + drop + '칸은 정리)' : '') + '.');
    return keep.slice();
  };

  /** 세대 교체 장면 — 아들은 첫 지휘, 딸은 선대에게서 해도를 물려받는다. */
  F.successorEvent = function (k, forced) {
    if (forced) return { title: '가문의 항해를 잇다', text: G.R.heroParent() + '가 세상을 떠난 뒤, 남은 해도와 항해 일지를 받아 새 항해를 준비했다.' };
    return k && k.sex === 'f'
      ? { img: 'family-events/34_adult_daughter_chart_gift', title: '물려받은 해도', text: G.R.heroParent() + '는 오래 품어 온 해도와 항해 일지를 딸의 손에 건넸다.' }
      : { img: 'family-events/35_adult_son_first_command', title: '첫 지휘', text: G.R.heroParent() + '는 나침반과 함대의 지휘권을 아들의 손에 맡겼다.' };
  };

  F.succeed = async function (k, forced) {
    if (G.Story && G.Story.noHeirs()) return false;
    var s = S(), p = s.player;
    var eldestSon = p.kids.filter(function (child) { return child.sex !== 'f' && !child.lost; })
      .sort(function (a, b) { return U.dayIndex(a.born) - U.dayIndex(b.born); })[0] === k;
    if (G.SeaNest) G.SeaNest.allHome();          // 어머니의 배에서 자라던 아이들은 집으로 (js/systems/seanest.js)
    if (G.KidCrew) G.KidCrew.beforeSucceed(k);   // 배에 탄 아들은 함대에서 내려 제독이 되고, 독립한 아들은 돌아온다 (js/systems/kidcrew.js)
    F.prepareHeir(k);
    var sur = await F.askSurname();   // 뒤를 잇는 아이는 아버지의 성을 그대로 (옛 일지면 이때 한 번 묻는다 — 지금 제독·아이들 이름에도 붙는다)
    var old = p.name;
    G.State.log(old + U.jx(old, '이/가') + (forced ? ' 세상을 떠났다. ' : ' 은퇴하고 ') + k.name + U.jx(k.name, '이/가') + ' 뒤를 이었다.');
    var bd = F.bond(k), sea = k.sea || 0, sc = G.BALANCE.succession, familyFame = G.Fame.family();
    var skK = Math.max(G.BALANCE.voyagePlans.inheritSkill, bd >= 70 ? 0.75 : bd >= 40 ? 0.5 : 0.35);
    // 아버지의 아내들은 모두 아버지를 따라간다 — 배에 타 있던 부하 출신 아내도 함대에서 내리고, 여급 출신 아내의 술집에는 새 여급이 (js/systems/maidswap.js)
    var wifeIds = (p.wife ? [p.wife] : []).concat((p.wives2 || []).map(function (w) { return w.id; })).concat(G.Husbands ? G.Husbands.retire(p) : []);   // 어머니의 남자들(남편)도 어머니를 따라간다 (js/systems/husbands.js)
    var leftW = G.MaidSwap ? G.MaidSwap.retire(wifeIds) : [];
    // 이야기 모드: 본처(1부인)는 고향 집에 남아 새 제독의 어머니로 집을 지킨다 (js/systems/story.js — 2026-10-30)
    var stayMain = s.story && p.wife && G.Wives ? G.Wives.name(p.wife) : null, homeC = G.CITY_DATA[p.home];
    var goneW = stayMain ? leftW.filter(function (x) { return x.name !== stayMain; }) : leftW;
    var wifeNote = (goneW.length ? '<br>' + goneW.map(function (x) { return x.name; }).join('·') + U.jx(goneW[goneW.length - 1].name, '은/는') + (forced ? ' ' + old + '의 장례를 치른 뒤 함대를 떠나 ' + (G.R.heroFemale(p) ? '그녀를' : '그를') + ' 기리며 조용히 살기로 했다.' : ' 은퇴한 ' + old + U.jx(old, '을/를') + ' 따라 함께 떠났다.') : '') +
      (stayMain ? '<br>' + stayMain + U.jx(stayMain, '은/는') + ' ' + (homeC ? homeC.name + '의 ' : '') + '집에 남아 ' + k.name + '의 어머니로 집을 지킨다.' : '');
    var PW = G.R.heroParent(p);   // 물러나는 제독이 여성이면 「어머니」
    var said = bd >= 65 ? '「' + PW + '께 배운 모든 것을 바다에서 증명하겠습니다.」' : bd >= 30 ? '「' + PW + '의 이름에 부끄럽지 않게 하겠습니다.」' : '「…이제 제 방식대로 하겠습니다.」';
    var sev = F.successorEvent(k, forced), spic = null;
    if (sev.img && G.FamEv && G.FamEv.showPic && G.Img.has(G.FamEv.imageKey(sev.img))) {
      spic = G.FamEv.showPic({ img: sev.img, title: sev.title, noStand: true, aboveDialog: true, objectFit: 'contain' });
    }
    // 승계 결과창이 원화를 가리지 않게 인계 장면을 먼저 읽는다.
    if (spic) {
      try { await UI.say(sev.text, {}); }
      finally { await spic.stop(); }
    }
    await UI.alert(old + '의 모험은 여기서 막을 내린다.<br>' + (spic ? '' : U.esc(sev.text) + '<br>') + '그리고 그 뜻은 ' + k.name + '에게 이어진다...<br><br>' + k.name + ': ' + said +
        '<br><br><span class="muted">' + PW + '와의 사이: ' + F.bondWord(k) + ' (' + bd + ')' + (sea ? ' · 견습 ' + sea + '달' : '') + ' — 특기의 ' + Math.round(skK * 100) + '%를 물려받는다.' +
        '<br>가문 명성 ' + U.num(familyFame) + ' · 본인 명성은 0부터 쌓는다.' +
        (G.Court && G.Court.best() ? '<br>외국의 명예 작위는 선대에게만 남는다. ' +
          (eldestSon && p.nation !== 'KR' ? '장남은 자국의 직급을 ' + sc.eldestRankDrop + '단계 낮춰 물려받되 최하위 직급은 지킨다.' : '자국에서 받은 직급은 가장 낮은 단계로 이어진다.') : '') +
        '<br>후원자의 신뢰는 ' + Math.round(sc.heirKeep * 100) + '%가 남는다. ' + PW + '를 ' + sc.parentTrust + ' 이상 신뢰한 후원자는 본인 명성이 기준의 ' + Math.round(sc.heirFameRatio * 100) + '%에 이르면 만나 준다.' + wifeNote +
        (G.Lair && G.Lair.heldCount() ? '<br>' + G.Lair.inheritNote() : '') +
        ((p.storage || []).length ? '<br>자택 보관함은 비워진다 — 물려줄 물건은 다음 창에서 고른다.' : '') + '</span>', sev.title);
    var keepSt = await F.pickStorage(k.name);   // 자택 보관함: 고른 것만 새 제독에게 (F.pickStorage)
    var sibs = G.Siblings ? await G.Siblings.fromRetire(p, k) : [];   // 남은 아이들은 새 제독의 집에서 함께 산다 (js/systems/siblings.js)
    if (G.OldGuard) { try { await G.OldGuard.atSucceed(p, k, forced); } catch (e) { console.error(e); } }
    if (G.Retainer) { try { await G.Retainer.atSucceed(p, k, forced); } catch (e) { console.error(e); } }   // 아이의 스승은 새 제독의 부관으로 · 가신장과 오래 섬긴 가신은 원로로 (js/systems/retainer.js)   // 노장들은 물러나는 제독과 함께 내리고, 둘까지 새 제독 곁에 남는다 · 친족·소꿉친구 (js/systems/oldguard.js)
    if (G.FamilyTree) { try { G.FamilyTree.record(p, k, forced ? 'death' : 'retire'); } catch (e) { console.error(e); } }   // 가문의 가계도에 물러나는 제독을 남긴다 (js/systems/familytree.js)
    var sk = {}; G.SKILLS.forEach(function (x) { sk[x.id] = Math.max(k.sk[x.id] || 0, Math.min(3, Math.floor((p.sk[x.id] || 0) * skK + (skK > 0.5 ? 0.5 : 0)))); });
    // 자라며 쌓은 능력 (F.newYear·가정교사). 옛 저장의 아이는 예전처럼 무작위
    var kst = k.st || { str: U.ri(50, 70), int: U.ri(45, 70), mar: U.ri(45, 70), cha: U.ri(45, 70) };
    function cl(v) { return Math.max(40, Math.min(85, Math.round(v))); }
    // 후원자들은 새 제독을 처음부터 다시 믿어야 한다 — 신뢰가 30%만 남는다
    if (G.Succession) G.Succession.heir();
    if (G.Court) G.Court.inherit(eldestSon);
    var lg = p.lg.map(function (v, i) { return Math.max(k.lg[i] || 0, i === R.nativeLang(p.nation) ? 3 : Math.floor(v / 2)); });
    // 새 제독의 얼굴과 무릎상은 자녀 때의 외형을 잇는다. 걷는 그림과 일기토에는 선대의 제독 외형을 쓴다.
    var heirLook = G.Img.heroLook ? G.Img.heroLook(p) : (p.look || 'admiral');
    var heirArt = { sex: k.sex === 'f' ? 'f' : 'm', folder: (G.HomeLife ? G.HomeLife.folder(k) : '') || '' };
    if (heirArt.sex !== 'f' && G.R.heroFemale(p)) heirLook = 'admiral';   // 여성 제독의 뒤를 남자가 이으면 어머니의 생김새(걷는 그림·일기토) 대신 기본 제독
    heirArt.variant = G.HomeLife && G.HomeLife.variant ? G.HomeLife.variant(k) : +(k.portraitVariant || 0);
    if (G.HomeLife) {
      heirArt.artFamily = G.HomeLife.portraitFamily(k);
      if (k.portraitChoice || k.birthPortrait) heirArt.portraitId = G.HomeLife.portraitId(k);
    }
    if (G.YardResearch) G.YardResearch.remember();
    s.player = {
      look: heirLook, heir: heirArt, g: heirArt.sex,   // 성별 — R.heroSex가 본다 (2026-11-23)
      name: F.fullName(F.given(k), k.surname != null ? k.surname : sur), given: F.given(k), surname: k.surname != null ? k.surname : sur,   // 아버지의 성을 이어 간다
      nation: p.nation, job: p.job, born: k.born, st: { str: cl(kst.str), int: cl(kst.int), mar: cl(kst.mar), cha: cl(kst.cha) },
      luck: U.ri(30, 70), sk: sk, lg: lg, fame: 0, fameBy: { ex: 0, tr: 0, bt: 0, so: 0 }, familyFame: familyFame,
      notoriety: Math.round(p.notoriety * 0.3), gold: p.gold, bank: p.bank, bankInterest: p.bankInterest,
      items: p.items, equip: p.equip, storage: keepSt, hp: 100, home: p.home, wife: null, kids: [], siblings: sibs, since: s.date.y, generation: (p.generation || 1) + 1, jailed: 0,
      elders: G.Wives && G.Wives.retire ? G.Wives.retire(p, k) : [],   // 선대의 부인들 — 어머니·○째 부인 (예전엔 세대 교체 때 목록에서 사라졌다)
      portrait: F.kidSpec(k)
    };
    s.player.portrait.age = 'young';
    if (G.Lair) G.Lair.inherit(p);
    // 무도회에서 혼약한 신부가 있으면 새 제독의 아내가 된다 (js/systems/ball.js — 2026-11-03)
    if (k.bride && G.MAID && G.MAID[k.bride.id]) { s.player.wife = k.bride.id; s.maids = s.maids || {}; s.maids[k.bride.id] = { aff: 100 }; }
    if (s.player.wife && G.Achieve && G.Achieve.recordMarriage) G.Achieve.recordMarriage(s.player.wife);
    s.contract = null;
    s.life = {};   // 수명·생일 선물 기록은 새 제독으로 새로 (옛 제독의 「수명이 다함」이 남아 새 제독이 곧바로 세상을 떠나던 것 — 2026-10-23)
    // 선원이 모두 쓰러져 뒤를 이었다면 배는 주인 없이 떠돈다 — 새 제독은 고향에서 작은 배 한 척으로 다시 시작한다
    // (예전에는 선원 0명인 함대를 그대로 물려받아 이튿날 끝나거나, 뭍에서는 움직일 수 없게 되었다)
    if (!s.fleet.ships.length || s.fleet.crew <= 0) {
      s.fleet = R.restartFleet(s.fleet.ships[0] && s.fleet.ships[0].type);
      G.State.log('잃은 함대를 대신해 모항에서 새 배 한 척과 새 선원으로 항해를 시작했다.');
      delete s.landReturn;
      UI.toast(k.name + '의 항해가 시작된다.', 'ship', 4000);
      await UI.fade(function () { G.Game.go('city', { cityId: s.player.home }); });
      return;
    }
    G.Game.refreshHud();
    UI.toast(k.name + '의 항해가 시작된다.', 'ship', 4000);
  };

  // ---------------------------------------------------------------- endings
  var E = {};
  G.Ending = E;
  /** 원인은 죽는 순간 확정한다. 후계자가 된 뒤에는 이전 제독의 원인이 넘어가지 않는다. */
  E.cause = function (reason, cause, s) {
    s = s || S(); var p = s.player, l = s.loc || {}, f = s.fleet || {};
    var keys = (G.ENDING_SCENES || []).map(function (x) { return x[0]; });
    if (reason === 'era') return 'era';
    if (cause && keys.indexOf(cause) >= 0 && cause !== 'era') return cause;
    if (p.deathScene && keys.indexOf(p.deathScene.cause) >= 0 && p.deathScene.cause !== 'era') return p.deathScene.cause;
    if (l.mode === 'sea') {
      if (G.Geo && G.Geo.packIceField && G.Geo.packIceField(l.lon, l.lat) > 0) return 'ice';
      if (f.food <= 0 || f.water <= 0) return 'starvation';
      if (f.scurvy > 18 || p.hp <= 0) return 'sea_illness';
      return 'peace_sea';
    }
    if (p.hp <= 0) return 'illness';
    return l.mode === 'land' ? 'peace_land' : 'peace_home';
  };
  E.scene = function (reason, cause, s) {
    s = s || S(); var code = E.cause(reason, cause, s);
    var row = (G.ENDING_SCENES || []).filter(function (x) { return x[0] === code; })[0];
    return { cause: code, img: 'endings/' + (R.heroFemale(s.player) ? 'f' : 'm') + '/' + (row && row[2] || code), title: row ? row[1] : '항해의 끝', noStand: true };
  };
  E.noteDeath = function (cause) { var p = S().player; p.deathScene = { cause: E.cause('death', cause), day: S().day }; return p.deathScene; };
  E.playDeath = async function (cause) {
    var p = S().player;
    if (p.deathScene && p.deathScene.shown) return;
    var ev = E.scene('death', cause); E.noteDeath(ev.cause);
    var pic = G.FamEv ? G.FamEv.showPic(ev) : null;
    try {
      await UI.say(ev.title + ' — ' + p.name + '의 항해가 여기서 멈추었다.', {});
      p.deathScene.shown = true;
    } finally { if (pic) await pic.stop(); }
  };
  E.check = async function () {
    var s = S();
    var list = G.Disc.forVoyage(), found = list.filter(function (d) { return G.Disc.foundByMe(d.id); }).length;
    if (found >= list.length && !s.flags.allFound) { s.flags.allFound = true; await UI.alert('세상의 모든 발견을 이루었다! 그대의 이름은 영원히 역사에 남으리라.', '위업 달성'); }
  };
  /** 생을 마친 곳 — 예전에는 도시의 여관에서 눈을 감아도 늘 「바다 위에서」였다 (2026-10-31 QA) */
  function deathPlace(s) {
    var l = s.loc || {}, c = l.mode === 'city' ? G.CITY_DATA[l.city] : null;
    if (c) return c.name + '에서 생을 마치다';
    if (l.mode === 'land') return '탐험 길에서 생을 마치다';
    return '바다 위에서 생을 마치다';
  }
  function endingAwardRow(label, award) {
    if (!award) return '';
    var day = award.d;
    var achieved = day ? U.fmtDate({ y: Math.floor(day / 10000), m: Math.floor(day / 100) % 100, d: day % 100 }) : '달성';
    return '<div>' + label + '</div><div><b>' + achieved + '</b></div>';
  }
  E.show = async function (reason, cause) {
    var s = S(), p = s.player;
    var ev = reason === 'death' || reason === 'era' ? E.scene(reason, cause) : null;
    var art = ev && G.Img && G.Img.has(ev.img) ? '<figure class="ending-event" style="margin:0 0 16px"><img style="display:block;width:100%;aspect-ratio:9/4;object-fit:cover;border-radius:5px" src="' + U.esc(G.Img.src(ev.img)) + '" alt="' + U.esc(ev.title) + '"><figcaption class="center muted">' + U.esc(ev.title) + '</figcaption></figure>' : '';
    var list = G.Disc.forVoyage(), found = list.filter(function (d) { return G.Disc.foundByMe(d.id); });
    var title = R.fameTitle(p.fame);
    var awards = reason === 'era' ? s.achv || {} : {};
    var pirateSummary = '';
    if (reason === 'era' && G.Lair) {
      var held = G.Lair.heldCount();
      if (held || awards.pirateking) pirateSummary = '<div>해적의 소굴</div><div>' + held + ' / ' + G.Lair.list().length + '</div>';
      (G.Lair.st().kings || []).forEach(function (a) { pirateSummary += endingAwardRow((a.gen ? a.gen + '대' : '선대') + ' 해적왕', a); });
      pirateSummary += endingAwardRow('해적왕', awards.pirateking);
    }
    var html = art + '<div class="center" style="font-family:var(--latin);letter-spacing:.4em;color:#7a5c33;font-size:20px">' + (reason === 'death' ? 'GAME OVER · FINIS' : 'FINIS') + '</div>' +
      '<div class="center" style="font-size:34px;font-weight:800;margin:10px 0">' + U.esc(p.name) + '</div>' +
      '<div class="center muted" style="font-size:18px">' + (reason === 'era' ? '대항해시대가 막을 내리다' : reason === 'death' ? deathPlace(s) : '은퇴하여 여생을 보내다') + ' · ' + U.fmtDate(s.date) + '</div>' +
      '<div class="sep brass"></div><div class="kv" style="grid-template-columns:200px 1fr;font-size:19px">' +
      '<div>칭호</div><div><b>' + title + '</b></div><div>명성</div><div>' + U.num(p.fame) + '</div>' +
      pirateSummary +
      '<div>발견</div><div>' + found.length + ' / ' + list.length + '</div>' +
      '<div>해도 작성</div><div>' + (G.State.chartPercent() * 100).toFixed(1) + '%</div>' +
      '<div>교역</div><div>' + U.num(s.stats.trades) + '회 · 이익 ' + U.num(s.stats.profit) + '닢</div>' +
      endingAwardRow('교역왕', awards.tradeking) +
      (reason === 'era' && s.rel && s.rel.ports && s.rel.ports.best ? '<div>동맹항 최고 기록</div><div>' + U.num(s.rel.ports.best) + '곳</div>' : '') +
      endingAwardRow('동맹항 30곳', awards.alliedports) +
      '<div>해전</div><div>' + s.stats.battles + '회 · 승리 ' + s.stats.wins + '</div>' +
      '<div>항해 거리</div><div>' + U.num(Math.round(s.stats.distance * 111)) + ' km</div>' +
      '<div>재산</div><div>' + U.num(p.gold + p.bank) + '닢</div></div>' +
      (found.length ? '<div class="sep"></div><div style="font-size:16px;line-height:1.7">' + found.map(function (d) { return d.name; }).join(' · ') + '</div>' : '');
    await UI.window({ title: '항해의 끝', icon: 'log', width: 820, html: html, closable: false, buttons: [{ label: '타이틀로', value: 1, cls: 'navy' }] }).result;
    await UI.fade(function () { G.Game.go('title'); });
    return 'end';
  };
})(window.G = window.G || {});
