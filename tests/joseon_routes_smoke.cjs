/* 한양·한산도와 유럽에서 시작해 항로 그림, 명성, 항구 단서와 옛 일지를 대조한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || (fs.existsSync(chrome) ? chrome : undefined),
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url); });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => G.Game.sceneName === 'title');
    const results = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const D = G.Disc, F = G.Frontier, J = G.JoseonRoutes, I = G.Img;
      const check = (ok, msg) => { if (!ok) throw Error(msg); };
      const hits = id => D.checkSea(G.DISC[id].lon, G.DISC[id].lat, { search: true }).some(d => d.id === id);
      const create = nation => G.State.newGame({ name: '항로 시험', nation, byNation: true, job: 'explorer', age: 20,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {},
        lg: G.LANGS.map((_, i) => i === G.NATIONS[nation].lang ? 3 : 0), diff: 'normal' });
      const reports = [];
      for (const start of ['KR', 'song', 'PT']) {
        const s = start === 'song' ? G.SongStory.start() : create(start);
        const home = s.player.home, port = G.CITY_DATA[home], eu = start === 'PT';
        s.settings.res = 0.35;
        const ids = G.DISCOVERIES.filter(d => J.has(d.id)).map(d => d.id);
        check(ids.length === 16, '지리 항로 16개');
        for (const id of ids) {
          const d = G.DISC[id], key = eu ? id : 'joseon/' + home + '/' + id;
          check(I.discoveryId(id) === key && G.Reel.key(d) === 'discovery-sheets/' + key, start + ' 재생 키 ' + id);
          check(I.pick(I.chain.discovery(d)) === 'discoveries/' + key && I.has('discovery-ends/' + key), start + ' 그림 키 ' + id);
          if (eu) continue;
          const route = J.points(home, id), a = route[0], b = route[route.length-1];
          check(a[0] === port.dock[1] && a[1] === port.dock[0], id + ' 출항 좌표');
          check(id === 'circum' ? a[0] === b[0] && a[1] === b[1] : G.Geo.dist(b[0], b[1], d.lon, d.lat) < 0.001, id + ' 도착 좌표');
        }
        const first = F.leads(home).map(l => l.disc);
        check(first[0] === (eu ? 'capegood' : 'zipang'), start + ' 첫 항로');
        for (const id of ['indiaroute', 'westroute']) {
          check(!D.hasHint(id) && !hits(id), start + ' 단서 전 해상 발견 차단 ' + id);
          s.hints[id] = { src: 'book:test' };
          delete s.discDay;
          check(hits(id) === !eu, start + ' 단서를 갖춘 뒤 출항지별 해상 발견 ' + id);
          delete s.hints[id];
        }
        if (eu) {
          check(!F.leads(G.NATIONS.KR.home).length && F.state('china').lv === 0, '유럽 단서 단계');
          check(D.homeK(G.DISC.zipang) === G.BALANCE.homeFame.eu[9], '유럽 명성');
          continue;
        }
        check(first.join() === 'zipang,china' && F.available(G.DISC.jongmyo) && F.state('europe').lv === 2 && !F.regionOpen(0) && F.available(G.DISC.daqin), '유럽이 열리기 전에 대진국 단서를 얻는다');
        const local = G.TavernRumor.pool(port).ids;
        check(local.length === 3 && local.every(id => G.EAST_ASIA.includes(G.DISC[id].reg)), '주점 손님 단서 ' + local);
        const city = G.Scenes.city, say = G.UI.say, current = city.current, spoken = [], visit = { drinks: 0 };
        try {
          city.current = () => visit;
          G.UI.say = async text => { spoken.push(text); };
          await city.B.tavern.drink(port);
          check(spoken.some(text => text.includes('쓰시마')) && D.hasHint('zipang'), '술집에서 일본 단서');
          if (start === 'KR') {
            const talk = city.B.mansion.menu(port, 'kr_apgujeong').find(item => item.label === '이야기');
            await talk.onClick();
            check(spoken.some(text => text.includes('주강')), '한양의 후원자가 광둥 항로를 일러 준다');
          } else check(F.takeLead(home, 'sponsor').disc.id === 'china', '한산도 후원자 단서');
        } finally { city.current = current; G.UI.say = say; }
        check(D.hasHint('zipang') && D.hasHint('china') && !F.takeLead(home, 'tavern'), '중복 단서');
        check(!/아프리카/.test(G.TavernRumor.clue(port, G.DISC.indiaroute, 'drinker')) && /실론/.test(D.hintText(G.DISC.indiaroute)), '인도항로 안내');
        const factors = ['zipang', 'china', 'malacca', 'indiaroute', 'capegood', 'westroute', 'circum'].map(id => D.homeK(G.DISC[id]));
        check(factors.every((k, i) => !i || k > factors[i-1]), '뱃길 길이 순 명성 ' + factors);
        const fame = D.fameFor(G.DISC.capegood);
        s.loc.city = 0; s.player.nation = 'ES';
        check(D.fameFor(G.DISC.capegood) === fame && J.home(s) === home, '기항·귀화 뒤 모항');
        const saved = JSON.parse(G.State.serialize());
        delete saved.originNation;
        const loaded = G.Game.state = G.State.deserialize(JSON.stringify(saved));
        check(J.home(loaded) === home && D.hasHint('zipang') && D.fameFor(G.DISC.capegood) === fame, '옛 일지의 항로·명성·단서');
        loaded.disc.china = { me: true, found: 14800501 };
        check(F.leads(home).some(l => l.disc === 'malacca') && F.state('malacca').lv >= 1, '중국 뒤 말라카');
        loaded.player.items.push({ id: 'evidence', kind: 'evidence', disc: 'china', evidence: true, name: G.DISC.china.evidence });
        const fameBefore = loaded.player.fame;
        check(D.announce('china') === 0 && !loaded.disc.china.announced && D.hasProof('china') && loaded.player.fame === fameBefore, '조선 항로는 계약 보고 전까지 해도와 명성을 보존한다');
        const d = G.DISC.circum, key = I.discoveryId(d.id), L = await G.Reel.load(G.Reel.key(d));
        check(L && L.n === 24, '세계일주 시트');
        const canvas = document.body.appendChild(document.createElement('canvas'));
        canvas.width = 576; canvas.height = 256;
        const play = G.Reel.play(canvas, L, { ms: 200 }), firstFrame = canvas.toDataURL();
        await play.done;
        const last = canvas.toDataURL(); play.finish();
        check(firstFrame !== last && canvas.toDataURL() === last, '세계일주 끝 장면 정지');
        canvas.remove();
        const fx = G.FX.reveal, timing = [fx.playMs, fx.titleMs];
        try {
          fx.playMs = 200; fx.titleMs = 1;
          G.UI.say = async () => {};
          const reveal = G.Scenes.discoveryReveal(d, D.fameFor(d));
          check(document.querySelector('.reveal .rv-end').src.endsWith('discovery-ends/' + key + '.jpg'), '세계일주 발견 화면');
          check(await reveal, '세계일주 귀항 연출 끝');
        } finally { [fx.playMs, fx.titleMs] = timing; G.UI.say = say; }
        for (const gif of [false, true]) {
          G.PREFER_GIF = gif;
          const show = G.Scenes.discoveryShow(d);
          try {
            const end = show.top.querySelector('.rv-end'); await end.decode();
            check(end.src.endsWith('discovery-ends/' + key + '.jpg') && end.naturalWidth === 1152, '보고 끝 그림');
            if (gif) {
              const image = show.top.querySelector('.rv-gif'); await image.decode();
              check(image.src.includes('discoveries/' + key + '.gif') && image.naturalWidth === 576, '원본 GIF 재생');
            } else check(show.top.querySelector('.rv-reel'), '보고 시트 재생');
          } finally { await show.close(); }
        }
        G.PREFER_GIF = false;
        reports.push({ home: port.name, local, factors: factors.map(k => +k.toFixed(2)) });
      }
      return reports;
    });
    assert.deepEqual(errors, []);
    console.log(JSON.stringify(results), '파일판 검증 통과, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
