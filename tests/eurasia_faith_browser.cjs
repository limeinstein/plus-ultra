/* 지역 궁정 승계, 장소별 종교와 대응 초상을 실제 게임에서 확인한다. */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:920,height:580}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.addInitScript(()=>{localStorage.setItem('pu.lang','ko');window.requestAnimationFrame=()=>0;});
  await p.goto((process.env.WEB_BASE ? new URL('index.html', process.env.WEB_BASE).href : pathToFileURL(path.resolve(__dirname,'../index.html')).href),{waitUntil:'load',timeout:180000});
  const result=await p.evaluate(async()=>{
   await G.Game.ensureGeo();
   G.State.newGame({name:'검사',nation:'PT',job:'explorer',age:30,birth:{m:1,d:1},st:{str:65,int:65,mar:65,cha:65},sk:{},lg:{},diff:'normal'});
   const s=G.Game.state,F=G.FaithVenues,C=G.Scenes.city,SP=G.Sponsor;
   const eq=(a,b,msg)=>{if(a!==b)throw Error(msg+' '+JSON.stringify(a)+' != '+JSON.stringify(b));};
   const streetArt=key=>{const front=key.replace(/^exteriors\//,'exteriors/front/');return G.Img.has(front)?front:key;};
   function set(n){let v=n<10000?n*10000+101:n<1000000?n*100+1:n;s.date={y:Math.floor(v/10000),m:Math.floor(v/100)%100,d:v%100};}
   const people=new Set();let terms=0;
   for(const [id,def] of Object.entries(G.EURASIAN_COURTS)){
    const king=G.SPONSOR[id];
    for(const row of def.reigns){
     set(row[0]);eq(SP.holder(king),row[3],id+' 즉위');eq(G.R.cityExists(G.CITY_DATA[king.city]),true,id+' 도시');
     people.add(id+'_'+row[2]);terms++;
     const art=SP.face(king),fk=G.Img.pick(G.Art.portraitKeys(art.portrait));eq(G.Img.pick(art.half),fk+'_half',id+' 한 쌍');
     const c=G.CITY_DATA[king.city],bs=C.buildings(c);eq(bs.some(b=>b.arg===id),true,id+' 왕궁');
     eq(bs.filter(b=>b.arg && b.arg.indexOf(id+'_court')===0).length>=4,true,id+' 다섯 자리');
     const menus=C.B.palace.menu(c,id);eq(menus.some(b=>b.label==='이야기'),true,id+' 대화');eq(menus.some(b=>b.label==='모험 제안'&&!b.dim),true,id+' 제안');
    }
    for(const [i,a] of def.advisers.entries()){
     set(a[4]?a[4][0][0]:def.reigns[0][0]);const sp=G.SPONSOR[id+'_court'+(i+1)],c=G.CITY_DATA[sp.city];people.add(sp.id);
     eq(SP.present(sp),true,sp.id+' 활동');eq(SP.canProposeDiscovery(sp),true,sp.id);
     eq(G.Img.pick(G.Img.chain.exterior('mansion',c,sp.id)),streetArt('exteriors/regional/'+sp.localVenue),sp.id+' 외관');
     eq(G.Img.pick(C.interiorKeys('mansion',c,sp.id)),'interiors/regional/'+sp.localVenue,sp.id+' 실내');
    }
   }
   eq(people.size,107,'궁정 인물');
   for(const place of Object.values(F.profiles).filter(p=>p.discovery)){
    const d=G.DISC[place.discovery],town=G.CITY_DATA[place.city];eq(!!d,true,place.id+' 발견 원자료');
    set(Math.max(1480,place.from||0,d.built||0));const selected=F.place('church',town,place.id);
    eq(selected && selected.id,place.id,place.id+' 영업');
    eq(G.Img.pick(G.Img.chain.exterior('church',town,place.id)),streetArt(F.art('exteriors','church',town,place.id)),place.id+' 거리 그림');
    eq(G.Img.pick(C.interiorKeys('church',town,place.id)),F.art('interiors','church',town,place.id),place.id+' 입장 그림');
   }
   const rome=G.CITY_DATA[33];
   set(1490);eq(F.list(rome).some(p=>p.id==='oldpeter'),true,'옛 성당');
   set(1513);eq(F.list(rome).some(p=>p.id==='peterworks'),true,'재건');eq(F.art('interiors','church',rome,'sistine'),'interiors/faith/sistine1512','천장화 이후');
   set(1640);eq(F.art('interiors','church',rome,'sistine'),'interiors/faith/sistine1541','제단화 이후');
   set(1660);const names=(city)=>C.buildings(G.CITY_DATA[city]).filter(b=>b.kind==='church').map(b=>b.name);
   for(const [city,ids] of [[120,['sepulchre','rockdome','ds_309']],[112,['hagiasophia','bluemosque','suleymaniye']],[190,['krtemple','jongmyo']],[165,['vntemple','vanmieu']],[154,['intemple','cochinsyn']],[227,['bulguksa']],[110,['ethchurch']],[94,['askia']],[354,['inbuddha']],[355,['mahabodhi']],[53,['praguesyn']]]){
    for(const id of ids){
     const c=G.CITY_DATA[city],site=F.profiles[id];eq(names(city).includes(site.name),true,city+'/'+id+' 거리');
     const sp=F.speaker('priest',c,id);eq(G.Img.has(sp.art),true,id+' 얼굴');eq(G.Img.has(sp.art+'_half'),true,id+' 무릎상');
     eq(G.Img.pick(C.interiorKeys('church',c,id)),F.art('interiors','church',c,id),id+' 실내');
    }
   }
   set(1567);eq(names(154).includes('파라데시 회당'),false,'회당 설립 전');set(1568);eq(names(154).includes('파라데시 회당'),true,'설립 후');
   set(1590);eq(F.speaker('priest',G.CITY_DATA[14],'notredame').title,'추기경','파리 추기경');set(1625);eq(F.speaker('priest',G.CITY_DATA[14],'notredame').title,'파리 대주교','파리 대주교');
   const han=G.CITY_DATA[190];eq(C.B.guild.title(han),'서당','서당');eq(C.B.tavern.title(han),'주막','주막');eq(C.B.tavern.title(G.CITY_DATA[188]),'객잔','객잔');
   eq(F.speaker('guildmaster',han).title,'서당 훈장','훈장');
   eq(C.B.guild.menu(han).some(i=>i.label==='훈장과 서책 열람'),true,'서당 서가');
   const lib=new Set(),monk=new Set();for(let month=1;month<3;month++){s.date.m=month;lib.add(F.speaker('librarian',han).title);monk.add(F.speaker('priest',han,'krtemple').title);}
   eq(lib.size,2,'궁녀와 의녀');eq(monk.size,2,'스님과 노승');
   return {courts:Object.keys(G.EURASIAN_COURTS).length,people:people.size,terms,localProfiles:Object.keys(F.profiles).length};
  });assert.deepEqual(errors,[]);console.log(result);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
