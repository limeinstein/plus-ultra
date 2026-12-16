/* 제보 #254. 도시별 특산·출자품, 고려 청자의 거래·저장·도감 그림을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const url = file => pathToFileURL(path.resolve(__dirname, '..', file)).href;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, locale: 'ko-KR' });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(url('index.html'), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });
    const result = await page.evaluate(async () => {
      const R = G.R, st = G.State;
      const s = G.Game.state = st.newGame({
        name: '청자', nation: 'JP', job: 'merchant', age: 30, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal'
      });
      s.settings.res = 0.35;
      s.settings.autosave = false;
      s.player.gold = 100000;
      const check = (ok, msg) => { if (!ok) throw Error(msg); };
      const planned = {
        3: 'coal timber', 7: 'wool faience', 18: 'wheat horses', 23: 'beef linen', 30: 'leathergoods rice',
        34: 'sugar wheat', 42: 'woolcloth horses', 48: 'dairy woolcloth', 53: 'jewelry art', 65: 'wool silk',
        67: 'iron horses', 75: 'wine silk', 97: 'sugar timber', 103: 'fish musk', 108: 'copper fish',
        112: 'leathergoods iron', 120: 'silkraw leathergoods', 179: 'silkraw fur', 190: 'dye silver',
        227: 'salt silver', 228: 'tin beans', 321: 'hides dairy', 337: 'musk hemp', 340: 'beef leathergoods',
        345: 'cotton ginger'
      };
      const cities = G.CITY_DATA.filter(c => R.facilities(c).trade && c.founded < G.BALANCE.eraEnd.y);
      for (const year of [1480, 1501, 1510, 1571, 1600, 1668, 1700]) {
        s.date.y = year;
        cities.filter(c => R.cityExists(c)).forEach(c => {
          const base = R.cityGoods(c, 0), full = R.cityGoods(c, 4);
          check(full.every(id => G.GOOD[id]) && new Set(full).size === base.length + 2, c.name + ' 누락·중복');
          if (c.region === 1) check(!full.some(id => id === 'rice' || id === 'olive'), c.name + ' 북유럽');
          if (c.nation === '조선') check(!full.some(id => id === 'palmoil' || id === 'porcelain'), c.name + ' 조선');
          if (planned[c.id]) check(full.slice(-2).join(' ') === planned[c.id], c.name + ' 출자');
          for (let lv = 0; lv <= 5; lv++) {
            const iv = R.invest(c.id);
            iv.amt = R.investLevels(c.id)[lv]; iv.earnedLv = 0;
            const expected = full.slice(0, base.length + Math.floor(lv / 2)).join();
            check(R.cityGoods(c, lv).join() === expected && R.cityGoods(c).join() === expected, c.name + ' ' + lv + '등급');
          }
        });
      }
      check(cities.filter(c => R.cityGoods(c, 5).includes('celadon')).map(c => c.id).join() === '190,227', '청자 산지');
      check(R.city(174).goods.includes('porcelain') && R.isRelay(R.city(191), 'porcelain'), '중국 도자기 산지·중계');
      check(R.city(0).goods.includes('olive') && R.city(98).goods.includes('palmoil') && R.city(12).goods.includes('coral'), '기존 산지');
      check(G.GOOD.celadon.idx === G.GOOD.p_poppyseed.idx + 1 && G.GOOD.celadon.p === G.GOOD.porcelain.p, '청자 순번·기준값');
      check(G.Img.pick(G.Img.chain.good(G.GOOD.celadon)) === 'goods/celadon', '청자 그림');
      s.invest = {}; s.date.y = 1480;
      const old = JSON.parse(st.serialize());
      old.tradeGoodsVersion = 1;
      old.ledger = { 190: { t: 0, b: { porcelain: 75, herbs: 42 }, s: [11] }, 67: { t: 0, b: { rice: 6 }, s: [] } };
      old.ledger[18] = { t: 0, b: { wine: 15 }, s: [20, 10] };
      old.fleet.cargo = { porcelain: { from: 190, cost: 75, q: 3, d: 0, lots: { 190: { q: 3, cost: 75 } } } };
      old.squads = { list: [{ route: { a: 190, ga: 'porcelain', b: 67, gb: 'rice' }, at: { cargo: { g: 'porcelain' } } }] };
      const back = st.deserialize(JSON.stringify(old)), q = back.squads.list[0];
      check(back.ledger[190].b.herbs === 42 && !back.ledger[190].b.porcelain && !back.ledger[67].b.rice, '시세 수첩');
      check(back.ledger[18].s.join() === '20,10', '출자 전 시세 보존');
      check(JSON.stringify(back.fleet.cargo) === JSON.stringify(old.fleet.cargo), '기존 화물');
      check(q.route.ga === 'celadon' && q.route.gb === 'iron' && q.at.cargo.g === 'porcelain', '상선대 항로와 화물');
      G.Ledger.record(R.city(190));
      check(G.Ledger.bestBuy('celadon').city === 190, '청자 시세');
      await G.Game.ensureGeo();
      const c = R.city(190);
      s.wangMoon = { met: 1, korea: 0, cool: s.day + 1 }; // 한양 입항 사건은 다음 날부터
      s.loc = { mode: 'city', city: c.id, lon: c.lon, lat: c.lat };
      G.Game.go('city', { cityId: c.id, load: true });
      return { cities: cities.length, changed: Object.keys(planned).length };
    });
    await page.waitForFunction(() => G.Game.sceneName === 'city' && !G.Scenes.city.isBusy() && !G.UI.busy(), null,
      { polling: 100, timeout: 60000 }).catch(async e => {
        console.error(errors, await page.evaluate(() => [G.Game.sceneName, document.body.innerText.slice(-400)]));
        throw e;
      });
    const row = page.locator('tr.click[data-id="celadon"]');
    const trade = async (side, city, qty) => {
      await page.evaluate(({ side, city }) => { G.Scenes.city.B.trade[side](G.R.city(city)); }, { side, city });
      await row.waitFor();
      assert.match(await row.innerText(), /고려 청자/);
      const image = await row.locator('img').evaluate(async el => { await el.decode(); return [el.naturalWidth, el.naturalHeight, el.src]; });
      assert.deepEqual(image.slice(0, 2), [192, 192]);
      assert.match(image[2], /goods\/celadon\.webp/);
      await row.locator('td').nth(1).click();
      await page.locator('.nfield').fill(String(qty));
      await page.getByRole('button', { name: '결정', exact: true }).click();
      await row.waitFor();
      await page.keyboard.press('Escape');
      await row.waitFor({ state: 'detached' });
    };
    await trade('buy', 190, 3);
    const bought = await page.evaluate(() => {
      const initial = G.Game.state.fleet.cargo.celadon;
      G.Game.state = G.State.deserialize(G.State.serialize());
      const s = G.Game.state;
      return [initial.q, s.fleet.cargo.celadon.q, s.fleet.cargo.celadon.from, s.ledger[190].b.celadon > 0, s.player.gold];
    });
    assert.deepEqual(bought.slice(0, 4), [3, 3, 190, true]);
    await trade('sell', 0, 2);
    assert.deepEqual(await page.evaluate(before => [G.Game.state.fleet.cargo.celadon.q, G.Game.state.player.gold > before], bought[4]), [1, true]);
    await page.goto(url('catalog.html') + '?view=assets#goods', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.locator('#q').fill('고려 청자');
    await page.locator('.card').filter({ hasText: '고려 청자' }).first().click();
    assert.equal(await page.locator('#dTitle').innerText(), '고려 청자');
    await page.locator('#dHero canvas, #dHero img').first().waitFor();
    assert.equal(await page.evaluate(() => G.Img.pick(G.Img.chain.good(G.GOOD.celadon))), 'goods/celadon');
    assert.deepEqual(errors, []);
    console.log('통과', result, '고려 청자 매입·저장·매각, 옛 화물과 항로, 도감, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
