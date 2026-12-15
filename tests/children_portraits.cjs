/* 파일판의 성장 초상 목록, 양쪽 부모의 고장, 이름 창, 저장, 자택, 동생과 계승을 함께 살핀다. */
'use strict';
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const {pathToFileURL} = require('url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'artifacts/children-20261215');
fs.mkdirSync(out, {recursive:true});
(async () => {
 const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
   args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=swiftshader','--allow-file-access-from-files']});
 const errors = [];
 try {
  const p = await browser.newPage({locale:"ko-KR",viewport:{width:960,height:540}});
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => {if (m.type()==='error') errors.push(m.text());});
  await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({contentType:'text/css',body:''}));
  await p.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>cb.name==='loop'||String(cb).includes('.frameDue(')?0:raf(cb);});
  await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.G && G.Game.sceneName==='title',null,{timeout:90000});
  const report = await p.evaluate(() => {
   const I=G.Img,H=G.HomeLife,L=G.KID_LOOK,S=G.State;
   const s=S.newGame({name:'초상 시험',nation:'PT',job:'explorer',age:35,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
   s.settings.res=0.35;
   const ages=[[0,5],[7,5],[8,10],[12,10],[13,15],[19,15],[20,20],[29,20],[30,30],[39,30],[40,40],[69,40],[70,70],[82,70]];
   const counts={}, regions={}, missing=[], keys=new Set(),players=[],mates=[],byAge=new Set();
   let combinations=0;
   const pairFiles=pair=>[I.file(pair.img),I.file(pair.half)].join('|');
   for(const sex of ['m','f']){
    const all=L.portraits[sex].concat(L.families);
    if(new Set(all.map(x=>x[0])).size!==all.length)throw Error('같은 번호');
    counts[sex]=all.length;
    const reachable=new Set();
    for(const region of Object.keys(L.region))for(const row of H.portraitPool({sex,parentRegions:[region]}))reachable.add(row);
    if(reachable.size!==all.length)throw Error('선택할 수 없는 초상 '+all.filter(x=>!reachable.has(x)));
    // 제독과 동료의 다섯 나이를 실제 그림 경로로 대조한다. 지역 제독 여섯 명은 10세에 제독의 어린 그림을 쓴다.
    const series=all.map(([id])=>G.FAMILY_LOOK.stages.map(([,age])=>pairFiles(I.childPair(sex,id,age))));
    function checkSource(id,read){
      const original=Object.values(G.FX.heroPortraitAge).map(age=>pairFiles(read(age)));
      if(series.filter(files=>original.every(f=>files.includes(f))).length!==1)throw Error('성장 초상 누락 또는 중복 '+id);
    }
    for(const key of I.heroFaces(sex)){
      const id=key.split('/').pop(),hero={look:id};
      checkSource(id,a=>({img:I.pick(I.chain.heroPortrait(hero,a)),half:I.pick(I.chain.heroHalf(hero,a))}));
      players.push(id);
    }
    for(const mode of Object.keys(G.FX.storyMateAge))for(const id of Object.keys(G.FX.storyMateAge[mode].ages)){
      if(G.MATE[id].g!==sex)continue;
      checkSource(id,a=>G.StoryArt.matePair(id,a));mates.push(id);
    }
    for(const [id] of all){
     const k={sex,portraitChoice:id,born:{y:1500,m:3,d:4},name:'솔',sk:{},lg:[],st:{}};
     s.player.kids=[k];
     const heir={generation:2,heir:{sex,portraitId:id,artFamily:'from_cathy',variant:2}};
     for(const [age,stage] of ages){
      s.date={y:1500+age,m:3,d:4};
      const face=I.childPortrait(sex,id,stage,false);
      if(!face){missing.push([sex,id,stage]);continue;}
      const half=I.childPortrait(sex,id,stage,true);
      if(!G.PORTRAIT_FACES[face] || !G.PORTRAIT_FACES[half])throw Error('눈·입 위치 누락 '+face);
      if([0,8,13,20,30,40,70].includes(age)) {
        for(const key of [face,half]){
          const signature=[sex,stage,I.file(key)].join('|');
          if(byAge.has(signature))throw Error('동일한 원화가 두 칸에 표시됨 '+signature);
          byAge.add(signature);
        }
      }
      keys.add(face);
      const sp=H.speaker(k);
      const actual=[I.pick(G.Art.portraitKeys(sp.portrait)),I.pick(sp.half),I.pick(I.chain.heroPortrait(heir,age)),I.pick(I.chain.heroHalf(heir,age))];
      if(actual.some((x,i)=>x!==(i%2?half:face)))throw Error([age,face,actual].join(' / '));
     }
    }
    const singles={};
    for(const region of Object.keys(L.region)){
     const k={sex,parentRegions:[region],artFamily:''}, pool=H.portraitPool(k);
     singles[region]=pool;
     (regions[region] ||= {})[sex]=pool.length;
     const draws=new Set(),seen=new Set();
     for(let i=0;i<60;i++){
      const child={...k,portraitChoice:pool[0][0]};
      const rows=H.portraitChoices(child);
      if(rows.length!==4 || new Set(rows.map(o=>o[0])).size!==4 || rows.some(o=>!pool.includes(o))) throw Error(JSON.stringify([region,sex,rows]));
      draws.add(rows.map(o=>o[0]).sort().join());
      rows.forEach(o=>seen.add(o[0]));
      const saved=JSON.parse(JSON.stringify(child));
      if(H.portraitChoices(saved).some((o,j)=>o!==rows[j]))throw Error('후보 순서 변경 '+region);
     }
     if(pool.length>4 && (draws.size<2 || seen.size<=4))throw Error('고정된 네 사람 '+region);
    }
    for(const a of Object.keys(singles))for(const b of Object.keys(singles)){
      const expected=new Set(singles[a].concat(singles[b])),kid={sex,parentRegions:[a,b]};
      const pool=H.portraitPool(kid),draw=H.portraitChoices(kid);
      if(pool.length!==expected.size||new Set(pool).size!==pool.length||pool.some(row=>!expected.has(row))||
         draw.length!==4||new Set(draw).size!==4||draw.some(row=>!expected.has(row)))throw Error('부모 고장 조합 '+[sex,a,b]);
      combinations++;
    }
   }
   if(counts.m!==85||counts.f!==95||players.length!==41||mates.length!==46)throw Error('전체 인원 '+JSON.stringify(counts));
   const origin={korea:['player:soyoung','mate:sy_hwanggyu','mate:sy_woldam','mate:sy_imcheosa','joseon_courier'],
    japan:['mate:ar_sayo','mate:jiknyeo'],china:['mate:gyeonwoo','mate:jina','mate:jh_chenlei','mate:gs_jin','mate:ar_yunxian'],
    native:['mate:ar_inaya','mate:ar_ceiba'],inca:['mate:ar_kya'],tropic:['mate:ar_mahina'],seasia:['mate:ar_wulan'],
    ottoman:['arslan','ottoman_pilot','mate:ar_firuze','mate:ar_aylin','mate:ar_gulizar'],arabia:['mate:jh_mariam','mate:gs_yusuf'],
    lowlands:['adrian','mate:gs_eleonore','mate:gs_marieke'],france:['mate:sy_malindi'],britain:['player:jessica','mate:jh_jane'],
    iberia:['player:navigator_white','mate:jh_lucia','mate:ar_leonor'],africa:['mate:gs_kwame','mate:jh_kofi'],india:['mate:ar_soyara','mate:ar_devi']};
   for(const [region,ids] of Object.entries(origin))for(const id of ids){
     const row=L.portraits.m.concat(L.portraits.f).find(r=>r[0]===id);
     if(!row||row[2]!==region)throw Error('고장 분류 '+id);
   }
   for(const id of mates){
     const field=G.MATE[id].g==='m'?'father':'mother',home=L.growth['mate:'+id].home;
     if(H.parentRegions({[field]:id})[0]!==home)throw Error('부모 고장 '+id);
   }
   for(const [id,home] of Object.entries({m_1550_yor:'britain',m_1550_hor:'persia',m_ten:'native',m_hue:'seasia',m_fut:'africa',story_jessica:'britain',story_adrian:'lowlands',story_arslan:'ottoman'})){
     if(H.parentRegions({mother:id})[0]!==home)throw Error('부모 고장 '+id);
   }
   for(const [father,home] of Object.entries({drake:'britain',gutenberg:'germany',mercator:'lowlands',piri:'ottoman'})){
     if(H.parentRegions({father})[0]!==home)throw Error('아버지 고장 '+father);
   }
   const legacy={sex:'m',parentRegions:['persia'],portraitOptions:['v16','from_m_1550_hor','from_scheherazade','ottoman_pilot']};
   if(H.portraitPool(legacy).some(row=>row[0]==='ottoman_pilot')||H.portraitChoices(legacy)[3][0]!=='ottoman_pilot')throw Error('기존 일지 후보 보존');
   const mixed=H.portraitPool({sex:'m',parentRegions:['iberia','italy']});
   if(mixed.filter(x=>x[0]==='mate:giacomo').length!==1||new Set(mixed).size!==mixed.length)throw Error('혼합 지역 중복');
   const before=G.U.rng.state(), countsById={};
   const local={sex:'f',parentRegions:['iberia'],portraitChoice:'v1',artFamily:'from_m_1550_hs'};
   const allowed=H.portraitPool(local);
   if(allowed.length!==36||allowed.some(x=>x[0]==='from_m_1550_hs'))throw Error('다른 고장 전용 그림');
   for(const [id] of allowed)countsById[id]=0;
   for(let i=0;i<5000;i++)for(const [id] of H.portraitChoices({...local}))countsById[id]++;
   const frequencies=Object.values(countsById);
   const prob=4/allowed.length,delta=6*Math.sqrt(5000*prob*(1-prob));
   if(frequencies.some(n=>Math.abs(n-5000*prob)>delta)||G.U.rng.state()!==before)throw Error('후보 편중 또는 게임 난수 변경 '+JSON.stringify(countsById));
   const expected={PT:'iberia',ES:'iberia',FR:'france',EN:'britain',NL:'lowlands',OT:'ottoman',KR:'korea'};
   for(const [nation,region] of Object.entries(expected)){
     s.player.home=G.NATIONS[nation].home;
     const actual=H.parentRegions({sex:'m'});
     if(actual.join()!==region)throw Error([nation,region,actual].join(' / '));
   }
   s.player.home=G.NATIONS.PT.home;
   if(missing.length) throw Error('빈 그림 '+JSON.stringify(missing.slice(0,10)));
   const father=G.MATES.find(d=>d.g==='m' && d.style==='kr' && d.home==null);
   if (!father || !H.parentRegions({sex:'m',father:father.id}).includes('korea')) {
     const d=G.MATES.find(d=>d.g==='m' && (d.style==='kr'||G.CITY_DATA[d.home]?.style==='kr') && H.parentRegions({father:d.id}).includes('korea'));
     if(!d)throw Error('여성 제독의 자녀 고장');
   }
   const prior={sex:'f',parentRegions:['iberia','france','westeurope','italy'],artFamily:'from_m_lis',portraitChoice:'v5'};
   const first=H.portraitChoices(prior);
   s.player.home=G.NATIONS.KR.home;
   if(prior.parentRegions.join()!=='iberia'||H.portraitId(prior)!=='v5'||H.portraitChoices(prior).some((o,j)=>o!==first[j]))throw Error('이전 일지 고장·후보 복원');
   s.player.home=G.NATIONS.PT.home;
   const old={sex:'f',daughterPortrait:9,artFamily:'from_cinderella',born:{y:1500,m:3,d:4}};
   s.date={y:1510,m:3,d:4};
   if(!I.pick(H.chain(old,false)).endsWith('daughter_age10_v9')) throw Error('이전 일지');
   s.player.wife='m_1550_hs';s.player.surname='';s.player.kids=[];
   const k={sex:'m',name:'',unnamed:true,born:{...s.date},sk:{},lg:[],st:{str:60,int:60,mar:60,cha:60}};
   G.Family.registerBirth(k);
   const pool=H.portraitPool(k).map(x=>x[0]);
   if(k.parentRegions.join()!=='korea,iberia'||!pool.includes('v6')||!pool.includes('v1')||pool.includes('v12')||pool.includes('eng_log'))throw Error('부모 고장 '+JSON.stringify([k,pool]));
   if(k.portraitOptions.length!==4||new Set(k.portraitOptions).size!==4||k.portraitOptions.some(x=>!pool.includes(x)))throw Error('출생 후보');
   window.firstIds=k.portraitOptions.slice();
   window.naming=G.Family.chooseKidName(k);
   return {counts,players:players.length,mates:mates.length,keys:keys.size,regions,combinations,parents:k.parentRegions,draws:5000,min:Math.min(...frequencies),max:Math.max(...frequencies)};
  });
  const click=t=>p.locator('.choice:visible').filter({hasText:t}).first().click();
  async function photo(name){
   await p.waitForFunction(()=>!G.Img.busy() && [...document.querySelectorAll('.kid-look img')].every(im=>im.complete && im.naturalWidth>0));
   const missing=await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
   assert.deepEqual(missing,[]);
   await p.screenshot({path:path.join(out,name+'.png')});
  }
  await click('성장 초상 고르기');
  await p.waitForSelector('.kid-knee');
  const thumbs=()=>p.locator('.kid-look .choice-thumb').evaluateAll(images=>images.map(im=>im.src));
  const initial=await thumbs();
  assert.equal(await p.locator('.choice:visible').filter({hasText:'다시 뽑기'}).count(),0);
  await p.keyboard.press('Escape');
  await click('성장 초상 고르기');
  await p.waitForSelector('.kid-knee');
  assert.deepEqual(await thumbs(),initial);
  await photo('son');
  assert.equal(await p.locator('.kid-look').count(),4);
  const thumb=await p.locator('.kid-look .choice-thumb').first().getAttribute('src');
  await p.locator('.kid-look').first().click();
  await p.locator('.choice:visible').first().click();
  await p.evaluate(()=>window.naming);
  const saved=await p.evaluate(thumb=>{
   const I=G.Img,H=G.HomeLife,st=G.Game.state;
   const old=st.player.kids[0];
   if(!old.portraitChoice || I.src(I.pick(H.chain(old,false)))!==thumb || !G.State.save(2))throw Error('선택 저장');
   const s=G.Game.state=G.State.load(2),k=s.player.kids[0];
   s.date.y+=15;
   window.menu=H.kidMenu(k);
   return k.portraitChoice===old.portraitChoice && k.portraitOptions.join()===window.firstIds.join();
  },thumb);
  assert.ok(saved);
  await click('성장 초상 고르기');
  await photo('teen');
  assert.equal(await p.locator('.kid-looks .choice').count(),5);
  const teen=await thumbs();
  await p.setViewportSize({width:390,height:844});
  await p.waitForTimeout(300);
  await photo('narrow');
  await p.setViewportSize({width:960,height:540});
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.kid-look.selected').count(),1);
  await p.keyboard.press('Escape');
  await click('성장 초상 고르기');
  assert.deepEqual(await thumbs(),teen);
  await click('자동 배정');
  await click('성장 초상 고르기');
  assert.deepEqual(await thumbs(),teen);
  await p.keyboard.press('Escape');
  await p.locator('.choice:visible').filter({hasText:'성장 초상 고르기'}).waitFor();
  await p.keyboard.press('Escape');
  await p.evaluate(()=>window.menu);
  await p.evaluate(()=>{
    const s=G.Game.state,H=G.HomeLife,k=s.player.kids[0];
    if(k.portraitChoice || H.portraitId(k)!=='from_m_1550_hs')throw Error('첫 배정 복원');
    k.sex='f';k.parentRegions=['korea','japan'];k.portraitChoice='v9';
    k.portraitOptions=['player:soyoung','mate:jiknyeo','mate:ar_sayo','v9'];
    window.choice=H.chooseKidPortrait(k);
  });
  await p.waitForSelector('.kid-knee');
  await photo('daughter');
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('.kid-look')].every((el,i)=>{
    const k=G.Game.state.player.kids[0],I=G.Img,pair=I.childPair(k.sex,k.portraitOptions[i],15);
    return el.querySelector('.choice-thumb').getAttribute('src')===I.src(pair.img)&&el.querySelector('.kid-knee').getAttribute('src')===I.src(pair.half);
  })),true);
  assert.equal(await p.locator('.kid-looks .choice').count(),5);
  await p.keyboard.press('Escape');
  await p.evaluate(()=>window.choice);
  assert.equal(await p.evaluate(()=>G.Game.state.player.kids[0].portraitChoice),'v9');
  for(const id of ['player:soyoung','mate:jiknyeo']){
    await p.evaluate(()=>{window.choice=G.HomeLife.chooseKidPortrait(G.Game.state.player.kids[0]);});
    await p.locator('.kid-look').nth(id==='player:soyoung'?0:1).click();
    await p.evaluate(()=>window.choice);
    assert.equal(await p.evaluate(()=>{
      if(!G.State.save(2))throw Error('성장 초상 저장 실패');
      G.Game.state=G.State.load(2);
      return G.Game.state.player.kids[0].portraitChoice;
    }),id);
  }
  for(const stand of [true,false]){
   await p.evaluate(stand=>{
    const k=G.Game.state.player.kids[0];
    k.sex='m';k.portraitChoice='mate:sy_hwanggyu';G.Game.state.date.y=k.born.y+20;
    window.speech=G.UI.say('다음 항구까지 제가 키를 잡아 볼게요.',{...G.HomeLife.speaker(k),noStand:!stand});
   },stand);
   await p.waitForSelector(stand?'.dlg-actor.active.tall':'.dlg .pframe canvas');
   await p.waitForTimeout(await p.evaluate(()=>G.FX.dialogPanel.advanceMs+100));
   await photo(stand?'dialog-knee':'dialog-face');
   await p.locator('.dlg').click();
   await p.locator('.dlg').waitFor({state:'detached'});
   await p.evaluate(()=>window.speech);
  }
  const succession=await p.evaluate(async()=>{
   const s=G.Game.state,I=G.Img,H=G.HomeLife,k=s.player.kids[0];
   k.sex='m';k.portraitChoice='mate:sy_hwanggyu';s.date.y=k.born.y+20;
   const sister={...k,sex:'f',name:'동생',portraitChoice:'player:soyoung'};
   s.player.kids.push(sister);
   G.UI.say=G.UI.alert=G.UI.toast=G.UI.fade=async()=>{};
   G.UI.confirm=async()=>true;G.UI.ask=G.UI.choose=async(t,o)=>o[0].value;
   G.Game.go=G.Game.refreshHud=G.State.save=()=>{};G.BALANCE.oldGuard.kinChance=0;
   await G.Family.succeed(k);
   const d=G.Siblings.makeDef(sister);G.Siblings.apply();
   for(const stage of [20,30,40,70]){
    s.date.y=k.born.y+stage;
    const heir=G.StoryArt.matePair('sy_hwanggyu',stage),model={look:'soyoung'};
    const face=I.pick(I.chain.heroPortrait(model,stage)),half=I.pick(I.chain.heroHalf(model,stage));
    const got=[I.pick(G.Art.portraitKeys(s.player.portrait)),I.pick(I.chain.heroHalf()),I.pick(G.Art.portraitKeys(G.Art.mateSpec(d.id))),I.pick(I.chain.mateHalf(d.id))];
    if(got.join()!==[heir.img,heir.half,face,half].join())throw Error('계승 '+stage+JSON.stringify(got));
   }
   // 이전 일지는 항해사가 된 동생의 번호와 영입 당시 무릎상을 따로 담았다.
   delete d.portraitId;d.portraitVariant=9;
   const older=I.childPortrait('f','v9',70,false);
   if(I.pick(I.chain.mate(d.id))!==older || I.pick(I.chain.mateHalf(d.id))!==older+'_half')throw Error('옛 동생 초상');
   return s.player.heir;
  });
  await p.unrouteAll();
  await p.goto(pathToFileURL(path.join(root,'art_sources/children-20261215/index.html')).href,{waitUntil:'domcontentloaded',timeout:90000});
  for(const [sex,total,players,mates] of [['m',85,22,20],['f',95,19,26]]){
    await p.locator('[data-sex="'+sex+'"]').click();
    for(const [value,n] of [['',total],['player',players],['mate',mates]]){
      await p.selectOption('#source',value);
      assert.equal(await p.locator('article').count(),n);
      assert.equal(await p.locator('.cell img').count(),n*14);
    }
    await p.selectOption('#source','');
  }
  await p.selectOption('#area','japan');
  await p.selectOption('#source','mate');
  assert.equal(await p.locator('article').count(),2);
  await p.locator('.cell').first().click();
  await p.locator('dialog[open]').waitFor();
  await p.locator('dialog img').evaluateAll(images=>Promise.all(images.map(im=>im.decode())));
  await p.keyboard.press('Escape');
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({...report,succession,errors},null,2));
  console.log(JSON.stringify({...report,succession,errors}));
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
