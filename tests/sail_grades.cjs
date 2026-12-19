/* 같은 바람으로 문양 등급과 항해 일수를 비교한다. 수정 전 기록은 --before로 따로 보관한다. */
'use strict';
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.env.OUT||'artifacts/sail-grades-20261220');
const before=process.argv.includes('--before'),coarse=process.argv.includes('--coarse');
const stage=(before?'before':'after')+(coarse?'-coarse':''),url=f=>pathToFileURL(path.join(root,f)).href;
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const errors=[],results={};
  async function open(address){
   const p=await browser.newPage({viewport:{width:1280,height:880}});
   p.on('pageerror',e=>errors.push(e.stack));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await p.addInitScript(()=>{let seed=9719;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);window.requestAnimationFrame=()=>0;});
   await p.goto(address);
   return p;
  }
  async function ready(p){
   await p.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
   assert.deepEqual(await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
   assert.deepEqual(errors,[]);
  }
  if(!before){
   const p=await open(url('index.html'));
   await p.waitForFunction(()=>window.G?.Game?.sceneName==='title',null,{polling:100,timeout:90000});
   const checks=await p.evaluate(()=>{
    const R=G.R,D=G.SailDesign,s=G.State.newGame({name:'개조 시험',nation:'KR',job:'explorer',age:28,birth:{m:4,d:12},st:{str:60,int:60,mar:60,cha:60},sk:{sail:3},lg:[],diff:'normal'});
    G.Game.state=s;s.settings.sound=0;s.settings.music=0;s.settings.res=.35;
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const ids=['plain','stripes','pirate_skull','nation_joseon','noble_tokugawa','royal_habsburg'];
    const levels={pirate:2,nation:3,noble:4,royal:5},counts=ids.map(()=>0);
    const cv=document.createElement('canvas');cv.width=cv.height=160;
    const ctx=cv.getContext('2d',{willReadFrequently:true});
    ctx.strokeRect=()=>{throw Error('돛감에 사각 테가 그려짐');};
    for(const d of G.SAIL_DESIGNS){
     const grade=d.unavailable||d.id==='plain'?0:d.group==='plain'?1:levels[d.group];
     check(grade===D.grade(d.id)&&R.flagSpeedK({sailDesign:d.id})===1+grade/100,d.id+' 등급');
     if(!d.unavailable)counts[grade]++;
     G.SailArt.sample(ctx,{sailDesign:d.id},160,'#e8dcc0');
     G.SailArt.paint(ctx,{sailDesign:d.id},160,true);
     if(d.plate==='joseon'){
      const pixels=ctx.getImageData(0,0,160,160).data;
      for(let y=0;y<160;y++)for(let x=0;x<160;x++)if(x<12||x>=148||y<32||y>=128)
       check(!pixels[(y*160+x)*4+3],'팔괘 밖의 테');
     }
    }
    for(const id of [undefined,null,'nation_un','nation:원주민','__proto__','other'])check(R.flagSpeedK({sailDesign:id})===1,'알 수 없는 도안');
    check(R.flagSpeedK({sailDesign:'nation:8개국 연합군'})===1.03,'옛 연합국');
    const wind={dir:0,spd:.55};let angles=0;
    for(const type of Object.keys(G.SHIP)){
     const ship=R.newShip(type,'시험선'),squad={ships:[ship],mates:[]},v=G.Squads.speed(squad);
     for(const env of [{off:0,mon:false},{off:6,mon:true}])for(const calm of [false,true])for(let a=0;a<8;a++){
      const speed=()=>R.shipSpeed(ship,a*Math.PI/4,{...wind,calm},env);
      delete ship.sailDesign;const plain=speed();
      ids.forEach((id,i)=>{
       ship.sailDesign=id;
       check(Math.abs(speed()/plain-1-i/100)<1e-9,type+' 속력 '+id);
       check(Math.abs(G.Squads.speed(squad)/v-1-i/100)<1e-9,type+' 상선대 '+id);
       angles++;
      });
     }
    }
    const sh=R.newShip('jounseon','조운선'),other=R.newShip('sloop','동행');
    s.fleet.ships=[sh,other];s.player.gold=1000000;s.fleet.crew=100;
    const city=G.CITY_DATA[0],speed=()=>R.shipSpeed(sh,0,wind,null),original=speed();
    const apply=(sailDesign,bonus)=>{
     check(D.apply(city,sh,{sailDesign}).ok,'개조 실패');
     check(Math.abs(speed()/original-bonus)<1e-10&&R.flagSpeedK(other)===1,'중복·다른 배 적용');
    };
    apply('royal_joseon',1.05);apply('royal_joseon',1.05);apply('stripes',1.01);apply('plain',1);apply('nation_joseon',1.03);
    G.Info.open('fleet');
    return {counts,angles};
   });
   await ready(p);
   assert.match(await p.locator('.speedtbl').innerText({timeout:5000}),/깃발 \+3%/);
   await p.locator('.speedtbl').screenshot({path:path.join(out,'speed.png')});
   console.log('도안 등급별 수와 항해·상선대 속력 검사',checks);
   await p.close();
  }
  if(process.argv.includes('--checks-only'))return;
  const preview=path.join(root,'artifacts/fleet-20261218/sailing/index.html');
  if(fs.existsSync(preview)){
   const p=await open(pathToFileURL(preview).href+'?ship=jounseon&design=nation_joseon&capture');
   await ready(p);await p.evaluate(()=>G.preview.draw(3.2,'new'));await ready(p);
   const image=await p.evaluate(()=>document.querySelector('#sea').toDataURL());
   fs.writeFileSync(path.join(out,stage+'.png'),Buffer.from(image.split(',')[1],'base64'));
   await p.evaluate(()=>G.preview.dispose());await p.close();
  }
  for(const design of ['plain','nation_joseon','royal_habsburg']){
   const p=await open(url('index.html'));
   await p.waitForFunction(()=>window.G?.Game?.sceneName==='title',null,{polling:100,timeout:90000});
   await p.evaluate(()=>G.Game.ensureGeo());await p.waitForFunction(()=>G.Game.geoReady,null,{polling:100,timeout:90000});
   await p.addScriptTag({path:path.join(root,'tools/autoplay/bot.js')});
   const run=await p.evaluate(async ({design,coarse})=>{
    const s=G.State.newGame({name:'돛 시험',nation:'PT',job:'explorer',age:28,birth:{m:4,d:12},st:{str:60,int:60,mar:60,cha:60},sk:{sail:3},lg:[],diff:'normal'});
    G.Game.state=s;s.settings.music=0;s.settings.sound=0;s.settings.res=.35;
    if(design!=='plain')s.fleet.ships.forEach(sh=>sh.sailDesign=design);
    const wind={dir:0,spd:.65},speed=G.R.fleetSpeed(0,wind,null),report=G.R.fleetReport().v;
    G.Game.go('sea',{depart:0,fresh:true});s.loc.lon=-25;s.loc.lat=25;s.loc.heading=-Math.PI/2;
    s.fleet.food=300;s.fleet.water=300;s.fleet.fatigue=0;s.fleet.discipline=100;
    BOT.patchUI();BOT.noDivert=true;BOT.maxLegDays=100;
    const start=s.day,eta=G.R.sailingDays([[-25,18]],0,-25,25,s.date);
    const trace=[],sea=G.Scenes.sea,update=sea.update;
    sea.update=function(dt){
     // 봇 기본 간격은 4배속에서 한 번에 1도 이상 움직인다. 반경 0.2도인 목적지를 놓치지 않도록 30프레임으로 확인한다.
     const result=update.call(this,coarse?dt:Math.min(dt,1/30));
     const st=sea.runtime();
     trace.push([s.day-start,s.loc.lon,s.loc.lat,st?.sailT,st?.paused,st?.stopping]);
     return result;
    };
    let leg;
    try{leg=await BOT.sailLeg([{lon:-25,lat:18,r:.2,ocean:true}]);}finally{sea.update=update;}
    return {speed,report,days:s.day-start,lat:s.loc.lat,lon:s.loc.lon,reached:leg.reached,errors:BOT.err,eta,trace};
   },{design,coarse});
   assert.deepEqual(errors,[]);assert.deepEqual(run.errors,[]);assert(run.reached);
   const {trace,eta,...summary}=run;
   fs.writeFileSync(path.join(out,stage+'-'+design+'.json'),JSON.stringify({eta,trace}));
   const first=trace.find(row=>row[3]>=2),distance=25-first[2];
   console.log(stage,design,summary.speed,'항해 일수',summary.days,'예상',eta,'진행 거리',distance,'경과',first[3]);
   results[design]={...summary,eta,distance,time:first[3]};
   await p.close();
  }
  if(!before){
   const saved=path.join(out,coarse?'before-coarse.json':'before.json');
   if(fs.existsSync(saved))assert.deepEqual(results.plain,JSON.parse(fs.readFileSync(saved)).plain);
   for(const [id,k] of [['nation_joseon',1.03],['royal_habsburg',1.05]]){
    for(const key of ['speed','report'])assert(Math.abs(results[id][key]/results.plain[key]-k)<1e-10);
    assert.equal(results[id].time,results.plain.time);
    assert(results[id].distance>results.plain.distance&&results[id].eta<results.plain.eta);
    if(!coarse)assert(results[id].days<=results.plain.days);
   }
  }
  fs.writeFileSync(path.join(out,stage+'.json'),JSON.stringify(results,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
