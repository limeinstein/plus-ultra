/* 원반의 구멍, 돌의 경사면과 기둥에 끼우는 움직임을 그린다. */
(function (G) {
  'use strict';

  var STONE = {
    stone: ['#a18560', '#dfc6a0', '#ad8b67', '#6c5140', '#46342a'], face: ['#f7e5bd', '#c1a37b', '#856746'],
    pin: ['#745036', '#e0b77e', '#f9d88e', '#a87643', '#412919'], rim: '#e3bd82', bore: '#35261d',
    shade: '#251a12', number: '#fff1cb', light: '#ffe0a4'
  };
  var ICE = {
    stone: ['#7aa6ba', '#d2edf5', '#91bbcd', '#4f7e97', '#2d4c63'], face: ['#e0f8ff', '#9dcadc', '#537c95'],
    pin: ['#42697b', '#aed4df', '#e2faff', '#7db3c9', '#243c55'], rim: '#bbecff', bore: '#223c55',
    shade: '#173344', number: '#f0fdff', light: '#a4e7ff'
  };

  G.MinigameArt.hanoi = function (canvas, ice) {
    var fx = G.FX.minigames.hanoi, palette = ice ? ICE : STONE;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(fx.width * ratio);
    canvas.height = Math.round(fx.height * ratio);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(canvas.width / fx.width, 0, 0, canvas.height / fx.height, 0, 0);
    var grains = stoneGrains();
    var motionOK = window.matchMedia('(prefers-reduced-motion: no-preference)');
    var piles = [[], [], []], held = null, flight = null, frame = 0;

    function stoneGrains() {
      var tile = document.createElement('canvas'), seed = 732;
      tile.width = 96; tile.height = 64;
      var surface = tile.getContext('2d');
      function noise() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      }
      for (var i = 0; i < 1200; i++) {
        var x = noise() * tile.width, y = noise() * tile.height, r = noise();
        surface.globalAlpha = r * (ice ? 0.12 : 0.24);
        surface.fillStyle = noise() > 0.56 ? palette.light : palette.shade;
        surface.fillRect(x, y, 0.5 + r, 0.5 + r * 0.5);
      }
      return ctx.createPattern(tile, 'repeat');
    }
    function grain(rule) {
      ctx.fillStyle = grains;
      ctx.fill(rule);
    }
    function column(i) { return (i + 0.5) * fx.width / piles.length; }
    function gradient(x1, y1, x2, y2, colors) {
      var fill = ctx.createLinearGradient(x1, y1, x2, y2);
      colors.forEach(function (color, i) { fill.addColorStop(i / (colors.length - 1), color); });
      return fill;
    }
    function ellipse(x, y, radius, depth, color) {
      ctx.beginPath();
      ctx.ellipse(x, y, radius, depth, 0, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    function lineArc(x, y, radius, depth, from, to, color, width) {
      ctx.beginPath();
      ctx.ellipse(x, y, radius, depth, 0, from, to);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    function side(x, topY, bottomY, topR, bottomR, colors) {
      ctx.beginPath();
      ctx.moveTo(x - topR, topY);
      ctx.ellipse(x, topY, topR, topR * fx.depth, 0, Math.PI, 0, true);
      ctx.lineTo(x + bottomR, bottomY);
      ctx.ellipse(x, bottomY, bottomR, bottomR * fx.depth, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = gradient(x - bottomR, bottomY, x + bottomR, bottomY, colors);
      ctx.fill();
      // 빛이 닿는 어깨 아래로 그림자가 이어져 옆면이 둥글고 두껍게 보인다.
      ctx.fillStyle = gradient(x, topY, x, bottomY + bottomR * fx.depth, ['#ffffff26', '#ffffff00', '#20170f66']);
      ctx.fill();
      grain('nonzero');
    }
    function softShadow(x, y, radius, depth, color) {
      var shade = ctx.createRadialGradient(0, 0, radius * 0.23, 0, 0, radius);
      shade.addColorStop(0, color);
      shade.addColorStop(1, '#00000000');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, depth);
      ellipse(0, 0, radius, radius, shade);
      ctx.restore();
    }
    function stand(i, baseSize) {
      var x = column(i), y = fx.baseY, r = fx.firstRadius + fx.radiusStep * 5 + 7;
      softShadow(x + 21, y + 15, r + 20, fx.depth * 1.05, '#100904c7');
      side(x, y + 5, y + 12, r - 1, r, palette.stone);
      side(x, y, y + 7, r - 4, r - 1, palette.stone);
      ellipse(x, y, r - 4, (r - 4) * fx.depth, gradient(x - 44, y - 24, x + 33, y + 24, palette.face));
      grain('nonzero');
      ctx.save();
      ctx.clip();
      if (baseSize) softShadow(x + 14, y + 7, fx.firstRadius + baseSize * fx.radiusStep + 18, fx.depth, '#1d130dac');
      else {
        // 기둥이 받침 위로 드리우는 그림자는 빛 반대편으로 길어진다.
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(0.15);
        softShadow(37, 0, 42, 0.14, '#28180eb0');
        ctx.restore();
      }
      ctx.restore();
      lineArc(x, y, r - 4, (r - 4) * fx.depth, 0, Math.PI * 2, palette.shade, 1);
      lineArc(x, y + 1, r - 3, (r - 3) * fx.depth, Math.PI * 0.47, Math.PI, palette.rim, 1.7);
      lineArc(x, y, r - 8, (r - 8) * fx.depth, 0, Math.PI * 2, i === 2 ? palette.light : palette.rim, i === 2 ? 1.8 : 0.8);
      if (i === 2) lineArc(x, y, r - 14, (r - 14) * fx.depth, 0, Math.PI * 2, palette.light, 0.9);
    }
    function pin(x, endY) {
      var r = fx.pinRadius, y = fx.tipY;
      if (endY < y) return;
      var foot = Math.max(endY, y + 17);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - r - 1, y - 1, 2 * r + 2, endY - y + 2);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(x - r, foot);
      ctx.lineTo(x - r, y + 17);
      ctx.quadraticCurveTo(x - r + 1, y + 5, x, y);
      ctx.quadraticCurveTo(x + r - 1, y + 5, x + r, y + 17);
      ctx.lineTo(x + r, foot);
      ctx.quadraticCurveTo(x, foot + 3, x - r, foot);
      ctx.closePath();
      ctx.fillStyle = gradient(x - r, y, x + r, y, palette.pin);
      ctx.fill();
      ctx.strokeStyle = palette.shade;
      ctx.lineWidth = 0.7;
      ctx.stroke();
      // 톱니 없이 매끈한 기둥에도 빛줄기와 어두운 접촉면을 남긴다.
      ctx.clip();
      ctx.fillStyle = gradient(x, y, x, endY + 1, ['#ffffff34', '#ffffff00', '#170f0a72']);
      ctx.fillRect(x - r, y, 2 * r, endY - y + 2);
      ctx.restore();
    }
    function boreWall(x, y, radius, depth) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, y, radius, depth, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.moveTo(x + radius - 2, y + 1.3);
      ctx.ellipse(x, y + 1.3, radius - 2, depth - 1.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = gradient(x - radius, y - depth, x + radius * 0.5, y + depth, [palette.shade, palette.bore, palette.rim]);
      ctx.fill('evenodd');
      ctx.restore();
    }
    function ring(x, y, size, active) {
      var top = y - fx.diskHeight, r = fx.firstRadius + (size - 1) * fx.radiusStep;
      var bottomR = r + fx.radiusStep, depth = r * fx.depth, bore = fx.boreRadius, holeDepth = bore * fx.depth + 1.3;
      side(x, top, y, r, bottomR, palette.stone);
      // 안쪽 벽을 남기고 가운데를 비운다. 위로 들어 올리면 구멍 너머로 배경이 보인다.
      ctx.beginPath();
      ctx.ellipse(x, top, r, depth, 0, 0, Math.PI * 2);
      ctx.moveTo(x + bore, top);
      ctx.ellipse(x, top, bore, holeDepth, 0, 0, Math.PI * 2);
      ctx.fillStyle = gradient(x - r * 0.6, top - depth, x + r * 0.4, top + depth, palette.face);
      ctx.fill('evenodd');
      grain('evenodd');
      boreWall(x, top, bore, holeDepth);
      lineArc(x, top, bore + 1.6, holeDepth + 0.9, 0, Math.PI, palette.rim, 1.2);
      lineArc(x, top, r, depth, 0, Math.PI * 2, palette.shade, 0.9);
      lineArc(x, top, r - 0.7, depth - 0.4, Math.PI * 0.75, Math.PI * 1.85, active ? palette.light : palette.rim, active ? 1.9 : 1.25);
      lineArc(x, y - 0.5, bottomR, bottomR * fx.depth, 0, Math.PI, palette.shade, 1.8);
      lineArc(x, y - 2.1, bottomR - 0.8, bottomR * fx.depth, Math.PI * 0.39, Math.PI * 0.99, palette.rim, 0.85);
      var labelY = (top + depth + y + bottomR * fx.depth) / 2;
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = palette.shade;
      ctx.fillText(size, x, labelY + 1);
      ctx.fillStyle = palette.number;
      ctx.fillText(size, x, labelY);
    }
    function socket(x, y, t) {
      ctx.save();
      ctx.globalAlpha = t;
      ellipse(x, y, fx.boreRadius + 3, 5, palette.bore);
      lineArc(x, y, fx.boreRadius + 3, 5, 0, Math.PI * 2, palette.light, 1.2);
      ctx.restore();
    }
    function paint(now) {
      ctx.clearRect(0, 0, fx.width, fx.height);
      piles.forEach(function (stack, i) {
        var x = column(i), y = fx.baseY;
        var lifted = held && held.peg === i;
        var arriving = flight && flight.peg === i && !flight.seated;
        var count = stack.length - (lifted || arriving ? 1 : 0);
        stand(i, count ? stack[0] : 0);
        for (var j = 0; j < count; j++) ring(x, y - j * fx.diskHeight, stack[j], false);
        y -= count * fx.diskHeight;
        if (!count) socket(x, y, 0.72);
        pin(x, y);
      });
      if (flight && !flight.seated) {
        ring(flight.x, flight.y, flight.size, true);
        // 끼우는 동안 원반 윗면의 구멍까지만 기둥을 다시 덮어 그린다.
        if (piles.some(function (_, i) { return Math.abs(column(i) - flight.x) < 0.5; })) {
          pin(flight.x, flight.y - fx.diskHeight);
        }
      } else if (flight) {
        var alpha = Math.max(0, 1 - (now - flight.seatedAt) / fx.seatFlashMs);
        socket(flight.x, flight.y - fx.diskHeight, alpha);
        pin(flight.x, flight.y - fx.diskHeight);
      }
    }
    function seatSound() {
      if (G.Audio) G.Audio.sfx('thud', null, fx.seatVolume);
    }
    function play(size, start, path, peg, accepted) {
      flight = { size: size, x: start.x, y: start.y, peg: peg, seated: false };
      if (!motionOK.matches) {
        if (peg == null) { flight.x = path[0].x; flight.y = path[0].y; }
        else flight = null;
        if (accepted) seatSound();
        paint(0);
        return;
      }
      var begin = performance.now();
      function tick(now) {
        if (!canvas.isConnected) return;
        var elapsed = Math.max(0, now - begin), from = start, end;
        for (var i = 0; i < path.length; i++) {
          end = path[i];
          if (elapsed < end.ms) break;
          elapsed -= end.ms;
          from = end;
        }
        if (i < path.length) {
          var t = elapsed / end.ms;
          t = t * t * (3 - 2 * t);
          flight.x = from.x + (end.x - from.x) * t;
          flight.y = from.y + (end.y - from.y) * t;
        } else {
          flight.x = end.x;
          flight.y = end.y;
          if (peg != null && !flight.seated) {
            flight.seated = true;
            flight.seatedAt = now - elapsed;
            if (accepted) seatSound();
          }
          if (peg != null && elapsed >= fx.seatFlashMs) flight = null;
        }
        var running = i < path.length || peg != null && !!flight;
        canvas.dataset.motion = running ? 'moving' : '';
        paint(now);
        if (running) frame = requestAnimationFrame(tick);
      }
      canvas.dataset.motion = 'moving';
      paint(begin);
      frame = requestAnimationFrame(tick);
    }
    return function update(stacks, selected, placed) {
      cancelAnimationFrame(frame);
      canvas.dataset.motion = '';
      var previous = held, last = flight;
      piles = stacks.map(function (stack) { return stack.slice(); });
      held = selected == null ? null : { peg: selected, size: piles[selected][piles[selected].length - 1] };
      flight = null;
      if (held) {
        var x = column(held.peg), y = fx.baseY - (piles[held.peg].length - 1) * fx.diskHeight;
        play(held.size, { x: x, y: y }, [{ x: x, y: fx.carryY, ms: fx.liftMs }], null);
      } else if (previous) {
        var to = placed == null ? previous.peg : placed, targetX = column(to);
        var path = [];
        if (to !== previous.peg) {
          if (last.y > fx.carryY) path.push({ x: last.x, y: fx.carryY, ms: fx.liftMs * (last.y - fx.carryY) / (fx.baseY - fx.carryY) });
          path.push({ x: targetX, y: fx.carryY, ms: fx.slideMs });
        }
        path.push({ x: targetX, y: fx.baseY - (piles[to].length - 1) * fx.diskHeight, ms: fx.seatMs });
        play(previous.size, last, path, to, placed != null);
      } else paint(0);
    };
  };
})(window.G = window.G || {});
