/* 실제 영입 명부 복원, 발견 대사, 수첩 화면을 원본 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..'), out = process.env.OUT || path.join(root, 'artifacts/crew-20261219');
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--allow-file-access-from-files']});
  const errors=[];
  try {
    const p = await browser.newPage({viewport:{width:1440,height:810}});
    p.setDefaultTimeout(90000);
    p.on('pageerror',e=>errors.push(e.stack||e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.addInitScript(()=>{
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn=>fn.name==='loop' ? 0 : raf(fn);
    });
    await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
    const wait = fn=>p.waitForFunction(fn,null,{polling:100});
    await wait(()=>window.G && G.Game?.sceneName==='title');
    const shot = async name=>{
      if (process.env.NO_SCREENSHOTS) return;
      await wait(()=>!G.Img.busy());
      assert.deepEqual(await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
      fs.mkdirSync(out,{recursive:true});
      await p.screenshot({path:path.join(out,name+'.png')});
    };
    console.log(await p.evaluate(async()=>{
      const {Game,UI,Img:I,Scenes:SC,Wanted:W,DiscVoice:DV,DiscStories:DS}=G;
      const check=(ok,msg)=>{if(!ok)throw new Error(msg);};
      const mate=(id,role='crew')=>({id,role,loyal:100,joined:0});
      window.makeState=()=>{
        let s=Game.state=G.State.newGame({name:'아르슬란',nation:'EN',byNation:true,job:'adventurer',age:24,birth:{m:4,d:12},
          st:{str:60,int:60,mar:60,cha:60},sk:{acct:3},lg:G.LANGS.map(()=>3),diff:'normal'});
        Object.assign(s.settings,{autosave:false,music:0,sound:0,res:.35});
        s.flags.prologue=true;
        return s;
      };
      await Game.ensureGeo();
      let s=makeState();
      G.State.save=()=>{};G.Loader?.hide();document.querySelector('#boot-loader')?.remove();
      const pirates=G.SEA_PIRATES, chiefs=G.PIRATE_LAIRS.flatMap(l=>l.chiefs.map((c,i)=>({...c,id:'chief_'+l.zone+'_'+(i+1)})));
      const all=pirates.concat(chiefs);
      for(const a of all){
        const k=I.chain.pirate(a);
        check(I.has('wanted/'+a.id)&&k&&I.has(k)&&I.has(k+'_half'),a.name+' 그림 누락');
      }
      check(all.length===I.list('wanted/').length,'벽보 명부');
      for(const a of pirates)W.recruit(a,a.mate,s.player.home);
      const successor=W.pirate('lair_med_1_g2');
      const next=W.recruit(successor,null,s.player.home);
      s.wanted=JSON.parse(JSON.stringify(s.wanted)); W.applyRecruits();
      for(const a of pirates.concat(successor)){
        const id=s.wanted.recruits[a.id].id, face=I.pick(G.Art.portraitKeys(SC.mateSpec(id))), half=I.pick(I.chain.mateHalf(id));
        check(face?.startsWith('portraits/')&&face+'_half'===half, a.name+' '+face+' '+half);
        const sp=G.Captains.speaker({kind:'pirate',cap:a});
        check(sp.half[0]===I.chain.pirate(a.aliasOf?W.pirate(a.aliasOf):a)+'_half','해상 '+a.name);
      }
      check(I.chain.mate(next)[0]===I.chain.mate('pirate_lair_med_1')[0],'별명 계승');
      check(I.chain.mate('pirate_pr_hurra')[0]==='portraits/rivals/사이이다 알후라','사이이다 알후라');
      for(const id of ['qamar','nadira']){
        const skills=Object.keys(G.MATE[id].sk).map(k=>G.Cabins.rawSkill(mate(id),k));
        check(skills.length>=G.BALANCE.eventMates.vet.min&&Math.min(...skills)>=2&&skills.filter(v=>v===3).length>=2,id);
      }
      s.loc={mode:'sea',lat:22.1,lon:113.6};
      s.date={y:1513,m:6,d:22};
      const chance=G.U.chance;G.U.chance=()=>true;
      for(const kid of ['미리','다솜']){
        s.player.keeps=[{id:'shell',kid}];s.fleet.fatigue=60;
        const text=G.HomeLife.daily()[0].text;
        check(text.includes(kid+(kid==='미리'?'가':'이'))&&!text.includes('{'),text);
      }
      G.U.chance=chance;
      const say=UI.say,toast=UI.toast,lines=[],guardian=G.Guardian,carried=guardian.carried;
      const dragon=Object.keys(G.GUARDIANS).find(id=>guardian.spec(id).name.endsWith('붉은 용'));
      const d=G.DISC[dragon],l={mode:'land',lat:d.lat,lon:d.lon},k=G.BALANCE.creatures.guardian;
      UI.toast=t=>lines.push(t);guardian.carried=()=>[dragon];guardian.step(.001,l);
      Object.assign(guardian.chaser(),{near:false,lon:l.lon+(k.nearR+k.catchR)/2,lat:l.lat});
      guardian.step(.001,l);guardian.reset();guardian.carried=carried;
      check(lines.some(t=>t.includes('붉은 용이다!')),JSON.stringify(lines));
      UI.toast=()=>{};
      for(const id in G.WORK_KIN){
        const arr=G.WORK_KIN[id];
        s.mates=arr.slice().reverse().map(x=>mate(x));
        const q=DV.reveal(G.DISC[id],1);
        check(q.length===1&&q[0].m.id===arr[0]&&q[0].text.trim(),id);
      }
      s.mates=[mate('don_quixote','first'),mate('nadira'),mate('qamar'),mate('aladdin'),mate('sinbad'),mate('scheherazade')];
      const lb=SC.city.B.library,book=G.BOOKS.find(b=>b.id==='b_nights');
      check(lb.speakers(book)[0].id==='scheherazade'&&lb.talk(book,[]).log.w[0]==='scheherazade','서가');
      const plan=DS.plan(G.DISC.ds_753);
      check(plan.lines.find(x=>x.id)?.id==='scheherazade','발견 이야기');
      const log=[];
      UI.say=async(t,o)=>log.push([o.name,t]);
      const win=UI.window;
      UI.window=()=>({result:Promise.resolve()});
      s.flags.read_b_nights=1;
      s.bookLog={b_nights:{y:1490,m:3,w:[],g:{}}};
      await lb.homeRead(book);
      await lb.homeRead(book);
      check(log.filter(x=>x[0]===G.MATE.scheherazade.name).length===1&&!s.bookLog.b_nights.w.length,'뒤늦게 합류한 동료와 재독');
      UI.window=win;log.length=0;
      const sleep=G.U.sleep;G.U.sleep=async()=>{};
      s.settings.banter=false;
      await SC.discoveryReveal(G.DISC.ds_753,100);
      check(log[0][0]===G.MATE.scheherazade.name&&log.filter(x=>x[1].includes('새벽마다')).length===1,'일반 발견 '+JSON.stringify(log));
      s.settings.banter=true;
      s.mates=[mate('vandermeer','surveyor'),mate('don_quixote','first')];
      const oldCard=SC.discoveryCard,oldName=G.Names.offer,oldNews=SC.city.news;
      SC.discoveryCard=G.Names.offer=SC.city.news=async()=>{};
      s.hints.china={from:'book',day:1};log.length=0;
      check(await G.Disc.find(G.DISC.china,'sea'),'중국 발견');
      const hints=Object.keys(G.DISC_CHAIN).filter(id=>G.DISC_CHAIN[id].includes('china')&&s.hints[id]);
      check(hints.length&&hints.every(id=>log.some(row=>row[1]===G.Disc.hintText(G.DISC[id]))),'연쇄 단서 '+hints);
      check(log.every(r=>r[1]?.trim()),'빈 대사 '+JSON.stringify(log));
      window.chinaLine=log.find(r=>r[0]===G.MATE.vandermeer.name && r[1].includes('광주'));
      check(window.chinaLine,'마리나의 중국 발견');
      UI.say=say;G.U.sleep=sleep;SC.discoveryCard=oldCard;G.Names.offer=oldName;SC.city.news=oldNews;
      window.restoreToast=()=>{UI.toast=toast;};
      return {pirates:pirates.length,chiefs:chiefs.length,works:Object.keys(G.WORK_KIN).length,china:hints};
    }));
    await p.evaluate(()=>{
      const s=makeState(),a=s.player;
      s.date={y:1518,m:7,d:14};
      a.husbands=[{id:'rocco'}];s.mates=[{id:'rocco',role:'first',aff:42}];
      if(!G.Husbands.info().includes('호감도 (42)'))throw new Error('남편 하트');
      delete a.husbands;
      a.wife=Object.keys(G.MAID)[0];a.wifeLove=74;
      a.wives2=[{no:2,id:Object.keys(G.MAID)[2],kind:'maid',city:a.home,love:0}];
      if(!G.Wives.infoWife().includes('호감도 (0)'))throw new Error('둘째 부인 하트');
      a.wives2=[];
      const lover=Object.keys(G.MAID)[1];
      s.maids[lover]={aff:55,met:2};a.famEv={seen:{},dates:{[lover]:0,[a.wife]:5}};
      a.residentTalks={street:{name:'마리아',aff:0,lastDate:0},friend:{talks:2,declined:true}};
      a.kids=['아이셰','미흐리','아흐메트','오스만','알리'].map((n,i)=>({name:n+' 젬오을루',sex:i<2?'f':'m',born:{y:1496+i*4,m:4,d:3},bond:80-i*15}));
      a.kids[0].married={kind:'royal',title:'왕세자비'};
      G.Info.open('admiral');
    });
    await wait(()=>document.querySelectorAll('.family-members').length>=3);
    assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('.family-members'),el=>[el.querySelectorAll('.kid-bond').length,el.querySelector('.kid-bond')?.textContent])),[[1,'♥♥♥♥♡'],[2,'♥♥♥♡♡'],[5,'♥♥♥♥♡']]);
    assert.equal(await p.locator('.family-members').nth(1).locator('.kid-bond').last().textContent(),'♡♡♡♡♡');
    await shot('family');
    await p.keyboard.press('Escape');
    await wait(()=>!document.querySelector('.family-members'));
    await p.evaluate(()=>{
      const s=G.Game.state;
      s.arslan={beats:{}};s.date.y=1518;
      const id=G.Wanted.recruit(G.Wanted.pirate('pr_hurra'),null,s.player.home);
      s.mates=[id,'ar_aylin','ar_gulizar','qamar','nadira'].map((id,i)=>({id,role:i?'crew':'first',joined:0,loyal:100}));
      G.Info.open('mates');
    });
    await p.locator('.mb-detail-button').click();
    for (const [id,n] of [['pirate_pr_hurra','pirate'],['ar_aylin','bawni'],['ar_gulizar','age'],['qamar','qamar'],['nadira','nadira']]){
      const name=await p.evaluate(id=>G.MATE[id].name,id);
      await p.locator('.mb-nav-person').filter({hasText:name}).click();
      await wait(()=>document.querySelector('.mb-portrait img')?.naturalWidth>0);
      const info=await p.evaluate(()=>[document.querySelector('.mb-age').textContent,decodeURI(document.querySelector('.mb-portrait img').src)]);
      if(n==='age')assert.equal(info[0],'46세');
      if(n==='bawni')assert.ok(info[1].includes('ar_aylin_mid_half'),info[1]);
      if(n==='pirate')assert.ok(info[1].includes('사이이다 알후라_half'),info[1]);
      await shot(n);
    }
    await p.keyboard.press('Escape');
    await wait(()=>!document.querySelector('.mb-detail'));
    await p.evaluate(async()=>{
      const s=makeState();s.mates=[{id:'vandermeer',role:'surveyor',loyal:90}];
      s.date={y:1513,m:6,d:22};
      G.UI.fade=async fn=>fn();
      await G.Game.go('sea',{depart:G.CITY_DATA.find(c=>c.name==='광주'&&c.port).id});
      Object.assign(s.loc,{lat:22.1,lon:113.6});
      G.Scenes.sea.update(0);
    });
    await wait(()=>!G.Img.busy());
    await p.evaluate(()=>{
      for(let i=0;i<5;i++)G.Scenes.sea.update(0);
      G.UI.say(window.chinaLine[1],G.Scenes.mateSpeaker('surveyor'));
    });
    await wait(()=>document.querySelector('.dialog-speech')?.textContent.includes('광주'));
    await p.locator('.dialog-speech').waitFor({state:'visible'});
    await p.waitForTimeout(450);
    await shot('china');
    await p.keyboard.press('Enter');
    await wait(()=>!document.querySelector('.dialog-speech'));
    await p.evaluate(async()=>{
      const s=G.Game.state;
      s.settings.banter=false;
      s.mates=[{id:'don_quixote',role:'first',loyal:100},{id:'scheherazade',role:'crew',loyal:90}];
      G.Scenes.city.findInside=async()=>{};
      await G.Game.go('city',{cityId:G.CITY_DATA.find(c=>c.name==='바그다드').id,load:true,arrivalHour:18});
    });
    await wait(()=>G.Town.active()&&!G.Scenes.city.isBusy()&&!G.UI.busy());
    await p.evaluate(()=>{
      const s=G.Game.state;
      s.disc.ds_753={found:G.U.dateNum(s.date),me:true,grade:'real'};
      window.restoreToast();
      G.Scenes.discoveryReveal(G.DISC.ds_753,100);
    });
    await wait(()=>document.querySelector('.dialog-speech')?.textContent.includes('새벽마다'));
    await p.locator('.dialog-speech').waitFor({state:'visible'});
    await p.waitForTimeout(450);
    await shot('nights');
    assert.deepEqual(errors,[]);
    console.log('동료 초상·나이·특기·가족·발견 대사 통과, 콘솔 오류 0');
  } finally {
    if(errors.length)console.error(errors);
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
