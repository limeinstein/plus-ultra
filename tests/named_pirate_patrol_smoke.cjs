/* 이름난 해적은 소문 없이 순찰하며, 해역·연도·휴전·조우 간격을 지킨다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async function () {
  const graphics = process.platform === 'win32' ? '--use-angle=swiftshader' : '--use-gl=swiftshader';
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', graphics, '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const scheduleFrame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : scheduleFrame(callback);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title', null, { polling: 100, timeout: 90000 });
    const first = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const { Game, State, Scenes, U, UI } = G, sea = Scenes.sea;
      State.save = () => false;
      State.saveAsync = async () => ({ ok: false });
      G.Disc.checkSea = () => [];   // 순찰과 무관한 발견 영상은 건너뛴다.
      G.Disc.rivals = () => [];   // 해역을 여는 보고는 시험에서 직접 채운다.
      const cfg = G.BALANCE.pirateAct.patrol, rate = cfg.rate;
      cfg.rate = 100;   // 물 위 자리를 고르는 과정과 해역·연도 조건은 그대로 돌린다.
      G.BALANCE.captains.namedPirate = 0;
      function fresh(year, lon = 15, lat = 36) {
        const s = State.newGame({ name: '순찰 시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 },
          st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
        s.day = U.dayIndex({ y: year, m: 5, d: 1 }) - U.dayIndex(s.date);
        s.date.y = year;
        s.player.born.y = year - 30;
        s.flags.prologue = true;
        s.settings.res = 0.35;
        s.settings.autosave = false;
        s.rain = { asked: true };
        s.loc = { mode: 'sea', lon, lat, heading: 0 };
        U.rng = U.makeRng(202605);
        Game.go('sea', { fresh: true });
        return s;
      }
      async function day() {
        const original = { ask: UI.ask, say: UI.say, alert: UI.alert, choose: UI.choose, confirm: UI.confirm };
        UI.ask = UI.choose = async () => null;
        UI.confirm = async () => false;
        UI.say = UI.alert = async () => {};
        let timer;
        try {
          await Promise.race([sea.runDay(0), new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('항해 하루 처리가 끝나지 않았습니다. ' +
              U.fmtDate(Game.state.date) + ' ' + Game.state.loc.lon + '도 ' + (document.querySelector('.modal-back, .win')?.innerText || '').slice(0, 100))), 5000);
          })]);
          // 자동 화면 갱신을 껐으므로 항해 하루 뒤로 미룬 순찰 생성과 미리 읽기를 직접 실행한다.
          const later = sea.runtime().later || [];
          while (later.length) later.shift()();
        } finally {
          clearTimeout(timer);
          Object.assign(UI, original);
        }
        return sea.runtime().npcs.find(n => n.patrol);
      }
      window.patrolTest = { fresh, day, rate };
      const s = fresh(1480), rt = sea.runtime();
      delete s.pirateAct;   // 순찰 기록이 없는 옛 일지
      G.Pace.mark('ship:pirate');
      rt.npcs.push(...Array.from({ length: 4 }, (_, i) => ({ id: 'test-merchant-' + i, kind: 'merchant' })));
      const n = await day();
      const count = rt.npcs.length;
      rt.npcs = [n];
      const before = [n.lon, n.lat];
      const ctx = Game.canvases().overlay.getContext('2d'), originalFillText = ctx.fillText;
      let drewName = false;
      ctx.fillText = function (text) {
        if (text === n.cap.name) drewName = true;
        originalFillText.apply(this, arguments);
      };
      try {
        sea.update(1/30);
        sea.update(1/30);
      } finally { ctx.fillText = originalFillText; }
      const moved = G.Geo.dist(before[0], before[1], n.lon, n.lat) > 0;
      const untold = !n.tip && !n.wantedRumor && !s.maidTips.length;
      Object.assign(s.loc, { lon: n.lon, lat: n.lat });
      sea.chase(n);
      return { count, moved, drewName, untold, name: n.cap.name, calm: n.calm, hostile: n.hostile, zone: n.zone, ships: n.ships.length };
    });
    assert.equal(first.count, 5);
    assert(first.moved && first.drewName && first.untold && first.calm && !first.hostile && first.ships > 0);
    assert.equal(first.zone, 'med');
    await page.getByRole('button', { name: '싸운다', exact: true }).waitFor();
    assert((await page.locator('.dialog-speech').last().innerText()).includes(first.name));
    assert.equal(await page.locator('.wanted-wind').count(), 0);
    await page.getByRole('button', { name: '교전하지 않고 지나간다', exact: true }).click();
    await page.waitForFunction(() => !G.UI.busy() && !G.Scenes.sea.runtime().busy, null, { polling: 100 });

    const result = await page.evaluate(async () => {
      const { fresh, day } = window.patrolTest, { Game, State, Scenes, PirateAct: PA, Captains, Wanted, U } = G;
      const sea = Scenes.sea, record = State.serialize();
      Game.state = State.deserialize(record);
      Game.go('sea', { fresh: true });
      const last = Game.state.pirateAct.patrolMet.med;
      const restedAfterLoad = !await day();
      Game.state.day = last + G.BALANCE.pirateAct.patrol.rest;
      const ready = PA.patrolReady('med');
      const s = fresh(1560, -80, 22);
      const closedWater = !await day();
      const found = U.dateNum(s.date);
      s.disc.westroute = { me: true, found };
      G.DISCOVERIES.filter(d => d.lon != null && d.id !== 'westroute' && G.Ships.zone(d.lon, d.lat) === 'amer')
        .slice(0, 5).forEach(d => { s.disc[d.id] = { me: true, reported: true, found }; });
      const opened = await day();
      const late = fresh(1515);
      const rt = sea.runtime();
      const eligible = Captains.namedFree('med');
      const absorbed = eligible[0];
      const busy = eligible[1];
      Wanted.st().gone[absorbed.id] = 'test';
      const other = { id: 'test-busy', cap: { id: busy.id } };
      rt.npcs.push(other);
      const n = await day();
      const secondDay = await day();
      const sameCaptain = rt.npcs.filter(fleet => fleet.cap?.id === n.cap.id).length === 1;
      const oldCaptain = Captains.pirates().find(c => c.id === n.cap.id);
      late.date.y = oldCaptain.y[1] + 1;
      await day();
      const expired = !rt.npcs.includes(n) && !rt.npcs.some(fleet => fleet.patrol && fleet.cap.id === n.cap.id);
      const rumorState = fresh(1515);
      const rumorRt = sea.runtime();
      const patrol = await day();
      rumorState.maidTips.push({ id: 'patrol-rumor', kind: 'named', n: 3, cap: patrol.cap.id,
        lon: patrol.lon, lat: patrol.lat, to: rumorState.day + 20 });
      const joined = !G.MaidTip.spawn(rumorRt.npcs) && patrol.tip === 'patrol-rumor' && patrol.wantedRumor &&
        rumorRt.npcs.filter(fleet => fleet.cap?.id === patrol.cap.id).length === 1;
      return { restedAfterLoad, ready, closedWater, opened: opened?.zone, hostile: n.hostile, sameCaptain, secondDay: n === secondDay,
        eligible: eligible.some(c => c.id === n.cap.id) && n.cap.id !== absorbed.id && n.cap.id !== busy.id, expired, joined };
    });
    assert.deepEqual(result, {
      restedAfterLoad: true, ready: true, closedWater: true, opened: 'amer', hostile: true,
      sameCaptain: true, secondDay: true, eligible: true, expired: true, joined: true
    });
    const story = await page.evaluate(async () => {
      const { fresh, day, rate } = window.patrolTest;
      G.BALANCE.pirateAct.patrol.rate = rate;
      G.Pace.reset();   // 앞 시험에서 표시한 해적 조우의 실제 시간 기록을 비운다.
      const s = fresh(1494), sea = G.Scenes.sea, roll = G.U.chance;
      const normal = sea.pirateChance(15, 36);
      s.arslan = { v: 2, act: 2, beats: {}, flags: {}, prologue: 1 };
      s.player.fame = 30000;
      // 두 확률 사이의 같은 난수로 일반 해적과 순찰을 각각 판정한다.
      const ordinary = (value = normal / 2) => {
        sea.runtime().npcs.length = 0;
        G.U.chance = p => value < p;
        sea.spawnNpcsForTest();
        return sea.runtime().npcs.some(n => n.kind === 'pirate' && n.hostile);
      };
      const patrol = async () => {
        sea.runtime().npcs.length = 0;
        const chance = sea.pirateChance(15, 36) * rate;
        G.U.chance = p => p === chance ? normal * rate / 2 < p : roll(p);
        const n = await day();
        return !!(n && n.hostile);
      };
      try {
        const rare = ordinary(normal / 10);
        const early = [ordinary(), await patrol()];
        s.player.fame = 30001;
        return { rare, early, famous: [ordinary(), await patrol()] };
      } finally { G.U.chance = roll; }
    });
    assert.deepEqual(story, { rare: true, early: [false, false], famous: [true, true] });
    assert.deepEqual(errors, []);
    console.log('통과: 순찰과 조우, 해역·활동 연도·휴전·저장, 소문 연결, 아르슬란 2막 명성에 따른 일반 해적과 순찰 출현');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
