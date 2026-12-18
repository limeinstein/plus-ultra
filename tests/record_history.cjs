/* 기록함의 네 갈래, 옛 기록, 같은 날의 순서와 복수 선택을 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    const p = await browser.newPage({viewport: {width: 1440, height: 900}});
    p.on('pageerror', e => errors.push(e.stack));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({body: '', contentType: 'text/css'}));
    await p.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await p.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, {waitUntil: 'domcontentloaded', timeout: 120000});
    await p.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Scenes.title.bootPending && !G.Loader?.shown?.(), null, {timeout: 120000});
    await p.evaluate(async () => {
      await G.Game.ensureGeo();
      G.Nav.init();
      const s = G.Game.state = G.State.newGame({name:'주앙',nation:'PT',job:'explorer',age:24,birth:{m:1,d:1},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      Object.assign(s.settings, {autosave:false, res:.35, music:0, sound:0});
      s.flags.prologue = true;
      G.UI.fade = async fn => fn();
      G.UI.say = async () => {};
      G.Scenes.city.findInside = async () => {};
      G.Game.go('city', {cityId:0, load:true});
    });
    await p.waitForFunction(() => !G.UI.busy() && !G.Scenes.city.isBusy() && document.querySelector('.record-badge'));
    const data = await p.evaluate(async () => {
      const s = G.Game.state, r = G.Records, check = (v, msg) => { if (!v) throw Error(msg); };
      s.treaty = {init:1,t1:'skip',t2:'skip'};
      function day(y, m, d) {
        s.date = G.U.addDays({y,m,d}, -1);
        const i = G.HISTORY.findIndex(h => h.y * 10000 + h.m * 100 + (h.d || 1) >= y * 10000 + m * 100 + d);
        s.history = i < 0 ? G.HISTORY.length : i;
        return G.Game.newDay();
      }
      const find = (re, type) => {
        const e = r.items().find(e => re.test(e.text));
        check(e && e.historyType === type, re + ' / ' + JSON.stringify(e));
        return e;
      };
      const news = day(1484,8,1).filter(m => m.history);
      const world = find(/몬카스트로/, 'world'), n = r.items().length;
      s.date = G.U.addDays(s.date,1);
      await G.Scenes.city.news(news);
      G.SeaNews.show(news);
      check(r.items().length === n, '육지와 바다의 중복 기록');
      const cape = G.DISC.capegood;
      s.hints[cape.id] = {src:'book',d:14850101};
      day(cape.rival[0],cape.rival[1]-1,1);
      find(/첫 발표의 공은/, 'rival');
      const reports = day(cape.rival[0],cape.rival[1],cape.rivalDay || 1);
      check(reports.some(m => m.rivalAnnouncement && !m.history), '라이벌 발표 알림 유지');
      const rival = find(/디아스가 .*의 발견을 발표했다/, 'rival');
      s.disc.westroute = {me:true, announced:true};
      check(G.VoyagePlans.first(G.DISC.westroute), '제독이 최초로 발표');
      const player = find(/^최초 발표/, 'player');
      s.incaSun = {end:'saved', told:{}};
      day(1533,11,1);
      const changed = find(/쿠스코에서는 올해도/, 'changed');
      check(changed.img === 'legend-events/incasun_saved', '잉카 존속 그림');
      s.incaSun = {end:'history', told:{}};
      day(1533,11,1);
      check(find(/에스파냐가 쿠스코에 입성/, 'world').img === 'legend-events/inca_coricancha', '잉카 멸망 그림');
      s.date = {y:1637,m:2,d:24};
      for (const end of ['history','avoided']) {
        s.horan = {end, warn:1, ganghwa:end === 'avoided' ? 'held' : 'lost', told:{}};
        r.addNews(G.Horan.daily());
      }
      find(/마흔엿새 만의 항복/, 'world');
      find(/화약은 맺었되/, 'changed');
      find(/강화도가 버틴다/, 'changed');
      const route = r.add('history', {date:15071222,text:'바르셀로나–리스본 항로를 익혔다 (장거리). 이제 두 항구 사이는 목적지만 고르면 자동항해로 갈 수 있다 (오는 길도).'});
      const warning = r.add('history', {date:15071001,text:'루도비코 데 바르테마가 「카바 신전」을 찾아 곧 떠난다고 한다. 그가 먼저 발표하면 첫 발표의 공은 그에게 돌아간다.'});
      const clue = r.add('evidence', {date:15071222,text:'항로를 익혔다고 적힌 지도', source:'도서관'});
      const sample = [world,rival,player,changed,warning,route,clue];
      s.noticeRecords.items = sample;
      for (const old of [route,warning]) delete old.historyType;
      G.Game.state = G.State.deserialize(G.State.serialize());
      G.Game.cityHud();
      check(r.items().every((e,i) => e.id === sample[i].id && e.key === sample[i].key && e.text === sample[i].text &&
        e.historyType === sample[i].historyType && e.read === sample[i].read && e.img === sample[i].img), '저장 복원');
      return sample.map(e => e.id);
    });
    const [world,rival,player,changed,warning,route,clue] = data;
    const tab = k => p.locator('[data-filter="' + k + '"]');
    const pick = k => p.locator('[data-pick="' + k + '"]');
    const row = id => p.locator('[data-record-id="' + id + '"]');
    const rows = () => p.locator('.record-row').evaluateAll(a => a.map(b => +b.dataset.recordId));
    const unread = () => p.evaluate(() => G.Records.unread());
    const shot = async name => {
      if (!process.env.RECORD_SHOTS) return;
      await p.mouse.move(5,5);
      await p.waitForFunction(() => !document.querySelector('.toast'));
      await p.locator('.record-picture').evaluateAll(photos => Promise.all(photos.map(i => i.decode())));
      await p.waitForFunction(() => !G.Img.busy());
      const missing = await p.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
      fs.mkdirSync(process.env.RECORD_SHOTS, {recursive:true});
      await p.locator('.win').screenshot({path:path.join(process.env.RECORD_SHOTS,name+'.png')});
    };
    assert.equal(await p.locator('.modal-back').count(), 0);
    await p.locator('.record-badge').click({timeout:5000});
    assert.equal(await p.locator('.record-tag').count(), 6);
    await tab('history').click();
    assert.deepEqual(await rows(), [changed,route,warning,player,rival,world]);
    const masks = await p.evaluate(() => {
      const types = ['world','rival','player','changed'];
      function press(type) { document.querySelector('[data-pick="' + type + '"]').click(); }
      const results = [];
      for (let mask = 1; mask < 16; mask++) {
        press('all');
        types.forEach((type, i) => { if (mask & (1 << i)) press(type); });
        results.push([...document.querySelectorAll('.record-row')].map(b => +b.dataset.recordId));
      }
      press('all');
      return results;
    });
    const byType = [[changed,8],[route,4],[warning,2],[player,4],[rival,2],[world,1]];
    masks.forEach((ids,i) => assert.deepEqual(ids, byType.filter(([,bit]) => (i+1) & bit).map(([id]) => id)));
    assert.equal(await unread(), 7);
    await row(changed).click();
    assert.equal(await p.locator('.record-meta .record-tag').innerText(), '변화된 역사');
    assert.equal(await p.locator('.record-text').textContent(), await p.evaluate(id => G.Records.items().find(e => e.id === id).text, changed));
    await shot('history');
    await pick('world').click();
    assert.deepEqual(await rows(), [world]);
    assert.equal(await p.locator('.record-text').count(), 0);
    await pick('rival').focus();
    await p.keyboard.press('Space');
    assert.deepEqual(await rows(), [warning,rival,world]);
    await row(warning).click();
    assert.equal(await unread(), 5);
    await p.locator('.record-order').click();
    assert.deepEqual(await rows(), [world,rival,warning]);
    assert.equal(await pick('rival').getAttribute('aria-pressed'), 'true');
    await shot('world-rival');
    await pick('rival').click();
    await pick('world').click();
    assert.deepEqual(await rows(), [world,rival,player,warning,route,changed]);
    await pick('player').click();
    await pick('changed').click();
    assert.deepEqual(await rows(), [player,route,changed]);
    await tab('evidence').click();
    assert.deepEqual(await rows(), [clue]);
    assert.equal(await pick('changed').isVisible(), false);
    await tab('history').click();
    assert.deepEqual(await rows(), [player,route,changed]);
    await p.getByRole('button',{name:'목록 모두 읽음'}).click();
    assert.equal(await unread(), 3);
    assert.equal(await p.locator('.record-number').textContent(), '3');
    await pick('all').click();
    await p.locator('.record-order').click();
    await row(route).click();
    for (const [width,height] of [[960,540],[640,360]]) {
      await p.setViewportSize({width,height});
      await p.evaluate(() => G.Game.setUiSize('max'));
      await p.waitForTimeout(450);
      const ok = await p.evaluate(() => [...document.querySelectorAll('.record-history button,.record-columns,.record-order,.win .foot')].every(b => {
        const r=b.getBoundingClientRect();
        return r.x>=0 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1 && r.height>0 && b.scrollWidth<=b.clientWidth+1;
      }));
      assert.ok(ok, width+' 화면에서 목록과 단추 배치');
      await shot('history-'+width);
    }
    await tab('all').click();
    await p.getByRole('button',{name:'모두 읽음',exact:true}).click();
    assert.equal(await unread(), 0);
    await tab('history').click();
    await pick('world').click();
    await p.evaluate(() => {
      G.Records.add('history', {text:'새로 도착한 항해 소식', historyType:'player'});
      G.Records.add('history', {text:'새로 도착한 연표 소식', historyType:'world'});
    });
    assert.equal(await p.locator('.record-row.unread').count(),1);
    assert.equal(await unread(),2);
    await p.getByRole('button',{name:'목록 모두 읽음'}).click();
    assert.equal(await unread(),1);
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !G.UI.busy());
    assert.deepEqual(errors, []);
    console.log('통과 — 연표와 분기, 라이벌 예고·발표, 최초 발표, 옛 항로, 저장 복원, 복수 선택과 정렬, 읽음, 작은 화면, 콘솔 오류 0건');
  } finally {
    await browser.close();
    if (errors.length) console.error(errors);
  }
})().catch(e => {console.error(e); process.exitCode=1;});
