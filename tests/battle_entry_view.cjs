/* 이소나데 조우 → 해전 전환 중 입력, 기함 확대, 빈 전장 해도 일지 복원. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (fs.existsSync(chrome) ? chrome : undefined),
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1410, height: 825 }, locale: 'ko-KR' });
    const errors = [];
    page.setDefaultTimeout(90000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title' && !G.Loader.shown());
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '해전 시야', nation: 'PT', job: 'explorer', age: 22,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.battleSpeed = 3; s.settings.res = 0.35;
      s.fleet.ships = Array.from({ length: 5 }, () => G.R.newShip('caravel')); s.fleet.crew = 150;
      const e = G.SeaMonsters.sync().isonade;
      Object.assign(e, { lon: 1.7, lat: 40.4 });
      s.disc.isonade = { found: true, me: true };
      s.loc = { mode: 'sea', lon: e.lon, lat: e.lat, heading: 0 };
      G.Game.fit(); G.Game.go('sea', { fresh: true }); await G.Game.prepareRenderer();
      G.Scenes.sea.meetMonster('isonade');
    });

    // 전환 막이 새 전장을 덮는 첫 프레임에 해도의 내륙 지점을 누른다.
    await page.evaluate(() => {
      window.entryClick = new Promise(resolve => {
        function check() {
          if (G.Game.sceneName !== 'battle') { requestAnimationFrame(check); return; }
          const r = document.querySelector('.battle-chart canvas').getBoundingClientRect();
          const x = r.left + r.width * .18, y = r.top + r.height * .44;
          const hit = document.elementFromPoint(x, y);
          const covered = hit.matches('.fade-black.on');
          hit.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
          resolve({ covered, mode: G.Scenes.battle.runtime().cameraMode });
        }
        requestAnimationFrame(check);
      });
    });
    await page.getByRole('button', { name: '싸운다', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.entryClick), { covered: true, mode: 'combat' });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.fade-black')).visibility === 'hidden');
    const chart = page.locator('.battle-chart canvas');
    async function view() {
      return page.evaluate(() => {
        const B = G.Scenes.battle, st = B.runtime(), v = G.Viewport;
        B.update(0); B.update(0); // ×3에서도 해도를 한 번은 갱신한다.
        return { mode: st.cameraMode, status: document.querySelector('.chart-status').textContent,
          visible: st.ships.filter(b => {
            const x = (v.cx + (b.x - st.cx) * st.vz) * innerWidth / v.width;
            const y = (v.cy + (b.y - st.cy) * st.vz) * innerHeight / v.height;
            return document.elementFromPoint(x, y)?.matches('.mapcatch');
          }).length, total: st.ships.length };
      });
    }
    const first = await view();
    assert.equal(first.total, 6); assert.equal(first.visible, first.total);
    assert.match(first.status, /화면 밖 0척/);
    if (process.env.OUT) {
      await page.evaluate(async () => {
        G.Game.state.settings.res = 1; G.Game.fit();
        await G.SeaMonsterSprite.preload(['isonade']);
        await G.ShipSprite.preload(['caravel'], 3000, true);
        G.Scenes.battle.update(0);
      });
      await page.waitForFunction(() => !G.Img.busy());
      assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k])), []);
      fs.mkdirSync(process.env.OUT, { recursive: true });
      await page.screenshot({ path: path.join(process.env.OUT, 'isonade.png') });
      await page.evaluate(() => { G.Game.state.settings.res = .35; G.Game.fit(); });
    }
    console.log('이소나데 해전 진입, 전환 중 해도 입력 차단, 아군 5척·괴물 1기 화면 안');

    async function resume() {
      await page.evaluate(() => {
        const s = G.State.deserialize(G.State.serialize());
        G.Game.state = s; G.Game.go('battle', { battle: s.battle });
      });
      return view();
    }
    // 전장이 보인 뒤에는 같은 곳의 지형을 살필 수 있다. 빈 육지를 보고 저장해도 재개 시 함대가 보인다.
    const r = await chart.boundingBox();
    await chart.click({ position: { x: r.width * .18, y: r.height * .44 } });
    await page.evaluate(() => { G.Scenes.battle.runtime().paused = true; G.Scenes.battle.update(1); });
    const shore = await view();
    assert.equal(shore.mode, 'chart'); assert.equal(shore.visible, 0); assert.match(shore.status, /화면 밖 1척/);
    assert(await page.evaluate(() => {
      const st = G.Scenes.battle.runtime();
      const ll = G.Scenes.battle._t().geoAt(st.cx, st.cy);
      return G.Geo.isLand(ll[0], ll[1]);
    }));
    assert.deepEqual(await resume(), first);
    const flag = await page.evaluate(() => {
      const st = G.Scenes.battle.runtime(), extent = st.arena * 2.2;
      return [.5 + st.myFlag.x / extent, .5 + st.myFlag.y / extent];
    });
    await chart.click({ position: { x: r.width * flag[0], y: r.height * flag[1] } });
    await page.evaluate(() => G.Scenes.battle.update(1));
    assert.equal((await resume()).mode, 'chart');
    console.log('빈 육지에서 기록한 일지는 교전 보기로 복원, 기함을 살피던 일지는 해도 시점 유지');

    await page.evaluate(() => {
      const s = G.Game.state; s.loc = { mode: 'sea', lon: -30, lat: 30, heading: 0 };
      G.Game.go('battle', { npc: { kind: 'pirate', n: 2 } });
      G.Scenes.battle.runtime().paused = true;
    });
    const open = await view(); assert.equal(open.total, 7); assert.equal(open.visible, 7);
    await page.mouse.move(705, 405); await page.mouse.wheel(0, -120);
    await page.waitForFunction(() => G.Scenes.battle.runtime().cameraMode === 'ship');
    const tracking = await page.evaluate(() => {
      const B = G.Scenes.battle, st = B.runtime(); B.update(1);
      const startX = st.cx; st.myFlag.x += 600; B.update(0);
      return st.cx - startX;
    });
    assert(Math.abs(tracking - 600) < 1e-6);
    assert.deepEqual(errors, []);
    console.log('외해 해적전 첫 화면 7척, 확대 후 기함 추적, 페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
