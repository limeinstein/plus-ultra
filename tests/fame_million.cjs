/* 항해 명성 100만 회귀 시험. QA_FROM은 skilled-1701.cjs의 항구 저장 폴더.
   현장 간 이동은 생략한다. 좌표 탐색, 발견, 발표, 날짜 정산, 저장과 보상은 게임 코드를 쓴다.
   사용자의 저장 공간과 분리된 파일판에서 실행한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const out = path.resolve(process.env.OUT || path.join(root, 'artifacts/qa-fame-20261219/million'));
const profiles = [['PT','explorer'], ['ES','digger'], ['KR','explorer'], ['PT','merchant'], ['OT','conq']];
const ids = (process.env.QA_IDS || '1,2,3,4,5').split(',').map(Number);

async function play({ id, nation, job, save }) {
  const { Game, State, R, U, UI, Disc: D, Achieve: A, Fame: F, Scenes } = G;
  const H = Scenes.city.B.harbor, now = () => performance.now();
  const check = (ok, why) => { if (!ok) throw Error(why); };
  const wait = () => new Promise(resolve => setTimeout(resolve, 0));
  const samples = {}, reports = [], milestones = [], seen = [], awards = [];
  function time(key, start) { (samples[key] ||= []).push(now() - start); }
  function stats(a) {
    const list = a.slice().sort((x,y) => x-y);
    const p = q => +list[Math.ceil(q*list.length)-1].toFixed(2);
    return { n:list.length, median:p(.5), p95:p(.95), max:p(1), over50:a.filter(x=>x>50).length };
  }
  U.rng = U.makeRng(20261219 + id * 1721);
  let s = Game.state = save ? State.deserialize(save) : State.newGame({
    name:'검사 '+id, nation, job, age:20+id, g:id%2?'m':'f', birth:{m:4,d:12},
    st:{str:60,int:65,mar:62,cha:61}, sk:{...G.JOBS.find(j=>j.id===job).skills},
    lg:G.LANGS.map((_,i)=>i===G.NATIONS[nation].lang?3:0), diff:'normal', byNation:true
  });
  check(s.loc.mode==='city' && s.player.nation===nation && s.player.job===job,'출발 일지 확인');
  s.flags.prologue = true;
  Object.assign(s.settings,{ res:.35, autosave:false, music:0, sound:0 });
  await Game.ensureGeo();
  G.Nav.init();
  // 실제 불러오기와 같은 순서로 동료·개척지 등 전역 자료를 복구하고 화면 전환만 생략한다.
  function restore() {
    const launch = Game.launch, t = now();
    try {
      Game.launch = () => {};
      Game.resume();
    } finally { Game.launch = launch; }
    time('restore',t);
  }
  if (save) restore();
  const port = G.CITY_DATA[s.loc.city];
  check(port.port && R.facilities(port).harbor, '발표할 항구 없음');
  const sample = () => ({ day:s.day, city:port.name, found:s.stats.found, fame:s.player.fame, ex:F.get('ex'), title:R.fameTitle(s.player.fame) });
  const start = sample();
  // 대사·발견 카드와 업적 그림만 넘긴다. 명성이나 업적 자료를 직접 넣지 않는다.
  UI.say = UI.talk = UI.alert = Scenes.discoveryCard = Scenes.discoveryReveal = Scenes.discoveryVoices = async () => {};
  UI.choose = async () => null;
  UI.ask = async (_, list) => list.find(x=>/그만|다음|지나|거절/.test(x.label))?.value ?? null;
  UI.confirm = async () => false;
  UI.prompt = async (_, text) => text;
  UI.toast = () => {};
  A.scene = async a => { awards.push(a.id); };
  G.Reel.prefetch = () => {};
  Game.refreshHud();
  const totalKey = 'fame_total_1000000';
  const initial = s.player.fame;
  const steps = G.BALANCE.fameTitles.filter(n => n > initial && n <= 1000000);
  let counted = 0;
  const found = D.foundByMe;
  D.foundByMe = function (key) { counted++; return found(key); };
  let scans = 0;
  const afterFind = A.afterFind;
  A.afterFind = async function (d) {
    const before = counted, t = now();
    const result = await afterFind.call(this,d);
    scans += counted-before;
    time('achievements',t);
    return result;
  };
  function verify() {
    const p = s.player;
    check(Number.isSafeInteger(p.fame) && p.fame >= 0 && p.fame === F.CATS.reduce((n,c)=>n+(p.fameBy?.[c.id]||0),0),'명성 합계 오류');
    check(s.fleet.crew>0 && p.gold>=0 && !Game.timeStopped(),'항해 중단');
    while (steps.length && p.fame >= steps[0]) {
      const threshold = steps.shift();
      check(A.done('fame_total_'+threshold), '누락한 업적 '+threshold);
      milestones.push({threshold,...sample()});
    }
  }
  function reload() {
    const prev = sample(), gold = s.player.gold, state = JSON.stringify(s.player.fameBy);
    const t = now(), copy = State.serialize(); time('save',t);
    const t2 = now(); s = Game.state = State.deserialize(copy); time('load',t2);
    restore();
    A.onFame();
    check(s.player.gold===gold && JSON.stringify(s.player.fameBy)===state && JSON.stringify(sample())===JSON.stringify(prev),'저장 복원 또는 중복 보상 오류');
  }
  async function report() {
    const keys = D.freeReports().map(d=>d.id);
    if (keys.length<2) return;
    const before = s.player.fame;
    const t = now();
    const res = await H.announceSelected(port,keys);
    time('announce',t);
    check(res.count===keys.length && s.player.fame-before>=res.fame && !D.freeReports().length,'일괄 발표 누락');
    const prev = s.player.fame;
    check(!(await H.announceSelected(port,keys)).count && prev===s.player.fame,'같은 기록 재발표');
    Game.refreshHud();
    reports.push({count:res.count, fame:res.fame, ...sample(), gain:prev-before});
    verify(); reload(); await wait();
  }
  // 먼 곳의 생물과 자연부터 찾되 다섯 판에서 조사 순서를 다르게 둔다.
  const rand = U.makeRng(7713*id);
  const candidates = D.forVoyage().filter(d => ['sea','land'].includes(d.how) && d.lon!=null && d.lat!=null &&
      !d.wreck && !d.alwaysMirage && !G.SeaMonsters.is(d.id) && !G.Monsters.pending(d) && !G.TombDuel.pending(d))
    .map(d=>({d, score:D.fameFor(d)*(.5+rand())})).sort((a,b)=>b.score-a.score);
  for (let pass=0; pass<5 && F.get('ex')<1000000; pass++) {
    for (const {d} of candidates) {
      if (F.get('ex')>=1000000) break;
      if (found(d.id) || !D.built(d) || !D.opened(d) || D.mirageNow(d) || !D.needMet(d) || !D.hasFieldClue(d)) continue;
      const t = now();
      Game.passDays(1);
      time('day',t);
      const pos = G.AnimalTracking.is(d) ? G.AnimalTracking.position(d) : d;
      const hit = d.how==='land' ? D.checkLand(pos.lon,pos.lat,{search:true}).hits[0] : D.checkSea(pos.lon,pos.lat,{search:true})[0];
      if (!hit || hit!==d) continue;
      const t2 = now();
      if (!await D.find(d,d.how)) continue;
      time('discovery',t2);
      seen.push(d.id);
      verify();
      if (seen.length%8===0) await wait();
      if (seen.length%40===0) await report();
    }
    await report();
  }
  await A.playPending();
  verify(); reload();
  check(steps.length===0 && A.done(totalKey) && F.get('ex')>=1000000,'100만 미달 '+JSON.stringify(sample()));
  check(awards.filter(k=>k===totalKey).length===1 && !s.achvPend?.includes(totalKey),'100만 업적 장면 중복 또는 누락');
  check(R.fameTitle(s.player.fame)==='전설의 대항해자','칭호 불일치');
  D.foundByMe = found;
  const data = State.serialize();
  return {data, report:{id,nation,job,version:Scenes.title.version,start,end:sample(),by:s.player.fameBy,
    milestones,reports,scans,discoveries:seen,awards,saveBytes:new Blob([data]).size,
    ms:Object.fromEntries(Object.entries(samples).map(([k,a])=>[k,stats(a)]))}};
}

(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try {
    for (const id of ids) {
      const [nation,job] = profiles[id-1], errors=[];
      const p=await browser.newPage({viewport:{width:800,height:450}});
      let timer;
      try {
        p.on('pageerror',e=>errors.push(e.stack));
        p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
        await p.route(/^https?:\/\//,r=>r.fulfill({body:'',contentType:'text/css'}));
        await p.addInitScript(seed=>{
          Math.random = () => (seed = seed*16807%2147483647)/2147483647;
          const raf = window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame = cb=>cb.name==='loop'?0:raf(cb);
        },20261219+id);
        await p.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
        await p.waitForFunction(()=>window.G?.Game?.sceneName==='title');
        const save=process.env.QA_FROM ? fs.readFileSync(path.resolve(process.env.QA_FROM,id+'-save.json'),'utf8') : null;
        const {data,report}=await Promise.race([p.evaluate(play,{id,nation,job,save}),
          new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('시간 초과')),150000);})]);
        await p.waitForTimeout(200);
        fs.writeFileSync(path.join(out,id+'-save.json'),data);
        fs.writeFileSync(path.join(out,id+'-result.json'),JSON.stringify({...report,errors},null,2));
        console.log(JSON.stringify({id,start:report.start,end:report.end,ms:report.ms,scans:report.scans,errors}));
        assert.deepEqual(errors,[]);
      } catch (error) {
        console.error(id,error,errors);
        process.exitCode=1;
      } finally { clearTimeout(timer);await p.close(); }
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
