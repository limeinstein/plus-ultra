/* 이강희의 교역·항해·상선 습격·탐험을 파일판의 실제 화면 갱신으로 잰다.
   node tests/ganghui_latency.cjs [--baseline] [--probe] [--extended]   OUT=기록할 파일 */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const out = path.resolve(process.env.OUT || 'tmp/ganghui-latency.json');
const baseline = process.argv.includes('--baseline');
const extended = process.argv.includes('--extended');
const errors = [], results = {errors};
function record(key, value) {
  results[key] = value;
  fs.mkdirSync(path.dirname(out), {recursive:true});
  fs.writeFileSync(out, JSON.stringify(results, null, 2));
  console.log(key, value.stats || value);
}
(async () => {
  const browser = await chromium.launch({channel:'chrome', args:['--allow-file-access-from-files',
    '--no-sandbox','--enable-gpu','--use-angle=d3d11','--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage({viewport:{width:1600, height:900}});
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => { console.error(e); errors.push(e.stack || e.message); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({contentType:'text/css',body:''}));
    await page.addInitScript(() => {
      let seed = 54733;
      Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    });
    await page.goto(pathToFileURL(path.resolve(process.env.GAME_HTML || path.join(__dirname,'../index.html'))).href, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());
    await require('../tools/qa_longrun/ganghui.cjs')(page, {nation:'PT',job:'explorer',seed:31415});
    record('setup', await page.evaluate(async probe => {
      const {Game, Scenes, U} = G, s = Game.state;
      s.flags.prologue = true; s.settings.res = 1; s.settings.autosave = false;
      G.Achieve.onWealth(); G.Achieve.onCrewComposition(); s.achvPend = [];
      const now = () => performance.now(), start = now();
      await Game.prepare(); Game.fit();
      Game.go('city',{cityId:s.player.home,load:true}); await Game.sceneShown();
      const gl = Game.renderer.gl, ext = gl.getExtension('WEBGL_debug_renderer_info');
      let scene, first, last, gaps, slow, shots, tasks, visibleParty;
      const observer = new PerformanceObserver(list => collect(list.getEntries()));
      function collect(entries) {
        for (const e of entries) if (scene && e.startTime >= first) tasks.push([Math.round(e.startTime-first),e.duration]);
      }
      observer.observe({type:'longtask'});
      function watch(o, key, label, frame) {
        const fn = o?.[key]; if (!fn) return;
        o[key] = function(...args) {
          if (!scene || (frame && label !== scene)) return fn.apply(this,args);
          const t = now();
          if (frame) { gaps.push(+(t-last).toFixed(1)); last=t; }
          try { return fn.apply(this,args); }
          finally {
            const d = now()-t;
            if (d > 15) slow.push([Math.round(t-first), Math.round(d), label,
              probe && !frame ? new Error().stack.split('\n').slice(2,6).map(a=>a.replace(/file:.*\//,'')) : undefined]);
            if (frame && scene === 'battle') shots = Math.max(shots, Scenes.battle.runtime()?.balls.length || 0);
            if (frame && scene === 'land' && visibleParty == null && Scenes.land.runtime()?.unitItems?.length)
              visibleParty = Math.round(now()-first);
          }
        };
      }
      for (const name of ['sea','battle','land']) watch(Scenes[name],'update',name,true);
      watch(Game,'go','go'); watch(Game,'newDay','day');
      if (probe) {
        for (const name of ['getImageData','drawImage','putImageData','measureText','fillText','clearRect'])
          watch(CanvasRenderingContext2D.prototype,name,name);
        for (const name of ['texImage2D','texSubImage2D','drawElements','bufferData','readPixels'])
          watch(WebGL2RenderingContext.prototype,name,name);
        for (const o of [G.Ship3D,G.Party,G.TerrainArt,G.ShipModels,Game.renderer,G.Img,G.Explore])
          for (const name of ['draw','get','makeRig','endFrame','markers','create']) watch(o,name,name);
      }
      window.startMeasure = name => {
        scene=name; first=last=now(); gaps=[]; slow=[]; tasks=[]; shots=0;
        U.rng.setState(2222); Math.random=U.makeRng(779);
      };
      const go=Game.go;
      Game.go=function(name,arg) {
        if (name==='battle') startMeasure(name);
        return go.call(this,name,arg);
      };
      window.finishMeasure = () => {
        collect(observer.takeRecords());
        const rt = Game.scene.runtime(), sorted = [...gaps].sort((a,b)=>a-b);
        const stats = {n:gaps.length, p95:sorted[Math.ceil(gaps.length*.95)-1], max:sorted.at(-1),
          over50:gaps.filter(v=>v>50).length, over100:gaps.filter(v=>v>100).length,
          excess50:Math.round(gaps.reduce((a,v)=>a+Math.max(0,v-50),0)), elapsed:Math.round(now()-first)};
        scene=null;
        return {stats,gaps,slow,tasks,shots,scene:Game.sceneName,coords:[s.loc.lon,s.loc.lat],day:s.day,
          notoriety:s.player.notoriety, sim:rt.simT, party:rt.unitItems?.length, visibleParty, busy:G.UI.busy(),
          modal:G.UI.modalRoot().innerText.slice(0,120),failures:G.Ship3D.stats().failures,gl:gl.getError(),lost:Game.renderer.lost};
      };
      return {name:s.player.name,version:Scenes.title.version,ships:s.fleet.ships.map(sh=>sh.type),
        res:s.settings.res,city:G.CITY_DATA[s.player.home].name,device:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
        ready:Math.round(now()-start)};
    }, process.argv.includes('--probe')));
    // 수량 변경부터 합계가 실제로 달라진 첫 화면까지 잰다. 두 번째 변경은 곧바로 결제한다.
    record('trade',await page.evaluate(async () => {
      const {Game,Scenes,R}=G, s=Game.state, c=G.CITY_DATA[s.player.home], T=Scenes.city.B.trade;
      const ids=R.cityGoods(c).filter(id=>R.supply(c,id)>=5).slice(0,2);
      const frame=()=>new Promise(r=>requestAnimationFrame(r)), now=()=>performance.now();
      const field=i=>document.querySelectorAll('input.bqr')[i];
      async function open(mode) {
        const t=now(), done=T.batch(c,mode,ids);
        while (!field(1) && now()-t<3000) await frame();
        if (!field(1)) throw Error('거래 창 '+G.UI.modalRoot().innerText);
        return {done,ms:Math.round(now()-t)};
      }
      function change(i,q) {
        const slider=field(i); slider.focus(); slider.value=q;
        for (const event of ['input','change']) slider.dispatchEvent(new Event(event,{bubbles:true}));
      }
      const total=()=>document.querySelector('table.batch tr:last-child td:last-child b').textContent;
      async function measure(i,q) {
        const old=total(), t=now();
        change(i,q);
        do { await frame(); } while (total()===old && now()-t<1500);
        if (total()===old) throw Error('합계가 바뀌지 않음');
        return Math.round(now()-t);
      }
      const gold=s.player.gold, buy=await open('buy'), pricing=ids.map(id=>T.buyP(c,id));
      const inputMs=[await measure(0,5),await measure(1,4),await measure(0,3)];
      change(1,2);
      document.querySelector('.foot .green').click();
      await buy.done;
      const paid=gold-s.player.gold, cargo=ids.map(id=>s.fleet.cargo[id]?.q);
      const sell=await open('sell'), sellMs=await measure(0,1);
      change(0,3);
      document.querySelector('.foot .green').click();
      await sell.done;
      return {ids,inputMs,sellMs,openMs:[buy.ms,sell.ms],pricing,paid,cargo,remaining:R.cargoQty(),
        received:s.player.gold-gold+paid};
    }));
    if (!baseline) {
      const t=results.trade;
      assert.deepEqual(t.cargo,[3,2]); assert.equal(t.paid,3*t.pricing[0]+2*t.pricing[1]);
      assert.equal(t.remaining,0); assert(t.received>0);
    }
    const origin=await page.evaluate(() => {
      const {Game,Scenes}=G, s=Game.state;
      startMeasure('sea'); Game.go('sea',{depart:s.player.home});
      if (s.rain) s.rain.asked=true;
      Scenes.sea.takeCourse(Math.PI);
      const rt=Scenes.sea.runtime();
      rt.speed=1; rt.tipScan=Infinity;
      G.Pace.mark(); return [s.loc.lon,s.loc.lat];
    });
    async function check(name) {
      const row=await page.evaluate(()=>finishMeasure()); record(name,row);
      assert.equal(row.scene,name); assert(!row.busy,row.modal); assert(row.stats.n>2);
      assert(!row.lost && row.gl===0); assert.deepEqual(row.failures,{}); assert.deepEqual(errors,[]);
      return row;
    }
    await page.waitForTimeout(5000);
    const sea=await check('sea'); assert.notDeepEqual(sea.coords,origin);
    await page.evaluate(() => {
      const sea=G.Scenes.sea, l=G.Game.state.loc;
      const n={kind:'merchant',id:'traderQA',nation:'에스파냐',label:'에스파냐 상선대',zone:'atlantic',n:3,ships:['fluyt','junk','carrack'],
        lon:l.lon-.3,lat:l.lat,heading:0,spd:.5,life:10,K:.4};
      sea.runtime().npcs.push(n);
      sea.chase(n);
    });
    for (const label of ['공격한다','싸운다']) {
      await page.locator('.askrow button').filter({hasText:label}).first().click({timeout:5000});
    }
    await page.waitForFunction(()=>G.Game.sceneName==='battle',null,{timeout:5000});
    await page.evaluate(()=>G.Scenes.battle.speed(3));
    await page.waitForTimeout(5000);
    const battle=await check('battle');
    assert(battle.notoriety>sea.notoriety && battle.sim>0);
    if (extended) {
      // 상선은 도망가므로 첫 5초를 잰 뒤에만 가까이 배치한다. 승패·피해·사격 시각은 지정하지 않는다.
      await page.evaluate(()=>{
        const rt=G.Scenes.battle.runtime(), lead=rt.myFlag;
        rt.ships.filter(b=>b.side==='en').forEach((b,i)=>{
          b.x=lead.x-170; b.y=lead.y+(i-1)*140;
        });
        lead.heading=Math.PI/2;
      });
      await page.waitForFunction(()=>{
        const rt=G.Scenes.battle.runtime();
        return rt.firstFireT!=null || rt.over || rt.simT>60 || G.UI.busy();
      },null,{timeout:45000});
      record('encounter',await page.evaluate(()=>{
        const rt=G.Scenes.battle.runtime();
        return {name:rt.npc.label,firstFire:rt.firstFireT,ships:rt.ships.length,sim:rt.simT,modal:G.UI.modalRoot().innerText.slice(0,100)};
      }));
      assert(results.encounter.firstFire>0);
    }
    // 교전은 첫 구간만 시험한다. 탐험은 같은 일지에서 숲이 있는 아마존으로 위치를 지정한다.
    await page.evaluate(async extended=>{
      const {Game,Scenes}=G;
      if (extended) {
        const city=Scenes.city, gate=city.B.gate, home=Game.state.player.home;
        Game.go('city',{cityId:home,load:true}); await Game.sceneShown();
        const outfit=gate.outfit, ask=city.mateAsk, go=Game.go;
        gate.outfit=async()=>({id:'walk',n:0}); city.mateAsk=async()=>true;
        Game.go=function(name,arg) {
          if (name==='land') startMeasure(name);
          return go.call(this,name,arg);
        };
        try { await gate.explore(G.CITY_DATA[home]); }
        finally { gate.outfit=outfit; city.mateAsk=ask; Game.go=go; }
      } else { startMeasure('land'); Game.go('land',{from:0}); }
      const rt=Scenes.land.runtime();
      Game.state.loc.lon=rt.cam.lon=-60; Game.state.loc.lat=rt.cam.lat=-9;
      Scenes.land.setSpeed(1); rt.dir=[1,0]; rt.paused=false; rt.dayAcc=-100;
      G.Pace.mark();
    },extended);
    await page.waitForTimeout(5000);
    const land=await check('land'); assert(land.party && land.coords[0]>-60);
    if (extended) {
      record('models',await page.evaluate(()=>{
        const model=G.ShipModels, p=G.Ship3D, create=model.create, ships=[];
        const ctx=document.createElement('canvas').getContext('2d');
        const ids=['galleon','fluyt','carrack','frigate','junk'];
        p.dispose();
        model.create=function(...args) { const ship=create.apply(this,args); ships.push(ship); return ship; };
        const disposed=new Map();
        try {
          for (const type of ids) {
            if (!p.draw(ctx,120,70,0,96,{type,flag:'#123456'},1,true)) throw Error(type);
          }
          const sets=ships.slice(0,4).map(o=>[o.M.hull,o.M.deck,o.M.inner,o.artCloth('sq'),o.artCloth('lat')]);
          const textures=new Set(sets.flat().map(m=>m.map));
          for (const t of textures) t.addEventListener('dispose',()=>disposed.set(t,(disposed.get(t)||0)+1));
          const separate=ships[4].M.hull.map!==ships[0].M.hull.map;
          const inspection=p.buildInspection('galleon');
          const independent=inspection.ship.M.hull.map!==ships[0].M.hull.map;
          inspection.dispose();
          const before=disposed.size;
          p.dispose();
          return {ids,materials:new Set(sets.flat()).size,textures:textures.size,separate,independent,before,
            disposals:[...disposed.values()]};
        } finally { model.create=create; p.dispose(); }
      }));
      const m=results.models;
      assert(m.separate && m.independent && m.before===0 && m.materials===20);
      if (!baseline) assert.equal(m.textures,5);
      assert.deepEqual(m.disposals,Array(m.textures).fill(1));
      assert.deepEqual(errors,[]);
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
