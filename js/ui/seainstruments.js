/* 원형 항해 계기·확대 조작. 바람·배율의 계산과 버튼 동작은 sea.js가 맡는다. */
(function (G) {
  'use strict';
  var I = G.SeaInstruments = {}, watching = false;
  function text(s) { return G.U.esc(G.T ? G.T(s) : s); }
  function spriteStyle(r) {
    var a = G.FX.seaInstruments.art;
    return 'background-size:' + a.width / r[2] * 100 + '% ' + a.height / r[3] * 100 + '%;background-position:' + r[0] / (a.width - r[2]) * 100 + '% ' + r[1] / (a.height - r[3]) * 100 + '%;';
  }
  function plate(kind) {
    var a = G.FX.seaInstruments.art, paper = kind === 'paper';
    return '<span class="si-plate-art ' + (paper ? 'si-paper-art' : 'si-navy-art') + '" aria-hidden="true"><span class="si-sprite" style="' + spriteStyle(a[kind]) + '"></span><span class="si-text-clear"><span class="si-sprite" style="' + spriteStyle(a[paper ? 'paperFill' : 'navyFill']) + '"></span></span></span>';
  }
  I.rows = function (v) {
    var rows = [ ['direction', v.direction], ['strength', '풍속'], ['relation', v.relation], ['cloud', v.cloud] ];
    if (v.monsoon) rows.push(['monsoon', v.monsoon]);
    if (v.rain) rows.push(['rain', v.rain]);
    if (v.rowing) rows.push(['rowing', '노 젓는 중']);
    var tips = { cloud: '구름이 흘러가는 쪽이 바람이 부는 쪽 — 그쪽으로 달리면 순풍을 탄다', monsoon: v.monsoonTip, rain: v.rainTip,
      rowing: '돛이 바람을 못 받아 선원들이 노를 젓는다 — 오래 저으면 지친다' };
    return rows.map(function (r) {
      var title = tips[r[0]] || r[1];
      var value = r[0] === 'strength' ? '<span>' + text('풍속') + '</span><span class="wi-pips" aria-hidden="true">' + [0, 1, 2, 3, 4].map(function (i) { return '<i class="wi-pip' + (i < v.strength ? ' filled' : '') + '"></i>'; }).join('') + '</span>' : text(r[1]);
      return '<div class="wi-row" data-wind-row="' + r[0] + '" style="width:min(100%,' + (G.FX.seaInstruments.plaqueWidths[r[0]] || 184) + 'px)" title="' + text(title) + '"' + (r[0] === 'strength' ? ' aria-label="' + text('풍속') + ' ' + v.strength + '/5"' : '') + '>' + plate('paper') + '<span class="wi-copy">' + value + '</span></div>';
    }).join('');
  };
  // 타이틀 원화의 방위 장미와 황동 축을 같은 중심으로 잘라 쓴다.
  var hands = null;
  function drawDial(ctx, image, dial, radius) {
    var sx = image.naturalWidth / dial.width, sy = image.naturalHeight / dial.height;
    var r = dial.radius, d = r * 2;
    ctx.drawImage(image, (dial.x - r) * sx, (dial.y - r) * sy, d * sx, d * sy, -radius, -radius, radius * 2, radius * 2);
  }
  function drawHand(ctx, hand, angle, radius) {
    ctx.save();
    ctx.rotate(Math.PI / 2 - angle); // 원화는 위를 가리키고 항해 각도 0은 동쪽이다.
    ctx.drawImage(hand, -radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }
  I.compass = function (canvas, wind, heading) {
    var ctx = canvas.getContext('2d'), size = canvas.width, r = size / 2;
    var dial = G.FX.title.sand.clock, face = G.Img.get('title-sand');
    if (!hands) hands = G.Art.titleClockHands(G.FX.seaInstruments.handLight);
    ctx.clearRect(0, 0, size, size); ctx.save(); ctx.translate(r, r);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    if (face) drawDial(ctx, face, dial, r);
    else {
      ctx.fillStyle = '#e3d7c2'; ctx.fillRect(-r, -r, size, size);
      ctx.strokeStyle = '#a18250'; ctx.lineWidth = r * .08;
      ctx.beginPath(); ctx.arc(0, 0, r * .96, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#403224'; ctx.font = 'bold ' + r * .16 + 'px Georgia,serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      [['N', 0, -.8], ['E', .8, 0], ['S', 0, .8], ['W', -.8, 0]].forEach(function (p) { ctx.fillText(p[0], r * p[1], r * p[2]); });
    }
    drawHand(ctx, hands.minute, wind, r);
    drawHand(ctx, hands.hour, heading, r);
    var hub = r * dial.hubRadius / dial.radius;
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, hub, 0, Math.PI * 2); ctx.clip();
    if (face) drawDial(ctx, face, dial, r);
    else { ctx.fillStyle = '#a78040'; ctx.fill(); }
    ctx.restore();
    var bearing = G.FX.seaInstruments.bearing;
    if (G.R && G.R.hasTool('compass')) {
      var degrees = (Math.round(90 - heading * 180 / Math.PI) % 360 + 360) % 360;
      ctx.scale(size / 260, size / 260);
      ctx.font = bearing.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#34291f'; ctx.fillRect(bearing.x - 26, bearing.y - 11, 52, 22);
      ctx.fillStyle = bearing.color; ctx.fillText(degrees + '°', bearing.x, bearing.y);
    }
    ctx.restore();
  };
  /* 화면 폭은 바뀔 때만 다시 잰다 (성능 점검 12번): 바람 표시를 그릴 때마다 clientWidth를 읽어, 방금 글자를 바꾼 화면의 배치를 그 자리에서 다시 계산하게 했다 */
  var widthOf = null, widthEl = null, widthRO = null;
  function screenWidth(screen) {
    if (widthEl !== screen || widthOf == null) {
      widthEl = screen; widthOf = screen.clientWidth;
      if (widthRO) { widthRO.disconnect(); widthRO = null; }
      if (window.ResizeObserver) { widthRO = new ResizeObserver(function (es) { if (es[0] && es[0].target === widthEl) widthOf = widthEl.clientWidth; }); widthRO.observe(screen); }   // 배치가 끝난 뒤 알려 준다
      else { var w = widthOf; widthOf = null; return w; }   // 재지 못하면 예전처럼 매번
    }
    return widthOf;
  }
  I.fit = function () {
    var screen = G.UI.screen(), wb = screen && screen.querySelector('.wind-medallions'), zb = screen && screen.querySelector('.zoom-medallions');
    if (!wb || !zb) return;
    var f = G.FX.seaInstruments, sw = screenWidth(screen), compact = sw < f.compactAt;
    var sig = sw + '|' + (document.fonts ? document.fonts.status : '') + '|' + wb.querySelector('.wtxt').textContent;
    if (wb._wiFit === sig) return; wb._wiFit = sig;
    var vars = { width: compact ? f.compactWidth : f.windWidth, compass: compact ? f.compactCompass : f.compass,
      row: compact ? f.compactRow : f.rowHeight, gap: f.gap, font: compact ? f.compactFont : f.font, bottom: compact ? f.compactWindBottom : f.windBottom };
    Object.keys(vars).forEach(function (k) { wb.style.setProperty('--wi-' + k, vars[k] + 'px'); });
    zb.style.setProperty('--zi-width', (compact ? f.compactZoomWidth : f.zoomWidth) + 'px'); zb.style.top = (compact ? f.compactZoomTop : f.zoomTop) + 'px';
    zb.classList.toggle('zi-compact', compact);
    wb.classList.toggle('wi-compact', compact);
    [].forEach.call(wb.querySelectorAll('.wi-row'), function (row) {
      var copy = row.querySelector('.wi-copy'), size = compact ? f.compactFont : f.font; row.style.fontSize = size + 'px';
      while (size > f.minFont && copy.scrollWidth > copy.clientWidth + 1) row.style.fontSize = --size + 'px';
    });
    if (G.HudPin) G.HudPin.fit();
  };
  I.mount = function (wb, zb) {
    if (wb.classList.contains('wind-medallions')) return;
    var U = G.U, cv = wb.querySelector('canvas'), disc = U.el('div', 'wi-compass'), column = U.el('div', 'wi-compass-column');
    var art = G.FX.seaInstruments.art, src = new URL(G.Img.src(art.key), document.baseURI).href;
    G.UI.screen().style.setProperty('--si-reference', 'url("' + src + '")');
    wb.classList.remove('wood', 'brass-frame'); wb.classList.add('wind-medallions');
    disc.appendChild(cv); column.appendChild(disc);
    G.Img.load('title-sand');
    var legend = column.appendChild(U.el('div', 'wi-legend', plate('navy')));
    var handColors = G.FX.title.sand.hands;
    function legendItem(icon, label, ink) {
      var item = U.el('span', 'wi-legend-item');
      var symbol = U.el('span', 'wi-legend-symbol', G.icon(icon));
      symbol.setAttribute('aria-hidden', 'true'); symbol.style.color = ink;
      item.append(symbol, U.el('span', '', text(label)));
      legend.appendChild(item);
    }
    legendItem('wind', '바람', handColors.minute.face);
    legendItem('compass', '뱃머리', handColors.hour.face);
    wb.insertBefore(column, wb.firstChild); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '바람과 뱃머리 방향');
    var buttons = zb.querySelectorAll('button'), output = zb.querySelector('output'), zoomRow = U.el('div', 'zi-rounds'), actions = U.el('div', 'zi-actions');
    var title = U.el('div', 'zi-title', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/></svg><span>' + text('시야') + '</span>');
    ['out', 'in', 'ship', 'reset'].forEach(function (key, i) { buttons[i].dataset.zoomAction = key; buttons[i].type = 'button'; buttons[i].classList.add(i < 2 ? 'zi-round' : 'zi-action');
      if (i < 2) {
        buttons[i].prepend(U.el('span', 'zi-disc-face'));
        buttons[i].setAttribute('aria-keyshortcuts', i === 0 ? '-' : 'Plus =');
        buttons[i].style.setProperty('--si-disc-size', art.width / art.round[2] * 100 + '% ' + art.height / art.round[3] * 100 + '%');
        buttons[i].style.setProperty('--si-disc-pos', art.round[0] / (art.width - art.round[2]) * 100 + '% ' + art.round[1] / (art.height - art.round[3]) * 100 + '%');
      } else buttons[i].insertAdjacentHTML('afterbegin', plate(i === 2 ? 'navy' : 'paper'));
    });
    output.style.setProperty('--si-disc-size', art.width / art.readout[2] * 100 + '% ' + art.height / art.readout[3] * 100 + '%');
    output.style.setProperty('--si-disc-pos', art.readout[0] / (art.width - art.readout[2]) * 100 + '% ' + art.readout[1] / (art.height - art.readout[3]) * 100 + '%');
    title.insertAdjacentHTML('afterbegin', plate('navy'));
    zoomRow.appendChild(buttons[0]); zoomRow.appendChild(output); zoomRow.appendChild(buttons[1]);
    actions.appendChild(buttons[2]); actions.appendChild(buttons[3]);
    zb.classList.remove('wood', 'brass-frame'); zb.classList.add('zoom-medallions'); zb.replaceChildren(title, zoomRow, actions);
    output.setAttribute('aria-label', '현재 지도 배율');
    zb.addEventListener('keydown', function (e) {
      var b = e.target.closest('button'); if (!b || !zb.contains(b)) return;
      if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) b.click(); return; }
      var bs = [].slice.call(zb.querySelectorAll('button')), i = bs.indexOf(b), n = e.key === 'ArrowRight' ? (i + 1) % bs.length : e.key === 'ArrowLeft' ? (i + bs.length - 1) % bs.length : -1;
      if (n >= 0) { e.preventDefault(); e.stopPropagation(); bs[n].focus(); }
    });
    I.fit();
    if (!watching) {
      watching = true;
      if (window.ResizeObserver) new ResizeObserver(I.fit).observe(document.getElementById('ui')); else window.addEventListener('resize', I.fit);
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', I.fit);
    }
  };
})(window.G = window.G || {});
