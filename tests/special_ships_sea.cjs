/* 특별선의 속력·8방향 대체 그림·해전·침몰을 확인한다. */
'use strict';
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch({ headless:true, executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:process.env.SHIP3D_GPU==='1'?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--allow-file-access-from-files']:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'] });
  const errors = [];
  try {
    const p = await b.newPage({ viewport:{ width:1440, height:900 }, hasTouch:true });
    p.on('pageerror', e => { errors.push(e.stack); console.error(e.stack); });
    p.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({body:'',contentType:'text/css'}));
    await p.addInitScript(() => {
      localStorage.setItem('pu.lang','ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await p.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, {waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(() => window.G?.Game?.sceneName==='title' && !G.Scenes.title.bootPending && !G.Loader?.shown?.(), null, {timeout:100000});
    p.setDefaultTimeout(7000);
    async function shot(key) {
      if (!process.env.YARD_SHOTS) return;
      await p.mouse.move(10,10);
      await p.waitForFunction(() => !document.querySelector('.toast'), null, {timeout:15000});
      await p.waitForTimeout(250);
      await p.waitForFunction(() => !G.Img.busy(), null, {timeout:30000});
      const missing = await p.evaluate(async () => {
        await Promise.all([...document.querySelectorAll('.win img')].map(i => i.decode()));
        return G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k));
      });
      assert.equal(missing.length,0, missing.slice(0,5).join(','));
      fs.mkdirSync(process.env.YARD_SHOTS,{recursive:true});
      await p.screenshot({path:path.join(process.env.YARD_SHOTS,key+'.png')});
    }
    await p.setViewportSize({width:960,height:540});
    const report=await p.evaluate(async()=>{
      await G.Game.ensureGeo();
      const R=G.R, ids=Object.keys(G.BALANCE.yard.special);
      const s=G.Game.state=G.State.newGame({name:'특별선 검증',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},
        st:{str:60,int:62,mar:58,cha:64},sk:{nav:2,survey:2,ops:1},lg:G.LANGS.map(()=>3),diff:'normal'});
      Object.assign(s.settings,{res:.35,autosave:false,music:0,sound:0,battleSpeed:1});
      s.flags.prologue=true; s.date={y:1640,m:1,d:1}; s.loc={mode:'sea',lon:-30,lat:30,heading:0};
      s.tech={};s.yardResearch={done:{0:['schooner'],24:['clipper'],38:['firstrate']}};
      for(const k of [0,24,38]) s.tech[k]=G.Ships.techSteps(G.CITY_DATA[k]).at(-1);
      const newShip=id=>R.newShip(id,G.SHIP[id].name,'oak');
      const results=[];
      for(const [regular,special] of [['sloop','schooner'],['eastindiaman','clipper'],['shipline','firstrate']]){
        for(const type of [regular,special]){
          // 한 척, 같은 선종 세 척, 다른 배를 섞은 세 척의 속력을 비교한다.
          for(const types of [[type],[type,type,type],[type,regular,'caravel']]){
            const f=s.fleet;f.ships=types.map(newShip);f.crew=R.crewMin();
            f.cargo={};f.food=0;f.water=0;f.mat=0;
            const cap=R.fleetCap();
            for(const load of [0,cap]){
              if(load) f.cargo={timber:{q:load,cost:1,from:0}};
              for(const off of [0,G.Ships.OPEN+1]) for(const dir of [0,Math.PI]){
                const wind={dir,spd:.8}, env={off,mon:false};
                const ship=R.shipSpeed(f.ships[0],0,wind,env),fleet=R.fleetSpeed(0,wind,env);
                if(!Number.isFinite(ship) || !Number.isFinite(fleet) || fleet<=0) throw Error(type+' 속력');
                results.push({types,load,cap,crew:f.crew,off,dir,ship,fleet});
              }
            }
          }
        }
      }
      await G.ShipSprite.preload(ids,0,false);
      const canvas=document.createElement('canvas');canvas.width=320;canvas.height=320;
      const ctx=canvas.getContext('2d');
      for(const id of ids){
        if(G.ShipSprite.status(id)!=='ok') throw Error(id+' 8방향 그림 누락');
        for(let d=0;d<8;d++){
          ctx.clearRect(0,0,320,320);
          if(!G.ShipSprite.draw(ctx,160,190,Math.PI*d/4,124,{type:id,furl:0},1) ||
             !ctx.getImageData(0,0,320,320).data.some(v=>v)) throw Error(id+' 대체 그림 '+d);
        }
      }
      s.fleet.ships=ids.map(newShip);
      for (const sh of s.fleet.ships) G.YardResearch.launch(G.CITY_DATA[G.BALANCE.yard.special[sh.type].ports[0]],sh);
      s.fleet.crew=365; s.fleet.cargo={}; s.fleet.water=100; s.fleet.food=100;
      for (const sh of s.fleet.ships) {
        sh.sailDesign='stripes'; sh.sailColor='#993322'; sh.fig='angel'; sh.sailShape='gaff';
      }
      s.fleet.ships[2].ports=100; s.fleet.ships[2].guns={type:'saker',n:100};
      G.Game.go('battle',{npc:{kind:'navy',n:2,ships:['galleon','shipline'],names:['사자','기사']}});
      const B=G.Scenes.battle,st=B.runtime();
      if(st.ships.filter(x=>x.side==='me').map(x=>x.type).join()!==ids.join()) throw Error('해전 편성');
      B.pause(true);
      const draw=G.Ship3D.draw;
      window.drawn={};
      G.Ship3D.draw=function(...args){
        const ok=draw.apply(this,args);
        const spec=args[5];
        if(ok && ids.includes(spec.type)) drawn[spec.type]={shape:spec.sailShape,design:spec.sailDesign};
        return ok;
      };
      return results;
    });
    await p.waitForFunction(()=>{ G.Scenes.battle.update(0);return Object.keys(drawn).length===3; },null,{polling:100,timeout:30000});
    const battle=await p.evaluate(()=>({drawn,failures:G.Ship3D.stats().failures}));
    assert.deepEqual(battle.failures,{});
    for(const item of Object.values(battle.drawn)) assert.deepEqual(item,{shape:'gaff',design:'stripes'});
    console.log('해전',battle.drawn,'속력 비교',report.length);
    if(process.env.YARD_SHOTS) fs.writeFileSync(path.join(process.env.YARD_SHOTS,'balance.json'),JSON.stringify({report,battle},null,2));
    await shot('battle');
    await p.evaluate(()=>{
      const B=G.Scenes.battle,st=B.runtime();
      B.pause(false); B.noRender=true;
      for (let i=0;i<30;i++) B.update(1/30);
      if(st.over || st.ships.some(x=>!Number.isFinite(x.x+x.y+x.heading))) throw Error('해전 진행');
      // 두 종선을 잃고 승리한 해전의 실제 정산을 거친다.
      for(const ship of st.ships) if(ship.side==='en' || !ship.flag) Object.assign(ship,{alive:false,sunk:true,hp:0});
      B.update(.1);
    });
    await p.waitForFunction(()=>G.Game.state.fleet.ships.length===1,null,{timeout:10000});
    assert.deepEqual(await p.evaluate(()=>{
      const Y=G.Scenes.city.B.shipyard, Q=G.YardResearch, s=G.Game.state;
      const lost=['clipper','firstrate'], locked=id=>!!Y.locked(G.CITY_DATA[G.BALANCE.yard.special[id].ports[0]],id);
      const result=[Q.owned('schooner'),lost.every(id=>!Q.owned(id) && !Q.specialOrder(id).extra && locked(id))];
      s.date=Q.specialOrder('clipper').due;
      return result.concat(lost.map(locked));
    }),[true,true,false,false]);
    assert.deepEqual(errors,[]);
    console.log('8방향 대체 그림 · 해전 진행 · 종선 두 척 침몰 후 추가 비용 해제와 건조 간격 유지 · 오류 0');
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
