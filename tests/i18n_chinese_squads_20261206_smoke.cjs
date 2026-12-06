/* 상선대와 해적단을 실제 본부에서 꾸리고 중국어 글을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const lang = process.env.LOGH_SQUADS_LANG || 'zh-Hans';
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(lang => {
      localStorage.setItem('pu.lang', lang);
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : raf(callback);
    }, lang);
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 250000 });
    await page.waitForFunction(lang => G.Game.sceneName === 'title' && G.I18N.lang === lang, lang, { timeout: 250000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const R = G.R, SQ = G.Squads;
      const s = G.Game.state = G.State.newGame({ name: 'Mara', nation: 'PT', job: 'explorer', age: 30,
        birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.date = { y: 1520, m: 5, d: 1 };
      s.settings.res = 0.35;
      G.Lair._hold('med');
      const c = G.CITY_DATA[G.Lair.data('med').id];
      s.loc = { mode: 'city', city: c.id, lon: c.lon, lat: c.lat };
      s.known = [0, 1, 2, 3, 4, 5, 6, c.id];
      s.fleet.ships = [s.fleet.ships[0], R.newShip('caravel', 'Luz'), R.newShip('lcaravel', 'Mar'), R.newShip('hulk', 'Céu'), R.newShip('cog', 'Rosa')];
      s.fleet.ships[0].name = 'Vento';
      s.fleet.crew = R.crewMax();
      s.player.gold = 3000000;
      s.player.bank = 0;
      const want = G.MATES.filter(m => m.y[0] <= 1520 && m.y[1] >= 1525 && !m.eventOnly && m.id !== 'rocco' && G.Frontier.mateReady(m,1520)).slice(0,6);
      want.forEach(m => s.mates.push({ id: m.id, role: 'none', joined: s.day, loyal: 80 }));
      SQ.st().vault[c.id] = 10000;
      SQ.st().crewWaiting = { [c.id]: 20 };
      window.__squadToasts = [];
      const toast = G.UI.toast;
      G.UI.toast = (text, ...rest) => { window.__squadToasts.push(G.I18N.tx(text)); return toast(text, ...rest); };
      SQ.menuItem(c).onClick().catch(console.error);
    });
    const results = {};
    const box = () => page.locator('.modal-back').last();
    const note = async (tag, panel = box()) => {
      await panel.waitFor({ timeout: 25000 });
      results[tag] = await panel.evaluate(el => {
        const texts = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let node; (node = walker.nextNode());) {
          if (node.parentElement?.closest('style,script,input')) continue;
          if (/[가-힣⟦⟧]/.test(node.nodeValue)) texts.push(node.nodeValue.trim());
        }
        for (const item of el.querySelectorAll('[aria-label],[title]')) {
          for (const attr of ['aria-label','title']) {
            const text = item.getAttribute(attr);
            if (text && /[가-힣⟦⟧]/.test(text)) texts.push(text);
          }
        }
        return [...new Set(texts)].filter(Boolean);
      });

    };
    const tr = text => page.evaluate(text => G.I18N.tx(text), text);
    const choose = async text => box().locator('.choice').filter({ hasText: await tr(text) }).first().click({ timeout: 25000 });
    const foot = async text => box().locator('.foot').getByRole('button', { name: await tr(text), exact: true }).click({ timeout: 25000 });
    async function selectFleet() {
      const panel = box();
      for (let i = 0; i < 3; i++) {
        await panel.locator('input[data-s]').nth(i).check();
        await panel.locator('input[data-m]').nth(i).check();
      }
    }
    await note('headquarters');
    await choose('새 상선대를 꾸린다');
    await box().locator('input[data-s]').first().waitFor({ timeout: 25000 });
    await note('formEmpty');
    await selectFleet();
    await note('formReady');
    await foot('꾸린다');
    const firstMateConfirm = box().getByText(await tr('부관도 함대와 함께 떠납니다. 그래도 꾸리겠습니까?'), { exact: true });
    if (await firstMateConfirm.isVisible()) { await note('firstMate'); await foot('꾸린다'); }
    for (const stage of ['departure','arrival','outbound','return']) {
      const panel = box();
      await panel.locator('.choice:not(.dis)').first().waitFor({ timeout: 25000 });
      await note(stage);
      await panel.locator('.choice:not(.dis)').first().click({ timeout: 25000 });
    }
    const q = await page.evaluate(() => G.Squads.list()[0]);
    assert.ok(q?.route, '항로를 가진 상선대');
    await note('headquartersWithSquad');
    await choose(q.name);
    await box().locator('.foot').waitFor({ timeout: 25000 });
    await note('detail');
    await foot('적립금을 채운다');
    await box().locator('.nfield').waitFor({ timeout: 25000 });
    await note('fund');
    await foot('결정');
    await foot('해산한다');
    await note('disbandConfirm');
    await foot('해산한다');
    await note('disbandResult');
    await foot('확인');
    await note('headquartersAfterDisband');
    assert.equal(await page.evaluate(() => G.Squads.list().length),0,'해산 완료');
    const before = await page.evaluate(() => {
      const s = G.Game.state, c = G.CITY_DATA[s.loc.city];
      s.fleet.crew = G.R.crewMax() - 10;
      return { crew: s.fleet.crew, waiting: G.Squads.waitingCrew(c.id), gold: s.player.gold, vault: G.Squads.vault(c.id) };
    });
    assert.ok(before.waiting >= 5);
    await choose('본부 금고에서 꺼낸다');
    await note('withdraw');
    await box().locator('.nfield').fill('1000');
    await foot('결정');
    await page.waitForFunction(gold => G.Game.state.player.gold === gold + 1000, before.gold);
    await choose('본부 금고에 넣는다');
    await note('deposit');
    await box().locator('.nfield').fill('350');
    await foot('결정');
    await page.waitForFunction(gold => G.Game.state.player.gold === gold + 650, before.gold);
    await choose('대기 선원을 태운다');
    await note('board');
    await box().locator('.nfield').fill('5');
    await foot('결정');
    const after = await page.evaluate(() => {
      const s = G.Game.state, city = s.loc.city;
      return { crew: s.fleet.crew, waiting: G.Squads.waitingCrew(city), vault: G.Squads.vault(city) };
    });
    assert.deepEqual(after, { crew: before.crew + 5, waiting: before.waiting - 5, vault: before.vault - 650 });
    await choose('새 해적단을 꾸린다');
    await selectFleet();
    await note('pirateForm');
    await foot('꾸린다');
    if (await firstMateConfirm.isVisible()) await foot('꾸린다');
    const speech = page.locator('.dialog-speech').last();
    await speech.waitFor({ timeout: 25000 });
    for (let i = 1; i <= 6 && await speech.isVisible(); i++) {
      await note('pirateSpeech' + i, box());
      // 대사창의 연속 입력 방지 시간이 지나야 다음 쪽으로 넘어간다.
      await page.waitForTimeout(300);
      await page.keyboard.press('Enter');
    }
    await speech.waitFor({ state: 'hidden', timeout: 25000 });
    const pirate = await page.evaluate(() => G.Squads.list()[0]);
    assert.equal(pirate?.kind, 'pirate');
    await choose(pirate.name);
    await box().locator('.foot').waitFor({ timeout: 25000 });
    await note('pirateDetail');
    results.toast = await page.evaluate(() => window.__squadToasts.filter(text => /[가-힣⟦⟧]/.test(text)));
    for (const [stage, leftovers] of Object.entries(results)) assert.deepEqual(leftovers, [], lang + ' ' + stage);
    console.log(lang + ' · 상선대 항로 4단계 · 해적단 · 금고 · 대기 선원 · ' + Object.keys(results).length + '개 검사 · 콘솔 오류 0');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
