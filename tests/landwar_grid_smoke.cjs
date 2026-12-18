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
   for(let party=1;party<=120;party++){
    const b=make({party});
    check(B.sum(b.mine)===party && b.mine.at(-1).leader,'편성 인원 '+party);
    check(b.mine.length===b.maxUnits+1 && b.mine.slice(0,-1).every(u=>u.n>=8),'최소 8명 '+party);
    check((party<=8)===(b.maxUnits===0),'소규모 제독대 '+party);
   }
   const small=make({party:24});
   check(small.maxUnits===2,'24명 편성');
   small.regroup(9);check(small.mine.length===3,'부대 늘리기 제한');
   let glanced=0,hit=0;
   const partial={glance(){glanced++;},hit(u,n){hit+=n;}};
   small.hit(small.foes[0],.3,partial);small.hit(small.foes[0],.3,partial);
   check(glanced===1&&hit===1,'작은 피격과 누적 피해');
   const old=make({guns:false});check(!old.allowed(old.mine[0],'art'),'포병 조건');
   for(const group of ['inf','cav','gun','art']){
    const b=make(),u=b.mine[0];
    b.mine.slice(0,9).forEach((v,i)=>check(b.change(v,i<6?group:group==='inf'?'gun':'inf'),'병종 변경'));
    check(b.level(u)===2&&b.repeat(u)===({inf:1,cav:3,gun:2,art:2})[group],'6부대 '+group);
    const t=b.targets(u);
    check(t.length===({inf:2,cav:3,gun:6,art:10})[group],'사거리 '+group);
    if(group==='art'){await b.attack(u,t,1,{});check(t.every(v=>v.burn),'전체 화상');}
    if(group==='art'){
     // 포병 한 부대(화상 없음)의 포탄은 겨눈 부대의 절반쯤에만 떨어지고, 떨어진 곳은 그만큼 세게 맞는다
     const c=make(),one=c.mine[0],KB=G.BALANCE.landwar;check(c.change(one,'art'),'포병 한 부대');
     const all=c.targets(one);let landed=0;
     await c.attack(one,all,KB.spread.art,{attack:(a,list)=>{landed=list.length;}});
     check(c.level(one)<2&&all.length>=KB.artBurst.min&&landed===Math.ceil(all.length*KB.artBurst.share)&&!all.some(v=>v.burn),'포탄은 절반쯤에만 떨어진다 '+landed+'/'+all.length);
     // 차례마다 양쪽의 포병이 먼저, 총병이 그다음에 쏘고, 그 뒤에 나머지가 맞붙는다 (뒷열에 서 있어도)
     const d=make(),grp=G.LandBoard.group,seq=[];check(d.change(d.mine[8],'art')&&d.change(d.mine[7],'gun'),'뒷열에 포병·총병');
     await d.round({attack:(a,list,mode)=>{if(!mode)seq.push(grp(a));}});
     const shot=x=>x==='art'||x==='gun',firstMelee=seq.findIndex(x=>!shot(x)),lastShot=Math.max(seq.lastIndexOf('art'),seq.lastIndexOf('gun'));
     check(KB.volleyFirst&&seq.includes('art')&&seq.includes('gun')&&seq.indexOf('gun')>seq.lastIndexOf('art')&&(firstMelee<0||firstMelee>lastShot),'포병 → 총병이 먼저 쏜다 '+seq.join(' '));
    }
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
   s.landCmdr=['juliet','guan_yu','zhang_fei'];
   make({party:4}).save();
   check(make().mine.slice(0,3).map(u=>u.cmdr).join()==='juliet,guan_yu,zhang_fei','옛 부대장 복귀');
   delete s.landCmdr;delete s.landFormation;
   const team=make();
   team.regroup(6);
   const [a,c,d]=team.mine;
   team.change(a,'cav');team.change(c,'art');team.change(d,'drg');
   team.assign(a,'guan_yu');team.assign(c,'juliet');team.assign(team.mine.at(-1),'liu_bei');
   team.move(a,8);team.move(c,4);team.save();
   const layout=b=>b.mine.map(u=>[B.slot(u),u.type,u.cmdr]);
   const expected=JSON.stringify(layout(team));
   const saved=G.State.deserialize(G.State.serialize());
   check(JSON.stringify(saved.landFormation)===JSON.stringify(s.landFormation),'편성 일지');
   s.landFormation=saved.landFormation;
   s.loc.mount={id:'walk',n:0};
   s.mates.find(m=>m.id==='guan_yu').hurt=s.day+1;
   const reduced=make({party:24,guns:false});
   check(reduced.mine.length===3&&reduced.mine[0].type==='inf'&&!reduced.mine[0].cmdr&&reduced.mine[1].type!=='art','임시 편성');
   reduced.save();make({party:4}).save();
   s.loc.mount={id:'horse',n:140};
   delete s.mates.find(m=>m.id==='guan_yu').hurt;
   const restored=make();
   check(JSON.stringify(layout(restored))===expected,'병력·장비·부대장 복귀');
   restored.regroup(2);restored.regroup(6);
   check(JSON.stringify(layout(restored))===expected,'부대 수 변경과 복원');
   delete s.landFormation;delete s.landCmdr;
   const initial=make();initial.save();
   const native=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>native(function again(t){if(window.freezeLand)native(again);else fn(t);});
   window.endLand=G.Games.landWar({enemy:{name:'한양 수비대',kind:'garrison',n:174},party:100,terr:'grass',guns:true,cityId:190,conquest:true});
   return {count,regions:A.regions.length};
  }));
  await page.waitForFunction(()=>!document.querySelector('#boot-loader')?.getBoundingClientRect().height||getComputedStyle(document.querySelector('#boot-loader')).opacity==='0',null,{polling:100});
  await page.evaluate(()=>G.Games._landDebug.draw());
  await shot('form');
  const restore=page.locator('.lw-restore');
  await page.locator('.lw-types button[data-type=gun]').click();
  await page.locator('.lw-commander[aria-label=부대장]').selectOption('');
  await restore.click();
  assert(await page.evaluate(()=>{
   const u=G.Games._landDebug.mine[0];
   return u.type==='inf'&&u.cmdr&&u.cmdr===G.Game.state.landFormation.units[0].cmdr;
  }),'이전 편성 단추');
  // 편성판의 부대는 부대장과 병사 셋까지만 그린다. 병사 하나가 여러 명을 나타내고, 싸움이 시작되면 줄을 더 편다.
  assert.equal(await page.evaluate(()=>{
   const m=G.FX.landwar.squad,D=G.Games._landDebug;
   return D.mine.concat(D.foes).every(u=>G.LandSquad.layout(u,0,0,1,u.n).length===Math.min(m.miniatures,1+Math.ceil((u.n-1)/m.represented)));
  }),true);
  assert.equal(await page.locator('.lw-size').count(),0);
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
   // 진격 전에 계략을 고르는 동안 멈춘다. 이 시험은 고르지 않고 진격한다 (계략은 landwar_ploys_smoke.cjs)
   check(D.plan()&&B.turn===0,'계략 고르기');D.go();
   D.draw();return {first,second};
  }));
  await shot('fight');
  console.log(await page.evaluate(async()=>{
   const D=G.Games._landDebug,B=D.board,gun=D.mine[0];
   function check(x,t){if(!x)throw Error(t);}
   check(gun.g===3&&!B.autoSkills,'첫 차례 사기');
   for(let i=0;i<5000 && B.turn<2;i++){if(D.plan())D.go();D.advance(1/30);await Promise.resolve();}
   check(gun.g===gun.skill.cost&&!B.used.juliet,'두 번째 차례 발동 대기');
   D.draw();return {turn:B.turn};
  }));
  await shot('ready');
  console.log(await page.evaluate(async()=>{
   const D=G.Games._landDebug,B=D.board;
   const button=document.querySelector('.lw-friendly .is-ready[aria-label*="줄리엣"]');
   if(!button) throw Error('사기 버튼');
   button.click();button.click();
   for(let i=0;i<800&&!B.used.juliet;i++){if(D.plan())D.go();D.advance(1/30);await Promise.resolve();}
   if(B.used.juliet!==1||D.mine[0].g!==0)throw Error('수동 발동');
   document.querySelector('.lw-btns [aria-pressed]').click();
   if(!B.autoSkills)throw Error('특기 자동');
   for(let i=0;i<18000&&!B.result;i++){if(D.plan())D.go();D.advance(1/30);await Promise.resolve();}
   if(!B.result)throw Error('자동 종료 실패');
   D.draw();window.freezeLand=false;
   return {result:B.result.res,skills:B.used};
  }));
  await shot('result');
  assert.deepEqual(errors,[]);console.log('육상전 시험 통과');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
