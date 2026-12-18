/* 아시아→지중해 자동항해 목록이 아프리카 우회 항로와 보급을 반영하는지 확인한다. */
'use strict';
const assert = require('assert');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
global.window = { G: {} };
global.G = window.G;
require(path.join(ROOT, 'js/core/util.js'));
require(path.join(ROOT, 'js/data/cities.js'));
G.Game = { state: { date: { y: 1500, m: 1, d: 1 }, routes: {} } };
G.Geo = { wrapLon: lon => ((lon + 180) % 360 + 360) % 360 - 180 };
let speed = 1;
G.Plan = { avgSpeed: () => speed };
// 이 시험에서는 구간마다 같은 속력으로 항해하며 입항 대기는 없다.
G.BALANCE = { fleetSize: 5, sailingEstimate: { approachDays: 0 } };
G.R = { cityExists: () => true, portDays: () => 0, sailingDays: p => G.Nav.length(p) / speed };
G.UI = {};
G.Scenes = { city: { B: {} } };
let pathCalls = 0;
G.Nav = { ready: () => true, length: p => p.slice(1).reduce((sum, q, i) =>
  sum + Math.hypot(G.Geo.wrapLon(q[0] - p[i][0]), q[1] - p[i][1]), 0), seaPath: (lo, la, toLo, toLa) => {
  pathCalls++;
  return [[lo, la], [20, -36], [toLo, toLa]];
} };
require(path.join(ROOT, 'js/systems/routes.js'));
require(path.join(ROOT, 'js/city/harbor.js'));

(async () => {
  const RT = G.Routes, H = G.Scenes.city.B.harbor;
  const asia = 152, africa = 101, europe = 0, egypt = 78;
  RT.record(asia, africa, 30);
  RT.record(africa, europe, 90);
  RT.record(europe, egypt, 35);
  const before = pathCalls;
  const dests = H.autoDests(G.CITY_DATA[asia]);
  const lisbon = dests.find(x => x.c.id === europe);
  const alexandria = dests.find(x => x.c.id === egypt);
  assert.strictEqual(lisbon.days, 120, '유럽까지는 익힌 항로 두 구간의 날수를 더한다');
  assert.strictEqual(alexandria.days, 155, '이집트는 유럽에 이른 뒤 지중해 구간까지 더한다');
  assert(dests.indexOf(lisbon) < dests.indexOf(alexandria), '아시아에서 이집트가 유럽보다 가까운 항구로 나오지 않는다');
  assert(alexandria.days > 130 && lisbon.days <= 130, '목적지를 누르기 전부터 이집트행 보급 부족을 판별한다');
  assert.strictEqual(pathCalls, before, '목록은 목적지마다 무거운 길찾기를 실행하지 않는다');

  // 정확히 잰 길은 옛 최단 기록보다 우선하고 함대 속력에 맞춰 다시 환산한다.
  const measured = RT.estDays(asia, africa);
  await Promise.resolve();
  assert.strictEqual(RT.roughDays(asia, africa).days, measured);
  assert.notStrictEqual(measured, 30, '옛 30일 기록과 현재 함대의 예상은 다를 수 있다');
  assert.strictEqual(RT.roughDays(asia, europe).days, measured + 90, '새로 잰 구간이 경유 항로 캐시에도 반영된다');
  speed = 0.5;
  await Promise.resolve();
  assert.strictEqual(RT.roughDays(asia, africa).days, RT.estDays(asia, africa), '함대 속력이 바뀌면 이미 잰 길의 날수도 바뀐다');
  // 두 부두가 가까워도 물길을 확인하지 못하면 직선으로 바꾸지 않는다.
  G.BALANCE.sailingEstimate.nearDegrees = 10;
  G.BALANCE.sailingEstimate.historyFactor = 3;
  G.FX = { loop: { nearRouteSteps: 2 } };
  let closed = 0;
  G.Nav.seaPathSteps = function* () {
    try { yield; yield; throw Error('목록에서 탐색 한도 초과'); } finally { closed++; }
  };
  RT.record(58, 57, 120);
  assert.equal(RT.roughDays(58, 57).days, 120);
  assert.equal(closed, 1);
  assert.equal(RT.measured(58, 57), false);
  G.Nav.seaPathSteps = function* () { return null; };
  assert.equal(RT.roughDays(58, 57).days, 120);
  assert.equal(RT.measured(58, 57), false);
  console.log('통과 — 아시아→유럽→이집트 경유 날수·정렬·보급, 선속 변경, 근거리 탐색 중단·길 없음');
})().catch(e => { console.error(e); process.exitCode = 1; });
