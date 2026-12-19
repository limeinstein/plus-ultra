/* 도시에 머무는 동안 실제로 마친 업무만 시간과 피로로 바꾼다. */
(function (G) {
  'use strict';
  var W = G.CityWork = {}, B = G.BALANCE.cityWork, H = B.hours;
  function S() { return G.Game.state; }
  function city() { return G.Scenes.city; }
  function active(s) { return s && s === S() && G.Game.scene === city() && !G.Game.timeStopped(); }
  var command = null;
  W.minute = function () { return Math.floor(G.TownLight.hour(S()) * 60 + 1e-7) % 1440; };
  W.clock = function () {
    var m = W.minute();
    return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2);
  };
  // 표시 시각과 같은 분을 기준으로 한다. 저장을 다시 열거나 문을 다시 눌러도 장날은 같다.
  W.business = function (kind) {
    var rule = B.opening, s = S(), hour = Math.floor(W.minute() / 60);
    if (rule.always.indexOf(kind) >= 0) return { open: true, hours: '항상 열림' };
    var late = rule.late.indexOf(kind) >= 0, end = late ? rule.tavernEnd : rule.end;
    var open = late ? hour >= rule.start || hour < end : hour >= rule.start && hour < end;
    var market = (kind === 'trade' || kind === 'market') && (s.day + s.loc.city) % rule.marketPeriod === 0;
    var night = market && hour < rule.nightEnd;
    function at(h) { return ('0' + h).slice(-2) + ':00'; }
    var hours = at(rule.start) + '∼' + (late ? '다음 날 ' : '') + at(end);
    if (market) hours += ' · 야시장 00:00∼' + at(rule.nightEnd);
    return { open: open || night, night: night, hours: hours };
  };
  W.tired = function () { return active(S()) && S().fleet.fatigue >= B.escort; };
  W.book = function (b, again) { return again || b.jv || !b.sk ? 'skim' : (b.lv || 1) >= 3 ? 'study' : 'read'; };
  W.dish = function (d) { return d.tier >= 2 ? 'feast' : 'meal'; };
  W.mealRest = function (d, first) {
    var meal = G.BALANCE.restaurant;
    return (meal.rest[d.tier] || 0) + (first ? meal.first.rest : 0);
  };
  W.pitch = function (chance) {
    return chance >= B.persuasion.easy ? 'shortPitch' : chance < B.persuasion.hard ? 'longPitch' : 'pitch';
  };
  W.pitchNote = function (chance) {
    return H[W.pitch(chance)] + '시간 · 성공 시 피로 −' + B.persuasion.success;
  };
  W.persuade = function (chance, won) {
    var rest = won ? B.persuasion.success : 0;
    return W.spend(W.pitch(chance), rest, won ? '설득 성공 · 회복 ' + rest : '설득 실패');
  };
  // 예전 계약에는 체결 당시의 발견 여부가 없다. 계약일보다 앞선 발견일만 기존 기록으로 본다.
  W.alreadyFound = function (k) {
    if (k.alreadyFound != null) return k.alreadyFound;
    var st = S().disc[k.disc];
    return !!(st && st.me && typeof st.found === 'number' && st.found > 0 && st.found < k.start);
  };
  W.reportRest = function (existing, n) {
    return Math.min(100, existing ? B.report.existing * n : B.report.contract);
  };
  W.reportNote = function (existing, n) {
    return H.report + '시간 · 피로 −' + W.reportRest(existing, n) + '포인트';
  };
  W.report = function (existing, n) {
    if (!(n > 0)) return;
    // 보고는 접견 한 번만큼 시간이 흐른다. 시간당 피로까지 상쇄해 약속한 만큼 정확히 회복한다.
    return W.spend('report', H.report * B.perHour + W.reportRest(existing, n),
      existing ? '기존 발견 ' + n + '건 보고' : '계약 보고 완료');
  };
  // 후보를 실제로 제시했지만 추가 설득 판정이 없으면 일반 접견으로 처리한다.
  W.present = function () { if (command) command.presented = true; };
  W.sale = function (total, profit) {
    var s = S();
    if (!active(s) || !(total > 0)) return;
    var grown = profit > 0 && total > (s.stats.lastSaleTotal || 0);
    s.stats.lastSaleTotal = total;
    W.spend(grown ? 'saleGrowth' : 'deal');
  };
  W.streetTalk = function () {
    var s = S();
    if (!active(s) || s.streetRestDay === s.day) return;
    s.streetRestDay = s.day;
    if (!(s.fleet.fatigue > 0)) return;
    s.fleet.fatigue = Math.max(0, s.fleet.fatigue - B.relief.street);
    G.Game.refreshHud();
    G.UI.toast('오늘 처음 나눈 거리 대화 · 피로 ' + Math.round(s.fleet.fatigue) + '%', 'people');
  };
  function relief(key, extra) {
    if (extra != null) return extra;
    if (key === 'coffee') return G.BALANCE.coffee.rest;
    return B.relief[key] || 0;
  }
  function change(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(Math.round(n)) + '%'; }
  W.cost = function (key, rest) {
    var h = H[key];
    return h ? h + '시간 · 피로 ' + change(h * B.perHour - relief(key, rest)) : '0시간 · 피로 없음';
  };
  function task(kind, it) { return it.work || B.buildings[kind] || 'business'; }
  W.note = function (kind, it) {
    if (it.report) return W.reportNote(W.alreadyFound(it.report), 1);
    if (it.stay) return '1박마다 피로 ' + B.restPerNight + '% 감소 · ' + B.fullNights + '박이면 완전 회복';
    if (it.homeRest) return '1∼' + B.homeRest.maxDays + '일 · 하루에 피로 −' + B.homeRest.perDay;
    if (it.proposal) return H.shortPitch + '∼' + H.longPitch + '시간 · 설득 성공 시 피로 −' + B.persuasion.success;
    if (it.skillCourse) return B.skillDays + '∼' + B.skillDays * 3 + '일 · 특기 습득 시 피로 0%';
    if (it.sales) return H.deal + '시간 · 흑자이고 직전보다 매출이 늘면 피로 ' + change(H.saleGrowth * B.perHour - B.relief.saleGrowth);
    if (it.food) return H.meal + '∼' + H.feast + '시간 · 음식에 따라 피로 회복';
    if (it.depart) return '출발 시 ' + G.R.portDays() + '일 · 준비는 0시간';
    if (it.range && it.range[0] === 'drink') return H.drink + '∼' + H.treat + '시간 · 한 잔 ' +
      change(H.drink * B.perHour - B.relief.drink) + ' · 한턱 ' + change(H.treat * B.perHour - B.relief.treat);
    if (it.range) return H[it.range[0]] + '∼' + H[it.range[1]] + '시간 · 시간당 피로 +' + B.perHour + '%';
    return W.cost(task(kind, it));
  };

  // 한 단추 아래 여러 선택이 있는 경우에는 실제 주문·열람·결투가 성립한 곳에서 spend를 부른다.
  // 마친 일이 있으면 바깥 명령에서 시간을 한 번 더 넣지 않는다.
  W.run = async function (kind, it, fn) {
    var s = S(), job = { state: s, done: false, midnight: false }, gold = s.player.gold, day = s.day;
    var crew = s.fleet.crew, mates = s.mates.length, contract = s.contract;
    command = job;
    try {
      var result = await fn();
      if (!active(s) || job.done || !it || result === false || result === null || it.manual) return;
      // 수량 창을 닫거나 돈이 모자랐던 거래에는 비용이 없다.
      if (it.proposal && !job.presented && s.contract === contract && gold === s.player.gold) return;
      if (it.transaction && result !== true && gold === s.player.gold && day === s.day &&
          crew === s.fleet.crew && mates === s.mates.length) return;
      W.spend(task(kind, it));
    } finally {
      command = null;
      if (job.midnight && active(s) && G.Quest && G.Quest.showNotes) await G.Quest.showNotes();
    }
  };

  W.spend = function (key, rest, reason) {
    var s = S(), h = H[key];
    if (!h || !active(s) || (command && command.state !== s)) return 0;
    if (command) command.done = true;
    delete s.innRun;
    var raw = G.TownLight.hour(s) + h;
    s.cityHour = G.TownLight.wrap(raw);
    var before = s.fleet.fatigue || 0;
    s.fleet.fatigue = G.U.clamp(before + h * B.perHour - relief(key, rest), 0, 100);
    var gain = s.fleet.fatigue - before;
    if (raw >= 24) {
      if (command) command.midnight = true;
      G.Game.passDays(Math.floor(raw / 24)).forEach(function (m) {
        if (m && m.text) G.UI.toast(m.text, m.icon || 'calendar', m.history ? 5200 : 3400,
          m.history ? { record: 'history', historyType: m.historyType, img: m.img, date: m.recordDate } : null);
      });
    }
    if (S() !== s) return h;
    G.Game.refreshHud();
    city().refreshLight();
    var title = reason ? reason + ' · ' : key === 'saleGrowth' ? '매출 성장 · ' : '';
    G.UI.toast(title + W.clock() + ' · ' + h + '시간 경과 · 피로 ' + change(gain), 'hourglass');
    return h;
  };

  W.homeFatigue = function (s, days) {
    return Math.max(0, (s.fleet.fatigue || 0) - days * B.homeRest.perDay);
  };

  // 같은 도시에서 다른 업무 없이 나누어 묵어도 연박으로 센다.
  W.afterRest = function (s, nights, day, apply) {
    var r = s.innRun, prev = r && r.city === s.loc.city && r.day === day ? r.nights : 0;
    var count = prev + nights;
    var left = count >= B.fullNights ? 0 : Math.max(0, (s.fleet.fatigue || 0) - B.restPerNight * nights);
    if (apply) {
      s.innRun = { city: s.loc.city, day: s.day, nights: count };
      s.fleet.fatigue = left;
    }
    return Math.round(left);
  };
})(window.G = window.G || {});
