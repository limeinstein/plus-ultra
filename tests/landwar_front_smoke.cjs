/* 육상전 회귀 시험. 루트에서 node tests/landwar_front_smoke.cjs */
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
      Object.assign(s.settings,{res:.35,sound:0,music:0,shake:true});
      s.loc={mode:'land',city:190,lon:126.97,lat:37.57,mount:{id:'horse',n:300},party:110};
      window.ids=['guan_yu','zhang_fei','liu_bei','don_quixote','d_artagnan','athos','aramis','sy_hook','zhuge_liang'];
      s.mates=ids.map(id=>({id,role:'none',loyal:100}));
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);
      const make=()=>G.LandBoard.create({party:110,guns:true,practice:true,enemy:{kind:'garrison',n:110}},
        {region:'korea',terr:'grass',feat:[null,null,null],hillSide:['en','en','en'],weather:'clear'});
      const check=(v,msg)=>{if(!v) throw Error(msg);};
      check(G.LandSquad.count(10)===4,'열 명 표시');
      for (const group of ['inf','gun','cav','art']) {
        const b=make();
        b.mine.slice(0,9).forEach((u,i)=>check(b.change(u,i<6?group:group==='inf'?'gun':'inf'),'병종'));
        check(b.level(b.mine[0])===2,'6부대');
        b.mine[5].n=b.mine[4].n=b.mine[3].n=0;
        check(b.level(b.mine[0])===1,'3부대');
      }
      const b=make();
      b.foes[0].n=0;
      check(b.targets(b.mine[0])[0]===b.foes[3],'앞길이 비면 다음 열로');
      b.mine.at(-1).n=0;
      check(b.outcome()==='lose','제독 격파');
    });
    for (const [party,enemy,opening,speed] of [[110,100,'일기토',1],[210,210,'기습',2],[35,240,'매복',1],[110,110,'자동',1],[10,10,'자동',4]]) {
      const metrics=await page.evaluate(async ([party,enemy,opening,speed])=>{
        G.U.rand=G.U.makeRng(768);Math.random=G.U.makeRng(910);
        const s=G.Game.state;
        s.loc.party=party;
        const types=['inf','inf','inf','cav','cav','cav','gun','gun','art'];
        s.landFormation={aide:null,units:ids.map((cmdr,pos)=>({type:types[pos],pos,cmdr}))};
        const promise=G.Games.landWar({party,enemy:{kind:'garrison',name:'한양 수비대',n:enemy},
          terr:'grass',guns:true,practice:true,autoSkills:true});
        const D=G.Games._landDebug,units=D.mine.concat(D.foes),C=G.FX.landwar.grid.worldW/2;
        const slots=units.map(G.LandBoard.slot).join();
        const click=caption=>{
          const btn=[...document.querySelectorAll('.lw-btns button')].find(el=>el.textContent===caption);
          if (!btn||btn.disabled) throw Error('단추 '+caption);
          btn.click();
        };
        if (opening!=='자동') {click(opening);click('전투 개시');click(speed+'배');}
        let mine=0,foe=0,shot=0,paired=0,art=0,pairAfter=0,pan=0,peak=0,time=0;
        for(let frame=0;frame<=40*60 && D.state().phase!=='end';frame++){
          D.advance(1/60);time+=1/60;
          for(let i=0;i<12;i++)await Promise.resolve();
          if(frame%24===0)D.draw();
          if(D.state().phase!=='fight')continue;
          const camera=D.camera();
          pan=Math.max(pan,Math.abs(camera.x-C));
          let count=0;
          for(const u of units) {
            if(!u.n)continue;
            const f=u.troop;
            if(!Number.isFinite(u.x+u.y+camera.zoom))throw Error('위치');
            count+=f.rank.length;
            if(f.art){if(u.side==='me')art=Math.max(art,Math.abs(u.x-G.FX.landwar.grid.x[u.line]));continue;}
            if(f.gun){if(u.side==='me')shot=Math.max(shot,u.x-C);continue;}
            const advance=f.sign*(u.x-C);
            if(u.side==='me')mine=Math.max(mine,advance);else foe=Math.max(foe,advance);
            if(f.rank.some(p=>p.paired)){
              paired++; if(advance>100)pairAfter++;
            }
          }
          peak=Math.max(peak,count);
        }
        D.draw();
        if(D.state().phase!=='end'||slots!==units.map(G.LandBoard.slot).join())throw Error('전투 시간 또는 편성 변경');
        if(JSON.stringify(s.landFormation).includes('troop'))throw Error('전장 상태가 저장됨');
        click('확인');
        const res=(await promise).res;
        return {party,enemy,opening,speed,res,time:+time.toFixed(2),mine:Math.round(mine),foe:Math.round(foe),
          paired,pairAfter,shot:Math.round(shot),art:Math.round(art),pan:Math.round(pan),peak};
      },[party,enemy,opening,speed]);
      console.log(metrics);
      assert(metrics.time<=40);
      if(opening==='일기토'){
        assert(metrics.mine>300&&metrics.pairAfter>0&&metrics.pan>50&&metrics.shot>30&&metrics.art<35);
        assert.equal(metrics.res,'win');
      }
      if(opening==='매복')assert(metrics.foe>100);
      await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
    }
    const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
    console.log('누락 경로',JSON.stringify([...new Set([...failed,...missing])]));
    assert.deepEqual(missing,[]);assert.deepEqual([...failed],[]);assert.deepEqual(errors,[]);
    console.log('육상전 진격 시험 통과');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
