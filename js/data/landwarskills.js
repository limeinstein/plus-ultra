/* 육상전 부대장 특기 · 전술 (js/games/landwar.js) — 2026-12-10 사용자 요청
   ■ 부대장: 부하 6명까지 부대를 하나씩 맡는다. 부대장의 능력치가 병종의 힘을 바꾼다 (G.BALANCE.landwar.cmdSt)
       보병·기병 = 무력(주)·체력(보조) · 총병·포병 = 지력(주)·무력(보조) · 용기병 = 무력·지력 · 받는 피해 = 체력·매력
   ■ 특기: 부대장마다 하나. 특기 게이지는 차례마다 한 칸씩 차고, 적 부대가 퇴각(무너지거나 달아남)할 때마다 모든 부대장이 한 칸 더 받는다.
       게이지가 특기 값(칸 수)만큼 차면 쓸 수 있다 — 쓰면 그만큼 줄어든다. 지력 80 이상이면 한 칸 찬 채로 시작한다.
     · 이벤트 무장(이야기·전설·동화 속 사람 — G.MATE의 eventOnly·legend·tale·story, 그리고 이름난 동료)은 저마다 개별 특기 (UNIQUE)
     · 일반 무장은 능력에 맞춰 돌격·협공·기습·약탈 가운데 하나 (GENERAL · pickGeneral)
   ■ 적장(우두머리)도 특기 게이지가 있다 (FOE) — 장비의 「사자후」 같은 봉쇄 특기를 맞으면 쓰지 못한다
   ■ 전술 (TACTICS): 병종 조합(편성)과 공격 순서에 따라 붙는 버프 — 첨부 「육상전 전술」(14~19세기 유럽·동아시아·신대륙)을 게임의 다섯 병종(보병·총병·기병·포병·용기병)에 옮겼다
   특기 종류(kind)는 landwar.js 의 useSkill 이 처리한다. 설명 글은 kindDesc 로 만든다. */
(function (G) {
  'use strict';

  // [이름, 종류, 게이지 칸, 세기, 덧붙임] — 덧붙임: summon 은 합류하는 부대 이름
  var UNIQUE = {
    // 삼국지 · 삼총사 — 사용자 지정
    guan_yu: ['천리행', 'leader', 4, 3],
    zhang_fei: ['사자후', 'silence', 4, 2],
    d_artagnan: ['일사불란', 'focus', 5, 1.1],
    don_quixote: ['마상돌격', 'pierce', 4, 1.2],
    liu_bei: ['도원결의', 'gauge', 4, 2],
    zhuge_liang: ['동남풍', 'barrage', 5, 0.6],
    athos: ['침묵의 일격', 'burst', 4, 2],
    porthos: ['거인의 방패', 'taunt', 4, 0.5],
    aramis: ['기도의 손', 'heal', 4, 0.25],
    // 이름난 동료 (술집 · 역사)
    leonardo: ['거대 석궁', 'pierce', 5, 1.2],   // 「거북 전차」는 지니는 발명품 이름이라 겹치지 않게
    drake: ['화공선', 'barrage', 5, 0.5],
    barbarossa: ['해적왕의 위세', 'fear', 4, 1],
    bokuden: ['한 칼 승부', 'duel', 4, 2],
    marina: ['두 말의 통역', 'stun', 4, 2],
    tupac: ['잉카 길', 'raid', 4, 1.4],
    kisk: ['은동고 북소리', 'rally', 4, 1.2],
    ahmad: ['호르무즈 칼', 'burst', 4, 1.8],
    // 명 변경 노병
    cnvet_lu_zhen: ['꿩깃 기마대', 'raid', 4, 1.5],
    cnvet_shi_gang: ['철벽 구령', 'taunt', 4, 0.5],
    cnvet_gan_chao: ['여울 건너기', 'raid', 4, 1.4],
    cnvet_han_ding: ['변경 수비', 'fort', 4, 0.75],
    cnvet_liang_tie: ['말뚝 방책', 'trap', 3, 1.5],
    cnvet_he_run: ['군량 풀기', 'heal', 4, 0.25],
    // 아라비안나이트
    scheherazade: ['천일야화', 'stun', 4, 2],
    aladdin: ['양탄자 기습', 'raid', 4, 1.5],
    ali_baba: ['열려라 참깨', 'loot', 3, 1.3],
    sinbad: ['룩 새의 날개', 'raid', 4, 1.5],
    qamar: ['달 중의 달', 'stun', 4, 1],
    nadira: ['흑단 목마', 'raid', 4, 1.4],
    // 올림포스의 사도
    apostle_hera: ['공작 호위', 'shield', 4, 0.6],
    apostle_demeter: ['풍요의 곡창', 'heal', 4, 0.3],
    apostle_hestia: ['화로의 온기', 'rally', 4, 1.2],
    apostle_aphrodite: ['매혹의 눈길', 'stun', 4, 1],
    apostle_artemis: ['달빛 사냥', 'snipe', 4, 0.4],
    apostle_athena: ['올빼미의 지혜', 'gauge', 4, 2],
    apostle_zeus: ['번개의 심판', 'barrage', 5, 0.6],
    apostle_poseidon: ['삼지창', 'cleave', 4, 1.4],
    apostle_apollo: ['태양의 선율', 'heal', 4, 0.3],
    apostle_ares: ['전쟁의 광기', 'burst', 4, 2.2],
    apostle_hephaestus: ['청동 방진', 'fort', 4, 0.7],
    apostle_hermes: ['날개 신발', 'raid', 3, 1.3],
    apostle_dionysus: ['광란의 축제', 'curse', 4, 0.7],
    apostle_poseidon_grey: ['잿빛 해일', 'pierce', 5, 1.2],
    apostle_hades: ['저승의 문', 'fear', 4, 1],
    // 동화
    cinderella: ['자정의 종소리', 'rally', 4, 1.25],
    snow_white: ['일곱 난쟁이', 'summon', 5, 0.12, '일곱 난쟁이'],
    sleeping_beauty: ['백 년의 잠', 'stun', 5, 3],
    little_mermaid: ['물거품 노래', 'curse', 4, 0.7],
    gerda: ['맨발의 눈물', 'heal', 4, 0.3],
    elizaveta: ['눈보라 장막', 'shield', 4, 0.6],
    peter_pan: ['로스트 보이즈', 'summon', 4, 0.12, '로스트 보이즈'],
    pinocchio: ['목수의 방책', 'fort', 4, 0.75],
    little_prince: ['별빛 길잡이', 'gauge', 3, 1],
    tam: ['꾀꼬리 노래', 'stun', 4, 1],
    maria: ['마킬링의 약초', 'heal', 4, 0.3],
    tarzan: ['정글의 외침', 'summon', 4, 0.15, '밀림의 짐승들'],
    mowgli: ['늑대 형제', 'summon', 4, 0.12, '늑대 무리'],
    landon: ['야수의 포효', 'fear', 4, 1],
    amy: ['장미 한 송이', 'rally', 3, 1.15],
    sancho_panza: ['종자의 보따리', 'heal', 4, 0.25],
    simcheong: ['연꽃 환생', 'heal', 5, 0.4],
    rapunzel: ['눈물의 치유', 'heal', 4, 0.3],
    // 나폴레옹 · 잔 다르크 · 역사 인물
    napoleon: ['대포병 집중', 'volley', 5, 1.5],
    josephine: ['말메종 장미', 'heal', 4, 0.25],
    joan_of_arc: ['오를레앙 해방', 'rally', 4, 1.35],
    newton: ['만유인력', 'barrage', 5, 0.55],
    mg_magellan: ['마젤란 해협', 'pierce', 5, 1.2],
    cv_mendez: ['카누 전령', 'gauge', 3, 1],
    dc_nuno: ['수로 안내', 'raid', 4, 1.3],
    h_kimdeokryeong: ['쌍철퇴', 'cleave', 4, 1.5],
    h_jangnoksu: ['녹수의 웃음', 'stun', 4, 1],
    h_nongae: ['촉석루 결의', 'leader', 5, 2.5],
    h_chenyuanyuan: ['경국지색', 'curse', 4, 0.75],
    h_pocahontas: ['포와탄 전사', 'summon', 4, 0.15, '포와탄 전사들'],
    anne_hathaway: ['쇼터리 밥상', 'heal', 4, 0.25],
    // 암스테르담 · 베로나 · 동인도
    halina: ['술통 위 연설', 'rally', 4, 1.25],
    verberk: ['공문 한 장', 'stun', 4, 1],
    romeo: ['몬터규의 검', 'burst', 4, 1.9],
    juliet: ['발코니의 노래', 'rally', 3, 1.15],
    edmund: ['사략 허가장', 'loot', 3, 1.3],
    hamel: ['제주 표류기', 'shield', 4, 0.65],
    // 남쪽 바다의 아가씨들
    jina: ['은화 뿌리기', 'fear', 4, 1],
    kasha: ['라피아 그물', 'stun', 4, 1],
    senait: ['아크숨 성가', 'heal', 4, 0.25],
    koa: ['소 떼 몰이', 'pierce', 4, 1.1],
    luzia: ['음빌라의 맹세', 'rally', 4, 1.25],
    zahra: ['영웅의 노래', 'gauge', 4, 2],
    mariam: ['수라트 장부', 'gauge', 3, 1],
    kancana: ['가믈란 합주', 'curse', 4, 0.75],
    idris: ['육두구 숲길', 'raid', 4, 1.4],
    // 해적 · 사략선
    omalley: ['그라누알', 'raid', 4, 1.5],
    bonny: ['붉은 머리', 'burst', 4, 2],
    mread: ['플랑드르 검', 'counter', 4, 2.2],
    blackbeard: ['불타는 수염', 'fear', 5, 2],
    leyla: ['비밀 해도', 'raid', 4, 1.3],
    // 셔우드 · 스위스
    bat_hood: ['셔우드의 화살', 'snipe', 4, 0.35],
    cathy: ['깃 다듬기', 'volley', 4, 1.3],
    tell: ['사과 쏘기', 'snipe', 4, 0.5],
    robin_hood: ['셔우드 의적', 'summon', 4, 0.15, '셔우드 의적'],
    marian: ['노팅엄 기습', 'raid', 4, 1.3],
    // 서유기
    xy_misu: ['긴고주', 'stun', 4, 2],
    xy_yukino: ['털 분신술', 'cleave', 4, 1.5],
    xy_mungun: ['은빛 질주', 'pierce', 4, 1.1],
    xy_naing: ['쇠스랑 일격', 'burst', 4, 2],
    // 한산 · 피터 팬 이야기
    sy_hwanggyu: ['꽹과리 장단', 'rally', 4, 1.25],
    sy_woldam: ['병서 암송', 'gauge', 4, 2],
    sy_imcheosa: ['편전 사격', 'snipe', 4, 0.4],
    sy_hook: ['쇠갈고리', 'burst', 4, 1.9],
    sy_malindi: ['독 묻은 반지', 'curse', 4, 0.7],
    jh_smith: ['노해적의 칼', 'counter', 4, 2.2],
    jh_william: ['조타 신호', 'gauge', 3, 1],
    jh_conan: ['명탐정 추리', 'stun', 4, 1],
    jh_lucia: ['마지막 포문', 'volley', 4, 1.35],
    jh_kofi: ['황금해안 방책', 'fort', 4, 0.75],
    jh_mariam: ['사막 바람 길', 'raid', 4, 1.3],
    jh_chenlei: ['쌍서항 폭죽', 'barrage', 4, 0.45],
    jh_jane: ['아홉 날의 여왕', 'rally', 4, 1.2],
    // 황금의 세기 상회
    gs_eleonore: ['열쇠 꾸러미', 'gauge', 4, 2],
    gs_marieke: ['골목대장', 'rally', 3, 1.15],
    gs_bram: ['선장의 주먹', 'burst', 4, 1.8],
    gs_lucas: ['응급 수리', 'heal', 4, 0.2],
    gs_yusuf: ['홍해 뱃길', 'raid', 4, 1.3],
    gs_jin: ['은 한 꾸러미', 'fear', 4, 1],
    gs_kwame: ['창고 방벽', 'fort', 4, 0.75],
    gs_pieter: ['셈판 정리', 'gauge', 3, 1],
    // 달무리호
    ar_firuze: ['달무리 금고', 'loot', 3, 1.25],
    ar_gulizar: ['설득의 서한', 'stun', 4, 1],
    ar_aylin: ['해와 달 방패', 'fort', 4, 0.7],
    ar_inaya: ['타이노 암초길', 'raid', 4, 1.3],
    ar_mahina: ['별의 노래', 'gauge', 4, 2],
    ar_leonor: ['검수관의 눈', 'loot', 3, 1.2],
    ar_yasin: ['대장장이 쇠', 'counter', 4, 2],
    ar_devi: ['아유르베다', 'heal', 4, 0.35],
    ar_viola: ['기사단 암호', 'stun', 4, 1],
    ar_kya: ['안데스 보급', 'heal', 4, 0.25],
    ar_sayo: ['돛천 장막', 'shield', 4, 0.65],
    ar_emotan: ['베닌 장터', 'loot', 3, 1.3],
    ar_diouma: ['굴 칼 찌르기', 'burst', 4, 1.8],
    ar_ceiba: ['구아닌 부적', 'shield', 4, 0.65],
    ar_yunxian: ['취안저우 폭죽', 'barrage', 4, 0.5],
    ar_wulan: ['그레식 망루', 'snipe', 4, 0.35],
    ar_soyara: ['코친 역법', 'gauge', 4, 2],
    chaska: ['안데스 바람', 'curse', 4, 0.75],
    // 순다·말라카·대월·몰루카·남경
    sj_ratna: ['순다 항구령', 'stun', 4, 1],
    sj_kumala: ['보석 크리스', 'burst', 4, 1.8],
    md_huyen: ['탕롱 궁중악', 'rally', 3, 1.15],
    md_kien: ['꼬짜이 씨름', 'counter', 4, 2.2],
    sm_naira: ['향료 왕실', 'rally', 4, 1.2],
    sm_bulan: ['막탄의 창', 'cleave', 4, 1.4],
    nc_ines: ['오문 화승', 'volley', 4, 1.35],
    nc_okran: ['비단 장막', 'shield', 4, 0.65],
    dl_cuiyan: ['푸른 연기', 'curse', 4, 0.75],
    dl_xiaoman: ['서호 탄궁', 'snipe', 4, 0.35],
    dl_wangwei: ['풀빛 시', 'gauge', 4, 2],
    // 미남 선원들
    bx_said: ['줄파 뱃길', 'raid', 4, 1.3],
    bx_wayna: ['와이나의 기세', 'burst', 4, 1.8],
    bx_tommaso: ['어부의 그물', 'stun', 4, 1],
    bx_lorenzo: ['곤돌라 노', 'counter', 4, 2],
    bx_ranmaru: ['꽃잎 베기', 'burst', 4, 2],
    bx_okrang: ['모란정 노래', 'stun', 4, 2],
    bx_mujin: ['마상재', 'pierce', 4, 1.1],
    // 조선 궁궐 이야기
    br_seolhwa: ['혜민서 침술', 'heal', 4, 0.35],
    br_makdong: ['왕자 행세', 'taunt', 4, 0.55],
    br_imhae: ['거문고 검', 'burst', 4, 1.9],
    br_gwanghae: ['중립 외교', 'fear', 4, 1],
    // 마녀
    w_celestina: ['사랑의 묘약', 'curse', 4, 0.7],
    w_morgan: ['아발론의 안개', 'shield', 4, 0.6],
    w_circe: ['돼지가 되어라', 'stun', 5, 2],
    w_medea: ['콜키스의 독', 'curse', 4, 0.65],
    w_babayaga: ['절구 타고', 'raid', 4, 1.4],
    w_befana: ['숯 덩어리', 'curse', 4, 0.75],
    w_shipton: ['불길한 예언', 'fear', 4, 1],
    w_thistle: ['엉겅퀴 덤불', 'trap', 3, 1.6],
    w_yeonhwa: ['연화의 매듭', 'stun', 4, 1],
    w_qinglan: ['별실의 길잡이', 'gauge', 3, 1],
    w_malabar_tara: ['후추꽃 약초', 'heal', 4, 0.25],
    w_nadira: ['바람매듭', 'shield', 4, 0.65],
    w_aoi: ['먹달 장막', 'curse', 4, 0.75],
    w_leonie: ['밀랍 부적', 'fort', 4, 0.75],
    w_milena: ['은빛재 흔적', 'trap', 3, 1.5],
    w_brigid: ['귀항의 불씨', 'rally', 3, 1.15],
    // 무도회의 신사들
    bg_friedrich: ['해풍 기마', 'pierce', 4, 1.1],
    bg_maximilian: ['첫 왈츠', 'rally', 3, 1.15],
    bg_ferdinand: ['메디치 후원', 'gauge', 3, 1],
    bg_edmund: ['애슈버리 검', 'burst', 4, 1.8],
    bg_ottavio: ['후작가 언변', 'stun', 4, 1],
    bg_rafael: ['플라멩코', 'rally', 3, 1.15],
    bg_konrad: ['측량 조준', 'snipe', 4, 0.35],
    bg_albrecht: ['흰 제복 돌격', 'pierce', 4, 1.15],
    bg_kamran: ['공작의 지휘', 'gauge', 3, 1],
    bg_adriano: ['앙굴렘 검술', 'burst', 4, 1.8],
    bg_sebastiao: ['베자의 열병', 'rally', 4, 1.2],
    bg_alain: ['오를레앙의 담판', 'stun', 4, 1],
    bg_leopold: ['팔츠의 측량', 'snipe', 4, 0.35],
    bg_conall: ['글로스터의 호위', 'taunt', 4, 0.55],
    bg_nicolas: ['부르봉 포성', 'volley', 5, 1.4],
    bg_arjun: ['구아르다의 치유', 'heal', 4, 0.25],
    bg_raphael: ['네무르의 합주', 'rally', 3, 1.15],
    bg_erik: ['북녘의 포격', 'barrage', 5, 0.5],
    bg_lucien: ['라인강의 기습', 'raid', 4, 1.4],
    // 이야기 모드의 주인공들
    story_mateus: ['아버지의 해도', 'gauge', 3, 1],
    story_soyoung: ['바닷길 노래', 'rally', 4, 1.25],
    story_arslan: ['동료를 지키는 칼', 'cleave', 4, 1.4],
    story_jessica: ['검은 돛의 공세', 'pierce', 4, 1.2],
    story_adrian: ['황금의 장부', 'loot', 3, 1.3],
    // 세계수의 엘프
    elf_sigrun: ['세계수의 검', 'cleave', 4, 1.5],
    elf_alvir: ['엘프의 노래', 'heal', 4, 0.35],
    elf_eir: ['수호 룬', 'shield', 4, 0.6],
    elf_rodvar: ['은빛 화살', 'snipe', 4, 0.45],
    elf_lif: ['숲의 장난', 'stun', 3, 1],
    elf_unna: ['세 우물', 'gauge', 4, 2],
    // 발견의 길잡이 · 리스본 남작가
    ds_tenzing: ['히말라야 길', 'raid', 4, 1.3],
    ds_kaitau: ['마오리 별길', 'gauge', 3, 1],
    ds_tekle: ['고원 기도', 'heal', 4, 0.3],
    giacomo: ['바람둥이 눈짓', 'stun', 4, 1],
    anselmo: ['고해 신부', 'heal', 4, 0.25],
    estevao: ['노련한 호령', 'rally', 4, 1.2]
  };

  // 일반 무장 — 능력에 맞춰 넷 가운데 하나 (pickGeneral)
  var GENERAL = {
    charge: ['돌격', 'burst', 3, 1.7],
    pincer: ['협공', 'pincer', 4, 1.3],
    raid: ['기습', 'raid', 4, 1.4],
    loot: ['약탈', 'loot', 3, 1.2]
  };

  // 뒤에 합류한 이야기 동료는 원래 쓰던 일반 특기의 효과와 소모량을 그대로 쓴다.
  var personal = {
    h_curaocllo: ['코야의 기개', 'charge'],
    h_rumi: ['돌의 눈', 'charge'],
    edison: ['한밤의 등불', 'raid'],
    az_chimal: ['연기 구름', 'charge'],
    fg_lee: ['도령의 셈법', 'loot'],
    fg_jo: ['풍양의 기세', 'charge'],
    fg_jeong: ['접힌 해도', 'raid'],
    fg_song: ['두 줄의 화음', 'pincer'],
    fj_shin: ['나가사키 바람', 'charge'],
    fc_wen: ['책 속의 묘수', 'raid'],
    fv_an: ['용선의 기세', 'charge'],
    fi_qais: ['두 연의 시', 'pincer']
  };
  Object.keys(personal).forEach(function (id) {
    var pair = personal[id];
    UNIQUE[id] = [pair[0]].concat(GENERAL[pair[1]].slice(1));
  });

  // 적장 특기 (적의 종류마다) — 게이지가 cost 만큼 차면 쓴다
  var FOE = {
    native: { name: '전쟁 함성', kind: 'rally', cost: 3, k: 1.3, desc: '이번 적 차례, 적 모두의 공격 ×1.3' },
    bandit: { name: '비열한 칼질', kind: 'backstab', cost: 3, k: 1.6, desc: '우두머리가 우리 가장 약한 부대를 줄과 상관없이 ×1.6으로 친다' },
    garrison: { name: '일제 포격', kind: 'volley', cost: 3, k: 1.3, desc: '적의 총·활·포가 모두 한 부대를 노려 ×1.3으로 쏜다' }
  };

  function pct(k) { return Math.round(k * 100) + '%'; }
  function times(k) { return '×' + (Math.round(k * 100) / 100); }
  /** 특기 설명 글 */
  function kindDesc(kind, k, extra) {
    switch (kind) {
      case 'leader': return '적 우두머리에게 곧장 달려가(줄과 상관없이) 평소의 ' + k + '배로 친다';
      case 'silence': return '이번 차례와 다음 차례, 적이 특기·특수 능력을 쓰지 못한다';
      case 'focus': return '우리 부대가 모두 한 적을 몰아친다 — 그 적이 무너지면 다음 적 (공격 ' + times(k) + ')';
      case 'pierce': return '적이 가장 많이 늘어선 칸 줄을 꿰뚫으며 그 줄의 적을 모두 친다 (' + times(k) + ')';
      case 'burst': return '이 부대의 공격 ' + times(k) + ' · 받아치기를 받지 않는다';
      case 'cleave': return '목표와 그 위·아래 칸의 적까지 함께 벤다 (' + times(k) + ')';
      case 'volley': return '총병·용기병·포병이 모두 이 부대의 목표를 한꺼번에 쏜다 (' + times(k) + ')';
      case 'barrage': return '적 모두에게 불벼락 — 부대마다 이 부대 힘의 ' + times(k);
      case 'snipe': return '적 우두머리를 겨눠 그 인원의 ' + pct(k) + '를 쓰러뜨린다 (호위를 무시한다)';
      case 'heal': return '우리 부대마다 쓰러진 대원의 ' + pct(k) + '가 다시 일어선다';
      case 'shield': return '이번 적 차례, 우리 모든 부대가 받는 피해 ' + times(k);
      case 'fort': return '두 차례 동안 우리 모든 부대가 받는 피해 ' + times(k);
      case 'rally': return '이번 차례 우리 모든 부대의 공격 ' + times(k);
      case 'stun': return k >= 3 ? '적 앞줄이 모두 이번 차례 움직이지 못한다' : '적 ' + k + '부대가 이번 차례 움직이지 못한다';
      case 'curse': return '두 차례 동안 적 모두의 공격 ' + times(k);
      case 'gauge': return '다른 부대장 모두 특기 게이지 +' + k;
      case 'summon': return (extra || '원군') + ' — 우리 편 부대로 달려온다 (탐험대의 ' + pct(k) + ', 한 판에 한 번)';
      case 'fear': return '적 ' + k + '부대(우두머리 빼고 가장 작은 부대)가 겁에 질려 달아난다';
      case 'loot': return '공격 ' + times(k) + ' — 쓰러뜨린 적 1명마다 금화 6~12닢을 빼앗고, 맞은 적은 다음 차례 힘이 빠진다';
      case 'pincer': return '가까운 우리 부대 하나와 같은 적을 함께 친다 (둘 다 ' + times(k) + ')';
      case 'raid': return '줄을 무시하고 적 뒷줄까지 파고들어 ' + times(k) + '로 치고, 맞은 적은 이번 차례 움직이지 못한다';
      case 'taunt': return '이번 차례 적의 공격을 이 부대로 끌어모으고, 받는 피해 ' + times(k);
      case 'counter': return '방어 자세로 버티며 달려든 적을 ' + times(k) + '로 받아친다';
      case 'duel': return '적장에게 일기토를 건다 (받지 않거나 적장이 없으면 적장을 ×' + k + '로 친다)';
      case 'trap': return '앞길에 함정을 판다 — 다음에 달려드는 적이 ' + times(k) + '로 크게 다친다';
    }
    return '';
  }
  // 앞에서 치는 특기(부대의 공격을 대신한다) · 차례 처음에 펼치는 특기
  var ATTACK_KINDS = ['leader', 'pierce', 'burst', 'cleave', 'volley', 'barrage', 'snipe', 'loot', 'pincer', 'raid', 'duel'];

  function mk(row) { return row ? { name: row[0], kind: row[1], cost: row[2], k: row[3], extra: row[4] || null, desc: kindDesc(row[1], row[3], row[4]) } : null; }
  /** 이벤트 무장인가 — 이야기·전설·동화에서 오는 사람, 또는 개별 특기를 받은 이름난 동료 */
  //   (wd 철새·local 고장 사람·folk 등 게임 중에 지어내는 사람은 일반 무장 — wd 의 story 는 지어낸 내력 글이다)
  function isEvent(d) { return !!(d && (UNIQUE[d.id] || ((d.eventOnly || d.legend || d.tale || d.story) && !d.wd && !d.local && !d.folk))); }
  /** 일반 무장의 특기: 무력이 앞서면 돌격, 지력이면 기습, 매력·운용이면 협공, 회계·장사꾼이면 약탈 */
  function pickGeneral(d) {
    var st = (d && d.st) || [50, 50, 50, 50], sk = (d && d.sk) || {};
    var sc = {
      charge: st[2] + st[0] * 0.35 + (sk.sword || 0) * 6,
      raid: st[1] * 0.85 + (sk.survey || 0) * 8 + (sk.shoot || 0) * 4 + 8,
      pincer: st[3] * 0.8 + (sk.ops || 0) * 8 + (sk.speech || 0) * 4 + 10,
      loot: st[2] * 0.45 + (sk.acct || 0) * 14 + (sk.gun || 0) * 4 + 30
    };
    var best = 'charge';
    Object.keys(sc).forEach(function (k) { if (sc[k] > sc[best]) best = k; });
    return best;
  }
  /** 이 동료의 육상전 특기 {name, kind, cost, k, extra, desc, unique} */
  function of(id) {
    var d = G.MATE && G.MATE[id];
    if (UNIQUE[id]) { var u = mk(UNIQUE[id]); u.unique = true; return u; }
    if (!d) return mk(GENERAL.charge);
    var g = mk(GENERAL[pickGeneral(d)]);
    // 이야기 속 사람인데 개별 특기를 아직 받지 못했으면 (나중에 들어온 동료) — 일반 특기를 쓰되 이름은 그대로
    g.unique = false; g.event = isEvent(d);
    return g;
  }

  // 전술 — 병종 조합(편성)과 공격 순서. 조정값은 G.BALANCE.landwar.tac
  var TACTICS = [
    { id: 'pikeShot', name: '파이크 앤 샷', type: 'order', cond: '총병·용기병·포병이 먼저 쏜 적을, 같은 차례에 뒤이어 보병·기병이 친다', eff: '뒤이어 치는 부대의 피해 ×1.5', hist: '16세기 — 총병의 일제 사격으로 진형을 흔든 뒤 중기병이 균열로 돌격' },
    { id: 'salvo', name: '일제 사격', type: 'order', cond: '총병(용기병)이 쏜 적을 다른 총병이 이어서 쏜다', eff: '둘째 ×1.25 · 셋째부터 ×1.5 (산단사격)', hist: '17세기 선형 전술(마우리츠·구스타브 2세 아돌프) · 나가시노의 교대 사격' },
    { id: 'thunder', name: '말과 천둥', type: 'order', cond: '원주민과의 싸움 — 총·포를 맞은 적을 같은 차례에 기병이 친다', eff: '그 적은 겁에 질려 이번 차례 움직이지 못한다', hist: '콩키스타도르 — 처음 보는 말과 총포의 굉음이 대군의 전의를 꺾었다' },
    { id: 'capture', name: '적장 생포', type: 'order', cond: '적 우두머리를 같은 차례에 두 번째 부대가 잇달아 친다', eff: '두 번째 부대 ×1.5 · 호위가 흩어져 우두머리가 덜 단단하다', hist: '몬테수마·아타우알파 — 지휘관을 붙잡아 명령 체계를 마비시켰다' },
    { id: 'caracole', name: '카라콜', type: 'order', cond: '기병이 「돌격」 대신 「공격」으로 치고, 우리에게 총병·용기병이 있거나 화승총을 넉넉히 갖추었다', eff: '권총을 쏘고 돌아 나온다 — 받아치기를 받지 않는다', hist: '16세기 — 창 방진을 뚫지 못한 기병이 권총 회전 사격으로 바꾸었다' },
    { id: 'pikeSquare', name: '장창 방진', type: 'form', cond: '보병 두 부대가 같은 줄에 나란히(위·아래 칸) 선다', eff: '그 보병이 기병에게 받는 피해 ×0.7 · 기병 받아치기 ×1.5', hist: '스위스 용병·란츠크네히트 — 5~6m 장창으로 기병 돌격을 막았다' },
    { id: 'tercio', name: '테르시오', type: 'form', cond: '총병(용기병) 옆 칸이나 바로 앞 칸에 보병이 선다', eff: '그 총병이 근접·기병에게 받는 피해 ×0.6 (창숲 아래로 피신)', hist: '에스파냐 — 장창 방진 모서리에 총병 소대를 둔 거대 방진 · 척계광의 원앙진도 같은 생각' },
    { id: 'stakes', name: '방책 사격', type: 'form', cond: '총병(용기병)이 「방어」 자세로 있을 때 근접·기병이 달려든다', eff: '받아쏘기 (근접 받아치기처럼)', hist: '크레시·아쟁쿠르의 말뚝과 장궁 · 나가시노의 3중 목책' },
    { id: 'samsu', name: '삼수병', type: 'form', cond: '보병·총병·기병(용기병)·포병 가운데 세 병종 이상이 살아 있다', eff: '우리 모든 부대 공격 ×1.1', hist: '조선 훈련도감 — 포수·살수·사수 세 병종이 한 부대에서 협동' },
    { id: 'wonang', name: '원앙진', type: 'form', cond: '12명 이하의 작은 보병 부대가 둘 이상', eff: '그 보병의 근접 ×1.2 · 받는 피해 ×0.9', hist: '척계광 — 12인 1개 분대의 근접 제병협동' },
    { id: 'wagon', name: '마차 요새', type: 'form', cond: '탈것이 짐마차 — 「방어」 자세인 부대', eff: '받는 피해 ×0.7 더', hist: '후스파의 바겐부르크 · 명의 전차 진법 · 서부 개척민의 원형 마차진' },
    { id: 'banner', name: '팔기 포위', type: 'form', cond: '기병 두 부대 이상 — 기병이 적 가운데줄·뒷줄을 친다', eff: '그 공격 ×1.3 (측면·후방 포위)', hist: '후금·청의 팔기군 — 사르후 전투에서 화기 부대를 측면에서 포위' },
    { id: 'ranger', name: '산병 전술', type: 'form', cond: '숲·밀림·산에서 싸우는 총병·용기병', eff: '사격 ×1.25 · 받는 사격 ×0.8', hist: '북미 삼림의 레인저·라이플 저격 · 원주민의 매복 유격전' },
    { id: 'dragoon', name: '용기병', type: 'unit', cond: '말·낙타가 있어야 하는 병종 — 「전진」하면 두 줄까지 말을 달려 나가 내려서 바로 쏜다', eff: '전진한 차례에도 사격 (×1.1)', hist: '16세기 후반 — 말을 타고 움직이고 말에서 내려 총병처럼 싸운 기마 보병' }
  ];

  G.LANDWAR_SK = { UNIQUE: UNIQUE, GENERAL: GENERAL, FOE: FOE, TACTICS: TACTICS, ATTACK_KINDS: ATTACK_KINDS, of: of, kindDesc: kindDesc, isEvent: isEvent, pickGeneral: pickGeneral };
})(window.G = window.G || {});
