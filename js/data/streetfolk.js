/* 거리를 걷는 마을 사람 (js/systems/streetfolk.js · 그림 js/art/streetfolk.js)
   G.STREET_FOLK.types[종류] = { name: 이름표, w: 뽑힐 무게, need: 도시 조건('library'·'port'·'big'·'court'), face: 대화창 얼굴 }
     face: { town: 건물 사람 그림(A.townSpec 의 id) } 또는 { role: npcSpec 역할, g: 성별, img: npc-roles 그림, age }
   G.STREET_FOLK.sprites[종류] = 걷는 그림 이름 · petKind[도시 양식] = 그 지역 짐승 그림이 cat이면 고양이
   G.STREET_FOLK.lines[종류] = 흔한 이야기 — {city} 도시 이름 · {owner} 다스리는 나라 · {season} 철 · {ruler} 다스리는 사람
   이야기 가운데 쓸모 있는 것(시장 소식·단서·책·후원자·바람…)은 js/systems/streetfolk.js 가 그때그때 만든다. 손으로 고칠 수 있다. */
(function (G) {
  'use strict';
  G.STREET_FOLK = {
    types: {
      man: { name: '마을 사람', w: 3, face: { role: 'native', img: 'native' } },
      woman: { name: '마을 여자', w: 3, face: { role: 'maid', g: 'f', img: 'maid' } },
      boy: { name: '마을 소년', w: 2, face: { role: 'sailor', g: 'm', img: 'sailor', age: 'young' } },
      girl: { name: '마을 소녀', w: 2, face: { role: 'maid', g: 'f', img: 'maid', age: 'young' } },
      elder: { name: '마을 할아버지 (촌장)', w: 1.4, face: { role: 'priest', g: 'm', img: 'priest', age: 'old' } },
      grandma: { name: '마을 할머니', w: 1.4, face: { role: 'keeper', g: 'f', img: 'keeper', age: 'old' } },
      librarian: { name: '도서관 사서', w: 1, need: 'library', face: { town: 'librarian' } },
      innkeeper: { name: '여관 주인', nameF: '여관 안주인', w: 1, face: { town: 'innkeeper' } },
      dog: { name: '강아지', w: 1.3, animal: true },
      cat: { name: '고양이', w: 1.3, animal: true },
      adventurer: { name: '모험가', w: 1.2, face: { town: 'captain' } },
      merchant: { name: '장사꾼', w: 1.5, face: { town: 'trader' } },
      noble: { name: '젊은 귀족', nameM: '귀족 청년', nameF: '귀족 아가씨', w: 0.9, need: 'court', face: { role: 'noble', img: 'noble', age: 'young' } },
      soldier: { name: '병사', w: 1.2, need: 'big', face: { town: 'guard' } },
      navigator: { name: '항해사', w: 1.2, need: 'port', face: { town: 'boatswain' } }
    },
    // 조선에서만 초상과 보행 시트가 한 벌씩 있는 배역을 더한다.
    joseon: {
      elder: { name: '마을 어르신', w: 1.4, face: { town: 'elder' } },
      girl: { name: '마을 소녀', w: 2, face: { town: 'girl' } },
      boy: { name: '마을 소년', w: 2, face: { town: 'boy' } },
      // 기존 귀족 배역의 비중을 두 사람에게 반씩 나눈다.
      noblewoman: { name: '양반 부인', w: 0.45, need: 'court', face: { town: 'noblewoman' },
        lines: ['지난겨울에는 매화를 수놓았지요. 올봄엔 뜰에 핀 진달래를 옷소매에 옮겨 보았답니다.', '먼 나라에서는 어떤 빛깔로 비단을 물들이나요? 다음에 오실 때 작은 조각이라도 보여 주시겠어요?'] },
      noble: { name: '양반 선비', w: 0.45, need: 'court', face: { town: 'noble' },
        lines: ['이 부채에 먼 섬을 그려 넣고 싶소. 그대가 다녀온 곳 중에 유독 눈에 밟히는 섬이 있소?', '옛 지도를 베껴 그리다 보니 바다 너머 빈 곳이 참 많더군요. 그곳 이야기를 좀 들려주시겠소?'] },
      harbormaster: { name: '항구 관리인', w: 1, need: 'port', face: { town: 'harbormaster' } },
      soldier: { name: '성문 병졸', w: 1.2, face: { town: 'gatekeeper' } },
      tavernkeeper: { name: '주모', w: 1, face: { town: 'tavernkeeper' } },
      vendor: { name: '시장 상인', w: 1.5, face: { town: 'vendor' } }
    },
    lines: {
      harbormaster: ['물때를 놓치면 짐을 다 싣고도 한참을 기다려야 하오.', '어제는 포구에 들어온 배가 하도 많아서 등불을 켜 놓고 장부를 정리했소.', '먼바다 사정은 방금 닻을 내린 뱃사람들에게 물어보시오.'],
      tavernkeeper: ['먼 길 오셨지요? 주막에 들르시면 따끈한 국밥 한 그릇 말아 드릴게요.', '어제 술상에 둘러앉은 뱃사람들이 밤새 먼 나라 이야기를 하더군요.', '장날엔 새벽부터 가마솥에 불을 지펴도 점심 무렵이면 밥이 동나요.'],
      vendor: ['장을 한 바퀴 돌아보고 오시오. 물건 보는 눈은 발품을 팔아야 생기는 법이오.', '흥정할 땐 값을 깎기 전에 물건부터 찬찬히 살피시오.', '장터에 새 물건이 들어오면 그걸 실어 온 배 소식도 함께 들려오지요.'],
      man: ['오늘은 일이 일찍 끝났소. 저녁엔 술집에나 가 볼까 하오.', '{city}에 처음 왔소? 길을 잃으면 {church} 지붕을 보고 걸으시오. 어디서든 보이니까.', '{season}이라 그런지 장터가 붐비는군. 소매치기 조심하시오.', '요즘 {owner} 관리들이 세금을 또 올린다더군. 우리 같은 사람들만 죽어나지.', '배를 타는 일은 내 체질이 아니라오. 땅에 발을 붙이고 사는 게 제일이지.', '밤에 성벽 밖으로는 나가지 마시오. 별의별 사람이 다 있으니.'],
      woman: ['어머, 뱃사람이시네요. 바닷바람 냄새가 나요.', '{season}에는 저녁거리 장만하기가 힘들어요. 값이 하루가 다르게 오르니까요.', '우리 집 양반도 배를 탔었지요. 무사히 돌아오는 게 제일이에요.', '시장 끝 빵집 빵이 {city}에서 제일이에요. 꼭 들러 보세요.', '아이들이 항구에 나가 놀다 다칠까 봐 늘 걱정이에요.', '{church} 앞 우물물은 마셔도 괜찮아요. 다른 데 물은 끓여 드시고요.'],
      boy: ['우와, 아저씨 진짜 선장이에요? 저도 크면 배 탈 거예요!', '항구에 제일 큰 배가 아저씨 거예요? 돛이 몇 개예요?', '저 저쪽 골목에서 고양이 새끼가 다섯 마리나 태어났어요!', '엄마가 모르는 사람이랑 말하지 말랬는데… 아저씨는 괜찮겠죠?', '바다 끝에는 진짜 괴물이 살아요? 할아버지가 그랬어요.', '어른이 되면 지도를 그리는 사람이 될 거예요. 세상 끝까지!'],
      girl: ['안녕하세요! 이 꽃 예쁘죠? 저기 언덕에서 땄어요.', '선장님은 먼 나라에서 왔어요? 거기 사람들도 우리처럼 생겼어요?', '술집 언니가 그러는데, 선장님들은 다 부자래요.', '우리 할머니가 만든 과자 드실래요? …아, 다 먹어 버렸다.', '바다에 나가면 인어도 봐요? 저 인어 진짜 보고 싶어요.', '저는 커서 여관을 할 거예요. 손님들 이야기 듣는 게 제일 재밌거든요.'],
      elder: ['내가 젊었을 적에는 {city}도 이렇게 크지 않았네. 세월이 참 빠르지.', '이 마을 일이라면 내가 모르는 게 없네. 궁금한 게 있으면 물어보게.', '바다를 업신여기는 자는 결국 바다에 삼켜지는 법일세. 명심하게.', '{owner이} 이 땅을 다스린 지도 오래되었지. 다스리는 이가 바뀌어도 사람 사는 건 매한가지일세.', '젊은이, 서두르지 말게. 큰일은 언제나 천천히 무르익는 법이니.', '우리 마을 어귀의 오래된 나무는 내 할아버지의 할아버지 때부터 있었다네.'],
      grandma: ['아이고, 얼굴이 많이 탔네. 배에서 밥은 잘 챙겨 먹고 다니우?', '{season}엔 감기 조심해야 해. 따뜻한 국물을 자주 먹어.', '우리 영감도 바다에서 돌아오지 않았지… 그래도 자네는 꼭 돌아오게.', '젊었을 땐 나도 이 거리에서 제일가는 춤꾼이었다우. 호호.', '손주 녀석이 뱃사람이 된다고 난리야. 자네가 좀 말려 주구려.', '비 오기 전엔 무릎이 쑤시지. 오늘 밤엔 비가 오겠구먼.'],
      librarian: ['도서관에서는 조용히 해 주십시오. …아, 여긴 거리였지요.', '책은 사람보다 오래 삽니다. 그래서 저는 책을 지키는 일이 좋습니다.', '옛 항해 기록에는 지도에 없는 섬 이야기가 자주 나옵니다. 흥미롭지요.', '책을 빌려 가시면 꼭 제때 돌려주셔야 합니다. 지난번 선장님은 아직도…', '글을 읽을 줄 아는 뱃사람은 드물지요. 선장님은 어떠십니까?'],
      innkeeper: ['손님, 묵을 곳 찾으시오? 우리 여관은 이불이 깨끗하기로 소문났소.', '어젯밤에도 뱃사람들이 밤새 노래를 불러서 한숨도 못 잤다오.', '여관 하다 보면 별별 사람을 다 만나지. 어제는 동방에서 왔다는 상인이 묵었소.', '배에서 오래 지낸 사람은 땅 위에서도 몸이 흔들린다더군. 푹 자고 가시오.', '방값은 미리, 술값은 나중에. 그게 우리 집 법도요.'],
      adventurer: ['나도 한때 미지의 땅을 찾아 떠났었지. 지금은 다음 원정 자금을 모으는 중이오.', '탐험에서 제일 무서운 건 짐승도 원주민도 아니오. 굶주림과 지루함이오.', '육지 탐험을 떠날 땐 길잡이를 꼭 데려가시오. 지도만 믿다간 큰일 나오.', '세상은 생각보다 넓소. 아무리 다녀도 끝이 없더군.', '함께 떠날 사람을 찾는다면 나를 기억해 주시오. …농담이오, 아직은.'],
      merchant: ['장사는 사는 것보다 파는 것이 어렵지요. 어디에 팔지 아는 게 반이오.', '같은 물건을 한 곳에 몽땅 팔면 값이 곤두박질치오. 나눠 파시오.', '요즘은 어디나 은이 흔해져서 물건 값이 자꾸 오른다오.', '좋은 물건은 산지에서 멀리 갈수록 값이 오르는 법이오.', '선장님, 짐칸에 남는 자리 있으면 내 물건 좀 실어 주시겠소? 하하, 농담이오.'],
      noble: ['흠, 자네가 요즘 소문난 그 제독인가? 생각보다 평범하게 생겼군.', '궁정의 무도회는 지루하다네. 차라리 자네처럼 바다로 나가고 싶군.', '아버님께서는 내가 정략결혼이나 하길 바라시지. 따분한 일이야.', '{ruler}께서 요즘 새 항로에 관심이 많으시다더군. 자네에겐 좋은 기회겠지.', '좋은 칼은 좋은 가문과 같지. 세월이 지날수록 빛이 나는 법이야.'],
      soldier: ['멈추시오! …아, 거리를 걷는 것이야 자유지. 계속 가시오.', '이 도시는 {owner}의 땅이오. 법을 어기면 내가 가만있지 않을 거요.', '보초 서는 일은 지루하오. 오늘도 아무 일 없기를 바랄 뿐이오.', '요즘 항구에 수상한 배들이 드나든다는 보고가 있소. 조심하시오.', '월급은 늦고 갑옷은 무겁고… 아, 방금 그 말은 못 들은 걸로 해 주시오.'],
      navigator: ['바다에서 제일 믿을 건 별이오. 별은 거짓말을 하지 않으니까.', '폭풍이 오기 전에는 바다 냄새부터 달라지오. 그걸 맡을 줄 알아야 하오.', '좋은 항해사는 늘 돌아올 길을 생각하며 떠나지.', '나침반이 흔들리면 마음도 흔들리는 법이오. 침착하시오.', '선원들 배를 곯리지 마시오. 배고픈 선원은 반란의 씨앗이오.'],
      dog: ['멍멍! (꼬리를 힘차게 흔든다)', '킁킁… (제독의 장화 냄새를 열심히 맡는다)', '왈! 왈! (저쪽 골목을 향해 짖더니 다시 돌아본다)', '(배를 보이며 벌렁 드러눕는다. 쓰다듬어 달라는 눈치다)'],
      cat: ['야옹~ (힐끗 보더니 고개를 돌린다)', '(다리에 몸을 비비고는 휙 가 버린다)', '냐아… (햇볕 드는 곳에 앉아 꾸벅꾸벅 존다)', '(꼬리를 바짝 세우고 앞장서 걷는다. 따라오라는 듯하다)']
    },
    // 걷는 그림 (Codex가 그린 지역 20곳 × 14종, images/street-folk/<그림 이름>_<도시 양식>/walk_1…8 — tools/npc_walks.py가 images/npc-walk의 4×2 시트에서 나눈다)
    // 종류 → 그림 이름. 강아지·고양이는 지역마다 한 마리(pet) — 그 지역 그림이 개인지 고양이인지는 petKind (없으면 개)
    sprites: { man: 'town_man', woman: 'town_woman', boy: 'boy', girl: 'girl', elder: 'elder', grandma: 'grandmother', librarian: 'librarian', innkeeper: 'innkeeper',
      adventurer: 'adventurer', merchant: 'merchant', noble: 'noble_youth', soldier: 'soldier', navigator: 'navigator', dog: 'pet', cat: 'pet' },
    // 대화창 얼굴 그림(portraits/street-folk/<그림 이름>_<양식>)의 성별 (그림 이름 → {m|f: [양식…], def: 기본 성별}) — 걷는 그림의 성별은 아래 walkSex
    artSex: {
      town_man: { def: 'm' }, town_woman: { def: 'f' }, boy: { def: 'm' }, girl: { def: 'f' }, elder: { def: 'm' }, grandmother: { def: 'f' }, librarian: { def: 'f' },
      soldier: { def: 'm' }, navigator: { def: 'm' },
      innkeeper: { def: 'm', f: ['se', 'st', 'sw'] },
      noble_youth: { def: 'f', m: ['cn', 'ib', 'na', 'tr'] },
      merchant: { def: 'f', m: ['cn', 'na', 'ne', 'ru', 'st', 'tr'] },
      adventurer: { def: 'f', m: ['ne', 'ru'] }
    },
    // 걷는 그림 속 사람의 성별 (2026-10-12 눈으로 확인) — 대화창 얼굴(portraits/street-folk, 위 artSex)과 다를 때가 있다.
    // 여관 주인 걷는 그림은 20곳 모두 여자, 귀족 청년·모험가는 모두 남자, 장사꾼은 명(cn)만 남자, 마을 사람은 명·조선이 여자.
    // 거리의 이름표(여관 안주인 …)와 대화창 무릎상은 이 성별을 따른다 (artSex와 어긋나면 faceFix로 다른 얼굴).
    walkSex: {
      town_man: { def: 'm', f: ['cn', 'kr'] }, town_woman: { def: 'f' }, boy: { def: 'm' }, girl: { def: 'f' }, elder: { def: 'm' }, grandmother: { def: 'f' },
      librarian: { def: 'f' }, soldier: { def: 'm' }, navigator: { def: 'm' },
      innkeeper: { def: 'f' }, noble_youth: { def: 'm' }, adventurer: { def: 'm' }, merchant: { def: 'f', m: ['cn'] }
    },
    // 걷는 그림과 얼굴 그림의 성별이 다를 때 빌려 올 얼굴 (종류 → 역할 차례): 같은 지역 역할 그림(portraits/npc-roles/<양식>/<역할>) 가운데 성별이 맞는 첫 번째
    // (역할 그림의 성별: G.Art.rolePortraitGender — keeper·maid·merchant·noble 등은 여자, captain·sailor·native 등은 남자, 명·조선은 native도 여자)
    faceFix: {
      innkeeper: ['keeper', 'maid'], merchant: ['merchant', 'keeper', 'captain'], noble: ['native', 'captain', 'sailor'],
      adventurer: ['sailor', 'captain'], man: ['native', 'maid', 'sailor'],
      _f: ['keeper', 'maid', 'merchant'], _m: ['sailor', 'captain', 'native']
    },
    // 그 지역 그림이 종류와 맞지 않을 때 다른 그림을 빌린다 (양식 → {종류: 그림 이름}) — 조선의 「마을 사람」 그림은 여자라 머리띠를 맨 뱃사람 그림으로
    spriteFix: { kr: { man: 'navigator' } },
    petKind: { ne: 'cat', it: 'cat', is: 'cat', pe: 'cat', sw: 'cat', se: 'cat', jp: 'cat' },
    season: ['겨울', '겨울', '봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울']
  };
})(window.G = window.G || {});
