/* 로컬 파일판의 7척 진형, 포탄, 대형 카락 접현 시험. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.error(m.text()); } });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.goto(pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Scenes && G.Scenes.battle, null, { polling: 100, timeout: 120000 });
    await page.evaluate(async () => {
      window.requestAnimationFrame = () => 0;
      await G.Game.ensureGeo();
      const B = G.Scenes.battle;
      window.battleFixture = (seed, n, p = {}) => {
        Math.random = G.U.makeRng(seed);
        G.U.rng = G.U.makeRng(seed);
        const s = G.Game.state = G.State.newGame({ name: '진형 시험', nation: 'PT', job: 'explorer', age: 25,
          birth: { m: 3, d: 3 }, st: { mar: 60, str: 60, cha: 60, int: 60 }, sk: { gun: 1 },
          lg: G.LANGS.map(() => 1), diff: 'normal' });
        s.settings.res = 0.35;
        s.settings.battleSpeed = 1;
        s.flags.prologue = true;
        s.fleet.ships = Array.from({ length: n }, (_, i) => {
          const sh = G.R.newShip('lcarrack', '카락 ' + (i + 1));
          sh.ports = G.SHIP.lcarrack.ports;
          sh.guns = { type: p.gun || 'demiculverin', n: sh.ports };
          return sh;
        });
        s.fleet.crew = G.R.crewMax();
        s.loc = { mode: 'sea', lon: -40, lat: 30, heading: 0 };
        G.Game.go('battle', { npc: { kind: 'navy', n, ships: Array(n).fill('lcarrack'),
          gun: 'demiculverin', gunK: 1, crewK: 1, ...p } });
        B.headless = true;
        return B.runtime();
      };
      window.advanceBattle = (s) => {
        for (let i = 0; i < s * 20 && !B.runtime().busy && !B.runtime().over; i++) B.update(0.05);
      };
      window.ownShips = () => B.runtime().ships.filter(b => b.side === 'me');
    });

    const data = await page.evaluate(() => {
      const st = battleFixture(42, 7);
      const yard = G.Scenes.city.B.shipyard;
      const seoul = G.CITY_DATA.find(c => c.name === '한양');
      const lisbon = G.CITY_DATA.find(c => c.name === '리스본');
      return { cap: G.MAX_SHIPS, n: ownShips().length, start: st.startSep,
        groups: G.NAVAL_AMMO_GROUPS.map(g => g.ids.length), guns: G.CANNONS.length,
        seoul: yard.gunOk(seoul, G.CANNON.cheonja), lisbon: yard.gunOk(lisbon, G.CANNON.cheonja),
        counts: st.ships.map(b => b.guns.n) };
    });
    assert.deepEqual(data, { cap: 7, n: 7, start: 1700, groups: [5, 3, 5, 4], guns: 23,
      seoul: true, lisbon: false, counts: Array(14).fill(26) });
    const catalogs = await page.evaluate(async () => {
      const yard = G.Scenes.city.B.shipyard, tech = G.Ships.tech;
      const sites = [107, 112, 148, 160, 194], ids = ['swahili', 'ottoman', 'gujarat', 'lantaka', 'colonial_falconet'];
      G.Ships.tech = () => 5;
      try {
        const equipped = sites.map(id => ids.filter(gun => yard.gunOk(G.CITY_DATA[id], G.CANNON[gun])));
        const styles = [0, 24, 29].map(id => G.CANNONS.filter(gun => yard.gunOk(G.CITY_DATA[id], gun)).map(gun => gun.id).join(','));
        const colonialAtNativePort = yard.gunOk(G.CITY_DATA[220], G.CANNON.colonial_falconet);
        const exportedJoseonYard = Object.assign({}, G.CITY_DATA[190], { region: 3 });
        const eastAllowedAbroad = yard.gunOk(exportedJoseonYard, G.CANNON.cheonja);
        const gunArt = await Promise.all(G.CANNONS.map(g => G.Img.load('items/naval_gun_' + g.id)));
        const ammoArt = await Promise.all(Object.keys(G.NAVAL_AMMO).map(id => G.Img.load('items/naval_ammo_' + id)));
        return { equipped, styles, colonialAtNativePort, eastAllowedAbroad,
          icons: gunArt.filter(img => img && img.naturalWidth === 256 && img.naturalHeight === 256).length,
          ammoIcons: ammoArt.filter(img => img && img.naturalWidth === 256 && img.naturalHeight === 256).length };
      } finally { G.Ships.tech = tech; }
    });
    assert.deepEqual(catalogs.equipped, [['swahili'], ['ottoman'], ['gujarat'], ['lantaka'], ['colonial_falconet']]);
    assert.equal(new Set(catalogs.styles).size, 3);
    assert(!catalogs.colonialAtNativePort && !catalogs.eastAllowedAbroad && catalogs.icons === 23 && catalogs.ammoIcons === 17);
    for (const [width, height] of [[1280, 720], [960, 540], [640, 360]]) {
      await page.setViewportSize({ width, height });
      const layout = await page.evaluate(() => {
        G.Game.fit();
        const orders = document.querySelector('.ordpanel'), chart = document.querySelector('.battle-chart');
        const last = orders.querySelector('[data-no="7"]');
        const retreat = [...orders.querySelectorAll('.ord-btn')].find(b => b.textContent.trim() === '물러나기');
        const retreatRect = retreat.getBoundingClientRect();
        const labels = [...orders.querySelectorAll('.ord-label')];
        const overflow = labels.filter(label => {
          const bounds = label.parentElement.getBoundingClientRect(), range = document.createRange();
          range.selectNodeContents(label);
          return [...range.getClientRects()].some(r => r.left < bounds.left || r.right > bounds.right ||
            r.top < bounds.top || r.bottom > bounds.bottom);
        }).map(label => label.textContent);
        return { ordersBottom: orders.getBoundingClientRect().bottom, chartTop: chart.getBoundingClientRect().top,
          lastBottom: last.getBoundingClientRect().bottom, buttons: orders.querySelectorAll('.formation-btn').length, labelCount: labels.length, overflow,
          retreatBottom: retreatRect.bottom, retreatHeight: retreatRect.height, scrollTop: orders.scrollTop,
          width: window.innerWidth, head: orders.querySelector('.formation-controls').getBoundingClientRect().height,
          list: orders.querySelector('.ord-list').getBoundingClientRect().height };
      });
      assert(layout.ordersBottom <= layout.chartTop && layout.lastBottom <= layout.ordersBottom && layout.buttons === 5, JSON.stringify(layout));
      assert.equal(layout.labelCount, 7);
      assert.deepEqual(layout.overflow, [], '명령 글자가 단추 안에 모두 보인다');
      assert(layout.retreatHeight > 0 && layout.retreatBottom <= layout.ordersBottom && layout.scrollTop === 0, '물러나기는 스크롤 없이 전부 보인다 ' + JSON.stringify(layout));
    }

    const forms = await page.evaluate(() => {
      const st = G.Scenes.battle.runtime(), flag = st.myFlag;
      Object.assign(flag, { halt: true, heading: 0, vel: [0, 0] });
      st.ships.filter(b => b.side === 'en').forEach(b => { b.halt = true; b.guns.n = 0; });
      return [...document.querySelectorAll('.formation-btn')].map(bt => {
        bt.click(); advanceBattle(0.05);
        const coords = ownShips().slice(1).map(b => [b.moveTo[0] - flag.x, b.moveTo[1] - flag.y].map(Math.round));
        return [st.formation, coords];
      });
    });
    const shape = Object.fromEntries(forms);
    assert(shape.column.every(([x, y], i) => x < 0 && y === 0 && (!i || x < shape.column[i - 1][0])));
    assert(shape.line.every(([x]) => x === 0));
    assert(shape.crane.every(([x]) => x > 0));
    assert(shape.wedge.every(([x]) => x < 0));
    assert(new Set(shape.ring.map(([x, y]) => Math.round(Math.hypot(x, y)))).size === 1);

    const travel = await page.evaluate(() => {
      const st = G.Scenes.battle.runtime(), B = G.Scenes.battle, flag = st.myFlag;
      document.querySelectorAll('.formation-btn')[1].click();
      advanceBattle(18);
      B._onRight(flag.x + 440, flag.y);
      advanceBattle(24);
      return { dx: flag.x - st.ships[7].x, flagStopped: flag.halt,
        errors: ownShips().slice(1).map(b => Math.hypot(b.x - b.moveTo[0], b.y - b.moveTo[1])) };
    });
    console.log('진형 이동', travel);
    assert(travel.flagStopped && travel.errors.every(d => d < 65), '정해진 슬롯을 유지하며 이동');
    await page.click('.ord-row[data-no="3"]');
    const orders = await page.evaluate(() => {
      const B = G.Scenes.battle, st = B.runtime(), b = st.sel;
      B._onRight(b.x - 230, b.y + 60);
      advanceBattle(10);
      const snapshot = B.snapshot();
      G.Game.go('battle', { battle: snapshot });
      const after = B.runtime();
      return { formation: after.formation, selected: after.sel.no, data: ownShips().slice(1).map(x => x.order),
        distance: Math.hypot(after.sel.x - after.sel.hold[0], after.sel.y - after.sel.hold[1]) };
    });
    assert.equal(orders.formation, 'line');
    assert.equal(orders.selected, 3);
    assert.deepEqual(orders.data, ['formation', 'hold', 'formation', 'formation', 'formation', 'formation']);
    assert(orders.distance < 75);
    await page.getByRole('button', { name: '단횡진' }).click();
    assert(await page.evaluate(() => ownShips().slice(1).every(b => b.order === 'formation')));

    await page.setViewportSize({ width: 960, height: 540 });
    const flagClick = await page.evaluate(() => {
      const B = G.Scenes.battle, st = battleFixture(82, 7), flag = st.myFlag;
      st.ships.forEach(b => { b.guns.n = 0; });
      // 속력이 오른 기함이 선회 중 정지한 적선과 충돌하지 않도록 항로를 비운다.
      st.ships.filter(b => b.side === 'en').forEach(b => { b.halt = true; b.x = 2300; });
      flag.halt = true;
      document.querySelectorAll('.formation-btn')[1].click();
      advanceBattle(10);
      B.headless = false; B.update(0); B.headless = true;
      const r = G.Game.canvases().overlay.getBoundingClientRect();
      return [r.left + r.width * (800 + (flag.x - st.cx) * st.zkShown) / 1600,
        r.top + r.height * (450 + (flag.y - st.cy) * st.zkShown) / 900];
    });
    await page.mouse.click(...flagClick);
    assert.equal(await page.evaluate(() => G.Scenes.battle.runtime().sel?.no), 1, '전장의 배를 클릭해 기함 선택');
    await page.keyboard.press('ArrowRight');
    const detached = await page.evaluate(() => {
      const B = G.Scenes.battle;
      advanceBattle(8);
      G.Game.go('battle', { battle: B.snapshot() });
      const st = B.runtime(), fs = st.myFlag, anchor = st.formationAnchor;
      advanceBattle(1);
      return { formation: st.formation, x: fs.x - anchor.x,
        stays: ownShips().slice(1).every(b => b.order === 'formation' && Math.abs(b.moveTo[0] - anchor.x) < 1) };
    });
    assert(detached.formation === 'line' && detached.x > 100 && detached.stays, '기함만 움직이고 6척은 남은 진형 유지, 저장 복귀');
    await page.getByRole('button', { name: '단횡진' }).click();
    const formationStart = await page.evaluate(() => {
      const st = G.Scenes.battle.runtime();
      st.myFlag.halt = true;
      advanceBattle(24);
      return ownShips().map(b => [b.x, b.y]);
    });
    await page.keyboard.press('a');
    await page.keyboard.press('ArrowUp');
    await page.evaluate(() => advanceBattle(3));
    await page.keyboard.press('ArrowRight');
    const formedTurn = await page.evaluate(() => {
      advanceBattle(3);
      return { formation: G.Scenes.battle.runtime().formation, pos: ownShips().map(b => [b.x, b.y]) };
    });
    assert.equal(formedTurn.formation, 'line');
    assert(formedTurn.pos.every(([x, y], i) => Math.hypot(
      (x - formedTurn.pos[0][0]) - (formationStart[i][0] - formationStart[0][0]),
      (y - formedTurn.pos[0][1]) - (formationStart[i][1] - formationStart[0][1])) < 0.01), '진형 선택 뒤에도 A로 간격을 유지하며 선회');

    const start = await page.evaluate(() => {
      const st = battleFixture(311, 7);
      st.ships.forEach(b => { b.guns.n = 0; });
      st.ships.filter(b => b.side === 'en').forEach(b => { b.halt = true; });
      ownShips()[6].turn *= 0.6;
      return ownShips().map(b => [b.x, b.y]);
    });
    await page.keyboard.press('a');
    await page.keyboard.press('ArrowUp');
    await page.evaluate(() => advanceBattle(3));
    await page.keyboard.press('ArrowRight');
    const turning = await page.evaluate(() => {
      advanceBattle(3);
      return ownShips().map(b => [b.x, b.y, b.steer, b.order]);
    });
    const dx = turning[0][0] - start[0][0], dy = turning[0][1] - start[0][1];
    assert(Math.hypot(dx, dy) > 30 && turning.every(([x, y, steer, order], i) => steer === 0 && order === 'parallel' &&
      Math.hypot(x - start[i][0] - dx, y - start[i][1] - dy) < 0.01), '일괄 선회 중 7척의 간격 유지');
    await page.keyboard.press('7');
    await page.keyboard.press('ArrowDown');
    const individual = await page.evaluate(() => ({ selected: G.Scenes.battle.runtime().sel.no, course: ownShips().map(b => b.steer) }));
    assert.deepEqual(individual, { selected: 7, course: [0, 0, 0, 0, 0, 0, Math.PI / 2] });
    await page.keyboard.press('1');
    await page.keyboard.press('ArrowUp');
    const flag = await page.evaluate(() => ({ selected: G.Scenes.battle.runtime().sel.no, course: ownShips().map(b => b.steer) }));
    assert.deepEqual(flag, { selected: 1, course: [-Math.PI / 2, 0, 0, 0, 0, 0, Math.PI / 2] });
    const headings = await page.evaluate(() => ownShips().map(b => b.heading));
    await page.keyboard.press('s');
    const waiting = await page.evaluate(() => {
      advanceBattle(12);
      G.Game.go('battle', { battle: G.Scenes.battle.snapshot() });
      return ownShips().map(b => ({ heading: b.heading, stopped: b.halt && Math.hypot(...b.vel) < 0.05 }));
    });
    assert.deepEqual(waiting, headings.map(heading => ({ heading, stopped: true })), '진행 방향을 유지한 대기와 저장 복귀');
    await page.keyboard.press('a');
    const resumed = await page.evaluate(() => {
      const B = G.Scenes.battle, fs = B.runtime().myFlag;
      B._onRight(fs.x + 500, fs.y);
      return ownShips().every(b => !b.halt && b.steer === 0 && b.order === 'parallel');
    });
    assert(resumed, 'A를 누른 뒤 바다를 클릭하면 함대가 지정한 방위로 재출발');
    await page.getByRole('button', { name: '퇴각', exact: true }).click();
    assert(await page.evaluate(() => G.Scenes.battle.runtime().retreat && ownShips().every(b => !b.halt && b.steer == null && b.order !== 'parallel')));

    const shells = await page.evaluate(() => {
      const original = G.U.chance, random = Math.random;
      const B = G.Scenes.battle;
      G.U.chance = () => true;
      try {
        return Object.fromEntries(Object.keys(G.NAVAL_AMMO).map(ammo => {
          const st = battleFixture(56, 1), { myFlag: us, enFlag: them } = st;
          Math.random = () => 0.2;
          Object.assign(us, { x: 0, y: 0, heading: 0, halt: true, reload: [0, 0, 0] });
          Object.assign(them, { x: 0, y: 175, halt: true });
          us.guns.ammo = ammo;
          them.guns.n = 0;
          st.wind = { dir: 0, spd: 0 };
          advanceBattle(0.25);
          const shot = st.balls.find(ball => ball.from === us);
          const wave = st.fx.some(f => f.kind === 'broadsideWave');
          B.headless = false; B.update(0); B.headless = true;
          advanceBattle(0.60);
          B.headless = false; B.update(0); B.headless = true;
          const burst = st.fx.some(f => f.kind === 'ammoBurst' && f.ammo === ammo);
          advanceBattle(0.90);
          return [ammo, { hull: them.maxHp - them.hp, crew: them.crew0 - them.crew, mast: them.mastsLost || 0,
            fire: them.fireBurn && them.fireBurn.ammo, reload: us.reloadTotal[1], shot: shot && shot.ammo === ammo, wave, burst }];
        }));
      } finally { G.U.chance = original; Math.random = random; }
    });
    for (const id of ['heavy', 'iron', 'explosive', 'janggun']) assert(shells[id].hull > shells.round.hull, id);
    for (const id of ['bar', 'chain', 'star']) assert(shells[id].mast > 0 && shells[id].hull < shells.round.hull, id);
    for (const id of ['grape', 'canister', 'splinter', 'joran', 'buckshot']) assert(shells[id].crew > shells.round.crew, id);
    for (const id of ['heated', 'carcass', 'hibiya']) assert.equal(shells[id].fire, id);
    assert(shells.japo.reload < shells.round.reload);
    assert(Object.values(shells).every(row => row.shot && row.wave && row.burst));
    assert(await page.evaluate(() => G.CANNONS.every(gun => G.FX.cannonImpact.profiles[gun.id])));

    const approach = await page.evaluate(() => {
      const B = G.Scenes.battle, results = [];
      const originalSay = G.UI.say;
      let board;
      G.UI.say = (message) => { if (/갈고리/.test(message)) board = message; return new Promise(() => {}); };
      try {
        for (const [gun, n] of ['demicannon', 'demiculverin'].flatMap(gun => [1, 7].map(n => [gun, n]))) {
          for (let seed = 1; seed <= 24; seed++) {
            board = null;
            const st = battleFixture(seed, n, { tactic: 'charge', gun });
            const { myFlag: us, enFlag: them } = st;
            B._onRight(them.x, them.y);
            if (n > 1) document.querySelectorAll('.ord-btn')[2].click();
            document.querySelector('.sailbar .btn.red').click();
            const onUs = new Set(), onThem = new Set();
            let staged = false;
            for (let i = 0; i < 1600 && !st.busy && !st.over; i++) {
              if (n === 7 && !staged && Math.hypot(us.x - them.x, us.y - them.y) < 410) {
                // 양측 엄호함 여섯 척의 현측이 각 상대 기함을 사정권에 넣은 상태.
                // 기함 위치·내구·선원·돌격은 실제 해전이 계속 계산한다.
                st.ships.filter(b => !b.flag).forEach(b => {
                  const target = b.side === 'me' ? them : us, index = b.no - 2;
                  b.x = target.x + (b.side === 'me' ? -155 : 155);
                  b.y = target.y + (index % 2 ? -1 : 1) * (75 + Math.floor(index / 2) * 60);
                  b.heading = Math.atan2(target.y - b.y, target.x - b.x) - Math.PI / 2;
                  b.vel = [0, 0]; b.halt = true; b.reload = [0, 0, 0];
                });
                staged = true;
              }
              B.update(0.05);
              for (const ball of st.balls) {
                if (!ball.from.flag && ball.target === us) onUs.add(ball.from.no);
                if (!ball.from.flag && ball.target === them) onThem.add(ball.from.no);
              }
            }
            results.push({ gun, n, seed, board: !!board, at: Math.round(st.simT), us: +us.hp.toFixed(2), them: +them.hp.toFixed(2),
              distance: Math.hypot(us.x - them.x, us.y - them.y), firstFire: Math.round(st.firstFireT || 0),
              onUs: onUs.size, onThem: onThem.size });
          }
        }
      } finally { G.UI.say = originalSay; }
      return results;
    });
    const fleetTrials = approach.filter(r => r.n === 7);
    // 단독 돌격은 직접 백병전까지 진행한다. 양쪽에서 여섯 척씩 엄호하면 접현 전에 기함이 침몰할 수도 있다.
    const reached = r => r.board && r.us > 0 && r.them > 0 && r.distance < 60;
    const sunk = r => r.n === 7 && !r.board && (r.us === 0 || r.them === 0);
    console.log('접현 시험', { total: approach.length, reached: approach.filter(reached).length, sunk: fleetTrials.filter(sunk).length,
      minFleetHp: Object.fromEntries(['demicannon', 'demiculverin'].map(gun => [gun,
        Math.min(...fleetTrials.filter(r => r.gun === gun).flatMap(r => [r.us, r.them]))])),
      failures: approach.filter(r => !r.firstFire || !(reached(r) || sunk(r))) });
    assert(approach.every(r => r.firstFire > 0 && (reached(r) || sunk(r))));
    assert(fleetTrials.some(reached) && fleetTrials.some(sunk), '함대전에서 직접 접현과 포격에 의한 저지 모두 확인');
    assert(fleetTrials.every(r => r.onUs === 6 && r.onThem === 6 && r.us < 88 && r.them < 88));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
