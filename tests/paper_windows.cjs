/* 실제 도시의 창호 조명과 원화의 창살, 날짜·출입구·낮 그림 보존을 확인한다. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..'),out=process.env.OUT || path.join(root,'artifacts/paper-windows-20261219');
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  const errors=[];
  try {
    const page=await browser.newPage({viewport:{width:960,height:540}});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    page.setDefaultTimeout(90000);
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded'});
    const wait=fn=>page.waitForFunction(fn,null,{polling:100});
    await wait(()=>window.G&&G.Game?.sceneName==='title');
    const ids=await page.evaluate(()=>{
      const s=G.Game.state=G.State.newGame({name:'창호',nation:'PT',job:'adventurer',age:24,birth:{m:4,d:12},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      s.flags.prologue=true;Object.assign(s.settings,{autosave:false,res:.35,music:0,sound:0});
      G.State.save=()=>{};G.Loader?.hide();G.Game.showLayers(false,false,true);
      return G.CITY_DATA.filter(c=>c&&['kr','cn','jp'].includes(c.style)).map(c=>c.id);
    });
    const windows=await page.evaluate(async()=>{
      const {Img:I,Art:A,TownLight:L}=G, keys=Object.keys(G.TOWN_PAPER),details=[];
      for(const key of keys){
        const hit=await I.resolve([key]);
        if(!hit)throw Error('외관 누락 '+key);
        const img=hit.img,w=img.naturalWidth,h=img.naturalHeight;
        const cv=A.canvas(w,h),ctx=cv.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(img,0,0);
        const light=L.paper(key,img,cv,h,false)(),g=light.getContext('2d',{willReadFrequently:true});
        const panes=G.TOWN_PAPER[key];
        for(const [x,y,a,b,wood,paper] of panes){
          if(wood===paper||x<0||y<0||a<=0||b<=0||x+a>1000||y+b>1000)throw Error('좌표 '+key);
          const rect=[x*w,y*h,a*w,b*h].map(v=>Math.round(v/1000));
          const raw=ctx.getImageData(...rect).data,lamp=g.getImageData(...rect).data;
          let dark=0,lit=0,nd=0,nl=0;
          for(let i=0;i<raw.length;i+=4){
            const value=(.2126*raw[i]+.7152*raw[i+1]+.0722*raw[i+2]-wood)/(paper-wood);
            const warmth=(lamp[i]-lamp[i+2])*lamp[i+3]/255;
            if(value<.15){dark+=warmth;nd++;}
            if(value>.85){lit+=warmth;nl++;}
          }
          if(!nd||!nl||lit/nl<dark/nd+12)throw Error('창살 대비 '+[key,x,y,nd,nl,dark/nd,lit/nl]);
        }
        details.push({key,count:panes.length});
      }
      return details;
    });
    const cases=ids.map(id=>[id,1480,0]).concat([[190,1595,0],[190,1650,0],[190,1480,1],[190,1480,3],[193,1595,0],[0,1480,0]]);
    const towns=[];
    for(const [id,year,tier] of cases){
      const town=await page.evaluate(async([id,year,tier])=>{
        const {Game,Town:T,Img:I,Scenes:{city:C}}=G,s=Game.state,c=G.CITY_DATA[id];
        s.loc.city=s.player.home=id;s.date.y=Math.max(year,c.founded||0);s.cityHour=12;I.enterScene();
        const old=G.HomeBuilding.tier;G.HomeBuilding.tier=()=>tier;
        let st;
        try {st=await T.open(c,C.buildings(c));} finally {G.HomeBuilding.tier=old;}
        const geo=()=>JSON.stringify(st.items.map(it=>[it.artKey,it.x,it.base,it.w,it.h,it.door]));
        const before=geo(),date=s.day,lit=st.items.filter(it=>it.paper);
        if(id===0&&lit.length)throw Error('유럽 외관에 창호 사용');
        if(tier&&!st.items.some(it=>it.kind==='home'&&it.paper))throw Error('별채 누락');
        if(lit.some(it=>typeof it.paper!=='function'))throw Error('낮에 창호 합성');
        const item=lit.find(it=>it.site==='ds_716')||lit.find(it=>it.kind===(tier?'home':'inn'))||st.items[0];
        st.cam=st.camTo=Math.max(0,Math.min(st.streetW-1600,item.x+item.w/2-800));
        st.hero.x=st.cam+550;st.hero.to=null;
        function draw(h){s.cityHour=h;st.dirty=true;T.update(0);}
        draw(18);const first=item.paper;
        draw(22);draw(6);draw(12);
        if(first&&(first!==item.paper||first.width!==item.w||first.height!==item.h))throw Error('창호 반복 합성 '+id);
        if(before!==geo()||s.day!==date)throw Error('문 위치 또는 날짜 변경 '+id);
        return {id,name:c.name,year:s.date.y,tier,lit:lit.map(it=>it.artKey)};
      },[id,year,tier]);
      towns.push(town);
      const focus=id===190 ? (tier?'home':year===1650?'ds_716':year===1595?'kr_office':'inn') :
        id===193&&year===1595?'jp_house':id===188?'library':null;
      if(focus){
        for(const hour of id===190&&year===1480&&!tier?[12,18,22]:[22]){
          await page.evaluate(([focus,hour])=>{
            const st=G.Town.runtime(),it=st.items.find(v=>v.kind===focus||v.artKey?.endsWith('/'+focus));
            if(!it)throw Error('대상 건물 '+focus);
            st.cam=st.camTo=Math.max(0,Math.min(st.streetW-1600,it.x+it.w/2-800));
            st.hero.x=st.cam+539;st.hero.to=null;G.Game.state.cityHour=hour;st.dirty=true;G.Town.update(0);
          },[focus,hour]);
          await wait(()=>!G.Img.busy());
          assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
          const url=await page.evaluate(()=>G.Game.canvases().scene.toDataURL('image/jpeg',.96));
          fs.writeFileSync(path.join(out,[id,focus,tier,hour].join('-')+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
        }
      }
      await page.evaluate(()=>G.Town.close());
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({windows,towns,errors},null,2));
    console.log('외관',windows.length,'창호',windows.reduce((n,w)=>n+w.count,0),'도시',ids.length,'거리 검사',towns.length,'오류',errors.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
