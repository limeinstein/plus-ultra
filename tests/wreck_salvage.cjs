/* 파일판에서 항구 → 낚시 → 선체 수습 → 조선소를 잇고, 일지 복원과 장착 제한을 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox','--allow-file-access-from-files','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}});
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang','ko');
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' && !document.querySelector('.mg-fishing') ? 0 : frame(cb);
    });
    const local = file => pathToFileURL(path.resolve(__dirname,'..',file)).href;
    await page.goto(local('index.html'), {waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(() => G.Game.sceneName === 'title' && !G.Scenes.title.bootPending);
    const check = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({name:'인양 시험',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:65,int:65,mar:65,cha:65},sk:{},lg:[],diff:'normal'});
      s.fleet.fatigue = 48; s.settings.res = 0.35; s.flags.prologue = true; s.date.y = 1699; s.player.gold = 60000;
      const all = Object.values(G.SHIPWRECKS), heads = all.map(w => G.FIGUREHEAD[w.figure]);
      return [all.length,new Set(heads.map(f=>f.id)).size,all.every(w=>G.DISC[w.id].wreck && !G.Geo.isLand(w.lon,w.lat) && G.SHIP[w.type]),
        heads.every(f=>G.ITEM[f.id] && G.CABIN[f.cabin] && !f.bindOnMount),all.every(w=>!G.Shipwrecks.ready(w.id))];
    });
    assert.deepEqual(check,[26,26,true,true,true]);
    const cycle = await page.evaluate(() => {
      const s = G.Game.state, w = G.SHIPWRECKS.wreck_argo, W = G.Shipwrecks;
      s.date.y = 1600; s.date.m = 6;
      const first = W.refresh(w.lon, w.lat).length;
      s.disc.santamaria = { wreckRumor: true };
      W.refresh(w.lon, w.lat);
      s.date.y = 1605; s.date.m = 5;
      const early = W.refresh(w.lon, w.lat).length;
      s.date.m = 6;
      const due = W.refresh(w.lon, w.lat).map(x => x.id);
      const repeat = W.refresh(w.lon, w.lat).length;
      s.date.y = 1610;
      const next = W.refresh(w.lon, w.lat).length;
      const restored = G.State.deserialize(G.State.serialize()).wreckCycle.got;
      delete s.disc.santamaria; delete s.wreckCycle; s.date.y = 1699;
      return [first, early, due, repeat, next, new Set(restored).size];
    });
    assert.deepEqual(cycle, [0, 0, ['wreck_argo'], 0, 1, 2]);
    const menu = await page.evaluate(() => {
      const s=G.Game.state, w=G.SHIPWRECKS.wreck_argo;
      s.loc={mode:'sea',lon:w.lon,lat:w.lat};
      s.hints[w.id]={src:'book:1'};
      // 소문 규칙(2026-12-13): 실제 인물의 배 말고는 첫 소문 뒤 5년마다 하나씩 열린다 — 시험에서는 모두 열어 둔다
      s.wreckCycle={start:s.date.y*12,got:Object.values(G.SHIPWRECKS).filter(x=>x.kind!=='hist').map(x=>x.id)};
      return G.Shipwrecks.atSite(w.id);
    });
    assert.equal(menu,false);
    await page.evaluate(()=>{G.Shipwrecks.harbor(G.CITY_DATA[0],{name:'항구 관리인'});});
    await page.locator('.choice').filter({hasText:'아르고호'}).click();
    await page.waitForSelector('.dlg');
    for(let i=0;i<28 && await page.locator('.dlg').count();i++){
      await page.locator('.dlg').last().click(); await page.waitForTimeout(150);
    }
    await page.waitForFunction(()=>G.Shipwrecks.ready('wreck_argo'));
    assert.equal(await page.evaluate(()=>G.Disc.find(G.DISC.wreck_argo,'sea')),false);
    const gates = await page.evaluate(() => {
      const s=G.Game.state, W=G.Shipwrecks;
      s.disc.wreck_mayflower={wreckRumor:true}; s.mayflower={met:1};
      const gossip=W.ready('wreck_mayflower'); s.mayflower.south=1;
      const captain=W.ready('wreck_mayflower'); s.date.y=1620; const early=W.ready('wreck_mayflower'); s.date.y=1699;
      const w=G.SHIPWRECKS.wreck_argo;
      return [gossip,captain,early,!!G.Fishing.pick(w.lon,w.lat,0.3,w).wreck,!!G.Fishing.pick(w.lon,w.lat,1,w).wreck];
    });
    assert.deepEqual(gates,[false,true,false,false,true]);
    const encounters = await page.evaluate(async () => {
      const W=G.Shipwrecks, s=G.Game.state, id='wreck_royalfortune';
      const africa=G.CITY_DATA.find(c=>c.region===3), home=G.CITY_DATA[0];
      const {choose,say,confirm}=G.UI, report=[], speakers=[];
      try {
        G.UI.choose=async()=>id; G.UI.say=async(_,speaker)=>speakers.push(speaker.name);
        G.UI.confirm=async()=>true; s.wreckCycle.got=s.wreckCycle.got.filter(x=>x!==id);
        await W.harbor(africa,{name:'항구 관리인'}); report.push(!W.ready(id));   // 5년 주기로 아직 열리지 않은 소문
        s.wreckCycle.got.push(id); await W.harbor(home,{name:'항구 관리인'}); report.push(!W.ready(id));
        G.UI.confirm=async()=>false; await W.harbor(africa,{name:'항구 관리인'}); report.push(!W.ready(id));
        G.UI.confirm=async()=>true; await W.harbor(africa,{name:'항구 관리인'});
        report.push(W.ready(id) && speakers.at(-1).includes('로버츠'));
      } finally { Object.assign(G.UI,{choose,say,confirm}); }
      return report;
    });
    assert.deepEqual(encounters,[true,true,true,true]);
    await page.evaluate(()=>{ window.wreckFishing=G.Fishing.open(); });
    await page.locator('.choice').filter({hasText:'아르고호 인양'}).click();
    await page.waitForSelector('.mg-fishing');
    // 실제 던지기·챔·줄감기 입력을 쓰고, 긴 줄감기 시간만 마지막 구간으로 앞당긴다.
    await page.evaluate(()=>{G.Fishing._st.pow=1;document.querySelector('.mg-fishing + .foot button').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));});
    await page.waitForFunction(()=>G.Fishing._st.ph==='wait');
    await page.evaluate(()=>{const t=G.Fishing._st;t.t=t.wait;});
    await page.waitForFunction(()=>G.Fishing._st.ph==='bite');
    await page.keyboard.down('Space');
    await page.evaluate(()=>{const t=G.Fishing._st;if(!t.hook.wreck||t.ph!=='reel')throw Error('인양 줄');t.prog=1;t.tension=0.5;});
    await page.keyboard.up('Space');
    // 발견 카드와 동료의 대사를 닫고 실제 인양 확인 단추를 누른다.
    const take=page.getByRole('button',{name:'수습한다',exact:true});
    for(let i=0;i<160 && !await take.count();i++) {
      await page.keyboard.press('Enter'); await page.waitForTimeout(160);
    }
    await take.click({timeout:5000}); await page.evaluate(()=>window.wreckFishing);
    const result=await page.evaluate(()=>{
      const s=G.Game.state, sh=s.fleet.ships.at(-1), w=G.SHIPWRECKS.wreck_argo;
      return [G.Disc.foundByMe(w.id),sh.wreckId,sh.hp,sh.maxHp===G.SHIP.galley.hp,sh.fig===w.figure,s.fleet.fatigue===63,!G.Shipwrecks.near().some(x=>x===w)];
    });
    assert.deepEqual(result,[true,'wreck_argo',3,true,true,true,true]);
    console.log('통과 · 26척의 해상 위치·선수상, 항구 소문·인물·연도 조건, 실제 낚시 인양');
    await page.evaluate(()=>G.Game.go('city',{cityId:0,load:true}));
    await page.waitForFunction(()=>G.Scenes.city.city()?.id===0 && !G.Loader.shown() && !G.UI.busy());

    // 조선소의 원래 개조 메뉴를 따라간다. 경계 조건에서는 같은 선택·확인 함수에 응답을 공급한다.
    const yard = await page.evaluate(async () => {
      const s=G.Game.state, c=G.CITY_DATA[0], y=G.Scenes.city.B.shipyard, flag=s.fleet.ships[0], ship=s.fleet.ships.at(-1);
      const fig=ship.fig, normal=G.FIGUREHEAD.falcon, report=[];
      const chooseRepair=G.UI.choose, shipwright=G.Scenes.city.say;
      try {
        const cost=y.repairCost(ship,c), gold=s.player.gold;
        G.UI.choose=async()=>-1; G.Scenes.city.say=async()=>{};
        await y.repair(c);
        report.push(ship.name==='아르고' && ship.hp===ship.maxHp && s.player.gold===gold-cost && ship.fig===fig);
      } finally { G.UI.choose=chooseRepair; G.Scenes.city.say=shipwright; }
      async function refit(vessel, choice, confirm=true) {
        const choose=G.UI.choose, ask=G.UI.confirm, say=G.Scenes.city.say;
        const answers=[s.fleet.ships.indexOf(vessel),'fig',choice,null];
        G.UI.choose=async(title,list)=>{ const v=answers.shift(); if(typeof v==='function')return v(list);return v; };
        G.UI.confirm=async()=>confirm; G.Scenes.city.say=async()=>{};
        try {await y.refit(c);} finally {G.UI.choose=choose;G.UI.confirm=ask;G.Scenes.city.say=say;}
      }
      const mine=name=>list=>{const o=list.find(x=>String(x.value).startsWith('my')&&x.label.includes(name));if(!o)throw Error(name);return o.value;};
      await refit(ship,'_off'); report.push(!ship.fig && s.player.items.some(x=>x.id===fig));
      s.mates=[{id:G.MATES[0].id,role:'nav',loyal:90,sk:{nav:1}}];
      const before=G.Cabins.power('helm');
      await refit(flag,mine(G.FIGUREHEAD[fig].name)); report.push(flag.fig===fig && before>0 && Math.abs(G.Cabins.power('helm')/before-1.25)<0.00001);
      await refit(flag,'falcon'); await refit(flag,'_off'); report.push(s.player.items.some(x=>x.id===normal.itemId));
      await refit(ship,mine(normal.name)); report.push(ship.fig==='falcon' && G.Cabins.power('helm')===before);
      G.R.addItem('demon'); const gold=s.player.gold; await refit(flag,mine('마왕상'),false);
      report.push(!flag.fig && gold===s.player.gold && s.player.items.some(x=>x.id==='demon'));
      await refit(flag,mine('마왕상')); report.push(G.FigFx.bound(flag) && !G.FigFx.salvage(flag));
      await refit(flag,'_off'); report.push(flag.fig==='demon');
      G.R.addItem('demon'); await refit(ship,mine('마왕상')); await refit(ship,'_off'); report.push(!ship.fig && s.player.items.some(x=>x.id==='demon'));
      const items=s.player.items; s.player.items=Array.from({length:G.R.ITEM_MAX},()=>({id:'sword'}));
      ship.fig=fig; await refit(ship,'_off'); report.push(!ship.fig && G.R.storage().some(it=>it.id===fig));
      const stack={id:normal.itemId,qty:2};s.player.items=[stack];
      await refit(ship,mine(normal.name));report.push(stack.qty===1 && ship.fig===normal.id);
      s.player.items=items;
      const w=G.SHIPWRECKS.wreck_uluburun; s.loc={mode:'sea',lon:w.lon,lat:w.lat};
      s.disc[w.id]={me:true,found:true,wreckRumor:true};
      const original=s.fleet.ships.slice(), fatigue=s.fleet.fatigue, ask=G.UI.confirm,say=G.UI.say;
      try {
        while(s.fleet.ships.length<G.MAX_SHIPS)s.fleet.ships.push(G.R.newShip('barca','임시'));
        G.UI.say=async()=>{}; report.push(!await G.Shipwrecks.finish(w.id) && !s.disc[w.id].wreckRaised);
        s.fleet.ships=original;G.UI.confirm=async()=>false;
        report.push(!await G.Shipwrecks.finish(w.id) && s.fleet.fatigue===fatigue);
        G.UI.confirm=async()=>true;report.push(await G.Shipwrecks.finish(w.id));report.push(!await G.Shipwrecks.finish(w.id));
        const saved=JSON.parse(JSON.stringify(s));G.Game.state=saved;report.push(!G.Shipwrecks.near().length && G.FigFx.bound(saved.fleet.ships[0]));
      }finally{G.UI.confirm=ask;G.UI.say=say;}
      return report;
    });
    assert(yard.length>=12 && yard.every(Boolean),JSON.stringify(yard));
    console.log('통과 · 선수상 분리·재장착·귀속과 난파선 예외, 만선·거절·옛 발견·저장 복원');
    await page.goto(local('catalog.html'),{waitUntil:'domcontentloaded',timeout:120000});
    assert.equal(await page.evaluate(()=>G.DISCOVERIES.filter(d=>d.wreck).length),26);
    assert.deepEqual(errors,[]); console.log('통과 · 게임·도감 페이지 예외 및 콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
