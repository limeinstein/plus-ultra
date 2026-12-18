/* 실제 지도판 56칸과 명소마다 달라진 사면, 물길, 선택 위치, 화면 밖 여백을 검사한다. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--no-sandbox','--enable-unsafe-swiftshader']});
  try{
    const p=await b.newPage(),errors=[];
    p.setDefaultTimeout(240000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.addInitScript(()=>requestAnimationFrame=()=>0);
    await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
    const report=await p.evaluate(async()=>{
      await G.Game.ensureGeo();await G.TerrainArt.ready;
      const a=G.TerrainArt,g=G.Geo,di=G.DiscoveryIcon,s=G.NatureSetting,rows=[],missing=[],problems=[];
      const nature=G.DISCOVERIES.filter(d=>d.cat==='nature'||d.natural),names=Object.values(G.LANDSCAPE_HABITATS).flatMap(h=>h.sites.split(' '));
      const studied=nature.filter(d=>s.group(d));
      if(new Set(names).size!==names.length||names.length!==studied.length)problems.push(['분류 확인',names.length,studied.length]);
      await Promise.all([...new Set(studied.map(d=>G.NATURE_LANDMARKS[d.id][0]))].map(id=>G.Img.load(id)));
      const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true}),sprite=a.sprite;
      c.width=224;c.height=192;
      const hashes=new Set();
      for(const [id] of G.NATURE_SLOPES.parts){
        ctx.clearRect(0,0,224,192);if(!sprite(ctx,id,0,0,224,192))missing.push(id);
        const pix=ctx.getImageData(0,0,224,192).data;
        let opaque=0,hash=0;
        for(let i=3;i<pix.length;i+=4){if(pix[i]>70)opaque++;hash=Math.imul(hash^pix[i],16777619);}
        if(opaque<1000)problems.push([id,'빈 그림',opaque]);hashes.add(hash);
      }
      let calls=0;
      a.sprite=function(c,id,...rest){if(!id.startsWith('frost-'))calls++;const ok=sprite.call(a,c,id,...rest);if(!ok)missing.push(id);return ok;};
      try{
        c.width=850;c.height=840;
        for(const d of studied){
          const id=d.id,old=JSON.stringify([d.lon,d.lat,G.NATURE_FOOTINGS[id]]);
          const loc=di.layout(d,1,110).point;
          for(const zoom of [110,450,700]){
            const v=di.layout(d,1.15,zoom),m=v.metrics,opts={zoom,layout:v,time:1.33};
            if(v.point.join()!==loc.join())problems.push([id,'배율에 따른 위치 변경']);
            const origin=[425,440];
            const run=()=>{
              ctx.clearRect(0,0,c.width,c.height);
              if(!s.draw(ctx,d,...origin,opts))problems.push([id,'명소 표시 실패']);
            };
            const start=performance.now();run();const ms=performance.now()-start;
            const count=calls;run();
            if(calls>count)problems.push([id,'제자리에서 지형 다시 제작']);
            const x=origin[0]+m.left,y=origin[1]+m.top,ex=x+m.width,ey=y+m.height;
            const lift=G.Terrain.lift(...loc),pix=ctx.getImageData(0,0,c.width,c.height).data;
            let outer=0,inner=0,sea=0,wet=0;
            const entry=s.prepare(d,v,zoom);
            var channel=0;
            if(entry.pool&&entry.pool.length>3){
              const pt=entry.flow.at(-1);
              if(!pt||g.sdf(entry.west+pt[0]*entry.world,entry.north-pt[1]*entry.world)>0)
                problems.push([id,zoom,'물길 끝이 강에 닿지 않음']);
              if(entry.flow.length>1){
                // 물길 한가운데의 불투명도, 접선과 강폭을 전 구간에서 확인한다.
                const stream=entry.stream,f=G.FX.natureSetting;
                const rgba=stream.getContext('2d').getImageData(0,0,stream.width,stream.height).data;
                for(const [u,v,dx,dy,radius] of entry.flow){
                  const col=Math.floor((u+f.margin)*f.pixels),row=Math.floor((v+f.above)*f.pixels);
                  if(!(radius>0&&Math.abs(Math.hypot(dx,dy)-1)<.001&&rgba[4*(row*stream.width+col)+3]>24))
                    problems.push([id,zoom,'물길 중간 끊김',col,row]);
                  channel++;
                }
              }
            }
            // 본래 강에 닿는 물줄기와 잔물결은 빼고, 새로 놓은 사면·수풀만 별도로 확인한다.
            ctx.clearRect(0,0,c.width,c.height);
            for(const layer of [entry.back,entry.front]){
              const f=G.FX.natureSetting;
              ctx.drawImage(layer,x-m.width*f.margin,y-m.width*f.above,m.width*entry.w,m.width*entry.h);
            }
            const ground=ctx.getImageData(0,0,c.width,c.height).data;
            for(let j=1;j<c.height;j+=2)for(let i=1;i<c.width;i+=2){
              const slot=4*(j*c.width+i)+3;
              if(pix[slot]<16&&ground[slot]<16)continue;
              const lon=g.wrapLon(loc[0]+(i+.5-origin[0])/zoom),lat=loc[1]+lift-(j+.5-origin[1])/zoom;
              if(g.baseSdf(lon,lat)<=0)sea++;
              if(ground[slot]>=16&&(g.sdf(lon,lat)<=0||G.Terrain.isLake(lon,lat)))wet++;
              if(!v.seaSurface&&i>=x-1&&i<=ex+1&&j>=y-1&&j<=ey+1)inner++;
              else outer++;
            }
            if(!inner&&!v.seaSurface||sea||wet)problems.push([id,zoom,{inner,outer,sea,wet}]);
            if(zoom===450&&!v.seaSurface){
              const selected=di.at([d],()=>origin,x+m.width*.5,y+m.height*.57,1.15,zoom,0,8);
              if(!selected)problems.push([id,'명소 선택 실패']);
              if(di.at([d],()=>origin,x-m.width*.35,y+m.height*.6,1.15,zoom,0,2))problems.push([id,'장식이 클릭을 가로챔']);
            }
            if(zoom===450&&G.LANDSCAPE_OUTLETS[id]){
              opts.time+=.9;run();
              const moved=ctx.getImageData(0,0,c.width,c.height).data;
              if(!moved.some((b,i)=>Math.abs(b-pix[i])>6))problems.push([id,'정지한 물결']);
            }
            rows.push({id,zoom,ms,inner,outer,sea,wet,channel});
          }
          if(old!==JSON.stringify([d.lon,d.lat,G.NATURE_FOOTINGS[id]]))problems.push([id,'발견 위치 변경']);
        }
      }finally{a.sprite=sprite;}
      return {nature:nature.length,sites:studied.length,kinds:Object.keys(G.LANDSCAPE_HABITATS).length,
        distinct:hashes.size,rows,problems,missing:[...new Set(missing)]};
    });
    if(process.env.OUT)fs.writeFileSync(path.join(process.env.OUT,'sites.json'),JSON.stringify({...report,errors},null,2));
    console.log(report.sites,report.rows.length,report.distinct,report.problems.slice(0,6));
    assert.deepEqual(errors,[]);assert.deepEqual(report.missing,[]);assert.equal(report.distinct,56);
    assert.equal(report.nature,223);assert.ok(report.sites>=127);assert.deepEqual(report.problems,[]);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
