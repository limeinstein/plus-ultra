/* 육상전의 진격 연출과 함성 (2026-12-18): 차례에 맞춰 다가서고, 보병은 멈추고, 총병·포병은 다시 재고, 기병은 크게 돌아 물러난다.
   편성 칸과 판정은 그대로인지도 함께 본다. 저장소 루트에서 node tests/landwar_front_smoke.cjs. 그림을 남기려면 LW_CAPTURE=1 (artifacts/landwar-front) */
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
   await page.evaluate(()=>G.Games._landDebug&&G.Games._landDebug.draw());
   await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
   const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
   assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
   if(process.env.LW_CAPTURE){
    const out=path.resolve('artifacts/landwar-front');fs.mkdirSync(out,{recursive:true});
    await page.evaluate(()=>G.Games._landDebug&&G.Games._landDebug.draw());
    await page.screenshot({path:path.join(out,name+'.png'),timeout:60000});
   }
  }
  await page.evaluate(()=>{
   G.State.newGame({name:'새벽별',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:70,int:60,mar:70,cha:60},sk:{},lg:[],diff:'normal'});
   const s=G.Game.state;
   s.settings.sound=0;s.settings.music=0;s.settings.res=.35;
   s.loc={mode:'land',city:1,lon:-9,lat:38.7,mount:{id:'horse',n:60},party:100};
   s.mates=['liu_bei','zhang_fei','guan_yu','aramis','juliet','d_artagnan'].map((id,i)=>({id,role:i?'none':'first',loyal:100}));
   delete s.landFormation;delete s.landCmdr;delete s.settings.landAuto;
   window.freezeLand=true;
   // 소리를 끈 채로도 어느 부대가 무엇을 외쳤는지는 남는다 (D.cries)
   window.endLand=G.Games.landWar({enemy:{name:'들판의 수비대',kind:'garrison',n:150},party:100,terr:'grass',guns:true,wind:'calm'});
   // 보병 3 · 기병 3 · 총병 2 · 포병 1로 맞춘다 (앞줄 보병, 가운뎃줄 기병, 뒷줄 총·포)
   const D=G.Games._landDebug,B=D.board;
   window.until=async(test,limit=6000)=>{for(let i=0;i<limit;i++){if(test())return true;D.advance(1/30);await Promise.resolve();}return false;};
  });
  await page.waitForFunction(()=>!document.querySelector('#boot-loader')?.getBoundingClientRect().height||getComputedStyle(document.querySelector('#boot-loader')).opacity==='0',null,{polling:100});
  await shot('1_form');
  // ---------------------------------------------------------------- 첫 차례: 고르는 동안은 제자리, 진격하면 한 걸음
  console.log(await page.evaluate(async()=>{
   let n=0;function check(x,t){if(!x)throw Error(t);n++;}
   const D=G.Games._landDebug,B=D.board,W=G.FX.landwar.grid.worldW,K=G.FX.landwar.fieldBattle.front,R=K.order;
   const all=()=>D.mine.concat(D.foes);
   const cells=all().map(u=>[u.side,u.line,u.lane,G.LandBoard.slot(u)].join());
   document.querySelector('.lw-go').click();
   check(D.plan()&&B.turn===0,'진격 전에 멈춘다');
   const field=D.front();
   check(field&&all().every(u=>u.troop&&u.troop.rank.length>=1),'병사마다 발 위치');
   const cell=all().map(u=>[u.x,u.y]);
   for(let i=0;i<20;i++){D.advance(1/30);await Promise.resolve();}
   check(all().every((u,i)=>Math.abs(u.x-cell[i][0])<12&&Math.abs(u.y-cell[i][1])<12),'전투가 시작돼도 편성한 자리에서 튀지 않는다');
   const start=all().map(u=>u.x);
   for(let i=0;i<40;i++){D.advance(1/30);await Promise.resolve();}
   check(all().every((u,i)=>Math.abs(u.x-start[i])<1.5),'고르는 동안 제자리');
   check(D.camera().zoom<1.02,'고를 때에는 전장 전체');
   check(D.cries().filter(c=>c.name==='landCry').length>=4,'전투 개시와 함께 함성이 터진다');
   window.cells=cells;window.startX=start;
   return {checks:n,units:all().length};
  }));
  await shot('2_plan');
  console.log(await page.evaluate(async()=>{
   let n=0;function check(x,t){if(!x)throw Error(t);n++;}
   const D=G.Games._landDebug,B=D.board,W=G.FX.landwar.grid.worldW,K=G.FX.landwar.fieldBattle.front,R=K.order,C=G.FX.landwar.chorus;
   const all=()=>D.mine.concat(D.foes),foot=u=>!u.leader&&!u.troop.art&&!u.troop.horse;
   D.go();
   await until(()=>all().some(u=>u.troop.mode==='march'),200);
   const marching=all().filter(u=>u.n>0&&u.troop.mode==='march');
   check(marching.length>=6&&marching.every(u=>foot(u)||u.troop.horse||u.leader),'양군이 함께 걸음을 뗀다 '+marching.length);
   // 2) 다 멈춘 뒤에야 첫 공격이 나온다
   let early=false;
   await until(()=>{ if(D.effects().some(e=>e.kind==='num'||e.kind==='numPop'))early=early||!D.front().settled(); return D.front().settled(); },800);
   check(!early,'걸음을 멈추기 전에는 치지 않는다');
   const mineFoot=D.mine.filter(u=>u.n>0&&foot(u)&&!u.troop.gun),foesFoot=D.foes.filter(u=>u.n>0&&foot(u)&&!u.troop.gun);
   check(mineFoot.every(u=>u.x>startX[all().indexOf(u)]+20)&&foesFoot.some(u=>u.x<startX[all().indexOf(u)]-20),'보병이 다가섰다');
   check(mineFoot.every(u=>u.troop.ax<=W/2+R.contact)&&foesFoot.every(u=>u.troop.ax>=W/2-R.contact),'첫 걸음에 중앙을 넘지 않는다');
   check(all().every(u=>cells[all().indexOf(u)]===[u.side,u.line,u.lane,G.LandBoard.slot(u)].join()),'편성 칸은 그대로');
   return {checks:n,marching:marching.length};
  }));
  await shot('3_advance');
  // ---------------------------------------------------------------- 차례가 끝날 때: 보병은 멈추고, 총·포는 재고, 기병은 돌아간다
  console.log(await page.evaluate(async()=>{
   let n=0;function check(x,t){if(!x)throw Error(t);n++;}
   const D=G.Games._landDebug,B=D.board,W=G.FX.landwar.grid.worldW,K=G.FX.landwar.fieldBattle.front,R=K.order;
   const all=()=>D.mine.concat(D.foes),foot=u=>!u.leader&&!u.troop.art&&!u.troop.horse;
   const seen={wheel:false,reload:false,far:0,zoom:1,pose:false,both:0,frames:0,lanes:0,side:0,away:false,guard:false,strike:false,gunFence:false};
   const fencing=list=>list.filter(u=>u.n>0).reduce((a,u)=>a+u.troop.rank.filter(p=>p.paired).length,0);
   const watch=()=>{
    // 맞닿은 앞줄은 양쪽이 함께 겨룬다 (차례를 기다리는 동안에도)
    const me=fencing(D.mine),en=fencing(D.foes);seen.frames++;
    if(me>0&&en>0)seen.both++;
    seen.lanes=Math.max(seen.lanes,new Set(D.front().bouts().filter(b=>b.both).map(b=>b.a.lane)).size);
    all().forEach(u=>{
     if(!u.n)return;
     if((u.troop.gun||u.troop.art)&&u.troop.rank.some(p=>p.paired))seen.gunFence=true;
     u.troop.rank.forEach((p,i)=>{if(!p.paired||D.motion(u)!=='idle')return;const st=D.pose(u,i).stage;if(['windup','impact','follow','recover'].includes(st))seen.strike=true;else seen.guard=true;});
    });
    D.mine.forEach(u=>{
     // 기병은 말머리를 돌려 돌아온다: 옆으로 도는 순간이 있고, 돌아올 때에는 뒤를 본다
     if(u.n>0&&u.troop.horse&&u.troop.mode==='wheel'){
      if(u.troop.hx!=null)seen.side=Math.max(seen.side,Math.abs(u.troop.hz));
      if(u.troop.face===-1&&u.troop.hx<-.8)seen.away=true;
     }
     if(u.n>0&&u.troop.horse&&u.troop.mode==='wheel'){seen.wheel=true;seen.far=Math.max(seen.far,u.x);}
     if(u.n>0&&u.reloadUntil>D.now()){seen.reload=true;if(D.motion(u)==='reload'&&D.pose(u,1).stage==='reload')seen.pose=true;}
    });
    seen.zoom=Math.max(seen.zoom,D.camera().zoom);
   };
   const ok=await until(()=>{watch();return !!D.plan()||!!B.result;},9000);
   check(ok,'둘째 차례의 고르기까지');
   if(!B.result){
    check(B.turn===1&&D.plan(),'한 차례가 끝나면 멈춘다');
    // 멈춤: 조금 더 흘려 보내도 보병은 그 자리다 (기병은 돌아오는 중일 수 있다)
    await until(()=>D.mine.concat(D.foes).every(u=>!u.n||u.troop.mode==='hold'&&u.moveSpeed<1),1500);
    const at=all().map(u=>u.x);
    for(let i=0;i<30;i++){D.advance(1/30);await Promise.resolve();}
    check(all().every((u,i)=>!u.n||Math.abs(u.x-at[i])<1.5),'고르는 동안 모두 멈춰 있다');
    check(all().every(u=>!u.n||u.troop.mode==='hold'),'대형 유지');
    const line=Math.max(...D.mine.filter(u=>u.n>0&&foot(u)).map(u=>u.troop.ax));
    const riders=D.mine.filter(u=>u.n>0&&u.troop.horse);
    check(riders.length>0&&riders.every(u=>u.troop.ax<line-R.cavBack*.6&&u.troop.drive===1&&u.troop.face===1),'기병은 보병 뒤로 돌아와 적을 본다');
    check(D.camera().zoom<1.3,'시점');
   }
   check(seen.wheel&&seen.far>W/2,'기병이 적진까지 달려갔다가 크게 돈다 '+Math.round(seen.far));
   check(seen.side>.9&&seen.away,'기병은 말머리를 돌려(U턴) 돌아온다 '+seen.side.toFixed(2));
   check(seen.both>seen.frames*.25&&seen.lanes>=2,'전선의 여러 줄에서 양쪽이 함께 겨룬다 '+seen.both+'/'+seen.frames+' · '+seen.lanes+'줄');
   check(seen.strike&&seen.guard&&!seen.gunFence,'겨루는 병사는 치고 막기를 주고받고, 총병·포병은 끼지 않는다');
   check(seen.reload&&seen.pose,'총병·포병의 장전 동작');
   check(seen.zoom>1.05,'공격하는 곳으로 화면을 당긴다 '+seen.zoom.toFixed(2));
   check(all().every(u=>cells[all().indexOf(u)]===[u.side,u.line,u.lane,G.LandBoard.slot(u)].join()),'편성 칸은 그대로');
   return {checks:n,seen};
  }));
  await shot('4_hold');
  // ---------------------------------------------------------------- 함성: 개전의 선창·응답·적의 맞받음, 부대마다 다른 목소리
  console.log(await page.evaluate(()=>{
   let n=0;function check(x,t){if(!x)throw Error(t);n++;}
   const D=G.Games._landDebug,C=G.FX.landwar.chorus;
   const cries=D.cries().filter(c=>c.name==='landCry'), t0=cries[0].t;
   const call=cries.filter(c=>c.side==='me'&&c.t-t0<C.delay[2]+.05);
   check(call.length===3&&new Set(call.map(c=>c.take)).size===3,'개전: 아군 세 목소리 '+call.length);
   check(call[0].gain>call[1].gain&&call[1].gain>call[2].gain,'선창이 가장 크다');
   const answer=cries.filter(c=>c.side==='en'&&c.t-t0>=C.answer-.01&&c.t-t0<C.answer+C.delay[2]+.1);
   check(answer.length>=2&&answer.every(c=>c.gain<call[0].gain),'적진이 맞받아 외친다 '+answer.length);
   const rates=new Set(D.cries().map(c=>c.side+c.slot+':'+c.rate.toFixed(3)));
   const bySlot={};D.cries().forEach(c=>{bySlot[c.side+c.slot]=c.rate;});
   check(new Set(Object.values(bySlot).map(r=>r.toFixed(3))).size>=Math.min(4,Object.keys(bySlot).length),'부대마다 다른 음높이');
   check(D.cries().filter(c=>c.side==='en').every(c=>c.rate<1.14*C.enemyPitch+.001),'적 진영은 조금 낮다');
   return {checks:n,cries:D.cries().length,voices:Object.keys(bySlot).length};
  }));
  // ---------------------------------------------------------------- 끝까지: 적이 무너지면 중앙을 넘어 밀고 들어간다. 사기가 오르면 다시 외친다
  console.log(await page.evaluate(async()=>{
   let n=0;function check(x,t){if(!x)throw Error(t);n++;}
   const D=G.Games._landDebug,B=D.board,W=G.FX.landwar.grid.worldW,R=G.FX.landwar.fieldBattle.front.order;
   const all=()=>D.mine.concat(D.foes),foot=u=>!u.leader&&!u.troop.art&&!u.troop.horse;
   let deepest=0,turns=0,rallies=0,last=D.cries().length,stuck=0;
   for(let i=0;i<60000&&!B.result;i++){
    if(D.plan()){
     turns++;
     const before=D.cries().filter(c=>c.name==='landCry').length;
     D.go();
     for(let j=0;j<12;j++){D.advance(1/30);await Promise.resolve();}
     if(D.cries().filter(c=>c.name==='landCry').length>before)rallies++;
    }
    D.advance(1/30);await Promise.resolve();
    D.mine.forEach(u=>{if(u.n>0&&foot(u)&&u.troop.mode==='hold')deepest=Math.max(deepest,u.troop.ax);});
   }
   check(B.result,'끝까지 간다');
   check(all().every(u=>cells[all().indexOf(u)]===[u.side,u.line,u.lane,G.LandBoard.slot(u)].join()),'편성 칸은 끝까지 그대로');
   if(B.result.res==='win')check(deepest>W/2+R.contact,'이기는 쪽 보병이 중앙을 넘어 들어가 멈춰 선다 '+Math.round(deepest));
   check(turns<2||rallies>=1,'사기가 오른 차례에 함성 '+rallies+'/'+turns);
   D.draw();
   return {checks:n,result:B.result.res,turns,deepest:Math.round(deepest),rallies};
  }));
  await shot('5_result');
  await page.evaluate(async()=>{window.freezeLand=false;const D=G.Games._landDebug;if(D)D.close();await window.endLand;});
  // ---------------------------------------------------------------- 빠른 결말(fastEnd)은 전장 판 없이 예전처럼 끝난다
  console.log(await page.evaluate(async()=>{
   const done=G.Games.landWar({enemy:{name:'도적',kind:'bandit',n:30},party:100,terr:'grass',guns:true,fastEnd:true});
   const D=G.Games._landDebug;
   document.querySelector('.lw-go').click();
   for(let i=0;i<4000&&!D.board.result;i++){D.advance(1/30);await Promise.resolve();}
   if(!D.board.result||D.front())throw Error('빠른 결말');
   const res=D.board.result.res;D.close();await done;
   return {fast:res};
  }));
  assert.deepEqual(errors,[]);console.log('육상전 진격·함성 시험 통과');
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1);});
