/* 저장 일지 없이 가로 전장의 편성·자동 진행·사기 발동·전리품·전장 순서를 확인한다.
   저장소 루트에서 node tests/landwar_grid_smoke.cjs. 그림을 남기려면 LW_CAPTURE=1 */
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const path=require('path'),url=require('url'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:810}}),errors=[];
  page.on('pageerror',e=>{if(!errors.length)console.error(e.stack);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(url.pathToFileURL(path.resolve('index.html')).href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.G&&G.Game.sceneName==='title'&&!G.Scenes.title.bootPending,null,{timeout:120000});
  async function shot(name){
   await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
   const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
   assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
   if(process.env.LW_CAPTURE){
    const out=path.resolve('artifacts/landwar-grid');fs.mkdirSync(out,{recursive:true});
    await page.screenshot({path:path.join(out,name+'.png'),timeout:60000});
   }
  }
  console.log(await page.evaluate(async()=>{
   function check(x,t){if(!x)throw Error(t);}
   G.State.newGame({name:'새벽별',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:70,int:60,mar:70,cha:60},sk:{},lg:[],diff:'normal'});
   const s=G.Game.state, B=G.LandBoard, A=G.LandSquad, F=G.LandField;
   s.settings.sound=0;s.settings.music=0;s.settings.res=.35;
   s.loc={mode:'land',city:190,lon:126.97,lat:37.57,mount:{id:'horse',n:140},party:100};
   const hist={}; let count=0;
   for(const r of Object.keys(G.LANDWAR_ART.regions)){
    for(const city of [true,false]){
     let st=hist,last;
     for(let cycle=0;cycle<3;cycle++){
      const seen=new Set();
      for(let j=0;j<5;j++){
       const p=F.pick(st,r,city);
       check(p.index!==last&&!seen.has(p.index),'전장 반복 '+r);
       check(p.keys.every(a=>!a.length||G.Img.pick(a)),'전장 그림 '+r);
       seen.add(p.index);last=p.index;st=JSON.parse(JSON.stringify(st));count++;
      }
     }
    }
   }
   const make=(opts={},region='iberia')=>B.create(Object.assign({party:100,guns:true,enemy:{name:'수비대',kind:'garrison',n:180}},opts),
    {region,terr:'grass',weather:'clear',feat:[null,null,null],hillSide:['en','en','en']});
   for(const [i,region] of A.regions.entries()){
    const b=make({},region), foe=b.foes.find(u=>u.special);
    check(A.cell(foe)===(foe.special.early?21:24+i)&&A.layout(foe,0,0,-1,1).length===8&&A.layout({...foe,figures:5},0,0,-1,1).length===5,region);
   }
   check(Object.keys(G.LANDWAR.SPECIAL).length===A.regions.length,'지역 부대 수');
   check(make({party:1}).mine.length===1,'제독 혼자');
   check(make({party:4}).mine.length===4,'소규모');
   const old=make({guns:false});check(!old.allowed(old.mine[0],'art'),'포병 조건');
   for(const group of ['inf','cav','gun','art']){
    const b=make(),u=b.mine[0];
    b.mine.slice(0,9).forEach((v,i)=>check(b.change(v,i<6?group:group==='inf'?'gun':'inf'),'병종 변경'));
    check(b.level(u)===2&&b.repeat(u)===({inf:1,cav:3,gun:2,art:2})[group],'6부대 '+group);
    const t=b.targets(u);
    check(t.length===({inf:2,cav:3,gun:6,art:10})[group],'사거리 '+group);
    if(group==='art'){await b.attack(u,t,1,{});check(t.every(v=>v.burn),'전체 화상');}
    if(group==='inf'){b.hit(u,8,{});check(b.mine[1].n<b.mine[1].n0,'피해 분배');}
    b.mine[5].n=0;check(b.level(u)===1,'6에서 5');
    b.mine[4].n=b.mine[3].n=0;check(b.level(u)===1,'3부대');
    b.mine[2].n=0;check(!b.level(u)&&b.repeat(u)===1,'3에서 2');
   }
   let g=make({conquest:true});g.foes.at(-1).n=0;check(!g.outcome(),'점령전 계속');
   check(await make({hold:1}).round()==='win','버티기');
   check(await make({halt:{turn:1}}).round()==='truce','휴전');
   let gold=s.player.gold;
   for(const practice of [true,false]){
    const b=make({practice});b.turn=1;b.mine[0].n=0;
    const r=b.settle(practice?'win':'skip');
    check(r.dead===0&&s.player.gold===gold,'모의전과 건너뛰기');
   }
   const saveSkill=G.R.skillRead,saveChance=G.U.chance;
   try {
    G.U.chance=p=>p>0;
    let low;
    for(const med of [0,3]){
     G.R.skillRead=k=>k==='med'?med:saveSkill(k);
     const n=med?80:40,b=make({enemy:{kind:'bandit',n}});b.turn=1;b.mine[0].n=0;
     const r=b.settle('win'),pr=r.spoils;
     if(!med)low=r.back;else check(low<r.back,'의학 복귀');
     check(pr.paid&&pr.gold-(pr.sale||0)===G.BALANCE.pirateLoot*(n/40),'금화 비례');
     check(pr.items.length===n/40&&pr.goods[0].q+pr.goods[0].sold===Math.round(.3*n),'물건과 짐');
     check(b.settle('win')===r&&s.player.gold===gold+pr.gold,'중복 정산 방지');gold=s.player.gold;
    }
   }finally{G.R.skillRead=saveSkill;G.U.chance=saveChance;}
   s.mates=['liu_bei','zhang_fei','guan_yu','d_artagnan','shakespeare','aramis','aladdin','juliet','ali_baba','scheherazade','anne_hathaway','romeo','snow_white'].map((id,i)=>({id,role:i?'none':'first',loyal:100}));
   s.landCmdr=['none','guan_yu','guan_yu'];
   const b=make({autoSkills:false});check(b.mine.length===10&&new Set(b.mine.map(u=>u.cmdr)).size===10,'옛 일지 중복 지휘관');
   check(b.admiral()[2]===Math.max(G.R.stat('mar'),G.R.mateStats(s.mates[0]).st[2])*2,'부관 능력');
   b.turn=1;let v=b.mine[0];v.g=v.skill.cost;check(b.request(v)&&!b.request(v),'한 번만 예약');
   v.n=0;await b.round();check(!b.used[v.cmdr],'전멸한 부대장 발동 취소');
   delete s.landCmdr;
   const native=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>native(function again(t){if(window.freezeLand)native(again);else fn(t);});
   window.endLand=G.Games.landWar({enemy:{name:'한양 수비대',kind:'garrison',n:174},party:100,terr:'grass',guns:true,cityId:190,conquest:true});
   return {count,regions:A.regions.length};
  }));
  await page.waitForFunction(()=>!document.querySelector('#boot-loader')?.getBoundingClientRect().height||getComputedStyle(document.querySelector('#boot-loader')).opacity==='0',null,{polling:100});
  await page.evaluate(()=>G.Games._landDebug.draw());
  await shot('form');
  for(const num of [5,8]){
   await page.locator('.lw-size').click();
   assert.equal(await page.evaluate(()=>G.Games._landDebug.mine.concat(G.Games._landDebug.foes).reduce((n,u)=>n+G.LandSquad.layout(u,0,0,1,u.n).length,0)),20*num);
  }
  const stage=page.locator('.lw-stage canvas'), r=await stage.boundingBox();
  const grid=await page.evaluate(()=>G.FX.landwar.grid);
  const move=(a,b)=>page.mouse.move(r.x+grid.x[a]/grid.worldW*r.width,r.y+grid.y[b]/grid.worldH*r.height,{steps:4});
  await move(0,0);await page.mouse.down();await move(2,2);await page.mouse.up();
  assert.equal(await page.evaluate(()=>G.LandBoard.slot(G.Games._landDebug.mine[0])),8);
  await page.locator('.lw-types button[data-type=gun]').click();
  await page.locator('.lw-commander[aria-label=부대장]').selectOption('juliet');
  await page.locator('.lw-commander[aria-label=부관]').selectOption('liu_bei');
  assert.equal(await page.locator('.lw-friendly button').count(),11);
  assert.equal(await page.locator('.lw-hostile .lw-face').count(),11);
  console.log(await page.evaluate(async()=>{
   const D=G.Games._landDebug,B=D.board,gun=D.mine[0],inf=D.mine[1];
   window.freezeLand=true;
   function check(x,t){if(!x)throw Error(t);}
   check(gun.type==='gun'&&gun.cmdr==='juliet'&&new Set(D.mine.map(v=>v.cmdr)).size===10,'부대장 배치');
   const el=document.querySelector('.lw-window .content');
   check(el.scrollHeight<=el.clientHeight+2,'화면 잘림 '+el.scrollHeight+'/'+el.clientHeight);
   const run=async(u)=>{
    let ended=false,states=[],part=0,initial=u.x;
    const promise=D.strike(u).then(()=>{ended=true;});
    for(let i=0;i<480&&!ended;i++){
     D.advance(1/60);await Promise.resolve();
     let a=D.motion(u);if(states.at(-1)!==a)states.push(a);
     part=Math.max(part,...D.mine.map(o=>o.part||0));
    }
    check(ended&&u.x===initial&&D.mine.every(o=>!o.part),'복귀');await promise;
    return [states.join(','),part];
   };
   const first=await run(inf),second=await run(gun);
   check(first[0].includes('charge,attack,back,idle'),'보병 동작 '+first);
   check(second[0].includes('attack,idle')&&second[1]===1,'사격·길 비키기 '+second);
   document.querySelector('.lw-go').click();
   D.draw();return {first,second};
  }));
  await shot('fight');
  console.log(await page.evaluate(async()=>{
   const D=G.Games._landDebug,B=D.board,gun=D.mine[0];
   function check(x,t){if(!x)throw Error(t);}
   check(gun.g===3&&!B.autoSkills,'첫 차례 사기');
   for(let i=0;i<5000 && B.turn<2;i++){D.advance(1/30);await Promise.resolve();}
   check(gun.g===gun.skill.cost&&!B.used.juliet,'두 번째 차례 발동 대기');
   D.draw();return {turn:B.turn};
  }));
  await shot('ready');
  console.log(await page.evaluate(async()=>{
   const D=G.Games._landDebug,B=D.board;
   const button=document.querySelector('.lw-friendly .is-ready[aria-label*="줄리엣"]');
   if(!button) throw Error('사기 버튼');
   button.click();button.click();
   for(let i=0;i<800&&!B.used.juliet;i++){D.advance(1/30);await Promise.resolve();}
   if(B.used.juliet!==1||D.mine[0].g!==0)throw Error('수동 발동');
   document.querySelector('.lw-btns [aria-pressed]').click();
   if(!B.autoSkills)throw Error('특기 자동');
   for(let i=0;i<18000&&!B.result;i++){D.advance(1/30);await Promise.resolve();}
   if(!B.result)throw Error('자동 종료 실패');
   D.draw();window.freezeLand=false;
   return {result:B.result.res,skills:B.used};
  }));
  await shot('result');
  assert.deepEqual(errors,[]);console.log('육상전 시험 통과');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
