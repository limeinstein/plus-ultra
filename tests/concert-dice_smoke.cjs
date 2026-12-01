/* 본편 공연 중간 원화, 점수별 객석과 한 번의 구제 추첨, 앵콜과 결산. */
'use strict';
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const realFrame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : realFrame(fn);
    });
    await page.goto((process.env.WEB_BASE ? new URL('index.html', process.env.WEB_BASE).href : pathToFileURL(path.resolve(__dirname, '../index.html')).href), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => G?.Game?.sceneName === 'title', null, { timeout: 120000 });

    await page.evaluate(() => {
      G.UI.say = async () => {};
      G.UI.ask = async (_, options) => options.find(o => o.value === 'learn')?.value || options[0].value;
      const getAudio = G.Audio.trackAudio;
      window.diceQA = { wall: 0, rolls: 0, chance: .099, stage: null, audio: null, clock: 0 };
      const now = Date.now;
      Date.now = () => now() + diceQA.clock;
      G.Audio.trackAudio = id => (diceQA.audio = getAudio(id));
      const proto = G.HarborDiceStage.prototype;
      const launch = proto.launch;
      const impact = proto.impact;
      proto.impact = function (type, ...args) {
        if (type === 'wall') diceQA.wall++;
        return impact.call(this, type, ...args);
      };
      proto.launch = function (...args) {
        diceQA.stage = this;
        launch.apply(this, args);
        if (this.qaWrapped) return;
        this.qaWrapped = true;
        const nearFloor = this.nearFloor;
        this.nearFloor = die => {
          const random = Math.random;
          Math.random = () => diceQA.chance;
          try {
            const before = die.crowdChecked;
            const saved = nearFloor(die);
            if (!before && die.crowdChecked) diceQA.rolls++;
            return saved;
          } finally {
            Math.random = random;
          }
        };
      };
      window.openDice = (id, fame, sec, fullBand = false) => {
        const s = G.SongStory.start(), c = G.CITY_DATA[id];
        s.song.prologue = 1;
        s.loc.mode = 'city';
        s.loc.city = id;
        s.player.lg[c.lang] = 1;
        s.player.fame = fame;
        s.player.fameBy = { ex: 0, tr: 0, bt: 0, so: fame };
        if (!s.mates.some(m => m.id === 'sy_woldam')) s.mates.push({ id: 'sy_woldam', loyal: 100 });
        if (fullBand) s.mates.push({ id: 'sy_imcheosa', loyal: 100 });
        G.FX.song = sec ? { sec, fast: true } : undefined;
        window.concertResult = G.SongStory.todo(c).find(row => row.hot && row.onClick).onClick();
      };
      window.throwDice = (face, dir = 0) => {
        const random = Math.random;
        Math.random = () => face;
        try {
          document.querySelector('.cd-throw[data-throw="' + dir + '"]').click();
        } finally {
          Math.random = random;
        }
      };
      openDice(0, 0);
    });
    const stage = page.locator('.song-stage');
    const concert = stage.locator('.concert-dice');
    const instruments = stage.locator('.cd-instrument');
    const center = stage.locator('.cd-throw[data-throw="0"]');
    const result = stage.locator('.result');
    const finish = page.getByRole('button', { name: '무대를 정리한다', exact: true });
    const skip = page.getByRole('button', { name: '공연 건너뛰기', exact: true });
    await stage.waitFor();
    assert.deepEqual(await instruments.allTextContents(), ['거문고', '꽹과리·북']);
    assert.equal(await instruments.filter({ hasText: '꽹과리·북' }).getAttribute('aria-pressed'), 'true');
    assert.equal(await stage.locator('.cd-lamp .cd-flame').count(), 6);
    await page.waitForFunction(() => {
      const window = document.querySelector('.concert-dice-win');
      return ['.cd-title-plate .dialog-art-nameplate img', '.cd-footer .dialog-art-panel img', '.cd-audience .dialog-art-button img']
        .every(selector => window.querySelector(selector)?.naturalWidth > 0);
    });
    assert.equal(await stage.getAttribute('data-concert-shot'), null);
    await page.waitForFunction(() => diceQA.audio?.currentTime > 0 && !document.querySelector('.cd-throw').disabled);
    await stage.locator('[data-sides="20"]').click();
    await page.evaluate(() => throwDice(.999, -1));
    await page.waitForFunction(() => diceQA.wall > 0);
    await page.waitForFunction(() => document.querySelector('.concert-dice').dataset.score === '220');
    assert.equal(await concert.getAttribute('data-cheering'), '2');
    await page.evaluate(() => {
      diceQA.audio.currentTime = diceQA.audio.duration * .51;
      throwDice(0);
    });
    await stage.locator('.cd-shot.on').waitFor();
    assert.ok((await stage.getAttribute('data-concert-shot')).startsWith('song/concerts/'));
    await page.waitForFunction(() => diceQA.stage.hands.length > 0);
    assert.equal(await concert.getAttribute('data-saves'), '1');
    assert.equal(await page.evaluate(() => diceQA.rolls), 1);
    assert.equal(await concert.getAttribute('data-score'), '220');
    if (process.env.OUT) await page.screenshot({ path: path.join(process.env.OUT, 'concert-shot-and-save.png') });
    await page.waitForFunction(() => !document.querySelector('.cd-throw').disabled);
    const savedScore = Number(await concert.getAttribute('data-score'));
    assert.ok(savedScore > 220);
    assert.equal(Number(await concert.getAttribute('data-cheering')), Math.floor(savedScore / 100));
    await page.evaluate(() => { diceQA.chance = .10; throwDice(0); });
    await result.waitFor();
    assert.equal(await concert.getAttribute('data-saves'), '1');
    assert.equal(await page.evaluate(() => diceQA.rolls), 2, '확률은 프레임마다 되풀이하지 않는다.');
    assert.equal(Number(await concert.getAttribute('data-score')), savedScore);
    assert.equal(await page.evaluate(() => diceQA.audio.paused && !diceQA.audio.getAttribute('src')), true);
    await finish.click();
    const saved = await page.evaluate(() => concertResult);
    assert.equal(saved.score, savedScore);
    assert.equal(saved.cheering, Math.floor(savedScore / 100));

    await page.evaluate(() => { diceQA.chance = .099; openDice(229, 5000, 45); });
    await stage.waitFor();
    assert.equal(await stage.getAttribute('data-concert-event'), 'trio');
    assert.equal(await stage.getAttribute('data-concert-shot'), null);
    await stage.locator('[data-sides="20"]').click();
    await page.evaluate(() => throwDice(.999, 1));
    await page.waitForFunction(() => document.querySelector('.concert-dice').dataset.score === '1000');
    await page.evaluate(() => { diceQA.clock += 24000; });
    await stage.locator('.cd-shot.on').waitFor();
    assert.equal(await stage.getAttribute('data-concert-shot'), 'crossings/hansan-street');
    assert.equal(await concert.getAttribute('data-cheering'), '10');
    const encore = page.getByRole('button', { name: '앵콜 공연', exact: true });
    await page.evaluate(() => { diceQA.clock += 26000; });
    await encore.click();
    assert.equal(await concert.getAttribute('data-cheering'), '10');
    await page.evaluate(() => throwDice(.999, 1));
    await page.waitForFunction(() => document.querySelector('.concert-dice').dataset.score === '2000');
    assert.equal(await concert.getAttribute('data-cheering'), '20');
    assert.equal(await stage.evaluate(el => el.style.getPropertyValue('--cd-heat')), '1');
    if (process.env.OUT) {
      await page.waitForFunction(() => diceQA.stage.clock - diceQA.stage.births[19] > .35);
      await page.screenshot({ path: path.join(process.env.OUT, 'concert-crowd.png') });
    }
    await page.evaluate(() => { diceQA.clock += 50000; });
    await result.waitFor({ timeout: 16000 });
    await finish.click();
    const encoreResult = await page.evaluate(() => concertResult);
    assert.equal(encoreResult.score, 2000);
    assert.equal(encoreResult.cheering, 20);

    await page.setViewportSize({ width: 960, height: 540 });
    await page.evaluate(() => openDice(229, 0, 30, true));
    await center.waitFor();
    assert.deepEqual(await instruments.allTextContents(), ['거문고', '꽹과리·북', '아쟁']);
    assert.equal(await stage.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      return [...el.querySelectorAll('.cd-score, .cd-audience button, .cd-face, .cd-instrument, .cd-lamp')].every(node => {
        const box = node.getBoundingClientRect();
        return box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom;
      });
    }), true);
    assert.equal(await stage.evaluate(el => {
      const boardTop = el.querySelector('.cd-board').getBoundingClientRect().top;
      return [...el.querySelectorAll('.cast .who canvas')].every(canvas => canvas.getBoundingClientRect().top >= boardTop);
    }), true);
    if (process.env.OUT) await page.screenshot({ path: path.join(process.env.OUT, 'concert-compact.png') });
    await stage.locator('[data-sides="20"]').click();
    const gongAndDrum = stage.getByRole('button', { name: '꽹과리·북', exact: true });
    await gongAndDrum.click();
    assert.equal(await gongAndDrum.getAttribute('aria-pressed'), 'true');
    await page.evaluate(() => throwDice(.999));
    await page.waitForSelector('.die-target');
    assert.equal(await gongAndDrum.isDisabled(), true);
    await page.keyboard.press('1');
    await page.waitForFunction(() => diceQA.stage.dice[0].boosted);
    const multiplier = await page.evaluate(() => diceQA.stage.dice[0].multiplier);
    assert.ok(multiplier > 1.12 && multiplier < 1.25, '선택한 꽹과리·북의 받아치기 효과를 쓴다.');
    await page.waitForFunction(() => Number(document.querySelector('.concert-dice').dataset.score) > 0);
    await skip.click();
    assert.equal(await concert.getAttribute('data-cheering'), '0');
    await finish.click();
    assert.equal((await page.evaluate(() => concertResult)).score, 0);
    assert.deepEqual(errors, []);
    console.log('OK · 편성별 악기 목록과 효과, 황동 등불 6개, 관객 구제 10%, 공연 중 원화, 앵콜 2,000점, 스킵 0점, 콘솔 오류 0');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
