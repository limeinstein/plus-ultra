/* 실제 파일판의 숲·바다·해도에서 연기 물음표와 발견 후 소멸을 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');

async function run() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--allow-file-access-from-files', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({viewport:process.env.SHOT_DIR ? {width:1280,height:720} : {width:960,height:540}});
    page.setDefaultTimeout(120000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await page.goto(pathToFileURL(path.join(root,'index.html')).href, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Scenes.title.bootPending);
    const counts = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({name:'탐험가',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      s.flags.prologue = true;
      Object.assign(s.settings,{autosave:false,res:.35,sound:0,music:0});
      const cv = document.createElement('canvas');
      cv.width = cv.height = 96;
      const ctx = cv.getContext('2d',{willReadFrequently:true}), colors = new Set();
      const f = G.FX.discoverySign;
      function pixels(d, paper, time) {
        ctx.clearRect(0,0,96,96);
        const scale = 96 / (G.Disc.isPlant(d) ? f.plant : f.world);
        ctx.save();
        if (!paper) ctx.scale(scale, scale);
        const center = paper ? 48 : 48/scale;
        G.DiscoverySign.draw(ctx,d,center,center,paper ? 96 : null,time);
        ctx.restore();
        return ctx.getImageData(0,0,96,96).data;
      }
      function alpha(data,u,v) { return data[(Math.floor(v*96)*96+Math.floor(u*96))*4+3]; }
      // 모든 발견물이 작은 해도에서도 표시되며, 가운데 구멍·줄기와 점 사이·바깥쪽은 투명하다.
      for (const d of G.DISCOVERIES) {
        ctx.clearRect(0,0,96,96);
        G.DiscoverySign.drawChart(ctx,d,48,48,G.DiscoverySign.chartRadius(26));
        const dot = ctx.getImageData(47,57,1,1).data;
        if (dot[3]<45) throw Error('작은 해도의 점 '+d.id);
        colors.add(dot.slice(0,3).join(','));
      }
      if (colors.size<8) throw Error('발견물 갈래색 '+colors.size);
      for (const glyphSize of [f.chartMin, f.chartMax]) {
        ctx.clearRect(0,0,96,96);
        G.DiscoverySign.drawChart(ctx,G.DISC.malacca,48,48,G.DiscoverySign.chartRadius(glyphSize));
        const chart = ctx.getImageData(0,0,96,96).data;
        const sample = (angle,r) => {
          const x = Math.floor(48+Math.cos(angle)*r*glyphSize), y = Math.floor(48+Math.sin(angle)*r*glyphSize);
          return chart[(y*96+x)*4+3];
        };
        for (let i=0;i<24;i++) {
          const angle = 2*Math.PI*i/24, r = f.chartRing.radius;
          if (Math.max(sample(angle,r-.02),sample(angle,r),sample(angle,r+.02))<18) throw Error('끊긴 연기 테 '+i);
          if (sample(angle,r+.14)>3) throw Error('테 바깥 여백 '+i);
        }
        if (sample(0,.42)>5 || sample(Math.PI,.42)>5) throw Error('연기 테와 물음표 사이의 여백');
      }
      for (let i=0;i<f.frames;i++) {
        const data = pixels(G.DISC.malacca,false,(i+.5)*f.seconds/f.frames);
        if ([alpha(data,.46,.32),alpha(data,.47,.745),alpha(data,.09,.51),alpha(data,.5,.985)].some(a=>a>15))
          throw Error('안개 여백 '+i);
        if ([alpha(data,.27,.30),alpha(data,.68,.19),alpha(data,.48,.626),alpha(data,.47,.844)].some(a=>a<32*f.blinkMin))
          throw Error('연기의 굽이·점 '+i);
        const peak=data.reduce((max,n,j)=>j%4===3?Math.max(max,n):max,0);
        if (peak<130*f.blinkMin || peak>220) throw Error('반투명 농도 '+peak);
      }
      const a=pixels(G.DISC.malacca,false,0), b=pixels(G.DISC.malacca,false,1.5);
      if (a.filter((n,i)=>i%4===3&&Math.abs(n-b[i])>8).length<200) throw Error('연기 흐름');
      const density = data => data.reduce((sum,n,i)=>sum+(i%4===3?n:0),0);
      const bright = density(a), dim = density(pixels(G.DISC.malacca,false,f.blinkSeconds/2));
      const again = density(pixels(G.DISC.malacca,false,f.blinkSeconds));
      if (dim/bright < .25 || dim/bright > .6 || again/bright < .85) throw Error('연기 물음표의 깜박임');
      return {discoveries:G.DISCOVERIES.length, colors:colors.size, frames:f.frames};
    });
    async function picture(name) {
      await page.waitForFunction(() => !G.Img.busy() && !G.Loader.shown());
      const missing = await page.evaluate(() => G.Img.list('').filter(k =>
        !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
      assert.deepEqual(errors, []);
      if (process.env.SHOT_DIR) {
        fs.mkdirSync(process.env.SHOT_DIR,{recursive:true});
        await page.screenshot({path:path.join(process.env.SHOT_DIR,name+'.png')});
      }
    }
    for (const [scene,id,zoom] of [['land','amazon',340],['land','pyramid',300],['sea','malacca',155]]) {
      await page.evaluate(async ({scene,id,zoom}) => {
        const s = G.Game.state, d = G.DISC[id];
        await G.Game.go(scene,scene === 'land' ? {from:281} : {depart:0});
        await G.TerrainArt.ready;
        const st = G.Scenes[scene].runtime();
        // 아마존의 옛 표식 중심은 강물 위다. 나무와 실제로 겹치는 강변에서 가림을 확인한다.
        const actor = id==='amazon' ? G.Scenes.land.landPoint(d.lon-.1,d.lat-.1) :
          scene === 'land' ? G.Scenes.land.landPoint(d.lon-.38,d.lat-.22) :
          G.Nav.nearestSea(d.lon-.75,d.lat-.45,6);
        s.loc.lon = actor[0]; s.loc.lat = actor[1];
        // 예전 일지의 표식 형식으로 시작한다.
        s.marks = {[id]: {t:s.day,mode:scene}};
        G.Explore.ver++;
        const m = G.Explore.markers(s.loc.lon,s.loc.lat,scene)[0];
        Object.assign(st.cam,{lon:m.lon,lat:m.lat+G.Terrain.lift(m.lon,m.lat),zoom,zoomT:0});
        Object.assign(st,{t:12,paused:true,busy:1,mouse:null});
        // 정지 상태(짝수 장면)와 창을 기다리는 상태(세 번째 장면) 양쪽에서 다시 그린다.
        window.paint = () => {st.rframe=5; G.Scenes[scene].update(0);};
        window.prepare = () => G.Scenes.sea.prepareShore(st.cam);
      },{scene,id,zoom});
      // 조각을 나눠 그리므로 고정 횟수에서 멈추면 느린 PC는 빈 숲 판을 읽게 된다.
      await page.waitForFunction(() => prepare(), null, {polling:10});
      await page.evaluate(() => paint());
      await page.waitForFunction(() => !G.Img.busy());
      const result = await page.evaluate(({scene,id}) => {
        const sign = G.DiscoverySign, draw = sign.draw;
        let point;
        sign.draw = function(ctx,d,x,y,paper) {
          if (d.id === id && !paper) point = [x,y];
          return draw.apply(this,arguments);
        };
        try {paint();} finally {sign.draw = draw;}
        if (!point) throw Error('화면에 빠진 연기 ' + id + ' / ' + G.Game.sceneName + ' / ' +
          (G.Scenes[scene].runtime().marks || []).map(m => m.d.id).join(','));
        const ctx = G.Game.canvases().overlay.getContext('2d'), k = G.Game.overlayScale || 1;
        const read = () => ctx.getImageData((point[0]-18)*k,(point[1]-18)*k,36*k,36*k).data;
        const shown = read();
        sign.draw = function(ctx,d,x,y,paper) {if (d.id !== id || paper) draw.apply(this,arguments);};
        let hidden;
        try {paint(); hidden=read();} finally {sign.draw = draw; paint();}
        let changed = 0;
        for (let i=0;i<shown.length;i+=4) {
          if (Math.abs(shown[i]-hidden[i])+Math.abs(shown[i+3]-hidden[i+3])>30) changed++;
        }
        const mask = document.createElement('canvas');
        mask.width = mask.height = 32;
        const mc = mask.getContext('2d');
        mc.fillRect(0,0,32,32);
        G.TerrainArt.maskFoliage(mc,point[0]-16,point[1]-16,32,32,1);
        const foliage = mc.getImageData(0,0,32,32).data.filter((v,i)=>i%4===3 && v<220).length;
        return {id,changed,foliage,point};
      },{scene,id});
      assert(result.changed>35, JSON.stringify(result));
      if (id==='amazon') assert(result.foliage>0, '문양과 겹친 수목 '+JSON.stringify(result));
      console.log(result);
      await picture(id==='pyramid' ? 'pyramid' : scene);
    }
    const chart = await page.evaluate(() => {
      const d = G.DISC.malacca;
      G.State.surveyChart(d.lon,d.lat,8);
      window.logbook = G.Info.open('map');
      const api = document.querySelector('.chartview')._cv;
      Object.assign(api.view,{lon:d.lon,lat:d.lat,span:14});
      api.redraw();
      return api.marks().map(q => q.m.d.id);
    });
    assert(chart.includes('malacca'));
    await picture('chart');
    const paper = await page.evaluate(() => {
      return ['.chartview','.minimap'].map(selector => {
        const layers = document.querySelector(selector+' .discovery-map-layers');
        const mist = layers.querySelector('.discovery-map-mist'), ground = layers.querySelector('.discovery-map-ground');
        const front = layers.firstElementChild, rect = front.getBoundingClientRect(), mr = mist.getBoundingClientRect();
        const anim = mist.getAnimations()[0];
        if (!anim || !rect.width || Math.abs(rect.width-mr.width)>1 || Math.abs(rect.height-mr.height)>1) throw Error('해도 연기 판 '+selector);
        anim.pause();
        const opacity = time => { anim.currentTime=time; return Number(getComputedStyle(mist).opacity); };
        const bright = opacity(0), dim = opacity(G.FX.discoverySign.blinkSeconds*500);
        anim.play();
        return {bright,dim,ground:getComputedStyle(ground).opacity,front:getComputedStyle(front).opacity};
      });
    });
    assert(paper.every(p=>p.bright===1 && p.dim>.25 && p.dim<.6 && p.ground==='1' && p.front==='1'));
    const found = await page.evaluate(() => {
      const s=G.Game.state, api=document.querySelector('.chartview')._cv;
      s.disc.malacca = {found:true,me:true};
      api.redraw();
      if (!document.querySelector('.chartview .discovery-map-mist').hidden) throw Error('발견 뒤 남은 깜박임');
      return api.marks().length + G.Explore.markers(s.loc.lon,s.loc.lat,'sea').length;
    });
    assert.equal(found,0);
    assert.deepEqual(errors,[]);
    console.log(counts);
  } finally { await browser.close(); }
}
run().catch(e => {console.error(e); process.exitCode=1;});
