/* 창 크기를 바꾸면서 실제 메뉴, 거리와 항해·탐험·해전의 그림 및 입력 좌표를 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || (fs.existsSync(chrome) ? chrome : undefined),
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, hasTouch: true });
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => G.Game.sceneName === 'title' && !G.Loader.shown() && document.querySelector('.title-beach.art-ready'));

    async function resize(width, height) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(([w, h]) => {
        const rect = document.querySelector('#stage').getBoundingClientRect();
        return Math.abs(rect.width - w) < 1 && Math.abs(rect.height - h) < 1;
      }, [width, height]);
    }
    async function fills(selectors) {
      const result = await page.evaluate(selectors => selectors.map(s => {
        const r = document.querySelector(s).getBoundingClientRect();
        return [s, Math.max(Math.abs(r.left), Math.abs(r.top), Math.abs(r.right - innerWidth), Math.abs(r.bottom - innerHeight))];
      }), selectors);
      for (const [name, distance] of result) assert(distance < 1, name + ' 가장자리 오차 ' + distance);
    }
    for (const mode of ['sharp', 'classic']) {
      await page.evaluate(mode => G.Display.setRender(mode), mode);
      for (const [w, h] of [[1904, 903], [2560, 1080], [3440, 960], [1280, 720], [1024, 768], [390, 844]]) {
        await resize(w, h);
        await fills(['#stage', '#ui', '.title-wrap']);
        const problems = await page.evaluate(() => {
          const clock = document.querySelector('.title-compass-clock').getBoundingClientRect();
          const bad = Math.abs(clock.width - clock.height) > 1 ? ['나침반'] : [];
          for (const el of document.querySelectorAll('.title-main button:not([hidden]), .title-credits')) {
            const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
            if (!el.contains(document.elementFromPoint(x, y)) || r.left < -1 || r.right > innerWidth + 1 ||
              r.top < -1 || r.bottom > innerHeight + 1) bad.push(el.textContent.trim());
          }
          return bad;
        });
        assert.deepEqual(problems, [], mode + ' ' + w + '×' + h);
        if (process.env.OUT && mode === 'sharp' && (w === 1904 || w === 390)) {
          await page.evaluate(() => {
            G.Game.scene.update(0);
            const now = performance.now.bind(performance);
            try { performance.now = () => now() + 5000; G.Game.scene.update(0); }
            finally { performance.now = now; }
          });
          await page.waitForFunction(() => !G.Img.busy());
          const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]));
          assert.deepEqual(missing, []);
          fs.mkdirSync(process.env.OUT, { recursive: true });
          await page.screenshot({ path: path.join(process.env.OUT, 'title-' + w + 'x' + h + '.jpg'), quality: 90 });
        }
      }
    }
    await page.getByRole('button', { name: 'New Voyage', exact: true }).click();
    assert.equal(await page.evaluate(() => G.Game.sceneName), 'create');
    await fills(['.create']);
    assert(await page.locator('.create').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.locator('#back').click();
    console.log('통과 · 창 비율 6종, 선명·예전 방식, 세로 창 새 항해와 복귀');

    await resize(960, 450);
    await page.keyboard.press('F11');
    await page.waitForFunction(() => G.UI.fs.on());
    await fills(['#stage', '#ui']);
    await page.keyboard.press('F11');
    await page.waitForFunction(() => !G.UI.fs.on());
    console.log('통과 · F11 전체 화면 전환과 복귀');
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({ name: '화면 시험', nation: 'PT', job: 'explorer', age: 22,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = 0.35; s.prologueDone = true;
      G.Game.fit(); G.Game.go('city', { cityId: 0, load: true });
    });
    await page.waitForFunction(() => G.Town.active() && document.querySelector('.towncatch'));
    for (const [w, h] of [[960, 450], [800, 450], [600, 800]]) {
      await resize(w, h);
      await page.evaluate(() => { G.Town.redraw(); G.Game.scene.update(1 / 30); });
      await fills(['#scene', '.towncatch']);
      assert(await page.evaluate(() => Math.abs(document.querySelector('#scene').width - 900 * innerWidth / innerHeight) < 1));
    }
    console.log('통과 · 거리에서 창 크기 변경');

    await resize(960, 450);
    await page.evaluate(async () => {
      G.Game.state.loc = { mode: 'sea', lon: -30, lat: 30, heading: 0 };
      G.Game.go('sea', { fresh: true });
      await G.Game.prepareRenderer();
    });
    for (const [w, h] of [[960, 450], [640, 450], [640, 520], [390, 844]]) {
      await resize(w, h);
      await page.evaluate(() => G.Game.scene.update(1 / 30));
      await fills(['#world', '#overlay', '.mapcatch']);
      const drift = await page.evaluate(() => {
        const v = G.Viewport, st = G.Scenes.sea.runtime(), p = G.Scenes.sea.toScreen(st.cam.lon, st.cam.lat);
        const { world, overlay } = G.Game.canvases();
        return Math.max(Math.abs(p[0] - v.cx), Math.abs(p[1] - v.cy),
          Math.abs(world.height - world.width * innerHeight / innerWidth),
          Math.abs(overlay.height - overlay.width * innerHeight / innerWidth));
      });
      assert(drift < 2, '바다 중심과 캔버스 비율 ' + drift);
      const right = await page.evaluate(() => {
        for (const u of [.96, .87, .79]) for (const v of [.48, .38, .53, .64]) {
          const x = Math.round(innerWidth * u), y = Math.round(innerHeight * v);
          if (document.elementFromPoint(x, y)?.matches('.mapcatch')) return [x, y];
        }
        throw Error('바다를 가리는 요소 ' + document.elementFromPoint(innerWidth * .87, innerHeight * .48)?.outerHTML.slice(0, 240));
      });
      await page.mouse.move(...right);
      assert(await page.evaluate(([x, y]) => {
        const p = G.Scenes.sea.runtime().mouse, v = G.Viewport;
        return p && Math.abs(p[0] / v.width - x / innerWidth) < .004 && Math.abs(p[1] / v.height - y / innerHeight) < .004;
      }, right), '화면 오른쪽 바다에 둔 커서');
    }
    await resize(960, 450);
    await page.evaluate(() => { G.Game.go('land', { from: 0 }); G.Game.scene.update(1 / 30); });
    await fills(['#world', '#overlay', '.mapcatch']);
    await page.evaluate(() => { G.Game.go('battle', { npc: { kind: 'pirate', n: 2 } }); G.Game.scene.update(1 / 30); });
    await fills(['#world', '#overlay']);
    assert(await page.locator('.battle-chart canvas').isVisible());
    assert.deepEqual(errors, []);
    console.log('통과 · 항해·육상 탐험·해전, 커서 좌표, 페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
