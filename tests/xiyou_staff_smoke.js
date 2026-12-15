/* 서유기 뒷이야기 — 용궁의 여의봉 · 롱기누스의 창 / 엑스칼리버 77 / 관우의 청룡언월도 ×3 / 유비의 부관 특기 (2026-12-15)
   node tests/xiyou_staff_smoke.js   (BROWSER_EXE=크롬 경로) */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
let fail = 0;
function ok(v, msg) { console.log((v ? '  ✓ ' : '  ✗ ') + msg); if (!v) fail++; }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined), args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(((process.env.WEB_BASE && new URL('index.html', process.env.WEB_BASE).href) || pathToFileURL(path.join(ROOT, 'index.html')).href), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Fishing && G.XiYou, null, { timeout: 90000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const XY = G.XiYou, K = G.BALANCE.xiyou.staff, F = G.Fishing, R = G.R, U = G.U, out = {}, said = [], asks = [], toasts = [];
      let picks = [];
      G.UI.say = async (t, w) => { said.push(((w && w.name) || '') + '|' + t); };
      G.UI.ask = async (q, opts) => { asks.push(q); const want = picks.shift(); const o = opts.find(x => x.value == want && !x.dis) || opts[opts.length - 1]; return o.value; };
      G.UI.toast = t => { toasts.push(String(t)); };
      G.UI.confirm = async () => true;
      G.UI.alert = async () => {};
      G.UI.fade = async fn => { if (fn) await fn(); };
      G.Scenes.discoveryCard = async () => {}; G.Scenes.discoveryReveal = async () => {}; G.Scenes.discoveryVoices = async () => {};
      const FOUR = ['xy_misu', 'xy_yukino', 'xy_mungun', 'xy_naing'];
      const mid = [(K.box[0] + K.box[1]) / 2, (K.box[2] + K.box[3]) / 2];
      function fresh(mates) {
        const s0 = {}; G.SKILLS.forEach(x => { s0[x.id] = 0; });
        G.Game.state = G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: s0, lg: G.LANGS.map((_, i) => i === 1 ? 3 : 0), diff: 'normal' });
        const s = G.Game.state; s.date = { y: 1640, m: 3, d: 1 }; s.player.gold = 10000; s.player.items = []; s.fleet.food = 80; s.fleet.water = 60;
        s.mates = (mates || FOUR).map(id => ({ id, role: 'none', loyal: 90 }));
        s.xiyou = { step: 6, how: {} };
        said.length = 0; asks.length = 0; toasts.length = 0; picks = [];
        return s;
      }
      const sea = (lon, lat) => { G.Game.state.loc = { mode: 'sea', lon, lat, heading: 0 }; };
      const city = id => { const c = G.CITY_DATA[id]; G.Game.state.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat }; };
      const has = id => G.Game.state.player.items.some(x => x.id === id);
      const by = (name, re) => said.some(t => t.startsWith(name + '|') && re.test(t));

      // ── 자료
      const d = G.DISC.ruyibang, rl = G.RELIC.r_ruyibang, fe = G.FISH_EXTRA.ruyibang, yg = G.DISC.yonggung;
      out.data = { disc: !!d && d.cat === 'treasure' && d.how === 'special' && d.bookOnly === true, relic: !!rl && rl.kind === 'weapon' && rl.atk === 66 && rl.keepAfterReport === true && rl.relic === 'ruyibang',
        lanceKeep: G.RELIC.r_holylance.keepAfterReport === true, ex: G.ITEM.excalibur.atk, lg: G.ITEM.longinus.atk, lgStyle: G.Games.weaponStyle('longinus'),
        box: fe.lon.join() + '|' + fe.lat.join() === K.box.slice(0, 2).join() + '|' + K.box.slice(2).join(), nearPalace: yg.lon > K.box[0] && yg.lon < K.box[1] && yg.lat > K.box[2] && yg.lat < K.box[3],
        seaOK: [[K.box[0], K.box[2]], [K.box[1], K.box[2]], [K.box[0], K.box[3]], [K.box[1], K.box[3]], mid].every(p => !G.Geo.isLand || !G.Geo.isLand(p[0], p[1])),
        facts: (G.DISC_FACTS.ruyibang || []).length, fam: (G.DISC_FAM.ruyibang || []).length };

      // ── 유비 · 관우
      const lb = G.MATE.liu_bei.sk, first = G.ROLE_SKILLS.first;
      out.liubei = { first: first.every(k => lb[k] === 3), nav: lb.nav, ops: lb.ops, n3: Object.keys(lb).filter(k => lb[k] === 3).length, rest: ['cook', 'music', 'survey', 'art'].map(k => lb[k] || 0).join() };
      out.zhuge = G.SKILLS.filter(x => G.MATE.zhuge_liang.sk[x.id] === 3).length;
      fresh();
      const gy = { id: 'guan_yu', items: [{ id: 'r_guanyublade' }] }, zf = { id: 'zhang_fei', items: [{ id: 'r_guanyublade' }] };
      const g1 = R.mateGear(gy), g2 = R.mateGear(zf), g3 = R.mateGear({ id: 'guan_yu', items: [{ id: 'excalibur' }, { id: 'r_guanyublade' }] }), g4 = R.mateGear({ id: 'guan_yu', items: [{ id: 'excalibur' }] });
      out.guanyu = { base: G.ITEM.r_guanyublade.atk, own: g1.atk, k: g1.ownerK, other: g2.atk, pick: g3.weapon.id + ':' + g3.atk, ex: g4.atk };

      // ── ① 용궁 둘레의 바다
      let s = fresh(); sea(mid[0], mid[1]);
      out.before = { step: XY.seaStep(), rare: F.rareHere(mid[0], mid[1]).some(x => x.d.id === 'ruyibang'), open: XY.staffOpen() };
      s = fresh(['xy_yukino']); sea(mid[0], mid[1]); out.alone = XY.seaStep();
      s = fresh(['xy_misu', 'xy_mungun', 'xy_naing']); sea(mid[0], mid[1]); out.noYukino = XY.seaStep();
      s = fresh(); sea(125, 30); out.far = XY.seaStep();
      s = fresh(); sea(mid[0], mid[1]);
      await XY.atSea();
      out.urge = { urged: !!s.xiyou.staff.urged, hint: !!s.hints.ruyibang, clue: G.DISC.ruyibang.name, yukino: by('유키노', /낚시/), misu: by('최미수', /쇠기둥/), naing: by('나잉', /낚싯대/),
        toast: toasts.some(t => /낚시/.test(t)), again: XY.seaStep(), open: XY.staffOpen(), goal: XY.goal() };
      const x = F.rareHere(mid[0], mid[1]).find(q => q.d.id === 'ruyibang');
      out.odds = { here: !!x, out: F.rareHere(125, 30).some(q => q.d.id === 'ruyibang'), deep: x ? F.rareP(x, 2, 0) : 0, shallow: x ? F.rareP(x, 0, 0) : 0 };
      // 사흘(미끼 9개) 깊은 곳만 던져 걸리는 비율 (과학 0)
      { const mates = s.mates; s.mates = mates.map(m => m); let hit = 0; const T = 2000;
        const sr = R.skillRead; R.skillRead = () => 0;
        for (let t = 0; t < T; t++) { s.fishMiss = {}; for (let c = 0; c < 9; c++) { const h = F.pick(mid[0], mid[1], 0.9); if (h.rare && h.rare.id === 'ruyibang') { hit++; break; } } }
        R.skillRead = sr; s.fishMiss = {}; out.within3 = hit / T; }
      s.day += 31; out.nag = XY.seaStep(); said.length = 0; await XY.atSea(); out.nagSaid = by('유키노', /낚싯줄/); out.nagAgain = XY.seaStep();

      // ── ② 실제 낚시 창으로 낚아 올린다
      const wait = ms => new Promise(r2 => setTimeout(r2, ms));
      const realChance = U.chance; U.chance = p => p > 0.5;   // 이 바다의 다른 진귀한 물고기(개복치 등)는 건너뛰고 여의봉만
      const hook = F.pick(mid[0], mid[1], 0.9); U.chance = realChance;
      out.hook = { rare: hook.rare && hook.rare.id, thing: !!hook.thing, depth: hook.depth, diff: hook.diff };
      const realPick = F.pick; F.pick = () => hook;
      said.length = 0; toasts.length = 0;
      const open = F.open({});
      for (let i = 0; i < 100 && !document.querySelector('.fmsg'); i++) await wait(30);
      await wait(200);
      out.rumor = /바다 밑의 물건/.test(document.querySelector('.win').textContent) && !/소문의 물고기/.test(document.querySelector('.win').textContent);
      const st = F._st; st.ph = 'aim';
      const act = [...document.querySelectorAll('.win .btn')].find(b => /던진다|챈다|감는다|던지/.test(b.textContent)) || document.querySelector('.win .btn');
      act.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await wait(50);
      st.ph = 'bite'; st.t = 0; st.bite = 5;
      act.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      st.prog = 0.999; st.tension = 0.5;
      for (let i = 0; i < 60 && st.ph !== 'done'; i++) { st.tension = 0.5; st.hold = true; await wait(30); }
      out.caughtMsg = (document.querySelector('.fmsg') || {}).textContent || '';
      F.pick = realPick;
      await wait(300);
      [...document.querySelectorAll('.win .btn')].find(b => /그만한다/.test(b.textContent)).click();
      await open;
      out.caught = { found: G.Disc.foundByMe('ruyibang'), item: has('r_ruyibang'), proof: R.isProof(s.player.items.find(q => q.id === 'r_ruyibang')), got: !!s.xiyou.staff.got,
        before: by('유키노', /여의봉이야/), after: by('최미수', /거룩한 창/), order: said.findIndex(t => /여의봉이야/.test(t)) < said.findIndex(t => /거룩한 창/.test(t)),
        noFishLine: !said.some(t => /이런 물고기는 처음/.test(t)), lanceHint: !!s.hints.holylance, gone: !F.rareHere(mid[0], mid[1]).some(q => q.d.id === 'ruyibang'), seaStep: XY.seaStep(), name: G.DISC.ruyibang.name };

      // ── ③ 보고 — 두 유물은 돌아온다 · 둘 다 보고하고 지녀야 합친다
      const sp = G.SPONSORS.find(q => q.city === 51) || G.SPONSORS[0];
      await G.Disc.find(G.DISC.holylance, 'city');
      out.lanceGot = has('r_holylance');
      out.notYet = XY.forgeReady();
      const pr1 = G.Sponsor.submitProof(sp, G.DISC.ruyibang); s.disc.ruyibang.reported = sp.id;
      out.oneOnly = XY.forgeReady();
      const pr2 = G.Sponsor.submitProof(sp, G.DISC.holylance); s.disc.holylance.reported = sp.id;
      out.report = { back1: pr1.back.some(q => q.id === 'r_ruyibang') && !pr1.given.some(q => q.id === 'r_ruyibang'), back2: pr2.back.some(q => q.id === 'r_holylance'), still: has('r_ruyibang') && has('r_holylance'), ready: XY.forgeReady() };
      city(192); out.cityStep = XY.cityStep(); sea(10, 40); out.seaStep = XY.seaStep(); city(192);
      // 사양 → wait일 뒤
      said.length = 0; picks = ['no']; await XY.check();
      out.decl = { asked: asks.length, kept: has('r_ruyibang') && has('r_holylance') && !has('longinus'), again: XY.pending() }; s.day += (K.wait || 30) + 1; out.declBack = XY.pending();
      // 여의봉을 차고 있다가 건넨다
      s.player.equip.weapon = 'r_ruyibang'; said.length = 0; toasts.length = 0; picks = ['give']; await XY.check();
      out.forge = { out: has('longinus'), gone: !has('r_ruyibang') && !has('r_holylance'), equip: s.player.equip.weapon, atk: R.atk(), forged: !!s.xiyou.staff.forged, again: XY.pending() || XY.seaPending(),
        yukino: by('유키노', /창 자루/), misu: by('최미수', /롱기누스의 창/), mishear: by('뭉군', /창문/), toast: toasts.some(t => /롱기누스의 창.*99/.test(t)), slots: s.player.items.length };

      // ── 둘뿐인 일행(유키노 · 나잉) — 미수의 대사 없이도 이어진다
      s = fresh(['xy_yukino', 'xy_naing']); sea(mid[0], mid[1]); await XY.atSea();
      out.two = { urged: !!s.xiyou.staff.urged, noMisu: !said.some(t => t.startsWith('최미수|') || t.startsWith('뭉군|')), yukino: by('유키노', /낚시/) };
      G.Disc.addHint('ruyibang', 'lead:xiyou'); await G.Disc.find(G.DISC.ruyibang, 'sea'); said.length = 0; await XY.staffAfter();
      out.two.hint = by('유키노', /거룩한 창/);

      // ── 옛 저장: 성창을 이미 보고하며 금 덮개를 넘겼다 → 여의봉까지 보고한 뒤 도시에서 한 번 돌려받는다
      s = fresh(); s.disc.holylance = { found: 16300101, me: true, reported: sp.id, gaveTo: sp.id }; s.xiyou.staff = { urged: 1 };
      G.Disc.addHint('ruyibang', 'lead:xiyou'); await G.Disc.find(G.DISC.ruyibang, 'sea'); city(192);
      out.old0 = XY.cityStep();                               // 여의봉은 아직 보고 전
      G.Sponsor.submitProof(sp, G.DISC.ruyibang); s.disc.ruyibang.reported = sp.id;
      out.old1 = XY.cityStep(); said.length = 0; await XY.check();
      out.old = { back: has('r_holylance'), told: by('최미수', /돌려보내/), next: XY.cityStep(), once: !!s.xiyou.staff.lanceBack };
      // 스스로 발표한 뒤 팔아 버린 금 덮개는 돌아오지 않는다 (gaveTo 없음)
      s = fresh(); s.disc.holylance = { found: 16300101, me: true, announced: true }; s.xiyou.staff = { urged: 1 };
      G.Disc.addHint('ruyibang', 'lead:xiyou'); await G.Disc.find(G.DISC.ruyibang, 'sea'); s.disc.ruyibang.announced = true; s.player.items.forEach(q => { q.done = true; }); city(192);
      out.sold = XY.cityStep();
      // 서유기를 겪지 않은 저장 · 옛 저장(staff 없음)
      s = fresh([]); delete s.xiyou; sea(mid[0], mid[1]); out.none = [XY.seaStep(), XY.staffOpen(), F.rareHere(mid[0], mid[1]).some(q => q.d.id === 'ruyibang')].join();
      // 소문
      const rm = (G.EVENT_RUMORS || []).find(q => q.id === 'xy_staff'); s = fresh(); out.rumor2 = [!!rm, rm && rm.live(s)].join(); s.xiyou.staff = { urged: 1 }; out.rumor2 += ',' + (rm && rm.live(s));
      return out;
    });
    console.log('  ', JSON.stringify(r));
    const D = r.data;
    ok(D.disc && D.relic && D.lanceKeep && D.box && D.nearPalace && D.seaOK && D.facts >= 3 && D.fam === 4, '발견물 「여의봉」(보물 · 낚시로만) · 유물 여의봉(무기 66 · 보고해도 돌아옴) · 성창의 금 덮개도 돌아옴 · 낚는 바다 = 용궁 둘레의 동해(모서리·가운데 모두 바다)');
    ok(D.ex === 77 && D.lg === 99 && D.lgStyle === 'thrust', '엑스칼리버 공격 77 · 롱기누스의 창 공격 99 (찌르기)');
    ok(r.liubei.first && r.liubei.nav === 3 && r.liubei.ops === 3 && r.liubei.n3 === 13 && r.zhuge === 13, '유비: 부관 특기 11가지 + 항해술·운용술 = 13가지 3단계 (나머지 ' + r.liubei.rest + ') · 제갈량 13가지 그대로');
    ok(r.guanyu.base === 58 && r.guanyu.own === 174 && r.guanyu.k === 3 && r.guanyu.other === 58 && r.guanyu.pick === 'r_guanyublade:174' && r.guanyu.ex === 77, '청룡언월도: 관우가 지니면 58 × 3 = 174 · 장비가 지니면 58 · 관우는 엑스칼리버(77)보다 청룡언월도를 든다');
    ok(r.before.step === 'staffUrge' && !r.before.rare && !r.before.open && r.alone === null && r.noYukino === null && r.far === null, '용궁 둘레의 바다에서만 · 유키노와 한 사람 더 있어야 · 조르기 전에는 걸리지 않는다');
    ok(r.urge.urged && r.urge.hint && r.urge.clue === '바다를 누르는 쇠기둥' && r.urge.yukino && r.urge.misu && r.urge.naing && r.urge.toast && r.urge.again === null && r.urge.open && /낚시/.test(r.urge.goal || ''), '① 금테가 운다 — 일행이 깊은 곳 낚시를 조른다 · 단서 「바다를 누르는 쇠기둥」(여의봉이라는 이름은 아직)');
    ok(r.odds.here && !r.odds.out && r.odds.deep > r.odds.shallow && r.odds.deep >= 0.5 && r.within3 > 0.95, '낚시: 깊은 곳 ' + Math.round(r.odds.deep * 100) + '% · 얕은 곳 ' + Math.round(r.odds.shallow * 100) + '% (과학 0) · 사흘 안에 ' + Math.round(r.within3 * 100) + '%');
    ok(r.nag === 'staffNag' && r.nagSaid && r.nagAgain === null, '못 낚았으면 30일 뒤 그 바다에서 한 번 더 조른다');
    ok(r.hook.rare === 'ruyibang' && r.hook.thing && r.hook.depth === 2 && r.rumor && /물고기가 아니다/.test(r.caughtMsg), '낚시 창: 「바다 밑의 물건」으로 알려 주고, 걸려 올라오면 물고기가 아니라고 한다 — ' + r.caughtMsg);
    const C = r.caught;
    ok(C.found && C.item && C.proof && C.got && C.before && C.after && C.order && C.noFishLine && C.gone && C.seaStep === null && C.name === '여의봉', '② 여의봉 발견 + 유물 여의봉 · 낚아 올린 이야기(발견 앞뒤) · 다시는 걸리지 않는다');
    ok(C.lanceHint, '미수가 서쪽의 성창을 귀띔한다 (성창 단서)');
    ok(r.lanceGot && !r.notYet && !r.oneOnly && r.report.back1 && r.report.back2 && r.report.still && r.report.ready, '③ 둘 다 보고해야 · 보고해도 두 유물은 제독에게 돌아온다');
    ok(r.cityStep === 'forge' && r.seaStep === 'forge', '도시에 들어서거나 바다에 있을 때 일행이 두 물건을 청한다');
    ok(r.decl.asked === 1 && r.decl.kept && !r.decl.again && r.declBack, '「지금은 안 된다」 → 30일 뒤 다시');
    const Fg = r.forge;
    ok(Fg.out && Fg.gone && Fg.equip === 'longinus' && Fg.atk === 99 && Fg.forged && !Fg.again && Fg.yukino && Fg.misu && Fg.mishear && Fg.toast && Fg.slots === 1, '롱기누스의 창(공격 99) — 여의봉·금 덮개는 사라지고, 차고 있던 자리에 그대로 · 한 번뿐');
    ok(r.two.urged && r.two.noMisu && r.two.yukino && r.two.hint, '유키노와 나잉 둘뿐이어도 이어진다 (배에 없는 사람의 대사는 빠지고, 성창 귀띔은 유키노가)');
    ok(r.old0 === null && r.old1 === 'lanceBack' && r.old.back && r.old.told && r.old.next === 'forge' && r.old.once && r.sold === null, '옛 저장: 후원자에게 넘겼던 금 덮개를 한 번 돌려받는다 · 발표하고 판 것은 돌아오지 않는다');
    ok(r.none === ',false,false' && r.rumor2 === 'true,true,false', '서유기를 겪지 않은 저장에는 아무 일 없음 · 거리 소문 1');
    ok(!errors.length, '페이지 오류 없음' + (errors.length ? ' ' + errors.slice(0, 3).join(' | ') : ''));
  } finally { await browser.close(); }
  if (fail) { console.log('\n실패 ' + fail); process.exit(1); }
  console.log('\n통과: 서유기 뒷이야기 — 여의봉 · 롱기누스의 창');
})().catch(e => { console.error(e); process.exit(1); });
