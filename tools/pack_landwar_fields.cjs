/* 전장 원화의 가로세로 비율과 크기를 유지하고 게임용 WebP로 기록한다.
   저장소 루트에서 node tools/pack_landwar_fields.cjs */
const path=require('path'),fs=require('fs'),url=require('url');
const {chromium}=require('./procedural_art/node_modules/playwright-core');
(async()=>{
  const dir=path.resolve('art_sources/landwar-grid-20261215'), list=path.join(dir,'fields.json');
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--no-sandbox','--allow-file-access-from-files','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage();
    await page.goto(url.pathToFileURL(list).href);
    for (const src of JSON.parse(fs.readFileSync(list,'utf8'))) {
      const data=await page.evaluate(async file=>{
        const im=new Image();im.src=file;await im.decode();
        const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;
        cv.getContext('2d').drawImage(im,0,0);return cv.toDataURL('image/webp',.93).split(',')[1];
      },url.pathToFileURL(path.join(dir,src.file)).href);
      fs.writeFileSync('images/landwar/backgrounds/hf_'+src.name+'.webp',Buffer.from(data,'base64'));
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
