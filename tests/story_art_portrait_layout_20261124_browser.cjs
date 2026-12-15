/* 누락 원화 연결·저장 호환·전체 초상 구도·여성 선택지를 실제 file:// 화면에서 확인한다. */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const {pathToFileURL} = require('url');
const {chromium} = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..'), out = process.env.OUT || path.join(root, 'artifacts/story-art-20261124');
fs.mkdirSync(out, {recursive:true});
(async()=>{
 const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--use-gl=angle', '--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[], report={};
 try {
  const p=await browser.newPage({viewport:{width:1600,height:1000}});
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  async function screenshot(name) {
   await p.waitForFunction(()=>!G.Img.busy());
   const missing=await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
   assert.deepEqual(missing,[]);
   await p.screenshot({path:path.join(out,name)});
  }
  await p.addInitScript(()=>{localStorage.setItem('pu.lang','ko');window.requestAnimationFrame=cb=>cb.name==='loop'?0:setTimeout(()=>cb(performance.now()),16);});
  await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.G?.Game?.sceneName==='title',null,{timeout:120000,polling:100});
  report.layouts=await p.evaluate(async()=>{
   const bad=Object.entries(G.PORTRAIT_LAYOUT).filter(([key,f])=>!G.Img.has(f.source)||!f.rect.every(Number.isFinite)||f.rect[2]<=0||f.rect[3]<=0);
   const direct=Object.keys(G.IMAGE_FILES).filter(k=>/^(portraits|maid-styles)\//.test(k)&&!k.endsWith('_half')&&!G.PORTRAIT_LAYOUT[k]);
   // 별도 자르기 영역이 없는 인물은 게임과 같이 얼굴상 파일 자체를 읽는다.
   const missing=[];
   for (let i=0;i<direct.length;i+=8) await Promise.all(direct.slice(i,i+8).map(async key=>{
    const img=await G.Img.load(key);
    if (!img || !img.naturalWidth || img.naturalWidth!==img.naturalHeight) missing.push(key);
    else await img.decode();
   }));
   const ref=G.PORTRAIT_FACES['portraits/player/ganghui'],ty=(ref.eyes[1]+ref.eyes[3])/2;
   const individual={jessica:[.35,.33,.55],soldier_f:[.325,.315,.475],castilla_f:[.34,.328,.53]};
   const geometry=Object.entries(G.PORTRAIT_LAYOUT).filter(([key,f])=>{
    const face=G.PORTRAIT_FACES[f.source];
    if(!face || f.group) return !face;
    // 얼굴을 직접 맞춘 구도도 눈과 입이 표시 영역 안에 있어야 한다.
    const r=f.rect;
    if(face.eyes.concat(face.mouth).some((v,i)=>!Number.isFinite(v)||v<r[i%2]||v>r[i%2]+r[2+i%2]))return true;
    const scale=face.box[3]/f.rect[3], eyes=((face.eyes[1]+face.eyes[3])/2-f.rect[1])/f.rect[3];
    const target=key.match(/^portraits\/player(?:-child|-teen|-aged|-elderly)?\/(\w+)$/);
    // 어린 시절과 청소년기는 여성 장교도 제독 공통 구도를 따른다.
    if(target && individual[target[1]] && !/^portraits\/player-(child|teen)\/soldier_f$/.test(key)) {
     const [height,eyeY,centerX]=individual[target[1]],ratio=scale/height;
     const center=((face.eyes[0]+face.eyes[2]+2*face.mouth[0])/4-f.rect[0])/f.rect[2];
     return ratio<.9 || ratio>1.002 || Math.abs(eyes-(1-(1-eyeY)*ratio))>.003 || Math.abs(center-centerX)>.002;
    }
    // 대화창 아랫단을 직접 지정한 인물은 가족·직업에 따라 얼굴 크기와 눈높이가 다르다.
    const standard=scale<=ref.box[3]+1e-5 && eyes>=ty-1e-5 && eyes+scale<=0.8;
    if (standard) return false;
    // 개별 구도는 얼굴 전체가 잘림 없이 들어가는지 확인한다. 제독은 위의 구도 기준을 지킨다.
    if (target || f.dialogBottom!==1) return true;
    return [0,1].some(i=>!(face.box[i+2]>0 && face.box[i]>=r[i] &&
     face.box[i]+face.box[i+2]<=r[i]+r[i+2]));
   }).map(([key])=>key);
   return{count:Object.keys(G.PORTRAIT_LAYOUT).length,direct:direct.length,bad,missing,geometry,reference:G.PORTRAIT_LAYOUT['portraits/player/ganghui']};
  });
  assert.deepEqual(report.layouts.bad,[]);assert.deepEqual(report.layouts.missing,[]);assert.deepEqual(report.layouts.geometry,[]);assert(report.layouts.count>=5156);
  report.arslanBusts=await p.evaluate(()=>{
   const tuti=G.PORTRAIT_LAYOUT['portraits/mates/ar_gulizar'];
   const scale=G.PORTRAIT_FACES[tuti.source].box[3]/tuti.rect[3];
   return ['portraits/npc/ar_SH','portraits/story-player/arslan'].map(key=>{
    const f=G.PORTRAIT_LAYOUT[key], face=G.PORTRAIT_FACES[f.source];
    return f.source===key+'_half' && Math.abs(face.box[3]/f.rect[3]-scale)<1e-5 && f.dialogBottom===1;
   });
  });
  assert.deepEqual(report.arslanBusts,[true,true]);
  report.assets=await p.evaluate(async()=>{
   const keys=[...new Set(Object.values(G.STORY_ART).flatMap(x=>x.gallery.map(x=>x.img)))];
   const results=[];for(const key of keys){const im=await G.Img.load(key);results.push({key,loaded:!!im});}
   return results;
  });assert(report.assets.every(x=>x.loaded));assert(report.assets.length>=76);
  await p.evaluate(()=>G.Game.go('create'));
  await p.locator('#faceall').click();
  await p.waitForSelector('.create-face-card');
  report.choices=await p.evaluate(()=>({women:G.Img.heroFaces('f').length,men:G.Img.heroFaces('m').length,buttons:document.querySelectorAll('.create-face-card').length}));
  // 기존 29명과 지역 제독 10명, 아르슬란과 아드리안의 전용 외형.
  assert.equal(report.choices.women,19);assert.equal(report.choices.men,22);assert.equal(report.choices.buttons,41);
  await p.evaluate(async()=>{await Promise.all([...document.querySelectorAll('.create-face-card canvas')].map(async cv=>{const key=cv.getAttribute('data-portrait-frame'),f=G.PORTRAIT_LAYOUT[key];if(f)await G.Img.load(f.source);}));});
  await p.waitForTimeout(800);await screenshot('create-all-faces.png');
  await p.locator('.create-face-tabs [data-sex="f"]').click();assert.equal(await p.locator('.create-face-card:visible').count(),19);
  await screenshot('create-women-faces.png');
  await p.locator('[data-look="explorer_f"]').click();
  report.choice=await p.evaluate(()=>({sex:document.querySelector('[data-g="sex"].on').getAttribute('data-v'),key:G.Img.pick(G.Art.portraitKeys(G.Scenes.create.playerSpec()))}));
  assert.equal(report.choice.sex,'f');assert.equal(report.choice.key,'portraits/player/explorer_f');
  await screenshot('create-woman.png');
  await p.evaluate(async()=>{await G.Game.ensureGeo();await G.GoldSea.start();G.Game.state.gold.prologue=1;G.Game.state.settings.res=.35;G.Game.go('city',{cityId:24,gold:true});});
  // 검사 중 자동 프롤로그가 열리지 않게 한다.
  await p.evaluate(async()=>{await G.UI.reset?.();});
  report.people=await p.evaluate(()=>{
   const out=[];for(const k of ['E','M','B','L','YU','JN','KW','PT','YA','YE','CR','SL','NU','SC','EA','YK','RB','MG','TM','MO','RD','GS','HM','NR','DA','JS']){
    const sp=G.GoldSea.who(k);out.push({k,face:G.Img.pick(G.Art.portraitKeys(sp.portrait)),half:G.Img.pick(sp.half)});
   }return out;
  });assert(report.people.every(x=>x.face&&x.half));assert(report.people.find(x=>x.k==='E').face==='portraits/mates/gs_eleonore');
  report.ages=await p.evaluate(()=>{
   const s=G.Game.state,result=[];for(const mode of ['gold','jhook','song']){
    delete s.gold;delete s.jhook;delete s.song;s[mode]={act:1};s.player.generation=1;
    for(const age of [39,40,69,70])result.push({mode,age,face:G.Img.pick(G.Img.chain.heroPortrait(s.player,age)),half:G.Img.pick(G.Img.chain.heroHalf(s.player,age))});
   }delete s.song;s.gold={act:15,beats:{},prologue:1};return result;
  });for(const x of report.ages)if(x.age>=40){assert(x.face.startsWith('portraits/story-player/'));assert(x.half===x.face+'_half');}
  // 진행 중인 옛 저장 상태에서도 원화를 표시하고 끝난 뒤 걷는지 확인한다.
  await p.evaluate(()=>{document.querySelectorAll('.modal-back,.dialog-back').forEach(x=>x.remove());G.Game.state.gold.prologue=1;});
  await p.evaluate(()=>G.StoryArt.show('gold/cuts/14-lovers-embrace','연인이 된 두 사람의 포옹'));
  assert.equal(await p.locator('.story-art-shot img').count(),1);
  await p.evaluate(()=>{window.QA_SAY=G.UI.say('열네 해 하고 아흐레. 이제 장부 밖에서도 당신 곁에 있을게요.',G.GoldSea.who('E'));});
  await p.waitForSelector('.dlg');await p.waitForTimeout(500);await screenshot('gold-event.png');
  await p.keyboard.press('Enter');await p.evaluate(()=>QA_SAY);await p.evaluate(()=>G.StoryArt.end());
  report.routes=await p.evaluate(async()=>{
   const shown=[],orig=G.StoryArt.show,originalSay=G.UI.say,originalAsk=G.UI.ask;
   G.StoryArt.show=async(key)=>shown.push(key);G.UI.say=async()=>{};G.UI.ask=async()=>0;
   try{for(const [mode,api,d] of [['gold',G.GoldSea,G.GOLD],['jhook',G.JHook,G.JHOOK]]){
    const pro=d.prologue;await api.play(pro.pro,'prologue');if(pro.a1)await api.play(pro.a1,'prologue_a1');if(pro.a2)await api.play(pro.a2,'prologue_a2');
    for(const b of d.beats)await api.play(b.lines,b.id);
   }}finally{G.StoryArt.show=orig;G.UI.say=originalSay;G.UI.ask=originalAsk;}
   return [...new Set(shown)];
  });assert(report.routes.filter(k=>k.startsWith('gold/')).length===14);assert(report.routes.filter(k=>k.startsWith('jhook/')).length>=20);
  report.gallery=await p.evaluate(()=>{const el=document.createElement('div');G.StoryArt.gallery('jhook',el);document.getElementById('ui').appendChild(el);el.querySelector('button').click();return document.querySelectorAll('.story-art-card').length;});assert.equal(report.gallery,28);
  await p.waitForTimeout(400);await screenshot('jhook-gallery.png');
  await p.evaluate(async()=>{
   const keys=['portraits/player/ganghui','portraits/player/armored_navigator','portraits/player/explorer_f','portraits/player/jessica','portraits/player/soyoung',
    'portraits/mates/gs_eleonore','portraits/mates/gs_marieke','portraits/mates/gs_bram','portraits/npc/gs_YA','portraits/npc/gs_JS99',
    'portraits/mates/jh_lucia','portraits/mates/jh_mariam','portraits/npc/jh_JG_child','portraits/sponsors/jh_killigrew','portraits/history/mowgli_ape'];
   await Promise.all(keys.map(k=>G.Img.load(G.PORTRAIT_LAYOUT[k].source)));
   const board=document.createElement('div');board.id='portrait-qa-board';board.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#eee4d0;padding:30px;display:grid;grid-template-columns:repeat(5,1fr);gap:12px;overflow:auto;color:#281e15';
   keys.forEach(key=>{const cell=document.createElement('div');cell.style.cssText='text-align:center;border:1px solid #96743c;border-radius:8px;padding:10px';const cv=G.Art.portraitCanvas(G.Art.withImg(G.Art.portraitSpec({seed:key}),[key]),220);cell.appendChild(cv);const label=document.createElement('div');label.style.font='14px sans-serif';label.textContent=key.split('/').pop();cell.appendChild(label);board.appendChild(cell);});document.body.appendChild(board);
  });
  await p.waitForTimeout(300);await screenshot('portrait-samples.png');
  assert.deepEqual(errors,[]);report.errors=errors;
  fs.writeFileSync(path.join(out,'browser-checks.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({layouts:report.layouts.count,direct:report.layouts.direct,art:report.assets.length,choices:report.choices,routes:report.routes.length,errors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
