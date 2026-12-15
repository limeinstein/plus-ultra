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
  await p.goto(pathToFileURL(path.join(root,'index.html')).href);
  await p.waitForFunction(()=>window.G && G.Game.sceneName==='title',null,{timeout:90000});
  const report = await p.evaluate(() => {
   const I=G.Img,H=G.HomeLife,L=G.KID_LOOK,S=G.State;
   const s=S.newGame({name:'초상 시험',nation:'PT',job:'explorer',age:35,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
   s.settings.res=0.35;
   const ages=[[0,5],[7,5],[8,10],[12,10],[13,15],[19,15],[20,20],[29,20],[30,30],[39,30],[40,40],[69,40],[70,70],[82,70]];
   const counts={}, regions={}, missing=[], keys=new Set();
   for(const sex of ['m','f']){
    const all=L.portraits[sex].concat(L.families);
    if(new Set(all.map(x=>x[0])).size!==all.length)throw Error('같은 번호');
    counts[sex]=all.length;
    for(const [id] of all){
     const k={sex,portraitChoice:id,born:{y:1500,m:3,d:4},name:'솔',sk:{},lg:[],st:{}};
     s.player.kids=[k];
     const heir={generation:2,heir:{sex,portraitId:id,artFamily:'from_cathy',variant:2}};
     for(const [age,stage] of ages){
      s.date={y:1500+age,m:3,d:4};
      const face=I.childPortrait(sex,id,stage,false);
      if(!face){missing.push([sex,id,stage]);continue;}
      if(!G.PORTRAIT_FACES[face] || !G.PORTRAIT_FACES[face+'_half'])throw Error('눈·입 위치 누락 '+face);
      keys.add(face);
      const sp=H.speaker(k);
      const actual=[I.pick(G.Art.portraitKeys(sp.portrait)),I.pick(sp.half),I.pick(I.chain.heroPortrait(heir,age)),I.pick(I.chain.heroHalf(heir,age))];
      if(actual.some((x,i)=>x!==face+(i%2?'_half':'')))throw Error([age,face,actual].join(' / '));
     }
    }
    for(const region of Object.keys(L.region)){
     const k={sex,parentRegions:[region],artFamily:''}, pool=H.portraitPool(k);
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
   }
   if(regions.iberia.f!==20)throw Error('이베리아 딸 후보 수');
   const before=G.U.rng.state(), countsById={};
   const local={sex:'f',parentRegions:['iberia'],portraitChoice:'v1',artFamily:'from_m_1550_hs'};
   const allowed=H.portraitPool(local);
   if(allowed.length!==20||allowed.some(x=>x[0]==='from_m_1550_hs'))throw Error('다른 고장 전용 그림');
   for(const [id] of allowed)countsById[id]=0;
   for(let i=0;i<5000;i++)for(const [id] of H.portraitChoices({...local}))countsById[id]++;
   const frequencies=Object.values(countsById);
   if(frequencies.some(n=>n<700||n>1300)||G.U.rng.state()!==before)throw Error('후보 편중 또는 게임 난수 변경 '+JSON.stringify(countsById));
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
   return {counts,keys:keys.size,regions,parents:k.parentRegions,draws:5000,min:Math.min(...frequencies),max:Math.max(...frequencies)};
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
    k.sex='f';k.parentRegions=['korea'];k.portraitChoice='v9';delete k.portraitOptions;
    window.choice=H.chooseKidPortrait(k);
  });
  await p.waitForSelector('.kid-knee');
  await photo('daughter');
  assert.equal(await p.locator('.kid-looks .choice').count(),5);
  await p.keyboard.press('Escape');
  await p.evaluate(()=>window.choice);
  for(const stand of [true,false]){
   await p.evaluate(stand=>{
    const k=G.Game.state.player.kids[0];
    if(k.portraitChoice!=='v9')throw Error('선택 취소 뒤 외형 변경');
    k.sex='m';k.portraitChoice='v9';G.Game.state.date.y=k.born.y+20;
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
   k.sex='m';k.portraitChoice='v6';s.date.y=k.born.y+20;
   const sister={...k,sex:'f',name:'동생',portraitChoice:'korea'};
   s.player.kids.push(sister);
   G.UI.say=G.UI.alert=G.UI.toast=G.UI.fade=async()=>{};
   G.UI.confirm=async()=>true;G.UI.ask=G.UI.choose=async(t,o)=>o[0].value;
   G.Game.go=G.Game.refreshHud=G.State.save=()=>{};G.BALANCE.oldGuard.kinChance=0;
   await G.Family.succeed(k);
   const d=G.Siblings.makeDef(sister);G.Siblings.apply();
   for(const stage of [20,30,40,70]){
    s.date.y=k.born.y+stage;
    const heir=I.childPortrait('m','v6',stage,false),sib=I.childPortrait('f','korea',stage,false);
    const got=[I.pick(G.Art.portraitKeys(s.player.portrait)),I.pick(I.chain.heroHalf()),I.pick(G.Art.portraitKeys(G.Art.mateSpec(d.id))),I.pick(I.chain.mateHalf(d.id))];
    if(got.join()!==[heir,heir+'_half',sib,sib+'_half'].join())throw Error('계승 '+stage+JSON.stringify(got));
   }
   // 이전 일지는 항해사가 된 동생의 번호와 영입 당시 무릎상을 따로 담았다.
   delete d.portraitId;d.portraitVariant=9;
   const older=I.childPortrait('f','v9',70,false);
   if(I.pick(I.chain.mate(d.id))!==older || I.pick(I.chain.mateHalf(d.id))!==older+'_half')throw Error('옛 동생 초상');
   return s.player.heir;
  });
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({...report,succession,errors},null,2));
  console.log(JSON.stringify({...report,succession,errors}));
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
