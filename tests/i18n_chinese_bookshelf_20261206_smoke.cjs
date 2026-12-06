/* 도서관과 집 서고를 열고 간행 전후의 책 이름을 확인한다. */
'use strict';
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const lang = process.env.LOGH_BOOK_LANG || 'zh-Hans';
(async () => {
 const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  const page = await browser.newPage({viewport:{width:1280,height:720}}), errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({contentType:'text/css',body:''}));
  await page.addInitScript(lang=>{localStorage.setItem('pu.lang',lang);const frame=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:frame(f)},lang);
  await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(lang=>window.G?.Game?.sceneName==='title'&&G.I18N.lang===lang,lang,{timeout:120000});
  const meta = await page.evaluate(async () => {
   const { UI } = G;
   const s=G.Game.state=G.State.newGame({name:'Mara',nation:'PT',job:'explorer',age:24,birth:{m:3,d:2},st:{str:60,int:60,mar:60,cha:60},sk:Object.fromEntries(G.SKILLS.map(sk=>[sk.id,3])),lg:G.LANGS.map(()=>3),diff:'normal'});
   s.date={y:1520,m:5,d:15};
   G.State.save=()=>{};G.Game.refreshHud=()=>{};
   G.Scenes.title.exit(); await G.Loader.hide();
   G.Game.sceneName='city';
   s.loc={mode:'city',city:0,lon:G.CITY_DATA[0].lon,lat:G.CITY_DATA[0].lat};
   UI.talk=async ()=>{};UI.say=async ()=>{};
   const L=G.Scenes.city.B.library, C=G.CITY_DATA[0], b=G.BOOK.b_cadamosto;
   const ds=b.discs.filter(id=>G.DISC[id]&&G.Disc.clueOk(G.DISC[id],'book'));
   window.bookCtx={L,C,b,id:b.id,ds};
   const tx=G.I18N.tx;const field={};
   for(const key of ['name','title','author','text','originalLang']){
     const vals=G.BOOKS.map(b=>({id:b.id,value:b[key],out:tx(b[key])})).filter(x=>x.value);
     field[key]={count:vals.length, missing:vals.filter(x=>/[가-힣]/.test(x.out))};
   }
   const y=s.date.y;
   const early=G.bookEarlyList().map(book=>{
    s.date.y=book.y-1;
    const draftTitle=book.title, draftAuthor=tx(book.author), translated=tx(draftTitle);
    s.date.y=book.y;
    return { id:book.id, draftTitle, draftAuthor, translated, issued:tx(book.title) };
   });
   s.date.y=y;
   window.__shelf=L.shelf(C);
   return {field,early};
  });
  const rows={};
  const last=()=>page.locator('.modal-back').last();
  async function capture(label, el=last()){
    await el.waitFor({timeout:15000});
    rows[label]=await el.evaluate(el=>{
      const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), words=[];
      for(let n;(n=w.nextNode());)if(/[가-힣]/.test(n.nodeValue))words.push(n.nodeValue.trim());
      for(const t of el.querySelectorAll('[title],[aria-label]'))for(const attr of ['title','aria-label'])if(/[가-힣]/.test(t.getAttribute(attr)))words.push(t.getAttribute(attr));
      return [...new Set(words)];
    });
    assert.deepEqual(rows[label], [], lang+' '+label);
  }
  const label=t=>page.evaluate(t=>G.I18N.tx(t),t);
  const foot=async t=>last().locator('.foot').getByRole('button',{name:await label(t),exact:true}).click({timeout:15000});
  const opt=async t=>last().locator('.choice').filter({hasText:await label(t)}).first().click({timeout:15000});
  await capture('library');
  for(const kind of ['open','lock']){
   const entry=page.locator('.shelfwin .bk.real.'+kind).first();
   await entry.hover({timeout:15000});
   await capture('hover'+kind,page.locator('.shelfwin .bplate'));
   await entry.click({timeout:15000});
   await page.locator(kind==='open'?'.obook':'.bshut').waitFor({timeout:15000});
   await capture('book'+kind);
   await foot(kind==='open'?'책을 덮는다':'책장에 도로 꽂는다');
  }
  await page.locator('.shelfwin .title .x').click();
  const studyDay=await page.evaluate(() => {
   const { b,C,ds } = bookCtx,s=G.Game.state;
   G.BOOKS.filter(q=>q.id===b.id||q.id==='b_pacheco'||q.id==='b_covilha').forEach(q=>{s.flags['read_'+q.id]=1});
   s.hints[ds[0]]={src:'book:'+b.id,d:15200515};
   if(ds[1])s.disc[ds[1]]={found:15200515,me:true,evidence:true};
   window.__study=G.LogBooks.open(C,'리스본 자택');
   return s.day;
  });
  await capture('study');
  await foot('책을 꽂는다');
  await capture('chooseBooks');
  const candidates=await page.evaluate(()=>G.LogBooks.copyCandidates().length);
  await opt('모두 꽂는다 ('+candidates+'권)');
  const first=page.locator('.studywin .bk.real.copy').first();
  await first.hover({timeout:15000});
  await capture('hoverCopy',page.locator('.studywin .bplate'));
  await first.click({timeout:15000});
  await capture('copyActions');
  await opt('펼쳐 본다');
  await page.locator('.obook').waitFor({timeout:15000});
  await capture('homeRead');
  await foot('책을 덮는다');
  assert.equal(await page.evaluate(()=> G.Game.state.day),studyDay);
  await first.click({timeout:15000});
  await opt('서고에서 뺀다');
  await page.locator('.studywin .bk.real.copy').nth(1).waitFor({timeout:15000});
  assert.equal(await page.evaluate(()=>G.LogBooks.copies().length),candidates-1);
  await foot('닫는다');
  await page.evaluate(()=>window.__study);
  assert.deepEqual(errors,[]);
  assert.equal(meta.field.title.count, 271);
  for (const [key, field] of Object.entries(meta.field)) assert.deepEqual(field.missing, [], key);
  assert.equal(meta.early.length, 39);
  for (const book of meta.early) {
   assert.match(book.draftTitle, /^이름 모를 /);
   assert.match(book.draftAuthor, /^佚名/);
   assert.match(book.translated, /^佚名/);
   assert.doesNotMatch(book.issued, /[가-힣]|^佚名/);
   assert.notEqual(book.issued, book.translated, book.id);
  }
  const saved = await page.evaluate(() => G.State.deserialize(G.State.serialize()).studyCopies.length);
  assert.equal(saved, candidates - 1);
  console.log(lang + ' · 도서관과 자택 서고 · 책 271권 · 초고 필사본 39권 · 콘솔 오류 0');
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});