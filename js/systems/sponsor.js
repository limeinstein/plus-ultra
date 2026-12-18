/* Sponsors: audience, proposals, contracts, reporting. (DKJ3-style negotiation loop, original lines) */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, A = G.Art;
  var SP = {};
  G.Sponsor = SP;
  function S() { return G.Game.state; }
  /* 시대에 따라 바뀌는 직함 (2026-11-23 — 도쿠가와 시대에도 「무로마치 쇼군」이던 것)
     sp.eraTitles = [[해, 직함], …]: 그 해부터 그 직함으로 보인다. sp.title을 읽는 곳(건물·대화·소식·수첩)이 모두 그대로 따른다 */
  (G.SPONSORS || []).forEach(function (sp) {
    if (!sp.eraTitles || sp.__eraTitle) return;
    var base = sp.title;
    Object.defineProperty(sp, '__eraTitle', { value: true });
    Object.defineProperty(sp, 'title', { configurable: true, enumerable: true,
      get: function () { var s = G.Game && G.Game.state, y = s && s.date ? s.date.y + ((s.date.m || 1) - 1) / 12 : 0, t = base; sp.eraTitles.forEach(function (e) { if (y >= e[0]) t = e[1]; }); return t; },
      set: function (v) { base = v; } });
  });

  /** 대가 바뀌는 해에 소수를 쓰면 달까지 본다 (1520.5 = 1520년 7월부터 — 아즈텍 황제). 정수만 쓰면 예전과 같다 */
  function yearOf(date) { return date.y + ((date.m || 1) - 1) / 12; }
  SP.yearOf = yearOf;
  SP.holder = function (sp, date) {
    var h = sp.holders[SP.holderIndex(sp, date)];
    return h ? h[2] : null;
  };
  SP.present = function (sp) { return !!SP.holder(sp); };
  /* 자리가 빈 동안 맺어 둔 계약 (2026-10-25 버그 수정 — 브라간사 공작과 계약하고 돌아왔더니 오포르토에 저택이 없어 보고하지 못했다)
     후원자 자리가 비면(sp.holders 사이의 틈 · 마지막 사람 뒤) 건물이 사라져, 그 후원자와 맺은 계약을 보고할 곳이 없었다.
     → 그 후원자와 계약 중이면 저택(왕궁)은 그대로 남고, 집사(시종장)가 가문(왕실)을 대신해 보고를 받고 사례를 치른다.
     왜 비었는지는 SP.VACANCY 에 적어 두면 집사가 들려준다 (없으면 「자리를 이을 분이 아직 정해지지 않았다」) */
  SP.VACANCY = {
    pt_braganza: [[1483, 1497, '1483년 6월, 국왕 주앙 2세께서 반역의 죄를 물어 페르난두 2세 공작님을 에보라에서 처형하시고 공작령을 왕실로 거두셨습니다. 어린 도련님들은 카스티야로 몸을 피하셨지요. 마누엘 왕께서 즉위하시면 자이미 도련님이 돌아와 공작 자리를 잇게 됩니다 — 그때까지 이 집은 제가 지킵니다.']]
  };
  function yNow(date, sp) {
    date = date || S().date;
    return sp.regionalCourt || sp.governorOffice || (sp.historicalCourt && (sp.earlyCourt || G.CourtHistory.inPeriod(date))) ? G.CourtHistory.time(date) : yearOf(date);
  }
  /** 지금 비어 있는 자리의 앞 사람(마지막으로 자리에 있던 사람)과 다음 사람 — holders 항목 그대로 (없으면 null) */
  SP.lastHolder = function (sp, date) { var y = yNow(date, sp), best = null; sp.holders.forEach(function (h) { if (h[1] <= y && (!best || h[1] > best[1])) best = h; }); return best; };
  SP.nextHolder = function (sp, date) { var y = yNow(date, sp), best = null; sp.holders.forEach(function (h) { if (h[0] > y && (!best || h[0] < best[0])) best = h; }); return best; };
  /** 빈 자리의 사연 — SP.VACANCY 에 적은 말, 없으면 앞 사람이 언제 세상을 떠났는지(물러났는지)와 뒤를 이을 사람이 있는지로 (2026-10-25) */
  SP.vacancyNote = function (sp, date) {
    var y = yNow(date, sp), L = SP.VACANCY[sp.id] || sp.vacancy || [];
    for (var i = 0; i < L.length; i++) if (y >= L[i][0] && y < L[i][1]) return L[i][2];
    var last = SP.lastHolder(sp, date), next = SP.nextHolder(sp, date);
    if (!last) return null;
    var nm = last[2], gen = last[4] === 'g' || nm === sp.title;
    var t = gen ? '' : nm + ' ' + SP.honor(sp) + '께서 ' + Math.floor(last[1]) + '년에 ' + (last[4] === 'x' ? '자리에서 물러나셨습니다.' : '세상을 떠나셨습니다.') + ' ';
    return t + (next ? '뒤를 이으실 분은 아직 정해지지 않았습니다.' : '이제 그 자리를 이으실 분은 없습니다.');
  };
  /** 자리는 비었지만 이 후원자와 계약 중이다 — 집사가 대신 맞는다 */
  SP.caretaker = function (sp) { var s = S(); return !!(sp && s && !SP.present(sp) && s.contract && s.contract.sponsor === sp.id); };
  /** 후원자의 도시가 사라졌다(테노치티틀란 1521 · 뉴암스테르담 1664 …): 보고할 곳이 없으니 계약을 없던 일로 — 선금은 그대로, 빌린 배는 제독의 배가 된다.
      해가 바뀔 때 (js/systems/succession.js SC.year). 처리했으면 소식 한 줄 */
  SP.orphanContract = function () {
    var s = S(), k = s && s.contract; if (!k) return null;
    var sp = G.SPONSOR[k.sponsor], c = sp && G.CITY_DATA[sp.city];
    if (sp && c && R.cityExists(c)) return null;
    var keep = null;
    if (k.loan) {
      var all = s.fleet.ships.slice(); for (var cid in (s.moored || {})) all = all.concat(s.moored[cid] || []);
      all.forEach(function (sh) { if (sh.uid === k.loan) { delete sh.loan; keep = sh; } });
    }
    s.contract = null;
    var who = sp ? sp.title : '후원자', place = c ? c.name : '그 도시';
    var text = who + U.jx(who, '과/와') + ' 맺은 계약은 ' + place + U.jx(place, '이/가') + ' 사라져 보고할 곳이 없어졌다 — 없던 일이 되었다. 받은 선금은 돌려주지 않아도 된다.' + (keep ? ' 빌린 ' + keep.name + '호는 이제 제독의 배다.' : '');
    G.State.log(text);
    return { icon: 'seal', text: text };
  };
  /** 건물이 보이는가: 주인이 있거나, 자리가 비었어도 계약 중이면 */
  SP.open = function (sp) { return !!sp && (SP.present(sp) || SP.caretaker(sp)); };
  /** 0-based index of the current title holder in sp.holders (-1 when vacant) */
  SP.holderIndex = function (sp, date) {
    if (sp.regionalCourt && G.RegionalPalaces.displaced(sp, date)) return -1;
    if (sp.governorOffice && G.Governors.displaced(sp, date)) return -1;
    var retained = !date && G.Medici && G.Medici.storyHolder(sp);
    if (retained) { var idx = sp.holders.findIndex(function (h) { return h[2] === retained; }); if (idx >= 0) return idx; }
    var y = yNow(date, sp);
    for (var i = 0; i < sp.holders.length; i++) { var h = sp.holders[i]; if (y >= h[0] && y < h[1]) return i; }
    var last = sp.holders[sp.holders.length - 1];
    if (!date && last && y >= last[1] && G.Story) {
      var s = S();
      if (G.Story.keepsPerson(sp, s) && !(sp.song && s.song.noSponsor)) return sp.holders.length - 1;
    }
    return -1;
  };
  SP.holderName = function (sp) { return SP.holder(sp) || sp.title; };
  SP.rel = function (id) { var s = S(); return s.sponsors[id] || (s.sponsors[id] = { trust: 20, done: 0, fail: 0, anger: 0, met: 0 }); };
  var HONOR = { king: '폐하', pope: '성하', gov: '각하', noble: '각하', priest: '신부님', official: '각하', scholar: '박사님', merchant: '회장님' };
  SP.honor = function (sp) {
    if (sp.governorOffice && SP.holder(sp) === '총독부 접견 서기관') return '님';
    if (G.CourtHistory && G.CourtHistory.civilOffice(sp)) return '각하';
    if (sp.honor) return sp.honor;
    if (/왕비|왕대비/.test(SP.holder(sp) || '')) return '전하';
    return HONOR[sp.type] || '님';
  };
  /** 후원자 얼굴: 흉상(portrait) + 무릎상(half — portraits/sponsors/<그림>_half, 있을 때만) */
  SP.face = function (sp, pose) {
    var who;
    if (SP.present(sp)) {
      who = { name: SP.holderName(sp), portrait: A.sponsorSpec(sp, SP.holderIndex(sp), pose), lang: SP.langLv(sp), li: SP.langLi(sp) };
      if (!needsSponsorAudience(sp) && !who.lang) who.lang = 4;
    } else {
      who = SP.butler(sp);
      who.name = SP.stewardName(sp);
    }
    who.half = G.Img.chain.matchedHalf(A.portraitKeys(who.portrait));
    return who;
  };
  function playerFace() { var p = S().player; return { name: p.name, rigId: 'player', portrait: p.portrait, half: G.Img.chain.heroHalf() }; }
  /** 후원자와 마주 보는 대화 (왼쪽 제독 · 오른쪽 후원자). 두 사람 다 무릎상이 있으면 서 있는 모습으로 크게 */
  SP.speaker = function (sp, pose) {
    var o = SP.face(sp, pose); o.layout = 'duo'; o.side = 'right'; o.partner = playerFace(); o.emotion = 'neutral';
    return o;
  };
  // 사건의 접견은 그때의 인물이 맡는다. 같은 궁정에서 새 군주의 접견도 진행할 수 있다.
  SP.storySpeaker = function (sp, name) {
    var i = sp.holders.findIndex(function (h) { return h[2] === name; });
    if (i < 0) return SP.speaker(sp);
    var portrait = A.sponsorSpec(sp, i);
    return { name: name, portrait: portrait, half: G.Img.chain.matchedHalf(A.portraitKeys(portrait)),
      lang: 3, layout: 'duo', side: 'right', partner: playerFace(), emotion: 'neutral' };
  };
  /** 같은 자리에서 제독이 하는 말 */
  SP.me = function (sp, pose) {
    var o = playerFace(); o.layout = 'duo'; o.side = 'left'; o.partner = SP.face(sp, pose); o.emotion = 'neutral'; o.choiceSide = 'left';
    return o;
  };
  SP.langLv = function (sp) { return Math.max(R.lang(sp.lang), R.cityLang(G.CITY_DATA[sp.city]).lv); };
  /** 후원자와 나누는 말: 후원자의 말과 그 도시의 말 가운데 일행이 더 잘하는 쪽 */
  SP.langLi = function (sp) { var a = sp.lang, b = G.CITY_DATA[sp.city].lang; return a == null ? b : b == null ? a : (R.lang(b) > R.lang(a) ? b : a); };
  /** 빈 자리를 지키는 사람 — 왕궁은 시종장, 귀족·상인 집안은 집사, 관청은 서기관, 학자·설교자는 제자 */
  SP.stewardKind = function (sp) {
    if (sp.bld === 'palace' || sp.type === 'king' || sp.type === 'pope') return 'chamber';
    if (sp.type === 'official' || sp.type === 'gov') return 'clerk';
    if (sp.type === 'scholar' || (sp.type === 'priest' && !/주교|추기경|대주교/.test(sp.title))) return 'pupil';
    if (sp.type === 'priest') return 'cleric';
    if (sp.type === 'merchant') return 'manager';
    return 'butler';
  };
  SP.stewardName = function (sp) {
    var k = SP.stewardKind(sp), last = SP.lastHolder(sp), nm = last && last[4] !== 'g' && last[2] !== sp.title ? last[2].replace(/\s*\([^)]*\)/g, '') : null;
    if (k === 'chamber') return sp.title + '의 시종장';
    if (k === 'clerk') return sp.title + ' 관저의 서기관';
    if (k === 'pupil') return (nm || sp.title) + '의 제자';
    if (k === 'cleric') return sp.title + '의 서기 신부';
    if (k === 'manager') return sp.title + '의 지배인';
    return sp.title + ' 가의 집사';
  };
  SP.butler = function (sp) { var c = G.CITY_DATA[sp.city]; return { name: '집사', portrait: A.withImg(A.npcSpec('butler_' + sp.id, 'keeper', G.Img.folkStyle(c)), G.Img.chain.npc('butler', c)), lang: SP.langLv(sp), li: SP.langLi(sp) }; };
  SP.palaceGuard = function (c) {
    var portrait = A.withImg(A.npcSpec('pg' + c.id, 'soldier', G.Img.folkStyle(c)), G.Img.chain.npc('guard', c));
    return { name: '위병', portrait: portrait, lang: R.cityLang(c).lv, li: c.lang };
  };
  SP.fameNeed = function (sp) { return G.BALANCE.sponsorAudienceFame[sp.pw] || 0; };
  // ---------------------------------------------------------------- 말투 (js/data/sponsorvoice.js) · 성품
  function femRe() { return G.SPONSOR_FEMALE || /이사벨|엘리자베스|여왕|왕비|왕대비|공작부인|여제|수녀/; }
  SP.female = function (sp) {
    var h = sp.holders[SP.holderIndex(sp)];
    return h && h[5] ? h[5] === 'f' : femRe().test(h ? h[2] : sp.title);
  };
  SP.eastRuler = function (sp) { return sp.type === 'king' && /^(kr|cn|sm|jp|vn)_/.test(sp.id); };
  /** 동아시아 군주는 여제와 수렴청정 중인 왕후의 말씨를 따로 둔다. */
  SP.voiceKey = function (sp) {
    if (!SP.present(sp)) return 'official';   // 빈 자리: 집사·시종장·서기관이 대신 말한다 (높임말 — SP.caretaker)
    if (SP.eastRuler(sp)) return SP.female(sp) || /수렴청정/.test(SP.holder(sp)) ? 'eastQueen' : 'eastKing';
    if (sp.voice) return sp.voice;
    if (SP.female(sp)) return sp.type === 'king' ? 'king' : 'queen';    // 여왕(군주)은 군주의 말투, 왕비·귀부인은 해요체
    return (G.SPONSOR_VOICE_OF || {})[sp.type] || 'noble';
  };
  /** 후원자의 한마디. ctx의 값이 {키}에 들어간다 ({x|을/를} 조사 붙임, {^x|을/를} 조사만) */
  /** 무엇을 찾았는지에 맞춘 한마디 — 식물은 「그런 짐승이…」가 아니라 cat_plant (2026-10-29) */
  SP.catLine = function (sp, d) { return (G.Disc.isPlant && G.Disc.isPlant(d) && SP.line(sp, 'cat_plant')) || SP.line(sp, 'cat_' + d.cat); };
  SP.line = function (sp, key, ctx) {
    var VV = G.SPONSOR_VOICE || {}, v = VV[SP.voiceKey(sp)] || {}, t = v[key];
    if (t == null) t = (VV.noble || {})[key];
    if (t == null) return '';
    if (Array.isArray(t)) t = U.pickFresh(SP.voiceKey(sp) + ':' + key, t);     // 바로 앞에 한 말은 되풀이하지 않는다
    if (SP.voiceKey(sp) === 'merchant' && G.R.heroCall('나리') !== '나리') t = t.replace(/나리/g, G.R.heroCall('나리'));   // 상인은 제독을 「나리」라 부른다 — 여성 제독은 「아씨」
    ctx = ctx || {};
    var base = { p: S().player.name, me: SP.holderName(sp), I: (G.SPONSOR_SELF || {})[sp.id] || '짐', bro: sp.type === 'pope' ? (G.R.heroFemale() ? '딸' : '아들') : (G.R.heroFemale() ? '자매' : '형제') };
    return t.replace(/\{(\^?)(\w+)(?:\|([^}]+))?\}/g, function (m, only, k, pair) {
      var val = ctx[k] != null ? ctx[k] : base[k];
      val = val == null ? '' : String(val);
      if (!pair) return val;
      return only ? U.jx(val, pair) : val + U.jx(val, pair);
    });
  };
  /** 다시 만났을 때의 인사·한담: 얼굴의 성격형 말을 섞는다 (js/systems/persona.js). 자리가 비었거나 제 이야기가 따로 있는 지방 군주는 원래 말 */
  function personaLine(sp, from, to) {
    if (!G.Persona || sp.regionalRuler || !SP.present(sp)) return '';
    var L = G.Persona.lord(A.sponsorSpec(sp, SP.holderIndex(sp)), SP.voiceKey(sp));
    return L ? U.pickFresh('sp:ps:' + sp.id + from, L.slice(from, to)).replace(/\{p\}/g, S().player.name) : '';
  }
  var greeted = {};   // 성격형 맞이는 한 사람에 하나라 이어서 두 번 하지 않는다
  SP.again = function (sp) {
    var t = !greeted[sp.id] && G.Persona && G.Persona.chance('sponsorGreet') && personaLine(sp, 0, 1);
    greeted[sp.id] = !!t;
    return t || SP.line(sp, 'greetAgain');
  };
  SP.small = function (sp) { return personaLine(sp, 1, 3); };
  /** 성품 (G.SPONSOR_TEMPERS): 자료에 정했으면 그것, 아니면 자리와 그 대(代) 사람으로 정해진다 */
  SP.temper = function (sp) {
    if (sp.temper) return sp.temper;
    var keys = Object.keys(G.SPONSOR_TEMPERS || {});
    if (!keys.length) return null;
    return keys[Math.abs(U.strHash(sp.id + '|' + (SP.holder(sp) || ''))) % keys.length];
  };
  SP.temperOf = function (sp) { var t = SP.temper(sp); return t ? G.SPONSOR_TEMPERS[t] : null; };
  SP.is = function (sp, t) { return SP.temper(sp) === t; };
  /** 세계일주를 제안할 수 있는가: 명성 3000, 그리고 아프리카 남단·말라카 해협·신세계 해협이 세상에 알려진 뒤 */
  SP.CIRC_NEED = ['capegood', 'malacca', 'newstrait'];
  SP.circReady = function () {
    var s = S();
    if (s.player.fame < 3000 || G.Disc.foundByMe('circum') || s.flags.circDone) return false;
    return SP.CIRC_NEED.every(function (id) { return G.Frontier && G.Frontier.known ? G.Frontier.known(id) : G.Disc.foundByMe(id); });
  };

  SP.isRivalNation = function (sp) {
    var n = S().player.nation;
    return (n === 'PT' && sp.nation === 'ES') || (n === 'ES' && sp.nation === 'PT');
  };

  // ---------------------------------------------------------------- audience (palace / mansion)
  // 명성이 내려가도 왕명·특명을 맡겼거나 특사를 기다리는 궁정에는 들어갈 수 있다.
  function royalBusiness(sp) {
    var task = G.Court && G.Court.task(), p = G.Princess && G.Princess.st(), cl = G.Colony && G.Colony.st();
    if (task && (task.sp === sp.id || G.Court.missionAt(sp))) return true;
    if (p && !p.end && p.sp === sp.id) return true;
    if (cl && cl.call && cl.call.sp === sp.id) return true;
    var reward = cl && G.Colony.rewardSponsor();
    if (reward && reward.id === sp.id) return true;
    if (G.Barb && G.Barb.callDue(sp)) return true;
    if (G.Tudor && (G.Tudor.envoyAudience(sp) || G.Tudor.knightDue(sp) || G.Tudor.calaisDue(sp))) return true;
    return !!(G.Medici && G.Medici.kingAudience(sp));
  }

  // 선대와 친분이 깊었던 바로 그 사람에게만 적용한다. 가문 명성을 본인 명성에 더하지 않는다.
  SP.audienceNeed = function (sp) {
    if (!needsSponsorAudience(sp) && sp.bld !== 'palace') return 0;
    var need = SP.fameNeed(sp), rel = S().sponsors[sp.id], sc = G.BALANCE.succession;
    if (S().player.generation > 1 && rel && rel.parentTrust >= sc.parentTrust && rel.parentHolder &&
        rel.parentHolder === G.Succession.curKey(sp)) return Math.ceil(need * sc.heirFameRatio);
    return need;
  };
  SP.familyGreeting = function (sp) {
    var s = S(), need = SP.audienceNeed(sp);
    if (!need || s.player.fame < need || s.player.fame >= SP.fameNeed(sp)) return '';
    var prev = (s.lineage || []).find(function (e) { return e.gen === s.player.generation - 1; });
    var parent = prev ? (prev.sex === 'f' ? '어머니' : '아버지') : '선대 제독';
    return SP.line(sp, 'greetFamily', { parent: parent });
  };
  // 성문 배경과 실제 접견에서 같은 기준을 쓴다. 기존 계약 보고와 왕실의 부름은 명성이 낮아도 허용한다.
  SP.fameRefusal = function (sp) {
    var s = S(), fame = s.player.fame || 0, need = SP.audienceNeed(sp);
    if (fame >= need) return null;
    var own = s.contract && s.contract.sponsor === sp.id;
    if (own && !s.contract.small) return null;
    var role = 'butler';
    if (!needsSponsorAudience(sp)) {
      if (royalBusiness(sp)) return null;
      role = !own && fame < G.BALANCE.palaceChamberlainFame ? 'guard' : 'chamber';
    }
    return { need: need, role: role, errand: !!own };
  };
  /** 접견이 허락되면 참을 돌려준다. */
  SP.audience = async function (sp) {
    var s = S(), rel = SP.rel(sp.id), bt = SP.butler(sp);
    if (!SP.present(sp)) {        // 빈 자리: 계약 중이면 집사가 대신 맞고, 아니면 돌려보낸다
      if (!SP.caretaker(sp)) { await UI.say('주인께서는 지금 계시지 않습니다. 돌아가 주십시오.', bt); return false; }
      var stw = SP.speaker(sp), note = SP.vacancyNote(sp), sk = SP.stewardKind(sp);
      var org = sp.type === 'pope' ? '교황청' : sk === 'chamber' ? (sp.type === 'king' ? '왕실' : '궁정') : sk === 'clerk' ? '관청' : sk === 'cleric' ? '교구' : sk === 'manager' ? '상회' : '가문';
      var keep = sk === 'pupil' ? '하지만 선생님께서 맺으신 약속은 제자인 제가 지키겠습니다. 보고는 제가 받고, 약속한 사례도 선생님이 남기신 돈으로 치러 드리지요.'
        : '하지만 맺으신 계약은 ' + org + U.jx(org, '이/가') + ' 지킵니다. 보고는 제가 대신 받아, 약속한 사례도 ' + org + '에서 치러 드리지요.';
      await UI.say(sp.title + ' 일로 오셨군요. …안타깝게도 지금 ' + (sk === 'chamber' ? '이 궁에는' : sk === 'clerk' ? '이 관저에는' : '이 집에는') + ' 주인이 계시지 않습니다.\f' + (note || '자리를 이을 분이 아직 정해지지 않았습니다.') + '\f' + keep, stw);
      rel.met = (rel.met || 0) + 1;
      return true;
    }
    if (rel.banned && U.dateNum(s.date) < rel.banned) { await UI.say('만날 수 없는 사람은 만날 수 없습니다. 돌아가 주십시오.', bt); return false; }
    var publicCourt = !needsSponsorAudience(sp);
    if (!publicCourt && SP.langLv(sp) === 0) { await UI.say('……', bt); await G.Scenes.city.mate('말이 통하지 않아서 상대해 주지 않았습니다.'); return false; }
    var refusal = SP.fameRefusal(sp);
    if (refusal) {
      var need = refusal.need, guard = refusal.role === 'guard';
      if (guard) bt = SP.palaceGuard(G.CITY_DATA[sp.city]);
      if (refusal.role === 'chamber') bt.name = SP.stewardName(sp);
      if (publicCourt) bt.lang = 4;
      // 명성이 모자라 만나지 못해도, 작은 일거리는 집사를 통해 맡고 보고할 수 있다
      if (refusal.errand && G.Errand) {
        await UI.say('주인께서 맡기신 일 말씀이시군요. 제가 대신 받아 전해 드리지요.', bt);
        await G.Errand.report(sp, bt);
        return false;
      }
      if (publicCourt) {
        bt.raw = true;
        var line = guard ? '멈추시오! 그대의 명성으론 아직 이 문을 지날 수 없소.'
          : '제독님, 송구하오나 아직은 알현을 주선할 수 없습니다.';
        if (G.I18N && !G.I18N.isKo()) line = '명성치가 모자랍니다.';
        await UI.say(line + ' (필요 명성 ' + U.num(need) + ')', bt);
        return false;
      }
      await UI.say('죄송하지만, ' + SP.holderName(sp) + ' ' + SP.honor(sp) + '께서는 바쁘셔서 만나실 수 없습니다. 다른 날에 와 주십시오.', bt);
      UI.toast('명성치가 모자랍니다. (필요 명성 ' + need + ')', 'laurel');
      var gap = need - s.player.fame;
      var bribe = Math.round(gap * 3 + sp.pw * 300);
      var canBribe = gap <= SP.fameNeed(sp) * 0.5 && need === SP.fameNeed(sp);
      var opts = [];
      if (!s.contract && G.Errand) opts.push({ label: '주인께서 맡기실 작은 일이 없는지 묻는다', value: 'errand' });
      if (canBribe) opts.push({ label: '집사에게 뇌물을 준다 (금화 ' + U.num(bribe) + '닢)', value: 1 });
      if (!opts.length) return false;
      opts.push({ label: '포기하고 돌아간다', value: 0 });
      var v = await UI.ask('어떻게 할까?', opts, { name: s.player.name, portrait: s.player.portrait });
      if (v === 'errand') {
        await UI.say('주인께서는 만나실 수 없지만, 믿을 만한 항해자에게 맡길 작은 일이 있다고 하셨습니다. 해내시면 주인께 말씀드려 두지요.', bt);
        await G.Errand.offerDialog(sp, bt);
        return false;
      }
      if (!v) return false;
      if (s.player.gold < bribe) { UI.toast('뇌물에 사용할 금화가 모자랍니다.', 'coin'); return false; }
      s.player.gold -= bribe; G.Game.refreshHud();
      if (U.chance(0.55 + R.skill('speech') * 0.1)) { await UI.say('……어쩔 수 없군요. 주인께 여쭈어 보지요. 무기는 여기서 보관하겠습니다.', bt); }
      else { await UI.say('이런 것을 받을 수는 없습니다. 돌아가 주십시오.', bt); return false; }
    } else if (publicCourt) {
      if (!rel.met && SP.langLv(sp) === 0) await UI.say('궁정 통역이 접견석 곁에서 두 분의 말을 전합니다.', {name:'궁정 통역'});
    } else {
      if (!rel.met) await UI.say('오래 기다리셨습니다. 제가 ' + SP.holderName(sp) + ' ' + SP.honor(sp) + '의 집사입니다. 무기는 여기서 보관하겠습니다. 그러면 안으로 들어가십시오.', bt);
    }
    rel.met = (rel.met || 0) + 1;
    if (G.Succession) { G.Succession.sync(); G.Succession.meet(sp); }
    return true;
  };

  // ---------------------------------------------------------------- proposal / contract
  /** interest score for proposing discovery d */
  function interest(sp, d) {
    var s = S(), st = s.disc[d.id] || {};
    var v = 0;
    if (G.tasteHit(sp.taste, d)) v += 2.2;
    v += (d.val / 10000);
    v += SP.rel(sp.id).trust / 40;
    v -= Math.min(1.5, (SP.rel(sp.id).fail || 0) * 0.4);    // 계약을 깨거나 실패한 적이 있으면 덜 믿는다
    if (st.rival) v -= 2.5;
    if (d.pw > sp.pw) v -= (d.pw - sp.pw) * 1.3;
    // 가깝고 작은 모험(세력 1 이하, 후원자 도시에서 30° 안)은 취향이 아니어도 해 볼 만하다
    var home = G.CITY_DATA[sp.city];
    if (d.pw <= 1 && d.lon != null && home && d.how !== 'trade' && G.Geo.dist(home.lon, home.lat, d.lon, d.lat) < 30) v += 1.0;
    // 제 나라 항해자의 첫 모험은 조금 더 너그럽게 들어 준다
    if (((sp.nation && sp.nation === s.player.nation) || (G.Court && G.Court.homeRuler && G.Court.homeRuler(sp))) && !SP.rel(sp.id).done) v += 0.4;   // 제 나라 후원자 (오스만·조선은 제 나라 군주 — js/systems/court.js)
    // 시샘하던 후원자에게 「다음 발견은 먼저 가져오겠다」고 약속했고, 그 약속을 지키러 왔다
    if (SP.rel(sp.id).promise) v += 0.8;
    v += U.rf(-0.8, 0.8);
    return v;
  }
  SP.interest = interest;
  SP.offerFor = function (sp, d) { return offerFor(sp, d); };
  /** 관심사 밖 이야기를 웅변으로 설득할 확률 (웅변이 없으면 0). sc = 반응 점수 */
  SP.persuadeChance = function (sp, sc) {
    var T = (G.BALANCE && G.BALANCE.sponsorTaste) || {}, sk = R.skill('speech');
    if (!sk) return 0;
    return U.clamp((T.persuade || 0) + sk * (T.persuadeSpeech || 0) + (R.stat('cha') - 50) * (T.persuadeCha || 0) + SP.rel(sp.id).trust * (T.persuadeTrust || 0) + sc * (T.persuadeScore || 0), 0.05, 0.9);
  };
  /** 관심사 밖이라 시큰둥할 때: 웅변으로 설득해 볼지 묻고 굴린다. true = 설득했다, false = 실패, null = 하지 않았다 */
  async function persuade(sp, d, sc, who) {
    var T = (G.BALANCE && G.BALANCE.sponsorTaste) || {}, sk = R.skill('speech'), p = SP.persuadeChance(sp, sc);
    var tasteTxt = sp.taste.map(G.tasteName).join('·');
    // 웅변 특기가 없으면 누를 수 없는 창을 띄우지 않는다 — 처음 한 번만 귀띔 (QA 2026-10-10)
    if (!sk) { var fl = S().flags; if (!fl.persuadeTip) { fl.persuadeTip = 1; UI.toast('웅변 특기가 있으면 관심사 밖의 이야기도 설득해 볼 수 있다', 'scroll', 5000); } return null; }
    var v = await UI.ask('「' + d.name + '」' + U.jx(d.name, '은/는') + ' ' + SP.honor(sp) + '의 관심사(' + tasteTxt + ')가 아니다.', [
      { label: sk ? '웅변으로 설득한다 (웅변 ' + sk + ' · 약 ' + Math.round(p * 100) + '% · ' + G.CityWork.pitchNote(p) + ')' : '설득한다 (웅변 특기가 없다)', value: 'go', dis: !sk },
      { label: '그만둔다', value: 'no' }], SP.me(sp));
    if (v !== 'go') return null;
    var st = S().disc[d.id];
    var pitch = st && st.rival ? (G.Disc.foundByMe(d.id) ? '먼저 발표한 사람이 있지만, 제가 현장을 직접 살피고 증거를 가져왔습니다.' : '먼저 발표한 사람이 있으니 그 기록을 따라가 현장을 직접 살피겠습니다.') :
      U.pick(['그 일이 왜 중요한지 들어 주십시오. 이것을 아는 나라가 다음 바다를 쥡니다.', '관심 밖의 이야기라는 것을 압니다. 하지만 이 일이 끝나면 ' + SP.honor(sp) + '께서 아끼시는 것들과도 이어질 겁니다.']);
    await UI.say(pitch, SP.me(sp));
    // 결과 연출 (js/ui/outcome.js): 설득해 냈으면 승리, 못 했으면 좌절하는 제독
    var won = U.chance(p);
    G.CityWork.persuade(p, won);
    if (G.Growth) G.Growth.persuade(won, won ? '설득 경험 — ' + SP.holderName(sp) : null);
    if (won) { if (G.Outcome) await G.Outcome.show('win', { sub: SP.holderName(sp) + U.jx(SP.holderName(sp), '을/를') + ' 설득했다' }); await UI.say(SP.line(sp, 'persOk'), who); return true; }
    SP.rel(sp.id).trust = Math.max(0, SP.rel(sp.id).trust - (T.failTrust || 0));
    if (G.Outcome) await G.Outcome.show('lose', { sub: SP.holderName(sp) + '의 마음을 움직이지 못했다' });
    await UI.say(SP.line(sp, 'persFail'), who);
    return false;
  }
  function offerFor(sp, d) {
    var s = S(), c = G.CITY_DATA[sp.city];
    var at = G.Disc.position(d);
    var dist = d.how === 'trade' ? 60 : at ? G.Geo.dist(c.lon, c.lat, at.lon, at.lat) : 0;
    var years = U.clamp(Math.round(1 + dist / 45), 1, 6);
    if (d.id === 'circum') years = 5;
    var w = sp.wealth;
    var art = G.Disc.artBonus();     // 그림 솜씨가 좋으면 값을 더 쳐 준다
    // 관심사에 맞는 이야기는 후하게 (G.BALANCE.sponsorTaste) — 세계일주는 관심사와 상관없다
    var T = (G.BALANCE && G.BALANCE.sponsorTaste) || {}, liked = d.id !== 'circum' && G.tasteHit(sp.taste, d);
    var adv = Math.round(d.val * (0.2 + 0.055 * w) * (liked ? T.advance || 1 : 1) / 100) * 100;
    var rew = Math.round(G.Disc.value(d) * (0.62 + 0.12 * w) * art * (liked ? T.reward || 1 : 1) * (G.Disc.rewardK ? G.Disc.rewardK('gold') : 1) / 100) * 100;   // 발견 보상 배수 (G.BALANCE.discoveryReward)   // 그림·세공은 G.Disc.value에 들어 있다
    // 성품: 조급하면 기한이 짧고 선금이 후하다 · 신중하면 선금은 적고 사례가 크다 · 욕심이 많으면 사례가 적다 · 너그러우면 선금을 조금 더
    var tp = SP.temper(sp);
    if (tp === 'hasty') { if (d.id !== 'circum') years = Math.max(1, years - 1); adv *= 1.15; }
    else if (tp === 'careful') { adv *= 0.9; rew *= 1.1; }
    else if (tp === 'greedy') rew *= 0.9;
    else if (tp === 'generous') adv *= 1.05;
    adv = Math.round(adv / 100) * 100; rew = Math.round(rew / 100) * 100;
    return { advance: Math.max(400, adv), reward: Math.max(Math.round(1200 * (G.Disc.rewardK ? G.Disc.rewardK('gold') : 1) / 100) * 100, rew), years: years, liked: liked };
  }

  /** 튜토리얼의 메디나셀리 공작인가 — 튜토리얼에서는 제안을 늘 받아 주고, 교섭은 늘 성공하며, 교섭 뒤에는 「승낙한다」만 남는다 (QA 2026-10-16:
      증액을 청했다가 결렬되면 공작이 90일 동안 문전박대해 튜토리얼이 막혔다) */
  function tutDuke(sp) { return !!(sp && G.TUTORIAL && sp.id === G.TUTORIAL.sponsor && G.Tutorial && G.Tutorial.active && G.Tutorial.active()); }
  SP.tutDuke = tutDuke;
  /** 노여움 (rel.anger = 풀리는 날 YYYYMMDD) — 남은 날 · 풀리는 날 · 까닭 · 사죄의 값 */
  SP.angerUntil = function (sp) { var a = SP.rel(sp.id).anger || 0; return { y: Math.floor(a / 10000), m: Math.floor(a / 100) % 100, d: a % 100 }; };
  SP.angerLeft = function (sp) {
    var s = S(), rel = SP.rel(sp.id);
    if (tutDuke(sp) || !(rel.anger > 0) || U.dateNum(s.date) >= rel.anger) return 0;
    return Math.max(1, U.dayIndex(SP.angerUntil(sp)) - U.dayIndex(s.date));
  };
  SP.angerText = function (sp) {
    var w = SP.rel(sp.id).angerWhy || {}, h = SP.holderName(sp), hj = h + U.jx(h, '은/는'), nm = w.name ? '「' + w.name + '」 ' : '';
    var why = w.why === 'quit' ? nm + '계약을 기한 전에 포기한 일' : w.why === 'late' ? nm + '계약을 기한 안에 해내지 못한 일' : w.why === 'announce' ? nm + '계약을 어기고 스스로 발표한 일'
      : w.why === 'small' ? '맡은 일거리를 그만둔 일' : w.why === 'dbl' ? nm + '발견을 두 후원자에게 보고한 일' : w.why === 'greed' ? '계약 교섭에서 욕심을 부린 일' : '지난 계약의 일';
    return hj + ' ' + why + '로 아직 노여워하고 있습니다';
  };
  SP.apologyCost = function (sp, left) { return Math.max(2000, Math.round((left == null ? SP.angerLeft(sp) : left) * 100 * Math.max(1, sp.pw || 1) / 100) * 100); };
  // 군주의 공개 접견에는 통역이 있다. 왕궁의 명성 기준은 통역과 별개로 확인한다.
  function needsSponsorAudience(sp) {
    if (sp.regionalRuler || sp.type === 'pope') return false;
    if (sp.governorOffice || sp.id === 'it_doge') return true;
    if (sp.id === 'eg_sultan' && S().date.y >= 1517 && /총독|파샤/.test(SP.holder(sp) || '')) return true;
    if (G.CourtHistory && G.CourtHistory.civilOffice(sp)) return true;
    if (sp.id === 'it_medici' && S().date.y >= 1532) return false;
    if (sp.id === 'savoy_duke' || sp.id === 'at_archduke') return false;
    return sp.type !== 'king';
  }
  SP.canProposeDiscovery = function (sp) {
    if (!sp || !SP.present(sp)) return false;
    // 접견 방식과 별개로, 왕궁에서 현재 자리를 맡은 후원자는 모험 제안을 받는다.
    return sp.bld === 'palace' || !!S().arslan || needsSponsorAudience(sp);
  };
  SP.propose = async function (sp) {
    if (!SP.canProposeDiscovery(sp)) return;
    var s = S(), who = SP.speaker(sp, 'listen'), rel = SP.rel(sp.id);
    var L = function (k, ctx) { return SP.line(sp, k, ctx); };
    if (s.contract) {
      await UI.say(L(s.contract.sponsor === sp.id ? 'busyMine' : 'busyOther'), who);
      return;
    }
    // 계약을 그만두며 못 갚은 선금: 갚기 전에는 새 후원을 받을 수 없다 (선금으로 물건을 사 두고 빈손으로 그만두면 남던 것)
    if (rel.debt > 0) {
      var pw = s.player, dGold = Math.min(pw.gold, rel.debt), dBank = Math.min(pw.bank || 0, rel.debt - dGold);
      if (dGold + dBank < rel.debt) { await UI.say(L('debtLeft', { debt: U.num(rel.debt) }), who); return; }
      var payDebt = await UI.ask('못 갚은 선금 금화 ' + U.num(rel.debt) + '닢을 갚겠습니까?', [{ label: '갚는다', value: 1 }, { label: '다음에', value: 0 }], who);
      if (!payDebt) return;
      pw.gold -= dGold; pw.bank = (pw.bank || 0) - dBank; rel.debt = 0; rel.anger = 0; SP.addTrust(rel, 4);
      G.Game.refreshHud();
      await UI.say(L('debtPaid'), who);
    }
    if (tutDuke(sp)) rel.anger = 0;
    if (SP.angerLeft(sp) > 0) {
      // 노여움: 까닭과 풀리는 날을 알리고, 사죄의 선물로 바로 풀 수도 있다 (2026-11-05 피드백 — 「단서가 보이지 않고 무례하다는 말만 나온다」)
      await UI.say(L('rude'), who);
      var left = SP.angerLeft(sp), cost = SP.apologyCost(sp, left);
      var av = await UI.ask(SP.angerText(sp) + ' — ' + U.fmtDate(SP.angerUntil(sp)) + '(앞으로 ' + left + '일)부터 다시 모험을 제안할 수 있습니다.',
        [{ label: '사죄의 뜻으로 금화 ' + U.num(cost) + '닢을 바친다', value: 'pay', dis: s.player.gold < cost }, { label: '물러난다', value: 'go' }], SP.me(sp, 'listen'));
      if (av !== 'pay' || s.player.gold < cost) return;
      s.player.gold -= cost; rel.anger = 0; delete rel.angerWhy;
      G.Game.refreshHud();
      G.State.log(SP.holderName(sp) + '에게 금화 ' + U.num(cost) + '닢을 바쳐 사죄했다 — 노여움이 풀렸다.');
      await UI.say(L('jealousSorry'), who);
    }
    await UI.say(L(rel.done ? 'openAgain' : 'openNew'), who);
    // candidate proposals: hinted (not yet found by me), or found-but-unreported
    var list = [];
    Object.keys(s.hints).forEach(function (id) { var d = G.DISC[id]; if (d && !G.Disc.foundByMe(id)) list.push({ d: d, found: false }); });
    G.Disc.unreported().forEach(function (d) { list.push({ d: d, found: true }); });
    // 모조품을 증거로 보고 (못 찾았어도, 다른 후원자에게 이미 판 것이어도 — 이중 계약)
    if (G.Fakes) G.Fakes.list().forEach(function (d) { if (!G.Disc.requiresReportContract(d) && !list.some(function (x) { return x.found && x.d === d; })) list.push({ d: d, found: false, fake: true, dbl: G.Fakes.soldElsewhere(sp, d) }); });
    // 세계일주: 아프리카 남단·말라카 해협·신세계 해협이 알려진 뒤에야 (그 전에는 꿈같은 이야기다)
    if (SP.circReady()) list.push({ d: G.DISC.circum, found: false, circ: true });
    if (!list.length) {
      if (G.Errand) { await UI.say(L('emptyErrand'), who); await G.Errand.offerDialog(sp, who); return; }
      await UI.say(L('emptyNone'), who); UI.toast('도서관이나 술집에서 단서를 모으십시오.', 'scroll'); return;
    }
    if (G.Errand && !tutDuke(sp)) list.push({ errand: true });
    var nFound = list.filter(function (x) { return x.found && !G.Disc.requiresReportContract(x.d); }).length;
    if (nFound >= 2) list.unshift({ batch: true, n: nFound });   // 찾아 둔 발견이 둘 이상이면 한꺼번에 보고할 수 있다
    var tm = SP.temperOf(sp);
    for (var tries = 0; tries < 3; tries++) {
      var tasteTxt = sp.taste.map(G.tasteName).join('·');
      var pick = await UI.choose('제안 선택', list.map(function (x, i) {
        if (x.errand) return { label: '작은 일거리를 청한다', right: '해도·조달·소문 확인', value: i, icon: 'seal', desc: '큰 모험 대신 후원자가 맡기는 쉬운 일 — 이름과 신뢰를 쌓는다' };
        if (x.batch) return { label: '찾아 둔 발견을 한꺼번에 보고한다 <span class="tag">' + x.n + '건</span>', right: '일괄 보고', value: i, icon: 'scroll', desc: '보고 한 건에 피로 −' + G.BALANCE.cityWork.report.existing + '포인트 · 값진 것부터 차례로 보고 — 올해 이 후원자에게 두 번째부터는 사례금이 줄어든다 (한 건씩 보고할 때와 같은 셈)' };
        var gr = x.found && G.Disc.gradeOf ? G.Disc.gradeOf(x.d) : null;
        var foundTag = x.found && G.Disc.requiresReportContract(x.d) ? ' <span class="tag">발견 보고 계약</span>' : x.found && !G.Disc.isChartSurvey(x.d.id) ? ' <span class="tag">발견 완료</span>' : '';
        return { label: (x.found ? G.Disc.valueStar(x.d) : '') + (x.circ ? '세계일주' : x.d.name) + foundTag + (gr ? ' <span class="tag">증거 · ' + gr.name + '</span>' : '') + (x.fake ? ' <span class="tag">모조품으로 보고</span>' : '') + (x.dbl ? ' <span class="tag">이중 계약</span>' : '') + (x.found ? rivalReportTag(x.d) : '') + (x.found && G.Disc.proofThumbs ? G.Disc.proofThumbs(x.d.id, 'report') : ''), right: G.DISC_CATS[x.d.cat] + (G.tasteHit(sp.taste, x.d) ? ' · 취향 일치' : ''), value: i, icon: x.found ? '' : 'scroll', desc: (x.found ? '보고 시 피로 −' + G.BALANCE.cityWork.report.existing + '포인트 · 발견 가치 ' + U.num(G.Disc.value(x.d)) + ' · ' : '') + G.Disc.hintText(x.d), cat: x.circ ? '' : x.d.cat };   // cat: 갈래 단추로 거른다 (2026-10-29)
      }), { width: 720, text: (list.some(function (it) { return it.found; }) ? '<div>별 옆 숫자가 클수록 발견 가치가 높습니다. <small>1 무색 → 7 진한 빨강 → 8 동 → 9 은 → 10 금 → 11 빛나는 금</small></div>' : '') + SP.holderName(sp) + ' ' + SP.honor(sp) + '의 취향: <b>' + tasteTxt + '</b> <span class="muted">— 취향에 맞으면 선금·사례를 후하게, 취향 밖이면 웅변으로 설득해 볼 수 있다</span>' + (tm ? ' · 성품: <b>' + tm.name + '</b> <span class="muted">— ' + tm.desc + '</span>' : ''),
        catName: function (k) { return G.DISC_CATS[k] || k; }, catOrder: Object.keys(G.DISC_CATS), catState: G.DiscPick ? G.DiscPick.state : null });
      if (pick == null) { await UI.say(L('pickCancel'), who); return; }
      var x = list[pick], d = x.d;
      if (x.errand) return G.Errand.offerDialog(sp, who);
      if (x.batch) { var bd = await SP.batchReport(sp); if (bd) return; continue; }
      G.CityWork.present();
      var survey = x.found && G.Disc.isChartSurvey(d.id);
      await UI.say((survey ? '「' + d.name + '」의 항로를 다시 조사했습니다. 여기에 해도와 관측 기록을 가져왔습니다.' : x.circ ? '저는 지구를 한 바퀴 돌아 이곳으로 돌아오는 항해를 하고자 합니다.' : x.found || x.fake ? '저는 이미 「' + d.name + '」' + U.jx(d.name, '을/를') + ' 찾아냈습니다. 여기 그 증거가 있습니다.' : G.Disc.hintText(d) + '\n저는 그것을 찾아내고 싶습니다.'), SP.me(sp, 'listen'));
      if (tutDuke(sp) && d.id === G.TUTORIAL.disc && !x.found && !x.fake) { await UI.say(L('like'), who); return SP.negotiate(sp, d, 1.1, false); }   // 튜토리얼: 공작은 늘 응한다
      // too heavy?
      var need = G.POWER_FAME[d.pw] || 0;
      if (!x.found && !x.fake && s.player.fame < need * 0.8) { await UI.say(L('heavy'), who); continue; }
      if (d.pw > sp.pw + 1) { await UI.say(L('tooBig'), who); continue; }
      var sc = interest(sp, d) + (x.found || x.fake ? 1.5 : 0) + (x.circ ? 3 : 0);
      var react = sc >= 3.2 ? '마음이 내킴' : sc >= 2.0 ? '좋은 반응' : sc >= 1.0 ? '다른 것을 보여라' : sc >= 0 ? '시시하다' : '장난치지 말게';
      // 관심사 밖이라 시큰둥하면 웅변으로 설득해 볼 수 있다 (같은 이야기는 한 번만). 설득해 내면 보통 값으로 계약·보고
      var cold = react === '다른 것을 보여라' || react === '시시하다' || react === '장난치지 말게';
      if (cold && !x.circ && !G.tasteHit(sp.taste, d) && !x.persuaded) {
        await UI.say(SP.line(sp, react === '장난치지 말게' ? 'coldInsult' : 'coldTaste'), who);
        x.persuaded = true;
        var pv = await persuade(sp, d, sc, who);
        if (G.CityWork.tired() || G.Game.timeStopped()) return;
        if (pv) react = '좋은 반응';
        else if (pv === false) { if (react === '다른 것을 보여라') continue; return; }
        else if (react === '다른 것을 보여라') continue;
        else { if (react === '장난치지 말게') rel.trust = Math.max(0, rel.trust - 3); await UI.say(SP.line(sp, 'nextTime'), who); return; }
      }
      if (react === '다른 것을 보여라') { await UI.say(L('meh'), who); continue; }
      // 설득 실패: 좌절하는 제독 (결과 연출 js/ui/outcome.js)
      if (react === '시시하다') { if (G.Outcome) await G.Outcome.show('lose', { sub: SP.holderName(sp) + '의 마음을 움직이지 못했다' }); await UI.say(L('dull'), who); return; }
      if (react === '장난치지 말게') { if (G.Outcome) await G.Outcome.show('lose', { sub: SP.holderName(sp) + U.jx(SP.holderName(sp), '이/가') + ' 언짢아한다' }); await UI.say(L('insult'), who); rel.trust = Math.max(0, rel.trust - 3); return; }
      await UI.say(L(react === '마음이 내킴' ? 'like' : 'ok'), who);
      if ((x.found || x.fake) && !G.Disc.requiresReportContract(d)) return SP.lateReport(sp, d, react === '마음이 내킴' ? 1 : 0.8);
      return SP.negotiate(sp, d, react === '마음이 내킴' ? 1.1 : 1.0, x.circ);
    }
    await UI.say(L('byeToday'), who);
  };

  /** 정산 뒤: 동료들이 원정의 몫을 기대한다 (다음 원정을 함께할지가 달린 재계약) */
  SP.shareWithMates = async function (reward) {
    var s = S(); if (!s.mates.length || reward < 400) return;
    var share = Math.round(reward * 0.1 / 10) * 10;
    var v = await UI.ask('동료들이 이번 원정의 몫을 기대하는 눈치입니다. 사례금의 1할(금화 ' + U.num(share) + '닢)을 나누어 줄까요?',
      [{ label: '나누어 준다', value: 1 }, { label: '다음에 하자', value: 0 }], G.Scenes.mateSpeaker('first'));
    if (v && s.player.gold >= share) {
      s.player.gold -= share;
      s.mates.forEach(function (m) { m.loyal = Math.min(100, (m.loyal || 70) + 12); });
      UI.toast('동료들의 충성심이 올랐다. 다음 원정도 함께하겠다고 한다.', 'people', 4200);
    } else {
      var leave = [];
      s.mates.forEach(function (m) { G.R.setLoyal(m, (m.loyal || 70) - 6); if (m.loyal < 25 && m.id !== 'rocco' && !m.founder) leave.push(m); });
      // 부부는 함께 (2026-11-01 사용자 피드백): 떠나는 사람의 짝도 함께 내린다 — 짝은 떠나는 사람을 빼기 전에 찾는다 (js/systems/mateleave.js)
      var ML = G.MateLeave, follow = [];
      if (ML && ML.spouseOf) leave.forEach(function (m) {
        var sp = ML.spouseOf(m.id);
        if (sp && !leave.some(function (x) { return x.id === sp; }) && !follow.some(function (f) { return f.sp === sp; })) follow.push({ sp: sp, lead: m.id, w: ML.spouseWords(sp, m.id) });
      });
      leave.forEach(function (m) { s.mates.splice(s.mates.indexOf(m), 1); s.flags['gone_' + m.id] = 1; });
      follow.forEach(function (f) { ML.goWith(f.sp, f.lead, 'quit', f.w, true); });
      if (leave.length) await UI.say(leave.map(function (m) { return G.MATE[m.id].name; }).join('·') + U.jx(G.MATE[leave[leave.length - 1].id].name, '이/가') + ' 서운하다며 함대를 떠났다.' +
        (follow.length ? ' ' + G.MATE_LEAVE.spouse.share.replace('{names}', follow.map(function (f) { return G.MATE[f.sp].name; }).join('·')) : ''), {});
      else UI.toast('동료들이 조금 서운해한다. (충성심 −6)', 'people');
    }
    G.Game.refreshHud();
  };

  /** already-found discovery brought to a sponsor */
  function rivalReportNote(d) {
    if (G.Disc.isChartSurvey(d.id)) return '알려진 항로 재조사 · 명성과 사례금 감소';
    var st = S().disc[d.id];
    if (G.Disc.isLate(d.id)) return '경쟁자가 먼저 발표 · 명성·사례금 절반';
    return st && st.rival ? '경쟁자가 먼저 발표 · 발견 명성 감소' : '';
  }
  function rivalReportTag(d) {
    var note = rivalReportNote(d);
    return note ? ' <span class="tag">' + note + '</span>' : '';
  }
  function rivalReportResult(d) {
    var note = rivalReportNote(d);
    return note ? '<br><span class="muted">' + note + '</span>' : '';
  }
  /** 계약 없이 찾은 발견을 보고할 때의 사례금·명성 (증거 제출·모조품·부하들의 거듦 전) — lateN: 올해 이 후원자에게 몇 번째 보고인가(0부터) */
  function lateCalc(sp, d, k, gk, lateN) {
    var s = S(), st = s.disc[d.id] || {}, found = G.Disc.foundByMe(d.id), o = offerFor(sp, d), pay = Math.round(o.reward * 0.7 * k * gk / 100) * 100;
    // 같은 해에 같은 후원자에게 여러 번 보고하면 사례금이 줄어든다 (후원자의 주머니에도 끝이 있다)
    var cutK = 1 + ((G.BALANCE && G.BALANCE.lateRepCut) || 0) * lateN;
    if (cutK > 1) pay = Math.max(100, Math.round(pay / cutK / 100) * 100);
    var fame = G.Disc.isLate(d.id) ? Math.round((G.Disc.fameFor(d) * 0.9 + sp.pw * 25) * G.Disc.artBonus(d) * G.Disc.LATE_FAME) : Math.round((G.Disc.fameFor(d) * (st.rival ? 0.4 : 0.9) + sp.pw * 25) * G.Disc.artBonus(d));
    fame = Math.round(fame * gk);
    if (found && G.Disc.isLate(d.id)) pay = Math.max(100, Math.round(pay * G.Disc.LATE_GOLD / 100) * 100);   // 경쟁자보다 늦은 보고: 사례금도 절반
    if (G.Disc.isChartSurvey(d.id)) {
      pay = Math.round(pay * G.BALANCE.knownRouteSurvey.goldK);
      fame = Math.round(fame * G.BALANCE.knownRouteSurvey.fameK);
    }
    return { pay: pay, fame: fame, cut: cutK > 1, liked: o.liked };
  }
  SP.lateCalc = lateCalc;
  /** 올해 이 후원자에게 한 보고 수 (해가 바뀌면 0) */
  function lateNOf(rel) { var s = S(); if (rel.lateY !== s.date.y) { rel.lateY = s.date.y; rel.lateN = 0; } return rel.lateN || 0; }
  /** opt.batch: 일괄 보고 — 묻는 창·부하들의 거듦·축제 없이 셈만 하고 {pay, fame, …}를 돌려준다 (SP.batchReport) */
  SP.lateReport = async function (sp, d, k, opt) {
    if (G.Disc.requiresReportContract(d)) return;
    opt = opt || {};
    var s = S(), who = SP.speaker(sp), found = G.Disc.foundByMe(d.id), st = s.disc[d.id] || {}, rel = SP.rel(sp.id), batch = !!opt.batch;
    var L = function (key, ctx) { return SP.line(sp, key, ctx); }, tp = SP.temper(sp);
    var ev = batch ? 'real' : G.Fakes ? await G.Fakes.choose(sp, d, found) : 'real';
    if (!ev) { await UI.say(L('lateNone'), who); return; }
    // 증거의 등급 (실물·정밀 도판·해도·스케치·구술): 스케치나 말뿐이면 미심쩍어할 수 있다 — 물러나면 보고하지 않은 채로 남는다
    // (일괄 보고는 따져 묻지 않고 등급 배수만 적용한다)
    var gr = ev !== 'fake' && found && G.Disc.gradeOf ? G.Disc.gradeOf(d, !batch) : null, gk = 1;
    if (gr) { if (batch) gk = gr.k; else { var dv = await SP.doubt(sp, d, gr); if (dv.abort) return; gk = gr.k * dv.k; } }
    var lc = lateCalc(sp, d, k, gk, lateNOf(rel)), pay = lc.pay, fame = lc.fame, cutTxt = lc.cut ? L('lateCut') : '';
    if (lc.liked && !batch) await UI.say(L('likedReport'), who);
    rel.lateN = (rel.lateN || 0) + 1;
    if (ev === 'fake' && !(await G.Fakes.tryFake(sp, d, pay))) return;
    var pr = ev === 'fake' ? { noProof: false, given: [], back: [], bonus: 0 } : SP.submitProof(sp, d), bothUp = 0;
    if (pr.noProof) { pay = Math.round(pay * SP.noProofK(sp) / 100) * 100; fame = Math.round(fame * 0.8); }
    if (ev === 'both') { G.Fakes.give(d.id, -1); pay = Math.round(pay * ((G.BALANCE.fakes && G.BALANCE.fakes.bothK) || 1.3) / 100) * 100; bothUp = (G.BALANCE.fakes && G.BALANCE.fakes.bothTrust) || 10; }
    var survey = G.Disc.isChartSurvey(d.id);
    var lateHead = SP.proofLine(pr, d, true, sp) + (survey ? L('lateSurvey') || '이미 알려진 항로의 해도를 보완했군요. ' : G.Disc.isLate(d.id) ? L('lateRival', { rival: st.rival }) : st.rival ? L('afterRival', { rival: st.rival }) || st.rival + '의 발표 뒤에 직접 조사한 기록이군요. 증거를 보겠습니다. ' : L('lateGood') + (U.chance(0.55) ? SP.catLine(sp, d) + ' ' : ''));
    if (batch) {   // 일괄 보고: 말·창 없이 기록만
      st = s.disc[d.id] || st; st.reported = sp.id; s.disc[d.id] = st; if (G.VoyagePlans) G.VoyagePlans.first(d); if (G.Tudor && G.Tudor.onReport) G.Tudor.onReport(sp, d);
      s.player.gold += pay; var fGot = G.Fame.add('ex', fame); SP.addTrust(rel, 6 + pr.bonus + (tp === 'generous' ? 3 : 0)); rel.done = (rel.done || 0) + 1; rel.promise = 0;
      SP.stirJealousy(sp, d);
      G.State.log(SP.holderName(sp) + '에게 「' + d.name + '」의 ' + (G.Disc.isChartSurvey(d.id) ? '항로 재조사 결과를' : '발견을') + ' 보고했다 (일괄 보고). (금화 ' + pay + ', 명성 +' + fame + (gr ? ', 증거 ' + gr.name : '') + ')');
      return { d: d, pay: pay, fame: fame, fameGot: typeof fGot === 'number' ? fGot : fame, cut: lc.cut, late: G.Disc.isLate(d.id), grade: gr ? gr.name : '', gk: gk, noProof: pr.noProof, proof: pr };
    }
    var pitch = ev !== 'fake' && found && G.Pitch && G.Pitch.on() ? true : null;
    if (pitch) {   // 맞이한 뒤 그림을 다시 띄우고 부하들이 거든다 (js/systems/pitch.js)
      await UI.say(lateHead, who);
      pitch = await G.Pitch.run({ d: d, sp: sp, mode: 'late' });
      pay = Math.max(0, Math.round(pay * pitch.k / 100) * 100); fame = Math.round(fame * pitch.fk);
      await UI.say(L('latePay', { pay: U.num(pay) }) + cutTxt, who);
    } else await UI.say(lateHead + L('latePay', { pay: U.num(pay) }) + cutTxt, who);
    if (ev === 'both') await UI.say(L('bothLate'), who);
    if (pitch) await pitch.close();
    if (G.Fakes) G.Fakes.after(sp, d, ev, found);
    if (found) { st = s.disc[d.id] || st; st.reported = sp.id; s.disc[d.id] = st; if (G.VoyagePlans) G.VoyagePlans.first(d); if (G.Tudor && G.Tudor.onReport) G.Tudor.onReport(sp, d); }   // 엘리자베스 1세에게 한 발견 보고 (칼레 해전의 조건 — js/systems/tudor.js)
    s.player.gold += pay; G.Fame.add('ex', fame); SP.addTrust(rel, 6 + pr.bonus + bothUp + (tp === 'generous' ? 3 : 0) + (pitch && pitch.trust ? pitch.trust : 0)); rel.done = (rel.done || 0) + 1; rel.promise = 0;
    SP.proofToast(pr);
    if (found) SP.stirJealousy(sp, d);
    if (found && ev !== 'fake') G.CityWork.report(true, 1);
    G.State.log(SP.holderName(sp) + '에게 「' + d.name + '」의 ' + (G.Disc.isChartSurvey(d.id) ? '항로 재조사 결과를' : '발견을') + ' 보고했다. (금화 ' + pay + ', 명성 +' + fame + (gr ? ', 증거 ' + gr.name : '') + ')');
    await UI.alert('금화 ' + U.num(pay) + '닢과 명성 ' + fame + U.jx(String(fame), '을/를') + ' 얻었다!' + (gr && gr.k !== 1 ? '<br><span class="muted">증거 등급 「' + gr.name + '」 — 사례·명성 ×' + gr.k + '</span>' : '') + rivalReportResult(d) + (found && ev !== 'fake' ? '<br>' + G.CityWork.reportNote(true, 1) : ''), survey ? '항로 재조사 보고' : '보고');
    if (G.Names && found) await G.Names.onReport(d);
    if (G.Fest && found && !survey && !G.Disc.isLate(d.id)) await G.Fest.begin(sp.city, d);
    G.Game.refreshHud();
  };

  /* 일괄 보고 (2026-10-18): 찾아 두고 보고하지 않은 발견을 이 후원자에게 한꺼번에 보고한다.
     · 셈은 한 건씩 보고할 때(SP.lateReport)와 같다 — 올해 이 후원자에게 두 번째부터는 사례금이 ÷(1 + lateRepCut × n)으로 줄고(G.BALANCE.lateRepCut),
       경쟁자보다 늦은 발견은 명성·사례금이 줄고, 증거 등급·증거 없음 배수도 그대로. 그래서 값진 것부터 차례로 보고한다
     · 후원자의 관심(SP.interest)이 모자라 한 건씩이면 「다른 것을 보여라」라고 할 발견은 빼 둔다 (따로 설득해 보고할 수 있다)
     · 일괄 보고는 증거를 따져 묻는 말·부하들의 거듦·축제를 건너뛴다 — 이름 공인(G.Names)은 그대로 받는다 */
  SP.batchCandidates = function (sp) {
    var rel = SP.rel(sp.id), n0 = lateNOf(rel), list = G.Disc.freeReports().map(function (d) {
      var sc = SP.interest(sp, d) + 1.5, k = sc >= 3.2 ? 1 : 0.8, gr = G.Disc.gradeOf ? G.Disc.gradeOf(d) : null, gk = gr ? gr.k : 1;
      return { d: d, sc: sc, k: k, ok: sc >= 2.0 && !(d.pw > sp.pw + 1), gr: gr, gk: gk, base: lateCalc(sp, d, k, gk, 0) };
    });
    list.sort(function (a, b) { return (b.ok - a.ok) || (b.base.pay - a.base.pay) || (b.base.fame - a.base.fame); });
    var n = n0;
    list.forEach(function (x) { if (x.ok) { x.est = lateCalc(sp, x.d, x.k, x.gk, n); if (G.Disc.needsProof(x.d) && !G.Disc.hasProof(x.d.id)) x.est.pay = Math.round(x.est.pay * SP.noProofK(sp) / 100) * 100; n++; } });
    return list;
  };
  SP.batchReport = async function (sp, opt) {
    opt = opt || {};
    var s = S(), who = SP.speaker(sp), list = SP.batchCandidates(sp), ok = list.filter(function (x) { return x.ok; });
    if (!ok.length) { await UI.say(SP.line(sp, 'meh'), who); return false; }
    var rows = list.map(function (x, i) {
      var e = x.est;
      var q = x.d.name + ' ' + (G.DISC_CATS[x.d.cat] || '') + ' ' + (G.regionLabelAt ? G.regionLabelAt(x.d.reg, x.d.lon, x.d.lat) : '');   // 찾기 칸: 이름·갈래·지역
      return '<tr data-ck data-q="' + U.esc(q) + '"' + (G.DiscPick ? G.DiscPick.attrs(x.d, { val: x.ok ? e.pay : 0 }) : '') + (x.ok ? '' : ' class="muted"') + '><td>' + (x.ok ? '<input type="checkbox" data-i="' + i + '" checked>' : '') + '</td><td>' + G.Disc.valueStar(x.d) + '<b>' + U.esc(x.d.name) + '</b> <small class="muted">' + U.esc((G.DISC_CATS && G.DISC_CATS[x.d.cat]) || '') + '</small>' +
        rivalReportTag(x.d) + (x.gr ? ' <span class="tag">증거 · ' + U.esc(x.gr.name) + '</span>' : '') + (G.Disc.proofThumbs ? G.Disc.proofThumbs(x.d.id, 'report') : '') + '</td>' +   // 넘길 증거품 그림 (2026-11-11 피드백)
        (x.ok ? '<td class="num">' + U.num(e.pay) + '닢' + (e.cut ? ' <small class="muted">(깎임)</small>' : '') + '</td><td class="num">+' + U.num(e.fame) + '</td>' : '<td colspan="2" class="muted">관심 밖 — 따로 설득해 보고</td>') + '</tr>';
    }).join('');
    var tot = function (sel) { var p = 0, f = 0; ok.forEach(function (x) { if (sel.indexOf(x) >= 0) { p += x.est.pay; f += x.est.fame; } }); return [p, f]; };
    var picked = ok.slice();
    if (!opt.all) {
      var t0 = tot(picked);
      function recovery() { return picked.length ? ' · ' + G.CityWork.reportNote(true, picked.length) : ''; }
      // 처음에는 모두 골라 둔다 — 보고하기 싫은 것만 끄거나, 「전체 해제」 뒤 보고할 것만 고른다. 찾기 칸으로 이름·갈래·지역을 찾는다 (2026-10-28 제안)
      var win = UI.window({ title: SP.holderName(sp) + '에게 일괄 보고', icon: 'scroll', width: 860,
        html: '<div class="muted" style="margin-bottom:8px">값진 것부터 차례로 보고합니다. 보고하지 않을 것은 체크를 끄십시오. 올해 이 후원자에게 한 보고가 늘수록 다음 보고의 사례금은 줄어듭니다 — 한 건씩 보고할 때와 같은 셈입니다. (어림값 — 증거를 내면 달라질 수 있습니다)</div>' +
          '<div class="ck-bar"></div><div class="ck-scroll"><table class="tbl"><tr><th></th><th>발견</th><th class="num">사례금(어림)</th><th class="num">명성</th></tr>' + rows + '</table></div>' +
          '<div class="bt-sum" style="margin-top:10px;font-size:18px">합계: 금화 <b>' + U.num(t0[0]) + '</b>닢 · 명성 <b>+' + U.num(t0[1]) + '</b>' + recovery() + '</div>',
        buttons: [{ label: '고른 것을 보고한다', value: 'go', cls: 'navy', onClick: function () { if (!picked.length) { UI.toast('보고할 발견을 하나 이상 고르십시오.', 'scroll'); return false; } } }, { label: '그만둔다', value: null }],
        onBuild: function (el) {
          var sum = el.querySelector('.bt-sum');
          // 갈래별 거르기·정렬 (2026-10-29 피드백) — G.DiscPick (js/ui/sortfilter.js)
          UI.checkTools(el.querySelector('.ck-bar'), Object.assign(G.DiscPick ? G.DiscPick.opts('값진 순', '사례금 높은 순', G.DiscPick.state) : {}, {
            rows: function () { return U.$$('tr[data-ck]', el); }, box: function (r) { return r.querySelector('input[type=checkbox]'); },
            text: function (r) { return r.getAttribute('data-q'); }, placeholder: '이름·갈래·지역으로 찾기', rowClick: true,
            onChange: function () {
              picked = U.$$('input[type=checkbox]', el).filter(function (c) { return c.checked; }).map(function (c) { return list[+c.dataset.i]; });
              var t = tot(picked); sum.innerHTML = '합계: ' + picked.length + '건 · 금화 <b>' + U.num(t[0]) + '</b>닢 · 명성 <b>+' + U.num(t[1]) + '</b>' + recovery() + (picked.length < ok.length ? ' <small class="muted">(빼면 뒤의 것이 덜 깎인다)</small>' : '');
            } }));
        } });
      var v = await win.result;
      if (v !== 'go' || !picked.length) return false;
    }
    await UI.say('제가 찾아낸 것들을 한꺼번에 아뢰겠습니다. 여기 그 증거들이 있습니다.', SP.me(sp));
    var res = [], gold = 0, fame = 0;
    picked.sort(function (a, b) { return b.base.pay - a.base.pay; });
    for (var i = 0; i < picked.length; i++) {
      var r = await SP.lateReport(sp, picked[i].d, picked[i].k, { batch: true });
      if (r) { res.push(r); gold += r.pay; fame += r.fame; }
    }
    if (!res.length) return false;
    G.CityWork.report(true, res.length);
    await UI.say(SP.line(sp, 'batchPay', { n: res.length, pay: U.num(gold) }) || SP.line(sp, 'lateGood') + ' ' + res.length + '건이나 되는군요. 사례로 금화 ' + U.num(gold) + '닢을 드리지요.', who);
    var tbl = res.map(function (r) { return '<tr><td>' + U.esc(r.d.name) + rivalReportTag(r.d) + (r.noProof ? ' <span class="tag">증거 없음</span>' : '') + '</td><td class="num">' + U.num(r.pay) + '닢' + (r.cut ? ' <small class="muted">(깎임)</small>' : '') + '</td><td class="num">+' + U.num(r.fame) + '</td></tr>'; }).join('');
    var proofs = res.map(function (r) { return r.proof; }).filter(Boolean);
    proofs.forEach(function (pr) { SP.proofToast(pr); });
    await UI.window({ title: '일괄 보고 — ' + res.length + '건', icon: 'scroll', width: 760, html: '<table class="tbl"><tr><th>발견</th><th class="num">사례금</th><th class="num">명성</th></tr>' + tbl + '</table><div style="margin-top:10px;font-size:18px">금화 <b>' + U.num(gold) + '</b>닢과 명성 <b>+' + U.num(fame) + '</b>' + U.jx(String(fame), '을/를') + ' 얻었다!<br>' + G.CityWork.reportNote(true, res.length) + '</div>', buttons: [{ label: '확인', value: 1 }] }).result;
    if (G.Names) for (var j = 0; j < res.length; j++) await G.Names.onReport(res[j].d);
    G.Game.refreshHud();
    return { n: res.length, gold: gold, fame: fame, res: res };
  };

  /** 증거가 하나도 없을 때 사례금 비율 (성품: 신중하면 더 깎고, 너그러우면 덜 깎는다) */
  SP.noProofK = function (sp) { var tp = SP.temper(sp); return tp === 'careful' ? 0.55 : tp === 'generous' ? 0.8 : 0.7; };

  /** 증거가 스케치·구술뿐일 때: 후원자가 미심쩍어한다 (G4). {k: 사례·명성 비율, abort: 물러났다} */
  SP.doubt = async function (sp, d, gr) {
    var out = { k: 1, abort: false };
    if (!gr || (gr.key !== 'sketch' && gr.key !== 'word')) return out;
    var s = S(), rel = SP.rel(sp.id), tp = SP.temper(sp);
    var p = (gr.key === 'word' ? 0.35 : 0.2) + (tp === 'careful' ? 0.15 : tp === 'generous' ? -0.15 : 0) - (rel.trust || 0) / 400;
    if (d.pw <= 1) p *= 0.5;           // 가까운 작은 발견은 크게 따지지 않는다
    // 한 번 물러났던 보고: 같은 증거(또는 그보다 못한 것)를 들고 다시 오면 다시 굴리지 않고 그대로 의심한다 —
    // 물러났다 오기를 되풀이해 의심을 피할 수 없게 (더 나은 증거를 마련해 오면 처음처럼 따진다) (QA 2026-10-10)
    var doubted = rel.doubted && rel.doubted[d.id], GR = G.Disc.GRADES || {};
    var again = doubted && GR[doubted] && GR[gr.key] && GR[gr.key].rank <= GR[doubted].rank;
    if (!again && !U.chance(U.clamp(p, 0.05, 0.85))) return out;
    var who = SP.speaker(sp);
    await UI.say(SP.line(sp, gr.key === 'word' ? 'doubtWord' : 'doubtSketch'), who);
    UI.toast('그림에 밝은 부하를 두면 기억을 더듬어 도판을 다시 그릴 수 있다', 'book', 5000);
    var v = await UI.ask('「' + d.name + '」의 증거는 ' + gr.name + '뿐이다. 어떻게 할까?', [
      { label: '증인을 세운다 — 함께 본 부하·선원들이 말한다', value: 'witness' },
      { label: '명예를 걸고 맹세한다', value: 'oath' },
      { label: '더 나은 증거를 마련해 다시 오겠다며 물러난다', value: 'later' }], SP.me(sp));
    if (v === 'later' || v == null) { (rel.doubted = rel.doubted || {})[d.id] = gr.key; await UI.say(SP.line(sp, 'doubtLater'), who); out.abort = true; return out; }
    if (rel.doubted) delete rel.doubted[d.id];
    var chance;
    if (v === 'witness') {
      if (s.mates.length) await UI.say(U.pick(['제독 말씀 그대로입니다. 저희가 두 눈으로 똑똑히 보았습니다.', '거짓이라면 제 목을 거셔도 좋습니다. 그 자리에 저도 있었습니다.']), G.Scenes.mateSpeaker('first'));
      chance = U.clamp(0.4 + Math.min(4, s.mates.length) * 0.06 + R.skill('speech') * 0.08, 0.1, 0.9);
    } else chance = U.clamp(0.25 + (rel.trust || 0) / 100 + (s.player.fame >= 2000 ? 0.1 : 0), 0.1, 0.9);
    var ok = U.chance(chance);
    G.CityWork.persuade(chance, ok);
    if (G.Growth) G.Growth.persuade(ok, ok ? '설득 경험 — 의심을 풀었다' : null);
    if (G.Outcome) await G.Outcome.show(ok ? 'win' : 'lose', { sub: ok ? '의심을 풀었다' : '의심을 풀지 못했다 — 사례·명성이 줄어든다' });
    if (ok) { await UI.say(SP.line(sp, 'doubtOk'), who); SP.addTrust(rel, 1); }
    else { await UI.say(SP.line(sp, 'doubtFail'), who); out.k = 0.8; SP.addTrust(rel, -3); }
    return out;
  };

  /** 보고를 마친 뒤: 같은 고장·같은 나라의, 이 갈래를 좋아하는 다른 후원자가 시샘한다 (G3). 다음 알현 때 꺼낸다 */
  SP.stirJealousy = function (sp, d) {
    var s = S(), n = 0;
    G.SPONSORS.forEach(function (y) {
      if (n >= 2 || y.id === sp.id || !SP.present(y)) return;
      var ry = s.sponsors[y.id];
      if (!ry || !(ry.done > 0) || ry.jealous) return;
      if (!(y.city === sp.city || (y.nation && y.nation === sp.nation))) return;
      if (!G.tasteHit(y.taste, d) && !ry.promise) return;
      var tp = SP.temper(y), p = ry.promise ? 1 : tp === 'generous' ? 0.35 : tp === 'careful' ? 0.6 : 0.85;
      if (!U.chance(p)) return;
      ry.jealous = { by: sp.id, d: d.id, broke: ry.promise ? 1 : 0 }; ry.promise = 0; n++;
    });
  };
  /** 이중 계약이 들통났다: 먼저 보고받은 후원자가 다음 알현 때 따진다 (js/systems/fakes.js) */
  SP.markDouble = function (prevId, bySp, d) { var r = SP.rel(prevId); r.jealous = { by: bySp.id, d: d.id, dbl: 1 }; };
  /** 알현 때 시샘을 꺼낸다. 알현이 이어지면 true, 쫓겨나면 false */
  SP.jealousy = async function (sp) {
    var rel = SP.rel(sp.id), j = rel.jealous;
    if (!j) return true;
    delete rel.jealous;
    var by = G.SPONSOR[j.by], d = G.DISC[j.d];
    if (!by || !d) return true;
    var s = S(), who = SP.speaker(sp), ctx = { rival: SP.holderName(by), d: d.name };
    if (j.dbl) {
      await UI.say(SP.line(sp, 'jealousDbl', ctx), who);
      SP.addTrust(rel, -15);
      var cost = Math.max(800, sp.pw * 600);
      var v = await UI.ask('어떻게 할까?', [{ label: '사죄의 뜻으로 금화 ' + U.num(cost) + '닢을 바친다', value: 'pay', dis: s.player.gold < cost }, { label: '아무 말 없이 물러난다', value: 'go' }], SP.me(sp));
      if (v === 'pay' && s.player.gold >= cost) { s.player.gold -= cost; SP.addTrust(rel, 6); G.Game.refreshHud(); await UI.say(SP.line(sp, 'jealousSorry'), who); return true; }
      rel.anger = U.dateNum(U.addDays(s.date, 60)); rel.angerWhy = { why: 'dbl', name: d.name };
      G.State.log(SP.holderName(sp) + U.jx(SP.holderName(sp), '이/가') + ' 「' + d.name + '」 이중 보고를 알고 크게 노했다 — 60일 동안 새 모험을 제안할 수 없다.');
      return false;
    }
    await UI.say(SP.line(sp, 'jealous', ctx), who);
    if (j.broke) SP.addTrust(rel, -4);           // 먼저 가져오겠다던 약속까지 어겼다
    var gift = Math.max(300, sp.pw * 200);
    var v2 = await UI.ask('어떻게 할까?', [{ label: '다음 발견은 먼저 가져오겠다고 약속한다', value: 'promise' }, { label: '선물을 바친다 (금화 ' + U.num(gift) + '닢)', value: 'gift', dis: s.player.gold < gift }, { label: '대수롭지 않게 넘긴다', value: 'shrug' }], SP.me(sp));
    if (v2 === 'promise') { rel.promise = 1; SP.addTrust(rel, -2); await UI.say(SP.line(sp, 'jealousPromise'), who); }
    else if (v2 === 'gift' && s.player.gold >= gift) { s.player.gold -= gift; SP.addTrust(rel, 2); G.Game.refreshHud(); await UI.say(SP.line(sp, 'jealousGift'), who); }
    else { SP.addTrust(rel, -5); await UI.say(SP.line(sp, 'jealousShrug'), who); }
    return true;
  };

  /** 빌려줄 배의 종류 (없으면 null): 재력 3 이상, 먼 길이거나 큰 발견일 때 */
  function loanType(sp, d, circ, o) {
    if (sp.wealth < 3 || !(circ || d.pw >= 3 || o.years >= 2)) return null;
    var y = S().date.y, reg = G.CITY_DATA[sp.city] ? G.CITY_DATA[sp.city].region : 0;
    // 그 고장의 배를 빌려준다
    if (reg === 6) return sp.wealth >= 4 ? 'ljunk' : 'junk';
    if (reg === 9) return sp.wealth >= 5 && y >= 1550 ? 'atakebune' : 'junk';
    if (reg === 8) return sp.wealth >= 4 ? 'jong' : 'junk';
    if (sp.rel === 'I' || sp.rel === 'H' || reg === 5 || reg === 4) return sp.wealth >= 4 ? 'baghlah' : 'dhow';
    if (sp.wealth >= 5) return (circ || d.pw >= 4) ? (y >= 1525 ? 'galleon' : 'lcarrack') : 'carrack';
    if (sp.wealth === 4) return d.pw >= 4 ? 'carrack' : 'lcaravel';
    return 'caravel';
  }
  /** 빌린 배를 돌려준다 (함대·계류지 어디에 있든). 잃었으면 {lost, cost} */
  SP.returnLoan = function (k) {
    var s = S(), out = { returned: null, lost: false, cost: 0 };
    if (!k || !k.loan) return out;
    var i = -1;
    s.fleet.ships.forEach(function (sh, j) { if (sh.uid === k.loan) i = j; });
    if (i >= 0) { out.returned = s.fleet.ships.splice(i, 1)[0]; }
    else {
      for (var cid in (s.moored || {})) {
        var arr = s.moored[cid], j2 = -1;
        arr.forEach(function (sh, j) { if (sh.uid === k.loan) j2 = j; });
        if (j2 >= 0) { out.returned = arr.splice(j2, 1)[0]; break; }
      }
    }
    // 남겨 둔 함대(js/systems/strandfleet.js)에 둔 빌린 배도 돌려준 것으로 친다 — 잃은 것으로 물리던 것 (QA 2026-10-23)
    if (!out.returned && s.strands && s.strands.length) {
      for (var si = 0; si < s.strands.length && !out.returned; si++) {
        var rec = s.strands[si], j3 = -1;
        (rec.ships || []).forEach(function (sh, j) { if (sh.uid === k.loan) j3 = j; });
        if (j3 < 0) continue;
        out.returned = rec.ships.splice(j3, 1)[0];
        if (!rec.ships.length) { s.strands.splice(si, 1); if (G.State && G.State.log) G.State.log(rec.place + '에 남겨 두었던 빌린 배 ' + out.returned.name + '호를 후원자가 거두어 갔다. 싣고 있던 짐도 함께 갔다.'); }
        else if (G.State && G.State.log) G.State.log(rec.place + '에 남겨 두었던 빌린 배 ' + out.returned.name + '호를 후원자가 거두어 갔다.');
      }
    }
    if (!out.returned) { out.lost = true; out.cost = Math.round((G.SHIP[k.loanType] ? G.SHIP[k.loanType].price : 8000) * 0.6); }
    var CC = G.Scenes && G.Scenes.city;
    if (out.returned && CC && CC.B.harbor && CC.B.harbor.trimCrew) CC.B.harbor.trimCrew();
    k.loan = null;
    return out;
  };
  /** 발견의 증거품을 소지품에서 꺼내 건넨다. 건넸으면 그 물건, 없으면 null */
  SP.takeEvidence = function (discId) {
    var items = S().player.items;
    for (var i = 0; i < items.length; i++) if (items[i].kind === 'evidence' && items[i].disc === discId) return items.splice(i, 1)[0];
    return null;
  };

  /** 서적은 항상 돌려준다. 다음 탐험으로 이어지는 다른 물건은 후원자 성격과 신뢰 등을 따진다. */
  var GIVE_BACK = { king: 0.55, pope: 0.35, gov: 0.55, noble: 0.5, priest: 0.4, official: 0.55, scholar: 0.4, merchant: 0.75 };
  SP.giveBackChance = function (sp, r) {
    if (G.relicAlwaysReturned(r)) return 1;
    if (!r.lead) return 0;
    var p = GIVE_BACK[sp.type] != null ? GIVE_BACK[sp.type] : 0.5;
    p += (SP.rel(sp.id).trust || 0) / 400;
    if (r.lead.some(function (id) { return G.DISC[id] && !G.Disc.foundByMe(id); })) p += 0.2;
    var tp = SP.temper(sp); if (tp === 'greedy') p -= 0.2; else if (tp === 'generous') p += 0.1;   // 성품
    return U.clamp(p, 0.1, 0.95);
  };
  /** 증거를 하나씩 확인하고 돌려받은 유물은 소지품에 그대로 둔다.
      {ev, given, back, noProof, bonus} */
  SP.submitProof = function (sp, d) {
    var s = S(), proof = G.Disc.proofItems(d.id), given = [], back = [];
    var ev = d.evidence ? SP.takeEvidence(d.id) : null;
    for (var i = proof.length - 1; i >= 0; i--) {
      var it = proof[i], r = G.RELIC[it.id];
      if (it.evidence || !r) continue;
      var chance = SP.giveBackChance(sp, r);
      if (chance === 1 || (chance > 0 && U.chance(chance))) { it.done = true; back.unshift(it); continue; }
      var items = s.player.items, holder = null;
      if (items.indexOf(it) < 0) { holder = s.mates.find(function (m) { return R.mateItems(m).indexOf(it) >= 0; }); items = R.mateItems(holder); }
      var at = items.indexOf(it); if (at < 0) continue;
      items.splice(at, 1); given.unshift(it);
      if (holder && R.decorLedgerSync) R.decorLedgerSync(holder);   // 부하가 맡아 둔 장식을 넘겼으면 장부도 고친다 (떠날 때 되돌려 주지 않게)
      if (s.player.equip.weapon === it.id && !R.hasItem(it.id)) s.player.equip.weapon = null;
      if (s.player.equip.armor === it.id && !R.hasItem(it.id)) s.player.equip.armor = null;
    }
    var st = s.disc[d.id]; if (st) st.gaveTo = sp.id;
    var bonus = Math.min(4, given.length);
    return { ev: ev, given: given, back: back, noProof: G.Disc.needsProof(d) && !proof.length, bonus: bonus };
  };
  /** 증거를 받는 후원자의 말 (sp: 말투) */
  SP.proofLine = function (pr, d, short, sp) {
    var nm = function (it) { return '「' + R.itemName(it) + '」'; };
    var L = function (k, ctx) { return sp ? SP.line(sp, k, ctx) : (G.SPONSOR_VOICE ? SP.line({ type: 'noble', holders: [], title: '', id: '' }, k, ctx) : ''); };
    var out = '';
    if (pr.noProof) return d.evidence ? L('noProofEv', { ev: d.evidence }) : L('noProofAny');
    var shown = (pr.ev ? [pr.ev] : []).concat(pr.given);
    if (shown.length) out += L('proofSeen', { items: shown.map(nm).join(', '), last: R.itemName(shown[shown.length - 1]) }) + (short ? '' : L('keepIt'));
    else if (pr.back.length) return out + L('backOnly', { items: pr.back.map(nm).join(', '), last: R.itemName(pr.back[pr.back.length - 1]), these: pr.back.length > 1 ? '이것들은' : '이것은' });
    if (pr.back.length) out += (short ? '' : '\n') + L('backToo', { items: pr.back.map(nm).join(', '), last: R.itemName(pr.back[pr.back.length - 1]) });
    return out;
  };
  SP.proofToast = function (pr) {
    if (pr.given.length) UI.toast('후원자에게 바쳤다: ' + pr.given.map(function (it) { return R.itemName(it); }).join(', '), 'seal', 4200);
    if (pr.back.length) setTimeout(function () { UI.toast('돌려받았다: ' + pr.back.map(function (it) { return R.itemName(it); }).join(', ') + ' — 이제 제독의 것', 'book', 4200); }, 600);
  };

  /** 교섭에 쓰는 웅변: 함대의 웅변(제독·부관·선실)과 경리 자신의 웅변 가운데 높은 쪽 — 교섭 자리에서 말하는 사람이 경리라서 (2026-11-02) */
  SP.negoSpeech = function (purser) {
    var sk = R.skill('speech');
    if (purser && purser.m && R.mateSkill) sk = Math.max(sk, R.mateSkill(purser.m, 'speech'));
    return sk;
  };
  /** 계약 조건 교섭 성공률: 웅변·매력·신뢰·경리 회계가 함께 돕는다. */
  SP.negotiationChance = function (sp, what, asked, purser) {
    var K = (G.BALANCE && G.BALANCE.sponsorNego) || {}, rel = SP.rel(sp.id), tp = SP.temper(sp);
    var p = (K.base == null ? 0.55 : K.base) + SP.negoSpeech(purser) * (K.speech == null ? 0.12 : K.speech) +
      (R.stat('cha') - 50) * (K.cha == null ? 0.006 : K.cha) + rel.trust * (K.trust == null ? 0.004 : K.trust) -
      Math.max(0, (asked || 1) - 1) * (K.retry == null ? 0.25 : K.retry) +
      (purser ? (K.purser == null ? 0.10 : K.purser) + purser.acct * (K.purserAcct == null ? 0.05 : K.purserAcct) : 0);
    if ((tp === 'hasty' && what === 'time') || (tp === 'greedy' && what === 'money')) p -= 0.15;
    if (tp === 'generous') p += 0.12;
    if (what === 'money' && G.Cabins) p += G.Cabins.musicDeals(G.CITY_DATA[sp.city]).sponsor;
    return U.clamp(p, 0.05, 0.95);
  };

  /** 성공한 조건 교섭의 결과. 원본은 건드리지 않고 개선된 조건과 적용 수치를 돌려준다. */
  SP.improveTerms = function (offer, what, purser, speech, sp) {
    var K = (G.BALANCE && G.BALANCE.sponsorNego) || {}, o = { advance: offer.advance, reward: offer.reward, years: offer.years };
    speech = speech == null ? R.skill('speech') : Math.max(0, speech);
    if (what === 'money') {
      var moneyK = purser ? 1.35 + purser.acct * 0.05 : 1.4;
      moneyK += speech * (K.moneySpeech == null ? 0.04 : K.moneySpeech);
      if (sp && G.Cabins) moneyK += G.Cabins.musicDeals(G.CITY_DATA[sp.city]).advance;
      o.advance = Math.round(o.advance * moneyK / 100) * 100;
      // 말솜씨가 2단계 이상이면 선금을 더 받고도 기한 단축을 막아 낸다.
      if (!purser && speech < (K.noCutSpeech == null ? 2 : K.noCutSpeech)) o.years = Math.max(1, o.years - 1);
      o.moneyK = moneyK;
    } else if (what === 'time') {
      var extraAt = K.extraYearSpeech == null ? 3 : K.extraYearSpeech;
      o.addYears = 1 + (speech >= extraAt ? 1 : 0); o.years += o.addYears;
      var keep = purser ? (purser.acct >= 2 ? 1 : 0.92 + speech * (K.purserTimeKeepSpeech == null ? 0.03 : K.purserTimeKeepSpeech))
        : 0.8 + speech * (K.timeKeepSpeech == null ? 0.07 : K.timeKeepSpeech);
      o.keep = Math.min(1, keep); o.advance = Math.round(o.advance * o.keep / 100) * 100;
    }
    return o;
  };

  SP.negotiate = async function (sp, d, mood, circ) {
    if (S().contract || !SP.canProposeDiscovery(sp)) return;
    var s = S(), who = SP.speaker(sp), rel = SP.rel(sp.id);
    var found = G.Disc.foundByMe(d.id);
    if (found && (s.disc[d.id].reported || s.disc[d.id].announced)) return;
    var L = function (k, ctx) { return SP.line(sp, k, ctx); }, tp = SP.temper(sp), tm = SP.temperOf(sp);
    var o = offerFor(sp, d);
    o.advance = Math.round(o.advance * mood / 100) * 100;
    var asked = 0, pu = R.purser(), maxAsk = pu ? 3 : 2;
    if (o.liked) await UI.say(L('likedFund'), who);    // 경리가 있으면 한 번 더 교섭하고, 줄 것 없이 더 받아 낸다
    for (;;) {
      await UI.say(L('offer', { adv: U.num(o.advance), yrs: o.years, rew: U.num(o.reward) }), who);
      var speech = SP.negoSpeech(pu);
      var opts = [{ label: '승낙한다', value: 'ok' }, { label: '교섭한다' + (pu ? ' (경리 ' + pu.name + (speech ? ' · 웅변 ' + speech : '') + ')' : speech ? ' (웅변 ' + speech + ')' : ''), value: 'nego', dis: asked >= maxAsk }, { label: '그만둔다', value: 'no' }];
      if (tutDuke(sp) && asked >= 1) opts = [opts[0]];      // 튜토리얼: 한 번 교섭했으면 승낙만 남는다
      var v = await UI.ask('기간 ' + o.years + '년 · 선금 ' + U.num(o.advance) + '닢 · 성공 보수 ' + U.num(o.reward) + '닢' + (tm ? '\n' + SP.holderName(sp) + U.jx(SP.holderName(sp), '은/는') + ' ' + tm.like + '. ' + tm.desc : ''), opts, Object.assign(SP.me(sp), tutDuke(sp) && asked >= 1 ? { cancel: false } : {}));
      if (v == null && tutDuke(sp) && asked >= 1) v = 'ok';
      if (v === 'ok') break;
      if (v === 'no' || v == null) { await UI.say(L('negoNo'), who); return; }
      // 고르기 전에 성공 가능성을 보여 준다 — 요구를 거듭할수록 떨어지고, 실패하면 계약이 없던 일이 된다
      var pct = function (what) {
        var odds = tutDuke(sp) ? 1 : SP.negotiationChance(sp, what, asked + 1, pu);
        return ' (성공 약 ' + Math.round(odds * 100) + '% · ' + G.CityWork.pitchNote(odds) + ')';
      };
      var w = await UI.choose('무엇을 요구할까?' + (asked ? ' — 요구를 거듭할수록 욕심으로 보인다' : ''), [{ label: '자금 증가' + pct('money'), value: 'money', icon: 'coin' }, { label: '기간 연장' + pct('time'), value: 'time', icon: 'hourglass' }, { label: '변경 없음', value: 'none', icon: 'check' }], { width: 460 });
      if (!w || w === 'none') continue;
      asked++;
      var hon = SP.honor(sp);
      if (pu) await UI.say(w === 'money' ? U.pick([hon + ', 선원 급료와 보급을 셈해 보면 이 선금으로는 절반도 못 갑니다. 장부를 보시지요.', '배 수리와 식량 값이 올해 크게 올랐습니다. 선금을 조금만 더 얹어 주시면 기한 안에 반드시 해내겠습니다.'])
        : U.pick(['뱃길과 계절풍을 따져 보면 이 기한은 빠듯합니다. 한 해만 더 주시면 선금은 그대로 두셔도 됩니다.', hon + '의 돈이 헛되이 쓰이지 않도록, 서두르지 않을 시간을 조금만 더 주십시오.']), G.Scenes.mateSpeaker('purser'));
      else if (speech) await UI.say(w === 'money' ? '이 모험이 성공하면 ' + hon + '의 이름도 세상에 남습니다. 그 값에 걸맞은 선금을 약속해 주십시오.' : '서두르다 원정을 그르치는 것보다 확실한 성공이 낫습니다. 시간을 주시면 반드시 성과로 갚겠습니다.', SP.me(sp));
      var p = tutDuke(sp) ? 1 : SP.negotiationChance(sp, w, asked, pu);     // 튜토리얼: 공작은 교섭에 늘 응한다
      var nOk = U.chance(p);
      G.CityWork.persuade(p, nOk);
      if (G.Growth) G.Growth.persuade(nOk, nOk ? '설득 경험 — 계약 교섭' : null);
      if (!nOk) {
        if (G.Outcome) await G.Outcome.show('lose', { title: '교섭 결렬…', sub: '욕심이 지나쳤다 — 계약이 없던 일이 되었다' });
        await UI.say(L('greed'), who);
        rel.trust = Math.max(0, rel.trust - 10); rel.anger = U.dateNum(U.addDays(s.date, tp === 'generous' ? 45 : tp === 'hasty' || tp === 'greedy' ? 120 : 90)); rel.angerWhy = { why: 'greed' };
        return;
      }
      if (G.Outcome) await G.Outcome.show('win', { title: '교섭 성공!', sub: w === 'money' ? '자금을 더 받아 냈다' : '기한을 늘려 받았다' });
      var better = SP.improveTerms(o, w, pu, speech, sp); o.advance = better.advance; o.years = better.years;
      if (w === 'money' && pu) await UI.say(L('moneyPurser', { adv: U.num(o.advance), yrs: o.years }), who);
      else if (w === 'money' && speech >= 2) await UI.say(SP.eastRuler(sp) ? L('moneyPurser', { adv: U.num(o.advance), yrs: o.years }) : '자네 말에 일리가 있군. 선금을 ' + U.num(o.advance) + '닢으로 올리고, 기한도 ' + o.years + '년 그대로 두겠네.', who);
      else if (w === 'money') await UI.say(L('moneyUp', { yrs: o.years }), who);
      else if (better.keep >= 1) await UI.say((speech >= 3 && better.addYears > 1 ? L('speechTime', { yrs: o.years }) || '말솜씨가 대단하군. 기간을 ' + o.years + '년으로 넉넉히 늘리고, 선금도 그대로 두겠네.' : L('timePurserSame', { yrs: o.years, adv: U.num(o.advance) })), who);
      else if (pu) await UI.say(L('timePurserCut', { yrs: o.years, adv: U.num(o.advance) }), who);
      else await UI.say(L('timeUp', { yrs: o.years, adv: U.num(o.advance) }), who);
      if (speech) UI.toast('웅변 ' + speech + ' · ' + (w === 'money' ? '선금 증액 폭이 커지고 기한 손해를 줄였다' : '선금 삭감을 줄이고 기한을 더 확보했다'), 'scroll', 4200);
    }
    // treaty warning
    if (SP.isRivalNation(sp)) {
      var ok = await UI.confirm('제독, 알고 계시겠지만 우리 조국과 ' + R.nationName(sp.nation) + ' 사이에는 경쟁이 치열합니다. ' + R.nationName(sp.nation) + '의 후원자와 계약하면 조국에서 배반자라는 소리를 듣게 됩니다. 그래도 계약하시겠습니까?', '계약한다', '그만둔다', '부관의 경고');
      if (!ok) return;
      s.player.notoriety += 8;
    }
    // 선박 대여: 넉넉한 후원자는 먼 원정에 쓸 배를 빌려준다 (정산 때 돌려받는다)
    var loanShip = null, lt = !found && loanType(sp, d, circ, o);
    if (lt) {
      if (s.fleet.ships.length >= G.MAX_SHIPS) await UI.say(L('loanFull'), who);
      else {
        var lv = await UI.ask(L('loanOffer', { ship: G.SHIP[lt].name }), [{ label: '빌린다', value: 1 }, { label: '괜찮습니다', value: 0 }], who);
        if (lv) { loanShip = R.newShip(lt, G.ShipNames ? G.ShipNames.suggest(G.CITY_DATA[sp.city]) : U.pick(G.SHIP_NAMES), G.Ships.localWood(G.CITY_DATA[sp.city]).id); loanShip.loan = sp.id; s.fleet.ships.push(loanShip); if (G.ShipSprite) G.ShipSprite.want([lt]); }
      }
    }
    var due = U.addDays(s.date, o.years * 365);
    s.contract = { sponsor: sp.id, disc: d.id, alreadyFound: found, advance: o.advance, reward: o.reward, valueK: circ ? null : G.Disc.valueK(d), due: U.dateNum(due), start: U.dateNum(s.date), circ: !!circ,
      loan: loanShip ? loanShip.uid : null, loanType: loanShip ? lt : null, loanName: loanShip ? loanShip.name : null };
    G.Disc.addHint(d.id, 'contract:' + sp.id);
    s.player.gold += o.advance;
    rel.promise = 0;
    if (loanShip) setTimeout(function () { UI.toast(loanShip.name + '호(' + G.SHIP[lt].name + ')를 빌렸다. 계약을 마치면 돌려준다. 선원을 채워야 움직일 수 있다.', 'ship', 5500); }, 600);
    G.State.log(U.j(SP.holderName(sp), '과/와') + ' 「' + (circ ? '세계일주' : d.name) + '」 ' + (found ? '보고' : '탐색') + ' 계약을 맺었다. (선금 ' + o.advance + '닢, 기한 ' + U.fmtDate(due) + ')');
    if (G.Outcome) await G.Outcome.show('win', { title: '계약 성립!', sub: found ? '「' + d.name + '」의 조사 기록을 ' + SP.holderName(sp) + '에게 보고할 수 있다.' : SP.holderName(sp) + '의 후원으로 「' + (circ ? '세계일주' : d.name) + '」' + U.jx(circ ? '세계일주' : d.name, '을/를') + ' 찾아 나선다' });
    await UI.say(found ? L('foundDeal') || '계약이 성립했습니다. 준비한 조사 기록을 보고해 주십시오.' : L('sealed'), who);
    UI.toast('계약 성립! 선금 ' + U.num(o.advance) + '닢을 받았다.', 'seal', 4000);
    G.Game.refreshHud();
  };

  /** 신뢰: 쌓이되 상한(G.BALANCE.trustMax)을 넘지 않는다 */
  SP.addTrust = function (rel, n) { var mx = (G.BALANCE && G.BALANCE.trustMax) || 1e9; rel.trust = U.clamp((rel.trust || 0) + n, 0, Math.max(mx, n < 0 ? rel.trust || 0 : 0)); };
  /** 계약이 깨졌다. why: 'late' 기한이 지나 실패를 인정 · 'quit' 기한 전에 포기 · 'announce' 계약한 발견을 스스로 발표
      기한 전에 그만두면 선금을 돌려줘야 하고(모자라면 금고에서, 그래도 모자라면 신뢰를 더 잃는다), 한동안 이 후원자를 만날 수 없다 */
  SP.breakContract = async function (sp, why) {
    var s = S(), k = s.contract, who = SP.speaker(sp), rel = SP.rel(sp.id);
    if (!k) return;
    var d = G.DISC[k.disc], name = k.circ ? '세계일주' : d ? d.name : '계약';
    var lines = [];
    if (k.small) SP.addTrust(rel, -8);                     // 작은 일거리: 가볍게
    else { SP.addTrust(rel, why === 'announce' ? -20 : -12); rel.fail = (rel.fail || 0) + 1; G.Fame.add('ex', -Math.round(((d && d.pw) || 1) * 20)); }
    if (why !== 'late' && k.advance > 0) {
      var p = s.player, fromGold = Math.min(p.gold, k.advance), fromBank = Math.min(p.bank || 0, k.advance - fromGold), paid = fromGold + fromBank;
      p.gold -= fromGold; p.bank = (p.bank || 0) - fromBank;
      if (paid < k.advance) { SP.addTrust(rel, -10); rel.debt = (rel.debt || 0) + (k.advance - paid); }   // 못 갚은 선금은 빚으로 남는다
      lines.push(SP.line(sp, why === 'announce' ? 'brkAnnounce' : 'brkQuit', { adv: U.num(k.advance) }));
      if (paid < k.advance) lines.push(SP.line(sp, 'brkDebt', { paid: U.num(paid), rest: U.num(k.advance - paid) }));
      UI.toast('선금 ' + U.num(paid) + '닢을 돌려주었다.', 'coin', 4000);
    }
    var ret0 = SP.returnLoan(k);
    if (ret0.returned) lines.push(SP.line(sp, 'brkLoanBack', { ship: ret0.returned.name }));
    else if (ret0.lost) { var pay0 = Math.min(s.player.gold, ret0.cost); s.player.gold -= pay0; SP.addTrust(rel, -8); lines.push(SP.line(sp, 'brkLoanLost', { pay: U.num(pay0) })); }
    var angerDays = k.small ? 30 : why === 'announce' ? 180 : why === 'quit' ? 90 : 60;
    rel.anger = U.dateNum(U.addDays(s.date, angerDays)); rel.angerWhy = { why: k.small ? 'small' : why, name: name };
    if (lines.length) await UI.say(lines.join('\n'), who);
    G.State.log('「' + name + '」 계약' + (why === 'announce' ? '을 어기고 스스로 발표했다.' : why === 'quit' ? '을 기한 전에 포기했다. (선금 반환)' : '에 실패했다.') + ' — ' + angerDays + '일 동안 ' + SP.holderName(sp) + '에게 새 모험을 제안할 수 없다.');
    UI.toast(SP.holderName(sp) + U.jx(SP.holderName(sp), '이/가') + ' 노여워한다 — ' + angerDays + '일 동안 새 모험을 제안할 수 없다 (사죄의 선물로 풀 수 있다)', 'seal', 6500);
    s.contract = null;
    G.Game.refreshHud();
    if (G.Hell) await G.Hell.breach(k.small ? 'errand' : 'sponsor', name);   // 헬: 계약을 못 지키면 옥에 갇힌다 (js/systems/hell.js)
  };

  // ---------------------------------------------------------------- report
  SP.report = async function (sp) {
    var s = S(), k = s.contract, who = SP.speaker(sp, 'listen'), rel = SP.rel(sp.id);
    var L = function (key, ctx) { return SP.line(sp, key, ctx); }, tp = SP.temper(sp);
    if (!k || k.sponsor !== sp.id) { await UI.say(L('noContract'), who); return; }
    if (k.small && G.Errand) return G.Errand.report(sp, who);
    var d = G.DISC[k.disc];
    var found = k.circ ? G.Disc.foundByMe('circum') : G.Disc.foundByMe(k.disc);
    var late = U.dateNum(s.date) > k.due;
    // 모조품을 가졌으면 무엇을 내밀지 고른다 (진짜만·모조품만·둘 다) — js/systems/fakes.js
    var hasFake = !k.circ && G.Fakes && G.Fakes.count(k.disc) > 0;
    var ev = hasFake ? await G.Fakes.choose(sp, d, found) : (found ? 'real' : null);
    if (hasFake && !ev) return;
    if (!found && ev !== 'fake') {
      var v = await UI.ask(L(late ? 'askLate' : 'askNotYet'), late ? [{ label: '실패를 인정한다', value: 'fail' }, { label: '물러난다', value: null }] : [{ label: '계속 찾겠습니다', value: null }, { label: '계약을 포기한다', value: 'fail' }], who);
      if (v !== 'fail') return;
      if (late) await UI.say(L('forgive'), who);
      await SP.breakContract(sp, late ? 'late' : 'quit');
      return;
    }
    var st = s.disc[k.disc] || {};
    // 증거의 등급: 스케치·구술뿐이면 미심쩍어할 수 있다 (물러나면 계약은 그대로, 다시 와서 보고한다)
    var gr = !k.circ && ev !== 'fake' && found && G.Disc.gradeOf ? G.Disc.gradeOf(d, true) : null, gk = 1;
    if (gr) { var dv = await SP.doubt(sp, d, gr); if (dv.abort) return; gk = gr.k * dv.k; }
    var reward = k.reward, bothTxt = '';
    // 계약 뒤에 그림·세공에 밝은 부하가 생겼으면(또는 떠났으면) 발견물의 값어치가 달라진 만큼 사례금도 달라진다
    if (!k.circ && k.valueK) { var kNow = G.Disc.valueK(d); if (Math.abs(kNow - k.valueK) > 0.001) reward = Math.round(reward * kNow / k.valueK / 100) * 100; }
    var fame = G.Disc.isLate(d.id) ? Math.round((G.Disc.fameFor(d) + sp.pw * 40) * G.Disc.artBonus(d) * G.Disc.LATE_FAME) : Math.round((G.Disc.fameFor(d) * (st.rival ? 0.5 : 1) + sp.pw * 40) * G.Disc.artBonus(d));
    if (gk !== 1) { reward = Math.round(reward * gk / 100) * 100; fame = Math.round(fame * gk); }
    // 기한을 넘겼다: 성품에 따라 깎는 정도가 다르다 (조급하면 더, 너그러우면 덜)
    if (late) { reward = Math.round(reward * (tp === 'hasty' ? 0.35 : tp === 'generous' ? 0.7 : 0.5)); fame = Math.round(fame * 0.7); }
    if (!k.circ && G.Disc.isLate(d.id)) reward = Math.round(reward * G.Disc.LATE_GOLD);
    var survey = !k.circ && G.Disc.isChartSurvey(d.id);
    if (survey) {
      reward = Math.round(reward * G.BALANCE.knownRouteSurvey.goldK);
      fame = Math.round(fame * G.BALANCE.knownRouteSurvey.fameK);
    }   // 경쟁자보다 늦은 보고: 사례금도 절반
    // 증거를 하나도 제시하지 못하면 반신반의한다.
    if (ev === 'fake' && !(await G.Fakes.tryFake(sp, d, reward))) return;     // 들켰다 — 벌을 받고 계약도 끝
    var pr = k.circ || ev === 'fake' ? { noProof: false, given: [], back: [], bonus: 0 } : SP.submitProof(sp, d), noProof = pr.noProof;
    if (noProof) { reward = Math.round(reward * SP.noProofK(sp)); fame = Math.round(fame * 0.8); }
    var trustUp = (noProof ? 6 : 15) + pr.bonus + (tp === 'generous' ? 3 : 0);
    if (ev === 'both') {      // 진짜와 똑같이 만든 모조품까지 바치면 감동한다
      G.Fakes.give(d.id, -1);
      reward = Math.round(reward * ((G.BALANCE.fakes && G.BALANCE.fakes.bothK) || 1.3) / 100) * 100; trustUp += (G.BALANCE.fakes && G.BALANCE.fakes.bothTrust) || 10;
      bothTxt = '\n' + L('both');
    }
    // 세계일주: 그려 온 「세계 일주 지도」를 후원자에게 건넨다 (증거품)
    var circTxt = '';
    if (k.circ) { var cmap = SP.takeEvidence('circum'); if (cmap) { circTxt = '\n' + L('circMap', { ev: cmap.name || '세계 일주 지도' }); pr.given = [cmap]; } }
    // 토르데시야스 조약: 새로 찾은 땅이 후원자 왕실의 몫이면 사례금이 오르고, 상대 왕실의 몫이면 줄어든다 (js/systems/treaty.js)
    var trm = !k.circ && found && ev !== 'fake' && G.Treaty ? G.Treaty.reportMod(sp, d) : null, trTxt = '';
    if (trm) { reward = Math.round(reward * trm.k / 100) * 100; trTxt = '\n' + trm.line; }
    // 빌린 배 반환 (잃었으면 배값을 사례금에서 뗀다)
    var ret = SP.returnLoan(k), lostTxt = '';
    if (ret.lost) { var cut = Math.min(reward, ret.cost); reward -= cut; lostTxt = '\n' + L('loanLost', { cut: U.num(cut) }); }
    var pl = k.circ || ev === 'fake' ? '' : SP.proofLine(pr, d, false, sp);
    // 맞이하는 말: 늦었는지, 몇 번째 거래인지, 무엇을 찾았는지에 따라 (js/data/sponsorvoice.js)
    var hailKey = late ? 'hailLate' : ((rel.done || 0) >= 3 && U.chance(0.5) ? 'hailFriend' : 'hail');
    var catLine = !k.circ && !survey && d && U.chance(0.55) && SP.catLine(sp, d);       // 무엇을 찾았는지에 맞춘 한마디 (늘 하지는 않는다)
    var greeting = survey ? L('survey') || '이미 알려진 항로를 다시 조사했군요. 기록을 보겠소.' : k.circ ? L('hailCirc') : L(hailKey, { d: d.name });
    if (catLine) {
      var joinedGreeting = greeting + ' ' + catLine;
      var i18n = G.I18N;
      // 인사와 칭찬을 따로 등록한 번역도 이어서 보여 준다.
      greeting = i18n && i18n.lang !== 'ko' ?
        (i18n.tr(joinedGreeting, true) || i18n.tx(greeting) + ' ' + i18n.tx(catLine)) : joinedGreeting;
    }
    var headTxt = greeting + (late && k.circ ? '\n' + L('pastDue') : '') +
      (pl ? '\n' + pl : '') + circTxt + bothTxt + trTxt + lostTxt;
    // 맞이한 뒤: 발견물 그림을 다시 띄우고 제독이 내놓는다 — 후원자의 관심사에 따른 반응, 부하들이 값어치를 띄우는 말 (js/systems/pitch.js)
    var pitch = !k.circ && ev !== 'fake' && found && G.Pitch && G.Pitch.on() ? true : null;
    if (pitch) {
      await UI.say(headTxt, who);
      pitch = await G.Pitch.run({ d: d, sp: sp, mode: 'contract' });
      reward = Math.max(0, Math.round(reward * pitch.k / 100) * 100); fame = Math.round(fame * pitch.fk); trustUp += pitch.trust;
      await UI.say(L('payout', { rew: U.num(reward) }), who);
      await pitch.close();
    } else await UI.say(headTxt + '\f' + L('payout', { rew: U.num(reward) }), who);
    if (ret.returned) UI.toast('빌렸던 ' + ret.returned.name + '호를 돌려주었다.', 'ship', 4000);
    SP.proofToast(pr);
    s.player.gold += reward; G.Fame.add('ex', fame);
    if (!k.circ && G.Fakes) G.Fakes.after(sp, d, ev, found);
    if (found) { st = s.disc[k.disc] || st; st.reported = sp.id; if (trm) st.claim = trm.claim; s.disc[k.disc] = st; if (G.VoyagePlans) G.VoyagePlans.first(d); if (!k.circ && G.Tudor && G.Tudor.onReport) G.Tudor.onReport(sp, d); }
    SP.addTrust(rel, trustUp); rel.done = (rel.done || 0) + 1; rel.promise = 0;
    if (k.circ) { s.flags.circDone = true; }
    if (found && !k.circ) SP.stirJealousy(sp, d);
    G.State.log(SP.holderName(sp) + '에게 「' + (k.circ ? '세계일주' : d.name) + '」' + (survey ? '의 항로 재조사 결과를' : U.jx(k.circ ? '세계일주' : d.name, '을/를')) + ' 보고했다. (사례금 ' + reward + '닢, 명성 +' + fame + (gr ? ', 증거 ' + gr.name : '') + ')');
    s.contract = null;
    var existing = G.CityWork.alreadyFound(k);
    if (found && ev !== 'fake') G.CityWork.report(existing, 1);
    await UI.alert('사례금 금화 ' + U.num(reward) + '닢과 명성 ' + fame + U.jx(String(fame), '을/를') + ' 얻었다!' + (gr && gr.k !== 1 ? '<br><span class="muted">증거 등급 「' + gr.name + '」 — 사례·명성 ×' + gr.k + '</span>' : '') + rivalReportResult(d) + (found && ev !== 'fake' ? '<br>' + G.CityWork.reportNote(existing, 1) : '') + '<br><span class="muted">' + R.fameTitle(s.player.fame) + '</span>', survey ? '항로 재조사 보고 완료' : '보고 완료');
    if (G.Names && !k.circ && found) await G.Names.onReport(d);
    G.Game.refreshHud();
    await SP.shareWithMates(reward);
    // 큰 발견이면 후원자의 도시가 귀환 잔치를 벌인다 (js/systems/festival.js)
    if (G.Fest && found && !(d && G.Disc.isLate(d.id))) await G.Fest.begin(sp.city, k.circ ? G.DISC.circum : d);
    if (G.Ending && G.Ending.check) await G.Ending.check();
  };

  /** returning home after sailing around the world */
  SP.circumReturn = async function (c) {
    var s = S();
    if (G.Achieve && G.Achieve.onCircumReturn) G.Achieve.onCircumReturn(c);
    if (!G.Disc.foundByMe('circum')) {
      // 옛 일지의 세계일주 계약에도 후원자가 제시한 항로가 들어 있다.
      if (s.contract && s.contract.circ && !G.Disc.hasHint('circum')) G.Disc.addHint('circum', 'contract:' + s.contract.sponsor);
      if (!G.Disc.hasFieldClue(G.DISC.circum)) {
        s.flags.circAwaitClue = true;
        s.circ.reported = true;
        UI.toast('세계를 한 바퀴 돌았다. 세계일주 항로를 발견하려면 후원자의 계약이나 항해 기록에서 단서를 얻어야 한다.', 'scroll');
        return;
      }
      if (!(await G.Disc.find(G.DISC.circum, 'special'))) return;
    }
    delete s.flags.circAwaitClue;
    if (s.circ) s.circ.reported = true;
    if (G.Fest && c) await G.Fest.begin(c.id, G.DISC.circum);      // 고향 부두의 귀환 잔치
  };
})(window.G = window.G || {});
