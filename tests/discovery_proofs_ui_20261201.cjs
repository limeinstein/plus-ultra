/* 새 증거품의 실제 소지품 화면과 미리보기 검색을 검사한다. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/discovery-proofs-20261201');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//,r=>r.fulfill({body:'',contentType:'text/css'}));
  await page.addInitScript(()=>{localStorage.clear();localStorage.setItem('pu.lang','ko');requestAnimationFrame=cb=>cb.name==='loop'?0:setTimeout(()=>cb(performance.now()),16);});
  await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.G&&G.Game&&G.Game.sceneName==='title',null,{timeout:120000});
  await page.evaluate(async()=>{
   G.Scenes.title.exit();await G.Loader.hide();G.UI.clearScreen();
   G.State.newGame({name:'증거품 확인',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
   const s=G.Game.state;
   s.player.items=['ds_456','ds_457','ds_464','ds_434','ds_183'].map(disc=>({id:'r_'+disc+'_proof',disc,done:true}));
   s.player.items.forEach(it=>{s.disc[it.disc]={me:true,found:16990101,announced:16990102};});
   G.Info.open('items');
   await Promise.all(s.player.items.map(it=>G.Img.load('relics/'+it.id)));
  });
  await page.waitForSelector('.items-tbl .relic-ic');
  assert.equal(await page.locator('.items-tbl .relic-ic').count(),5);
  const text=await page.locator('.items-tbl').innerText();
  assert(text.includes('항해 도구: 천문판')&&text.includes('항해 도구: 나침반')&&text.includes('공격 60'));
  await page.screenshot({path:path.join(out,'inventory.png'),fullPage:true});
  await page.goto(pathToFileURL(path.join(out,'index.html')).href);
  assert.equal(await page.locator('article').count(),694);
  await page.locator('#q').fill('앙부일구');assert.equal(await page.locator('article:not([hidden])').count(),1);
  await page.locator('#q').fill('');await page.locator('#region').selectOption({label:'아프리카'});
  assert.equal(await page.locator('article:not([hidden])').count(),70);
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'ui-runtime.json'),JSON.stringify({pass:true,inventory:5,gallery:694,errors},null,2));
  console.log('PASS: 소지품 PNG·항해 역할·공격 표시, 미리보기 검색·지역 선택, 콘솔 오류 0');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
