/* 파일판에서 첫 항해·첫 교전·첫 탐험부터 같은 장면 재방문까지 실제 갱신 간격을 잰다.
   node tests/travel_render_profile.cjs [--ganghui | --full-fleet]  (OUT=결과 파일, GAME_HTML=비교할 파일판) */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const baseline = !!process.env.GAME_HTML;
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--use-angle=d3d11',
    '--enable-gpu', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await browser.newPage({ viewport: { width: 1600, height: 900 } }), errors = [];
    p.setDefaultTimeout(120000);
    p.on('pageerror', e => errors.push(e.stack || e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await p.addInitScript(() => {
      let seed = 54733;
      Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const idle = window.requestIdleCallback?.bind(window);
      if (idle) window.requestIdleCallback = (fn, options) => idle(deadline => {
        const t = performance.now();
        try { return fn(deadline); }
        finally { if (fn.name === 'warmStep') window.probe?.('warm', t); }
      }, options);
    });
    await p.goto(pathToFileURL(path.resolve(process.env.GAME_HTML || path.join(root, 'index.html'))).href,
      { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());
    const full = process.argv.includes('--full-fleet');
    const egg = full || process.argv.includes('--ganghui')
      ? await require('../tools/qa_longrun/ganghui.cjs')(p, { nation: 'PT', job: 'explorer', seed: 31415 }) : null;
    if (full) await p.evaluate(require('../tools/qa_longrun/full_fleet.cjs'), true);
    const setup = await p.evaluate(async ({ egg, year }) => {
      const { Game, U, R, Scenes } = G;
      U.rng = U.makeRng(31415);
      const s = Game.state = egg ? Game.state : G.State.newGame({ name: '여행 시험', nation: 'PT', job: 'explorer', age: 22,
        birth: { m: 4, d: 12 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = 1; s.settings.autosave = false; s.flags.prologue = true;
      G.State.markIntroSeen();
      // 특정 연도의 함대를 바로 그릴 때만 쓴다. 날짜 정산은 travel1600.cjs에서 따로 확인한다.
      if (G.qaFleet) {
        if (year) s.date.y = year;
        G.qaFleet.fit();
      }
      if (!egg) {
        s.fleet.ships = ['galleon', 'caravel', 'galley'].map(id => R.newShip(id));
        Object.assign(s.fleet, { crew: 210, food: 450, water: 450 });
      }
      s.loc = { mode: 'sea', lon: -25, lat: 32, heading: 0 };
      await Game.ensureGeo(); await Game.prepare(); Game.fit();
      let parts, started, last, requested, slow, buf, sizes, peakBalls;
      const ms = () => performance.now();
      window.probe = (key, t) => {
        if (!parts) return;
        const dt = ms() - t;
        (parts[key] ||= []).push(dt);
        if (dt >= 25) slow.push([key, Math.round(t - started), Math.round(dt)]);
      };
      function wrap(o, key, label) {
        const f = o[key];
        o[key] = function (...args) {
          const t = ms();
          if (parts && label === 'update') {
            (parts.interval ||= []).push(t - last);
            last = t;
          }
          if (parts && label === 'want') requested.add(args[0]);
          try {
            const result = f.apply(this, args);
            if (parts && label === 'update' && Game.sceneName === 'battle') {
              peakBalls = Math.max(peakBalls, Scenes.battle.runtime()?.balls.length || 0);
            }
            if (label === 'create') wrap(result, 'buildHull', 'hull');
            return result;
          } finally {
            if (label !== 'want') probe(label, t);
            if (parts && label === 'batch') {
              const next = G.Ship3D.debug()?.buf.join('x');
              if (next && next !== buf) { buf = next; sizes.push(buf); }
            }
          }
        };
      }
      for (const name of ['sea', 'land', 'battle']) wrap(Scenes[name], 'update', 'update');
      wrap(Game, 'go', 'enter'); wrap(Game, 'newDay', 'day'); wrap(Game.renderer, 'draw', 'world');
      wrap(G.Ship3D, 'draw', 'ship'); wrap(G.Ship3D, 'endFrame', 'batch'); wrap(G.ShipModels, 'create', 'create');
      wrap(G.ShipModels, 'makeRig', 'rig'); wrap(G.TerrainArt, 'draw', 'trees'); wrap(G.Party, 'draw', 'party');
      wrap(G.Img, 'want', 'want');
      window.begin = name => {
        started = last = ms(); parts = {}; requested = new Set(); slow = [];
        peakBalls = 0;
        buf = G.Ship3D.debug()?.buf.join('x'); sizes = [buf];
        U.rng.setState(2222); Math.random = U.makeRng(779);
        if (name === 'sea') {
          s.loc = { mode: 'sea', lon: -25, lat: 32, heading: 0 };
          Game.go(name, { fresh: true }); Scenes.sea.takeCourse(0);
          const rt = Scenes.sea.runtime();
          // 날짜별 사건은 장기 시험에서 따로 검증한다. 측정 중에는 대화로 멈추지 않게 한다.
          rt.speed = 1; rt.tipScan = Infinity; rt.dayAcc = -100;
          rt.npcs = ['fluyt', 'junk', 'xebec'].map((type, i) => ({ id: 'p' + i, kind: 'merchant', n: 1,
            ships: [type], lon: -25 + (i - 1) * .8, lat: 33, heading: .2, spd: .2, life: 100, K: .4,
            nation: 'PT', zone: 'atlantic', awed: true }));
        } else if (name === 'battle') {
          const npc = G.qaFleet ? { kind: 'pirate', n: 7 }
            : { kind: 'pirate', n: 4, ships: ['lgalleon', 'frigate', 'carrack', 'dhow'] };
          Game.go(name, { npc });
          Scenes.battle.speed(G.qaFleet ? 2 : 3);
        } else {
          Game.go('land', { from: 0 });
          const rt = Scenes.land.runtime();
          s.loc.lon = rt.cam.lon = -60; s.loc.lat = rt.cam.lat = -9;
          Scenes.land.setSpeed(1); rt.dir = [1, 0]; rt.paused = false; rt.dayAcc = -100;
        }
        G.Pace.mark();
      };
      window.end = () => {
        const rt = Game.scene.runtime(), scene = Game.sceneName;
        const summary = {};
        for (const [key, a] of Object.entries(parts)) {
          a.sort((a, b) => a - b);
          const q = v => +a[Math.ceil(a.length * v) - 1].toFixed(2);
          summary[key] = { n: a.length, p50: q(.5), p95: q(.95), p99: q(.99), max: q(1),
            over50: a.filter(x => x > 50).length, over100: a.filter(x => x > 100).length };
        }
        parts = null;
        const ships = G.Ship3D.stats();
        return { scene, elapsed: Math.round(ms() - started), summary, slow, sizes, builds: ships.builds, types: ships.cachedTypes,
          failures: ships.failures, buffer: G.Ship3D.debug()?.buf, cache: G.Img.cacheStats(), requested: [...requested], lost: Game.renderer.lost,
          gl: Game.renderer.gl.getError(), day: s.day, position: [s.loc.lon, s.loc.lat], busy: G.UI.busy(),
          modal: G.UI.modalRoot().innerText.slice(0, 180), sim: rt?.simT, firstFire: rt?.firstFireT, seaArt: !!rt?.seaArt,
          loadout: scene === 'battle' ? G.qaFleet?.report() : null, peakBalls,
          moving: !!rt?.dir, crewDrawn: rt?.unitItems?.length };
      };
      const gl = Game.renderer.gl, ext = gl.getExtension('WEBGL_debug_renderer_info');
      return { version: Scenes.title.version, egg, year: s.date.y, prepared: G.Ship3D.debug(),
        device: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        width: gl.drawingBufferWidth, height: gl.drawingBufferHeight, res: s.settings.res, shadows: G.FX.ship3d.shadows,
        samples: G.FX.ship3d.supersample, battleArt: G.FX.water.surface.battleArt };
    }, { egg, year: Number(process.env.PROFILE_YEAR) || 0 });
    if (full && !baseline) assert(setup.prepared?.frames && setup.prepared.models, '출항 전 선종 준비');
    const scenes = [];
    for (let pass = 0; pass < 2; pass++) {
      for (const name of ['sea', 'battle', 'land']) {
        await p.evaluate(name => begin(name), name);
        if (full && name === 'battle') {
          await p.waitForFunction(() => {
            const fight = G.Scenes.battle.runtime();
            return fight.over || (fight.simT >= 24 && fight.firstFireT != null) || fight.simT >= 45 || G.UI.busy();
          }, null, { polling: 100, timeout: 45000 });
        } else await p.waitForTimeout(5000);
        const row = await p.evaluate(() => end());
        scenes.push(row);
        if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify({ setup, scenes, errors }, null, 2));
        console.log(pass, name, row.summary.interval, row.summary.warm, row.builds, row.crewDrawn, row.day);
        assert.equal(row.scene, name);
        assert(!row.busy, row.modal);
        assert(!row.lost && row.gl === 0 && row.summary.interval.n > 1);
        assert.deepEqual(row.failures, {});
        if (name === 'sea') assert(row.position[1] !== 32 || row.position[0] !== -25);
        if (name === 'battle') {
          assert(row.sim > 0);
          if (full) {
            assert.equal(row.loadout?.verified, 7);
            assert(row.peakBalls > 0, '포탄 표시 확인');
          }
          if (!baseline && setup.battleArt === 0) assert.equal(row.seaArt, false);
        }
        if (name === 'land') assert(row.crewDrawn && row.position[0] > -60);
      }
    }
    // 시간 측정을 마친 뒤에 모든 선종의 부품을 만들어 좌표와 법선이 유한한지 확인한다.
    const geometry = await p.evaluate(() => {
      let meshes = 0, values = 0;
      const invalid = {};
      for (const id of G.ShipModels.ids) {
        const model = G.Ship3D.buildInspection(id);
        try {
          model.root.traverse(o => {
            if (!o.isMesh) return;
            meshes++;
            const g = o.geometry;
            for (const key of ['position', 'normal', 'uv']) {
              const data = g.attributes[key]?.array;
              if (!data) continue;
              if (!data.every(Number.isFinite)) {
                const label = id + '.' + key;
                invalid[label] = (invalid[label] || 0) + data.filter(n => !Number.isFinite(n)).length;
              }
              values += data.length;
            }
            if (g.index && g.index.array.some(i => i >= g.attributes.position.count)) throw Error(id + ' 꼭짓점 번호 오류');
          });
        } finally { model.dispose(); }
      }
      return { models: G.ShipModels.ids.length, meshes, values, invalid };
    });
    console.log(geometry);
    if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify({ setup, scenes, geometry, errors }, null, 2));
    if (!baseline) assert.deepEqual(geometry.invalid, {});
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
