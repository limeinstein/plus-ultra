/* 원본 게임의 지면 투영과 수로에서 자연 발견물의 물가를 읽어 연속 길이로 저장한다. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('../procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..'),output=path.join(root,'js/data/nature_water_masks.js');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--no-sandbox']});
  try{
    const page=await browser.newPage();await page.addInitScript(()=>{requestAnimationFrame=()=>0;});
    await page.route(/^https?:/,r=>r.fulfill({body:'',contentType:'text/css'}));
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
    const rows=await page.evaluate(async()=>{
      await G.Game.ensureGeo();
      const rows={};
      for(const id of Object.keys({...G.LANDSCAPE_SEAS,...G.LANDSCAPE_RIVERS,...G.LANDSCAPE_LAKE_POINTS}).sort()){
        const d=G.DISC[id],view=G.NatureWater.layout(d,360);
        if(!view.seaSurface.mask)continue;
        const {key,canvas}=G.NatureWater.makeMask(d,view,true);
        const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
        let value=data[3],count=0,packed='';
        for(let i=3;i<data.length;i+=4){
          if(data[i]!==value||count===255){packed+=String.fromCharCode(count,value);value=data[i];count=0;}
          count++;
        }
        packed+=String.fromCharCode(count,value);
        rows[id]=[key,btoa(packed)];
      }return rows;
    });
    const lines=Object.keys(rows).map(id=>'    '+JSON.stringify(id)+':'+JSON.stringify(rows[id]));
    const source='/* tools/map_ruins/bake_water.cjs가 원본 지도에서 읽은 수면 경계. */\n'+
      "(function(G){\n  'use strict';\n  G.NATURE_WATER_MASKS={\n"+lines.join(',\n')+"\n  };\n})(window.G=window.G||{});\n";
    if(process.argv.includes('--check')){
      if(fs.readFileSync(output,'utf8').replace(/\r\n/g,'\n')!==source)throw Error('현재 게임 지형과 물가 판이 다릅니다.');
    }else fs.writeFileSync(output,source);
    console.log(Object.keys(rows).length+'곳 · '+Buffer.byteLength(source)+'바이트');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
