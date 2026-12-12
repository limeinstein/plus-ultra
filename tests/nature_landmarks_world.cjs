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
        // 칼데라 한가운데는 열린 바다다. 실제 화산벽을 가리켜 이름표를 확인한다.
        const ny=d.id==='santorini'?.20:.5;
        const selected=icon.at([d],at,800+m.left+m.width*.5,450+m.top+m.height*ny,1.15,zoom,chart)===d;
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
          if(site)waterPoint=(site.islandGrove?shore>0:site.headland?Math.abs(shore)<.025:shore<0)&&
            G.Geo.dist(...original,...view.point)<=(d.r||.7)&&view.formationSprite===G.TerrainArt.formationId(site);
          else if(view.seaSurface)waterPoint=shore<0&&G.Geo.dist(...original,...view.point)<=(d.r||.7);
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
          else if(view.formationSprite){
            const formation=G.Terrain.formationFor(d.id);
            ok=G.TerrainArt.metrics(view.formationSprite,view.metrics.width)&&(formation&&formation.lakeFront?
              G.Terrain.isLake(...view.point):G.Geo.isLand(...view.point));
            if(ok&&formation&&formation.lakeFront&&zoom){
              const m=view.metrics;
              ok=[[.34,.85],[.52,.74],[.70,.66],[.90,.55]].every(([u,v])=>G.Terrain.isLake(
                view.point[0]+(m.left+m.width*u)/zoom,view.point[1]-(m.top+m.height*v)/zoom));
            }
          }
          else if(view.marker&&G.Terrain.formationFor(d.id)?.lakeFront)ok=G.Terrain.isLake(...view.point)&&G.Geo.dist(...original,...view.point)<=d.r;
          else if(view.grove)ok=G.Terrain.biome(...view.point)===G.LANDSCAPE_GROVES[d.id].biome;
          else if(view.ground)ok=d.id==='siwa'?G.Terrain.oasisDistance(...view.point)<0:G.Terrain.coastAt(...view.point).id===d.id;
          else if(view.seaSurface){
            const q=G.Hydro.at(...view.point);
            const wet=view.seaSurface.kind==='lake'?G.Terrain.isLake(...view.point):
              view.seaSurface.kind==='estuary'?G.Geo.baseSdf(...view.point)<0:q&&q.signed<0;
            ok=wet&&G.Geo.dist(...original,...view.point)<=(d.r||.7);
          }
          else ok=!view.hidden&&G.NatureLandmark.verify(view.point,r,view.marker?0:view.metrics.width,zoom||chart);
          if(!ok)problems.push([d.id,zoom||chart,view.point,view.metrics.width,G.Geo.sdf(view.point[0],view.point[1])]);
          checks.push(ok);
        }
        if(d.lon!==original[0]||d.lat!==original[1])problems.push([d.id,'발견 좌표 변경']);
      }
      const initiallyHidden=!icon.visible().some(d=>d.id==='ds_397');
      // 같은 원본 화산을 한겨울·한여름·다시 겨울 순으로 그려, 설선과 분화구가 같은 자리에 있는지 본다.
      const coneCanvas=document.createElement('canvas');coneCanvas.width=300;coneCanvas.height=260;
      const cone=coneCanvas.getContext('2d',{willReadFrequently:true}),fuji=G.VolcanoArt.landmark('fuji',650);
      const coneCam={lon:fuji.lon,lat:fuji.lat,zoom:650},project=(lo,la)=>[150+G.Geo.wrapLon(lo-fuji.lon)*650,60-(la-fuji.lat)*650];
      const coneMetrics=G.VolcanoArt.metrics(fuji,G.VolcanoArt.radius(fuji,650)),mountSkin=G.VolcanoArt.skin(fuji);
      function conePixels(month){
        s.date.m=month;cone.clearRect(0,0,300,260);G.VolcanoArt.map(cone,coneCam,project);
        return cone.getImageData(0,0,300,260).data;
      }
      const winter=conePixels(1),summer=conePixels(7),winterAgain=conePixels(1);
      let light=0,shapeChange=0,seam=0;
      for(let i=0;i<winter.length;i+=4){
        if(winter[i+3]>120&&winter[i]>summer[i]+12)light++;
        shapeChange=Math.max(shapeChange,Math.abs(winter[i+3]-summer[i+3]));
        for(let k=0;k<4;k++)seam=Math.max(seam,Math.abs(winter[i+k]-winterAgain[i+k]));
      }
      const snowCheck={light,shapeChange,seam,ventOffset:[coneMetrics.left+coneMetrics.width*mountSkin.center[0],coneMetrics.top+coneMetrics.height*mountSkin.center[1]]};
      if(light<40||shapeChange>2||seam>1||snowCheck.ventOffset.some(v=>Math.abs(v)>.001))problems.push(['후지산의 계절 설선과 분화구',snowCheck]);
      const summitChecks=[];
      const volcanicArt=G.FX.groundDisaster.volcano;
      for(const [id,skin] of Object.entries({...volcanicArt.summitArt,...volcanicArt.nearbyArt})){
        const site=G.VolcanoArt.landmark(id,650)||G.volcanoSite(Number(id)),radius=G.VolcanoArt.radius(site,650);
        const m=G.VolcanoArt.metrics(site,radius),cam={lon:site.lon,lat:site.lat,zoom:650};
        // 같은 장면에서 이웃 화산을 캔버스 밖에 투영해 정상 원화 한 장의 색과 물선을 잰다.
        const onlySite=(lo,la)=>lo===site.lon&&la===site.lat?[140,70]:[-5000,-5000];
        function paint(month){
          s.date.m=month;cone.clearRect(0,0,300,260);G.VolcanoArt.map(cone,cam,onlySite);
          return cone.getImageData(0,0,300,260).data;
        }
        const a=paint(1),b=paint(7),vent=4*(70*300+140);
        let bright=0,silhouette=0;
        for(let i=0;i<a.length;i+=4){
          if(a[i+3]>128&&a[i]>b[i]+5)bright++;
          silhouette=Math.max(silhouette,Math.abs(a[i+3]-b[i+3]));
        }
        const offset=[m.left+m.width*skin.center[0],m.top+m.height*skin.center[1]];
        const entry={id,vent:a[vent+3],offset,bright,silhouette};summitChecks.push(entry);
        if(G.VolcanoArt.skin(site)!==skin||entry.vent<30||offset.some(n=>Math.abs(n)>.001)||silhouette>2||((skin.frost||skin.summerSprite)?bright<12:bright>0))
          problems.push([id,'분화구 접지·계절별 눈·투명 윤곽',entry]);
      }
      s.date.m=5;
      const fallingWater=[],lakeGlints=[];
      const localWaterIds=new Set([...Object.keys(G.LANDSCAPE_FALLS),...Object.keys(G.LANDSCAPE_POOL_LIGHTS)]);
      for(const id of [...localWaterIds].filter(id=>marks[id])){
        const area=marks[id],pic=G.Img.get(area[0]),width=240,height=Math.round(width*area[4]/area[3]);
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(pic,area[1],area[2],area[3],area[4],0,0,width,height);
        const form=ctx.getImageData(0,0,width,height).data;
        function water(t){
          ctx.clearRect(0,0,width,height);G.TerrainArt.drawLocalWater(ctx,id,0,0,width,height,t);
          return ctx.getImageData(0,0,width,height).data;
        }
        const a=water(2.1),b=water(2.5),fall=!!G.LANDSCAPE_FALLS[id];let motion=0,outside=0,wet=0,dryPixels=0;
        for(let i=3;i<a.length;i+=4){
          if(Math.abs(a[i]-b[i])>3)motion++;
          if(Math.max(a[i],b[i])<=8)continue;
          wet++;if(form[i]<24)outside++;
          if(!fall){
            const r=form[i-3],g=form[i-2],blue=form[i-1];
            if(id==='pinklake'?r<=g*1.1:blue<=r)dryPixels++;
          }
        }
        const row={id,motion,outside,wet,dryPixels};(fall?fallingWater:lakeGlints).push(row);
        if(motion<7||wet<12||outside>Math.max(2,wet*.015)||dryPixels>Math.max(2,wet*.035))
          problems.push([id,'폭포와 호수에서 실제 물 표면에만 보이는 움직임',row]);
      }
      const rockCycles=[];
      for(const [sprite,edges] of Object.entries(G.LANDSCAPE_WATERLINES)){
        const site=G.LANDSCAPE_FORMATIONS.find(f=>G.TerrainArt.formationId(f)===sprite),d=G.DISC[site.discovery];
        const surf=G.FX.shoreSurf.sites[sprite];
        if(icon.visible().includes(d)||!site.afterDiscovery)problems.push([d.id,'발견 전 해안 외관']);
        const zooms=d.id==='mapuavaea'?[80,330,G.FX.party.zoom.max,1600,G.FX.ship.zoom.max]:[80,330,700];
        for(const zoom of zooms){
          const view=icon.layout(d,1,zoom),m=view.metrics;
          if(view.formationSprite!==sprite)problems.push([d.id,'물가 원화 누락',zoom]);
          if(d.id==='mapuavaea'){
            const vent=G.FX.tongaBlowhole.vent,land=(u,v)=>G.Geo.isLand(
              site.lon+(m.left+u*m.width)/zoom,site.lat+G.Terrain.lift(site.lon,site.lat)-(m.top+v*m.height)/zoom);
            if(!land(...vent)||![.12,.30,.5,.70,.88].every(u=>land(u,.38)&&land(u,.52)))
              problems.push([d.id,'통가타푸에 붙은 분수구와 바위 뒷면',zoom]);
          }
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
        const measures=[],phase=G.Waves.shorePhase(site.lon,site.lat,0),period=G.FX.terrainCoast.swashSeconds;
        let touching=0,points=0;
        for(let step=0;step<=48;step++){
          const pixels=foam((2+step/48-phase)*period);
          let mass=0;for(let i=3;i<pixels.length;i+=4)mass+=pixels[i];
          measures.push(mass);
          if(step!==19)continue;
          // 원화의 바위·물 경계 양쪽에 포말이 닿는지, 지형마다 여덟 곳씩 잰다.
          for(const edge of edges)for(let n=1;n<=8;n++){
            const u=n/9,at=u*(edge.length-3),j=Math.floor(at),fraction=at-j;
            const x=Math.round(24+240*(edge[0]+(edge[1]-edge[0])*u));
            const y=Math.round(12+m.height*(edge[j+2]*(1-fraction)+edge[Math.min(j+3,edge.length-1)]*fraction));
            const a=(row)=>pixels[(row*c.width+x)*4+3]||0;
            if(Math.max(a(y-1),a(y))>5&&Math.max(a(y+1),a(y+2))>5)touching++;
            points++;
          }
        }
        const peak=Math.max(...measures),rest=Math.max(...measures.slice(42,45)),peakPhase=measures.indexOf(peak)/48;
        const largestStep=Math.max(...measures.slice(1).map((n,i)=>Math.abs(n-measures[i])))/Math.max(1,peak);
        const rocking={id:d.id,peak,rest,peakPhase,largestStep,touching,points};rockCycles.push(rocking);
        if(peak<2000||rest>0||peakPhase<.27||peakPhase>.48||largestStep>.31||touching<points*.40)
          problems.push([d.id,'실제 물선에 맞닿는 포말과 물러난 뒤의 쉼',rocking]);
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
        const ctx=c.getContext('2d',{willReadFrequently:true}),paint=t=>{
          ctx.clearRect(0,0,c.width,c.height);
          G.TerrainArt.drawFormation(ctx,sprite,40,40,240,120,t);
          return [ctx.getImageData(20,60,280,85).data,ctx.getImageData(65,160,190,22).data];
        };
        const coast=G.Terrain.formationFor(id),init=G.Waves.shorePhase(coast.lon,coast.lat,0);
        const at=phase=>(2+phase-init)*G.FX.terrainCoast.swashSeconds;
        const before=paint(at(.18)),after=paint(at(.41));
        if(before.some((area,i)=>!area.some((v,j)=>Math.abs(v-after[i][j])>12)))
          problems.push([id,'안개·수면의 시간 변화']);
        const loop=paint(at(.18)+look.mistSeconds);
        if(before.some((area,i)=>area.some((v,j)=>Math.abs(v-loop[i][j])>2)))
          problems.push([id,'안개·수면의 반복 이음새']);
        const mist=site.front.concat(site.back).map(b=>[b,b[4]]);
        try{
          mist.forEach(([b])=>{b[4]=0;});
          // 같은 바다색 위에서 눈에 보이는 차이를 잰다. 투명 경계의 숨은 RGB는 물막이 아니다.
          const all=t=>{
            paint(t);ctx.save();ctx.globalCompositeOperation='destination-over';
            ctx.fillStyle='#456e82';ctx.fillRect(0,0,c.width,c.height);ctx.restore();
            return ctx.getImageData(20,45,280,140).data;
          };
          const dry=all(at(.91)),off=all(null),rise=all(at(.40));
          let residue=0,wet=0;
          for(let j=0;j<dry.length;j++){residue=Math.max(residue,Math.abs(dry[j]-off[j]));if(Math.abs(rise[j]-off[j])>8)wet++;}
          if(residue>2||wet<30)problems.push([id,'바위 발치 물결의 밀물·쉼',residue,wet]);
        }finally{mist.forEach(([b,a])=>{b[4]=a;});}
      }
      const phangnga=G.DISC.phangnga;
      // 빈 하늘은 같은 사각형 안에서도 이름표를 띄우지 않고, 실제 봉우리와 섬을 가리키면 뜬다.
      for(const [id,rock,sky] of [['halong',[.565,.45],[.02,.035]],['phangnga',[.23,.63],[.53,.20]],
        ['matterhorn',[.51,.56],[.025,.02]],['ds_400',[.5,.63],[.02,.035]]]){
        const d=G.DISC[id],z=560,v=icon.layout(d,1,z),m=v.metrics;
        const project=(lon,lat)=>[800+G.Geo.wrapLon(lon-v.point[0])*z,450-(lat-v.point[1])*z];
        const pick=([x,y])=>icon.at([d],project,800+m.left+x*m.width,450+m.top+y*m.height,1,z,0,G.FX.natureLandmark.hoverMargin);
        if(pick(rock)!==d||pick(sky))problems.push([id,'지도 윤곽 안과 밖의 이름표',!!pick(rock),!!pick(sky)]);
      }
      for(const zoom of [80,220,450,700]){
        const view=icon.layout(phangnga,1,zoom),m=view.metrics;
        for(const [x,y] of [[.20,.96],[.57,.85],[.69,.88],[.86,.99]]){
          if(G.Geo.isLand(view.point[0]+(m.left+m.width*x)/zoom,view.point[1]-(m.top+m.height*y)/zoom))
            problems.push([phangnga.id,'물 밖의 바위',zoom,x,y]);
        }
      }
      const halla=G.Disc.position(G.DISC.ds_380),summit=icon.layout(G.DISC.ds_380,1,700).point;
      // 실제 해안에서 본섬에 이어진 칸만 세어 제주 중심을 다시 잰다. 가로 한 칸의 넓이는 위도에 따라 다르다.
      const west=125.9,south=32.9,step=.005,nx=330,ny=210,seen=new Uint8Array(nx*ny);
      const stack=[[Math.round((126.57-west)/step),Math.round((33.36-south)/step)]];
      let weight=0,lonSum=0,latSum=0,landCells=0;
      while(stack.length){
        const [x,y]=stack.pop(),i=y*nx+x;
        if(x<0||x>=nx||y<0||y>=ny||seen[i])continue;
        seen[i]=1;
        const lon=west+x*step,lat=south+y*step;
        if(!G.Geo.isLand(lon,lat))continue;
        const area=Math.cos(lat*Math.PI/180);
        lonSum+=lon*area;latSum+=lat*area;weight+=area;landCells++;
        stack.push([x-1,y],[x+1,y],[x,y-1],[x,y+1]);
      }
      const jejuCenter={lon:lonSum/weight,lat:latSum/weight,landCells};
      if(!landCells||Math.hypot(halla.lon-jejuCenter.lon,halla.lat-jejuCenter.lat)>step||halla.lon!==summit[0]||halla.lat!==summit[1])
        problems.push(['ds_380','제주도 중앙의 조사 위치와 정상',halla,summit,jejuCenter]);
      const ruler=(lon,lat)=>[800+G.Geo.wrapLon(lon-6.865)*420,450-(lat-45.83278)*420];
      const mont=G.DISC.ds_400, mounted=icon.layout(mont,1.15,420), p=ruler(...mounted.point), m=mounted.metrics;
      const selectable=icon.at([mont],ruler,p[0]+(m.left+m.right)/2,p[1]+(m.top+m.base)/2,1.15,420)===mont;
      times.sort((a,b)=>a-b);
      return {count:rows.length,blender:Object.values(marks).filter(r=>r[8]==='blender').length,atlases:byAsset.size,
        baked:Object.keys(G.NATURE_FOOTINGS||{}).length,
        land,sea,checks:checks.length,markers,initiallyHidden,selectable,problems,volcanoChecks,snowCheck,summitChecks,fallingWater,lakeGlints,rockCycles,jejuCenter,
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
      ['sea','phuket',38,300,'phuket-sea'],['sea','halong',0,560,'halong-sea'],
      ['land','mojave',0,700,'mojave-cactus']]){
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
        let cactus;
        if(id==='mojave'){
          // 같은 사막 경관을 선인장보다 앞·뒤에 놓아, 실제 줄기와 팔이 가리는 불투명 화소를 센다.
          const terrain=G.TerrainArt,foreground=terrain.withForeground,sc=G.Game.scene;
          const [x,y]=sc.toScreen(...view.point),m=view.metrics,w=Math.ceil(m.width),h=Math.ceil(m.height);
          function pixels(behindCactus){
            const cv=document.createElement('canvas');cv.width=w;cv.height=h;
            const ctx=cv.getContext('2d',{willReadFrequently:true});
            ctx.translate(-x-m.left,-y-m.top);
            if(!behindCactus)terrain.withForeground=(ctx,rect,foot,draw)=>foreground(ctx,rect,foot,draw,Infinity);
            try{icon.draw(ctx,d,x,y,{scale:1.15,layout:view,zoom,time:st.t});}
            finally{terrain.withForeground=foreground;}
            return ctx.getImageData(0,0,w,h).data;
          }
          const back=pixels(true),front=pixels(false);let trunk=0,clear=0;
          for(let i=3;i<front.length;i+=4)if(front[i]>210){
            if(back[i]<30)trunk++;else if(Math.abs(front[i]-back[i])<3)clear++;
          }
          cactus={trunk,clear};if(trunk<20||clear<trunk)throw Error('선인장 앞뒤가 뒤바뀜 '+JSON.stringify(cactus));
        }
        return {id,name:d.name,scene,zoom,drawn,width:mark?.width,marker:view.marker||false,labels,cactus};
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
