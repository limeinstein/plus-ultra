/* 여성 제독의 임신·출산 — 대사·조정값 (사건: js/systems/motherhood.js) 2026-11-23 사용자 요청
   「항해 중 임신, 제독실을 남편 중 1인에게 맡기고 진료실로 제독이 의사 혹은 여성 항해사와 내려간다」
   「출산시 2개월은 선장은 진료실로 옮겨가야 해. 진료실이 없다면 식당이나 기도실로, 이도 없다면 방 하나를 부수고 창고로 바꿔서 출산 준비」
   「출산은 50세까지」 「능력 비중은 어머니 쪽을 많이」 「성은 아버지 성」 */
(function (G) {
  'use strict';
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.mother = {
    conceive: 0.3,          // tryGap일마다 아이가 생길 확률 (남편이 배에 있을 때)
    tryGap: 20,             // 다시 굴리기까지의 날수
    tellDays: 40,           // 아기가 생긴 것을 알아차리는 날
    lieDays: 60,            // 해산 전 산실(진료실)에 드는 날수 — 두 달
    momMax: 50,             // 이 나이까지 아이가 생긴다
    faW: [0.2, 0.45],       // 타고난 능력에서 아버지 쪽 비중 (나머지는 어머니인 제독 — 남성 제독의 아이는 G.BALANCE.family.inherit.faW 0.3~0.7)
    rooms: ['sick', 'mess', 'chapel'],   // 산실로 쓰는 방의 차례. 없으면 거주용 선실이나 함장실.
    // 해산 뒤 제독의 체력이 깎이는 양 = base + 자리 − 곁을 지킨 사람의 의학 단계 × nurse (min 아래로는 내려가지 않는다)
    hp: { base: 30, sick: -10, mess: 0, chapel: 0, hold: 5, captain: 10, nurse: 5, min: 5 },
    fatigue: 10             // 해산을 지켜본 함대의 피로가 풀리는 양 (경사)
  };
  G.MOTHER = {
    roomName: { sick: '진료실', mess: '식당', chapel: '예배실', hold: '빈 선실', captain: '함장실' },
    told: '요즘 속이 메슥거리고 몸이 무겁다. — 아기가 생겼다. (아버지 {dad} · {m}달쯤 뒤)',
    toldLog: '아기가 생겼다 (아버지 {dad}).',
    lieTitle: '해산 준비',
    lie: '해산이 두 달 앞으로 다가왔다. 제독은 {room}{room|으로/로} 자리를 옮겨 해산을 준비한다.',
    lieMade: '기함에 진료실도 식당도 예배실도 없어, {old}{old|을/를} 비워 산실을 차렸다.',
    lieCaptain: '기함에 고칠 방이 없어 함장실에 그대로 산실을 차렸다.',
    lieDeputy: '함장실은 {deputy}{deputy|이/가} 맡는다.',
    lieNurse: '{nurse}{nurse|이/가} 곁을 지킨다.',
    lieAlone: '곁을 지킬 의사도 여성 항해사도 없다.',
    askRoom: '해산을 준비할 방이 없다. 어느 선실을 비울까?',
    lieLog: '해산을 준비하러 {room}{room|으로/로} 옮겼다. 함장실은 {deputy}에게 맡겼다.',
    deputySay: ['함장실은 내게 맡기시오. 그대는 몸만 생각하시오.', '키와 일지는 내가 보겠소. 아이와 그대가 먼저요.'],
    nurseSayF: ['제독님, 이제부터는 제 말을 들으셔야 해요. 누워 계세요.', '걱정 마세요. 제가 밤낮으로 곁에 있을게요.'],
    nurseSayM: ['제독, 이제부터는 내 말을 들으셔야 하오. 누워 계시오.', '걱정 마시오. 내가 밤낮으로 곁에 있겠소.'],
    birthTitle: '해산',
    birth: '{room}에서 {what} 태어났다!',
    birthNurseF: ['제독님, 건강한 {kid}이에요! 우는 소리 좀 들어 보세요.', '다 끝났어요. 이제 푹 쉬세요, 제독님. {kid}이에요.'],
    birthNurseM: ['제독, 건강한 {kid}이오! 우는 소리 좀 들어 보시오.', '다 끝났소. 이제 푹 쉬시오. {kid}이오.'],
    birthDad: ['…그대를 닮았소. 고맙소. 정말 고맙소.', '이 작은 손 좀 보시오. 벌써 돛줄을 쥐려 하는구려.', '이름을, 그대가 지어 주시오.'],
    nameTitle: '{kid}의 이름',
    nameSur: ' · 성 「{sur}」',
    after: '아기는 젖을 뗄 때까지 곁에 두었다가, 유모의 손에 고향 {home}의 집에서 자란다.',
    hp: '제독의 체력 −{n}',
    birthLog: '{name}{name|이/가} 태어났다 (아버지 {dad}).',
    info: '아기를 가짐 · {m}달 뒤',
    infoLie: ' · {room}에서 해산 준비 (함장실 {deputy})'
  };
})(window.G = window.G || {});
