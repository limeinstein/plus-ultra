/* 발견 순간의 말이 발견 갈래에 맞는지 — node tests/reveal_talk_smoke.js   (BROWSER_EXE=크롬 경로)
   · 교역품의 외침: 상아·비취·융단(보고 만지는 것)·유향·사향(향)에는 「맛」 이야기가 없고, 「혀가 얼얼」은 향신료에만
   · 요리에 밝은 사람의 말(「맛을 보았습니다」)은 맛을 볼 수 있는 교역품에만, 그림·세공의 말은 갈래마다 (유적의 「지붕선」·「지었는지」가 다른 데 나오지 않게)
   · 요리의 값어치 보탬도 맛을 볼 수 있는 교역품에만. 콘솔 오류 0 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const opt = { args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] };
  if (process.env.BROWSER_EXE) opt.executablePath = process.env.BROWSER_EXE;
  const browser = await chromium.launch(opt);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const RT = G.RevealTalk, SC = G.Scenes, D = G.DISC || {}, out = { bad: [], kinds: {} };
      const all = (G.DISCOVERIES || []);
      const trades = all.filter(d => d.cat === 'trade');
      trades.forEach(d => {
        const k = RT.tradeKind(d); out.kinds[d.id] = k;
        const lines = new Set(); for (let i = 0; i < 80; i++) lines.add(RT.shout(d, { d: d.name }));
        lines.forEach(t => {
          if (/맛/.test(t) && !RT.edible(d)) out.bad.push(d.name + ' 외침: ' + t);
          if (/혀가 얼얼/.test(t) && k !== 'spice') out.bad.push(d.name + ' 외침: ' + t);
          if (/냄새 맡아/.test(t) && k !== 'spice') out.bad.push(d.name + ' 외침: ' + t);
          if (k === 'grave' && /금값|배값|빛깔|보십시오!/.test(t)) out.bad.push(d.name + ' 외침: ' + t);
        });
        [1, 2, 3].forEach(lv => ['art', 'craft'].forEach(kind => {
          const t = SC._lineFor(kind, lv, d);
          if (/지붕|기둥|지었는지|이음새/.test(t) || (/맛/.test(t) && !RT.edible(d)) || (k === 'grave' && /상품|값|빛깔/.test(t))) out.bad.push(d.name + ' ' + kind + lv + ': ' + t.slice(0, 50));
        }));
      });
      // 다른 갈래의 그림·세공 말에 유적의 말이 섞이지 않는다
      ['treasure', 'people', 'geo'].forEach(cat => {
        const d = all.find(x => x.cat === cat); if (!d) return;
        [1, 2, 3].forEach(lv => ['art', 'craft'].forEach(kind => {
          const t = SC._lineFor(kind, lv, d);
          if (/지붕|기둥 사이|지었는지/.test(t)) out.bad.push(d.name + '(' + cat + ') ' + kind + lv + ': ' + t.slice(0, 50));
        }));
      });
      const sl = all.find(d => d.id === 't_slaves');
      if (sl) { const rp = new Set(); for (let i = 0; i < 40; i++) rp.add(RT.reply(sl, { d: sl.name })); rp.forEach(t => { if (/한 잔|수고|잘했다|찾았구나/.test(t)) out.bad.push('노예 무역 대답: ' + t); }); }
      const ivory = all.find(d => d.id === 't_ivory'), pepper = all.find(d => d.id === 't_pepper');
      out.ivoryEdible = RT.edible(ivory); out.pepperEdible = RT.edible(pepper);
      out.ivoryArt = SC._lineFor('art', 2, ivory); out.ivoryCraft = SC._lineFor('craft', 1, ivory);
      out.pepperCook = SC._lineFor('cook', 1, pepper);
      // 요리의 값어치 보탬
      const s = G.Game.state; s.player.sk.cook = 3;
      out.ivoryCare = G.Disc.valueParts(ivory).care; out.pepperCare = G.Disc.valueParts(pepper).care;
      // 아틀라스는 새끼·성체가 있는 일반 동물이 아니라 거인과 산맥의 전승이다.
      const titan = D.titan, wrongTitan = /새끼|성체|털|비늘|먹이|냄새|달아|짐승|발자국/;
      const chance = G.U.chance, pickFresh = G.U.pickFresh;
      out.titanLines = [];
      try {
        G.U.chance = () => true;
        // 무작위 보충 대사를 항상 뽑아도 동물 이외의 발견에 섞이지 않아야 한다.
        G.U.pickFresh = (key, list) => list[0];
        out.checked = 0;
        for (const d of all) {
          if (d.cat === 'creature' && !G.Disc.isPlant(d) && !d.insect && !d.natural && !d.fossil &&
              !d.wreck && !d.real?.legend && !G.INTERESTS.myth.has(d) &&
              G.BANTER.kindOf[d.id] !== 'fossil' && d.id !== 'kraken') continue;
          out.checked++;
          if (RT.animal(d) !== null) out.bad.push(d.id + ' 동물 보충 대사');
          for (const lv of [1, 2, 3]) for (const kind of ['art', 'sci']) {
            const text = SC._lineFor(kind, lv, d).split('\f')[0];
            if (/성체|새끼 뒤|새끼를 지키/.test(text)) out.bad.push(d.id + ' ' + kind + lv + ' ' + text);
          }
        }
        if (!RT.animal(D.tiger) || !RT.animal(D.lion)) out.bad.push('호랑이·사자에게 보충 대사 누락');
        for (let i = 0; i < 3; i++) {
          G.U.pickFresh = (key, list) => list[i % list.length];
          const ctx = { d: titan.name, legend: true, tired: true, close: true, rival: '경쟁자', contract: true, sponsor: '후원자' };
          out.titanLines.push(RT.shout(titan, ctx), RT.reply(titan, ctx), RT.noSkill(titan));
          if (RT.animal(titan) !== null) out.bad.push('아틀라스에게 일반 동물 보충 대사');
          if (!RT.animal(D.lion)) out.bad.push('일반 동물 보충 대사 누락');
        }
        [1, 2, 3].forEach(lv => ['art', 'sci'].forEach(kind => out.titanLines.push(SC._lineFor(kind, lv, titan))));
      } finally { G.U.chance = chance; G.U.pickFresh = pickFresh; }
      out.titanLines.forEach(t => { if (!t || wrongTitan.test(t)) out.bad.push('아틀라스 대사: ' + t); });
      // 실제 발견 연출에서도 발견물을 animal(d)에 전달하고 특기별 대체 대사를 사용한다.
      const restore = [], shown = [];
      function replace(obj, key, value) { restore.push(() => { obj[key] = value; }); obj[key] = value; }
      const skip = setInterval(() => document.querySelector('.reveal')?.click(), 30);
      try {
        s.mates = []; s.player.sk = { art: 3, sci: 3 }; s.settings.res = 0.35;
        replace(G.UI, 'say', async t => { shown.push(t); });
        replace(G.U, 'sleep', async () => {});
        replace(G.U, 'chance', () => true);
        replace(G.DiscVoice, 'reveal', () => []);
        replace(G.DiscVoice, 'count', () => 3);
        replace(G.DiscVoice, 'wish', () => null);
        replace(G.FamVoice, 'reveal', () => []);
        replace(s.settings, 'banter', false);
        out.titanReveal = await SC.discoveryReveal(titan, 100);
        if (!shown.some(t => /산줄기/.test(t)) || !shown.some(t => /화폭/.test(t))) out.bad.push('아틀라스 실제 발견에서 학문·그림 대사 누락');
        shown.forEach(t => { if (wrongTitan.test(t)) out.bad.push('아틀라스 실제 발견 대사: ' + t); });
        if (document.querySelector('.reveal') || document.querySelector('#ui.scenepic-on')) out.bad.push('아틀라스 발견 연출 정리 누락');
        replace(G.U, 'pickFresh', (key, list) => list[0]);
        for (const d of [D.notredame, all.find(x => x.cat === 'nature' && SC.hasReveal(x)),
                         D.worldtree, D['ghost-ship'], D.bullocho, D.lion]) {
          const start = shown.length;
          if (!await SC.discoveryReveal(d, 100)) out.bad.push(d.id + ' 발견 연출 누락');
          const lines = shown.slice(start);
          if (lines.length < 2 || lines.some(t => /성체/.test(t)) !== (d.id === 'lion')) {
            out.bad.push(d.id + ' 발견 대사 ' + lines.join(' / '));
          }
        }
      } finally { clearInterval(skip); restore.reverse().forEach(fn => fn()); }
      out.titanRevealLines = shown;
      return out;
    });
    console.log(JSON.stringify(r.kinds));
    console.log('상아 그림:', r.ivoryArt, '\n상아 세공:', r.ivoryCraft, '\n후추 요리:', r.pepperCook);
    if (r.bad.length) console.log(r.bad.join('\n'));
    ok(r.kinds.t_ivory === 'hand' && r.kinds.t_pepper === 'spice' && r.kinds.t_frank === 'scent' && r.kinds.t_slaves === 'grave' && r.kinds.t_rice === 'taste', '교역품 갈래 (상아 hand · 후추 spice · 유향 scent · 쌀 taste · 노예 무역 grave)');
    ok(!r.ivoryEdible && r.pepperEdible, '상아는 맛을 보지 않는다 · 후추는 본다');
    ok(r.bad.length === 0, '교역품·보물·민족·지리의 말이 갈래에 맞다 (' + r.bad.length + '건 어긋남)');
    ok(r.ivoryCare !== 'cook' && r.pepperCare === 'cook', '요리의 값어치 보탬은 맛을 볼 수 있는 교역품에만');
    ok(r.titanReveal && r.titanLines.length === 15, '아틀라스 전용 반응·특기 1~3단계·실제 발견 연출에서 동물 대사 없음');
    ok(r.checked > 1000, '발견물 ' + r.checked + '건의 동물 대사 제외 및 유적·풍경·세계수·유령선·영지버섯·사자 발견 연출');
    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ': ' + errors.join(' | ') : ''));
    console.log('통과');
  } catch (e) { console.error('실패:', e.message, errors); process.exitCode = 1; } finally { await browser.close(); }
})();
