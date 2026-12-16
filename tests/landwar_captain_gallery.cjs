/* 파일로 연 부대장 도감에서 무릎상과 병종 전환을 확인한다. */
'use strict';
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>{console.log(e.stack);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' '+m.location().url);});
  page.setDefaultTimeout(12000);
  await page.goto(pathToFileURL(path.resolve('art_sources/landwar-captains-20261216/index.html')).href);
  assert.deepEqual(errors,[]);
  const rows=await page.evaluate(()=>Array.from(document.getElementById('who').options,o=>o.value));
  assert.equal(rows.length,317);
  await page.evaluate(()=>{
    const I=G.Img,C=G.LandCaptains;
    if(G.CaptainList.some(d=>!I.has(d[2])||!G.LANDWAR_SK.of(d[0]).name))throw Error('인물 자료');
    for(const key of C.regions){
      const u=G.LandForces.form({kind:'native',n:90},key,1599).at(-1);
      if(!I.has(u.face))throw Error('초상 누락 '+key+' '+u.face);
    }
  });
  async function shot(name){
    await page.waitForFunction(()=>!G.Img.busy()&&document.getElementById('half').naturalWidth>0&&
      document.querySelector('canvas').dataset.ready===document.getElementById('who').value);
    const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
    assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
    if(process.env.LW_CAPTURE&&name){
      const out=path.resolve('artifacts/landwar-captains');fs.mkdirSync(out,{recursive:true});
      await page.screenshot({path:path.join(out,name+'.png')});
    }
  }
  await shot('gallery');
  for(const [who,type,act,phase,file] of [
    ['vandermeer','cav','attack',280,'rider'],['monteiro','drg','walk',300,'crew'],['edison','art','skill',210,'orbit'],
    ['h_jeongyagyong','inf','hurt',190,'regional'],['player_lookout_f','elephant','attack',270,'elephant'],
    ['player_army_officer','camel','idle',270,'camel'],['nile','gun','attack',175,'nile'],['korea','inf','idle',205,'captain']]){
    await page.selectOption('#who',who);await page.selectOption('#type',type);
    await page.click('[data-act='+act+']');
    await page.locator('#progress').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'));},phase);
    await shot(file);
  }
  await page.fill('#query','김소영');assert.equal(await page.inputValue('#who'),'story_soyoung');
  await page.fill('#query','');await page.selectOption('#group','지역 부대장');
  assert.equal(await page.locator('#who option').count(),37);
  await page.click('#next');await shot();
  await page.setViewportSize({width:390,height:790});
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);console.log('도감',rows.length,'개 항목, 8개 병종, 오류 0');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
