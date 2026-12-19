/* UI framework: HUD, promise-based dialogs, windows, choices, number input, toasts. */
(function (G) {
  'use strict';
  var U = G.U;
  var UI = {};
  G.UI = UI;
  var root, screenEl, modalRoot, toastEl, hudEl, fadeEl;
  var keyHandlers = [];

  // ---------------------------------------------------------------- keyboard bindings
  // 저장 파일마다 바꿀 수 있는 공통 키. code를 저장해 한글/영문 입력 상태와 무관하게 같은 물리 키를 쓴다.
  var KEY_DEFAULTS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', confirm: 'Enter', confirmAlt: 'Space', cancel: 'Escape', speedHalf: 'Backquote', speed1: 'Digit1', speed2: 'Digit2', speed3: 'Digit3', mouseFollow: 'ShiftLeft', chart: 'KeyM', seaLand: 'KeyL', seaFish: 'KeyF', seaSearch: 'KeyS', seaRain: 'KeyR', notebook: 'KeyN' };
  var KEY_ACTIONS = [
    { id: 'up', label: '위', desc: '메뉴 위 · 거리 건물 입장 · 바다/육상/해전 북쪽' },
    { id: 'down', label: '아래', desc: '메뉴 아래 · 바다/육상/해전 남쪽' },
    { id: 'left', label: '왼쪽', desc: '메뉴/거리 왼쪽 · 바다/육상/해전 서쪽' },
    { id: 'right', label: '오른쪽', desc: '메뉴/거리 오른쪽 · 바다/육상/해전 동쪽' },
    { id: 'confirm', label: '확정', desc: '선택 · 입항/도시 입장' },
    { id: 'confirmAlt', label: '확정 보조/정지', desc: '메뉴 선택 · 이동 중 정지' },
    { id: 'cancel', label: '취소', desc: '창 닫기 · 건물 나오기' },
    { id: 'speedHalf', label: '속도 ×0.5', desc: '바다·육상 탐험 배속 0.5 (천천히)' },
    { id: 'speed1', label: '속도 ×1', desc: '바다·육상 탐험 배속 1' },
    { id: 'speed2', label: '속도 ×2', desc: '바다·육상 탐험 배속 2' },
    { id: 'speed3', label: '속도 ×4', desc: '바다·육상 탐험 배속 4' },
    { id: 'mouseFollow', label: '마우스 따라가기', desc: '바다·육상 탐험에서 켬/끔 (기본 SHIFT — 왼쪽·오른쪽 모두)' },
    // 바다 하단 메뉴 단축키 (2026-11-22 베타 피드백 「해상에서 자주 사용하는 상륙은 단축키 같은 게 있으면」) — 예전 M·L·F는 e.key로 받아 한글 입력 상태에서 먹지 않았다.
    // 물리 키(code)로 받고 설정에서 바꾸거나 뺄 수 있게 한다. 하단 단추와 지도에는 현재 키를 보인다.
    { id: 'chart', label: '해도', desc: '바다·육상 탐험에서 해도 열기', optional: true },
    { id: 'seaLand', label: '상륙', desc: '바다에서 해안 가까이 있을 때 상륙', optional: true },
    { id: 'seaFish', label: '낚시', desc: '바다에서 낚시', optional: true },
    { id: 'seaSearch', label: '탐색', desc: '바다에서 배를 세운 뒤 주변 탐색', optional: true },
    { id: 'seaRain', label: '강수 대책', desc: '바다에서 비나 눈이 올 때 대책 고르기', optional: true },
    // 수첩 단축키 (2026-10-30 사용자 요청 「수첩 단축기 넣을 수 있게 해줘」) — optional: 「없음」으로 뺄 수 있다. 수첩 탭마다의 키는 js/ui/info.js 가 G.Keys.register로 더한다
    { id: 'notebook', label: '수첩', desc: '항해 수첩 열기·닫기 — 도시·바다·육상 탐험에서 「수첩」 단추가 보일 때', optional: true }
  ];
  function actionOf(id) { for (var i = 0; i < KEY_ACTIONS.length; i++) if (KEY_ACTIONS[i].id === id) return KEY_ACTIONS[i]; return null; }
  function isOptional(id) { var a = actionOf(id); return !!(a && a.optional); }
  function keySettings(s) {
    s = s || (G.Game && G.Game.state && G.Game.state.settings);
    if (!s) return KEY_DEFAULTS;
    var k = s.keys || (s.keys = {});
    Object.keys(KEY_DEFAULTS).forEach(function (id) {
      if (isOptional(id)) {
        // 뺄 수 있는 키는 「없음」('')도 지킨다. 옛 저장에 처음 더할 때 그 키를 이미 다른 동작이 쓰고 있으면 없음으로
        if (!(id in k)) { var d = KEY_DEFAULTS[id] || ''; k[id] = d && Object.keys(k).some(function (o) { return o !== id && k[o] === d; }) ? '' : d; }
      } else if (!k[id]) k[id] = KEY_DEFAULTS[id];
    });
    return k;
  }
  function eventCode(e) {
    if (e && e.code === 'NumpadEnter') return 'Enter';   // 숫자판 Enter도 Enter로 — 확정이 먹지 않던 것 (QA 2026-10-23)
    if (e && e.code) return e.code;
    var k = e && e.key;
    if (k === ' ') return 'Space';
    if (k === 'Esc') return 'Escape';
    if (/^[0-9]$/.test(k || '')) return 'Digit' + k;
    return k || '';
  }
  function keyIs(e, action) {
    var keys = keySettings(), code = eventCode(e);
    if (action === 'cancel' && code === 'Escape') return true;   // 취소 키를 바꿔도 Esc는 언제나 나가기
    if (keys[action] && code === keys[action]) return true;   // 「없음」('')인 동작은 어떤 키에도 맞지 않는다
    // 확정 키를 다른 키로 바꿨어도 숫자판 Enter는 확정으로 받는다 — 다른 동작이 Enter를 쓰지 않을 때만 (QA 2026-10-23)
    if (action === 'confirm' && e && e.code === 'NumpadEnter') return !Object.keys(keys).some(function (id) { return keys[id] === 'Enter'; });
    return false;
  }
  function keyLabel(code) {
    var names = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'ENTER', Space: 'SPACE', Escape: 'ESC', ShiftLeft: '왼쪽 SHIFT', ShiftRight: '오른쪽 SHIFT', Backquote: '`' };
    if (names[code]) return names[code];
    if (/^Digit[0-9]$/.test(code)) return code.slice(5);
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Numpad/.test(code)) return 'NUM ' + code.slice(6);
    return String(code || '').replace(/Left$/, ' (왼쪽)').replace(/Right$/, ' (오른쪽)');
  }
  // 단추 글 또는 아이콘을 다시 그려도 표가 남도록 단축키는 단추의 속성에 둔다.
  // 저장 설정의 동작 이름과 고정 키 코드를 함께 받을 수 있다.
  function paintKeyHint(el, keys) {
    var codes = [], labels = [];
    (el.dataset.keyActions || '').split(' ').forEach(function (id) {
      var code = id in KEY_DEFAULTS ? keys[id] : id;
      if (!code) return;
      // 거리·실내에서는 건물 명령이 같은 키를 먼저 받는다.
      if (el.closest('.town-medallions, .bld-notebook') && screenEl) {
        var letter = /^(?:Key([A-Z])|(?:Digit|Numpad)([0-9]))$/.exec(code);
        if (letter && screenEl.querySelector('.cmdmenu .cmd[data-shortcut="' + (letter[1] || letter[2]).toLowerCase() + '"]')) return;
      }
      var label = id === 'mouseFollow' && code === 'ShiftLeft' ? 'Shift' : keyLabel(code);
      var aria = /^(Key[A-Z]|Digit[0-9])$/.test(code) || code === 'Backquote' ? keyLabel(code) : code.replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, '$1');
      if (codes.indexOf(aria) >= 0) return;
      codes.push(aria); labels.push(label);
    });
    if (labels.length) {
      el.dataset.keyHint = labels.join(' / '); el.setAttribute('aria-keyshortcuts', codes.join(' '));
    } else {
      delete el.dataset.keyHint; el.removeAttribute('aria-keyshortcuts');
    }
  }
  UI.keyHint = function (el, actions) {
    if (actions) el.dataset.keyActions = actions;
    else delete el.dataset.keyActions;
    paintKeyHint(el, keySettings());
    return el;
  };
  function inputConfirmHint(field, button) {
    field.addEventListener('focus', function () { UI.keyHint(button, 'confirm'); });
    field.addEventListener('blur', function () { UI.keyHint(button, ''); });
  }
  function refreshKeyHints(settings) {
    if (!root || settings !== gameSettings()) return;
    var keys = keySettings(settings);
    root.querySelectorAll('[data-key-actions]').forEach(function (el) { paintKeyHint(el, keys); });
  }
  G.Keys = {
    actions: KEY_ACTIONS,
    defaults: function () { var o = {}; Object.keys(KEY_DEFAULTS).forEach(function (k) { o[k] = KEY_DEFAULTS[k]; }); return o; },
    ensure: keySettings,
    code: eventCode,
    is: keyIs,
    label: function (action, settings) { var c = keySettings(settings)[action]; return c ? keyLabel(c) : '없음'; },
    /** 키를 정한다. 그 키를 쓰던 동작과는 키를 맞바꾼다 — 단, 이쪽이 「없음」이면 꼭 있어야 하는 동작(방향·확정·취소…)의 키는 빼앗지 않는다.
        돌려주는 것: { ok, other(맞바꾼 동작), blocked(막은 동작) } */
    bind: function (settings, action, code) {
      var keys = keySettings(settings), old = keys[action] || '', other = null;
      Object.keys(keys).some(function (id) { if (id !== action && keys[id] === code) { other = id; return true; } return false; });
      if (other && !old && !isOptional(other)) return { ok: false, blocked: other };
      keys[action] = code;
      if (other) keys[other] = old;
      refreshKeyHints(settings);
      return { ok: true, other: other };
    },
    /** 뺄 수 있는 동작의 키를 「없음」으로 */
    clear: function (settings, action) { if (!isOptional(action)) return false; keySettings(settings)[action] = ''; refreshKeyHints(settings); return true; },
    optional: isOptional,
    action: actionOf,
    /** 다른 파일이 동작을 더한다 (수첩 탭 바로가기 — js/ui/info.js). {id, label, desc, group, def('' = 없음)} — 늘 뺄 수 있는 동작 */
    register: function (a) {
      if (!a || !a.id || actionOf(a.id)) return;
      a.optional = true; KEY_ACTIONS.push(a); KEY_DEFAULTS[a.id] = a.def || '';
    },
    reset: function (settings) { settings.keys = this.defaults(); refreshKeyHints(settings); return settings.keys; }
  };

  // ---------------------------------------------------------------- 마우스 따라가기 · 조작 감도 (바다·육상 탐험)
  // 마우스 따라가기는 기본 끔(s.settings.mouseFollow — 옛 저장에는 없으니 끔). 켜면 가려는 쪽을 한 번 눌러야 따라가기 시작하고,
  // 그 뒤로는 마우스를 옮기는 대로 뱃머리·발걸음이 돈다. 끄면 누른 곳까지 간다(예전처럼).
  var SENS_DEF = { seaDeadPx: 50, landDeadPx: 40, seaTurn: 1.5, landTurn: 3.5, deadDeg: 6, arrowK: 1, leadK: 1 };
  function gameSettings() { var g = G.Game && G.Game.state; return g && g.settings; }
  G.Ctrl = {
    follow: function () { var st = gameSettings(); return !!(st && st.mouseFollow); },
    setFollow: function (v) { var st = gameSettings(); if (st) { st.mouseFollow = !!v; if (G.State) G.State.rememberSettings(st); } },
    /** 켬/끔을 바꾸고 알린다. 바뀐 값을 돌려준다 */
    toggle: function () {
      var v = !this.follow(); this.setFollow(v);
      var k = keyLabel(keySettings().mouseFollow).replace(/^(왼쪽|오른쪽) /, '');
      UI.toast(v ? '마우스 따라가기 켬 — 가려는 쪽을 한 번 누르면, 그 뒤로는 마우스를 옮기는 대로 방향을 틉니다 (' + k + '로 끔)'
                 : '마우스 따라가기 끔 — 누른 곳까지 갑니다 (' + k + '로 켬)', 'target', 4200);
      return v;
    },
    /** 마우스 따라가기 단축키인가 (기본 왼쪽 SHIFT면 오른쪽 SHIFT도 받는다 · 누르고 있는 동안 되풀이되는 신호는 무시) */
    isToggleKey: function (e) {
      if (!e || e.repeat) return false;
      var c = eventCode(e), b = keySettings().mouseFollow;
      return c === b || (b === 'ShiftLeft' && c === 'ShiftRight');
    },
    sensId: function () { var st = gameSettings(), v = st && st.ctrlSens; return v === 'slow' || v === 'fast' ? v : 'normal'; },
    /** 항구·성문 곁을 지날 때: 'notify' 알림만(기본 — 창을 띄우지 않고 Enter·단추로 들어간다) · 'stop' 멈춰 섰을 때만 묻기 · 'ask' 언제나 묻기(예전) */
    portAsk: function () { var st = gameSettings(), v = st && st.portAsk; return v === 'stop' || v === 'ask' ? v : 'notify'; },
    /** 맞바람 지그재그 (자동항해·침로 · js/scenes/sea.js move): 'off' 곧게(기본 — 다가가는 빠르기는 지그재그와 같다) · 'open' 먼바다에서만 · 'on' 언제나(예전) */
    tackMode: function () { var st = gameSettings(), v = st && st.tackMode; return v === 'open' || v === 'on' ? v : 'off'; },
    sens: function () { var B = (G.BALANCE || {}).ctrlSens || {}; return B[this.sensId()] || B.normal || SENS_DEF; },
    /** 단추의 모양 (켬이면 빛난다) */
    paintButton: function (b) {
      if (!b) return; var on = this.follow(), key = keySettings().mouseFollow;
      if (b._on === on && b._followKey === key) return;
      b._on = on; b._followKey = key; b.classList.toggle('on', on);
      b.innerHTML = G.icon('mouse');
      b.title = '마우스 따라가기 ' + (on ? '켜짐: 가려는 쪽을 한 번 누르면 그 뒤로는 마우스를 옮기는 대로 방향을 틉니다' : '꺼짐: 누른 곳까지 갑니다') + ' — 단축키 ' + keyLabel(key);
      b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', String(on));
    },
    /** 하단 메뉴가 화면보다 넓으면(작은 화면 · 큰 글씨 · 긴 항구 이름) 통째로 줄여 넣는다 */
    fitBar: function (bar) {
      if (!bar || !bar.parentNode) return;
      // 바다·뭍 화면이 6프레임마다 불러 너비를 다시 재던 것 — 단추 글·보임·창 크기가 그대로면 건너뛴다 (QA 2026-10-23)
      var sig = window.innerWidth + 'x' + window.innerHeight + '|' + (document.fonts ? document.fonts.status : '') + '|' + bar.parentNode.style.zoom;
      for (var ci = 0; ci < bar.children.length; ci++) { var ch = bar.children[ci]; sig += '|' + ch.style.display + ':' + ch.className + ':' + ch.textContent; }
      if (bar._sig === sig) return;
      bar.style.width = '';
      var pw = bar.parentNode.clientWidth, style = getComputedStyle(bar), w = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 4;
      var shown = 0;
      Array.prototype.forEach.call(bar.children, function (ch) { var cs = getComputedStyle(ch); if (cs.display === 'none') return; w += Math.max(ch.offsetWidth, ch.scrollWidth) + (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0); shown++; });
      w += Math.max(0, shown - 1) * (parseFloat(style.columnGap) || 0);
      w = Math.max(w, bar.offsetWidth); if (!pw || !w) return;
      bar.style.width = Math.ceil(w) + 'px';
      bar._sig = sig;
      var k = w > pw - 16 ? Math.round((pw - 16) / w * 1000) / 1000 : 1;
      if (bar._k === k) return; bar._k = k;
      bar.style.transformOrigin = '50% 100%'; bar.style.transform = k < 1 ? 'translateX(-50%) scale(' + k + ')' : '';
    }
  };

  /* 전체 화면 (UI.fs, 2026-10-17)
     브라우저의 F11 전체 화면은 마우스를 맨 위로 올리면 브라우저의 탭·주소창이 내려온다 — 브라우저 기능이라 게임이 막을 수 없다.
     게임이 직접 켜는 웹 전체 화면(requestFullscreen)에서는 내려오지 않는다. 그래서 F11을 누르면 이쪽으로 켜고 끈다(설정 창에도 단추).
     크롬·엣지에서는 Esc를 게임이 그대로 쓰도록 키보드를 잡아 둔다(navigator.keyboard.lock) — 전체 화면을 끄려면 F11이나 Esc를 길게.
     게임이 다른 페이지 안에 들어 있어 전체 화면을 허락받지 못했으면(아티팩트 등) F11은 브라우저에 그대로 맡긴다. */
  var FS = UI.fs = {};
  FS.on = function () { return !!(document.fullscreenElement || document.webkitFullscreenElement); };
  FS.can = function () { var d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen) && document.fullscreenEnabled !== false && document.webkitFullscreenEnabled !== false; };
  FS.locked = false;
  function fsLock() {
    FS.locked = false;
    try { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['Escape', 'F11']).then(function () { FS.locked = true; }, function () {}); } catch (e) { /* 키보드를 잡지 못하는 브라우저 */ }
  }
  FS.enter = function () {
    var d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
    if (!f || !FS.can()) return Promise.resolve(false);
    try { return Promise.resolve(f.call(d, { navigationUI: 'hide' })).then(function () { fsLock(); return true; }, function () { return false; }); }
    catch (e) { return Promise.resolve(false); }
  };
  FS.exit = function () {
    try { if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch (e) { /* */ }
    FS.locked = false;
    var f = document.exitFullscreen || document.webkitExitFullscreen;
    return f && FS.on() ? Promise.resolve(f.call(document)).catch(function () {}) : Promise.resolve();
  };
  FS.toggle = function () { return FS.on() ? FS.exit() : FS.enter(); };
  // F11: 브라우저 전체 화면 대신 게임 전체 화면 (다른 키 처리보다 먼저)
  window.addEventListener('keydown', function (e) {
    if ((e.key === 'F11' || e.code === 'F11') && !e.repeat && FS.can()) { e.preventDefault(); e.stopPropagation(); FS.toggle(); }
  }, true);
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) {
    document.addEventListener(ev, function () {
      if (FS.on()) setTimeout(function () { if (FS.on() && UI.toast) UI.toast('전체 화면 — 끄려면 F11' + (FS.locked ? ' 또는 Esc를 길게' : ' 또는 Esc'), 'info', 3200); }, 250);
      else { try { if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch (e) { /* */ } FS.locked = false; }
      document.dispatchEvent(new CustomEvent('pu-fullscreen', { detail: { on: FS.on() } }));
    });
  });

  UI.init = function () {
    root = document.getElementById('ui');
    var dialogStyle = G.FX && G.FX.dialogPanel;
    if (dialogStyle) {
      root.style.setProperty('--dialog-name-width', dialogStyle.nameWidth + 'px'); root.style.setProperty('--dialog-name-height', dialogStyle.nameHeight + 'px'); root.style.setProperty('--dialog-name-lift', dialogStyle.nameLift + 'px');
      if (G.Img && G.Img.prefetchKeys) G.Img.prefetchKeys(['ui/dialogue/panel', 'ui/dialogue/nameplate', 'ui/dialogue/button']);
    }
    screenEl = U.el('div', 'layer'); screenEl.id = 'screen'; screenEl.style.pointerEvents = 'none';
    root.appendChild(screenEl);
    hudEl = U.el('div', 'hud wood hidden'); root.appendChild(hudEl);
    modalRoot = U.el('div', 'layer'); modalRoot.style.pointerEvents = 'none'; modalRoot.style.zIndex = 60; root.appendChild(modalRoot);
    toastEl = U.el('div', 'toasts'); root.appendChild(toastEl);
    fadeEl = U.el('div', 'fade-black'); root.appendChild(fadeEl);
    // 창이 열리고 닫히거나 바다·도시가 바뀌면 떠 있는 알림도 그 장면의 자리로 옮긴다 (알림 정리 2026-11-01)
    if (window.MutationObserver) { var zmo = new MutationObserver(function () { if (UI.foldNotices) UI.foldNotices(); if (UI.noticeZone && toastEl.children.length) UI.noticeZone(); }); zmo.observe(modalRoot, { childList: true }); zmo.observe(root, { attributes: true, attributeFilter: ['class'] }); zmo.observe(toastEl, { childList: true }); }
    if (G.HudPin) G.HudPin.pin(toastEl, 'notices', '알림', { reset: false, layout: noticeLayout, enabled: noticeMovable });
    if (window.ResizeObserver) { var nro = new ResizeObserver(function () { if (toastEl.children.length) setZone(); }); nro.observe(root); nro.observe(toastEl); }
    // 상태판을 펼치거나 접으면 알림도 그 아래의 빈 공간을 다시 찾는다.
    root.addEventListener('pointerover', noticeStatusChanged);
    root.addEventListener('pointerout', noticeStatusChanged);
    document.addEventListener('keydown', function (e) { if (routeKey(e)) e.preventDefault(); });
    // 우클릭은 Esc와 같은 "돌아간다" 입력이다. 선택 대화에서는 떠나고, 창은 닫고,
    // 건물 기본 메뉴에서는 그 건물을 나온다. 아무도 받지 않은 우클릭은 브라우저 메뉴를 그대로 둔다.
    document.addEventListener('contextmenu', function (e) {
      var cancelCode = keySettings().cancel;
      var cancel = { key: cancelCode === 'Space' ? ' ' : cancelCode, code: cancelCode, target: e.target, repeat: false, originalEvent: e };
      if (routeKey(cancel) || UI.busy()) e.preventDefault();
    });
  };
  // 설명은 해당 메뉴의 하단에서만 펼친다. 항목 선택기는 구매·식사·전투 명령을 실행하지 않는다.
  UI.summaryAttrs = function (label, lines) {
    var text = [].concat(lines || []).filter(Boolean).map(function (line) { return G.I18N.tx(String(line)); }).join('\n');
    return ' data-summary-label="' + U.esc(G.I18N.tx(label)) + '" data-summary-text="' + U.esc(text) + '"';
  };
  UI.summaryNote = function (label, lines) {
    return '<span hidden' + UI.summaryAttrs(label, lines) + '></span>';
  };
  UI.selectionSummary = function (scope, slot, opts) {
    opts = opts || {};
    var panel = U.el('details', 'selection-summary'), heading = U.el('summary', '', U.esc(G.T(opts.label || '선택 요약')));
    var body = U.el('div', 'selection-summary-body'), picker = U.el('select'), description = U.el('div', 'selection-description');
    picker.setAttribute('aria-label', G.T(opts.label || '선택 요약'));
    panel.appendChild(heading); panel.appendChild(body); body.appendChild(picker); body.appendChild(description);
    slot.insertBefore(panel, opts.before || null);
    var action = null, rows = [], current = opts.initial ? scope.querySelector(opts.initial) : null;
    if (opts.action) {
      action = body.appendChild(U.el('button', 'btn small', U.esc(G.T(opts.action.label))));
      action.type = 'button'; action.onclick = function () { if (current) opts.action.run(current); };
    }
    // 기존 창이 동적으로 만든 항목의 title도 같은 요약에 모은다. 아이콘만 있는 단추는 접근 가능한 이름을 갖는다.
    function moveTitle(el) {
      var text = el.getAttribute('title'); if (!text) return;
      var name = el.getAttribute('aria-label') || el.textContent.trim() || el.getAttribute('alt') || text;
      if ((!el.textContent.trim() || el.matches('.title .x')) && !el.hasAttribute('aria-label')) el.setAttribute('aria-label', text);
      el.removeAttribute('title');
      if ((name === text && el.textContent.trim()) || el.matches('.title .x')) return;
      if (el.dataset.summaryText !== text) el.dataset.summaryText = text;
      if (!el.dataset.summaryLabel) el.dataset.summaryLabel = name;
    }
    function collect() {
      var entries = [], grouped = new Map();
      scope.querySelectorAll('[data-summary-text]').forEach(function (el) {
        var parent = el.parentElement.closest('[data-summary-text]'), group = grouped.get(parent);
        if (group) {
          var line = G.I18N.tx(el.dataset.summaryText);
          if (group.lines.indexOf(line) < 0) group.lines.push(line);
          grouped.set(el, group); return;
        }
        var row = { node: el, label: G.I18N.tx(el.dataset.summaryLabel || el.getAttribute('aria-label') || el.textContent.trim()), lines: [G.I18N.tx(el.dataset.summaryText)] };
        grouped.set(el, row); entries.push(row);
      });
      return entries;
    }
    function show(i) {
      var row = rows[i]; if (!row) return;
      current = row.node; picker.selectedIndex = i;
      var lines = row.lines;
      if (current.summaryDescription) lines = [G.I18N.tx(current.summaryDescription())].concat(lines.slice(1));
      var text = lines.join('\n');
      if (description.textContent !== text) { description.textContent = text; description.scrollTop = 0; }
      if (action) action.hidden = opts.action.match && !current.matches(opts.action.match);
    }
    function refresh() {
      panel.hidden = !scope.querySelector('[data-summary-text]');
      if (!panel.open || panel.hidden) return;
      rows = collect();
      var index = rows.findIndex(function (r) { return r.node === current; });
      if (picker.options.length !== rows.length || rows.some(function (r, i) { return picker.options[i].text !== r.label; })) {
        picker.replaceChildren();
        rows.forEach(function (r) { picker.add(new Option(r.label)); });
      }
      picker.hidden = rows.length < 2;
      show(index < 0 ? 0 : index);
    }
    function follow(el) {
      if (!panel.open || panel.contains(el)) return;
      var node = el.closest('[data-summary-text]');
      if (!node) {
        var item = el.closest('.choice, .st-option, .cmd');
        node = item && item.querySelector('[data-summary-text]');
      }
      if (!node) return;
      var i = rows.findIndex(function (r) { return r.node === node || r.node.contains(node); });
      if (i >= 0 && rows[i].node !== current) show(i);
    }
    panel.selectItem = follow;
    function track(e) { follow(e.target); }
    scope.addEventListener('pointerover', track); scope.addEventListener('focusin', track);
    scope.addEventListener('menu-selection', track);
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') { e.stopPropagation(); return; }
      if (e.key === 'Escape') {
        if (!panel.open) return;
        panel.open = false; heading.focus(); e.preventDefault();
      }
      if (e.target === picker || /^(Enter| |Escape|Arrow.*|Home|End|PageUp|PageDown)$/.test(e.key)) e.stopPropagation();
    });
    panel.addEventListener('click', function (e) { e.stopPropagation(); });
    picker.onchange = function () { show(picker.selectedIndex); };
    panel.ontoggle = refresh;
    scope.querySelectorAll('[title]').forEach(moveTitle);
    var markers = '[title], [data-summary-text]';
    function scan(node) {
      if (node.nodeType !== 1 || panel.contains(node)) return false;
      if (node.matches('[title]')) moveTitle(node);
      node.querySelectorAll('[title]').forEach(moveTitle);
      return node.matches(markers) || !!node.querySelector(markers);
    }
    var observer = new MutationObserver(function (changes) {
      var dirty = false;
      changes.forEach(function (c) {
        if (panel.contains(c.target)) return;
        if (c.type === 'attributes') {
          if (c.attributeName === 'title') moveTitle(c.target);
          else dirty = true;
        } else {
          c.addedNodes.forEach(function (n) { if (scan(n)) dirty = true; });
          c.removedNodes.forEach(function (n) { if (n.nodeType === 1 && (n.matches(markers) || n.querySelector(markers))) dirty = true; });
        }
      });
      if (dirty) refresh();
    });
    observer.observe(scope, { childList: true, subtree: true, attributes: true, attributeFilter: ['title', 'data-summary-text'] });
    panel.open = !!opts.open;
    refresh();
    // 해전처럼 화면 층 자체를 계속 쓰는 장면은 떠날 때 감시와 입력 연결을 함께 정리한다.
    panel.dispose = function () {
      observer.disconnect(); scope.removeEventListener('pointerover', track); scope.removeEventListener('focusin', track);
      scope.removeEventListener('menu-selection', track);
    };
    return panel;
  };
  /* 수첩 단축키 (2026-10-30): 창이 하나도 없고, 지금 장면의 「수첩」 단추가 보일 때만 — 그 단추를 누른 것과 같다
     (바다·뭍은 단추가 멈춤을 맡는다). 장면이 따로 쓰는 보조 키(M 해도·L 상륙·F 낚시)보다 설정한 키가 먼저다.
     수첩 탭 키(nb_<탭>)는 그 탭으로 연다. 수첩이 열려 있을 때의 닫기·탭 넘기기는 수첩 창(js/ui/info.js I.open)이 받는다 */
  function notebookButton() {
    if (!root) return null;
    var marked = screenEl.querySelector('[data-key-actions="notebook"]');
    if (usable(marked)) return marked;
    var bs = root.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (b.disabled || b.classList.contains('disabled') || !b.offsetParent) continue;
      var bt = b.textContent.replace(/\s+/g, '');
      if (bt === '수첩' || (G.T && bt === G.T('수첩').replace(/\s+/g, ''))) return b;   // 영어 화면에서는 「Notebook」 (2026-11-12 영어 QA)
    }
    return null;
  }
  function notebookKey(e) {
    if (!e || e.repeat || UI.busy() || !(G.Game && G.Game.state)) return false;
    if (typingKey(e) || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return false;
    var nm = G.Game.sceneName; if (nm !== 'city' && nm !== 'sea' && nm !== 'land') return false;
    var tab = null;
    if (!keyIs(e, 'notebook')) {
      var keys = keySettings(); tab = Object.keys(keys).filter(function (id) { return id.indexOf('nb_') === 0 && keyIs(e, id); })[0];
      if (!tab) return false;
      tab = tab.slice(3);
    }
    var b = notebookButton(); if (!b) return false;
    if (tab && G.Info && G.Info.preset) G.Info.preset(tab);   // 단추는 지난번 탭으로 연다 — 그 탭으로 맞춰 둔다
    b.click();
    return true;
  }
  UI.notebookKey = notebookKey;
  function routeKey(e) {
    if (G.Loader && G.Loader.busy && G.Loader.busy()) return true;
    if (screenShortcutKey(e)) return true;
    if (notebookKey(e)) return true;
    for (var i = keyHandlers.length - 1; i >= 0; i--) if (keyHandlers[i](e) === true) return true;
    if (screenMenuKey(e)) return true;
    return !!(G.Game && G.Game.onKey && G.Game.onKey(e) === true);
  }
  function pushKey(fn) { keyHandlers.push(fn); return function () { var i = keyHandlers.indexOf(fn); if (i >= 0) keyHandlers.splice(i, 1); }; }
  UI.pushKey = pushKey;

  /** screen-level container (cleared per mode) */
  UI.screen = function () { return screenEl; };
  UI.clearScreen = function () { screenEl.innerHTML = ''; if (G.HudPin) G.HudPin.prune(); };
  UI.add = function (el) { el.style.pointerEvents = 'auto'; screenEl.appendChild(el); return el; };
  UI.busy = function () { return modalRoot.children.length > 0; };
  // 자체 그림 반복이 있는 전투 창 뒤에서는 바다·탐험·해전을 다시 그리지 않는다.
  // 창의 실제 연결 상태를 보므로 중첩 창·강제 제거 뒤에도 정지가 남지 않는다.
  UI.scenePaused = function (back) {
    if (!back) return !!(modalRoot && modalRoot.querySelector('[data-pause-scene]'));
    // 육상전 안에서 일기토를 열면 육상전의 독립 반복도 쉰다. 앞쪽 전투 창만 움직인다.
    for (var next = back.nextElementSibling; next; next = next.nextElementSibling) {
      if (next.hasAttribute('data-pause-scene')) return true;
    }
    return false;
  };
  /** 창이 올라가는 층 — 여기에 붙인 것이 있으면 UI.busy() (js/systems/eraend.js 온 화면 나레이션) */
  UI.modalRoot = function () { return modalRoot; };

  function usable(el) { return !!(el && el.isConnected && !el.classList.contains('dis') && !el.classList.contains('disabled') && !el.disabled && el.offsetParent !== null); }
  function selectKeyItem(items, current, step) {
    items = items.filter(usable); if (!items.length) return null;
    var i = items.indexOf(current); if (i < 0) i = step < 0 ? 0 : -1;
    i = (i + step + items.length) % items.length;
    items.forEach(function (x) { x.classList.remove('kbd-focus'); });
    var el = items[i]; el.classList.add('kbd-focus');
    el.dispatchEvent(new Event('menu-selection', { bubbles: true }));
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    return el;
  }
  /** 거리에서는 방향키·Enter를 제독이 쓰고, 오른쪽 건물 메뉴는 표시된 단축키나 마우스로 고른다. */
  function townKeys() { return !!(G.Town && G.Town.active && G.Town.active() && !G.Town.hidden()); }
  UI.townKeys = townKeys;
  // 도시 건물·실내 메뉴의 고정 바로가기. 글을 쓰거나 창을 열었을 때는 뒤쪽 메뉴로 새지 않는다.
  var BUILDING_SHORTCUTS = '1234567890qwerasdf';
  var MENU_SHORTCUTS = BUILDING_SHORTCUTS + 'zxcv';
  function typingKey(e) {
    var t = e && e.target;
    return !!(t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable));
  }
  function screenShortcutKey(e) {
    if (!screenEl || UI.busy() || typingKey(e) || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return false;
    var menu = screenEl.querySelector('.cmdmenu[data-shortcuts]');
    if (!usable(menu) || menu.classList.contains('talk-hidden') || menu.style.visibility === 'hidden' || getComputedStyle(menu).visibility !== 'visible') return false;
    if (G.Scenes && G.Scenes.city && G.Scenes.city.isBusy()) return false;
    var code = eventCode(e), key = /^Digit[0-9]$/.test(code) ? code.slice(5) : /^Numpad[0-9]$/.test(code) ? code.slice(6) : /^Key[A-Z]$/.test(code) ? code.slice(3).toLowerCase() : '';
    // 건물 안에서는 단추에 적힌 키를 먼저 받고, 겹치지 않는 취소 키는 나가기에 쓴다.
    if (keyIs(e, 'cancel') && (!menu.classList.contains('building-menu') || !key ||
        !usable(menu.querySelector('.cmd[data-shortcut="' + key + '"]')))) key = 'Escape';
    var items = menu.querySelectorAll('.cmd[data-shortcut]');
    for (var i = 0; i < items.length; i++) {
      if (items[i].dataset.shortcut !== key || !usable(items[i])) continue;
      if (!e.repeat) items[i].click();
      return true;
    }
    return false;
  }
  /** 화면 오른쪽 명령 메뉴: ↑↓로 고르고 Enter/Space로 실행. 장면의 이동키보다 먼저 받는다 (거리에서는 제외). */
  function screenMenuKey(e) {
    if (!screenEl || UI.busy() || townKeys() || typingKey(e) || keyIs(e, 'cancel')) return false;
    var menu = screenEl.querySelector('.cmdmenu'); if (!menu || menu.classList.contains('talk-hidden')) return false;
    var items = Array.prototype.slice.call(menu.querySelectorAll('.cmd'));
    var cur = menu.querySelector('.cmd.kbd-focus');
    // 방향키로 고른 항목에 설명이 있으면 풍선을 띄운다 (메뉴를 막 열었을 때 저절로 붙은 표시에는 띄우지 않는다)
    if (keyIs(e, 'up')) { cur = selectKeyItem(items, cur, -1); return true; }
    if (keyIs(e, 'down')) { cur = selectKeyItem(items, cur, 1); return true; }
    if (keyIs(e, 'confirm') || keyIs(e, 'confirmAlt')) { cur = cur || selectKeyItem(items, null, 1); if (cur) cur.click(); return true; }
    return false;
  }

  // ---------------------------------------------------------------- HUD
  UI.hud = {
    show: function (cells) {
      hudEl.classList.remove('hidden');
      // 날짜가 있는 마을·항해·육상 상태바만 선택한 갈색 일체형 틀을 쓴다. 해전 HUD는 그대로 둔다.
      var framed = cells.some(function (c) { return c.k === 'date'; });
      hudEl.classList.toggle('brown-hud', framed);
      if (framed) {
        var f = G.FX.topHud;
        var vars = { height: f.height, top: f.top, inset: f.inset, font: f.font, label: f.labelFont, pad: f.cellPad, icon: f.icon, medal: f.medal };
        Object.keys(vars).forEach(function (k) { hudEl.style.setProperty('--hud-' + k, vars[k] + 'px'); });
      }
      var h = '<button class="notice-btn" type="button" title="지난 소식 — 띄우지 않은 상태·먼 소문과 대화 중에 모아 둔 소식도 여기에"><svg class="emb" viewBox="0 0 48 48">' + emblemSvg() + '</svg><i class="nb-n"></i></button>';
      cells.forEach(function (c) {
        if (c.grow) { h += '<div class="grow"></div>'; return; }
        // label이 있으면 두 줄 칸 (작은 이름 + 값)
        if (c.label) h += '<div class="cell two' + (c.cls ? ' ' + c.cls : '') + '" data-k="' + (c.k || '') + '"' + (c.tip ? ' title="' + U.esc(c.tip) + '"' : '') + '>' + (c.icon ? G.icon(c.icon) : '') + '<div class="tv"><em>' + c.label + '</em><span>' + (c.text || '') + '</span></div></div>';
        else h += '<div class="cell' + (c.cls ? ' ' + c.cls : '') + '" data-k="' + (c.k || '') + '">' + (c.icon ? G.icon(c.icon) : '') + '<span>' + c.text + '</span></div>';
      });
      hudEl.innerHTML = h;
      // 날짜 값만 갱신할 때도 옆의 시계와 단추는 같은 자리에 둔다.
      cells.forEach(function (c) {
        if (c.extra) hudEl.querySelector('[data-k="' + c.k + '"] .tv').appendChild(c.extra);
      });
      if (G.Records && framed) G.Records.mount(hudEl);
      var nb = hudEl.querySelector('.notice-btn'); if (nb) { nb.addEventListener('click', function (e) { e.stopPropagation(); if (!UI.busy()) UI.openNotices(); }); badge(); }
      if (UI.noticeSettings) UI.noticeSettings();
      hudEl.classList.toggle('dense', cells.length > 9);
      fitHud();
      // 칸을 한 번만 찾아 두고(hud.set 이 하루에도 열 번 넘게 불린다), 값이 그대로면 DOM을 건드리지 않는다
      hudCells = {};
      Array.prototype.forEach.call(hudEl.querySelectorAll('[data-k]'), function (c) {
        var k = c.getAttribute('data-k'); if (!k || hudCells[k]) return;
        var sp = c.querySelector('span');
        hudCells[k] = { cell: c, span: sp, em: c.querySelector('em'), text: sp ? sp.innerHTML : '', warn: false, tip: c.title || '' };
      });
    },
    /** 칸에 마우스를 올리면 보이는 설명 */
    tip: function (k, text) { var c = hudCells[k]; text = text || ''; if (c && c.tip !== text) { c.tip = text; c.cell.title = text; } },
    /** 칸의 작은 이름 */
    label: function (k, text) { var c = hudCells[k]; if (c && c.em && c.label !== text) { c.label = text; c.em.innerHTML = text; } },
    hide: function () { hudEl.classList.add('hidden'); },
    set: function (k, text, warn) {
      var c = hudCells[k]; if (!c || !c.span) return;
      text = String(text); warn = !!warn;
      if (c.text !== text) { var grew = text.length !== c.text.length; c.text = text; c.span.innerHTML = text; if (grew) fitHudSoon(); }
      if (c.warn !== warn) { c.warn = warn; c.span.parentNode.classList.toggle('val-warn', warn); }
    }
  };
  var hudCells = {};
  var hudFitSig = '';
  /* 윗줄 상태 표시가 화면 너비를 넘으면 (글씨·창 크기를 키웠을 때) 윗줄만 알맞게 줄여 다 보이게 한다 — 소지금·직위가 잘리지 않게 (UI QA 2026-10-11 #1) */
  function fitHud(force) {
    if (!hudEl || hudEl.classList.contains('hidden')) return;
    var sig = [root.clientWidth, hudEl.textContent, hudEl.className, document.documentElement.style.fontSize].join('|');
    if (!force && sig === hudFitSig) return;
    hudFitSig = sig;
    hudEl.style.zoom = '';
    if (hudEl.classList.contains('brown-hud')) {
      var f = G.FX.topHud, sizes = [[f.font, f.cellPad], [f.compactFont, f.compactPad], [f.minFont, f.minPad]];
      for (var i = 0; i < sizes.length; i++) {
        hudEl.style.setProperty('--hud-font', sizes[i][0] + 'px'); hudEl.style.setProperty('--hud-pad', sizes[i][1] + 'px');
        if (hudEl.scrollWidth <= hudEl.clientWidth + 1) break;
      }
    }
    var need = hudEl.scrollWidth, have = hudEl.clientWidth;
    if (have > 0 && need > have + 1) hudEl.style.zoom = Math.max(0.6, have / need * 0.985).toFixed(3);   // 글꼴이 늦게 읽혀 폭이 조금 바뀌어도 넘치지 않게 1.5% 여유
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitHud(true); });
  var hudFitPending = false;
  function fitHudSoon() { if (hudFitPending) return; hudFitPending = true; requestAnimationFrame(function () { hudFitPending = false; fitHud(); }); }
  UI.fitHud = function () { fitHud(true); };
  function emblemSvg() {
    return '<defs><radialGradient id="embg" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#5a4128"/><stop offset="1" stop-color="#1c130b"/></radialGradient></defs>' +
      '<circle cx="24" cy="24" r="22" fill="url(#embg)" stroke="#b8925a" stroke-width="1.5"/>' +
      '<circle cx="24" cy="24" r="17" fill="none" stroke="#7a5c33" stroke-width="1"/>' +
      '<path d="M24 5l2.6 16.4L43 24l-16.4 2.6L24 43l-2.6-16.4L5 24l16.4-2.6z" fill="#d9b45f" stroke="#7a5c33" stroke-width=".8"/>' +
      '<path d="M24 12l1.2 10.8L36 24l-10.8 1.2L24 36l-1.2-10.8L12 24l10.8-1.2z" fill="#2a1f16" opacity=".55"/>' +
      '<circle cx="24" cy="24" r="2.2" fill="#f2e2b6"/>';
  }
  UI.emblemSvg = emblemSvg;

  // ---------------------------------------------------------------- toasts (알림) — 2026-11-01 정리: 등급 · 한 자리 · 대화 중 보류 · 읽는 시간 · 지난 소식
  /* 알림(갈색 쪽지)이 인물 얼굴·대화창·바다를 가리던 것을 고쳤다 (사용자 요청 2026-11-01, 1+2+3+5안).
     ① 등급 (UI.toastTier): big = 큰 일(위험·손실·느낌표·그림 알림·오래 보이라고 한 것) — 카드 · line = 여느 소식 — 작은 카드 ·
        state = 상태가 바뀐 것(비가 오고 그침 · 노 젓기) — 띄우지 않는다, 바람 판·항해 상태판에 이미 보인다 ·
        quiet = 먼 나라 해전 소문 — 띄우지 않는다. 넷 다 「지난 소식」(윗줄 왼쪽 나침반 단추)에 남는다.
        부르는 쪽에서 정하려면 UI.toast(text, icon, ms, { tier: 'big' | 'line' | 'state' | 'quiet' }).
     ② 한 자리 (zone): 왼쪽 빈 공간에서 상태판·해도·조작줄을 피한다. 끌어서 옮기면 이 기기에 기억하고 오른쪽 클릭으로 되돌린다. 한꺼번에 둘(큰 일 셋)까지.
     ③ 대화 중 보류: 사람이 말하는 동안(대화창·발견 뒤 대화)에는 띄우지 않고 모아 두었다가(나침반 단추에 수) 대화가 끝나면 최근 것부터 셋까지.
     ⑤ 읽는 시간: 글자 수에 맞춰 1.4~4초. 누르면 빠르게 닫힌다. 같은 말이 1분 안에 또 오면 다시 띄우지 않는다.
     조정값: G.BALANCE.notice */
  function NK() { return (G.BALANCE && G.BALANCE.notice) || {}; }
  var TIER_STATE = /^(비가 그쳤다|소나기가 내리기 시작했다|먹구름이 몰려와 폭우가 쏟아진다|돛이 바람을 못 받아)/;
  var TIER_QUIET = /맞붙었다는 소식이 들려온다|의 배를 쫓아 포를 쏘았다고 한다|의 싸움이 바다로 번졌다/;
  var TIER_BIG_ICON = { skull: 1, laurel: 1, crown: 1, heart: 1, baby: 1, ring: 1, cannon: 1, warn: 1, alert: 1 };
  UI.toastTier = function (text, icon, ms, opt) {
    if (opt && opt.tier) return opt.tier;
    var plain = String(text == null ? '' : text).replace(/<[^>]+>/g, '');
    if (TIER_STATE.test(plain)) return 'state';
    if (TIER_QUIET.test(plain)) return 'quiet';
    if ((icon && typeof icon === 'object' && icon.src) || (ms && ms >= 5000) || /[!！]/.test(plain) || (typeof icon === 'string' && TIER_BIG_ICON[icon])) return 'big';
    return 'line';
  };
  var recent = [], held = [], seenAt = {}, unseen = 0;
  function noticeDate() { var s = G.Game && G.Game.state; return s && s.date ? s.date.y + '.' + s.date.m + '.' + s.date.d : ''; }
  function talkingNow() { return !!(root && (root.classList.contains('talking') || root.querySelector('.dlg-stage, .dlg, :scope > .reveal.talk:not(.report)'))); }
  /* ⑥ 설정 (수첩 설정 — js/ui/info.js): noticeSize 'small'|'normal' · noticePos 'auto'|'top'|'bottom' · noticeHideLine(여느 소식 숨기기) · statusOpen(항해·탐험 상태판 늘 펼침) */
  function NS() { var s = G.Game && G.Game.state; return (s && s.settings) || {}; }
  function zoneNow() {
    if (!root) return 'top';
    if (root.querySelector('.modal-back > .win') || root.classList.contains('colony-show')) return 'corner';
    if (root.classList.contains('watching-nature')) return root.classList.contains('at-sea') ? 'sea' : 'bottom';
    var pos = NS().noticePos;
    if (pos === 'top') return 'top';
    if (pos === 'bottom') return root.classList.contains('at-sea') ? 'sea' : 'bottom';
    if (root.classList.contains('at-sea')) return 'sea';
    return 'top';
  }
  function noticeMovable() { return root && !talkingNow() && !root.classList.contains('watching-nature') && zoneNow() !== 'corner'; }
  function noticeStatusChanged(e) {
    if (e.target && e.target.closest && e.target.closest('.status-strip')) setTimeout(setZone, 0);
  }
  /** 왼쪽 띠에서 가장 넓은 빈 세로 공간을 쓴다. 알림이 길어져도 해도·버튼·상태판을 덮지 않는다. */
  function noticeLayout() {
    if (!root || !toastEl) return;
    var k = G.FX.noticeLayout, gap = k.gap, h = root.clientHeight, w = Math.min(k.width, root.clientWidth - k.left - gap);
    var rr = root.getBoundingClientRect(), scale = rr.width / root.clientWidth || 1;
    var spans = [], start = gap, end = h - gap;
    [].forEach.call(root.querySelectorAll('.hud, .status-strip, .minimap, .windbox, .sailbar, .sea-zoom, .dlg, .battlepanel, .tutbox'), function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') return;
      var left = (r.left - rr.left) / scale, right = (r.right - rr.left) / scale;
      if (right <= k.left || left >= k.left + w) return;
      spans.push([Math.max(start, (r.top - rr.top) / scale - gap), Math.min(end, (r.bottom - rr.top) / scale + gap)]);
    });
    spans.sort(function (a, b) { return a[0] - b[0]; });
    var top = start, room = 0, cursor = start;
    spans.concat([[end, end]]).forEach(function (s) {
      if (s[0] - cursor > room) { top = cursor; room = s[0] - cursor; }
      cursor = Math.max(cursor, s[1]);
    });
    toastEl.style.setProperty('--notice-left', k.left + 'px');
    toastEl.style.setProperty('--notice-top', Math.round(top) + 'px');
    toastEl.style.setProperty('--notice-room', Math.max(0, Math.floor(room)) + 'px');
    toastEl.style.setProperty('--notice-bottom', Math.max(0, Math.round(h - top - room)) + 'px');
    toastEl.style.setProperty('--notice-width', w + 'px');
  }
  function setZone() {
    var z = zoneNow(); if (toastEl.getAttribute('data-zone') !== z) toastEl.setAttribute('data-zone', z);
    var sz = NS().noticeSize === 'small' ? 'small' : 'normal'; if (toastEl.getAttribute('data-size') !== sz) toastEl.setAttribute('data-size', sz);
    toastEl.setAttribute('data-align', NS().noticePos === 'bottom' && noticeMovable() ? 'bottom' : 'top');
    if (G.HudPin) G.HudPin.refresh('notices');
  }
  UI.noticeZone = setZone;
  UI.noticeSettings = function () { setZone(); if (root) root.classList.toggle('status-open', !!NS().statusOpen); };
  function badge() {
    var b = document.querySelector('.hud .notice-btn .nb-n'); if (!b) return;
    b.textContent = unseen > 99 ? '99+' : unseen ? String(unseen) : '';
    b.parentNode.classList.toggle('has', unseen > 0);
  }
  function lifeMs(text, ms, tier) {
    var k = NK(), n = String(text).replace(/<[^>]+>/g, '').length;
    var max = tier === 'big' ? k.bigMaxMs : k.maxMs;
    var min = tier === 'big' ? k.bigMinMs : k.minMs;
    return Math.min(max || 4000, Math.max(min || 1400, (k.baseMs || 900) + n * (k.perChar || 28), ms || 0));
  }
  function showToast(text, icon, ms, tier) {
    setZone();
    var lead = icon && typeof icon === 'object' ? (icon.src ? '<img class="toast-pic" src="' + icon.src + '" alt="">' : G.icon(icon.icon || 'chest')) : G.icon(icon || 'rose');
    var t = U.el('div', 'toast wood t-' + tier, lead + '<div class="tt">' + text + '</div>');
    var dismiss = NK().dismissMs || 180; t.style.setProperty('--toast-dismiss', dismiss + 'ms');
    t._n = { text: text, icon: icon, ms: ms, tier: tier, key: noticeKey(text) };
    var gone = false;
    function close() { if (gone) return; gone = true; t.classList.add('out'); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, dismiss); }
    t.addEventListener('click', function (e) { e.stopPropagation(); close(); });
    t.title = '끌어서 알림 위치 옮기기 · 누르면 닫기 · 오른쪽 클릭: 제자리로 · 지난 소식은 윗줄 왼쪽 나침반';
    toastEl.appendChild(t);
    // 한꺼번에 둘까지 (큰 일이 끼면 셋) — 오래된 여느 소식부터 걷는다
    var maxT = [].some.call(toastEl.children, function (x) { return x.classList.contains('t-big'); }) ? 3 : 2;
    while (toastEl.children.length > maxT) { var old = [].filter.call(toastEl.children, function (x) { return !x.classList.contains('t-big'); })[0] || toastEl.firstChild; toastEl.removeChild(old); }
    setZone();
    if (toastEl.scrollHeight > toastEl.clientHeight) toastEl.scrollTop = toastEl.scrollHeight;   // 공간이 작아도 새 소식부터 읽을 수 있게
    setTimeout(close, lifeMs(text, ms, tier));
  }
  /* 장면 그림(가족·전설 사건의 액자 그림 · 자택 장면 — #ui.homeart-on)이 떠 있는 동안에도 알림을 띄우지 않는다.
     그림 왼쪽 위와 제독 얼굴을 가리던 것 (2026-11-06 연출 QA #A). 대화·그림이 시작될 때 이미 떠 있던 알림도 접어 두었다가(foldNotices)
     끝나면 다시 띄운다. 그림만 남고 대화·창이 없는 채로 오래(picQuietMs) 있으면 그때는 띄운다 — 그림을 걷지 않은 사건이 알림을 영영 막지 않게. */
  function picOn() { return !!(root && root.classList.contains('homeart-on')); }
  function busyNow() { return talkingNow() || picOn(); }
  function noticeKey(text) { return String(text).replace(/<[^>]+>/g, '').replace(/[0-9,.]+/g, '#').slice(0, 80); }
  var wasTalk = false, wasPic = false;
  /** 대화나 장면 그림이 막 시작될 때(꺼짐 → 켜짐) 떠 있던 알림을 접는다 — 그림만 오래 남아 다시 띄운 알림은 접지 않는다 */
  function foldNotices() {
    var tk = talkingNow(), pc = picOn(), go = (tk && !wasTalk) || (pc && !wasPic);
    wasTalk = tk; wasPic = pc;
    if (!toastEl || !go) return;
    var live = [].filter.call(toastEl.children, function (x) { return x._n && !x.classList.contains('out'); });
    if (!live.length) return;
    live.forEach(function (x) {
      if (!held.some(function (h) { return noticeKey(h.text) === x._n.key; })) { held.push(x._n); unseen++; }
      if (x.parentNode) x.parentNode.removeChild(x);
    });
    badge(); flushLater();
  }
  UI.foldNotices = foldNotices;
  var flushTimer = null, quietTicks = 0;
  function flushLater() {
    if (flushTimer) return;
    quietTicks = 0;
    flushTimer = setInterval(function () {
      if (!held.length) { clearInterval(flushTimer); flushTimer = null; return; }
      // 한마디와 다음 한마디 사이의 짧은 틈에 튀어나왔다 다시 접히지 않게, 조용한 때가 이어져야 띄운다
      if (talkingNow() || (root && root.querySelector('.modal-back > .win') && picOn())) { quietTicks = 0; return; }
      quietTicks++;
      if (quietTicks < (picOn() ? Math.ceil((NK().picQuietMs || 5000) / 400) : 2)) return;
      // 대화가 끝났다 — 최근 것부터 셋까지 (큰 일 먼저), 나머지는 「지난 소식」에
      var list = held.splice(0), pick = list.filter(function (x) { return x.tier === 'big'; }).concat(list.filter(function (x) { return x.tier !== 'big'; })).slice(0, 3);
      pick.forEach(function (x, i) { setTimeout(function () { showToast(x.text, x.icon, x.ms, x.tier); }, i * 350); });
      unseen = Math.max(0, unseen - pick.length); badge();   // 띄우지 못한 것은 수로 남아 나침반 단추에서 본다
      clearInterval(flushTimer); flushTimer = null;
    }, 400);
  }
  /** icon: 아이콘 이름, 또는 {src: 그림 주소, icon: 그림이 없을 때 아이콘} — 물건을 얻었을 때 그 물건 그림 · opt.tier: 등급을 정해 줄 때 */
  UI.toast = function (text, icon, ms, opt) {
    if (text == null || text === '') return;
    if (!G.I18N || G.I18N.isKo()) text = U.koreanNames(text);
    var effects = String(text).split(/\s*·\s*|,\s+/);
    var shown = effects.filter(function (line) { return !/^\s*(?:피로|규율|금화|명성|식량|물)\s*[+\-−]?\s*0(?:닢|통|점)?[.!]?\s*$/.test(line); });
    if (!shown.length) return;
    if (shown.length !== effects.length) text = shown.join(' · ');
    if (G.Records && G.Records.captureToast(text, icon, opt)) return;
    var tier = UI.toastTier(text, icon, ms, opt), plain = String(text).replace(/<[^>]+>/g, '');
    recent.push({ d: noticeDate(), text: plain, icon: typeof icon === 'string' ? icon : (icon && icon.icon) || 'chest', tier: tier });
    if (recent.length > (NK().keep || 40)) recent.shift();
    if (tier === 'state' || tier === 'quiet') return;
    if (tier === 'line' && NS().noticeHideLine) return;   // 설정: 여느 소식은 「지난 소식」에만
    // 같은 말(숫자만 다른 것 포함)이 1분 안에 또 오면 다시 띄우지 않는다
    var key = noticeKey(text), now = Date.now();
    if (seenAt[key] && now - seenAt[key] < (NK().repeatMs || 60000) && tier !== 'big') return;
    // 큰 일도 똑같은 말이 지금 떠 있거나 모아 둔 데 있거나 방금(bigRepeatMs) 띄웠으면 겹쳐 띄우지 않는다 (2026-11-06 연출 QA #B — 「명성이 드높아졌다」 두 장)
    if (tier === 'big' && ((seenAt[key] && now - seenAt[key] < (NK().bigRepeatMs || 10000)) ||
        held.some(function (h) { return noticeKey(h.text) === key; }) ||
        [].some.call(toastEl ? toastEl.children : [], function (x) { return x._n && x._n.key === key && !x.classList.contains('out'); }))) return;
    seenAt[key] = now;
    if (busyNow()) { held.push({ text: text, icon: icon, ms: ms, tier: tier }); unseen++; badge(); flushLater(); return; }
    showToast(text, icon, ms, tier);
  };
  /** 지난 소식 (최근 것부터) — 윗줄 왼쪽 나침반 단추 */
  UI.recentNotices = function () { return recent.slice().reverse(); };
  UI.openNotices = function () {
    unseen = 0; badge();
    var TN = { big: '큰 일', line: '', state: '상태', quiet: '먼 소문' };
    var rows = UI.recentNotices().map(function (x) {
      return '<div class="nl-row nl-' + x.tier + '">' + G.icon(x.icon || 'chest') + '<div><small>' + U.esc(x.d) + (TN[x.tier] ? ' · ' + TN[x.tier] : '') + '</small><div>' + U.esc(x.text) + '</div></div></div>';
    }).join('') || '<div class="muted">아직 소식이 없습니다.</div>';
    var buttons = G.Records ? [{ label: '증거·역사 기록함', value: 'records' }] : [];
    buttons.push({ label: '닫기', value: 1, cls: 'navy' });
    return UI.window({ title: '지난 소식', icon: 'scroll', width: 720, html: '<div class="notice-list">' + rows + '</div><div class="muted" style="margin-top:8px;font-size:14px">최근 ' + (NK().keep || 40) + '개까지 · 오래된 소식과 큰 사건은 일지에 남습니다.</div>', buttons: buttons }).result.then(function (v) { if (v === 'records') return G.Records.open(); return v; });
  };
  UI.noticeBadge = badge;
  // ④ 항해·탐험 상태판은 한 줄로 접혀 있다 — 마우스를 올리거나 누르면 펼친다 (css .status-strip)
  document.addEventListener('click', function (e) { var sb = e.target && e.target.closest ? e.target.closest('.status-strip') : null; if (sb && !sb._hpMoved) { sb.classList.toggle('open'); setTimeout(setZone, 0); } }, true);   // 끌어서 옮긴 뒤의 누르기는 펼치지 않는다 (js/ui/hudpin.js)

  /* 검은 막을 덮고 fn 을 한 뒤 다음 장면이 그려지면 걷는다. fn 이 오래 걸리면(G.FX.loader.fadeAfter ms) 검은 막 위에 불러오는 그림을 작게 (js/ui/loader.js) */
  UI.fade = function (fn) {
    return new Promise(function (resolve, reject) {
      fadeEl.classList.add('on');
      setTimeout(function () {
        var LD = G.Loader, mine = false, lt = setTimeout(function () { if (LD && !LD.busy()) { mine = true; LD.show('', { dim: true }); } }, (((G.FX && G.FX.loader) || {}).fadeAfter) || 350);
        function finish(done) {
          // 새 장면의 첫 화면이 검은 막 뒤에서 그려진 다음에 걷는다 (막을 걷은 뒤 멈칫하지 않게)
          requestAnimationFrame(function () { requestAnimationFrame(function () {
            clearTimeout(lt); if (mine && LD) LD.hide();
            setTimeout(function () { fadeEl.classList.remove('on'); done(); }, 60);
          }); });
        }
        Promise.resolve().then(fn).then(function () { finish(resolve); }, function (err) { finish(function () { reject(err); }); });
      }, 300);    // 검은 막이 다 덮을 때까지 (css .fade-black 의 transition 과 같게)
    });
  };

  // ---------------------------------------------------------------- language garbling
  /** turns text partially into ×× depending on language level (0..3) */
  UI.garble = function (text, level) {
    if (level >= 3) return text;
    var rng = U.makeRng(U.strHash(text));
    var keep = [0, 0.35, 0.7][Math.max(0, level)];
    return text.replace(/[가-힣A-Za-z0-9]+/g, function (w) {
      if (rng() < keep) return w;
      return '<span class="garble">' + w.replace(/./g, '×') + '</span>';
    });
  };

  // ---------------------------------------------------------------- 낯선 말과 통역 (G.Tongues)
  /** 대화 본문 HTML과, 통역이 있으면 대화창 아래 작은 통역 창을 붙인다. box = .dlg, raw = 원문 한 쪽 */
  /* 대화 글에 섞어 쓰는 꾸밈 태그(b·i·em·strong·u·small·sub·sup·br, class만 단 span)는 살리고 나머지는 글자 그대로 보인다 —
     예전엔 모두 글자로 나와 흥정 물음 같은 데서 <b>·<br>·<span class="muted">가 그대로 보였다 (2026-10-17). 이름 속 < > 는 안전하게 글자로. */
  var SAFE_TAG = /&lt;(\/?)(b|i|em|strong|u|small|sub|sup|br|span)((?:\s+class=&quot;[\w\- ]*&quot;)?)\s*\/?&gt;/g;
  function richEsc(t) {
    return U.esc(t).replace(SAFE_TAG, function (m, sl, tag, cls) { return '<' + sl + tag + (cls && !sl ? cls.replace(/&quot;/g, '"') : '') + '>'; }).replace(/\n/g, '<br>');
  }
  UI.richEsc = richEsc;
  /** 태그를 걷어 낸 맨글 (낯선 말로 흐리게 들리는 글에는 꾸밈을 싣지 않는다) */
  function bareText(t) { return String(t == null ? '' : t).replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(b|i|em|strong|u|small|sub|sup|span)(\s[^>]*)?>/gi, ''); }
  function speech(box, raw, opts) {
    var TG = G.Tongues, sit = TG ? TG.situation(opts) : { plain: true };
    var old = box.querySelector('.interp'); if (old) old.parentNode.removeChild(old);
    box.style.bottom = '';
    var mime = G.Tale && G.Tale.mime ? G.Tale.mime(raw, opts) : null;    // 아직 말을 모르는 인어공주: 몸짓으로 (js/systems/fairytales.js)
    if (mime) { box.classList.remove('withinterp'); return mime; }
    if (sit.plain) return richEsc(raw);
    raw = bareText(raw);
    var html = TG.heard(raw, sit.own, sit.li);
    if (sit.team > sit.own && sit.mate) {
      var sub = U.el('div', 'interp parch');
      var who = (sit.mate.role === 'interp' ? '통역' : sit.mate.role === 'chief' ? '통역관' : sit.mate.role === 'room' ? '통역실' : '부관') + ' ' + sit.mate.name;
      var how = sit.team >= 3 ? '' : sit.team === 2 ? ' <small>(대강 알아들음)</small>' : ' <small>(띄엄띄엄 알아들음)</small>';
      // 통역관이 제가 모르는 말을 옮길 때: 누구에게 물어 옮기는지 밝힌다 (「루이스가 알려 주었는데 — …」)
      var via = sit.mate.via ? '<span class="ivia">' + U.esc(G.Cabins.viaPhrase(sit.mate.via, U.strHash ? U.strHash(raw) : raw.length)) + '</span>' : '';
      sub.innerHTML = '<div class="ipf"></div><div class="itext"><div class="iname">' + U.esc(who) + (sit.mate.via ? ' <small>· ' + U.esc(sit.mate.via) + '에게 물어</small>' : '') + how + '</div>' + via + TG.relay(raw, sit.own, sit.team) + '</div>';
      // 쪽을 나누거나 글꼴에 맞춰 다시 잴 때 같은 통역의 얼굴을 빈 판으로 바꾸지 않는다.
      sub.dataset.mate = sit.mate.id;
      var pc = old && old.dataset.mate === sub.dataset.mate && old.querySelector('.ipf canvas');
      sub.querySelector('.ipf').appendChild(pc || G.Art.portraitCanvas(G.Scenes.mateSpec(sit.mate.id), 56));
      box.appendChild(sub);
      box.classList.add('withinterp');
      requestAnimationFrame(function () { box.style.bottom = (34 + sub.offsetHeight + 14) + 'px'; });
      box.style.bottom = (34 + 96) + 'px';
    } else box.classList.remove('withinterp');
    return html;
  }
  /** 낯선 말을 하는 화자는 늘 얼굴을 보인다 — 초상이 없으면 지금 도시(없으면 그 말의 고장) 양식의 마을 사람 얼굴을 만든다 */
  var LI_STYLE = ['ib', 'ib', 'it', 'ne', 'ru', 'is', 'pe', 'cn', 'in', 'st', 'af', 'az', 'se', 'jp', 'kr', 'na'];
  function withFace(opts) {
    if (!opts || opts.portrait || opts.li == null || opts.noFace || isPlayer(opts)) return opts;
    var S = G.Game && G.Game.state, c = S && S.loc && S.loc.mode === 'city' ? G.CITY_DATA[S.loc.city] : null;
    var style = c && c.lang === opts.li ? c.style : LI_STYLE[opts.li] || 'ib', o = {}, k;
    for (k in opts) o[k] = opts[k];
    try { o.portrait = G.Art.npcSpec('spk:' + (opts.name || '') + ':' + style, 'merchant', style); } catch (e) { return opts; }
    return o;
  }
  UI.withFace = withFace;

  // ---------------------------------------------------------------- 지난번 선택 (골라야 하는 창은 기다리되, 지난번에 고른 것을 표시해 둔다)
  /** 같은 물음인지: 말하는 사람 + 선택지 이름들 + 물음의 앞부분(숫자는 뺌 — 값·날짜가 달라도 같은 사건) */
  function pickKey(text, list, opts) {
    var q = String(text || '').replace(/[0-9,.]+/g, '#').slice(0, 40);
    return U.strHash(((opts && (opts.name || opts.title)) || '') + '|' + q + '|' + list.map(function (o) { return String(o.label).replace(/<[^>]+>/g, '').replace(/[0-9,.]+/g, '#'); }).join('/'));
  }
  function pickStore() { var S = G.Game && G.Game.state; if (!S) return null; return S.lastPick || (S.lastPick = {}); }
  function lastPick(k) { var m = pickStore(); return m ? m[k] : null; }
  function rememberPick(k, label) { var m = pickStore(); if (!m) return; m[k] = label; var ks = Object.keys(m); if (ks.length > 300) delete m[ks[0]]; }
  UI.pickKey = pickKey;

  /* 항해 중 사건의 저절로 넘기기 (2026-10-20): 폭풍·바다의 사건·해일·맞바람처럼 항해 중에 생기는 일은 처음에는 답을 기다리고,
     같은 말·같은 물음이 두 번째부터는 ms(5초) 동안 아무 입력이 없으면 지난번처럼 저절로 넘어간다 (물음은 지난번에 고른 것).
     UI.autoRun(fn) 안에서 열린 UI.say·UI.ask만 해당한다. 단추를 누르거나 키를 누르면 기다리던 셈을 멈추고 그 입력을 따른다.
     저장: s.autoSeen (본 말), 고른 것은 s.lastPick (pickKey). 조정값 G.BALANCE.seaAuto {on, ms} */
  var autoDepth = 0;
  function autoCfg() { var b = (G.BALANCE && G.BALANCE.seaAuto) || {}; return { on: b.on !== false, ms: b.ms || 5000 }; }
  function autoOn() { return autoDepth > 0 && autoCfg().on && !!(G.Game && G.Game.state); }
  UI.autoRun = async function (fn) { autoDepth++; try { return await fn(); } finally { autoDepth--; } };
  UI.autoActive = autoOn;
  function sayKey(text, opts) { if (opts && opts.autoKey) return 'k:' + opts.autoKey; return U.strHash(((opts && opts.name) || '') + '|' + String(text || '').replace(/<[^>]+>/g, '').replace(/[0-9,.]+/g, '#').slice(0, 60)); }
  function seenStore() { var S = G.Game && G.Game.state; if (!S) return null; return S.autoSeen || (S.autoSeen = {}); }
  function normLabel(l) { return String(l == null ? '' : l).replace(/<[^>]+>/g, '').replace(/[0-9,.]+/g, '#'); }
  /** 셈하는 띠: n초 뒤 cb. 돌려준 함수를 부르면 멈춘다 */
  function autoTimer(box, label, cb, hint) {
    var ms = autoCfg().ms, t0 = Date.now(), bar = U.el('div', 'auto-left', '');
    box.appendChild(bar);
    function tick() {
      var left = Math.max(0, Math.ceil((ms - (Date.now() - t0)) / 1000));
      bar.innerHTML = '⏳ ' + left + '초 뒤 ' + label + ' <span class="muted">(' + (hint || '누르면 직접 고른다') + ')</span>';
      if (Date.now() - t0 >= ms) { stop(); cb(); }
    }
    var iv = setInterval(tick, 200); tick();
    function stop() { clearInterval(iv); if (bar.parentNode) bar.parentNode.removeChild(bar); }
    return stop;
  }

  function copyOpts(a, extra) {
    var o = {}, k;
    for (k in (a || {})) o[k] = a[k];
    for (k in (extra || {})) o[k] = extra[k];
    return o;
  }

  function portraitNode(who, size, dockBottom) {
    if (!who || !who.portrait) return null;
    return who.portrait instanceof HTMLCanvasElement ? who.portrait : G.Art.portraitCanvas(who.portrait, size, { transparent: true, dockBottom: dockBottom });
  }

  /* 얼굴 칸이 있는 대화창(장면 그림 위의 사건 대사 · 사람이 서지 않는 화면 — .dlg .pframe)
     글이 길어 대화창이 얼굴 칸(150px)보다 높아지면 얼굴 아래가 비었다 (2026-11-06 사용자 QA — 카니발의 밤·육두구 묘목).
     · 말(UI.say): 얼굴 칸 높이에 들어가도록 문장 끝에서 잘라 남은 글을 다음 쪽으로 넘긴다 (cutToFit). 문장 하나가 그래도 길면 쉼표, 그다음 낱말에서
     · 그래도 높으면(물음의 단추가 붙을 때 · 자를 수 없는 글) 얼굴을 대화창 높이만큼 키워 빈 곳을 메운다 (fitFace) */
  var FACE_BOX = 150, FACE_MAX = 250;
  var CUTS = [/(?<=[.?!…。」』])\s+/, /(?<=[,，、])\s+/, /\s+/];
  function cutToFit(text, render, fits, lv) {
    for (lv = lv || 0; lv < CUTS.length; lv++) {
      if (lv === 2 && /</.test(text)) return null;          // 꾸밈 태그(<b> …)가 든 글은 낱말 사이에서 자르지 않는다
      var parts = String(text).split(CUTS[lv]); if (parts.length < 2) continue;
      var best = 0;
      for (var k = 1; k < parts.length; k++) { render(parts.slice(0, k).join(' ')); if (fits()) best = k; else break; }
      if (best) return [parts.slice(0, best).join(' '), parts.slice(best).join(' ')];
      var sub = cutToFit(parts[0], render, fits, lv + 1);   // 첫 문장부터 넘친다 — 그 문장을 더 잘게
      return sub ? [sub[0], [sub[1]].concat(parts.slice(1)).join(' ')] : null;
    }
    return null;
  }
  /** 이 쪽의 글이 얼굴 칸 높이를 넘으면 [들어가는 앞부분, 남은 글] (넘지 않거나 자를 수 없으면 null) */
  function fitFacePage(box, body, text, render) {
    if (!box.querySelector('.pframe') || !box.offsetHeight) return null;
    function fits() { return box.offsetHeight <= FACE_BOX + 6; }
    render(text); if (fits()) return null;
    var r = cutToFit(text, render, fits, 0);
    return r && /\S/.test(r[0]) && /\S/.test(r[1]) ? r : null;
  }
  /** 대화창이 얼굴 칸보다 높으면 얼굴을 그 높이만큼 키운다 (최대 FACE_MAX — 더 높으면 가운데에) */
  function fitFace(box, opts) {
    var pf = box.querySelector('.pframe'); if (!pf) return;
    var nm = box.querySelector(':scope > .name');
    // 얼굴만 있는 한 사람 대화도 이름표를 받침으로 삼는다. 본문 안에 얼굴을 끼워 넣지 않는다.
    if (nm && box.classList.contains('chart-face-name')) {
      var f = dialogPanelFx(), F = standFx(), width = Math.min(f.nameWidth, box.clientWidth * 0.42);
      var bottom = f.nameLift - f.bustOverlap, room = stageRect(box).top - bottom - F.top;
      var size = Math.max(1, Math.min(FACE_MAX, F.bustH, width, room)), face = pf.querySelector('canvas, img');
      nm.style.left = f.nameInset + 'px'; nm.style.width = width + 'px';
      pf.style.cssText = 'position:absolute;left:' + f.nameInset + 'px;bottom:calc(100% + ' + bottom + 'px);width:' + width + 'px;height:' + size + 'px;margin:0;padding:0;display:flex;align-items:flex-end;justify-content:center;';
      if (face) {
        if (opts && opts.portrait && !(opts.portrait instanceof HTMLCanvasElement) && face.width < size) {
          try { var large = portraitNode(opts, Math.ceil(size), true); if (large) { pf.replaceChild(large, face); face = large; } } catch (e) { /* 원래 얼굴을 쓴다 */ }
        }
        face.style.width = face.style.height = size + 'px';
      }
      return;
    }
    for (var i = 0; i < 3; i++) {
      var cv = pf.querySelector('canvas, img'), h = box.offsetHeight; if (!cv || !h) return;
      var sz = h > FACE_BOX + 4 ? Math.min(FACE_MAX, h - 16) : 134, cur = parseFloat(cv.style.width) || 134;
      if (Math.abs(sz - cur) < 2) break;
      if (sz > 134 && opts && opts.portrait && !(opts.portrait instanceof HTMLCanvasElement) && cv.width < sz) {
        try { var big = G.Art.portraitCanvas(opts.portrait, Math.round(sz), { transparent: true }); if (big) { pf.replaceChild(big, cv); cv = big; } } catch (e) { /* 그대로 키운다 */ }
      }
      cv.style.width = cv.style.height = sz + 'px';
      pf.style.flex = '0 0 ' + (sz + 16) + 'px'; pf.style.width = (sz + 16) + 'px';
      pf.style.display = 'flex'; pf.style.alignItems = 'center';
      if (nm && opts && opts.portrait) nm.style.left = (sz + 16) + 'px';
    }
  }

  // ---------------------------------------------------------------- 해도 대화창과 실측 쪽 나누기
  function dialogPanelFx() { return G.FX && G.FX.dialogPanel || {}; }
  /** G.Img로 읽어 단일 파일·그림 묶음판에서도 동작한다. 투명 여백은 표시 좌표로만 제외한다. */
  function dialogArt(host, kind) {
    var f = dialogPanelFx(), rect = f.art && f.art[kind], key = 'ui/dialogue/' + kind;
    if (!rect || !G.Img || !G.Img.has(key)) return;
    var wrap = U.el('span', 'dialog-art dialog-art-' + kind), im = new Image();
    wrap.setAttribute('aria-hidden', 'true'); im.alt = ''; im.draggable = false;
    im.style.cssText = 'width:' + (rect[0] / rect[4] * 100) + '%;height:' + (rect[1] / rect[5] * 100) + '%;left:' + (-rect[2] / rect[4] * 100) + '%;top:' + (-rect[3] / rect[5] * 100) + '%;';
    if (kind === 'panel') im.onload = function () { if (im.naturalWidth > 2) host.classList.add('chart-art-ready'); };
    im.src = G.Img.src(key); wrap.appendChild(im); host.insertBefore(wrap, host.firstChild);
  }
  UI.attachDialogArt = dialogArt;
  function chartName(el) {
    if (!el || el.classList.contains('chart-name') || !dialogPanelFx().height) return;
    var text = el.textContent; el.textContent = ''; el.classList.add('chart-name');
    if (!el.title) el.title = text;
    el.appendChild(U.el('span', 'dialog-name-text', U.esc(text))); dialogArt(el, 'nameplate');
  }
  function chartDialog(box) {
    var f = dialogPanelFx(); if (!f.height) return;
    box.classList.add('chart-dialog');
    var face = !!box.querySelector('.pframe'); box.classList.toggle('chart-face', face);
    box.classList.toggle('chart-face-name', face && !!box.querySelector(':scope > .name'));
    box.style.setProperty('--dialog-height', (face ? f.faceHeight : f.height) + 'px');
    box.style.setProperty('--dialog-pad-x', f.padX + 'px'); box.style.setProperty('--dialog-pad-y', (face ? f.facePadY : f.padY) + 'px');
    box.style.setProperty('--dialog-pad-right', f.padRight + 'px');
    box.style.setProperty('--dialog-paper-veil', String(f.paperVeil == null ? 0 : f.paperVeil));
    box.style.setProperty('--dialog-lines', String(f.maxLines));
    box.style.setProperty('--dialog-line-height', String(f.lineHeight));
    box.style.setProperty('--dialog-content-gap', f.contentGap + 'px');
    box.style.setProperty('--dialog-choice-max', f.choiceMaxHeight + 'px');
    dialogArt(box, 'panel'); chartName(box.querySelector(':scope > .name'));
  }
  function chartButton(button) { if (dialogPanelFx().height) { button.classList.add('chart-button'); dialogArt(button, 'button'); } return button; }
  /** Range로 꾸밈 태그를 양쪽에 닫고 붙임글·긴 URL·이모지의 마지막 글자까지 보존한다. */
  function dialogRaw(node) {
    if (node.nodeType === 3) return node.data;
    if (node.nodeType === 1 && node.tagName === 'BR') return '<br>';
    var text = ''; for (var c = node.firstChild; c; c = c.nextSibling) text += dialogRaw(c);
    if (node.nodeType !== 1) return text;
    var tag = node.tagName.toLowerCase(), cls = node.getAttribute('class');
    return '<' + tag + (cls ? ' class="' + cls + '"' : '') + '>' + text + '</' + tag + '>';
  }
  var dialogSegmenter = window.Intl && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  function splitDialogPage(box, body, text, render) {
    render(text);
    if (!box.classList.contains('chart-dialog')) return box.querySelector('.pframe') ? fitFacePage(box, body, text, render) : null;
    var host = body.querySelector('.dialog-speech');
    if (!host || !host.clientWidth || !host.clientHeight) return null;
    function fits() { return host.scrollHeight <= host.clientHeight + 1 && host.scrollWidth <= host.clientWidth + 1; }
    if (fits()) return null;
    var tree = document.createElement('div'); tree.innerHTML = richEsc(text);
    var ends = [];
    function walk(n) {
      if (n.nodeType === 3) {
        var offset = 0, segments = dialogSegmenter ? Array.from(dialogSegmenter.segment(n.data), function (s) { return s.segment; }) : Array.from(n.data);
        segments.forEach(function (s) { offset += s.length; ends.push({ node: n, offset: offset, char: s }); });
      } else if (n.nodeType === 1 && n.tagName === 'BR') {
        ends.push({ node: n.parentNode, offset: Array.prototype.indexOf.call(n.parentNode.childNodes, n) + 1, char: '\n' });
      } else for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
    }
    walk(tree); if (ends.length < 2) return null;
    function part(count, tail) {
      var range = document.createRange(), end = ends[count - 1]; range.selectNodeContents(tree);
      if (tail) range.setStart(end.node, end.offset); else range.setEnd(end.node, end.offset);
      return dialogRaw(range.cloneContents());
    }
    var lo = 1, hi = ends.length - 1, best = 0;
    while (lo <= hi) { var mid = Math.floor((lo + hi) / 2); render(part(mid)); if (fits()) { best = mid; lo = mid + 1; } else hi = mid - 1; }
    if (!best) best = 1;
    for (var k = best; k > Math.floor(best * 0.6); k--) if (/[\s.!?…。！？]/.test(ends[k - 1].char)) { best = k; break; }
    return [part(best), part(best, true)];
  }
  /** 선택창은 본문을 쪽으로 자르지 않는다. 여백·버튼 배치·높이를 맞추고, 긴 글은 같은 창 안에서 읽는다. */
  function fitQuestion(box, body, count) {
    var p = dialogPanelFx(), f = p.fit; if (!f || !box.classList.contains('chart-dialog')) return;
    var copy = body.querySelector('.dialog-copy'), words = body.querySelector('.dialog-speech'), row = body.querySelector('.askrow'), content = body.querySelector('.dialog-content');
    var face = box.classList.contains('chart-face'), many = p.choices && count >= p.choices.compactAt;
    box.classList.add('chart-question'); box.classList.remove('question-compact');
    box.style.setProperty('--dialog-pad-x', p.padX + 'px'); box.style.setProperty('--dialog-pad-right', p.padRight + 'px');
    box.style.setProperty('--dialog-pad-y', (face ? p.facePadY : many ? p.choices.padY : p.padY) + 'px');
    box.style.setProperty('--dialog-line-height', p.lineHeight); box.style.setProperty('--dialog-content-gap', p.contentGap + 'px');
    if (many) { box.style.setProperty('--dialog-choice-height', p.choices.buttonHeight + 'px'); box.style.setProperty('--dialog-choice-pad-x', p.choices.padX + 'px'); box.style.setProperty('--dialog-choice-gap', p.choices.gap + 'px'); }
    words.style.fontSize = ''; row.style.maxHeight = ''; row.style.fontSize = ''; copy.style.maxHeight = ''; copy.style.minHeight = '';
    var base = face ? p.faceHeight : p.height, bottom = parseFloat(getComputedStyle(box).bottom) || 0;
    var top = root.querySelector('.dlg-actor') || box.classList.contains('chart-face-name') ? Math.max(f.top, f.portraitRoom) : f.top;
    var limit = Math.max(1, Math.min(f.maxHeight, root.clientHeight - bottom - top));
    var baseFont = parseFloat(getComputedStyle(words).fontSize), choiceFont = parseFloat(getComputedStyle(row.querySelector('button') || row).fontSize);
    function need() { var s = getComputedStyle(body); return Math.ceil(copy.scrollHeight + row.scrollHeight + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + parseFloat(getComputedStyle(content).gap)); }
    function height() { box.style.setProperty('--dialog-height', Math.min(limit, Math.max(Math.min(base, limit), need())) + 'px'); }
    height();
    if (need() > limit + 1) {
      box.classList.add('question-compact');
      row.style.fontSize = choiceFont + 'px';
      box.style.setProperty('--dialog-pad-x', f.compactPadX + 'px'); box.style.setProperty('--dialog-pad-right', f.compactPadX + 'px');
      box.style.setProperty('--dialog-pad-y', f.compactPadY + 'px'); box.style.setProperty('--dialog-line-height', f.lineHeight); box.style.setProperty('--dialog-content-gap', f.gap + 'px');
      box.style.setProperty('--dialog-choice-height', f.choiceHeight + 'px'); box.style.setProperty('--dialog-choice-pad-x', f.choicePadX + 'px'); box.style.setProperty('--dialog-choice-gap', f.choiceGap + 'px');
      box.style.setProperty('--dialog-columns', count > 16 ? 4 : count > 8 ? 3 : 2);
      height();
      for (var font = baseFont; font >= Math.min(baseFont, f.minFont); font--) { words.style.fontSize = font + 'px'; height(); if (need() <= limit + 1) break; }
      for (var cf = choiceFont; need() > limit + 1 && cf >= Math.min(choiceFont, f.minChoiceFont); cf--) { row.style.fontSize = cf + 'px'; height(); }
    }
    // 선택지는 항상 같은 창에 남긴다. 드물게 아주 긴 본문·대량 목록이면 그 영역만 스크롤한다.
    var available = content.clientHeight, gap = parseFloat(getComputedStyle(content).gap), line = parseFloat(getComputedStyle(words).lineHeight);
    row.style.maxHeight = Math.max(f.choiceHeight, available - gap - Math.min(copy.scrollHeight, line * 2)) + 'px';
    copy.style.minHeight = line + 'px';
    if (copy.scrollHeight > copy.clientHeight + 1) copy.style.maxHeight = Math.max(line, Math.floor(copy.clientHeight / line) * line) + 'px';
    box.dataset.page = '1';
  }

  /** 글꼴의 지연 로딩·UI 배율 변경에도 현재 쪽을 다시 맞추고 닫힐 때 감시를 정리한다. */
  function watchDialog(box, refit) {
    var closed = false, pending = false, observer = null, last = '';
    var body = box.querySelector('.body'), probe = U.el('span', 'dialog-font-probe');
    probe.setAttribute('aria-hidden', 'true'); body.appendChild(probe);
    function update() {
      if (closed || pending || !box.isConnected) return;
      pending = true; requestAnimationFrame(function () { pending = false; if (!closed && box.isConnected) refit(); });
    }
    if (window.ResizeObserver) {
      observer = new ResizeObserver(function () {
        var size = body.clientWidth + ':' + body.clientHeight + ':' + probe.offsetWidth + ':' + probe.offsetHeight;
        if (size !== last) { last = size; update(); }
      }); observer.observe(body); observer.observe(probe);
    }
    if (document.fonts) { document.fonts.ready.then(update); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', update); }
    return function () { closed = true; if (observer) observer.disconnect(); if (document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener('loadingdone', update); };
  }

  // ---------------------------------------------------------------- 대화창 위에 서는 사람들
  /* 무릎상(머리부터 무릎까지 서 있는 그림)은 대화창 윗변에 발을 딛고 선다.
     · 두 사람(duo): 왼쪽 사람은 그림 왼쪽 끝이 대화창 왼쪽 끝에, 오른쪽 사람은 그림 오른쪽 끝이 대화창 오른쪽 끝에 맞는다.
     · 구도는 하나: 어디서든 말하는 사람은 제독(왼쪽)과 마주 선다(오른쪽). 제독 혼잣말은 방금 마주 선 사람과, 없으면 제독만 왼쪽에.
     · 바다·뭍(탐험·해전)에서는 무릎상 대신 두 사람 얼굴(액자 흉상)만. 특별한 사건(가족·연인·부하끼리 썸·왕녀 — isSpecial)만 무릎상.
     · 도서관(책 보기)·술집(이야기)만 예전 구도 — 혼자 가운데(G.FX.stand.soloCity)·대화창 안 얼굴 칸이 그 자리에 맞게 섞인다 (keepScene)
     · 무릎상과 얼굴(흉상)을 섞지 않는다: 두 사람 다 무릎상이 있어야 무릎상, 한 사람이라도 없거나 파일을 못 읽으면 둘 다 얼굴.
     · 그림은 화면 UI(도시 이름판·건물 메뉴·HUD·아래 단추줄)보다 아래 층(.dlg-actors, z 13)에 그려 UI를 가리지 않는다.
       이름표만 대화창 층에 두어 눌러서 인물 이야기를 볼 수 있게 한다. */
  function standFx() {
    var d = { top: 60, sink: 6, aspect: 0.6667, minH: 360, maxH: 640, fitMax: 1.2, bustW: 260, bustH: 260, soloCity: true, npcDuo: true }, f = (G.FX && G.FX.stand) || {}, o = {}, k;
    for (k in d) o[k] = f[k] == null ? d[k] : f[k];
    o.frameBottom = f.frameBottom || {};
    return o;
  }
  /* 무릎상의 머리끝 자리 (그림 높이에 대한 비율, 0 = 맨 위): 그림마다 머리 위 빈칸이 달라 같은 키로 세우면 제독이 작아 보였다
     (기본 제독 512×512는 13%, 다른 제독 그림 4%, 사람들 1024×1536은 1% 안팎). 그림의 투명한 윗부분을 재고,
     픽셀을 못 읽으면(file://) 아래 표 · 없으면 1%로 본다. 두 사람이 마주 서면 머리끝을 맞춰 키를 고른다 (dialogShell layout) */
  var STAND_TOP = { 'characters/player_half': 0.133, 'characters/player_half_ganghui': 0.008, 'characters/player_half_sea_dog': 0.008, 'characters/player_half_sea_dog_old': 0.008, 'characters/player_half_hat_spinner': 0, 'characters/player_half_hat_spinner_old': 0 }, topMemo = {};
  function figureTop(img, key) {
    if (topMemo[key] != null) return topMemo[key];
    var t = null;
    try {
      var w = 48, h = Math.max(8, Math.round(48 * img.naturalHeight / img.naturalWidth)), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      var d = g.getImageData(0, 0, w, h).data;
      for (var y = 0; y < h && t == null; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { t = y / h; break; }
    } catch (e) { t = null; }
    if (t == null) t = STAND_TOP[key] != null ? STAND_TOP[key] : /^characters\/player_half/.test(key) ? 0.039 : 0.01;
    return (topMemo[key] = t);
  }
  UI.figureTop = figureTop;   // 시험용
  /** 같은 이름의 등장인물은 자기 초상과 이야기를 쓴다. */
  function isPlayer(who) {
    var S = G.Game && G.Game.state, p = S && S.player;
    if (!p || !who) return false;
    if (who === p || who.rigId === 'player') return true;
    if (who.rigId || who.portrait !== p.portrait) return false;
    // 옛 제독 대사는 초상이 비었어도 portrait 필드를 넘긴다. 이름만 있는 역사 인물과 구분한다.
    return !!who.portrait || (who.name === p.name && Object.prototype.hasOwnProperty.call(who, 'portrait'));
  }
  UI.isPlayerSpeaker = isPlayer;
  // 화자의 말이 처음 보일 때 딱 한 번. 대화 상대, 미리보기용 초상, 쪽 넘김과 창 크기 변경은 세지 않는다.
  function noteMateSpeech(who, text) {
    if (who.noMateAffinity || isPlayer(who) || !G.R || !G.R.mateSpoke) return;
    var id = who.mateId || (who.portrait && who.portrait.mateId);
    if (id && text && bareText(text).trim()) G.R.mateSpoke(id);
  }
  function halfKeyOf(who) {
    if (!who || who.noHalf || !G.Img || !G.Img.pick) return null;
    // 검수에서 제외된 몸통을 다른 사람의 무릎상으로 우회하지 않는다.
    // 초상은 그대로 두고 기존의 '두 사람 모두 얼굴상' 구도로 돌아간다.
    if (!isPlayer(who) && who.portrait && !(who.portrait instanceof HTMLCanvasElement) && G.Art && G.Art.portraitKeys) {
      var face = G.Img.pick(who.portraitChain || G.Art.portraitKeys(who.portrait));
      if (face && G.PORTRAIT_REJECTED_HALVES && G.PORTRAIT_REJECTED_HALVES[face + '_half']) return null;
    }
    var chain = who.half;
    if (!chain && isPlayer(who) && G.Img.chain.heroHalf) chain = G.Img.chain.heroHalf();   // 제독은 생김새·나이에 맞는 무릎상
    if (!chain && who.portrait && !(who.portrait instanceof HTMLCanvasElement) && G.Art && G.Art.portraitKeys && G.Img.chain.halfFor) {
      try { chain = G.Img.chain.halfFor(who.portraitChain || G.Art.portraitKeys(who.portrait)); } catch (e) { chain = null; }
    }
    return chain && chain.length ? { chain: chain, key: G.Img.pick(chain) } : null;
  }
  var talking = 0, untalkTimer = 0, hiddenPanels = [];
  /* 같은 건물 안에서 마지막으로 마주 선 상대 — 제독이 혼자 고민하는 물음(「어떻게 할까?」)도 그 사람과 마주 선 구도로 보여 준다 */
  var lastPartner = null, storyPartner = null;   // storyPartner: 이야기 모드에서 지금 장면에 마주한 사람
  /** 건물 메뉴 밖(바다·뭍·창 위)에서: 방금(1분 안) 마주 선 사람 */
  function recentPartner() { var lp = lastPartner; return lp && Date.now() - lp.t < 60 * 1000 ? lp.who : null; }
  /** 도서관(책 보기)·술집(이야기)은 예전 구도를 그대로 쓴다 — 혼자 선 사람·대화창 안 얼굴 칸·마주 보기가 그 자리에 맞게 섞인다 */
  function keepScene() {
    var S = G.Game && G.Game.state, C = G.Scenes && G.Scenes.city;
    if (!S || !S.loc || S.loc.mode !== 'city' || !C || !C.current) return false;
    var cur = null; try { cur = C.current(); } catch (e) { cur = null; }
    return !!cur && (cur.kind === 'library' || cur.kind === 'tavern');
  }
  UI.keepScene = keepScene;
  /** 바다·뭍(탐험·해전 포함)에서는 두 사람 다 액자 흉상(얼굴)만 — 무릎상 두 사람은 특별한 사건에만 */
  function seaOrLand() { var S = G.Game && G.Game.state; return !!(S && S.loc && (S.loc.mode === 'sea' || S.loc.mode === 'land')); }
  /** 특별한 사건의 사람: who.special(부하끼리 썸·왕녀 등) 또는 제독의 가족(아내·둘째 부인·아이) */
  function isSpecial(who) {
    if (!who) return false;
    if (who.special) return true;
    var S = G.Game && G.Game.state, p = S && S.player, nm = who.name;
    if (!p || !nm || isPlayer(who)) return false;
    try {
      var names = [];
      if (p.wife && G.Family && G.Family.wifeName) names.push(G.Family.wifeName());
      if (G.Wives && G.Wives.name) (p.wives2 || []).forEach(function (w) { names.push(G.Wives.name(w)); });
      (p.kids || []).forEach(function (k) { if (k.name) names.push(k.name); });
      return names.some(function (n) { return n && (nm === n || nm.indexOf(n + ' (') === 0); });   // 아이 이름 뒤에 「(9세 · …)」가 붙기도 한다
    } catch (e) { return false; }
  }
  UI.isSpecial = isSpecial;
  function partnerFor(menu) {
    var lp = lastPartner;
    return lp && menu && lp.menu === menu && menu.isConnected && Date.now() - lp.t < 15 * 60 * 1000 ? lp.who : null;
  }
  /* 대화가 이어질 때(한마디 → 다음 한마디) 사이에 감춘 것이 잠깐 나타났다 사라지지 않게, 끝난 뒤 조금 기다렸다 되돌린다 */
  function setTalking(d) {
    talking = Math.max(0, talking + d);
    clearTimeout(untalkTimer);
    if (talking > 0) { if (root) root.classList.add('talking'); return; }
    untalkTimer = setTimeout(function () {
      if (talking > 0) return;
      if (root) root.classList.remove('talking');
      hiddenPanels.forEach(function (p) { p.classList.remove('talk-hidden'); }); hiddenPanels = [];
    }, 160);
  }
  /* 선 사람의 몸(그림 상자 가운데 60%)과 많이 겹치는 화면 패널(건물 메뉴·할 일·도시 이름판)은 대화하는 동안 감춘다 — 그림이 UI를 가리지도, UI 뒤에 사람이 묻히지도 않게 */
  var TALK_PANELS = '.cmdmenu, .todo, .city-banner, .fleetpanel';
  function hidePanelsUnder(rects) {
    if (!screenEl) return;
    [].forEach.call(screenEl.querySelectorAll(TALK_PANELS), function (p) {
      var r = stageRect(p), area = r.width * r.height, hit = 0;
      if (!area) return;
      rects.forEach(function (a) {
        var x1 = Math.max(r.left, a.left), x2 = Math.min(r.right, a.right), y1 = Math.max(r.top, a.top), y2 = Math.min(r.bottom, a.bottom);
        if (x2 > x1 && y2 > y1) hit += (x2 - x1) * (y2 - y1);
      });
      var hide = hit > Math.max(1500, area * 0.03);
      if (hide && hiddenPanels.indexOf(p) < 0) { p.classList.add('talk-hidden'); hiddenPanels.push(p); }
    });
  }
  /** 무대(1600×900) 좌표로 본 요소의 상자 */
  function stageRect(el) {
    var r = el.getBoundingClientRect(), R = root.getBoundingClientRect(), k = root.offsetWidth ? R.width / root.offsetWidth : 1;
    k = k || 1;
    return { left: (r.left - R.left) / k, top: (r.top - R.top) / k, right: (r.right - R.left) / k, bottom: (r.bottom - R.top) / k, width: r.width / k, height: r.height / k };
  }

  /** 대화 껍데기. duo(두 사람이 마주 봄)와 혼자 말하는 사람. */
  /* opts.noStand: 대화창 위에 사람을 세우지 않고 대화창 안의 얼굴만 (장면 그림을 가리지 않게 — js/systems/familyevent.js) */
  function dialogShell(back, opts, asking) {
    if (G.Shipwrecks && opts.rigId && opts.rigId.indexOf('hist:') === 0) G.Shipwrecks.meet(opts.rigId.slice(5));
    // 장면 그림 위에서는 기본적으로 얼굴만 쓴다. standInScene을 명시한 사건 화자는 무릎상으로 세운다.
    if (root && root.classList.contains('scenepic-on') && !opts.noStand && !opts.standInScene) opts = Object.assign({}, opts, { noStand: true, layout: null, partner: null });
    var duo = opts.layout === 'duo' && opts.partner, partner = opts.partner, side = opts.side, choiceSide = opts.choiceSide;
    var rigs = [], box, F = standFx(), actors = [], layer = null, ro = null, stage;
    var S = G.Game && G.Game.state;
    // 아래 층에 세울 수 있나: 다른 창(교역소 표·미니게임 등)이 열려 있지 않고, 건물 메뉴·도시 이름판이 있는 화면일 때.
    // 아니면 예전처럼 대화창 층에 세운다(창 뒤에 숨지 않게). 혼자 말하는 사람은 아래 층에 세울 수 있을 때만 선다
    var low = !!(root && !UI.busy() && screenEl && screenEl.querySelector('.cmdmenu, .city-banner'));
    var menuEl = low ? screenEl.querySelector('.cmdmenu') : null;
    // 이야기 모드(「아버지의 사진」)는 사건이다 — 어느 화면(술집·도서관·바다·뭍)에서든 마주 선 무릎상 둘로 (얼굴 ↔ 무릎상으로 바뀌지 않게)
    var story = !!(root && S && S.player && ((G.Story && G.Story.active && G.Story.active()) || (G.SongStory && G.SongStory.active && G.SongStory.active()) || (G.JHook && G.JHook.active && G.JHook.active()) || (G.GoldSea && G.GoldSea.active && G.GoldSea.active()) || (G.Arslan && G.Arslan.active && G.Arslan.active())));   // 「바닷길 노래」도 (js/systems/song.js)
    var keep = !story && keepScene();
    // 이야기 모드에서 제독 혼자의 말·물음(진행기 밖의 대사): 이 장면에서 방금 마주했던 사람과 둘이 선다. 사람 없는 내레이션이 오면 장면이 바뀐 것으로 본다
    if (story && !opts.portrait && !opts.name) storyPartner = null;
    if (story && !duo && !opts.noStand && isPlayer(opts) && storyPartner && Date.now() - storyPartner.t < 10 * 60 * 1000) { duo = true; partner = storyPartner.who; side = 'left'; choiceSide = 'left'; }
    if (!keep) {
      /* 한 가지 구도: 어디서든(도시·바다·뭍·해전·창이 열려 있을 때도) 말하는 사람은 제독과 마주 선다 — 제독 왼쪽 · 상대 오른쪽.
         혼자 가운데 서는 구도와 대화창 안 얼굴 칸은 쓰지 않는다 (사람이 없는 말·noStand 장면만 예전 대화창).
         두 사람을 이미 정해 준 대화(부하끼리의 썸 등)는 그대로. 도서관·술집은 예전 구도 그대로 (keepScene) */
      if (!opts.noStand && (opts.portrait || isPlayer(opts)) && S && S.player && !duo) {   // 제독은 초상이 없어도 무릎상(heroHalf)으로 선다
        duo = true;
        if (isPlayer(opts)) { partner = partnerFor(menuEl) || recentPartner(); side = 'left'; choiceSide = 'left'; }
        else { side = 'right'; choiceSide = choiceSide || 'left'; partner = { name: S.player.name, rigId: 'player', portrait: S.player.portrait, half: G.Img && G.Img.chain.heroHalf ? G.Img.chain.heroHalf() : null }; }
      }
    }
    // 제독 혼자의 물음·혼잣말: 방금 마주 섰던 사람이 있으면 그 사람과 함께 선다 (제독 = 왼쪽, 고르는 쪽)
    if (keep && !duo && low && !opts.noStand && isPlayer(opts) && partnerFor(menuEl)) { duo = true; partner = partnerFor(menuEl); side = 'left'; choiceSide = 'left'; }
    // 도시 안에서 혼자 말하던 사람(여급·수위·거간꾼·거리의 마을 사람…)도 동료처럼 제독과 마주 선 무릎상 대화로 (G.FX.stand.npcDuo).
    // 무릎상이 없는 사람만 그 자리에 흉상으로 선다. who.solo = true면 예전처럼 혼자 가운데에
    if (keep && !duo && low && !opts.noStand && F.npcDuo && opts.portrait && !opts.solo && !isPlayer(opts) && S && S.loc && S.loc.mode === 'city' && S.player) {
      duo = true; side = 'right'; choiceSide = choiceSide || 'left';
      partner = { name: S.player.name, rigId: 'player', portrait: S.player.portrait, half: G.Img && G.Img.chain.heroHalf ? G.Img.chain.heroHalf() : null };
    }
    var solo = keep && !duo && !opts.noStand && !!opts.portrait && low && (!F.soloCity || (S && S.loc && S.loc.mode === 'city'));
    var soloHalf = solo ? halfKeyOf(opts) : null;
    if (soloHalf && !soloHalf.key) soloHalf = null;
    if (!duo && !solo) {
      box = U.el('div', 'dlg' + (asking ? ' ask' : '') + (opts.portrait ? '' : ' noportrait'));
      box.innerHTML = (opts.portrait ? '<div class="pframe wood"></div>' : '') + '<div class="body parch"></div>';
      if (opts.name) {
        var oldName = U.el('div', 'name wood', U.esc(opts.name));
        if (!opts.portrait) oldName.style.left = '24px';
        box.appendChild(oldName);
        if (G.Bio) G.Bio.tag(oldName, opts);
      }
      if (opts.portrait) {
        var frame = box.querySelector('.pframe');
        frame.appendChild(portraitNode(opts, 134, !!opts.name && !!dialogPanelFx().height));
        if (G.Bio) G.Bio.tag(frame, opts);
        setTalking(1);
      }
      chartDialog(box); back.appendChild(box);
      return { box: box, face: !!opts.portrait, layout: function () { if (opts.portrait) fitFace(box, opts); }, destroy: function () { if (opts.portrait) setTalking(-1); } };
    }

    stage = U.el('div', 'dlg-stage' + (duo ? ' duo' : ' solo') + (asking ? ' ask' : ''));
    layer = U.el('div', 'dlg-actors');
    if (low) root.appendChild(layer); else stage.appendChild(layer);
    function addActor(who, side, active, half) {
      var tall = !!(half && half.key);
      var actor = U.el('div', 'dlg-actor ' + side + (tall ? ' tall' : ' bust') + (active ? ' active' : ''));
      var art = U.el('div', 'actor-art'); actor.appendChild(art);
      if (G.PortraitRig) {
        rigs.push(G.PortraitRig.mount(art, {
          portrait: tall ? null : who && who.portrait, chain: tall ? half.chain : who && who.portraitChain, profile: tall ? 'half' : 'bust', side: side === 'center' ? 'right' : side,
          state: active ? (asking ? 'react' : 'talk') : 'listen', emotion: active ? (opts.emotion || 'neutral') : 'neutral',
          anchors: who && who.rigAnchors, alt: who && who.name, noFace: !!(who && who.rigNoFace), dockBottom: !tall
        }));
      } else {
        var p = portraitNode(who, 280, !tall);
        if (p) {
          if (!tall) { p.style.removeProperty('width'); p.style.removeProperty('height'); }
          art.appendChild(p);
        }
      }
      layer.appendChild(actor);
      var an = null;
      if (duo && who && who.name) { an = U.el('div', 'actor-name wood ' + (side === speakerSide ? 'speaking' : 'quiet'), U.esc(who.name)); stage.appendChild(an); if (G.Bio) G.Bio.tag(an, who); }   // 지금 말하는 사람의 이름표만 밝게 (UI QA 2026-10-11 #4)
      chartName(an);
      var A0 = { el: actor, name: an, side: side, tall: tall, scale: who && who.standScale > 0 ? Math.min(1, who.standScale) : 1, aspect: 0,
        fbox: tall && G.PORTRAIT_FACES && G.PORTRAIT_FACES[half.key] ? G.PORTRAIT_FACES[half.key].box : null };   // 얼굴 자리 (그림 안 비율) — 발표 그림이 얼굴을 가리지 않게 (UI.stageInfo)   // standScale: 아이처럼 키가 작은 사람 (어른 = 1)
      A0.trim = tall ? G.Img.heroTrim(half.key) : 0;
      actors.push(A0);
      // 그림의 실제 가로세로 비를 따른다 — 제독 무릎상(512×512 정사각)도 1024×1536 그림과 같은 키로 서게
      if (tall && G.Img.load) {
        try {
          var pr = G.Img.load(half.key);
          if (pr && pr.then) pr.then(function (img) {
            if (img && img.naturalWidth && img.naturalHeight) {
              var bottom = F.frameBottom && F.frameBottom[half.key];
              bottom = bottom > 0 && bottom <= 1 ? bottom : 1;
              // 원화는 한 장 그대로 둔다. 지정한 인물만 밑의 투명 여백을 뺀 상자로 표시한다.
              A0.aspect = img.naturalWidth / img.naturalHeight / bottom;
              A0.top0 = figureTop(img, half.key) / bottom;
              if (bottom < 1) {
                art.style.bottom = 'auto'; art.style.height = (100 / bottom) + '%';
                actor.dataset.frameBottom = String(bottom);
                if (A0.fbox) A0.fbox = [A0.fbox[0], A0.fbox[1] / bottom, A0.fbox[2], A0.fbox[3] / bottom];
              }
              layout();
            }
            else toFaces();   // 무릎상 파일을 읽지 못하면 두 사람 다 얼굴로 (한 사람만 얼굴이 되지 않게)
          }, function () { toFaces(); });
        } catch (e) { /* 그림이 없으면 기본 비율 */ }
      }
    }
    /* 무릎상 파일을 읽지 못했을 때: 선 사람들을 모두 얼굴(흉상)로 다시 세운다 */
    var duoCast = null, facesNow = false;
    function toFaces() {
      if (facesNow || !box || !box.isConnected) return;
      facesNow = true;
      rigs.forEach(function (r) { if (r) r.destroy(); }); rigs = [];
      actors.forEach(function (a) { if (a.el.parentNode) a.el.parentNode.removeChild(a.el); if (a.name && a.name.parentNode) a.name.parentNode.removeChild(a.name); });
      actors = [];
      if (duoCast) {
        if (duoCast.left) addActor(duoCast.left, 'left', duoCast.active === 'left', null);
        if (duoCast.right) addActor(duoCast.right, 'right', duoCast.active === 'right', null);
      } else addActor(opts, 'center', true, null);
      layout();
    }
    var speakerSide = 'center';
    if (duo) {
      speakerSide = side === 'left' ? 'left' : 'right';
      var left = speakerSide === 'left' ? opts : partner;
      var right = speakerSide === 'right' ? opts : partner;
      var activeSide = asking ? (choiceSide || (speakerSide === 'left' ? 'right' : 'left')) : speakerSide;
      // 바다·뭍에서는 특별한 사건(가족·연인·부하끼리 썸·왕녀)이 아니면 두 사람 얼굴(흉상)만 — 무릎상은 과하다
      var faces = seaOrLand() && !story && !isSpecial(left) && !isSpecial(right);
      // 무릎상과 얼굴을 섞지 않는다: 두 사람 다 무릎상이 있을 때만 무릎상, 한 사람이라도 없으면 둘 다 얼굴
      var hl = left ? halfKeyOf(left) : null, hr = right ? halfKeyOf(right) : null;
      if ((left && !(hl && hl.key)) || (right && !(hr && hr.key))) faces = true;
      duoCast = { left: left, right: right, active: activeSide };
      if (left) addActor(left, 'left', activeSide === 'left', faces ? null : hl);       // 제독 혼잣말에 방금 마주 선 사람이 없으면 제독만 왼쪽에
      if (right) addActor(right, 'right', activeSide === 'right', faces ? null : hr);
      var other = isPlayer(left) ? right : isPlayer(right) ? left : right;
      if ((low || !keep) && other && !isPlayer(other)) lastPartner = { who: other, menu: menuEl, t: Date.now() };
      if (story && other && !isPlayer(other) && other.portrait) storyPartner = { who: other, t: Date.now() };
    } else {
      addActor(opts, 'center', true, soloHalf);
      if (low && !isPlayer(opts)) lastPartner = { who: opts, menu: menuEl, t: Date.now() };
    }
    box = U.el('div', 'dlg duo' + (duo ? '' : ' solo') + (asking ? ' ask' : '') + ' speaker-' + speakerSide);
    box.innerHTML = '<div class="body parch"></div>';
    if (opts.name) { var nmEl = U.el('div', 'name wood', U.esc(opts.name)); box.appendChild(nmEl); if (G.Bio) G.Bio.tag(nmEl, opts); }
    chartDialog(box); stage.appendChild(box); back.appendChild(stage);
    setTalking(1);

    /* 대화창 자리를 재어 사람들을 세운다 (쪽이 바뀌거나 선택지가 붙어 대화창 높이가 바뀌면 다시) */
    function layout() {
      if (!box.isConnected || !root) return;
      var b = stageRect(box), foot = b.top + F.sink, panel = dialogPanelFx();
      if (!low) { var L = stageRect(layer); b = { left: b.left - L.left, right: b.right - L.left, top: b.top - L.top, width: b.width }; foot = b.top + F.sink; }
      // 자리가 모자라면(글씨·창 크기를 키워 UI 층이 낮을 때) 키를 줄여 머리가 화면 위로 나가지 않게 — 그래도 240 아래로는 줄이지 않는다
      var room = foot - F.top, h = Math.max(Math.min(F.minH, Math.max(240, room)), Math.min(F.maxH, room)), w = Math.round(h * F.aspect);
      var cores = [];
      // 마주 선 두 사람의 머리끝을 맞춘다: 머리 위 빈칸이 큰 그림(기본 제독 13%)을 그만큼 키운다 — 아랫단(무릎)은 대화창 윗변 그대로, 최대 fitMax배
      var talls = actors.filter(function (a) { return a.tall; }), refTop = talls.length > 1 ? Math.min.apply(null, talls.map(function (a) { return a.top0 == null ? 0.01 : a.top0; })) : null;
      actors.forEach(function (a) {
        var fit = a.tall && refTop != null ? U.clamp((1 - refTop) / (1 - (a.top0 == null ? refTop : a.top0)), 1, F.fitMax || 1.2) : 1;
        if (a.trim) fit = 1 / (1 - a.trim);  // 혼자 설 때도 마주 설 때도 같은 높이로
        a.el.dataset.fit = fit.toFixed(3); a.el.dataset.top0 = a.top0 == null ? '' : a.top0.toFixed(3);
        var aw = a.tall ? Math.round(h * (a.aspect || F.aspect) * a.scale * fit) : F.bustW, ah = a.tall ? Math.round(h * a.scale * fit) : F.bustH, x;
        var nameWidth = panel.nameWidth ? Math.min(panel.nameWidth, b.width * 0.42) : 0, nameTop = b.top - (panel.nameLift || 20);
        var inset = panel.nameInset == null ? 24 : panel.nameInset, nameLeft = a.side === 'right' ? b.right - inset - nameWidth : a.side === 'left' ? b.left + inset : b.left + (b.width - nameWidth) / 2;
        var alignedBust = !a.tall && a.name && nameWidth && box.classList.contains('chart-dialog');
        var actorBottom = foot;
        if (alignedBust) {
          // 얼굴 칸과 이름표의 폭·중심을 맞추고 얼굴 아랫단을 이름표 윗변에 놓는다.
          aw = nameWidth; actorBottom = nameTop + panel.bustOverlap;
          ah = Math.max(1, Math.min(F.bustH, actorBottom - F.top));
        }
        a.el.classList.toggle('chart-bust', !!alignedBust);
        if (a.side === 'left') x = b.left;
        else if (a.side === 'right') x = b.right - aw;
        else x = b.left + (b.width - aw) / 2;
        if (alignedBust) x = nameLeft;
        var st = a.el.style;
        st.left = Math.round(x) + 'px'; st.width = aw + 'px'; st.height = ah + 'px';
        st.top = Math.round(actorBottom - ah) + 'px';
        if (a.name) {   // 이름표: 대화창 윗변에 걸친 나무패 — 왼쪽 사람은 왼쪽 끝, 오른쪽 사람은 오른쪽 끝 (대화창 이름패와 같은 자리)
          var ns = a.name.style;
          ns.top = Math.round(nameTop) + 'px';
          if (nameWidth) { ns.width = nameWidth + 'px'; ns.height = panel.nameHeight + 'px'; }
          if (a.side === 'right') { ns.left = Math.round(b.right - inset) + 'px'; ns.transform = 'translateX(-100%)'; }
          else if (a.side === 'left') { ns.left = Math.round(b.left + inset) + 'px'; ns.transform = 'none'; }
          else { ns.left = Math.round(x + aw / 2) + 'px'; ns.transform = 'translateX(-50%)'; }
        }
        var top = actorBottom - ah;
        cores.push(a.tall ? { left: x + aw * 0.2, right: x + aw * 0.8, top: top + ah * 0.03, bottom: b.top } : { left: x, right: x + aw, top: top, bottom: b.top });
      });
      if (low) hidePanelsUnder(cores);
      publishStage();
    }
    /* 지금 선 사람들의 얼굴 자리와 이름표 윗변 (#ui 좌표) — 보고·발표 자리의 발견물 그림(G.Scenes.discoveryShow)이 이것을 보고 자리를 잡는다 */
    function publishStage() {
      try {
        var faces = [], nameTop = stageRect(box).top;
        actors.forEach(function (a) {
          if (!a.el.isConnected) return;
          var r = stageRect(a.el), fb = a.fbox;
          if (fb) faces.push({ left: r.left + fb[0] * r.width, top: r.top + fb[1] * r.height, right: r.left + (fb[0] + fb[2]) * r.width, bottom: r.top + (fb[1] + fb[3]) * r.height });
          else if (a.tall) faces.push({ left: r.left + r.width * 0.3, top: r.top, right: r.left + r.width * 0.7, bottom: r.top + r.height * 0.24 });   // 얼굴 자리 자료가 없으면 머리 쪽 어림
          else faces.push({ left: r.left + r.width * 0.2, top: r.top, right: r.left + r.width * 0.8, bottom: r.top + r.height * 0.7 });
          if (a.name && a.name.isConnected) nameTop = Math.min(nameTop, stageRect(a.name).top);
        });
        var nm = box.querySelector('.name'); if (nm && nm.offsetParent) nameTop = Math.min(nameTop, stageRect(nm).top);
        UI.stageInfo = { faces: faces, nameTop: nameTop, actorsOnTop: !low, t: Date.now() };
        document.dispatchEvent(new CustomEvent('pu-dlg-layout', { detail: UI.stageInfo }));
      } catch (e) { /* 자리를 못 재면 그대로 */ }
    }
    if (window.ResizeObserver) { ro = new ResizeObserver(layout); ro.observe(box); }
    requestAnimationFrame(layout);
    function relayout() { layout(); requestAnimationFrame(function () { requestAnimationFrame(layout); }); }   // 통역 창이 붙으면 대화창이 한 틀 뒤에 올라간다
    return {
      box: box, layout: relayout, layer: layer, toFaces: toFaces,
      destroy: function () {
        if (ro) ro.disconnect();
        rigs.forEach(function (r) { if (r) r.destroy(); });
        if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
        UI.stageInfo = null;
        setTalking(-1);
      }
    };
  }

  // 시설 대화는 인물과 통역 그림이 그려진 뒤에 연다. 아래 층에 따로 선 사람도 확인한다.
  function revealDialog(back, shell, ready) {
    var box = shell.box, layer = shell.layer, city = G.Scenes.city;
    if (!box.querySelector('.interp') && !(city && city.current && city.current())) return ready();
    function missingKnee() {
      return layer && Array.prototype.some.call(layer.querySelectorAll('.tall img.rig-fallback'), function (im) { return !im.naturalWidth; });
    }
    function waiting() {
      return box.querySelector('.ipf canvas.img-wait, .pframe canvas.img-wait') ||
        (layer && layer.querySelector('canvas.img-wait')) || missingKnee();
    }
    if (!waiting()) return ready();
    // 창은 자리를 잡은 채로 감추고, 뒤의 시설이나 아직 보이지 않는 선택지에 입력이 새지 않게 한다.
    var panel = back.firstElementChild;
    panel.style.visibility = 'hidden';
    if (layer) layer.style.visibility = 'hidden';
    back.style.pointerEvents = 'auto';
    var unkey = pushKey(function () { return true; });
    function block(e) { e.stopImmediatePropagation(); }
    back.addEventListener('click', block, true);
    var observer, timer, check;
    var painted = new Promise(function (resolve) {
      check = function () { if (!waiting()) resolve(); };
      observer = new MutationObserver(check);
      var watch = { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] };
      observer.observe(box, watch);
      if (layer) {
        observer.observe(layer, watch);
        layer.addEventListener('load', check, true);
      }
      timer = setTimeout(function () {
        if (missingKnee()) shell.toFaces();
        [box, layer].forEach(function (el) {
          if (el) el.querySelectorAll('canvas.img-wait').forEach(G.Img.showFallback);
        });
        resolve();
      }, dialogPanelFx().portraitWaitMs);
    });
    G.Img.wait(painted).then(function () {
      clearTimeout(timer); observer.disconnect();
      if (layer) { layer.removeEventListener('load', check, true); layer.style.visibility = ''; }
      panel.style.visibility = ''; back.style.pointerEvents = '';
      back.removeEventListener('click', block, true); unkey();
      if (box.isConnected) ready();
    });
  }

  /** 화면 위쪽에 붙여 두는 작은 쪽지 (대화가 이어지는 동안 무엇에 관한 이야기인지 보여 준다). 돌려준 함수를 부르면 사라진다 */
  UI.pin = function (html) {
    var el = U.el('div', 'pinnote parch', html);
    (modalRoot || document.body).appendChild(el);
    return function () { if (el.parentNode) el.parentNode.removeChild(el); };
  };

  // ---------------------------------------------------------------- dialog (say)
  /** opts: 기존 화자 필드 + {layout:'duo', partner:화자, side, emotion} */
  /* 사람이 하는 말 다듬기: 말 속에 섞인 셈·규칙 안내(괄호 안의 숫자·「명성 +」 따위, 끝에 붙은 「— 새 단서」)는 말에서 빼고 알림으로 보여 주고,
     말 가운데의 줄표( — )는 쉼표·마침표로 바꾼다. 「」『』 안(이름·제목)은 건드리지 않는다. 돌려주는 값: {text, notes} */
  var NOTE_RE = /\d|명성|금화|신뢰|악명|규율|피로|충성|단계|필요|닢|일 뒤|남은/;
  UI.tidySpeech = function (text) {
    var notes = [], t = String(text == null ? '' : text);
    if (!G.I18N || G.I18N.isKo()) t = U.koreanNames(t);
    if (/<\w/.test(t) && !/<span class="muted">/.test(t)) return { text: t, notes: notes };   // 표·그림 같은 HTML은 그대로
    // 끝에 붙은 안내: 「\n\n— 새 단서: …」, 「\n— …」
    t = t.replace(/\n+\s*—\s*([^\n]+)\s*$/, function (m, x) { notes.push(x.trim()); return ''; });
    // 괄호 안의 셈·규칙 (이름 괄호 「피달구 (Fidalgo)」나 「(한참 뒤)」 같은 지문은 남긴다)
    var t0 = t, n0 = notes.length;
    t = t.replace(/\s*\(([^()]*)\)/g, function (m, x) {
      if (!NOTE_RE.test(x)) return m;
      notes.push(x.replace(/^\s+|\s+$/g, '')); return '';
    });
    // 그 쪽이 괄호 지문 하나뿐이었으면 다 빠져 빈 대화창이 된다 — 숫자가 없는 지문(「(…금화 상자 앞에서 한참을 서 있다)」)은 남긴다 (2026-10-26 메디치 정산)
    if (!/[가-힣A-Za-z0-9]/.test(t) && notes.slice(n0).every(function (x) { return !/\d/.test(x); })) { t = t0; notes.length = n0; }
    // 말 가운데 줄표 — 「」『』 밖에서만, 이름 속 줄표(「별의 길 — 쿠페의 항로」 같은 발견·물건 이름)도 건드리지 않는다
    t = t.split(dashSplitter()).map(function (part, i) {
      if (i % 2) return part;
      return part.replace(/([다요오죠네군소까]|[!?….])\s+—\s+/g, function (m, ch) { return /[!?….]/.test(ch) ? ch + ' ' : ch + '. '; })
        .replace(/\s+—\s+/g, ', ');
    }).join('');
    t = t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '').replace(/ {2,}/g, ' ');
    return { text: t, notes: notes.filter(Boolean) };
  };
  var dashRe = null;
  function dashSplitter() {
    if (dashRe) return dashRe;
    var names = [];
    (G.DISCOVERIES || []).forEach(function (d) { if (/ — /.test(d.name || '')) names.push(d.name); });
    Object.keys(G.ITEM || {}).forEach(function (k) { var n = G.ITEM[k] && G.ITEM[k].name; if (n && / — /.test(n)) names.push(n); });
    var esc = names.sort(function (a, b) { return b.length - a.length; }).map(function (n) { return n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    dashRe = new RegExp('(「[^」]*」|『[^』]*』' + (esc.length ? '|' + esc.join('|') : '') + ')');
    return dashRe;
  }
  /** 다듬다 빠진 셈·안내를 알림으로 */
  function noteToast(notes) { (notes || []).forEach(function (n, i) { setTimeout(function () { UI.toast(n.replace(/^—\s*/, ''), 'scroll', 4600); }, 250 + i * 350); }); }
  /** 세상의 소식 다듬기: 【…】 머리표와 줄표를 걷어 내고 이야기하듯 */
  UI.tidyNews = function (text) {
    var t = String(text == null ? '' : text);
    t = t.replace(/^【[^】]*(소식|유행|시장)】\s*/, '');
    t = t.replace(/^【([^】]+)】\s*/, '');
    t = t.replace(/^(?:소식|소문|철새 소식|새 도시 소식):\s*/, '');
    t = t.split(dashSplitter()).map(function (part, i) {
      if (i % 2) return part;
      return part.replace(/([.!?。！？])\s+—\s+/g, '$1 ').replace(/조짐\s+—\s+/g, '').replace(/([다요오])\s+—\s+/g, '$1. ').replace(/\s+—\s+/g, ', ');
    }).join('');
    t = t.replace(/([.!?。！？])\s*,\s*/g, '$1 ').replace(/ {2,}/g, ' ').trim();
    return !G.I18N || G.I18N.isKo() ? U.koreanNames(t) : t;
  };

  UI.say = function (text, opts) {
    var picWait = G.FamEv && G.FamEv.pendingPic && G.FamEv.pendingPic();
    if (picWait) return picWait.then(function () { return UI.say(text, opts); });
    opts = withFace(opts || {});
    var pages = Array.isArray(text) ? text.slice() : String(text).split('\f');
    if (G.R && G.R.heroSay) pages = pages.map(function (pg) { return G.R.heroSay(pg, opts); });   // 여성 제독을 부르는 말 · 제독의 아이가 하는 말 (js/core/rules.js — 한국어만)
    // 다른 언어: 쪽을 다듬거나(괄호 안내·줄표) 얼굴 칸에 맞춰 자르기 전에 원문 그대로 사전에서 찾는다 — 다듬은 뒤의 글은 열쇠와 달라진다 (2026-11-12 영어 ⑤)
    if (G.I18N && !G.I18N.isKo()) pages = pages.map(function (pg) { var e = G.I18N.tr(String(pg), true); return e != null ? e : pg; });
    if (!opts.raw) {
      var allNotes = [], orig = pages;
      pages = pages.map(function (pg) { var r = UI.tidySpeech(pg); allNotes = allNotes.concat(r.notes); return r.text; });
      // 괄호 안내만 있던 쪽(「\f(남은 날: 12일)」)은 안내를 알림으로 돌리고 나면 빈 쪽이 된다 — 빈 대사창이 뜨지 않게 건너뛴다.
      // 모든 쪽이 비면 원래 글을 그대로 보인다 (QA 2026-10-26: 여관 허드렛일을 마치면 빈 대사창이 떴다)
      var kept = pages.filter(function (pg) { return /\S/.test(String(pg).replace(/<[^>]*>/g, '')); });
      if (kept.length) { pages = kept; noteToast(allNotes); }
      else if (orig.some(function (pg) { return /\S/.test(String(pg)); })) pages = orig.filter(function (pg) { return /\S/.test(String(pg)); });
    }
    return new Promise(function (resolve) {
      var back = U.el('div', 'modal-back clear catch');
      var shell = dialogShell(back, opts, false), box = shell.box;
      modalRoot.appendChild(back);
      var body = box.querySelector('.body');
      body.innerHTML = '<div class="dialog-content"><div class="dialog-speech"></div></div><div class="more" aria-label="다음 대사">▼</div>';
      var words = body.querySelector('.dialog-speech'), unwatch = null;
      var idx = 0, finished = false;
      function render(t) { words.innerHTML = speech(box, t, opts); }
      function show(refitting) {
        // 현재 글꼴·본문 영역에 맞는 분량을 재고 남은 글은 다음 쪽으로 보낸다.
        var cut = splitDialogPage(box, body, pages[idx], render);
        if (cut) { pages[idx] = cut[0]; pages.splice(idx + 1, 0, cut[1]); }
        render(pages[idx]); box.dataset.page = String(idx + 1); if (!refitting) shownAt = Date.now();
        shell.layout();
      }
      var shownAt = 0, arm = null;
      function next() {
        if (finished || Date.now() - shownAt < (dialogPanelFx().advanceMs || 220)) return; // 더블클릭으로 한 쪽을 건너뛰지 않게
        idx++;
        if (idx >= pages.length) { done(); } else { show(); if (arm) arm(); }   // 손으로 넘겨도 새 쪽은 5초를 처음부터 센다 (QA 2026-10-23)
      }
      var auto = autoOn(), seen = auto ? seenStore() : null, sk = auto ? sayKey(pages.join('\f'), opts) : null, stopAuto = null;
      function done() { if (finished) return; finished = true; if (unwatch) unwatch(); if (stopAuto) stopAuto(); unkey(); shell.destroy(); if (back.parentNode) back.parentNode.removeChild(back); resolve(); }
      var unkey = pushKey(function (e) {
        if (keyIs(e, 'cancel') && opts.onSceneCancel) { opts.onSceneCancel(); done(); return true; }
        if (keyIs(e, 'confirm') || keyIs(e, 'confirmAlt') || keyIs(e, 'cancel')) { next(); return true; }
        return false;
      });
      back.addEventListener('click', next);       // 대화창이든 바깥이든 누르면 Enter처럼 넘어간다 (대화창 클릭은 여기로 올라온다)
      show();
      revealDialog(back, shell, function () {
        noteMateSpeech(opts, pages[0]);
        shownAt = Date.now();
        unwatch = watchDialog(box, function () { show(true); });
        // 그림을 기다린 시간은 저절로 넘기기에 넣지 않는다.
        if (auto && seen) {
          if (seen[sk]) {
            arm = function () { if (stopAuto) stopAuto(); stopAuto = autoTimer(box, '저절로 넘어갑니다', function () { stopAuto = null; shownAt = 0; next(); }, '누르면 바로 넘어간다'); };
            arm();
          }
          seen[sk] = 1; var ks = Object.keys(seen); if (ks.length > 400) delete seen[ks[0]];
        }
      });
    });
  };

  /** speech + inline choices. choices: [{label, value, dis, icon, thumb}] | strings. returns value (null on Esc if cancel !== false)
      thumb: 단추 앞에 작은 그림(소지품·교역품 그림 주소) */
  UI.ask = function (text, choices, opts) {
    var picWait = G.FamEv && G.FamEv.pendingPic && G.FamEv.pendingPic();
    if (picWait) return picWait.then(function () { return UI.ask(text, choices, opts); });
    opts = withFace(opts || {});
    var list = choices.map(function (o, i) { return typeof o === 'string' ? { label: o, value: i } : o; });
    return new Promise(function (resolve) {
      var back = U.el('div', 'modal-back clear');
      var shell = dialogShell(back, opts, true), box = shell.box;
      modalRoot.appendChild(back);
      var body = box.querySelector('.body');
      // 고를 때 알아야 할 셈(금화·남은 날 …)은 알림으로 흘려보내지 않고 질문 아래 작은 글씨로 남긴다 (QA 2026-10-10)
      if (G.I18N && !G.I18N.isKo()) { var tq = G.I18N.tr(String(text), true); if (tq != null) text = tq; }   // 다듬기 전에 원문으로 찾는다 (UI.say와 같이)
      var tt = opts.raw ? { text: String(text), notes: [] } : UI.tidySpeech(text);
      var note = tt.notes.length ? '<div class="ask-note">' + tt.notes.map(function (n) { return U.esc(n.replace(/<[^>]+>/g, '').replace(/^—\s*/, '')); }).join(' · ') + '</div>' : '';
      body.innerHTML = '<div class="dialog-content"><div class="dialog-copy" tabindex="0"><div class="dialog-speech"></div>' + note + '</div><div class="askrow"></div></div>';
      var row = body.querySelector('.askrow'), words = body.querySelector('.dialog-speech'), copy = body.querySelector('.dialog-copy');
      var panel = dialogPanelFx(), compact = panel.choices;
      if (compact && list.length >= compact.compactAt && !box.classList.contains('chart-face')) {
        box.classList.add('chart-many-choices');
        box.style.setProperty('--dialog-pad-y', compact.padY + 'px');
        box.style.setProperty('--dialog-choice-max', compact.maxHeight + 'px');
        box.style.setProperty('--dialog-choice-font', compact.fontSize + 'px');
        box.style.setProperty('--dialog-choice-height', compact.buttonHeight + 'px');
        box.style.setProperty('--dialog-choice-pad-x', compact.padX + 'px');
        box.style.setProperty('--dialog-choice-gap', compact.gap + 'px');
      }
      var question = String(tt.text).replace(/\f/g, '\n\n'), finished = false, unwatch = null;
      function renderQuestion(t) { words.innerHTML = speech(box, t, opts); }
      function showQuestion(refitting) {
        if (finished) return;
        var y = copy.scrollTop; renderQuestion(question); fitQuestion(box, body, list.length); copy.scrollTop = y;
        shell.layout(); if (refitting) startChoiceAuto();
      }
      var selected = null;
      function pick(step) {
        selected = selectKeyItem(Array.prototype.slice.call(row.querySelectorAll('button')), selected, step);
        if (selected) selected.focus({ preventScroll: true });
        return selected;
      }
      // Tab으로 옮긴 실제 초점과 방향키로 고른 표시를 같은 선택지에 둔다.
      row.addEventListener('focusin', function (e) {
        var button = e.target.closest('button');
        if (!button || !row.contains(button) || !usable(button)) return;
        haltChoiceAuto(); selected = button;
        Array.prototype.forEach.call(row.querySelectorAll('button'), function (b) { b.classList.toggle('kbd-focus', b === selected); });
      });
      function done(v) { if (finished) return; finished = true; if (unwatch) unwatch(); unkey(); shell.destroy(); if (back.parentNode) modalRoot.removeChild(back); resolve(v); }
      var pk = pickKey(text, list, opts), prev = lastPick(pk), stopAuto = null, autoHalted = false;
      function haltChoiceAuto() { autoHalted = true; if (stopAuto) { stopAuto(); stopAuto = null; } }
      box.addEventListener('pointerdown', haltChoiceAuto, true);
      var done0 = done; done = function (v) { if (stopAuto) { stopAuto(); stopAuto = null; } done0(v); };
      list.forEach(function (o, i) {
        var b = U.el('button', 'btn small' + (i === 0 ? ' navy' : '') + (o.dis ? ' disabled' : '') + (prev != null && prev === o.label ? ' prevpick' : ''), (o.thumb ? '<img class="ask-thumb" src="' + o.thumb + '" alt="">' : o.icon ? G.icon(o.icon) : '') + o.label + (prev != null && prev === o.label ? '<span class="prevtag">지난번</span>' : ''));
        // 고를 수 없는 것(o.dis)은 CSS로 마우스만 막혀 있어 스크립트·보조 기기의 click()으로는 눌렸다 → 값이 넘어가 사건이 깨졌다 (100년 QA 2026-11-18, romeojuliet.js 티볼트 치료)
        if (o.dis) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
        b.onclick = function (e) { e.stopPropagation(); if (o.dis) return; rememberPick(pk, o.label); done(o.value); };
        chartButton(b); row.appendChild(b);
      });
      selected = row.querySelector('button:not(.disabled)'); if (selected) selected.classList.add('kbd-focus');
      // 항해 중 사건: 지난번에 고른 것이 있으면 5초 뒤 그대로 고른다 (누르거나 키를 누르면 멈춘다)
      function startChoiceAuto() { if (!autoHalted && !stopAuto && autoOn() && prev != null) {
        if (copy.scrollHeight > copy.clientHeight + 1 && copy.scrollTop + copy.clientHeight < copy.scrollHeight - 1) return;
        var pv = list.filter(function (o) { return !o.dis && normLabel(o.label) === normLabel(prev); })[0];
        if (pv) {
          stopAuto = autoTimer(box, '지난번처럼 「' + U.esc(normLabel(pv.label).replace(/#/g, '').replace(/\s+/g, ' ').trim()) + '」', function () { stopAuto = null; rememberPick(pk, pv.label); done(pv.value); });
        }
      } }
      var unkey = pushKey(function (e) {
        haltChoiceAuto();
        if (keyIs(e, 'cancel') && opts.cancel !== false) { done(opts.cancelValue != null ? opts.cancelValue : null); return true; }
        if (keyIs(e, 'up') || keyIs(e, 'left')) { pick(-1); return true; }
        if (keyIs(e, 'down') || keyIs(e, 'right')) { pick(1); return true; }
        if (keyIs(e, 'confirm') || keyIs(e, 'confirmAlt')) {
          var button = e.target && e.target.closest && e.target.closest('button');
          if (button && row.contains(button)) { if (!usable(button)) return true; selected = button; }
          selected = selected || pick(1); if (selected) selected.click(); return true;
        }
        var n = parseInt(e.key, 10); if (n >= 1 && n <= list.length && !list[n - 1].dis) { rememberPick(pk, list[n - 1].label); done(list[n - 1].value); return true; }
        return false;
      });
      box.style.cursor = 'default';
      showQuestion();
      revealDialog(back, shell, function () {
        noteMateSpeech(opts, question);
        startChoiceAuto();
        unwatch = watchDialog(box, function () { showQuestion(true); });
      });
    });
  };

  /** sequence of speeches: [[speakerSpec, text], ...] 또는 {speaker,text,emotion} */
  UI.talk = async function (lines, talkOpts) {
    talkOpts = talkOpts || {};
    var speakers = [];
    lines.forEach(function (l) { var s = Array.isArray(l) ? l[0] : l.speaker; if (s && speakers.indexOf(s) < 0) speakers.push(s); });
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i], sp = Array.isArray(l) ? l[0] : l.speaker, tx = Array.isArray(l) ? l[1] : l.text;
      var o = copyOpts(sp, { emotion: (!Array.isArray(l) && l.emotion) || 'neutral' });
      if (talkOpts.layout === 'duo' && speakers.length === 2) {
        o.layout = 'duo'; o.side = speakers.indexOf(sp) === 0 ? 'left' : 'right'; o.partner = speakers[sp === speakers[0] ? 1 : 0];
      }
      await UI.say(tx, o);
    }
  };

  // ---------------------------------------------------------------- window
  /** opts: {title, icon, width, height, html, parch:true, closable:true, buttons:[{label, cls, value, icon}], onBuild(el, win), clear:false, pauseScene:false}
      returns {el, content, close(value), result:Promise} */
  UI.window = function (opts) {
    var back = U.el('div', 'modal-back' + (opts.clear ? ' clear' : ''));
    if (opts.pauseScene) back.setAttribute('data-pause-scene', '');
    var w = U.el('div', 'win wood brass-frame');
    if (opts.width) w.style.width = opts.width + 'px';
    if (opts.height) w.style.height = opts.height + 'px';
    var h = '';
    if (opts.title != null) h += '<div class="title">' + (opts.icon ? G.icon(opts.icon) : '') + '<span>' + opts.title + '</span>' + (opts.help ? UI.summaryNote(opts.title, opts.help) : '') + (opts.closable === false ? '' : '<span class="x" title="닫기">✕</span>') + '</div>';
    h += '<div class="content ' + (opts.parch === false ? '' : 'parch') + '"></div>';
    if (opts.buttons && opts.buttons.length) h += '<div class="foot"></div>';
    w.innerHTML = h;
    back.appendChild(w);
    modalRoot.appendChild(back);
    var content = w.querySelector('.content');
    if (opts.height) content.style.flex = '1';
    if (opts.html) content.innerHTML = opts.html;
    var resolveFn;
    var api = { el: w, content: content, back: back };
    api.result = new Promise(function (r) { resolveFn = r; });
    var closed = false;
    api.close = function (v) {
      if (closed) return; closed = true; unkey();
      if (back.parentNode) back.parentNode.removeChild(back);
      if (opts.onClose) opts.onClose(v);
      resolveFn(v);
    };
    // 알림처럼 누를 단추가 하나뿐인 창(내용이 정적인 창): Enter·Space나 아무 데나 누르면 그 단추를 누른 것으로 — 고를 것이 있는 창은 기다린다
    //   · 창 바깥(어두운 바탕)을 누르거나 Enter → 그 단추. 창 안을 눌러도 되는 것은 내용이 글·그림뿐인 창(opts.clickAny: 알림·소식·발견·열람 결과…)
    var solo = opts.buttons && opts.buttons.length === 1 && !opts.onKey && opts.clickAny !== false ? opts.buttons[0] : null;
    var openedAt = Date.now();     // 막 연 창은 잠깐(0.4초) 누름을 받지 않는다 — 앞 창을 두 번 눌러(더블클릭) 새 창까지 넘겨 버리지 않게
    var selected = null;
    // 설정 창의 새 항목(글자 크기·글꼴·조작 감도…)도 방향키로 고르게 — .opt-row 안의 선택지 전체 (QA 2026-10-23)
    function candidates() { return Array.prototype.slice.call(w.querySelectorAll('.choice:not(.dis), button:not([disabled]):not(.disabled):not(.selection-summary button), .shipcard[tabindex], .opt[data-res], .opt[data-uisz], .opt[data-as], .opt[data-sh], .opt[data-bt], .opt[data-km], .opt[data-ms], .opt-row .opt:not(.dis), .tab')); }
    function currentSelection() { return selected && selected.classList.contains('kbd-focus') && usable(selected) ? selected : w.querySelector('.kbd-focus'); }
    function moveSelection(step) { selected = selectKeyItem(candidates(), currentSelection(), step); return selected; }
    function pressSolo() { if (closed || Date.now() - openedAt < 400) return; if (solo.onClick) { var r = solo.onClick(api); if (r === false) return; } api.close(solo.value); }
    var unkey = pushKey(function (e) {
      var typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (keyIs(e, 'cancel') && opts.closable !== false && (!typing || eventCode(e) === 'Escape')) { api.close(null); return true; }
      // 읽기 영역에 초점이 있으면 브라우저가 방향키·쪽 넘김·Space로 스크롤한다.
      // Enter도 뒤쪽의 시작/확정 단추로 새지 않게 한다.
      var reading = e.target && e.target.closest && e.target.closest('[data-native-scroll]');
      if (reading && w.contains(reading)) {
        if (/^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key) || e.code === 'Space') return false;
        if (keyIs(e, 'confirm') || keyIs(e, 'confirmAlt')) return true;
      }
      if (solo && (keyIs(e, 'confirm') || keyIs(e, 'confirmAlt')) && !typing) { pressSolo(); return true; }
      if (opts.onKey && opts.onKey(e) === true) return true;
      if (!typing && (keyIs(e, 'up') || keyIs(e, 'left'))) { moveSelection(-1); return true; }
      if (!typing && (keyIs(e, 'down') || keyIs(e, 'right'))) { moveSelection(1); return true; }
      if (!typing && (keyIs(e, 'confirm') || keyIs(e, 'confirmAlt'))) { selected = currentSelection() || moveSelection(1); if (selected) selected.click(); return true; }
      return false;
    });
    if (solo) {
      back.addEventListener('click', function (e) {
        var t = e.target;
        if (t !== back && !opts.clickAny) return;
        if (t.closest && t.closest('button, a, input, select, textarea, .choice, .title .x')) return;
        pressSolo();
      });
      if (opts.clickAny) w.style.cursor = 'pointer';
    }
    var x = w.querySelector('.title .x');
    if (x) { UI.keyHint(x, 'cancel Escape'); x.onclick = function () { api.close(null); }; }
    if (opts.buttons) {
      var foot = w.querySelector('.foot');
      opts.buttons.forEach(function (b) {
        var btn = U.el('button', 'btn ' + (b.cls || ''), (b.icon ? G.icon(b.icon) : '') + b.label);
        if (b.keys || solo) UI.keyHint(btn, b.keys || 'confirm confirmAlt');
        btn.onclick = function () { if (b.disabled) return; if (b.onClick) { var r = b.onClick(api); if (r === false) return; } api.close(b.value); };
        if (b.disabled) { btn.disabled = true; btn.classList.add('disabled'); if (b.title) btn.title = b.title; }
        foot.appendChild(btn);
        if (b.id) api[b.id] = btn;
      });
    }
    if (opts.onBuild) opts.onBuild(content, api);
    var scene = G.Game && G.Game.sceneName, city = G.Scenes && G.Scenes.city;
    var inMenu = scene === 'create' || scene === 'battle' || (scene === 'city' && city && city.current && city.current());
    if (opts.summary || w.querySelector('[data-summary-text]') || inMenu) {
      api.summary = UI.selectionSummary(w, w, Object.assign({ before: w.querySelector('.foot') }, opts.summary));
    }
    if (G.Game && G.Game.uiZoom > 1.001) { requestAnimationFrame(function () { fitWin(w, back); }); setTimeout(function () { fitWin(w, back); }, 350); }
    return api;
  };
  /* 글씨·창 크기를 키워 UI 층이 좁아졌을 때(UI QA 2026-10-11 #1): 창이 화면보다 조금 크면(22% 안쪽) 창만 알맞게 줄여 한눈에 보이게 한다.
     그보다 크면(긴 목록) 너비만 맞추고 위아래는 스크롤 — 글씨가 너무 작아지지 않게 */
  function fitWin(w, back) {
    if (!w.isConnected || !(G.Game && G.Game.uiZoom > 1.001)) return;
    w.style.zoom = '';
    var mw = w.style.maxWidth, mh = w.style.maxHeight;
    w.style.maxWidth = 'none'; w.style.maxHeight = 'none';
    var nw = w.offsetWidth, nh = w.offsetHeight;
    w.style.maxWidth = mw; w.style.maxHeight = mh;
    var aw = back.clientWidth - 20, ah = back.clientHeight - 16;
    if (!nw || !nh || aw <= 0 || ah <= 0) return;
    var kw = Math.min(1, aw / nw), k = Math.min(kw, ah / nh);
    if (k < 0.78) k = kw;
    if (k < 0.999) w.style.zoom = Math.max(0.7, k).toFixed(3);
  }
  UI.fitWin = fitWin;

  /** simple choice list. options: array of {label, value, icon, thumb, right, disabled, desc, html} | strings
      · o.html: 줄 안을 이 HTML로 그린다(표처럼 여러 칸 — 조선소 「개조할 배」). label은 키보드·찾기용으로 그대로 둔다
      · opts.head: 목록 위에 붙는 머리줄 HTML (칸 이름) · opts.cls: 목록(.choices)에 붙일 class */
  UI.choose = function (title, options, opts) {
    opts = opts || {};
    var list = options.map(function (o, i) { return typeof o === 'string' ? { label: o, value: i } : o; });
    var html = (opts.text ? '<div style="font-size:19px;margin-bottom:12px;line-height:1.55">' + opts.text + '</div>' : '') + (opts.head || '') + '<div class="choices' + (opts.cls ? ' ' + opts.cls : '') + '"></div>';
    var win = UI.window({ title: title, icon: opts.icon, width: opts.width || 520, html: html, help: opts.help, summary: opts.summary || list.some(function (o) { return o.desc || (o.label && String(o.label).indexOf('data-summary-text') >= 0); }), closable: opts.cancel !== false, clear: opts.clear });
    var ch = win.content.querySelector('.choices');
    list.forEach(function (o, i) {
      var lead = o.thumb ? '<img class="choice-thumb" src="' + o.thumb + '" alt="">' : (o.icon ? G.icon(o.icon) : '');
      var d = U.el('div', 'choice' + (o.disabled ? ' dis' : '') + (o.cls ? ' ' + o.cls : ''), o.html != null ? o.html : lead + '<span>' + o.label + '</span>' + (o.right != null ? '<span class="r">' + o.right + '</span>' : ''));
      if (o.desc) {
        var bold = d.querySelector('b');
        d.dataset.summaryLabel = bold ? bold.textContent : o.html == null && o.right != null
          ? d.querySelector('span').textContent.trim() + ' · ' + d.lastElementChild.textContent.trim() : d.textContent.trim();
        d.dataset.summaryText = o.desc;
      }
      if (o.disabled) d.setAttribute('aria-disabled', 'true');
      d.onclick = function () { if (o.disabled) return; win.close(o.value); };   // 흐린 줄(.dis)은 눌러도 고르지 않는다 (UI.ask와 같이)
      ch.appendChild(d);
    });
    // 갈래 단추 (2026-10-29): 고를 것에 cat 이 있고 갈래가 둘 이상이면 [전체 · 지리 3 · 보물 2 …] — cat 이 없는 줄(일괄 보고 등)은 늘 보인다
    //   opts.catName(열쇠) 이름 · opts.catOrder 차례 · opts.catState 다시 열어도 이어 갈 {cat}
    var catKeys = [], catN = {};
    list.forEach(function (o) { if (o.cat == null || o.cat === '') return; if (!catN[o.cat]) { catN[o.cat] = 0; catKeys.push(o.cat); } catN[o.cat]++; });
    if (catKeys.length >= 2 && opts.cats !== false) {
      if (opts.catOrder) catKeys.sort(function (a, b) { var i = opts.catOrder.indexOf(a), j = opts.catOrder.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
      var cst = opts.catState || {}, cur = catN[cst.cat] ? cst.cat : '', bar = U.el('div', 'ck-cats choice-cats');
      ch.parentNode.insertBefore(bar, ch);
      var drawC = function () {
        bar.innerHTML = '<button type="button" class="ck-cat' + (cur ? '' : ' on') + '" data-cat="">전체</button>' + catKeys.map(function (k) {
          return '<button type="button" class="ck-cat' + (cur === k ? ' on' : '') + '" data-cat="' + U.esc(k) + '">' + U.esc(opts.catName ? opts.catName(k) : k) + ' <small>' + catN[k] + '</small></button>';
        }).join('');
        U.$$('.ck-cat', bar).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); cur = b.getAttribute('data-cat'); cst.cat = cur; drawC(); } ; });
        // 갈래를 바꾸면 첫 줄부터 다시 본다. Enter도 이전 갈래의 숨은 줄을 고르지 않게 한다.
        var focused = false;
        U.$$('.choice', ch).forEach(function (d, i) {
          var o = list[i], show = !cur || o.cat == null || o.cat === '' || o.cat === cur;
          d.style.display = show ? '' : 'none';
          var focus = !focused && show && !o.disabled;
          d.classList.toggle('kbd-focus', focus);
          if (focus) focused = true;
        });
        ch.scrollTop = 0;
      };
      drawC();
    } else {
      var first = ch.querySelector('.choice:not(.dis)'); if (first) first.classList.add('kbd-focus');
    }
    return win.result;
  };

  UI.confirm = function (text, yes, no, title) {
    var win = UI.window({ title: title || '확인', width: 560, html: '<div style="font-size:20px;line-height:1.6">' + text + '</div>',
      buttons: [{ label: no || '아니오', value: false, keys: 'cancel Escape' }, { label: yes || '예', value: true, cls: 'navy' }] });
    return win.result.then(function (v) { return !!v; });
  };

  UI.alert = function (text, title) {
    var win = UI.window({ title: title || '알림', width: 560, clickAny: true, html: '<div style="font-size:20px;line-height:1.6">' + text + '</div>', buttons: [{ label: '확인', value: true, cls: 'navy' }] });
    return win.result;
  };

  /** number input: {title, text, min, max, value, unit, quick:[{label,value}], info:function(v)->html} */
  UI.number = function (o) {
    var min = o.min || 0, max = Math.max(min, o.max), val = U.clamp(o.value == null ? max : o.value, min, max);
    var html = (o.text ? '<div style="font-size:18px;margin-bottom:12px">' + o.text + '</div>' : '') +
      '<div class="flex" style="gap:12px"><button class="btn small mn">−</button><input type="range" min="' + min + '" max="' + max + '" value="' + val + '">' +
      '<button class="btn small pl">＋</button></div>' +
      '<div class="flex" style="margin-top:14px;gap:10px"><input class="nfield" type="text" style="width:130px;text-align:right" value="' + val + '"><span style="font-size:19px">' + (o.unit || '') + '</span>' +
      '<span class="muted" style="margin-left:auto;font-size:16px">' + U.num(min) + ' ~ ' + U.num(max) + '</span></div>' +
      '<div class="qk flex" style="margin-top:12px;flex-wrap:wrap;gap:6px"></div><div class="inf" style="margin-top:12px;font-size:17px;min-height:24px"></div>';
    var win = UI.window({ title: o.title, width: o.width || 560, html: html, buttons: [{ label: '취소', value: null, keys: 'cancel Escape' }, { label: '결정', cls: 'navy', value: 'ok', id: 'submit' }] });
    var rng = win.content.querySelector('input[type=range]'), fld = win.content.querySelector('.nfield'), inf = win.content.querySelector('.inf');
    inputConfirmHint(fld, win.submit);
    function set(v, editing) { v = U.clamp(Math.round(+v || 0), min, max); val = v; rng.value = v; if (!editing) fld.value = v; if (o.info) inf.innerHTML = o.info(v); }
    rng.oninput = function () { set(rng.value); };
    // 입력 도중 빈 칸·마이너스는 남겨 두되 합계는 즉시 계산한다. 확정할 때는 화면의 값을 다시 읽는다.
    fld.oninput = function () { set(fld.value, true); };
    fld.onchange = function () { set(fld.value); };
    fld.onkeydown = function (e) {
      if (e.isComposing) return;
      if (keyIs(e, 'cancel')) { e.preventDefault(); e.stopPropagation(); win.close(null); }
      else if (keyIs(e, 'confirm')) { e.preventDefault(); e.stopPropagation(); set(fld.value); win.close('ok'); }
    };
    win.content.querySelector('.mn').onclick = function () { set(val - (o.step || 1)); };
    win.content.querySelector('.pl').onclick = function () { set(val + (o.step || 1)); };
    var qk = win.content.querySelector('.qk');
    (o.quick || [{ label: '최소', value: min }, { label: '최대', value: max }]).forEach(function (q) {
      var b = U.el('button', 'btn small', q.label); b.onclick = function () { set(q.value); }; qk.appendChild(b);
    });
    set(val);
    return win.result.then(function (r) { if (r !== 'ok') return null; set(fld.value); return val; });
  };

  /* 여러 개 고르기 도구 (2026-10-28 — 「발견물 보고 때 전체 선택·전체 해제·검색」 제안):
     bar(빈 div)에 [전체 선택] [전체 해제] [찾기 칸] 「N / M건 고름」을 그린다. 일괄 보고·발표·교역소 매각/구입·시장 매각이 같이 쓴다.
     opt.rows(): 줄 요소들 · opt.box(줄): 그 줄의 체크박스(없으면 고를 수 없는 줄) · opt.text(줄): 찾기에 쓰는 글(없으면 찾기 칸 없음)
     opt.onChange(): 고른 것이 바뀔 때 · opt.unit: 「건」「가지」「개」 · opt.rowClick: 줄 아무 데나 눌러도 체크가 바뀐다
     찾는 말이 있으면 전체 선택·해제는 찾아서 보이는 줄에만 한다. 돌려주는 값: {update} */
  /* 2026-10-29 갈래 거르기·정렬 (피드백 「발견물 보고 때 갈래별로 정렬·거르기」 · 「소지품 고정」):
     opt.cat(줄): 그 줄의 갈래 열쇠 · opt.catName(열쇠): 이름 · opt.catOrder: 열쇠 차례 — 있으면 [전체 · 지리 3 · 보물 2 …] 단추가 생긴다 (있는 갈래만, 개수와 함께)
     opt.sorts: [{id, label, key(줄) → 비교값, desc}] — 있으면 「정렬」 고르기 칸. 맨 처음 것이 처음 차례(지금 차례 그대로이면 key 없이)
     opt.skipAll(줄): 참이면 「전체 선택」에서 빠진다 (고정 📌한 소지품) — 하나씩은 고를 수 있다
     opt.state: 창을 다시 열어도 갈래·정렬을 이어 가는 그릇 {cat, sort} (찾는 말은 잇지 않는다)
     opt.onFilter(): 보이는 줄이 바뀔 때 */
  UI.checkTools = function (bar, opt) {
    var unit = opt.unit || '건', hasQ = !!opt.text, st = opt.state || {};
    bar.classList.add('cktools');
    bar.innerHTML = '<button type="button" class="btn small ck-all">☑ 전체 선택</button><button type="button" class="btn small ck-none">☐ 전체 해제</button>' +
      (hasQ ? '<input type="search" class="ck-q" placeholder="' + U.esc(opt.placeholder || '이름으로 찾기') + '" autocomplete="off">' : '') +
      (opt.sorts && opt.sorts.length > 1 ? '<label class="ck-sortl">정렬 <select class="ck-sort">' + opt.sorts.map(function (o) { return '<option value="' + U.esc(o.id) + '">' + U.esc(o.label) + '</option>'; }).join('') + '</select></label>' : '') +
      '<span class="ck-count muted"></span>' + (opt.cat ? '<div class="ck-cats"></div>' : '');
    var q = bar.querySelector('.ck-q'), cnt = bar.querySelector('.ck-count'), bAll = bar.querySelector('.ck-all'), bNone = bar.querySelector('.ck-none'), sel = bar.querySelector('.ck-sort'), cats = bar.querySelector('.ck-cats');
    var cat = st.cat || '', orig = null;
    function norm(t) { return String(t || '').toLowerCase().replace(/\s+/g, ''); }
    function rows() { return opt.rows().filter(Boolean); }
    function shown(r) { return r.style.display !== 'none'; }
    function filtered() { return !!((q && q.value.trim()) || cat); }
    function boxes(vis, forAll) { return rows().filter(function (r) { return (!vis || shown(r)) && !(forAll && opt.skipAll && opt.skipAll(r)); }).map(opt.box).filter(function (b) { return b && !b.disabled; }); }
    function update() {
      var all = boxes(false), on = all.filter(function (b) { return b.checked; }).length, f = filtered(), w = cat ? '보이는 것' : '찾은 것';   // 찾기만 하면 「찾은 것」, 갈래를 고르면 「보이는 것」
      var skip = opt.skipAll ? rows().filter(function (r) { return shown(r) && opt.skipAll(r); }).length : 0;
      cnt.innerHTML = '<b>' + on + '</b> / ' + all.length + unit + ' 고름' + (f ? ' · ' + w + ' ' + boxes(true).length + unit : '') + (skip ? ' · <span title="고정한 것은 「전체 선택」에서 빠진다">' + G.icon('pin') + skip + '</span>' : '');
      bAll.textContent = f ? '☑ ' + w + ' 모두 선택' : '☑ 전체 선택';
      bNone.textContent = f ? '☐ ' + w + ' 모두 해제' : '☐ 전체 해제';
      if (opt.onChange) opt.onChange();
    }
    function setAll(v) { boxes(true, v).forEach(function (b) { b.checked = v; if (opt.onSet) opt.onSet(b, v); }); update(); }
    bAll.onclick = function (e) { e.stopPropagation(); setAll(true); };
    bNone.onclick = function (e) { e.stopPropagation(); setAll(false); };
    function applyFilter() {
      var w = q ? norm(q.value) : '';
      rows().forEach(function (r) { r.style.display = (!w || norm(opt.text(r)).indexOf(w) >= 0) && (!cat || opt.cat(r) === cat) ? '' : 'none'; });
      st.cat = cat;
      if (opt.onFilter) opt.onFilter();
    }
    function drawCats() {
      if (!cats) return;
      var n = {}, all = rows(), keys = [];
      all.forEach(function (r) { var k = opt.cat(r); if (k == null || k === '') return; if (!n[k]) { n[k] = 0; keys.push(k); } n[k]++; });
      if (opt.catOrder) keys.sort(function (a, b) { var i = opt.catOrder.indexOf(a), j = opt.catOrder.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
      if (cat && !n[cat]) cat = '';
      if (keys.length < 2 && !cat) { cats.style.display = 'none'; return; }
      cats.style.display = '';
      cats.innerHTML = '<button type="button" class="ck-cat' + (cat ? '' : ' on') + '" data-cat="">전체 <small>' + all.length + '</small></button>' + keys.map(function (k) {
        return '<button type="button" class="ck-cat' + (cat === k ? ' on' : '') + '" data-cat="' + U.esc(k) + '">' + U.esc(opt.catName ? opt.catName(k) : k) + ' <small>' + n[k] + '</small></button>';
      }).join('');
      U.$$('.ck-cat', cats).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); cat = b.getAttribute('data-cat'); drawCats(); applyFilter(); update(); }; });
    }
    function doSort() {
      if (!sel) return;
      var o = opt.sorts.filter(function (x) { return x.id === sel.value; })[0] || opt.sorts[0], list = rows();
      if (!orig) orig = list.slice();
      var arr = !o.key ? orig.slice() : orig.slice().sort(function (a, b) {
        var x = o.key(a), y = o.key(b), c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ko');
        return (o.desc ? -c : c) || (orig.indexOf(a) - orig.indexOf(b));
      });
      arr.forEach(function (r) { if (r.parentNode) r.parentNode.appendChild(r); });   // 같은 부모 안에서 차례만 바꾼다 (머리줄은 맨 앞에 그대로)
      st.sort = sel.value;
    }
    if (sel) {
      if (st.sort && opt.sorts.some(function (x) { return x.id === st.sort; })) sel.value = st.sort;
      sel.onchange = function () { doSort(); update(); };
      sel.onkeydown = function (e) { e.stopPropagation(); };
      if (sel.value !== opt.sorts[0].id) doSort();
    }
    if (q) {
      q.oninput = function () { applyFilter(); update(); };
      // 찾기 칸에서 치는 글자가 게임 단축키로 새지 않게. Esc는 글을 지우고, 빈 칸이면 칸을 벗어난다(다음 Esc로 창을 닫는다)
      q.onkeydown = function (e) {
        if (e.isComposing) return;
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); if (q.value) { q.value = ''; q.oninput(); } else q.blur(); }
        else if (e.key === 'Enter') e.preventDefault();
      };
    }
    rows().forEach(function (r) {
      var b = opt.box(r); if (!b) return;
      b.addEventListener('change', function () { if (opt.onSet) opt.onSet(b, b.checked); update(); });
      if (opt.rowClick) r.addEventListener('click', function (e) {
        if (e.target === b || (e.target.closest && e.target.closest('input, button, select, label, a'))) return;
        b.checked = !b.checked; if (opt.onSet) opt.onSet(b, b.checked); update();
      });
    });
    drawCats();
    if (cat) applyFilter();
    update();
    return { update: update, refresh: function () { drawCats(); applyFilter(); update(); }, state: st };
  };

  /** text input */
  UI.prompt = function (title, value, max) {
    var win = UI.window({ title: title, width: 520, html: '<input class="nfield" type="text" maxlength="' + (max || 16) + '" style="width:100%" value="' + U.esc(value || '') + '">',
      buttons: [{ label: '취소', value: null, keys: 'cancel Escape' }, { label: '결정', value: 'ok', cls: 'navy', id: 'submit' }] });
    var f = win.content.querySelector('input'); setTimeout(function () { f.focus(); f.select(); }, 30);
    inputConfirmHint(f, win.submit);
    f.onkeydown = function (e) {
      if (keyIs(e, 'cancel')) { e.preventDefault(); win.close(null); }
      else if (keyIs(e, 'confirm')) win.close('ok');
      e.stopPropagation();
    };
    return win.result.then(function (r) { return r === 'ok' ? f.value.trim() : null; });
  };

  // ---------------------------------------------------------------- command menu (right side)
  /** items: [{label, icon, sub, tipOnly, dim, exit, onClick}]. tipOnly인 설명은 하단 요약에 둔다. opts.shortcuts: 바로가기, opts.building: 실내 명령판, opts.cityName: 명패의 도시 이름. */
  UI.cmdMenu = function (title, sub, items, opts) {
    var building = opts && opts.building, home = opts && opts.home;
    var m = U.el('div', 'cmdmenu wood brass-frame' + (building || items.filter(Boolean).length > 9 ? ' many' : ''));
    if (building) m.classList.add('building-menu');
    var town = opts && opts.town, townCfg = G.FX.townMenu;
    if (town) {
      m.classList.remove('wood', 'brass-frame'); m.classList.add('town-menu');
      m.setAttribute('role', 'navigation'); m.setAttribute('aria-label', title + ' 건물');
      m.style.top = townCfg.top + 'px'; m.style.right = townCfg.right + 'px';
      m.style.setProperty('--town-cols', items.filter(Boolean).length <= townCfg.singleAt ? 1 : 2);
      ['width', 'top', 'bottom', 'rowHeight', 'gap', 'fontSize', 'minFont'].forEach(function (key) { m.style.setProperty('--town-' + key, townCfg[key] + 'px'); });
    }
    var shortcuts = opts && opts.shortcuts && (opts.building ? BUILDING_SHORTCUTS : MENU_SHORTCUTS);
    if (shortcuts) m.setAttribute('data-shortcuts', '');
    if (opts && opts.top != null) m.style.top = opts.top + 'px';
    if (opts && opts.left != null) { m.style.left = opts.left + 'px'; m.style.right = 'auto'; }
    var city = opts && opts.cityName ? ' <span class="cmd-city">' + U.esc(opts.cityName) + '</span>' : '';
    m.innerHTML = (town ? '' : '<h3>' + title + city + (opts && opts.help ? UI.summaryNote(title, opts.help) : '') + (sub ? '<small>' + sub + '</small>' : '') + '</h3>') + '<div class="items"></div>';
    var box = m.querySelector('.items');
    var shortcutIndex = 0;
    items.forEach(function (it) {
      if (!it || (building && it.dim)) return;   // 비활성 명령은 번호도 차지하지 않는다.
      var subTxt = it.sub != null ? String(it.sub).replace(/<[^>]*>/g, '').trim() : '';
      // 실내 단추에는 짧은 수치만 남긴다. 자택은 서고·보관함의 수치를 한 줄씩 나눈다.
      var parts = home ? subTxt.split(/\s+·\s+/) : [subTxt];
      var inline = subTxt && !it.tipOnly && (!building || home || (/\d/.test(subTxt) && !/\s·\s/.test(subTxt))) &&
        parts.every(function (p) { return subInline(p, opts); });
      var detail = parts.length > 1 ? parts.map(U.esc).join('<br>') : it.sub;
      var d = U.el('div', 'cmd' + (it.dim ? ' dim' : '') + (it.exit ? ' exit' : ''), G.icon(it.icon || 'chev') + '<span>' + it.label + '</span>' + (inline ? '<span class="sub">' + detail + '</span>' : ''));
      if (town && it.kind) d.dataset.building = it.kind;
      if (shortcuts) {
        var shortcut = it.exit ? 'Escape' : shortcuts.charAt(shortcutIndex++);
        if (shortcut) {
          d.classList.add('has-shortcut'); d.dataset.shortcut = shortcut;
          d.setAttribute('aria-keyshortcuts', shortcut.length === 1 ? shortcut.toUpperCase() : shortcut);
          d.appendChild(U.el('kbd', 'cmd-key', shortcut === 'Escape' ? 'Esc' : shortcut.toUpperCase())).setAttribute('aria-hidden', 'true');
        }
      }
      var tip = subTxt && !inline ? parts.join('\n') : '';
      if (it.cost) {
        tip = (tip ? tip + '\n' : '') + it.cost;
        d.setAttribute('aria-description', it.cost);
        var duration = it.cost.match(/^(?:출발 시 )?(\d+(?:∼\d+)?(?:시간|일|박))/);
        if (!inline && duration) d.appendChild(U.el('span', 'sub', duration[1]));
      }
      if (tip) setCommandSummary(d, tip, it.label);
      d.onclick = function () { if (!UI.busy() && it.onClick) it.onClick(); };
      d.addEventListener('mouseenter', function () { if (!m._fitted) fitCmdMenu(m); });
      box.appendChild(d);
    });
    // 실내에서 방향키를 누르면 첫 항목부터 이동한다.
    var first = box.querySelector('.cmd'); if (first && !townKeys()) first.classList.add('kbd-focus');   // 거리에서는 메뉴에 키 표시를 두지 않는다
    UI.add(m);
    m._fit = function () { fitCmdMenu(m); };
    m._fit();
    UI.selectionSummary(m, m);
    return m;
  };
  /** 버튼 안에 둘 짧은 설명인가: 7자 이하 · 숫자뿐(금고 잔액) · 「·」로 나눈 마디마다 숫자가 든 짧은 수치·상태 */
  function subInline(t, opts) {
    if (t.length <= (opts && opts.subMax || 7) || /^[\d,.\s]+(닢|명|척|통|일|점|%)?$/.test(t)) return true;
    // 「20·20일 · 자재 10」 「16명 / 8~36」 「물건 값 131%」 「조선 기술 4등급」 「맡긴 물건 0점 · 소지품 2/40」 「술 한 잔 10닢」 — 「자녀 2 · 아기를 기다리는 중」은 설명
    return t.length <= 22 && t.split('·').every(function (p) { p = p.trim(); return p.length <= 12 && /\d/.test(p); });
  }
  function setCommandSummary(d, txt, label) {
    var name = String(label || '').replace(/<[^>]*>/g, '').trim();
    d.dataset.summaryText = txt; d.dataset.summaryLabel = name;
    d.setAttribute('aria-label', name + ' — ' + txt);
  }
  /** 버튼 안 글이 넘치나 (버튼 자신 · 그 안의 칸) — 화면 배율과 상관없는 offset 값으로 잰다 */
  function cmdOver(d) {
    if (d.scrollWidth > d.clientWidth + 1 || d.scrollHeight > d.clientHeight + 1) return true;
    for (var i = 0; i < d.children.length; i++) {
      var ch = d.children[i];
      if (ch.scrollWidth > ch.clientWidth + 1 && ch.clientWidth > 0) return true;
      if (ch.offsetParent === d && (ch.offsetLeft < -1 || ch.offsetTop < -1 || ch.offsetLeft + ch.offsetWidth > d.clientWidth + 1 || ch.offsetTop + ch.offsetHeight > d.clientHeight + 1)) return true;
    }
    return false;
  }
  /** 넘치는 버튼은 작은 글을 두 줄로 접고, 글을 조금 줄여도 넘치면 작은 글을 도움말로 옮긴다. */
  function fitCmdMenu(m) {
    if (!m.isConnected || !m.offsetWidth) return;   // 아직 안 보이는 메뉴는 처음 마우스를 올릴 때 다시 잰다
    m._fitted = true;
    var many = m.classList.contains('many');
    [].forEach.call(m.querySelectorAll('.items > .cmd'), function (d) {
      d.classList.remove('tight', 'sub2');
      if (!cmdOver(d)) return;
      var sub = d.querySelector(':scope > .sub');
      var tries = sub && !many ? [['sub2'], ['sub2', 'tight'], ['tight']] : [['tight']];
      for (var i = 0; i < tries.length; i++) {
        d.classList.remove('tight', 'sub2'); DOMTokenList.prototype.add.apply(d.classList, tries[i]);
        if (!cmdOver(d)) return;
      }
      d.classList.remove('tight', 'sub2');
      if (!sub) { d.classList.add('tight'); return; }
      var lab = d.querySelector(':scope > span:not(.sub)');
      var txt = sub.innerText.trim(), note = d.dataset.summaryText;
      if (note) txt = note.indexOf(txt) >= 0 ? note : txt + '\n' + note;
      sub.remove(); setCommandSummary(d, txt, lab ? lab.textContent : '');
      if (cmdOver(d)) d.classList.add('tight');
    });
  }
  // 글꼴(나눔명조 등)이 늦게 들어오면 글 폭이 바뀌니 떠 있는 메뉴를 다시 잰다
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () {
    if (screenEl) [].forEach.call(screenEl.querySelectorAll('.cmdmenu'), function (m) { if (m._fit) m._fit(); });
  });

  /** 항해·육상 탐험의 시야 조절. 매직 마우스로 옆으로 쓸 때 섞이는 작은 세로 움직임도 거른다. */
  UI.travelZoom = function (el, zoomBy) {
    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      if (G.Display.wheelZoomLocked || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      var step = G.FX.travelWheelZoom;
      zoomBy(e.deltaY > 0 ? 1 / step : step);
    }, { passive: false });
    UI.pinch(el, zoomBy);
  };

  /** 두 손가락 벌리기·오므리기로 확대 (휴대폰·태블릿). fn(배율) — 한 번 움직일 때마다 앞 모양 대비 배율 */
  UI.pinch = function (el, fn) {
    var d0 = 0;
    function dist(e) { var a = e.touches[0], b = e.touches[1]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
    el.addEventListener('touchstart', function (e) { if (e.touches.length === 2) d0 = dist(e); }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 2 || !d0) return;
      e.preventDefault();
      var d = dist(e); if (d > 0) { fn(d / d0); d0 = d; }
    }, { passive: false });
    el.addEventListener('touchend', function (e) { if (e.touches.length < 2) d0 = 0; }, { passive: true });
  };
  UI.bar = function (v, max, cls) {
    var p = max ? U.clamp(v / max, 0, 1) : 0;
    return '<div class="bar ' + (cls || '') + '"><i style="width:' + (p * 100).toFixed(1) + '%"></i></div>';
  };
})(window.G = window.G || {});
