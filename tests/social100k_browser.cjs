/* 장기 교역 일지의 마지막 기부와 수첩, 저장 후 복원을 실제 파일판에서 확인한다.
   node tools/qa_longrun/social100k.cjs 뒤에 node tests/social100k_browser.cjs */
'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
const dir=path.resolve(process.env.OUT || 'artifacts/qa-social-20261219/final');
const ids=process.argv.length>2?process.argv.slice(2).map(Number):[1,2,3,4,5];
const filename=(id,key)=>path.join(dir,id+'-'+key+'.json');

async function finish(browser,id){
  const raw=fs.readFileSync(filename(id,'before'),'utf8');
  const run=JSON.parse(fs.readFileSync(filename(id,'run'),'utf8'));
  const page=await browser.newPage({viewport:{width:960,height:540},locale:'ko-KR'});
  const errors=[];
  try{
    page.setDefaultTimeout(45000);
    const timer=setTimeout(()=>page.close().catch(()=>{}),135000);
    page.once('close',()=>clearTimeout(timer));
    page.on('pageerror',e=>errors.push(e.stack));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' '+m.location().url);});
    await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.G?.Game?.sceneName==='title'&&!G.Loader.shown());
    const ready=await page.evaluate(async raw=>{
      const {Game,State,Scenes:{city:C}}=G;
      await Game.ensureGeo();
      const s=Game.state=State.deserialize(raw);
      G.Tutorial.active=()=>false;
      Object.assign(s.settings,{res:.35,autosave:false,sound:0,music:0});
      // 진행 중인 이야기와 인사만 넘긴다. 기부부터는 대화도 원래대로 둔다.
      const original={say:G.UI.say,ask:G.UI.ask,choose:G.UI.choose,alert:G.UI.alert};
      G.UI.say=G.UI.alert=async()=>{};
      G.UI.ask=G.UI.choose=async()=>null;
      const reveal=G.Scenes.discoveryReveal, card=G.Scenes.discoveryCard;
      G.Scenes.discoveryReveal=G.Scenes.discoveryCard=async()=>{};
      await Game.prepare(s,'city');
      Game.go('city',{cityId:s.loc.city,load:true});
      await Game.sceneShown();
      const until=performance.now()+20000;
      while(C.isBusy()&&performance.now()<until)await new Promise(r=>setTimeout(r,50));
      const door=C.buildings(C.city()).find(x=>x.kind==='church');
      if(!door)throw Error('기부 장소가 없다');
      await C.visit(door.kind,door.arg);
      Object.assign(G.UI,original);
      G.Scenes.discoveryReveal=reveal;G.Scenes.discoveryCard=card;
      return {city:C.city().name,so:G.Fame.get('so'),gold:s.player.gold,step:G.Fame.mul('so',1+G.R.skill('theo')),version:G.Scenes.title.version};
    },raw);
    assert.equal(ready.so,run.last.so);
    assert.ok(ready.so<100000);
    const amount=Math.ceil((100000-ready.so)/ready.step)*1000;
    const button=page.locator('.building-menu .cmd').filter({hasText:'기부'}), field=page.locator('.modal-back .nfield');
    await button.waitFor();
    await page.evaluate(()=>{
      window.qaTimes={gaps:[],tasks:[],tabs:[],phase:'기부'};
      let prev=performance.now();
      function tick(t){if(t>prev)qaTimes.gaps.push(t-prev);prev=t;requestAnimationFrame(tick);}
      requestAnimationFrame(tick);
      const start=performance.now();
      new PerformanceObserver(list=>list.getEntries().forEach(e=>{if(e.startTime>=start)qaTimes.tasks.push([qaTimes.phase,e.duration]);})).observe({type:'longtask'});
    });
    await button.click();
    await field.fill('999');
    assert.match(await page.locator('.modal-back .inf').innerText(),/사교 명성 \+0/);
    await field.press('Escape');
    await page.waitForFunction(()=>!G.Scenes.city.isBusy()&&!G.UI.busy());
    assert.deepEqual(await page.evaluate(()=>[G.Fame.get('so'),G.Game.state.player.gold]),[ready.so,ready.gold]);
    await button.click();
    await field.fill(String(amount));
    const preview=await page.locator('.modal-back .inf').innerText();
    const gain=amount/1000*ready.step;
    assert.ok(preview.includes('사교 명성 +'+gain),preview);
    await field.press('Enter');
    await page.waitForFunction(()=>G.Fame.get('so')>=100000);
    for(let k=0;k<25 && await page.evaluate(()=>G.UI.busy()||G.Scenes.city.isBusy());k++){
      await page.waitForTimeout(125);await page.keyboard.press('Enter');
    }
    await page.waitForFunction(()=>!G.UI.busy()&&!G.Scenes.city.isBusy());
    const result=await page.evaluate(async()=>{
      const s=G.Game.state, by=s.player.fameBy, val=G.U.num(by.so);
      if(Object.values(by).reduce((a,b)=>a+b,0)!==s.player.fame)throw Error('통합 명성 불일치');
      if(!G.Achieve.done('fame_so_20000')||G.Achieve.done('fame_so_150000'))throw Error('업적 불일치');
      qaTimes.phase='수첩';
      const opened=G.Info.open('admiral');
      const frame=()=>new Promise(r=>requestAnimationFrame(r));
      for(let i=0;i<8;i++){
        await frame();await frame();
        const tab=i%2?'admiral':'achv',t=performance.now();
        qaTimes.phase=tab;
        document.querySelector('.notebook-win .tab[data-k="'+tab+'"]').click();
        const js=performance.now()-t;
        const el=document.querySelector(tab==='admiral'?'.famebars':'.achv-page');
        const text=el.textContent;
        el.getBoundingClientRect();
        const ms=performance.now()-t;
        if(!text.includes(val)||!text.includes('사교')||(tab==='achv'&&!text.includes('항구의 벗')))throw Error('수첩 명성 표시 '+tab);
        qaTimes.tabs.push([tab,+ms.toFixed(1),+js.toFixed(1)]);
      }
      await frame();await frame();
      // 화면 밖 항목의 배치를 늦춰도 사교 칭호와 다음 업적, 맨 마지막 줄까지 읽을 수 있어야 한다.
      const tabsEnd=qaTimes.gaps.length, taskEnd=qaTimes.tasks.length;
      qaTimes.phase='스크롤';
      document.querySelector('.notebook-win .tab[data-k="achv"]').click();
      const rows=Array.from(document.querySelectorAll('.achv-row'));
      const next=rows.find(row=>row.textContent.includes('바다의 중재자'));
      if(!next?.textContent.includes(val))throw Error('사교 15만 진행도 누락');
      for(const row of [next,rows.at(-1),rows.find(row=>row.textContent.includes('항구의 벗'))]){
        row.scrollIntoView({block:'center',behavior:'instant'});
        await frame();await frame();await frame();
        const box=row.querySelector('.nm').getBoundingClientRect();
        const clip=document.querySelector('.notebook-win').getBoundingClientRect();
        if(!box.height||box.bottom<=clip.top||box.top>=clip.bottom)throw Error('스크롤 후 업적이 보이지 않음 '+row.innerText);
      }
      qaTimes.phase='거리';
      document.querySelector('.notebook-win .title .x').click();
      await opened;
      await G.Scenes.city.leave();
      await frame();await frame();
      const t=performance.now(), save=G.State.serialize(), mid=performance.now();
      const loaded=G.State.deserialize(save), end=performance.now();
      const restored=loaded.player.fameBy.so===by.so&&loaded.player.fame===s.player.fame&&loaded.player.gold===s.player.gold&&
        !!loaded.achv.fame_so_20000&&!loaded.achv.fame_so_150000;
      const gaps=qaTimes.gaps.slice(0,tabsEnd).sort((a,b)=>a-b);
      const ms=x=>+x.toFixed(1);
      return {so:by.so,total:s.player.fame,gold:s.player.gold,restored,saveMs:ms(mid-t),loadMs:ms(end-mid),
        frames:gaps.length,p95:ms(gaps[Math.floor(gaps.length*.95)]),worst:ms(gaps.at(-1)),over50:gaps.filter(x=>x>50).length,
        tasks:qaTimes.tasks.slice(0,taskEnd),tabs:qaTimes.tabs,scrollAndExitTasks:qaTimes.tasks.slice(taskEnd),save};
    });
    const {save,...stats}=result;
    assert.equal(stats.so,ready.so+gain);
    assert.equal(stats.gold,ready.gold-amount);
    assert.ok(stats.restored);
    assert.deepEqual(errors,[]);
    fs.writeFileSync(filename(id,'save'),save);
    const row={id,ready,amount,preview,...stats,errors};
    fs.writeFileSync(filename(id,'ui'),JSON.stringify(row,null,2));console.log(row);
  }catch(e){
    if(!page.isClosed())console.error(id,errors.slice(0,4),await page.evaluate(()=>[G.Game.sceneName,G.UI.busy(),G.Scenes.city.isBusy(),document.body.innerText.slice(-400)]).catch(()=>null));
    throw e;
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try{for(const id of ids)await finish(browser,id);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
