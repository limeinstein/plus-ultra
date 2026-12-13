/* 기함의 합주 배치와 실제 포격·이동·착탄, 해전 일지 복원을 함께 확인한다. */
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
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 120000 });
    const checks = await page.evaluate(async () => {
      const s = G.Game.state = G.State.newGame({ name: '해전 합주', nation: 'PT', job: 'explorer', age: 25,
        birth: { m: 1, d: 1 }, st: { str: 60, mar: 60, int: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35; s.settings.battleSpeed = 1;
      s.loc = { mode: 'sea', lon: -30, lat: 30, heading: 0 };
      s.fleet.ships = [G.R.newShip('galleon')]; s.fleet.crew = 90;
      const B = G.Scenes.battle, cb = G.Cabins, U = G.U;
      s.mates = G.MATES.filter(m => !m.noWander).slice(0, 6).map(m => ({ id: m.id, loyal: 90, sk: { music: 2 }, role: 'none' }));
      for (let i = 1; i <= 6; i++) cb.remodel(i, 'musicroom');
      cb.place(s.mates[0], 1); cb.place(s.mates[1], 2);
      await G.Game.ensureGeo();
      const checks = [];
      function ok(value, message) { if (!value) throw Error(message); checks.push(message); }
      function begin(saved) {
        G.Game.go('battle', saved ? { battle: saved } : { npc: { kind: 'navy', n: 1, ships: ['galleon'], gun: 'saker' } });
        B.noRender = true;
        return B.runtime();
      }
      let st = begin(), rolls = 0, sample = .05, piece = 'cannon';
      const pick = U.pick, chance = U.chance;
      U.rng = () => .5;
      U.chance = p => { if (p === .05) { rolls++; return sample < p; } return chance(p); };
      U.pick = options => options.includes('guard') ? piece : pick(options);
      function volley(side, ship) {
        const source = ship || (side === 'en' ? st.enFlag : st.myFlag);
        const target = side === 'en' ? st.myFlag : st.enFlag;
        for (const b of st.ships) Object.assign(b, { y: 0, heading: Math.PI / 2, halt: true,
          vel: [0, 0], reload: [999, 999, 999], ramCd: 999 });
        source.x = -70; target.x = 70;
        source.guns = { type: 'saker', n: 8 }; source.reload[0] = 0;
        st.hitstop = 0; st.balls = [];
        B.update(.001);
        if (st.balls.length !== 4) throw Error('한 현측의 포탄 4발을 기대했으나 ' + st.balls.length + '발');
        return st.balls[0].dmg;
      }
      volley('me');
      ok(!st.music && rolls === 0, '듀엣은 발동 판정 없음');
      cb.place(s.mates[2], 3);
      volley('en');
      ok(!st.music && rolls === 0, '적 포격은 발동 판정 없음');
      const base = volley('me');
      ok(!st.music && rolls === 1, '트리오의 일제사격 4발에 판정 1회, 5% 경계에서 실패');
      const pending = B.snapshot();
      sample = .04999;
      ok(volley('me') === base * 2 && rolls === 2 && st.music.effect === 'cannon', '다음 일제사격에서 브릴란테 발동, 첫 포탄부터 위력 2배');
      const deadline = st.music.until;
      st = begin(JSON.parse(G.State.serialize()).battle);
      ok(st.music.until === deadline && volley('me') === base * 2 && rolls === 2, '해전 저장 복원 뒤 효과는 유지되고 추가 판정 없음');
      st.simT = deadline;
      ok(volley('me') === base && rolls === 2, '종료 뒤 포격 위력 복귀, 같은 전투에서 재발동 없음');
      st = begin(pending); piece = 'speed'; volley('me');
      const activeSpeed = B.snapshot();
      function motion(save) {
        st = begin(save);
        st.balls = []; st.holdFire = true; st.hitstop = 0;
        const me = st.myFlag;
        Object.assign(me, { heading: 0, steer: 0, halt: false, vel: [0, 0], x: -400, y: 0 });
        B.update(.05);
        return [me.spd, st.enFlag.spd];
      }
      const speed = motion(activeSpeed);
      activeSpeed.simT = activeSpeed.music.until;
      const normal = motion(activeSpeed);
      ok(normal[0] > 0 && Math.abs(speed[0] / normal[0] - 1.5) < 1e-8 && speed[1] === normal[1], '프레스티시모는 아군의 실제 이동 속도만 1.5배');
      st = begin(); piece = 'guard'; volley('me');
      ok(st.music.effect === 'guard' && st.log.some(t => t.includes('전율하라! 비바체!')), '새 해전에서 비바체 발동과 구호 표시');
      B.pause(true);
      const before = st.simT; B.noRender = false; B.update(.25);
      ok(st.simT === before && document.querySelector('[data-k="me"]').textContent.includes('비바체 10초'), '일시정지에서 남은 시간과 화면 표시 유지');
      B.noRender = true; B.pause(false);
      function impact() {
        const t = st.myFlag, from = st.enFlag;
        t.fireBurn = { left: 4, clock: .9999, dps: 2, fx: 2 };
        st.balls = [{ from, target: t, hit: true, gun: 'saker', ammo: 'chain', dmg: 12, kill: 1,
          x: from.x, y: 0, tx: t.x, ty: 0, t: 1, dur: 1 }];
        st.hitstop = 0; B.update(.001);
      }
      const hp = st.myFlag.hp, crew = st.myFlag.crew;
      impact();
      ok(st.myFlag.hp === hp && st.myFlag.crew === crew && !st.myFlag.rigDrag, '무적 중 착탄·돛 피해·이미 붙은 불의 피해 차단');
      const shield = B.snapshot();
      st.simT = st.music.until;
      impact();
      ok(st.myFlag.hp < hp - 2 && st.myFlag.rigDrag > 0, '무적이 끝나면 연소와 착탄 피해 재개');

      st = begin(shield);
      const me = st.myFlag, foe = st.enFlag;
      Object.assign(me, { x: 0, y: 0, fireBurn: null });
      Object.assign(foe, { x: -40, y: 0, heading: 0, ramCd: 0, tr: ['ram'] });
      B.update(.001);
      ok(foe.ramCd > 0 && me.hp === hp && me.crew === crew, '적선 충파 때 내구와 선원 보호');
      st.dueled = true; st.hitstop = 0;
      me.crew = 3; foe.crew = foe.crew0 = 999;
      const say = G.UI.say;
      try {
        G.UI.say = async () => {};
        document.querySelector('.sailbar button.red').click();
        for (let wait = 0; st.busy && wait < 100; wait++) await U.sleep(60);
        ok(!st.busy && me.alive && me.crew === 3 && foe.crew < 999, '무적 중 백병전에서 피해를 주고 선원과 배를 보전');
      } finally { G.UI.say = say; }

      const npc = G.SeaMonsters.npc({ id: 'man-eating-shark', cycle: 1, lon: -30, lat: 30 });
      npc.eventMonster = { hp: 500 };
      G.Game.go('battle', { npc }); st = B.runtime();
      volley('me');
      ok(st.music?.effect === 'guard', '해상 괴물과 싸울 때도 발동');
      const monster = st.enFlag, flagship = st.myFlag;
      Object.assign(flagship, { x: 0, y: 0, halt: true, vel: [0, 0] });
      Object.assign(monster, { x: -30, y: 0, chargeStage: 'rush', chargeTime: 1, chargeHeading: 0, chargeHits: [] });
      st.balls = []; st.holdFire = true;
      B.update(.01);
      ok(monster.chargeHits.includes(st.ships.indexOf(flagship)) && flagship.hp === flagship.maxHp, '괴물 돌진의 실제 충돌에서도 내구 보호');

      s.fleet.ships.push(G.R.newShip('caravel'));
      st = begin();
      for (let i = 3; i < 6; i++) cb.place(s.mates[i], i + 1);
      const prev = rolls;
      volley('me', st.ships[1]);
      ok(st.music && rolls === prev + 1, '종선의 포격과 6인 그룹에도 같은 5%로 발동');
      volley('me');
      ok(rolls === prev + 1, '종선에서 발동하면 기함도 같은 전투에서 재발동하지 않음');
      return checks;
    });
    assert.deepEqual(errors, []);
    console.log(checks.join('\n') + '\n페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
