/* 제보 278. 한국어 발견 화자, 재방문 일지와 실제 대화창을 함께 검사한다.
   node tests/feedback278_smoke.cjs */
'use strict';
const assert = require('node:assert/strict'), path = require('node:path'), {pathToFileURL} = require('node:url');
let chromium;
try { ({chromium} = require('playwright')); }
catch (_) { ({chromium} = require('../tools/procedural_art/node_modules/playwright-core')); }

// 첫 검사에서 누락됐던 발견물, 동료, 옛 일지의 키, 몇 번째 방문인지, 필요한 동행자.
const links = [
  ["maldives", "nakoda", "table:나코다 이스마일 · 진조의:271 바다 집시 · 047 천 개의 고리섬", 2, "chen"],
  ["moctezuma", "aguilar", "table:헤로니모 데 아길라르 · 말린체:259 아스텍 · 140 목테수마의 깃털관 · 141 태양의 돌", 1, "marina"],
  ["sunstone", "aguilar", "table:헤로니모 데 아길라르 · 말린체:259 아스텍 · 140 목테수마의 깃털관 · 141 태양의 돌", 1, "marina"],
  ["aztec", "aguilar", "table:헤로니모 데 아길라르 · 말린체:259 아스텍 · 140 목테수마의 깃털관 · 141 태양의 돌", 1, "marina"],
  ["folk_bajau", "nakoda", "table:나코다 이스마일 · 진조의:271 바다 집시 · 047 천 개의 고리섬", 1, "chen"],
  ["t_nutmeg", "garcia", "table:가르시아 데 오르타:278 계피 · 277 육두구", 1],
  ["t_cinnamon", "garcia", "table:가르시아 데 오르타:278 계피 · 277 육두구", 1],
  ["tiantan", "zhuge_liang", "335:inline:유비·제갈량", 1, "liu_bei"],
  ["tiantan", "liu_bei", "335:inline:유비·제갈량", 1, "zhuge_liang"],
  ["taishan", "zhang_fei", "339:inline:유비·장비", 1, "liu_bei"],
  ["taishan", "liu_bei", "339:inline:유비·장비", 1, "zhang_fei"],
  ["malacca", "nakoda", "404:inline:나코다", 2],
  ["malacca", "nakoda", "404:chorus", 1],
  ["madeira", "monteiro", "409:inline:몬테이루", 1],
  ["ds_411", "monteiro", "411:inline:몬테이루", 1],
  ["spiceis", "nakoda", "414:chorus", 1],
  ["ds_416", "xavier", "416:inline:프란치스코 사비에르", 2],
  ["ds_416", "xavier", "416:chorus", 1],
  ["flordelamar", "nakoda", "422:inline:나코다", 1],
  ["ds_448", "aguilar", "448:inline:아길라르", 1],
  ["ds_462", "kepler", "462:inline:튀코 브라헤 · 케플러", 1],
  ["fireflyriver", "nakoda", "513:inline:나코다", 1],
  ["ds_559", "xavier", "559:inline:프란치스코 사비에르", 1],
  ["ds_582", "nakoda", "582:inline:나코다", 1],
  ["brazilwood", "monteiro", "596:inline:몬테이루", 1],
  ["ds_597", "monteiro", "597:inline:몬테이루", 1],
  ["ds_605", "nakoda", "605:chorus", 1],
  ["ds_613", "monteiro", "613:chorus", 1],
  ["ds_617", "bokuden", "R617:inline:쓰카하라 보쿠덴", 2],
  ["ds_617", "xavier", "R617:inline:프란치스코 사비에르", 2],
  ["ds_617", "xavier", "617:chorus", 1],
  ["ds_670", "nakoda", "670:inline:나코다", 1],
  ["ds_675", "aguilar", "675:inline:헤로니모 데 아길라르 · 말린체", 1, "marina"],
  ["ds_675", "marina", "675:inline:헤로니모 데 아길라르 · 말린체", 1, "aguilar"],
  ["ds_763", "garcia", "763:inline:가르시아 데 오르타", 1],
  ["ds_765", "xavier", "765:inline:프란치스코 사비에르", 1],
  ["durian", "nakoda", "823:inline:나코다", 1],
  ["ds_900", "garcia", "900:inline:가르시아 데 오르타", 1],
  ["ds_906", "garcia", "R906:inline:가르시아 데 오르타", 2],
  ["ds_906", "garcia", "906:chorus", 1],
  ["ds_906", "xavier", "906:chorus", 1],
  ["ds_907", "xavier", "R907:inline:프란치스코 사비에르", 2],
  ["ds_907", "xavier", "907:chorus", 1],
  ["ds_923", "nakoda", "R923:inline:나코다", 2],
  ["ds_923", "nakoda", "923:chorus", 1]
];

function start() {
  G.U.rng=G.U.makeRng(278);
  const s = G.Game.state = G.State.newGame({name:'시험 제독', nation:'PT', job:'explorer', age:30, birth:{m:1,d:1},
    st:{str:60,int:60,mar:60,cha:60}, sk:{}, lg:G.LANGS.map(()=>3), diff:'normal'});
  s.settings.res=0.35; s.settings.banter=true; s.date={y:1600,m:6,d:1}; s.mates=[];
  s.settings.music=s.settings.sound=0;
  for(const d of G.DISCOVERIES) s.disc[d.id]={me:true,found:16000601};
}

function check(links) {
  const s = G.Game.state, ds = G.DiscStories, dv = G.DiscVoice;
  const ok = (value, msg) => { if (!value) throw Error(msg); };
  function party(ids, roles = ['nav','surveyor','purser']) {
    s.mates = ids.map((id,i) => ({id, loyal:90, role:roles[i]}));
    delete s.discStory;
  }
  function visit(id) {
    const p = ds.plan(G.DISC[id]);
    ds.commit(p);
    return p;
  }
  for (const [id, actor, key, nth, other] of links) {
    party(other ? [actor, other] : [actor]);
    for (let n = 1; n < nth; n++) visit(id);
    const p = visit(id);
    ok(p.key === key && p.lines.some(l => l.id === actor && l.text && l.speaker.name === G.MATE[actor].name), id+' '+actor+' '+p.key);
    delete s.discStory.visits;
    ok(visit(id).key !== key, '옛 기록 되풀이 '+key);
  }
  for (const [id, mate] of [['tiantan','zhuge_liang'],['taishan','zhang_fei']]) {
    for (const who of ['liu_bei',mate]) {
      party([who]);
      ok(!String(visit(id).key).includes('inline:유비·'), '혼자서 문답 '+id);
    }
  }
  for (const [id, who] of [['ds_608','pinzon_v'],['ds_624','urdaneta']]) {
    party([who]);
    const keys = [visit(id).key,visit(id).key,visit(id).key];
    ok(keys[0].endsWith(':chorus') && keys[1].includes('inline:') && keys[2].startsWith('table:'), id+' '+keys);
    ok(visit(id).key !== keys[2], '재방문 중복 '+id);
  }
  for (const id of ['ds_908','ds_909']) {
    party([]); visit(id); s.mates = [{id:'jina',role:'nav'}];
    const late = visit(id).lines.find(l => l.id === 'jina');
    ok(late && !late.text.includes('지나 ('), '지나의 늦은 합류 '+id);
    party(['jina']);
    ok(visit(id).lines.some(l => l.id === 'jina') && !String(visit(id).key).startsWith('jina:'), '합창 소모 '+id);
  }
  let kin = 0, follow = 0;
  for (const [id, rows] of Object.entries(G.DISC_KIN)) {
    const d = G.DISC[id];
    if (!ds.has(d)) continue;
    for (const [actor, text] of rows) {
      party([actor]);
      if (!ds.crew().length || G.MatePower.blocked(G.MATE[actor])) continue;
      const p = visit(id);
      ok(p.lines.some(l => l.id === actor && l.text === text), '인연 누락 '+id+' '+actor);
      const next = visit(id);
      ok(!next.lines.some(l => l.id === actor && l.text === text), '인연 반복 '+id+' '+actor);
      if (p.key === 'kin:'+actor) {
        ok(next.lines.some(l => l.id === actor), '기존 문답 누락 '+id+' '+actor);
        follow++;
      }
      kin++;
    }
  }
  ok(kin >= 46, '인연 수 '+kin);
  const actors = new Set(), texts = new Set();
  for (const [id, table] of Object.entries(G.DISC_COMPANIONS)) {
    const d = G.DISC[id];
    for (const [actor,text] of Object.entries(table)) {
      ok(d && G.MATE[actor] && text && !texts.has(text), '누락 또는 중복 '+id+' '+actor);
      actors.add(actor); texts.add(text);
      party([actor]);
      if (ds.has(d)) {
        const preview = ds.plan(d);
        ok(preview.lines.filter(l => l.id === actor && l.text === text).length === 1, '새 이야기 '+id+' '+actor);
        ok(visit(id).lines.some(l => l.text === text) && !visit(id).lines.some(l => l.text === text), '첫 방문 '+id+' '+actor);
      } else {
        const r = dv.reveal(d,1);
        ok(r.length === 1 && r[0].m.id === actor && r[0].text === text, '새 관찰 '+id+' '+actor);
      }
    }
  }
  const cities = G.CITY_DATA.filter(c => G.subRegion(c) === '중국');
  const cn = G.DISCOVERIES.filter(d => d.id === 'china' || (d.how === 'city' && cities.some(c => d.city === c.id)));
  for (const d of cn) {
    party(['rocco','w_brigid'],['first','nav']);
    const t = G.DISC_COMPANIONS[d.id]?.w_brigid;
    ok(t && (ds.has(d) ? visit(d.id).lines.some(l => l.id === 'w_brigid' && l.text === t) :
      dv.reveal(d,1)[0].text === t), '브리기드 '+d.id);
  }
  ok(cn.length >= 22 && actors.size >= 54 && texts.size >= 345, '발견물 또는 화자 수');
  for (const role of ['none','crew','captain']) {
    party(['w_brigid'],[role]);
    ok(!dv.companion(G.DISC.china) && !visit('forbidden').lines.some(l => l.id === 'w_brigid'), '기함 밖 '+role);
  }
  party(['w_brigid','elf_galadriel','w_yeonhwa']);
  for (let n = 1; n <= 3; n++) {
    const r = dv.reveal(G.DISC.china,n);
    ok(r.length <= n && new Set(r.map(x => x.m.id)).size === r.length && r[0].m.id === 'elf_galadriel', '자리와 순서 '+n);
  }
  party(['w_brigid']);
  s.settings.banter = false;
  ok(!ds.plan(G.DISC.forbidden) && !dv.companion(G.DISC.china), '수다 끔');
  s.settings.banter = true;
  let roles = 0;
  for (const [actor, role] of Object.entries(G.DISC_CAST_ROLE)) {
    party([actor]);
    const found = Object.keys(G.DISC_STORIES).some(id => {
      const p = ds.plan(G.DISC[id]);
      return p.kind === 'arc' && p.lines.some(l => l.id === actor && l.who === role);
    });
    ok(found, '대본 배역 '+actor);
    roles++;
  }
  for (const [id,actor] of [['ds_759','cncrew_fan_yong'], ['ds_765','xy_yukino']]) {
    party([actor]);
    ok(visit(id).lines.some(l => l.id === actor && l.who === ds.role(s.mates[0])), '기존 배역 '+actor);
  }
  let deputies = 0;
  for (const [id, story] of Object.entries(G.DISC_STORIES)) {
    for (const scene of story.scenarios) for (const arc of scene.arcs) {
      if (arc.role !== '부관') continue;
      party(['rocco'],['first']);
      for (let i = 0; i <= scene.arcs.length + 4; i++) {
        const p = visit(id);
        if (p.key === arc.key && p.lines.some(l => l.id === 'rocco' && l.who === '부관')) { deputies++; break; }
      }
    }
  }
  ok(deputies >= 5, '부관 갈래 '+deputies);
  return {links:links.length, kin, follow, actors:actors.size, lines:texts.size, china:cn.length, roles, deputies};
}

async function show([id,crew]){
  const s=G.Game.state,d=G.DISC[id];
  s.mates=crew.map((id,i)=>({id,loyal:90,role:(crew[0]==='rocco'?['first','nav','surveyor']:['nav','surveyor','purser'])[i]}));
  s.loc={mode:d.how,city:d.city,lon:d.lon,lat:d.lat,from:0};
  delete s.discStory;
  G.FX.reveal.titleMs=1; G.FX.dialogPanel.advanceMs=5;
  const rows=[];
  let prev, page, done=false;
  const result=G.Scenes.discoveryReveal(d,10).finally(()=>{done=true;});
  for(let i=0;!done&&i<400;i++){
    await new Promise(r=>setTimeout(r,35));
    const el=document.querySelector('#ui .reveal:not(.titled)'); if(el) el.click();
    const node=document.querySelector('.dlg .dialog-speech');
    if(!node || !node.checkVisibility({visibilityProperty:true,opacityProperty:true})) continue;
    const box=node.closest('.dlg'), back=node.closest('.modal-back');
    if(node!==prev || box.dataset.page!==page) {
      const name=back.querySelector('.speaking .dialog-name-text')||box.querySelector('.name .dialog-name-text,.name');
      const rect=node.getBoundingClientRect();
      if(!rect.width||!rect.height||rect.top<0||rect.bottom>innerHeight+1||!node.textContent.trim()) throw Error('빈 쪽 또는 화면 밖 '+id+' '+node.textContent);
      rows.push({who:name?.textContent||'',text:node.textContent,page:box.dataset.page});
      prev=node; page=box.dataset.page;
    }
    back.click();
  }
  if(!done || !await result || !rows.length)throw Error('발견 화면 종료 실패 '+id);
  return {id,crew,rows};
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}}), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang','ko');
      const raf = window.requestAnimationFrame;
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf.call(window,cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{timeout:120000});
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title',null,{timeout:120000});
    await page.evaluate(start);
    console.log(await page.evaluate(check,links));
    await page.evaluate(start);
    const cases = [
      ['china',['rocco','w_brigid'],['브리기드']],
      ['forbidden',['rocco','w_brigid'],['브리기드']],
      ['ds_909',['rocco','w_brigid'],['브리기드']],
      ['tiantan',['liu_bei','zhuge_liang'],['제갈량','유비']],
      ['ds_763',['garcia'],['오르타']],
      ['ds_765',['xavier'],['사비에르']],
      ['dayanta',['rocco','xy_misu'],['최미수']],
      ['porcelain',['rocco','w_demdike'],['서던스']],
      ['forbidden',['rocco','mread'],['메리 리드']]
    ];
    for (const [id,crew,names] of cases) {
      const r = await page.evaluate(show,[id,crew]);
      for (const name of names) assert.ok(r.rows.some(l => l.who.includes(name)), id+' '+name+' '+JSON.stringify(r.rows));
    }
    await page.waitForFunction(() => !G.Img.busy(),null,{timeout:60000});
    const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k => G.Img.file(k)));
    assert.deepEqual(missing,[]);
    assert.deepEqual(errors,[]);
    console.log('발견 화면',cases.length,'건, 그림 누락과 콘솔 오류 없음');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
