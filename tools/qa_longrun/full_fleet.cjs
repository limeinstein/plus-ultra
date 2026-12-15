/* 장기 시험과 화면 측정에서 같은 7척을 쓴다. 이 파일은 시험용 브라우저 안에서만 실행한다. */
'use strict';
module.exports = function fullFleet(recommended) {
  const { Game, R, Ships, Scenes, BALANCE } = G;
  const yard = Scenes.city.B.shipyard, s = Game.state;
  const check = (v, text) => { if (!v) throw Error(G.U.dateNum(s.date) + ' ' + text); };
  let loadout, battleReport, f;
  function fit() {
    f = s.fleet;
    // 시대에 맞는 실제 조선소 목록에서 고른다. 동률이면 내구력, 다음은 최대 선원 수로 정한다.
    const byType = new Map();
    for (const c of G.CITY_DATA) {
      if (!c?.port || c.lair || !R.cityExists(c)) continue;
      for (const key of yard.types(c)) {
        if (!byType.has(key) && G.SHIP[key].lv <= Ships.techBase(c) + Ships.TECH_INV.length - 1) byType.set(key, c);
      }
    }
    const t = [...byType.keys()].map(key => G.SHIP[key])
      .sort((a, b) => b.ports - a.ports || b.hp - a.hp || b.crew[1] - a.crew[1])[0];
    const c = byType.get(t.id);
    Ships.techInvest(c, Ships.techRemaining(c));
    check(!yard.locked(c, t.id) && yard.types(c).includes(t.id), '선박 구입 불가');
    const gun = G.CANNONS.filter(g => yard.gunOk(c, g)).sort((a, b) => b.dmg - a.dmg)[0];
    const fig = G.FIGUREHEADS.filter(x => !x.rare && !x.relic && (x.lv || 1) <= Ships.tech(c))
      .sort((a, b) => (b.battle || 0) - (a.battle || 0) || b.lv - a.lv || b.price - a.price)[0];
    check(BALANCE.fleetSize === 7 && BALANCE.rigging.every(x => x.lv <= Ships.tech(c)), '함대 또는 삭구 한도');
    const wood = Ships.localWood(c).id;
    f.ships = Array.from({ length: BALANCE.fleetSize }, (_, i) => {
      const sh = R.newShip(t.id, t.name + ' ' + (i + 1), wood);
      sh.rig = BALANCE.rigging.length;
      for (const tier of BALANCE.rigging) if (tier.cap) sh.cap = Math.round(sh.cap * (1 + tier.cap));
      sh.ports = t.ports;
      sh.guns = { type: gun.id, n: sh.ports };
      if (recommended) sh.guns.ammo = gun.ammo;
      sh.fig = fig.id;
      check(R.shipCargoCap(sh) > 0, '적재량 부족');
      return sh;
    });
    f.crew = f.ships.reduce((sum, sh) => sum + sh.crewMax, 0);
    f.food = f.water = Math.min(Math.floor(R.fleetCap() * .45), Math.ceil(R.dailyUse(f.crew, f) * 32));
    loadout = { type: t.id, name: t.name, yard: c.name, tech: Ships.tech(c), wood, count: f.ships.length,
      crew: f.crew, crewPerShip: t.crew[1], ports: t.ports, guns: gun.name, gunId: gun.id,
      ammo: recommended ? gun.ammo : 'round', totalGuns: t.ports * f.ships.length,
      rig: BALANCE.rigging.length, figure: fig.name, figId: fig.id };
    battleReport = null;
    return loadout;
  }
  // 항해 중 우연히 시작한 전투도 같은 조건이다. 병력·장비는 첫 갱신 전에 해전 장면에서 다시 센다.
  const enter = Scenes.battle.enter;
  Scenes.battle.enter = function (arg) {
    check(loadout && f.ships.length === 7, '시험 함대 미편성');
    f.crew = loadout.crew;
    for (const sh of f.ships) sh.hp = sh.maxHp;
    const result = enter.call(this, arg);
    const mine = this.runtime().ships.filter(b => b.side === 'me' && f.ships.includes(b.src));
    check(mine.length === 7 && new Set(mine.map(b => b.src.uid)).size === 7, '아군 일곱 척 미달');
    for (const b of mine) {
      check(b.alive && b.type === loadout.type && b.hp === b.maxHp && b.crew === loadout.crewPerShip, '함종·내구·정원 불일치');
      check(b.src.ports === loadout.ports && b.guns.n === b.src.ports && b.guns.type === loadout.gunId, '포문·장비 불일치');
      check((b.guns.ammo || 'round') === loadout.ammo, '주력 포탄 불일치');
      check(b.src.rig === loadout.rig && b.src.fig === loadout.figId, '삭구·선수상 불일치');
    }
    battleReport = { ...loadout, verified: mine.length, date: G.U.dateNum(s.date) };
    return result;
  };
  G.qaFleet = { fit, report: () => battleReport };
};
