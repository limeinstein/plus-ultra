/* 파일판의 발견 전 지도에서 동작을 확인한다. 도감·발견 장면은 게임 본래 판만 그려야 한다. */
'use strict';
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..'), out=path.join(root,'artifacts/fauna-map-20261220');
const movie=Number(process.env.MAP_MOVIE||0),frames=movie?path.join(out,'frames'):out;
const shots={
  cheetah:[.8,1.57],panda:[.86,2.5,3.74],lion:[1,2.18],kangaroo:[1.22],
  shiri:[2.4],piranha:[2.4],boto:[.96,1.9,2.62],baikalseal:[2.06],electriceel:[2.04],
  ds_487:[1.99],morpho:[3.08],ds_518:[2.41],hercules:[.96,2.48,3.65],
  dolphin:[1.82,2.47],ds_803:[1.85,2.38],ds_801:[2.04,3.71],humpback:[2.06],clownfish:[2,4],f_bluefin:[1.84,4]
};
(async()=>{
  fs.mkdirSync(frames,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files','--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    async function ready(){
      await page.waitForFunction(()=>!G.Img.busy(),null,{polling:80,timeout:90000});
      const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
      assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
    }
    async function open(name){
      await page.goto(pathToFileURL(path.join(root,name+'.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.G?.DISC?.lion && (location.href.endsWith('catalog.html')||G.Game?.sceneName==='title'),null,{polling:100,timeout:120000});
      await ready();
      await page.evaluate(async()=>{
        if(G.FaunaReel || G.FX.faunaReel)throw Error('발견 장면에 지도 연출이 연결됨');
        for(const id of ['lion','panda','parrot','morpho','clownfish','dolphin']){
          const d=G.DISC[id],L=await G.Reel.load(G.Reel.key(d));
          const c=document.createElement('canvas'),ref=document.createElement('canvas');
          c.width=ref.width=576;c.height=ref.height=256;document.body.append(c);
          const old=window.requestAnimationFrame;
          let tick;
          window.requestAnimationFrame=f=>{tick=f;return 0;};
          try{
            const p=G.Reel.play(c,L,{disc:d,ms:5000});tick(0);
            for(const i of [0,Math.floor(L.n/3),L.n-1]){
              if(i)tick(5000*i/(L.n-1));
              ref.getContext('2d').drawImage(L.img,(i%6)*L.cw+.5,Math.floor(i/6)*L.ch+.5,L.cw-1,L.ch-1,0,0,576,256);
              if(c.toDataURL()!==ref.toDataURL())throw Error('원래 판과 불일치 '+id+' '+i);
            }
            await p.done;c.remove();
          }finally{window.requestAnimationFrame=old;}
        }
      });
      await ready();console.log(name,'기존 6열 재생판 6종의 처음·중간·끝 일치');
    }
    await open('index');
    await page.evaluate(async()=>{
      G.Scenes.title.exit();await G.Loader.hide();G.UI.clearScreen();
      const s=G.Game.state=G.State.newGame({name:'관찰',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      s.settings.res=.35;s.flags.prologue=true;
      await G.Game.ensureGeo();await G.Game.prepareRenderer();G.Game.fit();
      const was=G.PREFER_GIF;G.PREFER_GIF=true;
      try{
        const d=G.DISC.dolphin, report=G.Scenes.discoveryShow(d);
        const pic=report.top.querySelector('img.rv-gif');
        if(!pic||report.top.querySelector('canvas')||!pic.src.includes('dolphin.gif'))throw Error('원본 GIF');
        await pic.decode();await report.close();
      }finally{G.PREFER_GIF=was;}
      await G.WaterSplash.preload(['emerge','dive']);
      await G.Img.preload(G.Img.list('animal-tracking/').filter(k=>/wild-|reel-(cover|marine|fish)|field-motion/.test(k)).map(k=>[k]));
    });
    console.log('원본 GIF 확인');
    await ready();
    const picked=process.env.MAP_SHOTS?process.env.MAP_SHOTS.split(','):Object.keys(shots);
    for(const mode of ['land','sea']){
      const ids=await page.evaluate(({mode,picked})=>picked.filter(id=>(G.DISC[id].how==='land')===(mode==='land')),{mode,picked});
      if(!ids.length)continue;
      await page.evaluate(async mode=>{
        const s=G.Game.state;
        if(mode==='sea')s.loc={mode:'sea',lon:-30,lat:0,heading:0};
        await G.Game.go(mode,mode==='land'?{from:0}:{fresh:true});
        const st=G.Scenes[mode].runtime();st.paused=true;st.busy=1;st.dayAcc=-1000;
        if(mode==='sea')st.npcs=[];
      },mode);
      await ready();
      for(const id of ids){
        const info=await page.evaluate(async({id,mode})=>{
          const A=G.AnimalTracking, D=G.DISC[id], p=A.position(D), s=G.Game.state, L=G.Scenes[mode], st=L.runtime();
          const land=mode==='land', fish=G.FishSchool.is(D), sky=land&&!G.AnimalEncounter.mode(D);
          const river=G.AnimalEncounter.mode(D)==='freshwater';
          const distance=fish ? 1.13 : sky ? .82 : river ? .95 : land ? 1.45 : 1.81;
          let start;
          const goal=land?G.Scenes.land.landPoint(p.lon,p.lat):[p.lon,p.lat];
          look:for(const dist of [distance,.91,.68,.45,.33,.25,.14])for(const a of [Math.PI,0,3.5,2.8,.42,-.42,2.2,-1,1.2,-1.9,1.8]){
            const from=[G.Geo.wrapLon(p.lon+dist*Math.cos(a)),p.lat+dist*Math.sin(a)];
            if(land?G.LandNav.clear(from,goal):[.2,.4,.6,.8,1].every(k=>G.Geo.sdf(p.lon+k*(from[0]-p.lon),p.lat+k*(from[1]-p.lat))<0)){
              start=from;break look;
            }
          }
          if(!start && !land)start=G.Nav.nearestSea(p.lon-distance,p.lat,6);
          if(!start)throw Error('시험 출발점 '+id);
          G.Disc.needMet=d=>d.id===id;G.Disc.built=G.Disc.opened=()=>true;
          delete s.disc[id];
          st.wildlifeCues={};st.wildlifeStamps=null;st.trail=[];st.busy=1;st.paused=true;
          s.loc.lon=st.cam.lon=start[0];s.loc.lat=st.cam.lat=start[1];st.cam.zoom=fish?170:land?Math.min(670,Math.max(216,195/G.Geo.dist(...start,...goal))):182;st.cam.zoomT=0;
          const skyFX=G.FX.wildlife.sky;
          if(G.Birds.isObservable(D)) {
            const key='effects/'+(G.Birds.isButterfly(D)?'butterflies/':'birds/')+id;
            if(G.Img.has(key))await G.Img.load(key);
          }
          const origin=sky?(2-(G.U.strHash(id)>>>0)/4294967296)*(G.Birds.isButterfly(D)?skyFX.flutter:skyFX.crossing):0;
          st.t=origin;G.Game.renderer.invalidate();
          for(let i=0;i<(land?400:6);i++){
            st.rframe=5;L.update(0);
            if(i>=6&&land&&!G.TerrainArt.stats().pendingChunks)break;
          }
          st.wildlifeCues={};st.rframe=5;L.update(0);
          const cue=st.wildlifeCues[id],visible=A.visible(mode,...start).map(d=>d.id);
          if(!visible.includes(id))throw Error('지도에 없음 '+id+' '+visible);
          if(land&&!sky&&!cue?.plan)throw Error('동선 없음 '+id);
          if(river){
            const points=cue.plan.run.path.legs.map(l=>l.a);
            if(!points.length || points.some(a=>!G.Terrain.isLake(...a) && !G.Hydro.isWater(G.Hydro.at(...a),...a)))throw Error('물길 밖 '+id);
          }
          return {start,origin,mode:land?G.AnimalEncounter.mode(D):fish?'school':'swim',tree:cue?.plan?.run?.tree,zoom:st.cam.zoom};
        },{id,mode});
        await ready();
        console.log(id,JSON.stringify(info));
        const duration={cheetah:2.27,lion:3.7,ds_487:3.41,ds_518:4.2,morpho:4.85,clownfish:3.4}[id]||4.7;
        const times=movie?Array.from({length:Math.ceil(movie*duration)},(_,i)=>i/movie):shots[id];
        for(const [j,t] of times.entries()){
          await page.evaluate(({mode,t})=>{
            const L=G.Scenes[mode],st=L.runtime();
            // 멈춤(2장 간격)과 대화(3장 간격)에서 모두 새로 그리는 프레임을 고른다.
            st.t=t;st.rframe=5;L.update(0);
          },{mode,t:info.origin+t});
          await ready();
          const tag=movie?String(j).padStart(3,'0'):String(Math.round(t*100));
          await page.screenshot({type:'jpeg',quality:94,path:path.join(frames,id+'-'+tag+'.jpg')});
        }
        const hidden=await page.evaluate(({id,mode})=>{
          const s=G.Game.state,d=G.DISC[id],c=document.createElement('canvas');c.width=c.height=300;
          s.disc[id]={me:true,found:14800101};
          const x=c.getContext('2d');
          G.AnimalTracking.drawOne(x,()=>[150,170],d,s.loc.lon,s.loc.lat,2,mode);
          const ok=!G.AnimalTracking.visible(mode,s.loc.lon,s.loc.lat).some(d=>d.id===id)&&!x.getImageData(0,0,300,300).data.some(Boolean);
          delete s.disc[id];return ok;
        },{id,mode});
        assert.equal(hidden,true);
      }
    }
    await ready();
    await open('catalog');
    console.log('그림 누락과 콘솔·페이지 오류 0건');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
