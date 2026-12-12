/* 유령선의 잠수 전후와 외해에서 실제 명령 단추를 눌러 배의 진행 방향을 잰다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files', '--disable-quic',
    '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 120000 });
    const result = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const B = G.Scenes.battle;
      B.noRender = true;
      function start(types) {
        const s = G.Game.state = G.State.newGame({ name: '함대 명령 시험', nation: 'PT', job: 'explorer', age: 25,
          birth: {m:1,d:1}, st: {str:60,mar:60,int:60,cha:60}, sk:{}, lg:[], diff:'normal', ships:types });
        s.loc = {mode:'sea',lon:-30,lat:30,heading:0}; s.settings.res = .35; s.settings.battleSpeed = 1;
        s.flags.prologue = true; s.fleet.crew = 150;
        G.Game.go('battle', { npc: { kind:'monster', monster:'ghost-ship' } });
        const st = B.runtime(), foe = st.ships.find(b => b.monster), own = st.ships.filter(b => b.side === 'me');
        Object.assign(foe,{ x:1000, y:0, monsterPhase:'surface', phaseTime:0, attackCd:1000 });
        own.forEach((b,i) => Object.assign(b, {x:0, y:(own.length-1-i)*180, heading:0, vel:[60,0]}));
        return {st,foe,ship:own.at(-1)};
      }
      const tick = () => B.update(1/30);
      const order = id => document.querySelector('.ord-btn[data-order="'+id+'"]').click();
      function reversal(ship, sign) {
        for (let i=1; i<=360; i++) { tick(); if (ship.vel[0]*sign > 1) return +((i/30).toFixed(2)); }
        return null;
      }
      function trial(solo, hidden) {
        const {st,foe,ship} = start(solo ? ['galleon'] : ['caravel','carrack','galleon']);
        if (hidden) {
          foe.monsterPhase = 'dive'; foe.phaseTime = G.BALANCE.seaMonsters.diveSeconds - .01;
          tick(); // 잠수 진입을 실제 괴물 처리에 맡긴다.
        }
        order('retreat');
        const retreatOnClick = !!ship.moveTo;
        const retreat = reversal(ship,-1);
        for (let i=0;i<15;i++) tick();
        const x = ship.x;
        order('focus');
        const focusOnClick = !!(ship.moveTo || ship.target);
        const seen = ship.moveTo?.slice();
        const focus = reversal(ship,1);
        const hiddenAtReturn = foe.monsterPhase === 'submerged', shots = st.balls.some(ball => ball.from === ship);
        if (hidden) {
          foe.monsterPhase = 'emerge'; foe.phaseTime = G.BALANCE.seaMonsters.ghost.emergeSeconds-.01;
          tick(); tick();
        }
        return {solo,hidden,retreatOnClick,retreat,focusOnClick,focus,hiddenAtReturn,shots,
          regained:ship.target === foe, seen:!!seen, drift:Math.round(x-ship.x)};
      }
      const rows = [trial(false,false),trial(false,true),trial(true,true)];
      const {st,ship,foe} = start(['caravel','galleon']);
      Object.assign(ship,{x:0,y:0,heading:Math.PI/2-.12,vel:[0,0],reload:[0,0,0]});
      Object.assign(foe,{x:G.R.navalGunRange(G.CANNON[ship.guns.type])*.4,y:0});
      order('focus'); tick();
      const broadside = ship.heading > Math.PI/2-.12;
      const fired = st.balls.some(ball => ball.from === ship);
      document.querySelectorAll('.sailbar button').forEach(b=>{if(b.textContent.trim()==='퇴각') b.click();});
      tick(); order('focus'); tick();
      const flagCleared = !st.myFlag.escapeRoute && !st.myFlag.moveTo;
      const group = start(['caravel','carrack','galleon']);
      order('retreat');
      const pressed = id => document.querySelector('.ord-btn[data-order="'+id+'"]').getAttribute('aria-pressed') === 'true';
      const retreatSelected = pressed('retreat');
      document.querySelector('.ord-row[data-no="3"]').click();
      Object.assign(group.ship,{x:-group.st.arena+.1,heading:Math.PI,vel:[-60,0]});
      order('focus');
      for (let i=0;i<45;i++) tick();
      const selected = group.ship.alive && group.ship.order === 'focus' && pressed('focus') && !pressed('retreat') &&
        group.st.ships.find(b=>b.side==='me' && b.no===2).order === 'retreat';
      const old = B.snapshot();
      const savedFoe = old.ships.find(b=>b.monster);
      savedFoe.monsterPhase = 'submerged'; savedFoe.phaseTime = 0; delete savedFoe.lastSeen;
      G.Game.go('battle',{battle:old});
      const restored = B.runtime().ships.find(b=>b.side==='me' && b.no===3);
      order('focus');
      const oldSaveWaits = !restored.target && restored.moveTo[0] === restored.x && restored.moveTo[1] === restored.y;
      return {rows,broadside,fired,flagCleared,retreatSelected,selected,oldSaveWaits};
    });
    console.log(JSON.stringify(result));
    for (const r of result.rows) {
      assert(r.retreatOnClick && r.focusOnClick && r.retreat > 0 && r.retreat <= 1 && r.focus > 0 && r.focus <= 1);
      assert(r.regained);
      if (r.hidden) assert(r.hiddenAtReturn && !r.shots && r.seen);
    }
    assert(result.broadside && result.fired && result.flagCleared && result.retreatSelected && result.selected && result.oldSaveWaits);
    assert.deepEqual(errors, []);
    console.log('함대·기함 후퇴와 재공격, 잠수 중 접근·공격 금지, 부상 후 표적 획득, 현측 정렬·발사 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
