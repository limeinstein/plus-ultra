/* file://에서 해도 준비와 항해 도중의 그래픽 장치 복구, 함대 그림의 크기와 재사용을 확인한다.
   node tests/sea_memory.cjs [--gpu] [--touch] */
'use strict';
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..'), gpu = process.argv.includes('--gpu'), touch = process.argv.includes('--touch');
const screen = touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }
                     : { viewport: { width: 960, height: 540 } };
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--allow-file-access-from-files', '--no-sandbox', '--enable-unsafe-swiftshader',
      ...(gpu ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader'])]
  });
  try {
    const page = await browser.newPage(screen), errors = [], report = { gpu, touch };
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      const raf = requestAnimationFrame;
      window.requestAnimationFrame = fn => {
        if (fn.name !== 'loop') return raf(fn);
        window.step = fn; return 0;
      };
      window.lose = async cv => {
        const gl = cv.getContext('webgl2'), ext = gl.getExtension('WEBGL_lose_context');
        const event = await new Promise(resolve => {
          cv.addEventListener('webglcontextlost', resolve, { once: true }); ext.loseContext();
        });
        if (!event.defaultPrevented) throw Error('장치 복구 요청 누락');
        window.restore = () => new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(Error('장치 복원 시간 초과')), 90000);
          cv.addEventListener('webglcontextrestored', () => { clearTimeout(timer); resolve(); }, { once: true });
          setTimeout(() => ext.restoreContext(), 100);
        });
      };
    });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded' });
    report.early = await page.evaluate(async () => {
      const g = G.Game, cv = g.canvases().world;
      if (g.renderer) throw Error('첫 준비가 이미 끝남');
      const pending = g.compileRenderer();
      await lose(cv); await pending;
      await g.ensureGeo();
      if (!g.ensureRenderer() || !g.renderer.lost) throw Error('복구 대기 실패');
      await restore();
      return { restored: !g.renderer.lost, geo: G.Geo.size(), parallel: !!pending };
    });
    assert(report.early.restored);
    assert.equal(report.early.geo.W, 4096);
    report.music = await page.evaluate(async () => {
      const files = Object.values(G.MUSIC_FILES), bad = [];
      const audio = new Audio();
      audio.preload = 'metadata';
      for (const file of files) {
        await new Promise(resolve => {
          audio.onloadedmetadata = () => { if (!(audio.duration > 0)) bad.push(file); resolve(); };
          audio.onerror = () => { bad.push(file); resolve(); };
          audio.src = file.split('/').map(encodeURIComponent).join('/');
        });
      }
      return { count: files.length, bad };
    });
    assert.equal(report.music.count, fs.readdirSync(path.join(root, 'music')).filter(f => f.endsWith('.mp3')).length);
    assert.deepEqual(report.music.bad, []);
    await page.evaluate(async () => {
      const game = G.Game, s = game.state = G.State.newGame({ name:'복구 확인', nation:'PT', job:'explorer', age:22,
        birth:{m:4,d:12}, st:{str:60,int:60,mar:60,cha:60}, sk:{}, lg:[], diff:'normal' });
      s.settings.res = 1;
      window.original = s;
      s.fleet.ships = ['galleon','caravel','junk','galley','carrack'].map(id => G.R.newShip(id));
      await game.prepareRenderer();
      game.go('city', { cityId:0, load:true });
    });
    await page.waitForFunction(() => G.Town.active() && !G.Img.busy());
    report.departure = await page.evaluate(async () => {
      const g = G.Game, r = g.renderer;
      await g.prepare();
      g.go('sea', {depart:0});
      const st = G.Scenes.sea.runtime(); st.paused = true;
      for (let i = 0; i < 4; i++) g.scene.update(0);
      await r.finish();
      const gl = r.gl, info = gl.getExtension('WEBGL_debug_renderer_info');
      return { size:[gl.drawingBufferWidth,gl.drawingBufferHeight], settings:g.state.settings.res,
        device:gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        builds:G.Ship3D.debug().builds, img:G.Img.cacheStats(), error:gl.getError() };
    });
    assert.deepEqual(report.departure.size, touch ? [2532,1170] : [960,540]);
    assert.equal(report.departure.settings, 1);
    assert.equal(report.departure.error, 0);
    assert(report.departure.img.bytes <= report.departure.img.limitBytes);
    assert(report.departure.img.limitBytes <= (touch ? 80 : 144) * 1048576);
    report.sea = await page.evaluate(async () => {
      const g = G.Game, r = g.renderer, gl = r.gl;
      const v = {lon:-13,lat:35,zoom:154,cssWidth:G.Viewport.width,wind:[.5,.3],quality:1,time:4.3};
      function sample() {
        r.draw(v);
        const w=gl.drawingBufferWidth, h=gl.drawingBufferHeight, px=new Uint8Array(128*128*4);
        gl.readPixels(w/2-64,h/2-64,128,128,gl.RGBA,gl.UNSIGNED_BYTE,px);
        let hash=0, blue=0;
        for(let i=0;i<px.length;i+=4){
          if(px[i+2]>px[i] && px[i+1]>px[i]) blue++;
          hash=(Math.imul(hash,31)+px[i]+px[i+1]*3+px[i+2]*7)|0;
        }
        return {hash,blue,w,h};
      }
      r.invalidate();
      const before=sample(), time=g.time, loc=JSON.stringify(g.state.loc);
      await lose(r.canvas);
      for(let i=1;i<=20;i++)step(10000+i*50);
      const paused=r.lost && g.time===time && loc===JSON.stringify(g.state.loc);
      await restore();
      const after=sample(), single=!r.caches[1];
      step(11100);
      return {before,after,paused,single,resumed:g.time>time && g.state===original && !r.lost,error:gl.getError()};
    });
    assert(report.sea.before.blue > 1000 && report.sea.paused && report.sea.single && report.sea.resumed);
    assert.deepEqual(report.sea.after,report.sea.before);
    assert.equal(report.sea.error,0);
    // 복구 신호가 오지 않으면 같은 크기로 다시 그린다. 뒤늦은 신호가 새 지도를 바꾸면 안 된다.
    await page.evaluate(async () => {
      window.previousMap=G.Game.renderer;
      await lose(previousMap.canvas);
      step(12000); step(12000+G.FX.loop.restoreWaitMs+100);
    });
    await page.waitForFunction(() => G.Game.renderer!==previousMap);
    report.replaced = await page.evaluate(async () => {
      const g=G.Game,r=g.renderer,gl=r.gl;
      await restore();
      const v={lon:-13,lat:35,zoom:154,cssWidth:G.Viewport.width,wind:[.5,.3],quality:1,time:4.3};
      r.draw(v);
      const px=new Uint8Array(4);
      gl.readPixels(gl.drawingBufferWidth/2,gl.drawingBufferHeight/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      return {current:r===g.renderer && r.canvas===document.getElementById('world') && g.state===original &&
        !r.lost && previousMap.lost && g.sceneName==='sea', blue:px[2]>px[0], error:gl.getError(),
        size:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    });
    assert(report.replaced.current && report.replaced.blue);
    assert.deepEqual(report.replaced.size,report.departure.size);
    assert.equal(report.replaced.error,0);
    report.ships = await page.evaluate(() => {
      const p=G.Ship3D, c=G.FX.ship3d, cv=document.createElement('canvas');
      cv.width=cv.height=640;
      const ctx=cv.getContext('2d',{willReadFrequently:true}), pics=[];
      function frame(a,read) {
        p.beginFrame();
        try {
          for(let i=0;i<6;i++){
            ctx.clearRect(0,0,640,640);
            const spec={type:'galleon',sid:'test'+i,flag:'#1d3f7a',rig:{fill:.9}};
            if(!p.draw(ctx,320,410,a+i*.37,400,spec,1,true))throw Error('배 그리기 실패');
            if(read){
              const px=ctx.getImageData(0,0,640,640).data;let count=0;
              for(let j=3;j<px.length;j+=4)if(px[j]>100)count++;
              pics.push(count);
            }
          }
        } finally {p.endFrame();}
      }
      // 최대 크기 여섯 장을 한 번에 넘기는 기존 방식도 검사한다. 기본 상한과 순서는 travel_stalls에서 따로 살핀다.
      const fair=c.fair;
      try {
        c.fair=false;
        frame(.1,false);
        const n=p.debug().batched;
        frame(.6,false);
        const d=p.debug(), side=p.stats().renderPixels;
        frame(.6,true);
        return {side,buf:d.buf,count:d.batched-n,limit:c.atlasMax,pics,failures:p.stats().failures};
      } finally { c.fair=fair; }
    });
    assert.equal(report.ships.side,1280);
    assert.equal(report.ships.count,6);
    assert(report.ships.buf.every(k=>k<=report.ships.limit));
    assert(report.ships.pics.every(k=>k>2000) && new Set(report.ships.pics).size===6);
    assert.deepEqual(report.ships.failures,{});
    report.return = await page.evaluate(async () => {
      const g=G.Game,r=g.renderer,gl=r.gl;
      g.go('battle',{npc:{kind:'pirate',n:2}});
      for(let i=0;i<3;i++)g.scene.update(1/30);
      g.go('sea',{resume:true});
      const v={lon:-13,lat:35,zoom:154,cssWidth:G.Viewport.width,time:1};
      r.invalidate();r.draw(v);
      // 10% 이동 뒤 뒷판을 준비하다가 입항한다.
      v.lon+=G.Viewport.width/v.zoom*.1;r.draw(v);r.draw(v);
      const back=r.caches[1], texture=back&&back.tex;
      g.go('city',{cityId:0,load:true});
      const released=!!texture&&!gl.isTexture(texture)&&!r.caches[1]&&!r.job;
      return {released,buf:G.Ship3D.debug().buf,settings:g.state.settings.res,error:gl.getError()};
    });
    assert(report.return.released);
    assert.deepEqual(report.return.buf,[256,256]);
    assert.equal(report.return.settings,1);
    assert.equal(report.return.error,0);
    await page.waitForFunction(() => G.Town.active() && !G.Img.busy());
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify(report,null,2));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
