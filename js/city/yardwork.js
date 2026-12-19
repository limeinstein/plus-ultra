/* 조선소의 선수상 비교, 기술 투자와 선박·장비 연구 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, SH = G.Ships, Q = G.YardResearch, B = G.BALANCE.yard;
  var Y = G.Scenes.city.B.shipyard;
  function S() { return G.Game.state; }
  function city(k) { return G.CITY_DATA[k]; }
  function money(n) { return U.num(n) + '닢'; }
  function button(id, label, cls) { return '<button type="button" class="btn small ' + (cls || '') + '" data-action="' + id + '">' + label + '</button>'; }
  function panel(title, icon, html) {
    var w = UI.window({ title: title, icon: icon, width: 1080, height: 744, html: html, clickAny: false });
    w.content.classList.add('yard-work');
    w.find = function (sel) { return w.content.querySelector(sel); };
    w.act = function (id, fn) {
      var el = w.find('[data-action="' + id + '"]');
      if (el) el.onclick = fn;
      return el;
    };
    w.act('back', function () { w.close(null); });
    // 누른 줄과 방향키가 가리키는 줄을 맞춘다. 결제는 실행 단추에서만 한다.
    w.content.addEventListener('focusin', function (e) {
      if (!e.target.matches('button')) return;
      U.$$('.kbd-focus', w.el).forEach(function (b) { b.classList.remove('kbd-focus'); });
      e.target.classList.add('kbd-focus');
    });
    return w;
  }
  function selectRows(w, initial, show) {
    var rows = U.$$('.yard-row', w.content), selected;
    rows.forEach(function (row, i) {
      function choose() {
        if (selected === row) return;
        if (selected) selected.setAttribute('aria-pressed', 'false');
        selected = row; row.setAttribute('aria-pressed', 'true'); show(i);
      }
      row.onfocus = row.onclick = choose;
      row.addEventListener('menu-selection', function () { row.focus({ preventScroll: true }); choose(); });
    });
    if (rows.length) {
      var first = rows[Math.max(0, initial)];
      first.focus({ preventScroll: true }); first.scrollIntoView({ block: 'nearest' });
    }
  }
  function changeTable(sh, f) {
    var FX = G.FigFx;
    if (S().fleet.ships.indexOf(sh) < 0) return '<p>계류선 · 현재 함대 미반영<br>함대에 편입하면 효과가 적용됩니다.</p>';
    var before = FX.fleetLines(), after = FX.fleetLines(sh, f), keys = [], left = {}, right = {};
    before.forEach(function (x) { keys.push(x.k); left[x.k] = x.text; });
    after.forEach(function (x) { if (!left[x.k]) keys.push(x.k); right[x.k] = x.text; });
    var diff = keys.filter(function (k) { return left[k] !== right[k]; });
    var html = diff.length ? '<table class="yard-diff"><thead><tr><th>현재</th><th>' + (f ? '장착 후' : '해제 후') + '</th></tr></thead><tbody>' +
      diff.map(function (k) { return '<tr><td>' + U.esc(left[k] || '없음') + '</td><td>' + U.esc(right[k] || '해제') + '</td></tr>'; }).join('') +
      '</tbody></table>' : '<p>함대 효과가 그대로입니다. 같은 효과가 이미 적용 중이거나 상한에 도달했습니다.</p>';
    if (left.holy && right.holy) html += '<p class="good-text">이미 저주 방지 중 · 보호 유지</p>';
    if (f && f.cabin && (sh !== S().fleet.ships[0] || !right.cabin)) html += '<p>기함에서 해당 선실에 사람을 배치해야 힘을 얻습니다.</p>';
    return html;
  }
  Y.figureChoice = function (c, sh, opts) {
    var FX = G.FigFx, current = G.FIGUREHEAD[sh.fig];
    var rows = opts.map(function (o) {
      var mine = o.value.indexOf('my') === 0, off = o.value === '_off', lock = o.value === '_lock';
      var src = G.Img.figureheadSrc(o.f);
      return '<button class="choice yard-row" data-fig="' + o.f.id + '" data-kind="' + (mine ? 'owned' : off ? 'current' : lock ? 'locked' : 'shop') + '">' +
        (src ? '<img class="choice-thumb" alt="" src="' + U.esc(src) + '">' : '') +
        '<span class="yard-label"><b>' + U.esc(o.label) + (o.bind && !off ? ' · 영구 귀속' : '') + '</b> ' +
        '<span class="tag ' + (lock ? 'warn-text' : mine ? 'good-text' : '') + '">' + o.kind + '</span>' +
        (off ? '' : '<strong>' + (mine ? '달기 ' : '') + money(o.cost) + '</strong>') +
        '<span class="yard-effects">' + FX.lines(o.f).map(function (x) { return U.esc(x.text); }).join(' · ') + '</span></span></button>';
    }).join('');
    var w = panel('선수상 · ' + U.esc(sh.name) + '호', 'feather',
      '<div class="yard-bar"><b>장착 중　' + (current ? current.name : '없음') + '</b><span>조선 기술 ' + SH.tech(c) + '등급 · 기술 투자로 제작 품목 확대</span><b>소지금 ' + money(S().player.gold) + '</b></div>' +
      '<div class="yard-split"><div class="yard-list">' + rows + '</div><section class="yard-detail" aria-live="polite"></section></div>' +
      '<div class="yard-bar yard-foot"><span class="yard-total"></span>' + button('back', '돌아간다') + button('fit', '달기', 'green') + '</div>');
    var chosen, pay = w.act('fit', function () { if (chosen && !pay.disabled) w.close(chosen); });
    selectRows(w, 0, function (i) {
      var o = chosen = opts[i], off = o.value === '_off', lock = o.value === '_lock', mine = o.value.indexOf('my') === 0;
      var side = w.find('.yard-detail');
      side.innerHTML = '<h3>' + U.esc(o.f.name) + ' · ' + (off ? '떼어내기' : o.kind) + '</h3>' +
        '<small>함대 합계 · 같은 효과는 가장 큰 값에 나머지의 ' + Math.round(G.BALANCE.figRest * 100) + '%를 더합니다.</small>' +
        changeTable(sh, off ? null : o.f) +
        (current ? '<p>떼어낸 ' + current.name + U.jx(current.name, '은/는') + ' 소지품으로, 칸이 차면 자택 보관함으로 돌려보냅니다.</p>' : '') +
        '<details><summary>조각 이야기</summary>' + U.esc(o.f.desc || '') + '</details>';
      side.scrollTop = 0;
      pay.disabled = lock || S().player.gold < o.cost;
      pay.textContent = off ? '떼어내기' : lock ? o.kind : money(o.cost) + (mine ? '에 달기' : '에 제작해 달기');
      w.find('.yard-total').textContent = lock ? '기술 투자에서 조건을 확인하세요.' : pay.disabled ? '금화 ' + money(o.cost - S().player.gold) + ' 부족' : '남는 돈 ' + money(S().player.gold - o.cost);
    });
    return w.result;
  };

  // 같은 지역의 건조표를 연도만 바꿔 조회한다. 지역마다 다른 도입 시기도 포함한다.
  function catalog(c) {
    var items = [], local = Y.types(c), later = Y.types(c, G.BALANCE.eraEnd.y - 1), projects = Q.projects(c);
    G.SHIP_TYPES.forEach(function (t) {
      if (t.special) {
        if (projects.indexOf(t.id) >= 0) items.push({ group: '특별 건조', t: t, local: true });
        return;
      }
      var here = local.indexOf(t.id) >= 0;
      // 도입 시기가 다른 지역과 ‘이 항구에서 불가’에도 미래 선종을 노출하지 않는다.
      if (!here && (later.indexOf(t.id) >= 0 || t.from > S().date.y)) return;
      items.push({ group: '선박', t: t, local: here });
    });
    G.CANNONS.forEach(function (g) { items.push({ group: '대포', t: g, local: Y.gunAtYard(c, g) }); });
    G.FIGUREHEADS.forEach(function (f) { if (!f.rare && !f.relic) items.push({ group: '선수상', t: f, local: true }); });
    G.BALANCE.rigging.forEach(function (r, i) { items.push({ group: '삭구', t: { name: (i + 1) + '단 ' + r.name, lv: r.lv }, local: true }); });
    return items;
  }
  function forecast(c, items, level) {
    var before = SH.tech(c), max = SH.techAt(c, SH.techRemaining(c)), groups = {}, n = 0, gear = 0;
    function put(title, key, name) {
      var g = groups[title] || (groups[title] = {});
      (g[key] || (g[key] = [])).push(name);
    }
    items.forEach(function (x) {
      var t = x.t, need = t.lv || 1, name = t.name, p = B.projects[t.id];
      if (t.special) {
        put('별도 연구', x.group, name + ' (' + (Q.done(c, t.id) ? '설계 완료' : timing(Q.quote(c, t.id, false))) + ')');
        return;
      }
      if (!x.local || need > max) { put('이 항구에서 불가', x.group, name); return; }
      if (p && p.gear && p.ports.indexOf(c.id) >= 0 && !Q.normal(c, t.id) && !Q.done(c, t.id)) {
        put('별도 연구', x.group, name + ' (' + p.lv + '등급 선행 제작)');
      }
      if (t.from > S().date.y && Q.owned(t.id)) {
        put('보유 중', x.group, name + ' (' + t.from + '년부터 추가 건조)');
        return;
      }
      if (need <= before || Q.gear(c, t.id)) put('지금 가능', x.group, name);
      else if (need <= level) { put('투자 즉시', x.group, name); if (x.group === '선박') n++; else gear++; }
      else put('추가 투자 필요', x.group, name + ' (' + need + '등급)');
    });
    var html = '', next = Q.nextShip(c);
    if (next) {
      var t = Q.item(next), job = Q.active(c);
      var status = job && job.id === next ? '연구 중 · ' + U.fmtDate(job.due) + ' 완료 예정' :
        '기술 ' + t.lv + '등급 · ' + (level < t.lv ? '추가 투자 필요' : before < t.lv ? '투자 후 연구 가능' : '기술 조건 충족');
      html += '<div class="yard-next"><b>다음 선박　' + t.name + '</b><br>' + status +
        '<div class="yard-buttons"><span>통상 건조 ' + t.from + '년</span>' +
        button('next-ship', job && job.id === next ? '진행 상황' : '연구 조건 보기', 'navy') + '</div></div>';
    }
    html += '<h3>투자 즉시　선박 ' + n + '종 · 장비 ' + gear + '종</h3>';
    ['투자 즉시', '별도 연구', '보유 중', '추가 투자 필요', '지금 가능', '이 항구에서 불가'].forEach(function (title, i) {
      var g = groups[title];
      if (!g) return;
      if (i) html += '<details' + (i < 3 ? ' open' : '') + '><summary>' + title + '</summary>';
      Object.keys(g).forEach(function (k) { html += '<div class="yard-line"><b>' + k + '</b><span>' + g[k].join(' · ') + '</span></div>'; });
      if (i) html += '</details>';
    });
    return html;
  }
  function finishes(c, amt) {
    var j = Q.active(c);
    return j && B.projects[j.id] && B.projects[j.id].gear && SH.techAt(c, amt) >= Q.item(j.id).lv ?
      '진행 중인 ' + Q.item(j.id).name + ' 연구도 즉시 끝납니다. 이미 낸 연구비와 재료는 돌아오지 않습니다.' : '';
  }
  Y.payInvestment = async function (c, amt) {
    var s = S(), gold = s.player.gold, prev = SH.techAmt(c), remaining = SH.techRemaining(c), job = Q.active(c);
    if (!Number.isSafeInteger(amt) || amt <= 0 || amt > remaining || amt > gold ||
        (amt % B.step && amt !== remaining && amt !== SH.techNext(c))) return false;
    var level = SH.techAt(c, amt);
    if (!(await UI.confirm(c.name + ' 조선소에 금화 ' + money(amt) + '을 투자하겠습니까? 조선 기술 ' + level + '등급 · 투자 후 소지금 ' + money(gold - amt) + '. ' + finishes(c, amt), '투자한다', '그만둔다'))) return false;
    if (S() !== s || s.loc.mode !== 'city' || s.loc.city !== c.id || c.lair || !R.facilities(c).shipyard ||
        s.player.gold !== gold || SH.techAmt(c) !== prev || Q.active(c) !== job || SH.techAt(c, amt) !== level) return false;
    s.player.gold -= amt;
    SH.techInvest(c, amt);
    G.Fame.add('tr', Math.round(amt / B.famePer));
    var msg = c.name + ' 조선소에 ' + money(amt) + '을 투자했다. 조선 기술 ' + level + '등급.';
    G.State.log(msg);
    UI.toast(msg + (job && !Q.active(c) ? ' ' + Q.item(job.id).name + ' 연구 완료.' : ''), 'coin');
    return true;
  };
  function expand(w, c, target, openStudy) {
    var cap = SH.techRemaining(c), next = SH.techNext(c), base = SH.techBase(c), paid = SH.techAmt(c);
    var steps = SH.techSteps(c), items = catalog(c), amt = next || 0;
    w.find('.yard-main').innerHTML = '<div class="yard-split yard-funding"><section class="yard-detail">' +
      '<h3>' + c.name + ' 조선소 · ' + SH.tech(c) + '등급</h3>누적 투자 ' + money(paid) +
      ((S().yardLegacy || {})[c.id] ? ' · 종전 공사비 유지' : '') +
      steps.slice(1).map(function (n, i) { return '<div class="yard-step"><b>' + (base + i + 1) + '등급</b> 누적 ' + money(n) + '<strong>' + (n <= paid ? '달성' : money(n - paid) + ' 남음') + '</strong></div>'; }).join('') +
      (target && Y.types(c).indexOf(target) >= 0 ? '<p>목표　' + G.SHIP[target].name + ' · ' + G.SHIP[target].lv + '등급</p>' : '') +
      (cap ? '<h3 class="yard-amount"></h3><input type="range" min="1" max="' + Math.ceil(cap / B.step) + '" aria-label="투자 금액 단위">' +
        '<div class="yard-buttons">' + button('next', '다음 등급까지') + button('max', '최고 등급까지') + '</div><small>' + money(B.step) + ' 단위 · 마지막 잔액까지만 받습니다.</small>' :
        '<p>이 도시의 최고 등급입니다. 선박·장비 연구는 계속 이용할 수 있습니다.</p>') +
      '<p class="yard-discount"></p><div class="warn-text"></div></section><section class="yard-detail yard-forecast"></section></div>';
    w.find('.yard-actions').innerHTML = '<span class="yard-total"></span>' + button('back', '돌아간다') + (cap ? button('invest', '투자한다', 'green') : '');
    w.act('back', function () { w.close(); });
    var range = w.find('input'), pay = w.act('invest', async function () {
      pay.disabled = true;
      if (await Y.payInvestment(c, amt)) w.close(); else update(amt);
    });
    function update(n) {
      amt = Math.min(n, cap);
      var level = SH.techAt(c, amt), left = S().player.gold - amt;
      if (range) {
        range.value = Math.ceil(amt / B.step);
        range.setAttribute('aria-valuetext', money(amt));
        w.find('.yard-amount').textContent = '투자 ' + money(amt) + ' → ' + level + '등급';
        pay.disabled = left < 0;
        pay.textContent = money(amt) + ' 투자';
      }
      w.find('.yard-discount').textContent = '신조선 ' + Math.round(B.discount * 100) + '% 할인 · ' +
        (SH.techBonus(c) ? '적용 중' : level > base ? '투자 즉시 적용' : '첫 승급 때부터 적용') + ' (중복 없음)';
      w.find('.yard-funding .warn-text').textContent = finishes(c, amt);
      w.find('.yard-total').textContent = left < 0 ? '금화 ' + money(-left) + ' 부족' : '남는 돈 ' + money(left);
      var list = w.find('.yard-forecast');
      if (list.dataset.level !== String(level)) {
        list.innerHTML = forecast(c, items, level);
        w.act('next-ship', openStudy);
        list.dataset.level = level;
      }
    }
    if (range) {
      range.oninput = function () { update(+range.value * B.step); };
      w.act('next', function () { update(next); });
      w.act('max', function () { update(cap); });
    }
    update(amt);
  }
  function origins(c, key) {
    function dist(x) { return G.Geo.dist(c.lon, c.lat, x.lon, x.lat); }
    return G.CITY_DATA.filter(function (x) {
      return x && x.goods && x.goods.indexOf(key) >= 0 && R.cityExists(x) && R.facilities(x).trade;
    }).sort(function (a, b) { return dist(a) - dist(b); }).slice(0, 3).map(function (x) { return x.name; }).join(' · ');
  }
  function materialTable(c, q) {
    return '<table class="yard-diff"><thead><tr><th>교역품</th><th>선창 / 필요</th><th>가까운 산지</th></tr></thead><tbody>' +
      q.mats.map(function (m) { return '<tr><td>' + m.name + '</td><td class="' + (m.have < m.need ? 'warn-text' : 'good-text') + '">' +
        m.have + ' / ' + m.need + '통</td><td>' + origins(c, m.key) + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function timing(q) {
    if (B.special[q.id]) return city(q.city).name + ' · 기술 ' + q.lv + '등급 · ' + B.special[q.id].start + '년부터';
    var p = B.projects[q.id];
    return (p.gear ? q.lv + '등급 선행 제작 · ' + Q.item(q.id).lv + '등급부터 연구 없이 제작' :
      q.lv + '등급 · ' + p.start + '년 착수 가능 · ' + q.normal.y + '년 통상 건조');
  }
  function withinYear(date) {
    var d = S().date;
    return U.dateNum(date) < U.dateNum({ y: d.y + 1, m: d.m, d: d.d });
  }
  function projectInfo(c, q) {
    var master = city(q.master).name;
    return '<div>' + timing(q) + '</div><div>장인　' + master + ' 조선소 · ' + (q.invited ? '초빙장 보유' : '계획 등록 후 방문하면 무료 초빙') + '</div>' +
      '<p><b>' + (q.letter ? '서신 초빙 포함' : '직접 초빙') + '　' + money(q.fee) + ' · ' + q.days + '일</b><br>가장 이른 완료일　' + U.fmtDate(q.due) + '</p>' +
      (q.wait > 0 && withinYear(q.normal) ? '<p class="warn-text">' + q.wait + '일 기다리면 연구 없이 건조할 수 있습니다.</p>' : '') +
      materialTable(c, q) + '<small>목재는 교역품입니다. 수리용 자재와 의뢰 전용 짐은 쓰지 않습니다.</small>';
  }
  function designPort(id) { return city(B.special[id].ports[0]); }
  function credentials(id) {
    var p = B.special[id], a = Q.progress(id), field = G.Fame.NAME[p.field];
    var achievement = G.Achieve && G.Achieve.get(a.key);
    return p.label + ' ' + U.num(a.count) + '/' + U.num(p.target) + p.unit + ' · ' + field +
      (a.badge ? ' 명성 업적 달성' : ' 명성 ' + U.num(a.fame) + '/' + U.num(a.step)) +
      (achievement ? ' 〈' + achievement.name + '〉' : '') +
      (a.qualified ? ' · 가문 자격 획득' : '');
  }
  function research(w, c, target, special) {
    var next = Q.nextShip(c);
    var ids = special ? Q.specials() : Q.projects(c).filter(function (id) { return id === next || (B.projects[id] && B.projects[id].gear); });
    var home = c, active = Q.active(c), plan = Q.plan(), main = w.find('.yard-main'), foot = w.find('.yard-actions');
    var localPlan = plan && plan.city === c.id && plan.id;
    if (!ids.length) {
      main.innerHTML = '<section class="yard-detail"><h3>지금 이 항구에서 맡길 수 있는 연구가 없습니다.</h3>' +
        '<p>새 선박을 연구할 시기가 되면 조선소 확장에 다음 선박이 표시됩니다.</p></section>';
      foot.innerHTML = button('back', '돌아간다'); w.act('back', function () { w.close(); });
      return;
    }
    main.innerHTML = '<div class="yard-split yard-studies"><div class="yard-list">' +
      ids.map(function (id) {
        var port = special ? designPort(id) : c, q = Q.quote(port, id, false);
        if (special) {
          var wait = Q.specialOrder(id).wait;
          var stage = Q.done(port, id) ? (wait ? wait + '일 남음' : Y.locked(port, id) ? '설계 완료' : '주문 가능') :
            (Q.active(port) || {}).id === id ? '설계 중' : Q.progress(id).qualified ? '자격 획득' : '도전 중';
          return '<button class="choice yard-row" data-project="' + id + '"><span class="yard-label"><b>' +
            Q.item(id).name + '</b><strong>' + stage + '</strong><span class="yard-effects">' + timing(q) + '</span></span></button>';
        }
        var status = Q.done(c, id) ? '연구 완료' : Q.normal(c, id) ? '통상 주문 가능' : active && active.id === id ? '진행 중' : localPlan === id ? '계획 등록' : q.invited ? '초빙장 보유' : money(q.fee);
        return '<button class="choice yard-row" data-project="' + id + '"><span class="yard-label"><b>' + Q.item(id).name + '</b><strong>' + status + '</strong><span class="yard-effects">' + timing(q) + '</span></span></button>';
      }).join('') + (special || next ? '<div class="yard-drawing"></div>' : '') +
      (special ? '' : '<p>이 항구에서 연구를 시작할 수 있는 선박은 한 번에 한 종류입니다. 연구를 마치거나 통상 건조 시기가 되면 다음 후보가 열립니다.</p>') +
      (active ? '<p><b>진행 중　' + Q.item(active.id).name + '</b><br>' + U.fmtDate(active.due) + ' 완료 예정</p>' : '') +
      (plan ? '<p>수첩 계획　' + city(plan.city).name + ' · ' + Q.item(plan.id).name + '</p>' : '') +
      (special ? '<p>도시마다 한 과제씩 맡습니다. 세 분야의 자격과 설계를 모두 물려줄 수 있습니다.</p>' :
      '<details><summary>다른 항구의 장비 연구</summary>' + Object.keys(B.projects).filter(function (id) { return B.projects[id].gear && ids.indexOf(id) < 0; }).map(function (id) {
        return '<p><b>' + Q.item(id).name + '</b><br>' + B.projects[id].ports.map(function (k) { return city(k).name; }).join(' · ') + '</p>';
      }).join('') + '</details>') +
      '</div><section class="yard-detail" aria-live="polite"></section></div>';
    var preferred = special && ids.find(function (id) { return designPort(id).id === c.id; });
    selectRows(w, ids.indexOf(ids.indexOf(target) >= 0 ? target : preferred || localPlan || (active && active.id)), function (i) {
      show(ids[i], false);
    });
    function show(id, letter) {
      var c = special ? designPort(id) : home, remote = c.id !== home.id, job = Q.active(c);
      var q = Q.quote(c, id, letter), name = Q.item(id).name, current = job && job.id === id;
      var side = w.find('.yard-detail'), closed = current || Q.done(c, id) || Q.normal(c, id);
      var lock = special && closed && Y.locked(c, id);
      var drawing = w.find('.yard-drawing');
      if (drawing) {
        drawing.replaceChildren();
        if (G.SHIP[id]) drawing.appendChild(G.Art.shipCard(id, 440, 240));
      }
      side.innerHTML = '<h3>' + name + ' · ' + c.name + ' 조선소</h3>' +
        (special ? '<div class="yard-step"><b>' + credentials(id) + '</b><br>' + Q.item(id).feat + ' · 기본 배값 ' + money(Q.item(id).price) + '</div>' : '') +
        (closed ? '<p>' + timing(q) + '</p><b>' + (current ? U.fmtDate(job.due) + ' 완료 예정 · 착수 후에는 취소할 수 없습니다.' :
          Q.normal(c, id) ? '통상 주문이 가능합니다. 추가 연구비가 들지 않습니다.' : lock || '설계 완료 · ' + c.name + ' 조선소의 구입 메뉴에서 주문하세요.') + '</b>' :
          (!q.invited ? '<div class="yard-buttons">' + button('visit', '직접 초빙', letter ? '' : 'navy') +
            button('letter', '서신 초빙 (+' + Math.round(B.letterExtra * 100) + '% · +' + B.letterDays + '일)', letter ? 'navy' : '') + '</div>' : '') +
          (q.why.length ? '<div class="warn-text">' + q.why.join(' · ') + '</div>' : '') + projectInfo(c, q)) +
        (special ? '<p>같은 선종은 마지막 건조일부터 ' + B.specialIntervalDays + '일 뒤에 다시 주문할 수 있습니다. 가문이 보유한 같은 선종 한 척마다 선체값이 ' +
          Math.round(B.specialExtraPerShip * 100) + '%씩 오릅니다. 설계비와 재료는 처음에만 듭니다.</p>' :
        '<p>연구로 얻는 설계는 이곳에서만 씁니다. 배값과 장비값은 별도입니다.' +
        (q.normal && q.wait > 0 ? ' 통상 건조 전에는 가문 전체에서 한 척만 보유할 수 있습니다.' : '') + '</p>');
      if (special && closed) {
        var launch = (S().yardResearch.launched || {})[id];
        if (!current) side.innerHTML += '<p><b>' + Y.specialPriceNote(id) + '</b></p>';
        if (launch) side.innerHTML += '<div class="yard-step"><b>첫 진수 · ' + U.esc(launch.name) + '호</b>　' +
          city(launch.city).name + ' · ' + U.fmtDate(launch.date) + '</div>';
        side.innerHTML += '<p>' + Q.item(id).desc + '</p>';
      }
      side.scrollTop = 0;
      foot.innerHTML = '<span class="yard-total">' + (remote ? c.name + ' 조선소에서만 의뢰 가능' : closed ? name : (special ? '설계비 ' : '연구비 ') + money(q.fee)) + '</span>' + button('back', '돌아간다') +
        (closed || remote ? '' : button('plan', localPlan === id ? '계획 해제' : plan ? '계획 변경 · 무료' : '수첩에 등록 · 무료') + button('start', special ? '설계 착수' : '연구 착수', 'green'));
      w.act('back', function () { w.close(); });
      w.act('visit', function () { show(id, false); });
      w.act('letter', function () { show(id, true); });
      w.act('plan', function () {
        if (localPlan === id) Q.clearPlan(); else if (!Q.setPlan(c, id)) return;
        UI.toast(localPlan === id ? '계획을 해제했습니다.' : '수첩 → 계약·의뢰에 ' + name + ' 연구 계획을 등록했습니다.', 'hammer');
        research(w, home, id, special);
      });
      var start = w.act('start', async function () {
        var items = q.mats.map(function (m) { return m.name + ' ' + m.need + '통'; }).join(' · ');
        var msg = c.name + '에서 ' + name + ' 연구를 시작할까요? ' + (letter ? '서신으로 장인을 초빙합니다.' : '초빙장을 사용합니다.') +
          '<br>' + money(q.fee) + '과 ' + items + '을 지금 냅니다. ' + U.fmtDate(q.due) + ' 완료 예정입니다.<br>착수 후에는 취소할 수 없습니다. 배값과 장비값은 별도입니다.';
        start.disabled = true;
        if (await UI.confirm(msg, '연구를 시작한다', '돌아간다')) {
          if (Q.start(q)) { w.close(); UI.toast(name + ' 연구 시작 · ' + U.fmtDate(q.due) + ' 완료 예정', 'hammer'); return; }
          UI.toast('착수 조건이 달라졌습니다. 다시 확인하세요.', 'hammer');
        }
        show(id, letter);
      });
      if (start) start.disabled = !!q.why.length;
    }
  }
  Y.invest = function (c, target) {
    if (c.lair || !R.facilities(c).shipyard) return;
    var specials = Q.specials(), tabs = ['fund', 'study'];
    if (specials.length) tabs.push('special');
    var w = panel('기술 투자 · ' + c.name, 'hammer',
      '<div class="yard-bar"><div class="yard-buttons">' + button('fund', '조선소 확장') + button('study', '선박·장비 연구') + (specials.length ? button('special', '특별 건조') : '') +
      '</div><b>기술 ' + SH.tech(c) + '등급　소지금 ' + money(S().player.gold) + '</b></div><div class="yard-main"></div><div class="yard-bar yard-foot yard-actions"></div>');
    function tab(key) {
      tabs.forEach(function (k) { w.find('[data-action="' + k + '"]').classList.toggle('navy', key === k); });
      if (key === 'fund') expand(w, c, target, function () {
        target = Q.nextShip(c);
        tab('study');
      });
      else research(w, c, target, key === 'special');
    }
    tabs.forEach(function (k) { w.act(k, function () { tab(k); }); });
    tab(specials.indexOf(target) >= 0 ? 'special' : B.projects[target] && Q.projects(c).indexOf(target) >= 0 &&
      !Q.done(c, target) && !Q.normal(c, target) ? 'study' : 'fund');
    return w.result;
  };

  // 수첩에서 연구항과 장인의 항구를 고른다. 자동항해는 기존에 익힌 항로만 쓴다.
  Y.researchNotes = function (el, win) {
    var s = S(), b = s.yardResearch || {}, html = '';
    function route(id, label) {
      var c = city(id);
      if (!R.cityExists(c) || s.known.indexOf(id) < 0) return '<small> · ' + c.name + ' 위치 미확인</small>';
      if (s.loc.mode === 'sea') return button('route-' + id, label);
      if (s.loc.mode !== 'city' || s.loc.city === id) return '';
      if (!G.Routes || G.Routes.reachable(s.loc.city).indexOf(id) < 0) return '<small> · ' + c.name + '까지 아직 익히지 않은 항로</small>';
      return button('route-' + id, s.yardDestination === id ? c.name + ' 목적지 표시 해제' : label);
    }
    var p = Q.plan();
    if (p) {
      var c = city(p.city), q = Q.quote(c, p.id, false);
      html += '<h4>계획 · ' + c.name + '의 ' + Q.item(p.id).name + ' 연구</h4>현재 기술 ' + SH.tech(c) + '등급 · 소지금 ' + money(s.player.gold) +
        (Q.normal(c, p.id) ? '<p>이제 연구 없이 주문할 수 있습니다.</p>' : projectInfo(c, q) + '<br>' +
          (q.invited ? '' : route(q.master, city(q.master).name + ' 장인에게 항로 설정'))) +
        route(c.id, c.name + ' 연구항으로 항로 설정') + button('cancel-plan', '계획 해제');
    }
    Object.keys(b.jobs || {}).forEach(function (k) {
      var j = b.jobs[k];
      html += '<p><b>연구 중 · ' + city(k).name + '　' + Q.item(j.id).name + '</b>　' + U.fmtDate(j.due) + ' 완료 예정 (' +
        Math.max(0, U.dayIndex(j.due) - U.dayIndex(s.date)) + '일 남음)</p>';
    });
    Object.keys(b.done || {}).forEach(function (k) {
      html += '<p><b>완료 · ' + city(k).name + '</b>　' + b.done[k].map(function (id) { return Q.item(id).name; }).join(' · ') +
        '　' + route(+k, '건조항으로 항로 설정') + '</p>';
    });
    var specials = Q.specials();
    if (specials.length) html += '<h4>특별 건조 · 가문 실적</h4>' + specials.map(function (id) {
      var p = B.special[id], port = designPort(id), stage = Q.done(port, id) ? (Y.locked(port, id) || '주문 가능') + ' · ' + Y.specialPriceNote(id) :
        (Q.active(port) || {}).id === id ? '설계 중' : p.start + '년부터';
      return '<div><b>' + Q.item(id).name + '</b>　' + credentials(id) + ' · ' + port.name + ' ' + stage + '</div>';
    }).join('');
    var available = [];
    Object.keys(B.projects).forEach(function (id) {
      var ports = B.projects[id].ports.filter(function (k) {
        var port = city(k);
        if (!B.projects[id].gear && (s.loc.mode !== 'city' || s.loc.city !== k || Q.nextShip(port) !== id)) return false;
        var q = Q.quote(port, id, false);
        return q && !Q.normal(port, id) && !Q.done(port, id) && !Q.active(port) && s.date.y >= (B.projects[id].start || 0) &&
          SH.tech(port) >= q.lv && (!q.normal || U.dateNum(q.due) < U.dateNum(q.normal)) && U.dateNum(q.due) < U.dateNum(G.BALANCE.eraEnd);
      });
      if (ports.length) available.push(Q.item(id).name + ' (' + ports.map(function (k) { return city(k).name; }).join('·') + ')');
    });
    if (available.length) html += '<small>지금 연도와 기술에 맞는 일반 연구　' + available.join(' · ') + '</small>';
    if (!html) return;
    var section = U.el('section', 'yard-notes', '<h3>조선소 연구</h3>' + html + '<div class="sep"></div>');
    el.prepend(section);
    section.onclick = function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var a = btn.dataset.action;
      if (a === 'cancel-plan') { Q.clearPlan(); section.remove(); Y.researchNotes(el, win); return; }
      var id = +a.slice(6);
      if (s.loc.mode === 'sea' && G.Game.sceneName === 'sea') { win.close(); G.Scenes.sea.goCity(id); }
      else if (s.loc.mode === 'city') {
        if (s.yardDestination === id) {
          delete s.yardDestination;
          section.remove(); Y.researchNotes(el, win); return;
        }
        s.yardDestination = id;
        UI.toast('출항 → 자동항해 목록 맨 위에 ' + city(id).name + '을 표시했습니다.', 'anchor');
        section.remove(); Y.researchNotes(el, win);
      }
    };
  };
})(window.G = window.G || {});
