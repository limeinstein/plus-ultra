/* Land exploration: an expedition party walks inland from a port gate or a landing point. */
(function (G) {
  'use strict';
  var viewport = G.Viewport;
  var U = G.U, UI = G.UI, R = G.R, A = G.Art;
  var CAMP_DRY_MESSAGE = '물 위에서는 야영할 수 없습니다. 마른 땅으로 이동하십시오.';
  var L = {};
  G.Scenes.land = L;
  var DAY_SEC = 1.3;
  var st = null;
  function S() { return G.Game.state; }
  function walkable(lon,lat) { return G.Hydro&&G.Hydro.ready ? G.Hydro.canWalk(lon,lat) : G.Geo.isLand(lon,lat); }
  function walkSegment(a,b) { return G.LandNav ? G.LandNav.clear(a,b) : walkable(b[0],b[1]); }
  function zoomBy(k) { var z = G.FX.party.zoom; st.cam.zoomT = U.clamp((st.cam.zoomT || st.cam.zoom) * k, z.min, z.max); }
  var TERR = {
    grass: { name: '초원', spd: 0.34 }, steppe: { name: '스텝', spd: 0.36 }, desert: { name: '사막', spd: 0.26, thirst: 2 }, forest: { name: '숲', spd: 0.2 },
    jungle: { name: '밀림', spd: 0.14, sick: 1 }, mountain: { name: '산악', spd: 0.1 }, snow: { name: '설원', spd: 0.1, cold: 1 }, tundra: { name: '툰드라', spd: 0.2, cold: 1 }, ice: { name: '빙원', spd: 0.07, cold: 2 }, river: { name:'강 도하', spd:0.34 }, frozenriver: { name:'얼어붙은 강', spd:0.34, cold:1 }, sea: { name: '바다', spd: 0 }
  };

  L.enter = async function (arg) {
    arg = arg || {};
    var s = S();
    G.Game.showLayers(true, true, false);
    G.Game.ensureRenderer();
    if (arg.from != null || arg.landing) {
      delete s.landReturn;   // 새 탐험에는 앞선 성문 방문의 복귀 좌표를 쓰지 않는다.
      var base;
      if (arg.from != null) { var c = G.CITY_DATA[arg.from]; base = { type: 'city', city: c.id, lon: c.lon, lat: c.lat }; }
      else base = { type: 'ship', lon: arg.landing.shipLon, lat: arg.landing.shipLat, heading: arg.landing.shipHeading };   // 뱃머리도 그대로 두고 내린다 (돌아오면 같은 쪽을 본다)
      var start = arg.from != null ? [base.lon, base.lat] : [arg.landing.lon, arg.landing.lat];
      start = landPoint(start[0], start[1]);   // 도시 자리가 강·만의 물 위인 곳(브레멘·말라카)은 가장 가까운 뭍에서 출발한다 — 물 위에서 나서면 한 걸음도 못 뗀다
      // 선원 모두가 탐험대로 나선다 (배는 닻을 내리고 기다린다)
      var party = s.fleet.crew;
      var mt = cleanMount(arg.mount);
      s.loc = { mode: 'land', lon: start[0], lat: start[1], heading: 0, base: base, party: party, days: 0, party0: party, found0: s.stats.found, marks0: Object.keys(s.marks || {}).length, mount: mt };
      st = newSt(start);
      if (G.LandSea) G.LandSea.reset();   // 새 탐험: 바다의 배를 새로 띄운다
      if (arg.from != null) st.cityPromptBlock = arg.from; // 성문을 막 나선 때에는 같은 도시 출입을 곧바로 다시 묻지 않는다
      UI.toast('탐험대 ' + party + '명이 ' + (mt.id === 'walk' ? '걸어서' : G.Mounts.get(mt.id).name + U.jx(G.Mounts.get(mt.id).name, '과/와') + ' 함께') + ' 출발했다.', 'boot');
    } else {
      if (arg.resumeFrom != null) L.resumeFromCity(G.CITY_DATA[arg.resumeFrom], arg.mount);
      else recoverCityReturn();
      // 옛 일지에서 성문을 막 나선 채 하구에 서 있는 경우도 복구한다. 도하 중이거나 도시에서 돌아올 때는 그 자리를 잇는다.
      var loc = s.loc, home = loc.base;
      var oldGate = arg.resumeFrom == null && !loc.days && home && home.type === 'city' &&
        loc.lon === home.lon && loc.lat === home.lat && !dryGround(loc.lon, loc.lat);
      if (oldGate || !walkable(loc.lon, loc.lat)) {
        var lp0 = landPoint(loc.lon, loc.lat); loc.lon = lp0[0]; loc.lat = lp0[1];
        if (st) { st.unit = {}; st.trail = []; }
      }
      if (!st) st = newSt([s.loc.lon, s.loc.lat]);
      st.cam.lon = s.loc.lon; st.cam.lat = s.loc.lat; st.paused = true; st.path = null;
      if (arg.resumeFrom != null) st.cityPromptBlock = arg.resumeFrom;
      var lt = st.trail[st.trail.length - 1]; if (lt && G.Geo.dist(lt[0], lt[1], s.loc.lon, s.loc.lat) > 0.3) st.trail = [];
      if (!st.pfx) { st.pfx = G.Party.newFx(); st.unit = {}; st.gph = 0; st.gdist = 0; st.gather = 1; st.face = 1; }
    }
    st.alive = true; st.busy = 0; st.keys = {}; st.dir = null; st.mouse = null;
    if(G.Rain)G.Rain.resume('land');
    buildUI();
    // 스코틀랜드의 작은 섬에 상륙: 견습 아이가 피터를 찾아 사라진다 (js/systems/peterpan.js)
    if (arg.landing && G.Peter && !(G.Arslan && G.Arslan.inChapter())) { var st0 = st; st0.busy++; setTimeout(function () { (st0.alive ? G.Peter.onLanding(S().loc.lon, S().loc.lat) : Promise.resolve()).catch(function (e) { console.error(e); }).then(function () { st0.busy--; if (st0.alive) refreshHud(); }); }, 700); }
    if (G.Audio) G.Audio.music('land');
    if (G.Party.preloadSprites) G.Party.preloadSprites(MT().id);
    if (G.EventFx) G.EventFx.preload('land');
  };
  // 탐험 배속 (바다와 같은 ×0.5 · ×1 · ×2 · ×4) — 고른 배속은 설정(settings.landSpeed)에 남아 다음 상륙에도 이어진다
  var LSPEEDS = [0.5, 1, 2, 4];
  function landSpeed0() { var se = S() && S().settings, v = se && se.landSpeed; return LSPEEDS.indexOf(v) >= 0 ? v : 1; }
  function setSpeed(k) {
    if (!st || LSPEEDS.indexOf(k) < 0) return;
    st.speed = k; if (S() && S().settings) S().settings.landSpeed = k;
    U.$$('.land-speed .opt').forEach(function (o, i) { o.classList.toggle('on', LSPEEDS[i] === k); });
    if (G.SeaBar) G.SeaBar.sync(el.bar);
  }
  L.setSpeed = setSpeed;
  function newSt(start) { return { cam: { lon: start[0], lat: start[1], zoom: G.FX.party.zoom.start }, path: null, t: 0, busy: 0, paused: true, dayAcc: 0, speed: landSpeed0(), trail: [], seen: {}, near: null, lastHint: -99, gph: 0, gdist: 0, gather: 1, face: 1, pfx: G.Party.newFx(), unit: {} }; }
  L.runtime = function () { return st; };
  L.refreshBar = function () { if (st && st.alive) refreshBar(); };
  function cleanMount(m) { return m && m.id && m.id !== 'walk' && m.n > 0 ? { id: m.id, n: m.n, draft: m.draft || 'horse', style: m.style || null } : { id: 'walk', n: 0 }; }
  function MT() { var l = S().loc; return l.mount || (l.mount = { id: 'walk', n: 0 }); }
  function scoutRadius(radius) { return radius * (1 + R.inventionBonus('leo_ornithopter', 'sight')); }
  L.mount = MT;
  L.exit = function () {
    pendingWalk = null;
    if (G.Rain) G.Rain.leave();
    if (G.Audio && G.Audio.travel) {
      G.Audio.travel('walk', 0); G.Audio.travel('run', 0); G.Audio.travel('horse', 0); G.Audio.travel('wagon', 0);
    }
    if (!st) return;
    st.alive = false; finishCharge(false);
    if (st.unkey) st.unkey();
    // 성문에서 돌아올 때 이어 쓸 대열과 경로는 두고 다시 그릴 수 있는 그림만 놓는다.
    if (st.unit) {
      delete st.unit.walkList; delete st.unit.walkArt; delete st.unit.walkFrames; delete st.unit.voyagers;
    }
    st.unitItems = null; st.cityMarks = {};
  };

  // ---------------------------------------------------------------- UI
  var el = {};
  function buildUI() {
    var s = S();
    UI.clearScreen();
    // 육상 탐험 중: 날짜 · 위도 · 경도 · 탐험 일수 · 대원 · 경비 · 피로 · 규율 · 지형 · 탈것 · 계약 | 소지금
    var H = G.Game.hud;
    UI.hud.show([
      { k: 'date', icon: 'calendar', label: '날짜', text: H.date() },
      { k: 'lat', icon: 'compass', label: '위도', text: H.lat() },
      { k: 'lon', label: '경도', text: H.lon() },
      { k: 'days', icon: 'tent', label: '탐험', text: '' },
      { k: 'party', icon: 'people', label: '대원', text: '' },
      { k: 'cost', icon: 'coin', label: '하루 경비', text: '', tip: '육상 탐험 중에는 배의 식량·물을 쓰지 않고, 그 고장에서 먹을 것과 물을 사고 길잡이·짐꾼 삯을 금화로 냅니다.' },
      { k: 'fat', icon: 'hourglass', label: '피로', text: '' },
      { k: 'discipline', icon: 'shield', label: '규율', text: H.discipline().text, tip: H.discipline().tip },
      { k: 'terr', icon: 'land', label: '지형', text: '' },
      { k: 'mount', icon: 'boot', label: '탈것', text: '' },
      { k: 'contract', icon: 'seal', label: '계약', text: '' },
      { grow: true },
      { k: 'gold', icon: 'coin', label: '소지금', text: H.gold() }
    ]);
    var catcher = U.el('div', 'mapcatch'); catcher.style.cssText = 'position:absolute;inset:0;z-index:5;cursor:crosshair';
    catcher.addEventListener('mousedown', onDown);
    catcher.addEventListener('mousemove', onMove);
    catcher.addEventListener('mouseleave', function () { st.mouse = null; });   // 하단 단추를 누르러 가도 가던 쪽으로 (따라가기는 켠 그대로)
    UI.travelZoom(catcher, zoomBy);
    UI.add(catcher);
    el.status = UI.add(U.el('div', 'status-strip wood', ''));
    var bar = U.el('div', 'sailbar land-bar wood brass-frame');
    function btn(label, icon, fn, cls) { var b = U.el('button', 'btn ' + (cls || ''), G.icon(icon) + '<span class="sb-command-label">' + label + '</span>'); b.onclick = function (e) { e.stopPropagation(); b.blur(); if (!UI.busy() && !st.busy) fn(); }; bar.appendChild(b); return b; }
    el.pause = btn('정지', 'pause', function () { st.paused = !st.paused; if (st.paused) disarmFollow(); refreshBar(); });
    el.back = btn('돌아가기', 'anchor', function () { goBack(); }, 'navy');
    el.city = btn('도시 입장', 'castle', function () { enterCity(); });
    el.city.title = '가까운 도시에 들어간다';
    el.camp = btn('야영', 'tent', function () { camp(); });
    el.chart = btn('해도', 'map', function () { chart(); });
    UI.keyHint(el.chart, 'chart');
    UI.keyHint(el.city, 'confirm');
    el.notebook = btn('수첩', 'book', function () { st.busy++; G.Info.open().then(function () { st.busy = Math.max(0, st.busy - 1); }); });
    el.follow = btn('따라가기', 'mouse', function () { toggleFollow(); }, 'follow');
    // 배속 (바다와 같은 모양 · 키: 설정의 속도 키 — 기본 ` 1 2 3)
    var sp = U.el('div', 'speedctl land-speed');
    LSPEEDS.forEach(function (k) { var o = U.el('button', 'opt' + (st.speed === k ? ' on' : ''), '×' + k); o.type = 'button'; o.dataset.speed = k; o.title = '탐험 배속 ×' + k + ' — 걸음과 날짜가 그만큼 빨리 흐른다'; o.onclick = function (e) { e.stopPropagation(); o.blur(); if (!UI.busy() && !st.busy) setSpeed(k); }; sp.appendChild(o); });
    bar.appendChild(sp);   // 수첩 옆: 마우스 따라가기 켬/끔 (Shift)
    var zb = el.zoom = U.el('div', 'zoomctl land-zoom');
    zb.setAttribute('role', 'group'); zb.setAttribute('aria-label', '탐험 시야');
    zb.appendChild(G.Display.zoomCaption('lz-caption'));
    [['－', 0.8, '탐험 지도 축소'], ['＋', 1.25, '탐험 지도 확대']].forEach(function (z) { var b = U.el('button', 'btn small', z[0]); b.type = 'button'; b.title = z[2]; b.setAttribute('aria-label', z[2]); b.dataset.landAction = z[1] < 1 ? 'zoomOut' : 'zoomIn'; b.onclick = function (e) { e.stopPropagation(); b.blur(); if (!UI.busy() && !st.busy) zoomBy(z[1]); }; zb.appendChild(b); });
    bar.appendChild(zb);
    zb.querySelector('[data-land-action="zoomOut"]').setAttribute('aria-keyshortcuts', '-');
    zb.querySelector('[data-land-action="zoomIn"]').setAttribute('aria-keyshortcuts', 'Plus =');
    el.settings = G.Info.settingsButton('', function () { return !st.busy; }, function () { st.busy++; }, function () { st.busy = Math.max(0, st.busy - 1); });
    bar.appendChild(el.settings);   // 맨 오른쪽: 설정 (수첩 밖)
    UI.add(bar);
    if (G.SeaBar) G.SeaBar.mount(bar, el, { scene: 'land' });
    el.apostles = G.OlympianApostles ? addApostleButton() : null;
    el.bar = bar; st.followArmed = false; refreshFollow();
    refreshBar(); refreshHud();
    if (st.unkey) st.unkey();
    st.unkey = UI.pushKey(onKey);
    document.onkeyup = function (e) { if (st) ['left', 'right', 'up', 'down'].forEach(function (a) { if (G.Keys.is(e, a)) st.keys[a] = false; }); };
  }
  // 건물 안 수첩처럼 구석에서 사건을 연다. 조건이 맞는 동안에만 보인다.
  function addApostleButton() {
    var button = U.el('button', 'btn land-apostles hidden', G.icon('people'));
    button.type = 'button';
    button.title = G.T('12신의 사도');
    button.setAttribute('aria-label', button.title);
    button.onkeydown = function (e) { if (e.key === 'Enter' || e.code === 'Space') e.stopPropagation(); };
    button.onclick = async function (e) {
      e.stopPropagation();
      if (UI.busy() || st.busy || !refreshApostleButton()) return;
      button.blur();
      var here = st;
      here.busy++;
      here.path = null; here.dir = null; here.paused = true; disarmFollow(); refreshBar();
      try { await G.OlympianApostles.open(); }
      catch (e) { console.error(e); }
      finally {
        here.busy = Math.max(0, here.busy - 1);
        if (button.isConnected) refreshApostleButton();
      }
    };
    return UI.add(button);
  }
  function refreshApostleButton() {
    if (!el.apostles) return false;
    var open = G.OlympianApostles.canOpen();
    el.apostles.classList.toggle('hidden', !open);
    return open;
  }
  // ---------------------------------------------------------------- 키보드 조작
  // 숫자판 1~9 = 여덟 방향(5는 정지), 화살표·WASD = 그 방위로 계속 걷기, 스페이스 = 정지
  var NUMDIR = { Numpad1: [-1, -1], Numpad2: [0, -1], Numpad3: [1, -1], Numpad4: [-1, 0],
    Numpad6: [1, 0], Numpad7: [-1, 1], Numpad8: [0, 1], Numpad9: [1, 1],
    Digit1: [-1, -1], Digit3: [1, -1], Digit7: [-1, 1], Digit9: [1, 1] };
  function norm(d) { var m = Math.hypot(d[0], d[1]) || 1; return [d[0] / m, d[1] / m]; }
  function keyDir() {
    var k = st.keys, x = 0, y = 0;
    if (k.left) x -= 1;
    if (k.right) x += 1;
    if (k.up) y += 1;
    if (k.down) y -= 1;
    return (x || y) ? norm([x, y]) : null;
  }
  function onKey(e) {
    if (G.Game.scene !== L || !st || !st.alive || UI.busy() || st.busy) return false;
    var k = e.key;
    if (G.Ctrl && G.Ctrl.isToggleKey(e)) { toggleFollow(); return true; }   // Shift: 마우스 따라가기 켬/끔
    // 스페이스 = 정지 (바다와 같다). 멈춘 뒤에는 방향키나 땅을 눌러 다시 걷는다
    if (G.Keys.is(e, 'confirmAlt')) {
      if (!st.paused) { st.paused = true; st.dir = null; disarmFollow(); refreshBar(); }
      else if (!e.repeat) UI.toast('멈춰 있습니다. 방향키로 가려는 쪽을 누르거나 땅을 누르면 걷습니다.', 'boot', 2600);
      return true;
    }
    if (G.Keys.is(e, 'confirm')) { if (cityNear()) enterCity(); else if (atBase()) goBack(); else UI.toast('들어갈 도시도, 돌아갈 곳도 가깝지 않습니다.', 'castle'); return true; }
    var da = ['left', 'right', 'up', 'down'].filter(function (a) { return G.Keys.is(e, a); })[0];
    if (da) {
      st.keys[da] = true;
      if (e.repeat) return true;
      var kd = keyDir(); if (!kd) return true;
      pendingWalk=null; st.dir = kd; st.path = null; disarmFollow();
      if (st.paused) { st.paused = false; refreshBar(); }
      return true;
    }
    if (G.Keys.is(e, 'chart')) { if (!e.repeat && el.chart) el.chart.click(); return true; }   // 바다와 같은 해도 키 (기본 M · 물리 키라 한글 입력 상태에서도 — 2026-11-22)
    // 배속 키 (바다와 같다: 기본 ` = ×0.5, 1 = ×1, 2 = ×2, 3 = ×4) — 숫자판의 1·3은 그대로 대각선 걷기
    if (!/^Numpad/.test(e.code || '')) {
      if (G.Keys.is(e, 'speedHalf')) { setSpeed(0.5); return true; }
      if (G.Keys.is(e, 'speed1')) { setSpeed(1); return true; }
      if (G.Keys.is(e, 'speed2')) { setSpeed(2); return true; }
      if (G.Keys.is(e, 'speed3')) { setSpeed(4); return true; }
    }
    if (e.code === 'Numpad5' || k === '5') { pendingWalk=null; st.dir = null; st.path = null; disarmFollow(); st.paused = true; refreshBar(); return true; }
    if (NUMDIR[e.code]) { pendingWalk=null; st.dir = norm(NUMDIR[e.code]); st.path = null; disarmFollow(); st.paused = false; refreshBar(); return true; }
    if (k === '+' || k === '=') { zoomBy(1.2); return true; }
    if (k === '-') { zoomBy(1 / 1.2); return true; }
    return false;
  }
  function refreshBar() {
    if (el.pause) el.pause.innerHTML = G.icon(st.paused ? 'boot' : 'pause') + '<span class="sb-command-label">' + (st.paused ? '출발' : '정지') + '</span>';
    if (el.pause) UI.keyHint(el.pause, st.paused ? '' : 'confirmAlt');
    refreshDestinations();
  }
  function refreshDestinations(near) {
    if (!el.city || !st) return;
    if (!arguments.length) near = cityNear();
    var l = S().loc, base = atBase();
    var backKey = base && !near ? 'confirm' : '';
    if ((el.back.dataset.keyActions || '') !== backKey) UI.keyHint(el.back, backKey);
    var cityKey = backKey ? '' : 'confirm';
    if ((el.city.dataset.keyActions || '') !== cityKey) UI.keyHint(el.city, cityKey);
    refreshCampButton(l);
    refreshApostleButton();
    el.city.classList.toggle('disabled', !near);
    el.city.title = near ? near.name + '에 들어간다' : '가까운 도시에 들어간다';
    var backHtml = G.icon('anchor') + '<span class="sb-command-label">' + (base ? (l.base.type === 'ship' ? '배에 승선' : '도시 복귀') : '출발지 복귀') + '</span>';
    if (el.back._landHtml !== backHtml) { el.back._landHtml = backHtml; el.back.innerHTML = backHtml; }
    el.back.title = base ? (l.base.type === 'ship' ? '배에 오른다' : '도시로 돌아간다') : '탐험을 시작한 곳으로 돌아간다';
    if (G.SeaBar) G.SeaBar.refresh(el.bar);
  }
  function refreshHud() {
    var s = S(), l = s.loc, f = s.fleet;
    var H = G.Game.hud;
    UI.hud.set('date', H.date());
    UI.hud.set('lat', H.lat()); UI.hud.set('lon', H.lon());
    UI.hud.set('days', (l.days || 0) + '일째');
    UI.hud.set('party', l.party + '명');
    var dc = dailyCost(); UI.hud.set('cost', U.num(dc) + '닢', s.player.gold < dc * 5);
    UI.hud.set('fat', Math.round(f.fatigue) + '%', f.fatigue > 60);
    var discipline = H.discipline(); UI.hud.set('discipline', discipline.text, discipline.warn);
    var k = H.contract(); UI.hud.set('contract', k.text, k.warn); UI.hud.tip('contract', k.tip);
    var t = G.Geo.terrain(l.lon, l.lat), mt = MT(), M = G.Mounts;
    UI.hud.set('terr', (TERR[t] || TERR.grass).name);
    if(G.Hydro&&G.Hydro.ready){var e=G.Hydro.landEffect(l.lon,l.lat),fresh=G.Hydro.freshwater(l.lon,l.lat);UI.hud.tip('terr',e.river?e.river.name+' · '+(e.bridge?'다리·나루: 도하 벌칙 없음':e.reason||'도하 속력 '+Math.round(e.speed*100)+'%'+(e.risk?' · 짐승·짐 손실 위험 '+Math.round(e.risk*1000)/10+'%':''))+(fresh?' · 식수 보충 가능':''):fresh?fresh.name+' 부근: 식수 보충 가능':'실제 고도와 지역 식생에 따른 지형');}
    var sk = t === 'sea' ? 'grass' : t, sp = M.speed(mt, sk, l.party), su = M.suit(mt.id, sk);
    if(G.Hydro&&G.Hydro.ready){var crossingEffect=G.Hydro.landEffect(l.lon,l.lat);if(crossingEffect.river)sp*=crossingEffect.speed;}
    UI.hud.set('mount', mt.id === 'walk' ? '도보' : M.get(mt.id).name + ' ×' + sp.toFixed(1) + ' <small class="suit ' + su.cls + '">' + su.mark + '</small>', mt.id !== 'walk' && su.cls === 'bad');
    UI.hud.set('gold', H.gold());
  }
  function pos(e) { return viewport.point(e, G.Game.canvases().overlay); }
  L.refreshHud=refreshHud;
  // st.qo: 이번 장면을 그릴 때 쓴 지진 흔들림(화면 px, js/art/quakefx.js). 카메라(st.cam)에는 더하지 않고 그리기·클릭 변환에만 넣는다
  function toScreen(lon, lat) { var o = st.qo, rise = G.Terrain ? G.Terrain.lift(lon, lat) : 0; return [viewport.cx + G.Geo.wrapLon(lon - st.cam.lon) * st.cam.zoom + (o ? o[0] : 0), viewport.cy - (lat + rise - st.cam.lat) * st.cam.zoom + (o ? o[1] : 0)]; }
  L.toScreen = toScreen;
  function toWorld(x, y) { var o = st.qo, lon = st.cam.lon + (x - (o ? o[0] : 0) - viewport.cx) / st.cam.zoom, lat = st.cam.lat - (y - (o ? o[1] : 0) - viewport.cy) / st.cam.zoom; return G.Terrain ? G.Terrain.unproject(lon, lat) : [lon, lat]; }
  function dryGround(lon, lat) {
    return Math.abs(lat) < 90 && G.Geo.isLand(lon, lat) && !(G.Terrain && G.Terrain.ready && G.Terrain.isLake(lon, lat));
  }
  function campGround(x, y) { var p = toWorld(x, y); return dryGround(p[0], p[1]); }
  function refreshCampButton(l) {
    var button = el.camp, disabled = !dryGround(l.lon, l.lat);
    if (button.disabled === disabled && button.title) return;
    button.disabled = disabled;
    button.classList.toggle('disabled', disabled);
    button.setAttribute('aria-disabled', String(disabled));
    button.tabIndex = disabled ? -1 : 0;
    button.title = disabled ? CAMP_DRY_MESSAGE : '현재 위치에서 야영합니다.';
  }
  /* 마우스 따라가기 (기본 끔 · 수첩 옆 단추나 Shift, G.Ctrl): 끔이면 누른 곳까지 걷고, 켬이면 가려는 쪽을 한 번 누른 뒤로는
     마우스를 옮기는 대로 발걸음이 돈다(조작 감도만큼 차츰). 도시·표식을 누르면 예전처럼 그리로 간다 */
  function followOn() { return !!(G.Ctrl && G.Ctrl.follow()); }
  function sens() { return G.Ctrl ? G.Ctrl.sens() : { landDeadPx: 30, landTurn: 0, deadDeg: 0 }; }
  function disarmFollow() { if (!st) return; st.followArmed = false; st.pointerWalk = false; st.pointerWant = null; st.pointerTurning = false; }
  function toggleFollow() { if (!G.Ctrl) return; if (!G.Ctrl.toggle()) disarmFollow(); refreshFollow(); }
  L.toggleFollow = toggleFollow;
  function refreshFollow() { if (!st) return; if (!followOn() && st.followArmed) disarmFollow(); if (G.Ctrl) { G.Ctrl.paintButton(el.follow); if (G.SeaBar) G.SeaBar.fit(el.bar); else G.Ctrl.fitBar(el.bar); } }
  function onMove(e) {
    st.mouse = pos(e);
    if (UI.busy() || st.busy || st.path || e.buttons) return;
    if (!followOn() || !st.followArmed) return;            // 따라가기를 켜고 한 번 눌러야 마우스를 따라간다
    pointerWalk(st.mouse);
  }
  function pointerWalk(p) {
    var l = S().loc, q = toScreen(l.lon, l.lat), dx = p[0] - q[0], dy = q[1] - p[1];
    var dead = sens().landDeadPx || (((G.BALANCE || {}).pointerControl || {}).landDeadPx) || 30;
    if (Math.hypot(dx, dy) < dead) { stopPointerWalk(); return; }
    var want = norm([dx, dy]);
    if (!st.pointerWalk || !st.dir || !(sens().landTurn > 0)) { st.dir = want; st.pointerTurning = false; }   // 처음(누른 때)·빠르게는 곧바로
    st.pointerWalk = true; st.followArmed = true; st.pointerWant = want;
    if (st.paused) { st.paused = false; refreshBar(); }
  }
  /** 걷는 방향을 커서 쪽으로 차츰 돌린다 (실제 시간 기준, 조작 감도) */
  function pointerTurn(dt) {
    if (!st.pointerWalk || !st.pointerWant || !st.dir || st.path) return;
    var K = sens(); if (!(K.landTurn > 0)) return;
    var a = Math.atan2(st.dir[1], st.dir[0]), diff = U.angDiff(a, Math.atan2(st.pointerWant[1], st.pointerWant[0])), ad = Math.abs(diff);
    if (!st.pointerTurning) { if (ad <= (K.deadDeg || 0) * Math.PI / 180) return; st.pointerTurning = true; }
    var rate = K.landTurn * dt * Math.max(1, ad / 1.2);
    a += U.clamp(diff, -rate, rate); st.dir = [Math.cos(a), Math.sin(a)];
    if (ad <= rate + 0.004) st.pointerTurning = false;
  }
  L.pointerTurn = pointerTurn;
  function stopPointerWalk() {
    if (!st || !st.pointerWalk || st.path) return;
    st.pointerWalk = false; st.pointerWant = null; st.dir = null; st.paused = true; refreshBar();   // 탐험대 위에 커서를 두면 선다 (따라가기는 켠 그대로)
  }
  function onDown(e) {
    if (e.button !== 0 || UI.busy() || st.busy) return;
    pendingWalk=null;
    var p = pos(e), w = toWorld(p[0], p[1]);
    var c = cityAt(p[0], p[1]); if (c) w = landPoint(c.lon, c.lat);   // 도시 자리가 물가의 물 위인 곳(말라카·브레멘)은 성문 앞 뭍으로 걸어간다 — 도시를 눌렀는데 「물입니다」가 뜨지 않게 (QA 2026-10-31)
    var mk = !c && G.Explore.markerAt(st.marks || [], toScreen, p[0], p[1]);
    var landmark = !c && !mk && landmarkAt(p[0], p[1]); if (landmark) w = landmark.point;
    if (mk) w = [mk.lon, mk.lat];
    if (!c && !landmark && !mk && followOn()) { st.path = null; st.goCity = null; st.followArmed = true; st.pointerWalk = false; pointerWalk(p); return; }   // 마우스 따라가기: 누른 쪽으로 걷기 시작
    if (!walkable(w[0], w[1])) { UI.toast('그곳은 물입니다. 육지를 클릭하십시오.', 'land'); return; }
    st.goCity = c || null;                                // 도시를 직접 눌렀으면 닿자마자 묻지 않고 들어간다
    st.dir = null; disarmFollow(); st.paused = false; routeTo(w,false,true); refreshBar();
  }
  /** 곧은 길이 물(호수·만·강어귀)을 건너면 뭍으로 둘러 가는 길을 잡는다 (js/world/landnav.js, 2026-11-19 동식물 QA).
      st.path = 첫 굽이, st.path.next = 나머지 굽이, st.path.goal = 마지막 목표. 뭍으로 이어지지 않으면 예전처럼 곧장 간다 */
  var pendingWalk = null;
  function routeTo(w, retry, sliced) {
    pendingWalk = null;
    var l = S().loc, LN = G.LandNav, here = [l.lon, l.lat];
    if (!LN || LN.clear(here, w)) { st.path = w; st.path.goal = w; return true; }
    if(sliced && LN.pathSteps){
      var owner=st, steps=pendingWalk=LN.pathSteps(l.lon,l.lat,w[0],w[1]);
      st.path=null;
      function advance(){
        if(pendingWalk!==steps)return;
        if(owner!==st||!owner.alive||S().loc!==l||st.dir||st.path||
           l.lon!==here[0]||l.lat!==here[1]){pendingWalk=null;return;}
        var until=performance.now()+G.FX.loop.workBudgetMs, part;
        do { part=steps.next(); } while(!part.done&&performance.now()<until);
        if(part.done){pendingWalk=null;applyRoute(w,retry,part.value);refreshBar();return;}
        if(window.scheduler&&window.scheduler.postTask)window.scheduler.postTask(advance);
        else setTimeout(advance,0);
      }
      advance();return true;
    }
    var r = null; try { r = LN.path(l.lon, l.lat, w[0], w[1]); } catch (e) { console.error(e); }
    return applyRoute(w,retry,r);
  }
  function applyRoute(w,retry,r){
    if (!r || !r.length) { if (!retry) { st.path = w; st.path.goal = w; } return false; }
    var first = r[0]; first.next = r.slice(1); first.goal = w; first.rerouted = !!retry; st.path = first;
    if (r.length > 1) UI.toast(retry ? '물가를 따라 둘러 가는 길을 다시 잡았습니다.' : '곧장 가면 물에 막혀, 뭍으로 둘러 가는 길을 잡았습니다 (굽이 ' + r.length + '번).', 'land', 3500);
    return true;
  }
  L.routeTo = function (lon, lat) { if (!st) return false; st.dir = null; var ok = routeTo([lon, lat]); st.paused = false; refreshBar(); return ok; };   // 시험·자동 탐험에서 그곳까지 걷게 한다
  var kiCache = null, kiKey = '', FF = null, labelW = {};
  function fontFam() { return FF || (FF = getComputedStyle(document.body).fontFamily); }
  function knownInland() {
    var s = S(), key = s.known.length + ':' + s.date.y;
    if (kiCache && kiKey === key) return kiCache;
    kiKey = key;
    var set = {}; s.known.forEach(function (id) { set[id] = 1; });
    kiCache = G.CITY_DATA.filter(function (c) { return set[c.id] && R.cityExists(c); });
    return kiCache;
  }
  function cityAt(x, y) {
    var best = null, bd = Infinity;
    knownInland().forEach(function (c) {
      var mark = st.cityMarks && st.cityMarks[c.id], label = mark && mark.label;
      var p = mark && mark.anchorX != null ? [mark.anchorX, mark.y] : toScreen(c.lon, c.lat);
      var d = Math.pow(p[0] - x, 2) + Math.pow(p[1] - y, 2);
      var hit = d <= Math.pow(mark && mark.boxes ? 24 : Math.max(24, G.CityIcon.metrics(c, 1.15).radius + 5), 2);
      if (G.CityIcon.hit && G.CityIcon.hit(mark, x, y)) hit = true;
      if (label && x >= label[0] && x <= label[0]+label[2] && y >= label[1] && y <= label[1]+label[3]) hit = true;
      if (hit && d < bd) { bd = d; best = c; }
    });
    return best;
  }
  function pointLandmarks() {
    return G.DiscoveryIcon.visible().filter(function (d) { return d.id !== 'greatwall'; });
  }
  function landmarkAt(x, y, margin, visible) {
    var d = G.DiscoveryIcon && G.DiscoveryIcon.at(visible || pointLandmarks(), toScreen, x, y, 1.15, st.cam.zoom, 0, margin);
    if (d) return { place: d, point: G.DiscoveryIcon.layout(d,1.15,st.cam.zoom).point };
    var point = G.GreatWall.hit(x, y, margin == null ? 3 : margin);
    return point && { place: G.DISC.greatwall, point: point };
  }
  function cityNear() { var s = S(), l = s.loc, best = null, bd = 0.3; G.CITY_DATA.forEach(function (c) { if (Math.abs(c.lat - l.lat) >= bd || !R.cityExists(c)) return; var d = G.Geo.dist(l.lon, l.lat, c.lon, c.lat); if (d < bd) { bd = d; best = c; } }); return best; }
  function atBase() { var s = S(), l = s.loc, b = l.base; return G.Geo.dist(l.lon, l.lat, b.lon, b.lat) < (b.type === 'ship' ? 0.45 : 0.3); }
  function promptWait() { return ((((G.BALANCE || {}).cityEntryPrompt || {}).cooldownMs) || 5000); }
  function promptClock() { return Date.now(); }
  function cityPromptCooling(c) { return !!(c && st.cityPromptUntil && promptClock() < (st.cityPromptUntil[c.id] || 0)); }
  function coolCityPrompt(c) {
    st.cityPromptUntil = st.cityPromptUntil || {};
    st.cityPromptUntil[c.id] = promptClock() + promptWait();
  }
  /** 탐험대가 도시 곁에 닿으면 성 안으로 들어갈지 묻는다. */
  async function offerEnterCity(c) {
    if (!c || st.busy || UI.busy() || cityPromptCooling(c)) return false;
    st.busy++;
    var v = null;
    try {
      v = await UI.ask(c.name + ' 성문에 도착했습니다. 도시로 들어가시겠습니까?', [
        { label: '들어간다', value: 1 }, { label: '지나간다', value: 0 }
      ], G.Scenes.mateSpeaker('first'));
    } catch (e) { console.error(e); }
    st.busy = Math.max(0, st.busy - 1);
    if (!st.alive || G.Game.scene !== L) return false;
    if (!v) { coolCityPrompt(c); if (cityAskMode() === 'stop') st.cityPromptBlock = c.id; return false; }   // 멈췄을 때만 묻기: 거절하면 그 성문 곁을 떠날 때까지 다시 묻지 않는다
    return enterCity(c);
  }
  function cityAskMode() { return G.Ctrl ? G.Ctrl.portAsk() : 'ask'; }
  /** 알림만: 성문 곁에 들어설 때 한 번, 창 없이 알린다 (Enter·「도시에 들어간다」로 들어간다) */
  function noteCity(c) {
    var nu = st.cityNoteUntil || (st.cityNoteUntil = {});
    if (st.cityNoted === c.id || promptClock() < (nu[c.id] || 0)) return;
    st.cityNoted = c.id; nu[c.id] = promptClock() + promptWait();
    UI.toast(c.name + ' 성문 곁입니다 — ' + G.Keys.label('confirm') + '나 「도시에 들어간다」 단추로 들어갑니다', 'castle', 3600);
  }
  function checkCityPrompt() {
    var c = cityNear();
    if (!c) { st.cityPromptBlock = null; st.cityNoted = null; return; }
    if (st.cityPromptBlock != null) {
      if (st.cityPromptBlock === c.id) return;
      st.cityPromptBlock = null;
    }
    // 설정 「입항·성문 물음」: 알림만(기본)이면 창 없이 알리고, 멈췄을 때만이면 탐험대가 섰을 때만 묻는다
    var mode = cityAskMode();
    if (mode === 'ask' || (mode === 'stop' && st.paused)) { if (!cityPromptCooling(c)) offerEnterCity(c); return; }
    if (st.cityNoted !== c.id) noteCity(c);
  }

  // ---------------------------------------------------------------- loop
  L.update = function (dt) {
    if (!st || !st.alive) return;
    var here = st, steps = Math.max(1, Math.ceil(dt / G.FX.loop.maxDt));
    var stepDt = dt / steps, frame = here.rframe = (here.rframe || 0) + 1;
    var idle = here.busy > 0 || UI.busy();
    function current() { return st === here && here.alive && here.rframe === frame; }
    function drawFrame() {
      if (!current()) return;
      var quake = G.Quake && G.Quake.active();
      if (idle && frame % 3 !== 0 && !quake) return;              // 대화 중에는 20fps (땅이 흔들리는 동안은 매 장면)
      if (here.paused && !idle && frame % 2 !== 0 && !quake) return; // 멈춰 있을 때는 30fps
      render();
      if (here.wildlifeCharge && here.t >= here.wildlifeCharge.until) finishCharge(true);
    }
    function advance() {
      while (steps > 0 && current()) {
        steps--;
        var start = performance.now(), result = stepLand(stepDt);
        if (result && result!==true && !steps && performance.now()-start>=G.FX.loop.workBudgetMs && !UI.busy()) return;
        if (!result) return;
        if (result !== true && steps > 0) {
          // 평소의 하루 정산 뒤에는 남은 걸음까지 그린다. 대화로 다음 차례까지 기다리면 그 자리에서 그친다.
          var timer = setTimeout(function () { timer = null; drawFrame(); }, 0);
          result.then(function () {
            if (timer === null) return;
            clearTimeout(timer);
            if (document.hidden || here.paused || here.busy || UI.busy()) drawFrame();
            else advance();
          }).catch(function (e) { console.error(e); });
          return;
        }
      }
      drawFrame();
    }
    advance();
  };
  function stepLand(dt) {
    watchBusy();
    var s = S(), l = s.loc;
    if (!l || l.mode !== 'land' || !l.base) return;   // 장면을 바꾸는 사이(도시로 들어가는 중·불러오기) 한 장면만큼 위치가 뭍이 아닐 수 있다
    st.t += dt;
    var px0 = l.lon, py0 = l.lat, daysMoved = 0, day;
    var weatherDays = !st.busy && !UI.busy() ? dt * (st.paused ? 1 : st.speed) / DAY_SEC : 0;
    if (!st.paused && !st.busy && !UI.busy()) pointerTurn(dt);
    if (!st.paused && !st.busy && !UI.busy() && (st.path || st.dir)) {
      if (!walkable(l.lon, l.lat)) { var lp1 = landPoint(l.lon, l.lat); l.lon = lp1[0]; l.lat = lp1[1]; }   // 물 위에 서 있으면(옛 저장·지도 경계) 먼저 뭍으로 — 끼여서 못 움직이지 않게
      var days = dt * st.speed / DAY_SEC; daysMoved = days;
      var terr = G.Geo.terrain(l.lon, l.lat), tv = (TERR[terr] || TERR.grass).spd;
      var mk = G.Mounts.speed(MT(), terr, l.party);
      var v = tv * mk * (1 + R.skill('ops') * 0.1) * (s.fleet.fatigue > 70 ? 0.7 : 1) * (l.party > 20 ? 0.9 : 1) * (st.fastDays > 0 ? 1.45 : 1) * (G.Disaster ? G.Disaster.slow(l.lon, l.lat) : 1);   // 재해의 자취 안에서는 느리다
      if(G.Disaster)v*=G.Disaster.travelSlow(l);
      if(G.Rain)v*=G.Rain.landEffect().speed;
      var riverEffect=G.Hydro&&G.Hydro.ready?G.Hydro.landEffect(l.lon,l.lat):null;
      if(riverEffect&&riverEffect.river)v*=riverEffect.speed;
      st.mk = mk;
      var stepLen = v * days;
      if(G.Hydro&&G.Hydro.ready){var moveDir=st.dir;if(!moveDir&&st.path){var tx=G.Geo.wrapLon(st.path[0]-l.lon),ty=st.path[1]-l.lat,tl=Math.hypot(tx,ty);if(tl)moveDir=[tx/tl,ty/tl];}if(moveDir)stepLen=G.Hydro.landStep([l.lon,l.lat],moveDir,stepLen,riverEffect&&riverEffect.river?riverEffect.speed:1);}
      if (st.dir) {
        var mx = l.lon + st.dir[0] * stepLen, my = l.lat + st.dir[1] * stepLen;
        if (walkSegment([l.lon,l.lat],[mx,my])) { l.lon = G.Geo.wrapLon(mx); l.lat = my; l.heading = Math.atan2(st.dir[1], st.dir[0]); }
        else { st.dir = null; st.paused = true; refreshBar(); UI.toast('물가에 막혀 더 나아갈 수 없습니다.', 'land'); }
      } else {
      var dx = G.Geo.wrapLon(st.path[0] - l.lon), dy = st.path[1] - l.lat, d = Math.hypot(dx, dy);
      if (d <= stepLen && !walkSegment([l.lon,l.lat],st.path)) {
        st.path=null;st.paused=true;refreshBar();UI.toast('지금은 강을 건널 수 없습니다. 다리나 나루를 찾으십시오.','land');
      } else if (d <= stepLen) {
        l.lon = st.path[0]; l.lat = st.path[1];
        var nxt = st.path.next;   // 물을 둘러 가는 길(routeTo)의 다음 굽이
        if (nxt && nxt.length) { var np = nxt[0]; np.next = nxt.slice(1); np.goal = st.path.goal; np.rerouted = st.path.rerouted; st.path = np; }
        else { st.path = null; st.paused = true; refreshBar(); arrive(); }
      }
      else {
        var nx = l.lon + dx / d * stepLen, ny = l.lat + dy / d * stepLen;
        // 목표에 얼마나 다가갔는지 적어 두고, 제자리를 맴돌면 멈춘다
        if (st.goalRef !== st.path) { st.goalRef = st.path; st.bestD = d; st.wander = 0; st.slideSide = 0; }
        if (d < st.bestD - 0.03) { st.bestD = d; st.wander = 0; } else st.wander += stepLen;
        if (walkSegment([l.lon,l.lat],[nx,ny])) { l.lon = G.Geo.wrapLon(nx); l.lat = ny; l.heading = Math.atan2(dy, dx); }
        else if (st.wander > Math.max(0.8, Math.min(2.0, st.bestD * 0.6)) || !slideAround(Math.atan2(dy, dx), stepLen)) {
          // 막히면 한 번은 뭍길을 다시 찾아 둘러 간다 (js/world/landnav.js)
          var goal = st.path.goal || st.path, again = !st.path.rerouted && routeTo([goal[0], goal[1]], true);
          if (!again) { st.path = null; st.paused = true; refreshBar(); UI.toast('물가에 막혀 더 나아갈 수 없습니다. 다른 쪽으로 돌아가 보십시오.', 'land'); }
        }
      }
      }
      if (!st.trail.length || G.Geo.dist(st.trail[st.trail.length - 1][0], st.trail[st.trail.length - 1][1], l.lon, l.lat) > 0.02) {
        st.trail.push([l.lon, l.lat, st.t, G.TerrainArt&&G.TerrainArt.trailSoilAt(l.lon,l.lat)]);
        if (st.trail.length > 400) st.trail.shift();
      }
      st.dayAcc += days;
      if (G.TownLight) s.cityHour = G.TownLight.wrap(G.TownLight.hour(s) + days * 24);
      if (st.dayAcc >= 1) { st.dayAcc -= 1; day = runDay(); }
    }
    if (G.Disaster && s.loc === l && weatherDays && G.Disaster.travelStep(weatherDays, px0, py0, daysMoved > 0 && (l.lon !== px0 || l.lat !== py0))) refreshHud();
    if ((l.lon !== px0 || l.lat !== py0) && G.Hydro&&G.Hydro.ready) G.Hydro.movedLand(s,[px0,py0],[l.lon,l.lat]);
    if (l.lon !== px0 || l.lat !== py0) {
      refreshCampButton(l);
      G.State.surveyChart(l.lon, l.lat, 0.6 + R.skill('survey') * 0.2 + G.Mounts.scout(MT(), l.party));
    }
    animate(dt, px0, py0);
    var dxc = G.Geo.wrapLon(l.lon - st.cam.lon), kc = 1 - Math.exp(-dt * 3);
    st.cam.lon = G.Geo.wrapLon(st.cam.lon + dxc * kc); st.cam.lat += (l.lat - st.cam.lat) * kc;
    // 확대·축소: 목표 쪽으로 부드럽게 (바다와 같은 빠르기)
    if (st.cam.zoomT) {
      var zr = st.cam.zoomT / st.cam.zoom;
      if (Math.abs(zr - 1) < 0.004) { st.cam.zoom = st.cam.zoomT; st.cam.zoomT = 0; }
      else st.cam.zoom *= Math.pow(zr, 1 - Math.exp(-dt * ((G.FX.ship && G.FX.ship.zoomEase) || 12)));
    }
    if (!st.busy && !UI.busy()) checkCityPrompt();
    // 새끼를 되찾으러 쫓아오는 「?」 — 멈춰 서 있어도 다가온다 (js/systems/creatures.js G.Guardian)
    if (G.Guardian && !st.busy && !UI.busy() && G.Guardian.step(dt * st.speed / DAY_SEC, l)) {
      st.busy++; st.path = null; st.dir = null; st.paused = true; refreshBar();
      var gst = st;
      G.Guardian.encounter({ battle: function (nm, n, o) { return landBattle(nm, n, true, o); } })
        .catch(function (e) { console.error(e); }).finally(function () { gst.busy = Math.max(0, gst.busy - 1); if (gst.alive) refreshHud(); });
    }
    // 화면 속 바다의 배들 (경쟁자의 탐험 함대·상선·함대·해적 — 그림만, js/systems/landsea.js)
    if (G.LandSea) { try { G.LandSea.step({ lon: st.cam.lon, lat: st.cam.lat, zoom: st.cam.zoom }, daysMoved, dt, st.dayAcc, [l.lon, l.lat]); } catch (e) { console.error(e); } }
    return day || true;
  }
  /* 걸음 리듬: 간 거리(화면 px)를 걸음 폭으로 나눠 걸음 주기를 돌린다 — 빨리 가면 걸음도 빨라지지만 FX.party.maxStepHz를 넘지 않는다.
     멈추면 대원들이 모이고(gather), 짐승은 풀을 뜯는다. 발밑에서는 지형마다 먼지·눈·풀잎이 인다 */
  // 같은 물가 판정으로 각 대원의 발 위치를 읽고, 물가부터 강 가운데까지 잠기는 깊이를 잇는다.
  function expeditionWade(lon, lat) {
    var hydro = G.Hydro, look = G.FX.party.wading;
    if (!look || !hydro || !hydro.ready) return null;
    var e = hydro.landEffect(lon, lat), river = e.river;
    if (!river || !e.allowed || e.bridge || e.frozen || river.signed >= 0) return null;
    var channel = U.clamp(-river.signed / river.half, 0, 1);
    var depth = U.clamp((river.depth || look.creekDepth) / look.kneeDepth, 0, 1);
    var immersion = depth * channel * (2 - channel);
    return { immersion: immersion, shorePx: -river.signed * st.cam.zoom, flow: river.flow,
      effort: Math.min(1, .34 + .32 * (1 - e.speed) + .42 * immersion) };
  }
  // 실제 진행 방향의 고도차와 그 자리에 적용되는 지형을 읽어 보행 자세에 쓴다.
  function readGround(view, kind, lon, lat, head, dt, walking, speed, water) {
    var fx = G.FX.party, cfg = fx.effort, sample = cfg.probe;
    if (!view.ground || walking && (st.t >= view.next || Math.cos(head - view.head) < fx.pose.turnSample)) {
      var x = Math.cos(head) * sample, y = Math.sin(head) * sample;
      view.slope = 0;
      if (G.Terrain && G.Terrain.ready) {
        var a = G.Terrain.sample(lon - x, lat - y).elevation;
        var b = G.Terrain.sample(lon + x, lat + y).elevation;
        var rise = (b - a) * fx.pose.gradeScale / (2 * sample);
        view.slope = Math.sign(rise) * U.clamp((Math.abs(rise) - cfg.grade[0]) / (cfg.grade[1] - cfg.grade[0]), 0, 1);
      }
      view.ground = G.Geo.terrain(lon, lat);
      view.next = st.t + cfg.sampleEvery;
      view.head = head;
    }
    if (!walking) view.next = 0;
    return G.ExpeditionFormation.motion(view, kind, view.ground, water ? 0 : view.slope, water,
      S().fleet.fatigue, walking, speed, st.fastDays > 0, dt);
  }
  function animate(dt, px0, py0) {
    var l = S().loc, z = st.cam.zoom;
    var dx = G.Geo.wrapLon(l.lon - px0) * z, dy = (l.lat - py0) * z, moved = Math.hypot(dx, dy);
    if (moved > 60) moved = 0;                                  // 순간 이동(도시에서 다시 나올 때)
    var s = G.ExpeditionFormation.mapSize(l, z), kind = G.ExpeditionFormation.variant(l);
    st.pxs = (st.pxs || 0) + (moved / Math.max(dt, 1e-3) - (st.pxs || 0)) * Math.min(1, dt * 3);
    var motion = readGround(st.effort || (st.effort = {}), kind === 'porter' ? 'foot' : kind,
      l.lon, l.lat, moved ? Math.atan2(dy, dx) : l.heading, dt, moved > .02, st.pxs, expeditionWade(l.lon, l.lat));
    st.gph += G.ExpeditionFormation.advance(motion, moved / s, dt);
    st.gdist += moved / s;
    st.movT = moved > 0.02 ? 0.3 : Math.max(0, (st.movT || 0) - dt);
    var mv = st.movT > 0;
    if (G.Audio && G.Audio.travel) {
      var travelKind = MT().id === 'wagon' ? 'wagon' : MT().id === 'horse' ? 'horse' : motion.running ? 'run' : 'walk';
      G.Audio.travel(travelKind, mv ? Math.min(1, 0.25 + (st.pxs || 0) / 80) : 0);   // 숨소리·말발굽·마차 바퀴
    }
    if (G.Audio && G.Audio.amb && Date.now() >= (st.ambAt || 0)) {   // 배경 소리: 땅에 따라 새·밀림 · 야영하는 밤엔 부엉이 · 가끔 짐승·새 소리 (0.4초마다)
      st.ambAt = Date.now() + 400;
      var aTerr = G.Geo.terrain(l.lon, l.lat), wet = aTerr === 'jungle' && G.Rain && G.Rain.raining('land'), cold = /snow|tundra|ice|desert/.test(aTerr);
      G.Audio.amb({ meadow: !st.camping && /grass|steppe|mountain/.test(aTerr) ? 1 : 0, forest: !st.camping && aTerr === 'forest' ? 1 : 0,
        jungle: aTerr === 'jungle' && !wet ? 1 : 0, jungle_rain: wet ? 1 : 0, night: st.camping && !cold && aTerr !== 'jungle' ? 1 : 0 });
      if (G.Audio.wild) G.Audio.wild(aTerr, { beasts: G.EventFx && G.EventFx.beastsHere ? G.EventFx.beastsHere() : null, mount: MT().id, camping: !!st.camping });
    }
    st.gather += ((mv ? 0 : 1) - st.gather) * Math.min(1, dt * (mv ? 5 : 1.1));
    if (Math.abs(dx) > moved * 0.3 && moved > 0.02) st.face = dx > 0 ? 1 : -1;
    G.Party.age(st.pfx, dt);
  }
  /** 물가에 막히면 물가를 따라 비켜 걷는다 (한쪽으로 정하면 그쪽을 고집해 오락가락하지 않는다) */
  function slideAround(h, len) {
    var l = S().loc, side = st.slideSide || 1;
    for (var a = 1; a <= 8; a++) {
      for (var k = 0; k < 2; k++) {
        var sg = k === 0 ? side : -side, h2 = h + sg * a * 0.22;
        var x2 = l.lon + Math.cos(h2) * len * 0.85, y2 = l.lat + Math.sin(h2) * len * 0.85;
        if (walkSegment([l.lon,l.lat],[x2,y2])) { st.slideSide = sg; l.lon = G.Geo.wrapLon(x2); l.lat = y2; l.heading = h2; return true; }
      }
    }
    return false;
  }
  function arrive() {
    var c = cityNear(), go = st.goCity; st.goCity = null;
    if (go && c === go) { enterCity(c); return; }
    if (!c && atBase()) UI.toast(S().loc.base.type === 'ship' ? '배가 기다리는 곳에 돌아왔다.' : '출발한 도시에 돌아왔다.', 'anchor');
  }

  async function runDay() {
    var s = S(), l = s.loc, f = s.fleet;
    st.busy++;
    try {
      var msgs = G.Game.newDay();
      l.days++;
      var terr = G.Geo.terrain(l.lon, l.lat), T = TERR[terr] || TERR.grass;
      var mt = MT(), M = G.Mounts;
      if(G.Hydro&&G.Hydro.ready)G.Hydro.landDay(s,msgs);
      payDay(msgs, terr);
      // 피로: 걸음의 피로는 탈것이 덜어 주고, 추위는 털옷·썰매가 조금 덜어 준다
      var landFat = G.SkillCombos ? G.SkillCombos.factor('landFatigue') : 1;
      if (terr === 'mountain') landFat *= 1 - R.inventionBonus('leo_parachute', 'mountain');
      f.fatigue = U.clamp(f.fatigue + ((1.4 + (T.thirst ? 0.6 : 0)) * M.fatigue(mt, terr, l.party) + (T.cold ? 1 : 0) * M.cold(mt, l.party)) * landFat - R.skill('ops') * 0.3, 0, 100);
      f.fatigue = Math.max(0, f.fatigue - R.skillRead('cook') * ((((G.BALANCE || {}).crewCare || {}).landCook) || 0.15) - R.inventionBonus('leo_spit', 'fatigue'));   // 요리: 야영지 끼니
      if(G.Rain)G.Rain.landDay(msgs,terr,false);
      // 알맞지 않은 땅에서는 짐승을 잃는다
      var rk = M.risk(mt, terr);
      if (rk > 0 && mt.n > 0 && U.chance(Math.min(0.5, rk * (1 + mt.n / 8)))) {
        mt.n--; msgs.push({ icon: 'skull', text: M.lossText(mt.id, terr) + (mt.n > 0 ? ' (남은 ' + M.get(mt.id).name + ' ' + mt.n + ')' : '') });
        if (mt.n <= 0) { msgs.push({ icon: 'boot', text: '이제 모두 걸어서 간다.' }); l.mount = { id: 'walk', n: 0 }; }
      }
      var sickK = G.SkillCombos ? G.SkillCombos.factor('landSick') : 1;
      if (T.sick && U.chance((0.04 - R.skill('med') * 0.01) * (st.herbs > 0 ? 0.3 : 1) * sickK)) { var sk = U.ri(1, 2); l.party = Math.max(0, l.party - sk); f.crew = Math.max(0, f.crew - sk); if (f.crew <= 0) st.deathCause = 'illness'; msgs.push({ icon: 'skull', text: '열병으로 대원 ' + sk + '명을 잃었다.' }); }
      G.State.revealChart(l.lon, l.lat, scoutRadius(0.6 + R.skill('survey') * 0.2 + G.Mounts.scout(MT(), l.party)));
      // discover inland cities
      var cityRadius = scoutRadius(0.8);
      G.CITY_DATA.forEach(function (c) { if (!R.cityExists(c) || s.known.indexOf(c.id) >= 0) return; if (G.Geo.dist(l.lon, l.lat, c.lon, c.lat) < cityRadius) { s.known.push(c.id); UI.toast('새로운 도시 「' + c.name + '」' + U.jx(c.name, '을/를') + ' 발견했다!', 'castle', 4000); G.Fame.add('ex', 5); } });
      msgs.forEach(function (m) { UI.toast(m.text, m.icon, null, m.history ? { record: 'history', historyType: m.historyType, img: m.img, date: m.recordDate } : null); });
      refreshHud();
      if (G.Quest && G.Quest.showNotes) await G.Quest.showNotes();   // 기한을 넘긴·거둬들인 조합 의뢰 (js/systems/quest.js)
      // 자연재해: 지진·화산·산사태·쓰나미·홍수가 탐험대를 덮친다 (js/systems/disaster.js)
      var beforeDisasterCrew = f.crew;
      if (G.Disaster) { await G.Disaster.land({ spend: spendDays, dailyCost: function () { return dailyCost(); }, mount: MT, refresh: refreshHud }); if (l.party <= 0 || f.crew <= 0) { await UI.say('탐험대가 전멸했다...', {}); if (f.crew <= 0) { st.busy = Math.max(0, st.busy - 1); await G.Family.retire(true, beforeDisasterCrew > 0 ? 'disaster' : (st.deathCause || 'abandoned')); return; } l.party = 0; await returnToBase(true); st.busy = Math.max(0, st.busy - 1); return; } }
      // discoveries
      var chk = G.Disc.checkLand(l.lon, l.lat);
      for (var i = 0; i < chk.hits.length; i++) {
        var d = chk.hits[i];
        var pzd = G.Games.puzzleDue ? G.Games.puzzleDue(d) : G.Games.puzzleKind ? G.Games.puzzleKind(d) : null;   // 어느 장치로 잠겼는지는 js/games/puzzle.js
        if (pzd === 'rest') await UI.say(G.Games.puzzleRestLine(d), G.Scenes.mateSpeaker('surveyor'));   // 얼마 전에 장치를 풀었다 — 이곳은 부서져 있다
        else if (pzd) {
          if (G.Games.pz3) G.Games.pz3.warm(pzd, d);
          await UI.say(G.Games.puzzleLine ? G.Games.puzzleLine(d) : '제독, 이 유적 안쪽에 무언가 있습니다. 하지만 장치로 굳게 잠겨 있군요...', G.Scenes.mateSpeaker('surveyor'));
          var ok = await G.Games.puzzle(d);
          if (!ok) { await UI.say('장치를 풀지 못했다. 다음에 다시 와 보자.', {}); continue; }
        } else await UI.say(landLine(d), G.Scenes.mateSpeaker('surveyor'));
        await G.Disc.find(d, 'land');
      }
      if (chk.hits.length && G.Pace) G.Pace.mark();   // 발견도 큰 사건 — 뒤의 우연한 사건을 늦춘다
      // 두고 온 유물을 가지러 왔다
      var lefts = G.Disc.leftHere('land', l.lon, l.lat);
      for (var li = 0; li < lefts.length; li++) await G.Disc.pickupLeft(lefts[li]);
      refreshApostleButton();
      if (G.TreasureHunt) G.TreasureHunt.onLand(l.lon, l.lat);   // 조합의 보물 지도: 가까운 곳에서 길만 일러 준다
      if (!(G.Arslan && G.Arslan.inChapter())) {
        // 사라진 왕녀: 홍해 요새에 다가가면 수비대가 막아선다 (js/systems/princess.js)
        // 탁군 땅: 도원의 세 형제 (js/systems/legends.js)
        if (G.Legend) await G.Legend.onLand(l.lon, l.lat);
        // 세계수의 엘프: 북방의 숲에서 우연히 마주치고, 이긴 엘프는 30일 뒤 따라가겠다며 다시 나타난다 (js/systems/creatures.js G.Elves)
        if (G.Elves) await G.Elves.onLand(l.lon, l.lat, { stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });
        if (G.Tale) await G.Tale.onLand(l.lon, l.lat, { stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });   // 옛이야기의 아가씨들: 프랑스 숲의 신데렐라·백설공주 (js/systems/fairytales.js)
        if (G.LittlePrince) G.LittlePrince.onLand(l.lon, l.lat);   // 별에서 온 소년의 지도: 사막 속 숨은 우물
        if (G.Mowgli) await G.Mowgli.onLand(l.lon, l.lat, { stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });   // 정글북: 델리 근처 숲의 바나나 도둑과 모글리 (js/systems/junglebook.js)
        if (G.Newton) await G.Newton.onLand(l.lon, l.lat, { stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });   // 뉴턴과 사과: 링컨셔 울즈소프의 과수원 (js/systems/newton.js)
        if (G.Santa) await G.Santa.onLand(l.lon, l.lat, { stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); }, refresh: refreshHud });   // 산타클로스 마을: 성탄 전야의 썰매 여행 (js/systems/santa.js)
        if (G.Beauty) await G.Beauty.onLand(l.lon, l.lat, { stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });   // 미녀와 야수: 장미를 지니고 보르네오 밀림을 걸으면 짐승 가면의 사내 (js/systems/beautybeast.js)
        if (G.Afr17) await G.Afr17.onLand(l.lon, l.lat, { stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });   // 쿠바 왕국: 카사이 너머 샤암 왕의 궁정과 직녀 카샤 (js/systems/africa17.js)
        if (G.Imjin) await G.Imjin.onLand(l.lon, l.lat, { battle: function (nm, n, o) { return landBattle(nm, n, false, o); }, stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });   // 임진왜란: 동래 성문 밖·탄금대·곽재우·행주산성 (js/systems/imjin.js)
        if (G.Horan) await G.Horan.onLand(l.lon, l.lat, { battle: function (nm, n, o) { return landBattle(nm, n, false, o); }, stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });   // 정묘·병자호란: 용골산성·남한산성·백마산성 (js/systems/horan.js)
        if (G.Houjin) await G.Houjin.onLand(l.lon, l.lat, { battle: function (nm, n, o) { return landBattle(nm, n, false, o); }, stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });   // 허투알라의 칸 (js/systems/houjin.js)
        if (G.Sekigahara) await G.Sekigahara.onLand(l.lon, l.lat, { battle: function (nm, n, o) { return landBattle(nm, n, false, o); }, stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });   // 세키가하라의 들판 (js/systems/sekigahara.js)
        if (G.Princess) await G.Princess.onLand({ battle: function (nm, n, o) { return landBattle(nm, n, false, o); }, stop: function () { st.path = null; st.dir = null; st.paused = true; refreshBar(); } });
      }
      // 정찰대: 가까운 발견물을 알아채고 지도에 표식을 남긴다
      var sensed = G.Explore.sense('land', l.lon, l.lat, scoutRadius(Math.max(st.scoutBoost || 1, 1 + G.Mounts.scout(MT(), l.party))));
      st.scoutBoost = 0;
      if (sensed.length) { await G.Explore.report(sensed, l.lon, l.lat, 'land'); st.marks = null; }
      if (st.herbs > 0) st.herbs--;
      if (st.fastDays > 0) st.fastDays--;
      // random encounters (지형마다 다른 사건이 먼저 일어날 수 있다)
      if (U.chance(0.1 * (G.Hell ? G.Hell.k('landEvent') : 1)) && (!G.Pace || G.Pace.ok()) && !(G.Tutorial && G.Tutorial.quiet && G.Tutorial.quiet())) {   // 헬: 뭍의 만남이 잦다   // 앞 사건과 실제 시간 간격(G.Pace)
        if (G.JourneyEv && await G.JourneyEv.landDay(terr, { dailyCost: function () { return dailyCost(terr); }, refresh: refreshHud })) { /* 하늘과 날씨의 드문 사건 — 별똥별·메뚜기떼·혹서·혹한… (js/systems/journeyev.js) */ }
        else {
          var tk = 'terr:' + terr, te = U.chance(0.55) && (!G.Pace || G.Pace.ok(tk, { noGap: true })) && await terrainEvent(terr);
          if (te) { if (G.Pace) G.Pace.mark(tk); } else await encounter(terr);
        }
      }   // 튜토리얼에서는 우연한 만남을 재운다
      if (l.party <= 0 || f.crew <= 0) { await UI.say('탐험대가 전멸했다...', {}); if (f.crew <= 0) { st.busy = Math.max(0, st.busy - 1); await G.Family.retire(true, st.deathCause || 'abandoned'); return; } l.party = 0; await returnToBase(true); }
    } catch (e) { console.error(e); }
    st.busy = Math.max(0, st.busy - 1);
  }
  L.runDay = runDay;   // 시험에서 하루를 바로 돌린다
  /** 멈춤 감시 (2026-11-19 동식물 QA 100판: 619번 가운데 7번, 창도 없이 하루가 끝나지 않아 탐험대가 멈춰 있었다 — 원인 미확인).
      st.busy가 남아 있는데 창(UI.busy)도, 그림 기다림(G.Img.busy)도 없이 BUSY_STUCK초가 지나면 풀어 주고 콘솔에 남긴다. 음수가 된 busy도 0으로 */
  var BUSY_STUCK = 45, busyAt = 0;
  function watchBusy() {
    if (st.busy < 0) { console.warn('[육상 탐험] busy가 음수(' + st.busy + ')라 0으로 돌림'); st.busy = 0; }
    if (!st.busy || UI.busy() || (G.Img && G.Img.busy && G.Img.busy())) { busyAt = 0; return; }
    var now = Date.now(); if (!busyAt) { busyAt = now; return; }
    if (now - busyAt > BUSY_STUCK * 1000) { console.warn('[육상 탐험] 창 없이 ' + BUSY_STUCK + '초 넘게 멈춰 있어 풀었다 (busy ' + st.busy + ')'); st.busy = 0; busyAt = 0; refreshBar(); }
  }
  function landLine(d) {
    var pet = G.AnimalEncounter && G.AnimalEncounter.petGroup(d);
    if (pet) return pet === 'bird' ? '제독, 저 새가 우리 가까이 내려앉습니다. 사람을 익숙하게 보는 모양입니다.' :
      pet === 'monkey' ? '제독, 앞을 지나가던 원숭이가 멈춰 서서 우리를 살핍니다.' :
      '제독, 저 녀석이 사람을 알아보고 다가오네요. 잠깐 멈춰 볼까요?';
    if (d.cat === 'nature') return '제독, 저 경치를 보십시오! 이런 곳이 있었다니...';
    var pk = G.Disc.plantKind ? G.Disc.plantKind(d) : null;   // 식물: 「이상한 생물이 있습니다! 조심하십시오!」가 아니라 (2026-10-29)
    if (pk) return ({ tree: '제독, 저 앞에 처음 보는 나무가 서 있습니다! 가까이 가 보시지요.', fruit: '제독, 저기 처음 보는 열매가 열린 나무가 있습니다! 가까이 가 보시지요.',
      flower: '제독, 저기 처음 보는 꽃이 피어 있습니다! 가까이 가 보시지요.', cactus: '제독, 저기 처음 보는 선인장이 있습니다! 가시를 조심하십시오.', fungus: '제독, 저 고목 밑동에 처음 보는 버섯이 있습니다!' })[pk];
    if (d.cat === 'creature') return '제독, 저기 이상한 생물이 있습니다! 조심하십시오!';
    if (d.cat === 'people') return '제독, 처음 보는 사람들입니다. 적의는 없어 보입니다.';
    return '제독! 찾았습니다! 저것이 틀림없습니다!';
  }
  async function encounter(terr) {
    var s = S(), l = s.loc, r = U.rand();
    // 같은 만남(원주민·짐승·도적·샘·야영지)은 실제 시간·날수가 지나야 다시 (G.Pace)
    var ek = 'land:' + (r < 0.35 ? 'native' : r < 0.55 ? 'beast' : r < 0.72 ? 'bandit' : r < 0.85 ? 'spring' : 'camp');
    if (G.Pace) { if (!G.Pace.ok(ek, { noGap: true })) return; G.Pace.mark(ek); }
    if (r < 0.35) {
      var nativeSeed = 'native' + Math.floor(l.lon) + ':' + Math.floor(l.lat), nativeSpec = A.nativeSpec(nativeSeed, l.lon, l.lat);
      var who = { name: nativeSpec.localName || '현지 주민', portrait: nativeSpec, lang: 3, li: l.lon < -30 ? 11 : l.lon > 90 ? 12 : 10, minLv: 1 };
      var friend = G.LandKit && G.LandKit.friendly(l.lon, l.lat);   // 육상전에서 포로를 풀어 준 땅 (js/systems/landkit.js)
      var v = await UI.ask(friend ? '원주민 무리를 만났다. 포로를 풀어 준 제독을 알아보고 손을 흔든다.' : '원주민 무리를 만났다. 이쪽을 경계하고 있다.', [{ label: '선물을 준다', value: 'gift' }, { label: '말을 건다', value: 'talk' }, { label: '물건을 바꾼다', value: 'trade' }, { label: '지나간다', value: null }], who);
      if (v === 'trade') { await nativeTrade(who); refreshHud(); return; }
      if (v === 'gift') { await nativeGift(who); refreshHud(); return; }
      else if (v === 'talk') {
        if (U.chance(0.5 + R.skill('speech') * 0.1 + (friend ? 0.4 : 0))) { var d2 = nearHint(); if (d2) { G.Disc.addHint(d2.id, 'native'); await UI.say('(알아듣기 힘든 말이지만) ' + d2.hint, who); } else UI.toast('원주민들이 길을 가르쳐 주었다.', 'compass'); }
        else if (friend) UI.toast('원주민들은 고개를 갸웃하더니, 그래도 웃으며 길을 비켜 주었다.', 'people', 4000);
        else { await UI.say('원주민들이 화가 나서 달려든다!', {}); await landBattle('원주민 전사', foeSize(0.45, 0.95, 8), false, { kind: 'native' }); }
      }
    } else if (r < 0.55) {
      var bz = G.EventFx ? G.EventFx.beastsHere() : null;   // 그 땅의 짐승 (육상전에 나오는 짐승과 같다)
      var fxB = bz ? G.EventFx.show('beast', { animal: bz[1], pack: bz[0], bg: terr }) : null;
      if (G.Audio) { if (G.Audio.beast) G.Audio.beast(bz && bz[1]); else G.Audio.sfx('growl'); }   // 짐승마다 다른 울음 (사자·하이에나·곰…) — js/data/sfxfiles.js beast
      await UI.say(U.pick(['사나운 짐승 떼가 습격해 왔다!', '굶주린 들짐승이 야영지를 덮쳤다!']), {});
      if (fxB) await fxB.stop();
      await landBattle('들짐승', foeSize(0.15, 0.35, 5, 40), true);
    } else if (r < 0.72) {
      await UI.say('도적 떼가 길을 막아섰다! "가진 것을 모두 내놓아라!"', {});
      var v2 = await UI.ask('어떻게 할까?', [{ label: '싸운다', value: 1 }, { label: '돈을 준다', value: 0 }], G.Scenes.mateSpeaker('first'));
      if (v2) await landBattle('도적 떼', foeSize(0.4, 0.9, 10), false, { kind: 'bandit' });
      else { var lost = Math.min(s.player.gold, G.Hell ? G.Hell.cost(Math.round(150 + s.player.gold * 0.08)) : Math.round(150 + s.player.gold * 0.08)); s.player.gold -= lost; UI.toast('도적에게 금화 ' + U.num(lost) + '닢을 주었다.', 'coin'); }   // 바다의 통행료처럼 150 + 가진 돈의 8%
    } else if (r < 0.85) {
      var spring = stow('water', R.dailyUse() * 5);
      await UI.say('맑은 샘을 발견했다! ' + (spring ? '물 ' + spring + '통을 싣고' : '짐칸이 가득해 물만 마시고') + ' 잠시 쉬었다.', {});
      s.fleet.fatigue = Math.max(0, s.fleet.fatigue - 10);
    } else {
      var gold = U.ri(50, 400);
      await UI.say('버려진 야영지에서 금화 ' + gold + '닢이 든 주머니를 주웠다.', {});
      s.player.gold += gold;
    }
    refreshHud();
  }
  /** 적의 수: 탐험대(선원 전원)에 맞춰 잡는다 */
  function foeSize(a, b, lo, hi) { var p = S().loc.party || 10; return U.clamp(Math.round(p * U.rf(a, b)), lo || 3, hi || 400); }
  /** 원주민에게 선물한다: 기뻐하면 식량과 물을 나누어 주고(보급), 때로는 더 얹어 주거나 모닥불 곁에 재워 준다(캠프파이어 — 여관처럼 쉰다) */
  async function nativeGift(who) {
    var s = S(), l = s.loc, f = s.fleet, use = R.dailyUse();
    var cost = Math.round((60 + l.party * 3) / 10) * 10;
    var trinkets = s.player.items.filter(function (it) { var d = G.ITEM[it.id]; return d && d.kind === 'gift' && !d.ring && !R.isProof(it); });
    var opts = [{ label: '자잘한 물건을 건넨다 (금화 ' + U.num(cost) + '닢어치 — 유리구슬·천·칼)', value: 'gold', dis: s.player.gold < cost }]
      .concat(trinkets.slice(0, 4).map(function (it, i) { return { label: '장신구를 건넨다: ' + R.itemName(it), value: 'it' + i, thumb: G.Img.itemSrc(it) }; }))
      .concat([{ label: '그만둔다', value: null }]);
    var v = await UI.ask('무엇을 선물할까? 장신구처럼 귀한 것을 건네면 더 반긴다.', opts, G.Scenes.mateSpeaker('first'));
    if (!v) return;
    var worth;
    if (v === 'gold') { s.player.gold -= cost; worth = 1; }
    else { var it = trinkets[+v.slice(2)]; R.removeItemObject(it); worth = 1.4 + (G.ITEM[it.id].gv || 5) / 25; }
    var pOk = U.clamp(0.72 + R.skill('speech') * 0.06 + (worth - 1) * 0.3 + (G.LandKit && G.LandKit.friendly(l.lon, l.lat) ? 0.15 : 0), 0, 0.97);
    if (!U.chance(pOk)) { UI.toast('원주민들은 선물만 받고 숲으로 사라졌다.', 'people', 4000); return; }
    // 보급: 탐험대 전원이 며칠 먹고 마실 만큼
    var days = Math.round(U.rf(6, 10) * worth), roll = U.rand();
    var extra = roll < 0.28 + (worth - 1) * 0.2, fire = !extra && roll < 0.28 + (worth - 1) * 0.2 + 0.3 + (f.fatigue > 40 ? 0.15 : 0);
    if (extra) days = Math.round(days * 1.8);
    var share = Math.round(use * days), food = stow('food', Math.min(share, Math.ceil(R.free() / 2))), water = stow('water', share);
    G.Fame.add('so', 1);
    if (extra) {
      await UI.say(U.pick(['(손짓으로) 먼 길을 가는 손님이니 넉넉히 가져가라고 한다.', '(웃으며) 선물이 마음에 든 모양이다. 광주리 가득 먹을 것을 내온다.']), who);
    }
    if (food < share || water < share) UI.toast(food || water ? '남은 짐칸에 식량 ' + food + '통과 물 ' + water + '통을 실었다.' : '짐칸이 가득해 식량과 물을 싣지 못했다.', 'bread', 4200);
    else if (extra) UI.toast('추가 보급! 식량과 물을 약 ' + days + '일분씩 얻었다.', 'bread', 4800);
    else UI.toast('원주민들이 기뻐하며 식량과 물을 약 ' + days + '일분씩 나누어 주었다.', 'bread', 4200);
    if (fire) await campfire(who);
    var d = U.chance(fire ? 0.8 : 0.45) ? nearHint() : null;
    if (d) { G.Disc.addHint(d.id, 'native'); await UI.say('(손짓발짓으로) ' + G.Disc.hintText(d), who); UI.toast('단서를 얻었다: 「' + d.name + '」', 'scroll'); }
  }
  /** 캠프파이어: 원주민의 모닥불 곁에서 하룻밤 — 여관에서처럼 피로가 풀리고 몸이 낫는다 */
  async function campfire(who) {
    var s = S(), f = s.fleet, l = s.loc;
    spendDays(1);
    var fat0 = f.fatigue, hp0 = s.player.hp;
    f.fatigue = 0; s.player.hp = 100;
    (s.mates || []).forEach(function (m) { if (m.hurt) m.hurt = Math.max(0, m.hurt - 3); });
    var artKey = 'outcomes/native_campfire';
    await G.Img.preload([artKey]);
    var art = G.Img.get(artKey);
    var cv = art ? A.canvas(art.naturalWidth, art.naturalHeight) : A.canvas(720, 300);
    var win = UI.window({ title: '캠프파이어', icon: 'tent', width: 780, html: '<div class="campfire"><div class="cf-art"></div><div class="cf-text">' +
      U.pick(['원주민들이 모닥불 곁에 자리를 내주었다. 구운 고기와 곡물 죽이 돌고, 북소리에 맞춰 노래가 이어진다.', '밤이 되자 원주민들이 커다란 모닥불을 피웠다. 대원들은 오랜만에 배불리 먹고, 불 곁에서 깊이 잠들었다.', '모닥불 너머로 원주민의 이야기꾼이 조상들의 긴 여행 이야기를 들려준다. 말은 몰라도 대원들의 얼굴이 밝아진다.']) +
      '</div><div class="cf-res">피로 ' + Math.round(fat0) + ' → 0 · 제독 체력 ' + Math.round(hp0) + ' → 100 · 하루가 지났다</div></div>', buttons: [{ label: '날이 밝았다', value: 1, cls: 'navy' }] });
    win.content.querySelector('.cf-art').appendChild(cv);
    var ctx = cv.getContext('2d');
    if (art) G.Img.drawCover(ctx, art, 0, 0, cv.width, cv.height);
    else {
      var t0 = performance.now(), live = true;
      win.result.then(function () { live = false; });
      (function loop() { if (!live) return; drawCampfire(ctx, cv.width, cv.height, (performance.now() - t0) / 1000, l.lon); requestAnimationFrame(loop); })();
    }
    if (G.Audio) G.Audio.sfx('discover');
    await win.result;
    refreshHud();
  }
  /** 모닥불 그림 (밤하늘·불꽃·둘러앉은 그림자) */
  function drawCampfire(x, w, h, t, lon, o) {   // o.desert: 나무 대신 모래 언덕 (별에서 온 소년 — js/systems/littleprince.js)
    var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#070b1e'); g.addColorStop(0.7, '#1a1426'); g.addColorStop(1, '#2a160c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    var rng = U.makeRng(7);
    for (var i = 0; i < 90; i++) { var sx = rng() * w, sy = rng() * h * 0.6, tw = 0.5 + 0.5 * Math.sin(t * 2 + i); x.fillStyle = 'rgba(255,255,240,' + (0.25 + tw * 0.5) * rng() + ')'; x.fillRect(sx, sy, 1.5, 1.5); }
    // 나무 그림자
    x.fillStyle = '#05070c';
    if (o && o.desert) for (var dn = 0; dn < 5; dn++) { var dx0 = rng() * w, dw = 160 + rng() * 200, dh = 26 + rng() * 40; x.beginPath(); x.moveTo(dx0 - dw / 2, h * 0.72); x.quadraticCurveTo(dx0, h * 0.72 - dh * 2, dx0 + dw / 2, h * 0.72); x.fill(); }
    else for (var tr = 0; tr < 7; tr++) { var tx = rng() * w, th = 90 + rng() * 80; x.beginPath(); x.moveTo(tx - 30, h * 0.72); x.lineTo(tx, h * 0.72 - th); x.lineTo(tx + 30, h * 0.72); x.fill(); }
    x.fillRect(0, h * 0.72, w, h);
    var cx = w / 2, cy = h * 0.8, fl = 1 + 0.08 * Math.sin(t * 9) + 0.05 * Math.sin(t * 23);
    var glow = x.createRadialGradient(cx, cy, 5, cx, cy, 260 * fl); glow.addColorStop(0, 'rgba(255,170,70,.55)'); glow.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = glow; x.fillRect(0, 0, w, h);
    // 둘러앉은 사람들 (불빛을 받은 실루엣)
    for (var p = 0; p < 9; p++) {
      var side = p % 2 ? 1 : -1, px = cx + side * (70 + Math.floor(p / 2) * 48), py = cy - 6 + Math.floor(p / 2) * 3, sway = Math.sin(t * 1.6 + p) * 2;
      x.fillStyle = p % 3 === 0 ? '#1e120a' : '#140c06';
      x.beginPath(); x.ellipse(px + sway, py - 26, 11, 20, 0, 0, 7); x.fill(); x.beginPath(); x.arc(px + sway, py - 52, 8, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,150,70,.35)'; x.beginPath(); x.ellipse(px + sway - side * 6, py - 26, 4, 16, 0, 0, 7); x.fill();
    }
    // 장작과 불꽃
    x.fillStyle = '#3a2210'; x.save(); x.translate(cx, cy + 6); x.rotate(0.35); x.fillRect(-34, -4, 68, 8); x.rotate(-0.7); x.fillRect(-34, -4, 68, 8); x.restore();
    x.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 26; k++) {
      var ph = (t * 1.4 + k * 0.137) % 1, fx = cx + Math.sin(k * 12.9 + t * 3) * 16 * (1 - ph), fy = cy - ph * 90 * fl, r = (1 - ph) * 16 + 3;
      x.fillStyle = 'rgba(' + (255) + ',' + Math.round(200 - ph * 150) + ',' + Math.round(80 - ph * 70) + ',' + (0.55 * (1 - ph)) + ')';
      x.beginPath(); x.arc(fx, fy, r, 0, 7); x.fill();
    }
    for (var e = 0; e < 8; e++) { var eph = (t * 0.5 + e * 0.13) % 1; x.fillStyle = 'rgba(255,190,90,' + (1 - eph) + ')'; x.fillRect(cx + Math.sin(e * 7 + t) * 40 * eph, cy - 40 - eph * 160, 2, 2); }
    x.globalCompositeOperation = 'source-over';
  }
  function nearHint() {
    var s = S(), l = s.loc;
    var cand = G.DISCOVERIES.filter(function (d) { return d.how === 'land' && !d.bookOnly && !G.Disc.foundByMe(d.id) && !s.hints[d.id] && G.Disc.available(d) && G.Geo.dist(l.lon, l.lat, d.lon, d.lat) < 12; });
    return cand.length ? U.pick(cand) : null;
  }
  /** 짐 나르는 짐승·마차가 있고 배에 포가 넉넉하면 가벼운 포를 끌고 다닌다 (육상전의 포병) */
  function packGuns() {
    var s = S(), mt = (s.loc && s.loc.mount) || { id: 'walk' };
    var pack = ['wagon', 'donkey', 'llama', 'yak', 'porter', 'camel', 'elephant'].indexOf(mt.id) >= 0 && mt.n > 0;
    return pack && U.sum(s.fleet.ships, function (sh) { return sh.guns.n; }) >= 4;
  }
  function wildlifeView() {
    return { toScreen: toScreen, toWorld: toWorld, zoom: st.cam.zoom,
      cache: st.wildlifeCues || (st.wildlifeCues = Object.create(null)), cover: true, time: st.t,
      stamps: st.wildlifeStamps || (st.wildlifeStamps = { rows: [], feet: Object.create(null) }) };
  }
  function finishCharge(playing) {
    var charge = st.wildlifeCharge;
    if (!charge) return;
    st.wildlifeCharge = null;
    st.busy = Math.max(0, st.busy - 1);
    charge.resolve(playing);
  }
  L.beastCharge = function (ids, source) {
    if (!G.AnimalEncounter || !st || !st.alive || G.Game.scene !== L || !ids.length) return Promise.resolve(true);
    if (st.wildlifeCharge) return st.wildlifeCharge.done;
    var l = S().loc, charge = G.AnimalEncounter.prepareCharge(wildlifeView(), [l.lon, l.lat], source, ids, st.t);
    if (!charge) return Promise.resolve(true);
    st.busy++; st.wildlifeCharge = charge;
    charge.done = new Promise(function (resolve) { charge.resolve = resolve; });
    return charge.done;
  };
  /** 육상전 (부대전 — js/games/landwar.js). o: {kind: native|bandit|beast|garrison, guns, leader: 적 우두머리 이름, hold: 퇴각 판 차례 수, flee: false면 피할 수 없다, winText} */
  async function landBattle(enemyName, n, beasts, o) {
    var s = S(), l = s.loc; o = o || {};
    var kind = o.kind || (beasts ? 'beast' : /원주민/.test(enemyName) ? 'native' : 'bandit');
    if (G.Hell && !o.giant) n = G.Hell.landN(n);   // 헬: 육상 공격자가 더 많다 (힘은 js/games/landwar.js)
    if (kind === 'beast') {
      var guard = o.giant && G.Guardian && G.Guardian.chaser();
      var ids = o.giant ? [o.giant.sheet.replace(/^cb_/, '')] : G.EventFx ? G.EventFx.beastsHere().slice().reverse() : [];
      if (!(await L.beastCharge(ids, guard && guard.approach))) return 'retreat';
    }
    var terr = l.lon != null ? G.Geo.terrain(l.lon, l.lat) : 'grass';
    if (terr === 'sea') terr = 'grass';
    var r = await G.Games.landWar({ enemy: { name: enemyName, kind: kind, n: n, leader: o.leader, beast: o.beast, leaderLook: o.leaderLook, noSpecial: o.noSpecial, giant: o.giant }, party: l.party, terr: terr, guns: o.guns != null ? o.guns : packGuns(), cityId: o.cityId, mountLoot: true, hold: o.hold, flee: o.flee, halt: o.halt, conquest: o.conquest });   // conquest: 점령전은 지휘관 저격만으로 끝나지 않는다
    var lost = l.party - r.left; l.party = Math.max(0, r.left); s.fleet.crew = Math.max(0, s.fleet.crew - lost);
    var res = r.res;
    if (res === 'win') {
      G.Fame.add('bt', kind === 'beast' ? 2 : 5 + (r.leaderDown ? 3 : 0));
      if (kind === 'beast' && !o.giant) {
        var meat = stow('food', R.dailyUse() * U.rf(1.5, 3) * Math.min(3, n / 8));
        // 사냥 전리품: 호랑이 → 호피 · 곰·사자·재규어 → 모피 · 멧돼지·하이에나 → 피혁 — 짐칸에 실어 교역소에서 판다 (js/systems/hunt.js)
        var hide = G.Hunt ? G.Hunt.give(G.Hunt.loot(n, l.lon, l.lat)) : null, ht = G.Hunt ? G.Hunt.text(hide) : '';
        UI.toast((G.Hunt ? G.Hunt.label(l.lon, l.lat) + ' 떼를' : '짐승들을') + ' 물리쳤다! ' + (meat ? '고기로 식량 ' + meat + '통을 얻었다.' : '짐칸이 가득해 고기를 싣지 못했다.') + (ht ? ' ' + ht + '.' : ''), hide && hide.got.length ? 'sack' : 'bread', ht ? 6000 : 4200);
        if (hide && hide.got.length) G.State.log('뭍에서 ' + G.Hunt.label(l.lon, l.lat) + ' 떼를 물리치고 ' + hide.got.map(function (x) { return G.GOOD[x.id].name + ' ' + x.q + '통'; }).join(' · ') + U.jx(hide.got.map(function (x) { return G.GOOD[x.id].name + ' ' + x.q + '통'; }).join(' · '), '을/를') + ' 얻었다.');
      }
      else if (o.winText) UI.toast(o.winText, 'sword');
      else if (o.giant) { /* 거대한 짐승: 전리품은 G.Guardian 이 건넨다 */ }
      else if (kind === 'native') UI.toast('원주민 전사들을 물리쳤다.', 'sword');
      else { var loot = r.spoils && r.spoils.gold != null ? r.spoils.gold : n * U.ri(8, 15); if (!(r.spoils && r.spoils.paid)) s.player.gold += loot; UI.toast('승리했다! (금화 ' + U.num(loot) + '닢)', 'sword'); }
      // 노획한 말: 걷거나 말을 탄 탐험대면 말이 는다 (다른 탈것이면 팔아 금화로)
      var hz = r.spoils && r.spoils.horses;
      if (hz > 0) {
        var mt0 = l.mount || { id: 'walk', n: 0 };
        if (mt0.id === 'walk' || mt0.id === 'horse') { l.mount = { id: 'horse', n: (mt0.id === 'horse' ? mt0.n || 0 : 0) + hz }; setTimeout(function () { UI.toast('적의 말 ' + hz + '마리를 거두었다 — 이제 말이 ' + l.mount.n + '마리.', 'horse', 3800); }, 1400); }
        else { var hg = hz * 40; s.player.gold += hg; setTimeout(function () { UI.toast('적의 말 ' + hz + '마리를 거두어 길가 마을에 팔았다 (금화 ' + hg + '닢).', 'coin', 3800); }, 1400); }
      }
    }
    else if (res === 'lose') { UI.toast('패배했다... 대원 ' + (r.dead) + '명을 잃었다.', 'skull'); s.fleet.fatigue = Math.min(100, s.fleet.fatigue + 20); }
    else if (res === 'truce') UI.toast((o.halt && o.halt.toast) || '싸움이 멈추었다.', 'people', 4200);
    else UI.toast('싸움을 피해 물러났다.', 'boot');
    if (r.back) setTimeout(function () { UI.toast('쓰러졌던 대원 ' + r.back + '명이 치료를 받고 다시 일어섰다.', 'drop', 3800); }, 700);
    if (G.Game.scene === L) refreshHud();
    return res;
  }
  L.landBattle = landBattle;
  L.drawCampfire = drawCampfire;   // 모닥불 그림 — 별에서 온 소년의 캠프파이어 (js/systems/littleprince.js)
  L._test = { encounter: function (t) { return encounter(t); }, terrainEvent: function (t) { return terrainEvent(t); }, nativeGift: function (w) { return nativeGift(w); }, campfire: function (w) { return campfire(w); }, runDay: function () { return runDay(); }, camp: function () { return camp(); } };

  // ---------------------------------------------------------------- actions
  /* 육상 탐험의 하루 경비: 배의 식량·물 대신 금화가 나간다 (G.BALANCE.landCost) */
  function LC() { return (G.BALANCE && G.BALANCE.landCost) || { base: 5, perMan: 1, thirsty: 0.5, unpaidFatigue: 6, desert: 0.25, water: [4, 8] }; }
  function dailyCost(terr) {
    var s = S(), l = s.loc, K = LC(), mt = MT(), M = G.Mounts;
    terr = terr || G.Geo.terrain(l.lon, l.lat); if (terr === 'sea') terr = 'grass';
    var T = TERR[terr] || TERR.grass;
    var mk = (M.use(mt, terr, l.party, 'food') + M.use(mt, terr, l.party, 'water')) / 2;   // 먹이·물을 덜 쓰는 짐승이면 그만큼 싸다
    var cw = G.Castaway ? G.Castaway.costMult() : 1;   // 표류기: 그 땅에서 살아남는 법을 알아 덜 든다
    var riverWater=G.Hydro&&G.Hydro.ready&&G.Hydro.freshwater(l.lon,l.lat);
    var waterSaving=riverWater||l.riverWaterUntil>=s.day ? .82 : 1;
    var cb = G.SkillCombos ? G.SkillCombos.factor('landCost') : 1;
    cb *= 1 - R.inventionBonus('leo_odometer', 'cost');
    return Math.max(1, Math.round((K.base + K.perMan * (l.party || 0)) * mk * cw * cb * waterSaving * (1 + (K.thirsty || 0) * ((riverWater ? 1 : T.thirst || 1) - 1))));
  }
  L.dailyCost = function () { return dailyCost(); };
  /** 하루 경비를 낸다. 모자라면 가진 만큼 내고, 대원들이 지치고 몇은 떠난다 */
  function payDay(msgs, terr) {
    var s = S(), l = s.loc, f = s.fleet, K = LC(), cost = dailyCost(terr), paid = Math.min(s.player.gold, cost);
    s.player.gold -= paid;
    l.spent = (l.spent || 0) + paid;
    if (paid >= cost) return true;
    f.fatigue = Math.min(100, f.fatigue + (K.unpaidFatigue || 6));
    if (msgs && U.chance(K.desert == null ? 0.25 : K.desert) && l.party > 1) {
      var dd = Math.max(1, Math.ceil(l.party * 0.05)); l.party = Math.max(1, l.party - dd); f.crew = Math.max(0, f.crew - dd);
      msgs.push({ icon: 'skull', text: '경비를 대지 못해 대원 ' + dd + '명이 떠났다! (하루 경비 금화 ' + U.num(cost) + '닢)' });
    } else if (msgs) msgs.push({ icon: 'coin', text: '금화가 모자라 먹을 것과 삯을 다 대지 못했다. 대원들이 지쳐 간다.' });
    return false;
  }
  /** 얻은 식량·물을 배의 짐칸에 싣는다 (남는 칸만큼). 실제로 실은 양을 돌려준다 */
  function stow(kind, n) { var f = S().fleet, room = Math.max(0, Math.floor(R.free())), q = Math.max(0, Math.min(Math.round(n), room)); f[kind] = (f[kind] || 0) + q; return q; }
  /** 야영지에서 며칠을 보낸다 (날마다 경비를 내고 날이 간다) */
  function spendDays(n,sheltered) {
    var s = S(), l = s.loc, msgs = [];
    for (var i = 0; i < n; i++) {
      G.Game.newDay(); l.days++; payDay(msgs);
      if(G.Rain)G.Rain.landDay(msgs,G.Geo.terrain(l.lon,l.lat),sheltered);
    }
    msgs.forEach(function (m) { UI.toast(m.text, m.icon); });
  }
  async function camp() {
    var s = S(), l = s.loc, f = s.fleet, campState = st;
    if (!campState || !campState.alive || campState.busy || UI.busy() || l.mode !== 'land' || l.party <= 0) return;
    if (!dryGround(l.lon, l.lat)) { UI.toast(CAMP_DRY_MESSAGE, 'tent'); return; }
    st.busy++;
    st.camping = true;
    try {
      var terr = G.Geo.terrain(l.lon, l.lat);
      // 사냥·물 긷기는 배의 식량·물 보급 — 배(출발한 항구)가 보이는 곳에서만 (G.BALANCE.landPack.near)
      var far = G.Cargo ? !G.Cargo.nearShip() : false, farTag = far ? ' — 배가 보이는 곳에서만' : '';
      // 배 고치기: 배가 보이는 곳에서, 상한 배가 있고 자재가 있을 때 (G.BALANCE.landRepair)
      var LR = landRepairCfg(), hurt = f.ships.filter(function (sh) { return sh.hp < sh.maxHp - 0.5; });
      var repTag = far ? ' — 배가 보이는 곳에서만' : !hurt.length ? ' — 상한 배가 없다' : (f.mat || 0) < 1 ? ' — 자재가 없다' : ' · 자재 ' + Math.floor(f.mat) + '통';
      var cwNote = G.Castaway ? G.Castaway.note() : '';
      var hunt = G.TreasureHunt, sites = hunt ? hunt.campSites(l.lon, l.lat) : [];
      var digDays = G.BALANCE.treasureHunt.digDays;
      var choices = sites.map(function (site) {
        return { label: '땅을 판다 (' + digDays + '일)' + (sites.length > 1 ? ' · ' + site.map.title : ''), value: 'dig:' + site.map.key };
      });
      var v = await UI.ask('야영지를 차렸다. 무엇을 할까?' + (cwNote ? '\n(' + cwNote + ')' : ''), choices.concat([
        { label: '쉰다 (3일)', value: 'rest' },
        { label: '배를 고친다 (' + LR.days + '일)' + repTag, value: 'repair', dis: far || !hurt.length || (f.mat || 0) < 1 },
        { label: '사냥한다 (1일)' + farTag, value: 'hunt', dis: far },
        { label: '물을 긷는다 (1일)' + farTag, value: 'water', dis: far },
        { label: '정찰한다 (2일)', value: 'scout' },
        { label: '약초를 캔다 (1일)', value: 'herb' },
        { label: '그만둔다', value: null }]), G.Scenes.mateSpeaker('first'));
      if (S() !== s || st !== campState || G.Game.scene !== L || !campState.alive) return;
      var site = sites.find(function (x) { return v === 'dig:' + x.map.key; });
      if ((v === 'hunt' || v === 'water') && far) { UI.toast('배가 보이지 않는 곳이라 식량·물을 배로 나를 수 없다. 배 가까이(' + (((G.BALANCE || {}).landPack || {}).near || 1.2) + '° 안)로 가자.', 'anchor', 4600); v = null; }
      if (site) {
        campState.digging = { site: site, start: performance.now() };
        spendDays(digDays);
        refreshHud();
        await new Promise(function (resolve) { setTimeout(resolve, G.FX.treasure.digSeconds * 1000); });
        if (S() !== s || st !== campState || G.Game.scene !== L || !campState.alive) return;
        var foundTreasure = dryGround(l.lon, l.lat) && await hunt.finishCampDig(site);
        if (!foundTreasure) UI.toast('이 자리에서 파낼 수 있는 보물이 없다.', 'chest');
        campState.digging = null;
      } else if (v === 'rest') {
        var wb = G.Castaway ? G.Castaway.restBonus() : 0;   // 윌슨과 함께 쉬면 더 풀린다
        spendDays(3,true); f.fatigue = Math.max(0, f.fatigue - 25 - wb - R.skill('ops') * 5 - (R.skillRead('cook') + R.skillRead('music')) * ((((G.BALANCE || {}).crewCare || {}).restBonus) || 3));
        UI.toast(wb ? '푹 쉬었다. 대원들이 윌슨을 둘러싸고 수다를 떨며 피로를 풀었다.' : '푹 쉬었다. 피로가 풀렸다.', 'tent');
      } else if (v === 'repair') {
        await repairAtCamp(LR);
      } else if (v === 'water') {
        spendDays(1);
        // 땅의 물 많음: 숲·밀림·눈 녹은 물은 넉넉하고, 사막은 거의 없다
        var wet = { river:1.5, frozenriver:.9, grass: 1.0, steppe: 0.6, forest: 1.2, jungle: 1.4, desert: 0.15, mountain: 1.0, snow: 0.9, tundra: 0.9, ice: 0.5 }[terr] || 0.8;
        var K = LC(), wr = K.water || [4, 8];
        var want = R.dailyUse() * U.rf(wr[0], wr[1]) * wet * Math.min(2, 0.5 + l.party / 20) * (1 + R.skill('survey') * 0.15) * (G.Castaway ? G.Castaway.findMult() : 1);
        if (want < R.dailyUse() * 0.5) UI.toast('땅이 말라 물길을 찾지 못했다.', 'drop');
        else if (R.free() < 1) UI.toast('물을 길었지만 배의 짐칸이 가득해 더 실을 곳이 없다.', 'drop', 4200);
        else { var gotW = stow('water', want); UI.toast('냇물과 샘에서 물 ' + gotW + '통을 길어 배로 날랐다. (배의 식수 약 ' + Math.round(gotW / R.dailyUse()) + '일분)', 'drop', 4200); }
        f.fatigue = Math.min(100, f.fatigue + 2);
      } else if (v === 'hunt') {
        spendDays(1);
        var rich = { grass: 1.3, steppe: 1.2, forest: 1.2, jungle: 1.0, desert: 0.35, mountain: 0.6, snow: 0.4, tundra: 0.7, ice: 0.2 }[terr] || 0.8;
        var sk = 1 + R.skill('shoot') * 0.3 + R.skill('sword') * 0.1;
        if (U.chance(0.12)) { await UI.say('사냥감을 쫓다가 도리어 사나운 짐승 떼와 마주쳤다!', {}); await landBattle('들짐승', foeSize(0.12, 0.3, 4, 30), true); }
        var got = Math.round(R.dailyUse() * U.rf(2, 6) * rich * sk * (G.Castaway ? G.Castaway.findMult() : 1));
        if (got > 0) { got = stow('food', got); UI.toast(got > 0 ? '사냥에 성공했다! 식량 ' + got + '통을 배로 날랐다. (배의 식량 약 ' + Math.round(got / R.dailyUse()) + '일분)' : '사냥은 했지만 배의 짐칸이 가득해 실을 곳이 없다.', 'bread', 4200); }
        var ck = R.skillRead ? R.skillRead('cook') : R.skill('cook');
        if (got > 0 && ck) {          // 요리: 잡아 온 고기로 저녁을 차려 피로를 덜어 준다
          var ckWho = (R.skillBest && R.skillBest('cook').who) || '제독', ckF = 3 + ck * 3;
          f.fatigue = Math.max(0, f.fatigue - ckF);
          UI.toast(ckWho + U.jx(ckWho, '이/가') + ' 사냥감으로 푸짐한 저녁을 차렸다. 피로 −' + ckF, 'bread', 4200);
        }
        else UI.toast('사냥감이 보이지 않았다.', 'boot');
        f.fatigue = Math.min(100, f.fatigue + 3);
      } else if (v === 'scout') {
        spendDays(2);
        G.State.revealChart(l.lon, l.lat, scoutRadius(2.2 + R.skill('survey') * 0.4));
        var found = G.Explore.sense('land', l.lon, l.lat, scoutRadius(2.2));
        if (found.length) { await G.Explore.report(found, l.lon, l.lat, 'land'); st.marks = null; }
        else {
          var c = null, bd = scoutRadius(6);
          G.CITY_DATA.forEach(function (x) { if (!R.cityExists(x) || s.known.indexOf(x.id) >= 0) return; var dd = G.Geo.dist(l.lon, l.lat, x.lon, x.lat); if (dd < bd) { bd = dd; c = x; } });
          if (c && U.chance(0.6)) { s.known.push(c.id); UI.toast('정찰대가 ' + U.dirName(Math.atan2(c.lat - l.lat, G.Geo.wrapLon(c.lon - l.lon))) + '쪽에서 마을을 찾았다 — ' + c.name, 'castle', 4500); }
          else UI.toast('사방을 둘러보았지만 눈에 띄는 것은 없었다. 주변 지도는 채웠다.', 'map', 4000);
        }
        if (U.chance(0.35)) { st.fastDays = 4; UI.toast('정찰 중에 지름길을 찾았다. 며칠 동안 걸음이 빨라진다.', 'boot', 4000); }
      } else if (v === 'herb') {
        spendDays(1);
        st.herbFound = U.chance(0.35 + R.skill('med') * 0.2 + R.skill('sci') * 0.1);   // 약초를 찾았나 (오를레앙의 처녀 잔 — js/systems/joan.js)
        if (st.herbFound) { st.herbs = 12; f.fatigue = Math.max(0, f.fatigue - 8); UI.toast('쓸 만한 약초를 넉넉히 캤다. 한동안 열병 걱정이 줄어든다.', 'drop', 4200); }
        else UI.toast('약초를 알아볼 사람이 없어 헛걸음했다.', 'drop');
      }
      refreshHud();
      // 야영을 마친 뒤: 독일 숲의 잠자는 숲속의 공주 · 덴마크 섬에서 사냥하다 만나는 인어공주 (js/systems/fairytales.js)
      if (v && G.Tale && G.Game.scene === L && S().loc.mode === 'land') { await G.Tale.onCamp(v, l.lon, l.lat); refreshHud(); }
      // 스코틀랜드의 섬에서 약초를 캐면 피터 팬이 사라진 아이를 데려온다 (js/systems/peterpan.js)
      if (v && G.Peter && G.Game.scene === L && S().loc.mode === 'land') { await G.Peter.onCamp(v, l.lon, l.lat); refreshHud(); }
      // 명성 7만 이상, 사막에서 정찰하면 — 배고픈 별에서 온 소년과 그가 말하는 우물의 지도 (js/systems/littleprince.js)
      if (v === 'scout' && G.LittlePrince && G.Game.scene === L && S().loc.mode === 'land') { await G.LittlePrince.onCamp(v, l.lon, l.lat); refreshHud(); }
      // 프랑스의 숲에서 약초를 찾으면 — 마녀로 몰린 오를레앙의 처녀 잔 (기함에 빈 예배실이 있을 때 · js/systems/joan.js)
      if (v === 'herb' && G.Joan && G.Game.scene === L && S().loc.mode === 'land') { await G.Joan.onCamp(v, l.lon, l.lat, !!st.herbFound); refreshHud(); }
      // 필리핀 섬에서 사냥하면 — 악어 「누노」와 마리아 (악어를 발견했을 때 · js/systems/seamaidens.js)
      if (v === 'hunt' && G.Maria && G.Game.scene === L && S().loc.mode === 'land') { await G.Maria.onCamp(v, l.lon, l.lat); refreshHud(); }
      // 시에라리온 동쪽 정글에서 사냥하면 — 짐승 떼를 이끄는 사내, 타잔 (js/systems/tarzan.js)
      if (v === 'hunt' && G.Tarzan && G.Game.scene === L && S().loc.mode === 'land') { await G.Tarzan.onCamp(v, l.lon, l.lat); refreshHud(); }
      // 모뉴먼트 록스를 찾은 뒤 빨간 구두를 지니고 그 근처에서 야영하면 — 회오리바람이 실어 온 소녀 도로시 (js/systems/dorothy.js)
      if (v && G.Dorothy && G.Game.scene === L && S().loc.mode === 'land') { await G.Dorothy.onCamp(v, l.lon, l.lat); refreshHud(); }
      // 같은 곳을 맴돌며 야영하면 윌슨·표류기 (js/systems/castaway.js)
      if (v && G.Castaway && G.Game.scene === L && S().loc.mode === 'land') { await G.Castaway.afterCamp(); refreshHud(); }
    } catch (e) { console.error(e); }
    finally {
      campState.digging = null;
      campState.camping = false;
      campState.busy = Math.max(0, campState.busy - 1);
    }
  }
  function landRepairCfg() { var k = (G.BALANCE && G.BALANCE.landRepair) || {}; return { days: k.days || 2, perDay: k.perDay == null ? 0.07 : k.perDay, perSkill: k.perSkill == null ? 0.04 : k.perSkill, crewFloor: k.crewFloor == null ? 0.3 : k.crewFloor, fatigue: k.fatigue == null ? 3 : k.fatigue }; }
  /** 야영지에서 배를 고친다: 배가 보이는 물가에 대원들이 내려가 자재로 판자를 갈고 틈을 메운다.
      날마다 배마다 최대 내구 × (perDay + perSkill × 조선 특기) × 일손(대원 ÷ 최저 승원 수, crewFloor~1). 자재는 내구 1마다 matPerHp통 */
  async function repairAtCamp(LR) {
    var s = S(), l = s.loc, f = s.fleet, B = G.BALANCE || {}, mph = B.matPerHp != null ? B.matPerHp : 0.4;
    var sk = R.skill('ship'), hands = U.clamp((l.party || 0) / Math.max(1, R.crewMin()), LR.crewFloor, 1);
    var hp0 = f.ships.map(function (sh) { return sh.hp; }), mat0 = f.mat || 0, dayN = 0;
    for (var d = 0; d < LR.days; d++) {
      if ((f.mat || 0) < 0.05 || !f.ships.some(function (sh) { return sh.hp < sh.maxHp - 0.5; })) break;
      spendDays(1); dayN++;
      f.ships.forEach(function (sh) {
        if (sh.hp >= sh.maxHp) return;
        var fix = Math.min(sh.maxHp * (LR.perDay + LR.perSkill * sk) * hands, sh.maxHp - sh.hp, (f.mat || 0) / mph);
        if (fix <= 0) return;
        sh.hp += fix; f.mat = Math.max(0, (f.mat || 0) - fix * mph);
      });
      f.fatigue = Math.min(100, f.fatigue + LR.fatigue);
    }
    var lines = f.ships.map(function (sh, i) { return sh.hp - hp0[i] >= 0.5 ? sh.name + '호 ' + Math.round(hp0[i]) + '→' + Math.round(sh.hp) : null; }).filter(Boolean);
    var used = Math.round((mat0 - (f.mat || 0)) * 10) / 10;
    if (!lines.length) { UI.toast('배를 손보려 했지만 고칠 자재가 모자랐다.', 'sack', 4000); return; }
    var who = sk ? ((R.skillBest && R.skillBest('ship').who) || '제독') : null;
    UI.toast((who ? who + U.jx(who, '이/가') + ' 앞장서 ' : '대원들이 ') + dayN + '일 동안 물가에서 배를 손봤다 — ' + lines.join(', ') + ' (자재 ' + used + '통)' + ((f.mat || 0) < 1 ? ' · 자재가 다 떨어졌다' : ''), 'hammer', 5200);
  }

  /** 원주민과 물건을 바꾼다: 금화·장신구를 주고 식량과 그 고장 특산품을 받는다 */
  async function nativeTrade(who) {
    var s = S(), l = s.loc, f = s.fleet;
    var near = null, bd = 25;
    G.CITY_DATA.forEach(function (c) { if (!c.goods || !c.goods.length) return; var dd = G.Geo.dist(l.lon, l.lat, c.lon, c.lat); if (dd < bd) { bd = dd; near = c; } });
    var good = near ? U.pick(near.goods.filter(function (id) { return !(G.Slave && G.Slave.is(id)); })) : null;
    var qty = U.ri(4, 12), cost = 60 + qty * 12, food = Math.round(R.dailyUse() * 4);
    var goods = good && G.GOOD[good] ? qty : 0;
    var v = await UI.ask('(손짓으로) 우리가 가진 것과 바꾸자고 한다. 식량 ' + food + '통' + (goods ? '과 ' + G.GOOD[good].name + ' ' + qty + '통' : '') + '을 내민다. 대신 금화 ' + cost + '닢어치의 물건을 원한다.', [{ label: '바꾼다', value: 1 }, { label: '그만둔다', value: 0 }], who);
    if (!v) return;
    if (s.player.gold < cost) { UI.toast('바꿀 만한 것이 없다.', 'coin'); return; }
    // 식량과 특산품을 모두 실을 수 있을 때만 값을 치른다.
    if (goods && !f.cargo[good] && Object.keys(f.cargo).length >= R.maxKinds()) { UI.toast('교역품 종류가 가득해 바꾸지 못했다.', 'sack'); return; }
    if (R.freeVol() < food + goods || (G.Cargo && G.Cargo.wfree() < food * G.BALANCE.cargo.supWt + goods * G.Cargo.wt(good))) {
      UI.toast('짐칸이나 실을 수 있는 무게가 모자라 바꾸지 못했다.', 'sack'); return;
    }
    s.player.gold -= cost;
    f.food += food;
    if (goods) {
      var cg = f.cargo[good] || (f.cargo[good] = { q: 0, cost: 0, from: null, d: s.day });
      cg.cost = Math.round(((cg.cost || 0) * cg.q + cost * 0.7) / (cg.q + qty)); cg.q += qty;
      UI.toast(G.GOOD[good].name + ' ' + qty + '통과 식량을 얻었다.', 'sack', 4200);
      var tr = G.Disc.checkTrade ? G.Disc.checkTrade(good, near) : [];
      for (var i = 0; i < tr.length; i++) await G.Disc.find(tr[i], 'trade');
    } else UI.toast('식량을 얻었다.', 'bread');
    G.Fame.add('so', 2);
  }

  /** 지형마다 다른 사건. 일어나면 true */
  async function terrainEvent(terr) {
    var s = S(), l = s.loc, f = s.fleet, sp = G.Scenes.mateSpeaker('first'), EF = G.EventFx;
    // 소나기 (초원·숲·밀림): 물을 채우지만 젖은 길에 지친다
    if ((terr === 'grass' || terr === 'forest' || terr === 'jungle') && U.chance(0.22)) {
      var fxR = EF ? EF.show('shower', { bg: terr }) : null;
      await UI.say('하늘이 순식간에 어두워지더니 굵은 소나기가 쏟아진다! 대원들이 가죽 부대와 통을 펼쳐 빗물을 받는다.', sp);
      if (fxR) fxR.stop();
      var rainW = stow('water', R.dailyUse() * U.rf(2, 4)); f.fatigue = Math.min(100, f.fatigue + 4);
      UI.toast((rainW ? '빗물로 물 ' + rainW + '통을 채웠다.' : '짐칸이 가득해 빗물을 싣지 못했다.') + ' 젖은 길에 조금 지쳤다.', 'drop', 4000);
      return true;
    }
    if (terr === 'desert') {
      // 뙤약볕: 물이 빨리 준다 (항해술이 아니라 운용술로 버틴다)
      if (U.chance(0.3)) {
        var fxS = EF ? EF.show('sun', { bg: 'desert' }) : null;
        await UI.say('그늘 한 점 없는 모래 위로 해가 이글거린다. 대원들의 입술이 갈라진다...', {});
        if (fxS) fxS.stop();
        var heat = Math.round(dailyCost(terr) * U.rf(0.5, 1.2) * (1 - R.skill('ops') * 0.2)), hp = Math.min(s.player.gold, heat);
        s.player.gold -= hp; f.fatigue = Math.min(100, f.fatigue + 8);
        UI.toast('뙤약볕에 물을 더 사 마셨다. (금화 ' + U.num(hp) + '닢)', 'drop');
        return true;
      }
      if (U.chance(0.5)) {
        await UI.say('지평선이 누렇게 일어서더니 모래폭풍이 덮쳐 왔다!', {});
        var loss = Math.round(dailyCost(terr) * U.rf(1, 2.5) * (1 - R.skill('ops') * 0.2)), lp = Math.min(s.player.gold, loss);
        s.player.gold -= lp; f.fatigue = Math.min(100, f.fatigue + 10);
        UI.toast('모래폭풍에 물자를 잃어 다시 샀다. (금화 ' + U.num(lp) + '닢)', 'wind');
      } else {
        var oasisSay = function () { return UI.say('야자나무 그늘 아래 맑은 물이 고인 오아시스다!', sp); };
        await (G.JourneyEv ? G.JourneyEv.during('oasis', oasisSay) : oasisSay());   // 오아시스 그림 (js/systems/journeyev.js)
        var oasis = stow('water', R.dailyUse() * 8); f.fatigue = Math.max(0, f.fatigue - 15);
        UI.toast(oasis ? '물 ' + oasis + '통을 싣고 쉬었다.' : '짐칸이 가득해 물만 마시고 쉬었다.', 'drop');
      }
      return true;
    }
    if (terr === 'snow' || terr === 'tundra' || terr === 'ice') {
      await UI.say('눈보라가 몰아친다. 한 치 앞도 보이지 않는다!', {});
      if (U.chance(0.35 + R.skill('ops') * 0.15 + R.skill('med') * 0.1)) { f.fatigue = Math.min(100, f.fatigue + 8); UI.toast('서로 몸을 붙이고 눈보라를 견뎌 냈다.', 'people'); }
      else { var dd = Math.min(l.party - 1, U.ri(1, 3)); l.party -= dd; f.crew = Math.max(0, f.crew - dd); f.fatigue = Math.min(100, f.fatigue + 14); UI.toast('동상으로 대원 ' + dd + '명을 잃었다.', 'skull'); }
      return true;
    }
    if (terr === 'jungle') {
      if (U.chance(0.5)) {
        await UI.say('발밑이 꺼지며 대원 하나가 늪에 빠졌다!', {});
        if (R.hasItem('leo_waterwalk')) UI.toast('물 위를 걷는 신발 덕분에 늪에 빠진 대원을 구했다.', 'boot');
        else if (U.chance(0.5 + R.skill('ops') * 0.15)) UI.toast('밧줄을 던져 간신히 끌어냈다.', 'people');
        else { l.party = Math.max(0, l.party - 1); f.crew = Math.max(0, f.crew - 1); UI.toast('끝내 구하지 못했다...', 'skull'); }
      } else {
        await UI.say('나무 사이로 거대한 폭포가 보인다. 물보라에 무지개가 걸렸다.', sp);
        f.fatigue = Math.max(0, f.fatigue - 6); G.Fame.add('ex', 2 + R.skill('art') * 2);
        if (R.skill('art')) UI.toast('폭포를 화첩에 그려 두었다.', 'feather');
      }
      return true;
    }
    if (terr === 'mountain') {
      if (U.chance(0.45 + R.skill('survey') * 0.15)) { st.fastDays = 5; await UI.say('산등성이를 가로지르는 옛길을 찾았습니다! 며칠은 빨리 갈 수 있겠습니다.', G.Scenes.mateSpeaker('surveyor')); }
      else { await UI.say('낙석이다! 모두 몸을 숙여라!', {}); f.fatigue = Math.min(100, f.fatigue + 8); if (U.chance(0.4)) { l.party = Math.max(0, l.party - 1); f.crew = Math.max(0, f.crew - 1); UI.toast('대원 하나가 다쳐 쓰러졌다.', 'skull'); } }
      return true;
    }
    if (terr === 'grass' || terr === 'steppe') {
      if (U.chance(0.55)) {
        await UI.say('들소 떼가 지평선을 가득 메우고 지나간다. 사냥하기 좋은 기회다!', sp);
        var got = stow('food', R.dailyUse() * U.rf(3, 7) * (1 + R.skill('shoot') * 0.3));
        UI.toast(got ? '식량 ' + got + '통을 얻었다.' : '짐칸이 가득해 고기를 싣지 못했다.', 'bread');
      } else {
        await UI.say('말을 탄 유목민 무리가 다가와 물끄러미 바라본다. 적의는 없어 보인다.', sp);
        if (U.chance(0.5)) { st.fastDays = 4; UI.toast('유목민이 지름길을 알려 주었다. 걸음이 빨라진다.', 'boot', 4000); }
        else { var d = G.Explore.nearUnknown(l.lon, l.lat, 10, function (x) { return x.how === 'land'; }); if (d) { G.Disc.addHint(d.id, 'nomad'); UI.toast('유목민에게서 단서를 얻었다: 「' + d.name + '」', 'scroll', 4200); } }
      }
      return true;
    }
    if (terr === 'forest') {
      if (U.chance(0.5)) { await UI.say('숲이 깊어 길을 잃었다... 하루를 헤맸다.', {}); spendDays(1); f.fatigue = Math.min(100, f.fatigue + 5); }
      else { var got2 = stow('food', R.dailyUse() * U.rf(2, 4)); await UI.say(got2 ? '숲에서 열매와 버섯을 모았다. (식량 ' + got2 + '통)' : '숲에서 열매와 버섯을 찾았지만 짐칸이 가득해 싣지 못했다.', sp); }
      return true;
    }
    return false;
  }
  async function enterCity(want) {
    var c = want || cityNear();
    if (!c) { UI.toast('가까운 곳에 도시가 없습니다.', 'castle'); return; }
    var s = S();
    st.busy++;
    var ok = await G.Scenes.city.handleEntry(c);
    st.busy = Math.max(0, st.busy - 1);
    if (!ok) { coolCityPrompt(c); return false; }
    if (s.known.indexOf(c.id) < 0) s.known.push(c.id);
    s.landReturn = Object.assign({}, s.loc, { mount: cleanMount(MT()), entryCity: c.id });
    var isBaseCity = s.loc.base.type === 'city' && s.loc.base.city === c.id;
    // 출발한 성문으로 바로 들어와도 산 탈것은 사라지지 않고 마구간 장비로 돌아간다.
    if (isBaseCity) {
      var mt = MT(), mm = G.Mounts.get(mt.id);
      if (mt.id !== 'walk' && mt.n > 0 && !mm.hire) { s.stable = s.stable || {}; var old0 = s.stable[c.id]; s.stable[c.id] = old0 && old0.id === mt.id ? { id: mt.id, n: old0.n + mt.n, draft: mt.draft } : { id: mt.id, n: mt.n, draft: mt.draft }; }   // 떠날 때 마구간에 남겨 둔 짐승과 합친다 (2026-11-09)
      delete s.landReturn;
    }
    st.busy++;                                    // 성 안으로 넘어가는 사이에 「도시로 들어가시겠습니까?」가 다시 뜨지 않게 (QA 2026-10-16)
    // gate: 성문으로 걸어 들어왔다 — 출발한 도시로 돌아와도 난이도의 날이 흐른다 (R.portDays, 2026-11-11)
    try { await UI.fade(function () { G.Game.go('city', { cityId: c.id, arrive: true, gate: true, via: isBaseCity ? 'sea' : 'land' }); }); } finally { st.busy = Math.max(0, st.busy - 1); }
    return true;
  }
  /** called from the city gate when the player resumes the expedition */
  L.resumeFromCity = function (c, mount) {
    var s = S(), r = s.landReturn;
    if (!r) return false;
    // 도시는 섬·강 건너편일 수 있다. 입장 전에 서 있던 탐험대 자리로 돌려보낸다.
    // 좌표가 없는 아주 옛 저장만 도시 앞의 뭍을 쓴다.
    var saved = savedReturnPoint(r), p = saved || landPoint(c.lon, c.lat);
    s.loc = Object.assign({}, r, { mode: 'land', lon: p[0], lat: p[1], heading: r.heading || 0, mount: cleanMount(mount || r.mount) });
    delete s.loc.entryCity;
    delete s.landReturn;
    return true;
  };
  function savedReturnPoint(r) { return r && typeof r.lon === 'number' && isFinite(r.lon) && typeof r.lat === 'number' && isFinite(r.lat) ? [r.lon, r.lat] : null; }
  /** 옛 판에서 성문을 나서며 가까운 섬으로 옮겨진 저장: 남아 있는 입장 전 좌표로 복구한다. */
  function recoverCityReturn() {
    var s = S(), l = s.loc, r = s.landReturn, p = savedReturnPoint(r);
    if (!l || l.mode !== 'land' || !p || !r.base || !l.base) return false;
    var sameBase = r.base.type === l.base.type && r.base.city === l.base.city && r.base.lon === l.base.lon && r.base.lat === l.base.lat;
    var city = sameBase && G.CITY_DATA.filter(function (c) { return G.Geo.dist(p[0], p[1], c.lon, c.lat) < 0.3 && G.Geo.dist(l.lon, l.lat, c.lon, c.lat) < 0.3; })[0];
    delete s.landReturn;   // 정상 탐험을 계속 걷는 뒤에는 오래된 방문 위치를 다시 쓰지 않는다.
    if (!city || landConnected(p, [l.lon, l.lat])) return false;
    l.lon = p[0]; l.lat = p[1];
    UI.toast('성문에 들어가기 전 탐험대 위치로 돌아왔습니다. 원래 배와 짐은 그대로입니다.', 'boot', 6000);
    return true;
  }
  // 복구 때만 쓰는 작은 뭍 연결 검사. 곧은 선이 물을 건너도 가까운 둑길로 이어졌으면 정상 위치다.
  function landConnected(a, b) {
    var dx = G.Geo.wrapLon(b[0] - a[0]), dy = b[1] - a[1], step = 0.02, pad = 0.12;
    function segment(x, y, xx, yy) {
      var n = Math.max(1, Math.ceil(Math.hypot(xx - x, yy - y) / 0.01));
      for (var k = 0; k <= n; k++) if (!walkable(G.Geo.wrapLon(x + (xx - x) * k / n), y + (yy - y) * k / n)) return false;
      return true;
    }
    var bx = a[0] + dx;
    if (segment(a[0], a[1], bx, b[1])) return true;
    var minX = Math.floor((Math.min(0, dx) - pad) / step), maxX = Math.ceil((Math.max(0, dx) + pad) / step);
    var minY = Math.floor((Math.min(0, dy) - pad) / step), maxY = Math.ceil((Math.max(0, dy) + pad) / step);
    var queue = [[0, 0]], seen = { '0,0': true };
    for (var head = 0; head < queue.length; head++) {
      var q = queue[head], x = a[0] + q[0] * step, y = a[1] + q[1] * step;
      if (Math.hypot(x - bx, y - b[1]) <= step * 1.5 && segment(x, y, bx, b[1])) return true;
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        var ix = q[0] + ox, iy = q[1] + oy, key = ix + ',' + iy;
        if ((!ox && !oy) || ix < minX || ix > maxX || iy < minY || iy > maxY || seen[key]) continue;
        if (segment(x, y, a[0] + ix * step, a[1] + iy * step)) { seen[key] = true; queue.push([ix, iy]); }
      }
    }
    return false;
  }
  async function goBack() {
    var s = S(), l = s.loc, b = l.base;
    if (!atBase()) {
      var v = await UI.ask('출발 지점까지 걸어서 돌아갑니다.', [{ label: '돌아간다', value: 1 }, { label: '그만둔다', value: 0 }], G.Scenes.mateSpeaker('first'));
      if (v && S().loc === l && G.Game.scene === L) {
        // 다른 길을 걷던 중에도 출발지 복귀가 새 이동 명령이 된다.
        st.keys = {}; st.goCity = null; disarmFollow();
        var point = b.type === 'ship' ? (nearestLand(b.lon, b.lat) || [b.lon, b.lat]) : landPoint(b.lon, b.lat);
        st.dir=null; st.paused=false; routeTo(point,false,true); refreshBar();
      }
      return;
    }
    await returnToBase(false);
  }
  /** 성문·상륙 지점은 나루나 여울도 피해서 가까운 마른 땅에 잡는다. */
  function landPoint(lon, lat) {
    if (dryGround(lon, lat)) return [lon, lat];
    // 옛 일지에서 큰 호수 한가운데에 서 있더라도 그 호수의 가까운 기슭으로 복귀한다.
    var lake = G.Terrain && G.Terrain.isLake(lon, lat) && G.Terrain.lakeAt(lon, lat);
    var box = lake && lake.box, limit = box ? Math.max(1.2, Math.hypot(box[2]-box[0], box[3]-box[1])) : 1.2;
    for (var r = 0.01; r <= limit; r += r < 1.2 ? 0.01 : 1/G.Geo.TEX_PER_DEG) {
      var best = null;
      for (var a = 0; a < 32; a++) {
        var h = a / 32 * 6.283, x = lon + Math.cos(h) * r, y = lat + Math.sin(h) * r;
        if (!dryGround(x, y)) continue;
        var inset = G.BALANCE.landStart.bankInset;
        var x2 = x + Math.cos(h) * inset, y2 = y + Math.sin(h) * inset;
        var deep = dryGround(x2, y2) && dryGround((x+x2)/2, (y+y2)/2);
        if (!best || (deep && !best.deep)) best = { p: deep ? [x2, y2] : [x, y], deep: deep };
        if (deep) break;
      }
      if (best) return [G.Geo.wrapLon(best.p[0]), best.p[1]];
    }
    return [lon, lat];
  }
  L.landPoint = landPoint;
  L.camp = function () { return camp(); };   // 야영 메뉴 (시험용 — tests/joan_smoke.js)
  function nearestLand(lon, lat) {
    for (var r = 0.05; r < 0.6; r += 0.05) for (var a = 0; a < 16; a++) { var x = lon + Math.cos(a / 16 * 6.283) * r, y = lat + Math.sin(a / 16 * 6.283) * r; if (walkable(x, y)) return [x, y]; }
    return null;
  }
  /** 탐험을 마칠 때 한 줄로 돌아본다 */
  function summary() {
    var s = S(), l = s.loc;
    var found = s.stats.found - (l.found0 != null ? l.found0 : s.stats.found);
    var seen = Object.keys(s.marks || {}).length - (l.marks0 || 0);
    var lost = (l.party0 || l.party) - l.party;
    return '탐험 ' + (l.days || 0) + '일 · 새 발견 ' + found + '건' + (seen > 0 ? ' · 본 것 ' + seen + '곳' : '') + (lost > 0 ? ' · 잃은 대원 ' + lost + '명' : ' · 모두 무사') + (l.spent ? ' · 경비 금화 ' + U.num(l.spent) + '닢' : '');
  }
  async function returnToBase(wiped) {
    if (wiped && G.Hell && G.Hell.alone()) return;   // 헬: 탐험대가 다 쓰러져 혼자 남으면 죽는다 (js/systems/hell.js)
    var s = S(), b = s.loc && s.loc.base, mt = MT();
    // 그사이 제독이 바뀌었거나(전멸·대물림) 이미 탐험을 마쳤으면 돌아갈 기지가 없다 — 예전엔 b.type에서 TypeError (2026-11-19 동식물 QA)
    if (!b || !s.loc || s.loc.mode !== 'land') return;
    var sum = summary();
    // 탈것: 도시로 돌아오면 성문 마구간에 맡기고, 배로 돌아가면 싣지 못하니 해안 마을에 넘긴다. 짐꾼은 품삯을 받고 돌아간다
    if (mt.id !== 'walk' && mt.n > 0 && !wiped) {
      var Mm = G.Mounts.get(mt.id);
      if (Mm.hire) sum += ' · 짐꾼들은 품삯을 받고 돌아갔다';
      else if (b.type === 'city') { s.stable = s.stable || {}; var old = s.stable[b.city]; s.stable[b.city] = old && old.id === mt.id ? { id: mt.id, n: old.n + mt.n, draft: mt.draft } : { id: mt.id, n: mt.n, draft: mt.draft }; sum += ' · ' + Mm.name + U.jx(Mm.name, '은/는') + ' 성문 마구간에 맡겼다'; }
      else { var gold = Math.round(Mm.price * mt.n * 0.3); s.player.gold += gold; sum += ' · ' + Mm.name + U.jx(Mm.name, '은/는') + ' 배에 실을 수 없어 해안 마을에 넘겼다(금화 ' + U.num(gold) + '닢)'; }
    }
    s.loc.mount = { id: 'walk', n: 0 };
    delete s.landReturn;
    if (G.Peter && !wiped && b.type !== 'city') { try { await G.Peter.onLeave(); } catch (e) { console.error(e); } }   // 섬에 두고 가는 아이 (js/systems/peterpan.js)
    G.State.log('육상 탐험을 마쳤다 — ' + sum);
    setTimeout(function () { UI.toast('육상 탐험을 마쳤다 — ' + sum, 'boot', 6000); }, 700);
    if (b.type === 'city') await UI.fade(function () { G.Game.go('city', { cityId: b.city, via: 'sea' }); });
    else { s.loc = { mode: 'sea', lon: b.lon, lat: b.lat, heading: b.heading != null ? b.heading : 0, from: b.from }; await UI.fade(function () { G.Game.go('sea', { resume: true, fromLand: true, msg: wiped ? '탐험대를 잃고 배로 돌아왔다.' : '탐험을 마치고 배로 돌아왔다.' }); }); }
  }
  async function chart() {
    st.busy++;
    var s = S(), l = s.loc;
    var win = UI.window({ title: '주변 지도', icon: 'map', width: 1160, html: '<div class="chartwrap"></div>', buttons: [{ label: '닫기', value: 1 }] });
    G.ChartView.mount(win.content.querySelector('.chartwrap'), { w: 1100, h: 550, center: [l.lon, l.lat], span: 60 });
    await win.result;
    st.busy = Math.max(0, st.busy - 1);
  }

  // ---------------------------------------------------------------- render
  // 한쪽 발이나 바퀴가 바다로 돌출되면 그림만 물가 안쪽으로 붙인다. 실제 이동과 도하 좌표는 유지한다.
  function alignToBank(it, size) {
    if (it.water || !G.Geo.baseSdf) return;
    var reach = it.footprint * size / st.cam.zoom, x = it.worldX, lat = -it.worldY;
    function bank(dx) { return G.Geo.baseSdf(x + dx, lat) > 0 && !G.Terrain.isLake(x + dx, lat); }
    var left = bank(-reach), right = bank(reach);
    if (left === right || !dryGround(x, lat)) return;
    var sign = left ? -1 : 1, lo = 0, hi = reach;
    while ((hi - lo) * st.cam.zoom > .5) {
      var mid = (lo + hi) / 2;
      if (bank(sign * (mid - reach))) hi = mid;
      else lo = mid;
    }
    var shift = sign * hi;
    if (dryGround(x + shift, lat) && bank(shift + sign * reach)) it.x += shift * st.cam.zoom;
  }
  // 도시를 그리기 전에 이번 장면의 발 위치를 정한다. 대원을 그릴 때에도 같은 위치와 걸음 주기를 쓴다.
  function partyView(l, trailAt, weather, cover) {
    var mt = MT(), tp = [toScreen(l.lon, l.lat)]; tp[0][2] = st.t;
    for (var ti = st.trail.length - 1; ti >= 0 && tp.length < 220; ti--) {
      var q = trailAt(ti), pv = tp[tp.length - 1];
      if (Math.abs(q[0] - pv[0]) + Math.abs(q[1] - pv[1]) > 40) break;
      q[2] = st.trail[ti][2]; tp.push(q);
    }
    // 지진 때 대원들만 땅보다 조금 늦게 흔들린다.
    if (st.qo && G.Quake) {
      var stg = G.Quake.stagger(st.qo);
      tp = tp.map(function (q) { return [q[0] + stg[0], q[1] + stg[1], q[2]]; });
    }
    var effort = st.effort && st.effort.value || 0, walkOnly = G.FX.party.effort && effort >= G.FX.party.effort.walkOnly;
    var unit = { pts: tp, head: l.heading, moving: st.movT > 0 && !st.camping, camping: !!st.camping, campGround: campGround,
      phase: st.gph, dist: st.gdist, t: st.t, mount: mt, size: G.ExpeditionFormation.mapSize(l, st.cam.zoom), party: l.party, draft: mt.draft, region: mt.style,
      gather: st.gather, face: st.face, flag: '#1d3f7a', gait: !walkOnly && mt.id === 'horse' && (st.mk || 1) > 2.1 ? 'trot' : 'walk',
      fast: st.effort && st.effort.running, terr: G.Geo.terrain(l.lon, l.lat), pfx: st.pfx,
      leadMotion: st.effort, readGround: readGround,
      effort: effort, grade: st.effort && st.effort.grade || 0, light: weather, cover: cover, wadeAt: expeditionWade, cache: st.unit, canStand: campGround,
      follow: { x: l.lon, y: -l.lat, zoom: st.cam.zoom, wrap: 360, lift: G.Terrain && G.Terrain.lift,
        unproject: G.Terrain && G.Terrain.unproject, canStand: walkable, dry: dryGround, trail: st.trail, trailCount: tp.length - 1 } };
    unit.chosen = G.ExpeditionMotion.sample(unit);
    if (!unit.camping && unit.chosen && G.FX.sprites.expedition.formation.enabled) {
      unit.members = G.ExpeditionFormation.follow(unit, unit.chosen, unit.size);
      unit.members.forEach(function (it) {
        it.footprint = G.FX.party.mapSize.footprint[it.leader ? G.ExpeditionFormation.variant(unit) : it.role];
        alignToBank(it, unit.size);
      });
      unit.leadPoint = [unit.members[0].x, unit.members[0].y];
    }
    return unit;
  }
  function buildingOpacity(unit) {
    var cfg = G.FX.party.cityClearance, size = unit.size;
    var feet = unit.members || [{ x: unit.pts[0][0], y: unit.pts[0][1] }];
    return function (left, top, right, bottom) {
      var alpha = 1;
      for (var i = 0; i < feet.length; i++) {
        var it = feet[i], dx = Math.max(left - it.x, it.x - right), dy = Math.max(top - it.y, it.y - bottom);
        if (dy > (cfg.depth + cfg.fade) * size) continue;
        var reach = it.footprint || cfg.camp;
        var gap = Math.max(dx / size - reach, dy / size - cfg.depth);
        if (gap <= 0) return 0;
        alpha = Math.min(alpha, gap / cfg.fade);
      }
      return alpha * alpha * (3 - 2 * alpha);
    };
  }
  function render() {
    var s = S(), l = s.loc, r = G.Game.renderer;
    // 지진 흔들림: 이번 장면에서만 카메라를 옮겨 그린다 (st.cam은 그대로 — 카메라 추적과 흔들림이 서로 보정하지 않는다).
    // 땅 셰이더는 어느 자리든 그리므로 가장자리에 빈 곳이 드러나지 않는다 (캐시 판도 화면보다 1.45배 넓다)
    st.qo = G.Quake ? G.Quake.camera() : null;
    var qx = st.qo ? st.qo[0] : 0, qy = st.qo ? st.qo[1] : 0;
    var clear={cloud:.25,storm:0}, weather=G.Rain?G.Rain.weather(clear,'land'):clear;
    if (r) r.draw({ lon: st.cam.lon - qx / st.cam.zoom, lat: st.cam.lat + qy / st.cam.zoom, zoom: st.cam.zoom, time: st.t, wind: [0.4, 0.2], cloud: weather.cloud, cloudOpacity: weather.cloudOpacity, edge: 0.6, mode: 0, dusk: 0, storm: weather.storm, quality: 1, cssWidth: viewport.width });
    var cv = G.Game.canvases().overlay, ctx = cv.getContext('2d'), k = G.Game.overlayScale || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(k, 0, 0, k, 0, 0);
    var ff = fontFam();
    G.GreatWall.drawRelief(ctx, st.cam, toScreen, viewport);
    if (G.Rain) G.Rain.drawGroundSnow(ctx, st.cam, toScreen, st.t, Math.atan2(.2,.4));
    if (G.RuinTraces) G.RuinTraces.draw(ctx, toScreen, 'land', l.lon, l.lat, st.cam.zoom, st.t, weather);
    // 한 화면에서 흙길·점선·대열이 같은 지형 높이와 화면 좌표를 쓴다.
    var trailScreen=[];
    function trailAt(i){
      var t=st.trail[i];
      return trailScreen[i] || (trailScreen[i]=toScreen(t[0],t[1]));
    }
    var soilTrail=G.TerrainArt&&G.TerrainArt.drawSoilTrail(ctx,st.trail,st.cam,toScreen,st.t,trailAt);
    var cover = G.TerrainArt && G.TerrainArt.draw(ctx, st.cam, toScreen, l, st.t);
    if(G.VolcanoArt)G.VolcanoArt.map(ctx,st.cam,toScreen);
    G.GreatWall.draw(ctx, st.cam, toScreen, viewport);
    // base marker
    var bp = toScreen(l.base.lon, l.base.lat);
    if (G.LandSea) G.LandSea.draw(ctx, toScreen, st.cam.zoom, st.t, ff);   // 바다를 오가는 배들 (내 배보다 아래)
    if (l.base.type === 'ship') { var bsh = S().fleet.ships[0], blk = bsh ? A.shipLook(bsh.type, { sails: bsh.sails, flag: '#1d3f7a' }) : { sails: ['sq', 'lat'], hull: '#5a3a22', cross: true }; blk.furl = 1; A.shipTop(ctx, bp[0], bp[1], 0.5, G.Scenes.sea.shipPx ? G.Scenes.sea.shipPx() * 0.85 : 80, blk, st.t); }
    var wildlife = wildlifeView();
    if (G.AnimalEncounter) G.AnimalEncounter.drawFootprints(ctx, wildlife, l.lon, l.lat);
    if (G.AnimalTracking) G.AnimalTracking.draw(ctx, toScreen, 'land', l.lon, l.lat, st.t, wildlife);
    if (G.PeopleTraces) G.PeopleTraces.draw(ctx, toScreen, l.lon, l.lat, st.cam.zoom, st.t, !!cover);
    if (st.wildlifeCharge) G.AnimalEncounter.drawCharge(ctx, wildlife, st.wildlifeCharge, st.t);
    // 직접 발견한 도시 밖 유적·자연 경관의 발치를 지도 지면에 맞춘다.
    var visibleLandmarks = [];
    if (G.DiscoveryIcon) pointLandmarks().forEach(function (d) {
      var layout=G.DiscoveryIcon.screen(d,toScreen,1.15,st.cam.zoom,0,[0,0,viewport.width,viewport.height]);
      if(!layout)return;
      visibleLandmarks.push(d);
      G.DiscoveryIcon.draw(ctx, d, layout.x, layout.y, { scale: 1.15, zoom: st.cam.zoom, zooming:!!st.cam.zoomT, layout:layout, time:st.t });
    });
    if(G.TerrainArt)G.TerrainArt.drawMountainMist(ctx,st.cam,toScreen,st.t);
    var unit = partyView(l, trailAt, weather, cover), opacity = buildingOpacity(unit);
    // 내륙 도시도 항해와 같은 투명 문화권 모형으로 표시한다.
    if (G.CityIcon.beginModels) G.CityIcon.beginModels();
    st.cityMarks = {};
    var visibleCities = [];
    knownInland().forEach(function (c) {
      var pad = G.CityIcon.cullPadding ? G.CityIcon.cullPadding(c, st.cam.zoom) : 130;
      var x = viewport.cx + G.Geo.wrapLon(c.lon - st.cam.lon) * st.cam.zoom + (st.qo ? st.qo[0] : 0);
      if (x < -pad || x > viewport.width + pad) return;
      var p = toScreen(c.lon, c.lat);
      if (p[1] < -pad || p[1] > viewport.height + pad) return;
      visibleCities.push(c);
      var mark = G.CityIcon.draw(ctx, c, p[0], p[1], { zoom: st.cam.zoom, scale: 1.15, visited: s.visited && s.visited[c.id], opacity: opacity });
      ctx.font = '700 17px ' + ff;
      var tw = labelW[c.id] || (labelW[c.id] = ctx.measureText(c.name).width);
      var lx = (mark.right == null ? p[0] + mark.radius : mark.right) + 4, ly = (mark.y == null ? p[1] : mark.y) - 11;
      mark.label = [lx,ly,tw+10,21];
      st.cityMarks[c.id] = mark;
      G.CityIcon.nameplate(ctx,c.name,mark.label);
    });
    // contract zone
    var ct = s.contract && G.DISC[s.contract.disc];
    if (ct && ct.how === 'land' && G.Disc.hasHint(ct.id) && !G.Disc.foundByMe(ct.id)) {
      var cp = G.BioHide && G.BioHide.fled ? (G.BioHide.fled(ct) || ct) : ct;   // 사나운 짐승을 피해 달아난 동물은 달아난 자리 둘레로 (js/systems/biohide.js)
      var rng = U.makeRng(U.strHash(ct.id)), zk = G.Disc.clueK(ct.id, 'zone'); var zc = toScreen(cp.lon + (rng() - 0.5) * 1.2 * zk, cp.lat + (rng() - 0.5) * 1.2 * zk);
      if (G.Disc.isPlant(ct)) {
        if (!s.marks || !s.marks[ct.id]) G.PlantSwirl.draw(ctx, ct, zc, 1.3 * zk * st.cam.zoom, st.t, G.FX.plantSwirl.contractAlpha);
      } else if (!s.marks || !s.marks[ct.id]) {
        ctx.strokeStyle = 'rgba(200,40,30,.6)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(zc[0], zc[1], 1.3 * zk * st.cam.zoom, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // 흙먼지는 탐험대와 재해 안내 밑에 그린다.
    if (G.Quake && st.qo) G.Quake.drawLand(ctx, toScreen, toWorld, st.cam.zoom);
    if (G.Disaster) G.Disaster.drawLand(ctx, toScreen, st.cam.zoom, st.t, ff, st.cityMarks);
    // 정찰대가 알아챈 것
    if (!st.marks || (st.f || 0) % 20 === 0 || st.marksVer !== G.Explore.ver) { st.marks = G.Explore.markers(l.lon, l.lat, 'land'); st.marksVer = G.Explore.ver; }
    st.marks.forEach(function (m) {
      var mp = toScreen(m.lon, m.lat);
      if ((mp[0] < -300 || mp[0] > viewport.width + 300 || mp[1] < -300 || mp[1] > viewport.height + 300) && !G.Disc.isPlant(m.d)) return;
      G.Explore.drawMarker(ctx, m, mp, m.r * st.cam.zoom, st.t);
    });
    if (G.Guardian && !st.wildlifeCharge) G.Guardian.draw(ctx, toScreen, st.cam.zoom, st.t, ff);   // 쫓아오는 「?」 · 가까워지면 거대한 짐승의 모습
    // 지나온 길도 발자국과 같이 사라진다. 편대가 따라갈 경로 기록은 지우지 않는다.
    var jungleTrail=G.TerrainArt&&G.TerrainArt.rainforestTrailAt(l.lon,l.lat);
    ctx.lineWidth = 2; ctx.setLineDash([3, 6]);
    var lastP = null, lastSoil = false;
    st.trail.forEach(function (t,i) {
      var fade=G.Party.trackFade(t[2]==null?Infinity:st.t-t[2]);
      if(!fade){lastP=null;return;}
      if(!lastP&&i){lastP=trailAt(i-1);lastSoil=st.trail[i-1][3];}
      var p=trailAt(i);
      if(lastP&&!(soilTrail&&lastSoil&&t[3])&&Math.abs(p[0]-lastP[0])+Math.abs(p[1]-lastP[1])<80){
        ctx.strokeStyle='rgba('+(jungleTrail?jungleTrail.trailInk:'90,40,20')+','+((jungleTrail?jungleTrail.trailAlpha:.3)*fade).toFixed(3)+')';
        ctx.beginPath();ctx.moveTo(lastP[0],lastP[1]);ctx.lineTo(p[0],p[1]);ctx.stroke();
      }
      lastP=p;lastSoil=t[3];
    });ctx.setLineDash([]);
    if (!G.ExpeditionTracks || G.FX.sprites.expedition.formation.enabled === false) G.Party.drawTracks(ctx, unit.pts.slice(0, 140), unit.mount.id, unit.terr, unit.size, st.t);
    // destination
    if (st.path) {
      var dp=toScreen(st.path[0],st.path[1]),pp0=toScreen(l.lon,l.lat);
      ctx.save();ctx.setLineDash([6,7]);ctx.beginPath();ctx.moveTo(pp0[0],pp0[1]);ctx.lineTo(dp[0],dp[1]);
      if(jungleTrail){ctx.strokeStyle=jungleTrail.routeEdge;ctx.lineWidth=jungleTrail.routeWidth;ctx.stroke();}
      ctx.strokeStyle='rgba(255,245,220,.8)';ctx.lineWidth=2;ctx.stroke();
      ctx.setLineDash([]);ctx.beginPath();ctx.arc(dp[0],dp[1],8,0,7);ctx.stroke();ctx.restore();
    }
    // 발밑 먼지와 대원들 뒤에, 조종하는 대장의 발표시를 한 번 그린다.
    var pp = unit.leadPoint || unit.pts[0];
    G.Party.drawFx(ctx, st.pfx, toScreen);
    st.unitItems = G.Party.draw(ctx, unit);
    var covered = !st.unitItems.length || st.unitItems.some(function (m) { return m.covered; });
    G.Party.ring(ctx, pp[0], pp[1], l.heading, unit.moving, st.t, unit.size, covered);
    if (G.TreasureHunt) G.TreasureHunt.drawSites(ctx, toScreen, l.lon, l.lat, st.cam.zoom);
    if (st.digging && G.TreasureHunt) {
      var digProgress = U.clamp((performance.now() - st.digging.start) / (G.FX.treasure.digSeconds * 1000), 0, 1);
      var shift = G.FX.treasure.digSize * 1.7, soilY = pp[1] + G.FX.treasure.digSize * .6;
      var pit = [shift, -shift].map(function (dx) { return [pp[0] + dx, soilY]; }).find(function (p) { return campGround(p[0], p[1]); });
      G.TreasureHunt.drawDig(ctx, pit || [pp[0], pp[1]], digProgress);
    }
    // 도시 이름은 탐험대 위에 (가려지지 않게)
    visibleCities.forEach(function (c) {
      var mark = st.cityMarks[c.id], label = mark && mark.label;
      if (!label || Math.abs(label[0] - pp[0]) > 160 || Math.abs(label[1] - pp[1]) > 90) return;
      ctx.font = '700 17px ' + ff;
      G.CityIcon.nameplate(ctx,c.name,label);
    });
    if(G.Disaster)G.Disaster.drawVolcanicAsh(ctx,toScreen,Math.atan2(.2,.4));
    if(G.Rain)G.Rain.draw(ctx,st.t,Math.atan2(.2,.4),false,null,'land',pp);
    if(st.mouse&&!UI.busy()){
      var clue=G.Explore.markerAt(st.marks||[],toScreen,st.mouse[0],st.mouse[1]);
      var landmark=!clue&&landmarkAt(st.mouse[0],st.mouse[1],G.FX.natureLandmark.hoverMargin,visibleLandmarks);
      var place=landmark && landmark.place;
      if(clue||place){
        var labelText=clue?G.Explore.markerTip(clue):place.name;
        ctx.font='600 14px '+ff;ctx.textAlign='left';
        var textWidth=ctx.measureText(labelText).width+10;
        var tx=U.clamp(st.mouse[0]+12,0,viewport.width-textWidth),ty=U.clamp(st.mouse[1]-26,0,viewport.height-21);
        ctx.fillStyle='rgba(20,14,8,.82)';ctx.fillRect(tx,ty,textWidth,21);
        ctx.fillStyle='#f2e7cc';ctx.fillText(labelText,tx+5,ty+15);
      }
    }
    // status
    if ((st.f = (st.f || 0) + 1) % 8 === 0 && el.status) {
      refreshFollow();
      var near = cityNear();
      var tN = G.Geo.terrain(l.lon, l.lat), tK = tN === 'sea' ? 'grass' : tN, M = G.Mounts, mt2 = MT();
      var su2 = M.suit(mt2.id, tK), how = mt2.id === 'walk' ? '도보' : M.get(mt2.id).name + ' ' + mt2.n + (mt2.id === 'porter' ? '패' : mt2.id === 'wagon' || mt2.id === 'reindeer' ? '대' : '필');
      var effTxt = mt2.id === 'walk' ? '' : ' — 걸음 ×' + M.speed(mt2, tK, l.party).toFixed(1) + ' · 피로 ×' + M.fatigue(mt2, tK, l.party).toFixed(2) + (M.cover(mt2, l.party) < 1 ? ' (짐승이 모자라 효과가 ' + Math.round(M.cover(mt2, l.party) * 100) + '%)' : '') + ' · 이 땅 <span class="suit ' + su2.cls + '">' + su2.mark + '</span>';
      var walkStatus = st.dir ? U.dirName(Math.atan2(st.dir[1], st.dir[0])) + '쪽으로 걷는 중' + (st.pointerWalk ? ' (마우스를 따라감)' : '') + ' · Space 정지' : st.path ? '클릭한 곳으로 이동 중 — 도착하면 정지' : followOn() ? '마우스 따라가기 켬 — 가려는 쪽 땅을 누르면 따라 걷습니다' : '땅을 누르면 그곳까지 걷습니다 · 방향키로도 걷습니다';
      var activity = st.digging ? '<b>보물 발굴 중</b>' : st.camping ? '<b>야영 중</b>' : (st.paused ? '<b>⏸ 정지</b> · ' : '') + walkStatus;
      var weatherTag=G.Rain?G.Rain.tag('land'):'';
      var windTag=G.Disaster?G.Disaster.travelTag(l):'';
      if(windTag)weatherTag=windTag+(weatherTag?' · '+weatherTag:'');
      var statusHtml = (weatherTag?weatherTag+' · ':'') + activity + ' · 탐험 ' + (l.days || 0) + '일째 · ' + how + effTxt + '<br><span class="coord">' + (TERR[tN] || TERR.grass).name + ' · ' + (l.base.type === 'ship' ? '배까지 ' : '출발 도시까지 ') + G.Geo.dist(l.lon, l.lat, l.base.lon, l.base.lat).toFixed(1) + '°' + (near ? ' · ' + near.name + ' 근처' + (function () { var of = G.Mounts.offers(near, S().date.y).map(function (id) { return G.Mounts.get(id).name; }); return of.length ? ' (성문 마구간: ' + of.join('·') + ')' : ''; })() : '') + '</span>';
      refreshDestinations(near);
      if (el.status._landHtml !== statusHtml) { el.status._landHtml = statusHtml; el.status.innerHTML = statusHtml; }
    }
  }
})(window.G = window.G || {});
