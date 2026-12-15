/* 옛 저장의 자녀 초상을 어머니의 그림 설정에 맞추고 성장 뒤에도 유지한다. */
'use strict';
const assert=require('assert'),path=require('path'),{pathToFileURL}=require('url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errors=[];
 try{
  const p=await browser.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({contentType:'text/css',body:''}));
  await p.goto(process.env.WEB_BASE?new URL('index.html',process.env.WEB_BASE).href:pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.G&&G.HomeLife&&G.Game.sceneName==='title',null,{timeout:120000});
  const rows=await p.evaluate(()=>{
   const s=G.State.newGame({name:'초상 시험',nation:'PT',job:'explorer',age:35,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'}),H=G.HomeLife,out=[];
   s.date={y:1520,m:6,d:1};
   for(const mother of ['snow_white','cinderella','sleeping_beauty','little_mermaid']){
    for(let n=0;n<20;n++){
     const k={name:'딸'+n,sex:'f',mother,born:{y:1500,m:1,d:n+1},portraitVariant:3};
     s.player.kids=[{name:'언니',sex:'f',mother,born:{y:1498,m:1,d:1}},k];
     const variant=H.variant(k),again=H.variant(JSON.parse(JSON.stringify(k))),key=G.Img.pick(H.chain(k,false));
     out.push({mother,variant,again,folder:k.lookFolder||'',key});
    }
   }
   const preserved={name:'딸',sex:'f',mother:'snow_white',portraitVariant:2,born:{y:1500,m:1,d:1}};
   out.push({preserved:H.variant(preserved)});
   return out;
  });
  for(const r of rows.filter(r=>r.mother)){
   const want={snow_white:2,cinderella:5,sleeping_beauty:5,little_mermaid:1}[r.mother];assert.equal(r.variant,want,r.mother);assert.equal(r.again,r.variant);assert(r.key&&r.key.includes('_age20_v'+want),'성년 초상 '+JSON.stringify(r));
  }
  assert.equal(rows.at(-1).preserved,2);
  const loaded=await p.evaluate(async()=>{
   const s=G.Game.state, H=G.HomeLife, I=G.Img;
   s.player.wife='rapunzel';
   let count=0;
   for(const mother of ['rapunzel','cathy','m_lis','m_1550_hs','m_1550_hor']){
    for(const sex of ['m','f']){
     const child={name:'첫아이',sex,born:{y:1500,m:1,d:1}};
     if(mother!==s.player.wife) child.mother=mother;
     const sibling={...child,name:'둘째',born:{y:1501,m:1,d:1}};
     s.player.kids=[child,sibling];
     for(const age of [10,20]){
      s.date={y:1500+age,m:6,d:1};
      const speaker=H.speaker(child);
      for(const half of [false,true]){
       const key='portraits/family/from_'+mother+'/'+(sex==='f'?'daughter':'son')+'_age'+age+(half?'_half':'');
       const picked=I.pick(half?speaker.half:G.Art.portraitKeys(speaker.portrait));
       if(picked!==key) throw Error('자녀 대화 그림: '+key+' / '+picked);
       const image=await I.load(key);
       if(!image||image.naturalWidth!==(half?1024:512)||image.naturalHeight!==(half?1536:512)) throw Error('자녀 그림 크기: '+key);
       if(!G.PORTRAIT_FACES[key]) throw Error('얼굴 위치: '+key);
       if(age===20){
        const player={generation:2,heir:{sex,artFamily:H.portraitFamily(child)}};
        if(I.pick(I.heirChain(player,half,age))!==key) throw Error('후계자 그림: '+key);
       }
       count++;
      }
     }
     s.date.y=1521;
     if(I.pick(H.chain(sibling,false)).includes('/from_')) throw Error('같은 성별의 둘째 그림: '+mother);
    }
   }
   return count;
  });
  assert.equal(loaded,40);
  const births=await p.evaluate(async()=>{
   const s=G.Game.state, W=G.Wives, F=G.Family, H=G.HomeLife, I=G.Img;
   const mothers=['cinderella','snow_white','sleeping_beauty','little_mermaid','elizaveta','scheherazade','w_morgan','w_circe','w_medea','w_bellezza'];
   const assets=new Set();
   let count=0;
   G.BALANCE.family.twins=0;
   for(const mother of mothers){
    const mate=G.MATE[mother];
    if(!mate||mate.g!=='f'||mate.old) throw Error('어머니 정보: '+mother);
    const witch=(G.WITCHES||[]).find(w=>w.id===mother);
    const bornYear=witch?witch.y[0]+3:1520;
    for(const main of [true,false]){
     s.date={y:bornYear,m:6,d:1};
     s.momAge={};
     s.player.kids=[];s.player.preg=null;
     s.player.wife=main?mother:'rapunzel';
     const second={id:mother,kind:'mate',city:s.player.home,house:true};
     s.player.wives2=main?[]:[second];
     const parent=main?s.player:second, key=main?'main':mother;
     if(F.momAge(mother)>45) throw Error('출산 나이: '+mother);
     for(const sex of ['m','f']){
      s.date={y:bornYear,m:6,d:1};
      if(!W.sexesOpen(key).includes(sex)) throw Error('임신 조건: '+mother+' '+sex);
      let preg;
      for(let i=0;i<128;i++){preg=W.newPreg(key,s.day,1);if(preg.sex===sex)break;}
      if(preg.sex!==sex||preg.gen.mom!==mother) throw Error('부모·성별 결정: '+mother+' '+sex);
      parent.preg=preg;s.day++;
      if(main) F.daily(); else W.daily();
      const newborn=s.player.kids[s.player.kids.length-1];
      if(parent.preg||newborn.sex!==sex||newborn.artFamily!=='from_'+mother) throw Error('출산 연결: '+mother+' '+sex);
      s.player.kids=JSON.parse(JSON.stringify(s.player.kids));
      const child=s.player.kids[s.player.kids.length-1];
      F.setKidName(child,sex==='f'?'별':'솔');
      for(const age of [10,20]){
       s.date.y=bornYear+age;
       const speaker=H.speaker(child);
       for(const half of [false,true]){
        const expected='portraits/family/from_'+mother+'/'+(sex==='f'?'daughter':'son')+'_age'+age+(half?'_half':'');
        const actual=I.pick(half?speaker.half:G.Art.portraitKeys(speaker.portrait));
        if(actual!==expected) throw Error('출생한 아이 그림: '+expected+' / '+actual);
        const im=await I.load(actual);
        if(!im||im.naturalWidth!==(half?1024:512)||im.naturalHeight!==(half?1536:512)||!G.PORTRAIT_FACES[actual]) throw Error('그림 크기·얼굴 위치: '+actual);
        if(age===20&&I.pick(I.heirChain({generation:2,heir:{sex,artFamily:child.artFamily}},half,age))!==expected) throw Error('후계자 그림: '+actual);
        assets.add(actual);
       }
      }
      count++;
     }
    }
   }
   return {count,assets:assets.size};
  });
  assert.deepEqual(births,{count:40,assets:80});
  // 전용 어머니 초상이 없는 출생 순번에서 네 성장 초상을 실제로 배정받는다.
  const growth = await p.evaluate(async () => {
   const s = G.Game.state, H = G.HomeLife, F = G.Family, I = G.Img, found = {};
   for (const mother of ['cinderella', 'm_lis', 'm_1550_hs']) {
    s.player.wife = mother;
    for (let day = 1; day <= 28; day++) {
     s.player.kids = [{sex:'f', name:'언니', mother, born:{y:1555,m:2,d:1}}];
     s.date = {y:1560,m:3,d:day};
     s.player.preg = G.Wives.newPreg('main', s.day, 1);
     s.player.preg.sex = 'f';
     s.day++;
     F.daily();
     const child = s.player.kids[1];
     if (!child || child.sex !== 'f') throw Error('둘째 딸 출산');
     F.setKidName(child, '별');
     if (child.portraitVariant >= 6) found[child.portraitVariant] = JSON.parse(JSON.stringify(child));
    }
   }
   const checked = new Set();
   for (const [variant, child] of Object.entries(found)) {
    s.player.kids = [child];
    const heir = {generation:2, heir:{sex:'f', variant:+variant, artFamily:child.artFamily}};
    for (const [age, stage] of [[5,5],[7,5],[8,10],[12,10],[13,15],[19,15],[20,20],[29,20],[30,30],[39,30],[40,40],[69,40],[70,70]]) {
     s.date = {y:child.born.y + age, m:3, d:child.born.d};
     const sp = H.speaker(child);
     for (const half of [false,true]) {
      const want = 'portraits/family/daughter_age' + stage + '_v' + variant + (half ? '_half' : '');
      const actual = I.pick(half ? sp.half : G.Art.portraitKeys(sp.portrait));
      const captain = I.pick(half ? I.chain.heroHalf(heir,age) : I.chain.heroPortrait(heir,age));
      if (actual !== want || captain !== want) throw Error([age, want, actual, captain].join(' / '));
      if (checked.has(want)) continue;
      const im = await I.load(want);
      if (!im || im.naturalWidth !== (half ? 1024 : 512) || im.naturalHeight !== (half ? 1536 : 512) || !G.PORTRAIT_FACES[want]) throw Error(want);
      checked.add(want);
     }
    }
   }
   const child = found[9];
   if (!child) throw Error('한복 성장 초상 출생 누락');
   s.date = {y:child.born.y+20,m:3,d:child.born.d};
   const sister = G.Siblings.makeDef(child);
   G.Siblings.apply();
   s.date.y += 50;
   const elderKey = 'portraits/family/daughter_age70_v9';
   const sisterFace = I.pick(G.Art.portraitKeys(G.Art.mateSpec(sister.id))), sisterHalf = I.pick(I.chain.mateHalf(sister.id));
   if (sisterFace !== elderKey || sisterHalf !== elderKey+'_half') throw Error('동생 항해사의 노년 초상 '+JSON.stringify([sisterFace,sisterHalf,sister.id,sister.portraitVariant,sister.born,I.chain.mate(sister.id)]));
   window.growthSpeaker = H.speaker(child);
   return checked.size;
  });
  assert.equal(growth, 56);
  for (const stand of [true,false]) {
   await p.evaluate(stand => { window.growthSpeech = G.UI.say('잘 다녀왔어요.', {...window.growthSpeaker, noStand:!stand}); }, stand);
   await p.waitForSelector(stand ? '.dlg-actor.active.tall' : '.dlg .pframe canvas');
   await p.waitForFunction(() => !G.Img.busy());
   await p.waitForTimeout(await p.evaluate(() => G.FX.dialogPanel.advanceMs + 50));
   await p.locator('.dlg').click();
   await p.locator('.dlg').waitFor({state:'detached',timeout:5000});
   await p.evaluate(() => window.growthSpeech);
  }
  // 별채에서 태어난 첫딸의 이름 창과 자택 메뉴를 실제로 눌러 선택·복원을 확인한다.
  await p.evaluate(() => {
   const s = G.Game.state, W = G.Wives;
   s.date = {y:1520,m:6,d:1};
   s.player.surname = ''; s.player.kids = []; s.player.preg = null; s.player.wife = 'rapunzel';
   const wife = {id:'cinderella',kind:'mate',house:true,city:s.player.home};
   s.player.wives2 = [wife];
   wife.preg = W.newPreg(wife.id, s.day, 1); wife.preg.sex = 'f'; s.day++;
   W.daily();
   const k = s.player.kids[0];
   if (!k || k.sex !== 'f' || k.artFamily !== 'from_cinderella') throw Error('별채 첫딸 출산');
   window.naming = G.Family.chooseKidName(k);
  });
  const choose = label => p.locator('.choice:visible').filter({hasText:label}).click();
  await choose('성장 초상 고르기');
  await p.waitForFunction(() => {
   const pics = [...document.querySelectorAll('.choices .choice-thumb')];
   return pics.length === 4 && pics.every(im => im.complete && im.naturalWidth >= 448);
  });
  assert.equal(await p.locator('.choice:visible').filter({hasText:'꽃수 한복'}).count(),0);
  const firstThumb = await p.locator('.kid-look .choice-thumb').first().getAttribute('src');
  await p.locator('.kid-look').first().click();
  await p.locator('.choice:visible').first().click();
  await p.evaluate(() => window.naming);
  const reloaded = await p.evaluate(() => {
   const s = G.Game.state, k = s.player.kids[0];
   if (k.unnamed || !k.name || !G.State.save(1)) throw Error('이름 또는 일지 저장');
   const saved = G.State.load(1); G.Game.state = saved;
   saved.date.y += 10;
   const child = saved.player.kids[0], sp = G.HomeLife.speaker(child);
   window.homeMenu = G.HomeLife.kidMenu(child);
   return [child.name === k.name, G.Img.pick(G.Art.portraitKeys(sp.portrait)), G.Img.pick(sp.half)];
  });
  const base = 'portraits/family/';
  const expected = await p.evaluate(src => {
   const k = G.Game.state.player.kids[0], I = G.Img;
   if (!k.portraitChoice || I.src(I.childPortrait('f', k.portraitChoice, 5, false)) !== src) throw Error('고른 모습 저장');
   return I.childPortrait('f', k.portraitChoice, 10, false);
  }, firstThumb);
  assert.deepEqual(reloaded,[true,expected,expected+'_half']);
  await choose('성장 초상 고르기');
  const next = p.locator('.kid-look:not(.selected)').first(), second = await next.innerText();
  await next.click();
  await choose('성장 초상 고르기');
  await p.keyboard.press('Escape');
  await choose('성장 초상 고르기');
  assert.match(await p.locator('.choice:visible').filter({hasText:second}).innerText(), /선택 중/);
  await choose('자동 배정');
  await p.locator('.choice:visible').filter({hasText:'성장 초상 고르기'}).waitFor();
  await p.keyboard.press('Escape');
  await p.evaluate(() => window.homeMenu);
  assert.deepEqual(await p.evaluate(() => {
   const k = G.Game.state.player.kids[0];
   return [G.Img.pick(G.HomeLife.chain(k,false)), G.Img.pick(G.HomeLife.chain(k,true))];
  }), [base+'from_cinderella/daughter_age10',base+'from_cinderella/daughter_age10_half']);
  const twins = await p.evaluate(() => {
   const s = G.Game.state, I = G.Img, H = G.HomeLife;
   const mother = G.MAIDS.find(m => {
    const look = H.personLook(m.id);
    return look && look.skin.includes('white') && look.hair.includes('brown') && !look.hair.includes('blond') &&
      !I.familyPortrait('from_'+m.id,'f',10,false);
   });
   s.player.wife = mother.id; s.player.kids = []; s.player.wives2 = [];
   G.BALANCE.family.twins = 1;
   s.player.preg = G.Wives.newPreg('main',s.day,1); s.player.preg.sex = 'f'; s.day++;
   G.Family.daily();
   return s.player.kids.map(k => I.pick(H.chain(k,true))).sort();
  });
  assert.deepEqual(twins, [base+'daughter_age5_v7_half',base+'daughter_age5_v8_half']);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({migrated:rows.length-1,compatiblePreserved:true,familyPortraits:loaded,fairyBirths:births,growthPortraits:growth,portraitChoiceSaved:true,errors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
