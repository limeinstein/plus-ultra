/* 실제 파일판의 산과 나무를 불러와 빛깔을 빼고 외곽선을 비교한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const out = process.env.OUT || path.join(root, 'tmp/terrain-foothills');

(async () => {
  const browser = await chromium.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      await G.TerrainArt.ready;
      G.State.save = () => {};
      G.Game.state = G.State.newGame({name:'지형 검사',nation:'PT',job:'explorer',age:24,
        birth:{m:4,d:12},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:G.LANGS.map(()=>1),diff:'normal'});
      G.Game.state.settings.res = .35;
    });
    await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
    assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
    const report = await page.evaluate(() => {
      const art=G.TerrainArt, look=G.FX.terrainBiomes.foothills;
      function canvas(w,h){
        const cv=document.createElement('canvas');
        cv.width=w;cv.height=h;
        return cv.getContext('2d',{willReadFrequently:true});
      }
      const v=G.Viewport, ctx=canvas(v.width,v.height), ids=()=>Object.keys(G.TERRAIN_ART.sprites);
      const crags=()=>ids().filter(id=>id.startsWith('detail-granite-crag-'));
      const samples=[], shapes=new Set();
      const sprite=art.sprite;
      art.sprite=function(c,id,x,y,w,h,shape,tint,group){
        if(shape!=null && /^tree-[a-z]+-[01]$/.test(id))shapes.add(shape);
        return sprite(c,id,x,y,w,h,shape,tint,group);
      };
      function frame(lon,lat,zoom){
        const camera={lon,lat,zoom}, point=(x,y)=>[v.cx+G.Geo.wrapLon(x-lon)*zoom,v.cy-(y+G.Terrain.lift(x,y)-lat)*zoom];
        let frames=0,maxDraw=0,stats;
        do {
          ctx.clearRect(0,0,v.width,v.height);
          art.draw(ctx,camera,point,null);
          stats=art.stats();maxDraw=Math.max(maxDraw,stats.drawMs);
          if(++frames>800)throw Error('숲 준비 시간 초과');
        } while(stats.pendingChunks);
        if(stats.trees>stats.visibleChunks*G.FX.terrainWorld.plantsPerChunk)throw Error('구역당 수량 초과');
        samples.push({lon,lat,zoom,frames,maxDraw,parts:stats.trees,crags:crags().length});
      }
      for(const [x,y] of [[9,46],[128,37],[137,36],[-121,38],[24,46],[44,42],[-109,44],[13,47]]){
        frame(x,y,155);
        if(crags().length===60)break;
      }
      // 넓은 지도로 돌아왔을 때 같은 나무와 암봉이 같은 자리에 있어야 한다.
      const pixels=()=>ctx.getImageData(0,0,v.width,v.height).data;
      frame(135.67,35.25,315);
      const first=pixels();
      frame(135.67,35.25,510);
      art.invalidate();
      frame(135.67,35.25,315);
      const second=pixels();
      let changed=0;
      for(let i=3;i<first.length;i+=4)if(first[i]!==second[i])changed++;
      art.sprite=sprite;
      const tile=canvas(96,96);
      const names={oak:'참나무',pine:'소나무',beech:'너도밤나무',birch:'자작나무',fir:'전나무',cedar:'삼나무',willow:'버드나무',
        poplar:'포플러',umbrella:'우산소나무',bamboo:'대나무',snowpine:'눈 쌓인 소나무',tamarisk:'위성류',acacia:'아카시아',emergent:'열대 교목',
        kapok:'케이폭',palm:'야자',fanpalm:'부채야자',mangrove:'맹그로브',tropical:'열대 활엽수'};
      const species=Object.keys(names), mountainNames=['외봉','쌍봉','톱날 능선','긴 등성이','층진 암벽'];
      const sheets={};
      function sheet(rows,cols,title,d,draw){
        const panel=canvas(cols*d+168,rows.length*d+90);
        panel.fillStyle='#192927';panel.fillRect(0,0,panel.canvas.width,72);
        panel.font='bold 24px Malgun Gothic';panel.fillStyle='#f6e4bd';panel.fillText(title,24,45);
        const distinct=new Map(), repeats=[];
        rows.forEach((name,row)=>{
          const y=72+row*d;
          panel.fillStyle=row%2?'#dfdccb':'#f4f0df';panel.fillRect(0,y,panel.canvas.width,d);
          panel.fillStyle='#21382e';panel.font='bold 16px Malgun Gothic';panel.fillText(name,22,y+d*.54);
          for(let i=0;i<cols;i++){
            tile.clearRect(0,0,96,96);
            draw(row,i);
            const p=tile.getImageData(0,0,96,96).data;
            // 투명도 절반 이상인 부분만 세고 색·입자 차이는 버린다.
            let mask='';
            for(let k=3;k<p.length;k+=4)mask+=p[k]>127?'1':'0';
            if(!mask.includes('1'))throw Error(name+' 그림 누락 '+i);
            if(distinct.has(mask))repeats.push([distinct.get(mask),name+' '+(i+1)]);
            else distinct.set(mask,name+' '+(i+1));
            panel.drawImage(tile.canvas,148+d*i,y,d,d);
          }
        });
        return {image:panel.canvas.toDataURL('image/png').split(',')[1],count:distinct.size,repeats};
      }
      sheets.trees=sheet(species.map(s=>names[s]),10,'나무 190가지     ·     기본 수종 19종 × 원형 2종 × 가지 모양 5종',96,(row,col)=>{
        const id='tree-'+species[row]+'-'+col%2;
        const m=art.metrics(id,90),scale=Math.min(1,90/m.height);
        art.sprite(tile,id,48-m.width*scale/2,92-m.height*scale,m.width*scale,m.height*scale,Math.floor(col/2),0);
      });
      sheets.peaks=sheet(mountainNames,look.crag.seeds,'암봉 60가지     ·     다섯 가지 산세와 열두 가지 바윗결',106,(row,col)=>{
        art.sprite(tile,'detail-granite-crag-'+(row*look.crag.seeds+col),0,0,96,96);
      });
      return {sheets,samples,changed,shapes:[...shapes].sort(),crags:crags().length};
    });
    fs.mkdirSync(out,{recursive:true});
    for(const [name,info] of Object.entries(report.sheets)){
      fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(info.image,'base64'));
      delete info.image;
    }
    fs.writeFileSync(path.join(out,'shapes.json'),JSON.stringify({...report,errors},null,2));
    console.log(JSON.stringify({...report,errors}));
    assert.equal(report.changed,0);
    assert.deepEqual(report.shapes,[0,1,2,3,4]);
    assert.equal(report.sheets.trees.count,190);
    assert.equal(report.sheets.peaks.count,60);
    assert.equal(report.crags,60);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
