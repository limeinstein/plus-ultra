/* 실제 그림을 그려 눈·먼지·물안개의 움직임, 계절, 비가 왔을 때와 해변의 물막을 확인한다. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
const out=process.env.OUT||path.join(root,'artifacts/nature-expedition-20261212');
(async()=>{
  const software=process.env.NATURE_GPU==='software';
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--no-sandbox','--allow-file-access-from-files','--enable-gpu','--ignore-gpu-blocklist',
      ...(software?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--use-angle=d3d11'])]});
  try{
    const p=await b.newPage({viewport:{width:960,height:600}});const errors=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);});
    await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(()=>window.G?.Game?.sceneName==='title'&&!G.Scenes.title.bootPending&&!G.Loader.shown(),null,{timeout:120000});
    const report=await p.evaluate(async motion=>{
      await G.Game.ensureGeo();
      const s=G.Game.state=G.State.newGame({name:'기상 조사',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:G.LANGS.map(()=>1),diff:'normal'});
      s.flags.prologue=true;s.fleet.ships=[G.R.newShip('caravel')];s.fleet.crew=24;s.known=[];
      s.settings.res=.65;s.settings.music=0;s.settings.sound=0;s.settings.autosave=false;
      window.dispatchEvent(new Event('resize'));
      G.State.save=()=>false;G.State.saveAsync=async()=>({ok:false});
      await G.Game.go('land',{from:0});await G.TerrainArt.ready;
      const air=G.NatureWeather,problems=[],seasonal={},coasts=[],resolutions=[],identity=new Set();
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
      const originalWind=G.R.wind;
      try{
        G.R.wind=(lo,la,date)=>({dir:date.d===15?0:Math.PI,spd:date.d===15?.5:1.2});
        const id='ds_629',at=51.5;
        sample(id,0);const old=sample(id,at).data;
        s.date.d=16;const start=sample(id,at).data;
        if(old.some((n,i)=>n!==start[i]))problems.push([id,'날이 바뀌는 순간의 모래바람 이음새']);
        sample(id,at+G.FX.natureAir.windTurnSeconds/2);
        const half=air.profile(G.DISC[id]).wind;
        sample(id,at+G.FX.natureAir.windTurnSeconds+.01);
        if(Math.abs(half)>.01||air.profile(G.DISC[id]).wind>-.99)problems.push([id,'바뀐 풍향으로 부드럽게 돌기',half]);
      }finally{G.R.wind=originalWind;}
      const renderer=G.Game.renderer,gl=renderer.gl;
      if(!gl)throw Error('실제 WebGL 바다가 열리지 않음');
      function frame(lon,lat,t,zoom,reach,logicalWindow){
        G.FX.terrainCoast.swashDegrees=reach;
        renderer.draw({lon,lat,zoom,time:t,wind:[.4,.2],cloud:0,edge:0,mode:0,dusk:0,storm:0,quality:1,cssWidth:G.Viewport.width});
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        const side=Math.min(logicalWindow?Math.round(logicalWindow*w/G.Viewport.width):192,w,h),data=new Uint8Array(side*side*4);
        gl.readPixels((w-side)>>1,(h-side)>>1,side,side,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;
      }
      const reach=G.FX.terrainCoast.swashDegrees,period=G.FX.terrainCoast.swashSeconds;
      function waterChange(a,b){
        const mask=new Uint8Array(a.length/4);
        let changed=0,max=0;
        for(let i=0;i<a.length;i+=4){
          const diff=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
          if(diff>8){changed++;mask[i/4]=1;}
          max=Math.max(max,diff);
        }
        return {changed,max,fraction:changed/mask.length,mask};
      }
      function tide(site,zoom,logicalWindow){
        const anchor=G.Waves.shorePhase(...site,0);
        return [.40,.90].map(phase=>{
          const t=(2+phase-anchor)*period;
          frame(...site,t,zoom,reach,logicalWindow);
          const a=frame(...site,t,zoom,reach,logicalWindow),b=frame(...site,t,zoom,0,logicalWindow);
          const {changed,max,fraction}=waterChange(a,b);return {changed,max,fraction};
        });
      }
      function connectedShore(mask,site,zoom){
        // 밀려든 물이 한 덩어리로 바다 쪽과 뭍 쪽 픽셀을 함께 덮는지 확인한다.
        const n=Math.sqrt(mask.length),scale=zoom*gl.drawingBufferWidth/G.Viewport.width;
        const offsetX=Math.floor((gl.drawingBufferWidth-n)/2)-gl.drawingBufferWidth/2+.5;
        const offsetY=Math.floor((gl.drawingBufferHeight-n)/2)-gl.drawingBufferHeight/2+.5;
        const queue=new Int32Array(mask.length);
        for(let i=0;i<mask.length;i++){
          if(!mask[i])continue;
          let take=0,put=1,land=0,sea=0;queue[0]=i;mask[i]=0;
          while(take<put){
            const at=queue[take++],x=at%n,y=Math.floor(at/n);
            const sdf=G.Geo.baseSdf(G.Geo.wrapLon(site[0]+(offsetX+x)/scale),site[1]+(offsetY+y)/scale)/G.Geo.TEX_PER_DEG;
            if(sdf>.001)land++;
            if(sdf<-.001)sea++;
            if(land>=5&&sea>=5)return true;
            for(const next of [x?at-1:-1,x+1<n?at+1:-1,y?at-n:-1,y+1<n?at+n:-1]){
              if(next>=0&&mask[next]){queue[put++]=next;mask[next]=0;}
            }
          }
        }
        return false;
      }
      function tideCycle(id,site){
        const zoom=560,span=300,anchor=G.Waves.shorePhase(...site,0),steps=48,counts=[];
        let connected=false;
        for(let i=0;i<=steps;i++){
          const phase=i/steps,t=(2+phase-anchor)*period;
          const a=frame(...site,t,zoom,reach,span),b=frame(...site,t,zoom,0,span);
          const delta=waterChange(a,b);counts.push(delta.changed);
          if(i>=16&&i<=22&&!connected)connected=connectedShore(delta.mask,site,zoom);
        }
        const peak=Math.max(...counts),peakPhase=counts.indexOf(peak)/steps;
        const largestStep=Math.max(...counts.slice(1).map((n,i)=>Math.abs(n-counts[i])))/Math.max(1,peak);
        const rest=Math.max(...counts.slice(42,46))/Math.max(1,peak);
        if(peak<40||peakPhase<.23||peakPhase>.57||largestStep>.36||rest>.10||!connected)
          problems.push([id,'밀려들고 빠지는 물막의 연결과 속도',peak,peakPhase,largestStep,rest,connected]);
        return {id,counts,peakPhase,largestStep,rest,connected};
      }
      const cycles=[];
      // 바하마 외곽의 실제 맹그로브 칸 동쪽 경계. 좁은 모래섬을 가로지르는 직선 색 단차를 재현한다.
      const mangroveEdge={lon:-75.76171875,lat:23.514,mean:0};
      try{
        renderer.invalidate();
        frame(mangroveEdge.lon,mangroveEdge.lat,13,700,0);
        const image=frame(mangroveEdge.lon,mangroveEdge.lat,13,700,0);
        const side=Math.sqrt(image.length/4),mid=Math.floor(side/2);
        let total=0,count=0;
        for(let y=mid-6;y<=mid+6;y++){
          const left=(y*side+mid-2)*4,right=(y*side+mid+2)*4;
          total+=Math.abs(image[left]-image[right])+Math.abs(image[left+1]-image[right+1])+Math.abs(image[left+2]-image[right+2]);
          count++;
        }
        mangroveEdge.mean=total/count;
        if(mangroveEdge.mean>60)problems.push(['bahamas','모래와 맹그로브 격자 사이의 색 단차',mangroveEdge.mean]);
        for(const {id} of G.Terrain.coastSites()){
          const d=G.DISC[id],site=G.DiscoveryIcon.layout(d,1,650).point;
          if(!G.DiscoveryIcon.layout(d,1,650).ground)continue;
          renderer.invalidate();
          const vals=tide(site,650);
          coasts.push({id,site,near:G.Geo.baseSdf(...site)/G.Geo.TEX_PER_DEG,rise:vals[0],rest:vals[1]});
          if(vals[0].changed<40||vals[1].changed>=vals[0].changed*.40)problems.push([id,'해변의 왕복',vals]);
          if(motion){renderer.invalidate();cycles.push(tideCycle(id,site));}
        }
        for(const q of [.35,.65,1]){
          s.settings.res=q;window.dispatchEvent(new Event('resize'));
          for(const id of ['waikiki','boracay','fundy']){
            const site=G.DiscoveryIcon.layout(G.DISC[id],1,650).point;
            for(const zoom of [110,360,650]){
              renderer.invalidate();
              const [rise,rest]=tide(site,zoom,260);
              const row={id,q,zoom,width:gl.drawingBufferWidth,rise,rest};
              resolutions.push(row);
              if(!rise.changed||rest.changed>=rise.changed*.45)problems.push([id,'화질·확대별 밀물과 썰물',row]);
            }
          }
        }
        if(new Set(resolutions.map(r=>r.width)).size!==3)problems.push(['실제 세계 지도 화질 전환']);
      }finally{G.FX.terrainCoast.swashDegrees=reach;}
      const frost=[];
      for(const [key] of G.LANDSCAPE_FROST.parts){
        const id=key.slice(6),d=G.DISC[id],v=G.DiscoveryIcon.layout(d,1,560),m=v.metrics;
        const paint=()=>{
          ctx.clearRect(0,0,canvas.width,canvas.height);
          G.TerrainArt.drawFrost(ctx,d,v,16-m.left,12-m.top);
          return ctx.getImageData(0,0,canvas.width,canvas.height).data;
        };
        const mass=bytes=>bytes.reduce((v,n,i)=>v+(i%4===3?n:0),0);
        s.date.m=d.lat<0?7:1;s.landWeather={lv:0};const winter=mass(paint());
        s.date.m=d.lat<0?1:7;s.landWeather={lv:0};const summer=mass(paint());
        s.landWeather={lv:2,kind:'snow',days:2};const snow=paint(),storm=mass(snow);
        const centers={craterlake:[.50,.63],tianchi:[.50,.68],moraine:[.49,.69],ds_377:[.49,.60],ds_650:[.51,.45]};
        const pond=centers[id],center=pond?snow[4*(Math.floor(12+m.height*pond[1])*canvas.width+Math.floor(16+m.width*pond[0]))+3]:0;
        if(storm<1000||center>3||summer>=winter)problems.push([id,'수관·바위의 계절 눈과 열린 물가',winter,summer,storm,center]);
        frost.push({id,winter,summer,storm,center});
      }
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      const gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
      return {profiles:identity.size,seasonal,coasts,resolutions,gpu,frost,cycles,mangroveEdge,problems};
    },process.env.NATURE_SURF_SEQUENCE==='1');
    fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'weather-check.json'),JSON.stringify({report,errors},null,2));
    console.log(JSON.stringify({profiles:report.profiles,coasts:report.coasts,problems:report.problems,errors}));
    assert.deepEqual(errors,[]);assert.deepEqual(report.problems,[]);assert(report.coasts.length>=35);
    if(software)assert.match(report.gpu,/swiftshader/i);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
