/* 돌 주사위의 면, 굴림, 되돌리기와 인장 판정을 로컬 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

const dirs = [[0, -1, 'tsbn'], [1, 0, 'twbe'], [0, 1, 'tnbs'], [-1, 0, 'tebw']];
function route({ n, pos, mark, goal, rocks, seals }) {
  const queue = [{ pos, mark, stamp: 0, moves: [] }], seen = new Set();
  for (const cur of queue) {
    if (cur.pos === goal && cur.mark === 't' && cur.stamp === (1 << seals.length) - 1) return cur.moves;
    for (const [i, [dx, dy, cycle]] of dirs.entries()) {
      const x = cur.pos % n + dx, y = Math.floor(cur.pos / n) + dy, pos = y * n + x;
      if (x < 0 || x >= n || y < 0 || y >= n || rocks.includes(pos)) continue;
      const index = cycle.indexOf(cur.mark), mark = index < 0 ? cur.mark : cycle[(index + 3) % 4];
      const seal = seals.indexOf(pos), stamp = seal >= 0 && mark === 'b' ? cur.stamp | (1 << seal) : cur.stamp;
      const key = [pos, mark, stamp].join();
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ pos, mark, stamp, moves: [...cur.moves, { i, pos, mark, stamp }] });
    }
  }
  throw new Error('풀 수 없는 돌판');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => localStorage.setItem('pu.lang', 'ko'));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && G.Games?.pz?.cube, null, { timeout: 120000 });
    await page.evaluate(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
      G.Scenes.title.exit();
      window.openCube = lv => {
        window.cubeResult = null;
        G.Games.pz.cube({ id: 'cube-test', name: '돌 입방체' }, lv).then(ok => { window.cubeResult = ok; });
      };
      window.cubeSnapshot = () => {
        const board = document.querySelector('.cboard');
        const cube = board.querySelector('.c3'), big = document.querySelector('.c3.big');
        const matrix = el => new DOMMatrixReadOnly(getComputedStyle(el).transform);
        const body = el => el.querySelector('.c3-body');
        const vector = v => [v.x, v.y, v.z].map(x => Math.round(x)).join();
        const normals = { '0,0,1': 't', '0,1,0': 's', '1,0,0': 'e', '-1,0,0': 'w', '0,-1,0': 'n', '0,0,-1': 'b' };
        const faces = [...cube.querySelectorAll('.f3')].map(f => ({
          number: +f.dataset.value, dir: f.dataset.facing,
          actual: normals[vector(matrix(body(cube)).multiply(matrix(f)).transformPoint({ x: 0, y: 0, z: 1, w: 0 }))],
          dots: [...f.querySelectorAll('.c3-pip')].map(p => p.style.gridArea)
        }));
        if (matrix(body(cube)).toString() !== matrix(body(big)).toString()) throw new Error('큰 주사위의 방향이 다릅니다.');
        return { n: +board.style.getPropertyValue('--cube-columns'), pos: +cube.closest('.cl').dataset.k,
          goal: +board.querySelector('.goal').dataset.k, rocks: [...board.querySelectorAll('.rock')].map(el => +el.dataset.k),
          seals: [...board.querySelectorAll('.seal')].map(el => +el.dataset.k), stamp: board.querySelectorAll('.seal.lit').length,
          mark: faces[0].dir, faces, rotation: matrix(body(cube)).toString() };
      };
      openCube(1);
    });
    const win = page.locator('.cube-win');
    await win.locator('.mg-ready').waitFor();
    const state = () => page.evaluate(() => cubeSnapshot());
    const undo = () => win.getByRole('button', { name: '한 수 무르기' }).click();
    const first = await state();
    assert.deepEqual(first.faces.map(f => f.dots.length), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(first.faces.map(f => f.dots.map(p => p.slice(0, 5))), [
      ['2 / 2'], ['1 / 1', '3 / 3'], ['1 / 1', '2 / 2', '3 / 3'], ['1 / 1', '1 / 3', '3 / 1', '3 / 3'],
      ['1 / 1', '1 / 3', '2 / 2', '3 / 1', '3 / 3'], ['1 / 1', '1 / 3', '2 / 1', '2 / 3', '3 / 1', '3 / 3']
    ]);
    const animation = await page.evaluate(() => {
      const cell = document.querySelector('.cboard .c3').closest('.cl'), board = cell.parentElement;
      const body = () => new DOMMatrixReadOnly(getComputedStyle(board.querySelector('.c3-body')).transform);
      const initial = body(), width = cell.offsetWidth, gap = parseFloat(getComputedStyle(board).gap);
      board.querySelector('.cl.can[data-i="1"]').click();
      document.querySelector('.cpe').click(); // 굴리기 직후, 레이아웃을 읽기 전에 입력한다.
      const roll = board.querySelector('.roll'), track = board.querySelector('.c3-track');
      const tip = roll.getAnimations()[0], slide = track.getAnimations()[0];
      if (!tip || !slide) throw new Error('동쪽으로 굴렸을 때 이동과 회전이 시작돼야 합니다.');
      const at = (anim, time) => { anim.currentTime = time; };
      at(tip, 0); at(slide, 0);
      const transform = el => new DOMMatrixReadOnly(getComputedStyle(el).transform);
      const continuity = Array.from(transform(roll).multiply(body()).toFloat64Array()).map(x => Math.round(x)).join() === Array.from(initial.toFloat64Array()).join();
      const horizontal = transform(track).m41 === -(width + gap) && transform(track).m42 === 0;
      at(tip, tip.effect.getTiming().duration / 2);
      const lift = transform(roll).m43 > 0;
      return { continuity, horizontal, lift, next: cubeSnapshot().pos };
    });
    assert.deepEqual(animation, { continuity: true, horizontal: true, lift: true, next: first.pos + 1 });
    await undo();
    assert.deepEqual(await state(), first);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.keyboard.press('ArrowUp');
    assert.equal((await state()).pos, first.pos - first.n);
    assert.equal(await win.locator('.cboard .roll').evaluate(el => el.getAnimations().length), 0);
    await win.getByRole('button', { name: '처음부터' }).click();
    assert.deepEqual(await state(), first);
    await win.getByRole('button', { name: '포기한다' }).click();
    await page.waitForFunction(() => window.cubeResult === false);

    for (const [lv, viewport] of [[2, { width: 640, height: 360 }], [3, { width: 390, height: 720 }]]) {
      await page.setViewportSize(viewport);
      await page.evaluate(lv => openCube(lv), lv);
      await win.locator('.mg-ready').waitFor();
      assert.ok(await win.locator('.content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), '돌판이 가로로 넘치지 않는다');
      const start = await state();
      assert.equal(start.seals.length, lv === 3 ? 2 : 0);
      for (const step of route(start)) {
        await win.locator('.cpad[data-i="' + step.i + '"]').click();
        const snap = await state();
        assert.equal(snap.pos, step.pos);
        assert.equal(snap.mark, step.mark);
        assert.equal(snap.stamp, (step.stamp & 1) + ((step.stamp >> 1) & 1));
        assert.equal(new Set(snap.faces.map(f => f.dir)).size, 6);
        for (const f of snap.faces) assert.equal(f.dir, f.actual);
      }
      await page.waitForFunction(() => window.cubeResult === true);
    }
    assert.deepEqual(errors, []);
    console.log('돌 주사위 여섯 눈 · 한 칸 굴림과 중복 입력 차단 · 무르기와 처음부터 · 동작 줄이기 · 인장과 문 · 화면 너비 3종 · 오류 0');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
