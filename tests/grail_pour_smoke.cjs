/* 성배에서 물줄기와 잔의 기울어짐, 물 양 보존을 브라우저에서 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

function solve(caps, initial, goal) {
  const queue = [{ state: initial, moves: [] }], visited = new Set([initial.join()]);
  for (const { state, moves } of queue) {
    if (state[0] === goal && state[1] === goal) return moves;
    for (const from of caps.keys()) for (const to of caps.keys()) {
      if (from === to) continue;
      const amount = Math.min(state[from], caps[to] - state[to]);
      const next = [...state];
      next[from] -= amount;
      next[to] += amount;
      const key = next.join();
      if (amount && !visited.has(key)) {
        visited.add(key);
        queue.push({ state: next, moves: [...moves, [from, to, next]] });
      }
    }
  }
  throw new Error('해결할 수 없는 성배');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, reducedMotion: 'no-preference' });
    const errors = [];
    page.on('pageerror', err => { errors.push(err.message); console.error(err.message); });
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => { localStorage.setItem('pu.lang', 'ko'); });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && G.Games?.pz?.grail, null, { timeout: 120000 });
    await page.evaluate(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
      G.Scenes.title.exit();
      G.Game.state = G.State.newGame({ name: '성배 점검', nation: 'PT', job: 'explorer', age: 25, birth: { m: 3, d: 2 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      G.Games.pz.grail({ id: 'grail', name: '성배' }, 1).then(ok => { window.grailPassed = ok; });
    });
    const win = page.locator('.win').filter({ has: page.locator('.grail-stage') });
    const vessels = win.locator('.grail-stage .vessel');
    const amounts = () => win.locator('.vessel .amt').allTextContents();
    await win.locator('.mg-ready').waitFor();
    assert.deepEqual(await amounts(), ['8 / 8되', '0 / 5되', '0 / 3되']);
    await vessels.nth(0).click();
    assert.equal(await win.locator('.vessel.sel[data-i="0"]').count(), 1);
    const visual = await win.locator('.grail-stream').evaluate(async canvas => {
      const ctx = canvas.getContext('2d'), stroke = ctx.stroke.bind(ctx);
      const stage = canvas.parentElement, modal = stage.closest('.win');
      let result = null;
      ctx.stroke = () => {
        stroke();
        if (result) return;
        const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        result = { image: rgba.some((byte, i) => i % 4 === 3 && byte > 0),
          tilt: stage.querySelector('.vessel.sel .cup-picture').style.transform,
          locked: [...modal.querySelectorAll('.foot button')].every(btn => btn.disabled) };
        stage.querySelector('[data-i="2"]').click();
      };
      stage.querySelector('[data-i="1"]').click();
      await new Promise(resolve => setTimeout(resolve, 2000));
      return { result, amounts: [...stage.querySelectorAll('.amt')].map(el => el.textContent), size: [canvas.width, canvas.height],
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
    });
    assert.ok(visual.result?.image && visual.result?.locked, JSON.stringify(visual));
    assert.match(visual.result.tilt, /rotate\(/);
    await win.locator('.grail-stage[data-pouring]').waitFor({ state: 'detached' });
    assert.deepEqual(await amounts(), ['3 / 8되', '5 / 5되', '0 / 3되']);
    assert.match(await win.locator('.pz-stat').textContent(), /1 \/ 12/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const caps = [8, 5, 3];
    for (const [from, to, result] of solve(caps, [3, 5, 0], 4)) {
      await vessels.nth(from).click();
      await vessels.nth(to).click();
      assert.deepEqual(await amounts(), result.map((amount, i) => amount + ' / ' + caps[i] + '되'));
      assert.equal(result.reduce((sum, amount) => sum + amount), 8);
    }
    await page.waitForFunction(() => window.grailPassed === true);
    assert.deepEqual(errors, []);
    console.log('성배 그림 · 기울임 · 실제 물 픽셀 · 연출 중 중복 입력 차단 · 물 8되 보존 · 4되씩 나누기 · 콘솔 오류 0');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
