/* 새 발견 증거품의 실제 획득·중복 방지·발표·제출·옛 저장 보완·PNG 읽기. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'artifacts/discovery-proofs-20261201');
const plan=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/discovery_proofs_20261201/plan.json'),'utf8'));
const before=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/discovery_proofs_20261201/before.json'),'utf8'));
const auditedIds=[...new Set([...before.rows.map(d=>d.id),...plan.rows.map(row=>row.disc)])];
const skipArt=process.argv.includes('--skip-art'),onlyArt=process.argv.includes('--only-art');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--no-sandbox','--allow-file-access-from-files','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],report={pass:false,skipArt,onlyArt};
 try{
  const page=await browser.newPage({viewport:{width:960,height:640}});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//,r=>r.fulfill({body:'',contentType:'text/css'}));
  await page.addInitScript(()=>{localStorage.clear();localStorage.setItem('pu.lang','ko');window.requestAnimationFrame=cb=>cb.name==='loop'?0:setTimeout(()=>cb(performance.now()),16);});
  await page.goto(pathToFileURL(path.join(ROOT,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.G&&G.Game&&G.Game.sceneName==='title',null,{timeout:120000});
  // 12월 1일 조사한 각 항목이 현재 도감에 남아 있고 증거를 지급하는지 확인한다.
  assert.equal(auditedIds.length,plan.audited);
  report.inventory=await page.evaluate(ids=>({
    total:G.DISCOVERIES.length,
    missing:ids.filter(id=>!G.DISC[id]||(!G.DISC[id].evidence&&!G.Disc.relicsOf(id).length)),
    items:G.ITEMS.length,unique:new Set(G.ITEMS.map(i=>i.id)).size
  }),auditedIds);
  assert.deepEqual(report.inventory.missing,[]);
  assert.equal(report.inventory.items,report.inventory.unique);
  if(!onlyArt){
   report.acquisition=await page.evaluate(async rows=>{
    G.Scenes.title.exit();await G.Loader.hide();G.UI.clearScreen();await G.Game.ensureGeo();
    G.State.newGame({name:'증거품 검사',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
    const s=G.Game.state;s.settings.res=.35;s.flags.relicTip=1;s.date={y:1699,m:3,d:21};
    G.DiscMove.apply();
    G.UI.say=async()=>{};G.UI.toast=()=>{};G.U.sleep=async()=>{};G.Game.refreshHud=()=>{};
    G.Scenes.discoveryCard=async()=>{};G.Scenes.discoveryReveal=async()=>true;G.Scenes.discoveryVoices=async()=>{};G.Scenes.city.news=async()=>{};
    for(const [name,method] of [['Names','offer'],['FolkJoin','afterFind'],['Achieve','afterFind'],['Banter','play'],['Mirage','vanish'],['OlympianApostles','afterFind']])if(G[name])G[name][method]=async()=>{};
    const checks=[];const ok=(v,t)=>{if(!v)throw Error(t);};
    for(const row of rows){
      const d=G.DISC[row.disc];delete s.disc[d.id];s.player.items=[];
      for(const id of d.need||[])s.disc[id]={me:true,found:16990320};
      if(d.needRelic)s.player.items.push({id:d.needRelic});
      if(d.chainStudy||G.Disc.clueRequired(d))s.hints[d.id]={src:'book:test',studied:!!d.chainStudy};
      ok(await G.Disc.find(d,'special'),'발견 실패:'+d.id);
      const got=G.Disc.proofItems(d.id);
      ok(got.some(it=>row.mode==='evidence'?it.kind==='evidence'&&it.name===row.name:it.id===row.id),'증거품 실제 획득:'+d.id);
      ok(G.Disc.hasProof(d.id),'증거품 인정:'+d.id);
      const n=s.player.items.length;ok(await G.Disc.find(d,'special')===false&&s.player.items.length===n,'중복 획득:'+d.id);
      const copy=JSON.parse(JSON.stringify(s));G.DiscoveryProofs.migrate(copy);ok(copy.player.items.filter(it=>it.disc===d.id).length===got.length,'새 발견 재지급:'+d.id);
      checks.push({id:d.id,mode:row.mode,got:got.map(it=>it.id),grade:G.Disc.gradeOf(d).key});
    }
    return checks;
   },plan.rows);
   report.mirages=await page.evaluate(async rows=>{
    const s=G.Game.state,checks=[];s.date={y:1480,m:3,d:21};
    for(const row of rows.filter(r=>r.future)){
      s.disc={};s.player.items=[];const d=G.DISC[row.disc];
      for(const id of d.need||[])s.disc[id]={me:true,found:14790320};
      if(!await G.Disc.find(d,'special'))throw Error('신기루 발견:'+d.id);
      if(!s.disc[d.id].mirage)throw Error('건립 전 실제 발견 처리:'+d.id);
      if(s.player.items.some(it=>it.id!=='evidence'&&it.disc===d.id))throw Error('미래 물건 실물 지급:'+d.id);
      if(!s.player.items.some(it=>it.kind==='evidence'&&it.name===row.name))throw Error('신기루 관찰 기록 없음:'+d.id);
      // 옛 신기루 기록도 실물 대신 관찰 기록으로 보완한다.
      s.player.items=[];delete s.disc[d.id].proofAdded20261201;G.DiscoveryProofs.migrate(s);
      if(s.player.items.some(it=>it.id!=='evidence'&&it.disc===d.id)||!G.Disc.hasProof(d.id))throw Error('옛 신기루 증거 보완:'+d.id);
      checks.push(d.id);
    }
    s.date={y:1699,m:3,d:21};return checks;
   },plan.rows);
   // 옛 기록 보완은 저장 복원 때 한 번만 한다. 완료·잃어버림·동료/물건의 기존 ID는 유지한다.
   report.saves=await page.evaluate(rows=>{
    const chosen=[rows.find(r=>r.mode==='evidence'),rows.find(r=>r.mode==='relic')];
    const ok=(v,t)=>{if(!v)throw Error(t);};
    const result=[];
    for(const row of chosen){
      const s=G.Game.state;s.disc={};s.player.items=[];
      s.disc[row.disc]={me:true,found:15000101};
      let saved=G.State.serialize(),restored=G.State.deserialize(saved);G.Game.state=restored;
      ok(G.Disc.hasProof(row.disc),'옛 기록 증거 보충:'+row.disc);
      const n=restored.player.items.length;restored=G.State.deserialize(G.State.serialize());G.Game.state=restored;
      ok(restored.player.items.length===n,'보완 중복:'+row.disc);
      restored.player.items=[];restored=G.State.deserialize(G.State.serialize());G.Game.state=restored;
      ok(!restored.player.items.length,'잃은 증거 재복제:'+row.disc);
      for(const done of ['reported','announced']){
        delete restored.disc[row.disc].proofAdded20261201;restored.disc[row.disc][done]=15000102;
        G.DiscoveryProofs.migrate(restored);ok(!restored.player.items.length,'완료 발견 재지급:'+done);
      }
      result.push(row.disc);
    }
    return result;
   },plan.rows);
   report.submission=await page.evaluate(rows=>{
    const result=[];for(const row of [rows.find(r=>r.mode==='evidence'),rows.find(r=>r.mode==='relic'&&r.kind!=='book')]){
      const s=G.Game.state;s.disc={};s.player.items=[];
      s.disc[row.disc]={me:true,found:15000101};G.DiscoveryProofs.migrate(s);
      const raw=G.State.serialize();
      const paid=G.Disc.announce(row.disc);if(!(paid>0&&!G.Disc.lastAnnounce.noProof))throw Error('발표:'+row.disc);
      if(row.mode==='evidence'&&s.player.items.some(it=>it.disc===row.disc))throw Error('발표 기록 회수:'+row.disc);
      if(row.mode==='relic'&&!s.player.items.some(it=>it.id===row.id&&it.done))throw Error('발표 유물 보유:'+row.disc);
      G.Game.state=G.State.deserialize(raw);
      const sub=G.Sponsor.submitProof(G.SPONSORS[0],G.DISC[row.disc]);if(sub.noProof||!(row.mode==='evidence'?sub.ev:sub.given.length))throw Error('후원자 제출:'+row.disc);
      if(G.Disc.hasProof(row.disc))throw Error('제출 뒤 남은 증거:'+row.disc);
      result.push(row.disc);
    }return result;
   },plan.rows);
  }
  if(!skipArt){
   report.art=[];
   const artRows=plan.rows.concat(plan.lateRelics||[]);
   for(let start=0;start<artRows.length;start+=6){
    const batch=artRows.slice(start,start+6);
    const images=await page.evaluate(async rows=>Promise.all(rows.map(async row=>{
      const key=row.key,im=await G.Img.load(key);if(!im||im.naturalWidth<128||im.naturalHeight<128)throw Error('PNG 읽기:'+key);
      if(!G.IMAGE_FILES[key].endsWith('.png'))throw Error('PNG 연결 아님:'+key);
      const it=row.mode==='evidence'?{id:'evidence',kind:'evidence',evidence:true,disc:row.disc,name:row.name}:{id:row.id,disc:row.disc};
      const src=G.Disc.proofSrc(it);if(!src||!src.includes('.png'))throw Error('전용 PNG 미리보기:'+row.disc);
      return {id:row.disc,key,width:im.naturalWidth,height:im.naturalHeight,src};
    })),batch);
    report.art.push(...images);
    if(start%60===0)console.log('증거 PNG 실제 읽기',report.art.length,'/',artRows.length);
   }
  }
  assert.deepEqual(errors,[]);report.pass=true;report.errors=errors;
  fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,onlyArt?'runtime-art.json':skipArt?'runtime-data.json':'runtime.json'),JSON.stringify(report,null,2));
  console.log('PASS: 전체 발견물',report.inventory.total,'종, 신규 증거 획득',report.acquisition?.length||0,'종, PNG',report.art?.length||0,'종, 옛 저장·중복 방지·발표·제출, 콘솔 오류 0');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
