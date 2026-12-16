/* 실제 탐험 지도에서 성문 출발·강 하구·건물 가림과 탈것 확대 한도를 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({channel:'chrome', args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}}), errors = [];
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.setDefaultTimeout(120000);
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' && /frameDue\(frameClock/.test(String(fn)) ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());
    const result = await page.evaluate(async () => {
      const s = G.Game.state = G.State.newGame({name:'탐험',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},
        st:{str:70,int:60,mar:70,cha:60},sk:{},lg:[],diff:'normal'});
      s.flags.prologue = true;
      Object.assign(s.settings,{sound:0,music:0,res:.35});
      G.U.rng.setState(768);
      await G.Game.ensureGeo(); await G.Game.prepareRenderer(); G.Game.fit();
      const L = G.Scenes.land, F = G.ExpeditionFormation, fx = G.FX.party;
      function check(ok, msg) { if (!ok) throw Error(msg); }
      const dry = (x,y) => G.Geo.isLand(x,y) && !G.Terrain.isLake(x,y);
      const gates = G.CITY_DATA.map(c => {
        const p = L.landPoint(c.lon,c.lat);
        check(dry(...p) && G.Geo.canWalk(...p) && G.Geo.dist(...p,c.lon,c.lat) < .3, c.name + ' 성문');
        return p;
      });
      // 리스본 앞 테주강의 항해용 연장 구간과 실제 나루를 구별한다.
      const sea = [-9.47518,38.716];
      check(G.Hydro.at(...sea)?.signed < 0 && G.Geo.baseSdf(...sea) < 0 && !G.Geo.canWalk(...sea), '하구 바다');
      const c = G.CITY_DATA[0];
      check(G.Hydro.landEffect(c.lon,c.lat).bridge, '리스본 나루');
      G.CityIcon.site(c,G.CityIcon.plan(c),G.CityIcon.view(c,{zoom:fx.zoom.start}),true);
      const mounts = Object.keys(G.MOUNTS).map(id => ({id,n:id === 'walk' ? 0 : 20}));
      mounts.push({id:'wagon',draft:'ox',n:20},{id:'camel',style:'pe',n:20});
      const sizes = {}, draw = G.CityIcon.draw;
      let overlaps = 0, buildings = [];
      G.CityIcon.draw = function(ctx,city,x,y,opts) {
        const mark = draw.apply(this,arguments);
        if (city.id === c.id) buildings = mark.boxes.map(r => ({r,alpha:opts.opacity(...r)}));
        return mark;
      };
      for (const mount of mounts) {
        G.Game.go('land',{from:c.id,mount});
        const st = L.runtime(), kind = F.variant(s.loc);
        check(s.loc.lon === gates[0][0] && s.loc.lat === gates[0][1], '성문 출발점');
        const deadline = performance.now() + 30000;
        while (!F.canDraw({mount,follow:true,cache:st.unit})) {
          check(performance.now() < deadline,kind + ' 대열 그림 대기 시간 초과');
          await new Promise(r => setTimeout(r,20));
        }
        function tick() {
          st.rframe = 5; L.update(1/30);
          check(st.unitItems.length === 4,kind + ' 대열');
          for (const it of st.unitItems) {
            check(dry(it.worldX,-it.worldY),kind + ' 물 위의 대원 ' + it.index);
            for (const {r,alpha} of buildings) {
              if (it.x < r[0] || it.x > r[2] || it.y < r[1] || it.y > r[3]) continue;
              check(alpha === 0,kind + ' 지붕 위의 대원 ' + it.index);
              overlaps++;
            }
          }
          return st.unitItems.find(it => it.leader).scale;
        }
        const zooms = [fx.zoom.start,fx.zoom.min,fx.mapSize.fullZoom,fx.zoom.max];
        const scales = zooms.map(z => {
          st.cam.zoom = z;
          const scale = tick();
          if (kind === 'oxwagon' || kind === 'foot') {
            for (const it of st.unitItems) {
              const dx = it.footprint * F.mapSize(s.loc,z) / z;
              check(dry(it.worldX-dx,-it.worldY) && dry(it.worldX+dx,-it.worldY),kind + ' 발·바퀴 양끝');
            }
          }
          return scale;
        });
        check(scales[2] === scales[3] && scales[0] < scales[2],kind + ' 최대 크기');
        check(Math.abs(scales[1]/scales[0] - zooms[1]/zooms[0]) < 1e-6,kind + ' 축소 비율');
        sizes[kind] = scales[3];
        if (kind === 'foot' || kind === 'oxwagon' || kind === 'donkey') {
          st.dir = [1,0]; st.paused = false; st.dayAcc = -100;
          for (let i = 0; i < 47; i++) tick();
          check(s.loc.lon > gates[0][0] + .1,kind + ' 동쪽으로 이동');
          const limit = G.FX.sprites.expedition.formation.gaps[mount.id][0] * F.mapSize(s.loc,st.cam.zoom) * 4;
          const lead = st.unitItems.find(it => it.leader);
          check(st.unitItems.every(it => Math.hypot(it.x-lead.x,it.y-lead.y) < limit),kind + ' 확대 중 후미 이탈');
        }
      }
      check(sizes.oxwagon < sizes.foot && sizes.elephant < sizes.foot && overlaps > 0, '큰 탈것과 건물 겹침 검사');
      Object.assign(s.loc,{lon:c.lon,lat:c.lat,days:0});
      G.Game.go('land',{});
      check(dry(s.loc.lon,s.loc.lat),'옛 일지의 하구 출발점 복구');
      Object.assign(s.loc,{lon:c.lon,lat:c.lat,days:2});
      G.Game.go('land',{});
      check(s.loc.lon === c.lon && s.loc.lat === c.lat,'나루 통행 중 저장한 좌표 보존');
      G.Game.go('land',{landing:{lon:sea[0],lat:sea[1],shipLon:sea[0],shipLat:sea[1],shipHeading:0}});
      check(dry(s.loc.lon,s.loc.lat) && s.loc.base.lon === sea[0] && s.loc.base.lat === sea[1], '상륙과 정박 위치');
      return {cities:gates.length,variants:Object.keys(sizes).length,overlaps};
    });
    await page.waitForFunction(() => !G.Img.busy());
    assert.deepEqual(errors,[]);
    console.log('성문·하구·건물·탈것 검사 통과',result);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
