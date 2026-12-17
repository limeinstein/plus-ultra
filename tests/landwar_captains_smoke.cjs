/* 지역별 지휘관, 무릎상 배색, 제독 특기와 밀려남을 실제 파일판에서 확인한다. */
'use strict';
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const path=require('path'),fs=require('fs'),assert=require('assert/strict'),{pathToFileURL}=require('url');
const out=path.resolve('artifacts/landwar-captains');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:810}}),errors=[];
  page.setDefaultTimeout(120000);
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' '+m.location().url);});
  page.on('requestfailed',r=>{
   if(/\/sounds\/landwar\/|\/sprites\/lw_(cap_\d+|shu|swords|voyagers|powder)\./.test(r.url()))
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
  const tally=await page.evaluate(async()=>{
   const native=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>fn.name==='loop'?0:native(fn);
   const I=G.Img,C=G.LandCaptains,O=G.LandOfficers,s=G.Game.state;
   const check=(ok,msg)=>{if(!ok)throw Error(msg);};
   const queue=[];window.waitArt=async()=>{while(queue.length)await Promise.all(queue.splice(0));};
   for(const lib of [I,G.LandField]){
    const load=lib.load;lib.load=function(k){const p=load.call(this,k);queue.push(p);return p;};
   }
   for(let n=0;n<112;n+=4){
     const key=C.key(n);await I.load(key);
     check(I.get(key)?.width===768&&I.get(key)?.height===768,key);
   }
   const ids=Object.keys(G.LAND_CAPTAIN_COLORS);
   const looks=Object.keys({...I.HERO_NAMES,...I.REGIONAL_HERO_NAMES});
   const players=looks.map(look=>C.player({player:{look}}));
   check(new Set(players.map(C.row)).size===41,'주인공 중복 '+JSON.stringify(players));
   check(C.player({player:{look:'admiral'},song:{}})==='story_soyoung','옛 일지');
   check(C.player({player:{look:'admiral',generation:2},song:{}})==='player_admiral','후계자');
   check(C.people.every((id,i)=>C.row(id)===40+i),'전용 그림 우선');
   check(ids.length>=244&&ids.every(id=>G.MATE[id]&&C.row(id)>=0&&C.row(id)<112),'이벤트 인물');
   const locals=Object.keys(G.LandForces.profiles).map(homeland=>O.identity({side:'en',homeland}));
   check(new Set(locals).size===37,'지역 복식 '+JSON.stringify(locals));
   check(O.identity({side:'en',look:'beast'})===null,'야생 동물');
   const units=ids.concat(players).map(cmdr=>({side:'me',cmdr,type:'inf'}));
   O.preload(units);await waitArt();
   const cv=document.createElement('canvas'),g=cv.getContext('2d');
   const clock={stage:'idle',x:0,y:0,time:0,height:1,tilt:0};
   for(const u of units){
     const a=G.LANDWAR_SK.of(u.cmdr);
     check(a.name&&a.cost&&a.desc,'특기 '+u.cmdr);
     check(O.member(g,u,{x:80,y:90,p:clock},1,0),'동료 그림 '+u.cmdr);
   }
   for(const type of ['adm','art','cav','inf','drg','gun'])for(const ride of ['말','낙타','코끼리']){
     const u={type,cmdr:'juliet',ride,side:'me',act:'attack'};
     for(const stage of ['idle','advance','windup','impact','return']){
       check(O.member(g,u,{x:80,y:90,p:{...clock,stage}},1,1),'병종 '+type);
     }
   }
   const team=['monteiro','deleon','h_jeongyagyong','edison','vandermeer','samios','galileo','newton','leonardo'];
   s.player.look='soyoung';s.player.name='김소영';
   s.mates=team.concat('macleod').map(id=>({id,loyal:100,role:'none'}));
   s.landFormation={aide:'macleod',units:team.map((cmdr,pos)=>({cmdr,pos,type:['art','cav','inf','drg','gun','inf','art','inf','gun'][pos]}))};
   window.battle=G.Games.landWar({enemy:{name:'한양 수비대',kind:'garrison',n:310},party:120,terr:'grass',guns:true,cityId:190,conquest:true,practice:true});
   const D=G.Games._landDebug,B=D.board,u=D.mine[9];
   check(u.captain==='story_soyoung'&&u.cmdr==='macleod'&&u.skill.name==='바닷길 노래','제독과 부관');
   B.save();check(s.landFormation.aide==='macleod'&&!JSON.stringify(s.landFormation).includes('captain'),'저장');
   D.advance(.01);D.draw();await waitArt();D.draw();
   return {동료:ids.length,주인공:players.length,지역:locals.length};
  });
  console.log(tally);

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
  await screen('formation');
  await page.evaluate(async()=>{
   const D=G.Games._landDebug,B=D.board,adm=D.mine[9];
   adm.g=adm.skill.cost;B.autoSkills=false;
   document.querySelector('.lw-go').click();
   // 진격 전에 계략을 고르는 동안 멈춘다. 이 시험은 고르지 않고 진격한다
   if(D.plan()){D.go();await new Promise(r=>setTimeout(r,0));}
   const [main,aide]=document.querySelectorAll('button.lw-chief');
   if(main.disabled||!aide.disabled)throw Error('제독과 부관의 특기 구분');
   main.click();
   if(!adm.requested||aide.textContent.includes('예약'))throw Error('제독 예약');
   const rider=D.mine[1];rider.g=rider.skill.cost;B.request(rider);
   window.until=async predicate=>{
    for(let j=0;j<5000;j++){
     if(D.plan()){D.go();await new Promise(r=>setTimeout(r,0));}
     D.advance(1/90);await Promise.resolve();
     if(predicate()){D.draw();return;}
     if(B.result)break;
    }
    throw Error('동작 누락 '+predicate+' '+JSON.stringify(B.used));
   };
   await until(()=>D.effects().some(e=>e.source&&e.id===adm.captain&&e.t>.38));
  });
  await screen('song');
  await page.evaluate(async()=>{
   const D=G.Games._landDebug;
   await until(()=>D.effects().some(e=>e.kind==='relief'&&e.mount>=0&&e.t>.76));
  });
  await screen('charge');
  await page.evaluate(async()=>{
   const D=G.Games._landDebug;
   await until(()=>D.foes.some(u=>u.shove?.heavy&&u.shove.t>.065));
   const u=D.foes.find(u=>u.shove?.heavy&&u.shove.t>.065);
   if(!(D.position(u).x>u.x+5&&D.effects().some(e=>e.kind==='shards')))throw Error('밀려남 누락');
   window.target=u;
  });
  await screen('recoil');
  console.log(await page.evaluate(async()=>{
   const D=G.Games._landDebug,B=D.board;
   await until(()=>!target.shove&&!target.rush);
   if(D.position(target).x!==target.x||!B.used.story_soyoung||B.used.macleod)throw Error('제자리 복귀 또는 특기 기록');
   G.Game.state.settings.shake=false;
   for(let j=0;j<25000&&!B.result;j++){
    if(D.plan())D.go();
    D.advance(1/30);await Promise.resolve();
    if(j>60&&D.mine.concat(D.foes).some(u=>u.shove))throw Error('흔들림 끄기');
   }
   if(!B.result)throw Error('전투 미완료');
   D.close();await battle;return B.used;
  }));
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
