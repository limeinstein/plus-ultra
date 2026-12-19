/* Game rules & formulas: skills, fleet stats, supplies, prices. */
(function (G) {
  'use strict';
  var U = G.U;
  var R = {};
  G.R = R;

  R.S = function () { return G.Game.state; };
  // 충성을 바꾸는 공통 입구: 열셋의 마녀가 함께하면 마녀의 충성 하락을 막는다.
  R.setLoyal = function (m, value) {
    if (m.devoted) { m.loyal = 100; return 100; }
    var old = m.loyal == null ? 70 : m.loyal;
    m.loyal = U.clamp(G.Coven && G.Coven.protected(m) ? Math.max(old, value) : value, 0, 100);
    return m.loyal;
  };
  // 제독의 행운(s.player.luck, 기본 50): 50을 넘는 만큼 바다의 나쁜 일을 피할 가능성이 오른다 (99면 +0.098 — 여신상 하나쯤). 마녀의 저주(js/systems/coven.js)·가족 사건이 올린다
  R.playerLuck = function () { var p = R.S() && R.S().player, l = p && p.luck != null ? p.luck : 50; return Math.max(0, l - 50) / 500; };
  /** 서약이나 재고용 약정을 맺기 전의 기본 월급. */
  R.mateHireBase = function (d) {
    var s = R.S(), base = d.wage || 0;
    if (!base && s && G.Story && G.Story.isFreeCast(d) && !G.Story.isCampaign(s)) base = G.taleWage(d, true);
    return G.veteranWage(d, base);
  };
  // 별동 함대에 배치될 동료는 그 기록을 넘긴다. 제독 함대의 마녀 모임 혜택은 함께 탈 때만 받는다.
  R.mateBaseWage = function (mate, assigned) {
    // 명부에 올리기 전인 고장 사람은 인물 자료로도 고용 월급을 조회한다.
    var d = mate && typeof mate === 'object' ? mate : G.MATE[mate], s = R.S();
    if (!d) return 0;
    var id = d.id, m = assigned || (s && (s.mates || []).filter(function (x) { return x.id === id; })[0]);
    if (m && m.devoted) return G.BALANCE.mateDismiss.devotionWage;
    var base = R.mateHireBase(d);
    if (!assigned && G.Coven && G.Coven.freeWage(id)) base = 0;
    return G.MateDismiss && s ? G.MateDismiss.wage(id, base) : base;
  };
  R.mateWage = function (mate, assigned) {
    var w = R.mateBaseWage(mate, assigned) * ((G.BALANCE.commerce || {}).mateWageK || 1), S = R.S(), home = S && S.player && G.CITY_DATA[R.seat ? R.seat() : S.player.home];
    w = home && w > 0 ? Math.round(w * R.priceLevel(home, 'wage')) : w;   // 물가: 본거지의 품삯 (js/data/pricelevel.js)
    return G.Hell ? G.Hell.wage(w) : w;   // 헬: 1000 이하 +1000 · 넘으면 ×3 (js/systems/hell.js)
  };

  // ---------------------------------------------------------------- city helpers
  R.city = function (id) { return G.CITY_DATA[id]; };
  R.cityExists = function (c, date) {
    date = date || R.S().date;
    if (c.founded && date.y < c.founded) return false;
    if (c.until && date.y >= c.until) return false;   // 사라진 마을 (호셸라가·스타다코나, 뉴암스테르담 → 뉴욕)
    if (c.id === 200 && date.y * 10000 + (date.m || 1) * 100 + (date.d || 1) >= 15210813) return false; // 1521년 8월 13일 함락
    return true;
  };
  R.cityOwner = function (c) {
    var d = G.Dominion && G.Dominion.owner(c); if (d) return d;     // 연도별 지배 국가 (js/data/dominion.js)
    var S = R.S(); return (S && S.owners && S.owners[c.id]) || c.nation;
  };
  // 작은 항구지만 그 고장 배를 짓는 조선소가 있는 곳 (나가사키·향료 제도·잉카 해안·말라바르·요동 등)
  R.AFRICA_ATLANTIC_YARDS = [91, 97, 100, 101];   // 시에라리온·산호르헤·루안다·케이프
  R.SMALL_YARDS = [191, 171, 172, 220, 221, 151, 125, 106, 166, 167, 189, 205, 229].concat(R.AFRICA_ATLANTIC_YARDS);
  R.facilities = function (c) {
    if (c.colony != null && G.Colony) return G.Colony.facilities(c);   // 제독이 세운 개척 도시 (js/systems/colony.js)
    if (c.outpost) return { harbor: true, trade: false, tavern: false, inn: false, gate: true, church: false, market: false, shipyard: false, palace: false, library: false, guild: false, mansion: [] };   // 무인도(독도) — 성문(바윗길로 섬에 오르는 탐험 출입구)은 연다 (2026-10-31 사용자 요청)
    var f = { harbor: !!c.port, trade: true, tavern: true, inn: true, gate: true, church: true, market: c.size >= 2, shipyard: !!c.port && (c.size >= 2 || R.SMALL_YARDS.indexOf(c.id) >= 0), palace: false, library: false, guild: false, mansion: [] };
    if (c.flags.indexOf('P') >= 0) f.palace = true;
    if (c.flags.indexOf('L') >= 0) f.library = true;
    if (c.flags.indexOf('G') >= 0 || c.size >= 3) f.guild = true;
    G.BOOKS.forEach(function (b) { if (b.libs.indexOf(c.id) >= 0) f.library = true; });
    G.SPONSORS.forEach(function (s) { if (s.city === c.id) { if (s.bld === 'palace') f.palace = true; else f.mansion.push(s.id); } });
    if (c.id === 92) { f.market = false; }
    if (c.flags.indexOf('T') >= 0) { f.church = true; f.market = true; f.guild = true; f.palace = false; f.library = false; f.mansion = []; }   // 아프리카 부족 마을 (js/data/tribes.js): 술집·여관·성문·교역소·시장·조합 + 사당(이슬람 마을은 모스크)
    return f;
  };
  /** 가족이 사는 도시 — 총독 관저로 모셨으면 그 개척 도시, 아니면 고향 (js/systems/colony.js) */
  R.seat = function () { var S = R.S(); return G.Colony ? G.Colony.seat() : S.player.home; };
  R.churchName = function (c, arg) {
    var local=G.FaithVenues && G.FaithVenues.place('church',c,arg);
    if(local)return local.name;
    if (c.places && c.places.church) return c.places.church;   // 이름 있는 곳 (경주 불국사 등)
    if (c.flags && c.flags.indexOf('T') >= 0 && c.rel !== 'I') return '사당';   // 아프리카 부족 마을: 조상과 정령을 모시는 사당
    return c.rel === 'I' ? '모스크' : c.rel === 'H' || c.rel === 'B' || c.rel === 'J' ? '사원' : c.rel === 'K' ? '사당' : c.rel === 'N' ? '신전' : '교회';
  };
  R.libraryName = function (c) { return (c.places && c.places.library) || (G.FaithVenues && G.FaithVenues.name('library',c,null,'도서관')) || '도서관'; };
  /** 이름을 가진 왕궁 (한양 경복궁·창덕궁, 경주 반월성처럼 후원자 자료에 place가 있는 곳)이면 왕궁마다 따로 세운다 */
  R.namedPalaces = function (c) { return G.SPONSORS.some(function (s) { return s.city === c.id && s.bld === 'palace' && s.place; }); };
  /** 후원자가 사는 건물을 여는 인자: 저택은 후원자 id, 왕궁은 이름 있는 왕궁일 때만 id */
  R.bldArg = function (sp) { return sp.bld !== 'palace' || R.namedPalaces(G.CITY_DATA[sp.city]) ? sp.id : undefined; };
  R.palaceName = function (c, who) {
    if (who && who.place) return who.place;
    var sp = G.SPONSORS.filter(function (s) { return s.city === c.id && s.bld === 'palace'; })[0];
    if (sp && sp.type === 'gov') return '총독부';
    if (sp && sp.type === 'pope') return '교황청';
    if (sp && sp.type === 'official') return '시청';
    return '왕궁';
  };

  // ---------------------------------------------------------------- people & skills
  /** effective skill level (0..3) combining admiral + companions in suitable roles */
  R.skill = function (id) {
    var S = R.S(); var best = S.player.sk[id] || 0;
    S.mates.forEach(function (m) {
      var d = G.MATE[m.id]; if (!d) return;
      var lv = R.mateSkill(m, id);      // 다친 동안은 절반, 충성이 낮으면 건성 (G.Cabins.eff)
      if (!lv) return;
      if (G.Cabins && G.Cabins.activates(m, id)) { if (lv > best) best = lv; return; }   // 그 특기를 쓰는 선실에 배치했다
      var roleOK = m.role === 'first' ? G.ROLE_SKILLS.first.indexOf(id) >= 0 : m.role === 'nav' ? G.ROLE_SKILLS.nav.indexOf(id) >= 0 : m.role === 'surveyor' ? G.ROLE_SKILLS.surveyor.indexOf(id) >= 0 : m.role === 'purser' ? G.ROLE_SKILLS.purser.indexOf(id) >= 0 : false;
      if (roleOK && lv > best) best = lv;
    });
    return best;
  };
  /** 도서관: 데리고 있는 모든 부하(역할·배와 상관없이)와 제독의 능력을 합친다 — {lv, who: 가장 잘하는 사람 이름(제독이면 null)}.
      아랍어를 못하는 통역뿐이어도 아랍어를 아는 다른 부하가 있으면 함께 읽는다. 다친 동료는 학문이 절반 */
  R.langBest = function (li) {
    var S = R.S(), best = { lv: S.player.lg[li] || 0, who: null };
    S.mates.forEach(function (m) { var d = G.MATE[m.id]; if (!d) return; var lv = R.mateLang(m, li); if (lv > best.lv) best = { lv: lv, who: d.name }; });
    return best;
  };
  R.langRead = function (li) { return R.langBest(li).lv; };
  R.skillBest = function (id) {
    var S = R.S(), best = { lv: S.player.sk[id] || 0, who: null };
    S.mates.forEach(function (m) { var d = G.MATE[m.id]; if (!d) return; var lv = R.mateSkill(m, id); if (lv > best.lv) best = { lv: lv, who: d.name }; });
    return best;
  };
  R.skillRead = function (id) { return R.skillBest(id).lv; };
  /** language level (admiral, 부관, 통역 · 통역실 — 통역으로 임명해 통역실에 둔 통역관이 있으면 제독·기함의 부하가 아는 말까지) */
  R.lang = function (li) {
    var S = R.S(); var best = S.player.lg[li] || 0;
    S.mates.forEach(function (m) {
      if (m.role !== 'interp' && m.role !== 'first' && !(G.Cabins && G.Cabins.interprets(m))) return;   // 통역·부관, 통역실에 있는 사람
      var d = G.MATE[m.id]; if (!d) return; var lv = R.mateLang(m, li); if (lv > best) best = lv;
    });
    var e = G.Cabins && G.Cabins.langEntry ? G.Cabins.langEntry(li) : null;   // 통역관: 일행이 아는 말을 모아 통역한다 (js/systems/cabins.js)
    if (e && e.lv > best) best = e.lv;
    return best;
  };
  /** 성문으로 들어올 때·출항할 때 흐르는 날 (난이도 — G.BALANCE.portDays). 배로 입항할 때는 흐르지 않는다 */
  R.portDays = function () { var t = (G.BALANCE && G.BALANCE.portDays) || { easy: 1, normal: 3, original: 10 }, d = R.S().settings && R.S().settings.diff; return t[d] != null ? t[d] : (t.normal != null ? t.normal : 3); };
  /** 이 도시에서 쓸 말. 포르투갈어가 통하는 항구에서는 더 잘하는 쪽을 쓴다. 배치 전에는 후보의 말 단계로도 견준다. */
  R.cityLang = function (c, level) {
    level = level || R.lang;
    var li = c.lang, lv = level(li);
    if (G.Treaty && li !== 1 && G.Treaty.ptLang(c)) { var pv = level(1); if (pv > lv) return { li: 1, lv: pv, alt: true }; }
    return { li: li, lv: lv, alt: false };
  };
  /** 의술: 배에 탄 사람이면 역할과 상관없이 가장 잘 아는 사람의 것을 쓴다 (괴혈병·열병) */
  R.medSkill = function () {
    var S = R.S(), best = R.skill('med');
    S.mates.forEach(function (m) { var lv = R.mateSkill(m, 'med'); if (lv > best) best = lv; });
    return best;
  };
  R.skillCap = function (intel) { return 2 + Math.floor(intel / 20); };
  R.langCap = function (intel) { return 2 + Math.floor(intel / 25); };
  /** 제독의 능력치 — 본래 값(player.st)에 지닌 물건이 주는 만큼(R.statBonus)을 더한 값. 성장·나이 듦은 본래 값을 바꾼다. */
  R.stat = function (k) { var v = R.S().player.st[k]; return v == null ? v : v + R.statBonus(k); };
  R.age = function () { var S = R.S(); return S.date.y - S.player.born.y - ((S.date.m < S.player.born.m || (S.date.m === S.player.born.m && S.date.d < S.player.born.d)) ? 1 : 0); };
  R.fullName = function () { return R.S().player.name; };
  /** 제독의 성별 'f' | 'm' — 성별은 여기 한 곳에서만 가린다 (2026-11-23).
      ① 뒤를 이은 자녀의 player.heir.sex (세대 교체가 적는다 — 그 제독이 아들인지 딸인지) ② player.g (제독 만들기·이야기 모드·세대 교체가 적는다)
      ③ player.sex (예전 결과 연출이 보던 자리) ④ 더 옛 저장의 후계자는 초상에 붙은 가족 그림에서 (G.Img.heirKid) ⑤ 그 밖(옛 저장)은 남성.
      p를 넘기지 않으면 지금 제독. */
  R.heroSex = function (p) {
    if (!p) { var S = G.Game && G.Game.state; p = S && S.player; }
    if (!p) return 'm';
    if (p.heir && (p.heir.sex === 'f' || p.heir.sex === 'm')) return p.heir.sex;
    if (p.g === 'f' || p.g === 'm') return p.g;
    if (p.sex === 'f' || p.sex === 'm') return p.sex;
    var hk = G.Img && G.Img.heirKid ? G.Img.heirKid(p) : null;
    return hk && hk.sex === 'f' ? 'f' : 'm';
  };
  R.heroFemale = function (p) { return R.heroSex(p) === 'f'; };
  /** 동성·가족·아이·이미 짝이 정해진 동료의 친분은 애정과 별개다. 세대가 바뀌어도 친분을 청혼에 쓰지 않는다. */
  R.canLoveMate = function (d) {
    return !!(d && !d.sib && !d.kid && !d.minor && !d.wed && (d.g === 'f') !== R.heroFemale());
  };
  R.mateAffinity = function (m) {
    return (R.canLoveMate(G.MATE[m.id]) ? m.aff : m.friendAff) || 0;
  };
  R.addMateAffinity = function (m, amount) {
    var key = R.canLoveMate(G.MATE[m.id]) ? 'aff' : 'friendAff', before = m[key] || 0;
    var gain = G.Hell ? G.Hell.aff(amount) : amount;
    m[key] = Math.min(100, Math.round((before + gain) * 100) / 100);
    return Math.round((m[key] - before) * 100) / 100;
  };
  /** 지금 함대에서 실제로 말한 동료만 센다. 같은 이름이나 그림을 쓰는 손님은 제외한다. */
  R.mateSpoke = function (id) {
    var s = R.S();
    if (!id || !s || !s.mates || !G.MATE[id]) return;
    var m = s.mates.find(function (x) { return x.id === id; });
    if (m) R.addMateAffinity(m, G.BALANCE.mateTalk.speechAff);
  };
  R.isClergy = function (d) {
    return !!(d && (d.clergy || d.type === 'priest' || G.CLERGY_IDS.has(d.id)));
  };
  /* ── 여성 제독을 부르는 말 (2026-11-23 사용자 결정): 나리 → 아씨 · 도련님 → 아가씨 · 형님 → 누님. 작위가 있으면 예전처럼 「○○ 각하」.
     한국어 화면에서만 바꾼다 (다른 언어는 번역 원본을 고칠 때 — tools/i18n) */
  R.HERO_CALLS = { '나리': '아씨', '도련님': '아가씨', '형님': '누님' };
  function koText() { return !G.I18N || !G.I18N.isKo || G.I18N.isKo(); }
  R.heroCall = function (w) { return koText() && R.heroFemale() ? (R.HERO_CALLS[w] || w) : w; };
  /** 제독의 아이가 제독을 부르는 말: 아버지 | 어머니 */
  R.heroParent = function (p) { return R.heroFemale(p) ? '어머니' : '아버지'; };
  /** 이 사람은 제독을 이렇게 부른다 (동료·사건 인물의 ID → 낱말들) — 여성 제독이면 그 사람의 말에서 바꾼다 (R.heroSay) */
  R.HERO_CALL_BY = { d_artagnan: ['나리'], md_kien: ['형님'], felipillo: ['나리'], imjin_peddler: ['나리'] };
  var PARENT_SWAP = [['아버지', '어머니'], ['아버님', '어머님'], ['아빠', '엄마']];
  /** 대화창의 글을 여성 제독에게 맞춘다 (js/ui/ui.js UI.say):
      「제독 나리」「선장 나리」「바다의 나리」 → 아씨 · 그 사람이 제독을 부르는 말(R.HERO_CALL_BY) · 제독의 아이가 하는 말은 아버지 ↔ 어머니 */
  R.heroSay = function (text, who) {
    if (typeof text !== 'string' || !koText() || !R.heroFemale() || (who && who.heroSpeechAdapted)) return text;
    var t = text.replace(/(제독|선장|바다의) 나리/g, '$1 아씨'), nm = who && who.name, S = G.Game && G.Game.state;
    if (!nm || !S) return t;
    Object.keys(R.HERO_CALL_BY).forEach(function (id) {
      var d = (G.MATE && G.MATE[id]) || (G.HIST_FIG && G.HIST_FIG[id]);
      if (d && d.name === nm) R.HERO_CALL_BY[id].forEach(function (w) { t = t.split(w).join(R.HERO_CALLS[w] || w); });
    });
    var kids = (S.player && S.player.kids) || [];
    if (kids.some(function (k) { return k && !k.unnamed && (k.name === nm || k.given === nm); })) {
      PARENT_SWAP.forEach(function (pr, i) { t = t.split(pr[0]).join('\u0001' + i).split(pr[1]).join(pr[0]).split('\u0001' + i).join(pr[1]); });
      t = t.split('아빠 치마').join('유모 치마');
    }
    return t;
  };
  /* 제독의 나라 — 자료는 G.NATIONS (js/data/base.js). 2026-11-24 국적 여섯(에스파냐·포르투갈·잉글랜드·네덜란드·오스만·조선) */
  R.nationName = function (n) { var N = G.NATIONS && G.NATIONS[n]; return N ? N.name : n; };
  R.nativeLang = function (n) { var N = G.NATIONS && G.NATIONS[n]; return N ? N.lang : 0; };
  R.isHomeNation = function (c, owner) {
    var S = R.S(); var own = owner != null ? owner : R.cityOwner(c);
    var N = G.NATIONS && G.NATIONS[S.player.nation];
    if (N) return N.lands.indexOf(own) >= 0 || (!!N.cities && !!c && N.cities.indexOf(c.id) >= 0);
    return own === '카스티야' || own === '아라곤' || own === '에스파냐';
  };
  /** 제독 만들기에서 고른 나라의 자료(G.NATIONS). 이야기 모드의 주인공(제시카·아드리안·소영)은 그 이야기의 규칙을 따르므로 null —
      궁정의 제 나라 작위·외교·이슬람 항구 출입처럼 나라에 따라 달라지는 새 규칙은 이것으로 가린다 */
  R.myNation = function () {
    var S = R.S(), p = S && S.player; if (!p || S.jhook || S.gold || S.song || S.arslan) return null;
    return (G.NATIONS && G.NATIONS[p.nation]) || null;
  };
  /** 제독의 믿음: 'C' 그리스도교(기본) · 'I' 이슬람 · 'K' 유교 */
  R.heroFaith = function () {
    var s = R.S(), N = s && s.arslan ? G.NATIONS.OT : R.myNation();
    return (N && N.faith) || 'C';
  };
  /** 제독의 나라가 점령지에 올리는 깃발(나라 이름) — 그 해의 이름으로 (카스티야 → 에스파냐, 잉글랜드 → 영국) */
  R.myOwnerName = function (y) {
    var S = R.S(), N = G.NATIONS && G.NATIONS[S.player.nation] || G.NATIONS.ES, out = N.owner[0][1];
    y = y == null ? S.date.y : y;
    N.owner.forEach(function (o) { if (y >= o[0]) out = o[1]; });
    return out;
  };
  /** 그 나라(도시 주인 이름)의 회사가 제독에게 제 나라 회사인가 (js/systems/company.js 입회금) */
  R.isMyCompany = function (coNation) {
    var S = R.S(), n = S.player.nation, N = R.myNation();
    if (N) return N.lands.indexOf(coNation) >= 0;
    return coNation === ({ PT: '포르투갈', ES: '카스티야' }[n] || n);
  };
  /** 포상을 내리는 제 나라의 조정 — 「포르투갈 왕실」·「조선 조정」 */
  R.myCrown = function () { var S = R.S(), N = G.NATIONS && G.NATIONS[S.player.nation]; return N ? N.crown : '포르투갈 왕실'; };
  /** 이베리아 두 왕실(포르투갈·에스파냐)의 땅인가 */
  R.iberOwner = function (own) { return own === '포르투갈' || own === '카스티야' || own === '아라곤' || own === '에스파냐'; };

  // ---------------------------------------------------------------- items
  R.hasItem = function (id) { return R.S().player.items.some(function (it) { return it.id === id; }); };
  // 보관함이나 동료에게 맡긴 발명품은 제외한다. 도감과 새 게임 준비 중에는 기본값으로 계산한다.
  R.inventionBonus = function (id, key) {
    var def = G.BALANCE.inventions[id], s = G.Game && G.Game.state;
    return def && s && s.player && s.player.items && R.hasItem(id) ? def[key] || 0 : 0;
  };
  /** 같은 항해 도구 역할을 하는 발견 증거품. 직접 발표해 보유한 유물만 쓸 수 있다.
      hasItem은 물건 자체를 주고받는 사건에서도 쓰므로 ID 비교 규칙을 그대로 둔다. */
  R.hasTool = function (role) {
    var s = R.S(), items = s && s.player && s.player.items || [];
    return items.some(function (it) {
      var d = G.ITEM[it.id];
      return (it.id === role || d && d.navTool === role) && !R.isProof(it);
    });
  };
  /** 배에 데리고 있는 고양이. 발견 기록·자택 보관함의 고양이는 제외한다. */
  R.ratGuard = function () {
    var ids = G.BALANCE.ratGuards;
    return R.S().player.items.filter(function (it) { return ids.indexOf(it.id) >= 0; })[0] || null;
  };
  R.itemQty = function (it) { return it && it.qty > 1 ? it.qty : 1; };
  R.itemCount = function (id) { return R.S().player.items.reduce(function (n, it) { return n + (it.id === id ? R.itemQty(it) : 0); }, 0); };
  /** 소지품 칸 수 */
  R.ITEM_MAX = 40;
  /** 아직 보고·발표하지 않은 발견의 증거로 쓰이는 물건인가 (해도·지도 증거품, 발견 유물) */
  R.isProof = function (it) { return !!(it && it.disc && !it.done && (it.evidence || (G.RELIC && G.RELIC[it.id]))); };
  /* 소지품 칸 (2026-10-19): 발견의 증거(발견 유물·해도·지도)는 칸을 차지하지 않는다 — 보고·발표하면(it.done, 그때 「활성화」) 여느 물건처럼 칸을 차지한다.
     칸이 넘치면 새 물건을 받지 못한다 → 자택 「보관함」(s.player.storage, 무제한)에 맡긴다 (js/city/misc.js HM.storage) */
  R.slotsUsed = function () { return R.S().player.items.filter(function (it) { return !R.isProof(it); }).length; };
  R.itemsFull = function (n) { return R.slotsUsed() + (n || 1) > R.ITEM_MAX; };
  R.storage = function () { var p = R.S().player; return p.storage || (p.storage = []); };
  /* 같은 물건은 한 칸 (2026-10-20): 따로 붙은 사정이 없는 물건(id·수량·남은 사용·산 곳만 가진 것)은 산 도시가 달라도 한 칸에 묶는다.
     예전엔 산 도시가 다르거나(시장) 사건으로 받으면(R.addItem) 따로 쌓여 「나침반」이 두 칸 보였다.
     산 곳은 it.buys = {도시 번호: 1개에 치른 값} — 그 도시 시장에는 치른 값보다 비싸게 되팔 수 없다 (옛 it.from·it.paid도 읽는다).
     발견 증거·유물(disc)·이름 붙은 물건(name·kind)·다른 사정(legacy·since·value …)이 붙은 물건은 따로 둔다. */
  var STACK_KEYS = { id: 1, qty: 1, n: 1, from: 1, paid: 1, buys: 1 };
  R.stackable = function (x) { return !!x && !!G.ITEM[x.id] && Object.keys(x).every(function (k) { return STACK_KEYS[k] || x[k] == null; }); };
  /** 산 곳과 1개에 치른 값 {도시: 값} */
  R.buysOf = function (x) {
    var b = {}; if (!x) return b;
    if (x.buys) for (var k in x.buys) b[k] = x.buys[k];
    if (x.from != null && x.paid != null && b[x.from] == null) b[x.from] = x.paid;
    return b;
  };
  /** 이 도시에서 산 적이 있으면 1개에 치른 값 (없으면 null) */
  R.paidAt = function (x, cityId) { var b = R.buysOf(x); return cityId != null && b[cityId] != null ? b[cityId] : null; };
  /** y를 x에 합친다 (같은 id). 산 곳은 모으고, 같은 도시면 더 싸게 치른 값을 남긴다(되팔 때 덜 남기도록) */
  function absorb(x, y) {
    var b = R.buysOf(x), by = R.buysOf(y);
    for (var k in by) b[k] = b[k] == null ? by[k] : Math.min(b[k], by[k]);
    x.qty = R.itemQty(x) + R.itemQty(y);
    delete x.from; delete x.paid;
    if (Object.keys(b).length) x.buys = b; else delete x.buys;
    if (x.n == null && y.n != null) x.n = y.n;
  }
  /** 소지품 목록에서 같은 물건 칸을 하나로 합친다 (옛 저장·보관함에서 꺼낸 것도) */
  R.mergeItemList = function (items) {
    if (!items || !items.length) return items;
    var seen = {};
    for (var i = 0; i < items.length; i++) {
      var x = items[i]; if (!R.stackable(x)) continue;
      var h = seen[x.id];
      if (h) { absorb(h, x); items.splice(i, 1); i--; } else seen[x.id] = x;
    }
    return items;
  };
  R.mergeItems = function () { var S = R.S(); if (S && S.player) R.mergeItemList(S.player.items); };
  /** 이 물건이 들어갈 기존 칸 (없으면 null) */
  R.stackFor = function (o) { if (!R.stackable(o)) return null; return R.S().player.items.filter(function (x) { return x !== o && x.id === o.id && R.stackable(x); })[0] || null; };
  function noteCollectedItem(id) { if (G.Achieve && G.Achieve.onItem) G.Achieve.onItem(id); }
  R.addItem = function (id, extra) {
    var S = R.S();
    var o = { id: id }; if (extra) for (var k in extra) o[k] = extra[k];
    var def = G.ITEM[id];
    var into = R.stackFor(o);
    if (into) { absorb(into, o); noteCollectedItem(id); return true; }   // 같은 물건이 있으면 그 칸에 (칸이 차도 받는다)
    if (!R.isProof(o) && R.slotsUsed() >= R.ITEM_MAX) return false;   // 발견 증거는 칸이 차도 챙긴다
    if (def && def.consumable) o.n = def.consumable;
    S.player.items.push(o); noteCollectedItem(id); return true;
  };
  /** 시장의 같은 일반 아이템은 한 칸에 묶는다. 발견 증거·유물처럼 개별 상태가 있는 물건에는 쓰지 않는다. */
  //   from·paid: 산 도시와 1개에 치른 값 — 산 도시가 다르면 따로 묶는다(같은 도시 시장에는 치른 값보다 비싸게 되팔 수 없다, js/city/misc.js)
  R.addMarketItems = function (id, qty, from, paid) {
    var S = R.S(), n = Math.max(1, Math.floor(qty || 1)), fk = from == null ? null : from;
    R.mergeItems();
    var it = S.player.items.filter(function (x) { return x.id === id && R.stackable(x); })[0];   // 산 도시가 달라도 한 칸 (산 곳은 it.buys)
    if (it) {
      var b = R.buysOf(it);
      if (fk != null && paid != null) {   // 같은 도시에서 또 샀으면 치른 값을 평균 (그 도시에서 산 수량은 따로 세지 않으므로 지금 칸의 수량으로 어림)
        b[fk] = b[fk] == null ? paid : Math.round((b[fk] * R.itemQty(it) + paid * n) / (R.itemQty(it) + n));
      }
      it.qty = R.itemQty(it) + n; delete it.from; delete it.paid;
      if (Object.keys(b).length) it.buys = b;
      noteCollectedItem(id); return true;
    }
    if (R.slotsUsed() >= R.ITEM_MAX) return false;
    var o = { id: id, qty: n }, def = G.ITEM[id]; if (def && def.consumable) o.n = def.consumable;
    if (fk != null) o.from = fk; if (paid != null) o.paid = paid;
    S.player.items.push(o); noteCollectedItem(id); return true;
  };
  R.removeItemObject = function (it) {
    var S = R.S(), i = S.player.items.indexOf(it); if (i < 0) return false;
    if (R.itemQty(it) > 1) it.qty = R.itemQty(it) - 1; else S.player.items.splice(i, 1);
    return true;
  };
  R.removeItem = function (id) { var S = R.S(); for (var i = 0; i < S.player.items.length; i++) if (S.player.items[i].id === id) return R.removeItemObject(S.player.items[i]); return false; };
  R.useCharge = function (id) {
    var S = R.S(); for (var i = 0; i < S.player.items.length; i++) { var it = S.player.items[i]; if (it.id === id) { it.n = (it.n || 1) - 1; if (it.n <= 0) { if (R.itemQty(it) > 1) { it.qty = R.itemQty(it) - 1; it.n = (G.ITEM[id] && G.ITEM[id].consumable) || 1; } else S.player.items.splice(i, 1); } return true; } }
    return false;
  };
  R.itemName = function (it) { if (it.name) return it.name; var d = G.ITEM[it.id]; return d ? d.name : it.id; };
  /** 동료의 소지품. 옛 저장에는 없으므로 읽을 때는 빈 목록으로 취급한다. */
  R.mateItems = function (m) { return m && Array.isArray(m.items) ? m.items : []; };
  R.decorKind = function (it) {
    var d = it && G.ITEM[it.id], kind = d && (d.cabinDecor || d.trophyKind);
    return kind === 'fossil' || kind === 'mount' ? kind : null;
  };
  R.affinityGift = function (it) { var d = it && G.ITEM[it.id]; return !!(d && (d.kind === 'gift' || d.kind === 'mgift') && d.gv > 0); };
  R.mateGiftValue = function (d) {
    var k = G.BALANCE.mateTalk, kind = d.kind;
    if (R.decorKind(d)) return k.decorAff;
    if (kind === 'gift' || kind === 'mgift') return d.gv || 0;
    var scale = kind === 'weapon' || kind === 'armor' ? k.gear : kind === 'tool' || kind === 'instrument' ? k.tool : null;
    if (!scale) return 0;
    return d.rare && !d.price ? scale.max : U.clamp(Math.round((d.price || 0) / scale.per), scale.min, scale.max);
  };
  // 수첩·대화·선실에서 공통으로 한 개를 넘긴 뒤에만 적용한다. 회수 후 다시 맡겨도 중복되지 않는다.
  function rewardMateGift(m, result) {
    var it = result.item, k = G.BALANCE.mateTalk, value = R.mateGiftValue(G.ITEM[it.id]);
    if (!value) return;
    if (R.decorKind(it)) {
      var seen = m.decorGifts || (m.decorGifts = {});
      if (seen[it.id]) return;
      seen[it.id] = true;
    }
    var before = m.loyal == null ? 70 : m.loyal;
    var gain = G.MATE[m.id].g === 'f' && R.heroFemale() ? k.femaleFriendLoyal : Math.max(k.giftLoyalMin, Math.round(value * k.giftLoyal));
    result.loyalGain = R.setLoyal(m, before + gain) - before;
    result.affGain = R.addMateAffinity(m, value + (result.consumed ? R.skill('craft') : 0));
  }
  /** 전시할 수 없는 증거품·청혼 반지·가족 사진과 제독이 착용한 마지막 한 벌은 남긴다. */
  R.canGiveMateItem = function (m, it) {
    var s = R.S(), d = it && G.ITEM[it.id], md = m && G.MATE[m.id], eq = s && s.player.equip || {};
    if (!s || !md || s.mates.indexOf(m) < 0 || !d || s.player.items.indexOf(it) < 0 || (R.isProof(it) && !R.decorKind(it)) || it.kind === 'evidence' || it.kind === 'clue' || d.ring || it.id === 'photo') return false;
    if (R.affinityGift(it) && (md.g === 'f' ? d.kind !== 'gift' : d.kind !== 'mgift')) return false;
    return !((d.kind === 'weapon' || d.kind === 'armor') && eq[d.kind] === it.id && R.itemCount(it.id) <= 1);
  };
  /** 한 개만 넘긴다. 산 곳·이름·남은 사용 횟수 등 개별 상태를 그대로 보존한다. */
  R.giveMateItem = function (m, it) {
    if (!R.canGiveMateItem(m, it)) return null;
    var one = U.clone(it), consumed = R.affinityGift(it); one.qty = 1;
    if (!R.removeItemObject(it)) return null;
    if (!consumed) {
      if (!Array.isArray(m.items)) m.items = [];
      if (R.decorKind(it)) m.items.unshift(one); else m.items.push(one);
      R.mergeItemList(m.items);
      if (R.decorKind(it)) R.decorLedgerSync(m);
    }
    var result = { item: one, consumed: consumed, loyalGain: 0, affGain: 0 };
    rewardMateGift(m, result);
    return result;
  };
  R.reclaimDecor = function (m, it) {
    var held = R.mateItems(m), i = held.indexOf(it);
    if (i < 0 || R.S().mates.indexOf(m) < 0 || !R.decorKind(it)) return false;
    var one = U.clone(it); one.qty = 1;
    if (!R.addItem(one.id, one)) return false;
    if (R.itemQty(it) > 1) it.qty = R.itemQty(it) - 1; else held.splice(i, 1);
    R.decorLedgerSync(m);
    return true;
  };
  /* 선실 장식(화석·박제)은 부하가 함대를 떠나면 제독에게 돌아온다 (2026-12-13).
     부하가 빠지는 길은 해고·이탈·사건·회사 함대 파견 등 여럿이라, 주요 길에서는 R.decorReturn을 부르고
     나머지는 날마다 R.decorSweep이 장부(s.decorLedger: 부하 id → 맡긴 장식의 사본)로 찾아 돌려준다. */
  function decorOwned(it) {
    var s = R.S(), same = function (x) { return x && x.id === it.id && (x.disc || null) === (it.disc || null); };
    return s.player.items.some(same) || R.storage().some(same) || (s.mates || []).some(function (m) { return R.mateItems(m).some(same); });
  }
  function decorGive(list, name, quiet) {
    var s = R.S(), back = [];
    list.forEach(function (it) {
      var one = U.clone(it), id = one.id; delete one.id;
      if (!R.addItem(id, one)) R.storage().push(U.clone(it));
      back.push(R.itemName(it));
    });
    if (!back.length) return back;
    var what = back.map(function (n) { return '「' + n + '」'; }).join(', ');
    G.State.log((name || '부하') + U.j(name || '부하', '이/가').slice((name || '부하').length) + ' 함대를 떠나며 맡아 두었던 ' + what + U.j(back[back.length - 1], '을/를').slice(back[back.length - 1].length) + ' 돌려주었다.');
    if (!quiet && G.UI && G.UI.toast) G.UI.toast(what + ' — 떠난 ' + (name || '부하') + '에게서 돌려받음', 'chest', 4500);
    return back;
  }
  R.decorLedgerSync = function (m) {
    var s = R.S(); if (!s || !m) return;
    var L = s.decorLedger || (s.decorLedger = {}), held = R.mateItems(m).filter(R.decorKind);
    if (held.length) L[m.id] = held.map(U.clone); else delete L[m.id];
  };
  /** 함대를 떠나는 부하가 지닌 화석·박제를 제독에게 돌려준다 (함대에서 빼기 전에 부른다). quiet: 알림 없이 */
  R.decorReturn = function (m, quiet) {
    var s = R.S(); if (!s || !m || !Array.isArray(m.items)) return [];
    var out = [];
    for (var i = m.items.length - 1; i >= 0; i--) if (R.decorKind(m.items[i])) out.unshift(m.items.splice(i, 1)[0]);
    if (s.decorLedger) delete s.decorLedger[m.id];
    var md = G.MATE[m.id];
    return decorGive(out, md && md.name, quiet);
  };
  /** 날마다: 장부에 있는데 함대에 없는 부하의 장식을 돌려받고, 함대에 있는 부하의 장부를 새로 적는다 */
  R.decorSweep = function () {
    var s = R.S(); if (!s || !s.mates || !s.player) return;
    var L = s.decorLedger || (s.decorLedger = {}), here = {};
    s.mates.forEach(function (m) { here[m.id] = m; });
    // 다시 돌아온 부하가 이미 돌려받은 증거품을 또 지니고 있으면 뺀다 (회사 함대·재등용으로 사본이 남은 경우)
    s.mates.forEach(function (m) {
      if (!Array.isArray(m.items) || L[m.id]) return;
      var p = s.player.items, st = R.storage();
      m.items = m.items.filter(function (it) {
        if (!R.decorKind(it) || !it.disc) return true;
        return !(p.some(function (x) { return x.id === it.id && x.disc === it.disc; }) || st.some(function (x) { return x.id === it.id && x.disc === it.disc; }));
      });
    });
    Object.keys(L).forEach(function (id) {
      if (here[id]) return;
      var gone = s.mateDismiss && s.mateDismiss[id] && s.mateDismiss[id].kept;
      if (gone && Array.isArray(gone.items)) gone.items = gone.items.filter(function (it) { return !R.decorKind(it); });
      var md = G.MATE[id];
      decorGive((L[id] || []).filter(function (it) { return !decorOwned(it); }), md && md.name);
      delete L[id];
    });
    s.mates.forEach(R.decorLedgerSync);
  };
  R.atk = function () { var S = R.S(); var w = S.player.equip.weapon && G.ITEM[S.player.equip.weapon]; return (w ? w.atk : 2); };
  R.def = function () { var S = R.S(); var a = S.player.equip.armor && G.ITEM[S.player.equip.armor]; return (a ? a.def : 0); };

  // ---------------------------------------------------------------- 물건이 주는 능력치 (2026-11-02 베타 피드백)
  /* 책 → 지력(값이 높고 귀한 책일수록), 악기·장신구·놀이 도구 → 매력. 같은 능력치는 지닌 물건 가운데 가장 높은 하나만 오른다.
     본래 능력치(player.st · G.MATE[id].st)는 건드리지 않고 읽을 때 더한다 — 물건을 넘기거나 팔면 바로 돌아가고, 옛 저장도 그대로 맞는다.
     값은 G.BALANCE.itemStats. 화면에는 「67(+7)」(본래 60 + 물건 7)로 보인다. */
  var itemStatMemo = {}, wordRe = {};
  function IS() { return (G.BALANCE && G.BALANCE.itemStats) || {}; }
  function words(list) { var key = (list || []).join('|'); if (!wordRe[key]) wordRe[key] = key ? new RegExp(key.replace(/[.*+?^${}()[\]\\]/g, '\\$&')) : /$^/; return wordRe[key]; }
  /** 물건 하나가 주는 능력치 {k: 'int'|'cha', v} 또는 null */
  R.itemStatOf = function (id) {
    if (id && typeof id === 'object') id = id.id;
    if (Object.prototype.hasOwnProperty.call(itemStatMemo, id)) return itemStatMemo[id];
    var d = G.ITEM && G.ITEM[id], K = IS(); if (!d) return null;
    // 전용 보상에 적힌 능력치는 일반 장신구의 가격별 상한보다 우선한다. 실제 능력치의 전체 상한은 유지한다.
    var bonus = d.statBonus;
    if (bonus && (bonus.k === 'int' || bonus.k === 'cha') && typeof bonus.v === 'number' && isFinite(bonus.v) && bonus.v > 0) {
      return (itemStatMemo[id] = { k: bonus.k, v: bonus.v });
    }
    var k = d.kind, nm = d.name || '', what = null;
    if (k === 'book') what = 'int';
    else if (k === 'instrument') what = 'cha';
    else if (k === 'mgift') what = (K.toyIds || []).indexOf(id) >= 0 ? 'cha' : null;
    else if (k === 'weapon' || k === 'armor' || k === 'animal' || k === 'fig') what = null;
    else if (words(K.bookWords).test(nm)) what = 'int';
    else if (words(K.jewelWords).test(nm) || (k !== 'treasure' && words(K.toyWords).test(nm))) what = 'cha';   // 보물의 「인형」은 장난감이 아니다 (우샤브티 등)
    var out = null;
    if (what) {
      var book = what === 'int', v;
      if (!(d.price > 0)) v = book ? (K.bookNoPrice || 5) : (K.chaNoPrice || 3);
      else { v = book ? (K.bookBase || 2) : (K.chaBase || 1); ((book ? K.bookSteps : K.chaSteps) || []).forEach(function (p) { if (d.price >= p) v++; }); }
      if (book && (K.greatBooks || []).indexOf(id) >= 0) v += K.greatBonus || 0;
      v = Math.min(book ? (K.bookMax || 10) : (K.chaMax || 6), v);
      if (v > 0) out = { k: what, v: v };
    }
    return (itemStatMemo[id] = out);
  };
  /** 물건 하나의 능력치 한 줄: 「지력 +5」 (없으면 '') */
  // 피해 원인과 관계없이 제독 건강(일기토도 같은 값을 사용)을 즉시 회복한다.
  R.useMedicine = function (id) {
    var d = G.ITEM[id], s = R.S();
    if (!d || d.kind !== 'medicine' || !R.itemCount(id) || s.player.hp >= 100) return 0;
    var before = s.player.hp;
    if (!R.useCharge(id)) return 0;
    s.player.hp = Math.min(100, before + d.heal);
    if (G.State) G.State.log(d.name + ' 사용 — 건강 ' + before + ' → ' + s.player.hp + '.');
    return s.player.hp - before;
  };
  /** 물건 하나의 능력치 한 줄: 「지력 +5」 (없으면 '') */
  R.itemStatText = function (id) { var o = R.itemStatOf(id), n = o && (G.STATS || []).filter(function (s) { return s.id === o.k; })[0]; return o ? (n ? n.name : o.k) + ' +' + o.v : ''; };
  /** 물건 목록이 주는 능력치 — 능력치마다 가장 높은 하나만: { b: {str,int,mar,cha}, src: {int: 물건 id, …} } */
  R.itemStatBonus = function (items) {
    var b = { str: 0, int: 0, mar: 0, cha: 0 }, src = {};
    (items || []).forEach(function (it) { var o = it && R.itemStatOf(it.id); if (o && o.v > (b[o.k] || 0)) { b[o.k] = o.v; src[o.k] = it.id; } });
    return { b: b, src: src };
  };
  function capped(base, v) { return base == null ? 0 : Math.max(0, Math.min(v || 0, (IS().cap || 100) - base)); }
  /** 제독의 소지품이 이 능력치에 더하는 값 */
  R.statBonus = function (k) { var S = R.S(); if (!S || !S.player || !S.player.st) return 0; return capped(S.player.st[k], R.itemStatBonus(S.player.items).b[k]); };
  /** 능력치를 이 물건이 올렸는지: 물건 이름 (없으면 '') */
  R.statSource = function (k, items) { var S = R.S(), id = R.itemStatBonus(items || (S && S.player.items)).src[k]; return id ? R.itemName({ id: id }) : ''; };
  /** 「67(+7)」 — 본래 값과 물건이 더한 값 */
  R.statText = function (base, bonus) { if (base == null) return '—'; return bonus > 0 ? (base + bonus) + '(+' + bonus + ')' : String(base); };
  /** 동료의 능력치 [체력, 지력, 무력, 매력] — base 본래 값, bonus 그 동료가 지닌 물건이 더한 값, st 둘을 더한 값 */
  R.mateStats = function (m) {
    var d = m && G.MATE[m.id], base = ((d && d.st) || []).slice(0, 4), bo = R.itemStatBonus(R.mateItems(m)).b;
    if (m && G.Cabins && R.mateItems(m).some(R.decorKind)) {
      var active = G.Cabins.display(m, G.Cabins.roomOf(m)), stat = G.BALANCE.cabins.decoration.stat;
      if (active.fossil) bo.int += stat;
      if (active.mount) bo.mar += stat;
    }
    var bonus = ['str', 'int', 'mar', 'cha'].map(function (k, i) { return capped(base[i], bo[k]); });
    return { base: base, bonus: bonus, st: base.map(function (v, i) { return v == null ? v : v + bonus[i]; }) };
  };
  /** 동료가 지닌 무기(공격이 가장 높은 것)·갑옷(방어가 가장 높은 것)과 결투·백병전에 더하는 값 */
  /** 제 임자를 만난 무기의 배수 — 그 동료가 그 무기를 지녔을 때 (G.BALANCE.itemStats.ownerWeapon: 관우의 청룡언월도 ×3 — 2026-12-15 사용자 요청). 아니면 1 */
  R.ownerWeaponK = function (m, id) { var t = IS().ownerWeapon, o = t && m && t[m.id]; return (o && o[id]) || 1; };
  /** 이 동료가 이 무기를 들었을 때의 공격 (임자 배수까지) */
  R.mateWeaponAtk = function (m, d) { return d ? (d.atk || 0) * R.ownerWeaponK(m, d.id) : 0; };
  R.mateGear = function (m) {
    var K = IS(), w = null, wa = 0, a = null;
    R.mateItems(m).forEach(function (it) {
      var d = G.ITEM[it.id]; if (!d) return;
      if (d.kind === 'weapon') { var v = R.mateWeaponAtk(m, d); if (v > wa) { w = d; wa = v; } }   // 임자 배수까지 쳐서 가장 센 무기를 든다
      if (d.kind === 'armor' && (d.def || 0) > (a ? a.def || 0 : 0)) a = d;
    });
    return { weapon: w, armor: a, ownerK: w ? R.ownerWeaponK(m, w.id) : 1, atk: w ? Math.round(wa * (K.mateWeapon == null ? 1 : K.mateWeapon)) : 0, def: a ? Math.round((a.def || 0) * (K.mateArmor == null ? 1 : K.mateArmor)) : 0 };
  };

  // ---------------------------------------------------------------- ships & fleet
  /** 새 배. wood: 목재 id (G.TIMBER) — 내구력과 속도가 목재에 따라 달라진다 */
  R.newShip = function (typeId, name, wood) {
    var t = G.SHIP[typeId], w = wood && G.TIMBER[wood];
    var hp = Math.max(1, Math.round(t.hp * (w ? w.hp : 1)));
    return {
      uid: 's' + Math.floor(U.rand() * 1e9).toString(36), type: typeId, name: name || U.pick(G.SHIP_NAMES),
      hp: hp, maxHp: hp, cap: t.cap, sails: t.sails.slice(), maxMast: t.maxMast, spdMod: w ? w.spd : 0, wood: w ? wood : null,
      crewMin: t.crew[0], crewMax: t.crew[1], ports: Math.min(t.ports, Math.max(4, Math.round(t.ports * 0.5))),
      guns: { type: 'saker', n: Math.min(4, t.ports) }, fig: null, loan: null
    };
  };
  R.gunLoad = function (s) { return s.guns.n * (G.CANNON[s.guns.type] ? G.CANNON[s.guns.type].load : 1); };
  R.navalGunRange = function (gun) {
    var cfg = G.BALANCE.navalGunnery;
    return cfg.rangeBase + gun.range * cfg.rangeStep;
  };
  R.shipCargoCap = function (s, store) {
    if (store == null) store = G.Cabins && G.Cabins.storeBonus ? G.Cabins.storeBonus(s) : 0;
    return Math.max(0, Math.floor(s.cap + store - R.gunLoad(s)));   // 창고는 짐칸(부피)을 늘린다. 무게 한도는 s.cap.
  };
  R.fleetCap = function () { return U.sum(R.S().fleet.ships, R.shipCargoCap); };
  /* 교역품의 산 곳: cg.lots = { 도시ID: { q, cost } } — 'x'는 산 곳 모름(나포·노획·만든 것·옛 저장)
     짐은 여러 곳에서 줄어들므로(폭풍·해적·보급·의뢰·상함…) 볼 때마다 cg.q에 맞춘다: 모자라면 'x'에 더하고, 남으면 고르게 덜어 낸다.
     같은 도시에서 산 몫은 그 도시에서 산 값보다 비싸게 팔 수 없다 (js/city/trade.js — 깎아 사서 그 자리에서 되팔아 남기던 것을 막는다) */
  R.cargoLots = function (cg) {
    if (!cg) return {};
    if (!cg.lots) { cg.lots = {}; if (cg.q > 0) cg.lots[cg.from != null ? cg.from : 'x'] = { q: cg.q, cost: cg.cost || 0 }; return cg.lots; }
    var L = cg.lots, ks = Object.keys(L), sum = 0, k;
    ks.forEach(function (k) { sum += L[k].q; });
    if (sum < cg.q) { var x = L.x || (L.x = { q: 0, cost: cg.cost || 0 }); x.q += cg.q - sum; }
    else if (sum > cg.q) {
      var over = sum - cg.q;
      ks.forEach(function (k) { var t = Math.min(L[k].q, Math.floor(L[k].q * over / sum)); L[k].q -= t; over -= t; });
      while (over > 0) { var big = null; for (k in L) if (L[k].q > 0 && (!big || L[k].q > L[big].q)) big = k; if (!big) break; L[big].q--; over--; }
    }
    for (k in L) if (!(L[k].q > 0)) delete L[k];
    return L;
  };
  /** 새로 산 몫을 얹는다 — cg.q를 늘리기 전에 부른다 */
  R.addCargoLot = function (cg, cityId, q, cost) {
    var L = R.cargoLots(cg), o = L[cityId];
    if (o) { o.cost = Math.round((o.cost * o.q + cost * q) / (o.q + q)); o.q += q; } else L[cityId] = { q: q, cost: cost };
  };
  /** 매각 시세와 원가를 같은 순서로 센다. 다른 곳에서 산 큰 몫부터, 같으면 장부 순서대로. */
  R.cargoAwayKeys = function (lots, ownKey) {
    return Object.keys(lots).filter(function (k) { return k !== String(ownKey) && lots[k].q > 0; })
      .sort(function (a, b) { return lots[b].q - lots[a].q; });
  };
  /** 판 몫을 덜어 낸다 (cg.q를 줄이기 전에): 다른 곳에서 산 몫 qOther(큰 몫부터) + 이 도시에서 산 몫 qOwn — 덜어 낸 몫의 산 값 합을 돌려준다 */
  R.takeCargoLots = function (cg, ownKey, qOther, qOwn) {
    var L = R.cargoLots(cg), cost = 0, k;
    var away = R.cargoAwayKeys(L, ownKey);
    for (var i = 0; i < away.length && qOther > 0; i++) {
      var lot = L[away[i]], t = Math.min(qOther, lot.q);
      lot.q -= t; qOther -= t; cost += t * lot.cost;
    }
    var own = L[ownKey]; if (own && qOwn > 0) { var t2 = Math.min(qOwn, own.q); own.q -= t2; cost += t2 * own.cost; qOwn -= t2; }
    if (qOwn > 0 || qOther > 0) cost += (qOwn + qOther) * (cg.cost || 0);
    for (k in L) if (!(L[k].q > 0)) delete L[k];
    var n = 0, c2 = 0; for (k in L) { n += L[k].q; c2 += L[k].q * L[k].cost; } if (n) cg.cost = Math.round(c2 / n);   // 남은 짐의 산 값(평균)
    return cost;
  };
  /** 산 곳 글: 「리스본 20 · 세비야 10 · 산 곳 모름 5」 (한 곳뿐이면 「리스본」) */
  R.cargoFromText = function (cg) {
    var L = R.cargoLots(cg), ks = Object.keys(L).sort(function (a, b) { return L[b].q - L[a].q; });
    function nm(k) { return k === 'x' ? (cg.prize ? '나포·노획' : cg.made ? '만든 것' : '산 곳 모름') : G.CITY_DATA[k] ? G.CITY_DATA[k].name : '?'; }
    if (ks.length === 1) return nm(ks[0]);
    return ks.map(function (k) { return nm(k) + ' ' + L[k].q; }).join(' · ');
  };
  R.cargoQty = function () { var c = R.S().fleet.cargo, n = 0; for (var k in c) n += c[k].q; return n; };
  R.used = function () { var f = R.S().fleet; return R.cargoQty() + Math.ceil(f.food) + Math.ceil(f.water) + Math.ceil(f.mat || 0) + (G.Quest ? G.Quest.load() : 0); };
  // 해적선 한 척과 육상전 한 몫에 같은 물건 추첨표를 쓴다.
  R.prizeItems = function (rolls) {
    var s = R.S(), out = [];
    var pool = G.ITEMS.filter(function (it) { return !it.rare && it.price > 0 && (it.kind === 'gift' || it.kind === 'weapon' || it.kind === 'armor' || it.kind === 'tool') && (!it.from || s.date.y >= it.from); });
    for (var roll = 0; roll < rolls; roll++) {
      if (!U.chance(0.45) || !pool.length) continue;
      var w = pool.map(function (it) { return (it.kind === 'gift' ? 3 : it.kind === 'weapon' ? 1.6 : 1) * 1000 / Math.max(200, it.price); });
      var tot = U.sum(w), r = U.rand() * tot, it = pool[0];
      for (var i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) { it = pool[i]; break; } }
      var kept = R.addItem(it.id);   // 칸이 차면 못 챙긴다 — 같은 물건이 있으면 그 칸에 (2026-10-20)
      out.push({ id: it.id, name: it.name, kept: kept });
    }
    return out;
  };
  /** 이 바다 가까운 항구들의 교역품 (상선이 싣고 다닐 만한 것) */
  R.prizeGoods = function () {
    var l = R.S().loc, out = [];
    G.CITY_DATA.filter(function (c) { return c && c.port && c.goods && c.goods.length && R.cityExists(c); })
      .map(function (c) { return { c: c, d: G.Geo.dist(l.lon, l.lat, c.lon, c.lat) }; })
      .sort(function (a, b) { return a.d - b.d; }).slice(0, 4)
      .forEach(function (x) { R.cityGoods(x.c).forEach(function (id) { if (G.GOOD[id] && out.indexOf(id) < 0 && !(G.Slave && G.Slave.is(id))) out.push(id); }); });
    if (!out.length) out = G.GOODS.filter(function (g) { return !g.nw && !g.plant && !(G.Slave && G.Slave.is(g.id)); }).map(function (g) { return g.id; });
    return out;
  };
  /** 남는 짐칸 (부피만) */
  R.freeVol = function () { return R.fleetCap() - R.used(); };
  /** 남는 짐칸 — 부피와 무게(무게 1 기준) 가운데 먼저 걸리는 쪽 (js/systems/cargo.js) */
  R.free = function () { var v = R.freeVol(); return G.Cargo ? Math.min(v, Math.floor(G.Cargo.wfree())) : v; };
  /** 식량·물·자재에 쓸 수 있는 칸 (교역품을 뺀 부피·무게) */
  R.supplyRoom = function () { return G.Cargo ? G.Cargo.supplyRoom() : R.fleetCap() - R.cargoQty() - (G.Quest ? G.Quest.load() : 0); };
  R.crewMin = function () { return U.sum(R.S().fleet.ships, function (s) { return s.crewMin; }); };
  R.crewMax = function () { return U.sum(R.S().fleet.ships, function (s) { return s.crewMax; }); };
  R.maxKinds = function () { return 3 + R.S().fleet.ships.length * 2; };
  // 보급 선수상의 덕은 항해일수 표시와 실제 식량·물 소모에 똑같이 적용한다.
  R.supplyUseK = function (fleet) { var cap = (G.BALANCE || {}).figSupplyCap || 0; return 1 - Math.min(cap, Math.max(0, R.fleetBonus('supply', fleet))); };
  R.dailyUse = function (crew, fleet) { var k = (G.BALANCE && G.BALANCE.ration) || 0.025, cb = G.SkillCombos ? G.SkillCombos.factor('supplyUse') : 1; return Math.max(0.4, (crew == null ? R.S().fleet.crew : crew) * k * cb * R.supplyUseK(fleet) * (G.Hell ? G.Hell.k('ration') : 1)); };
  /** 교역품 가운데 먹고 마실 수 있는 것: 식량이 떨어지면 곡식·어육·고기·유제품을, 물이 떨어지면 맥주·포도주를 먹고 마신다
      (상하기 쉬운 것부터). 1통 = 식량·물 1통 */
  R.PROVISION = { food: ['fish', 'beef', 'dairy', 'potato', 'maize', 'wheat', 'rice', 'beans'], water: ['beer', 'wine'] };
  R.provisionCargo = function (kind) { var c = R.S().fleet.cargo; return U.sum(R.PROVISION[kind], function (id) { return c[id] ? c[id].q : 0; }); };
  /** 교역품에서 need통까지 덜어 먹는다 — 덜어 낸 양을 돌려준다 */
  R.eatCargo = function (kind, need) {
    var c = R.S().fleet.cargo, got = 0;
    R.PROVISION[kind].forEach(function (id) {
      if (got >= need || !c[id]) return;
      var take = Math.min(c[id].q, Math.ceil(need - got));
      c[id].q -= take; got += take; if (c[id].q <= 0) delete c[id];
    });
    return got;
  };
  R.daysOfFood = function () { var f = R.S().fleet; return f.crew > 0 ? Math.floor((f.food + R.provisionCargo('food')) / R.dailyUse() + 1e-6) : 999; };
  R.daysOfWater = function () { var f = R.S().fleet; return f.crew > 0 ? Math.floor((f.water + R.provisionCargo('water')) / R.dailyUse() + 1e-6) : 999; };
  /** 0.306~0.309에 오른 값으로 산 배: 지금 배값과의 차액을 한 번 돌려준다 (옛 저장을 불러올 때 — js/core/state.js).
      함대·도크의 배만. 돌려준 금액(없으면 0)을 낸다. */
  R.refundShipOverprice = function (S) {
    if (!S || !S.player || (S.flags && S.flags.shipRefund0310)) return 0;
    var total = 0, n = 0, ships = ((S.fleet && S.fleet.ships) || []).slice();
    Object.keys(S.moored || {}).forEach(function (k) { ships = ships.concat(S.moored[k] || []); });
    ships.forEach(function (sh) {
      var t = sh && G.SHIP[sh.type]; if (!t || sh.paidPrice == null || sh.paidPrice <= t.price) return;
      total += Math.round(sh.paidPrice - t.price); n++; sh.paidPrice = t.price;
    });
    S.flags = S.flags || {}; S.flags.shipRefund0310 = total || -1;
    if (total > 0) {
      S.player.gold += total;
      var text = '조선소 조합이 배값을 예전대로 되돌리고, 그동안 비싸게 산 배 ' + n + '척의 차액 금화 ' + U.num(total) + '닢을 돌려주었다.';
      if (Array.isArray(S.log) && S.date) S.log.push({ d: U.dateNum(S.date), t: text, g: G.Journal && G.Journal.grade ? G.Journal.grade(text) : 'D' });
      S.pendingNotice = (S.pendingNotice || []).concat([text]);
    }
    return total;
  };
  R.shipValue = function (s) {
    var t = G.SHIP[s.type], S = R.S(), here = S && S.loc && S.loc.city != null ? G.CITY_DATA[S.loc.city] : null, lv = here ? R.priceLevel(here, 'ship') : 1;   // 물가: 지금 항구의 배값
    var basis = s.paidPrice != null ? Math.min(t.price * lv, s.paidPrice) : (t.basePrice || t.price) * lv; var v = basis * 0.55 * (0.4 + 0.6 * s.hp / s.maxHp) * (0.7 + 0.3 * s.maxHp / t.hp);
    v += s.guns.n * (G.CANNON[s.guns.type] ? G.CANNON[s.guns.type].price * lv : 0) * 0.3;
    v += (s.rigPaid || 0) * 0.4;                         // 삭구 개량에 들인 돈의 일부
    return Math.floor(v);
  };
  R.figure = function (s) { return s.fig ? G.FIGUREHEAD[s.fig] : null; };
  /** 선수상의 덕: 함대에서 가장 센 것 하나는 그대로, 나머지 배의 것은 G.BALANCE.figRest만큼만 더한다 (여러 척에 같은 상을 달아도 한없이 쌓이지 않게) */
  R.fleetBonus = function (key, fleet, ship, figures) {
    var s = R.S(), f = fleet || (s && s.fleet), vs = [], k = (G.BALANCE && G.BALANCE.figRest != null) ? G.BALANCE.figRest : 1;
    if (!f || !f.ships) return 0;
    f.ships.forEach(function (s, i) { var fig = figures ? figures[i] : R.figure(s); if (fig && fig[key]) vs.push(fig[key]); });
    vs.sort(function (a, b) { return b - a; });
    var sum = vs.reduce(function (sum, x, i) { return sum + (i ? x * k : x); }, 0);
    if (sum > 0 && s && f === s.fleet && G.Cabins && G.Cabins.figBuff) sum *= G.Cabins.figBuff(ship);   // 밴드의 선수상 배율은 플레이어 함대에만 적용한다
    return sum;
  };

  /** sail efficiency for relative wind angle a (0 = wind from astern, PI = head wind) */
  function sailEff(kind, a) {
    var d = a * 180 / Math.PI;
    if (kind === 'sq') {                        // 사각돛: 꺾은선 G.BALANCE.upwind.sq
      var pts = (G.BALANCE && G.BALANCE.upwind && G.BALANCE.upwind.sq) || [[0, 1], [60, 0.9], [110, 0.62], [140, 0.11], [180, 0.11]];
      for (var i = 1; i < pts.length; i++) if (d <= pts[i][0]) { var p0 = pts[i - 1], p1 = pts[i]; return p0[1] + (p1[1] - p0[1]) * (d - p0[0]) / Math.max(1e-6, p1[0] - p0[0]); }
      return pts[pts.length - 1][1];
    }
    if (kind === 'bat') {                       // 대나무 살 돛: 순풍에도 무난하고 맞바람에도 버틴다
      if (d < 45) return 0.84 + d * 0.0015;
      if (d < 110) return 0.9 + Math.sin((d - 45) / 65 * Math.PI) * 0.06;
      if (d < 145) return 0.9 - (d - 110) * 0.0145;
      if (d < 165) return 0.39 - (d - 145) * 0.0135;
      return 0.1;
    }
    if (d < 45) return 0.72 + d * 0.004;
    if (d < 110) return 0.9 + Math.sin((d - 45) / 65 * Math.PI) * 0.1;
    if (d < 140) return 0.9 - (d - 110) * 0.017;
    if (d < 160) return 0.39 - (d - 140) * 0.014;
    return 0.1;
  }
  R.sailEff = sailEff;
  /** 돛 구성의 평균 효율 (rel: 바람과 이루는 각, rad) */
  function sailThrust(sails, rel) { var th = 0; sails.forEach(function (k) { th += sailEff(k, rel); }); return th / Math.max(1, sails.length); }
  R.sailThrust = sailThrust;
  /** 삭구 개량 단계(0~3)가 이 각에서 돛 힘에 곱하는 값 — 사각돛이 많을수록 온전히 (G.BALANCE.rigging) */
  R.rigK = function (sails, lvl, rel) {
    if (!lvl) return 1;
    var T = (G.BALANCE && G.BALANCE.rigging) || [], d = rel * 180 / Math.PI, up = 0, beam = 0;
    for (var i = 0; i < Math.min(lvl, T.length); i++) { up += T[i].up || 0; beam += T[i].beam || 0; }
    var sqf = sails.length ? sails.filter(function (k) { return k === 'sq'; }).length / sails.length : 0, f = 0.5 + 0.5 * sqf;
    return 1 + f * (up * U.smooth(80, 115, d) + (d >= 45 && d <= 150 ? beam : 0));
  };
  /** 지그재그로 거슬러 오를 때 다리 속력 가운데 목적 방향으로 남는 몫: 항해술이 높을수록 손실이 적다 (G.BALANCE.upwind.tack) */
  R.tackK = function () {
    var T = (G.BALANCE && G.BALANCE.upwind && G.BALANCE.upwind.tack) || { base: 0.92, perNav: 0.02, max: 0.98 };
    return Math.min(T.max, T.base + R.skill('nav') * T.perNav);
  };
  /** 배 종류(와 삭구 단계)의 맞바람 성능: 정면 맞바람을 지그재그로 거슬러 오르는 속력(바람 세기 1, 손실 0.92 기준)과 가장 잘 나갈 때의 속력. 노는 바람과 상관없이 */
  R.typeUpwind = function (id, lvl) {
    var t = G.SHIP[id]; if (!t) return null;
    var best = 0, up = 0, beam = 0;
    for (var a = 0; a <= 90; a += 15) { var r0 = a * Math.PI / 180; best = Math.max(best, t.spd * sailThrust(t.sails, r0) * R.rigK(t.sails, lvl, r0)); }
    for (var th = 25; th <= 75; th += 10) {
      var rad = th * Math.PI / 180, rel = Math.PI - rad;
      up = Math.max(up, t.spd * sailThrust(t.sails, rel) * R.rigK(t.sails, lvl, rel) * Math.cos(rad) * 0.92);
    }
    var row = (t.oar || 0) * ((G.BALANCE && G.BALANCE.oarK) || 1);
    return { up: Math.max(up, row), best: Math.max(best, row), row: row > up };
  };
  /** 맞바람 성능 한 낱말: 강함 · 보통 · 약함 */
  R.upwindWord = function (u) { return !u ? '' : u.up >= 0.45 ? '강함' : u.up >= 0.32 ? '보통' : '약함'; };
  // 깃발 등급은 개조한 배에만 적용한다. 돛과 노 중 더 빠른 쪽을 정한 뒤 한 번 곱한다.
  R.flagSpeedK = function (s) { return s && s.sailDesign && G.SailDesign ? G.SailDesign.speedK(s.sailDesign) : 1; };
  /** ship speed in degrees/day for heading ang (radians, 0=east ccw) and wind {dir (toward, radians), spd 0..1, calm}
      env: {off: 해안에서 떨어진 거리(°), mon: 계절풍 바다} — 없으면 지금 함대가 있는 바다 */
  R.shipSpeed = function (s, ang, wind, env) {
    var t = G.SHIP[s.type];
    var rel = Math.abs(U.angDiff(ang, wind.dir)); // 0 when sailing downwind
    var thrust = 0;
    s.sails.forEach(function (k) { thrust += sailEff(k, rel); });
    thrust /= Math.max(1, t.sails.length);
    if (s.rig) thrust *= R.rigK(s.sails, s.rig, rel);   // 삭구 개량 (조선소)
    var base = t.spd * (1 + s.spdMod) * (1 + Math.max(R.figure(s) && R.figure(s).spd || 0, G.FigFx ? G.FigFx.wakeSpd() : 0) * (G.Cabins && G.Cabins.figBuff ? G.Cabins.figBuff(s) : 1));   // 전설 「끌어 주는 꼬리」는 함대 모든 배에 (js/systems/figfx.js)
    var w = 0.35 + 0.8 * wind.spd;
    var hpF = 0.6 + 0.4 * s.hp / s.maxHp;
    var v = base * thrust * w * hpF * (wind.calm ? 0.25 : 1);
    s._row = false;
    if (t.oar) { var ov = t.oar * ((G.BALANCE && G.BALANCE.oarK) || 1) * (1 + s.spdMod) * hpF; if (ov > v) { v = ov; s._row = true; } }   // 노: 바람과 상관없이
    env = env === undefined ? (G.Ships && G.Ships.env()) : env;
    if (env) {
      var tr = t.traits;
      if (env.off > G.Ships.OPEN && tr.indexOf('coast') >= 0) v *= 0.8;       // 연안선은 먼 바다에서 느리다
      if (env.off < G.Ships.NEAR && tr.indexOf('shallow') >= 0) v *= 1.08;    // 얕은 배는 뭍 가까이에서 빠르다
      if (env.mon && tr.indexOf('monsoon') >= 0) v *= 1.12;                   // 계절풍 항해
    }
    return Math.max(0.12, v) * G.BALANCE.sailingSpeedK * R.flagSpeedK(s);
  };
  // ---------------------------------------------------------------- 선장: 배마다 지휘하는 사람
  /** 이 배의 선장: 기함은 제독('admiral'), 다른 배는 선장으로 임명한 동료(상태 객체), 없으면 null(갑판장이 몬다) */
  R.captain = function (sh) {
    var S = R.S(); if (!sh) return null;
    if (S.fleet.ships[0] === sh || sh.admiral) return 'admiral';   // admiral: 큰 해전에서 제독이 직접 모는 빌린 배의 기함 (js/scenes/battle.js npc.myFleet)
    for (var i = 0; i < S.mates.length; i++) { var m = S.mates[i]; if (m.role === 'captain' && m.ship === sh.uid) return m; }
    return null;
  };
  R.mateSkill = function (m, id) {
    if (R.mateHidden && R.mateHidden(m)) return 0;      // 본국 항구에서 숨어 있는 둘째 부인 (js/systems/wives.js)
    var d = G.MATE[m.id]; var lv = d ? ((m.sk && m.sk[id] != null ? m.sk[id] : d.sk[id]) || 0) : 0;
    if (d && d.pirateRecruit) lv = Math.max(lv, d.sk[id] || 0);
    if (m.skg && m.skg[id]) lv = Math.min(3, lv + m.skg[id]);   // 선실에서 지내며 는 만큼 (js/systems/cabins.js CB.grow — 3까지)
    if (lv && m.loyal != null && G.Cabins) { var ef = G.Cabins.eff(m); if (ef < 1) lv = Math.max(m.loyal > ((G.BALANCE.mates || {}).veryLow || 20) ? 1 : 0, Math.floor(lv * ef + 1e-9)); }   // 충성 40 아래면 건성으로 한다: 3→2, 2→1 (20 아래면 3→1, 1→0) (G.BALANCE.mates)
    return R.mateHurt(m) ? Math.floor(lv / 2) : lv;
  };
  /** 부하의 말 단계: 타고난 것과 한배에서 지내며 배운 것(m.lgx) 가운데 높은 쪽 */
  R.mateLang = function (m, li) { if (R.mateHidden && R.mateHidden(m)) return 0; var d = G.MATE[m.id]; return Math.max((d && d.lg && d.lg[li]) || 0, (m.lgx && m.lgx[li]) || 0, R.spouseLang(m.id, li)); };
  /** 청혼을 받아들인 사람(본처·둘째 부인 — 헤어지거나 사별해도)인가 (2026-11-10 사용자 요청 「아내는 청혼을 받아들이면 그 사이 플레이어의 언어를 습득」) */
  R.isSpouse = function (id) {
    var S = R.S(), p = S && S.player; if (!p || !id) return false;
    return p.wife === id || (p.wives2 || []).some(function (w) { return w && w.id === id; }) || !!(S.wedEver && S.wedEver[id]);
  };
  /** 아내는 제독의 모국어(R.nativeLang)를 3단계로 익혔다 — 그 밖의 말은 0 */
  R.spouseLang = function (id, li) { var S = R.S(); return S && S.player && li === R.nativeLang(S.player.nation) && R.isSpouse(id) ? 3 : 0; };
  /** 대리 결투에서 진 동료는 한동안 다쳐 있다 (남은 날, 0이면 멀쩡) */
  R.mateHurt = function (m) { var S = R.S(); return m && m.hurt && S && S.day < m.hurt ? m.hurt - S.day : 0; };
  /** 배 한 척을 맡은 사람의 특기: 기함은 제독과 기함 참모(부관·항해사·측량사), 다른 배는 그 배 선장 한 사람 */
  R.shipSkill = function (sh, id) {
    var c = R.captain(sh);
    if (c === 'admiral') return R.skill(id);
    return c ? R.mateSkill(c, id) : 0;
  };
  /** 경리: 경리 자리의 동료 {m, name, acct} — 없으면 null. 다친 동안은 회계가 절반(R.mateSkill) */
  R.purser = function () {
    var S = R.S(), m = S && S.mates.filter(function (x) { return x.role === 'purser'; })[0];
    if (!m || !G.MATE[m.id]) return null;
    return { m: m, id: m.id, name: G.MATE[m.id].name, acct: R.mateSkill(m, 'acct') };
  };
  /** 역할 이름: 부관·항해사·측량사·통역·경리·선장(○○호)·대기 */
  R.roleName = function (m) {
    var role = typeof m === 'string' ? m : m && m.role;
    if (role === 'captain') { var sh = m && R.S().fleet.ships.filter(function (x) { return x.uid === m.ship; })[0]; return sh ? '선장 · ' + sh.name + '호' : '선장'; }
    if (role === 'crew') return m && typeof m === 'object' && G.CrewAuto ? G.CrewAuto.placeName(m) : '다른 배';   // 다른 배의 조타수·갑판·파수꾼·선실 (js/systems/crewauto.js)
    var r = G.ROLES.filter(function (x) { return x.id === role; })[0];
    if (r) return r.name;
    // 역할이 없어도 기함 선실(갑판·요리실 …)에 있으면 대기가 아니다 — 그 방 이름 (선장 임명·부하와 이야기 목록 등)
    if (m && typeof m === 'object' && m.room != null && G.Cabins && G.Cabins.placeName) { var pn = G.Cabins.placeName(m); if (pn && pn !== '대기') return pn; }
    return '대기';
  };
  /** 함대를 떠난 배나 기함이 된 배의 선장은 대기로 돌린다 */
  /* 같은 부하가 명단(s.mates)에 두 줄 이상 있으면 하나만 남긴다 (2026-10-22 사용자 제보: 해고해도 「대기」로 남고 급료가 계속 나갔다).
     옛 저장이나 사건 합류가 겹쳐 생긴 줄 — 남길 줄은 하는 일이 있는 쪽(선장·기함 역할 > 선실 > 대기), 같으면 먼저 들어온 쪽. 지운 줄 수를 돌려준다 */
  R.dedupeMates = function () {
    var S = R.S(); if (!S || !S.mates) return 0;
    function score(m) { return m.role === 'captain' ? 3 : m.role && m.role !== 'none' ? 2 : m.room != null ? 1 : 0; }
    var best = {}, n = 0;
    S.mates.forEach(function (m) { if (m && (!best[m.id] || score(m) > score(best[m.id]))) best[m.id] = m; });
    for (var i = S.mates.length - 1; i >= 0; i--) { var m = S.mates[i]; if (!m || best[m.id] !== m) { S.mates.splice(i, 1); n++; } }   // 같은 배열을 고친다 (다른 곳이 쥐고 있어도 맞게)
    return n;
  };
  R.tidyCaptains = function () {
    R.dedupeMates();
    var S = R.S(), f = S.fleet;
    S.mates.forEach(function (m) {
      if (m.role !== 'captain') return;
      var i = -1; f.ships.forEach(function (x, k) { if (x.uid === m.ship) i = k; });
      if (i <= 0) { m.role = 'none'; delete m.ship; }
    });
    if (G.CrewAuto) G.CrewAuto.tidy();   // 다른 배의 조타수·갑판·파수꾼·선실 자리도 (없어진 배·기함이 된 배)
  };
  R.captainName = function (sh) { var c = R.captain(sh); return c === 'admiral' ? '제독' : c ? G.MATE[c.id].name : '갑판장'; };
  /** 백병전 공격력: 제독은 차고 있는 무기, 동료 선장은 무력, 갑판장은 맨손 */
  R.shipAtk = function (sh) { var c = R.captain(sh); if (c === 'admiral') return R.atk(); if (!c) return 2; var d = G.MATE[c.id]; return 3 + Math.round(((d && d.st && d.st[2]) || 50) * (G.Cabins ? G.Cabins.eff(c) : 1) / 10) + R.mateGear(c).atk; };   // 선장이 지닌 무기도 더한다

  // ---------------------------------------------------------------- 함대 속력 (편대 규칙)
  /* 1) 배마다 선속을 따로 구한다 = 돛·노 성능 × 바람 × 선체 손상 × 목재 × 조함(그 배 선장의 항해술) × 그 배의 짐
     2) 함대는 편대를 지키므로 가장 느린 배에 맞춘다
     3) 보정 — 예인 보조: 두 번째로 느린 배와의 차이 가운데 τ만큼 끌어올린다 (τ = 0.15 + 0.08 × 운용술, 최대 0.4)
               편대 유지: 배 한 척이 늘 때마다 1.2%씩 늦어진다 (운용술 1마다 그 부담 20% 감소)
               짐 배분: 함대의 짐은 빠른 배부터 싣는다 — 느린 배일수록 가벼워진다
     4) 맞바람이면 지그재그(태킹)로 가장 잘 나아가는 방향을 고르고, 선원 수·피로를 곱한다 */
  R.FORM = { assist: 0.15, assistOps: 0.08, assistMax: 0.4, drag: 0.012, dragOps: 0.2, noCaptain: 0.96, handle: 0.035, load: 0.18 };
  function baseSpd(s) { var t = G.SHIP[s.type]; return Math.max(t.spd, (t.oar || 0) * ((G.BALANCE && G.BALANCE.oarK) || 1)) * (1 + (s.spdMod || 0)) * R.flagSpeedK(s); }
  /** 짐 배분: 빠른 배부터 채운다. 배마다 짐 비율(0~1) */
  R.loadShares = function () {
    var f = R.S().fleet, left = R.used(), out = {};
    if (G.Cargo) left = Math.max(left, R.fleetCap() * G.Cargo.loadRatio());   // 무거운 짐(광석·금속)은 짐칸이 남아도 무게만큼 느려진다
    f.ships.slice().sort(function (a, b) { return baseSpd(b) - baseSpd(a); }).forEach(function (s) {
      var cap = Math.max(1, R.shipCargoCap(s)), q = U.clamp(left, 0, cap); out[s.uid] = q / cap; left -= q;
    });
    return out;
  };
  /** 조함 보정: 선장의 항해술 1마다 +3.5%, 선장이 없으면(갑판장) −4% */
  R.handleK = function (sh) { var c = R.captain(sh); return c ? 1 + (c === 'admiral' ? R.skill('nav') : R.mateSkill(c, 'nav')) * R.FORM.handle : R.FORM.noCaptain; };
  function formation(vs, ops) {
    var n = vs.length, idx = vs.map(function (v, i) { return i; }).sort(function (a, b) { return vs[a] - vs[b]; });
    if (n === 1) return { v: vs[0], slow: 0, assist: 0, drag: 0 };
    var vmin = vs[idx[0]], tau = Math.min(R.FORM.assistMax, R.FORM.assist + R.FORM.assistOps * ops);
    var assist = (vs[idx[1]] - vmin) * tau, drag = R.FORM.drag * (n - 1) * Math.max(0, 1 - R.FORM.dragOps * ops);
    return { v: (vmin + assist) * (1 - drag), slow: idx[0], assist: assist, drag: drag, vmin: vmin };
  }
  R.formation = formation;
  /** 배마다의 선속 (조함·짐 포함) */
  R.shipLegSpeeds = function (ang, wind, env, pre) {
    var f = R.S().fleet;
    pre = pre || R.fleetPre();
    return f.ships.map(function (s, i) { return R.shipSpeed(s, ang, wind, env) * pre.hand[i] * pre.load[i]; });
  };
  R.fleetPre = function () {
    var f = R.S().fleet, shares = R.loadShares();
    return {
      hand: f.ships.map(R.handleK),
      load: f.ships.map(function (s) { return 1 - R.FORM.load * (shares[s.uid] || 0) * (G.SHIP[s.type].traits.indexOf('thrift') >= 0 ? 0.5 : 1); }),
      shares: shares, ops: R.skill('ops')
    };
  };
  R.rawFleetSpeed = function (ang, wind, env, pre) {
    pre = pre || R.fleetPre();
    return formation(R.shipLegSpeeds(ang, wind, env, pre), pre.ops).v;
  };
  R.rowing = false;     // 가장 느린 배가 노를 젓고 있는가 (선원이 지친다)
  R.fleetInfo = null;   // 마지막 계산: {slow, assist, drag, vs, tack}
  /** 함대의 움직임: 이 방향(ang)으로 곧장 가는 속력과, 맞바람이면 지그재그(태킹)로 거슬러 오르는 풀이
      {vmg: 목적 방향으로 실제로 다가가는 속력, straight: 뱃머리를 ang에 둘 때의 속력, theta: 태킹 각(0이면 곧장), legP/legM: ang±theta로 달릴 때의 속력} */
  R.fleetMotion = function (ang, wind, env) {
    var S = R.S(), f = S.fleet;
    if (!f.ships.length) return { vmg: 0, straight: 0, theta: 0, legP: 0, legM: 0 };
    if (env === undefined) env = G.Ships ? G.Ships.env() : null;
    var pre = R.fleetPre(), tk = R.tackK();
    var vs0 = R.shipLegSpeeds(ang, wind, env, pre), r0 = formation(vs0, pre.ops), row0 = !!f.ships[r0.slow]._row, v = r0.v, th0 = 0, lp = 0, lm = 0;
    for (var th = 25; th <= 75; th += 10) {
      var rad = th * Math.PI / 180, c = Math.cos(rad) * tk;        // tk: 지그재그 손실 (항해술이 높을수록 적다)
      var a = R.rawFleetSpeed(ang + rad, wind, env, pre), b = R.rawFleetSpeed(ang - rad, wind, env, pre);
      if (Math.max(a, b) * c > v) { v = Math.max(a, b) * c; th0 = rad; lp = a * tk; lm = b * tk; }
    }
    R.rowing = row0 && th0 === 0;
    var cm = R.crewMin();
    var crewF = f.crew >= cm ? 1 : Math.max(0.25, f.crew / cm);
    var fat = f.fatigue > 60 ? 1 - (f.fatigue - 60) / ((G.BALANCE && G.BALANCE.fatigueDiv) || 100) : 1, k = crewF * fat;
    if (G.Cabins) k *= 1 + Math.min(((G.BALANCE.cabins || {}).rigMax) || 1, G.Cabins.fx('rig', 'rig'));   // 조범실: 돛을 맡은 사람들 — 방마다 (1+항해·운용 단계)/64, 16칸을 3단계로 채우면 +100% (2배)
    if (G.SkillCombos) k *= G.SkillCombos.factor('seaSpeed');
    var ek = G.Escort ? G.Escort.speedK(v * k, ang, wind, env) : 1; k *= ek;   // 호위하는 상선보다 빨리 가지 못한다 (js/systems/escort.js)
    R.fleetInfo = { slow: f.ships[r0.slow], assist: r0.assist, drag: r0.drag, vmin: r0.vmin, vs: vs0, tack: th0 > 0, row: row0, crewF: crewF, fat: fat, escort: ek < 0.999 };
    return { vmg: v * k, straight: r0.v * k, theta: th0, legP: lp * k, legM: lm * k };
  };
  R.fleetSpeed = function (ang, wind, env) { return R.fleetMotion(ang, wind, env).vmg; };
  /** 바람을 고르게 받을 때(8방향 평균)의 함대 속력 풀이 — 수첩·조선소에서 보여 준다 */
  R.fleetReport = function () {
    var f = R.S().fleet; if (!f.ships.length) return null;
    var pre = R.fleetPre(), n = 8, sum = f.ships.map(function () { return 0; }), tk = R.tackK();
    for (var i = 0; i < n; i++) {
      var w = { dir: i / n * Math.PI * 2, spd: 0.55 }, best = R.shipLegSpeeds(0, w, null, pre);
      for (var th = 25; th <= 75; th += 10) {        // 맞바람이면 배마다 지그재그로 가장 잘 나아가는 값
        var rad = th * Math.PI / 180, c = Math.cos(rad) * tk, a1 = R.shipLegSpeeds(rad, w, null, pre), a2 = R.shipLegSpeeds(-rad, w, null, pre);
        best = best.map(function (v, k) { return Math.max(v, a1[k] * c, a2[k] * c); });
      }
      best.forEach(function (v, k) { sum[k] += v / n; });
    }
    var fm = formation(sum, pre.ops);
    return { each: f.ships.map(function (s, k) { return { sh: s, v: sum[k], hand: pre.hand[k], share: pre.shares[s.uid] || 0, cap: R.captainName(s) }; }), slow: f.ships[fm.slow], vmin: fm.vmin != null ? fm.vmin : sum[0], assist: fm.assist, drag: fm.drag, v: fm.v, ops: pre.ops };
  };

  // ---------------------------------------------------------------- wind model
  /** returns {dir: radians wind blows TOWARD (0 east), spd 0..1} */
  R.wind = function (lon, lat, date, t) {
    var doy = U.dayOfYear(date);
    var alat = Math.abs(lat), sgn = lat >= 0 ? 1 : -1;
    var from; // direction wind comes FROM in degrees (0 = east, 90 = north)
    var spd;
    if (alat < 5) { from = 90 + sgn * 0; spd = 0.25; from = 45 + 90 * Math.sin(doy / 30); }
    else if (alat < 30) { from = lat > 0 ? 45 : -45; spd = 0.62; } // trades: from NE / SE
    else if (alat < 60) { from = lat > 0 ? 200 : 160; spd = 0.7; } // westerlies from W-SW / W-NW
    else { from = lat > 0 ? 20 : -20; spd = 0.55; }
    // blend near boundaries
    // 계절풍 (인도양·남중국해 — G.MONSOON): 여름은 남서풍, 겨울은 북동풍
    (G.MONSOON || []).forEach(function (z) {
      var b = z.box;
      if (lon > b[0] && lon < b[1] && lat > b[2] && lat < b[3]) { var sw = doy > z.sw[0] && doy < z.sw[1]; from = sw ? 225 : 45; spd = sw ? z.spdSW : z.spdNE; }
    });
    // Mediterranean: variable NW
    if (lon > -6 && lon < 36 && lat > 30 && lat < 46) { from = 150 + 40 * Math.sin(doy / 17); spd = 0.45; }
    // local noise
    var n1 = G.Geo.vnoise((lon + 180) * 0.12 + doy * 0.21, (lat + 90) * 0.12 + (t || 0) * 0.001);
    var n2 = G.Geo.vnoise((lon + 180) * 0.3 + 7.1, (lat + 90) * 0.3 + doy * 0.35);
    from += (n1 - 0.5) * 70;
    spd = U.clamp(spd * (0.6 + n2 * 0.8), 0.05, 1);
    var toward = (from + 180) * Math.PI / 180;
    return { dir: toward, spd: spd, from: from };
  };

  /** 남은 뱃길을 구간별 침로와 도중에 만날 바람으로 나눈다. 결과는 올림 전의 항해 일수다. */
  R.sailingDays = function (path, start, lon, lat, date) {
    var k = G.BALANCE.sailingEstimate, days = 0;
    var info = R.fleetInfo, rowing = R.rowing, ships = R.S().fleet.ships;
    var rows = ships.map(function (sh) { return sh._row; });
    try {
      for (var i = start; i < path.length; i++) {
        var point = path[i], dx = G.Geo.wrapLon(point[0] - lon), dy = point[1] - lat;
        var length = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
        var n = Math.ceil(length / k.sampleDegrees);
        for (var j = 0; j < n; j++) {
          var mid = (j + 0.5) / n, elapsed = Math.floor(days);
          var wind = R.wind(G.Geo.wrapLon(lon + dx * mid), lat + dy * mid, U.addDays(date, elapsed), elapsed);
          days += length / n / Math.max(k.minSpeed, R.fleetSpeed(angle, wind)) * k.routeFactor;
        }
        lon = point[0]; lat = point[1];
      }
    } finally {
      // 어림셈은 조타와 속력 표시가 쓰는 실제 항해 상태를 건드리지 않는다.
      R.fleetInfo = info; R.rowing = rowing;
      ships.forEach(function (sh, i) { if (rows[i] === undefined) delete sh._row; else sh._row = rows[i]; });
    }
    return days;
  };

  // ---------------------------------------------------------------- economy
  var DIST_MULT = [0.58, 1.0, 1.35, 1.72, 2.1, 2.45];
  var ORIGINS = null;
  R.origins = function () {
    if (ORIGINS) return ORIGINS;
    ORIGINS = {};
    G.CITY_DATA.forEach(function (c) { c.goods.forEach(function (g) { (ORIGINS[g] = ORIGINS[g] || {})[c.region] = true; }); });
    return ORIGINS;
  };
  // 산지 캐시를 비운다 — 개척 도시·식물 특산물로 특산물 목록이 바뀌면 다시 센다 (비우는 곳이 없어 판마다 산지 판정이 달랐다 · QA 2026-10-23)
  R.resetOrigins = function () { ORIGINS = null; INVEST_LEVEL_CACHE = {}; };
  R.regionalMult = function (goodId, region) {
    var o = R.origins()[goodId] || {}, d = 5;
    for (var r in o) d = Math.min(d, G.REGION_DIST[region][+r]);
    var g = G.GOOD[goodId];
    var m = 1 + (DIST_MULT[d] - 1) * g.el;
    var dm = G.GOOD_DEMAND[goodId]; if (dm && dm[region]) m *= dm[region];
    if (g.nw && region !== 10) m *= 1.15;
    var ocean = G.BALANCE.oceanTrade;
    if (ocean && ocean.premium) m *= 1 + (ocean.premium[d] - 1) * g.el;
    return m;
  };
  // ---------------------------------------------------------------- 이번 입항 (도시에 들어온 한 번 — js/scenes/city.js C.enter에서 하나씩 늘린다)
  // 숙박이나 업무로 날짜가 바뀌어도 같은 입항에서 한 번만 가능한 일은 입항 번호로 막는다.
  R.stayNo = function () { var S = R.S(); return (S && S.portVisit) || 0; };
  /** 그 기록(날 day · 입항 번호 pv)이 오늘 것이거나 이번 입항 것인가 — 둘 중 하나라도 같으면 true */
  R.sameStay = function (day, pv) { var S = R.S(); return (day != null && day === S.day) || (pv != null && pv === R.stayNo()); };
  R.market = function (cityId) {
    var S = R.S();
    var m = S.market[cityId];
    if (!m) { m = S.market[cityId] = { g: {}, ev: null, evEnd: 0, t: S.day }; }
    // decay saturation since last access
    var dt = S.day - (m.t == null ? S.day : m.t);   // 첫날(0일)에 만든 시장도 회복된다 — 예전에는 0을 '없음'으로 읽어 모항 시장만 품귀·포화가 영영 풀리지 않았다
    if (dt > 0) {
      var k = Math.pow(0.5, dt / G.BALANCE.commerce.priceHalfDays);
      var pressure = RELAY().pressure, decay = pressure ? Math.pow(0.5, dt / pressure.halfDays) : 0;
      for (var id in m.g) {
        var entry = m.g[id]; entry.sat *= k; entry.dep *= k;
        if (entry.relayRise) entry.relayRise *= decay;
        if (entry.stockOut != null && R.stockRate && G.GOOD[id]) entry.stockOut = Math.max(0, entry.stockOut - dt * R.stockRate(G.CITY_DATA[cityId], id));
        if (entry.sat < 0.01 && entry.dep < 0.01 && !(entry.stockOut > 0)) {
          if (entry.relayRise >= 0.01 * MK().depPrice) entry.sat = entry.dep = 0;
          else delete m.g[id];
        }
      }
      m.t = S.day;
    }
    if (m.ev && S.day > m.evEnd) m.ev = null;
    return m;
  };
  function mg(m, id) { return m.g[id] || (m.g[id] = { sat: 0, dep: 0 }); }
  var EVENTS = {
    '풍작': { cats: { food: 0.72 } }, '대풍작': { cats: { food: 0.55 } }, '기근': { cats: { food: 1.45 } }, '대기근': { cats: { food: 1.9 } },
    '전쟁': { cats: { arms: 1.6, food: 1.15, misc: 1.1 } }, '축제': { cats: { drink: 1.4, lux: 1.3, gem: 1.2, craft: 1.15 } },
    '호경기': { all: 1.15 }, '불경기': { all: 0.85 }, '대조선': { goods: { timber: 1.8, iron: 1.4, hemp: 1.5, linen: 1.3 } },
    '역병': { goods: { herbs: 1.9 }, all: 0.95 }, '혹서': { goods: { wine: 1.3, beer: 1.4, fur: 0.7 } }, '대한파': { goods: { fur: 1.6, wool: 1.3, woolcloth: 1.3 } },
    '노동력부족': { cats: { craft: 1.3, cloth: 1.25 } }
  };
  R.MARKET_EVENTS = EVENTS;
  // ---------------------------------------------------------------- 물가 (가격 혁명 — js/data/pricelevel.js, 2026-11-19)
  function PL() { return (G.BALANCE && G.BALANCE.priceLevel) || null; }
  var plCache = {};
  /** 지역 물가 배수 (1480년 = 1): 은 무게로 잰 그 지역·그 해의 물가. y를 주지 않으면 지금 날짜 */
  R.priceLevelRaw = function (region, y) {
    var a = G.PRICE_LEVEL && G.PRICE_LEVEL[region], K = PL();
    if (!a || !a.length || !K || K.on === false) return 1;
    if (y == null) { var S = R.S(); if (!S || !S.date) return 1; y = S.date.y + (S.date.m - 1) / 12 + (S.date.d - 1) / 365; }
    if (y <= a[0][0]) return a[0][1];
    for (var i = 1; i < a.length; i++) if (y <= a[i][0]) { var p = a[i - 1], q = a[i]; return p[1] + (q[1] - p[1]) * (y - p[0]) / Math.max(1e-6, q[0] - p[0]); }
    return a[a.length - 1][1];
  };
  /** 도시 c(또는 지역 번호)에서 갈래 kind(goods·food·wage·ship·inn·invest)의 물가 배수: 1 + (L − 1) × 세기 × strength.
      날짜가 바뀔 때만 다시 센다 (사고팔기 셈에서 자주 부른다) */
  R.priceLevel = function (c, kind, y) {
    var K = PL(); if (!K || K.on === false) return 1;
    var reg = typeof c === 'number' ? c : c && c.region != null ? c.region : null; if (reg == null) return 1;
    var k = K[kind || 'goods']; k = (k == null ? 1 : k) * (K.strength == null ? 1 : K.strength);
    if (y != null) return Math.max(0.1, 1 + (R.priceLevelRaw(reg, y) - 1) * k);
    var S = R.S(), dt = S && S.date ? S.date.y * 10000 + S.date.m * 100 + S.date.d : 0, key = reg + ':' + (kind || 'goods') + ':' + dt + ':' + k, v = plCache[key];
    if (v == null) {
      if (Object.keys(plCache).length > 400) plCache = {};
      v = plCache[key] = Math.max(0.1, 1 + (R.priceLevelRaw(reg) - 1) * k);
    }
    return v;
  };
  /** 시장 물건(무기·선물…)의 물가 배수 — 이름난 물건·유물은 물가와 상관없다 */
  R.itemLevel = function (c, item) {
    var d = item && (G.ITEM[item.id] || item);
    if (!c || !d || d.rare || (G.RELIC && G.RELIC[item.id])) return 1;
    return R.priceLevel(c, 'goods');
  };
  /** 시세의 출렁임 (도시마다 품목 갈래의 값이 천천히 오르내린다): 도시·갈래마다 정해진 주기와 폭의 물결 두 개 */
  R.drift = function (cityId, cat, day) {
    var S = R.S(), B = G.BALANCE || {}, A = B.driftAmp || [0.08, 0.15], P = B.driftPeriod || [70, 200];
    var h = U.strHash('drift:' + cityId + ':' + cat) >>> 0, d = day == null ? S.day : day;
    var per = P[0] + (h % 1000) / 1000 * (P[1] - P[0]), ph = ((h >>> 10) % 628) / 100, amp = A[0] + ((h >>> 20) % 100) / 100 * (A[1] - A[0]);
    return 1 + amp * 0.8 * Math.sin(6.2832 * d / per + ph) + amp * 0.2 * Math.sin(6.2832 * d / (per * 0.37) + ph * 1.7);
  };
  function eventCat(m, cat) { if (!m.ev) return 1; var e = EVENTS[m.ev]; if (!e) return 1; return (e.all || 1) * (e.cats && e.cats[cat] || 1); }
  /** 이 도시의 품목 갈래 시세 (1 = 보통): 출렁임 × 시장 사건 */
  R.catIndex = function (c, cat, day) { return R.drift(c.id, cat, day) * (day == null ? eventCat(R.market(c.id), cat) : 1); };
  /** 시장 물건(무기·방어구·도구·선물)이 따르는 교역품 갈래 */
  R.ITEM_CATS = { weapon: ['arms'], armor: ['arms', 'metal'], tool: ['misc', 'craft'], gift: ['gem', 'lux', 'craft'], mgift: ['drink', 'lux', 'craft'], instrument: ['craft', 'lux'] };
  R.itemMult = function (c, item) {
    var d = G.ITEM[item.id] || item, cats = R.ITEM_CATS[d.kind];
    if (!c || !cats || d.rare || (G.RELIC && G.RELIC[item.id])) return 1;
    return U.sum(cats, function (k) { return R.catIndex(c, k); }) / cats.length;
  };
  function eventMult(m, g) {
    if (!m.ev) return 1; var e = EVENTS[m.ev]; if (!e) return 1;
    var v = e.all || 1;
    if (e.cats && e.cats[g.cat]) v *= e.cats[g.cat];
    if (e.goods && e.goods[g.id]) v *= e.goods[g.id];
    return v;
  }
  R.sells = function (c, goodId) { return R.cityGoods(c).indexOf(goodId) >= 0; };
  /** 중계무역: 이 도시가 산지가 아니라 먼 곳에서 들여와 파는 물건인가 (js/data/tradegoods.js) */
  R.isRelay = function (c, goodId) { return !!(G.TradeGoods && c && c.relay && G.TradeGoods.isRelay(c, goodId)); };
  function RELAY() { return (G.BALANCE && G.BALANCE.relay) || { buy: 0.8, sell: 0.6, floor: 1.15, stock: 0.6 }; }
  /** 들여온 물건의 그 도시 값 (기준가의 몇 배): 진짜 산지에서 먼 만큼 비싸다. 사는 값은 산지 값 × floor 아래로 내려가지 않는다 */
  R.relayMult = function (c, goodId, side) {
    var K = RELAY(), m = R.regionalMult(goodId, c.region);
    if (side === 'sell') return Math.max(0.55 * K.floor * 0.9, m * K.sell);
    var b = Math.max(0.62 * K.floor, m * K.buy), near = K.nearCity && K.nearCity[c.name] != null ? K.nearCity[c.name] : K.nearEU && K.nearEU[R.relayEuDist(c)];
    if (near) b = Math.max(b, R.regionalMult(goodId, 0) * near);   // 유럽 가까운 중계항은 바로 앞 유럽 시장 값에 가깝게 판다 (2026-11-11 베타 피드백)
    return b;
  };
  /** 중계항에서 이베리아(유럽 시장)까지의 지역 거리 (G.REGION_DIST) */
  R.relayEuDist = function (c) { var d = c && G.REGION_DIST && G.REGION_DIST[c.region]; return d ? d[0] : 9; };
  /** 중계항 재고 배수: stock × stockNear[이베리아까지 거리] × stockCity[도시 이름] × stockGood[물건] (G.BALANCE.relay) */
  R.relayStockK = function (c, goodId) {
    var K = RELAY(), k = K.stock == null ? 1 : K.stock, d = R.relayEuDist(c);
    if (K.stockNear && K.stockNear[d] != null) k *= K.stockNear[d];
    if (K.stockCity && c && K.stockCity[c.name] != null) k *= K.stockCity[c.name];
    if (K.stockGood && K.stockGood[goodId] != null) k *= K.stockGood[goodId];
    return k;
  };
  /** 입하량은 보통 품귀로만 계산한다. 옛 일지에 없는 중계품 인상분은 0이다. */
  R.buyRise = function (c, goodId) {
    var st = mg(R.market(c.id), goodId);
    return Math.max(st.dep * MK().depPrice, st.relayRise && R.isRelay(c, goodId) ? st.relayRise : 0);
  };
  /** 교역소가 한 통에 부르는 값 */
  R.buyPrice = function (c, goodId) {
    var g = G.GOOD[goodId], m = R.market(c.id);
    var p = g.p * (R.isRelay(c, goodId) ? R.relayMult(c, goodId, 'buy') : 0.62) * (1 + R.buyRise(c, goodId)) * eventMult(m, g) * R.drift(c.id, g.cat) * R.investBuyMult(c.id);
    if (c.region !== 0 && c.region !== 1 && c.region !== 2 && (goodId === 'guns' || goodId === 'cannon')) p *= 1.2;
    p *= R.priceLevel(c, 'goods');               // 물가: 가격 혁명 (js/data/pricelevel.js)
    if (G.Fad) p *= G.Fad.mult(c, goodId);      // 유행하는 물건은 사는 값도 뛴다 (js/systems/fad.js)
    if (G.Era) p *= G.Era.mult(c, goodId);      // 시대 수요: 1480~1700년 유럽 시장이 찾던 물건 (js/systems/era.js)
    if (G.Era && G.Era.source) p *= G.Era.source(c, goodId); // 산지의 생산 확대·독점·공급 단절
    if (G.Econ) p *= G.Econ.mult(c, goodId, 'buy');   // 세상의 시장 사건: 가뭄·전쟁·풍작… (js/systems/economy.js)
    if (G.TradeFleet) p *= G.TradeFleet.mult(c, goodId, 'buy');   // 교역 항로의 상선대: 실어 오는 쪽은 싸지고 나는 쪽은 비싸진다 (js/systems/tradefleets.js)
    if (G.Kongo) p *= G.Kongo.mult(c, goodId, 'buy');   // 콩고 왕국과 맺은 교역 (js/systems/kongo.js)
    if (G.Glory) p *= G.Glory.mult(c, goodId, 'buy');   // 의회의 교역 증서 — 잉글랜드 항구 (js/systems/glory.js)
    if (G.Reform2) p *= G.Reform2.mult(c, goodId, 'buy');   // 종교 개혁: 개신교 도시의 성화·성물 (js/systems/reformation2.js)
    if (G.Influence) p *= G.Influence.mult(c, goodId, 'buy');   // 항구 영향도: 제독의 나라 힘이 큰 항구에서는 싸게 산다 (js/systems/influence.js)
    if (G.SkillCombos) p *= G.SkillCombos.factor('buyPrice');
    return Math.max(1, Math.round(p));
  };
  /** 도시의 매입가. 제독 함대 밖에서 파는 거래는 cabinEffects: false로 계산한다. */
  R.sellPrice = function (c, goodId, opts) {
    var g = G.GOOD[goodId], m = R.market(c.id), st = mg(m, goodId);
    var relay = R.isRelay(c, goodId), local = relay || R.sells(c, goodId);
    var base = relay ? g.p * R.relayMult(c, goodId, 'sell') : local ? g.p * 0.55 : g.p * R.regionalMult(goodId, c.region);
    var p = base * R.satFactor(st.sat) * eventMult(m, g) * R.drift(c.id, g.cat) * R.investSellMult(c.id) * R.priceLevel(c, 'goods');   // 물가: 파는 도시의 물가
    if (G.Fad) {
      var fm = G.Fad.mult(c, goodId);
      p *= fm;
      if ((!opts || opts.cabinEffects !== false) && fm > 1 && G.Cabins && G.Cabins.fadBoost) p *= G.Cabins.fadBoost(c, fm);   // 기함 음악실의 앙상블이 유행을 키운다
    }
    if (G.Era) p *= G.Era.mult(c, goodId);      // 시대 수요 (js/systems/era.js)
    if (G.Econ) p *= G.Econ.mult(c, goodId, 'sell');   // 세상의 시장 사건 (js/systems/economy.js)
    if (G.TradeFleet) p *= G.TradeFleet.mult(c, goodId, 'sell');   // 교역 항로의 상선대 (js/systems/tradefleets.js)
    if (G.Kongo) p *= G.Kongo.mult(c, goodId, 'sell');   // 콩고 왕국과 맺은 교역
    if (G.Glory) p *= G.Glory.mult(c, goodId, 'sell');   // 의회의 교역 증서
    if (G.Reform2) p *= G.Reform2.mult(c, goodId, 'sell');   // 종교 개혁: 개신교 도시의 성화·성물 · 인쇄소의 종이 (js/systems/reformation2.js)
    if (G.Influence) p *= G.Influence.mult(c, goodId, 'sell');   // 항구 영향도: 비싸게 판다
    if (G.SkillCombos) p *= G.SkillCombos.factor('sellPrice');
    // 제독의 함대가 들여온 물건만 우대한다. 현지 판매품과 별도 상선대에는 적용하지 않는다.
    if (!local && (!opts || opts.cabinEffects !== false)) p *= 1 + R.inventionBonus('leo_odometer', 'sell');
    return Math.max(1, Math.round(p));
  };
  // ---------------------------------------------------------------- 투자
  R.INVEST_LV = G.BALANCE.commerce.investLevels;
  var INVEST_LEVEL_CACHE = {};
  R.cityInvestK = function (c) { return 1 + Math.max(0, c.size - 1) * G.BALANCE.commerce.cityStep; };
  R.investLevels = function (cityId) {
    var c = G.CITY_DATA[cityId], cfg = G.BALANCE.commerce, state = R.S();
    var key = state.date.y + ':' + state.player.nation + ':' + R.cityOwner(c) + ':' + c.goods.join(',') + ':' + R.priceLevel(c, 'invest', state.date.y), saved = INVEST_LEVEL_CACHE[cityId];
    if (saved && saved.key === key) return saved.levels.slice();
    var base = R.cityGoods(c, 0), extra = R.cityGoods(c, 4).filter(function (id) { return base.indexOf(id) < 0; });
    var levels = R.INVEST_LV.map(function (n, lv) {
      var opened = lv >= 4 ? extra : lv >= 2 ? extra.slice(0, 1) : [];
      var rare = opened.some(function (id) { var p = cfg.supply.goods[id]; return p && p.cap <= cfg.supply.rareInvestCap; });
      return Math.round(n * R.cityInvestK(c) * (rare ? cfg.rareInvestK : 1) * R.priceLevel(c, 'invest', state.date.y));
    });
    INVEST_LEVEL_CACHE[cityId] = { key: key, levels: levels }; return levels.slice();
  };
  R.invest = function (cityId) {
    var S = R.S();
    if (!S.invest) S.invest = {};
    var iv = S.invest[cityId];
    if (!iv) iv = S.invest[cityId] = { amt: 0, div: 0, t: S.day, version: 2 };
    if (iv.version !== 2) {
      var old = G.BALANCE.commerce.oldLevels; iv.earnedLv = 0;
      old.forEach(function (n, i) { if (iv.amt >= n) iv.earnedLv = i; }); iv.version = 2;
    }
    if (!iv.projects) iv.projects = {};
    return iv;
  };
  /** 투자 등급 0~5 */
  R.investLv = function (cityId) {
    var iv = R.invest(cityId), a = iv.amt, lv = iv.earnedLv || 0, levels = R.investLevels(cityId);
    for (var i = 1; i < levels.length; i++) if (a >= levels[i]) lv = Math.max(lv, i);
    iv.earnedLv = lv; return lv;
  };
  R.investNext = function (cityId) {
    var lv = R.investLv(cityId);
    return lv >= R.INVEST_LV.length - 1 ? null : Math.max(0, R.investLevels(cityId)[lv + 1] - R.invest(cityId).amt);
  };
  /** 쌓인 배당을 지금 날짜까지 계산해 둔다 */
  R.investTick = function (c) {
    var S = R.S(), iv = R.invest(c.id);
    var dt = S.day - (iv.t == null ? S.day : iv.t);     // 0일째도 있으므로 == null 로 살핀다
    if (dt > 0 && iv.amt > 0) {
      var rate = (0.0075 + 0.0022 * c.size) / 90;      // 90일에 0.75~1.6%
      iv.div += iv.amt * rate * dt;
    }
    iv.t = S.day;
    return iv;
  };
  /** 제독과 상선대가 같은 장부에서 배당을 받는다. 한 닢 미만은 다음 배당에 보탠다. */
  R.takeDividend = function (c) {
    var s = R.S();
    if (!s.invest || !s.invest[c.id]) return 0;
    var iv = R.investTick(c), gold = Math.floor(iv.div);
    if (!(gold > 0)) return 0;
    iv.div -= gold;
    return gold;
  };
  /** 이 도시에 투자해 두면 사고파는 값이 조금 유리해진다 */
  R.investBuyMult = function (cityId) { return 1 - G.BALANCE.commerce.buyPerLv * R.investLv(cityId); };
  R.investSellMult = function (cityId) { return 1 + G.BALANCE.commerce.sellPerLv * R.investLv(cityId); };
  R.projectLv = function (c, key) { var d = G.BALANCE.commerce.projects[key]; return d ? U.clamp(R.invest(c.id).projects[key] || 0, 0, d.costs.length) : 0; };
  R.projectEffect = function (c, effect) {
    var all = G.BALANCE.commerce.projects, total = 0;
    Object.keys(all).forEach(function (key) { total += R.projectLv(c, key) * (all[key][effect] || 0); }); return total;
  };
  R.projectCost = function (c, key) {
    var d = G.BALANCE.commerce.projects[key], lv = R.projectLv(c, key);
    return !d || lv >= d.costs.length ? null : Math.round(d.costs[lv] * R.cityInvestK(c));
  };
  R.buildProject = function (c, key) {
    var cost = R.projectCost(c, key), s = R.S();
    if (cost == null || R.investLv(c.id) < 1 || s.player.gold < cost) return false;
    R.market(c.id); // 입하 경과를 공사 전 시설로 먼저 계산한다.
    s.player.gold -= cost; R.invest(c.id).projects[key] = R.projectLv(c, key) + 1;
    s.stats.invested = (s.stats.invested || 0) + cost; return true;
  };
  /** 투자한 도시는 다루는 교역품이 늘어난다 */
  /** 이 도시 교역소에서 살 수 있는 물건: 특산물 + 들여와 파는 물건(중계무역, js/data/tradegoods.js) + 출자로 늘어난 물건 */
  R.cityGoods = function (c, previewLv) {
    var lv = previewLv == null ? R.investLv(c.id) : previewLv;
    var extra = lv >= 4 ? 2 : lv >= 2 ? 1 : 0;
    var relay = G.TradeGoods ? G.TradeGoods.relayGoods(c) : [];
    var base = relay.length ? c.goods.concat(relay.filter(function (id) { return c.goods.indexOf(id) < 0; })) : c.goods;
    if (G.Sakoku) base = base.filter(function (id) { return !G.Sakoku.tradeBlock(c, id, 'buy'); });
    if (!extra) return base;
    var rng = U.makeRng(U.strHash('inv' + c.id));
    var local = G.TradeGoods && G.TradeGoods.localGoods && G.TradeGoods.localGoods[c.id];
    // 원래 후보의 순서와 가격 조건을 유지해야 한 품목을 바꿔도 다른 등급이 달라지지 않는다.
    var pool = G.GOODS.filter(function (g) {
      if (g.nw || g.plant || g.noInvest || base.indexOf(g.id) >= 0) return false;
      var id = local && local[g.id] || g.id;
      return (id === g.id || base.indexOf(id) < 0) && R.regionalMult(g.id, c.region) < 1.25 &&
        !(G.Sakoku && G.Sakoku.tradeBlock(c, id, 'buy'));
    });
    var out = base.slice();
    while (out.length < base.length + extra && pool.length) {
      var k = Math.floor(rng() * pool.length);
      var drawn = pool.splice(k, 1)[0].id, id = local && local[drawn] || drawn;
      if (out.indexOf(id) < 0) out.push(id);
    }
    return out;
  };
  // 물량·기울기는 G.BALANCE.market (큰 배로 많이 사고팔수록 남게)
  function MK() { return (G.BALANCE && G.BALANCE.market || { stock: [30, 45], dep: [40, 40], depPrice: 0.9, sat: [60, 50], satPrice: 0.55 }); }
  R.onBuy = function (c, goodId, q) {
    var m = R.market(c.id), st = mg(m, goodId), K = MK();
    if (st.stockOut == null) st.stockOut = R.stockCapacity(c, goodId) * Math.min(0.95, st.dep * 0.9);
    var added = q / (K.dep[0] + c.size * K.dep[1]), pressure = RELAY().pressure;
    st.stockOut += Math.max(0, q); st.dep += added;
    if (q > 0 && pressure && R.isRelay(c, goodId)) {
      st.relayRise = Math.min(pressure.cap, (st.relayRise || 0) + added * K.depPrice * pressure.factor);
    }
  };
  /** 실제 구입 도시와 매각 도시 사이의 지역 거리로 판정한다. 출자로만 늘어난 물건과 중계품은 제외한다. */
  R.directTrade = function (from, to, id) {
    var dist = from && G.REGION_DIST[from.region];
    return !!(dist && to && dist[to.region] >= G.BALANCE.directTrade.minDistance &&
      from.goods && from.goods.indexOf(id) >= 0 && !R.isRelay(from, id) && !R.sells(to, id));
  };
  R.directPrice = function (price) { return Math.round(price * (1 + G.BALANCE.directTrade.premium)); };
  /** 직송분만 시장 포화를 천천히 높인다. 모자람을 채우는 양은 실물 그대로다. */
  R.marketLoad = function (q, directQty) {
    return directQty ? q - directQty + directQty / (1 + G.BALANCE.directTrade.demand) : q;
  };
  /** 이 시장이 이 물건을 받아 줄 양 (포화 1에 해당하는 통 수): 그 고장 산물이면 적게(prodCap), 들여와 파는 물건이면 조금 적게(relayCap) */
  R.satCap = function (c, goodId) {
    var K = MK(), cap = K.sat[0] + c.size * K.sat[1];
    if (R.isRelay(c, goodId)) cap *= K.relayCap == null ? 1 : K.relayCap;
    else if (R.sells(c, goodId)) cap *= K.prodCap == null ? 1 : K.prodCap;
    var ocean = G.BALANCE.oceanTrade;
    if (ocean && !R.sells(c, goodId)) cap *= 1 + ocean.bulkDemand * Math.max(0, (G.Era ? G.Era.mult(c, goodId) : 1) - 1); // 유행 시장은 값뿐 아니라 받아 줄 물량도 커진다
    return cap * (1 + R.projectEffect(c, 'demand')) * (G.Influence ? G.Influence.mult(c, goodId, 'demand') : 1);   // 항구 영향도: 시장이 더 받아 준다
  };
  /** 포화에 따른 파는 값 배수: 받아 줄 양까지는 완만히, 넘기면 폭락 (G.BALANCE.market.satPrice·crash) */
  R.satFactor = function (sat) { var K = MK(); return Math.exp(-sat * K.satPrice - (K.crash || 0) * Math.max(0, sat - 1)); };
  R.onSell = function (c, goodId, q, directQty) {
    var m = R.market(c.id), st = mg(m, goodId);
    st.sat += R.marketLoad(q, directQty) / R.satCap(c, goodId);
    if (G.Econ) G.Econ.onSell(c, goodId, q);   // 모자람 사건: 모자란 양을 채운다 (js/systems/economy.js)
  };
  /** 한꺼번에 많이 판 물건은 상인들이 이웃 항구로 실어 돌린다: 같은 지역 spillDist도 안의 다른 항구에도 포화가 조금 번진다 (매각이 끝난 뒤 한 번) */
  R.spill = function (c, goodId, q) {
    var K = MK(), share = K.spill || 0, rad = K.spillDist || 7; if (!share || !q) return;
    G.CITY_DATA.forEach(function (t) {
      if (t.id === c.id || !t.port || t.region !== c.region || !R.cityExists(t)) return;
      var dd = G.Geo.dist(c.lon, c.lat, t.lon, t.lat); if (dd >= rad) return;
      var mt = R.market(t.id), sx = mg(mt, goodId);
      sx.sat += q * share * (1 - dd / rad) / R.satCap(t, goodId);
    });
  };
  R.stockProfile = function (id) { var k = G.BALANCE.commerce.supply, g = G.GOOD[id]; return k.goods[id] || k.cats[g.cat] || k.default; };
  /** 유럽에서 먼 산지는 공급 한도를 늘린다 (G.BALANCE.commerce.supply.farK) — 희귀품(farRareCap 이하)은 그대로 */
  R.farStockK = function (c, id) {
    var sk = G.BALANCE.commerce.supply, far = sk.farK; if (!far || !c || !G.REGION_DIST[c.region]) return 1;
    if (R.stockProfile(id).cap <= (sk.farRareCap == null ? 0.4 : sk.farRareCap)) return 1;
    var d = Math.min(G.REGION_DIST[c.region][0], G.REGION_DIST[c.region][1], G.REGION_DIST[c.region][2]);
    return far[Math.min(far.length - 1, d)] || 1;
  };
  R.stockCapacity = function (c, id, baseOnly) {
    if (G.Sakoku && G.Sakoku.tradeBlock(c, id, 'buy')) return 0;
    var k = MK(), sk = G.BALANCE.commerce.supply;
    var cap = (k.stock[0] + c.size * k.stock[1]) * R.stockProfile(id).cap * (R.isRelay(c, id) ? R.relayStockK(c, id) : 1) *
      (G.Econ ? G.Econ.mult(c, id, 'stock') : 1) * (G.TradeFleet ? G.TradeFleet.mult(c, id, 'stock') : 1) /
      (G.Era && G.Era.source ? G.Era.source(c, id) : 1) * (G.Sakoku ? G.Sakoku.stock(c) : 1) * R.farStockK(c, id) * (G.Influence ? G.Influence.mult(c, id, 'stock') : 1);   // 항구 영향도: 재고가 는다
    return Math.round(Math.max(sk.goods[id] ? sk.rareMin : sk.min, cap) * (baseOnly ? 1 : 1 + R.projectEffect(c, 'stock')));
  };
  R.stockRate = function (c, id) { return R.stockCapacity(c, id, true) / R.stockProfile(id).days * (1 + R.projectEffect(c, 'recovery')); };
  R.supplyInfo = function (c, id) {
    var st = mg(R.market(c.id), id), cap = R.stockCapacity(c, id), rate = R.stockRate(c, id);
    if (st.stockOut == null) st.stockOut = cap * Math.min(0.95, st.dep * 0.9);
    if (cap > 0) st.stockOut = Math.min(cap, st.stockOut); // 사건으로 한도가 줄어도 품귀 부채가 여러 해 쌓이지 않게 한다.
    var q = Math.max(0, Math.floor(cap - st.stockOut));
    return { qty: q, cap: cap, perDay: rate, fullDays: rate ? Math.ceil(Math.max(0, st.stockOut) / rate) : null };
  };
  R.supply = function (c, goodId) { return R.supplyInfo(c, goodId).qty; };
  R.maybeMarketEvent = function (c) {
    var m = R.market(c.id), S = R.S();
    if (m.ev) return;
    var r = U.makeRng((c.id * 131 + Math.floor(S.day / 90) * 17) >>> 0);
    if (r() < 0.22) { var keys = Object.keys(EVENTS); m.ev = keys[Math.floor(r() * keys.length)]; m.evEnd = S.day + 40 + Math.floor(r() * 80); }
  };

  // ---------------------------------------------------------------- misc formulas
  R.hireCost = function (c) { return Math.round((c.region <= 2 ? 12 : 18) * (1 + c.size * 0.1) * R.priceLevel(c, 'wage')); };
  /** 물·자재 한 통 값 */
  R.waterCost = function (c) { return Math.max(1, Math.round(R.supplyBase(c) * ((G.BALANCE && G.BALANCE.waterPrice) || 0.5) * R.priceLevel(c, 'food'))); };
  R.matCost = function (c) { return Math.max(2, Math.round(R.supplyBase(c) * ((G.BALANCE && G.BALANCE.matPrice) || 3) * (R.facilities(c).shipyard ? 0.85 : 1) * R.catIndex(c, 'misc') * R.priceLevel(c, 'ship'))); };
  // ---------------------------------------------------------------- 의뢰의 날수·기한·보수 (G.BALANCE.quest — 2026-11-07 베타 피드백 #156)
  R.questK = function () { return (G.BALANCE && G.BALANCE.quest) || { refSpeed: 0.75, slack: 1.5, port: 10, supplyK: 3, refCrew: 40, quarrySea: 0.55, quarryBattle: 0.65 }; };
  var routeCache = {};
  function seaPt(c) {
    if (c.dock) return [c.dock[1], c.dock[0]];
    if (c.port || !G.Nav || !G.Nav.nearestSea) return [c.lon, c.lat];
    return G.Nav.nearestSea(c.lon, c.lat, 16) || [c.lon, c.lat];      // 내륙 도시는 가장 가까운 바닷가까지
  }
  /** 두 도시 사이의 실제 뱃길 길이(°) — 길을 못 찾으면 직선거리 × 1.4 */
  R.routeLen = function (a, b) {
    var key = (a.id != null ? a.id : a.lon + ',' + a.lat) + '>' + (b.id != null ? b.id : b.lon + ',' + b.lat);
    if (routeCache[key] != null) return routeCache[key];
    var straight = G.Geo.dist(a.lon, a.lat, b.lon, b.lat) * 1.4, L = null;
    if (G.Nav && G.Nav.ready && G.Nav.ready()) {
      var p0 = seaPt(a), p1 = seaPt(b), p = (G.Nav.seaPath || G.Nav.path)(p0[0], p0[1], p1[0], p1[1], 4e6);
      if (p) { L = 0; for (var i = 1; i < p.length; i++) L += Math.hypot(G.Geo.wrapLon(p[i][0] - p[i - 1][0]), p[i][1] - p[i - 1][1]); }
      routeCache[key] = L != null ? Math.max(L, straight / 1.4) : straight;
      return routeCache[key];
    }
    return straight;                                                     // 지도를 아직 못 읽었으면 어림 (적어 두지 않는다)
  };
  /* 뱃길 길이를 뒤에서 미리 재 둔다 — 도시의 「할 일」·조합 게시판이 새 의뢰의 뱃길을 한꺼번에 찾느라 거리가 0.3~0.7초 멈추던 것 (2026-12-17).
     R.routeLen과 같은 길을 같은 식으로 재되 G.FX.loop.routeWarmMs씩 나눠 찾고, 다 찾으면 같은 표(routeCache)에 적는다.
     다 되기 전에 R.routeLen이 불리면 예전처럼 그 자리에서 찾는다(값은 같다). */
  function routeKey(a, b) { return (a.id != null ? a.id : a.lon + ',' + a.lat) + '>' + (b.id != null ? b.id : b.lon + ',' + b.lat); }
  function* routeLenSteps(a, b) {
    var key = routeKey(a, b);
    if (routeCache[key] != null) return;
    var p0 = seaPt(a), p1 = seaPt(b), p = yield* G.Nav.seaPathSteps(p0[0], p0[1], p1[0], p1[1], 4e6);
    if (routeCache[key] != null) return;                                 // 그 사이 R.routeLen이 먼저 쟀다
    var straight = G.Geo.dist(a.lon, a.lat, b.lon, b.lat) * 1.4, L = null;
    if (p) { L = 0; for (var i = 1; i < p.length; i++) L += Math.hypot(G.Geo.wrapLon(p[i][0] - p[i - 1][0]), p[i][1] - p[i - 1][1]); }
    routeCache[key] = L != null ? Math.max(L, straight / 1.4) : straight;
  }
  var warmJobs = [], warmBy = {}, warmOn = false, warmBudget = 0;
  function warmReady() { return !!(G.Nav && G.Nav.ready && G.Nav.ready() && G.Nav.seaPathSteps); }
  function warmPump() {
    var until = performance.now() + (warmBudget || (G.FX.loop && G.FX.loop.routeWarmMs) || 4), job, part;
    while ((job = warmJobs[0])) {
      try {
        if (!job.steps) job.steps = routeLenSteps(job.a, job.b);
        do { part = job.steps.next(); } while (!part.done && performance.now() < until);
      } catch (e) { console.warn('[뱃길 미리 재기]', e); part = { done: true }; }   // 못 재면 R.routeLen이 예전처럼 잰다
      if (!part.done) break;
      warmJobs.shift(); delete warmBy[job.key];
      job.done.forEach(function (f) { f(); });
      if (performance.now() >= until) break;
    }
    // 토막 사이는 타이머로 쉰다 — 곧바로 이으면(MessageChannel) 화면 갱신이 몇 초씩 밀렸다 (2026-12-17 측정)
    if (warmJobs.length) setTimeout(warmPump, 0); else { warmOn = false; warmBudget = 0; }
  }
  /** 이 뱃길 길이를 이미 재 두었나 (지도를 못 읽었으면 잴 것이 없으니 true) */
  R.routeKnown = function (a, b) { return !warmReady() || routeCache[routeKey(a, b)] != null; };
  /** pairs = [[a, b], …]의 뱃길 길이를 뒤에서 재 둔다. 다 재면 풀리는 Promise. budgetMs를 주면 한 번에 그만큼씩(준비 화면에서는 넉넉히) */
  R.routeWarm = function (pairs, budgetMs) {
    var waits = [];
    if (warmReady()) (pairs || []).forEach(function (p) {
      var a = p[0], b = p[1]; if (!a || !b) return;
      var key = routeKey(a, b); if (routeCache[key] != null) return;
      var job = warmBy[key];
      if (!job) { job = warmBy[key] = { key: key, a: a, b: b, steps: null, done: [] }; warmJobs.push(job); }
      waits.push(new Promise(function (res) { job.done.push(res); }));
    });
    if (budgetMs != null) warmBudget = budgetMs;
    if (warmJobs.length && !warmOn) { warmOn = true; setTimeout(warmPump, 0); }
    return Promise.all(waits).then(function () {});
  };
  /** 아직 재고 있는 뱃길 수 (시험용) */
  R.routeWarming = function () { return warmJobs.length; };
  /** 초심자 함대가 a에서 b까지 가는 날수 — 지금 함대가 더 느리면(호위하는 상선 등) 그 선속으로. v를 주면 그 선속(°/일)으로 */
  R.questDays = function (a, b, v) {
    var K = R.questK(), sp = v || K.refSpeed;
    if (!v && G.Plan && G.Plan.avgSpeed && R.S() && R.S().fleet && R.S().fleet.ships.length) sp = Math.min(sp, G.Plan.avgSpeed());
    return Math.max(3, Math.ceil(R.routeLen(a, b) / Math.max(0.2, sp)));
  };
  /** 뱃길 날수 → 기한 (초심자가 보급·날씨·길 헤맴을 겪어도 닿게) */
  R.questDeadline = function (tripDays) { var K = R.questK(); return Math.ceil(tripDays * K.slack + K.port); };
  /** 하루 식량·물 값 (c 항구 값 · 선원은 지금 선원·최저 인원·refCrew 가운데 큰 수) */
  R.supplyDay = function (c) {
    var f = R.S().fleet, crew = Math.max(f ? f.crew : 0, f && f.ships.length ? R.crewMin() : 0, R.questK().refCrew);
    return R.dailyUse(crew) * (R.supplyCost(c) + R.waterCost(c));
  };
  /** 의뢰 보수의 바닥: days일 동안의 식량·물 값 × supplyK (10닢 단위로 올림) */
  R.questFloor = function (days, c) { return Math.ceil(R.supplyDay(c) * days * R.questK().supplyK / 10) * 10; };
  /** 보급품 한 통 값 (k = food·water·mat) */
  R.supplyPrice = function (c, k) { return k === 'mat' ? R.matCost(c) : k === 'water' ? R.waterCost(c) : R.supplyCost(c); };
  // 보급을 줄여 되팔 때 싼 항구에서 사서 비싼 항구에서 되팔면 남던 것 — 산 값(평균)을 적어 두고 그 값을 넘지 않게 (QA 2026-10-23)
  /** 실은 보급품의 평균 산 값 (옛 저장·적은 것이 없으면 이 항구 값) */
  R.supplyPaid = function (c, k) { var p = R.S().fleet.paid; return p && p[k] > 0 ? p[k] : R.supplyPrice(c, k); };
  /** 보급품을 before → after 통으로 늘리며 한 통에 unit닢을 냈다: 평균 산 값을 고친다 */
  R.notePaid = function (c, k, before, after, unit) {
    var f = R.S().fleet; before = Math.max(0, before || 0); if (!(after > before)) return;
    var old = R.supplyPaid(c, k), p = f.paid || (f.paid = {});
    p[k] = (old * before + unit * (after - before)) / after;
  };
  /** 줄여서 내릴 때 한 통에 돌려받는 값 (산 값과 이 항구 값 가운데 싼 쪽 × refund) */
  R.supplyBack = function (c, k, refund) { return Math.min(R.supplyPaid(c, k), R.supplyPrice(c, k)) * refund; };
  /** 보급품 한 통의 바탕값 (물가 전, 반올림 전) */
  R.supplyBase = function (c) { return (c.region <= 2 ? 2 : 3) * (1 - 0.06 * R.investLv(c.id)); };
  R.supplyCost = function (c) { return Math.max(1, Math.round(R.supplyBase(c) * R.priceLevel(c, 'food'))); }; // per 통 — 물가(식량)를 따른다
  R.innCost = function (c) { return Math.round((8 + c.size * 6) * R.priceLevel(c, 'inn')); };
  R.surveyRange = function () { return [0.9, 1.4, 1.9, 2.6][R.skill('survey')] + (G.Ships && G.Ships.fleetHas('scout') ? 0.4 : 0) + (G.Cabins ? G.Cabins.fx('lookout', 'lookout') : 0); };   // 파수대에 사람을 올리면 더 멀리 본다
  /** 모든 것을 잃고 고향에서 다시 시작할 때의 함대 (몸값을 치르고 풀려났을 때, 선원이 전멸해 뒤를 이었을 때).
      lost: 잃은 기함 종류 — 그보다 좋은 배를 거저 받지는 않는다 (바르카를 잃고 카라벨을 받던 것) */
  R.restartFleet = function (lost) {
    var B = G.BALANCE || {}, id = B.restartShip || 'caravel', L = lost && G.SHIP[lost];
    if (L && L.price < G.SHIP[id].price) id = L.id;
    var sh = R.newShip(id, U.pick(G.SHIP_NAMES)); sh.guns = { type: 'saker', n: 2 };
    return { ships: [sh], crew: Math.max(sh.crewMin, Math.min(sh.crewMax, 12)), food: 10, water: 10, mat: B.matStart || 10, cargo: {}, fatigue: 0, discipline: 60, daysOut: 0, sick: 0, scurvy: 0, rats: 0 };
  };
  R.fameTitle = function (f) {
    var B = G.BALANCE, i = 0;
    while (i < B.fameTitles.length && f >= B.fameTitles[i]) i++;
    return B.fameTitleNames[i];
  };
})(window.G = window.G || {});
