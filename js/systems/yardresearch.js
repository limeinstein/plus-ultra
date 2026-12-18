/* 도시마다 한 과제씩 맡기는 조선 연구. 준비·견적에서는 일지와 선창을 건드리지 않는다. */
(function (G) {
  'use strict';
  var Q = G.YardResearch = {}, B = G.BALANCE.yard, U = G.U, R = G.R;
  function S() { return G.Game.state; }
  function book() { return S().yardResearch || {}; }
  function write() { return S().yardResearch || (S().yardResearch = {}); }
  function here(c) { return c && !c.lair && R.facilities(c).shipyard && S().loc.city === c.id && S().loc.mode === 'city'; }
  function local(c, id) {
    var p = B.projects[id];
    return p && p.ports.indexOf(c.id) >= 0 && !c.lair && R.facilities(c).shipyard;
  }
  Q.projects = function (c) { return Object.keys(B.projects).filter(function (id) { return local(c, id); }); };
  Q.item = function (id) { return G.SHIP[id] || G.CANNON[id] || G.FIGUREHEAD[id]; };
  Q.done = function (c, id) { return !!(book().done && book().done[c.id] && book().done[c.id].indexOf(id) >= 0 && local(c, id)); };
  Q.active = function (c) { return (book().jobs || {})[c.id]; };
  Q.gear = function (c, id) {
    var p = B.projects[id];
    return !!(p && p.gear && Q.done(c, id) && G.Ships.tech(c) >= p.lv);
  };
  Q.plan = function () { return book().plan; };
  Q.master = function (c, id) {
    var p = B.projects[id];
    return p.master == null ? p.ports.find(function (x) { return x !== c.id; }) : p.master;
  };
  Q.invited = function (c, id) { return !!(book().letters || {})[c.id + '/' + id]; };
  Q.setPlan = function (c, id) {
    if (!here(c) || !local(c, id) || Q.done(c, id) || Q.normal(c, id) || (Q.active(c) || {}).id === id) return false;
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
    return B.projects[id].gear ? G.Ships.tech(c) >= t.lv : S().date.y >= t.from;
  };
  // 통상 건조 전에는 부재 중인 배와 계류선도 가문이 보유한 한 척으로 센다.
  Q.owned = function (id) {
    var s = S();
    function has(ships) { return (ships || []).some(function (sh) { return sh.type === id; }); }
    return has(s.fleet.ships) || Object.keys(s.moored || {}).some(function (k) { return has(s.moored[k]); }) ||
      (s.strands || []).concat((s.squads || {}).list || []).some(function (x) { return has(x.ships); });
  };
  Q.lock = function (c, id) {
    var t = G.SHIP[id];
    if (!t.from || S().date.y >= t.from) return null;
    if (!Q.done(c, id)) return t.from + '년부터 통상 건조' + (local(c, id) ? ' · 먼저 지으려면 이곳에서 연구하세요.' : '');
    return Q.owned(id) ? '가문에서 이미 보유 중입니다. ' + t.from + '년부터 여러 척을 지을 수 있습니다.' : null;
  };

  Q.quote = function (c, id, letter) {
    if (!local(c, id)) return null;
    var s = S(), p = B.projects[id], t = Q.item(id), lv = p.lv || t.lv, invited = Q.invited(c, id);
    var fee = Math.round(p.cost * (letter ? 1 + B.letterExtra : 1)), days = p.days + (letter ? B.letterDays : 0);
    var from = s.date.y < p.start ? { y: p.start, m: 1, d: 1 } : s.date, due = U.addDays(from, days);
    var normal = !p.gear && { y: t.from, m: 1, d: 1 }, why = [];
    var mats = B.goods.map(function (key, i) {
      return { key: key, name: G.GOOD[key].name, need: p.cargo[i], have: (s.fleet.cargo[key] || {}).q || 0 };
    }).filter(function (x) { return x.need > 0; });
    if (Q.done(c, id)) why.push('이미 연구 완료');
    else if (Q.normal(c, id)) why.push('지금은 연구 없이 주문 가능');
    else {
      if (Q.active(c)) why.push('이 도시에서 연구 진행 중');
      if (s.date.y < p.start) why.push(p.start + '년부터 착수');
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
    var s = S(), c = G.CITY_DATA[offer.city];
    if (!here(c)) return false;
    var q = Q.quote(c, offer.id, offer.letter);
    if (!q || q.why.length || JSON.stringify(q) !== JSON.stringify(offer)) return false;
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
    if (job && B.projects[job.id].gear && Q.normal(c, job.id)) return complete(c, job);
  };
  Q.daily = function () {
    var jobs = book().jobs, out = [];
    Object.keys(jobs || {}).forEach(function (k) {
      if (U.dateNum(S().date) >= U.dateNum(jobs[k].due)) out.push({ icon: 'hammer', text: complete(G.CITY_DATA[k], jobs[k]) });
    });
    return out;
  };
})(window.G = window.G || {});
