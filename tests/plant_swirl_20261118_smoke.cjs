/* 지역·지형별 식물 단서와 뭍·바다 계약 표시, 날짜가 바뀌어도 같은 잎을 그리는지 검사한다. */
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');const root=path.resolve(__dirname,'..'),out=process.env.OUT||path.join(root,'artifacts/plant-swirl-release');
(async()=>{fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{const p=await b.newPage({viewport:{width:960,height:640}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(process.env.WEB_BASE?new URL('index.html',process.env.WEB_BASE).href:pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.G?.PlantSwirl&&G.Game?.sceneName==='title');
const report=await p.evaluate(async()=>{const P=G.PlantSwirl,F=G.FX.plantSwirl,ok=(v,m)=>{if(!v)throw Error(m);};const cv=document.createElement('canvas');cv.width=cv.height=F.cell;const x=cv.getContext('2d');let sheets=0;const samples=[];
for(const region of Object.keys(P.regions)){const sheet=P.sheet(region,'forest');ok(sheet.width===F.cell*8&&sheet.height===F.cell*4,'시트 32칸 '+region);x.clearRect(0,0,F.cell,F.cell);P.frame(x,sheet,F.cell/2,F.cell/2,F.cell,0);ok(x.getImageData(0,0,F.cell,F.cell).data.some((v,i)=>i%4===3&&v),'투명 배경의 잎 '+region);sheets++;}
for(const terrain of Object.keys(P.terrains)){const sheet=P.sheet('joseon',terrain);x.clearRect(0,0,F.cell,F.cell);P.frame(x,sheet,F.cell/2,F.cell/2,F.cell,0);const first=cv.toDataURL();x.clearRect(0,0,F.cell,F.cell);P.frame(x,sheet,F.cell/2,F.cell/2,F.cell,F.seconds/4);ok(first!==cv.toDataURL(),'실제 애니메이션 '+terrain);sheets++;samples.push({terrain,image:cv.toDataURL()});}
G.Scenes.title.exit();if(G.Loader)await G.Loader.hide();G.UI.clearScreen();G.State.newGame({name:'식물 단서',nation:'PT',job:'explorer',age:30,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:G.LANGS.map(()=>3),diff:'normal'});const s=G.Game.state;s.flags.prologue=true;s.settings.res=.35;s.settings.sound=0;s.settings.music=0;await G.Game.ensureGeo();const d=G.DISCOVERIES.find(d=>G.Disc.isPlant(d)&&d.how==='land');ok(!!d,'식물 발견물');const loc=P.location(d);ok(P.regions[loc.region]&&P.terrains[loc.terrain],'실제 식물 위치 변형');
const date = s.date;
const months = [1, 4, 7, 10];
const images = months.map(month => {
  s.date = { ...date, m: month, d: 1 };
  x.clearRect(0, 0, F.cell, F.cell);
  G.Explore.drawMarker(x, { d }, [F.cell / 2, F.cell / 2], F.radiusMin, 0, 'serif');
  ok(x.getImageData(0, 0, F.cell, F.cell).data.some((v, i) => i % 4 === 3 && v), '날짜 비교 대상의 잎');
  return cv.toDataURL();
});
s.date = date;
ok(images.every(image => image === images[0]), '날짜에 관계없이 같은 잎');

const marker = document.createElement('canvas');
marker.width = 420;
marker.height = 200;
const petals = marker.getContext('2d');
function drawPetalMarker(id, time) {
  petals.clearRect(0, 0, marker.width, marker.height);
  G.Explore.drawMarker(petals, { d: G.DISC[id] }, [210, 100], 78, time, 'serif');
  return petals.getImageData(0, 0, marker.width, marker.height).data;
}
function colorShare(id, accepts) {
  const pixels = drawPetalMarker(id, 2.3);
  let visible = 0, match = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 80) continue;
    visible++;
    if (accepts(pixels[i], pixels[i + 1], pixels[i + 2])) match++;
  }
  ok(visible > 180, id + ' 단서의 실제 픽셀');
  return match / visible;
}
ok(colorShare('sakura', (r, g, b) => r > g + 17 && r > b + 6) > .70, '벚나무에는 연분홍 꽃잎');
ok(colorShare('almond', (r, g, b) => r > 222 && g > 188 && b > 182) > .53, '아몬드에는 옅은 흰 꽃잎');
ok(colorShare('bluerose', (r, g, b) => b > r + 18 && b > g + 12) > .70, '파란 장미에는 푸른 꽃잎');
ok(colorShare('redpine', (r, g, b) => g > r + 6 && g > b + 16) > .70, '소나무 단서에는 초록 잎');
const green = (r,g,b) => g > r + 10 && g > b + 15;
const gold = (r,g,b) => r > 160 && g > 85 && b + 50 < g && r + 12 > g;
ok(colorShare('sakura', green) > .01, '벚꽃 사이에 섞인 잎');
ok(colorShare('sunflower', gold) > .45, '해바라기의 노란 꽃잎');
ok(colorShare('ginkgo', gold) > .55, '은행의 금빛 부채');
ok(colorShare('sugarmaple', (r,g,b) => r > g+45 && r > b+60) > .55, '붉은 사탕단풍');
ok(colorShare('nopal', green) > .35, '일반 잎을 쓰는 노팔');
// 물음표를 제외한 바람만 비교한다. 한 주기 뒤 같은 자리로 돌아오며, 위아래로 감긴다.
function breeze(t) {
  petals.clearRect(0, 0, marker.width, marker.height);
  P.draw(petals, G.DISC.ginkgo, [210,100], 78, t);
  return petals.getImageData(0, 0, marker.width, marker.height).data;
}
const start = breeze(0), end = breeze(F.seconds);
ok(start.every((n,i) => Math.abs(n-end[i]) <= 1), '바람 한 주기의 이음새');
for (let frame = 0; frame < 16; frame++) {
  const pixels = breeze(frame*F.seconds/16);
  let top = 200, bottom = 0;
  for (let j = 3; j < pixels.length; j += 4) {
    if (pixels[j] < 128) continue;
    const y = Math.floor(j/4/marker.width);
    top = Math.min(top,y); bottom = Math.max(bottom,y);
  }
  ok(top < 83 && bottom > 117, '물음표를 감싸는 잎 ' + frame);
}
const old = s.disc.sakura;
s.disc.sakura = {found:true, me:true};
ok(!drawPetalMarker('sakura',2.3).some(Boolean), '발견 뒤에는 단서가 사라짐');
if (old) s.disc.sakura = old; else delete s.disc.sakura;
drawPetalMarker('sakura', 2.3);
const cherry = marker.toDataURL();
drawPetalMarker('sakura', 4.0);
ok(marker.toDataURL() !== cherry, '꽃잎이 바람을 타고 움직임');
for (const month of months) {
  s.date = { ...date, m: month, d: 1 };
  drawPetalMarker('sakura', 2.3);
  ok(marker.toDataURL() === cherry, '계절에 관계없이 같은 꽃잎');
}
s.date = date;

const draw=P.draw,calls=[];P.draw=function(ctx,plant,point,r,t,alpha){calls.push({id:plant.id,alpha});return draw.apply(P,arguments);};
const plants = G.DISCOVERIES.filter(d => G.Disc.isPlant(d));
for (const plant of plants) G.Explore.drawMarker(x, { d: plant }, [F.cell / 2, F.cell / 2], F.radiusMin, 0, 'serif');
ok(calls.length === plants.length && calls.every(call => call.alpha === undefined), '모든 식물 탐지 단서 연결');
const drewContract = () => calls.some(call => call.id === d.id && call.alpha === F.contractAlpha);
calls.length = 0;
s.contract = {disc:d.id, due:G.U.dateNum(s.date)+100};
G.Disc.addHint(d.id,'contract:release-check');
await G.Game.go('land',{from:0});
for (let i=0; i<6; i++) G.Scenes.land.update(0);
ok(drewContract(), '뭍 계약 표시');
// 실제 잎이 있는 자리에 이름표를 놓고, 그 안의 입자만 가려지는지 본다.
const land = G.Scenes.land.runtime(), labels = land.cityMarks;
try {
  land.cityMarks = {};
  const plain = breeze(1), pixel = plain.findIndex((n,i) => i%4 === 3 && n > 150);
  ok(pixel >= 0, '이름표와 겹칠 잎');
  const x = (pixel >> 2) % marker.width, y = Math.floor(pixel/4/marker.width);
  land.cityMarks = {0:{label:[x-20,y-10,40,21]}};
  const clipped = breeze(1);
  ok(!clipped[pixel] && clipped.some((n,i) => i%4 === 3 && n > 150), '도시 이름 뒤로 지나가는 잎');
} finally { land.cityMarks = labels; }
calls.length = 0;
await G.Game.go('sea',{depart:0});
for (let i=0; i<6; i++) G.Scenes.sea.update(0);
ok(drewContract(),'해상 계약 표시');
const sea=G.Scenes.sea.runtime();
Object.assign(sea.cam,{lon:d.lon,lat:d.lat,zoom:80,zoomT:0});
await new Promise(r=>setTimeout(r,40));
G.Scenes.sea.update(0);
P.draw=draw;
return{sheets,plants:plants.length,regions:Object.keys(P.regions).length,terrains:Object.keys(P.terrains).length,months,samples};});
for(const sample of report.samples)fs.writeFileSync(path.join(out,sample.terrain+'.png'),Buffer.from(sample.image.split(',')[1],'base64'));delete report.samples;await p.waitForFunction(() => !G.Img.busy());
const missing = await p.evaluate(() => G.Img.list('').filter(k =>
  !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
assert.deepEqual(missing, []);
await p.screenshot({path:path.join(out,'sea-contract.png')});assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({...report,errors},null,2));console.log(JSON.stringify({...report,errors}));
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
