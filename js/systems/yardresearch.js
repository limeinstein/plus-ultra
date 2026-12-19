/* 도시마다 한 과제씩 맡기는 조선 연구. 준비·견적에서는 일지와 선창을 건드리지 않는다. */
(function (G) {
  'use strict';
  var Q = G.YardResearch = {}, B = G.BALANCE.yard, U = G.U, R = G.R;
  var projects = Object.assign({}, B.projects, B.special);
  function S() { return G.Game.state; }
  function book() { return S().yardResearch || {}; }
  function write() { return S().yardResearch || (S().yardResearch = {}); }
  function here(c) { return c && !c.lair && R.facilities(c).shipyard && S().loc.city === c.id && S().loc.mode === 'city'; }
  function local(c, id) {
    var p = projects[id];
    return p && p.ports.indexOf(c.id) >= 0 && !c.lair && R.facilities(c).shipyard;
  }
  Q.item = function (id) { return G.SHIP[id] || G.CANNON[id] || G.FIGUREHEAD[id]; };
  Q.done = function (c, id) { return !!(book().done && book().done[c.id] && book().done[c.id].indexOf(id) >= 0 && local(c, id)); };
  Q.active = function (c) { return (book().jobs || {})[c.id]; };
  // 각 연구항은 착수 시기가 된 선박 중 통상 건조일이 가장 가까운 한 종만 앞당긴다.
  // 옛 일지에서 이미 비용을 낸 과제는 순서가 달라도 그대로 마친다.
  Q.nextShip = function (c) {
    var job = Q.active(c), y = S().date.y, next = null;
    if (job && G.SHIP[job.id] && !B.special[job.id]) return job.id;
    Object.keys(B.projects).forEach(function (id) {
      var p = B.projects[id];
      if (p.gear || y < p.start || y >= G.SHIP[id].from || !local(c, id) || Q.done(c, id)) return;
      if (!next || G.SHIP[id].from < G.SHIP[next].from) next = id;
    });
    return next;
  };
  Q.specials = function () {
    return Object.keys(B.special).filter(function (id) {
      var p = B.special[id], c = G.CITY_DATA[p.ports[0]];
      return S().date.y >= p.start || Q.done(c, id) || (Q.active(c) || {}).id === id;
    });
  };
  Q.projects = function (c) {
    var next = Q.nextShip(c);
    return Object.keys(projects).filter(function (id) {
      if (!local(c, id)) return false;
      return projects[id].gear || id === next || Q.done(c, id) || (Q.active(c) || {}).id === id ||
        !!(B.special[id] && S().date.y >= projects[id].start);
    });
  };
  // 선실의 외관 목록에는 공개된 선종과 직접 완성하거나 보유한 선종만 싣는다.
  Q.knownShip = function (t) {
    var p = projects[t.id];
    if (t.special ? S().date.y >= p.start : !t.from || S().date.y >= t.from) return true;
    return Q.owned(t.id) || !!(p && p.ports.some(function (k) { return Q.done(G.CITY_DATA[k], t.id); }));
  };
  Q.gear = function (c, id) {
    var p = projects[id];
    return !!(p && p.gear && Q.done(c, id) && G.Ships.tech(c) >= p.lv);
  };
  Q.plan = function () {
    // 예전에 미리 세운 계획과 초빙장은 지우지 않고 해당 차례가 오면 다시 표시한다.
    var a = book().plan, c = a && G.CITY_DATA[a.city];
    if (c && local(c, a.id) && (Q.normal(c, a.id) || Q.projects(c).indexOf(a.id) >= 0)) return a;
  };
  Q.master = function (c, id) {
    var p = projects[id];
    return p.master == null ? p.ports.find(function (x) { return x !== c.id; }) : p.master;
  };
  Q.invited = function (c, id) { return !!(book().letters || {})[c.id + '/' + id]; };
  Q.setPlan = function (c, id) {
    if (!here(c) || Q.projects(c).indexOf(id) < 0 || Q.done(c, id) || Q.normal(c, id) || (Q.active(c) || {}).id === id) return false;
    write().plan = { city: c.id, id: id };
    return true;
  };
  Q.clearPlan = function () { delete write().plan; };
  Q.invite = function (port) {
    var a = Q.plan(), c = a && G.CITY_DATA[a.city];
    if (!a || !here(port) || Q.master(c, a.id) !== port.id || Q.invited(c, a.id) || Q.normal(c, a.id)) return false;
    var b = write();
    (b.letters || (b.letters = {}))[c.id + '/' + a.id] = true;
    G.State.log(port.name + '에서 ' + c.name + '의 ' + Q.item(a.id).name + ' 연구를 도울 장인을 초빙했다.');
    return true;
  };
  Q.normal = function (c, id) {
    var t = Q.item(id);
    if (B.special[id]) return false;
    return projects[id].gear ? G.Ships.tech(c) >= t.lv : S().date.y >= t.from;
  };
  // 명성 업적이 빠진 옛 일지는 현재 갈래 명성으로도 판정한다. 견적은 읽기만 한다.
  Q.progress = function (id, state) {
    var s = state || S(), p = B.special[id], saved = ((s.yardResearch || {}).qualified || {})[id];
    var step = G.BALANCE.fameAchievements.branchSteps[0], key = 'fame_' + p.field + '_' + step;
    var fame = (s.player.fameBy || {})[p.field] || 0, count = (s.stats || {})[p.stat] || 0;
    var badge = !!(saved || (s.achv || {})[key] || fame >= step);
    return { key: key, count: saved ? saved.count : count, badge: badge, step: step, fame: fame,
      qualified: !!saved || (badge && count >= p.target) };
  };
  Q.remember = function (state) {
    var s = state || S();
    if (!s || !s.player || !s.stats || !s.date) return;
    Object.keys(B.special).forEach(function (id) {
      if (s.yardResearch && s.yardResearch.qualified && s.yardResearch.qualified[id]) return;
      var a = Q.progress(id, s);
      if (!a.qualified) return;
      var b = s.yardResearch || (s.yardResearch = {});
      (b.qualified || (b.qualified = {}))[id] = { count: a.count, date: Object.assign({}, s.date) };
    });
  };
  Q.first = function (id) { return !!B.special[id] && !(book().launched || {})[id]; };
  // 배를 인도할 때마다 날짜를 남긴다. 첫 진수일과 선명은 보존하고 첫 진수 때만 true를 돌려준다.
  Q.launch = function (c, sh) {
    var id = sh.type, p = B.special[id];
    if (!p || !Q.done(c, id)) return false;
    var b = write(), date = Object.assign({}, S().date), first = (b.launched || {})[id];
    if (first) { first.lastDate = date; return false; }
    var count = Q.progress(id).count;
    (b.launched || (b.launched = {}))[id] = { name: sh.name, date: date, city: c.id };
    G.State.log(U.fmtDate(date) + ' ' + c.name + '에서 가문 최초의 ' + Q.item(id).name + ' ' + sh.name +
      '호를 진수했다. 설계 자격을 얻었을 때 ' + p.label + ' ' + U.num(count) + p.unit + '.');
    return true;
  };
  // 일반 선행 연구의 보유 한도와 특별선의 추가 비용은 가문의 모든 함대와 계류선을 합산한다.
  function ownedCount(id) {
    var s = S(), count = 0;
    function add(ships) { (ships || []).forEach(function (sh) { if (sh.type === id) count++; }); }
    add(s.fleet.ships);
    Object.keys(s.moored || {}).forEach(function (k) { add(s.moored[k]); });
    (s.strands || []).concat((s.squads || {}).list || []).forEach(function (x) { add(x.ships); });
    return count;
  }
  Q.owned = function (id) { return ownedCount(id) > 0; };
  Q.specialOrder = function (id) {
    var first = (book().launched || {})[id], count = ownedCount(id);
    // 옛 일지에는 첫 진수일만 있다. 매각·침몰은 보유 척수만 바꾸며 건조 간격은 그대로다.
    var last = first && (first.lastDate || first.date), due = last && U.addDays(last, B.specialIntervalDays);
    return { count: count, extra: count * B.specialExtraPerShip, due: due,
      wait: due ? Math.max(0, U.dayIndex(due) - U.dayIndex(S().date)) : 0 };
  };
  Q.lock = function (c, id) {
    var t = G.SHIP[id];
    if (t.special) {
      var p = B.special[id];
      if (!local(c, id)) return G.CITY_DATA[p.ports[0]].name + '에서만 특별 건조 가능';
      if (S().date.y < p.start) return p.start + '년부터 특별 설계 가능';
      if (!Q.done(c, id)) return '특별 건조에서 설계 완료 필요';
      var order = Q.specialOrder(id);
      return order.wait ? U.fmtDate(order.due) + '부터 주문 가능 (' + order.wait + '일 남음)' : null;
    }
    if (!t.from || S().date.y >= t.from) return null;
    if (!Q.done(c, id)) return t.from + '년부터 통상 건조' + (local(c, id) ? ' · 먼저 지으려면 이곳에서 연구하세요.' : '');
    return Q.owned(id) ? '가문에서 이미 보유 중입니다. ' + t.from + '년부터 여러 척을 지을 수 있습니다.' : null;
  };

  Q.quote = function (c, id, letter) {
    if (!local(c, id)) return null;
    var s = S(), p = projects[id], t = Q.item(id), lv = p.lv || t.lv, invited = Q.invited(c, id);
    var fee = Math.round(p.cost * (letter ? 1 + B.letterExtra : 1)), days = p.days + (letter ? B.letterDays : 0);
    var from = s.date.y < p.start ? { y: p.start, m: 1, d: 1 } : s.date, due = U.addDays(from, days);
    var normal = !p.gear && !t.special && { y: t.from, m: 1, d: 1 }, why = [];
    var mats = B.goods.map(function (key, i) {
      return { key: key, name: G.GOOD[key].name, need: p.cargo[i], have: (s.fleet.cargo[key] || {}).q || 0 };
    }).filter(function (x) { return x.need > 0; });
    if (Q.done(c, id)) why.push('이미 연구 완료');
    else if (Q.normal(c, id)) why.push('지금은 연구 없이 주문 가능');
    else {
      if (t.special && !Q.progress(id).qualified) why.push('가문 실적과 명성 업적 필요');
      if (Q.active(c)) why.push('이 도시에서 연구 진행 중');
      if (s.date.y < p.start) why.push(p.start + '년부터 착수');
      else if (!p.gear && !t.special && Q.nextShip(c) !== id) why.push('이 항구에서 앞선 선박부터 연구하세요.');
      if (G.Ships.tech(c) < lv) why.push('기술 ' + lv + '등급 필요');
      if (!invited && !letter) why.push('장인 초빙 필요');
      if (invited && letter) why.push('이미 장인을 초빙했습니다');
      if (s.player.gold < fee) why.push('금화 ' + U.num(fee - s.player.gold) + '닢 부족');
      mats.forEach(function (m) { if (m.have < m.need) why.push(m.name + ' ' + (m.need - m.have) + '통 부족'); });
      if (normal && U.dateNum(due) >= U.dateNum(normal)) why.push('완료일이 통상 건조일과 같거나 늦습니다');
      if (U.dateNum(due) >= U.dateNum(G.BALANCE.eraEnd)) why.push('시대가 끝나기 전에 완성할 수 없습니다');
    }
    return { city: c.id, id: id, letter: !!letter, invited: invited, master: Q.master(c, id), lv: lv,
      fee: fee, days: days, mats: mats, due: due, why: why, normal: normal,
      wait: normal ? U.dayIndex(normal) - U.dayIndex(s.date) : null };
  };

  // 매각과 같은 순서로 산지별 원가를 정리하되 판매 실적·수입은 만들지 않는다.
  function deliver(c, m) {
    var cargo = S().fleet.cargo, cg = cargo[m.key];
    if (cg.q === m.need) { delete cargo[m.key]; return; }
    var lots = R.cargoLots(cg), other = Math.min(m.need, cg.q - (lots[c.id] || { q: 0 }).q);
    R.takeCargoLots(cg, c.id, other, m.need - other);
    cg.q -= m.need;
    if (m.key === 'timber' && lots.x && cg.woods) {
      // 산 곳을 모르는 옛 목재도 기존 수종 비율을 보존한 채 남은 통 수에 맞춘다.
      var total = Object.keys(cg.woods).reduce(function (n, k) { return n + cg.woods[k]; }, 0), left = cg.q;
      Object.keys(cg.woods).forEach(function (k) {
        var n = cg.woods[k], keep = total ? Math.round(left * n / total) : 0;
        total -= n; left -= keep;
        if (keep) cg.woods[k] = keep; else delete cg.woods[k];
      });
    } else if (m.key === 'timber' && !lots.x) {
      cg.woods = {};
      Object.keys(lots).forEach(function (k) {
        if (!G.CITY_DATA[k]) return;
        var wood = G.Ships.localWood(G.CITY_DATA[k]).id;
        cg.woods[wood] = (cg.woods[wood] || 0) + lots[k].q;
      });
    }
  }
  Q.start = function (offer) {
    if (!offer) return false;
    var s = S(), c = G.CITY_DATA[offer.city];
    if (!here(c)) return false;
    var q = Q.quote(c, offer.id, offer.letter);
    if (!q || q.why.length || JSON.stringify(q) !== JSON.stringify(offer)) return false;
    if (B.special[q.id]) Q.remember();
    var b = write(), id = q.id;
    q.mats.forEach(function (m) { deliver(c, m); });
    s.player.gold -= q.fee;
    if (b.letters) delete b.letters[c.id + '/' + id];
    if (b.plan && b.plan.city === c.id && b.plan.id === id) delete b.plan;
    (b.jobs || (b.jobs = {}))[c.id] = { id: id, start: Object.assign({}, s.date), due: q.due, fee: q.fee, letter: q.letter };
    G.State.log(c.name + '에서 ' + Q.item(id).name + ' 연구를 시작했다. 연구비 ' + U.num(q.fee) + '닢 · ' + U.fmtDate(q.due) + ' 완료 예정.');
    return true;
  };
  function complete(c, job) {
    var b = write(), done = b.done || (b.done = {});
    (done[c.id] || (done[c.id] = [])).push(job.id);
    delete b.jobs[c.id];
    var msg = c.name + ' 조선소에서 ' + Q.item(job.id).name + ' 연구가 끝났습니다. 이제 이곳에서 주문할 수 있습니다.';
    G.State.log(msg);
    return msg;
  }
  Q.finishGear = function (c) {
    var job = Q.active(c);
    if (job && projects[job.id].gear && Q.normal(c, job.id)) return complete(c, job);
  };
  Q.daily = function () {
    Q.remember();
    var jobs = book().jobs, out = [];
    Object.keys(jobs || {}).forEach(function (k) {
      if (U.dateNum(S().date) >= U.dateNum(jobs[k].due)) out.push({ icon: 'hammer', text: complete(G.CITY_DATA[k], jobs[k]) });
    });
    return out;
  };
})(window.G = window.G || {});
