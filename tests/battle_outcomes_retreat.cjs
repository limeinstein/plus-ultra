/* 해전 300회 QA에서 찾은 결산·선원·충파·포격·퇴각 회귀 시험. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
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
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href, {waitUntil:'domcontentloaded', timeout:180000});
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title' && !G.Loader.shown(), null, {timeout:180000});
    await page.evaluate(async () => {
      await G.Game.ensureGeo(); G.Nav.init();
      const B = G.Scenes.battle;
      B.noRender = true;
      G.U.sleep = G.UI.say = async () => {};
      G.UI.fade = fn => fn();
      const alert = G.UI.alert;
      G.UI.alert = function (...args) {
        const done = alert.apply(this, args);
        queueMicrotask(() => [...document.querySelectorAll('.modal-back .foot .btn')].pop()?.click());
        return done;
      };
      window.startBattleQA = (types, seed, opt = {}) => {
        G.U.rng = G.U.makeRng(seed); Math.random = G.U.makeRng(seed ^ 12345);
        const s = G.State.newGame({name:'해전 시험', nation:'PT', job:'explorer', age:25, birth:{m:1,d:1},
          st:{str:60,mar:60,int:60,cha:60}, sk:{gun:2}, lg:[], diff:'normal', ships:types});
        s.loc = {mode:'sea', lon:opt.lon ?? -30, lat:opt.lat ?? 30, heading:0};
        s.flags.prologue = true; s.settings.res = 0.35;
        if (opt.crew != null) s.fleet.crew = opt.crew;
        G.Game.go('battle',{npc:{kind:'navy', n:1, ships:['carrack'], gun:'culverin', gunK:1, ...opt.npc}});
        return B.runtime();
      };
      window.clickRetreat = () => [...document.querySelectorAll('.sailbar button')].find(b=>b.textContent.trim()==='퇴각').click();
    });
    const report = {};
    report.crew = await page.evaluate(() => {
      return [1,2,3,100,101,360].map(n => {
        const st = startBattleQA(Array(3).fill('carrack'), 45, {crew:n});
        const crew = st.ships.filter(b=>b.side==='me').map(b=>b.crew);
        return {n,crew,journal:JSON.parse(G.State.serialize()).fleet.crew};
      });
    });
    for (const r of report.crew) {
      assert.equal(r.crew.reduce((a,b)=>a+b,0), r.n);
      assert.equal(r.journal,r.n);
      assert(r.crew[0] > 0 && r.crew.every(n=>Number.isInteger(n) && n>=0));
    }
    report.rams = await page.evaluate(() => [true,false].map(own => {
      const st = startBattleQA([own ? 'galley' : 'carrack'], 101, {npc:{ships:[own ? 'carrack' : 'galley']}});
      const [ram, target] = own ? [st.myFlag,st.enFlag] : [st.enFlag,st.myFlag];
      Object.assign(ram,{x:0,y:0,heading:0,hp:1,vel:[10,0],target});
      Object.assign(target,{x:48,y:0,heading:Math.PI,crew:1,halt:true});
      ram.reload = [10,10,10]; target.reload = [10,10,10];
      G.Scenes.battle.update(1/30);
      return {own,hp:ram.hp,sunk:ram.sunk,targetCrew:target.crew,seized:!!target.seized,
        captured:target.captured,alive:[ram.alive,target.alive]};
    }));
    for (const r of report.rams) {
      assert(r.hp===0 && r.sunk && r.targetCrew===0 && r.alive.every(v=>!v));
      assert(r.own ? r.captured : r.seized);
    }
    await page.waitForFunction(()=>G.Game.sceneName!=='battle' && !G.UI.busy(),null,{timeout:30000});
    report.salvos = [];
    for (const seed of [201,202,203]) {
      const salvo = await page.evaluate(seed => {
        const st=startBattleQA(['carrack'],seed);
        [st.myFlag,st.enFlag].forEach((b,i) => Object.assign(b,{x:i?70:-70,y:0,heading:Math.PI/2,
          hp:1,halt:true,vel:[0,0],reload:[0,0,0],guns:{type:'culverin',n:G.SHIP.carrack.ports}}));
        // 같은 걸음에서 두 현측 모두 명중하는 조건을 고정한다. 포탄은 해전이 직접 쏘고 처리한다.
        const chance=G.U.chance;
        try {
          G.U.chance=()=>true;
          G.Scenes.battle.update(1/30);
        } finally { G.U.chance=chance; }
        const fired=st.balls.length;
        for(let i=0;i<300 && !st.over;i++) G.Scenes.battle.update(1/30);
        return {seed,bothSank:!!(st.myFlag.sunk && st.enFlag.sunk),fired,log:st.log.slice()};
      },seed);
      assert(salvo.bothSank && salvo.fired>1,JSON.stringify(salvo));
      await page.waitForFunction(()=>G.Game.sceneName==='city' && !G.UI.busy(),null,{timeout:15000});
      Object.assign(salvo, await page.evaluate(async () => {
        const s=G.Game.state, saved=await G.State.saveAsync('journal5');
        const journal=await G.State.loadAsync('journal5');
        return {wins:s.stats.wins,day:s.day,fleet:s.fleet.ships.length,saved:saved.ok,
          home:journal.loc.city===s.player.home && journal.loc.mode==='city' && !journal.battle};
      }));
      assert(salvo.wins===1 && salvo.day===90 && salvo.fleet>0 && salvo.saved && salvo.home);
      report.salvos.push(salvo);
    }
    report.gun = await page.evaluate(() => {
      const B=G.Scenes.battle, st=startBattleQA(['carrack'],42), me=st.myFlag, enemy=st.enFlag;
      Object.assign(me,{x:st.arena-1,y:0,heading:0,vel:[100,0]});
      Object.assign(enemy,{x:me.x-100,y:0,halt:true});
      me.guns.n=enemy.guns.n=0;
      document.querySelector('[data-order="gun"]').click();
      for(let i=0;i<400 && !st.over;i++) B.update(1/30);
      return {alive:me.alive,retreat:!!st.retreat,inside:Math.hypot(me.x,me.y)<st.arena,tactic:me.tactic};
    });
    assert.deepEqual(report.gun,{alive:true,retreat:false,inside:true,tactic:'gun'});
    report.straits = [];
    for (const [name,lon,lat] of [['다르다넬스',26.4,40.2],['메시나',15.62,38.2],['외레순',12.7,55.9]]) {
      const strait=await page.evaluate(({lon,lat})=>{
        const B=G.Scenes.battle;
        let st=startBattleQA(['caravel','caravel','caravel'],395008,{lon,lat,crew:100});
        st.enFlag.halt=true; st.enFlag.guns.n=0; st.enFlag.crew=1;
        B.holdFire(true); B.pause(true); clickRetreat(); B.update(.1);
        const hint=()=>document.querySelector('.ord-hint').textContent;
        const waiting=hint(), paused=st.paused && !st.simT;
        G.Game.go('battle',{battle:B.snapshot()}); st=B.runtime();
        const resumedHint=hint();
        B.pause(false);
        const cleared=hint()!==waiting;
        for(let i=0;i<2400 && !st.over;i++) B.update(.1);
        return {waiting,paused,resumedHint,cleared,land:st.terrain.hasLand,fled:!!st.myFlag.fled,
          seconds:Math.round(st.simT),end:[st.myFlag.x,st.myFlag.y],route:st.myFlag.escapeRoute?.pts.length};
      },{lon,lat});
      report.straits.push({name,...strait});
      assert(strait.land && strait.paused && strait.fled && strait.route, JSON.stringify({name,...strait}));
      assert(strait.cleared && strait.waiting.includes('재개하면 이동') && strait.waiting===strait.resumedHint);
      await page.waitForFunction(()=>G.Game.sceneName==='sea');
      assert.equal(await page.evaluate(()=>G.Game.state.fleet.crew),100);
    }
    assert.deepEqual(errors,[]);
    if (process.env.QA_RESULT) fs.writeFileSync(process.env.QA_RESULT,JSON.stringify({...report,errors},null,2)+'\n');
    console.log(JSON.stringify(report));
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
