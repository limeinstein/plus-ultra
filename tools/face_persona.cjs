/* 얼굴 → 성격형 표(js/data/facepersona.js)를 만든다. 규칙과 쓰는 곳은 js/systems/persona.js 머리글.
   node tools/face_persona.cjs            새 얼굴만 더한다 (이미 정한 얼굴은 그대로)
   node tools/face_persona.cjs --check    쓰지 않고 빠진 얼굴·어긋난 성별만 알린다 (있으면 종료 코드 1)
   한 얼굴을 다른 성격으로 바꾸려면 facepersona.js에서 이름을 다른 줄로 옮긴다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { chromium } = require('./procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'js/data/facepersona.js'), CHECK = process.argv.includes('--check');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// 사연에 맞춰 손으로 정한 사람 (성격형 → 부하 ID). 이 사람의 얼굴은 표를 다시 만들어도 이 성격이다
const FIT = {
  oath: 'pinzon_m h_samyeong h_anyongbok h_jeonbongjun h_tecumseh',
  riddler: 'ibnmajid h_wangyangming h_nobutsuna h_kabir h_nanak h_birbal h_davani h_mullasadra',
  tinkerer: 'pigafetta cnvet_gan_chao h_seonghyeon h_jeongseon h_jeongyagyong h_xuguangqi h_fengmenglong h_songyingxing h_tunserilanang h_sinan',
  gallant: 'xavier raffaello beaumont leonardo_de_valenca elio_rinaldi h_sinjaehyo h_kosapan h_brant',
  twist: 'covilha h_bakjiwon h_xuwei h_wuchengen h_ikkyu h_tenali',
  fixer: 'zara h_kimmandeok h_micaela h_sacagawea',
  bench: 'wscrew_de05 h_jeonggwangpil h_yihwang h_hyujeong h_shenzhou h_tulsidas h_jami',
  hands: 'deleon macleod tarzan tell fj_shin',
  blunt: 'vandermeer',
  prepper: 'weiss',
  calmtwist: 'laskaris h_hwangjini h_chenyuanyuan',
  sure: 'ines_de_valcarcel h_liurushi h_bartolina',
  bluff: 'gabriel_de_avelar h_siprat h_evliya',
  straight: 'mowgli h_xuxiake',
  hush: 'landon romeo h_yunseondo h_kimhongdo h_sinyunbok h_caoxueqin h_sesshu h_juko h_rikyu h_basho h_surdas h_nguyendu h_baki h_guarionex h_garcilaso',
  favor: 'h_eouudong h_gumei h_okuni',
  upstart: 'h_jogwangjo h_kimokgyun h_manjiro',
  uplift: 'h_sinsaimdang h_gulbadan h_anacaona',
  planner: 'h_yiyi h_kimyuk h_lidongyang h_abulfazl h_opechancanough h_squanto',
  duel: 'h_limengyang',
  relent: 'h_lixiangjun',
  shield: 'h_mirabai h_suriyothai',
  slowlord: 'h_tlacaelel h_powhatan',
  partner: 'h_garakontie'
};
const FIT_OF = {}; for (const k in FIT) FIT[k].split(' ').forEach(id => { FIT_OF[id] = k; });
// 발견 수다의 12갈래 → 성격형
const BY_TONE = { rush: ['oath', 'duel'], shonen: ['straight', 'bluff', 'upstart', 'prepper'], noble: ['gallant', 'slowlord', 'hush'], merch: ['haggler', 'partner'], hidden: ['hands', 'grumbler', 'planner'],
  genius: ['tinkerer', 'twist'], cute: ['leap', 'fret', 'together'], charm: ['calmtwist', 'favor'], tsun: ['relent', 'sure'], polite: ['uplift', 'shield'], grumpy: ['blunt'], plain: ['sharer', 'fixer'],
  old_m: ['bench', 'riddler'], old_f: ['granny'], child_m: ['boy'], child_f: ['girl'] };
// 후원자의 성품(G.SPONSOR_TEMPERS)과 어긋나지 않게
const BY_TEMPER = { m: { hasty: ['straight', 'duel', 'bluff', 'upstart', 'oath'], careful: ['planner', 'prepper', 'partner', 'tinkerer', 'hush'], greedy: ['haggler', 'slowlord', 'twist', 'grumbler'], generous: ['gallant', 'oath', 'hands', 'hush'] },
  f: { hasty: ['leap', 'blunt', 'sure'], careful: ['calmtwist', 'shield', 'fixer', 'fret'], greedy: ['favor', 'relent', 'blunt'], generous: ['uplift', 'sharer', 'together'] } };
const BY_LIKE = { brave: 'sure', bold: 'favor', kind: 'together', steady: 'fixer', delicate: 'shield', generous: 'sharer', strong: 'blunt', willful: 'relent' };   // 여급의 성품
// 공용 얼굴 묶음 pools/…/01~10은 나라가 달라도 같은 번호가 같은 표정이다
const POOL = { m: ['oath', 'hush', 'haggler', 'bluff', 'slowlord', 'twist', 'duel', 'gallant', 'riddler', 'straight'], f: ['together', 'relent', 'leap', 'calmtwist', 'sure', 'fret', 'shield', 'sharer', 'uplift', 'favor'] };
const CLERGY = ['bench', 'riddler', 'hush', 'gallant', 'tinkerer'];
const ROLE = { captain: ['oath', 'slowlord', 'planner'], sailor: ['straight', 'bluff', 'grumbler', 'hands'], soldier: ['duel', 'oath', 'upstart'], priest: CLERGY, king: ['slowlord', 'gallant'],
  maid: ['together', 'leap'], keeper: ['sharer', 'granny', 'relent'], merchant: ['blunt', 'fixer', 'haggler', 'partner'], scholar: ['calmtwist', 'fret', 'twist'], noble: ['favor', 'sure', 'gallant'], official: ['uplift', 'fixer', 'relent', 'planner'], native: ['shield', 'hands'] };
const FEMALE = /^npc\/(innkeeper_europe|faith\/(krinn|krlibrary|krlibrary_medic))$/;

function read() {
  if (!fs.existsSync(OUT)) return {};
  const w = { G: {} }; new Function('window', fs.readFileSync(OUT, 'utf8'))(w);
  const out = {}; for (const k in w.G.FACE_PERSONA || {}) w.G.FACE_PERSONA[k].split('|').filter(Boolean).forEach(f => { out[f] = k; });
  return out;
}
async function collect() {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || (fs.existsSync(chrome) ? chrome : undefined), args: ['--no-sandbox', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    await page.addInitScript(() => localStorage.setItem('pu.lang', 'ko'));
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });
    return await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 62, mar: 58, cha: 64 }, sk: {}, lg: [], diff: 'normal' });
      const A = G.Art, PS = G.Persona, out = [], cl = [];
      const add = (spec, o) => { const f = PS.faceOf(spec); if (f) out.push(Object.assign({ f, file: G.Img.path(G.Img.pick(A.portraitKeys(spec))), g: spec.g, old: spec.age === 'old' }, o)); };
      // 예전 말투 갈래는 성격형 없이 능력치로만 정한 것
      const keep = G.Persona; G.Persona = null;
      const tone = {}; G.MATES.forEach(d => { if (!d.wd) tone[d.id] = d.minor ? 'child_' + d.g : G.Voice.typeOf(d); }); G.Persona = keep;
      G.MATES.forEach(d => { if (PS.kept(d.id)) return;
        if (d.wd) return add(A.mateSpec(d.id), { k: 'spare', g: d.g });
        add(A.mateSpec(d.id), { k: 'mate', id: d.id, tone: tone[d.id], g: d.g, person: 'm:' + d.id });
        // 나이에 따라 바뀌는 두 얼굴과 이야기 모드의 얼굴도 한 사람이다
        [d.face, d.youngFace, 'portraits/mates/' + d.id].forEach(k => { if (k && G.Img.has(k)) out.push({ k: 'alias', f: PS.faceName(G.Img.path(k)), file: G.Img.path(k), g: d.g, person: 'm:' + d.id }); }); });
      G.SPONSORS.forEach(sp => (sp.holders.length ? sp.holders : [null]).forEach((h, i) => {
        const keys = Object.keys(G.SPONSOR_TEMPERS), temper = sp.temper || keys[Math.abs(G.U.strHash(sp.id + '|' + (h ? h[2] : ''))) % keys.length];
        add(A.sponsorSpec(sp, h ? i : -1), { k: 'sponsor', type: sp.type, temper, person: h ? 's:' + h[2] : null });
        ((sp.portraitStages && h && sp.portraitStages[h[3]]) || []).forEach(x => add(A.sponsorSpec(sp, i, null, x[1]), { k: 'alias', person: 's:' + h[2] })); }));
      // 철새와 그림이 없는 사람이 빌리는 공용 얼굴은 지금 쓰는 사람이 없어도 모두 정해 둔다
      G.Img.list('portraits/').forEach(k => { if (/^portraits\/(npc|npc-roles|pools)\//.test(k) && !/_half$|npc\/(ar|gs|jh|song|story)_/.test(k) && G.Img.has(k)) { const r = /npc-roles\/(\w+)\/(\w+)$/.exec(k);
        out.push({ k: 'spare', f: PS.faceName(G.Img.path(k)), file: G.Img.path(k), rg: r && A.rolePortraitGender(r[2], r[1]), g: /hostess|princess/.test(k) ? 'f' : 'm' }); } });
      G.MAIDS.forEach(m => add(A.maidSpec(m), { k: 'maid', like: m.like, g: 'f' }));
      G.CITY_DATA.forEach(c => Object.keys(A.TOWNFOLK).forEach(id => { try { add(A.townSpec(id, c), { k: 'town', id }); } catch (e) { cl.push(c.id + id); } }));
      Object.keys(G.RIVAL_STAYS || {}).forEach(n => add(A.rivalSpec(n), { k: 'rival', g: 'm', person: 'r:' + n }));
      // 철새·고장 사람은 새 게임마다 얼굴을 달리 빌린다 — 여러 번 시작해 빌릴 수 있는 얼굴을 모은다
      for (let i = 0; i < 60; i++) {
        G.State.newGame({ name: '주앙', nation: ['PT', 'ES', 'EN', 'NL', 'OT', 'KR'][i % 6], job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 62, mar: 58, cha: 64 }, sk: {}, lg: [], diff: 'normal' });
        G.MATES.forEach(d => { if (d.wd) add(A.mateSpec(d.id), { k: 'spare', g: d.g }); });
      }
      return { out, bad: cl, personas: Object.fromEntries(Object.entries(G.PERSONAS).map(([k, p]) => [k, p.g])) };
    });
  } finally { await browser.close(); }
}
function sexOf(f, uses) {
  const role = uses.find(u => u.rg); if (role) return role.rg;
  if (/\/f\/|_f$/.test(f) || FEMALE.test(f)) return 'f';
  if (/\/m\/|_m$/.test(f) || /^npc\/faith\//.test(f) || /^npc-roles\/\w+\/(captain|sailor|soldier|priest|king)$/.test(f)) return 'm';
  if (/^npc\/(trader|harbormaster|vendor|guildmaster|librarian|priest|shipwright|tavernkeeper|butler|guard)_/.test(f)) return 'm';
  const own = uses.filter(u => u.k !== 'town' && u.k !== 'alias' && u.k !== 'spare'), town = uses.filter(u => u.k === 'town'), L = own.length ? own : town.length ? town : uses;
  return L.filter(u => u.g === 'f').length * 2 > L.length ? 'f' : 'm';
}
(async () => {
  const { out, bad, personas } = await collect(), have = read(), by = {};
  if (bad.length) console.log('초상을 만들지 못한 자리', bad);
  out.forEach(u => (by[u.f] = by[u.f] || []).push(u));
  // 한 사람의 여러 초상, 바이트까지 같은 그림은 한 얼굴로 묶는다. 여러 사람이 빌려 쓰는 공용 얼굴은 사람으로 묶지 않는다
  const up = {}, root = f => up[f] === f ? f : (up[f] = root(up[f])), join = (a, b) => { up[root(a)] = root(b); };
  Object.keys(by).forEach(f => { up[f] = f; });
  const shared = f => /^(npc|npc-roles|pools)\//.test(f), seen = {};
  out.forEach(u => { if (u.person && !shared(u.f)) { if (seen[u.person]) join(u.f, seen[u.person]); else seen[u.person] = u.f; } });
  Object.keys(by).forEach(f => { const p = path.join(ROOT, 'images', by[f][0].file.replace(/^images\//, '')); if (!fs.existsSync(p)) return;
    const h = 'h:' + crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex'); if (seen[h]) join(f, seen[h]); else seen[h] = f; });
  const groups = {}; Object.keys(by).sort().forEach(f => (groups[root(f)] = groups[root(f)] || []).push(f));
  const count = {}; Object.values(have).forEach(k => { count[k] = (count[k] || 0) + 1; });
  const problems = [], missing = [];
  Object.values(groups).forEach(fs0 => {
    const uses = fs0.flatMap(f => by[f]), g = sexOf(fs0[0], uses), old = uses.some(u => u.old && u.k !== 'town');
    const kept = [...new Set(fs0.map(f => have[f]).filter(Boolean))];
    if (kept.length > 1) problems.push('한 사람의 초상인데 성격이 둘: ' + fs0.join(', ') + ' → ' + kept.join('·'));
    if (kept[0] && personas[kept[0]] !== g) problems.push('성별이 다름: ' + fs0[0] + ' → ' + kept[0]);
    const mates = uses.filter(u => u.k === 'mate'), fit = mates.map(u => FIT_OF[u.id]).find(k => k && personas[k] === g);
    let key = fit || kept[0];
    if (fit && !CHECK) fs0.filter(f => have[f] !== fit).forEach(f => { delete have[f]; });
    else if (fit && kept[0] && kept[0] !== fit) problems.push('손으로 정한 성격과 다름: ' + fs0[0] + ' → ' + kept[0] + ' (' + fit + ')');
    if (!key) {
      const sp = uses.find(u => u.k === 'sponsor'), maid = uses.find(u => u.k === 'maid');
      const pool = /^pools\/.*\/(\d\d)$/.exec(fs0[0]), role = /^npc-roles\/\w+\/(\w+)$/.exec(fs0[0]);
      let L = pool ? [POOL[g][+pool[1] - 1]] : /^npc\/joseon\/(boy|girl)/.test(fs0[0]) ? [g === 'f' ? 'girl' : 'boy']
        : /^npc\/(faith\/|priest)/.test(fs0[0]) && g === 'm' ? CLERGY : role ? ROLE[role[1]] : mates.length ? BY_TONE[mates[0].tone]
        : maid ? [BY_LIKE[maid.like]] : sp ? (sp.type === 'priest' || sp.type === 'pope' ? CLERGY : BY_TEMPER[g][sp.temper]) : null;
      L = (L || []).filter(k => k && personas[k] === g);
      if (mates.length && !L.length) L = g === 'f' ? BY_TONE.tsun : BY_TONE.rush;
      if (!L.length) L = Object.values(BY_TEMPER[g]).flat();
      if (sp && !mates.length && old && !pool) L = L.filter(k => k !== 'upstart').concat(g === 'f' ? ['granny'] : ['bench', 'riddler']);
      const h = k => parseInt(crypto.createHash('sha1').update(fs0[0] + k).digest('hex').slice(0, 6), 16) / 0xffffff;
      key = [...new Set(L)].sort((a, b) => (count[a] || 0) + h(a) * 8 - (count[b] || 0) - h(b) * 8)[0];   // 적게 쓰인 성격부터, 조금씩 섞어서
    }
    fs0.forEach(f => { if (!have[f]) { missing.push(f); have[f] = key; count[key] = (count[key] || 0) + 1; } });
  });
  console.log('얼굴', Object.keys(by).length, '· 새로 정한 얼굴', missing.length, '· 성격형마다', JSON.stringify(count));
  problems.forEach(p => console.log('확인 필요 |', p));
  if (CHECK) { missing.slice(0, 20).forEach(f => console.log('표에 없음 |', f)); process.exitCode = missing.length || problems.length ? 1 : 0; return; }
  const lines = {}; Object.keys(have).sort().forEach(f => (lines[have[f]] = lines[have[f]] || []).push(f));
  fs.writeFileSync(OUT, '/* 얼굴 → 성격형 (G.FACE_PERSONA). tools/face_persona.cjs가 새 얼굴을 더한다. 이름을 다른 줄로 옮기면 그 얼굴의 성격이 바뀐다.\n   이름은 images/portraits/ 아래 그림 파일에서 확장자를 뗀 것이고 |로 잇는다. 한 얼굴은 한 줄에만 있어야 한다. */\n(function (G) {\n  \'use strict\';\n  G.FACE_PERSONA = {\n'
    + Object.keys(personas).filter(k => lines[k]).map(k => '    ' + k + ': \'' + lines[k].join('|') + '\'').join(',\n') + '\n  };\n})(window.G = window.G || {});\n');
})().catch(e => { console.error(e); process.exitCode = 1; });
