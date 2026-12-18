/* 같은 바람과 조타로 기함 물보라·항적·물마루를 점검한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'artifacts/voyage-water-20261218', process.argv[2] || 'after');
const movie = process.env.WATER_MOVIE === '1';
fs.mkdirSync(out, { recursive:true });
(async () => {
  const browser = await chromium.launch({ executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--no-sandbox'] });
  const errors = [], report = [];
  try {
    const p = await browser.newPage({viewport:{width:1440,height:810}});
    p.setDefaultTimeout(120000);
    p.on('pageerror', e=>errors.push(e.stack));
    p.on('console', m=>{ if(m.type()==='error')errors.push(m.text()); });
    await p.addInitScript(()=>{
      requestAnimationFrame=()=>0;
      let seed=917;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    });
    await p.goto(pathToFileURL(path.join(root,'index.html')).href);
    await p.evaluate(()=>G.Game.ensureGeo());
    async function ready() {
      await p.waitForFunction(()=>!G.Img.busy(),null,{polling:80,timeout:60000});
      const missing=await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
      assert.deepEqual(missing,[]);
      assert.deepEqual(errors,[]);
    }
    await p.evaluate(()=>{
      const sk={}; G.SKILLS.forEach(x=>sk[x.id]=1);
      const s=G.Game.state=G.State.newGame({name:'파도 검사',nation:'PT',job:'explorer',age:22,birth:{m:4,d:12},
        st:{str:60,int:60,mar:60,cha:60},sk,lg:G.LANGS.map(()=>1),diff:'normal'});
      Object.assign(s.settings,{res:1,music:0,sound:0,autosave:false});
      s.flags.prologue=true;
      s.fleet.ships=['galleon'].map(id=>G.R.newShip(id)); s.fleet.crew=120;
      s.fleet.food=s.fleet.water=1000;
      s.loc={mode:'sea',lon:-28,lat:32,heading:.22};
      G.Game.go('sea',{fresh:true}); G.Game.fit();
      const sea=G.Scenes.sea, st=sea.runtime();
      st.dayAcc=-10000; st.manual=true; st.npcs=[]; st.t=18;
      sea.takeCourse(.22); st.vel=[1,.22]; st.fwd=1;
      G.Rain.weather=()=>({cloud:.21,storm:0});
      G.testWater=(zoom,wind,steps)=>{
        st.cam.zoom=zoom; st.cam.zoomT=0;
        const start=performance.now();
        for(let i=0;i<steps;i++) {
          st.frame=0; st.rframe=1;
          st.wind=st.windVis={dir:.53,spd:wind};
          sea.update(1/30);
        }
        const r=G.Game.renderer; r.finish();
        return {zoom,wind,ms:(performance.now()-start)/steps,points:st.fx.trail.length,
          speed:st.fx.last.sr,bursts:st.vfx.bursts.length,slams:st.slams||0,
          loc:[s.loc.lon,s.loc.lat,s.loc.heading],error:r.gl.getError()};
      };
      G.Ship3D.prewarmVoyage(s.fleet.ships[0],0,false);
      G.testWater(1550,.92,1);
    });
    await p.waitForFunction(()=>G.Ship3D.stats().ready,null,{polling:60});
    await ready();
    for(const [name,zoom,wind,n] of [['close',1550,.92,63],['medium',530,.67,54],['start',154,.53,48],['strong',940,.98,58]]) {
      const row=await p.evaluate(args=>G.testWater(...args),[zoom,wind,n]);
      console.log(name, JSON.stringify(row));report.push(row);
      await ready();
      await p.screenshot({path:path.join(out,name+'.png')});
      assert.equal(row.error,0); assert(row.points>0 && row.speed>0 && row.bursts>0);
      if(movie && name==='strong'){
        await p.evaluate(()=>{
          const st=G.Scenes.sea.runtime();
          st.speed=.5; G.Scenes.sea.takeCourse(.22);
          G.testWater(1050,.90,45);
        });
        for(let i=0;i<180;i++){
          await p.evaluate(i=>{
            if (i===33) G.Scenes.sea.takeCourse(-.31);
            if (i===106) G.Scenes.sea.takeCourse(.44);
            G.testWater(1050,.90,1);
          },i);
          await ready();
          await p.screenshot({path:path.join(out,'frame-'+String(i).padStart(3,'0')+'.jpg'),type:'jpeg',quality:95});
        }
      }
    }
    const verify=await p.evaluate(()=>{
      const sea=G.Scenes.sea,st=sea.runtime(),s=G.Game.state;
      const line=G.ShipModels.waterline('galleon');
      const models=G.ShipModels.ids.filter(id=>{
        const w=G.ShipModels.waterline(id);
        return w.length>w.beam && w.beam>0;
      }).length;
      const projected=st.fx.tilt===G.FX.ship3d.elevation && st.fx.beam===line.beam/line.length;
      const data=G.VoyageFoam;
      const dense=atob(data.data).length===data.count*data.width*data.height;
      // 바람과 배가 돌아서도 먼저 튀어 오른 물은 옛 방향과 물 위 좌표를 유지한다.
      const vf=G.VoyageFX, sample={windVis:{dir:.7,spd:1}};
      vf.slam(sample,1.1);vf.step(sample,.01,{speed:1.2});
      const ctx=document.createElement('canvas').getContext('2d');
      let rings=0,air=0;
      const ellipse=ctx.ellipse,draw=ctx.drawImage;
      ctx.ellipse=function(...args){rings++;return ellipse.apply(this,args);};
      ctx.drawImage=function(...args){air++;return draw.apply(this,args);};
      const project=(x,y)=>[x*100,y*100],unproject=(x,y)=>[x/100,y/100];
      vf.drawSpray(sample,ctx,100,100,0,150,0,project,unproject,100,st.fx);
      const first=sample.vfx.bursts[0],origin=first.origin.slice();
      sample.windVis.dir=-1;
      sample.paused=true;
      for (let i=0;i<16;i++) {
        vf.step(sample,.035,{speed:1.2});
        vf.drawSpray(sample,ctx,40,25,2,120,2,project,unproject,120,st.fx);
      }
      const anchored=first.origin[0]===origin[0] && first.origin[1]===origin[1] && first.fx===1 && first.wy<0;
      const before=st.fx.trail.at(-1);
      sea.takeCourse(1.45);
      G.testWater(940,.89,24);
      const turn=Math.abs(st.fx.last.course-.22);
      return {models,projected,dense,rings,air,anchored,turn,oldWake:st.fx.trail.includes(before),heading:s.loc.heading};
    });
    console.log('물보라·선회',verify);
    assert.equal(verify.models,48);
    assert(verify.projected && verify.dense && verify.rings>0 && verify.air>0 && verify.anchored);
    assert(verify.turn>.05 && verify.oldWake);
    await ready();
    await p.screenshot({path:path.join(out,'turn.png')});
    const stop=await p.evaluate(()=>{
      const sea=G.Scenes.sea,st=sea.runtime();
      st.paused=true; st.busy=1;
      for(let i=0;i<27;i++)sea.update(.1);
      return [st.vfx.bursts.length,st.vfx.cutFlow,st.fx.trail.length,st.fx.parts.length];
    });
    await ready(); assert.deepEqual(stop,[0,0,0,0]);
    await p.evaluate(()=>{
      const s=G.Game.state, sea=G.Scenes.sea;
      s.fleet.ships=['caravel','galleon','galley'].map(id=>G.R.newShip(id));s.fleet.crew=340;
      sea.takeCourse(.2);const st=sea.runtime();
      st.npcs=[];st.busy=0;st.speed=1;
      s.fleet.ships.forEach((ship,i)=>G.Ship3D.prewarmVoyage(ship,i,false));
      G.testWater(380,.82,47);
      const draw=G.ShipSprite.drawPreview;
      G.ShipSprite.drawPreview=function(...args){G.previewUsed=true;return draw.apply(this,args);};
    });
    // 배가 대열에서 자리를 바꾸면 선종이 같아도 해당 자리의 첫 그림을 기다린다.
    await p.waitForFunction(()=>{
      G.previewUsed=false;
      G.testWater(380,.82,1);
      return !G.previewUsed && G.Game.state.fleet.ships.every(ship=>G.Ship3D.voyageReady(ship));
    },null,{polling:100});
    await ready();
    const fleet=await p.evaluate(()=>{
      const st=G.Scenes.sea.runtime();
      return Object.values(st.shipWater).map(w=>[w.type,w.fx.trail.length,w.fx.parts.length,w.fx.beam]);
    });
    console.log('함대',fleet);
    assert.equal(fleet.length,3);assert(fleet.every(row=>row[1]>0));
    await ready();
    await p.screenshot({path:path.join(out,'fleet.png')});
    const released=await p.evaluate(()=>{
      const st=G.Scenes.sea.runtime();
      G.Game.go('city',{cityId:0,load:true});
      return !Object.keys(st.shipWater).length && !st.vfx.bursts.length && !st.vfx.cutFlow;
    });
    await ready();assert(released);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({report,verify,fleet,stop,released,errors},null,2));
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
