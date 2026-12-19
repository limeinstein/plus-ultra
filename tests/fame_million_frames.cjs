/* 100만 일지로 실제 도시 화면과 수첩을 열고 출항한다. 첫 화면 준비가 끝난 뒤의 항해를 잰다. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
const from=path.resolve(process.env.QA_FROM || path.join(root,'artifacts/qa-fame-20261219/million'));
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
    return {port:G.CITY_DATA[s.loc.city].name,fame:s.player.fame};
  },fs.readFileSync(path.join(from,id+'-save.json'),'utf8'));
  await page.waitForFunction(()=>{
    if(document.querySelector('.bday')) document.querySelector('.bday').closest('.win')?.querySelector('.navy')?.click();
    return G.Game.sceneName==='city'&&!G.Loader.shown()&&!G.Scenes.city.isBusy()&&!G.UI.busy();
  });
  const ui=await page.evaluate(()=>{
    const hud=document.querySelector('.cell[data-k="fame"] span')?.textContent;
    const t=performance.now();
    G.Info.open('achv');
    const title=document.querySelector('.achv-page .achv-titles')?.textContent?.includes('전설의 대항해자');
    const openMs=performance.now()-t;
    document.querySelector('.notebook-win .title .x')?.click();
    return {hud,title,openMs};
  });
  console.log('도시',id,setup,ui);
  if(!ui.title||Number(ui.hud?.replace(/,/g,''))!==setup.fame) throw Error('명성·칭호 표시 불일치');
  await page.evaluate(async()=>{
    const {Game:g,Scenes}=G;
    const ok=await Scenes.city.B.harbor.prep(G.CITY_DATA[g.state.loc.city]);
    if(!ok||g.sceneName!=='sea') throw Error('출항 실패 '+g.sceneName);
  });
  await page.waitForFunction(()=>!G.Loader.shown()&&!G.Img.busy()&&G.Ship3D.stats().ready);
  await page.evaluate(async()=>{
    const sea=G.Scenes.sea, st=sea.runtime();
    await sea.goCity(G.Game.state.player.home);
    st.speed=1;
  });
  await page.waitForTimeout(1500);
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
    return {device:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),start,end:pos(),scene:g.sceneName,frames:rows.length,res:g.state.settings.res,glError:gl.getError(),
      fps:Math.round(gaps.length*10000/(rows.at(-1).t-rows[0].t))/10,interval:stats(gaps),update:stats(rows.map(x=>x.ms)),
      gaps:slow.map(x=>({...rows[x.i],gap:x.ms})),tasks};
  });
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
        fs.writeFileSync(path.join(from,id+'-frames.json'),JSON.stringify({...r,errors},null,2));
        console.log(JSON.stringify({...r,gaps:r.gaps.length,errors}));
        if(errors.length||r.glError||r.scene!=='sea'||(r.start.lon===r.end.lon&&r.start.lat===r.end.lat))throw Error('항해 이상');
      } catch(e){console.error(id,e,errors,await p.evaluate(()=>[G.Game.sceneName,document.body.innerText.slice(-240)]).catch(()=>null));process.exitCode=1;}
      finally{clearTimeout(timer);await p.close();}
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
