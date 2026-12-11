/* 토마스 에디슨 (동명이인) — 뉴욕 술집 창고의 폭발 (2026-12-11) — js/data/edison.js · js/systems/edison.js
   · 웨스트오렌지 연구소를 못 찾았으면 뉴욕 술집 주인이 한 번 귀띔만
   · 찾았으면 뉴욕 술집에 들어설 때 쫓기는 젊은이 — 넘기면 coolDays 뒤 다시, 숨겨 주면 이름을 밝히고 청한다
   · 사양하면 coolDays 뒤 같은 술집에서 다시 청하고, 태우면 동료 (보정 지력 100 · 특기 아홉 가지 3)
   node tests/edison_smoke.js */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
let fail = 0;
function ok(v, msg) { console.log((v ? '  ✓ ' : '  ✗ ') + msg); if (!v) fail++; }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
      G.Game.state = G.State.newGame({ name: '시험', nation: 'EN', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: [0, 1, 2, 3], diff: 'normal' });
      const s = G.Game.state, out = {}, ED = G.Edison, ny = G.CITY_DATA[255], bos = G.CITY_DATA[256];
      s.date = { y: 1700, m: 6, d: 1 };
      const d = G.MATE.edison;
      out.mate = d && { name: d.name, int: d.st[1], sk: d.sk, wage: d.wage, eventOnly: d.eventOnly, tone: d.tone };
      out.voice = !!(G.VOICES.edison && G.Voice.unique(d));
      // 말과 물음을 가로챈다
      let said = [], answers = [];
      G.UI.say = async (t, o) => { said.push((o && o.name || '') + ': ' + t); };
      G.UI.ask = async (q, opts) => { said.push('? ' + q + ' [' + opts.map(o => o.label).join(' / ') + ']'); const a = answers.shift(); return a === undefined ? opts[0].value : a; };
      G.UI.toast = () => {};
      const CC = G.Scenes.city, cur0 = CC.current;
      CC.current = () => ({ kind: 'tavern' });
      const enter = c => CC.B.tavern.enter(c);
      // 1) 연구소를 못 찾았다 — 다른 도시에선 아무 일도 없고, 뉴욕에선 귀띔 한 번
      said = [];
      out.otherCity = await ED.onTavern(bos);
      await ED.onTavern(ny); out.hint1 = said.filter(t => /불꽃 없는 등불의 일터/.test(t)).length;
      said = []; await ED.onTavern(ny); out.hint2 = said.length;
      // 2) 연구소를 찾았다 — 넘긴다
      s.disc.westorange = { me: true, found: 17000501 };
      said = []; answers = ['give'];
      await enter(ny);
      out.give = { said: said.length, cool: s.edison.cool - s.day, met: s.edison.met, joined: s.mates.some(m => m.id === 'edison'), again: ED.ready() };
      out.giveText = said.slice(0, 4);
      // 3) 한 달 뒤 — 또 창고가 터진다. 숨겨 주고, 태우지는 않는다
      s.day += 31;
      said = []; answers = ['hide', 2, 0];
      await enter(ny);
      out.hide = { againLine: said.some(t => /또 태워 먹어/.test(t)), name: said.some(t => /^토마스 에디슨: 고맙소/.test(t)), phrases: [/실패하지 않았소/, /1%의 영감과 99%의 땀/, /천재인 걸 못 알아보는군/].map(re => said.some(t => re.test(t))), hid: !!s.edison.hid, joined: s.mates.some(m => m.id === 'edison') };
      // 4) 한 달 뒤 — 같은 술집에서 다시 청한다 → 태운다
      s.day += 31;
      said = []; answers = [1];
      await enter(ny);
      const row = s.mates.find(m => m.id === 'edison');
      out.join = { joined: !!row, short: said.some(t => /접시를 삼천 장/.test(t)) && !said.some(t => /쾅/.test(t)), done: !!s.edison.done, ready: ED.ready(), role: row && row.role };
      out.chat = G.Voice.chat(d, row); out.greet = G.Voice.greet(d, row); out.story = (G.Voice.nextStory(d, row) || {}).t;
      out.read = ['ops', 'speech', 'acct', 'craft', 'survey', 'ship', 'sci', 'art', 'music'].map(k => G.R.skillRead ? G.R.skillRead(k) : null);
      out.wageNote = G.wageNote('edison');
      // 5) 동료가 된 뒤 뉴욕 술집 — 아무 일도 없다
      said = []; out.after = await ED.onTavern(ny);
      CC.current = cur0;
      return out;
    });
    console.log(JSON.stringify(r, null, 1));
    ok(r.mate && r.mate.int === 100 && Object.keys(r.mate.sk).length === 9 && Object.values(r.mate.sk).every(v => v === 3) && r.mate.eventOnly, '동료 자료: 보정 지력 100 · 특기 아홉 가지 3 · 사건으로만 (품삯 ' + (r.mate && r.mate.wage) + ')');
    ok(r.voice, '고유 말투가 있다');
    ok(r.otherCity === false && r.hint1 === 1 && r.hint2 === 0, '연구소를 못 찾았으면 뉴욕 술집 주인의 귀띔 한 번만');
    ok(r.give.cool === 30 && r.give.met === 1 && !r.give.joined && !r.give.again, '넘기면 동료가 안 되고 30일 동안 다시 없다');
    ok(r.hide.againLine && r.hide.name && r.hide.phrases.every(Boolean) && r.hide.hid && !r.hide.joined, '두 번째에 또 터지고, 숨겨 주면 이름을 밝히고 입버릇을 말한다 · 사양하면 안 탄다');
    ok(r.join.joined && r.join.short && r.join.done && !r.join.ready, '다음에 같은 술집에서 짧게 다시 청하고, 태우면 동료 (' + r.join.role + ')');
    ok(r.read.every(v => v >= 3), '제독 일행의 특기 읽기 ' + JSON.stringify(r.read));
    ok(r.chat && r.greet && r.story, '말투: ' + r.greet + ' / ' + r.chat + ' / 이야기 「' + r.story + '」');
    ok(r.after === false, '동료가 된 뒤에는 일어나지 않는다');
    ok(!errors.length, '콘솔 오류 0 ' + errors.slice(0, 5).join(' | '));
    // 도감도 열린다
    const p2 = await browser.newPage(); const e2 = [];
    p2.on('pageerror', e => e2.push(e.message));
    p2.on('console', m => { if (m.type() === 'error') e2.push(m.text()); });
    await p2.goto(pathToFileURL(path.join(ROOT, 'catalog.html')).href, { waitUntil: 'load', timeout: 120000 });
    await p2.waitForTimeout(3000);
    const inCat = await p2.evaluate(() => !!(window.G && G.MATE && G.MATE.edison));
    ok(inCat && !e2.length, '도감(catalog.html) 로드 · 에디슨 자료 있음 · 오류 ' + e2.length + ' ' + e2.slice(0, 3).join(' | '));
  } finally { await browser.close(); }
  console.log(fail ? '실패 ' + fail : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
