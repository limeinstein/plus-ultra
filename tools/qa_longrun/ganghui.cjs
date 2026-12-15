/* 이름 입력과 엔터로 실제 제독 만들기 화면의 숨은 시작 조건을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
module.exports = async function ganghui(page, { nation, job, seed }) {
  await page.evaluate(async ({ nation, job, seed }) => {
    await G.Game.ensureGeo();
    G.State.markIntroSeen();
    G.U.rng = G.U.makeRng(seed);
    G.Game.go('create');
    for (const [group, value] of [['nat', nation], ['job', job]]) {
      document.querySelector('[data-g="' + group + '"][data-v="' + value + '"]').click();
    }
    // 모든 시험이 같은 시점의 초기 상태를 확인한 다음 각자 도시·항해로 넘어간다.
    const launch = G.Game.launch;
    G.Game.launch = async () => { G.Game.launch = launch; };
  }, { nation, job, seed });
  await page.fill('#nm', '이강희');
  await page.press('#nm', 'Enter');
  await page.waitForFunction(() => G.Game.state?.player?.name === '이강희');
  const info = await page.evaluate(() => {
    const s = G.Game.state, p = s.player;
    return { name: p.name, given: p.given, surname: p.surname, nation: p.nation, job: p.job,
      look: p.look, hero: G.Img.heroLook(), gold: p.gold, luck: p.luck, stats: p.st,
      maxStats: G.STATS.every(k => p.st[k.id] === 99),
      maxSkills: G.SKILLS.every(k => p.sk[k.id] === 3),
      maxLanguages: G.LANGS.every((_, i) => p.lg[i] === 3),
      ships: s.fleet.ships.map(sh => sh.type), crew: s.fleet.crew, start: G.U.dateNum(s.date) };
  });
  assert.equal(info.nation, nation);
  assert.equal(info.job, job);
  assert.equal(info.start, 14800501);
  assert.equal(info.surname, '이');
  assert.equal(info.given, '강희');
  assert.equal(info.look, 'ganghui');
  assert.equal(info.hero, 'ganghui');
  assert.equal(info.gold, 999999999);
  assert.equal(info.luck, 99);
  assert(info.maxStats && info.maxSkills && info.maxLanguages, JSON.stringify(info));
  assert.deepEqual(info.ships, ['geobukseon', 'galleon']);
  return info;
};
