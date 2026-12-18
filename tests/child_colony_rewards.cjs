/* 자택의 특기 표시와 개척 포상. 파일판에서 실제 선택지와 알현을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => { errors.push(e.stack || e.message || String(e)); console.error(e); });
    page.on('console', m => { if (m.type() === 'error') errors.push([m.text(), m.location().url]); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType:'text/css', body:'' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang','ko');
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, {waitUntil:'domcontentloaded', timeout:120000});
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title' && !G.Loader.shown(), null, {timeout:100000});
    page.setDefaultTimeout(10000);
    const shot = async name => {
      const dir = process.env.CHILD_COLONY_SHOTS;
      if (!dir) return;
      await page.mouse.move(1,1);
      await page.waitForTimeout(650);
      await page.waitForFunction(() => !G.Img.busy());
      const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
      fs.mkdirSync(dir, {recursive:true});
      await page.screenshot({path:path.join(dir,name+'.png')});
    };
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({name:'주앙',nation:'PT',job:'explorer',age:39,birth:{m:1,d:1},st:{str:60,int:60,mar:60,cha:60},
        sk:{nav:3,survey:3,sword:3,speech:3},lg:G.LANGS.map(()=>3),diff:'normal'});
      Object.assign(s.settings,{autosave:false,res:0.35,music:0,sound:0});
      const c=G.CITY_DATA[s.player.home], C=G.Scenes.city;
      s.player.wife=G.MAIDS[0].id;
      s.player.kids=[{name:'마리아',sex:'f',born:{y:s.date.y-13,m:1,d:1},bond:70,st:{str:55,int:65,mar:52,cha:69},
        sk:{nav:1,survey:2,speech:2},lg:{},edu:{},quotes:[G.HOME_QUOTES.sword.who+':sword']}];
      s.loc={mode:'city', city:c.id, lon:c.lon, lat:c.lat, via:'sea'};
      G.UI.clearScreen(); G.Game.showLayers(false,false,true);
      await G.Img.load(G.Img.pick(C.interiorKeys('home',c,'')));
      G.Game.setScene(C.interior('home',c,''));
      G.HomeLife.kidMenu(s.player.kids[0]);
    });
    const choice = t => page.locator('.win .choice').filter({hasText:t}).first();
    const ask = t => page.locator('.askrow button').filter({hasText:t}).first();
    assert.match(await choice('해도를 펴').innerText(), /측량.*이미 배움/);
    assert.match(await choice('별로 위도').innerText(), /항해술.*1→2단계 가능/);
    await page.evaluate(() => {
      // 대사 넘김만 생략하고 실제 질문과 연간 활동 처리를 거친다.
      window.sayBefore = G.UI.say;
      G.UI.say = async () => {};
    });
    await choice('가르침을 준다').click();
    assert.match(await ask('물길').innerText(), /항해술.*이미 배움/);
    await ask('학문').click();
    assert.match(await ask('세네카').textContent(), /항해술.*이미 배움/);
    assert.doesNotMatch(await ask('무사시').innerText(), /이미 배움/);
    await shot('lesson');
    await ask('세네카').click();
    await choice('가르침을 준다').waitFor();
    assert.match(await choice('가르침을 준다').innerText(), /올해는 했다/);
    await page.locator('.win .title .x').last().click();
    await page.evaluate(() => { G.Family.talk(); });
    await ask('가정교사').click();
    assert.match(await ask('항해술').innerText(), /1→2단계 가능/);
    assert.match(await ask('말솜씨').innerText(), /이미 배움/);
    assert.doesNotMatch(await ask('검술').innerText(), /이미 배움/);
    await ask('그만둔다').click();
    await page.evaluate(() => {
      const s=G.Game.state, k=s.player.kids[0], d=G.DISCOVERIES.find(x=>x.cat==='geo' && !x.tale);
      if (k.sk.nav !== 1 || k.edu[s.date.y]) throw Error('명언 중복 또는 가정교사 취소');
      if (G.KidGrow.skillNote({born:k.born},'nav',1)) throw Error('특기가 없는 옛 일지');
      const m={id:G.MATES[0].id,sk:Object.fromEntries(G.SKILLS.map(x=>[x.id,x.id==='nav'?3:0]))};
      if (!G.Retainer.teachList(m,k).includes('측량 ✓ 이미 배움')) throw Error(G.Retainer.teachList(m,k));
      s.disc[d.id]={found:G.U.dateNum(s.date),me:true};
      G.Encyc.show({id:d.id});
    });
    assert.match(await page.locator('.en-kid').innerText(), /측량.*이미 배움/);
    await page.locator('.win .title .x').last().click();
    console.log('통과 · 자택 활동과 명언, 가정교사, 스승, 백과사전');

    await page.evaluate(async () => {
      const s=G.Game.state, co=G.Colony, C=G.Scenes.city, sp=G.SPONSOR.pt_king, c=G.CITY_DATA[sp.city];
      const e=co.plant(co.candidates()[0].key);
      Object.assign(e,{name:'새봄',stage:3,need:{good:'timber',qty:100}});
      s.fleet.cargo.timber={q:100,cost:10};
      await co.onEnter(sp);
      if (e.rewarded || co.rewardSponsor()) throw Error('3단계 포상');
      const show=co.showStage, confirm=G.UI.confirm;
      co.showStage=async()=>{}; G.UI.confirm=async()=>true;
      await co.deliver(co.sync(e));
      co.showStage=show; G.UI.confirm=confirm;
      await co.onEnter(G.SPONSOR.fr_king);
      if (e.rewarded || !co.html().includes('개척 포상') || !co.todo(c).some(x=>x.text.includes('개척 포상'))) throw Error('외국 알현 또는 포상 안내');
      s.player.fame=0;
      s.loc={mode:'city',city:c.id,lon:c.lon,lat:c.lat,via:'sea'};
      await G.Img.load(G.Img.pick(C.interiorKeys(sp.bld,c,sp.id)));
      G.Game.setScene(C.interior(sp.bld,c,sp.id));
      G.UI.say = async (t,who) => { if (t.includes('새봄')) return window.sayBefore(t,who); };
      window.audience=C.B[sp.bld].enter(c,sp.id);
    });
    await page.locator('.dialog-speech').filter({hasText:'새봄'}).waitFor();
    await page.waitForFunction(() => document.querySelector('.dialog-speech')?.innerText.includes('금반지'));
    // 촬영을 생략해도 대화가 열리는 순간의 연속 입력 방지 시간이 지난 뒤 넘긴다.
    await page.waitForTimeout(await page.evaluate(() => G.FX.dialogPanel.advanceMs + 50));
    await shot('praise');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('.dialog-speech'));
    const result=await page.evaluate(async () => {
      const {State,Game,Colony:co,UI,R}=G, id=G.BALANCE.colony.rewardItem;
      const check=(v,m)=>{if(!v) throw Error(m);};
      check(await window.audience && R.itemCount(id)===1 && !co.rewardSponsor(),'본국 알현');
      Game.state=State.deserialize(State.serialize()); co.apply();
      await co.onEnter(G.SPONSOR.pt_king);
      check(R.itemCount(id)===1 && !co.html().includes('개척 포상'),'재접견과 저장 복원');
      const calls={}, lines=[];
      UI.say=async (t,who)=>{lines.push([t,who?.name]);};
      UI.ask=async ()=>'later';
      for (const nat of G.NATION_ORDER) {
        const s=State.newGame({name:'시험',nation:nat,byNation:true,job:'explorer',age:25,birth:{m:1,d:1},
          st:{str:60,int:60,mar:60,cha:60},sk:{},lg:G.LANGS.map(()=>3),diff:'normal'});
        if(nat==='KR') s.date.y=1550;
        s.player.fame=400000; co.daily();
        const sp=G.SPONSOR[co.st().call.sp], a=co.plant(co.candidates()[0].key);
        Object.assign(a,{stage:4,gov:1,name:'첫항구'}); co.sync(a);
        co.daily(); lines.length=0;
        await co.onEnter(sp);
        check(a.rewarded && co.st().call?.heard && R.itemCount(id)===1,nat+' 취임한 도시와 다음 의뢰');
        const [t,who]=lines[0];
        check(who && t.includes('첫항구') && t.includes(G.ITEM[id].name) && !t.includes('{'),nat+' 치하 대사');
        if(nat==='NL') check(t.includes('참사위원'),t);
        if(nat==='KR') check(t.includes('내리겠어요'),t);
        calls[nat]=who;
        const b=co.plant(co.candidates()[0].key);
        Object.assign(b,{stage:4,name:'둘째항구'}); co.sync(b);
        await co.onEnter(sp);
        check(R.itemCount(id)===2,nat+' 두 번째 개척');
      }
      // 이미 두 도시를 완공했던 옛 일지. 가득 찬 소지품에 들어가지 않으면 보관함으로 보낸다.
      co.list().forEach(e=>{delete e.rewarded;});
      Game.state.player.items=Array.from({length:R.ITEM_MAX},()=>({id:'compass'}));
      const sp=co.rewardSponsor();
      await co.onEnter(sp); await co.onEnter(sp);
      check(R.storage().find(x=>x.id===id)?.qty===2 && !R.itemCount(id),'보관함 일괄 지급');
      check(Game.state.log.some(x=>x.t.includes('첫항구') && x.t.includes('둘째항구') && x.t.includes('자택 보관함')),'포상 일지');
      return calls;
    });
    console.log('통과 · 완공과 접견, 옛 일지와 재방문, 동시 포상과 보관함',result);
    assert.deepEqual(errors, []);
    console.log('페이지 예외·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
