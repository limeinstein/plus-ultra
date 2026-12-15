/* 도감의 35개 지역 × 도시와 탐험 × 5개 구도를 원본 해상도 그대로 내보낸다. */
'use strict';
const {chromium}=require('./procedural_art/node_modules/playwright-core');
const path=require('path'),fs=require('fs'),url=require('url'),crypto=require('crypto');
const out=path.resolve('artifacts/landwar-grid/fields');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try {
    const page=await browser.newPage(),errors=[],seen=new Set();
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto(url.pathToFileURL(path.resolve('art_sources/landwar-grid-20261215/index.html')).href);
    await page.click('#pause');
    const regions=await page.evaluate(()=>Object.keys(G.LANDWAR_ART.regions));
    for(const key of regions){
      for(const city of [false,true]){
        for(let i=0;i<5;i++){
          const image=await page.evaluate(async({key,city,i})=>{
            const spec=G.LandField.plan(key,city,i), cv=await G.LandField.load(spec);
            const blob=await new Promise(resolve=>cv.toBlob(resolve,'image/webp',.88));
            const data=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(blob);});
            return {region:G.LANDWAR_ART.regions[key].name, name:spec.name,data:data.split(',')[1]};
          },{key,city,i});
          if(errors.length)throw Error(errors[0]);
          const dir=path.join(out,image.region,city?'도시 공격':'탐험');
          fs.mkdirSync(dir,{recursive:true});
          const data=Buffer.from(image.data,'base64'), hash=crypto.createHash('sha256').update(data).digest('hex');
          if(seen.has(hash))throw Error('중복 전장 '+key+'/'+city+'/'+i);
          seen.add(hash);
          fs.writeFileSync(path.join(dir,(i+1)+' '+image.name+'.webp'),data);
        }
      }
      if(seen.size%50===0)console.log(seen.size+'장');
    }
    await page.waitForFunction(()=>!G.Img.busy());
    const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
    if(missing.length)throw Error(missing.join(','));
    console.log('전장 '+seen.size+'장 검증 완료, 누락·중복·브라우저 오류 0건');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
