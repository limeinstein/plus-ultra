/* 궁정 — 국왕의 부름·왕명(작은 임무)·작위 (규칙: js/systems/court.js)
   G.COURT.realms[열쇠] = {
     name: 나라 이름, sponsors: 그 궁정의 군주(후원자 id), nation: 'PT'|'ES'(제 나라 제독에게는 ranks, 남의 나라 제독에게는 honor),
     lands: 그 나라가 다스리는 도시의 주인 이름(R.cityOwner) — 그 땅에서는 그 나라 작위로 부른다,
     ranks: 제 나라 귀족의 사다리(아래 → 위), honor: 다른 나라 사람에게 내리는 명예 작위(아래 → 위),
     civic: 시의회가 자국 제독에게 해군 직함을 수여하는 경우,
     foes: 싸우는 나라(R.cityOwner·바다의 배 나라 이름) — [이름, 시작 해, 끝 해], dens: 왕녀가 붙잡혀 가는 해적 소굴(도시 번호),
     ladies: 왕녀 이름, kind: 'eu' 유럽 | 'is' 이슬람 | 'as' 아시아 (말투)
   }
   작위 한 칸 = [우리말 이름, 그 나라 말(남), 그 나라 말(여), 무게(1~7 — 여러 나라 작위 가운데 높은 것을 고를 때), 부르는 말]
   이름은 역사에 있던 작위·기사단 이름으로 지었다. */
(function (G) {
  'use strict';
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.court = G.BALANCE.court || {
    rankFame: [35000, 60000, 85000, 110000, 135000, 160000, 200000, 300000],  // 받을 작위 순서의 통합 명성 기준
    choices: 3,          // 한 번의 알현에서 내놓는 왕명 수 — 모든 왕명 가운데 무작위로 (2026-10-16 예전에는 탐험·교역·전투·사교에서 하나씩 넷)
    years: 2,            // 왕명의 기한(해)
    again: 180,          // 왕명을 내려놓거나 기한을 넘긴 뒤 다시 부르기까지(일)
    fame: [450, 160],    // 왕명을 마쳤을 때 명성 = [0] + [1] × 받을 작위의 칸
    gold: [3000, 2500],  // 하사금 = [0] + [1] × 받을 작위의 칸
    trust: 10,           // 왕명을 마치면 오르는 군주의 신뢰
    failTrust: 12, failFame: 200,   // 내려놓거나 기한을 넘기면 깎이는 신뢰·명성
    tribute: [20000, 15000],        // 비용 지불: [0] + [1] × 지금 작위의 칸 (명예 작위는 절반)
    supplyQty: [20, 10, 80],        // 납품 수량: [0] + [1] × 칸 (최대 [2])
    supplyPay: 2.2,                 // 납품 값 = 기준 시세 × 수량 × 이 배수
    shipsN: [2, 0.5, 5],            // 나포·해적 토벌 척수: [0] + [1] × 칸 (최대 [2])
    geoN: [1, 0.34, 3],             // 지리·자연 발견 건수
    zooN: 5,                        // 동물원에 들일 신기한 동물 수 (식물은 빼고)
    gardenN: 3,                     // 왕실 정원에 바칠 식물 수 — 찾아낸 식물·씨앗·묘목 (js/city/garden.js, 2026-10-21)
    museumN: 3,                     // 박물관에 바칠 발견 유물·명작 수 (js/systems/court.js — 다 바치면 그 도시에 왕립 박물관)
    galleryN: 3,                    // 미술관에 바칠 명작 수 (유럽 궁정 한정)
    exhibitSo: 25,                  // 박물관·미술관·동물원에 제독이 바친 것이 걸릴 때 한 점(한 종)마다 오르는 사교 명성 (2026-10-17)
    warSpawn: 0.22, warNear: 14,    // 나포 왕명 중: 그 나라 항구가 warNear° 안이면 하루에 warSpawn 확률로 그 나라 배가 나타난다
    denNear: 2.6,                   // 소굴 앞바다: 이 거리(°) 안에 들면 납치한 해적단이 나타난다
    envoyRetry: 30,                 // 교섭이 깨진 뒤 다시 교섭하기까지(일)
    // 귀족의 권한 — 값 깎기(유럽·이슬람 도시의 교역소·시장): 작위의 무게(1~7) 한 칸마다 성공률 +p, 깎는 폭 +disc. 그 작위를 내린 나라의 땅에서는 ×own
    haggle: { p: 0.04, disc: 0.005, own: 1.5 },
    // 여성 제독은 작위가 낮을 때 얕보인다 (2026-11-23): 건물에 들어설 때 깔보는 인사가 나올 확률 — 작위의 무게 0(없음)·1·2 차례. 그 위로는 없다 (js/systems/court.js CT.slight)
    slight: { chance: [0.6, 0.3, 0.15] },
    // 특허장 (왕궁 메뉴 「특허장」 — 그 나라의 작위가 있어야 받는다). 값은 작위 무게 한 칸마다 rankCut만큼 싸진다
    //  사략허가장: 한 나라를 정해 marqueYears년 — 그 나라 배를 쳐도 악명이 오르지 않고, 한 척마다 포상금 bounty닢·전투 명성 bountyFame.
    //             그 나라 항구 warNear° 안에서 하루 marqueSpawn 확률로 그 나라 배가 나타난다.
    //             사략허가장을 지닌 동안 제독은 사략선장(나라가 허락한 해적)이 된다 — 바다의 해적들이 같은 패로 여겨 덤비는 일이 pirateCut만큼 준다 (0.8 = 80% 줄어듦)
    //  면세증: exemptYears년 — 그 나라가 다스리는 항구의 교역소에서 사는 값 −duty, 들여온 물건 파는 값 +duty
    papers: { marqueFee: 6000, marqueYears: 2, bounty: 500, bountyFame: 10, marqueSpawn: 0.12, pirateCut: 0.8, exemptFee: 12000, exemptYears: 1, duty: 0.08, rankCut: 0.05 }
  };

  // 제 나라 귀족 사다리 (아래 → 위) — 피달구/이달고 → 영주 → 남작 → 자작 → 백작 → 후작 → 공작 → 대공
  var PT = [
    ['피달구', 'Fidalgo', 'Fidalga', 1, '나리'], ['영주', 'Senhor', 'Senhora', 2, '나리'], ['남작', 'Barão', 'Baronesa', 3, '각하'], ['자작', 'Visconde', 'Viscondessa', 4, '각하'],
    ['백작', 'Conde', 'Condessa', 5, '각하'], ['후작', 'Marquês', 'Marquesa', 6, '각하'], ['공작', 'Duque', 'Duquesa', 7, '각하'],
    ['대공', 'Grão-Duque', 'Grã-Duquesa', 8, '전하']
  ];
  var ES = [
    ['이달고', 'Hidalgo', 'Hidalga', 1, '나리'], ['영주', 'Señor', 'Señora', 2, '나리'], ['남작', 'Barón', 'Baronesa', 3, '각하'], ['자작', 'Vizconde', 'Vizcondesa', 4, '각하'],
    ['백작', 'Conde', 'Condesa', 5, '각하'], ['후작', 'Marqués', 'Marquesa', 6, '각하'], ['공작', 'Duque', 'Duquesa', 7, '각하'],
    ['대공', 'Gran Duque', 'Gran Duquesa', 8, '전하']
  ];
  /* 제독 만들기에서 고른 나라의 승급 사다리.
     realm.home: 그 나라 사람으로 만든 제독(R.myNation)에게 ranks를 준다 — 이야기 모드의 주인공은 예전처럼 명예 작위(honor) */
  var FR = [
    ['종사', 'Écuyer', 'Demoiselle', 1, '나리'], ['기사', 'Chevalier', 'Dame', 2, '경'], ['남작', 'Baron', 'Baronne', 3, '각하'], ['자작', 'Vicomte', 'Vicomtesse', 4, '각하'],
    ['백작', 'Comte', 'Comtesse', 5, '각하'], ['후작', 'Marquis', 'Marquise', 6, '각하'], ['공작', 'Duc', 'Duchesse', 7, '각하'], ['공작 겸 귀족원 의원', 'Duc et pair', 'Duchesse et pair', 8, '각하']
  ];
  var EN = [
    ['에스콰이어', 'Esquire', 'Gentlewoman', 1, '나리'], ['기사', 'Knight', 'Dame', 2, '경'], ['남작', 'Baron', 'Baroness', 3, '각하'], ['자작', 'Viscount', 'Viscountess', 4, '각하'],
    ['백작', 'Earl', 'Countess', 5, '각하'], ['후작', 'Marquess', 'Marchioness', 6, '각하'], ['공작', 'Duke', 'Duchess', 7, '각하'],
    ['대공', 'Grand Duke', 'Grand Duchess', 8, '전하']
  ];
  // 네덜란드 공화국의 해군 직함을 게임의 여덟 단계에 맞춰 배열했다.
  var NL = [
    ['항해 부관', 'Luitenant', 'Luitenant', 1, '나리'], ['부함장', 'Kapitein-luitenant', 'Kapitein-luitenant', 2, '나리'],
    ['함장', 'Kapitein', 'Kapitein', 3, '각하'], ['전대장', 'Commandeur', 'Commandeur', 4, '각하'],
    ['소제독', 'Schout-bij-nacht', 'Schout-bij-nacht', 5, '각하'], ['부제독', 'Viceadmiraal', 'Viceadmiraal', 6, '각하'],
    ['제독', 'Luitenant-admiraal', 'Luitenant-admiraal', 7, '각하'], ['함대 총제독', 'Luitenant-admiraal-generaal', 'Luitenant-admiraal-generaal', 8, '각하']
  ];
  var OT = [
    ['아아', 'Ağa', 'Hatun', 1, '나리'], ['레이스', 'Reis', 'Hatun', 2, '나리'], ['베이', 'Bey', 'Hanım', 3, '나리'], ['산자크베이', 'Sancakbeyi', 'Hanımefendi', 4, '각하'],
    ['파샤', 'Paşa', 'Hanımefendi', 5, '각하'], ['베일레르베이', 'Beylerbeyi', 'Hanımsultan', 6, '각하'], ['카푸단 파샤', 'Kapudan Paşa', 'Hanımsultan', 7, '각하'],
    ['대재상', 'Sadrazam', 'Sultan', 8, '각하']
  ];
  var KR = [
    ['만호', '萬戶', '萬戶', 1, '나리'], ['첨절제사', '僉節制使', '僉節制使', 2, '나리'], ['수군우후', '水軍虞候', '水軍虞候', 3, '영감'], ['수군절도사', '水軍節度使', '水軍節度使', 4, '영감'],
    ['병조참판', '兵曹參判', '兵曹參判', 5, '영감'], ['병조판서', '兵曹判書', '兵曹判書', 6, '대감'], ['부원군', '府院君', '府院君', 7, '대감'],
    ['영의정', '領議政', '領議政', 8, '대감']
  ];
  var BARBARY = [83, 82, 81, 85], ARABIA = [124, 109, 125], MALAY = [166, 170, 167], EAST = [191];
  var TURK = [['오스만 제국', 0, 9999], ['하프스 왕조', 0, 1574], ['틀렘센 왕국', 0, 1554], ['맘루크 왕조', 0, 1517]];

  G.COURT = { realms: {
    PT: { name: '포르투갈', sponsors: ['pt_king'], nation: 'PT', kind: 'eu', lands: ['포르투갈'], ranks: PT,
      honor: [['그리스도 기사단 기사', 'Cavaleiro da Ordem de Cristo', 'Dama da Ordem de Cristo', 1, '나리'], ['명예 피달구', 'Fidalgo honorário', 'Fidalga honorária', 2, '나리'], ['왕실 고문 남작', 'Barão do Conselho', 'Baronesa do Conselho', 3, '각하']],
      foes: TURK.concat([['모로코', 0, 9999], ['구자라트 술탄국', 1500, 1573], ['캘리컷 왕국', 1500, 9999]]), dens: BARBARY, ladies: ['아비스의 이자벨 왕녀', '아비스의 베아트리스 왕녀', '아비스의 레오노르 왕녀', '아비스의 카타리나 왕녀'] },
    ES: { name: '에스파냐', sponsors: ['es_crown', 'es_aragon'], nation: 'ES', kind: 'eu', lands: ['카스티야', '아라곤', '에스파냐', '시칠리아'], ranks: ES,
      honor: [['산티아고 기사단 기사', 'Caballero de Santiago', 'Dama de Santiago', 1, '나리'], ['명예 이달고', 'Hidalgo de privilegio', 'Hidalga de privilegio', 2, '나리'], ['카스티야 명예 남작', 'Barón honorario', 'Baronesa honoraria', 3, '각하']],
      foes: TURK.concat([['그라나다 왕국', 0, 1492], ['프랑스', 1494, 1559], ['잉글랜드', 1585, 1604]]), dens: BARBARY, ladies: ['카스티야의 후아나 왕녀', '아라곤의 카탈리나 왕녀', '카스티야의 마리아 왕녀', '아라곤의 이사벨 왕녀'] },
    FR: { name: '프랑스', sponsors: ['fr_king'], home: 'FR', kind: 'eu', lands: ['프랑스'], ranks: FR,
      honor: [['생미셸 기사단 기사', "Chevalier de l'Ordre de Saint-Michel", "Dame de l'Ordre de Saint-Michel", 1, '나리'], ['남작', 'Baron', 'Baronne', 3, '각하'], ['백작', 'Comte', 'Comtesse', 5, '각하']],
      foes: [['카스티야', 1494, 1559], ['잉글랜드', 0, 1560], ['오스만 제국', 0, 1525]], dens: BARBARY, ladies: ['발루아의 클로드 왕녀', '앙굴렘의 마르그리트 왕녀', '발루아의 르네 왕녀'] },
    EN: { name: '잉글랜드', sponsors: ['en_king'], home: 'EN', kind: 'eu', lands: ['잉글랜드', '영국'], ranks: EN,
      honor: [['기사', 'Knight Bachelor', 'Dame', 1, '경'], ['남작', 'Baron', 'Baroness', 3, '각하'], ['가터 기사', 'Knight of the Garter', 'Lady of the Garter', 5, '경']],
      foes: [['프랑스', 0, 1560], ['카스티야', 1585, 1604], ['스코틀랜드', 0, 1560]], dens: BARBARY, ladies: ['요크의 엘리자베스 왕녀', '튜더의 메리 왕녀', '튜더의 마거릿 왕녀'] },
    NL: { name: '네덜란드', sponsors: ['local_amsterdam_council'], home: 'NL', kind: 'eu', civic: true,
      lands: ['네덜란드'], ranks: NL, honor: [], ladies: [] },
    HRE: { name: '신성로마제국', sponsors: ['de_emperor'], kind: 'eu', lands: ['오스트리아', '신성로마제국', '부르고뉴'],
      honor: [['제국 기사', 'Reichsritter', 'Reichsritterin', 1, '나리'], ['제국 남작', 'Reichsfreiherr', 'Reichsfreifrau', 3, '각하'], ['제국 백작', 'Reichsgraf · Imperial Count', 'Reichsgräfin · Imperial Countess', 5, '각하']],
      foes: [['오스만 제국', 0, 9999], ['프랑스', 1494, 1559], ['베네치아', 1508, 1516]], dens: BARBARY, ladies: ['합스부르크의 마르가레테 대공녀', '합스부르크의 엘레오노레 대공녀', '합스부르크의 이사벨 대공녀', '합스부르크의 마리아 대공녀'] },
    VE: { name: '베네치아', sponsors: ['it_doge'], kind: 'eu', lands: ['베네치아'],
      honor: [['산마르코 기사', 'Cavaliere di San Marco', 'Dama di San Marco', 1, '나리'], ['황금의 책에 오른 명예 귀족', 'Patrizio veneto', 'Patrizia veneta', 4, '각하']],
      foes: [['오스만 제국', 0, 9999], ['제노바', 0, 1500]], dens: BARBARY, ladies: ['콘타리니 가문의 카테리나', '모로시니 가문의 엘레나'] },
    PAPAL: { name: '교황청', sponsors: ['it_pope'], kind: 'eu', lands: ['교황령'],
      honor: [['황금 박차 기사', "Cavaliere dello Speron d'Oro", "Dama dello Speron d'Oro", 2, '나리'], ['라테라노 궁정백', 'Comes Palatinus Lateranus', 'Comitissa Palatina', 4, '각하']],
      foes: [['오스만 제국', 0, 9999], ['하프스 왕조', 0, 1574], ['틀렘센 왕국', 0, 1554]], dens: BARBARY, ladies: ['파르네세 가문의 루크레치아', '오르시니 가문의 줄리아'] },
    DK: { name: '덴마크', sponsors: ['dk_king'], kind: 'eu', lands: ['덴마크'],
      honor: [['기사', 'Ridder', 'Dame', 1, '나리'], ['코끼리 기사단 기사', 'Ridder af Elefantordenen', 'Dame af Elefantordenen', 4, '각하']],
      foes: [['스웨덴', 0, 9999], ['한자 동맹', 0, 1536]], dens: BARBARY, ladies: ['올덴부르크의 엘리사베트 왕녀', '올덴부르크의 도로테아 왕녀'] },
    PL: { name: '폴란드', sponsors: ['pl_king'], kind: 'eu', lands: ['폴란드'],
      honor: [['황금 박차 기사', 'Eques Auratus', 'Domina Aurata', 1, '나리'], ['폴란드 명예 귀족', 'Indygenat', 'Indygenat', 3, '각하']],
      foes: [['오스만 제국', 0, 9999], ['튜턴 기사단', 0, 1525]], dens: BARBARY, ladies: ['야기에우워의 야드비가 왕녀', '야기에우워의 바르바라 왕녀', '야기에우워의 조피아 왕녀'] },
    RU: { name: '모스크바', sponsors: ['ru_prince'], kind: 'eu', lands: ['모스크바 대공국', '러시아 차르국', '러시아 제국'],
      honor: [['궁정 귀족', 'Dvoryanin', 'Dvoryanka', 1, '나리'], ['오콜니치', 'Okolnichy', 'Okolnichy', 3, '각하'], ['보야르', 'Boyar', 'Boyarynya', 5, '각하']],
      foes: [['리보니아', 0, 1561], ['스웨덴', 0, 9999], ['오스만 제국', 0, 9999]], dens: BARBARY, ladies: ['류리크가의 옐레나 공녀', '류리크가의 페오도시야 공녀'] },
    HU: { name: '헝가리', sponsors: ['hu_king'], kind: 'eu', lands: ['헝가리'],
      honor: [['용 기사단 기사', 'Societas Draconistarum', 'Societas Draconistarum', 1, '나리'], ['남작', 'Báró', 'Báróné', 3, '각하']],
      foes: [['오스만 제국', 0, 9999]], dens: BARBARY, ladies: ['후녀디의 에르제베트 왕녀', '야기에우워의 언너 왕녀', '자포여의 보르벌러 왕녀', '바토리의 크리스티나 공녀'] },
    OT: { name: '오스만 제국', sponsors: ['ot_sultan'], home: 'OT', kind: 'is', lands: ['오스만 제국'], ranks: OT,
      honor: [['아아', 'Ağa', 'Hatun', 1, '나리'], ['베이', 'Bey', 'Hanım', 3, '나리'], ['파샤', 'Paşa', 'Sultan Hanım', 6, '각하']],
      foes: [['베네치아', 0, 9999], ['카스티야', 0, 9999], ['맘루크 왕조', 0, 1517], ['포르투갈', 1500, 9999]], dens: BARBARY, ladies: ['아이셰 술탄', '파트마 술탄', '미흐리마 술탄', '게브헤르한 술탄'] },
    EG: { name: '맘루크 왕조', sponsors: ['eg_sultan'], kind: 'is', lands: ['맘루크 왕조'],
      honor: [['십인장 아미르', 'Amīr ʿAshara', 'Khātūn', 1, '나리'], ['군악대 아미르', 'Amīr Ṭablkhāna', 'Khātūn', 3, '나리'], ['백인장 아미르', "Amīr Mi'a", 'Khātūn', 5, '각하']],
      foes: [['오스만 제국', 0, 9999], ['포르투갈', 1500, 9999]], dens: ARABIA, ladies: ['카디자 카툰', '자이나브 카툰', '사피야 카툰', '누르 카툰'] },
    PE: { name: '페르시아', sponsors: ['pe_shah'], kind: 'is', lands: ['아크코윤루', '사파비 왕조', '페르시아'],
      honor: [['베그', 'Beg', 'Begum', 2, '나리'], ['칸', 'Khān', 'Khānum', 5, '각하']],
      foes: [['오스만 제국', 0, 9999], ['호르무즈 왕국', 0, 1515]], dens: ARABIA, ladies: ['파리한 하눔', '마힌바누 하눔', '제이네프 베굼', '파흐리자한 베굼'] },
    HR: { name: '헤라트', sponsors: ['hr_baykara'], kind: 'is', lands: ['티무르 왕조'],
      honor: [['베그', 'Beg', 'Begum', 2, '나리'], ['아미르', 'Amīr', 'Khānum', 4, '각하']],
      foes: [], dens: ARABIA, ladies: ['바디알자말 베굼', '한자다 베굼', '로비야 술탄 베굼', '아카 베기 베굼'] },
    DL: { name: '델리', sponsors: ['in_delhi'], kind: 'is', lands: ['델리 술탄국', '무굴 제국'],
      honor: [['아미르', 'Amīr', 'Begum', 2, '나리'], ['말리크', 'Malik', 'Malika', 4, '각하'], ['칸', 'Khān', 'Khānum', 6, '각하']],
      foes: [['구자라트 술탄국', 0, 1573], ['포르투갈', 1500, 9999]], dens: ARABIA, ladies: ['로디의 다울라트 베굼', '티무르가의 굴룩 베굼', '무굴의 살리마 술탄 베굼', '무굴의 박시 바누 베굼'] },
    GJ: { name: '구자라트', sponsors: ['in_gujarat'], kind: 'is', lands: ['구자라트 술탄국'],
      honor: [['말리크', 'Malik', 'Malika', 2, '나리'], ['칸', 'Khān', 'Khānum', 4, '각하']],
      foes: [['포르투갈', 1500, 9999], ['캘리컷 왕국', 0, 9999]], dens: ARABIA, ladies: ['아마다바드의 라일라 베굼', '참파네르의 마리암 베굼', '구자라트의 수라야 하눔', '카티아와르의 나지마 베굼'] },
    MY: { name: '말라카', sponsors: ['my_malacca'], kind: 'is', lands: ['말라카 술탄국'],
      honor: [['오랑 카야', 'Orang Kaya', 'Orang Kaya', 2, '나리'], ['다툭', 'Datuk', 'Datin', 4, '각하']],
      foes: [['아유타야 왕국', 0, 9999], ['포르투갈', 1509, 9999], ['아체 술탄국', 0, 9999]], dens: MALAY, ladies: ['멜라카의 라덴 갈루 공주', '멜라카의 푸트리 하미다 공주'] },
    VJ: { name: '비자야나가르', sponsors: ['in_vijaya'], kind: 'as', lands: ['비자야나가르 제국'],
      honor: [['나야카', 'Nāyaka', 'Nāyakī', 3, '나리']], foes: [['바흐마니 술탄국', 0, 9999]], dens: ARABIA, ladies: ['툴루바의 티루말라 공주', '툴루바의 친나 공주'] },
    TH: { name: '아유타야', sponsors: ['th_king'], kind: 'as', lands: ['아유타야 왕국'],
      honor: [['쿤', 'Khun', 'Khun', 1, '나리'], ['루앙', 'Luang', 'Luang', 3, '나리'], ['프라', 'Phra', 'Phra', 5, '각하']],
      foes: [['한타와디 왕국', 0, 9999], ['말라카 술탄국', 0, 1511]], dens: MALAY, ladies: ['아유타야의 수리요타이 공주', '수판부리의 사왓 공주'] },
    // 외국 제독에게 내리는 세 단계의 명예직. 같은 나라의 여러 궁정은 작위와 승급 대기 기간을 공유한다.
    MING: { name: '명나라', sponsors: ['cn_ming', 'sm_nanjing', 'sm_fuzhou', 'sm_guangzhou', 'sm_yongli'], kind: 'as', lands: ['명'],
      honor: [['위소 백호', '百戶', '百戶', 1, '나리'], ['위소 천호', '千戶', '千戶', 3, '나리'], ['위소 지휘사', '指揮使', '指揮使', 5, '각하']],
      ladies: [] },
    QING: { name: '청나라', sponsors: ['cn_qing'], kind: 'as', lands: ['청'],
      honor: [['기도위', '騎都尉', '騎都尉', 1, '나리'], ['경거도위', '輕車都尉', '輕車都尉', 3, '나리'], ['남작', '男爵', '男爵', 5, '각하']],
      ladies: [] },
    JP: { name: '일본', sponsors: ['jp_shogun', 'jp_emperor'], kind: 'as', lands: ['일본'],
      honor: [['종오위하', '従五位下', '従五位下', 1, '나리'], ['정오위하', '正五位下', '正五位下', 3, '나리'], ['종사위하', '従四位下', '従四位下', 5, '각하']],
      ladies: [] },
    VN: { name: '대월', sponsors: ['vn_king'], kind: 'as', lands: ['대월', '막 왕조'],
      honor: [['자작', 'Tử tước', 'Tử tước', 1, '나리'], ['백작', 'Bá tước', 'Bá tước', 3, '각하'], ['후작', 'Hầu tước', 'Hầu tước', 5, '각하']],
      ladies: [] },
    KR: { name: '조선', sponsors: ['kr_king'], home: 'KR', kind: 'as', lands: ['조선'], ranks: KR,
      honor: [['수직 사정', '受職 司正', '受職 司正', 1, '나리'], ['수직 호군', '受職 護軍', '受職 護軍', 3, '영감'], ['수직 상호군', '受職 上護軍', '受職 上護軍', 5, '영감']],
      foes: [['일본', 1510, 1512], ['일본', 1555, 1556], ['일본', 1592, 1598]], dens: EAST, ladies: ['전주 이씨 정순옹주', '전주 이씨 경현공주'] }
  } };
  /* 서임 때 교서를 읽는 전속 신하. 얼굴·무릎상은 portraits/courtiers/<군주 id>(_half).webp 이다.
     같은 나라라도 카스티야와 아라곤처럼 군주 자리가 다르면 서로 다른 신하가 나온다. */
  G.COURT.courtiers = {
    pt_king: { name: '왕실 전령관' }, es_crown: { name: '카스티야 전령관' }, es_aragon: { name: '아라곤 궁정서기관' },
    fr_king: { name: '왕실 의전관' }, en_king: { name: '국왕 전령관' }, de_emperor: { name: '제국 전령관' },
    it_doge: { name: '수상부 서기관' }, it_pope: { name: '교황청 공증관' }, dk_king: { name: '왕실 원수' },
    pl_king: { name: '왕실 대법관' }, ru_prince: { name: '대공의 보야르' }, hu_king: { name: '왕실 의전관' },
    ot_sultan: { name: '디완 서기관' }, eg_sultan: { name: '다와다르' }, pe_shah: { name: '왕실 문서관' },
    hr_baykara: { name: '궁정 문서관' }, in_delhi: { name: '디완 서기관' }, in_gujarat: { name: '궁정 대리인' },
    my_malacca: { name: '벤타라' }, in_vijaya: { name: '왕실 서기관' }, th_king: { name: '왕실 전령관' },
    kr_king: { name: '승정원 승지' }
  };
  // 왕녀 구출 왕명에 나오는 사람들. 각 인물은 문화권·시대 복식을 반영한 고유 흉상·무릎상 짝을 쓴다.
  var LADY_STYLE = {
    PT: 'ib', ES: 'ib', FR: 'ne', EN: 'ne', HRE: 'ne', VE: 'it', PAPAL: 'it', DK: 'ne',
    PL: 'ru', RU: 'ru', HU: 'ru', OT: 'is', EG: 'is', PE: 'pe', HR: 'pe',
    DL: 'in', GJ: 'in', MY: 'se', VJ: 'in', TH: 'se', KR: 'kr'
  };
  G.BALANCE.royalCourtship = { ballChance: 0.45, visitDays: 7, loverAff: 70, visitAff: 5 };
  // 구출 왕명과 무도회에서 같은 왕녀를 만난다. 재회의 대사는 처음 건넨 약속을 잇는다.
  var COURTSHIP = {
    court_princess_pt_1: {
      ball: '이 펜던트의 고리가 자꾸 걸려요. 별을 보는 기구를 흉내 냈다는데, 제독이라면 어느 쪽이 북쪽인지 아시겠지요?',
      rescue: '선창에 갇혀 있는 동안 이 고리를 돌리며 별자리를 떠올렸어요. 이제 진짜 밤하늘에서 확인하고 싶군요.',
      invite: '함께 별을 찾아본다', promise: '다음엔 제가 먼저 별을 짚어 볼게요. 작은 별지도를 하나 그려 두겠어요.',
      confess: '별지도에 점 하나를 비워 두었어요. 당신과 다시 볼 별이라서요. 다음 항해 뒤에도 저를 만나러 와 주실래요?',
      date: '이 별 옆에 당신이 들른 항구를 적어 줘요. 둘이서 그리는 지도가 제법 커졌지요?'
    },
    court_princess_es_1: {
      ball: '왕궁에서는 제가 먼저 손을 내밀면 다들 예법부터 떠올려요. 제독은요? 이 곡의 마지막 박자를 저와 밟아 보시겠어요?',
      rescue: '갑판 위에서 다리가 후들거렸는데, 당신이 손을 내밀어 줬지요. 이번에는 제가 먼저 손을 내밀고 싶어요.',
      invite: '손을 잡고 한 곡 춘다', promise: '마지막에 우리가 한 바퀴 더 돈 건 악사도 눈치 못 챘을 거예요. 다음 곡도 남겨 둘게요.',
      confess: '그날 이후로 같은 곡을 몇 번이나 들었어요. 그런데 당신이 손을 내밀기 전에는 춤출 마음이 안 나더군요. 내 곁에 있어 주겠어요?',
      date: '음악은 제가 흥얼거릴게요. 마지막에 한 바퀴 더 도는 우리 춤, 기억하지요?'
    },
    court_princess_fr_1: {
      ball: '악사가 마지막 마디를 잊었나 봐요. 저는 뱃사람들이 부른다는 후렴을 붙이고 싶은데, 한 소절 들려주시겠어요?',
      rescue: '선원들이 노를 저으며 부르던 노래 덕분에 밤을 견뎠어요. 후렴이 한 마디 모자라는데, 같이 맞춰 볼래요?',
      invite: '뱃노래의 후렴을 가르쳐 준다', promise: '그 후렴을 잊기 전에 악보에 옮겨야겠어요. 다음에 오시면 두 사람이 부를 수 있게 해 놓을게요.',
      confess: '윗줄은 제가, 아랫줄은 당신이 부르는 곡이에요. 연주가 끝난 뒤에도 둘이 함께였으면 해요. 당신도 그런가요?',
      date: '오늘은 제가 낮은 음을 맡을게요. 우리 둘만 아는 그 후렴부터 시작해요.'
    },
    court_princess_ot_1: {
      ball: '춤추는 이들의 소매를 보세요. 물결이 바뀔 때마다 돛이 돌아서는 것 같지요? 보스포루스의 물살도 저렇게 읽을 수 있으면 좋겠어요.',
      rescue: '당신 배는 물살을 거슬러 곧장 오지 않고 한 번 크게 돌았지요. 그 덕에 우릴 구한 거라면, 저도 그 길을 배우고 싶어요.',
      invite: '물잔에 꽃잎을 띄워 물살을 보여 준다', promise: '작은 꽃잎 하나가 그렇게 도는군요. 다음엔 제가 그린 해협의 물길을 봐 주세요.',
      confess: '당신이 떠난 사이 해협의 물길을 다 그려 두었어요. 마지막에 길 하나를 더 넣었죠. 당신이 제게 돌아오는 길이에요. 제 마음을 받아 주겠어요?',
      date: '오늘 해협에는 남풍이 불어요. 당신과 함께라면 내가 그린 길로 직접 배를 몰아 보고 싶어요.'
    },
    court_princess_kr_1: {
      ball: '이곳 춤은 낯설어도 긴 소매로 바람을 받는 건 같군요. 제가 먼저 한 걸음 뗄 테니, 다음 걸음은 제독이 골라 주시겠어요?',
      rescue: '배가 크게 기울 때마다 장단을 세었어요. 그렇게 기다리다 당신 발소리를 들었지요. 그 장단, 한번 들어 보실래요?',
      invite: '옹주의 장단에 맞춰 걸음을 옮긴다', promise: '셋째 박에서 둘이 똑같이 멈췄지요? 그다음 걸음은 우리 다시 만나는 날에 맞춰 봐요.',
      confess: '당신과 발을 맞춘 뒤로 뜰을 혼자 걸으면 셋째 박에서 멈추곤 해요. 다음 걸음부터는 내 곁을 걸어 주겠어요?',
      date: '오늘은 내가 당신 걸음에 맞출게요. 뜰 한 바퀴를 다 돌 때까지 손은 놓지 말아요.'
    }
  };
  var by = {};
  G.COURT.princesses = [];
  Object.keys(G.COURT.realms).forEach(function (k) {
    var r = G.COURT.realms[k], style = LADY_STYLE[k] || 'ib'; r.id = k;
    r.sponsors.forEach(function (id) { by[id] = k; });
    (r.ladies || []).forEach(function (name, i) {
      var id = 'court_princess_' + k.toLowerCase() + '_' + (i + 1);
      var base = 'portraits/princesses/' + id;
      G.COURT.princesses.push({ id: id, name: name, realm: k, style: style,
        face: base, half: base + '_half', courtship: COURTSHIP[id] });
    });
  });
  G.COURT.bySponsor = by;

  // 왕명의 종류. cat = 그 일을 마치면 오르는 명성의 갈래
  G.COURT.kinds = {
    geo:      { name: '지리상의 발견', cat: 'ex', icon: 'compass' },
    treasure: { name: '보물 발견', cat: 'ex', icon: 'chest' },
    zoo:      { name: '동물원 건설', cat: 'ex', icon: 'star' },
    garden:   { name: '왕실 정원 가꾸기', cat: 'ex', icon: 'leaf' },
    museum:   { name: '박물관 건립', cat: 'so', icon: 'bust' },
    gallery:  { name: '미술관 건립', cat: 'so', icon: 'palette' },
    supply:   { name: '교역품 납품', cat: 'tr', icon: 'sack' },
    tribute:  { name: '비용 지불', cat: 'tr', icon: 'coin' },
    capture:  { name: '적국 선박 나포', cat: 'bt', icon: 'sword' },
    rescue:   { name: '왕녀 구출', cat: 'bt', icon: 'crown' },
    pirates:  { name: '해적 토벌', cat: 'bt', icon: 'skull' },
    letter:   { name: '외교 문서', cat: 'so', icon: 'scroll' },
    envoy:    { name: '외교 특사', cat: 'so', icon: 'handshake' }
  };
  // 갈래마다 내놓을 수 있는 왕명
  G.COURT.byCat = { ex: ['geo', 'treasure', 'zoo', 'garden'], tr: ['supply', 'tribute'], bt: ['capture', 'rescue', 'pirates'], so: ['letter', 'envoy', 'museum', 'gallery'] };
})(window.G = window.G || {});
