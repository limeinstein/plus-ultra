/* 제보 262. 항해 중 해도 확대·복구, 미니 해도, 그래픽 장치를 열지 못한 첫 출항을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const baseline = process.argv.includes('--baseline');
  const browser = await chromium.launch({
    channel: 'chrome', args: ['--no-sandbox','--use-angle=d3d11','--enable-gpu','--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({viewport:{width:960,height:540},locale:'ko-KR'});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({contentType:'text/css',body:''}));
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    page.setDefaultTimeout(120000);
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.G?.Game?.sceneName==='title' && !G.Loader.shown());
    const result = await page.evaluate(async baseline => {
      const {Game, Geo, ChartView, ChartArt, Explore, Disc} = G;
      await Game.ensureGeo();
      const s = Game.state = G.State.newGame({name:'해도 검사',nation:'PT',job:'explorer',age:24,birth:{m:2,d:1},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      s.settings.res=.35;
      const home=G.CITY_DATA[s.player.home], frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const d=G.DISCOVERIES.find(d=>['sea','land'].includes(d.how) && Geo.dist(home.lon,home.lat,d.lon,d.lat)<10 &&
        !Disc.foundByMe(d.id) && Disc.available(d) && !G.SeaMonsters.is(d.id));
      s.marks={[d.id]:{t:s.day,mode:'rumor',u:1.2}}; Explore.ver++;
      const snapshot=JSON.stringify(s.marks);
      await ChartArt.preload();
      const host=document.createElement('div');
      document.body.appendChild(host);
      const work=[], original=ChartArt.terrainSteps;
      let lastTerrain;
      ChartArt.terrainSteps=function* (...args) {
        const task=original(...args);
        while(true){
          const start=performance.now(), part=task.next();
          work.push(performance.now()-start);
          if(part.done){ lastTerrain=part.value; return part.value; }
          yield;
        }
      };
      function visible(cv) {
        const rgba=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
        return !cv.hidden && rgba.some((x,i)=>i%4===3 && x>0);
      }
      const t=performance.now();
      const api=ChartView.mount(host,{w:1100,h:560,center:[home.lon,home.lat],span:60});
      const open=performance.now()-t, mist=host.querySelector('.discovery-map-mist');
      if(!visible(mist)||api.marks().length!==1)throw Error('첫 화면의 단서 누락');
      const start=performance.now();
      for (let n=0;n<5;n++) {
        api.view.lon+=.1;api.view.span-=2;api.redraw();
      }
      const pan=performance.now()-start;
      if(baseline) await new Promise(r=>setTimeout(r,750));
      else {
        const until=performance.now()+15000;
        while(api.pending() && performance.now()<until)await frame();
        if(api.pending())throw Error('해도 완성 지연');
      }
      const max=Math.max(...work), count=work.length;
      function lose(cv) {
        cv.getContext('2d').clearRect(0,0,cv.width,cv.height);
        cv.dispatchEvent(new Event('contextrestored'));
      }
      lose(mist);
      await frame();await frame();
      const restored=visible(mist);
      const stats={open,pan,max,count,restored};
      if(baseline)return stats;
      if(!restored||JSON.stringify(s.marks)!==snapshot)throw Error('해도 복구 실패');
      mist.getContext('2d').clearRect(0,0,mist.width,mist.height);
      document.dispatchEvent(new Event('visibilitychange'));
      await frame();await frame();
      if (!visible(mist)) throw Error('탭에 돌아온 뒤 단서 누락');
      // 이동한 최종 위치의 지형을 기존 동기식과 화소 단위로 비교한다.
      const v=api.view, half=v.span/2, height=half*560/1100, completed=lastTerrain;
      const expected=ChartArt.terrain(1100,560,{lon0:v.lon-half,lon1:v.lon+half,lat0:v.lat-height,lat1:v.lat+height});
      const pixels=cv=>cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
      const ref=pixels(expected), actual=pixels(completed);
      stats.identical=actual.length===ref.length && actual.every((value,i)=>value===ref[i]);
      if(!stats.identical)throw Error('마지막 확대 위치의 해도 불일치');
      // 긴 항로를 요청한 뒤 확대·이동해도 한 번만 계산하고 같은 길을 남긴다.
      const list=G.Routes.list, path=G.Nav.pathSteps, dest=G.CITY_DATA.find(c=>c && c.name==='캘리컷');
      let searches=0;
      G.Routes.list=()=>[{a:home.id,b:dest.id,open:true}];
      G.Routes.touch();
      G.Nav.pathSteps=function* (...args){ searches++; return yield* path(...args); };
      api.view.span=360; api.redraw(); api.redraw();
      if(searches)throw Error('화면을 그릴 때 긴 항로를 한꺼번에 계산함');
      const until=performance.now()+30000;
      while(api.pending() && performance.now()<until)await frame();
      if(api.pending()||searches!==1)throw Error('항로 계산 누락 또는 중복 '+searches);
      const a=home.dock||[home.lat,home.lon], b=dest.dock||[dest.lat,dest.lon];
      const startSea=G.Nav.nearestSea(a[1],a[0],12)||[a[1],a[0]];
      const direct=G.Nav.path(startSea[0],startSea[1],b[1],b[0]);
      const route=ChartView.routePath(home.id,dest.id);
      if(!route||JSON.stringify(route.slice(1))!==JSON.stringify(direct))throw Error('바닷길 좌표 불일치');
      stats.route=route.length;
      G.Routes.list=list;G.Routes.touch();G.Nav.pathSteps=path;
      api.view.span=50;
      api.view.lon+=1;api.redraw();
      host.remove();await frame();await frame();
      if(api.pending())throw Error('창을 닫아도 작업이 남음');
      // 해도 장식이 한 번 실패한 뒤 다음 열기에서 다시 읽히는지 확인한다.
      const images=G.Img;
      try {
        let reads=0;
        G.Img={get:()=>null,has:()=>true,load:async()=>++reads>G.FX.chart.motifs.length?{}:null};
        const initial=ChartArt.revision;
        await ChartArt.preload();
        if(ChartArt.revision!==initial)throw Error('오류 난 그림으로 해도 교체');
        await ChartArt.preload();
        if(ChartArt.revision!==initial+1)throw Error('해도 장식 재시도 실패');
      } finally { G.Img=images; }
      // 지도 장치만 쓸 수 없는 환경. 이때도 뱃길과 수첩의 단서는 살아 있어야 한다.
      const world=Game.canvases().world, get=world.getContext;
      world.getContext=function(kind,...args){return kind==='webgl2'?null:get.call(this,kind,...args);};
      Game.renderer=null;
      Game.go('sea',{depart:home.id});
      const sea=G.Scenes.sea;
      for(let i=0;i<8;i++)sea.update(1/60);
      const mini=document.querySelector('.discovery-map-mist');
      if(!mini||!visible(mini))throw Error('작은 해도 단서 누락');
      lose(mini); await frame();
      for(let i=0;i<3;i++)sea.update(1/60);
      stats.mini=visible(mini);
      const markers=Explore.markers;
      Explore.markers=()=>[{d,lon:-179,lat:0}];
      G.Info.chartOverlay(document.createElement('canvas').getContext('2d'),284,194,
        {lon0:159,lon1:199,lat0:-14,lat1:14},{ship:{lon:179,lat:0},layers:{ground:document.createElement('canvas').getContext('2d'),mist:mini.getContext('2d')}});
      stats.wrap=visible(mini);
      Explore.markers=markers;
      stats.backup=!!sea.runtime().backupMap && visible(sea.runtime().backupMap.cv);
      stats.ready=Game.sceneName==='sea' && !G.UI.busy() && JSON.stringify(s.marks)===snapshot;
      world.getContext=get;
      stats.retry=Game.ensureRenderer() && !!Game.renderer;
      sea.update(1/30);
      stats.released=!sea.runtime().backupMap;
      // 실제 갱신 간격의 차이 없이 같은 60장, 직진하는 두 척의 모형 갱신 횟수를 비교한다.
      const ships=G.Ship3D, ctx=document.createElement('canvas').getContext('2d');
      const normal=Game.sceneryBusy;
      let clock=performance.now();
      Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
      function straight(busy) {
        const before=ships.debug().frames;
        Game.sceneryBusy=busy;
        for(let i=0;i<60;i++){
          clock+=1000/60;
          ships.beginFrame(true);
          try {
            for(let j=0;j<2;j++){
              const spec={type:'galleon',sid:'test-'+busy+j,lead:j===0,flag:'#1d3f7a',rig:{fill:.9}};
              if(!ships.draw(ctx,80,60,.3,80,spec,i/60,true))throw Error('선박 갱신 실패');
            }
          } finally { ships.endFrame(); }
        }
        return ships.debug().frames-before;
      }
      try { stats.normal=straight(false);stats.busy=straight(true); }
      finally {delete performance.now;Game.sceneryBusy=normal;}
      return stats;
    },baseline);
    console.log(JSON.stringify(result));
    if(!baseline) {
      assert(result.restored && result.mini && result.wrap && result.backup && result.ready && result.retry && result.released);
      assert(result.count>10);
      assert(result.busy>0 && result.busy<result.normal);
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
