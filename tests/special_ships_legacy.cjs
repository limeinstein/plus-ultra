/* 0.423 보관본에서 새 시험 일지를 만들어 현재판으로 넘기고 후계자가 설계를 마치는지 확인한다. */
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
    const old = process.env.YARD_OLD || path.join(ROOT, 'tmp/release-0.423/frozen/index.html');
    const hasOld=fs.existsSync(old);
    const start=async file=>{
      await p.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded',timeout:120000});
      await p.waitForFunction(()=>window.G?.Game?.sceneName==='title' && !G.Loader.shown(),null,{timeout:100000});
    };
    await start(hasOld?old:path.join(ROOT,'index.html'));
    const before=await p.evaluate(()=>{
      const s=G.Game.state=G.State.newGame({name:'미겔',nation:'PT',job:'explorer',age:45,birth:{m:1,d:1},st:{str:60,int:62,mar:58,cha:64},sk:{nav:2,survey:2,ops:1},lg:G.LANGS.map(()=>3),diff:'normal'});
      s.date={y:1550,m:3,d:15}; s.tech={0:30000,24:18000,38:30000};
      s.settings.autosave=false; s.loc={mode:'city',city:0};
      s.player.gold=2500000; s.player.fame=20001;
      s.player.fameBy={ex:20001,tr:0,bt:0,so:0};
      s.stats.found=120; s.stats.profit=5000000;
      s.achv={fame_tr_20000:{d:s.date}};
      s.fleet.ships=[G.R.newShip('carrack','모험'),G.R.newShip('caravel','상인')];
      s.fleet.ships[0].fig='angel'; s.fleet.ships[0].guns={type:'saker',n:8};
      s.fleet.crew=120;s.fleet.cargo={timber:{q:60,cost:9,from:56},hemp:{q:50,cost:10,from:56},copper:{q:10,cost:15,from:56}};
      delete s.yardLegacy; delete s.yardResearch;
      const tech=[0,24,38].map(i=>[G.Ships.tech(G.CITY_DATA[i]),!!G.Ships.techBonus(G.CITY_DATA[i])]);
      return {version:G.Scenes.title.version,raw:G.State.serialize(),tech};
    });
    if(hasOld) assert.equal(before.version,'0.423');
    const transfer=async ({raw,kinChance})=>{
      const s=G.Game.state=G.State.deserialize(raw),Q=G.YardResearch,c=G.CITY_DATA[0],UI=G.UI;
      const snapshot=JSON.parse(G.State.serialize());
      const tech=[0,24,38].map(i=>[G.Ships.tech(G.CITY_DATA[i]),!!G.Ships.techBonus(G.CITY_DATA[i])]);
      if(!Q.progress('schooner').qualified || !Q.progress('clipper').qualified || Q.progress('firstrate').qualified) throw Error('옛 명성 또는 업적');
      if(!s.yardResearch.qualified.clipper) throw Error('옛 교역 실적 복원');
      s.stats.profit=0;
      G.Fame.add('ex',-20001);
      if(!Q.progress('schooner').qualified) throw Error('명성 하락 시 자격 소실');
      const q=Q.quote(c,'schooner',true);
      if(!Q.start(q)) throw Error('옛 일지 착수 '+q.why);
      UI.prompt=async(t,d)=>d; UI.choose=async(t,rows)=>rows[0].value;
      UI.ask=async(t,rows)=>(rows.find(x=>!x.dis)||rows[0]).value;
      UI.alert=UI.say=async()=>{}; UI.confirm=async()=>true; UI.toast=()=>{};
      G.Game.go=G.Game.refreshHud=G.State.save=()=>{};
      if(G.FamEv) G.FamEv.showPic=()=>({stop:async()=>{}});
      const heir={name:'마리아',sex:'f',born:{y:1528,m:1,d:1},sk:{},lg:{},st:{str:55,int:55,mar:55,cha:55},edu:{},bond:70};
      s.player.kids=[heir];G.Family.pickStorage=async()=>[];
      const admiral=s.player;
      // 시험 일지에서만 친족이 찾아오는 경우와 오지 않는 경우를 나눠 본다.
      G.BALANCE.oldGuard.kinChance=kinChance;
      await G.Family.succeed(heir,false);
      if(s.player===admiral || !Q.progress('schooner').qualified || !Q.progress('clipper').qualified || !Q.active(c)) throw Error('가문 승계');
      s.date=q.due;
      if(!Q.daily().length || !Q.done(c,'schooner') || G.Scenes.city.B.shipyard.locked(c,'schooner')) throw Error('계승 후 설계 완료');
      return {tech,ships:snapshot.fleet.ships,achv:snapshot.achv};
    };
    const raw=JSON.parse(before.raw);
    for(const kinChance of [0,1]){
      await start(path.join(ROOT,'index.html'));
      const [after]=await Promise.all([
        p.evaluate(transfer,{raw:before.raw,kinChance}),
        kinChance && p.getByText('고른 사람을 남긴다',{exact:true}).click({timeout:60000})
      ]);
      if(hasOld) assert.deepEqual(after.tech,before.tech);
      assert.deepEqual(after.ships,raw.fleet.ships);
      assert.deepEqual(after.achv,raw.achv);
      console.log(kinChance?'친족 방문 후 승계':'친족 방문 없이 승계');
    }
    assert.deepEqual(errors,[]);
    console.log(hasOld?'0.423 원본으로 만든 시험 일지':'특별 건조 필드를 뺀 시험 일지','기술·할인·장비·함대·업적·명성 하락·후계자 승계 및 설계 완료 확인');
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
