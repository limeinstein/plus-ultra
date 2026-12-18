/* 육상전 전용 그림·소리, 수동 특기와 조운 추격을 실제 파일판에서 확인한다. */
'use strict';
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const path=require('path'),fs=require('fs'),assert=require('assert/strict'),{pathToFileURL}=require('url');
const out=path.resolve('artifacts/landwar-heroes');
const teams=[
 ['guan_yu','zhang_fei','liu_bei','d_artagnan','athos','porthos','aramis','sy_hook','zhuge_liang'],
 ['don_quixote','sancho_panza','sy_hook','guan_yu','athos','zhang_fei','aramis','liu_bei','zhuge_liang']
];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:810}}),errors=[];
  page.setDefaultTimeout(120000);
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' '+m.location().url);});
  page.on('requestfailed',r=>{
   if(/\/sounds\/landwar\/|\/sprites\/lw_(shu|swords|voyagers|powder)\./.test(r.url()))
    errors.push(r.failure().errorText+' '+r.url());
  });
  await page.goto(pathToFileURL(path.resolve('index.html')).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.G&&G.Game.sceneName==='title'&&!G.Scenes.title.bootPending);
  await page.evaluate(async()=>{
   G.State.newGame({name:'로렌스',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:70,int:60,mar:70,cha:60},sk:{},lg:[],diff:'normal'});
   const s=G.Game.state;
   s.loc={mode:'land',city:190,lon:126.97,lat:37.57,mount:{id:'horse',n:160},party:120};
   Object.assign(s.settings,{sound:.34,music:0,res:.35,shake:true});
   G.Audio.unlock();await G.Audio.loadPacks();
  });
  await page.waitForFunction(()=>!document.querySelector('#boot-loader')?.getBoundingClientRect().height||getComputedStyle(document.querySelector('#boot-loader')).opacity==='0');
  const sound=await page.evaluate(async()=>{
   const sets=G.SFX_FILES.sets,AU=G.Audio,keys=Object.keys(sets).filter(k=>/^land[A-Z]/.test(k));
   const files=[...new Set(keys.flatMap(k=>sets[k].f).filter(f=>f.startsWith('landwar/')))];
   await Promise.all(files.map(f=>new Promise((yes,no)=>{
    const a=new Audio();a.onloadeddata=()=>a.duration>.05?yes():no(Error(f));a.onerror=()=>no(Error(f));a.src=AU.srcOf(f);a.load();
   })));
   const plays=[],orig=HTMLMediaElement.prototype.play;
   HTMLMediaElement.prototype.play=function(){plays.push(AU.srcName(this.src));return orig.call(this);};
   try{
    for(const k of keys){
     let prev;const cycle=new Set();
     for(let i=0;i<12;i++){
      const n=plays.length;AU.sfx(k);
      if(!sets[k].f.includes(plays[n])||prev===plays[n])throw Error(k+' 연속 재생 '+plays[n]);
      prev=plays[n];
      if(sets[k].cycle){
       cycle.add(prev);
       if((i+1)%sets[k].f.length===0){
        if(cycle.size!==sets[k].f.length)throw Error(k+' 음원 누락');
        cycle.clear();
       }
      }
     }
    }
    G.Game.state.settings.sound=0;
    const n=plays.length;keys.forEach(k=>AU.sfx(k));if(plays.length!==n)throw Error('음소거');
   }finally{HTMLMediaElement.prototype.play=orig;}
   const snd=AU.sfx;window.calls=[];
   AU.sfx=function(k){calls.push(k);return snd.apply(this,arguments);};
   // 함성·기합·숨소리는 부대별 목소리(AU.unitVoice)로 난다
   const unitVoice=AU.unitVoice;AU.unitVoice=function(k){calls.push(k);return unitVoice.apply(this,arguments);};
   const F=G.LandWarFx,K=G.FX.landwar,air=[];
   for(let i=0;i<50;i++)F.cloud(air,'shot',i*80,20,1,0);
   if(air.length!==K.air.limit)throw Error('연기 수 제한');
   F.stepClouds(air,K.air.life.shot/K.air.rain+.01,true);
   if(air.length)throw Error('빗속 연기 소멸');
   const pose=(u,i,t)=>G.LandWarPose.soldier(u,'idle','cut',{},i,t);
   const warm={lungs:.6},cold={lungs:.6,cold:true};
   if(pose(warm,0,1).exhale||!pose(cold,0,1).exhale)throw Error('입김 조건');
   if(pose(cold,0,1).height!==pose(cold,0,8).height||pose(cold,0,1).height===pose(cold,1,1).height)throw Error('숨결 속도와 시차');
   if(pose({lungs:0,exertion:1},0,1).height>=pose({lungs:0},0,1).height)throw Error('돌격 뒤 호흡');
   const native=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>fn.name==='loop'?0:native(fn);
   // want와 전장 바탕은 대기 표시를 띄우지 않는다. 비동기 요청도 실제로 끝날 때까지 기다린다.
   const queue=[];window.waitArt=async()=>{while(queue.length)await Promise.all(queue.splice(0));};
   for(const lib of [G.Img,G.LandField]){
    const load=lib.load;lib.load=function(k){const p=load.call(this,k);queue.push(p);return p;};
   }
   return {files:files.length,keys:keys.length};
  });
  assert.equal(sound.files,20);console.log('효과음',sound);
  async function screen(name){
   await page.evaluate(()=>window.waitArt());
   await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
   const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
   assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
   await page.evaluate(()=>G.Games._landDebug.draw());
   if(process.env.LW_CAPTURE){
    fs.mkdirSync(out,{recursive:true});
    await page.screenshot({path:path.join(out,name+'.png')});
   }
  }
  for(const [round,ids] of teams.entries()){
   await page.evaluate(async({ids,round})=>{
    const s=G.Game.state;
    if(!round){
     const field={region:'korea',terr:'grass',feat:[null,null,null],hillSide:[],weather:'clear'};
     const make=()=>G.LandBoard.create({enemy:{kind:'garrison',n:280},party:120,practice:true,guns:true},field);
     s.mates=['don_quixote','aramis','guan_yu'].map(id=>({id,role:'none',loyal:100}));
     s.landFormation={aide:null,units:['inf','gun','cav'].map((type,pos)=>({type,pos,cmdr:null}))};
     const board=make();board.autoCmdr();
     if(board.mine.slice(0,3).map(u=>u.cmdr).join()!=='guan_yu,aramis,don_quixote')throw Error('특성과 병종 자동 배치 '+board.mine.map(u=>u.cmdr));
     // 포와 활을 먼저 맞아 관우의 부대가 작아지면 추격 피해가 한 명에 못 미쳐 상처로 남는다.
     let target,before,after;
     const remaining=u=>u.n-(u.wound||0);
     await board.round({relief(u,t){target=t;before=remaining(t);},returnRelief(){after=remaining(target);}});
     if(!board.used.zhao_yun||!(before>after))throw Error('조운 피해 누락');
     const none=make();await none.round();
     if(none.used.zhao_yun)throw Error('촉 장수가 없는 원군');
    }
    s.settings.landFigures=round?5:8;
    s.mates=ids.map(id=>({id,role:'none',loyal:100}));
    s.landFormation={aide:null,units:ids.map((cmdr,pos)=>({pos,cmdr,type:['inf','inf','inf','cav','cav','cav','gun','gun','art'][pos]}))};
    window.battle=G.Games.landWar({ploys:false,enemy:{name:'한양 수비대',kind:'garrison',n:280},party:120,terr:round?'snow':'grass',guns:true,cityId:round?undefined:190,conquest:!round,practice:true});
    const D=G.Games._landDebug;D.advance(.01);D.draw();
    if(D.mine.some(u=>u.cold!==!!round))throw Error('한랭 전장');
    if(!D.mine.slice(0,9).every((u,i)=>u.cmdr===ids[i]&&G.LandOfficers.has(u)))throw Error('편성 '+D.mine.map(v=>v.cmdr));
   },{ids,round});
   await screen('formation'+round);
   await page.evaluate(({round})=>{
    for (const k of ['shu','swords','voyagers','powder'])if(!G.Img.get('sprites/lw_'+k))throw Error('그림 '+k);
    const D=G.Games._landDebug,B=D.board;
    window.frames=async function(kind,id,age){
     for(let i=0;i<9000;i++){
      D.advance(1/90);await Promise.resolve();
      const e=D.effects().find(v=>v.kind===kind&&(!id||v.id===id)&&v.t>=age);
      if(e){D.draw();return true;}
      if(B.result)break;
     }
     throw Error('동작 없음 '+kind+' '+id+' '+JSON.stringify(B.used));
    };
    document.querySelector('.lw-go').click();
    D.mine[1].n-=3;
    let order=round?[0,1]:[0,1,2,3,4,5,6,7,8];
    for(const i of order){
     const u=D.mine[i];u.g=u.skill.cost;if(!B.request(u))throw Error('예약 '+u.cmdr);
    }
   },{round});
   const events=round?[['relief',0,.88],['command',1,.37]]:
    [['relief',0,.88],['command',1,.39],['command',2,.45],['command',3,.45],['relief',4,.88],['command',5,.55],['command',6,.37],['relief',7,.90],['command',8,.6]];
   for(const [kind,i,age] of events){
    await page.evaluate(([k,id,t])=>window.frames(k,id,t),[kind,ids[i],age]);
    if(!round||i===0)await screen(ids[i]);
   }
   if(!round){
    for(const [k,id,t] of [['boom',null,.49],['relief','zhao_yun',.91],['flameJet',null,.05]]){
     await page.evaluate(([k,id,t])=>window.frames(k,id,t),[k,id,t]);await screen(id||k);
     if(k==='boom'){
      await page.evaluate(async()=>{
       const D=G.Games._landDebug;
       const cloud=D.clouds().find(a=>a.kind==='blast');
       if(!cloud)throw Error('포연 없음');
       const age=cloud.t;
       for(let j=0;j<45;j++){D.advance(1/90);await Promise.resolve();}
       const rate=D.state().weather==='rain'?G.FX.landwar.air.rain:1;
       if(!D.clouds().includes(cloud)||Math.abs(cloud.t-age-.5*rate)>.001)throw Error('포연 시간');
      });
      await screen('smoke');
     }
    }
   }
   const result=await page.evaluate(async({round})=>{
    const D=G.Games._landDebug,B=D.board;
    document.querySelector('.lw-btns [aria-pressed]').click();
    const btn=Array.from(document.querySelectorAll('.lw-btns button')).find(b=>b.textContent===(round?'2배':'4배'));btn.click();
    for(let i=0;i<20000&&!B.result;i++){D.advance(1/30);await Promise.resolve();}
    D.draw();if(!B.result)throw Error('자동 전투 정지');
    if(B.used.zhao_yun!==1||D.mine.some(u=>u.detached||u.part))throw Error('조운 또는 복귀');
    const used=B.used;D.close();await window.battle;
    return {used,calls:[...new Set(calls)]};
   },{round});
   console.log(round,result);
   for(const id of ids.slice(0,round?2:9))assert.ok(result.used[id]);
   if(!round)for(const k of ['landBlast','landClash','landCannon','landVolley','landCharge','landCry','landBreath','landEffort'])assert.ok(result.calls.includes(k),k);
  }
  assert.deepEqual(errors,[]);console.log('장수·사격·음향 확인 완료');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
