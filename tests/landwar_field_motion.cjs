'use strict';
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert/strict');
// 실제 파일판에서 그림 줄과 타격 시점, 개별 병사의 쓰러짐을 검사한다.
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const dir=path.resolve(process.env.LANDWAR_OUT||'artifacts/land-motion-20261215');fs.mkdirSync(dir,{recursive:true});
const capture=process.argv.includes('--capture');

(async()=>{
 const b=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--allow-file-access-from-files','--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=d3d11']});
 try{
  let errors=[];
  const p=await b.newPage({viewport:{width:1600,height:1000},locale:'ko-KR'});
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.route(/^https?:/,r=>r.request().url().includes('fonts.googleapis.com')?r.fulfill({body:'',contentType:'text/css'}):r.abort());
  await p.goto(pathToFileURL(path.resolve('index.html')).href,{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>window.G&&G.Games&&G.Games.landWar&&!G.Scenes.title.bootPending);
  await p.evaluate(()=>{
    G.State.save=()=>{};G.State.newGame({name:'로렌수',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},st:{str:70,int:70,mar:70,cha:70},sk:{sword:3,shoot:3,gun:3},lg:G.LANGS.map(()=>1),diff:'normal'});
    const s=G.Game.state;Object.assign(s.settings,{sound:0,music:0,shake:false});s.loc={mode:'city',city:0,lon:-9,lat:39,mount:{id:'horse',n:50}};
    G.Sprites.preload(Object.keys(G.LANDWAR_HD));G.U.rand=G.U.makeRng(768);
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>cb.name==='loop'?0:raf(cb);
    window.loadArena=(terr,kind,n=92)=>{
       if(window.D)D.close();G.U.rand=G.U.makeRng(768);
       G.Games.landWar({enemy:{name:kind==='garrison'?'왕실 수비대':kind==='beast'?'들짐승 무리':'고원 경비대',kind,n,noSpecial:true,beast:kind==='beast'?['lion']:null},party:104,terr,guns:true});
       window.D=G.Games._landDebug;window.cv=document.querySelector('.lwar canvas');D.step(2);
    };
  });
  async function ready(){
   await p.waitForFunction(()=>!G.Img.busy()&&Object.keys(G.LANDWAR_HD).every(id=>G.Sprites.ready(id)),null,{timeout:75000});
   const missing=await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
   assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
  }
  async function open(terr,kind='garrison',n){await p.evaluate(q=>loadArena(...q),[terr,kind,n]);await ready();await p.evaluate(()=>D.step(2));}
  async function grab(file,full=false){
   await ready();await p.evaluate(()=>D.draw());
   if(full)await p.screenshot({path:path.join(dir,file+'.png')});
   else fs.writeFileSync(path.join(dir,file+'.png'),Buffer.from(await p.evaluate(()=>cv.toDataURL().split(',')[1]),'base64'));
  }
  await open('grass');
  const report=await p.evaluate(async()=>{
    const P=G.LandWarPose,F=G.FX.landwar,S=G.FX.sprites, SP=G.Sprites;
    const outs={rows:0,humans:0,animals:{},modes:{},timeline:[],issues:[]};
    const check=(pass,msg)=>{if(!pass)outs.issues.push(msg)};
    const cv2=document.createElement('canvas');cv2.width=cv2.height=270;
    const ctx=cv2.getContext('2d',{willReadFrequently:true});
    const stages=['idle','ready','walk','back','charge','attack','hurt','blocked','dead'];
    const large=Object.keys(G.SPRITE_SHEETS).filter(k=>k.startsWith('cb_')&&SP.has(k));
    const books=Object.keys(G.LANDWAR_HD).concat(large);
    for(const id of books) {
      // 그림 저장 공간이 작으면 나중에 불러온 시트가 앞 시트를 밀어낼 수 있다.
      // 지금 재는 한 장의 실제 로드를 확인하고 같은 작업 안에서 모든 줄을 잰다.
      let attempts=0;
      while(!SP.ready(id)){
        if(++attempts>500)throw Error(id+' 그림을 불러오지 못했습니다.');
        await new Promise(resolve=>setTimeout(resolve,30));
      }
      const m=SP.meta(id);
      for(let row=0;row<m.rows.length;row++) {
        const name=m.rows[row], beast=id.startsWith('cb_')||id.startsWith('animals')||id==='crocodile';
        const sp={id,row,mounted:m.mounts&&m.mounts[row],beast}, scale=P.scale(sp);
        const unit={side:'me',n:22,line:1,lane:1,moveSpeed:102,walked:21};
        const kind=m.weapons&&m.weapons[row]||'cut';
        if(!sp.mounted&&!beast) {
          outs.humans++;
          const h=S.standingH[id.replace(/_enemy$/,'')][row];
          check(Math.abs(scale*h-S.unitH)<.001,id+' '+row+' 기준 키');
          ctx.clearRect(0,0,270,270);
          check(SP.draw(ctx,id,row,0,135,255,scale*3,false),id+' 그림');
          const buf=ctx.getImageData(0,0,270,270).data;
          let lo=270,hi=0;
          for(let y=0;y<270;y++){
            let count=0;
            for(let x=0;x<270;x++)if(buf[(y*270+x)*4+3]>100)count++;
            if(count>=3){lo=Math.min(lo,y);hi=y}
          }
          const measured=(hi-lo+1)/3;
          (outs.height||(outs.height=[])).push(measured);
          check(Math.abs(measured-S.unitH)<=2,id+' '+row+' 실제 키 '+measured);
        } else {
          const label=sp.mounted||name, ratio=sp.mounted?S.mountRatio[label]:S.animalRatio[label];
          const h=S.standingH[id]?.[row];
          check(ratio>0 && Math.abs(scale*h-S.unitH*ratio)<.001,id+' '+row+' 동물 비율');
          outs.animals[label]=Math.round(scale*h*10)/10;
          if(id.startsWith('cb_')) {
            ctx.clearRect(0,0,270,270);
            check(SP.draw(ctx,id,row,0,m.px,m.py,1,false),id+' 그림');
            const pixels=ctx.getImageData(0,0,m.cw,m.ch).data;
            let top=m.ch,bottom=0;
            for(let y=0;y<m.ch;y++){
              let count=0;
              for(let x=0;x<m.cw;x++)if(pixels[(y*m.cw+x)*4+3]>100)count++;
              if(count>=2){top=Math.min(top,y);bottom=y;}
            }
            check(bottom-top+1===h,id+' 대기 자세 키');
            const giant=P.scale({...sp,giant:2})*h;
            check(giant>=scale*h && giant<=S.unitH*S.animalRatio.giantLimit+.01,id+' 수호 동물 키');
          }
        }
        for(const act of stages){
          for(const dt of [.02,.13,.27,.43,.54,.75,.97]){
            unit.actT=dt;unit.attackKind=kind==='cannon'||kind==='gun'?'ranged':'melee';
            unit.rush=act==='charge'?{t:dt,heavy:true,face:1,dx:120,dy:4,curve:6}:null;
            const pose=act==='dead'?P.fall({sp,duration:.7,t:dt,side:-1}):P.soldier(unit,act,kind,sp,0,dt);
            const frames=SP.frames(id,row,pose.act);
            check(frames.length&&frames.every(i=>Number.isInteger(i)&&i>=0&&i<m.cols),id+' '+act+' 장면');
            check([pose.x,pose.y,pose.tilt,pose.height,pose.time,scale].every(Number.isFinite),id+' '+act+' 수치');
            outs.modes[act]=(outs.modes[act]||0)+1;
          }
        }
        outs.rows++;
      }
    }
    outs.height=[Math.min(...outs.height),Math.max(...outs.height)];
    outs.giantSheets=large.length;
    async function tick(dt){D.advance(dt);await Promise.resolve();await Promise.resolve();}
    const gun=D.mine.find(q=>q.type==='gun'), cavalry=D.mine.find(q=>q.type==='cav'),target=D.foes[0];
    target.n=target.n0=92;
    // 앞줄이 길을 열고 다시 닫을 때까지 시계를 돌린다. 사격 대형에 따라 걸리는 시간이 다르다.
    let launch=false,paid=0,finished=false;
    const a=D.strike(gun,target).then(()=>{finished=true;});
    for(let i=0;i<320&&!finished;i++){
      let before=target.n;
      const arrivals=D.effects().filter(e=>e.kind==='shot'&&e.t+.016>=e.life).length;
      await tick(.016);
      if(D.effects().some(q=>q.kind==='shot'))launch=true;
      if(before!==target.n){
        check(arrivals>0&&!D.effects().some(e=>e.kind==='shot'),'도착 전 피해');paid+=before-target.n;
        outs.timeline.push(['도착',i,target.n]);
      }
    }
    if(!finished)throw Error('일제 사격 뒤 대열 복귀 지연');
    await a;check(launch&&paid>0,'원거리 진행');
    const numbers=D.effects().filter(e=>e.kind==='num');
    check(numbers.length===1&&numbers[0].text==='−'+paid,'일제 사격의 누적 피해 표시');
    target.n=target.n0=1;
    finished=false;
    const start=D.clock(), charge=D.strike(cavalry,target).then(()=>{finished=true;});
    let hit=null;const seen=new Set(), fall=new Set();
    for(let i=0;i<160;i++){
      await tick(.016);
      seen.add(D.pose(cavalry).stage);
      if(!target.n&&hit===null){hit=D.clock()-start;outs.timeline.push(['접촉',hit]);}
      for(const d of D.fallen())fall.add(P.fall(d).stage);
    }
    if(!finished)throw Error('돌격 뒤 대열 복귀 지연');
    await charge;
    check(hit!==null&&hit>=F.chargeContact-.001&&hit<F.chargeContact+.017,'접촉 시각');
    for(let s of ['gather','charge','windup','impact','follow','return','idle'])check(seen.has(s),s);
    for(let s of ['flinch','buckle','fall','ground'])check(fall.has(s),s);
    check(D.fallen().length===0,'쓰러진 인원 정리');
    outs.stages=[...seen];outs.fall=[...fall];
    return outs;
  });
  console.log(JSON.stringify(report));await ready();
  fs.writeFileSync(path.join(dir,'motion.json'),JSON.stringify(report,null,2));
  assert.deepEqual(report.issues,[]);
  if(capture) {
    for(const terr of ['grass','jungle','ice','mountain','snow','desert','forest','tundra','steppe']){
      await open(terr);await grab(terr);
      if(terr==='grass')await grab('play',true);
    }
  }
  await p.evaluate(()=>D.close());assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
