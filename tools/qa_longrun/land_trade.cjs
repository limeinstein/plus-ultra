/* 파일판에서 이강희의 육상 교역과 기함 음악실을 점검한다.
   node tools/qa_longrun/land_trade.cjs
   OUT은 일지와 기록을 쓸 폴더다. RESUME에 일지 이름(예: loaded)을 넣으면
   같은 폴더에 있는 해당 일지와 거래 기록을 읽고 그 시점부터 이어서 진행한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname,'../..'), out = path.resolve(process.env.OUT || 'artifacts/qa-land-trade-20261216');
const file = name => path.join(out,name+'.json');
const save = (name,data) => fs.writeFileSync(file(name), typeof data === 'string' ? data : JSON.stringify(data,null,2));
const errors = [];
const url = pathToFileURL(path.join(root, 'index.html')).href;
async function open(browser) {
  const page = await browser.newPage({locale:'ko-KR',viewport:{width:1280,height:720}});
  page.setDefaultTimeout(120000);
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' '+m.location().url);if(m.type()==='error'||m.text().startsWith('QA'))console.log(m.text())});
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.fulfill({contentType:'text/css',body:''}));
  await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window); window.requestAnimationFrame=cb=>cb.name==='loop'?0:raf(cb)});
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>G.Game.sceneName==='title'&&!G.Loader.shown());
  return page;
}
async function main(){
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  const kill = setTimeout(()=>browser.close(),480000);
  try {
    const page=await open(browser);
    const start=await require('./ganghui.cjs')(page,{nation:'KR',job:'merchant',seed:161216});
    console.log('시작',start.name,start.start,start.gold,start.crew);
    await page.exposeFunction('qaWrite',save);
    const resume=process.env.RESUME;
    const partial=resume?{raw:fs.readFileSync(file(resume),'utf8'),report:JSON.parse(fs.readFileSync(file(resume+'-log'),'utf8'))}:null;
    await page.evaluate(play,partial);
    assert.deepEqual(errors,[]);
  }finally{clearTimeout(kill);await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
async function play(partial){
  if(partial) G.Game.state=G.State.deserialize(partial.raw);
  const {Game,State,U,UI,R,Cabins:CB,Ships,TradeKing:TK}=G, s=Game.state, f=s.fleet;
  const {city:C,land:L}=G.Scenes, {trade:T,shipyard:Y,harbor:H}=C.B;
  const cities=G.CITY_DATA.filter(c=>c&&R.cityExists(c)&&!c.outpost&&!c.lair);
  const log=(...args)=>console.log('QA '+args.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' '));
  const date=()=>U.dateNum(s.date), here=()=>G.CITY_DATA[s.loc.city];
  const check=(ok,msg)=>{if(!ok)throw Error([date(),Game.sceneName,here()?.name,msg].join(' '))};
  const report=partial?.report||{version:G.Scenes.title.version,hero:s.player.name,start:date(),seed:161216,walks:[],buys:[],sales:[],investments:[],camps:0,retreats:0};
  const settings={...s.settings};
  Object.assign(s.settings,{res:.35,music:0,sound:0,autosave:false,landSpeed:4});
  async function record(k){
    check(Game.scene===C&&!C.isBusy(),'저장 장소');
    const prev=s.settings; s.settings=settings;
    try {await qaWrite(k,State.serialize());await qaWrite(k+'-log',report)}finally{s.settings=prev}
  }
  // 거래·재고·입장·날짜·이동은 게임에 맡기고 대화 선택과 반복 연출만 자동화한다.
  G.Nav.init();
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const choose=async (title,list)=>{
    const opts=list.map((o,i)=>typeof o==='string'?{label:o,value:i}:o).filter(o=>o&&!o.dis&&!o.disabled);
    const pick=opts.find(o=>o.label==='아직'||(o.label==='떠난다'&&String(title).includes('용건')))||opts.find(o=>o.value==='talk'&&o.label==='교섭한다')||opts.find(o=>o.value==='rest'&&String(title).includes('야영지'))||
      opts.find(o=>/교역을 계속|새 배를 지어|지나간다|피해 간다|도망|거절|물러|나중|관둔다|그만둔다|떠나보낸다/.test(o.label))||opts[0];
    return pick?.value;
  };
  UI.say=UI.talk=UI.alert=UI.toast=async()=>{};
  UI.ask=UI.choose=choose;
  UI.fade=async fn=>fn?.();
  UI.confirm=async (msg,yes)=>['산다','투자한다','개조한다','확장한다','건넨다','모집한다','고용한다','한턱 낸다'].includes(yes);
  let num=null,shipName;
  UI.number=async o=>num?Math.min(o.max,Math.max(o.min,num(o))):null;
  UI.prompt=async title=>title==='새 배의 이름'?shipName:null;
  G.Games.puzzle=async()=>false;
  G.Games.duel=async()=>'flee';
  G.Games.landWar=async o=>{report.retreats++;return {res:'retreat',left:o.party||1,leaderDown:false}};
  G.Scenes.discoveryCard=G.Scenes.discoveryReveal=G.Scenes.discoveryVoices=G.Outcome.show=async()=>{};
  G.Town.available=()=>false;
  C.preloadImages=async()=>{};
  Game.prewarmCity=()=>{};
  G.TerrainArt.draw=()=>null;
  G.Party.draw=()=>[];
  G.Ship3D.warm=()=>{};
  Game.ensureRenderer();
  if(Game.renderer)Game.renderer.draw=()=>{};
  const pop=UI.window;
  let react;
  UI.window=function(opt){
    const w=pop.apply(this,arguments);
    if(react&&react(opt,w))return w;
    setTimeout(()=>{
      const actions=[...w.el.querySelectorAll('button:not(:disabled),.choice:not(.dis)')];
      const btn=actions.find(b=>/닫기|나중|그만|건너뛰|확인|계속/.test(b.textContent));
      if(btn)btn.click();else w.close(null);
    },5);
    return w;
  };
  async function settle(){
    const t=Date.now();
    while(UI.busy()||(Game.scene===C&&C.isBusy())||(Game.scene===L&&L.runtime()?.busy)){
      check(Date.now()-t<14000,'대기 초과 '+document.body.innerText.slice(-150));
      if(Game.scene===L&&L.runtime().wildlifeCharge)L.update(.1);
      await pause(1);
    }
  }
  Game.go('city',{cityId:s.loc.city,load:true});
  await settle();
  const GT=C.B.gate;
  GT.outfit=async()=>({id:'walk',n:0});
  const ask=UI.ask;
  UI.ask=(text,opts,...args)=>String(text).includes('탐험을 떠납니까')?true:ask(text,opts,...args);
  async function walk(name,...via){
    const c=cities.find(x=>x.name===name),from=here(),begin=s.day;
    check(c&&from,'도시 '+name);
    log('출발',date(),from.name,'→',name);
    await C.visit('gate');await settle();
    await GT.explore(from);await settle();
    check(Game.scene===L,'출발 실패');
    const st=L.runtime(),l=s.loc;
    L.setSpeed(4);
    for(const point of [...via,null]){
      const goal=point?L.landPoint(...point):L.landPoint(c.lon,c.lat);
      let attempts=0,frames=0;
      do {
        st.goCity=point?null:c;
        const routed=L.routeTo(...goal);
        check(++attempts<=5,'길 막힘 '+JSON.stringify([l.lon,l.lat,goal,routed,st.path]));
        while(Game.scene===L&&st.path&&!st.paused){
          L.update(.65);
          await Promise.resolve();
          if(st.busy||UI.busy()||frames%15===0)await pause(0);
          await settle();
          check(++frames<1600,'걸음 초과');
          if(Game.scene===L&&f.fatigue>60){const d=s.day;await L.camp();if(s.day>d)report.camps++;await settle()}
        }
        await settle();
        if(point&&G.Geo.dist(...goal,l.lon,l.lat)<.03)break;
      }while(Game.scene===L);
    }
    await settle();
    check(Game.scene===C&&here()===c,'도착 실패 '+name);
    const entry={from:from.name,to:name,via:s.loc.via,days:s.day-begin,date:date(),base:G.CITY_DATA[s.landReturn?.base.city]?.name,crew:f.crew,cargo:R.cargoQty()};
    log(entry);report.walks.push(entry);
  }
  async function yard(){
    const c=here();
    await C.visit('shipyard');await settle();
    check(R.facilities(c).shipyard&&Y.types(c).includes('baochuan'),'보선 판매 조선소');
    num=o=>o.max;
    const gold=s.player.gold;
    await Y.invest(c);
    check(!Y.locked(c,'baochuan'),'보선 건조 기술');
    const techCost=gold-s.player.gold;
    const names=['은하','북두','견우','직녀','샛별','미리내','노을'];
    for(const name of names){
      shipName=name;
      react=(o,w)=>{
        if(o.title.startsWith('배 구입 —'))w.el.querySelector('.shipcard[data-id="baochuan"]').click();
        else if(o.title.startsWith('배 도움말 —')&&o.buttons.some(x=>x.value==='buy'))w.close('buy');
        else return false;
        return true;
      };
      await Y.buy(c);react=null;await settle();
      check(f.ships.at(-1).name===name,'구입 '+name);
    }
    const before=R.fleetCap(),pre=s.player.gold;
    let once=false;
    react=(o,w)=>{
      if(!o.title.startsWith('여러 척 한꺼번에'))return false;
      for(const el of w.el.querySelectorAll('.ypick'))if(+el.dataset.i>=7)el.click();
      w.close(once?null:'store');once=true;return true;
    };
    await Y.batch(c);react=null;await settle();
    const specs=()=>f.ships.map(sh=>({name:sh.name,type:sh.type,price:sh.paidPrice,slots:CB.slots(sh),stores:CB.storeCount(sh),bonus:CB.storeBonus(sh),cap:R.shipCargoCap(sh)}));
    const fleet=report.fleet={yard:c.name,tech:Ships.tech(c),techCost,shipCost:gold-techCost-pre,storeCost:pre-s.player.gold,before,after:R.fleetCap(),ships:specs()};
    log(fleet);
    check(f.ships.length===7&&fleet.ships.every((sh,i)=>sh.type==='baochuan'&&sh.price>0&&sh.stores===(i?sh.slots:0)),'창고 수');
    check(fleet.ships.reduce((a,b)=>a+b.bonus,0)===fleet.after-before,'창고 증가');
    await C.leave();
    await C.visit('tavern');await settle();
    num=()=>R.crewMin()+60;
    await H.crew(c);num=null;await settle();
    check(f.crew>=R.crewMin(),'최저 승무 인원');await C.leave();
    await record('fleet');
  }
  const contents=()=>Object.fromEntries(Object.entries(f.cargo).map(([k,v])=>[k,v.q]));
  async function market(buy){
    const c=here();
    check(C.buildings(c).some(b=>b.kind==='trade'),'교역소 없음');
    await C.visit('trade');await settle();
    check(C.current()?.kind==='trade'&&s.loc.via==='land','성문으로 들어온 교역소');
    const tasks=buy?['production','warehouse']:['distribution'];
    const cost=s.player.gold;
    num=o=>R.investLevels(c.id).at(-1)-R.invest(c.id).amt;
    react=(o,w)=>{
      if(!o.title.includes('출자·도시 사업'))return false;
      const next=R.investLv(c.id)<5?'put':tasks.find(k=>R.projectCost(c,k)!=null);
      w.close(next||null);return true;
    };
    await T.invest(c);react=null;num=null;
    check(R.investLv(c.id)===5&&tasks.every(k=>R.projectLv(c,k)===3),'교역소 투자');
    report.investments.push({city:c.name,date:date(),cost:cost-s.player.gold,projects:tasks});
    await T.haggle(c);
  }
  // 일괄 거래 창의 실제 수량 입력칸, 흥정과 결제 단추를 사용한다.
  async function trade(mode,qty){
    const c=here(),ids=Object.keys(qty),before=contents(),gold=s.player.gold;
    check(ids.length&&ids.every(k=>mode==='buy'?R.cityGoods(c).includes(k)&&R.supply(c,k)>=qty[k]:before[k]>=qty[k]),'거래 물량 '+JSON.stringify(qty));
    let estimate,turns=0;
    react=(o,w)=>{
      if(!/^일괄 (구입|매각)/.test(o.title))return false;
      check(++turns<50,'일괄 거래 반복');
      for(const input of w.el.querySelectorAll('input.bq')){
        const target=qty[input.dataset.id];
        if(+input.value!==target){input.value=target;input.onchange();return true}
      }
      if(o.buttons.some(b=>b.value==='deal')){w.close('deal');return true}
      check(o.buttons.some(b=>b.value==='go'&&!b.disabled),'결제 불가 '+w.el.textContent.slice(-220));
      if(mode==='sell'){
        estimate=Number(w.el.textContent.match(/이번 매각 이익\s*([\d,]+)/)[1].replaceAll(',',''));
        log('매각 예상',estimate);
        check(estimate>=G.BALANCE.tradeDeals.min,'목표 미달');
      }
      w.close('go');return true;
    };
    const ok=await T.batch(c,mode,ids);react=null;await settle();
    check(ok&&ids.every(k=>(contents()[k]||0)===(before[k]||0)+(mode==='buy'?1:-1)*qty[k]),'거래 수량');
    const row={city:c.name,id:c.id,via:s.loc.via,base:G.CITY_DATA[s.landReturn.base.city].name,date:date(),qty,cargo:R.cargoQty(),free:R.freeVol()};
    if(mode==='buy'){
      row.cost=gold-s.player.gold;report.buys.push(row);
      check(row.free>=0&&G.Cargo.wfree()>=0,'적재 한도');
    }else{
      const k=TK.continent(c),best=s.bigDeal[k];
      Object.assign(row,{region:TK.name(k),key:k,estimate,profit:best.p,award:s.achv[TK.achId(k)]?.d});
      check(best.c===c.id&&row.profit===estimate&&row.award===row.date,'장부·업적 불일치');
      report.sales.push(row);
    }
    log(row);
  }
  async function loadGoods(goals){
    await market(true);
    const c=here();
    check(Object.keys(goals).every(k=>R.cityGoods(c).includes(k)),'산지 '+JSON.stringify(R.cityGoods(c)));
    for(let count=0;count<60;count++){
      const wanted=Object.keys(goals).filter(k=>goals[k]>(f.cargo[k]?.q||0));
      if(!wanted.length||R.freeVol()<1)break;
      let left=Math.floor(R.freeVol());
      const order={};
      for(const k of wanted){
        const q=Math.min(left,goals[k]-(f.cargo[k]?.q||0),R.supply(c,k),G.Cargo.room(k));
        if(q>0){order[k]=q;left-=q}
      }
      if(Object.keys(order).length)await trade('buy',order);
      else {
        const days=Math.min(...wanted.map(k=>R.supplyInfo(c,k).fullDays||3));
        for(let i=0;i<Math.ceil(days/3);i++)await Game.passDays(G.BALANCE.commerce.supplyWaitDays,true);
      }
      check(count<59,'재고 대기');
    }
    await C.leave();await settle();log('화물',contents(),R.freeVol());
  }
  async function sell(name,ratio,tag,...via){
    await walk(name,...via);await market(false);
    const c=here();
    const qty=Object.fromEntries(Object.entries(contents()).filter(([k])=>!R.sells(c,k)).map(([k,v])=>[k,Math.ceil(v*(ratio[k]??ratio.default))]).filter(([k,v])=>v>0));
    log('시세',Object.keys(qty).map(k=>[k,T.sellP(c,k),f.cargo[k].cost,T.estimate(c,k,qty[k]).profit]));
    await trade('sell',qty);await C.leave();await settle();
    await record(tag);
  }

  if(!partial){await walk('항주',[123.4,41.6],[119.6,40.2],[117.1,37]);await yard()}
  if(!s.achv?.tradeking){
    if(here().name==='항주'&&!report.buys.length){
      await walk('남경');
      await loadGoods({porcelain:2850,cnsilk:2850,sandalwood:2110});
      await record('nanjing');
    }
    if(here().name==='남경'){
      await walk('북경');
      await loadGoods({eaart:2300,tigerskin:1900});
      await record('beijing');
    }
    if(here().name==='북경'){
      await walk('감주');
      await loadGoods({clove:1800});
      check(R.cargoQty()>report.fleet.before,'증설 창고 미사용');
      await record('loaded');
    }
    if(here().name==='감주'){
      await sell('타브리즈',{default:.39,tigerskin:.32,clove:.34},'tabriz',[82,42],[71,40],[61,37],[54.5,36.1],[50,35.4]);
    }
    if(here().name==='타브리즈'){
      await sell('카이로',{default:.55,tigerskin:.42,clove:.46},'cairo',[40,36],[36.5,33],[34.6,30.5]);
    }
    if(here().name==='카이로'){
      await sell('모스크바',{default:.49},'moscow',[34.6,30.5],[36.5,33],[40,36],[45,40],[46.5,45.5],[42,52]);
    }
    if(here().name==='모스크바'){
      await sell('키에프',{default:1},'TradeKing');
    }
  }
  check(s.achv.tradeking&&G.Achieve.done('tradeking')&&report.sales.length===4,'교역왕');
  log('교역왕',s.achv.tradeking);
  const TV=C.B.tavern;
  const band=()=>s.mates.filter(m=>R.mateSkill(m,'music')>0&&m.id!=='kim').sort((a,b)=>R.mateSkill(b,'music')-R.mateSkill(a,'music'));
  const recruitable=c=>TV.candidates(c).filter(m=>m.sk?.music>0&&m.fame<=s.player.fame&&!G.MatePower.blocked(m)&&!m.pirateRecruit);
  async function hire(){
    const c=here();
    if(band().length>=5||!recruitable(c).length)return;
    await C.visit('tavern');await settle();
    for(const m of recruitable(c).sort((a,b)=>b.sk.music-a.sk.music)){
      if(band().length>=5)break;
      if(await TV.hireMate(c,m)){
        log('합류',c.name,m.name,m.sk.music);
        (report.hires??=[]).push({name:m.name,city:c.name,date:date(),skill:m.sk.music});
      }
    }
    await C.leave();await settle();
  }
  const nearby=()=>cities.filter(c=>c!==here()&&c.lon>-4&&c.lon<23&&c.lat>42&&c.lat<53&&recruitable(c).length)
    .sort((a,b)=>G.Geo.dist(here().lon,here().lat,a.lon,a.lat)-G.Geo.dist(here().lon,here().lat,b.lon,b.lat));
  if(!report.band){
    for(let i=0;band().length<5&&i<24;i++){
      await hire();
      if(band().length===5)break;
      log('후보',nearby().map(c=>[c.name,recruitable(c).map(m=>m.name)]));
      const target=nearby()[0];
      check(target,'악사 없음');
      await walk(target.name);
      await hire();
      if(band().length)await record('recruit');
    }
    check(band().length===5,'악사 영입');
    await record('musicians');
    await walk('카잔',[22,51],[36,53]);
    await walk('북경',[57,54],[71,52],[81,49],[92,46],[103,45]);
    await record('east-band');
    await walk('항주');await hire();
    check(s.loc.via==='sea'&&!s.landReturn&&band().length>=5,'항주 복귀와 음악 특기자 다섯 명');
    await C.visit('shipyard');
    const plan=CB.rooms().slice();plan.fill('musicroom',1,6);
    const quote=CB.remodelAll(plan);check(quote.ok,quote.error);
    await Game.passDays(quote.days,true);
    for(const [i,m] of band().slice(0,5).entries())CB.place(m,i+1);
    await C.leave();await settle();
    await C.visit('harbor');num=()=>40;
    check(await H.prep(here()),'보급');
    await C.leave();await settle();
    const e=CB.ensembles()[0];
    check(e?.n===5&&CB.ensembleBuff().mult===2.7&&R.fleetCap()===report.fleet.after,'밴드');
    report.band={date:date(),city:here().name,names:CB.ensembleNames(e),buff:e.buff,fig:e.figBuff,food:f.food,water:f.water,days:Math.floor(Math.min(f.food,f.water)/R.dailyUse()),crew:f.crew};
    log(report.band);
    await record('TradeKing-Band');
  }
  if(!report.band.figure){
    const c=here();check(c.name==='항주'&&s.loc.via==='sea','항주 정박');
    await C.visit('shipyard');await settle();
    const money=s.player.gold;
    for(const [i,sh] of f.ships.entries()){
      let next=[i,'fig','dolphin',null];
      UI.choose=async(t,opts)=>{
        const val=next.shift();
        check(val===null||opts.some(x=>x.value===val&&!x.disabled),'개조 선택 '+t);
        return val;
      };
      await Y.refit(c);UI.choose=choose;
      check(sh.fig==='dolphin','돌고래상 장착');
    }
    await C.leave();await settle();
    report.band.figure='돌고래상';report.band.figureCost=money-s.player.gold;
    await C.visit('tavern');await settle();
    for(let i=0;i<6&&f.discipline<100;i++){await TV.treat(c);await settle()}
    await C.leave();await settle();
    check(CB.ensembleBuff(true).mult===2.7&&CB.ensembleBuff().fig===1.5&&R.fleetCap()===report.fleet.after,'항구 편성');
    Object.assign(report.band,{date:date(),discipline:f.discipline,storm:R.fleetBonus('storm'),version:G.Scenes.title.version});
    log('최종',report.band);
    await record('Hangzhou');
  }
}
