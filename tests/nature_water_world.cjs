/* 지도 수면의 실제 투영과 경계를 사용해 물결·강물·산호가 뭍에 걸리지 않는지 검사한다. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--no-sandbox']});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>{requestAnimationFrame=()=>0;});
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    const result=await page.evaluate(async()=>{
      await G.Game.ensureGeo();
      const s=G.Game.state=G.State.newGame({name:'수면 조사',nation:'PT',job:'explorer',age:24,
        birth:{m:4,d:12},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:G.LANGS.map(()=>1),diff:'normal'});
      const canvas=document.createElement('canvas');canvas.width=360;canvas.height=260;
      const ctx=canvas.getContext('2d',{willReadFrequently:true}),cx=180,cy=130;
      const ids=Object.keys({...G.LANDSCAPE_SEAS,...G.LANDSCAPE_RIVERS,...G.LANDSCAPE_LAKE_POINTS}),records=[],problems=[];
      for(const id of ids){
        const d=G.DISC[id];s.date={y:1965,m:d.lat<0?1:7,d:15};
        for(const zoom of [110,360,560,700]){
          const view=G.NatureWater.layout(d,zoom),m=view.metrics,site=view.seaSurface,kind=site.kind;
          const period=G.FX.natureSea.periods[kind],origin=G.Terrain.project(...view.point);
          const ice=['lake','river','bore'].includes(kind)&&G.Hydro.season(null,...view.point).frozen;
          function sample(time){
            ctx.clearRect(0,0,canvas.width,canvas.height);ctx.globalAlpha=.91;
            G.NatureWater.draw(ctx,d,cx,cy,view,zoom,time);
            if(Math.abs(ctx.globalAlpha-.91)>.000001)problems.push([id,'그림판 농도 누출']);
            return ctx.getImageData(0,0,canvas.width,canvas.height).data;
          }
          const started=performance.now(),a=sample(period*.13),cold=performance.now()-started;
          const then=performance.now(),b=sample(period*.53),hot=performance.now()-then,c=sample(period*1.13);
          let shown=0,moved=0,seam=0,leaks=0;
          for(let i=3;i<a.length;i+=4){
            if(a[i]>3)shown++;
            if(Math.abs(a[i]-b[i])+Math.abs(a[i-2]-b[i-2])>4)moved++;
            seam=Math.max(seam,Math.abs(a[i]-c[i]));
          }
          if(site.mask&&!ice){
            for(let j=Math.floor(cy+m.top);j<cy+m.base;j+=3)for(let i=Math.floor(cx+m.left);i<cx+m.right;i+=3){
              if(!(a[(j*canvas.width+i)*4+3]>22))continue;
              const at=G.Terrain.unproject(G.Geo.wrapLon(origin[0]+(i+.5-cx)/zoom),origin[1]-(j+.5-cy)/zoom);
              const cell=site.span/G.FX.natureSea.maskSamples*2.2;
              if(kind==='lake'){
                const anyWater=[[0,0],[cell,0],[-cell,0],[0,cell],[0,-cell]].some(([dx,dy])=>G.Terrain.isLake(at[0]+dx,at[1]+dy));
                if(!anyWater)leaks++;
              }else if(G.LANDSCAPE_RIVERS[id]){
                const river=G.Hydro.at(...at);if(!river||river.signed>cell)leaks++;
              }else if(G.Geo.baseSdf(...at)/G.Geo.TEX_PER_DEG>cell)leaks++;
            }
          }
          if(leaks||seam>2||(!ice&&(!shown||!moved))||(ice&&shown))problems.push([id,zoom,shown,moved,leaks,seam,ice]);
          records.push({id,zoom,kind,shown,moved,leaks,seam,ice,cold,hot});
        }
      }
      const caspian=G.Terrain.formationFor('ds_632'),d=G.DISC.ds_632,old=[50.5,42];
      const fresh=G.Hydro.freshwater(...old),name=G.Terrain.lakeAt(...old)?.name;
      if(name!=='Caspian Sea'||fresh||!G.Terrain.isLake(...old)||G.Geo.baseSdf(...old)>=0)
        problems.push(['카스피 해 염수 복원',name,fresh]);
      const shore=G.Scenes.land.landPoint(...old),recoveryDistance=G.Geo.dist(...old,...shore);
      if(!G.Hydro.canWalk(...shore)||recoveryDistance>d.r||!G.Terrain.isLake(caspian.lon,caspian.lat))
        problems.push(['호수 한가운데의 옛 탐험대가 돌아오는 물가',shore,recoveryDistance]);
      for(const zoom of [110,360,700]){
        const v=G.DiscoveryIcon.layout(d,1,zoom),m=v.metrics;
        const water=(u,vv)=>G.Terrain.isLake(caspian.lon+(m.left+u*m.width)/zoom,caspian.lat-(m.top+vv*m.height)/zoom);
        const bank=[[.12,.21],[.27,.19],[.43,.16],[.65,.1],[.8,.09]];
        const open=[[.35,.54],[.58,.6],[.73,.34],[.83,.71]];
        if(!open.every(([u,vv])=>water(u,vv))||!bank.every(([u,vv])=>!water(u,vv)))
          problems.push(['바위 앞의 호수와 뒤의 기슭',zoom,bank.map(p=>water(...p)),open.map(p=>water(...p))]);
      }
      return {records,problems,caspian:{name,old,shore,recoveryDistance}};
    });
    const out=process.env.OUT||path.join(root,'artifacts/nature-expedition-20261212');
    fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'water-check.json'),JSON.stringify({...result,errors},null,2));
    console.log(JSON.stringify({records:result.records.length,problems:result.problems,errors}));
    assert.deepEqual(result.problems,[]);assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
