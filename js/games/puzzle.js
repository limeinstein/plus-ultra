/* 유적의 장치 (퍼즐) — 잠긴 보물·유적을 열 때 푸는 미니게임.
   · 아홉 가지: 돌 원반(하노이의 탑) · 천칭 · 성배의 물 나누기 · 돌 입방체 · 스핑크스의 수수께끼(2차방정식) · 추격 · 줄다리 · 암호 석판 · 세 알 꿰기
     성배·입방체·스핑크스는 puzzle2.js, 추격·줄다리·암호 석판·세 알 꿰기는 puzzle3.js에 있다 (G.Games.pz[종류](d, 난이도)).
   · 미궁(maze.js)은 쉬는 중이다 (2026-12-17 사용자 요청). 미궁이 걸리던 유적은 PUZZLE_SWAP의 새 장치가 대신한다 — 나눔 순서는 그대로 두어 다른 유적의 장치는 바뀌지 않는다.
     되살리려면 index.html에 maze.js를 다시 넣고 MAZE_OFF를 false로.
   · 난이도(★1~3)는 발견물의 어려움(pw)에서 정한다: pw 1~2 → ★1, 3 → ★2, 4~5 → ★3.
   · 어느 발견물이 어떤 장치로 잠겨 있는지는 게임을 시작할 때마다 같다(발견물 id로 정함).
     한 지역(G.REGIONS)에 같은 장치가 몰리지 않도록, 지역마다 가장 적게 쓰인 장치부터 차례로 나눠 준다.
     이름난 곳은 어울리는 장치를 먼저 받는다 (기자 → 스핑크스, 크노소스 → 미궁, 성배 → 성배, 바벨탑 → 돌 원반 …).
   조정값: G.Games.PUZZLE_LOCK — 유적이 잠겨 있을 비율 · PUZZLE_LOCK_TREASURE — 보물 · PUZZLE_REST — 장치를 만난 뒤 쉬는 날수 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI;
  var GM = G.Games = G.Games || {};
  GM.pz = GM.pz || {};

  GM.PUZZLE_TYPES = ['hanoi', 'balance', 'grail', 'maze', 'cube', 'sphinx'];
  GM.PUZZLE_NAME = { hanoi: '돌 원반', balance: '천칭', grail: '성배의 물', maze: '미궁', cube: '돌 입방체', sphinx: '스핑크스의 수수께끼',
    chase: '추격', bridge: '끊어지는 줄다리', cipher: '암호 석판', beads: '세 알 꿰기' };
  GM.MAZE_OFF = true;              // 미궁을 뺀다 — 미궁 자리는 아래 새 장치가 맡는다
  GM.PUZZLE_NEW = ['chase', 'bridge', 'cipher', 'beads'];
  // 미궁이 걸리던 유적마다 어울리는 새 장치 (표에 없는 곳은 그 지역에서 가장 적게 쓰인 것)
  GM.PUZZLE_SWAP = { knossos: 'bridge', minotaur: 'chase', ds_689: 'cipher', nagyszentmiklos: 'beads', ds_774: 'cipher', meroe: 'chase', ds_429: 'beads', luxor: 'cipher',
    kohinoor: 'beads', ds_471: 'bridge', xiaohetomb: 'chase', sydneyopera: 'bridge', daisenkofun: 'beads', lanseaux: 'bridge', uxmal: 'cipher' };
  GM.PUZZLE_LOCK = 0.15;           // 유적이 장치로 잠겨 있을 비율 (예전 0.5)
  GM.PUZZLE_LOCK_TREASURE = 0.25;  // 보물이 잠겨 있을 비율 (예전에는 늘)
  GM.PUZZLE_REST = 30;             // 장치를 하나 만난 뒤 이 날수 안에 닿은 잠긴 곳은 장치가 부서져 있어 그냥 들어간다 (이름난 곳 PUZZLE_FIX는 빼고)
  // 이름난 곳에 어울리는 장치 (지역 나눔보다 먼저)
  GM.PUZZLE_FIX = { giza: 'sphinx', pyramid: 'sphinx', kings: 'sphinx', knossos: 'maze', minotaur: 'maze', grail: 'grail', babel: 'hanoi', ur: 'hanoi', persepolis: 'balance', qinshi: 'cube', petra: 'grail' };
  // 지역의 결에 따라 조금 더 자주 (같은 수일 때 먼저 고른다)
  var THEME = { 4: ['sphinx', 'grail'], 2: ['maze', 'sphinx'], 1: ['grail', 'maze'], 0: ['grail', 'balance'], 6: ['cube', 'hanoi'], 9: ['cube', 'balance'], 10: ['maze', 'cube'], 5: ['balance', 'hanoi'], 8: ['hanoi', 'cube'], 3: ['balance', 'maze'], 7: ['hanoi', 'grail'] };

  /** 뭍으로 찾아가는 유적·보물과 별도로 장치를 지정한 발견물 */
  // 화석 발굴터(d.fossil)는 문·제단이 있는 유적이 아니므로 장치로 잠그지 않는다 (2026-12-13)
  function eligible(d) { return d && d.how === 'land' && !d.fossil && (GM.PUZZLE_FIX[d.id] || d.cat === 'treasure' || d.cat === 'ruin'); }
  function locked(d) {
    if (!eligible(d)) return false;
    if (GM.PUZZLE_FIX[d.id]) return true;
    return (Math.abs(U.strHash('lock:' + d.id)) % 1000) / 1000 < (d.cat === 'treasure' ? GM.PUZZLE_LOCK_TREASURE : GM.PUZZLE_LOCK);
  }
  var MAP = null;
  /** 발견물 id → 장치 종류. 지역마다 고르게 나눈다 */
  GM.puzzleMap = function () {
    if (MAP) return MAP;
    MAP = {};
    var byReg = {};
    (G.DISCOVERIES || []).forEach(function (d) { if (locked(d)) (byReg[d.reg] = byReg[d.reg] || []).push(d); });
    Object.keys(byReg).forEach(function (rg) {
      var list = byReg[rg].slice().sort(function (a, b) { return (U.strHash('pz:' + a.id) - U.strHash('pz:' + b.id)) || (a.id < b.id ? -1 : 1); });
      var cnt = {}; GM.PUZZLE_TYPES.forEach(function (t) { cnt[t] = 0; });
      list.forEach(function (d) { var f = GM.PUZZLE_FIX[d.id]; if (f) { MAP[d.id] = f; cnt[f]++; } });
      var prev = null;
      list.forEach(function (d) {
        if (MAP[d.id]) return;
        var theme = THEME[rg] || [];
        var best = null, bk = 1e9;
        GM.PUZZLE_TYPES.forEach(function (t) {
          // 적게 쓰인 것 → 바로 앞과 다른 것 → 지역 결 → 발견물마다 다른 순서
          var k = cnt[t] * 100 + (t === prev ? 50 : 0) + (theme.indexOf(t) >= 0 ? 0 : 20) + (Math.abs(U.strHash(d.id + ':' + t)) % 10);
          if (k < bk) { bk = k; best = t; }
        });
        MAP[d.id] = best; cnt[best]++; prev = best;
      });
      if (!GM.MAZE_OFF) return;
      // 미궁 자리 → 새 장치
      var fresh = {}; GM.PUZZLE_NEW.forEach(function (t) { fresh[t] = 0; });
      list.forEach(function (d) { if (MAP[d.id] === 'maze' && GM.PUZZLE_SWAP[d.id]) { MAP[d.id] = GM.PUZZLE_SWAP[d.id]; fresh[MAP[d.id]]++; } });
      list.forEach(function (d) {
        if (MAP[d.id] !== 'maze') return;
        var pick = GM.PUZZLE_NEW.slice().sort(function (a, b) { return fresh[a] - fresh[b] || (U.strHash(d.id + ':' + a) % 10) - (U.strHash(d.id + ':' + b) % 10); })[0];
        MAP[d.id] = pick; fresh[pick]++;
      });
    });
    return MAP;
  };
  /** 이 발견물을 여는 장치 (잠겨 있지 않으면 null) */
  /** 지금 닿았을 때: 장치 종류 · 'rest'(얼마 전에 장치를 만나 이곳 장치는 부서져 있다) · null(잠기지 않음) */
  GM.puzzleDue = function (d) {
    var k = GM.puzzleKind(d); if (!k) return null;
    var s = G.Game && G.Game.state;
    if (GM.MAZE_OFF && GM.mazeDone(d.id)) return null;   // 옛 일지: 미궁을 이미 돌파한 곳은 열려 있다
    // 미궁 자리(와 그 자리를 이은 새 장치)는 쉬는 날을 따지지 않는다
    if (k !== 'maze' && GM.PUZZLE_NEW.indexOf(k) < 0 && s && s.pzDay != null && !GM.PUZZLE_FIX[d.id] && s.day - s.pzDay < GM.PUZZLE_REST) return 'rest';
    return k;
  };
  // 옛 일지에 남은 미궁 기록 (flags.ruinMazes) — 미궁을 쉬는 동안에도 돌파한 곳과 미노타우로스와의 결판은 그대로 인정한다
  function mazeLog(id) { var s = G.Game && G.Game.state, logs = s && s.flags && s.flags.ruinMazes; return (logs && logs['$' + id]) || null; }
  GM.mazeDone = function (id) { var run = mazeLog(id); return !!(run && run.complete); };
  if (!GM.mazeMonsterResult) GM.mazeMonsterResult = function (id) { var run = mazeLog(id); return run && run.monsterResult; };
  GM.puzzleRestLine = function () { return '제독, 안쪽 문에 장치가 있었던 자국이 있지만 세월에 부서져 있습니다. 그대로 들어갈 수 있겠습니다.'; };
  GM.PUZZLE_NONE = { qufu: 1 };   // 장치 없이 들어간다 (「바닷길 노래」의 첫 목표 — QA 2026-12-10)
  GM.puzzleKind = function (d) { return (d && !GM.PUZZLE_NONE[d.id] && GM.puzzleMap()[d.id]) || null; };
  /** 난이도 ★1~3 */
  GM.puzzleLevel = function (d) { var p = (d && d.pw) || 1; return p <= 2 ? 1 : p === 3 ? 2 : 3; };
  GM.stars = function (lv) { return '<span class="pz-stars" title="난이도">' + '★★★'.slice(0, lv) + '<span>' + '☆☆☆'.slice(0, 3 - lv) + '</span></span>'; };
  /** 측량사가 알리는 말 */
  GM.puzzleLine = function (d) {
    var k = GM.puzzleKind(d);
    if (GM.PUZZLE_NEW.indexOf(k) >= 0 && GM.pz3) return GM.pz3.lead(k, d);   // 새 장치는 유적마다 어울리는 말 (js/games/puzzle3.js)
    var L = {
      hanoi: '제독, 안쪽 문 앞에 돌 원반을 끼운 기둥 셋이 서 있습니다. 원반을 옮겨야 문이 열리는 장치 같군요.',
      balance: '제독, 제단 위에 천칭과 보석들이 놓여 있습니다. 진짜 보석을 가려내야 문이 열리는 모양입니다.',
      grail: '제독, 샘물 곁에 성배와 잔들이 놓여 있습니다. 물을 정확히 나누어 담아야 문이 열린다고 새겨져 있습니다.',
      maze: '제독, 입구 너머에 미궁이 있습니다. 일반 칸을 모두 지나야 탈출구가 열린다고 새겨져 있습니다.',
      cube: '제독, 바닥에 바둑판처럼 금이 그어져 있고, 한 면에 금빛 문장이 새겨진 돌 입방체가 놓여 있습니다.',
      sphinx: '제독, 문 앞에 사람 얼굴을 한 사자 석상이 버티고 있습니다. 석상의 입에서 목소리가 울려 나옵니다...'
    };
    return L[k] || '제독, 이 유적 안쪽에 무언가 있습니다. 하지만 장치로 굳게 잠겨 있군요...';
  };

  /** 장치를 푼다: true = 열렸다 */
  GM.puzzle = function (d, kind, lv) {
    var k = kind || GM.puzzleKind(d) || (U.strHash(d.id) % 2 === 0 ? 'hanoi' : 'balance');
    var v = lv || GM.puzzleLevel(d);
    var fn = GM.pz[k] || GM.pz.hanoi;
    if (G.Game && G.Game.state && !lv) G.Game.state.pzDay = G.Game.state.day;   // 쉬는 날(PUZZLE_REST)을 센다
    if (G.State && G.Game && G.Game.state) G.State.log('「' + d.name + '」의 장치: ' + (GM.PUZZLE_NEW.indexOf(k) >= 0 && GM.pz3 ? GM.pz3.name(k, d) : GM.PUZZLE_NAME[k]) + ' (난이도 ' + v + ')');
    // 헬: 풀지 못하면 죽는다 — 「포기한다」(GM.pzGaveUp)는 무사 (js/systems/hell.js)
    GM.pzGaveUp = false;
    var hellOn = G.Hell && G.Hell.deadly('puzzle');
    if (hellOn) UI.toast('헬 — 장치를 풀지 못하면 목숨을 잃는다. 「포기한다」로 물러나면 무사하다.', 'skull', 6000);
    var pr = fn(d, v);
    return hellOn ? Promise.resolve(pr).then(function (ok) { if (!ok && !GM.pzGaveUp) G.Hell.lost('puzzle'); return ok; }) : pr;
  };
  function title(name, lv) { return '유적의 장치 — ' + name + ' ' + GM.stars(lv); }
  GM.pzTitle = title;

  // ---------------------------------------------------------------- 돌 원반 (하노이의 탑): ★1 원반 3개 · ★2 4개 · ★3 5개
  GM.pz.hanoi = function hanoi(d, lv) {
    var N = lv === 1 ? 3 : lv === 2 ? 4 : 5, best = Math.pow(2, N) - 1, limit = best + (lv === 1 ? 4 : lv === 2 ? 6 : 6), moves = 0, sel = null;
    var pegs = [[], [], []]; for (var n = N; n >= 1; n--) pegs[0].push(n);
    return new Promise(function (resolve) {
      // d.pzTitle · d.pzText: 유적이 아닌 곳의 장치(눈의 여왕의 얼음 원반 — js/systems/snowqueen.js)는 제 이름과 글을 쓴다
      var win = UI.window({ title: d && d.pzTitle ? d.pzTitle + ' ' + GM.stars(lv) : title('돌 원반', lv), icon: 'gear', width: 820, closable: false, html:
        '<div style="font-size:18px;line-height:1.6;margin-bottom:10px">' + (d && d.pzText ? d.pzText : '석판에 새겨진 글: 「큰 돌은 작은 돌 위에 놓일 수 없다. 모든 돌을 오른쪽 기둥으로 옮겨라.」') + '<br><span class="muted">기둥을 눌러 맨 위의 원반을 집고, 다른 기둥을 눌러 내려놓으십시오. 숫자 1·2·3 키로도 됩니다. (' + limit + '수 이내)</span></div>' +
        '<div class="hanoi hanoi-threaded' + (d && d.id === 'snowqueen' ? ' ice' : '') + '"><canvas aria-hidden="true"></canvas><div class="hanoi-pegs">' + pegs.map(function (_, i) {
          return '<button type="button" class="peg" data-i="' + i + '" data-label="' + (i + 1) + (i === 2 ? ' · 도착' : '') + '"></button>';
        }).join('') + '</div></div><div class="hstat center" aria-live="polite" style="font-size:18px;margin-top:8px"></div>',
        buttons: [{ label: '포기한다', value: 'give', cls: 'ghost', onClick: function () { GM.pzGaveUp = true; resolve(false); } }],
        onKey: function (e) { var i = { 1: 0, 2: 1, 3: 2 }[e.key]; if (i != null) { click(i); return true; } return false; } });
      var box = win.content.querySelector('.hanoi'), stat = win.content.querySelector('.hstat'), done = false;
      win.el.classList.add('hanoi-win');
      G.MinigameArt.mount(win.content, 'hanoi');
      var paint = G.MinigameArt.hanoi(box.querySelector('canvas'), box.classList.contains('ice'));
      var buttons = U.$$('.peg', box);
      buttons.forEach(function (button, i) {
        button.onclick = function () { click(i); };
        button.onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); click(i); } };
      });
      function draw(placed) {
        buttons.forEach(function (button, i) {
          var stack = pegs[i];
          button.classList.toggle('sel', sel === i);
          button.dataset.stack = stack.join(',');
          button.setAttribute('aria-pressed', sel === i);
          button.setAttribute('aria-label', button.dataset.label + ' · ' + (stack.length ? '원반 ' + stack.join(', ') : '빈 기둥'));
        });
        stat.textContent = '움직인 수: ' + moves + ' / ' + limit + '   (가장 적게는 ' + best + '수)';
        paint(pegs, sel, placed);
      }
      function click(i) {
        if (done) return;
        var placed = null;
        if (sel == null) { if (pegs[i].length) sel = i; }
        else if (sel === i) sel = null;
        else {
          var a = pegs[sel], b = pegs[i];
          if (!b.length || b[b.length - 1] > a[a.length - 1]) { b.push(a.pop()); placed = i; moves++; }
          else {
            G.MinigameArt.animate(buttons[i], { boxShadow: ['inset 0 0 0 transparent', 'inset 0 0 22px #ff774f', 'inset 0 0 0 transparent'] },
              G.FX.minigames.hanoi.rejectMs);
            UI.toast('큰 돌은 작은 돌 위에 놓을 수 없다.', 'info', 1500);
          }
          sel = null;
        }
        draw(placed);
        if (pegs[2].length === N) { done = true; stat.innerHTML = '<span class="good-text">철컥! 장치가 풀렸다!</span>'; setTimeout(function () { win.close(true); resolve(true); }, 900); }
        else if (moves >= limit) { done = true; stat.innerHTML = '<span class="warn-text">돌이 굳어 더 이상 움직이지 않는다...</span>'; setTimeout(function () { win.close(false); resolve(false); }, 1200); }
      }
      draw();
    });
  };

  // ---------------------------------------------------------------- 천칭: ★1 보석 9개·3번 · ★2 9개·2번 · ★3 27개·3번
  GM.pz.balance = function balance(d, lv) {
    var NG = lv === 3 ? 27 : 9, tries = lv === 1 ? 3 : lv === 2 ? 2 : 3;
    var heavy = U.ri(0, NG - 1), left = [], right = [], phase = 'weigh', done = false, weighTimer = null;
    var numW = ['', '한', '두', '세'][tries], keyOrder = '1234567890qwerasdf';
    return new Promise(function (resolve) {
      var win = UI.window({ title: title('천칭', lv), icon: 'scales', width: 900, closable: false, html:
        '<div style="font-size:18px;line-height:1.6;margin-bottom:10px">제단 위의 보석 ' + NG + '개 가운데 하나만 조금 무겁다. 「천칭을 ' + numW + ' 번만 써서 진짜 보석을 가려내라. 틀리면 문은 닫힌다.」<br><span class="muted">보석을 접시나 보관대로 끌어 놓으세요. 클릭이나 단축키로는 왼쪽 → 오른쪽 → 보관대 순으로 옮깁니다. ' + (NG > keyOrder.length ? '⇧는 Shift입니다. ' : '') + '「단다」로 재고, 다 쟀으면 「고른다」로 답하십시오.</span></div>' +
        '<div class="balance-stage balance-loaded"><div class="pans">' + G.MinigameArt.sprite('scales', 'scale-picture scale-stand') +
        G.MinigameArt.sprite('scales', 'scale-picture scale-arm') + ['L', 'R'].map(function (side) {
          return '<div class="balance-suspension ' + side + '">' + G.MinigameArt.sprite('scales', 'scale-picture scale-chain') +
            '<div class="pan"></div>' + G.MinigameArt.sprite('scales', 'scale-picture scale-rim') + '<span class="pan-label"></span></div>';
        }).join('') + '</div></div><div class="gems gem-rack' + (NG > 9 ? ' many' : '') + '"></div><div class="bstat center" role="status"></div>',
        buttons: [{ id: 'weighButton', label: '단다', value: 'w', cls: 'navy', onClick: function () { weigh(); return false; } }, { label: '고른다', value: 'p', onClick: function () {
          if (!done && !drag) { phase = 'pick'; if (weighTimer != null) finishWeigh(); else draw(); }
          return false;
        } }, { label: '포기한다', value: 'g', cls: 'ghost', onClick: function () { done = true; clearTimeout(weighTimer); GM.pzGaveUp = true; resolve(false); } }],
        onKey: function (ev) {
          var target = ev.target;
          if (ev.isComposing || ev.ctrlKey || ev.altKey || ev.metaKey ||
              (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable))) return false;
          var key = G.Keys.code(ev).replace(/^(Digit|Numpad|Key)/, '').toLowerCase();
          if (key.length !== 1) return false;
          var i = keyOrder.indexOf(key);
          if (i < 0) return false;
          if (ev.shiftKey && /^[1-9]$/.test(key)) i += keyOrder.length;
          if (i >= NG) return false;
          if (!ev.repeat) gem(i);
          return true;
        } });
      var c = win.content, tilt = 0, msg = '천칭을 쓸 수 있는 횟수: ' + tries, warning = '', fx = G.FX.minigames.balance;
      var rack = c.querySelector('.gem-rack'), scale = c.querySelector('.pans'), stat = c.querySelector('.bstat');
      var trays = U.$$('.pan', scale), labels = U.$$('.pan-label', scale), stones = [], slots = [], flights = [];
      var drag = null, skipClick = null, swing = [], layout = [];
      var arm = scale.querySelector('.scale-arm'), chains = U.$$('.balance-suspension', scale);
      win.el.classList.add('balance-win');
      scale.style.setProperty('--balance-tilt-ms', fx.tiltMs + 'ms');
      G.MinigameArt.mount(c, 'balance');
      for (var j = 0; j < NG; j++) {
        var slot = U.el('span', 'gem-slot'), button = U.el('button', 'gem', String(j + 1));
        var shifted = j >= keyOrder.length, key = shifted ? String(j - keyOrder.length + 1) : keyOrder[j].toUpperCase();
        var badge = U.el('kbd', 'gem-key', (shifted ? '⇧' : '') + key);
        badge.setAttribute('aria-hidden', 'true');
        button.type = 'button';
        button.dataset.i = j;
        button.setAttribute('aria-keyshortcuts', (shifted ? 'Shift+' : '') + key);
        slot.dataset.number = j + 1;
        button.onpointerdown = startDrag;
        button.onpointermove = moveDrag;
        button.onpointerup = button.onpointercancel = button.onlostpointercapture = endDrag;
        button.onclick = function (ev) {
          if (skipClick !== this || !ev.detail) gem(+this.dataset.i);
          skipClick = null;
        };
        button.onkeydown = function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); this.click(); }
        };
        slot.append(button, badge);
        rack.appendChild(slot);
        stones.push(button);
        slots.push(slot);
      }
      function where(i) { return left.indexOf(i) >= 0 ? 'L' : right.indexOf(i) >= 0 ? 'R' : ''; }
      function startDrag(ev) {
        if (!ev.isPrimary || ev.button !== 0 || drag) return;
        skipClick = null;
        if (done || phase !== 'weigh' || weighTimer != null) return;
        drag = { id: ev.pointerId, stone: this, i: +this.dataset.i, x: ev.clientX, y: ev.clientY };
        this.setPointerCapture(ev.pointerId);
      }
      // 빈 접시에도 놓을 수 있게 그림 아랫부분과 개수 표지까지 받는다.
      function dropTarget(ev) {
        return [rack, trays[0], trays[1]].find(function (el, j) {
          var r = el.getBoundingClientRect(), bottom = j ? labels[j - 1].getBoundingClientRect().bottom : r.bottom;
          return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= bottom;
        });
      }
      function moveDrag(ev) {
        if (!drag || drag.id !== ev.pointerId) return;
        if (!drag.copy) {
          if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < fx.dragPx) return;
          if (flights[drag.i]) flights[drag.i].cancel();
          var copy = drag.copy = drag.stone.cloneNode(true);
          copy.removeAttribute('data-i');
          copy.setAttribute('aria-hidden', 'true');
          copy.tabIndex = -1;
          copy.classList.add('gem-drag');
          c.appendChild(copy);
          drag.stone.classList.add('gem-source');
        }
        var r = c.getBoundingClientRect(), zoom = r.width / c.offsetWidth;
        drag.copy.style.left = ((ev.clientX - r.left) / zoom + c.scrollLeft) + 'px';
        drag.copy.style.top = ((ev.clientY - r.top) / zoom + c.scrollTop) + 'px';
        if (drag.target) drag.target.classList.remove('gem-target');
        drag.target = dropTarget(ev);
        if (drag.target) drag.target.classList.add('gem-target');
      }
      function endDrag(ev) {
        if (!drag || drag.id !== ev.pointerId) return;
        var old = drag;
        drag = null;
        if (!old.copy) return;
        skipClick = old.stone; // 브라우저가 놓은 뒤 보내는 클릭으로 한 번 더 옮기지 않는다.
        var from = old.copy.getBoundingClientRect();
        old.copy.remove();
        old.stone.classList.remove('gem-source');
        if (old.target) old.target.classList.remove('gem-target');
        var target = ev.type === 'pointerup' && dropTarget(ev);
        var side = !target ? where(old.i) : target === rack ? '' : target === trays[0] ? 'L' : 'R';
        if (side === where(old.i)) fly(old.i, from, true);
        else place(old.i, side, from);
      }
      function fly(i, from, settle) {
        var stone = stones[i], to = stone.getBoundingClientRect();
        if (!from.width || !to.width) return;
        // 게임 창을 화면에 맞춰 줄이므로 실제 이동 거리를 보석 자체의 좌표로 돌린다.
        var zoom = to.width / stone.offsetWidth;
        var dx = (from.left + from.width / 2 - to.left - to.width / 2) / zoom;
        var dy = (from.top + from.height / 2 - to.top - to.height / 2) / zoom;
        var frames = [{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + from.width / to.width + ')',
          easing: settle ? 'ease-in-out' : 'ease-out' }];
        if (!settle) frames.push({ transform: 'translate(' + dx * 0.32 + 'px,' + (Math.min(dy, 0) - fx.lift) + 'px) scale(1.1)',
          offset: 0.43, easing: 'ease-in' });
        if (where(i)) frames.push({ transform: 'none', offset: fx.contact, easing: 'ease-out' },
          { transform: 'translateY(-' + fx.bounce + 'px)', offset: 0.85, easing: 'ease-in' });
        frames.push({ transform: 'none' });
        flights[i] = G.MinigameArt.animate(stone, frames, settle ? fx.settleMs : fx.moveMs);
      }
      // 보석이 닿을 때의 반동만 나타낸다. 실제 무게를 재는 기울기와 별개다.
      function rock(side, ms) {
        swing.forEach(function (a) { if (a) a.cancel(); });
        swing = [];
        if (!side) return;
        var angle = (side === 'L' ? -1 : 1) * fx.swingDeg, drop = angle * fx.trayShift / fx.tiltDeg;
        var beats = [0, 1, -.36, .12, 0];
        swing.push(G.MinigameArt.animate(arm, { rotate: beats.map(function (v) { return angle * v + 'deg'; }) }, fx.swingMs, ms));
        chains.forEach(function (chain, j) {
          swing.push(G.MinigameArt.animate(chain, { translate: beats.map(function (v) {
            return '0 ' + (j ? drop : -drop) * v + '%';
          }) }, fx.swingMs, ms));
        });
      }
      // 접시 바닥에서 시작해 아래층의 보석 사이에 다음 층을 얹는다. 두 접시 모두 무게와 무관하게 개수로만 쌓는다.
      function stack(pile, positions) {
        var cols = fx.baseCols;
        while (cols < fx.maxCols && pile.length > cols * (cols + 1) / 2) cols++;
        var size = fx.bowlWidth / (1 + (cols - 1) * fx.spacing);
        var width = cols, row = 0, n = 0;
        while (n < pile.length) {
          var count = Math.min(width, pile.length - n);
          for (var j = 0; j < count; j++) {
            var x = 0.5 + size * ((j - (count - 1) / 2) * fx.spacing - 0.5);
            positions[pile[n++]] = { x: x, y: row * fx.rise * size, size: size };
          }
          if (pile.length - n <= width * (width - 1) / 2) width--;
          row++;
        }
      }
      function draw(dropped) {
        var moved = [], focused = document.activeElement, restoreFocus = false, positions = [];
        stack(left, positions);
        stack(right, positions);
        stones.forEach(function (stone, i) {
          var side = where(i), parent = side === 'L' ? trays[0] : side === 'R' ? trays[1] : slots[i];
          var pos = positions[i], old = layout[i], same = stone.parentNode === parent;
          stone.setAttribute('aria-label', '보석 ' + (i + 1) + (side === 'L' ? ' · 왼쪽 접시' : side === 'R' ? ' · 오른쪽 접시' : ''));
          if (same && (!pos || (old && old.x === pos.x && old.y === pos.y && old.size === pos.size))) return;
          var released = dropped && i === dropped.i;
          moved.push({ i: i, parent: parent, same: same, settle: same || released,
            from: released ? dropped.from : stone.getBoundingClientRect() });
        });
        layout = positions;
        moved.forEach(function (move) {
          var stone = stones[move.i], pos = positions[move.i];
          if (flights[move.i]) flights[move.i].cancel();
          if (pos) {
            stone.style.setProperty('--stone-x', pos.x * 100 + '%');
            stone.style.setProperty('--stone-y', pos.y * 100 + '%');
            stone.style.setProperty('--stone-size', pos.size * 100 + '%');
          }
          if (!move.same) {
            restoreFocus = restoreFocus || stone === focused;
            move.parent.appendChild(stone);
          }
        });
        [left, right].forEach(function (pile, i) {
          trays[i].style.setProperty('--stone-font', pile.length > 15 ? '11px' : pile.length > 6 ? '13px' : '15px');
          labels[i].textContent = (i === 0 ? '왼쪽 ' : '오른쪽 ') + pile.length + '개';
        });
        scale.style.setProperty('--balance-angle', tilt * fx.tiltDeg + 'deg');
        scale.style.setProperty('--balance-drop', tilt * fx.trayShift + '%');
        win.weighButton.disabled = weighTimer != null || phase === 'pick';
        stat.textContent = phase === 'pick' ? '무거운 보석을 고르십시오.' : warning || msg;
        moved.forEach(function (move) { fly(move.i, move.from, move.settle); });
        if (restoreFocus) focused.focus({ preventScroll: true });
      }
      function gem(i) {
        if (drag || done || weighTimer != null) return;
        if (phase === 'pick') {
          done = true;
          stones[heavy].classList.add('gem-true');
          if (i !== heavy) stones[i].classList.add('gem-wrong');
          G.MinigameArt.animate(stones[heavy], { filter: ['brightness(1)', 'brightness(1.9) drop-shadow(0 0 6px #ffdb63)',
            'brightness(1.15) drop-shadow(0 0 3px #ffdb63)'] }, fx.glintMs);
          if (i === heavy) { stat.innerHTML = '<span class="good-text">문이 열렸다!</span>'; setTimeout(function () { win.close(true); resolve(true); }, 900); }
          else { stat.innerHTML = '<span class="warn-text">바닥이 흔들리며 문이 닫혔다... (' + (heavy + 1) + '번이 진짜였다)</span>'; setTimeout(function () { win.close(false); resolve(false); }, 1500); }
          return;
        }
        var w = where(i);
        place(i, !w ? 'L' : w === 'L' ? 'R' : '');
      }
      function place(i, side, from) {
        var w = where(i);
        if (done || phase !== 'weigh' || weighTimer != null || w === side) return;
        if (w === 'L') left.splice(left.indexOf(i), 1);
        if (w === 'R') right.splice(right.indexOf(i), 1);
        if (side === 'L') left.push(i);
        if (side === 'R') right.push(i);
        warning = '';
        draw(from && { i: i, from: from });
        rock(side, fx.contact * (from ? fx.settleMs : fx.moveMs));
      }
      function finishWeigh() {
        clearTimeout(weighTimer);
        weighTimer = null;
        left = []; right = []; tilt = 0;
        draw();
      }
      function weigh() {
        if (drag || phase === 'pick' || done || weighTimer != null) return;
        if (tries <= 0) { warning = '더 이상 천칭을 쓸 수 없다. 「고른다」를 누르십시오.'; draw(); return; }
        if (!left.length || left.length !== right.length) { warning = '양쪽 접시에 같은 개수를 올려야 한다.'; draw(); return; }
        warning = '';
        rock();
        tries--;
        var l = left.indexOf(heavy) >= 0, r = right.indexOf(heavy) >= 0;
        tilt = l ? -1 : r ? 1 : 0;
        msg = (l ? '왼쪽이 무겁다!' : r ? '오른쪽이 무겁다!' : '천칭이 평형을 이루었다.') + ' (남은 횟수 ' + tries + ')';
        if (G.Audio) G.Audio.sfx('click');
        weighTimer = setTimeout(finishWeigh, fx.resultMs);
        draw();
      }
      draw();
    });
  };
})(window.G = window.G || {});
