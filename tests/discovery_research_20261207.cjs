/* 로컬 파일판에서 연계 발견의 잠금, 도서관 대조, 현장 조사, 옛 일지를 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.fulfill({ body: '', contentType: 'text/css' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const nativeFrame = requestAnimationFrame.bind(window);
      requestAnimationFrame = cb => cb.name === 'loop' ? 0 : nativeFrame(cb);
    });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title', null, { polling: 100, timeout: 120000 });
    const firstTarget = await page.evaluate(async () => {
      G.Scenes.title.exit();
      await G.Loader.hide();
      G.UI.clearScreen();
      await G.Game.ensureGeo();
      G.State.newGame({ name: '연계 발견 확인', nation: 'KR', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 70, int: 70, mar: 70, cha: 70 }, sk: {}, lg: [], diff: 'normal' });
      const s = G.Game.state, c = G.CITY_DATA[227], D = G.Disc;
      s.loc = { city: c.id, mode: 'city', lon: c.lon, lat: c.lat, heading: 0 };
      s.flags.relicTip = 1;
      // 발견 카드와 대사는 건너뛰고, 도서관에서 기록을 고르는 창은 직접 누른다.
      G.UI.say = G.Scenes.city.say = G.Scenes.city.mate = async () => {};
      G.Scenes.discoveryReveal = G.Scenes.discoveryCard = G.Scenes.discoveryVoices = async () => {};
      G.Scenes.city.news = G.Achieve.afterFind = G.Names.offer = async () => {};
      G.TombDuel.pending = () => false;
      G.Game.refreshHud = () => {};
      const ok = (value, label) => { if (!value) throw Error(label); };
      const lb = G.Scenes.city.B.library;
      ok(!lb.menu(c).some(entry => entry.label === '발견 기록 대조'), '빈 대조 메뉴');
      ok(!G.Scenes.city.B.tavern.menu(c).some(entry => entry && entry.label === '탐험 단서를 수소문한다'), '빈 술집 수소문 메뉴');
      const seen = new Set();
      // 원작 초반 항해 기록과 대조한 항목은 새 그룹의 후속 고리로 잠그지 않는다.
      const preserved = new Set(('abusimbel agamemnon alhambra ankh aurora capegood carnac colosseum crocodile delphi djenne ds_747 ' +
        'excalibur giralda giza grail hippo ifehead jeronimos kings knossos luxor mandrill minotaur montstmichel mycenae nessie ' +
        'ostrich pamukkale papyrus parthenon petra poitiers polarbear porcupine pyramid rosetta rusch saintsernin santiago ' +
        'sphinx startower stmartintours stonehenge t_ambergris t_ivory thebes troll troy warthog welwitschia').split(' '));
      for (const chain of G.RESEARCH_CHAINS) {
        const ids = chain.root.concat(chain.ids);
        ok(chain.regional ? ids.length >= 2 && ids.length <= 4 : ids.length >= 3 && ids.length <= 10, '그룹 발견물 수 ' + chain.name);
        ids.forEach(id => { ok(!seen.has(id), '그룹 간 중복 ' + id); seen.add(id); });
        for (const [index, id] of chain.ids.entries()) {
          const d = G.DISC[id];
          if (chain.regional) {
            ok(!preserved.has(id) && !D.isFuture(d), '초반·신기루 발견 보존 ' + id);
            ok(D.regName(d) === D.regName(G.DISC[ids[0]]), '답사의 지역 일치 ' + id);
            s.disc[ids[index]] = { rival: '경쟁자', found: 14800101 };
            ok(!D.chainUnlocked(d), '경쟁자 발표로 현장 개방 ' + id);
            delete s.disc[ids[index]];
          }
          ok(d.need.length === 1 && d.need[0] === ids[index], '앞 고리 연결 ' + id);
          ok(!D.available(d) && !D.needMet(d), '처음부터 잠김 ' + id);
          ok(!D.hintText(d) && !D.studyReady(d), '잠긴 단서 내용 숨김 ' + id);
          for (const source of ['contract:1', 'tavern:1', 'book:test', 'relic:test', 'chain:' + d.need[0]]) {
            ok(!D.addHint(id, source), '선행 발견 전 단서 차단 ' + source + ' ' + id);
          }
          ok(!await D.find(d, d.how), '직접 발견 차단 ' + id);
          if (d.how === 'land') ok(!D.checkLand(d.lon, d.lat, { search: true }).hits.includes(d), '육상 통과 ' + id);
          if (d.how === 'sea') ok(!D.checkSea(d.lon, d.lat, { search: true }).includes(d), '해상 탐색 ' + id);
        }
      }
      const hw = G.DISC.hwangnyong;
      s.disc.muyeol = { found: 14800101, rival: '경쟁자' };
      ok(!D.studyReady(hw), '경쟁자 발표로 열림');
      s.hints[hw.id] = { src: 'book:old', d: 14800101 };
      s.marks = { hwangnyong: { t: 0, mode: 'rumor' } };
      ok(!D.hasHint(hw.id) && !D.hintLv(hw.id) && !D.hintText(hw) && !G.Explore.markers(hw.lon, hw.lat, 'sea').some(m => m.d === hw), '이전 일지 단서와 표식도 잠김');
      G.Info.open('hints');
      ok(!document.querySelector('[data-hid="hwangnyong"]'), '수첩에 잠긴 단서 숨김');
      document.querySelector('[data-tab="hints"] .x').click();
      delete s.hints[hw.id];
      delete s.disc.muyeol;
      ok(!await D.find(G.DISC.muyeol, 'land'), '현장 단서 없이 첫 무덤 발견');
      ok(D.addHint('muyeol', 'contract:test'), '첫 무덤의 계약 단서');
      await D.find(G.DISC.muyeol, 'land');
      ok(D.hasHint(hw.id) && D.studyReady(hw) && !D.needMet(hw) && D.hintText(hw).includes('발견 기록 대조'), '앞선 발견으로 실마리만 열림');
      await G.Scenes.city.lookAt(hw.id);
      ok(!D.foundByMe(hw.id) && !D.hasHint('munmu'), '도시에서 바로 발견');
      window.studyStart = s.day;
      window.studyDone = lb.menu(c).find(entry => entry.label === '발견 기록 대조').onClick();
      return hw.name;
    });
    await page.locator('.choices .choice').filter({ hasText: firstTarget }).click();
    const seaTarget = await page.evaluate(async () => {
      await window.studyDone;
      const D = G.Disc, hw = G.DISC.hwangnyong, mm = G.DISC.munmu;
      let s = G.Game.state;
      const ok = (value, label) => { if (!value) throw Error(label); };
      ok(s.day === window.studyStart + G.BALANCE.chainStudyDays, '대조에 걸린 날');
      ok(D.studied(hw) && D.needMet(hw) && !D.foundByMe(hw.id), '대조 후 현장 단서만 확인');
      s = G.Game.state = G.State.deserialize(G.State.serialize());
      ok(D.studied(hw) && D.needMet(hw) && !D.studyReady(hw), '대조 상태 저장 복원');
      await G.Scenes.city.lookAt(hw.id);
      ok(D.foundByMe(hw.id) && D.studyReady(mm), '거리에서 황룡사 터 발견');
      ok(!D.checkSea(mm.lon, mm.lat, { search: true }).includes(mm), '두 번째 고리도 대조 전에 잠김');
      ok(!D.finishStudy(mm, 'library'), '술집 단서의 도서관 우회 차단');
      const c = G.CITY_DATA[227];
      window.studyStart = s.day;
      window.studyDone = G.Scenes.city.B.tavern.menu(c).find(entry => entry && entry.label === '탐험 단서를 수소문한다').onClick();
      return mm.name;
    });
    await page.locator('.choices .choice').filter({ hasText: seaTarget }).click();
    const result = await page.evaluate(async () => {
      await window.studyDone;
      const D = G.Disc, mm = G.DISC.munmu;
      let s = G.Game.state;
      const ok = (value, label) => { if (!value) throw Error(label); };
      ok(D.studied(mm) && s.day === window.studyStart + G.BALANCE.chainStudyDays, '술집에서 하루를 들여 단서 확인');
      ok(!D.checkSea(mm.lon, mm.lat).includes(mm), '일반 항해로 해상 고리를 지나침');
      delete s.discDay;
      ok(D.checkSea(mm.lon, mm.lat, { search: true }).includes(mm), '배를 세워 해상 탐색');
      await D.find(mm, 'sea');
      ok(D.foundByMe(mm.id), '해상 발견 기록');

      // 이미 불국사를 찾았지만 후속 단서가 없는 옛 일지를 복원한다.
      s.disc.bulguksa = { me: true, found: 14800101 };
      s = G.Game.state = G.State.deserialize(G.State.serialize());
      const sk = G.DISC.seokguram;
      ok(D.studyReady(sk) && !D.hasHint(sk.id), '옛 일지에 열린 대조');
      ok(G.Achieve.daily().some(m => m.text.includes(sk.name) && m.text.includes('발견 기록 대조')), '옛 일지에 실마리 보충');
      ok(D.finishStudy(sk, 'library'), '석굴암 대조');
      delete s.discDay;
      ok(D.checkLand(sk.lon, sk.lat).hits.includes(sk), '대조 후 토함산 탐색');
      await D.find(sk, 'land');
      ok(D.foundByMe(sk.id) && !D.studyReady(sk), '완료 기록 및 재대조 방지');
      ok(G.CHAINS.length === 11 && G.RESEARCH_CHAINS.filter(ch => !ch.regional).length === 40 &&
        G.RESEARCH_CHAINS.filter(ch => ch.regional).length === 200, '전설 업적과 기존·신규 연계 자료');
      const legendaryDone = G.Achieve.chainsDone().length;
      const shelf = document.createElement('div');
      G.Achieve.page(shelf);
      ok(shelf.querySelectorAll('.ch-row').length === 11, '업적 탭의 사슬 수');
      G.Info.open('hints');
      ok(document.querySelector('.research-routes').textContent.includes('1 / 240그룹 완료'), '단서 탭의 연계 진행');
      document.querySelector('[data-tab="hints"] .x').click();
      s.date = { y: 1699, m: 5, d: 1 };
      G.DiscMove.apply(); // 날짜를 건너뛴 만큼 허물어진 건물과 옮겨 간 유물의 현재 자리도 맞춘다.
      // 지역 답사에 포함된 동물 인사와 주민 영입 창은 건너뛰고 실제 발견·증거 기록을 검사한다.
      G.Banter.play = G.FolkJoin.afterFind = G.Disc.takeRelic = async () => {};
      // 시와의 현장 발견이 백사막의 실마리를 준다. 술집에서 확인하기 전에는 그 자리에 가도 못 찾는다.
      const oasis = G.DISC.siwa, desert = G.DISC.whitedesert;
      ok(await D.find(oasis, 'land') && D.hasHint(desert.id), '오아시스 조사로 백사막 실마리');
      ok(!D.checkLand(desert.lon, desert.lat, { search: true }).hits.includes(desert), '수소문 전 백사막');
      ok(D.finishStudy(desert, 'tavern'), '백사막의 현장 단서 확인');
      delete s.discDay;
      ok(D.checkLand(desert.lon, desert.lat, { search: true }).hits.includes(desert) && await D.find(desert, 'land'), '현장에서 백사막 발견');
      delete s.disc[oasis.id]; // 옛 일지에는 뒤쪽 발견만 기록돼 있을 수도 있다.
      s = G.Game.state = G.State.deserialize(G.State.serialize());
      ok(D.foundByMe(desert.id) && !await D.find(desert, 'land'), '옛 단독 발견 유지와 중복 보상 차단');
      for (const chain of G.RESEARCH_CHAINS) {
        chain.root.forEach(id => { s.disc[id] = { me: true, found: 14800101 }; });
        for (const id of chain.ids) {
          const d = G.DISC[id];
          if (D.foundByMe(id)) continue;
          ok(D.finishStudy(d, d.chainSource), '단서 확인 ' + id);
          if (id === 'constbaths') ok(D.hintText(d) === d.hint && d.hint.includes('광장'), '허물어진 로마 욕장의 현장 단서');
          s.player.items = [];
          if (d.wreck) {
            // 난파선은 현장 단서와 소문을 갖고 그 바다에서 인양할 때 발견한다.
            const port = s.loc;
            s.loc = { mode: 'sea', lon: d.lon, lat: d.lat };
            (s.disc[id] || (s.disc[id] = {})).wreckRumor = true;
            try { await D.find(d, 'wreckFishing'); } finally { s.loc = port; }
          } else {
            await D.find(d, 'special');
          }
          ok(D.foundByMe(id), '발견 기록 ' + id);
        }
      }
      ok(G.Achieve.chainsDone().length === legendaryDone, '연계 완성이 전설 업적에 합산됨');
      return G.RESEARCH_CHAINS.map(chain => chain.root.length + chain.ids.length);
    });
    assert.equal(result.length, 240);
    assert.equal(Math.max(...result), 10);
    await page.goto(pathToFileURL(path.join(root, 'catalog.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    assert.equal(await page.evaluate(() => G.RESEARCH_CHAINS.filter(ch => ch.regional &&
      ch.ids.every((id, i) => G.DISC[id].need[0] === (i ? ch.ids[i - 1] : ch.root[0]))).length), 200);
    assert.match(await page.evaluate(() => G.frontierText(G.DISC.seokguram)), /불국사 발견 → 도서관에서 기록 대조 → 현장 조사/);
    assert.deepEqual(errors, []);
    console.log('PASS: 연계 발견 ' + result.length + '그룹, 발견물 ' + result.reduce((sum, n) => sum + n, 0) + '개, 도서관·술집·현장 조사, 옛 일지, 업적 분리, 콘솔 오류 0');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
