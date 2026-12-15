/* 달 바뀜, 해도 덧그리기, 발견 순서, 탐험 항로, 늦은 장면의 함대 갱신을 파일판에서 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome',
    args: ['--allow-file-access-from-files', '--use-angle=d3d11', '--enable-gpu'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : frame(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 120000 });
    await page.evaluate(async () => {
      const game = G.Game;
      const s = game.state = G.State.newGame({ name: '정찰 시험', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: { nav: 2 }, lg: [], diff: 'normal' });
      s.flags.prologue = true;
      Object.assign(s.settings, { res: .35, music: 0, sound: 0, autosave: false });
      await game.ensureGeo(); await game.prepareRenderer(); game.fit();
      await Promise.all([G.TerrainArt.ready,G.ChartArt.preload()]);
    });
    const forest = await page.evaluate(() => {
      const A=G.TerrainArt, s=G.Game.state, f=G.FX.terrainWorld, cities=G.CITY_DATA, old=s.date;
      const north={id:101,lon:11,lat:49,goods:['wheat'],founded:1480,until:1490};
      const south={id:102,lon:147,lat:-35,goods:['wheat']};
      const canvas=document.createElement('canvas'), v=G.Viewport;
      canvas.width=v.width; canvas.height=v.height;
      const ctx=canvas.getContext('2d'), cam={lon:11,lat:49,zoom:380};
      const project=(x,y)=>[v.cx+G.Geo.wrapLon(x-cam.lon)*cam.zoom,v.cy+(cam.lat-y)*cam.zoom];
      const draw=()=>{ctx.clearRect(0,0,v.width,v.height);A.draw(ctx,cam,project,{mode:'land'},0);return A.stats();};
      function settle(y,m,d=1) {
        s.date={y,m,d};
        const before=A.stats(), out={};
        for(let i=0;i<5000;i++){
          const a=draw();
          if(a.pendingChunks)continue;
          out.built=(a.chunkBuilds||0)-(before.chunkBuilds||0);
          out.replaced=(a.cropRebuilds||0)-(before.cropRebuilds||0);
          out.painted=(a.plateBuilds||0)-(before.plateBuilds||0);
          out.trees=a.trees;
          return out;
        }
        throw Error('숲 판 준비 시간 초과');
      }
      const budget=f.chunkBudgetMs;
      try {
        G.CITY_DATA=[north,south]; A.invalidate();
        const start=settle(1480,6), july=settle(1480,7), sept=settle(1480,9);
        // 한 걸음만 허용해 옛 숲이 남는지, 계절을 되돌리면 진행 중인 교체가 취소되는지 본다.
        f.chunkBudgetMs=-1; s.date={y:1480,m:10,d:1};
        const during=draw(); f.chunkBudgetMs=budget;
        const cancel=settle(1480,9), oct=settle(1480,10), jan=settle(1481,1);
        const march=settle(1481,3), end=settle(1490,3), absent=settle(1479,3), founded=settle(1480,3);
        north.id=200;north.until=0;
        settle(1521,8,12);
        const fall=settle(1521,8,13);
        cam.lon=south.lon;cam.lat=south.lat;
        settle(1480,1);
        const april=settle(1480,4), august=settle(1480,8), spring=settle(1480,9);
        return {start,july,sept,remaining:during.trees,pending:during.pendingChunks,cancel,oct,jan,march,end,absent,founded,fall,april,august,spring};
      } finally {G.CITY_DATA=cities;s.date=old;f.chunkBudgetMs=budget;A.invalidate();}
    });
    console.log({forest});
    assert(forest.start.trees>0 && forest.pending>0 && forest.start.trees===forest.remaining);
    for (const k of ['july','sept','cancel','jan','absent','august']) {
      assert.equal(forest[k].built,0,k); assert.equal(forest[k].painted,0,k);
    }
    for (const k of ['oct','march','end','founded','fall','april','spring']) {
      const cells=['april','spring'].includes(k)?1:3;
      assert.equal(forest[k].replaced,cells,k); assert.equal(forest[k].built,cells,k);
      assert.equal(forest[k].painted,1,k);
    }
    const charts = await page.evaluate(() => {
      const s=G.Game.state, old=s.chartPasses, raw=G.Geo.sdfRaw, A=G.ChartArt;
      const read=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      const diff=(a,b)=>a.reduce((n,v,i)=>n+Number(v!==b[i]),0);
      try {
        const w=284,h=194, cache={mini:true}, world={};
        s.chartPasses=new Uint8Array(720*360).fill(4);
        const box={lon0:-12,lon1:5.75,lat0:35,lat1:47.125};
        A.terrain(w,h,box,cache);
        let calls=0, yields=0, part;
        G.Geo.sdfRaw=(...a)=>{calls++;return raw(...a);};
        box.lon0++;box.lon1++;
        const steps=A.terrainSteps(w,h,box,cache);
        do {part=steps.next();if(!part.done)yields++;} while(!part.done);
        const moved=calls; calls=0;
        const mini=diff(read(part.value),read(A.terrain(w,h,box)));
        const cold=calls;
        G.Geo.sdfRaw=raw;
        const big={lon0:-180,lon1:180,lat0:-80,lat1:80};
        A.terrain(720,320,big,world);
        s.chartPasses.fill(0,60*720,75*720);s.chartPasses.fill(2,95*720,125*720);
        const delta=diff(read(A.terrain(720,320,big,world)),read(A.terrain(720,320,big)));
        return {moved,cold,yields,mini,delta};
      } finally {s.chartPasses=old;G.Geo.sdfRaw=raw;}
    });
    console.log({charts});
    assert(charts.yields>1 && charts.moved>0 && charts.moved<charts.cold/10);
    assert.equal(charts.mini,0);assert.equal(charts.delta,0);
    const opened = await page.evaluate(async () => {
      const art=G.ChartArt, terrain=art.terrain, s=G.Game.state, counts=[];
      let built=0;
      art.terrain=function(w,h,...args){
        if(w===1440 && h===620)built++;
        return terrain.call(this,w,h,...args);
      };
      G.ChartView.invalidate();
      try {
        for(let i=0;i<3;i++){
          const host=document.body.appendChild(document.createElement('div'));
          if(i===1)s.day++;
          if(i===2)G.State.surveyChart(-35,15,5);
          G.ChartView.mount(host,{});
          await Promise.resolve();
          counts.push(built);host.remove();
          await Promise.resolve();
        }
      } finally {art.terrain=terrain;}
      return counts;
    });
    console.log({opened});assert.deepEqual(opened,[1,1,2]);
    const routes = await page.evaluate(() => {
      const sf=G.SeaFolk, ex=G.EXPEDITIONS.find(e=>e.id==='colon0'), [start,end]=sf.span(ex);
      const s=G.Game.state; s.date={y:1480,m:7,d:6};
      let slices=0;
      while(!sf.prepareTracks())if(++slices>2000)throw Error('항로 준비 시간 초과');
      const full=sf.track(ex);
      for(let t=start;t<=end;t+=.25) {
        const i=full.findIndex((p,i)=>i&&p.t>=t);
        const a=full[i-1],b=full[i],k=b.t>a.t?(t-a.t)/(b.t-a.t):1;
        const point=sf.posAt(ex,t);
        if(point.lon!==a.lon+G.Geo.wrapLon(b.lon-a.lon)*k||point.lat!==a.lat+(b.lat-a.lat)*k)throw Error('항로 위치 불일치 '+t);
      }
      return {slices,positions:(end-start)*4+1};
    });
    console.log({routes});
    const sense = await page.evaluate(() => {
      const X=G.Explore,D=G.Disc,B=G.BioHide,s=G.Game.state;
      const places=G.DISCOVERIES.filter(d=>d.how==='land'&&Number.isFinite(d.lon)).filter((_,i)=>i%23===0);
      places.push({lon:-179.95,lat:1},{lon:180,lat:49},{lon:127,lat:37});
      let checks=0, found=0;
      for(const p of places)for(const mode of ['land','sea']) {
        const boost=3, lon=p.lon-.76, lat=p.lat;
        const sea=X.seaRange()*boost, shore=X.coastRange()*boost, land=X.landRange()*boost;
        const here=[], fled=[];
        for(const d of G.DISCOVERIES) {
          if(!['land','sea'].includes(d.how)||s.marks?.[d.id]||D.foundByMe(d.id)||G.SeaMonsters.is(d.id))continue;
          if(!D.available(d)||d.bookOnly&&!s.hints[d.id]||mode==='land'&&B.hidden(d))continue;
          const moved=mode==='land'&&B.fled(d), q=moved||d;
          const r=mode==='sea'?(d.how==='sea'?sea:shore):(d.how==='land'?land:0);
          const dist=G.Geo.dist(lon,lat,q.lon,q.lat);
          if(dist<r*D.clueK(d.id,'sense')&&dist>(d.r||.3)*.9)(moved?fled:here).push({d,dist});
        }
        const expected=here.concat(fled).sort((a,b)=>a.dist-b.dist), actual=X.sense(mode,lon,lat,boost);
        if(expected.length!==actual.length||expected.some((a,i)=>a.d!==actual[i].d||a.dist!==actual[i].dist))throw Error('정찰 결과 불일치 '+p.id+mode);
        checks++; found+=actual.length;
      }
      return {checks,found};
    });
    console.log({sense});assert(sense.found>0);
    const art = await page.evaluate(() => {
      const V=G.VolcanoArt, site=G.VOLCANOES.find(v=>!V.skin(v));
      const cam={lon:site.lon,lat:site.lat,zoom:4000}, date=G.Game.state.date;
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
      const pixels=()=>ctx.getImageData(0,0,300,150).data;
      let slices=0, time=performance.now(), month=date.m;
      try {
        Object.defineProperty(performance,'now',{configurable:true,value:()=>++time});
        while(!V.prepare(cam))if(++slices>1000)throw Error('화산 준비 시간 초과');
        date.m=month%12+1;
        if(!V.prepare(cam))throw Error('달이 바뀌어 화산 바탕을 다시 만듦');
      } finally {delete performance.now;date.m=month;}
      V.map(ctx,cam,()=>[150,75]);
      const volcano=pixels().some(Boolean);
      const F=G.SeaFX.create();
      F.et=1; F.type='caravel';
      for(let i=0;i<50;i++)F.trail.push({x:i*3,y:10,px:0,py:1,s:.7,lat:.3,t0:i/50,seed:.57,side:1,slip:.4,turn:.3});
      for(let k=0;k<4;k++)F.parts.push({x:k*5,y:4,k,seed:.3,angle:.45,life:2,age:.3,s0:2,s1:4,a0:.7});
      let calls=0;
      function wake(linear){
        ctx.clearRect(0,0,300,150); calls=0;
        G.SeaFX.draw(F,ctx,(x,y)=>{calls++;return [20+x,60+y];},1,55,25,linear);
        return pixels();
      }
      const normal=wake(false), linear=wake(true);
      return {volcano,slices,calls,same:normal.some(Boolean)&&normal.every((x,i)=>x===linear[i])};
    });
    console.log({art});assert(art.volcano&&art.slices>0&&art.same&&art.calls===3);
    const fleet = await page.evaluate(() => {
      const P=G.Ship3D, c=G.FX.ship3d, ctx=document.createElement('canvas').getContext('2d');
      const ships=Array.from({length:14},(_,i)=>Object.assign(G.Art.shipLook('caravel',{}),{sid:'qa'+i,lead:i===13}));
      let clock=performance.now(), frames=[], keys=[], current;
      const original=CanvasRenderingContext2D.prototype.drawImage, prev=c.fair;
      try {
        Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
        // 실제 WebGL 그림을 배마다 보관한 판에 옮기는 순간을 세어, 맨 끝의 기함과 대기하던 배까지 확인한다.
        CanvasRenderingContext2D.prototype.drawImage=function(...args){
          if(this!==ctx && args[0] instanceof HTMLCanvasElement && args.length===9)current.push(this.canvas);
          return original.apply(this,args);
        };
        for(const spec of ships){
          current=[];
          if(!P.draw(ctx,80,80,0,55,spec,0,true))throw Error('모형 준비 실패');
          keys.push(current.at(-1));
        }
        function step(ms){
          clock+=ms;current=[];
          const before=P.debug().frames;
          P.beginFrame();
          for(const spec of ships)P.draw(ctx,80,80,0,55,spec,0);
          P.endFrame();
          frames.push(P.debug().frames-before);
          return current.map(cv=>keys.indexOf(cv));
        }
        c.fair=false;step(600);
        c.fair=true;
        const updated=Array.from({length:6},()=>step(600));
        const fast=step(5);
        return {frames,updated,fast};
      } finally {delete performance.now;c.fair=prev;CanvasRenderingContext2D.prototype.drawImage=original;}
    });
    console.log({fleet:JSON.stringify(fleet)});
    assert.equal(fleet.frames[0],14);
    assert(fleet.frames.slice(1).every(n=>n>0&&n<=4));
    assert(fleet.updated.every(a=>a.includes(13))&&fleet.fast.includes(13));
    assert.equal(new Set(fleet.updated.flat()).size,14);
    assert.deepEqual(errors,[]);
    console.log('항해·탐험·해전 긴 장면 회귀 시험 통과');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

