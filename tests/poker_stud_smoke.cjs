/* 술집의 7포커 베팅과 5포커 교환·금화 정산 — node tests/poker_stud_smoke.cjs */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => { localStorage.setItem('pu.lang', 'ko'); });
    await page.goto(pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title', null, { timeout: 90000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.settings.res = 0.35;
      s.flags.prologue = true;
      G.UI.say = async () => {};
      G.UI.fade = async fn => fn();
      G.Scenes.city.findInside = async () => {};
      G.Scenes.city.B.tavern.enter = async () => {};
      // 상대 7 원페어, 플레이어 로열 스트레이트 플러시.
      window.pokerTestOrder = [[1, 0], [2, 6], [2, 12], [0, 12], [3, 5], [0, 8], [3, 7], [0, 9],
        [2, 5], [0, 10], [1, 11], [0, 11], [2, 0], [0, 0]];
      const shuffle = G.U.shuffle;
      G.U.shuffle = (items, ...args) => {
        if (items.length !== 52 || items[0].r !== 0 || items[0].s !== 0) return shuffle(items, ...args);
        const dealt = window.pokerTestOrder.map(([s, r]) => items.find(card => card.s === s && card.r === r));
        return items.filter(card => !dealt.includes(card)).concat(dealt.reverse());
      };
      G.Game.go('city', { cityId: 0, load: true });
    });
    await page.locator('.cmdmenu .cmd').filter({ hasText: '술집' }).first().click();
    const open = page.getByText('포커를 권한다', { exact: true });
    const choices = page.locator('.choices .choice');
    const action = id => page.locator('.poker-actions button[data-action="' + id + '"]');
    const status = page.locator('.poker-street');
    const pot = page.locator('.poker-pot');
    const log = page.locator('.poker .plog');
    const mine = page.locator('.poker .me [data-visibility]');
    const enemy = page.locator('.poker .en [data-visibility]');
    const gold = () => page.evaluate(() => G.Game.state.player.gold);

    async function openAt(amount, random = 0) {
      await open.waitFor();
      await page.evaluate(([amount, random]) => { G.Game.state.player.gold = amount; Math.random = () => random; }, [amount, random]);
      await open.click();
      await page.getByText('7포커를 권한다', { exact: true }).click();
      await choices.first().waitFor();
    }
    async function firstDeal() {
      await choices.nth(3).click();
      await action('discard').waitFor();
      assert.equal(await mine.count(), 3);
      assert.equal(await enemy.count(), 3);
      assert.equal(await page.locator('.poker .en .pcard.back').count(), 3);
      assert.ok(await action('discard').isDisabled());
      await mine.first().click();
      await action('discard').click();
      await action('expose').waitFor();
      assert.equal(await mine.count(), 2);
      assert.equal(await mine.filter({ hasText: '8' }).count(), 0);
      assert.ok(await action('expose').isDisabled());
      await mine.nth(1).click();
      await action('expose').click();
      await action('quarter').waitFor();
      assert.equal(await pot.textContent(), '판돈 10,000닢');
    }
    async function checkStreet(number, lead, total, openCards) {
      assert.equal(await status.textContent(), number + '구 · ' + (number - 3) + '차 베팅 · 선공 ' + lead);
      assert.equal(await mine.count(), total);
      assert.equal(await enemy.count(), total);
      assert.equal(await page.locator('.poker .en [data-visibility="open"]').count(), openCards);
      assert.equal(await page.locator('.poker .en .pcard.back[aria-label="히든 카드"]').count(), total - openCards);
    }
    async function finish(amount, again = false) {
      await action('done').waitFor();
      assert.equal(await page.locator('.poker-stack').textContent(), '내 남은 금화 ' + amount.toLocaleString('en-US') + '닢');
      await action('done').click();
      const button = page.getByRole('button', { name: again ? '한 판 더' : '그만둔다', exact: true });
      await button.waitFor();
      assert.equal(await gold(), amount);
      await button.click();
    }

    await openAt(399);
    assert.equal(await page.locator('.choices .dis').count(), 4);
    await page.getByText('그만둔다', { exact: true }).click();
    await openAt(19999);
    assert.equal(await choices.nth(3).getAttribute('aria-disabled'), 'true');
    assert.equal(await choices.nth(3).locator('.r').textContent(), '최소 20,000닢');
    await page.getByText('그만둔다', { exact: true }).click();
    await openAt(20000);
    assert.equal(await choices.nth(3).getAttribute('aria-disabled'), null);
    await firstDeal();
    await checkStreet(4, '나', 3, 2);
    assert.equal(await action('quarter').textContent(), '쿼터 2,500닢');
    assert.equal(await action('half').textContent(), '하프 5,000닢');
    assert.equal(await action('full').textContent(), '풀 10,000닢');
    await action('quarter').click();

    await action('call').waitFor();
    await checkStreet(5, '술집 손님', 4, 3);
    assert.equal(await action('call').textContent(), '콜 3,750닢');
    assert.equal(await action('quarter').textContent(), '쿼터 9,375닢');
    assert.equal(await action('quarter').getAttribute('data-summary-text'), '콜 3,750닢 + 올리기 5,625닢');
    assert.equal(await action('all-in').textContent(), '올인 12,500닢');
    await action('call').click();

    await action('call').waitFor();
    await checkStreet(6, '술집 손님', 5, 4);
    assert.equal(await action('call').textContent(), '콜 5,625닢');
    await action('call').click();

    await action('call').waitFor();
    await checkStreet(7, '술집 손님', 6, 4);
    assert.equal(await action('call').textContent(), '콜 3,125닢');
    assert.equal(await page.locator('.poker .en .pcard.back img').count(), 0);
    await action('call').click();

    await action('done').waitFor();
    assert.equal(await log.textContent(), '나 로열 스트레이트 플러시 · 상대 원페어 · 나의 승리');
    assert.equal(await pot.textContent(), '판돈 40,000닢');
    assert.equal(await page.locator('.poker .en .pcard.back').count(), 0);
    assert.equal(await page.locator('.poker .en [data-visibility="revealed"][aria-label$=" 공개"]').count(), 2);
    assert.equal(await page.locator('.poker .me [data-visibility="revealed"][aria-label$=" 공개"]').count(), 2);
    assert.equal(await page.locator('.poker .me .pcard.best').count(), 5);
    await page.locator('.poker-window .mg-ready').waitFor();
    assert.equal(await page.locator('.poker .me .pcard-art').count(), 3);
    for (const [width, height] of [[1280, 720], [640, 360], [390, 720]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const box = await action('done').boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height,
        width + ' × ' + height + ' 버튼 배치 ' + JSON.stringify(box));
      assert.ok(await page.locator('.poker-table').evaluate(el => el.scrollWidth === el.clientWidth), width + ' × ' + height + ' 카드 배치');
    }
    await finish(40000);

    await openAt(20000);
    await firstDeal();
    await action('fold').click();
    await action('done').waitFor();
    assert.match(await log.textContent(), /나 기권/);
    assert.equal(await page.locator('.poker .en .pcard.back').count(), 1);
    await finish(15000, true);
    await choices.nth(3).waitFor();
    assert.equal(await choices.nth(3).getAttribute('aria-disabled'), 'true');
    await page.getByText('그만둔다', { exact: true }).click();

    await openAt(20000, 0.99);
    await firstDeal();
    await action('full').click();
    await action('done').waitFor();
    assert.match(await log.textContent(), /술집 손님 기권/);
    await finish(25000);

    await openAt(20000);
    await firstDeal();
    await action('full').click();
    await action('call').waitFor();
    assert.equal(await action('call').textContent(), '콜 5,000닢');
    await action('call').click();
    await action('done').waitFor();
    assert.equal(await mine.count(), 6);
    assert.equal(await enemy.count(), 6);
    await finish(40000);

    // 7구의 히든 5로 승자가 바뀌어도 공개된 패의 6구 선공은 이어진다.
    await page.evaluate(() => {
      window.pokerTestOrder = [[1, 0], [2, 6], [2, 9], [0, 3], [3, 4], [0, 10], [3, 7], [0, 8],
        [2, 5], [2, 2], [1, 11], [1, 1], [2, 0], [2, 3]];
    });
    await openAt(20000, 0.99);
    await firstDeal();
    for (const [number, lead, total, openCards] of [
      [4, '나', 3, 2], [5, '나', 4, 3], [6, '술집 손님', 5, 4], [7, '술집 손님', 6, 4]
    ]) {
      await action('check').waitFor();
      await checkStreet(number, lead, total, openCards);
      assert.equal(await pot.textContent(), '판돈 10,000닢');
      await action('check').click();
    }
    await action('done').waitFor();
    assert.equal(await log.textContent(), '나 원페어 · 상대 하이카드 · 나의 승리');
    await finish(25000);

    const openDraw = page.getByText('5포커를 권한다', { exact: true });
    await page.evaluate(() => { G.Game.state.player.gold = 99; });
    await open.click();
    await openDraw.click();
    assert.equal(await choices.first().getAttribute('aria-disabled'), 'true');
    await choices.last().click();
    await page.evaluate(() => { G.Game.state.player.gold = 100; });
    await open.click();
    await openDraw.click();
    assert.equal(await choices.first().getAttribute('aria-disabled'), null);
    assert.equal(await choices.nth(1).getAttribute('aria-disabled'), 'true');

    async function drawHand(myRanks, replacements, held, expectedResult, expectedGold, again) {
      // 상대는 클럽 2~6 스트레이트 플러시를 유지한다.
      await page.evaluate(({ myRanks, replacements }) => {
        window.pokerTestOrder = myRanks.flatMap((rank, i) => [[3, i], [0, rank]]).concat(replacements);
      }, { myRanks, replacements });
      await choices.first().click();
      const exchange = page.getByRole('button', { name: '교환', exact: true });
      await exchange.waitFor();
      assert.equal(await mine.count(), 5);
      assert.equal(await page.locator('.en .pcard.back').count(), 5);
      const before = await mine.evaluateAll(cards => cards.map(c => c.getAttribute('aria-label').split(' ')[0]));
      await mine.first().click();
      await mine.first().click();
      assert.equal(await mine.first().getAttribute('aria-pressed'), 'false');
      for (const i of held) await mine.nth(i).click();
      assert.equal(await page.locator('.me .pcard-tag:visible').count(), held.length);
      await exchange.click();
      const done = page.locator('.poker-actions').getByRole('button', { name: '확인', exact: true });
      await done.waitFor();
      assert.equal(await page.locator('.en .pcard.back').count(), 0);
      assert.equal(await mine.count(), 5);
      assert.equal(await enemy.count(), 5);
      const after = await mine.evaluateAll(cards => cards.map(c => c.getAttribute('aria-label').split(' ')[0]));
      before.forEach((card, i) => assert.equal(after[i] === card, held.includes(i)));
      assert.ok((await log.textContent()).endsWith(expectedResult));
      await done.click();
      const next = page.getByRole('button', { name: again ? '한 판 더' : '그만둔다', exact: true });
      await next.waitFor();
      assert.equal(await gold(), expectedGold);
      await next.click();
    }
    await drawHand([8, 9, 10, 11, 5], [[0, 12]], [0, 1, 2, 3], '나의 승리', 200, true);
    await drawHand([6, 7, 8, 9, 10], [[0, 12], [0, 0], [0, 1], [0, 2], [0, 3]], [], '술집 손님의 승리', 100, true);
    await drawHand([0, 1, 2, 3, 4], [], [0, 1, 2, 3, 4], '무승부', 100, false);
    await open.waitFor();
    assert.equal(await openDraw.count(), 0);
    assert.deepEqual(errors, []);
    console.log('통과: 술집의 두 포커 메뉴, 7포커 베팅·정산, 5포커 유지·교환·승패·무승부·재경기, 콘솔 오류 0');
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
