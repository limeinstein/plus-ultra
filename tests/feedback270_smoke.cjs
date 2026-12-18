/* 제보 #270 — 직접 정한 이름, 시설 대화와 통역 그림이 늦을 때의 입력, 후이 바렐라의 초상 */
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
    const page = await browser.newPage({ viewport: { width: 850, height: 393 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.75, locale: 'ko-KR' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });
    await page.evaluate(async () => { await G.Game.ensureGeo(); G.Game.go('create'); });
    await page.fill('#nm', '하늘');
    await page.fill('#sn', '김');
    for (const selector of ['[data-g=nat][data-v=KR]', '[data-g=sex][data-v=f]', '#faceall', '.create-face-card[data-sex=m]', '[data-g=nat][data-v=PT]']) {
      await page.locator(selector).first().tap();
      assert.equal(await page.textContent('#fullnm b'), '김하늘', selector);
    }
    await page.tap('#rn');
    assert.notEqual(await page.textContent('#fullnm b'), '김하늘');
    await page.tap('[data-g=nat][data-v=KR]');
    assert(await page.evaluate(() => G.NATIONS.KR.names.m.includes(document.querySelector('#nm').value + ' ' + document.querySelector('#sn').value)));
    await page.tap('[data-g=nat][data-v=PT]');
    await page.fill('#nm', '하늘');
    await page.fill('#sn', '김');
    await page.tap('[data-g=sex][data-v=f]');
    await page.evaluate(() => { G.Game.launch = async () => {}; });
    await page.tap('#go');
    await page.tap('.win .foot .navy');
    await page.waitForFunction(() => G.Game.state?.player?.portrait);
    assert.equal(await page.evaluate(() => G.Game.state.player.name), '김하늘');
    console.log('직접 입력한 이름, 주사위, 국적·성별·얼굴 전환, 새 게임 통과');

    const dialog = page.locator('.dlg');
    async function next() {
      await dialog.waitFor({ state: 'visible' });
      await page.waitForTimeout(300);
      await dialog.tap();
    }
    async function capture(name) {
      if (!process.env.OUT) return;
      await page.waitForFunction(() => !G.Img.busy());
      const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
      await page.screenshot({ path: path.join(process.env.OUT, name + '.png'), scale: 'css' });
    }
    await page.evaluate(() => {
      const s = G.Game.state, city = G.Scenes.city;
      s.settings.res = 0.35;
      s.loc.city = G.CITY_DATA.find(c => c.name === '피렌체').id;
      s.player.lg[2] = 0;
      G.Game.scene = city; G.Game.sceneName = 'city'; G.UI.clearScreen();
      city.visit('library');
    });
    await page.locator('.interp .ipf canvas[data-img]').waitFor({ state: 'visible' });
    await capture('library');
    for (let i = 0; i < 6 && await dialog.count(); i++) await next();
    await page.locator('.cmdmenu').waitFor({ state: 'visible' });

    // 파일을 실패시키지 않고 통역 얼굴 한 장의 그리기만 늦춘다.
    const holdInterpreter = () => page.evaluate(() => {
      const I = G.Img, get = I.get, resolve = I.resolve, key = 'portraits/mates/rocco';
      let release;
      const hold = new Promise(r => { release = r; });
      I.get = k => k === key ? null : get(k);
      I.resolve = chain => chain[0] === key ? hold.then(() => resolve(chain)) : resolve(chain);
      window.releaseFace = () => { I.get = get; I.resolve = resolve; release(); };
      const city = G.Scenes.city;
      G.Game.state.mates[0].role = 'interp';
      window.answer = G.UI.ask('책을 찾고 계십니까?', ['예', '아니요'], city.B.library.resident(city.city()));
    });
    await holdInterpreter();
    await page.waitForTimeout(1250);
    assert.equal(await dialog.isVisible(), false);
    await page.keyboard.press('Enter');
    await page.locator('.askrow button').first().evaluate(b => b.click());
    assert.equal(await dialog.count(), 1);
    await page.evaluate(() => releaseFace());
    await page.locator('.interp .ipf canvas[data-img="portraits/mates/rocco"]').waitFor({ state: 'visible' });
    await capture('interpret');
    await page.locator('.askrow button').last().tap();
    assert.equal(await page.evaluate(() => window.answer), 1);
    await holdInterpreter();
    await dialog.waitFor({ state: 'visible', timeout: 6000 });
    const relay = page.locator('.interp .ipf canvas');
    assert(await relay.evaluate(cv => !cv.classList.contains('img-wait') &&
      cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.some((v, i) => i % 4 === 3 && v > 100)), '시간이 넘어도 빈 얼굴 칸이 없다');
    await page.evaluate(() => releaseFace());
    await page.locator('.interp .ipf canvas[data-img="portraits/mates/rocco"]').waitFor({ state: 'visible' });
    await page.locator('.askrow button').first().tap();
    assert.equal(await page.evaluate(() => window.answer), 0);
    console.log('통역 얼굴 지연 중 키·클릭 차단, 임시 얼굴과 원화 전환, 선택 통과');

    // 부관의 무릎상이 늦으면 대사를 먼저 넘길 수 없고, 너무 늦을 때는 둘 다 얼굴로 바뀐다.
    await page.evaluate(() => {
      const proto = HTMLImageElement.prototype, src = Object.getOwnPropertyDescriptor(proto, 'src'), queue = [];
      Object.defineProperty(proto, 'src', { ...src, set(v) {
        if (String(v).includes('rocco_half.webp')) queue.push([this, v]);
        else src.set.call(this, v);
      } });
      window.releaseKnee = () => {
        Object.defineProperty(proto, 'src', src);
        queue.forEach(([el, v]) => src.set.call(el, v));
      };
      G.Game.state.mates[0].role = 'first';
      G.Scenes.city.mate('제독, 이것 좀 보십시오!');
    });
    await page.waitForTimeout(1250);
    assert.equal(await dialog.isVisible(), false);
    await dialog.evaluate(d => d.click());
    await page.keyboard.press('Enter');
    assert.equal(await dialog.count(), 1);
    await dialog.waitFor({ state: 'visible', timeout: 6000 });
    assert.equal(await page.locator('.dlg-actor.bust canvas[data-img]').count(), 2);
    await page.evaluate(() => releaseKnee());
    await next();
    await page.evaluate(() => { G.Scenes.city.mate('제독, 이것 좀 보십시오!'); });
    await page.locator('.dlg-actor img[src*="rocco_half.webp"]').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.dlg-actor.tall').count(), 2);
    await next();
    console.log('부관 대사 보호, 지연 시 두 얼굴상, 다음 대화 무릎상 복귀 통과');

    await page.evaluate(() => {
      const s = G.Game.state;
      s.mates.push({ id: 'rui_varela', role: 'idle', loyal: 80, joined: s.day });
      G.MateBook.open(G.Scenes.city.city());
    });
    const rui = page.locator('tr[data-mate="rui_varela"] .mb-person');
    await rui.locator('canvas[data-img="portraits/mates/rui_varela"]').waitFor({ state: 'visible' });
    await rui.tap();
    await page.waitForFunction(() => document.querySelector('.mb-portrait img[src*="rui_varela_half.webp"]')?.naturalWidth === 1024);
    await capture('rui-book');
    await page.locator('.matebook-win .title .x').tap();
    await page.evaluate(() => {
      const V = G.MATE.rui_varela;
      G.UI.say(G.MATE_LINES[V.id], { name: V.name, portrait: G.Scenes.mateSpec(V.id), half: G.Img.chain.mateHalf(V.id) });
    });
    await page.locator('.dlg-actor img[src*="rui_varela_half.webp"]').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.cmdmenu').isVisible(), false, '인물과 겹치는 시설 메뉴는 즉시 숨긴다');
    await capture('rui-dialogue');
    await next();
    await page.locator('.cmdmenu').waitFor({ state: 'visible' });
    assert.deepEqual(errors, []);
    console.log('후이 바렐라 동료 명부·대화 통과, 콘솔·페이지 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
