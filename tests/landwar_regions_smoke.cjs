/* node tests/landwar_regions_smoke.cjs — 이전 일지·적 편성·주술사·그림과 실제 전장까지 확인한다. */
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const path = require('path'), fs = require('fs'), {pathToFileURL} = require('url'), assert = require('assert/strict');
(async function () {
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:810}}), errors = [];
    const out = path.resolve('artifacts/landwar-grid/regions');
    page.on('pageerror',e=>{if(!errors.length) console.error(e.stack);errors.push(e.message);});
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    const open = file => page.goto(pathToFileURL(path.resolve(file)).href,{waitUntil:'domcontentloaded',timeout:120000});
    async function shot(name) {
      await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100,timeout:60000});
      assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
      assert.deepEqual(errors,[]);
      if(process.env.LW_CAPTURE) {
        fs.mkdirSync(out,{recursive:true});
        await page.screenshot({path:path.join(out,name+'.png'),timeout:60000});
      }
    }
    await open('index.html');
    await page.waitForFunction(()=>window.G&&G.Game.sceneName==='title'&&!G.Scenes.title.bootPending,null,{timeout:120000});
    console.log(await page.evaluate(async()=>{
      G.State.newGame({name:'누리',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},st:{str:70,int:60,mar:70,cha:60},sk:{},lg:[],diff:'normal'});
      const s=G.Game.state, F=G.LandForces, A=G.LandSquad, B=G.LandBoard;
      s.settings.res=.35;
      s.loc={mode:'land',lon:127,lat:37,mount:{id:'horse',n:100},party:90};
      s.mates=['liu_bei','zhang_fei','guan_yu','d_artagnan','shakespeare','aramis','aladdin','juliet','ali_baba','scheherazade'].map((id,i)=>({id,role:i?'none':'first',loyal:100}));
      function check(ok,msg){if(!ok)throw Error(msg);}
      const make=(key,kind='native',n=110,extra={})=>B.create({enemy:{kind,n,...extra},party:160,guns:true},
        {region:F.profiles[key].land||key,forceKey:key,terr:'grass',feat:[null,null,null],hillSide:['en','en','en'],weather:'clear'});
      let cases=0;
      const portraits=new Set(), spells=new Set(), names=new Set();
      for(const key of A.regions) check(F.profiles[key],'지역 누락 '+key);
      for(const [key,p] of Object.entries(F.profiles)) {
        const early=['iberia','weurope','eeurope','russia','ottoman'].includes(key);
        for(const year of [1599,1600])for(const kind of ['garrison','native','bandit'])for(const n of [1,2,4,12,19,20,30,40,50,70,110,8000]) {
          const list=F.form({kind,n},key,year), boss=list.at(-1), soldiers=list.slice(0,-1);
          const msg=[key,kind,n,year].join('/');
          check(list.length<=10 && boss.leader && list.every(u=>u.n>0 && u.n===u.n0 && u.pow>0) && B.sum(list)===n,msg+' 인원');
          if(!early) check(soldiers.filter(x=>x.look==='musket').length===+(year>=1600 && soldiers.length>=3),msg+' 총병 수');
          if(p.rite && soldiers.length>=2) check(soldiers.some(u=>u.cls==='pike')&&soldiers.some(u=>u.weapon==='bow'),msg+' 창·활');
          if(!early&&soldiers.length===9&&!['micronesia','maori','polynesia','australia'].includes(key)) {
            check(soldiers.filter(x=>x.weapon==='bow').length>soldiers.filter(x=>x.weapon==='gun').length,msg+' 궁병 중심');
          }
          if(n===110) {
            check(soldiers.some(x=>x.special),msg+' 지역 정예');
            check(G.Img.has(boss.face)&&G.Img.has(boss.deputy.face),msg+' 지휘부 초상');
            for(const u of list)for(let i=0;i<A.size(u);i++) {
              const cell=A.member(u,i);
              check(cell!=null && G.Img.has(A.key(cell)),msg+' 그림 '+u.name);
            }
          }
          cases++;
        }
        if(p.rite) {
          s.date.y=1599;
          const b=make(key), chief=b.foes.at(-1), d=chief.deputy;
          for(const o of [chief,d]){check(!portraits.has(o.face)&&!names.has(o.name),'지휘부 중복 '+o.name);portraits.add(o.face);names.add(o.name);}
          check(!spells.has(d.skill.name),'주술 중복');spells.add(d.skill.name);
          const front=b.foes[0];front.n-=4;
          let cast=0,heal=0;
          const hooks={enemyOnly:true,heal:u=>{if(u===front)heal++;},skill:(u,skill,caster)=>{if(caster===d.name)cast++;}};
          await b.round(hooks);check(d.g===3&&!cast,key+' 사기');
          await b.round(hooks);check(cast===1&&d.g===0&&b.used.shaman===1,key+' 주술 발동');
          check((d.skill.kind==='heal')===!!heal,key+' 치료 대상');
          b.silence=2;await b.round(hooks);await b.round(hooks);check(cast===1,key+' 봉쇄');
        }
      }
      for(const key of ['korea','china','wafrica','woodland'])for(const y of [1599,1600,1680]){
        s.date.y=y;
        const b=make(key,'bandit');
        check(b.foes.some(u=>u.weapon==='gun')===(y>=1600),key+' 저장 연도');
      }
      const story=make('korea','garrison',40,{leader:'이야기 장수',noSpecial:true});
      check(!story.foes.some(u=>u.special)&&story.foes.at(-1).name==='이야기 장수','사건 장수');
      const beast=make('congo','beast',60);
      check(beast.foes.every(x=>x.cls==='beast'&&!x.deputy)&&B.sum(beast.foes)===60,'들짐승');
      check(make('maya','beast',60,{giant:{name:'큰 짐승'}}).foes.length===1,'거대 짐승');
      for(const [city,key] of Object.entries({'베르데 곶':'wafrica','오문':'china','포토시':'andes','튀니스':'maghreb','카이로':'nile','한양':'korea','리스본':'iberia','이스탄불':'ottoman'})){
        const c=G.CITY_DATA.find(x=>x.name===city);check(F.regionAt(c.lon,c.lat)===key,city);
      }
      return {cases,portraits:portraits.size,spells:spells.size};
    }));
    await page.waitForFunction(()=>!document.querySelector('#boot-loader')?.getBoundingClientRect().height||getComputedStyle(document.querySelector('#boot-loader')).opacity==='0',null,{polling:100});
    for (const [town,year,kind,key] of [['한양',1599,'garrison','korea'],['한양',1600,'garrison','korea'],['쿠마시',1599,'native','wafrica'],['쿠스코',1600,'bandit','andes'],['테노치티틀란',1599,'garrison','mexico'],['카이로',1599,'garrison','nile']]) {
      const result=await page.evaluate(({town,year,kind,key})=>{
        const s=G.Game.state,city=G.CITY_DATA.find(c=>c.name===town),siege=kind==='garrison';
        s.date.y=year;
        if(!siege){s.loc.lon=city.lon;s.loc.lat=city.lat;}
        // 숲이 전장의 절반을 가리던 멕시카 주택가에서 양측 상단 부대를 확인한다.
        if(key==='mexico') {
          s.landFields=s.landFields||{};
          s.landFields['mexico/city']={left:[3]};
        }
        window.roundDone=G.Games.landWar({ploys:false,enemy:{name:siege?town+' 수비대':'탐험 중 조우',n:120,kind},party:90,guns:true,terr:'grass',cityId:siege?city.id:undefined,conquest:siege});
        const D=G.Games._landDebug;
        if (key==='mexico') {
          if (D.landscape.index!==3) throw Error('주택가 배경 선택 실패');
          const {floorY}=G.FX.landwar.scenery;
          for(const army of [D.mine,D.foes]) {
            const upper=army.filter(u=>u.lane===0);
            if(upper.map(u=>G.LandBoard.slot(u)+1).sort().join()!=='1,4,7') throw Error('상단 배치 누락');
            // 편성판의 부대는 부대장과 병사 셋까지 그린다 (병사 하나가 여러 명을 나타낸다)
            const mini=G.FX.landwar.squad;
            for(const u of upper) for(const part of [0,1]) {
              const pts=G.LandSquad.layout({...u,part},u.x,u.y,u.side==='me'?1:-1,u.n);
              if(pts.length!==Math.min(mini.miniatures,1+Math.ceil((u.n-1)/mini.represented)) || pts.some(([,y])=>y<floorY+5)) throw Error('상단 부대 발·그림자 위치');
            }
          }
        }
        return [D.board.field.forceKey,D.foes.filter(u=>D.weapon(u)==='gun').length,D.landscape.city];
      },{town,year,kind,key});
      assert.deepEqual(result,[key,+(year>=1600),kind==='garrison']);
      assert.equal(await page.locator('.lw-hostile .lw-face').count(),11);
      if(key!=='korea')assert.match(await page.locator('.lw-hostile').innerText(),/주술사/);
      await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
      await page.evaluate(()=>G.Games._landDebug.draw());
      await shot(key+'-'+year);
      if(key==='mexico') {
        const report=await page.evaluate(async()=>{
          const D=G.Games._landDebug, B=D.board, d=D.foes.at(-1).deputy;
          D.start();
          for(let j=0;j<6000&&!B.result&&!B.used.shaman;j++) {
            D.advance(1/30);
            await Promise.resolve();
          }
          D.draw();
          const cards=[...document.querySelectorAll('.lw-hostile .lw-face em')].map(el=>el.textContent);
          return [B.turn,B.used.shaman,d.g,cards[0],cards[1],document.querySelector('.lw-log').textContent.includes(d.name+' · '+d.skill.name)];
        });
        assert.deepEqual(report,[2,1,0,'6/9','0/6',true]);
        await shot('mexico-rite');
      }
      await page.evaluate(()=>{G.Games._landDebug.close();return window.roundDone;});
    }
    await page.setViewportSize({width:1280,height:850});
    await open('art_sources/landwar-grid-20261215/index.html');
    for(const [key,year,kind] of [['congo','1599','field'],['congo','1600','field'],['maya','1599','city'],['maghreb','1600','city'],['japan','1600','field']]){
      await page.selectOption('#region',key);await page.selectOption('#mode',kind);await page.selectOption('#year',year);
      await page.waitForFunction(()=>document.querySelector('#place').dataset.loaded&&!G.Img.busy()&&document.querySelectorAll('#muster img').length===2);
      const txt=await page.locator('#muster').innerText();
      assert.equal(/총병|철포병/.test(txt),year==='1600');
      assert.equal(await page.locator('#red').evaluate(e=>e.selectedOptions[0].parentElement.label),'지금 전장의 적군');
      await shot('preview-'+key+'-'+year);
    }
    for(const key of ['china','vietnam']) {
      await page.selectOption('#region',key);await page.selectOption('#year','1599');
      assert.match(await page.locator('#red').evaluate(e=>e.selectedOptions[0].textContent),/궁수대/);
      await page.selectOption('#year','1600');
      assert.match(await page.locator('#red').evaluate(e=>e.selectedOptions[0].textContent),/화기수|화창병/);
    }
    assert.deepEqual(errors,[]);console.log('공성·탐험·연도별 부대 도감 통과, 페이지·콘솔 오류 0');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
