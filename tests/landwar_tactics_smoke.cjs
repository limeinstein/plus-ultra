/* 육상전 전술의 지력 경계, 편성 갱신, 실제 발동과 결과를 확인한다. CAPDIR로 캡처 폴더를 정할 수 있다. */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),url=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'../tools/procedural_art/node_modules/playwright-core');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||undefined,
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try {
    const page=await browser.newPage({viewport:{width:1504,height:900}}),errors=[],failed=new Set();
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
      s.loc={mode:'land',city:190,lon:126.97,lat:37.57,mount:{id:'horse',n:300},party:210};
      window.ids=['guan_yu','zhang_fei','liu_bei','don_quixote','d_artagnan','athos','aramis','sy_hook','zhuge_liang'];
      s.mates=ids.map(id=>({id,role:'none',loyal:100}));
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);
      const queue=[];
      for (const store of [G.Img,G.LandField]) {
        const load=store.load;
        store.load=function (...args) {const p=load.apply(this,args);queue.push(p);return p;};
      }
      window.art=async()=>{while(queue.length)await Promise.all(queue.splice(0));};
      window.tick=async function(){
        d.advance(1/60);
        for (let i=0;i<24;i++) await Promise.resolve();
        window.elapsed+=1/60;
      };
      const make=(terrain=['hill','stream',null])=>G.LandBoard.create({party:210,guns:true,practice:true,
        enemy:{kind:'garrison',n:210}},{region:'korea',terr:'grass',feat:terrain,hillSide:['me','me','me'],weather:'clear'});
      const check=(c,msg)=>{if(!c) throw Error(msg);};
      const saved=s.mates,stat=G.R.stat;
      try {
        s.mates=[];
        const b=make();
        for(const score of [39,40,49,50,59,60,69,70,79,80,89,90,100]){
          G.R.stat=k=>k==='int'?score:stat(k);
          const plans=b.tactics();
          for(const p of Object.values(plans)) check(p.available===(score>=p.rule.need),'지력 경계 '+score+' '+p.key);
        }
        check(!make([null,null,null]).openings().ambush,'엄폐가 없는 평지');
      } finally {s.mates=saved;G.R.stat=stat;}
      window.army=()=>{
        const types=['inf','inf','inf','cav','cav','cav','gun','gun','art'];
        s.landFormation={aide:'liu_bei',units:ids.map((cmdr,pos)=>({type:types[pos],pos,cmdr:pos===2?null:cmdr}))};
      };
      army();
      const b=make(),z=b.mine[8],post=b.mine.at(-1);
      check(b.tactics().flood.chief.id==='zhuge_liang','제갈량의 수계');
      const prev=b.tactics().flood.chief.int;
      b.assign(z,null);
      check((b.tactics().flood.chief?.int||0)<prev,'해제 반영');
      b.assign(post,'zhuge_liang');
      check(b.tactics().flood.chief.unit===post,'부관 반영');
      post.stun=true;
      check(b.tactics().flood.chief?.unit!==post,'행동 불가');
    });
    const folder=process.env.CAPDIR;
    if(folder)require('node:fs').mkdirSync(folder,{recursive:true});
    async function capture(label) {
      if(!folder)return;
      await page.evaluate(async()=>{d.draw();await art();d.draw();await art();});
      await page.waitForFunction(()=>!G.Img.busy(),null,{polling:80});
      const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
      assert.deepEqual(missing,[]);assert.deepEqual([...failed],[]);assert.deepEqual(errors,[]);
      await page.screenshot({path:path.join(folder,label+'.jpg'),type:'jpeg',quality:95,timeout:20000});
    }
    for(const key of ['fire','rock','flood','raid','ambush','charge']){
      const plan=await page.evaluate(async key=>{
        army();G.U.rng=G.U.makeRng(768);Math.random=G.U.makeRng(910);
        window.elapsed=0;
        window.result=G.Games.landWar({party:210,enemy:{kind:'garrison',name:'한양 수비대',n:210},
          terr:'grass',guns:true,practice:true,autoSkills:false});
        window.d=G.Games._landDebug;
        window.plan=d.board.tactics()[key];
        window.order=key;
        const btn=document.querySelector('[data-order="'+key+'"]');
        if(!btn||btn.disabled)throw Error('버튼 '+key);
        btn.click();
        if(!btn.classList.contains('on'))throw Error('선택 표시');
        d.draw();await art();
        return [key,plan.chief.name,plan.chief.int,plan.unit.type];
      },key);
      console.log('전술 생성',plan);
      await page.waitForFunction(()=>!G.Img.busy(),null,{polling:80});
      if(key==='fire'){
        await page.evaluate(()=>{
          document.querySelector('button.lw-face[aria-label^="제갈량"]').click();
          document.querySelector('[data-order="flood"]').click();
        });
        const select=page.locator('.lw-commander[aria-label="부대장"]');
        const flood=page.locator('[data-order="flood"]');
        await select.selectOption('');
        assert(await flood.isDisabled());
        assert.equal(await flood.getAttribute('aria-pressed'),'false');
        assert.match(await flood.getAttribute('data-owner'),/지력 90 필요/);
        await capture('locked');
        await select.selectOption('zhuge_liang');
        assert(await flood.isEnabled());
        assert.match(await flood.getAttribute('data-owner'),/제갈량 100/);
        await page.evaluate(()=>document.querySelector('[data-order="fire"]').click());
        assert.match(await page.locator('.lw-plan-note').textContent(),/화계 · 지력 70/);
        await capture('formation');
      }
      await page.evaluate(async()=>{
        for(let i=0;i<120;i++)await tick();
        document.querySelector('.lw-go').click();
        window.checkpoint=async function(stage){
          const u=plan.unit;
          while(elapsed<9 && d.state().phase==='fight'){
            await tick();
            const h=d.effects().find(e=>e.kind==='tactic' && e.order===order);
            if(h && h.t>=[.89,1.31,1.82][stage])return true;
            if(plan.rule.melee && (u.manoeuvre || stage===2) && (stage===0 && u.troop.aim ||
               stage===1 && u.rush && u.rush.t>=.36 || stage===2 && u.rush && u.rush.t>=G.FX.landwar.chargeContact))return true;
          }
          return false;
        };
      });
      for(let j=0;j<3;j++){
        assert(await page.evaluate(j=>checkpoint(j),j),'전술 시점 '+key+j);
        await capture(key+j);
      }
      const metrics=await page.evaluate(async()=>{
        const b=d.board;
        if (!b.tacticsUsed[order] || b.requestTactic(order)) throw Error('소진 처리');
        const count=fn=>d.foes.filter(fn).length;
        const effect={fire:count(u=>u.burn),rock:count(u=>u.stun),flood:count(u=>u.weak),raid:count(u=>u.weak),
          ambush:count(u=>u.stun),charge:count(u=>u.n<u.n0)}[order];
        if (order==='fire') {
          const btn=document.querySelector('[data-order="flood"]');
          btn.click();
          if (!btn.disabled || !b.tacticsPending.flood)throw Error('명령 대기');
        }
        while(elapsed<40 && d.state().phase!=='end')await tick();
        d.draw();await art();
        if (d.state().phase!=='end'||JSON.stringify(G.Game.state.landFormation).includes('tactic'))throw Error('시간·저장');
        if(order==='fire'&&!b.tacticsUsed.flood)throw Error('전투 중 명령');
        return {order,effect,res:b.result.res,time:+elapsed.toFixed(2),remaining:G.LandBoard.sum(d.mine)};
      });
      console.log(metrics);
      assert(metrics.effect>0,'발동 효과 '+key);
      if (['fire','rock','flood'].includes(key)) assert.equal(metrics.effect,{fire:3,rock:2,flood:4}[key]);
      if(key==='fire')await capture('end');
      await page.evaluate(async()=>{document.querySelector('.lw-btns button').click();await result;});
    }
    await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
    const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
    console.log('누락 경로',JSON.stringify([...new Set([...failed,...missing])]));
    assert.deepEqual(missing,[]);assert.deepEqual([...failed],[]);assert.deepEqual(errors,[]);
    console.log('육상전 전술 시험 통과');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
