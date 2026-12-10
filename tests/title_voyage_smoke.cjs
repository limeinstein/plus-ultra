'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.join(__dirname, '..');
const entry = process.env.TITLE_ENTRY ? path.resolve(process.env.TITLE_ENTRY) : path.join(root, 'index.html');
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
    const page = await browser.newPage({viewport, reducedMotion, timezoneId: 'Asia/Seoul'});
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
    await page.addInitScript(({size,lang}) => {
      localStorage.setItem('pu.lang', lang || 'ko');
      if (size) localStorage.setItem('pu.uiSize', size);
    }, {size,lang});
    await page.goto(pathToFileURL(entry).href, {waitUntil: 'domcontentloaded', timeout});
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
      await page.locator('.title-beach.art-ready').waitFor();
      const time = page.locator('.title-clock-time');
      assert.equal(await time.evaluate(el => getComputedStyle(el).clipPath), 'inset(50%)');
      assert(await page.locator('.title-beach').evaluate(el => getComputedStyle(el, '::after').clipPath.startsWith('ellipse(')));
      await page.clock.setFixedTime(new Date('2026-12-10T09:15:00Z'));
      await page.waitForFunction(() => document.querySelector('.title-clock-time').textContent === '09:15 GMT');
      const hour = page.locator('.title-hand-hour');
      const minute = page.locator('.title-hand-minute');
      assert.equal(await hour.evaluate(el => el.style.rotate), '0.770833turn');
      assert.equal(await minute.evaluate(el => el.style.rotate), '0.25turn');
      await page.clock.setFixedTime(new Date('2026-12-10T09:16:00Z'));
      await page.waitForFunction(() => document.querySelector('.title-clock-time').textContent === '09:16 GMT');
      assert.notEqual(await minute.evaluate(el => el.style.rotate), '0.25turn');
      const newVoyage = page.getByRole('button', {name: 'New Voyage', exact: true});
      const tutorial = page.getByRole('button', {name: 'Tutorial', exact: true});
      const restingFinish = el => {
        const {backgroundImage, backgroundColor, boxShadow, borderColor, color} = getComputedStyle(el);
        return {backgroundImage, backgroundColor, boxShadow, borderColor, color};
      };
      assert.deepEqual(await tutorial.evaluate(restingFinish), await newVoyage.evaluate(restingFinish), '기본 상태의 Tutorial과 New Voyage 버튼은 같은 모래색과 음영을 쓴다');
      const beforePress = await newVoyage.evaluate(el => getComputedStyle(el).boxShadow);
      const rect = await newVoyage.boundingBox();
      await page.mouse.move(rect.x + rect.width + 4, rect.y + rect.height / 2);
      assert(await newVoyage.evaluate(el => el.classList.contains('sand-near') && !el.matches(':hover')));
      await page.waitForFunction(shadow => getComputedStyle(document.querySelector('.sand-near')).boxShadow !== shadow, beforePress);
      await page.mouse.move(0, 0);
      const mainMenu = page.getByRole('navigation', {name: 'Main menu'});
      assert.deepEqual(await mainMenu.getByRole('button').allTextContents(),
        ['New Voyage', 'Tutorial', 'Story Mode', 'Load Journal', 'Codex', 'Controls', 'Display & Fonts']);
      await page.clock.setFixedTime(new Date('2026-12-10T10:08:00Z'));
      await page.waitForFunction(() => document.querySelector('.title-clock-time').textContent === '10:08 GMT');
      await page.waitForFunction(() => !document.querySelector('.toasts .toast'));
      await shot(page, '00-sand-clock');
      const preview = page.locator('.title-preview');
      assert.equal(await page.locator('.title-surf:visible').count(), 0, '동작 줄이기를 켜면 백사장을 그대로 보여 준다');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const surfCheck = await page.evaluate(() => {
        const originalNow = performance.now;
        const start = performance.now();
        // 현재 프레임에서 물을 읽어 실제 거품과 마른 영역을 확인한다.
        function at(seconds) {
          performance.now = () => start + seconds * 1000;
          G.Game.scene.update(0);
          const canvas = document.querySelector('.title-surf');
          if (canvas.hidden) return { area: 0 };
          const gl = canvas.getContext('webgl');
          const {width, height} = canvas;
          const pixels = new Uint8Array(width * height * 4);
          gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          const {left, top, width: viewW, height: viewH} = canvas.getBoundingClientRect();
          const protectedParts = document.querySelectorAll('.title-menu button, .title-tools button:not([hidden]), .title-bottom button, .title-bottom a, .title-compass-clock');
          const alphaAt = (x, y) => pixels[((height - 1 - y) * width + x) * 4 + 3];
          let area = 0, wetControls = 0, foam = 0, clearWater = 0, invalidColors = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            const [r, g, b, alpha] = pixels.subarray(i, i + 4);
            if (alpha > 30) area++;
            if (alpha > 100 && r > alpha * .87 && g > alpha * .92) foam++;
            if (alpha > 30 && alpha < 145 && b - r > alpha * .16) clearWater++;
            if (Math.max(r, g, b) > alpha + 1) invalidColors++;
          }
          for (const part of protectedParts) {
            const rect = part.getBoundingClientRect();
            for (let y = Math.floor((rect.top - top) * height / viewH); y < Math.ceil((rect.bottom - top) * height / viewH); y++) {
              for (let x = Math.floor((rect.left - left) * width / viewW); x < Math.ceil((rect.right - left) * width / viewW); x++) {
                if (alphaAt(x, y) > 0) wetControls++;
              }
            }
          }
          return {area, wetControls, foam, clearWater, invalidColors, premultiplied: gl.getContextAttributes().premultipliedAlpha};
        }
        try {
          at(0);
          return [.9, 5, 9.9, 15.0, 19.1, 20.1, 24.9, 30].map(at);
        } finally {
          performance.now = originalNow;
        }
      });
      const [firstWash, arriving, highWater, leaving, lastWash, beachStart, beachEnd, nextWave] = surfCheck;
      assert(highWater.area > 1.35 * arriving.area && arriving.area > 0 && highWater.area > 1.35 * leaving.area);
      assert(highWater.foam > 100 && highWater.wetControls === 0);
      assert(highWater.clearWater > 1000, '얕은 물 아래로 모래 결이 비친다');
      assert(surfCheck.filter(frame => frame.area).every(frame => frame.premultiplied && frame.invalidColors === 0), '색과 알파를 같은 형식으로 합성한다');
      assert(firstWash.area > 0 && lastWash.area > 0);
      assert.equal(beachStart.area + beachEnd.area, 0);
      assert(nextWave.area > 0);
      console.log('10초 밀물·10초 썰물·5초 백사장, 흰 거품과 마른 메뉴·나침반 확인', surfCheck);
      await preview.click();
      await preview.click();
      await page.evaluate(() => {
        const originalNow = performance.now;
        const start = performance.now();
        G.Game.scene.update(0);
        try {
          performance.now = () => start + 9850;
          G.Game.scene.update(0);
        } finally {
          performance.now = originalNow;
        }
      });
      await shot(page, '00-sand-surf');
      await page.waitForFunction(() => [
        'expedition-mounts/captain_f_camel', 'expedition-mounts/scout_f_camel2', 'expedition-mounts/scout_f_camel',
        'expedition-mounts/captain_f_elephant', 'expedition-mounts/scout_f_elephant',
        'expedition-blender/captain_m_walk', 'expedition-blender/scout_f_walk', 'expedition-blender/crew_m_walk',
        'expedition-mounts/captain_m_horse', 'expedition_follower_horse', 'expedition-mounts/scout_f_horse'
      ].every(name => G.Img.get('sprites/' + name)));
      await preview.click();
      await preview.click();
      const travel = await page.evaluate(() => {
        const now = performance.now, start = now.call(performance);
        const wake = G.TitleVoyage.drawWake, drawCell = G.Party.drawCell;
        let headings = [], crew = [];
        G.TitleVoyage.drawWake = function (ctx, x, y, heading, ...args) {
          headings.push({heading, y});
          return wake(ctx, x, y, heading, ...args);
        };
        G.Party.drawCell = function (ctx, settings, item) {
          crew.push({kind: item.kind === 'camel2' ? 'camel' : item.kind, x: item.x, y: item.y, heading: item.heading,
            image: item.im.currentSrc.split('/').pop()});
          return drawCell(ctx, settings, item);
        };
        function sample(seconds, wave = 0) {
          headings = [];
          crew = [];
          performance.now = () => start + (wave * 25 + seconds) * 1000;
          G.Game.scene.update(0);
          const cv = document.querySelector('.title-travel');
          const surf = document.querySelector('.title-surf');
          const gl = surf.getContext('webgl'), rgba = new Uint8Array(4);
          const wet = crew.some(({x, y}) => {
            if (x < 0 || x >= 1600 || y < 0 || y >= 900) return false;
            gl.readPixels(Math.floor(x * surf.width / 1600), surf.height - 1 - Math.floor(y * surf.height / 900),
              1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
            return rgba[3] > 0;
          });
          const shipArea = () => {
            const pixels = cv.getContext('2d').getImageData(Math.ceil(cv.width * .84), Math.ceil(cv.height * .86),
              Math.floor(cv.width * .15), Math.floor(cv.height * .13)).data;
            let area = 0;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 120) area++;
            return area;
          };
          return {ships: Number(cv.dataset.ships), crew, headings, wet, hidden: cv.hidden, shipArea: shipArea(),
            visible: (cv.dataset.visible || '').split(' ').filter(Boolean), arrivals: cv.dataset.arrivals.split(' ').filter(Boolean)};
        }
        try {
          sample(0);
          const scenes = [1.6, 3.6, 4.45, 5.1, 9.7, 11.65, 14, 15.4, 18.2, 20.1].map(second => sample(second));
          const cycles = Array.from({length: 13}, (_, i) => sample(11.65, i + 1).arrivals);
          return {scenes, cycles};
        } finally {
          performance.now = now;
          G.TitleVoyage.drawWake = wake;
          G.Party.drawCell = drawCell;
        }
      });
      const [belowScreen, earlyWater, horseGoing, horseReturning, rising, together, turning, nearShore, exiting, empty] = travel.scenes;
      const sameKind = (frame, kind) => frame.crew.filter(item => item.kind === kind);
      assert.equal(rising.ships, 2);
      assert.equal(belowScreen.shipArea, 0);
      assert(earlyWater.headings[0].y > rising.headings[0].y && earlyWater.shipArea < rising.shipArea);
      assert.equal(sameKind(rising, 'camel').length, 0);
      assert.equal(turning.ships, 2);
      assert(turning.headings.every((ship, i) => Math.abs(ship.heading - rising.headings[i].heading) > 3));
      const horseIn = sameKind(horseGoing, 'horse');
      assert.deepEqual(horseIn.map(rider => rider.image).sort(),
        ['captain_m_horse.webp', 'expedition_follower_horse.png', 'scout_f_horse.webp']);
      assert(horseIn[0].y > 700);
      assert(Math.abs(sameKind(horseReturning, 'horse')[0].heading - horseIn[0].heading) > 3);
      assert.deepEqual(together.visible, ['foot', 'elephant', 'horse', 'camel']);
      assert.equal(together.ships, 2);
      assert.equal(sameKind(together, 'foot').length, 4);
      assert(sameKind(together, 'elephant').every(item => item.y < 100));
      const camels = sameKind(nearShore, 'camel');
      assert.equal(camels.length, 3);
      assert(camels.every(camel => camel.x > 1380 && camel.y > 430));
      assert(sameKind(exiting, 'camel').every(camel => camel.x > camels[0].x && Math.cos(camel.heading) > 0));
      assert(travel.scenes.every(frame => !frame.wet), '모든 탐험대의 발밑은 마른 모래다');
      assert(empty.hidden, '썰물이 끝나면 갤리온과 탐험대가 화면을 비운다');
      const waves = [together.arrivals, ...travel.cycles];
      assert(waves.some(wave => !wave.length));
      assert(waves.every((wave, i) => wave.length || waves[i + 1]?.length), '등장 없는 물결 다음에는 일행이 온다');
      assert(waves.every((wave, i) => wave.includes('pirates') === (i % 3 === 0)), '해적선은 세 물결에 한 번 등장한다');
      const rotation = waves.slice(0, 12).flat().filter(id => id !== 'pirates');
      assert.deepEqual(rotation, Array.from({length: 12}, (_, i) => ['foot', 'elephant', 'horse', 'camel'][i % 4]));
      assert.deepEqual(waves[12], waves[0]);
      assert.equal(await page.locator('.title-cast').count(), 0);
      await preview.click();
      await preview.click();
      await page.evaluate(() => {
        const now = performance.now, start = now.call(performance);
        G.Game.scene.update(0);
        performance.now = () => start + 11650;
        G.Game.scene.update(0);
        window.travelTestClock = now;
      });
      await shot(page, '00-sand-all-expeditions');
      await page.evaluate(() => {
        const peak = performance.now();
        performance.now = () => peak + 25_000 * 4 + 4_350 - 11_650;
        G.Game.scene.update(0);
      });
      await shot(page, '00-horse-expedition');
      await page.evaluate(() => {
        performance.now = window.travelTestClock;
        delete window.travelTestClock;
      });
      console.log('갤리온의 아래쪽 진입과 회전, 탐험대 4종의 동선·교대, 12회 순환과 빈 물결 다음 등장 확인');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await preview.click();
      await page.waitForFunction(art, null, {timeout: 90000, polling: 250});
      const pixels = async () => createHash('sha256').update(await page.evaluate(() => G.Game.canvases().scene.toDataURL())).digest('hex');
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
      await page.evaluate(() => G.Game.scene.update(.2));
      assert.notEqual(await pixels(), before);
      const frame = await pixels();
      await page.evaluate(() => G.Game.scene.update(.2));
      assert.notEqual(await pixels(), frame, '선박과 해도가 움직인다');
      await page.getByRole('button', {name:'Load Journal',exact:true}).click();
      await page.getByText('파일에서 불러오기', {exact: true}).waitFor();
      await page.keyboard.press('Escape');
      await preview.click();
      assert(await hour.isVisible(), '미리보기에서 돌아오면 그리니치 시계를 다시 보여 준다');
      await newVoyage.click();
      await page.waitForFunction(() => G.Game.sceneName === 'create');
      assert.equal(await page.locator('.title-wrap').count(), 0);
      await page.evaluate(() => G.Game.go('title'));
      await page.waitForFunction(boot, null, {timeout, polling: 250});
      await preview.click();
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
      await compact.locator('.title-beach.art-ready').waitFor();
      assert.deepEqual(await compact.locator('.title-main button:visible').evaluateAll(es => es
        .filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.textContent)), []);
      await preview.click();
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
        const nodes = [...el.querySelector('.title-button-face').childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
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
      const storyMenu = page.getByRole('button', {name:'Story Mode',exact:true});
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






