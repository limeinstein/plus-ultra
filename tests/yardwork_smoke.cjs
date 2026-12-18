/* 조선소 1~3차. 실제 창에서 선택·결제·계획·연구·일지를 확인한다. */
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
    p.setDefaultTimeout(7000);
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
      const c=G.CITY_DATA[0], C=G.Scenes.city;
      s.fleet.ships=[G.R.newShip('carrack','산 가브리엘'),G.R.newShip('carrack','베리우')];
      s.fleet.ships[0].fig='angel';
      G.R.addItem(G.FIGUREHEAD.angel.itemId || 'angel');
      s.fleet.crew=145; s.player.gold=250000;
      s.loc={mode:'city',city:c.id,lon:c.lon,lat:c.lat,heading:0,via:'sea'};
      G.UI.clearScreen(); G.Game.showLayers(false,false,true);
      await G.Img.load(G.Img.pick(C.interiorKeys('shipyard',c,'')));
      G.Game.setScene(C.interior('shipyard',c,''));
      window.Y=C.B.shipyard; window.c=c; window.s=s;
      Y.refit(c);
    });
    await row('베리우').click(); await row('선수상').click();
    const owned = $('[data-fig="angel"][data-kind="owned"]');
    await owned.tap();
    await p.keyboard.press('ArrowDown');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.fig),'whale');
    await p.keyboard.press('ArrowUp');
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => s.player.gold),250000);
    assert.match(await $('.yard-detail').innerText(),/37.5%/);
    assert.match(await $('.yard-detail').innerText(),/저주 방지/);
    assert.match(await act('fit').innerText(),/150닢/);
    await $('[data-fig="michael"]').click();
    assert.ok(await act('fit').isDisabled());
    await $('[data-fig="angel"][data-kind="shop"]').click();
    assert.match(await act('fit').innerText(),/5,200/);
    assert.equal(await p.evaluate(() => s.player.gold),250000);
    await owned.click();
    await shot('01-figure');
    await act('fit').click();
    await p.waitForFunction(() => s.fleet.ships[1].fig === 'angel');
    assert.equal(await p.evaluate(() => s.player.gold),249850);
    await close();
    console.log('선수상 · 보유와 제작, 잠금과 중복, 선택과 장착 확인');
    await p.evaluate(() => { Y.invest(c); });
    assert.match(await $('.yard-forecast').innerText(),/선박 0종 · 장비 2종/);
    await shot('02-invest');
    await act('study').tap();
    await act('plan').click();
    assert.equal(await p.evaluate(() => G.YardResearch.plan().id),'hcarrack');
    assert.ok(await act('start').isDisabled());
    await act('letter').click();
    assert.match(await $('.yard-detail').innerText(),/48,000닢/);
    await shot('03-research');
    await act('fund').click();
    await act('invest').click();
    await p.getByRole('button',{name:'투자한다',exact:true}).click();
    await p.waitForFunction(() => G.Ships.tech(c) === 5);
    assert.equal(await p.evaluate(() => s.player.gold),179850);
    await p.evaluate(() => {
      if (!s.known.includes(7)) s.known.push(7);
      for (let n=0;n<G.Routes.need(0,7);n++) G.Routes.record(0,7,4);
      G.Info.open('contract');
    });
    assert.match(await $('.yard-notes').innerText(),/세빌리아/);
    await shot('04-notebook');
    await act('route-7').click();
    assert.equal(await p.evaluate(() => s.yardDestination),7);
    await close();
    await p.evaluate(async () => {
      const C=G.Scenes.city, say=C.say;
      s.loc.city=7;
      try { C.say=async () => {}; await Y.enter(G.CITY_DATA[7]); } finally { C.say=say; }
      s.loc.city=0;
      s.fleet.cargo={timber:{q:40,cost:15,from:56,lots:{56:{q:30,cost:10},0:{q:10,cost:30}}},
        copper:{q:5,cost:25,from:23},hemp:{q:10,cost:8,from:56}};
      Y.invest(c,'hcarrack');
    });
    assert.equal(await act('start').isDisabled(),false);
    await act('start').click();
    await p.getByRole('button',{name:'돌아간다',exact:true}).last().click();
    assert.equal(await p.evaluate(() => s.fleet.cargo.timber.q),40);
    await act('start').click();
    await p.getByRole('button',{name:'연구를 시작한다',exact:true}).click();
    await p.waitForFunction(() => G.YardResearch.active(c));
    assert.deepEqual(await p.evaluate(() => [s.player.gold,s.fleet.cargo.timber.q,s.fleet.cargo.timber.cost,
      Object.keys(s.fleet.cargo),G.YardResearch.invited(c,'hcarrack'),!!G.YardResearch.plan()]),[139850,10,30,['timber'],false,false]);
    console.log('연구 계획 · 수첩, 무료 초빙, 납품 취소와 원가, 착수 확인');
    const report = await p.evaluate(async () => {
      const Q=G.YardResearch, SH=G.Ships, U=G.U, ports=G.CITY_DATA, projects=G.BALANCE.yard.projects;
      let tests=0;
      const check=(v,msg) => { if(!v) throw Error(msg); tests++; };
      const save=() => { window.s=G.Game.state=G.State.deserialize(G.State.serialize()); };
      save();
      check(!!Q.active(c) && !Q.done(c,'hcarrack'),'연구 중 저장');
      const flagship=s.fleet.ships[0], mounted=flagship.fig;
      for(const f of G.FIGUREHEADS.concat([null])){
        const before=JSON.stringify([s.fleet.ships,s.player.items,s.player.gold]);
        const preview=G.FigFx.fleetLines(flagship,f);
        check(before===JSON.stringify([s.fleet.ships,s.player.items,s.player.gold]),'미리보기 중 원본 유지 '+f?.id);
        flagship.fig=f?.id || null;
        check(JSON.stringify(preview)===JSON.stringify(G.FigFx.fleetLines()),'장착 후 함대 효과 일치 '+f?.id);
        flagship.fig=mounted;
      }
      const due=Q.active(c).due;
      s.date=U.addDays(due,-1);
      check(!Q.daily().length && !Y.types(c).includes('hcarrack'),'완료 전');
      const out=G.Game.newDay();
      check(out.some(x=>x.text?.includes('중카락 연구가 끝났습니다')) && !Q.daily().length,'하루 진행·완료 한 번');
      save();
      check(Y.types(c).includes('hcarrack') && !Y.locked(c,'hcarrack') && !Y.types(ports[7]).includes('hcarrack'),'항구 한정 사용권');
      const sh=G.R.newShip('hcarrack','희망'); sh.built=0;
      s.fleet.ships.push(sh);
      check(Y.locked(c,'hcarrack') && Y._copyPlan(c,sh).lock,'중복 및 복제 차단');
      s.fleet.ships.pop();
      const before={moored:s.moored,strands:s.strands,squads:s.squads};
      for(const [k,v] of Object.entries({moored:{7:[sh]},strands:[{ships:[sh]}],squads:{list:[{ships:[sh]}]}})){
        s[k]=v; check(!!Y.locked(c,'hcarrack'),'보유 중 '+k); s[k]=before[k];
      }
      check(!Y.locked(c,'hcarrack'),'매각 후 재건조');
      s.fleet.ships.push(sh); s.date.y=1500;
      check(!Y.locked(c,'hcarrack') && Y.types(ports[7]).includes('hcarrack'),'통상 연도 제한 해제');
      s.fleet.ships.pop();
      const raw=JSON.parse(G.State.serialize());
      delete raw.yardLegacy;
      raw.tech={0:1,24:18000,38:10000,40:30000,226:70000};
      window.s=G.Game.state=G.State.deserialize(JSON.stringify(raw));
      check(SH.techNext(c)===9999 && SH.techRemaining(ports[24])===12000 && SH.tech(ports[38])===5,'옛 기본 3·4등급');
      check(SH.techRemaining(ports[40])===70000 && SH.tech(ports[226])===5,'옛 기본 2등급');
      save();
      check(SH.techAmt(ports[24])===18000 && SH.techRemaining(ports[24])===12000,'두 번 불러와도 실납부 유지');
      s.tech={24:18000}; s.yardLegacy={}; save();
      check(SH.techRemaining(ports[24])===62000,'새 부분 투자는 신요금 유지');
      s.tech={}; s.yardResearch={};
      for(const [k,vals] of [[229,[0,10000,30000,70000]],[226,[0,10000,30000,100000]],[24,[0,10000,80000]],[0,[0,70000]]]){
        check(String(SH.techSteps(ports[k]))===String(vals),'투자표 '+k);
      }
      function cargo() {
        s.fleet.cargo={timber:{q:150,cost:12,from:56},hemp:{q:100,cost:10,from:56},copper:{q:100,cost:20,from:23}};
        s.player.gold=3000000;
      }
      for(const [id,proj] of Object.entries(projects)){
        for(const k of proj.ports){
          s.yardResearch={}; s.tech={}; cargo();
          const port=ports[k]; s.loc.city=k; s.date={y:proj.start||1480,m:1,d:1};
          SH.techInvest(port,SH.techRemaining(port));
          if(proj.gear) s.tech[k]=SH.techSteps(port)[4-SH.techBase(port)];
          check(G.R.facilities(ports[Q.master(port,id)]).shipyard,'장인 항구 '+id);
          check(proj.gear || Y.types(port,G.SHIP[id].from).includes(id),'통상 건조 '+k+id);
          // 시작 연도가 겹치는 항구에서는 앞선 선종을 먼저 끝내야 한다.
          if(!proj.gear && Q.nextShip(port)!==id){
            const first=Q.nextShip(port);
            check(!!first && !Q.setPlan(port,id) && !Q.start(Q.quote(port,id,true)),'건너뛰기 차단 '+id);
            check(Q.start(Q.quote(port,first,true)),'앞선 과제 착수 '+first);
            s.date=Q.active(port).due; Q.daily(); cargo();
          }
          const q=Q.quote(port,id,true);
          check(q && !q.why.length && q.fee===Math.round(proj.cost*1.2) && q.days===proj.days+60,'연구 가능 '+id+' '+k+' '+q?.why);
          check(Q.start(q) && !Q.start(q) && s.player.gold===3000000-q.fee,'서신 중복 차단 '+id);
          check(!Q.done(port,id),'완료 전 '+id);
          s.date=q.due;
          check(Q.daily().length===1 && Q.done(port,id),'완료 '+id);
          if(proj.gear) check(id==='carronade'?Y.gunOk(port,G.CANNON[id]):Y.figOk(port,G.FIGUREHEAD[id]),'장비 해금 '+id);
          else check(Y.types(port).includes(id) && !Y.locked(port,id),'선박 해금 '+id);
        }
      }
      s.yardResearch={};s.tech={};s.loc.city=0;cargo();
      s.date={y:1480,m:5,d:1};
      const stale=Q.quote(c,'michael',true);
      s.fleet.cargo.timber.q=1;
      check(!Q.start(stale) && s.player.gold===3000000 && s.fleet.cargo.copper.q===100,'재료 부족 시 일괄 보류');
      cargo(); s.date.d++;
      check(!Q.start(stale),'예정일 변경 시 재확인');
      check(Q.start(Q.quote(c,'michael',true)),'미카엘상 의뢰');
      check(!Q.start(Q.quote(c,'hcarrack',true)),'도시 한 곳 한 건');
      s.loc.city=38;
      check(Q.start(Q.quote(ports[38],'carronade',true)),'두 도시 동시 진행');
      SH.techInvest(c,SH.techRemaining(c));
      check(!Q.active(c) && Q.done(c,'michael') && !!Q.active(ports[38]),'승급으로 장비 연구 즉시 완료');
      s.loc.city=0; cargo();
      s.date=U.addDays({y:1500,m:1,d:1},-120);
      check(!Q.start(Q.quote(c,'hcarrack',true)),'통상 건조일과 같은 날은 거절');
      s.date=U.addDays(s.date,-1);
      check(!Q.quote(c,'hcarrack',true).why.length,'하루라도 이르면 가능');
      s.yardResearch={}; s.tech={};s.date={y:1700,m:12,d:1};
      check(!Q.start(Q.quote(c,'michael',true)),'시대 종료 거절');
      s.date={y:1650,m:1,d:1}; s.loc.city=38;
      Y.invest(ports[38]);
      return tests;
    });
    assert.match(await $('.yard-forecast > .yard-line').allInnerTexts().then(a=>a.join(' ')),/전열함/);
    await close();
    await p.setViewportSize({width:768,height:432});
    await p.evaluate(() => { s.date={y:1480,m:5,d:1}; s.loc.city=0; Y.buy(c); });
    assert.equal(await $('.shipcard[data-id="hcarrack"]').count(),0);
    await p.getByRole('button',{name:'다음 선박 연구'}).tap();
    assert.equal(await $('[data-project="hcarrack"]').getAttribute('aria-pressed'),'true');
    assert.ok(await act('plan').isVisible());
    const box=await act('plan').boundingBox();
    assert.ok(box && box.y+box.height <= 432 && box.x+box.width <= 768);
    await act('back').tap();
    await close();
    console.log('선수상 전체 미리보기·옛 투자·선행 연구 9종 양쪽 항구·완료 소식·한 척 제한 등 '+report+'개 확인');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
})();
