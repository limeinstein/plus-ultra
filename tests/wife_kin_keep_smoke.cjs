/* 집에 사는 둘째 이하 부인 지키기 · 아이와 한집에 사는 어머니 (베타 피드백 2026-12-18)
   · 철새 출신 부인이 배에서 내려 제 집에 살아도, 철새 세대가 바뀔 때 정의(이름·얼굴)가 지워지지 않는다
   · 이미 지워진 옛 저장은 불러올 때 다시 세운다 (이름은 일지의 혼인 줄에서)
   · 아이와의 장면에 끼어드는 어머니: 둘째 이하 부인의 집 아이는 친어머니, 본가의 아이는 본처
   node tests/wife_kin_keep_smoke.cjs   (BROWSER_EXE=크로미움 경로) */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
let fail = 0;
function ok(v, msg) { console.log((v ? '  ✓ ' : '  ✗ ') + msg); if (!v) fail++; }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load|net::/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Wives && G.Wives.hooked && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
      G.Game.state = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: [0, 1, 2, 3], diff: 'normal' });
      const UI = G.UI, said = [];
      UI.say = async (t, who) => { said.push({ t: String(t), who: who && who.name }); }; UI.alert = async () => {}; UI.confirm = async () => true; UI.prompt = async (t, d) => d;
      UI.ask = async (t, ch) => { const l = ch.map(o => typeof o === 'string' ? o : o.value); return l.includes('home') ? 'home' : l[0]; };
      UI.choose = async (t, ch) => ch[0] && ch[0].value;
      const s = G.Game.state, p = s.player, W = G.Wives, WD = G.Wander, o = {};
      const HZ = G.CITY_DATA.find(c => c && c.name === '항주').id;
      p.wife = 'm_lis';
      // 철새 여성 둘을 항주에서 만나 둘째·셋째 부인으로, 항주의 집에 내려 준다
      const girls = WD.list().filter(d => d.g === 'f' && !G.R.isClergy(d)).slice(0, 2);
      o.girls = girls.length;
      for (const d of girls) {
        s.mates.push({ id: d.id, role: 'none', joined: 0, loyal: 90, from: HZ });
        p.items.push({ id: 'ring' });
        if (!await W.proposeMate(d, s.mates[s.mates.length - 1], async () => {})) throw Error('시험 혼인 실패 ' + d.id);
        W.settle(W.of(d.id), false);
      }
      const ids = girls.map(d => d.id), names = girls.map(d => d.name);
      o.names = names; o.inMates = ids.some(id => s.mates.some(m => m.id === id));
      const houses = () => G.Scenes.city.buildings(G.CITY_DATA[HZ]).filter(b => b.kind === 'house2').map(b => b.name);
      o.before = houses();
      // 철새 세대가 바뀐다 (30년)
      s.date.y += 31; const news = WD.newYear();
      o.turned = news.some(n => /한 세대가 흘렀다/.test(n.text));
      o.after = houses(); o.afterNames = ids.map(id => W.name(id)); o.faces = ids.map(id => !!(G.MATE[id] && G.MATE[id].face));
      // 옛 저장: 정의가 이미 지워진 상태를 만들고(신고된 증상) 불러올 때 되살아나는지
      ids.forEach(id => { G.MATES.splice(G.MATES.findIndex(m => m.id === id), 1); delete G.MATE[id]; delete G.MATE_RANGE[id]; delete s.wander.defs[id]; });
      o.broken = houses(); o.brokenSp = W.speaker(W.of(ids[0])).portrait == null;
      s.log = s.log.filter(l => !new RegExp('^' + names[1]).test(l.t));   // 둘째 사람은 일지의 혼인 줄도 사라진 경우
      WD.apply();
      o.fixed = houses(); o.fixedNames = ids.map(id => W.name(id));
      o.fixedFace = ids.map(id => { const sp = W.speaker(W.of(id)); return !!(sp.portrait && G.Img.pick(G.Art.portraitKeys(sp.portrait))); });
      o.faceKeys = ids.map(id => [G.MATE[id].face, G.MATE[id].style, G.Img.pick(G.Art.portraitKeys(W.speaker(W.of(id)).portrait)), G.Img.pick(W.speaker(W.of(id)).half || [])]);
      o.gone = ids.every(id => s.flags['gone_' + id]);
      const again = JSON.stringify(ids.map(id => [G.MATE[id].name, G.MATE[id].face])); WD.apply();
      o.stable = again === JSON.stringify(ids.map(id => [G.MATE[id].name, G.MATE[id].face]));
      // 아이와 한집에 사는 어머니
      const kid = (mother, house) => ({ name: '아이', given: '아이', sex: 'm', born: { y: s.date.y - 8, m: 1, d: 1 }, sk: {}, lg: {}, edu: {}, mother, house });
      const kA = kid(ids[0], HZ), kB = kid(undefined, undefined), kC = kid(ids[0], undefined), kD = kid(ids[0], -1);
      p.kids = [kA, kB, kC, kD];
      o.mom = [kA, kB, kC, kD].map(k => { const sp = W.momSpeaker(k); return sp && sp.name; });
      o.wifeName = G.Family.wifeName(); o.w0 = W.name(ids[0]);
      // 실제 장면: 둘째 부인의 집 아이와 몰래 나갔다 들킨 날 — 끼어드는 사람은 친어머니
      const C = G.HOMELIFE && (G.HOMELIFE.sneak || G.HOMELIFE.caught), ev = (G.HOMELIFE && G.HOMELIFE.events) || null;
      o.hasData = !!G.HOMELIFE;
      said.length = 0;
      await G.HomeLife.say(G.HOME_SNEAK_CAUGHT.lines.filter(l => /^w:/.test(l)).slice(0, 1), kA); await G.HomeLife.say(['w:시험 줄'], kB);
      o.said = said.map(x => x.who);
      return o;
    });
    console.log(JSON.stringify(r, null, 1));
    ok(r.girls === 2 && !r.inMates, '철새 출신 부인 둘이 배에서 내려 항주의 집에 산다');
    ok(r.before.length === 2 && r.before.every((n, i) => n === r.names[i] + '의 집'), '혼인 직후: ' + r.before.join(' · '));
    ok(r.turned, '철새 세대가 바뀌었다');
    ok(JSON.stringify(r.after) === JSON.stringify(r.before) && r.afterNames.every((n, i) => n === r.names[i]), '세대가 바뀐 뒤에도 이름이 그대로: ' + r.after.join(' · '));
    ok(r.broken.every(n => n === '부인의 집') && r.brokenSp, '정의가 지워진 옛 저장은 「부인의 집」·얼굴 없음 (신고된 증상)');
    ok(r.fixed.every(n => n !== '부인의 집') && r.fixedNames[0] === r.names[0], '불러오면 되살아난다 — 일지에 남은 이름: ' + r.fixed.join(' · '));
    ok(r.fixedNames[1] && r.fixedNames[1] !== '부인', '일지 줄이 없으면 그 고장 이름을 새로: ' + r.fixedNames[1]);
    ok(r.fixedFace.every(Boolean) && r.gone, '되살린 부인에게 얼굴이 있고 술집에 다시 나오지 않는다');
    ok(r.stable, '다시 불러와도 이름·얼굴이 바뀌지 않는다');
    ok(r.mom[0] === r.w0, '둘째 부인의 집 아이 → 친어머니 ' + r.mom[0]);
    ok(r.mom[1] === r.wifeName && r.mom[2] === r.wifeName, '본가의 아이(본국에 데려온 아이 포함) → 본처 ' + r.mom[1]);
    ok(r.mom[3] === r.wifeName, '본국으로 가는 배 위의 아이 → 본처');
    ok(r.said[0] === r.w0 && r.said[1] === r.wifeName, '아이와의 장면에 끼어드는 어머니: ' + r.said.join(' · '));
    ok(!errors.length, '콘솔 오류 없음' + (errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''));
  } finally { await browser.close(); }
  console.log(fail ? '실패 ' + fail + '건' : '모두 통과');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
