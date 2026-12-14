/* 동북아시아에서 본 지리상의 발견 (2026-12-14) — js/data/eastgeo_20261214.js · js/systems/eastgeo.js
   · 동회항로: 동아시아 항구에서 떠나 캘리포니아 해안 → 찾으면 서회항로도 찾은 것(via), 서회항로는 따로 보고하지 않고 보고가 따라간다
   · 대진국: 동아시아 제독만, 유럽 도시 건물에서 · 비단길: 카슈가르·사마르칸트 건물에서
   · 인도항로: 동아시아 제독은 말라카 해협을 지나 인도 서해안에서
   · 사료: 두 자료씩 · 『양서』는 한양·북경·남경, 동회항로·용설란·순록 단서
   · 동아시아 제독은 아프리카 남단·인도·말라카·향료제도·중국·순록 단서가 1480년부터 열린다
   node tests/eastgeo_20261214_smoke.js */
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
    page.on('console', m => { if (m.type() === 'warning' && /단서가/.test(m.text())) errors.push(m.text()); if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
      function game(nation) {
        G.Game.state = G.State.newGame({ name: '시험', nation: nation, byNation: true, job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: [0, 1, 2, 3, 7, 14], diff: 'normal' });
        G.Frontier.invalidate();
        return G.Game.state;
      }
      // 연출·대화는 건너뛴다
      const UI = G.UI; UI.say = async () => {}; UI.alert = async () => {}; UI.ask = async () => 0; UI.choose = async (t, o) => o[0].value; UI.prompt = async (a, b) => b;
      G.Scenes.discoveryReveal = async () => {}; G.Scenes.discoveryCard = async () => {}; G.Scenes.discoveryVoices = async () => {};
      if (G.Banter) G.Banter.play = async () => {};
      const D = G.Disc, out = {};
      out.have = ['eastroute', 'daqin', 'silkroute', 'agave'].map(id => G.DISC[id] && [G.DISC[id].name, G.DISC[id].cat, G.DISC[id].how, G.CLUE[id], (G.DISC_FACTS[id] || []).length, (G.DISC_FAM[id] || []).length, G.DISC[id].clue]);
      const bk = id => G.BOOKS.find(b => b.id === id);
      out.books = ['b_liangshu', 'b_jingxing', 'b_honil', 'b_lingwai', 'b_zhufan', 'b_periplus', 'b_khordadbeh', 'b_akhbar', 'b_xintang'].map(id => bk(id) && [id, bk(id).libs.map(c => G.CITY_DATA[c].name).join('·'), bk(id).discs.join(','), !!bk(id).text]);
      const srcs = id => G.BOOKS.filter(b => b.discs.indexOf(id) >= 0).map(b => b.id);
      out.src = {}; ['daqin', 'capegood', 'silkroute', 'malacca', 'spiceis', 'indiaroute', 'china', 'eastroute', 'agave', 'reindeer'].forEach(id => { out.src[id] = srcs(id); });
      out.houhanText = /대진/.test(bk('b_houhan').text) && /불림/.test(bk('b_xintang').text) && /사막/.test(bk('b_faxian').text);
      out.agaveRelic = (G.RELICS.agave || []).map(x => x.name);

      // ---- 조선 제독
      let s = game('KR');
      out.sphere = D.homeSphere();
      s.date = { y: 1480, m: 3, d: 1 };
      out.krOpen = ['malacca', 'spiceis', 'china', 'eastroute', 'daqin', 'silkroute'].map(id => [id, G.Frontier.canHint(G.DISC[id], 'book')]);
      out.krShut = ['capegood', 'indiaroute', 'agave', 'reindeer'].map(id => [id, G.Frontier.canHint(G.DISC[id], 'book')]);   // 아직 열리지 않은 땅 (순록은 내륙 아시아의 무거운 층)
      // 도서관: 한양에서 『양서』를 읽을 수 있고, 동회항로·용설란·순록이 사료 단서
      out.libHanyang = G.BOOKS.filter(b => b.libs.indexOf(190) >= 0).map(b => b.id).filter(id => ['b_liangshu', 'b_houhan', 'b_jingxing', 'b_honil', 'b_zhufan', 'b_xintang'].indexOf(id) >= 0);
      // 현행 발견 규칙에서는 항로와 지리 발견을 실제로 기록하기 전에 단서가 필요하다.
      s.voyage = { from: 190 };
      out.noHint = !D.checkSea(237.5, 36.5).some(d => d.id === 'eastroute') &&
        !D.checkCity(0).some(d => d.id === 'daqin') && !D.checkCity(137).some(d => d.id === 'silkroute');
      D.addHint('daqin', 'book:b_houhan');
      D.addHint('silkroute', 'book:b_faxian');
      out.hintEast = D.addHint('eastroute', 'book:b_liangshu');
      // 동회항로: 한양에서 떠난 항해 · 캘리포니아 앞바다
      s.voyage = { from: 190 }; s.loc = { mode: 'sea', lon: -122.5, lat: 36.5, from: 190 };
      out.notEast = (() => { const keep = s.voyage; s.voyage = { from: 0 }; const h = D.checkSea(-122.5, 36.5).map(d => d.id); s.voyage = keep; s.flags.egFrom = null; return h; })();
      // 그 바다의 다른 발견물(고래 따위)이 먼저 걸리면 찾은 것으로 치우고 다시 본다 — 하루에 하나씩
      out.seaHit = []; out.seaOther = [];
      for (let i = 0; i < 8; i++) { const h = D.checkSea(237.5, 36.5).map(d => d.id); if (h[0] === 'eastroute') { out.seaHit = h; break; } h.forEach(id => { out.seaOther.push(id); s.disc[id] = { me: true, found: 14800101 }; }); }   // 날짜 변경선을 넘어 온 경도 (237.5 = 서경 122.5)
      out.seaPath = (() => { const c = G.CITY_DATA[190], dk = c.dock || [c.lat, c.lon], st0 = G.Nav.nearestSea(dk[1], dk[0], 12), p = G.Nav.path(st0[0], st0[1], -122.6, 36.5, 400000); return p ? p.length : 0; })();
      out.found = await D.find(G.DISC.eastroute, 'special');
      const ws = s.disc.westroute || {};
      out.twin = [!!ws.me, ws.via, D.foundByMe('westroute')];
      out.unrep = D.unreported().map(d => d.id);
      out.frontWest = G.Frontier.state('west').lv;
      // 보고가 서회항로에도 따라간다
      s.disc.eastroute.reported = true;
      await G.Names.onReport(G.DISC.eastroute);
      out.twinReported = !!s.disc.westroute.reported;
      out.named = G.NAMEABLE.eastroute && G.NAMEABLE.eastroute.hist;
      // 대진국: 리스본 건물
      out.daqinKR = G.Disc.checkCity(0).map(d => d.id);
      out.silkKR = G.Disc.checkCity(137).map(d => d.id).concat(G.Disc.checkCity(132).map(d => d.id));
      out.silkNot = G.Disc.checkCity(184).map(d => d.id);
      // 조선의 별도 모항 경로는 joseon_routes_smoke에서 확인한다. 명나라 제독의 말라카 경유도 확인한다.
      const origin = s.originNation;
      s.originNation = 'CN';
      s.hints.indiaroute = { src: 'book:b_periplus' };
      s.voyage = { from: 160 };
      out.indiaBefore = D.checkSea(74.5, 12).map(d => d.id);
      D.checkSea(101.5, 2.6);
      out.viaMalacca = !!s.flags.viaMalacca;
      out.indiaAfter = D.checkSea(74.5, 12).map(d => d.id);
      s.originNation = origin;
      // 백과사전: 대진국이 전체 수에 든다
      out.encycKR = G.Encyc ? G.Encyc.total('geo') : null;

      // ---- 포르투갈 제독
      s = game('PT');
      s.date = { y: 1480, m: 3, d: 1 };
      out.ptSphere = D.homeSphere();
      out.ptDaqin = [G.Frontier.available(G.DISC.daqin), G.Disc.checkCity(0).some(d => d.id === 'daqin')];
      out.ptChina = G.Frontier.canHint(G.DISC.china, 'book');   // 유럽 제독은 예전처럼 개척 순서를 따른다
      out.encycPT = G.Encyc ? G.Encyc.total('geo') : null;
      s.voyage = { from: 0 };
      s.hints.indiaroute = { src: 'book:b_periplus' };
      s.hints.silkroute = { src: 'book:b_faxian' };
      out.ptIndia = (() => { s.flags.viaMalacca = true; return D.checkSea(74.5, 12).map(d => d.id); })();
      out.ptSilk = G.Disc.checkCity(132).map(d => d.id);
      // 서회항로를 찾아도 동회항로가 따라오지는 않는다
      s.flags.fromEurope = true; s.voyage = { from: 0 };
      out.noWest = !D.checkSea(-70, 18.5).some(d => d.id === 'westroute');
      D.addHint('westroute', 'lead:tavern');
      const wr = D.checkSea(-70, 18.5).map(d => d.id);
      out.ptWest = wr;
      if (wr.indexOf('westroute') >= 0) await D.find(G.DISC.westroute, 'special');
      out.ptEastAfter = D.foundByMe('eastroute');
      return out;
    });
    console.log(JSON.stringify(r, null, 1));
    ok(r.have.every(x => x && x[4] === 3 && x[5] === 4 && x[6]), '새 발견물 넷 — 관찰 3·가족 4·단서 이름');
    ok(r.have.slice(0, 3).every(x => x[1] === 'geo' && x[2] === 'special' && x[3] === 'book'), '동회항로·대진국·비단길은 지리(특별한 조건), 사료 갈래');
    ok(r.have[3][1] === 'creature' && r.agaveRelic.length === 1, '용설란은 생물(식물), 유물 1');
    ok(r.books.every(x => x && x[3]), '새 책 9권 — 줄거리 있음');
    ok(r.books[0][1] === '한양·북경·남경' && r.books[0][2] === 'eastroute,agave,reindeer', '『양서』 한양·북경·남경 — 동회항로·용설란·순록');
    const two = ['daqin', 'capegood', 'silkroute', 'malacca', 'spiceis', 'indiaroute', 'china', 'eastroute', 'agave', 'reindeer'];
    ok(two.every(id => r.src[id].length >= 2), '모두 사료 두 권 이상 ' + two.map(id => id + ':' + r.src[id].length).join(' '));
    ok(['b_houhan', 'b_xintang', 'b_honil'].every(b => r.src.daqin.includes(b)), '대진국 — 『후한서』·『신당서』·『혼일강리역대국도지도』');
    ok(['b_jingxing', 'b_honil'].every(b => r.src.capegood.includes(b)), '아프리카 남단 — 『경행기』·『혼일강리역대국도지도』');
    ok(['b_faxian', 'b_xuanzang'].every(b => r.src.silkroute.includes(b)), '비단길 — 『불국기』·『대당서역기』');
    ok(['b_lingwai', 'b_zhufan'].every(b => r.src.malacca.includes(b) && r.src.spiceis.includes(b)), '말라카·향료제도 — 『영외대답』·『제번지』');
    ok(['b_periplus', 'b_khordadbeh'].every(b => r.src.indiaroute.includes(b)), '인도 — 『에리트레아해 안내기』·『제도로와 제왕국기』');
    ok(['b_khordadbeh', 'b_akhbar'].every(b => r.src.china.includes(b)), '중국 — 『제도로와 제왕국기』·『중국과 인도 소식』');
    ok(r.houhanText, '기존 책 줄거리에 대진·불림·사막 대목');
    ok(r.sphere === 'ea' && r.krOpen.every(x => x[1]), '조선 제독 1480년 — 말라카·향료제도·중국·동회항로·대진국·비단길 단서는 열림');
    ok(r.krShut.every(x => !x[1]), '조선 제독 1480년 — 아프리카 남단·인도항로·용설란·순록은 아직 (땅이 열리지 않음)');
    ok(r.libHanyang.length === 6 && r.hintEast, '한양 도서관 사료 6권, 『양서』로 동회항로 단서');
    ok(r.notEast.indexOf('eastroute') < 0 && r.seaHit[0] === 'eastroute', '동회항로 — 리스본 출항으로는 안 되고 한양 출항이면 캘리포니아에서');
    ok(r.seaPath > 1, '한양에서 캘리포니아까지 뱃길이 있다 (' + r.seaPath + '마디)');
    ok(r.found && r.twin[0] && r.twin[1] === 'eastroute' && r.twin[2], '동회항로를 찾으면 서회항로도 찾은 것');
    ok(r.unrep.indexOf('westroute') < 0 && r.unrep.indexOf('eastroute') >= 0, '서회항로는 따로 보고하지 않는다');
    ok(r.frontWest === 3, '신대륙(서인도) 단계가 열림');
    ok(r.twinReported && r.named === '동회항로', '동회항로 보고가 서회항로에도 · 이름 붙이기');
    ok(r.daqinKR.indexOf('daqin') >= 0, '조선 제독 — 리스본 건물에서 대진국');
    ok(r.silkKR.indexOf('silkroute') >= 0 && r.silkNot.indexOf('silkroute') < 0, '비단길 — 카슈가르·사마르칸트에서만');
    ok(r.indiaBefore.indexOf('indiaroute') < 0 && r.viaMalacca && r.indiaAfter[0] === 'indiaroute', '명나라 제독 인도항로 — 말라카 해협을 지난 뒤 인도 서해안');
    ok(r.ptSphere === 'eu' && !r.ptDaqin[0] && !r.ptDaqin[1], '포르투갈 제독 — 대진국 단서·발견 없음');
    ok(r.encycKR === r.encycPT + 1, '백과사전 지리 전체 수 — 대진국은 동아시아 제독만 셈 (' + r.encycKR + '/' + r.encycPT + ')');
    ok(r.ptChina === false, '포르투갈 제독 1480년 — 중국 단서는 예전처럼 개척 순서');
    ok(r.ptIndia.indexOf('indiaroute') < 0, '포르투갈 제독 — 말라카 경유 인도항로 없음 (희망봉 경유 그대로)');
    ok(r.ptSilk.indexOf('silkroute') >= 0, '비단길은 누구나');
    ok(r.noHint && r.noWest, '단서가 없을 때 동회항로·대진국·비단길·서회항로 발견 차단');
    ok(r.ptWest[0] === 'westroute' && r.ptEastAfter === false, '서회항로를 찾아도 동회항로는 따로');
    ok(errors.length === 0, '콘솔 오류 0 ' + errors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
  }
  console.log(fail ? '실패 ' + fail : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
