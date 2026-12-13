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
    await page.getByRole('button', { name: 'Controls', exact: true }).click();
    await page.getByRole('button', { name: '플레이 가이드북', exact: true }).click();
    const book=page.locator('.gb-win');
    for (const [pageTitle, fragment] of [
      ['제독 만들기','선택 요약'],['직업과 난이도','지력 55'],['조선소','최대 포문'],
      ['교역소 — 구입 창','스무 날'],['일기토','받는 피해 +35%'],['육상전 — 명령','상성']
    ]) {
      const section = book.locator('.gb-sec').filter({hasText:new RegExp('^'+pageTitle+'$')}).first();
      await section.locator('xpath=ancestor::div[contains(@class,"gb-ch")][1]/b').click();
      await section.click();
      assert((await book.locator('.gb-page').innerText()).includes(fragment),pageTitle);
    }
    await book.locator('.title .x').click();
    await page.locator('.modal-back .win .title .x').click();
    await page.getByRole('button', { name: 'New Voyage', exact: true }).click();
    const drawer = page.locator('.create .selection-summary');
    const choice = (group, value) => page.locator('[data-g="' + group + '"][data-v="' + value + '"]');
    const explorer = choice('job', 'explorer'), soldier = choice('job', 'soldier');
    async function openDrawer(panel) {
      await panel.locator('summary').waitFor();
      if (!await panel.evaluate(el => el.open)) await panel.locator('summary').click();
      await panel.locator('.selection-description').waitFor();
    }
    async function chooseNote(panel, fragment) {
      const picker = panel.locator('select');
      const options = await picker.locator('option').allTextContents();
      const i = options.findIndex(label => label.includes(fragment));
      assert(i >= 0, fragment + ' — ' + options.join(', '));
      await picker.selectOption({index:i});
    }
    async function shows(panel, fragment) { assert((await panel.locator('.selection-description').innerText()).includes(fragment), fragment); }
    await soldier.hover(); await soldier.focus();
    assert(!(await drawer.evaluate(el=>el.open)) && !await page.locator('.ui-help-tip, .ui-help-button').count());
    await openDrawer(drawer); await shows(drawer,'나이 보너스');
    await chooseNote(drawer, '군인'); await shows(drawer, '포술과 사격술');
    assert.equal(await explorer.getAttribute('aria-pressed'), 'true');
    await soldier.click();
    assert(await drawer.evaluate(el=>el.open));
    await chooseNote(drawer,'현재 설정'); await shows(drawer,'군인');
    await choice('diff','hell').click();
    await page.locator('#hellrules').click();
    await page.locator('.modal-back .foot button').click();
    await page.setViewportSize({width:390,height:844});
    await choice('nat','NL').tap();
    await chooseNote(drawer,'현재 설정'); await shows(drawer, '어학 한도'); await shows(drawer,'청어잡이');
    await drawer.locator('summary').tap(); assert(!await drawer.evaluate(el=>el.open));
    await drawer.locator('summary').tap(); await shows(drawer,'나이 보너스');
    assert(await page.locator('.create').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.evaluate(()=>G.I18N.set('en',()=>G.Game.go('create')));
    await openDrawer(drawer); assert.equal(await drawer.locator('summary').innerText(),'Selection summary'); await explorer.hover(); await shows(drawer,'navigation');
    console.log('통과 · 제독 생성의 현재 설정·선택 미리보기·모바일·영어');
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
    const building = page.locator('.building-menu .selection-summary');
    await openDrawer(building); await shows(building, '일마다 입고');
    assert(await page.locator('.building-menu .cmd .sub').filter({hasText:'물건 값'}).isVisible());
    await page.evaluate(()=>document.querySelector('.building-menu').remove());
    await page.evaluate(()=>{G.Scenes.city.B.restaurant.choose(G.CITY_DATA[0]);});
    const panel=modal.locator('.selection-summary');
    const dish=modal.locator('.choice').first(), dishName=await dish.locator('b').innerText();
    await openDrawer(panel); await chooseNote(panel,dishName); await shows(panel, '대구');
    assert(await dish.isVisible() && /닢/.test(await dish.innerText()));
    await panel.locator('select').focus(); await page.keyboard.press('Escape');
    assert(await modal.isVisible() && !await panel.evaluate(el=>el.open));
    await page.keyboard.press('Escape'); await modal.waitFor({state:'detached'});
    for (const [building,action,expected] of [
      ['trade','buy','입하는 품목마다'],['harbor','supply','식량·물·자재'],
      ['home','storage','소지품 칸'],['library','shelf','방향키로 고르고 Enter']
    ]) {
      await page.evaluate(([b,a])=>{ G.Scenes.city.B[b][a](G.CITY_DATA[0]); },[building,action]);
      await openDrawer(panel); await shows(panel,expected);
      await modal.locator('.title .x').click();
      await modal.waitFor({state:'detached'});
    }
    await page.evaluate(()=>{G.Scenes.city.B.shipyard.buy(G.CITY_DATA[0]);});
    const gold=await page.evaluate(()=>G.Game.state.player.gold);
    await openDrawer(panel); await shows(panel,'최대 포문'); await shows(panel,'권장 여유자금');
    const card=modal.locator('.shipcard').nth(1);
    const ship=await card.getAttribute('data-summary-label');
    await card.tap(); await shows(panel,'최대 포문'); await shows(panel,'선실'); await shows(panel,ship);
    assert.equal(await panel.locator('select').inputValue(),ship);
    await panel.getByRole('button',{name:'선박 상세'}).click();
    await modal.locator('.shiphelp').waitFor();
    await modal.getByText('다른 배를 본다').click(); await modal.locator('.shipcard').first().waitFor();
    assert(await panel.evaluate(el=>el.open)); await shows(panel,ship);
    await modal.locator('.title .x').click();
    assert.equal(await page.evaluate(()=>G.Game.state.player.gold),gold);
    console.log('통과 · 식당·교역·보급·보관함·서가·선박 비교 및 상세 복귀');
    await page.evaluate(()=>G.Game.go('battle',{npc:{kind:'pirate',n:2}}));
    const orders=page.locator('.battle-command-column .selection-summary');
    await openDrawer(orders); await chooseNote(orders,'함대 명령'); await shows(orders,'함대 조타');
    await chooseNote(orders,'전장 해도'); await shows(orders,'파란 점은 아군');
    await page.evaluate(()=>{G.Scenes.battle._t().prizeHolds([{type:'carrack',crew:20}]);});
    await openDrawer(panel); await shows(panel,'Shift는 10씩');
    await modal.locator('[data-q="none"]').click(); assert.equal(await modal.locator('.ph-take').first().innerText(),'0');
    await modal.locator('.foot button').click();
    await page.evaluate(()=>{G.Games.duel({name:'아토스',sprite:'athos',style:'thrust',str:70,mar:70,skill:2},{place:'deck'});});
    await openDrawer(panel); await chooseNote(panel,'결사돌진'); await shows(panel,'받는 피해 +35%');
    assert(await page.locator('.st-option').first().isVisible());
    await panel.locator('select').focus(); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await modal.waitFor({state:'detached'});
    await page.evaluate(()=>{G.Games.landWar({enemy:{name:'도적',kind:'bandit',n:20},party:25,terr:'grass'});});
    await openDrawer(panel); await shows(panel,'적 부대를 누르면 목표');
    assert(await page.getByRole('button',{name:'전투 개시'}).isVisible());
    assert.deepEqual(errors, []);
    console.log('통과 · 해전·일기토·육상전, 페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
