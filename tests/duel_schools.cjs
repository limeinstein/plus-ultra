/* 지역별 검술·반격·부상과 조작 확인. OUT을 지정하면 실제 게임 무대를 저장한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const out = process.env.OUT, film = process.env.FILM;
if (out) fs.mkdirSync(out,{recursive:true});
if (film) fs.mkdirSync(film,{recursive:true});
(async()=>{
  const browser = await chromium.launch({executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--no-sandbox','--allow-file-access-from-files','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-accelerated-2d-canvas']});
  const errors=[];
  try {
    const page=await browser.newPage({viewport:{width:1280,height:850}});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{timeout:120000});
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now()+550));
    const result=await page.evaluate(()=>{
      const s=G.State.newGame({name:'항해사',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},st:{str:80,int:65,mar:82,cha:80},sk:{sword:3},lg:[],diff:'normal'});
      Object.assign(s.settings,{res:.35,shake:true,sound:0,music:0});
      G.Games.duelDebug={events:[]};
      const schools=Object.values(G.DuelSchools.all);
      const heights=Object.keys(G.DUEL_CHEST).filter(id=>!G.FX.duel.stature.giants[id]).map(spriteId=>G.DuelMotion.height({spriteId}));
      if(Math.max(...heights)-Math.min(...heights)>12)throw Error('키 조정 범위 초과');
      for (const school of schools) {
        const tracks=G.DUEL_PATHS[school.id];
        if(Object.keys(tracks).length!==15)throw Error(school.id);
        for(const poses of Object.values(tracks)) if(poses.length!==17||poses.some(v=>v.length!==6||!v.every(Number.isFinite)))throw Error('동작 누락');
        const alt=G.DUEL_PATHS[school.id+'_f'];
        for(const female of [false,true])for(const method of ['quick','heavy']) {
          const f={school,female,method,variant:'slash'}, key=school.id+'_'+method+(female?'_f':'');
          const sheet=G.DUEL_PATHS[key];
          if(!sheet||Object.keys(sheet).length!==9)throw Error(key);
          for(const [name,path] of Object.entries(sheet)) {
            if(path.length!==17||path.some(v=>v.length!==(female?7:6)||!v.every(Number.isFinite))||
              G.DuelMotion.pathKey(f,name)!==key||JSON.stringify(path)===JSON.stringify((female&&alt[name]||tracks[name])))throw Error(key+' '+name);
          }
          for(const mv of ['slash','thrust','bash'])for(const kind of ['hit','block','parry']) {
            const timing=G.FX.duel.impact.timing[mv];
            f.variant=mv;
            const beats=[{}, {opening:true},{reply:true}].map(opts=>G.DuelMotion.rhythm(f,timing,kind,opts));
            if(beats.some(b=>Math.abs(b.total-b.wind-b.swing-b.gap-b.rest)>.001||b.wind<=0||b.follow>=b.gap)||
              beats[2].wind+beats[2].swing>=beats[0].wind+beats[0].swing)throw Error(key+' 박자');
          }
        }
        if(Object.keys(alt).length!==8)throw Error(school.id+' 모아딛기');
        for(const [name,poses] of Object.entries(alt)) {
          if(poses.length!==17||poses.some(v=>v.length!==7||!v.every(Number.isFinite)))throw Error(name+' 여성 동작 누락');
          if(!poses.some(v=>v[6]))throw Error(name+' 옆걸음 누락');
          if(name!=='walk'&&poses.every((v,i)=>v.slice(0,6).every((n,j)=>n===tracks[name][i][j])))throw Error(name+' 동작 중복');
          if(!G.DuelMotion.pathKey({female:true,school},name).endsWith('_f'))throw Error(name+' 여성 동작 연결');
        }
      }
      const sex=G.DuelSchools.female;
      if(!sex({admiral:true},{g:'f'})||sex({admiral:true},{g:'m'})||!sex({spriteId:'pr_chingshih'})||
        !sex({spriteId:'soldier_f'})||!sex({portrait:{g:'f'}})||sex({spriteId:'samurai'}))throw Error('인물 판별');
      for(const pose of Object.keys(G.DUEL_PATHS.eu)) {
        const variants=new Set(schools.map(sc=>JSON.stringify(G.DUEL_PATHS[sc.id][pose])));
        if(variants.size<schools.length && pose!=='tired') throw Error(pose+' 지역 중복 '+variants.size);
      }
      window.begin=async function(left,right,place) {
        const mix=G.FX.duel.motion.sound;
        window.murmur=place==='tavern'||place==='city'?mix.indoor:place==='bridge'||place==='deck'?mix.murmur:mix.field;
        const ids=[left,right].map(id=>G.DUEL_ART.fighterFiles[id]||'duel/fighters/'+id);
        // 첫 그림을 그리기 전에 실제 무대와 전투용 원화까지 불러온다.
        ids.push('duel/backgrounds/'+G.DUEL_ART.backgrounds[place]);
        for(const id of [left,right])for(const suffix of ['atk','react']){
          const key='duel/fighters_ext/'+id+'_'+suffix;
          if(G.Img.has(key))ids.push(key);
        }
        const images=await Promise.all(ids.map(id=>G.Img.load(id)));
        if(images.some(im=>!im||!im.naturalWidth))throw Error('무대 원화 누락 '+place);
        window.gameResult=G.Games.duel({name:G.DUEL_ART.fighters.find(v=>v.id===right)?.name||'검객',sprite:right,style:'slash',skill:2},
          {sprite:left,place,stance:'guard',fastEnd:true});
        document.querySelector('.rd-sys .btn').click();
        window.d=G.Games._duelDebug;window.cv=document.querySelector('.rd-stage canvas');
        G.U.chance=()=>true;
        for(const f of [d.me,d.en]) {f.maxHp=f.hp=100;f.spirit=100}
      };
      return [schools.length,Object.keys(G.DUEL_CHEST).length,G.DuelSchools.pick({admiral:true},'jp',{nation:'KR'}).id,G.DuelSchools.pick({admiral:true},'kr',{nation:'PT',equip:{weapon:'katana'}}).id];
    });
    assert.deepEqual(result,[9,121,'kr','jp']);
    console.log('동작 531개, 전투원 121명, 출신·장비·보법·합 시간 통과');
    async function ready(){
      await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100,timeout:90000});
      const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
      assert.deepEqual(missing,[]);
    }
    async function shoot(name,full){
      if(!out)return;
      await ready();
      if(full) await page.screenshot({path:path.join(out,name+'.png')});
      else fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(await page.evaluate(()=>cv.toDataURL().split(',')[1]),'base64'));
    }
    let i=0;
    const shots=[];
    async function play(ms,name) {
      if(!film) return page.clock.runFor(ms);
      await ready();
      const shot={start:i,name,murmur:await page.evaluate(()=>window.murmur)};
      shots.push(shot);
      const clock=await page.evaluate(()=>[performance.now(),G.Games.duelDebug.events.length]);
      for(let j=0;j<ms;j+=40){
        await page.clock.runFor(40);
        const data=await page.evaluate(()=>!G.Img.busy()&&cv.isConnected&&cv.toDataURL('image/jpeg',.96).split(',')[1]);
        if(!data)throw Error('그림 대기 '+name);
        fs.writeFileSync(path.join(film,String(i++).padStart(5,'0')+'.jpg'),Buffer.from(data,'base64'));
      }
      shot.hits=await page.evaluate(([now,n])=>G.Games.duelDebug.events.slice(n).filter(e=>e.type==='bind'||e.type==='contact')
        .map(e=>[Math.round((e.time-now)/40),e.type==='bind'||e.kind!=='hit'||e.material==='armor',e.move==='bash']),clock);
      shot.audio=await page.evaluate(([now,n])=>G.Games.duelDebug.events.slice(n).filter(e=>e.type==='audio')
        .map(e=>[e.time-now,G.SFX_FILES.sets[e.key].f[e.index],e.gain*G.SFX_FILES.sets[e.key].v,e.rate]),clock);
    }
    const steps=process.env.FOOTWORK, close=process.env.EXCHANGE;
    if(close||!film) {
      for(const [a,b,place,id] of [['joseon_courier','ganghui','bridge','kr'],['castilla_f','soldier_f','city','eu'],['ar_firuze','ar_gulizar','tavern','is']]){
        await page.evaluate(args=>begin(...args),[a,b,place]);
        await ready();await page.clock.runFor(1640);
        assert.deepEqual(await page.evaluate(()=>[d.me.school.id,d.en.school.id,d.me.method,d.en.method]),[id,id,'quick','heavy']);
        await shoot(id+'-close',true);
        if(process.env.BRIDGE_STILL&&!film){assert.deepEqual(errors,[]);console.log('외나무다리 그림·조작 화면 통과');return}
        await play(400,'겨눔');
        for(const mv of [1,3]) {
          await page.evaluate(mv=>{
            G.Games.duelDebug.events.length=0;
            document.querySelectorAll('.rd-moves .row .btn')[mv].click();
            for(const f of [d.me,d.en]) {f.spirit=0; f.hp=f.maxHp=250;f.might=70;f.sword=2}
            d.en.style=mv===1?'bash':'thrust';
            d.me.might=96;
            let i=0;
            G.U.chance=p=>p>=.15&&p!==.55&&(mv===1||++i>1);
            const toggle=()=>document.querySelector('.rd-sys .btn').click();
            toggle(); window.done=false; d.step().then(()=>window.done=true);toggle();
          },mv);
          await play(2440,'근접 공방');
          const info=await page.evaluate(()=>{
            const ev=G.Games.duelDebug.events, c=ev.filter(e=>e.type==='contact'), beats=ev.filter(e=>e.type==='beat');
            return [done,c.length,beats.length,beats[1]?.reply,c[1]?.time-c[0]?.time,ev.filter(e=>e.type==='audio').map(e=>e.key),d.me.x,d.en.x];
          });
          assert.deepEqual(info.slice(0,4),[true,2,2,true]);
          assert(info[4]>0 && info[4]<800,id+' 응수 시간 '+info);
          assert(info[5].includes('duelSteel')&&info[5].includes('duelSweep')&&info[5].includes(id==='kr'?'duelVoiceM':'duelVoiceF'));
          assert.deepEqual(info.slice(6),[0,0]);
          console.log(id,mv,'타격 사이',Math.round(info[4]),'ms');
        }
        await page.evaluate(()=>{d.me.spirit=100; G.U.chance=()=>true;d.useTech('flank')});
        await play(760,'패링');await shoot(id+'-close-bind');
        await play(1560,'반격');
        await page.evaluate(()=>{d.en.hp=1;d.en.stun=0;G.U.chance=()=>true;d.useTech('capture')});
        await page.clock.runFor(2450);
        assert.equal(await page.evaluate(()=>gameResult),'win');
      }
    }
    if(steps||!film){
      for (const [woman,man,place,id,mv] of [['soyoung','joseon_swordsman','bridge','kr','slash'],['jessica','main_admiral','city','eu','thrust']]){
        await page.evaluate(args=>begin(...args),[woman,man,place]);
        await ready();
        await page.clock.runFor(1640);
        assert.deepEqual(await page.evaluate(()=>[d.me.female,d.en.female,d.me.school.id,d.en.school.id]),[true,false,id,id]);
        await page.evaluate(()=>{
          for (const f of [d.me,d.en]) Object.assign(f,{pose:'approach',x:-155,stepStart:-155,pt:0,poseT:.82,poseDur:.82});
        });
        await play(400,'접근');await shoot(id+'-steps');
        await play(1040,'준비');
        for (const [side,action,hit] of [['me',mv,true],['en',mv,true],['en','slash',false],['me','flank',true]]) {
          await page.evaluate(([side,action,hit])=>{
            G.Games.duelDebug.events.length=0;
            G.U.chance=()=>hit;
            window.done=false;
            d.me.spirit=100;
            if(!hit)d.me.move='thrust';
            (action==='flank'?d.useTech(action):d.strike(d[side],action,{noCrit:true,sure:hit})).then(()=>window.done=true);
          },[side,action,hit]);
          if(action==='flank') {
            await play(760,'흘리기');await shoot(id+'-deflect');
            await play(1560,'반격');
          } else {
            await play(240,hit?side:'비켜서기');await shoot(id+'-'+(hit?side:'slip'));
            await play(240,'접촉');if(side==='me')await shoot(id+'-attack');
            await play(840,'회수');
          }
          const data=await page.evaluate(()=>[done,G.Games.duelDebug.events.filter(e=>e.type==='contact').map(e=>e.kind)]);
          assert.deepEqual(data,[true,[hit?'hit':'parry']]);
        }
        await page.evaluate(()=>{d.en.hp=1;d.en.stun=0;G.U.chance=()=>true;d.useTech('capture')});
        await page.clock.runFor(2450);
        assert.equal(await page.evaluate(()=>gameResult),'win');
        console.log(woman,man,'같은 검법에서 두 보법 확인');
      }
    }
    const pairs=steps||close?[]:[['main_admiral','samurai','bridge','eu','jp'],['joseon_swordsman','guan_yu','city','kr','cn'],
      ['arslan','indian_warrior','tavern','is','in'],['vietnamese_woman','african_warrior','land','se','af'],
      ['mesoamerican_warrior','main_admiral','explore','am','eu']];
    for (const [a,b,place,left,right] of pairs) {
      await page.evaluate(args=>begin(...args),[a,b,place]);
      await ready();
      await page.clock.runFor(1640);
      const pos=await page.evaluate(()=>[d.me.school.id,d.en.school.id,document.querySelector('[data-tech=flank]').textContent,
        document.querySelector('.rd-moves .row').textContent,d.me.school.moves.slash]);
      assert.deepEqual(pos.slice(0,2),[left,right]);assert(pos[3].includes(pos[4]));
      assert(!pos[2].includes('측면공격'));
      const tip=await page.evaluate(()=>{
        const b=document.querySelector('[data-tech=flank]');
        return b.dataset.summaryText || b.title;
      });
      if(left==='eu')assert(tip.includes('Parry'));
      else assert(!tip.includes('패링')&&tip.includes(await page.evaluate(()=>d.me.school.guard)));
      await shoot(left+'-start',left==='eu');
      if (left==='eu') {
        await shoot('bridge');
        await play(560,'대치');
        for (const [side,mv] of [['en','slash'],['me','thrust'],['en','bash']]) {
          await page.evaluate(([side,mv])=>{
            const a=d[side], b=side==='en'?d.me:d.en;
            a.spirit=40;b.move=mv;G.Games.duelDebug.events.length=0;
            window.done=false;d.strike(a,mv,{noCrit:true,sure:true}).then(()=>window.done=true);
          },[side,mv]);
          await play(1320,mv);
          assert.deepEqual(await page.evaluate(()=>[done,G.Games.duelDebug.events.filter(e=>e.type==='contact').length]),[true,1]);
        }
        await page.evaluate(()=>{for(const f of [d.me,d.en]) {f.hp=100;f.scars=[];f.spirit=100}});
      }
      if(left==='eu'||left==='kr'){
        for(const width of [800,1100]) {
          await page.setViewportSize({width,height:width===800?450:760});
          await page.waitForTimeout(350);
          const clipped=await page.evaluate(()=>[...document.querySelectorAll('.rd-ctrl button')].filter(b=>{
            const r=b.getBoundingClientRect();return r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||b.scrollWidth>b.clientWidth+2;
          }).map(b=>b.textContent));
          if(clipped.length)await shoot('layout-'+left+width,true);
          assert.deepEqual(clipped,[],left+' '+width+' 버튼 넘침 '+clipped);
        }
        await page.setViewportSize({width:1280,height:850});
      }
      await page.evaluate(()=>{G.Games.duelDebug.events.length=0; window.done=false; d.useTech('flank').then(()=>window.done=true)});
      await play(760,'패링'); await shoot(left+'-bind');
      await play(360,'반격'); await shoot(left+'-reply');
      await play(1200,'수습');
      const check=await page.evaluate(()=>[done,d.me.hp,d.en.hp<100,G.Games.duelDebug.events.filter(e=>e.type==='bind'||e.type==='contact').map(e=>e.type)]);
      assert.deepEqual(check,[true,100,true,['bind','contact']]);
      if(left==='eu') {
        for(const hp of [100,75,50,25]){
          const level=await page.evaluate(hp=>{d.me.hp=d.en.hp=hp;return G.DuelMotion.injury(d.me)},hp);
          assert.equal(level,4-hp/25);
          await play(720,'부상'); await shoot('hp-'+hp);
        }
      }
      if(left==='kr'||left==='is'){
        await page.evaluate(()=>{d.me.hp=43; d.en.hp=19; G.U.chance=()=>true;d.useTech(d.me.school.id==='kr'?'lure':'feint',d.me)});
        await play(2400,'전술');
        await shoot(left+'-tactic');
      }
      await page.evaluate(()=>{d.en.hp=1;d.en.stun=0;G.U.chance=()=>true;d.useTech('capture')});
      await page.clock.runFor(2450);
      assert.equal(await page.evaluate(()=>gameResult),'win');
      console.log(left,right,place,pos[2],'반격 통과');
    }
    assert.deepEqual(errors,[]);
    if(film)fs.writeFileSync(path.join(film,'shots.json'),JSON.stringify(shots));
    console.log('그림 누락·화면 오류·콘솔 오류 0',i,'프레임');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
