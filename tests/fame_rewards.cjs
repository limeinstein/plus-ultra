/* 매각 손익, 재산 업적의 실제 지급량과 안내, 교역품 발견 완성의 경계값을 별도 시험 일지로 확인한다. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'), {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try {
    const p=await browser.newPage({viewport:{width:800,height:450}}), errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
    await p.addInitScript(()=>{
      const frame=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>fn.name==='loop'?0:frame(fn);
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(()=>window.G?.Game?.sceneName==='title');
    const result=await p.evaluate(async()=>{
      const {Game,State,Scenes,UI,U,Achieve:A,Fame:F}=G;
      const s=Game.state=State.newGame({name:'시험',nation:'PT',job:'explorer',age:21,birth:{m:1,d:1},
        st:{str:60,int:65,mar:62,cha:61},sk:{nav:2},lg:[],diff:'normal',byNation:true});
      Object.assign(s.settings,{res:.35,autosave:false,music:0,sound:0});
      await Game.ensureGeo();
      const messages=[], scenes=[], check=(ok,why)=>{if(!ok) throw Error(why);};
      UI.toast=t=>messages.push(t);
      A.scene=async a=>scenes.push(a.id);
      const city=G.CITY_DATA[0], T=Scenes.city.B.trade;
      const id=G.GOODS.filter(g=>!G.Slave.is(g.id)).sort((a,b)=>T.sellP(city,b.id)-T.sellP(city,a.id))[0].id;
      function sell(cost) {
        const before=F.get('tr');
        s.fleet.cargo[id]={q:20,cost,from:3};
        const {profit}=T.sellQty(city,id,20);
        return {profit,fame:F.get('tr')-before};
      }
      const sale=sell(1), loss=sell(100000), raw=sale.profit/G.BALANCE.tradeFameDiv;
      check(raw>3&&[Math.floor(raw),Math.ceil(raw)].some(n=>F.mul('tr',n)===sale.fame),'이익에 따른 명성 지급');
      check(loss.profit<0&&loss.fame===0,'손해를 보고도 명성 지급');
      s.player.gold=G.BALANCE.wealthAchievements.steps[0];
      const before=F.get('tr'), [a]=A.onWealth(), reward=F.get('tr')-before;
      const shown=text=>text.includes(a.name)&&text.includes('명성 +'+U.num(reward));
      check(reward===F.mul('tr',a.fame)&&messages.some(shown)&&s.log.some(row=>shown(row.t)),'재산 업적 보상 안내');
      check(!A.onWealth().length&&F.get('tr')===before+reward,'재산 업적 중복');
      const keys=A.collectionPool('trade'), rule=A.list().find(x=>x.id==='complete_trade');
      const last=keys.pop();
      check(keys.length>=2&&A.collectionPool('trade').includes(last),'수첩 목록 훼손');
      const add=k=>s.disc[k]={found:U.dateNum(s.date),me:true};
      keys.forEach(add);
      s.disc[last]={found:U.dateNum(s.date),me:false,rival:'타인'};
      await A.afterFind(G.DISC[keys.at(-1)]);
      check(!A.done(rule.id)&&messages.some(t=>t.includes(rule.name)&&t.includes('한 가지 남았다')),'마지막 한 가지 안내');
      add(last);
      await A.afterFind(G.DISC[last]);
      await A.afterFind(G.DISC[last]);
      check(A.done(rule.id)&&scenes.filter(k=>k===rule.id).length===1,'완성 보상 중복 또는 누락');
      return {sale,loss,reward,tradeCollection:keys.length+1};
    });
    assert.deepEqual(errors,[]);
    console.log('통과',result);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});