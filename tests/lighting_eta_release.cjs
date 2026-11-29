/* 실제 선박·탐험대의 날씨별 화소와 그림자, 항로 예상의 상태 보존을 검사한다. */
'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
(async()=>{const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const out=process.env.OUT||path.join(__dirname,'../artifacts/lighting-eta');fs.mkdirSync(out,{recursive:true});const errors=[];
try{const p=await browser.newPage({viewport:{width:1280,height:720},locale:'ko-KR'});p.on('pageerror',e=>errors.push(e.stack));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await p.addInitScript(()=>{localStorage.setItem('pu.lang','ko');const frame=requestAnimationFrame.bind(window);requestAnimationFrame=cb=>cb.name==='loop'||String(cb).includes('.frameDue(')&&String(cb).includes('.scene.update(')?0:frame(cb)});
await p.goto(process.env.WEB_BASE?new URL('index.html',process.env.WEB_BASE).href:pathToFileURL(path.join(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded',timeout:180000});await p.waitForFunction(()=>window.G?.Game?.sceneName==='title',null,{timeout:180000});
const eta=await p.evaluate(async()=>{await G.Game.ensureGeo();G.Nav.init();const s=G.Game.state=G.State.newGame({name:'광원·항로 검사',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},sk:{sail:3},lg:[],diff:'normal'});s.flags.prologue=true;s.settings.res=.35;s.settings.music=0;s.settings.sound=0;s.settings.autosave=false;s.player.g='f';
 // 선실과 의뢰의 기존 지연 초기화를 먼저 끝내고, 예상 계산 자체의 상태 보존을 검사한다.
 G.R.fleetSpeed(0,{dir:0,spd:.6});
 const long=G.CITY_DATA.find(c=>/아르[긴킨]/.test(c.name))||G.CITY_DATA[79],pairs=[[0,1],[0,long.id],[long.id,0]],routes=[];
 for(const [a,b]of pairs){s.date={y:1480,m:1,d:1};const before=JSON.stringify(s),fleet=G.R.fleetInfo,rowing=G.R.rowing;const days=G.Routes.estDays(a,b);if(!(days>0&&days<500))throw Error('항해 예상 '+a+' '+b+' '+days);if(JSON.stringify(s)!==before||G.R.fleetInfo!==fleet||G.R.rowing!==rowing)throw Error('예상 계산이 실제 항해 상태를 바꿈');routes.push({a,b,days});}
 G.Game.go('sea',{depart:0,fresh:true});G.Scenes.sea.goCity(1);const st=G.Scenes.sea.runtime();st.paused=true;G.Disaster.travelSlow(s.loc);const before=JSON.stringify(s),days=G.Scenes.sea.eta();if(!(days>0&&days<500)||JSON.stringify(s)!==before)throw Error('실제 항해 ETA 또는 상태 보존');return{routes,days,shipSpeedSource:G.R.shipSpeed.toString().length};});
await p.evaluate(()=>G.ExpeditionMotion.preload('walk'));await p.waitForFunction(()=>Object.values(G.EXPEDITION_PAINTED.sheets).every(s=>!!G.Img.get(s.key))&&G.ExpeditionFormation.ready('foot'),null,{timeout:60000,polling:100});
const graphics=await p.evaluate(async()=>{
 await G.ExpeditionMotion.preload('walk');
 for(let i=0;i<100&&!G.ExpeditionFormation.ready('foot');i++)await new Promise(r=>setTimeout(r,100));
 function canvas(w=900,h=700){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
 function pixels(c){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let hash=0,alpha=0,count=0,edge=0;for(let i=0;i<d.length;i+=4){hash=(Math.imul(hash,31)+d[i]+3*d[i+1]+7*d[i+2]+d[i+3])|0;alpha+=d[i+3];if(d[i+3]>30){count++;const x=i/4%c.width,y=Math.floor(i/4/c.width);if(x===0||x===c.width-1||y===0||y===c.height-1)edge++;}}return{hash,alpha,count,edge};}
 const ships=[],gallery=canvas(1500,1200),g=gallery.getContext('2d'),oldReuse=G.FX.ship3d.reuseMs;G.FX.ship3d.reuseMs=10000;g.fillStyle='#183849';g.fillRect(0,0,1500,1200);
 for(const [row,type]of ['galleon','junk','balsa'].entries()){
  const cv=canvas(),ctx=cv.getContext('2d'),spec={type,sid:'f0',flag:'#315c99',rig:{fill:.8,brace:.2,lee:1},voyageLight:{cloud:0,storm:0,dusk:0}};
  const render=()=>{ctx.clearRect(0,0,900,700);if(!G.Ship3D.beginFrame()||!G.Ship3D.draw(ctx,450,470,.6,210,spec,1.25))throw Error('실제 3D 선박 실패 '+type+' '+JSON.stringify(G.Ship3D.stats()));G.Ship3D.endFrame();return pixels(cv);};
  const clear=render(),clearBytes=ctx.getImageData(0,0,900,700).data,frames=G.Ship3D.stats().frames,cached=render(),cachedBytes=ctx.getImageData(0,0,900,700).data;
  let maxDelta=0,totalDelta=0;for(let i=0;i<clearBytes.length;i++){const a=i-i%4+3,d=i%4===3?Math.abs(clearBytes[i]-cachedBytes[i]):Math.abs(clearBytes[i]*clearBytes[a]-cachedBytes[i]*cachedBytes[a])/255;maxDelta=Math.max(maxDelta,d);totalDelta+=d;}const cacheDelta={max:maxDelta,mean:totalDelta/clearBytes.length};
  // 캔버스의 GPU/CPU 경로에 따른 반올림을 실제 표시 색(알파를 곱한 색)으로 비교한다. 재렌더는 없어야 한다.
  if(G.Ship3D.stats().frames!==frames||cacheDelta.max>2||cacheDelta.mean>.05)throw Error('선박 그림 재사용 '+type+' '+JSON.stringify({clear,cached,frames,cacheDelta,stats:G.Ship3D.stats()}));g.drawImage(cv,0,row*400,500,389);
  spec.voyageLight={cloud:1,storm:1,dusk:0};const overcast=render();if(G.Ship3D.stats().frames<=frames||clear.hash===overcast.hash)throw Error('날씨 변경이 재사용 그림에 반영되지 않음 '+type);g.drawImage(cv,500,row*400,500,389);
  const enabled=G.FX.ship3d.enabled;G.FX.ship3d.enabled=false;await G.ShipSprite.preload([type],60000,false);if(G.ShipSprite.status(type)!=='ok')throw Error('대체 선박 시트 준비 실패 '+type);ctx.clearRect(0,0,900,700);G.Art.shipTop(ctx,450,470,.6,210,spec,1.25);const fallback=pixels(cv);G.FX.ship3d.enabled=enabled;g.drawImage(cv,1000,row*400,500,389);
  if(clear.count<500||overcast.count<500||fallback.count<1000||clear.edge||overcast.edge)throw Error('빈 선박·잘림 '+type+' '+JSON.stringify({clear,overcast,fallback}));ships.push({type,clear,overcast,fallback,fallbackSheetReady:true,cacheReused:true,cacheDelta,weatherInvalidated:true});
 }
 G.FX.ship3d.reuseMs=oldReuse;const land=canvas(700,550),ctx=land.getContext('2d'),u={pts:[[350,390]],mount:{id:'walk'},party:4,head:-Math.PI/4,heroGender:'f',phase:.25,moving:true,fast:false,t:0,size:1.4,cache:{},light:{cloud:0,storm:0},canStand:()=>true};
 const drawLand=cloud=>{ctx.clearRect(0,0,700,550);u.light={cloud,storm:cloud};const items=G.Party.draw(ctx,u);if(items.length!==4||items.find(i=>i.leader)?.appearance!=='captain_f')throw Error('탐험대 회화 자료 '+JSON.stringify(items.map(i=>({leader:i.leader,appearance:i.appearance}))));return{items,pixels:pixels(land)};};
 const sun=drawLand(0),shadow=canvas(700,550),sh=shadow.getContext('2d');sun.items.forEach(it=>G.Party.drawCellShadow(sh,u,it));const sunShadow=pixels(shadow);const cloudy=drawLand(1);sh.clearRect(0,0,700,550);cloudy.items.forEach(it=>G.Party.drawCellShadow(sh,u,it));const cloudShadow=pixels(shadow);
 if(sun.pixels.hash===cloudy.pixels.hash||sunShadow.alpha<=cloudShadow.alpha||cloudShadow.alpha<=0)throw Error('탐험대 날씨별 명암·그림자');
 return{ships,party:{clear:sun.pixels,overcast:cloudy.pixels,sunShadow,cloudShadow},shipGallery:gallery.toDataURL('image/png'),partyPicture:land.toDataURL('image/png')};});
for(const [name,data]of [['ship-lighting.png',graphics.shipGallery],['party-lighting.png',graphics.partyPicture]])fs.writeFileSync(path.join(out,name),Buffer.from(data.split(',')[1],'base64'));delete graphics.shipGallery;delete graphics.partyPicture;
await p.evaluate(()=>{G.Game.state.fleet.crew=4;G.Game.go('land',{from:0,mount:{id:'walk',n:4}});});await p.waitForTimeout(400);await p.evaluate(()=>{for(let i=0;i<5;i++)G.Scenes.land.update(1/30);});await p.screenshot({path:path.join(out,'actual-land.png')});
const land=await p.evaluate(()=>({items:G.Scenes.land.runtime().unitItems.length,saveClean:!Object.hasOwn(G.Game.state.loc,'formation')}));assert(land.items>0&&land.saveClean);assert.deepEqual(errors,[]);const report={...await p.evaluate(()=>({version:G.Scenes.title.version,channel:window.PU_WEB_CHANNEL||'stable'})),eta,graphics,land,errors};fs.writeFileSync(path.join(out,'browser-checks.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
