/* 실제 첫 화면의 파일 선택 창으로 해적왕 원정 직후와 1600년 일지를 각각 새 브라우저 저장소에서 연다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const dir = path.resolve(process.env.OUT || 'artifacts/qa-travel-1480-1600/pirate-king-hc');
(async () => {
  const report = JSON.parse(fs.readFileSync(path.join(dir, '01.json'), 'utf8'));
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--allow-file-access-from-files',
    '--use-angle=d3d11', '--enable-gpu'] });
  const opened = [];
  try {
    for (const year of [1520, 1600]) {
      const file = 'PirateKing-' + year + '.json', errors = [];
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      try {
        page.setDefaultTimeout(120000);
        page.on('pageerror', e => errors.push(e.stack));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url); });
        await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
        await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());
        await page.evaluate(() => { G.Scenes.title.loadMenu(); });
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'),
          page.getByText('파일에서 불러오기', { exact: false }).last().click()]);
        await chooser.setFiles(path.join(dir, file));
        await page.waitForFunction(() => G.Game.sceneName === 'city' && !G.Loader.shown() && !G.Img.busy());
        const r = await page.evaluate(() => {
          const { Game, Achieve, Lair } = G, s = Game.state, f = s.fleet;
          return { date: G.U.dateNum(s.date), city: G.CITY_DATA[s.loc.city].name, name: s.player.name,
            generation: s.player.generation || 1, won: s.stats.wins,
            awarded: s.achv.pirateking?.d, done: Achieve.done('pirateking') && Achieve.progress(Achieve.get('pirateking')).done,
            secured: Lair.securedCount(), history: Lair.st().kings || [],
            held: Lair.list().filter(d => Lair.held(d.zone) && s.known.includes(d.id) &&
              G.CITY_DATA[d.id]?.name === d.place && Lair.st().beat[d.zone] === 2 &&
              new Set(Lair.st().kills[d.zone]).size === 3).map(d => d.place),
            crew: f.crew, ships: f.ships.map(b => ({ type: b.type, hp: b.hp === b.maxHp, crew: b.crewMax,
              guns: b.guns, ports: b.ports, max: G.SHIP[b.type].ports, rig: b.rig, fig: b.fig })),
            load: G.R.fleetCap(), gl: Game.renderer.gl.getError() };
        });
        assert.deepEqual(errors, []);
        assert(r.done && r.won >= 35 && r.load > 0 && !r.gl);
        assert.equal(r.awarded, year === 1520 ? report.king.achieved : report.successorKings[1].achieved);
        assert.equal(r.secured, 7);
        if (year === 1600) {
          assert.deepEqual(r.history, report.king.history);
          assert(r.won >= 105);
        }
        assert.deepEqual(r.held, report.king.ports);
        assert.equal(r.date, year === 1520 ? r.awarded : 16000101);
        if (year === 1520) assert.equal(r.name, '이강희');
        assert.equal(r.generation, year === 1520 ? 1 : 3);
        assert.equal(r.ships.length, 7);
        assert.equal(r.crew, r.ships.reduce((sum, b) => sum + b.crew, 0));
        for (const b of r.ships) {
          assert.equal(b.type, year === 1520 ? 'galleon' : 'lgalleon');
          assert(b.hp && b.guns.n === b.ports && b.ports === b.max && b.guns.type === 'hcannon' &&
            b.guns.ammo === 'heavy' && b.rig === 3 && b.fig === 'michael');
        }
        opened.push({ file, ...r, errors });
        console.log(file, r.name, r.date, r.awarded, r.held.length, r.crew, errors);
      } finally { await page.close(); }
    }
    fs.writeFileSync(path.join(dir, 'reload.json'), JSON.stringify(opened, null, 2));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
