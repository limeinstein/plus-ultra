/* 실제 게임 반복에 같은 2초를 다른 프레임 간격으로 전달해 걸음·날짜·그리기 횟수를 비교한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome',
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => {
        if (fn.name === 'loop') { window.gameFrame = fn; return 0; }
        return frame(fn);
      };
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && window.gameFrame && !G.Loader.shown());
    const result = await page.evaluate(async () => {
      const s = G.Game.state = G.State.newGame({ name: '보행 시험', nation: 'PT', job: 'explorer', age: 22, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.flags.prologue = true; s.settings.res = .35;
      await G.Game.ensureGeo(); await G.Game.prepareRenderer(); G.Game.fit();
      const L = G.Scenes.land, r = G.Game.renderer, draw = r.draw;
      let draws = 0, clock = performance.now();
      r.draw = function (v) { draws++; return draw.call(this, v); };
      function tick(ms) { clock += ms; window.gameFrame(clock); }
      function walk(speed, frameMs) {
        G.Game.go('land', { from: 0 });
        const st = L.runtime(), l = s.loc;
        l.lon = st.cam.lon = 10; l.lat = st.cam.lat = 24;
        L.setSpeed(speed); tick(20);
        st.dir = [1, 0]; st.paused = false;
        st.dayAcc = -100; // 임의의 날짜 사건이 같은 길의 측정을 중단하지 않게 한다.
        draws = 0;
        for (let ms = 0; ms < 2000; ms += frameMs) tick(frameMs);
        return { distance: l.lon - 10, days: st.dayAcc + 100, draws };
      }
      const rows = [0.5, 1, 2, 4].map(speed => ({ speed, smooth: walk(speed, 40), slow: walk(speed, 200) }));
      const st = L.runtime(), l = s.loc;
      const before = l.lon; tick(60000); const longGap = l.lon - before;
      const at = l.lon; st.paused = true; tick(200); const paused = l.lon - at;
      st.paused = false;
      document.dispatchEvent(new Event('visibilitychange'));
      tick(200);
      const returnGap = l.lon - at;
      const nextTurn = () => new Promise(resolve => setTimeout(resolve, 0));
      async function crossDate(waitForReader) {
        G.Game.go('land', { from: 0 });
        const here = L.runtime(), loc = s.loc, days = loc.days;
        loc.lon = here.cam.lon = 10; loc.lat = here.cam.lat = 24;
        L.setSpeed(1); tick(20);
        here.dayAcc = .96; here.paused = false; here.dir = [1, 0];
        G.U.rng.setState(77); G.Pace.mark();
        const showNotes = G.Quest.showNotes;
        let close;
        if (waitForReader) G.Quest.showNotes = () => new Promise(resolve => { close = resolve; });
        try {
          draws = 0;
          tick(200);
          await nextTurn();
          if (waitForReader) { close(); await nextTurn(); }
          return { distance: loc.lon - 10, days: loc.days - days, busy: here.busy, draws };
        } finally { G.Quest.showNotes = showNotes; }
      }
      const rollover = await crossDate(false), reading = await crossDate(true);
      return { rows, longGap, paused, returnGap, rollover, reading };
    });
    console.log(JSON.stringify(result)); assert.deepEqual(errors, []);
    for (const row of result.rows) {
      assert(row.smooth.distance > 0 && Math.abs(row.smooth.distance - row.slow.distance) < 1e-7);
      assert(Math.abs(row.smooth.days - row.slow.days) < 1e-7);
      assert.equal(row.smooth.draws, 50); assert.equal(row.slow.draws, 10);
      assert(Math.abs(row.slow.distance / result.rows[1].slow.distance - row.speed) < 1e-7);
    }
    const singleStep = result.rows[3].smooth.distance / 20;
    assert(result.longGap <= singleStep + 1e-7 && result.returnGap <= singleStep + 1e-7);
    assert.equal(result.paused, 0);
    assert.equal(result.rollover.days, 1); assert.equal(result.rollover.busy, 0);
    assert(Math.abs(result.rollover.distance - .04) < 1e-7);
    assert.equal(result.reading.days, 1); assert.equal(result.reading.busy, 0);
    assert(Math.abs(result.reading.distance - .02) < 1e-7);
    assert.equal(result.rollover.draws, 1); assert.equal(result.reading.draws, 1);
    console.log('통과 · 네 배속의 25fps·5fps 거리와 날짜, 프레임당 한 번 그리기, 하루 정산과 대화 대기, 긴 중단·탭 복귀·일시정지');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
