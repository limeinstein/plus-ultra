/* 실제 마우스로 지형의 여백·바위·지도 밖을 지나며 이름표와 화면 배율을 검사한다. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..'),out=process.env.OUT||path.join(root,'artifacts/nature-expedition-20261212');
const cases=[
  ['land','phangnga',[.23,.63],[.53,.20]],['land','matterhorn',[.51,.56],[.025,.02]],
  ['land','ds_400',[.50,.63],[.02,.035]],['sea','halong',[.565,.45],[.02,.035]],
  ['sea','phangnga',[.23,.63],[.53,.20]],['sea','santorini',[.52,.17],[.48,.77]]
];
(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
  const report={cases:[],errors:[]};
  try{
    for(const [width,height,dpr,res] of [[640,360,1,.35],[960,600,1,.65],[1365,768,2,1]]){
      const ctx=await b.newContext({viewport:{width,height},deviceScaleFactor:dpr});
      try{
        const p=await ctx.newPage();p.setDefaultTimeout(90000);
        p.on('pageerror',e=>report.errors.push(e.message));p.on('console',s=>{if(s.type()==='error')report.errors.push(s.text());});
        await p.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);});
        await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
        await p.waitForFunction(()=>window.G?.Game?.sceneName==='title'&&!G.Scenes.title.bootPending&&!G.Loader.shown());
        await p.evaluate(async res=>{
          await G.Game.ensureGeo();
          const s=G.Game.state=G.State.newGame({name:'지도 이름표',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},
            st:{str:60,int:60,mar:60,cha:60},sk:{},lg:G.LANGS.map(()=>1),diff:'normal'});
          s.flags.prologue=true;s.settings.res=res;s.settings.music=0;s.settings.sound=0;s.settings.autosave=false;
          s.fleet.ships=[G.R.newShip('caravel')];s.fleet.crew=30;s.known=[];s.date={y:1965,m:1,d:15};
          G.State.save=()=>false;G.State.saveAsync=async()=>({ok:false});
          for(const id of ['halong','phangnga','matterhorn','ds_400','santorini'])s.disc[id]={found:true,me:true};
          window.dispatchEvent(new Event('resize'));
          const original=CanvasRenderingContext2D.prototype.fillText;
          CanvasRenderingContext2D.prototype.fillText=function(label,...args){
            if(label===window.observedName||String(label).startsWith(window.observedName+' · 발견한'))window.labelCount++;
            return original.call(this,label,...args);
          };
          window.paintNames=()=>{const st=G.Game.scene.runtime();window.labelCount=0;st.rframe=5;G.Game.scene.update(0);return window.labelCount;};
        },res);
        for(const [scene,id,rock,sky] of cases){
          await p.evaluate(async({scene,id})=>{
            const d=G.DISC[id],s=G.Game.state;
            if(G.Game.sceneName!==scene){
              if(scene==='sea'){s.loc={mode:'sea',lon:d.lon,lat:d.lat,heading:0};await G.Game.go('sea',{fresh:true});}
              else await G.Game.go('land',{from:0});
            }
            await G.TerrainArt.ready;await G.Img.load(G.DiscoveryIcon.key(d));
            const st=G.Game.scene.runtime(),v=G.DiscoveryIcon.layout(d,scene==='land'?1.15:1,560);
            const [x,y]=v.point,actor=scene==='land'?G.Scenes.land.landPoint(x-.5,y-.25):G.Nav.nearestSea(x-.5,y-.25,18)||v.point;
            s.loc.lon=actor[0];s.loc.lat=actor[1];st.cam.lon=x;st.cam.lat=y+G.Terrain.lift(x,y)-(v.metrics.top+v.metrics.base)/1120;
            st.cam.zoom=560;st.cam.zoomT=0;st.paused=true;st.busy=1;st.dayAcc=-1e6;st.trail=[];st.t=13;if(scene==='sea')st.npcs=[];
            window.observedName=d.name;G.Game.renderer.invalidate();window.paintNames();
          },{scene,id});
          await p.waitForFunction(()=>!G.Img.busy()&&!G.Loader.shown());
          const at=await p.evaluate(({id,rock,sky})=>{
            const scale=G.Game.sceneName==='land'?1.15:1,z=G.Game.scene.runtime().cam.zoom;
            const v=G.DiscoveryIcon.layout(G.DISC[id],scale,z),m=v.metrics,point=G.Game.scene.toScreen(...v.point);
            const r=G.Game.canvases().overlay.getBoundingClientRect();
            const client=(u,v)=>[r.left+(point[0]+m.left+m.width*u)/G.Viewport.width*r.width,r.top+(point[1]+m.top+m.height*v)/G.Viewport.height*r.height];
            return {rock:client(...rock),sky:client(...sky),outside:client(1.33,1.20),buffer:G.Game.canvases().world.width,
              missing:G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k])};
          },{id,rock,sky});
          const labels=[],mouse=[];
          for(const target of ['outside','sky','rock','sky','outside']){
            await p.mouse.move(...at[target]);
            const state=await p.evaluate(()=>({names:window.paintNames(),mouse:G.Game.scene.runtime().mouse}));
            labels.push(state.names);mouse.push(state.mouse);
          }
          const entry={scene,id,width,height,dpr,res,buffer:at.buffer,labels,mouse,missing:at.missing};
          report.cases.push(entry);assert.deepEqual(labels,[0,0,1,0,0],JSON.stringify(entry));assert.deepEqual(at.missing,[]);
        }
      }finally{await ctx.close();}
    }
    assert.deepEqual(report.errors,[]);
  }finally{
    await b.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'pointer-check.json'),JSON.stringify(report,null,2));
  }
  console.log(report.cases.length+'가지 실제 마우스 이동 통과');
})().catch(e=>{console.error(e);process.exitCode=1;});
