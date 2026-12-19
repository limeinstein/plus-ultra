/* 파일판 도시 조명. --all은 모든 도시의 거리와 실제로 선택한 실내를 검사한다. */
'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{pathToFileURL}=require('url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..'),out=process.env.OUT||path.join(root,'artifacts/town-daynight-20261218');
fs.mkdirSync(out,{recursive:true});
const full=process.argv.includes('--all');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
 const errors=[],report={errors,places:[]};
 try {
  const p=await b.newPage({viewport:{width:960,height:540}});
  p.on('pageerror',e=>errors.push(e.stack||e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({contentType:'text/css',body:''}));
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  p.setDefaultTimeout(90000);
  await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
  const wait=fn=>p.waitForFunction(fn,null,{polling:90});
  await wait(()=>window.G&&G.Game?.sceneName==='title');
  async function shot(name,layer='scene'){
    await wait(()=>!G.Img.busy());
    const missing=await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
    assert.deepEqual(missing,[]);
    const file=path.join(out,name+'.jpg');
    if(layer==='ui')return p.screenshot({path:file,quality:93});
    const data=await p.evaluate(key=>(key==='sky'?G.Town.runtime().bgCv:G.Game.canvases().scene).toDataURL('image/jpeg',.93),layer);
    fs.writeFileSync(file,Buffer.from(data.split(',')[1],'base64'));
  }
  const ids=await p.evaluate(()=>{
    const sk={};G.SKILLS.forEach(v=>sk[v.id]=1);
    const s=G.Game.state=G.State.newGame({name:'등불',nation:'PT',job:'adventurer',age:24,birth:{m:4,d:12},st:{str:60,int:60,mar:60,cha:60},sk,lg:G.LANGS.map(()=>3),diff:'normal'});
    Object.assign(s.settings,{autosave:false,music:0,sound:0,res:.35});s.flags.prologue=true;
    G.UI.fade=async fn=>fn();G.State.save=()=>{};G.Game.showLayers(false,false,true);
    G.Loader?.hide();document.querySelector('#boot-loader')?.remove();
    if(G.TownLight.hour(s)!==12)throw Error('옛 저장 기본 시각');
    return G.CITY_DATA.filter(Boolean).map(c=>c.id);
  });
  if(process.argv.includes('--rooms')){
    const result=await p.evaluate(async()=>{
      const I=G.Img, light=G.TownLight, keys=I.list('interiors/');
      const cv=G.Art.canvas(1600,900),ctx=cv.getContext('2d');
      const test=G.Art.canvas(32,18).getContext('2d',{willReadFrequently:true});
      function mean(){
        test.drawImage(cv,0,0,32,18);
        const a=test.getImageData(0,0,32,18).data;
        let sum=0;for(let j=1;j<a.length;j+=4)sum+=a[j];
        return sum/(32*18);
      }
      let count=0;
      const sun=light.sample({cityHour:22});
      for(const key of keys){
        if(count%18===0)I.enterScene();
        await I.load(key);
        const im=I.get(key);if(!im)throw Error(key);
        ctx.clearRect(0,0,1600,900); I.drawCover(ctx,im,0,0,1600,900);
        const day=mean();
        light.room(ctx,sun,key);
        const night=mean();
        if(night>=day||night<=0)throw Error([key,day,night].join(' '));
        count++;
      }
      return {count,brightSpots:keys.filter(k=>G.TOWN_LIGHTS[k]).length};
    });
    assert.deepEqual(errors,[]);console.log(result);
    fs.writeFileSync(path.join(out,'rooms.json'),JSON.stringify({result,errors},null,2));
    return;
  }
  if(process.argv.includes('--clock')){
    report.places=undefined;
    await p.evaluate(async()=>{
      const {Game,Scenes,UI}=G;
      // 개인 일지와 무관하게 모항에서 출항해 정박과 이동을 모두 검사한다.
      await Game.ensureGeo();
      Game.state.cityHour=17;
      UI.toast=()=>{};
      UI.say=async()=>{};UI.choose=async()=>null;UI.confirm=async()=>true;
      await Game.go('sea',{depart:0});
      const st=Scenes.sea.runtime();st.tipScan=Infinity;st.npcs=[];st.paused=true;st.pendingPort=null;
    });
    report.voyage=await p.evaluate(async()=>{
       const {Game,Scenes,State}=G,s=Game.state,st=Scenes.sea.runtime();
       const before=s.day, x=s.loc.lon,y=s.loc.lat;
       Scenes.sea.update(1/30);
       const waiting=s.cityHour;
       if(!(waiting>17))throw Error('정박 중 시간 정지');
       Scenes.sea.takeCourse(Math.PI);
       for(let i=0;i<18&&s.cityHour<21;i++)Scenes.sea.update(1/30);
       const time=s.cityHour,d=st.dayAcc;
       const moved=Math.hypot(x-s.loc.lon,y-s.loc.lat);
       if(!moved||time<=waiting)throw Error('이동 중 시간 정지');
       const saved=State.deserialize(State.serialize()).cityHour;
       if(time<=20||Math.abs(time-(17+24*d))>1e-5||time!==saved||s.day!==before)throw Error('항해 시계 '+[time,d,saved,s.day,before,st.busy]);
       if(!await Scenes.sea.enterPort(G.CITY_DATA[0]))throw Error('입항 실패');
       return {time,d,saved,before,waiting,moved};
    });
    await wait(()=>G.Game.sceneName==='city'&&G.Town.active()&&!G.Scenes.city.isBusy()&&document.querySelector('.city-clock time'));
    await shot('arrival','ui');
    report.arrival=await p.evaluate(()=>{
      const s=G.Game.state, st=G.Town.runtime(),C=G.Scenes.city;
      const arrived={hour:s.cityHour,day:s.day,phase:st.tod,clock:document.querySelector('.city-clock time').textContent};
      if(G.State.deserialize(G.State.serialize()).cityHour!==s.cityHour)throw Error('도시 시각 저장');
      C.update(1);if(s.cityHour!==arrived.hour)throw Error('입항 직후 자동 진행');
      document.querySelector('.clock-toggle').click();
      const busy=G.UI.busy;G.UI.busy=()=>true;C.update(.25);G.UI.busy=busy;
      if(s.cityHour!==arrived.hour)throw Error('대화 중 시각 진행');
      C.update(.25);if(!(s.cityHour>arrived.hour))throw Error('거리 시간 정지');
      const hour=s.cityHour;s.cityHour=23.99;C.update(.2);
      if(s.cityHour>=1||s.day!==arrived.day)throw Error('자정 처리');
      s.cityHour=hour;
      const it=G.Town.item('inn'); st.cam=st.camTo=it.x+it.w/2-800;st.hero.x=it.x+it.door.cx*it.w;st.dirty=true;
      C.update(0);return arrived;
    });
    assert.equal(report.arrival.hour,report.voyage.time);assert.equal(report.arrival.phase,'night');assert.equal(report.arrival.day,report.voyage.before);
    assert.equal(report.arrival.clock,'21:28');
    report.stay=await p.evaluate(async()=>{
      const {Game,Scenes:{city:C},UI,Town}=G,s=Game.state,st=Town.runtime();
      const day=s.day, time=s.cityHour;
      C.findInside=async()=>{};C.B.inn.enter=async()=>true;
      await C.visit('inn');
      C.update(.5);
      if(!Town.hidden()||s.day!==day||s.cityHour!==time)throw Error('여관 입장 '+[s.day,day,s.cityHour,time]);
      const night=Game._sceneSrc;
      UI.number=async()=>1;
      await C.B.inn.stay(G.CITY_DATA[0]);
      if(s.cityHour!==G.FX.townLight.wake||s.day!==day+1||night===Game._sceneSrc)throw Error('숙박 후 실내');
      C.main();if(st.tod!=='day')throw Error('숙박 후 거리');
      return {hour:s.cityHour,day:s.day,phase:st.tod};
    });
    await shot('morning','ui');
    report.reload=[];
    for(const old of [false,true]){
      await p.evaluate(async old=>{
        const {Game,State}=G;
        const save=State.deserialize(State.serialize());
        if(old)delete save.cityHour;
        else save.cityHour=22.5;
        Game.state=save;
        await Game.go('city',{cityId:0,load:true});
      },old);
      await wait(()=>G.Town.active()&&!G.Scenes.city.isBusy()&&document.querySelector('.city-clock time'));
      const info=await p.evaluate(()=>[G.Game.state.cityHour,G.Town.runtime().tod,document.querySelector('.city-clock time').textContent]);
      assert.deepEqual(info,old?[12,'day','12:00']:[22.5,'night','22:30']);
      report.reload.push(info);
    }
    report.cycle=await p.evaluate(()=>{
      const {Game,Scenes:{city:C},Town}=G, s=Game.state, date=s.day;
      const cycle=[];
      document.querySelector('.clock-toggle').click();
      for(let i=0;i<360;i++){
        C.update(G.FX.townLight.cycleSeconds/360);
        const phase=Town.runtime().tod;
        if(phase!==cycle.at(-1))cycle.push(phase);
      }
      if(s.day!==date||Math.abs(s.cityHour-12)>1e-6)throw Error('거리 한 바퀴 '+[s.day,date,s.cityHour]);
      return cycle;
    });
    assert.deepEqual(report.cycle,['day','golden','dusk','night','dawn','day']);
    assert.deepEqual(errors,[]);console.log(report);
    fs.writeFileSync(path.join(out,'clock.json'),JSON.stringify(report,null,2));
    return;
  }
  const focus=[0,190,79,329,297,303,245,316];
  for(const id of full?ids:focus){
    const capture=!full&&focus.includes(id);
    const r=await p.evaluate(async({id,capture})=>{
      const {Game,Img:I,Town:T,Scenes:{city:C}}=G,c=G.CITY_DATA[id],s=Game.state;
      s.date.y=Math.max(1480,c.founded||0);s.loc.city=id;s.cityHour=12;
      I.enterScene();const buildings=C.buildings(c);
      const st=await T.open(c,buildings),it=st.items.find(x=>x.kind==='tavern')||st.items[0];
      if(!st.bgCv||!it||!T.available(c))throw Error('거리 없음 '+id);
      if(Object.keys(st.props).length!==(c.port?6:3)||Object.values(st.props).some(x=>!x))throw Error('전경 누락 '+id);
      st.cam=st.camTo=Math.max(0,Math.min(st.streetW-1600,it.x+it.w/2-800));
      st.hero.x=st.cam+890;st.hero.to=null;
      const geo=()=>JSON.stringify(st.items.map(x=>[x.kind,x.artKey,x.x,x.base,x.door]));
      const first=geo(),times=[],means=[],sky=[];
      if(st.streetW>1600&&!(st.bgSpeed>0&&st.bgSpeed<1&&G.FX.townLight.near.speed>1))throw Error('거리 원근 '+id);
      const small=document.createElement('canvas');small.width=64;small.height=36;
      const ctx=small.getContext('2d',{willReadFrequently:true});
      window.mean=im=>{ctx.drawImage(im,0,0,64,36);const pixels=ctx.getImageData(0,0,64,36).data;
        let val=0;for(let j=0;j<pixels.length;j+=4)val+=pixels[j+1];return Math.round(val/(64*36));};
      for(const h of [6,12,17,18,22]){
        s.cityHour=h;st.dirty=true;T.update(0);times.push(st.tod);means.push(mean(Game.canvases().scene));sky.push(mean(st.bgCv));
        if(geo()!==first)throw Error('문 위치 변경 '+id);
      }
      if(times.join('/')!=='dawn/day/golden/dusk/night')throw Error('시간대 '+id);
      if(![sky,means].every(a=>a[1]>a[3]&&a[3]>a[4]&&a[4]>0))throw Error('야간 밝기 '+id+' '+means+' '+sky);
      const key=I.pick(C.interiorKeys(it.kind,c,it.arg,it.site));
      if(key)await I.load(key);
      const room=[];
      for(const h of [12,22]){s.cityHour=h;room.push(mean(C.interior(it.kind,c,it.arg,it.site)));}
      if(room[0]<=room[1])throw Error('실내 밝기 '+id+' '+room);
      return {id,name:c.name,bg:st.scenery||'코드',count:st.items.length,room,key,times,means,sky,props:Object.keys(st.props).length};
    },{id,capture});
    report.places.push(r);
    if(capture){
      console.log(r.id,r.name,r.means,r.key,r.room);
      for(const hour of [6,12,18,22]){
        await p.evaluate(h=>{G.Game.state.cityHour=h;G.Town.runtime().dirty=true;G.Town.update(0);},hour);
        await shot('town-'+id+'-'+hour);
        await shot('sky-'+id+'-'+hour,'sky');
        await p.evaluate(()=>{const st=G.Town.runtime(),it=st.items.find(v=>v.kind==='tavern')||st.items[0];G.Game.setScene(G.Scenes.city.interior(it.kind,st.city,it.arg,it.site));});
        await shot('room-'+id+'-'+hour);
        await p.evaluate(()=>G.Game.setScene(null));
      }
    }
    await p.evaluate(()=>G.Town.close());
    if(errors.length)throw Error(errors.slice(0,3).join('\n'));
    if(full&&id%30===0)console.log('거리와 실내',id+1,ids.length);
  }
  if(full)assert.equal(report.places.length,ids.length);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,full?'all.json':'sample.json'),JSON.stringify(report,null,2));
  console.log(report.places.length,'도시 검사 통과');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
