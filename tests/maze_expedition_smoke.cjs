/* 실제 미궁 창으로 일반 칸, 세 기회, 전리품, 방향 시트를 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

function route(floor, from, to) {
  const queue = [from], previous = new Map([[from, null]]);
  for (const current of queue) {
    if (current === to) break;
    for (const edge of floor.rooms[current].links) {
      if (previous.has(edge.to) || (edge.to !== to && !floor.required.includes(edge.to))) continue;
      previous.set(edge.to, current);
      queue.push(edge.to);
    }
  }
  assert.ok(previous.has(to), '선택 방을 건너지 않아도 목적지에 도달한다');
  const steps = [];
  for (let current = to; current !== from; current = previous.get(current)) steps.unshift(current);
  return steps;
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
    page.on('console', event => { if (event.type() === 'error') errors.push(event.text()); });
    await page.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && G.Games?.mazeLayout, null, { timeout: 120000 });
    const generated = await page.evaluate(() => {
      G.Scenes.title.exit();
      const s = G.State.newGame({ name: '미궁 점검', nation: 'PT', job: 'explorer', age: 25, birth: { m: 3, d: 2 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      G.Game.state = s;
      s.settings.res = 0.35;
      s.fleet.crew = 80;
      s.loc = { mode: 'land', party: 30, lon: 22, lat: 36 };
      G.Audio.sfx = () => {};
      window.realDuel = G.Games.duel;
      window.realLandWar = G.Games.landWar;
      window.mazeCalls = [];
      G.Games.duel = async (foe, opts) => { window.mazeCalls.push({ type: 'duel', foe, opts }); return 'win'; };
      G.Games.landWar = async opts => { window.mazeCalls.push({ type: 'war', opts }); return { res: 'win', left: opts.party - 1 }; };
      G.UI.choose = async () => 'item';
      G.UI.say = async text => { window.mazeNotice = text; };
      G.UI.toast = () => {};
      return Array.from({ length: 75 }, (_, i) => [1, 2, 3].map(lv => {
        const id = 'qa-maze-' + i, rng = G.U.makeRng(G.U.strHash('maze-encounters:' + id + ':' + lv) >>> 0);
        return { id, lv, legacy: true, floors: G.Games.mazeLayout(id, lv, 2), rolls: [rng() * 100, rng() * 100] };
      })).flat();
    });
    const sizeRange = new Set(), foeRange = new Set(), trapRange = new Set(), foesSeen = new Set();
    const foeChance = [20, 30, 40, 50, 60], anyTrap = [35, 45, 60, 75, 85], twoTraps = [5, 10, 20, 30, 40];
    for (const { floors, rolls } of generated) {
      sizeRange.add(floors.length);
      const events = floors.flatMap(f => f.rooms.map(r => r.event));
      const foes = events.filter(e => e === 'goblin' || e === 'raider');
      const traps = events.filter(e => e === 'trap').length, tier = floors.length - 2;
      assert.equal(foes.length, rolls[0] < foeChance[tier] ? 1 : 0);
      assert.equal(traps, rolls[1] >= 100 - twoTraps[tier] ? 2 : rolls[1] >= 100 - anyTrap[tier] ? 1 : 0);
      foeRange.add(foes.length);
      trapRange.add(traps);
      foes.forEach(foe => foesSeen.add(foe));
      assert.equal(events.filter(e => e === 'exit').length, 1);
      for (const [i, floor] of floors.entries()) {
        assert.equal(floor.rooms[floor.exit].event, i === floors.length - 1 ? 'exit' : 'up');
        assert.equal(floor.rooms[floor.entry].event, i ? 'down' : '');
        for (const room of floor.rooms) {
          route(floor, floor.entry, room.id);
          assert.equal(floor.required.includes(room.id), !['goblin', 'raider', 'trap'].includes(room.event));
          if (['goblin', 'raider', 'trap'].includes(room.event)) assert.equal(room.links.length, 1);
        }
      }
    }
    assert.deepEqual([...sizeRange].sort(), [2, 3, 4, 5, 6]);
    assert.deepEqual([...foeRange].sort(), [0, 1]);
    assert.deepEqual([...trapRange].sort(), [0, 1, 2]);
    assert.deepEqual([...foesSeen].sort(), ['goblin', 'raider']);

    // 실제 발견물로 들어가 배정 횟수와 계단을 센다. 재방문은 같은 일지를 불러온 뒤 거꾸로 돈다.
    for (const [diff, expected] of Object.entries({
      easy: [2, 2, 3, 4], normal: [2, 3, 4, 5], original: [3, 3, 4, 5], hell: [3, 4, 4, 5, 6]
    })) {
      const result = await page.evaluate(async diff => {
        const original = G.Game.state, fresh = G.State.serialize();
        const sites = G.DISCOVERIES.filter(d => G.Games.puzzleDue(d) === 'maze');
        async function visit(d) {
          const done = G.Games.puzzle(d);
          const win = document.querySelector('.maze-expedition-win');
          const overview = win.querySelector('.maze-overview-floors');
          const count = overview.children.length;
          if (overview.querySelectorAll('.up').length !== count - 1 || overview.querySelectorAll('.down').length !== count - 1 ||
              overview.querySelectorAll('.exit').length !== 1 || win.querySelector('.maze-intro').textContent.includes('계단') !== (count > 1))
            throw Error(d.id + ' 층별 계단·탈출구·안내');
          win.querySelector('.foot .ghost').click();
          await done;
          return count;
        }
        try {
          G.Game.state = G.State.deserialize(fresh);
          G.Game.state.settings.diff = diff;
          const first = {};
          for (const d of sites) first[d.id] = await visit(d);
          const save = await G.State.saveAsync(1);
          if (!save.ok) throw Error(save.msg);
          G.Game.state = await G.State.loadAsync(1);
          const again = {};
          for (const d of sites.reverse()) again[d.id] = await visit(d);
          return { first, again };
        } finally {
          G.Game.state = original;
        }
      }, diff);
      const depths = Object.values(result.first);
      assert.ok(depths.every(n => n >= 1 && n <= 6) && depths.includes(1));
      assert.deepEqual(depths.filter(n => n > 1).sort(), expected, diff);
      assert.deepEqual(result.again, result.first, diff + ' 저장 후 재방문');
    }

    // v3의 5층과 v1·2의 6층은 변경 전 방·상자·통로까지 같아야 한다.
    const oldMaps = await page.evaluate(() => [1, 2, 3].map(v => JSON.stringify(G.Games.mazeLayout('knossos', 3, v))));
    const hashes = oldMaps.map(map => createHash('sha256').update(map).digest('hex'));
    assert.deepEqual(hashes, ['92de9ef9f049b56349d7870014250221e541dc1eade37d09e907e1c40da91820',
      '92de9ef9f049b56349d7870014250221e541dc1eade37d09e907e1c40da91820', '08fc2dd93a7cdc71c445eec7a9be72691795fcb807274c6b836cae7135e45dbe']);
    const migrated = await page.evaluate(() => {
      const original = G.Game.state;
      try {
        G.Game.state = G.State.deserialize(G.State.serialize());
        const s = G.Game.state, gm = G.Games;
        const sites = G.DISCOVERIES.filter(d => gm.puzzleKind(d) === 'maze');
        const logs = s.flags.ruinMazes = {};
        // 완료한 5층, 진행 중인 6층과 2층, 장치 기록 없이 이미 발견한 유적.
        const old = [{ version: 3, depth: 5 }, { version: 2, depth: 6 }, { version: 1, depth: 2 }].map(({ version, depth }) => {
          const lv = depth === 2 ? 1 : 3;
          const site = sites.find(d => !logs['$' + d.id] && gm.mazeLayout(d.id, lv, version).length === depth);
          logs['$' + site.id] = { version, level: lv, floor: depth - 1, complete: version === 3 };
          return site.id;
        });
        const found = sites.find(d => !old.includes(d.id));
        s.disc[found.id] = { me: true, found: 14810101 };
        const counts = sites.map(d => gm.mazeLayout(d.id, gm.puzzleLevel(d)).length);
        return { counts, old: old.map(id => gm.mazeLayout(id, 1).length), found: gm.mazeLayout(found.id, 1).length };
      } finally {
        G.Game.state = original;
      }
    });
    assert.deepEqual(migrated.counts.filter(n => n > 1).sort(), [2, 3, 5, 6]);
    assert.deepEqual(migrated.old, [5, 6, 2]);
    assert.equal(migrated.found, 1);

    // 직전 쉬움 일지의 6층 끝방에서 재개한다. 미방문 5층만 새 표에 맞춰 재배정한다.
    const resumed = await page.evaluate(async () => {
      const original = G.Game.state;
      try {
        const s = G.Game.state = G.State.deserialize(G.State.serialize());
        s.settings.diff = 'easy';
        const gm = G.Games, sites = G.DISCOVERIES.filter(d => gm.puzzleKind(d) === 'maze');
        const [six, five, twoA, twoB] = sites.map(d => '$' + d.id);
        s.flags.ruinMazeDepths = { [six]: 6, [five]: 5, [twoA]: 2, [twoB]: 2 };
        const lv = gm.puzzleLevel(sites[0]), exit = G.BALANCE.ruinMaze.tiers[lv - 1].width - 1;
        s.flags.ruinMazes = { [six]: { version: 4, level: lv, floor: 5, pos: exit, attempts: 2,
          visited: Array.from({ length: 6 }, () => ({ [exit]: true })), claimed: {}, defeated: {} } };
        const done = gm.puzzle(sites[0]);
        const win = document.querySelector('.maze-expedition-win');
        const floor = win.querySelector('.maze-expedition-board').dataset.floor;
        const atExit = win.querySelector('.exp-room.current').dataset.room === String(exit);
        win.querySelector('.foot .ghost').click();
        await done;
        const counts = sites.map(d => gm.mazeLayout(d.id, gm.puzzleLevel(d)).length);
        return { floor, atExit, counts };
      } finally {
        G.Game.state = original;
      }
    });
    assert.equal(resumed.floor, '6');
    assert.ok(resumed.atExit);
    assert.deepEqual(resumed.counts.slice(2, 4), [2, 2]);
    assert.deepEqual(resumed.counts.filter(n => n > 1).sort(), [2, 2, 3, 6]);

    const win = page.locator('.maze-expedition-win'), stage = win.locator('.maze-expedition-board');
    const action = win.locator('.foot .navy'), actor = win.locator('.maze-admiral');
    function open(plan, female = false) {
      return page.evaluate(({ id, lv, female, legacy, entry }) => {
        G.Game.state.player.g = female ? 'f' : 'm';
        const flags = G.Game.state.flags;
        const logs = flags.ruinMazes || (flags.ruinMazes = {});
        if (legacy && !logs['$' + id]) logs['$' + id] = { version: 2, level: lv, attempts: 3, claimed: {}, defeated: {},
          visited: [{ [entry]: true }], floor: 0, pos: entry, heading: 0 };
        window.mazeResult = null;
        G.Games.puzzle({ id, name: '시험 미궁' }, 'maze', lv).then(result => { window.mazeResult = result; });
      }, { id: plan.id, lv: plan.lv, female, legacy: !!plan.legacy, entry: plan.floors[0].entry });
    }
    async function walkSteps(route) {
      await page.evaluate(steps => {
        for (const n of steps) {
          const button = document.querySelector('.maze-expedition-board [data-room="' + n + '"]');
          if (!button || button.disabled) throw new Error('발길이 이어지지 않는 방 ' + n);
          button.click();
        }
      }, route);
    }
    function walk(floor, from, to) {
      return walkSteps(route(floor, from, to));
    }
    async function checkLight(plan, floorIndex, position) {
      const floor = plan.floors[floorIndex];
      const visited = await page.evaluate(({ id, floorIndex }) => G.Game.state.flags.ruinMazes['$' + id].visited[floorIndex], { id: plan.id, floorIndex });
      const classes = await stage.locator('.exp-room').evaluateAll(cells => cells.map(cell => ({ fog: cell.classList.contains('fog'), near: cell.classList.contains('near'), visible: cell.hasAttribute('data-room') })));
      for (const [i, cell] of classes.entries()) {
        const close = Math.abs(i % floor.width - position % floor.width) <= 1 && Math.abs(Math.floor(i / floor.width) - Math.floor(position / floor.width)) <= 1;
        assert.equal(cell.fog, !visited[i] && !close);
        assert.equal(cell.near, !visited[i] && close);
        assert.equal(cell.visible, !!visited[i] || close);
      }
    }
    async function fill(floor, from) {
      const seen = new Set([from]), steps = [];
      function tour(current) {
        for (const { to } of floor.rooms[current].links) {
          if (!floor.required.includes(to) || seen.has(to)) continue;
          seen.add(to);
          steps.push(to);
          tour(to);
          steps.push(current);
        }
      }
      tour(from);
      await walkSteps(steps.concat(route(floor, from, floor.exit)));
    }
    async function shot(filename) {
      if (!process.env.OUT) return;
      await page.waitForFunction(() => !G.Img.busy(), null, { timeout: 120000 });
      assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k])), []);
      fs.mkdirSync(process.env.OUT, { recursive: true });
      await win.screenshot({ path: path.join(process.env.OUT, filename + '.png') });
    }
    const voyages = await page.evaluate(() => {
      window.beforeMazeVisit = G.Game.state;
      G.Game.state = G.State.deserialize(G.State.serialize());
      G.Game.state.settings.diff = 'hell';
      const gm = G.Games;
      const plans = G.DISCOVERIES.filter(d => gm.puzzleKind(d) === 'maze').map(d => ({
        id: d.id, lv: gm.puzzleLevel(d), floors: gm.mazeLayout(d.id, gm.puzzleLevel(d))
      }));
      return [1, 5, 6].map(n => plans.find(p => p.floors.length === n));
    });
    for (const plan of voyages) {
      await open(plan);
      for (const [i, f] of plan.floors.entries()) {
        assert.equal(await stage.getAttribute('data-floor'), String(i + 1));
        if (plan.floors.length === 1) await fill(f, f.entry);
        else await walk(f, f.entry, f.exit);
        assert.match(await action.textContent(), i + 1 === plan.floors.length ? /탈출/ : /위층/);
        if (i + 1 < plan.floors.length || plan.floors.length === 1) await action.click();
      }
      if (plan.floors.length === 1) {
        await page.waitForFunction(() => window.mazeResult === true);
      } else {
        await page.getByRole('button', { name: '탐색을 멈춘다' }).click();
        await open(plan);
        assert.equal(await stage.getAttribute('data-floor'), String(plan.floors.length));
        assert.equal(await stage.locator('.current').getAttribute('data-room'), String(plan.floors.at(-1).exit));
        await page.getByRole('button', { name: '탐색을 멈춘다' }).click();
      }
    }
    await page.evaluate(() => { G.Game.state = window.beforeMazeVisit; delete window.beforeMazeVisit; });
    const retry = generated.find(p => p.lv === 1 && p.floors.length === 2 && p.floors[0].rooms.some(r => r.event === 'trap') &&
      p.floors[1].required.length > route(p.floors[1], p.floors[1].entry, p.floors[1].exit).length + 1);
    await open(retry);
    await page.waitForFunction(() => document.querySelector('.maze-admiral.ready'));
    const first = retry.floors[0];
    const firstStep = first.rooms[first.entry].links.find(edge => first.required.includes(edge.to));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const walking = await page.evaluate(to => {
      document.querySelector('.maze-expedition-board [data-room="' + to + '"]').click();
      const actor = document.querySelector('.maze-admiral');
      return [actor.dataset.direction, actor.getAnimations().length, actor.firstChild.getAnimations().length];
    }, firstStep.to);
    assert.deepEqual(walking, [['north', 'east', 'south', 'west'][firstStep.dir], 1, 1]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await walk(first, firstStep.to, first.entry);
    await checkLight(retry, 0, first.entry);
    const center = first.required.find(i => i % first.width > 0 && i % first.width < first.width - 1 && i >= first.width && i < first.width * (first.width - 1));
    await walk(first, first.entry, center);
    await checkLight(retry, 0, center);
    const trap = first.rooms.find(r => r.event === 'trap'), approach = trap.links[0].to;
    await walk(first, center, approach);
    await walk(first, approach, trap.id);
    assert.equal(await stage.locator('.current').getAttribute('data-room'), String(approach));
    assert.match(await action.textContent(), /함정을 피해서/);
    await page.waitForSelector('.exp-exhibit .exp-event-art.trap');
    await shot('trap');
    await action.click();
    assert.equal(await stage.locator('.current').getAttribute('data-room'), String(trap.id));
    await walk(first, trap.id, first.exit);
    assert.match(await action.textContent(), /위층/);
    await action.click();
    const last = retry.floors.at(-1);
    assert.equal(await stage.getAttribute('data-floor'), '2');
    assert.equal(await stage.locator('.fog .exit').count(), 1);
    assert.equal(await win.locator('.maze-overview-floors [aria-current]').getAttribute('data-floor'), '2');
    assert.match(await action.textContent(), /아래층/);
    await action.click();
    assert.equal(await stage.locator('.current').getAttribute('data-room'), String(first.exit));
    await checkLight(retry, 0, first.exit);
    assert.match(await win.locator('.exp-count').nth(2).textContent(), /3 \/ 3/);
    await action.click();
    await walk(last, last.entry, last.exit);
    await page.getByRole('button', { name: '탐색을 멈춘다' }).click();
    assert.equal(await page.evaluate(() => window.mazeResult), false);
    await open(retry);
    assert.equal(await stage.getAttribute('data-floor'), '2');
    assert.equal(await stage.locator('.current').getAttribute('data-room'), String(last.exit));
    assert.match(await action.textContent(), /탈출/);
    for (let remaining = 2; remaining >= 0; remaining--) {
      await action.click();
      if (remaining === 0) break;
      assert.equal(await stage.getAttribute('data-floor'), '1');
      assert.match(await win.locator('.exp-count').nth(2).textContent(), new RegExp(remaining + ' / 3'));
      assert.equal(await stage.locator('.current').getAttribute('data-room'), String(first.entry));
      assert.match(await win.locator('.exp-count').nth(1).textContent(), /1 \/ /);
      await walk(first, first.entry, first.exit);
      await action.click();
      assert.match(await win.locator('.exp-count').first().textContent(), /1 \/ /);
      await walk(last, last.entry, last.exit);
    }
    await page.waitForFunction(() => window.mazeResult === false);
    const failed = await page.evaluate(() => ({ party: G.Game.state.loc.party, crew: G.Game.state.fleet.crew, msg: window.mazeNotice }));
    assert.ok(30 - failed.party >= 10 && 30 - failed.party <= 16);
    assert.equal(80 - failed.crew, 30 - failed.party);
    assert.match(failed.msg, /사상자/);

    // 깊은 층에서도 전투·함정 방은 건드리지 않고 일반 칸만으로 돌파한다.
    const deep = generated.find(p => p.floors.length === 6 && p.floors.some(f => f.rooms.some(r => r.event === 'trap')));
    await open(deep, true);
    await page.waitForFunction(() => document.querySelector('.maze-admiral.ready span')?.style.backgroundImage.includes('maze-admiral-f'));
    const deepFloor = deep.floors[0], deepPath = route(deepFloor, deepFloor.entry, deepFloor.exit);
    const overview = win.getByRole('region', { name: '전체 층 지도' });
    const sheets = overview.locator('li');
    assert.deepEqual(await sheets.locator('b').allTextContents(), ['6층 · 탈출구', '5층', '4층', '3층', '2층', '1층']);
    assert.equal(await sheets.first().locator('.shadow.exit').count(), 1);
    assert.equal(await sheets.first().locator('.shadow.exit').evaluate(cell => [...cell.parentElement.children].indexOf(cell)), deep.floors.at(-1).exit);
    assert.equal(await sheets.first().locator('.shadow').count(), deep.floors.at(-1).rooms.length);
    assert.equal(await overview.locator('.goblin, .raider, .trap, .gold, .item').count(), 0);
    assert.equal(await stage.locator('.fog .up').count(), 1);
    await page.setViewportSize({ width: 620, height: 350 });
    await page.waitForFunction(() => Math.abs(G.Game.scale - Math.min(innerWidth / 1600, innerHeight / 900)) < 0.001);
    assert.equal(await sheets.count(), 6);
    assert.ok(await win.evaluate(el => el.getBoundingClientRect().right <= window.innerWidth));
    assert.equal(await overview.locator('.maze-overview-floors').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 3);
    assert.ok(await stage.evaluate(el => el.getBoundingClientRect().bottom <= el.closest('.content').getBoundingClientRect().bottom));
    await shot('overview-mobile');
    await page.setViewportSize({ width: 1200, height: 760 });
    await page.waitForFunction(() => Math.abs(G.Game.scale - Math.min(innerWidth / 1600, innerHeight / 900)) < 0.001);
    await walkSteps(deepPath.slice(0, Math.min(8, deepPath.length)));
    const rows = await stage.evaluate(board => getComputedStyle(board).gridTemplateRows.split(' ').map(parseFloat));
    assert.equal(rows.length, deepFloor.width);
    assert.ok(Math.max(...rows) - Math.min(...rows) < 1);
    await shot('dungeon');
    for (const [i, floor] of deep.floors.entries()) {
      await fill(floor, i ? floor.entry : deepPath[Math.min(8, deepPath.length) - 1]);
      await action.click();
    }
    await page.waitForFunction(() => window.mazeResult === true);
    assert.equal(await page.evaluate(() => window.mazeCalls.length), 0);

    // 승패 결과를 고정해 보상, 사용 자산, 두 전투 연결과 재진입을 검사한다.
    const startGold = await page.evaluate(() => G.Game.state.player.gold);
    const used = new Set([retry.id, deep.id]);
    function encounterPlan(event) {
      const plan = generated.find(p => !used.has(p.id) && p.floors[0].rooms.some(r => r.event === event));
      assert.ok(plan, event + ' 시험 미궁');
      used.add(plan.id);
      return plan;
    }
    let cash = 0;
    for (const event of ['goblin', 'raider']) {
      const treasure = encounterPlan(event), floor = treasure.floors[0];
      await open(treasure);
      const stash = floor.rooms.find(r => r.event === 'gold');
      const item = floor.rooms.find(r => r.event === 'item');
      const foe = floor.rooms.find(r => r.event === event);
      await walk(floor, floor.entry, stash.id); await action.click(); cash += floor.gold;
      await walk(floor, stash.id, item.id); await action.click();
      await walk(floor, item.id, foe.id);
      await page.waitForSelector('.exp-exhibit .exp-event-art.' + foe.event);
      await shot(foe.event);
      await action.click();
      await page.waitForFunction(() => /획득/.test(document.querySelector('.maze-expedition-status')?.textContent));
      if (foe.event === 'raider') cash += 100000;
      await page.getByRole('button', { name: '탐색을 멈춘다' }).click();
      await open(treasure);
      assert.equal(await action.isVisible(), false);
      await page.getByRole('button', { name: '탐색을 멈춘다' }).click();
    }
    const after = await page.evaluate(async () => {
      const s = G.Game.state, id = 'maze_goblin_seal';
      const art = await G.Img.load('items/' + id);
      return { calls: window.mazeCalls, gold: s.player.gold, inventory: s.player.items.map(it => it.id), party: s.loc.party,
        price: G.ITEM[id].price, art: art.naturalWidth };
    });
    assert.equal(after.gold - startGold, cash);
    assert.equal(after.inventory.filter(id => id === 'maze_goblin_seal').length, 1);
    assert.equal(after.price, 100000); assert.equal(after.art, 256);
    assert.equal(after.party, failed.party - 1);
    assert.equal(after.calls.find(c => c.type === 'duel').foe.name, '황금 고블린');
    assert.equal(after.calls.find(c => c.type === 'war').opts.prizeGold, 100000);
    // 실제 전투 창까지 이어지는지 별도로 확인한다.
    await page.evaluate(() => { G.Games.duel = window.realDuel; G.Games.landWar = window.realLandWar; });
    const duelPlan = encounterPlan('goblin');
    await open(duelPlan);
    const goblin = duelPlan.floors[0].rooms.find(r => r.event === 'goblin');
    await walk(duelPlan.floors[0], duelPlan.floors[0].entry, goblin.id);
    await action.click();
    await page.waitForSelector('.rduel');
    assert.match(await page.locator('.rduel .rd-side.en .nm').textContent(), /황금 고블린/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.rduel', { state: 'detached' });
    await page.getByRole('button', { name: '탐색을 멈춘다' }).click();
    const warPlan = encounterPlan('raider');
    await open(warPlan);
    const raider = warPlan.floors[0].rooms.find(r => r.event === 'raider');
    await walk(warPlan.floors[0], warPlan.floors[0].entry, raider.id);
    await action.click();
    await page.waitForSelector('.lwar .lw-go');
    assert.match(await page.locator('.win').filter({ has: page.locator('.lwar') }).textContent(), /약탈꾼/);
    await page.evaluate(() => G.Games._landDebug.close());
    await page.waitForSelector('.lwar', { state: 'detached' });
    await page.getByRole('button', { name: '탐색을 멈춘다' }).click();

    const modern = await page.evaluate(() => ['knossos', 'minotaur', 'egypt', ...Array.from({ length: 12 }, (_, i) => 'new-maze-' + i)]
      .flatMap(id => [1, 2, 3].map(lv => ({ id, lv, floors: G.Games.mazeLayout(id, lv) }))));
    for (const { id, lv, floors } of modern) {
      const foe = ['knossos', 'minotaur'].includes(id) ? 'minotaur' : 'raider';
      const totalFoes = floors.flatMap(f => f.rooms.filter(r => r.event === 'minotaur' || r.event === 'raider'));
      assert.deepEqual(totalFoes.map(r => r.event), [foe]);
      const middle = floors[Math.floor((floors.length - 1) / 2)];
      const sentry = middle.rooms.find(r => r.event === foe);
      assert.equal(sentry.links.length, 1);
      assert.ok(!middle.required.includes(sentry.id));
      for (const f of floors) {
        assert.equal(f.width, 9 + lv);
        assert.equal(f.rooms.length, f.width ** 2);
        assert.deepEqual(f.rooms.map(r => r.event).filter(e => e === 'gold' || e === 'item').sort(), ['gold', 'item']);
        for (const r of f.rooms) route(f, f.entry, r.id);
      }
    }
    await page.evaluate(() => {
      G.Games.duel = async (foe, opts) => { window.newMazeFoe = { foe, opts }; return 'win'; };
      G.Games.landWar = async opts => { window.newMazeFoe = opts.enemy; return { res: 'win', left: opts.party }; };
      G.Monsters.meet = async () => ({ go: true, fameK: 1.25 });
    });
    for (const id of ['knossos', 'egypt', 'minotaur']) {
      const plan = modern.find(p => p.id === id && p.lv === 1);
      await open(plan);
      const middle = Math.floor((plan.floors.length - 1) / 2);
      for (let i = 0; i < middle; i++) {
        const f = plan.floors[i];
        await walk(f, f.entry, f.exit);
        await action.click();
      }
      const f = plan.floors[middle], cashbox = f.rooms.find(r => r.event === 'gold');
      await walk(f, f.entry, cashbox.id);
      assert.equal(await stage.locator('.current .exp-chest.gold').count(), 1);
      assert.equal(await actor.locator('.maze-party-icon svg').count(), 1);
      assert.match(await actor.evaluate(el => getComputedStyle(el, '::after').backgroundImage), /radial-gradient/);
      await action.click();
      const kind = id === 'egypt' ? 'raider' : 'minotaur';
      const foe = f.rooms.find(r => r.event === kind);
      await walk(f, cashbox.id, foe.id);
      await page.waitForSelector('.exp-exhibit .exp-event-art.' + kind);
      await action.click();
      if (id === 'knossos') assert.equal(await page.evaluate(() => window.newMazeFoe.foe.sprite), 'minotaur');
      if (id === 'egypt') assert.equal(await page.evaluate(() => window.newMazeFoe.kind), 'bandit');
      if (id === 'minotaur') assert.equal(await page.evaluate(() => G.Games.mazeMonsterResult('minotaur')?.fameK), 1.25);
      await page.getByRole('button', { name: '탐색을 멈춘다' }).click();
    }
    assert.deepEqual(errors, []);
    console.log('네 난이도 전체 미궁의 층수 배정·저장 복원 · 1층 완주와 5·6층 재진입 · 옛 배치 v1~3 일치 · 옛 미궁 225종과 새 미궁 45종 · 6층 완주 · 사상자 ' + (30 - failed.party) + '명 · 실제 전투·상자·탐험대 표시 · 오류 0');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
