/* 여관, 시장, 교회, 도서관, 조합, 성문, 자택 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, A = G.Art, C = G.Scenes.city;
  function S() { return G.Game.state; }

  // ================================================================ 여관 (inn)
  var INN = { title: '여관', icon: 'bed', paint: 'inn', exitLabel: '여관을 나온다' };
  C.B.inn = INN;
  /** 여관 주인이 남자인가 — 그림이 남자면 말투도 남자 말투 (피드백 2026-11-11: 프랑스 여관의 남자 주인이 「어머」 하며 여자 말투) */
  function innMan() { return G.Img.npcGender('innkeeper', C.city()) === 'm'; }
  function innWife() { return C.npc('innkeeper', innMan() ? '여관 주인' : '여관 안주인'); }
  INN.resident = innWife;
  /** 같은 뜻을 안주인 말투(f)와 주인 말투(m)로 */
  function innLine(f, m) { return innMan() ? m : f; }
  INN.enter = async function (c) {
    await C.say(innWife(), C.hail(c, 'inn', innLine(['어서 오세요. 쉬어 가실래요?', '어서 오세요. 방은 깨끗하게 치워 두었어요.', '먼 길 오셨네요. 푹 쉬고 가세요.'],
      ['어서 오십시오. 묵어 가시겠습니까?', '어서 오십시오. 방은 깨끗이 치워 두었습니다.', '먼 길 오셨군요. 푹 쉬다 가십시오.'])));
    if (G.Story && G.Story.family) { try { await G.Story.family(c, 'inn'); } catch (e) { console.error(e); } }   // 이야기 모드: 고향 여관에서 아내와 어머니를 마주친다
  };
  INN.sub = function (c) { return '하룻밤 금화 ' + R.innCost(c) + '닢'; };
  INN.menu = function (c) {
    return [
      { label: '숙박', work: 'free', stay: true, icon: 'bed', onClick: function () { return INN.stay(c); } },
      { label: '항해사를 찾는다', work: 'recruit', icon: 'people', sub: (function () { var n = C.B.tavern.candidates(c).length; return n ? n + '명' : '없다'; })(), onClick: function () { return C.B.tavern.hire(c, innWife()); } },
      { label: '부하편성', work: 'organize', icon: 'people', sub: S().mates.length + '명', onClick: function () { return C.B.tavern.organize(); } },
      G.MateTalk ? G.MateTalk.menuItem(c) : null,
      { label: '허드렛일', work: 'chores', transaction: true, icon: 'tools', sub: (function () { var L = INN.workLeft(), j = S().player.innJob; if (INN.relief(c)) return '궁핍 — 날수 제한 없음'; return L <= 0 ? '쉬어야 함 (숙박 ' + Math.max(1, innCfg().restNights - ((j && j.rest) || 0)) + '밤)' : j && j.used ? '남은 ' + L + '일' : ''; })(), onClick: function () { return INN.work(c); } },
      { label: '기능', work: 'free', icon: 'gear', sub: INN.canSave(c) ? '저장 가능' : '', onClick: function () { return INN.func(c); } }
    ];
  };
  INN.canSave = function (c) { var d = S().settings.diff; if (d === 'hell' && G.Hell) return G.Hell.canSave(c); return d !== 'original' || R.isHomeNation(c); };   // 헬: 모국·작위를 받은 나라의 여관에서만
  INN.stay = async function (c, opts) {
    var s = S(), B = G.BALANCE.cityWork, cost = opts && opts.free ? 0 : R.innCost(c);
    var limit = Math.min(60, G.Game.daysUntilStop());
    if (!limit) return;
    var n = opts && opts.escorted ? 1 : await UI.number({ title: '숙박',
      text: '하룻밤에 금화 ' + cost + '닢입니다. 며칠 묵으시겠습니까?\n1박에 피로 ' + B.restPerNight + '% 감소 · 연속 ' + B.fullNights + '박이면 완전 회복' +
        (limit < 60 ? '\n현재는 최대 ' + limit + '박까지 묵을 수 있습니다.' : ''), min: 1, max: limit, value: 1, unit: '박',
      quick: [1, B.fullNights, 7, 30].filter(function (d) { return d <= limit; }).map(function (d) { return { label: d + '박', value: d }; }),
      info: function (d) { return '비용 금화 ' + U.num(d * cost) + '닢 · 피로 ' + Math.round(s.fleet.fatigue || 0) + '% → ' + G.CityWork.afterRest(s, d, s.day) + '%'; } });
    if (!n || S() !== s) return;
    n = Math.min(n, limit, G.Game.daysUntilStop());
    if (!n) return;
    if (s.player.gold < n * cost) { await C.say(innWife(), innLine('소지금이 모자라시네요.', '손님, 가진 돈이 모자라시는군요.')); return; }
    var msgs = [], oldFatigue = Math.round(s.fleet.fatigue || 0);
    await UI.fade(async function () {
      if (S() !== s) return;
      var before = s.day;
      s.player.gold -= n * cost;
      msgs = await G.Game.passDays(n, true);
      s.player.gold += (n - (s.day - before)) * cost;
      n = s.day - before;
      if (n > 0 && S() === s) {
        G.CityWork.afterRest(s, n, before, true);
        C.morning();
        G.Game.refreshHud();
      }
    });
    if (S() !== s || !n) return;
    // 묵는 동안 수명이 다했다: 그 이야기(js/systems/lifespan.js)가 이어지니 「피로가 풀렸다」는 하지 않는다 (QA 2026-10-10)
    if (G.Game.timeStopped()) { var nw = msgs.filter(function (m) { return m.history; }); if (nw.length) await C.news(nw); return; }
    s.player.hp = Math.min(100, s.player.hp + 30 * n);
    var rested = innRest(n);   // 허드렛일로 지친 몸: 열흘 넘게 묵으면 다시 석 달 일할 수 있다
    await restNews(msgs);
    G.Game.refreshHud();
    await UI.say(n + '박 숙박 · 피로 ' + oldFatigue + '% → ' + Math.round(s.fleet.fatigue) + '% · 체력 회복' + (rested === 'fresh' ? '\n허드렛일로 지친 몸도 다 나았다 — 다시 석 달까지 일할 수 있다.' : rested ? '\n(허드렛일로 지친 몸은 아직이다 — 여관에서 ' + rested + '밤 더 묵어야 다시 일할 수 있다)' : '') + '\n(' + U.fmtDate(s.date) + ')', {});
    if (G.Family && G.Family.innEvent) await G.Family.innEvent(c);
    // 숙박 대사와 다른 소식이 끝난 뒤에도 첫 발표 기록을 읽을 시간을 준다.
    if (S() === s) msgs.filter(function (m) { return m.rivalAnnouncement; }).forEach(function (m) { UI.toast(m.text, m.icon); });
  };
  async function restNews(msgs) {
    msgs.filter(function (m) { return !m.history && !m.rivalAnnouncement; }).forEach(function (m) { UI.toast(m.text, m.icon); });
    var news = msgs.filter(function (m) { return m.history; }); if (news.length) await C.news(news);
    if (G.Quest && G.Quest.showNotes) await G.Quest.showNotes();
  }
  /* 허드렛일: 모두 합쳐 석 달(G.BALANCE.innWork.maxDays 90일)을 넘겨 일할 수 없다. 여관에서 열흘(restNights) 넘게 묵으면 다시 석 달.
     (어느 도시의 여관이든 합친다 · 묵은 밤도 여러 번에 걸쳐 합친다 · s.player.innJob = {used: 일한 날, rest: 그 뒤 묵은 밤})
     일한 날만큼 명성이 내려가고(하루 1), 부엌·장터에서 그 고장 사람들과 지내며 그 고장 말을 익힌다 (s.player.lgWork[말] = 쌓인 날) */
  function innCfg() { var k = (G.BALANCE && G.BALANCE.innWork) || {}; return { maxDays: k.maxDays || 90, restNights: k.restNights || 10, famePerDay: k.famePerDay == null ? 1 : k.famePerDay, langDays: k.langDays || [40, 80, 120], reliefGold: k.reliefGold || 3000 }; }
  /* 궁핍 구제 (2026-11-23 사용자 요청): 해적·몸값·급료 등으로 소지금이 0이 되면, 최저가 배 1척 값(배가 없을 때)과 금화 reliefGold(3000)닢이
     모일 때까지 허드렛일에 석 달 제한이 없다 (s.player.innRelief = 1 — 목표에 이르면 지운다). 일하는 날만큼 시간이 흐른다. */
  function cheapestShip(c) {
    var Y = C.B.shipyard, best = null;
    try { if (Y && R.facilities(c).shipyard) Y.types(c).forEach(function (t) { if (Y.locked && Y.locked(c, t)) return; var v = Y.priceOf(c, t); if (v > 0 && (best == null || v < best)) best = v; }); } catch (e) { /* 조선소 없음 */ }
    if (best == null) for (var id in G.SHIP) { var d = G.SHIP[id], v2 = d && (d.price || d.cost); if (v2 > 0 && (!d.from || S().date.y >= d.from) && (best == null || v2 < best)) best = v2; }
    return best || 0;
  }
  /** 구제가 끝나는 소지금: 배가 없으면 최저가 배 1척 값 + reliefGold, 있으면 reliefGold */
  INN.reliefTarget = function (c) { var s = S(); return innCfg().reliefGold + (s.fleet.ships.length ? 0 : cheapestShip(c || G.CITY_DATA[s.loc.city] || {})); };
  /** 지금 궁핍 구제 중인가 — 소지금이 0이면 시작, 목표에 이르면 끝 */
  INN.relief = function (c) {
    var p = S().player;
    if (!p.innRelief && (p.gold || 0) <= 0) p.innRelief = 1;
    if (p.innRelief && (p.gold || 0) >= INN.reliefTarget(c)) delete p.innRelief;
    return !!p.innRelief;
  };
  function innJob() { var p = S().player; return p.innJob || (p.innJob = { used: 0, rest: 0 }); }
  /** 이번에 더 일할 수 있는 날 */
  INN.workLeft = function () { return Math.max(0, innCfg().maxDays - (innJob().used || 0)); };
  /** 묵은 밤을 센다: 일한 적이 있으면 rest가 쌓이고, 열흘이 되면 다시 석 달. 'fresh'(막 풀림) · 남은 밤 수 · 0(상관없음) */
  function innRest(n) {
    var j = innJob(), K = innCfg(); if (!j.used) return 0;
    j.rest = (j.rest || 0) + n;
    if (j.rest >= K.restNights) { j.used = 0; j.rest = 0; return 'fresh'; }
    return K.restNights - j.rest;
  }
  INN.rest = innRest;
  INN.work = async function (c) {
    var s = S(), w = innWife(), K = innCfg(), li = c.lang, lname = li != null ? G.LANGS[li] : null;
    var lv0 = li != null ? (s.player.lg[li] || 0) : 3;
    var j = innJob(), left = INN.workLeft(), relief = INN.relief(c), dailyPay = (8 + c.size * 4) * (0.8 + R.stat('str') / 150);
    if (relief) return reliefWork(c, w, K, j, dailyPay, li, lname, lv0);
    if (left <= 0) {
      await C.say(w, innLine('어머, 얼굴이 많이 상하셨어요. 벌써 석 달이나 쉬지 않고 일하셨잖아요. 그러다 쓰러지세요.\f여관에서 푹 쉬고 오세요. 열흘은 묵으셔야 해요. 그다음에 다시 일손을 부탁드릴게요.',
        '이런, 얼굴이 많이 상하셨습니다. 벌써 석 달이나 쉬지 않고 일하셨지요. 그러다 쓰러지십니다.\f여관에서 푹 쉬고 오십시오. 열흘은 묵으셔야 합니다. 그다음에 다시 일손을 부탁드리지요.') +
        '\f(허드렛일은 석 달을 넘길 수 없다 — 여관에서 ' + (K.restNights - (j.rest || 0)) + '밤 더 묵으면 다시 석 달 일할 수 있다)');
      return;
    }
    var v = await C.ask(w, innLine('일손이 필요하긴 해요. 부엌일과 장작 패기를 해 주시면 품삯을 드릴게요.', '마침 일손이 모자라던 참입니다. 부엌일과 장작 패기를 해 주시면 품삯을 드리지요.') + (lname && lv0 < 3 ? '\n(일하는 동안 ' + lname + U.jx(lname, '을/를') + ' 익힐 수 있지만, 바다의 제독이 허드렛일을 한다는 소문에 하루에 명성이 ' + K.famePerDay + '씩 내려갑니다)' : '\n(하루에 명성이 ' + K.famePerDay + '씩 내려갑니다)'),
      [10, 30].filter(function (d) { return d < left; }).map(function (d) { return { label: (d === 10 ? '열흘' : '한 달') + ' 일한다 (' + d + '일)', value: d }; })
        .concat([{ label: '남은 ' + left + '일을 다 일한다', value: left }, { label: '날수를 정한다 (최대 ' + left + '일)', value: -1 }, { label: '그만둔다', value: 0 }]));
    if (v === -1) v = await UI.number({ title: '허드렛일', text: innLine('며칠 일하시겠어요?', '며칠 일하시겠습니까?') + ' (석 달 가운데 남은 날 ' + left + '일 · 다 채우면 여관에서 ' + K.restNights + '밤 묵어야 다시 일할 수 있다)', min: 1, max: left, value: Math.min(30, left), unit: '일',
      quick: [{ label: '열흘', value: Math.min(10, left) }, { label: '남은 날 모두', value: left }], info: function (d) {
        return '품삯 약 ' + U.num(Math.round(d * dailyPay)) + '닢 · 통합 명성 약 ' + U.num(Math.max(0, G.Fame.get() - d * K.famePerDay));
      } });
    if (!v) return;
    v = Math.min(left, v);
    var day0 = s.day;
    await UI.fade(function () { return G.Game.passDays(v, true); });
    if (S() !== s) return;
    v = Math.max(0, Math.min(v, s.day - day0));
    if (!v) return;
    j.used = (j.used || 0) + v; j.rest = 0;
    var pay = Math.round(v * dailyPay);
    s.player.gold += pay;
    var lost = -G.Fame.add('so', -v * K.famePerDay);
    // 말 익히기 — 지력 50이면 하루가 하루, 지력이 높을수록 빨리
    var learned = '';
    if (!(s.life && s.life.end) && li != null && lv0 < 3) {
      var lw = s.player.lgWork || (s.player.lgWork = {}), got = v * (0.6 + (R.stat('int') || 50) / 125);
      lw[li] = (lw[li] || 0) + got;
      var lv = lv0;
      while (lv < 3 && lw[li] >= K.langDays[lv]) { lw[li] -= K.langDays[lv]; lv++; }
      if (lv >= 3) lw[li] = 0;
      s.player.lg[li] = lv;
      learned = lv > lv0 ? '\f' + lname + ' 실력이 늘었다! (' + G.LANG_LV[lv0] + ' → ' + G.LANG_LV[lv] + ')'
        : '\f' + lname + U.jx(lname, '이/가') + ' 조금 귀에 익었다. (다음 단계 「' + G.LANG_LV[lv + 1] + '」까지 약 ' + Math.ceil((K.langDays[lv] - lw[li]) / (0.6 + (R.stat('int') || 50) / 125)) + '일)';
      if (lv > lv0) G.State.log(c.name + '의 여관에서 ' + v + '일 일하며 ' + lname + U.jx(lname, '을/를') + ' 익혔다 (' + G.LANG_LV[lv] + ').');
    }
    G.Game.refreshHud();
    if (s.life && s.life.end) return;
    var after = INN.workLeft();
    await C.say(w, innLine('수고하셨어요. 이게 약속한 돈이에요. (금화 ' + U.num(pay) + '닢)\f바다의 사나이가 이런 일까지 하시다니... 힘내세요!',
      '수고하셨습니다. 약속한 품삯입니다. (금화 ' + U.num(pay) + '닢)\f바다의 사나이가 이런 일까지 하시다니... 힘내십시오!') + (lost ? '\f(허드렛일을 한다는 소문이 돌아 명성이 ' + U.num(lost) + ' 내려갔다.)' : '') + learned +
      (after > 0 ? '\f(석 달 가운데 남은 날: ' + after + '일)' : '\f(석 달을 꼬박 일했다 — 여관에서 ' + K.restNights + '밤 넘게 묵어야 다시 일할 수 있다)'));
  };
  /** 궁핍 구제 중의 허드렛일 — 석 달 제한·쉬어야 하는 밤이 없다. 목표 금액까지 일하는 날을 고를 수 있다 */
  async function reliefWork(c, w, K, j, dailyPay, li, lname, lv0) {
    var s = S(), target = INN.reliefTarget(c), need = Math.max(1, Math.ceil((target - s.player.gold) / Math.max(1, dailyPay))), noShip = !s.fleet.ships.length;
    var goal = noShip ? '가장 싼 배 한 척 값과 금화 ' + U.num(K.reliefGold) + '닢' : '금화 ' + U.num(K.reliefGold) + '닢';
    var v = await C.ask(w, innLine('사정이 어려우시다고 들었어요. 형편이 나아질 때까지 얼마든지 일하세요. 품삯은 꼬박꼬박 드릴게요.', '사정이 딱하시다고 들었습니다. 형편이 나아질 때까지 얼마든지 일하십시오. 품삯은 꼬박꼬박 드리지요.') +
      '\n(궁핍 구제 중에는 명성이 유지됩니다. ' + goal + '이 모일 때까지 날수 제한 없이 일할 수 있다 · 지금 ' + U.num(s.player.gold) + ' / ' + U.num(target) + '닢 · 하루 품삯 약 ' + U.num(Math.round(dailyPay)) + '닢)',
      [{ label: '목표 금액이 모일 때까지 일한다 (약 ' + need + '일)', value: need }, { label: '열흘 일한다 (10일)', value: 10 }, { label: '한 달 일한다 (30일)', value: 30 }, { label: '날수를 정한다', value: -1 }, { label: '그만둔다', value: 0 }]);
    if (v === -1) v = await UI.number({ title: '허드렛일', text: innLine('며칠 일하시겠어요?', '며칠 일하시겠습니까?') + ' (목표까지 약 ' + need + '일)', min: 1, max: Math.max(need, 3650),
      quick: [{ label: '열흘', value: 10 }, { label: '목표까지', value: need }], info: function (d) { return '품삯 약 ' + U.num(Math.round(d * dailyPay)) + '닢 · 명성 유지'; } });
    if (!v) return;
    var day0 = s.day;
    await UI.fade(function () { return G.Game.passDays(v, true); });   // 일하는 날만큼 시간이 흐른다
    if (S() !== s) return;
    v = Math.max(0, Math.min(v, s.day - day0));
    if (!v) return;
    var pay = Math.round(v * dailyPay);
    s.player.gold += pay;
    if (!(s.life && s.life.end) && li != null && lv0 < 3) {   // 말 익히기 (보통 허드렛일과 같다)
      var lw = s.player.lgWork || (s.player.lgWork = {}), lv = lv0; lw[li] = (lw[li] || 0) + v * (0.6 + (R.stat('int') || 50) / 125);
      while (lv < 3 && lw[li] >= K.langDays[lv]) { lw[li] -= K.langDays[lv]; lv++; }
      if (lv >= 3) lw[li] = 0;
      s.player.lg[li] = lv;
    }
    G.Game.refreshHud();
    if (s.life && s.life.end) return;
    var done = !INN.relief(c);
    G.State.log(c.name + '의 여관에서 ' + v + '일 허드렛일을 했다. (품삯 금화 ' + U.num(pay) + '닢)');
    await C.say(w, innLine('수고하셨어요. 이게 약속한 돈이에요. (금화 ' + U.num(pay) + '닢)', '수고하셨습니다. 약속한 품삯입니다. (금화 ' + U.num(pay) + '닢)') +
      (done ? '\f이제 다시 바다로 나설 밑천이 생겼다. (궁핍 구제가 끝났다 — 허드렛일은 다시 석 달까지)' : '\f(목표까지 금화 ' + U.num(Math.max(0, INN.reliefTarget(c) - s.player.gold)) + '닢 남았다)'));
    if (done) { j.used = 0; j.rest = 0; }
  }
  INN.func = async function (c) {
    var v = await UI.choose('기능', [
      { label: '항해 일지 기록 (저장)', value: 'save', icon: 'save', disabled: !INN.canSave(c), right: INN.canSave(c) ? '' : S().settings.diff === 'hell' ? '모국·작위를 받은 나라의 여관에서만' : '모국의 여관에서만' },
      { label: '항해 일지 불러오기', value: 'load', icon: 'book' },
      { label: '설정', value: 'menu', icon: 'gear' }
    ], { width: 520 });
    if (v === 'save') await G.Info.saveMenu();
    else if (v === 'load') await G.Scenes.title.loadMenu();
    else if (v === 'menu') await G.Info.settings();
  };

  // ================================================================ 시장 (item market)
  var MK = { title: '시장', icon: 'sack', paint: 'market', exitLabel: '시장을 나온다' };
  C.B.market = MK;
  function vendor() { return C.npc('vendor', '상인'); }
  MK.resident = vendor;
  /** 이 도시 시장에 나와 있는 전설의 갑옷 (아직 아무도 사 가지 않은 것) */
  MK.legends = function (c) {
    var s = S(), sold = s.legendSold || {};
    return G.ITEMS.filter(function (it) { return it.legendCity === c.id && !sold[it.id] && (!it.from || s.date.y >= it.from); });
  };
  /** 다른 도시 시장에 나온 전설의 갑옷 가운데 이 도시 상인이 귀띔할 만한 것 (같은 지역·이웃 지역) */
  MK.legendRumor = function (c) {
    var s = S(), sold = s.legendSold || {};
    var L = G.ITEMS.filter(function (it) {
      if (it.legendCity == null || it.legendCity === c.id || sold[it.id]) return false;
      var t = G.CITY_DATA[it.legendCity]; return t && R.cityExists(t) && G.REGION_DIST[c.region] && G.REGION_DIST[c.region][t.region] <= 1;
    });
    // 가까운 도시의 소문일수록 자주 들린다
    return L.length ? U.weighted(L, function (it) { var t = G.CITY_DATA[it.legendCity]; return 1 / Math.pow(1 + G.Geo.dist(c.lon, c.lat, t.lon, t.lat) / 10, 2); }) : null;
  };
  /** 시장에 들어설 때 상인의 한마디: 이 도시에 전설의 갑옷이 있으면 자랑, 없으면 가끔 다른 도시 소문 (G.BALANCE.legendArmor) */
  MK.legendTalk = function (c) {
    var K = (G.BALANCE && G.BALANCE.legendArmor) || {}, s = S(), seen = s.legendSeen || (s.legendSeen = {});
    var here = MK.legends(c)[0];
    if (here) {
      if (seen[here.id] && !U.chance(K.hereAgain == null ? 0.3 : K.hereAgain)) return null;
      seen[here.id] = 1;
      return '눈이 밝은 손님이라면 저 안쪽 진열대를 보게. 「' + here.name + '」일세. 평생 한 번 볼까 말까 한 물건이지 — 이 세상에 딱 한 벌이니, 사 갈 사람이 나서면 그걸로 끝이야. 값은 금화 ' + U.num(mkBase(here)) + '닢.';
    }
    if (!U.chance(K.rumor == null ? 0.3 : K.rumor)) return null;
    var it = MK.legendRumor(c); if (!it) return null;
    var t = G.CITY_DATA[it.legendCity];
    return '그러고 보니 ' + t.name + ' 시장에 「' + it.name + '」' + U.jx(it.name, '이/가') + ' 나왔다더군. 금화 ' + U.num(Math.round(it.price / 1000) * 1000) + '닢쯤 부른다던가. 진짜라면 왕이라도 탐낼 물건이지.';
  };
  MK.stock = function (c) {
    var s = S(), rng = U.makeRng(c.id * 7717 + Math.floor(s.day / 45));
    // 라임 절임은 파는 고장이면 늘 있다 (긴 항해의 목숨줄)
    // 처음 떠나는 도시(고향)에는 나침반·육분의가 늘 있다 (G.BALANCE.homeTools)
    var always = s.player && s.player.home === c.id ? ((G.BALANCE && G.BALANCE.homeTools) || []) : [];
    var eligible = G.ITEMS.filter(function (it) { return it.price > 0 && !it.rare && (always.indexOf(it.id) >= 0 || (it.reg.indexOf(c.region) >= 0 && (!it.subRegion || G.subRegion(c) === it.subRegion) && (!it.marketRel || c.rel === it.marketRel) && (it.marketMinLat == null || c.lat >= it.marketMinLat) && (!it.from || s.date.y >= it.from))); });
    // 다른 물건의 45일 추첨 순서는 유지한다. 악기만 별도의 주간 입고 목록으로 고른다.
    var stock = eligible.filter(function (it) {
      if (it.ring) {
        // 약속 반지는 어디서나 늘 판다. 예전 판매 지역에서만 난수를 한 번 써서 다음 상품의 추첨 순서를 지킨다.
        if (c.region <= 2) rng();
        return true;
      }
      var picked = rng() < 0.7 || it.id === 'lime' || always.indexOf(it.id) >= 0;
      return picked && it.kind !== 'instrument' && it.kind !== 'medicine' && !it.legendary;
    });
    // 조선에서 출발하기 전에 잠입 차림을 갖출 수 있다. 다른 물건의 추첨 순서는 유지한다.
    if (s.player.nation === 'KR' && (s.player.home === c.id || G.subRegion(c) === '조선')) {
      ['turban', 'cloak'].forEach(function (id) { if (stock.indexOf(G.ITEM[id]) < 0) stock.push(G.ITEM[id]); });
    }
    // 희소품은 주간 입고. 재입장·저장 복원으로 재추첨하거나 재구입하지 못한다.
    var period = Math.floor(s.day / G.BALANCE.marketMedicineDays);
    var rareRng = U.makeRng(c.id * 17011 + period), bought = s.marketRareBought && s.marketRareBought[c.id];
    var meds = eligible.filter(function (it) { return it.kind === 'medicine'; });
    var jewels = eligible.filter(function (it) { return it.legendary; });
    if (rareRng() < G.BALANCE.marketMedicineChance && meds.length) {
      var med = meds[Math.floor(rareRng() * meds.length)];
      if (!bought || bought.period !== period || !bought.ids[med.id]) stock.push(med);
    }
    if (rareRng() < G.BALANCE.marketLegendChance && jewels.length) {
      var jewel = jewels[Math.floor(rareRng() * jewels.length)];
      if (!bought || bought.period !== period || !bought.ids[jewel.id]) stock.push(jewel);
    }
    // 전설의 갑옷: 그 고장 시장에 딱 한 벌 (js/data/items.js legendCity) — 누가 사 가면 다시 나오지 않는다
    stock = MK.legends(c).concat(stock);
    var pool = eligible.filter(function (it) { return it.kind === 'instrument'; });
    var max = Math.max(0, Math.floor(G.BALANCE.marketInstrumentMax)), days = Math.max(1, G.BALANCE.marketInstrumentDays);
    if (!pool.length || !max) return stock;
    var week = Math.floor(s.day / days), order = U.makeRng(c.id * 7717), pick = U.makeRng(c.id * 7717 + week);
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(order() * (i + 1)), tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp; }
    // 도시마다 섞은 차례에서 하나는 꼭 진열한다. 지난주의 그 악기는 빼서, 후보가 넉넉하면 같은 목록이 연속되지 않는다.
    // 나머지는 주마다 무작위로 고른다. 모든 악기가 언젠가는 입고되며, 재방문·불러오기로 다시 추첨하지 않는다.
    var head = pool[week % pool.length], previous = pool[(week + pool.length - 1) % pool.length];
    var instruments = [head], spare = pool.filter(function (it) { return it !== head && (pool.length <= max || it !== previous); });
    while (instruments.length < max && spare.length) instruments.push(spare.splice(Math.floor(pick() * spare.length), 1)[0]);
    stock = stock.concat(instruments);
    return stock;
  };
  /** 경리가 흥정해 둔 값 (이번 방문): {ok, buy, sell} */
  function mkDeal() { var cur = C.current(); return cur && cur.mk && cur.mk.buy ? cur.mk : null; }
  function hagStat(c) { return C.B.trade && C.B.trade.haggleStat ? C.B.trade.haggleStat(c) : { p: 0, d: 0, dealP: 0, dealD: 0 }; }
  function acctLv() { return G.Acct ? G.Acct.lv() : Math.max(0, Math.min(3, R.skill('acct') || 0)); }
  /** 시장 값: 기본값 × 이 도시 시세(무기는 무기 갈래, 선물은 사치품·기호품·공예품 …) × 경리가 흥정한 값 */
  function mkBase(it) { return Math.max(1, Math.round(it.price * R.itemMult(C.city(), it) * R.itemLevel(C.city(), it))); }   // × 물가 (이름난 물건은 그대로)
  function mkBuy(it) { var d = mkDeal(), b = mkBase(it); return d ? Math.max(1, Math.round(b * Math.min(1, d.buy))) : b; }
  // 이 도시에서 산 물건(it.from)은 치른 값(it.paid)보다 비싸게 되팔 수 없다 — 깎아 사서 그 자리에서 되팔아 남기던 것을 막는다
  function mkSell(it) { var d = mkDeal(), c0 = C.city(), v = Math.round(itemValue(it) * R.itemMult(c0, it) * R.itemLevel(c0, it)); v = d ? Math.round(v * Math.max(1, d.sell)) : v; var bp = c0 && R.paidAt ? R.paidAt(it, c0.id) : (c0 && it.from === c0.id ? it.paid : null); if (bp != null) v = Math.min(v, bp); return v; }
  /** 물건의 능력치 한 줄 (구입·매각 목록과 확인 창) */
  function itemStat(it) {
    var d = G.ITEM[it.id] || {}, k = d.kind || it.kind;
    if (k === 'medicine') return '건강 +' + d.heal + ' · 재고 1개';
    var ist = R.itemStatText ? R.itemStatText(it.id) : '', base = k === 'weapon' ? '공격 ' + d.atk : k === 'armor' ? '방어 ' + d.def : k === 'gift' && d.gv ? '호감 ' + d.gv : k === 'mgift' && d.gv ? '남자 선물 ' + d.gv : k === 'instrument' ? '악기' + (d.military ? ' · 군악' : '') : (G.ITEM_KIND[k] || '');
    if (G.Ward && G.Ward.text(it.id)) ist = (ist ? ist + ' · ' : '') + G.Ward.text(it.id);   // 수호 유물: 막는 공격 (js/data/relics.js ward)
    return ist ? (base ? base + ' · ' : '') + ist : base;   // 책 → 지력, 악기·장신구·놀이 도구 → 매력
  }
  MK.itemStat = itemStat;
  MK.sellValue = mkSell;
  function mkThumb(it) {
    if (!it || !G.Img) return null;
    var rl = G.RELIC && G.RELIC[it.id], key = G.Img.pick(rl ? G.Img.chain.relic(rl) : G.Img.chain.item(it));
    return key ? G.Img.src(key) : (it.kind === 'instrument' || it.kind === 'medicine' || it.marketCollection) && G.Art && G.Art.relicArt ? G.Art.relicArt(it, 128, 128, { transparent: true }).toDataURL() : null;
  }
  MK.price = mkBuy;
  /** 값이 보통보다 5% 넘게 비싸면 ▲, 싸면 ▼ */
  function mkTrend(it) { var k = R.itemMult(C.city(), it); return k > 1.05 ? ' <span class="warn-text" title="시세 ' + Math.round(k * 100) + '%">▲</span>' : k < 0.95 ? ' <span class="good-text" title="시세 ' + Math.round(k * 100) + '%">▼</span>' : ''; }
  MK.enter = async function (c) { var cur = C.current(); if (cur) { cur.mk = null; cur.mkBuyDeals = 0; } await C.say(vendor(), C.hail(c, 'market', ['자네, 보는 눈이 있군. 좋은 물건이 많다네.', '구경하고 가게! 먼 나라에서 온 물건도 있다네.', '팔고 싶은 물건이 있으면 어디 보여주게!']));
    var lt = MK.legendTalk ? MK.legendTalk(c) : null; if (lt) await C.say(vendor(), lt);   // 전설의 갑옷 자랑·소문
  };
  MK.help = function () { return '무기·도구·장신구 · 약 0~1개(' + G.BALANCE.marketMedicineDays + '일마다 입고) · 악기 최대 ' + G.BALANCE.marketInstrumentMax + '종(' + G.BALANCE.marketInstrumentDays + '일마다 교체)'; };
  MK.menu = function (c) {
    return [
      { label: '구입', transaction: true, icon: 'coin', onClick: function () { return MK.buy(c); } },
      { label: '매각', transaction: true, icon: 'sack', onClick: function () { return MK.sell(c); } },
      G.BlackMarket && G.CityWork.business('market').night && G.BlackMarket.menuItem(c),
      { label: '시세', icon: 'chart', sub: '물건 값 ' + Math.round(U.sum(Object.keys(R.ITEM_CATS), function (k) { return R.itemMult(c, { id: '_', kind: k }); }) / Object.keys(R.ITEM_CATS).length * 100) + '%', onClick: function () { return C.B.trade.quotes(c); } },
      acctLv() ? { label: R.purser() ? '값 후려치기' : '값 깎기', icon: 'scales', sub: mkDeal() ? (mkDeal().ok ? '성공 · 결제 협상 ' + Math.max(0, (G.Acct ? G.Acct.marketDeals() : acctLv()) - ((C.current() && C.current().mkBuyDeals) || 0)) + '번' : '실패') : R.purser() ? '경리 ' + R.purser().name : '회계 ' + acctLv(), dim: !!(C.current() && C.current().mk), onClick: function () { return MK.haggle(c); } } : null,
      { label: '소지품', work: 'free', icon: 'chest', sub: R.slotsUsed() + '/' + R.ITEM_MAX, onClick: function () { return G.Info.open('items'); } },
      // 발견물이 있을 것으로 짐작되는 고장의 시장: 그 발견물의 모조품 (js/systems/fakes.js) — 달마다 7일, 중도시 이상, 한 번에 2개
      G.Fakes && G.Fakes.shown(c) ? { label: '모조품 상인', icon: 'seal', sub: G.Fakes.left(c) ? G.Fakes.stock(c).length + '가지 · 오늘 ' + G.Fakes.left(c) + '개 남음' : '오늘 몫은 다 팔림', dim: !G.Fakes.left(c), onClick: function () { return G.Fakes.buy(c); } } : null
    ].filter(Boolean);
  };
  /** 시장에서 한 번에 살 수 있는 수량. 거래 상한은 99개이고 금화·소지품 칸이 실제 상한을 더 줄인다. */
  MK.buyMax = function (it, price) {
    var s = S(), pr = price == null ? mkBuy(it) : price;
    var own = R.itemCount(it.id), hasStack = own > 0;
    if (!hasStack && R.slotsUsed() >= R.ITEM_MAX) return 0;
    var cap = it.legendCity != null || it.kind === 'medicine' || it.legendary ? Math.min(1, 99 - own) : 99 - own;   // 전설의 갑옷은 한 벌뿐
    return Math.max(0, Math.min(cap, pr > 0 ? Math.floor(s.player.gold / pr) : 99));
  };
  /** 후려치기 성공 뒤 결제 직전의 추가 협상. 회계 단계마다 한 번씩 시도하고, 실패해도 먼저 정한 가격은 지킨다. */
  MK.checkoutDeal = async function (c, it, qty, unit) {
    var cur = C.current(), lv = acctLv(), max = G.Acct ? G.Acct.marketDeals() : lv, used = cur ? (cur.mkBuyDeals || 0) : 0;
    var total = unit * qty;
    if (!mkDeal() || !lv || used >= max) return { total: total, dealt: false };
    var left = max - used;
    var v = await UI.ask('이미 깎은 값은 <b>' + U.num(total) + '</b>닢입니다. 회계 ' + lv + '의 셈으로 결제 전에 한 번 더 값을 깎아 보겠습니까?<br><span class="muted">추가 협상 ' + left + '번 남음 · 거절당해도 먼저 정한 가격은 그대로입니다.</span>', [
      { label: '한 번 더 흥정한다', value: 'deal', icon: 'scales' },
      { label: '정한 값에 산다', value: 'buy', icon: 'coin' },
      { label: '그만둔다', value: 'cancel' }
    ], R.purser() ? G.Scenes.mateSpeaker('purser') : {});
    if (v === 'cancel' || v == null) return { cancel: true, total: total };
    if (v !== 'deal') return { total: total, dealt: false };
    if (cur) cur.mkBuyDeals = used + 1;
    var hs = hagStat(c);
    var chance = Math.min(0.95, (G.Acct ? G.Acct.marketDealChance() : 0.45 + lv * 0.1) + hs.dealP);
    var disc = (G.Acct ? G.Acct.marketDealDisc() : lv * 0.02) + hs.dealD;
    if (U.chance(chance)) {
      total = Math.max(qty, Math.round(total * (1 - disc)));
      await C.say(vendor(), '장부까지 다시 맞춰 보니 빈틈이 없군. 좋아, 금화 ' + U.num(total) + '닢에 넘기겠네.');
      UI.toast('결제 협상 성공(회계 ' + lv + ') · 추가 ' + Math.round(disc * 100) + '% 할인', 'scales');
      return { total: total, dealt: true, ok: true, disc: disc };
    }
    await C.say(vendor(), '이미 많이 깎아 주었네. 더는 안 되지만, 먼저 정한 값은 지키지.');
    UI.toast('추가 협상은 거절당했다 · 먼저 깎은 가격은 유지', 'scales');
    return { total: total, dealt: true, ok: false };
  };
  MK.buy = async function (c) {
    var s = S();
    for (;;) {
      var st = MK.stock(c);
      if (!st.length) { await C.say(vendor(), '미안하네, 지금 물건이 떨어지고 없네.'); return; }
      var v = await UI.choose('구입 아이템 선택 — 소지금 ' + U.num(s.player.gold) + '닢', st.map(function (it) {
        var ex = itemStat(it);
        return { label: G.I18N.itemLabel(it) + (it.legendCity != null || it.legendary ? ' <span class="tag ev-up" title="희귀한 전설의 물건">전설</span>' : '') + ' <small class="muted">' + ex + '</small>', right: U.num(mkBuy(it)) + '닢' + (mkBuy(it) < mkBase(it) ? ' <s class="muted">' + U.num(mkBase(it)) + '</s>' : '') + mkTrend(it), value: it.id, cat: it.kind, desc: it.desc, thumb: mkThumb(it), icon: it.kind === 'weapon' ? 'sword' : it.kind === 'armor' ? 'shield' : it.kind === 'gift' ? 'heart' : it.kind === 'instrument' ? 'note' : 'compass', disabled: mkBuy(it) > s.player.gold };
      }), { width: 700, catName: function (k) { return G.ITEM_KIND[k] || k; }, catOrder: G.ItemCat && G.ItemCat.ORDER });
      if (!v) return;
      var it = G.ITEM[v];
      var name = G.I18N.itemLabel(it);
      var pr = mkBuy(it);
      var mx = MK.buyMax(it, pr);
      if (mx <= 0) { await C.mate(R.slotsUsed() >= R.ITEM_MAX ? '이 이상 가질 수 없습니다! (자택 보관함에 맡길 수 있습니다)' : '소지금이 모자랍니다.'); return; }
      var own = R.itemCount(it.id);
      var scarce = it.kind === 'medicine' || it.legendary || it.legendCity != null;
      var q = await UI.number({ title: name + ' 구입', text: '한 개에 금화 ' + U.num(pr) + '닢. 몇 개 사겠습니까?<br><span class="muted">' + (scarce ? '이번 입고에는 1개만 살 수 있습니다.' : '같은 아이템은 한 칸에 묶이며, 한 종류를 최대 99개까지 가질 수 있습니다.') + '</span>', min: 1, max: mx, value: 1, unit: '개',
        quick: [{ label: '1개', value: 1 }, { label: '10개', value: Math.min(10, mx) }, { label: '최대 ' + mx + '개', value: mx }],
        info: function (n) { return '<b>' + U.num(n * pr) + '</b>닢 · 구입 뒤 ' + name + ' ' + (own + n) + '/99개'; } });
      if (q == null) continue;
      var deal = await MK.checkoutDeal(c, it, q, pr);
      if (deal.cancel) continue;
      var pic = mkThumb(it), ask = name + ' <b>' + q + '개</b><br><span class="muted">' + it.desc + '</span><br>금화 ' + U.num(deal.total) + '닢에 사겠습니까?' + (deal.ok ? '<br><span class="good-text">회계 추가 협상 할인 적용</span>' : '');
      if (!(await UI.confirm(pic ? '<div class="item-show"><img src="' + pic + '" alt=""><div>' + ask + '</div></div>' : ask, '산다', '그만둔다'))) continue;
      if ((it.kind === 'medicine' || it.legendary) && !MK.stock(c).some(function (x) { return x.id === v; })) continue;
      s.player.gold -= deal.total;
      if (it.kind === 'medicine' || it.legendary) {
        var period = Math.floor(s.day / G.BALANCE.marketMedicineDays);
        s.marketRareBought = s.marketRareBought || {};
        var b = s.marketRareBought[c.id];
        if (!b || b.period !== period) b = s.marketRareBought[c.id] = { period: period, ids: {} };
        b.ids[it.id] = true;
      }
      R.addMarketItems(v, q, c.id, Math.round(deal.total / q)); MK.boughtTotal = (MK.boughtTotal || 0) + q;
      if (it.legendCity != null) { (s.legendSold = s.legendSold || {})[it.id] = U.dateNum(s.date); G.State.log(c.name + ' 시장에서 전설의 갑옷 「' + it.name + '」' + U.jx(it.name, '을/를') + ' 손에 넣었다.'); }
      if ((it.kind === 'weapon' && (!s.player.equip.weapon || G.ITEM[s.player.equip.weapon].atk < it.atk)) || (it.kind === 'armor' && (!s.player.equip.armor || G.ITEM[s.player.equip.armor].def < it.def))) {
        if (await UI.confirm(it.name + U.j(it.name, '을/를').slice(it.name.length) + ' 바로 장비하겠습니까?')) s.player.equip[it.kind] = v;
      }
      await C.say(vendor(), q > 1 ? it.name + ' ' + q + '개, 잘 챙겨 가게. 고맙네!' : '고맙네!');
      if (G.Achieve && G.Achieve.playPending) await G.Achieve.playPending();
    }
  };
  MK.sell = async function (c) {
    var s = S(), soldAny = false;
    MK._scroll = 0;   // 판 뒤 다시 여는 창은 보던 자리 그대로 (2026-10-29 피드백) — 시장에 새로 들어올 때만 처음부터
    for (;;) {
      if (R.mergeItems) R.mergeItems();   // 같은 물건은 한 칸
      var list = s.player.items.map(function (it, i) { return { it: it, i: i }; }).filter(function (x) { var d = G.ITEM[x.it.id]; return !(x.it.evidence) && !(d && d.noSell); });   // noSell: 맡은 물건 (임진왜란의 비단 — js/data/imjin.js)
      if (!list.length) {
        if (soldAny) { await C.say(vendor(), '이것으로 가져온 물건은 다 받았네. 좋은 거래였어!'); return; }   // 방금 마지막 물건을 판 뒤
        await C.say(vendor(), '응? 도대체 무엇을 팔겠다는 건가?'); return;
      }
      // 여러 개를 골라 한꺼번에 판다 (2026-10-28): 전체 선택 뒤 팔지 않을 것만 끄고, 물건마다 수량은 막대로 (처음에는 가진 만큼 모두)
      var pickedRows = await MK.sellPick(c, list);
      if (!pickedRows) return;
      var total = 0, cnt = 0, proofs = [], rels = [], lines = [];
      pickedRows.forEach(function (p) { total += p.val * p.q; cnt += p.q; if (R.isProof(p.x.it)) proofs.push(G.DISC[p.x.it.disc].name); if (G.RELIC && G.RELIC[p.x.it.id]) rels.push(p); lines.push(U.esc(R.itemName(p.x.it)) + (p.q > 1 ? ' <b>' + p.q + '개</b>' : '') + ' <small class="muted">' + U.num(p.val * p.q) + '닢</small>'); });
      // 상인의 값 부르기는 유물일 때만 — 여느 물건은 곧바로 확인 창 (2026-10-20)
      if (rels.length) await C.say(vendor(), rels.length > 1 ? U.pick(['이, 이건...! 진귀한 유물이 ' + rels.length + '점이나! 평생 한 번 볼까 말까 한 것들이지.', '호오, 이런 물건들을 한꺼번에 보다니. 값은 잘 쳐 주겠네.']) : U.pick(['이, 이건...! 이런 물건은 평생 한 번 볼까 말까 하지. 금화 ' + U.num(rels[0].val) + '닢 내겠네.', '호오, 진귀한 물건이로군. 금화 ' + U.num(rels[0].val) + '닢이면 어떤가?']));
      var warn = proofs.length ? '<br><span class="warn-text">' + proofs.map(function (n) { return '「' + U.esc(n) + '」'; }).join('·') + ' 발견의 증거가 들어 있습니다. 아직 보고·발표하지 않았으니, 팔면 증거가 모자라 사례금과 명성이 줄 수 있습니다.</span>' : '';
      // 장비 중인 무기·갑옷을 모두 팔면 장비가 풀린다 (전체 선택으로 함께 골라졌을 수 있다)
      var eqOff = pickedRows.filter(function (p) { var id = p.x.it.id; return (s.player.equip.weapon === id || s.player.equip.armor === id) && p.q >= R.itemCount(id); });
      if (eqOff.length) warn += '<br><span class="warn-text">장비 중인 ' + eqOff.map(function (p) { return U.esc(R.itemName(p.x.it)); }).join('·') + '도 팝니다 — 장비가 풀립니다.</span>';
      var one = pickedRows.length === 1 ? pickedRows[0] : null, ask;
      if (one) {
        var pic = mkThumb((G.RELIC && G.RELIC[one.x.it.id]) || G.ITEM[one.x.it.id]), st0 = itemStat(one.x.it), dsc = (G.ITEM[one.x.it.id] && G.ITEM[one.x.it.id].desc) || one.x.it.desc || '';
        ask = R.itemName(one.x.it) + (one.q > 1 ? ' <b>' + one.q + '개</b>' : '') + (st0 ? ' <small class="muted">' + st0 + '</small>' : '') + (dsc ? '<br><span class="muted">' + U.esc(dsc) + '</span>' : '') + '<br>금화 ' + U.num(total) + '닢에 팔겠습니까?' + warn;
        if (pic) ask = '<div class="item-show"><img src="' + pic + '" alt=""><div>' + ask + '</div></div>';
      } else ask = pickedRows.length + '가지 ' + cnt + '개를 금화 <b>' + U.num(total) + '</b>닢에 팔겠습니까?<div style="margin-top:6px;font-size:15px;max-height:30vh;overflow:auto">' + lines.join('<br>') + '</div>' + warn;
      if (!(await UI.confirm(ask, '판다', '그만둔다'))) continue;
      pickedRows.forEach(function (p) {
        var id = p.x.it.id;
        for (var qi = 0; qi < p.q; qi++) R.removeItemObject(p.x.it);
        if (s.player.equip.weapon === id && !R.hasItem(id)) s.player.equip.weapon = null;
        if (s.player.equip.armor === id && !R.hasItem(id)) s.player.equip.armor = null;
      });
      s.player.gold += total; soldAny = true;
      if (pickedRows.length > 1) UI.toast(pickedRows.length + '가지 ' + cnt + '개를 팔아 금화 ' + U.num(total) + '닢을 받았다.', 'coin');
      G.Game.refreshHud();
    }
  };
  /** 시장 매각 창: 체크박스로 여러 물건을 고르고(전체 선택·전체 해제·찾기), 물건마다 수량을 막대로 정한다.
      돌려주는 값: [{x, q, val}] (고른 것) 또는 null (돌아간다) */
  MK.sellPick = function (c, list) {
    var s = S();
    var rows = list.map(function (x, k) {
      var d = G.ITEM[x.it.id] || {}, val = mkSell(x.it), have = R.itemQty(x.it);
      var eq = s.player.equip.weapon === x.it.id || s.player.equip.armor === x.it.id;
      var pf = R.isProof(x.it), rl = G.RELIC && G.RELIC[x.it.id];
      var ex = itemStat(x.it), here = R.paidAt ? R.paidAt(x.it, c.id) != null : x.it.from === c.id, bought = R.buysOf ? Object.keys(R.buysOf(x.it)).filter(function (k2) { return G.CITY_DATA[k2] && +k2 !== c.id; }) : [];
      var th = mkThumb(rl || d), nm = R.itemName(x.it);
      return '<tr data-ck data-k="' + k + '" data-q="' + U.esc(nm + ' ' + (d.kind || '') + (pf ? ' 증거' : '') + (rl ? ' 유물' : '')) + '"' + (G.ItemCat ? G.ItemCat.attrs(x.it, val) : '') + ' title="' + U.esc(d.desc || x.it.desc || '') + '">' +
        '<td style="width:30px"><input type="checkbox" class="mpick" data-k="' + k + '"></td>' +
        '<td>' + (G.ItemPin ? G.ItemPin.button(x.it) + ' ' : '') + (th ? '<img class="mkthumb" src="' + th + '" alt="">' : '') + '<b>' + U.esc(nm) + '</b>' + (ex ? ' <small class="muted">' + ex + '</small>' : '') + (eq ? ' <span class="tag">장비 중</span>' : '') +
        (pf ? ' <span class="tag">「' + U.esc(G.DISC[x.it.disc].name) + '」 증거</span>' : rl ? ' <span class="tag">유물</span>' : '') +
        (here ? ' <span class="tag warn-text" title="이 시장에서 산 물건은 치른 값보다 비싸게 되팔 수 없습니다">여기서 삼 · 치른 값까지만</span>' : bought.length ? ' <small class="muted">' + bought.map(function (k2) { return G.CITY_DATA[k2].name; }).join('·') + '에서 삼</small>' : '') + '</td>' +
        '<td class="num">' + U.num(val) + '닢</td>' +
        '<td class="num" style="white-space:nowrap">' + (have > 1 ? '<input type="range" class="mqr" data-k="' + k + '" min="1" max="' + have + '" value="' + have + '" title="끌어서 몇 개 팔지 정한다"> ' : '') +
        '<input type="number" class="mq" data-k="' + k + '" min="1" max="' + have + '" value="' + have + '"' + (have > 1 ? '' : ' disabled') + '> <small class="muted">/ ' + have + '</small></td>' +
        '<td class="num mk-sub" data-k="' + k + '">' + U.num(val * have) + '닢</td></tr>';
    }).join('');
    var html = '<div class="ck-bar"></div><div class="ck-scroll"><table class="tbl mksell"><tr><th></th><th>물건</th><th class="num">1개 값</th><th class="num">팔 수량</th><th class="num">받을 돈</th></tr>' + rows + '</table></div>' +
      '<div class="mk-sum" style="margin-top:10px;font-size:18px"></div>';
    var out = null;
    function qOf(el, k) { var f = el.querySelector('input.mq[data-k="' + k + '"]'), x = list[k], have = R.itemQty(x.it); return U.clamp(Math.floor(+(f && f.value) || have), 1, have); }
    function picks(el) { return U.$$('input.mpick', el).filter(function (b) { return b.checked; }).map(function (b) { var k = +b.dataset.k; return { x: list[k], q: qOf(el, k), val: mkSell(list[k].it) }; }); }
    var win = UI.window({ title: '매각 — ' + c.name + ' 시장', icon: 'sack', width: 900, html: html,
      help: '팔 물건을 고르십시오. 「전체 선택」 뒤 남길 것만 끄면 됩니다. ' + (G.ItemPin ? '물건 앞의 핀을 눌러 고정하면 「전체 선택」에서 빠집니다. ' : '') + '여러 개 가진 물건은 막대를 끌어 몇 개 팔지 정합니다. 먼 곳의 진귀한 유물일수록 값을 잘 쳐 줍니다.',
      buttons: [{ label: '고른 것을 판다', value: 'go', cls: 'green', icon: 'sack', onClick: function (w) { out = picks(w.content); if (!out.length) { UI.toast('팔 물건을 하나 이상 고르십시오 (줄을 누르거나 「전체 선택」).', 'sack'); return false; } } }, { label: '돌아간다', value: null }],
      onBuild: function (el) {
        var sum = el.querySelector('.mk-sum');
        function total() { var t = 0, n = 0, p = picks(el); p.forEach(function (r) { t += r.val * r.q; n += r.q; }); sum.innerHTML = p.length ? '고른 것 ' + p.length + '가지 ' + n + '개 · 금화 <b>' + U.num(t) + '</b>닢' : '<span class="muted">아직 고른 물건이 없습니다</span>'; }
        function sub(k) { var c2 = el.querySelector('.mk-sub[data-k="' + k + '"]'); if (c2) c2.textContent = U.num(mkSell(list[k].it) * qOf(el, k)) + '닢'; }
        function check(k) { var b = el.querySelector('input.mpick[data-k="' + k + '"]'); if (b && !b.checked) { b.checked = true; b.dispatchEvent(new Event('change')); } }
        U.$$('input.mqr', el).forEach(function (rg) {
          var f = el.querySelector('input.mq[data-k="' + rg.dataset.k + '"]');
          rg.oninput = function () { f.value = rg.value; sub(rg.dataset.k); check(rg.dataset.k); total(); };   // 수량을 만지면 그 물건을 고른 것으로
          rg.onkeydown = function (e) { e.stopPropagation(); };
        });
        U.$$('input.mq', el).forEach(function (f) {
          f.oninput = function () { var k = f.dataset.k, r = el.querySelector('input.mqr[data-k="' + k + '"]'); if (r) r.value = qOf(el, k); sub(k); check(k); total(); };
          f.onchange = function () { f.value = qOf(el, f.dataset.k); f.oninput(); };
          f.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') f.onchange(); };
        });
        // 종류별 거르기·정렬 · 고정(📌)한 물건은 「전체 선택」에서 빠진다 (2026-10-29 피드백) — js/ui/sortfilter.js
        var ck = UI.checkTools(el.querySelector('.ck-bar'), Object.assign(G.ItemCat ? G.ItemCat.opts(G.ItemCat.state.market || (G.ItemCat.state.market = {}), true) : {}, {
          rows: function () { return U.$$('tr[data-ck]', el); }, box: function (r) { return r.querySelector('input.mpick'); },
          text: function (r) { return r.getAttribute('data-q'); }, placeholder: '물건 이름으로 찾기', unit: '가지', rowClick: true, onChange: total
        }));
        if (G.ItemPin) G.ItemPin.wire(el, function () { ck.update(); });
        // 팔고 나서 다시 열면 보던 자리 그대로
        var sc = el.querySelector('.ck-scroll');
        if (sc) { sc.addEventListener('scroll', function () { MK._scroll = sc.scrollTop; }); if (MK._scroll) { sc.scrollTop = MK._scroll; setTimeout(function () { sc.scrollTop = MK._scroll; }, 0); } }
      } });
    return win.result.then(function (v) { return v === 'go' && out && out.length ? out : null; });
  };
  /** 경리의 흥정: 성공하면 이번 방문 동안 사는 값 −(8~22)%, 파는 값 +(6~15)% — 실패해도 값은 그대로 */
  MK.haggle = async function (c) {
    var cur = C.current(), pu = R.purser();
    if (!acctLv()) return;
    if (cur.mk) { await C.say(vendor(), cur.mk.ok ? '이미 밑지고 판다니까!' : '흥, 자네들하고는 더 할 말 없네.'); return; }
    if (C.langLv(c) === 0) { await C.mate('말이 통하지 않아 흥정이 안 됩니다.'); cur.mk = { ok: false }; return; }
    var sp = pu ? G.Scenes.mateSpeaker('purser') : null;
    if (pu) await UI.say(U.pick(['이 칼 한 자루에 그 값이라니, 날에 금이라도 발랐소? 절반만 받으시오.', '물건은 좋소. 다만 값이 틀렸구려 — 이 도시 시세는 내가 다 적어 두었소.', '여기서 여럿 사 갈 테니 한꺼번에 셈합시다. 덤도 좀 얹고.']), sp);
    else await C.me(U.pick(['장부를 맞춰 보니 이 값은 너무 비싸군. 조금 깎아 주게.', '여럿 사 갈 테니 셈을 다시 해 주게.']));
    // 매력이 50보다 낮아도 깎이지 않는다 — 지력·매력은 덤만 더한다 (js/city/trade.js T.haggleStat)
    var acct = R.skill('acct'), hs = hagStat(c), p = U.clamp(0.35 + acct * 0.12 + (pu ? pu.acct * 0.06 : 0) + (C.langLv(c) - 1) * 0.06 + hs.p, 0.1, 0.92);
    var nb = G.Court ? G.Court.haggle(c) : null;   // 귀족의 권한: 작위만큼 더 잘, 더 많이 깎인다
    if (nb) p = Math.min(0.95, p + nb.p);
    if (U.chance(p)) {
      var disc = Math.min(0.22 + hs.d, 0.08 + (pu ? pu.acct * 0.03 : 0) + acct * 0.01 + hs.d + U.rf(0, 0.03)) + (nb ? nb.disc : 0);
      cur.mk = { ok: true, buy: 1 - disc, sell: 1 + disc * 0.7 };
      if (G.Growth) G.Growth.haggle();
      await C.say(vendor(), U.pick(pu ? ['허허, 자네 경리 앞에서는 장사할 맛이 안 나는군. 좋아, 그렇게 하지.', '알았네, 알았어! 대신 다른 데 가서 이 값 말하지 말게.'] : ['셈이 밝은 사람이군. 좋아, 그렇게 하지.', '장부까지 맞춰 왔다니 어쩔 수 없군. 그 값에 주겠네.']));
      UI.toast('흥정 성공' + (pu ? '(경리 ' + pu.name + ')' : '(회계 ' + acctLv() + ')') + '! 시장 사는 값 −' + Math.round(disc * 100) + '%, 파는 값 +' + Math.round(disc * 70) + '% · 결제 때 추가 협상 ' + (G.Acct ? G.Acct.marketDeals() : acctLv()) + '번' + (C.B.trade.statNote ? C.B.trade.statNote(hs) : ''), 'scales');
    } else {
      cur.mk = { ok: false };      // 실패하면 값은 그대로 (올라가지 않는다)
      await C.say(vendor(), U.pick(['흥! 그 값에 팔 바에야 바다에 던지겠네.', '장사를 모르는구먼. 싫으면 관두게!']));
      // 모항이면 소꿉친구가 나타나 거든다 (js/systems/osa.js)
      var oh = null; if (G.Osa && G.Osa.haggleHelp) { try { oh = await G.Osa.haggleHelp(c, 'market'); } catch (e) { console.error(e); } }
      if (oh) { cur.mk = { ok: true, buy: 1 - oh.disc, sell: 1 + oh.disc * 0.7, osa: true }; return; }
      UI.toast('흥정 실패 — 값은 그대로입니다.', 'scales');
    }
  };
  function itemValue(it) { if (it.value) return it.value; if (G.RELIC && G.RELIC[it.id] && G.Disc.relicValue) return G.Disc.relicValue(it); var d = G.ITEM[it.id]; return d ? Math.floor((d.price || 500) * (d.rare ? 1 : 0.5)) : 100; }
  MK.itemValue = itemValue;

  // ================================================================ 교회 / 모스크 / 사원
  var CH = { icon: 'church', paint: 'church' };
  CH.title = function (c, arg) { return R.churchName(c,arg); };
  CH.variant = function(c,arg){return arg || '';};
  CH.exitLabel = '밖으로 나온다';
  C.B.church = CH;
  CH.resident = priest;
  function tribal(c) { return !!(c.flags && c.flags.indexOf('T') >= 0); }   // 아프리카 부족 마을의 사당 (js/data/tribes.js)
  function priest(c) {
    var g = G.Img.npcGender('priest', c);
    var t = c.rel === 'I' ? '이맘' : c.rel === 'C' || c.rel === 'O' ? (g === 'f' ? '수녀' : '신부') : tribal(c) ? '제사장' : '승려';
    return C.npc('priest', t);
  }
  CH.enter = async function (c,arg) {
    var site=G.FaithVenues.place('church',c,arg);
    if(site){
      var greetings={B:'먼 길 오셨습니다. 편히 앉아 쉬어 가십시오.',I:'평화가 함께하기를. 여행자여, 이곳에서 잠시 쉬어 가시오.',Y:'샬롬. 여행길은 평안하셨습니까? 이쪽에 자리하시지요.',H:'오신 것을 환영하오. 신전에 들어서기 전에 신을 벗어 주시오.',C:'주님의 평화가 함께하기를. 오늘은 무엇을 도와드릴까요?',O:'평안히 오셨습니까? 기도하실 자리를 안내해 드리겠습니다.',K:'예를 갖추어 들어오십시오. 오늘 의례에 관해 알고 싶은 것이 있습니까?',N:'손님이시여, 이곳의 예에 따라 안으로 드시오.'};
      await C.say(priest(c),greetings[G.FaithVenues.faith(site)]);
      C.current().prayed=false;return;
    }
    var s = S(), christian = c.rel === 'C' || c.rel === 'O';
    await C.say(priest(c), christian ? C.hail(c, 'church', ['어서 오시오, 길 잃은 어린 양이여.', '신의 가호가 함께하기를.']) : c.rel === 'I' ? C.hail(c, 'church', ['평화가 함께하기를. 이방인이여, 무슨 일이오?', '알라의 집에 오신 것을 환영하오.']) : tribal(c) ? U.pick(['조상들의 혼이 지켜보는 곳이오. 먼 데서 온 손님이여, 무슨 일로 왔소?', '이 사당에서는 모두 신발을 벗고 목소리를 낮추오. 정령께 무엇을 빌러 왔소?']) : U.pick(['먼 곳에서 온 손님이군요. 편히 쉬었다 가시오.', '모든 생명에 자비가 있기를.']));
    C.current().prayed = false;
  };
  CH.sub = function (c,arg) { var p=G.FaithVenues.place('church',c,arg);return p?G.FaithVenues.religion(p):C.relName(c); };
  CH.menu = function (c) {
    return [
      { label: '기부', transaction: true, icon: 'coin', onClick: function () { return CH.donate(c); } },
      { label: '기도', manual: true, work: 'pray', icon: 'pray', dim: C.current() && C.current().prayed, onClick: function () { return CH.pray(c); } },
      { label: '치료를 부탁한다', manual: true, work: 'heal', icon: 'heart', sub: S().player.hp < 100 ? '건강 ' + Math.round(S().player.hp) : '', onClick: function () { return CH.heal(c); } }
    ];
  };
  CH.donate = async function (c) {
    var s = S(), k = G.BALANCE.donation, faith = R.skill('theo') + 1;
    function base(amount) { return Math.floor(amount / k.goldPerFame) * faith; }
    function reduction(amount) { return Math.min(s.player.notoriety || 0, Math.floor(amount / k.goldPerNotoriety)); }
    function result(fame, dn) { return '사교 명성 +' + U.num(fame) + (dn ? ' · 악명 -' + U.num(dn) : ''); }
    var n = await UI.number({ title: '기부', text: '얼마를 기부하시겠습니까? 악명이 줄고 세상의 평판이 오릅니다.',
      min: 0, max: s.player.gold, value: Math.min(s.player.gold, 500), unit: '닢',
      quick: [100, 1000, 10000].filter(function (amount) { return amount <= s.player.gold; }).map(function (amount) { return { label: U.num(amount) + '닢', value: amount }; }),
      info: function (amount) { return result(G.Fame.mul('so', base(amount)), reduction(amount)); }
    });
    if (!n || n > s.player.gold) return;
    s.player.gold -= n;
    var dn = reduction(n); s.player.notoriety = (s.player.notoriety || 0) - dn;
    var fame = G.Fame.add('so', base(n));
    await C.say(priest(c), '당신의 선행은 반드시 보답받을 것이오.\n(' + result(fame, dn) + ')');
  };
  CH.pray = async function (c) {
    var s = S(), cur = C.current();
    cur.prayed = true;
    s.flags.blessed = s.day + 120;      // 넉 달 동안 폭풍을 덜 만난다 (sea.js blessed)
    await UI.say('항해의 무사를 빌었다. 마음이 편안해진다. (넉 달 동안 폭풍을 조금 덜 만난다)', {});
    if (R.skill('theo') >= 1) { s.fleet.discipline = Math.min(100, s.fleet.discipline + 5); UI.toast('함께 기도한 선원들의 마음이 하나가 되었다. (규율 +5)', 'pray'); }
    G.CityWork.spend('pray');
    if (G.Career) G.Career.pray();
  };
  CH.heal = async function (c) {
    var s = S(), p = s.player;
    var need = 100 - p.hp, sick = s.fleet.sick || 0;
    if (need <= 0 && !sick) { await C.say(priest(c), '당신은 건강해 보이는군요.'); return; }
    var who = priest(c), offer = G.Residents.healOffer(who);
    var cost = offer ? 0 : Math.round(need * 6 + sick * 15);
    if (offer) {
      if (!(await C.ask(who, '자주 찾아주셨으니 오늘은 제가 돌봐 드릴게요. 아픈 선원들도 데려오세요.', [
        { label: '무료로 치료받는다', value: true }, { label: '그만둔다', value: false }]))) return;
      offer.freeHeal = false;
    } else if (!(await UI.confirm('치료비로 금화 ' + U.num(cost) + '닢을 헌금하겠습니까?', '헌금한다', '그만둔다'))) return;
    if (p.gold < cost) { UI.toast('소지금이 모자랍니다.', 'coin'); return; }
    p.gold -= cost; p.hp = 100; s.fleet.sick = 0;
    G.CityWork.spend('heal');
    await C.say(who, offer ? '이제 안심하셔도 돼요. 다음 항해에서도 몸조심하세요.' : '이제 한결 나아졌소. 여행 중에도 몸조심하시오.');
  };

  // ================================================================ 도서관 (library)
  var LB = { title: function (c) { return R.libraryName(c); }, icon: 'book', paint: 'library' };  // 나가는 말은 건물 이름을 따라 (「첨성대를 나온다」)
  C.B.library = LB;
  LB.resident = librarian;
  function librarian(c) { return C.npc('librarian', '사서'); }
  /** 이 도시 도서관에 지금 꽂혀 있는 책 (이미 간행된 것만) */
  LB.books = function (c) { var y = S().date.y; return G.BOOKS.filter(function (b) { return b.libs.indexOf(c.id) >= 0 && (b.y || 0) <= y; }); };
  /** 이 책을 지금 읽으면: 언어 수준, 학문 조건, 단서 상태(새 것·이미 앎·아직 이해 못 함) */
  LB.status = function (b) {
    var s = S(), lv = R.langRead(b.lang), need = b.sk ? (b.lv || 1) : 0, have = b.sk ? R.skillRead(b.sk) : 0;
    var fresh = 0, known = 0, later = 0;
    b.discs.forEach(function (id) {
      if (!G.DISC[id]) return;
      if (s.hints[id] || G.Disc.foundByMe(id)) known++;
      else if (G.Disc.available(G.DISC[id])) fresh++;
      else later++;
    });
    return { lang: lv, need: need, have: have, skOK: have >= need, fresh: fresh, known: known, later: later };
  };
  LB.enter = async function (c) { await C.say(librarian(c), C.hail(c, 'library', ['책을 찾고 계십니까?', '조용히 해 주십시오. 여기는 도서관입니다.', '무슨 책을 찾고 계십니까?'])); };
  LB.sub = function (c) { return '장서 ' + LB.books(c).length + '권'; };
  LB.menu = function (c) {
    return [
      { label: '열람', manual: true, range: ['skim', 'study'], icon: 'book', sub: '서가에서 책을 고른다', onClick: function () { return LB.shelf ? LB.shelf(c) : LB.read(c); } },
      { label: '검색', manual: true, icon: 'eye', onClick: function () { return LB.search(c); } },
      G.Disc.studyMenu('library', function (trail) { return C.say(librarian(c), trail); })
    ].filter(Boolean);
  };
  LB.read = async function (c) {
    var s = S(), books = LB.books(c);
    if (!books.length) { await C.say(librarian(c), '안됐습니다만, 읽으실 만한 책이 없습니다.'); return; }
    var v = await UI.choose('서적 선택', books.map(function (b) {
      var st = LB.status(b), skName = b.sk ? G.SKILL_BY_ID[b.sk].name : '';
      var need = b.sk ? ' · ' + skName + ' ' + st.need + (st.skOK ? ' ✓' : ' ✗') : '';
      var desc = !st.lang ? G.LANGS[b.lang] + '를 읽을 사람이 없다 (제독과 부하 모두)' :
        !st.skOK ? skName + U.jx(skName, '을/를') + ' 아는 사람(제독 또는 부하 누구든)이 있어야 뜻을 풀 수 있다' :
        st.fresh ? '새 단서가 있을지도 모른다' : st.later ? '아직은 알아듣기 어려운 이야기가 남아 있다 — 세상을 더 알게 되면 다시 읽어 보자' : st.known ? '이미 아는 이야기뿐이다' : '';
      return { label: b.title, right: G.LANGS[b.lang] + ' ' + C.langPips(st.lang) + need + (s.flags['read_' + b.id] ? ' · 읽음' : ''), value: b.id, icon: 'book', disabled: false, desc: desc };
    }), { width: 860, text: '책 한 권에 1∼3시간이 걸립니다. 도서관에서는 데리고 있는 부하 모두가 함께 읽습니다 — 그 책의 말을 읽을 사람과, 학문서는 그 학문을 아는 사람이 일행 가운데 있으면 됩니다.' });
    if (!v) return;
    var b = G.BOOKS.filter(function (x) { return x.id === v; })[0], lv = R.langRead(b.lang);
    await C.say(librarian(c), '오래 기다리셨습니다. 이 책입니다.');
    if (lv === 0) { await UI.say('「' + b.title + '」\n…전혀 읽을 수 없는 글자다. ' + G.LANGS[b.lang] + '를 아는 사람이 있으면 좋을 텐데.', {}); return; }

    // 학문: 글자는 읽어도 뜻을 풀 사람이 없으면 단서가 되지 않는다
    if (b.sk && R.skillRead(b.sk) < (b.lv || 1)) {
      var skn = G.SKILL_BY_ID[b.sk].name;
      await UI.say('「' + b.title + '」' + U.jx(b.title, '을/를') + ' 펼쳤다.\n글자는 읽을 수 있지만, ' + skn + U.jx(skn, '을/를') + ' 아는 사람이 없어 무슨 뜻인지 풀지 못했다.\n(' + skn + ' ' + (b.lv || 1) + '단계 필요 — 제독이 배우거나, 그 학문을 아는 부하를 데려오면 된다)', {});
      return;
    }
    G.CityWork.spend(G.CityWork.book(b, s.flags['read_' + b.id]));
    s.flags['read_' + b.id] = 1;
    var got = [];
    var vis = G.BookSeq ? (G.BookSeq.open(b) ? G.BookSeq.visible(b) : []) : b.discs;   // 차례 책: 연작의 앞 책·앞 대목부터 (js/data/cluebooks.js)
    var discs = vis.filter(function (id) { return G.DISC[id] && G.Disc.clueOk(G.DISC[id], 'book'); });   // 사료 갈래만 (js/data/clues.js)
    var readable = lv >= 3 ? discs.length : lv === 2 ? Math.ceil(discs.length * 0.7) : Math.ceil(discs.length * 0.35);
    var rng = U.makeRng(U.strHash(b.id + s.seed));
    var order = discs.slice().sort(function () { return rng() - 0.5; }).slice(0, readable);
    order.forEach(function (id) { if (G.Disc.addHint(id, 'book:' + b.id)) got.push(G.DISC[id]); else if (G.Disc.lastMore === id) UI.toast('단서가 겹쳤다: 「' + G.DISC[id].name + '」 — 단서 ' + G.Disc.hintLv(id) + '겹', 'scroll'); });
    // 열람 결과를 나누어 알려 준다: 새 단서 / 이미 앎 / 아직 이해 못 함(개척 단계) / 말이 서툴러 놓침
    var later = order.filter(function (id) { return !s.hints[id] && !G.Disc.foundByMe(id) && !G.Disc.available(G.DISC[id]); }).length;
    var knownN = order.filter(function (id) { return got.indexOf(G.DISC[id]) < 0 && (s.hints[id] || G.Disc.foundByMe(id)); }).length;
    var missed = discs.length - order.length;
    var laterTxt = later ? '먼 나라 이야기라 아직 알아듣기 어려운 대목이 ' + later + '곳 있다. 세상을 더 알게 되면 다시 읽어 보자.' : '';
    var notes = [];
    if (knownN) notes.push('이미 아는 이야기 ' + knownN + '곳');
    if (missed) notes.push(G.LANGS[b.lang] + '가 서툴러 놓친 대목 ' + missed + '곳');
    if (!got.length) { await UI.say('「' + b.title + '」' + U.jx(b.title, '을/를') + ' 읽었다.\n' + (laterTxt || (missed ? '어려운 구절이 많아 다 이해하지 못했다...' : '새로 알게 된 것은 없었다.')) + (notes.length ? '\n(' + notes.join(' · ') + ')' : ''), {}); return; }
    var html = '<div style="font-size:18px;margin-bottom:10px">「' + b.title + '」에서 다음 단서를 얻었다.' + (missed ? ' <span class="muted">(언어 실력이 부족해 일부만 이해했다)</span>' : '') + '</div>' +
      got.map(function (d) { return '<div class="hint-item"><div class="nm">' + d.name + ' <span class="tag">' + G.DISC_CATS[d.cat] + '</span></div><div class="tx">' + U.esc(G.Disc.hintText(d)) + '</div></div>'; }).join('') +
      (laterTxt ? '<div class="muted" style="margin-top:10px;font-size:16px">' + laterTxt + '</div>' : '') +
      (notes.length ? '<div class="muted" style="margin-top:6px;font-size:15px">' + notes.join(' · ') + '</div>' : '');
    await UI.window({ title: '열람', icon: 'book', width: 760, clickAny: true, html: html, buttons: [{ label: '확인', value: 1, cls: 'navy' }] }).result;
  };
  LB.search = async function (c) {
    var s = S();
    var others = G.BOOKS.filter(function (b) { return b.libs.indexOf(c.id) < 0 && (b.y || 0) <= s.date.y; });   // 아직 나오지 않은 책은 아무도 모른다
    var v = await UI.choose('검색 — 어떤 책을 찾으십니까?', others.map(function (b) { return { label: b.title, right: G.LANGS[b.lang], value: b.id, icon: 'eye' }; }), { width: 720 });
    if (!v) return;
    var b = G.BOOKS.filter(function (x) { return x.id === v; })[0];
    G.CityWork.spend('info');
    var where = b.libs.map(function (id) { return G.CITY_DATA[id].name; });
    await C.say(librarian(c), '안됐습니다만, 그 책은 여기에는 없습니다. ' + (where.length ? where.join(', ') + '의 도서관에 있다고 들었습니다.' : ''));
  };

  // ================================================================ 조합 (guild: training)
  var GU = { title: function(c){return G.FaithVenues.name('guild',c,null,'조합');}, icon: 'seal', paint: 'guild' };
  C.B.guild = GU;
  GU.resident = master;
  function master(c) { return C.npc('guildmaster', '조합장'); }
  GU.enter = async function (c) { await C.say(master(c), G.FaithVenues.place('guild',c)?'책을 펴고 앉으시게. 글을 배우러 왔는가, 아니면 맡을 일을 찾는가?':C.hail(c, 'guild', ['제독, 조합에 무슨 일이십니까? 훌륭한 선원이 되고 싶다면 여기서 수행하고 가게.'])); };
  GU.sub = function (c) {
    var n = G.Quest.offers(c).length, r = G.Quest.readyAt(c).length;
    return r ? '끝낸 의뢰 ' + r + '건을 보고할 수 있다' : n ? '의뢰 ' + n + '건이 붙어 있다' : '특기 수행과 어학';
  };
  GU.menu = function (c) {
    var off = G.Quest.offers(c), ready = G.Quest.readyAt(c), mine = G.Quest.list();
    var items = [
      { label: '의뢰를 살펴본다', icon: 'scroll', sub: off.length ? off.length + '건' : '없다', dim: !off.length, onClick: function () { return GU.board(c); } },
      { label: '의뢰를 보고한다', icon: 'seal', sub: ready.length ? ready.length + '건' : '', dim: !ready.length, onClick: function () { return GU.report(c); } },
      { label: '맡은 의뢰', icon: 'book', sub: mine.length ? mine.length + '/' + G.Quest.MAX : '없다', dim: !mine.length, onClick: function () { return GU.mine(c); } },
      { label: '특기 수행', manual: true, skillCourse: true, icon: 'sword', onClick: function () { return GU.train(c); } },
      { label: '어학 공부', work: 'training', transaction: true, icon: 'book', onClick: function () { return GU.lang(c); } }
    ];
    if(G.FaithVenues.place('guild',c))items.unshift({label:'훈장과 서책 열람',manual:true,range:['skim','study'],icon:'book',onClick:function(){return LB.shelf(c,'서당');}});
    return items;
  };

  // ---------------------------------------------------------------- 의뢰 게시판
  function qLine(q) {
    var K = G.Quest.KINDS[q.kind];
    return '<b>' + U.esc(q.title) + '</b> <small class="muted">' + K.name + '</small>';
  }
  GU.board = async function (c) {
    var s = S();
    for (;;) {
      var off = G.Quest.offers(c);
      if (!off.length) { await C.say(master(c), '지금은 맡길 만한 일이 없네. 며칠 뒤에 다시 들러 보게.'); return; }
      var i = await UI.choose(G.FaithVenues.name('guild',c,null,'조합')+' 게시판', off.map(function (q) {
        return { value: q, icon: G.Quest.KINDS[q.kind].icon,
          label: qLine(q),
          right: U.num(q.pay) + '닢 · ' + q.limit + '일' };
      }), { width: 760, icon: 'scroll', text: '기한 안에 해내면 사례금과 명성을 받습니다. 한 번에 ' + G.Quest.MAX + '건까지 맡을 수 있습니다. (지금 ' + G.Quest.list().length + '건)' });
      if (!i) return;
      var no = G.Quest.canAccept(i);
      var K = G.Quest.KINDS[i.kind];
      var detail = K.desc + '\n\n사례금 금화 ' + U.num(i.pay) + '닢 · 명성 +' + G.Fame.mul(G.Fame.questCat(i.kind), i.fame) + ' · 기한 ' + i.limit + '일' +
        (i.supply ? '\n물자비 약 ' + U.num(i.supply) + '닢 (기한 동안의 식량·물' + (i.goodsCost ? ' + 물건값 ' + U.num(i.goodsCost) + '닢' : '') + ')' : '') +
        (i.load ? '\n짐칸 ' + i.load + '통을 씁니다.' : '') +
        (i.hint ? '\n' + i.hint : '') +
        (i.kind === 'buy' ? '\n물건값은 제독이 냅니다. 사서 이 조합으로 가져오십시오.' : '') +
        (i.kind === 'debt' ? '\n' + G.CITY_DATA[i.at].name + '에서 돈을 받아 이 조합으로 돌아오십시오.' : '') +
        (no ? '\n\n※ ' + no : '');
      if (i.kind === 'treasure' && G.TreasureHunt) { await G.TreasureHunt.show(i); detail += '\n지도값 금화 ' + U.num(i.fee) + '닢을 먼저 냅니다. 어디인지는 조합도 모릅니다 — 항구 술집에서 지도의 증거를 모아 부하들과 자리를 좁히십시오. 보물을 파내면 사례가 그 자리에서 손에 들어옵니다.'; }   // 보물 지도를 먼저 펼쳐 보인다
      var ok = await UI.confirm('<b>' + U.esc(i.title) + '</b><br><br>' + U.esc(detail).replace(/\n/g, '<br>'), no ? null : '맡는다', '그만둔다', '의뢰');
      if (!ok || no) { if (no) UI.toast(no, 'info'); continue; }
      var q = G.Quest.accept(i);
      if (q.kind === 'carry') await C.say(master(c), '고맙네. 짐은 벌써 실어 두었네. ' + G.CITY_DATA[q.to].name + ' 조합에 내려놓으면 되네.');
      else if (q.kind === 'passenger') await C.say(master(c), q.who + '님이 배에 오르셨네. 부디 무사히 모셔다 드리게.');
      else if (q.kind === 'buy') await C.say(master(c), '물건이 들어오는 대로 이리로 가져오게. 값은 후하게 쳐 주지.');
      else if (q.kind === 'pirate') await C.say(master(c), '요즘 그 바다가 험하다네. 해적을 보면 사정 두지 말게.');
      else if (q.kind === 'treasure') await C.say(master(c), '이 지도는 죽은 해적의 궤짝에서 나왔다네. 어디를 그린 건지는 우리도 모르네.\f항구 술집에서 이 지도 이야기를 물어보게. 증거가 모이면 부하들과 지도를 살펴 자리를 좁힐 수 있을 걸세. 측량에 밝은 사람이 있으면 더 좋고.\f수첩의 「계약·의뢰」에서 언제든 지도를 펼쳐 볼 수 있네.');
      else await C.say(master(c), '그 사람, 말은 잘하지만 돈은 잘 안 내놓는다네. 잘 부탁하네.');
      UI.toast('의뢰를 맡았다. 기한 ' + q.limit + '일', 'scroll', 4200);
      return;
    }
  };

  GU.mine = async function (c) {
    if (G.Quest && G.Quest.showNotes) await G.Quest.showNotes();   // 기한을 넘긴·거둬들인 조합 의뢰 (js/systems/quest.js)
    var qs = G.Quest.list();
    if (!qs.length) { UI.toast('맡은 의뢰가 없습니다.', 'book'); return; }
    for (;;) {
      qs = G.Quest.list();
      if (!qs.length) return;
      var v = await UI.choose('맡은 의뢰', qs.map(function (q) {
        var left = G.Quest.remain(q);
        var prog = q.kind === 'pirate' ? ' (' + (q.got || 0) + '/' + q.qty + ')'
          : q.kind === 'debt' ? (q.collected ? ' (돈을 받아 왔다)' : ' (' + G.CITY_DATA[q.at].name + '으로)') : '';
        return { value: q, icon: G.Quest.KINDS[q.kind].icon,
          label: U.esc(q.title) + prog + ' <small class="muted">' + G.CITY_DATA[q.to].name + ' 조합</small>',
          right: (q.late ? '<span class="neg">기한 지남 · 유예 ' + Math.max(0, G.Quest.graceLeft(q)) + '일</span>' : left < 0 ? '기한 지남' : '남은 ' + left + '일') };
      }), { width: 760, icon: 'book', text: '기한을 넘겨도 유예 기간 안에 마치면 사례금·명성을 절반 받습니다. 유예 기간마저 넘기면 조합이 의뢰를 거둬들이고 명성이 깎입니다. 포기하면 명성이 더 깎입니다.' });
      if (!v) return;
      if (v.kind === 'treasure' && G.TreasureHunt) { var tw = await UI.choose(v.title, [{ label: '지도를 펼친다', value: 'map', icon: 'chest' }, { label: '포기한다', value: 'drop', icon: 'boot' }], { width: 420 }); if (tw === 'map') { await G.TreasureHunt.show(v); continue; } if (tw !== 'drop') continue; }
      var ok = await UI.confirm('<b>' + U.esc(v.title) + '</b><br><br>이 의뢰를 포기하겠습니까? 명성이 ' + Math.round(v.fame * 1.5) + ' 깎입니다.', '포기한다', '그만둔다');
      if (ok) { G.Quest.give_up(v); UI.toast('의뢰를 포기했다.', 'boot'); }
    }
  };

  GU.report = async function (c) {
    var s = S();
    for (;;) {
      var ready = G.Quest.readyAt(c);
      if (!ready.length) return;
      var q = ready.length === 1 ? ready[0] : await UI.choose('보고할 의뢰', ready.map(function (x) {
        return { value: x, icon: G.Quest.KINDS[x.kind].icon, label: U.esc(x.title), right: U.num(x.pay) + '닢' };
      }), { width: 720 });
      if (!q) return;
      var late = U.dateNum(s.date) > q.due;
      var pay = late ? Math.round(q.pay * 0.5) : q.pay;
      var fame = late ? Math.round(q.fame * 0.5) : q.fame;
      if (q.kind === 'buy') {
        var cg = s.fleet.cargo[q.good];
        if (!cg || cg.q < q.qty) { await C.say(master(c), '아직 물건이 모자라는군.'); return; }
        cg.q -= q.qty; if (cg.q <= 0) delete s.fleet.cargo[q.good];
      }
      s.player.gold += pay; fame = G.Fame.add(G.Fame.questCat(q.kind), fame);
      var i = G.Quest.list().indexOf(q); if (i >= 0) G.Quest.list().splice(i, 1);
      if (!s.questDone) s.questDone = {};
      s.questDone[q.key] = 'done';
      s.stats.quests = (s.stats.quests || 0) + 1;
      var line = q.kind === 'carry' ? '짐은 잘 받았네. 하나도 상하지 않았군!'
        : q.kind === 'passenger' ? q.who + '님도 무사히 닿으셨다니 다행일세.'
        : q.kind === 'buy' ? '오, 이걸 정말 구해 왔군! 약속대로 값을 치르겠네.'
        : q.kind === 'pirate' ? '그 바다가 조용해졌다는 소문이 벌써 돌더군. 잘했네!'
        : '그 사람에게서 돈을 받아 오다니, 자네 보통이 아니군.';
      await C.say(master(c), line + (late ? '\f다만 기한을 넘겼으니 사례금은 절반일세.' : '') +
        '\f사례금 금화 ' + U.num(pay) + '닢일세.');
      G.State.log('조합 의뢰를 마쳤다 — ' + q.title + ' (사례금 ' + U.num(pay) + '닢, 명성 +' + fame + ')');
      UI.toast('의뢰 완료! 금화 ' + U.num(pay) + '닢 · 명성 +' + fame, 'seal', 4500);
      G.Game.refreshHud();
    }
  };
  GU.train = async function (c) {
    var s = S(), p = s.player, cap = R.skillCap(R.stat('int'));
    var v = await UI.choose('수행할 특기 (지력에 따라 최대 ' + Math.min(3, cap) + '단계)', G.SKILLS.map(function (sk) {
      var lv = p.sk[sk.id] || 0, cost = (lv + 1) * 1500, days = (lv + 1) * G.BALANCE.cityWork.skillDays;
      return { label: sk.name + ' ' + G.Info.pips(lv), right: lv >= Math.min(3, cap) ? '한계' : U.num(cost) + '닢 · ' + days + '일', value: sk.id, disabled: lv >= Math.min(3, cap), desc: sk.desc };
    }), { width: 620 });
    if (!v) return;
    var lv = p.sk[v] || 0, cost = (lv + 1) * 1500, days = (lv + 1) * G.BALANCE.cityWork.skillDays;
    if (p.gold < cost) { UI.toast('소지금이 모자랍니다.', 'coin'); return; }
    if (!(await UI.confirm(G.SKILL_BY_ID[v].name + ' 수행에 ' + days + '일, 금화 ' + U.num(cost) + '닢이 듭니다. 특기를 익히면 피로가 0%가 됩니다. 수행하겠습니까?', '수행한다', '그만둔다'))) return;
    p.gold -= cost;
    await UI.fade(function () { return G.Game.passDays(days, true); });
    if (S() !== s || (s.life && s.life.end)) return;
    if (G.Quest && G.Quest.showNotes) await G.Quest.showNotes();   // 기한을 넘긴·거둬들인 조합 의뢰 (js/systems/quest.js)
    var ch = 0.45 + R.stat('int') / 200 - lv * 0.08;
    if (U.chance(ch)) {
      p.sk[v] = lv + 1;
      s.fleet.fatigue = 0;
      delete s.innRun;
      G.Game.refreshHud();
      await C.say(master(c), '훌륭하네! ' + U.j(G.SKILL_BY_ID[v].name, '이/가') + ' 한 단계 올랐네. (피로 0%)');
      G.State.log(G.SKILL_BY_ID[v].name + ' 수행을 마쳤다. (' + (lv + 1) + '단계 · 피로 0%)');
    }
    else await C.say(master(c), '아직 멀었군. 다음에 다시 도전하게.');
  };
  GU.lang = async function (c) {
    var s = S(), p = s.player, cap = Math.min(3, R.langCap(R.stat('int')));
    var teach = [c.lang]; G.CITY_DATA.forEach(function (x) { if (G.REGION_DIST[c.region][x.region] <= 1 && teach.indexOf(x.lang) < 0) teach.push(x.lang); });
    var v = await UI.choose('배울 언어', teach.map(function (li) {
      var lv = p.lg[li] || 0, cost = (lv + 1) * 1000, days = (lv + 1) * 15;
      return { label: G.LANGS[li] + ' ' + G.Info.pips(lv), right: lv >= cap ? '한계' : U.num(cost) + '닢 · ' + days + '일', value: li, disabled: lv >= cap };
    }), { width: 560 });
    if (v == null) return;
    var lv = p.lg[v] || 0, cost = (lv + 1) * 1000, days = (lv + 1) * 15;
    if (p.gold < cost) { UI.toast('소지금이 모자랍니다.', 'coin'); return; }
    if (!(await UI.confirm(G.LANGS[v] + ' 공부에 ' + days + '일, 금화 ' + U.num(cost) + '닢이 듭니다. 공부하겠습니까?', '공부한다', '그만둔다'))) return;
    p.gold -= cost;
    await UI.fade(function () { return G.Game.passDays(days, true); });
    if (S() !== s || (s.life && s.life.end)) return;
    if (G.Quest && G.Quest.showNotes) await G.Quest.showNotes();   // 기한을 넘긴·거둬들인 조합 의뢰 (js/systems/quest.js)
    if (U.chance(0.55 + R.stat('int') / 250 - lv * 0.08)) { p.lg[v] = lv + 1; await C.say(master(c), G.LANGS[v] + '를 제법 하게 되었군! (' + G.LANG_LV[lv + 1] + ')'); }
    else await C.say(master(c), '말이란 하루아침에 느는 것이 아니지. 다음에 또 오게.');
  };

  // ================================================================ 성문 (gate: land expedition)
  var GT = { title: '성문', icon: 'gate', paint: 'gate', exitLabel: '마을로 돌아간다' };
  C.B.gate = GT;
  GT.resident = function (c) {
    if (c.outpost) return null;
    if (G.Img.JOSEON_NPCS[c.id] && G.Img.pick(G.Img.chain.npc('gatekeeper', c))) return C.npc('gatekeeper', '성문 병졸');
    var style = G.Img.folkStyle(c), key = 'portraits/npc-roles/' + style + '/soldier';
    var guard = C.npc('gatekeeper', '수위');
    guard.portrait = A.withImg(A.npcSpec('gate' + c.id, 'soldier', style, 'm'), [key]);
    guard.half = [key + '_half'];
    return guard;
  };
  GT.enter = async function (c) {
    if (c.outpost) {   // 사람이 살지 않는 섬(독도): 위병 대신 부관이 섬 위로 오르는 바윗길을 안내한다 (2026-10-31)
      await C.mate(U.pick(['제독, 이 섬에는 성벽도 위병도 없습니다. 배를 댄 바위에서 섬 꼭대기로 오르는 이 바윗길이 성문 노릇을 하지요. 짐승은 데려갈 수 없으니 걸어서 오릅시다.', '바위가 가파르고 미끄럽습니다. 갈매기 떼만 사는 섬이니, 걸어서 천천히 오르시지요.']));
      return;
    }
    var guard = GT.resident(c);
    var of = G.Mounts.offers(c, S().date.y).map(function (id) { return G.Mounts.get(id).name; });
    await C.say(guard, C.hail(c, 'gate', ['성 밖은 위험하다. 조심해서 다녀오게.', '어디로 가려는가? 성 밖에는 도적과 들짐승이 많다네.', '탐험이라도 떠나려는가?']) + (of.length ? ' 성문 옆 마구간에서 ' + of.join('·') + U.jx(of[of.length - 1], '을/를') + ' 구할 수 있지.' : ''));
  };
  GT.sub = function (c) { var of = c ? G.Mounts.offers(c, S().date.y).map(function (id) { return G.Mounts.get(id).name; }) : []; return '육로 탐험' + (of.length ? ' · ' + of.join('·') : ''); };
  GT.menu = function (c) {
    var s = S(), sb = s.stable && s.stable[c.id];
    return [
      s.loc.via === 'land' && s.landReturn ? { label: '탐험대로 돌아간다', icon: 'tent', sub: '탈것을 바꿀 수 있다', tipOnly: true, onClick: function () { return GT.backToParty(c); } }
        : { label: '탐험을 떠난다', depart: true, icon: 'boot', sub: '탈것을 고른다', tipOnly: true, onClick: function () { return GT.explore(c); } },
      c.outpost ? null : { label: '마구간', icon: 'horse', sub: sb ? G.Mounts.get(sb.id).name + ' ' + sb.n + unitOf(sb.id) : '둘러본다', tipOnly: !sb, onClick: function () { return GT.stableMenu(c); } },
      G.Conquest ? G.Conquest.menuItem(c) : null,
      { label: '마을정보', manual: true, icon: 'map', work: 'info', onClick: function () { return C.B.harbor.townInfo(c); } }
    ].filter(Boolean);   // 독도(outpost)에는 마구간이 없다
  };
  function unitOf(id) { return id === 'porter' ? '패' : id === 'wagon' ? '대' : id === 'reindeer' ? '대' : '필'; }
  /** 탐험대 인원: 선원 모두가 나선다 */
  GT.partySize = function () { return S().fleet.crew; };
  GT.explore = async function (c) {
    var s = S();
    if (s.loc.via === 'land' && s.landReturn) return GT.backToParty(c);
    if (s.fleet.crew < 5) { await C.mate('제독, 저희들만으로 탐험을 하는 것은 무모한 짓입니다! 항구에서 사람을 모집한 후로 합시다.'); return; }
    var mt = await GT.outfit(c, 'depart');
    if (!mt) return;
    // 탐험 준비에 난이도의 1·3·10일 (R.portDays — 출항 준비·성문으로 들어올 때와 같다. 전에는 난이도와 상관없이 늘 10일이었다, 2026-11-12 피드백)
    var pdays = R.portDays();
    var ok = await C.mateAsk('탐험을 떠납니까? ' + (mt.id === 'walk' ? '걸어서 갑니다. ' : G.Mounts.get(mt.id).name + ' ' + mt.n + unitOf(mt.id) + U.jx(unitOf(mt.id), '과/와') + ' 함께 갑니다. ') + '준비하는 데 ' + pdays + '일 걸립니다. 좋습니까?', [{ label: '떠난다', value: true }, { label: '그만둔다', value: false }]);
    if (!ok) { GT.undo(c, mt); return; }
    // 출발 준비와 화면 전환 동안 선택한 대열의 그림을 먼저 풀어 둔다.
    if (G.Party && G.Party.preloadSprites) G.Party.preloadSprites(mt.id);
    await UI.fade(async function () {
      if (pdays > 0) await G.Game.passDays(pdays, true);
      if (S() !== s || (s.life && s.life.end)) { if (S() === s) GT.undo(c, mt); return; }
      return C.leaveForLand({ from: c.id, mount: mt });
    });
  };
  GT.backToParty = async function (c) {
    var mt = await GT.outfit(c, 'resume');
    if (!mt) return;
    if (G.Party && G.Party.preloadSprites) G.Party.preloadSprites(mt.id);
    await UI.fade(function () { return C.leaveForLand({ resumeFrom: c.id, mount: mt }); });
  };
  GT.stableMenu = async function (c) { await GT.outfit(c, 'stable'); };

  /* 성문 마구간 창: 이 고장에서 구할 수 있는 탈것을 모형 미리보기와 함께 보여 주고 고르게 한다.
     mode 'depart' 새 탐험 · 'resume' 도시를 들른 탐험대 · 'stable' 둘러보기(사서 맡기기·팔기). 고른 것 {id, n, draft, style} 또는 null */
  GT.outfit = function (c, mode) {
    var s = S(), M = G.Mounts, yr = s.date.y;
    if (mode !== 'stable' && G.Game.prewarmCity) G.Game.prewarmCity(c, 'land');
    var landParty = s.loc.via === 'land' && s.landReturn;               // 뭍길로 들른 탐험대: 사 두는 짐승도 그 대원 수에 맞춘다
    var party = (mode === 'resume' || (mode === 'stable' && landParty)) && s.landReturn ? s.landReturn.party : GT.partySize();
    var have = mode === 'resume' ? (s.landReturn && s.landReturn.mount) : (s.stable && s.stable[c.id]);
    if (have && (have.id === 'walk' || !have.n)) have = null;
    // 탐험대로 돌아갈 때는 데려온 짐승(have) 말고도 이 도시 마구간에 사 둔 짐승(kept)을 함께 셈한다
    // — 전에는 마구간에서 낙타를 사 두고 「탐험대로 돌아간다」에서 낙타를 고르면 값을 다시 치렀다 (2026-10-20)
    var kept = mode === 'resume' ? (s.stable && s.stable[c.id]) : null;
    if (kept && (kept.id === 'walk' || !kept.n)) kept = null;
    var offers = M.offers(c, yr), ids = ['walk'];
    if (have && ids.indexOf(have.id) < 0) ids.push(have.id);
    if (kept && ids.indexOf(kept.id) < 0) ids.push(kept.id);
    offers.forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    var draftHere = M.draft(c);
    function sellValue(h) { var m = M.get(h.id); return m.hire ? 0 : Math.round(m.price * h.n * m.sell); }
    /* 데려갈(마구간에 둘) 수를 고른다 (2026-11-09 피드백 「탐험 떠날 때 말이 전부 합쳐져 버린다」):
       전에는 마구간의 짐승을 모두 데려가 — 제노바 500필 + 베네치아 500필이 탐험대 1,000필이 되었다.
       이제는 대원에게 필요한 만큼(need)이 기본이고, 창 아래 「데려갈 수」로 늘리거나 줄인다. 남는 짐승은 이 도시 마구간에 남는다.
       마구간 둘러보기(stable)에서는 「마구간에 둘 수」 — 늘리면 사고, 줄이면 그만큼 되판다. */
    var want = {};
    function sellOne(id) { var m = M.get(id); return m.hire ? 0 : m.price * m.sell; }
    function range(id) {
      var m = M.get(id), need = M.need(id, party), canBuy = offers.indexOf(id) >= 0;
      var carry = have && have.id === id ? have.n : 0, stab = id !== 'walk' && kept && kept.id === id ? kept.n : 0, own = carry + stab;
      if (id === 'walk') return { lo: 0, hi: 0, def: 0, need: 0, own: 0 };
      var hi = canBuy ? Math.max(own, need || own) : own, lo = mode === 'stable' ? 0 : Math.min(1, hi);
      if (mode === 'stable' && canBuy && !m.hire) hi = Math.max(hi, own + Math.max(need, 1) * 2);   // 마구간에는 다음 탐험을 위해 넉넉히 사 둘 수도 있다
      var def = mode === 'stable' ? Math.max(own, Math.min(hi, need)) : Math.min(hi, need || own);   // 둘러보기는 예전처럼 대원 수까지 채워 사는 것이 기본 (이미 넉넉하면 그대로)
      return { lo: lo, hi: hi, def: Math.max(lo, def), need: need, own: own, carry: carry, stab: stab, canBuy: canBuy };
    }
    function chosen(id) { var r = range(id); return want[id] == null ? r.def : U.clamp(Math.round(want[id]), r.lo, r.hi); }
    function plan(id) {
      var m = M.get(id), rg = range(id), need = rg.need;
      var carry = rg.carry || 0, stab = rg.stab || 0, own = carry + stab;
      var n = id === 'walk' ? 0 : chosen(id);
      var buyN = id === 'walk' ? 0 : Math.max(0, n - own);
      // 데려온 짐승(carry)부터 쓰고, 모자라면 마구간에 사 둔 것(stab), 그래도 모자라면 산다. 남는 것은 마구간에 남긴다
      var useCarry = Math.min(carry, n), useStab = Math.min(stab, n - useCarry);
      var left = id === 'walk' ? 0 : own - useCarry - useStab;
      var sellN = 0;
      if (mode === 'stable') { sellN = left; left = 0; }                             // 둘러보기: 줄인 만큼 되판다
      else if (left > 0 && mode === 'resume' && kept && kept.id !== id) { sellN = left; left = 0; }   // 마구간에 다른 짐승이 있어 남길 칸이 없다 → 남는 것은 되판다
      var refund = id !== 'walk' && have && have.id !== id ? sellValue(have) : 0;      // 데려온 다른 짐승은 되판다 (걸어가면 마구간에 맡긴다)
      // 걸어가는데 마구간에 다른 짐승이 이미 있으면 한 칸에 두 무리를 둘 수 없어 데려온 짐승을 되판다
      if (id === 'walk' && mode === 'resume' && have && kept && kept.id !== have.id) refund = sellValue(have);
      refund += Math.round(sellN * sellOne(id));
      var buy = buyN * m.price;
      return { id: id, need: need, own: own, carry: carry, stab: stab, buyN: buyN, n: n, left: left, sellN: sellN, useCarry: useCarry, useStab: useStab, buy: buy, refund: refund, net: buy - refund,
        lo: rg.lo, hi: rg.hi, draft: have && have.id === id && have.draft ? have.draft : stab && kept.draft ? kept.draft : draftHere };
    }
    /** 카드 아래 값 줄 — 데려갈 수를 바꾸면 다시 쓴다 */
    function priceText(id, p) {
      var m = M.get(id);
      if (id === 'walk') return have && mode !== 'resume' ? '마구간의 ' + M.get(have.id).name + U.jx(M.get(have.id).name, '은/는') + ' 그대로 둔다'
        : have && mode === 'resume' && !M.get(have.id).hire ? (p.refund ? '데려온 ' + M.get(have.id).name + U.jx(M.get(have.id).name, '은/는') + ' 되판다 · 되판 값 +' + U.num(p.refund) + '닢' : '데려온 ' + M.get(have.id).name + U.jx(M.get(have.id).name, '은/는') + ' 이 도시 마구간에 맡긴다')
        : kept ? '마구간의 ' + M.get(kept.id).name + U.jx(M.get(kept.id).name, '은/는') + ' 그대로 둔다' : '돈이 들지 않는다';
      var u = unitOf(id), parts = [];
      parts.push((m.per ? (mode === 'stable' ? '마구간에 ' : '') + p.n + u + ' (대원 ' + party + '명에 ' + p.need + u + (m.per === 1 ? '' : ' · ' + m.per + '명에 하나') + ')' : ''));
      if (p.own) parts.push(mode === 'resume' && p.stab ? (p.carry ? '데려온 ' + p.carry + u + ' · ' : '') + '마구간에 사 둔 ' + p.stab + u : '가진 것 ' + p.own + u);
      if (p.left) parts.push('마구간에 남길 ' + p.left + u);
      if (p.sellN) parts.push(p.sellN + u + ' 되판다');
      if (p.buyN) parts.push((m.hire ? '품삯 ' : '금화 ') + U.num(p.buy) + '닢');
      if (p.refund) parts.push('되판 값 +' + U.num(p.refund) + '닢');
      if (!p.buyN && !p.own) parts.push('여기서는 구할 수 없다');
      return parts.filter(Boolean).join(' · ');
    }
    var TN = G.MOUNT_TERR_NAME, sel = have ? have.id : kept ? kept.id : (offers[0] && M.get(offers[0]).per ? offers[0] : 'walk');
    if (mode === 'stable' && sel === 'walk' && offers.length) sel = offers[0];
    function card(id) {
      var m = M.get(id), p = plan(id), best = G.MOUNT_TERR.map(function (t) { return [t, M.val(m.spd, t, 1)]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 2);
      var chips = G.MOUNT_TERR.map(function (t) { var su = M.suit(id, t); return '<span class="tc ' + su.cls + '" title="' + TN[t] + ' 걸음 ×' + M.val(m.spd, t, 1).toFixed(1) + ' · 피로 ×' + M.val(m.fat, t, 1).toFixed(2) + (M.val(m.risk, t, 0) ? ' · 짐승을 잃기 쉽다' : '') + '">' + TN[t] + '<b>' + su.mark + '</b></span>'; }).join('');
      var fatBest = G.MOUNT_TERR.reduce(function (a, t) { return Math.min(a, M.val(m.fat, t, 1)); }, 9);
      var extra = [];
      if (id !== 'walk') extra.push('피로 ×' + M.val(m.fat, 'grass', 1).toFixed(2) + (fatBest < M.val(m.fat, 'grass', 1) ? ' (가장 ×' + fatBest.toFixed(2) + ')' : ''));
      if (m.water) extra.push('물 ×' + M.val(m.water, 'desert', 1).toFixed(2) + '(사막)');
      if (m.food) extra.push('식량 ×' + M.val(m.food, 'grass', 1).toFixed(2));
      if (m.cold) extra.push('추위 피로 ×' + m.cold);
      if (m.combat) extra.push('싸움 +' + Math.round(m.combat * 100) + '%');
      if (m.scout) extra.push('정찰 +' + m.scout + '°');
      var price = priceText(id, p);
      var short = p.net > s.player.gold && id !== 'walk';
      return '<div class="of-card' + (id === sel ? ' sel' : '') + (short ? ' short' : '') + '" data-id="' + id + '" tabindex="-1">' +
        '<canvas width="264" height="122"></canvas>' +
        '<div class="of-name">' + m.name + (p.carry && mode === 'resume' ? '<span class="of-tag">데려온 ' + p.carry + unitOf(id) + '</span>' : '') + (p.stab || (p.own && mode !== 'resume') ? '<span class="of-tag">마구간 ' + (p.stab || p.own) + unitOf(id) + '</span>' : '') + (id === 'wagon' ? '<span class="of-sub">' + (p.draft === 'ox' ? '소가 끈다' : '말이 끈다') + '</span>' : '') + '</div>' +
        '<div class="of-price' + (short ? ' short' : '') + '">' + price + '</div>' +
        (id === 'walk' ? '<div class="of-best">모든 땅 ×1.0</div>' : '<div class="of-best">' + best.map(function (b) { return TN[b[0]] + ' <b>×' + b[1].toFixed(1) + '</b>'; }).join(' · ') + '</div>') +
        '<div class="of-terr">' + chips + '</div>' +
        (extra.length ? '<div class="of-stat">' + extra.join(' · ') + '</div>' : '') +
        '<div class="of-desc">' + m.desc + '</div></div>';
    }
    var intro = mode === 'resume' ? '탐험대로 돌아가기 전에 탈것을 바꿀 수 있습니다.' : mode === 'stable' ? '짐승을 사서 마구간에 맡겨 두거나, 맡긴 짐승을 되팔 수 있습니다.' : '이 고장에서 구할 수 있는 탈것입니다. 탈것은 걸음을 빠르게 하고 피로를 덜어 주지만, 맞지 않는 땅에서는 힘을 못 쓰고 쓰러지기도 합니다.';
    var html = '<div class="outfit"><div class="of-head"><div>' + intro + '</div><div class="of-meta">탐험대 <b>' + party + '명</b> · 소지금 <b class="of-gold">' + U.num(s.player.gold) + '</b>닢</div></div>' +
      '<div class="of-grid">' + ids.map(card).join('') + '</div>' +
      '<div class="of-count"><span class="of-count-lbl">' + (mode === 'stable' ? '마구간에 둘 수' : '데려갈 수') + '</span>' +
        '<input class="of-count-r" type="range" min="0" max="1" step="1">' +
        '<input class="nfield of-count-n" type="number" inputmode="numeric" min="0">' +
        '<button type="button" class="btn small" data-d="need">' + (mode === 'stable' ? '대원 수만큼' : '필요한 만큼') + '</button><span class="of-count-note"></span></div>' +
      '<div class="of-legend">지형 적합도 <span class="tc best">◎</span> 아주 좋음(×2.2 넘게) <span class="tc good">○</span> 좋음 <span class="tc mid">△</span> 조금 나음 <span class="tc bad">×</span> 나쁨(느리거나 짐승을 잃는다) · 짐승이 모자라면 효과가 그만큼 줄어든다</div></div>';
    var btns = [];
    if (mode === 'stable') {
      btns.push({ label: '사서 마구간에 둔다', value: 'buy', cls: 'navy', id: 'go' });
      if (have) btns.push({ label: '마구간의 ' + M.get(have.id).name + ' 모두 되판다 (+' + U.num(sellValue(have)) + '닢)', value: 'sell', id: 'sell' });
      btns.push({ label: '닫는다', value: null });
    } else {
      btns.push({ label: '떠난다', value: 'go', cls: 'navy', id: 'go' });
      btns.push({ label: '그만둔다', value: null });
    }
    var raf = 0, t0 = performance.now();
    var win = UI.window({ title: c.name + ' 성문 — 마구간', icon: 'horse', width: 1220, html: html, buttons: btns, onClose: function () { cancelAnimationFrame(raf); },
      onKey: function (e) { var k = ids.indexOf(sel); if (G.Keys.is(e, 'right')) { pick(ids[Math.min(ids.length - 1, k + 1)]); return true; } if (G.Keys.is(e, 'left')) { pick(ids[Math.max(0, k - 1)]); return true; } if (G.Keys.is(e, 'confirm') || G.Keys.is(e, 'confirmAlt')) { if (win.go && !win.go.disabled) win.go.click(); return true; } return false; } });
    win.el.classList.add('outfitwin');
    var cards = [].slice.call(win.content.querySelectorAll('.of-card'));
    function pick(id) {
      sel = id; cards.forEach(function (e) { e.classList.toggle('sel', e.getAttribute('data-id') === id); });
      var p = plan(id), m = M.get(id), gold = s.player.gold;
      if (win.go) {
        if (mode === 'stable') {
          win.go.innerHTML = id === 'walk' || (!p.buyN && !p.sellN) ? '바꿀 것이 없다' : p.sellN ? m.name + ' ' + p.sellN + unitOf(id) + U.jx(unitOf(id), '을/를') + ' 되판다 (+' + U.num(-p.net) + '닢)' : m.name + ' ' + p.buyN + unitOf(id) + U.jx(unitOf(id), '을/를') + ' 사서 맡긴다 (' + U.num(p.net) + '닢)';
          win.go.disabled = id === 'walk' || (!p.buyN && !p.sellN) || p.net > gold || m.hire;
          if (m.hire) win.go.innerHTML = '짐꾼은 떠날 때 데려간다';
        } else {
          win.go.innerHTML = (id === 'walk' ? '걸어서 떠난다' : m.name + ' ' + p.n + unitOf(id) + U.jx(unitOf(id), '과/와') + ' 떠난다') + (p.net > 0 ? ' (' + U.num(p.net) + '닢)' : p.net < 0 ? ' (+' + U.num(-p.net) + '닢)' : '');
          win.go.disabled = p.net > gold || (id !== 'walk' && !p.n);
        }
        win.go.classList.toggle('disabled', !!win.go.disabled);
      }
      syncCount(id, p, m);
    }
    // 데려갈 수 — 고른 탈것의 수를 늘리고 줄인다. 카드의 값 줄과 단추 글이 함께 바뀐다
    var cntRow = win.content.querySelector('.of-count'), cntIn = cntRow && cntRow.querySelector('.of-count-n'), cntBar = cntRow && cntRow.querySelector('.of-count-r'), cntNote = cntRow && cntRow.querySelector('.of-count-note');
    function syncCount(id, p, m) {
      if (!cntRow) return;
      var off = id === 'walk' || p.hi <= 0 || (mode === 'stable' && m.hire);
      cntRow.classList.toggle('off', off);
      cntRow.querySelectorAll('button, input').forEach(function (b) { b.disabled = off; });
      var card0 = cards.filter(function (e) { return e.getAttribute('data-id') === id; })[0];
      if (card0) { var pr = card0.querySelector('.of-price'); if (pr) pr.innerHTML = priceText(id, p); var sh = p.net > s.player.gold && id !== 'walk'; card0.classList.toggle('short', sh); if (pr) pr.classList.toggle('short', sh); }
      if (off) { cntIn.value = ''; cntBar.min = 0; cntBar.max = 1; cntBar.value = 0; cntNote.innerHTML = id === 'walk' ? '걸어서 가면 짐승을 데려가지 않는다' : ''; return; }
      if (document.activeElement !== cntIn) cntIn.value = p.n;
      cntIn.min = p.lo; cntIn.max = p.hi;
      cntBar.min = p.lo; cntBar.max = Math.max(p.lo + 1, p.hi); cntBar.disabled = p.hi <= p.lo; cntBar.value = p.n;   // 끌어서 고르는 막대 (2026-11-09 사용자 요청: ±단추 대신)
      var u = unitOf(id), bits = ['대원 ' + party + '명에 필요한 수 <b>' + p.need + u + '</b>'];
      if (p.left) bits.push('마구간에 남는 것 <b>' + p.left + u + '</b>');
      if (p.sellN) bits.push('되파는 것 <b>' + p.sellN + u + '</b>');
      if (p.buyN) bits.push((m.hire ? '새로 부르는 것 ' : '새로 사는 것 ') + '<b>' + p.buyN + u + '</b>');
      if (p.n < p.need && mode !== 'stable') bits.push('<span class="warn-text">모자라면 탈것의 효과가 그만큼 준다</span>');
      bits.push('(' + p.lo + '~' + p.hi + u + ')');
      cntNote.innerHTML = bits.join(' · ');
    }
    function setCount(v) { if (sel === 'walk') return; want[sel] = v; pick(sel); }
    if (cntRow) {
      cntRow.querySelectorAll('button[data-d]').forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var d = b.getAttribute('data-d'), p = plan(sel);
          setCount(d === 'need' ? Math.max(p.lo, Math.min(p.hi, p.need)) : p.n + (+d));
        });
      });
      cntBar.addEventListener('input', function () { setCount(+cntBar.value); });
      cntBar.addEventListener('keydown', function (e) { e.stopPropagation(); });   // 막대 위의 ←→는 탈것을 바꾸지 않고 수를 바꾼다
      cntIn.addEventListener('input', function () { var v = parseInt(cntIn.value, 10); if (isFinite(v)) setCount(v); });
      cntIn.addEventListener('change', function () { cntIn.value = plan(sel).n; });
      cntIn.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { cntIn.blur(); cntIn.value = plan(sel).n; } });
    }
    cards.forEach(function (e) { var id = e.getAttribute('data-id'); e.addEventListener('click', function () { pick(id); }); e.addEventListener('dblclick', function () { pick(id); if (win.go && !win.go.disabled) win.go.click(); }); });
    pick(sel);
    var cvs = cards.map(function (e) { return { cv: e.querySelector('canvas'), id: e.getAttribute('data-id') }; });
    function loop() {
      var t = (performance.now() - t0) / 1000;
      // 멈춘 카드는 그림이 도착하면 한 번만 완성한다. 고른 카드만 계속 움직인다.
      cvs.forEach(function (o) {
        var active = o.id === sel;
        if (!active && o.done) return;
        var ready = G.Party.preview(o.cv, o.id, plan(o.id).draft, active ? t : .4, c.style, o.cache || (o.cache = {}));
        o.done = !active && ready;
        if (o.done) o.cache = null;
      });
      raf = requestAnimationFrame(loop);
    }
    loop();
    return win.result.then(function (v) {
      if (!v) {
        if (mode !== 'stable' && G.Game.prewarmCity && S() === s && s.loc.city === c.id) G.Game.prewarmCity(c, 'sea');
        return null;
      }
      var p = plan(sel), m = M.get(sel);
      s.stable = s.stable || {};
      if (v === 'sell' && have) { s.player.gold += sellValue(have); delete s.stable[c.id]; UI.toast(m.name ? M.get(have.id).name + ' ' + have.n + unitOf(have.id) + U.jx(unitOf(have.id), '을/를') + ' 되팔았다.' : '', 'coin'); return null; }
      if (p.net > s.player.gold) { UI.toast('소지금이 모자랍니다.', 'coin'); return null; }
      s.player.gold -= p.net;
      if (mode === 'stable') {
        if (sel === 'walk' || m.hire) return null;
        if (p.n > 0) s.stable[c.id] = { id: sel, n: p.n, draft: p.draft }; else delete s.stable[c.id];
        if (p.buyN) UI.toast(m.name + ' ' + p.buyN + unitOf(sel) + U.jx(unitOf(sel), '을/를') + ' 사서 마구간에 맡겼다. (마구간 ' + p.n + unitOf(sel) + ')', 'horse');
        if (p.sellN) UI.toast(m.name + ' ' + p.sellN + unitOf(sel) + U.jx(unitOf(sel), '을/를') + ' 되팔았다 (+' + U.num(Math.round(p.sellN * sellOne(sel))) + '닢). 마구간 ' + p.n + unitOf(sel), 'coin');
        if (have && have.id !== sel) UI.toast('마구간의 ' + M.get(have.id).name + U.jx(M.get(have.id).name, '은/는') + ' 되팔았다 (+' + U.num(sellValue(have)) + '닢).', 'coin');
        return null;
      }
      if (sel === 'walk') {
        if (mode === 'resume' && have && !M.get(have.id).hire) {
          var o0 = s.stable[c.id];
          if (p.refund) UI.toast('마구간에 ' + M.get(o0.id).name + U.jx(M.get(o0.id).name, '이/가') + ' 있어 데려온 ' + M.get(have.id).name + U.jx(M.get(have.id).name, '을/를') + ' 되팔았다 (+' + U.num(p.refund) + '닢).', 'coin');   // 마구간의 다른 짐승은 그대로
          else { s.stable[c.id] = o0 && o0.id === have.id ? { id: have.id, n: o0.n + have.n, draft: have.draft } : { id: have.id, n: have.n, draft: have.draft }; UI.toast(M.get(have.id).name + U.jx(M.get(have.id).name, '을/를') + ' 이 도시 마구간에 맡겼다.', 'horse'); }
        }
        return { id: 'walk', n: 0 };
      }
      // 마구간의 짐승 가운데 고른 수만 데리고 나간다 — 남는 것은 이 도시 마구간에 그대로 (2026-11-09). 다른 종류를 고르면 마구간의 짐승은 되팔았다
      if (mode !== 'resume') { if (p.left > 0 && !m.hire) s.stable[c.id] = { id: sel, n: p.left, draft: have && have.id === sel && have.draft ? have.draft : p.draft }; else delete s.stable[c.id]; }
      else {
        if (p.useStab) UI.toast('마구간에 사 둔 ' + m.name + ' ' + p.useStab + unitOf(sel) + U.jx(unitOf(sel), '을/를') + ' 데리고 간다.', 'horse');   // 사 둔 짐승을 탐험대에 더한다 (값은 이미 치렀다)
        if (p.left > 0 && !m.hire) s.stable[c.id] = { id: sel, n: p.left, draft: p.draft };
        else if (p.stab) delete s.stable[c.id];
      }
      if (p.left > 0 && !m.hire) UI.toast('남는 ' + m.name + ' ' + p.left + unitOf(sel) + U.jx(unitOf(sel), '은/는') + ' ' + c.name + ' 마구간에 맡겼다.', 'horse');
      if (p.buyN) UI.toast(m.name + ' ' + p.buyN + unitOf(sel) + U.jx(unitOf(sel), '을/를') + (m.hire ? ' 고용했다.' : ' 샀다.'), 'horse');
      if (p.sellN) UI.toast('마구간에 다른 짐승이 있어 남는 ' + m.name + ' ' + p.sellN + unitOf(sel) + U.jx(unitOf(sel), '을/를') + ' 되팔았다 (+' + U.num(Math.round(p.sellN * sellOne(sel))) + '닢).', 'coin');
      if (have && have.id !== sel && p.refund) UI.toast(M.get(have.id).name + U.jx(M.get(have.id).name, '을/를') + ' 되팔았다 (+' + U.num(sellValue(have)) + '닢).', 'coin');
      return { id: sel, n: p.n, draft: p.draft, style: c.style, bought: p.net, prev: mode === 'resume' ? null : have };
    });
  };
  /** 떠나기를 그만두면 산 것을 무른다 */
  GT.undo = function (c, mt) {
    var s = S();
    if (G.Game.prewarmCity && s.loc.city === c.id) G.Game.prewarmCity(c, 'sea');
    if (!mt || mt.id === 'walk') return;
    s.player.gold += mt.bought || 0;
    s.stable = s.stable || {};
    if (mt.prev) s.stable[c.id] = mt.prev; else if (!G.Mounts.get(mt.id).hire) delete s.stable[c.id];
  };

  // ================================================================ 자택 (home)
  var HM = { title: function (c) { return c && c.colony != null ? '총독 관저' : '자택'; }, icon: 'house', paint: 'home', exitLabel: '집을 나온다' };   // 개척 도시의 총독 관저도 자택처럼 (js/systems/colony.js) · 집 모양은 작위 따라 바뀌어도 이름은 「자택」(사용자 요청 2026-10-24)
  C.B.home = HM;
  HM.enter = async function (c) {
    var s = S();
    var story = G.Story && G.Story.atHome && G.Story.atHome(c);   // 이야기 모드: 고향 집에는 어머니가 산다 (js/systems/story.js)
    // 아내가 배에 함께 탔다면: 기다린 사람의 마중이 아니라 같이 돌아온 부부의 말 (2026-10-21)
    var away0 = G.FamEv && G.FamEv.awayDays ? G.FamEv.awayDays() : 0;
    if (G.Wives && G.Wives.lodgeHome && await G.Wives.lodgeHome(c)) { /* 숨은 거처를 들킨 뒤: 인사 대신 따지거나 차갑게 (wives.js) */ }
    else if (s.player.wife && s.player.wifeAboard) await UI.say(away0 >= 30 ? U.pick(['드디어 우리 집이에요. …' + away0 + '일 만이네요. 같이 문을 여니까 기분이 이상해요.', '집 냄새예요! 바다 냄새만 맡다가 오니까 눈물이 날 것 같아요.', '당신이랑 같이 돌아오니까, 이번엔 기다린 사람이 없네요. 그게 좋아요.']) : U.pick(['잠깐 들렀다 가요. 창은 열어 둘게요.', '짐 좀 풀고 가요. 다음 항해 준비는 같이 해요.']), G.Family.wifeSpeaker());
    else if (s.player.wife) await UI.say(U.pick(['어서 와요, 당신! 무사히 돌아와서 다행이에요.', '아, 당신. 오늘은 무엇이 좋겠어요?', '오늘은 당신이 좋아하는 스튜예요.']), G.Family.wifeSpeaker());
    if (story) { try { var intro = await G.Story.motherGreet(c); await G.Story.allowance(c); if (G.Story.grandmaVisit && !(G.Story.heirMode && G.Story.heirMode() && intro === 'intro')) await G.Story.grandmaVisit(c); } catch (e) { console.error(e); } }   // 어머니가 맞고, 빈손이면 비상금, 대를 이은 뒤면 할머니가 가끔 들른다
    else if (!s.player.wife && !(G.Husbands && await G.Husbands.homeGreet())) await UI.say('오랜만의 집이다. 먼지가 조금 쌓여 있다.', {});   // 여성 제독은 남편들과 함께 돌아온다 (js/systems/husbands.js)
    if ((s.player.wife || (G.Husbands && G.Husbands.count())) && G.FamEv) { try { await G.FamEv.homeReturn(); } catch (e) { console.error(e); } }
    if (s.player.wife && G.Family.homeVisit) await G.Family.homeVisit(false);   // 아기 이름 짓기·임신 소식·아이가 생김
    if (G.Mother) G.Mother.homeVisit();                                           // 여성 제독: 집에 들르면 아이들과 가까워진다 (js/systems/motherhood.js)
    if (G.DiscStories) await G.DiscStories.home(c, false);
    if (G.HomeLife) await G.HomeLife.happen();                                    // 가끔 아이와 얽힌 일이 생긴다 (homelife.js)
    if (G.HeirPlan) { try { await G.HeirPlan.homeEvents(c); } catch (e) { console.error(e); } }
    if (G.Ball) { try { await G.Ball.homeHint(c); } catch (e) { console.error(e); } }
    if (G.KidCrew) { try { await G.KidCrew.homeCheck(c); } catch (e) { console.error(e); } }   // 서른이 넘은 아들은 제 살 길을 찾아 떠난다 (js/systems/kidcrew.js)   // 작위를 받으면 집사가 무도회를, 딸이 열다섯이 되면 아내가 데뷔탕트를 귀띔한다 (js/systems/ball.js)   // 아들의 소꿉친구가 찾아온다 · 후계를 위한 안배를 권한다 (js/systems/heirplan.js)
    if ((s.player.wife || G.R.heroFemale()) && G.FamEv) { try { await G.FamEv.homeDay(); } catch (e) { console.error(e); } }
    if (story) { try { await G.Story.family(c, 'home'); } catch (e) { console.error(e); } }                  // 아내와 어머니 (이야기 모드)
  };
  HM.sub = function (c) { var s = S(), st = G.Story && G.Story.atHome && G.Story.atHome(c); return s.player.wife ? (st ? '어머니와 가족이 기다리는 집' : '가족이 기다리는 집') : st ? '어머니가 계신 집' : G.Siblings && G.Siblings.home().length ? '동생들과 사는 집' : '혼자 사는 집'; };
  HM.menu = function (c) {
    var s = S();
    return [
      C.restItem(function () { return HM.rest(c); }),
      G.Story && G.Story.atHome && G.Story.atHome(c) ? { label: '어머니와 이야기', icon: 'heart', sub: G.Story.motherName ? G.Story.motherName() : G.STORY.mother.name, onClick: function () { return G.Story.motherTalk(); } } : null,
      s.player.wife ? { label: '가족', icon: 'heart', sub: (s.player.kids.length ? '자녀 ' + s.player.kids.length + (G.Family.aboard().length ? ' (견습 ' + G.Family.aboard().length + ')' : '') : '') + (s.player.preg && s.player.preg.told ? (s.player.kids.length ? ' · ' : '') + '아기를 기다리는 중' : ''), onClick: function () { return G.Family.talk(); } } : null,
      G.Siblings && G.Siblings.home().length ? { label: G.Siblings.menuLabel ? G.Siblings.menuLabel() : '동생들', icon: 'people', sub: G.Siblings.home().length + '명 · 함께 항해 ' + G.Siblings.aboard().length + '/' + G.Siblings.K().maxHire, onClick: function () { return G.Siblings.menu(c); } } : null,
      G.HomeLife && G.HomeLife.kidsHome().length ? { label: '아이와 함께', icon: 'star', sub: '놀이·배움·가족의 시간', onClick: function () { return G.HomeLife.menu(); } } : null,
      G.SeaNest ? G.SeaNest.homeItem(c) : null,   // 여성 제독: 배에서 키울 아이 (js/systems/seanest.js)
      G.Family.canAwait && G.Family.canAwait() ? { label: '해산을 기다린다', icon: 'heart', sub: '약 ' + Math.max(1, s.player.preg.due - s.day) + '일', onClick: function () { return G.Family.awaitBirth(); } } : null,
      G.FamilyTree && G.FamilyTree.has() ? { label: '가계도', work: 'free', icon: 'people', sub: (s.player.generation || 1) + '대째 가문', onClick: function () { return G.FamilyTree.open(); } } : null,
      G.Ball ? G.Ball.menuItem(c) : null,    // 귀족의 무도회 (js/systems/ball.js — 2026-11-03)
      G.Ball ? G.Ball.debutItem(c) : null,   // 딸의 데뷔탕트
      { label: '항해 일지 기록 (저장)', work: 'free', icon: 'save', onClick: function () { return G.Info.saveMenu(); } },
      G.LogBooks ? { label: '서고', manual: true, work: 'skim', icon: 'book', sub: '항해일지 ' + G.LogBooks.volumes().length + '권' + (G.LogBooks.study().length + G.LogBooks.copies().length ? ' · 책 ' + (G.LogBooks.study().length + G.LogBooks.copies().length) + '권' : '') + (G.LogBooks.copyCandidates().length ? ' · 꽂을 책 ' + G.LogBooks.copyCandidates().length + '권' : ''), onClick: function () { return G.LogBooks.open(c, HM.title(c)); } } : null,   // 항해일지(40년마다 한 권)와 발견물의 책 (js/systems/logbooks.js — 2026-10-24)
      G.Encyc ? G.Encyc.menuItem(c) : null,   // 발견물 백과사전 (js/systems/encyclopedia.js)
      { label: '금고', icon: 'chest', sub: U.num(s.player.bank) + '닢', onClick: function () { return HM.bank(c); } },
      { label: '보관함', icon: 'chest', sub: '맡긴 물건 ' + R.storage().length + '점 · 소지품 ' + R.slotsUsed() + '/' + R.ITEM_MAX, onClick: function () { return HM.storage(c); } },
      G.Retainer ? G.Retainer.menuItem(c) : null,   // 가문의 가신 — 맹세 · 가신장 · 스승 · 가문의 기록 (js/systems/retainer.js)
      G.HeirPlan && G.HeirPlan.canArrange() ? { label: G.HEIR_PLAN.council.menu, icon: 'people', sub: G.HeirPlan.menuSub(), onClick: function () { return G.HeirPlan.arrange(c); } } : null,   // 옛 부하에게 아들의 앞날을 부탁한다 (js/systems/heirplan.js)
      { label: '은퇴', work: 'free', icon: 'log', onClick: function () { return G.Family.retire(); } }
    ];
  };
  /** 집 안에 서 있는 아내와 아이들 (누르면 이야기한다 — js/systems/homelife.js) */
  HM.panel = function (c) { return G.HomeLife && G.HomeLife.familyPanel ? G.HomeLife.familyPanel() : null; };
  HM.preload = function (c) { return G.HomeLife && G.HomeLife.family ? G.HomeLife.family().map(function (f) { return f.chain; }).filter(function (ch) { return ch && ch.length; }) : null; };
  // 집과 관저에서 쉰 날은 여관 연박이나 허드렛일의 휴업 일수에 넣지 않는다.
  C.restItem = function (action) {
    return { label: '쉰다', icon: 'bed', work: 'free', homeRest: true, onClick: action };
  };
  C.restAt = async function (message) {
    var s = S(), rule = G.BALANCE.cityWork.homeRest, limit = Math.min(rule.maxDays, G.Game.daysUntilStop());
    if (!limit) return false;
    var start = Math.round(s.fleet.fatigue || 0);
    var n = await UI.number({
      title: '쉰다', text: '며칠 쉬시겠습니까?<br>하루에 피로 ' + rule.perDay + '포인트 감소 · 체력 완전 회복' +
        '<br><small>숙박비는 없습니다. 월급과 의뢰 기한은 평소대로 계산합니다.</small>',
      min: 1, max: limit, value: 1, unit: '일',
      quick: rule.quick.filter(function (d) { return d <= limit; }).map(function (d) { return { label: d + '일', value: d }; }),
      info: function (d) {
        return U.fmtDate(U.addDays(s.date, d)) + ' 아침 · 피로 ' + start + '% → ' + Math.round(G.CityWork.homeFatigue(s, d)) + '%';
      }
    });
    if (!n || S() !== s) return false;
    var days = 0, msgs = [];
    await UI.fade(async function () {
      if (S() !== s || G.Game.timeStopped()) return;
      var before = s.day;
      msgs = await G.Game.passDays(Math.min(n, limit, G.Game.daysUntilStop()), true);
      days = s.day - before;
      if (!days || S() !== s || G.Game.timeStopped()) return;
      delete s.innRun;
      s.fleet.fatigue = G.CityWork.homeFatigue(s, days);
      s.player.hp = 100;
      C.morning();
      G.Game.refreshHud();
    });
    if (!days || S() !== s || G.Game.timeStopped()) return false;
    await restNews(msgs);
    if (S() !== s || G.Game.timeStopped()) return false;
    await UI.say((typeof message === 'function' ? message() : message) + '\n' + days + '일 휴식 · 피로 ' + start + '% → ' +
      Math.round(s.fleet.fatigue) + '% · 체력 회복\n(' + U.fmtDate(s.date) + ')', {});
    if (S() !== s || G.Game.timeStopped()) return false;
    msgs.filter(function (m) { return m.rivalAnnouncement; }).forEach(function (m) { UI.toast(m.text, m.icon); });
    return true;
  };
  HM.rest = async function (c) {
    var s = S();
    if (!await C.restAt(s.player.wife ? '가족과 함께 집에서 푹 쉬었다.' : '집에서 푹 쉬었다.')) return;
    if (s.player.wife && G.Family.homeVisit) await G.Family.homeVisit(true);
  };
  /* 자택 보관함 (2026-10-19): 물건을 몇 개든 맡겨 둔다 (s.player.storage). 맡긴 물건은 소지품 칸을 차지하지 않고, 쓰지도(장비·선물·증거) 못한다.
     · 장비 중인 무기·갑옷을 맡기면 장비를 푼다 · 아직 보고·발표하지 않은 발견의 증거는 칸을 차지하지 않으니 맡기지 않는다(보고할 때 내밀어야 하니)
     · 꺼낼 때는 소지품 칸이 남아야 한다 */
  HM.storeOne = function (it) {
    var s = S(), p = s.player, i = p.items.indexOf(it); if (i < 0 || R.isProof(it)) return false;
    p.items.splice(i, 1); R.storage().push(it); if (R.mergeItemList) R.mergeItemList(R.storage());   // 보관함에서도 같은 물건은 한 칸
    ['weapon', 'armor'].forEach(function (k) { if (p.equip[k] === it.id && !p.items.some(function (x) { return x.id === it.id; })) p.equip[k] = null; });
    return true;
  };
  /** 선택한 수량 전체가 들어가는지 먼저 확인한다. 실패하면 양쪽 목록 모두 바꾸지 않는다. */
  HM.takePlan = function (rows) {
    var stored = R.storage(), bag = S().player.items.slice(), used = R.slotsUsed(), plan = [];
    if (!rows || !rows.length) return { ok: false, reason: '꺼낼 물건을 먼저 골라 주십시오.' };
    for (var i = 0; i < rows.length; i++) {
      var it = rows[i].it, qty = rows[i].qty;
      if (!it || stored.indexOf(it) < 0 || !Number.isFinite(qty) || qty < 1 || Math.floor(qty) !== qty) return { ok: false, reason: '보관 중인 물건과 꺼낼 수량을 확인해 주십시오.' };
      var same = plan.filter(function (x) { return x.it === it; })[0];
      if (same) same.qty += qty; else plan.push({ it: it, qty: qty });
    }
    var count = 0;
    for (var j = 0; j < plan.length; j++) {
      var row = plan[j];
      if (row.qty > R.itemQty(row.it)) return { ok: false, reason: R.itemName(row.it) + '의 보관 수량은 ' + R.itemQty(row.it) + '개입니다.' };
      var moved = U.clone(row.it); moved.qty = row.qty;
      var stack = R.stackable(moved) && bag.some(function (x) { return x.id === moved.id && R.stackable(x); });
      if (!stack) bag.push(moved); count += row.qty;
    }
    var after = bag.filter(function (it) { return !R.isProof(it); }).length, added = after - used;
    if (after > R.ITEM_MAX && added > 0) return { ok: false, reason: '소지품 칸이 모자라 꺼낼 수 없습니다. 선택한 물건에 ' + added + '칸이 필요하지만, 남은 칸은 ' + Math.max(0, R.ITEM_MAX - used) + '칸입니다. 수량이나 선택한 물건을 줄여 주십시오.', slots: added };
    return { ok: true, rows: plan, count: count, slots: added, used: after };
  };
  HM.takeMany = function (rows) {
    var plan = HM.takePlan(rows); if (!plan.ok) return plan;
    plan.rows.forEach(function (row) {
      var it = row.it, qty = row.qty, moved = it;
      if (qty < R.itemQty(it)) { moved = U.clone(it); moved.qty = qty; it.qty = R.itemQty(it) - qty; }
      else R.storage().splice(R.storage().indexOf(it), 1);
      S().player.items.push(moved);
    });
    if (R.mergeItems) R.mergeItems(); return plan;
  };
  HM.takeOne = function (it, qty) { if (!it) return false; return HM.takeMany([{ it: it, qty: qty == null ? R.itemQty(it) : qty }]).ok; };
  /* 2026-10-29 피드백: 소지품 쪽에 종류 단추(전체·무기·항해도구 … · 고정)와 정렬, 물건마다 고정(📌) 단추.
     「모두 맡긴다」는 장비 중·증거·고정한 것과 항해도구(라임·고양이·육분의 …)를 빼고 맡긴다 — 종류 단추로 한 종류만 보이면 그 종류를 모두(항해도구도).
     맡기거나 꺼내도 두 칸의 스크롤 자리는 그대로 (G.KeepScroll). */
  HM._st = { cat: '', sort: 'base' };
  HM.storeAllList = function (cat) {
    var p = S().player, IC = G.ItemCat, IP = G.ItemPin;
    return p.items.filter(function (it) {
      var eq = p.equip.weapon === it.id || p.equip.armor === it.id, k = IC ? IC.of(it) : '';
      if (eq || R.isProof(it) || (IP && IP.is(it))) return false;
      if (cat === 'pin') return false;
      return cat ? k === cat : k !== 'tool';
    });
  };
  HM.storage = async function (c) {
    var s = S(), p = s.player, IC = G.ItemCat, IP = G.ItemPin, st = HM._st;
    var storedSt = HM._storedSt || (HM._storedSt = { cat: '', sort: 'base' }), selected = [], quantities = new Map();
    function storedKind(it) { return (G.ITEM[it.id] || {}).kind || it.kind || (G.RELIC && G.RELIC[it.id] || {}).kind || 'etc'; }
    function typeName(k) { return G.ITEM_KIND[k] || (G.RELIC_KIND || {})[k] || (k === 'keepsake' ? '소중한 물건' : IC ? IC.name(k) : k); }
    function storedRows() {
      var rows = R.storage().map(function (it, i) { return { it: it, i: i, k: storedKind(it) }; });
      if (storedSt.cat) rows = rows.filter(function (x) { return x.k === storedSt.cat; });
      if (storedSt.sort === 'name' || storedSt.sort === 'kind') rows.sort(function (a, b) {
        return (storedSt.sort === 'kind' ? typeName(a.k).localeCompare(typeName(b.k), 'ko') : 0) || R.itemName(a.it).localeCompare(R.itemName(b.it), 'ko');
      });
      return rows;
    }
    function storedFilters() {
      var counts = {}; R.storage().forEach(function (it) { var k = storedKind(it); counts[k] = (counts[k] || 0) + 1; });
      if (storedSt.cat && !counts[storedSt.cat]) storedSt.cat = '';
      return '<div class="ck-cats st-storage-cats"><button class="ck-cat' + (!storedSt.cat ? ' on' : '') + '" data-storecat="">전체 <small>' + R.storage().length + '</small></button>' +
        Object.keys(counts).map(function (k) { return '<button class="ck-cat' + (storedSt.cat === k ? ' on' : '') + '" data-storecat="' + U.esc(k) + '">' + U.esc(typeName(k)) + ' <small>' + counts[k] + '</small></button>'; }).join('') + '</div>' +
        '<label class="ck-sortl">정렬 <select class="st-storage-sort">' + [['base', '맡긴 차례'], ['kind', '종류'], ['name', '이름']].map(function (x) { return '<option value="' + x[0] + '"' + (storedSt.sort === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>';
    }
    function chosen() { return selected.filter(function (it) { return R.storage().indexOf(it) >= 0; }).map(function (it) { return { it: it, qty: quantities.has(it) ? quantities.get(it) : 1 }; }); }

    function row(it, i, side) {
      var detail = G.Info.itemInfo(it), src = G.Img && G.Img.itemSrc ? G.Img.itemSrc(it) : null;
      var eq = side === 'p' && ((p.equip.weapon === it.id) || (p.equip.armor === it.id)), proof = side === 'p' && R.isProof(it);
      var btn = side === 'p' ? (proof ? '<span class="tag warn-text">증거</span>' : '<button class="btn small" data-st="' + i + '">맡긴다</button>')
        : '<button class="btn small" data-tk="' + i + '">꺼낸다</button>';
      var qty = quantities.has(it) ? quantities.get(it) : 1;
      var pick = side === 's' ? '<td style="width:22px"><input type="checkbox" class="st-take-pick" data-storage-pick="' + i + '"' + (selected.indexOf(it) >= 0 ? ' checked' : '') + ' aria-label="' + U.esc(R.itemName(it)) + ' 선택"></td>' : '';
      var amount = side === 's' && R.itemQty(it) > 1 ? '<label style="display:block;white-space:nowrap;font-size:13px">수량 <input type="number" data-storage-qty="' + i + '" min="1" max="' + R.itemQty(it) + '" value="' + qty + '" style="width:54px" aria-label="' + U.esc(R.itemName(it)) + ' 꺼낼 수량"></label>' : '';
      return '<tr' + (IC ? IC.attrs(it, 0) : '') + '>' + pick + '<td style="width:40px;vertical-align:top">' + (src ? '<img src="' + src + '" alt="" style="width:34px;height:34px;object-fit:contain">' : '') + '</td><td>' +
        (IP ? IP.button(it) + ' ' : '') + '<b>' + U.esc(R.itemName(it)) + '</b>' + (R.itemQty(it) > 1 ? ' ×' + R.itemQty(it) : '') + detail.remaining + detail.tags +
        (eq ? ' <span class="tag">장비 중</span>' : '') + '<div class="muted" style="font-size:13px"><b>' + U.esc(detail.kindName) + '</b></div><div style="font-size:14px">' + detail.description + '</div></td><td style="text-align:right;vertical-align:top;white-space:nowrap">' + amount + btn + '</td></tr>';
    }
    /** 소지품 쪽: 종류로 거르고 정렬한 [{it, i}] */
    function shownItems() {
      var arr = p.items.map(function (it, i) { return { it: it, i: i, k: IC ? IC.of(it) : '' }; });
      if (st.cat === 'pin') arr = arr.filter(function (x) { return IP && IP.is(x.it); });
      else if (st.cat) arr = arr.filter(function (x) { return x.k === st.cat; });
      var nm = function (x) { return R.itemName(x.it); };
      if (st.sort === 'kind' && IC) arr.sort(function (a, b) { return (IC.idx(a.k) - IC.idx(b.k)) || nm(a).localeCompare(nm(b), 'ko'); });
      else if (st.sort === 'name') arr.sort(function (a, b) { return nm(a).localeCompare(nm(b), 'ko'); });
      else if (st.sort === 'pin' && IP) arr.sort(function (a, b) { return (IP.is(b.it) - IP.is(a.it)) || (a.i - b.i); });
      return arr;
    }
    function chips() {
      if (!IC) return '';
      var n = {}, keys = [], pins = 0;
      p.items.forEach(function (it) { var k = IC.of(it); if (!n[k]) { n[k] = 0; keys.push(k); } n[k]++; if (IP && IP.is(it)) pins++; });
      keys.sort(function (a, b) { return IC.idx(a) - IC.idx(b); });
      if (st.cat && st.cat !== 'pin' && !n[st.cat]) st.cat = '';
      if (st.cat === 'pin' && !pins) st.cat = '';
      return '<div class="ck-cats st-cats"><button type="button" class="ck-cat' + (st.cat ? '' : ' on') + '" data-scat="">전체 <small>' + p.items.length + '</small></button>' +
        keys.map(function (k) { return '<button type="button" class="ck-cat' + (st.cat === k ? ' on' : '') + '" data-scat="' + k + '">' + U.esc(IC.name(k)) + ' <small>' + n[k] + '</small></button>'; }).join('') +
        (pins ? '<button type="button" class="ck-cat pin' + (st.cat === 'pin' ? ' on' : '') + '" data-scat="pin">' + G.icon('pin') + '고정 <small>' + pins + '</small></button>' : '') + '</div>' +
        '<label class="ck-sortl st-sortl">정렬 <select class="st-sort">' + [['base', '가진 차례'], ['kind', '종류'], ['name', '이름'], ['pin', '고정한 것 먼저']].map(function (o) { return '<option value="' + o[0] + '"' + (st.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>';
    }
    function allLabel() {
      var n = HM.storeAllList(st.cat).length;
      if (st.cat === 'pin') return '';
      return '<button class="btn small" data-all="1"' + (n ? '' : ' disabled') + ' title="장비 중인 것·아직 보고하지 않은 증거·고정(📌)한 것은 맡기지 않는다' + (st.cat ? '' : ' · 항해도구(라임·고양이·육분의 …)는 배에 두고 쓰니 뺀다 — 맡기려면 「항해도구」 단추를 누른 뒤') + '">' +
        (st.cat ? '보이는 ' + U.esc(IC.name(st.cat)) + ' 모두 맡긴다' : '장비 중·증거·고정·항해도구 말고 모두 맡긴다') + ' <small>(' + n + ')</small></button>';
    }
    function html() {
      var stor = R.storage(), used = R.slotsUsed(), over = used > R.ITEM_MAX, vis = shownItems(), filters = storedFilters(), stored = storedRows();
      return '<div style="display:flex;gap:18px;align-items:flex-start">' +
        '<div style="flex:1;min-width:0"><h4 style="margin:0 0 6px">소지품 <span class="' + (over ? 'warn-text' : 'muted') + '">' + used + '/' + R.ITEM_MAX + '</span>' + (over ? ' <small class="warn-text">넘침 — 맡겨 주십시오</small>' : '') + '</h4>' + chips() +
        '<div class="st-scroll st-p" style="max-height:36vh;overflow:auto"><table class="tbl">' +
        (vis.length ? vis.map(function (x) { return row(x.it, x.i, 'p'); }).join('') : '<tr><td class="muted">' + (p.items.length ? '이 종류의 물건이 없다' : '비어 있다') + '</td></tr>') + '</table></div>' +
        '<div style="margin-top:8px">' + allLabel() + '</div></div>' +
        '<div style="flex:1;min-width:0"><h4 style="margin:0 0 6px">보관함 <span class="muted">' + stor.length + '점</span></h4>' + filters +
        '<div style="margin:6px 0"><button class="btn small" data-storage-all>보이는 것 선택</button> <button class="btn small" data-storage-none>선택 해제</button></div><div class="st-scroll st-s" style="max-height:28vh;overflow:auto"><table class="tbl">' +
        (stored.length ? stored.map(function (x) { return row(x.it, x.i, 's'); }).join('') : '<tr><td class="muted">맡긴 물건이 없다</td></tr>') + '</table></div>' +
        '<div class="muted st-take-summary" style="margin:8px 0"></div><button class="btn green" data-storage-take>고른 수량 꺼내기</button></div></div>';
    }
    var win = UI.window({ title: (HM.title(c)) + ' — 보관함', icon: 'chest', width: 1020, html: html(), buttons: [{ label: '닫기', value: 1 }],
      help: ['맡긴 물건은 몇 개든 둘 수 있고 소지품 칸을 차지하지 않습니다. 발견의 증거는 보고·발표한 뒤부터 칸을 차지합니다.',
        '같은 일반 물건은 한 칸에 합칩니다. 유물처럼 개별 상태가 있는 물건은 각각 칸이 필요합니다.',
        IP && '물건 앞의 핀을 눌러 고정하면 「모두 맡긴다」와 시장의 「전체 선택」에서 빠집니다.'],
      onBuild: function (el, w) {
        function box() { return w.content || el.querySelector('.content') || el; }
        function wire() {
          var bx = box();
          U.$$('[data-st]', bx).forEach(function (b) { b.onclick = function () { HM.storeOne(p.items[+b.dataset.st]); redraw(); }; });
          function summary() {
            var rows = chosen(), plan = HM.takePlan(rows), out = bx.querySelector('.st-take-summary');
            if (out) out.textContent = rows.length ? (plan.ok ? rows.length + '가지 · ' + plan.count + '개 선택 · 추가 ' + plan.slots + '칸 / 남은 ' + Math.max(0, R.ITEM_MAX - R.slotsUsed()) + '칸' : plan.reason) : '꺼낼 물건과 수량을 골라 주십시오.';
          }
          async function take(rows) {
            var plan = HM.takeMany(rows);
            if (!plan.ok) { await UI.alert(U.esc(plan.reason), '꺼낼 수 없습니다'); return; }
            selected = selected.filter(function (it) { return !plan.rows.some(function (x) { return x.it === it; }); });
            UI.toast(plan.count + '개를 꺼냈습니다.', 'chest'); redraw();
          }
          U.$$('[data-tk]', bx).forEach(function (b) { b.onclick = async function () {
            var it = R.storage()[+b.dataset.tk]; if (!it) return;
            var qty = quantities.has(it) ? quantities.get(it) : 1;
            if (R.itemQty(it) > 1) {
              qty = await UI.number({ title: R.itemName(it) + ' — 꺼낼 수량', min: 1, max: R.itemQty(it), value: qty, unit: '개', text: '보관 ' + R.itemQty(it) + '개 · 소지품 남은 칸 ' + Math.max(0, R.ITEM_MAX - R.slotsUsed()) + '칸',
                info: function (n) { var plan = HM.takePlan([{ it: it, qty: n }]); return U.esc(plan.ok ? '추가 ' + plan.slots + '칸 사용 · 꺼낸 뒤 ' + plan.used + '/' + R.ITEM_MAX + '칸' : plan.reason); } });
              if (qty == null) return;
            }
            await take([{ it: it, qty: qty }]);
          }; });
          U.$$('[data-storage-pick]', bx).forEach(function (b) { b.onchange = function () {
            var it = R.storage()[+b.dataset.storagePick]; selected = selected.filter(function (x) { return x !== it; }); if (b.checked) selected.push(it); summary();
          }; });
          U.$$('[data-storage-qty]', bx).forEach(function (f) { f.oninput = function () { var it = R.storage()[+f.dataset.storageQty]; quantities.set(it, Number(f.value)); summary(); }; f.onkeydown = function (e) { e.stopPropagation(); }; });
          bx.querySelector('[data-storage-take]').onclick = function () { return take(chosen()); };
          bx.querySelector('[data-storage-all]').onclick = function () { storedRows().forEach(function (x) { if (selected.indexOf(x.it) < 0) selected.push(x.it); }); redraw(); };
          bx.querySelector('[data-storage-none]').onclick = function () { selected = []; redraw(); };
          U.$$('[data-storecat]', bx).forEach(function (b) { b.onclick = function () { storedSt.cat = b.dataset.storecat; redraw(false, true); }; });
          var storedSort = bx.querySelector('.st-storage-sort'); if (storedSort) { storedSort.onchange = function () { storedSt.sort = storedSort.value; redraw(false, true); }; storedSort.onkeydown = function (e) { e.stopPropagation(); }; }
          summary();
          U.$$('[data-all]', bx).forEach(function (b) { b.onclick = function () {
            var list = HM.storeAllList(st.cat), n = 0;
            list.forEach(function (it) { if (HM.storeOne(it)) n++; });
            if (n) UI.toast(n + '가지를 맡겼다.' + (!st.cat && p.items.some(function (it) { return IC && IC.of(it) === 'tool'; }) ? ' 항해도구는 배에 두었다.' : ''), 'chest', 3200);
            redraw();
          }; });
          U.$$('[data-scat]', bx).forEach(function (b) { b.onclick = function () { st.cat = b.getAttribute('data-scat'); redraw(true); }; });
          var so = bx.querySelector('.st-sort'); if (so) { so.onchange = function () { st.sort = so.value; redraw(true); }; so.onkeydown = function (e) { e.stopPropagation(); }; }
          if (IP) IP.wire(bx, function () { redraw(); });
        }
        /** 다시 그린다 — 종류·정렬을 바꾼 때(top)만 소지품 칸을 맨 위로, 맡기기·꺼내기·고정은 보던 자리 그대로 */
        function redraw(top, storedTop) {
          var bx = box(), back = G.KeepScroll ? G.KeepScroll(bx, '.st-scroll') : null;
          bx.innerHTML = html(); wire();
          if (back) back();
          if (top) { var sp = bx.querySelector('.st-p'); if (sp) sp.scrollTop = 0; }
          if (storedTop) { var ss = bx.querySelector('.st-s'); if (ss) ss.scrollTop = 0; }
          if (G.Game.refreshHud) G.Game.refreshHud();
        }
        wire();
      } });
    await win.result;
    G.State.log('자택 보관함 — 맡긴 물건 ' + R.storage().length + '점 · 소지품 ' + R.slotsUsed() + '/' + R.ITEM_MAX);
  };
  HM.bank = async function (c) {
    var s = S(), p = s.player;
    var v = await UI.choose('금고 — 예금 ' + U.num(p.bank) + '닢 (원금에만 월 ' + (G.BALANCE.bankMonthlyRate * 100) + '% 이자)', [{ label: '맡긴다', value: 'in', icon: 'plus' }, { label: '찾는다', value: 'out', icon: 'coin' }], { width: 460 });
    if (!v) return;
    var n = await UI.number({ title: v === 'in' ? '맡기기' : '찾기', min: 0, max: v === 'in' ? p.gold : p.bank, value: v === 'in' ? p.gold : p.bank, unit: '닢' });
    if (!n) return;
    if (v === 'in') { p.gold -= n; p.bank += n; }
    else {
      p.bankInterest = Math.max(0, Math.min(p.bank, p.bankInterest || 0) - n);
      p.bank -= n; p.gold += n;
    }
  };
})(window.G = window.G || {});
