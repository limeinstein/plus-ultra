/* 해안 산의 실제 불투명 화소를 육상·항해·해도 배율에서 확인한다. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--no-sandbox','--enable-unsafe-swiftshader']});
  try{
    const errors=[],page=await browser.newPage();
    page.setDefaultTimeout(240000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>requestAnimationFrame=()=>0);
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
    const report=await page.evaluate(async()=>{
      await G.Game.ensureGeo();await G.TerrainArt.ready;
      const a=G.TerrainArt,g=G.Geo,t=G.Terrain,di=G.DiscoveryIcon;
      const rows=[],excluded=[],picked=[],cv=document.createElement('canvas'),ctx=cv.getContext('2d',{willReadFrequently:true});
      const cases=G.LANDSCAPE_FORMATIONS.map(r=>[r,G.DISC[r.discovery]]);
      G.LANDSCAPE_PEAKS.forEach(key=>cases.push([null,G.DISC[key]]));
      const seeds=JSON.stringify(cases.map(([r,d])=>[r,d&&[d.lon,d.lat]]));
      const start=performance.now();
      cases.forEach(([r,d])=>a.ridgeSite(r,d));
      const fitMs=performance.now()-start;
      for(const [r,d] of cases){
        const site=a.ridgeSite(r,d),name=r?r.id:d.id,art=r?a.formationId(r):'wonder-'+name;
        if(r&&(r.lakeFront||r.lakeIslet||r.headland||r.islandGrove||d&&['sea','special'].includes(d.how)||G.FX.shoreSurf.sites[art])){
          if(site!==r)throw Error('물가 경관이 옮겨짐 '+name);
          excluded.push(name);continue;
        }
        const {lon,lat,width}=site,foot=a.formationFoot(r),lift=t.lift(lon,lat);
        if(!(width>0&&g.isLand(lon,lat)))throw Error('산의 발치 '+name);
        const row={name,lon,lat,width,checks:[],water:0};
        for(const zoom of [110,450,700]){
          const w=Math.min(width*zoom,G.FX.terrainBiomes.detailMaxPx),h=a.metrics(art,w).height;
          if(d&&!G.VolcanoArt.landmark(d.id,zoom)){
            const v=di.layout(d,1,zoom);
            if(v.point[0]!==lon||v.point[1]!==lat||v.metrics.width!==w)throw Error('지도와 발견 위치가 다름 '+name);
            if(zoom===450&&['ds_379','ds_389','lushan','redwood'].includes(d.id)){
              const point=(x,y)=>[g.wrapLon(x-lon)*zoom,(lat+lift-y-t.lift(x,y))*zoom];
              if(di.at([d],point,0,h*(.5-foot),1,zoom)!==d)throw Error('산 선택 실패 '+name);
              picked.push(name);
            }
          }
          cv.width=Math.ceil(w);cv.height=Math.ceil(h);
          if(!a.sprite(ctx,art,0,0,w,h))throw Error('그림 없음 '+art);
          const bytes=ctx.getImageData(0,0,cv.width,cv.height).data;
          let tested=0;
          for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){
            if(bytes[(x+cv.width*y)*4+3]<8)continue;
            const px=g.wrapLon(lon+(x+.5-w*.5)/zoom),py=lat+(foot*h-y-.5)/zoom;
            tested++;
            if(g.baseSdf(px,py+lift)<=0||g.baseSdf(px,py)<=0)row.water++;
          }
          if(!tested)throw Error('빈 산 그림 '+name);
          row.checks.push({zoom,tested});
        }
        rows.push(row);
      }
      if(JSON.stringify(cases.map(([r,d])=>[r,d&&[d.lon,d.lat]]))!==seeds)throw Error('지형 원본 좌표 변경');
      return {rows,excluded,picked,fitMs};
    });
    if(process.env.OUT){
      fs.mkdirSync(process.env.OUT,{recursive:true});
      fs.writeFileSync(path.join(process.env.OUT,'coast.json'),JSON.stringify({...report,errors},null,2));
    }
    assert.deepEqual(errors,[]);
    assert.ok(report.rows.some(r=>r.name==='seorak-ridge'));
    assert.ok(report.rows.some(r=>r.name==='geumgang-peaks'));
    assert.ok(report.excluded.includes('halong-islets'));
    assert.deepEqual(report.rows.filter(r=>r.water),[]);
    assert.equal(report.picked.length,4);
    console.log('육상 경관',report.rows.length,'물가 경관 유지',report.excluded.length,'선택 확인',report.picked.length,'해안 밖 화소 0');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
