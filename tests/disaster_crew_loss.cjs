/* 파일판에서 재해에 닿았을 때 인원·기록·화면에 뜬 숫자를 대조한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files', '--use-angle=d3d11'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { timeout: 180000, waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { polling: 100, timeout: 90000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '재해 검사', nation: 'PT', job: 'explorer', age: 22,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.flags.prologue = true; s.settings.res = .35;
      await G.Game.prepareRenderer(); G.Game.fit();
      G.BALANCE.disaster.random = 0;
      window.lossRows = () => Array.from(document.querySelectorAll('.crew-loss-number'), el => el.textContent);
      window.place = mode => {
        delete s.dis;
        s.fleet.crew = 60;
        if (mode === 'sea') {
          s.loc = { mode, lon: -62, lat: 25, heading: 0 };
          G.Game.go('sea', { fresh: true });
        } else {
          G.Game.go('land', { from: 0 });
          Object.assign(s.loc, { lon: 10.7, lat: 47.85, party: 32 });
        }
        const { lon, lat } = s.loc, scene = G.Game.scene, st = scene.runtime();
        Object.assign(st.cam, { lon, lat, zoom: 345 });
        st.paused = true; st.rframe = 1; scene.update(0);
      };
    });
    if (process.env.CREW_LOSS_PREVIEW) {
      await page.evaluate(async () => {
        place('land');
        const s = G.Game.state, scene = G.Game.scene, st = scene.runtime(), l = s.loc;
        s.fleet.crew = l.party = 84; s.settings.res = 1; G.Game.fit();
        const fire = G.Disaster.start({ kind: 'fire', lon: l.lon, lat: l.lat, sev: 3, localField: true }, true);
        fire.field.age = fire.field.warning + 1.4;
        await G.TerrainArt.ready;
        window.drawFire = () => { st.rframe = 1; scene.update(0); };
        drawFire();
      });
      await page.waitForFunction(() => { drawFire(); return !G.Loader.shown() && !G.Img.busy() && G.Scenes.land.runtime().unitItems?.length; }, null, { polling: 100, timeout: 90000 });
      await page.evaluate(() => {
        const l = G.Game.state.loc;
        G.Disaster.travelStep(.04, l.lon, l.lat, false);
        G.Game.scene.refreshHud(); drawFire();
      });
      await page.waitForFunction(() => !G.Img.busy(), null, { polling: 50 });
      const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
      assert(await page.locator('.crew-loss-number.heavy').isVisible());
      await page.screenshot({ path: process.env.CREW_LOSS_PREVIEW });
    }
    for (const mode of ['land', 'sea']) {
      await page.emulateMedia({ reducedMotion: mode === 'sea' ? 'reduce' : 'no-preference' });
      const hit = await page.evaluate(mode => {
        place(mode);
        const s = G.Game.state, l = s.loc, d = G.Disaster, sea = mode === 'sea';
        const ev = d.start({ kind: sea ? 'hurricane' : 'fire', lon: l.lon, lat: l.lat, sev: 3, speed: 0, localField: !sea }, true);
        const tick = () => d.travelStep(.03, l.lon, l.lat, false);
        if (sea) l.lon += ev.r + .15;
        const safe = !tick() && !lossRows().length;
        if (sea) l.lon = ev.lon;
        else ev.field.age = ev.field.warning + 1;
        const touched = tick();
        G.Game.scene.refreshHud();
        const row = document.querySelector('.crew-loss-number');
        const hud = document.querySelector('.hud').innerText, beforeRepeat = s.fleet.crew;
        const repeat = tick();
        return { safe, touched, lost: 60 - s.fleet.crew, party: l.party, rows: lossRows(), hud,
          delay: !repeat && beforeRepeat === s.fleet.crew, animation: row && getComputedStyle(row).animationName,
          clickThrough: row && getComputedStyle(row).pointerEvents, log: (s.log || []).slice(-1) };
      }, mode);
      assert(hit.safe && hit.touched && hit.delay && hit.lost > 0, JSON.stringify(hit));
      assert.deepEqual(hit.rows, ['선원−' + hit.lost + '명']);
      assert(hit.log[0].t.includes('선원 −' + hit.lost + '명'));
      if (mode === 'land') assert.equal(hit.party, 32 - hit.lost);
      assert(hit.hud.includes((mode === 'land' ? hit.party : 60 - hit.lost) + '명'));
      assert.equal(hit.animation, mode === 'sea' ? 'crew-loss-fade' : 'crew-loss-rise');
      assert.equal(hit.clickThrough, 'none');
      console.log(mode, JSON.stringify(hit));
    }
    const events = await page.evaluate(async () => {
      G.UI.say = async () => {};
      G.UI.ask = async () => null;
      G.UI.autoRun = fn => fn();
      G.U.chance = () => false;
      G.U.rf = (a, b) => b;
      const s = G.Game.state, results = {};
      async function check(name, run) {
        place('sea');
        s.fleet.crew = Math.min(G.R.crewMax(), 60);
        const before = s.fleet.crew;
        await run();
        results[name] = { lost: before - s.fleet.crew, rows: lossRows() };
      }
      await check('coast', () => {
        const city = G.CITY_DATA[0];
        Object.assign(s.loc, { lon: city.lon, lat: city.lat });
        G.Disaster.start({ kind: 'tsunami', lon: city.lon, lat: city.lat, sev: 3 }, true);
      });
      await check('storm', async () => {
        G.Scenes.sea.runtime().stormPending = true;
        G.Explore.sense = () => [];
        await G.Scenes.sea.runDay(0);
      });
      const skillBest = G.R.skillBest;
      let nav = 0;
      G.R.skillBest = id => ({ lv: id === 'nav' ? nav : 0, who: '제독' });
      try {
        await check('waterspout', () => G.JourneyEv.run('waterspout', 'sea'));
        nav = 3;
        await check('avoided', () => G.JourneyEv.run('waterspout', 'sea'));
        const roll = G.U.ri;
        try {
          G.U.ri = (a, b) => b;
          await check('cold', () => G.JourneyEv.run('extreme_cold', 'sea'));
        } finally { G.U.ri = roll; }
      } finally { G.R.skillBest = skillBest; }
      return results;
    });
    console.log('기상 사건', JSON.stringify(events));
    for (const [name, hit] of Object.entries(events)) {
      if (name === 'avoided') assert.deepEqual(hit, { lost: 0, rows: [] });
      else { assert(hit.lost > 0, name); assert.deepEqual(hit.rows, ['선원−' + hit.lost + '명'], name); }
    }
    const limits = await page.evaluate(() => {
      place('land');
      const s = G.Game.state, d = G.Disaster;
      s.loc.party = 3;
      const first = d.loseCrew(1, 1), second = d.loseCrew(20, 1), last = d.loseCrew(1, 1);
      const rows = lossRows();
      const result = { first, second, last, rows, party: s.loc.party, crew: s.fleet.crew };
      place('sea');
      result.afterExit = lossRows();
      s.fleet.crew = 0; result.empty = d.loseCrew(4, 1); result.remain = s.fleet.crew;
      return result;
    });
    assert.deepEqual(limits, { first: 1, second: 1, last: 0, rows: ['선원−1명', '선원−1명'],
      party: 1, crew: 58, afterExit: [], empty: 0, remain: 0 });
    await page.evaluate(() => { G.Game.state.fleet.crew = 20; G.Disaster.loseCrew(6, 1); });
    assert.equal(await page.locator('.crew-loss-number.heavy').textContent(), '선원−6명');
    await page.waitForFunction(() => !document.querySelector('.crew-loss-numbers'), null, { polling: 100 });
    assert.deepEqual(errors, []);
    console.log('우회·예고, 접촉 유예, 실제 인원과 숫자, 연속 피해, 마지막 한 명, 동작 줄이기, 장면 전환·자동 소멸 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
