/* 지역 복식 제독의 성장 화면과 대표 동작이 파일판에서 실제로 표시되는지 확인한다. */
'use strict';
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const { pathToFileURL } = require('url');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const onlyPortraits = process.argv.includes('--portraits');

(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const page = await browser.newPage({viewport: {width: 960, height: 540}});
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT,'index.html')).href, {waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.G && G.Game && G.Game.sceneName === 'title',null,{timeout:120000});
    await page.evaluate(()=>{ G.UI.fade=async fn=>fn(); G.Game.go('create'); });
    await page.locator('#faceall').click();
    const ids = await page.evaluate(()=>Object.keys(G.Img.REGIONAL_HERO_NAMES));
    assert.equal(ids.length,10);
    for (const id of ids) assert.equal(await page.locator('button[data-look="'+id+'"].create-face-card').count(),1);
    await page.locator('.create-face-card[data-look="tortuga_f"]').click();
    await page.locator('#lookgrowth').click();
    await page.waitForFunction(()=> {
      const pics=[...document.querySelectorAll('.create-growth-gallery img')];
      return pics.length===10 && pics.every(im=>im.complete && im.naturalWidth);
    },null,{timeout:60000});
    const gallery=await page.locator('.create-growth-gallery img').evaluateAll(els=>els.map(im=>[im.naturalWidth,im.naturalHeight]));
    assert.deepEqual(gallery,Array.from({length:5},()=>[[512,512],[1024,1536]]).flat());
    await page.evaluate(async ids=>{
      const ages=[5,14,15,19,20,39,40,69,70,91];
      const ref=G.PORTRAIT_FACES['portraits/player/ganghui'];
      const eyeY=f=>(f.eyes[1]+f.eyes[3])/2;
      const centerX=f=>(f.eyes[0]+f.eyes[2]+2*f.mouth[0])/4;
      for (const id of ids) {
        const [height,eyes,center]=id==='castilla_f' ? [.34,.328,.53] : [ref.box[3],eyeY(ref),centerX(ref)];
        const expected=['child','child','teen','teen','young','young','middle','middle','elderly','elderly'];
        for (let i=0;i<ages.length;i++) {
          const p={look:id},age=ages[i],stage=G.Img.heroAgeStage(p,age);
          if(stage!==expected[i]) throw Error(id+' '+age+'세 단계 '+stage);
          for (const [fn,w,h] of [[G.Img.chain.heroPortrait,512,512],[G.Img.chain.heroHalf,1024,1536]]) {
            const chain=fn(p,age),key=G.Img.pick(chain);
            if(key!==chain[0] || !G.PORTRAIT_FACES[key]) throw Error('초상 연결 '+key);
            const im=await G.Img.load(key);
            if(!im || im.naturalWidth!==w || im.naturalHeight!==h) throw Error('초상 파일 '+key);
            if(fn===G.Img.chain.heroPortrait) {
              const face=G.PORTRAIT_FACES[key], scale=face.box[3]/height;
              // 높은 모자는 가슴 아래 경계를 고정하고 넓혀 담으므로 그만큼 눈이 아래로 간다.
              const expectedEyeY=1-(1-eyes)*scale;
              if(scale<.9 || scale>1.002 || Math.abs(eyeY(face)-expectedEyeY)>.003 ||
                  Math.abs(centerX(face)-center)>.002) throw Error('제독 얼굴 구도가 다름 '+key);
            }
          }
        }
      }
      if(G.Img.heroAgeStage({look:'admiral'},18)!=='young') throw Error('기존 외형의 나이 기준');
      const previous=G.Img.list('portraits/player/').map(k=>k.split('/').pop()).filter(id=>
        !G.Img.REGIONAL_HERO_NAMES[id] && G.Img.heroLookSex(id)==='m' && G.Img.has('portraits/player-aged/'+id));
      previous.forEach((id,i)=>{
        if(G.Img.heroLook({portrait:{seed:'player'+i+'PT'}})!==id) throw Error('옛 저장의 외형 번호 '+i);
      });
    },ids);
    console.log('제독 선택 10명, 성장 미리보기, 나이 경계 100개와 얼굴·무릎 파일 100장 통과');
    if (!onlyPortraits) {
      await page.evaluate(async()=>{
        await G.Game.ensureGeo();
        const sk={};G.SKILLS.forEach(x=>sk[x.id]=2);
        const s=G.Game.state=G.State.newGame({name:'제독 동작 검사',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},st:{str:75,int:70,mar:70,cha:70},sk,lg:G.LANGS.map(()=>3),diff:'normal'});
        s.settings.res=.35;s.settings.music=0;s.settings.sound=0;s.settings.autosave=false;s.flags.prologue=true;
        G.State.save=()=>{};G.Scenes.city.prologue=async()=>{};G.Loader.hide();
        document.querySelector('#boot-loader')?.remove();
      });
      for (const id of ids) {
        await page.evaluate(id=>{
          G.Town.close();
          const p=G.Game.state.player;p.look=id;p.g=G.Img.heroLookSex(id);p.portrait={img:['portraits/player/'+id],g:p.g};
          G.Game.go('city',{cityId:0});
        },id);
        await page.waitForFunction(id=>{
          const t=G.Town.runtime();
          return t && !t.hidden && ['walk','run','back','idle','stride_run','stride_walk'].every(k=>{
            const im=t.heroMotion[k];return im && im.src.includes('/'+id+'/motion/');
          });
        },id,{timeout:90000});
        await page.evaluate(async id=>{
          if(G.DUEL_ART.pick(G.Games.playerFighter(),{})!==id) throw Error('일기토 제독 선택 '+id);
          for(const k of ['duel/fighters/'+id,'duel/fighters_ext/'+id+'_atk','duel/fighters_ext/'+id+'_react','duel/cutins/'+id]){
            if(!(await G.Img.load(k))) throw Error('일기토 파일 '+k);
          }
          const t=G.Town.runtime();
          t.hero.gesture=null;t.hero.entering=false;t.hero.fade=1;t.keys={right:true};t.dirty=true;G.Town.update(1/30);
        },id);
      }
      await page.evaluate(()=>{G.Games.duel({name:'검사 상대',look:'pirate',str:60,skill:2},{place:'deck',noSwap:true,stance:'guard'});});
      await page.locator('.rduel .rd-sys .btn').first().click();
      await page.waitForFunction(()=>G.Games._duelDebug && G.Games._duelDebug.me.spriteImg,null,{timeout:30000});
      await page.evaluate(()=>{const d=G.Games._duelDebug;d.me.spirit=100;d.useTech('deathblow');});
      await page.waitForFunction(()=>{const el=document.querySelector('.rd-motion.show');return el && el.complete && el.naturalWidth===1060 && el.src.includes('voc_pilot.gif');},null,{timeout:30000});
      console.log('열 외형 마을 이동·일기토 시트 읽기 및 네덜란드 제독 필살기 실제 재생 통과');
    }
    assert.deepEqual(errors,[]);
    console.log('페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

