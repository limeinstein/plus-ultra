/* 파일판에서 미신 생물의 전용 그림, 발견 전후와 실제 탐험 지도의 가림을 확인한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const out = path.resolve(__dirname, '../artifacts/myth-20261220');
fs.mkdirSync(out,{recursive:true});
(async () => {
  const browser = await chromium.launch({channel:'chrome',
    args:['--allow-file-access-from-files','--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}});
    const errors = [];
    page.on('pageerror',e=>{errors.push(e.message); console.error(e);});
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text()); console.error(m.text());}});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.G?.Game?.sceneName==='title',null,{polling:100,timeout:120000});
    async function ready(){
      await page.waitForFunction(()=>!G.Img.busy(),null,{polling:80,timeout:90000});
      const missing = await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
      assert.deepEqual(missing,[]);
    }
    await page.evaluate(async()=>{
      G.Scenes.title.exit(); await G.Loader.hide(); G.UI.clearScreen();
      const s=G.Game.state=G.State.newGame({name:'전설 추적',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      s.flags.prologue=true; s.settings.res=.35;
      await G.Game.ensureGeo(); await G.Game.prepareRenderer(); G.Game.fit();
      G.Game.go('land',{from:0}); G.Scenes.land.runtime().paused=true;
    });
    await ready();
    const report=await page.evaluate(async()=>{
      const A=G.AnimalTracking, M=G.MythEncounter, s=G.Game.state;
      const ids=G.DISCOVERIES.filter(d=>A.is(d)&&G.INTERESTS.myth.has(d)).map(d=>d.id).sort();
      const keys=Object.keys(G.FX.mythEncounter.bodies).sort();
      if(ids.join()!==keys.join())throw Error('전설 목록 불일치 '+ids.join());
      const canvas=document.createElement('canvas');canvas.width=540;canvas.height=360;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const rows=[];
      await G.WaterSplash.preload(['emerge','dive']);
      for(const type of ['emerge','dive'])if(G.WaterSplash.status(type)!=='ok')throw Error(type);
      for(const id of ['flame','mist',...ids]){
        const key='animal-tracking/myth/'+id;
        await G.Img.load(key);
        const im=G.Img.get(key);
        if(!im||im.naturalWidth%4||im.naturalHeight%3)throw Error(key);
        if(!ids.includes(id))continue;
        const d=G.DISC[id], sea=d.how==='sea';
        if(!M.has(id)||(!sea&&G.AnimalEncounter.mode(d)!=='mirage'))throw Error('미연결 '+id);
        const counts=[];
        for(const t of [.96,2.39,2.94,3.36,4.18]){
          ctx.clearRect(0,0,540,360);
          M.draw(ctx,id,[242,273],[441,285],t,220,false,sea);
          const data=ctx.getImageData(0,0,540,360).data;
          let n=0;
          for(let j=3;j<data.length;j+=4)if(data[j]>100)n++;
          counts.push(n);
        }
        if(counts[2]<400||new Set(counts).size<3)throw Error('정지 또는 빈 그림 '+id+' '+counts);
        if(sea){
          const mobile=G.SeaMonsters.is(id), pos=mobile?{lon:-32,lat:20,id,cycle:1,active:true}:A.position(d);
          if(mobile)s.seaMonsters={v:1,entries:{[id]:pos}};
          let boat;
          for(let i=0;i<12&&!boat;i++){
            const a=i*Math.PI/6, lon=pos.lon+Math.cos(a), lat=pos.lat+Math.sin(a);
            if([.2,.4,.6,.8,1].every(f=>G.Geo.sdf(pos.lon+(lon-pos.lon)*f,pos.lat+(lat-pos.lat)*f)<0))boat=[lon,lat];
          }
          if(!boat)throw Error('시험 물길 '+id);
          const project=(lon,lat)=>[240+(lon-pos.lon)*185,220+(pos.lat-lat)*185];
          let drawn=0, paint=M.draw;
          M.draw=(...args)=>{drawn++;return paint(...args);};
          try {
            for(const t of [0,3]){
              if(mobile)A.drawOne(ctx,project,d,...boat,t);
              else A.drawOne(ctx,project,d,...boat,t,'sea',null,null,false,true);
            }
          } finally { M.draw=paint; }
          if(!drawn)throw Error('해상 추적 실패 '+id);
        }
        const saved=s.disc[id];
        s.disc[id]={found:true,me:true};
        ctx.clearRect(0,0,540,360);
        A.drawOne(ctx,()=>[230,210],d,d.lon,d.lat,3,d.how);
        if(ctx.getImageData(0,0,540,360).data.some(v=>v))throw Error('발견 뒤 재등장 '+id);
        if(saved)s.disc[id]=saved;else delete s.disc[id];
        rows.push({id,counts});
      }
      return rows;
    });
    console.log('동작 검사',report.length);
    fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify(report,null,2));
    for(const id of ['reddragon','gwisin','troll','blackdragon','cyclops']){
      const info=await page.evaluate(async id=>{
        const L=G.Scenes.land, st=L.runtime(),s=G.Game.state,A=G.AnimalTracking,d=G.DISC[id];
        const pos=A.position(d);
        let start;
        for(const a of [0,Math.PI,.4,-.4,2.6,3.6,1.4,-1.4]){
          const p=[pos.lon+Math.cos(a)*1.35,pos.lat+Math.sin(a)*1.35];
          if(G.LandNav.clear(p,[pos.lon,pos.lat])){start=p;break;}
        }
        if(!start)throw Error('시험 출발점 '+id);
        s.loc.lon=st.cam.lon=start[0]; s.loc.lat=st.cam.lat=start[1]; st.cam.zoom=220;
        st.wildlifeCues={}; st.paused=true; st.busy=1; st.trail=[];
        G.Disc.needMet=d=>d.id===id; G.Disc.built=G.Disc.opened=()=>true;
        await G.Img.preload([id,'flame','mist'].map(k=>['animal-tracking/myth/'+k]),0,true);
        G.Game.renderer.invalidate();
        for(let i=0;i<400;i++){
          // 갱신 뒤 6번째 프레임은 대화 중(3의 배수)과 일시정지(2의 배수) 모두 그린다.
          st.rframe=5; L.update(0);
          if(i>=5&&!G.TerrainArt.stats().pendingChunks)break;
        }
        st.wildlifeCues={}; st.rframe=5; L.update(0);
        return [start,st.wildlifeCues[id]?.plan?.lair,A.visible('land',...start).map(d=>d.id),G.TerrainArt.stats().pendingChunks];
      },id);
      console.log(id,info);
      assert.ok(info[1]);
      assert.equal(info[3],0);
      await ready();
      const times=process.env.MYTH_MOVIE&&['reddragon','gwisin','troll'].includes(id)?
        Array.from({length:59},(_,n)=>n/10):[1,3];
      for(const t of times){
        await page.evaluate(({id,t})=>{
          const L=G.Scenes.land,st=L.runtime();
          st.t=st.wildlifeCues[id].born+t;
          st.rframe=5; L.update(0);
        },{id,t});
        await ready();
        await page.screenshot({path:path.join(out,id+'-'+Math.round(t*10)+'.png')});
      }
    }
    assert.deepEqual(errors,[]);
    console.log('지도 그림 누락과 콘솔 오류 0');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
