/* 개척 도시 (G.Colony) — 자료·대사·조정값: js/data/colony.js · 건물(감찰관 저택·총독부): js/city/colonyhall.js
   ■ 언제: 제독마다 통합 명성이 G.BALANCE.colony.fame[n]에 이르면 남은 후보지에서 한 곳씩 고른다 (소식 · 왕궁 메뉴 「새 도시 개척」).
   ■ 흐름 (도시마다 state.colony.list[i].stage)
     부름 → 제 나라의 왕궁이나 시 참사회에서 전용 후보지를 고른다 → stage 0 「○○ 개척지」(항구만)
     0 → 개척지에 도착하면 제독이 이름을 지어 도시를 세운다 → 1 항구·술집·교역소·여관(+성문)
     1·2·3 → 개척민이 곡물(밀)이나 목재를 청한다 — 항구 메뉴 「개척 물자를 넘긴다」 → 2 시장·교회 / 3 조합·감찰관 저택 / 4 총독부
     4 → 총독부에서 총독에 오른다(칭호 「○○ 총독」) · 아내와 아이들을 총독 관저로 모실 수 있다(state.player.seat = 그 도시)
   ■ 개척 도시는 자료(G.CITY_DATA)에 없는 도시라, 일지를 열 때·새로 시작할 때 G.Colony.apply()가 1000번부터 끼워 넣는다 (옛 저장·자료와 번호가 겹치지 않게).
   ■ 저장: state.colony = { list: [{ id, key, generation, nat, owner, name, stage, founded, need: {good, qty}, nextDay, gov, rewarded, built: [] }], call: { sp, day, heard, n, generation } }
     없으면 아직 일어나지 않은 것 (옛 저장 그대로 열린다). state.player.seat — 가족이 사는 도시 (없으면 고향 player.home). */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var CO = {};
  G.Colony = CO;
  var L = G.COLONY_LINES, STAGES = G.COLONY_STAGES, BN = G.COLONY_BUILD_NAMES;
  function S() { return G.Game && G.Game.state; }
  function K() { return (G.BALANCE && G.BALANCE.colony) || {}; }
  function SP() { return G.Sponsor; }

  // ================================================================ 자료
  CO.sites = function () { return G.COLONY_SITES || []; };
  CO.site = function (key) { return CO.sites().filter(function (x) { return x.key === key; })[0] || null; };
  function generation() { return S().player.generation || 1; }
  CO.st = function () {
    var s = S(), cl = s && s.colony;
    // 아직 터를 고르지 않은 선대의 부름은 새 제독의 명성으로 다시 판정한다.
    if (cl && cl.call && (cl.call.generation || 1) !== generation()) cl.call = null;
    return cl || null;
  };
  function ensure() { var s = S(); if (!s.colony) s.colony = { list: [], call: null }; return s.colony; }
  CO.list = function () { var c = CO.st(); return c ? c.list : []; };
  function chosenCount() {
    var gen = generation(), since = S().player.since;
    return CO.list().filter(function (e) {
      if (e.generation != null) return e.generation === gen;
      // 옛 일지는 터를 고른 해와 취임한 해만 비교할 수 있다. 같은 해라 구분이 안 되면 선대 몫으로 둔다.
      return gen === 1 || (since != null && Math.floor(e.chosen / 10000) > since);
    }).length;
  }
  CO.get = function (id) { var l = CO.list(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; };
  CO.of = function (c) { return c && c.colony != null ? CO.get(c.colony) : null; };
  CO.isColony = function (c) { return !!(c && c.colony != null); };
  /** 국적이 기록되기 전의 일지만 고향 말로 이베리아 두 나라를 가린다. */
  function natCode() { var p = S().player; return G.NATIONS[p.nation] ? p.nation : (G.CITY_DATA[p.home] && G.CITY_DATA[p.home].lang === 1 ? 'PT' : 'ES'); }
  CO.natCode = natCode;
  function natName() { return G.NATIONS[S().player.nation] ? R.myOwnerName() : G.NATIONS[natCode()].owner[0][1]; }
  CO.natName = natName;
  /** 군주 이름 (자료의 덧붙임 「(…와 공동 국왕, …)」은 뺀다) */
  function kingName(sp) { return String(SP().holderName(sp) || '').replace(/\s*\([^)]*\)/g, '').trim(); }
  function seatName(sp) { return G.CITY_DATA[sp.city].name + ' ' + (sp.place || '왕궁'); }
  function fill(t, extra) {
    var s = S(), cl = CO.st(), sp = cl && cl.call && G.SPONSOR[cl.call.sp], o = { name: s.player.name, king: sp ? kingName(sp) + ' ' + SP().honor(sp) : '국왕 전하', city: sp ? G.CITY_DATA[sp.city].name : '' };
    for (var k in extra || {}) o[k] = extra[k];
    // {key~을/를}: 그 값에 맞는 조사만 (「{colony}」{colony~을/를} → 「새 리스본」을) — 「」 뒤 조사가 받침과 어긋나던 것 (QA 2026-10-23)
    return String(t).replace(/\{(\w+)(?:~([^}]+))?\}/g, function (m, a, pair) { return o[a] == null ? m : pair ? U.jx(String(o[a]), pair) : o[a]; });
  }
  CO.fill = fill;
  async function say(lines, who, extra) { lines = [].concat(lines); for (var i = 0; i < lines.length; i++) await UI.say(fill(lines[i], extra), who); }
  CO.say = say;
  function presentSponsor(ids) {
    for (var i = 0; i < ids.length; i++) { var sp = G.SPONSOR[ids[i]]; if (sp && SP().present(sp)) return sp; }
    return null;
  }
  function commissioner() { return presentSponsor(G.COURT.realms[natCode()].sponsors); }
  /** 왕실 혼담의 군주는 계속 고향을 다스리는 왕실에서 찾는다. 시 참사회는 개척만 맡긴다. */
  CO.crown = function () {
    var nat = natCode(), home = G.CITY_DATA[S().player.home], seat = home && G.Dominion.SEAT[R.cityOwner(home)];
    var realm = G.COURT.realms[nat];
    return presentSponsor([seat].concat(realm.civic ? G.COURT.realms.ES.sponsors : realm.sponsors));
  };
  function goodName(id) { return (G.GOOD[id] && G.GOOD[id].name) || id; }
  function kindsOf(stage) { return (STAGES[stage] && STAGES[stage].builds) || []; }
  CO.kindsOf = kindsOf;
  function buildName(k, c) { return k === 'church' ? R.churchName(c, 'localchurch') : BN[k] || k; }
  function listName(kinds, c) { return kinds.map(function (k) { return buildName(k, c); }).join(' · '); }
  CO.listName = listName;

  // ================================================================ 도시 자료에 끼워 넣기
  var injected = [];
  /** 이 게임(state)의 개척 도시를 G.CITY_DATA에 넣는다 — 지난 게임의 것은 걷어 낸다. 새 게임·일지 열기 때 부른다 */
  CO.apply = function () {
    injected.forEach(function (id) { if (G.CITY_DATA[id] && G.CITY_DATA[id].colony != null) delete G.CITY_DATA[id]; });
    injected = [];
    var s = S(); if (!s) return;
    CO.list().forEach(function (e) { G.CITY_DATA[e.id] = cityOf(e); injected.push(e.id); });
    replant();   // 개척 도시가 바뀌었으니 산지·식물 특산물을 다시 맞춘다 (QA 2026-10-23)
    if (s.player && s.player.seat != null && !G.CITY_DATA[s.player.seat]) delete s.player.seat;   // 사라진 도시에 가족을 두지 않는다
  };
  function cityOf(e) {
    var site = CO.site(e.key) || {}, c = G.CITY_DATA[e.id] && G.CITY_DATA[e.id].colony === e.id ? G.CITY_DATA[e.id] : { id: e.id };
    c.name = e.name || ((site.place || '새') + ' 개척지');
    c.lat = site.lat; c.lon = site.lon; c.dock = site.dock;
    var nation = G.NATIONS[e.nat] || G.NATIONS.ES;
    c.port = 1; c.region = site.area; c.lang = nation.lang; c.rel = nation.faith;
    c.size = e.stage >= 3 ? 2 : 1; c.style = 'co'; c.nation = e.owner || nation.owner[0][1];
    c.founded = 0; c.flags = ''; c.colony = e.id; c.bgRef = site.ref;
    c.colonyNation = G.COLONY_ART[e.nat] ? e.nat : (site.nat || 'ES');
    c.bgKey = 'backgrounds/colonies/' + (e.stage >= 3 ? 'town_' + c.colonyNation :
      e.stage >= 1 ? 'shore_' + (site.shore || 'green') : 'shore_pioneer');
    c.goods = e.stage >= 1 ? (site.goods || []).filter(function (g) { return G.GOOD && G.GOOD[g]; }) : [];
    return c;
  }
  // 물자를 넘겨 단계가 오르면 cityOf가 c.goods를 덮어써 심은 식물 특산물이 교역소에서 사라지던 것 — 다시 맞추고, 산지 캐시도 비운다 (QA 2026-10-23)
  function replant() { if (R.resetOrigins) R.resetOrigins(); if (G.PlantTrade && G.PlantTrade.sync && S()) G.PlantTrade.sync(); }
  CO.sync = function (e) { var c = cityOf(e); G.CITY_DATA[e.id] = c; if (injected.indexOf(e.id) < 0) injected.push(e.id); replant(); return c; };

  /** 개척 도시의 시설 (rules.js R.facilities) */
  CO.facilities = function (c) {
    var e = CO.of(c), st = e ? e.stage : 0;
    return { harbor: true, trade: st >= 1, tavern: st >= 1, inn: st >= 1, gate: st >= 1, church: st >= 2, market: st >= 2, shipyard: false, palace: false, library: false, guild: st >= 3, mansion: [], inspector: st >= 3, govhall: st >= 4 };
  };
  /** 개척 도시의 거리·메뉴의 건물 (city.js C.buildings) */
  CO.buildings = function (c) {
    var e = CO.of(c), st = e ? e.stage : 0, s = S(), out = [{ kind: 'harbor', name: '항구', icon: 'anchor' }];
    if (st >= 1) out.push({ kind: 'trade', name: '교역소', icon: 'scales' }, { kind: 'tavern', name: '술집', icon: 'mug' }, { kind: 'restaurant', name: '식당', icon: 'bread' }, { kind: 'inn', name: '여관', icon: 'bed' });
    if (st >= 2) out.push({ kind: 'market', name: '시장', icon: 'sack' }, { kind: 'church', name: buildName('church', c), icon: c.rel === 'I' ? 'mosque' : c.rel === 'K' ? 'temple' : 'church' });
    if (st >= 3) out.push({ kind: 'guild', name: '조합', icon: 'seal' }, { kind: 'inspector', name: '감찰관 저택', icon: 'mansion' });
    if (st >= 4) out.push({ kind: 'govhall', name: '총독부', icon: 'crown' });
    if (st >= 1) out.push({ kind: 'gate', name: '성문', icon: 'gate' });
    if (st >= 4 && s.player.seat === c.id) out.push({ kind: 'home', name: '총독 관저', icon: 'house' });
    return out;
  };
  /** 가족이 사는 도시 (총독 관저로 모셨으면 그 개척 도시, 아니면 고향) */
  CO.seat = function () { var s = S(), p = s && s.player; if (!p) return null; var c = p.seat != null && G.CITY_DATA[p.seat]; return c && c.colony != null ? p.seat : p.home; };

  // ================================================================ 날마다: 부름 · 개척민의 청
  CO.daily = function () {
    var s = S(), out = [], b = K(); if (!s || !s.player) return out;
    if (G.Tutorial && G.Tutorial.active && G.Tutorial.active()) return out;
    if (G.Story && G.Story.active && G.Story.active()) return out;   // 이야기 모드는 아버지를 찾는 이야기 — 개척은 하지 않는다
    var cl = CO.st(), n = chosenCount(), th = b.fame;
    if ((!cl || !cl.call) && n < th.length && (s.player.fame || 0) >= th[n] && CO.candidates().length) {
      var sp = commissioner();
      if (sp) {
        cl = ensure(); cl.call = { sp: sp.id, day: s.day, n: n, generation: generation() };
        var msg = sp.bld === 'mansion' ? fill(L.councilNews, { seat: seatName(sp) }) : fill(n ? L.newsAgain : L.news);
        out.push({ icon: 'crown', text: msg, history: true, historyType: 'player' });
        G.State.log(msg);
      }
    }
    CO.list().forEach(function (e) {
      if (e.stage >= 1 && e.stage <= 3 && !e.need && e.nextDay != null && s.day >= e.nextDay) {
        e.need = newNeed(e); e.nextDay = null;
        out.push({ icon: 'seal', text: fill(L.askNews, { colony: e.name, good: goodName(e.need.good), qty: e.need.qty }), history: true, historyType: 'player' });
      }
    });
    // 부름을 내린 군주가 바뀌면 지금 계신 분이 이어 받는다
    if (cl && cl.call && !SP().present(G.SPONSOR[cl.call.sp])) { var sp2 = commissioner(); if (sp2) cl.call.sp = sp2.id; }
    return out;
  };
  function used(key) { return CO.list().some(function (e) { return e.key === key; }); }
  CO.candidates = function () { var nat = natCode(); return CO.sites().filter(function (x) { return x.nat === nat && !used(x.key); }); };
  function newNeed(e) {
    var b = K(), gs = b.goods || ['wheat', 'timber'], step = e.stage - 1;   // stage 1 → 물자 ①
    var good = gs[(U.strHash(e.key + e.stage) >>> 0) % gs.length];
    if (e.lastGood && gs.length > 1 && good === e.lastGood && U.chance(0.6)) good = gs[(gs.indexOf(good) + 1) % gs.length];   // 같은 것만 잇달아 청하지 않게
    return { good: good, qty: (b.qty || [40, 70, 100])[Math.max(0, Math.min(2, step))] };
  }

  // ================================================================ 왕궁
  function courtLines(sp) {
    return sp.id === 'kr_king' ? (SP().voiceKey(sp) === 'eastQueen' ? L.krQueen : L.kr) : L;
  }
  // 취임과 별개로 총독부가 선 도시마다 한 번. 옛 일지의 완공 도시도 함께 치하한다.
  function awaitingReward(e) { return e.stage >= 4 && !e.rewarded; }
  CO.rewardSponsor = function () { return CO.list().some(awaitingReward) ? commissioner() : null; };
  async function reward(sp, towns) {
    var item = G.ITEM[K().rewardItem], names = towns.map(function (e) { return '「' + e.name + '」'; }).join(', ');
    var kept = R.addItem(item.id, { qty: towns.length });
    if (!kept) R.storage().push({ id: item.id, qty: towns.length });
    towns.forEach(function (e) { e.rewarded = U.dateNum(S().date); });
    var prize = item.name + ' ' + towns.length + '개';
    G.State.log(names + ' 개척 포상으로 ' + kingName(sp) + '에게서 ' + prize + '를 받았다.' + (kept ? '' : ' 자택 보관함에 맡겼다.'));
    await say(sp.bld === 'mansion' ? L.councilPraise : courtLines(sp).praise, SP().speaker(sp), { towns: names, item: item.name });
    UI.toast('개척 포상 · ' + prize + (kept ? '' : ' (자택 보관함)'), { src: G.Img.itemSrc(item), icon: 'crown' }, 5500);
  }
  CO.palaceItems = function (sp) {
    var cl = CO.st(); if (!cl || !cl.call || !sp || sp.id !== cl.call.sp) return [];
    return [{ label: '새 도시 개척', icon: 'flag', sub: '부르심', onClick: function () { return CO.audience(sp); } }];
  };
  CO.onEnter = async function (sp) {
    var cl = CO.st(); if (!cl || !sp) return false;
    var home = CO.rewardSponsor();
    if (home && sp.id === home.id) await reward(sp, cl.list.filter(awaitingReward));
    if (!cl.call || sp.id !== cl.call.sp || cl.call.heard) return false;
    await CO.audience(sp); return true;
  };
  CO.audience = async function (sp) {
    var cl = CO.st(), s = S(); if (!cl || !cl.call) return;
    var who = SP().speaker(sp);
    var lines = courtLines(sp);
    if (!cl.call.heard) { cl.call.heard = 1; await say(sp.bld === 'mansion' ? L.councilPlea : cl.call.n ? lines.again : lines.plea, who); }
    var v = await UI.ask(fill(lines.ask), [{ label: '세울 곳을 고른다', value: 'pick' }, { label: '조금 더 생각해 본다', value: 'later' }], who);
    if (v !== 'pick') { await say(lines.later, who); return; }
    var key = await CO.chooseSite();
    if (!key) { await say(lines.later, who); return; }
    var site = CO.site(key), e = CO.plant(key);
    if (!e) return;
    await say(lines.chosen, who, { place: site.place, grant: U.num(K().grant || 0) });
    UI.toast('해도에 「' + G.CITY_DATA[e.id].name + '」 — ' + site.name + '. 그곳에 입항하면 도시를 세운다.', 'flag', 7000);
  };
  /** 개척지를 정한다: 도시 자료에 「○○ 개척지」(항구만)를 넣고 해도에 올린다 */
  CO.plant = function (key) {
    var s = S(), site = CO.site(key), b = K();
    if (!site || site.nat !== natCode() || used(key) || chosenCount() >= b.fame.length) return null;
    var cl = ensure();
    var id = (b.idBase || 1000) + cl.list.length;
    while (G.CITY_DATA[id]) id++;
    var e = { id: id, key: key, generation: generation(), nat: natCode(), owner: natName(), name: '', stage: 0, chosen: U.dateNum(s.date), built: [] };
    cl.list.push(e); cl.call = null;
    var c = CO.sync(e);
    if (s.known.indexOf(id) < 0) s.known.push(id);
    if (G.State.revealChart) G.State.revealChart(site.lon, site.lat, 4);
    s.player.gold += b.grant || 0;
    G.State.log('새 도시를 세울 곳으로 「' + site.name + '」' + U.jx(site.name, '을/를') + ' 받았다 (개척 자금 ' + U.num(b.grant || 0) + '닢).');
    if (G.Game.refreshHud) G.Game.refreshHud();
    return e;
  };

  /** 세울 곳 고르기 — 해도 위의 후보와 목록. 고른 key (그만두면 null) */
  CO.chooseSite = function () {
    var sites = CO.candidates();
    if (!sites.length || chosenCount() >= K().fame.length) return Promise.resolve(null);
    sites.forEach(function (x) { x._why = CO.reach(x); });
    var lon0 = Math.min.apply(null, sites.map(function (x) { return x.lon; })) - 14, lon1 = Math.max.apply(null, sites.map(function (x) { return x.lon; })) + 14;
    var lat0 = Math.min.apply(null, sites.map(function (x) { return x.lat; })) - 12, lat1 = Math.max.apply(null, sites.map(function (x) { return x.lat; })) + 12;
    // 지도는 가로:세로 = 1.6:1 로 맞춘다 (경도·위도 1:1)
    var W = 680, H = 470, spanX = lon1 - lon0, spanY = lat1 - lat0;
    if (spanX / spanY > W / H) { var cy = (lat0 + lat1) / 2, hy = spanX * H / W / 2; lat0 = cy - hy; lat1 = cy + hy; } else { var cx = (lon0 + lon1) / 2, hx = spanY * W / H / 2; lon0 = cx - hx; lon1 = cx + hx; }
    lat0 = Math.max(-90, lat0); lat1 = Math.min(90, lat1);
    var pick = (sites.filter(function (x) { return !x._why; })[0] || {}).key || null;
    var html = '<div class="col-pick"><div class="cp-map"></div><div class="cp-side"><div class="cp-list"></div><div class="cp-desc"></div></div></div>';
    var win = UI.window({ title: '새 도시를 세울 곳 — ' + natName() + '의 바다', icon: 'flag', width: 1240, html: html,
      buttons: [{ label: '그만둔다', value: null }, { label: '이곳에 세운다', value: 'ok', cls: 'navy', id: 'go', onClick: function () { if (!pick) return false; } }] });
    var mapEl = win.content.querySelector('.cp-map'), listEl = win.content.querySelector('.cp-list'), descEl = win.content.querySelector('.cp-desc');
    var base = G.Info.chartCanvas(W, H, { lon0: lon0, lon1: lon1, lat0: lat0, lat1: lat1, noMarks: true, noTarget: true, reveal: true });
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'cp-cv'; mapEl.appendChild(cv);
    function px(lon, lat) { return [(lon - lon0) / (lon1 - lon0) * W, (lat1 - lat) / (lat1 - lat0) * H]; }
    function draw() {
      var ctx = cv.getContext('2d'); ctx.drawImage(base, 0, 0);
      var fam = getComputedStyle(document.body).fontFamily, placed = [];
      // 이름표가 서로 겹치지 않게: 오른쪽 아래 → 오른쪽 위 → 왼쪽 아래 → 왼쪽 위 → 더 아래
      function spot(x, p, on) {
        ctx.font = (on ? '700 ' : '600 ') + '15px ' + fam;
        var tw = ctx.measureText(x.place).width, th = 16, cand = [[8, 16], [18, -24], [-tw - 8, 16], [-tw - 8, -26], [8, 34], [-tw / 2, 34]];
        for (var i = 0; i < cand.length; i++) {
          var r = [p[0] + cand[i][0], p[1] + cand[i][1] - th + 3, tw, th];
          if (r[0] < 2 || r[0] + tw > W - 2 || r[1] < 2 || r[1] + th > H - 2) continue;
          if (!placed.some(function (q) { return r[0] < q[0] + q[2] + 4 && q[0] < r[0] + r[2] + 4 && r[1] < q[1] + q[3] + 2 && q[1] < r[1] + r[3] + 2; })) { placed.push(r); return cand[i]; }
        }
        return cand[0];
      }
      var order = sites.slice().sort(function (a, b) { return (b.key === pick) - (a.key === pick); });   // 고른 곳의 이름표가 먼저 자리를 잡는다
      // 깃발 영역도 이름표가 덮지 않게 미리 잡아 둔다
      sites.forEach(function (x) { var p = px(x.lon, x.lat); placed.push([p[0] - 2, p[1] - 23, 18, 26]); });
      var off = {}; order.forEach(function (x) { off[x.key] = spot(x, px(x.lon, x.lat), x.key === pick); });
      sites.forEach(function (x) {
        var p = px(x.lon, x.lat), on = x.key === pick, ok = !x._why;
        ctx.save();
        if (on) { ctx.fillStyle = 'rgba(217,180,95,.28)'; ctx.beginPath(); ctx.arc(p[0], p[1], 26, 0, 7); ctx.fill(); }
        // 깃발
        ctx.strokeStyle = ok ? '#3a2410' : 'rgba(58,36,16,.45)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 22); ctx.stroke();
        ctx.fillStyle = ok ? (on ? '#b01e1e' : '#8a2a1e') : 'rgba(120,100,80,.55)';
        ctx.beginPath(); ctx.moveTo(p[0], p[1] - 22); ctx.lineTo(p[0] + 15, p[1] - 17); ctx.lineTo(p[0], p[1] - 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = ok ? '#2a1f16' : 'rgba(60,45,30,.55)'; ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 7); ctx.fill();
        ctx.font = (on ? '700 ' : '600 ') + '15px ' + fam; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(242,231,204,.9)';
        var o2 = off[x.key];
        ctx.strokeText(x.place, p[0] + o2[0], p[1] + o2[1]); ctx.fillStyle = ok ? '#2a1f16' : 'rgba(60,45,30,.6)'; ctx.fillText(x.place, p[0] + o2[0], p[1] + o2[1]);
        ctx.restore();
      });
    }
    function render() {
      listEl.innerHTML = '';
      sites.forEach(function (x) {
        var d = U.el('div', 'choice cp-item' + (x.key === pick ? ' on' : '') + (x._why ? ' dis' : ''), G.icon('flag') + '<span>' + U.esc(x.name) + '</span>' + (x._why ? '<span class="r">' + U.esc(x._why) + '</span>' : ''));
        d.onclick = function () { if (x._why) { UI.toast(x.name + ' — ' + x._why, 'map', 3500); } pick = x._why ? pick : x.key; render(); };
        listEl.appendChild(d);
      });
      var cur = CO.site(pick);
      descEl.innerHTML = cur ? '<b>' + U.esc(cur.place) + '</b> — ' + U.esc(cur.desc) + '<div class="muted" style="margin-top:6px">교역품: ' + cur.goods.filter(function (g) { return G.GOOD[g]; }).map(goodName).join(' · ') + '</div>'
        : '<span class="muted">아직 우리 나라 배가 닿지 않은 바다뿐입니다. 그 바다의 도시에 먼저 들러 보십시오.</span>';
      if (win.go) win.go.classList.toggle('disabled', !pick);
      draw();
    }
    cv.onclick = function (ev) {
      var r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, y = (ev.clientY - r.top) / r.height * H, best = null, bd = 30 * 30;
      sites.forEach(function (st) { var p = px(st.lon, st.lat), d = (p[0] - x) * (p[0] - x) + (p[1] - 12 - y) * (p[1] - 12 - y); if (d < bd) { bd = d; best = st; } });
      if (best) { if (best._why) UI.toast(best.name + ' — ' + best._why, 'map', 3500); else { pick = best.key; render(); } }
    };
    render();
    return win.result.then(function (v) { return v === 'ok' ? pick : null; });
  };
  /** 그 개척지를 고를 수 없는 까닭 (고를 수 있으면 '') — 우리 나라 도시가 가까이 있거나, 제독이 근처 도시에 들러 보았어야 한다 */
  CO.reach = function (x) {
    var s = S(), b = K(), visited = s.visited || {}, nearNat = false, seen = false;
    G.CITY_DATA.forEach(function (c) {
      if (!c || c.colony != null || !R.cityExists(c)) return;
      var d = G.Geo.dist(x.lon, x.lat, c.lon, c.lat);
      if (d <= (b.near || 15) && R.isHomeNation(c)) nearNat = true;
      if (d <= (b.seen || 12) && visited[c.id]) seen = true;
    });
    return nearNat || seen ? '' : '아직 닿지 않은 바다';
  };

  // ================================================================ 도시를 세운다 (개척지에 도착)
  CO.arrival = async function (c) {
    var e = CO.of(c); if (!e) return;
    if (e.stage === 0) { await CO.found(c, e); return; }
    if (e.need && haveQty(e.need.good) >= e.need.qty) UI.toast(c.name + ' — 개척 물자 ' + goodName(e.need.good) + ' ' + e.need.qty + '통을 항구에서 넘길 수 있다.', 'seal', 5500);
  };
  function settler(c) { return G.Scenes.city.npc('harbormaster', '개척민 대표'); }
  CO.found = async function (c, e) {
    var s = S(), site = CO.site(e.key), C = G.Scenes.city;
    await C.mate(fill(L.landMate));
    var who = settler(c);
    await say(L.settler, who);
    var name = await askName(site);
    e.name = name; e.stage = 1; e.founded = U.dateNum(s.date); e.built = kindsOf(0).concat(kindsOf(1));
    e.need = newNeed(e);
    CO.sync(e);
    G.State.logHistory(fill(L.founded, { place: site.name, colony: name }), 'player');
    if (G.Fame) G.Fame.add('ex', K().foundFame || 0);
    if (G.Game.refreshHud) G.Game.refreshHud();
    await say(L.named, who, { colony: name });
    await CO.showStage(c, e, 1, { title: '신도시 「' + name + '」', sub: listName(kindsOf(1)) + '이 섰다', scene: 'found' });
    await say(L.cheer, who, { colony: name });
    await say(L.ask1, who, { good: goodName(e.need.good), qty: e.need.qty, shrine: buildName('church', c) });
  };
  async function askName(site) {
    var used0 = {}; G.CITY_DATA.forEach(function (c) { if (c) used0[c.name] = 1; });
    var def = site.place.replace(/ (만|섬|언덕|강 어귀)$/, ''), name = null;
    for (var i = 0; i < 5; i++) {
      var v = await UI.prompt(L.nameAsk + ' (' + site.place + ')', name || def, 10);
      v = (v || '').replace(/[<>{}"'`\\]/g, '').replace(/\s+/g, ' ').trim();
      if (!v) v = def;
      if (used0[v]) { UI.toast('「' + v + '」' + U.jx(v, '은/는') + ' 이미 있는 도시 이름이다. 다른 이름을 지어 주십시오.', 'flag', 4000); name = v + ' 신도시'; continue; }
      return v;
    }
    return def + ' ' + (CO.list().length + 1);
  }

  // ================================================================ 개척 물자
  function haveQty(g) { var cg = S().fleet.cargo[g]; return cg ? cg.q : 0; }
  CO.harborItems = function (c) {
    var e = CO.of(c); if (!e || !e.need) return [];
    var have = haveQty(e.need.good);
    return [{ label: '개척 물자를 넘긴다', icon: 'seal', sub: goodName(e.need.good) + ' ' + have + '/' + e.need.qty + '통', dim: have < e.need.qty, onClick: function () { return CO.deliver(c); } }];
  };
  CO.todo = function (c) {
    var out = [];
    CO.list().forEach(function (e) {
      if (!e.need) return;
      var have = haveQty(e.need.good), here = c.id === e.id;
      if (here) out.push({ kind: 'harbor', icon: 'seal', hot: have >= e.need.qty, text: '개척 물자 — ' + goodName(e.need.good) + ' ' + e.need.qty + '통 (가져온 것 ' + have + '통)' + (have >= e.need.qty ? ' — 항구에서 넘긴다' : '') });
      else if (c.goods && c.goods.indexOf(e.need.good) >= 0 && R.facilities(c).trade) out.push({ kind: 'trade', icon: 'seal', text: e.name + '에 보낼 ' + goodName(e.need.good) + '을 여기 교역소에서 살 수 있다 (' + have + '/' + e.need.qty + '통)' });
    });
    var cl = CO.st();
    var home = CO.rewardSponsor();
    if (home && home.city === c.id) out.push({ kind: home.bld, arg: R.bldArg(home), icon: 'crown', hot: true, text: seatName(home) + '에서 개척 포상을 받는다' });
    if (cl && cl.call) { var sp = G.SPONSOR[cl.call.sp]; if (sp && sp.city === c.id) out.push({ kind: sp.bld, arg: R.bldArg(sp), icon: 'flag', hot: true, text: seatName(sp) + '에서 새 도시 일로 부른다' }); }
    return out;
  };
  CO.deliver = async function (c) {
    var s = S(), e = CO.of(c), C = G.Scenes.city; if (!e || !e.need) return;
    var g = e.need.good, q = e.need.qty, have = haveQty(g), who = settler(c);
    if (have < q) { await say('제독님, ' + goodName(g) + ' ' + q + '통이 있어야 합니다. 가져오신 것은 ' + have + '통뿐입니다.', who); return; }
    var price = Math.max(1, (G.GOOD[g] && G.GOOD[g].p) || 10), pay = Math.round(price * q * (K().pay || 1.6));
    if (!(await UI.confirm(goodName(g) + ' ' + q + '통을 개척민에게 넘깁니까?<br><small>본국에서 금화 ' + U.num(pay) + '닢을 치러 줍니다.</small>', '넘긴다', '그만둔다', '개척 물자'))) return;
    var cg = s.fleet.cargo[g]; cg.q -= q; if (cg.q <= 0) delete s.fleet.cargo[g];
    s.player.gold += pay;
    var step = e.stage - 1;
    if (G.Fame) G.Fame.add('tr', (K().fame3 || [])[step] || 1000);
    await say(L.thanks, who);
    e.lastGood = g; e.need = null; e.stage++;
    e.built = (e.built || []).concat(kindsOf(e.stage));
    if (e.stage <= 3) e.nextDay = s.day + (K().gap || 10);
    CO.sync(e);
    var buildings = listName(kindsOf(e.stage), c), subject = U.jx(buildings, '이/가');
    var msg = fill(L.built, { colony: e.name, list: buildings, jx: subject });
    G.State.log(msg);
    if (G.Game.refreshHud) G.Game.refreshHud();
    // 거리로 나가 새 건물을 보여 준다
    if (C.current()) await C.leave();
    await CO.showStage(c, e, e.stage, { title: e.name + ' — ' + (STAGES[e.stage] || {}).name, sub: buildings + subject + ' 섰다', scene: 'stage' + e.stage });
    if (e.stage === 4) {
      await say(L.govAsk, who, { colony: e.name });
      var home = commissioner();
      if (home) UI.toast(seatName(home) + '에서 개척 포상을 받을 수 있다.', 'crown', 5500);
    }
  };

  // ================================================================ 그림: 새 건물이 선 거리
  /** 거리를 새 건물로 다시 세우고, 새 건물을 하나씩 비추며 금빛 글귀를 띄운다. 그림(images/events/colony/<scene>)이 있으면 먼저 보여 준다 */
  CO.showStage = async function (c, e, stage, o) {
    var C = G.Scenes.city, T = G.Town, kinds = kindsOf(stage).filter(function (k) { return k !== 'gate'; });
    if (stage === 1) kinds = ['harbor', 'trade', 'tavern', 'inn'];
    try {
      if (T && T.available(c)) { await T.open(c, C.buildings(c)); if (G.Scenes.city.isBusy && G.Game.scene === C) C.main(); }
      else if (G.Game.scene === C) C.main();
    } catch (err) { console.error(err); }
    var pic = CO.picture(o.scene, c);
    var card = banner(o.title, o.sub, pic);
    if (T && T.active() && T.highlight) T.highlight(kinds, 9000);
    var skip = false; card.onclick = function () { skip = true; };
    for (var i = 0; i < kinds.length && !skip; i++) {
      if (T && T.active() && T.lookAt) T.lookAt(kinds[i]);
      card.querySelector('.cb-now').textContent = buildName(kinds[i], c);
      for (var w = 0; w < 14 && !skip; w++) await U.sleep(100);
    }
    if (T && T.active() && T.lookAt) T.lookAt(kinds[0]);
    await waitClick(card, skip ? 200 : 900);
    card.classList.add('out'); await U.sleep(450); if (card.parentNode) card.parentNode.removeChild(card);
  };
  /** 그 장면의 그림 열쇠 (있을 때만) */
  CO.picture = function (scene, c) {
    var e = CO.of(c), site = e && CO.site(e.key), I = G.Img;
    if (!I || !I.pick) return null;
    var k = I.pick(['events/colony/' + scene + '_' + (site ? site.area : ''), 'events/colony/' + scene]);
    return k && I.src ? I.src(k) : null;
  };
  function banner(title, sub, pic) {
    var root = document.getElementById('ui'), el = U.el('div', 'colony-banner' + (pic ? ' with-pic' : ''),
      (pic ? '<div class="cb-pic"><img src="' + pic + '" alt=""></div>' : '') +
      '<div class="cb-box"><div class="cb-kicker">' + G.icon('flag') + ' 개척 도시</div><div class="cb-title">' + U.esc(title) + '</div><div class="cb-sub">' + U.esc(sub) + '</div><div class="cb-now"></div><div class="cb-more">누르면 넘어갑니다</div></div>');
    root.appendChild(el);
    root.classList.add('colony-show');   // 글귀가 떠 있는 동안 거리의 판(할 일·메뉴·아래 단추)을 걷어 새 거리가 잘 보이게
    var mo = new MutationObserver(function () { if (!el.parentNode || el.classList.contains('out')) { if (!root.querySelector('.colony-banner:not(.out)')) root.classList.remove('colony-show'); if (!el.parentNode) mo.disconnect(); } });
    mo.observe(root, { childList: true }); mo.observe(el, { attributes: true, attributeFilter: ['class'] });
    return el;
  }
  function waitClick(el, minMs) {
    return new Promise(function (res) {
      var t0 = Date.now(), done = false;
      function go() { if (done || Date.now() - t0 < minMs) return; done = true; el.removeEventListener('click', go); document.removeEventListener('keydown', key, true); res(); }
      function key(ev) { if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Escape') { ev.preventDefault(); go(); } }
      el.addEventListener('click', go); document.addEventListener('keydown', key, true);
      setTimeout(go, Math.max(minMs, 4500)); setTimeout(go, Math.max(minMs, 4500) + 50);
    });
  }

  // ================================================================ 총독
  CO.governed = function () { return CO.list().filter(function (e) { return e.gov; }); };
  /** 윗줄 직위에 붙는 칭호 (총독이면 「○○ 총독」) */
  CO.title = function () { var g = CO.governed(); return g.length ? g.map(function (e) { return e.name; }).join('·') + ' 총독' : ''; };
  CO.becomeGov = async function (c) {
    var e = CO.of(c), s = S(); if (!e || e.gov || e.stage < 4) return;
    e.gov = U.dateNum(s.date);
    if (G.Fame) G.Fame.add('so', K().govFame || 0);
    G.State.log(fill(L.govLog, { colony: e.name }));
    if (G.Game.refreshHud) G.Game.refreshHud();
    var pic = CO.picture('governor', c);
    var card = banner(e.name + ' 총독', s.player.name + ' — 본국의 임명장을 받았다', pic);
    await waitClick(card, 900);
    card.classList.add('out'); await U.sleep(450); if (card.parentNode) card.parentNode.removeChild(card);
  };
  /** 가족을 총독 관저로 / 고향 집으로 */
  CO.moveFamily = async function (c, toHere) {
    var s = S(), p = s.player, e = CO.of(c);
    if (toHere) { p.seat = c.id; G.State.log(fill(L.famMove, { colony: e.name })); UI.toast(fill(L.famMove, { colony: e.name }), 'house', 6000); }
    else { delete p.seat; var hn = G.CITY_DATA[p.home].name; G.State.log(fill(L.famBack, { home: hn })); UI.toast(fill(L.famBack, { home: hn }), 'house', 5000); }
    // 거리에 관저가 생기거나 없어진다
    var C = G.Scenes.city;
    if (G.Town && G.Town.available(c)) { try { await G.Town.open(c, C.buildings(c)); } catch (err) { console.error(err); } }
  };

  // ================================================================ 수첩 (계약·의뢰 탭)
  CO.html = function () {
    var cl = CO.st(); if (!cl || (!cl.list.length && !cl.call)) return '';
    var h = '<div class="sep"></div><h4 style="margin:0 0 8px">개척 도시</h4>';
    var n = chosenCount(), th = K().fame, left = CO.candidates().length;
    h += '<p>이번 제독이 고른 터 ' + n + '/' + th.length + '곳 · 남은 후보지 ' + left + '곳' +
      (!left ? ' · 모든 터를 골랐습니다.' : n >= th.length ? ' · 다음 세대에 더 개척할 수 있습니다.' :
        cl.call ? '' : ' · 다음 부름은 통합 명성 ' + U.num(th[n]) + '부터입니다.') + '</p>';
    if (cl.call) { var sp = G.SPONSOR[cl.call.sp]; if (sp) h += '<div class="hint-item"><div class="tx">' + U.esc(seatName(sp)) + '에서 새 도시를 세울 제독을 부른다.</div></div>'; }
    var home = CO.rewardSponsor();
    cl.list.forEach(function (e) {
      var site = CO.site(e.key) || {}, st = STAGES[e.stage] || {};
      var next = e.stage === 0 ? '개척지에 육로 또는 해로로 도착하면 도시를 세운다' : e.need ? '개척 물자: ' + goodName(e.need.good) + ' ' + e.need.qty + '통 (가져온 것 ' + haveQty(e.need.good) + '통) — 항구에서 넘긴다'
        : e.stage < 4 ? '개척민이 다음 물자를 헤아리는 중 (약 ' + Math.max(0, (e.nextDay || 0) - S().day) + '일)' : e.gov ? '총독 ' + S().player.name + (S().player.seat === e.id ? ' · 가족이 총독 관저에 산다' : '') : '총독부가 섰다 — 총독에 오를 수 있다';
      if (home && awaitingReward(e)) next += ' · ' + seatName(home) + '에서 개척 포상';
      h += '<div class="kv colony-kv"><div>' + U.esc(G.CITY_DATA[e.id] ? G.CITY_DATA[e.id].name : e.name) + '</div><div>' + U.esc(site.name || '') + ' · <b>' + U.esc(st.name || '') + '</b> (' + e.stage + '/4)<br><small class="muted">' + U.esc(next) + '</small></div></div>';
    });
    return h;
  };
})(window.G = window.G || {});
