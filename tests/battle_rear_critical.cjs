/* 파일판 해전에서 방향만 바꿔 같은 포격·충파·접현의 실제 피해를 비교한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files',
    '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 120000 });
    const results = await page.evaluate(async () => {
      const s = G.Game.state = G.State.newGame({ name: '후방 공격 시험', nation: 'PT', job: 'explorer', age: 25,
        birth: { m: 1, d: 1 }, st: { str: 60, mar: 60, int: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35; s.settings.battleSpeed = 1;
      s.loc = { mode: 'sea', lon: -30, lat: 30, heading: 0 };
      s.fleet.ships = [G.R.newShip('galleon')]; s.fleet.crew = 100;
      await G.Game.ensureGeo();
      G.Game.go('battle', { npc: { kind: 'navy', n: 2, ships: ['galleon', 'galleon'] } });
      const B = G.Scenes.battle, initial = B.snapshot(), results = [];
      function check(ok, name) { if (!ok) throw Error(name); results.push(name); }
      function close(a, b) { return Math.abs(a - b) < 1e-8; }
      B.noRender = true;
      let st, me, foe;
      function setup(heading) {
        G.Game.go('battle', { battle: initial });
        st = B.runtime(); me = st.myFlag; foe = st.ships.find(b => b.side === 'en' && !b.flag);
        for (const b of st.ships) Object.assign(b, { x: 1500, y: 0, halt: true, vel: [0, 0], hp: 500, maxHp: 500,
          crew: 100, crew0: 100, reload: [999, 999, 999], ramCd: 999, guns: { type: 'saker', n: 4 } });
        me.x = -70; me.heading = Math.PI / 2; foe.x = 70; foe.heading = heading;
        st.paused = st.holdFire = false;
        G.U.rng = () => .25; Math.random = () => .25;
      }
      function shoot(gunner = me, mount = 0) {
        gunner.reload[mount] = 0; B.update(.001);
        if (!st.balls.length) throw Error('포탄 발사 실패');
      }
      function land() {
        st.balls.forEach(k => { k.t = k.dur; }); B.update(.001);
        return st.fx.filter(f => f.kind === 'dmg');
      }
      function volley(heading, miss = false) {
        setup(heading); if (miss) G.U.rng = () => .999;
        shoot(); const numbers = land();
        return { loss: 500 - foe.hp, critical: numbers.some(f => f.rearCritical), numbers: numbers.length };
      }
      const front = volley(Math.PI), flank = volley(Math.PI / 2), rear = volley(0);
      check(front.loss > 0 && close(front.loss, flank.loss) && !front.critical && !flank.critical, '정면과 측면은 일반 명중');
      check(close(rear.loss, front.loss * 1.5) && rear.critical && rear.numbers === 1, '후방 명중은 1.5배, 일제사격 숫자 합산');
      for (const sign of [-1, 1]) {
        const edge = Math.PI / 4 * sign;
        check(volley(edge).critical && !volley(edge + sign * .001).critical, '좌우 45도 경계 ' + sign);
      }
      check(volley(Math.PI * 2 - .01).critical, '방위각 한 바퀴 경계');
      const miss = volley(0, true);
      check(miss.loss === 0 && miss.numbers === 0, '후방에서 빗나간 탄은 피해와 치명타 표시 없음');
      setup(0); shoot(); foe.heading = Math.PI; shoot(); const pending = B.snapshot();
      G.Game.go('battle', { battle: pending }); st = B.runtime();
      const mixed = land();
      check(mixed.length === 2 && mixed.every(f => f.hits === 2) && mixed.filter(f => f.rearCritical).length === 1,
        '발사 뒤 선회와 일지 복원, 한 배에 맞은 일반탄과 치명탄을 따로 합산');
      const ctx = G.Game.canvases().overlay.getContext('2d'), fill = ctx.fillText, captions = [];
      ctx.fillText = function (text, ...args) { captions.push(text); return fill.call(this, text, ...args); };
      try { B.noRender = false; B.update(0); } finally { ctx.fillText = fill; B.noRender = true; }
      check(captions.some(s => s.includes('후방 치명타!')), '피해 숫자 위에 후방 치명타 표시');
      pending.balls.forEach(k => delete k.rearCritical);
      G.Game.go('battle', { battle: pending }); st = B.runtime();
      check(land().every(f => !f.rearCritical), '옛 일지의 포탄은 일반 명중');
      setup(0); me.heading = Math.PI; foe.heading = -Math.PI / 2; shoot(foe);
      check(land().every(f => !f.rearCritical) && me.hp < 500, '적군의 후방 포격은 일반 명중');
      function dragon(heading) {
        setup(heading); me.type = 'geobukseon'; me.t = G.SHIP[me.type]; me.tr = me.t.traits; me.heading = 0;
        shoot(me, 2); const numbers = land();
        return { loss: 500 - foe.hp, burn: foe.fireBurn.dps, critical: numbers.some(f => f.dragonFire && f.rearCritical) };
      }
      const bowFire = dragon(Math.PI), sternFire = dragon(0);
      check(sternFire.critical && !bowFire.critical && close(sternFire.loss, bowFire.loss * 1.5) && close(bowFire.burn, sternFire.burn),
        '거북선 선수 화염탄은 직접 명중 피해만 증가');
      function ram(heading) {
        setup(heading); me.x = foe.x - 45; me.heading = 0; me.tr = ['ram']; me.ramCd = 0;
        B.update(.001);
        return { loss: 500 - foe.hp, critical: st.fx.some(f => f.rearCritical) };
      }
      const bowRam = ram(Math.PI), sternRam = ram(0);
      check(bowRam.loss > 0 && close(bowRam.loss * 1.5, sternRam.loss) && !bowRam.critical && sternRam.critical, '후방 충파 피해와 표시');
      G.UI.say = async () => {};
      async function board(heading) {
        setup(heading); me.x = foe.x - 45; me.target = foe; me.crew = me.crew0 = 200;
        document.querySelector('.sailbar button.red').click();
        for (let i = 0; st.busy && i < 200; i++) await G.U.sleep(25);
        if (st.busy) throw Error('백병전이 끝나지 않았다');
        return st.fx.filter(f => f.kind === 'float' && f.col === '255,214,150').map(f => f.text);
      }
      const bowBoard = await board(Math.PI), sternBoard = await board(0);
      const loss = t => Number(t.split('−').pop());
      check(sternBoard.length > 1 && sternBoard[0].startsWith('후방 치명타!') && sternBoard.slice(1).every(t => !t.includes('치명타')) &&
        !bowBoard[0].includes('치명타') && Math.abs(loss(sternBoard[0]) - loss(bowBoard[0]) * 1.5) <= 1, '후방 접현의 첫 공격만 치명타');
      await G.I18N.set('en', false);
      setup(0); shoot(); land();
      check(G.T('후방 치명타!') === 'Rear critical hit!' && document.querySelector('.gunnery-readout').dataset.summaryText.includes('from behind'),
        '영어 설정에서 치명타 문구와 기함 포격 안내');
      return results;
    });
    assert.deepEqual(errors, []);
    console.log(results.join('\n') + '\n페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
