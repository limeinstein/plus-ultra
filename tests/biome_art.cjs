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
      run(-60.25,-3.77,700,true);
      // 확대했던 숲이 새 화면보다 작은 네모로 남지 않아야 한다.
      const oldBuilds=art.stats().plateBuilds;
      const far={lon:-60.25,lat:-3.77,zoom:180};
      stage.clearRect(0,0,view.width,view.height);
      art.draw(stage,far,(x,y)=>[view.cx+G.Geo.wrapLon(x-far.lon)*far.zoom,
        view.cy-(y+G.Terrain.lift(x,y)-far.lat)*far.zoom],null);
      if(art.stats().plateBuilds===oldBuilds&&art.stats().trees)throw Error('이전 확대 그림이 남음');
      art.invalidate();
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
      // 예전 원화로 대체돼도 지형은 보인다. 새 산 그림판이 실제로 연결됐는지 따로 확인한다.
      const alpine=G.EXPLORATION_ALPINE,summits=new Set();
      if(!G.Img.has(alpine.key))throw Error('고산 그림판 누락');
      for(let j=0;j<5;j++)for(let k=0;k<5;k++){
        const id='massif-'+j+'-'+k,m=art.metrics(id,256);
        if(!m||m.height!==208)throw Error('고산 그림 칸 오류 '+id);
        summits.add(tile(id,0));
      }
      // 그림판에 산기슭 투명도를 입힐 때 옆 칸의 나무가 지워지지 않았는지도 본다.
      const world=G.EXPLORATION_REGIONS,regional=new Set();
      if(!G.Img.has(world.key))throw Error('지역 그림판 누락');
      for(const [id] of world.parts){
        const m=art.metrics(id,224);
        if(!m||m.height!==192)throw Error('지역 그림 칸 오류 '+id);
        regional.add(tile(id,0));
      }
      const plain=G.GRASSLAND,steppe=new Set();
      if(!G.Img.has(plain.key))throw Error('풀밭 그림판 누락');
      for(const [id] of plain.parts){
        const m=art.metrics(id,224);
        if(!m||m.height!==192)throw Error('풀밭 그림 칸 오류 '+id);
        steppe.add(tile(id,0));
      }
      // 좌표와 원래 지형을 고정해 구형 능선 보존, 사막 물가, 초원의 바위 언덕을 점검한다.
      const old={id:'detail-relief-temperate-1-0',crag:true};
      const at=(x,y)=>b.province(x,y,b.belts(Math.floor(x/2),Math.floor(y/2)));
      const kr=at(128.25,38.09),tz=at(34.87,-2.54),eg=at(32.61,25.7);
      let east=0,kopje=0,shelf=0;
      for(let i=0;i<400;i++){
        const r=b.localRidge(kr,128.25,38.09,{biome:4,elevation:950},.5,.22,i,3,old);
        if(r!==old)throw Error('설악산의 기존 능선이 사라짐');
        const branch=b.localRidge(kr,128.25,38.09,{biome:4,elevation:950},.5,.22,i,3,null);
        if(branch&&branch.id.startsWith('ridge-'))east++;
        const p=b.localRidge(tz,34.87,-2.54,{biome:7,elevation:1500},.49,.21,i,5,old);
        if(p&&p.id.startsWith('kopje-'))kopje++;
        const q=b.localRidge(eg,32,25.7,{biome:13,elevation:290},.58,.12,i,8,null);
        if(q&&q.id.startsWith('shelf-'))shelf++;
        if(b.localRidge(eg,32,25.7,{biome:13,elevation:290},.065,.12,i,8,null))throw Error('나일강 물가의 절벽');
      }
      if(east<1||kopje!==400||shelf<1)throw Error('지역별 바위 판정 '+[east,kopje,shelf]);
      const checks=[
        [118.17,30.14,'granite','pine'],[110.34,25.15,'karst','bamboo'],
        [-109.88,38.28,'mesa','juniper'],[150.31,-33.73,'sandstone','gum'],
        [21.5,-2.12,'rain','basin'],[86.79,27.83,'himalaya','fir'],[-77.6,-9.16,'andes','andes']
      ];
      for(const [x,y,rock,tree] of checks){
        const zone=b.province(x,y,b.belts(Math.floor(x/2),Math.floor(y/2)));
        if(!zone||zone[4]!==rock||zone[5]!==tree)throw Error('지역 경관 오류 '+rock);
      }
      for(let i=0;i<=100;i++){
        const z=b.province(-109.88,38.28,b.belts(-55,19));
        const tree=b.localTree(z,'palm',i/100,13,1350);
        if(tree!==7&&tree!=='pine')throw Error('콜로라도 고원에 야자나무가 남음');
      }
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
      return {samples,changed,groups:[...seen].sort(),result,dupes,relief,local,amazonForms:atlas.size,summits:summits.size,regional:regional.size,grassland:steppe.size,landforms:{east,kopje,shelf},
        images:{zones:save(zones),amazon:save(amazon),mountains:save(mountains),scatter:save(scatter)}};
    });
    for (const [name,bytes] of Object.entries(report.images))fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(bytes,'base64'));
    delete report.images;
    fs.writeFileSync(path.join(out,'biomes.json'),JSON.stringify({...report,errors},null,2));
    console.log(JSON.stringify({...report,errors}));
    assert.deepEqual(errors,[]);assert.deepEqual(report.groups,[0,1,2,3,4]);assert.equal(report.changed,0);
    assert.deepEqual(report.dupes,[]);assert.equal(report.amazonForms,60);
    assert.equal(report.grassland,40);assert.equal(report.regional,80);assert.equal(report.summits,25);assert.equal(report.result.alpine.land,25);
    for(const n of Object.values(report.relief))assert.equal(n,25);
    for(const area of Object.values(report.local))assert.deepEqual(area,{stonelet:7,tuft:7});
    for(const row of report.samples.filter(r=>r.wet))assert.equal(row.covered,0);
    assert.ok(report.samples.filter(r=>r.wet>0).length===2);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
