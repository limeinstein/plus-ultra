/* 짐승을 아끼는 조선의 세 임금 (2026-12-14) — node tests/krbeasts_smoke.js   (BROWSER_EXE=크롬 경로)
   · 성종·연산군·숙종이 다스릴 때 kr_king 의 좋아하는 발견 첫째가 생물 · 다른 임금(중종)은 그대로
   · 「짐승 이야기를 아뢴다」 메뉴는 없다 — 알현한 임금이 다스리는 동안 동물을 찾으면 그 자리에서 하사 (식물·귀신 빼고 · 한 번만 · 알현 전이면 안내만)
     연산군은 새 2.5배·전설의 새 3.5배 · 숙종은 고양이 2배
   · 대궐 동물원(성종·연산군): 신뢰 크게 · 새끼(소지품)는 1.5배·소지품에서 빠짐 · 연산군은 새·매에 더 · 전설·고래는 못 들임 · 기념품
   · 금묘의 벗(숙종): 고양이만 · 신뢰 +30 · 3마리에 금방울 · 왕궁 메뉴 · 첫 알현 이야기 · 콘솔 오류 0 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined), args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.__noRaf ? 0 : setTimeout(() => raf(cb), 200); });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  try {
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.KrBeasts && G.Court && G.Sponsor, null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      const UI = G.UI, KB = G.KrBeasts, CT = G.Court, SP = G.Sponsor, said = [], out = {};
      let plan = [];
      const pictures = [], showPic = G.FamEv.showPic;
      G.FamEv.showPic = function (ev) {
        const pic = showPic.apply(this, arguments);
        if (ev.img && ev.img.startsWith('events/krbeasts/')) {
          pictures.push({ id: ev.img.split('/').pop(), image: pic.box.querySelector('img'), pic });
        }
        return pic;
      };
      UI.say = async (t, o) => { said.push((o && o.name ? o.name + ': ' : '') + String(t)); };
      UI.toast = (t) => { said.push('[알림] ' + String(t)); };
      UI.ask = async () => 1;
      UI.choose = async (title, opts) => { const p = plan.shift(); return p === 'first' ? opts[0].value : p === null || p === undefined ? null : (opts.find(o => o.value && o.value.d && o.value.d.id === p) || {}).value; };
      UI.window = () => ({ result: Promise.resolve(true) });
      const sp = G.SPONSOR.kr_king;
      G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const s = G.Game.state;
      const at = (y, m, d) => { s.date = { y, m, d }; s.loc = { mode: 'city', city: 190, lon: G.CITY_DATA[190].lon, lat: G.CITY_DATA[190].lat }; };
      const find = (id, n) => { s.disc[id] = { found: n, me: true, evidence: true }; };
      const tr = () => SP.rel(sp.id).trust;
      // ── 성종
      at(1485, 3, 1);
      out.who1 = KB.who(sp); out.taste1 = sp.taste.slice();
      SP.rel(sp.id).trust = 20;
      // 알현 전: 상 없이 안내만
      find('lion', 14850201); said.length = 0; const gA = s.player.gold; KB.afterFind(G.DISC.lion); await new Promise(r => setTimeout(r, 2400));
      out.before = { gold: s.player.gold - gA, hint: said.some(x => /알현하면/.test(x)) };
      said.length = 0; await KB.intro(sp); out.intro1 = said.some(x => /새와 짐승, 풀과 나무/.test(x)); await KB.intro(sp); out.introOnce = said.filter(x => /새와 짐승, 풀과 나무/.test(x)).length;
      const menu = C => C.B.palace.menu(G.CITY_DATA[190], 'kr_king').map(x => x.label);
      out.menu1 = menu(G.Scenes.city);
      // 알현 뒤: 찾을 때마다 하사
      const give = (id) => { find(id, 14850301); return KB.reward(G.DISC[id]); };
      const g0 = s.player.gold, f0 = s.player.fame, t0 = tr(); find('lion', 14850301); KB.reward(G.DISC.lion);
      out.got1 = ['peacock', 'falcon', 'siamese', 'dragon', 'whale'].map(id => !!give(id));
      out.skip1 = ['lich', 'rubber'].map(id => !!give(id));
      out.again = !!KB.reward(G.DISC.peacock);
      const lionR = KB.reportReward('성종', G.DISC.lion);
      out.report1 = { gold: s.player.gold - g0, fame: s.player.fame - f0, trust: tr() - t0, lionGold: lionR.gold, lionFame: lionR.fame };
      said.length = 0; find('tiger', 14850401); KB.afterFind(G.DISC.tiger); await new Promise(r => setTimeout(r, 2400));
      out.toast1 = said.some(x => /성종이 「호랑이」 발견 소식을 듣고 기뻐하며 상을 내렸다/.test(x));
      // 동물원: 고래·용은 못 들임, 송골매 새끼(소지품) 먼저
      G.R.addItem('r_falcon_baby');
      out.zooC = KB.zooCands().map(x => x.d.id + (x.it ? '*' : ''));
      const t1 = tr(); plan = ['falcon', 'lion', null];
      said.length = 0; await KB.zooGive(sp);
      out.zoo1 = { trust: tr() - t1, babyGone: !G.R.hasItem('r_falcon_baby'), zoo: Object.keys(s.krBeasts.zoo).sort(), live: s.krBeasts.zoo.falcon.live, k: s.krBeasts.zoo.falcon.k, line: said.some(x => /살아 있는 송골매/.test(x)) };
      // 기념품: 동물원 5종 — 성종 몫
      ['giraffe', 'zebra', 'rhino'].forEach(id => find(id, 14860101));
      plan = ['first', 'first', 'first', null]; said.length = 0; await KB.zooGive(sp);
      out.keep1 = { brush: G.R.hasItem('kr_seongjong_brush'), line: said.some(x => /과인이 쓴 글씨/.test(x)), cap: tr() };
      // ── 중종: 그대로
      at(1510, 1, 1); out.who2 = KB.who(sp); out.taste2 = sp.taste.slice(); out.menu2 = menu(G.Scenes.city).filter(l => /짐승|동물원|금묘/.test(l));
      // ── 연산군 (1500)
      at(1500, 5, 1); out.who3 = KB.who(sp); out.taste3 = sp.taste[0];
      SP.rel(sp.id).trust = 10;
      ['peacock', 'lion', 'ds_826'].forEach(id => find(id, 15000301));   // 공작새·사자·삼족오
      out.mult3 = { peacock: KB.mult('연산군', G.DISC.peacock), lion: KB.mult('연산군', G.DISC.lion), sam: KB.mult('연산군', G.DISC.ds_826) };
      await KB.intro(sp);
      const g3 = s.player.gold, t3 = tr(); const rs = KB.reward(G.DISC.ds_826), rp = KB.reward(G.DISC.peacock), rl = KB.reward(G.DISC.lion);
      out.rep3 = { gold: s.player.gold - g3, trust: tr() - t3, legendLine: /하늘이 내린 새/.test(rs.text), birdLine: /기뻐 날뛰며/.test(rp.text), lionLine: /시큰둥/.test(rl.text), samGold: rs.gold, lionGold: rl.gold };
      ['crane', 'mallard', 'stork', 'parrot', 'eagle', 'hippo'].forEach(id => find(id, 15000401));
      out.zoo3c = KB.zooCands().map(x => x.d.id);
      const tb0 = tr(); plan = ['hippo', null]; said.length = 0; await KB.zooGive(sp);
      out.beast = { trust: tr() - tb0, line: said.some(x => /새는 없느냐|날개 달린 것/.test(x)), last: pictures.at(-1)?.id };
      const tb = tr(); plan = ['crane', null]; said.length = 0; await KB.zooGive(sp); out.bird = { trust: tr() - tb, line: said.some(x => /금으로 새장|응방의 매 백 마리/.test(x)) };
      SP.rel(sp.id).trust = 10; plan = ['eagle', null]; said.length = 0; await KB.zooGive(sp); out.hawk = { trust: tr() - 10, line: said.some(x => /응방에 들여/.test(x)) };
      plan = ['mallard', 'stork', 'parrot', null]; said.length = 0; await KB.zooGive(sp);
      out.feather = { got: G.R.hasItem('kr_yeonsan_feather'), line: said.some(x => /해동청의 깃/.test(x)) };
      // ── 숙종 (1690)
      at(1690, 6, 1); out.who4 = KB.who(sp); out.menu4 = menu(G.Scenes.city).filter(l => /짐승|동물원|금묘/.test(l));
      SP.rel(sp.id).trust = 10;
      said.length = 0; await KB.intro(sp); out.intro4 = said.some(x => /금묘라 하네/.test(x));
      ['persian', 'koreancat', 'angora', 'russianblue', 'moose'].forEach(id => find(id, 16800101));
      G.R.addItem('r_vancat_baby');
      out.mult4 = { cat: KB.mult('숙종', G.DISC.persian), moose: KB.mult('숙종', G.DISC.moose) };
      out.cat4c = KB.catCands().map(x => x.d.id + (x.it ? '*' : '')).sort();
      plan = ['persian', null]; await KB.catGive(sp); out.cat1 = tr() - 10;
      plan = ['vancat', 'koreancat', null]; said.length = 0; await KB.catGive(sp);
      out.bell = { got: G.R.hasItem('kr_geummyo_bell'), trust: tr(), line: said.some(x => /금방울/.test(x)), live: s.krBeasts.cats.vancat.live, baby: !G.R.hasItem('r_vancat_baby') };
      const rc = KB.reward(G.DISC.persian); out.rep4 = !!rc && /금묘를 쓰다듬으며/.test(rc.text);
      // 발견 알림
      said.length = 0; find('manul', 16900601); KB.afterFind(G.DISC.manul); await new Promise(r => setTimeout(r, 2500));
      out.toast4 = said.some(x => /숙종이 「마눌들고양이」 발견 소식/.test(x));
      find('siamese', 16900601);
      plan = ['angora', 'russianblue', 'siamese', null];
      await KB.catGive(sp);
      out.shots = pictures.map(p => p.id);
      out.closed = pictures.every(({ image, pic }) => image.naturalWidth === 1881 && image.naturalHeight === 836 && pic.stopped && !pic.box.isConnected)
        && !document.querySelector('.famscene, #ui.scenepic-on');
      // 저장 왕복
      const js = JSON.parse(JSON.stringify(s)); out.save = Object.keys(js.krBeasts).sort();
      out.palaceItems = CT.palaceItems(sp).length;
      return out;
    });
    if (process.env.VERBOSE) console.log(JSON.stringify(r, null, 1));
    ok(r.who1 === '성종' && r.taste1[0] === 'creature', '성종 때 조선 국왕의 좋아하는 발견 첫째가 생물');
    ok(r.before.gold === 0 && r.before.hint, '알현 전에 찾으면 상 없이 「알현하면 상을 받는다」 안내만');
    ok(r.intro1 && r.introOnce === 1, '성종의 첫 알현 이야기 (한 번만)');
    ok(!r.menu1.includes('짐승 이야기를 아뢴다') && r.menu1.includes('대궐 동물원') && !r.menu1.includes('금묘의 벗을 바친다'), '성종 경복궁 메뉴 (아뢴다 없음): ' + r.menu1.join(' / '));
    ok(r.got1.every(Boolean) && !r.skip1.some(Boolean) && !r.again, '발견 때 하사: 짐승·전설의 짐승은 받고, 리치·식물은 없고, 같은 종은 한 번만');
    ok(r.report1.gold > 20000 && r.report1.fame > 600 && r.report1.trust === 12, '하사 합계: 금화 ' + r.report1.gold + ' · 명성 ' + r.report1.fame + ' · 신뢰 +' + r.report1.trust + ' (사자 한 종 ' + r.report1.lionGold + ')');
    ok(r.toast1, '발견하면 알림: 「성종이 「호랑이」 발견 소식을 듣고 … 상을 내렸다」');
    ok(r.zooC[0] === 'falcon*' && !r.zooC.includes('dragon') && !r.zooC.includes('whale') && !r.zooC.includes('lich'), '동물원 후보: 새끼 먼저 · 용·고래·리치 없음');
    ok(r.zoo1.trust === 15 * 1.5 + 15 - 0.5 || r.zoo1.trust >= 37, '성종 동물원: 송골매 새끼 + 사자 → 신뢰 +' + r.zoo1.trust);
    ok(r.zoo1.babyGone && r.zoo1.live === 1 && r.zoo1.k === '성종' && r.zoo1.line, '새끼는 소지품에서 빠지고 산 채로 기록 · 대사');
    ok(r.keep1.brush && r.keep1.line && r.keep1.cap <= 100, '동물원 5종 → 성종의 어필 · 신뢰 상한 100 (' + r.keep1.cap + ')');
    ok(r.who2 === null && r.taste2[0] !== 'creature' && r.menu2.length === 0, '중종 때는 그대로');
    ok(r.who3 === '연산군' && r.taste3 === 'creature', '연산군');
    ok(r.mult3.peacock === 2.5 && r.mult3.sam === 3.5 && r.mult3.lion === 0.7, '연산군 배율: 새 2.5 · 전설의 새 3.5 · 짐승 0.7');
    ok(r.rep3.legendLine && r.rep3.birdLine && r.rep3.lionLine && r.rep3.samGold > r.rep3.lionGold * 3 && r.rep3.trust === 2 * 3 + 5 * 2, '연산군 하사: 삼족오·공작새에 열광, 사자엔 시큰둥 · 신뢰 +' + r.rep3.trust);
    ok(r.zoo3c.includes('crane') && r.zoo3c.includes('hippo') && !r.zoo3c.includes('ds_826'), '연산군 동물원 후보: 새·짐승 (삼족오 같은 전설의 새는 못 들임)');
    ok(r.bird.trust === 25 && r.bird.line, '연산군: 두루미 → 신뢰 +25');
    ok(r.hawk.trust === 30 && r.hawk.line, '연산군: 독수리(매·수리) → 응방 · 신뢰 +30');
    ok(r.beast.trust === 8 && r.beast.line, '연산군: 하마(새 아님) → 신뢰 +8 · 시큰둥');
    ok(r.feather.got && r.feather.line, '연산군에게 새 5종 → 해동청의 깃');
    ok(r.who4 === '숙종' && r.menu4.includes('금묘의 벗을 바친다') && !r.menu4.includes('대궐 동물원'), '숙종 메뉴: ' + r.menu4.join(' / '));
    ok(r.intro4, '숙종의 첫 알현 — 금묘');
    ok(r.mult4.cat === 2 && r.mult4.moose === 1, '숙종: 고양이 이야기 2배');
    ok(JSON.stringify(r.cat4c) === JSON.stringify(['angora', 'koreancat', 'persian', 'russianblue', 'siamese', 'vancat*']), '금묘의 벗 후보: 고양이만 (말코손바닥사슴 없음)');
    ok(r.cat1 === 30, '고양이 한 마리 → 숙종 신뢰 +30');
    ok(r.bell.got && r.bell.line && r.bell.live === 1 && r.bell.baby, '고양이 3마리 → 금묘의 금방울 · 새끼 고양이는 산 채로');
    ok(r.rep4, '숙종 때 고양이를 찾으면 금묘를 쓰다듬으며 하사');
    ok(r.toast4, '숙종 때 찾은 마눌들고양이 하사 알림');
    ok(r.beast.last === 'yeonsan_intro', '연산군에게 짐승을 먼저 바쳐도 첫 새 장면은 남아 있음');
    const expected = ['seongjong', 'yeonsan', 'sukjong'].flatMap(k => ['intro', 'welcome', 'keepsake'].map(stage => k + '_' + stage));
    expected.push('sukjong_rest');
    ok(r.shots.join() === expected.join(), '첫 알현·첫 기증·기념품·금묘와 여섯 벗 장면이 순서대로 한 번씩 나옴');
    ok(r.closed, '그림 10장 모두 1881×836으로 열리고 대화 뒤 정상 종료');
    ok(r.save.join() === 'cats,intro,keep,told,zoo', '저장 키');
    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    console.log('krbeasts_smoke OK');
  } catch (e) { console.error('FAIL', e.message); console.error(errors.slice(0, 5)); process.exitCode = 1; }
  finally { await browser.close(); }
})();
