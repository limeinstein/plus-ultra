/* 조선 모항에서 건물을 나온 뒤의 거리 곡을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ window: {}, document: { addEventListener() {} } });
for (const file of ['js/data/cities.js', 'js/data/music.js', 'js/systems/festival.js', 'js/systems/audio.js']) {
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'), context, { filename: file });
}
const G = context.window.G;
const home = G.CITY_DATA.find(c => c.name === '한양').id;
const state = { player: { home }, loc: { city: home }, day: 1 };
G.Game = { state };
const A = G.Audio;
const track = () => A.pick('town');

A.homecoming = true;
assert.equal(track(), '귀환');
for (const [kind, inside] of [['trade', '조선'], ['tavern', '주점'], ['palace', '왕궁']]) {
  A.setPlace(kind);
  assert.equal(track(), inside);
  A.setPlace(null);
  assert.equal(track(), '조선');
}

state.fest = { city: home, until: state.day + 1 };
A.setPlace('tavern');
assert.equal(track(), '주점');
A.setPlace(null);
assert.equal(track(), '귀환');
state.day++;
assert.equal(track(), '조선');

state.loc.city = G.CITY_DATA.find(c => c.name === '한산도').id;
delete G.MUSIC_FILES['주점'];
A.setPlace('tavern');
assert.equal(track(), '조선');
delete G.MUSIC_FILES['조선'];
A.setPlace(null);
assert.equal(track(), 'gen:korea');
state.loc.city = G.CITY_DATA.find(c => c.name === '리스본').id;
assert.equal(track(), '이베리아');
console.log('조선 건물 출입·귀환 잔치·음원 대체·리스본 거리 곡 통과');
