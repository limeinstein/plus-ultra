/* 이강희의 해적왕 원정과 후계자의 반란 진압. 두목 출현과 승패·보상은 게임에 맡긴다. */
'use strict';
module.exports = function pirateKing() {
  G.qaPirates = async function ({ id, port, settle, check, date, sleep }) {
    const { Game, Lair, Achieve, Ships, U, UI, Scenes, qaFleet } = G;
    const s = Game.state, battle = Scenes.battle, battles = [], ports = [];
    const initialWins = s.stats.wins, start = date();
    const generation = s.player.generation || 1, rebel = generation > 1;
    check(!Lair.securedCount() && !Achieve.done('pirateking') && (rebel ? Lair.heldCount() === 7 : s.player.name === '이강희'), '원정 시작 조건');
    // 대사와 결과 표시 대기만 줄인다. 업적 판정과 보상, 전투 후 귀환까지 기다린다.
    const delay = U.sleep, show = Achieve.scene, story = G.Hist.withScene;
    U.sleep = async () => {};
    Achieve.scene = async () => {};
    G.Hist.withScene = async (key, title, play) => play();
    function offshore(d, chief) {
      let best, clearance = -1;
      for (let i = 0; i < 48; i++) for (let j = 1; j <= 8; j++) {
        const a = i * Math.PI / 24, r = j * (chief ? .27 : .65);
        const lon = d.dock[1] + r * Math.cos(a), lat = d.dock[0] + r * Math.sin(a);
        if (Ships.zone(lon, lat) !== d.zone || !G.Geo.isSea(lon, lat, .2)) continue;
        const depth = Ships.offshore(lon, lat);
        if (depth > clearance) { best = { lon, lat }; clearance = depth; }
      }
      check(best, d.place + ' 앞바다 없음');
      return best;
    }
    async function fight(d, cap, no) {
      const z = d.zone;
      await port();
      const wait = cap ? 1 : Lair.chiefWait(z);
      if (wait) Game.passDays(wait);
      qaFleet.fit();
      s.loc = { mode: 'sea', ...offshore(d, !cap), heading: 0 };
      Game.go('sea', { fresh: true });
      const npc = cap ? { kind: 'pirate', n: 4, K: .8, cap: { ...cap }, zone: z,
        ships: Ships.enemyTypes('pirate', z, null, 4, .8, s.date.y) } : Lair.spawn([]);
      if (!cap) {
        check(npc?.lairChief === z && npc.chiefNo === no && !!npc.rebellion === rebel, d.place + ' 두목 출현 오류');
        if (rebel) Lair.engage(npc);
      }
      const wins = s.stats.wins;
      Game.go('battle', { npc });
      const rt = battle.runtime(), loadout = qaFleet.report();
      check(loadout?.verified === 7 && (npc.fightZone || npc.lairChief) === z, z + ' 함대·전장 오류');
      battle.pause(false);
      let peakBalls = 0;
      for (let i = 0; i < 4000 && !rt.over && Game.scene === battle; i++) {
        // 서로 멀리 떨어진 채 교전이 이어지면 기함도 자동 교전으로 전환하고 함대에 명령을 보낸다.
        if (i && i % 600 === 0) {
          rt.sel = rt.myFlag;
          document.querySelector('.ord-btn[data-order="free"]').click();
          rt.sel = null;
          const order = i % 1200 ? 'focus' : 'free';
          document.querySelector('.ord-btn[data-order="' + order + '"]').click();
        }
        battle.update(.1);
        peakBalls = Math.max(peakBalls, rt.balls.length);
        if (rt.busy || UI.busy()) await settle();
      }
      check(rt.over, npc.cap.name + ' 해전 지연 ' + rt.simT);
      const deadline = performance.now() + 16000;
      while (Game.scene === battle) {
        await sleep(0);
        await settle();
        check(performance.now() < deadline, npc.cap.name + ' 귀환 지연 ' + UI.modalRoot().innerText.slice(0, 80));
      }
      const won = s.stats.wins === wins + 1;
      battles.push({ zone: z, captain: npc.cap.name, id: npc.cap.id, chief: !cap, enemies: npc.n, wait, loadout,
        peakBalls, seconds: +rt.simT.toFixed(2), won, held: Lair.heldCount(), secured: Lair.securedCount() });
      const beat = rebel ? Lair.revolt(z).beat : Lair.st().beat[z];
      check(!won || (cap ? Lair.kills(z).includes(cap.id) : beat === no + 1), z + ' 전과 누락');
      return won;
    }
    try {
      for (const d of Lair.list()) {
        const z = d.zone, crew = (rebel ? G.Captains.namedFree(z) : G.SEA_PIRATES).filter(c => c.lair === z);
        check(crew.length === 3 && (rebel ? Lair.hunting(z) : !Lair.revealed(z)), z + ' 명부 확인 실패 ' + crew.length);
        for (const [i, cap] of [...crew, null, null].entries()) {
          let attempts = 0;
          while (!await fight(d, cap, i - crew.length)) check(++attempts < 5, z + ' 재도전 횟수 초과');
          if (i === 2) check(rebel ? !Lair.hunting(z) : Lair.revealed(z) && !Lair.held(z), z + ' 발견 누락');
        }
        check(Lair.held(z) && Lair.securedCount() === ports.length + 1, d.place + ' 평정 실패');
        ports.push(d.place);
        check(Achieve.done('pirateking') === (ports.length === 7), '업적 지급 시점 오류');
        await window.progress({ id, generation, date: date(), place: d.place, held: ports.length, wins: s.stats.wins - initialWins });
      }
    } finally {
      U.sleep = delay; Achieve.scene = show; G.Hist.withScene = story;
    }
    const wins = s.stats.wins - initialWins;
    check(wins === 35 && Achieve.progress(Achieve.get('pirateking')).done, '해적왕 달성 누락');
    const fleet = qaFleet.fit();
    await port();
    return { start, generation, achieved: s.achv.pirateking.d, title: Achieve.get('pirateking').title,
      name: s.player.name, wins, ports, fleet, battles };
  };
};
