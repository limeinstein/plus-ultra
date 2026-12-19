/* 런던의 실제 거리에서 시계, 건물의 문, 할 일, 건물 단축키와 야시장을 함께 확인한다. */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..'), out = process.env.OUT || path.join(root, 'artifacts/city-hours-20261219');
fs.mkdirSync(out, {recursive:true});
(async function () {
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--allow-file-access-from-files']});
  const errors = [];
  try {
    const p = await browser.newPage({viewport:{width:1600,height:900}});
    p.setDefaultTimeout(90000);
    p.on('pageerror', e=>errors.push(e.stack || e.message));
    p.on('console', m=>{if(m.type()==='error')errors.push(m.text());});
    await p.addInitScript(()=>{
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn=>fn.name==='loop' ? 0 : raf(fn);
    });
    await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
    const wait = fn=>p.waitForFunction(fn,null,{polling:100});
    await wait(()=>window.G && G.Game?.sceneName==='title');
    await p.evaluate(async()=>{
      const {Game,UI,Scenes:{city:C}} = G;
      await Game.ensureGeo();
      const s = Game.state = G.State.newGame({name:'제독',nation:'EN',byNation:true,job:'adventurer',age:24,birth:{m:4,d:12},
        st:{str:60,int:60,mar:60,cha:60},sk:{acct:3},lg:G.LANGS.map(()=>3),diff:'normal'});
      Object.assign(s.settings,{autosave:false,music:0,sound:0,res:.35});
      s.flags.prologue=true;
      s.disc[G.DISCOVERIES[0].id]={found:G.U.dateNum(s.date),me:true,grade:'chart'};
      G.State.save=()=>{};UI.fade=async fn=>fn();UI.say=UI.talk=C.findInside=async()=>{};
      window.notices=[];UI.toast=(t,i)=>{if(i==='lock')window.notices.push(t);};
      window.walks=[];G.Town.focusOn=async kind=>window.walks.push(kind);
      G.Loader?.hide();document.querySelector('#boot-loader')?.remove();
      await Game.go('city',{cityId:38,load:true,arrivalHour:9+23/60});
    });
    await wait(()=>G.Town.active()&&!G.Scenes.city.isBusy()&&!G.UI.busy()&&document.querySelector('.town-menu'));
    const shot = async name=>{
      await wait(()=>!G.Img.busy());
      assert.deepEqual(await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
      await p.screenshot({path:path.join(out,name+'.png')});
    };
    const at = (h,m=0)=>p.evaluate(([h,m])=>{
      G.Game.state.cityHour=h+m/60;G.Scenes.city.update(0);
    },[h,m]);
    const tick = dt=>p.evaluate(dt=>{G.Scenes.city.update(dt);return G.CityWork.clock();},dt);
    const button = p.locator('.clock-toggle');
    const door = kind=>p.locator('.town-menu [data-building="'+kind+'"]').first();
    const place = kind=>p.evaluate(kind=>{
      const st=G.Town.runtime(),it=G.Town.item(kind);
      st.hero.x=it.x+it.w/2;st.hero.to=null;st.cam=st.camTo=Math.max(0,st.hero.x-800);
      st.dirty=true;G.Scenes.city.update(0);
      const r=G.Game.canvases().scene.getBoundingClientRect();
      return [r.x+(st.hero.x-st.cam)*r.width/1600,r.y+(it.base-it.h*.48)*r.height/900];
    },kind);
    assert.equal(await tick(2),'09:23');
    assert.equal(await p.locator('.city-banner .town-time').count(),0);
    assert.equal(await p.locator('.hud time').count(),1);
    await place('trade');await shot('london-day');
    await button.click();
    assert.equal(await tick(1),'09:31');
    await button.click();
    assert.equal(await tick(2),'09:31');
    const report=await p.evaluate(()=>{
      const {Game,Scenes:{city:C},CityWork:W}=G,s=Game.state;
      const list=C.buildings(C.city()),permanent=['home','inn','church','harbor','gate'],late=['tavern','guild','library'];
      const ordinary=list.filter(b=>!permanent.includes(b.kind)&&!late.includes(b.kind));
      let checks=0;
      function test(kind,expected){
        if(W.business(kind).open!==expected)throw Error(kind+' '+W.clock());
        checks++;
      }
      for(const m of [0,179,180,239,240,479,480,1199,1200,1439]){
        s.cityHour=m/60;
        permanent.forEach(k=>test(k,true));
        late.forEach(k=>test(k,m<240||m>=480));
        ordinary.forEach(b=>test(b.kind,m>=480&&m<1200));
      }
      s.cityHour=20;C.update(0);
      return {checks,ordinary:ordinary.map(b=>b.name),sponsors:list.filter(b=>['mansion','palace'].includes(b.kind)).map(b=>b.name)};
    });
    assert.ok(report.sponsors.length>=2);
    for(const kind of ['home','inn','church','harbor','gate','tavern','guild','library']){
      assert.equal(await door(kind).evaluate(e=>e.classList.contains('closed')),false,kind+' 밤 8시');
    }
    await wait(()=>[...document.querySelectorAll('.todo .tr')].some(e=>e.innerText.includes('알리지 않은 발견')));
    const attempt=async(action,label)=>{
      const count=await p.evaluate(()=>window.notices.length);
      await action();
      const state=await p.evaluate(()=>[window.notices.length,window.notices.at(-1),G.Scenes.city.current(),G.Town.hidden(),window.walks.length]);
      assert.equal(state[0],count+1,label+' '+JSON.stringify(state));
      assert.match(state[1],/문이 닫혀.*08:00∼20:00/);
      assert.deepEqual(state.slice(2),[null,false,0]);
    };
    const coords=await place('mansion');
    await shot('london-closed');
    await attempt(()=>p.mouse.click(...coords),'저택 문');
    await attempt(()=>p.keyboard.press('ArrowUp'),'문 앞 방향키');
    await attempt(()=>door('mansion').click(),'저택 단추');
    await attempt(()=>door('palace').click(),'왕궁 단추');
    await attempt(()=>p.locator('.todo .tr').filter({hasText:'알리지 않은 발견'}).click(),'보고 바로가기');
    const key=await door('shipyard').getAttribute('data-shortcut');
    await attempt(()=>p.keyboard.press(key),'조선소 단축키');
    assert.deepEqual(await p.evaluate(()=>[G.Game.state.day,G.Game.state.fleet.fatigue,G.CityWork.clock()]),[0,0,'20:00']);
    await at(7,59);await button.click();assert.equal(await tick(.125),'08:00');
    assert.equal(await p.locator('.town-menu .closed').count(),0);
    await p.evaluate(async()=>{
      const C=G.Scenes.city, b=C.buildings(C.city()).find(b=>b.kind==='mansion');
      // 접견 자격과 사건은 따로 검사하므로 여기서는 문이 열리는지만 본다.
      const enter=C.B.mansion.enter;
      C.B.mansion.enter=async()=>false;
      try{await C.visit(b.kind,b.arg);}finally{C.B.mansion.enter=enter;}
    });
    assert.deepEqual(await p.evaluate(()=>window.walks),['mansion']);
    assert.equal(await tick(2),'08:00');
    await at(19,59);await button.click();assert.equal(await tick(.125),'20:00');
    assert.ok(await door('mansion').evaluate(e=>e.classList.contains('closed')));
    await button.click();await at(0);
    assert.equal(await p.locator('.market-sign').count(),0);
    await p.evaluate(()=>{
      const {Game,CityWork:W}=G,s=Game.state;
      for(let i=0;i<3;i++){
        s.day=i;
        for(const kind of ['trade','market']){
          if(W.business(kind).open!==(i===1))throw Error('야시장 일정 '+i+' '+kind);
        }
      }
      s.day=1;s.date=G.U.addDays(s.date,1);Game.refreshHud();G.Scenes.city.update(0);
    });
    assert.equal(await p.locator('.market-sign:visible').count(),2);
    assert.equal(await p.evaluate(()=>{
      const acct=G.Acct.lv;
      try {
        G.Acct.lv=()=>0;
        return G.BlackMarket.menuItem(G.Scenes.city.city());
      }finally{G.Acct.lv=acct;}
    }),null,'야시장에서도 회계 조건 적용');
    await place('trade');await p.mouse.move(800,500);await shot('london-night-market');
    for(const kind of ['trade','market']){
      await p.evaluate(async kind=>{
        if(G.Escort)G.Escort.atTrade=async()=>{};
        await G.Scenes.city.visit(kind);
      },kind);
      assert.equal(await p.evaluate(()=>G.Scenes.city.current()?.kind),kind);
      assert.match(await p.locator('.building-menu h3').innerText(),/야시장/);
      assert.match(await p.locator('.building-menu .items').innerText(),/뒷골목 암시장/);
      assert.equal(await button.isDisabled(),true);
      await p.evaluate(()=>G.Scenes.city.leave());
      assert.equal(await tick(2),'00:00');
    }
    await at(2,59);await button.click();assert.equal(await tick(.125),'03:00');
    assert.equal(await p.locator('.market-sign').count(),0);
    assert.equal(await p.locator('[data-building="trade"].closed,[data-building="market"].closed').count(),2);
    assert.deepEqual(errors,[]);
    report.blocked=await p.evaluate(()=>window.notices);
    report.errors=errors;fs.writeFileSync(path.join(out,'doors.json'),JSON.stringify(report,null,2));
    console.log(report);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
