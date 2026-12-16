/* 첫 출항을 새 브라우저에서 잰다. --port 는 리스본 항구의 출항 명령, 기본은 종전의 먼바다 시험이다.
   --resume 은 도시 일지를 이어서 연 직후 출항한다.
   node tests/first_departure.cjs [--port | --resume] [--trace] [--starter] */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const resume = process.argv.includes('--resume');
const root = path.resolve(__dirname, '..'), port = resume || process.argv.includes('--port');
const trace = process.argv.includes('--trace'), starter = process.argv.includes('--starter');
const out = path.resolve(process.env.OUT || 'tmp/first-departure.json');
fs.mkdirSync(path.dirname(out), {recursive:true});

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--use-angle=d3d11',
    '--enable-gpu', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await browser.newPage({ viewport: { width: 1600, height: 900 } }), errors = [], warnings = [];
    p.setDefaultTimeout(120000);
    p.on('pageerror', e => errors.push(e.stack || e.message));
    p.on('console', m => {
      if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url);
      if (m.type() === 'warning' && /\[준비\]|\[3D 배/.test(m.text())) warnings.push(m.text());
    });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await p.addInitScript(() => {
      let seed = 54733;
      Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    });
    await p.goto(pathToFileURL(path.resolve(process.env.GAME_HTML || path.join(root, 'index.html'))).href,
      { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());
    const egg = await require('../tools/qa_longrun/ganghui.cjs')(p, { nation: 'PT', job: 'explorer', seed: 31415 });
    if (!starter) await p.evaluate(require('../tools/qa_longrun/full_fleet.cjs'), true);
    const setup = await p.evaluate(async ({port,resume}) => {
      const {Game, Scenes, U} = G, s = Game.state, sea = Scenes.sea;
      U.rng = U.makeRng(31415);
      s.settings.res = 1; s.settings.autosave = false; s.flags.prologue = true;
      // 1599년 함대를 시험할 때도 제독의 출발 나이는 같다. 이스터 에그의 재산 업적은 먼저 정산한다.
      if (G.qaFleet) { s.player.born.y += 1599-s.date.y; s.date.y = 1599; G.qaFleet.fit(); }
      G.Achieve.onWealth(); G.Achieve.onCrewComposition(); s.achvPend = [];
      if (!port) s.loc = { mode:'sea', lon:-25, lat:32, heading:0 };
      await Game.ensureGeo();
      const startPrep = performance.now();
      if (resume) {
        await Game.resume();
        if (Game.sceneName !== 'city' || G.Loader.busy() || s.loc.city !== s.player.home) throw Error('도시 복원 실패');
      } else { await Game.prepare(); Game.fit(); }
      const prepareMs = Math.round(performance.now()-startPrep);
      if (port && !resume) {
        Game.go('city', {cityId:s.player.home, load:true});
        await Game.sceneShown();
      }
      const rows = [], slow = [], tasks = [], gaps = [], now = () => performance.now();
      let start, enter, ready, last, first, row, origin;
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) if (e.startTime >= start) tasks.push([e.startTime, e.duration, e.name]);
      }).observe({type:'longtask'});
      const update = sea.update;
      sea.update = function(dt) {
        const t = now();
        if (!first) first = t;
        row = {t, gap:t-last};
        if (t-last > 35) gaps.push([t, t-last, rows.length]);
        last = t;
        try { return update.call(this,dt); }
        finally { row.update = now()-t; rows.push(row); row = null; }
      };
      function watch(obj,key,name) {
        const fn = obj?.[key]; if (!fn) return;
        obj[key] = function(...args) {
          const t = now();
          try { return fn.apply(this,args); }
          finally {
            const ms = now()-t;
            if (row) row[name] = (row[name]||0)+ms;
            if (ms>15) slow.push([t,ms,name,rows.length]);
          }
        };
      }
      watch(G.WorldRenderer.prototype,'draw','map'); watch(G.WorldRenderer.prototype,'_ensureCache','terrain');
      watch(G.Ship3D,'draw','ship'); watch(G.Ship3D,'endFrame','batch'); watch(G.TerrainArt,'draw','trees');
      watch(G.SeaFX,'drawHull','wake'); watch(G.ShipModels,'makeRig','rig'); watch(Game,'newDay','day');
      watch(G.Art,'shipTop','preview'); watch(G.ShipSprite,'drawPreview','temporary');
      watch(G.Ship3D,'prewarmVoyage','prewarm');
      watch(G.VolcanoArt,'map','volcano'); watch(G.Info,'chartTerrain','chart');
      const go = Game.go;
      Game.go = function(name,opts) {
        if(name==='sea') {
          enter = last = now(); performance.mark('first-voyage-enter');
        }
        const value = go.call(this,name,opts);
        if(name==='sea') {
          const rt = sea.runtime();
          // 첫 비의 설명창만 읽은 것으로 둔다. 비와 속력, 기본 근무 지시는 그대로 적용한다.
          if (s.rain) s.rain.asked = true;
          origin = [s.loc.lon, s.loc.lat];
          sea.takeCourse(port ? Math.PI : 0); rt.speed = 1;
          if (!port) {
            rt.tipScan = Infinity; rt.dayAcc = -100;
            rt.npcs = ['fluyt','junk','xebec'].map((type,i)=>({id:'p'+i,kind:'merchant',n:1,ships:[type],
              lon:-25+(i-1)*.8,lat:33,heading:.2,spd:.2,life:100,K:.4,nation:'PT',zone:'atlantic',awed:true}));
          }
          G.Pace.mark();
        }
        return value;
      };
      window.departQA = async () => {
        U.rng.setState(2222); Math.random=U.makeRng(779);
        start = now();
        if (port) {
          const ask = Scenes.city.mateAsk;
          Scenes.city.mateAsk = async () => true;
          try { await Scenes.city.B.harbor.depart(G.CITY_DATA[s.player.home]); }
          finally { Scenes.city.mateAsk = ask; }
        } else Game.go('sea',{fresh:true});
        ready = now();
        if (!enter) throw Error('출항 실패 '+G.UI.modalRoot().innerText+' '+JSON.stringify(s.life));
        await new Promise(r => setTimeout(r, Math.max(0, enter + 5200 - now())));
        const frames = rows.filter(r => r.t <= enter+5000);
        if (!frames.length) throw Error('바다 장면이 갱신되지 않음');
        const values = frames.map(r=>r.gap).sort((a,b)=>a-b);
        const q = x => +values[Math.ceil(values.length*x)-1].toFixed(1);
        const rel = a => a.map(([t,d,...other])=>[Math.round(t-enter), +d.toFixed(1), ...other]);
        const stats = {n:frames.length, p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),
          firstSecond:frames.filter(r=>r.t-enter<=1000).length,
          excess50:Math.round(values.reduce((a,v)=>a+Math.max(0,v-50),0)),
          over50:values.filter(v=>v>50).length, over100:values.filter(v=>v>100).length,
          wait:Math.round(enter-start), ready:Math.round(ready-start), first:Math.round(first-enter)};
        const gl = Game.renderer.gl;
        return {stats, scene:Game.sceneName, origin, end:[s.loc.lon,s.loc.lat], busy:G.UI.busy(),
          device:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER),
          modal:G.UI.modalRoot().innerText.slice(0,100), enter, gaps:rel(gaps), slow:rel(slow), tasks:rel(tasks),
          map:Game.renderer.stats, ships:G.Ship3D.debug(), failures:G.Ship3D.stats().failures,
          gl:Game.renderer.gl.getError(), lost:Game.renderer.lost, frames, shore:G.TerrainArt.stats()};
      };
      return {version:Scenes.title.version, year:s.date.y, prepareMs, fleet:s.fleet.ships.map(sh=>sh.type), res:s.settings.res,
        resume, mapReady:!!Game.renderer?._warmed};
    },{port,resume});
    let cdp, events = [];
    if (trace) {
      cdp=await p.context().newCDPSession(p);
      cdp.on('Tracing.dataCollected', e=>{ for (const event of e.value) events.push(event); });
      await cdp.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,v8,toplevel,gpu,disabled-by-default-v8.cpu_profiler'});
    }
    const result=await p.evaluate(()=>departQA());
    if(trace) {
      const done = new Promise(r=>cdp.once('Tracing.tracingComplete',r));
      await cdp.send('Tracing.end'); await done;
      fs.writeFileSync(out+'.trace',JSON.stringify(events));
    }
    setup.device = result.device; delete result.device;
    console.log({port,starter,resume,prepareMs:setup.prepareMs,mapReady:setup.mapReady,...result.stats,scene:result.scene,modal:result.modal,errors});
    fs.writeFileSync(out,JSON.stringify({setup,egg,port,...result,errors,warnings},(key,v)=>typeof v==='number'?Math.round(v*100)/100:v));
    assert.deepEqual(setup.fleet,starter ? ['geobukseon','galleon'] : Array(7).fill('lgalleon'));
    assert.equal(setup.res,1); assert.equal(setup.year,starter ? 1480 : 1599);
    assert.equal(result.scene,'sea'); assert(!result.busy && !result.lost && result.gl===0);
    assert(result.stats.n>1); assert.notDeepEqual(result.origin,result.end);
    assert(result.ships?.batched>0); assert.deepEqual(warnings,[]);
    assert.deepEqual(result.failures,{}); assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
