/* 파일판의 도움말을 실제 입력으로 열고 닫으며 메뉴 선택과 상태를 검사한다. */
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
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : frame(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title' && !G.Loader.shown());
    await page.getByRole('button', { name: 'New Voyage', exact: true }).click();
    const tip = page.locator('.ui-help-tip');
    async function shows(fragment) {
      await tip.waitFor({ state: 'visible' });
      assert((await tip.innerText()).includes(fragment), fragment);
      await page.waitForFunction(() => {
        const el = document.querySelector('.ui-help-tip'), r = el.getBoundingClientRect();
        return !el.hidden && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
      }, null, { timeout: 3000 });
    }
    const choice = (group, value) => page.locator('[data-g="' + group + '"][data-v="' + value + '"]');
    const explorer = choice('job', 'explorer'), soldier = choice('job', 'soldier');
    assert(!(await page.locator('.create').innerText()).includes('항해와 측량에 능하다'));
    await soldier.hover();
    await shows('포술과 사격술');
    assert.equal(await explorer.getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('Escape');
    assert(!(await tip.isVisible()));
    await soldier.focus();
    await shows('포술과 사격술');
    await page.keyboard.press('Enter');
    assert.equal(await soldier.getAttribute('aria-pressed'), 'true');
    await choice('diff', 'hell').click();
    assert(await page.locator('#hellrules').isVisible());
    await page.locator('#hellrules').click();
    assert(await page.locator('.modal-back .win').isVisible());
    await page.locator('.modal-back .foot button').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await choice('nat', 'NL').tap();
    const nationHelp = page.locator('.ui-help-button[aria-describedby="cr-nat-NL"]');
    await nationHelp.tap();
    await shows(await page.evaluate(() => G.NATIONS.NL.desc));
    await nationHelp.tap();
    assert(!(await tip.isVisible()));
    await page.locator('.ui-help-button[aria-describedby="cr-age-help"]').tap();
    await shows('나이 보너스');
    await page.locator('.cr-stat .ui-help-button').tap();
    await shows('어학 한도');
    assert(await page.locator('.create').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.evaluate(() => G.I18N.set('en', () => G.Game.go('create')));
    await explorer.focus();
    await shows('navigation');
    console.log('통과 · 제독 선택·도움말, 키보드, 세로 화면 터치, 영어');

    await page.setViewportSize({ width: 960, height: 540 });
    await page.evaluate(async () => {
      G.I18N.set('ko');
      await G.Game.ensureGeo();
      const s = G.State.newGame({ name: '항해 시험', nation: 'PT', job: 'explorer', age: 22, birth: { m: 4, d: 12 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.flags.prologue = true; s.settings.res = 0.35;
      G.Game.go('city', { cityId: 0, load: true });
    });
    await page.waitForFunction(() => !G.UI.busy() && !G.Scenes.city.isBusy() && !G.Loader.shown());
    const modal = page.locator('.modal-back .win');
    await page.evaluate(() => {
      const c = G.CITY_DATA[0], mk = G.Scenes.city.B.market;
      G.UI.cmdMenu('시장', '', mk.menu(c), { building: true, help: mk.help(c) });
    });
    await page.locator('.building-menu h3 .ui-help-button').tap();
    await shows('일마다 입고');
    assert(await page.locator('.building-menu .cmd .sub').filter({ hasText: '물건 값' }).isVisible());
    await page.evaluate(() => document.querySelector('.building-menu').remove());
    await page.evaluate(() => { G.Scenes.city.B.restaurant.choose(G.CITY_DATA[0]); });
    const dish = modal.locator('.choice').first();
    await dish.locator('.ui-help-button').tap();
    await shows(await dish.locator('.ui-help-source').textContent());
    assert(await dish.isVisible());
    assert.match(await dish.innerText(), /닢/);
    await page.keyboard.press('Escape');
    assert(!(await tip.isVisible()) && await dish.isVisible());
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'detached' });
    await page.evaluate(() => { G.Scenes.city.B.trade.buy(G.CITY_DATA[0]); });
    await modal.locator('.title .ui-help-button').tap();
    await shows('입하는 품목마다');
    assert(await modal.locator('.bpick').count() > 0);
    await modal.locator('.title .x').click();
    assert(!(await tip.isVisible()));
    for (const [building, action, selector, expected] of [
      ['harbor', 'supply', '.title', '식량·물·자재'],
      ['shipyard', 'buy', '.shipcard', '역사와 게임 설정'],
      ['home', 'storage', '.title', '소지품 칸'],
      ['library', 'shelf', '.title', '방향키로 고르고 Enter']
    ]) {
      await page.evaluate(([building, action]) => { G.Scenes.city.B[building][action](G.CITY_DATA[0]); }, [building, action]);
      await modal.locator(selector + ' .ui-help-button').first().tap();
      await shows(expected);
      await modal.locator('.title .x').click();
      await modal.waitFor({ state: 'detached' });
    }
    console.log('통과 · 식당·교역소·항구·조선소·보관함·도서관의 설명, 가격과 창 닫기');

    await page.evaluate(() => G.Game.go('battle', { npc: { kind: 'pirate', n: 2 } }));
    await page.locator('.ordpanel .ui-help-button').tap();
    await shows('함대 조타');
    assert(!(await page.locator('.ord-hint').isVisible()));
    await page.locator('.battle-chart .ui-help-button').tap();
    await shows('파란 점은 아군');
    await page.evaluate(() => { G.Scenes.battle._t().prizeHolds([{ type: 'carrack', crew: 20 }]); });
    await modal.locator('.title .ui-help-button').tap();
    await shows('Shift는 10씩');
    await modal.locator('[data-q="none"]').click();
    assert.equal(await modal.locator('.ph-take').first().innerText(), '0');
    await modal.locator('.foot button').click();
    await modal.waitFor({ state: 'detached' });
    await page.evaluate(() => { G.Games.duel({ name: '아토스', sprite: 'athos', style: 'thrust', str: 70, mar: 70, skill: 2 }, { place: 'deck' }); });
    const stance = page.locator('.st-option').first();
    await stance.locator('.ui-help-button').tap();
    await shows('받는 피해 +35%');
    assert(await stance.isVisible());
    await page.keyboard.press('Escape');
    assert(await stance.isVisible() && !(await tip.isVisible()));
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'detached' });
    await page.evaluate(() => { G.Games.landWar({ enemy: { name: '도적', kind: 'bandit', n: 20 }, party: 25, terr: 'grass' }); });
    await modal.locator('.title .ui-help-button').tap();
    await shows('적 부대를 누르면 목표');
    assert(await page.getByRole('button', { name: '전투 개시' }).isVisible());
    assert.deepEqual(errors, []);
    console.log('통과 · 해전·일기토·육상전, 페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
