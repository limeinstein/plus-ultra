/* 파일판에서 해전 속력과 자동 포격·접현 조건을 같은 선박으로 대조한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: {width:960, height:540} }), errors = [];
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil:'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());
    const report = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const B=G.Scenes.battle, ctl=G.BALANCE.navalControl, field=G.BALANCE.navalField;
      const check=(ok,msg)=>{ if(!ok) throw Error(msg); };
      G.U.rng=G.U.makeRng(1217);
      const s=G.State.newGame({name:'바람',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},
        st:{str:60,mar:60,int:60,cha:60},sk:{gun:1},lg:[],diff:'normal'});
      s.loc={mode:'sea',lon:-30,lat:30,heading:0};
      Object.assign(s.settings,{res:.35,sound:0,music:0,battleSpeed:1});
      s.fleet.ships=[G.R.newShip('galleon')]; s.fleet.crew=G.R.crewMax();
      G.Game.go('battle',{npc:{kind:'pirate',n:1,ships:['galleon']}});
      const st=B.runtime(), a=st.myFlag, d=st.enFlag;
      B.noRender=true;
      const tick=()=>B.update(.05);
      const order=id=>document.querySelector('.ord-btn[data-order="'+id+'"]').click();
      function reset(x) {
        Object.assign(st,{paused:false,hitstop:0,balls:[],simT:0,firstFireT:null});
        for(const b of [a,d]) Object.assign(b,{x:b===a?0:x,y:0,heading:0,vel:[0,0],halt:b===d,
          steer:null,moveTo:null,target:null,tactic:null,board:null,boardIntent:false,hp:b.maxHp,crew:b.crew0,
          reload:[1000,1000,1000],guns:{type:'saker',n:8}});
      }
      const speed=ctl.speed, boost=ctl.windBoost;
      function run(dir,spd,old) {
        reset(1800); a.steer=0; st.wind={dir,spd};
        ctl.speed=old?1.4:speed; ctl.windBoost=old?0:boost;
        for(let i=0;i<80;i++) tick();
        return a.x;
      }
      const ratios=[];
      try {
        for(const dir of [0,Math.PI/2,Math.PI]) for(const spd of [0,1]) {
          const old=run(dir,spd,true), now=run(dir,spd,false);
          check(old>0 && now/old>=2-1e-8,'이동 거리 '+dir+'/'+spd);
          ratios.push(+(now/old).toFixed(3));
        }
      } finally { ctl.speed=speed; ctl.windBoost=boost; }
      check(ratios[1]>ratios[5] && ratios[5]>ratios[4],'풍향·풍속 반영');
      const baseDistance=run(0,.5,false);
      try {
        ['stripes','pirate_skull','nation_joseon','noble_tokugawa','royal_habsburg'].forEach((id,i)=>{
          a.src.sailDesign=id;
          const k=run(0,.5,false)/baseDistance;
          check(Math.abs(k-1-(i+1)/100)<1e-7,id+' 해전 이동 거리 배율 '+k);
        });
      } finally { delete a.src.sailDesign; }
      for(const g of G.CANNONS) check(G.R.navalGunRange(g)===(90+55*g.range)*2.4,g.id+' 사거리');
      reset(500); st.wind={dir:0,spd:.5}; a.crew=120; d.crew=30;
      st.simT=30; st.firstFireT=2; order('focus'); tick();
      check(!a.boardIntent,'온전한 적선에 자동 백병전');
      d.hp=d.maxHp*field.autoBoardHp; st.firstFireT=st.simT-1; tick();
      check(!a.boardIntent,'첫 포성 뒤 대기');
      st.firstFireT=2; tick(); check(a.boardIntent,'손상된 적선에 접현');
      reset(500); a.crew=30; d.crew=120; st.simT=30; st.firstFireT=2;
      tick(); check(!d.board,'적이 선원 수만 보고 접현');
      a.hp=a.maxHp*.5; tick(); check(d.board===a,'적의 접현 기회');
      reset(180); st.wind={dir:Math.PI,spd:.7}; a.reload=[0,0,0]; order('gun');
      let fired=0;
      for(let i=0;i<400;i++){
        tick();
        check(!a.boardIntent&&!st.busy,'포격전 중 접현');
        if(st.balls.some(b=>b.from===a)) fired=Math.max(fired,Math.hypot(a.x-d.x,a.y-d.y));
      }
      const distance=Math.round(Math.hypot(a.x-d.x,a.y-d.y));
      check(fired>255 && distance>G.R.navalGunRange(G.CANNON.saker)*G.BALANCE.fleetOrders.gunKeep,
        '포격전 거리 회복 '+distance+' / '+fired);
      B.noRender=false; B.update(0);
      return {ratios,distance,guns:G.CANNONS.length};
    });
    assert.deepEqual(errors,[]);
    console.log('풍향별 속력 배수, 거리 회복, 포별 사거리와 양쪽 접현 조건 통과',report);
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
