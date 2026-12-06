/* 산타클로스 마을과 성탄 전야의 썰매 여행 (2026-12-05) — node tests/santa_smoke.js   (BROWSER_EXE=크롬 경로)
   ① 자료: 발견물 santa_village(특수 · need circum) · 산타·요정 · 은방울 · 썰매 길 경도 합 −360°
   ② 조건: 철이 아니면 date · 세계일주 전이면 circ · 걸어서 오면 walk · 둘레 밖이면 far — 그때는 일어나지 않는다(알림만)
   ③ 뭍의 하루(runDay)에서 거절 → 둘레 안에 머물면 다시 묻지 않음 → 벗어났다 들어오면 다시 묻는다
   ④ 썰매에 오르면: 발견 · 날짜 +1일 · 은방울 · 피로 0 · 업적 「80일간의 세계일주」(circDays 1) · 선물·울보 셈 · 다시는 일어나지 않음
   콘솔 오류 0. */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let pw; try { pw = require('playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }
const ROOT = path.resolve(__dirname, '..');
const language = process.env.LOGH_SANTA_LANG || (process.env.LOGH_SANTA_EN === '1' ? 'en' : 'ko');
const localized = language !== 'ko';
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const browser = await pw.chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: localized ? { width: 960, height: 540 } : { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(lang => { localStorage.setItem('pu.lang', lang); }, language);
    await page.goto(process.env.LOGH_GAME_URL || pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Santa && G.SantaArt, null, { polling: 100, timeout: 120000 });

    // ---------------------------------------------------------------- ① 자료
    let r = await page.evaluate(() => {
      const d = G.DISC.santa_village, it = G.ITEM.santa_bell, A = G.SantaArt;
      const t = A.tour(G.SANTA_STOPS), span = t.lonSpan(); t.stop();
      return { d: !!d, how: d && d.how, need: d && d.need.join(), cat: d && d.cat, item: !!(it && it.noSell), santa: !!G.HIST_FIG.sc_santa, elf: !!G.HIST_FIG.sc_elf, span, stops: G.SANTA_STOPS.length };
    });
    ok(r.d && r.how === 'special' && r.need === 'circum' && r.cat === 'people', '발견물 「산타클로스 마을」 — 특수 입수 · 세계일주 항로를 찾아야 열림');
    ok(r.item && r.santa && r.elf, '은방울(팔 수 없음) · 산타 · 요정');
    ok(Math.abs(r.span + 360) < 1e-6, '썰매 길 ' + r.stops + '곳 — 이어 붙인 경도 합 ' + r.span.toFixed(1) + '° (서쪽으로 한 바퀴)');

    // ---------------------------------------------------------------- 준비: 스톡홀름에서 말 탄 탐험대
    r = await page.evaluate(async localized => {
      await G.Game.ensureGeo();
      const UI = G.UI;
      window.__said = []; window.__ask = []; window.__confirm = [];
      const checked = new Set(), missing = new Set(), labels = new Set(), awards = [];
      function check(...lines) {
        if (!localized) return;
        for (const line of lines) {
          if (typeof line !== 'string' || !/[가-힣]/.test(line)) continue;
          checked.add(line);
          if (/[가-힣⟦⟧]/.test(G.I18N.tx(line))) missing.add(line);
        }
      }
      const realConfirm = UI.confirm;
      window.__santaLocalization = { checked, missing, labels, awards };
      if (localized) {
        G.BALANCE.santa.flyMs = 5;
        const fillText = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
          if (/^(⟡ |(?:Gifts|선물|礼物|禮物|贈り物)\s*\d+\s*·)/.test(text)) labels.add(text);
          return fillText.call(this, text, ...args);
        };
        const showPic = G.FamEv.showPic;
        G.FamEv.showPic = options => { check(options.title); return showPic(options); };
        const log = G.State.log;
        G.State.log = (text, ...args) => {
          if (text.startsWith('성탄 전야,')) check(text);
          return log(text, ...args);
        };
      }
      UI.say = async (t, o) => { window.__said.push(((o && o.name) ? o.name + ': ' : '') + t); check(t, o?.name); };
      UI.alert = async () => {};
      UI.toast = t => {
        window.__said.push('[알림] ' + t);
        if (/산타 마을|은방울|하룻밤의 세계일주|하늘의 뱃길|순이의 꽃신|항해 업적 달성 · 80일간의 세계일주/.test(t)) check(t);
      };
      UI.fade = async fn => { await fn(); };
      UI.confirm = async (text, yes, no) => {
        check(text, yes, no);
        if (localized && window.__confirm[0] === false) {
          window.__confirm.shift();
          return realConfirm(text, yes, no);
        }
        return window.__confirm.length ? window.__confirm.shift() : true;
      };
      setInterval(() => {
        const award = document.querySelector('.modal-back .achv-pop');
        if (localized && award && !awards.includes(award.innerText)) awards.push(award.innerText);
        document.querySelectorAll('.modal-back .win button').forEach(bt => {
          if (['좋다', '확인', '닫기'].some(word => [word, G.I18N.tx(word)].includes(bt.textContent.trim()))) bt.click();
        });
      }, 300);   // 업적 창 「좋다」
      G.Scenes.discoveryCard = async () => {}; G.Scenes.discoveryReveal = async () => {};   // 발견 카드는 누를 때까지 기다린다 — 시험에서는 건너뛴다
      UI.ask = async (t, o) => {
        check(t, ...o.map(x => x.label));
        if (localized) await new Promise(requestAnimationFrame);
        const want = window.__ask.shift(), hit = o.find(x => x.value === want);
        return (hit || o[0]).value;
      };
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 3; });
      const s = G.Game.state = G.State.newGame({ name: localized ? 'Casey' : '시험 제독', nation: 'PT', job: 'adventurer', age: 30, birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.date = { y: 1600, m: 12, d: 21 }; s.settings.res = 0.35; s.player.born.y = 1570; if (s.life) delete s.life.end;
      s.loc = { mode: 'city', city: 64, lon: G.CITY_DATA[64].lon, lat: G.CITY_DATA[64].lat };
      G.Game.go('land', { from: 64, mount: { id: 'horse', n: 30 } });
      await new Promise(res => setTimeout(res, 300));
      const v = G.BALANCE.santa.village;
      return { scene: G.Game.sceneName, mode: s.loc.mode, mount: s.loc.mount && s.loc.mount.id, terr: G.Geo.terrain(v[0], v[1]), avail: G.Disc.available(G.DISC.santa_village) };
    }, localized);
    ok(r.scene === 'land' && r.mode === 'land' && r.mount === 'horse', '스톡홀름 성문에서 말 30필 탐험대 출발');
    ok(!!r.terr && r.terr !== 'sea', '산타 마을 자리는 뭍 (' + r.terr + ')');
    ok(r.avail === false, '세계일주 전에는 소문도 돌지 않는다');

    // ---------------------------------------------------------------- ② 조건
    r = await page.evaluate(async localized => {
      const s = G.Game.state, v = G.BALANCE.santa.village, SA = G.Santa, out = {};
      out.far = SA.why(v[0] + 5, v[1]);
      out.circ = SA.why(v[0], v[1]);
      if (localized) await SA.onLand(v[0], v[1], { stop() {} });
      s.disc.circum = { found: 15221006, me: true, evidence: true };
      out.avail = G.Disc.available(G.DISC.santa_village);
      s.date = { y: 1600, m: 11, d: 30 }; out.date = SA.why(v[0], v[1]);
      if (localized) await SA.onLand(v[0], v[1], { stop() {} });
      s.date = { y: 1600, m: 12, d: 25 }; out.date25 = SA.why(v[0], v[1]);
      s.date = { y: 1600, m: 12, d: 20 }; out.d20 = SA.why(v[0], v[1]);
      const mt = s.loc.mount; s.loc.mount = { id: 'walk', n: 0 }; out.walk = SA.why(v[0], v[1]);
      window.__said = [];
      await SA.onLand(v[0], v[1], { stop() {} });   // 걸어서 — 요정이 알려 준다, 사건은 없다
      out.walkHint = window.__said.some(t => /탈것에 올라탄 손님만/.test(t)); out.trip0 = !!(s.santa && s.santa.trip); out.met0 = !!(s.santa && s.santa.met);
      s.loc.mount = mt; out.ok = SA.why(v[0], v[1]);
      SA.onLand(v[0] + 5, v[1], { stop() {} });   // 둘레 밖으로 한 번 (들어올 때 다시 묻기 위해)
      return out;
    }, localized);
    ok(r.far === 'far' && r.circ === 'circ', '둘레 밖이면 far · 세계일주 전이면 circ');
    ok(r.avail === true, '세계일주 항로를 찾으면 소문이 돈다');
    ok(r.date === 'date' && r.date25 === 'date' && r.d20 === null, '12월 20일~24일에만 (11/30·12/25는 아님)');
    ok(r.walk === 'walk' && r.walkHint && !r.trip0 && !r.met0, '걸어서 오면 요정이 알려 줄 뿐 사건은 없다');
    ok(r.ok === null, '말을 타고 오면 일어난다');

    // ---------------------------------------------------------------- ③ 뭍의 하루에서 거절 → 다시 묻기
    const decline = page.evaluate(async () => {
      const s = G.Game.state, v = G.BALANCE.santa.village, L = G.Scenes.land, out = {};
      s.loc.lon = v[0] + 0.2; s.loc.lat = v[1] + 0.1;
      window.__confirm = [false]; window.__said = [];
      const rd = L.runDay(); const tm = await Promise.race([rd.then(() => 'done'), new Promise(res => setTimeout(() => res('timeout'), 60000))]);
      if (tm === 'timeout') return { hang: true, said: window.__said.slice(-8), modals: [...document.querySelectorAll('.modal-back')].map(m => m.innerText.slice(0, 200)) };
      out.met = !!s.santa.met; out.declined = s.santa.declined; out.found = G.Disc.foundByMe('santa_village');
      out.list = window.__said.some(t => /우는 아이에게는 선물을 안 준다/.test(t));
      out.date1 = s.date.d;
      window.__said = [];
      await L.runDay();   // 둘레 안에 머문 다음 날 — 다시 묻지 않는다
      out.again = window.__said.some(t => /산타클로스: /.test(t));
      out.date2 = s.date.d;
      return out;
    });
    // 실제 선택창 검사에서 먼저 실패해도, 창이 닫힌 뒤 실행 중인 항해가 진단을 가리지 않게 한다.
    decline.catch(() => {});
    if (localized) {
      const [boardLabel, laterLabel] = await page.evaluate(() => ['썰매에 오른다', '다음에'].map(text => G.I18N.tx(text)));
      const dialog = page.locator('.modal-back .win').filter({ has: page.getByRole('button', { name: boardLabel, exact: true }) });
      const board = dialog.getByRole('button', { name: boardLabel, exact: true });
      await board.waitFor();
      const body = await dialog.innerText();
      ok(!/[가-힣]/.test(body), '960×540 썰매 초대 창 ' + language + (/[가-힣]/.test(body) ? ' · ' + body : ''));
      await dialog.getByRole('button', { name: laterLabel, exact: true }).click();
    }
    r = await decline;
    if (r.hang) { console.log(JSON.stringify(r, null, 1)); throw new Error('runDay 멈춤'); }
    ok(r.met && r.found && r.list, '마을이 모습을 드러내 발견 — 산타: 「우는 아이가 너무 많아…」');
    ok(r.declined === 1600 && !r.again, '거절하면 둘레 안에 머무는 동안 다시 묻지 않는다');

    r = await page.evaluate(async () => {
      const s = G.Game.state, v = G.BALANCE.santa.village, SA = G.Santa, out = {};
      await SA.onLand(v[0] + 5, v[1], { stop() {} });   // 벗어났다가
      s.fleet.fatigue = 60;
      const before = { d: s.date.d, m: s.date.m, fameEx: s.player.fame, achv: G.Achieve.done('around_world_80') };
      window.__ask = ['take', 'comfort']; window.__confirm = [true]; window.__said = [];
      let stops = []; const fly0 = G.SantaArt.tour;
      const t0 = Date.now();
      const run = SA.onLand(v[0], v[1], { stop() {} });   // 다시 들어오면 묻는다 — 이번엔 오른다
      const tm = await Promise.race([run.then(x => ({ x })), new Promise(res => setTimeout(() => res(null), 120000))]);
      if (!tm) return { hang: true, said: window.__said.slice(-8), modals: [...document.querySelectorAll('.modal-back')].map(m => m.innerText.slice(0, 200)) };
      out.ran = tm.x;
      out.ms = Date.now() - t0;
      out.before = before;
      out.after = { d: s.date.d, m: s.date.m, fat: s.fleet.fatigue, achv: G.Achieve.done('around_world_80'), circDays: s.player.voyageAchievements.circDays };
      out.bell = s.player.items.some(it => it.id === 'santa_bell');
      out.b = Object.assign({}, s.santa);
      out.reinsLine = window.__said.some(t => /이런 고삐질은 처음/.test(t));
      out.hanyang = window.__said.some(t => /울음이 그쳤으니/.test(t));
      out.back = window.__said.some(t => /해가 한 번 뜨는 사이에 세상을 한 바퀴/.test(t));
      out.log = (s.log || []).some(x => /산타클로스의 썰매/.test(x.text || x.t || x));
      out.achvLine = window.__said.some(t => /팔십 일이 아니라 하룻밤/.test(t)); out.achvEvRestored = /모항의 등대/.test(G.ACHV_EVENTS.around_world_80.n[0]);
      out.why = SA.why(v[0], v[1]);
      s.date = { y: 1601, m: 12, d: 22 }; out.why2 = SA.why(v[0], v[1]);
      return out;
    });
    if (r.hang) { console.log(JSON.stringify(r, null, 1)); throw new Error('썰매 여행 멈춤'); }
    ok(r.ran, '둘레를 벗어났다 다시 들어오니 다시 묻고 — 썰매에 오른다 (' + (r.ms / 1000).toFixed(1) + '초)');
    ok(r.reinsLine && r.b.reins === 'nav', '항해 솜씨 3으로 고삐를 잡아 매끄럽게');
    ok(r.hanyang && r.b.hanyang === 'comfort', '한양의 우는 아이를 달래 선물');
    ok(r.back, '성탄 아침, 라플란드로 돌아왔다');
    ok(r.after.d === r.before.d + 1 && r.after.m === 12, '하루가 지났다 (12월 ' + r.before.d + '일 → ' + r.after.d + '일)');
    ok(r.after.fat === 0, '탐험대 피로 0 — 요정들이 돌봐 줌');
    ok(r.bell, '「순록 썰매의 은방울」');
    ok(!r.before.achv && r.after.achv && r.after.circDays === 1, '업적 「80일간의 세계일주」 — 하루 만의 세계일주 (circDays 1)');
    ok(r.achvLine && r.achvEvRestored, '업적 장면은 썰매 이야기로 (끝나면 원래 대사로 되돌림)');
    ok(r.log, '항해 일지에 남는다');
    ok(r.b.gifts >= 10 && r.b.tears >= 2, '선물 ' + r.b.gifts + ' · 울보 ' + r.b.tears);
    ok(r.why === 'done' && r.why2 === 'done', '여행은 한 판에 한 번 — 다음 해에도 다시 일어나지 않는다');

    if (localized) {
      const audit = await page.evaluate(async () => {
        const s = G.Game.state, SA = G.Santa, v = G.BALANCE.santa.village;
        const { checked, missing, labels, awards } = window.__santaLocalization;
        const stops = G.SANTA_STOPS.map(stop => G.I18N.tx(stop[0]));
        await SA.onLand(v[0], v[1], { stop() {} });   // 다시 온 뒤 마을 불빛 알림
        s.player.kids = [
          { name: 'Mary', sex: 'f', born: { y: 1592, m: 2, d: 1 } },
          { name: 'Cem', sex: 'm', born: { y: 1595, m: 4, d: 30 } }
        ];
        const skillBest = G.R.skillBest, addItem = G.R.addItem;
        const branches = [];
        try {
          for (const [nav, answer, hanyang, full] of [[0, 'take', 'secret', true], [3, 'santa', 'pass', false]]) {
            s.date = { y: 1601, m: 12, d: 21 };
            s.santa = { met: 16001221, hint: {} };
            G.R.skillBest = id => id === 'nav' ? { lv: nav } : skillBest(id);
            G.R.addItem = full ? () => false : addItem;
            window.__ask = [answer, hanyang];
            window.__confirm = [true];
            await SA.run();
            branches.push([s.santa.reins, s.santa.hanyang, !!s.santa.bellLeft]);
          }
        } finally {
          G.R.skillBest = skillBest;
          G.R.addItem = addItem;
        }
        const d = G.DISC.santa_village, item = G.ITEM.santa_bell;
        const content = [d.name, d.desc, d.hint, G.DISC_NAMES[d.id].clue, item.name, item.desc];
        for (const key of ['sc_santa', 'sc_elf']) {
          const { name, title, look } = G.HIST_FIG[key];
          content.push(name, title, look);
        }
        const data = content.map(text => G.I18N.tx(text));
        return { count: checked.size, missing: [...missing], labels: [...labels], stops, branches, data, awards,
          hanyang: G.N('한양'), title: G.N('80일간의 세계일주') };
      });
      ok(JSON.stringify(audit.branches) === '[["loop","secret",true],["santa","pass",false]]', '공중제비·산타에게 고삐 맡기기·한양의 두 선택과 소지품이 찼을 때');
      ok(audit.count >= 70 && !audit.missing.length, '사건 ' + language + ' 문구 ' + audit.count + '개 · 누락 ' + JSON.stringify(audit.missing));
      ok(audit.data.every(text => text && !/[가-힣⟦⟧]/.test(text)), '마을·은방울·인물 두 명의 사전 자료 · ' + JSON.stringify(audit.data.filter(text => /[가-힣]/.test(text))));
      ok(audit.labels.includes('⟡ ' + audit.hanyang) && audit.labels.some(text => /^(?:Gifts|礼物|禮物|贈り物)\s*\d+\s*·.+\d+$/.test(text)) &&
        [...audit.stops, ...audit.labels].every(text => !/[가-힣]/.test(text)), '썰매 해도의 지명·선물 집계 · ' + JSON.stringify([...audit.stops, ...audit.labels]));
      ok(audit.awards.some(text => text.includes(audit.title)) &&
        audit.awards.every(text => !/[가-힣]/.test(text)), '실제 업적 창의 제목·조건·보상 · ' + JSON.stringify(audit.awards));
    }

    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 5).join(' | ') : ''));
  } finally { await browser.close(); }
})().catch(e => { console.error('✗ ' + e.message); process.exit(1); });
