/* 같은 난수로 120번 새해를 맞아 항해사 명부와 초상 배정을 비교한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const crypto = require('node:crypto'), { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  try {
    const results = [];
    for (const single of [true, false]) {
      const p = await browser.newPage({ viewport: { width: 800, height: 450 } });
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
      await p.addInitScript(() => {
        const frame = requestAnimationFrame.bind(window);
        window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
        document.addEventListener('DOMContentLoaded', () => {
          G.Game.prepareRenderer = async () => true;
          G.Game.ensureRenderer = () => true;
        }, { once: true });
      });
      await p.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await p.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });
      const data = await p.evaluate(single => {
        const W = G.Wander, U = G.U;
        U.rng = U.makeRng(7815); Math.random = U.makeRng(2211);
        // 명부를 공유하지 않는 기존 단건 호출도 같은 순서로 실행한다.
        if (single) {
          const make = W.make, local = G.RegionFolk.make;
          W.make = opt => make(opt);
          G.RegionFolk.make = (zone, home) => local(zone, home);
        }
        const s = G.Game.state = G.State.newGame({ name: '세대 시험', nation: 'PT', job: 'explorer', age: 22,
          birth: { m: 4, d: 12 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
        const files = G.Img.file, years = [], snapshots = [];
        let calls = 0;
        G.Img.file = key => { calls++; return files(key); };
        for (let y = 1481; y <= 1600; y++) {
          s.date = { y, m: 1, d: 1 };
          calls = 0;
          const start = performance.now(), messages = W.newYear();
          const ms = +(performance.now() - start).toFixed(2);
          const mates = W.list();
          years.push({ y, ms, calls, size: mates.length });
          snapshots.push([U.rng.state(), messages, mates.map(m => [m.id, m.name, m.face, m.halfKey, m.home, m.sk]), s.wander.retiredFaces?.slice()]);
        }
        return { years, snapshots: JSON.stringify(snapshots) };
      }, single);
      assert.deepEqual(errors, []);
      const years = data.years, changes = years.filter(row => (row.y - 1480) % 30 === 0);
      const result = { single, hash: crypto.createHash('sha256').update(data.snapshots).digest('hex'),
        calls: years.reduce((n, row) => n + row.calls, 0), changes, errors };
      results.push(result);
      console.log(JSON.stringify(result));
      await p.close();
    }
    if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(results, null, 2));
    assert.equal(results[0].hash, results[1].hash, '소식·난수·항해사·초상 배정 일치');
    assert(results[1].calls < results[0].calls / 3, '같은 얼굴상·무릎상 조회 줄이기');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
