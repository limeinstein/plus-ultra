/* 새 모형과 수정 전 모형을 나란히 띄워 실제 항해 비교 화면을 점검한다. */
'use strict';
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const dir=path.resolve('artifacts/fleet-20261218');
 const out=process.env.OUT||dir;
 require('fs').mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:process.env.SHIP3D_GPU==='1'?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:1380,height:830}}),err=[];
  p.on('pageerror',e=>{err.push(e.stack);console.error(e.stack);});p.on('console',m=>{if(m.type()==='error')err.push(m.text());});
  await p.goto(pathToFileURL(path.join(dir,'sailing/index.html')).href+'?capture');
  assert.deepEqual(err,[]);
  async function ready(){
   await p.waitForFunction(()=>!G.Img.busy());
   assert.deepEqual(await p.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
   assert.deepEqual(err,[]);
  }
  await ready();
  const ids=await p.evaluate(()=>G.SHIP_TYPES.map(s=>s.id));assert.equal(ids.length,48);
  assert.equal(await p.locator('#design option').count(),351);
  await p.evaluate(()=>G.preview.draw(4,'both'));await ready();
  await p.screenshot({path:path.join(out,'voyage.png')});
  const designs=['nation_qing','nation_joseon','nation_portugal','nation_france','nation_eu','nation_allies','noble_toyotomi','royal_habsburg','nation_papal','nation_edo','nation_spain','nation_ottoman_star','nation_france','nation:영국 동인도 회사'];
  const combined=await p.evaluate(()=>{
   const sheet=document.createElement('canvas');sheet.width=1600;sheet.height=1260;
   const g=sheet.getContext('2d');g.fillStyle='#10232b';g.fillRect(0,0,sheet.width,sheet.height);
   G.takeTile=(i)=>{const cv=document.querySelector('#sea'),x=i%3*532+6,y=Math.floor(i/3)*414+4;g.drawImage(cv,cv.width/2,0,cv.width/2,cv.height,x,y,524,350);
    g.fillStyle='#f8e6c6';g.font='bold 21px Malgun Gothic';g.fillText(document.querySelector('#type').selectedOptions[0].text+'  ·  '+document.querySelector('#design').selectedOptions[0].text,x+10,y+386,504);};
   G.completeTiles=()=>sheet.toDataURL('image/png').split(',')[1];return true;
  });
  let k=0;
  for(const [id,d,s] of [['jounseon','nation_joseon'],['sloop','nation_qing','lat'],['galleon','nation_spain'],['caravel','nation_portugal','lat'],['junk','nation_allies'],['galley','nation_papal','lat'],['bezaisen','noble_toyotomi'],['galleass','royal_habsburg'],['shipline','nation_eu']]){
   await p.locator('#type').selectOption(id);await p.locator('#rig').selectOption(s||'native');await p.locator('#design').selectOption(d);
   await p.evaluate(()=>G.preview.draw(3,'both'));await ready();await p.evaluate(k=>G.takeTile(k),k++);
  }
  require('fs').writeFileSync(path.join(out,'sailing-ships.png'),Buffer.from(await p.evaluate(()=>G.completeTiles()),'base64'));
  await p.locator('#turn').click();await ready();await p.locator('#turn').click();
  for(const [i,id] of ids.entries()){
   await p.locator('#type').selectOption(id);await p.locator('#design').selectOption(designs[i%designs.length]);
   const info=await p.evaluate(()=>{G.preview.draw(5,'both');return G.preview.info();});
   assert(info.triangles>1000,id);assert.deepEqual(err,[]);
   if(i%10===9||i===ids.length-1)console.log(i+1,id,info.memory);
  }
  await ready();await p.evaluate(()=>G.preview.dispose());
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
