/* 거북선 덮개를 수정 전과 같은 시각·방향으로 렌더링한다. */
'use strict';
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const out=path.resolve('artifacts/fleet-20261218/turtle');fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
 try{
  const page=await browser.newPage({viewport:{width:1380,height:820}}),errors=[];
  page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  async function ready(){
   await page.waitForFunction(()=>!G.Img.busy());
   assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
   assert.deepEqual(errors,[]);
  }
  await page.goto(pathToFileURL(path.join(out,'../sailing/index.html')).href+'?ship=geobukseon&capture');
  await ready();await page.evaluate(()=>G.preview.draw(3.2,'both'));
  await ready();await page.locator('#sea').screenshot({path:path.join(out,'voyage.png')});
  await page.evaluate(()=>{G.preview.draw(3.2,'deck');});
  await ready();await page.locator('#sea').screenshot({path:path.join(out,'deck.png')});
  await page.evaluate(()=>G.preview.dispose());
  const images=await page.evaluate(()=>{
   const T=G.Three,scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,1200);
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
   renderer.setSize(1540,500);renderer.outputEncoding=T.sRGBEncoding;renderer.setClearColor('#829698');
   renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
   const light=new T.DirectionalLight(0xffe3c0,1.85),rim=new T.DirectionalLight(0xcbe7ff,.71);
   light.position.set(130,185,-95);rim.position.set(-82,45,122);
   scene.add(light,rim,new T.HemisphereLight(0xeff6ff,0x675646,1.08));
   const cv=document.createElement('canvas');cv.width=1540;cv.height=1112;const g=cv.getContext('2d');
   g.fillStyle='#132832';g.fillRect(0,0,cv.width,cv.height);
   const factory=G.ShipModels,result={};
   try{
    for(const [i,f] of [G.oldModels,factory].entries()){
     G.ShipModels=f;
     const m=G.Ship3D.buildInspection('geobukseon',G.Art.shipLook('geobukseon'));
     try{
      m.rig.update({furl:0,rig:{brace:-.21,lee:1,fill:.93},oarPower:.8},1.25);scene.add(m.root);
      function view(x,y,z,dir,height){
       const target=new T.Vector3(x,y,z);camera.position.copy(target).add(new T.Vector3(...dir));camera.lookAt(target);
       camera.top=height/2;camera.bottom=-camera.top;camera.right=camera.top*1540/500;camera.left=-camera.right;
       camera.updateProjectionMatrix();renderer.render(scene,camera);
      }
      view(17,26,-11,[82,70,-185],36);
      g.fillStyle=i?'#f4cd88':'#dce9e9';g.font='bold 27px Malgun Gothic';g.fillText(i?'수정 후     거북선 덮개와 쇠못':'수정 전     거북선 덮개와 쇠못',24,i*556+38);
      g.drawImage(renderer.domElement,0,i*556+56);
      if(i){view(32,26,-16,[77,43,-140],21);result.detail=renderer.domElement.toDataURL();}
     }finally{scene.remove(m.root);m.dispose();}
    }
    result.compare=cv.toDataURL();return result;
   }finally{G.ShipModels=factory;renderer.dispose();renderer.forceContextLoss();}
  });
  await ready();for(const [name,data] of Object.entries(images))fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
  console.log('거북선 항해·갑판·쇠못 비교 · 오류 0');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});