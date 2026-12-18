/* 기함 선실 위에서 배의 온전한 외관을 본다. 명단과 단면은 밑에 그대로 둔다. */
(function (G) {
  'use strict';
  var U = G.U, D = G.SailDesign, A = G.Art;

  function listShips(s) {
    var list = s.fleet.ships.slice();
    Object.keys(s.moored || {}).forEach(function (port) {
      list = list.concat(s.moored[port] || []);
    });
    return list;
  }

  // 조선소의 옛 돛대별 개조와 선종 고유의 범장도 실제 모양으로 표시한다.
  function sailNames(spec) {
    var kinds = G.FX.shipRig.profiles[spec.type].map(function (m) { return m[2]; });
    if (D.rigKey(spec.type, spec)) {
      if (spec.sailShape !== 'native') return D.shape(spec.sailShape).name;
      kinds = spec.sails;
    }
    return Array.from(new Set(kinds.map(function (k) {
      return k === 'kr' ? '조선식 살돛' : k === 'jp' ? '일본식 사각돛' : D.shape(k).name;
    }))).join(' · ');
  }

  function cloth(cv, spec) {
    var p = G.FX.shipArt.profiles[spec.type], d = D.design(spec.sailDesign), g = cv.getContext('2d');
    var field = d.pattern !== 'shield' && d.pattern !== 'roundel' && d.field;
    g.fillStyle = spec.sailColor || field || p.sail || G.FX.shipArt.families[p.family].sail;
    g.fillRect(0, 0, cv.width, cv.height);
    G.SailArt.paint(g, spec, cv.width);
  }

  function controls(root, viewer) {
    var cv = root.querySelector('.cx-ship'), drag = null, step = G.FX.shipExterior.zoomStep;
    cv.onpointerdown = function (e) {
      if (!e.isPrimary || e.button !== 0) return;
      cv.setPointerCapture(e.pointerId); drag = e;
    };
    cv.onpointermove = function (e) {
      if (!drag || drag.pointerId !== e.pointerId) return;
      var rect = cv.getBoundingClientRect();
      viewer.turn((e.clientX - drag.clientX) / rect.width, (e.clientY - drag.clientY) / rect.height);
      drag = e;
    };
    cv.onlostpointercapture = function () { drag = null; };
    cv.addEventListener('wheel', function (e) {
      if (!e.deltaY || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      e.preventDefault(); e.stopPropagation();
      viewer.zoom(Math.pow(step, U.clamp(-e.deltaY / (e.deltaMode ? 3 : 100), -1, 1)));
    }, { passive: false });
    root.querySelector('.cx-in').onclick = function () { viewer.zoom(step); };
    root.querySelector('.cx-out').onclick = function () { viewer.zoom(1 / step); };
    root.querySelectorAll('[data-angle]').forEach(function (b) {
      b.onclick = function () { viewer.focus(b.dataset.angle); };
    });
    var fold = root.querySelector('.cx-fold');
    fold.oninput = function () { viewer.fold(Number(fold.value) / 100); };
  }

  G.CabinView.exterior = function (typeId) {
    var s = G.Game.state, owned = listShips(s), fleetN = s.fleet.ships.length;
    var viewer, current, catalog = false, index = 0, list = owned;
    var html = '<div class="cx-layout"><div class="cx-left">' +
      '<div class="cx-picture"><canvas class="cx-ship" aria-label="배 외관"></canvas></div>' +
      '<div class="cx-controls"><button class="btn small" data-angle="whole">전체</button>' +
      '<button class="btn small" data-angle="side">옆면</button><button class="btn small" data-angle="bow">뱃머리</button>' +
      '<button class="btn small" data-angle="deck">갑판</button>' +
      '<button class="btn small" data-angle="sail">돛</button>' +
      '<label>돛 접기 <input class="cx-fold" type="range" min="0" max="100" value="0"></label>' +
      '<button class="btn small cx-out" aria-label="축소">−</button><button class="btn small cx-in" aria-label="확대">＋</button></div></div>' +
      '<div class="cx-side parch"><div class="cx-tabs"><button class="btn small cx-owned">내 배</button>' +
      '<button class="btn small cx-all">모든 선종</button></div>' +
      '<div class="cx-pick"><button class="btn small cx-prev" aria-label="이전 배">‹</button>' +
      '<select class="cx-select" aria-label="살펴볼 배"></select><button class="btn small cx-next" aria-label="다음 배">›</button></div>' +
      '<div class="cx-detail" aria-live="polite"><div class="cx-count"></div><b class="cx-name"></b>' +
      '<div class="cx-feat"></div><div class="cx-item"><canvas class="cx-cloth" width="160" height="160"></canvas>' +
      '<div><b class="cx-shape"></b><div class="cx-design"></div></div></div>' +
      '<div class="cx-item"><span class="cx-figure"></span><div><b>선수상</b><div class="cx-fig-name"></div></div></div></div>' +
      '<div class="cx-hint"></div><button class="btn navy cx-return">' + (typeId ? '돌아간다' : '선실로 돌아가기') + '</button></div></div>';
    var win = G.UI.window({ title: '배 외관', icon: 'ship', width: 1260, html: html, parch: false,
      pauseScene: true, onClose: function () { if (viewer) viewer.dispose(); } });
    win.el.classList.add('cx-window');
    function el(cls) { return win.content.querySelector('.cx-' + cls); }
    var pick = el('select');
    viewer = A.shipExterior(el('ship'), function (active) {
      win.el.classList.toggle('cx-flat', !active);
      el('fold').value = 0;
      el('hint').textContent = active ? '배를 끌어 돌려 보세요. 휠이나 ＋, −로 확대하고 줄일 수 있습니다.' : '입체 그림을 쓸 수 없어 옆모습을 보여 줍니다.';
    });
    controls(win.content, viewer);

    function show(i) {
      index = (i + list.length) % list.length; pick.selectedIndex = index;
      // 기본 모형을 위해 새 배를 만들면 일지의 난수 순서가 바뀌므로 선종 자료만 읽는다.
      var sh = catalog ? { type: list[index].id } : list[index], t = G.SHIP[sh.type], clean = D.clean(sh);
      var fig = G.FIGUREHEAD[sh.fig], spec = current = A.shipLook(t.id, {
        sails: sh.sails || t.sails, sailShape: clean.shape, sailDesign: clean.design,
        sailColor: clean.color, sailInk: clean.ink, fig: fig && fig.id
      });
      var where = catalog ? '기본 모습' : index === 0 ? '기함' : index < fleetN ? '함대' : '계류 중';
      el('count').textContent = where + '　' + (index + 1) + ' / ' + list.length;
      el('name').textContent = t.name; el('feat').textContent = t.feat;
      el('ship').setAttribute('aria-label', (catalog ? '' : sh.name + '호 ') + t.name + ' 외관');
      el('shape').textContent = sailNames(spec);
      el('design').textContent = D.design(clean.design).name;
      cloth(el('cloth'), spec);
      el('fig-name').textContent = fig ? fig.name : '없음';
      el('figure').innerHTML = G.icon('ship');
      viewer.select(spec);
      if (fig) G.Img.load(G.Img.pick(G.Img.chain.figurehead(fig))).then(function (im) {
        if (!im || current !== spec || !win.el.isConnected) return;
        var icon = im.cloneNode(); icon.alt = fig.name;
        el('figure').replaceChildren(icon); viewer.figure(im);
      });
    }
    function switchList(all) {
      var type = current ? current.type : typeId;
      catalog = all; list = all ? G.SHIP_TYPES : owned;
      el('all').setAttribute('aria-pressed', String(all)); el('owned').setAttribute('aria-pressed', String(!all));
      pick.replaceChildren();
      list.forEach(function (v) { pick.add(new Option(all ? v.name : v.name + '호', all ? v.id : v.uid)); });
      show(all ? Math.max(0, list.findIndex(function (v) { return v.id === type; })) : 0);
    }
    // 배를 잃고 조선소에 왔을 때도 살 배는 둘러볼 수 있다.
    el('owned').disabled = !owned.length;
    el('owned').onclick = function () { if (catalog) switchList(false); };
    el('all').onclick = function () { if (!catalog) switchList(true); };
    el('prev').onclick = function () { show(index - 1); };
    el('next').onclick = function () { show(index + 1); };
    el('return').onclick = function () { win.close(); };
    pick.onchange = function () { show(pick.selectedIndex); };
    // 구입 전에는 선택한 선종의 기본 모습, 선실에서는 내 기함을 먼저 연다.
    switchList(!!typeId || !owned.length);
    return win.result;
  };
})(window.G = window.G || {});
