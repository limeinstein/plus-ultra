/* 사건·이야기 해전의 적 기함 도주와 옛 해전 일지, 일반 조우의 퇴각을 확인한다. */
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
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 120000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.Nav.init();
      G.U.sleep = G.UI.say = G.UI.alert = G.StoryArt.line = G.StoryArt.end = async () => {};
      G.UI.fade = fn => fn();
      window.newFleet = (count = 1) => {
        G.U.rng = G.U.makeRng(253);
        Math.random = G.U.makeRng(1253);
        const s = G.State.newGame({ name: '해전 시험', nation: 'PT', job: 'explorer', age: 25, birth: { m: 1, d: 1 },
          st: { str: 60, mar: 60, int: 60, cha: 60 }, sk: { gun: 2 }, lg: [], diff: 'normal', ships: Array(count).fill('galleon') });
        s.loc = { mode: 'sea', lon: -30, lat: 25, heading: 0 };
        s.flags.prologue = true;
        s.settings.res = 0.35;
        s.fleet.crew = s.fleet.ships.reduce((n, ship) => n + ship.crewMax, 0);
        return s;
      };
    });
    const opening = await page.evaluate(async () => {
      const s = newFleet(7), B = G.Scenes.battle;
      Object.assign(s.loc, { lon: -19, lat: 14 });
      for (const sh of s.fleet.ships) sh.guns = { type: 'culverin', n: G.SHIP[sh.type].ports };
      s.arslan = { v: 2, act: 4, prologue: 1, beats: { a4_kemal: 1 }, flags: {}, fleet: {}, wed: {}, cool: {} };
      await G.Arslan.atSea();
      const st = B.runtime();
      B.update(1 / 30);
      B.noRender = true;
      return { beat: st.npc.storyBattle.beat, ships: s.fleet.ships.length, name: st.enFlag.name,
        fleeing: !!st.enFlag.fleeing, fighting: st.enFlag.target?.side === 'me', won: !!s.arslan.battleWins };
    });
    console.log(opening);
    assert.deepEqual(opening, { beat: 'a4_ship', ships: 7, name: '상 주앙', fleeing: false, fighting: true, won: false });
    const victory = await page.evaluate(() => {
      const B = G.Scenes.battle, st = B.runtime();
      window.oldSave = JSON.parse(G.State.serialize());
      for (let i = 0; i < 1200 && !st.over && !st.busy; i++) B.update(0.05);
      return { sunk: !!st.enFlag.sunk, fled: st.enFlag.fled, log: st.log };
    });
    assert(victory.sunk && !victory.fled, JSON.stringify(victory));
    await page.waitForFunction(() => G.Game.sceneName === 'sea');
    assert(await page.evaluate(async () => {
      const t = G.Game.state.arslan;
      if (!t.battleWins?.a4_ship || t.battlePending) return false;
      await G.Arslan.atSea();
      return G.Arslan.done('a4_free') && G.Arslan.done('j_emotan') && G.Game.state.mates.some(m => m.id === 'ar_emotan');
    }), '기니 포로 수송선 승리 뒤 구출과 합류');

    // 도주하던 기함이 열린 바다 쪽으로 경계를 넘기 직전 저장된 옛 일지.
    const restored = await page.evaluate(() => {
      const B = G.Scenes.battle, saved = oldSave.battle;
      delete saved.npc.storyBattle;
      delete oldSave.arslan.battlePending;
      const flag = saved.ships.find(b => b.side === 'en' && b.flag);
      Object.assign(flag, { fleeing: true, target: null, moveTo: [-2 * saved.arena, 0],
        x: -saved.arena + 0.1, y: 0, heading: Math.PI, vel: [-150, 0] });
      const s = G.Game.state = G.State.deserialize(JSON.stringify(oldSave));
      G.Game.go('battle', { battle: s.battle });
      const st = B.runtime(), f = st.enFlag;
      B.update(1 / 30);
      const inside = f.alive && !f.fled && Math.hypot(f.x, f.y) <= st.arena;
      for (let i = 0; i < 200 && !st.over; i++) B.update(0.05);
      return { inside, fighting: !f.fleeing && f.target?.side === 'me',
        back: Math.hypot(f.x, f.y) < st.arena - 1, won: !!s.arslan.battleWins };
    });
    assert.deepEqual(restored, { inside: true, fighting: true, back: true, won: false });

    // 적 기함만 이탈을 막는다. 아군의 퇴각은 승리로 세지 않고 재도전을 남긴다.
    assert(await page.evaluate(() => {
      const B = G.Scenes.battle, st = B.runtime();
      Object.assign(st.myFlag, { x: 0, y: -st.arena + 0.1, heading: -Math.PI / 2, vel: [0, -150] });
      [...document.querySelectorAll('.sailbar button')].find(b => b.textContent.trim() === '퇴각').click();
      B.update(1 / 30);
      return st.myFlag.fled && st.over && st.enFlag.alive;
    }), '이야기 해전에서 플레이어 퇴각');
    await page.waitForFunction(() => G.Game.sceneName === 'sea');
    assert(await page.evaluate(() => {
      const t = G.Game.state.arslan;
      return !t.battleWins && t.beats.a4_ship == null && t.battleCool.a4_ship > G.U.dayIndex(G.Game.state.date);
    }), '퇴각 뒤 승리 없이 재도전 대기');

    const coverage = await page.evaluate(async () => {
      const B = G.Scenes.battle, story = {}, failures = [];
      function enter(npc) {
        G.Game.go('battle', { npc: { n: 1, ships: ['caravel'], ...npc } });
      }
      function check(label, shouldFight = true) {
        const st = B.runtime(), f = st.enFlag;
        f.hp = 1;
        B.update(1 / 30);
        if (!f.alive || (shouldFight ? f.fleeing || f.target?.side !== 'me' : !f.fleeing)) failures.push(label);
      }
      const systems = { arslan: G.Arslan, jhook: G.JHook, gold: G.GoldSea, song: G.SongStory };
      for (const { id } of G.STORY_MODES) {
        const mode = id === 'photo' ? 'story' : id, s = newFleet();
        s[mode] = { v: 2, beats: {}, flags: {}, found: [] };
        enter({ kind: 'merchant' });
        check(mode + ' 일반 조우');
        story[id] = 0;
        if (!systems[mode]) continue;
        for (const beat of G[mode.toUpperCase()].beats.filter(b => b.then?.battle)) {
          await systems[mode].apply({ battle: beat.then.battle }, {});
          if (B.runtime().npc.storyBattle?.beat !== beat.id) failures.push(beat.id + ' 사건 연결');
          check(beat.id);
          story[id]++;
        }
      }
      const s = newFleet();
      const events = [
        { kind: 'navy', great: 'lepanto' }, { kind: 'navy', olympianTrial: 'poseidon' },
        { kind: 'pirate', tut: true }, { kind: 'pirate', princess: 'levant' },
        { kind: 'pirate', court: 'rescue' }, { kind: 'merchant', court: 'capture' },
        { kind: 'merchant', co: 'prize' }, { kind: 'pirate', co: 'raid' },
        { kind: 'pirate', lairChief: 'west' }, { kind: 'merchant', tip: 'rumor' },
        { kind: 'navy', chaser: 'sponsor' }, { kind: 'navy', exp: { who: '탐험가' } },
        { kind: 'navy', hunt: true }, { kind: 'navy', war: true }
      ];
      for (const npc of events) { enter(npc); check(JSON.stringify(npc)); }
      s.napo = { phase: 'rescued' };
      enter({ kind: 'pirate' }); check('나폴레옹 가족 구출');
      s.napo.phase = 'joined';
      s.quests = [{ kind: 'pirate', qty: 2, got: 1 }];
      enter({ kind: 'pirate' }); check('해적 퇴치');
      s.quests[0].got = 2;
      G.Court.state().task = { kind: 'pirates', got: 0, n: 2 };
      enter({ kind: 'pirate' }); check('왕명 해적 토벌');
      G.Court.state().task = { kind: 'capture', nation: '에스파냐', got: 0, n: 2 };
      enter({ kind: 'merchant', nation: '에스파냐' }); check('왕명 대상국의 일반 상선');
      for (const kind of ['merchant', 'navy', 'pirate']) { enter({ kind }); check('자유 항해 ' + kind, false); }
      return { story, events: events.length, failures };
    });
    console.log(coverage);
    assert.deepEqual(coverage.failures, []);
    assert.deepEqual(coverage.story, { photo: 0, jhook: 2, gold: 6, arslan: 9, song: 1 });
    assert.deepEqual(errors, []);
    console.log('기니 포로 수송선 격침과 후속 사건, 도주 중 저장 복원, 전장 경계, 아군 퇴각과 재도전, 자유 항해 통과. 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
