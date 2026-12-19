/* 탐험 지도에서만 쓰는 건축물 주변 풍경과 같은 자리 전후 비교. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..'),label=process.argv[2]||'test';
const out=path.join(root,'artifacts/ruin-fit-20261220',label);
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   args:['--allow-file-access-from-files','--no-sandbox','--enable-unsafe-swiftshader',label==='test'?'--use-gl=swiftshader':'--use-angle=d3d11','--ignore-gpu-blocklist']});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:810}}),errors=[];
  p.setDefaultTimeout(180000);
  p.on('requestfailed',r=>{if(r.failure().errorText!=='net::ERR_ABORTED')console.log('불러오기 실패',r.failure(),decodeURIComponent(r.url()).slice(-140));});
  p.on('pageerror',e=>errors.push(e.stack));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.addInitScript(()=>requestAnimationFrame=()=>0);
  await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
  const sites=await p.evaluate(async()=>{
   await G.Game.ensureGeo();await G.TerrainArt.ready;
   const s=G.Game.state=G.State.newGame({name:'발견 지도 확인',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},
     st:{str:60,int:60,mar:60,cha:60},sk:Object.fromEntries(G.SKILLS.map(x=>[x.id,1])),lg:G.LANGS.map(()=>1),diff:'normal'});
   Object.assign(s.settings,{res:1,music:0,sound:0,autosave:false});s.flags.prologue=true;s.date={y:1480,m:5,d:15};
   s.fleet.ships=[G.R.newShip('caravel')];s.fleet.crew=60;s.fleet.food=2000;s.fleet.water=2000;
   G.State.save=()=>{};G.Rain.weather=()=>({cloud:0,storm:0});G.UI.toast=()=>{};
   const di=G.DiscoveryIcon,list=G.DISCOVERIES.filter(d=>d.cat==='ruin'&&d.how==='land');
   await di.preload(list.filter(d=>di.isMapLandmark(d)));
   return list.map(d=>{
    const pos=di.position(d),t=G.Terrain.sample(...pos),r=G.RUIN_MODELS[d.id]||G.RUIN_ADDITIONS[d.id];
    return {id:d.id,name:d.name,desc:d.desc,cat:d.cat,city:d.city,year:d.built,how:d.how,legend:d.legend,natural:d.natural,
     future:!!(G.Disc.isFuture(d)||d.alwaysMirage||d.mirage50||d.mirageFrom),pos,origin:[d.lon,d.lat],key:di.key(d),type:r?.[8],biome:t.biome,
     elevation:Math.round(t.elevation),dist:+(G.Geo.sdf(...pos)/G.Geo.TEX_PER_DEG).toFixed(3),land:G.Terrain.landClass(...pos),tree:G.Terrain.species(...pos).form};
   });
  });
  fs.writeFileSync(path.join(out,'inventory.json'),JSON.stringify(sites,null,2));console.log('육상 유적',sites.length);
  const views=[];
  if(label==='test'){
   const result=await p.evaluate(()=>{
    const di=G.DiscoveryIcon,a=G.TerrainArt,S=G.RuinSetting;
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
    c.width=c.height=768;
    const errors=[],seen=new Set(),missing=new Set(),sprite=a.sprite;
    for(const atlas of [G.RUIN_DETAILS,G.RUIN_GROUNDS]){
     for(const [id,,,w,h] of atlas.parts){
      ctx.clearRect(0,0,w,h);
      if(!sprite(ctx,id,0,0,w,h))missing.add(id);
      const data=ctx.getImageData(0,0,w,h).data;
      let hash=0,ink=0,edge=0;
      for(let i=3;i<data.length;i+=4){
       const k=i>>2;
       if(data[i]>48){
        ink++;
        if(k%w===0||k%w===w-1||k<w||k>=w*(h-1))edge++;
       }
       hash=Math.imul(hash^data[i],16777619);
      }
      if(edge||ink<1000||seen.has(hash))errors.push([id,ink,edge]);
      seen.add(hash);
     }
    }
    const list=G.DISCOVERIES.filter(d=>d.cat==='ruin'&&d.how==='land'),live=list.filter(S.applies);
    let samples=0,details=0,relocated=0,draws=0,frames=0,repaints=0;
    const excluded=list.filter(d=>!S.applies(d)&&!G.Disc.isFuture(d)&&!(d.mirage50||d.alwaysMirage||d.mirageFrom)).map(d=>d.id);
    if(di.visible().some(d=>live.includes(d)))errors.push('발견 전 노출');
    a.sprite=function(c,id,...args){draws++;const ok=sprite(c,id,...args);if(!ok)missing.add(id);return ok;};
    try{
     for(const d of list){
      const fixed=[d.lon,d.lat,...di.position(d)],chart=di.layout(d,1,0,26);
      if(chart.metrics.site)errors.push([d.id,'해도에 주변 장식']);
      if(!S.applies(d))continue;
      if(d.mirage50||d.alwaysMirage||d.mirageFrom||G.Disc.isFuture(d))errors.push([d.id,'신기루']);
      for(const z of [110,220,450,700]){
       const v=di.layout(d,1.15,z),m=v.metrics,s=m.site;
       if(!s){errors.push([d.id,'터 누락']);continue;}
       const x=384+m.left+m.width*.5,y=384+m.top+m.height*.6;
       if(!di.at([d],()=>[384,384],x,y,1.15,z))errors.push([d.id,'선택']);
       if(di.at([d],()=>[384,384],x-m.width*.8,y,1.15,z))errors.push([d.id,'장식 선택']);
       if(z===700){
        if(s.detail)details++;
        if(s.dx||s.dy)relocated++;
        if(['qeswachaka','ds_329','ds_678'].includes(d.id)&&(s.dx||s.dy))errors.push([d.id,'물 위 이동']);
       }
       ctx.clearRect(0,0,c.width,c.height);
       const opts={zoom:z,scale:1.15,layout:v};
       di.draw(ctx,d,384,384,opts);
       const prev=draws;
       di.draw(ctx,d,384,384,opts);
       if(draws!==prev)errors.push([d.id,'같은 배율에서 재합성']);
       if(z===700){
        const pix=ctx.getImageData(x-15,y-15,30,30).data;
        if(!pix.some((v,i)=>i%4===3&&v>64))errors.push([d.id,'빈 본체']);
       }
       samples++;
      }
      if(JSON.stringify(fixed)!==JSON.stringify([d.lon,d.lat,...di.position(d)]))errors.push([d.id,'좌표 변경']);
     }
     for(const id of ['angkor','seokguram','giza','machupicchu','stonehenge']){
      const d=G.DISC[id],at=()=>[384,384];
      let width=0;
      for(let z=110;z<=700;z+=5){
       const v=di.screen(d,at,1.15,z,0,[0,0,768,768]),m=v.metrics;
       if(m.width<width||!di.at([d],at,384+m.left+m.width/2,384+m.top+m.height/2,1.15,z))errors.push([id,z,'확대']);
       width=m.width;
       const prev=draws;
       di.draw(ctx,d,384,384,{scale:1.15,zoom:z,zooming:z<700,layout:v});
       if(prev!==draws)repaints++;
       frames++;
      }
     }
    }finally{a.sprite=sprite;}
    return {targets:live.length,samples,excluded,details,relocated,frames,repaints,tiles:seen.size,missing:[...missing],errors};
   });
   fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({...result,browserErrors:errors},null,2));
   console.log(JSON.stringify(result).slice(0,1500));
   assert.deepEqual(result.missing,[]);assert.deepEqual(result.errors,[]);
   assert.equal(result.details,8);assert.equal(result.tiles,56);assert.ok(result.targets>300);
   assert.ok(result.repaints<result.frames/5);
   assert.deepEqual(errors,[]);
  }
  if(label!=='test'){
   const ids=(process.env.VIEWS||'angkor giza machupicchu stonehenge tikal petra chichen borobudur persepolis mycenae seokguram tajmahal bulguksa rila himeji muryeong ds_678 ishtar qeswachaka tiwanaku angkorthom stave delphi shibam').split(' ');
   await p.evaluate(async ids=>{
    const s=G.Game.state;
    for(const id of ids)s.disc[id]={found:true,me:true};
    Object.assign(G.FX.terrainWorld,{chunkBudgetMs:140,forestPaintBudgetMs:140});await G.Game.go('land',{from:0});
   },ids);
   await p.waitForTimeout(300);
   for(const id of ids){
    if(!sites.some(d=>d.id===id&&d.key)){console.log('제외',id);continue;}
    const row=await p.evaluate(async({id,zoom})=>{
      const di=G.DiscoveryIcon,s=G.Game.state,st=G.Scenes.land.runtime(),d=G.DISC[id],[x,y]=di.position(d);
      await di.preload([d]);
      const shift=[-188,185,-163,163].find(k=>G.Geo.sdf(x+k/zoom,y)>0&&!G.Terrain.isLake(x+k/zoom,y))||-188;
      s.loc.lon=x+shift/zoom;s.loc.lat=y;
      Object.assign(st.cam,{lon:s.loc.lon,lat:y,zoom,zoomT:0});
      Object.assign(st,{t:24,busy:1,paused:true,dayAcc:-1e6});G.Scenes.land.refreshHud?.();G.Game.renderer.invalidate();
      const raw=di.draw;let spot,center;
      di.draw=function(c,site,u,v,opts){
        if(site===d&&G.Img.get(di.key(d))){
          const m=opts.layout.metrics;
          spot=[u,v,m.width];center=[u+m.left+m.width/2,v+(m.top+m.base)/2];
        }
        return raw.apply(this,arguments);
      };
      try{
        for(let i=0;i<100;i++){
          spot=null;st.rframe=2;st.t=24;G.Game.scene.update(.016);
          if(i>=5&&spot&&!G.TerrainArt.stats().pendingChunks&&!G.Img.busy())break;
          if(i%2===1)await new Promise(r=>setTimeout(r,5));
        }
      }finally{di.draw=raw;}
      return {id,name:d.name,zoom,spot,center,pending:G.TerrainArt.stats().pendingChunks};
    },{id,zoom:Number(process.env.ZOOM)||635});
    await p.waitForFunction(()=>!G.Img.busy(),null,{polling:60});
    assert.deepEqual(await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
    assert.deepEqual(errors,[]);assert.equal(row.pending,0);assert.ok(row.spot,id);
    await p.screenshot({path:path.join(out,id+'.png')});
    console.log(id,row.spot);views.push(row);
    fs.writeFileSync(path.join(out,'views.json'),JSON.stringify(views,null,2));
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
