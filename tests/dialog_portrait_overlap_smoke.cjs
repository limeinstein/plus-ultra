/* 얼굴상이 늦게 도착해도 대화창 뒤에 로딩 바탕이나 실내 여급 그림이 겹치지 않는지 확인한다. */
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
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : frame(callback);
    });
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { polling: 100, timeout: 90000 });
    await page.evaluate(async () => {
      G.State.newGame({ name: '김소영', nation: 'KR', job: 'adventurer', age: 24,
        birth: { m: 5, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const player = G.Game.state.player;
      player.portrait = { img: ['portraits/player/soyoung'], noRole: true, noFallback: true };
      const city = G.CITY_DATA.find(c => c.name === '세빌리아');
      G.Game.setScene(G.Scenes.city.interior('tavern', city));
      G.Game.showLayers(false, false, true);
      G.UI.clearScreen();
      G.UI.add(G.Scenes.city.B.tavern.panel(city));
      const key = 'portraits/mates/gs_eleonore';
      const who = { name: '엘레오노르', portrait: { img: [key], noRole: true, noFallback: true }, noHalf: true };
      const source = G.PORTRAIT_LAYOUT[key].source;
      await G.Img.load(source);
      window.holdFace = () => {
        const get = G.Img.get, resolve = G.Img.resolve;
        let release;
        const waiting = new Promise(done => { release = done; });
        G.Img.get = key => key === source ? null : get(key);
        G.Img.resolve = chain => chain[0] === source ? waiting.then(() => resolve(chain)) : resolve(chain);
        return () => { G.Img.get = get; G.Img.resolve = resolve; release(); };
      };
      window.openSpeech = () => { window.dialog = G.UI.say('한잔하고 가세요.\f바다 이야기를 들려 주세요.', { ...who, noStand: true }); };
      window.openQuestion = () => { window.dialog = G.UI.ask('함께 가겠습니까?', ['확인'], who); };
      window.maidVisible = () => document.querySelector('.tavern-maid').getClientRects().length > 0;
    });
    await page.waitForFunction(() => document.querySelector('.tavern-maid .fig img')?.naturalWidth > 0);

    for (const [open, area] of [['openSpeech', '.dlg .pframe'], ['openQuestion', '.dlg-actor.bust']]) {
      await page.evaluate(open => { window.releaseFace = holdFace(); window[open](); }, open);
      const face = page.locator(`${area} canvas[data-portrait-frame="portraits/mates/gs_eleonore"]`);
      const pending = () => face.evaluate(canvas => {
        const style = getComputedStyle(canvas);
        return { waiting: canvas.classList.contains('img-wait'), background: style.backgroundImage,
          color: style.backgroundColor, animation: style.animationName,
          alpha: canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] };
      });
      const first = await pending();
      await page.waitForTimeout(1500);
      const delayed = await pending();
      await page.evaluate(() => releaseFace());
      await page.waitForFunction(area => document.querySelector(`${area} canvas[data-portrait-frame="portraits/mates/gs_eleonore"][data-img]`), area);
      assert.equal(await face.evaluate(canvas => canvas.getContext('2d').getImageData(0, 0, 1, 1).data[3]), 0);
      if (open === 'openSpeech') {
        await page.locator('.dlg').click();
        await page.waitForTimeout(250);
        await page.locator('.dlg').click();
      } else await page.locator('.askrow button').click();
      await page.evaluate(() => dialog);
      await page.waitForFunction(() => maidVisible());
      const transparent = { waiting: true, background: 'none', color: 'rgba(0, 0, 0, 0)', animation: 'none', alpha: 0 };
      assert.deepEqual([first, delayed], [transparent, transparent], `${area} 원화 도착 전에도 투명`);
    }

    for (const [width, height] of [[960, 540], [640, 360]]) {
      await page.setViewportSize({ width, height });
      assert.equal(await page.evaluate(() => maidVisible()), true);
      assert.equal(await page.evaluate(() => { openSpeech(); return maidVisible(); }), false, '한 사람 얼굴상 첫 화면');
      const face = page.locator('.dlg .pframe canvas[data-img]');
      assert.equal(await face.count(), 1);
      assert.equal(await face.evaluate(cv => cv.getContext('2d').getImageData(0, 0, 1, 1).data[3]), 0);
      await page.waitForTimeout(250);
      await page.locator('.dlg').click();
      assert.equal(await page.locator('.dlg').getAttribute('data-page'), '2');
      assert.equal(await page.evaluate(() => maidVisible()), false);
      await page.waitForTimeout(250);
      const next = await page.evaluate(async () => {
        const old = document.querySelector('.dlg .pframe canvas');
        document.querySelector('.dlg').click(); await dialog;
        const between = maidVisible();
        openQuestion();
        return { between, question: maidVisible(), oldFace: old.isConnected };
      });
      assert.deepEqual(next, { between: false, question: false, oldFace: false });
      assert.equal(await page.locator('.dlg-actor.bust').count(), 2);
      await page.locator('.askrow button').click();
      assert.equal(await page.evaluate(() => dialog), 0);
      await page.waitForFunction(() => maidVisible());
      assert.equal(await page.locator('.dlg-actors, .dlg .pframe').count(), 0);
    }
    assert.deepEqual(errors, []);
    console.log('얼굴상 원화 1.5초 지연 시 투명 배경과 로딩 완료 확인. 960×540·640×360 대화 전환·여급 복귀 통과. 콘솔·페이지 오류 0건.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
