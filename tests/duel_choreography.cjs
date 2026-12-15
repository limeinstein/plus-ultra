/* 실제 파일판에서 그림 연결·상성·기술 양쪽 동작·승패를 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--disable-accelerated-2d-canvas',
      '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { timeout: 120000 });
    const count = await page.evaluate(async () => {
      const art = G.DUEL_ART, motion = G.DuelMotion;
      const ids = G.Img.list('duel/fighters/').map(k => k.split('/').pop()).concat(Object.keys(art.fighterFiles));
      const modes = ['approach','ready','idle','first','flank','guard','guardHit','parry','rebound','retreat','pursue','turn','whiff',
        'exposed','seize','lock','bound','keep','release','parley','listen','yield','accept','bluff','startled','roar','dazed',
        'lure','trip','draw','shoot','toss','pocket','leave','enter','return','resist','check','flourish','victory'];
      let cells = 0, steps = 0;
      for (const id of ids) {
        const f = { spriteId: id, x: 0 };
        if (!art.contact[id] || !art.fallGeometry[id]) throw Error(id + ' 좌표 누락');
        const files = [art.fighterFiles[id] || 'duel/fighters/' + id];
        if (!art.fighterFiles[id]) files.push('duel/fighters_ext/' + id + '_atk', 'duel/fighters_ext/' + id + '_react');
        // 실제 등록된 원본을 한 명씩 해독하고 사용 칸의 불투명한 부분을 검사한다.
        const images = await Promise.all(files.map(async k => {
          const im = new Image(); im.src = G.Img.src(k); await im.decode(); return im;
        }));
        [f.spriteImg, f.atkSheet, f.reactSheet] = images;
        const checked = new Set(), c = document.createElement('canvas');
        c.width = 108; c.height = 76;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        function check() {
          const [r, col, img] = motion.sample(f), key = [images.indexOf(img || f.spriteImg), r, col].join('/');
          if (checked.has(key)) return key;
          checked.add(key); cells++;
          ctx.clearRect(0, 0, 108, 76);
          ctx.drawImage(img || f.spriteImg, col*432, r*304, 432, 304, 0, 0, 108, 76);
          if (!ctx.getImageData(0,0,108,76).data.some((v,i) => i%4===3 && v>80)) throw Error(id+' '+f.pose+' 빈 칸 '+key);
          return key;
        }
        for (const pose of modes) for (let i=0; i<=8; i++) {
          Object.assign(f, { pose, pt: i/8, x: i*19 }); check();
        }
        const seq = new Set();
        for (const move of ['slash','thrust','bash','rise']) {
          f.variant = f.reaction = move;
          const frames = [];
          for (const pose of ['wind','wind','swing','contact','follow','recover']) {
            f.pose = pose; f.pt = frames.length === 1 ? .9 : 0; frames.push(check());
          }
          seq.add(frames.join('-'));
          for (const matchup of [-1,0,1]) for (let i=0; i<=8; i++) {
            Object.assign(f, { pose:'hit', pt:i/8, matchup, hardHit:matchup>0 }); check();
          }
        }
        if (seq.size !== 4) throw Error(id+' 공격 자세 중복');
        const look = id === 'main_admiral' ? 'admiral' : id;
        if (G.HERO_MOTION[look] || G.MATE_WALKS[id]) {
          motion.loadSteps(f);
          const keys = G.MATE_WALKS[id] ? [G.MATE_WALKS[id].key] :
            ['walk','run'].map(k => 'characters/'+look+'/motion/stride_'+k);
          await Promise.all(keys.map(k => G.Img.load(k)));
          for (const pose of ['leave','retreat','enter']) {
            const indices = new Set();
            for (let x = 0; x < 230; x += 4) {
              Object.assign(f, { pose, x }); const st = motion.stepFrame(f);
              if (!st.source || st.flip !== (pose === 'leave')) throw Error(id+' 보행 방향');
              indices.add(st.index);
            }
            if (indices.size !== 8) throw Error(id+' 보행 칸 수');
          }
          steps++;
        }
      }
      return { fighters: ids.length, steps, cells };
    });
    console.log(count);
    assert.equal(count.fighters, 121); assert.equal(count.steps, 49);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 300));
    await page.evaluate(async () => {
      const s = G.State.newGame({ name:'시험 제독', nation:'PT', job:'explorer', age:25, birth:{m:1,d:1},
        st:{str:80,int:70,mar:80,cha:70}, sk:{sword:2}, lg:[], diff:'normal' });
      Object.assign(s.settings, { res:.35, sound:0, music:0 });
      s.mates=[{id:'ar_firuze',role:'first'}];
      G.Games.duelDebug = { events: [] };
      const keys = ['duel/cutins/main_admiral','duel/finishers/common/roar','duel/finishers/common/secret_dagger',
        'duel/finishers/common/secret_gun','duel/fighters/ar_firuze','characters/mates/ar_firuze/walk'];
      await Promise.all(keys.map(k=>G.Img.load(k)));
      window.openFight = (stance='guard') => {
        window.result = G.Games.duel({ name:'시험 해적', sprite:'pr_teach', style:'slash', look:'pirate', skill:1 },
          { place:'deck', sprite:'main_admiral', stance, fastEnd:true });
        document.querySelector('.rd-sys .btn').click();
        window.d = G.Games._duelDebug; d.fast=true;
        window.resetPair = (ok=true) => {
          for (const f of [d.me,d.en]) Object.assign(f,{hp:10000,maxHp:10000,spirit:100,stun:0,used:{},move:'slash',style:'slash',sword:2});
          G.U.chance = () => ok;
          G.Games.duelDebug.events.length=0;
        };
      };
      openFight();
    });
    await page.clock.runFor(960);
    assert(await page.evaluate(() => d.me.pose==='idle' && d.en.pose==='idle' && !!d.en.spriteImg));
    const moves = ['slash','thrust','bash'];
    for (const [i,mv] of moves.entries()) for (const [j,op] of moves.entries()) for (const hit of [true,false]) {
      await page.evaluate(({mv,op,hit}) => {
        resetPair(hit); d.en.move=op;
        window.attack = d.strike(d.me,mv,{noCrit:true});
      }, {mv,op,hit});
      await page.clock.runFor(820);
      const r = await page.evaluate(async () => ({ ...await attack, hp:d.en.hp, contact:G.Games.duelDebug.events.filter(e=>e.type==='contact') }));
      const adv = i===j ? 0 : (i+2)%3===j ? 1 : -1;
      assert.equal(r.adv,adv); assert.equal(r.contact.length,1);
      assert.equal(r.kind, hit?'hit':adv<0?'parry':'block');
      assert.equal(r.hp<10000,hit); assert.equal(r.contact[0].adv,adv);
    }
    console.log('상성 9쌍 명중·막기·받아넘기기 18건 통과');
    async function play(id, ok, poses, side='me', extra={}) {
      await page.evaluate(({id,ok,side,extra}) => {
        resetPair(ok); Object.assign(d[side],extra);
        window.finished=false; d.useTech(id,d[side]).then(()=>{window.finished=true;});
      }, {id,ok,side,extra});
      await page.clock.runFor(2700);
      const out=await page.evaluate(()=>({done:finished, poses:G.Games.duelDebug.events.filter(e=>e.type==='pose').map(e=>e.name)}));
      assert(out.done, id+' 종료 '+out.poses);
      for (const p of poses) assert(out.poses.includes(p), id+' '+p+' '+out.poses);
    }
    await play('first',true,['first','release']);
    await play('flank',true,['flank','swing','contact']);
    await play('feint',false,['retreat','check','return']);
    await play('feint',true,['retreat','pursue','whiff','turn','swing'],'en');
    await play('feint',true,['retreat','turn','return']);
    assert(await page.evaluate(()=>d.flags.feintMe));
    await page.evaluate(()=>{
      resetPair(); d.en.spirit=0;
      const toggle=()=>document.querySelector('.rd-sys .btn').click();
      toggle(); window.roundPlay=d.step(); toggle();
    });
    await page.clock.runFor(2400);
    assert(await page.evaluate(async()=>{
      await roundPlay;
      return !d.flags.feintMe && d.me.hp===10000 && d.en.hp<10000 &&
        G.Games.duelDebug.events.some(e=>e.name==='whiff' && e.side==='en');
    }), '거짓퇴각에 걸린 쪽은 상대를 맞히지 못한다');
    await play('capture',false,['seize','resist','rebound','swing']);
    await play('persuade',false,['parley','listen','roar']);
    await play('bluff',true,['bluff','startled']);
    await play('lure',true,['lure','pursue','trip','dazed']);
    await play('roar',true,['roar','dazed']);
    await play('secret',true,['draw','toss','pocket']);
    await play('secret',true,['draw','shoot','pocket'],'me',{shoot:1});
    await play('deathblow',false,['wind','exposed','recover','swing']);
    await play('special',true,['wind','contact','follow','recover']);
    await play('swap',true,['leave','enter','ready']);
    assert.equal(await page.evaluate(()=>d.me.spriteId),'ar_firuze');
    await play('capture',true,['seize','bound','keep']);
    assert.deepEqual(await page.evaluate(async()=>[await result,G.Games.lastDuel.how,d.en.pose]),['win','capture','bound']);
    await page.evaluate(()=>openFight());
    await page.clock.runFor(900);
    await play('persuade',true,['parley','yield','accept']);
    assert.deepEqual(await page.evaluate(async()=>[await result,G.Games.lastDuel.how,d.en.pose]),['win','persuade','yield']);
    await page.evaluate(()=>{
      openFight('capture');
      resetPair(); d.en.hp=1; d.en.spirit=0; d.me.might=1000;
      const toggle=()=>document.querySelector('.rd-sys .btn').click();
      toggle(); d.step(); toggle();
    });
    await page.clock.runFor(2200);
    assert.deepEqual(await page.evaluate(async()=>[await result,G.Games.lastDuel.how,d.en.pose,
      G.Games.duelDebug.events.some(e=>e.name==='down')]),['win','capture','bound',false]);
    await page.evaluate(()=>openFight());
    await page.clock.runFor(900);
    await page.evaluate(()=>document.querySelectorAll('.rd-sys .btn')[2].click());
    await page.clock.runFor(1000);
    assert.deepEqual(await page.evaluate(async()=>[await result,d.me.pose]),['flee','leave']);
    assert.deepEqual(errors,[]);
    console.log('기술 12종·성공과 실패·교체·생포·설득·퇴각 통과, 오류 0건');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
