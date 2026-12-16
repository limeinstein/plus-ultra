/* 일반 제독 만들기 → 이야기 주인공 → 성장 모습 → 시작·일지 복원을 파일판에서 확인한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..'), out = process.env.SHOT_DIR || path.join(root, 'artifacts/story-heroes-20261215');
const cast = {navigator_white:'photo',jessica:'jhook',soyoung:'song',arslan:'arslan',adrian:'gold'};
fs.mkdirSync(out, {recursive:true});

(async () => {
  const browser = await chromium.launch({
    executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=swiftshader','--allow-file-access-from-files']
  });
  const errors = [], report = {};
  try {
    const p = await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:2,locale:'ko-KR'});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({contentType:'text/css',body:''}));
    async function photo(name) {
      await p.waitForFunction(()=>!G.Img.busy());
      const missing = await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
      assert.deepEqual(missing,[]);
      await p.screenshot({path:path.join(out,name+'.png')});
    }
    await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(()=>window.G?.Game?.sceneName==='title',null,{timeout:120000});
    await p.evaluate(async ()=>{
      await G.Game.ensureGeo();
      G.UI.confirm=async()=>true;
      // 도시 진입 직전에서 멈춰 시험 일지가 사용자의 슬롯에 기록되지 않게 한다.
      G.Game.launch=async()=>{window.launched=true;};
    });
    const old = 'admiral armored_navigator army_officer battle_vanguard blackcoat_captain casanova charismatic_admiral ganghui hat_spinner muscle_swordsman navigator_white noble_scholar sea_dog sky_adventurer eng_log joseon_courier lisboa_pilot ottoman_pilot ste_marie_log voc_pilot'.split(' ');
    const original = await p.evaluate(()=>G.Img.heroFaces('m').map((k,i)=>G.Img.heroLook({portrait:{seed:'player'+i+'PT'}})));
    assert.deepEqual(original,[...old,'arslan','adrian']);
    for (const [id,mode] of Object.entries(cast)) {
      await p.evaluate(()=>{window.launched=false;G.Game.go('create');});
      await p.locator('#faceall').click();
      const cards = p.locator('.create-face-card:visible');
      assert.equal(await cards.count(),41);
      for(const [filter,count] of [['m',22],['f',19],['all',41],['story',5]]) {
        await p.locator('.create-face-tabs [data-sex="'+filter+'"]').click();
        assert.equal(await cards.count(),count);
      }
      assert.deepEqual((await cards.evaluateAll(els=>els.map(e=>e.dataset.look))).sort(),Object.keys(cast).sort());
      const card = p.locator('.create-face-card[data-look="'+id+'"]');
      const hero = await p.evaluate(mode=>G.STORY_MODES.find(x=>x.id===mode).hero,mode);
      assert((await card.innerText()).includes(hero));
      if (id==='navigator_white') await photo('choices');
      await card.click();
      for (const age of [18,20,40,19]) {
        await p.locator('#age').fill(String(age));
        await p.locator('#age').dispatchEvent('change');
        const keys = await p.evaluate(({id,age})=>[G.Scenes.create.playerSpec().img[0],G.Img.chain.heroPortrait({look:id},age)[0]],{id,age});
        assert.equal(keys[0],keys[1]);
      }
      await p.locator('#lookgrowth').click();
      await p.waitForFunction(()=>{
        const images=[...document.querySelectorAll('.create-growth-gallery img')];
        return images.length===10 && images.every(im=>im.complete && im.naturalWidth);
      });
      const images = await p.locator('.create-growth-gallery img').evaluateAll(els=>els.map(im=>im.src));
      assert.equal(new Set(images).size,10);
      await photo(id);
      await p.keyboard.press('Escape');
      await p.locator('#go').click();
      await p.waitForFunction(()=>window.launched);
      report[id]=await p.evaluate(({id,mode})=>{
        const I=G.Img, K=I.chain;
        const saved=G.State.serialize(), s=G.Game.state=G.State.deserialize(saved), hero=s.player;
        const check=(ok,msg)=>{if (!ok) throw Error(id+' '+msg);};
        check(hero.look===id && hero.g===I.heroLookSex(id) && G.R.age()===19,'선택과 복원');
        check(!s.story&&!s.jhook&&!s.song&&!s.arslan&&!s.gold,'일반 모드');
        const motion=id==='adrian'?'blackcoat_captain':id;
        check(I.heroMotionLook()===motion && I.pick(K.heroDuel())==='duel/fighters/'+motion,'동작');
        const rows=[];
        for (const [age,stage] of [[5,'child'],[14,'child'],[15,'teen'],[19,'teen'],[20,'young'],[39,'young'],[40,'middle'],[69,'middle'],[70,'elderly'],[92,'elderly']]) {
          s.date={...hero.born,y:hero.born.y+age};
          check(G.R.age()===age && I.heroAgeStage()===stage,'나이 '+age);
          const face=I.pick(G.Art.portraitKeys(hero.portrait)),half=I.pick(K.heroHalf());
          check(face===K.heroPortrait()[0] && half===K.heroHalf()[0] && face && half,'첫 그림 '+age);
          const f=G.PORTRAIT_LAYOUT[face], a=G.PORTRAIT_FACES[half];
          check(a && (!f || I.has(f.source)),'초상 정보 '+age);
          if(age<20) check(face==='portraits/story-player/'+id+'_'+stage && half===face+'_half','성장 그림 '+age);
          rows.push([age,face,half]);
        }
        check(new Set(rows.map(r=>r[1])).size===5 && new Set(rows.map(r=>r[2])).size===5,'다섯 시기');
        if(id==='arslan'||id==='adrian'){
          const art=new Set();
          for(const stage of [5,10,15,20,30,40,70])for(const half of [false,true]){
            const key=I.childPortrait('m',id,stage,half);
            check(key&&G.PORTRAIT_FACES[key],'가족 초상 '+stage);
            art.add(I.file(key));
          }
          check(art.size===14,'가족 그림 구분');
        }
        const sel=G.STORY_MODES.find(m=>m.id===mode);
        const startAge={photo:22,jhook:20,song:18,arslan:18,gold:22}[mode];
        if(id==='arslan'){
          s.arslan={beats:{}}; hero.look='casanova';
          for(const age of [17,18,19,20,40,70]){
            const key='portraits/story-player/arslan'+(age<18?'_teen':age>=70?'_elderly':age>=40?'_thirties':'');
            check(I.pick(K.heroPortrait(hero,age))===key && I.pick(K.heroHalf(hero,age))===key+'_half','본편 초상 '+age);
          }
          check(I.pick(K.heroPortrait({look:id},18))==='portraits/story-player/arslan_teen','일반 열여덟 살 미리보기');
        }
        check(K.heroPortrait(hero,startAge)[0]===sel.face && K.heroHalf(hero,startAge)[0]===sel.half,'이야기 선택과 첫 장면');
        if(id==='arslan'){
          s.arslan.beats.a4_crown=1;
          for (const [beat,outfit] of [['','crown'],['f_rome','cardinal']]){
            G.Arslan.currentBeat=beat;
            for (const [age,tail] of [[20,''],[40,'_thirties'],[70,'_elderly']]) {
              const key='portraits/story-player/arslan_'+outfit+tail;
              check(I.pick(K.heroPortrait(hero,age))===key && I.pick(K.heroHalf(hero,age))===key+'_half',key);
              check(I.pick(K.heroPortrait({look:id},age))==='portraits/story-player/arslan'+tail,'일반 미리보기 분리');
            }
          }
          G.Arslan.currentBeat=null; delete s.arslan;
        }
        G.Game.state=G.State.deserialize(saved);
        return rows;
      },{id,mode});
      console.log(hero,'선택·성장·일지 통과');
    }
    await p.evaluate(()=>{
      const hero=G.Game.state.player;
      G.UI.say('새 항로를 장부에 적어 두자.',{name:hero.name,rigId:'player',portrait:hero.portrait,half:G.Img.chain.heroHalf()});
    });
    await p.waitForSelector('.dlg-actor.tall .rig-fallback');
    await p.waitForFunction(()=>[...document.querySelectorAll('.dlg-actor.tall .rig-fallback')].some(im=>im.complete && im.naturalWidth && im.src.includes('adrian_teen_half')));
    await photo('dialog');
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'choices.json'),JSON.stringify({report,errors},null,2));
    console.log('일반 41명, 주인공 5명, 나이 경계 50건, 옛 번호, 가족, 특수 복장과 대화, 누락·페이지·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
