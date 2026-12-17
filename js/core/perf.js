/* 기기 성능에 맞춘 그리기 (G.Perf).
   · 항해·탐험·해전의 지도 셰이더는 화소마다 계산이 많아, 느린 그래픽 장치(저사양 휴대폰·내장 그래픽)에서는 화소 수가 곧 화면 갱신 시간이다.
   · 출항·탐험을 준비하는 동안(불러오는 그림 뒤) 이 기기에서 화소 100만 개를 그리는 시간을 실제 셰이더로 재서(js/world/renderer.js fillCost)
     지도 판 크기·그림 효과·갱신 횟수를 정한다. 빠른 기기는 원래 그대로 그린다.
   · 설정의 「화질」·「그림 효과」를 직접 고른 사람은 그 값을 그대로 쓴다. 「자동」(고르지 않은 상태)일 때만 맞춘다.
   · 규칙·속력·날짜·저장 형식과는 무관하다. 조정값은 js/data/seafx.js 의 G.FX.perf. */
(function (G) {
  'use strict';
  var P = G.Perf = {};
  var fill = null;        // 이 기기에서 잰 지도 화소 100만 개당 시간(ms). 아직 재지 않았으면 null
  var steps = 0;          // 판 크기에 반영된 단계 (이번 실행에서만)
  var asked = 0;          // 항해 중 오래 느려서 요청된 단계. 판 크기에는 다음 준비 화면에서 반영한다(P.settle)
  var plan = { scale: 1, fps: 0, lite: false, cost: 0 };
  var shape = { mp: 0, density: 1 };
  function K() { return (G.FX && G.FX.perf) || {}; }
  function settings() { var g = G.Game, s = g && g.state; return (s && s.settings) || null; }
  /** 「화질」을 직접 골랐으면 그 배율, 자동이면 null */
  P.manualRes = function () { var st = settings(), r = st && st.res; return typeof r === 'number' && r > 0 ? r : null; };
  P.autoRes = function () { return P.manualRes() == null; };
  P.autoFx = function () { var st = settings(); return !st || (st.fx !== 'full' && st.fx !== 'lite'); };
  function compute() {
    var k = K(), out = { scale: 1, fps: 0, lite: false, cost: 0 };
    if (fill == null || !(shape.mp > 0) || k.enabled === false) return out;
    var cost = out.cost = fill * shape.mp;
    // 지도 판이 이보다 작아지면 글씨 아래 그림이 지나치게 뭉개진다: CSS 화소당 버퍼 화소의 하한
    var floor = Math.min(1, Math.max(k.minScale || 0.3, (k.minDensity || 0.5) / Math.max(0.01, shape.density)));
    if (cost > (k.frame60 || 8)) {
      var s60 = Math.sqrt((k.frame60 || 8) / cost);
      if (s60 >= (k.keep60 || 0.6)) { out.scale = s60; out.lite = s60 < (k.liteBelow || 0.85); }
      else { out.scale = Math.max(floor, Math.min(1, Math.sqrt((k.frame30 || 15) / cost))); out.fps = k.slowFps || 30; out.lite = true; }
    }
    if (steps) {
      out.scale = Math.max(floor, out.scale * Math.pow(k.stepScale || 0.8, steps));
      out.fps = k.slowFps || 30; out.lite = true;
    }
    if (asked > steps) out.fps = k.slowFps || 30;   // 아직 판 크기에 반영하지 않은 단계: 갱신 횟수만 먼저 줄인다(새로 잡는 그림 메모리가 없다)
    out.scale = Math.max(floor, Math.min(1, Math.round(out.scale * 20) / 20));   // 5% 단위 — 작은 차이로 육지 판을 다시 그리지 않는다
    return out;
  }
  /** 지도 판의 모양이 정해질 때(창 크기·화소 밀도) main.js 가 부른다. mp: 배율 1일 때의 화소 수(백만), density: 그때 CSS 화소당 버퍼 화소 */
  P.shape = function (mp, density) { shape.mp = mp; shape.density = density; plan = compute(); return plan; };
  /** 지도 판에 곱할 배율: 직접 고른 화질 또는 자동으로 정한 값 */
  P.worldScale = function () { var m = P.manualRes(); return m != null ? m : plan.scale; };
  /** 배·항적을 그리는 2D 판의 배율. 지도보다 덜 줄인다 (배와 이름표가 먼저 읽힌다) */
  P.overlayScale = function () {
    if (!P.autoRes() || plan.scale >= 1) return 1;
    var k = K();
    return Math.max(k.overlayMin || 0.7, Math.min(1, (k.overlayBase || 0.5) + (k.overlayGain || 0.6) * plan.scale));
  };
  /** 「가볍게」 효과를 쓸까: 직접 고른 값이 먼저, 자동이면 이 기기의 계획 */
  P.lite = function () { var st = settings(); if (st && st.fx === 'lite') return true; if (st && st.fx === 'full') return false; return !!plan.lite; };
  /** 항해·탐험·해전의 갱신 횟수 상한. 0이면 G.FX.loop.maxFps 그대로 */
  P.fps = function () { return P.autoRes() ? plan.fps : 0; };
  P.measured = function () { return fill != null; };
  P.stats = function () { return { fill: fill, steps: steps, asked: asked, mp: shape.mp, density: shape.density, scale: plan.scale, fps: plan.fps, lite: plan.lite, cost: plan.cost, worldScale: P.worldScale(), overlayScale: P.overlayScale(), autoRes: P.autoRes(), autoFx: P.autoFx() }; };
  // 빠르다고 잰 기기는 그 값을 기억해 다음 실행의 준비 시간을 줄인다. 느리다고 잰 값은 기억하지 않고 실행마다 다시 잰다
  // (한 번 잘못 잰 값 때문에 멀쩡한 기기가 계속 흐리게 그리는 일이 없게).
  var KEY = 'pu.perfFill';
  function gpuName(renderer) {
    try { var gl = renderer.gl, e = gl.getExtension('WEBGL_debug_renderer_info'); return String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); }
    catch (err) { return ''; }
  }
  function fastEnough(cost) { return cost * shape.mp <= (K().frame60 || 8); }
  /** 준비 화면 뒤에서 한 번 잰다. 계획이 달라졌으면 true (부른 쪽이 판 크기를 다시 맞춘다) */
  P.probe = function (renderer, view) {
    if (fill != null || !renderer || !renderer.fillCost || K().enabled === false) return false;
    var name = gpuName(renderer), cost = null;
    try {
      var saved = JSON.parse(window.localStorage.getItem(KEY) || 'null');
      if (saved && name && saved.gpu === name && saved.fill > 0 && fastEnough(saved.fill)) return P.setFill(saved.fill);
    } catch (e) { /* 기억한 값이 없거나 저장소를 못 쓰면 잰다 */ }
    try { cost = renderer.fillCost(view, K().probe); } catch (e) { console.warn('[성능] 그리기 속도 측정:', e); }
    if (!(cost > 0)) return false;
    try { if (name && fastEnough(cost)) window.localStorage.setItem(KEY, JSON.stringify({ gpu: name, fill: Math.round(cost * 100) / 100 })); else window.localStorage.removeItem(KEY); } catch (e) { /* 이번 실행에만 */ }
    return P.setFill(cost);
  };
  P.setFill = function (cost) {
    var before = plan.scale + '|' + plan.fps + '|' + plan.lite;
    fill = cost > 0 ? cost : null; plan = compute();
    return before !== plan.scale + '|' + plan.fps + '|' + plan.lite;
  };
  function planKey() { return plan.scale + '|' + plan.fps + '|' + plan.lite; }
  /** 항해 중 오래 느릴 때 한 단계를 요청한다. 장면 도중에는 갱신 횟수만 줄이고, 지도·배 판의 크기는 바꾸지 않는다:
      느려진 기기에서 그림판을 새로 잡다가 그래픽 장치를 잃는 일을 피한다. 판 크기는 다음 준비 화면에서 P.settle 이 반영한다.
      한 장면에서 한 단계까지만 미뤄 둔다. 달라진 것이 없으면 false */
  P.slower = function () {
    var k = K();
    if (!P.autoRes() || k.enabled === false || asked > steps || asked >= (k.maxSteps == null ? 3 : k.maxSteps)) return false;
    if (fill == null) fill = (k.frame60 || 8) / Math.max(0.05, shape.mp || 1);   // 재지 못한 기기: 지금 크기가 겨우 맞는다고 보고 거기서부터 낮춘다
    var before = planKey();
    asked++; plan = compute();
    return before !== planKey();
  };
  /** 불러오는 그림 뒤에서 부른다(js/main.js Game.launch): 미뤄 둔 단계를 판 크기에 반영한다. 되올리지 않는다. 달라졌으면 true */
  P.settle = function () {
    if (asked <= steps) return false;
    var before = planKey();
    steps = asked; plan = compute();
    return before !== planKey();
  };
  /** 설정 창에 보이는 한 줄 */
  P.describe = function () {
    var a = P.autoRes(), f = P.autoFx();
    if (!a && !f) return '';
    if (fill == null) return '자동: 첫 항해나 탐험을 준비할 때 이 기기의 그리기 속도를 재서 맞춥니다.';
    var parts = [];
    if (a) parts.push(plan.scale >= 1 ? '지도를 원래 크기로' : '지도를 ' + Math.round(plan.scale * 100) + '% 크기로');
    if (f) parts.push(plan.lite ? '배 효과는 가볍게' : '효과는 가득');
    if (a && plan.fps) parts.push('초당 ' + plan.fps + '번');
    return '자동: 이 기기에서는 ' + parts.join(' · ') + ' 그립니다.';
  };
})(window.G = window.G || {});
