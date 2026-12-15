/* 서유기 액자와 대화창을 아르슬란의 나루 장면과 비교한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url); });
    await p.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = f => f.name === 'loop' ? 0 : raf(f);
    });
    p.setDefaultTimeout(120000);
    await p.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());
    await p.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '한솔', nation: 'KR', job: 'explorer', age: 27,
        birth: { m: 2, d: 4 }, st: { str: 65, int: 75, mar: 69, cha: 71 }, sk: { nav: 2 }, lg: G.LANGS.map(() => 3), diff: 'normal' });
      Object.assign(s.settings, { res: .35, autosave: false, music: 0, sound: 0 });
      s.loc = { mode: 'sea', lon: 130.25, lat: 35.9, heading: 0 };
      s.mates = ['xy_yukino', 'xy_misu'].map(id => ({ id, role: 'none', loyal: 90 }));
      G.Game.go('sea', { fresh: true });
    });
    await p.waitForFunction(() => !G.Loader.shown() && G.Scenes.sea.runtime());
    await p.evaluate(async () => {
      const shot = G.STORY_ART.arslan.beats.f_bed.find(s => s.img.endsWith('/22b-quay'));
      await G.StoryArt.show(shot.img, shot.title);
      window.line = G.UI.say(shot.text, G.Legend.speaker('xy_yukino'));
    });
    async function layout() {
      await p.waitForFunction(() => document.querySelector('.famscene.on') && document.querySelector('.dlg .pframe canvas') && !G.Img.busy());
      return p.evaluate(() => {
        const rect = q => document.querySelector(q).getBoundingClientRect();
        const img = rect('.fs-clip img'), face = rect('.dlg .pframe canvas'), name = rect('.dlg > .name'), panel = rect('.dlg');
        const text = document.querySelector('.dialog-speech');
        const visible = q => getComputedStyle(document.querySelector(q)).visibility === 'visible';
        const dims = r => [r.width, r.height, r.top].map(Math.round);
        return { art: dims(img), face: dims(face), name: dims(name), panel: dims(panel),
          hud: visible('#ui > .hud'), controls: visible('.sailbar'),
          fits: img.left > 0 && Math.abs(img.left + img.right - innerWidth) < 2 && img.bottom < name.top &&
            Math.abs(img.width / img.height - 2.25) < .01 && face.top < name.top && face.bottom < panel.top &&
            text.scrollHeight <= text.clientHeight + 1 && text.scrollWidth <= text.clientWidth + 1 };
      });
    }
    async function advance() {
      await p.waitForTimeout(280);
      await p.evaluate(() => document.querySelector('.dialog-speech')?.click());
    }
    const ref = await layout();
    await advance();
    await p.evaluate(async () => {
      await window.line;
      await G.StoryArt.end();
      window.finished = false;
      G.XiYou.staffCaught().then(() => { window.finished = true; });
    });
    await p.waitForSelector('.xiyou-shot.on');
    const target = p.locator('.dialog-speech').filter({ hasText: '늘어났다' });
    for (let i = 0; i < 8 && !await target.count(); i++) await advance();
    assert.match(await p.locator('.dialog-speech').innerText(), /늘어났다/);
    const current = await layout();
    for (const k of ['art', 'face', 'name', 'panel']) assert.deepEqual(current[k], ref[k], k);
    assert(current.hud && !current.controls && current.fits);
    await p.setViewportSize({ width: 960, height: 540 });
    for (const size of ['small', 'normal', 'max', 'auto']) {
      await p.evaluate(v => G.Game.setUiSize(v), size);
      const result = await layout();
      assert(result.hud && !result.controls && result.fits, size + ' ' + JSON.stringify(result));
    }
    for (let i = 0; i < 12 && !await p.evaluate(() => window.finished); i++) await advance();
    assert(await p.evaluate(() => window.finished && !document.querySelector('.famscene') &&
      getComputedStyle(document.querySelector('.sailbar')).visibility === 'visible'));
    assert.deepEqual(errors, []);
    console.log('통과: 이야기 액자·초상·이름표·대화창 일치, 크기 4종, 항해 조작판 복귀');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
