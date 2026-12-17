/* 유적의 장치 3 (추격 · 줄다리 · 암호 석판 · 세 알 꿰기)과 미궁 빼기를 file://에서 확인한다.
   실행: node tests/pz3_smoke.cjs   (CHROME_PATH로 브라우저 경로, OUT으로 스크린샷 폴더를 바꿀 수 있다) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.OUT || path.join(ROOT, 'tmp/pz3');
fs.mkdirSync(OUT, { recursive: true });
const KINDS = ['chase', 'bridge', 'cipher', 'beads'];

(async function () {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    const errors = [];
    // 장치 창만 움직인다. 뒤에 가려진 타이틀은 매 프레임 그리지 않는다.
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = f => f.name === 'loop' ? 0 : raf(f);
    });
    page.on('pageerror', e => { errors.push(e.message); console.error('브라우저 오류:', e.message); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, process.env.PAGE || 'index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.UI && G.Games && G.Games.pz3 && G.Loader && !G.Loader.shown(), null, { timeout: 120000 });
    await page.evaluate(async () => {
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
      G.Game.state = G.State.newGame({ name: '장치 점검', nation: 'PT', job: 'explorer', age: 22, birth: { m: 4, d: 12 },
        st: { str: 50, int: 50, mar: 50, cha: 50 }, sk, lg: G.LANGS.map(() => 0), diff: 'normal' });
      G.Game.state.settings.res = 0.35;
      G.Audio.sfx = function () {};
      G.Game.refreshHud = function () {};
      // 기다리는 시간을 줄인다
      Object.assign(G.FX.minigames.pz3, { stepMs: 20, thinkMs: 10, resetMs: 30, winMs: 60, loseMs: 60, bonusMs: 120 });
      await Promise.all(['props', 'ruins', 'maze-admiral-m', 'maze-raider'].map(n => G.Img.load('minigames/' + n)));
    });

    // ---------------------------------------------------------------- 미궁은 빠지고 그 자리에 새 장치
    const map = await page.evaluate(() => {
      const GM = G.Games, m = GM.puzzleMap(), count = {};
      Object.keys(m).forEach(id => { count[m[id]] = (count[m[id]] || 0) + 1; });
      return { count, pzMaze: !!GM.pz.maze, swap: Object.keys(GM.PUZZLE_SWAP).map(id => [id, m[id], GM.PUZZLE_SWAP[id], !!G.DISC[id]]),
        knossos: GM.puzzleDue(G.DISC.knossos), minotaur: GM.puzzleDue(G.DISC.minotaur),
        lines: GM.PUZZLE_NEW.map(k => { const id = Object.keys(m).find(x => m[x] === k); return GM.puzzleLine(G.DISC[id]); }),
        monster: GM.mazeMonsterResult('minotaur') };
    });
    assert.ok(!map.count.maze, '미궁이 남아 있다');
    assert.ok(!map.pzMaze, 'maze.js가 아직 실려 있다');
    KINDS.forEach(k => assert.ok(map.count[k] >= 3, k + ' 자리가 너무 적다: ' + map.count[k]));
    map.swap.forEach(([id, got, want, known]) => { assert.ok(known, '없는 발견물 ' + id); assert.equal(got, want, id + ' 장치'); });
    assert.equal(map.knossos, 'bridge'); assert.equal(map.minotaur, 'chase');
    map.lines.forEach(line => assert.ok(line && line.length > 20));
    assert.ok(!map.monster, '새 일지에 미궁 결판이 있다');
    console.log('장치 나눔', JSON.stringify(map.count));

    // 옛 일지: 돌파한 미궁은 열려 있고, 미노타우로스와의 결판은 그대로 읽는다
    const legacy = await page.evaluate(() => {
      const s = G.Game.state; s.flags = s.flags || {};
      s.flags.ruinMazes = { $knossos: { version: 4, level: 1, complete: true }, $minotaur: { version: 4, level: 1, monsterResult: { go: true, fameK: 1 } } };
      const out = [G.Games.puzzleDue(G.DISC.knossos), G.Games.puzzleDue(G.DISC.minotaur), !!G.Games.mazeMonsterResult('minotaur')];
      delete s.flags.ruinMazes;
      return out;
    });
    assert.deepEqual(legacy, [null, 'chase', true]);

    // ---------------------------------------------------------------- 풀기
    async function shot(name) {
      await page.waitForFunction(() => !G.Img.busy());
      const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, [], '그림 빠짐');
      await page.locator('.win').last().screenshot({ path: path.join(OUT, name + '.png') });
    }
    async function open(kind, lv, id) {
      await page.evaluate(({ kind, lv, id }) => {
        window.pzResult = undefined;
        G.Games.puzzle({ id, name: '점검 ' + id, pw: lv }, kind, lv).then(v => { window.pzResult = v; });
      }, { kind, lv, id });
      await page.waitForSelector('.pz3-' + kind);
    }
    async function result() {
      await page.waitForFunction(() => window.pzResult !== undefined && !document.querySelector('.modal-back'), null, { timeout: 20000 });
      return page.evaluate(() => window.pzResult);
    }
    const click = sel => page.evaluate(s => document.querySelector(s).click(), sel);
    // 설명을 읽는 동안 크노소스의 그림을 받아도 도전 횟수와 보상은 그대로다.
    assert.ok(await page.evaluate(() => {
      const gm = G.Games, s = G.Game.state, d = G.DISC.knossos;
      const record = () => JSON.stringify([s.flags.pz3Tries, s.flags.pzBonus, s.pzDay, s.player.gold]);
      const before = record();
      gm.pz3.warm(gm.puzzleDue(d), d);
      return before === record() && !document.querySelector('.pz3-win');
    }));
    await page.waitForFunction(() => !!G.Img.get('minigames/pz-thread'));
    // 처음 보는 판에서 설명을 곧장 넘겼을 때도 그림이 도착하기 전에 조작판부터 뜨지 않는다.
    assert.ok(await page.evaluate(() => {
      window.pzResult = undefined;
      G.Games.puzzle(G.DISC.luxor).then(v => { window.pzResult = v; });
      return G.Img.busy() && !document.querySelector('.pz3-win');
    }));
    await page.waitForSelector('.pz3-win');
    assert.ok(await page.evaluate(() =>
      !!document.querySelector('.pz3-cipher.art-scene.art-slab-row.art-glyphs.art-numstones.art-prize') &&
      G.Game.state.flags.pz3Tries.$luxor === 1 && !G.Img.busy()));
    await click('.pz3-win .foot .btn:last-child');
    assert.equal(await result(), false);
    console.log('크노소스 그림 준비와 룩소르 첫 화면 확인');
    async function solve(kind) {
      if (kind === 'chase') {
        for (let n = 0; n < 40; n++) {
          await page.waitForFunction(() => window.pzResult !== undefined || document.querySelector('.pz3-node.can') || document.querySelector('.pz3-prize, .good-text'), null, { timeout: 10000 });
          const next = await page.evaluate(() => {
            if (!document.querySelector('.pz3-node.can') || document.querySelector('.good-text')) return null;
            const B = G.Games.pz3.last, at = el => { const p = el.style, k = [...document.querySelectorAll('.pz3-node')].find(b => b.style.left === p.left && b.style.top === p.top); return +k.dataset.i; };
            const c = at(document.querySelector('.pz3-token.me')), r = at(document.querySelector('.pz3-token.foe'));
            let best = null, bv = Infinity;
            B.adj[c].forEach(y => { const v = y === r ? 1 : 1 + B.sol.L[y][r]; if (v < bv) { bv = v; best = y; } });
            return best;
          });
          if (next == null) break;
          await click('.pz3-node[data-i="' + next + '"]');
          await page.waitForTimeout(50);
        }
      } else if (kind === 'bridge') {
        const order = await page.evaluate(() => {
          const B = G.Games.pz3.last, used = B.edges.map(() => false), path = [];
          (function go(at) {
            if (path.length === B.edges.length) return at === B.goal;
            for (let k = 0; k < B.edges.length; k++) {
              const e = B.edges[k]; if (used[k] || (e[0] !== at && e[1] !== at)) continue;
              const to = e[0] === at ? e[1] : e[0];
              used[k] = true; path.push(to); if (go(to)) return true; used[k] = false; path.pop();
            }
            return false;
          })(B.start);
          return path;
        });
        assert.ok(order.length, '줄다리에 풀이가 없다');
        for (const to of order) await click('.pz3-isle[data-i="' + to + '"]');
      } else if (kind === 'cipher') {
        await page.evaluate(() => {
          G.Games.pz3.last.asks.forEach((q, i) => {
            const card = document.querySelector('.pz3-ask[data-q="' + i + '"]'), pick = (a, v) => card.querySelector('.pz3-pick[data-a="' + a + '"] button[data-v="' + v + '"]').click();
            if (q.reverse) pick('num', q.choices.find(c => c.split('').sort().join() === q.digits.slice().sort().join()));
            else { pick('shape', q.shape); pick('fill', q.fill ? 1 : 0); pick('count', q.count); }
          });
        });
        await click('.pz3-win .foot .btn.navy');
      } else {
        const answer = await page.evaluate(() => G.Games.pz3.last.answer);
        for (const t of answer) { await click('.pz3-bead[data-k="' + t[0] + '"]'); await click('.pz3-bead[data-k="' + t[2] + '"]'); }
      }
    }
    for (const kind of KINDS) for (const lv of [1, 2, 3]) {
      for (let round = 0; round < (process.env.ROUNDS || 3); round++) {
        await open(kind, lv, 'pz3test_' + kind + lv + '_' + round);
        if (!round) {
          const selector = { chase: '.art-stone.art-crag .pz3-board svg image', bridge: '.deck image',
            cipher: '.art-slab-row.art-glyphs.art-numstones', beads: '.art-beads-sheet' }[kind];
          await page.waitForSelector(selector);
          await shot(kind + '-' + lv);
        }
        await solve(kind);
        assert.equal(await result(), true, kind + ' ★' + lv + ' 풀이 실패 (' + round + ')');
      }
      console.log(kind, '★' + lv, '풀림');
    }

    // ---------------------------------------------------------------- 솜씨 보상: 깔끔하게 풀면 한 번만, 정해진 범위에서
    const bonus = await page.evaluate(() => { G.BALANCE.ruinPuzzles.bonus.chance = [1, 1, 1]; G.Game.state.player.gold = 1000; G.FX.minigames.pz3.bonusMs = 4000; return G.BALANCE.ruinPuzzles.bonus; });
    for (const kind of KINDS) {
      const before = await page.evaluate(() => G.Game.state.player.gold);
      await open(kind, 2, 'pz3bonus_' + kind); await solve(kind);
      await page.waitForSelector('.pz3-prize');
      await page.waitForSelector('.art-prize .pz3-treasure');
      if (kind === 'chase' || kind === 'cipher') {
        await page.waitForTimeout(550);
        await shot('bonus-' + kind);
      }
      assert.equal(await result(), true);
      const gain = await page.evaluate(b => G.Game.state.player.gold - b, before);
      assert.ok(gain >= bonus.gold[0] && gain <= bonus.gold[1] && gain % bonus.step === 0, kind + ' 보상 ' + gain);
      await open(kind, 2, 'pz3bonus_' + kind); await solve(kind);
      assert.equal(await result(), true);
      assert.equal(await page.evaluate(b => G.Game.state.player.gold - b, before), gain, kind + ' 보상을 두 번 받았다');
    }
    // 운이 없는 유적은 깔끔하게 풀어도 금화가 없다
    await page.evaluate(() => { G.BALANCE.ruinPuzzles.bonus.chance = [0, 0, 0]; });
    const before0 = await page.evaluate(() => G.Game.state.player.gold);
    await open('cipher', 1, 'pz3nobonus'); await solve('cipher');
    assert.equal(await result(), true);
    assert.equal(await page.evaluate(() => G.Game.state.player.gold), before0);
    // 무르기를 쓰면 보상을 놓친다
    await page.evaluate(() => { G.BALANCE.ruinPuzzles.bonus.chance = [1, 1, 1]; });
    await open('beads', 1, 'pz3undo');
    const first = await page.evaluate(() => G.Games.pz3.last.answer[0]);
    await click('.pz3-bead[data-k="' + first[0] + '"]'); await click('.pz3-bead[data-k="' + first[2] + '"]');
    assert.equal(await page.locator('.pz3-bead.out').count(), 3);
    assert.equal(await page.locator('.pz3-tray svg > *').count(), 1);
    await page.keyboard.press('Backspace');
    assert.equal(await page.locator('.pz3-bead.out').count(), 0);
    assert.equal(await page.locator('.pz3-bead i, .pz3-tray svg > *').count(), 0, '무른 줄과 구슬의 잔상이 남았다');
    assert.equal(await page.locator('.pz3-bonus.lost').count(), 1);
    await solve('beads');
    assert.equal(await result(), true);
    assert.equal(await page.evaluate(() => G.Game.state.player.gold), before0, '무르고도 보상을 받았다');

    // ---------------------------------------------------------------- 실패: 기회를 다 쓰면 닫힌다 · 포기는 무사
    await open('cipher', 3, 'pz3fail_cipher');
    const tries = await page.evaluate(() => G.BALANCE.ruinPuzzles.tries[2]);
    for (let n = 0; n < tries; n++) {
      await page.evaluate(() => {
        G.Games.pz3.last.asks.forEach((q, i) => {
          const card = document.querySelector('.pz3-ask[data-q="' + i + '"]'), pick = (a, v) => card.querySelector('.pz3-pick[data-a="' + a + '"] button[data-v="' + v + '"]').click();
          if (q.reverse) pick('num', q.choices.find(c => c.split('').sort().join() !== q.digits.slice().sort().join()));
          else { pick('shape', (q.shape + 1) % 4); pick('fill', q.fill ? 1 : 0); pick('count', q.count); }
        });
      });
      await click('.pz3-win .foot .btn.navy');
    }
    assert.equal(await result(), false, '암호를 다 틀렸는데 열렸다');
    assert.equal(await page.evaluate(() => G.Games.pzGaveUp), false);

    await open('chase', 2, 'pz3fail_chase');     // 제자리를 맴돌면 달아나거나 횃불이 꺼진다
    for (let n = 0; n < 60; n++) {
      const done = await page.evaluate(() => {
        if (window.pzResult !== undefined) return true;
        if (!document.querySelector('.pz3-node.can')) return false;
        const B = G.Games.pz3.last, nodes = [...document.querySelectorAll('.pz3-node')], foe = document.querySelector('.pz3-token.foe').style;
        const r = +nodes.find(b => b.style.left === foe.left && b.style.top === foe.top).dataset.i;
        const far = [...document.querySelectorAll('.pz3-node.can')].filter(b => +b.dataset.i !== r && B.adj[+b.dataset.i].indexOf(r) < 0);
        (far[0] || document.querySelector('.pz3-node.can')).click();
        return false;
      });
      if (done) break;
      await page.waitForTimeout(60);
    }
    const chaseEnd = await page.evaluate(() => window.pzResult);
    if (chaseEnd === undefined) { await click('.pz3-win .foot .btn:last-child'); await result(); }
    else assert.equal(chaseEnd, false, '헤매기만 했는데 붙잡았다');

    for (const kind of ['bridge', 'beads']) {     // 「처음부터」는 기회를 하나 쓴다
      await open(kind, 1, 'pz3fail_' + kind);
      const total = await page.evaluate(() => G.BALANCE.ruinPuzzles.tries[0]);
      for (let n = 0; n < total; n++) {
        if (kind === 'bridge') await click('.pz3-isle.can');
        else { const t = await page.evaluate(() => G.Games.pz3.last.answer[0]); await click('.pz3-bead[data-k="' + t[0] + '"]'); await click('.pz3-bead[data-k="' + t[2] + '"]'); }
        await click('.pz3-win .foot .btn.navy');
      }
      assert.equal(await result(), false, kind + ' 기회를 다 썼는데 열렸다');
    }
    await open('bridge', 2, 'pz3give');
    await click('.pz3-win .foot .btn:last-child');
    assert.equal(await result(), false);
    assert.equal(await page.evaluate(() => G.Games.pzGaveUp), true);

    // 세 알 꿰기: 끌어서 꿰기
    await open('beads', 1, 'pz3drag');
    const drag = await page.evaluate(() => G.Games.pz3.last.answer[0]);
    const a = await page.locator('.pz3-bead[data-k="' + drag[0] + '"]').boundingBox(), b = await page.locator('.pz3-bead[data-k="' + drag[2] + '"]').boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2 + a.width / 2, (a.y + b.y) / 2 + a.height / 2, { steps: 4 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await page.mouse.up();
    assert.equal(await page.locator('.pz3-bead.out').count(), 3, '끌어서 꿰지 못했다');
    await page.waitForSelector('.pz3-tray svg image');
    await shot('beads-drag');
    await click('.pz3-win .foot .btn:last-child'); await result();

    // 섬 대신 나란히 놓인 다리 자체를 누른다. 골랐던 그 다리만 끊어지고 무르면 복구된다.
    await open('bridge', 1, 'lanseaux');
    await page.waitForSelector('.deck.live path.br');
    const target = await page.evaluate(() => {
      const paths = [...document.querySelectorAll('.deck.live path.br')];
      const path = paths.find(p => G.Games.pz3.last.edges[p.dataset.k][3] === 1);
      const mid = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(path.getScreenCTM());
      return { x: mid.x, y: mid.y, k: +path.dataset.k };
    });
    await page.mouse.click(target.x, target.y);
    await page.waitForSelector('.deck.used');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.deck')].map((el, k) =>
      el.querySelector('image').href.baseVal.includes('pz-plank-broken.') ? k : -1).filter(k => k >= 0)), [target.k]);
    await shot('bridge-broken');
    await page.keyboard.press('Backspace');
    assert.equal(await page.locator('.deck.used').count(), 0);
    assert.equal(await page.locator('.pz3-walker').evaluate(el => el.getAnimations().length), 0, '무른 뒤에도 제독이 걷는다');
    await click('.pz3-win .foot .btn:last-child'); await result();
    for (const [kind, id, selector] of [
      ['bridge', 'knossos', '.mark image[href*="pz-thread."]'],
      ['chase', 'minotaur', '.pz3-token.foe.shadow'],
      ['beads', 'daisenkofun', '.art-beads-sheet .tone-jade']
    ]) {
      await open(kind, 2, id);
      await page.waitForSelector(selector);
      if (kind === 'bridge') {
        assert.equal(await page.locator('.isles image[href*="pz-room-light."]').count(), 1);
        await click('.pz3-isle.can');
      }
      await shot(id);
      await click('.pz3-win .foot .btn:last-child'); await result();
    }
    // 교체 그림이 없는 상태에서도 판을 끝까지 풀 수 있어야 한다. 이때는 촬영하지 않는다.
    await page.evaluate(() => {
      G.FX.minigames.pz3.bonusMs = 120;
      window.pzHas = G.Img.has;
      G.Img.has = k => !/^minigames\/pz-|^terrain\/devils-tower$/.test(k) && window.pzHas(k);
    });
    try {
      for (const kind of KINDS) {
        await open(kind, 1, 'pz3plain_' + kind);
        assert.equal(await page.locator('.pz3.art-scene, .pz3 .deck').count(), 0);
        await solve(kind);
        assert.equal(await result(), true, kind + ' 기본 그림으로 풀이 실패');
      }
    } finally { await page.evaluate(() => { G.Img.has = window.pzHas; delete window.pzHas; }); }
    // 예전 장치는 그대로 열린다
    for (const kind of ['hanoi', 'balance', 'grail', 'cube', 'sphinx']) {
      await page.evaluate(kind => { window.pzResult = undefined; G.Games.puzzle({ id: 'pz3old', name: '점검', pw: 1 }, kind, 1).then(v => { window.pzResult = v; }); }, kind);
      await page.waitForSelector('.win');
      await page.evaluate(() => { const bs = document.querySelectorAll('.win .foot .btn'); bs[bs.length - 1].click(); });
      await result();
    }
    assert.deepEqual(errors, [], '콘솔 오류');
    console.log('통과 — 스크린샷: ' + OUT);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
