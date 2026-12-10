'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.join(__dirname, '..');
const target = process.env.OUT || path.join(root, 'artifacts', 'title-voyage');
const timeout = 240000;
const boot = () => G.Game.sceneName === 'title' && document.querySelector('.title-wrap .loading.done') && getComputedStyle(document.querySelector("#boot-loader")).display === "none";
const art = () => {
  const tile = [...document.querySelectorAll('.title-chapter')];
  return !G.Img.busy() && tile.length === 5 && tile.every(el => el.style.backgroundImage) &&
    ['galleon', 'junk', 'carrack'].every(id => G.ShipSprite.status(id) === 'ok');
};
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  async function open(viewport, reducedMotion, size, lang) {
    const page = await browser.newPage({viewport, reducedMotion});
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
    await page.addInitScript(({size,lang}) => {
      localStorage.setItem('pu.lang', lang || 'ko');
      if (size) localStorage.setItem('pu.uiSize', size);
    }, {size,lang});
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href, {waitUntil: 'domcontentloaded', timeout});
    await page.waitForFunction(boot, null, {timeout, polling: 250});
    return page;
  }
  async function imageCheck(page) {
    await page.waitForFunction(() => !G.Img.busy(), null, {timeout, polling: 250});
    const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
    assert.deepEqual(missing, []);
  }
  async function shot(page, name) {
    await imageCheck(page);
    if (process.env.OUT) await page.screenshot({path: path.join(target, name + '.jpg'), quality: 94, animations: 'disabled'});
  }
  try {
    if (process.env.OUT) fs.mkdirSync(target, {recursive: true});
    const page = await open({width: 1280,height:720}, 'reduce');
    try {
      await page.waitForFunction(art, null, {timeout: 90000, polling: 250});
      const pixels = () => page.evaluate(() => G.Game.canvases().scene.toDataURL());
      const before = await pixels();
      await page.waitForTimeout(350);
      assert.equal(await pixels(), before, '동작 줄이기를 켜면 해도와 배가 멈춘다');
      await shot(page, '01-sailing'); console.log('항해 그림 저장');
      for (const [i, name] of [[1,'02-battle'], [2,'03-exploration'], [3,'04-trade'], [4,'05-story']]) {
        await page.locator('.title-chapter').nth(i).click();
        assert.equal(await page.locator('.title-chapter[aria-pressed="true"]').count(), 1);
        await page.waitForFunction(() => {
          const panels = [...document.querySelectorAll('.title-vignette-panel')];
          return panels.length && panels.every(el => el.style.backgroundImage);
        });
        await shot(page, name); console.log(name + ' 그림 저장');
      }
      assert.equal(await page.evaluate(() => G.Game.state), null);
      await page.locator('.title-motion').click();
      await page.waitForTimeout(180); assert.notEqual(await pixels(), before);
      const frame = await pixels();
      await page.waitForTimeout(500);
      assert.notEqual(await pixels(), frame, '선박과 해도가 움직인다');
      await page.getByRole('button', {name:'항해 일지 불러오기',exact:true}).click();
      await page.getByText('파일에서 불러오기', {exact: true}).waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('button', {name:'새로운 항해',exact:true}).click();
      await page.waitForFunction(() => G.Game.sceneName === 'create');
      assert.equal(await page.locator('.title-wrap').count(), 0);
      await page.evaluate(() => G.Game.go('title'));
      await page.waitForFunction(boot, null, {timeout, polling: 250});
      assert.equal(await page.locator('.title-chapter').first().getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.title-wrap').count(), 1);
      await page.locator('.title-motion').click();
      await page.evaluate(() => { G.FX.title.dwell = .25; });
      await page.waitForFunction(() => document.querySelector('.title-vignette-panel')?.isConnected, null, {timeout, polling: 100});
      await page.evaluate(() => { G.FX.title.dwell = 9; });
      console.log('타이틀 복귀·장면 자동 순환 확인');
      await page.setViewportSize({width:640,height:360});
      await page.evaluate(() => { G.Game.setUiSize('max'); G.I18N.set('en'); G.Game.go('title'); });
      await page.waitForFunction(boot, null, {timeout, polling: 250});
      const compact = page;
      await compact.waitForFunction(art, null, {timeout:90000, polling: 250});
      const layout = await compact.evaluate(() => {
        const main = document.querySelector('.title-main').getBoundingClientRect();
        const chapter = document.querySelector('.title-chapters').getBoundingClientRect();
        const logo = document.querySelector('.title-logo').getBoundingClientRect();
        const menu = document.querySelector('.title-menu').getBoundingClientRect();
        const buttonOverflow = [...document.querySelectorAll('.title-menu .btn, .title-chapter')].filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.textContent);
        return {aligned: main.right < chapter.left && menu.bottom < innerHeight && logo.bottom < menu.top && logo.right < chapter.left, buttonOverflow};
      });
      assert.deepEqual(layout, {aligned:true, buttonOverflow:[]});
      const codex = await compact.getByRole('button', {name:'Codex', exact:true}).evaluate(el => {
        const nodes = [...el.childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
        return nodes.map(node => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return range.getClientRects().length;
        });
      });
      assert.deepEqual(codex, [1], '도감 단추의 영어 이름은 한 줄을 유지한다');
      await shot(compact, '06-compact-english');
      console.log('640×360 영어 최대 글자 메뉴 확인');
      await page.setViewportSize({width:960,height:540});
      await page.evaluate(() => { G.Game.setUiSize('auto'); G.I18N.set('ko'); G.Game.go('title'); });
      await page.waitForFunction(boot, null, {timeout, polling: 250});
      const storyMenu = page.getByRole('button', {name:'이야기 모드',exact:true});
      await storyMenu.click();
      await page.locator('.ss-card[data-story="photo"]').click();
      await page.locator('.ss-go').click();
      await page.waitForFunction(() => G.Game.sceneName === 'city' && !G.Loader.busy() && G.UI.busy(), null, {timeout, polling: 250});
      assert.equal(await page.evaluate(() => G.Game.state.loc.city), 0);
      assert.equal(await page.locator('.title-wrap').count(), 0);
      console.log('리스본 이야기 시작 도시와 타이틀 화면 종료 확인');
    } finally { await page.close(); }
    assert.deepEqual(errors, []);
    console.log('장면 5종, 정지·재생, 저장 메뉴, 새 항해, 타이틀 복귀, 640×360 영어 최대 글자, 그림 누락 0건, 콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });






