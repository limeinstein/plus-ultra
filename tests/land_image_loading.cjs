/* node tests/land_image_loading.cjs current
   첫 탐험·전투 진입 때 실제로 푼 그림량과 화면 사이의 긴 대기를 기록한다. */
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
  const report=await page.evaluate(async slow=>{
    const s=G.Game.state=G.State.newGame({name:'탐험',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:70,int:60,mar:70,cha:60},sk:{},lg:[],diff:'normal'});
    s.flags.prologue=true;Object.assign(s.settings,{sound:0,music:0,res:.35,shake:true,landFigures:8});
    G.U.rng.setState(768);await G.Game.ensureGeo();await G.Game.prepareRenderer();G.Game.fit();
    const I=G.Img,L=G.Scenes.land,frame=()=>new Promise(r=>requestAnimationFrame(r)),now=()=>performance.now();
    const start=I.load,decode=HTMLImageElement.prototype.decode;
    let log=null,active=0,waiting=0;
    I.load=function(key){
      const run=log,first=run&&I.status(key)==='idle',p=start.call(this,key);
      if(first){
        waiting++;
        p.then(im=>{
          waiting--;
          if(!im)throw Error(key);
          const size=im.width*im.height*4;
          run.loaded.push([key,Math.round(size/1024),Math.round(now()-run.at)]);
          run.bytes+=size;
        });
      }
      return p;
    };
    HTMLImageElement.prototype.decode=function(){
      active++;
      if(log)log.peak=Math.max(log.peak,active);
      return decode.call(this).finally(()=>active--);
    };
    const create=G.LandWarTerrain.create;
    G.LandWarTerrain.create=function(...args){
      const art=create(...args);
      for(const k of ['ground','draw','compose']){
        if(!art[k])continue;
        const fn=art[k];
        art[k]=function(...args){
          const a=now(),result=fn.apply(this,args);
          log[k]=Math.max(log[k]||0,Math.round(now()-a));return result;
        };
      }
      return art;
    };
    async function measure(enter,draw){
      await frame();
      const out=log={at:now(),loaded:[],peak:0,bytes:0,gap:0,main:0};
      const start=out.at;let previous=start,quiet=0;
      enter();
      out.enter=Math.round(now()-start);
      for(let i=0;quiet<6||i<15;i++){
        const a=now(),shown=draw(),b=now();
        if(shown&&out.first==null)out.first=Math.round(b-start);
        out.main=Math.max(out.main,Math.round(b-a));
        await frame();
        const t=now();out.gap=Math.max(out.gap,Math.round(t-previous));previous=t;
        if(t-start>60000)throw Error('그림 대기가 끝나지 않음 '+JSON.stringify(out.loaded.slice(-8)));
        quiet=waiting||I.busy()||!shown?0:quiet+1;
      }
      log=null;out.MiB=Math.round(out.bytes/1048576);delete out.bytes;delete out.at;
      out.count=out.loaded.length;out.cache=I.cacheStats();return out;
    }
    const land=await measure(()=>{
      G.Game.go('land',{from:0});
      const st=L.runtime();s.loc.lon=st.cam.lon=10;s.loc.lat=st.cam.lat=48;
      st.dir=[1,0];st.paused=false;st.dayAcc=-100;
    },()=>{L.update(1/30);return L.runtime().unitItems?.some(i=>i.voyager);});
    Object.assign(s.loc,{city:190,lon:126.97,lat:37.57,mount:{id:'horse',n:160},party:120});
    const ids=['monteiro','deleon','h_jeongyagyong','edison','vandermeer','samios','galileo','newton','leonardo'];
    s.mates=ids.concat('macleod').map(id=>({id,loyal:100,role:'none'}));
    s.landFormation={aide:'macleod',units:ids.map((cmdr,pos)=>({pos,cmdr,type:['art','cav','inf','drg','gun','inf','art','inf','gun'][pos]}))};
    let D,battle,field=false;
    const load=G.LandField.load;
    G.LandField.load=async function(...args){const pic=await load(...args);field=!!pic;return pic;};
    const war=await measure(()=>{
      // 유예가 지난 상황도 긴 실제 대기 없이 재현한다.
      if (slow) G.FX.img.graceMs=0;
      G.U.rng.setState(768);
    battle=G.Games.landWar({enemy:{name:'한양 수비대',kind:'garrison',n:365},party:120,terr:'grass',guns:true,cityId:190,conquest:true,practice:true});
      D=G.Games._landDebug;
    },()=>{D.draw();return field;});
    D.close();await battle;
    return {land,war,limit:G.FX.img.decodeSlots};
  },process.argv.includes('--slow'));
  assert.deepEqual(errors,[]);
  for(const r of [report.land,report.war])assert.ok(r.peak>0&&r.peak<=report.limit);
  assert.ok(!report.land.loaded.some(([key])=>/voyagers\/(rest|front|carts)$/.test(key)));
  assert.ok(!report.war.loaded.some(([key])=>key==='portraits/mates/monteiro_half'));
  assert.ok(report.war.loaded.some(([key])=>key==='portraits/mates/monteiro'));
  assert.ok(!report.war.loaded.some(([key])=>/^sprites\/lw_(swordsmen|musketeers|cavalry_horse|cannons|officers)$/.test(key)));
  const out=path.resolve(__dirname,'../artifacts/land-load-1216',path.basename(process.argv[2]||'current')+'.json');
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));
  for(const r of [report.land,report.war])delete r.loaded;
  console.log(report);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
