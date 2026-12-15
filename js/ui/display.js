/* 화면·글꼴 설정 (G.Display) — 2026-10-18 사용자 요청
   「32인치에서는 괜찮은데 27인치 모니터에서는 글씨가 깨져 보인다」
   ■ 까닭: 무대(1600×900)를 CSS transform: scale로 통째로 키우면, 브라우저가 글씨를 1600×900 크기로 그린 뒤 늘린다.
     4K(32인치·배율 150%)처럼 화소가 넉넉하면 티가 안 나지만, 27인치 FHD·QHD(배율 100~125%)에서는 가는 명조 획이 뭉개지고 들쭉날쭉해 보인다.
   ■ 고친 것
     ① 선명한 렌더링(기본): 무대를 CSS zoom으로 키운다 — 글씨가 화면의 실제 크기로 다시 짜여 또렷하게 그려진다. (예전 방식으로 되돌릴 수 있다)
     ② 글자 크기: DEFAULT(자동 — 모니터 크기·화소 밀도에 맞춤)와 제안값 몇 가지. 창·메뉴가 글씨와 함께 커진다 (#ui 층의 zoom — main.js fitUi)
     ③ 글꼴: DEFAULT(자동 — 화소가 넉넉하면 나눔명조, 아니면 획이 고른 본명조)와 고를 수 있는 글꼴 몇 가지
   ■ 이 기기(브라우저)에만 기억한다 — 저장 파일과 상관없다. localStorage: pu.uiSize · pu.font · pu.render · pu.keyHints · pu.wheelZoomLock
   설정 화면: 게임 안 「설정」(js/ui/info.js PAGES.menu)과 타이틀의 「화면·글꼴」 (js/scenes/title.js) — 둘 다 D.panel을 쓴다. */
(function (G) {
  'use strict';
  var D = G.Display = {};
  function get(k, def) {
    // 저장공간이 가득 차 쓰기만 실패할 수 있다. 이번에 고른 임시 설정을 이전 저장값보다 먼저 쓴다.
    if (D._mem && D._mem[k] != null) return D._mem[k];
    try { var v = window.localStorage.getItem(k); return v == null ? def : v; } catch (e) { return def; }
  }
  function put(k, v) {
    try { window.localStorage.setItem(k, v); if (D._mem) delete D._mem[k]; }
    catch (e) { (D._mem = D._mem || {})[k] = v; }
  }

  // ---------------------------------------------------------------- 글자 크기 (main.js의 UI_SIZES와 같은 열쇠)
  /* auto = 자동. 숫자는 창·글씨 배율 (1 = 1600×900 화면에서 짠 그대로) */
  D.SIZES = [
    { id: 'auto', label: '자동', note: '모니터 크기에 맞춤' },
    { id: 'small', label: '작게', k: 0.9 },
    { id: 'normal', label: '보통', k: 1 },
    { id: 'large', label: '조금 크게', k: 1.15 },
    { id: 'xlarge', label: '크게', k: 1.3 },
    { id: 'max', label: '아주 크게', k: 1.45 }
  ];

  // ---------------------------------------------------------------- 글꼴
  /* css: Google Fonts 주소 (고를 때만 읽는다) · stack: --serif 에 넣을 글꼴 묶음 */
  var GF = 'https://fonts.googleapis.com/css2?family=';
  D.FONTS = [
    { id: 'auto', label: '자동', note: '모니터에 맞춰 나눔명조·본명조 가운데 고른다' },
    { id: 'nanum', label: '나눔명조', note: '옛 책 같은 기본 글꼴', stack: "'Nanum Myeongjo', 'Noto Serif KR', 'Batang', '바탕', 'AppleMyungjo', serif" },
    { id: 'notoserif', label: '본명조', note: '획이 고르고 또렷한 명조', css: GF + 'Noto+Serif+KR:wght@400;500;700&display=swap', stack: "'Noto Serif KR', 'Nanum Myeongjo', 'Batang', '바탕', serif", weight: 500 },
    { id: 'gowun', label: '고운바탕', note: '굵고 부드러운 명조', css: GF + 'Gowun+Batang:wght@400;700&display=swap', stack: "'Gowun Batang', 'Nanum Myeongjo', 'Batang', serif" },
    { id: 'nanumgothic', label: '나눔고딕', note: '작은 글씨에 강한 고딕', css: GF + 'Nanum+Gothic:wght@400;700;800&display=swap', stack: "'Nanum Gothic', 'Malgun Gothic', '맑은 고딕', 'Apple SD Gothic Neo', sans-serif" },
    { id: 'notosans', label: '본고딕', note: '가장 또렷한 고딕', css: GF + 'Noto+Sans+KR:wght@400;500;700&display=swap', stack: "'Noto Sans KR', 'Malgun Gothic', '맑은 고딕', 'Apple SD Gothic Neo', sans-serif" }
  ];
  function fontById(id) { return D.FONTS.filter(function (f) { return f.id === id; })[0] || D.FONTS[0]; }
  D.fontPref = function () { var v = get('pu.font', 'auto'); return fontById(v).id; };
  /** 화면 1 CSS 화소(1600×900 기준)가 실제 화면 몇 점인가 — 무대 배율 × 화면 배율(DPR) × 글씨 배율 */
  D.density = function () { var g = G.Game || {}; return (g.scale || 1) * (window.devicePixelRatio || 1) * (g.uiZoom || 1); };
  /** DEFAULT 글꼴: 화소가 넉넉하면(4K·레티나) 나눔명조, 아니면(27인치 FHD·QHD) 획 굵기가 고른 본명조 */
  D.AUTO_SHARP = 1.8;
  D.fontNow = function () {
    var p = D.fontPref(), f = p !== 'auto' ? fontById(p) : fontById(D.density() >= D.AUTO_SHARP ? 'nanum' : 'notoserif');
    // 한국어가 아닌 언어: 그 언어의 글꼴을 앞에 두고, 아직 옮기지 못한 한국어 글은 고른 한국어 글꼴로 (js/core/i18n.js)
    var L = G.I18N && G.I18N.info(G.I18N.lang);
    if (L && L.font) return { id: 'lang-' + L.id, label: L.font.name || L.label, note: '', css: L.font.css, stack: L.font.stack + ', ' + f.stack, weight: 400, ko: f };
    return f;
  };
  var loaded = {};
  function loadCss(f) {
    if (f.ko) loadCss(f.ko);   // 한국어 글꼴도 함께 (아직 옮기지 못한 글)
    if (!f.css || loaded[f.id]) return;
    loaded[f.id] = true;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f.css; l.dataset.font = f.id;
    document.head.appendChild(l);
  }
  D.applyFont = function () {
    var f = D.fontNow(), root = document.documentElement;
    loadCss(f);
    root.style.setProperty('--serif', f.stack);
    root.style.setProperty('--body-weight', String(f.weight || 400));
    root.dataset.font = f.id;
    if (G.UI && G.UI.fitHud) setTimeout(function () { G.UI.fitHud(); }, 400);   // 글꼴 폭이 바뀌면 위 막대를 다시 맞춘다
  };
  D.setFont = function (id) { put('pu.font', fontById(id).id); D.applyFont(); };

  // ---------------------------------------------------------------- 렌더링 방식
  /* sharp: 무대를 CSS zoom으로 키운다 (글씨가 실제 크기로 다시 그려진다) · classic: 예전처럼 transform: scale */
  D.zoomOk = function () { try { return !!(window.CSS && CSS.supports && CSS.supports('zoom', '2')); } catch (e) { return false; } };
  D.render = function () { var v = get('pu.render', 'sharp'); return v === 'classic' || !D.zoomOk() ? 'classic' : 'sharp'; };
  D.setRender = function (v) { put('pu.render', v === 'classic' ? 'classic' : 'sharp'); if (G.Game && G.Game.fit) G.Game.fit(); };

  function applyKeyHints() {
    document.documentElement.classList.toggle('hide-key-hints', get('pu.keyHints', 'on') === 'off');
  }

  // 시야의 자물쇠와 설정 창에서 같은 값을 쓴다. 휠을 굴릴 때마다 저장소를 읽지 않는다.
  D.wheelZoomLocked = get('pu.wheelZoomLock', 'off') === 'on';
  function bindWheelLock(box) {
    box.checked = D.wheelZoomLocked;
    box.onchange = function () {
      D.wheelZoomLocked = box.checked;
      put('pu.wheelZoomLock', box.checked ? 'on' : 'off');
      G.U.$$('.wheel-zoom-lock').forEach(function (other) { other.checked = box.checked; });
    };
  }
  D.zoomCaption = function (cls) {
    var label = G.U.el('label', cls + ' zoom-lock',
      '<input class="wheel-zoom-lock" type="checkbox" aria-label="휠 확대·축소 잠금">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
      '<path d="M7 11V7a5 5 0 0 1 10 0v4"/><rect x="4" y="10" width="16" height="12" rx="2"/></svg><span>시야</span>');
    label.title = '휠 확대·축소 잠금';
    var box = label.querySelector('input');
    bindWheelLock(box);
    box.onkeydown = function (e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) box.click(); }
    };
    box.onclick = function () { box.blur(); };
    return label;
  };

  // ---------------------------------------------------------------- 설정 판 (게임 안 설정 · 타이틀 「화면·글꼴」)
  function opt(attr, val, on, label, title) { return '<div class="opt' + (on ? ' on' : '') + '" ' + attr + '="' + val + '"' + (title ? ' title="' + title + '"' : '') + '>' + label + '</div>'; }
  /** kv 칸(2열 그리드) 안에 넣을 HTML */
  D.panelHtml = function () {
    var g = G.Game || {}, size = g.uiSizePref ? g.uiSizePref() : 'auto', font = D.fontPref(), now = D.fontNow(), ren = D.render();
    var esc = G.U ? G.U.esc : function (s) { return s; };
    var I = G.I18N, lang = I ? I.lang : 'ko';
    var langRow = I ? '<div>언어 · Language</div><div><div class="opt-row">' + I.LANGS.map(function (l) {
      var ok = I.ready(l.id);
      return '<div class="opt' + (lang === l.id ? ' on' : '') + (ok ? '' : ' dim') + '" data-dlang="' + l.id + '" translate="no" title="' + (ok ? l.label : l.label + ' — 번역 준비 중 · in preparation') + '">' + l.label + (ok ? '' : ' <small>…</small>') + '</div>';
    }).join('') + '</div><small class="muted">이 기기에만 기억합니다. 바뀐 언어는 다시 그리는 화면부터 보입니다.</small></div>' : '';
    return langRow + '<label for="display-key-hints">단축키 표시</label><div><input id="display-key-hints" type="checkbox"' + (get('pu.keyHints', 'on') === 'off' ? '' : ' checked') + '></div>' +
      '<label for="display-wheel-lock">휠 확대·축소 잠금</label><div><input id="display-wheel-lock" class="wheel-zoom-lock" type="checkbox" aria-describedby="wheel-lock-help"> ' +
      '<small class="muted" id="wheel-lock-help">항해와 육상 탐험에서 휠만 잠급니다. ＋/－ 단추와 키, 두 손가락으로는 배율을 조절할 수 있습니다.</small></div>' +
      '<div>글자 크기</div><div><div class="opt-row">' + D.SIZES.map(function (o) { return opt('data-dsz', o.id, size === o.id, o.label, o.note || Math.round(o.k * 100) + '%'); }).join('') + '</div>' +
      '<small class="muted">지금 ' + Math.round((g.uiZoom || 1) * 100) + '% — 자동은 모니터 크기와 화소 밀도에 맞춰 정합니다. 창·메뉴도 함께 커지고 작아집니다 (이 기기에만 기억)</small></div>' +
      (now.ko ? '<div>글꼴</div><div><small class="muted">「' + now.label + '」 글꼴을 씁니다 (한국어 글꼴: ' + now.ko.label + ')</small></div>' : '<div>글꼴</div><div><div class="opt-row">' + D.FONTS.map(function (f) { return opt('data-dfont', f.id, font === f.id, f.id === 'auto' ? f.label : '<span style="font-family:' + esc(f.stack).replace(/"/g, '&quot;') + '">' + f.label + '</span>', f.note); }).join('') + '</div>' +
      '<small class="muted">지금 「' + now.label + '」 — ' + (font === 'auto' ? '화면이 촘촘하면 나눔명조, 27인치 일반 모니터처럼 성기면 획이 고른 본명조를 씁니다' : esc(now.note)) + '</small></div>') +
      (D.zoomOk() ? '<div>글씨 렌더링</div><div><div class="opt-row">' + opt('data-dren', 'sharp', ren === 'sharp', '선명하게') + opt('data-dren', 'classic', ren === 'classic', '예전 방식') + '</div>' +
        '<small class="muted">선명하게: 글씨를 모니터의 실제 크기로 다시 그립니다 (기본) · 예전 방식: 화면을 통째로 늘립니다</small></div>' : '');
  };
  /** 판의 단추에 일을 붙인다. redraw(): 판을 다시 그리는 함수 */
  D.bind = function (el, redraw) {
    var U = G.U;
    var keyHints = el.querySelector('#display-key-hints');
    keyHints.onchange = function () { put('pu.keyHints', keyHints.checked ? 'on' : 'off'); applyKeyHints(); };
    bindWheelLock(el.querySelector('#display-wheel-lock'));
    U.$$('[data-dsz]', el).forEach(function (o) { o.onclick = function () { if (G.Game.setUiSize) G.Game.setUiSize(o.dataset.dsz); D.applyFont(); redraw(); }; });
    U.$$('[data-dfont]', el).forEach(function (o) { o.onclick = function () { D.setFont(o.dataset.dfont); redraw(); }; });
    U.$$('[data-dren]', el).forEach(function (o) { o.onclick = function () { D.setRender(o.dataset.dren); D.applyFont(); redraw(); }; });
    U.$$('[data-dlang]', el).forEach(function (o) { o.onclick = function () {
      var id = o.dataset.dlang; if (!G.I18N || id === G.I18N.lang) return;
      if (!G.I18N.ready(id)) { if (G.UI && G.UI.toast) G.UI.toast(G.T('이 언어는 번역을 준비하는 중입니다.'), 'info', 3200); return; }
      G.I18N.set(id).then(function (ok) { if (!ok) return; D.langChanged = true; redraw(); });   // 아직 읽지 않은 언어면 읽은 뒤에 (js/lang/lazy.js)
    }; });
  };
  /** 타이틀에서 여는 「화면·글꼴」 창 */
  D.open = function () {
    var UI = G.UI;
    var win = UI.window({ title: '화면 · 글꼴', icon: 'gear', width: 860, html: '<div class="disp-panel"></div><div class="disp-sample"></div>', buttons: [{ label: '닫기', value: 1, cls: 'navy' }] });
    var el = win.content.querySelector('.disp-panel'), sm = win.content.querySelector('.disp-sample');
    function draw() {
      el.innerHTML = '<div class="kv" style="grid-template-columns:140px 1fr;align-items:center">' + D.panelHtml() + '</div>';
      sm.innerHTML = '<div class="sep"></div><div class="dlg-sample">바다는 넓고 우리의 배는 작다. 그래도 제독, 저 수평선 너머에 무엇이 있는지 보러 갑시다. 리스본 시장에서 후추 한 자루가 금화 서른 닢이랍니다.</div>';
      D.bind(el, draw);
    }
    draw();
    D.langChanged = false;
    return win.result.then(function (v) {   // 타이틀에서 언어를 바꿨으면 첫 화면을 다시 그린다
      if (D.langChanged && G.Game && G.Game.sceneName === 'title') G.Game.go('title');
      D.langChanged = false;
      return v;
    });
  };

  // 화면 배율(DPR)이 바뀌면(창을 다른 모니터로 옮기면) 다시 맞춘다 — resize가 오지 않는 브라우저도 있다
  function watchDpr() {
    if (!window.matchMedia) return;
    try {
      var mq = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
      var on = function () { if (G.Game && G.Game.fit) G.Game.fit(); D.applyFont(); watchDpr(); };
      if (mq.addEventListener) mq.addEventListener('change', on, { once: true }); else if (mq.addListener) mq.addListener(on);
    } catch (e) { /* 지원하지 않으면 resize만 */ }
  }
  D.init = function () { applyKeyHints(); D.applyFont(); watchDpr(); };
})(window.G = window.G || {});
