/* 파일판에서 실제 화면 갱신과 항해 중 작업별 시간을 잰다.
   node tests/sea_profile.cjs [--touch] [--plain]
   OUT으로 기록 폴더 지정. --plain은 표본 수집과 세부 작업 계측을 끈 비교용 실행이다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..'), touch = process.argv.includes('--touch'), plain = process.argv.includes('--plain');
const out = process.env.OUT || path.join(root, 'tmp', 'sea-profile', (touch ? 'touch' : 'pc') + (plain ? '-plain' : ''));
const screen = touch ? {viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:3} : {viewport:{width:1600,height:900}};
const round = n => Math.round(n * 100) / 100;
function times(list) {
  const a = [...list].sort((x,y)=>x-y);
  if (!a.length) return {count:0};
  const q = f => round(a[Math.ceil(a.length*f)-1]);
  return {count:a.length, mean:round(a.reduce((x,y)=>x+y,0)/a.length), p50:q(.5), p95:q(.95), p99:q(.99), max:q(1), over50:a.filter(v=>v>50).length};
}
function summarize(profile) {
  const byId = new Map(profile.nodes.map(n => [n.id,n.callFrame])), work = new Map();
  for (const [i,id] of profile.samples.entries()) {
    const f=byId.get(id), name=(f.functionName || '(익명)')+' '+f.url.split('/').pop()+':'+(f.lineNumber+1);
    work.set(name, (work.get(name)||0) + profile.timeDeltas[i]/1000);
  }
  return Object.fromEntries([...work].sort((a,b)=>b[1]-a[1]).slice(0,24).map(([key,ms])=>[key,round(ms)]));
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--no-sandbox','--use-angle=d3d11','--enable-gpu','--autoplay-policy=no-user-gesture-required']});
  try {
    const page=await browser.newPage(screen), errors=[];
    page.setDefaultTimeout(120000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.fulfill({contentType:'text/css',body:''}));
    await page.addInitScript(()=>{
      let seed=3415;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    });
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.G?.Game?.sceneName==='title'&&!G.Loader.shown());
    await page.mouse.click(3,3);
    const setup=await page.evaluate(async plain=>{
      const g=G.Game, sea=G.Scenes.sea, ships=G.Ship3D;
      const s=g.state=G.State.newGame({name:'항해 측정',nation:'PT',job:'explorer',age:22,birth:{m:4,d:12},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      s.settings.res=1; s.settings.autosave=false; s.flags.prologue=true;
      s.fleet.ships=['galleon','caravel','galley','junk','carrack'].map(id=>G.R.newShip(id)); s.fleet.crew=320;
      await g.ensureGeo(); await g.prepare(); g.fit();
      const r=g.renderer, gl=r.gl, ext=gl.getExtension('WEBGL_debug_renderer_info');
      let rows=null, row=null;
      const update=sea.update;
      sea.update=function(dt) {
        if(!rows) return update.call(this,dt);
        row={start:performance.now()};
        try {return update.call(this,dt);}
        finally {row.update=performance.now()-row.start;rows.push(row);row=null;}
      };
      function wrap(obj,key,name) {
        if(!obj || !obj[key] || plain) return;
        const f=obj[key];
        obj[key]=function(...args){
          if(!row) return f.apply(this,args);
          const t=performance.now();
          try {return f.apply(this,args);}
          finally {row[name]=(row[name]||0)+performance.now()-t;}
        };
      }
      wrap(r,'draw','world'); wrap(r,'_ensureCache','terrain'); wrap(G.TerrainArt,'draw','landArt');
      wrap(ships,'draw','shipDraw'); wrap(ships,'endFrame','shipBatch'); wrap(G.SeaFX,'draw','wakes');
      wrap(G.SeaFX,'drawHull','spray'); wrap(G.Waves,'hull','waves');
      window.place=zoom=>{
        s.loc={mode:'sea',lon:-25,lat:33,heading:0};
        g.go('sea',{fresh:true}); sea.takeCourse(0);
        const st=sea.runtime();
        st.cam.zoom=zoom; st.cam.zoomT=0; st.dayAcc=-1e6; st.speed=1; st.tipScan=Infinity; st.npcs=[];
      };
      let start, longTasks=[];
      // 50ms 넘게 갱신이 비었을 때 브라우저의 긴 작업과 겹치는지 본다. 게임 본체에는 계측기를 넣지 않는다.
      function collect(entries){
        for(const e of entries) if(rows && e.startTime>=start.time) longTasks.push({start:e.startTime,duration:e.duration});
      }
      const observer=new PerformanceObserver(list=>collect(list.getEntries()));
      observer.observe({type:'longtask'});
      function state() {
        return {time:performance.now(),lon:s.loc.lon,lat:s.loc.lat,ship:ships.debug(),cache:G.Img.cacheStats(),projectionEntries:G.Terrain.projectionSize(),
          terrain:{...r.stats},res:s.settings.res,world:[gl.drawingBufferWidth,gl.drawingBufferHeight],music:G.Audio.fileStatus()};
      }
      window.beginMeasure=()=>{ start=state(); rows=[]; longTasks=[]; };
      window.endMeasure=()=>{
        collect(observer.takeRecords());
        const frames=rows; rows=null;
        return {start,end:state(),frames,longTasks,scene:g.sceneName,glError:gl.getError(),lost:r.lost};
      };
      return {version:G.Scenes.title.version,device:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
        settings:{res:s.settings.res,fx:s.settings.fx,music:s.settings.music,shadows:G.FX.ship3d.shadows,supersample:G.FX.ship3d.supersample},fleet:s.fleet.ships.map(v=>v.type)};
    },plain);
    const cdp=await page.context().newCDPSession(page);
    if(!plain){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});}
    const report={...setup,touch,plain,views:[],errors};
    for(const zoom of [154,330]){
      await page.evaluate(z=>place(z),zoom);
      await page.waitForFunction(()=>!G.Img.busy()&&G.Ship3D.stats().ready);
      await page.waitForTimeout(1800);
      if(!plain)await cdp.send('Profiler.start');
      const heapStart=await cdp.send('Runtime.getHeapUsage');
      await page.evaluate(()=>beginMeasure());
      await page.waitForTimeout(6000);
      const {frames,...data}=await page.evaluate(()=>endMeasure());
      const heapEnd=await cdp.send('Runtime.getHeapUsage');
      let cpu;
      if(!plain){
        const {profile}=await cdp.send('Profiler.stop');
        cpu=summarize(profile);
        fs.writeFileSync(path.join(out,zoom+'.cpuprofile'),JSON.stringify(profile));
      }
      const intervals=frames.slice(1).map((f,i)=>f.start-frames[i].start);
      const gaps=[];
      intervals.forEach((ms,i)=>{
        if(ms<=50)return;
        const f=frames[i];
        gaps.push({frame:i,gapMs:round(ms),updateMs:round(f.update),
          overlaps:data.longTasks.filter(t=>t.start<frames[i+1].start && t.start+t.duration>f.start).map(t=>t.duration)});
      });
      const parts={};
      for(const key of new Set(frames.flatMap(Object.keys))) if(key!=='start') parts[key]=times(frames.map(f=>f[key]||0));
      const view={zoom,elapsedMs:round(data.end.time-data.start.time),updates:frames.length,interval:times(intervals),parts,
        cpuSelfMs:cpu,heapStart,heapEnd,gaps,...data};
      report.views.push(view);
      fs.writeFileSync(path.join(out,zoom+'-frames.json'),JSON.stringify(frames));
      console.log(JSON.stringify({zoom,interval:view.interval,update:parts.update,ship:parts.shipBatch?.mean,wakes:parts.wakes?.mean,
        projection:[data.start.projectionEntries,data.end.projectionEntries]}));
      assert.equal(data.scene,'sea');assert.equal(data.glError,0);assert(!data.lost && data.end.lon>data.start.lon);
      assert.equal(data.end.res,1);assert.deepEqual(data.end.world,touch?[2532,1170]:[1600,900]);
      assert(frames.length>1);
      assert(data.start.music && data.end.music && !data.end.music.paused && data.end.music.volume>0 &&
        data.end.music.track===data.start.music.track && data.end.music.time>data.start.music.time,'항해 음원 재생 확인');
    }
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
