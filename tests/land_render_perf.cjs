/* node tests/land_render_perf.cjs after
   같은 난수로 원정대 이동과 20부대 전투를 재현한다. 소프트웨어 캔버스의 읽기 대기까지 포함하므로 실제 초당 화면 수와 다르다.
   --profile 을 붙이면 탐험 구간의 함수별 시간 표본만 따로 남긴다. */
'use strict';
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files','--disable-accelerated-2d-canvas']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:540}}),errors=[];
  page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    const frame=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>fn.name==='loop'?0:frame(fn);
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.G?.Game?.sceneName==='title'&&!G.Loader.shown());
  await page.exposeFunction('sizeWindow',(width,height)=>page.setViewportSize({width,height}));
  const profile=process.argv.includes('--profile');
  const dev=profile&&await page.context().newCDPSession(page);
  if(dev){
    await dev.send('Profiler.enable');
    await page.exposeFunction('traceStart',()=>dev.send('Profiler.start'));
    await page.exposeFunction('traceStop',async name=>{
      const {profile:p}=await dev.send('Profiler.stop');
      const rows={};
      for(const n of p.nodes){
        let f=n.callFrame,k=f.url.split('/').pop()+':'+(f.lineNumber+1)+' '+f.functionName;
        rows[k]=(rows[k]||0)+n.hitCount;
      }
      return Object.entries(rows).sort((a,b)=>b[1]-a[1]).slice(0,40);
    });
  }
  const report=await page.evaluate(async profile=>{
    const s=G.Game.state=G.State.newGame({name:'탐험',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:70,int:60,mar:70,cha:60},sk:{},lg:[],diff:'normal'});
    s.flags.prologue=true;Object.assign(s.settings,{sound:0,music:0,res:.35,shake:true,landFigures:8});
    G.U.rng.setState(768);await G.Game.ensureGeo();await G.Game.prepareRenderer();G.Game.fit();
    const report={},I=G.Img,queue=[],wait=ms=>new Promise(r=>setTimeout(r,ms));
    const settle=async()=>{do{await Promise.all(queue.splice(0));await wait(35);}while(queue.length||I.busy());};
    for(const lib of [I,G.LandField]){
      const load=lib.load;lib.load=function(k){const p=load.call(this,k);queue.push(p);return p;};
    }
    let stats=null;
    function watch(o,key,name){
      if(!o||typeof o[key]!=='function')return;
      const fn=o[key];
      o[key]=function(){
        if(!stats)return fn.apply(this,arguments);
        const t=performance.now(),v=fn.apply(this,arguments);
        stats[name]=(stats[name]||0)+performance.now()-t;return v;
      };
    }
    for(const name of ['Party','LandSea','TerrainArt','PeopleTraces','AnimalTracking','RuinTraces','GreatWall','CityIcon','LandSquad','LandWarFx'])watch(G[name],name==='LandSquad'?'paint':'draw',name);
    watch(G.Game.renderer,'draw','지도');watch(G.LandWarTerrain,'create','전장 생성');
    watch(G.Party,'drawFx','먼지');watch(G.TerrainArt,'drawSoilTrail','흙길');
    const read=cv=>cv.getContext('2d').getImageData(0,0,1,1);
    async function bench(key,n,fn){
      const times=[];stats={};
      for(let j=0;j<n;j++){const t=performance.now();await fn(j);times.push(performance.now()-t);}
      times.sort((a,b)=>a-b);
      const trim=v=>Math.round(v*100)/100;
      report[key]={n,median:trim(times[n>>1]),p95:trim(times[Math.floor(n*.95)]),avg:trim(times.reduce((s,v)=>s+v,0)/n),
        parts:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,trim(v/n)]))};stats=null;
    }
    const L=G.Scenes.land;
    G.Game.go('land',{from:0});const st=L.runtime(),loc=s.loc;
    const walk=()=>{L.update(1/30);read(G.Game.canvases().overlay);};
    for(const [name,x,y] of [['내륙',10,24],['수풀',10,48]]){
      loc.lon=st.cam.lon=x;loc.lat=st.cam.lat=y;st.dir=[1,0];st.paused=false;st.dayAcc=-100;
      for(let k=0;k<3;k++){walk();await settle();}
      if(profile)await window.traceStart();
      await bench(name,48,walk);report[name].point=[loc.lon,loc.lat,st.dayAcc];
      if(profile)report[name].profile=await window.traceStop(name);
      await settle();
    }
    if(profile)return report;
    const held=()=>({sheets:Object.keys(st.unit.walkArt||{}).length,poses:Object.keys(st.unit.voyagers||{}).length,
      frames:!!st.unit.walkFrames,items:(st.unitItems||[]).length});
    report.walk=held();
    G.Game.go('land',{from:0});Object.assign(s.loc,{city:190,lon:126.97,lat:37.57,mount:{id:'horse',n:160},party:120});
    report.left=held();
    const ids=['monteiro','deleon','h_jeongyagyong','edison','vandermeer','samios','galileo','newton','leonardo'];
    s.mates=ids.concat('macleod').map(id=>({id,loyal:100,role:'none'}));
    s.landFormation={aide:'macleod',units:ids.map((cmdr,pos)=>({pos,cmdr,type:['art','cav','inf','drg','gun','inf','art','inf','gun'][pos]}))};
    await settle();const keys=()=>I.list('sprites/').filter(k=>!!I.get(k)),before=new Set(keys());
    G.U.rng.setState(768);const start=performance.now();
    const battle=G.Games.landWar({ploys:false,enemy:{name:'한양 수비대',kind:'garrison',n:365},party:120,terr:'grass',guns:true,cityId:190,conquest:true,practice:true});
    const D=G.Games._landDebug,cv=document.querySelector('.lw-stage canvas');
    D.draw();await settle();D.draw();read(cv);await settle();
    const loaded=keys().filter(k=>!before.has(k));
    report.open={ms:Math.round(performance.now()-start),troops:D.mine.length+D.foes.length,px:[cv.width,cv.height],css:Math.round(cv.getBoundingClientRect().width),sheets:loaded.length,
      MiB:Math.round(loaded.reduce((sum,k)=>{const pic=I.get(k);return sum+pic.width*pic.height*4;},0)/1048576),loaded};
    const frame=async()=>{for(let j=0;j<3;j++){D.advance(1/90);await Promise.resolve();}D.draw();read(cv);};
    for(let j=0;j<4;j++)await frame();
    await bench('편성',36,frame);
    document.querySelector('.lw-go').click();
    await bench('전투',90,frame);
    report.damage=D.foes.map(u=>u.n);
    report.resize=[];
    for(const [width,height] of [[1440,810],[960,540]]){
      await window.sizeWindow(width,height);G.Game.fit();
      for(let i=0;i<3;i++)await new Promise(r=>requestAnimationFrame(r));
      D.draw();read(cv);
      report.resize.push([cv.width,cv.height,Math.round(cv.getBoundingClientRect().width)]);
    }
    D.close();await battle;
    await settle();report.debugRetained=!!G.Games._landDebug;
    // 고정 지형을 배경에 합친 뒤에도 물길 판정과 나뭇잎·물결이 남아 있어야 한다.
    const {worldW:w,worldH:h,y:lanes}=G.FX.landwar.grid;
    const terrain=G.LandWarTerrain.create('jungle',w,h),features=['woods','stream','woods'],sides=['me','en','me'];
    const plate=document.createElement('canvas');plate.width=w;plate.height=h;
    const pen=plate.getContext('2d',{willReadFrequently:true});
    const pixels=()=>new Uint32Array(pen.getImageData(0,0,w,h).data.buffer);
    const water=()=>Array.from({length:w},(_,x)=>terrain.wetAt(x,lanes[1])).filter(Boolean).length;
    pen.save();pen.globalAlpha=.19;terrain.ground(pen);pen.globalAlpha=.62;
    terrain.draw(pen,features,sides,lanes,0);pen.restore();
    const original=pixels(),wet=water();
    pen.clearRect(0,0,w,h);terrain.compose(pen,features,sides,lanes,.19,.62);
    const fixed=pen.getImageData(0,0,w,h);
    pen.globalAlpha=.62;terrain.motion(pen,0);
    const merged=pixels();
    pen.putImageData(fixed,0,0);terrain.motion(pen,1);
    report.terrain={wet,after:water(),same:merged.every((p,i)=>p===original[i]),moving:pixels().some((p,i)=>p!==merged[i])};
    report.missing=I.list('').filter(k=>!I.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).length;
    return report;
  },profile);
  assert.deepEqual(errors,[]);
  if(!profile){
    assert.equal(report.missing,0);assert.equal(report.open.troops,20);
    assert.equal(report.debugRetained,false);
    assert.ok(report.walk.sheets>0&&report.walk.frames&&report.walk.poses>0);
    assert.deepEqual(report.left,{sheets:0,poses:0,frames:false,items:0});
    assert.ok(report.open.px[0]<2784&&report.open.px[0]>=report.open.css,JSON.stringify(report.open));
    assert.deepEqual(report.resize[0].slice(0,2),[2784,900],JSON.stringify(report.resize));
    assert.deepEqual(report.resize[1].slice(0,2),report.open.px,JSON.stringify(report.resize));
    const t=report.terrain;assert.ok(t.wet>0&&t.wet===t.after&&t.same&&t.moving,JSON.stringify(t));
  }
  const file=path.resolve(__dirname,'../artifacts/land-perf-1216',path.basename(process.argv[2]||'current')+'.json');
  fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(report,null,2));
  if(report.open)delete report.open.loaded;console.log(JSON.stringify(report));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
