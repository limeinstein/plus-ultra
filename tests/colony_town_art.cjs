/* 개척지 성장·나라별 거리·실내와 총독부 문을 통한 입장을 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
    await page.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    const counts = await page.evaluate(async () => {
      const C = G.Scenes.city, I = G.Img, co = G.Colony;
      const nation = G.NATIONS.KR, languages = [];
      languages[nation.lang] = 5;
      const s = G.Game.state = G.State.newGame({ name: '한솔', nation: 'KR', byNation: true, age: 25,
        birth: { m: 1, d: 1 }, st: {}, sk: {}, lg: languages });
      s.player.look = nation.look.m;
      s.settings.res = 0.35;
      const e = { id: 1000, name: '새 포구', gov: true };
      s.colony = { list: [e] };
      function eq(actual, expected) {
        if (actual !== expected) throw Error([e.key, e.stage, actual, expected].join(' / '));
      }
      const checked = new Set(), rooms = new Set(), fronts = new Set(), shores = new Set();
      for (const site of co.sites()) {
        e.key = site.key; e.nat = site.nat;
        for (let stage = 0; stage <= 4; stage++) {
          e.stage = stage;
          const c = co.sync(e);
          const bg = 'backgrounds/colonies/' + (stage === 0 ? 'shore_pioneer' :
            stage >= 3 ? 'town_' + site.nat : 'shore_' + site.shore);
          eq(I.pick(I.chain.bg(c)), bg);
          eq(I.pick(C.viewKeys(c)), bg);
          shores.add(bg);
        }
        if (checked.has(site.nat)) continue;
        checked.add(site.nat);
        const c = G.CITY_DATA[e.id], town = await G.Town.open(c, C.buildings(c));
        eq(town.bg, I.get(c.bgKey));
        const art = G.COLONY_ART[site.nat];
        for (const kind of new Set(['govhall', 'inspector', 'harbor', 'trade', 'inn', art.building])) {
          const name = kind === 'govhall' ? 'govhall_' + site.nat :
            kind === art.building ? site.nat + '_' + kind : kind;
          const front = kind === 'govhall' && site.nat === 'ES' ? 'exterior-styles/espana/govhall' : 'exteriors/front/colonies/' + name;
          const it = G.Town.item(kind);
          eq(it.artKey, front);
          eq(it.door.cx, G.EXT_DOORS[front][0]);
          eq(it.door.foot, G.EXT_DOORS[front][1]);
          const B = C.B[kind], paint = typeof B.paint === 'function' ? B.paint(c) : B.paint || kind;
          const variant = B.variant ? B.variant(c) : '';
          const chain = C.interiorKeys(paint, c, variant);
          const room = 'interiors/colonies/' + name;
          eq(I.pick(chain), room);
          await I.preload([chain], 15000);
          eq(I.get(room).naturalWidth, 1536);
          fronts.add(front); rooms.add(room);
        }
      }
      e.key = 'jinzhou'; e.nat = 'KR'; e.stage = 4; co.apply();
      G.Game.go('city', { cityId: e.id, load: true });
      return [checked.size, shores.size, fronts.size, rooms.size];
    });
    assert.deepEqual(counts, [7, 11, 18, 18]);
    await page.waitForFunction(() => G.Town.active() && !G.Scenes.city.isBusy() && G.Town.city().colonyNation === 'KR', null, {timeout: 60000});
    await page.evaluate(() => {
      const it = G.Town.lookAt('govhall'), st = G.Town.runtime();
      st.cam = st.camTo;
      st.hero.x = it.x + it.w * it.door.cx;
      G.Town.update(1/30);
    });
    async function capture(name) {
      if (!process.env.COLONY_SHOTS) return;
      await page.waitForFunction(() => !G.Img.busy(), null, { timeout: 60000 });
      const missing = await page.evaluate(() => G.Img.list('').filter(k =>
        !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]));
      assert.deepEqual(missing, []);
      fs.mkdirSync(process.env.COLONY_SHOTS, { recursive: true });
      await page.screenshot({ path: path.join(process.env.COLONY_SHOTS, name + '.png') });
    }
    await capture('joseon-street');
    await page.evaluate(() => { G.Scenes.city.visit('govhall'); });
    await page.waitForFunction(() => {
      const C = G.Scenes.city, c = C.city();
      return C.current()?.kind === 'govhall' && G.Town.hidden() &&
        G.Game._sceneSrc && G.Img.get('interiors/colonies/govhall_KR') &&
        G.Game._sceneSrc === C.interior('palace', c, C.B.govhall.variant(c));
    }, null, { timeout: 45000 });
    await capture('joseon-office');
    assert.deepEqual(errors, []);
    console.log('후보지 31곳의 5단계, 배경 11장, 7개국 외관·실내 18쌍과 조선 총독부 입장 통과. 콘솔 오류 0.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
