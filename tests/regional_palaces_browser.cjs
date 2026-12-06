/* 새 왕도의 거리·접견·후원 제안·초상과 오래된 왕실 계약을 실제 게임 파일에서 확인한다. */
'use strict';
const fs=require('fs');
const assert=require('node:assert/strict'), path=require('node:path'), {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:920,height:580}}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{localStorage.setItem('pu.lang','ko');window.requestAnimationFrame=()=>0;});
  await page.goto((process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : pathToFileURL(path.resolve(__dirname,'../index.html')).href),{waitUntil:'load',timeout:180000});
  const result=await page.evaluate(async()=>{
   G.State.newGame({name:'왕궁 검사',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},st:{str:65,int:65,mar:65,cha:65},sk:{},lg:{},diff:'normal'});
   const s=G.Game.state,C=G.Scenes.city,SP=G.Sponsor,offices=G.REGIONAL_COURTS;
   const eq=(a,b,msg)=>{if(a!==b)throw Error(msg+' '+JSON.stringify(a)+' != '+JSON.stringify(b));};
   function set(n){const v=n<10000?n*10000+101:n<1000000?n*100+1:n;s.date={y:Math.floor(v/10000),m:Math.floor(v/100)%100,d:v%100};}
   function buttons(sp){return C.B[sp.bld].menu(G.CITY_DATA[sp.city],sp.id);}
   const people=new Set(),buildings=new Set();let terms=0,advisers=0;
   for(const [id,def] of Object.entries(offices)){
    if(G.EURASIAN_COURTS && G.EURASIAN_COURTS[id])continue;
    const sp=G.SPONSOR[id];eq(G.SPONSORS.filter(p=>p.id===id).length,1,id);
    for(const row of def.reigns){
     set(row[0]);eq(SP.holder(sp),row[3],id+' 재위 첫날');const person=id+'_'+row[2];people.add(person);terms++;
     const face=SP.face(sp);const original=G.REGIONAL_EVENT_ART[person],key=original?'portraits/'+original:'portraits/sponsors/regional/'+person;
     eq(G.Img.pick(G.Art.portraitKeys(face.portrait)),key,person+' 얼굴');eq(G.Img.pick(face.half),key+'_half',person+' 무릎상');
     eq(G.R.cityExists(G.CITY_DATA[sp.city]),true,person+' 방문 가능');
     const here=C.buildings(G.CITY_DATA[sp.city]);eq(here.some(b=>b.arg===id),true,person+' 거리 왕궁');
     eq(here.filter(b=>b.arg&&b.arg.startsWith(id+'_court')).length,4,person+' 현지 후견인');
    }
    for(const [n,city,profile] of def.locations){
     set(n);eq(sp.city,city,id+' 왕도 이전');buildings.add(profile);
     const town=G.CITY_DATA[city];
     eq(G.Img.pick(G.Img.chain.exterior('palace',town,id)),'exteriors/regional/'+profile,id+' 건물');
     eq(G.Img.pick(C.interiorKeys('palace',town,id)),'interiors/regional/'+profile,id+' 실내');
    }
    set(def.reigns[0][0]);
    eq(buttons(sp).some(x=>x.label==='이야기'),true,id+' 이야기');eq(buttons(sp).some(x=>x.label==='모험 제안'&&!x.dim),true,id+' 모험 제안');
    for(let i=1;i<=4;i++){
     const a=G.SPONSOR[id+'_court'+i];eq(SP.canProposeDiscovery(a),true,a.id+' 후원');
     const f=SP.face(a),key='portraits/sponsors/regional/'+a.id;
     eq(G.Img.pick(G.Art.portraitKeys(f.portrait)),key,a.id+' 얼굴');eq(G.Img.pick(f.half),key+'_half',a.id+' 무릎상');
     eq(buttons(a).some(x=>x.label==='모험 제안'),true,a.id+' 제안');advisers++;
    }
   }
   set(15561008);
   eq(G.SPONSOR.in_delhi.city,145,'헤무의 델리 궁정');
   eq(G.Dominion.leader('헤무 정권',s.date).name,'헤무','델리 점유');
   eq(G.Dominion.leader('무굴 제국',s.date).name,'아크바르','델리 밖 무굴 황제');
   set(16500101);
   for(const id of ['kr_king','pt_king','it_pope','cn_qing','jp_emperor'])eq(SP.canProposeDiscovery(G.SPONSOR[id]),true,id+' 군주');
   for(const id of ['pt_macau','pt_india','pt_braganza'])eq(SP.canProposeDiscovery(G.SPONSOR[id]),true,id+' 계약 가능');
   const king=G.SPONSOR.aceh_sultan,c=G.CITY_DATA[king.city],gold=s.player.gold;
   const story=[],say=C.say;C.say=async(w,t)=>{story.push([w.name,t,G.Img.pick(w.half)]);};
   try{await buttons(king).find(x=>x.label==='이야기').onClick();await buttons(king).find(x=>x.label==='이야기').onClick();}finally{C.say=say;}
   eq(story.length,2,'두 이야기');eq(story[0][0],SP.holderName(king),'현재 군주 화자');eq(story[0][1]!==story[1][1],true,'대화 교대');eq(!!s.contract,false,'이야기 후 계약');
   s.contract={sponsor:king.id,disc:'herculespillars'};
   eq(buttons(king).some(x=>x.label==='보고'),true,'기존 계약 보고');
   s.conquests=s.conquests||{};s.conquests[c.id]={owner:'포르투갈',date:16490101};eq(SP.present(king),false,'정복 후 왕궁');eq(SP.caretaker(king),true,'시종에게 보고');
   eq(buttons(king).some(x=>x.label==='모험 제안'),false,'빈 왕궁 제안');
   s.contract=null;await SP.propose(king);await SP.negotiate(king,null,1,false);eq(!!s.contract,false,'빈 왕궁 직접 제안');eq(s.player.gold,gold,'빈 왕궁 선금');
   s.contract=null;delete s.conquests[c.id];
   set(15210812);eq(G.R.cityExists(G.CITY_DATA[200]),true,'테노치티틀란 8월 12일');set(15210813);eq(G.R.cityExists(G.CITY_DATA[200]),false,'테노치티틀란 함락');
   s.contract={sponsor:'az_king',disc:'herculespillars'};eq(G.SPONSOR.az_king.city,201,'옛 왕궁의 연락처');eq(SP.caretaker(G.SPONSOR.az_king),true,'함락 뒤 기존 계약');s.contract=null;
   set(15110824);eq(SP.present(G.SPONSOR.my_malacca),false,'말라카 함락');eq(C.buildings(G.CITY_DATA[160]).some(b=>b.kind==='palace'),false,'폐쇄된 왕궁');
   eq(people.size,162,'군주 초상 쌍');eq(advisers,64,'후견인 초상 쌍');eq(buildings.size,25,'왕궁 미술 쌍');
   return {courts:Object.keys(offices).filter(id=>!(G.EURASIAN_COURTS && G.EURASIAN_COURTS[id])).length,terms,rulers:people.size,advisers,palaces:buildings.size};
  });
  const report={...await page.evaluate(()=>({version:G.Scenes.title.version,channel:window.PU_WEB_CHANNEL||'stable'})),report:result,errors};const output=process.env.OUT||path.join(__dirname,'../artifacts/regional-palaces');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'browser-checks.json'),JSON.stringify(report,null,2));assert.deepEqual(errors,[]);console.log(result);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
