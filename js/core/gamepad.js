/* 게임 패드 (2026-12-17, 카페 문의 「패드·UMPC로 할 수 있나요」)
   엑스박스·플레이스테이션 패드와 스팀덱·ROG Ally 같은 휴대용 PC의 내장 패드를 받는다.
   패드 버튼을 게임에 이미 있는 키 입력으로 바꿔 보낸다. 설정에서 키를 바꾸면 패드도 그 키를 따른다.
   장면과 창은 패드를 따로 알지 못한다. 방향키·확정·취소·수첩·해도·배속 키를 받은 것과 똑같이 움직인다.
   마우스로만 되는 곳(해도 누르기·포커·주사위·끌기·아래 단추)은 오른쪽 스틱으로 커서를 옮기고 RT로 누른다.

   · 십자키·왼쪽 스틱 = 방향키 (창에서는 항목 고르기, 누르고 있으면 되풀이)
   · A = 확정 · B = 취소(Esc) · X = 멈춤·다시 가기(Space) · 메뉴(Start) = 수첩
   · Y = 해도 · 보기(View) = 상륙 · LB/RB = 배속 내리기·올리기
   · 해전: Y = 함대 조타 · 보기 = 다음 배 · 메뉴 = 일시 정지 · LB/RB = 배속
   · 창: LB/RB = 탭 넘기기 (탭이 없으면 쪽 넘기기)
   · 제목·인물 만들기: 십자키로 가장 가까운 단추로 옮겨 다니고 A로 누른다 (두 화면에는 방향키 조작이 없다)
   · 오른쪽 스틱 = 커서 · RT 또는 오른쪽 스틱 누르기 = 누르기 · LT를 누른 채 오른쪽 스틱 = 굴리기(목록·지도 확대)

   버튼 번호는 브라우저의 표준 배치(Gamepad.mapping === 'standard')를 따른다: 아래·오른쪽·왼쪽·위 단추가 0~3.
   조정값은 js/data/seafx.js의 G.FX.gamepad. 규칙·저장과 무관하다. */
(function (G) {
  'use strict';
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.getGamepads) return;

  var P = G.Pad = {};
  var BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
  // 상황마다 버튼이 보내는 것. 창 → 장면 → 기본 순서로 찾는다.
  // 소문자 = 설정 키 이름(G.Keys: confirm·chart…) 또는 아래 FN, 대문자로 시작 = 고정 키 코드(KeyA·Tab…)
  var MAP = {
    base: { a: 'confirm', b: 'Escape', x: 'confirmAlt', start: 'notebook' },
    sea: { y: 'chart', view: 'seaLand', lb: 'slower', rb: 'faster' },
    land: { y: 'chart', lb: 'slower', rb: 'faster' },
    battle: { y: 'KeyA', view: 'Tab', start: 'KeyP', lb: 'Minus', rb: 'Equal' },   // 해전 단축키: A 함대 조타 · Tab 다음 배 · P 정지 · -/+ 배속
    window: { lb: 'tabPrev', rb: 'tabNext' }
  };
  var FACE = ['a', 'b', 'x', 'y', 'lb', 'rb', 'view', 'start'];
  var DIRS = ['up', 'down', 'left', 'right'];
  var SPEEDS = [['speedHalf', 0.5], ['speed1', 1], ['speed2', 2], ['speed3', 4]];   // 바다·뭍의 배속 키 (js/scenes/sea.js·land.js)
  var PID = 4207;   // 패드 커서의 포인터 번호 — 실제 마우스·손가락과 겹치지 않게

  function cfg() { return G.FX && G.FX.gamepad; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------------------------------------------------------------- 패드 읽기
  function pads() {
    var out = [], list = [];
    try { list = navigator.getGamepads() || []; } catch (e) { /* 다른 페이지 안에 든 판(아티팩트 등)은 패드를 막을 수 있다 */ }
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].connected !== false) out.push(list[i]);
    return out;
  }
  function pressed(p, i) { var b = p.buttons[i]; return !!b && (typeof b === 'object' ? b.pressed : b > 0.5); }
  function pulled(p, i, c) { var b = p.buttons[i]; return !!b && (typeof b === 'object' ? b.value : b) > c.trigger; }   // LT·RT는 당긴 정도로
  function any(list, fn) { for (var i = 0; i < list.length; i++) if (fn(list[i])) return true; return false; }

  // ---------------------------------------------------------------- 키 보내기
  function keyOf(code) {
    if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
    if (/^Digit[0-9]$/.test(code)) return code.slice(5);
    if (/^Numpad[0-9]$/.test(code)) return code.slice(6);
    var named = { Space: ' ', Minus: '-', Equal: '=', Backquote: '`', BracketLeft: '[', BracketRight: ']', Comma: ',', Period: '.', Slash: '/',
      Semicolon: ';', Quote: "'", Backslash: '\\', NumpadEnter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Control',
      ControlRight: 'Control', AltLeft: 'Alt', AltRight: 'Alt' };
    return named[code] || code;   // Enter·Escape·Tab·ArrowUp 등은 이름과 코드가 같다
  }
  function keyTarget() { var a = document.activeElement; return a && a !== document.documentElement ? a : (document.body || document); }
  function sendKey(type, code, repeat) {
    if (!code) return null;
    var ev = new KeyboardEvent(type, { key: keyOf(code), code: code, bubbles: true, cancelable: true, composed: true, repeat: !!repeat, view: window });
    keyTarget().dispatchEvent(ev);
    return ev;
  }
  function tap(code) { sendKey('keydown', code); sendKey('keyup', code); }
  /** 키를 누른다. dir = 방향 버튼이면 'up'…, act = 설정 키 이름(confirm…). 아무도 받지 않으면 브라우저 기본 동작을 대신 한다 */
  function downKey(code, repeat, dir, act) {
    var t = keyTarget(), ev = sendKey('keydown', code, repeat);
    if (!ev || ev.defaultPrevented) return;
    if (navHere()) {
      if (dir && !valueKey(t, dir)) { spatial(dir); return; }
      if (!dir && !repeat && (act === 'confirm' || act === 'confirmAlt')) {
        var own = t && t !== document.body && t.matches && t.matches(NAV_ITEMS) ? t : nav.el;   // 커서로 눌러 초점이 옮겨 갔으면 그쪽
        if (own && own.isConnected) { activate(own); return; }
      }
    }
    nativeKey(t, code, dir);
  }
  function fireChange(el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
  function step(dir) { return dir === 'up' || dir === 'left' ? -1 : dir ? 1 : 0; }
  // 고르기 칸은 위아래로 값을, 밀대는 좌우로 값을 바꾼다 (제목·인물 만들기에서도 그 칸을 떠나지 않는다)
  function valueKey(t, dir) {
    return !!t && ((t.tagName === 'SELECT' && (dir === 'up' || dir === 'down')) || (t.tagName === 'INPUT' && t.type === 'range' && (dir === 'left' || dir === 'right')));
  }
  // 만든 키 신호에는 브라우저의 기본 동작이 따라오지 않는다. 아무도 막지 않았을 때 진짜 키와 같은 일을 대신 한다:
  // 고르기 칸의 값 넘기기, 밀대 움직이기, 초점 단추 누르기, 읽기 영역 굴리기
  function nativeKey(t, code, dir) {
    if (!t || t === document.body || !t.tagName) return;
    var tag = t.tagName, d = step(dir);
    if (tag === 'SELECT' && d) {
      for (var i = t.selectedIndex + d; i >= 0 && i < t.options.length; i += d) {
        if (t.options[i].disabled) continue;
        t.selectedIndex = i; fireChange(t); break;
      }
      return;
    }
    if (tag === 'INPUT' && t.type === 'range' && d) { if (d > 0) t.stepUp(); else t.stepDown(); fireChange(t); return; }
    if (code === 'Enter' || code === 'Space') {
      // 패드에는 Space가 따로 없으니 A(Enter)로도 체크 칸을 누른다
      if (tag === 'BUTTON' || tag === 'SUMMARY' || (tag === 'A' && t.href) || (tag === 'INPUT' && /^(button|submit|reset|checkbox|radio)$/.test(t.type))) t.click();
      return;
    }
    if (d || code === 'PageUp' || code === 'PageDown') {
      var horiz = dir === 'left' || dir === 'right', s = scroller(t, horiz);
      if (!s) return;
      var px = code === 'PageUp' ? -s.clientHeight * cfg().page : code === 'PageDown' ? s.clientHeight * cfg().page : d * cfg().arrowScroll;
      if (horiz) s.scrollLeft += px; else s.scrollTop += px;
    }
  }

  // ---------------------------------------------------------------- 제목·인물 만들기: 십자키로 단추 옮겨 다니기
  // 두 화면에는 방향키 조작이 없다. 아무도 받지 않은 방향은 그쪽에서 가장 가까운 단추로 옮기고, A로 누른다.
  // 누를 때마다 다시 그리는 화면(인물 만들기)에서는 같은 자리의 단추를 이어서 고른다.
  var NAV_SCENES = { title: 1, create: 1 };
  // [data-g]·[data-st]·[data-sk]·[data-lg] = 인물 만들기의 나라·성별·직업·난이도와 능력치·특기·어학 단추 (js/scenes/create.js)
  var NAV_ITEMS = 'button, input:not([type="hidden"]), select, textarea, a[href], summary, [tabindex]:not([tabindex="-1"]), [data-g], [data-st], [data-sk], [data-lg]';
  var nav = { el: null, at: null, scene: '' };
  function navHere() { return !windowOpen() && !!NAV_SCENES[G.Game && G.Game.sceneName]; }
  function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function navItems() {
    var scope = (G.UI && G.UI.screen && G.UI.screen()) || document.body;
    return Array.prototype.filter.call(scope.querySelectorAll(NAV_ITEMS), function (el) {
      if (el.disabled || el.classList.contains('disabled') || el.classList.contains('dis')) return false;
      var r = el.getBoundingClientRect();
      return r.width > 2 && r.height > 2 && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    });
  }
  function nearest(items, p) {
    var best = null, bd = Infinity;
    items.forEach(function (el) { var c = center(el), d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = el; } });
    return best;
  }
  function pick(el) {
    if (nav.el && nav.el !== el) nav.el.classList.remove('kbd-focus', 'pad-nav');
    nav.el = el; nav.scene = G.Game && G.Game.sceneName;
    el.classList.add('kbd-focus', 'pad-nav');
    try { el.focus({ preventScroll: true }); } catch (e) { /* 초점을 받지 않는 요소 */ }
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    nav.at = center(el);
    el.dispatchEvent(new Event('menu-selection', { bubbles: true }));
  }
  function spatial(dir) {
    var items = navItems(); if (!items.length) return;
    var here = nav.scene === (G.Game && G.Game.sceneName), cur = here && nav.el && items.indexOf(nav.el) >= 0 ? nav.el : null;
    if (!cur && here && nav.at) { pick(nearest(items, nav.at)); return; }   // 다시 그려졌으면 같은 자리부터
    if (!cur) { pick(items.filter(function (el) { return el.closest('.title-menu'); })[0] || items[0]); return; }   // 처음에는 고르기만
    var a = center(cur), best = null, bs = Infinity, flat = dir === 'left' || dir === 'right';
    items.forEach(function (el) {
      if (el === cur || el.contains(cur) || cur.contains(el)) return;
      var b = center(el), main = flat ? (b.x - a.x) * step(dir) : (b.y - a.y) * step(dir), side = flat ? Math.abs(b.y - a.y) : Math.abs(b.x - a.x);
      if (main <= 2) return;
      var s = main + side * 2.5;
      if (s < bs) { bs = s; best = el; }
    });
    if (best) pick(best);
  }
  function activate(el) {
    if (el !== nav.el) pick(el);
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|button|submit)$/.test(el.type)) { try { el.focus(); } catch (e) { /* */ } return; }   // 글 칸은 초점만 (휴대용 PC의 화면 키보드로 쓴다)
    el.click();
    setTimeout(function () {   // 눌러서 화면을 다시 그렸으면 같은 단추(화면이 초점을 되돌려 준 것, 없으면 같은 자리)에 표시를 다시 붙인다
      if (!navHere() || nav.scene !== G.Game.sceneName || !nav.at) return;
      if (nav.el && nav.el.isConnected) { if (!nav.el.classList.contains('kbd-focus')) pick(nav.el); return; }
      var items = navItems(), a = document.activeElement;
      if (items.length) pick(items.indexOf(a) >= 0 ? a : nearest(items, nav.at));
    }, 0);
  }
  (function () {
    var css = document.createElement('style');
    css.textContent = '.pad-nav.kbd-focus{outline:3px solid #c99a3c;outline-offset:2px;box-shadow:0 0 0 2px rgba(255,244,205,.75)}' +   // .btn.kbd-focus와 같은 표시
      '.pad-hover:not(:disabled){filter:brightness(1.22) saturate(1.08)}';                                                     // 패드 커서가 올라간 단추
    (document.head || document.documentElement).appendChild(css);
  })();
  function scroller(el, horiz) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var cs = getComputedStyle(n), ov = horiz ? cs.overflowX : cs.overflowY;
      if (/(auto|scroll|overlay)/.test(ov) && (horiz ? n.scrollWidth > n.clientWidth + 1 : n.scrollHeight > n.clientHeight + 1)) return n;
    }
    return null;
  }

  // ---------------------------------------------------------------- 상황과 버튼
  function windowOpen() { return !!(G.UI && G.UI.busy && G.UI.busy()); }
  function topWindow() {
    var root = G.UI && G.UI.modalRoot && G.UI.modalRoot(), last = root && root.lastElementChild;
    return last ? (last.querySelector('.win') || last) : null;
  }
  function actionFor(b) {
    var scene = G.Game && G.Game.sceneName, maps = [windowOpen() ? MAP.window : null, MAP[scene], MAP.base];
    for (var i = 0; i < maps.length; i++) if (maps[i] && b in maps[i]) return maps[i][b];
    return null;
  }
  function codeFor(act) {
    if (/^[A-Z]/.test(act)) return act;
    var keys = G.Keys && G.Keys.ensure ? G.Keys.ensure() : null;
    return keys && keys[act] || '';
  }
  function visible(el) { return !!(el && el.offsetParent !== null && !el.disabled); }
  var FN = {
    slower: function () { shiftSpeed(-1); },
    faster: function () { shiftSpeed(1); },
    tabPrev: function () { tabStep(-1); },
    tabNext: function () { tabStep(1); }
  };
  function shiftSpeed(step) {
    var sc = G.Scenes && G.Scenes[G.Game && G.Game.sceneName], st = sc && sc.runtime && sc.runtime();
    if (!st) return;
    var now = st.speed || 1, i = 0, keys = G.Keys.ensure();
    SPEEDS.forEach(function (s, k) { if (Math.abs(s[1] - now) < Math.abs(SPEEDS[i][1] - now)) i = k; });
    for (var j = i + step; j >= 0 && j < SPEEDS.length; j += step) {
      var code = keys[SPEEDS[j][0]];
      if (code) { tap(code); return; }   // 「없음」으로 뺀 배속은 건너뛴다
    }
  }
  function tabStep(step) {
    var w = topWindow(); if (!w) return;
    var tabs = Array.prototype.filter.call(w.querySelectorAll('.tabs .tab, [role="tab"]'), visible);
    if (tabs.length > 1) {
      var i = -1;
      tabs.forEach(function (t, k) { if (t.classList.contains('on') || t.getAttribute('aria-selected') === 'true') i = k; });
      tabs[((i < 0 ? 0 : i + step) + tabs.length) % tabs.length].click();
      return;
    }
    // 탭이 없는 창은 한 쪽씩 넘긴다
    var s = (cur.shown && w.contains(hit()) && scroller(hit(), false)) || biggestScroller(w);
    if (s) s.scrollTop += step * s.clientHeight * cfg().page;
  }
  function biggestScroller(w) {
    var best = scroller(w, false) === w ? w : null, area = best ? w.clientHeight : 0;
    Array.prototype.forEach.call(w.querySelectorAll('*'), function (n) {
      if (n.scrollHeight <= n.clientHeight + 1 || n.clientHeight <= area) return;
      if (/(auto|scroll|overlay)/.test(getComputedStyle(n).overflowY)) { best = n; area = n.clientHeight; }
    });
    return best;
  }

  var held = {}, btnOn = {}, dirState = {};
  function press(b) {
    var act = actionFor(b); if (!act) return;
    if (FN[act]) { FN[act](); return; }
    var code = codeFor(act); if (!code) return;
    held[b] = code;
    downKey(code, false, null, act);
  }
  function release(b) { var code = held[b]; if (!code) return; delete held[b]; sendKey('keyup', code); }

  function directions(list, now, c) {
    var on = {};
    DIRS.forEach(function (d) { on[d] = any(list, function (p) { return pressed(p, BTN[d]); }); });
    list.forEach(function (p) {
      var x = p.axes[0] || 0, y = p.axes[1] || 0;   // 왼쪽 스틱: 켜는 문턱과 끄는 문턱을 달리해 떨리지 않게
      function lim(d) { return dirState[d] && dirState[d].on ? c.stickOff : c.stickOn; }
      if (x > lim('right')) on.right = true;
      if (x < -lim('left')) on.left = true;
      if (y > lim('down')) on.down = true;
      if (y < -lim('up')) on.up = true;
    });
    var keys = G.Keys && G.Keys.ensure ? G.Keys.ensure() : {};
    DIRS.forEach(function (d) {
      var s = dirState[d] || (dirState[d] = { on: false, code: '', next: 0 });
      if (on[d] && !s.on) { s.on = true; s.code = keys[d]; s.next = now + c.repeatDelay; downKey(s.code, false, d); }
      else if (on[d] && now >= s.next) { s.next = now + c.repeatEvery; downKey(s.code, true, d); }
      else if (!on[d] && s.on) { s.on = false; sendKey('keyup', s.code); }
    });
  }
  function buttons(list) {
    FACE.forEach(function (b) {
      var down = any(list, function (p) { return pressed(p, BTN[b]); });
      if (down && !btnOn[b]) { btnOn[b] = true; press(b); }
      else if (!down && btnOn[b]) { btnOn[b] = false; release(b); }
    });
  }

  // ---------------------------------------------------------------- 커서
  var cur = { x: 0, y: 0, placed: false, shown: false, el: null, hover: null, lit: null, down: null, capture: null, btns: 0, suppress: false, armed: false, used: 0, wx: 0, wy: 0 };
  var LIT = 'button, a[href], summary, select, input, .btn, .cmd, .choice, .opt, .tab, [role="button"], [data-g], [data-st], [data-sk], [data-lg]';
  P.cursor = cur;
  function cursorEl() {
    if (cur.el && cur.el.isConnected) return cur.el;
    var el = document.createElement('div');
    el.className = 'pad-cursor'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;left:0;top:0;width:26px;height:26px;margin:-2px 0 0 -3px;pointer-events:none;z-index:2147483647;display:none;' +
      'will-change:transform;transform-origin:3px 2px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.65))';
    el.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 2 3 19 7.5 14.8 10.6 21.5 13.6 20.1 10.6 13.6 16.8 13.6Z" fill="#fff6df" stroke="#2b1a0c" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(el);
    return (cur.el = el);
  }
  function place() { if (cur.el) cur.el.style.transform = 'translate(' + cur.x + 'px,' + cur.y + 'px)' + (cur.btns ? ' scale(.86)' : ''); }
  function showCursor(now) {
    if (!cur.placed) { cur.x = Math.round(window.innerWidth / 2); cur.y = Math.round(window.innerHeight / 2); cur.placed = true; }
    cursorEl().style.display = 'block'; cur.shown = true; cur.used = now; place();
    setHover(hit());
  }
  function hideCursor() {
    if (cur.down) cancelCursor();
    if (cur.el) cur.el.style.display = 'none';
    cur.shown = false; setHover(null);
  }
  function hit() { return document.elementFromPoint(cur.x, cur.y) || document.body; }
  function chain(el) { var a = []; for (var n = el; n && n.nodeType === 1; n = n.parentElement) a.push(n); return a; }
  function mouseEv(type, target, extra) {
    if (!target) return null;
    var pointer = /^(pointer|gotpointer|lostpointer)/.test(type), flows = !/(enter|leave)$/.test(type);
    var init = { bubbles: flows, cancelable: flows && !/capture$/.test(type) && type !== 'pointercancel', composed: true, view: window,
      clientX: cur.x, clientY: cur.y, screenX: cur.x + (window.screenX || 0), screenY: cur.y + (window.screenY || 0), button: 0, buttons: cur.btns };
    if (pointer) { init.pointerId = PID; init.pointerType = 'mouse'; init.isPrimary = true; init.width = 1; init.height = 1; init.pressure = cur.btns ? 0.5 : 0; }
    if (extra) for (var k in extra) init[k] = extra[k];
    var Ctor = type === 'wheel' ? WheelEvent : pointer && window.PointerEvent ? PointerEvent : MouseEvent;
    var ev = new Ctor(type, init);
    target.dispatchEvent(ev);
    return ev;
  }
  // 마우스를 올린 것처럼: 설명 풍선·강조가 따라온다 (CSS :hover는 만들 수 없다)
  function setHover(t) {
    var old = cur.hover && cur.hover.isConnected ? cur.hover : null;
    if (old === t) return;
    if (old) {
      mouseEv('pointerout', old, { relatedTarget: t }); mouseEv('mouseout', old, { relatedTarget: t });
      chain(old).forEach(function (n) { if (!t || !n.contains(t)) { mouseEv('pointerleave', n, { relatedTarget: t }); mouseEv('mouseleave', n, { relatedTarget: t }); } });
    }
    cur.hover = t;
    var lit = t && t.closest ? t.closest(LIT) : null;   // 가짜 커서에는 :hover가 생기지 않으니 누를 것을 밝혀 보인다
    if (cur.lit !== lit) { if (cur.lit) cur.lit.classList.remove('pad-hover'); if (lit) lit.classList.add('pad-hover'); cur.lit = lit; }
    if (t) {
      mouseEv('pointerover', t, { relatedTarget: old }); mouseEv('mouseover', t, { relatedTarget: old });
      chain(t).reverse().forEach(function (n) { if (!old || !n.contains(old)) { mouseEv('pointerenter', n, { relatedTarget: old }); mouseEv('mouseenter', n, { relatedTarget: old }); } });
    }
  }
  function moveTarget() { return cur.capture && cur.capture.isConnected ? cur.capture : hit(); }
  function moveCursor(dx, dy, now) {
    if (!cur.shown) showCursor(now);
    cur.x = clamp(cur.x + dx, 0, window.innerWidth - 1); cur.y = clamp(cur.y + dy, 0, window.innerHeight - 1);
    cur.used = now; place();
    var t = hit(); setHover(t);
    var to = moveTarget();
    mouseEv('pointermove', to, { button: -1 });
    if (!cur.suppress) mouseEv('mousemove', to);
  }
  function focusFor(t) {
    var f = t.closest && t.closest('input, select, textarea, button, a[href], summary, [tabindex], [contenteditable="true"], [contenteditable=""]');
    if (f && !f.disabled) { try { f.focus({ preventScroll: true }); } catch (e) { /* 초점을 받지 않는 요소 */ } return; }
    var a = document.activeElement;
    if (a && a !== document.body && a.blur) a.blur();
  }
  function pressCursor(now) {
    if (!cur.shown) { showCursor(now); return false; }   // 숨어 있던 커서는 먼저 보이기만 한다 — 보이지 않는 곳을 누르지 않게
    var t = hit(); setHover(t);
    cur.btns = 1; cur.down = t; cur.used = now; place();
    cur.suppress = mouseEv('pointerdown', t).defaultPrevented;   // 브라우저처럼: pointerdown을 막으면 mousedown·mouseup은 보내지 않는다
    if (!cur.suppress && !mouseEv('mousedown', t).defaultPrevented) focusFor(t);
    return true;
  }
  function common(a, b) { for (var n = a; n; n = n.parentElement) if (n.contains(b)) return n; return null; }
  function releaseCursor() {
    var down = cur.down; if (!down) return;
    var to = moveTarget();
    cur.btns = 0; place();
    mouseEv('pointerup', to);
    if (!cur.suppress) mouseEv('mouseup', to);
    var cap = cur.capture; cur.capture = null;
    if (cap && cap.isConnected) mouseEv('lostpointercapture', cap);
    var c = cap && cap.isConnected ? cap : common(down, to);
    if (c && c.isConnected && !(c.closest && c.closest(':disabled'))) mouseEv('click', c, { detail: 1 });
    cur.down = null; cur.suppress = false;
  }
  function cancelCursor() {
    var cap = cur.capture, t = cap && cap.isConnected ? cap : cur.down;
    cur.btns = 0; cur.capture = null; cur.down = null; cur.suppress = false; place();
    if (t && t.isConnected) { mouseEv('pointercancel', t); if (cap && cap.isConnected) mouseEv('lostpointercapture', cap); }
  }
  // 퍼즐·육상전처럼 setPointerCapture로 끌기를 붙잡는 화면: 패드 커서의 번호는 브라우저가 모르므로 여기서 대신 붙잡는다
  (function () {
    var E = window.Element && Element.prototype; if (!E || !E.setPointerCapture) return;
    var set = E.setPointerCapture, rel = E.releasePointerCapture, has = E.hasPointerCapture;
    E.setPointerCapture = function (id) {
      if (id !== PID) return set.apply(this, arguments);
      cur.capture = this; mouseEv('gotpointercapture', this);
    };
    E.releasePointerCapture = function (id) {
      if (id !== PID) return rel.apply(this, arguments);
      if (cur.capture === this) { cur.capture = null; mouseEv('lostpointercapture', this); }
    };
    if (has) E.hasPointerCapture = function (id) { return id === PID ? cur.capture === this : has.apply(this, arguments); };
  })();
  function wheel(dx, dy) {
    var t = hit(), ev = mouseEv('wheel', t, { deltaX: dx, deltaY: dy, deltaMode: 0 });
    if (ev.defaultPrevented) return;   // 지도·해전 확대처럼 화면이 직접 받았다
    var s = scroller(t, Math.abs(dx) > Math.abs(dy));
    if (s) { s.scrollLeft += dx; s.scrollTop += dy; }
  }
  function stick(list, dt, now, c) {
    var rx = 0, ry = 0;
    list.forEach(function (p) { var x = p.axes[2] || 0, y = p.axes[3] || 0; if (x * x + y * y > rx * rx + ry * ry) { rx = x; ry = y; } });
    var lt = any(list, function (p) { return pulled(p, BTN.lt, c); });
    var click = any(list, function (p) { return pulled(p, BTN.rt, c) || pressed(p, BTN.r3); });
    var mag = Math.sqrt(rx * rx + ry * ry);
    if (mag > c.cursorDead) {
      var k = Math.min(1, (mag - c.cursorDead) / (1 - c.cursorDead)), ux = rx / mag, uy = ry / mag;
      if (lt) {
        if (!cur.shown) showCursor(now);
        cur.used = now;
        cur.wx += ux * k * c.scrollSpeed * dt; cur.wy += uy * k * c.scrollSpeed * dt;
        var sx = Math.trunc(cur.wx / c.wheelStep), sy = Math.trunc(cur.wy / c.wheelStep);
        if (sx || sy) { cur.wx -= sx * c.wheelStep; cur.wy -= sy * c.wheelStep; wheel(sx * c.wheelStep, sy * c.wheelStep); }   // 마우스 휠 한 칸씩
      } else {
        var v = Math.pow(k, c.cursorCurve) * c.cursorSpeed * dt;
        moveCursor(ux * v, uy * v, now);
      }
    } else { cur.wx = 0; cur.wy = 0; }
    if (click && !cur.armed) { cur.armed = true; if (!pressCursor(now)) cur.armed = 'shown'; }
    else if (!click && cur.armed) { if (cur.armed === true) releaseCursor(); cur.armed = false; }
    if (cur.shown && !cur.down && now - cur.used > c.cursorHide) hideCursor();
  }

  // ---------------------------------------------------------------- 돌리기
  function releaseAll() {
    DIRS.forEach(function (d) { var s = dirState[d]; if (s && s.on) { s.on = false; sendKey('keyup', s.code); } });
    Object.keys(held).forEach(release);
    btnOn = {};
    if (cur.down) cancelCursor();
    cur.armed = false; cur.wx = cur.wy = 0;
  }
  /** 한 번 읽고 보낸다. dt = 지난 읽기 뒤의 초, now = 초 단위 시각 (시험에서 직접 부른다). 패드가 있으면 true */
  P.poll = function (dt, now) {
    var c = cfg(); if (!c) return false;
    var list = pads();
    if (!list.length) { releaseAll(); return false; }
    if (now == null) now = performance.now() / 1000;
    directions(list, now, c);
    buttons(list);
    stick(list, dt || 0, now, c);
    return true;
  };
  // 진동이 가능한 패드 한 대에만 짧게 보낸다. 지원하지 않거나 창이 비활성이면 건너뛴다.
  P.pulse = function (power, ms) {
    if (document.hidden || !document.hasFocus()) return;
    try {
      var pad = pads()[0], motor = pad && pad.vibrationActuator;
      if (!motor || !motor.playEffect) return;
      var pending = motor.playEffect('dual-rumble', { duration:ms, startDelay:0,
        strongMagnitude:power*power, weakMagnitude:power });
      if (pending && pending.catch) pending.catch(function () {});
    } catch (_) { /* 진동 권한이 없는 환경에서도 입력은 유지한다. */ }
  };
  P.releaseAll = releaseAll;
  P.hideCursor = hideCursor;
  P.focus = pick;   // 제목·인물 만들기에서 패드 표시를 이 단추로 옮긴다 (시험용)

  var raf = 0, last = 0, failed = false;
  function padFrame(t) {
    raf = requestAnimationFrame(padFrame);
    var dt = last ? clamp((t - last) / 1000, 0, 0.05) : 1 / 60; last = t;
    var alive = false;
    try { alive = P.poll(dt, t / 1000); }
    catch (e) { if (!failed) { failed = true; console.error(e); } }
    if (!alive) { cancelAnimationFrame(raf); raf = 0; last = 0; }
  }
  function wake() { if (!raf) raf = requestAnimationFrame(padFrame); }
  P.wake = wake;

  var greeted = false;
  function hello(tries) {
    if (greeted) return;
    if (!(G.UI && G.UI.toast && G.UI.modalRoot && G.UI.modalRoot())) { if ((tries || 0) < 20) setTimeout(function () { hello((tries || 0) + 1); }, 500); return; }
    greeted = true;
    G.UI.toast('패드를 찾았습니다 — 십자키 이동 · A 확정 · B 취소 · X 멈춤 · Y 해도 · LB/RB 배속 · 메뉴 단추 수첩 · 오른쪽 스틱 커서, RT로 누르기', 'info', 7000);
  }
  window.addEventListener('gamepadconnected', function () { wake(); hello(0); });
  window.addEventListener('gamepaddisconnected', function () { if (!pads().length) { releaseAll(); hideCursor(); } });
  // 창을 떠나면 누르고 있던 키를 모두 뗀다 — 배가 혼자 계속 돌지 않게
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', function () { if (document.hidden) releaseAll(); });
  // 진짜 마우스를 움직이면 패드 커서는 물러나고, 다음에는 마우스가 있던 자리에서 시작한다
  window.addEventListener('mousemove', function (e) {
    if (!e.isTrusted) return;
    cur.x = e.clientX; cur.y = e.clientY; cur.placed = true;
    if (cur.shown && !cur.down) {
      if (cur.el) cur.el.style.display = 'none';
      if (cur.lit) cur.lit.classList.remove('pad-hover');
      cur.shown = false; cur.hover = null; cur.lit = null;
    }
  }, { passive: true, capture: true });
  // 엑스박스 엣지(옛 판)는 패드를 기본으로 마우스처럼 쓴다 — 게임이 패드를 직접 받게 한다
  try { if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad'; } catch (e) { /* 지원하지 않는 브라우저 */ }
  // 이미 꽂혀 있는 패드 (브라우저에 따라 연결 알림 없이 보인다)
  if (pads().length) wake();
})(window.G = window.G || {});
