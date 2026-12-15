/* 아르슬란과 일반·이야기 제독의 실제 얼굴상·무릎상 연결과 표시 영역을 대조한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const errors = [], p = await b.newPage({ viewport: { width: 960, height: 540 } });
    p.on('pageerror', e => errors.push(e.stack));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => cb.name === 'loop' || String(cb).includes('.frameDue(') ? 0 : raf(cb); });
    await p.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const rows = await p.evaluate(() => {
      const s = G.Game.state = G.State.newGame({ name: '제독', nation: 'PT', job: 'explorer', age: 25, birth: { m: 1, d: 1 },
        st: { str: 50, int: 50, mar: 50, cha: 50 }, sk: {}, lg: G.LANGS.map(() => 1), diff: 'normal' });
      const I = G.Img, hero = s.player, rows = [];
      function record(mode, id, age, name) {
        hero.look = id;
        const face = I.pick(I.chain.heroPortrait(hero, age)), half = I.pick(I.chain.heroHalf(hero, age));
        const layout = G.PORTRAIT_LAYOUT[face] || { source: face, rect: [0,0,1,1] }, a = G.PORTRAIT_FACES[layout.source];
        if (!a || !half || !I.has(layout.source)) throw Error([mode, id, age, face, half].join(' '));
        const r = layout.rect;
        if (a.eyes.concat(a.mouth).some((v, i) => v < r[i%2] || v > r[i%2] + r[2+i%2])) throw Error('이목구비 잘림 ' + face);
        if (face.startsWith('portraits/story-player/') && half !== face + '_half') throw Error('다른 인물 ' + half);
        const height = a.box[3] / r[3], eye = ((a.eyes[1] + a.eyes[3]) / 2 - r[1]) / r[3];
        rows.push({ mode, id, name, age, face, half, source: layout.source, file: I.file(half), src: I.file(layout.source),
          rect: r, height, eye, trim: I.heroTrim(half), left: G.FX.stand.heroTrimLeft[half.slice('characters/'.length)] });
      }
      for (const mode of ['arslan','story','jhook','gold','song']) {
        const data = G[mode.toUpperCase()];
        s[mode] = { act: 1, beats: {} };
        for (const age of [5,15,20,40,70]) record(mode, data.look, age, data.given || data.name);
        delete s[mode];
      }
      for (const sex of ['m','f']) for (const key of I.heroFaces(sex)) {
        const id = key.split('/').pop();
        for (const age of I.hasHeroGrowth(id) ? [5,15,20,40,70] : [20,40,70]) record('', id, age, I.heroName(id));
      }
      hero.look = 'admiral';
      return rows;
    });
    const looks = {story:'navigator_white',jhook:'jessica',song:'soyoung',arslan:'arslan',gold:'adrian'};
    for (const story of rows.filter(x => x.mode)) {
      const r = rows.find(x => !x.mode && x.id === looks[story.mode] && x.age === story.age);
      assert.equal(r.face, story.face);
      assert.equal(r.half, story.half);
    }
    for (const r of rows) {
      assert(fs.existsSync(path.resolve(__dirname, '../images', r.file)), r.half);
      assert(fs.existsSync(path.resolve(__dirname, '../images', r.src)), r.source);
    }
    await p.evaluate(async () => {
      await G.Img.load('characters/player_half');
      G.Info.open('admiral');
    });
    await p.waitForSelector('.pc canvas[data-img]');
    const top = await p.evaluate(() => {
      const c = document.querySelector('.pc canvas[data-img]');
      const a = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      return Math.floor(a.findIndex((x,i) => i%4 === 3 && x > 40) / 4 / c.width) / c.height;
    });
    assert(top >= 0 && top < .02, '수첩 윗여백 ' + top);
    await p.keyboard.press('Escape');
    await p.evaluate(() => {
      const hero = G.Game.state.player;
      G.UI.say('제독 초상 확인', { name: hero.name, rigId: 'player', portrait: hero.portrait, half: G.Img.chain.heroHalf() });
    });
    await p.waitForFunction(() => [...document.querySelectorAll('.dlg-actor.tall')].some(el => +el.dataset.fit > 1.1), null, { timeout: 8000 });
    assert.deepEqual(errors, []);
    if (process.env.PORTRAIT_REPORT) fs.writeFileSync(process.env.PORTRAIT_REPORT, JSON.stringify(rows));
    console.log('일반·이야기 제독 ' + rows.length + '쌍과 수첩·대화 확인, 페이지·콘솔 오류 0건');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
