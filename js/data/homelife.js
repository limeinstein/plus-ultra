/* 자택에서 아이와 보내는 시간 — 할 일(G.HOME_ACTS)과 집에 들어설 때 생기는 일(G.HOME_HAPPEN), 아이 그림 고르기(G.FAMILY_LOOK).
   규칙은 js/systems/homelife.js, 장면 그림은 js/art/homeart.js, 조정값은 G.BALANCE.homelife (js/data/base.js).

   가족 전용 그림은 일곱 시기에, 제독과 동료의 성장 그림은 다섯 시기에 얼굴과 무릎상을 한 쌍씩 쓴다.
   이름을 짓거나 집에서 직접 고를 수 있다.

   할 일 한 가지 = { id, name, icon, min·max(나이), pic(장면 그림 이름), cost(금화), days(걸리는 날), need(조건 이름), once(평생 한 번),
     intro: [줄…], pick: {text, opts:[{label, cost, fx, say}]}, fx: {bond, str, int, mar, cha, sk:{특기:상한}, keep:'추억 이름'}, done: [줄…], cold: [줄…] }
   줄 = 'k:…'(아이가 말함) · 'w:…'(아내) · 'n:…'(설명). {name} = 아이 이름. 줄이 배열이면 그 가운데 하나.
   cold = 사이가 나쁠 때(30 미만) 아이의 첫마디. */
(function (G) {
  'use strict';
  G.FAMILY_LOOK = {
    stages: [[3, 5], [8, 10], [13, 15], [20, 20], [30, 30], [40, 40], [70, 70]], // [이 나이부터, 그림 번호]
    scale: { 5: 0.6, 10: 0.76, 15: 0.92, 20: 1 },  // 대화창 위에 설 때의 키 (어른 = 1)
  };

  /* 아이의 생김새 — 부모의 국적·고장에 맞는 피부색·머리색 (2026-11-11 베타 피드백 #174 「백설공주의 첫딸이 흑인으로 나왔다」)
     새 자녀는 부모 양쪽의 고장으로 후보를 고른다(HL.portraitPool). 어머니의 개별 조건은 자동 배정과 옛 일지 복원에 쓴다.
     · skin: white(서양 백인) · olive(지중해·중동) · asian(동아시아) · brown(인도·동남아·아메리카 토착·태평양) · dark(아프리카)
     · hair: black · brown · red · blond
     */
  G.KID_LOOK = {
    // 도시 양식 하나에 여러 고장이 섞일 때 출신 도시로 좁힌다. 나머지는 해당 양식의 대표 고장을 쓴다.
    hometowns: {
      france: [14, 15, 16, 17, 18, 19, 20, 21, 248, 249, 251, 257, 261, 266], lowlands: [22, 23, 24, 25, 254, 280, 329],
      britain: [38, 39, 40, 41, 42, 43, 247, 250, 253, 255, 256, 258, 259, 262, 263, 264, 271, 282, 283, 284, 285],
      germany: [44, 45, 46, 47, 48, 49, 50, 51, 52, 54, 333],
      slav: [53, 56, 57, 58, 61, 62, 63, 69, 70, 76, 77, 330, 331], ottoman: [112, 113, 114, 115, 116, 117, 118, 121],
      persia: [128], china: [139, 143, 144, 295, 296, 310, 313], tropic: [316, 317, 318, 319],
      seasia: [164, 165], native: [211, 212, 213, 218]
    },
    // 한 줄은 [저장 번호, 창에 보일 이름, 이 옷을 쓰는 고장들]이다.
    // player:와 mate:는 본인의 성장 초상이다. 같은 이름의 가족 폴더는 별도로 그린 자녀다.
    // 이야기 동료는 합류한 항구보다 소개에 나오는 고향을 우선한다. 국적이 없는 공용 복식만 권역으로 묶는다.
    // 여러 고장이 함께 입는 옷은 아래 권역 이름을 쓴다.
    areas: {
      west: 'iberia france westeurope britain germany lowlands slav russia italy greece',
      east: 'korea china japan', silk: 'arabia ottoman persia greece', coast: 'india seasia tropic native inca'
    },
    portraits: {
      m: [
        ['v1', '밧줄과 줄무늬 조끼', 'west'], ['v2', '남색 망토와 두루마리', 'west'],
        ['v3', '초록 조끼와 붉은 띠', 'west'], ['v4', '황토빛 망토와 나침반', 'west'], ['v5', '상아색 예복', 'west'],
        ['sea_dog', '적갈색 뱃사람 조끼', 'west'], ['navigator_white', '흰 셔츠와 가죽 가방', 'west'],
        ['hat_spinner', '깃털 달린 모자', 'west'], ['sky_adventurer', '가죽옷 모험가', 'west'],
        ['charismatic_admiral', '금장 붉은 망토', 'west'], ['noble_scholar', '귀족 학자', 'west'],
        ['armored_navigator', '청동빛 갑옷', 'west'], ['battle_vanguard', '가죽 조끼와 허리띠', 'west'],
        ['army_officer', '남색 제복', 'west'], ['blackcoat_captain', '검은 코트', 'west'],
        ['casanova', '금발과 남빛 외투', 'west'], ['muscle_swordsman', '붉은 허리띠', 'west'],
        ['lisboa_pilot', '은빛 갑옷과 망토', 'iberia'], ['voc_pilot', '푸른 깃털 모자', 'lowlands'],
        ['eng_log', '검은 옷의 기록관', 'britain'], ['ste_marie_log', '올리브색 긴 외투', 'britain'],
        ['ottoman_pilot', '터번과 해도', 'ottoman'], ['joseon_courier', '남빛 도포', 'korea'],
        ['v6', '비취색 매듭', 'east'], ['v7', '대나무 피리', 'east'], ['v8', '감색 두루마기', 'east'], ['v9', '단풍빛 띠', 'east'],
        ['v10', '쪽빛 목도리', 'africa'], ['v11', '호박색 구슬', 'africa'], ['v12', '상아색 줄무늬', 'africa'], ['v13', '붉은 어깨천', 'africa'],
        ['v14', '푸른 유리 구슬', 'coast'], ['v15', '산호빛 머리띠', 'coast'], ['v16', '황금빛 매듭', 'coast silk'], ['v17', '풀빛 자수', 'coast persia'],
        // 위 지역 제독 6명과 아래 두 주인공은 가족 폴더에 어린 시절과 30대 그림까지 있다.
        ['arslan', '아르슬란', 'ottoman'], ['adrian', '아드리안', 'lowlands'],
        ['player:navigator_white', '마테우스', 'iberia'], ['player:ganghui', '중세의 연금술사', 'korea'],
        ['player:blackcoat_captain', '검은 코트의 선장', 'east'], ['player:admiral', '기본 제독', 'west'],
        ['player:armored_navigator', '철갑 항해사', 'west'], ['player:army_officer', '정규군 장교', 'west'],
        ['player:battle_vanguard', '돌격대장', 'west'], ['player:charismatic_admiral', '카리스마 제독', 'west'],
        ['player:hat_spinner', '모자를 돌리는 항해사', 'west'], ['player:muscle_swordsman', '근육질 검사', 'west'],
        ['player:noble_scholar', '귀족 학자 제독', 'west'], ['player:sea_dog', '망원경을 든 뱃사람', 'west'],
        ['player:sky_adventurer', '비행 안경의 모험가', 'west'],
        // 자코모는 제독 카사노바와 다섯 그림이 같다. 리스본과 베네치아 양쪽에 한 번씩만 넣는다.
        ['mate:giacomo', '자코모 카사노바', 'iberia italy'], ['mate:anselmo', '안셀무', 'iberia'],
        ['mate:estevao', '에스테방', 'iberia'], ['mate:sy_hwanggyu', '황규', 'korea'],
        ['mate:sy_woldam', '박월담', 'korea'], ['mate:sy_imcheosa', '임처사', 'korea'],
        ['mate:sy_hook', '후크', 'britain'], ['mate:gyeonwoo', '견우', 'china'],
        ['mate:jh_smith', '스미스', 'britain'], ['mate:jh_william', '윌리엄', 'britain'],
        ['mate:jh_conan', '코난', 'britain'], ['mate:jh_kofi', '코피', 'africa'],
        ['mate:jh_chenlei', '첸레이', 'china'], ['mate:gs_bram', '브람', 'lowlands'],
        ['mate:gs_lucas', '루카스', 'lowlands'], ['mate:gs_pieter', '피터르', 'lowlands'],
        ['mate:gs_yusuf', '유수프', 'arabia'], ['mate:gs_jin', '진문량', 'china'],
        ['mate:gs_kwame', '콰메', 'africa'], ['mate:little_prince', '사하라의 별길잡이', 'africa']
      ],
      f: [
        ['v1', '붉은 곱슬머리', 'west'], ['v2', '검은 머리와 깃펜', 'west east'], ['v3', '청록색 여행복', 'africa coast'],
        ['v4', '황금빛 망토', 'west'], ['v5', '진주 장식 예복', 'west'],
        ['v6', '하늘색 드레스', 'west'], ['v7', '자줏빛 망토', 'west'], ['v8', '꽃무늬 보닛', 'west'], ['v9', '꽃수 한복', 'korea'],
        ['africa', '고운 구슬 장식', 'africa'], ['arabia', '자줏빛 긴 베일', 'silk'], ['britain', '숲빛 벨벳', 'britain'],
        ['china', '붉은 옷고름', 'china'], ['france', '하늘색 리본', 'france'], ['germany', '파란 댕기', 'germany'],
        ['greece', '월계관', 'greece'], ['iberia', '붉은 부채', 'iberia'], ['india', '금실 장식 베일', 'india'],
        ['italy', '포도주빛 벨벳', 'italy'], ['japan', '매화 무늬 기모노', 'japan'], ['korea', '분홍 치마', 'korea'],
        ['lowlands', '흰 앞치마', 'lowlands'], ['native', '붉은 직조 무늬', 'native inca'], ['ottoman', '비취빛 겉옷', 'silk'],
        ['persia', '보석 머리 장식', 'silk'], ['russia', '진주 장식 머리쓰개', 'russia'], ['seasia', '금빛 어깨천', 'seasia'],
        ['slav', '붉은 꽃자수', 'slav'], ['tropic', '하늘빛 구슬', 'tropic'],
        ['v10', '노을빛 비즈', 'africa'], ['v11', '남빛 줄무늬', 'africa'],
        ['v12', '흰 꽃 머리핀', 'coast'], ['v13', '호박색 귀고리', 'coast'],
        ['v14', '은빛 비녀', 'east'], ['v15', '연두색 옷깃', 'east'],
        ['player:soyoung', '김소영', 'korea'], ['player:jessica', '제시카 후크', 'britain'],
        ['player:castilla_f', '에스파냐 궁정 사절', 'iberia'], ['player:djerba_f', '제르바 연안 길잡이', 'arabia'],
        ['player:newfoundland_f', '뉴펀들랜드 사략선장', 'britain'], ['player:tortuga_f', '토르투가 슬루프 선장', 'france'],
        ['player:black_hunter_f', '검은 머리 사냥꾼', 'west'], ['player:conqueror_f', '정복자', 'west'],
        ['player:excavator_f', '발굴자', 'west'], ['player:explorer_f', '탐험가', 'west'],
        ['player:gold_surveyor_f', '금발 측량사', 'west'], ['player:hunter_f', '숲의 사냥꾼', 'west'],
        ['player:lookout_f', '파수꾼', 'west'], ['player:missionary_f', '선교사', 'west'],
        ['player:navigator_f', '항해사', 'west'], ['player:noble_navigator_f', '귀족 항해사', 'west'],
        ['player:soldier_f', '군인', 'west'], ['player:surveyor_f', '측량사', 'west'],
        ['player:white_navigator_f', '백발 항해사', 'west'],
        ['mate:sy_malindi', '말린디', 'france'], ['mate:jiknyeo', '직녀', 'japan'],
        ['mate:jina', '지나', 'china'], ['mate:jh_lucia', '루시아', 'iberia'],
        ['mate:jh_mariam', '마리암', 'arabia'], ['mate:jh_jane', '제인 그레이', 'britain'],
        ['mate:gs_eleonore', '엘리너르', 'lowlands'], ['mate:gs_marieke', '마리커', 'lowlands'],
        ['mate:ar_firuze', '훈디', 'ottoman'], ['mate:ar_gulizar', '니사이', 'ottoman'],
        ['mate:ar_aylin', '미흐뤼마흐', 'ottoman'], ['mate:ar_inaya', '카라야', 'native'],
        ['mate:ar_ceiba', '세이바', 'native'], ['mate:ar_mahina', '마히나', 'tropic'],
        ['mate:ar_leonor', '브리트스', 'iberia'], ['mate:ar_yasin', '펜다', 'africa'],
        ['mate:ar_emotan', '에모탄', 'africa'], ['mate:ar_diouma', '시가', 'africa'],
        ['mate:ar_devi', '바사비', 'india'], ['mate:ar_soyara', '소야라', 'india'],
        ['mate:ar_viola', '에스텔리나', 'italy'], ['mate:ar_kya', '촉토', 'inca'],
        ['mate:ar_sayo', '오토즈루', 'japan'], ['mate:ar_yunxian', '당윤현', 'china'],
        ['mate:ar_wulan', '울란', 'seasia'], ['mate:scheherazade', '셰헤라자드', 'arabia']
      ]
    },
    // 어머니 한 사람마다 아들·딸 한 쌍. 그 집의 첫째라면 자동 배정에서도 이 그림을 쓴다.
    families: [
      ['from_cathy', '황야의 바람', 'west'], ['from_cinderella', '유리 장식', 'west'],
      ['from_elizaveta', '은빛 눈송이', 'west'], ['from_little_mermaid', '붉은 머리와 조가비', 'west'],
      ['from_m_1550_hor', '진홍빛 비단', 'silk india'], ['from_m_1550_hs', '연두빛 한복', 'korea'],
      ['from_m_lis', '리스본의 뱃사람', 'iberia'], ['from_rapunzel', '금발과 푸른 벨벳', 'west'],
      ['from_scheherazade', '금실로 수놓은 조끼', 'silk'], ['from_sleeping_beauty', '장밋빛 옷자락', 'west'],
      ['from_snow_white', '흑단빛 머리와 망토', 'west'], ['from_w_bellezza', '호박빛 줄무늬', 'west'],
      ['from_w_circe', '허브 바구니', 'west'], ['from_w_medea', '구릿빛 곱슬머리', 'west'],
      ['from_w_morgan', '달무늬 망토', 'west']
    ],
    // 이전 일지의 딸 성장 번호와 어머니의 개별 조건.
    daughterGrowth: {
      6: { name: '하늘색 드레스', skin: ['white'], hair: ['blond'] },
      7: { name: '자줏빛 망토', skin: ['white'], hair: ['brown'] },
      8: { name: '꽃무늬 보닛', skin: ['white'], hair: ['brown'] },
      9: { name: '꽃수 한복', skin: ['asian'], hair: ['black'], region: 'korea' }
    },
    // 공용 변형 그림 (images/portraits/family/<daughter|son>_age<N>_v<1~5>) — 그림을 보고 단 생김새. 한 그림이 여러 갈래에 들 수 있다
    variant: {
      f: { 1: { skin: ['white'], hair: ['red'] },              // 붉은 곱슬머리
           2: { skin: ['white', 'asian'], hair: ['black'] },   // 검은 긴 머리 · 흰 살결 (동양인으로도, 서양인으로도 보인다)
           3: { skin: ['dark', 'brown'], hair: ['black'] },    // 검은 곱슬머리 · 짙은 살결
           4: { skin: ['white'], hair: ['brown'] },            // 밤색 곱슬머리
           5: { skin: ['white'], hair: ['blond'] } },          // 금발
      m: { 1: { skin: ['white'], hair: ['brown'] }, 2: { skin: ['white'], hair: ['brown'] }, 3: { skin: ['white'], hair: ['brown'] },
           4: { skin: ['white'], hair: ['brown'] }, 5: { skin: ['white'], hair: ['brown'] } }   // 아들 변형은 다섯 모두 같은 얼굴(밤색 머리 · 흰 살결)
    },
    // 딸의 지역 그림 (images/portraits/family/<고장>/daughter_age…) — 그 그림의 생김새
    folder: {
      africa: { skin: ['dark'], hair: ['black'] }, arabia: { skin: ['olive'], hair: ['black'] }, britain: { skin: ['white'], hair: ['brown'] },
      china: { skin: ['asian'], hair: ['black'] }, france: { skin: ['white'], hair: ['brown'] }, germany: { skin: ['white'], hair: ['brown'] },
      greece: { skin: ['olive'], hair: ['black'] }, iberia: { skin: ['olive', 'white'], hair: ['brown'] }, india: { skin: ['brown'], hair: ['black'] },
      italy: { skin: ['white'], hair: ['brown'] }, japan: { skin: ['asian'], hair: ['black'] }, korea: { skin: ['asian'], hair: ['black'] },
      lowlands: { skin: ['white'], hair: ['brown'] }, native: { skin: ['brown'], hair: ['black'] }, ottoman: { skin: ['olive'], hair: ['brown'] },
      persia: { skin: ['olive'], hair: ['black'] }, russia: { skin: ['white'], hair: ['brown'] }, seasia: { skin: ['brown', 'asian'], hair: ['black'] },
      slav: { skin: ['white'], hair: ['brown'] }, tropic: { skin: ['brown'], hair: ['blond'] }
    },
    // 고장(여급 그림 묶음 이름 — G.Img.MAID_POOL)마다 그 고장 사람이 가질 수 있는 피부색·머리색
    region: {
      iberia: { skin: ['white', 'olive'], hair: ['black', 'brown'] }, france: { skin: ['white'], hair: ['brown', 'black', 'blond', 'red'] },
      westeurope: { skin: ['white'], hair: ['brown', 'blond', 'red'] }, britain: { skin: ['white'], hair: ['brown', 'red', 'blond'] },
      germany: { skin: ['white'], hair: ['blond', 'brown', 'red'] }, lowlands: { skin: ['white'], hair: ['blond', 'brown'] },
      slav: { skin: ['white'], hair: ['brown', 'blond'] }, russia: { skin: ['white'], hair: ['blond', 'brown'] },
      italy: { skin: ['white', 'olive'], hair: ['brown', 'black', 'red'] }, greece: { skin: ['olive', 'white'], hair: ['black', 'brown'] },
      ottoman: { skin: ['olive', 'white'], hair: ['black', 'brown'] }, arabia: { skin: ['olive', 'brown'], hair: ['black'] },
      persia: { skin: ['olive'], hair: ['black', 'brown'] }, india: { skin: ['brown'], hair: ['black'] },
      seasia: { skin: ['brown', 'asian'], hair: ['black'] }, tropic: { skin: ['brown'], hair: ['black', 'blond'] },
      china: { skin: ['asian'], hair: ['black'] }, japan: { skin: ['asian'], hair: ['black'] }, korea: { skin: ['asian'], hair: ['black'] },
      africa: { skin: ['dark'], hair: ['black'] }, native: { skin: ['brown'], hair: ['black'] }, inca: { skin: ['brown'], hair: ['black'] }
    },
    // 사람마다 따로 정한 생김새 (옛이야기 인물처럼 고장보다 이야기가 정한 모습이 앞서는 사람)
    person: {
      snow_white: { skin: ['white', 'asian'], hair: ['black'] },     // 눈처럼 흰 살결에 흑단 같은 머리 — 동양인이나 서양 백인 (사용자 요청 2026-11-11)
      cinderella: { skin: ['white'], hair: ['blond'] },
      sleeping_beauty: { skin: ['white'], hair: ['blond'] },
      little_mermaid: { skin: ['white'], hair: ['red'] }
    }
  };

  // 동료가 부모일 때도 같은 고장표를 읽는다. 고장이 둘인 자코모는 자란 곳인 리스본을 먼저 적었다.
  var look = G.KID_LOOK;
  look.growth = Object.create(null);
  ['m', 'f'].forEach(function (sex) {
    look.portraits[sex].forEach(function (row) {
      var source = row[0].split(':');
      if (source.length === 2) look.growth[row[0]] = { kind: source[0], id: source[1], sex: sex, home: row[2].split(' ')[0] };
    });
  });
  look.matches = function (areas, regions) {
    return areas.split(' ').some(function (a) {
      return (look.areas[a] || a).split(' ').some(function (r) { return regions.indexOf(r) >= 0; });
    });
  };

  G.HOME_ACTS = [
    // ------------------------------------------------ 어린아이 (3~7살)
    { id: 'toyship', name: '대야에 장난감 배를 띄운다', icon: 'sail', min: 3, max: 7, pic: 'yard',
      intro: ['n:마당의 대야에 물을 받고, 나무를 깎아 만든 작은 배를 띄웠다.', ['k:아빠 배도 이렇게 가? 바람은 어디서 불어?', 'k:이 배는 내 배야! 이름은… 고래호!']],
      pick: { text: '{name}의 배가 대야 한가운데에 멈춰 섰다.', opts: [
        { label: '입으로 바람을 불어 준다', fx: { bond: 7, cha: 1 }, say: 'k:간다, 간다! 아빠 바람 세다! 한 번 더!' },
        { label: '돛이 바람을 받는 이치를 알려 준다', fx: { bond: 5, int: 2 }, say: 'k:그러면 돛을 이렇게 돌리면… 어, 진짜 간다!' }] },
      cold: ['k:……(대야 건너편에 쪼그려 앉아 배만 본다)'] },
    { id: 'ride', name: '목말을 태우고 부두를 걷는다', icon: 'anchor', min: 3, max: 7, pic: 'harbor',
      intro: ['n:{name:을/를} 어깨에 올리고 해 질 녘의 부두를 걸었다.', ['k:우와, 높다! 저 배가 아빠 배야?', 'k:갈매기다! 아빠, 저 끝까지 가자!']],
      fx: { bond: 7, str: 1 }, done: ['k:내일도 또 태워 줘. 약속!'], cold: ['k:……(어깨 위에서 한참 말이 없다가, 슬며시 머리를 붙잡는다)'] },
    { id: 'draw', name: '함께 그림을 그린다', icon: 'feather', min: 3, max: 9, pic: 'drawing',
      intro: ['n:탁자에 종이를 펴고 숯 조각을 하나씩 나눠 쥐었다.', ['k:이건 아빠, 이건 엄마, 이건 나! 그리고 이건 배야.', 'k:아빠는 고래 그려 줘. 아주 큰 걸로!']],
      fx: { bond: 6, cha: 1, keep: 'drawing' }, done: ['k:이 그림은 아빠 줄게. 배에 걸어 놔!'], cold: ['k:……(말없이 종이 귀퉁이에 작은 배를 그린다)'] },
    { id: 'lullaby', name: '뱃노래를 불러 재운다', icon: 'moon', min: 3, max: 6, pic: 'night',
      intro: ['n:잠자리에 누운 {name}의 머리맡에서, 낮은 목소리로 뱃노래를 불렀다.', ['k:아빠… 그 노래 또 불러 줘…', 'k:바다에도 밤이 와…?']],
      fx: { bond: 6, cha: 1 }, done: ['w:벌써 잠들었네요. 당신 노래를 들으면 금방 자요.'], cold: ['k:……(등을 돌리고 눕지만, 노래가 끝날 때까지 귀를 기울인다)'] },
    // ------------------------------------------------ 소년·소녀 (8~12살)
    { id: 'sword', name: '목검으로 대련한다', icon: 'sword', min: 8, max: 14, pic: 'swords',
      intro: ['n:마당에서 목검 두 자루를 꺼냈다.', ['k:오늘은 꼭 한 대 맞힐 거예요, 아버지!', 'k:자세는 이렇게… 맞죠? 덤비세요!']],
      pick: { text: '{name}의 목검이 허공을 가른다. 어떻게 받아 줄까?', opts: [
        { label: '일부러 한 대 맞아 준다', fx: { bond: 8, cha: 1, pst: { cha: 1 } }, say: 'k:맞혔다! 봤어요? 제가 아버지를 맞혔어요!' },
        { label: '봐주지 않고 제대로 가르친다', fx: { bond: 4, mar: 2, str: 1, sk: { sword: 1 }, pst: { mar: 1 } }, say: 'k:아야… 한 번 더요! 이번엔 발을 안 꼬을게요.' }] },
      cold: ['k:…하라면 할게요.'] },
    { id: 'chart', name: '해도를 펴 놓고 항로를 짚어 준다', icon: 'chart', min: 8, max: 15, pic: 'chart',
      intro: ['n:서재의 큰 탁자에 해도를 펼쳤다.', ['k:여기가 우리 집이고… 아버지는 여기까지 가셨어요?', 'k:이 선은 뭐예요? 바다에도 길이 있어요?']],
      fx: { bond: 5, int: 2, sk: { survey: 1 } }, done: ['k:저도 크면 여기, 아무것도 안 그려진 데를 채울래요.'], cold: ['k:……(팔짱을 낀 채 듣지만, 눈은 해도를 따라간다)'] },
    { id: 'fishing', name: '부둣가에서 낚시를 한다', icon: 'fish', min: 8, max: 15, pic: 'pier', days: 1,
      intro: ['n:새벽같이 일어나 낚싯대를 메고 부두 끝에 앉았다.', ['k:쉿, 찌가 움직였어요!', 'k:아버지는 바다 한가운데서도 낚시를 해요?']],
      fx: { bond: 6, str: 1, cha: 1 }, done: ['k:제가 잡은 게 더 커요. 어머니께 보여 드려야지!'], cold: ['k:……(한참 뒤에야) 여긴 조용해서 좋네요.'] },
    { id: 'letters', name: '다른 나라 말을 가르친다', icon: 'book', min: 8, max: 15, pic: 'book', need: 'lang',
      intro: ['n:책상에 책을 펴고, 먼 항구에서 익힌 말을 한 마디씩 따라 하게 했다.', ['k:이 말로 「고맙습니다」는 뭐예요?', 'k:혀가 꼬여요… 다시 한 번만요.']],
      fx: { bond: 4, int: 1, lang: 1 }, done: ['k:나중에 그 항구에 가면 제가 통역할게요!'], cold: ['k:…어디에 쓰는 말인데요.'] },
    { id: 'market', name: '시장에 가서 선물을 사 준다', icon: 'sack', min: 5, max: 12, pic: 'market',
      intro: ['n:{name}의 손을 잡고 시장 골목을 돌았다.', ['k:아버지, 저것 좀 보세요!', 'k:하나만… 하나만 사 주세요.']],
      pick: { text: '{name}에게 무엇을 사 줄까?', opts: [
        { label: '팽이와 인형', cost: 60, fx: { bond: 6, cha: 2 }, say: 'k:고맙습니다! 친구들한테 자랑할래요!' },
        { label: '그림이 든 책', cost: 150, fx: { bond: 6, int: 2 }, say: 'k:바다 괴물 그림이다! 밤에 읽어 주세요.' },
        { label: '작은 나침반', cost: 400, fx: { bond: 10, int: 1, sk: { nav: 1 }, keep: 'compass' }, say: 'k:진짜 나침반…! 어디를 가도 북쪽을 알 수 있어요!' },
        { label: '구경만 하고 돌아온다', fx: { bond: 2 }, say: 'k:…다음엔 꼭이에요.' }] },
      cold: ['k:……(한 걸음 떨어져서 따라온다)'] },
    // ------------------------------------------------ 가르침 — 무엇을 가르치고, 어떤 명언을 들려줄지 (2026-10-15)
    //   명언은 제독이 3단계 이상 익힌 특기(말 빼고)를 상징하는 실제 인물의 말 — G.HOME_QUOTES. 고른 명언의 특기를 아이가 익히기도 한다
    { id: 'lesson', name: '가르침을 준다', icon: 'book', min: 6, max: 99, pic: 'book', need: 'lesson',
      intro: ['n:서재에 {name:을/를} 불러 앉혔다. 오늘은 제대로 가르쳐 볼 작정이다.', ['k:무엇을 가르쳐 주실 거예요?', 'k:아버지가 선생님이에요? …잘 부탁드립니다.']],
      cold: ['k:…들을게요. 짧게만 해 주세요.'] },
    // ------------------------------------------------ 엄마 몰래 — 아내가 있을 때
    { id: 'sneak', name: '엄마 몰래 놀러 나간다', icon: 'compass', min: 5, max: 15, pic: 'pier', need: 'sneak',
      intro: ['n:아내가 장을 보러 나간 사이, {name:이/가} 문틈으로 고개를 내밀었다.', ['k:아버지… 지금이에요. 어머니 오시기 전에 다녀와요!', 'k:쉿! 어머니한테는 비밀이에요. 약속!']],
      cold: ['k:…같이 가 주신다면, 가 볼게요.'] },
    // ------------------------------------------------ 다 자란 아이 (13살부터)
    { id: 'chess', name: '체스를 둔다', icon: 'crown', min: 11, max: 99, pic: 'chess', need: 'chess',
      intro: ['n:난롯가에 체스판을 놓고 마주 앉았다.', ['k:이번에는 봐주지 마세요.', 'k:아버지 차례예요. 오래 생각하시네요?']],
      fx: { bond: 5, int: 1 }, cold: ['k:…한 판만 둘게요.'] },
    { id: 'stars', name: '별로 위도를 재는 법을 가르친다', icon: 'star', min: 12, max: 99, pic: 'stars',
      intro: ['n:맑은 밤, 지붕 위 난간에 사분의를 놓았다.', ['k:저 별이 북극성이에요? 생각보다 흐리네요.', 'k:별의 높이가 곧 우리가 있는 곳… 신기해요.']],
      fx: { bond: 5, int: 1, sk: { nav: 2 } }, done: ['k:구름만 없으면 어디서든 집으로 돌아올 수 있겠네요.'], cold: ['k:…별은 혼자서도 봤어요. 아버지가 안 계실 때.'] },
    { id: 'ledger', name: '집안 장부를 맡겨 본다', icon: 'coin', min: 13, max: 99, pic: 'ledger',
      intro: ['n:금고의 장부와 영수증 뭉치를 {name} 앞에 내려놓았다.', ['k:이걸 제가요? …해 볼게요.', 'k:여기 셈이 안 맞아요. 누가 덜 받았네요.']],
      fx: { bond: 4, int: 1, sk: { acct: 2 }, gold: 1 }, done: ['k:다 맞췄어요. 새는 돈도 찾았고요.'], cold: ['k:…일은 일이니까요.'] },
    { id: 'duel', name: '진검으로 겨룬다', icon: 'sword', min: 15, max: 99, pic: 'duel',
      intro: ['n:마당에 나가 날을 죽인 칼 두 자루를 뽑았다.', ['k:이제 목검은 졸업입니다. 갑니다!', 'k:아버지, 손에 힘을 빼지 마십시오.']],
      fx: { bond: 4, mar: 2, sk: { sword: 3 }, pst: { mar: 1, str: 1 } }, done: ['k:…아직 멀었군요. 하지만 지난번보다는 오래 버텼습니다.', 'n:땀에 젖은 손바닥이 얼얼하다. 아이의 칼끝이 생각보다 빨라져서, 이쪽도 오랜만에 온몸을 썼다.'], cold: ['k:…봐주실 필요 없습니다.'] },
    { id: 'dream', name: '앞날을 이야기한다', icon: 'compass', min: 13, max: 99, pic: 'window', need: 'dream',
      intro: ['n:바다가 보이는 창가에 나란히 섰다.'], cold: ['k:…제 앞날이요. 물어봐 주신 건 처음이네요.'] },
    // ------------------------------------------------ 온 가족
    { id: 'dinner', name: '온 가족이 둘러앉아 저녁을 먹는다', icon: 'bread', family: true, pic: 'dinner', gap: 30,
      intro: ['n:긴 식탁에 온 가족이 둘러앉았다. 스튜 냄새가 집 안에 가득하다.', 'w:이렇게 다 같이 먹는 게 얼마 만이에요. 많이 드세요.'],
      fx: { bond: 3, rest: 1 }, done: [['k:아버지, 바다에서는 뭘 먹어요? 비스킷에 벌레 나온다던데 진짜예요?', 'k:어머니 스튜가 세상에서 제일 맛있어요.']] },
    { id: 'portrait', name: '화가를 불러 가족 그림을 남긴다', icon: 'feather', family: true, pic: 'easel', cost: 1500, days: 2, gapYears: 5,
      intro: ['n:화가가 이젤을 세우고 온 가족을 창가에 세웠다.', 'w:움직이지 말래요. …당신, 웃어요. 좀.', ['k:언제까지 서 있어야 해요? 다리 아파요…', 'k:저 좀 크게 그려 주세요!']],
      fx: { bond: 5, keep: 'portrait' }, done: ['n:이틀 뒤, 물감이 채 마르지 않은 그림이 벽에 걸렸다.'] }
  ];

  /* 집에 들어설 때 생기는 일 — { id, min, max, pic, when(조건 이름), lines, pick:{text, opts:[{label, cost, days, fx, say}]} } */
  G.HOME_HAPPEN = [
    { id: 'height', min: 3, max: 15, pic: 'height', when: 'longAway',
      lines: ['k:아버지! 저 이만큼 컸어요! 문설주에 금 그어 주세요!'],
      pick: { text: '문설주에는 지난번에 그은 금이 한참 아래에 남아 있다.', opts: [
        { label: '칼끝으로 새 금을 긋고 해를 새긴다', fx: { bond: 5 }, say: 'k:다음에 오실 때는 여기까지 클 거예요!' },
        { label: '번쩍 들어 올려 본다', fx: { bond: 4, str: 1 }, say: 'k:으악, 내려 주세요! …한 번 더요!' }] } },
    { id: 'gift', min: 3, max: 9, pic: 'shell',
      lines: ['k:아빠! 이거, 바닷가에서 주운 조개로 만들었어. 아빠 줄게!'],
      pick: { text: '{name:이/가} 조개껍데기를 실에 꿴 목걸이를 내민다.', opts: [
        { label: '목에 걸고 다니겠다고 한다', fx: { bond: 5, keep: 'shell' }, say: 'k:진짜지? 바다에서도 빼면 안 돼!' },
        { label: '선실에 잘 걸어 두겠다고 한다', fx: { bond: 3, keep: 'shell' }, say: 'k:응! 잃어버리면 안 돼.' }] } },
    { id: 'birthday', min: 3, max: 15, pic: 'cake', when: 'birthday',
      lines: ['w:당신, 마침 잘 왔어요. 곧 {name}의 생일이에요.', 'k:아버지가 제 생일에 집에 계신 건 처음이에요!'],
      pick: { text: '{name}의 생일이다.', opts: [
        { label: '잔치를 열고 선물을 준다', cost: 300, fx: { bond: 9, cha: 1 }, say: 'k:최고의 생일이에요! 고맙습니다!' },
        { label: '꿀 과자를 사서 조촐하게 축하한다', cost: 40, fx: { bond: 5 }, say: 'k:맛있어요! 내년에도 계실 거죠?' },
        { label: '바다 이야기로 대신한다', fx: { bond: 2, int: 1 }, say: 'k:…이야기도 좋아요. 그런데 과자는 없어요?' }] } },
    { id: 'vase', min: 4, max: 10, pic: 'vase',
      lines: ['n:집에 들어서자마자 와장창 소리가 났다.', 'k:……제가 그런 거 아니에요. 고양이가… 아니, 제가 그랬어요.'],
      pick: { text: '할머니 때부터 내려온 꽃병이 산산조각 나 있다.', opts: [
        { label: '다친 데는 없는지 먼저 살핀다', fx: { bond: 5 }, say: 'k:…안 혼내요? 죄송해요. 다음부터 집 안에서 안 뛸게요.' },
        { label: '함께 조각을 주워 붙여 본다', fx: { bond: 4, int: 1 }, say: 'k:여기랑 여기가 맞아요! …조금 삐뚤지만 꽃은 꽂을 수 있어요.' },
        { label: '따끔하게 꾸짖는다', fx: { bond: -3, mar: 1 }, say: 'k:…잘못했어요.' }] } },
    { id: 'fever', min: 3, max: 12, pic: 'bed',
      lines: ['w:당신, {name:이/가} 어제부터 열이 나요. 이마가 불덩이예요.'],
      pick: { text: '{name:이/가} 이불 속에서 가쁘게 숨을 쉰다.', opts: [
        { label: '의원을 부른다', cost: 300, fx: { bond: 4 }, say: 'k:…약이 써요. 그래도 아버지가 계셔서 좋아요.' },
        { label: '밤새 곁에서 물수건을 갈아 준다', days: 1, fx: { bond: 9 }, say: 'k:…아버지, 밤새 계셨어요? 이제 안 아파요.' },
        { label: '아내에게 맡긴다', fx: { bond: -2 }, say: 'w:…알겠어요. 제가 볼게요.' }] } },
    { id: 'why', min: 6, max: 14, pic: 'window', when: 'lowBond',
      lines: ['k:아버지는 왜 늘 바다에만 계세요? 다른 집 아버지는 저녁마다 집에 오는데.'],
      pick: { text: '{name:이/가} 창밖의 바다를 보며 묻는다.', opts: [
        { label: '「미안하다. 이번에는 오래 있으마.」', fx: { bond: 6 }, say: 'k:…정말요? 약속이에요.' },
        { label: '「바다 끝에 무엇이 있는지 알고 싶어서다.」', fx: { bond: 2, int: 1 }, say: 'k:…그게 그렇게 궁금해요? …저도 조금은 궁금해요.' },
        { label: '「다 너희를 위해서다.」', fx: { bond: 1 }, say: 'k:…네.' }] } },
    { id: 'stowaway', min: 9, max: 15, pic: 'barrel', when: 'highBond',
      lines: ['n:부두의 선원이 {name}의 귀를 잡고 집으로 데려왔다.', 'n:「제독님 배 식량 통에 숨어 있었습니다요.」', 'k:…저도 바다에 가고 싶었단 말이에요.'],
      pick: { text: '{name:이/가} 고개를 푹 숙이고 서 있다.', opts: [
        { label: '「때가 되면 내 손으로 태워 주마.」', fx: { bond: 6 }, say: 'k:정말이죠? 열두 살이 되면… 꼭이요!' },
        { label: '웃음을 참으며 통에 숨는 법부터 다시 배우라고 한다', fx: { bond: 5, cha: 1 }, say: 'k:…다음엔 안 들킬 거예요. 아, 아니, 안 그럴게요!' },
        { label: '위험한 짓이라고 엄하게 타이른다', fx: { bond: -2, int: 1 }, say: 'k:…네. 죄송합니다.' }] } },
    { id: 'tutor', min: 8, max: 15, pic: 'book', when: 'tutor',
      lines: ['w:가정교사 선생님이 {name} 칭찬을 많이 하셨어요. 배운 것을 보여 드리겠대요.', 'k:아버지, 들어 보세요. 제가 외운 거예요!'],
      pick: { text: '{name:이/가} 떨리는 목소리로 배운 것을 왼다.', opts: [
        { label: '끝까지 듣고 크게 칭찬한다', fx: { bond: 5, cha: 1 }, say: 'k:헤헤… 다음에는 더 긴 것도 외울게요.' },
        { label: '틀린 곳을 하나 짚어 준다', fx: { bond: 2, int: 2 }, say: 'k:아… 거기였구나. 다시 해 볼게요!' }] } },
    { id: 'quarrel', min: 13, max: 99, pic: 'window',
      lines: ['w:당신, {name:과/와} 좀 다퉜어요. 통 말을 안 들어요.', 'k:어머니는 저를 아직도 어린애로 아세요.'],
      pick: { text: '아내와 {name} 사이에 찬바람이 분다.', opts: [
        { label: '두 사람 이야기를 끝까지 들어 준다', fx: { bond: 5, cha: 1 }, say: 'k:…말하고 나니 좀 풀렸어요. 어머니께 사과드릴게요.' },
        { label: '{name}의 편을 든다', fx: { bond: 6 }, say: 'w:당신까지… 알았어요, 내가 졌어요.' },
        { label: '아내의 편을 든다', fx: { bond: -3 }, say: 'k:…아버지는 집에 계시지도 않으면서.' }] } }
  ];

  /* 추억이 담긴 물건 (player.keeps) — 바다에서 가끔 꺼내 보면 피로가 조금 풀린다 */
  G.HOME_KEEPS = {
    drawing: { name: '아이의 그림', icon: 'feather', sea: '선실 벽에 붙여 둔 {name}의 그림을 올려다보았다. 삐뚤빼뚤한 배가 웃음을 준다.' },
    shell: { name: '조개 목걸이', icon: 'heart', sea: '{name:이/가} 꿰어 준 조개 목걸이를 만지작거렸다. 집 앞 바닷가가 떠오른다.' },
    compass: { name: '{name}의 나침반', icon: 'compass', kid: true },
    portrait: { name: '가족 그림', icon: 'house', sea: '함장실에 걸어 둔 가족 그림을 한참 바라보았다. 돌아갈 곳이 있다.' }
  };

  /* 가르침 (할 일 「가르침을 준다」) — 무엇을 가르칠지. fx = 아이, pst = 제독(가르치다 보면 어른도 다시 배운다 — 절반 확률) */
  G.HOME_LESSONS = [
    { id: 'books', label: '책을 함께 읽고 뜻을 묻는다 (학문)', fx: { bond: 4, int: 2 }, pst: { 'int': 1 }, say: 'k:한 줄 한 줄 따져 보니 이야기가 달라 보여요.' },
    { id: 'arms', label: '칼 쥐는 법과 몸가짐을 가르친다 (무예)', fx: { bond: 4, mar: 2, str: 1 }, pst: { mar: 1 }, say: 'k:팔이 떨려요… 그래도 아까보다 칼끝이 안 흔들려요.' },
    { id: 'manners', label: '손님을 맞는 예법과 말씨를 가르친다 (예법)', fx: { bond: 4, cha: 2 }, pst: { cha: 1 }, say: 'k:「먼 길 오셨습니다.」 …이렇게요? 어른이 된 것 같아요.' },
    { id: 'sea', label: '바람과 별, 물길을 읽는 법을 가르친다 (바다)', fx: { bond: 4, 'int': 1, str: 1, sk: { nav: 1 } }, pst: { str: 1 }, say: 'k:바람이 어디서 오는지 알면, 바다가 덜 무서울 것 같아요.' }
  ];

  /* 아버지의 명언 — 제독이 3단계 이상 익힌 특기(말은 빼고)마다 그 특기를 상징하는 실제 인물의 말 한 마디.
     고르면 아이가 그 특기를 익히기도 한다(제독 함대가 아는 만큼까지). 3단계 특기가 없으면 nil(공자)만 */
  G.HOME_QUOTES = {
    nav: { who: '세네카', src: '『루킬리우스에게 보낸 편지』', orig: 'Ignoranti quem portum petat, nullus suus ventus est.', ko: '어느 항구로 가는지 모르는 사람에게는 어떤 바람도 순풍이 아니다.', why: '갈 곳부터 정해라. 그래야 바람이 네 편이 된다.' },
    ops: { who: '손자', src: '『손자병법』 모공편', orig: '知彼知己 百戰不殆', ko: '적을 알고 나를 알면 백 번 싸워도 위태롭지 않다.', why: '사람을 부릴 때도 같다. 저 사람과 나를 먼저 알아야 한다.' },
    cook: { who: '노자', src: '『도덕경』 60장', orig: '治大國若烹小鮮', ko: '큰 나라를 다스리는 것은 작은 생선을 굽는 것과 같다.', why: '자꾸 뒤적이면 부서진다. 큰일일수록 조심스럽고 진득하게.' },
    music: { who: '공자', src: '『논어』 태백편', orig: '興於詩 立於禮 成於樂', ko: '시로 일으키고, 예로 서며, 음악으로 이룬다.', why: '노래 한 가락이 백 마디 호령보다 사람을 하나로 묶는다.' },
    sword: { who: '미야모토 무사시', src: '『오륜서』 물의 권', orig: '千日の稽古を鍛とし、万日の稽古を錬とす', ko: '천 일의 연습을 단(鍛)이라 하고, 만 일의 연습을 련(錬)이라 한다.', why: '칼은 재주가 아니라 날마다 쌓는 것이다.' },
    gun: { who: '이순신', src: '『난중일기』', orig: '必死則生 必生則死', ko: '죽고자 하면 살고, 살고자 하면 죽는다.', why: '포연 속에서 물러서지 않는 배가 끝내 살아 돌아온다.' },
    shoot: { who: '공자', src: '『중용』 14장', orig: '射有似乎君子 失諸正鵠 反求諸其身', ko: '활쏘기는 군자와 닮았다. 과녁을 맞히지 못하면 돌이켜 자기 몸에서 까닭을 찾는다.', why: '빗나가면 바람을 탓하지 말고 네 손을 보아라.' },
    med: { who: '히포크라테스', src: '『잠언』 1편', orig: 'Ὁ βίος βραχύς, ἡ δὲ τέχνη μακρή', ko: '인생은 짧고, 의술은 길다.', why: '배울 것은 끝이 없으니 하루도 헛되이 보내지 마라.' },
    speech: { who: '소크라테스', src: '플라톤 『소크라테스의 변론』', orig: 'ὁ δὲ ἀνεξέταστος βίος οὐ βιωτὸς ἀνθρώπῳ', ko: '캐묻지 않는 삶은 살 가치가 없다.', why: '말을 잘하려면 먼저 스스로에게 묻는 법부터 배워야 한다.' },
    survey: { who: '마르코 폴로', src: '임종 때의 말 (야코포 다쿠이의 기록)', orig: 'Non ho scritto la metà di ciò che ho visto.', ko: '나는 내가 본 것의 절반도 이야기하지 않았다.', why: '세상은 해도보다 넓다. 본 것은 빠짐없이 적어 두어라.' },
    hist: { who: '키케로', src: '『웅변가론』 2권', orig: 'Historia vero testis temporum, lux veritatis, vita memoriae', ko: '역사는 시대의 증인이요, 진실의 빛이며, 기억의 생명이다.', why: '옛 기록을 읽는 사람은 한 번 사는 삶을 여러 번 산다.' },
    acct: { who: '야코프 푸거', src: '푸거가 남긴 말', orig: 'Er wolle gewinnen, dieweil er könne.', ko: '벌 수 있는 동안은 벌겠다.', why: '장사의 때는 기다려 주지 않는다. 다만 셈은 늘 바르게.' },
    ship: { who: '비트루비우스', src: '『건축십서』 1권', orig: 'firmitas, utilitas, venustas', ko: '튼튼함, 쓸모, 아름다움.', why: '배도 집도 이 셋을 갖춰야 오래 간다.' },
    theo: { who: '아우구스티누스', src: '『고백록』 1권', orig: 'inquietum est cor nostrum, donec requiescat in te', ko: '우리 마음은 당신 안에서 쉬기까지 쉬지 못합니다.', why: '어디를 떠돌든 돌아갈 곳이 있는 사람은 지치지 않는다.' },
    sci: { who: '아르키메데스', src: '파푸스가 전한 말', orig: 'Δός μοι πᾶ στῶ καὶ τὰν γᾶν κινάσω', ko: '내게 설 자리를 다오. 그러면 지구를 움직이겠다.', why: '이치를 알면 작은 힘으로도 큰 것을 움직인다.' },
    art: { who: '레오나르도 다 빈치', src: '『회화론』', orig: 'La pittura è una poesia muta, e la poesia è una pittura cieca.', ko: '그림은 말없는 시이고, 시는 눈먼 그림이다.', why: '본 것을 그려 두면 말보다 오래 남는다.' },
    craft: { who: '공자', src: '『논어』 위령공편', orig: '工欲善其事 必先利其器', ko: '장인이 일을 잘하려면 먼저 연장을 날카롭게 한다.', why: '일을 서두르지 말고 손과 연장부터 갖추어라.' },
    nil: { who: '공자', src: '『논어』 학이편', orig: '學而時習之 不亦說乎', ko: '배우고 때때로 익히면 또한 기쁘지 아니한가.', why: '아버지도 아직 배우는 중이다. 같이 배우자.' }
  };

  /* 엄마 몰래 놀러 갈 곳 — 들킬 확률은 G.BALANCE.homelife.sneakCaught (기본 0.4) */
  G.HOME_SNEAK = [
    { id: 'cave', label: '바닷가 동굴을 탐험한다', fx: { bond: 7, str: 1 }, pst: { str: 1 }, say: 'k:박쥐다! …아버지 뒤에 숨은 거 아니에요. 진짜예요.' },
    { id: 'fair', label: '장터 구경을 가서 군것질을 한다', cost: 30, fx: { bond: 7, cha: 1 }, pst: { cha: 1 }, say: 'k:꿀 과자 하나 더요! 어머니한테는 하나만 먹었다고 해요.' },
    { id: 'cape', label: '곶 끝에 올라 드나드는 배를 구경한다', fx: { bond: 6, 'int': 1 }, pst: { 'int': 1 }, say: 'k:저 배는 어디서 왔어요? 돛이 세모예요!' }
  ];
  G.HOME_SNEAK_CAUGHT = {
    lines: ['n:살금살금 대문을 열자… 팔짱을 낀 아내가 기다리고 있었다.', 'w:둘 다 어디 갔다 오는 거예요? 신발에 모래가 잔뜩이네요.', 'k:…아버지가 가자고 하셨어요.', 'w:당신! 애한테 뭘 가르치는 거예요. …다음엔 저도 데려가요. 알겠죠?'],
    safe: ['n:아내가 돌아오기 직전, 두 사람은 시치미를 뚝 떼고 식탁에 앉았다.', 'k:(작은 목소리로) 성공이에요, 아버지.']
  };

  /* 앞날 이야기에서 아이가 품는 꿈 — 가장 높은 능력을 따른다. 해마다 그 능력이 하나 더 자란다 */
  G.HOME_AIMS = {
    str: { name: '탐험가', say: '저는 지도에 없는 땅을 제 발로 밟아 보고 싶습니다.' },
    'int': { name: '학자', say: '저는 별과 바다의 이치를 책으로 남기고 싶습니다.' },
    mar: { name: '무관', say: '저는 칼로 이 집안의 깃발을 지키고 싶습니다.' },
    cha: { name: '상인', say: '저는 온 세상 항구에 우리 집 상관을 세우고 싶습니다.' }
  };
})(window.G = window.G || {});
