/* 아메리카 발견물 더하기 (2026-12-11) — js/data/amerdisc_20261211.js
   · MIT(보스턴 시내)·웨스트오렌지 연구소(뭍): 1650년부터 언제나 신기루로 본 발견, 신기루 관찰 기록을 증거품으로, 보면 부하의 바람
   · 모뉴먼트 록스(캔자스): 자연 — 처음부터 그 자리, 찾으면 분필 속 상어 이빨
   node tests/amerdisc_20261211_smoke.js */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
let fail = 0;
function ok(v, msg) { console.log((v ? '  ✓ ' : '  ✗ ') + msg); if (!v) fail++; }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files'] });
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
      G.Game.state = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: [0, 1, 2, 3], diff: 'normal' });
      const s = G.Game.state, D = G.Disc, out = {};
      const mit = G.DISC.mit, wo = G.DISC.westorange, mr = G.DISC.monumentrocks;
      out.have = [mit, wo, mr].map(d => d && d.name);
      out.stanford = !!G.DISC.stanford;
      out.meta = ['mit', 'westorange', 'monumentrocks'].map(id => [(G.DISC_FACTS[id] || []).length, (G.DISC_FAM[id] || []).length, (G.DISC_NAMES[id] || {}).clue]);
      out.mitCity = mit.how === 'city' && mit.city === 256 && G.CITY_DATA[256].name;
      out.woHow = wo.how;
      out.land = G.Geo && G.Geo.isLand ? [G.Geo.isLand(wo.lon, wo.lat), G.Geo.isLand(mr.lon, mr.lat)] : null;
      // 신기루: 1649년엔 없음, 1650년부터 언제나 신기루
      const mir = [mit, wo];
      s.disc.westroute = { rival: '크리스토발 콜론', found: 14921001 }; G.Frontier.invalidate();   // 신대륙이 알려진 뒤 (2026-12-14: 열리지 않은 땅은 단서가 없다)
      s.date = { y: 1649, m: 12, d: 1 }; out.before = mir.some(d => G.Disc.available(d) || D.built(d) || G.Mirage.active(d));
      s.date = { y: 1650, m: 1, d: 1 }; out.at = mir.map(d => [G.Disc.available(d), D.built(d), D.isMirageFind(d)]);
      s.date = { y: 1900, m: 1, d: 1 }; out.later = mir.every(d => D.isMirageFind(d));
      out.evidence = mir.map(d => d.evidence);
      // 모뉴먼트 록스: 신기루가 아니고, 유물이 있다
      s.date = { y: 1540, m: 6, d: 1 };
      out.mrNature = mr.cat === 'nature' && !mr.built && !D.isMirageFind(mr) && D.built(mr);
      out.mrRelics = (G.RELICS.monumentrocks || []).map(x => x.name);
      s.disc.barringer = { me: true, found: 15390101 };
      if (D.checkLand(mr.lon, mr.lat, { search: true }).hits.includes(mr) || !D.finishStudy(mr, mr.chainSource)) throw Error('모뉴먼트 록스 후속 조사');
      out.mrFind = D.checkLand(mr.lon, mr.lat, { search: true }).hits.some(h => h.id === 'monumentrocks');
      s.hints.westorange = { src: 'lib', d: 0 };
      s.date = { y: 1700, m: 6, d: 1 };
      out.woFind = D.checkLand(wo.lon, wo.lat, { search: true }).hits.some(h => h.id === 'westorange');
      // 부하의 바람
      s.mates = [{ id: 'rocco', role: 'first', loyal: 80 }];
      const U = G.U, pf = U.pickFresh; U.pickFresh = (k, arr) => /wish/.test(k) ? arr[0] : pf(k, arr);
      const w1 = G.DiscVoice.wish(mit), w2 = G.DiscVoice.wish(wo);
      U.pickFresh = pf;
      out.wish = [w1 && w1.text, w2 && w2.text];
      out.noWish = G.DiscVoice.wish(mr);
      // 장면 그림이 없어도 관찰·바람을 말한다
      const said = []; const say = G.UI.say; G.UI.say = async (t, o) => { said.push((o && o.name || '') + ': ' + t); };
      G.MATES.filter(d => d.sk && d.sk.sci && !d.eventOnly).slice(0, 1).forEach(d => s.mates.push({ id: d.id, role: 'none', loyal: 80 }));
      out.voices = await G.Scenes.discoveryVoices(wo);
      G.UI.say = say; out.said = said;
      return out;
    });
    ok(r.have.every(Boolean) && r.stanford, '셋이 들어 있다 ' + r.have.join(' · ') + ' (스탠퍼드는 원래 있음)');
    ok(r.meta.every(m => m[0] === 2 && m[1] === 4 && m[2] && m[2].length <= 12), '관찰 2 · 가족 한마디 4 · 단서 이름 12자 안 ' + JSON.stringify(r.meta));
    ok(r.mitCity && r.woHow === 'land', 'MIT는 ' + r.mitCity + ' 시내, 연구소는 뭍');
    ok(!r.land || r.land.every(Boolean), '연구소·모뉴먼트 록스 자리가 뭍 ' + JSON.stringify(r.land));
    ok(!r.before && r.at.every(a => a.every(Boolean)) && r.later, '1650년부터 · 언제나 신기루로 본 발견 ' + JSON.stringify(r.at));
    ok(r.evidence.every(e => /신기루 관찰 기록/.test(e)), '증거품: ' + r.evidence.join(' · '));
    ok(r.mrNature && r.mrRelics.length === 1, '모뉴먼트 록스는 자연(1540년에도 있음), 유물 ' + r.mrRelics.join(','));
    ok(r.mrFind && r.woFind, '그 자리에서 찾는다 (모뉴먼트 록스 1540 · 연구소 1700)');
    ok(/배울 수 있는 학교라니/.test(r.wish[0]) && /등불/.test(r.wish[1]) && !r.wish.some(t => /\{나\}/.test(t)) && r.noWish === null, '바람: 「' + r.wish.join('」 「') + '」');
    ok(r.voices >= 2, '연구소를 보고 관찰·바람을 말한다 (' + r.voices + '마디)\n      ' + r.said.join('\n      '));
    ok(!errors.length, '콘솔 오류 0 ' + errors.slice(0, 2).join(' | '));
    console.log(fail ? '\n실패 ' + fail : '\n통과');
    process.exitCode = fail ? 1 : 0;
  } catch (e) { console.error('✗', e.message); process.exitCode = 1; } finally { await browser.close(); }
})();
