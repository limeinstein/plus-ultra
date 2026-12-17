/* 새 항해의 첫 도시에서 명성 0으로 실제로 맞을 수 있는 부하를 센다. */
'use strict';
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (existsSync(chrome) ? chrome : undefined),
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' || String(cb).includes('.frameDue(') ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });
    const modes = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.U.rng = G.U.makeRng(20261217);
      // 월급 확인과 인사만 건너뛴다. 고용 판정과 배치는 게임에서 처리한다.
      G.UI.confirm = async () => true;
      G.UI.say = async () => {};
      G.Achieve.afterHire = async () => {};
      return [...G.NATION_ORDER, 'Story', 'SongStory', 'Arslan', 'JHook', 'GoldSea'];
    });
    for (const mode of modes) {
      const result = await page.evaluate(async mode => {
        const C = G.Scenes.city, T = C.B.tavern, n = G.NATIONS[mode];
        function check(ok, msg) { if (!ok) throw new Error(mode + ' ' + msg); }
        const s = n ? G.State.newGame({
          name: '시험 제독', nation: mode, byNation: true, job: 'explorer', age: 22, birth: { m: 4, d: 1 },
          st: { str: 55, int: 60, mar: 55, cha: 55 }, sk: {}, diff: 'normal',
          lg: G.LANGS.map((_, i) => i === n.lang ? 3 : i === n.lang2 ? 2 : 0)
        }) : await G[mode].start();
        s.settings.res = 0.35;
        const c = G.CITY_DATA[s.player.home], isNew = m => m.id.startsWith('wd_start_');
        // 다른 항해의 철새와 번호가 같아도 이 일지의 고장만 다녀야 한다.
        for (const m of G.Wander.list().filter(m => m.local)) {
          check(G.MateMove.range(m.id).includes(m.home), m.id + '의 고향이 이동 범위에서 빠짐');
        }
        const list = T.candidates(c).filter(m => m.fame === 0 && T.comm(m).lv && !G.Arslan.refuses(m));
        const added = G.Wander.list().filter(isNew), old = list.filter(m => !isNew(m));
        check(s.player.fame === 0 && list.length >= 5, c.name + ' 명성 0 후보 ' + list.length);
        check(added.length === Math.max(0, 5 - old.length), '부족분만 보충');
        check(new Set(list.map(m => m.name)).size === list.length, '이름 중복');
        check(T.hirable(c).length === list.length && G.RegionFolk.fillStart() === 0, '이미 충분한 도시');
        const face = m => G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(m.id)));
        const faces = new Set(old.map(m => G.Img.file(face(m))));
        const before = new Map();
        for (const m of added) {
          const key = face(m);
          check(list.includes(m) && m.home === c.id && m.born === s.date.y && m.lg[c.lang] === 3, m.name + ' 시작 도시·연도·말');
          check(!G.MatePower.blocked(m) && !s.mates.some(x => x.id === m.id), m.name + ' 신분');
          check(G.Bio.find(m.name)?.text === m.story && G.R.mateWage(m.id) > 0, m.name + ' 이야기와 월급');
          check(key && G.Img.pick(G.Img.chain.mateHalf(m.id)) === key + '_half', m.name + ' 초상 한 쌍');
          check(!faces.has(G.Img.file(key)), m.name + ' 얼굴 중복');
          faces.add(G.Img.file(key));
          before.set(m.id, key);
        }
        G.Game.go('city', { cityId: c.id, load: true });
        check(C.todo(c).some(row => row.text === '술집에 함께할 만한 항해사 ' + list.length + '명'), '도시 안내');
        const dialog = T.hire(c);
        const box = document.querySelector('.hirebox');
        for (const m of list) {
          const row = [...box.querySelectorAll('.hire-row:not(.lock)')].find(el => el.querySelector('.nm').textContent === m.name);
          check(row, m.name + ' 술집 명부');
          row.click();
          check(box.querySelector('.mc-desc').textContent === m.desc, m.name + ' 인물 카드');
        }
        box.closest('.win').querySelector('.title .x').click();
        await dialog;
        for (const m of list.slice(0, 5)) {
          check(await T.hireMate(c, m), m.name + ' 실제 고용');
          check(s.mates.some(row => row.id === m.id) && !T.candidates(c).includes(m), m.name + ' 고용 뒤 명부');
        }
        check(G.Wander.list().filter(isNew).length === added.length, '고용 뒤 추가 보충 없음');
        const loaded = G.Game.state = G.State.deserialize(G.State.serialize());
        G.Wander.apply();
        check(G.Wander.list().filter(isNew).length === added.length, '복원 뒤 추가 보충 없음');
        for (const [id, key] of before) {
          check(loaded.mates.filter(m => m.id === id).length === 1 && face(G.MATE[id]) === key, id + ' 일지 복원');
        }
        return [c.name, old.length, added.length, list.length];
      }, mode);
      console.log(mode, result.join(' / '));
    }
    const checks = await page.evaluate(async () => {
      let s = G.Tutorial.start();
      const T = G.Scenes.city.B.tavern;
      const intro = !G.Wander.list().some(m => m.id.startsWith('wd_start_'));
      delete s.tut;
      const raw = G.State.serialize();
      s = G.Game.state = G.State.deserialize(raw);
      G.Wander.apply();
      const legacy = !G.Wander.list().some(m => m.id.startsWith('wd_start_'));
      const c = G.CITY_DATA[s.player.home];
      // 옛 일지와 같은 상태에서 원래의 고용 가능 인원을 6명으로 맞춘다.
      const locals = G.MATES.filter(m => !m.wd && G.MateMove.range(m.id).includes(c.id) &&
        G.Frontier.mateReady(m) && T.comm(m).lv && !s.mates.some(x => x.id === m.id)).slice(0, 6);
      for (const m of locals) { s.mateLoc[m.id] = c.id; m.fame = 0; }
      const count = T.hirable(c).length, total = G.MATES.length;
      const enough = count >= 6 && G.RegionFolk.fillStart() === 0 && G.MATES.length === total;
      const available = T.hirable(c);
      available[0].lg = { 14: 3 };
      available[1].fame = 1;
      if (T.hirable(c).length !== count - 2) throw new Error('말과 명성 조건');

      // 기존 후보가 전혀 없는 경우까지 만들어 평소에는 일부만 등장하는 도시의 다섯 사람도 모두 확인한다.
      s.player.lg.fill(3);
      for (const m of G.MATES) s.flags['gone_' + m.id] = 1;
      const cities = Object.keys(G.REGION_FOLK.starters), names = new Set(), own = new Set();
      for (const key of cities) {
        const home = G.CITY_DATA[key];
        s.player.home = home.id;
        if (G.RegionFolk.fillStart() !== 5) throw new Error(home.name + ' 빈 명부');
        const list = T.hirable(home);
        if (new Set(list.map(m => m.type)).size !== 5) throw new Error(home.name + ' 직업 중복');
        for (const m of list) {
          if (!G.REGION_FOLK.starters[key].some(p => p.name === m.name)) throw new Error(m.name + ' 이름 충돌');
          const face = G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(m.id)));
          if (!face || G.Img.pick(G.Img.chain.mateHalf(m.id)) !== face + '_half') throw new Error(m.name + ' 초상');
          const ownKey = 'portraits/mates/' + m.id;
          if (G.Img.has(ownKey)) {
            if (face !== ownKey || m.face !== ownKey || m.borrowedFace) throw new Error(m.name + ' 전용 초상');
            own.add(ownKey);
          }
          names.add(m.name);
        }
      }
      const jobs = Object.values(G.WANDER_JOB_PORTRAITS).flatMap(group =>
        Object.values(group).flatMap(map => Object.values(map).map(id => 'portraits/mates/' + id)));
      for (const face of [...own, ...jobs]) {
        if (String(G.PORTRAIT_LAYOUT[face]?.rect) !== '0,0,1,1') throw new Error(face + ' 표시 범위');
        for (const key of [face, face + '_half']) {
          const img = new Image();
          img.src = 'images/' + G.Img.file(key);
          await img.decode();
          const [w, h] = key === face ? [448, 448] : [1024, 1536];
          if (img.naturalWidth !== w || img.naturalHeight !== h || !G.PORTRAIT_FACES[key]) throw new Error(key + ' 크기와 얼굴 좌표');
        }
      }
      return { intro, legacy, enough, cities: cities.length, people: names.size, own: own.size, jobs: jobs.length };
    });
    assert.deepEqual(checks, { intro: true, legacy: true, enough: true, cities: 8, people: 40, own: 21, jobs: 12 });
    assert.deepEqual(errors, []);
    console.log('시작 도시 / 기존 / 보충 / 합계 · 고용과 일지 복원 · 튜토리얼과 충분한 도시 유지 · 브라우저 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
