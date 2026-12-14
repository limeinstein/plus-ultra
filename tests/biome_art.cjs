/* 실제 지도 부품의 투명도·군락 개수, 우림 수로와 고산의 표시를 파일판에서 확인한다. */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..'),out=process.env.OUT||path.join(root,'tmp/biome-art');
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const errors=[],page=await browser.newPage({viewport:{width:960,height:540}});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.evaluate(async()=>{
      await G.Game.ensureGeo();
      await G.TerrainArt.ready;
      G.State.save=()=>{};
      const s=G.Game.state=G.State.newGame({name:'지면 확인',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:G.LANGS.map(()=>1),diff:'normal'});
      s.settings.res=.35;
    });
    await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
    assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
    const report=await page.evaluate(()=>{
      const art=G.TerrainArt,b=G.BiomeArt,view=G.Viewport,fx=G.FX.terrainBiomes.regions;
      function make(width,height){
        const cv=document.createElement('canvas');cv.width=width;cv.height=height;
        return cv.getContext('2d',{willReadFrequently:true});
      }
      const stage=make(view.width,view.height),draw=art.sprite,seen=new Set();
      art.sprite=function(c,id,x,y,w,h,shape,tint,group){
        if(group!=null)seen.add(group);
        return draw.apply(this,arguments);
      };
      const samples=[];
      function run(lon,lat,zoom,river){
        const cam={lon,lat,zoom};
        function screen(x,y){return [view.cx+G.Geo.wrapLon(x-lon)*zoom,view.cy-(y+G.Terrain.lift(x,y)-lat)*zoom];}
        let frames=0;
        do{
          stage.clearRect(0,0,view.width,view.height);
          art.draw(stage,cam,screen,null);
          if(++frames>700)throw Error('구역 준비 초과');
        }while(art.stats().pendingChunks);
        const stats=art.stats();
        if(stats.trees>stats.visibleChunks*G.FX.terrainWorld.plantsPerChunk)throw Error('구역 상한 초과');
        let wet=0,covered=0;
        const rgba=stage.getImageData(0,0,view.width,view.height).data;
        if(river)for(let j=4;j<view.height;j+=6)for(let i=4;i<view.width;i+=6){
          const x=G.Geo.wrapLon(lon+(i+.5-view.cx)/zoom),y=lat+(view.cy-j-.5)/zoom;
          const at=G.Terrain.unproject(x,y),flow=G.Hydro.at(...at);
          if(!flow||flow.signed>-.015)continue;
          wet++;if(rgba[(j*view.width+i)*4+3]>25)covered++;
        }
        samples.push({lon,lat,zoom,frames,parts:stats.trees,wet,covered});
        return rgba;
      }
      run(9.42,46.65,210);
      const first=run(-60.25,-3.77,465,true);
      run(-60.25,-3.77,700,true);art.invalidate();
      const next=run(-60.25,-3.77,465,false);
      let changed=0;
      for(let i=3;i<next.length;i+=4)if(next[i]!==first[i])changed++;
      art.sprite=draw;
      const names={rain:'아마존 습지',alpine:'고산',north:'북극',south:'남극',tundra:'툰드라',sand:'사막',field:'초원'};
      const cell=make(104,96),result={},dupes=[];
      function tile(id,group){
        cell.clearRect(0,0,104,96);
        const m=art.metrics(id,100),ratio=Math.min(1,90/m.height);
        if(!draw(cell,id,52-m.width*ratio*.5,92-m.height*ratio,m.width*ratio,m.height*ratio,0,0,group))throw Error(id);
        const p=cell.getImageData(0,0,104,96).data;
        let mask='';for(let i=3;i<p.length;i+=4)mask+=p[i]>=100?'1':'0';
        if(!mask.includes('1'))throw Error('그림이 빔 '+id);
        return mask;
      }
      function panel(w,h,title){
        const c=make(w,h);c.fillStyle='#eee9d7';c.fillRect(0,0,w,h);c.fillStyle='#143530';c.fillRect(0,0,w,68);
        c.fillStyle='#f4e2b4';c.font='bold 21px Malgun Gothic';c.fillText(title,21,42);
        c.fillStyle='#20372e';c.font='bold 16px Malgun Gothic';return c;
      }
      const zones=panel(1230,70+7*134,'지형과 식생    ·    지역마다 지형 25가지와 식생 25가지 중 5가지씩');
      const amazon=panel(1176,70+6*131,'아마존 식생    ·    기존 원화 12개와 원화마다 다른 군락 5가지');
      Object.keys(names).forEach((z,row)=>{
        const cy=68+row*134;
        if(row%2){zones.fillStyle='#d7d6c8';zones.fillRect(0,cy,1230,134);}
        zones.fillStyle='#20372e';zones.fillText(names[z],18,cy+70);
        result[z]={};
        for(const plant of [false,true]){
          const masks=new Map();
          for(let f=0;f<5;f++)for(let seed=0;seed<5;seed++){
            const id=b.id(z,plant,f,seed),mask=tile(id,0);
            if(masks.has(mask))dupes.push([masks.get(mask),id]);else masks.set(mask,id);
            if(seed===f)zones.drawImage(cell.canvas,116+(plant?551:0)+f*108,cy+8);
          }
          result[z][plant?'plants':'land']=masks.size;
        }
      });
      const families={temperate:'온대',tropic:'열대 산지'};
      const mountains=panel(1180,626,'숲과 암벽    ·    온대와 열대의 산 다섯 계열, 지역마다 25가지');
      const scatter=panel(1600,70+9*111,'작은 돌과 풀    ·    지역마다 일곱 모습씩');
      const relief={},local={};
      Object.keys(families).forEach((z,row)=>{
        const masks=new Set();
        for(let j=0;j<5;j++)for(let k=0;k<5;k++){
          masks.add(tile(b.id(z,false,j,k),0));
          mountains.drawImage(cell.canvas,59+row*579+107*k,77+j*106);
        }
        relief[z]=masks.size;
        mountains.fillText(families[z],62+row*579,610);
      });
      const labels={...families,...names};
      Object.keys(labels).forEach((z,row)=>{
        local[z]={};
        const cy=68+row*111;
        if(row%2){scatter.fillStyle='#d7d6c8';scatter.fillRect(0,cy,1600,111);}
        scatter.fillStyle='#20372e';scatter.fillText(labels[z],18,cy+66);
        for(const kind of ['stonelet','tuft']){
          const masks=new Set();
          for(let j=0;j<fx.scatter.forms;j++){
            masks.add(tile('detail-'+kind+'-'+z+'-'+j+'-0',0));
            scatter.drawImage(cell.canvas,112+(kind==='tuft'?752:0)+103*j,cy);
          }
          local[z][kind]=masks.size;
        }
      });
      const atlas=new Set(), base=G.AMAZON_FOLIAGE.parts;
      base.forEach(([id],i)=>{
        for(let g=0;g<fx.groups.length;g++){
          atlas.add(tile(id,g));
          amazon.drawImage(cell.canvas,(i%2)*579+34+g*106,76+Math.floor(i/2)*131);
        }
      });
      const save=c=>c.canvas.toDataURL('image/png').split(',')[1];
      return {samples,changed,groups:[...seen].sort(),result,dupes,relief,local,amazonForms:atlas.size,
        images:{zones:save(zones),amazon:save(amazon),mountains:save(mountains),scatter:save(scatter)}};
    });
    for (const [name,bytes] of Object.entries(report.images))fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(bytes,'base64'));
    delete report.images;
    fs.writeFileSync(path.join(out,'biomes.json'),JSON.stringify({...report,errors},null,2));
    console.log(JSON.stringify({...report,errors}));
    assert.deepEqual(errors,[]);assert.deepEqual(report.groups,[0,1,2,3,4]);assert.equal(report.changed,0);
    assert.deepEqual(report.dupes,[]);assert.equal(report.amazonForms,60);
    for(const n of Object.values(report.relief))assert.equal(n,25);
    for(const area of Object.values(report.local))assert.deepEqual(area,{stonelet:7,tuft:7});
    for(const row of report.samples.filter(r=>r.wet))assert.equal(row.covered,0);
    assert.ok(report.samples.filter(r=>r.wet>0).length===2);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
