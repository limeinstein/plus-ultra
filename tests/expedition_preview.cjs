/* 실제 비교 화면에서 크기, 발걸음, 야영 원화와 작은 화면 배치를 확인한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const out = process.env.EXPEDITION_TERRAIN_OUT || path.join(root, 'artifacts/expedition-crew-20261215');

(async () => {
  const browser = await chromium.launch({ channel:'chrome', args:[
    '--allow-file-access-from-files', '--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'
  ] });
  try {
    fs.mkdirSync(out, { recursive:true });
    const page = await browser.newPage({ viewport:{width:1390, height:940} }), errors = [];
    page.setDefaultTimeout(150000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.join(root, 'test_expedition_formation.html')).href);
    await page.waitForFunction(() => G.ExpeditionFormation.crewReady() && !G.Img.busy(), null, {polling:100});
    const checks = await page.evaluate(() => {
      let time = performance.now();
      const change = (id,v) => {
        const el = document.getElementById(id);
        el.value = v; el.dispatchEvent(new Event('change'));
      };
      const results = {};
      for (const action of ['walk','run','climb','descent','desert','jungle','tired','river','camp','turn']) {
        change('action', action);
        for (let i = 0; i < 3; i++) formationDemo.step(time += 52);
        results[action] = formationDemo.cards.map(c => {
          const it = c.items.find(item => item.leader);
          if (!it || !it.im || !Number.isFinite(it.scale)) throw Error('제독 원화 ' + action);
          if (action === 'camp' && !['walk','porter'].includes(c.id) && !c.items.some(v => v.parked && v.im))
            throw Error('야영 원화 ' + c.id);
          return {scale:it.scale, gait:it.gait, activity:it.activity, sink:it.sink};
        });
      }
      change('party',4); change('direction',5); change('action','climb'); formationDemo.step(time += 50);
      if (formationDemo.cards.some(c => c.items.length !== 4 || c.items.some(it => it.direction !== 5)))
        throw Error('네 명 모두 남서쪽을 향해야 한다');
      change('party',1); change('direction',2); change('action','climb'); formationDemo.step(time += 50);
      return results;
    });
    assert.equal(checks.walk.length,12);
    for (const [key, items] of Object.entries(checks)) {
      if (key === 'camp' || key === 'turn') continue;
      items.forEach((it,i) => {
        assert.equal(it.scale, checks.walk[i].scale);
        assert.equal(it.gait, key === 'run' ? 'run' : 'walk');
        if (key === 'river') assert(it.activity === 'ford' && it.sink > 0);
      });
    }
    async function shot(name) {
      await page.waitForFunction(() => !G.Img.busy(), null, {polling:100});
      const missing = await page.evaluate(() => G.Img.list('').filter(k =>
        !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing,[]);
      await page.screenshot({path:path.join(out,name + '.png'),fullPage:true});
    }
    await shot('comparison');
    await page.evaluate(() => {
      const set = (id,v) => {
        const el = document.getElementById(id);
        el.value = v; el.dispatchEvent(new Event('change'));
      };
      set('party',4); set('hero','f'); set('action','walk');
      let t = performance.now()+2500;
      for (const group of ['east','west','africa','all']) {
        for (const key of ['east','west','africa']) set(key,group==='all'||group===key ? 20 : 0);
        set('action','walk'); formationDemo.step(t+=100);
        const expected = group==='all' ? 'captain_f,east_m,west_m,africa_f' :
          ['captain_f',group+'_m',group+'_m',group+'_f'].join(',');
        for (const card of formationDemo.cards) {
          const list = card.items.slice().sort((a,b)=>a.index-b.index);
          if (list.map(i=>i.costume).join(',')!==expected) throw Error('합류 지역 '+card.id+' '+group);
        }
      }
    });
    await shot('party');
    await page.evaluate(() => {
      document.getElementById('action').value = 'camp';
      formationDemo.step(performance.now() + 3200);
      for (const card of formationDemo.cards) {
        if (card.items.find(i=>i.camp).roster.join(',')!=='captain_f,east_m,west_m,africa_f')
          throw Error('야영 대원 '+card.id);
      }
    });
    await shot('rests');
    await page.setViewportSize({width:390,height:850});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    // 게임에서 그린 대열을 그대로 모은다. 같은 행에서는 제독과 선원, 확대 비율을 유지한다.
    await page.evaluate(() => {
      const $ = id=>document.getElementById(id), rows=formationDemo.cards;
      const actions=[...$('action').options].filter(o=>o.value!=='turn');
      const board=document.createElement('canvas'), ctx=board.getContext('2d');
      const w=440,h=300,margin=200,top=226;
      board.width=margin+actions.length*w+36;board.height=top+rows.length*h+36;
      ctx.fillStyle='#142d2a';ctx.fillRect(0,0,board.width,board.height);
      ctx.textBaseline='middle';ctx.imageSmoothingQuality='high';
      ctx.fillStyle='#ffd695';ctx.font='bold 52px Batang';ctx.fillText('네 명의 탐험대',42,75);
      ctx.fillStyle='#d5e1d3';ctx.font='28px Malgun Gothic';
      ctx.fillText('제독 한 명과 남성 대원 두 명, 여성 대원 한 명  ·  동아시아계, 유럽계, 아프리카계 선원이 같은 수로 합류한 대열',485,76);
      ctx.textAlign='right';ctx.fillStyle='#b1c5ad';ctx.fillText('LOOP OF GOOD HOPE    /    HIGGSFIELD',board.width-52,76);
      ctx.strokeStyle='#9f9c715c';ctx.beginPath();ctx.moveTo(40,132);ctx.lineTo(board.width-40,132);ctx.stroke();
      rows.forEach((c,i)=>{
        const y=top+(i+.5)*h;
        ctx.textAlign='left';ctx.fillStyle='#e0ad68';ctx.font='24px Georgia';ctx.fillText(String(i+1).padStart(2,'0'),35,y-55);
        ctx.font='bold 30px Malgun Gothic';ctx.fillStyle='#fae8c4';ctx.fillText(c.cv.parentElement.querySelector('h2').textContent,35,y);
        ctx.font='23px Malgun Gothic';ctx.fillStyle='#a6bbb6';ctx.fillText(i%2?'여성 제독':'남성 제독',35,y+48);
      });
      let t=performance.now()+5000;
      actions.forEach((opt,j)=>{
        const x=margin+j*w;
        $('action').value=opt.value;$('action').dispatchEvent(new Event('change'));
        ctx.textAlign='center';ctx.font='bold 32px Malgun Gothic';ctx.fillStyle='#f1dbad';ctx.fillText(opt.text,x+w/2,179);
        for (const parity of [0,1]) {
          $('hero').value=parity?'f':'m';
          rows.forEach((c,i)=>{c.phase=((i*2+j*3)%11)/11;});
          formationDemo.step(t+=60);
          rows.forEach((c,i)=>{
            if(i%2!==parity)return;
            const cast=opt.value==='camp' ? c.items.find(it=>it.camp).roster :
              c.items.slice().sort((a,b)=>a.index-b.index).map(it=>it.costume);
            if(cast.join(',')!=='captain_'+$('hero').value+',east_m,west_m,africa_f')throw Error('동작표 '+i+' '+j);
            ctx.drawImage(c.cv,5,12,590,396,x+4,top+i*h+5,w-8,h-10);
          });
        }
      });
      board.style.cssText='width:'+board.width+'px;height:'+board.height+'px';
      document.body.style.cssText='padding:0;margin:0;max-width:none';
      document.body.replaceChildren(board);
    });
    await shot('actions');
    await page.goto(pathToFileURL(path.join(root,'art_sources/expedition-crew-20261215/index.html')).href);
    assert.equal(await page.evaluate(() => [...document.images].filter(i=>i.naturalWidth>0).length),16);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors,[]);
    console.log('통과 — 미리보기 120개, 대열 동작표 108칸, 세 지역 단일·혼합 편성, 너비 390, 원화 16장, 그림 누락과 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
