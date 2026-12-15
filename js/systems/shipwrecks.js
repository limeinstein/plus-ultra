/* 난파선 소문과 증인, 실제 낚시 인양. 발견과 선체 수습은 각각 한 번씩 일지에 기록한다. */
(function (G) {
  'use strict';
  var W = G.Shipwrecks = {}, ships = G.SHIPWRECKS, UI = G.UI, U = G.U;
  function state() { return G.Game.state; }
  function rules() { return G.BALANCE.shipwreck; }
  var witnesses = {}, witnessIds = {};
  function witness(key, name, where, ids, legacy, echo) {
    witnesses[key] = { name: name, where: where, ids: ids, legacy: legacy, echo: echo };
    ids.forEach(function (id) { (witnessIds[id] || (witnessIds[id] = [])).push(key); });
  }
  function metMagellan(s) {
    var seen = s.magellan && s.magellan.seen || {}, spice = s.spiceMactan || {};
    return s.flags['metRival_페르난도 데 마가야네스'] || seen.seville || seen.winter || seen.mutiny ||
      spice.letter === 'given' || s.magellan && s.magellan.rescue === 'saved';
  }
  witness('colon', '크리스토발 콜론', '이베리아의 술집이나 콜론의 함대', ['colon','크리스토발 콜론'], function (s) {
    var seen = s.colonVoy && s.colonVoy.seen || {};
    return s.flags['metRival_크리스토발 콜론'] || seen.muster || seen.navidad;
  });
  witness('albuquerque', '아폰수 드 알부케르크', '고아·말라카 원정길', ['albuquerque'], function (s) { return s.goaMal && s.goaMal.met; });
  witness('jones', '크리스토퍼 존스', '1620년 사우샘프턴의 메이플라워호', ['mf_jones'], function (s) { return s.mayflower && s.mayflower.south; });
  witness('hamel', '헨드릭 하멜', '1653년 제주 표류자 구조 또는 1666년 여수 앞바다', ['rv_hamel'], function (s) {
    var b = s.rovers || {}; return b.sperwer === 'saved' || b.hamel || b.hamelHow;
  });
  witness('gama', '바스코 다 가마', '다 가마가 머무는 이베리아의 술집', ['gama','바스코 다 가마'], function (s) { return s.flags['metRival_바스코 다 가마']; });
  witness('santiago', '주앙 세랑 또는 마가야네스', '마가야네스 원정, 산훌리안 또는 세부', ['sm_joao','mg_mag','sm_magellan','magellan','페르난도 데 마가야네스'], metMagellan);
  witness('concepcion', '가스파르 데 케사다, 엘카노 또는 마가야네스', '마가야네스 원정의 세비야 또는 산훌리안', ['mg_quesada','mg_elcano','mg_mag','sm_magellan','magellan','페르난도 데 마가야네스'], metMagellan);
  witness('teach', '에드워드 티치', '1685~1699년 캐롤라이나 앞바다', ['rv_teach','pr_teach'], function (s) {
    var b = s.rovers || {}; return b.teach || b.teachHow || s.mates.some(function (m) { return m.id === 'blackbeard'; });
  });
  witness('every', '헨리 에브리', '1694~1696년 인도양·대서양의 팬시호 선원단', ['pr_every']);
  witness('kidd', '윌리엄 키드', '1695년부터 인도양·대서양의 어드벤처 갤리호 선원단', ['pr_kidd']);
  witness('wang', '왕직', '1540~1559년 동아시아 바다의 오봉 선단', ['pr_wangzhi']);
  // 게임 연표가 끝난 뒤 활동하는 선장은 해당 해역 부두의 신기루에서 직접 대면한다.
  witness('roberts', '바솔로뮤 로버츠', '아프리카 항구', ['pr_roberts'], null, '내 배들은 모두 같은 이름을 이어받았소. 로페스곶에서 선미의 글자를 찾아보시오.');
  witness('bellamy', '새뮤얼 벨러미', '아메리카 항구', ['pr_bellamy'], null, '안개가 걷히거든 케이프코드 동쪽으로 가시오. 모래 속에 우리 배의 종이 있소.');
  witness('redflag', '정일수', '동아시아 항구', ['pr_chingshih','pr_zhangbao'], null, '주강 어귀에서 붉은 기폭을 찾으시오. 물이 빠지면 기함의 깃대가 먼저 보일 것이오.');
  witness('lowther', '조지 로더', '아프리카 항구', ['lowther'], null, '감비아강 입구의 흙탕물 아래를 살펴보시오. 선미 널빤지에 우리가 새긴 배 이름이 있소.');

  W.meet = function (id) {
    var keys = witnessIds[id], s = state(); if (!keys || !s) return;
    keys.forEach(function (key) { s.flags['wreckMet_' + key] = true; });
  };
  function met(key) {
    if (!key) return true;
    var s = state(), p = witnesses[key], wanted = s.wanted || {};
    return !!(s.flags['wreckMet_' + key] || (p.legacy && p.legacy(s)) || p.ids.some(function (id) {
      return s.flags['capMet_' + id] || (wanted.due && wanted.due[id]) || (wanted.paid && wanted.paid[id] != null);
    }));
  }
  function record(id) { return state().disc[id] || {}; }
  function heard(id) {
    if (record(id).wreckRumor) return true;
    var h = state().hints[id];
    // 옛 일지에는 난파선 소문의 출처가 술집으로 남아 있다.
    return !!(h && [h].concat(h.more || []).some(function (entry) { return entry.src === 'harbor:wreck' || /^tavern(:|$)/.test(entry.src); }));
  }
  /* 소문이 도는 때 (2026-12-13): 실제 인물의 배는 가라앉은 해부터, 나머지는 첫 난파선 소문을 들은 뒤 5년마다 하나씩.
     s.wreckCycle = { start: 첫 소문을 들은 달(년×12+월), got: [그 뒤 5년마다 소문이 돈 배] } */
  function monthNow() { var d = state().date; return d.y * 12 + (d.m || 1) - 1; }
  function cycleList() { return Object.values(ships).filter(function (w) { return w.kind !== 'hist'; }); }
  function cycle() { return state().wreckCycle || null; }
  /** 5년이 찼으면 다음 소문을 하나씩 연다 — 그때 제독이 있는 곳에서 가장 가까운 배부터. 새로 열린 배 목록을 돌려준다 */
  W.refresh = function (lon, lat) {
    var s = state(); if (!s) return [];
    var cy = s.wreckCycle;
    if (!cy && Object.keys(ships).some(function (id) { return record(id).wreckRumor; })) cy = s.wreckCycle = { start: monthNow(), got: [] };   // 옛 일지
    if (!cy) return [];
    var due = Math.floor((monthNow() - cy.start) / rules().rumorMonths), added = [];
    while (cy.got.length < due) {
      var left = cycleList().filter(function (w) { return cy.got.indexOf(w.id) < 0; });
      if (!left.length) break;
      if (lon != null) left.sort(function (a, b) { return G.Geo.dist(lon, lat, a.lon, a.lat) - G.Geo.dist(lon, lat, b.lon, b.lat); });
      cy.got.push(left[0].id); added.push(left[0]);
    }
    return added;
  };
  /** 항구에서 이 배의 소문을 들을 수 있는가 */
  function rumorOpen(w) {
    if (w.kind === 'hist') return state().date.y >= w.from;   // 아직 가라앉지 않은 배는 소문을 들었더라도(옛 일지) 건질 수 없다
    if (record(w.id).wreckRumor) return true;
    var cy = cycle(); return !!(cy && cy.got.indexOf(w.id) >= 0);
  }
  W.rumorOpen = function (id) { return !!ships[id] && rumorOpen(ships[id]); };
  W.ready = function (id) {
    var w = ships[id];
    return !!(w && heard(id) && met(w.witness) && rumorOpen(w) && G.Disc.built(G.DISC[id]));
  };
  W.atSite = function (id) {
    var w = ships[id], l = state().loc;
    return !!(l && l.mode === 'sea' && W.ready(id) && G.Geo.dist(l.lon, l.lat, w.lon, w.lat) <= rules().radius);
  };
  function collected(id) { return !!record(id).wreckRaised; }
  function listed(w) { return rumorOpen(w) || collected(w.id); }
  W.hasNews = function (c) {
    W.refresh(c.lon, c.lat);
    return Object.values(ships).some(listed);
  };
  W.near = function () { return Object.values(ships).filter(function (w) { return !collected(w.id) && W.atSite(w.id); }); };
  function fresh() { return Object.values(ships).filter(function (w) { return rumorOpen(w) && !heard(w.id) && !collected(w.id); }); }
  W.count = function (c) {
    if (c) W.refresh(c.lon, c.lat);
    var n = fresh().length;
    return '인양 ' + Object.keys(ships).filter(collected).length + '/' + Object.keys(ships).length + '척' + (n ? ' · 새 소문 ' + n : '');
  };
  function location(w) {
    return w.waters + ' (' + (w.lat < 0 ? '남위 ' : '북위 ') + Math.abs(w.lat).toFixed(1) + '°, ' +
      (w.lon < 0 ? '서경 ' : '동경 ') + Math.abs(w.lon).toFixed(1) + '°)';
  }
  function status(w) {
    if (collected(w.id)) return '인양 완료';
    if (!heard(w.id)) return '새 소문';
    if (w.witness && !met(w.witness)) { var p = witnesses[w.witness]; return '증인 · ' + p.name + ' — ' + p.where; }
    return location(w);
  }
  function J(word, pair) { return U.j(word, pair).slice(word.length); }
  /** 항구에서 들려주는 소문 — 배의 갈래에 따라 */
  function rumorLine(w) {
    if (w.kind === 'ancient') return w.waters + '에서 그물을 걷던 어부들이 아주 먼 옛날 배의 뼈대를 보았다더군. 이 고장에서는 그 배를 ' + w.name + J(w.name, '이라/라') + ' 부르네.';
    if (w.kind === 'legend') return '믿거나 말거나지만, ' + w.waters + '에서 ' + w.name + J(w.name, '을/를') + ' 보았다는 어부들이 있다네. 물이 잠잠한 날이면 물 밑에 그 모습이 비친다더군.';
    if (w.kind === 'future') return '이상한 이야기가 있네. ' + w.waters + '에서 아무도 본 적 없는 배, ' + w.name + J(w.name, '이/가') + ' 신기루처럼 가라앉는 것을 보았다는군.';
    return '뱃사람들 말로는 ' + w.waters + ' 물 밑에 ' + w.name + J(w.name, '이/가') + ' 가라앉아 있다더군.';
  }
  W.harbor = async function (c, keeper) {
    W.refresh(c.lon, c.lat);
    var all = Object.values(ships).filter(listed).sort(function (a, b) {
      return G.Geo.dist(c.lon,c.lat,a.lon,a.lat) - G.Geo.dist(c.lon,c.lat,b.lon,b.lat);
    });
    if (!all.length) { await UI.say('요즘은 가라앉은 배 이야기가 들리지 않는군. 바다가 조용하다는 뜻이니 다행이지.', keeper); return; }
    var id = await UI.choose('난파선 소문 · ' + W.count(), all.map(function (w) {
      return { label: w.name, icon: collected(w.id) ? 'check' : 'ship', right: status(w), value: w.id };
    }), { width: 820 });
    if (!id) return;
    var w = ships[id], p = witnesses[w.witness], s = state();
    if (!rumorOpen(w) && !collected(id)) return;
    if (collected(id)) { await UI.say(w.waters + '에서 건져 낸 그 ' + G.SHIP[w.type].name + '형 배 말인가. 이제는 자네 함대에서 다시 바다를 달리고 있지 않나.', keeper); return; }
    var lines = [rumorLine(w)];
    if (p && !met(w.witness)) lines.push(p.echo ? '그 배를 몰던 ' + p.name + '의 신기루가 ' + p.where + ' 부두에 나타난다는 말도 있네. 만나서 이야기를 들어 보게.'
      : '그 배를 알아보려면 ' + p.name + '에게 직접 이야기를 들어야 할 걸세.');
    lines.push('그 바다에 닿거든 낚싯줄을 아주 깊이 드리워 보게. 무거운 것이 걸리면 그게 그 배일 걸세.');
    await UI.say(lines.join('\n'), keeper);
    if (s !== state()) return;
    if (!heard(id)) {
      (s.disc[id] || (s.disc[id] = {})).wreckRumor = true;
      if (!s.wreckCycle) s.wreckCycle = { start: monthNow(), got: [] };   // 첫 난파선 소문 — 여기서부터 5년마다 다른 배의 소문이 돈다
      G.Disc.addHint(id, 'harbor:wreck');
      G.State.log('항구에서 들은 난파선 소문 · ' + w.name + ' — ' + location(w) + ' · ' + lines.join(' '));
      UI.toast(location(w) + ' — 그 바다에서 낚시를 열고 「' + w.name + ' 인양」을 고르십시오.', 'ship', 6000);
    }
    var sameRegion = c.region === w.reg || (w.reg === 6 && c.region === 9);
    if (p && p.echo && !met(w.witness) && sameRegion &&
        await UI.confirm('부두에 ' + p.name + '의 신기루가 나타났다. 다가가 이야기를 듣겠습니까?', '만난다', '나중에')) {
      var person = (G.SEA_PIRATES || []).find(function (x) { return x.id === p.ids[0]; });
      var speaker = person && G.Captains ? G.Captains.speaker({ cap: person, kind: 'pirate', zone: person.zones[0] }) : { name: p.name };
      await UI.say(p.echo, speaker);
      if (s === state()) { W.meet(p.ids[0]); G.State.log(p.name + '의 신기루를 만나 ' + w.name + '의 인양 위치를 확인했다.'); }
    }
  };
  W.finish = async function (id) {
    if (!W.atSite(id) || collected(id)) return false;
    var s = state(), w = ships[id], d = G.DISC[id], k = rules();
    if (!G.Disc.foundByMe(id) && !await G.Disc.find(d, 'wreckFishing')) return false;
    if (state() !== s || collected(id)) return false;
    if (s.fleet.ships.length >= G.MAX_SHIPS) { await UI.say('함대가 가득 찼습니다. 배 한 자리를 비운 뒤 같은 곳에서 다시 인양할 수 있습니다.'); return false; }
    var type = G.SHIP[w.type], decision = await UI.confirm(w.name + '의 선체에 예인줄을 걸었습니다. 함대에 들이겠습니까?\n' +
      type.name + ' · ' + G.FIGUREHEAD[w.figure].name + ' · 내구도 ' + k.hp + '/' + type.hp + ' · 선원 피로 +' + k.fatigue, '수습한다', '두고 간다');
    if (!decision || state() !== s || collected(id) || !W.atSite(id) || s.fleet.ships.length >= G.MAX_SHIPS) return false;
    // 선명 뒤의 ‘호’는 조선소와 항해 대사가 붙인다.
    var sh = G.R.newShip(w.type, w.name.replace(/호$/, ''));
    sh.hp = k.hp; sh.wreckId = id; sh.fig = w.figure;
    s.fleet.ships.push(sh);
    s.disc[id].wreckRaised = true;
    s.fleet.fatigue = Math.min(100, s.fleet.fatigue + k.fatigue);
    if (G.ShipSprite) G.ShipSprite.want([sh.type]);
    G.State.log(w.name + ' 인양 · ' + type.name + ' · 내구도 ' + sh.hp + '/' + sh.maxHp + ' · 선원 피로 +' + k.fatigue);
    UI.toast(w.name + ' 수습 완료 · 조선소에서 수리할 수 있습니다.', 'ship');
    return true;
  };
})(window.G = window.G || {});
