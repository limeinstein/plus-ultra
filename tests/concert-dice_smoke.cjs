/* 밤 항구 무대와 미러볼, 공연 중간 원화, 점수별 객석과 한 번의 구제 추첨, 앵콜과 결산. */
'use strict';
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader',
      '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const realFrame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : realFrame(fn);
    });
    await page.goto((process.env.WEB_BASE ? new URL('index.html', process.env.WEB_BASE).href : pathToFileURL(path.resolve(__dirname, '../index.html')).href), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => G?.Game?.sceneName === 'title', null, { polling: 100, timeout: 120000 });

    // 따로 띄운 판에서 다섯 종류를 차례로 던진다. 실제 공연의 점수와 악기 판정은 건드리지 않는다.
    const throws = await page.evaluate(() => {
      const Stage = G.HarborDiceStage, fx = G.FX.concertDice;
      const el = () => document.createElement('div');
      const board = new Stage(document.createElement('canvas'), el(), [el(), el()], () => {}, () => {}, () => {}, () => false);
      try {
        return Object.values(G.HarborDiceMeshes).map(model => {
          board.clear();
          const d = board.drop(model, 0, 0, {}, false);
          d.q = [0, 0, 0, 1];
          const entry = d.vy;
          let first, peak = 0, maxTrail = 0;
          for (let i = 0; i < 8 / Stage.step && !d.settled; i++) {
            board.tick(Stage.step);
            maxTrail = Math.max(maxTrail, d.trail.length);
            if (!first && d.bounces === 1) {
              first = { at: board.clock - d.born, y: d.y, rebound: d.vy };
              board.boost(d, false);
              first.tap = d.vy;
              first.spin = Math.hypot(...d.spin);
            }
            if (first && d.bounces === 0) peak = Math.max(peak, d.y - first.y);
          }
          return { entry, ...first, peak, settled: d.settled && !d.target && d.value > 0,
            trail: maxTrail === fx.trail.samples, sides: model.faces.length };
        });
      } finally { board.destroy(); }
    });
    for (const row of throws) {
      assert.ok(row.entry < 0 && row.at < 1 && row.rebound > 0 && row.tap > row.rebound &&
        row.spin >= 15 && row.peak > 225 && row.settled && row.trail, JSON.stringify(row));
    }

    await page.evaluate(() => {
      G.UI.say = async () => {};
      G.UI.ask = async (_, options) => options.find(o => o.value === 'learn')?.value || options[0].value;
      const getAudio = G.Audio.trackAudio;
      window.diceQA = { wall: 0, floor: 0, rolls: 0, drops: 0, chance: .099, mode: 'number', stage: null, audio: null, clock: 0, earnings: [], rescuedSettled: 0 };
      const now = Date.now;
      Date.now = () => now() + diceQA.clock;
      G.Audio.trackAudio = id => (diceQA.audio = getAudio(id));
      const lights = G.HarborLights.prototype, begin = lights.begin, accent = lights.accent;
      diceQA.accents = [];
      lights.begin = function (...args) {
        diceQA.lights = this;
        return begin.apply(this, args);
      };
      lights.accent = function (kind, x) {
        diceQA.accents.push(kind);
        return accent.call(this, kind, x);
      };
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
      proto.drop = function (model, index, lane, effects) {
        diceQA.stage = this;
        diceQA.drops++;
        const die = drop.call(this, model, index, lane, effects, diceQA.mode === 'blank');
        if (diceQA.mode === 'blank') diceQA.mode = 'number';
        if (!this.qaWrapped) {
          this.qaWrapped = true;
          const onRest = this.onRest;
          this.onRest = die => {
            const panel = document.querySelector('.concert-dice');
            const before = Number(panel.dataset.score);
            onRest(die);
            if (die.crowdChecked && die.value) diceQA.rescuedSettled++;
            const delta = Number(panel.dataset.score) - before;
            if (delta) diceQA.earnings.push({ delta, value: die.value, boosted: die.boosted, receipt: panel.querySelector('.cd-receipt').textContent });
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
        const value = die.model.faces.length;
        const maxRolls = Math.ceil((target - Number(panel.dataset.score)) / value);
        // 상한을 검사할 때는 정상 숫자 정착을 여러 번 통과시켜 긴 곡을 실제로 기다리지 않는다.
        for (let i = 0; i < maxRolls; i++) stage.onRest({ ...die, value, boosted: false });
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
    const fullNumberRanges = await page.evaluate(() => Object.entries(G.HarborDiceMeshes).every(([sides, mesh]) => {
      const numbers = mesh.faces.map(face => face.value).sort((a, b) => a - b);
      return numbers.length === Number(sides) && numbers.every((value, i) => value === i + 1);
    }));
    assert.ok(fullNumberRanges);
    assert.deepEqual(await instruments.allTextContents(), ['거문고', '꽹과리·북']);
    assert.equal(await instruments.filter({ hasText: '꽹과리·북' }).getAttribute('aria-pressed'), 'true');
    assert.equal(await stage.locator('.cd-lamp .cd-flame').count(), 6);
    await stage.locator('.bg[data-img="song/stages/0"]').waitFor();
    assert.match(await page.locator('.cd-place').textContent(), /이베리아/);
    assert.equal(await stage.locator('.cd-song').textContent(), await page.evaluate(() => G.SONG_RECORDINGS.iberia.title));
    const checkLights = async () => {
      await page.waitForFunction(() => document.querySelector('.cd-lights')?.width > 300, null, { polling: 100 });
      const geometry = await page.evaluate(() => {
        const cv = document.querySelector('.cd-lights'), board = document.querySelector('.cd-board');
        const a = cv.getBoundingClientRect(), b = board.getBoundingClientRect();
        const y = cv.height * G.FX.concertDice.lights.center;
        return { height: a.height - b.height, top: a.top - b.top, pointer: getComputedStyle(cv).pointerEvents,
          opacity: cv.getContext('2d').getImageData(cv.width / 2, y, 1, 1).data[3] };
      });
      assert.ok(Math.abs(geometry.height) < 1 && Math.abs(geometry.top) < 1 &&
        geometry.pointer === 'none' && geometry.opacity === 255, JSON.stringify(geometry));
    };
    await checkLights();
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
    assert.ok(await page.evaluate(() => diceQA.lights.audio === diceQA.audio &&
      diceQA.lights.timing === G.FX.concertDice.lights.beats.iberia));
    assert.equal(await start.isVisible(), false);
    assert.deepEqual(await page.evaluate(() => diceQA.stage.qaFirstWave), { dropped: 5, sameBeat: true, spread: 5 });
    await page.waitForFunction(() => diceQA.wall > 0);
    await page.waitForFunction(() => diceQA.earnings.length > 0);
    const firstScore = await page.evaluate(() => diceQA.earnings[0]);
    assert.ok(firstScore.value >= 1 && firstScore.delta === firstScore.value && !firstScore.boosted);
    assert.ok(firstScore.receipt.includes(`눈 ${firstScore.value} × 1.00 → +${firstScore.delta}점`));
    await page.waitForFunction(() => Number(document.querySelector('.concert-dice').dataset.score) >= 100);
    assert.ok(await page.evaluate(() => diceQA.floor >= 3), '큰 반동 뒤에 작은 반동이 이어진다.');
    assert.ok(Number(await concert.getAttribute('data-cheering')) >= 1);
    await page.evaluate(() => { diceQA.audio.currentTime = 95; });
    await stage.locator('.cd-lights.chorus').waitFor();
    await page.evaluate(() => {
      diceQA.audio.currentTime = diceQA.audio.duration * .51;
    });
    await page.waitForFunction(() => document.querySelector('.song-stage').dataset.concertShot);
    assert.ok((await stage.getAttribute('data-concert-shot')).startsWith('song/concerts/'));
    await page.evaluate(() => { diceQA.mode = 'blank'; });
    await page.waitForSelector('.die-target[aria-label*="0점 꽝"]');
    assert.equal(await page.evaluate(() => {
      const die = diceQA.stage.dice.find(d => d.danger);
      return diceQA.stage.placeBadge({ die, x: die.x, y: die.y }, []).text;
    }), '0');
    await page.waitForFunction(() => diceQA.stage.hands.length > 0);
    assert.equal(await concert.getAttribute('data-saves'), '1');
    assert.ok(await page.evaluate(() => ['cheer', 'rescue'].every(kind => diceQA.accents.includes(kind))));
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
    const socialBefore = await page.evaluate(() => G.Fame.get('so'));
    const shown = Number((await result.innerText()).match(/사교 명성\s*\+(\d+)/)[1]);
    await finish.click();
    const saved = await page.evaluate(() => concertResult);
    assert.equal(saved.so, shown, '공연 결과창의 사교 명성과 결산 일치');
    assert.equal(await page.evaluate(() => G.Fame.get('so')), socialBefore + shown, '공연에서 안내한 만큼 사교 명성 지급');
    assert.ok(await page.evaluate(() => diceQA.lights.stopped && !diceQA.lights.audio && !diceQA.lights.canvas.isConnected));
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
    assert.ok(await page.evaluate(() => !diceQA.lights.stopped && !diceQA.lights.audio && Number.isFinite(diceQA.lights.wave)));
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
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => openDice(229, 0, 30, true));
    await start.waitFor();
    await checkLights();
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
      const { stage } = diceQA;
      const die = { ...stage.dice[0], model: G.HarborDiceMeshes[6], target: document.createElement('button'),
        bonuses: new Map(), targetValue: null };
      const read = q => {
        die.q = q;
        stage.describeTarget(die);
        return { ...stage.placeBadge({ die, x: die.x, y: die.y }, []), label: die.target.getAttribute('aria-label') };
      };
      const first = read([0, 0, 0, 1]);
      const second = read([1, 0, 0, 0]);
      return first.rolling && first.text === '1' && first.label.endsWith('눈 1') &&
        second.rolling && second.text === '6' && second.label.endsWith('눈 6');
    }), '정착하기 전에 회전 방향을 바꾸면 위쪽 눈도 바뀐다.');
    await page.keyboard.press('1');
    await page.waitForFunction(() => diceQA.stage.dice[0].boosted);
    assert.ok(await page.evaluate(() => diceQA.lights.motion.matches && diceQA.lights.hit === -Infinity &&
      diceQA.accents.includes('drum') && !diceQA.stage.shake && diceQA.stage.dice.every(d => !d.trail.length)));
    const firstTap = await page.evaluate(() => diceQA.stage.dice[0].nextTapAt);
    await page.waitForFunction(tap => diceQA.stage.clock > tap, firstTap);
    await page.keyboard.press('1');
    assert.ok(await page.evaluate(tap => diceQA.stage.dice[0].nextTapAt > tap && diceQA.stage.dice[0].target, firstTap));
    assert.ok(await page.evaluate(() => {
      const { stage } = diceQA, model = G.HarborDiceMeshes[6];
      const make = (index, x, vx) => ({ model, index, x, vx, y: 210, vy: 0, radius: 43, spin: [0, 0, 0],
        q: [0, 0, 0, 1], bonuses: new Map(), changeAt: -Infinity });
      const die = make(0, 350, 180), mate = make(1, 412, -180);
      const allDice = stage.dice, contacts = stage.contacts;
      stage.dice = [die, mate];
      stage.contacts = new Set();
      try {
        stage.collideDice();
        Object.assign(die, { x: 350, vx: 180 });
        Object.assign(mate, { x: 412, vx: -180 });
        stage.collideDice();
        const read = (die, q) => stage.placeBadge({ die, q, x: die.x, y: die.y }, []).text;
        const tilt = Math.SQRT1_2;
        return die.bonuses.size === 1 && mate.bonuses.size === 1 &&
          die.bonuses.get(model.faces.find(face => face.value === 5)) === 1 &&
          mate.bonuses.get(model.faces.find(face => face.value === 2)) === 1 &&
          read(die, die.q) === '1' && read(mate, mate.q) === '1' &&
          read(die, [0, 0, tilt, tilt]) === '6' && read(mate, [0, 0, -tilt, tilt]) === '3' &&
          stage.waves.some(wave => wave.type === 'clash');
      } finally {
        stage.dice = allDice;
        stage.contacts = contacts;
      }
    }), '충돌 한 번에 맞닿은 면만 +1, 다른 윗면은 그대로.');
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
