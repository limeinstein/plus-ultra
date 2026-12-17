/* file://에서 미니게임의 그림과 실제 조작을 확인한다. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.OUT || path.join(ROOT, 'tmp/minigame-art');
fs.mkdirSync(OUT, { recursive: true });
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--disable-gpu'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1080 } });
    const errors = [], shots = [];
    page.on('pageerror', e => { errors.push(e.message); console.error('브라우저 오류:', e.message); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    // 창 뒤의 첫 화면만 멈춘다. 원반과 낚시 등 미니게임의 갱신은 그대로 둔다.
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = f => String(f).includes('.frameDue(') ? 0 : raf(f);
    });
    await page.goto(pathToFileURL(path.join(ROOT, process.env.PAGE || 'index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.UI && G.Games.pz.sphinx);
    await page.evaluate(async () => {
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
      G.Game.state = G.State.newGame({ name: '그림 점검', nation: 'PT', job: 'explorer', age: 22, birth: { m: 4, d: 12 },
        st: { str: 50, int: 50, mar: 50, cha: 50 }, sk, lg: G.LANGS.map(() => 0), diff: 'normal' });
      G.Game.state.settings.res = 0.35;
      G.Audio.sfx = function () {};
      G.UI.say = async function () {};
      G.UI.choose = async function () { return 100; };
      G.UI.confirm = async function () { return false; };
      G.Game.refreshHud = function () {};
      G.FX.minigames.poker = { shuffleMs: 1, dealMs: 1, discardMs: 1 };
      await Promise.all(['props', 'ruins', 'sphinx', 'poker', 'fishing', 'boat'].map(n => G.Img.load('minigames/' + n)));
    });
    async function checkPictures() {
      await page.waitForFunction(() => !G.Img.busy());
      const missing = await page.evaluate(() => G.Img.list('').filter(key => !G.Img.has(key) && !(G.PORTRAIT_REJECTED_HALVES || {})[key]));
      if (missing.length) throw new Error('촬영 그림 누락 ' + missing.join(', '));
    }
    async function open(kind, level = 1) {
      await page.evaluate(({ kind, level }) => {
        const d = { id: 'knossos', name: '그림 점검', pw: level };
        if (kind === 'poker') G.Games.poker(G.CITY_DATA[0], 'draw');
        else if (kind === 'fishing') G.Fishing.open();
        else G.Games.puzzle(d, kind, level);
      }, { kind, level });
      await page.waitForSelector(kind === 'fishing' ? '.mg-fishing' : '.mg-ready');
    }
    async function shot(kind, name) {
      await page.waitForTimeout(100);
      const file = path.join(OUT, kind + '.png');
      await checkPictures();
      await page.locator('.win').last().screenshot({ path: file });
      shots.push({ kind, name, file });
    }
    async function quit() {
      await page.locator('.win .foot .btn').last().click();
      await page.waitForFunction(() => !document.querySelector('.modal-back'));
    }
    await open('hanoi');
    await shot('hanoi', '돌 원반');
    await page.keyboard.press('1');
    await page.waitForFunction(() => document.querySelector('.hanoi-threaded canvas').dataset.motion === '');
    const holeAlpha = await page.locator('.hanoi-threaded canvas').evaluate(canvas => {
      const fx = G.FX.minigames.hanoi;
      const x = Math.round(canvas.width / 6);
      const y = Math.round((fx.carryY - fx.diskHeight) * canvas.height / fx.height);
      return canvas.getContext('2d').getImageData(x, y, 1, 1).data[3];
    });
    assert.strictEqual(holeAlpha, 0, '들어 올린 원반의 구멍 너머로 배경이 보인다');
    await page.keyboard.press('3');
    assert.strictEqual(await page.locator('.peg').nth(2).getAttribute('data-stack'), '1');
    await quit();
    await open('balance');
    const gem2 = page.locator('.gem[data-i="1"]');
    await page.keyboard.press('1');
    assert.strictEqual(await page.locator('.balance-suspension.L .gem[data-i="0"]').count(), 1);
    await gem2.click(); await gem2.click();
    assert.strictEqual(await page.locator('.balance-suspension.R .gem[data-i="1"]').count(), 1);
    await page.getByRole('button', { name: '단다', exact: true }).click();
    assert.match(await page.locator('.bstat').textContent(), /남은 횟수 2/);
    await shot('balance', '천칭');
    await page.waitForFunction(() => document.querySelectorAll('.gem-rack .gem').length === 9);
    await page.getByRole('button', { name: '고른다', exact: true }).click();
    assert.equal(await page.locator('.gem-true').count(), 0, '답을 고르기 전에는 진짜를 표시하지 않는다');
    await page.keyboard.press('1');
    assert.equal(await page.locator('.gem-true').count(), 1);
    await page.waitForFunction(() => !document.querySelector('.modal-back'));
    await open('grail');
    await page.keyboard.press('1'); await page.keyboard.press('2');
    await page.waitForFunction(() => document.querySelector('.vessel .amt')?.textContent === '3 / 8되');
    assert.deepStrictEqual(await page.locator('.vessel .amt').allTextContents(), ['3 / 8되', '5 / 5되', '0 / 3되']);
    await shot('grail', '성배의 물'); await quit();
    // 미궁은 쉬는 중이다 (2026-12-17). maze.js를 다시 실으면 이 시험도 다시 돈다. 새 장치 넷은 tests/pz3_smoke.cjs가 본다.
    const hasMaze = await page.evaluate(() => !!G.Games.pz.maze);
    if (hasMaze) {
      await open('maze');
      const before = await page.locator('.exp-room.current').getAttribute('data-room');
      await page.locator('.exp-room.near:enabled:not(:has(.trap))').first().click();
      assert.notStrictEqual(await page.locator('.exp-room.current').getAttribute('data-room'), before);
      await shot('maze', '다층 미궁'); await quit();
    }
    await open('cube');
    const cubeBefore = await page.locator('.cboard .c3, .cboard .cube').evaluate(el => el.parentNode.dataset.k);
    for (const key of ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) {
      await page.keyboard.press(key);
      if (await page.locator('.cboard .c3, .cboard .cube').evaluate(el => el.parentNode.dataset.k) !== cubeBefore) break;
    }
    assert.notStrictEqual(await page.locator('.cboard .c3, .cboard .cube').evaluate(el => el.parentNode.dataset.k), cubeBefore);
    await shot('cube', '돌 입방체'); await quit();
    await open('sphinx'); await shot('sphinx', '스핑크스의 수수께끼');
    await page.locator('.sphinx-ch button').first().click();
    assert.match(await page.locator('.pz-stat').textContent(), /옳다|틀렸다/); await quit();
    await open('poker');
    await page.getByRole('button', { name: '교환', exact: true }).waitFor();
    const faceSizes = await page.evaluate(async () => Promise.all(G.Img.list('minigames/cards/').map(async k => {
      const im = await G.Img.load(k); return [k, im && im.naturalWidth, im && im.naturalHeight];
    })));
    assert.strictEqual(faceSizes.length, 12);
    faceSizes.forEach(x => assert.deepStrictEqual(x.slice(1), [280, 392], x[0]));
    assert.strictEqual(await page.locator('.pcard.back').count(), 5);
    await page.locator('.me .pcard').first().click();
    assert.strictEqual(await page.locator('.pcard[aria-pressed="true"]').count(), 1);
    const heldCard = await page.locator('.me .pcard').first().getAttribute('aria-label');
    await shot('poker', '포카');
    await page.getByRole('button', { name: '교환', exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('.pcard.back').length === 0);
    assert.strictEqual(await page.locator('.me .pcard').first().getAttribute('aria-label'), heldCard.replace(' 히든', ' 공개'), '유지한 카드는 교환하지 않는다');
    assert.strictEqual(await page.locator('.pcard.slot').count(), 0, '빈자리만 새 카드로 채운다');
    await page.locator('.poker-actions').getByRole('button', { name: '확인', exact: true }).click();
    await open('fishing');
    await page.waitForFunction(() => G.Fishing._st.pow > 0.2);
    await shot('fishing', '바다 낚시');
    await page.keyboard.press('Space');
    assert.strictEqual(await page.evaluate(() => G.Fishing._st.ph), 'fly');
    // 기다림→입질→끌어올림 화면에서도 생성한 물고기를 실제로 그린다.
    await page.waitForFunction(() => G.Fishing._st.ph === 'bite', null, { timeout: 12000 });
    await page.keyboard.down('Space');
    assert.strictEqual(await page.evaluate(() => G.Fishing._st.ph), 'reel');
    await page.waitForTimeout(120);
    await checkPictures();
    await page.locator('.win').last().screenshot({ path: path.join(OUT, 'fishing-reel.png') });
    await page.keyboard.up('Space');
    await page.waitForFunction(() => G.Fishing._st.ph === 'aim', null, { timeout: 6000 }); await quit();
    // 가장 많은 보석·원반·입방체가 있는 난이도에서도 화면이 넘치지 않는지 확인한다.
    for (const kind of ['hanoi', 'balance', 'grail', 'maze', 'cube', 'sphinx'].filter(kind => kind !== 'maze' || hasMaze)) {
      await open(kind, 3);
      if (kind === 'balance') {
        await page.keyboard.press('0');
        await page.keyboard.press('q');
        await page.keyboard.press('Shift+9');
        assert.deepStrictEqual(await page.locator('.balance-suspension.L .gem').allTextContents(), ['10', '11', '27']);
        // 4~27알 모두 바닥에 밀착하고 아래층보다 윗층이 넓어지지 않아야 한다.
        const piles = await page.evaluate(() => {
          const pan = document.querySelector('.L .pan'), rack = document.querySelector('.gem-rack');
          const rows = [];
          for (const gem of [...rack.querySelectorAll('.gem')]) {
            gem.click();
            const layers = new Map();
            for (const b of pan.children) {
              const y = pan.offsetHeight - b.offsetTop - b.offsetHeight;
              if (!layers.has(y)) layers.set(y, []);
              layers.get(y).push(b);
            }
            const heights = [...layers.keys()].sort((a, b) => a - b);
            rows.push({ base: heights[0], counts: heights.map(y => layers.get(y).length),
              touching: heights.every((y, j) => !j || y - heights[j - 1] < pan.firstChild.offsetHeight) });
          }
          return rows;
        });
        for (const pile of piles) {
          assert.ok(Math.abs(pile.base) <= 1 && pile.touching, '보석이 접시나 아래층에서 떠 있다');
          assert.ok(pile.counts.every((n, j) => !j || n <= pile.counts[j - 1]), '위층이 더 넓다');
        }
        assert.deepStrictEqual(piles[5].counts, [4, 3, 2]);
        await page.waitForFunction(() => !document.querySelector('.pans').getAnimations({ subtree: true }).length);
        await checkPictures();
        await page.locator('.pans').screenshot({ path: path.join(OUT, 'balance-27.png') });
        await page.locator('.L .gem[data-i="9"]').click();
        assert.equal(await page.locator('.R .gem[data-i="9"]').count(), 1);
        await page.waitForFunction(() => !document.querySelector('.pans').getAnimations({ subtree: true }).length);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.keyboard.press('q');
        assert.equal(await page.locator('.R .gem').count(), 2);
        assert.equal(await page.locator('.pans').evaluate(el => el.getAnimations({ subtree: true }).length), 0);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
      }
      assert.strictEqual(await page.locator('.win .content').evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, kind + ' 가로 넘침');
      await checkPictures();
      await page.locator('.win').last().screenshot({ path: path.join(OUT, kind + '-hard.png') });
      await quit();
    }
    assert.deepStrictEqual(errors, [], '콘솔 오류');
    const review = await browser.newPage({ viewport: { width: 1640, height: 1100 }, deviceScaleFactor: 1 });
    await review.setContent('<html lang="ko"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:32px;background:#181d1c;color:#f7e6c2;font:18px Georgia,serif}h1{margin:0 0 8px;font-size:30px}p{color:#bfae8c;margin:0 0 24px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}figure{margin:0;background:#222a27;border:1px solid #68563c;border-radius:6px;overflow:hidden}figcaption{padding:12px 18px;font-size:22px}img{display:block;width:100%;height:500px;object-fit:contain;background:#25231c}</style><h1>미니게임 · 새 그래픽</h1><p>석재 · 금속 · 목재의 질감을 건물 외관과 맞춘 게임 화면</p><div class="grid">' + shots.map(s => '<figure><figcaption>' + s.name + '</figcaption><img src="data:image/png;base64,' + fs.readFileSync(s.file).toString('base64') + '"></figure>').join('') + '</div></html>');
    await review.locator('img').evaluateAll(ims => Promise.all(ims.map(im => im.decode())));
    await review.screenshot({ path: process.env.OUT ? path.join(OUT, 'minigame-preview.png') : path.join(ROOT, 'docs/art/minigame-preview.png'), fullPage: true });
    console.log('미니게임 ' + shots.length + '종 · 기본/최고 난이도 · 실제 조작 · file:// 그림 · 콘솔 오류 0 확인');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
