/* 명성 업적 문턱과 사교 명성 안내를 실제 지급액에 대조한다. */
'use strict';
const assert=require('node:assert/strict'), path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files','--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540},locale:'ko-KR'});
    page.setDefaultTimeout(60000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.stack));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
    await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);});
    await page.goto(pathToFileURL(path.join(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.G?.Game?.sceneName==='title');
    const checks=await page.evaluate(async()=>{
      const {Game,UI,State,Fame:F,Achieve:A,Famine:FM}=G, out=[];
      const check=(ok,msg)=>{if(!ok)throw Error(msg);out.push(msg);};
      await Game.ensureGeo();
      const s=Game.state=State.newGame({name:'검사',nation:'PT',job:'miss',age:20,birth:{m:3,d:7},
        st:{str:60,int:60,mar:60,cha:60},sk:{theo:3},lg:G.LANGS.map(()=>3),diff:'normal'});
      const p=s.player, so=()=>F.get('so'), toast=[], cards=[];
      UI.toast=t=>toast.push(t); UI.say=async()=>{}; UI.alert=async h=>cards.push(h);
      // 1,000점 중 999점만 반영하고 업적을 검사하면 두 업적이 모두 누락된다.
      const crisis=FM.get('castile1504'), id='fame_so_20000', total='fame_total_20000';
      s.date={y:1504,m:4,d:1};
      p.fame=19000; p.fameBy={ex:0,tr:0,bt:0,so:19000}; A.onFame();
      const gold=p.gold, seen=[], social=G.Growth.social;
      G.Growth.social=n=>{seen.push(n);return social(n);};
      s.fleet.cargo.wheat={q:80,cost:10};
      const r=FM.give(crisis,'food','wheat',80,G.CITY_DATA[4]);
      G.Growth.social=social;
      check(r.fame===1000&&so()===20000&&p.fame===20000&&seen.join()==='1000','구호 점수 전체로 사교 경험 한 번');
      check(A.done(id)&&A.done(total)&&p.gold===gold+A.get(id).gold+A.get(total).gold,'구호 직후 통합·사교 2만 보상');
      const after=p.gold;
      F.add('so',-3); F.add('so',1); A.onFame();
      check(p.gold===after&&[id,total].every(x=>s.achvPend.filter(y=>y===x).length===1),'명성 하락 후 재달성 때도 보상과 장면 한 번');
      const sync=F.sync;
      let count=0;
      F.sync=()=>{count++;return sync();};
      F.add('so',1);
      F.sync=sync;
      check(count===1,'한 번 획득에 한 번만 합계 확인');
      // 각 문턱 바로 전과 도달 직후에 수첩 판정과 즉시 지급 판정을 대조한다.
      for(const a of A.list().filter(x=>x.fameRule)){
        const {min,cat,all}=a.fameRule;
        const b=p.fameBy={ex:0,tr:0,bt:0,so:0};
        if(all)Object.keys(b).forEach(k=>{b[k]=min;});
        b[cat||'ex']=min-1;
        p.fame=Object.values(b).reduce((x,y)=>x+y,0);s.achv={};s.achvPend=[];
        A.onFame();
        if(A.done(a.id)||A.progress(a,[]).done)throw Error('조기 달성 '+a.id);
        F.addExact(cat||'ex',1);
        if(!A.done(a.id)||!A.progress(a,[]).done)throw Error('달성 누락 '+a.id);
      }
      out.push('명성 업적 전체의 경계와 수첩 일치');
      p.notoriety=2;
      let info, reply;
      const number=UI.number;
      UI.number=async o=>{info=o.info(1000);return 1000;};
      UI.say=async t=>{reply=t;};
      const prev=so();
      await G.Scenes.city.B.church.donate(G.CITY_DATA[0]);
      UI.number=number;
      check(so()-prev===12&&p.notoriety===0&&info.includes('사교 명성 +12')&&info.includes('악명 -2')&&reply.includes(info),'기부 예상값·결과·실제 악명 감소량 일치');
      for(const k of ['art','speech']){
        const before=so(),msg=G.Osa.effect(k);
        check(so()>before&&msg.includes('사교 명성 +'+(so()-before)),'소꿉친구 '+k+' 보상 일치');
      }
      const before=so();
      G.Studio.make('leonardo','paint');
      await G.Studio.present();
      const gain=so()-before;
      check(gain>0&&cards.some(h=>h.includes('사교 명성 <b>+'+gain+'</b>'))&&toast.some(t=>t.includes('사교 명성 +'+gain))&&s.log.some(e=>e.t.includes('사교 명성 +'+gain+')')),'명작 카드·알림·일지 일치');
      delete p.fameBy;
      check(Object.values(F.sync()).reduce((x,y)=>x+y,0)===p.fame,'갈래 없는 옛 저장의 합계 보존');
      return out;
    });
    console.log(checks);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
