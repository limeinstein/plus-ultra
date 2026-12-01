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
      window.diceQA = { wall: 0, floor: 0, rolls: 0, drops: 0, chance: .099, mode: 'number', stage: null, audio: null, clock: 0, earnings: [], rescuedSettled: 0 };
      const now = Date.now;
      Date.now = () => now() + diceQA.clock;
      G.Audio.trackAudio = id => (diceQA.audio = getAudio(id));
      const proto = G.HarborDiceStage.prototype;
      const drop = proto.drop;
      const impact = proto.impact;
      const dropWave = proto.dropWave;
      proto.dropWave = function (...args) {
        const dropped = dropWave.apply(this, args);
        if (dropped && this.qaFirstWave == null) {
          const dice = this.dice.slice();
          this.qaFirstWave = { dropped, sameBeat: dice.every(d => d.born === dice[0].born), spread: new Set(dice.map(d => d.x)).size };
        }
        return dropped;
      };
      proto.impact = function (type, ...args) {
        diceQA[type]++;
        return impact.call(this, type, ...args);
      };
      proto.drop = function (model, value, index, lane, effects) {
        diceQA.stage = this;
        diceQA.drops++;
        const valueForTest = diceQA.mode === 'blank' ? 0 : diceQA.mode === 'small' ? 1 : Math.max(...model.faces.map(face => face.value));
        const die = drop.call(this, model, valueForTest, index, lane, effects);
        if (diceQA.mode === 'blank') diceQA.mode = 'small';
        if (!this.qaWrapped) {
          this.qaWrapped = true;
          const onRest = this.onRest;
          this.onRest = die => {
            const panel = document.querySelector('.concert-dice');
            const before = Number(panel.dataset.score);
            onRest(die);
            if (die.crowdChecked && die.value) diceQA.rescuedSettled++;
            const delta = Number(panel.dataset.score) - before;
            if (delta) diceQA.earnings.push({ delta, value: die.value, boosted: die.boosted });
          };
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
        }
        return die;
      };
      window.settleTo = target => {
        const { stage } = diceQA, die = stage.dice[0];
        const panel = document.querySelector('.concert-dice');
        const maxRolls = Math.ceil((target - Number(panel.dataset.score)) / die.maxFace);
        // 상한을 검사할 때는 정상 숫자 정착을 여러 번 통과시켜 긴 곡을 실제로 기다리지 않는다.
        for (let i = 0; i < maxRolls; i++) stage.onRest({ ...die, value: die.maxFace, boosted: false });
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
        if (fullBand) {
          s.mates.push({ id: 'sy_imcheosa', loyal: 100 });
          const guest = Object.keys(G.MATE).find(id => !id.startsWith('sy_') && (G.MATE[id].sk || {}).music >= 1);
          const accompanist = { id: guest, loyal: 100, items: [{ id: 'haegeum' }] };
          s.mates.push(accompanist);
          G.Cabins.rooms = () => ['musicroom', 'musicroom'];
          G.Cabins.occupant = i => i ? accompanist : s.mates.find(m => m.id === 'sy_woldam');
          G.Cabins.ensembles = () => [];
          s.song.crowd = 5000;
        }
        G.FX.song = sec ? { sec, fast: true } : undefined;
        window.concertResult = G.SongStory.todo(c).find(row => row.hot && row.onClick).onClick();
      };
      openDice(0, 2500);
    });
    const stage = page.locator('.song-stage');
    const concert = stage.locator('.concert-dice');
    const instruments = stage.locator('.cd-instrument');
    const start = stage.locator('.cd-start');
    const result = stage.locator('.result');
    const finish = page.getByRole('button', { name: '무대를 정리한다', exact: true });
    const skip = page.getByRole('button', { name: '공연 건너뛰기', exact: true });
    await stage.waitFor();
    assert.deepEqual(await instruments.allTextContents(), ['거문고', '꽹과리·북']);
    assert.equal(await instruments.filter({ hasText: '꽹과리·북' }).getAttribute('aria-pressed'), 'true');
    assert.equal(await stage.locator('.cd-lamp .cd-flame').count(), 6);
    await page.waitForFunction(() => {
      const window = document.querySelector('.concert-dice-win');
      return ['.cd-title-plate .dialog-art-nameplate img', '.cd-footer .dialog-art-panel img', '.cd-start .dialog-art-button img']
        .every(selector => window.querySelector(selector)?.naturalWidth > 0);
    });
    assert.equal(await stage.getAttribute('data-concert-shot'), null);
    assert.equal(await page.evaluate(() => !!diceQA.audio || diceQA.drops > 0), false);
    await stage.locator('[data-sides="20"]').click();
    await start.click();
    await page.waitForFunction(() => diceQA.audio?.currentTime > 0 && diceQA.stage?.qaFirstWave);
    assert.equal(await start.isVisible(), false);
    assert.deepEqual(await page.evaluate(() => diceQA.stage.qaFirstWave), { dropped: 5, sameBeat: true, spread: 5 });
    await page.waitForFunction(() => diceQA.wall > 0);
    await page.waitForFunction(() => diceQA.earnings.length > 0);
    assert.deepEqual(await page.evaluate(() => diceQA.earnings[0]), { delta: 11, value: 11, boosted: false });
    assert.match(await stage.locator('.cd-receipt').innerText(), /눈 11 × 1\.00 → \+11점/);
    await page.waitForFunction(() => Number(document.querySelector('.concert-dice').dataset.score) >= 100);
    assert.ok(await page.evaluate(() => diceQA.floor >= 3), '큰 반동 뒤에 작은 반동이 이어진다.');
    assert.ok(Number(await concert.getAttribute('data-cheering')) >= 1);
    await page.evaluate(() => {
      diceQA.audio.currentTime = diceQA.audio.duration * .51;
    });
    await page.waitForFunction(() => document.querySelector('.song-stage').dataset.concertShot);
    assert.ok((await stage.getAttribute('data-concert-shot')).startsWith('song/concerts/'));
    await page.evaluate(() => { diceQA.mode = 'blank'; });
    await page.waitForSelector('.die-target[aria-label*="꽝 징조"]');
    assert.equal(await page.evaluate(() => {
      const die = diceQA.stage.dice.find(d => !d.value);
      return diceQA.stage.placeBadge({ die, x: die.x, y: die.y }, []).text;
    }), '! 꽝');
    await page.waitForFunction(() => diceQA.stage.hands.length > 0);
    assert.equal(await concert.getAttribute('data-saves'), '1');
    assert.equal(await page.evaluate(() => diceQA.rolls), 1);
    if (process.env.OUT) await page.screenshot({ path: path.join(process.env.OUT, 'concert-shot-and-save.png') });
    await page.waitForFunction(() => diceQA.rescuedSettled === 1);
    await page.evaluate(() => { diceQA.chance = .10; diceQA.mode = 'blank'; });
    await result.waitFor();
    assert.equal(await concert.getAttribute('data-saves'), '1');
    assert.equal(await page.evaluate(() => diceQA.rolls), 2, '확률은 프레임마다 되풀이하지 않는다.');
    const savedScore = Number(await concert.getAttribute('data-score'));
    assert.ok(savedScore >= 100 && savedScore < 1500);
    assert.equal(await page.evaluate(() => diceQA.audio.paused && !diceQA.audio.getAttribute('src')), true);
    await finish.click();
    const saved = await page.evaluate(() => concertResult);
    assert.equal(saved.score, savedScore);
    assert.equal(saved.cheering, Math.floor(savedScore / 100));

    await page.evaluate(() => { diceQA.chance = .099; diceQA.mode = 'number'; openDice(229, 5000, 120); });
    await stage.waitFor();
    assert.equal(await stage.getAttribute('data-concert-event'), 'trio');
    assert.equal(await stage.getAttribute('data-concert-shot'), null);
    await stage.locator('[data-sides="20"]').click();
    await page.evaluate(() => { diceQA.generatedStart = Date.now(); });
    await start.click();
    await page.waitForSelector('.die-target[aria-label^="8번"]');
    await page.keyboard.press('8');
    assert.equal(await page.evaluate(() => diceQA.stage.dice.find(die => die.index === 7).boosted), true);
    await page.evaluate(() => settleTo(1500));
    assert.equal(await concert.getAttribute('data-score'), '1500');
    assert.equal(await stage.locator('.die-target').count(), 0);
    assert.equal(await result.count(), 0, '상한에 닿아도 곡이 끝날 때까지 공연을 유지한다.');
    await page.evaluate(() => { diceQA.clock += diceQA.generatedStart + 66000 - Date.now(); });
    await page.waitForFunction(() => document.querySelector('.song-stage').dataset.concertShot);
    assert.equal(await stage.getAttribute('data-concert-shot'), 'crossings/hansan-street');
    assert.equal(await concert.getAttribute('data-cheering'), '15');
    const encore = page.getByRole('button', { name: '앵콜 공연', exact: true });
    await page.evaluate(() => { diceQA.clock += diceQA.generatedStart + 123000 - Date.now(); });
    await encore.click();
    assert.equal(await concert.getAttribute('data-cheering'), '15');
    await page.waitForSelector('.die-target');
    await page.evaluate(() => settleTo(3000));
    assert.equal(await concert.getAttribute('data-score'), '3000');
    assert.equal(await concert.getAttribute('data-cheering'), '30');
    assert.equal(await stage.evaluate(el => el.style.getPropertyValue('--cd-heat')), '1');
    if (process.env.OUT) {
      await page.waitForFunction(() => diceQA.stage.clock - diceQA.stage.births[29] > .35);
      await page.screenshot({ path: path.join(process.env.OUT, 'concert-crowd.png') });
    }
    await page.evaluate(() => { diceQA.clock += 123000; });
    await result.waitFor({ timeout: 16000 });
    await finish.click();
    const encoreResult = await page.evaluate(() => concertResult);
    assert.equal(encoreResult.score, 3000);
    assert.equal(encoreResult.cheering, 30);

    await page.setViewportSize({ width: 960, height: 540 });
    await page.evaluate(() => openDice(229, 0, 30, true));
    await start.waitFor();
    assert.deepEqual(await instruments.allTextContents(), ['거문고', '꽹과리·북', '아쟁', '해금']);
    assert.equal(await stage.locator('.cd-guest-wing .who').count(), 1, '주연과 음악실 인원이 중복되지 않는다.');
    assert.equal(await stage.locator('[data-sides="20"]').getAttribute('aria-disabled'), 'false', '누적 관객만으로도 해금한다.');
    assert.equal(await stage.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      return [...el.querySelectorAll('.cd-score, .cd-start, .cd-rules, .cd-face, .cd-instrument, .cd-lamp')].every(node => {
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
    await start.click();
    await page.waitForSelector('.die-target');
    assert.deepEqual(await page.evaluate(() => diceQA.stage.qaFirstWave), { dropped: 3, sameBeat: true, spread: 3 });
    assert.ok(await page.evaluate(() => {
      const { stage } = diceQA, die = stage.dice[0], clock = stage.clock;
      const read = () => stage.placeBadge({ die, x: die.x, y: die.y }, []);
      stage.clock = die.born + .01;
      const first = read();
      stage.clock = die.born + .18;
      const second = read();
      stage.clock = die.revealAt + .01;
      const revealed = read();
      stage.clock = clock;
      return first.rolling && first.text !== second.text && !revealed.rolling && revealed.text === String(die.value);
    }), '낙하 직후에는 윗면 숫자가 바뀌고, 표시된 눈이 정해진다.');
    await page.keyboard.press('1');
    await page.waitForFunction(() => diceQA.stage.dice[0].boosted);
    const firstTap = await page.evaluate(() => diceQA.stage.dice[0].nextTapAt);
    await page.waitForFunction(tap => diceQA.stage.clock > tap, firstTap);
    await page.keyboard.press('1');
    assert.ok(await page.evaluate(tap => diceQA.stage.dice[0].nextTapAt > tap && diceQA.stage.dice[0].target, firstTap));
    assert.ok(await page.evaluate(() => {
      const { stage } = diceQA, die = stage.dice[0];
      const mate = stage.dice.find(d => d !== die) || stage.drop(die.model, 1, 1, 0, die.effects);
      Object.assign(die, { x: 350, y: 210, vx: 180, vy: 0, value: 1, rest: 0 });
      Object.assign(mate, { x: 412, y: 210, vx: -180, vy: 0, value: mate.maxFace, rest: 0 });
      const allDice = stage.dice;
      stage.dice = [die, mate];
      stage.contacts.clear();
      stage.collideDice();
      stage.collideDice();
      stage.dice = allDice;
      const badge = stage.placeBadge({ die, x: die.x, y: die.y }, []);
      return die.value === 2 && mate.value === mate.maxFace && badge.text === '2' && badge.flash > 0 && stage.waves.some(wave => wave.type === 'clash');
    }), '실제 충돌에서 한 번만 +1, 최대 눈은 그대로.');
    await page.evaluate(() => { diceQA.earnings.length = 0; });
    assert.equal(await page.evaluate(() => {
      const { stage } = diceQA;
      const die = stage.dice.find(d => d.boosted);
      Object.assign(die, { value: 5, effects: { ...die.effects, rate: 125 } });
      stage.onRest(die);
      return diceQA.earnings.at(-1)?.delta;
    }), 7, '5 × 1.25는 1점 단위로 올림해 7점.');
    await skip.click();
    assert.equal(await concert.getAttribute('data-cheering'), '0');
    await finish.click();
    assert.equal((await page.evaluate(() => concertResult)).score, 0);
    assert.deepEqual(errors, []);
    console.log('OK · 기본 3개·최대 5개 동시 낙하, 8번 키, 1점 단위 득점, 관객 구제 10%, 공연 중 원화, 본공연 1,500점·앵콜 3,000점, 스킵 0점, 콘솔 오류 0');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
