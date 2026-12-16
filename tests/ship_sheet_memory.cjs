/* 먼 배를 위한 사본만 남기고, 확대할 때 같은 원본을 다시 쓰는지 실제 파일로 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame;
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded' });
    const cdp = await page.context().newCDPSession(page);
    await page.evaluate(() => {
      const I = G.Img, S = G.ShipSprite, load = I.load;
      const ctx = document.createElement('canvas').getContext('2d'), draw = ctx.drawImage;
      let widths, reads = 0;
      ctx.drawImage = function (im, ...args) {
        widths.push(im.width);
        draw.call(this, im, ...args);
      };
      I.load = function (key) {
        if (key === G.SHIP_ART.galleon.key) reads++;
        return load(key);
      };
      window.checkBoat = (type, scale) => {
        widths = [];
        if (!S.draw(ctx, 100, 70, 0, G.SHIP_ART[type].baseLen * scale, { type }, 0)) throw Error(type);
        return { width: widths[0], reads };
      };
      S.want(['galleon'], false, true);
    });
    await page.waitForFunction(() => G.ShipSprite.status('galleon') === 'ok');
    const original = await page.evaluate(() => {
      const k = G.SHIP_ART.galleon.key, img = G.Img.get(k);
      window.ref = new WeakRef(img);
      // 한도 초과를 바로 재현한다. 재생 중인 시트는 그대로 두고 공용 보관함만 비운다.
      const saved = G.FX.img.keepBytes;
      G.FX.img.keepBytes = 1;
      G.Img.enterScene();
      G.FX.img.keepBytes = saved;
      if (G.Img.get(k)) throw Error('보관함에 원본이 남음');
      return img.naturalWidth;
    });
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.collectGarbage');
    assert.equal(await page.evaluate(() => !!ref.deref()), false, '작은 배가 원본을 계속 붙잡지 않는다');
    const result = await page.evaluate(async () => {
      const small = checkBoat('galleon', 0.2);
      const preload = () => G.ShipSprite.preload(['galleon'], 30000);
      await Promise.all([preload(), preload()]);
      const large = checkBoat('galleon', 1);
      // 아직 작은 배를 받는 중에 큰 배를 요청하고, 비트맵을 만들 수 없는 상황도 겹친다.
      window.createImageBitmap = () => Promise.reject(Error('시험용 비트맵 실패'));
      G.ShipSprite.want(['carrack'], false, true);
      await G.ShipSprite.preload(['carrack']);
      return { small, large, fallback: checkBoat('carrack', 1).width,
        carrack: G.Img.get(G.SHIP_ART.carrack.key).naturalWidth };
    });
    assert.deepEqual(result.small, { width: original / 2, reads: 1 });
    assert.deepEqual(result.large, { width: original, reads: 2 });
    assert.equal(result.fallback, result.carrack);
    assert.deepEqual(errors, []);
    console.log('선박 원본 해제·작은 배 유지·중복 요청 공유·원본 확대·비트맵 대체 통과', result);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
