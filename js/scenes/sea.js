/* Sea scene: sailing over the procedural world, daily voyage processing, encounters. */
(function (G) {
  'use strict';
  var viewport = G.Viewport;
  var U = G.U, UI = G.UI, R = G.R, A = G.Art;
  var SEA = {};
  G.Scenes.sea = SEA;
  var DAY_SEC = 1.25;               // real seconds per game day at speed x1
  var st = null;                    // runtime state
  function S() { return G.Game.state; }
  function sailSegment(lon,lat,margin) { return sailWater(lon,lat,margin) && (!G.Hydro||!G.Hydro.ready||G.Hydro.clear([S().loc.lon,S().loc.lat],[lon,lat],G.Hydro.fleetProfile())); }
  function sailWater(lon,lat,margin) {
    if(G.Hydro&&G.Hydro.ready){var q=G.Hydro.at(lon,lat),d=G.Terrain.sample(lon,lat);if(q&&G.Hydro.isWater(q,lon,lat)||d.lake)return G.Hydro.canSail(lon,lat,G.Hydro.fleetProfile());}
    return G.Geo.isSea(lon,lat,margin);
  }
  /** 장면 시간 dt 동안 목표 쪽으로 다가가는 비율 (빠르기 k/초) — 장면 수가 달라도 같은 속도로 */
  function ease(dt, k) { return 1 - Math.exp(-dt * k); }

  // ================================================================ enter / exit
  SEA.enter = function (arg) {
    arg = arg || {};
    var s = S();
    G.Game.showLayers(true, true, false);
    if (G.SeaNews) G.SeaNews.on(true);   // 항해 중에는 소식·알림을 작게 (js/ui/seanews.js)
    if (!G.Game.ensureRenderer()) UI.toast('WebGL에 연결하지 못해 간이 해도로 항해합니다. 다음 출항 때 다시 연결합니다.', 'gear');
    if (!st || arg.depart != null || arg.fresh) st = newRuntime();
    // 출항·이어하기의 빛을 이어 간다. 날짜와 첫날 배급을 재는 dayAcc 자체는 건드리지 않는다.
    if (G.TownLight) st.lightStart = G.TownLight.hour(s) - st.dayAcc * 24;
    st.alive = true; st.busy = 0; st.keys = {};   // 앞 장면에서 끝나지 않은 일의 「바쁨」은 털어 낸다 (끝날 때 0 아래로 내려가지 않는다 — Math.max)
    if (G.EventFx) G.EventFx.preload('sea');
    if (!st.vel) st.vel = [0, 0];
    if (!st.fx && G.SeaFX) st.fx = G.SeaFX.create();
    if (!st.pose) st.pose = { roll: 0, pitch: 0, heave: 0 };
    if (G.Img.prefetchCrew) G.Img.prefetchCrew();     // 바다에서 말을 거는 동료들의 얼굴
    if (arg.depart != null) {
      var c = G.CITY_DATA[arg.depart];
      var dock = c.dock || [c.lat, c.lon];
      s.loc = { mode: 'sea', lon: dock[1], lat: dock[0], heading: s.loc.heading != null ? s.loc.heading : Math.PI, from: c.id };
      unstick(true);
      s.fleet.daysOut = 0;
      s.fleet.scurvy = Math.min(s.fleet.scurvy || 0, 10);     // 항구에서 신선한 먹을거리를 싣고 나간다
      s.sailNo = (s.sailNo || 0) + 1;                       // 출항 횟수 — 항해사에게 들을 이야기가 다시 생긴다 (js/city/tavern.js T.mateInfo)
      s.voyage = { from: c.id, found0: s.stats.found, known0: s.known.length, marks0: Object.keys(s.marks || {}).length, wins0: s.stats.wins, gold0: s.player.gold, underway: false };
      s.flags.fromEurope = c.region <= 3 && c.lon < 20;
      if (c.region === 10) s.flags.fromEurope = false;
      st.lastPort = c.id;
      st.cam = { lon: s.loc.lon, lat: s.loc.lat, zoom: st.cam ? st.cam.zoom : FXS().zoom.start };
      st.paused = false; st.vel = [0, 0]; st.stopping = false;
      st.portPromptBlock = c.id;                         // 막 나온 항구를 곧바로 다시 들어갈지 묻지 않는다
      G.State.revealChart(s.loc.lon, s.loc.lat, chartR());
      UI.toast(c.name + '에서 출항했다.', 'sail');
      if (G.Audio) G.Audio.sfx('depart');
      if (G.Achieve && G.Achieve.onVoyageStart) G.Achieve.onVoyageStart(c.id);
      // 모항 출항 배웅 (지난번 모항 출항에서 3개월이 지났으면 갈매기 떼) — js/scenes/voyagefx.js
      var gullSendoff = G.VoyageFX && G.VoyageFX.onDepart(st, c);
      if (gullSendoff && G.Audio) G.Audio.sfx('gull');
    } else {
      s.loc.mode = 'sea';
      if (!st.cam) st.cam = { lon: s.loc.lon, lat: s.loc.lat, zoom: FXS().zoom.start };
      st.paused = true;
      // 상륙했다가 배로 돌아왔다: 내리기 전의 침로·손키·속도를 털고, 배가 뭍에 걸려 있거나 뱃머리가 뭍을 보고 있으면 물 쪽으로 (QA 2026-10-21 「상륙했다가 배가 껴 있다」)
      if (arg.fromLand) clearHelm();
      if (arg.fromLand || arg.fresh || !sailWater(s.loc.lon, s.loc.lat, 0.2)) unstick(!!(arg.fromLand || arg.fresh));
      // 해전을 마치고 돌아왔을 때 자동항해 중이던 항구가 있으면 그대로 이어 간다 (예전에는 멈춘 채 다시 눌러야 했다)
      if (arg.resume && st.path && st.target && st.target.city && ((st.autoOn && !G.Routes.autoOff()) || st.pilot)) {
        st.paused = false; st.vel = [0, 0]; st.stopping = false; st.prog = null;
        UI.toast(st.target.city.name + U.jx(st.target.city.name, '으로/로') + (st.autoOn ? ' 자동항해를' : ' 바닷길을 따라 가던 항해를') + ' 이어 갑니다. (Space: 정지)', 'anchor', 3600);
      }
    }
    if (arg.resume && arg.msg) UI.toast(arg.msg, 'info');
    st.wind = R.wind(s.loc.lon, s.loc.lat, s.date, 0);
    st.windVis = { dir: st.wind.dir, spd: st.wind.spd };
    if(G.Rain)G.Rain.resume();
    if (G.ShipSprite) G.ShipSprite.preload(seaShips().map(function (sh) { return sh.type; }), 3000, true);
    buildUI();
    // 항구에서 자동항해할 곳을 정하고 출항했으면 바로 그 항구로 (js/city/harbor.js H.depart)
    if (G.Audio) G.Audio.music('sea');
    st.lastMini = -99;
    if (arg.depart != null && arg.autoTo != null && G.CITY_DATA[arg.autoTo]) return setCityTarget(G.CITY_DATA[arg.autoTo]);
  };
  SEA.exit = function (next) { pendingRoute = null; if(G.SeaFolk&&G.SeaFolk.cancelPreparation)G.SeaFolk.cancelPreparation(); if (G.Wanted && G.Wanted.cancelReveal) G.Wanted.cancelReveal(); if (G.Ship3D && (next === 'title' || next === 'create')) G.Ship3D.dispose(); /* 도시·육지에 들렀다 다시 나와도 지은 3D 모형을 그대로 쓴다 (예전에는 입항마다 버려 출항 때 다시 지었다 — 성능 점검 2026-12-13) */ if (G.Rain && next !== 'battle') G.Rain.leave(); if (G.SeaNews) G.SeaNews.on(false); if (G.Audio && G.Audio.travel) G.Audio.travel('sea', 0); if (st) { st.alive = false; st.miniJob=st.miniCache=st.miniTerr=null; delete st.crewPetFlight; st.shipWater = {}; st.fx = G.SeaFX ? G.SeaFX.create() : null; if (st.vfx) { st.vfx.bursts.length = 0; st.vfx.cutFlow = 0; st.vfx.cutWait = 0; st.vfx.impact = 0; st.vfx.I = 0; } if (st.unkey) st.unkey(); } };
  function newRuntime() {
    return { cam: null, path: null, target: null, paused: false, speed: 1, dayAcc: 0, busy: 0, keys: {}, npcs: [], wake: [], storm: 0, stormDays: 0, calm: 0, t: 0, mouse: null, lastMini: -99, dayCount: 0, toastQ: [],
      vel: [0, 0], fx: G.SeaFX ? G.SeaFX.create() : null, pose: { roll: 0, pitch: 0, heave: 0 }, turnRate: 0, accel: 0 };
  }
  SEA.runtime = function () { return st; };
  /** 손키·침로·속도를 모두 턴다 (상륙했다가 돌아왔을 때) */
  function clearHelm() {
    pendingRoute = null;
    st.vel = [0, 0]; st.path = null; st.target = null; st.dirCrs = null; st.manual = false; st.direct = false; st.pilot = false;
    st.keys = {}; st.arrows = {}; st.arrowSteer = false; st.pointerSteer = false; st.stopping = false; st.braking = false; st.cruise = false; st.thr = 0;
    st.tackTheta = 0; st.tackSide = 0; st.prog = null; st.pendingPort = null; st.turnRate = 0;
    st.riverCourse = null; st.navigationBlocked = false;
  }
  /** 배가 뭍에 걸렸으면 곁의 물로 옮기고, 뱃머리가 뭍을 보고 있으면 가장 트인 물 쪽으로 돌린다.
      heading만 볼 때(always=false)는 배가 뭍 위에 있을 때만 움직인다. 옮겼거나 돌렸으면 true */
  function unstick(always) {
    var l = S().loc, moved = false;
    if (!sailWater(l.lon, l.lat, 0.2)) {
      // 얼어붙거나 흘수가 맞지 않는 수로에 있는 배는 뭍에 걸린 배가 아니다.
      var river = G.Hydro && G.Hydro.ready && G.Hydro.at(l.lon, l.lat);
      if (G.Terrain && G.Terrain.isLake(l.lon, l.lat) || river && river.route && G.Hydro.isWater(river, l.lon, l.lat)) return false;
      var w = deepWater(l.lon, l.lat, true) || G.Nav.nearestSea(l.lon, l.lat, 4);
      if (w && sailWater(w[0], w[1], 0.2)) { l.lon = G.Geo.wrapLon(w[0]); l.lat = w[1]; moved = true; }
    }
    if (!always && !moved) return false;
    // 뱃길은 배의 실제 자리에서 찾는다. 승선할 때 이미 뜬 배를 섬 건너편 격자로 옮기지 않는다.
    // 뱃머리 앞이 물인가 (0.06°·0.15°·0.3°)
    function run(h) { var c = Math.cos(h), sn = Math.sin(h), d = 0; for (var r = 0.03; r <= 1.0001; r += 0.03) { if (!sailWater(l.lon + c * r, l.lat + sn * r, 0.2)) break; d = r; } return d; }
    if (run(l.heading || 0) >= 0.3) return moved;
    var best = null, bd = -1;
    for (var a = 0; a < 24; a++) {
      var h = a / 24 * Math.PI * 2, d = run(h);
      var score = d - Math.abs(U.angDiff(l.heading || 0, h)) * 0.02;      // 길이가 같으면 지금 뱃머리에 가까운 쪽
      if (score > bd) { bd = score; best = h; }
    }
    if (best != null && run(best) > 0) { l.heading = best; if (st.pose) { st.pose.roll = 0; st.pose.pitch = 0; } return true; }
    return moved;
  }
  SEA.unstick = unstick;
  /** 시험용: 반란 장면을 바로 띄운다 */
  SEA._mutiny = function () { return mutiny(); };
  function chartR() {
    var radius = 1.2 + R.skill('survey') * 0.45 + (G.Ships.fleetHas('scout') ? 0.3 : 0) + (G.Cabins ? G.Cabins.fx('chart', 'chart') : 0);
    return radius * (1 + R.inventionBonus('leo_screw', 'chart'));
  }
  /** 무풍이면 돛은 거의 힘을 못 쓰지만 노는 그대로 젓는다 */
  function curWind() { return st.calm > 0 ? { dir: st.wind.dir, spd: st.wind.spd, calm: true } : st.wind; }

  // ================================================================ UI
  var hudEl = {};
  function buildUI() {
    var s = S();
    UI.clearScreen();
    // 항해 중: 날짜 · 위도 · 경도 · 항해 일수 · 식량 · 식수 · 선원 · 피로 · 규율 · 계약
    var H = G.Game.hud;
    UI.hud.show([
      { k: 'date', icon: 'calendar', label: '날짜', text: H.date() },
      { k: 'lat', icon: 'compass', label: '위도', text: H.lat() },
      { k: 'lon', label: '경도', text: H.lon() },
      { k: 'days', icon: 'sail', label: '항해', text: '' },
      { k: 'food', icon: 'bread', label: '식량', text: '' },
      { k: 'water', icon: 'drop', label: '식수', text: '' },
      { k: 'crew', icon: 'people', label: '선원', text: '' },
      { k: 'fat', icon: 'hourglass', label: '피로', text: '' },
      { k: 'discipline', icon: 'shield', label: '규율', text: H.discipline().text, tip: H.discipline().tip },
      { k: 'contract', icon: 'seal', label: '계약', text: '' },
      { grow: true }
    ]);
    // input catcher
    var catcher = U.el('div', 'mapcatch');
    catcher.style.cssText = 'position:absolute;inset:0;z-index:5;cursor:crosshair';
    catcher.addEventListener('mousedown', onDown);
    catcher.addEventListener('mousemove', onMove);
    catcher.addEventListener('mouseleave', function () { st.mouse = null; });   // 하단 단추를 누르러 가도 배는 가던 쪽으로 (따라가기는 켠 그대로)
    UI.travelZoom(catcher, zoomBy);
    catcher.addEventListener('contextmenu', function (e) { e.preventDefault(); pendingRoute = null; disarmFollow(); st.path = null; st.target = null; st.dirCrs = null; st.tackTheta = 0; });
    UI.add(catcher);
    // status strip
    hudEl.status = UI.add(U.el('div', 'status-strip wood', ''));
    // minimap
    var mm = U.el('div', 'minimap parch brass-frame', '<div class="lbl">해도</div><canvas width="568" height="388"></canvas>');
    mm.onclick = function () { SEA.chart(); };
    UI.keyHint(mm.querySelector('.lbl'), 'chart');
    hudEl.mini = UI.add(mm).querySelector('canvas');
    hudEl.miniLayers = G.DiscoverySign.paperLayers(hudEl.mini, hudEl.mini.width / 2, hudEl.mini.height / 2, function () {
      if (st && st.alive) { st.lastMini = -1; st.miniJob = st.miniTerr = null; }
    });
    // wind box
    var wb = U.el('div', 'windbox wood brass-frame', '<canvas width="260" height="260" style="width:130px;height:130px"></canvas><div class="wtxt"></div>');
    hudEl.windbox = UI.add(wb); hudEl.wind = wb.querySelector('canvas'); hudEl.wtxt = wb.querySelector('.wtxt');
    // sail bar
    var bar = U.el('div', 'sailbar wood brass-frame');
    function btn(label, icon, fn, cls) { var b = U.el('button', 'btn ' + (cls || ''), G.icon(icon) + label); b.onclick = function (e) { e.stopPropagation(); b.blur(); if (!UI.busy() && !st.busy) fn(); }; bar.appendChild(b); return b; }
    hudEl.pause = btn('정지', 'pause', function () { if (st.paused) resume(); else halt(); });
    hudEl.search = btn('탐색', 'compass', function () { searchSea(); });
    var sp = U.el('div', 'speedctl');
    SPEEDS.forEach(function (k) { var o = U.el('button', 'opt' + (st.speed === k ? ' on' : ''), '×' + k); o.type = 'button'; o.dataset.speed = k; o.onclick = function (e) { e.stopPropagation(); o.blur(); if (UI.busy() || st.busy) return; st.speed = k; buildSpeed(); }; sp.appendChild(o); });
    bar.appendChild(sp);
    // 하단 메뉴는 크기가 늘 같다 (2026-10-25 — 항구 이름·비 대책 단추에 따라 너비가 바뀌어 단추 자리가 밀리면서 「상륙」을 누르려다 「낚시」를 누르던 것):
    // 입항 단추는 너비를 정해 두고 긴 항구 이름은 말줄임(전체 이름은 풍선 도움말), 비 대책 단추는 늘 자리를 지키고 비가 올 때만 누를 수 있다
    hudEl.port = btn('<span class="pn">입항</span>', 'anchor', function () { tryEnterPort(); }, 'navy portbtn');
    UI.keyHint(hudEl.port, 'confirm');
    hudEl.land = btn('상륙', 'boot', function () { tryLand(); });
    if (G.Fishing) hudEl.fish = btn('낚시', 'fish', function () { goFish(); });
    if (G.Rain) { hudEl.rain = btn('<span class="precip-label">비 대책</span>', 'drop', function () { if (!G.Rain.active()) return; st.busy++; G.Rain.ask(false).then(function () { st.busy = Math.max(0, st.busy - 1); refreshButtons(); }, function () { st.busy = Math.max(0, st.busy - 1); }); }); hudEl.rain.classList.toggle('disabled', !G.Rain.active()); }
    hudEl.chart = btn('해도', 'map', function () { SEA.chart(); });
    hudEl.notebook = btn('수첩', 'book', function () { st.busy++; G.Info.open().then(function () { st.busy = Math.max(0, st.busy - 1); }); });
    hudEl.follow = btn('', 'mouse', function () { toggleFollow(); }, 'follow');
    // 긴 하단 메뉴에 가려지지 않도록 지도 확대 단추는 오른쪽 위에 둔다.
    var zb = U.el('div', 'sea-zoom wood brass-frame'); zb.setAttribute('role', 'group'); zb.setAttribute('aria-label', '지도 확대');
    function zoomButton(label, title, fn) { var b = U.el('button', 'btn small', label); b.title = title; b.setAttribute('aria-label', title); b.onclick = function (e) { e.stopPropagation(); b.blur(); fn(); }; zb.appendChild(b); }
    zoomButton('－', '지도 축소', function () { zoomBy(0.8); });
    hudEl.zoom = U.el('output', '', (st.cam.zoom / FXS().zoom.reference).toFixed(1) + '×'); hudEl.zoom.title = '지도 배율 · +/− 키로 조절'; zb.appendChild(hudEl.zoom);
    zoomButton('＋', '지도 확대', function () { zoomBy(1.25); });
    zoomButton('선박 확대', '선박을 ' + FXS().zoom.shipPreset + '배율로 보기', function () { var z = FXS().zoom; st.cam.zoomT = z.reference * z.shipPreset; });
    zoomButton('기본', '기본 배율로 돌아가기', function () { st.cam.zoomT = FXS().zoom.start; });
    UI.add(zb);
    if (G.SeaInstruments) G.SeaInstruments.mount(wb, zb);
    hudEl.settings = G.Info.settingsButton('', function () { return !st.busy; }, function () { st.busy++; }, function () { st.busy = Math.max(0, st.busy - 1); });
    bar.appendChild(hudEl.settings);   // 맨 오른쪽: 설정 (수첩 밖)
    KEY_HINTS.forEach(function (h) { if (hudEl[h[0]]) UI.keyHint(hudEl[h[0]], h[1]); });
    UI.add(bar);
    if (G.SeaBar) G.SeaBar.mount(bar, hudEl);
    hudEl.bar = bar; st.followArmed = false;
    if (G.HudPin) { G.HudPin.pin(mm, 'minimap', '해도'); G.HudPin.pin(wb, 'windbox', '바람 판'); G.HudPin.pin(hudEl.status, 'seastatus', '항해 상태판'); }   // 상태판도 끌어서 옮긴다 (베타 피드백 2026-11-02)   // 단추줄 위에 · 끌어서 옮기기 (js/ui/hudpin.js — 2026-10-30)
    refreshBar(); refreshHud(); refreshButtons();   // 일지를 연 첫 화면부터 입항 가능한 항구만 표시한다.
    if (st.unkey) st.unkey();
    st.unkey = UI.pushKey(onKey);
    document.onkeyup = function (e) { if (st) { ['left', 'right', 'up', 'down'].forEach(function (a) { if (G.Keys.is(e, a)) { st.keys[a] = false; if (st.arrows) st.arrows[a] = false; } }); } };
    // 창을 벗어나면 누르고 있던 키를 잊는다 (떼는 신호를 못 받아 대각선이 남지 않게)
    if (!SEA._blurHooked) { SEA._blurHooked = true; window.addEventListener('blur', function () { if (st) { st.keys = {}; st.arrows = {}; } }); }
  }
  function refreshBar() {
    if (!hudEl.pause) return;
    hudEl.pause.innerHTML = G.icon(st.paused ? 'sail' : 'pause') + (st.paused ? '출발' : '정지');
  }
  function refreshHud() {
    var s = S(), f = s.fleet, H = G.Game.hud;
    UI.hud.set('date', H.date());
    UI.hud.set('lat', H.lat()); UI.hud.set('lon', H.lon());
    UI.hud.set('days', (f.daysOut || 0) + '일째');
    var food = H.supply('food'), water = H.supply('water');
    UI.hud.set('food', food.text, food.warn); UI.hud.set('water', water.text, water.warn);
    UI.hud.tip('food', food.tip); UI.hud.tip('water', water.tip);
    UI.hud.set('crew', f.crew + '명' + (f.crew < R.crewMin() ? '<small>/' + R.crewMin() + '</small>' : ''), f.crew < R.crewMin());
    UI.hud.set('fat', Math.round(f.fatigue) + '%', f.fatigue > 60);
    var discipline = H.discipline(); UI.hud.set('discipline', discipline.text, discipline.warn);
    var k = H.contract(); UI.hud.set('contract', k.text, k.warn); UI.hud.tip('contract', k.tip);
  }
  SEA.refreshHud = refreshHud;

  // ================================================================ input
  function stagePos(e) { return viewport.point(e, G.Game.canvases().overlay); }
  // st.qo: 이번 장면을 그릴 때 쓴 해일 흔들림(화면 px, js/art/quakefx.js) — 카메라(st.cam)에는 더하지 않고 그리기·클릭 변환에만
  function toWorld(x, y) { var o = st.qo, lon = st.cam.lon + (x - (o ? o[0] : 0) - viewport.cx) / st.cam.zoom, lat = st.cam.lat - (y - (o ? o[1] : 0) - viewport.cy) / st.cam.zoom; return G.Terrain ? G.Terrain.unproject(lon, lat) : [lon, lat]; }
  function project(cam, lon, lat, o, out) {
    var rise = G.Terrain ? G.Terrain.lift(lon, lat) : 0;
    var x = viewport.cx + G.Geo.wrapLon(lon - cam.lon) * cam.zoom + (o ? o[0] : 0);
    var y = viewport.cy - (lat + rise - cam.lat) * cam.zoom + (o ? o[1] : 0);
    if (!out) return [x, y];
    out[0] = x; out[1] = y; return out;
  }
  function toScreen(lon, lat) { return project(st.cam, lon, lat, st.qo); }
  // 항적은 점 하나를 그린 뒤 다음 점을 읽는다. 다른 표식에는 각자 보관할 좌표를 돌려준다.
  var wakePoint = [0, 0];
  function wakeScreen(lon, lat) { return project(st.cam, lon, lat, st.qo, wakePoint); }
  // 아직 출항하지 않아도 항구 앞의 숲과 바위를 실제 항해와 같은 자리에 한 조각씩 준비한다.
  SEA.prepareShore = function (cam) {
    if (!G.TerrainArt) return true;
    G.TerrainArt.draw(null, cam, function (lon, lat) { return project(cam, lon, lat); });
    return !G.TerrainArt.stats().pendingChunks && (!G.VolcanoArt || G.VolcanoArt.prepare(cam));
  };
  SEA.toScreen = function (lon, lat) { return toScreen(lon, lat); };
  /* 마우스 따라가기 (기본 끔 · 수첩 옆 단추나 Shift로 켬/끔, G.Ctrl)
     · 끔: 마우스를 옮겨도 배는 그대로 — 바다를 누르면 그곳까지 간다
     · 켬: 가려는 쪽 바다를 한 번 누르면 그쪽으로 뱃머리를 돌려 따라가기 시작(st.followArmed), 그 뒤로는 마우스를 옮기는 것만으로 방향을 튼다.
       도시·표식·배를 누르면 예전처럼 그리로 간다. 방향키·숫자판·Space·우클릭을 쓰면 따라가기를 멈추고, 다시 누르면 이어 간다
     · 조작 감도(G.Ctrl.sens): 배 둘레의 무시 반지름, 침로가 따라 도는 빠르기, 무시하는 작은 각도 */
  function followOn() { return !!(G.Ctrl && G.Ctrl.follow()); }
  function sens() { return G.Ctrl ? G.Ctrl.sens() : { seaDeadPx: 38, seaTurn: 0, deadDeg: 0, arrowK: 1, leadK: 1 }; }
  function disarmFollow() { if (!st) return; st.followArmed = false; st.pointerSteer = false; st.pointerWant = null; st.pointerTurning = false; }
  function toggleFollow() { if (!G.Ctrl) return; if (!G.Ctrl.toggle()) disarmFollow(); refreshFollow(); }
  SEA.toggleFollow = toggleFollow;
  /** 단추 모양을 맞추고, 설정 창에서 껐으면 따라가기를 멈춘다 */
  function refreshFollow() { if (!st) return; if (!followOn() && st.followArmed) disarmFollow(); if (G.Ctrl) { G.Ctrl.paintButton(hudEl.follow); if (G.SeaBar) G.SeaBar.fit(hudEl.bar); else G.Ctrl.fitBar(hudEl.bar); } }
  function onMove(e) {
    st.mouse = stagePos(e);
    if (UI.busy() || st.busy || st.path || e.buttons) return;
    if (!followOn() || !st.followArmed) return;            // 따라가기를 켜고 한 번 눌러야 마우스를 따라간다
    pointerCourse(st.mouse);
  }
  /** 커서를 둔 방향으로 계속 간다. 처음(누른 때)은 곧바로 그쪽으로, 그 뒤로는 침로가 조작 감도만큼 천천히 따라 돈다(pointerTurn). */
  function pointerCourse(p) {
    pendingRoute = null;
    var l = S().loc, q = toScreen(l.lon, l.lat), dx = p[0] - q[0], dy = q[1] - p[1];
    var dead = sens().seaDeadPx || (((G.BALANCE || {}).pointerControl || {}).seaDeadPx) || 38;
    if (Math.hypot(dx, dy) < dead) { stopPointerCourse(); return false; }
    var ang = Math.atan2(dy, dx);
    if (!st.pointerSteer || st.dirCrs == null) {
      takeCourse(ang);
      st.pointerSteer = true; st.followArmed = true; st.pointerWant = ang; st.pointerTurning = false;
    } else {
      if (Math.abs(U.angDiff(st.pointerWant, ang)) > 0.6) st.riverCourse = null;
      st.pointerWant = ang; st.stopping = false;
      if (!(sens().seaTurn > 0)) { st.dirCrs = ang; st.crs = ang; st.pointerTurning = false; }   // 빠르게: 곧바로
      if (st.paused) { st.paused = false; refreshBar(); }
    }
    return true;
  }
  /** 마우스 따라가기: 침로를 커서 쪽으로 차츰 돌린다 (실제 시간 기준). 커서가 deadDeg보다 덜 비켜났으면 그대로 두고, 한번 돌기 시작하면 다 맞출 때까지 돈다 */
  function pointerTurn(dt) {
    if (!st.pointerSteer || st.pointerWant == null || st.dirCrs == null || st.path) return;
    var K = sens(); if (!(K.seaTurn > 0)) return;
    var diff = U.angDiff(st.dirCrs, st.pointerWant), ad = Math.abs(diff);
    if (!st.pointerTurning) { if (ad <= (K.deadDeg || 0) * Math.PI / 180) return; st.pointerTurning = true; }
    var rate = courseRate(dt, ad);                           // 방향키와 같은 셈 (courseRate) — 배의 키·배속을 곱하고, 크게 비켜나면 조금 더 빨리
    st.dirCrs += U.clamp(diff, -rate, rate); st.crs = st.dirCrs;
    if (ad <= rate + 0.004) st.pointerTurning = false;
  }
  SEA.pointerTurn = pointerTurn;
  function stopPointerCourse() {
    if (!st || !st.pointerSteer || st.path) return;
    st.pointerSteer = false; st.pointerWant = null; st.pointerTurning = false; st.dirCrs = null; st.crs = null; st.target = null;
    halt();          // 배 위에 커서를 두면 선다 (따라가기는 켠 그대로 — 커서를 다시 옮기면 간다)
  }
  function zoomBy(k) { var z = FXS().zoom; st.cam.zoomT = U.clamp((st.cam.zoomT || st.cam.zoom) * k, z.min, z.max); }
  function onDown(e) {
    if (e.button !== 0 || UI.busy() || st.busy) return;
    pendingRoute = null;
    var p = stagePos(e);
    // click on a city marker?
    var hit = cityAt(p[0], p[1]);
    if (hit) { setCityTarget(hit); return; }
    var mk = G.Explore.markerAt(st.marks || [], toScreen, p[0], p[1]);
    var landmark = !mk && landmarkAt(p[0], p[1]);
    if (landmark) {
      var site=G.DiscoveryIcon.layout(landmark,1,st.cam.zoom).point;
      if (landmark.how === 'land') {
        UI.toast('「' + landmark.name + '」 가까운 해안으로 향합니다.', 'boot', 3200);
        var shore = G.Nav.nearestSea(site[0], site[1], 6); if (shore) { setTarget(shore[0], shore[1], null); return; }
      }
      setTarget(site[0], site[1], null); return;
    }
    var npc = npcAt(p[0], p[1]);
    if (npc) { approachNpc(npc); return; }
    if (G.SeaMonsters) {
      var monsters = G.SeaMonsters.near(S().loc.lon, S().loc.lat, G.BALANCE.seaMonsters.sight);
      var monster = monsters.filter(function (m) { var q = toScreen(m.lon, m.lat); return Math.hypot(q[0] - p[0], q[1] - p[1]) < 40; })[0];
      if (monster) {
        if (G.Geo.dist(S().loc.lon, S().loc.lat, monster.lon, monster.lat) <= G.BALANCE.seaMonsters.meetRange) encounterMonster(monster);
        else setTarget(monster.lon, monster.lat, null);
        return;
      }
    }
    if (mk) {
      if (mk.d.how === 'land') { UI.toast('해안 가까이 가서 상륙하면 조사할 수 있습니다.', 'boot', 3200); var sea = G.Nav.nearestSea(mk.lon, mk.lat, 6); if (sea) { setTarget(sea[0], sea[1], null); return; } }
      setTarget(mk.lon, mk.lat, null); return;
    }
    var sp = shorePortAt(p[0], p[1]);
    if (sp) { setCityTarget(sp); return; }
    if (followOn()) { st.followArmed = true; st.pointerSteer = false; pointerCourse(p); return; }   // 마우스 따라가기: 누른 쪽으로 돌아 따라가기 시작
    var w = toWorld(p[0], p[1]);
    setTarget(w[0], w[1], null);
  }
  // 숫자판 여덟 방향 (위=북). 숫자판이 없는 자판을 위해 윗줄 대각선 숫자도 받는다
  var NUMDIR = { Numpad1: [-1, -1], Numpad2: [0, -1], Numpad3: [1, -1], Numpad4: [-1, 0],
    Numpad6: [1, 0], Numpad7: [-1, 1], Numpad8: [0, 1], Numpad9: [1, 1] };
  // 방향키·WASD = 그 방위로 간다 (↑ 북 · ↓ 남 · ← 서 · → 동, 두 키를 함께 누르면 대각선)
  var ARROWDIR = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
  function directionAction(e) { return ['left', 'right', 'up', 'down'].filter(function (a) { return G.Keys.is(e, a); })[0] || null; }
  /** 방향키 방식: 'dir' = 누른 방위로 계속 간다(기본) · 'helm' = 손으로 키를 잡는다(예전 방식) */
  function helmMode() { var s = S(); return !!(s && s.settings && s.settings.keyMode === 'helm'); }
  SEA.helmMode = helmMode;
  /** 지금 누르고 있는 방향키들이 가리키는 방위 (없거나 서로 지우면 null) */
  function arrowAngle() {
    var x = 0, y = 0, a = st.arrows || {};
    for (var k in a) if (a[k] && ARROWDIR[k]) { x += ARROWDIR[k][0]; y += ARROWDIR[k][1]; }
    x = Math.sign(x); y = Math.sign(y);
    return (x || y) ? Math.atan2(y, x) : null;
  }
  function onKey(e) {
    if (!st || !st.alive || G.Game.scene !== SEA) return false;
    var k = e.key;
    if (UI.busy()) return false;
    if (G.Ctrl && G.Ctrl.isToggleKey(e)) { toggleFollow(); return true; }   // Shift: 마우스 따라가기 켬/끔
    if (G.Keys.is(e, 'confirmAlt') || directionAction(e) || e.code === 'Numpad5' || NUMDIR[e.code]) { if (st.followArmed) disarmFollow(); }   // 손으로 몰면 따라가기를 멈춘다(다시 누르면 이어 간다)
    // 스페이스: 정지 (돛을 거두고 미끄러지다 선다). 멈춘 채 항구가 가까우면 정박.
    // 손으로 키 잡는 방식에서는 예전처럼 정지·순항을 오간다
    if (G.Keys.is(e, 'confirmAlt')) {
      if (pendingRoute) { halt(); return true; }
      if (helmMode()) {
        if (st.stopping) { if (portNear()) { tryEnterPort(); return true; } resume(); return true; }
        if (!st.paused) { halt(); return true; }
        if (portNear()) { tryEnterPort(); return true; }
        resume(); return true;
      }
      if (st.stopping) { if (portNear()) tryEnterPort(); return true; }
      if (!st.paused) { halt(); return true; }
      if (portNear()) { tryEnterPort(); return true; }
      // 자동항해·침로를 잡아 둔 채 멈췄으면 Space로 다시 간다 (방향키를 누르면 자동항해가 풀리므로)
      if (st.path || st.dirCrs != null) { if (!e.repeat) resume(); return true; }
      if (!e.repeat) UI.toast('멈춰 있습니다. 방향키로 가려는 쪽을 누르면 출발합니다.', 'sail', 2600);
      return true;
    }
    // 바꾼 키가 M·숫자판 같은 보조 단축키와 겹쳐도 설정한 동작이 먼저다.
    if (G.Keys.is(e, 'speedHalf')) { st.speed = 0.5; buildSpeed(); return true; }
    if (G.Keys.is(e, 'speed1')) { st.speed = 1; buildSpeed(); return true; }
    if (G.Keys.is(e, 'speed2')) { st.speed = 2; buildSpeed(); return true; }
    if (G.Keys.is(e, 'speed3')) { st.speed = 4; buildSpeed(); return true; }
    if (G.Keys.is(e, 'confirm')) { tryEnterPort(); return true; }
    // 방향키: 누르고 있는 동안 뱃머리가 그 방위(← 서 · → 동 · ↑ 북 · ↓ 남, 두 키 = 북서·남동 …) 쪽으로
    // 차츰 돌아가고, 떼면 그때 향한 쪽으로 곧게 나아간다. 지그재그 없이 뱃머리 쪽으로 가며(맞바람이면 느림), Space로 정지
    var dirAction = directionAction(e);
    if (!helmMode() && dirAction) {
      st.arrows = st.arrows || {}; st.arrows[dirAction] = true;
      if (e.repeat) return true;          // 누르고 있는 동안 되풀이되는 신호는 무시
      var ang = arrowAngle(); if (ang == null) return true;
      var l0 = S().loc;
      if (!st.arrowSteer || st.dirCrs == null || st.paused || st.stopping) takeCourse(st.paused && shipSpeed() < 0.02 ? l0.heading : (st.dirCrs != null ? st.dirCrs : l0.heading));
      st.arrowSteer = true;
      var river = riverAt(l0);
      st.riverCourse = river ? chooseRiverCourse(river, ang) : null;
      monsoonWarn(l0.lon + Math.cos(ang) * 15, l0.lat + Math.sin(ang) * 15);
      return true;
    }
    // (손으로 키 잡기 방식) 방향키 = 손으로 키를 잡는다: ↑ 누르는 동안 돛을 펴고 나아감(떼면 서서히 멈춤), ←→ 뱃머리, ↓ 돛을 거둬 세움
    if (dirAction) {
      var kk = dirAction;
      leaveAuto();
      if (!st.manual) {
        var moving = !st.paused && (st.path || st.dirCrs != null);
        st.manual = true; st.cruise = false; st.thr = moving ? 1 : 0;     // 가던 배는 그 힘을 이어받아 서서히 늦춘다
      }
      pendingRoute = null; st.keys[kk] = true; st.path = null; st.target = null; st.dirCrs = null; st.tackTheta = 0; st.tackSide = 0;
      if (kk === 'down') { st.cruise = false; st.braking = true; }          // 한 번 눌러도 돛을 거둬 멈출 때까지 세운다
      else if (kk === 'up') { st.navigationBlocked = false; st.braking = false; st.stopping = false; if (st.paused) { st.paused = false; refreshBar(); } }
      return true;
    }
    // 숫자판 1~9 = 여덟 방향 침로(5는 정지)
    if (e.code === 'Numpad5') { leaveAuto(); st.path = null; st.target = null; st.dirCrs = null; st.manual = false; halt(); return true; }
    if (NUMDIR[e.code]) {
      var d = NUMDIR[e.code];
      takeCourse(Math.atan2(d[1], d[0]));
      return true;
    }
    // 하단 단추의 단축키 (기본 M 해도 · L 상륙 · F 낚시 · S 탐색 · R 비 대책 — 설정에서 바꾸거나 뺀다). 물리 키로 받아 한글 입력 상태에서도 먹는다 (2026-11-22)
    // 단추를 누른 것과 똑같이 — 다른 창이 떠 있거나 바쁜 동안은 단추처럼 무시된다
    for (var hi = 0; hi < KEY_HINTS.length; hi++) {
      if (!G.Keys.is(e, KEY_HINTS[hi][1])) continue;
      var hb = hudEl[KEY_HINTS[hi][0]];
      if (hb && !e.repeat) hb.click();
      return !!hb;
    }
    if (k === '+' || k === '=') { zoomBy(1.2); return true; }
    if (k === '-') { zoomBy(1 / 1.2); return true; }
    return false;
  }
  // 항해 배속: ×0.5(천천히 — 해안·해협을 손으로 몰 때) · ×1 · ×2 · ×4
  var SPEEDS = [0.5, 1, 2, 4];
  function buildSpeed() { U.$$('.speedctl .opt').forEach(function (o, i) { o.classList.toggle('on', SPEEDS[i] === st.speed); }); if (G.SeaBar) G.SeaBar.sync(hudEl.bar); }

  // ================================================================ targets & path
  /** 목적지를 잡는다. 항구든 바다든 늘 바닷길(G.Nav.seaPath — 뭍·섬을 돌아가는 길)을 따라간다.
      · 자동항해: 익숙한 항로(G.Routes — 한 번 곧장 오간 두 항구)의 항구를 고르면 ×4로 입항까지 (손으로 몰면 그 항해에서는 풀림)
      · 바닷길 따라: 처음 가는 항구·바다·자동항해를 푼 항해 — 같은 길을 따라가되 배속은 그대로
      · 길을 못 찾을 때만(다른 바다로 이어지지 않음) 예전처럼 곧장 침로 */
  /** 계절풍 바다를 지나는 뱃길이 맞바람이면 부관이 한 번 일러 준다 (목적지마다 한 번) */
  /** 상태 줄: 계절풍 바다라면 지금 계절풍과, 가는 방향이 맞바람인지 */
  function monsoonTag() {
    if (!G.Monsoon) return '';
    var l = S().loc, z = G.Monsoon.at(l.lon, l.lat); if (!z) return '';
    var ph = G.Monsoon.phase(z), fit = G.Monsoon.fit(st.crs != null && !st.manual ? st.crs : l.heading, ph);
    return ' · ' + G.Monsoon.NAME[ph] + ' ' + (fit === '맞바람' ? '<span style="color:#ff9f7a">맞바람</span>' : fit);
  }
  function monsoonWarn(lon, lat) {
    if (!G.Monsoon || !st) return;
    var l = S().loc, a = G.Monsoon.advice([l.lon, l.lat], [lon, lat]);
    if (!a || !a.head) return;
    var key = Math.round(lon) + ',' + Math.round(lat) + ':' + a.phase;
    if (st.monsoonWarned === key) return;
    st.monsoonWarned = key;
    UI.toast(G.Scenes.mateSpeaker('nav').name + ': 제독, ' + a.text, 'wind', 9000);
  }
  SEA.monsoonWarn = monsoonWarn;
  /** 자동항해 중 손으로 몰면(방향키·숫자판·바다 누르기·곧장 침로) 자동항해가 풀린다.
      이번 항해에는 다시 못 쓰고, 다음 항구에 들어간 뒤 그 항구와 이어진 항로에서 다시 쓴다 (G.Routes.autoOff) */
  function endAuto() {
    st.autoOn = false;
    if (st.speedBeforeAuto != null) { st.speed = st.speedBeforeAuto; st.speedBeforeAuto = null; buildSpeed(); }   // 자동항해 전 배속으로 돌린다
  }
  function leaveAuto() {
    if (!st || !st.autoOn) return;
    endAuto();
    var v = S().voyage; if (v) v.autoOff = true;
    UI.toast('자동항해를 풀고 손으로 배를 몹니다. 자동항해는 다음 항구에 들어가면 그 항구와 이어진 항로에서 다시 쓸 수 있습니다.', 'sail', 5200);
  }
  SEA.leaveAuto = leaveAuto;
  var pendingRoute = null;
  SEA.planningRoute = function () { return !!pendingRoute; };
  function setTarget(lon, lat, city, onReady) {
    if (st) st.chase = null;          // 다른 곳을 고르면 쫓던 배는 놓는다 (approachNpc가 다시 건다)
    var s = S(), RT = G.Routes;
    var auto = !!(city && RT.isOpen(RT.origin(), city.id));      // 자동항해(×4)는 익숙한 항로의 항구만
    if (!auto) leaveAuto();
    monsoonWarn(lon, lat);
    var request = pendingRoute = {}, here = st, loc = s.loc;
    disarmFollow();
    function current() { return pendingRoute === request && st === here && here.alive && S() === s && s.loc === loc; }
    function accept(path, reason) {
      pendingRoute = null;
      var ok = applyTarget(path, reason, lon, lat, city, auto);
      if (ok && onReady) onReady();
      return ok;
    }
    try {
      var result = G.Nav.planSeaRoute([loc.lon, loc.lat], [lon, lat], current, accept);
      if (result && result.then) {
        refreshButtons();
        return result.catch(failed);
      }
      return result;
    } catch (err) { return failed(err); }
    function failed(err) {
      if (current()) { pendingRoute = null; stopBlockedCourse('바닷길을 다시 골라 주십시오.'); }
      console.error(err); return false;
    }
  }
  function applyTarget(path, reason, lon, lat, city, auto) {
    var s = S();
    if (!path) {
      if (reason) { stopBlockedCourse(reason); return false; }
      if (auto || !G.Nav.clear([s.loc.lon, s.loc.lat], [lon, lat])) { stopBlockedCourse('그곳까지 가는 바닷길을 찾을 수 없습니다.'); return false; }
      setCourse(lon, lat, city); return true;                   // 수로 제한이 없는 바다에서만 곧장 침로
    }
    // make path longitudes relative to the ship
    st.path = path; st.pathI = 1; st.target = { lon: path[path.length - 1][0], lat: path[path.length - 1][1], city: city }; st.pointerSteer = false; st.followArmed = false; st.pointerWant = null;
    st.manual = false; st.warnedFor = null; st.repath = 0; st.direct = false; st.pilot = !auto;
    if (auto) {
      // 자동항해를 시작하면 ×4로 빨리 간다 (G.FX.autoSailSpeed). 손으로 몰면 leaveAuto가 이전 배속으로 돌린다
      var fast = (G.FX && G.FX.autoSailSpeed) || 4;
      if (!st.autoOn && st.speed !== fast) { st.speedBeforeAuto = st.speed; st.speed = fast; buildSpeed(); }
      st.autoOn = true;
    }
    freshCourse(null);
    st.stopping = false; st.prog = null;     // Space로 돛을 거두던 중이었어도 다시 돛을 편다 (예전에는 멈추는 중에 항구를 누르면 길만 잡고 그대로 섰다)
    if (st.paused) { st.paused = false; refreshBar(); }
    return true;
  }
  SEA.setTarget = setTarget;
  /** 침로: 목적지 쪽으로 곧장 간다 (뭍을 돌아가는 뱃길은 찾지 않는다) */
  function setCourse(lon, lat, city) {
    pendingRoute = null;
    if (st) st.chase = null;
    var s = S(), l = s.loc;
    leaveAuto();
    monsoonWarn(lon, lat);
    st.path = [[l.lon, l.lat], [lon, lat]]; st.pathI = 1; st.target = { lon: lon, lat: lat, city: city }; st.pointerSteer = false; st.followArmed = false; st.pointerWant = null;
    st.manual = false; st.warnedFor = null; st.repath = 0; st.direct = true; st.pilot = false;
    l.heading = Math.atan2(lat - l.lat, G.Geo.wrapLon(lon - l.lon));
    freshCourse(l.heading); st.stopping = false;
    if (st.paused) { st.paused = false; refreshBar(); }
  }
  SEA.setCourse = setCourse;
  /** 맞바람을 정면으로 안고 손으로 몰 때: 부관이 「지그재그로 거슬러 오를까요?」 — 예면 지금 뱃머리 방위로 침로를 잡는다(자동 지그재그) */
  async function askTack() {
    st.busy++;
    var v = null;
    try {
      var zig = !G.Ctrl || !G.Ctrl.tackMode || G.Ctrl.tackMode() !== 'off';   // 설정 「맞바람 지그재그」가 곧게면 침로만 잡아 준다
      v = await UI.autoRun(function () { return UI.ask(zig ? '제독, 바람을 정면으로 안고 있어 배가 거의 나아가지 못합니다. 이 방위로 지그재그를 하며 거슬러 오를까요?'
        : '제독, 바람을 정면으로 안고 있어 배가 거의 나아가지 못합니다. 이 방위로 침로를 잡을까요? 돛을 비스듬히 받아 곧게 거슬러 오르겠습니다.', [
        { label: zig ? '지그재그로 거슬러 오른다' : '침로를 잡고 거슬러 오른다', value: 'tack' }, { label: '이대로 손으로 몬다', value: null }], G.Scenes.mateSpeaker('first')); });
    } catch (e) { console.error(e); }
    st.busy = Math.max(0, st.busy - 1);
    if (v === 'tack') { takeCourse(S().loc.heading); UI.toast((G.Ctrl && G.Ctrl.tackMode && G.Ctrl.tackMode() === 'off' ? '침로를 잡고 거슬러 오릅니다.' : '지그재그로 거슬러 오릅니다.') + ' 방향키를 누르면 다시 손으로 몹니다.', 'sail', 4200); }
  }
  /** 사각돛 배가 맞바람에 굼뜰 때 부관이 일러 준다: 조선소 「개조」의 삭구 개량·돛 바꾸기 (일지마다 한 번) */
  function upwindTip() {
    var s = S(), fi = R.fleetInfo, sh = fi && fi.slow; if (!sh || fi.row) return;
    var sq = sh.sails.filter(function (k) { return k === 'sq'; }).length;
    if (sq * 2 < sh.sails.length || (sh.rig || 0) >= 3) return;
    if (s.flags.upTipDay != null) return;
    s.flags.upTipDay = s.day; st.tackDays = 0;
    var nm = (G.Scenes.mateSpeaker('first') || {}).name;
    UI.toast((nm ? nm + ': ' : '') + '맞바람에 ' + sh.name + '호(사각돛)가 굼뜹니다. 조선소 「개조」에서 삭구 개량이나 돛 바꾸기를 하면 거슬러 오르기가 한결 나아집니다. 항해술이 높을수록 지그재그 손실도 줄어듭니다.', 'sail', 9000);
  }
  /** 숫자판 여덟 방향: 그 방위로 계속 간다 (맞바람이면 지그재그로 거슬러 오른다) */
  function takeCourse(ang) {
    pendingRoute = null;
    leaveAuto();
    st.path = null; st.target = null; st.manual = false; st.direct = false; st.keys = {}; st.arrowSteer = false; st.pointerSteer = false;
    freshCourse(ang); st.dirCrs = ang; st.stopping = false;     // 멈추던 중이어도 다시 돛을 편다
    if (st.paused) st.paused = false;
    refreshBar(); refreshButtons();
  }
  SEA.takeCourse = takeCourse;
  function freshCourse(crs) { st.arrowSteer = false; st.braking = false; st.dirCrs = null; st.crs = crs; st.dW = Infinity; st.xt = 0; st.tackSide = 0; st.tackTheta = 0; st.noTack = 0; st.cruise = false; st.thr = 0; st.riverCourse = null; st.riverRetry = false; st.navigationBlocked = false; }
  /** 멈춘다: 나아가던 힘도 없앤다 (항로·침로는 남겨 둬 다시 출발할 수 있다) */
  /** 멈춘다: 돛을 거두고 남은 관성으로 미끄러지다 선다 (거의 서 있으면 곧바로). 항로·침로는 남겨 둔다 */
  function halt() {
    pendingRoute = null;
    st.cruise = false; st.braking = false; st.thr = 0; st.keys = {};
    if (!st.paused && shipSpeed() > FXS().stopSpeed * 2) st.stopping = true;
    else { st.paused = true; st.stopping = false; st.vel = [0, 0]; }
    refreshBar(); refreshButtons();
  }
  /** 다시 나아간다: 수동 조타 중이었으면 순항(↑를 누르고 있지 않아도 돛을 편 채로 간다) */
  function resume() {
    pendingRoute = null;
    if (st.navigationBlocked) {
      UI.toast('다른 목적지를 고르거나 방향키로 새 침로를 잡으십시오.', 'anchor');
      return;
    }
    if (st.manual) { st.cruise = true; st.braking = false; }
    st.stopping = false; st.paused = false; refreshBar();
  }
  function FXS() { return (G.FX && G.FX.ship) || { accel: 0.32, decel: 0.55, lateral: 0.2, maxDrift: 0.42, stopSpeed: 0.03, arriveSlow: 0.3, heave: 1, pitch: 1, roll: 1, camLead: 0.22, refSpeed: 1.1 }; }
  function shipSpeed() { return st.vel ? Math.hypot(st.vel[0], st.vel[1]) : 0; }
  SEA.shipSpeed = shipSpeed;
  SEA.halt = halt; SEA.resume = resume;
  /** 함대에서 가장 둔한 배의 키 (선회력 0.6~1.5) */
  function turnAbility() {
    var m = null;
    S().fleet.ships.forEach(function (s) { var t = G.SHIP[s.type]; if (t) m = m == null ? (t.turn || 1) : Math.min(m, t.turn || 1); });
    return U.clamp(m == null ? 1 : m, 0.6, 1.5);
  }
  /* 침로를 돌리는 빠르기 — 방향키(방위로 가기)와 마우스 따라가기가 같은 셈을 쓴다 (2026-11-11 사용자 요청: 키보드·마우스 선회 차이).
     예전에는 방향키 0.9라디안/실제 초 × 배의 키(배속과 상관없이), 마우스 1.5 × 비켜난 각(배의 키·배속과 상관없이)이라
     같은 배·보통 감도에서 90° 도는 데 방향키 1.8초·마우스 1.0초, ×4 배속에서는 방향키의 도는 반경이 마우스의 약 2배·누르기(항로)의 약 12배였다.
     이제: 조작 감도의 seaTurn × 함대에서 가장 둔한 배의 키 × 배속 (게임 속 시간 — 배속을 올려도 도는 반경이 같다) × 크게 비켜날수록 조금 더(비켜난 각/1.2).
     seaTurn이 0(빠르게)이면 곧바로(null) — 둘 다 선체가 도는 빠르기(HULL_TURN, steer)만 남는다 */
  var HULL_TURN = 2.6;   // 선체가 뱃머리를 돌리는 빠르기 (라디안/게임 속 초 × 배의 키) — 바다를 눌러 잡은 항로·숫자판 침로도 이 빠르기로 돈다
  function courseRate(dt, ad) {
    var K = sens(); if (!(K.seaTurn > 0)) return null;
    return K.seaTurn * turnAbility() * (st.speed || 1) * Math.max(1, ad / 1.2) * dt;
  }
  SEA.courseRate = courseRate;
  /** 방향키로 침로 돌리기: 누른 방위 쪽으로 마우스 따라가기와 같은 빠르기로(courseRate), 떼면 멈춘다 */
  function arrowTurn(dt) {
    if (!st.arrowSteer || st.dirCrs == null || helmMode()) return;
    var want = arrowAngle(); if (want == null) { st.arrowHeld = 0; return; }
    st.arrowHeld = (st.arrowHeld || 0) + dt;
    var diff = U.angDiff(st.dirCrs, want);
    if (Math.abs(diff) > 3.1) diff = Math.abs(diff);          // 정반대면 왼쪽(반시계)으로 돈다
    var rate = courseRate(dt, Math.abs(diff));
    if (rate == null) { st.dirCrs = st.dirCrs + diff; st.crs = st.dirCrs; return; }   // 빠르게: 곧바로 (마우스와 같다)
    st.dirCrs += U.clamp(diff, -rate, rate); st.crs = st.dirCrs;
  }
  SEA.arrowTurn = arrowTurn;
  SEA._steer = function (dt, spd) { steer(dt, spd); };   // 시험용 — 뱃머리 돌리기만 (tests/sea_turn_balance_smoke.js)
  function turnKey() { var k = st.keys; return (k.left ? 1 : 0) - (k.right ? 1 : 0); }
  function setCityTarget(c) {
    var d = c.dock || [c.lat, c.lon];
    if (!c.port) { UI.toast(c.name + U.j(c.name, '은/는').slice(c.name.length) + ' 내륙 도시입니다. 가까운 해안에 상륙해 육로로 가야 합니다.', 'castle'); return setTarget(d[1], d[0], null); }
    var RT = G.Routes, o = RT.origin(), off = RT.autoOff();
    return setTarget(d[1], d[0], c, function () {
      var nm = o != null && o !== c.id ? RT.label(o, c.id) : null;   // 아래 두 갈래가 함께 쓴다 (예전엔 direct 갈래에서만 정해져 pilot 안내가 빠졌다)
      if (st.direct) {
        UI.toast(c.name + ' 쪽으로 곧장 침로를 잡습니다. 이어진 바닷길을 찾지 못했습니다 — 뭍에 막히면 바다를 눌러 돌아갈 길을 잡으십시오.', 'map', 5200);
      } else if (st.pilot) {
        UI.toast(c.name + ' 쪽으로 바닷길을 따라 갑니다 (뭍·섬을 돌아감).' + (off ? ' 이번 항해는 자동항해를 풀어 배속은 그대로입니다 — 다음 항구부터 다시 자동항해.' : nm ? ' 처음 가는 항로라 자동항해(×4)는 아닙니다 — 한 번 다녀오면 열립니다.' : ''), 'map', 5200);
      } else UI.toast(c.name + U.jx(c.name, '으로/로') + ' 자동항해합니다. 방향키·숫자판·바다를 누르면 손으로 몰 수 있습니다.', 'anchor');
    });
  }
  SEA.goCity = function (id) { return setCityTarget(G.CITY_DATA[id]); };
  var kcCache = null, kcKey = '';
  function knownCities() {
    var s = S(), key = s.known.length + ':' + s.date.y + ':' + (s.date.y === 1521 ? s.date.m : 0);
    if (kcCache && kcKey === key) return kcCache;
    kcKey = key;
    kcCache = s.known.map(function (id) { return G.CITY_DATA[id]; }).filter(function (c) { return c && R.cityExists(c); });
    return kcCache;
  }
  function pickCfg() { return (G.BALANCE || {}).pointerControl || {}; }
  /** 누른 자리의 도시: 표식 둘레(cityPickPx) · 성과 건물 그림 전체 · 곁의 항구·가는 곳에 붙은 이름표까지 (빗나가 바다를 누르면 자동항해가 풀린다) */
  function cityAt(x, y) {
    var pick = pickCfg().cityPickPx || 30, np = portNear(), best = null, bd = Infinity;
    knownCities().forEach(function (c) {
      var mark = st.cityMarks && st.cityMarks[c.id], label = mark && mark.label;
      var p = mark && mark.anchorX != null ? [mark.anchorX, mark.y] : toScreen(c.lon, c.lat);
      var dx = x - p[0], dy = y - p[1], d = dx * dx + dy * dy, hit = d < pick * pick;
      if (mark && G.CityIcon.hit && G.CityIcon.hit(mark, x, y)) hit = true;
      if (label && x >= label[0] && x <= label[0] + label[2] && y >= label[1] && y <= label[1] + label[3]) hit = true;
      var met = mark || (G.CityIcon && G.CityIcon.metrics ? G.CityIcon.metrics(c) : null);
      if (!hit && met && !met.boxes) hit = Math.abs(dx) <= met.width / 2 + 4 && dy >= met.top - 6 && dy <= met.base + 4;
      if (!hit && met && !met.boxes && labelW[c.id] && ((st.target && st.target.city === c) || c === np)) hit = dx >= met.radius && dx <= met.radius + 13 + labelW[c.id] && Math.abs(dy) <= 12;
      if (hit && d < bd) { bd = d; best = c; }
    });
    return best;
  }
  /** 항구 둘레의 뭍(해안·시가지)을 눌렀다: 그 항구로 간 것으로 친다 — 예전에는 뭍 한가운데를 목적지로 잡아 해안에 걸려 멈췄다 (portLandPx 안의 가장 가까운 항구) */
  function shorePortAt(x, y) {
    var w = toWorld(x, y); if (!G.Geo.isLand(w[0], w[1])) return null;
    var r = pickCfg().portLandPx || 70, best = null, bd = r * r;
    knownCities().forEach(function (c) {
      if (!c.port) return;
      var d0 = c.dock || [c.lat, c.lon];
      [toScreen(c.lon, c.lat), toScreen(d0[1], d0[0])].forEach(function (p) { var d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); if (d < bd) { bd = d; best = c; } });
    });
    return best;
  }
  function landmarkAt(x, y, margin) { return G.DiscoveryIcon ? G.DiscoveryIcon.at(G.DiscoveryIcon.visible(), toScreen, x, y, 1, st.cam.zoom, 0, margin) : null; }
  function npcAt(x, y) {
    var best = null, bd = Math.pow(npcViewPx() * 0.6, 2);
    st.npcs.forEach(function (n) { var p = toScreen(n.lon, n.lat); var d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); if (d < bd) { bd = d; best = n; } });
    return best;
  }
  /** 입항할 수 있으면 부두까지의 거리, 범위 밖이거나 지협 건너편이면 null. */
  function dockInRange(c, range) {
    var l = S().loc, d = c.dock || [c.lat, c.lon];
    if (Math.abs(l.lat - d[0]) >= range) return null;
    var dist = G.Geo.dist(l.lon, l.lat, d[1], d[0]);
    if (dist >= range) return null;
    if (G.BALANCE.portEntry.clearApproach[c.id] && !G.Nav.clear([l.lon, l.lat], [d[1], d[0]])) return null;
    return dist;
  }
  function portNear() {
    var best = null, bd = G.BALANCE.portEntry.near;
    knownCities().forEach(function (c) {
      if (!c.port) return;
      var dd = dockInRange(c, bd);
      if (dd != null) { bd = dd; best = c; }
    });
    return best;
  }
  SEA.portNear = portNear;
  function promptWait() { return ((((G.BALANCE || {}).cityEntryPrompt || {}).cooldownMs) || 5000); }
  function promptClock() { return Date.now(); }
  function portPromptCooling(c) { return !!(c && st.portPromptUntil && promptClock() < (st.portPromptUntil[c.id] || 0)); }
  function coolPortPrompt(c) {
    st.portPromptUntil = st.portPromptUntil || {};
    st.portPromptUntil[c.id] = promptClock() + promptWait();
  }
  /** 가까운 항구를 새로 만났거나 거절 뒤 30초(G.BALANCE.cityEntryPrompt.cooldownMs, 실제 시간)가 지나면 입항할지 묻는다. */
  async function offerEnterPort(c) {
    if (!c || st.busy || UI.busy() || portPromptCooling(c)) return false;
    st.busy++;
    var v = null;
    try {
      v = await UI.ask(c.name + ' 항구가 가까이 보입니다. 입항하시겠습니까?', [
        { label: '입항한다', value: 1 }, { label: '지나간다', value: 0 }
      ], G.Scenes.mateSpeaker('first'));
    } catch (e) { console.error(e); }
    st.busy = Math.max(0, st.busy - 1);
    if (!st.alive || G.Game.scene !== SEA) return false;
    if (!v) { coolPortPrompt(c); if (portAskMode() === 'stop') st.portPromptBlock = c.id; return false; }   // 멈췄을 때만 묻기: 거절하면 그 항구 곁을 떠날 때까지 다시 묻지 않는다
    return tryEnterPort(c);
  }
  function portAskMode() { return G.Ctrl ? G.Ctrl.portAsk() : 'ask'; }
  /** 알림만: 항구 곁에 들어설 때 한 번, 창 없이 알린다 (가던 길은 그대로 — Enter·「입항」 단추로 들어간다) */
  function notePort(c) {
    var nu = st.portNoteUntil || (st.portNoteUntil = {});
    if (st.portNoted === c.id || promptClock() < (nu[c.id] || 0)) return;          // 곁을 떠났다 금방 돌아와도 같은 알림을 되풀이하지 않는다 (cityEntryPrompt.cooldownMs)
    st.portNoted = c.id; nu[c.id] = promptClock() + promptWait();
    UI.toast(c.name + ' 항구 곁입니다 — ' + G.Keys.label('confirm') + '나 「' + c.name + ' 입항」 단추로 들어갑니다', 'anchor', 3600);
  }
  function checkPortPrompt() {
    var c = portNear();
    if (!c) { st.portPromptBlock = null; st.portNoted = null; return; }
    if (st.portPromptBlock != null) {
      if (st.portPromptBlock === c.id) return;
      st.portPromptBlock = null;
    }
    if (st.path && st.target && st.target.city) return;                                   // 항구를 골라 가는 길이면 묻지 않는다 (그 항구면 닿아서 곧장 입항, 다른 항구면 지나친다)
    if (G.Tutorial && G.Tutorial.portPromptOk && !G.Tutorial.portPromptOk(c)) return;   // 튜토리얼: 지금 가야 할 항구만 묻는다
    // 설정 「입항·성문 물음」: 알림만(기본)이면 창 없이 알리고, 멈췄을 때만이면 배가 완전히 섰을 때만 묻는다 (QA 2026-10-17 — 세비야 가는 길에 카디스·세우타마다 물어 성가셨다)
    var mode = portAskMode(), still = st.paused && !st.stopping;
    if (mode === 'ask' || (mode === 'stop' && still)) { if (!portPromptCooling(c)) offerEnterPort(c); return; }
    if (st.portNoted !== c.id) notePort(c);
  }
  /** 곧 들를 항구의 거리 그림을 미리 받는다 (아티팩트판은 그림 묶음을 처음 쓸 때 받으므로) — 하루에 한 번.
      목적지 항구는 3° 안에서, 지나가는 항구는 1.5° 안에서 */
  function prefetchAhead() {
    if (!G.Img.prefetchCity) return;
    var s = S(), l = s.loc, tc = st.target && st.target.city;
    if (tc && G.Geo.dist(l.lon, l.lat, tc.lon, tc.lat) < 3) G.Img.prefetchCity(tc, 'near');
    knownCities().forEach(function (c) {
      if (c.port && Math.abs(c.lat - l.lat) < 1.5 && G.Geo.dist(l.lon, l.lat, c.lon, c.lat) < 1.5) G.Img.prefetchCity(c, 'near');
    });
  }
  function landNear() {
    var s = S(), l = s.loc;
    for (var a = 0; a < 16; a++) { var ang = a / 16 * Math.PI * 2; for (var r = 0.1; r <= 0.4; r += 0.1) if (G.Geo.isLand(l.lon + Math.cos(ang) * r, l.lat + Math.sin(ang) * r)) return [l.lon + Math.cos(ang) * r, l.lat + Math.sin(ang) * r]; }
    return null;
  }

  // ================================================================ port & landing
  async function tryEnterPort(want) {
    // 지협 건너편 항구를 골랐다면 지금 배가 있는 쪽의 다른 항구로 대신 들어가지 않는다.
    var c = portNear();
    if (want && want.port) {
      if (dockInRange(want, G.BALANCE.portEntry.arrival) != null) c = want;
      else if (G.BALANCE.portEntry.clearApproach[want.id]) c = null;
    }
    if (!c) { UI.toast('가까운 곳에 들를 수 있는 항구가 없습니다.', 'anchor'); return false; }
    if (G.Disc.prefetchCity) G.Disc.prefetchCity(c.id);
    if (G.Img.prefetchCity) G.Img.prefetchCity(c, 'near');
    st.busy++;
    try {
      if (G.Macao && G.Macao.beforePort) { try { await G.Macao.beforePort(c); } catch (e) { console.error(e); } }   // 마카오: 광주 앞바다의 레오넬 드 소자 (js/systems/macao.js)
      if (G.Wokou && G.Wokou.beforePort) { try { await G.Wokou.beforePort(c); } catch (e) { console.error(e); } }   // 왜구와 척계광: 장면이 기다리는 명의 항구·통행첩이면 길을 연다 (js/systems/wokou.js)
      if (G.Imjin && G.Imjin.beforePort) { var ijGo = false; try { ijGo = await G.Imjin.beforePort(c); } catch (e) { console.error(e); } if (ijGo) { st.busy = Math.max(0, st.busy - 1); st.paused = true; refreshBar(); return true; } }   // 임진왜란: 부산포 앞바다의 왜선 (js/systems/imjin.js)
      var ok = await G.Scenes.city.handleEntry(c);
      if (!ok) { st.busy = Math.max(0, st.busy - 1); st.paused = true; coolPortPrompt(c); refreshBar(); return false; }
      if (c.region === 10) s_flags().fromEurope = false;
      st.paused = true; st.path = null; st.target = null; st.pendingPort = null;
      // 도시로 넘어가는 동안(화면이 어두워지는 사이)에도 바다는 바쁜 채로 둔다 — 예전에는 그 틈에 「입항하시겠습니까?」가 떠서 도시 안까지 따라왔다 (QA 2026-10-16)
      var arrivalHour = G.TownLight && G.TownLight.wrap(st.lightStart + st.dayAcc * 24);
      try { await UI.fade(function () { G.Game.go('city', { cityId: c.id, arrive: true, arrivalHour: arrivalHour }); }); } finally { st.busy = Math.max(0, st.busy - 1); }
      return true;
    } catch (e) { console.error(e); st.busy = 0; return false; }
  }
  SEA.enterPort = tryEnterPort;
  function s_flags() { return S().flags; }
  /** 바다 낚시 (js/games/fishing.js): 낚는 동안 배는 멈춰 있다 */
  async function goFish() {
    if (st.busy) return;
    st.busy++; st.paused = true; st.vel = [0, 0]; refreshBar();
    try { if (!G.Hell || await G.Hell.warn('fishing')) await G.Fishing.open({ storm: st.storm > 0 }); } catch (e) { console.error(e); }   // 헬: 놓치면 죽는다 — 먼저 묻는다
    st.busy = Math.max(0, st.busy - 1); refreshHud();
  }
  async function tryLand() {
    if (st.busy || UI.busy()) return;          // 바다의 하루 사건이 끝나지 않았다 — 그 사이에 내리면 돌아왔을 때 배가 멈춘 채 풀리지 않았다 (QA 2026-10-21)
    var p = landNear();
    if (!p) { UI.toast('해안에서 너무 멉니다. 육지에 더 가까이 가십시오.', 'boot'); return; }
    var s = S();
    if (s.fleet.crew < 5) { UI.toast('상륙할 선원이 모자랍니다.', 'people'); return; }
    st.busy++;
    var ok = await UI.ask('상륙해서 탐험하겠습니까? 배는 이곳에 정박시켜 둡니다.', [{ label: '상륙한다', value: true }, { label: '그만둔다', value: false }], G.Scenes.mateSpeaker('first'));
    st.busy = Math.max(0, st.busy - 1);
    if (!ok) return;
    st.paused = true; st.path = null;
    if (G.Party && G.Party.preloadSprites) G.Party.preloadSprites('walk');
    await UI.fade(function () { G.Game.go('land', { landing: { lon: p[0], lat: p[1], shipLon: s.loc.lon, shipLat: s.loc.lat, shipHeading: s.loc.heading } }); });
  }

  // ================================================================ chart window
  SEA.chart = async function () {
    if (st.busy) return;
    st.busy++;
    var s = S();
    var win = UI.window({ title: '해도', icon: 'map', width: 1180, html: '<div class="chartwrap"></div><div class="muted" style="font-size:15px;margin-top:6px">휠·＋/－로 확대, 끌어서 이동. 항구를 누르면 「바닷길 따라」 또는 「자동항해」, 바다를 누르면 「이곳으로 간다」가 나옵니다.</div>', buttons: [{ label: '닫기', value: null }] });
    var RT = G.Routes;
    G.ChartView.mount(win.content.querySelector('.chartwrap'), {
      w: 1120, h: 560, span: 90, actionsTop: true,
      actions: function (c) {
        if (!c.port) return [];
        var o = RT.origin(), open = RT.isOpen(o, c.id);
        return [{ label: open ? c.name + U.jx(c.name, '으로/로') + ' 자동항해' : c.name + ' 쪽으로 바닷길 따라', icon: open ? 'anchor' : 'map', fn: function () { win.close('go'); setTimeout(function () { setCityTarget(c); }, 30); } }];
      },
      // 단서 문양을 누르면 그쪽으로 간다. 뭍의 발견이면 가까운 바다로 간다.
      markAction: function (m) {
        return { label: m.d.how === 'land' ? '가까운 해안으로 간다' : '이 단서 쪽으로 간다', fn: function (mm) {
          win.close('go');
          setTimeout(function () { if (mm.d.how === 'land') { var sea = G.Nav.nearestSea(mm.lon, mm.lat, 6); if (sea) { setTarget(sea[0], sea[1], null); return; } } setTarget(mm.lon, mm.lat, null); }, 30);
        } };
      },
      seaAction: function (lon, lat) {
        if (!sailWater(lon, lat, 0.2)) return null;
        return { label: '이곳으로 간다', note: '바닷길을 찾아 곶·섬을 돌아갑니다.', fn: function () { win.close('go'); setTimeout(function () { setTarget(lon, lat, null); }, 30); } };
      }
    });
    await win.result;
    st.busy = Math.max(0, st.busy - 1);
  };

  // ================================================================ NPC fleets
  var NPC_KIND = {
    pirate: { name: '해적', hostile: true, sail: '#3a3430', hull: '#2a2420', flag: '#111' },
    merchant: { name: '상선', hostile: false, sail: '#efe4c9', hull: '#6a4a2a', flag: '#c9a030' },
    navy: { name: '함대', hostile: false, sail: '#e8e0d0', hull: '#4a2e1c', flag: '#8a1e1e' }
  };
  function pirateRate(lon, lat) {
    var r = 0.04;
    if (lon > -6 && lon < 36 && lat > 30 && lat < 46) r = 0.11;                  // Mediterranean (Barbary corsairs)
    if (lon > -90 && lon < -58 && lat > 8 && lat < 28) r = 0.1;                   // Caribbean
    if (lon > 40 && lon < 80 && lat > 0 && lat < 28) r = 0.08;                    // Arabian sea
    if (lon > 95 && lon < 125 && lat > -8 && lat < 25) r = 0.1;                   // SE Asia / wako
    if (lon > 118 && lon < 135 && lat > 22 && lat < 40) r = 0.09;                 // wako
    return r * risk().pirate;
  }
  function risk() { return G.SEA_RISK || { pirate: 1, storm: 1, tollBase: 200, tollRate: 0.12, pleadMax: 0 }; }
  /** 해적 통행료: 기본 + 가진 돈의 일정 비율 */
  function tollOf() { var k = risk(), t = Math.round(k.tollBase + S().player.gold * k.tollRate); return G.Hell ? G.Hell.cost(t) : t; }   // 헬: 교섭 비용 ×
  SEA.tollOf = tollOf;
  /** 가진 것이 적으면(소지금 + 금고가 한도 이하) 해적에게 사정해 빠져나올 수 있다 */
  function canPlead() { var p = S().player; return (p.gold + (p.bank || 0) + cargoWorth()) <= risk().pleadMax; }
  /** 싣고 있는 짐의 값어치 (산 값, 모르면 기준 시세의 62%) — 짐이 많으면 '털어 갈 것이 없다'고 사정할 수 없다 */
  function cargoWorth() { var c = S().fleet.cargo, v = 0; for (var id in c) v += c[id].q * (c[id].cost || (G.GOOD[id] ? G.GOOD[id].p * 0.62 : 0)); return Math.round(v); }
  SEA.cargoWorth = cargoWorth;
  /** 해적의 세기(0~1): 명성이 높을수록, 함대(짐칸)가 클수록 큰 해적이 노린다 */
  function pirateK() {
    var s = S(), B = G.BALANCE || {};
    return Math.min(1, s.player.fame / (B.pirateFame || 4000), (B.pirateBase != null ? B.pirateBase : 1) + R.fleetCap() / (B.pirateCap || 1));
  }
  /** 바다에 그리는 우리 배들: 내 함대 + 호위하는 상선 (js/systems/escort.js) */
  function seaShips() { var fs0 = S().fleet.ships; return G.Escort ? G.Escort.seaShips(fs0) : fs0; }
  SEA.pirateK = pirateK;
  /** 하루에 해적 떼가 나타날 확률: 바다의 해적 빈도 × 난이도 × 상선 호위(해적이 더 꾄다) × 사략선장(같은 패로 여겨 덜 덤빈다 — js/systems/court.js) */
  function pirateChance(lon, lat, opt) {
    var s = S(), squad = opt && opt.squad;
    return pirateRate(lon, lat) * (s.settings.diff === 'easy' ? 0.6 : 1) * (G.Escort ? G.Escort.pirateK() : 1) * (G.Court && G.Court.pirateK ? G.Court.pirateK() : 1) *
      (G.PirateAct ? G.PirateAct.kAt(lon, lat) : 1) *   // 지리상 발견과 보고가 쌓인 바다부터 해적이 점점 늘어난다 (js/systems/pirate_activity.js)
      (!squad && G.PirateAct ? G.PirateAct.storyK() : 1) *   // 이야기 초반의 제독 함대
      (!squad && G.Squads ? G.Squads.pirateK(lon, lat) : 1) *   // 따로 보낸 상선대는 항로 전체의 호위를 따진다
      (G.Hell ? G.Hell.k('pirateRate') : 1);            // 헬: 해적이 더 자주 (js/systems/hell.js)
  }
  SEA.pirateChance = pirateChance;
  SEA.spawnNpcsForTest = function () { spawnNpcs(); };   // 시험용 (tests/privateer_smoke.js)
  SEA.encounterForTest = function (n, byMe) { return encounter(n, byMe); };   // 시험용 (tests/maidtip_smoke.js)
  SEA.canPlead = canPlead;
  function makeNpc(kind, lon, lat, zone) {
    var s = S(), b = G.BALANCE, year = s.date.y, f0 = s.fleet.ships[0];
    var own = s.fleet.ships.length, large = Math.max(0, own - 4);
    var limit = kind === 'pirate' ? Math.min(b.fleetSize, 4 + large, 1 + Math.floor(s.player.fame / b.pirateCountFame), own + 1)
      : kind === 'navy' ? Math.min(b.fleetSize, Math.max(3, own)) : 3;
    var n = U.ri(1, Math.max(1, limit));
    if (kind === 'pirate' && G.Hell) n = G.Hell.pirateN(n);
    var nation = kind === 'navy' ? G.Ships.navyNation(zone, year) : null;
    var K = kind === 'pirate' ? pirateK() : Math.min(1, s.player.fame / (b.pirateFame || 4000));
    var ships = G.Ships.enemyTypes(kind, zone, nation, n, K, year);
    var npc = { id: Math.random().toString(36).slice(2), kind: kind, lon: lon, lat: lat, heading: U.rf(0, 6.28), n: n, K: K, spd: U.rf(0.9, 1.4), life: U.ri(6, 14), hostile: NPC_KIND[kind].hostile || (kind === 'navy' && s.player.notoriety > 40), nation: nation, zone: zone, ships: ships };
    if (kind === 'navy' && npc.hostile && n === b.fleetSize) npc.tactic = 'charge';   // 대함대는 기함 접현을 엄호한다
    if (kind === 'pirate' && n <= 2 && f0 && G.Ships.has(f0, 'awe') && !(G.Hell && G.Hell.on() && G.BALANCE.hell.noAwe)) { npc.hostile = false; npc.awed = true; }
    return npc;
  }
  function addNpc(npc) {
    st.npcs.push(npc);
    if (G.ShipSprite) G.ShipSprite.want(npc.ships, true);   // 3D 대체용 시트가 필요한 배만 미리 푼다
  }
  function spawnPiratePatrol() {
    var s = S(), l = s.loc, cfg = G.BALANCE.pirateAct.patrol;
    for (var i = st.npcs.length - 1; i >= 0; i--) {
      var n = st.npcs[i];
      if (!n.patrol || n.tip) continue;
      if (s.day >= n.patrol.until || s.date.y > n.patrol.lastYear || G.Wanted.gone(n.cap.id)) st.npcs.splice(i, 1);
      else if (n.calm && !G.PirateAct.calm()) { n.calm = false; n.hostile = !n.awed; }
    }
    var zone = G.Ships.zone(l.lon, l.lat), chance = pirateChance(l.lon, l.lat) * cfg.rate;
    if (G.Game.timeStopped() || st.npcs.some(function (n) { return n.patrol; }) || !G.PirateAct.patrolReady(zone) || chance <= 0 || !U.chance(chance)) return;
    var busy = {};
    st.npcs.forEach(function (n) { if (n.cap) busy[n.cap.id] = true; });
    var captains = G.Captains.namedFree(zone, busy);
    if (!captains.length) return;
    var captain = U.pick(captains);
    for (var tries = 0; tries < 8; tries++) {
      var ang = U.rf(0, Math.PI * 2), dist = U.rf(cfg.near[0], cfg.near[1]);
      var lon = G.Geo.wrapLon(l.lon + Math.cos(ang) * dist), lat = l.lat + Math.sin(ang) * dist;
      if (G.Ships.zone(lon, lat) !== zone || !sailWater(lon, lat, 1)) continue;
      var npc = makeNpc('pirate', lon, lat, zone);
      if (!G.Captains.forceNamed(npc, captain.id)) return;
      npc.patrol = { until: s.day + cfg.days, lastYear: captain.y[1] };
      npc.roamLon = lon; npc.roamLat = lat;
      G.SeaFolk.decorate(npc, st.npcs);
      addNpc(npc);
      return;
    }
  }
  function spawnNpcs() {
    var s = S(), l = s.loc;
    if (G.MaidTip) { var mtN = G.MaidTip.spawn(st.npcs); if (mtN) { st.npcs.push(mtN); if (G.ShipSprite) G.ShipSprite.want(mtN.ships, true); return; } }
    // 탐험가의 함대(항로 위)·적대국의 추격 함대 (js/systems/seafolk.js)
    if (G.Fakes) { var chN = G.Fakes.spawnChaser(st.npcs); if (chN) { st.npcs.push(chN); if (G.ShipSprite) G.ShipSprite.want(chN.ships, true); return; } }   // 이중 계약에 화난 후원자의 추격자
    if (G.SeaFolk) { var sfN = G.SeaFolk.spawn(st.npcs); if (sfN) { st.npcs.push(sfN); if (G.ShipSprite) G.ShipSprite.want(sfN.ships, true); return; } }
    // 왕명: 왕녀를 붙잡아 간 해적단(소굴 앞바다)·나포할 나라의 배 (js/systems/court.js)
    if (G.Court) { var ctN = G.Court.spawn(st.npcs); if (ctN) { st.npcs.push(ctN); if (G.ShipSprite) G.ShipSprite.want(ctN.ships, true); return; } }
    // 사라진 왕녀: 레반트의 바르바리 해적 함대·홍해 요새의 함대 (js/systems/princess.js)
    if (G.Princess) { var prN = G.Princess.spawn(st.npcs); if (prN) { st.npcs.push(prN); if (G.ShipSprite) G.ShipSprite.want(prN.ships, true); return; } }
    // 해적의 소굴: 찾아낸 소굴 앞바다에 들어서면 소굴의 두목이 함대를 몰고 나온다 (js/systems/pirate_lair.js)
    if (G.Lair) { var lrN = G.Lair.spawn(st.npcs); if (lrN) { st.npcs.push(lrN); if (G.ShipSprite) G.ShipSprite.want(lrN.ships, true); return; } }
    // 여급의 귀띔: 그 앞바다에 들어서면 일러 준 상선대·군함대·해적이 나타난다 (js/systems/maidtip.js)
    // 특허 회사의 임무: 밀수선·경쟁사 무장 상선 · 귀환 선단을 노리는 습격대 · 경쟁사의 큰 화물선 (js/systems/company.js)
    if (G.Company) { var coN = G.Company.spawn(st.npcs); if (coN) { st.npcs.push(coN); if (G.ShipSprite) G.ShipSprite.want(coN.ships, true); return; } }
    // 총독부·해적 본부의 상선대·해적단: 가까이 오면 바다에 보인다 (js/systems/squads.js)
    if (G.Squads) { var sqN = G.Squads.spawn(st.npcs); if (sqN) { st.npcs.push(sqN); if (G.ShipSprite) G.ShipSprite.want(sqN.ships, true); return; } }

    if (st.npcs.filter(function (n) { return !n.patrol || n.tip; }).length >= 4) return;
    var ports = knownCities().filter(function (c) { return c.port && G.Geo.dist(l.lon, l.lat, c.lon, c.lat) < 12; }).length;
    var pr = pirateChance(l.lon, l.lat);
    var mr = 0.05 + ports * 0.02 + (G.TradeFleet ? G.TradeFleet.seaChance(l.lon, l.lat) : 0);   // 교역 항로의 뱃길에서는 상선대를 더 자주 만난다
    var kind = null;
    if (U.chance(pr) && (!G.Pace || G.Pace.ok('ship:pirate', { noGap: true }))) kind = 'pirate'; else if (U.chance(mr)) kind = U.chance(0.75) ? 'merchant' : 'navy';
    if (!kind) return;
    for (var tries = 0; tries < 8; tries++) {
      var ang = U.rf(0, Math.PI * 2), dist = U.rf(2.5, 5);
      var lon = l.lon + Math.cos(ang) * dist, lat = l.lat + Math.sin(ang) * dist;
      if (!sailWater(lon, lat, 1)) continue;
      var zone = G.Ships.zone(lon, lat);
      if (kind === 'pirate' && G.PirateAct && !G.PirateAct.k(zone)) continue;   // 아직 해적이 활동하지 않는 바다 쪽에서는 솟아나지 않는다
      var npc = makeNpc(kind, lon, lat, zone);
      if (G.TradeFleet) G.TradeFleet.decorate(npc);       // 뱃길 위의 상선은 그 항로의 상선대 (js/systems/tradefleets.js)
      if (G.SeaFolk) G.SeaFolk.decorate(npc, st.npcs);   // 상선의 나라·선장(항해사), 적대국 함대는 덤빈다
      addNpc(npc);
      return;
    }
  }
  /* 의뢰로 쫓는 배 (2026-11-07 베타 피드백 #156 「밀수선단이 너무 빨라 쫓다가 기한이 끝난다」):
     회사 임무의 밀수선단·경쟁사 화물선(n.quarry), 왕명의 나포 대상(n.court 'capture'·'marque') — 짐을 가득 실어
     초심자 함대 선속(G.BALANCE.quest.refSpeed와 지금 함대 가운데 느린 쪽)의 quarrySea배로만 달아난다 */
  function isQuarry(n) { return !!(n && !n.hostile && (n.quarry || n.court === 'capture' || n.court === 'marque')); }
  SEA.isQuarry = isQuarry;
  SEA.chase = function (n) { if (st && n && st.npcs.indexOf(n) >= 0) approachNpc(n); };   // 배를 누른 것과 같다 (시험·튜토리얼용)
  function quarryV() {
    var day = S().day;
    if (st.qv && st.qv.day === day) return st.qv.v;
    var K = R.questK(), v = Math.min(K.refSpeed, G.Plan ? G.Plan.avgSpeed() : K.refSpeed) * K.quarrySea;
    st.qv = { day: day, v: v }; return v;
  }
  /* 배를 한 번 누르면 붙을 때까지 따라간다 (st.chase) — 신호를 주고받을 만큼(0.8°) 다가가면 「신호」 창.
     다른 곳을 누르거나 손으로 몰면 그만둔다 (setTarget·setCourse가 st.chase를 지우고, 길이 지워지면 멈춘다) */
  function chaseStep() {
    var n = st.chase; if (!n) return;
    if (st.npcs.indexOf(n) < 0 || !st.target) { st.chase = null; return; }
    var l = S().loc, d = G.Geo.dist(l.lon, l.lat, n.lon, n.lat);
    if (d <= 0.8) { st.chase = null; approachNpc(n); return; }
    if (G.Geo.dist(st.target.lon, st.target.lat, n.lon, n.lat) < 0.12) return;
    var path = (G.Nav.seaPath || G.Nav.path)(l.lon, l.lat, n.lon, n.lat);
    if (!path) { st.path = [[l.lon, l.lat], [n.lon, n.lat]]; st.direct = true; } else { st.path = path; st.direct = false; }
    st.pathI = 1; st.target = { lon: n.lon, lat: n.lat, city: null };
  }
  function updateNpcs(days) {
    var s = S(), l = s.loc, cfg = G.BALANCE.pirateAct.patrol;
    for (var i = st.npcs.length - 1; i >= 0; i--) {
      var n = st.npcs[i];
      var patrol = n.patrol && !n.tip;
      var pursuit = patrol ? cfg.pursue : (n.hunt || n.chaser ? 8 : 4.5);
      var d = G.Geo.dist(l.lon, l.lat, n.lon, n.lat);
      if (n.exp && G.SeaFolk && G.SeaFolk.place(n, st.dayAcc)) { if (n.gone || d > 9) st.npcs.splice(i, 1); continue; }   // 탐험 함대는 날짜대로 항로를 간다
      if (n.wantedRumor && !n.wantedSeen) {
        if (G.Geo.dist(n.lon, n.lat, n.roamLon, n.roamLat) > G.FX.wantedReveal.roam) n.heading = Math.atan2(n.roamLat - n.lat, G.Geo.wrapLon(n.roamLon - n.lon));
      } else if (n.hostile && d < pursuit && !n.fled && !G.PirateAct.passesBy(n)) n.heading = Math.atan2(l.lat - n.lat, G.Geo.wrapLon(l.lon - n.lon));
      else if (patrol && G.Geo.dist(n.lon, n.lat, n.roamLon, n.roamLat) > cfg.roam) n.heading = Math.atan2(n.roamLat - n.lat, G.Geo.wrapLon(n.roamLon - n.lon));
      else if ((n.kind === 'merchant' || n.awed) && d < 1.2 && !n.squad) { n.heading = Math.atan2(n.lat - l.lat, G.Geo.wrapLon(n.lon - l.lon)); if (n.awed && !n.awedTold) { n.awedTold = true; UI.toast(G.Ships.pirateLabel(n.zone) + '의 배가 ' + s.fleet.ships[0].name + '호의 거대한 모습을 보고 달아난다.', 'ship', 3600); } }
      var sp = (isQuarry(n) ? Math.min(n.spd, quarryV()) : n.spd) * days;
      var nl = n.lon + Math.cos(n.heading) * sp, nt = n.lat + Math.sin(n.heading) * sp;
      if (patrol) nl = G.Geo.wrapLon(nl);
      if (sailWater(nl, nt, 0.5) && (!patrol || G.Ships.zone(nl, nt) === n.zone)) { n.lon = nl; n.lat = nt; } else n.heading += U.rf(1, 2.5);
      if (d > 9) st.npcs.splice(i, 1);
    }
  }
  async function checkEncounters() {
    if (st.busy || UI.busy() || !st.alive) return;
    var target = st.npcs.filter(function (n) { return n.wantedRumor && !n.wantedSeen && n.cap && !G.PirateAct.passesBy(n) && G.Geo.dist(S().loc.lon, S().loc.lat, n.lon, n.lat) <= G.FX.wantedReveal.near; })[0];
    if (target && G.Wanted) {
      var here = st; here.busy++;
      try { await G.Wanted.reveal(target); } finally { here.busy = Math.max(0, here.busy - 1); }
      return;
    }
    if (G.SeaMonsters) { var monster = G.SeaMonsters.contact(); if (monster) { if (!G.SeaMonsters.repel(monster)) await encounterMonster(monster); return; } }
    var s = S(), l = s.loc;
    for (var i = 0; i < st.npcs.length; i++) {
      var n = st.npcs[i];
      if (!n.hostile || n.cooldown > 0 || G.PirateAct.passesBy(n)) continue;
      if (G.Geo.dist(l.lon, l.lat, n.lon, n.lat) < 0.3) {
        // 이야기의 배(추격자·왕녀·왕명·이름난 해적·전쟁 군함·추적 함대·튜토리얼 등)는 막지 않는다 — kind만 봐서 사건 간격에 막히던 것 (QA 2026-10-23)
        var story = n.princess || n.court || n.cap || n.chaser || n.war || n.hunt || n.tut || n.great || n.tip;
        var pk = !story && (n.kind === 'pirate' || n.kind === 'navy') ? 'ship:' + n.kind : null;
        if (pk && G.Pace && !G.Pace.ok(pk, { noGap: true })) { n.cooldown = 3; continue; }
        if (pk && G.Pace) G.Pace.mark(pk);
        await encounter(n, false); return;
      }
    }
  }
  /** 정해 둔 배와 바로 마주친다 — 우리 배가 서 있어도 (튜토리얼의 해적, js/systems/tutorial.js) */
  SEA.meet = function (n) { if (!st || !st.alive || st.busy || UI.busy() || !n || G.PirateAct.passesBy(n)) return false; encounter(n, false); return true; };
  async function encounterMonster(monster) {
    if (!st || !st.alive || st.busy || UI.busy() || !monster || !monster.active) return false;
    var here = st, s = S(), wasSailing = !st.paused || st.wasSailing, passed = false;
    here.wasSailing = false; here.busy++; here.paused = true; refreshBar();
    try {
      await G.SeaMonsters.discover(monster);
      if (st !== here || G.Game.state !== s || G.Game.scene !== SEA) return false;
      var meta = G.SEA_MONSTER_ART[monster.id], cfg = G.BALANCE.seaMonsters;
      var v = await UI.ask('「' + meta.name + '」' + U.jx(meta.name, '이/가') + ' 모습을 드러냈습니다! 잠수한 동안은 공격할 수 없습니다. 어떻게 하겠습니까?',
        [{ label: '싸운다', value: 'fight' }, { label: '조심해서 물러난다', value: 'leave' }], G.Scenes.mateSpeaker('first'));
      G.SeaMonsters.avoid(monster);
      if (v === 'fight') await UI.fade(function () { G.Game.go('battle', { npc: G.SeaMonsters.npc(monster) }); });
      else { passed = true; UI.toast(cfg.avoidDays + '일 동안 거리를 두며 지나갑니다.', 'sail', 3000); }
      return true;
    } finally {
      if (st === here) {
        here.busy = Math.max(0, here.busy - 1);
        if (passed && G.Game.state === s && G.Game.scene === SEA) goOnAfter(wasSailing);
      }
    }
  }
  SEA.meetMonster = function (id) { return G.SeaMonsters ? encounterMonster(G.SeaMonsters.sync()[id]) : Promise.resolve(false); };
  /** 마주침(해적·함대·신호)이 싸움 없이 끝났을 때: 그 전에 가던 길(자동항해·침로)이 있으면 다시 돛을 편다 */
  function goOnAfter(wasSailing) {
    if (wasSailing && st.alive && st.paused && !st.manual && (st.path || st.dirCrs != null)) { st.paused = false; st.stopping = false; st.prog = null; refreshBar(); }
  }
  async function encounter(n, byMe) {
    if (!byMe && G.PirateAct.passesBy(n)) return false;
    var s = S(), wasSailing = !st.paused || st.wasSailing, here = st;
    st.wasSailing = false;
    st.busy++;
    st.paused = true; refreshBar();
    if (n.wantedRumor && !n.wantedSeen && G.Wanted) await G.Wanted.reveal(n);
    if (!st.alive || G.Game.scene !== SEA) return;
    var k = NPC_KIND[n.kind];
    if (G.Shipwrecks) {
      if (n.cap) G.Shipwrecks.meet(n.cap.id);
      if (n.exp) G.Shipwrecks.meet(n.exp.who);
    }
    if (n.chaser && G.Fakes) G.Fakes.chaserMet(n);          // 추격자는 한 번뿐
    if (n.tip && G.MaidTip) G.MaidTip.met(n.tip);            // 여급이 알려 준 배도 한 번뿐 — 싸우든 도망치든 다시 솟아나지 않는다 (베타 피드백 2026-10-31: 발렌시아 앞바다에서 해적이 8번)
    if (n.patrol) G.PirateAct.markPatrolMet(n.zone);
    var pl = G.Ships.pirateLabel(n.zone);
    var who = n.kind === 'pirate' ? pl + ' 함대' : n.label || (n.nation || '') + ' ' + k.name;
    var kinds = n.ships ? n.ships.filter(function (id, i) { return n.ships.indexOf(id) === i; }).map(function (id) { return G.SHIP[id].name; }).join('·') : '';
    var kt = kinds ? ' (' + kinds + ')' : '';
    var text = byMe ? who + ' ' + n.n + '척이 있다' + kt + '. 어떻게 할까요?' : (n.kind === 'pirate' ? '제독! ' + pl + '입니다! ' + n.n + '척의 해적선이 다가옵니다!' + kt : n.hunt && G.Hostile ? '제독! ' + who + ' ' + n.n + '척이 우리를 잡으러 왔습니다!' + kt + ' (' + n.nation + ' 적대 ' + G.Hostile.get(n.nation) + ')' : who + ' ' + n.n + '척이 우리를 막아섭니다!' + kt);
    if (n.court && G.Court) text = G.Court.encounterText(n) || text;
    if (n.war && G.Rel) text = G.Rel.encounterText(n) || text;   // 제독의 나라와 전쟁 중인 나라의 군함 (js/systems/relations.js)
    if (n.princess && G.Princess) text = G.Princess.encounterText(n) || text;   // 사라진 왕녀   // 왕명: 왕녀를 붙잡아 간 해적단
    if (n.cap && G.Captains) text = G.Captains.encounterText(n, text, byMe) || text;   // 이름난 해적의 해적단 (seacaptains.js)
    if (n.co && G.Company) text = G.Company.encounterText(n) || text;   // 특허 회사의 임무와 얽힌 배
    if (n.kind === 'pirate') {
      var zone = G.Ships.zone(s.loc.lon, s.loc.lat), mine = s.fleet.ships.length;
      var wounded = s.fleet.ships.filter(function (sh) { return sh.hp * 2 < sh.maxHp; }).length;
      text += '\n적 ' + n.n + '척 · 우리 ' + mine + '척' + (wounded ? ' (내구 절반 미만 ' + wounded + '척)' : '') +
        (n.empowered ? ' · 해적 잔당이 합류해 선원과 포격도 강해졌습니다.' : '') +
        (n.n > mine || wounded ? ' 전투 전에 빠져나갈 방법을 살피십시오.' : '') +
        (n.cap && !n.lairChief && G.Lair ? G.Lair.encounterNote(zone, n.cap) : '');
    }
    // 회피는 전투의 실패가 아니라 따로 고르는 운영 선택이다 — 가능성을 미리 보여 준다
    var fleeP = U.clamp(0.35 + (R.fleetSpeed(S().loc.heading, curWind()) - n.spd) * 0.5 + R.skill('nav') * 0.08, 0.1, 0.9);
    var opts = [{ label: '싸운다', value: 'fight' }, { label: '도망친다 (약 ' + Math.round(fleeP * 100) + '%)', value: 'flee' }];
    if (byMe && (n.calm || G.PirateAct.passesBy(n))) opts = [{ label: '싸운다', value: 'fight' }];   // 먼저 덤비지 않는 해적은 싸우거나 그냥 둔다
    if (!byMe && n.kind === 'pirate' && !n.court && !n.princess) {
      opts.push({ label: '통행료를 낸다 (금화 ' + U.num(tollOf()) + '닢' + (n.tut ? '' : ' · ' + G.BALANCE.pirateAct.truceDays + '일 휴전') + ')', value: 'pay' });
      if (canPlead()) opts.push({ label: '사정한다 (털어 갈 것이 없다)', value: 'plead' });
    }
    if (!byMe && n.hunt && G.Hostile) opts.push({ label: '배상금을 낸다 (금화 ' + U.num(G.Hostile.fee(n.nation)) + '닢 · 적대 −' + G.BALANCE.hostility.payCut + ')', value: 'repay' });
    if (byMe) opts.push({ label: '교전하지 않고 지나간다', value: null });
    var v = await UI.ask(text, opts, G.Scenes.mateSpeaker('first'));
    here.busy = Math.max(0, here.busy - 1);
    if (st !== here || !here.alive || G.Game.scene !== SEA || S() !== s) return;   // 묻는 사이 다른 장면으로 넘어갔다 — 해전을 또 열지 않는다
    if (!v) { n.cooldown = 3; goOnAfter(wasSailing); return; }
    if (n.rebellion) G.Lair.engage(n);
    if (v === 'plead') {
      var boss = { name: pl + ' 두목' };
      await UI.say(U.pick(['뭐? 가진 게 그것뿐이라고? ...배를 뒤져 봐야 쥐새끼나 나오겠군. 가라, 가!', '흥, 빈털터리 뱃놈들이로군. 쏠 화약이 아깝다. 꺼져라!', '거지 떼를 털어서 뭐 하나. 오늘은 봐주지. 다음엔 두둑이 채워 오라고!']), boss);
      UI.toast('해적들이 비웃으며 길을 비켜 주었다.', 'sail'); n.hostile = false; n.fled = true; n.cooldown = 12; refreshHud(); goOnAfter(wasSailing); return;
    }
    if (v === 'repay') {
      if (await G.SeaFolk.pay(n)) { n.hostile = false; n.hunt = false; n.fled = true; n.cooldown = 12; n.heading += Math.PI; refreshHud(); goOnAfter(wasSailing); return; }
      v = 'fight';
    }
    if (v === 'pay') {
      var toll = tollOf();
      if (s.player.gold >= toll) {
        s.player.gold -= toll;
        if (!n.tut) G.PirateAct.startTruce();
        var paid = '해적에게 금화 ' + U.num(toll) + '닢을 주고 지나갔다.' + (n.tut ? '' : ' 해적과 ' + G.PirateAct.truceLeft() + '일간 휴전한다.');
        UI.toast(paid, 'coin'); G.State.log(paid);
        n.hostile = false; n.fled = true; n.cooldown = 10; n.heading += Math.PI;
        refreshHud(); goOnAfter(wasSailing); return;
      }
      UI.toast('줄 돈이 없다!', 'coin'); v = 'fight';
    }
    if (v === 'flee') {
      if (U.chance(fleeP)) { UI.toast('간신히 따돌렸다!', 'sail'); n.cooldown = 4; n.fled = true; n.heading += Math.PI; if (G.Company) G.Company.fled(n); goOnAfter(wasSailing); return; }
      UI.toast('따라잡혔다! 싸울 수밖에 없다!', 'sword');
    }
    // battle
    if (!byMe && n.kind !== 'pirate') s.player.notoriety += 0;
    if (byMe && n.kind !== 'pirate' && !(G.Court && G.Court.lawful(n)) && !(G.Company && G.Company.lawful(n))) s.player.notoriety += G.Rel && G.Rel.fightNotoriety ? G.Rel.fightNotoriety(n, 'attack', n.kind === 'navy' ? 12 : 8) : (n.kind === 'navy' ? 12 : 8);   // 왕명으로 치는 적국의 배는 악명이 오르지 않는다 · 이슬람 세력의 배는 적게 (G.BALANCE.faithFoe)
    if (byMe && G.SeaFolk) G.SeaFolk.attacked(n);   // 먼저 공격하면 그 나라의 적대가 오른다
    if (st !== here || !here.alive || G.Game.scene !== SEA) return;
    st.npcs.splice(st.npcs.indexOf(n), 1);
    // 검은 막이 덮는 동안(0.3초)에도 바다는 몇 장면 넘어간다 — 그 사이 하루가 바뀌어 발견·사건이 해전 화면 위에서 시작하거나,
    // 옆의 다른 해적이 또 덤벼 해전을 두 번 여는 일이 없게 붙잡아 둔다. 해전에서 돌아오면 바다 장면이 바쁨을 털어 낸다 (SEA.enter)
    // (2026-12-17 플레이어 제보 — 발견 중 해적의 레이아웃 겹침 · 마주침 중 또 마주침으로 해전 스킬이 꼬임)
    here.busy++;
    try { await UI.fade(function () { G.Game.go('battle', { npc: n }); }); }
    finally { here.busy = Math.max(0, here.busy - 1); }
  }
  function approachNpc(n) {
    var s = S();
    if (G.Geo.dist(s.loc.lon, s.loc.lat, n.lon, n.lat) > 0.8) { setTarget(n.lon, n.lat, null, function () { st.chase = n; }); return; }   // 붙을 때까지 따라간다 (chaseStep)
    if (!n.hostile && !n.awed && !n.calm && !G.PirateAct.passesBy(n)) { hail(n); return; }   // 먼저 덤비지 않는 해적에게 다가가면 싸울지 고른다
    encounter(n, true);
  }
  /** 적의가 없는 배와 신호를 주고받는다: 소식·시세·보급, 또는 공격 */
  async function hail(n) {
    var s = S(), f = s.fleet, wasSailing = !st.paused;
    st.busy++; st.paused = true; refreshBar();
    if (n.squad && G.Squads) {   // 우리 상선대·해적단 (js/systems/squads.js) — 공격할 수 없다
      try { await G.Squads.hail(n); } catch (e) { console.error(e); }
      n.cooldown = 10; st.busy = Math.max(0, st.busy - 1); goOnAfter(wasSailing); return;
    }
    var capStyle = A.fleetStyle(n.zone || G.Ships.zone(n.lon, n.lat), n.nation);
    var capSpec = A.npcSpec('hail' + n.id, 'captain', capStyle);
    A.withImg(capSpec, [A.rolePortraitKey(capSpec), 'portraits/npc/captain_' + A.imageCulture(capStyle)]);
    var who = { name: (n.nation ? n.nation + ' ' : '') + NPC_KIND[n.kind].name + ' 선장', portrait: capSpec,
      half: G.Img.chain.halfOf(A.portraitKeys(capSpec)) };
    if (G.SeaFolk) who = G.SeaFolk.captain(n, who);   // 탐험가·아직 동료가 아닌 항해사
    try {
      var opts = [{ label: '소식을 묻는다', value: 'news' }];
      if (G.SeaFolk && G.SeaFolk.canTalk(n)) opts.unshift({ label: '선장과 이야기한다', value: 'talk' });
      if (n.kind === 'merchant') opts.push({ label: '식량·물을 산다', value: 'buy' });
      opts.push({ label: '공격한다', value: 'attack' }, { label: '인사만 하고 지나간다', value: null });
      var v = await UI.ask((G.Company && G.Company.greet(n)) || (G.SeaFolk && G.SeaFolk.greet(n)) || (n.kind === 'merchant' ? '상선' : '함대') + '이 신호에 답했다. "좋은 바람이오! 무슨 일이오?"', opts, who);
      if (v === 'talk') await G.SeaFolk.talk(n, who);
      else if (v === 'news') {
        if (n.talked) { await UI.say('더 해 줄 이야기는 없소. 좋은 항해 되시오.', who); }
        else {
          n.talked = true;
          var r = U.rand(), d = G.Explore.nearUnknown(s.loc.lon, s.loc.lat, 30);
          if (d && r < 0.45) { G.Disc.addHint(d.id, 'hail'); await UI.say('뱃사람들 사이에 도는 이야기가 있소. ' + G.Disc.hintText(d), who); UI.toast('단서를 얻었다: 「' + d.name + '」', 'scroll', 4200); }
          else { var tip = G.Explore.marketTip(); await UI.say(tip || '요즘 바다는 조용하오. 해적만 조심하시오.', who); }
          f.discipline = Math.min(100, f.discipline + 2);
        }
      } else if (v === 'buy') {
        var price = 4, qty = Math.min(Math.max(0, Math.floor(R.free())), Math.round(R.dailyUse() * 30));
        if (qty <= 0) UI.toast('실을 자리가 없다.', 'sack');
        else if (s.player.gold < qty * price) UI.toast('금화가 모자란다.', 'coin');
        else { s.player.gold -= qty * price; f.food += qty / 2; f.water += qty / 2; UI.toast('식량과 물 ' + qty + '통을 샀다. (금화 ' + U.num(qty * price) + '닢)', 'bread'); refreshHud(); }
      } else if (v === 'attack') {
        st.busy = Math.max(0, st.busy - 1); st.wasSailing = wasSailing; encounter(n, true); return;
      }
    } catch (e) { console.error(e); }
    n.cooldown = 6;
    st.busy = Math.max(0, st.busy - 1);
    goOnAfter(wasSailing);
  }

  // ================================================================ update loop
  SEA.update = function (dt) {
    if (!st || !st.alive) return;
    var here = st, frame = here.updateFrame = (here.updateFrame || 0) + 1;
    var total = Math.max(1, Math.ceil(dt / G.FX.loop.maxDt)), steps = total, step = dt / total;
    function current() { return st === here && here.alive && here.updateFrame === frame; }
    function paint() {
      if (!current() || SEA.noRender) return;
      render(dt);
    }
    function advance() {
      while (steps && current()) {
        var start = performance.now(), day = stepSea(step, steps === total);
        // 정산만으로 몫을 다 썼으면 화면은 다음 갱신에서 그린다. 이동 자체는 생략하지 않는다.
        if (day && steps===1 && performance.now()-start>=G.FX.loop.workBudgetMs && !UI.busy()) return;
        steps--;
        if (day && steps) {
          // 하루 정산이 바로 끝나면 남은 이동을 잇고, 사건 창이 열리면 그 자리에서 기다린다.
          var timer = setTimeout(function () { timer = null; paint(); }, 0);
          day.then(function () {
            if (timer === null) return;
            clearTimeout(timer);
            if (here.busy || UI.busy() || document.hidden) paint(); else advance();
          }).catch(function (err) { console.error(err); });
          return;
        }
      }
      paint();
    }
    advance();
  };
  function stepSea(dt, first) {
    var day;
    if (st) st.dtLast = dt;
    if (!st || !st.alive) return;
    var s = S(), l = s.loc;
    var cameraFromLon = l.lon, cameraFromLat = l.lat;
    st.t += dt;
    var frozen = !!pendingRoute || st.busy > 0 || UI.busy();
    if (!frozen && G.Ball && G.Ball.princePending()) {
      var passage = st;
      passage.busy++;
      G.Ball.princeAboard().catch(function (e) { console.error(e); }).finally(function () {
        passage.busy = Math.max(0, passage.busy - 1);
        if (st === passage && passage.alive && S() === s) refreshHud();
      });
      frozen = true;
    }
    if (first && !frozen) {
      if(st.later&&st.later.length)runLater();
      else if(G.SeaFolk&&G.SeaFolk.prepareTracks&&st.tracksDay!==s.day&&G.SeaFolk.prepareTracks())st.tracksDay=s.day;
    }
    if (!frozen && (st.tipScan == null || st.t >= st.tipScan)) {
      st.tipScan = st.t + G.FX.wantedReveal.scanSeconds;
      var rumorShip = G.MaidTip && G.MaidTip.spawn(st.npcs);
      if (rumorShip) { st.npcs.push(rumorShip); if (G.ShipSprite) G.ShipSprite.want(rumorShip.ships, true); }
      // 섬을 향해 곧장 입항해도 반란 함대를 볼 수 있게 하루가 바뀌기 전에도 살핀다.
      var rebel = G.Lair && G.Lair.spawn(st.npcs, true);
      if (rebel) addNpc(rebel);
      checkEncounters();
      frozen = st.busy > 0 || UI.busy();
    }
    // 도시를 직접 골라(누르기·해도·자동항해) 닿았으면 묻지 않고 곧장 입항한다 (QA 2026-10-16 — 예전에는 닿은 뒤 「입항하시겠습니까?」를 또 물었다)
    if (st.pendingPort && !frozen) { var pc = st.pendingPort; st.pendingPort = null; if (st.paused && !st.path) tryEnterPort(pc); }
    // 멈춘 채 ←→: 배는 나아가지 않고 뱃머리만 돌린다 (닻을 내린 채 방향을 잡는 것) — 시간은 아래에서 ×waitSpeed로 흐른다
    if (!frozen && st.paused && st.manual && turnKey()) { st.turnHeld = (st.turnHeld || 0) + dt; l.heading += turnKey() * 1.4 * (sens().arrowK || 1) * dt * turnAbility() * Math.min(1, 0.45 + st.turnHeld * 1.6); }
    st.handSteer = false;
    if (!frozen) { arrowTurn(dt); pointerTurn(dt); }
    if (!frozen && !st.paused) {
      // 손으로 키를 돌리는 동안은 ×1로 흐른다: 배속을 올려도 도는 반경과 손맛이 같다
      var spd = st.speed;
      if (st.manual && turnKey() && spd > 1) { spd = 1; st.handSteer = true; }
      var daysDt = dt * spd / DAY_SEC;
      var nsub = Math.max(1, Math.ceil(daysDt / 0.08)), subD = daysDt / nsub, subT = dt / nsub;
      if (st.path && !st.direct || st.dirCrs != null && riverAt(l)) {
        // 날수뿐 아니라 이동 거리도 쪼갠다. 빠른 함대가 한 걸음에 좁은 물길·길목을 뛰어넘지 않게 한다.
        var motion = R.fleetMotion(st.crs != null ? st.crs : l.heading, curWind());
        var maxSpeed = Math.max(shipSpeed(), motion.vmg, motion.legP, motion.legM) * (1 + G.FX.clouds.tail);
        nsub = Math.max(nsub, Math.ceil(daysDt * maxSpeed / FXS().pathStep));
        subD = daysDt / nsub; subT = dt / nsub;
      }
      var dayRations = null, surveyRadius = chartR();
      for (var k = 0; k < nsub && !st.busy && !st.paused; k++) {
        var h0 = l.heading;
        var chartLon = l.lon, chartLat = l.lat;
        steer(subT, spd);
        if (st.paused) break;   // 마지막 길목에서 입항을 예약했으면 이전 관성으로 한 걸음 더 가지 않는다
        st.turnRate = st.turnRate * 0.7 + (U.angDiff(h0, l.heading) / Math.max(subD, 1e-4)) * 0.3;   // 선회율 (rad/일)
        move(subD, subT);
        if (st.navigationBlocked) break;
        if (G.Disaster && s.loc === l && G.Disaster.travelStep(subD, chartLon, chartLat, l.lon !== chartLon || l.lat !== chartLat)) refreshHud();
        if (l.lon !== chartLon || l.lat !== chartLat) G.State.surveyChart(l.lon, l.lat, surveyRadius);
        updateNpcs(subD);
        if (st.chase) { chaseStep(); if (st.busy) break; }
        dayRations = advanceSeaClock(subD, dayRations);
      }
      if (dayRations != null) day = runDay(dayRations);
      if (!st.busy && (st.frame = (st.frame || 0) + 1) % 10 === 0) checkEncounters();
    } else if (!frozen && st.paused && !st.pendingPort && !st.navigationBlocked) {
      // 멈춰 있어도 날짜는 흐르고 다른 배는 움직인다. 배급은 첫 이동으로 시작한 뒤부터 정박 중에도 나간다.
      // 배속 단추와 상관없이 G.FX.waitSpeed(기본 ×1)로 천천히 흐른다 (멈춰서 생각하는 동안 식량이 빨리 줄지 않게). 0이면 예전처럼 시간이 멈춘다
      var wsp = G.FX && G.FX.waitSpeed != null ? G.FX.waitSpeed : 1;
      st.afk = !!(G.Game.afk && G.Game.afk(G.FX && G.FX.afkSec != null ? G.FX.afkSec : 90));   // 자리를 비웠으면 멈춘 바다의 시간도 멈춘다 (베타 피드백 #87)
      if (st.afk) wsp = 0;
      var wDays = dt * wsp / DAY_SEC;
      if (wDays > 0) {
        var wn = Math.max(1, Math.ceil(wDays / 0.08)), wD = wDays / wn, waitRations = null;
        for (var wk = 0; wk < wn && !st.busy && st.paused; wk++) {
          if (G.Disaster && G.Disaster.travelStep(wD, l.lon, l.lat, false)) refreshHud();
          updateNpcs(wD);
          waitRations = advanceSeaClock(wD, waitRations);
        }
        if (waitRations != null) day = runDay(waitRations);
        if (!st.busy && (st.frame = (st.frame || 0) + 1) % 10 === 0) checkEncounters();
      }
    }
    // 물보라·항적은 배속·대화·정지와 무관하게 실제 시간으로 사라진다
    if (st.fx && G.SeaFX) G.SeaFX.age(st.fx, dt);
    if (st.shipWater) Object.keys(st.shipWater).forEach(function (key) {
      var water = st.shipWater[key];
      if (st.t - water.seen > G.FX.wake.life) delete st.shipWater[key];
      else if (water.fx !== st.fx) G.SeaFX.age(water.fx, dt);
    });
    if (frozen || st.paused) st.turnRate *= Math.exp(-dt * 3);
    updatePose(dt);
    if (G.VoyageFX) G.VoyageFX.step(st, dt, { speed: shipSpeed(), frozen: frozen });   // 가속 물보라·배웅
    if (G.CrewPets) G.CrewPets.step(st, dt, frozen);
    if (G.Errand) G.Errand.onSea(l.lon, l.lat);
    if (!pendingRoute && !st.busy && !UI.busy()) checkPortPrompt();
    // 돛: 멈추면 활대에 말아 올리고, 나아가면 편다 (약 1초)
    var furlT = (st.paused || st.stopping || shipSpeed() < 0.05) ? 1 : 0;
    st.furl = (st.furl || 0) + (furlT - (st.furl || 0)) * ease(dt, 1.6);
    // 해안 가까이 멈춰 있으면 닻을 내린 배처럼 뱃머리가 해안선과 나란해진다 (커진 배가 뭍에 걸쳐 보이지 않게)
    if (!st.manual && !st.path && st.dirCrs == null && shipSpeed() < 0.05 && !UI.busy()) alongCoast(dt);
    // 카메라: 진행 방향으로 조금 앞서 (속력에 비례, 최대 0.3°) — 흔들기·급한 확대는 쓰지 않는다
    //   배는 그대로 따라가고(속도만큼 뒤처지지 않아 배속을 올려도 배가 화면에서 떠밀리지 않는다), 어긋난 만큼만 부드럽게 좁힌다
    st.cam.lon = G.Geo.wrapLon(st.cam.lon + G.Geo.wrapLon(l.lon - cameraFromLon));
    st.cam.lat += l.lat - cameraFromLat;
    var P = FXS(), vsp = shipSpeed(), lead = Math.min(0.3, vsp * P.camLead * (sens().leadK || 1));   // 조작 감도: 느리게면 화면이 덜 내다본다
    lead = Math.min(lead, P.zoom.leadMaxPx / Math.max(st.cam.zoom, st.cam.zoomT || 0));
    if (G.Audio && G.Audio.travel) G.Audio.travel('sea', !frozen && !st.paused && vsp > 0.03 ? Math.min(1, 0.22 + vsp) : 0);   // 선체가 물을 가르는 소리
    if (G.Audio && G.Audio.amb && Date.now() >= (st.ambAt || 0)) {   // 배경 소리: 물결(멈추면 바닷새도) · 센 바람 · 폭풍 (0.3초마다)
      st.ambAt = Date.now() + 300;
      var stormy = st.storm > 0, still = vsp < 0.05, wsp = st.windVis ? st.windVis.spd : 0.4;
      G.Audio.amb({ sea_waves: stormy ? 0 : still ? 0.35 : 0.85, sea_birds: stormy || !still ? 0 : 0.8, sea_wind: stormy ? 0 : U.clamp((wsp - 0.45) * 1.8, 0, 0.75), sea_rough: stormy ? 1 : 0, storm: stormy ? 0.85 : 0 });
    }
    var ld = vsp > 0.02 ? Math.atan2(st.vel[1], st.vel[0]) : l.heading;
    st.camLead = st.camLead || [0, 0];
    var kl = ease(dt, 1.2);
    st.camLead[0] += (Math.cos(ld) * lead - st.camLead[0]) * kl;
    st.camLead[1] += (Math.sin(ld) * lead - st.camLead[1]) * kl;
    var leadLen = Math.hypot(st.camLead[0], st.camLead[1]), leadMax = P.zoom.leadMaxPx / Math.max(st.cam.zoom, st.cam.zoomT || 0);
    if (leadLen > leadMax) { st.camLead[0] *= leadMax / leadLen; st.camLead[1] *= leadMax / leadLen; }
    var cx = l.lon + st.camLead[0], cy = l.lat + st.camLead[1];
    var ex = G.Geo.wrapLon(st.cam.lon - cx), ey = st.cam.lat - cy, keep = 1 - ease(dt, P.camCatch || 4);
    if (Math.abs(ex) > 4 || Math.abs(ey) > 4) keep = 0;             // 멀리 떨어졌으면(출항 직후 등) 바로 옮긴다
    st.cam.lon = G.Geo.wrapLon(cx + ex * keep);
    st.cam.lat = cy + ey * keep;
    // 확대·축소: 휠·단추는 목표만 바꾸고, 여기서 부드럽게 다가간다
    if (st.cam.zoomT) {
      var zr = st.cam.zoomT / st.cam.zoom;
      if (Math.abs(zr - 1) < 0.004) { st.cam.zoom = st.cam.zoomT; st.cam.zoomT = 0; }
      else st.cam.zoom *= Math.pow(zr, ease(dt, P.zoomEase || 12));
    }
    // 급한 확대·출항 직후에도 남은 추적 오차가 화면 밖까지 커지지 않는다.
    var camDx = G.Geo.wrapLon(st.cam.lon - l.lon), camDy = st.cam.lat - l.lat, camDist = Math.hypot(camDx, camDy);
    var camMax = P.zoom.leadMaxPx / st.cam.zoom;
    if (camDist > camMax) { st.cam.lon = G.Geo.wrapLon(l.lon + camDx * camMax / camDist); st.cam.lat = l.lat + camDy * camMax / camDist; }
    // wind visual smoothing
    var wd = U.angDiff(st.windVis.dir, st.wind.dir), kw = ease(dt, 1.5);
    st.windVis.dir += wd * kw; st.windVis.spd += (st.wind.spd - st.windVis.spd) * kw;
    return day;
  }

  function riverAt(l) {
    var H = G.Hydro; if (!H || !H.ready) return null;
    var q = st.riverCourse && H.at(l.lon, l.lat, st.riverCourse.route);
    if (!H.isWater(q, l.lon, l.lat)) q = H.at(l.lon, l.lat);
    return q && q.route && H.isWater(q, l.lon, l.lat) ? q : null;
  }
  function stopInRiver(text) {
    st.path = null; st.target = null; st.dirCrs = null; st.riverCourse = null; st.prog = null;
    st.stopping = false; st.paused = true; st.vel = [0, 0]; st.lastStep = 0;
    refreshBar(); UI.toast(text, 'anchor');
  }
  function stopBlockedCourse(text) {
    endAuto();
    clearHelm(); disarmFollow();
    st.navigationBlocked = true; st.paused = true; st.lastStep = 0;
    refreshBar();
    UI.toast(text + ' 다른 목적지를 고르거나 방향키로 새 침로를 잡으십시오.', 'anchor', 6000);
  }
  function retryRiverPath(l) {
    var target = st.target;
    if (!target || !st.path || st.riverRetry) return false;
    st.riverRetry = true;
    var path = (G.Nav.pathTight || G.Nav.path)(l.lon, l.lat, target.lon, target.lat);
    if (!path || path.length < 2) return false;
    st.path = path; st.pathI = 1; st.vel = [0, 0]; st.lastStep = 0; st.xt = 0; st.prog = null;
    return true;
  }
  function chooseRiverCourse(river, input) {
    var dot = Math.cos(input) * river.flow[0] + Math.sin(input) * river.flow[1];
    return { route: river.route, direction: dot < 0 ? 1 : -1 };
  }
  /** 강에서는 조작을 시작한 쪽(상·하류)을 기억해 굽이마다 다시 선택하지 않는다. */
  function riverCoursePoint(l, river, cfg, profile) {
    var H = G.Hydro, course = st.riverCourse;
    if (!course || course.route !== river.route) {
      var input = st.arrowSteer ? arrowAngle() : st.pointerSteer ? st.pointerWant : null;
      if (input == null) input = st.dirCrs;
      course = st.riverCourse = chooseRiverCourse(river, input);
    }
    if (course.leaving) return null;
    var reach = U.clamp(river.half * 1.4, cfg.lookAhead[0], cfg.lookAhead[1]);
    var from = [l.lon, l.lat], aim;
    // 앞의 굽이를 건너뛰는 곧은 선이 물가에 걸리면 더 가까운 수로를 바라본다.
    do {
      aim = H.channelAhead(river, course.direction, reach);
      if (!aim.bend || H.clear(from, aim.point, profile, null, course.route)) break;
      reach *= 0.5;
    } while (reach >= cfg.endReach);
    if (aim.end && G.Geo.dist(l.lon, l.lat, aim.point[0], aim.point[1]) <= cfg.endReach) {
      if (course.direction < 0 && course.route.parent) {
        var parent = H.routes().find(function (route) { return route.id === course.route.parent; });
        var junction = parent && H.at(l.lon, l.lat, parent);
        if (H.isWater(junction, l.lon, l.lat)) {
          st.riverCourse = { route: parent, direction: -1 };
          st.riverSection = junction;
          return riverCoursePoint(l, junction, cfg, profile);
        }
      }
      var seaMouth = course.direction < 0 && G.Geo.baseIsSea(aim.point[0], aim.point[1], 0.2);
      var lake = G.Terrain && G.Terrain.isLake(aim.point[0], aim.point[1]);
      if (!seaMouth && !lake) {
        if (!st.stopping) stopInRiver('항해할 수 있는 수로 끝에 도착했습니다.');
        return null;
      }
      course.leaving = true;
      st.dirCrs = Math.atan2(-course.direction * river.flow[1], -course.direction * river.flow[0]);
      return null;
    }
    return aim.point;
  }
  /* 조타
     · 수동(방향키): ←→를 누르는 동안 뱃머리를 돌린다. 처음엔 살짝, 누르고 있으면 제 빠르기로 (잔 조정이 쉽다).
       함대에서 가장 둔한 배의 선회력에 맞추고, 배가 거의 서 있으면 키가 잘 듣지 않는다.
     · 자동(항로·침로·숫자판): 가야 할 방위(st.crs)를 정하고, 맞바람이면 그 좌우 θ로 번갈아 뱃머리를 둔다(태킹) */
  function steer(dt, spd) {
    var s = S(), l = s.loc;
    st.riverGuide = null; st.riverPoint = null;
    st.riverSection = riverAt(l);
    if (st.manual) {
      st.riverCourse = null;
      var dir = turnKey();
      if (dir) {
        st.turnHeld = (st.turnHeld || 0) + dt;
        var ramp = Math.min(1, 0.45 + st.turnHeld * 1.6);
        // 돛을 다 폈을 때 선체가 도는 빠르기(HULL_TURN)와 같다 — 예전 2.1은 누르기·마우스(2.6)보다 느렸다 (2026-11-11)
        l.heading += dir * HULL_TURN * (sens().arrowK || 1) * dt * turnAbility() * ramp * (0.5 + 0.5 * (st.thr || 0));
      } else st.turnHeld = 0;
      return;
    }
    st.turnHeld = 0;
    var crs = null, dW = Infinity, point = null;
    var river = (st.path && !st.direct || st.dirCrs != null) ? st.riverSection : null, cfg = FXS().riverGuide;
    var profile = river && G.Hydro.fleetProfile(), from = river && [l.lon, l.lat];
    if (!river || st.path) st.riverCourse = null;
    while (st.path && st.pathI < st.path.length) {
      var wp = st.path[st.pathI];
      var dx = G.Geo.wrapLon(wp[0] - l.lon), dy = wp[1] - l.lat;
      var d = Math.sqrt(dx * dx + dy * dy);
      // 한 걸음보다 가까우면 들른 것으로 친다 (빠른 배속에서 길목을 맴돌지 않도록)
      var rad = river ? U.clamp(river.half * 0.5, cfg.waypoint[0], cfg.waypoint[1]) : Math.max(0.07, (st.lastStep || 0) * 1.2);
      var next = st.path[st.pathI + 1];
      if (!next && st.target && st.target.city) rad = Math.max(rad, river ? cfg.waypoint[1] : 0.15);
      if (d < rad && (!next || d <= cfg.endReach || G.Nav.clear([l.lon, l.lat], next))) {
        st.pathI++; st.repath = 0; st.xt = 0;
        if (st.pathI >= st.path.length) { arrived(); return; }
        continue;   // 새 길목의 방향을 이 걸음부터 쓴다. 이전 침로로 만의 물가를 향하지 않는다
      }
      crs = Math.atan2(dy, dx); dW = d;
      if (river) {
        point = wp;
        // 코앞의 굽이 다음 쪽을 미리 바라본다. 현재 길목 반경 안에서만 모서리를 둥글게 돈다.
        // 다음 구간이 막혀 길목을 건너뛰지 못했다면, 굽이 너머 대신 길목까지 간다.
        if (next && d >= rad && d < rad * 2) {
          var sx = G.Geo.wrapLon(next[0] - wp[0]), sy = next[1] - wp[1], span = Math.hypot(sx, sy);
          if (span > 0) {
            var k = Math.min(1, (rad * 2 - d) * 0.25 / span), ahead = [G.Geo.wrapLon(wp[0] + sx * k), wp[1] + sy * k];
            if (G.Hydro.clear(from, ahead, profile)) point = ahead;
          }
        }
      }
      break;
    }
    if (river && !st.path && st.dirCrs != null) point = riverCoursePoint(l, river, cfg, profile);
    if (point) {
      var sx = G.Geo.wrapLon(point[0] - l.lon), sy = point[1] - l.lat;
      st.riverGuide = profile; st.riverPoint = point; st.tackTheta = 0;
      crs = Math.atan2(sy, sx); dW = Math.hypot(sx, sy);
    }
    if (st.paused) return;
    if (crs == null && st.dirCrs != null) crs = st.dirCrs;
    if (crs == null) return;
    st.crs = crs; st.dW = dW;
    var want = crs + (st.tackTheta ? st.tackSide * st.tackTheta : 0);
    var diff = U.angDiff(l.heading, want);
    // 키는 게임 속 시간에 맞춰 돌린다: 배속을 올려도 도는 반경이 같다
    // 큰 배는 선체를 천천히 돌린다 (게임 속 시간 기준 — 배속을 올려도 도는 반경이 같다). 진행 방향은 관성으로 뒤따른다(move)
    var rate = HULL_TURN * dt * (spd || 1) * turnAbility(), ad = Math.abs(diff);
    if (st.tackTheta && ad > 0.3) rate *= 1.6;   // 뱃머리를 바람 너머로 돌려 반대쪽 다리로 (태킹)
    if (dW < 0.6 && ad > 0.5) rate *= 1.8;        // 코앞의 길목은 크게 꺾는다 (move에서 속력도 줄인다)
    l.heading += U.clamp(diff, -rate, rate);
  }
  function updatePose(dt) {
    var P = FXS(), t = st.t, ws = st.windVis ? st.windVis.spd : 0.5, sr = Math.min(1.4, shipSpeed() / P.refSpeed);
    var sea = 0.45 + 0.8 * ws + (st.storm > 0 ? 0.8 : 0);
    var turnHeel = U.clamp(-(st.turnRate || 0) * sr * 0.045, -0.22, 0.22);                 // 도는 반대쪽(바깥)으로 기운다
    var rel = st.windVis ? U.angDiff(S().loc.heading, st.windVis.dir) : 0;
    var windHeel = Math.sin(rel) * ws * 0.10 * Math.min(1, sr * 2);                           // 옆바람을 받으면 바람 아래로
    var accPitch = U.clamp((st.accel || 0) * 0.06, -0.05, 0.06);
    var RD = G.FX && G.FX.ride, WV = G.Waves, ps = st.pose;
    if (RD && RD.on !== false && WV && dt > 0) {
      // 보이는 파도를 탄다: 화면의 바다 셰이더와 같은 식으로 선체 위 다섯 점의 높이를 재고, 용수철-감쇠로 따라간다
      var l = S().loc, stK = st.storm > 0 ? RD.storm : 1;
      var w = rideWave(l.lon, l.lat, l.heading, shipViewPx());
      var tgt = { roll: P.roll * (turnHeel + windHeel + w.roll * stK), pitch: P.pitch * (w.pitch * stK + accPitch), heave: P.heave * w.heave * stK };
      st.ride = st.ride || WV.newRide();
      var R = st.ride, vp0 = R.vp;
      // 선수와 선체 가운데에서 이미 잰 물 높이로 마루에 부딪히는 순간을 찾는다.
      // 자세가 뒤늦게 기울어도 물보라는 바로 솟고, 같은 마루에서 거듭 튀지 않는다.
      var cut = G.FX.voyage.cut;
      if (G.VoyageFX && !st.paused && w.contact > cut.hitFrom && R.contact <= cut.hitFrom) {
        var approach = (w.contact - R.contact) / dt;
        var hit = U.clamp(approach * cut.hitSeconds / (cut.hitFull - cut.hitFrom), 0, 1);
        G.VoyageFX.slam(st, Math.min(1, sr) * (cut.strength[1] + hit * cut.hitGain));
      }
      R.contact = w.contact;
      WV.spring(R, tgt, RD, Math.min(dt, 0.1));
      ps.roll = U.clamp(R.roll, -RD.maxRoll, RD.maxRoll); ps.pitch = U.clamp(R.pitch, -RD.maxPitch, RD.maxPitch); ps.heave = U.clamp(R.heave, -RD.maxHeave, RD.maxHeave);
      // 선수가 파도에 박힌다: 뱃머리가 빠르게 내려가는 순간, 달리고 있으면 선수 물보라가 크게 튄다
      R.cool = Math.max(0, R.cool - dt);
      if (R.vp < -RD.slam && vp0 >= -RD.slam && sr > 0.35 && !R.cool && st.fx && G.SeaFX && G.SeaFX.burst && !st.paused) {
        R.cool = RD.slamCool;
        var impact = RD.slamSpray * Math.min(2, (0.6 + sr * 0.7) * (-R.vp / RD.slam) * 0.8);
        var splash = shipGeom();
        splash.len *= st.fx.scale || 1;
        splash.wid = splash.len * (st.fx.beam || .34);
        G.SeaFX.burst(st.fx, l.lon, l.lat, l.heading, splash, shipSpeed(), impact);
        if (G.VoyageFX) G.VoyageFX.slam(st, impact);
        st.slams = (st.slams || 0) + 1;
      }
      // 따르는 배: 제 자리의 파도를 탄다 (자리는 기함 기준 화면 px — 세상 좌표로 바꾼다)
      var z = st.cam ? st.cam.zoom : FXS().zoom.start, fsR = seaShips();
      st.rideF = st.rideF || [];
      for (var si = 1; si < fsR.length; si++) {
        var sp0 = st.slotPos && st.slotPos[si]; if (!sp0) continue;
        var wf = rideWave(l.lon + sp0[0] / z, l.lat - sp0[1] / z, l.heading, followViewPx()), fk = RD.follow * stK;
        var RF = st.rideF[si] = st.rideF[si] || WV.newRide();
        WV.spring(RF, { roll: P.roll * (turnHeel * 0.9 + windHeel + wf.roll * fk), pitch: P.pitch * (wf.pitch * fk + accPitch), heave: P.heave * wf.heave * fk }, RD, Math.min(dt, 0.1));
      }
      // 상선·해적·군함도 각 선체 아래의 물결을 같은 감쇠로 따른다. 그리기 횟수와 움직임을 분리한다.
      var NP = npcViewPx(), nk = NP / 30, margin = Math.max(50, NP * 3);
      st.npcs.forEach(function (n) {
        var p = toScreen(n.lon, n.lat);
        if (p[0] < -margin || p[0] > viewport.width + margin || p[1] < -margin || p[1] > viewport.height + margin) return;
        n.rideShips = n.rideShips || [];
        for (var j = 0; j < Math.min(3, n.n); j++) {
          var nw = rideWave(n.lon - j * 22 * nk / z, n.lat - j * 12 * nk / z, n.heading, NP);
          var NR = n.rideShips[j] = n.rideShips[j] || WV.newRide();
          WV.spring(NR, { roll: nw.roll * stK, pitch: nw.pitch * stK, heave: nw.heave * stK }, RD, Math.min(dt, 0.1));
        }
        if (st.windVis) n.rig = WV.rigStep(n.rig || {}, WV.apparent({ dir: st.windVis.dir, spd: st.windVis.spd * (RD.windScale || 1.6) }, Math.cos(n.heading) * 0.3, Math.sin(n.heading) * 0.3, n.heading), Math.min(dt, 0.1), 0);
      });
    } else if (dt > 0) {
      var roll = P.roll * (turnHeel + windHeel + Math.sin(t * 0.9 + 1.3) * 0.030 * sea);
      var pitch = P.pitch * (Math.sin(t * 1.15 + 0.4) * 0.030 * sea + accPitch);
      var heave = P.heave * (Math.sin(t * 1.35) * 0.6 + Math.sin(t * 0.73 + 2.0) * 0.4) * 0.018 * sea;
      var k = Math.min(1, dt * 4);
      ps.roll += (roll - ps.roll) * k; ps.pitch += (pitch - ps.pitch) * k; ps.heave += (heave - ps.heave) * k;
      st.rideF = null;
    }
    // 돛·깃발: 겉바람(참바람 − 배의 속도)을 따라 활대가 돌고, 삼각돛은 바람 아래쪽으로 넘어가며, 맞바람이면 펄럭인다
    if (WV && st.windVis && dt > 0) {
      var wsK = (RD && RD.windScale) || 1.6, vk = 0.5 / P.refSpeed;
      var ap = WV.apparent({ dir: st.windVis.dir, spd: st.windVis.spd * wsK }, (st.vel ? st.vel[0] : 0) * vk, (st.vel ? st.vel[1] : 0) * vk, S().loc.heading);
      st.rig = WV.rigStep(st.rig || {}, ap, Math.min(dt, 0.1), st.furl || 0);
    }
  }
  /** 이 자리의 파도가 미는 흔들림 (G.FX.ride.sea 배율을 곱한 값) — 배 그림 길이 lenPx의 선체 위 다섯 점 */
  function rideWave(lon, lat, heading, lenPx) {
    var WV = G.Waves, RD = G.FX.ride, K = RD.sea, z = st.cam ? st.cam.zoom : FXS().zoom.start, r = G.Game.renderer;
    var pxD = z * (r && r.canvas ? r.canvas.width / viewport.width : 1);
    var wind = st.windVis ? [Math.cos(st.windVis.dir) * st.windVis.spd, Math.sin(st.windVis.dir) * st.windVis.spd] : [0.5, 0.3];
    var Lb = Math.min(lenPx / z, 0.45 * WV.seaSwell()), cst = WV.coast(lon, lat), t = st.t;
    var h = WV.hull(function (x, y) { return WV.sea(x, y, t, wind, pxD, cst); }, lon, lat, heading, Lb, Lb * 0.5);
    var ch = K.chop || 0;
    var river = G.Hydro && G.Hydro.ready && G.Hydro.at(lon,lat), calm = river && G.Hydro.isWater(river,lon,lat) || G.Terrain&&G.Terrain.inlandWater(lon,lat) ? .10 : 1;
    return { roll: (h.roll + ch * h.lr) * K.roll * calm, pitch: (h.pitch + ch * h.lp) * K.pitch * calm, heave: h.heave * K.heave * calm,
      contact: (h.bowH - h.heave) / Lb * calm };
  }
  function arrived() {
    var tgt = st.target;
    st.path = null; st.target = null;
    // 그날의 일(사건·대화)이 처리되는 중이면 끝난 뒤에 들어간다 (예전에는 그 순간 바쁘면 입항을 건너뛰어 항구 앞에 멈춰 섰다)
    if (tgt && tgt.city) { st.paused = true; st.vel = [0, 0]; st.pendingPort = tgt.city; refreshBar(); }
    else { st.stopping = true; refreshBar(); UI.toast('목적지에 도착했습니다.', 'anchor'); }
  }
  /* 돛 조절(수동): ↑를 누르면 THR_UP초에 걸쳐 돛을 다 펴고, 떼면 THR_COAST초에 걸쳐 서서히 멈춘다. ↓는 THR_BRAKE초에 세운다.
     (실제 시간 기준 — 손맛이 배속에 따라 달라지지 않게) */
  var THR_UP = 0.7, THR_COAST = 1.8, THR_BRAKE = 0.4;
  var TACK_MIN = 0.25;   // 목적지·길목이 이보다 가까우면 지그재그를 그만두고 곧장 붙는다
  /** 항구를 눌러 가는 길에 그 항구가 G.FX.ship.portApproach(°) 안이면 지그재그 없이 길을 따라 곧장 붙는다.
      맞바람이어도 다가가는 빠르기는 지그재그와 같다(vmg) — 도착 시간은 그대로, 뱃머리만 흔들리지 않는다 */
  function portApproach() {
    var t = st.target, r = FXS().portApproach; if (!r || !t || !t.city || !st.path) return false;
    var l = S().loc; return G.Geo.dist(l.lon, l.lat, t.lon, t.lat) < r;
  }
  function seaDrag(l) {
    var k = (st.storm > 0 ? 0.6 : 1) * (st.slowDays > 0 ? 0.7 : 1) * (G.Rain ? G.Rain.speedK() : 1);
    return G.Disaster ? k * G.Disaster.travelSlow(l) : k;
  }
  // 지금은 길목까지 트여 있어도 선회 중 한 걸음 옆으로 밀리면 섬에 가릴 수 있다.
  // 긴 항로를 매번 끝까지 검사하지 않고, 현재 침로 위의 같은 지점까지 두 물길을 비교한다.
  function losesPassage(l, md, dist, P) {
    if (!st.path || st.direct || st.stopping || Math.abs(U.angDiff(st.crs, md)) < 1e-6) return false;
    var reach = Math.min(st.dW, P.pathLookAhead);
    if (G.Ships.offshore(l.lon, l.lat) > reach + P.pathStep) return false;
    // 화면 갱신이 잦아도 물가에 바짝 붙기 전에 한 걸음 앞을 본다.
    var probe = Math.min(st.dW, Math.max(dist, P.pathStep));
    var side = [l.lon + Math.cos(md) * probe, l.lat + Math.sin(md) * probe];
    var ahead = st.dW <= reach ? st.path[st.pathI] :
      [l.lon + Math.cos(st.crs) * reach, l.lat + Math.sin(st.crs) * reach];
    return !G.Nav.clear(side, ahead) && G.Nav.clear([l.lon, l.lat], ahead);
  }
  function move(days, dtR) {
    var s = S(), l = s.loc, P = FXS();
    if (!st.path && !st.manual && st.dirCrs == null && !st.stopping && shipSpeed() < P.stopSpeed) return;
    st.sailT = (st.sailT || 0) + days;
    if (st.noTack > 0) st.noTack -= days;
    var wind = curWind(), k0 = seaDrag(l), v = 0, m = null;
    var h = l.heading, pathLimit = Infinity, riverGuide = !st.stopping && st.riverGuide;
    // ---------------- 목표 속력 (돛·바람이 주는 힘) — 실제 속력은 선체의 관성으로 이것을 뒤따른다
    if (st.stopping) {
      v = 0;
    } else if (st.manual) {
      var kk = st.keys, brake = kk.down || st.braking, goal = brake ? 0 : ((kk.up || st.cruise) ? 1 : 0);
      var thr = st.thr || 0, dtr = dtR || days * DAY_SEC;
      if (thr < goal) thr = Math.min(goal, thr + dtr / THR_UP);
      else if (thr > goal) thr = Math.max(goal, thr - dtr / (brake ? THR_BRAKE : THR_COAST));
      st.thr = thr;
      m = R.fleetMotion(h, wind);
      v = m.straight * thr;                          // 손으로 모는 배는 뱃머리 방향 그대로 (맞바람이면 스스로 지그재그를 해야 한다)
      if (brake) v = 0;
      // 바람을 정면으로 안고 손으로 몰며 거의 못 나아가면, 부관이 지그재그로 거슬러 오를지 한 번 묻는다 (한 항해에 한 번)
      if (!brake && thr > 0.5 && m.theta > 0.05 && m.straight < m.vmg * 0.6) st.headT = (st.headT || 0) + days; else st.headT = 0;
      if (st.headT > 1 && !st.askedTack && !st.busy) { st.askedTack = true; st.headT = 0; askTack(); }
    } else if (st.path || st.dirCrs != null) {
      var crs = st.crs != null ? st.crs : h;
      m = R.fleetMotion(crs, wind);
      var tack = !riverGuide && m.theta > 0.05 && (st.dW == null || st.dW >= TACK_MIN) && !(st.noTack > 0) && !st.arrowSteer && !st.pointerSteer && !portApproach() && tackAllowed(crs, m.theta);   // 방향키·마우스로 몰 때는 지그재그 없이 가리킨 쪽으로 · 설정 「맞바람 지그재그」
      st.upwind = m.theta > 0.05;
      if (tack) {
        if (!st.tackTheta || !st.tackSide) st.tackSide = st.tackSide || (m.legP >= m.legM ? 1 : -1);
        st.tackTheta = m.theta;
        // 한 다리의 폭: 길목까지 거리의 30% (0.05°~0.35°) — 가운데 줄을 사이에 두고 좌우로 번갈아
        var lim = U.clamp((st.dW == null || st.dW === Infinity ? 1.2 : st.dW) * 0.3, 0.05, 0.35);
        if (st.tackSide * (st.xt || 0) >= lim && Math.abs(U.angDiff(h, crs + st.tackSide * m.theta)) < 0.25) { st.tackSide = -st.tackSide; st.tacks = (st.tacks || 0) + 1; }
        else if (st.tackSide * (st.xt || 0) > 0.02 && !legRoom(crs + st.tackSide * m.theta)) {
          // 이 다리 앞이 곧 뭍(해안·섬)이다: 닿기 전에 미리 반대쪽 다리로 (해안에 붙어 미끄러지다 만이나 해협 안으로 끌려 들어가지 않게)
          if (st.sailT - (st.lastFlip || -9) < 0.3) st.noTack = 0.8;
          st.lastFlip = st.sailT; st.tackSide = -st.tackSide; st.xt = 0; st.tacks = (st.tacks || 0) + 1;
        }
        v = m.vmg / Math.cos(m.theta);               // 다리를 따라 달리는 속력 (목적 방향으로는 vmg만큼 다가간다)
      } else { st.tackTheta = 0; v = m.vmg; }
      // 맞바람 안내 (upwindTip): 지그재그 여부가 아니라 맞바람이라 느린 날로 센다 — 기본 설정(지그재그 끔)에서 안 뜨던 것 (QA 2026-10-23)
      if (st.upwind) { st.tackDays = (st.tackDays || 0) + days; if (st.tackDays > 2) upwindTip(); }
      // 길목이 코앞인데 뱃머리가 크게 틀어져 있으면 속력을 줄여 선회 반경을 좁힌다 (길목을 맴돌지 않게)
      var off = Math.abs(U.angDiff(h, crs + (st.tackTheta ? st.tackSide * st.tackTheta : 0)));
      if (st.dW != null && st.dW < 0.6 && off > 0.6) v *= U.clamp(st.dW / 0.6, 0.35, 1);
      // 빠른 배도 길목보다 작은 반경으로 돌게 한다. 목표 속력만 낮추면 감속 관성 때문에 계속 원을 그린다.
      if (!riverGuide && st.path && !st.direct && !st.tackTheta && off > P.pathTurnAngle) {
        pathLimit = Math.max(P.stopSpeed, st.dW * 2.6 * DAY_SEC * turnAbility() * P.pathTurnBrake / off);
        v = Math.min(v, pathLimit);
      }
      // 마지막 목적지에 다가가면 돛을 줄인다
      if (st.path && st.pathI === st.path.length - 1 && st.dW != null) v *= U.clamp(st.dW / P.arriveSlow, 0.3, 1);
    }
    v *= k0;
    // 강의 물살만 상·하류에 반영한다. 바다의 항해 속력·날짜 환산은 그대로다.
    var river = st.riverSection;
    if (river && v > 0) {
      var flow = Math.cos(h)*river.flow[0]+Math.sin(h)*river.flow[1], rk=G.BALANCE.waterways;
      v *= flow>=0 ? 1+flow*(rk.downstream-1) : 1+flow*(1-rk.upstream);
    }
    // 구름길을 따라 순풍을 탔다 (손으로 몰든 자동항해든 — 맞바람 지그재그 다리는 바람과 어긋나 받지 못한다)
    var tail = !st.stopping && v > 0 ? cloudTail(h, wind) : 0;
    st.tail = tail; v *= 1 + tail;
    if (riverGuide) {
      var angle = Math.abs(U.angDiff(h, st.crs)), limits = P.riverGuide.turnAngles;
      // 급한 굽이·되돌리기에서는 뱃머리를 먼저 돌린 뒤 속력을 붙인다.
      var aligned = U.clamp((limits[1] - angle) / (limits[1] - limits[0]), 0, 1);
      v *= aligned;
      pathLimit = Math.min(st.dW / Math.max(days, 1e-4), aligned > 0.999 ? Infinity : v);
    }
    // ---------------- 관성: 선체 앞뒤 방향은 가속·감속 시간으로, 옆 방향 미끄러짐은 물의 저항으로 줄어든다
    var hx = Math.cos(h), hy = Math.sin(h), vel = st.vel || (st.vel = [0, 0]);
    var fw = vel[0] * hx + vel[1] * hy, lt = -vel[0] * hy + vel[1] * hx;
    fw += (v - fw) * (1 - Math.exp(-days / (fw < v ? P.accel : P.decel)));
    if (fw < 0) fw *= Math.exp(-days / 0.1);
    lt *= Math.exp(-days / P.lateral);
    var maxLt = Math.abs(fw) * Math.tan(P.maxDrift);
    if (Math.abs(lt) > maxLt) lt = lt > 0 ? maxLt : -maxLt;
    var prevSp = shipSpeed();
    vel[0] = fw * hx - lt * hy; vel[1] = fw * hy + lt * hx;
    var navSp = shipSpeed();
    if (navSp > pathLimit) { var brakeK = pathLimit / navSp; vel[0] *= brakeK; vel[1] *= brakeK; fw *= brakeK; lt *= brakeK; }
    var sp = shipSpeed(), md = Math.atan2(vel[1], vel[0]);
    if (!riverGuide && sp > 0 && losesPassage(l, md, sp * days, P)) {
      // 항로 쪽으로 나아가는 성분만 남긴다. 반대편을 보고 있으면 먼저 뱃머리를 돌린다.
      sp = Math.min(st.dW / days, Math.max(0, sp * Math.cos(md - st.crs)));
      md = st.crs;
      vel[0] = Math.cos(md) * sp; vel[1] = Math.sin(md) * sp;
      fw = vel[0] * hx + vel[1] * hy; lt = -vel[0] * hy + vel[1] * hx;
      st.xt = 0; st.tackTheta = 0; st.noTack = 1;
    }
    st.lat = lt; st.fwd = fw;
    st.accel = st.accel * 0.8 + ((sp - prevSp) / Math.max(days, 1e-4)) * 0.2;
    // 다 멈췄다
    if (sp < P.stopSpeed && v < P.stopSpeed) {
      if (st.stopping || (st.manual && !(st.thr > 0.001))) { vel[0] = vel[1] = 0; st.stopping = false; st.thr = 0; st.braking = false; st.paused = true; st.lastStep = 0; refreshBar(); return; }
    }
    var dist = sp * days;
    st.lastStep = dist;
    if (dist <= 0) { watch(days, m ? m.vmg * k0 : 0); return; }
    if (riverGuide) {
      var cx = Math.cos(st.crs), cy = Math.sin(st.crs), gx = l.lon + cx * dist, gy = l.lat + cy * dist, from = [l.lon, l.lat];
      var channel = st.riverCourse && st.riverCourse.route;
      // 강둑에 닿으면 옆으로 미는 대신 아직 배가 지날 수 있는 만큼만 앞으로 나아간다.
      var block;
      while ((block = G.Hydro.segmentBlock(from, [gx, gy], riverGuide, null, channel))) {
        dist *= 0.5;
        if (dist < 0.0001) {
          if (!retryRiverPath(l)) stopBlockedCourse(block);
          return;
        }
        gx = l.lon + cx * dist; gy = l.lat + cy * dist;
      }
      st.lastStep = dist; st.lat = 0; st.fwd = dist / days;
      vel[0] = cx * st.fwd; vel[1] = cy * st.fwd;
      step(gx, gy, dist);
      if (dist < P.stopSpeed * days) watch(days, m ? m.vmg * k0 : 0);
      else st.prog = null;
      return;
    }
    var nx = l.lon + Math.cos(md) * dist, ny = l.lat + Math.sin(md) * dist;
    if (!st.manual && st.tackTheta && m && !sailWater(nx, ny, 0.2)) {
      // 지그재그 다리가 뭍에 걸렸다: 반대쪽 다리로 돌리고, 이번 걸음은 가야 할 방위대로 (곧 또 걸리면 한동안 지그재그 없이)
      if (st.sailT - (st.lastFlip || -9) < 0.3) st.noTack = 0.8;
      st.lastFlip = st.sailT; st.tackSide = -st.tackSide; st.xt = 0;
      md = st.crs; dist = Math.min(dist, m.vmg * k0 * days); st.lastStep = dist;
      nx = l.lon + Math.cos(md) * dist; ny = l.lat + Math.sin(md) * dist;
    }
    if (sailSegment(nx, ny, 0.2) && (!st.manual || bowClear(nx, ny, l.heading))) {
      step(nx, ny, dist);
      if (!st.manual && st.crs != null) st.xt = (st.xt || 0) + dist * Math.sin(U.angDiff(st.crs, md));
    } else {
      // 선회 관성으로 물가에 밀려도, 현재 길목까지 물로 이어져 있으면 항로 쪽으로 먼저 바로잡는다.
      // 해안을 무작정 따라 미끄러지면 같은 곶 안쪽으로 돌아들어 3일짜리 재탐색을 반복했다.
      var guided = false;
      if (st.path && !st.direct && st.crs != null) {
        var wp = st.path[st.pathI];
        if (wp && G.Nav.clear([l.lon, l.lat], [l.lon + G.Geo.wrapLon(wp[0] - l.lon), wp[1]])) {
          var gd = Math.min(dist, Math.hypot(G.Geo.wrapLon(wp[0] - l.lon), wp[1] - l.lat));
          var gx = l.lon + Math.cos(st.crs) * gd, gy = l.lat + Math.sin(st.crs) * gd;
          if (sailSegment(gx, gy, 0.2)) { step(gx, gy, gd); vel[0] = Math.cos(st.crs) * sp; vel[1] = Math.sin(st.crs) * sp; st.xt = 0; st.noTack = 1; guided = true; }
        }
      }
      // 뭍을 따라 미끄러진다 (그만큼 속력을 잃는다)
      var ok = guided;
      for (var a = 1; a <= 6 && !ok; a++) {
        for (var sgn = -1; sgn <= 1; sgn += 2) {
          var h2 = md + sgn * a * 0.25;
          var x2 = l.lon + Math.cos(h2) * dist * 0.7, y2 = l.lat + Math.sin(h2) * dist * 0.7;
          if (sailSegment(x2, y2, 0.2) && (!st.manual || bowClear(x2, y2, l.heading))) { step(x2, y2, dist * 0.7); ok = true; vel[0] *= 0.8; vel[1] *= 0.8; break; }
        }
      }
      // 자동 항해 중, 지형 자료의 해상도 탓에 막힌 좁은 물목이면(앞으로 0.1° 안에 다시 물) 그대로 지나간다
      if (!ok && st.path && !(G.Hydro&&G.Hydro.ready) && thinBar(l.lon, l.lat, md, dist)) { step(nx, ny, dist); ok = true; }
      if (!ok) { vel[0] = vel[1] = 0; }
      var ice = !ok && (G.Geo.seaIce(nx, ny) || st.manual && G.Geo.seaIce.apply(null, bowPoint(nx, ny, l.heading)));
      if (!ok && (st.manual || st.stopping)) { st.thr = 0; st.cruise = false; st.stopping = false; st.paused = true; refreshBar(); UI.toast(ice?'얼음에 막혀 배를 세웠습니다. 열린 물길로 뱃머리를 돌리십시오.':'뭍에 닿아 배를 세웠습니다. 뱃머리를 돌려 나아가십시오.', 'anchor'); return; }
      // 목적 항구 코앞에서 물가에 닿았으면 다 온 것이다 (부두가 강·만 안쪽 뭍에 붙어 있는 항구)
      if (!ok && st.target && st.target.city && dockInRange(st.target.city, G.BALANCE.portEntry.stalled) != null) { arrived(); return; }
      if (!ok) {
        // 자동 항해 중이면 지금 자리에서 뱃길을 다시 찾는다
        var tg = st.target;
        if (st.direct) {
          st.path = null; st.target = null; st.manual = false; st.paused = true; refreshBar();
          UI.toast(ice?'얼음에 막혔습니다. 열린 바다를 눌러 새 침로를 잡으십시오.':'뭍에 막혔습니다. 이어진 바닷길이 없는 곧장 침로라 스스로 돌아갈 길을 찾지 못합니다 — 바다를 눌러 새 침로를 잡으십시오.', 'map', 5000);
          return;
        }
        if (tg && st.path && (st.repath || 0) < 4) {
          st.repath = (st.repath || 0) + 1;
          // 얕은 물가에 끼었으면 곁의 깊은 물로 살짝 옮긴 뒤 뱃길을 찾는다
          var deep = deepWater(l.lon, l.lat);
          if (deep) { l.lon = deep[0]; l.lat = deep[1]; }
          // 배가 실제로 지나갈 수 있는 물로만 이어진 뱃길 (자료가 거친 좁은 해협·만 어귀로 다시 들어가 걸리지 않게)
          var np = (G.Nav.pathTight || G.Nav.path)(l.lon, l.lat, tg.lon, tg.lat);
          if (np && np.length > 1) {
            st.path = np; st.pathI = 1;
            var w0 = np[1]; l.heading = Math.atan2(w0[1] - l.lat, G.Geo.wrapLon(w0[0] - l.lon)); st.xt = 0;
            return;
          }
        }
        stopBlockedCourse(ice ? '얼음에 막혀 더 나아갈 수 없습니다.' : '육지에 막혀 더 나아갈 수 없습니다.');
        return;
      }
    }
    watch(days, m ? m.vmg * k0 : 0);
  }
  /** 지그재그 다리 방향 a로 0.15° 앞까지 넉넉한 물인가 */
  /* 설정 「맞바람 지그재그」 (G.Ctrl.tackMode, 2026-10-21 — 「자동항해가 지그재그로 가서 불편하고 벽에 걸린다」):
     off 곧게(기본) · open 먼바다에서만 — 두 다리 쪽 모두 openReach°까지 트여 있을 때 · on 언제나(예전).
     곧게 가도 목적지로 다가가는 빠르기는 지그재그와 같다(vmg) — 맞바람이라 느린 것은 그대로, 뱃머리만 흔들리지 않는다 */
  function tackAllowed(crs, theta) {
    if (G.Hydro && G.Hydro.ready) { var l=S().loc,q=G.Hydro.at(l.lon,l.lat); if(q&&G.Hydro.isWater(q,l.lon,l.lat))return false; }
    var mode = G.Ctrl && G.Ctrl.tackMode ? G.Ctrl.tackMode() : 'on';
    if (mode === 'on') return true;
    if (mode !== 'open') return false;
    var l = S().loc, R0 = (FXS().openReach || 0.6);
    return [1, -1].every(function (sg) {
      var a = crs + sg * theta, c = Math.cos(a), sn = Math.sin(a);
      return [0.35, 0.7, 1].every(function (f) { return sailWater(l.lon + c * R0 * f, l.lat + sn * R0 * f, 0.5); });
    });
  }
  function legRoom(a) {
    var l = S().loc, c = Math.cos(a), sn = Math.sin(a);
    return sailWater(l.lon + c * 0.08, l.lat + sn * 0.08, 0.5) && sailWater(l.lon + c * 0.15, l.lat + sn * 0.15, 0.5);
  }
  /** 남은 뱃길 길이 (°) */
  function pathLeft() {
    if (!st.path) return 0;
    var l = S().loc, d = 0, x = l.lon, y = l.lat;
    for (var i = st.pathI || 0; i < st.path.length; i++) { var q = st.path[i]; d += Math.hypot(G.Geo.wrapLon(q[0] - x), q[1] - y); x = q[0]; y = q[1]; }
    return d;
  }
  /** 자동항해 진행 감시: 사흘 동안 바람이 주는 힘의 1/4만큼도 목적지에 다가가지 못했으면(곶에 걸려 미끄러지기만 하거나
      같은 길목을 맴돎) 깊은 물로 비켜서 뱃길을 새로 찾는다. 두 번 해도 안 되면 멈추고 알린다 */
  function watch(days, vmg) {
    if (!st.path || st.manual || !st.target || st.direct) { st.prog = null; return; }
    var left = pathLeft(), p = st.prog;
    if (!p || p.path !== st.path) p = st.prog = { path: st.path, left: left, exp: 0, t: 0, n: p ? p.n : 0 };
    p.t += days; p.exp += Math.max(0, vmg) * days;
    if (p.t < 3) return;
    var gain = p.left - left, stalled = p.exp > 0.4 && gain < p.exp * 0.25;
    p.left = left; p.exp = 0; p.t = 0;
    if (!stalled) { p.n = 0; return; }
    p.n++;
    var tg = st.target, l = S().loc;
    if (st.riverSection) {
      if (!retryRiverPath(l)) stopBlockedCourse('수로에서 배가 나아가지 못해 멈췄습니다.');
      return;
    }
    if (tg.city && dockInRange(tg.city, G.BALANCE.portEntry.stalled) != null) { arrived(); return; }
    if (p.n <= 2) {
      var deep = deepWater(l.lon, l.lat);
      if (deep && sailWater(deep[0], deep[1], 0.2)) { l.lon = G.Geo.wrapLon(deep[0]); l.lat = deep[1]; }
      var np = (G.Nav.pathTight || G.Nav.path)(l.lon, l.lat, tg.lon, tg.lat);
      if (np && np.length > 1) { var keepN = p.n; st.path = np; st.pathI = 1; st.repath = 0; st.xt = 0; st.tackSide = -(st.tackSide || 1); st.noTack = 1; st.prog = { path: np, left: pathLeft(), exp: 0, t: 0, n: keepN }; return; }
    }
    stopBlockedCourse('뱃길이 막혀 배를 세웠습니다.');
  }
  /** 물보라·항적용 기함 크기 (세상 좌표 °): 화면의 배 그림 크기 ÷ 확대 */
  function shipGeom() { var z = st.cam ? st.cam.zoom : FXS().zoom.start, L = shipViewPx() / z; return { len: L, wid: L * 0.34, ref: FXS().refSpeed, zoom: z }; }
  /** 기본 크기: 기존 충돌·해안 접근과 육상 표시에서 쓰는 값은 확대 연출과 분리한다. */
  function shipPx() { return FXS().size || 95; }
  function followPx() { return FXS().followSize || 76; }
  function npcPx() { return FXS().npcSize || 54; }
  SEA.shipPx = shipPx;
  function shipViewScale(zoom) {
    var z = FXS().zoom;
    if (zoom == null) zoom = st && st.cam ? st.cam.zoom : z.start;
    return U.clamp(Math.pow(zoom / z.reference, z.power), z.minScale, z.maxScale);
  }
  // 출항 준비도 첫 화면과 같은 배율을 쓴다. 충돌과 상륙에 쓰는 기본 길이는 그대로 둔다.
  SEA.departureShipPx = function (index) { return (index ? followPx() : shipPx()) * shipViewScale(FXS().zoom.start); };
  function navigationZoom() { return Math.min(st.cam ? st.cam.zoom : FXS().zoom.start, FXS().zoom.navigationMax); }
  function shipViewPx() { return shipPx() * shipViewScale(); }
  function followViewPx() { return followPx() * shipViewScale(); }
  function npcViewPx() { return npcPx() * shipViewScale(); }
  function fleetGap() { var z = FXS().zoom; return 1 + (z.fleetGap - 1) * U.clamp((shipViewScale() - 1) / (z.maxScale - 1), 0, 1); }
  /** 손으로 몰 때 뱃머리가 뭍에 닿는지. 종전 26~420 배율의 판정을 유지하고 새 근접 구간은 420의 판정을 쓴다. */
  function bowPoint(x, y, h) {
    var L = shipPx() / navigationZoom(), a = Math.min(0.3, L * 0.42);
    return [x + Math.cos(h) * a, y + Math.sin(h) * a];
  }
  function bowClear(x, y, h) {
    var p = bowPoint(x, y, h);
    return sailWater(p[0], p[1], 0.2);
  }
  /** 뱃머리 앞의 뭍이 아주 얇은가 (자료 해상도에서 생긴 모래톱 같은 것) */
  function thinBar(lon, lat, h, dist) {
    var c = Math.cos(h), sn = Math.sin(h);
    for (var d = Math.max(dist, 0.01); d <= 0.1; d += 0.01) if (sailWater(lon + c * d, lat + sn * d, 0.2)) return true;
    return false;
  }
  /** 물 위에서는 이어진 깊은 물만 고른다. 옛 부두가 뭍에 걸쳤을 때만 가장 가까운 물로 다시 띄운다. */
  function deepWater(lon, lat, aground) {
    if (sailWater(lon, lat, 0.9)) return null;
    for (var r = 0.03; r <= 0.2001; r += 0.03) {
      for (var a = 0; a < 16; a++) {
        var h = a / 16 * Math.PI * 2, x = lon + Math.cos(h) * r, y = lat + Math.sin(h) * r;
        if (!sailWater(x, y, aground ? 0.2 : 0.9)) continue;
        if (aground || G.Nav.clear([lon, lat], [x, y])) return [G.Geo.wrapLon(x), y];
      }
    }
    return null;
  }
  function step(nx, ny, dist) {
    var s = S(), l = s.loc;
    var dLon = G.Geo.wrapLon(nx - l.lon), lat = U.clamp(ny, -80, 84);
    if (!underway(s) && (dLon || lat !== l.lat)) {
      s.voyage.underway = true;
      // 첫날 배급에서 배를 움직이기 전에 흘려보낸 시간을 뺀다.
      st.rationDelay = st.dayAcc;
    }
    l.lon = G.Geo.wrapLon(nx); l.lat = lat;
    s.stats.distance += dist;
    G.Disc.trackCirc(dLon);
    if (st.path && st.path.length) {
      // keep path longitudes near the ship (unwrapped path vs wrapped position)
      var wp = st.path[st.pathI] || st.path[st.path.length - 1];
      var off = Math.round((wp[0] - l.lon) / 360) * 360;
      if (off) st.path.forEach(function (p) { p[0] -= off; });
    }
  }

  // ================================================================ daily processing
  /** 다음 장면들로 미루는 가벼운 일 (한 장면에 하나씩) — 날 넘김 장면을 가볍게 (성능 점검 7번) */
  function later(fn) { if (!st) return; (st.later || (st.later = [])).push(fn); }
  function runLater() {
    if (!st || !st.later || !st.later.length) return;
    var fn = st.later.shift(); try { fn(); } catch (e) { console.error(e); }
  }
  function underway(s) { return !s.voyage || s.voyage.underway !== false; }   // 옛 일지는 항해 중으로 이어 간다.
  function advanceSeaClock(days, rations) {
    st.dayAcc += days;
    if (G.TownLight) S().cityHour = G.TownLight.wrap(st.lightStart + st.dayAcc * 24);
    if (st.dayAcc < 1 || rations != null) return rations;
    st.dayAcc -= 1;   // 이 장면의 남은 걸음을 마저 간 뒤 하루를 처리한다.
    if (!underway(S())) return 0;
    var share = 1 - (st.rationDelay || 0);
    st.rationDelay = 0;
    return share;
  }
  async function runDay(rationShare) {
    var s = S(), f = s.fleet, l = s.loc, here = st;
    // 그날의 사건(이야기 해전 등)으로 바다를 떠났다 — 남은 발견·사건을 해전·도시 화면 위에서 이어 가지 않는다 (2026-12-17 플레이어 제보)
    function left() { return st !== here || !here.alive || G.Game.scene !== SEA || S() !== s; }
    if (rationShare == null) rationShare = underway(s) ? 1 : 0;
    st.busy++;
    try {
      var msgs = G.Game.newDay();
      if (G.Strand && G.Strand.list().length) msgs = msgs.concat(await G.Strand.atSea(l.lon, l.lat));   // 남겨 둔 배 곁에 왔으면 되찾는다 (js/systems/strandfleet.js)
      f.daysOut = (f.daysOut || 0) + 1;
      st.dayCount++;
      // wind of the day
      st.wind = R.wind(l.lon, l.lat, s.date, st.dayCount);
      if (st.calm > 0) st.calm--;
      var crew0 = f.crew;
      var fed = f.food > 0 && f.water > 0;
      if (rationShare > 0) {
        var use = R.dailyUse() * rationShare;
        // 식량·물이 모자라면 싣고 가는 교역품(곡식·어육·고기 / 맥주·포도주)을 먹고 마신다
        if (f.food < use) { var ef = R.eatCargo('food', use - f.food); if (ef) { f.food += ef; if (!st.ateCargo) { st.ateCargo = true; msgs.push({ icon: 'bread', text: '식량이 떨어져 싣고 가던 교역품을 먹기 시작했다.' }); } } }
        if (f.water < use) { var ew = R.eatCargo('water', use - f.water); if (ew) { f.water += ew; if (!st.drankCargo) { st.drankCargo = true; msgs.push({ icon: 'drop', text: '물이 떨어져 싣고 가던 맥주·포도주를 마시기 시작했다.' }); } } }
        var shortFood = f.food + 1e-6 < use, shortWater = f.water + 1e-6 < use;
        fed = !shortFood && !shortWater;
        f.food = Math.max(0, f.food - use); f.water = Math.max(0, f.water - use);
        if (!fed) {
          var SV = (G.BALANCE && G.BALANCE.starve) || [0.03, 0.07];
          var dx = f.crew * U.rf(SV[0], SV[1]), dead = Math.floor(dx) + (U.chance(dx % 1) ? 1 : 0);   // 작은 배라고 날마다 꼭 한 명씩 쓰러지지는 않는다 (괴혈병과 같은 셈)
          f.crew = Math.max(0, f.crew - dead); f.fatigue = Math.min(100, f.fatigue + 4); f.discipline = Math.max(0, f.discipline - 4);
          if (f.crew <= 0) st.deathCause = 'starvation';
          if (dead) msgs.push({ icon: 'skull', text: (shortFood ? '식량' : '물') + '이 떨어져 선원 ' + dead + '명이 쓰러졌다!' });
          else if (U.chance(0.34)) msgs.push({ icon: 'skull', text: (shortFood ? '식량' : '물') + '이 떨어졌다. 선원들이 쓰러지기 직전이다!' });
        }
      }
      // fatigue & discipline
      var BAL = G.BALANCE || {};
      var fb = 1.1 - R.skill('nav') * 0.22 + (st.storm > 0 ? 3 : 0) + (f.crew < R.crewMin() ? 0.8 : 0);
      if (BAL.spareWatch && f.crew >= Math.ceil(R.crewMin() * BAL.spareWatch)) fb -= BAL.spareRest || 0;   // 교대할 선원이 넉넉하다
      if (st.path || st.dirCrs != null || (st.manual && st.thr > 0.1)) { var row = st.manual ? (R.fleetMotion(l.heading, curWind()), R.fleetInfo && R.fleetInfo.row) : (R.fleetMotion(st.crs != null ? st.crs : l.heading, curWind()), R.rowing); if (row) { fb += 0.9; if (!st.rowWarned) { st.rowWarned = true; msgs.push({ icon: 'people', text: '돛이 바람을 못 받아 선원들이 노를 젓는다. 노를 오래 저으면 지친다.' }); } } else st.rowWarned = false; }
      var CC = BAL.crewCare || {};
      if (fed) fb -= R.skillRead('cook') * (CC.cookFatigue || 0.12);       // 요리: 따뜻한 끼니가 고단함을 덜어 준다
      if (fed) fb -= R.inventionBonus('leo_spit', 'fatigue');
      var CBN = G.Cabins;                                          // 기함의 선실 (사람을 배치한 방만 힘을 낸다)
      if (CBN) fb -= (fed ? CBN.fx('galley', 'galley') + CBN.fx('mess', 'mess') : 0) + CBN.fx('helm', 'helm') + CBN.fx('musicroom', 'musicroom');   // 음악실: 날마다 가락을 들려준다
      var ENS = CBN && CBN.ensembleFx ? CBN.ensembleFx() : null;   // 맞닿은 음악실의 앙상블 (듀엣·트리오·콰트로·밴드·그룹) — 음악·웅변 단계만큼 피로와 규율을 돌본다
      if (ENS) fb -= ENS.fat;
      // 요리실의 차림: 요리사 고장의 음식으로 피로를 덜고 규율을 돋운다 (식당이 있으면 더) — 차림이 바뀌면 알린다
      var GM = fed && f.food > 0 && CBN && CBN.galleyMeal ? CBN.galleyMeal() : null;
      if (GM) {
        fb -= GM.fat;
        if (st.galleyDish !== GM.dish.id) { st.galleyDish = GM.dish.id; if (CBN.galleyUse) CBN.galleyUse(GM);   // 풍미에 쓴 향신료·식자재 1통씩
          msgs.push({ icon: 'bread', text: '요리실의 ' + GM.name + U.jx(GM.name, '이/가') + ' ' + GM.zoneName + ' 음식 「' + GM.dish.name + '」' + U.jx(GM.dish.name, '을/를') + ' 차렸다' + (GM.flavorText ? ' — 싣고 가던 ' + GM.flavorText + U.jx(GM.flavorText, '으로/로') + ' 풍미를 더했다' : '') + (GM.home ? ' — 고향의 맛에 선원들이 들떴다' : '') + (GM.mess ? ' (식당에서 둘러앉아 먹는다)' : '') + '.' }); }
      }
      if (G.Rain) fb += G.Rain.fatigue(st.storm > 0);              // 비: 기온대·소나기/폭우·비 대책에 따라 (js/systems/searain.js)
      f.fatigue = U.clamp(f.fatigue + fb, 0, 100);
      var morale = R.fleetBonus('morale');
      var discLoss = (f.fatigue > 60 ? 0.9 : 0.25) * (G.SkillCombos ? G.SkillCombos.factor('disciplineLoss') : 1);
      f.discipline = U.clamp(f.discipline - discLoss + R.skill('ops') * 0.18 + R.skill('theo') * 0.08 + R.skillRead('music') * (CC.musicDiscipline || 0.15) + morale * 2
        + (CBN ? CBN.fx('chapel', 'chapel') + CBN.fx('rec', 'rec') + CBN.fx('deck', 'deck') + (fed ? CBN.fx('mess', 'messD') : 0) : 0) + (GM ? GM.disc : 0) + (ENS ? ENS.disc : 0) + (G.Rain ? G.Rain.discipline() : 0), 0, 100);
      if (G.FigFx) G.FigFx.daily(msgs);   // 선수상: 아무는 등딱지·저주·세상 끝의 속삭임 (js/systems/figfx.js)
      // scurvy
      // 괴혈병: 의술·과학이 있으면 늦게, 느리게 번진다 (G.BALANCE.scurvy*)
      var med = R.medSkill(), sci = R.skill('sci'), onset = scurvyOnset();
      // 발병·사망 판정보다 먼저 예방한다. 옛 저장에서 이미 앓고 있어도 바로 배급한다.
      if (s.flags.limeActive > 0) s.flags.limeActive--;
      if (!(s.flags.limeActive > 0)) {
        delete s.flags.limeActive;
        if ((f.daysOut > onset || f.scurvy > 0) && R.useCharge('lime')) {
          s.flags.limeActive = BAL.limeDays;
          msgs.push({ icon: 'drop', text: '라임 절임을 선원들에게 나누어 주었다. 괴혈병을 ' + BAL.limeDays + '일 동안 예방한다.' });
        }
      }
      if (s.flags.limeActive > 0) { f.scurvy = 0; st.scurvyWarned = false; }
      if (f.daysOut > onset && !s.flags.limeActive) {
        f.scurvy = (f.scurvy || 0) + U.clamp((0.8 + (f.daysOut - onset) * (BAL.scurvyGrow || 0.04)) * Math.max(0.35, 1 - med * 0.18 - sci * 0.08) * Math.max(0.4, 1 - (CBN ? CBN.fx('sick', 'sick') : 0)), 0.05, 4);
        if (f.scurvy > 18 && U.chance(0.5)) {
          var sx = f.crew * (BAL.scurvyDeath || 0.012) * f.scurvy / 18, sd = Math.floor(sx) + (U.chance(sx % 1) ? 1 : 0);   // 작은 배라고 매번 한 명씩 쓰러지지는 않는다
          if (G.FigFx) sd = G.FigFx.crewLoss(sd);
          f.crew = Math.max(0, f.crew - sd);
          if (f.crew <= 0 && !st.deathCause) st.deathCause = 'sea_illness';
          if (!st.scurvyWarned) { msgs.push({ icon: 'skull', text: '괴혈병이 번지고 있다! 선원이 하나둘 쓰러진다...' }); st.scurvyWarned = true; }
        }
      }
      if (G.Hell && f.crew < crew0) G.Hell.crewDied(crew0 - f.crew, 'crew');
      // rats
      var ratL = BAL.ratLoss || [0.1, 0.25];
      if (rationShare > 0 && f.food > 10 && U.chance(BAL.rat != null ? BAL.rat : 0.015)) {
        var guard = R.ratGuard();
        if (guard) {
          if (!st.ratGuardWarned) { st.ratGuardWarned = true; msgs.push({ icon: 'sack', text: R.itemName(guard) + U.jx(R.itemName(guard), '이/가') + ' 쥐를 잡아 식량을 지켰다.' }); }
        } else { var lost = Math.round(f.food * U.rf(ratL[0], ratL[1])); f.food -= lost; st.warnedFor = null; msgs.push({ icon: 'sack', text: '쥐가 식량 ' + lost + '통을 먹어 치웠다! (배 고양이가 있으면 막을 수 있다)' }); }
      }
      // cargo spoilage
      for (var gid in f.cargo) {
        var g = G.GOOD[gid], cg = f.cargo[gid];
        if (!G.Cargo && g.life && s.day - cg.d > g.life) {   // 상함은 G.Cargo.daily (world.js)
         var sp = Math.max(1, Math.ceil(cg.q * 0.08)); cg.q -= sp; if (cg.q <= 0) delete f.cargo[gid]; if (U.chance(0.2)) msgs.push({ icon: 'sack', text: U.j(g.name, '이/가') + ' 상하기 시작했다.' }); }
      }
      // repairs at sea
      // 바다 위 수리: 배마다 그 배 선장(기함은 제독·부관)의 조선기술
      //   선장이 없거나 조선기술이 없는(낮은) 배도 함대에서 가장 솜씨 좋은 목수(R.skill — 제독·부관·작업실 동료)가 고친다:
      //   그 솜씨 × BAL.seaRepairShare. 예전에는 선장 솜씨만 봐서 선장 없는 호위선은 자재가 있어도 그대로였다 (사용자 피드백 2026-10-25)
      //   자재(f.mat)가 있어야 고친다 — 내구 1마다 자재 BAL.matPerHp통. 자재가 떨어지면 한 번 알린다
      var mph = BAL.matPerHp != null ? BAL.matPerHp : 0.4, wanted = false;
      var fleetK = R.skill('ship') * (BAL.seaRepairShare != null ? BAL.seaRepairShare : 1);
      f.ships.forEach(function (sh) {
        var k = Math.max(R.shipSkill(sh, 'ship'), fleetK); if (!k || sh.hp >= sh.maxHp) return;
        wanted = true;
        var repairK = G.SkillCombos ? G.SkillCombos.factor('repairPower') : 1;
        var fix = Math.min(0.25 * k * repairK, sh.maxHp - sh.hp, (f.mat || 0) / mph);
        if (fix <= 0) return;
        sh.hp += fix; f.mat = Math.max(0, (f.mat || 0) - fix * mph);
      });
      // 선박 수리실: 함대의 모든 배를 따로 더 고친다.
      var roomRepair = CBN ? CBN.fx('repair', 'repair') : 0;
      if (roomRepair > 0) f.ships.forEach(function (sh) {
        if (sh.hp >= sh.maxHp) return;
        wanted = true;
        var fix = Math.min(roomRepair, sh.maxHp - sh.hp, (f.mat || 0) / mph);
        if (fix <= 0) return;
        sh.hp += fix;
        f.mat = Math.max(0, (f.mat || 0) - fix * mph);
      });
      // 사육실: 닭·염소가 달걀과 젖을 낸다
      if (CBN) f.food += CBN.fx('pen', 'pen');
      if (wanted && (f.mat || 0) < 0.05 && !st.noMatWarned) { st.noMatWarned = true; msgs.push({ icon: 'sack', text: '자재가 떨어져 바다 위에서 배를 고칠 수 없다. 항구에서 자재를 실어야 한다.' }); }
      if ((f.mat || 0) >= 1) st.noMatWarned = false;
      // 연안선은 먼 바다의 큰 파도에 상한다
      var off = G.Ships.offshore(l.lon, l.lat);
      if (off > G.Ships.OPEN) f.ships.forEach(function (sh) {
        if (!G.Ships.has(sh, 'coast') || G.Ships.has(sh, 'sturdy') || !U.chance(0.14)) return;
        sh.hp = Math.max(1, sh.hp - sh.maxHp * U.rf(0.03, 0.06));
        msgs.push({ icon: 'wind', text: '먼 바다의 큰 파도에 ' + sh.name + '호가 삐걱거린다. (' + G.SHIP[sh.type].name + U.jx(G.SHIP[sh.type].name, '은/는') + ' 연안선이다)' });
      });
      // chart & ports
      G.State.revealChart(l.lon, l.lat, chartR());
      discoverPorts();
      if (st.stormGuard > 0) st.stormGuard--;
      if (st.stormRisk > 0) st.stormRisk--;
      if (st.slowDays > 0) st.slowDays--;
      // 계절풍 바다에 들어섰다: 지금 부는 바람을 알려 준다 (바다·계절풍마다 한 번)
      if (G.Monsoon) {
        var mz = G.Monsoon.at(l.lon, l.lat);
        if (mz) { var mk = mz.id + ':' + G.Monsoon.phase(mz); if (st.monsoonIn !== mk) { st.monsoonIn = mk; var mnx = G.Monsoon.next(mz); msgs.push({ icon: 'wind', text: mz.name + '의 ' + G.Monsoon.NAME[G.Monsoon.phase(mz)] + ' 속에 들어섰다 (' + mnx.date.m + '월 ' + mnx.date.d + '일 무렵 바뀜). ' + mz.tip[G.Monsoon.phase(mz)] + '.' }); } }
        else st.monsoonIn = null;
      }
      // special flags
      if (l.lat < -33.5 && l.lon > 17 && l.lon < 40) s.flags.viaCape = true;
      if (l.lat > 10 && l.lat < 30 && l.lon > -20 && l.lon < 0) {} // African Atlantic coast: nothing
      // weather
      weatherDay(msgs);
      if (G.Rain && G.Rain.daily(msgs, { storm: st.storm > 0 || st.stormPending }) && !S().rain.asked) st.rainAsk = true;   // 처음 비가 오면 부관이 대책을 묻는다
      if (st.stormDays > 0) { st.stormDays--; if (st.stormDays === 0) st.storm = 0; }
      // npcs
      st.npcs.forEach(function (n) { if (n.cooldown) n.cooldown--; });
      if (!f.crew) { try { await crewLost(); } finally { st.busy = Math.max(0, st.busy - 1); } return; }
      later(function () { spawnNpcs(); spawnPiratePatrol(); });   // 날이 바뀌는 장면이 무거워 다음 장면으로 나눈다 (성능 점검 7번 — 일을 여러 장면에 나눠 하기)
      // show notices
      var news = msgs.filter(function (m) { return m.history; });
      msgs.filter(function (m) { return !m.history; }).forEach(function (m) { UI.toast(m.text, m.icon); });
      refreshHud();
      if (news.length) { if (G.SeaNews) G.SeaNews.show(news); else await G.Scenes.city.news(news); }   // 항해를 멈추지 않고 새 기록 배지에 모은다.
      if (G.Quest && G.Quest.showNotes) await G.Quest.showNotes();   // 기한을 넘긴·거둬들인 조합 의뢰 (js/systems/quest.js)
      var arslanDay = G.Arslan && G.Arslan.seaPending();
      var holdStories = arslanDay || (G.Arslan && G.Arslan.inChapter());
      var uninvitedDaySt=st;
      if (!holdStories && G.UninvitedApostles && await G.UninvitedApostles.onSeaDay()) { uninvitedDaySt.busy=Math.max(0,uninvitedDaySt.busy-1); return; }
      if (G.Cabins && s.leaving && s.leaving.length) await G.Cabins.farewell();   // 충성이 바닥난 부하가 내리겠다고 나선다
      if (G.Studio && G.Studio.pending()) await G.Studio.present();   // 화실·조각실에서 완성한 명작을 바친다
      if (!holdStories && G.Rel && G.Rel.pending()) await G.Rel.present();       // 궁정의 소식·교황의 사절·큰 해전 (js/systems/relations.js)
      if (arslanDay) await G.Arslan.atSea();   // 「돌아오는 배의 값」: 바다에서 일어나는 사건 (js/systems/arslan.js)
      if (!holdStories) {
        if (G.Leo && G.Leo.pending()) await G.Leo.present();       // 레오나르도의 발명품
        if (G.Tudor && G.Tudor.pending()) await G.Tudor.check();   // 엘리자베스의 피신·무적함대
        if (G.Barb && G.Barb.pending()) await G.Barb.check();      // 툴롱의 겨울 (하이레딘 파샤)
        if (G.Kongo && G.Kongo.seaPending()) await G.Kongo.atSea();   // 콩고 강 어귀: 디오구 캉과 돌기둥 (js/systems/kongo.js)
        if (G.Huguenot && G.Huguenot.seaAfterPending()) await G.Huguenot.afterSeaAll();   // 라로셸 봉쇄를 뚫고 돌아온 날 (js/systems/huguenot.js)
        else if (G.Huguenot && G.Huguenot.seaPending()) await G.Huguenot.atSea();   // 위그노 내전 — 라로셸 앞바다에서 총사 넷과 어느 편에 설지
        if (G.Calvin && G.Calvin.seaPending()) await G.Calvin.atSea();   // 칼뱅의 제네바 사람들 — 구아나바라 만, 빌가뇽의 「남극 프랑스」 (js/systems/calvin.js)
        if (G.Jamestown && G.Jamestown.seaPending()) await G.Jamestown.atSea();   // 제임스타운 이주 — 버뮤다에 난파한 시 벤처호 (js/systems/jamestown.js)
        if (G.Sky && G.Sky.seaPending()) await G.Sky.atSea();   // 나침반의 비켜 감을 잰다(케플러) · 망원경으로 목성의 달(갈릴레이) (js/systems/skylore.js)
        if (G.Glory && G.Glory.seaPending()) await G.Glory.atSea();   // 영국 해협: 개신교의 바람 (js/systems/glory.js)
        if (G.OttoEu && G.OttoEu.seaPending()) await G.OttoEu.atSea();   // 프레베자 앞바다: 바르바로사와 신성 동맹 (js/systems/ottomaneurope.js)
        if (G.SongStory && G.SongStory.seaPending()) await G.SongStory.atSea();
        if (G.JHook && G.JHook.seaPending()) await G.JHook.atSea();
        if (G.GoldSea && G.GoldSea.seaPending()) await G.GoldSea.atSea();   // 「황금의 바다」: 바다에서 일어나는 사건 (js/systems/gold.js)   // 「해적여제」: 바다에서 일어나는 사건 (js/systems/jhook.js)   // 「바닷길 노래」: 바다에서 일어나는 사건 (js/systems/song.js)
        if (G.WangMerch && G.WangMerch.seaPending()) await G.WangMerch.atSea();   // 중국 근해: 마대인과 딸 지나의 금봉호 (js/systems/wangmerchant.js)
        if (G.ColonyCo && G.ColonyCo.seaPending()) await G.ColonyCo.atSea();   // 트랑케바르·퐁디셰리·토바고·다리엔 앞바다 (js/systems/colonyco.js)
        if (G.Mayflower && G.Mayflower.seaPending()) await G.Mayflower.atSea();   // 메이플라워호와 함께 건너는 대서양 — 갈라진 들보·존 하울랜드·바다에서 태어난 아이 (js/systems/mayflower.js)
        if (G.Maryland && G.Maryland.seaPending()) await G.Maryland.atSea();   // 아크호와 함께 건너는 대서양 — 두 개의 불빛(도브호)·성탄의 포도주·바베이도스 (js/systems/maryland.js)
        if (G.Penn && G.Penn.seaPending()) await G.Penn.atSea();   // 웰컴호와 함께 건너는 대서양 — 천연두 (js/systems/penn.js)
        if (G.Rovers && G.Rovers.seaPending()) await G.Rovers.atSea();   // 스페르베르·하멜 · 해적(오말리·보니와 리드·검은 수염) (js/systems/rovers.js)
        if (G.SEAsia && G.SEAsia.seaPending()) await G.SEAsia.atSea();   // 세부의 레가스피 · 마닐라 만 (js/systems/seasia16.js)
        if (G.Magellan && G.Magellan.seaPending()) await G.Magellan.atSea();   // 마가야네스의 함대를 바다에서 만나면 — 대서양·산훌리안·해협·큰 바다·세부 (js/systems/magellan.js)
        if (G.DrakeCirc && G.DrakeCirc.seaPending()) await G.DrakeCirc.atSea();   // 드레이크의 함대를 바다에서 만나면 — 카보베르데·산훌리안·해협·칼라오·노바 알비온·산호초 (js/systems/drakecirc.js)
        if (G.ColonVoy && G.ColonVoy.seaPending()) await G.ColonVoy.atSea();   // 콜론의 함대를 바다에서 만나면 — 과들루프·라 나비다드·쿠바·파리아·과나하·벨렌·자메이카 (js/systems/colonvoy.js)
        if (G.ZhengHe && G.ZhengHe.seaPending()) await G.ZhengHe.atSea();   // 정화의 유령 보선 — 캘리컷 · 실론 · 말라카 · 황해 (js/systems/zhenghe.js)
        if (G.PiriMap && G.PiriMap.seaPending()) await G.PiriMap.atSea();   // 피리 레이스의 해도 — 산 브랜던의 섬 · 아브롤류스 암초 (js/systems/pirimap.js)
        if (G.Nights && G.Nights.seaPending()) await G.Nights.atSea();   // 신드바드 — 고래 섬 · 로크의 알 (js/systems/nights.js)
        if (G.XiYou && G.XiYou.seaPending()) await G.XiYou.atSea();   // 서유기 — 화과산 수렴동 · 말라카 해협의 왜구 (js/systems/xiyou.js)
      }
      if (left()) { here.busy = Math.max(0, here.busy - 1); return; }
      if (G.Disaster) await UI.autoRun(function () { return G.Disaster.sea(); });   // 해일이 함대를 덮쳤다 (js/systems/disaster.js)
      // 망루: 수평선 너머를 살핀다
      var sensed = G.Explore.sense('sea', l.lon, l.lat);
      if (sensed.length) await G.Explore.report(sensed, l.lon, l.lat, 'sea');
      // 이정표: 새 바다, 적도, 회귀선, 극권
      await G.Explore.milestones(l.lon, l.lat, st.prevLat);
      st.prevLat = l.lat;
      // 보급 경고 (목적지까지 모자라면 한 번 알린다)
      trackProgress();
      supplyWarn();
      later(prefetchAhead);
      // discoveries at sea
      var ds = left() ? [] : G.Disc.checkSea(l.lon, l.lat);
      for (var i = 0; i < ds.length && !left(); i++) {
        if (!ds[i]) continue;
        await UI.say(seaLine(ds[i]), G.Scenes.mateSpeaker(R.skill('survey') ? 'surveyor' : 'first'));
        if (left()) break;
        await G.Disc.find(ds[i], 'sea');
      }
      if (left()) { here.busy = Math.max(0, here.busy - 1); return; }
      if (ds.length && G.Pace) G.Pace.mark();   // 발견도 큰 사건 — 뒤의 우연한 사건을 늦춘다
      var lefts = G.Disc.leftHere('sea', l.lon, l.lat);
      for (var li = 0; li < lefts.length; li++) await G.Disc.pickupLeft(lefts[li]);
      if (!G.Disc.foundByMe('circum') && s.circ && s.circ.done && !s.circ.told) {
        s.circ.told = true;
        UI.toast(G.Disc.hasFieldClue(G.DISC.circum) ? '지구를 한 바퀴 돌았다! 모항에 돌아가면 세계일주가 완성된다.' :
          '지구를 한 바퀴 돌았다! 세계일주 단서를 얻고 모항에서 항로를 확인하자.', 'globe', 5000);
      }
      // 선원들의 휴식 사건은 위기 판정 전에 처리한다. 이미 회복했다면 피로 위기를 일으키지 않는다.
      if (G.CrewPets) { await G.CrewPets.daily(); await G.CrewPets.interactionDaily(); }
      // crises
      await crises(msgs);
      if (st.dayCount % 3 === 0) later(drawMini);
    } catch (e) { console.error(e); }
    st.busy = Math.max(0, st.busy - 1);
  }
  SEA.runDay = runDay;
  /** 멈춘 배에서 망루와 갑판 인원을 풀어 주변을 꼼꼼히 살핀다. 다른 배와 세계 시간은 그대로 흐른다. */
  async function searchSea() {
    if (!st || !st.alive || st.busy || UI.busy()) return false;
    if (!st.paused || st.stopping || shipSpeed() >= FXS().stopSpeed) {
      UI.toast('배를 완전히 세운 뒤 주변을 탐색할 수 있습니다.', 'anchor', 3200);
      return false;
    }
    var s = S(), l = s.loc, K = (G.BALANCE && G.BALANCE.seaSearch) || { days: 1, senseBoost: 1.8, chartBonus: 1.2 };
    var found0 = s.stats.found, marks0 = Object.keys(s.marks || {}).length, days = Math.max(1, K.days || 1);
    for (var d = 0; d < days && st.alive && G.Game.scene === SEA; d++) await runDay();
    if (!st.alive || G.Game.scene !== SEA) return true;
    // 하루를 다 보낸 뒤의 망루 보고·발견 연출 동안에도 바다를 붙잡아 둔다 — 발견 그림이 도는 동안(대화창이 뜨기 전)에는 UI.busy()가 거짓이라
    // 그 틈에 해적이 덮쳐 발견 그림과 대화가 해전 화면 위에 남았다 (2026-12-17 플레이어 제보)
    var here = st; here.busy++;
    try {
      G.State.revealChart(l.lon, l.lat, chartR() + (K.chartBonus || 0));
      var sensed = G.Explore.sense('sea', l.lon, l.lat, K.senseBoost || 1.8);
      if (sensed.length) await G.Explore.report(sensed, l.lon, l.lat, 'sea');
      var ds = G.Disc.checkSea(l.lon, l.lat, { search: true });   // 배를 세우고 살피면 단서 없는 것도 더 잘 찾는다
      for (var i = 0; i < ds.length && here.alive && G.Game.scene === SEA; i++) {
        await UI.say(seaLine(ds[i]), G.Scenes.mateSpeaker(R.skill('survey') ? 'surveyor' : 'first'));
        await G.Disc.find(ds[i], 'sea');
      }
    } finally { here.busy = Math.max(0, here.busy - 1); }
    if (st !== here || !here.alive || G.Game.scene !== SEA) return true;
    if (s.stats.found === found0 && Object.keys(s.marks || {}).length === marks0) UI.toast('하루 동안 바다와 수평선을 살폈지만 새로운 것은 찾지 못했습니다.', 'compass', 4200);
    else UI.toast('배를 세우고 주변 탐색을 마쳤습니다.', 'compass', 3200);
    refreshHud(); refreshButtons();
    return true;
  }
  SEA.search = searchSea;
  /** 괴혈병이 번지기 시작하는 날 (출항 뒤): 의술·과학이 늦춘다 */
  function scurvyOnset() { var B = G.BALANCE || {}; return ((B.scurvyOnset || 40) + R.medSkill() * (B.scurvyMed || 0) + R.skill('sci') * (B.scurvySci || 0)) * (G.Hell ? G.Hell.k('scurvy') : 1); }
  SEA.scurvyOnset = scurvyOnset;
  /** 식량이 갑자기 줄거나 선원이 늘었을 때 보급 경고를 다시 할 수 있게 한다 */
  SEA.rearmSupplyWarn = function () { if (st) st.warnedFor = null; };
  SEA.etaDays = function () { return etaDays(); };
  function seaLine(d) {
    if (d.cat === 'geo') return '제독! 저것을 보십시오. 우리가 찾던 곳이 틀림없습니다!';
    if (G.Disc.isPlant && G.Disc.isPlant(d)) return '제독, 저 해안에 처음 보는 ' + G.Disc.plantWord(d) + U.jx(G.Disc.plantWord(d), '이/가') + ' 보입니다! 상륙해서 살펴보시지요.';   // 식물 (2026-10-29)
    if (d.cat === 'creature') return '제독, 뱃전에 이상한 것이 있습니다! 저런 생물은 처음 봅니다!';
    return '제독! 저기 무언가 보입니다!';
  }
  function discoverPorts() {
    var s = S(), l = s.loc, r = R.surveyRange() + 0.4;
    G.CITY_DATA.forEach(function (c) {
      if (!c.port || s.known.indexOf(c.id) >= 0 || !R.cityExists(c)) return;
      if (G.Geo.dist(l.lon, l.lat, c.lon, c.lat) < r) {
        s.known.push(c.id);
        G.State.log('새로운 항구 ' + c.name + U.j(c.name, '을/를').slice(c.name.length) + ' 발견했다.');
        UI.toast('새로운 항구 「' + c.name + '」' + U.jx(c.name, '을/를') + ' 발견했다!', 'anchor', 4000);
        G.Fame.add('ex', 3 + (G.REGION_DIST[0][c.region] || 0) * 3);
      }
    });
  }
  function stormChance(lon, lat, m) {
    var p = 0.012;
    if (lat > 45 && (m >= 10 || m <= 3)) p = 0.05;                                // North Atlantic winter
    if (lat < -32 && lon > 5 && lon < 45) p = 0.06;                               // Cape of Storms
    if (lat < -45) p = 0.07;                                                      // Roaring forties
    if (lon > -90 && lon < -55 && lat > 10 && lat < 30 && m >= 8 && m <= 10) p = 0.06; // hurricanes
    if (lon > 110 && lon < 145 && lat > 10 && lat < 35 && m >= 7 && m <= 10) p = 0.06; // typhoons
    if (lon > 50 && lon < 95 && lat > 0 && lat < 25 && m >= 6 && m <= 8) p = 0.035;   // monsoon squalls
    return p * risk().storm;
  }
  /** 교회에서 빈 항해의 무사: 넉 달 동안 폭풍을 덜 만난다 (예전 저장의 blessed = 1은 이미 끝난 것으로 본다) */
  function blessed() { var s = S(); return !!s.flags.blessed && s.flags.blessed > s.day; }
  SEA.blessed = blessed;
  function weatherDay(msgs) {
    var s = S(), l = s.loc, f = s.fleet;
    if (st.stormDays > 0) return;
    var FFX = G.FigFx;   // 선수상: 하한(전설 「고요한 바다」는 더 낮게)·저주 (js/systems/figfx.js)
    var p = stormChance(l.lon, l.lat, s.date.m) * Math.max(FFX ? FFX.stormFloor() : ((G.BALANCE && G.BALANCE.stormFloor) || 0), (1 - R.fleetBonus('storm') * 3) * (blessed() ? 0.75 : 1)) * (s.settings.diff === 'easy' ? 0.6 : 1) * (st.stormRisk > 0 ? 2.6 : 1) * (FFX ? FFX.stormMul() : 1) * (G.Hell ? G.Hell.k('stormRate') : 1);
    if (U.chance(p) && (!G.Pace || G.Pace.ok('storm', { noGap: true }))) {
      st.stormPending = true; if (G.Pace) G.Pace.mark('storm');
    } else if (U.chance(0.012) && Math.abs(l.lat) < 12 && (!G.Pace || G.Pace.ok('calm', { noGap: true }))) { if (G.Pace) G.Pace.mark('calm', { quiet: true }); st.calm = U.ri(2, 5); msgs.push({ icon: 'wind', text: '바람이 멎었다. 무풍지대다...' }); if (G.EventFx) G.EventFx.flash('sun', 3.2); }
  }
  async function crises(msgs) {
    var s = S(), f = s.fleet;
    if (st.rainAsk && G.Rain) { st.rainAsk = false; try { await G.Rain.ask(true); } catch (e) { console.error(e); } }
    if (st.stormPending) {
      st.stormPending = false;
      st.storm = 1; st.stormDays = U.ri(1, 3);
      if (G.Audio) G.Audio.sfx('storm');
      var stormFx = G.EventFx ? G.EventFx.show('storm') : null;   // 폭풍 그림은 피해를 알리는 말까지 띄워 둔다
      await UI.autoRun(function () { return UI.say('제독! 폭풍입니다! 돛을 줄여라! 모두 밧줄을 붙잡아라!', G.Scenes.mateSpeaker('nav')); });   // 두 번째 폭풍부터는 5초 뒤 저절로 (UI.autoRun)
      // 폭풍 피해는 배마다 그 배 선장의 항해술로 줄인다 (기함의 항해술은 신호로 다른 배에도 절반만큼 미친다)
      var navF = R.skill('nav');
      var dmgOf = function (sh) { var nv = Math.max(R.shipSkill(sh, 'nav'), navF * 0.5); return U.clamp(1 - nv * 0.22 - Math.min((G.BALANCE && G.BALANCE.stormDmgCut) || 1, R.fleetBonus('storm') * 2), 0.2, 1) * (st.stormGuard > 0 ? 0.5 : 1); };
      var dmgK = dmgOf(f.ships[0]), hellK = G.Hell ? G.Hell.k('disaster') : 1;   // 헬: 자연재해 피해 ×3
      var lostCrew = 0, sunk = [];
      var offS = G.Ships.offshore(s.loc.lon, s.loc.lat), saved = [];
      var windGuard = 1 - R.inventionBonus('leo_anemometer', 'storm');
      f.ships.forEach(function (sh) {
        var stormK = G.SkillCombos ? G.SkillCombos.factor('stormDamage') : 1;
        var dm = sh.maxHp * U.rf(0.06, 0.24) * dmgOf(sh) * (1 - R.fleetBonus('hp')) * G.Ships.stormK(sh, offS) * stormK * hellK * windGuard;
        sh.hp -= dm;
        if (sh.hp <= 0 && G.Ships.unsinkable(sh)) { sh.hp = 1; saved.push(sh); }
        if (sh.hp <= 0) sunk.push(sh);
      });
      lostCrew = Math.round(f.crew * Math.min(0.5, U.rf(0, 0.06) * dmgK * hellK));
      if (G.FigFx) lostCrew = G.FigFx.crewLoss(lostCrew);   // 전설 「어머니의 품」
      lostCrew = G.Disaster.loseCrew(lostCrew, 0);
      if (f.crew <= 0 && !st.deathCause) st.deathCause = 'disaster';
      if (G.Hell && lostCrew > 0) G.Hell.crewDied(lostCrew, 'storm');   // 헬: 선원이 죽은 날 부하도
      f.fatigue = Math.min(100, f.fatigue + 12);
      var lostFood = Math.round(f.food * Math.min(0.6, U.rf(0, 0.1) * dmgK * hellK)); f.food -= lostFood; if (lostFood) st.warnedFor = null;
      sunk.forEach(function (sh) {
        if (f.ships.length <= 1) { sh.hp = 1; return; }
        f.ships.splice(f.ships.indexOf(sh), 1);
        G.State.log(sh.name + '호가 폭풍 속에 침몰했다.');
      });
      G.Scenes.city.B.harbor.trimCrew();
      var txt = '폭풍이 지나갔다... 배가 손상을 입었다.' + (lostCrew ? ' 선원 ' + lostCrew + '명이 바다에 휩쓸려 갔다.' : '') + (lostFood ? ' 식량 ' + lostFood + '통을 잃었다.' : '');
      if (saved.length) txt += '\n' + saved.map(function (x) { return x.name; }).join(', ') + '호는 ' + (G.Ships.has(saved[0], 'raft') ? '뗏목이라' : '칸막이 선창 덕에') + ' 가라앉지 않고 버텼다.';
      if (sunk.length) txt += '\n' + sunk.map(function (x) { return x.name; }).join(', ') + '호가 침몰했다!';
      await UI.autoRun(function () { return UI.say(txt, { autoKey: 'storm:after' }); });   // 피해 글은 그때마다 달라도 같은 말로 친다
      if (stormFx) stormFx.stop();
      refreshHud();
    }
    // mutiny — 지칠 대로 지치고 규율이 무너졌을 때만, 한 번 일어나면 한동안은 없다 (G.BALANCE.mutiny)
    var MU = (G.BALANCE && G.BALANCE.mutiny) || { discipline: 15, fatigue: 80, chance: 0.06, cooldown: 40 };
    if (G.Hell) MU = G.Hell.mutiny(MU);   // 헬: 더 쉽게 들고일어난다
    if (f.discipline < MU.discipline && f.fatigue > MU.fatigue && s.day >= (f.mutinyAt || 0) && U.chance(MU.chance)) {
      f.mutinyAt = s.day + (MU.cooldown || 40);
      await mutiny();
      refreshHud();
    }
    // 헬: 충성이 낮은 부하가 반란을 일으킨다 (js/systems/hell.js)
    var rebel = G.Hell && f.crew > 0 ? G.Hell.rebelToday() : null;
    if (rebel) { try { await G.Hell.mateMutiny(rebel); } catch (e) { console.error(e); } refreshHud(); }
    // 배에 탄 아내와의 한때 (js/systems/familyevent.js)
    if (G.FamEv && (!G.Pace || G.Pace.ok('family'))) { try { if (await G.FamEv.atSea()) { if (G.Pace) G.Pace.mark('family'); refreshHud(); } } catch (e) { console.error(e); } }
    // 배에 함께 탄 아이의 하루 — 나이·성별·성격마다 (js/systems/kidvoyage.js)
    // 여성 제독의 배에서 자라는 아이 — 밤울음·첫걸음·망대… (js/systems/seanest.js)
    if (G.SeaNest && (!G.Pace || G.Pace.ok('seanest'))) { try { if (await G.SeaNest.atSea()) { if (G.Pace) G.Pace.mark('seanest'); refreshHud(); } } catch (e) { console.error(e); } }
    if (G.KidVoy && (!G.Pace || G.Pace.ok('kidvoy'))) { try { if (await G.KidVoy.atSea()) { if (G.Pace) G.Pace.mark('kidvoy'); refreshHud(); } } catch (e) { console.error(e); } }
    // random sea events (나흘에 한 번 넘게는 일어나지 않는다)
    if (G.JourneyEv && (!G.Pace || G.Pace.ok()) && await UI.autoRun(function () { return G.JourneyEv.seaDay({ st: st, refresh: refreshHud }); })) { /* 하늘과 날씨의 드문 사건 — 별똥별·은하수·일식·용오름… (js/systems/journeyev.js) */ }
    else if (U.chance(0.07) && (!G.Pace || G.Pace.ok())) await UI.autoRun(function () { return G.Explore.seaEvent({ st: st, refresh: refreshHud }); });   // 두 번째부터는 5초 뒤 지난번처럼 (UI.autoRun)   // 앞 사건과 실제 시간 간격(G.Pace)
    // 부하들 사이의 썸: 때가 된 짝이 있으면 가끔 작은 사건 (js/systems/romance.js)
    if (G.Romance && (!G.Pace || G.Pace.ok('romance'))) { try { if (await G.Romance.seaDay() && G.Pace) G.Pace.mark('romance'); } catch (e) { console.error(e); } }
    // death of all crew / ships
    if (f.crew <= 0) { await crewLost(); return; }
    // player health
    if (s.player.hp <= 0) { await UI.say('제독이 병으로 쓰러졌다...', {}); await G.Family.retire(true, 'sea_illness'); }
  }
  async function crewLost() {
    var s = S();
    if (s.life && s.life.fleetLost) return;
    (s.life || (s.life = {})).fleetLost = true;
    G.State.log('마지막 선원까지 잃어 함대가 바다에서 사라졌다.');
    await UI.say('마지막 선원마저 쓰러졌다. 한때 이 배를 몰던 선원들은 항구로 돌아오지 못했다.', {});
    await G.Family.retire(true, st.deathCause);
  }
  /** 반란: 주동자와 교섭하거나, 일기토로 결판을 낸다 (부관에게 맡길 수도 있다) */
  async function mutiny() {
    var s = S(), f = s.fleet, sp = G.Scenes.mateSpeaker('first');
    var A = G.Art, zone = G.Ships.zone(s.loc.lon, s.loc.lat), sty = A && A.fleetStyle ? A.fleetStyle(zone, s.player.nation) : null;
    var spec = A.withImg(A.npcSpec('mutineer' + s.day, 'sailor', sty || 'ib'), G.Img.chain.npc('brawler'));
    var lead = { name: '반란 주동자', look: 'brawler', portrait: spec, str: U.ri(55, 80), atk: U.ri(5, 11), def: U.ri(1, 4), skill: U.ri(0, 1), mar: U.ri(50, 75), int: U.ri(25, 50), cha: U.ri(35, 60) };
    await UI.say('선원들이 갑판에 모여 웅성거린다... 덩치 큰 선원 하나가 앞으로 나선다. "이런 항해는 더는 못 하겠소! 배를 돌리시오!"', { name: lead.name, portrait: spec });
    var px = G.Games && G.Games.proxy ? G.Games.proxy() : null, pd = px && G.MATE[px.id];
    var opts = [{ label: '교섭한다', value: 'talk' }, { label: '주동자와 일기토로 결판을 낸다', value: 'duel' }];
    if (pd) opts.push({ label: '부관 ' + pd.name + '에게 일기토를 맡긴다', value: 'proxy' });
    var v = await UI.ask('선원들이 반란을 일으키려 한다! 어떻게 할까?', opts, sp);
    if (v === 'duel' || v === 'proxy') {
      if (v === 'proxy') await UI.say(U.pick(['제독께서 나서실 것까지 없습니다. 제가 저 녀석의 버릇을 고쳐 놓지요.', '저런 놈은 제게 맡기십시오.']), sp);
      var res = await G.Games.duel(lead, v === 'proxy' ? { mate: px, place: 'deck' } : { place: 'deck' });
      var ld = G.Games.lastDuel || {}, fm = ld.mate, fd = fm && G.MATE[fm.id];
      if (res === 'win') {
        f.discipline = Math.min(100, f.discipline + 35); f.fatigue = Math.max(0, f.fatigue - 10); G.Fame.add('bt', 2);
        if (fm) fm.loyal = Math.min(100, (fm.loyal || 70) + 6);
        await UI.say((fd ? fd.name + U.jx(fd.name, '이/가') + ' ' : '') + '주동자를 쓰러뜨렸다! 선원들이 고개를 숙이고 제자리로 돌아간다. (규율 +35, 피로 −10)', {});
      } else {
        var gone = Math.max(1, Math.round(f.crew * (res === 'flee' ? 0.12 : 0.2)));
        f.crew = Math.max(0, f.crew - gone); f.discipline = Math.min(100, f.discipline + 12);
        if (fm && res === 'lose') fm.hurt = s.day + 20;
        if (!fm && s.player.hp <= 0) { await G.Family.retire(true, 'mutiny'); return; }
        await UI.say((res === 'flee' ? '결판을 내지 못했다. ' : '주동자에게 지고 말았다! ') + '주동자와 선원 ' + gone + '명이 보트를 내려 떠났다. 남은 선원들은 일단 조용해졌다.', {});
        G.Scenes.city.B.harbor.trimCrew && G.Scenes.city.B.harbor.trimCrew();
      }
      return;
    }
    // 교섭: 돈을 나누어 주거나, 가까운 항구로 가겠다고 약속하거나, 말로 달랜다
    var pay = G.Hell ? G.Hell.cost(f.crew * 5) : f.crew * 5, port = nearestPortName();
    var feastCost = Math.ceil(R.dailyUse() * G.BALANCE.crewCare.feastFood);
    var t = await UI.ask('무엇을 내걸고 교섭할까?', [
      { label: '술과 돈을 나누어 준다 (금화 ' + U.num(pay) + '닢)', value: 'pay', dis: s.player.gold <= 0 },
      port ? { label: port + '에 들러 쉬게 해 주겠다고 약속한다', value: 'promise' } : null,
      { label: '말로 달랜다 (말솜씨·매력)', value: 'talk' }].filter(Boolean).concat(R.skillRead('cook') + R.skillRead('music') > 0 ? [{ label: '잔치를 열어 달랜다 (요리·음악 — 식량 ' + feastCost + '통)', value: 'feast', dis: f.food < feastCost || f.water < R.dailyUse() }] : []), sp);
    if (!t) return;
    if (t === 'feast') {
      if (f.food < feastCost || f.water < R.dailyUse()) return;
      var CF = (G.BALANCE && G.BALANCE.crewCare) || {}, ck = R.skillRead('cook'), mu = R.skillRead('music');
      f.food -= feastCost;
      var gain = (CF.feastBase || 12) + (CF.feastPer || 6) * (ck + mu);
      f.discipline = Math.min(100, f.discipline + gain); f.fatigue = Math.max(0, f.fatigue - (CF.feastFatigue || 10));
      await UI.say((ck ? '갑판에 큰 솥이 걸리고 고기와 향신료 냄새가 퍼진다. ' : '') + (mu ? '누군가 악기를 꺼내 들자 선원들이 하나둘 따라 부른다. ' : '') + '주동자도 결국 잔을 받아 들었다. (규율 +' + gain + ', 피로 −' + (CF.feastFatigue || 10) + ')', sp);
      return;
    }
    if (t === 'pay') {
      var paid = Math.min(s.player.gold, pay); s.player.gold -= paid;
      f.discipline = Math.min(100, f.discipline + Math.round(30 * paid / Math.max(1, pay))); f.fatigue = Math.max(0, f.fatigue - 5);
      UI.toast(paid < pay ? '가진 금화 ' + U.num(paid) + '닢을 모두 나누어 주었다. 불만이 다 가라앉지는 않았다.' : '선원들에게 금화 ' + U.num(pay) + '닢을 나누어 주었다. 갑판에 웃음이 돈다.', 'coin', 4200);
    } else if (t === 'promise' && port) {
      f.discipline = Math.min(100, f.discipline + 18);
      UI.toast('선원들이 약속을 믿고 물러났다. 오래 미루면 다시 들고일어날 것이다.', 'anchor', 4600);
      f.mutinyAt = s.day + 15;   // 약속은 오래가지 않는다
    } else {
      var mOk = U.chance(0.45 + R.skill('speech') * 0.15 + R.stat('cha') / 250); if (G.Growth) G.Growth.persuade(mOk, mOk ? '설득 경험 — 반란 주동자를 달랬다' : null);
      if (mOk) { f.discipline = Math.min(100, f.discipline + 25); UI.toast('주동자를 설득했다. 선원들이 제자리로 돌아간다.', 'people'); }
      else { f.discipline = Math.min(100, f.discipline + 6); f.fatigue = Math.max(0, f.fatigue - 5); UI.toast('설득에 실패했다. 불만이 남아 있다...', 'people'); }
    }
  }
  function nearestPortName() {
    var s = S(), l = s.loc, best = null, bd = 1e9;
    (G.CITY_DATA || []).forEach(function (c) { if (!c || !c.port || s.known.indexOf(c.id) < 0 || !R.cityExists(c) || G.Scenes.city.entryCheck(c)) return; var d = G.Geo.dist(l.lon, l.lat, c.lon, c.lat); if (d < bd) { bd = d; best = c; } });
    return best ? best.name : '';
  }
  // ================================================================ 구름길 (바람을 보여 주는 구름)
  /* 구름은 바람이 부는 쪽으로 흐르고, 바다마다 모양이 다르다 (조정값 G.FX.clouds):
     · 무역풍(위도 5~30°): 바람과 나란히 줄지어 선 작은 뭉게구름 — 「구름길」. 바람이 가장 고르다
     · 편서풍(30~60°): 바람 쪽으로 길게 늘어진 층구름 띠 · 극지(60° 위): 넓고 엷게 늘어진 구름
     · 계절풍 바다: 계절풍 쪽으로 늘어진 큰 구름 띠(남서 계절풍은 비구름이 솟는다) · 지중해: 흩어진 작은 구름
     · 적도 무풍대(5° 안)·무풍: 제자리에서 솟은 쌘구름 — 흐름이 없다(바람이 고르지 않다)
     구름이 흘러가는 쪽으로 뱃머리를 두면 순풍을 탄다: 바람이 고른 바다일수록 조금 더 빨라진다 (cloudTail) */
  function CLX() { return (G.FX && G.FX.clouds) || {}; }
  var CLOUD_REGIME = {
    trades:     { name: '무역풍 구름길', form: [1.9, 0.75, 1.5, 0], steady: 1 },
    westerlies: { name: '편서풍 구름띠', form: [2.8, 0, 0.9, 0], steady: 0.7 },
    polar:      { name: '극지의 엷은 구름', form: [3.2, 0, 0.75, 0], steady: 0.5 },
    monsoon:    { name: '계절풍 구름띠', form: [2.2, 0.45, 1.1, 0.3], steady: 1 },
    med:        { name: '흩어진 구름', form: [1.3, 0.15, 1.35, 0], steady: 0.4 },
    doldrums:   { name: '솟은 쌘구름', form: [1, 0, 0.85, 1], steady: 0 },
    calm:       { name: '머문 구름', form: [1, 0, 1, 0.6], steady: 0 }
  };
  function cloudRegimeId(lon, lat) {
    if (st && st.calm > 0) return 'calm';
    if (G.Monsoon && G.Monsoon.at(lon, lat)) return 'monsoon';
    if (lon > -6 && lon < 36 && lat > 30 && lat < 46) return 'med';
    var a = Math.abs(lat);
    return a < 5 ? 'doldrums' : a < 30 ? 'trades' : a < 60 ? 'westerlies' : 'polar';
  }
  function cloudRegime(lon, lat) { var id = cloudRegimeId(lon, lat), r = CLOUD_REGIME[id], o = (CLX().regimes || {})[id] || {}; return { id: id, name: o.name || r.name, form: o.form || r.form, steady: o.steady != null ? o.steady : r.steady }; }
  SEA.cloudRegime = cloudRegime;
  /** 매 장면: 구름 모양을 그 바다 쪽으로 천천히 바꾸고, 구름 무늬를 카메라 이동·바람만큼 옮긴다 */
  function cloudStep(dt) {
    var l = S().loc, c = st.cl || (st.cl = { k: [0, 0], dir: st.windVis ? st.windVis.dir : 0, form: null, cam: null });
    var rg = cloudRegime(l.lon, l.lat), X = CLX();
    if (!c.form) c.form = rg.form.slice();
    var kf = 1 - Math.exp(-dt / (X.morph || 6));                   // 모양은 몇 초에 걸쳐 바뀐다
    for (var i = 0; i < 4; i++) c.form[i] += (rg.form[i] - c.form[i]) * kf;
    c.regime = rg;
    // 흐르는 방향: 바람을 따라가되 초당 X.turn rad 넘게는 돌지 않는다 (구름 무늬가 화면 한가운데를 축으로 천천히 돈다)
    var wd = st.windVis ? st.windVis.dir : c.dir, dd = U.angDiff(c.dir, wd), mx = (X.turn || 0.12) * dt;
    c.dir += U.clamp(dd, -mx, mx);
    var dx = Math.cos(c.dir), dy = Math.sin(c.dir), sc = Math.max(0.2, c.form[2]), str = Math.max(1, c.form[0]);
    function A(vx, vy) { return [(vx * dx + vy * dy) * sc / str, (-vx * dy + vy * dx) * sc]; }
    var cam = st.cam;
    if (c.cam) { var m = A(G.Geo.wrapLon(cam.lon - c.cam[0]), cam.lat - c.cam[1]); c.k[0] += m[0]; c.k[1] += m[1]; }
    c.cam = [cam.lon, cam.lat];
    // 바람에 밀려 흐른다: 게임 속 하루에 (drift × 풍속)° — 배속을 올리면 그만큼 빨리, 멈춰 있거나 대화 중이면 천천히
    var spd = st.windVis ? st.windVis.spd : 0.4, idle = st.busy > 0 || UI.busy();
    var days = dt * (idle ? (X.idleRate || 0.35) : st.paused ? (G.FX && G.FX.waitSpeed != null ? G.FX.waitSpeed : 1) : (st.speed || 1)) / DAY_SEC;
    var go = (X.drift || 1.3) * spd * days * (rg.id === 'calm' || rg.id === 'doldrums' ? 0.25 : 1);
    var w = A(dx * go, dy * go); c.k[0] -= w[0]; c.k[1] -= w[1];
    // 처음 바람이 고른 바다에 나서면 항해사가 한 번 일러 준다
    var fl = S().flags;
    if (fl && !fl.cloudTip && rg.steady >= 0.7 && !idle && st.windVis && st.windVis.spd > 0.3) {
      fl.cloudTip = true;
      UI.toast(G.Scenes.mateSpeaker('nav').name + ': 제독, 구름이 흘러가는 쪽이 바람이 부는 쪽입니다. 구름길을 따라 뱃머리를 두면 순풍을 타 배가 더 빨리 달립니다.', 'wind', 8000);
    }
    if (Math.abs(c.k[0]) > 5000 || Math.abs(c.k[1]) > 5000) { c.k[0] %= 1000; c.k[1] %= 1000; }   // 무늬가 바뀌어도 아주 드물게 (부동소수점 정밀도)
    return { k: c.k, dir: [dx, dy], form: c.form };
  }
  /** 순풍(구름길): 뱃머리가 구름이 흘러가는 쪽(바람이 부는 쪽)으로 ±18° 안이면 온전히, ±37°까지 차츰 — 바람이 고른 바다일수록 크다 */
  function cloudTail(h, wind) {
    if (!wind || wind.calm) return 0;
    var rg = (st.cl && st.cl.regime) || cloudRegime(S().loc.lon, S().loc.lat);
    var al = U.clamp((Math.cos(U.angDiff(h, wind.dir)) - 0.8) / 0.15, 0, 1);
    return (CLX().tail != null ? CLX().tail : 0.08) * rg.steady * al * Math.min(1, wind.spd / 0.5);
  }
  SEA.cloudTail = function () { var l = S().loc; return cloudTail(l.heading, curWind()); };

  // ================================================================ rendering
  function weatherParams() {
    var s = S(), l = s.loc;
    var cl = G.Geo.climate(l.lon, l.lat);
    var cloud = U.clamp(0.18 + cl.m * 0.35 + (Math.abs(l.lat) > 45 ? 0.12 : 0), 0.1, 0.7);
    var wp = { cloud: Math.max(cloud, st.storm ? 0.8 : 0), storm: st.storm ? 0.85 : 0 };
    return G.Rain ? G.Rain.weather(wp) : wp;
  }
  // 지도 장치를 열 수 없을 때도 배와 해안을 보며 항해한다. 바다·강 판정과 속력은 원래 규칙을 따른다.
  function drawBackupMap(ctx) {
    var cam = st.cam, f = G.FX.chart, z = cam.zoom, w = viewport.width, h = viewport.height;
    var map = st.backupMap, dx = map && G.Geo.wrapLon(map.lon - cam.lon)*z, dy = map && (cam.lat - map.lat)*z;
    if (!map || map.z !== z || map.w !== w || map.h !== h || Math.abs(dx)>w*f.backupPad || Math.abs(dy)>h*f.backupPad) {
      var cv = map ? map.cv : document.createElement('canvas');
      cv.width = f.backupWidth; cv.height = Math.ceil(cv.width*h/w);
      var cx = cv.getContext('2d', {willReadFrequently:true}), image = cx.createImageData(cv.width, cv.height);
      var sx = w*(1+2*f.backupPad)/z, sy = h*(1+2*f.backupPad)/z, coast = G.Geo.baseSdfRaw || G.Geo.sdfRaw;
      for (var y=0; y<cv.height; y++) for (var x=0; x<cv.width; x++) {
        var lon = cam.lon+((x+.5)/cv.width-.5)*sx, lat = cam.lat+(.5-(y+.5)/cv.height)*sy;
        var col = coast(lon,lat)>0 ? f.land : f.sea, p = (y*cv.width+x)*4;
        image.data[p]=col[0]; image.data[p+1]=col[1]; image.data[p+2]=col[2]; image.data[p+3]=255;
      }
      cx.putImageData(image,0,0);
      if (G.Hydro && G.Hydro.ready) {
        var lines = G.Hydro.rasterSegments(cam.lon,cam.lat,sx,sy,false).data;
        cx.lineCap='round'; cx.strokeStyle='rgb('+f.river.join(',')+')';
        for (var i=0; i<lines.length; i+=8) {
          cx.lineWidth=Math.max(1,(lines[i+4]+lines[i+5])*cv.width/sx);
          cx.beginPath(); cx.moveTo(lines[i]*cv.width/sx,cv.height-lines[i+1]*cv.height/sy);
          cx.lineTo(lines[i+2]*cv.width/sx,cv.height-lines[i+3]*cv.height/sy); cx.stroke();
        }
      }
      map = st.backupMap = {cv:cv, lon:cam.lon, lat:cam.lat, z:z, w:w, h:h};
      dx = dy = 0;
    }
    ctx.drawImage(map.cv, dx-w*f.backupPad+(st.qo?st.qo[0]:0), dy-h*f.backupPad+(st.qo?st.qo[1]:0),
      w*(1+2*f.backupPad), h*(1+2*f.backupPad));
  }
  function render(dt) {
    var s = S(), l = s.loc, r = G.Game.renderer;
    if (r && r.lost) r = null;
    var zoomText = (st.cam.zoom / FXS().zoom.reference).toFixed(1) + '×';
    if (hudEl.zoom && hudEl.zoom.textContent !== zoomText) hudEl.zoom.textContent = zoomText;
    var idle = st.busy > 0 || UI.busy();
    var clouds = cloudStep(dt || 0.016);
    st.rframe = (st.rframe || 0) + 1;
    var quake = G.Quake && G.Quake.active();
    if (idle && st.rframe % 3 !== 0 && !quake) return;          // 대화 중에는 20fps (해일이 지나는 동안은 매 장면)
    if (st.paused && !idle && st.rframe % 2 !== 0 && !quake) return;  // 멈춰 있을 때는 30fps
    var wp = weatherParams();
    // 해일 흔들림: 이번 장면에서만 카메라를 옮겨 그린다 (st.cam은 그대로). 바다 셰이더는 어디든 그리므로 가장자리가 비지 않는다
    st.qo = G.Quake ? G.Quake.camera() : null;
    var qx = st.qo ? st.qo[0] : 0, qy = st.qo ? st.qo[1] : 0;
    if (r) r.draw({ lon: st.cam.lon - qx / st.cam.zoom, lat: st.cam.lat + qy / st.cam.zoom, zoom: st.cam.zoom, time: st.t, wind: [Math.cos(st.windVis.dir) * st.windVis.spd, Math.sin(st.windVis.dir) * st.windVis.spd], cloud: wp.cloud, cloudOpacity: wp.cloudOpacity, edge: 0.75, mode: 0, dusk: 0, storm: wp.storm, quality: s.settings.res && s.settings.res < 1 ? 0.5 : 1, cssWidth: viewport.width, clouds: clouds });
    // 기함·동행선·주변 함대를 한 장치로 그리며 이번 화면에서 쓰는 선종을 보관한다.
    if (G.Ship3D) G.Ship3D.beginFrame(true);
    try { drawOverlay(wp); } finally { if (G.Ship3D) G.Ship3D.endFrame(); }
    if ((st.frame2 = (st.frame2 || 0) + 1) % 6 === 0) { drawWind(); refreshButtons(); }
    var refreshMini = st.lastMini < 0 || st.miniMarksVer !== G.Explore.ver ||
      (st.t - (st.lastMiniT || 0) >= FXS().miniRefresh && st.lastMiniLoc &&
       Math.hypot(G.Geo.wrapLon(l.lon - st.lastMiniLoc[0]), l.lat - st.lastMiniLoc[1]) >= FXS().miniMove);
    if (st.miniJob || refreshMini) drawMini(refreshMini);
  }
  /** 경로가 남은 거리(°) */
  function pathLeft() {
    if (!st.path || !st.path.length) return null;
    var s = S(), l = s.loc, d = 0, x = l.lon, y = l.lat;
    for (var i = st.pathI || 0; i < st.path.length; i++) { var q = st.path[i]; d += Math.hypot(G.Geo.wrapLon(q[0] - x), q[1] - y); x = q[0]; y = q[1]; }
    return d;
  }
  /** 날마다: 이 뱃길에서 하루에 실제로 줄어든 거리 (최근 날들의 평균) */
  function trackProgress() {
    var d = pathLeft(), o = st.etaObs;
    if (d == null) { st.etaObs = null; return; }
    if (!o || o.path !== st.path) { st.etaObs = { path: st.path, last: d, v: null, n: 0 }; return; }
    var got = o.last - d; o.last = d;
    if (st.paused || got < 0) return;                                  // 멈춰 선 날·되돌아간 날은 치지 않는다
    o.v = o.v == null ? got : o.v * 0.7 + got * 0.3; o.n++;
  }
  function routeEta(weather) {
    var d = pathLeft(); if (d == null) return null;
    if (!d) return 1;
    var s = S(), l = s.loc, k = G.BALANCE.sailingEstimate, plan = st.etaPlan;
    // 뱃길 바람은 하루에 한 번, 길을 다시 잡으면 새로 센다. 그날 안에는 줄어든 거리만 반영한다.
    if (!plan || plan.path !== st.path || plan.day !== s.day) {
      var planned = R.sailingDays(st.path, st.pathI || 0, l.lon, l.lat, s.date);
      plan = st.etaPlan = { path: st.path, day: s.day, daysPerDegree: planned / d };
    }
    var days = d * plan.daysPerDegree;
    var o = st.etaObs;
    if (o && o.path === st.path && o.n >= 2 && o.v > 0) {
      days = days * (1 - k.observedWeight) + d / Math.max(k.minSpeed, o.v) * k.observedWeight;
    }
    if (weather) {
      // 지금 맞은 비나 폭풍이 남은 항해 내내 이어진다고 보지 않는다.
      var drag = U.clamp(seaDrag(l), k.minSpeed, 1);
      days += Math.min(days, 1) * (1 / drag - 1);
    }
    if (st.target && st.target.city) days += Math.min(days, k.approachDays);
    return Math.max(1, Math.ceil(days));
  }
  function etaDays() { return routeEta(true); }
  SEA.eta = etaDays;
  /* 보급 경고 (2026-10-25 사용자 요청 — 역풍·옆바람이 오갈 때마다 부관의 창이 거듭 떠 계속 눌러야 하던 것)
     · 어림은 구간별 바람과 실제 전진 거리로 본다. 잠깐 내리는 비와 폭풍은 화면의 예상에만 반영한다.
     · 부관이 말로(창) 알리는 것은 한 항해(출항~입항)에 한 번 — 목적지를 바꾸거나 바다를 눌러 길을 새로 잡아도 다시 뜨지 않는다
     · 그 뒤로는 모자라는 날이 크게(toastGap일) 더 벌어졌을 때만, toastDays일 넘게 지나서 화면 귀퉁이 알림으로 (누를 것 없음)
     · 정말 급할 때(남은 보급이 critical일 아래인데 아직 멀다) 한 번 더 창으로 — 이것도 한 항해에 한 번
     조정값 G.BALANCE.supplyWarn */
  function supplyWarn() {
    var eta = routeEta(false); if (eta == null) return;
    var s = S(), K = (G.BALANCE && G.BALANCE.supplyWarn) || {}, crit = K.critical == null ? 7 : K.critical;
    var food = R.daysOfFood(), water = R.daysOfWater(), have = Math.min(food, water);
    var gap = eta - have;   // 출항 때처럼 예상 날수보다 식량이나 물이 적을 때만 알린다.
    if (gap <= 0) return;
    var voy = s.sailNo || 0, w = st.warned, day = s.day;
    if (!w || w.voy !== voy) w = st.warned = { voy: voy, gap: 0, day: -999, told: false, crit: false };
    var what = food >= eta ? '물이' : water >= eta ? '식량이' : '식량과 물이';
    var nums = '(식량 ' + food + '일분 · 물 ' + water + '일분 · 가는 데 약 ' + eta + '일)';
    if (!w.told) {                                                     // 이 항해의 첫 경고 — 부관이 말로
      w.told = true; w.gap = gap; w.day = day;
      UI.say('제독, 이대로라면 목적지에 닿기 전에 ' + what + ' 떨어질 수 있습니다! ' + nums + '\n가까운 항구에 들러 보급하는 게 좋겠습니다.', G.Scenes.mateSpeaker('first'));
      return;
    }
    if (!w.crit && have <= crit && eta > have) {                       // 정말 급할 때 한 번 더
      w.crit = true; w.gap = gap; w.day = day;
      UI.say('제독, ' + what + ' ' + have + '일분밖에 남지 않았습니다. 목적지까지는 아직 약 ' + eta + '일 — 당장 가까운 항구로 가야 합니다!', G.Scenes.mateSpeaker('first'));
      return;
    }
    if (gap >= w.gap + (K.toastGap || 10) && day - w.day >= (K.toastDays || 15)) {   // 크게 벌어졌을 때만 귀퉁이 알림
      w.gap = gap; w.day = day;
      UI.toast('보급이 모자랄 듯 — ' + nums, 'bread', 4500);
    }
  }
  // ---------------------------------------------------------------- 하단 단추의 단축키 표 (2026-11-22 베타 피드백 — 단축키가 있는 줄 몰랐다)
  // [hudEl 이름, 키 설정 동작(js/ui/ui.js), 풍선 도움말(없으면 refreshButtons가 상태에 맞춰 단다)]
  var KEY_HINTS = [['chart', 'chart', '해도'], ['land', 'seaLand', '상륙'], ['fish', 'seaFish', '낚시'], ['search', 'seaSearch', null], ['rain', 'seaRain', null]];
  function hintKey(act) { return G.Keys.ensure()[act] ? G.Keys.label(act) : ''; }
  function keyTip(t, act) { var k = hintKey(act); return k ? t + ' — 단축키 ' + k : t; }
  function setTitle(b, t) { var kt = t + '|' + (G.I18N ? G.I18N.lang : ''); if (b._kt !== kt) { b._kt = kt; b.title = t; } }   // 한국어 원문·언어로 견준다 — 번역된 title과 견주면 매번 다시 쓰게 되고, 언어를 바꾸면 새 언어로 다시 옮겨지게
  function refreshButtons() {
    refreshFollow();
    var pn = portNear();
    var spacePauses = !st.stopping && (!st.paused || !pn && (helmMode() || st.path || st.dirCrs != null));
    var pauseKey = spacePauses ? 'confirmAlt' : '';
    if ((hudEl.pause.dataset.keyActions || '') !== pauseKey) UI.keyHint(hudEl.pause, pauseKey);
    var portKeys = pn && (st.paused || st.stopping) ? 'confirm confirmAlt' : 'confirm';
    if (hudEl.port.dataset.keyActions !== portKeys) UI.keyHint(hudEl.port, portKeys);
    if (hudEl.port) { hudEl.port.classList.toggle('disabled', !pn); setHtml(hudEl.port, G.icon('anchor') + '<span class="pn">' + (pn ? U.esc(pn.name) + ' 입항' : '입항') + '</span>'); var ptl = pn ? pn.name + ' 입항' : '가까운 항구가 없습니다'; if (hudEl.port.title !== ptl) hudEl.port.title = ptl; }
    if (hudEl.land) hudEl.land.classList.toggle('disabled', !landNear());
    if (hudEl.rain) {
      var active=G.Rain.active(), snow=G.Rain.snowing(), label=hudEl.rain.querySelector('.precip-label');
      hudEl.rain.classList.toggle('disabled',!active);
      if(label&&hudEl.rain._snow!==snow){label.textContent=snow?'눈 대책':'비 대책';hudEl.rain._snow=snow;}
      setTitle(hudEl.rain,keyTip(active?(snow?'눈이 오는 동안의 대책':'비를 맞는 동안의 대책'):'비나 눈이 올 때 쓸 수 있습니다','seaRain'));
    }
    if (hudEl.search) {
      var canSearch = st.paused && !st.stopping && shipSpeed() < FXS().stopSpeed && !st.busy;
      hudEl.search.classList.toggle('disabled', !canSearch);
      setTitle(hudEl.search, keyTip(canSearch ? '하루 동안 배를 세우고 주변 바다와 수평선을 살핍니다.' : '배를 완전히 세운 뒤 탐색할 수 있습니다.', 'seaSearch'));
    }
    KEY_HINTS.forEach(function (h) { if (h[2] && hudEl[h[0]]) setTitle(hudEl[h[0]], keyTip(h[2], h[1])); });
    if (G.SeaBar) G.SeaBar.refresh(hudEl.bar);
    var s = S(), l = s.loc;
    var tgt = pendingRoute ? '바닷길을 찾는 중…' : st.target ? (st.target.city ? st.target.city.name + U.j(st.target.city.name, '으로/로').slice(st.target.city.name.length) + (st.paused ? ' 가던 길에 멈춤 — Space·출발로 이어 가기' : (st.autoOn ? ' 자동항해 중' : st.pilot ? ' 바닷길 따라 항해 중' : ' 항해 중')) : (st.paused ? '목적지 가던 길에 멈춤 — Space·출발로 이어 가기' : '목적지로 항해 중'))
      : st.riverCourse && !st.riverCourse.leaving && st.dirCrs != null ? U.esc(st.riverCourse.route.name) + (st.riverCourse.direction > 0 ? ' 상류로' : ' 하류로') + (st.paused ? ' — Space·방향키로 출발' : ' 이동 중 · Space 정지')
      : st.dirCrs != null ? (st.paused ? U.dirName(st.dirCrs) + '쪽 침로 — Space·방향키로 출발' : st.stopping ? U.dirName(st.dirCrs) + '쪽 침로' : U.dirName(st.dirCrs) + '쪽으로 항해 중 · ' + (st.pointerSteer ? '마우스를 따라 조타 중 (' + G.Keys.label('mouseFollow').replace(/^(왼쪽|오른쪽) /, '') + ' 끔)' : st.arrowSteer && arrowAngle() != null ? U.dirName(arrowAngle()) + '쪽으로 뱃머리를 돌리는 중' : '방향키를 누르고 있으면 그쪽으로 뱃머리가 돌아감') + ' · Space 정지')
      : st.manual ? (st.paused ? '수동 조타 — ↑ 돛을 펴고 출발 · ←→ 제자리에서 뱃머리 · Space 순항' : st.cruise ? '수동 조타(순항) — ←→ 뱃머리 · ↓·Space 멈춤' : '수동 조타 — ↑ 누르는 동안 나아가고 떼면 서서히 멈춤 · Space 순항')
      : (st.paused ? (helmMode() ? '정지 — 스페이스로 다시 출발(항구 곁에서는 정박)' : followOn() ? '정지 — 마우스 따라가기 켬: 가려는 쪽 바다를 누르면 따라갑니다 · 방향키로도 출발 · 탐색 가능' : '정지 — 바다를 누르거나 방향키로 출발 · 탐색 가능') : followOn() ? '표류 중 — 가려는 쪽 바다를 누르면 마우스를 따라갑니다' : '표류 중 — 바다를 누르면 그곳까지 갑니다 · 마우스 따라가기는 ' + G.Keys.label('mouseFollow').replace(/^(왼쪽|오른쪽) /, ''));
    if (!st.manual && st.tackTheta && !st.paused) tgt += ' · <span style="color:#ffd98a">맞바람 — 지그재그로 거슬러 오르는 중</span>';
    else if (!st.manual && st.upwind && !st.paused && (st.path || st.dirCrs != null)) tgt += ' · <span style="color:#ffd98a">맞바람 — 바람을 안고 천천히 거슬러 오르는 중</span>';
    if (st.handSteer) tgt += ' · 키를 잡는 동안 ×1';
    var truce = G.PirateAct.truceLeft();
    if (truce) tgt = '해적 휴전 ' + truce + '일 · ' + tgt;
    var v, vTxt;
    var now = st.paused ? 0 : shipSpeed();
    if (st.manual) { var mm = R.fleetMotion(l.heading, curWind()); v = now; vTxt = v.toFixed(2) + '°/일 (이 방향 최고 ' + mm.straight.toFixed(2) + ')'; }
    else { var vt = R.fleetSpeed(st.crs != null ? st.crs : l.heading, curWind()); v = now; vTxt = now.toFixed(2) + '°/일' + (st.path || st.dirCrs != null ? (Math.abs(now - vt) > 0.08 ? ' → ' + vt.toFixed(2) : '') : ''); }
    var eta = pendingRoute ? null : etaDays(), have = Math.min(R.daysOfFood(), R.daysOfWater());
    var etaTxt = eta != null ? ' · <span style="color:' + (have < eta ? '#ff9f7a' : '#cfe8b0') + '">도착까지 약 ' + eta + '일 / 보급 ' + have + '일분</span>' : '';
    var oc = G.Explore.oceanOf(l.lon, l.lat);
    var weatherTag=G.Rain?G.Rain.tag():'';
    var windTag = G.Disaster ? G.Disaster.travelTag(l) : '';
    if (windTag) weatherTag = windTag + (weatherTag ? ' · ' + weatherTag : '');
    if (hudEl.status) setHtml(hudEl.status, (weatherTag?weatherTag+' · ':'') + (st.paused ? '<b>⚓ 멈춤</b> <span style="opacity:.8">' + (st.afk ? '(자리를 비운 사이 시간을 멈췄다 — 아무 키나 누르면 다시 흐른다)' : '(시간은 흐른다)') + '</span> · ' : st.stopping ? '<b>돛을 거두고 멈추는 중</b> · ' : '') + tgt + etaTxt + (st.storm ? ' · <span style="color:#ff9f7a">폭풍</span>' : '') + (st.calm ? ' · 무풍' : '') + (st.tail > 0.005 && !st.paused ? ' · <span style="color:#bfe6ff" title="구름이 흘러가는 쪽으로 달리고 있다">순풍을 탔다 +' + Math.round(st.tail * 100) + '%</span>' : '') + (st.stormGuard > 0 ? ' · 폭풍 대비' : '') + monsoonTag() + '<br><span class="coord">' + (oc ? oc[1] + ' · ' : '') + '속력 ' + vTxt + (s.fleet.ships.length > 1 && R.fleetInfo && R.fleetInfo.slow ? ' (' + U.esc(R.fleetInfo.slow.name) + '호에 맞춤)' : '') + ' · 진로 ' + U.dirName(l.heading) + ' · 항해 ' + (s.fleet.daysOut || 0) + '일째' + (s.contract ? ' · 계약: ' + G.Errand.name(s.contract) : '') + '</span>');
  }
  /** 글이 바뀌었을 때만 고친다 (같은 글을 다시 넣으면 브라우저가 매번 새로 배치한다) */
  function setHtml(el, html) { if (el._html !== html) { el._html = html; el.innerHTML = html; } }
  function drawOverlay(weather) {
    var cv = G.Game.canvases().overlay, ctx = cv.getContext('2d'), k = G.Game.overlayScale || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    var s = S(), l = s.loc, z = st.cam.zoom;
    if (!G.Game.renderer || G.Game.renderer.lost) drawBackupMap(ctx);
    else if (st.backupMap) st.backupMap = null;
    var fish = G.FishSchool, fishClues = [];
    if (G.RuinTraces) G.RuinTraces.draw(ctx, toScreen, 'sea', l.lon, l.lat, z, st.t, weather);
    if(G.TerrainArt)G.TerrainArt.draw(ctx,st.cam,toScreen,l,st.t);
    if(G.VolcanoArt)G.VolcanoArt.map(ctx,st.cam,toScreen);
    drawCities(ctx);
    // 작은 일거리 — 해도 작성 목표 해역
    var tk = s.contract && s.contract.task;
    if (tk && tk.kind === 'survey' && !tk.done) {
      var tz = toScreen(tk.lon, tk.lat);
      ctx.strokeStyle = 'rgba(40,110,170,.8)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -st.t * 8;
      ctx.beginPath(); ctx.arc(tz[0], tz[1], 0.8 * z, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(20,50,90,.85)'; ctx.font = '600 15px ' + fontFam(); ctx.textAlign = 'center'; ctx.fillText('해도 작성 목표', tz[0], tz[1] - 0.8 * z - 6); ctx.textAlign = 'left';
    }
    // contract zone
    var ct = s.contract && G.DISC[s.contract.disc], at = G.Disc.position(ct);
    if (ct && at && ct.how !== 'trade' && !(at.lat === 0 && at.lon === 0) && G.Disc.hasHint(ct.id) && !G.Disc.foundByMe(ct.id)) {
      var rng = U.makeRng(U.strHash(ct.id)), zk = G.Disc.clueK(ct.id, 'zone'), zr = 3.2 * zk;   // 단서가 겹칠수록 원이 좁아지고 실제 자리로 모인다
      var zone = { lon: at.lon + (rng() - 0.5) * 3 * zk, lat: at.lat + (rng() - 0.5) * 3 * zk };
      var zc = toScreen(zone.lon, zone.lat);
      if (fish && fish.is(ct)) {
        if (!s.marks || !s.marks[ct.id]) fishClues.push({ d: ct, at: zone, opacity: G.FX.fishSchool.contractAlpha });
      } else if (G.Disc.isPlant(ct)) {
        if (!s.marks || !s.marks[ct.id]) G.PlantSwirl.draw(ctx, ct, zc, zr * z, st.t, G.FX.plantSwirl.contractAlpha);
      } else if (!s.marks || !s.marks[ct.id]) {
        ctx.strokeStyle = 'rgba(200,40,30,.55)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.arc(zc[0], zc[1], zr * z, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      }
      var lvz = G.Disc.hintLv(ct.id);
      ctx.fillStyle = 'rgba(200,40,30,.8)'; ctx.font = '600 15px ' + fontFam(); ctx.textAlign = 'center'; ctx.fillText('계약 목적지 부근' + (lvz > 1 ? ' (단서 ' + lvz + '겹)' : ''), zc[0], zc[1] - zr * z - 6);
    }
    // path
    if (st.path) {
      ctx.strokeStyle = 'rgba(255,245,220,.75)'; ctx.lineWidth = 2; ctx.setLineDash([6, 7]);
      ctx.beginPath(); var p0 = toScreen(l.lon, l.lat); ctx.moveTo(p0[0], p0[1]);
      for (var i = st.pathI; i < st.path.length; i++) { var q = toScreen(st.path[i][0], st.path[i][1]); ctx.lineTo(q[0], q[1]); }
      ctx.stroke(); ctx.setLineDash([]);
      var tp = toScreen(st.target.lon, st.target.lat);
      ctx.strokeStyle = '#ffe6b0'; ctx.lineWidth = 2; ctx.strokeRect(tp[0] - 5, tp[1] - 5, 10, 10);
    } else if (st.dirCrs != null) {
      var aim = st.riverCourse && !st.riverCourse.leaving ? st.riverPoint : [l.lon + Math.cos(st.dirCrs) * 2.5, l.lat + Math.sin(st.dirCrs) * 2.5];
      if (aim) {
        var c0 = toScreen(l.lon, l.lat), c1 = toScreen(aim[0], aim[1]);
        ctx.strokeStyle = 'rgba(255,245,220,.6)'; ctx.lineWidth = 2; ctx.setLineDash([6, 7]);
        ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.lineTo(c1[0], c1[1]); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // 망루가 본 것. 가까워질수록 단서의 안개가 실제 자리로 모인다.
    if ((st.frame3 = (st.frame3 || 0) + 1) % 20 === 1 || !st.marks || st.marksVer !== G.Explore.ver) { st.marks = G.Explore.markers(l.lon, l.lat, 'sea'); st.marksVer = G.Explore.ver; }
    // 멀리 있는 단서에 매번 지형 높이와 물길을 계산하지 않는다. 화면 밖에서 들어오는 꽃잎과 길잡이 물고기도 포함한다.
    var plant = G.FX.plantSwirl, school = G.FX.fishSchool, margin = Math.ceil(plant.radiusMax * plant.travel + plant.leafMax);
    var reachX = (viewport.cx + margin + Math.abs(st.qo ? st.qo[0] : 0)) / z;
    var reachY = (viewport.cy + margin + Math.abs(st.qo ? st.qo[1] : 0)) / z + G.FX.terrainWorld.reliefMax;
    var guideRange = school.guide.range + school.guide.ahead + school.coast.rings * school.coast.step;
    st.marks.forEach(function (m) {
      if (fish && fish.is(m.d) && G.Geo.dist(l.lon, l.lat, m.lon, m.lat) <= guideRange) fishClues.push({ d: m.d, at: m });
      if (Math.abs(m.lat - st.cam.lat) > reachY || Math.abs(G.Geo.wrapLon(m.lon - st.cam.lon)) > reachX) return;
      var mp = toScreen(m.lon, m.lat);
      if ((mp[0] < -200 || mp[0] > viewport.width + 200 || mp[1] < -200 || mp[1] > viewport.height + 200) && !G.Disc.isPlant(m.d)) return;
      G.Explore.drawMarker(ctx, m, mp, m.r * z, st.t);
    });
    // 해일: 잔물결 → 화면을 가로지르는 큰 물결 (모든 배 그림 아래)
    var tsu = G.Quake && G.Quake.active('tsunami');
    if (tsu) G.Quake.drawSea(ctx, [toScreen(l.lon, l.lat)], { qo: st.qo, key: Math.round(st.cam.lon * st.cam.zoom / 3) + ',' + Math.round(st.cam.lat * st.cam.zoom / 3) + ',' + Math.round(st.cam.zoom),   // 뭍 판은 카메라가 3px 넘게 움직일 때만 새로
      land: function (x, y) { return G.Geo.isLand(st.cam.lon + (x - viewport.cx) / st.cam.zoom, st.cam.lat - (y - viewport.cy) / st.cam.zoom); } });
    var nearbyFish = G.AnimalTracking && G.AnimalTracking.draw(ctx, toScreen, 'sea', l.lon, l.lat, st.t);
    // 가까운 떼가 이미 보이면 망루와 계약 단서의 추정 위치에 같은 떼를 겹쳐 그리지 않는다.
    fishClues.forEach(function (clue) {
      if (G.Disc.foundByMe(clue.d.id) || (nearbyFish && nearbyFish.has(clue.d.id))) return;
      fish.draw(ctx, toScreen, clue.d, clue.at, l, st.t, clue.opacity);
    });
    // 항적과 물보라는 수면 아래의 물고기 떼 위에 얹는다.
    if (st.shipWater && G.SeaFX) Object.keys(st.shipWater).forEach(function(key) {
      var water=st.shipWater[key];G.SeaFX.draw(water.fx,ctx,wakeScreen,z,water.len*z);
    });
    if (G.SeaMonsters) G.SeaMonsters.drawSea(ctx, toScreen, z, st.t);
    // npcs
    st.npcs.forEach(function (n) {
      var NP = npcViewPx(), margin = Math.max(50, NP * 3);
      var p = toScreen(n.lon, n.lat); if (p[0] < -margin || p[0] > viewport.width + margin || p[1] < -margin || p[1] > viewport.height + margin) return;
      // 멀어진 함대의 모형이 보관함에서 빠져도 보이는 범위에 들기 전까지 다시 짓지 않는다.
      if (G.ShipSprite && n.ships) G.ShipSprite.want(n.ships, true);
      var kk = NPC_KIND[n.kind];
      for (var j = 0; j < Math.min(3, n.n); j++) {
        var nty = n.ships && n.ships[j], nlook = nty ? A.shipLook(nty, { flag: kk.flag, cross: false }) : { sails: ['sq', 'sq', 'lat'], hull: kk.hull, sail: kk.sail, flag: kk.flag };
        A.pirateLook(nlook, n);
        var nk = NP / 30;
        var NR = n.rideShips && n.rideShips[j], NRD = G.FX.ride;
        if (NR && NRD && NRD.on !== false) nlook.pose = { roll: U.clamp(NR.roll, -NRD.maxRoll, NRD.maxRoll), pitch: U.clamp(NR.pitch, -NRD.maxPitch, NRD.maxPitch), heave: U.clamp(NR.heave, -NRD.maxHeave, NRD.maxHeave) };
        if (n.rig) nlook.rig = n.rig;
        nlook.motionSpeed = Math.min(1.4, Math.max(0, n.spd || 0) / FXS().refSpeed);
        nlook.motionRate = 0.8 + nlook.motionSpeed * 0.25;
        nlook.sid = n.id + ':' + j;
        var nsv = sideView('n' + n.id, n.heading); nlook.face = nsv.face; nlook.squash = nsv.squash;
        var nx0 = p[0] - Math.cos(nsv.ang) * j * 18 * nk + j * 6 * nk, ny0 = p[1] + Math.sin(nsv.ang) * j * 18 * nk + j * 8 * nk;
        var size = iceHullLength(n.lon+(nx0-p[0])/z,n.lat-(ny0-p[1])/z,nsv.ang,NP);
        if(!size)continue;
        shipWater(ctx,'npc:'+n.id+':'+j,nty,n.lon,n.lat,nx0,ny0,n.heading,nsv.ang,size,nsv.squash,n.spd||0);
        nlook.noWake = true;
        var nqf = tsu ? G.Quake.shipFx(nx0, ny0, n.heading) : null;      // 해일: 다른 배도 물결에 들리고 밀린다 (그림만)
        if (nqf) { nx0 += nqf.dx; ny0 += nqf.dy; nlook.pose = { roll: (nlook.pose ? nlook.pose.roll : 0) + nqf.roll, pitch: (nlook.pose ? nlook.pose.pitch : 0) + nqf.pitch, heave: (nlook.pose ? nlook.pose.heave : 0) + nqf.heave }; }
        nlook.voyageLight = weather;
        if (!(G.Ship3D && G.Ship3D.draw(ctx, nx0, ny0, nsv.ang, size, nlook, st.t + j))) A.shipTop(ctx, nx0, ny0, nsv.ang, size, nlook, st.t + j);
      }
      if (n.patrol || (n.kind === 'pirate' && !n.awed) || n.hostile || n.exp || n.squad) {
        var label = n.label || n.nation + ' 함대';
        if (n.patrol) label = n.cap.name;
        else if (n.kind === 'pirate' && !n.squad && !n.rebellion) label = G.Ships.pirateLabel(n.zone);
        ctx.font = '700 14px ' + fontFam(); ctx.textAlign = 'center';
        var width = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(20,10,6,.55)'; ctx.fillRect(p[0] - width / 2 - 5, p[1] - NP * 0.72 - 15, width + 10, 19);
        ctx.fillStyle = n.squad ? '#a8f0a0' : n.exp && !n.hostile ? '#ffe08a' : '#ff9a8a';
        ctx.fillText(label, p[0], p[1] - NP * 0.72); ctx.textAlign = 'left';
      }
    });
    // player fleet
    var pp = toScreen(l.lon, l.lat);
    var f = s.fleet;
    if (G.Disaster) G.Disaster.drawTravelSea(ctx, toScreen, st.cam.zoom, st.t, fontFam());
    var sr = Math.min(1.4, shipSpeed() / FXS().refSpeed);
    var SP = shipViewPx(), FP = followViewPx(), gap = fleetGap();
    var sv = sideView('flag', l.heading), ha = sv.ang;      // 그림에 쓰는 뱃머리 방향 (옆모습)
    var flagshipSize = iceHullLength(l.lon,l.lat,ha,SP);
    var FS = seaShips();                                   // 내 함대 + 호위하는 상선 (맨 뒤)
    var slots = followSlots(FS.length, ha), fc = Math.cos(ha), fs = Math.sin(ha);
    st.slotPos = st.slotPos || [];
    // 배와 대열을 같은 프레임에 확대한다. 자리 보간 때문에 커진 배끼리 겹치지 않게 한다.
    var slotScale = shipViewScale() * gap;
    if (st.slotScale) st.slotPos.forEach(function (p) { if (p) { p[0] *= slotScale / st.slotScale; p[1] *= slotScale / st.slotScale; } });
    st.slotScale = slotScale;
    for (var si = FS.length - 1; si >= 0; si--) {
      var sh = FS[si], sl = si ? slots[si] : [0, 0];
      if(!sl)continue;
      var tx = pp[0] + (fc * sl[0] - fs * sl[1]) * SP * gap, ty = pp[1] - (fs * sl[0] + fc * sl[1]) * SP * gap;
      // 자리를 바꿀 때는 미끄러지듯 옮겨 간다
      var sp0 = st.slotPos[si];
      if (!sp0 || !si) sp0 = st.slotPos[si] = [tx - pp[0], ty - pp[1]];
      else { var kk = Math.min(1, (st.dtLast || 0.016) * 2.5); sp0[0] += (tx - pp[0] - sp0[0]) * kk; sp0[1] += (ty - pp[1] - sp0[1]) * kk; }
      var bx = pp[0] + sp0[0], by = pp[1] + sp0[1];
      // 해일: 물결에 들려 올라갔다 내려가며 밀린다 — 그림만 (l.lon·l.lat·뱃머리·충돌은 그대로)
      var qf = tsu ? G.Quake.shipFx(bx, by, l.heading) : null;
      if (qf) { bx += qf.dx; by += qf.dy; }
      var lenS = si === 0 ? flagshipSize : iceHullLength(l.lon+sp0[0]/z,l.lat-sp0[1]/z,ha,FP);
      if(!lenS)continue;
      // 기함·동행선·호위 상선 각각의 실제 자리에 독립된 물길을 남긴다.
      var wash = shipWater(ctx,'fleet:'+si,sh.type,l.lon,l.lat,bx,by,l.heading,ha,lenS,sv.squash,shipSpeed(),si===0);
      var lk = A.shipLook(sh.type, { sails: sh.sails, sailColor: sh.sailColor, sailShape: sh.sailShape, sailDesign: sh.sailDesign, sailInk: sh.sailInk, flag: sh.escort ? '#c9a030' : '#1d3f7a' });   // 호위하는 상선은 상선의 노란 깃발
      var ps = st.pose || {}, ph = si * 1.7, RF = si && st.rideF && st.rideF[si], RDm = G.FX.ride || {};
      if (RF) lk.pose = { roll: U.clamp(RF.roll, -RDm.maxRoll, RDm.maxRoll), pitch: U.clamp(RF.pitch, -RDm.maxPitch, RDm.maxPitch), heave: U.clamp(RF.heave, -RDm.maxHeave, RDm.maxHeave) };
      else lk.pose = { roll: (ps.roll || 0) * (si ? 0.9 : 1), pitch: (ps.pitch || 0) + (si ? Math.sin(st.t * 1.1 + ph) * 0.01 : 0), heave: (ps.heave || 0) * (si ? Math.cos(ph) : 1) };
      if (qf) lk.pose = { roll: lk.pose.roll + qf.roll, pitch: lk.pose.pitch + qf.pitch, heave: lk.pose.heave + qf.heave };
      lk.noWake = true; lk.furl = st.furl || 0; lk.rig = st.rig || null; lk.sid = 'f' + si; lk.face = sv.face; lk.squash = sv.squash;
      lk.motionSpeed = sr * (si ? 0.92 : 1); lk.motionRate = 0.78 + Math.min(1.4, sr) * 0.28;
      // 동행선·호위 상선도 보강한 모형을 쓴다. 그림 장치를 못 쓰면 기존 시트.
      lk.voyageLight = weather;
      var course = wash && wash.course != null ? wash.course : l.heading;
      if (!si && G.VoyageFX) G.VoyageFX.drawSpray(st, ctx, bx, by, ha, lenS * sv.squash,
        course, toScreen, toWorld, z, st.fx, true);
      if (!(G.Ship3D && G.Ship3D.draw(ctx, bx, by, ha, lenS, lk, st.t + si))) A.shipTop(ctx, bx, by, ha, lenS, lk, st.t + si);
      if (!si && G.VoyageFX) G.VoyageFX.drawSpray(st, ctx, bx, by, ha, lenS * sv.squash,
        course, toScreen, toWorld, z, st.fx, false);
    }
    if (G.Disaster && G.Disaster.drawSea) G.Disaster.drawSea(ctx, toScreen, st.cam.zoom, st.t, fontFam());   // 알려진 재해의 움직이는 그림 (해일·화산 …)
    if (G.VoyageFX) G.VoyageFX.drawSky(st, ctx, pp, l.heading, SP, toScreen);      // 모항 배웅 갈매기
    if (G.CrewPets) G.CrewPets.drawFlight(st, ctx, pp, SP);   // 동물 사건이 모두 끝난 뒤 기함 위를 돌고 돌아오는 앵무새
    if (G.Disaster) G.Disaster.drawVolcanicAsh(ctx, toScreen, st.windVis ? st.windVis.dir : 0);
    if (G.Rain) G.Rain.draw(ctx, st.t, st.windVis ? st.windVis.dir : 0, st.storm > 0, function (x, y) { var w = toWorld(x, y); return !G.Geo.isLand(w[0], w[1]); }, 'sea', pp);
    // hover tooltip
    if (st.mouse && !UI.busy()) {
      var hc = cityAt(st.mouse[0], st.mouse[1]) || shorePortAt(st.mouse[0], st.mouse[1]);
      if (hc) { var og = G.Routes.origin(); tip(ctx, st.mouse[0] + 14, st.mouse[1] + 18, hc.name + ' · ' + G.R.cityOwner(hc) + ' · ' + G.CityIcon.label(hc) + (!hc.port ? ' (내륙 도시)' : og != null && og !== hc.id ? (G.Routes.isOpen(og, hc.id) ? ' — 클릭: 자동항해' : ' — 클릭: 바닷길 따라 (' + G.Routes.label(og, hc.id).split(' · ')[1] + ')') : G.Routes.autoOff() && hc.port ? ' — 클릭: 바닷길 따라 (자동항해는 다음 항구에서)' : ' — 클릭하면 바닷길을 따라 이곳으로 향합니다')); }
      else {
        var hm = G.Explore.markerAt(st.marks || [], toScreen, st.mouse[0], st.mouse[1]);
        var hd = !hm && landmarkAt(st.mouse[0], st.mouse[1],G.FX.natureLandmark.hoverMargin);
        if (hd) tip(ctx, st.mouse[0] + 14, st.mouse[1] + 18, hd.name + ' · 발견한 ' + (hd.cat === 'ruin' ? '유적' : '자연 경관') + ' — 클릭하면 가까이 향합니다');
        else {
          var hn = npcAt(st.mouse[0], st.mouse[1]);
          if (hn) tip(ctx, st.mouse[0] + 14, st.mouse[1] + 18, (hn.squad || hn.rebellion ? hn.label : hn.kind === 'pirate' ? G.Ships.pirateLabel(hn.zone) : hn.label || (hn.nation || '') + ' ' + NPC_KIND[hn.kind].name) + ' ' + hn.n + '척' + (hn.ships ? ' (' + hn.ships.map(function (id) { return G.SHIP[id].name; }).join('·') + ')' : '') + (hn.awed ? ' — 우리 배를 보고 달아난다' : hn.hostile ? '' : ' — 클릭하면 신호를 보냅니다'));
          else if (hm) tip(ctx, st.mouse[0] + 14, st.mouse[1] + 18, G.Explore.markerTip(hm) + ' — 클릭하면 향합니다');
        }
      }
    }
  }
  function shipWater(ctx,key,type,lon,lat,x,y,heading,hullAngle,len,squash,speed,flag) {
    if (!G.SeaFX) return;
    var waters=st.shipWater||(st.shipWater={}),water=waters[key],z=st.cam.zoom;
    if(!water||water.type!==type)water=waters[key]={fx:flag?st.fx:G.SeaFX.create(),type:type};
    water.seen=st.t;
    var at=toWorld(x,y),profile=G.SeaFX.profile(type),model=G.FX.ship3d;
    if (water.line === undefined) water.line = G.ShipModels && G.ShipModels.waterline ? G.ShipModels.waterline(type) : null;
    var line=water.line && G.Ship3D && G.Ship3D.canRender(type) ? water.line : null;
    var scale=line ? line.length/model.baseLen : 1;
    water.len=len*scale/z;
    water.fx.tilt=line ? model.elevation : 1;
    water.fx.scale=scale;
    water.fx.beam=line ? line.beam/line.length : profile.width;
    G.SeaFX.follow(water.fx,{x:at[0],y:at[1],baseX:lon,baseY:lat,h:heading,hullH:hullAngle,speed:speed,time:st.t},
      {len:water.len,wid:water.len*water.fx.beam,ref:FXS().refSpeed,type:type,squash:squash});
    var last=water.fx.last||{};
    G.SeaFX.drawHull(water.fx,ctx,x,y,hullAngle,len*scale*squash,last.sr||0,last.slip||0,last.side||1,st.t);
    return water.fx.last;
  }
  function alongCoast(dt) {
    var l = S().loc, halfT = shipPx() / navigationZoom() * 0.5 * G.Geo.TEX_PER_DEG, d = G.Geo.sdf(l.lon, l.lat);
    if (d < -halfT * 1.1 || d > 0) return;
    var e = 0.06, gx = G.Geo.sdf(l.lon + e, l.lat) - G.Geo.sdf(l.lon - e, l.lat), gy = G.Geo.sdf(l.lon, l.lat + e) - G.Geo.sdf(l.lon, l.lat - e);
    if (Math.abs(gx) + Math.abs(gy) < 1e-4) return;
    var a = Math.atan2(gx, -gy), da = U.angDiff(l.heading, a), db = U.angDiff(l.heading, a + Math.PI), want = Math.abs(da) < Math.abs(db) ? da : db;
    l.heading += want * Math.min(1, dt * 0.9);
  }
  /* 옆모습: 지도 위의 배를 늘 옆에서 본 모습으로 그린다 (G.FX.ship.side).
     동쪽(오른쪽)으로 가면 오른쪽을, 서쪽이면 왼쪽을 보고, 위·아래로 갈 때는 그만큼(최대 tilt°) 뱃머리를 들거나 숙인다.
     좌우가 바뀌면 배가 뒤집히듯 돌아간다(flipSec초). 경계에서 깜박이지 않게 hold만큼 넘어가야 바뀐다.
     뱃길·속력·충돌 같은 규칙은 그대로 참 진로(l.heading)를 쓴다 — 그림만 바뀐다. */
  var sideMem = {};
  function sideView(id, h) {
    var SD = FXS().side || {};
    if (SD.on === false) return { ang: h, face: 0, squash: 1 };
    var c = Math.cos(h), o = sideMem[id];
    if (!o) o = sideMem[id] = { face: c >= 0 ? 1 : -1, from: c >= 0 ? 1 : -1, k: 1 };
    var hold = SD.hold != null ? SD.hold : 0.2;
    if ((o.face > 0 && c < -hold) || (o.face < 0 && c > hold)) { o.from = o.k < 0.5 ? o.from : o.face; o.face = -o.face; o.k = 0; }
    o.k = Math.min(1, o.k + (st.dtLast || 0.016) / Math.max(0.01, SD.flipSec || 0.35));
    var shown = o.k < 0.5 ? o.from : o.face, tilt = Math.sin(h) * (SD.tilt != null ? SD.tilt : 20) * Math.PI / 180;
    return { ang: shown > 0 ? tilt : Math.PI - tilt, face: shown, squash: Math.max(0.06, Math.abs(Math.cos(Math.PI * o.k))) };
  }
  /* 따르는 배의 자리: 기함 뒤로 비스듬히 줄지어 — 그 자리가 뭍이면 바다 쪽 다른 자리로 (자주 바뀌지 않게 잠시 기억) */
  var SLOTS = [[-0.52, 0.27], [-0.52, -0.27], [-1.04, 0.27], [-1.04, -0.27], [0.0, 0.55], [0.0, -0.55], [-0.52, 0.8], [-0.52, -0.8], [0.52, 0.55], [0.52, -0.55]];
  // 축소 지도의 과장된 배 크기도 얼음판과 겹칠 때는 물 위에 들어오는 크기로 맞춘다.
  function iceHullLength(lon,lat,heading,pixels){
    var geo=G.Geo;
    if(!geo.inPackLatitudes(lat))return pixels;
    function ice(x,y){return geo.packIceField(x,y)>0||geo.berg(x,y);}
    if(ice(lon,lat))return 0;
    var c=Math.cos(heading), sn=Math.sin(heading), z=st.cam.zoom;
    function fits(length){
      var a=length*.45/z, b=length*.19/z;
      for(var i=-1;i<=1;i++)for(var j=-1;j<=1;j++){
        if((i||j)&&ice(lon+i*a*c-j*b*sn,lat+i*a*sn+j*b*c))return false;
      }
      return true;
    }
    if(fits(pixels))return pixels;
    var low=0, high=pixels;
    for(var i=0;i<5;i++){
      var mid=(low+high)*.5;
      if(fits(mid))low=mid;else high=mid;
    }
    return low;
  }
  function followSlots(n, ang) {
    var l = S().loc, z = st.cam.zoom, SPx = shipViewPx() * fleetGap(), out = [], used = {};
    st.slotMem = st.slotMem || {};
    if (ang == null) ang = l.heading;
    var c = Math.cos(ang), sn = Math.sin(ang);
    var hl = followViewPx() * 0.42, polar = G.Geo.inPackLatitudes(l.lat);
    function sea(k) {
      var sl = SLOTS[k];
      for (var j = -1; j <= 1; j++) {
        var bx = sl[0] * SPx + j * hl, by = sl[1] * SPx;
        var x=l.lon+(c*bx-sn*by)/z, y=l.lat+(sn*bx+c*by)/z;
        if(G.Geo.sdf(x,y)>-.25||polar&&G.Geo.seaIce(x,y))return false;
      }
      return true;
    }
    for (var i = 1; i < n; i++) {
      var mem = st.slotMem[i], pick = -1, pref = i - 1;
      if (mem != null && !used[mem] && sea(mem)) pick = mem;
      else if (!used[pref] && sea(pref)) pick = pref;
      else for (var k = 0; k < SLOTS.length; k++) if (!used[k] && sea(k)) { pick = k; break; }
      if (pick < 0 && polar) continue;
      if (pick < 0) pick = used[pref] ? SLOTS.findIndex(function (_, k3) { return !used[k3]; }) : pref;
      used[pick] = 1; st.slotMem[i] = pick; out[i] = SLOTS[pick];
    }
    return out;
  }
  /** 도시 모형은 함대 아래에 그려 좁은 항구에서 배를 가리지 않게 한다. */
  function drawCities(ctx) {
    var s = S();
    var refPort = G.Routes ? G.Routes.origin() : null, nearPort = portNear();
    if (G.CityIcon.beginModels) G.CityIcon.beginModels();
    st.cityMarks = {};
    ctx.textAlign = 'left';
    // 도시 밖 유적·자연 경관은 제독이 직접 발견한 뒤부터 작은 투명 모형으로 남는다.
    if (G.DiscoveryIcon) G.DiscoveryIcon.visible().forEach(function (d) {
      var layout=G.DiscoveryIcon.screen(d,toScreen,1,st.cam.zoom,0,[0,0,viewport.width,viewport.height]);
      if(layout)G.DiscoveryIcon.draw(ctx,d,layout.x,layout.y,{zoom:st.cam.zoom,zooming:!!st.cam.zoomT,layout:layout,time:st.t});
    });
    if(G.TerrainArt)G.TerrainArt.drawMountainMist(ctx,st.cam,toScreen,st.t);
    knownCities().forEach(function (c) {
      var p = toScreen(c.lon, c.lat), pad = G.CityIcon.cullPadding ? G.CityIcon.cullPadding(c, st.cam.zoom) : 130;
      if (p[0] < -pad || p[0] > viewport.width + pad || p[1] < -pad || p[1] > viewport.height + pad) return;
      var visited = s.visited && s.visited[c.id], fl = G.CityInfo.flags(c, refPort);
      var mark = G.CityIcon.draw(ctx, c, p[0], p[1], { visited: visited, auto: fl.auto, zoom: st.cam.zoom });
      st.cityMarks[c.id] = mark;
      var right = mark.right == null ? p[0] + mark.radius : mark.right, ay = mark.y == null ? p[1] : mark.y, ax = mark.anchorX == null ? p[0] : mark.anchorX;
      if (fl.sponsor) { var dx = ax + mark.width / 2, dy = p[1] + mark.top, dz = 5; ctx.fillStyle = '#d9b040'; ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(dx, dy - dz); ctx.lineTo(dx + dz, dy); ctx.lineTo(dx, dy + dz); ctx.lineTo(dx - dz, dy); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      if (fl.contract) { var fx = ax - mark.width * 0.18, fy = p[1] + mark.top; ctx.strokeStyle = '#f2e7cc'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 20); ctx.stroke(); ctx.fillStyle = '#c0281e'; ctx.beginPath(); ctx.moveTo(fx, fy - 20); ctx.lineTo(fx - 14, fy - 15.5); ctx.lineTo(fx, fy - 11); ctx.closePath(); ctx.fill(); }
      // 이름은 가고 있는 곳과 곁의 항구만 (나머지는 마우스를 올리면)
      if ((st.target && st.target.city === c) || c === nearPort) {
        ctx.font = '700 17px ' + fontFam();
        var tw = labelW[c.id] || (labelW[c.id] = ctx.measureText(c.name).width);
        var lx = right + 4, ly = ay - 11;
        mark.label = [lx, ly, tw + 10, 21];
        G.CityIcon.nameplate(ctx,c.name,mark.label);
      }
    });
  }
  function tip(ctx, x, y, text) {
    ctx.font = '600 15px ' + fontFam(); var w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(20,14,8,.85)'; ctx.fillRect(x, y, w + 16, 26); ctx.strokeStyle = 'rgba(184,146,90,.7)'; ctx.strokeRect(x, y, w + 16, 26);
    ctx.fillStyle = '#f2e7cc'; ctx.textAlign = 'left'; ctx.fillText(text, x + 8, y + 18);
  }
  var FF = null, labelW = {};
  function fontFam() { return FF || (FF = getComputedStyle(document.body).fontFamily); }

  function drawWind() {
    if (!hudEl.wind) return;
    var cv = hudEl.wind, ctx = cv.getContext('2d'), W = cv.width, c = W / 2;
    var s = S(), l = s.loc;
    ctx.clearRect(0, 0, W, W);
    var wd = st.windVis.dir, ws = st.windVis.spd;
    if (G.SeaInstruments) G.SeaInstruments.compass(cv, wd, l.heading);
    else {
    ctx.save(); ctx.translate(c, c); ctx.scale(2, 2);
    // compass ring
    ctx.strokeStyle = 'rgba(227,198,141,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7); ctx.stroke();
    ctx.fillStyle = '#e3c68d'; ctx.font = '700 12px ' + fontFam(); ctx.textAlign = 'center';
    [['N', 0, -46], ['E', 46, 4], ['S', 0, 52], ['W', -46, 4]].forEach(function (t) { ctx.fillText(t[0], t[1], t[2]); });
    // wind arrow (blowing toward)
    ctx.save(); ctx.rotate(-wd);
    ctx.strokeStyle = 'rgba(160,210,255,.95)'; ctx.fillStyle = 'rgba(160,210,255,.95)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(24, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(20, -9); ctx.lineTo(20, 9); ctx.fill();
    ctx.restore();
    // ship heading
    ctx.save(); ctx.rotate(-l.heading);
    ctx.fillStyle = '#f2e7cc'; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-10, -7); ctx.lineTo(-5, 0); ctx.lineTo(-10, 7); ctx.fill();
    ctx.restore();
    ctx.restore();
    }
    var rel = Math.abs(U.angDiff(l.heading, st.wind.dir)) * 180 / Math.PI;
    var rn = rel < 45 ? '순풍' : rel < 110 ? '옆바람' : rel < 150 ? '비스듬한 역풍' : '역풍';
    var from = U.dirName(st.wind.dir + Math.PI);
    var mz = G.Monsoon ? G.Monsoon.at(l.lon, l.lat) : null, mtxt = '';
    if (mz) { var mph = G.Monsoon.phase(mz), mnx = G.Monsoon.next(mz); mtxt = '<div style="font-size:12.5px;color:#9fd0c8" title="' + mz.name + '의 계절풍">' + (mph === 'sw' ? '남서' : '북동') + ' 계절풍 ~' + mnx.date.m + '/' + mnx.date.d + '</div>'; }
    var crg = st.cl && st.cl.regime, ctxt = crg ? '<div style="font-size:12.5px;color:#bfe6ff" title="구름이 흘러가는 쪽이 바람이 부는 쪽 — 그쪽으로 달리면 순풍을 탄다">☁ ' + crg.name + '</div>' : '';
    // 비·노 젓기는 알림으로 띄우지 않고 여기에 늘 보인다 (알림 정리 2026-11-01 — js/ui/ui.js UI.toastTier의 state)
    var precip=G.Rain&&G.Rain.active()?G.Rain.name():'', precipTip=precip?G.Rain.effectNote():'';
    var rtxt=precip?'<div style="font-size:12.5px;color:#a9c7e8" title="'+U.esc(precipTip)+'">'+precip+'</div>':'';
    var otxt = R.rowing || (R.fleetInfo && R.fleetInfo.row) ? '<div style="font-size:12.5px;color:#e8c9a0" title="돛이 바람을 못 받아 선원들이 노를 젓는다 — 오래 저으면 지친다">노 젓는 중</div>' : '';
    if (G.SeaInstruments) {
      setHtml(hudEl.wtxt, G.SeaInstruments.rows({ direction: from + '풍', strength: Math.max(1, Math.min(5, Math.round(ws * 5))), relation: rn,
        cloud: crg ? crg.name : '구름 관측 중', monsoon: mz ? (mph === 'sw' ? '남서' : '북동') + ' 계절풍 ~' + mnx.date.m + '/' + mnx.date.d : '',
        monsoonTip: mz ? mz.name + '의 계절풍' : '', rain: precip, rainTip: precipTip, rowing: !!otxt }));
      G.SeaInstruments.fit();
    } else setHtml(hudEl.wtxt, '<div style="font-size:15px;color:#e3c68d">' + from + '풍</div><div style="font-size:14px">풍속 ' + '●●●●●'.slice(0, Math.max(1, Math.round(ws * 5))) + '</div><div style="font-size:14px;color:#d9c9a6">' + rn + '</div>' + mtxt + ctxt + rtxt + otxt);
  }
  /* 작은 해도 — 양피지 지형(G.ChartArt.terrain)은 한 번 그리는 데 20ms 넘게 걸려, 0.3초마다 통째로 다시 그리면 항해가 툭툭 끊겼다 (2026-11-01).
     지형은 따로 담아 두고 배가 조금 움직일 때는 담아 둔 지형을 그만큼 옮겨 그린다. 도시·표식·배·가장자리는 늘 새로 그린다.
     지형을 새로 그리는 때: 처음 · 멀리(miniTerrMove°) 움직였을 때 · 새로 살핀 바다가 생기고 miniTerrAge초가 지났을 때 · 해도 그림이 새로 들어왔을 때 */
  function drawMini(refresh) {
    if (!hudEl.mini) return;
    var s = S(), l = s.loc, P = FXS();
    var W = 284, H = 194, w = 40, h = w * 388 / 568;
    var box = { lon0: l.lon - w / 2, lon1: l.lon + w / 2, lat0: l.lat - h / 2, lat1: l.lat + h / 2 };
    var mt = st.miniTerr, rev = s.chartRevision || 0, art = G.ChartArt ? G.ChartArt.revision : 0;
    var mdx = mt ? G.Geo.wrapLon(mt.lon - l.lon) : 0, mdy = mt ? mt.lat - l.lat : 0;
    if (!mt || mt.s !== s || mt.art !== art || Math.abs(mdx) >= (P.miniTerrMove || 4) || Math.abs(mdy) >= (P.miniTerrMove || 4) ||
        (mt.rev !== rev && st.t - mt.t >= (P.miniTerrAge != null ? P.miniTerrAge : 1.5))) {
      if (!st.miniJob || st.miniJob.s!==s || st.miniJob.art!==art) {
        var lon = mt ? mt.lon-Math.round(mdx*W/w)*w/W : l.lon;
        var lat = mt ? mt.lat-Math.round(mdy*H/h)*h/H : l.lat;
        lon=G.Geo.wrapLon(lon);
        var area={lon0:lon-w/2,lon1:lon+w/2,lat0:lat-h/2,lat1:lat+h/2};
        st.miniJob={s:s,lon:lon,lat:lat,rev:rev,art:art,t:st.t,
          steps:G.ChartArt.terrainSteps(W,H,area,st.miniCache||(st.miniCache={mini:true}))};
      }
    }
    if(st.miniJob){
      var job=st.miniJob, until=performance.now()+G.FX.loop.workBudgetMs, part;
      do { part=job.steps.next(); } while(!part.done&&performance.now()<until);
      // 지형을 나누어 그리는 중에도 새 단서는 즉시 반영하고, 같은 표식·도시 판의 중복 복사는 건너뛴다.
      if (!part.done && !refresh) return;
      if(part.done){
        st.miniJob=null;
        mt=st.miniTerr={cv:part.value,lon:job.lon,lat:job.lat,t:job.t,rev:job.rev,art:job.art,s:job.s};
        mdx=G.Geo.wrapLon(mt.lon-l.lon); mdy=mt.lat-l.lat;
      }
    }
    st.lastMini = st.dayCount;
    st.miniMarksVer = G.Explore.ver;
    st.lastMiniT = st.t; st.lastMiniLoc = [l.lon, l.lat];
    var cv = st.miniCv || (st.miniCv = document.createElement('canvas'));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var cx = cv.getContext('2d', {willReadFrequently:true}), paper = (G.FX.chart && G.FX.chart.paper) || [226, 206, 160];
    cx.fillStyle = 'rgb(' + paper[0] + ',' + paper[1] + ',' + paper[2] + ')'; cx.fillRect(0, 0, W, H);   // 옮겨 그려 비는 가장자리는 종이 빛
    if(mt)cx.drawImage(mt.cv, Math.round(mdx / w * W), Math.round(-mdy / h * H));
    G.ChartArt.finish(cx, W, H);
    G.Info.chartOverlay(cx, W, H, box, { labels: false, ship: l, layers:hudEl.miniLayers });
    var g2 = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.7);   // 가장자리 그늘 (G.Info.chartCanvas와 같다)
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(90,60,20,.35)'); cx.fillStyle = g2; cx.fillRect(0, 0, W, H);
    var ctx = hudEl.mini.getContext('2d');
    ctx.clearRect(0, 0, hudEl.mini.width, hudEl.mini.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cv, 0, 0, 568, 388);
  }
})(window.G = window.G || {});
