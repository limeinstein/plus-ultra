/* 이야기 선택에서 시작 도시의 첫 배경과 늦은 그림 복구를 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

const url = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const timeout = 120000;

(async function () {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    for (const [id, city] of [['photo', 0], ['jhook', 38], ['gold', 24], ['arslan', 112], ['song', 229]]) {
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      try {
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
        await page.addInitScript(() => {
          localStorage.setItem('pu.lang', 'ko');
          localStorage.setItem('pu_song_preview', '1');
        });
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
        await page.waitForFunction(() => G.Game.sceneName === 'title' && getComputedStyle(document.getElementById('boot-loader')).display === 'none', null, { timeout });
        const storyMenu = page.getByRole('button', { name: 'Story Mode', exact: true });
        if (id === 'photo') {
          await storyMenu.evaluate(button => { button.click(); button.click(); });
          await page.locator('.ss-return').click();
          assert.equal(await page.locator('.ss-stage').count(), 0, '겹친 이야기 선택창');
          assert(await storyMenu.isEnabled(), '타이틀로 돌아오면 다시 고를 수 있다');
        }
        await storyMenu.click();
        await page.locator('.ss-card[data-story="' + id + '"]').click();
        await page.evaluate(() => {
          const game = G.Game, canvas = game.canvases().scene, ctx = canvas.getContext('2d');
          function sample() {
            return [[60, 60], [800, 420], [1200, 770]].flatMap(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data));
          }
          const beach = document.querySelector('.title-sand .title-beach');
          const qa = window.storyTown = { title: sample(), beach: !!beach?.style.backgroundImage };
          const enter = G.Scenes.city.enter;
          G.Scenes.city.enter = function (arg) {
            const result = enter.call(this, arg);
            if (!qa.cityEntry) qa.cityEntry = sample();
            return result;
          };
          const cityHud = game.cityHud;
          game.cityHud = function () {
            if (!qa.street) {
              qa.street = sample();
              qa.stillImage = !!game._sceneSrc;
              qa.loading = G.Loader.shown();
              // 그림 장치가 복구될 때 타이틀 정지 그림을 다시 붙이는지 확인한다.
              canvas.dispatchEvent(new Event('contextrestored'));
              qa.restored = sample();
            }
            return cityHud.apply(this, arguments);
          };
        });
        if (id === 'arslan') await page.locator('.ss-go').press('Enter');
        else await page.locator('.ss-go').click();
        await page.waitForFunction(() => G.Game.sceneName === 'city' && !G.Loader.busy() && G.UI.busy(), null, { timeout });
        const result = await page.evaluate(() => ({
          ...window.storyTown,
          city: G.Game.state.loc.city,
          oldScreen: !!document.querySelector('.ss-stage, .title-wrap'),
          streetVisible: G.Town.active() && !G.Town.hidden()
        }));
        assert.equal(result.city, city, id);
        assert.equal(result.oldScreen, false, id);
        assert.equal(result.streetVisible, true, id);
        assert.equal(result.loading, true, id);
        assert.equal(result.stillImage, false, id);
        if (result.beach) {
          // 백사장은 별도 요소에 그려지므로 전환 직후 장면 캔버스는 투명해도 된다.
          assert(result.cityEntry.every((value, i) => i % 4 !== 3 || value === 0), id);
        } else {
          assert.notDeepEqual(result.cityEntry, result.title, id);
        }
        assert.notDeepEqual(result.street, result.title, id);
        assert(result.street[3] === 255 && result.street[7] === 255 && result.street[11] === 255, id);
        assert.deepEqual(result.restored, result.street, id);
        if (id === 'photo') {
          await page.locator('.story-cut-win .foot button').click();
          await page.waitForSelector('.dlg');
        }
        console.log(id + ' · 시작 도시 ' + city + ' · 첫 대화 전 거리 표시');
      } finally { await page.close(); }
    }
    assert.deepEqual(errors, []);
    console.log('페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
