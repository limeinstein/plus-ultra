/* 공연 언어 조건, 첨부 음원과 싱어롱 자막(재생 위치에 맞춰 지금 줄이 밝아짐), 건너뛴 뒤의 항해 진행을 확인한다. */
'use strict';
const fs=require('fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const lang = process.env.LOGH_SONG_LANG || 'ko';
const chinese = lang === 'zh-Hans' || lang === 'zh-Hant';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text() + ' ' + msg.location().url); });
    if (chinese) await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(lang => {
      localStorage.setItem('pu.lang', lang);
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : frame(callback);
    }, lang);
    await page.goto((process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : pathToFileURL(path.resolve(__dirname, '../index.html')).href), { waitUntil: 'domcontentloaded', timeout: 120000 });
    const deadline = Date.now() + 120000;
    while (!await page.evaluate(lang => window.G?.Game?.sceneName === 'title' && G.I18N.lang === lang, lang)) {
      if (Date.now() > deadline) throw Error('타이틀 로딩 시간 초과');
      await page.waitForTimeout(150);
    }
    const study = await page.evaluate(async () => {
      const { SongStory: song, State, Game, CITY_DATA, MATE } = G;
      await Game.ensureGeo();
      const s = song.start();
      s.song.prologue = 1;
      const lisbon = CITY_DATA[0], porto = CITY_DATA.find(c => c.id !== lisbon.id && c.region === lisbon.region && c.lang === lisbon.lang && c.port);
      const learning = () => s.player.lg[lisbon.lang];
      const locked = !song.canConcert(lisbon).ok;
      await song.arrive(lisbon, { arrive: true });
      await song.arrive(porto, { arrive: true });
      await song.arrive(lisbon, { arrive: true, load: true });
      const two = s.song.study[lisbon.region].visits === 2 && learning() === 0 && !song.canConcert(lisbon).ok;
      await song.arrive(lisbon, { arrive: true });
      const three = learning() === 1 && song.canConcert(lisbon).ok;
      const steppe = CITY_DATA.find(c => c.region === 7 && G.R.cityExists(c) && !s.player.lg[c.lang]);
      Object.assign(s.loc, { mode: 'city', lon: steppe.lon, lat: steppe.lat });
      Game.newDay();
      const noLodging = !s.song.study[7];
      Object.assign(s.loc, { mode: 'land' });
      Game.passDays(89);
      const eightyNine = s.song.study[7].days === 89 && !s.player.lg[steppe.lang];
      Game.newDay();
      const ninety = s.song.study[7].days === 90 && s.player.lg[steppe.lang] === 1;
      Object.assign(s.loc, { mode: 'sea', lon: lisbon.lon, lat: lisbon.lat });
      Game.newDay();
      const sailed = s.song.study[lisbon.region].days === 1;
      const reopened = State.deserialize(State.serialize());
      return { locked, two, three, noLodging, eightyNine, ninety, sailed, saved: reopened.song.study[7].days === 90,
        skills: [s.player.sk.music, ...['sy_woldam', 'sy_hwanggyu', 'sy_imcheosa'].map(id => MATE[id].sk.music)] };
    });
    assert.deepEqual(study, { locked: true, two: true, three: true, noLodging: true, eightyNine: true, ninety: true, sailed: true, saved: true, skills: [3, 3, 2, 2] });

    const tracks = await page.evaluate(async () => {
      const durations = {};
      for (const [id, track] of Object.entries(G.SONG_RECORDINGS)) {
        const audio = G.Audio.trackAudio('song-' + id);
        try {
          await new Promise((resolve, reject) => {
            const retry = setTimeout(() => reject(Error(id + ' 음원 준비 시간 초과')), 12000);
            audio.onloadedmetadata = () => { clearTimeout(retry); resolve(); };
            audio.onerror = () => { clearTimeout(retry); reject(Error(id + ' 음원 읽기 오류')); };
            audio.load();
          });
          await audio.play();const playingUntil=Date.now()+10000;while(audio.currentTime<.05){if(Date.now()>playingUntil)throw Error(id+' 실제 재생 시간 초과');await new Promise(r=>setTimeout(r,30));}
          durations[id] = { duration: audio.duration, verses: track.lyrics.length, started:true, currentTime:audio.currentTime };
        } finally {
          audio.onloadedmetadata = audio.onerror = null;
          audio.pause(); audio.removeAttribute('src'); audio.load();
        }
      }
      return durations;
    });
    assert.equal(Object.keys(tracks).length, 7);
    assert.ok(Math.abs(tracks.africa.duration - 160.76) < 0.1);
    for (const track of Object.values(tracks)) assert.ok(track.duration > 50 && track.verses >= 7);
    const songText = text => page.evaluate(text => G.SingAlong.lyricText(text), text);
    const button = async text => page.getByRole('button', { name: await page.evaluate(text => G.I18N.tx(text), text), exact: true });
    if (chinese) {
      const lyrics = await page.evaluate(() => [...new Set(Object.values(G.SONG_RECORDINGS).flatMap(track => [track.title, ...track.lyrics.flatMap(verse => verse.split('\n'))]))].map(text => [text, G.SingAlong.lyricText(text)]));
      assert.equal(lyrics.length, 171);
      for (const [original, translated] of lyrics) {
        assert.notEqual(translated, original, '가사 원문 ' + original);
        assert.match(translated, /\p{Script=Han}/u);
        assert.doesNotMatch(translated, /[가-힣]/);
      }
    }

    await page.evaluate(() => {
      const s = G.Game.state;
      const trackAudio = G.Audio.trackAudio;
      G.Audio.trackAudio = id => (window.activeSong = { id, audio: trackAudio(id) }).audio;
      G.UI.say = async () => {};
      G.UI.ask = async (text, options) => options.find(option => option.value === 'learn').value;
      s.loc.mode = 'city'; s.loc.city = 0;
      window.concertResult = G.SongStory.concert(G.CITY_DATA[0]);
    });
    assert.equal(await page.locator('.song-stage .song-recording-lyrics').count(), 0);   // 옆 가사 창 대신 싱어롱 자막
    await page.locator('.song-stage .cd-start').click();
    await page.waitForFunction(() => activeSong.id === 'song-iberia' && activeSong.audio.currentTime > 0.15, null, { polling: 100 });
    await page.locator('.song-stage.has-singalong .song-singalong.on').waitFor();
    // 재생 위치를 후렴의 「Meu coração」 줄로 옮기면 그 줄이 지금 줄로 밝아지고, 다음 줄이 아래에 뜬다
    const singAlong = await page.evaluate(async () => {
      const track = G.SONG_RECORDINGS.iberia, lines = G.SingAlong.lines(track, activeSong.audio.duration);
      const at = lines.find(line => /Meu coração/.test(line.text));
      activeSong.audio.currentTime = at.t0 + (at.t1 - at.t0) / 2;
      const until = Date.now() + 5000, el = document.querySelector('.song-stage .song-singalong');
      while (el.querySelector('.sa-cur').textContent !== G.SingAlong.lyricText(at.text)) { if (Date.now() > until) break; await new Promise(r => setTimeout(r, 50)); }
      const fill = +getComputedStyle(el.querySelector('.sa-cur b')).getPropertyValue('--p');
      return { lines: lines.length, cur: el.querySelector('.sa-cur').textContent, next: el.querySelector('.sa-next').textContent, filling: fill > 0.2 && fill < 0.9, oldLyricHidden: getComputedStyle(document.querySelector('.song-stage .lyric')).display === 'none' };
    });
    assert.equal(singAlong.cur, await songText('Meu coração, segue o vento'));
    assert.equal(singAlong.next, await songText('내가 꿈꾼 먼 빛을 향해'));
    assert.ok(singAlong.filling && singAlong.oldLyricHidden && singAlong.lines >= 28, JSON.stringify(singAlong));
    if (chinese) {
      const caption = page.locator('.song-stage .song-singalong');
      assert.match(await caption.getAttribute('aria-label'), /^歌[词詞]/);
      await page.evaluate(() => { activeSong.audio.currentTime = 20; });
      await caption.locator('.sa-cur').getByText(await songText('♪ 간주 ♪'), { exact: true }).waitFor({ timeout: 5000 });
    }
    await (await button('공연 건너뛰기')).click();
    await page.locator('.song-stage .result').waitFor();
    await (await button('무대를 정리한다')).click();
    const concert = await page.evaluate(async () => {
      const result = await concertResult;
      return { learned: result.learn, stopped: activeSong.audio.paused && !activeSong.audio.getAttribute('src'), once: G.Game.state.song.concerts === 1 };
    });
    assert.deepEqual(concert, { learned: true, stopped: true, once: true });

    // 잔지바르에서 배운 뒤 일지를 다시 열어 시에라리온에서도 같은 곡을 부른다.
    for (const [city, choice] of [[106, 'learn'], [91, '3']]) {
      await page.evaluate(({ city, choice }) => {
        const s = choice === 'learn' ? G.SongStory.start() : (G.Game.state = G.State.deserialize(G.State.serialize()));
        const c = G.CITY_DATA[city];
        s.song.prologue = 1;
        s.player.lg[c.lang] = 1;
        Object.assign(s.loc, { city, lon: c.lon, lat: c.lat });
        if (choice !== 'learn') G.Game.passDays(G.SONG.concert.rest);
        G.UI.ask = async (text, options) => options.find(o => o.value === choice && o.label.includes('Tucheze pamoja')).value;
        window.concertResult = G.SongStory.concert(c);
      }, { city, choice });
      await page.locator('.song-stage .cd-start').click();
      await page.waitForFunction(() => activeSong.id === 'song-africa' && activeSong.audio.currentTime > 0.15, null, { polling: 100 });
      await page.locator('.song-stage .bg[data-img="song/stages/3"]').waitFor();
      const caption = page.locator('.song-stage .song-singalong.on');
      assert.ok((await caption.getAttribute('aria-label')).includes(await songText('Tucheze pamoja — 함께 춤추자')));
      await page.evaluate(() => { activeSong.audio.currentTime = 96; });
      await caption.locator('.sa-cur').getByText(await songText('Tucheze pamoja'), { exact: true }).waitFor({ timeout: 5000 });
      assert.equal(await caption.locator('.sa-next').textContent(), await songText('한 발 더, 이 리듬을 따라'));
      await (await button('공연 건너뛰기')).click();
      await (await button('무대를 정리한다')).click();
      assert.deepEqual(await page.evaluate(async () => ({
        learned: (await concertResult).learn, rep: G.Game.state.song.rep,
        stopped: activeSong.audio.paused && !activeSong.audio.getAttribute('src')
      })), { learned: choice === 'learn', rep: [3], stopped: true });
    }

    await page.evaluate(() => {
      const s = G.SongStory.start();
      s.song.pro = G.SONG.prologue.stages.findIndex(stage => stage.id === 'night');
      s.settings.res = .35;
      G.Game.go('city', { cityId: G.SONG.home, load: true });
    });
    await page.waitForFunction(() => G.Town.active() && !G.Scenes.city.isBusy());
    await page.evaluate(() => {
      G.Town.redraw();
      window.introContinued = false;
      G.Scenes.city.visit('tavern').then(() => { window.introContinued = G.SongStory.stage()?.id !== 'night'; });
    });
    await page.waitForFunction(() => activeSong.id === 'song-night' && activeSong.audio.currentTime > 0.15, null, { polling: 100 });
    await page.evaluate(() => { const at = G.SingAlong.lines(G.SONG_RECORDINGS.night).find(line => /내 목소리 먼저 보내리/.test(line.text)); activeSong.audio.currentTime = at.t0 + 0.5; });
    await page.waitForFunction(line => document.querySelector('.song-event-lines .song-singalong.on .sa-cur')?.textContent === line, await songText('내 목소리 먼저 보내리'), { polling: 100, timeout: 5000 });
    const checkCaptionBounds = async () => {
      const bounds = await page.evaluate(() => {
        const box = document.querySelector('.song-recording-layer .song-shot').getBoundingClientRect();
        const caption = document.querySelector('.song-event-lines .sa-cur').getBoundingClientRect();
        const skip = document.querySelector('.song-event-skip').getBoundingClientRect();
        return { below: caption.top - box.bottom, offset: (caption.left + caption.right - box.left - box.right) / 2,
          bottomGap: innerHeight - skip.bottom, rightGap: innerWidth - skip.right,
          separateWindow: !!document.querySelector('.song-recording-layer .win'),
          heading: getComputedStyle(document.querySelector('.song-event-lines .sa-head')).display, busy: G.UI.busy() };
      });
      assert(bounds.below >= 0 && Math.abs(bounds.offset) < 2 && bounds.bottomGap >= 0 && bounds.rightGap >= 0 &&
        !bounds.separateWindow && bounds.heading === 'none' && bounds.busy, JSON.stringify(bounds));
    };
    await checkCaptionBounds();
    if (process.env.SHOT_DIR) {
      fs.mkdirSync(process.env.SHOT_DIR, { recursive: true });
      await page.waitForFunction(() => !G.Img.busy());
      assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k))), []);
      await page.screenshot({path:path.join(process.env.SHOT_DIR,'hansando-night.png')});
    }
    await page.setViewportSize({width:640,height:360});
    await page.evaluate(() => G.Game.setUiSize('max'));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await checkCaptionBounds();
    await (await button('노래 건너뛰기')).click();
    await page.waitForFunction(() => introContinued && activeSong.audio.paused && !activeSong.audio.getAttribute('src'), null, { polling: 100 });
    assert.equal(await page.locator('.song-recording-layer, .song-shot').count(), 0);
    // 끝까지 불렀을 때는 입력 없이 이어진다. 사건 그림이 없는 재생 경로도 확인한다.
    await page.evaluate(() => { window.songEnded = false; G.SongStory.recordedScene('night').then(() => { window.songEnded = true; }); });
    await page.waitForFunction(() => activeSong.audio.currentTime > 0 && Number.isFinite(activeSong.audio.duration));
    await page.evaluate(() => { activeSong.audio.currentTime = activeSong.audio.duration - .25; });
    await page.waitForFunction(() => songEnded && activeSong.audio.paused && !document.querySelector('.song-recording-layer'));
    await page.evaluate(() => {
      G.Audio.trackAudio = () => null;
      window.fallbackSong = G.SongStory.recordedScene('night');
    });
    const lyrics = page.locator('.song-recording-lyrics');
    assert.equal(await lyrics.getAttribute('open'), '');
    if (chinese) assert.doesNotMatch(await lyrics.innerText(), /[가-힣]/);
    await page.keyboard.press('Tab');
    assert(await lyrics.locator('summary').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.evaluate(() => window.fallbackSong);
    const output=process.env.OUT||path.join(__dirname,'../artifacts/song_recordings_smoke.cjs');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'browser-checks.json'),JSON.stringify({...await page.evaluate(()=>({version:G.Scenes.title.version,channel:window.PU_WEB_CHANNEL||'stable'})),study,tracks,concert,intro:'건너뛰기 뒤 이야기를 계속함',errors},null,2));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ study, tracks, concert, singAlong, intro: '건너뛰기 뒤 이야기를 계속함', errors }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
