/* 공연 언어 조건, 첨부 음원과 싱어롱 자막(재생 위치에 맞춰 지금 줄이 밝아짐), 건너뛴 뒤의 항해 진행을 확인한다. */
'use strict';
const fs=require('fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : frame(callback);
    });
    await page.goto((process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : pathToFileURL(path.resolve(__dirname, '../index.html')).href), { waitUntil: 'domcontentloaded', timeout: 120000 });
    const deadline = Date.now() + 120000;
    while (!await page.evaluate(() => window.G?.Game?.sceneName === 'title')) {
      if (Date.now() > deadline) throw Error('타이틀 로딩 시간 초과');
      await page.waitForTimeout(150);
    }
    const study = await page.evaluate(async () => {
      const { SongStory: song, State, Game, CITY_DATA, MATE } = G;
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
    assert.equal(Object.keys(tracks).length, 6);
    for (const track of Object.values(tracks)) assert.ok(track.duration > 50 && track.verses >= 7);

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
      while (!/Meu coração/.test(el.querySelector('.sa-cur').textContent)) { if (Date.now() > until) break; await new Promise(r => setTimeout(r, 50)); }
      const fill = +getComputedStyle(el.querySelector('.sa-cur b')).getPropertyValue('--p');
      return { lines: lines.length, cur: el.querySelector('.sa-cur').textContent, next: el.querySelector('.sa-next').textContent, filling: fill > 0.2 && fill < 0.9, oldLyricHidden: getComputedStyle(document.querySelector('.song-stage .lyric')).display === 'none' };
    });
    assert.match(singAlong.cur, /Meu coração/);
    assert.match(singAlong.next, /내가 꿈꾼 먼 빛을 향해/);
    assert.ok(singAlong.filling && singAlong.oldLyricHidden && singAlong.lines >= 28, JSON.stringify(singAlong));
    await page.getByRole('button', { name: '공연 건너뛰기', exact: true }).click();
    await page.locator('.song-stage .result').waitFor();
    await page.getByRole('button', { name: '무대를 정리한다', exact: true }).click();
    const concert = await page.evaluate(async () => {
      const result = await concertResult;
      return { learned: result.learn, stopped: activeSong.audio.paused && !activeSong.audio.getAttribute('src'), once: G.Game.state.song.concerts === 1 };
    });
    assert.deepEqual(concert, { learned: true, stopped: true, once: true });

    await page.evaluate(() => {
      window.introResult = G.SongStory.play([{ recording: 'night' }]).then(() => { window.introContinued = true; });
    });
    await page.waitForFunction(() => activeSong.id === 'song-night' && activeSong.audio.currentTime > 0.15, null, { polling: 100 });
    await page.evaluate(() => { const at = G.SingAlong.lines(G.SONG_RECORDINGS.night).find(line => /내 목소리 먼저 보내리/.test(line.text)); activeSong.audio.currentTime = at.t0 + 0.5; });
    await page.waitForFunction(() => /내 목소리 먼저 보내리/.test(document.querySelector('.song-singalong.boxed.on .sa-cur')?.textContent || ''), null, { polling: 100, timeout: 5000 });
    await page.getByRole('button', { name: '노래 건너뛰기', exact: true }).click();
    await page.waitForFunction(() => introContinued && activeSong.audio.paused && !activeSong.audio.getAttribute('src'), null, { polling: 100 });
    const output=process.env.OUT||path.join(__dirname,'../artifacts/song_recordings_smoke.cjs');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'browser-checks.json'),JSON.stringify({...await page.evaluate(()=>({version:G.Scenes.title.version,channel:window.PU_WEB_CHANNEL||'stable'})),study,tracks,concert,intro:'건너뛰기 뒤 이야기를 계속함',errors},null,2));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ study, tracks, concert, singAlong, intro: '건너뛰기 뒤 이야기를 계속함', errors }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
