/* 실제 그림을 그려 눈·먼지·물안개의 움직임, 계절, 비가 왔을 때와 해변의 물막을 확인한다. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
const out=process.env.OUT||path.join(root,'artifacts/nature-expedition-20261212');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--no-sandbox','--allow-file-access-from-files','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
  try{
    const p=await b.newPage({viewport:{width:960,height:600}});const errors=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);});
    await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(()=>window.G?.Game?.sceneName==='title'&&!G.Scenes.title.bootPending&&!G.Loader.shown(),null,{timeout:120000});
    const report=await p.evaluate(async()=>{
      await G.Game.ensureGeo();
      const s=G.Game.state=G.State.newGame({name:'기상 조사',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:G.LANGS.map(()=>1),diff:'normal'});
      s.flags.prologue=true;s.fleet.ships=[G.R.newShip('caravel')];s.fleet.crew=24;s.known=[];
      s.settings.res=.65;s.settings.music=0;s.settings.sound=0;s.settings.autosave=false;
      G.State.save=()=>false;G.State.saveAsync=async()=>({ok:false});
      await G.Game.go('land',{from:0});await G.TerrainArt.ready;
      const air=G.NatureWeather,problems=[],seasonal={},coasts=[],identity=new Set();
      const canvas=document.createElement('canvas');canvas.width=310;canvas.height=165;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const view={metrics:{left:-100,top:-70,width:200,height:108}};
      function sample(id,t,z=560,v=view){
        ctx.clearRect(0,0,canvas.width,canvas.height);ctx.globalAlpha=.86;ctx.fillStyle='#123456';
        air.draw(ctx,G.DISC[id],154,90,v,z,t);
        if(Math.abs(ctx.globalAlpha-.86)>.000001||ctx.fillStyle!=='#123456')problems.push([id,'그림 상태 누출']);
        const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let mass=0;for(let i=3;i<data.length;i+=4)mass+=data[i];
        return {data,mass};
      }
      for(const [kind,ids] of Object.entries(G.LANDSCAPE_AIR)){
        for(const id of ids.split(' ')){
          if(identity.has(id)||!G.NATURE_LANDMARKS[id]||air.profile(G.DISC[id])?.kind!==kind)problems.push([id,'기상 배정']);
          identity.add(id);
          s.date={y:1965,m:G.DISC[id].lat<0?7:1,d:15};s.landWeather={lv:0};
          if(kind==='karstMist')continue;
          const d=G.DISC[id],mirage=(d.mirage50||d.alwaysMirage)&&G.Disc.mirageNow(d)&&!G.Mirage.mapAlpha(d);
          const a=sample(id,4.3),b=sample(id,6.8);
          let delta=0;for(let i=3;i<a.data.length;i+=4)delta+=Math.abs(a.data[i]-b.data[i]);
          if(!mirage&&(!a.mass||!b.mass||delta<100))problems.push([id,'정지한 날씨',a.mass,b.mass,delta]);
          if(sample(id,4.3,50).mass||sample(id,4.3,560,{...view,marker:true}).mass)problems.push([id,'먼 점에 날씨 표시']);
          if(kind==='sand'||kind==='salt'||kind==='duneLagoon'){
            s.landWeather={lv:2,kind:'rain'};
            if(sample(id,4.3).mass)problems.push([id,'젖은 땅에 모래바람']);
          }
          if(kind==='winterPeak'||kind==='winterLake'){
            s.date.m=d.lat<0?1:7;s.landWeather={lv:0};const summer=sample(id,4.3).mass;
            s.landWeather={lv:2,kind:'snow'};const storm=sample(id,4.3).mass;
            if(summer||storm<=summer)problems.push([id,'계절 눈바람',summer,storm]);
            seasonal[id]=[a.mass,summer,storm];
          }
        }
      }
      s.date={y:1965,m:5,d:15};s.landWeather={lv:0};
      const renderer=G.Game.renderer,gl=renderer.gl;
      if(!gl)throw Error('실제 WebGL 바다가 열리지 않음');
      function frame(lon,lat,t,zoom,reach){
        G.FX.terrainCoast.swashDegrees=reach;
        renderer.draw({lon,lat,zoom,time:t,wind:[.4,.2],cloud:0,edge:0,mode:0,dusk:0,storm:0,quality:1,cssWidth:G.Viewport.width});
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,side=Math.min(192,w,h),data=new Uint8Array(side*side*4);
        gl.readPixels((w-side)>>1,(h-side)>>1,side,side,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;
      }
      const reach=G.FX.terrainCoast.swashDegrees,period=G.FX.terrainCoast.swashSeconds;
      try{
        for(const id of ['waikiki','boracay','joatinga','bahamas','phuket','seychelles','maldives','skye']){
          const d=G.DISC[id],site=G.DiscoveryIcon.layout(d,1,650).point;
          if(!G.DiscoveryIcon.layout(d,1,650).ground)continue;
          renderer.invalidate();
          const anchor=G.Waves.shorePhase(...site,0),vals=[];
          for(const phase of [.40,.90]){
            const t=(2+phase-anchor)*period;
            frame(...site,t,650,reach);
            const a=frame(...site,t,650,reach),b=frame(...site,t,650,0);
            let changed=0,max=0;
            for(let i=0;i<a.length;i+=4){
              const diff=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
              if(diff>8)changed++;max=Math.max(max,diff);
            }
            vals.push({changed,max});
          }
          coasts.push({id,site,near:G.Geo.baseSdf(...site)/G.Geo.TEX_PER_DEG,rise:vals[0],rest:vals[1]});
          if(vals[0].changed<40||vals[1].changed>=vals[0].changed*.40)problems.push([id,'해변의 왕복',vals]);
        }
      }finally{G.FX.terrainCoast.swashDegrees=reach;}
      return {profiles:identity.size,seasonal,coasts,problems};
    });
    fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'weather-check.json'),JSON.stringify({report,errors},null,2));
    console.log(JSON.stringify({profiles:report.profiles,coasts:report.coasts,problems:report.problems,errors}));
    assert.deepEqual(errors,[]);assert.deepEqual(report.problems,[]);assert(report.coasts.length>=6);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
