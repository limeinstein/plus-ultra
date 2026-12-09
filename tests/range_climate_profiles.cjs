/* 산맥 기후의 지면·수목 공용 격자와 대표 구간을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({window:{G:{}}});
for (const name of [
  'core/util', 'data/seafx', 'data/landscapes', 'data/terrain_regions', 'world/geo', 'world/terrain'
]) {
  const file = path.join(__dirname, '..', 'js', name + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, {filename:file});
}
const G = context.window.G;
const ranges = G.REGIONAL_TERRAIN.filter(site => site.spines);
const sample = G.Terrain.rangeClimateAt;
assert.equal(ranges.length, 40);
assert.equal(new Set(ranges.map(r => r.climate)).size, 6);
for (const range of ranges) {
  const look = sample(range.lon, range.lat);
  assert.ok(look && look.strength > .5, range.name + '의 원화와 산기슭이 이어져야 한다');
  assert.ok(Object.values(look).every(v => v >= 0 && v <= 1.001), range.name);
}
assert.ok(sample(6.36,44.92).ice > .9);
assert.ok(sample(53.68,28.66).wet < .1);
assert.ok(sample(76.51,11.41).wet > .95);
assert.ok(sample(128.92,37.16).wet > .5 && sample(128.92,37.16).wet < .7);
assert.ok(sample(38.37,13.24).grass > .95);
assert.ok(sample(-149.2,68.2).tundra > .95);
assert.ok(sample(145,-17).wet > .9 && sample(151,-32).wet < .7, '대분수령의 남북 기후');
assert.deepEqual(sample(-179,-85), sample(181,-85), '날짜변경선에서 이어져야 한다');
assert.equal(sample(-140,0), null, '산맥에서 멀리 떨어진 곳');
console.log('RANGE_CLIMATE_PROFILES_OK', ranges.length);
