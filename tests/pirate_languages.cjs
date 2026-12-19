/* node tests/pirate_languages.cjs — 나포·사건 동료의 말과 옛 일지 복원. */
'use strict';
const assert = require('node:assert/strict');
global.window = global;
global.document = { addEventListener() {} };
const G = global.G = { Game: {}, Scenes: { city: { B: {} } } };
for (const file of ['core/util', 'core/images', 'data/base', 'data/cabins', 'data/people', 'data/rovers',
  'data/seacaptains', 'data/pirate_lairs', 'data/pirate_roster', 'data/cities', 'core/rules',
  'systems/seacaptains', 'systems/cabins', 'city/tavern', 'systems/pirate_lair', 'systems/pirate_wanted']) {
  require('../js/' + file + '.js');
}

const { Wanted, Captains, Cabins, R } = G;
const tavern = G.Scenes.city.B.tavern;
function reset(save = {}) {
  G.Game.state = { player: { home: 0, nation: 'PT', lg: {} }, mates: [], ...save };
  Wanted.applyRecruits();
  return G.Game.state;
}
const s = reset();
Captains.pirates(); // 같은 인물의 동료 ID 연결
const original = G.MATES.slice();
const merida = G.CITY_DATA.find(c => c.name === '메리다');
const havana = G.CITY_DATA.find(c => c.name === '아바나');
assert.equal(merida.lang, 11);
assert.equal(havana.lang, 0);
for (const id of ['blackbeard', 'bonny', 'mread']) {
  assert.equal(G.MATE[id].lg[3], 3);
  assert.equal(G.MATE[id].lg[11], 2);
}
assert.equal(G.MATE.mread.lg[2], 1);
const samples = { pr_pedro: 0, pr_bartolomeu: 1, pr_olonnais: 2, pr_teach: 3, pr_morgan: 3,
  pr_hayreddin: 5, pr_tibau: 1, pr_hongryeon: 14, pr_ocelotl: 11, lair_amer_1_g2: 2 };
for (const [id, li] of Object.entries(samples)) assert.equal(Wanted.pirate(id).nativeLang, li, id);

for (const p of [...G.SEA_PIRATES, Wanted.pirate('lair_amer_1_g2')]) {
  assert.ok(G.LANGS[p.nativeLang], p.id);
  const id = Wanted.recruit(p, p.mate, havana.id);
  const d = G.MATE[id], m = { id, role: 'interp' };
  assert.equal(Cabins.nativeLang(m), p.nativeLang, p.id);
  assert.equal(d.lg[p.nativeLang], 3, p.id);
  if (p.zones.includes('amer')) assert.ok(d.lg[11] >= 2, p.id);
  if (p.zones.includes('sea')) assert.ok(d.lg[12] >= 2, p.id);
  s.mates = [];
  s.player.lg = {};
  assert.deepEqual(tavern.comm(d), { li: -1, lv: 0 }, p.id);
  s.player.lg = d.lg;
  assert.equal(tavern.comm(d).li, p.nativeLang, p.id);
  for (const key of Object.keys(d.lg)) {
    s.player.lg = { [key]: 3 };
    assert.deepEqual(tavern.comm(d), { li: +key, lv: d.lg[key] }, p.id);
  }
  s.player.lg = {};
  s.mates = [m];
  for (const key of Object.keys(d.lg)) {
    assert.equal(R.lang(+key), d.lg[key], p.id);
    assert.equal(R.langRead(+key), d.lg[key], p.id);
  }
}
assert.equal(G.MATE.pirate_pr_morgan.lg[0], 3);
assert.equal(G.MATE.pirate_pr_morgan.lg[11], 2);
assert.equal(G.MATE.barbarossa.lg[4], 1);
reset();
assert.deepEqual(G.MATES, original);

// 옛 일지에는 해적의 ID와 항구만 있다. 토착어 3단계와 배에서 익힌 말도 유지한다.
const id = 'pirate_pr_pedro', m = { id, role: 'first', lgx: { 14: 2 } };
reset({ wanted: { recruits: { pr_pedro: { id, port: merida.id } } }, mates: [m] });
Wanted.applyRecruits();
assert.equal(G.MATES.filter(d => d.id === id).length, 1);
assert.equal(Cabins.nativeLang(m), 0);
assert.equal(R.lang(0), 3);
assert.equal(R.lang(11), 3);
assert.equal(R.lang(14), 2);
// 두 언어 중 대화가 더 잘 통하는 쪽이 있으면 그쪽을 쓴다.
const old = reset({ capRoster: { out: { pr_morgan: 1 } } });
const morgan = G.MATE[old.wanted.recruits.pr_morgan.id];
old.player.lg = { 3: 1, 11: 3 };
assert.deepEqual(tavern.comm(morgan), { li: 11, lv: 2 });
assert.equal(morgan.lg[3], 3);
reset();
assert.deepEqual(G.MATES, original);
console.log('해적 ' + G.SEA_PIRATES.length + '명과 후임·사건 동료·옛 일지 시험 통과');
