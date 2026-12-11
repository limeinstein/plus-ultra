/* 세계 목록·장식 원화·같은 지도 투영의 핀 끝·실제 캐릭터 소개·목록 확장 검증. */
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const ROOT=path.resolve(__dirname,'..'),OUT=process.env.SHOT_DIR||path.join(ROOT,'artifacts/story-atlas-20261122');fs.mkdirSync(OUT,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const errors=[],cases=[];
try{const p=await browser.newPage({viewport:{width:1600,height:900}});p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await p.addInitScript(()=>{localStorage.setItem('pu.lang','ko');localStorage.setItem('pu.uiSize','normal');localStorage.setItem('pu_song_preview','1');window.requestAnimationFrame=cb=>cb.name==='loop'?0:setTimeout(()=>cb(performance.now()),16);});
await p.goto(pathToFileURL(path.join(ROOT,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});await p.waitForFunction(()=>window.G&&G.Game.sceneName==='title',null,{timeout:120000});
async function readyArt(){await p.waitForFunction(()=>[...document.querySelectorAll('.ss-art img')].every(im=>im.complete&&im.naturalWidth>0));await p.waitForTimeout(120);}
async function open(){await p.evaluate(()=>{window.ssDone=false;G.StorySelect.open().then(()=>ssDone=true);});await p.waitForSelector('.ss-atlas',{timeout:120000});await readyArt();}
async function shot(name){
 await p.waitForFunction(()=>!G.Img.busy() && [...document.querySelectorAll('.ss-atlas img')].every(im=>im.complete && im.naturalWidth>0));
 const missing=await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
 assert.deepEqual(missing,[]); await p.screenshot({path:path.join(OUT,name+'.png')});
}
async function pinChecks(){const items=await p.evaluate(()=>{
 const f=G.FX.storySelect.map,stage=document.querySelector('.ss-stage'),pid=stage.dataset.page,pg=G.StorySelect.PAGES.find(x=>x.id===pid),r=document.querySelector('.ss-map').getBoundingClientRect();
 return [...document.querySelectorAll('.ss-port')].map(el=>{const t=el.querySelector('.ss-pin-tip').getBoundingClientRect(),lon=+el.dataset.lon,lat=+el.dataset.lat;const ex=r.left+(lon-pg.lon0)/(pg.lon1-pg.lon0)*r.width,ey=r.top+(pg.lat1-lat)/(pg.lat1-pg.lat0)*r.height;return{id:el.dataset.story,lon,lat,dx:Math.abs(t.left+t.width/2-ex),dy:Math.abs(t.top+t.height/2-ey)};});
});for(const a of items)assert(a.dx<1&&a.dy<1,'핀 끝이 경위도 좌표와 어긋남: '+JSON.stringify(a));return items;}
async function layout(){const result=await p.evaluate(()=>{const stage=document.querySelector('.ss-stage'),r=stage.getBoundingClientRect();return{inside:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,overflow:[...stage.querySelectorAll('.ss-card .nm,.ss-name,.ss-actions button')].filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1).map(el=>el.textContent),buttons:[...stage.querySelectorAll('.ss-actions button')].every(el=>{const b=el.getBoundingClientRect();return b.bottom<=r.bottom+1&&b.left>=r.left-1;})};});assert(result.inside&&result.buttons,JSON.stringify(result));assert.deepEqual(result.overflow,[]);await pinChecks();}
await open();const ids=await p.evaluate(()=>G.StorySelect.list().map(m=>m.id));assert.equal(await p.locator('.ss-stage').getAttribute('data-page'),'world');assert.equal(await p.locator('.ss-card').count(),Math.min(5,ids.length));assert.equal(await p.locator('.ss-empty').count(),Math.max(0,5-ids.length));assert.equal(await p.locator('.ss-info:visible').count(),0);assert.equal(await p.locator('.ss-roster-arrow:visible').count(),ids.length>5?2:0);assert.equal(await p.locator('.ss-arrow,.ss-banner').count(),0);await layout();await shot('01-world-five-slots');cases.push({name:'처음 세계 지도·다섯 칸·기존 등록 캐릭터 모두 유지',ids,pins:await pinChecks()});
// 배 그림과 산줄기를 피한 작은 구역에서 육지의 황토·종이색과 바다의 청색·담녹색을 비교한다.
const coasts = await p.evaluate(() => {
 const pts = [['eu',-7,39,-13,44],['ea',127.5,37,132,37],['world',-100,40,-35,10]];
 return pts.map(([id,lon,lat,seaLon,seaLat]) => {
   const ctx=G.StorySelect.mapCanvas(id).getContext('2d');
   function warmth(lon,lat) {
     const [x,y]=G.StorySelect.px(id,lon,lat), a=ctx.getImageData(x-4,y-4,9,9).data;
     let sum=0; for(let i=0;i<a.length;i+=4) sum+=a[i]-a[i+1];
     return sum/(a.length/4);
   }
   return {id,land:warmth(lon,lat),sea:warmth(seaLon,seaLat)};
 });
});
for(const sample of coasts) assert(sample.land>sample.sea+5,JSON.stringify(sample));
cases.push({name:'세 원화의 육지와 바다가 게임 좌표에 맞음',coasts});
// 눈썹부터 양 볼 높이까지 불투명한 윤곽을 재어, 고개를 돌린 초상의 무게중심도 확인한다.
const centeredIds = ['jhook', 'arslan', 'song'], overviewCrops = {};
async function portraitCrop(selector) {
 await p.waitForFunction(s=>document.querySelector(s)?.hasAttribute('data-img'),selector);
 return p.locator(selector).evaluate(cv=>{
   const image=cv.getBoundingClientRect(), frame=cv.parentElement.getBoundingClientRect();
   if(Math.abs(image.height-frame.height)>3 || Math.abs((image.left+image.right-frame.left-frame.right)/2)>2)
     throw new Error('초상 중심 또는 높이가 액자와 다릅니다');
   const {width:w,height:h}=cv, pixels=cv.getContext('2d').getImageData(0,0,w,h).data, centers=[];
   for(let y=Math.round(h*.25);y<h*.49;y+=3) {
     const xs=[];
     for(let x=0;x<w;x++) if(pixels[(y*w+x)*4+3]>145) xs.push(x);
     if(xs.length) centers.push((xs[Math.floor(xs.length*.03)]+xs[Math.floor(xs.length*.97)])/2);
   }
   centers.sort((a,b)=>a-b);
   const offset=(centers[Math.floor(centers.length/2)]-w/2)/h;
   if(!Number.isFinite(offset)||Math.abs(offset)>.04) throw new Error('머리 윤곽이 치우침 '+cv.getAttribute('data-img')+' '+offset);
   return {image:cv.toDataURL(), offset,rect:[frame.x,frame.y,frame.width,frame.height]};
 });
}
for(const id of centeredIds) overviewCrops[id]=await portraitCrop('.ss-card[data-story="'+id+'"] .ss-face canvas');
assert(await p.locator('.ss-card').evaluateAll(cards=>cards.every(card=>
 card.querySelector('.ss-setting')?.getAttribute('src').includes('setting-'+card.dataset.story))));
const jessica = p.locator('.ss-port[data-story="jhook"]'), fig = jessica.locator('canvas');
const frame = () => fig.evaluate(cv => cv.toDataURL());
const standing = await frame();
assert((await fig.evaluate(el=>getComputedStyle(el).filter)).includes('grayscale(1)'));
const bounds = await jessica.boundingBox();
await p.mouse.move(bounds.x-6,bounds.y+bounds.height*.60);
await p.waitForFunction(()=>{
 const marker=document.querySelector('.ss-port[data-story="jhook"]');
 return marker.classList.contains('near') && !getComputedStyle(marker.querySelector('canvas')).filter.includes('grayscale');
});
await p.mouse.move(2,2);
await p.waitForFunction(()=>!document.querySelector('.ss-port.near'));
await jessica.click();
await p.waitForSelector('.ss-stage[data-page="world"] .ss-port.greeting');
await p.waitForFunction(base=>{const cv=document.querySelector('.ss-port.greeting canvas');return cv && cv.toDataURL()!==base;},standing);
await shot('world-greeting');
await p.waitForSelector('.ss-stage[data-story="jhook"]');
await p.locator('.ss-back').click();
cases.push({name:'회색 보행 정지 칸·근접 채색·세계지도 클릭 인사 후 소개'});
for(const id of ids){await p.locator('.ss-card[data-story="'+id+'"]').click();await readyArt();const expected=await p.evaluate(id=>{const m=G.STORY_MODES.find(m=>m.id===id);return{page:m.page,text:m.synopsis};},id);assert.equal(await p.locator('.ss-stage').getAttribute('data-page'),expected.page);assert.equal(await p.locator('.ss-synopsis').textContent(),expected.text);await layout();
if(centeredIds.includes(id)){
 const world=overviewCrops[id], card=await portraitCrop('.ss-card[data-story="'+id+'"] .ss-face canvas'), intro=await portraitCrop('.ss-portrait canvas');
 assert(card.image===world.image && intro.image===world.image);
 cases.push({name:id+' 전체·선택·소개 초상의 중앙 구도',offset:world.offset,world:world.rect,card:card.rect,intro:intro.rect});
}
const pins=await pinChecks();if(id==='photo'){const pin=pins.find(x=>x.id===id);assert(Math.abs(pin.lon+9.13649)<.00001&&Math.abs(pin.lat-38.707616)<.00001);}if(id==='song'){const pin=pins.find(x=>x.id===id);assert(Math.abs(pin.lon-128.487)<.00001&&Math.abs(pin.lat-34.785)<.00001);}await shot(id==='song'?'03-hansando-corrected':id==='photo'?'02-lisbon-corrected':'detail-'+id);cases.push({name:id+' 소개·지역 지도·핀 위치',pins});}
await p.locator('.ss-back').click();assert.equal(await p.locator('.ss-stage').getAttribute('data-page'),'world');await layout();cases.push({name:'다시 고르면 세계 지도로 복귀'});
await p.locator('.ss-card[data-story="song"]').click();for(const [width,height,size] of [[1280,720,'auto'],[960,540,'max'],[800,600,'normal']]){await p.setViewportSize({width,height});await p.evaluate(size=>G.Game.setUiSize(size),size);await p.waitForTimeout(400);await layout();}await shot('04-small-max');cases.push({name:'작은 화면·최대 배율에서도 표식 좌표와 버튼 배치 유지'});
await p.locator('.ss-return').click();await p.waitForFunction(()=>ssDone);await p.setViewportSize({width:1600,height:900});await p.evaluate(()=>{G.Game.setUiSize('normal');window.originalModes=G.STORY_MODES.slice();window.started=[];});
async function fakeCount(n){await p.evaluate(n=>{G.STORY_MODES=Array.from({length:n},(_,i)=>Object.assign({},originalModes[i%originalModes.length],{id:'test-'+i,hero:'추가 항해사 '+(i+1),ok:()=>true,begin:async()=>started.push(i)}));},n);}
for(const n of [5,6,11]){await fakeCount(n);await open();assert.equal(await p.locator('.ss-roster-arrow:visible').count(),n>5?2:0);if(n>5){await p.locator('.ss-next').click();assert.equal(await p.locator('.ss-stage').getAttribute('data-roster-page'),'2');if(n===11){await p.keyboard.press('PageDown');assert.equal(await p.locator('.ss-card').count(),1);await p.locator('.ss-card').focus();await p.keyboard.press('Enter');assert.equal(await p.locator('.ss-stage').getAttribute('data-story'),'test-10');await p.locator('.ss-go').focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>ssDone);assert.deepEqual(await p.evaluate(()=>started),[10]);continue;}}await p.locator('.ss-return').click();await p.waitForFunction(()=>ssDone);}
await p.evaluate(()=>G.STORY_MODES=originalModes);cases.push({name:'5명은 화살표 없음·6명과 11명은 다섯 명씩·키보드로 소개 후 정확히 한 번 시작'});assert.deepEqual(errors,[]);fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({cases,errors},null,2));console.log(JSON.stringify({cases,errors},null,2));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
