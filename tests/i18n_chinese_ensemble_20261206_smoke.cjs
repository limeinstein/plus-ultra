/* 기함 선실의 합주·흥정 효과와 도움말을 중국어로 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const lang = process.env.LOGH_ENSEMBLE_LANG || 'zh-Hans';
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(lang => {
      localStorage.setItem('pu.lang', lang);
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    }, lang);
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(lang => G.Game.sceneName === 'title' && G.I18N.lang === lang, lang, { timeout: 120000 });
    const setup = await page.evaluate(async () => {
      const { Cabins: CB, R } = G;
      const s = G.Game.state = G.State.newGame({ name: 'Mara', nation: 'PT', job: 'explorer', age: 25,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 62, mar: 58, cha: 64 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      G.Scenes.title.exit();
      await G.Loader.hide();
      const c = G.CITY_DATA[0];
      s.loc = { mode: 'city', city: c.id, lon: c.lon, lat: c.lat };
      const type = Object.keys(G.SHIP).sort((a, b) => CB.slots({type:b}) - CB.slots({type:a}))[0];
      const ship = R.newShip(type, 'Gabriel');
      ship.fig = G.FIGUREHEADS.find(f => f.battle > 0 && !f.curse).id;
      s.fleet.ships = [ship]; s.fleet.crew = G.SHIP[type].crew[1]; s.fleet.cabinUid = null;
      s.player.gold = 350;
      const rooms = CB.rooms();
      for (let i = 1; i < rooms.length; i++) rooms[i] = 'hold';
      const ids = Object.keys(G.MATE).filter(id => !G.MATE[id].noWander).slice(0, 7);
      s.mates = ids.map((id, i) => ({ id, loyal: 80, role: 'none',
        sk: i >= 5 ? { cook: 3, speech: 2 } : { music: 3, speech: 1 } }));
      s.mates.forEach((m, i) => {
        const cook = i >= 5;
        const room = cook ? i + 4 : i + 1;
        rooms[room] = i === 5 ? 'galley' : i === 6 ? 'mess' : 'musicroom';
        CB.place(m, room);
      });
      const buff = CB.ensembleBuff(true);
      const result = { mult: buff.mult, figure: buff.fig, kitchen: CB.kitchenLink(), deals: CB.musicDeals().p,
        rooms: CB.roomGroups('musicroom'), members: s.mates.map(m => [m.id, m.room, R.mateSkill(m, 'music')]) };
      G.CabinView.open().catch(console.error);
      return result;
    });
    assert.equal(setup.mult, 2.7, JSON.stringify(setup));
    assert.equal(setup.figure, 1.5);
    assert.equal(setup.kitchen, true);
    assert.ok(setup.deals > 0);
    const modal = page.locator('.modal-back:has(.cb-totals)').last();
    await modal.locator('.cb-totals').waitFor({ timeout: 25000 });
    const report = await modal.evaluate(el => ({
      text: el.innerText,
      tips: [...el.querySelectorAll('[title]')].map(e => e.title)
    }));
    for (const line of [report.text, ...report.tips]) assert.doesNotMatch(line, /[가-힣]/);
    assert.match(report.text, /[乐樂][队隊].*×2\.7/);
    assert.match(report.text, /[议議][价價]成功率/);
    assert.ok(report.tips.some(text => /船首像×1\.5/.test(text)));
    await modal.locator('.title .x').click();
    await modal.waitFor({ state: 'hidden', timeout: 25000 });
    assert.deepEqual(errors, []);
    console.log(lang + ' · 기함 음악실 5인 합주 · 식당 · 선실 도움말 · 콘솔 오류 0');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
