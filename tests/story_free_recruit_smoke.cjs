/* 자유 항해의 이야기 인물 등용과 철새 초상 검사. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async function () {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => {
      if (msg.type() === 'error' && !msg.location().url.startsWith('https://fonts.googleapis.com/')) errors.push(msg.text());
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });
    const result = await page.evaluate(async () => {
      const ok = (value, label) => { if (!value) throw new Error(label); };
      const s = G.Game.state = G.State.newGame({
        name: '검사 제독', nation: 'PT', job: 'explorer', age: 22, birth: { m: 3, d: 9 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal', gold: 50000
      });
      s.settings.res = 0.35;
      await G.Game.ensureGeo();
      const tavern = G.Scenes.city.B.tavern;
      const heroes = [
        ['story_mateus', 'story', { y: 1480, m: 5, d: 1 }],
        ['story_soyoung', 'song', { y: 1480, m: 5, d: 1 }],
        ['story_arslan', 'arslan', G.ARSLAN.start],
        ['story_jessica', 'jhook', G.JHOOK.start],
        ['story_adrian', 'gold', G.GOLD.start]
      ];
      const ready = id => G.Frontier.mateReady(G.MATE[id]);
      const face = id => G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(id)));
      const half = id => G.Img.pick(G.Img.chain.mateHalf(id));
      const confirm = G.UI.confirm, say = G.UI.say;
      G.UI.confirm = async () => true;
      G.UI.say = async () => {};
      // 등용이 업적을 달성하면 실제 확인 단추를 눌러 등용을 마친다.
      const closeAchievement = new MutationObserver(() => {
        document.querySelector('.win:has(.achv-pop) .foot button')?.click();
      });
      closeAchievement.observe(document.body, { childList: true, subtree: true });
      try {
        for (const [id, mode, start] of heroes) {
          const m = G.MATE[id];
          s.date = G.U.addDays(start, -1);
          ok(!ready(id), id + ' 등장일 전');
          s.date = { ...start };
          ok(ready(id) && face(id) === m.face && half(id) === m.halfKey, id + ' 등장일과 초상 한 쌍');
          s[mode] = {};
          ok(!ready(id), id + ' 이야기 모드 중복 차단');
          delete s[mode];
          const city = G.MateMove.where(id);
          s.loc = { mode: 'city', city: city.id, lon: city.lon, lat: city.lat };
          if (G.Game.sceneName !== 'city') G.Game.go('city', { cityId: city.id });
          ok(tavern.candidates(city).includes(m), id + ' 술집 후보');
          ok(await tavern.hireMate(city, m), id + ' 첫 등용');
          ok(!await tavern.hireMate(city, m) && s.mates.filter(row => row.id === id).length === 1, id + ' 중복 등용 차단');
        }
        s.date = { y: 1602, m: 3, d: 31 };
        s.front = null;
        G.Frontier.tick();
        ok(!ready('gs_yusuf') && !ready('gs_jin'), '1602년 선행 장면 전 조연 차단');
        s.date = { y: 1602, m: 4, d: 1 };
        const news = G.Frontier.tick().map(line => line.text).join(' ');
        for (const id of ['gs_yusuf', 'gs_jin']) {
          const m = G.MATE[id], city = G.MateMove.where(id);
          ok(ready(id) && tavern.candidates(city).includes(m) && news.includes(m.name), id + ' 선행 장면 날짜에 등장·소문');
          ok(await tavern.hireMate(city, m), id + ' 조연 등용');
        }
        // 이야기 밖에 만나는 사건이 따로 있는 사람은 자유 항해 술집에 서지 않는다 (2026-12-17 사용자 결정 — 셰헤라자드 제보)
        s.date = { y: 1497, m: 9, d: 4 };
        ok(['little_prince', 'jina', 'scheherazade'].every(id => !G.Story.isFreeCast(G.MATE[id]) && !G.MateMove.where(id)) &&
          !G.CITY_DATA.some(c => c && tavern.candidates(c).some(m => ['little_prince', 'jina', 'scheherazade'].includes(m.id))),
          '별에서 온 소년·지나·셰헤라자드는 자유 항해 술집 명부에 없다 (각자의 사건으로 만난다)');
        s.date = { y: 1480, m: 5, d: 1 };
        ok(!ready('sy_imcheosa') && !ready('jh_jane'), '권력자 등용 제외');
      } finally {
        closeAchievement.disconnect();
        G.UI.confirm = confirm;
        G.UI.say = say;
      }
      s.date = { y: 1509, m: 12, d: 31 };
      s.wander = null;
      G.Wander.apply();
      const generated = G.Wander.list();
      const originalIds = G.STORY_CREW.concat(G.OLYMPIAN_APOSTLES.map(m => m.id));
      const files = new Set(originalIds.map(id => G.Img.file('portraits/mates/' + id)));
      const reserved = new Set(files);
      const painted = generated.filter(m => m.face);
      for (const m of generated) {
        if (!m.face) {
          // 배정할 고유 그림이 없으면 같은 양식의 완성된 두 그림을 고른다.
          const key = face(m.id);
          ok(m.drawPortrait && key && G.Img.has(key) && half(m.id) === key + '_half' &&
            !key.startsWith('portraits/story-mates/') && !reserved.has(G.Img.file(key)), m.id + ' 대체 초상 한 쌍');
          continue;
        }
        const file = G.Img.file(face(m.id));
        ok(face(m.id) === m.face && half(m.id) === m.face + '_half' && !files.has(file), m.id + ' 고유 초상 한 쌍');
        files.add(file);
      }
      ok(painted.length >= 2, '옛 저장 검사용 항해사');
      const [a, b] = painted;
      a.face = 'portraits/mates/monteiro';
      b.face = 'portraits/mates/' + G.OLYMPIAN_APOSTLES[0].id;
      G.Wander.apply();
      ok(!originalIds.includes((a.face || '').split('/').pop()) && !originalIds.includes((b.face || '').split('/').pop()), '옛 저장의 일당·사도 초상 교정');
      s.date = { y: 1510, m: 1, d: 1 };
      G.Wander.newYear();
      const retired = new Set(s.wander.retiredFaces.map(key => G.Img.file(key)));
      ok(retired.size > 0 && G.Wander.list().every(m => !m.face || !retired.has(G.Img.file(m.face))), '다음 세대의 초상 재사용 차단');
      return { heroes: heroes.length, generated: generated.length, painted: painted.length, retired: retired.size };
    });
    assert.deepEqual(errors, []);
    console.log(JSON.stringify(result));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
