/* 게임 패드(js/core/gamepad.js)를 가짜 패드로 검사한다 — node tests/gamepad_smoke.cjs
   · 창: 십자키로 고르기·누르고 있으면 되풀이, A 확정, B 닫기, 고르기 칸(select) 값 넘기기
   · 건물 메뉴: 방향으로 고르고 A로 실행, B로 창 닫기·건물 나가기
   · 수첩: 메뉴 단추로 열고 RB/LB로 탭 넘기기, 다시 메뉴 단추로 닫기
   · 커서: 오른쪽 스틱으로 옮겨 마우스 올리기, RT로 누르기, setPointerCapture 끌기, LT+스틱 굴리기(휠 칸·직접 받는 화면)
   · 바다: RB/LB 배속, 십자키 조타와 떼기, X 멈춤, 창을 떠나면 누르던 키를 뗌
   BROWSER_EXE로 브라우저, PLAYWRIGHT_CORE로 모듈 위치를 지정할 수 있다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let pw; try { pw = require(process.env.PLAYWRIGHT_CORE || 'playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }
const ROOT = path.resolve(__dirname, '..');

(async () => {
  const browser = await pw.chromium.launch(Object.assign(process.env.BROWSER_EXE ? { executablePath: process.env.BROWSER_EXE } : { channel: 'chrome' }, {
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }));
  const errors = [];
  let page;
  try {
    page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = window.requestAnimationFrame.bind(window);
      // 게임 반복은 느리게, 패드 반복은 끄고 시험이 직접 읽힌다(G.Pad.poll)
      window.requestAnimationFrame = cb => cb.name === 'padFrame' ? 0 : cb.name === 'loop' ? setTimeout(() => raf(cb), 100) : raf(cb);
      const NAMES = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
      window.__pad = { id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] });
      window.__t = 10;
      window.padStep = (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) { window.__t += dt; G.Pad.poll(dt, window.__t); } };
      window.padBtn = (name, on) => { const b = window.__pad.buttons[NAMES[name]]; b.pressed = !!on; b.value = on ? 1 : 0; };
      window.padTap = name => { window.padBtn(name, true); window.padStep(1); window.padBtn(name, false); window.padStep(1); };
      window.padAxes = a => { window.__pad.axes = a.slice(); };
    });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Pad && G.FX.gamepad);

    // 0. 연결 알림
    await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
    await page.waitForFunction(() => /패드를 찾았습니다/.test(document.querySelector('.toasts').textContent));
    console.log('확인: 패드 연결 알림');

    // 0-1. 제목: 십자키로 메뉴 단추를 고르고 A로 「새 항해」 → 인물 만들기에서 단추 옮기기·누르기
    await page.waitForFunction(() => !G.Loader.shown() && document.querySelector('.title-menu .btn'));
    const title = await page.evaluate(async () => {
      const mark = () => { const f = document.querySelector('.pad-nav.kbd-focus'); return f ? f.textContent.trim() : ''; };
      padTap('down'); const first = mark();
      const inMenu = !!document.querySelector('.title-menu .pad-nav.kbd-focus');
      const fresh = [...document.querySelectorAll('.title-menu .btn')].find(b => /New Voyage|새 항해/.test(b.textContent));
      let guard = 0; while (document.activeElement !== fresh && guard++ < 8) padTap('down');
      padTap('a');
      for (let i = 0; i < 100 && G.Game.sceneName !== 'create'; i++) await new Promise(r => setTimeout(r, 100));
      return { first, inMenu, scene: G.Game.sceneName };
    });
    assert.ok(title.first && title.inMenu, '제목 메뉴의 단추가 골라진다');
    assert.equal(title.scene, 'create', 'A로 새 항해를 누른다');
    await page.waitForFunction(() => document.querySelector('.create [data-g="job"]'));
    const create = await page.evaluate(async () => {
      const mark = () => document.querySelector('.pad-nav.kbd-focus');
      padTap('right'); const a = mark();
      padTap('right'); const b = mark();
      padTap('down'); const c = mark();
      const job = document.querySelector('.create [data-g="job"]:not(.on)'), v = job.dataset.v;
      G.Pad.focus(job); padTap('a');
      await new Promise(r => setTimeout(r, 50));
      const now = document.querySelector('.create [data-g="job"][data-v="' + v + '"]'), again = mark();
      return { moved: !!a && a !== b && b !== c, picked: now.classList.contains('on'), kept: !!again && again.dataset.v === v };
    });
    assert.ok(create.moved, '인물 만들기에서 십자키로 단추를 옮겨 다닌다');
    assert.ok(create.picked, 'A로 직업을 고른다');
    assert.ok(create.kept, '다시 그린 뒤에도 같은 단추에 표시가 남는다');
    console.log('확인: 제목 메뉴 고르기·새 항해, 인물 만들기 단추 이동·직업 고르기·표시 유지');

    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 2; });
      const s = G.Game.state = G.State.newGame({ name: '패드', nation: 'PT', job: 'adventurer', age: 22,
        birth: { m: 4, d: 12 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
      Object.assign(s.settings, { res: 0.35, music: 0, sound: 0, autosave: false }); s.flags.prologue = true;
      G.UI.say = async () => {};
      G.UI.fade = async fn => { await fn(); };
      G.Scenes.city.findInside = async () => {};
      G.Scenes.city.B.tavern.encounter = async () => {};
      G.Game.go('city', { cityId: 0, load: true });
    });
    async function ready(inside) {
      await page.waitForFunction(inside => G.Game.sceneName === 'city' && !G.Scenes.city.isBusy() && !G.UI.busy() &&
        !!G.Scenes.city.current() === inside && !!document.querySelector('.cmdmenu'), inside, { timeout: 60000 });
    }
    await ready(false);

    // 1. 선택 창: 고르기·되풀이·확정
    const choose = await page.evaluate(async () => {
      window.__chosen = 'waiting';
      G.UI.choose('패드 선택', [{ label: '하나', value: 1 }, { label: '둘', value: 2 }, { label: '셋', value: 3 }, { label: '넷', value: 4 }]).then(x => { window.__chosen = x; });
      await new Promise(r => setTimeout(r, 50));
      const focus = () => { const f = document.querySelector('.choices .kbd-focus'); return f ? f.textContent.trim() : ''; };
      padTap('down'); const first = focus();
      padTap('down'); const second = focus();
      let moves = 0; const count = () => { moves++; };
      document.addEventListener('menu-selection', count);
      padBtn('down', true); padStep(60); padBtn('down', false); padStep(1);   // 1초 누르고 있기
      document.removeEventListener('menu-selection', count);
      padTap('up'); const before = focus();
      padTap('a');
      await new Promise(r => setTimeout(r, 50));
      return { first, second, moves, before, chosen: window.__chosen };
    });
    assert.notEqual(choose.first, '', '방향으로 항목이 골라진다');
    assert.notEqual(choose.first, choose.second);
    assert.ok(choose.moves >= 5, '누르고 있으면 되풀이: ' + choose.moves);
    assert.equal(String(choose.chosen), { 하나: '1', 둘: '2', 셋: '3', 넷: '4' }[choose.before], 'A로 고른 항목이 확정된다');
    console.log('확인: 선택 창 고르기·되풀이 ' + choose.moves + '번·A 확정');

    // 2. 창 닫기(B)·읽기 창 쪽 넘기기(RB)·고르기 칸
    const win = await page.evaluate(async () => {
      const w = G.UI.window({ title: '패드 시험', html: '<div class="pad-read" style="height:240px;overflow:auto"><div style="height:3000px">긴 글</div></div><select class="pad-sel"><option>가</option><option disabled>나</option><option>다</option></select>', buttons: [{ label: '닫기' }, { label: '다른 단추' }] });
      await new Promise(r => setTimeout(r, 50));
      const read = w.content.querySelector('.pad-read');
      padTap('rb'); const paged = read.scrollTop;
      const sel = w.content.querySelector('.pad-sel'); let changed = 0;
      sel.addEventListener('change', () => changed++);
      sel.focus(); padTap('down');
      const picked = sel.value;
      padTap('b');
      return { paged, picked, changed, open: G.UI.busy() };
    });
    assert.ok(win.paged > 100, 'RB로 쪽이 넘어간다: ' + win.paged);
    assert.equal(win.picked, '다', '막힌 항목을 건너뛰고 다음 값으로');
    assert.equal(win.changed, 1);
    assert.equal(win.open, false, 'B로 창이 닫힌다');
    console.log('확인: RB 쪽 넘기기·고르기 칸·B 닫기');

    // 3. 건물 메뉴: 방향·A로 실행, B로 창 닫기와 건물 나가기
    await page.evaluate(() => G.Scenes.city.visit('inn')); await ready(true);
    const inn = await page.evaluate(async () => {
      const focus = () => { const f = document.querySelector('.cmdmenu .kbd-focus > span'); return f ? f.textContent : ''; };
      const start = focus(); padTap('down'); const moved = focus(); padTap('up');
      padTap('a');
      await new Promise(r => setTimeout(r, 300));
      const opened = G.UI.busy();
      padTap('b');
      await new Promise(r => setTimeout(r, 300));
      return { start, moved, opened, closed: !G.UI.busy() };
    });
    assert.notEqual(inn.moved, inn.start, '건물 메뉴에서 방향으로 고른다');
    assert.ok(inn.opened, 'A로 메뉴 항목이 실행된다');
    assert.ok(inn.closed, 'B로 창을 닫는다');
    await ready(true);
    await page.evaluate(() => padTap('b')); await ready(false);
    console.log('확인: 여관 메뉴 고르기·A 실행·B 닫기·B로 건물 나가기');

    // 4. 수첩: 메뉴 단추로 열기, RB/LB 탭 넘기기, 메뉴 단추로 닫기
    const book = await page.evaluate(async () => {
      padTap('start'); await new Promise(r => setTimeout(r, 300));
      const tab = () => { const w = document.querySelector('.win[data-tab]'); return w ? w.dataset.tab : ''; };
      const t0 = tab(); padTap('rb'); const t1 = tab(); padTap('lb'); const t2 = tab();
      padTap('start'); await new Promise(r => setTimeout(r, 300));
      return { t0, t1, t2, open: G.UI.busy() };
    });
    assert.ok(book.t0, '메뉴 단추로 수첩이 열린다');
    assert.notEqual(book.t1, book.t0, 'RB로 다음 탭');
    assert.equal(book.t2, book.t0, 'LB로 앞 탭');
    assert.equal(book.open, false, '메뉴 단추로 수첩을 닫는다');
    console.log('확인: 수첩 열기·탭 넘기기 ' + book.t0 + '→' + book.t1 + '·닫기');

    // 5. 커서: 마우스 올리기·누르기·끌기·굴리기
    const cursor = await page.evaluate(async () => {
      const log = [];
      const box = document.body.appendChild(Object.assign(document.createElement('button'), { textContent: '패드 단추' }));
      box.style.cssText = 'position:fixed;left:200px;top:200px;width:120px;height:60px;z-index:999999';
      ['pointerover', 'mouseenter', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'mouseleave'].forEach(t => box.addEventListener(t, () => log.push(t)));
      const c = G.Pad.cursor; c.x = 150; c.y = 230; c.placed = true;
      padAxes([0, 0, 1, 0]);                     // 오른쪽으로 밀어 단추 위로
      let steps = 0; while (document.elementFromPoint(c.x, c.y) !== box && steps < 60) { padStep(1); steps++; }
      padAxes([0, 0, 0, 0]); padStep(1);
      const shown = getComputedStyle(document.querySelector('.pad-cursor')).display;
      padBtn('rt', true); padStep(1); padBtn('rt', false); padStep(1);
      const focused = document.activeElement === box;
      box.remove();

      // 끌기: pointerdown에서 붙잡은 요소가 바깥으로 나가도 움직임을 받는다
      const drag = document.body.appendChild(document.createElement('div'));
      drag.style.cssText = 'position:fixed;left:400px;top:300px;width:80px;height:80px;z-index:999999;background:#b85';
      const dl = []; let capErr = null;
      drag.addEventListener('pointerdown', e => { try { drag.setPointerCapture(e.pointerId); } catch (err) { capErr = err.message; } dl.push('down:' + drag.hasPointerCapture(e.pointerId)); });
      drag.addEventListener('pointermove', e => { if (e.buttons) dl.push('move'); });
      drag.addEventListener('pointerup', () => dl.push('up'));
      drag.addEventListener('lostpointercapture', () => dl.push('lost'));
      c.x = 440; c.y = 340;
      padBtn('rt', true); padStep(1);
      padAxes([0, 0, 1, 0]); padStep(20); padAxes([0, 0, 0, 0]);
      const outside = document.elementFromPoint(c.x, c.y) !== drag;
      padBtn('rt', false); padStep(1);
      drag.remove();

      // 굴리기: 목록은 휠 칸만큼 내려가고, 휠을 직접 받는 화면(지도 확대)은 칸마다 한 번
      const list = document.body.appendChild(document.createElement('div'));
      list.style.cssText = 'position:fixed;left:600px;top:100px;width:200px;height:200px;overflow:auto;z-index:999999;background:#eee';
      list.innerHTML = '<div style="height:4000px"></div>';
      c.x = 700; c.y = 200; padAxes([0, 0, 0, 0]); padStep(1);
      padBtn('lt', true); padAxes([0, 0, 0, 1]); padStep(30); padAxes([0, 0, 0, 0]); padBtn('lt', false); padStep(1);
      const scrolled = list.scrollTop;
      let zooms = 0; const zoom = e => { e.preventDefault(); zooms++; };
      list.addEventListener('wheel', zoom, { passive: false });
      padBtn('lt', true); padAxes([0, 0, 0, 1]); padStep(30); padAxes([0, 0, 0, 0]); padBtn('lt', false); padStep(1);
      const stayed = list.scrollTop === scrolled;
      list.remove();
      return { steps, shown, log, focused, dl, capErr, outside, scrolled, zooms, stayed };
    });
    assert.equal(cursor.shown, 'block', '스틱을 밀면 커서가 보인다');
    assert.deepEqual(cursor.log, ['pointerover', 'mouseenter', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'mouseleave'].slice(0, cursor.log.length));
    assert.ok(cursor.log.includes('click'), 'RT로 누른다');
    assert.ok(cursor.focused, '누른 단추에 초점');
    assert.equal(cursor.capErr, null, '패드 커서로 setPointerCapture해도 오류가 없다');
    assert.equal(cursor.dl[0], 'down:true');
    assert.ok(cursor.outside && cursor.dl.filter(x => x === 'move').length >= 10, '붙잡은 요소 바깥에서도 움직임을 받는다');
    assert.deepEqual(cursor.dl.slice(-2), ['up', 'lost']);
    assert.ok(cursor.scrolled >= 300 && cursor.scrolled % 100 === 0, 'LT+스틱으로 휠 칸만큼 굴린다: ' + cursor.scrolled);
    assert.ok(cursor.zooms >= 3 && cursor.zooms <= 6 && cursor.stayed, '휠을 직접 받는 화면에는 칸마다 한 번: ' + cursor.zooms);
    console.log('확인: 커서 올리기·누르기·초점, 끌기 ' + cursor.dl.length + '신호, 굴리기 ' + cursor.scrolled + 'px·확대 ' + cursor.zooms + '칸');

    // 5-1. 화면 기록 (SHOTS=1): 여관 메뉴를 십자키로 고른 표시와 패드 커서. 그림을 다 받고 빠진 그림이 없을 때만 찍는다
    if (process.env.SHOTS === '1') {
      const OUT = process.env.OUT || path.join(ROOT, 'artifacts/gamepad-20261217');
      require('node:fs').mkdirSync(OUT, { recursive: true });
      await page.evaluate(() => G.Scenes.city.visit('inn')); await ready(true);
      await page.waitForFunction(() => !G.Img.busy(), null, { timeout: 120000 });
      await page.waitForTimeout(1500);   // 메뉴가 나타나는 움직임이 끝난 뒤에 커서를 놓는다
      await page.evaluate(() => {
        padTap('down');
        const exit = [...document.querySelectorAll('.cmdmenu .cmd')].find(x => x.classList.contains('exit')) || document.querySelector('.cmdmenu .cmd:last-child');
        const target = exit.getBoundingClientRect(), c = G.Pad.cursor;
        c.x = target.left + target.width * 0.6 - 4; c.y = target.top + target.height * 0.5 - 4; c.placed = true;
        padAxes([0, 0, 0.3, 0.3]); padStep(1); padAxes([0, 0, 0, 0]); padStep(1);
        if (!exit.classList.contains('pad-hover')) throw new Error('커서가 올라간 단추가 밝아지지 않았다');
      });
      await page.waitForFunction(() => !G.Img.busy(), null, { timeout: 120000 });
      const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      if (missing.length) console.log('그림 빠짐 ' + missing.length + '장 — 스크린샷을 찍지 않음: ' + missing.slice(0, 5).join(', '));
      else { await page.screenshot({ path: path.join(OUT, 'inn_pad.png') }); console.log('화면: ' + path.join(OUT, 'inn_pad.png')); }
      await page.evaluate(() => { G.Pad.hideCursor(); padTap('b'); }); await ready(false);
    }

    // 6. 바다: 배속·조타·멈춤·창을 떠나면 키를 뗌
    await page.evaluate(() => { G.Game.go('sea', { depart: 0 }); });
    await page.waitForFunction(() => G.Game.sceneName === 'sea' && G.Scenes.sea.runtime() && G.Scenes.sea.runtime().alive && !G.UI.busy(), null, { timeout: 120000 });
    const sea = await page.evaluate(async () => {
      const st = G.Scenes.sea.runtime(), out = {};
      out.speed0 = st.speed; padTap('rb'); out.speed1 = st.speed; padTap('rb'); out.speed2 = st.speed; padTap('lb'); out.speed3 = st.speed;
      padBtn('right', true); padStep(2); out.arrowOn = !!(st.arrows && st.arrows.right); out.course = st.dirCrs;
      padBtn('right', false); padStep(1); out.arrowOff = !(st.arrows && st.arrows.right);
      await new Promise(r => setTimeout(r, 300));
      const was = !!(st.paused || st.stopping);
      padTap('x'); out.halted = !!(st.paused || st.stopping) !== was || !!st.stopping;
      padAxes([1, 0, 0, 0]); padStep(2); out.stickOn = !!(st.arrows && st.arrows.right);
      window.dispatchEvent(new Event('blur')); out.blurOff = !(st.arrows && st.arrows.right);
      padAxes([0, 0, 0, 0]); padStep(1);
      return out;
    });
    assert.equal(sea.speed1, sea.speed0 === 1 ? 2 : sea.speed1);
    assert.ok(sea.speed2 > sea.speed1 || sea.speed1 === 4, 'RB로 배속을 올린다');
    assert.equal(sea.speed3, sea.speed1, 'LB로 배속을 내린다');
    assert.ok(sea.arrowOn && sea.course != null, '십자키로 뱃머리를 돌린다');
    assert.ok(sea.arrowOff, '떼면 방향키도 뗀다');
    assert.ok(sea.halted, 'X로 멈춘다');
    assert.ok(sea.stickOn, '왼쪽 스틱도 방향키');
    assert.ok(sea.blurOff, '창을 떠나면 누르던 키를 뗀다');
    console.log('확인: 바다 배속 ' + [sea.speed0, sea.speed1, sea.speed2, sea.speed3].join('→') + '·조타·멈춤·스틱·창 떠남');

    // 7. 해전: RB/LB 배속, Y 함대 조타, 메뉴 단추 일시 정지
    await page.evaluate(() => { G.Game.go('battle', { npc: { kind: 'pirate', n: 2 } }); });
    await page.waitForFunction(() => { const st = G.Game.sceneName === 'battle' && G.Scenes.battle.runtime(); return st && !st.busy && !st.over && !G.UI.busy(); }, null, { timeout: 120000 });
    const battle = await page.evaluate(() => {
      const B = G.Scenes.battle, st = B.runtime(), out = { k0: B.speed() };
      padTap('rb'); out.k1 = B.speed(); padTap('lb'); out.k2 = B.speed();
      padTap('y'); out.fleet = !!st.fleetControl;
      out.p0 = !!st.paused; padTap('start'); out.p1 = !!st.paused; padTap('start'); out.p2 = !!st.paused;
      return out;
    });
    assert.equal(battle.k1, Math.min(3, battle.k0 + 1), 'RB로 해전 배속을 올린다');
    assert.equal(battle.k2, battle.k0, 'LB로 내린다');
    assert.ok(battle.fleet, 'Y로 함대 조타');
    assert.ok(battle.p1 !== battle.p0 && battle.p2 === battle.p0, '메뉴 단추로 일시 정지와 재개');
    console.log('확인: 해전 배속 ' + [battle.k0, battle.k1, battle.k2].join('→') + '·함대 조타·일시 정지');

    assert.deepEqual(errors, []);
    console.log('통과: 게임 패드 — 콘솔 오류 0');
  } catch (e) {
    if (page) console.error(await page.evaluate(() => ({ scene: G.Game.sceneName, busy: G.UI.busy(), text: document.querySelector('#ui').innerText.slice(-800) })).catch(() => null));
    console.error('오류 기록:', errors);
    throw e;
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
