/* 열리지 않은 땅의 단서·장사 이야기를 막는다 (2026-12-14 사용자 요청 「해당 지역이 오픈되지 않았는데 단서나 교역소 정보가 나오지 않게 해, 특히 조선」)
   · 조선(동아시아) 제독: G.FRONTIER_EA — 동아시아·지팡그·내륙 아시아가 처음부터, 말라카·향료제도 → 인도 → 아프리카, 대진국 → 유럽, 동회항로 → 신대륙.
     유럽 경쟁자의 발표는 1603년(곤여만국전도)부터 들린다.
   · 모든 제독: 개척 단계에 속하지 않은 발견물은 그 지역이 열려야 단서가 나온다 (G.FRONTIER_REGION).
   · 교역소·술집·시장 소문의 장사 이야기(G.Frontier.heard)도 열린 땅만.
   node tests/region_open_20261214_smoke.js */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
let fail = 0;
function ok(v, msg) { console.log((v ? '  ✓ ' : '  ✗ ') + msg); if (!v) fail++; }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--allow-file-access-from-files'] });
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
      function game(nation, y) {
        G.Game.state = G.State.newGame({ name: '시험', nation: nation, byNation: true, job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: [], diff: 'normal' });
        G.Game.state.date = { y: y || 1480, m: 3, d: 1 }; G.Frontier.invalidate();
        return G.Game.state;
      }
      const F = G.Frontier, D = G.Disc, C = G.CITY_DATA;
      const regs = () => G.REGIONS.map((x, i) => F.regionOpen(i) ? 1 : 0).join('');
      const availRegs = () => { const o = {}; G.DISCOVERIES.forEach(d => { if (D.available(d) && !D.foundByMe(d.id)) o[d.reg] = (o[d.reg] || 0) + 1; }); return o; };
      /** 열리지 않은 지역인데 단서가 나오는 것 — 새 땅으로 가는 관문·맛보기·이미 열린 단계에 든 것(예: 동아시아 단계의 하롱)이 아니면 새는 것 */
      const leaks = () => G.DISCOVERIES.filter(d => d.reg != null && !F.regionOpen(d.reg) && D.available(d) && !D.foundByMe(d.id)).filter(d => { const m = F.meta(d); return !m || !(m.t === 'G' || m.t === 0 || F.state(m.f).lv >= 3); }).map(d => d.id);
      const outside = () => G.DISCOVERIES.filter(d => d.reg != null && !F.regionOpen(d.reg) && D.available(d) && !D.foundByMe(d.id)).map(d => d.id);
      const heard = (cid) => G.REGIONS.map((x, i) => F.heard(C[cid], i) ? 1 : 0).join('');
      const tav = (cid) => { const c = C[cid]; return G.TavernRumor.candidates(c, 'tavern:' + cid).map(d => d.reg); };
      const out = {};
      // ---- 조선 1480
      let s = game('KR', 1480);
      out.kr1480 = { regs: regs(), avail: availRegs(), leaks: leaks(), outside: outside(), heard: heard(190), tav: [...new Set(tav(190))], tavN: tav(190).length,
        korean: ['bulguksa', 'seokguram', 'jongmyo', 'munmu'].filter(id => G.DISC[id]).map(id => [id, D.available(G.DISC[id])]),
        europe: ['carnac', 'stonehenge', 'parthenon'].map(id => D.available(G.DISC[id])),
        status: ['malacca', 'india', 'europe', 'west'].map(f => F.status(f).lv + ':' + F.status(f).next.slice(0, 40)),
        goals: F.goals().map(g => g.st.id) };
      // 1492 콜론의 발표 → 조선에는 아직 들리지 않는다
      s.date = { y: 1495, m: 1, d: 1 }; s.disc.westroute = { rival: '크리스토발 콜론', found: 14921001 }; s.disc.capegood = { rival: '바르톨로메우 디아스', found: 14880201 }; F.invalidate();
      out.kr1495 = { regs: regs(), west: F.knownFor('westroute'), known: F.known('westroute'), cape: D.available(G.DISC.capegood), agave: D.available(G.DISC.agave) };
      // 말라카를 직접 찾으면 동남아시아가 열리고 인도항로의 단서가 나온다
      s.disc.malacca = { me: true, found: 14950101 }; F.invalidate();
      out.krMalacca = { leaks: leaks(), regs: regs(), india: D.available(G.DISC.indiaroute), heard: heard(190), pepper: G.DISC.t_pepper && D.available(G.DISC.t_pepper) };
      // 대진국을 찾으면 유럽이 열린다
      s.disc.daqin = { me: true, found: 14960101 }; F.invalidate();
      out.krDaqin = { regs: regs(), carnac: D.available(G.DISC.carnac) };
      // 1603년: 곤여만국전도 — 먼 땅이 모두 들린다
      s = game('KR', 1603);
      s.disc.westroute = { rival: '크리스토발 콜론', found: 14921001 }; s.disc.capegood = { rival: '바르톨로메우 디아스', found: 14880201 }; s.disc.indiaroute = { rival: '바스쿠 다 가마', found: 14980501 }; s.disc.malacca = { rival: 'x', found: 15090101 }; F.invalidate();
      out.kr1603 = { regs: regs(), heard: heard(190) };
      // ---- 포르투갈 1480 (유럽 제독)
      s = game('PT', 1480);
      out.pt1480 = { regs: regs(), avail: availRegs(), leaks: leaks(), outside: outside(), heard: heard(0), tav: [...new Set(tav(0))], carnac: D.available(G.DISC.carnac), china: D.available(G.DISC.china), agave: D.available(G.DISC.agave),
        noFrontAm: G.DISCOVERIES.filter(d => d.reg === 10 && !F.meta(d) && D.available(d)).map(d => d.id).slice(0, 5) };
      s.disc.westroute = { rival: '크리스토발 콜론', found: 14921001 }; s.date = { y: 1493, m: 1, d: 1 }; F.invalidate();
      out.pt1493 = { regs: regs(), agave: D.available(G.DISC.agave) };
      return out;
    });
    console.log(JSON.stringify(r, null, 1));
    const k = r.kr1480;
    ok(k.regs === '00000011010', '조선 1480 — 열린 땅은 동아시아·중앙아시아·일본뿐 (' + k.regs + ')');
    ok(k.leaks.length === 0, '조선 1480 — 열리지 않은 땅에서 새는 단서 없음 ' + k.leaks.slice(0, 8).join(','));
    ok(k.outside.every(id => ['malacca', 'spiceis', 'eastroute', 'daqin', 't_nutmeg', 't_rice', 't_sandal', 'halong', 'vanmieu'].includes(id)), '조선 1480 — 열린 땅 밖은 관문(말라카·향료제도·동회항로·대진국)·맛보기·동아시아 단계의 대월 유적뿐: ' + k.outside.join(','));
    ok(!k.avail[0] && !k.avail[1] && !k.avail[3] && !k.avail[4] && (!k.avail[5] || (k.avail[5] === 1 && k.outside.includes('t_rice'))) && !k.outside.includes('westroute'), '조선 1480 — 유럽·아프리카·중근동·인도 단서 없음(쌀은 동아시아에서도 사는 말라카 맛보기), 대서양 서회항로 소문도 없음');
    ok(k.korean.filter(x => x[0] === 'jongmyo').every(x => x[1]), '조선 1480 — 조선의 가벼운 발견물(종묘) 단서는 처음부터 (예전에는 1513년 중국 관문 뒤에야)');
    ok(k.europe.every(x => !x), '조선 1480 — 카르낙·거석제단·파르테논 단서 없음');
    ok(k.heard === '00000011010', '조선 1480 — 한양 상인은 동아시아·중앙아시아·일본 장사 이야기만 (' + k.heard + ')');
    ok(k.tav.every(x => [6, 7, 9, 8, 10, 2, 5].includes(+x)) && !k.tav.some(x => [0, 1, 3, 4].includes(+x)), '조선 1480 — 한양 술집 소문 후보에 유럽·아프리카·중근동 없음 ' + JSON.stringify(k.tav) + ' (' + k.tavN + '곳)');
    ok(k.goals[0] === 'malacca', '조선 — 다음 목표는 말라카부터');
    ok(!r.kr1495.west && r.kr1495.known && !r.kr1495.cape && !r.kr1495.agave && r.kr1495.regs === k.regs, '조선 1495 — 콜론·디아스의 발표는 아직 들리지 않는다');
    ok(r.krMalacca.leaks.length === 0, '말라카를 찾은 뒤에도 새는 단서 없음 ' + r.krMalacca.leaks.slice(0, 5).join(','));
    ok(r.krMalacca.regs[8] === '1' && r.krMalacca.india && r.krMalacca.heard[8] === '1' && r.krMalacca.heard[5] === '0', '말라카를 찾으면 동남아시아가 열리고 인도항로 단서가 나온다 (인도 장사 이야기는 아직)');
    ok(r.krDaqin.regs.slice(0, 3) === '111' && r.krDaqin.carnac, '대진국을 찾으면 유럽이 열린다');
    ok(r.kr1603.regs === '11111111111' && r.kr1603.heard.indexOf('1') >= 0, '조선 1603 — 곤여만국전도로 먼 땅이 모두 열림 (' + r.kr1603.regs + ')');
    const p = r.pt1480;
    ok(p.regs === '11111000000', '포르투갈 1480 — 이베리아·북유럽·지중해·아프리카·중근동만 열림 (' + p.regs + ')');
    ok(p.carnac && !p.china && !p.agave && p.noFrontAm.length === 0 && p.leaks.length === 0, '포르투갈 1480 — 단계 밖의 아메리카 발견물도 단서 없음 ' + p.leaks.slice(0, 5).join(','));
    ok(p.heard.slice(5) === '000000', '포르투갈 1480 — 리스본 상인은 아시아·아메리카 장사 이야기를 하지 않는다');
    ok(!p.tav.some(x => [5, 6, 7, 8, 9].includes(+x)), '포르투갈 1480 — 리스본 술집 소문에 아시아 없음 (아메리카는 서회항로 관문·북방 바다뿐) ' + JSON.stringify(p.tav));
    ok(r.pt1493.regs[10] === '1' && r.pt1493.agave, '포르투갈 1493 — 서회항로 발표 뒤 아메리카가 열린다');
    ok(errors.length === 0, '콘솔 오류 0 ' + errors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
  }
  console.log(fail ? '실패 ' + fail : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
