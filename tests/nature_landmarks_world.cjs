/* 게임 지형에서 모든 자연 모형과 시야별 접지를 확인한다. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
const out=process.env.OUT||path.join(root,'artifacts/nature-landmarks-20261127');
fs.mkdirSync(out,{recursive:true});

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.setDefaultTimeout(180000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>requestAnimationFrame=()=>0);
    await page.goto((process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : pathToFileURL(path.join(root,'index.html')).href),{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>document.fonts.ready);
    const report=await page.evaluate(async()=>{
      await G.Game.ensureGeo();
      const sk=Object.fromEntries(G.SKILLS.map(d=>[d.id,1]));
      const s=G.Game.state=G.State.newGame({name:'자연 유적 위치 시험',nation:'PT',job:'explorer',age:24,
        birth:{m:4,d:12},st:{str:60,int:60,mar:60,cha:60},sk,lg:G.LANGS.map(()=>1),diff:'normal'});
      s.flags.prologue=true;s.settings.res=.65;s.settings.sound=0;s.settings.music=0;
      s.date={y:1650,m:5,d:15};s.fleet.ships=[G.R.newShip('caravel')];
      s.fleet.crew=60;s.fleet.food=2000;s.fleet.water=2000;
      s.known=[];G.State.save=()=>{};G.Rain.weather=()=>({cloud:0,storm:0});G.UI.toast=()=>{};
      await G.TerrainArt.ready;
      const marks=G.NATURE_LANDMARKS,icon=G.DiscoveryIcon;
      const rows=G.DISCOVERIES.filter(d=>d.cat==='nature'||d.natural);
      const byAsset=new Set(Object.values(marks).map(r=>r[0]));
      await Promise.all([...byAsset].map(key=>G.Img.load(key)));
      const problems=[],checks=[],moves=[],times=[];
      const volcanoChecks=[];
      function volcanic(d,view,zoom,chart){
        const site=G.LANDSCAPE_CRATERS[d.id]||G.volcanoSite(G.LANDSCAPE_VOLCANOES[d.id]);
        const m=view.metrics, max=G.FX.groundDisaster.volcano.maxRadius;
        const z=zoom||chart;
        const at=(lon,lat)=>[800+G.Geo.wrapLon(lon-view.point[0])*z,450-(lat-view.point[1])*z];
        const selected=icon.at([d],at,800+(m.left+m.right)/2,450+(m.top+m.base)/2,1.15,zoom,chart)===d;
        const ok=!!site&&view.point[0]===site.lon&&view.point[1]===site.lat&&G.Geo.isLand(...view.point)&&
          Number.isFinite(m.radius)&&m.radius>0&&m.radius<=max&&m.width<=max*2.5&&m.left<0&&m.right>0&&m.base>m.top&&selected;
        volcanoChecks.push({id:d.id,site:site&&site.id,zoom,point:view.point,radius:m.radius,selected,ok});return ok;
      }
      let sea=0,land=0,markers=0;
      for(const d of rows){
        const r=marks[d.id];
        if(!r||!icon.isMapLandmark(d)){problems.push([d.id,'누락']);continue;}
        const im=G.Img.get(r[0]);
        if(!im||r[1]+r[3]>im.width||r[2]+r[4]>im.height)problems.push([d.id,'그림 범위']);
        const original=[d.lon,d.lat];
        const wide=icon.layout(d,1,110),close=icon.layout(d,1.15,330);
        if(!wide.volcano&&!close.volcano&&!wide.hidden&&!wide.marker&&!close.marker&&
            (wide.point.join()!==close.point.join()||Math.abs(close.metrics.width-3*wide.metrics.width)>.001))
          problems.push([d.id,'항해·탐험 지면 배율',wide.metrics.width,close.metrics.width]);
        if(d.how==='sea'||d.how==='special'){
          const view=icon.layout(d,1,110);
          const site=G.Terrain.formationFor(d.id);
          const shore=G.Geo.sdf(...view.point)/G.Geo.TEX_PER_DEG;
          let waterPoint=view.point.join()===original.join();
          if(site)waterPoint=(site.headland?Math.abs(shore)<.025:shore<0)&&view.formationSprite===G.TerrainArt.formationId(site);
          else if(view.ground)waterPoint=Math.abs(G.Geo.baseSdf(...view.point)/G.Geo.TEX_PER_DEG)<.032&&
            G.Geo.dist(...original,...view.point)<=(d.r||.7)&&G.Terrain.coastAt(...view.point).id===d.id;
          if(view.volcano?!volcanic(d,view,110):(!waterPoint||view.marker||view.hidden))problems.push([d.id,'수상 위치']);
          if(d.lon!==original[0]||d.lat!==original[1])problems.push([d.id,'발견 좌표 변경']);
          sea++;
          continue;
        }
        land++;
        if(!G.NatureLandmark.bakedPoint(d,r))problems.push([d.id,'접지 사전 계산 누락']);
        const started=performance.now();
        const base=icon.layout(d,1.15,110);
        times.push(performance.now()-started);
        const move=Math.hypot(G.Geo.wrapLon(base.point[0]-d.lon),base.point[1]-d.lat);
        if(move>.01)moves.push({id:d.id,name:d.name,move,from:original,to:base.point});
        for(const [zoom,chart] of [[80,0],[110,0],[290,0],[560,0],[0,100],[0,4]]){
          const view=icon.layout(d,1.15,zoom,chart);
          if(view.marker)markers++;
          let ok;
          if(view.volcano)ok=volcanic(d,view,zoom,chart);
          else if(view.formationSprite)ok=G.TerrainArt.metrics(view.formationSprite,view.metrics.width)&&G.Geo.isLand(...view.point);
          else if(view.ground)ok=d.id==='siwa'?G.Terrain.oasisDistance(...view.point)<0:G.Terrain.coastAt(...view.point).id===d.id;
          else ok=!view.hidden&&G.NatureLandmark.verify(view.point,r,view.marker?0:view.metrics.width,zoom||chart);
          if(!ok)problems.push([d.id,zoom||chart,view.point,view.metrics.width,G.Geo.sdf(view.point[0],view.point[1])]);
          checks.push(ok);
        }
        if(d.lon!==original[0]||d.lat!==original[1])problems.push([d.id,'발견 좌표 변경']);
      }
      const initiallyHidden=!icon.visible().some(d=>d.id==='ds_397');
      for(const [sprite,edges] of Object.entries(G.LANDSCAPE_WATERLINES)){
        const site=G.LANDSCAPE_FORMATIONS.find(f=>G.TerrainArt.formationId(f)===sprite),d=G.DISC[site.discovery];
        const surf=G.FX.shoreSurf.sites[sprite];
        if(icon.visible().includes(d)||!site.afterDiscovery)problems.push([d.id,'발견 전 해안 외관']);
        for(const zoom of [80,330,700]){
          const view=icon.layout(d,1,zoom),m=view.metrics;
          if(view.formationSprite!==sprite)problems.push([d.id,'물가 원화 누락',zoom]);
          for(const edge of edges){
            for(let j=2;j<edge.length;j++){
              const u=edge[0]+(edge[1]-edge[0])*(j-2)/(edge.length-3);
              for(const offset of [-surf.band*.33,surf.reach+surf.band]){
                const lon=view.point[0]+(m.left+u*m.width)/zoom;
                const lat=view.point[1]-(m.top+edge[j]*m.height+offset*m.width)/zoom;
                if(G.Geo.isLand(lon,lat))problems.push([d.id,'육지 위 물결',zoom,u,offset]);
              }
            }
          }
        }
        const c=document.createElement('canvas');c.width=320;c.height=240;
        const ctx=c.getContext('2d',{willReadFrequently:true}),m=G.TerrainArt.metrics(sprite,240);
        function foam(t){
          ctx.clearRect(0,0,c.width,c.height);
          G.TerrainArt.drawCoastalSurf(ctx,sprite,[24,12,240,m.height],t);
          return ctx.getImageData(0,0,c.width,c.height).data;
        }
        const first=foam(0),last=foam(G.FX.terrainCoast.swashSeconds),half=foam(G.FX.terrainCoast.swashSeconds/2);
        if(!first.some((v,i)=>i%4===3&&Math.abs(v-half[i])>12)||first.some((v,i)=>Math.abs(v-last[i])>2))
          problems.push([d.id,'파도 왕복 또는 이음새']);
      }
      // 원화에서 바위 다섯 개가 물에 닿는 자리. 확대가 상한에 닿아도 육지로 올라오지 않는다.
      const bay=G.DISC.halong;
      for(const zoom of [80,220,450,700]){
        const view=icon.layout(bay,1,zoom),m=view.metrics;
        for(const [x,y] of [[.16,.74],[.56,.54],[.89,.75],[.39,.96],[.69,.96]]){
          const lon=view.point[0]+(m.left+m.width*x)/zoom,lat=view.point[1]-(m.top+m.height*y)/zoom;
          if(G.Geo.sdf(lon,lat)>=0)problems.push([bay.id,'물 밖의 바위',zoom,lon,lat]);
        }
      }
      if(!icon.layout(bay,1,0,90).formationSprite)problems.push([bay.id,'해도 바위섬']);
      for(const id of ['halong','phangnga']){
        const view=icon.layout(G.DISC[id],1,330),sprite=view.formationSprite;
        const look=G.FX.karstBays,site=look.sites[sprite],m=view.metrics;
        for(const foot of site.water){
          for(const side of [-1,0,1]){
            const lon=view.point[0]+(m.left+m.width*(foot[0]+side*foot[2]*1.31))/330;
            const lat=view.point[1]-(m.top+m.height*(foot[1]+side*foot[3]+look.reach))/330;
            if(G.Geo.isLand(lon,lat))problems.push([id,'육지에 걸친 잔물결',foot,side]);
          }
        }
        const c=document.createElement('canvas');c.width=320;c.height=220;
        const ctx=c.getContext('2d'),paint=t=>{
          ctx.clearRect(0,0,c.width,c.height);
          G.TerrainArt.drawFormation(ctx,sprite,40,40,240,120,t);
          return [ctx.getImageData(20,60,280,85).data,ctx.getImageData(65,160,190,22).data];
        };
        const before=paint(1),after=paint(2);
        if(before.some((area,i)=>!area.some((v,j)=>Math.abs(v-after[i][j])>12)))
          problems.push([id,'안개·수면의 시간 변화']);
        const loop=paint(1+look.mistSeconds);
        if(before.some((area,i)=>area.some((v,j)=>Math.abs(v-loop[i][j])>2)))
          problems.push([id,'안개·수면의 반복 이음새']);
      }
      const phangnga=G.DISC.phangnga;
      for(const zoom of [80,220,450,700]){
        const view=icon.layout(phangnga,1,zoom),m=view.metrics;
        for(const [x,y] of [[.20,.96],[.57,.85],[.69,.88],[.86,.99]]){
          if(G.Geo.isLand(view.point[0]+(m.left+m.width*x)/zoom,view.point[1]-(m.top+m.height*y)/zoom))
            problems.push([phangnga.id,'물 밖의 바위',zoom,x,y]);
        }
      }
      const halla=G.Disc.position(G.DISC.ds_380),summit=icon.layout(G.DISC.ds_380,1,700).point;
      // 게임 해안선을 따라 제주 본섬만 채워 구한 면적 중심(동경 126.6441°, 북위 33.3894°).
      if(Math.hypot(halla.lon-126.6441,halla.lat-33.3894)>.005||halla.lon!==summit[0]||halla.lat!==summit[1])
        problems.push(['ds_380','제주도 중앙의 조사 위치와 정상',halla,summit]);
      const ruler=(lon,lat)=>[800+G.Geo.wrapLon(lon-6.865)*420,450-(lat-45.83278)*420];
      const mont=G.DISC.ds_400, mounted=icon.layout(mont,1.15,420), p=ruler(...mounted.point), m=mounted.metrics;
      const selectable=icon.at([mont],ruler,p[0]+(m.left+m.right)/2,p[1]+(m.top+m.base)/2,1.15,420)===mont;
      times.sort((a,b)=>a-b);
      return {count:rows.length,blender:Object.values(marks).filter(r=>r[8]==='blender').length,atlases:byAsset.size,
        baked:Object.keys(G.NATURE_FOOTINGS||{}).length,
        land,sea,checks:checks.length,markers,initiallyHidden,selectable,problems,volcanoChecks,
        coldMs:{median:times[Math.floor(times.length/2)],max:times[times.length-1]},
        moves:moves.sort((a,b)=>b.move-a.move).slice(0,20)};
    });
    fs.writeFileSync(path.join(out,'ground-audit.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify({...report,moves:report.moves.slice(0,8)}));
    assert.deepEqual(report.problems,[]);
    assert(report.initiallyHidden&&report.selectable);
    assert.equal(report.count,223);
    assert.equal(report.baked,report.land,'처음 표시할 때 지형을 다시 검사하지 않아야 한다');

    const captures=[];
    for(const [scene,id,from,zoom,filename] of [
      ['land','ds_397',38,110,'causeway-base'],['land','ds_397',38,510,'causeway-close'],
      ['land','ds_388',0,450,'victoria-close'],['land','ds_378',190,450,'baekdu-close'],
      ['land','ds_400',0,420,'mont-blanc-close'],['land','niagara',0,330,'niagara-close'],
      ['land','halong',0,560,'halong-land'],['sea','ds_396',38,420,'fjord-sea'],
      ['sea','phuket',38,300,'phuket-sea'],['sea','halong',0,560,'halong-sea']]){
      const shot=await page.evaluate(async({scene,id,from,zoom})=>{
        const s=G.Game.state,d=G.DISC[id],icon=G.DiscoveryIcon;
        s.disc[id]={found:true,me:true};
        await new Promise(resolve=>setTimeout(resolve,255));
        if(G.Game.sceneName!==scene){
          if(scene==='land')G.Game.go('land',{from});
          else{s.loc={mode:'sea',lon:d.lon,lat:d.lat,heading:0};G.Game.go('sea',{fresh:true});}
        }
        const st=G.Scenes[scene].runtime(), view=icon.layout(d,scene==='land'?1.15:1,zoom);
        const [lon,lat]=view.point;
        let actor=scene==='sea'?G.Nav.nearestSea(lon-140/zoom,lat-70/zoom,18):null;
        if(!actor)actor=[lon-140/zoom,lat-70/zoom];
        s.loc.lon=actor[0];s.loc.lat=actor[1];
        st.cam.lon=lon;st.cam.lat=lat+G.Terrain.lift(lon,lat);st.cam.zoom=zoom;st.cam.zoomT=0;
        st.t=25;st.paused=true;st.busy=1;st.dayAcc=-1e6;
        if(scene==='sea')st.npcs=[];
        if(!view.volcano&&!view.formationSprite&&!view.ground)await G.Img.load(icon.key(d));
        G.Game.renderer.invalidate();
        const draw=icon.draw;
        let drawn=0, mark, center;
        icon.draw=function(ctx,site,x,y,opts){
          const result=draw.call(this,ctx,site,x,y,opts);
          if(site===d&&opts.layout&&(view.volcano||view.ground||view.formationSprite||G.Img.get(icon.key(d)))){
            drawn++;mark=result;center=[x+(mark.left+mark.right)/2,y+(mark.top+mark.base)/2];
          }
          return result;
        };
        function frame(){st.rframe=5;G.Game.scene.update(0);}
        try{for(let i=0;i<13;i++)frame();}finally{icon.draw=draw;}
        const labels=[];
        if(id==='halong'&&center){
          const proto=CanvasRenderingContext2D.prototype,text=proto.fillText,catcher=document.querySelector('.mapcatch');
          const box=G.Game.canvases().overlay.getBoundingClientRect();
          try{
            proto.fillText=function(value,...args){if(String(value).includes(d.name))labels[labels.length-1]++;return text.call(this,value,...args);};
            for(const event of ['mouseleave','mousemove','mouseleave']){
              catcher.dispatchEvent(new MouseEvent(event,{clientX:box.x+center[0]*box.width/G.Viewport.width,clientY:box.y+center[1]*box.height/G.Viewport.height}));
              labels.push(0);frame();
            }
          }finally{proto.fillText=text;}
        }
        return {id,name:d.name,scene,zoom,drawn,width:mark?.width,marker:view.marker||false,labels};
      },{scene,id,from,zoom});
      assert(shot.drawn>0,filename);
      if(id==='halong')assert.deepEqual(shot.labels,[0,1,0],filename+' 이름표');
      captures.push(shot);
      await page.waitForFunction(()=>!G.Img.busy());
      assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k])),[]);
      await page.screenshot({path:path.join(out,filename+'.png')});
    }
    const chart=await page.evaluate(()=>{
      const node=document.createElement('div');
      node.style.cssText='position:fixed;inset:20px;background:#e2cda0;z-index:20000';
      document.body.append(node);
      G.ChartView.mount(node,{center:[-6.51,55.24],span:8,w:1150,h:610});
      return !!node.querySelector('.cv-map');
    });
    assert(chart);
    await page.waitForFunction(()=>!G.Img.busy());
    assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k])),[]);
    await page.screenshot({path:path.join(out,'causeway-chart.png')});
    const chartLabels=await page.evaluate(()=>{
      const cv=document.querySelector('.cv-map'),chart=cv.closest('.chartview')._cv,ctx=cv.getContext('2d');
      const d=G.DISC.halong,site=G.Terrain.formationFor(d.id);
      Object.assign(chart.view,{lon:site.lon,lat:site.lat,span:8});
      const text=ctx.fillText,draw=G.DiscoveryIcon.draw,labels=[];
      let target;
      ctx.fillText=function(value,...args){if(value===d.name)labels[labels.length-1]++;return text.call(this,value,...args);};
      G.DiscoveryIcon.draw=function(c,place,x,y,opts){
        const m=draw.apply(this,arguments);
        if(place===d)target=[x+(m.left+m.right)/2,y+(m.top+m.base)/2];
        return m;
      };
      try{
        labels.push(0);chart.redraw();
        const box=cv.getBoundingClientRect();
        labels.push(0);cv.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,
          clientX:box.x+target[0]*box.width/cv.width,clientY:box.y+target[1]*box.height/cv.height}));
        labels.push(0);cv.dispatchEvent(new MouseEvent('mouseleave'));
        return labels;
      }finally{ctx.fillText=text;G.DiscoveryIcon.draw=draw;}
    });
    assert.deepEqual(chartLabels,[0,1,0]);
    fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({report,captures,chartLabels,errors},null,2));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
