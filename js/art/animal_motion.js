/* 지도 원화에 적용하는 동물별 이동. 발견/저장 규칙과는 별개다. */
(function (G) {
  'use strict';
  var M = G.AnimalMotion = {}, tau = 2 * Math.PI;
  var families = {
    weight: 'elephant asianelephant mammoth brachio mokele',
    heavyTrot: 'rhino hippo tapir stego trike bison buffalo muskox yak',
    giraffe: 'giraffe okapi',
    bound: 'saiga chiru reindeer muskdeer moose oryx antelope nubianibex argali bighorn wildebeest vicuna prairiedog squirrel sable otter beaver redpanda meerkat lemur',
    knuckle: 'gorilla chimp', sloth: 'sloth koala', canopy: 'gibbon',
    tortoise: 'tortoise hyeonmu', lowWalk: 'komodo crocodile chameleon iguana marineiguana armadillo anteater platypus wombat porcupine skunk',
    scuttle: 'hermitcrab tarantula', buzz: 'lanternfly periodical orchidmantis fireflyriver tamamushi',
    wade: 'flamingo crane stork bncrane sacredibis siberiancrane ploverbird',
    ostrich: 'ostrich emu trex', road: 'roadrunner', kiwi: 'kiwi',
    soar: 'albatross frigatebird condor', glide: 'eagle baldeagle falcon snowyowl roc hornbill',
    dart: 'toucan vinousbird parrot budgie', hover: 'hummingbird', bat: 'flyingfox',
    ribbon: 'electriceel f_oarfish sea-serpent jormungandr dragon sea-dragon bakunawa nessie',
    fluke: 'humpback whale dolphin boto narwhal', flipper: 'sealion dugong manatee penguin magellanpenguin emperorpenguin antpeople',
    seal: 'baikalseal walrus', paddle: 'mallard platypus seaotter', jet: 'f_giantsquid kraken',
    octopus: 'giant-octopus', jelly: 'jellyfish', ray: 'manta', waterWalk: 'lobster hermitcrab'
  };
  var overrides = {};
  Object.keys(families).forEach(function (name) {
    families[name].split(' ').forEach(function (id) {
      (overrides[id] || (overrides[id] = [])).push(name);
    });
  });
  var groundKinds = {
    hoof: 'horse', camel: 'camel', elephant: 'weight', rhino: 'heavyTrot', hippo: 'heavyTrot',
    split: 'bound', bear: 'bear', hand: 'primate', lizard: 'lowWalk', insect: 'crawl',
    bird: 'wade', ostrich: 'ostrich', raptor: 'ostrich', web: 'waddle', hop: 'hop', frog: 'frog', snake: 'snake',
    small: 'lowWalk'
  };
  var airKinds = { bird: 'flap', flutter: 'butterfly' };
  // 도감에만 원화가 있던 동물. 발견 조건은 그대로 두고 지도용 옆모습만 연결한다.
  var field = {}, tile = 220;
  [
    [183, 'hand', 'canopy', 191, 176], [191, 'ostrich', 'dodo', 206, 208],
    [201, 'water', 'flipper', 208, 93], [202, 'water', 'fluke', 208, 126],
    [203, 'water', 'ray', 186, 127], [204, 'water', 'fish', 198, 99],
    [498, 'small', 'bear', 199, 125], [500, 'ostrich', 'dodo', 164, 197],
    [501, 'water', 'seahorse', 94, 180], [502, 'water', 'octopus', 208, 154],
    [503, 'water', 'float', 177, 197], [504, 'water', 'anchored', 197, 155],
    [506, 'water', 'fish', 199, 115], [511, 'water', 'jet', 196, 159],
    [512, 'water', 'waterWalk', 203, 101], [517, 'insect', 'buzz', 196, 119],
    [518, 'insect', 'scuttle', 198, 138], [777, 'dog', 'bound', 198, 142],
    [779, 'lizard', 'lowWalk', 208, 104], [783, 'hand', 'primate', 201, 154],
    [795, 'hippo', 'heavyTrot', 196, 122], [801, 'water', 'fluke', 208, 74],
    [802, 'water', 'fluke', 208, 94], [803, 'water', 'fluke', 200, 118],
    [804, 'water', 'ribbon', 198, 97], [805, 'water', 'waterWalk', 177, 100],
    [806, 'water', 'fish', 188, 79], [807, 'water', 'ribbon', 164, 93],
    [808, 'water', 'anchored', 208, 151], [809, 'water', 'drift', 163, 101],
    [811, 'insect', 'inch', 179, 68], [812, 'insect', 'buzz', 154, 122],
    [815, 'insect', 'scuttle', 208, 181]
  ].forEach(function (r, i) {
    var id = 'ds_' + r[0], slot = i % 16, name = r[2], w = r[3], h = r[4];
    var bounds = [slot % 4 * tile + Math.floor((tile - w) / 2),
      Math.floor(slot / 4) * tile + Math.floor((tile - h) / 2), w, h];
    field[id] = { kind: r[1], natural: true, slot: slot, bounds: bounds,
      key: 'animal-tracking/field-motion-' + (1 + Math.floor(i / 16)) };
    (overrides[id] || (overrides[id] = [])).push(name);
  });
  // 관찰용 새의 그림은 발견 반경이나 재관찰 보상에 등록하지 않는다.
  ['ds_487', 'ds_788', 'ds_789', 'ds_792', 'ds_793'].forEach(function (id, i) {
    var r = G.WILD_ATLAS && G.WILD_ATLAS[id + '0'];
    if (!r) return;
    field[id] = { kind: 'bird', natural: true, slot: 0, bounds: r.slice(1, 5),
      key: 'animal-tracking/wild-' + r[0] };
    overrides[id] = [['dart', 'flap', 'soar', 'glide', 'dart'][i]];
  });
  M.profile = function (id) { return field[id] || null; };
  M.originalFlight = function (d) {
    var profile = G.AnimalTracking.profile(d);
    return !!(profile && (profile.kind === 'bird' && G.FX.animalEncounter.groundBirds.indexOf(d.id) < 0 ||
      G.Birds && (G.Birds.kinds[d.id] === 'fly' || G.Birds.isButterfly(d))));
  };
  M.kind = function (d, motion) {
    var profile = G.AnimalTracking.profile(d);
    if (!d) return null;
    var c = G.FX.animalMotion, names = overrides[d.id] || [], kind = profile && profile.kind;
    if (motion === 'fly') return names.find(function (name) { return c.air[name]; }) || airKinds[kind] || 'flap';
    if (motion === 'swim') return names.find(function (name) { return c.water[name]; }) || (kind === 'snake' ? 'ribbon' : 'fish');
    return names.find(function (name) { return c.steps[name] || name === 'canopy'; }) || groundKinds[kind] || 'walk';
  };
  M.scene = function (d, scene) {
    var kind = G.AnimalTracking.profile(d).kind;
    if (scene === 'sea') return kind === 'bird' || kind === 'flutter' ? 'fly' : 'swim';
    if (G.FX.animalEncounter.groundBirds.indexOf(d.id) >= 0) return 'walk';
    if (kind === 'bird' || kind === 'flutter' || (overrides[d.id] || []).indexOf('buzz') >= 0) return 'fly';
    return M.kind(d, 'walk') === 'canopy' ? 'climb' : 'walk';
  };
  function unit(t) { return Math.max(0, Math.min(1, t)); }
  function smooth(t) { t = unit(t); return t * t * (3 - 2 * t); }
  function frac(t) { return t - Math.floor(t); }
  function beat(t, frequency) { return Math.sin(t * frequency * tau); }
  M.flight = function (d, t) {
    var name = M.kind(d, 'fly'), c = G.FX.animalMotion.air[name];
    var cycle = frac(t * c[0]), bank = beat(t, name === 'hover' ? 1.35 : .39);
    var active = name === 'soar' ? smooth(1 - frac(t / 4.8) / .28) :
      name === 'glide' ? smooth(1 - frac(t / 2.6) / .54) :
      name === 'dart' ? smooth(1 - frac(t / 1.33) / .72) : 1;
    return { phase: cycle, active: active, scale: c[3],
      lift: c[2] * (1 + bank * (name === 'butterfly' || name === 'bat' ? .32 : .16) + beat(t, c[0]) * active * .07),
      pitch: bank * (name === 'soar' || name === 'bat' ? .20 : .12) };
  };
  // 뛰고 착지할 때 실제 자리를 옮긴다. 짧은 도약 사이에는 땅에 머문다.
  M.progress = function (d, t, duration, motion) {
    var name = M.kind(d, motion);
    var c = G.FX.animalMotion;
    var hop = name === 'frog' ? c.frog : null;
    if (name === 'hop') hop = [G.FX.animalStride.hop.hz, G.FX.animalStride.hop.air];
    if (name === 'road' && motion === 'run') {
      var dash = Math.max(0, t) / duration;
      return unit(.64 * smooth(dash / .42) + .36 * smooth((dash - .56) / .44));
    }
    if (!hop && name !== 'hover' && name !== 'jet' && name !== 'jelly' && name !== 'octopus') return unit(t / duration);
    var hz = hop ? hop[0] : name === 'hover' ? 1.43 : c.water[name][0];
    var cycle = Math.max(0, t * hz), p = frac(cycle);
    var stride = hop ? smooth(p / hop[1]) : name === 'hover' ? smooth((p - .36) / .64) : p + .69 * Math.sin(tau * p) / tau;
    return unit((Math.floor(cycle) + stride) / (duration * hz));
  };
})(window.G = window.G || {});
