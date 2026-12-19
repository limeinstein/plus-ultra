/* 조선소 4차. 실제 창에서 선택·결제·계획·연구·일지를 확인한다. */
'use strict';
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch({ headless:true, executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'] });
  const errors = [];
  try {
    const p = await b.newPage({ viewport:{ width:1440, height:900 }, hasTouch:true });
    p.on('pageerror', e => { errors.push(e.stack); console.error(e.stack); });
    p.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({body:'',contentType:'text/css'}));
    await p.addInitScript(() => {
      localStorage.setItem('pu.lang','ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await p.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, {waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(() => window.G?.Game?.sceneName==='title' && !G.Scenes.title.bootPending && !G.Loader?.shown?.(), null, {timeout:100000});
    p.setDefaultTimeout(7000);
    const $ = sel => p.locator(sel), act = id => $('[data-action="' + id + '"]'), row = t => $('.win .choice').filter({hasText:t}).first();
    const close = async () => $('.win .title .x').last().click();
    async function shot(key) {
      if (!process.env.YARD_SHOTS) return;
      await p.mouse.move(10,10);
      await p.waitForFunction(() => !document.querySelector('.toast'), null, {timeout:15000});
      await p.waitForTimeout(250);
      await p.waitForFunction(() => !G.Img.busy(), null, {timeout:30000});
      const missing = await p.evaluate(async () => {
        await Promise.all([...document.querySelectorAll('.win img')].map(i => i.decode()));
        return G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k));
      });
      assert.equal(missing.length,0, missing.slice(0,5).join(','));
      fs.mkdirSync(process.env.YARD_SHOTS,{recursive:true});
      await p.screenshot({path:path.join(process.env.YARD_SHOTS,key+'.png')});
    }
    await p.evaluate(async () => {
      const s = G.State.newGame({name:'주앙',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},st:{str:60,int:62,mar:58,cha:64},sk:{nav:2,survey:2,ops:1},lg:G.LANGS.map(()=>3),diff:'normal'});
      Object.assign(s.settings,{autosave:false,res:0.35,music:0,sound:0});
      const c=G.CITY_DATA[0], C=G.Scenes.city;
      s.fleet.ships=[G.R.newShip('carrack','산 가브리엘'),G.R.newShip('carrack','베리우')];
      s.fleet.ships[0].fig='angel';
      G.R.addItem(G.FIGUREHEAD.angel.itemId || 'angel');
      s.fleet.crew=145; s.player.gold=250000;
      s.loc={mode:'city',city:c.id,lon:c.lon,lat:c.lat,heading:0,via:'sea'};
      G.UI.clearScreen(); G.Game.showLayers(false,false,true);
      await G.Img.load(G.Img.pick(C.interiorKeys('shipyard',c,'')));
      G.Game.setScene(C.interior('shipyard',c,''));
      window.Y=C.B.shipyard; window.c=c; window.s=s;
      delete s.yardResearch;
      s.date.y=1580;
      s.stats.found=103;
      G.Info.open('contract');
    });
    assert.match(await $('.yard-notes').innerText(), /발견 103\/120건/);
    await shot('notebook'); await close();
    await p.evaluate(() => { Y.invest(c); });
    await act('special').tap();
    assert.equal(await $('[data-project="firstrate"]').count(),0);
    await $('[data-project="clipper"]').tap();
    assert.equal(await act('start').count(),0);
    await $('[data-project="schooner"]').click();
    assert(await act('start').isDisabled());
    await act('plan').tap();
    await act('back').click();
    const result = await p.evaluate(() => {
      let checks=0;
      const check=(value,why) => { if (!value) throw Error(why); checks++; };
      const save=() => { window.s=G.Game.state=G.State.deserialize(G.State.serialize()); };
      const Q=G.YardResearch,B=G.BALANCE.yard,SH=G.Ships,U=G.U,ports=G.CITY_DATA;
      const ids=Object.keys(B.special);
      check(ids.join()==='schooner,clipper,firstrate' && G.SHIP_TYPES.length===48,'선종 추가');
      check(Q.plan().id==='schooner','계획');
      s.player.gold=12000000; s.tech={};
      s.fleet.cargo=Object.fromEntries(B.goods.map(key=>[key,{q:300,cost:18,from:56}]));
      s.achv={};s.player.fameBy={ex:0,tr:0,bt:0,so:0}; s.player.fame=0;
      const years=[1550,1580,1635], fees=[400000,800000,1500000], days=[150,210,300];
      const names=['리스본','암스테르담','런던'], masters=['베르겐','앤트워프','베니스'];
      for(const [i,id] of ids.entries()){
        const proj=B.special[id],port=ports[proj.ports[0]],master=ports[proj.master];
        check(port.name===names[i] && master.name===masters[i],id+' 항구 '+port.name+' '+master.name);
        check(!Y.types(port,1700).includes(id) && !!Y.locked(port,id),id+' 일반선 제외');
        s.date={y:years[i]-1,m:1,d:1};s.loc.city=port.id;
        const direct=()=>Q.quote(port,id,false);
        check(direct().why.some(w=>w.includes('년부터')),id+' 연도');
        check(direct().why.some(w=>w.includes('기술')),id+' 기술 잠금');
        SH.techInvest(port,SH.techRemaining(port));
        s.date.y++; s.stats[proj.stat]=proj.target-1;
        if(i===0) { s.player.fameBy.ex=20000;s.player.fame=20000; }
        else s.achv['fame_'+proj.field+'_20000']={d:s.date};
        check(!Q.progress(id).qualified && !Q.start(Q.quote(port,id,true)),id+' 실적 미달');
        s.stats[proj.stat]++;
        Q.remember();
        check(Q.progress(id).qualified,id+' 획득');
        s.player.fameBy[proj.field]=0; s.player.fame=0; delete s.achv['fame_'+proj.field+'_20000']; s.stats[proj.stat]=0;
        save();
        check(Q.progress(id).qualified && Q.progress(id).count===proj.target,id+' 가문 자격 보존');
        const mail=Q.quote(port,id,true);
        check(mail.fee===fees[i]*1.2 && mail.days===days[i]+60 && !mail.why.length,id+' 서신 '+mail.why);
        check(direct().why.includes('장인 초빙 필요'),id+' 장인');
        if(i!==1){
          check(Q.setPlan(port,id),id+' 등록');
          s.loc.city=master.id;
          check(!Q.start(mail) && Q.invite(master) && !Q.invite(master),id+' 직접 초빙');
          s.loc.city=port.id;
          check(!Q.start(mail),id+' 초빙 후 옛 견적 거부');
        }
        const q=i===1?mail:direct();
        check(!q.why.length && q.days===days[i]+(i===1?60:0),id+' 착수 '+q.why);
        const gold=s.player.gold,stock=B.goods.map(k=>s.fleet.cargo[k].q);
        check(Q.start(q) && !Q.start(q),id+' 중복 결제 차단');
        check(s.player.gold===gold-q.fee && B.goods.every((k,j)=>(s.fleet.cargo[k]?.q||0)===stock[j]-proj.cargo[j]),id+' 납품');
        const other=Q.projects(port).find(x=>B.projects[x] && !Q.normal(port,x));
        if(other) check(Q.quote(port,other,true).why.includes('이 도시에서 연구 진행 중'),id+' 도시 중복');
        save(); check(Q.active(port).id===id,id+' 저장');
        check(!Q.daily().length && !Q.done(port,id),id+' 일찍 완료 금지');
        s.date=q.due;
        check(Q.daily().length===1 && !Q.daily().length && Q.done(port,id),id+' 완료');
        check(!Y.locked(port,id) && Y.types(port).includes(id) && !Q.normal(port,id),id+' 해금');
        check(!!Y.locked(master,id) && !Y.types(master).includes(id),id+' 다른 도시');
        check(G.SHIP[id].traits.every(t=>G.SHIP_TRAITS[t]),id+' 특성');
      }
      save();
      for(const k of ['merchant','pirate','navy']) for(const zone of ['atl','north','med','ind','east','sea','amer']){
        const picks=SH.enemyTypes(k,zone,null,8,1,1699);
        check(!picks.some(x=>ids.includes(x)),'일반 적 함대 제외');
      }
      return {checks,ids};
    });
    console.log('자격·설계·저장·일반 함대',result.checks);
    await p.evaluate(() => {
      s.loc.city=0;
      window.historyAnswers=[];
      G.Scenes.city.say=async()=>{};
      G.UI.choose=async()=>0;
      G.UI.prompt=async(title)=>{historyAnswers.push(title);return '여명'+G.U.dateNum(s.date);};
      G.UI.confirm=async(text,yes)=>{historyAnswers.push(yes);return true;};
      window.startDay={...s.date};
      window.reloadSave=()=>{window.s=G.Game.state=G.State.deserialize(G.State.serialize());};
    });
    for(let n=0;n<2;n++){
      for (const id of result.ids){
        await p.evaluate(({id,n})=>{
          const c=G.CITY_DATA[G.BALANCE.yard.special[id].ports[0]];
          s.loc.city=c.id;
          const Q=G.YardResearch;
          if (Y.locked(c,id) || Q.specialOrder(id).count!==n) throw Error(id+' 같은 날 다른 선종 주문');
          window.original=s.player.gold;
          const wood=G.Ships.woodOptions(c,id)[0];
          window.fee=Y.priceOf(c,id,wood);
          const base=G.SHIP[id].price*wood.k*(G.Ships.timberMarket(c) ? 0.92 : 1)*(1-G.BALANCE.yard.discount)*G.R.priceLevel(c,'ship')*Y.hagK(c);
          if (fee!==Math.round(base*(1+n*.2)/10)*10) throw Error(id+' 선체값 '+fee+' / '+base);
          window.historyAnswers=[];
          window.order=Y.buy(c);
        },{id,n});
        const card=$('.shipcard[data-id="'+id+'"]');
        assert.match(await card.innerText(),n ? /가문 보유 1척 · 선체값 \+20%/ : /추가 비용 없음/);
        await card.click();
        assert.doesNotMatch(await $('.shiphelp').innerText(), /나오는 때\s*처음부터/);
        await p.getByRole('button',{name:'이 배를 산다',exact:true}).click();
        await p.evaluate(async({id,n})=>{
          await window.order;
          const Q=G.YardResearch,c=G.CITY_DATA[s.loc.city],sh=Y.copySources(c).find(x=>x.type===id && x.name==='여명'+G.U.dateNum(s.date));
          if (!sh || s.player.gold!==original-fee || sh.paidPrice!==fee) throw Error(id+' 구입비');
          const first=historyAnswers.includes('기함으로 삼는다');
          if ((n===0)!==first || (first && s.fleet.ships[0]!==sh) || Q.first(id)) throw Error(id+' 첫 진수 '+historyAnswers);
          const launch=s.yardResearch.launched[id];
          if (launch.name!=='여명'+G.U.dateNum(startDay) || G.U.dateNum(launch.date)!==G.U.dateNum(startDay)) throw Error(id+' 첫 진수 기록');
          if (!Y._copyPlan(c,sh).lock || !Y.locked(c,id).includes('300일 남음') || Q.specialOrder(id).count!==n+1) throw Error(id+' 건조 직후');
          if(n) { reloadSave(); return; }
          s.fleet.ships.splice(s.fleet.ships.indexOf(sh),1);
          if (!Y.locked(c,id) || Q.specialOrder(id).extra!==0) throw Error(id+' 상실 후 대기·추가 비용');
          for (const [k,v] of Object.entries({moored:{7:[sh]},strands:[{ships:[sh]}],squads:{list:[{ships:[sh]}]}})){
            const old=s[k]; s[k]=v;
            if(Q.specialOrder(id).extra!==.2) throw Error(id+' 보유 척수 '+k);
            s[k]=old;
          }
          s.fleet.ships.unshift(sh);
          reloadSave();
        },{id,n});
      }
      await p.evaluate(n=>{
        s.date=G.U.addDays(startDay,n*300+299);
        for (const id of Object.keys(G.BALANCE.yard.special)){
          const c=G.CITY_DATA[G.BALANCE.yard.special[id].ports[0]];
          if (!Y.locked(c,id)?.includes('1일 남음') || !Y._copyPlan(c,Y.copySources(c).find(sh=>sh.type===id)).lock) throw Error(id+' 299일 차');
        }
        G.Info.open('contract');
      },n);
      const notes=await $('.yard-notes').innerText();
      assert.equal((notes.match(/1일 남음/g)||[]).length,3);
      assert(notes.includes(await p.evaluate(()=>G.U.fmtDate(G.U.addDays(s.date,1)))));
      await close();
      await p.evaluate(()=>{s.date=G.U.addDays(s.date,1);});
      console.log(n+1,'차 건조 · 선종별 가격과 대기 · 299일 차 주문 차단');
    }
    await p.evaluate(()=>{
      s.loc.city=0;
      const Q=G.YardResearch, sh=s.fleet.ships.find(x=>x.type==='schooner');
      sh.ports+=2;
      window.plan=Y._copyPlan(c,sh);
      if (plan.lock || Q.specialOrder(sh.type).extra!==.4 || plan.each<=plan.base) throw Error('300일 차 개조 포함 견적');
      window.original=s.player.gold;
      G.UI.number=async()=>{throw Error('특별선 일괄 주문 허용');};
      window.order=Y.copy(c);
    });
    assert.match(await $('.win .tbl').innerText(),/선체값 \+40%/);
    await p.getByRole('button',{name:'주문한다',exact:true}).click();
    await p.evaluate(async()=>{
      await order;
      const Q=G.YardResearch, id='schooner', ships=Y.copySources(c).filter(x=>x.type===id);
      if (ships.length!==3 || s.player.gold!==original-plan.each || ships.at(-1).paidPrice!==plan.base ||
          ships.at(-1).ports!==plan.proto.ports) throw Error('같은 배 짓기 비용 또는 도크 인도');
      reloadSave();
      if (Q.specialOrder(id).wait!==300 || Q.specialOrder(id).count!==3 || !Y.locked(c,id) || Y.locked(G.CITY_DATA[24],'clipper')) throw Error('복제 후 재주문·저장 복원');
      window.order=Y.buy(c);
    });
    assert.match(await $('.shipcard[data-id="schooner"].locked').innerText(),/선체값 \+60%[\s\S]+300일 남음/);
    await close();
    await p.evaluate(async()=>{
      await order;
      const choose=G.UI.choose, gold=s.player.gold;
      G.UI.choose=async(title,rows)=>rows.find(row=>row.label.includes('대형 스쿠너')).value;
      try { await Y.sell(c); } finally { G.UI.choose=choose; }
      const next=G.YardResearch.specialOrder('schooner');
      if (s.player.gold<=gold || next.count!==2 || next.extra!==.4 || next.wait!==300) throw Error('매각 뒤 보유 척수와 다음 주문일');
    });
    console.log('300일 차 같은 배 짓기 · 개조비 · 도크 · 저장 복원 · 매각 · 선종별 대기 확인');
    await p.evaluate(()=>{s.loc.city=38;Y.invest(G.CITY_DATA[38],'firstrate');});
    assert.match(await $('.yard-detail').innerText(),/선체값 \+40%/);
    await shot('built');
    await act('back').click();
    await p.evaluate(()=>{
      delete s.yardResearch.done[0];
      delete s.yardResearch.launched.schooner;
      delete s.moored[0];
      s.loc.city=0; s.fleet.cargo=Object.fromEntries(G.BALANCE.yard.goods.map(k=>[k,{q:100,cost:10,from:56}]));
      s.fleet.ships=s.fleet.ships.filter(x=>x.type!=='schooner');
      Y.invest(c,'schooner');
    });
    await act('letter').click();
    assert.equal(await act('start').isDisabled(),false);
    await shot('design');
    await act('back').click();
    assert.deepEqual(errors,[]);
    console.log('조선소 4차 · 화면과 결제 확인 · 오류 0');
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
