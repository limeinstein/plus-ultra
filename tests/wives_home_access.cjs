/* 현지 부인의 집에서 금고·소지품·보관함을 열고 자택과 같은 내역인지 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push([m.text(), m.location().url]); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 120000 });
    const houses = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({ name: '집 시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.flags.prologue = true;
      s.settings.res = 0.35;
      const maid = G.MAIDS.find(m => m.city !== s.player.home && G.CITY_DATA[m.city]?.port);
      const mate = G.MATES.find(m => m.g === 'f' && !m.noWander && !G.MAID[m.id]);
      Object.assign(s.player, { wife: 'm_lis', gold: 3000, bank: 500, items: [{ id: 'compass' }], storage: [],
        wives2: [maid, mate].map((m, i) => ({ id: m.id, kind: i ? 'mate' : 'maid', city: maid.city,
          house: true, aboard: false, wed: s.day, tryDay: s.day, no: i + 2 })) });
      // 입장 연출과 무작위 가족 사건만 건너뛰고 실제 메뉴와 입력창을 쓴다.
      G.Town.focusOn = G.UI.say = G.Scenes.city.findInside = G.FamEv.homeDay = G.FamEv.homeReturn = async () => {};
      G.WifeFeud.pending = () => false;
      G.Game.go('city', { cityId: maid.city, load: true });
      return G.Scenes.city.buildings(G.CITY_DATA[maid.city]).filter(b => b.kind === 'house2').map(b => b.name);
    });
    assert.equal(houses.length, 2);
    const ready = kind => page.waitForFunction(k => !G.Scenes.city.isBusy() && !G.UI.busy() &&
      (G.Scenes.city.current()?.kind || '') === k && !!document.querySelector('.cmdmenu .cmd'), kind, { timeout: 45000 });
    const command = label => page.locator('.cmdmenu .cmd').filter({ has: page.getByText(label, { exact: true }) });
    const money = () => page.evaluate(() => [G.Game.state.player.gold, G.Game.state.player.bank]);
    async function bank(action, n) {
      await command('금고').click();
      await page.locator('.choices .choice').filter({ hasText: action }).click();
      await page.locator('.win .nfield').fill(String(n));
      await page.locator('.win .nfield').press('Enter');
      await ready('house2');
    }
    await ready('');
    await command(houses[0]).click();
    await ready('house2');
    await bank('맡긴다', 1000);
    assert.deepEqual(await money(), [2000, 1500]);
    assert.match(await command('금고').innerText(), /1,500닢/);
    await command('소지품').click();
    await page.locator('.notebook-win[data-tab="items"] .items-tbl').waitFor();
    assert((await page.locator('.items-tbl').innerText()).includes(await page.evaluate(() => G.ITEM.compass.name)));
    await page.keyboard.press('Escape');
    await ready('house2');
    await command('보관함').click();
    await page.locator('.st-p [data-st="0"]').click();
    await page.locator('.st-s [data-tk="0"]').waitFor();
    await page.keyboard.press('Escape');
    await ready('house2');
    assert.match(await command('소지품').innerText(), /0\/40/);
    assert.match(await command('보관함').innerText(), /맡긴 물건 1점/);
    await command('집을 나온다').click();
    await ready('');
    await command(houses[1]).click();
    await ready('house2');
    assert.match(await command('금고').innerText(), /1,500닢/);
    assert.equal(await command('함께 항해에 나선다').count(), 1);
    await bank('찾는다', 300);
    assert.deepEqual(await money(), [2300, 1200]);
    await command('보관함').click();
    await page.locator('.st-s [data-tk="0"]').click();
    await page.locator('.st-p [data-st="0"]').waitFor();
    await page.keyboard.press('Escape');
    await ready('house2');
    const result = await page.evaluate(() => {
      const s = G.Game.state, p = G.State.deserialize(G.State.serialize()).player;
      const home = G.Scenes.city.B.home.menu(G.CITY_DATA[s.player.home]).filter(Boolean);
      return [p.gold, p.bank, p.items.map(x => x.id), p.storage.length, home.find(m => m.label === '금고').sub];
    });
    assert.deepEqual(result, [2300, 1200, ['compass'], 0, '1,200닢']);
    assert.deepEqual(errors, []);
    console.log('부인의 집 두 곳에서 금고 입출금·소지품 확인·보관함 이동, 자택 잔액과 저장 복원 통과. 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
