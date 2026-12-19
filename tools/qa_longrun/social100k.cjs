/* 보통 난이도 새 일지에서 교역·식사·기부를 반복한다. 바닷길은 qa_trade와 같이 예상 일수로 진행한다.
   node tools/qa_longrun/social100k.cjs [1 2 3 4 5] */
'use strict';
const path = require('node:path'), fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '../..');
const out = path.resolve(process.env.OUT || 'artifacts/qa-social-20261219/final');
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [1,2,3,4,5];
const nations = ['PT', 'ES', 'EN', 'NL', 'OT'];
const write = (file, x) => fs.writeFileSync(path.join(out, file+'.json'), typeof x === 'string' ? x : JSON.stringify(x,null,2));

async function play({id, nation, seed}) {
  const { Game, State, UI, R, Fame, Achieve, Scenes:{city:C} } = G;
  await Game.ensureGeo(); G.Nav.init();
  // 여러 해 오가는 같은 부두의 길만 보관한다. 날짜·바람·함대에 따른 날수는 매번 다시 잰다.
  const routes = new Map(), seaPath = G.Nav.seaPath;
  G.Nav.seaPath = function(...args){
    if(args.length!==4)return seaPath.apply(this,args);
    const key=args.join(',');
    if(!routes.has(key))routes.set(key,seaPath.apply(this,args));
    return routes.get(key);
  };
  const N = G.NATIONS[nation], job = 'miss';
  const sk = Object.fromEntries(G.SKILLS.map(k=>[k.id,0]));
  Object.assign(sk, G.JOBS.find(j=>j.id===job).skills, {acct:2});
  const s = Game.state = State.newGame({ name:'사교'+id, nation, byNation:true, job, age:18, g:id%2?'m':'f',
    birth:{m:3,d:9}, st:{str:60,int:64,mar:56,cha:66}, sk, lg:G.LANGS.map((_,i)=>i===N.lang?3:i===N.lang2?2:0), diff:'normal' });
  s.flags.prologue=true;
  Object.assign(s.settings,{res:.35, music:0, sound:0, autosave:false});
  G.Tutorial.active = ()=>false;
  G.Town.available = ()=>false;
  G.Img.prefetchCity = G.Img.prefetchCrew = ()=>{};
  G.ShipSprite.want = ()=>{};
  Game.setScene = Game.prewarmCity = ()=>{};
  C.preloadImages = async()=>{};
  let entered;
  const enter = C.enter;
  C.enter = function(arg){return entered=enter.call(this,arg);};
  State.save = ()=>{};
  UI.fade = async fn => fn?.();
  UI.say = UI.alert = async()=>{};
  UI.choose = UI.ask = async (title,rows)=>rows.find(x=>!x.disabled&&!x.dis&&/나중|거절|그만|사양/.test(x.label))?.value ?? null;
  G.Scenes.discoveryCard = G.Scenes.discoveryReveal = G.Scenes.discoveryVoices = async()=>{};
  G.Games.puzzle = async()=>false;
  Game.go('city',{cityId:s.player.home,load:true});
  await entered;
  const opt = {brain:'oracle',maxLeg:40,nNear:14,nFar:8,ships:true,shipK:3,windK:1,achEvery:1,enterEvery:25};
  if(id===4)Object.assign(opt,{maxLeg:55,nNear:24,nFar:20});
  // 먼저 실행기만 초기화하고, 한 구간씩 직접 진행하여 매번 실제 건물의 행동을 고른다.
  await TB.run({...opt,target:1});
  const report = {version:G.Scenes.title.version,id,nation,seed,start:s.player.gold,opt,meals:0,mealSo:0,donations:0,paid:0,donationSo:0,marks:[],timeline:[]};
  function check(v,msg){if(!v)throw Error(msg+' '+QA.date()+' '+s.loc.city)}
  const fame = ()=>Fame.get('so');
  const status = ()=>({leg:TB.legs.length,day:s.day,date:QA.date(),city:C.city().name,gold:s.player.gold,profit:s.stats.profit,so:fame(),total:s.player.fame});
  let next=10000;
  const until = performance.now()+1500000;
  for(let i=0;i<3500;i++){
    check(Game.state===s && Game.scene===C && s.player.generation===1 && performance.now()<until,'진행 중단');
    const c=C.city(),fac=R.facilities(c);
    if(G.CUISINE.hasRestaurant(c) && s.player.gold>4000 && fame()<99000){
      const ds=G.CUISINE.dishes(c).slice().sort((a,b)=>b.tier-a.tier);
      const d=ds.find(x=>!s.restaurant?.tasted?.[x.id])||ds[0];
      if(d){
        const prev=fame();
        await C.B.restaurant.eat(c,d);
        if(fame()>prev){report.meals++;report.mealSo+=fame()-prev;}
      }
    }
    if(fac.church){
      const step=Fame.mul('so',R.skill('theo')+1);
      const budget=Math.floor((s.player.gold-450000)/1000);
      const units=Math.min(budget,Math.floor((99990-fame())/step));
      if(units>0){
        const prev=fame(), amount=units*1000;
        UI.number=async o=>{check(amount<=o.max&&o.title==='기부','입력 한도');return amount;};
        await C.B.church.donate(c);
        check(fame()-prev===units*step,'기부 명성');
        report.donations++; report.paid+=amount; report.donationSo+=fame()-prev;
        report.timeline.push(status());
      }
      if(fame()>=99990-step+1)break;
    }
    if(fame()>=next){report.marks.push(status());next+=10000;}
    if(i%50===0)console.log('사교 '+JSON.stringify({...status(),plan:Math.round(TB.prof.plan),pass:Math.round(TB.prof.pass)}));
    check(await TB.step(),'교역 경로 없음');
    if(i%opt.enterEvery===0)await entered;
    check(s.player.gold>=0 && Number.isInteger(s.player.gold) && Object.values(s.player.fameBy).reduce((a,b)=>a+b,0)===s.player.fame,'명성 합계 또는 잔액');
    check(Achieve.done('fame_so_20000')===(fame()>=20000),'사교 업적');
  }
  check(fame()>=99975 && fame()<100000,'목표 직전 미도달');
  report.last=status(); report.fameBy=s.player.fameBy; report.issues=[...QA.stuckUI,...QA.notes,...TB.notes];
  return {report,save:State.serialize()};
}

async function run(browser,id){
  const page=await browser.newPage({viewport:{width:960,height:540},locale:'ko-KR'});
  const errors=[], seed=6121900+id;
  let timer;
  try{
    page.on('pageerror',e=>errors.push(e.stack));
    page.on('console',m=>{
      if(m.type()==='error')errors.push(m.text());
      if(m.text().startsWith('사교 '))console.log(id,m.text(),errors.slice(0,1));
    });
    await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
    await page.addInitScript(x=>{window.__QA_SEED=x;},seed);
    for(const f of ['qalib.js','../qa_trade/tradebot.js'])await page.addInitScript({path:path.resolve(__dirname,f)});
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.G?.Game?.sceneName==='title',null,{timeout:120000,polling:100});
    const {report,save}=await Promise.race([page.evaluate(play,{id,nation:nations[id-1],seed}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('회차 시간 초과')),1550000);})]);
    write(id+'-before',save);write(id+'-run',{...report,errors});
    console.log(id,report.last,errors.slice(0,2),report.issues.slice(0,2));
    if(errors.length||report.issues.length)process.exitCode=1;
  }catch(e){console.error(id,e,errors.slice(0,3));process.exitCode=1;}
  finally{clearTimeout(timer);await page.close();}
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--allow-file-access-from-files','--disable-background-timer-throttling']});
  try{for(const id of ids)await run(browser,id);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
