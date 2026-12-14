/* 긴 항로·정산 중의 응답, 목적지 취소, 항해·해전의 실제 진행량을 파일판에서 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome',
    args: ['--allow-file-access-from-files', '--use-angle=d3d11', '--enable-gpu'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => {
        if (cb.name === 'loop') { window.gameFrame = cb; return 0; }
        return frame(cb);
      };
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && window.gameFrame && !G.Loader.shown(), null, { timeout: 120000 });
    const result = await page.evaluate(async () => {
      const game = G.Game, sea = G.Scenes.sea, battle = G.Scenes.battle;
      const s = game.state = G.State.newGame({ name: '항해 시험', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: { nav: 2 }, lg: [], diff: 'normal' });
      s.flags.prologue = true;
      Object.assign(s.settings, { res: .35, music: 0, sound: 0, autosave: false });
      await game.ensureGeo(); await game.prepareRenderer(); game.fit();
      // 물리·날짜는 실제 장면을 그대로 쓰고 GPU 그리기는 별도 장면 시험에서 잰다.
      sea.noRender = battle.noRender = true;
      const port = G.CITY_DATA.find(c => c?.name === '한양');
      const dock = port.dock || [port.lat, port.lon];
      game.go('sea', { depart: 0 });
      const start = [s.loc.lon, s.loc.lat];
      async function measure(action) {
        const events = [], at = performance.now();
        const timer = setInterval(() => events.push(performance.now()), 10);
        try {
          const pending = action(), firstMs = performance.now() - at;
          const value = await pending, end = performance.now();
          const times = [at, ...events, end];
          return { value, firstMs, totalMs: end - at, turns: events.length,
            maxGapMs: Math.max(...times.slice(1).map((t, i) => t - times[i])) };
        } finally { clearInterval(timer); }
      }
      const route = await measure(() => sea.goCity(port.id));
      const actual = sea.runtime().path;
      const expected = G.Nav.seaPath(...start, dock[1], dock[0]);
      route.points = actual.length;
      route.same = JSON.stringify(actual) === JSON.stringify(expected);
      const stale = sea.goCity(port.id);
      sea.takeCourse(.5);
      const manual = (await stale) === false && sea.runtime().dirCrs === .5;
      const earlier = sea.goCity(port.id), newer = sea.goCity(1);
      const replaced = (await earlier) === false && (await newer) && sea.runtime().target.city.id === 1;
      const leaving = sea.goCity(port.id);
      game.go('city', { cityId: 0, load: true });
      const left = (await leaving) === false;

      // 여관 메뉴를 열 수 있는 시점에 정산을 시작한다. 입항 중인 상태를 복제하지 않는다.
      const townDeadline = performance.now() + 30000;
      while (!G.Town.active() || G.Scenes.city.isBusy() || G.Img.busy()) {
        if (performance.now() >= townDeadline) throw Error('리스본 거리 준비 시간 초과');
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      const saved = JSON.stringify(game.state), reset = () => {
        game.state = JSON.parse(saved);
        G.U.rng.setState(77); Math.random = G.U.makeRng(797);
      };
      // 실제 일일 규칙에 양쪽 모두 같은 날의 난수 입력을 준다. 도시 장식의 난수는 비교에서 제외한다.
      let slices, sliceStart = null;
      const newDay = game.newDay;
      game.newDay = function () {
        if (slices && sliceStart === null) {
          sliceStart = performance.now();
          queueMicrotask(() => { slices.push(performance.now() - sliceStart); sliceStart = null; });
        }
        G.U.rng.setState(7793 + game.state.day);
        Math.random = G.U.makeRng(3109 + game.state.day);
        return newDay.call(game);
      };
      const days = [];
      for (const n of [60, 90]) {
        reset();
        const reference = game.passDays(n), date = game.state.date, day = game.state.day;
        reset();
        slices = [];
        const row = await measure(() => game.passDays(n, true));
        row.maxSettlementMs = Math.max(...slices); row.batches = slices.length; slices = null;
        row.notes = row.value.length;
        row.same = game.state.day === day && JSON.stringify(game.state.date) === JSON.stringify(date) &&
          JSON.stringify(row.value) === JSON.stringify(reference);
        if (!row.same) row.difference = { reference, actual: row.value, date, currentDate: game.state.date };
        delete row.value;
        days.push({ n, ...row });
      }
      reset();
      const prev = game.state.day, order = [];
      const one = game.passDays(10, true).then(() => order.push(1));
      const two = game.passDays(15, true).then(() => order.push(2));
      game.state.settings.autosave = true;
      const blocked = game.passingDays && G.State.midEvent() && !(await G.State.autoSaveNow());
      game.state.settings.autosave = false;
      await Promise.all([one, two]);
      const queued = !!blocked && !game.passingDays && game.state.day - prev === 25 && order.join() === '1,2';
      game.newDay = newDay;
      const timeStopped = game.timeStopped, firstDay = game.state.day;
      let stoppedAt;
      try {
        game.timeStopped = () => game.state.day >= firstDay + 2;
        await game.passDays(90, true);
        stoppedAt = game.state.day - firstDay;
      } finally { game.timeStopped = timeStopped; }
      let clock = performance.now();
      function tick(ms) { clock += ms; window.gameFrame(clock); }
      function travel(name, step) {
        reset();
        const state = game.state;
        state.loc = { mode: 'sea', lon: -30, lat: 24, heading: 0 };
        game.go(name, name === 'sea' ? { fresh: true } : { npc: { kind: 'pirate', n: 1 } });
        const st = game.scene.runtime();
        st.busy = 0; st.paused = false;
        if (name === 'sea') {
          sea.takeCourse(0); st.speed = 1; st.dayAcc = -100; st.tipScan = Infinity; st.npcs = [];
        } else { battle.speed(1); }
        tick(40);
        const get = () => name === 'sea' ? st.dayAcc : st.simT;
        const before = get(), at = [state.loc.lon, state.loc.lat];
        for (let i = 0; i < 2000 / step; i++) tick(step);
        const amount = get() - before;
        const distance = G.Geo.dist(...at, state.loc.lon, state.loc.lat);
        const end = get();
        document.dispatchEvent(new Event('visibilitychange')); tick(60000);
        return { amount, distance, returnStep: get() - end };
      }
      const clockRows = ['sea', 'battle'].map(name => ({ name, smooth: travel(name, 40), slow: travel(name, 200) }));
      // 모형을 기다리는 그림도 보이고, 같은 배가 준비되면 원래 3D 그림으로 넘어간다.
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
      const ctx = canvas.getContext('2d'), sprite = G.ShipSprite, preview = sprite.drawPreview;
      const spec = G.Art.shipLook('caravel', {}); spec.sid = 'frame-budget-test';
      let previews = 0, ready = false;
      sprite.drawPreview = function () { previews++; return preview.apply(this, arguments); };
      function shipFrame() {
        ctx.clearRect(0, 0, 256, 256);
        G.Ship3D.beginFrame();
        try { return G.Ship3D.draw(ctx, 128, 150, .5, 90, spec, 1); }
        finally { G.Ship3D.endFrame(); }
      }
      function visible() { return ctx.getImageData(0, 0, 256, 256).data.some((v, i) => i % 4 === 3 && v > 64); }
      let first;
      try {
        first = shipFrame() && previews === 1 && visible();
        const end = performance.now() + 15000;
        while (!ready && performance.now() < end) {
          await new Promise(resolve => setTimeout(resolve, 25));
          const before = previews;
          ready = shipFrame() && previews === before && visible();
        }
      } finally { sprite.drawPreview = preview; }
      return { version: G.Scenes.title.version, route, manual, replaced, left, days, queued, stoppedAt, clockRows,
        ship: { first, ready } };
    });
    result.errors = errors;
    console.log(JSON.stringify(result));
    if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(result, null, 2));
    assert.deepEqual(errors, []);
    assert(result.route.value && result.route.same && result.route.turns > 0);
    assert(result.manual && result.replaced && result.left);
    assert.equal(result.stoppedAt, 2);
    assert(result.ship.first && result.ship.ready);
    assert(result.queued && result.days.every(row => row.same && row.turns > 0 && row.batches > 1));
    for (const row of result.clockRows) {
      assert(row.smooth.amount > 0 && Math.abs(row.smooth.amount - row.slow.amount) < 1e-6);
      assert(row.slow.returnStep <= row.slow.amount / 20 + 1e-6);
      if (row.name === 'sea') assert(row.slow.distance > 0 && row.smooth.distance > 0);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
