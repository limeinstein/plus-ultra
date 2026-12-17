/* 기기 성능에 맞춘 그리기(js/core/perf.js)를 파일판에서 검사한다.
   node tests/perf_auto_quality.cjs
   · 잰 그리기 속도 → 지도 판 배율·갱신 횟수·그림 효과 계획, 직접 고른 설정 우선
   · 실제 셰이더로 재는 fillCost가 육지 판과 그리기 상태를 건드리지 않는가
   · 초당 30번으로 그려도 이동 거리와 날짜가 같은가, 오래 느릴 때 한 단계씩만 낮추고 되올리지 않는가
   · 설정 창의 자동·빠름·보통 / 자동·가득·가볍게, 자동일 때 산·숲 미니어처 유지
   BROWSER_EXE로 브라우저, PLAYWRIGHT_CORE로 모듈 위치, SOFTWARE_GL=1로 그래픽 장치 없는 환경을 지정할 수 있다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const software = process.env.SOFTWARE_GL === '1';
  const browser = await chromium.launch(Object.assign(process.env.BROWSER_EXE ? { executablePath: process.env.BROWSER_EXE } : { channel: 'chrome' }, {
    args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--no-sandbox']
      : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--no-sandbox'] }));
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.setDefaultTimeout(240000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => {
        if (fn.name === 'loop') { window.gameFrame = fn; return 0; }
        return frame(fn);
      };
      try { localStorage.removeItem('plusultra_preferences'); localStorage.removeItem('pu.perfNote'); localStorage.removeItem('pu.perfFill'); } catch (e) { /* 파일판 저장소 */ }
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && window.gameFrame && !G.Loader.shown());
    const result = await page.evaluate(async () => {
      const g = G.Game, P = G.Perf, K = G.FX.perf, out = {};
      const s = g.state = G.State.newGame({ name: '성능 시험', nation: 'PT', job: 'explorer', age: 22, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.flags.prologue = true; Object.assign(s.settings, { music: 0, sound: 0, autosave: false });
      out.fresh = { res: s.settings.res, fx: s.settings.fx, autoRes: P.autoRes(), autoFx: P.autoFx(), measured: P.measured(), scale: P.worldScale(), lite: P.lite(), fps: P.fps() };
      await g.ensureGeo(); await g.prepareRenderer(); g.fit();
      const r = g.renderer, gl = r.gl, world = g.canvases().world, overlay = g.canvases().overlay;
      out.fullSize = [world.width, world.height, overlay.width, overlay.height];

      // 1. 실제 셰이더로 재기: 값이 나오고, 육지 판·가위·오류 상태가 그대로인가
      const v = g.warmView(s, 'sea');
      while (!r.prewarm(v, true)) await r.finish();
      await r.finish();
      const before = JSON.stringify(r.stats), front = r.caches[0], t0 = performance.now();
      const cost = r.fillCost(v, K.probe);
      out.probe = { cost, ms: performance.now() - t0, sameStats: before === JSON.stringify(r.stats), sameFront: front === r.caches[0], prepared: r.prepared(v),
        scissor: gl.isEnabled(gl.SCISSOR_TEST), glError: gl.getError(), ownEnsure: Object.prototype.hasOwnProperty.call(r, '_ensureCache') };

      // 2. 계획표: [100만 화소당 ms, 화소 수(백만), CSS 화소당 버퍼 화소]
      const stats = P.stats();
      out.plans = [[1.3, 1.44, 1], [1.37, 4.67, 1.5], [6.5, 2.07, 1], [19, 2.07, 1], [19, 1.05, 1], [69, 1.94, 2.625], [112, 1.94, 2.625], [230, 1.94, 2.625]].map(([fill, mp, density]) => {
        P.shape(mp, density); P.setFill(fill);
        return { fill, mp, scale: P.worldScale(), fps: P.fps(), lite: P.lite(), overlay: P.overlayScale() };
      });
      // 3. 직접 고른 설정이 먼저다
      P.shape(1.94, 2.625); P.setFill(69);
      s.settings.res = 1; s.settings.fx = 'full';
      out.manualFull = { scale: P.worldScale(), fps: P.fps(), lite: P.lite(), overlay: P.overlayScale(), slower: P.slower() };
      s.settings.res = 0.7; s.settings.fx = 'lite';
      out.manualFast = { scale: P.worldScale(), fps: P.fps(), lite: P.lite() };
      delete s.settings.res; delete s.settings.fx;

      // 4. 느린 기기로 정해지면 판 크기가 따라온다
      P.setFill(80); g.fit(); g.applyFx();
      out.slowPlan = P.stats();
      out.slowSize = [world.width, world.height, overlay.width, overlay.height]; out.slowLite = g.fxLite;
      // 자동으로 가볍게 할 때는 산·숲 미니어처를 그대로 두고, 직접 「가볍게」를 고르면 끈다
      out.art = { auto: G.FX.terrainWorld.enabled, autoShadows: G.FX.ship3d.shadows };
      s.settings.fx = 'lite'; g.applyFx(); out.art.lite = G.FX.terrainWorld.enabled;
      s.settings.fx = 'full'; g.applyFx(); out.art.full = G.FX.terrainWorld.enabled; out.art.fullShadows = G.FX.ship3d.shadows;
      delete s.settings.fx; g.applyFx(); out.art.back = G.FX.terrainWorld.enabled; out.art.backLite = g.fxLite;

      // 5. 초당 30번과 60번의 이동 거리·날짜
      const sea = G.Scenes.sea;
      let clock = performance.now(), updates = 0;
      const update = sea.update; sea.update = function (dt) { updates++; return update.call(this, dt); };
      sea.noRender = true;
      function sail(fill, seconds, frameMs) {
        P.setFill(fill); g.fit();
        s.loc = { mode: 'sea', lon: -25, lat: 33, heading: 0 };
        g.go('sea', { fresh: true }); sea.takeCourse(0);
        const st = sea.runtime(); st.speed = 1; st.tipScan = Infinity; st.npcs = []; st.dayAcc = -1e6;
        for (let i = 0; i < 30; i++) { clock += 1000 / 60; window.gameFrame(clock); }   // 속력이 붙을 때까지
        const from = s.loc.lon; updates = 0;
        for (let ms = 0; ms < seconds * 1000; ms += frameMs) { clock += frameMs; window.gameFrame(clock); }
        return { distance: s.loc.lon - from, updates, fps: P.fps(), steps: P.stats().steps, width: world.width };
      }
      out.fast = sail(1.3, 4, 1000 / 60);
      out.capped = sail(80, 4, 1000 / 60);

      // 6. 오래 느리면 한 단계씩만 낮추고, 되올리지 않는다
      // 60번으로 정해진 기기(배율 0.8)가 항해 중 오래 느려질 때: 그 장면에서는 판 크기를 바꾸지 않고 갱신 횟수만 줄인다
      const slow = sail(24, 0.1, 1000 / 60), widths = [world.width], sizes0 = [world.width, world.height, overlay.width, overlay.height].join();
      const fpsBefore = P.fps();
      for (let round = 0; round < 3; round++) {
        for (let ms = 0; ms < 40000; ms += 70) { clock += 70; window.gameFrame(clock); }
        widths.push(world.width);
      }
      const during = { same: sizes0 === [world.width, world.height, overlay.width, overlay.height].join(), fps: P.fps(), asked: P.stats().asked, steps: P.stats().steps, fpsBefore };
      // 다음 준비 화면에서 한 단계만 판 크기에 반영한다
      const settled = [];
      for (let round = 0; round < 5; round++) {
        const changed = P.settle(); g.fit();
        settled.push([changed, world.width, P.stats().steps]);
        for (let ms = 0; ms < 40000; ms += 70) { clock += 70; window.gameFrame(clock); }
        widths.push(world.width);
      }
      for (let ms = 0; ms < 20000; ms += 1000 / 60) { clock += 1000 / 60; window.gameFrame(clock); }   // 다시 빨라져도 그대로
      P.settle(); g.fit(); widths.push(world.width);
      out.steps = { widths, during, settled, steps: P.stats().steps, max: K.maxSteps, scale: P.worldScale(), start: slow.width };
      sea.update = update; sea.noRender = false;

      // 7. 설정 창
      G.UI.clearToasts && G.UI.clearToasts();
      G.Info.settings();
      const root = G.UI.modalRoot();
      const on = () => ({ res: [...root.querySelectorAll('[data-res].on')].map(e => e.dataset.res), fx: [...root.querySelectorAll('[data-fxq].on')].map(e => e.dataset.fxq),
        count: [root.querySelectorAll('[data-res]').length, root.querySelectorAll('[data-fxq]').length] });
      const click = sel => root.querySelector(sel).click();
      out.menu = [on()];
      click('[data-res="0.7"]'); out.menu.push({ ...on(), st: s.settings.res, auto: P.autoRes() });
      click('[data-res="1"]'); out.menu.push({ ...on(), st: s.settings.res, width: world.width });
      click('[data-fxq="full"]'); out.menu.push({ ...on(), st: s.settings.fx, lite: g.fxLite });
      out.remembered = JSON.parse(localStorage.getItem('plusultra_preferences') || '{}');
      click('[data-res="auto"]'); click('[data-fxq="auto"]');
      out.menu.push({ ...on(), res: s.settings.res, fxSetting: s.settings.fx, auto: P.autoRes() && P.autoFx(), lite: g.fxLite, onNow: on() });
      out.forgotten = JSON.parse(localStorage.getItem('plusultra_preferences') || '{}');
      out.text = P.describe();
      return out;
    });
    const { remembered, forgotten, ...brief } = result;
    console.log(JSON.stringify(brief));
    assert.deepEqual(errors, []);
    const r = result;
    assert.equal(r.fresh.res, undefined); assert.equal(r.fresh.fx, undefined);
    assert(r.fresh.autoRes && r.fresh.autoFx && !r.fresh.measured && r.fresh.scale === 1 && !r.fresh.lite && r.fresh.fps === 0, '재기 전에는 원래대로');
    assert(r.probe.cost > 0 && r.probe.sameStats && r.probe.sameFront && r.probe.prepared && !r.probe.scissor && r.probe.glError === 0 && !r.probe.ownEnsure, '재는 동안 육지 판과 그리기 상태 유지');
    const [fast, wide, mid, slowWide, slowSmall, phone, slowPhone, softwarePhone] = r.plans;
    for (const p of [fast, wide]) assert(p.scale === 1 && p.fps === 0 && !p.lite && p.overlay === 1, '빠른 기기는 그대로');
    assert(mid.scale < 1 && mid.scale >= 0.5 && mid.fps === 0 && mid.lite, '중간 기기는 60번을 지키며 줄인다');
    for (const p of [slowWide, phone, slowPhone, softwarePhone]) assert(p.scale < 1 && p.fps === 30 && p.lite && p.overlay >= 0.7 && p.overlay < 1, '느린 기기는 30번');
    assert(slowSmall.scale > slowWide.scale, '같은 기기라도 작은 화면은 덜 줄인다');
    assert(phone.scale >= slowPhone.scale && slowPhone.scale >= softwarePhone.scale && softwarePhone.scale >= 0.3, '하한');
    assert.deepEqual(r.manualFull, { scale: 1, fps: 0, lite: false, overlay: 1, slower: false });
    assert.deepEqual(r.manualFast, { scale: 0.7, fps: 0, lite: true });
    assert(r.slowSize[0] < r.fullSize[0] && r.slowSize[2] <= r.fullSize[2] && r.slowSize[0] < r.slowSize[2] && r.slowLite, '지도 판을 더 줄이고 배 판은 덜 줄인다');
    assert(Math.abs(r.slowSize[0] / r.fullSize[0] - r.slowPlan.scale) < 0.01);
    assert.deepEqual(r.art, { auto: true, autoShadows: false, lite: false, full: true, fullShadows: true, back: true, backLite: true }, '자동은 산·숲을 남기고 배 효과만 줄인다');
    assert.equal(r.fast.fps, 0); assert.equal(r.capped.fps, 30);
    assert(Math.abs(r.fast.updates - 240) <= 2 && Math.abs(r.capped.updates - 120) <= 2, '갱신 횟수 ' + r.fast.updates + ' / ' + r.capped.updates);
    assert(r.fast.distance > 0 && Math.abs(r.capped.distance / r.fast.distance - 1) < 0.01, '이동 거리 ' + r.fast.distance + ' / ' + r.capped.distance);
    const w = r.steps.widths;
    for (let i = 1; i < w.length; i++) assert(w[i] <= w[i - 1], '판 크기는 내려가기만 한다');
    assert(w[w.length - 1] < w[0] && r.steps.steps >= 1 && r.steps.steps <= r.steps.max);
    assert(r.steps.during.same && r.steps.during.fpsBefore === 0 && r.steps.during.fps === 30 && r.steps.during.asked === 1 && r.steps.during.steps === 0, '장면 도중에는 판 크기 그대로, 갱신 횟수만 30번');
    assert(w[1] === w[0] && w[2] === w[0] && w[3] === w[0], '느린 항해가 이어져도 장면 안에서는 그대로');
    assert(r.steps.settled[0][0] === true && r.steps.settled[0][1] < w[0] && r.steps.settled[0][2] === 1, '준비 화면에서 한 단계 반영');
    for (let i = 1; i < r.steps.settled.length; i++) assert(r.steps.settled[i][2] <= r.steps.settled[i - 1][2] + 1, '한 번에 한 단계');
    assert.deepEqual(r.menu[0].count, [3, 3]); assert.deepEqual(r.menu[0].res, ['auto']); assert.deepEqual(r.menu[0].fx, ['auto']);
    assert.deepEqual(r.menu[1].res, ['0.7']); assert.equal(r.menu[1].st, 0.7); assert.equal(r.menu[1].auto, false);
    assert.deepEqual(r.menu[2].res, ['1']); assert.equal(r.menu[2].width, r.fullSize[0]);
    assert.deepEqual(r.menu[3].fx, ['full']); assert.equal(r.menu[3].lite, false);
    assert.equal(r.remembered.res, 1); assert.equal(r.remembered.fx, 'full');
    assert.deepEqual(r.menu[4].onNow.res, ['auto']); assert.deepEqual(r.menu[4].onNow.fx, ['auto']); assert(r.menu[4].auto && r.menu[4].lite);
    assert(!('res' in r.forgotten) && !('fx' in r.forgotten), '자동으로 되돌리면 기기에 기억한 값도 지운다');
    assert(/자동/.test(r.text));
    console.log('통과 · 그리기 속도 측정, 기기별 계획, 직접 고른 설정 우선, 30/60번 같은 이동 거리, 한 방향 단계 낮춤, 설정 창');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
