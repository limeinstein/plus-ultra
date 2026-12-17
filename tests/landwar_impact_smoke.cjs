/* 육상 지휘와 타격 소리 시험. 루트에서 node tests/landwar_impact_smoke.cjs */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),url=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'../tools/procedural_art/node_modules/playwright-core');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||undefined,
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try {
    const page=await browser.newPage({viewport:{width:960,height:540}}),errors=[],failed=new Set();
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    page.on('requestfailed',r=>{
      // 빠르게 창을 닫을 때 음악 재생기가 스스로 취소한 요청은 누락이 아니다.
      if(r.resourceType()==='media' && r.failure()?.errorText==='net::ERR_ABORTED' &&
        r.url().startsWith('file:') && require('node:fs').existsSync(url.fileURLToPath(r.url())))return;
      if(r.url().startsWith('file:')) failed.add(path.relative(process.cwd(),url.fileURLToPath(r.url())).replaceAll('\\','/'));
    });
    await page.route(/^https?:/,r=>r.fulfill({body:'',contentType:'text/css'}));
    await page.goto(url.pathToFileURL(path.resolve('index.html')).href,{waitUntil:'domcontentloaded',timeout:90000});
    await page.waitForFunction(()=>window.G&&G.Game.sceneName==='title'&&!G.Scenes.title.bootPending,null,{timeout:120000});
    await page.evaluate(()=>{
      G.State.newGame({name:'로렌수',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},
        st:{str:70,int:70,mar:70,cha:70},sk:{sword:2,shoot:2,gun:2},lg:G.LANGS.map(()=>1),diff:'normal'});
      const s=G.Game.state;
      Object.assign(s.settings,{res:.35,sound:.45,music:0,shake:true});
      s.loc={mode:'land',city:190,lon:126.97,lat:37.57,mount:{id:'horse',n:300},party:110};
      window.ids=['guan_yu','zhang_fei','liu_bei','don_quixote','d_artagnan','athos','aramis','sy_hook','zhuge_liang'];
      s.mates=ids.map(id=>({id,role:'none',loyal:100}));
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);
    });
    await page.keyboard.press('Shift');
    await page.evaluate(async()=>{
      const s=G.Game.state;
      G.U.rand=G.U.makeRng(768);Math.random=G.U.makeRng(910);
      const types=['inf','inf','inf','cav','cav','cav','gun','gun','art'];
      s.landFormation={aide:'liu_bei',units:ids.map((cmdr,pos)=>({type:types[pos],pos,cmdr:pos===2?null:cmdr}))};
      const make=()=>G.LandBoard.create({party:110,guns:true,practice:true,enemy:{kind:'garrison',n:110}},
        {region:'korea',terr:'grass',feat:[null,null,null],hillSide:['en','en','en'],weather:'clear'});
      const check=(v,msg)=>{if(!v) throw Error(msg);};
      const b=make(), a=b.mine[0], adm=b.mine.at(-1), z=b.mine[8], enemy=b.foes[0];
      check(b.commanding() && adm.cmdr==='liu_bei','지휘·부관 배치');
      const orig=G.R.mateStats,rand=G.U.chance,rf=G.U.rf;
      try {
        const profile=st=>{G.R.mateStats=()=>({st});return b.profile(a);};
        const base=profile([50,50,50,50]),charm=profile([50,50,50,90]),int=profile([50,90,50,50]);
        const mar=profile([50,50,90,50]),str=profile([90,50,50,50]);
        check(charm.crit>base.crit && int.hit>base.hit && int.speed>base.speed,'매력·지력');
        check(mar.hp>base.hp && mar.attack>base.attack && mar.speed>base.speed &&
          mar.defense>base.defense && str.defense>base.defense,'무력·체력');
        const horse=b.profile({...a,type:'cav'});
        check(horse.attack>base.attack && horse.speed>base.speed,'속도와 공격력');
        G.R.mateStats=orig;
        G.U.rf=(lo,hi)=>(lo+hi)/2;
        G.U.chance=p=>p>.5;
        const realHit=b.hit;
        let value=0;
        b.hit=(_,v)=>{value=v;return 0;};
        const measure=async (u,d)=>{value=0;await b.attack(u,[d],1,{});return value;};
        const atk=await measure(a,enemy), def=await measure(enemy,a);
        adm.sortie=true;
        check(!b.commanding() && await measure(a,enemy)<atk && await measure(enemy,a)>def,'공방 지휘');
        adm.sortie=false;
        const withAide=await measure(enemy,adm);
        b.assign(adm,null);
        check(await measure(enemy,adm)>withAide,'부관 방어');
        b.assign(adm,'liu_bei');
        b.hit=realHit;
        for(const v of b.mine.concat(b.foes)) Object.assign(v,{troop:{},x:900,y:200});
        adm.x=130;a.x=160;enemy.x=220;
        check(b.watch().guards.includes(a) && b.targets(a)[0]===enemy,'제독을 습격한 적 우선');
        realHit(adm,8,{});
        check(adm.n>adm.n0-8 && a.n<a.n0,'근처 아군이 가로막음');
        let miss=0;
        G.U.chance=()=>false;
        const before=enemy.n;
        await b.attack(a,[enemy],10,{miss(){miss++;}},'raid');
        check(miss===1 && before===enemy.n && !enemy.stun,'빗나간 기습');
        let marked=[],ordinary=0;
        b.autoSkills=true;
        await b.round({
          wind(u,all){marked=all;},
          attack(u,targets,mode,hits){
            if (u===adm&&!mode) ordinary++;
            if (u===z && mode==='barrage') check(hits.every(h=>h.critical&&!h.miss),'동남풍 확정 치명타');
          }
        });
        check(marked.includes(z)&&!marked.includes(a)&&marked.length>1&&!ordinary,'후방 지휘·동남풍 범위');
        b.turn++;check(b.inspired(z),'동남풍 유지');
        b.turn++;check(!b.inspired(z),'동남풍 만료');
      } finally {G.U.chance=rand;G.U.rf=rf;G.R.mateStats=orig;}
      window.voices=[];window.sounds=[];window.pulses=[];window.frame=0;
      const oldVoice=G.Audio.unitVoice, oldSfx=G.Audio.sfx;
      G.Audio.unitVoice=function (...args){
        const el=oldVoice.apply(this,args);
        if (el) voices.push({frame,name:args[0],src:G.Audio.srcName(el.src),rate:el.playbackRate,el});
        return el;
      };
      G.Audio.sfx=function (id,...args) {sounds.push({id,frame});return oldSfx.call(this,id,...args);};
      G.Pad.pulse=(power,ms)=>pulses.push({frame,power,ms});
      window.result=G.Games.landWar({party:110,enemy:{kind:'garrison',name:'한양 수비대',n:110},
        terr:'grass',guns:true,practice:true,autoSkills:true});
      window.d=G.Games._landDebug;
      window.tick=async function () {
        window.frame++;d.advance(1/60);
        for(let j=0;j<16;j++)await Promise.resolve();
      };
    });
    await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
    await page.evaluate(async()=>{
      d.start();
      for(let i=0;i<14;i++)await tick();
    });
    await page.waitForFunction(()=>voices.length>=3 && voices.slice(0,3).every(v=>v.el.currentTime>0),null,{polling:40,timeout:5000});
    const open=await page.evaluate(()=>voices.slice(0,3).map(({frame,src,rate})=>[frame,src,rate]));
    console.log('개전 함성',open);
    assert.equal(new Set(open.map(x=>x[1])).size,3);
    assert.equal(new Set(open.map(x=>x[2])).size,3);
    const seen=await page.evaluate(async()=>{
      const units=d.mine.concat(d.foes),adm=d.mine.at(-1),C=G.FX.landwar.grid.worldW/2;
      let sync=0,lag=0,wind=0,melee=0,air=0,flash=0,stop=0;
      const check=(v,msg)=>{if(!v)throw Error(msg);};
      for(;frame<60*40&&d.state().phase!=='end';){
        const clock=d.clock(),held=d.impact().hold;
        await tick();
        if (held>1/60) {check(clock===d.clock(),'멈춤 동안 동작이 바뀜');stop++;}
        check(adm.x<C&&!adm.rush,'제독이 전진함');
        if (frame%25===0) d.draw();
        if(d.effects().some(e=>e.kind==='num' && e.critical))wind++;
        if(units.some(u=>u.lag>u.n))lag++;
        if(units.some(u=>u.launchT>0))air++;
        if(units.some(u=>u.flashT>0))flash++;
        if(pulses.at(-1)?.frame===frame){
          const pulse=pulses.at(-1), now=sounds.filter(s=>s.frame===frame).map(s=>s.id);
          check(pulse.ms>=30&&pulse.ms<=100 && d.impact().hold>0 && d.impact().shake>0,'정지·진동');
          check(now.some(n=>['landClash','thud','thudKo'].includes(n)),'접촉음 동기 '+JSON.stringify({pulse,now,last:sounds.slice(-4)}));
          check(units.some(u=>u.flashT>0),'섬광 동기');
          if(now.includes('landClash')) {
            const a=units.find(u=>u.rush);
            if(a) {check(d.pose(a,0).stage==='impact','근접 타격 동작 '+JSON.stringify({frame,pose:d.pose(a,0),act:a.act,t:a.actT,rush:a.rush.t}));melee++;}
          }
          sync++;
        }
      }
      check(d.state().phase==='end','결과');
      const cries=voices.filter(x=>x.name==='landCry').length;
      const used=d.board.used.zhuge_liang;
      document.querySelector('.lw-btns button').click();
      await result;
      check(voices.every(x=>x.el.paused),'전투 종료 뒤 함성');
      return {sync,lag,wind,melee,air,flash,stop,cries,used};
    });
    console.log('연출 검사',seen);
    assert(Object.values(seen).every(v=>v>0)&&seen.cries>3);
    await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
    const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
    console.log('누락 경로',JSON.stringify([...new Set([...failed,...missing])]));
    assert.deepEqual(missing,[]);assert.deepEqual([...failed],[]);assert.deepEqual(errors,[]);
    console.log('육상전 지휘와 타격 시험 통과');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
