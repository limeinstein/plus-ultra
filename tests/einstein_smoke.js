/* 라임 칵테일과 바이올린 — 아인슈타인의 문 (js/data/einstein.js · js/systems/einstein.js) 2026-12-11
   node tests/einstein_smoke.js  (BROWSER_EXE=크롬 경로) */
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
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const out = {};
      function fresh(g) {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
        G.Game.state = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 30, g: g || 'm', birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: [0, 1, 2, 3], diff: 'normal' });
        const s = G.Game.state; s.date = { y: 1700, m: 5, d: 1 }; s.player.born.y = 1670; s.player.g = g || 'm'; s.settings.res = 0.35;
        return s;
      }
      const ivy = G.BALANCE.einstein.ivy;
      function findIvy(s, n) { ivy.slice(0, n).forEach(id => { s.disc[id] = { found: 1, me: 1 }; }); }
      // 대사를 모은다 (화면 없이)
      let said = [];
      const say0 = G.UI.say, pictures = [];
      G.UI.say = async (t, o) => {
        said.push(((o && o.name) || '') + '|' + (o && o.emotion || '') + '|' + t);
        const img = document.querySelector('.famscene img');
        if (!img) return;
        await img.decode();
        if (img.naturalWidth !== 1881 || img.naturalHeight !== 836) throw Error('장면 그림 규격 ' + img.src);
        const name = img.src.split('/').pop();
        if (pictures[pictures.length - 1] !== name) pictures.push(name);
      };
      const kinds = c => G.Scenes.city.buildings(G.CITY_DATA[c]).map(b => b.kind);

      // ① 잠김 → 여덟을 다 찾으면 문
      let s = fresh();
      out.ivy = ivy.every(id => G.DISC[id]);
      findIvy(s, 7);
      out.locked = !kinds(0).includes('einstein') && !G.Einstein.unlocked();
      findIvy(s, 8);
      const lis = kinds(0), bos = kinds(256);
      out.lisbon = lis.slice(0, 3); out.boston = bos.indexOf('einstein') === bos.indexOf('harbor') + 1;
      const inland = G.CITY_DATA.find(c => c && !c.port && c.founded === 0 && !(G.R.facilities(c) || {}).harbor);
      out.inland = inland ? [inland.name, kinds(inland.id).includes('einstein')] : null;
      out.name0 = G.Scenes.city.buildings(G.CITY_DATA[0]).find(b => b.kind === 'einstein').name;

      // ② 남자 제독 혼자 — 인사 → 실수 → 바이올린
      said = [];
      const cha0 = G.R.stat('cha');
      await G.Einstein.B.enter(G.CITY_DATA[0]);
      out.solo = said.map(x => x.split('|')[2].slice(0, 14));
      out.pictures = pictures.slice();
      out.lastLine = said[said.length - 1].includes('혀를 쏙 내밀었다');
      const speaker = G.Hist.speaker('einstein');
      out.face = G.Img.pick(G.Art.portraitKeys(speaker.portrait));
      out.knee = G.Img.pick(speaker.half);
      out.violin = G.R.itemCount('einstein_violin');
      out.cha = [cha0, G.R.stat('cha'), G.R.statBonus('cha')];
      out.st = Object.assign({}, s.einstein);
      out.name1 = G.Scenes.city.buildings(G.CITY_DATA[0]).find(b => b.kind === 'einstein').name;
      said = []; await G.Einstein.B.enter(G.CITY_DATA[0]); out.later = said.length === 2 && G.Einstein.LINES.later.some(l => said[0].includes(l));
      out.violin2 = G.R.itemCount('einstein_violin');

      // ③ 본처 + 둘째 부인 둘 + 호감 쌓인 여자 항해사
      s = fresh(); findIvy(s, 8);
      const maids = Object.keys(G.MAID).filter(id => !G.MAID[id].royal).slice(0, 3);
      s.player.wife = maids[0]; s.player.wifeAboard = true;
      s.player.wives2 = [{ id: maids[1], kind: 'maid', city: 0, house: false, aboard: true }, { id: maids[2], kind: 'maid', city: 0, house: false, aboard: true }];
      const fm = Object.keys(G.MATE).filter(id => { const d = G.MATE[id]; return d.g === 'f' && !d.minor && !d.sib && !d.wed && !d.eventOnly; });
      s.mates.push({ id: fm[0], role: 'none', loyal: 80, aff: 60 }, { id: fm[1], role: 'none', loyal: 80, aff: 5 });
      said = []; await G.Einstein.meet();
      const txt = said.map(x => x.split('|')[2]);
      const L = G.Einstein.LINES;
      out.wifeFlow = [txt.indexOf(L.wife), txt.indexOf(L.relativity), txt.indexOf(L.admirer), txt.indexOf(L.admirerAfter), txt.indexOf(L.mistake)];
      out.wifeBack = said.filter(x => L.wifeBack.includes(x.split('|')[2])).map(x => x.split('|')[0]);
      out.wifeNames = [G.Family.wifeName(), G.Wives.name(s.player.wives2[0]), G.Wives.name(s.player.wives2[1])];
      out.adBack = said.filter(x => L.admirerBack.includes(x.split('|')[2])).map(x => x.split('|')[0]);
      out.adName = [G.MATE[fm[0]].name, G.MATE[fm[1]].name];
      out.emo = said.filter(x => L.wifeBack.includes(x.split('|')[2]))[0].split('|')[1];

      // ④ 여자 항해사만 — 상대성으로 화제를 돌린다
      s = fresh(); findIvy(s, 8); s.mates.push({ id: fm[0], role: 'none', loyal: 80, aff: 60 });
      said = []; await G.Einstein.meet();
      const t4 = said.map(x => x.split('|')[2]);
      out.adOnly = [t4.indexOf(L.wife), t4.indexOf(L.admirer), t4.indexOf(L.relativity), t4.indexOf(L.admirerAfter)];

      // ⑤ 여자 제독
      s = fresh('f'); findIvy(s, 8); s.mates.push({ id: fm[0], role: 'none', loyal: 80, aff: 60 });
      said = []; await G.Einstein.meet();
      const t5 = said.map(x => x.split('|')[2]);
      out.female = [G.R.heroFemale(), t5.indexOf(L.girl), t5.indexOf(L.girlBack), t5.indexOf(L.alone), t5.indexOf(L.mistake), t5.indexOf(L.admirer)];
      out.femaleBy = said[t5.indexOf(L.girlBack)].split('|')[0];

      // ⑥ 짐이 가득 → 다음에 열 때
      s = fresh(); findIvy(s, 8);
      const addItem0 = G.R.addItem; G.R.addItem = () => false;
      said = []; await G.Einstein.B.enter(G.CITY_DATA[0]);
      out.full = [s.einstein.pend, G.R.itemCount('einstein_violin'), said.some(x => x.includes(L.full))];
      G.R.addItem = addItem0;
      said = []; await G.Einstein.B.enter(G.CITY_DATA[0]);
      out.full2 = [s.einstein.pend, s.einstein.got, G.R.itemCount('einstein_violin'), said.some(x => x.includes(L.again))];
      G.UI.say = say0;
      out.item = (({ kind, shape, noSell, statBonus }) => ({ kind, shape, noSell, statBonus }))(G.ITEM.einstein_violin);
      out.text = G.R.itemStatText('einstein_violin');
      return out;
    });
    ok(r.ivy, '아이비리그 여덟이 발견물에 있다');
    ok(r.locked, '일곱만 찾으면 문이 없다');
    ok(r.lisbon[0] === 'harbor' && r.lisbon[1] === 'einstein' && r.boston, '여덟을 찾으면 항구 바로 곁에 문 (리스본 ' + r.lisbon.join(',') + ' · 보스턴)');
    ok(!r.inland || r.inland[1] === false, '항구 없는 도시엔 없다 ' + JSON.stringify(r.inland));
    ok(r.name0 === '수상한 문' && r.name1 === '아인슈타인의 문', '이름: ' + r.name0 + ' → ' + r.name1);
    ok(r.solo.length === 6, '혼자 온 남자 제독: ' + r.solo.join(' / '));
    ok(r.pictures.join() === 'einstein_welcome.webp,einstein_lina.webp,einstein_farewell.webp' && r.lastLine, '첫 만남 → 바이올린 → 메롱 작별 컷');
    ok(r.face === 'portraits/history/albert_einstein' && r.knee === r.face + '_half', '기존 아인슈타인 초상 한 쌍');
    ok(r.violin === 1 && r.cha[2] === 10 && r.cha[1] === r.cha[0] + 10, '바이올린 · 매력 ' + r.cha.join(' → '));
    ok(r.st.met && r.st.got && !r.st.pend, '저장 ' + JSON.stringify(r.st));
    ok(r.later && r.violin2 === 1, '다시 열면 짧은 한마디만, 바이올린은 한 번');
    const w = r.wifeFlow;
    ok(w.every(i => i >= 0) && w[0] < w[1] && w[1] < w[2] && w[2] < w[3] && w[3] < w[4], '부인들 → 상대성 → 여자 항해사 → 한마디 → 실수 ' + JSON.stringify(w));
    ok(r.wifeBack.length === 3 && r.wifeNames.every(n => r.wifeBack.includes(n)), '부인 셋이 저마다 반발: ' + r.wifeBack.join('·') + ' (' + r.emo + ')');
    ok(r.adBack.length === 1 && r.adBack[0] === r.adName[0], '호감 60인 ' + r.adName[0] + '만 반발 (호감 5인 ' + r.adName[1] + ' 빠짐)');
    ok(r.adOnly[0] < 0 && r.adOnly[1] >= 0 && r.adOnly[2] > r.adOnly[1] && r.adOnly[3] < 0, '여자 항해사만: 상대성으로 화제를 돌린다 ' + JSON.stringify(r.adOnly));
    const f = r.female;
    ok(f[0] && f[1] >= 0 && f[1] < f[2] && f[2] < f[3] && f[3] < f[4] && f[5] < 0 && r.femaleBy === '시험', '여자 제독: 소녀 → 제독의 반발 → 홀로 걷는 여성 → 실수 ' + JSON.stringify(f));
    ok(r.full[0] === 1 && r.full[1] === 0 && r.full[2] && r.full2[0] === 0 && r.full2[1] === 1 && r.full2[2] === 1 && r.full2[3], '짐이 가득하면 다음에 열 때 건넨다');
    ok(r.item.kind === 'instrument' && r.item.noSell && r.text === '매력 +10', '물건: ' + JSON.stringify(r.item) + ' ' + r.text);

    // 실제 거리에서 리스본의 기존 문과 다른 항구의 작은 흰 문을 각각 한 번씩 세운다.
    const shots = [];
    for (const cid of [0, 256, 191]) {
      const t = await page.evaluate(async (cid) => {
        const s = G.Game.state; s.einstein = {}; G.BALANCE.einstein.ivy.forEach(id => { s.disc[id] = { found: 1, me: 1 }; });
        s.loc = { mode: 'city', city: cid }; s.player.loc = cid;
        const c = G.CITY_DATA[cid];
        const buildings = G.Scenes.city.buildings(c);
        const key = cid === 0 ? 'landmarks/skydoor' : 'exteriors/einstein';
        await G.Img.load(key);
        const rt = await G.Town.open(c, buildings), it = rt.items.find(x => x.kind === 'einstein');
        return { city: c.name, single: buildings.filter(b => b.kind === 'einstein' || b.kind === 'skydoor').length === 1,
          correct: it && it.artKey === key && it.h === (cid === 0 ? G.FX.skyDoor.streetHeight : G.FX.skyDoor.portHeight) };
      }, cid);
      shots.push(t);
    }
    console.log('  거리: ' + JSON.stringify(shots));
    ok(shots.every(t => t.single && t.correct), '리스본·보스턴·나가사키 거리의 문 그림과 크기');
    ok(!errors.length, '콘솔 오류 0 ' + errors.slice(0, 3).join(' | '));
    console.log(fail ? '\n실패 ' + fail : '\n통과');
    process.exitCode = fail ? 1 : 0;
  } catch (e) { console.error('✗', e.message); process.exitCode = 1; } finally { await browser.close(); }
})();
