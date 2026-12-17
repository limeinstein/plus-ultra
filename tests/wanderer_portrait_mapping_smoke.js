/* 철새 얼굴상·무릎상 연결 검사 — node tests/wanderer_portrait_mapping_smoke.js */
'use strict';
const path = require('path');
const assert = require('assert');
const ROOT = path.resolve(__dirname, '..');
global.window = { G: {} };
global.G = window.G;
[
  'js/core/util.js', 'images/manifest.js', 'js/core/images.js',
  'js/data/people.js', 'js/data/wanderers.js', 'js/data/cities.js',
  'js/art/paint.js', 'js/art/portrait.js', 'js/systems/wanderers.js',
  'js/data/portraitfaces.js'
].forEach(p => require(path.join(ROOT, p)));

const retired = [
  'portraits/fairy-tales/snow_white',
  'portraits/fairy-tales/little_mermaid'
];
const keys = new Set();
for (const [nat, nation] of Object.entries(G.WANDER_NATIONS)) {
  for (const gender of ['m', 'f']) {
    for (const type of Object.keys(G.WANDER_TYPES)) {
      for (const key of G.Wander.facePool(nation.style, gender, type, nat)) keys.add(key);
    }
  }
}
const missing = [...keys].filter(key => !G.Img.has(key) || !G.Img.has(key + '_half'));
const unmeasured = [...keys].filter(key => !G.PORTRAIT_FACES[key] || !G.PORTRAIT_FACES[key + '_half']);
assert.deepStrictEqual(missing, [], '모든 철새 후보에 같은 경로의 얼굴상·무릎상이 있어야 한다');
assert.deepStrictEqual(unmeasured, [], '모든 철새 후보의 얼굴 자리를 재어야 한다');

const northWomen = G.Wander.facePool('ne', 'f', 'nav');
retired.forEach(key => assert(northWomen.includes(key), key + '를 북유럽권 여성 철새가 쓴다'));
retired.forEach((key, i) => {
  const id = 'wd_portrait_test_' + i;
  const d = { id, name: '시험 철새 ' + i, g: 'f', wd: true, role: 'maid', style: 'ne', st: [50, 50, 50, 50], sk: {}, face: key, halfKey: key + '_half' };
  G.MATES.push(d); G.MATE[id] = d;
  const face = G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(id)));
  const half = G.Img.pick(G.Img.chain.mateHalf(id));
  assert.strictEqual(face, key);
  assert.strictEqual(half, key + '_half');
});

const legacy = {
  id: 'wd_portrait_legacy', name: '옛 저장 철새', g: 'f', wd: true,
  role: 'maid', style: 'ne', st: [50, 50, 50, 50], sk: {},
  face: retired[0], zones: [], home: null
};
const legacyPool = {
  id: 'wd_portrait_pool_legacy', name: '라미 마레즈', g: 'm', wd: true, local: 'egypt',
  type: 'nav', role: 'captain', style: 'is', st: [50, 50, 50, 50], sk: {},
  face: 'portraits/pools/mates/eg/m/06', halfKey: 'portraits/pools/mates/eg/m/06_half', zones: [], home: null
};
G.Game = { state: { date: { y: 1500 }, wander: { defs: { [legacy.id]: legacy, [legacyPool.id]: legacyPool } } } };
G.MATE_RANGE = G.MATE_RANGE || {};
G.Wander.apply();
assert.strictEqual(legacy.halfKey, retired[0] + '_half', '옛 저장에도 같은 사람의 무릎상을 고정한다');
assert(!/^portraits\/pools\//.test(legacyPool.face), '옛 얼굴-몸 합성 묶음을 완성된 초상으로 교체한다');
assert.strictEqual(legacyPool.halfKey, legacyPool.face + '_half', '교체한 얼굴과 같은 무릎상을 저장한다');
const shownFace = G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(legacyPool.id)));
const shownHalf = G.Img.pick(G.Img.chain.mateHalf(legacyPool.id));
assert.strictEqual(shownFace, legacyPool.face, '라미 마레즈형 옛 저장의 표시 얼굴을 교체한다');
assert.strictEqual(shownHalf, shownFace + '_half', '라미 마레즈형 옛 저장의 표시 무릎상이 정확히 같은 사람이다');

// 제보 #72: 여성 철새에게 남성·다른 문화권의 얼굴이 저장된 경우도 불러오며 교정한다.
const maria = {
  id: 'wd_maria_ronaldo', name: '마리아 호날두', g: 'f', wd: true, nat: 'PT',
  type: 'nav', role: 'maid', style: 'ib', st: [50, 50, 50, 50], sk: {},
  face: 'portraits/npc-roles/is/priest', halfKey: 'portraits/npc-roles/is/priest_half', zones: [], home: null
};
G.Game.state.wander.defs[maria.id] = maria;
G.Wander.apply();
const ibWomen = G.Wander.facePool('ib', 'f', 'nav');
assert(ibWomen.includes(maria.face), '마리아 호날두의 저장된 남성 얼굴을 이베리아 여성 후보로 교정한다');
const corrected = maria.face;
assert.strictEqual(G.Img.pick(G.Img.chain.mateHalf(maria.id)), corrected + '_half');
assert.strictEqual(G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(maria.id))), corrected);
G.Wander.apply();
assert.strictEqual(maria.face, corrected, '반복해서 불러와도 교정된 얼굴을 유지한다');

// 같은 ID를 다시 불러와도 옛 얼굴 캐시나 저장된 다른 사람의 몸을 쓰지 않는다.
const reloaded = Object.assign({}, maria, {
  face: ibWomen.find(k => k !== corrected), halfKey: 'portraits/npc-roles/is/priest_half'
});
G.MATE[maria.id] = reloaded;
assert.strictEqual(G.Img.pick(G.Img.chain.mateHalf(maria.id)), reloaded.face + '_half');
assert.strictEqual(G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(maria.id))), reloaded.face);
assert.strictEqual(reloaded.name, '마리아 호날두');
assert.strictEqual(reloaded.g, 'f');

// 같은 고장의 고유 원화가 모두 배정된 옛 일지에서도 발견 대화에 예비 초상 한 쌍을 쓴다.
const exhausted = {
  id: 'wd_1494_exhausted', name: '마이클 제라드', g: 'm', wd: true, nat: 'EN',
  type: 'nav', role: 'sailor', style: 'ne', st: [50, 50, 50, 50], sk: {}, drawPortrait: true,
  face: null, halfKey: null, zones: [], home: null
};
G.Game.state.wander.defs[exhausted.id] = exhausted;
G.Wander.apply();
const borrowedFace = G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(exhausted.id)));
assert(G.Wander.facePool('ne', 'm', 'nav').includes(borrowedFace));
assert.strictEqual(G.Img.pick(G.Img.chain.mateHalf(exhausted.id)), borrowedFace + '_half');
assert.strictEqual(exhausted.face, null, '예비 원화를 고유 초상으로 일지에 저장하지 않는다');
G.Wander.apply();
assert.strictEqual(G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(exhausted.id))), borrowedFace);

// 이전 일지에서 공용 초상을 빌리던 첫 도시 후보도 자기 초상으로 돌아온다.
const kit = { ...exhausted, id: 'wd_start_38_nav', name: '킷 펜윅', borrowedFace };
G.Game.state.wander.defs[kit.id] = kit;
G.Wander.apply();
assert.strictEqual(kit.face, 'portraits/mates/' + kit.id);
assert.strictEqual(kit.halfKey, kit.face + '_half');
assert(!kit.borrowedFace && !kit.drawPortrait);

// 같은 문화권 양식도 국적·성별·직업을 구분하고 한 원화를 둘에게 주지 않는다.
const assigned = new Set();
for (const [nat, group] of Object.entries(G.WANDER_JOB_PORTRAITS)) {
  for (const [g, jobs] of Object.entries(group)) {
    for (const [type, person] of Object.entries(jobs)) {
      const style = G.WANDER_NATIONS[nat].style;
      const d = { id: 'wd_test_' + person, wd: true, name: person, nat, style, g, type, sk: {}, zones: [] };
      G.Wander.fixPortrait(d);
      const key = 'portraits/mates/' + person;
      assert.strictEqual(d.face, key);
      assert.strictEqual(d.halfKey, key + '_half');
      assert(!G.Wander.facePool(style, g === 'f' ? 'm' : 'f', type, nat).includes(key));
      assert(!G.Wander.facePool(style, g, type, 'TR').includes(key));
      assert(!G.Wander.facePool(style, g, 'gun', nat).includes(key));
      const old = { ...d, drawPortrait: true, face: null, halfKey: null };
      assert.strictEqual(G.Wander.fixPortrait(old).face, key, '공용 얼굴을 쓰던 일지에 새 직업 초상을 배정한다');
      const saved = G.Wander.facePool(style, g, type, nat).find(k => k !== key);
      assert(saved && G.Wander.fixPortrait({ ...d, face: saved }).face === saved, '이미 배정된 얼굴은 유지한다');
      G.Game.state.wander.defs[d.id] = d;
      const other = G.Wander.fixPortrait({ ...d, id: d.id + '_other' });
      assert.notStrictEqual(other.face, key);
      assigned.add(key);
    }
  }
}
assert.strictEqual(assigned.size, 12);
G.Wander.apply();
for (const key of assigned) {
  const id = 'wd_test_' + key.split('/').pop();
  assert.strictEqual(G.Img.pick(G.Art.portraitKeys(G.Art.mateSpec(id))), key);
  assert.strictEqual(G.Img.pick(G.Img.chain.mateHalf(id)), key + '_half');
}

console.log('통과 — 철새 얼굴 후보 ' + keys.size + '쌍, 누락 0쌍, 옛 합성 묶음·남성 얼굴 교정, 같은 ID 재로딩, 여성 얼굴·무릎상 일치');
