/* 명대 장성의 발견 전후, 실제 경로, 거리 비율과 일지 복원을 로컬 파일판에서 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--allow-file-access-from-files','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--no-sandbox']
  });
  try {
    const page = await browser.newPage({ viewport: {width:960, height:540} });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({name:'장성 답사',nation:'PT',job:'explorer',age:24,
        birth:{m:4,d:12}, st:{str:60,int:60,mar:60,cha:60}, sk:Object.fromEntries(G.SKILLS.map(d=>[d.id,1])),
        lg:G.LANGS.map(()=>1),diff:'normal'});
      s.flags.prologue = true; s.settings.res = .35; s.settings.sound = 0; s.settings.music = 0;
      G.UI.toast = () => {}; G.State.save = () => {};
      G.Game.go('land', {from:0});
      await G.TerrainArt.ready;
      window.wallFrame = (lon, lat, zoom) => {
        const st = G.Scenes.land.runtime();
        G.Game.state.loc.lon = lon; G.Game.state.loc.lat = lat - .20;
        Object.assign(st.cam, {lon, lat:lat+G.Terrain.lift(lon,lat), zoom, zoomT:0});
        st.path = null; st.goCity = null; st.trail = []; st.busy = 1; st.paused = true; st.rframe = 5;
        G.Game.scene.update(0);
        return G.GreatWall.hit(...G.Scenes.land.toScreen(lon,lat), 4);
      };
    });
    const hidden = await page.evaluate(() => {
      const d = G.DISC.greatwall;
      const before = wallFrame(d.lon,d.lat,220);
      G.Game.state.disc.greatwall = {found:1,rival:'토메 피르스'};
      return [before,wallFrame(d.lon,d.lat,220)];
    });
    assert.deepEqual(hidden, [null,null]);
    await page.evaluate(async () => {
      G.Scenes.discoveryReveal = G.Scenes.discoveryCard = G.Scenes.discoveryVoices = async () => {};
      await G.Disc.find(G.DISC.greatwall,'land');
    });
    const sites = [[98.2157,39.8003], [109.725,38.337], [116.57,40.43], [119.7955,39.9665], [124.5151,40.2218]];
    for (const site of sites) {
      for (const zoom of [80,220,700]) {
        const hit = await page.evaluate(([p,z]) => wallFrame(...p,z), [site,zoom]);
        assert(hit && Math.hypot(hit[0]-site[0],hit[1]-site[1]) < .065, site+' / '+zoom);
      }
      console.log('경로 세 배율 확인',site);
    }
    assert.equal(await page.evaluate(() => wallFrame(-9.13,38.72,220)), null);
    const ratio = await page.evaluate(() => {
      // 세계 좌표 그대로 그려 각 벽체 밑변의 길이를 잰다. 망루와 장식은 거리에서 제외한다.
      let path = [], lengths = { '#796e56':0, '#514e40':0 };
      const ctx = {save(){}, restore(){}, beginPath(){path=[];}, moveTo(x,y){path.push([x,y]);},
        lineTo(x,y){path.push([x,y]);}, closePath(){}, fill(){}, arc(){}, fillRect(){},
        drawImage(){}, translate(){}, scale(){}, stroke(){
          if (!(this.strokeStyle in lengths)) return;
          for (let i=1; i<path.length; i++) {
            const [x,y] = path[i], [u,v] = path[i-1];
            lengths[this.strokeStyle] += Math.hypot((x-u)*Math.cos((y+v)*Math.PI/360), y-v);
          }
        }};
      G.GreatWall.draw(ctx,{lon:112,lat:39,zoom:1},(x,y)=>[x,y],{width:40,height:20});
      return lengths['#514e40'] / lengths['#796e56'];
    });
    // 잘린 선분마다 중간 위도의 경도 축척을 다시 계산하므로 미세한 차이를 허용한다.
    assert(Math.abs(ratio - 8) < .001, '온전한 구간 / 허물어진 구간 = '+ratio);
    const restored = await page.evaluate(() => {
      const log = G.State.serialize();
      G.Game.state = G.State.deserialize(log);
      G.Game.go('land',{});
      return wallFrame(124.5151,40.2218,500);
    });
    assert(restored && Math.abs(restored[0]-124.5151) < .05);
    const art = await page.evaluate(async () => {
      const [im,relief] = await Promise.all(['terrain/greatwall','terrain/greatwall-relief'].map(k=>G.Img.load(k)));
      const cells = new Set(), towers = [];
      const ctx = G.Game.canvases().overlay.getContext('2d'), draw = ctx.drawImage, stroke = ctx.stroke;
      try {
        ctx.drawImage = function (source,x,y,...rest) {
          if (source === im) {
            cells.add(String(y)+','+x);
            if (y === 4) towers.push([rest[2]+rest[4]/2,rest[3]+rest[5]*.87,rest[4]]);
          }
          if (source === relief) cells.add('실측 산지 음영');
          return draw.call(this,source,x,y,...rest);
        };
        ctx.stroke = function (...args) {
          if (this.strokeStyle instanceof CanvasPattern) cells.add('벽돌·기단석');
          return stroke.apply(this,args);
        };
        wallFrame(116.57,40.43,650);
        const clear = towers.every(([x,y,w],i) => towers.slice(0,i).every(p => Math.hypot(x-p[0],y-p[1]) > 3*w));
        wallFrame(117.246,40.68,650);
        return {cells:Array.from(cells), clear};
      } finally {ctx.drawImage=draw;ctx.stroke=stroke;}
    });
    assert(art.clear,'망루 사이 간격');
    for (const cell of ['4,7', '4,274', '406,3', '376,259', '벽돌·기단석','실측 산지 음영']) assert(art.cells.includes(cell),cell);
    const picked = await page.evaluate(() => {
      const site = [98.2157,39.8003], land = G.Scenes.land;
      wallFrame(...site,500);
      const st = land.runtime(), screen = land.toScreen(...site), box = G.Game.canvases().overlay.getBoundingClientRect();
      const event = {clientX:box.left + screen[0]*box.width/G.Viewport.width,
        clientY:box.top + screen[1]*box.height/G.Viewport.height};
      const target = document.querySelector('.mapcatch'), ctx = G.Game.canvases().overlay.getContext('2d');
      const fill = ctx.fillText;
      let label = false;
      try {
        ctx.fillText = function (value,...args) {
          if (value === G.DISC.greatwall.name) label = true;
          return fill.call(this,value,...args);
        };
        target.dispatchEvent(new MouseEvent('mousemove',event));
        st.rframe = 5; G.Game.scene.update(0);
        st.busy = 0;
        target.dispatchEvent(new MouseEvent('mousedown',event));
        return {label, goal:st.path && st.path.goal && st.path.goal.slice(0,2)};
      } finally {
        ctx.fillText = fill; target.dispatchEvent(new MouseEvent('mouseleave'));
      }
    });
    assert(picked.label && picked.goal && Math.hypot(picked.goal[0]-98.2157,picked.goal[1]-39.8003) < .065,
      '서쪽 성벽의 이름표와 이동 목표 '+JSON.stringify(picked));
    if (process.env.WALL_SHOT_DIR) {
      fs.mkdirSync(process.env.WALL_SHOT_DIR,{recursive:true});
      await page.setViewportSize({width:1440,height:810});
      for (const [name,lon,lat,zoom] of [['mutianyu',116.57,40.43,700],['jinshanling',117.246,40.68,650],['jiayuguan',98.2157,39.8003,330]]) {
        for (let i = 0; i < 5; i++) {
          await page.evaluate(p => wallFrame(...p),[lon,lat,zoom]);
          await page.waitForTimeout(120);
        }
        await page.waitForFunction(() => !G.Img.busy(), null, {polling:100});
        const missing = await page.evaluate(() => G.Img.list('').filter(k=>!G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES||{})[k]));
        assert.deepEqual(missing,[]);
        await page.screenshot({path:path.join(process.env.WALL_SHOT_DIR,name+'.png')});
      }
    }
    assert.deepEqual(errors,[]);
    console.log('발견 전·경쟁자 기록에서 숨김, 직접 발견, 다섯 지점 × 세 배율, 일지 복원 통과. 온전한 구간 / 허물어진 구간 =', ratio);
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e); process.exitCode=1;});
