/* 육상전 계략(화계·수계·낙석·유인·격려·포위·일점사)과 진격 전 고르기 화면 (2026-12-18).
   저장소 루트에서 node tests/landwar_ploys_smoke.cjs. 그림을 남기려면 LW_CAPTURE=1 (artifacts/landwar-ploys) */
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const path=require('path'),url=require('url'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:810}}),errors=[];
  page.on('pageerror',e=>{if(!errors.length)console.error(e.stack);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{
   const native=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>native(function again(t){if(window.freezeLand)native(again);else fn(t);});
  });
  await page.goto(url.pathToFileURL(path.resolve('index.html')).href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.G&&G.Game.sceneName==='title'&&!G.Scenes.title.bootPending,null,{timeout:120000});
  async function shot(name){
   await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
   const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
   assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
   if(process.env.LW_CAPTURE){
    const out=path.resolve('artifacts/landwar-ploys');fs.mkdirSync(out,{recursive:true});
    await page.screenshot({path:path.join(out,name+'.png'),timeout:60000});
   }
  }
  // ---------------------------------------------------------------- 규칙
  console.log(await page.evaluate(async()=>{
   let n=0;function check(x,t){if(!x)throw Error(t);n++;}
   G.State.newGame({name:'새벽별',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:70,int:60,mar:70,cha:60},sk:{},lg:[],diff:'normal'});
   const s=G.Game.state,B=G.LandBoard,K=G.BALANCE.landwar,P=K.ploy,L=G.LandPloys;
   s.settings.sound=0;s.settings.music=0;
   s.loc={mode:'land',city:1,lon:-9,lat:38.7,mount:{id:'horse',n:140},party:100};
   const make=(field={},opts={})=>B.create(Object.assign({party:100,guns:true,practice:true,enemy:{name:'도적 떼',kind:'bandit',n:180}},opts),
    Object.assign({region:'iberia',terr:'grass',weather:'clear',feat:[null,null,null],hillSide:['en','en','en'],wind:'calm'},field));
   const opt=(b,id)=>b.ployOptions().find(o=>o.id===id);
   const front=(b,lane)=>b.foes.filter(u=>!u.leader&&u.n>0&&u.lane===lane).sort((a,c)=>a.line-c.line)[0];
   const cast=async(b,id,lane)=>{check(b.orderPloy(id,lane),'명령 '+id);const seen=[];await b.round({ploy:i=>{seen.push(i.id);}});return seen;};

   // 군령: 시작·차례마다·상한, 지력
   let b=make();
   check(b.ploy.pts===P.start&&b.ploy.max===P.max,'시작 군령');
   check(b.ployOptions().length===7&&G.LANDWAR_PLOYS.LIST.length===7,'계략 일곱');
   const oldStat=G.R.stat;G.R.stat=k=>k==='int'?90:oldStat(k);
   const wise=make();G.R.stat=oldStat;
   check(wise.ploy.pts===P.start+1&&wise.ploy.wit>b.ploy.wit,'지력이 높으면 군령 +1 · 위력');
   await b.round({});check(b.ploy.pts===Math.min(P.max,P.start+P.turn),'차례마다 군령');
   for(let i=0;i<6&&!b.outcome();i++)await b.round({});
   check(b.ploy.pts<=P.max,'군령 상한');

   // 지형과 날씨가 정하는 것
   b=make({terr:'forest',feat:['woods','stream',null],wind:'tail'});
   let fire=opt(b,'fire');
   check(fire.ok&&fire.lanes[0].ok&&fire.lanes[0].grade==='best'&&!fire.lanes[1].ok&&fire.lanes[2].ok,'숲은 으뜸 · 개울 줄은 못 쓴다');
   check(fire.lanes[0].est>fire.lanes[2].est,'숲 줄의 예상이 더 크다');
   check(!opt(make({weather:'rain'}),'fire').ok&&!opt(make({terr:'ice'}),'fire').ok,'비와 얼음 땅');
   check(!opt(make(),'flood').ok&&!opt(make(),'rock').ok,'물길도 언덕도 없다');
   check(!opt(make({feat:['hill',null,null],hillSide:['en','en','en']}),'rock').ok,'적이 차지한 언덕');
   check(opt(make({feat:['hill',null,null],hillSide:['me','en','en']}),'rock').lanes[0].ok,'우리 언덕');
   check(opt(make({wind:'head'}),'fire').lanes.every(l=>l.grade==='risk'&&l.risk>0),'역풍은 위험');

   // 화계: 불붙은 칸 · 화상 · 바람 따라 번짐
   b=make({wind:'tail'});
   let u=front(b,1),n0=u.n,next=b.foes.find(v=>v.lane===1&&v.line===u.line+1),m0=next.n;
   let seen=await cast(b,'fire',1);
   check(seen[0]==='fire'&&seen.includes('spread'),'화계 연출과 번짐');
   check(u.n<n0&&next.n<m0&&b.ploy.used.fire===1&&b.ploy.pts===P.start-P.fire.cost+P.turn,'불탄 두 부대와 군령');
   check(b.ploy.fire.length===2&&b.ploy.fire.every(f=>f.side==='en'&&f.lane===1),'순풍은 적 뒷줄로');
   check(!opt(b,'fire').lanes[1].ok||front(b,1)!==u,'탄 자리에는 다시 못 놓는다');
   b=make({wind:'head'});const mine0=b.mine.find(v=>!v.leader&&v.line===0&&v.lane===0),me0=mine0.n;
   seen=await cast(b,'fire',0);
   check(b.ploy.fire.some(f=>f.side==='me'&&f.line===0&&f.lane===0)&&mine0.n<me0,'역풍은 우리 앞줄로');
   b=make({wind:'up'});await cast(b,'fire',1);
   check(b.ploy.fire.some(f=>f.lane===0)&&!b.ploy.fire.some(f=>f.lane===2),'옆바람은 윗줄로');
   b=make({wind:'calm'});await cast(b,'fire',1);check(b.ploy.fire.length===1,'바람이 없으면 번지지 않는다');
   await b.round({});check(!b.ploy.fire.length,'불은 두 차례 탄다');
   b=make({wind:'calm'},{enemy:{name:'들짐승',kind:'beast',n:60}});
   u=front(b,0);b.orderPloy('fire',0);let stunned=false;
   await b.round({attack:(a)=>{if(a===u)stunned=true;}});
   check(!stunned,'불에 놀란 짐승은 그 차례에 움직이지 못한다');

   // 수계: 물이 차오르고, 줄 전체를 치고 묶는다
   b=make({feat:[null,'stream',null]});
   check(b.ploy.water===P.flood.start&&opt(b,'flood').ok&&opt(b,'flood').level===1,'둑의 물 1단');
   await b.round({});check(b.ploy.water===2,'차례마다 한 단');
   const lane=b.foes.filter(v=>!v.leader&&v.n>0&&v.lane===1),before=lane.map(v=>v.n),side=front(b,0),side0=side.n;
   let acted=[];b.orderPloy('flood');
   await b.round({attack:a=>{acted.push(a);}});
   check(lane.every((v,i)=>v.n<before[i])&&side.n<side0,'개울 줄 전체와 옆줄 앞 부대');
   check(!lane.some(v=>acted.includes(v)),'물에 휩쓸린 적은 움직이지 못한다');
   check(b.ploy.water===0&&!opt(b,'flood').ok&&b.ploy.wet.en[1]>0&&!opt(b,'fire').lanes[1].ok,'다시 0단 · 젖은 줄에는 불이 안 붙는다');
   await b.round({});check(b.ploy.water===1,'물이 다시 찬다');

   // 낙석 · 유인 · 연환계 · 격려
   b=make({feat:['hill',null,null],hillSide:['me','en','en']});
   u=front(b,0);n0=u.n;await cast(b,'rock',0);
   check(u.n<n0&&!opt(b,'rock').ok,'낙석은 언덕마다 한 번');
   b=make({feat:['hill',null,null],hillSide:['me','en','en']});
   u=front(b,0);b.orderPloy('lure',0);
   let hitLure=0,hitOther=0;
   await b.round({});check(u.lured===P.lure.turns-1,'유인은 두 차례');
   const plain=opt(make({feat:['hill',null,null],hillSide:['me','en','en']}),'rock').lanes[0].est/front(make(),0).n;
   check(u.n<=0||opt(b,'rock').lanes[0].est/u.n>plain*1.2,'유인한 적에게는 연환계');
   s.mates=['liu_bei','zhang_fei','guan_yu','juliet','aramis','zhuge_liang'].map((id,i)=>({id,role:i?'none':'first',loyal:100}));
   delete s.landFormation;delete s.landCmdr;
   b=make();const cap=b.mine.find(v=>v.skill&&!v.leader);
   b.orderPloy('cheer');b.autoSkills=false;await b.round({});
   check(cap.g>=Math.min(cap.skill.cost,K.gauge.turn+P.cheer.gauge),'격려는 사기를 채운다');

   // 한 차례에 하나 · 군령이 모자라면 못 쓴다 · 끄면 예전과 같다
   b=make({wind:'tail'});b.ploy.pts=1;
   check(!b.orderPloy('fire',0)&&opt(b,'fire').short&&b.orderPloy('lure',0),'군령이 모자라다');
   check(b.orderPloy(null)&&!b.ploy.order,'취소');
   b=make({wind:'tail'});for(let i=0;i<8&&!b.outcome();i++)await b.round({});
   check(!b.ploy.cast,'고르지 않으면 계략은 없다');
   b=make({terr:'forest',feat:['woods','woods',null],wind:'tail'});b.autoPloy='smart';
   for(let i=0;i<8&&!b.outcome();i++)await b.round({});
   check(b.ploy.cast>0&&b.ploy.used.fire>0,'자동 지휘는 숲에서 불을 쓴다');

   // 포위: 적이 남지 않은 옆줄의 우리 부대와 기병이 한 면씩. 한 면도 없으면 못 쓴다
   const grp=G.LandBoard.group,clear=(b,lane)=>b.foes.forEach(u=>{if(!u.leader&&u.lane===lane)u.n=0;});
   b=make();b.mine.forEach(u=>{if(grp(u)==='cav'&&!u.leader)u.n=0;});
   check(!opt(b,'ring').ok&&opt(b,'ring').lanes.every(l=>!l.ok),'옆줄에 적이 있고 기병이 없으면 에워쌀 수 없다');
   clear(b,0);
   check(opt(b,'ring').lanes[1].ok&&opt(b,'ring').lanes[1].level===1&&!opt(b,'ring').lanes[2].ok,'빈 옆줄의 우리 부대가 한 면');
   b=make();const allLanes=opt(b,'ring').lanes.filter(l=>l.ok);
   check(allLanes.length&&allLanes.every(l=>l.level===1),'기병이 있으면 뒤로 돌아 한 면');
   clear(b,0);clear(b,2);
   check(opt(b,'ring').lanes[1].level===3&&opt(b,'ring').lanes[1].grade==='best'&&opt(b,'ring').label==='포위 3면','위·아래·뒤 세 면');
   let caught=front(b,1),flank=0;const cn=caught.n,pts=b.ploy.pts;
   check(b.orderPloy('ring',1),'명령 ring');seen=[];
   await b.round({ploy:i=>{seen.push(i.id+(i.level||''));},attack:(u,t,mode)=>{if(mode==='flank'){flank++;check(t.length===1&&t[0]===caught&&u.side==='me','에워싼 부대가 그 적을 친다');}}});
   check(seen.includes('ring3')&&flank>=1&&flank<=3&&b.ploy.used.ring===1,'에워싼 부대들이 곧바로 친다 '+flank);
   check(caught.n<cn&&(caught.n===0||(caught.ringed===P.ring.turns-1&&caught.ringLevel===3)),'에워싸인 적은 맞고, 두 차례 동안 에워싸여 있다');
   check(b.ploy.pts===Math.min(P.max,pts-P.ring.cost+P.turn),'포위의 군령');
   b=make({wind:'tail'});caught=front(b,1);caught.n=caught.n0=400;await cast(b,'ring',1);
   if(caught.n>0)check(!opt(b,'ring').lanes[1].ok&&(!opt(b,'fire').lanes[1].ok||opt(b,'fire').lanes[1].note.includes('연환계')),'에워싼 적은 다시 에워싸지 않고, 계략은 연환계');

   // 일점사: 총병·포병·기병이 겨눈 줄의 앞 부대를 맨 먼저 친다. 쓰러지면 같은 줄의 다음 부대로. 그 줄을 뚫으면 군령을 돌려받는다
   b=make();const file=()=>b.foes.filter(u=>!u.leader&&u.n>0&&u.lane===2).sort((a,c)=>a.line-c.line);
   let firsts=0,wrong=0;const head=front(b,2);head.n=head.n0=300;
   check(b.orderPloy('aim',2),'명령 aim');
   await b.round({attack:(u,t,mode)=>{if(u.side!=='me'||mode)return;const g=grp(u);if(g==='inf'||g==='adm')return;const f=file()[0];if(!f)return;firsts++;if(t[0]!==f)wrong++;}});
   check(firsts>0&&!wrong,'총병·포병·기병이 겨눈 부대를 맨 먼저 친다 '+firsts);
   check(b.aim==null&&b.aimLane==null&&b.ploy.used.aim===1&&!b.ploy.refunds,'차례가 끝나면 풀리고, 뚫지 못하면 군령은 그대로');
   b=make();b.foes.forEach(u=>{if(!u.leader&&u.lane===0)u.n=1;});const ptsWas=b.ploy.pts;seen=await cast(b,"aim",0);
   check(!b.foes.some(u=>!u.leader&&u.n>0&&u.lane===0)&&b.ploy.refunds===1&&seen.includes('aimDone'),'그 줄을 뚫으면 돌파');
   check(b.ploy.pts===Math.min(P.max,Math.min(P.max,ptsWas-P.aim.cost+P.aim.refund)+P.turn),'돌파하면 군령을 돌려받는다');
   check(b.outcome()||!front(b,1)||front(b,1).ringed||!b.mine.some(u=>!u.leader&&!u.stun&&u.n>0&&u.lane===0)||opt(b,'ring').lanes[1].note.includes('윗줄이 옆'),'뚫린 줄은 포위의 한 면이 된다');
   b=make();b.mine.forEach(u=>{const g=grp(u);if(!u.leader&&g!=='inf')u.n=0;});
   check(!opt(b,'aim').ok,'총병·포병·기병이 없으면 일점사를 못 쓴다');
   // 거대한 짐승은 지휘부 한 부대뿐이다. 겨눈 뒤 공격 순서가 와도 표적이 풀리지 않아야 한다.
   async function firstShot(aim){
    const board=make({},{enemy:{name:'거대한 짐승',kind:'beast',n:400,giant:{pow:1}},autoSkills:false});
    const giant=board.foes[0];let loss;
    if(aim)check(board.orderPloy('aim',giant.lane),'거대한 짐승에게 일점사 명령');
    await board.round({attack:(u,t,mode)=>{
     if(loss!=null||mode)return;
     check(u.side==='me'&&grp(u)==='art'&&t[0]===giant&&(!aim||board.aim===giant),'첫 포격의 표적은 거대한 짐승');
    },recover:()=>{if(loss==null)loss=giant.n0-giant.n+giant.wound;}});
    check(!board.aim&&!board.ploy.refunds,'차례가 끝나면 조준이 풀리고 돌파 보상은 없다');
    return loss;
   }
   const rand=G.U.rf;
   try{
    G.U.rf=(lo,hi)=>(lo+hi)/2;
    const normalShot=await firstShot(false),focused=await firstShot(true);
    check(normalShot>0&&Math.abs(focused/normalShot-(1+(P.aim.hit-1)*P.giant))<1e-8,'거대한 짐승은 일점사 추가 피해만 절반');
   }finally{G.U.rf=rand;}

   // 제갈량의 동남풍은 바람을 돌린다
   b=make({wind:'head'});const zl=b.mine.find(v=>v.cmdr==='zhuge_liang');
   if(zl){zl.g=zl.skill.cost;b.turn=1;b.request(zl);await b.round({});check(b.field.wind==='tail','동남풍');}

   // 전공: 잃은 대원이 적을수록 별 · 계략이 통한 판만 포상
   const gold0=s.player.gold;
   b=make({wind:'tail'},{practice:false});await cast(b,'fire',0);b.foes.forEach(v=>{v.n=0;});
   let r=b.settle('win');
   check(r.merit&&r.merit.stars>=1&&r.merit.ploys===1&&r.merit.bonus===Math.round((r.spoils.gold-r.merit.bonus-(r.spoils.sale||0)-(r.spoils.loot||0))*P.merit.gold[r.merit.stars-1]),'전공 포상');
   check(s.player.gold===gold0+r.spoils.gold,'포상까지 받은 금화');
   b=make({},{practice:false});b.turn=1;b.foes.forEach(v=>{v.n=0;});r=b.settle('win');
   check(r.merit.stars===3&&!r.merit.bonus&&!r.spoils.merit,'계략 없이 이기면 포상은 없다');
   const save=G.State.deserialize(G.State.serialize());check(save.settings.landAuto===s.settings.landAuto,'일지');
   s.mates=[];
   return {rules:n};
  }));
  // ---------------------------------------------------------------- 화면: 고르기 → 진격
  await page.evaluate(()=>{
   const s=G.Game.state;
   s.mates=['liu_bei','zhang_fei','guan_yu','juliet','aramis'].map((id,i)=>({id,role:i?'none':'first',loyal:100}));
   delete s.landFormation;delete s.landCmdr;delete s.settings.landAuto;
   G.U.shuffle=a=>a;
   window.endLand=G.Games.landWar({enemy:{name:'숲의 도적 떼',kind:'bandit',n:170},party:100,terr:'forest',guns:true,wind:'tail'});
  });
  await page.waitForFunction(()=>!document.querySelector('#boot-loader')?.getBoundingClientRect().height||getComputedStyle(document.querySelector('#boot-loader')).opacity==='0',null,{polling:100});
  await page.evaluate(()=>G.Games._landDebug.draw());
  await shot('1_form');
  await page.locator('.lw-go').click();
  await page.waitForFunction(()=>!!G.Games._landDebug.plan());
  assert.equal(await page.locator('.lw-ploy').count(),7);
  assert.equal(await page.locator('.lw-advance').isEnabled(),true);
  console.log(await page.evaluate(()=>{
   const D=G.Games._landDebug,el=document.querySelector('.lw-window .content');
   function check(x,t){if(!x)throw Error(t);}
   check(D.wind()==='tail'&&D.board.turn===0&&D.plan(),'진격 전에 멈춘다');
   check(el.scrollHeight<=el.clientHeight+2,'화면 잘림 '+el.scrollHeight+'/'+el.clientHeight);
   check(document.querySelector('.lw-ploy[data-ploy=rock]').disabled&&!document.querySelector('.lw-ploy[data-ploy=fire]').disabled,'못 쓰는 패는 잠긴다');
   D.draw();return {feat:D.state().feat,pts:D.board.ploy.pts};
  }));
  await shot('2_plan');
  await page.locator('.lw-ploy[data-ploy=fire]').click();
  assert.equal(await page.evaluate(()=>G.Games._landDebug.plan().sel),'fire');
  await page.evaluate(()=>G.Games._landDebug.draw());
  await shot('3_lanes');
  // 전장에서 윗줄(숲)을 누른다
  const stage=page.locator('.lw-stage canvas'),box=await stage.boundingBox(),grid=await page.evaluate(()=>G.FX.landwar.grid);
  await page.mouse.click(box.x+box.width*.75,box.y+(grid.y[0]-20)/grid.worldH*box.height);
  assert.deepEqual(await page.evaluate(()=>G.Games._landDebug.board.ploy.order),{id:'fire',lane:0});
  assert.match(await page.locator('.lw-advance').textContent(),/계략/);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>G.Games._landDebug.board.ploy.order),null);
  await page.keyboard.press('1');await page.keyboard.press('ArrowDown');
  assert.equal(await page.evaluate(()=>G.Games._landDebug.board.ploy.order.id),'fire');
  console.log(await page.evaluate(async()=>{
   const D=G.Games._landDebug,B=D.board;
   function check(x,t){if(!x)throw Error(t);}
   window.freezeLand=true;
   const lane=B.ploy.order.lane,target=B.foes.filter(u=>!u.leader&&u.lane===lane).sort((a,b)=>a.line-b.line)[0],n0=target.n;
   D.go();await new Promise(r=>setTimeout(r,0));
   check(!D.plan()&&B.turn===1,'진격');
   let kinds=new Set(),cut=false;
   for(let i=0;i<4000&&!B.ploy.fire.length;i++){D.advance(1/30);await Promise.resolve();D.effects().forEach(e=>kinds.add(e.kind));}
   check(B.ploy.fire.length===1&&target.n<n0,'불이 붙고 병력이 준다');
   check(kinds.has('fireArrow')&&kinds.has('flameBurst'),'불화살과 불길');
   for(let i=0;i<6;i++){D.advance(1/30);await Promise.resolve();}
   check(D.effects().some(e=>e.kind==='numPop')&&D.effects().some(e=>e.kind==='hitSpark'),'피해 숫자와 불꽃');
   D.draw();
   return {fire:B.ploy.fire.length,lost:n0-target.n};
  }));
  await shot('4_fire');
  console.log(await page.evaluate(async()=>{
   const D=G.Games._landDebug,B=D.board;
   function check(x,t){if(!x)throw Error(t);}
   for(let i=0;i<9000&&!D.plan()&&!B.result;i++){D.advance(1/30);await Promise.resolve();}
   check(B.result||D.plan(),'다음 차례의 고르기');
   const spread=B.ploy.fire.length;
   // 「계략 자동」으로 바꾸면 멈추지 않는다
   if(!B.result){
    const auto=document.querySelector('.lw-autoplan');auto.click();await new Promise(r=>setTimeout(r,0));
    check(!D.plan()&&G.Game.state.settings.landAuto===true&&B.autoPloy==='smart','계략 자동');
   }
   for(let i=0;i<30000&&!B.result;i++){D.advance(1/30);await Promise.resolve();}
   check(B.result&&!D.plan(),'끝까지');
   D.draw();window.freezeLand=false;
   return {res:B.result.res,merit:B.result.merit,turn:B.turn,used:B.ploy.used,spread};
  }));
  assert.equal(await page.locator('.lw-ploys').isHidden(),true);
  if(await page.evaluate(()=>G.Games._landDebug.board.result.res==='win'))assert.equal(await page.locator('.lw-merit').count(),1);
  await shot('5_result');
  await page.evaluate(()=>{delete G.Game.state.settings.landAuto;});
  assert.deepEqual(errors,[]);console.log('육상전 계략 시험 통과');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
