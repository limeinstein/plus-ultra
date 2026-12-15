/* 파일판의 일반·이야기 제독이 실제 그리는 칸, 발 위치, 좌우 반전, 재출발과 일기토 연결. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');

function inspect(id) {
  const I = G.Img, s = G.Town.runtime(), h = s.hero, motion = s.heroMotion;
  const cfg = G.HERO_MOTION[id], fx = G.FX.townHeroGestures;
  function check(ok, what) { if (!ok) throw Error(id + ' ' + what); }
  check(I.heroMotionLook() === id, '거리 연결');
  check(G.DUEL_ART.pick(G.Games.playerFighter(), {}) === (id === 'admiral' ? 'main_admiral' : id), '일기토 연결');
  for (const [key, im] of Object.entries(motion)) {
    check(im && im === I.get('characters/' + id + '/motion/' + key), '그림 연결 ' + key);
  }
  check(s.heroFrames.length === 8 && s.runFrames.length === 8, '보조 그림');
  s.folks = []; s.cam = s.camTo = 0;
  Object.assign(h, {x:620, to:null, fade:1, entering:false, gesture:null, keyRun:null, nextGestureAt:s.t + 1000});
  const proto = CanvasRenderingContext2D.prototype, original = proto.drawImage;
  let wanted, frame, count = 0, hits;
  proto.drawImage = function(im, ...a) {
    if (wanted && wanted.startsWith('single_') && a.length === 4) {
      const kind = wanted.slice(7), fr = kind === 'run' ? s.runFrames : s.heroFrames;
      if (im === fr[frame]) {
        const {w,h,xy} = cfg.align['stride_' + kind], [x,y,dw,dh] = a;
        check(Math.abs(x*w/dw + w/2 - xy[2*frame]) < .001 && Math.abs(y*h/dh + h - xy[2*frame+1]) < .001, wanted + ' 위치 ' + frame);
        hits++; count++;
      }
    }
    if (wanted && im === motion[wanted] && a.length === 8) {
      const {w, h:ht, xy} = cfg.align[wanted];
      const [sx, sy, sw, sh, x, y, dw, dh] = a;
      const cols = im.naturalWidth / w;
      check(sw === w && sh === ht && sx === frame % cols * w && sy === Math.floor(frame / cols) * ht, wanted + ' 칸 ' + frame + ' ' + [sx,sy,sw,sh]);
      check(Math.abs(x * w / dw + w / 2 - xy[2*frame]) < .001 && Math.abs(y * ht / dh + ht - xy[2*frame+1]) < .001, wanted + ' 위치 ' + frame);
      check(Math.sign(this.getTransform().a) === h.dir, '좌우 반전');
      hits++; count++;
    }
    return original.call(this, im, ...a);
  };
  function show(key, i) {
    wanted = key; frame = i; hits = 0;
    s.dirty = true; G.Town.update(0);
    check(hits === 1, key + ' ' + i + ' 그리기 ' + hits);
    wanted = null;
  }
  try {
    for (const kind of ['walk', 'run']) {
      const key = 'stride_' + kind;
      s.keys = {right:true, shift:kind === 'run'};
      for (let i=0; i<=8; i++) { h.gaitPhase = (i%8+.5)/8; show(key, i%8); }
      const primary = motion[key]; motion[key] = null;
      const start = cfg[kind + 'Start'];
      for (let i=start; i<49; i++) { h.gaitPhase = (i-start+.5)/(49-start); show(kind, i); }
      const spare = motion[kind]; motion[kind] = null;
      for (let i=0; i<8; i++) { h.gaitPhase = (i+.5)/8; show('single_' + kind, i); }
      motion[kind] = spare;
      motion[key] = primary;
    }
    s.keys = {}; h.entering = true; h.enterRise = 0;
    for (let i=0; i<49; i++) { h.enterT = (i+.5)/49; show('back', i); }
    h.entering = false; h.enterT = 0; h.fade = 1;
    for (const [row,kind] of ['look','greet','stretch'].entries()) {
      const act = h.gesture = {kind,row,t:0,seconds:fx.seconds[kind],target:null};
      for (let i=0; i<12; i++) { act.t = (fx.keyTimes[i]+.001)*act.seconds; show('idle', row*12+i); }
    }
    h.gesture = null; show('walk', 0);
    h.gesture = {kind:'greet',row:1,t:.5,seconds:fx.seconds.greet,target:null};
    s.keys = {left:true}; G.Town.update(1/60);
    check(!h.gesture && h.walking && h.dir === -1, '인사 중 이동');
    const start = h.gaitPhase; show('stride_walk', Math.floor(start*8));
    s.keys.shift = true; G.Town.update(1/60);
    check(h.running && h.gaitPhase > start && h.gaitPhase-start < .05, '걸음 이어 달리기');
    show('stride_run', Math.floor(h.gaitPhase*8));
    s.keys = {}; G.Town.update(1/60);
    check(!h.running && !h.walking && h.gaitPhase == null, '정지');
    s.keys = {right:true}; G.Town.update(1/60);
    check(Math.abs(h.gaitPhase - start) < .0001, '다시 걷기');
    s.keys = {}; G.Town.update(1/60);
    G.Town.walkTo(h.x + 900); G.Town.update(1/30);
    check(h.running, '먼 곳 자동 이동');
    for (let i=0; i<100 && h.to != null; i++) G.Town.update(1/30);
    check(!h.running && !h.walking && h.to == null && h.gaitPhase == null, '도착 후 정지');
    return count;
  } finally { proto.drawImage = original; }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--no-sandbox','--allow-file-access-from-files','--use-gl=swiftshader','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-accelerated-2d-canvas']});
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {if (m.type()==='error') errors.push(m.text());});
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({contentType:'text/css',body:''}));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName==='title', null, {timeout:120000});
    const roster = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const sk={}; G.SKILLS.forEach(x => sk[x.id]=1);
      const s = G.Game.state = G.State.newGame({name:'거리 검사',nation:'PT',job:'adventurer',age:25,birth:{m:4,d:12},
        st:{str:60,int:60,mar:60,cha:60},sk,lg:G.LANGS.map(()=>3),diff:'normal'});
      Object.assign(s.settings,{res:.35,music:0,sound:0,autosave:false});
      if (!await G.Game.prepareRenderer()) throw Error('WebGL2 준비 실패 ' + G.Game.rendererError);
      G.State.save=()=>{}; G.UI.fade=async fn=>{await fn();};
      G.Scenes.city.prologue=async()=>{s.flags.prologue=true;};
      if(G.Loader) G.Loader.hide();
      document.querySelector('#boot-loader')?.remove();
      const normal = ['m','f'].flatMap(sex=>G.Img.heroFaces(sex).map(k=>k.split('/').pop()));
      const story = ['story','jhook','gold','arslan','song'].map(key=>{
        const p = G[key.toUpperCase()];
        return {key,look:p.look,id:key==='arslan'?'arslan':p.look};
      });
      G.Game.go('city',{cityId:0,load:true});
      return {normal,story,ids:Object.keys(G.HERO_MOTION)};
    });
    assert.equal(roster.normal.length,41);
    const normal = roster.normal.map(look=>({look,id:look==='adrian'?'blackcoat_captain':look}));
    assert.deepEqual([...new Set([...normal,...roster.story].map(z=>z.id))].sort(), roster.ids.sort());
    await page.waitForFunction(()=>G.Town.runtime()&&!G.Town.runtime().hidden);
    assert.deepEqual(errors,[]);
    let drawn = 0;
    for (const item of [...roster.story,...normal]) {
      await page.evaluate(async ({key,look})=>{
        const s=G.Game.state, p=s.player, c=G.Town.city();
        G.Town.close();
        for (const k of ['story','jhook','gold','arslan','song']) s[k]=null;
        if (key) s[key]={};
        Object.assign(p,{look,g:G.Img.heroLookSex(look),portrait:{img:['portraits/player/'+look]}});
        await G.Town.open(c, G.Scenes.city.buildings(c));
      },item);
      await page.waitForFunction(()=>{const t=G.Town.runtime();return t && Object.values(t.heroMotion).every(Boolean) && !G.Img.busy();},null,{timeout:45000});
      drawn += await page.evaluate(inspect,item.id);
      console.log(item.key||'일반', item.id, '통과');
    }
    const more = await page.evaluate(()=>{
      const s = G.Game.state;
      s.player.look='noble_scholar'; s.gold={};
      const old=G.Img.heroMotionLook();
      s.gold=null; s.arslan={}; s.player.generation=2;
      return [old,G.Img.heroMotionLook()];
    });
    assert.deepEqual(more,['blackcoat_captain','noble_scholar']);
    await page.waitForFunction(()=>!G.Img.busy());
    const missing = await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
    assert.deepEqual(missing,[]);
    assert.deepEqual(errors,[]);
    console.log('일반 41명, 이야기 5명, 그리기 '+drawn+'회, 누락·페이지·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
