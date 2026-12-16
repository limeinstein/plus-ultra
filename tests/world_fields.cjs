/* 파일판에서 해안·강 전체와 작업자 대체 경로, 지도 설정·계절 변경을 검사한다.
   node tests/world_fields.cjs */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

// 0.412의 원래 거리 변환으로 만든 4096×2048 지도와 육지 판정 전체.
const original = {
  texture: 'a54a786bed85eab26d1b90b6e9916466f9323af10b85765ba3209976fd74e4f4',
  mask: '85d3aeb94d656bac96801fe3df4355cefd6c1c7d1fd956ac1ff44cf6c2f43366',
  mouths: 60
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-gl=swiftshader', '--no-sandbox',
    '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 450 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => 0;
      window.mapWorkers = { results: 0, closed: 0 };
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          this.addEventListener('message', e => {
            if (e.data?.texture && e.data?.land) { this.map = true; mapWorkers.results++; }
          });
        }
        terminate() { if (this.map) mapWorkers.closed++; super.terminate(); }
      };
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href,
      { waitUntil: 'domcontentloaded', timeout: 120000 });
    const result = await page.evaluate(async () => {
      const { Geo, Game } = G;
      async function sha(data) {
        const bytes = await crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
      }
      async function fields() {
        return { texture: await sha(Geo.geoTexture()), mask: await sha(Geo.landMask), mouths: Geo.mouths };
      }
      await Promise.all([Game.ensureGeo(), Game.ensureGeo()]);
      const worker = await fields(), WorkerClass = window.Worker;
      let blocked = 0;
      try {
        window.Worker = class { constructor() { blocked++; throw Error('작업자를 쓸 수 없는 환경'); } };
        Geo.ready = false;
        await Geo.initAsync();
      } finally { window.Worker = WorkerClass; }
      const fallback = await fields();
      Geo.init();
      const direct = await fields();

      // 역투영은 예전처럼 최대 12단계까지 계산한다. 첫 높이를 다시 읽지 않아도 같은 좌표여야 한다.
      const t = G.Terrain, lift = t.lift;
      const points = [];
      for (let y = -80; y <= 80; y += 2) {
        for (let x = -180; x < 180; x += 2) points.push([x + .25, y + .125]);
      }
      const projection = { points: points.length, old: 0, current: 0, mismatches: 0 };
      let phase = 'old';
      try {
        t.lift = (x, y) => { projection[phase]++; return lift(x, y); };
        t.invalidateProjection();
        const expected = points.map(([lon, lat]) => {
          let y = lat;
          if (t.lift(lon, lat) > 0) for (let i = 0; i < 12; i++) y += (lat - t.lift(lon, y) - y) * .65;
          return y;
        });
        phase = 'current';
        t.invalidateProjection();
        points.forEach(([lon, lat], i) => {
          const [x,y] = t.unproject(lon, lat);
          if (x !== lon || y !== expected[i]) projection.mismatches++;
        });
      } finally { t.lift = lift; t.invalidateProjection(); }

      // 그림 명령만 세어 설정을 바꾼 바로 그 화면에서 앞판을 다시 만드는지 본다.
      const r = Object.create(G.WorldRenderer.prototype);
      Object.assign(r, { canvas: { width: 800, height: 450 }, caches: [null, null], maxTex: 4096,
        stats: { full: 0, strips: 0, swaps: 0 }, _newCache(w, h) { return { w, h }; }, _renderStrip() {} });
      const view = { lon: -9, lat: 38, quality: 1, zoom: 220, cssWidth: 800 };
      const draw = () => r._ensureCache(view, 800, 450, view.zoom);
      const date = { y: 1480, m: 1, d: 2 }, state = Game.state, bed = G.FX.terrainWorld.fresh.bed, old = bed[0];
      let pending, refreshed;
      try {
        Game.state = { date };
        draw(); draw();
        bed[0] = old + .01; draw(); draw();
        bed[0] = old; draw();
        const key = r.caches[0].key;
        date.m++;
        pending = draw().key === key && !!r.job;
        for (let i = 0; i < 20 && r.job; i++) draw();
        refreshed = r.caches[0].key !== key && r.prepared(view);
      } finally { bed[0] = old; Game.state = state; }
      return { worker, fallback, direct, workers: mapWorkers, blocked, projection, stats: r.stats, pending, refreshed };
    });
    for (const key of ['worker', 'fallback', 'direct']) assert.deepEqual(result[key], original, key);
    assert.deepEqual(result.workers, { results: 1, closed: 1 });
    assert.equal(result.blocked, 1);
    assert.equal(result.projection.mismatches, 0);
    assert(result.projection.current < result.projection.old);
    assert.equal(result.stats.full, 3);
    assert(result.pending && result.refreshed && result.stats.swaps === 1);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ ...result, errors }));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
