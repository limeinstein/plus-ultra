/* 사교 10만 일지로 실제 도시 화면과 수첩을 열고 출항한다. 첫 화면 준비가 끝난 뒤의 항해를 잰다. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
const from=path.resolve(process.env.QA_FROM || path.join(root,'artifacts/qa-social-20261219/final'));
const ids=(process.env.QA_IDS||'1,2,3,4,5').split(',').map(Number);
async function measure(page,id) {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.fulfill({body:'',contentType:'text/css'}));
  await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.G?.Game?.sceneName==='title'&&!G.Loader.shown());
  await page.mouse.click(3,3);
  const setup=await page.evaluate(async save=>{
    const {Game:g,UI}=G, s=g.state=G.State.deserialize(save);
    Object.assign(s.settings,{res:.35,autosave:false,music:0,sound:0,portAsk:'note',speed:1});
    UI.number=async o=>Math.min(o.max,30);
    UI.say=UI.alert=UI.talk=G.Scenes.discoveryCard=G.Scenes.discoveryReveal=G.Scenes.discoveryVoices=async()=>{};
    G.Achieve.scene=async()=>{};
    UI.ask=async(_,list)=>list.find(x=>!x.dis&&x.value===true)?.value??null;
    UI.confirm=async()=>false;
    await g.ensureGeo();
    await g.resume();
    return {port:G.CITY_DATA[s.loc.city].name,fame:s.player.fame,so:G.Fame.get("so")};
  },fs.readFileSync(path.join(from,id+'-save.json'),'utf8'));
  await page.waitForFunction(()=>{
    if(document.querySelector('.bday')) document.querySelector('.bday').closest('.win')?.querySelector('.navy')?.click();
    return G.Game.sceneName==='city'&&!G.Loader.shown()&&!G.Scenes.city.isBusy()&&!G.UI.busy();
  });
  const ui=await page.evaluate(()=>{
    const hud=document.querySelector('.cell[data-k="fame"] span')?.textContent;
    const t=performance.now();
    G.Info.open('achv');
    const title=document.querySelector('.achv-page .achv-titles')?.textContent?.includes('항구의 벗');
    const first=document.querySelector('.achv-page .ac-card');
    if(!first)throw Error('수집 카드가 없음');
    first.querySelector('summary').click();
    if(!first.open||!first.querySelector('.ac-detail').offsetHeight)throw Error('수집 카드 펼치기 실패');
    first.querySelector('summary').click();
    if(first.open)throw Error('수집 카드 접기 실패');
    const openMs=performance.now()-t;
    document.querySelector('.notebook-win .title .x')?.click();
    return {hud,title,openMs};
  });
  console.log('도시',id,setup,ui);
  if(setup.so<100000||!ui.title||Number(ui.hud?.replace(/,/g,''))!==setup.fame) throw Error('명성·칭호 표시 불일치');
  await page.evaluate(async()=>{
    const {Game:g,Scenes}=G;
    const ok=await Scenes.city.B.harbor.prep(G.CITY_DATA[g.state.loc.city]);
    if(!ok||g.sceneName!=='sea') throw Error('출항 실패 '+g.sceneName);
    const r=g.renderer, gl=r.gl, buffers=r.caches.map(c=>c?.hydro?.fbo);
    if(!buffers[0]||!buffers[1]||buffers[0]===buffers[1])throw Error('출항 전 두 수로 판 준비 실패');
    const check=gl.checkFramebufferStatus, count={checks:0};
    gl.checkFramebufferStatus=function(target){count.checks++;return check.call(this,target);};
    window.qaHydro={count,buffers,builds:r.stats.hydroBuilds||0};

  });
  await page.waitForFunction(()=>!G.Loader.shown()&&!G.Img.busy()&&G.Ship3D.stats().ready);
  await page.evaluate(async id=>{
    const sea=G.Scenes.sea, st=sea.runtime();
    // 카디스에서 세빌리아까지는 하루도 안 걸린다. 이때만 런던을 향한다.
    await sea.goCity(id===2?38:G.Game.state.player.home);
    st.speed=1;
  },id);
  await page.waitForTimeout(1500);
  const profile=process.env.QA_PROFILE;
  const cdp=profile&&await page.context().newCDPSession(page);
  if(cdp){
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.start');
  }
  const result=await page.evaluate(async()=>{
    const {Game:g,Scenes:{sea}}=G, gl=g.renderer.gl;
    const rows=[],tasks=[], original=sea.update, begin=performance.now();
    const pos=()=>({lon:g.state.loc.lon,lat:g.state.loc.lat,day:g.state.day});
    const start=pos();
    const observer=new PerformanceObserver(list=>list.getEntries().forEach(e=>tasks.push({t:e.startTime-begin,ms:e.duration})));
    observer.observe({type:'longtask'});
    sea.update=function(dt){
      const t=performance.now();
      try{return original.call(this,dt);}
      finally{rows.push({t:t-begin,ms:performance.now()-t});}
    };
    try {await new Promise(r=>setTimeout(r,6000));}
    finally {sea.update=original; observer.disconnect();}
    const gaps=rows.slice(1).map((r,i)=>r.t-rows[i].t), slow=gaps.map((ms,i)=>({ms,i})).filter(x=>x.ms>50);
    function stats(v) {
      const a=v.slice().sort((x,y)=>x-y);
      return {median:a[Math.floor(a.length/2)],p95:a[Math.ceil(a.length*.95)-1],max:a.at(-1),over50:v.filter(x=>x>50).length};
    }
    if(!gaps.length)throw Error('항해 화면 정지 '+g.sceneName);
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const hydro={checks:qaHydro.count.checks,builds:g.renderer.stats.hydroBuilds-qaHydro.builds,
      reused:g.renderer.caches.every(c=>qaHydro.buffers.includes(c?.hydro?.fbo))};
    return {hydro,elapsed:performance.now()-begin,device:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),start,end:pos(),scene:g.sceneName,frames:rows.length,res:g.state.settings.res,glError:gl.getError(),
      fps:Math.round(gaps.length*10000/(rows.at(-1).t-rows[0].t))/10,interval:stats(gaps),update:stats(rows.map(x=>x.ms)),
      gaps:slow.map(x=>({...rows[x.i],gap:x.ms})),tasks};
  });
  if(cdp){
    const {profile:p}=await cdp.send('Profiler.stop');
    const names={},up={}; let t=0, offset=(p.endTime-p.startTime)/1000-result.elapsed;
    for(const n of p.nodes){const f=n.callFrame; names[n.id]=[f.functionName,f.url.split('/').pop(),f.lineNumber+1].join(':');for(const ch of n.children||[]) up[ch]=n.id;}
    const flat=p.samples.map((n,i)=>({n,t:(t+=p.timeDeltas[i]/1000)-offset}));
    for(const gap of result.gaps.filter(g=>g.gap>70)){
      const top={};
      for(const sample of flat.filter(a=>a.t>=gap.t&&a.t<gap.t+gap.gap)){
        let k=sample.n;
        while(k){const f=names[k];top[f]=(top[f]||0)+1;k=up[k];}
      }
      gap.trace=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,15);
    }
  }
  return {id,...setup,...ui,...result};
}
(async()=>{
  const b=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--no-sandbox','--use-angle=d3d11','--enable-gpu']});
  try {
    for(const id of ids){
      const p=await b.newPage({viewport:{width:960,height:540}}), errors=[];
      p.setDefaultTimeout(60000);
      p.on('pageerror',e=>errors.push(e.stack));
      p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
      let timer;
      try {
        const r=await Promise.race([measure(p,id),new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('시간 초과')),120000);})]);
        fs.writeFileSync(path.join(from,id+(process.env.QA_PROFILE?'-profile':'-frames')+'.json'),JSON.stringify({...r,errors},null,2));
        console.log(JSON.stringify({...r,gaps:r.gaps.length,errors}));
        if(errors.length||r.glError||r.scene!=='sea'||!r.hydro.reused||r.hydro.checks||(r.start.lon===r.end.lon&&r.start.lat===r.end.lat))throw Error('항해 이상');
      } catch(e){console.error(id,e,errors,await p.evaluate(()=>[G.Game.sceneName,document.body.innerText.slice(-240)]).catch(()=>null));process.exitCode=1;}
      finally{clearTimeout(timer);await p.close();}
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});


