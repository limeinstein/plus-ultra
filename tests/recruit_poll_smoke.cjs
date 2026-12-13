/* 베타 게임의 영입 신호와 센터 표시. POLL_API에 빈 로컬 통계 서버를 주면 DB까지 함께 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const backend = process.env.POLL_API;
if (backend) assert.equal(new URL(backend).hostname, '127.0.0.1');
const server = http.createServer((req, res) => {
  let file = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || 'index.html';
  if (file.startsWith('center/')) file = 'web/beta-center/' + (file.slice(7) || 'index.html');
  const target = path.resolve(root, file);
  if (!target.startsWith(root + path.sep) || !fs.existsSync(target)) { res.writeHead(404).end(); return; }
  const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml' };
  res.setHeader('Content-Type', (types[path.extname(file)] || 'application/octet-stream'));
  fs.createReadStream(target).pipe(res);
});
async function until(fn) {
  for (let i = 0; i < 150; i++) { if (await fn()) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.fail('집계 시간 초과');
}

(async function () {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      args: ['--no-sandbox','--allow-file-access-from-files','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
    const errors = [], posts = [], participants = new Set(), votes = new Map();
    let loseAck = false, missingAck = false, outage = false;
    const origin = 'https://limeinstein.github.io';
    async function context() {
      const ctx = await browser.newContext({ viewport:{ width:960, height:540 } });
      await ctx.addInitScript(() => {
        if (!['http:', 'file:'].includes(location.protocol) || window !== window.top) return;
        localStorage.setItem('pu.lang','ko');
        if (!location.search.includes('stable')) {
          window.PU_WEB_CHANNEL = 'beta';
          window.PU_TELEMETRY_ENDPOINT = 'https://plus-ultra-telemetry.luminary121284.chatgpt.site/api/event';
        }
        const frame = requestAnimationFrame.bind(window);
        window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : frame(cb);
      });
      ctx.on('page', page => {
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      });
      await ctx.route(/^https:\/\//, async route => {
        const req = route.request(), url = new URL(req.url());
        if (url.pathname !== '/api/recruits') {
          if (url.hostname.includes('fonts.')) return route.fulfill({ contentType:'text/css', body:'' });
          return route.fulfill({ json: {posts:[], items:[], generatedAt:new Date().toISOString()} });
        }
        let json, status = 200;
        if (req.method() === 'POST') {
          const b = req.postDataJSON(); posts.push(b);
          participants.add(b.participant);
          if (b.vote) votes.set(b.participant + ':' + b.vote.id, b.vote);
          status = 202; json = { accepted:true };
        } else {
          const names = {cncrew_shen_heng:'심형', rapunzel:'라푼젤', 'tavern/wander_nav':'항해사'};
          json = {participants: participants.size, ranking: Array.from(votes.values(), v => ({name:names[v.id], kind:v.kind, count:1, generated:v.id.includes('/')}))};
        }
        if (backend) {
          const result = await fetch(backend, { method:req.method(), headers:{ Origin:origin, 'Content-Type':'text/plain' }, body:req.postData() || undefined });
          status = result.status; json = await result.json();
        }
        if (loseAck && req.method() === 'POST' && req.postDataJSON().vote?.id === 'rapunzel') {
          missingAck = true; status = 200;
        }
        if (outage && req.method() === 'GET') json = {};
        return route.fulfill({status, json, headers:{'Access-Control-Allow-Origin':'*'}});
      });
      return ctx;
    }
    async function openGame(ctx, url) {
      const p = await ctx.newPage();
      await p.goto(url || base, {waitUntil:'domcontentloaded',timeout:120000});
      await p.waitForFunction(() => G.Game.sceneName === 'title', null, {polling:100});
      return p;
    }
    async function sail(p) {
      await p.evaluate(async () => {
        await G.Game.ensureGeo();
        const s = G.State.newGame({name:'비공개 시험 이름',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},st:{str:65,int:65,mar:65,cha:65},sk:{},lg:G.LANGS.map(() => 3),diff:'normal'});
        s.settings.res=0.35; s.flags.prologue=true; s.settings.autosave=false;
        G.Game.go('city',{cityId:0,load:true});
      });
    }
    const ctx = await context(), game = await openGame(ctx);
    assert.equal(posts.length, 0, '제목에서 참여자로 집계하지 않는다');
    await sail(game);
    await until(() => posts.length > 0);
    assert.ok(posts.every(p => !p.vote));
    loseAck = true;
    const join = await game.evaluate(async () => {
      const s = G.Game.state, m = G.MATE.cncrew_shen_heng, tavern = G.Scenes.city.B.tavern;
      const names = G.recruitPollNames();
      const excluded = ['rocco','kim','giacomo','sy_woldam','ar_firuze','gs_pieter','jh_smith'].every(id => !names[id]);
      G.UI.say = async () => {}; G.UI.confirm = async () => false;
      G.Cabins.wageWarning = () => null; G.Achieve.afterHire = async () => {};
      G.Frontier.mateReady = () => true; s.player.fame = 90000;
      const cancelled = await tavern.hireMate(G.CITY_DATA[0],m,{});
      G.UI.confirm = async () => true;
      const accepted = await tavern.hireMate(G.CITY_DATA[0],m,{});
      const event = G.Legend.join('rapunzel',G.CITY_DATA[0]);
      G.RecruitPoll.hired(s, {id:'rocco'}, 'tavern');
      G.RecruitPoll.hired(s, {id:'gs_pieter'}, 'event');
      s.tut = {}; G.RecruitPoll.hired(s,{id:G.TUTORIAL.mates[0]},'tavern'); delete s.tut;
      G.RecruitPoll.hired(s,{id:m.id},'tavern');
      const wd = {id:'wd_1480_1',name:'비공개 철새 이름',wd:true,type:'nav'};
      G.MATE[wd.id] = wd; G.RecruitPoll.hired(s,{id:wd.id},'tavern');
      return [cancelled,accepted,!!event,excluded];
    });
    assert.deepEqual(join,[false,true,true,true]);
    await until(() => missingAck && votes.size === 3);
    await game.close();
    loseAck = false;
    const again = await openGame(ctx);
    await until(() => posts.filter(p => p.vote?.id === 'rapunzel').length >= 2);
    assert.equal(participants.size,1);
    assert.ok(!JSON.stringify(posts).includes('비공개'));
    assert.deepEqual(new Set([...votes.values()].map(v => v.id)), new Set(['cncrew_shen_heng','rapunzel','tavern/wander_nav']));
    const fresh = await context(), second = await openGame(fresh);
    await sail(second);
    await until(() => participants.size === 2);
    const center = await ctx.newPage();
    await center.goto(base + '/center/',{waitUntil:'domcontentloaded'});
    await center.waitForFunction(() => document.querySelector('#recruit-status').textContent.includes('2명'));
    assert.match(await center.locator('#tavern-recruits').innerText(), /심형[\s\S]*1명 · 50%/);
    assert.match(await center.locator('#event-recruits').innerText(), /라푼젤[\s\S]*1명 · 50%/);
    await center.locator('#wanderer-recruits summary').click();
    assert.match(await center.locator('#wanderer-recruits ul').innerText(), /일반 주점 · 항해사 · 1명 · 50%/);
    await center.setViewportSize({width:390,height:844});
    assert.ok(await center.locator('#recruits').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    outage = true; await center.reload({waitUntil:'domcontentloaded'});
    await center.waitForFunction(() => document.querySelector('#recruit-status').textContent.includes('갱신하지 못했습니다'));
    const stable = await openGame(ctx,base + '/?stable');
    assert.equal(await stable.evaluate(() => !!G.RecruitPoll),false);
    const local = await openGame(ctx,pathToFileURL(path.join(root,'index.html')).href);
    assert.equal(await local.evaluate(() => !!G.RecruitPoll),false);
    await again.close();
    assert.deepEqual(errors,[]);
    console.log('주점·이벤트·초기 제외·미고용 분모·응답 유실 후 재접속·센터(390px)·정식/파일판 확인, 콘솔 오류 0');
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(e => { console.error(e); process.exitCode=1; });
