/* 이강희 육상 교역 일지를 새 파일판에서 열고, 복사본에서 음악실의 인원별 효과를 검산한다.
   먼저 node tools/qa_longrun/land_trade.cjs 실행. OUT으로 일지 폴더를 지정할 수 있다. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const out=path.resolve(process.env.OUT||'artifacts/qa-land-trade-20261216');
const read=name=>JSON.parse(fs.readFileSync(path.join(out,name+'.json'),'utf8'));
const book=read('Hangzhou-log'), checks={files:{},shots:[],errors:[]};
const sum=values=>values.reduce((a,b)=>a+b,0);
async function proof(page,name){
  await page.waitForFunction(()=>[...document.querySelectorAll('.nb-paper img,.nb-plaque-art img')].every(i=>i.complete&&i.naturalWidth>0));
  await page.waitForFunction(()=>!G.Img.busy());
  const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
  assert.deepEqual(missing,[]);
  await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled',timeout:90000});
  checks.shots.push({name,missing});
}
function inspect(){
  const {Game,TradeKing:tk,Achieve:A,Cabins:cb,R}=G,s=Game.state;
  const p=A.progress(A.get('tradeking'));
  return {version:G.Scenes.title.version,hero:s.player.name,date:G.U.dateNum(s.date),city:G.CITY_DATA[s.loc.city].name,
    via:s.loc.via,base:G.CITY_DATA[s.landReturn?.base.city]?.name,earned:s.achv?.tradeking?.d,done:p.done&&A.done('tradeking'),have:p.have,need:p.need,
    goods:Object.entries(s.fleet.cargo).map(([k,v])=>[k,G.GOOD[k].name,v.q]),deals:s.bigDeal,profit:s.stats.profit,crew:s.fleet.crew,discipline:s.fleet.discipline,days:Math.floor(Math.min(s.fleet.food,s.fleet.water)/R.dailyUse()+1e-6),
    cargo:R.cargoQty(),cap:R.fleetCap(),stores:s.fleet.ships.map(sh=>cb.storeCount(sh)),fleet:s.fleet.ships.map(sh=>[sh.name,sh.type,sh.paidPrice,sh.fig]),
    band:cb.ensembles().map(e=>({n:e.n,name:e.name,members:cb.ensembleNames(e),mult:e.buff,fig:e.figBuff})),balance:G.BALANCE.tradeDeals.min};
}
function music(){
  const {Game,State,R,Cabins:B,Scenes,Fad}=G,T=Scenes.city.B.trade;
  const start=Game.state,raw=State.serialize(),rows=[],near=(a,b)=>Math.abs(a-b)<1e-7;
  function ok(x,msg){if(!x)throw Error(msg)}
  try {
    for(let n=0;n<=6;n++){
      // 같은 사람을 같은 순서로 놓고 나머지를 뺀다. 여섯 번째만 경계 검사용으로 특기를 지정한다.
      const s=Game.state=State.deserialize(raw),city=G.CITY_DATA[s.loc.city],fleet=s.fleet, cap=R.fleetCap();
      const players=[1,2,3,4,5].map(i=>B.occupant(i));
      ok(players.every(Boolean),'일지의 음악실 담당자');
      for(let i=n;i<5;i++)B.vacate(players[i]);
      if(n===6){
        const m=s.mates.find(m=>!players.includes(m));
        m.sk={...m.sk,music:3,speech:0};B.remodel(6,'musicroom');B.place(m,6);players.push(m);
      }
      const active=players.slice(0,n);
      const levels=active.map(m=>[R.mateSkill(m,'music'),R.mateSkill(m,'speech')]);
      ok(active.every(m=>B.eff(m)===1&&B.musicInstrument(m).mult===1),'기준 편성의 충성 또는 악기');
      const mus=levels.reduce((a,b)=>a+b[0],0),sp=levels.reduce((a,b)=>a+b[1],0);
      const label=['없음','독주','듀엣','트리오','콰트로','밴드','그룹'][n], mult=[1,1,1.2,1.5,2,2.7,1][n],fig=n===5?1.5:1;
      const syn=n>=2?1+.15*(n-2):0, basic=Math.min(8,n+mus)*.07*mult;
      const fatigue=basic+Math.min(1.2,.05*(mus+sp/2)*syn)*mult;
      const discipline=Math.min(.8,.03*(mus/2+sp)*syn)*mult;
      const fad=Math.min(.75,.03*(mus+sp)*syn)*mult;
      const value=B.ensembleBuff(),fx=B.ensembleFx(),deal=B.musicDeals(city),h=T.haggleStat(city);
      ok(value.mult===mult&&value.fig===fig&&fx.list.length===(n<2?0:1)&&(!fx.list.length||fx.list[0].name===label),label+' 배율');
      ok(near(B.fx('musicroom','musicroom'),basic)&&near(basic+fx.fat,fatigue)&&near(fx.disc,discipline)&&near(fx.fad,fad),label+' 항해·유행');
      ok(near(deal.p,basic/5*.1)&&near(deal.d,basic/5*.05)&&near(deal.sponsor,basic/5*.12)&&near(deal.advance,basic/5*.2),label+' 교섭');
      ok(near(h.p-h.statP,deal.p)&&near(h.d-h.statD,deal.d),label+' 흥정');
      ok(cap===13804&&R.fleetCap()===cap&&fleet.ships.every((sh,i)=>B.storeBonus(sh)===(i?672:0)),label+' 창고');
      const speed=fleet.ships.map(sh=>R.shipSpeed(sh,0,{dir:0,spd:1},null)),storm=R.fleetBonus('storm');
      if(n)ok(speed.every((v,i)=>near(v/rows[0].speed[i],(1+.04*fig)/1.04))&&near(storm,rows[0].storm*fig),label+' 7척 선수상');
      const id='ambergris';
      s.fad={log:[],on:[],off:{}};
      const plain=R.sellPrice(city,id);
      Fad.start({g:id,k:'r',key:city.region,since:s.day,until:s.day+60,m:1.6});
      const portPrice=R.sellPrice(city,id),base=R.sellPrice(city,id,{cabinEffects:false});
      ok(near(B.fadBoost(city,1.6),(1+.6*(1+fad))/1.6)&&Math.abs(portPrice-base*(1+.6*(1+fad))/1.6)<2,label+' 유행 가격');
      const totals=G.CabinView._totals().fx, line=k=>totals.find(x=>x.k===k);
      ok(near(line('fat').v,fatigue)&&near(line('dis').v,discipline)&&near(line('musicDeals').v,deal.p),label+' 효과 요약');
      const odds=T.haggleOdds(city);
      const another=G.CITY_DATA[61];
      ok(!B.musicDeals(another).p&&B.fadBoost(another,1.6)===1,label+' 원격 도시');
      s.loc.via='land';
      const onFoot=B.musicDeals(city),landPrice=R.sellPrice(city,id),land=T.haggleOdds(city);
      ok(Object.values(onFoot).every(x=>!x)&&B.fadBoost(city,1.6)===1&&landPrice===base&&near(odds.disc-land.disc,deal.d),label+' 육로');
      s.loc.via='sea';
      Game.state=State.deserialize(State.serialize());
      ok(B.ensembleBuff().mult===mult&&B.ensembleBuff().fig===fig&&near(B.musicDeals(city).p,deal.p)&&R.fleetCap()===cap,label+' 저장 복원');
      ok(near(odds.p,.95)&&near(land.p,.95)&&near(land.disc,.2788),label+' 성공률 상한과 깎는 폭');
      rows.push({n,label,levels,mult,fig,basic,fatigue,discipline,fad,cap,deal,plain,base,portPrice,landPrice,success:[odds.p,land.p],discount:[odds.disc,land.disc],
        display:line('musicDeals').text,speed,storm});
    }
    return rows;
  }finally{Game.state=start;B.ensembleBuffClear()}
}
// 성공률이 상한에 묶이지 않도록 비교용 복사본에서만 제독 능력치를 낮추고 경리 직책을 비운다.
function limits(){
  const {Game,State,Cabins:B,BALANCE:{cabins:k}}=G, T=G.Scenes.city.B.trade, start=Game.state;
  try{
    const s=Game.state=State.deserialize(State.serialize()), city=G.CITY_DATA[s.loc.city];
    s.player.st.int=s.player.st.cha=50;
    s.player.sk.acct=0;
    for(const m of s.mates)if(m.role==='purser')m.role='none';
    const withMusic=T.haggleOdds(city).p, bonus=B.musicDeals(city).p;
    s.loc.via='land';
    const onFoot=T.haggleOdds(city).p;
    s.loc.via='sea';
    // 악기 여러 개를 들려도 가장 높은 배율만 쓴다. 전용 악기가 있는 브루노는 바이올린을 맡는다.
    const musicians=[1,2,3,4,5].map(i=>B.occupant(i));
    for(const m of musicians)m.items=[{id:'violin',qty:2}];
    const instruments=musicians.map(m=>B.musicInstrument(m).mult);
    const power=B.fx('musicroom','musicroom'), violinBonus=B.musicDeals(city).p;
    // 모든 자리에 전용 악기를 쓴다고 가정한 이론상 상한도 계산한다.
    const topInstrument=Math.max(k.musicInstrument.mult,...Object.values(k.musicInstrument.special).map(v=>v.mult));
    const upperBound=(k.caps.musicroom||k.cap)*k.fx.musicroom*topInstrument*Math.max(...Object.values(k.ensemble.buff));
    return {onFoot,withMusic,bonus,instruments,power,violinBonus,upperBound,fullAt:k.musicDeals.fullAt};
  }finally{Game.state=start;B.ensembleBuffClear()}
}
async function main(){
  assert.equal(book.sales.length,4);
  assert.equal(new Set(book.sales.map(r=>r.key)).size,4);
  assert(book.buys.concat(book.sales).every(r=>r.via==='land'&&r.base==='항주'));
  assert.equal(sum(book.buys.map(x=>sum(Object.values(x.qty)))),book.fleet.after);
  assert.equal(sum(book.sales.map(x=>sum(Object.values(x.qty)))),book.fleet.after);
  assert(book.sales.every(r=>r.estimate===r.profit&&r.profit>=777777&&r.date===r.award));
  const browser=await chromium.launch({channel:'chrome',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files','--no-sandbox']});
  try{
    for(const name of ['loaded','TradeKing','Hangzhou']){
      const p=await browser.newPage({locale:'ko-KR',viewport:{width:1600,height:1000}});
      try{
        p.setDefaultTimeout(150000);
        p.on('pageerror',e=>checks.errors.push(e.stack));
        p.on('console',m=>{if(m.type()==='error')checks.errors.push(m.text()+' '+m.location().url)});
        await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({contentType:'text/css',body:''}));
        await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded'});
        await p.waitForFunction(()=>window.G?.Game?.sceneName==='title'&&!G.Loader.shown());
        await p.evaluate(()=>{G.Scenes.title.loadMenu()});
        const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.getByText('파일에서 불러오기',{exact:false}).last().click()]);
        await picker.setFiles(path.join(out,name+'.json'));
        await p.waitForFunction(()=>G.Game.sceneName==='city'&&!G.Loader.shown()&&!G.Scenes.city.isBusy()&&!G.UI.busy()&&!G.Img.busy());
        const r=checks.files[name]=await p.evaluate(inspect);
        console.log(name,JSON.stringify(r));
        assert.equal(r.hero,'이강희');assert.equal(r.cap,13804);assert.deepEqual(r.stores,[0,16,16,16,16,16,16]);
        assert(r.fleet.every((sh,i)=>sh[1]==='baochuan'&&sh[2]===book.fleet.ships[i].price));
        if(name==='loaded'){
          assert(r.city==='감주'&&r.base==='항주'&&r.via==='land'&&r.cargo===r.cap&&!r.done);
          assert.equal(r.goods.length,6);
          for(const [k,,qty] of r.goods){
            for(const list of [book.buys,book.sales])assert.equal(qty,sum(list.map(v=>v.qty[k]||0)));
          }
          await p.evaluate(()=>{G.Info.open('fleet')});
          await p.waitForFunction(()=>document.body.innerText.includes('13804 / 13804통'));
          await proof(p,'loaded');
          assert.deepEqual(checks.errors,[]);
          continue;
        }
        assert(r.done&&r.have===4&&r.need===4&&r.earned===book.sales.at(-1).date&&r.balance===777777);
        assert.equal(r.profit,sum(book.sales.map(x=>x.profit)));
        for(const v of book.sales)assert.deepEqual(r.deals[v.key],{p:v.profit,c:v.id,d:v.date});
        if(name==='TradeKing'){
          assert(r.city==='키에프'&&r.via==='land'&&r.base==='항주'&&r.date===r.earned);
          await p.evaluate(()=>{G.Info.open('achv')});
          const king=p.locator('.achv-row.done').filter({hasText:'교역왕'}).filter({hasText:'달성한 교역권'}).first();
          await king.waitFor({timeout:15000});
          await king.evaluate(el=>el.scrollIntoView({block:'end'}));
          assert((await king.innerText()).includes('4/4'));
          await proof(p,'achievement');
        }else{
          assert(r.city==='항주'&&r.days>=40&&r.band[0]?.n===5&&r.fleet.every(sh=>sh[3]==='dolphin'));
          await p.evaluate(()=>{G.CabinView.open()});
          await p.locator('.cb-cards').waitFor({timeout:15000});
          await p.waitForFunction(()=>document.body.innerText.includes('밴드'));
          // 파일을 읽은 뒤에도 각 얼굴을 그릴 때까지 잠깐 걸린다.
          await p.waitForFunction(()=>{
            const faces=[...document.querySelectorAll('.cb-face canvas')];
            return faces.length>=5 && !document.querySelector('.cb-face .img-wait') && faces.every(c=>
              c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>128));
          },null,{timeout:30000});
          await p.locator('.cb-tfx-detail').evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}));
          await proof(p,'band');
          checks.music=await p.evaluate(music);
          const v=checks.limits=await p.evaluate(limits);
          console.log('흥정·악기',v);
          assert(Math.abs(v.withMusic-v.onFoot-v.bonus)<1e-7&&v.bonus>0);
          assert.deepEqual(v.instruments,[1.5,3,1.5,1.5,1.5]);
          assert(Math.abs(v.power-checks.music[5].basic*(1.5+4/17*1.5))<1e-7);
          assert(v.violinBonus>v.bonus&&v.power<=v.upperBound);
          console.table(checks.music.map(({label,mult,fig,fatigue,discipline,fad,portPrice,landPrice,success})=>({label,mult,fig,fatigue,discipline,fad,portPrice,landPrice,success})));
        }
        assert.deepEqual(checks.errors,[]);
      }catch(e){console.error(await p.evaluate(()=>document.body.innerText.slice(-340)).catch(()=>''));throw e}
      finally{await p.close()}
    }
    fs.writeFileSync(path.join(out,'verified.json'),JSON.stringify(checks,null,2));
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
