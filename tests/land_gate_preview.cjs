/* 성문에서 대열을 고르는 동안 첫 지도를 준비하고 고정된 카드는 다시 그리지 않는지 확인한다. */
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
    window.requestAnimationFrame=fn=>fn.name==='loop' && /frameDue\(frameClock/.test(String(fn))?0:frame(fn);
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.G?.Game?.sceneName==='title'&&!G.Loader.shown());
  const report=await page.evaluate(async()=>{
    const s=G.Game.state=G.State.newGame({name:'탐험',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:70,int:60,mar:70,cha:60},sk:{},lg:[],diff:'normal'});
    s.flags.prologue=true;Object.assign(s.settings,{sound:0,music:0,res:.35,shake:true,landFigures:8});
    G.U.rng.setState(768);await G.Game.ensureGeo();await G.Game.prepareRenderer();G.Game.fit();
    const {Game,Img,Party,Scenes}=G,c=G.CITY_DATA[0],frame=()=>new Promise(r=>requestAnimationFrame(r));
    Game.go('city',{cityId:0,load:true});await Game.sceneShown();
    const preview=Party.preview,calls={},ready={},view=Game.warmView(s,'land');
    [view.lon,view.lat]=Scenes.land.landPoint(view.lon,view.lat);
    Party.preview=function(cv,id,...args){
      calls[id]=(calls[id]||0)+1;
      return ready[id]=preview.call(this,cv,id,...args);
    };
    const choose=Scenes.city.B.gate.outfit(c,'depart');
    const cards=Array.from(document.querySelectorAll('.outfitwin .of-card'));
    const end=performance.now()+60000;
    while(!Game.renderer.prepared(view)||cards.some(e=>!ready[e.dataset.id])){
      if(performance.now()>end)throw Error(JSON.stringify({ready,calls,warm:Game.renderer.prepared(view)}));
      await frame();
    }
    const before={...calls},sel=()=>document.querySelector('.outfitwin .of-card.sel').dataset.id,first=sel();
    for(let i=0;i<6;i++)await frame();
    const moving=Object.keys(calls).filter(k=>calls[k]>before[k]);
    const next=cards.find(e=>e.dataset.id!==first);
    if(next){
      next.click();
      const mark={...calls};
      for(let i=0;i<5;i++)await frame();
      if(calls[first]-mark[first]>1||calls[sel()]<=mark[sel()])throw Error('선택한 카드가 움직이지 않음');
    }
    const walk=cards.find(e=>e.dataset.id==='walk');
    walk.click();walk.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
    const mt=await choose;
    const full=Game.renderer.stats.full;
    await Scenes.city.leaveForLand({from:c.id,mount:mt});
    const st=Scenes.land.runtime();st.paused=false;st.dayAcc=-100;
    Scenes.land.update(1/30);
    const visible=st.unitItems.filter(i=>i.voyager).length;
    const fullDraws=Game.renderer.stats.full-full;
    st.camping=true;
    for(let n=0;n<150&&!st.unitItems.some(i=>i.camp);n++){Scenes.land.update(1/30);await frame();}
    const camp=st.unitItems.some(i=>i.camp);
    st.camping=false;Scenes.land.update(1/30);
    return {cards:cards.length,first,moving,fullDraws,visible,camp,returned:st.unitItems.some(i=>i.voyager&&!i.camp)};
  });
  assert.deepEqual(errors,[]);console.log(report);
  assert.ok(report.cards>1&&report.visible>0&&report.returned&&report.camp);
  assert.equal(report.fullDraws,0);assert.deepEqual(report.moving,[report.first]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
