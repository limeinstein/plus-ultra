/* 회차가 빠지거나 같은 판을 다시 센 경우, 시작 조건·날짜·진행량에 문제가 있는 경우 실패한다.
   node tools/qa_longrun/check_travel1600.cjs [--ganghui | --full-fleet | --pirate-king] */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const king = process.argv.includes('--pirate-king');
const full = king || process.argv.includes('--full-fleet'), egg = full || process.argv.includes('--ganghui');
const dir = path.resolve(process.env.OUT || 'artifacts/qa-travel-1480-1600/' + (king ? 'pirate-king-hc' : full ? 'full-fleet' : egg ? 'ganghui' : 'runs'));
const count = +(process.env.COUNT || 20), first = +(process.env.FIRST || 1);
const results = [], seeds = new Set();
for (let id = first; id < first + count; id++) {
  const file = path.join(dir, String(id).padStart(2, '0') + '.json');
  const r = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(r.id, id);
  assert(!r.failure, r.failure);
  assert.deepEqual(r.errors, []);
  assert(!seeds.has(r.seed), '중복 난수 ' + r.seed);
  seeds.add(r.seed);
  assert.equal(r.start, 14800501);
  assert.equal(r.end, 16000101);
  assert.equal(r.days, 43708);
  assert.equal(r.times.day.count, r.days);
  assert.equal(r.times.year.count, 120);
  assert.equal(r.samples.length, 13);
  assert.equal(!!r.egg, egg);
  if (egg) {
    const e = r.egg;
    assert.equal(e.name, '이강희');
    assert.equal(e.look, 'ganghui');
    assert.equal(e.hero, e.look);
    assert(e.maxStats && e.maxLanguages && e.maxSkills && e.luck === 99 && e.gold === 999999999);
    assert.deepEqual(e.ships, ['geobukseon', 'galleon']);
  }
  r.samples.forEach((s, i) => {
    assert.equal(s.date, !i ? r.start : (i === 12 ? 1599 : 1480 + 10 * i) * 10000 + 101);
    assert(s.sailDays > 0 && s.sailDistance > 0 && s.walkDays > 0 && s.walkDistance > 0);
    assert(s.simSeconds > 0 && s.ships > 1);
    if (egg) {
      if (full) {
        const f = s.loadout;
        assert.equal(f.verified, 7);
        assert.equal(f.count, 7);
        assert.equal(f.crew, f.crewPerShip * 7);
        assert.equal(f.totalGuns, f.ports * 7);
        assert(f.guns && f.figure && f.rig > 0 && f.date >= s.date && f.date <= s.end);
        assert.deepEqual(s.fleet, Array(7).fill(f.type));
      } else assert.deepEqual(s.fleet, r.egg.ships);
      if (s.generation === 1) assert.equal(s.admiral, r.egg.name);
    }
  });
  if (king) {
    const k = r.king;
    assert(k.inherited && k.achieved >= k.start && k.achieved < 15300101);
    assert.equal(k.title, '해적왕');
    assert.equal(k.name, r.egg.name);
    assert.equal(k.wins, 35);
    assert.equal(new Set(k.ports).size, 7);
    const trips = [k, ...(r.successorKings || [])];
    // 계승 규칙이 바뀌기 전에 만든 보고서에는 첫 제독의 원정만 있다.
    if (k.generation) {
      assert.deepEqual(trips.map(t => t.generation), [1, 2, 3]);
      assert.deepEqual(k.history, trips.slice(0, 2).map(t => ({ gen: t.generation, d: t.achieved })));
    }
    for (const trip of trips) {
      const victories = trip.battles.filter(b => b.won);
      assert.equal(victories.length, 35);
      assert.equal(new Set(victories.map(b => b.id)).size, 35);
      assert.equal(trip.title, '해적왕');
      assert.deepEqual(trip.ports, k.ports);
      assert(trip.start <= trip.achieved && trip.achieved <= r.end);
      for (const z of ['med', 'atl', 'north', 'amer', 'ind', 'sea', 'east']) {
        assert.deepEqual(victories.filter(b => b.zone === z).map(b => b.chief), [false, false, false, true, true]);
      }
    }
    for (const {loadout: f} of [...r.samples, ...trips.flatMap(t => t.battles)]) {
      assert(f.verified === 7 && f.crew === f.crewPerShip * 7 && f.ports * 7 === f.totalGuns);
      assert(f.gunId === 'hcannon' && f.ammo === 'heavy' && f.figId === 'michael' && f.rig === 3);
    }
  }
  results.push(r);
}
function sum(rows, value) { return rows.reduce((total, row) => total + value(row), 0); }
function counts(rows, key) {
  const out = {};
  for (const r of rows) out[r[key]] = (out[r[key]] || 0) + 1;
  return out;
}
const samples = results.flatMap(r => r.samples), times = {};
for (const key of Object.keys(results[0].times)) {
  const rows = results.map(r => r.times[key]);
  times[key] = { count: sum(rows, t => t.count), over50: sum(rows, t => t.over50), max: Math.max(...rows.map(t => t.max)) };
}
const summary = { runs: results.length, start: results[0].start, end: results[0].end,
  ganghui: results.filter(r => r.egg).length, nations: counts(results, 'nation'), jobs: counts(results, 'job'),
  days: sum(results, r => r.days), successions: sum(results, r => r.heirs.length),
  checkpoints: samples.length, generations: counts(samples, 'generation'), terrain: counts(samples, 'terrain'),
  seaDays: sum(samples, s => s.sailDays), landDays: sum(samples, s => s.walkDays),
  combatSeconds: +sum(samples, s => s.simSeconds).toFixed(2),
  withProjectiles: samples.filter(s => s.balls > 0).length, endedInSample: samples.filter(s => s.ended).length,
  shipsVerified: full ? sum(samples, s => s.loadout.verified) : undefined,
  loadouts: full ? counts(samples.map(s => s.loadout), 'name') : undefined,
  times, errors: sum(results, r => r.errors.length) };
if (king) {
  const battles = results.flatMap(r => r.king.battles);
  const successors = results.flatMap(r => r.successorKings || []);
  const rebel = successors.flatMap(r => r.battles);
  summary.successors = { runs: results.filter(r => r.successorKings).map(r => r.id),
    achieved: successors.length, battles: rebel.length, wins: rebel.filter(b => b.won).length,
    chiefs: rebel.filter(b => b.won && b.chief).length, shipsVerified: sum(rebel, b => b.loadout.verified) };
  summary.king = { achieved: results.length, inherited: results.filter(r => r.king.inherited).length,
    held: sum(results, r => r.king.ports.length), battles: battles.length, wins: battles.filter(b => b.won).length,
    chiefs: battles.filter(b => b.won && b.chief).length, dates: counts(results.map(r => r.king), 'achieved'),
    withProjectiles: battles.filter(b => b.peakBalls > 0).length, shipsVerified: sum(battles, b => b.loadout.verified) };
}
console.log(JSON.stringify(summary, null, 2));
