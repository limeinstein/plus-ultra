/* 항구 발표, 후원자 계약, 지팡그와 전설 세 곳의 보고 규칙을 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ body: '', contentType: 'text/css' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    await page.evaluate(async () => {
      const ok = (condition, label) => { if (!condition) throw Error(label); };
      G.Scenes.title.exit(); await G.Loader.hide(); G.UI.clearScreen(); await G.Game.ensureGeo();
      let s = G.State.newGame({ name: '보고 검사', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, int: 70, mar: 60, cha: 80 }, sk: { survey: 3 }, lg: G.LANGS.map(() => 3), diff: 'normal' });
      const D = G.Disc, SP = G.Sponsor, UI = G.UI, city = G.CITY_DATA[s.player.home], H = G.Scenes.city.B.harbor;
      const sp = G.SPONSOR.pt_king, target = G.DISC.zipang, legends = ['herc_cave', 'kumari', 'lemuria'];
      const routes = G.DISCOVERIES.filter(D.requiresReportContract);
      ok(routes.length === 91 && routes.includes(target) && !G.INTERESTS.myth.has(target), '지리·항로 91종과 지팡그 분류');
      ok(legends.every(id => G.INTERESTS.myth.has(G.DISC[id]) && !D.requiresReportContract(G.DISC[id])), '전설 3종 보존');
      s.player.fame = 25000; s.settings.pitch = false; SP.rel(sp.id).trust = 90;
      s.disc = {}; s.hints = {}; s.loc.via = 'land';
      routes.forEach(d => { s.disc[d.id] = { me: true, found: 14800501, grade: 'chart' }; });
      s.player.items.push({ id: 'evidence', kind: 'evidence', evidence: true, name: target.evidence, disc: target.id });
      const before = JSON.stringify([s.disc, s.player.items, s.player.gold, s.player.fame]);
      ok(routes.every(d => D.announce(d.id) === 0) && !D.freeReports().length, '지리 전체의 항구 발표 차단');
      ok(H.menu(city).find(x => x && x.label === '발표').dim, '항구 발표 단추 비활성');
      await SP.lateReport(sp, target, 1);
      await SP.lateReport(sp, target, 1, { batch: true });
      ok(!SP.batchCandidates(sp).length && JSON.stringify([s.disc, s.player.items, s.player.gold, s.player.fame]) === before, '무계약 보고와 증거·보상 변경 차단');
      // 세 전설과 항로가 함께 들어 있는 예전 선택을 다시 받아도 대상 항로와 계약을 보존한다.
      s.contract = { sponsor: sp.id, disc: target.id, due: 14810501, reward: 100 };
      UI.confirm = async () => { throw Error('항로 계약을 깨는 확인창'); };
      ok((await H.announceSelected(city, [target.id])).count === 0, '단독 항로 발표 차단');
      legends.forEach(id => { s.disc[id] = { me: true, found: 14800501 }; });
      ok(H.menu(city).find(x => x && x.label === '발표').sub === '3건', '항구 메뉴의 발표 가능 건수');
      const picking = H.pickAnnouncements([target, ...legends.map(id => G.DISC[id])]);
      ok(!document.querySelector('input[data-disc="zipang"]'), '발표 선택창에서 항로 제외');
      Array.from(document.querySelectorAll('.foot button')).find(b => b.textContent.includes('전부 발표')).click();
      const selected = await picking;
      ok(selected.join() === legends.join(), '전부 발표에서 세 전설만 선택');
      UI.alert = UI.say = async () => {}; UI.toast = () => {};
      G.Names.onReport = G.Fest.begin = G.Outcome.show = async () => {};
      const result = await H.announceSelected(city, [target.id, ...selected]);
      ok(result.count === 3 && legends.every(id => s.disc[id].announced) && !s.disc.zipang.announced && s.contract.disc === target.id && D.hasProof(target.id), '혼합 일괄 발표 후 계약과 해도 보존');
      // 기존 일지에서 미보고 지팡그를 다시 열고 실제 모험 제안과 계약 보고를 진행한다.
      s.contract = null;
      s = G.Game.state = G.State.deserialize(G.State.serialize());
      UI.choose = async (_title, rows) => {
        const row = rows.find(x => x.label.includes(target.name) && x.label.includes('발견 보고 계약'));
        ok(row && !rows.some(x => x.label.includes('한꺼번에 보고')), '미보고 항로의 계약 제안');
        return row.value;
      };
      UI.ask = async (_text, opts) => opts.find(o => o.value === 'ok')?.value ?? opts[0].value;
      await SP.propose(sp);
      ok(s.contract?.disc === target.id && s.contract.sponsor === sp.id && !s.disc.zipang.reported, '이미 찾은 지팡그로 계약 성립');
      await SP.report(G.SPONSORS.find(other => other.id !== sp.id && SP.present(other)));
      ok(s.contract?.sponsor === sp.id && !s.disc.zipang.reported, '다른 후원자에게 보고 차단');
      await SP.report(sp);
      ok(!s.contract && s.disc.zipang.reported === sp.id && !D.unreported().includes(target), '계약한 후원자에게 보고 완료');
      const gold = s.player.gold;
      await SP.report(sp);
      ok(s.player.gold === gold && !D.announce(target.id), '보고 보상 중복 차단');
    });
    assert.deepEqual(errors, []);
    console.log('통과 — 지리·항로 91종, 전설 3종, 항구 단독·전부 발표, 옛 일지의 계약 제안·보고, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
