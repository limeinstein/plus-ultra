/* 이야기 수첩 교차 장면: 파일로 실행, 다섯 시점, 대화·저장·다시 읽기. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

const qa = process.env.CROSSINGS_SAVES_DIR;
const directories = { story:'story_smoke.js',song:'song_smoke.js',jhook:'jhook_smoke.js',gold:'gold_smoke.js',arslan:'arslan_smoke.js' };
const saves = qa ? Object.fromEntries(Object.entries(directories).map(([mode, dir]) =>
  [mode, fs.readFileSync(path.join(qa, dir, 'cleared-save.json'), 'utf8')])) : {};

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => (cb.name === 'loop'||String(cb).includes('.frameDue(')&&String(cb).includes('.scene.update(')) ? 0 : raf(cb);
    });
    await page.goto((process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : pathToFileURL(path.resolve(__dirname, '../index.html')).href), { waitUntil: 'domcontentloaded', timeout: 120000 });
    const deadline = Date.now() + 120000;
    while (!await page.evaluate(() => window.G?.Game?.sceneName === 'title')) {
      if (Date.now() >= deadline) throw new Error('타이틀 로딩 시간 초과');
      await page.waitForTimeout(150);
    }
    const hint = await page.evaluate(() => {
      window.freshCrossingSave = () => G.State.newGame({ name: '시험 제독', nation: 'PT', job: 'explorer', age: 22,
        birth: { m: 1, d: 1 }, st: { str: 50, int: 50, mar: 50, cha: 50 }, sk: {}, lg: {}, diff: 'normal' });
      const s = G.Game.state = freshCrossingSave();
      s.story = { prologue: true, found: [] };
      return G.Scenes.city.todo(G.CITY_DATA[0]).some(item => {
        if (!item.text.includes('리스본의 삐뚤어진 실밥')) return false;
        item.onClick();
        return true;
      });
    });
    assert.ok(hint, '리스본 도시 할 일에서 이야기 수첩을 연다');
    const first = page.locator('[data-crossing="soyoung_lisbon"]');
    assert.equal(await page.locator('[data-crossing]').count(), 1);
    assert.equal(await first.locator('xpath=ancestor::tr/td[1]').innerText(), '리스본 부두');
    await page.evaluate(() => { G.FX.dialogPanel.advanceMs = 10; });
    await first.click();
    await page.locator('.dialog-speech').waitFor();
    assert.match(await page.locator('.dialog-speech').innerText(), /리스본 부두/);
    await page.locator('.story-art-shot').waitFor();
    await page.waitForFunction(() => !G.Img.busy());
    const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
    assert.deepEqual(missing, []);
    const shotsDir = process.env.OUT || path.join(__dirname, '../artifacts/story-crossings');
    fs.mkdirSync(shotsDir, { recursive: true });
    await page.screenshot({ path: path.join(shotsDir, 'lisbon-crossing.png') });
    const firstResult = await page.evaluate(async () => {
      const s = G.Game.state;
      let choice = false;
      for (let i = 0; i < 200 && !s.story.crossings?.soyoung_lisbon; i++) {
        const button = document.querySelector('.modal-back .dlg .askrow button:last-child');
        if (button) { button.click(); choice = true; }
        else document.querySelector('.modal-back.catch .dlg')?.click();
        await new Promise(resolve => setTimeout(resolve, 45));
      }
      return { choice, seen: s.story.crossings?.soyoung_lisbon, log: s.log.filter(entry => entry.t.includes('삐뚤어진 실밥')).length,
        shown: [...document.querySelectorAll('[data-crossing]')].map(button => button.dataset.crossing),
        hint: G.StoryCrossings.todo(G.CITY_DATA[0]).length };
    });
    assert.deepEqual(firstResult, { choice: true, seen: true, log: 1, shown: ['soyoung_lisbon'], hint: 0 });
    await page.locator('.story-art-shot').waitFor({ state: 'detached' });
    await page.waitForFunction(() => document.querySelector('[data-crossing="soyoung_lisbon"]').closest('tr').cells[0].textContent === G.SONG.name);

    const result = await page.evaluate(async (saved) => {
      const X = G.StoryCrossings, entries = Object.entries(G.STORY_CROSSINGS);
      const result = [];
      const keys = new Set(entries.flatMap(([, scenes]) => scenes.map(scene => scene.art)));
      for (const scene of Object.values(G.SONG.concertEvents)) keys.add(scene.art);
      for (const key of keys) {
        const image = new Image();
        image.src = G.Img.src('crossings/' + key);
        await image.decode();
        if (image.naturalWidth !== 1008 || image.naturalHeight !== 448) throw Error(key + ' 이벤트 액자 크기');
      }
      let branches = 0;
      const shots = new Set();
      G.UI.ask = async (question, options, who) => {
        if (!question || !who.name || options.length < 2) throw Error('선택 대사 또는 화자 누락');
        branches++;
        return options[1].value;
      };
      G.StoryArt.show = async key => { if (!G.Img.has(key)) throw Error(key + ' 장면 원화 없음'); if (/^crossings\//.test(key)) shots.add(key); return true; };   // 본편 장면이 쓰는 원화는 세지 않는다
      G.StoryArt.end = async () => {};
      G.UI.say = async (line, who) => {
        if (!line || who.name && !who.portrait) throw new Error('대사 또는 화자 누락');
      };
      // 카디스에서 풀려난 뒤에만 사본이 열린다. 읽음 표시나 옛 일지가 직접 만난 사람을 늘리지 않는다.
      const sample = G.Game.state = freshCrossingSave();
      sample.arslan = { prologue: true, beats: { a4_seville: 1 } };
      function notebook() {
        const host = document.createElement('div');
        X.page(host, 'arslan');
        return host;
      }
      const cadiz = G.CITY_DATA[8];
      if (notebook().children.length || X.todo(cadiz).length) throw Error('몸값을 치르기 전에 사본이 열림');
      sample.arslan.beats.a4_ransom = 2;
      const copies = notebook();
      if (copies.querySelectorAll('h4').length !== 1 || copies.querySelector('h4').textContent !== '후대에 전해진 기록' ||
          copies.querySelectorAll('[data-crossing]').length !== 2 || !X.todo(cadiz)[0]?.text.includes('가족을 위한 사본')) throw Error('사본 목록과 도시 알림');
      sample.arslan.beats.a5_cairo = 3;
      sample.arslan.crossings = { mateus_soundings: true };
      G.Game.state = G.State.deserialize(G.State.serialize());
      const book = notebook();
      const headers = [...book.querySelectorAll('h4')].map(h => h.textContent);
      const rowText = row => [...row.cells].map(cell => cell.textContent);
      const rows = [...book.querySelectorAll('tr')].map(rowText);
      await book.querySelector('[data-crossing="adrian_copy"]').onclick();
      const restored = G.Game.state = G.State.deserialize(G.State.serialize());
      const reread = notebook().querySelector('[data-crossing="adrian_copy"]');
      await reread.onclick();
      const record = { headers, rows, after: rowText(reread.closest('tr')),
        logs: restored.log.filter(e => e.t.includes('몸값을 모은 서른한 집')).map(e => e.t) };
      branches = 0;
      shots.clear();
      for (const [mode, scenes] of entries) {
        let s;
        if (saved[mode]) {
          s = G.State.deserialize(saved[mode]);
        } else {
          s = freshCrossingSave();
          s[mode] = { prologue: true, end: 'done', finale: 1,
            beats: Object.fromEntries(scenes.filter(scene => scene.beat).map(scene => [scene.beat, 1])),
            found: scenes.filter(scene => scene.trace).map(scene => scene.trace) };
        }
        G.Game.state = s;
        const host = document.createElement('div');
        document.body.appendChild(host);
        X.page(host, mode);
        const initial = JSON.stringify([s.date, s.loc, s.player.gold, s.mates, s[mode].end, s[mode].finale, s[mode].beats]);
        for (const scene of scenes) {
          const btn = host.querySelector('[data-crossing="' + scene.id + '"]');
          if (!btn) throw Error(mode + ' 수첩에서 본편 완료 후에도 열리지 않음: ' + scene.id);
          await btn.onclick();
        }
        await host.querySelector('[data-crossing]').onclick();           // 다시 읽어도 항해 일지에 한 번 기록
        const reopened = G.State.deserialize(G.State.serialize());
        const sameMainStory = initial === JSON.stringify([s.date, s.loc, s.player.gold, s.mates, s[mode].end, s[mode].finale, s[mode].beats]);
        result.push({ mode, heroes: [...new Set(scenes.map(scene => scene.with))].sort(), count: scenes.length,
          log: s.log.filter(entry => /^(항해 중의 만남|후대에 전해진 기록) · /.test(entry.t)).length,
          saved: Object.keys(reopened[mode].crossings).length, sameMainStory });
        host.remove();
      }
      G.Game.state = freshCrossingSave();
      const ordinary = document.createElement('div');
      X.page(ordinary, 'story');
      const ordinaryCount = ordinary.children.length + X.todo(G.CITY_DATA[0]).length;

      const photo = G.Game.state = saved.story ? G.State.deserialize(saved.story) : freshCrossingSave();
      if (!photo.story) photo.story = { letter: true, found: [], started: G.U.dateNum(photo.date) };
      photo.story.end = null;
      let songAtAtlantis = false;
      G.Story.cut = async () => {};
      G.UI.window = () => ({ result: Promise.resolve('ok') });
      G.UI.say = async (line, who) => {
        if (who.name === '김소영' && /마지막 소절/.test(line)) {
          songAtAtlantis = G.Img.pick(who.portrait.img) === 'portraits/player/soyoung';
        }
      };
      await G.Story.ending();

      const gold = G.Game.state = saved.gold ? G.State.deserialize(saved.gold) : freshCrossingSave();
      if (!gold.gold) gold.gold = { prologue: true, beats: { a8_mateus: 1 }, flags: {} };
      delete gold.gold.beats.a8_letter;
      const island = G.DISC.atlantis;
      Object.assign(gold.loc, { mode: 'sea', lon: island.lon, lat: island.lat });
      G.StoryArt.line = G.StoryArt.end = async () => {};
      let goldLetter = false;
      G.UI.say = async line => { if (/조선 소리꾼과 지도를 맞대고 한 가락을 나눈/.test(line)) goldLetter = true; };
      await G.GoldSea.atSea();
      return { modes: result, record, ordinary: ordinaryCount, songAtAtlantis: songAtAtlantis && photo.story.end === 'done',
        goldLetter: goldLetter && gold.gold.beats.a8_letter != null, branches, shots: shots.size, frames: keys.size };
    }, saves);
    assert.equal(result.modes.length, 5);
    assert.deepEqual(result.record.headers, ['항해 중의 만남', '후대에 전해진 기록']);
    assert.deepEqual(result.record.rows, [
      ['마테우스 다 코스타', '닻을 먼저 내린 사람', '읽음'],
      ['카디스의 영수증', '가족을 위한 사본', '안 읽음'],
      ['카디스의 영수증', '몸값을 모은 서른한 집', '안 읽음']
    ]);
    assert.deepEqual(result.record.after, ['카디스의 영수증', '몸값을 모은 서른한 집', '읽음']);
    assert.deepEqual(result.record.logs, ['후대에 전해진 기록 · 몸값을 모은 서른한 집']);
    for (const item of result.modes) {
      assert.deepEqual(item.heroes, result.modes.map(x => x.mode).filter(mode => mode !== item.mode).sort());
      assert.equal(item.log, item.count);
      assert.equal(item.saved, item.count);
      assert.ok(item.sameMainStory);
    }
    assert.equal(result.ordinary, 0);
    assert.ok(result.songAtAtlantis, '마테우스 본편 엔딩에서 소영이 전용 초상으로 마지막 소절을 부른다');
    assert.ok(result.goldLetter, '아드리안이 돌섬에서 일지를 전하고 소영과 마테우스가 나눈 이야기를 들려준다');
    assert.ok(result.branches >= 22, '모든 시점에서 선택을 할 수 있다');
    assert.equal(result.shots, 12);
    assert.equal(result.frames, 15);
    const output=process.env.OUT||path.join(__dirname,'../artifacts/story_crossings_smoke.cjs');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'browser-checks.json'),JSON.stringify({...await page.evaluate(()=>({version:G.Scenes.title.version,channel:window.PU_WEB_CHANNEL||'stable'})),...result, oldSaves:!!qa,errors},null,2));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ ...result, oldSaves: !!qa, errors }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
