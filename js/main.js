/* Main controller: boot, stage scaling, scene management, game loop, daily world updates. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var Game = { state: null, scene: null, sceneName: '', scenes: {}, time: 0 };
  G.Game = Game;
  G.Scenes = Game.scenes;

  var stage, worldCanvas, overlayCanvas, sceneCanvas, appliedResolution;
  Game.renderer = null;

  // ---------------------------------------------------------------- stage scaling
  function fit() {
    var w = window.innerWidth, h = window.innerHeight, view = G.Viewport;
    if (!w || !h) return;   // 숨은 창의 마지막 유효한 크기를 보존한다.
    var s = Math.min(w / 1600, h / 900);
    Game.scale = s;
    view.width = Math.round(w / s); view.height = Math.round(h / s);
    view.cx = view.width / 2; view.cy = view.height / 2;
    stage.style.width = w / s + 'px'; stage.style.height = h / s + 'px';
    // 두 모드 모두 가로·세로 배율이 같다. 선명 모드는 실제 크기로 글씨를 다시 그린다.
    var sharp = G.Display && G.Display.render() === 'sharp';
    Game.renderMode = sharp ? 'sharp' : 'classic';
    if (sharp) {
      stage.style.transform = ''; stage.style.zoom = s;
    } else {
      stage.style.zoom = ''; stage.style.transform = 'scale(' + s + ')';
    }
    document.documentElement.classList.toggle('stage-sharp', !!sharp);
    fitUi(s);
    resizeCanvases();
    if (G.Town && G.Town.redraw) G.Town.redraw();
    if (G.Display) G.Display.applyFont();
  }

  // ---------------------------------------------------------------- 글씨·창 크기 (UI QA 2026-10-11 #1)
  /* 창·메뉴·글씨는 UI 층의 배율로 키운다. 그 배율만큼 배치 너비와 높이를 나누면 그림과 같은 영역을 채운다.
     고른 크기는 이 브라우저에만 기억한다. */
  var UI_SIZES = { auto: 0, small: 0.9, normal: 1, large: 1.15, xlarge: 1.3, max: 1.45 };   // 이름표는 js/ui/display.js D.SIZES
  Game.UI_SIZES = UI_SIZES;
  Game.uiSizePref = function () {
    // 저장소를 막은 브라우저: 이번 판에 고른 크기(_uiSizeMem)를 먼저 — 설정 판이 늘 DEFAULT로 보이던 것 (QA 2026-10-23)
    if (Game._uiSizeMem && UI_SIZES[Game._uiSizeMem] != null) return Game._uiSizeMem;
    try { var v = window.localStorage.getItem('pu.uiSize'); if (v && UI_SIZES[v] != null) return v; } catch (e) { /* 저장소를 못 쓰면 자동 */ }
    return 'auto';
  };
  Game.setUiSize = function (v) {
    try { window.localStorage.setItem('pu.uiSize', v); } catch (e) { /* 이번 판에만 */ Game._uiSizeMem = v; }
    fit();
  };
  function uiZoomFor(s) {
    var p = Game._uiSizeMem || Game.uiSizePref(), z = UI_SIZES[p];
    // 자동(DEFAULT): 글씨가 1600×900에서 보던 크기의 92% 이상으로 보이게 키운다 (1280×720 → 1.15배 · 1024×768 → 1.3배까지)
    // 모니터의 화소 밀도도 본다 (2026-10-18): 본문(19px)이 실제 화면에서 24점 이상으로 그려지게 — 27인치 FHD(배율 100~125%)는 조금 키우고, 4K는 그대로
    if (!z) {
      var dpr = window.devicePixelRatio || 1;
      z = Math.max(1, Math.min(1.3, Math.max(0.92 / Math.max(0.05, s), Math.min(1.2, 24 / (19 * Math.max(0.05, s) * dpr)))));
    }
    return Math.round(z * 100) / 100;
  }
  function fitUi(s) {
    var z = uiZoomFor(s), ui = document.getElementById('ui');
    Game.uiZoom = z;
    if (!ui) return;
    ui.style.setProperty('--unz', (1 / z).toFixed(4));   // 1600×900에 맞춰 짠 온 화면 판(캐릭터 만들기)은 원래 크기로 되돌린다
    ui.style.setProperty('--create-portrait-zoom', Game.uiW() / 560);   // 세로 창의 제독 작성지는 한 단으로 읽는다.
    if (z > 1.001 || z < 0.999) {
      ui.style.zoom = z;
      ui.style.width = parseFloat(stage.style.width) / z + 'px'; ui.style.height = parseFloat(stage.style.height) / z + 'px';
      ui.style.right = 'auto'; ui.style.bottom = 'auto';
    } else {
      ui.style.zoom = ''; ui.style.width = ''; ui.style.height = ''; ui.style.right = ''; ui.style.bottom = '';
    }
    document.documentElement.classList.toggle('ui-zoomed', z > 1.001 || z < 0.999);
    if (UI.fitHud) UI.fitHud();
  }
  /** UI 층의 너비·높이 (UI 좌표) — 창·그림 상자를 가운데에 놓을 때 1600·900 대신 쓴다 */
  Game.uiW = function () { return G.Viewport.width / (Game.uiZoom || 1); };
  Game.uiH = function () { return G.Viewport.height / (Game.uiZoom || 1); };
  // 직접 고른 화질(settings.res) 또는 이 기기에 맞춰 정한 배율 (js/core/perf.js)
  function worldResolution() { return G.Perf ? G.Perf.worldScale() : (Game.state && Game.state.settings ? (Game.state.settings.res || 1) : 1); }
  function resizeCanvases() {
    var s = Game.scale || 1, dpr = window.devicePixelRatio || 1;
    var v = G.Viewport, longest = Math.max(v.width, v.height);
    var k = Math.min(2, s * dpr);
    var full = Math.min(k, 2880 / longest);
    if (G.Perf) G.Perf.shape(v.width * v.height * full * full / 1e6, full / s);
    var q = appliedResolution = worldResolution();
    function size(canvas, density) {
      var w = Math.max(1, Math.round(v.width * density)), h = Math.max(1, Math.round(v.height * density));
      // 세로 화면을 가로로 돌릴 때 긴 변 두 개로 중간 버퍼를 만들지 않는다.
      if (canvas.height > h) canvas.height = h;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
    }
    size(worldCanvas, Math.min(k * q, 2880 / longest));
    size(overlayCanvas, Math.min(k * (G.Perf ? G.Perf.overlayScale() : 1), 3200 / longest));
    Game.overlayScale = overlayCanvas.width / v.width;
  }
  Game.canvases = function () { return { world: worldCanvas, overlay: overlayCanvas, scene: sceneCanvas }; };
  Game.showLayers = function (world, overlay, scene) {
    if (!world && worldCanvas.style.display === 'block' && Game.renderer && Game.renderer.releaseSpare) Game.renderer.releaseSpare();
    worldCanvas.style.display = world ? 'block' : 'none';
    overlayCanvas.style.display = overlay ? 'block' : 'none';
    sceneCanvas.style.display = scene ? 'block' : 'none';
  };
  /** draw a full-screen painting onto the scene canvas */
  Game.setScene = function (img) {
    Game._sceneSrc = img || null;
    if (sceneCanvas.width !== 1600) sceneCanvas.width = 1600;
    var ctx = sceneCanvas.getContext('2d');
    ctx.clearRect(0, 0, 1600, 900);
    if (img) ctx.drawImage(img, 0, 0, 1600, 900);
  };
  Game.sceneCtx = function () { return sceneCanvas.getContext('2d'); };

  // ---------------------------------------------------------------- geo & renderer
  Game.geoReady = false;
  Game.ensureGeo = function () {
    if (Game.geoReady) return Promise.resolve();
    if (Game._geoPromise) return Game._geoPromise;
    Game._geoPromise = (async function () {
      await sleepFrame();
      await G.Geo.initAsync();
      if (G.Disc && G.Disc.spread) G.Disc.spread();   // 붙어 있는 발견물을 조금씩 떼어 놓는다 (systems/discovery.js)
      await sleepFrame();
      if (G.Nav) G.Nav.init();
      Game.geoReady = true;
    })().catch(function (err) { Game._geoPromise = null; throw err; });
    return Game._geoPromise;
  };
  Game.compileRenderer = function () {
    if (!Game.renderer) return G.WorldRenderer.compileAhead(worldCanvas);
  };
  Game.ensureRenderer = function () {
    if (Game.renderer) return true;
    try { Game.renderer = new G.WorldRenderer(worldCanvas); Game.rendererError = null; return true; }
    catch (e) {
      if (e.message !== 'WebGL2 not available') console.error(e);
      else if (!Game.rendererError) console.warn('[지도] WebGL2 연결 실패. 항해용 해안 지도를 준비합니다.');
      Game.rendererError = e.message; return false;
    }
  };
  // 브라우저가 복구 이벤트를 보내지 않을 때만 지도 캔버스를 교체한다. 장면·일지·음악은 그대로 둔다.
  async function replaceLostMap(old) {
    var canvas = worldCanvas.cloneNode(false), generation = old.stats.lost;
    try {
      canvas.width = canvas.height = 1;
      await G.WorldRenderer.compileAhead(canvas);
      if (!old.lost || Game.renderer !== old || old.stats.lost !== generation) return;
      canvas.width = worldCanvas.width; canvas.height = worldCanvas.height;
      canvas.style.cssText = worldCanvas.style.cssText;
      var next = new G.WorldRenderer(canvas);
      if (next.lost) throw new Error('새 지도 판을 준비하지 못했습니다.');
      worldCanvas.replaceWith(canvas);
      old.detach();
      worldCanvas = canvas; Game.renderer = next;
    } catch (err) {
      console.warn('[지도] 장치 복구 대기 중', err);
      if (Game.renderer === old && old.lost && old.stats.lost === generation) {
        old.retryAt = performance.now() + LP().restoreWaitMs;
        if (Game.sceneName === 'sea') {
          if (!old.backup) {
            Game.scene.runtime().paused = true;
            UI.toast('간이 해도로 전환했습니다. 위치를 확인한 뒤 항해를 재개하세요.', 'gear');
          }
          old.backup = true;
        } else UI.toast('그리기 장치를 아직 사용할 수 없어 지도 복구를 기다리고 있습니다.', 'gear');
      }
    }
  }
  var preparingRenderer = null;
  Game.prepareRenderer = function () {
    if (preparingRenderer) return preparingRenderer;
    if (Game.renderer && Game.renderer._warmed) return Promise.resolve(true);
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('low-motion');   // 운영체제의 「움직임 줄이기」
    // 그래픽 가속이 꺼진 PC: 첫 준비(셰이더 컴파일)가 몇 분 걸릴 수 있음을 한 번 알린다 (QA 2026-12-05)
    if (!Game.softwareWarned && G.WorldRenderer.softwareGL) {
      var sw = G.WorldRenderer.softwareGL(worldCanvas);
      if (sw) { Game.softwareWarned = true; document.documentElement.classList.add('low-motion'); console.warn('[준비] 소프트웨어 그리기: ' + sw); if (G.UI && G.UI.toast) G.UI.toast('그래픽 가속이 꺼져 있어 바다 그림 준비가 몇 분 걸릴 수 있습니다. 브라우저 설정에서 「하드웨어 가속」을 켜면 빨라집니다.', 'gear', 9000); }
    }
    preparingRenderer = Promise.all([Game.ensureGeo(), Game.compileRenderer()]).then(async function () {
      if (!Game.ensureRenderer()) return false;
      Game.renderer.warmShaders();
      await Game.renderer.finish();
      return true;
    }).catch(function (e) { console.warn('[준비] 바다 그림:', e); return false; })
      .finally(function () { preparingRenderer = null; });
    return preparingRenderer;
  };

  // ---------------------------------------------------------------- 미리 준비 (불러오는 그림이 떠 있는 동안)
  /* 지도 셰이더를 연결하는 동안 배와 장면 그림도 준비한다. 도시에서는 거리를 먼저 열고
     앞바다는 Game.prewarmCity가 맡는다. 바로 출항하면 같은 작업을 Game.prepare에서 이어받는다. */
  function sleepFrame() {
    return new Promise(function (resolve) {
      // 숨은 창에서 화면 갱신이 멎어도 일지 불러오기나 출항 준비를 끝낸다.
      var timer = setTimeout(function () { cancelAnimationFrame(frame); resolve(); }, 50);
      var frame = requestAnimationFrame(function () { clearTimeout(timer); setTimeout(resolve, 0); });
    });
  }
  /** 그 자리의 바다(또는 탐험) 화면 — 장면의 첫 화면과 같은 모양 */
  Game.warmView = function (s, kind) {
    s = s || Game.state; if (!s || !s.loc) return null;
    var l = s.loc, lon = l.lon, lat = l.lat, land = kind === 'land' || (kind == null && l.mode === 'land');
    if (l.mode === 'city' && G.CITY_DATA[l.city]) {
      var c = G.CITY_DATA[l.city], dock = c.dock || [c.lat, c.lon], sea = G.Nav && G.Nav.nearestSea ? G.Nav.nearestSea(dock[1], dock[0], 12) : null;
      lon = land || !sea ? c.lon : sea[0]; lat = land || !sea ? c.lat : sea[1];
    }
    if (lon == null || lat == null) return null;
    var res = s.settings && s.settings.res;
    return { lon: lon, lat: lat, zoom: land ? G.FX.party.zoom.start : G.FX.ship.zoom.start, time: 0, wind: [0.5, 0.3], cloud: 0.3, edge: 0.75, mode: 0, quality: land ? 1 : (res && res < 1 ? 0.5 : 1), cssWidth: G.Viewport.width };
  };
  /** 게임 상태가 정해진 뒤 첫 장면 전에 (Loader 가 떠 있는 동안) */
  Game.prepare = async function (s, destination) {
    s = s || Game.state;
    var LD = G.Loader;
    fit(); Game.applyFx();                          // 이 저장의 화질(settings.res)과 이 기기에 맞춘 값으로 캔버스 크기·효과를 맞춘 뒤에 그려 둔다
    var ps = [], fl = s && s.fleet;
    if (G.ShipSprite && fl) ps.push(G.ShipSprite.preload(fl.ships.map(function (sh) { return sh.type; }), 4000, true));
    if (destination !== 'sea' && s.loc && s.loc.mode === 'city' && G.Scenes.city && G.Scenes.city.preloadImages && G.CITY_DATA[s.loc.city]) ps.push(G.Scenes.city.preloadImages(G.CITY_DATA[s.loc.city]));
    var cap = ((G.FX && G.FX.loader) || {}).prepareMs || 5000;
    var art = Promise.race([Promise.all(ps), new Promise(function (r) { setTimeout(r, cap); })]);
    var city = s.loc && s.loc.mode === 'city' && G.CITY_DATA[s.loc.city];
    var openCity = destination === 'city' && city && !s.battle;
    if (LD) LD.text(openCity ? '도시 거리를 준비하는 중…' : '바다와 땅을 그릴 준비를 하는 중…');
    await sleepFrame();
    var shoreFrame, shoreView;
    function prepareShore() {
      if (Game.state !== s || !G.Scenes.sea || !G.Scenes.sea.prepareShore) return;
      try {
        if (!shoreView && Game.geoReady) shoreView = Game.warmView(s, 'sea');
        if (!shoreView || !G.Scenes.sea.prepareShore(shoreView)) shoreFrame = requestAnimationFrame(prepareShore);
      } catch (e) { console.warn('[준비] 항구 앞 지형:', e); }
    }
    // 셰이더와 배를 기다리는 동안만 작업한다. 남은 조각은 도시나 항해 화면에서 이어 그린다.
    if (s.loc && (s.loc.mode === 'sea' || (city && city.port))) shoreFrame = requestAnimationFrame(prepareShore);
    try {
      var mapReady = Game.prepareRenderer();
      if (G.VoyageFX && G.VoyageFX.preload) G.VoyageFX.preload();
      var onLand = s.loc && s.loc.mode === 'land';
      if (G.EventFx) G.EventFx.preload(onLand ? 'land' : 'sea');
      if (onLand && G.Party && G.Party.preloadSprites) G.Party.preloadSprites((s.loc.mount && s.loc.mount.id) || 'walk');
      if (G.Img && G.Img.prefetchCrew) G.Img.prefetchCrew();
      if (G.Ship3D && fl && (s.loc.mode === 'city' || s.loc.mode === 'sea')) {
        for (var i = 0; i < fl.ships.length && Game.state === s; i++) {
          try {
            if (G.Ship3D.voyageReady(fl.ships[i])) continue;
            await sleepFrame();
            while (Game.state === s && G.Ship3D.prewarmVoyage(fl.ships[i], i, true) === false) await sleepFrame();
          } catch (e) { console.warn('[준비] 선박 그림:', e); }
        }
      }
      if (openCity) {
        // 거리와 교역에는 해도 자료만 필요하다. 출항·탐험할 때는 지도 그리기까지 기다린다.
        await Game.ensureGeo();
      } else if (await mapReady) {
        try {
          var v = shoreView || Game.warmView(s), renderer = Game.renderer;
          var warmMap = async function () {
            if (v && !renderer.prepared(v)) {
              while (!renderer.prewarm(v, true)) { await renderer.finish(); await sleepFrame(); }
              await renderer.finish();
            }
          };
          await warmMap();
          // 이 기기의 그리기 속도를 한 번 재서 지도 판 크기를 맞춘다. 판 크기가 바뀌면 그 크기의 육지 판을 여기서 다시 준비한다.
          if (v && Game.state === s && G.Perf && G.Perf.probe(renderer, v)) {
            fit(); Game.applyFx();
            Game.perfNote = G.Perf.autoRes() && G.Perf.worldScale() < 1;
            await warmMap();
          }
          if (destination === 'sea' && Game.state === s && renderer.prepareSeaSpare) renderer.prepareSeaSpare();
        } catch (e) { console.warn('[준비] 바다 그림:', e); }
      }
      await art;
    } finally { if (shoreFrame != null) cancelAnimationFrame(shoreFrame); }
  };
  /** 첫 장면이 화면에 나왔나: 도시는 배경이 그려졌을 때, 바다·탐험은 몇 장면을 그린 뒤 */
  Game.sceneShown = function (ms) {
    var t0 = performance.now(), n = 0;
    return new Promise(function (res) {
      (function check() {
        n++;
        var still = Game._sceneSrc;
        var ok = Game.sceneName === 'city'
          ? (G.Town && G.Town.active() && !G.Town.hidden()) || (still && !still.classList.contains('img-wait'))
          : n > 3;
        if (ok || performance.now() - t0 > (ms || 8000)) return res();
        sleepFrame().then(check);
      })();
    });
  };
  var launchPreparing = 0;
  // 지도를 줄여 그리기로 정한 기기에는 한 번만 알린다 (기기에 기억)
  function perfNotice() {
    if (!Game.perfNote) return;
    Game.perfNote = false;
    try { if (window.localStorage.getItem('pu.perfNote') === '1') return; window.localStorage.setItem('pu.perfNote', '1'); } catch (e) { /* 저장소를 못 쓰면 이번 실행에 한 번 */ }
    UI.toast('이 기기의 그리기 속도에 맞춰 바다와 땅을 가볍게 그립니다. 설정의 「화질」·「그림 효과」에서 바꿀 수 있습니다.', 'gear', 8000);
  }
  /** 빠른 장면 전환은 그대로 보여 주고, 준비가 길면 불러오는 그림을 띄운다. */
  Game.launch = function (text, goFn, destination) {
    // 지도를 기다리는 동안 떠날 항구의 실내 그림이 배와 대원 그림을 밀어내지 않게 한다.
    if (Game.sceneName === 'city' && destination === 'sea' && G.Img.cancelPrefetch) G.Img.cancelPrefetch();
    if (!G.Loader) { goFn(); return Promise.resolve(); }
    var delay = (G.FX.loader || {}).launchDelayMs;
    // 항해 중 느려서 미뤄 둔 단계를 여기서 판 크기에 반영한다 (js/core/perf.js). 아래에서 불러오는 그림이 곧바로 뜬다.
    if (G.Perf && G.Perf.settle()) Game.perfNote = G.Perf.autoRes() && G.Perf.worldScale() < 1;
    // 그리는 판이 새 크기로 바뀌면 준비가 끝날 때까지 기존 장면 대신 불러오는 그림을 보여 준다.
    if (worldCanvas.style.display === 'block' && appliedResolution !== worldResolution()) delay = 0;
    return G.Loader.during(text || '항해를 준비하는 중…', async function () {
      launchPreparing++;
      try { await Game.prepare(Game.state, destination); } finally { launchPreparing--; }
      if (G.Loader && destination !== 'city') G.Loader.text('닻을 올리는 중…');
      goFn();
      await Game.sceneShown();
      perfNotice();
    }, { delayMs: delay });
  };
  /** 도시에 머무는 동안 그 항구 앞바다의 육지 판을 한 줄씩 그려 둔다 (출항·성문 밖 탐험이 멈칫하지 않게) */
  var pwTok = 0, gateVisit = null;
  Game.prewarmCity = function (c, destination) {
    if (!Game.state || !c) return;
    var land = destination === 'land';
    // 입항 직후 성문을 열었다면 뒤늦은 항구 준비가 탐험 지도를 덮어쓰지 않게 한다.
    if (!destination && gateVisit === Game.state.loc) return;
    gateVisit = land ? Game.state.loc : null;
    var tok = ++pwTok, state = Game.state, v = Game.warmView(state, land ? 'land' : 'sea'), ship = 0, holdFrom = Date.now();
    if (!v || document.hidden) return;
    function active() { return tok === pwTok && !launchPreparing && Game.sceneName === 'city' && Game.state === state && state.loc.city === c.id; }
    function schedule() {
      if (land) setTimeout(step, 0);
      else if (window.requestIdleCallback) window.requestIdleCallback(step);
      else setTimeout(step, 30);
    }
    function step(deadline) {
      if (!active() || !Game.renderer) return;
      if (Game.passingDays) { setTimeout(schedule, 60); return; }
      // 거리를 걷거나 넘기는 중, 방금 누르거나 움직인 직후에는 미룬다 — 배 모형·셰이더 준비 한 걸음(0.1~0.25초)이 걸음과 끌기를 끊지 않게.
      // 손을 계속 놀리는 사람도 있으니 한 걸음을 cityWarmHoldMs보다 오래 미루지는 않는다.
      var lf = G.FX.loader || {}, nowMs = Date.now();
      if (!land && (nowMs - (Game.lastInput || 0) < (lf.cityWarmQuietMs || 0) || (G.Town && G.Town.moving && G.Town.moving())) && nowMs - holdFrom < (lf.cityWarmHoldMs || 0)) { setTimeout(schedule, 120); return; }
      if (deadline && deadline.timeRemaining() < 4) { schedule(); return; }
      holdFrom = Date.now();
      try {
        if (!Game.renderer.prewarm(v, true)) { Game.renderer.finish().then(schedule); return; }
        if (land) return;
        if (G.Ship3D && ship < state.fleet.ships.length) {
          if (G.Ship3D.prewarmVoyage(state.fleet.ships[ship], ship, true) !== false) ship++;
          schedule();
        } else if (c.port && G.Scenes.sea && !G.Scenes.sea.prepareShore(v)) schedule();
      } catch (e) { console.warn('[준비] 항구 앞바다:', e); }
    }
    // 비동기로 연결 중인 셰이더에 곧장 LINK_STATUS를 묻지 않는다. 드라이버가 끝낼 때까지 도시 조작은 이어진다.
    Game.prepareRenderer().then(function (ok) {
      if (!ok || !active()) return;
      if (land && G.Scenes.land.landPoint) {
        var gate = G.Scenes.land.landPoint(v.lon, v.lat);
        v.lon = gate[0]; v.lat = gate[1];
      }
      schedule();
    });
  };

  // ---------------------------------------------------------------- scenes
  Game.go = function (name, arg) {
    gateVisit = null;
    previousTravelScene = null;
    if (Game.scene && Game.scene.exit) Game.scene.exit(name);   // 바다↔해전처럼 장면 사이에 이어져야 하는 날씨·소리를 위해 다음 장면을 알려 준다
    UI.clearScreen();
    if (name === 'title' || name === 'create') {
      // 타이틀의 모래사장은 별도 요소라서 그 아래 거리나 항해 미리보기 그림은 직접 지운다.
      Game.setScene(null);
      if (G.Ship3D) G.Ship3D.dispose();
    } else if (G.Ship3D && G.Ship3D.leaveWater && (Game.sceneName === 'sea' || Game.sceneName === 'battle') &&
             name !== 'sea' && name !== 'battle') G.Ship3D.leaveWater(name);
    Game.sceneName = name;
    if (G.Img && G.Img.enterScene) G.Img.enterScene();
    if (G.RecruitPoll && Game.state && ['city', 'sea', 'land', 'battle'].indexOf(name) >= 0) G.RecruitPoll.played();
    Game.applyFx();
    if (G.ShipSprite) G.ShipSprite.want(G.ShipSprite.fleetTypes(), true);   // 3D를 쓸 수 없을 때만 대체 배 그림을 미리 푼다
    Game.scene = Game.scenes[name];
    if (Game.scene && Game.scene.enter) {
      var result = Game.scene.enter(arg);
      if (name === 'sea') return result;
    }
  };
  // 여러 날을 정산하는 중에 같은 숙박·출항 단추를 다시 실행하지 않는다.
  ['click', 'pointerdown', 'keydown'].forEach(function (type) {
    window.addEventListener(type, function (event) {
      if (Game.passingDays) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, true);
  });
  Game.onKey = function (e) { return Game.scene && Game.scene.onKey ? Game.scene.onKey(e) === true : false; };

  var last = 0, frameClock = {}, previousTravelScene = null;
  document.addEventListener('visibilitychange', function () { previousTravelScene = null; });
  function LP() { return (G.FX && G.FX.loop) || { maxDt: 0.1 }; }
  // 144Hz에서도 60번을 고르게 나눈다. 지난 실제 시간은 loop의 dt로 모두 넘겨 날짜·이동 속도를 유지한다.
  // 늦은 장면을 한꺼번에 따라 그리지 않으며, 미니게임의 독립된 그림 반복에도 같은 기준을 쓴다.
  Game.frameDue = function (clock, t, fps) {
    var step = 1000 / (fps || LP().maxFps || 60);
    if (clock.next != null && t + 0.5 < clock.next) return false;
    clock.next = clock.next == null || t > clock.next + step ? t + step : clock.next + step;
    return true;
  };
  function loop(t) {
    // 느린 기기의 항해·탐험·해전은 초당 30번으로 고르게 그린다 (js/core/perf.js). 지난 실제 시간은 dt로 모두 넘긴다.
    var sn = Game.sceneName, slowFps = G.Perf && (sn === 'sea' || sn === 'land' || sn === 'battle') ? G.Perf.fps() : 0;
    if (!Game.frameDue(frameClock, t, slowFps)) { requestAnimationFrame(loop); return; }
    var raw = (t - last) / 1000 || 0; last = t;
    if (launchPreparing || Game.passingDays) { previousTravelScene = null; requestAnimationFrame(loop); return; }
    var name = Game.sceneName, travel = name === 'land' || name === 'sea' || name === 'battle';
    // 지도가 사라진 동안 함대나 탐험대가 보이지 않는 곳에서 움직이지 않게 한다.
    if (travel && Game.renderer && Game.renderer.lost) {
      previousTravelScene = null;
      var r = Game.renderer;
      if (r.notice !== r.stats.lost) {
        r.notice = r.stats.lost; r.retryAt = t + LP().restoreWaitMs; r.backup = false;
        UI.toast('지도를 다시 그리는 중입니다. 화면이 돌아올 때까지 잠시 멈춥니다.', 'gear');
      }
      if (!document.hidden && t >= r.retryAt) { r.retryAt = Infinity; replaceLostMap(r); }
      if (!r.backup || name !== 'sea') { requestAnimationFrame(loop); return; }
    }
    var K = LP(), dt = Math.min(K.maxDt, Math.max(0, raw));   // 오래 멈췄던 장면(탭 전환·무거운 일) 뒤에 배가 순간 이동하지 않게
    watchSpeed(raw, K);
    Game.time += dt;
    // 느린 프레임에서도 사용자가 고른 해상도를 유지한다. 버퍼 크기 왕복으로 생기는 끊김도 피한다.
    var pausedScene = UI.scenePaused && UI.scenePaused();
    var runtime = travel && Game.scene.runtime && Game.scene.runtime();
    var continuous = travel && !pausedScene && !document.hidden && !UI.busy() &&
      !(runtime && (runtime.busy || (name !== 'land' && runtime.paused)));
    var sceneDt = continuous && previousTravelScene === Game.scene && raw > dt && raw <= K.travelFrameLimit ? raw : dt;
    previousTravelScene = continuous ? Game.scene : null;
    if (!pausedScene && Game.scene && Game.scene.update) {
      try { Game.scene.update(sceneDt); } catch (e) { console.error(e); }
    }
    if (!pausedScene && G.Birds) { try { G.Birds.update(dt); } catch (e) { console.error(e); } }
    if (G.EraEnd && Game.state) { try { G.EraEnd.tick(); } catch (e) { console.error(e); } }   // 1701년 1월 1일 대항해시대의 끝 — 수명·이별보다 먼저 (js/systems/eraend.js)
    if (G.Life && Game.state) { try { G.Life.tick(); } catch (e) { console.error(e); } }
    if (G.DiscoveryGuides && Game.state) { try { G.DiscoveryGuides.tick(); } catch (e) { console.error(e); } }
    if (G.Mother && Game.state) { try { G.Mother.tick(); } catch (e) { console.error(e); } }   // 여성 제독: 산실로 옮기기 · 해산 (js/systems/motherhood.js)
    if (G.MateLeave && Game.state) { try { G.MateLeave.tick(); } catch (e) { console.error(e); } }
    if (G.Retainer && Game.state) { try { G.Retainer.tick(); } catch (e) { console.error(e); } }   // 가문의 가신: 맹세 · 실망 · 바다 위의 스승과 아이 (js/systems/retainer.js)
    if (G.Hell && Game.state) { try { G.Hell.tick(); } catch (e) { console.error(e); } }   // 헬 난이도: 제독·부하의 죽음, 계약을 어긴 옥살이 (js/systems/hell.js)
    if (G.FirstLove && Game.state) { try { G.FirstLove.tick(); } catch (e) { console.error(e); } }   // 소꿉친구는 첫사랑이었다 — 첫 항해·비밀·데이트·청혼 (js/systems/firstlove.js)   // 오래 함께한 부하와의 이별 (js/systems/mateleave.js)   // 생일 선물·수명이 다한 날 (js/systems/lifespan.js)
    if (G.Coven && Game.state) { try { G.Coven.tick(); } catch (e) { console.error(e); } }
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- HUD helpers
  // 윗줄 상태 표시 (도시·항해·육상 탐험마다 보이는 것이 다르다)
  var H = Game.hud = {};
  function dnDate(n) { return new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100); }
  /** 계약 남은 날: {text, warn, tip} */
  H.contract = function () {
    var S = Game.state, k = S && S.contract;
    if (!k) return { text: '없음', warn: false, tip: '맺은 계약이 없습니다.' };
    var cur = new Date(S.date.y, S.date.m - 1, S.date.d), left = Math.round((dnDate(k.due) - cur) / 86400000);
    var sp = G.SPONSOR && G.SPONSOR[k.sponsor], who = sp ? (G.Sponsor ? G.Sponsor.holderName(sp) : sp.title) : '';
    var what = k.small && G.Errand ? G.Errand.name(k) : k.circ ? '세계일주' : (G.DISC[k.disc] ? G.DISC[k.disc].name : '');
    var done = k.small && G.Errand ? G.Errand.done(k) : k.circ ? (G.Disc && G.Disc.foundByMe('circum')) : (G.Disc && G.Disc.foundByMe(k.disc));
    var tip = who + ' — 「' + what + '」 · 기한 ' + Math.floor(k.due / 10000) + '년 ' + (Math.floor(k.due / 100) % 100) + '월 ' + (k.due % 100) + '일' + (done ? ' · 찾았다 — 보고하러 가십시오' : '');
    if (left < 0) return { text: '기한 넘김 ' + (-left) + '일', warn: true, tip: tip };
    return { text: (done ? '✓ ' : '') + '남은 ' + U.num(left) + '일', warn: !done && left < 60, tip: tip };
  };
  /** 위도·경도: 천문판·육분의가 있어야(측량 2단계면 위도) 보인다 */
  H.lat = function () { var S = Game.state, l = S.loc; return R.hasTool('sextant') || R.hasTool('astrolabe') || R.skill('survey') >= 2 ? U.fmtLat(l.lat) : '? <small>(천문판)</small>'; };
  H.lon = function () { var S = Game.state, l = S.loc; return R.hasTool('sextant') ? U.fmtLon(l.lon) : '? <small>(육분의)</small>'; };
  /** 직위: 작위가 있으면 가장 높은 작위, 없으면 명성으로 부르는 이름 */
  H.title = function () { var t = G.Court && G.Court.best(), sl = G.Slave ? G.Slave.title() : '', fm = G.Princess ? G.Princess.title() : '', gv = G.Colony ? G.Colony.title() : '', pv = G.Court && G.Court.privateer && G.Court.privateer() ? '사략선장' : ''; var head = [gv, pv, sl, fm].filter(Boolean).join(' · '); return head ? head + (t ? ' · ' + t.ko : '') : t ? t.ko : R.fameTitle(Game.state.player.fame); };   // 노예 무역에 손을 대면 「노예 상인」, 왕녀와 혼인하면 「부마」가 먼저 붙는다   // 노예 무역에 손을 대면 「노예 상인」이 먼저 붙는다
  H.titleTip = function () { var t = G.Court ? G.Court.titles() : [], sl = G.Slave ? G.Slave.title() : ''; return (G.Court && G.Court.privateer && G.Court.privateer() ? '사략선장 (사략허가장을 지닌 동안 — 해적의 습격 −' + G.Court.pirateCutPct() + '%) — ' : '') + (sl ? sl + ' (노예를 사고판 이름 — 남은 ' + G.Slave.remain() + '일) — ' : '') + (G.Princess && G.Princess.title() ? '부마 (' + G.Princess.wifeRealm() + ' 왕실의 사위) — ' : '') + (t.length ? t.map(function (x) { return G.Court.fullName(x, true); }).join(' · ') + ' — ' : '') + R.fameTitle(Game.state.player.fame); };
  H.fameTip = function () { return G.Fame ? '통합 명성 = ' + G.Fame.text() : ''; };
  /* 언어 칸: 제독 본인 단계(밝은 금빛 ●)와 부관·통역 덕에 오른 단계(황동색 ●)를 나눠 보인다 —
     예전에는 일행 단계만 ●로 보여, 통역이 아랍어를 잘하면 본인은 기초인데도 ●●●로 보였다 (2026-11-11 피드백 — 후계자의 아랍어) */
  function langOwn(li) { var p = Game.state.player; return Math.min(3, (p.lg && p.lg[li]) || 0); }
  H.lang = function (c) {
    if (!c) return '';
    var cl = R.cityLang(c), lv = cl.lv || 0, own = Math.min(lv, langOwn(cl.li));   // 포르투갈어가 통하는 항구면 그 말로 (js/systems/treaty.js)
    return G.LANGS[cl.li] + ' <span class="dots">' + '●●●'.slice(0, own) + (lv > own ? '<b class="team">' + '●●●'.slice(0, lv - own) + '</b>' : '') + '○○○'.slice(0, 3 - lv) + '</span>';
  };
  H.langTip = function (c) {
    if (!c) return '';
    var cl = R.cityLang(c), lv = cl.lv || 0, own = langOwn(cl.li), who = null;
    if (lv > own && G.Tongues && G.Tongues.situation) { try { var sit = G.Tongues.situation({ li: cl.li }); who = sit && sit.mate ? sit.mate.name : null; } catch (e) { who = null; } }
    return '이 도시의 말과 제독 일행이 하는 수준 — 제독 본인 ' + G.LANG_LV[own] + (lv > own ? ' · 일행 ' + G.LANG_LV[lv] + ' (' + (who ? who + U.jx(who, '이/가') + ' 통역' : '부관·통역 덕') + ' — 황동색 점)' : '') +
      (cl.alt ? ' · 이 항구는 ' + G.LANGS[c.lang] + ' 대신 포르투갈어가 통한다 (' + G.Treaty.ptLang(c) + ')' : '');
  };
  H.gold = function () { return U.num(Game.state.player.gold) + '<small>닢</small>'; };
  H.date = function () { return U.fmtDate(Game.state.date); };
  /** 옛 저장에 규율 값이 없으면 새 함대의 기본값으로 표시한다. */
  H.discipline = function () {
    var f = Game.state.fleet || {}, n = Number(f.discipline);
    if (f.discipline == null || !isFinite(n)) n = 80;
    n = U.clamp(n, 0, 100);
    return { text: Math.round(n) + '%', warn: n < G.BALANCE.mutiny.discipline, tip: '선원 규율 — 낮아지면 불만과 반란의 위험이 커집니다.' };
  };
  /** 보급 일수와 위기 단계. 교역품으로 대신 먹고 마실 수 있는 양도 포함한다. */
  H.supply = function (kind, amount) {
    var f = Game.state.fleet, cargo = R.provisionCargo(kind), use = R.dailyUse();
    var stored = amount == null ? (f[kind] || 0) : amount;
    var base = f.crew > 0 ? Math.floor(stored / use + 1e-6) : 999;
    var days = f.crew > 0 ? Math.floor((stored + cargo) / use + 1e-6) : 999;
    var extra = Math.max(0, days - base), name = kind === 'food' ? '식량' : '물통';
    var state = days <= 0 ? '고갈' : days < 3 ? '위기' : days < 7 ? '부족' : '';
    return { days: days, storedDays: base, cargoDays: extra,
      tip: name + ' ' + base + '일' + (cargo ? ' + 교역품 대체분 ' + extra + '일 = 합계 ' + days + '일. 교역품을 팔면 대체분도 줄어듭니다.' : '. 교역품 대체분은 없습니다.'),
      text: (days >= 999 ? '—' : extra ? base + '+<small title="교역품 대체분">' + extra + '</small>일' : days + '일') + (state ? ' <small class="supply-state ' + (days < 3 ? 'crisis' : 'low') + '">' + state + '</small>' : ''), warn: days < 7 };
  };
  /** 도시에 있을 때: 날짜 · 도시·언어 · 위도·경도 · 피로·규율 · 계약 | 소지금 · 명성 · 직위 */
  Game.cityHud = function () {
    var S = Game.state, c = G.CITY_DATA[S.loc.city], f = S.fleet, k = H.contract(), discipline = H.discipline();
    var own = c && R.cityOwner ? R.cityOwner(c) : '';
    UI.hud.show([
      { k: 'date', icon: 'calendar', label: '날짜', text: H.date(), extra: Game.sceneName === 'city' && G.Scenes.city.clockControl() },
      { k: 'place', icon: 'castle', label: own ? '도시 · ' + own : '도시', text: c ? c.name : '' },
      { k: 'lang', icon: 'scroll', label: '언어', text: H.lang(c), tip: H.langTip(c) },
      { k: 'lat', icon: 'compass', label: '위도', text: c ? U.fmtLat(c.lat) : H.lat() },
      { k: 'lon', label: '경도', text: c ? U.fmtLon(c.lon) : H.lon() },
      { k: 'fat', icon: 'hourglass', label: '피로', text: Math.round(f.fatigue || 0) + '%' },
      { k: 'discipline', icon: 'shield', label: '규율', text: discipline.text, tip: discipline.tip },
      { k: 'contract', icon: 'seal', label: '계약', text: k.text, tip: k.tip },
      { grow: true },
      { k: 'gold', icon: 'coin', label: '소지금', text: H.gold() },
      { k: 'fame', icon: 'laurel', label: '명성', text: U.num(S.player.fame), tip: H.fameTip() },
      { k: 'title', icon: 'crown', label: '직위', text: H.title(), tip: H.titleTip() }
    ]);
    UI.hud.set('fat', Math.round(f.fatigue || 0) + '%', (f.fatigue || 0) > 60);
    UI.hud.set('discipline', discipline.text, discipline.warn);
    UI.hud.set('contract', k.text, k.warn);
  };
  Game.refreshHud = function () {
    var S = Game.state; if (!S) return;
    UI.hud.set('date', H.date());
    UI.hud.set('gold', H.gold());
    if (G.Fame) G.Fame.sync();   // 갈래의 합을 통합 명성에 맞춘다
    UI.hud.set('fame', U.num(S.player.fame)); UI.hud.tip('fame', H.fameTip());
    UI.hud.set('title', H.title()); UI.hud.tip('title', H.titleTip());
    var f = S.fleet || {};
    if (S.loc && S.loc.mode === 'sea') {
      var food = H.supply('food'), water = H.supply('water');
      UI.hud.set('food', food.text, food.warn); UI.hud.set('water', water.text, water.warn);
      UI.hud.tip('food', food.tip); UI.hud.tip('water', water.tip);
    }
    UI.hud.set('fat', Math.round(f.fatigue || 0) + '%', (f.fatigue || 0) > 60);
    var discipline = H.discipline(); UI.hud.set('discipline', discipline.text, discipline.warn); UI.hud.tip('discipline', discipline.tip);
    var k = H.contract(); UI.hud.set('contract', k.text, k.warn); UI.hud.tip('contract', k.tip);
    // 도시의 언어 칸: 세대 교체·말 공부·통역을 들이고 내보낸 뒤에도 바로 바뀌게 (예전에는 도시에 다시 들어와야 바뀌어, 선대의 ●●●가 남았다 — 2026-11-11 피드백)
    if (S.loc && S.loc.mode === 'city') { var lc = G.CITY_DATA[S.loc.city]; if (lc) { UI.hud.set('lang', H.lang(lc)); UI.hud.tip('lang', H.langTip(lc)); } }
    if (G.Info && G.Info.refreshFleetPanels) G.Info.refreshFleetPanels();
    Game.checkTitle();
  };
  /** 명성이 올라 부르는 이름이 바뀌면 축하해 준다 */
  Game.checkTitle = function () {
    var S = Game.state; if (!S || !S.player) return;
    var t = R.fameTitle(S.player.fame);
    if (!S.titleSeen) { S.titleSeen = S.titleBest = t; return; }
    if (t === S.titleSeen) return;
    var titles = G.BALANCE.fameTitleNames;
    // 한 번 오른 칭호는 기억한다(titleBest) — 명성이 경계 아래로 잠깐 내려갔다 다시 넘어도 같은 축하를 두 번 하지 않는다 (2026-11-06 연출 QA #B)
    if (!S.titleBest || titles.indexOf(S.titleBest) < titles.indexOf(S.titleSeen)) S.titleBest = S.titleSeen;
    if (titles.indexOf(t) > titles.indexOf(S.titleBest)) {
      S.titleBest = t;
      UI.toast('명성이 드높아졌다 — 이제 세상은 제독을 「' + t + '」' + U.jx(t, '이라/라') + ' 부른다!', 'laurel', 6500);
      G.State.log('「' + t + '」' + U.jx(t, '으로/로') + ' 불리게 되었다. (명성 ' + U.num(S.player.fame) + ')');
      if (G.Audio) G.Audio.sfx('discover');
    }
    S.titleSeen = t;
  };

  // ---------------------------------------------------------------- time
  /** advance world time by n days (in port / on land); returns list of messages */
  // 마지막 입력(키보드·마우스·터치)의 실제 시각 — 자리를 비웠는지 본다 (js/scenes/sea.js 멈춘 바다의 시간)
  Game.lastInput = Date.now();
  ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, function () { Game.lastInput = Date.now(); }, { passive: true, capture: true }); });
  /** 입력 없이 sec초가 지났는가 */
  Game.afk = function (sec) { return sec > 0 && Date.now() - (Game.lastInput || 0) > sec * 1000; };
  Game.timeStopped = function () {
    var s = Game.state;
    return !!((s.life && s.life.end) || (G.EraEnd && G.EraEnd.over(s)));
  };
  Game.daysUntilStop = function () {
    var s = Game.state, born = s.player.born, left = G.EraEnd ? G.EraEnd.daysLeft(s) : Infinity;
    if (Game.timeStopped()) return 0;
    var age = G.Life ? G.Life.maxAge() : Infinity;
    if (born && isFinite(age)) left = Math.min(left, U.dayIndex({ y: born.y + age, m: born.m, d: born.d }) - U.dayIndex(s.date));
    return Math.max(0, left);
  };
  function* daySteps(n, state) {
    var msgs = [];
    for (var i = 0; i < n; i++) {
      // 수명이 다한 날에서 멈춘다. 후계를 정하기 전에 남은 날의 급료·계약 기한을 처리하지 않는다.
      if (Game.state !== state || Game.timeStopped()) break;
      var m = Game.newDay(); if (m && m.length) msgs = msgs.concat(m);
      if (i + 1 < n) yield;
    }
    return msgs;
  }
  // 일반 호출은 소식 배열을 즉시 받고, 화면에서 기다릴 수 있는 호출은 시간 몫마다 양보한다.
  Game.passDays = function (n, sliced) {
    if (sliced) return passDaysSliced(n);
    var steps = daySteps(n, Game.state), part;
    do { part = steps.next(); } while (!part.done);
    return part.value;
  };
  // 긴 숙박·귀환에서도 날짜 순서, 월말 급료와 마지막 날의 소식을 그대로 이어 쓴다.
  var dayQueue = Promise.resolve(), dayJobs = 0;
  function passDaysSliced(n) {
    var state = Game.state;
    async function advance() {
      var steps = daySteps(n, state), until = performance.now() + G.FX.loop.workBudgetMs, part;
      while (!(part = steps.next()).done) {
        if (performance.now() >= until) {
          await sleepFrame();
          until = performance.now() + G.FX.loop.workBudgetMs;
        }
      }
      return part.value;
    }
    Game.passingDays = true;
    var result = (++dayJobs === 1 ? advance() : dayQueue.then(advance)).finally(function () {
      Game.passingDays = --dayJobs > 0;
    });
    dayQueue = result.catch(function () {});
    return result;
  }
  /** one day passes: world-level processing. returns array of notices */
  Game.newDay = function () {
    var S = Game.state; var out = [];
    if (G.EraEnd && G.EraEnd.over(S)) return out;   // 시대 종료일에서 세월이 멈춘다 — 끝 장면은 loop의 G.EraEnd.tick
    var prev = S.date;
    S.date = U.addDays(S.date, 1); S.day++;
    if (S.date.m !== prev.m) out = out.concat(G.World.newMonth());
    if (S.date.y !== prev.y) out = out.concat(G.World.newYear());
    out = out.concat(G.World.daily());
    if (G.EraEnd) out = out.concat(G.EraEnd.daily());
    if (G.Audio && G.Audio.daily) G.Audio.daily();   // 바다·뭍에서 지역이 바뀌면 음악도
    if (G.SongStory && G.SongStory.studyDay) G.SongStory.studyDay();
    if (G.Quest) out = out.concat(G.Quest.daily());
    if (G.YardResearch) out = out.concat(G.YardResearch.daily());
    // 스트레스는 피로 하나로 합쳤다: 옛 저장에 남은 스트레스는 절반을 피로에 더하고 지운다
    if (S.fleet && S.fleet.stress) { S.fleet.fatigue = U.clamp((S.fleet.fatigue || 0) + S.fleet.stress * 0.5, 0, 100); delete S.fleet.stress; }
    Game.checkTitle();
    // 소식은 보고서처럼 말고 이야기하듯 (【…】 머리표·줄표를 걷어 낸다 — js/ui/ui.js UI.tidyNews)
    if (UI.tidyNews) out.forEach(function (m) { if (m && typeof m.text === 'string') m.text = UI.tidyNews(m.text); });
    // 날짜를 넘기는 쪽이 역사 알림을 쓰지 않아도 실제 플레이 중의 소식은 기록한다.
    // 경쟁자의 발표는 바로 알리면서 기록함에도 남긴다.
    var history = out.filter(function (m) { return m && (m.history || m.rivalAnnouncement); });
    history.forEach(function (m) { if (!m.recordDate) m.recordDate = U.dateNum(S.date); });
    if (G.Records && Game.sceneName !== 'title' && Game.sceneName !== 'create') G.Records.addNews(history);
    return out;
  };

  // ---------------------------------------------------------------- boot
  Game.boot = function () {
    stage = document.getElementById('stage');
    if (G.Display) G.Display.init();
    worldCanvas = document.getElementById('world');
    overlayCanvas = document.getElementById('overlay');
    sceneCanvas = document.getElementById('scene');
    sceneCanvas.width = 1600; sceneCanvas.height = 900;
    UI.init();
    // 그림 장치 메모리가 모자라면 브라우저가 2D 캔버스의 내용도 지운다 — 되살아나면 배경 그림과 거리를 다시 그린다
    [sceneCanvas, overlayCanvas].forEach(function (cv) {
      cv.addEventListener('contextrestored', function () {
        if (Game._sceneSrc) Game.setScene(Game._sceneSrc);
        if (G.Town && G.Town.redraw) G.Town.redraw();
      });
    });
    fit();
    window.addEventListener('resize', fit);
    Game.go('title');
    requestAnimationFrame(loop);
  };
  Game.fit = fit;
  /* 그림 효과 (성능 점검 11번): settings.fx === 'lite' 이면 G.FX.lite 값을 덮어쓰고, 아니면 처음 값으로 돌린다. 장면을 바꿀 때·설정을 고를 때 부른다 */
  var fxFull = null;
  Game.applyFx = function () {
    var L = G.FX && G.FX.lite; if (!L) return;
    if (!fxFull) { fxFull = {}; Object.keys(L).forEach(function (grp) { fxFull[grp] = {}; Object.keys(L[grp]).forEach(function (k) { fxFull[grp][k] = G.FX[grp] ? G.FX[grp][k] : undefined; }); }); }
    var lite = G.Perf ? G.Perf.lite() : !!(Game.state && Game.state.settings && Game.state.settings.fx === 'lite');   // 직접 고른 값 또는 이 기기에 맞춘 값
    // 「자동」이 느린 기기에 맞춰 가볍게 할 때는 산·숲·바위 미니어처를 그대로 둔다(G.FX.perf.autoKeep). 직접 「가볍게」를 고른 때에만 끈다.
    var chosen = !!(Game.state && Game.state.settings && Game.state.settings.fx === 'lite');
    var mode = lite ? (chosen || !G.Perf ? 'lite' : 'auto') : 'full';
    if (Game.fxMode === mode) return;
    Game.fxMode = mode; Game.fxLite = lite;
    var keep = mode === 'auto' ? ((G.FX.perf || {}).autoKeep || []) : [], art = G.FX.terrainWorld && G.FX.terrainWorld.enabled;
    Object.keys(L).forEach(function (grp) { if (!G.FX[grp]) return; Object.keys(L[grp]).forEach(function (k) { G.FX[grp][k] = lite && keep.indexOf(grp) < 0 ? L[grp][k] : fxFull[grp][k]; }); });
    if (G.TerrainArt && G.TerrainArt.invalidate && art !== (G.FX.terrainWorld && G.FX.terrainWorld.enabled)) G.TerrainArt.invalidate();
  };
  // 느린 기기: 바다·해전·육지에서 오래 느리면 「가볍게」를 한 번 권한다 (자동으로 바꾸지는 않는다)
  var slowT = 0, slowAvg = 0;
  // 한두 번 늦은 장면이나 탭 이동은 제외한다. 해상도나 사용자 설정을 바꾸지 않고 원경의 작업량만 낮춘다.
  var frameAvg=0,steadyTime=0;
  function scenerySpeed(raw,K){
    var f=K.scenery;
    if(!f)return;
    if((Game.sceneName!=='sea'&&Game.sceneName!=='land')||document.hidden){
      frameAvg=steadyTime=0;Game.sceneryBusy=false;return;
    }
    if(raw<=0||raw>K.travelFrameLimit||UI.busy())return;
    raw=Math.min(raw,K.maxDt);
    frameAvg+=Math.min(1,raw/f.response)*(raw-frameAvg);
    if(!Game.sceneryBusy){
      if(frameAvg>f.reduceAt)Game.sceneryBusy=true;
    }else{
      steadyTime=frameAvg<f.recoverAt?steadyTime+raw:0;
      if(steadyTime>=f.recoverFor){Game.sceneryBusy=false;steadyTime=0;}
    }
  }
  var stepWait = 0;
  function watchSpeed(raw, K) {
    scenerySpeed(raw,K);
    var nm = Game.sceneName, s = Game.state, P = G.Perf, auto = P && P.autoRes();
    stepWait = Math.max(0, stepWait - Math.min(raw, 0.5));
    if (!s || !s.settings || (nm !== 'sea' && nm !== 'battle' && nm !== 'land') || UI.busy() || document.hidden || raw > 0.5) { slowT = 0; return; }
    slowAvg += (raw - slowAvg) * 0.05;
    slowT = slowAvg > (K.slowFrame || 0.045) ? slowT + raw : 0;
    // 「자동」: 오래 느리면(발열로 느려진 휴대폰 등) 한 단계를 요청한다. 이 장면에서는 갱신 횟수만 줄이고,
    // 지도·배 판의 크기는 다음 준비 화면(Game.launch)에서 줄인다. 장면 도중에 그림판을 새로 잡지 않는다.
    if (auto) {
      var pf = G.FX.perf || {};
      if (slowT > (pf.stepAfter || 8) && !stepWait) {
        slowT = 0; stepWait = pf.stepGap || 25;
        P.slower();
      }
      return;
    }
    if (Game.fxHinted || (s.settings.fx === 'lite' && s.settings.res < 1)) return;
    if (slowT > (K.slowFor || 15)) { Game.fxHinted = true; UI.toast('화면이 느립니다 — 설정의 「화질」과 「그림 효과」를 「자동」으로 고르면 이 기기에 맞춰 가볍게 그립니다.', 'gear', 9000); }
  }

  window.addEventListener('DOMContentLoaded', function () { Game.boot(); });
})(window.G = window.G || {});
