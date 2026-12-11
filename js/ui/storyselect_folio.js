/* 고지도 주인공 선택 UI. 이야기 등록·공개 조건·시작 함수는 storyselect.js의 최신 자료를 그대로 읽는다.
   항해도 세 장은 게임 해안선을 본떠 그렸다. 말 받침에서 실제 출발 항구까지 가는 선을 잇는다. */
(function (G) {
  'use strict';
  var SL = G.StorySelect, U = G.U, UI = G.UI, cache = {};
  var PAGES = [
    { id: 'world', lon0: -180, lon1: 180, lat1: 83, lat0: -65 },
    { id: 'eu', lon0: -22, lon1: 50, lat1: 60, lat0: 34 },
    { id: 'ea', lon0: 104, lon1: 154, lat1: 46, lat0: 24 }
  ];
  function fx() { return G.FX.storySelect; }
  function page(id) { return PAGES.filter(function (p) { return p.id === id; })[0] || PAGES[0]; }
  function size(p) { var f = fx().map; return [f.width, p.id === 'world' ? f.worldHeight : f.height]; }
  function point(p, lon, lat) { if (typeof p === 'string') p = page(p); var z = size(p); return [(lon - p.lon0) / (p.lon1 - p.lon0) * z[0], (p.lat1 - lat) / (p.lat1 - p.lat0) * z[1]]; }
  function region(m) { return m.page || (G.CITY_DATA[m.city].lon >= 90 ? 'ea' : 'eu'); }
  function anchor(m) { var a = fx().map.anchors[m.id], c = G.CITY_DATA[m.city]; return a || [c.lon, c.lat]; }
  SL.PAGES = PAGES; SL.px = point;

  /** 같은 경위도 범위의 채색 항해도와 수묵 지도를 펼친다. 원화가 없으면 게임 지형으로 그린다. */
  SL.mapCanvas = function (pid) {
    if (cache[pid]) return cache[pid];
    var p = page(pid), z = size(p), w = z[0], h = z[1], f = fx().map;
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d'), chart = G.Img.get('ui/storyselect/chart-' + pid);
    if (chart) {
      ctx.drawImage(chart, 0, 0, w, h); cache[pid] = cv; return cv;
    }
    var ink = pid === 'ea', step = f.step;
    ctx.fillStyle = ink ? '#cbd1c6' : f.sea[0]; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ink ? '#ece7d5' : 'rgb(' + f.land.join(',') + ')';
    for (var y = 0; y < h; y += step) for (var x = 0; x < w; x += step) {
      var lon = p.lon0 + (x + step / 2) / w * (p.lon1 - p.lon0);
      var lat = p.lat1 - (y + step / 2) / h * (p.lat1 - p.lat0);
      if (G.Geo.isLand(lon, lat)) ctx.fillRect(x, y, step, step);
    }
    return cv;
  };

  function art(el, kind, key, rect) {
    if (!G.Img.has(key)) return;
    var wrap = U.el('span', 'ss-art ss-art-' + kind), im = new Image(); wrap.setAttribute('aria-hidden', 'true');
    im.alt = ''; im.draggable = false; im.src = G.Img.src(key);
    if (rect) im.style.cssText = 'width:' + rect[0] / rect[4] * 100 + '%;height:' + rect[1] / rect[5] * 100 + '%;left:' + -rect[2] / rect[4] * 100 + '%;top:' + -rect[3] / rect[5] * 100 + '%;';
    wrap.appendChild(im); el.insertBefore(wrap, el.firstChild);
  }
  function decorate(root) {
    [].forEach.call(root.querySelectorAll('.ss-plaque, .ss-go, .ss-back, .ss-return'), function (el) {
      if (el.querySelector('.ss-art')) return;
      var navy = el.classList.contains('ss-plaque') || el.classList.contains('ss-go'), kind = navy ? 'navy' : 'paper';
      art(el, kind, 'ui/storyselect/button-' + kind + '-ornate', fx().art[kind]);
    });
  }
  function addPortrait(el, m) {
    var setting = 'ui/storyselect/setting-' + m.id;
    if (G.Img.has(setting)) {
      var bg = new Image(); bg.className = 'ss-setting'; bg.alt = ''; bg.draggable = false;
      bg.src = G.Img.src(setting); el.appendChild(bg);
    }
    // 넓은 카드·좁은 카드·소개 액자 모두 같은 그림을 높이에 맞춰 그린다.
    var face = G.Img.make([m.half, m.face], 540, 360, function () { return document.createElement('canvas'); }, {
      fit: 'contain', post: function (ctx, w, h, key) {
        var marks = (G.PORTRAIT_FACES || {})[key], im = G.Img.get(key);
        if (!marks || !im) return;
        var f = fx().portraits, drawnH = h * f.faceHeight / marks.box[3], drawnW = drawnH * im.naturalWidth / im.naturalHeight;
        var center = f.centerInFace[m.id], eyeY = (marks.eyes[1] + marks.eyes[3]) / 2;
        var centerX = center == null ? (marks.eyes[0] + marks.eyes[2]) / 2 : marks.box[0] + center * marks.box[2];
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(im, w / 2 - drawnW * centerX, h * f.eyeLine - drawnH * eyeY, drawnW, drawnH);
      }
    });
    el.appendChild(face);
  }
  SL.open = async function () {
    await G.State.ready; await G.Game.ensureGeo();
    var modes = SL.list(); if (!modes.length) return;
    var sheetKey = 'ui/storyselect/figures';
    await Promise.all(['world', 'eu', 'ea'].map(function (id) { return 'ui/storyselect/chart-' + id; }).concat(sheetKey)
      .filter(function (key) { return G.Img.has(key); }).map(function (key) { return G.Img.load(key); }));
    var sheet = G.Img.get(sheetKey), greetingTimer = 0;
    var f = fx(), slots = f.slots, sel = -1, focused = 0, rosterPage = 0, picked = null;
    var win = UI.window({ title: '이야기 모드', width: f.width, height: f.height, parch: false, clickAny: false,
      html: '<div class="ss-stage ss-atlas"><header class="ss-head"><button type="button" class="btn ss-return">‹ 타이틀로</button><h2 class="ss-plaque">이야기 모드</h2></header>' +
        '<div class="ss-layout"><aside class="ss-info" hidden></aside><div class="ss-right"><div class="ss-mapview"></div>' +
        '<div class="ss-roster-wrap"><button type="button" class="ss-roster-arrow ss-prev" aria-label="이전 캐릭터 다섯 명">‹</button><div class="ss-roster" aria-label="주인공 선택"></div>' +
        '<button type="button" class="ss-roster-arrow ss-next" aria-label="다음 캐릭터 다섯 명">›</button></div><p class="ss-hint">주인공을 선택하면 이야기를 볼 수 있습니다 · ← → 고르기 · Enter 열기</p></div></div></div>',
      onKey: function (e) {
        if (/^Arrow(Left|Right|Up|Down)$/.test(e.key)) { focused = (focused + (/Right|Down/.test(e.key) ? 1 : -1) + modes.length) % modes.length; show(focused, 'ss-card'); return true; }
        if (e.key === 'PageDown' || e.key === 'PageUp') { turn(e.key === 'PageDown' ? 1 : -1); return true; }
        if (e.key === 'Enter' || e.code === 'Space') {
          var button = e.target && e.target.closest && e.target.closest('button');
          if (button) button.click(); else if (sel < 0) show(focused); else start(); return true;
        }
        return false;
      }
    });
    win.el.classList.add('storyselect-win'); win.back.classList.add('storyselect-back');
    win.el.querySelector(':scope > .title').hidden = true;
    var stage = win.content.querySelector('.ss-stage'), info = stage.querySelector('.ss-info'), map = stage.querySelector('.ss-mapview');
    var roster = stage.querySelector('.ss-roster'), prev = stage.querySelector('.ss-prev'), next = stage.querySelector('.ss-next');
    stage.style.setProperty('--ss-slots', slots); stage.style.setProperty('--ss-info', f.infoWidth + '%');
    art(stage, 'frame', 'ui/storyselect/atlas-frame');
    function focusStory(kind) {
      var id = modes[focused].id;
      var target = Array.prototype.filter.call(stage.querySelectorAll('.' + kind), function (el) { return el.dataset.story === id; })[0];
      if (target) target.focus({ preventScroll: true });
    }
    function renderRoster() {
      roster.innerHTML = '';
      for (var j = 0; j < slots; j++) {
        var idx = rosterPage * slots + j, m = modes[idx];
        if (!m) { roster.appendChild(U.el('div', 'ss-empty', G.icon('compass') + '<span>새로운 이야기</span>')); continue; }
        var card = U.el('button', 'ss-card' + (idx === sel ? ' on' : '')); card.type = 'button'; card.dataset.story = m.id; card.dataset.page = region(m);
        card.setAttribute('aria-pressed', idx === sel ? 'true' : 'false'); card.setAttribute('aria-label', m.hero + ' — ' + m.title);
        art(card, 'panel', 'ui/storyselect/parchment-panel', f.art.panel);
        var face = U.el('span', 'ss-face'); addPortrait(face, m); card.appendChild(face);
        card.appendChild(U.el('span', 'nm ss-plaque', U.esc(m.hero)));
        card.onclick = (function (i) { return function () { show(i); }; })(idx);
        card.onpointerenter = (function (id) { return function () { lightPiece(id); }; })(m.id);
        card.onpointerleave = function () { lightPiece(null); };
        card.onfocus = (function (i) { return function () { focused = i; }; })(idx); roster.appendChild(card);
      }
      prev.hidden = next.hidden = modes.length <= slots; prev.disabled = rosterPage === 0; next.disabled = rosterPage === Math.ceil(modes.length / slots) - 1;
      stage.dataset.rosterPage = String(rosterPage + 1); decorate(stage);
    }
    function lightPiece(id) {
      Array.prototype.forEach.call(map.querySelectorAll('.ss-port'), function (el) {
        el.classList.toggle('near', el.dataset.story === id);
      });
    }
    // 지도와 게임 창이 축소된 만큼 접근 거리도 줄인다.
    map.onpointermove = function (e) {
      if (e.pointerType === 'touch') return;
      var closest = null, best = Infinity;
      Array.prototype.forEach.call(map.querySelectorAll('.ss-port'), function (el) {
        var r = el.getBoundingClientRect();
        var x = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
        var y = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
        var d = Math.hypot(x, y);
        if (d <= r.height * f.pieces.nearRadius && d < best) { closest = el; best = d; }
      });
      lightPiece(closest && closest.dataset.story);
    };
    map.onpointerleave = function () { lightPiece(null); };
    function drawPiece(marker, col) {
      var cv = marker.querySelector('canvas'); if (!cv || !sheet) return;
      var w = sheet.naturalWidth / f.pieces.columns, h = sheet.naturalHeight / f.pieces.rows.length;
      var ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(sheet, col * w, Number(marker.dataset.row) * h, w, h, 0, 0, cv.width, cv.height);
    }
    function cancelGreeting() {
      clearTimeout(greetingTimer);
      var old = map.querySelector('.greeting');
      if (old) { old.classList.remove('greeting'); drawPiece(old, 0); }
    }
    function greet(marker, done) {
      cancelGreeting(); marker.classList.add('greeting');
      var times = G.FX.townHeroGestures.keyTimes, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      var step = reduced ? times.length - 4 : 0;
      function advance() {
        if (!marker.isConnected) return;
        if (step >= times.length) { cancelGreeting(); if (done) done(); return; }
        drawPiece(marker, step + 1);
        var delay = reduced ? f.pieces.greetMs * .25 : f.pieces.greetMs * ((times[step + 1] || 1) - times[step]);
        step = reduced ? times.length : step + 1;
        greetingTimer = setTimeout(advance, delay);
      }
      advance();
    }
    function renderMap(pid) {
      var p = page(pid), z = size(p); stage.dataset.page = pid; map.innerHTML = '';
      var cv = document.createElement('canvas'); cv.width = z[0]; cv.height = z[1]; cv.className = 'ss-map ss-map-art';
      cv.dataset.projection = pid; cv.getContext('2d').drawImage(SL.mapCanvas(pid), 0, 0); map.appendChild(cv);
      // 국명은 원화·버튼과 분리해서 배치한다.
      var labels = pid === 'world' ? [['북아메리카',-110,47],['남아메리카',-62,-16],['유럽',32,61],['아프리카',20,7],['아시아',94,46],['오세아니아',138,-24]] :
        pid === 'eu' ? [['영국',-2,55.7],['포르투갈',-8.1,41.9],['에스파냐',-2.6,39.7],['네덜란드',4.8,53.5],['오스만',35,38.6]] : [['조선',125.9,40.2]];
      labels.forEach(function (a) {
        var pt = point(p, a[1], a[2]), label = U.el('span', 'ss-country', U.esc(a[0])); label.style.left = pt[0] / z[0] * 100 + '%'; label.style.top = pt[1] / z[1] * 100 + '%'; map.appendChild(label);
        SL._labels = SL._labels || {}; SL._labels[pid + ':' + a[0]] = [pt[0], pt[1]];
      });
      modes.forEach(function (m, index) {
        if (pid !== 'world' && region(m) !== pid) return;
        var a = anchor(m), pt = point(p, a[0], a[1]), city = G.CITY_DATA[m.city];
        var row = f.pieces.rows.indexOf(m.id), offset = (f.pieces[pid] || {})[m.id] || [0, 0];
        var marker = U.el('button', 'ss-port' + (index === sel ? ' on' : ''));
        marker.type = 'button'; marker.dataset.story = m.id; marker.dataset.lon = a[0]; marker.dataset.lat = a[1]; marker.dataset.row = row;
        marker.style.left = pt[0] / z[0] * 100 + '%'; marker.style.top = pt[1] / z[1] * 100 + '%';
        marker.style.setProperty('--dx', offset[0] + 'em'); marker.style.setProperty('--dy', offset[1] + 'em');
        marker.setAttribute('aria-label', city.name + ' — ' + m.hero);
        marker.innerHTML = '<i class="ss-pin-tip" aria-hidden="true"></i><b class="ss-port-name">' + U.esc(city.name) + '</b>';
        if (offset[0] || offset[1]) {
          marker.insertAdjacentHTML('afterbegin', '<svg class="ss-leader" viewBox="0 0 100 100" aria-hidden="true"><line x1="0" y1="0" x2="' + (-100 * offset[0]) + '" y2="' + (-100 * offset[1]) + '"/></svg>');
        }
        if (row >= 0 && sheet) {
          var figure = document.createElement('canvas'); figure.className = 'ss-figure';
          figure.width = sheet.naturalWidth / f.pieces.columns; figure.height = sheet.naturalHeight / f.pieces.rows.length;
          figure.setAttribute('aria-hidden', 'true'); marker.appendChild(figure); drawPiece(marker, 0);
        } else {
          var cameo = new Image(); cameo.className = 'ss-figure'; cameo.alt = '';
          if (G.Img.has(m.face)) cameo.src = G.Img.src(m.face); marker.appendChild(cameo);
        }
        marker.onclick = function (e) {
          if (pid === 'world' && e.detail) greet(marker, function () { show(index, 'ss-port', false); });
          else show(index, 'ss-port');
        };
        map.appendChild(marker);
      });
      map.setAttribute('aria-label', pid === 'world' ? '주인공들의 출발지를 표시한 세계 지도' : pid === 'ea' ? '동아시아 지도' : '유럽 지도');
    }
    function show(i, focusKind, salute) {
      cancelGreeting();
      var active = document.activeElement;
      if (!focusKind && active && stage.contains(active)) focusKind = active.classList.contains('ss-port') ? 'ss-port' : active.classList.contains('ss-card') ? 'ss-card' : null;
      sel = focused = i; var m = modes[i]; rosterPage = Math.floor(i / slots); stage.classList.add('inf'); stage.dataset.story = m.id; info.hidden = false;
      info.innerHTML = '<div class="ss-person"><div class="ss-portrait"></div><div class="ss-heading"><div class="ss-plaque ss-name">' + U.esc(m.hero) + '</div><h3>' + U.esc(m.title) + '</h3><div class="ss-year">' + U.esc(m.year) + '</div></div></div>' +
        '<div class="ss-tag">' + U.esc(m.sub || m.tag) + '</div><div class="ss-copy" tabindex="0" data-native-scroll aria-label="이야기 소개"><p class="ss-synopsis">' + U.esc(m.synopsis) + '</p><p class="ss-party"><b>함께 떠나는 사람</b><br>' + U.esc(m.party) + '</p></div>' +
        '<div class="ss-actions"><button type="button" class="btn navy ss-go">이 이야기로 시작</button><button type="button" class="btn ss-back">다른 사람을 고른다</button></div>';
      art(info, 'panel', 'ui/storyselect/parchment-panel', f.art.panel); addPortrait(info.querySelector('.ss-portrait'), m);
      info.querySelector('.ss-go').onclick = start; info.querySelector('.ss-back').onclick = closeInfo;
      renderMap(region(m)); renderRoster();
      if (focusKind) focusStory(focusKind);
      var chosen = map.querySelector('.ss-port.on');
      if (chosen && salute !== false) greet(chosen);
    }
    function closeInfo() { cancelGreeting(); sel = -1; info.hidden = true; info.innerHTML = ''; stage.classList.remove('inf'); delete stage.dataset.story; renderMap('world'); renderRoster(); focusStory('ss-card'); }
    function turn(step) { cancelGreeting(); var n = Math.max(0, Math.min(Math.ceil(modes.length / slots) - 1, rosterPage + step)); if (n !== rosterPage) { rosterPage = n; focused = n * slots; renderRoster(); focusStory('ss-card'); } }
    function start() { if (sel < 0 || picked) return; picked = modes[sel]; win.close('go'); }
    stage.querySelector('.ss-return').onclick = function () { win.close(null); }; prev.onclick = function () { turn(-1); }; next.onclick = function () { turn(1); };
    renderMap('world'); renderRoster(); focusStory('ss-card'); var v = await win.result; cancelGreeting(); if (v === 'go' && picked) await SL.begin(picked);
  };
})(window.G = window.G || {});
