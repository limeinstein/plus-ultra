/* 검 증거품 40~60, 항해 도구의 실제 좌표·탐지·방위각 효과와 보관·제출 경계. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const ROOT=path.resolve(__dirname,'..'),OUT=process.env.OUT||path.join(ROOT,'artifacts/discovery-proofs-20261201');
const GAME=process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : pathToFileURL(path.join(ROOT,'index.html')).href;
const plan=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/discovery_proofs_20261201/plan.json'),'utf8'));
const rows=plan.rows.concat(plan.lateRelics||[]);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:960,height:640}});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{localStorage.clear();localStorage.setItem('pu.lang','ko');requestAnimationFrame=cb=>cb.name==='loop'?0:setTimeout(()=>cb(performance.now()),16);});
  await page.goto(GAME,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.G&&G.Game&&G.Game.sceneName==='title',null,{timeout:120000});
  const report=await page.evaluate(rows=>{
    G.State.newGame({name:'도구 검사',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
    const ok=(v,t)=>{if(!v)throw Error(t);};
    const swords=[],tools=[];
    const swordIds=['r_qinshi','r_alhambra','r_tutankh','r_guanyublade','r_grandbazaar','r_ubudiah','excalibur'].concat(rows.filter(r=>r.atk).map(r=>r.id));
    for(const id of swordIds){
      const d=G.ITEM[id],s=G.Game.state;
      ok(d&&d.kind==='weapon'&&d.atk>=40&&d.atk<=60,'검 분류·무력:'+id);
      s.player.items=[{id,disc:d.relic,done:true}];s.player.equip.weapon=id;
      ok(G.R.atk()===d.atk,'실제 장비 공격:'+id);
      ok(G.Info.itemInfo(s.player.items[0]).description.includes('공격 '+d.atk),'검 설명:'+id);
      swords.push({id,name:d.name,attack:d.atk});
    }
    G.Game.state.player.equip.weapon=null;
    {
      const s=G.Game.state,d=G.DISC.ds_449;
      s.player.items=[];s.disc={ds_449:{me:true,found:18000101}};s.date.y=1800;
      G.DiscoveryProofs.migrate(s);
      ok(s.player.items.some(it=>it.id==='r_ds_449_proof'),'제작 뒤 옛 발견에는 실제 단검 보완');
      s.player.items=[];s.disc={ds_449:{me:true,found:14800101,mirage:true}};s.date.y=1480;
      G.DiscoveryProofs.migrate(s);
      ok(s.player.items.length===1&&s.player.items[0].evidence,'제작 전 신기루에는 기록만 보완');
    }
    function read(){
      const cv=document.createElement('canvas');cv.width=cv.height=260;
      const x=cv.getContext('2d'),draw=x.fillText.bind(x),text=[];
      x.fillText=function(t,...args){text.push(String(t));return draw(t,...args);};
      G.SeaInstruments.compass(cv,0,0);
      return {latitude:G.Game.hud.lat(),longitude:G.Game.hud.lon(),sea:G.Explore.seaRange(),coast:G.Explore.coastRange(),land:G.Explore.landRange(),bearing:text.filter(t=>/°/.test(t))};
    }
    for(const row of rows.filter(r=>r.navTool)){
      const s=G.Game.state,role=row.navTool,d=G.ITEM[row.id];
      s.player.items=[{id:role}];const expected=read();
      s.player.items=[{id:row.id,disc:row.disc}];
      ok(!G.R.hasTool(role),'미보고 증거는 미활성:'+row.disc);
      s.player.items[0].done=true;
      ok(G.R.hasTool(role),'항해 역할 적용:'+row.disc);
      ok(!G.R.hasItem(role),'사건의 실제 물건 ID 판정 유지:'+row.disc);
      ok(JSON.stringify(read())===JSON.stringify(expected),'기존 항해 도구와 실제 효과 일치:'+row.disc);
      ok(G.Info.itemInfo(s.player.items[0]).description.includes(G.ITEM[role].name),'항해 역할 표시:'+row.disc);
      const saved=G.State.serialize();G.Game.state=G.State.deserialize(saved);
      ok(G.R.hasTool(role),'저장 뒤 항해 역할:'+row.disc);
      const now=G.Game.state;now.player.storage=now.player.items;now.player.items=[];
      ok(!G.R.hasTool(role),'보관함 도구는 선상 효과 없음:'+row.disc);
      tools.push({id:row.id,disc:row.disc,role,kind:d.kind,effects:expected});
    }
    G.Game.state.player.items=[{id:'sky_gscope'}];const special=G.Explore.seaRange();
    G.Game.state.player.items=[{id:'telescope'}];ok(special>G.Explore.seaRange(),'기존 갈릴레이 특제 망원경의 강화 효과 유지');
    return {swords,tools};
  },rows);
  assert.deepEqual(errors,[]);fs.mkdirSync(OUT,{recursive:true});
  fs.writeFileSync(path.join(OUT,'tools-runtime.json'),JSON.stringify({pass:true,...report,errors},null,2));
  console.log('PASS: 검',report.swords.length,'종 무력 40~60·실제 장착, 항해 도구',report.tools.length,'종 좌표·탐지·방위각·저장·보관·미보고 제한, 콘솔 오류 0');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
