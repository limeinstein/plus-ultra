/* 파일판 육상·항해 경관. 카메라를 같은 속도로 옮기며 실제 화면 간격과 그리기 비용을 분리해 잰다.
   node tests/exploration_scenery.cjs [before|after]  (VIEWS=쉼표로 구분한 장면, SOFT=1은 저해상도 시험) */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const {spawnSync}=require('node:child_process');
const soft=!!process.env.SOFT,root=path.resolve(__dirname,'..');
const out=path.join(root,'artifacts/exploration-20261216',process.argv[2]||'after');
const views=[
  ['sea','ocean',-25,32,330],['sea','coast',-9.62,38.65,195],['sea','ice',-37,65.25,375],
  ['land','alps',8.1,46.5,405],['land','forest',9.1,48.1,420],['land','sahara',3.2,24.7,320],
  ['land','jungle',-55,-3,420],['land','steppe',106,47.5,300],['land','tundra',33.25,68.65,360],
  ['land','volcano',138.73,35.36,475],['land','island',126.53,33.39,480],
  ['land','cameroon',9.36,4.18,475],['land','glacier',-20,64.4,365],
  ['land','fraser',-121.48,50.09,620],['land','rhine',7.45,50.12,620],
  ['land','delta',31.02,30.65,590],['land','river',-54.1,-2.28,475]
];
// FFMPEG에 실행 파일을 지정한 경우 같은 지점에서 게임의 지면과 투명 덧그림을 함께 기록한다.
async function movie(page,name){
  const frames=[];
  await page.evaluate(()=>{
    const {world,overlay}=G.Game.canvases(),cv=document.createElement('canvas');
    cv.width=world.width;cv.height=world.height;
    const c=cv.getContext('2d',{alpha:false});
    const st=G.Game.scene.runtime(),{lon,lat,zoom}=st.cam;
    window.captureScenery=()=>{
      Object.assign(st.cam,{lon,lat,zoom});
      st.rframe=2;st.busy=1;st.paused=true;
      G.Game.scene.update(1/30);
      if(G.Img.busy())return null;
      c.drawImage(world,0,0);c.drawImage(overlay,0,0,cv.width,cv.height);
      return cv.toDataURL('image/jpeg',.95).split(',')[1];
    };
  });
  for(let i=0;i<150;i++){
    const data=await page.evaluate(()=>captureScenery());
    if(!data)throw Error('그림을 더 읽고 있습니다. '+name);
    frames.push(Buffer.from(data,'base64'));
  }
  const result=spawnSync(process.env.FFMPEG,['-hide_banner','-loglevel','error','-y','-f','image2pipe',
    '-framerate','30','-vcodec','mjpeg','-i','pipe:0','-an','-pix_fmt','yuv420p','-c:v','libx264',
    '-preset','fast','-crf','17','-movflags','+faststart',path.join(out,name+'.mp4')],
    {input:Buffer.concat(frames),windowsHide:true});
  if(result.status!==0)throw result.error||Error(result.stderr.toString());
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const errors=[],report={errors,views:[]};
  const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox','--allow-file-access-from-files',
    ...(soft?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])]});
  try{
    const p=await browser.newPage({viewport:soft?{width:800,height:450}:{width:1280,height:720}});
    p.setDefaultTimeout(120000);
    p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' '+m.location().url);});
    p.on('requestfailed',r=>console.log(r.failure()?.errorText,decodeURI(r.url())));
    await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
    await p.addInitScript(()=>{
      let seed=9719;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      window.frame=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>{if(fn.name==='loop')window.gameFrame=fn;return 0;};
    });
    await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.G?.Game&&G.State&&G.Img.count()>0,null,{polling:100});
    report.info=await p.evaluate(async soft=>{
      await G.Game.ensureGeo();await G.TerrainArt.ready;G.U.rng=G.U.makeRng(9719);
      const s=G.Game.state=G.State.newGame({name:'경관 시험',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      Object.assign(s.settings,{res:soft?.35:1,autosave:false,music:0,sound:0});
      s.flags.prologue=true;s.fleet.ships=[G.R.newShip('caravel')];Object.assign(s.fleet,{crew:60,food:1000,water:1000});
      G.State.save=()=>{};G.Rain.weather=()=>({cloud:0,storm:0});G.UI.toast=()=>{};
      s.loc={mode:'sea',lon:-25,lat:32,heading:0};G.Game.fit();await G.Game.go('sea',{fresh:true});
      const gl=G.Game.renderer.gl,e=gl.getExtension('WEBGL_debug_renderer_info');
      const art=[G.EXPLORATION_TREES,G.EXPLORATION_CANOPY,G.EXPLORATION_RELIEF,G.EXPLORATION_PLANTS,G.EXPLORATION_RIVER];
      const panels=art.map(a=>a.parts.filter(row=>G.Img.has(a.key)&&G.TerrainArt.metrics(row[0],1)).length);
      return {gpu:gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER),res:s.settings.res,size:[gl.canvas.width,gl.canvas.height],panels};
    },soft);
    console.log(report.info);
    assert.deepEqual(report.info.panels,[16,16,16,16,16]);
    for(const [scene,name,lon,lat,zoom] of views){
      if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(name))continue;
      const entry=await p.evaluate(async({scene,name,lon,lat,zoom,soft})=>{
        const {Game,TerrainArt}=G,s=Game.state;
        if(Game.sceneName!==scene)await Game.go(scene,{from:0});
        const st=Game.scene.runtime();
        Object.assign(s.loc,{lon,lat});Object.assign(st.cam,{lon,lat,zoom,zoomT:0});
        Object.assign(st,{t:24,busy:1,paused:true,dayAcc:-1e6});
        if(scene==='sea'){st.npcs=[];st.wind=st.windVis={dir:.55,spd:.84,calm:false};}else st.trail=[];
        Game.scene.refreshHud?.();Game.renderer.invalidate();
        const initial=TerrainArt.stats().plateBuilds||0;
        function tick(i){
          st.cam.lon=lon+i*.55/zoom;st.cam.lat=lat;st.rframe=2;st.paused=true;st.busy=1;
          Game.scene.update(1/60);
        }
        const t=performance.now();let n=0,peak=0;
        do{
          const a=performance.now();tick(0);peak=Math.max(peak,performance.now()-a);n++;
          if(n%4===0)await new Promise(r=>setTimeout(r,0));
        }while(n<400&&(n<10||TerrainArt.stats().pendingChunks));
        // GPU가 처음 넘겨받은 지형과 셰이더까지 마친 시간을 준비 구간에 포함한다.
        const submittedMs=performance.now()-t;
        await Game.renderer.finish();
        const warmMs=performance.now()-t;
        if(TerrainArt.stats().pendingChunks)throw Error('지형을 다 그리지 못함 '+name);
        const dt=[],cpu=[],trees=[],clock={},count=soft?8:90;let last=0;
        function next(resolve){
          window.frame(time=>Game.frameDue(clock,time)?resolve(time):next(resolve));
        }
        for(let i=0;i<count+5;i++){
          const time=await new Promise(next),a=performance.now();
          tick(i);
          if(i>=5){dt.push(time-last);cpu.push(performance.now()-a);trees.push(TerrainArt.stats().drawMs);}
          last=time;
        }
        function stats(a){a.sort((x,y)=>x-y);return [.5,.95,1].map(q=>+a[Math.ceil(a.length*q)-1].toFixed(2));}
        const v=TerrainArt.stats();
        return {scene,name,zoom,submittedMs:Math.round(submittedMs),warmMs:Math.round(warmMs),warmFrames:n,peak:Math.round(peak),frames:count,
          fps:+(dt.length*1000/dt.reduce((a,b)=>a+b,0)).toFixed(1),slow:dt.filter(t=>t>33.34).length,
          interval:stats(dt),cpu:stats(cpu),trees:stats(trees),parts:v.trees,plates:(v.plateBuilds||0)-initial};
      },{scene,name,lon,lat,zoom,soft});
      await p.waitForFunction(()=>!G.Img.busy(),null,{polling:60});
      const missing=await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
      assert.deepEqual(missing,[]);entry.missing=missing.length;assert.deepEqual(errors,[]);
      await p.screenshot({path:path.join(out,name+'.png')});
      if(process.env.FFMPEG&&['fraser','delta','river','ocean'].includes(name))await movie(p,name);
      report.views.push(entry);console.log(name,entry.interval,entry.cpu,entry.warmMs,entry.plates);
      fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
    }
    // 느려졌다 돌아올 때 해상도나 사용자가 고른 효과가 바뀌지 않아야 한다.
    report.pacing=await p.evaluate(()=>{
      const game=G.Game,s=game.state.settings,prev=game.scene.update;
      const settings=()=>[s.res,s.fx,game.canvases().world.width].join('/');
      const old=settings();let t=10000;
      function frames(n,dt){for(let i=0;i<n;i++)window.gameFrame(t+=dt);return !!game.sceneryBusy;}
      game.scene.update=()=>{};
      try{
        frames(70,1000/60);
        const gap=frames(1,2000),slow=frames(20,120),early=frames(40,1000/60),recovered=frames(300,1000/60);
        const clock={};let draws=0;
        for(let i=0;i<1440;i++)if(game.frameDue(clock,i*1000/144))draws++;
        return {gap,slow,early,recovered,unchanged:old===settings(),draws};
      }finally{game.scene.update=prev;}
    });
    console.log(report.pacing);
    assert.deepEqual(report.pacing,{gap:false,slow:true,early:true,recovered:false,unchanged:true,draws:600});
    assert.ok(report.views.length);assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
