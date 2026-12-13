/* 난파선에서 배와 함께 건지는 선수상. 소지품과 장비가 같은 선수상 정의를 가리킨다. */
(function (G) {
  'use strict';
  function item(f, id) {
    f.itemId = id;
    var it = { id: id, figureId: f.id, kind: 'fig', name: f.name, desc: f.desc, price: f.price, rare: true, reg: [] };
    G.ITEMS.push(it); G.ITEM[it.id] = it;
  }
  // 일반 선수상은 같은 이름의 동물·소지품이 있어 별도 ID로 보관한다.
  G.FIGUREHEADS.forEach(function (f) { if (!f.rare && !f.relic) item(f, 'bow_' + f.id); });
  function head(id, name, cabin, powers, special) {
    var w = G.SHIPWRECKS[id], key = 'bow_' + id;
    var f = Object.assign({ id: key, name: name, rare: true, wreck: id, cabin: cabin, price: 1800,
      desc: w.name + '의 뱃머리에서 건진 조각. 조선소에서 떼어 다른 배로 옮길 수 있다.' }, powers);
    if (special) f.sp = [special];
    G.FIGUREHEADS.push(f); G.FIGUREHEAD[key] = f; w.figure = key; item(f, key);
  }
  head('santamaria', '서쪽을 보는 성모상', 'lookout', { luck: 0.04 });
  head('flordelamar', '황금 연꽃상', 'account', { storm: 0.04 });
  head('antikythera', '별을 세는 톱니바퀴상', 'chart', { luck: 0.05 });
  head('wreck_mayflower', '이주민의 산사꽃상', 'mess', { supply: 0.04 });
  head('wreck_sperwer', '제주의 새매상', 'repair', { storm: 0.05 });
  head('wreck_esmeralda', '별을 재는 항해자상', 'helm', { luck: 0.04 });
  head('wreck_santiago', '남십자 길잡이상', 'lookout', { spd: 0.04 });
  head('wreck_concepcion', '불씨를 품은 비둘기상', 'sick', { morale: 0.06 });
  head('wreck_queenanne', '검은 수염의 모래시계상', 'gun', { battle: 0.06 });
  head('wreck_adventure', '키드의 은빛 노잡이상', 'rig', { hp: 0.06 });
  head('wreck_royalfortune', '행운의 왕관상', 'staff', { battle: 0.04, luck: 0.04 });
  head('wreck_fancy', '바람을 쫓는 사냥개상', 'rig', { spd: 0.06 });
  head('wreck_whydah', '검은 샘의 청동 종상', 'musicroom', { morale: 0.06 });
  head('wreck_delivery', '사슬을 끊는 뱃사람상', 'marine', { spd: 0.03, morale: 0.04 });
  head('wreck_redflag', '붉은 깃발 용머리상', 'staff', { morale: 0.08 });
  head('wreck_wufeng', '다섯 봉우리상', 'account', { supply: 0.05 });
  head('ark', '올리브 가지 비둘기상', 'pen', { storm: 0.05 }, 'guard');
  head('wreck_utnapishtim', '두 강의 뱃사공상', 'repair', { hp: 0.05 }, 'regen');
  head('wreck_argo', '말하는 참나무상', 'helm', { spd: 0.03 }, 'oracle');
  head('wreck_naglfar', '망자의 손톱상', 'marine', { hp: 0.06 }, 'terror');
  head('wreck_skidbladnir', '접힌 돛의 멧돼지상', 'rig', { spd: 0.05 }, 'wake');
  head('wreck_mandjet', '새벽의 태양매상', 'lookout', { morale: 0.05 }, 'calm');
  head('wreck_mesektet', '밤을 건너는 태양상', 'chapel', { monster: 0.16 });
  head('wreck_khufu', '삼나무 연꽃상', 'sculpt', { hp: 0.07 });
  head('wreck_uluburun', '구리 주괴 황소상', 'galley', { supply: 0.06 });
  head('wreck_dutchman', '안개 등불의 뱃사람상', 'helm', { monster: 0.12, storm: 0.04 });
})(window.G = window.G || {});
