/* 발견 직후 육상·항해 지도와 해도에서 추적 단서가 사라지는지 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title', null, { timeout: 120000 });

    const result = await page.evaluate(async () => {
      const check = (value, msg) => { if (!value) throw Error(msg); };
      G.Scenes.title.exit(); await G.Loader.hide(); G.UI.clearScreen();
      G.State.newGame({ name: '지도 단서 검사', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      await G.Game.ensureGeo();
      const s = G.Game.state, D = G.Disc, X = G.Explore, A = G.AnimalTracking;
      s.settings.res = .35;
      s.date = { y: 1600, m: 3, d: 21 };
      const ctx = document.createElement('canvas').getContext('2d');
      const project = () => [100, 65];
      G.UI.say = async () => {}; G.UI.toast = () => {}; G.U.sleep = async () => {};
      G.Scenes.discoveryCard = async () => {}; G.Scenes.discoveryVoices = async () => {};
      G.Scenes.city.news = async () => {};
      G.Scenes.discoveryReveal = async () => true;
      for (const [name, method] of [['Names', 'offer'], ['FolkJoin', 'afterFind'], ['Achieve', 'afterFind'],
        ['Banter', 'play'], ['Mirage', 'vanish'], ['OlympianApostles', 'afterFind']]) {
        if (G[name]) G[name][method] = async () => {};
      }
      G.Disc.takeRelic = async () => {};

      const pet = G.DISC.shiba;
      const petPos = A.position(pet);
      check(A.visible('land', petPos.lon, petPos.lat).includes(pet), '발견 전 시바견 표시');
      const pending = D.find(pet, 'land');
      check(!A.visible('land', petPos.lon, petPos.lat).includes(pet), '발견 직후 지도에 시바견이 남음');
      check(await pending, '시바견 발견');
      const freshFootprint = { t: 0, pos: [0, 0], width: 12, angle: 0, kind: 'dog' };
      const stamps = { rows: [{ ...freshFootprint, disc: pet.id }, freshFootprint] };
      G.AnimalEncounter.drawFootprints(ctx, { stamps, time: 0, toScreen: project }, 0, 0);
      check(stamps.rows.length === 1 && stamps.rows[0] === freshFootprint, '발견 단서 발자국만 제거');

      const checked = new Set();
      for (const [mode, sceneArg] of [['land', { from: 0 }], ['sea', { depart: 0 }]]) {
        await G.Game.go(mode, sceneArg);
        const scene = G.Scenes[mode], st = scene.runtime();
        st.paused = true;
        const eligible = G.DISCOVERIES.filter(d => d.how === mode && !D.foundByMe(d.id) &&
          !d.needEquinox && !G.SeaMonsters.is(d.id) && Number.isFinite(d.lon) && Number.isFinite(d.lat));
        const samples = [...new Map(eligible.map(d => [D.isPlant(d) ? 'plant' : d.cat, d])).values()];
        if (mode === 'sea') samples.push(G.DISC.dolphin);
        for (const d of samples) {
          s.marks = { [d.id]: { mode } };
          const dolphin = d === G.DISC.dolphin;
          if (dolphin) check(A.visible(mode, d.lon, d.lat).includes(d), '발견 전 돌고래 표시');
          // 앞선 발견과 조사가 필요한 표식은 현장 단서를 얻은 뒤에만 선택된다.
          if (d.chainStudy && !D.available(d)) {
            check(!X.markers(s.loc.lon,s.loc.lat,mode).length, '조사 전 표식 노출 ' + d.id);
            d.need.forEach(id => {s.disc[id] = {found:true, me:true};});
            check(D.finishStudy(d,d.chainSource), '현장 단서 확인 ' + d.id);
          }
          if (!D.hasFieldClue(d)) {
            D.addHint(d.id,'contract');
            check(D.hasFieldClue(d), '발견에 필요한 단서 ' + d.id);
          }
          st.marks = X.markers(s.loc.lon, s.loc.lat, mode);
          st.marksVer = X.ver;
          const stale = st.marks.slice();
          check(stale.length === 1 && X.markerAt(stale, project, 100, 65), '발견 전 선택 ' + d.id);
          const was = X.ver;
          // 획득은 공통 함수를 사용하고 발견물마다 다른 전투·선택은 건너뛴다.
          check(await D.find(d, 'special'), '발견 ' + d.id);
          check(X.ver > was, '표식 목록 갱신 ' + d.id);
          check(!X.markerAt(stale, project, 100, 65), '이전 목록에서 선택 가능 ' + d.id);
          ctx.clearRect(0, 0, 300, 150);
          X.drawMarker(ctx, stale[0], project(), 40, 2, 'sans-serif');
          check(!ctx.getImageData(0, 0, 300, 150).data.some(Boolean), '이전 목록이 그려짐 ' + d.id);
          for (let frame = 0; frame < 6 && st.marksVer !== X.ver; frame++) scene.update(0);
          check(!st.marks.some(m => m.d.id === d.id), '실제 장면에 표식이 남음 ' + d.id);
          check(!G.Info.chartMarks(ctx, project, 15, 20, 300, 150, s.loc).length, '해도에 표식이 남음 ' + d.id);
          if (dolphin) check(!A.visible(mode, d.lon, d.lat).includes(d), '발견 뒤 돌고래가 보임');
          checked.add(D.isPlant(d) ? 'plant' : d.cat);
        }
      }

      G.Game.state = G.State.deserialize(G.State.serialize());
      check(!A.visible('land', petPos.lon, petPos.lat).includes(pet), '저장 복원 후 시바견이 보임');
      const saved = G.Game.state;
      check(Object.keys(saved.marks).length === 1 && !X.markers(saved.loc.lon, saved.loc.lat, 'sea').length,
        '저장에 남은 정찰 기록이 발견 단서로 다시 표시됨');
      return [...checked];
    });
    assert.deepEqual(errors, []);
    console.log('PASS: ' + result.join(', ') + ' 지도 단서, 시바견·돌고래, 저장 복원, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
