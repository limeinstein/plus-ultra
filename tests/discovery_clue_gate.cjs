/* 파일판의 현장 판정과 획득 기록이 같은 단서 조건을 쓰는지 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 450 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/https:\/\/fonts\./, r => r.fulfill({ body: '', contentType: 'text/css' }));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    const checked = await page.evaluate(async () => {
      const s = G.State.newGame({ name: '단서 검사', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35;
      await G.Game.ensureGeo();
      const D = G.Disc, all = G.DISCOVERIES;
      function ok(v, label) { if (!v) throw Error(label); }
      const gated = all.filter(D.clueRequired), mirages = all.filter(D.isFuture);
      ok(gated.length && mirages.length && mirages.every(d => D.clueRequired(d) === D.isBuilding(d)), '도시 건물 신기루만 단서 필요');
      for (const d of gated) {
        ok(await D.find(d, d.how) === false && !s.disc[d.id], '단서 없는 획득 ' + d.id);
      }
      ok(s.stats.found === 0, '실패한 발견의 보상');
      // 확률만 끄고 현장에서 실제로 선택되는 발견물을 확인한다.
      G.BALANCE.noClueFind.on = false;
      function field(id, read) {
        const d = G.DISC[id];
        G.DISCOVERIES = [d];
        try {
          delete s.discDay;
          ok(!read(d).includes(d) && !s.discDay, '단서 없는 현장 ' + id);
          ok(D.addHint(id, 'contract:test'), '단서 획득 ' + id);
          ok(read(d).includes(d), '단서 있는 현장 ' + id);
        } finally { G.DISCOVERIES = all; }
      }
      field('stonehenge', d => D.checkLand(d.lon, d.lat, { search: true }).hits);
      field('brendan', d => D.checkSea(d.lon, d.lat, { search: true }));
      field('capegood', () => D.checkSea(19.5, -34.6));
      field('colosseum', d => D.cityBuildings(d.city));
      s.date.y = 1655;
      const cityMirages = mirages.filter(D.isBuilding);
      for (const d of cityMirages) {
        ok(D.clueOk(d, 'tavern:test') || G.BOOKS.some(b => b.discs.includes(d.id) && G.bookOpenY(b) < G.BALANCE.bookEarly.after),
          '게임 안에서 구할 수 없는 도시 신기루 단서 ' + d.id);
      }
      s.date = { y: 1505, m: 5, d: 1 };
      field('monalisa', d => D.checkPerson(d.by));
      s.date.y = 1525;
      delete s.hints.monalisa;
      field('monalisa', d => D.checkCity(d.city));
      ok(!D.clueRequired(G.DISC.t_pepper) && D.noClueChance(G.DISC.canyon, 'land', 0, 1) === 1, '기존 자연·교역품 발견');
      ok(D.noClueChance(G.DISC.goldengate, 'sea', 0, 1) === 1, '단서 없는 야외 신기루');
      ok(D.clueRequired(G.DISC.kraken) && D.clueRequired(G.DISC.grail), '해상 괴물·성물');
      for (const month of [3, 9]) {
        for (const day of [13, 14, 28, 29]) {
          s.date = { y: 1525, m: month, d: day };
          ok(D.equinoxMet(G.DISC.ds_850) === (day >= 14 && day <= 28), '쿠쿨칸 등장 기간');
        }
      }
      for (const day of [19, 20, 24, 25]) {
        s.date = { y: 1525, m: 12, d: day };
        ok(G.Santa.inWindow() === (day >= 20 && day <= 24), '산타 마을 등장 기간');
      }
      const chance = G.U.chance;
      G.DISCOVERIES = []; // 오로라의 계절·위도 판정만 본다.
      G.U.chance = () => true;
      try {
        for (const month of [3, 4, 9, 10]) {
          s.date = { y: 1525, m: month, d: 1 };
          delete s.discDay;
          ok(!D.checkSea(0, 62).includes(G.DISC.aurora), '오로라 위도 경계');
          ok(D.checkSea(0, 63).includes(G.DISC.aurora) === (month === 3 || month === 10), '오로라 등장 기간');
        }
      } finally { G.U.chance = chance; G.DISCOVERIES = all; }
      // 확정 시도에서 거절된 세계일주는 보상 없이 기억한다. 옛 계약도 증거가 된다.
      let parties = 0;
      G.Fest.begin = async () => { parties++; };
      s.circ = { done: true, from: s.player.home, cum: 360 };
      const home = G.CITY_DATA[s.player.home];
      await G.Sponsor.circumReturn(home);
      ok(s.flags.circAwaitClue && !D.foundByMe('circum') && !parties, '무단서 세계일주 귀환');
      s.contract = { circ: true, disc: 'circum', sponsor: G.SPONSORS[0].id };
      const find = D.find;
      D.find = async d => {
        ok(D.hasHint(d.id), '옛 세계일주 계약 단서 복원');
        s.disc[d.id] = { found: G.U.dateNum(s.date), me: true };
        return true;
      };
      try { await G.Sponsor.circumReturn(home); } finally { D.find = find; }
      ok(!s.flags.circAwaitClue && parties === 1, '단서 확인 후 세계일주 귀환');
      return { 전체: all.length, 단서필수: gated.length, 신기루: mirages.length, 도시신기루: cityMirages.length };
    });
    const visited = await page.evaluate(async () => {
      const C = G.Scenes.city, D = G.Disc;
      let s = G.State.newGame({ name: '건물 방문 검사', nation: 'KR', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35;
      s.date = { y: 1500, m: 1, d: 1 };
      // 대사·연출만 넘긴다. 거리의 출입구, 건물 입장, 발견 기록·증거 지급은 게임 코드를 쓴다.
      G.UI.say = C.say = C.mate = G.Scenes.discoveryReveal = G.Scenes.discoveryCard = G.Scenes.discoveryVoices = async () => {};
      G.Achieve.afterFind = G.Names.offer = async () => {};
      G.UI.choose = async () => null;
      const ok = (value, label) => { if (!value) throw Error(label); };
      const cases = [[14, 'notredame'], [190, 'gyeongbokgung'], [227, 'ds_331'], [139, 'sera']];
      for (const [city, id] of cases) {
        const c = G.CITY_DATA[city], d = G.DISC[id];
        s.loc = { mode: 'city', city, lon: c.lon, lat: c.lat };
        const door = C.buildings(c).find(b => b.discovery === id);
        ok(door && !D.hasHint(id) && !D.hasProof(id), '단서·증거 없는 건물 ' + id);
        ok(!D.checkCity(city).includes(d), '다른 건물에서 발견 ' + id);
        if (D.isBuilding(d)) ok(D.cityBuildings(city).includes(d), '단서 없이 보이는 입구 ' + id);
        if (id === 'sera') ok(!D.needMet(d) && !D.foundByMe('ganden'), '연계 답사 전의 세라 사원');
        C.main();
        if (id === 'notredame') {
          const button = Array.from(document.querySelectorAll('.cmdmenu .items > *')).find(el => el.textContent.includes(door.name));
          ok(button, '파리 건물 목록의 노트르담 대성당');
          button.click();
          for (let i = 0; i < 200 && C.isBusy(); i++) await new Promise(resolve => setTimeout(resolve, 50));
        } else {
          await C.lookAt(id);
        }
        ok(C.current() && C.current().kind === door.kind && D.foundByMe(id), '해당 건물에 들어가 발견 ' + id);
        const count = s.stats.found, proof = D.proofItems(id).length;
        C.main();
        await C.visit(door.kind, door.arg);
        ok(s.stats.found === count && D.proofItems(id).length === proof, '재방문 기록·보상 ' + id);
      }
      ok(!D.foundByMe('ds_456') && !D.foundByMe('ft_hanyang'), '궁 안의 보물·이야기 발견 조건');
      ok(G.Img.pick(G.Img.chain.discovery(G.DISC.gyeongbokgung)) === 'discoveries/gyeongbokgung' &&
        D.hasProof('gyeongbokgung'), '경복궁 그림과 방문 후 받은 답사 기록');
      const beforeLoad = s.stats.found;
      s = G.Game.state = G.State.deserialize(G.State.serialize());
      ok(cases.every(([, id]) => s.disc[id].me) && s.stats.found === beforeLoad, '저장 후 건물 발견 복원');
      const han = G.CITY_DATA[190];
      s.loc = { mode: 'city', city: han.id, lon: han.lon, lat: han.lat };
      C.main();
      await C.visit('palace', 'kr_king');
      ok(s.stats.found === beforeLoad && D.proofItems('gyeongbokgung').length === 1, '불러온 일지에서 경복궁 재방문');
      s.date = { y: 1592, m: 6, d: 8 };
      ok(C.buildings(G.CITY_DATA[190]).some(b => b.site === 'gyeongbokgung'), '피란 전날의 경복궁 입구');
      s.date = { y: 1592, m: 6, d: 9 };
      ok(!C.buildings(G.CITY_DATA[190]).some(b => b.site === 'gyeongbokgung'), '피란 조정에 경복궁 입구가 남음');
      s.date = { y: 1510, m: 1, d: 1 };
      const rome = C.buildings(G.CITY_DATA[33]);
      ok(rome.some(b => b.arg === 'peterworks') && !rome.some(b => b.discovery === 'apostolic'), '재건 중인 성 베드로 대성당');
      return cases.map(x => x[1]);
    });
    const streets = await page.evaluate(async () => {
      const C = G.Scenes.city, D = G.Disc, T = G.Town;
      const s = G.State.newGame({ name: '거리 검사', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35;
      s.date.y = 1500;
      const ok = (value, label) => { if (!value) throw Error(label); };
      const menu = id => [...document.querySelectorAll('.cmdmenu .items > *')].some(el => el.textContent.includes(G.DISC[id].name));
      const mark = id => T.runtime().marks.find(m => m.id === id);
      async function wait(test, label) {
        for (let i = 0; i < 400 && !test(); i++) await new Promise(resolve => setTimeout(resolve, 50));
        ok(test(), label);
      }
      async function open(cityId) {
        G.Game.go('city', { cityId, load: true });
        await wait(() => !C.isBusy() && T.city()?.id === cityId, '거리 준비 ' + cityId);
      }
      await open(33);
      const d = G.DISC.colosseum;
      ok(!D.inTown(d) && !menu(d.id) && !mark(d.id), '단서 없는 콜로세움이 노출됨');
      ok(!T.streetKeys(C.city()).some(k => k.endsWith('/colosseum')), '숨긴 건물 외관 미리 읽기');
      T.hidden(true);
      ok(D.addHint(d.id, 'book:test'), '로마에서 단서 획득');
      C.main();
      await wait(() => menu(d.id) && mark(d.id), '건물에서 나오자마자 거리와 메뉴에 콜로세움 표시');
      const rt = T.runtime(), m = mark(d.id);
      rt.hero.x = m.x + m.cv.width / 2;
      T.update(1 / 30);
      ok(rt.near === m, '건물 앞 살펴보기');
      T.onKey(new KeyboardEvent('keydown', { key: 'ArrowUp', code: 'ArrowUp' }));
      await wait(() => !C.isBusy() && D.foundByMe(d.id), '거리에서 콜로세움 발견');
      await open(33);
      ok(!D.hasHint(d.id) && !menu(d.id) && mark(d.id), '발견 뒤 재방문하면 볼거리만 유지');
      await open(0);
      ok(!T.item('skydoor') && !menu('skydoor') && !mark('skydoor'), '단서 없는 허공의 문');
      await C.visit('skydoor');
      ok(!C.current() && !D.foundByMe('skydoor'), '닫힌 문으로 직접 입장');
      const talk = G.StreetFolk.talk, approach = T.approach;
      try {
        T.approach = async () => {};
        G.StreetFolk.talk = async () => ok(D.addHint('skydoor', 'tavern:street0'), '거리 대화에서 단서 획득');
        await C.chatFolk({ type: 'elder' });
      } finally { G.StreetFolk.talk = talk; T.approach = approach; }
      await wait(() => menu('skydoor') && T.item('skydoor'), '도시를 떠나지 않고 허공의 문 표시');
      ok(!mark('skydoor'), '허공의 문 중복 표시');
      const garden = G.DISC.ds_720, suzhou = G.CITY_DATA[garden.city];
      const gardenDoor = () => C.buildings(suzhou).some(b => b.discovery === garden.id);
      ok(!gardenDoor(), '연계 단서 전 졸정원 입구');
      s.disc.orchid = { found: 15000101, me: true };
      ok(D.finishStudy(garden, garden.chainSource) && gardenDoor(), '연계 조사 후 졸정원 입구');
      return ['콜로세움', '허공의 문', '졸정원'];
    });
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ ...checked, 건물방문: visited, 거리: streets }), '현장 단서 검사 통과, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
