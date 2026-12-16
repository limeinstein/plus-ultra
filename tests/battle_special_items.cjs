/* 파일판 해전의 특수 소지품, 일시정지와 일지 복원, 단축키와 작은 화면. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }

(async () => {
  const browser = await chromium.launch({
    ...(process.env.BROWSER_EXE ? { executablePath: process.env.BROWSER_EXE } : { channel: 'chrome' }),
    args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader']
  });
  try {
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, locale: 'ko-KR' });
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 120000 });
    const checks = await page.evaluate(async () => {
      const s = G.Game.state = G.State.newGame({ name: '특수 소지품 검사', nation: 'PT', job: 'explorer', age: 25,
        birth: { m: 1, d: 1 }, st: { str: 60, mar: 60, int: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35; s.settings.battleSpeed = 1;
      s.fleet.ships = [G.R.newShip('galleon'), G.R.newShip('galleon')]; s.fleet.crew = 180;
      s.loc = { mode: 'sea', lon: -30, lat: 30, heading: 0 };
      await G.Game.ensureGeo();
      const B = G.Scenes.battle, result = [];
      function check(value, msg) { if (!value) throw Error(msg); result.push(msg); }
      function start(battle) {
        G.Game.go('battle', battle ? { battle } : { npc: { kind: 'navy', n: 2, ships: ['galleon', 'galleon'], names: ['청새치', '고래'] } });
        const st = B.runtime();
        if (!battle) st.ships.forEach((b, i) => Object.assign(b, {
          x: b.side === 'me' ? -70 : 70, y: i % 2 * 700, heading: Math.PI / 2, halt: true, vel: [0, 0],
          guns: { type: 'saker', n: 8 }, reload: [999, 999, 999], ramCd: 999
        }));
        return st;
      }
      function advance() { for (let i = 0; i < 9; i++) B.update(.05); }
      const save = () => JSON.parse(G.State.serialize()).battle;
      B.noRender = true;
      let st = start();
      const legacy = save();
      st.myFlag.reload[0] = 0; B.update(.001); advance();
      check(st.balls.length === 4 && !document.querySelector('.divebomb'), '미보유 시 일반 포격과 명령판 유지');
      for (const id of ['rapidgun', 'divebomb', 'rapidgun', 'divebomb']) G.R.addItem(id);
      st = start(legacy);
      st.myFlag.reload[0] = st.ships[1].reload[0] = st.enFlag.reload[1] = 0;
      B.update(.001);
      check(st.balls.length === 12 && st.myFlag.rapid[0].target === st.enFlag, '옛 일지에서 기함만 두 번째 포격을 예약');
      const pending = save(), reload = st.myFlag.reload[0];
      B.pause(true); advance();
      check(st.balls.length === 12 && st.myFlag.reload[0] === reload, '일시정지 중 추가 포격 대기');
      st = start(pending); advance();
      check(st.balls.length === 16 && st.balls.filter(k => k.from === st.myFlag && k.target === st.enFlag).length === 8 &&
        Math.abs(st.myFlag.reload[0] - (reload - .45)) < .0001 && !st.myFlag.rapid[0], '저장 복원 후 같은 상대에게 한 번 더 포격하고 장전 주기 유지');
      st = start(pending); B.holdFire(true); B.holdFire(false); advance();
      check(st.balls.length === 12, '포격 정지로 대기 중이던 추가 포격 취소');
      st = start(pending); st.enFlag.x = 1200; advance();
      check(st.balls.length === 12 && !st.myFlag.rapid[0], '범위를 벗어난 상대에게 추가 포격하지 않음');
      st = start(); B.pause(true); B.noRender = false; B.update(0);
      check(document.querySelector('.battlepanel').textContent.includes('속사포 ×2'), '기함 속사포 표시');
      return result;
    });
    console.log(checks.join('\n'));
    const button = page.locator('.sailbar .divebomb'), choices = page.locator('.win .choice');
    assert.match(await button.textContent(), /잠수 폭탄 1\/1/);
    await page.keyboard.press('d');
    assert.equal(await choices.count(), 2);
    assert.match(await page.locator('.win .content').textContent(), /25%/);
    await page.keyboard.press('Escape');
    assert.equal(await choices.count(), 0);
    await button.click();
    await choices.nth(1).click();
    assert.match(await button.textContent(), /예약 취소/);
    await page.keyboard.press('d');
    assert.match(await button.textContent(), /1\/1/);
    console.log('단축키와 단추로 선택, 닫기와 예약 취소');
    await page.keyboard.press('d');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    const after = await page.evaluate(() => {
      const B = G.Scenes.battle, save = () => JSON.parse(G.State.serialize()).battle;
      function resume() { G.Game.go('battle', { battle: save() }); return B.runtime(); }
      let st = resume();
      const ship = st.ships[3], before = ship.hp, crew = ship.crew;
      B.update(.05);
      if (st.diveTarget !== ship || ship.hp !== before || st.diveUsed) throw Error('일시정지 중 예약 복원 실패');
      B.pause(false); B.update(.01);
      if (!st.diveUsed || st.diveTarget || before - ship.hp !== Math.round(ship.maxHp * .25) || ship.crew !== crew ||
        st.enFlag.hp !== st.enFlag.maxHp || !st.fx.some(f => f.kind === 'waterBurst')) throw Error('고른 적선의 내구와 물보라 확인 실패');
      const hp = ship.hp;
      st = resume(); B.update(.01);
      return st.diveUsed && st.ships[3].hp === hp && G.R.hasItem('divebomb');
    });
    assert.ok(after);
    assert.equal(await button.isDisabled(), true);
    await page.keyboard.press('d');
    assert.equal(await choices.count(), 0);
    assert.match(await button.textContent(), /0\/1/);
    console.log('일시정지·예약 복원, 내구 감소와 물보라, 중복 보유·사용 후 복원에도 한 번만 적용');
    await page.evaluate(() => G.Game.go('battle', { npc: { kind: 'monster', monster: 'ghost-ship' } }));
    assert.equal(await button.isDisabled(), true);
    await page.evaluate(() => {
      G.Game.go('battle', { npc: { kind: 'navy', n: 2, ships: ['galleon', 'galleon'] } });
      const st = G.Scenes.battle.runtime();
      st.ships[3].hp = 1;
      G.Scenes.battle.update(0);
    });
    assert.equal(await button.isEnabled(), true);
    await button.click(); await choices.nth(1).click();
    assert.ok(await page.evaluate(() => {
      const B = G.Scenes.battle; B.update(.01);
      return B.runtime().ships[3].sunk && !B.runtime().over;
    }));
    console.log('괴물 전투 사용 제한, 새 해전에서 재사용 및 침몰 처리');
    await page.setViewportSize({ width: 640, height: 360 });
    assert.ok(await page.evaluate(() => {
      G.Game.fit(); G.Scenes.battle.update(0);
      return [...document.querySelectorAll('.sailbar > *')].every(el => {
        const r = el.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.width > 0;
      });
    }));
    console.log('640×360 명령판이 화면 안에 표시됨');
    await page.evaluate(async () => {
      await G.I18N.set('en', false);
      G.Game.go('battle', { npc: { kind: 'navy', n: 2, ships: ['galleon', 'galleon'] } });
      const B = G.Scenes.battle;
      B.runtime().enFlag.hp = 1; B.holdFire(true); B.update(0);
    });
    assert.match(await button.textContent(), /Diving Bomb 1\/1/);
    await button.click();
    assert.match(await page.locator('.win .content').textContent(), /25%/);
    await choices.first().click();
    assert.ok(await page.evaluate(() => {
      const B = G.Scenes.battle;
      B.update(.01);
      const st = B.runtime();
      return st.holdFire && st.over && st.flagWin && st.enFlag.sunk && st.diveUsed;
    }));
    console.log('영어 선택 창, 포격 정지 중 적 기함 침몰과 승리 판정');
    assert.deepEqual(errors, []);
    console.log('페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
