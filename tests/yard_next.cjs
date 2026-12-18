/* 항구별 연구 순서와 연도가 오기 전의 선박 숨김, 종전 일지의 계획과 과제를 확인한다. */
'use strict';
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch({ headless:true, executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'] });
  const errors = [];
  try {
    const p = await b.newPage({ viewport:{ width:1440, height:900 }, hasTouch:true });
    p.on('pageerror', e => { errors.push(e.stack); console.error(e.stack); });
    p.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({body:'',contentType:'text/css'}));
    await p.addInitScript(() => {
      localStorage.setItem('pu.lang','ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await p.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, {waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(() => window.G?.Game?.sceneName==='title' && !G.Scenes.title.bootPending && !G.Loader?.shown?.(), null, {timeout:100000});
    p.setDefaultTimeout(18000);
    const $ = sel => p.locator(sel), act = id => $('[data-action="' + id + '"]'), row = t => $('.win .choice').filter({hasText:t}).first();
    const close = async () => $('.win .title .x').last().click();
    async function shot(key) {
      if (!process.env.YARD_SHOTS) return;
      await p.mouse.move(10,10);
      await p.waitForFunction(() => !document.querySelector('.toast'), null, {timeout:15000});
      await p.waitForTimeout(250);
      await p.waitForFunction(() => !G.Img.busy(), null, {timeout:30000});
      const missing = await p.evaluate(async () => {
        await Promise.all([...document.querySelectorAll('.win img')].map(i => i.decode()));
        return G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k));
      });
      assert.equal(missing.length,0, missing.slice(0,5).join(','));
      fs.mkdirSync(process.env.YARD_SHOTS,{recursive:true});
      await p.screenshot({path:path.join(process.env.YARD_SHOTS,key+'.png')});
    }
    await p.evaluate(async () => {
      const s = G.State.newGame({name:'주앙',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},st:{str:60,int:62,mar:58,cha:64},sk:{nav:2,survey:2,ops:1},lg:G.LANGS.map(()=>3),diff:'normal'});
      Object.assign(s.settings,{autosave:false,res:0.35,music:0,sound:0});
      const c=G.CITY_DATA[38], C=G.Scenes.city;
      s.fleet.ships=[G.R.newShip('carrack','산 가브리엘'),G.R.newShip('carrack','베리우')];
      s.fleet.ships[0].fig='angel';
      G.R.addItem(G.FIGUREHEAD.angel.itemId || 'angel');
      s.fleet.crew=145; s.player.gold=250000;
      s.loc={mode:'city',city:c.id,lon:c.lon,lat:c.lat,heading:0,via:'sea'};
      G.UI.clearScreen(); G.Game.showLayers(false,false,true);
      await G.Img.load(G.Img.pick(C.interiorKeys('shipyard',c,'')));
      G.Game.setScene(C.interior('shipyard',c,''));
      window.Y=C.B.shipyard; window.c=c; window.s=s;
      s.date={y:1560,m:1,d:1};
      s.player.gold=3000000;
      s.fleet.cargo={timber:{q:220,from:56,cost:4},hemp:{q:160,from:56,cost:3},copper:{q:80,from:56,cost:8}};
      s.tech={};s.yardResearch={};
      Y.buy(c);
    });
    const projectIds=()=>$('[data-project]').evaluateAll(rows=>rows.map(r=>r.dataset.project));
    const cards=()=>$('.shipcard').evaluateAll(rows=>rows.map(r=>r.dataset.id));
    const hidden=/동인도무역선|슬루프|전열함|클리퍼|케치|코치|조운선|벤자이센|파데와캉|구라브/;
    assert(!(await cards()).includes('frigate'));
    assert.doesNotMatch(await $('.win').last().textContent(),hidden);
    await shot('london-buy');
    await $('.shipcard[data-id="carrack"]').click();
    await $('.ship-preview').click();
    const types=await $('.cx-select option').evaluateAll(a=>a.map(o=>o.value));
    assert(!types.includes('frigate') && !types.includes('clipper') && types.includes('carrack'));
    await $('.cx-return').click();await close();await close();
    await p.evaluate(()=>{Y.invest(c,'shipline');});
    assert.match(await $('.yard-next').innerText(),/프리깃/);
    assert.doesNotMatch(await $('.yard-work').textContent(),hidden);
    await shot('london-invest');
    await act('next-ship').tap();
    assert.deepEqual(await projectIds(),['frigate','carronade']);
    assert.doesNotMatch(await $('.yard-work').textContent(),hidden);
    await shot('london-study');
    await act('back').click();
    const result=await p.evaluate(()=>{
      const Q=G.YardResearch,SH=G.Ships,ports=G.CITY_DATA;
      let n=0;
      function check(ok,msg){if(!ok)throw Error(msg);n++;}
      SH.techInvest(c,SH.techRemaining(c));
      const book=s.yardResearch;
      book.plan={city:c.id,id:'eastindiaman'};
      book.letters={[c.id+'/eastindiaman']:true};
      const start=JSON.stringify([s.player.gold,s.fleet.cargo]);
      check(!Q.plan() && !Q.setPlan(c,'eastindiaman'),'옛 계획 숨김');
      const blocked=Q.quote(c,'eastindiaman',false);
      check(!Q.start(blocked) && !Q.start({...blocked,why:[]}) && !Q.start(null),'우회 차단');
      check(start===JSON.stringify([s.player.gold,s.fleet.cargo]),'비용 유지');
      check(Q.start(Q.quote(c,'frigate',true)),'프리깃 착수');
      check(Q.nextShip(c)==='frigate' && !Q.plan() && !Q.knownShip(G.SHIP.frigate),'완료 전');
      s.date=Q.active(c).due;
      check(Q.daily().length===1 && Y.types(c).includes('frigate') && Q.knownShip(G.SHIP.frigate),'완료 후');
      check(Q.nextShip(c)==='eastindiaman' && Q.nextShip(ports[24])==='frigate','도시별 순서');
      check(Q.plan().id==='eastindiaman' && Q.invited(c,'eastindiaman'),'계획과 초빙장 복원');
      check(!Q.quote(c,'eastindiaman',false).why.length,'다음 연구 가능');
      Y.invest(c);return n;
    });
    assert.match(await $('.yard-next').innerText(),/동인도무역선/);
    assert.doesNotMatch(await $('.yard-work').textContent(),/슬루프|전열함/);
    await shot('london-next');
    await act('back').click();
    await p.evaluate(()=>{Y.buy(c);});
    assert((await cards()).includes('frigate'));
    assert(!(await cards()).includes('eastindiaman'));
    await close();
    await p.evaluate(()=>{
      s.yardResearch={plan:{city:38,id:'shipline'}};
      s.date.y=1480; G.Info.open('contract');
    });
    assert.doesNotMatch(await $('.win').last().textContent(),/전열함|대형 스쿠너|클리퍼|동인도무역선/);
    await close();
    await p.evaluate(()=>{Y.invest(c);});
    assert.equal(await act('special').count(),0);
    assert.equal(await act('next-ship').count(),0);
    assert.doesNotMatch(await $('.yard-work').textContent(),/전열함|프리깃|대형 스쿠너|갤리온|중카락|동인도무역선/);
    await act('study').click();
    assert.deepEqual(await projectIds(),['carronade']);
    await act('back').click();
    const years=await p.evaluate(()=>{
      const Q=G.YardResearch,ports=G.CITY_DATA;
      const rows=[[1480,0,'hcarrack'],[1500,0,null],[1534,0,null],[1535,0,'lgalleon'],[1555,0,null],
        [1524,190,null],[1525,190,'panokseon'],[1545,190,null],[1549,38,null],[1550,38,'frigate'],
        [1560,24,'frigate'],[1580,24,'eastindiaman'],[1600,24,'sloop'],[1630,38,'shipline'],[1650,38,null]];
      for(const [y,k,id] of rows){
        s.date.y=y;
        const actual=Q.nextShip(ports[k]);
        if(actual!==id) throw Error(y+' '+k+' '+actual);
        if(Q.specials().length!==[1550,1580,1635].filter(t=>t<=y).length) throw Error(y+' 특별 건조 공개');
      }
      // 종전 규칙으로 뒤 선종에 설계비를 이미 낸 경우는 먼저 마치도록 둔다.
      s.date={y:1560,m:1,d:1};s.yardResearch={jobs:{38:{id:'eastindiaman',due:{y:1560,m:8,d:1}}}};
      if(Q.nextShip(c)!=='eastindiaman' || Q.setPlan(c,'frigate')) throw Error('옛 연구 유지');
      s.date=Q.active(c).due;Q.daily();
      if(Q.nextShip(c)!=='frigate' || !Q.done(c,'eastindiaman')) throw Error('옛 연구 완료');
      return rows.length;
    });
    assert.deepEqual(errors,[]);
    console.log('조선소 구입·투자·연구·외관·수첩, 진행 조건',result,'연도 경계',years,'옛 계획·지급한 연구 유지, 오류 0');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
