/* 지역별 발견 답사. 기존에 따로 조사하던 발견물을 2~4곳씩 잇는다.
   첫 발견의 조건은 그대로 두고, 뒤의 현장은 바로 앞 발견을 마친 제독만 조사한다. */
(function (G) {
  'use strict';
  function route(name, source, ids) {
    var steps = ids.slice(1).map(function (id, i) {
      var prev = G.DISC[ids[i]], next = G.DISC[id];
      var note = '「' + (prev.realName || prev.name) + '」의 조사 기록에 다음 실마리가 남았다. 「' + (next.clue || next.name) + '」.';
      return [id, note];
    });
    G.RESEARCH_CHAINS.push({ name: name, source: source, root: [ids[0]], steps: steps, regional: true });
  }

  // 중근동
  route('알렉산드리아의 도서관과 별자리', 'library', ['greatlib', 'ds_766']);
  route('나일 강변의 물새', 'tavern', ['sacredibis', 'ploverbird']);
  route('이집트 서부의 샘과 백악 지대', 'tavern', ['siwa', 'whitedesert']);
  route('이집트 사막에 남은 사람의 흔적', 'library', ['swimmerscave', 'nabtaplaya']);
  route('시나이 순례자의 산길', 'library', ['sinai', 'stcatherine']);
  route('사해 북쪽의 옛 정착지', 'library', ['jerichotower', 'qumranscrolls']);
  route('레반트 산지의 목재와 거석', 'library', ['cedar', 'baalbekstones']);
  route('시리아 상인들의 도시', 'library', ['aleppomosque', 'ds_308']);
  route('메소포타미아의 왕실 유물', 'library', ['ds_429', 'hanging', 'ds_537']);
  route('바그다드의 책장', 'library', ['wisdom', 'ds_753']);
  route('호르무즈에서 진주 바다로', 'tavern', ['ds_405', 'ds_424']);
  route('이란 정원의 과수', 'tavern', ['pomegranate', 'blackmulberry', 'pistachio', 'eram']);
  route('이스파한의 다리와 광장', 'library', ['ds_475', 'siosepol', 'ds_303']);
  route('소코트라의 붉은 수액', 'tavern', ['socotra', 'ds_391']);

  // 지중해
  route('로마의 경기장과 신전', 'library', ['colosseum', 'vesta', 'ds_677']);
  route('로마에 남은 황제의 건축', 'library', ['septizodium', 'constbaths']);
  route('베수비오만의 화산과 도시', 'library', ['vesuvius', 'ds_096', 'baiae']);
  route('시칠리아 북쪽의 불의 섬', 'tavern', ['sicily', 'ds_398', 'ds_399']);
  route('라벤나의 석조 무덤과 모자이크', 'library', ['theodoric', 'ds_692']);
  route('베네치아 석호의 유리와 다리', 'library', ['ds_417', 'ds_474', 'ds_325']);
  route('피렌체 이야기꾼들의 책', 'library', ['ds_754', 'ds_755']);
  route('르네상스 화가의 인체 연구', 'library', ['ds_451', 'ds_452']);
  route('이탈리아 남부의 향기 나는 감귤', 'tavern', ['lemon', 'citron']);
  route('프로방스의 수도교와 교황청', 'library', ['ds_678', 'ds_686']);
  route('알프스의 서로 다른 암봉', 'tavern', ['ds_400', 'ds_648']);
  route('사르데냐의 돌탑 마을', 'library', ['sardinia', 'sunuraxi']);
  route('몰타 항구에서 지하 무덤으로', 'tavern', ['ds_652', 'malta', 'hypogeum']);
  route('에게해 물밑의 항적', 'library', ['pavlopetri', 'antikythera']);
  route('이오니아 해안의 신전과 도서관', 'library', ['artemis', 'celsus']);
  route('에게해의 여신과 포도주의 성소', 'library', ['yria', 'heraion']);
  route('절벽에 세운 동방 교회의 수도원', 'library', ['ds_690', 'ds_689', 'sumela']);
  route('흑해 연안의 초원 문화', 'tavern', ['blacksea', 'ds_860', 'ds_566', 'ds_728']);
  route('오스만 도성의 시장과 사원', 'library', ['grandbazaar', 'suleymaniye', 'bluemosque']);
  route('고대 소아시아의 보물과 금화', 'library', ['ds_431', 'ds_432']);
  route('마그레브의 서고', 'library', ['ds_772', 'ds_768']);
  route('아프리카 북안의 항구 도시 유적', 'library', ['byrsa', 'ds_369']);
  route('시칠리아 주변의 물과 괴물 전설', 'tavern', ['pergusa', 'cyclops', 'ds_540', 'ds_541']);

  // 신대륙
  route('태평양 북서안의 바다 마을', 'tavern', ['folk_makah', 'ds_855']);
  route('캘리포니아 연안의 숲', 'tavern', ['redwood', 'ds_919']);
  route('북미 서부의 화산과 산골짜기', 'tavern', ['craterlake', 'oldfaithful', 'prismatic', 'yosemite']);
  route('모하비의 마른 분지', 'tavern', ['mojave', 'deathvalley']);
  route('북미 건조 지대의 지표', 'tavern', ['barringer', 'monumentrocks']);
  route('소노라의 선인장과 옛 마을', 'library', ['saguaro', 'casagrande']);
  route('고원에 흙으로 지은 집', 'tavern', ['folk_acoma', 'folk_taos', 'ds_567']);
  route('들소를 따라간 대평원 사람들', 'tavern', ['bison', 'ds_854', 'folk_dakota', 'folk_mandan']);
  route('북미 남동부의 흙언덕', 'library', ['povertypoint', 'moundville', 'etowah']);
  route('플로리다의 얕은 늪', 'tavern', ['folk_calusa', 'ds_918', 'everglades']);
  route('세인트로렌스의 강 마을', 'tavern', ['folk_stlawrence', 'ds_610', 'folk_wendat']);
  route('북대서양 물때와 빙산', 'tavern', ['icebergs', 'fundy']);
  route('북극의 바람을 견디는 짐승', 'tavern', ['ds_777', 'arcticwolf', 'muskox']);
  route('로키산의 호수와 산양', 'tavern', ['moraine', 'bighorn']);
  route('북미 숲의 작은 포유류', 'tavern', ['skunk', 'beaver', 'raccoon', 'opossum']);
  route('대서양을 떠도는 해조와 뱀장어', 'tavern', ['sargasso', 'ds_807']);
  route('카리브에 남은 선박과 요새', 'library', ['santamaria', 'havana']);
  route('쿠바의 정박지', 'tavern', ['ds_912', 'ds_674']);
  route('유카탄의 해안 도시', 'library', ['ds_914', 'ds_351']);
  route('메소아메리카의 옛 제단과 거석', 'library', ['teotihuacan', 'ds_724', 'laventa']);
  route('멕시코 고원의 옛 도성', 'library', ['ds_355', 'ds_356']);
  route('멕시코 장터의 작물', 'tavern', ['avocado', 'tomato', 'ds_287', 'ds_594']);
  route('선인장에서 얻는 붉은 물감', 'tavern', ['nopal', 'ds_595']);
  route('아마존 물가에 사는 동물', 'tavern', ['capybara', 'anaconda', 'piranha', 'electriceel']);
  route('아마존 강의 조수와 돌고래', 'tavern', ['ds_394', 'boto']);
  route('열대 우림에서 찾는 큰 딱정벌레', 'tavern', ['hercules', 'titanus']);
  route('남미 우림의 화려한 새', 'tavern', ['toucan', 'ds_487']);
  route('기아나 고지의 절벽과 폭포', 'tavern', ['roraima', 'angelfalls']);
  route('콜롬비아의 돌 신상과 무덤', 'library', ['sagustinstatue', 'tierradentro']);
  route('안데스 해안의 옛 도읍', 'library', ['ds_358', 'caral', 'pachacamac']);
  route('안데스 장터의 금세공과 고지대 동물', 'tavern', ['ds_571', 'ds_737', 'vicuna', 'condor']);
  route('파타고니아 산지의 빙하', 'tavern', ['torrespaine', 'peritomoreno']);
  route('남쪽 바다의 섬과 이구아나', 'tavern', ['galapagos', 'marineiguana']);
  route('브라질 숲에서 얻는 작물', 'tavern', ['cashew', 'brazilwood', 'brazilnut', 'passionflower']);

  // 동아시아 · 중국
  route('영남의 과수와 산간 마을', 'tavern', ['lychee', 'longan', 'ds_875']);
  route('강남 문인의 정원과 화초', 'tavern', ['orchid', 'ds_720', 'maehwa']);
  route('중국 남부의 돌기둥과 물길', 'tavern', ['shilin', 'huangguoshu', 'guilin', 'zhangjiajie']);
  route('민산과 운남의 높은 골짜기', 'tavern', ['yulong', 'ds_377']);
  route('장강 남쪽 산악의 물줄기', 'tavern', ['lushan', 'wuyishan']);
  route('서역에서 전해진 불교 기록', 'library', ['ds_098', 'ds_771', 'ds_719']);
  route('명대 장서와 기술서', 'library', ['ds_440', 'ds_763', 'ds_764']);
  route('세계지도와 새 기하학', 'library', ['ds_466', 'ds_765']);
  route('명대에 읽힌 두 소설', 'library', ['ds_759', 'ds_760']);
  route('주강 하구의 항구', 'tavern', ['ds_908', 'ds_415']);
  route('황하 유역의 옛 왕릉', 'library', ['caocaotomb', 'xixiatombs']);

  // 오세아니아
  route('동남부 오스트레일리아의 유대류', 'tavern', ['koala', 'ds_498']);
  route('뉴질랜드의 날지 못하는 새', 'tavern', ['kiwi', 'ds_500']);
  route('산호초의 물고기와 거북과 조개', 'tavern', ['reef', 'bluetang', 'ds_203', 'ds_504']);
  route('산호초의 산란과 은신처', 'tavern', ['ds_808', 'ds_501']);
  route('피지 군도의 마을', 'tavern', ['fiji', 'ds_572']);
  route('통가 해안의 바위와 돌문', 'library', ['mapuavaea', 'haamonga']);
  route('폴리네시아 중부의 섬길', 'tavern', ['ds_921', 'tahiti', 'borabora', 'cookisles']);

  // 인도
  route('히말라야의 빙하와 꽃밭', 'tavern', ['gangotri', 'flowers']);
  route('카슈미르 호숫가의 직물', 'tavern', ['dallake', 'ds_899']);
  route('인도 면직물의 재료와 염료', 'tavern', ['ds_291', 'ds_292', 'ds_891']);
  route('데칸의 암벽과 바위 무덤', 'library', ['bhimbetka', 'elephantacaves', 'edakkal', 'hirebenakal']);
  route('구자라트의 옛 물 저장 시설', 'library', ['dholavira', 'ranikivav']);
  route('데칸 남부의 석조 사원', 'library', ['brihadeeswarar', 'vittala']);
  route('스리랑카의 암굴과 바위 궁전', 'library', ['ds_707', 'sigiriya']);
  route('실론 연안의 바닷길', 'tavern', ['ds_423', 'ds_907', 'coconut']);
  route('인도 서안의 나무와 항구', 'tavern', ['teak', 'mango', 'ds_906']);
  route('무굴 왕실의 성과 옥잔', 'library', ['ds_704', 'redfort', 'ds_742']);

  // 북유럽
  route('아이슬란드의 계곡과 폭포', 'tavern', ['ds_659', 'gullfoss', 'asbyrgi']);
  route('북대서양 새가 깃드는 섬', 'tavern', ['ds_658', 'ds_788']);
  route('헤브리디스의 섬과 소용돌이', 'tavern', ['skye', 'corryvreckan']);
  route('스코틀랜드 섬들의 선사 유적', 'library', ['callanish', 'skarabrae']);
  route('아일랜드 수도원과 금속 공예', 'library', ['ds_427', 'ds_746']);
  route('브리튼 북부의 방벽과 성', 'library', ['ds_680', 'edinburgh']);
  route('잉글랜드의 문서와 왕권', 'library', ['whitetower', 'ds_443']);
  route('런던 무대의 희곡', 'library', ['globe', 'ds_773']);
  route('프랑스 남서부의 동굴 벽화', 'library', ['lascaux', 'niaux']);
  route('프랑스 궁정의 두 궁전', 'library', ['louvre', 'versailles']);
  route('라인 유역의 대성당', 'library', ['ds_314', 'ds_315', 'utrecht']);
  route('북해의 어장과 청어', 'tavern', ['ds_656', 'ds_880']);
  route('발트해를 건너는 한자 상인', 'library', ['ds_700', 'ds_655', 'ds_750']);
  route('발트해 연안의 바위와 요새', 'library', ['tanum', 'alesstenar', 'trelleborg']);
  route('유럽 지도 제작자의 작업대', 'library', ['ds_469', 'ds_453']);
  route('중부 유럽에서 별을 재는 법', 'library', ['ds_462', 'ds_463']);
  route('중부 유럽의 지하와 광산', 'library', ['lich', 'ds_687']);
  route('키이우의 신앙과 성화', 'library', ['kyivsophia', 'ds_688', 'ds_731']);
  route('모스크바 광장의 건축', 'library', ['kremlin', 'redsquare', 'stbasil']);
  route('북유럽 정원과 숲의 열매', 'tavern', ['gooseberry', 'blackcurrant', 'lingonberry', 'cloudberry']);
  route('알프스의 바위 북벽', 'tavern', ['matterhorn', 'ds_649']);

  // 중앙아시아
  route('카스피에서 아랄로', 'tavern', ['ds_632', 'ds_633']);
  route('사마르칸트의 왕조와 천문학', 'library', ['ds_301', 'ds_744', 'ds_460']);
  route('박트리아의 금세공', 'library', ['ds_726', 'ds_727']);
  route('고비 사막의 붉은 절벽과 모래언덕', 'tavern', ['gobi', 'bayanzag', 'elsentasarkhai', 'khongoryn']);
  route('타림 분지의 나무와 사라진 정착지', 'library', ['ds_629', 'populus', 'loulan', 'xiaohetomb']);
  route('톈산의 야생 과수', 'tavern', ['wildapple', 'walnut']);
  route('알타이의 산봉우리와 고분', 'library', ['belukha', 'pazyryk', 'ukok']);
  route('초원의 사슴돌과 왕의 무덤', 'library', ['deerstone', 'arzhan', 'noinula']);
  route('몽골 초원의 야생 말과 당나귀', 'tavern', ['przewalski', 'kulan']);
  route('고비의 낙타와 목축민', 'tavern', ['bactrian', 'folk_mongol']);
  route('티베트 불교의 승원', 'library', ['ganden', 'sera', 'drepung', 'kumbum']);
  route('티베트 고원의 호수와 두루미', 'tavern', ['namtso', 'bncrane']);
  route('히말라야 길잡이의 산길', 'tavern', ['ds_557', 'machapuchare', 'everest']);
  route('고산 초원의 야크와 영양', 'tavern', ['yak', 'chiru']);
  route('바이칼 물가의 생물과 성지', 'tavern', ['baikal', 'baikalseal', 'shamanrock']);
  route('툰드라의 순록 목축', 'tavern', ['reindeer', 'ds_859', 'ds_858']);
  route('캄차카의 화산과 섬길', 'tavern', ['klyuchevskaya', 'kamgeysers', 'ds_669']);
  route('아무르 유역의 큰고양이', 'tavern', ['amurtiger', 'amurleopard']);

  // 동남아시아
  route('태국 남부의 카르스트 해안', 'tavern', ['phuket', 'phangnga']);
  route('말레이반도 서쪽의 섬과 항구', 'tavern', ['langkawi', 'penang']);
  route('라오스의 강변 옛 도읍', 'library', ['ds_711', 'kuangsi', 'xiengthong']);
  route('메콩강 유역의 산사와 절터', 'library', ['watphou', 'preahvihear']);
  route('참파 바닷길의 탑', 'library', ['myson', 'ponagar']);
  route('베트남의 벼농사와 물소', 'tavern', ['buffalo', 'ds_876']);
  route('보르네오 강가의 숲과 마을', 'tavern', ['proboscis', 'ds_871']);
  route('말레이 군도의 수지와 향', 'tavern', ['camphor', 'ds_583']);
  route('동남아 과일 장터', 'tavern', ['durian', 'mangosteen', 'rambutan', 'salak']);
  route('열대 숲의 사마귀와 사슴벌레', 'tavern', ['orchidmantis', 'giraffestag']);
  route('암초 사이를 누비는 바다 생물', 'tavern', ['clownfish', 'angelfish', 'ds_809', 'ds_511']);
  route('팔라완에서 산호 바다로', 'tavern', ['palawan', 'ds_670', 'tubbataha']);
  route('필리핀 산지의 논과 무덤', 'library', ['ifugao', 'kabayan']);
  route('필리핀 화산과 석회암 언덕', 'tavern', ['mayon', 'chocolatehills']);
  route('술라웨시의 동물과 동굴 그림', 'library', ['babirusa', 'marospaint']);
  route('인도네시아 섬들의 화산', 'tavern', ['toba', 'krakatau']);
  route('뉴기니와 사이 해협', 'tavern', ['ds_923', 'ds_922']);

  // 이베리아
  route('대서양 섬의 포도밭', 'tavern', ['madeira', 'ds_597']);
  route('카나리아에서 서아프리카 곶으로', 'tavern', ['ds_408', 'ds_901']);
  route('이베리아 항해사의 관측과 지도', 'library', ['sagres', 'ds_454', 'ds_468', 'casacontrat']);
  route('포르투갈 선창과 항해 서사시', 'library', ['belem', 'ds_758']);
  route('안달루시아의 옛 수도', 'library', ['ds_313', 'azahara']);
  route('칸타브리아와 카스티야의 동굴', 'library', ['altamira', 'atapuerca']);
  route('발레아레스 제도의 섬과 돌무덤', 'tavern', ['mallorca', 'ibiza', 'tudons']);
  route('이베리아 서부의 나무', 'tavern', ['corkoak', 'madrono', 'marmelo', 'chestnut']);

  // 동아시아 · 일본
  route('기이 반도의 향긋한 감귤', 'tavern', ['kishumikan', 'yuzu']);
  route('교토와 요시노에서 가꾼 숲', 'tavern', ['bamboo', 'sakura']);
  route('나라의 오래된 절과 보물 창고', 'library', ['ds_713', 'ds_439']);
  route('아스카의 석조물과 돌무덤', 'library', ['iwafune', 'ishibutai']);
  route('도호쿠에서 이어지는 조몬 유적', 'library', ['sannaimaruyama', 'kamegaoka', 'oyustone']);
  route('규슈 북부의 마을과 고분', 'library', ['yoshinogari', 'iwatoyama']);
  route('일본 신화의 거울과 검', 'library', ['ds_433', 'ds_434']);
  route('산과 물가의 요괴', 'tavern', ['ds_535', 'ds_534']);
  route('규슈로 드는 바닷길', 'tavern', ['ds_617', 'ds_416']);

  // 아프리카
  route('세네갈 하구의 호수', 'tavern', ['ds_902', 'pinklake']);
  route('사하라 소금 대상', 'tavern', ['folk_tuareg', 'ds_577']);
  route('서아프리카 숲의 시장 열매', 'tavern', ['kola', 'shea']);
  route('황금 해안의 상인과 금', 'tavern', ['ds_613', 'folk_akan', 'ds_576']);
  route('나이지리아 고대 금속 공예', 'library', ['nok', 'igboukwu']);
  route('콩고강을 따라 이투리 숲으로', 'tavern', ['ds_615', 'ds_642', 'folk_mbuti', 'okapi']);
  route('스와힐리 해안의 교역 도시', 'library', ['ds_560', 'ds_721', 'gedi']);
  route('동아프리카 해안의 항구와 요새', 'library', ['ds_905', 'ds_722']);
  route('동아프리카 초원의 무리', 'tavern', ['folk_maasai', 'zebra', 'wildebeest']);
  route('사바나의 초식 동물과 포식자', 'tavern', ['antelope', 'cheetah', 'hyena', 'lion']);
  route('나미브 사막과 바위 그림', 'library', ['ds_385', 'twyfelfontein']);
  route('오카방고 유역의 옛 바위 그림', 'library', ['ds_386', 'tsodilo']);
  route('남아프리카 고지의 바위산', 'tavern', ['ds_389', 'ds_646']);
  route('에티오피아 고원의 교회와 성', 'library', ['ds_083', 'ds_373']);
  route('마다가스카르의 여우원숭이', 'tavern', ['lemur', 'ds_783']);
  route('마다가스카르의 큰 나방', 'tavern', ['sunsetmoth', 'cometmoth']);
  route('인도양의 섬과 날지 못하는 새', 'tavern', ['mauritius', 'ds_191']);

  // 동아시아 · 조선
  route('조선의 해시계와 물시계', 'library', ['ds_457', 'ds_459']);
  route('조선에서 그린 별과 천문 기구', 'library', ['ds_770', 'ds_456']);
  route('조선의 종이와 금속활자', 'library', ['ds_895', 'ds_438']);
  route('고구려의 비석과 무덤 벽화', 'library', ['ds_333', 'ds_334', 'gangseo', 'janggunchong']);
  route('가야의 철 갑옷과 무덤', 'library', ['ds_740', 'jisandong']);
  route('제주의 화산과 물질', 'tavern', ['ds_380', 'seongsan', 'ds_873']);
  route('임진왜란의 배와 일기', 'library', ['ds_473', 'ds_472']);
  route('조선 장터의 약재와 의서', 'tavern', ['omija', 'ds_874', 'ds_762']);
  route('상주의 과수 재배와 강우 기록', 'library', ['persimmon', 'ds_458']);
  route('옛 신라의 하늘과 무덤 속 유리', 'library', ['ds_331', 'ds_739']);
  route('산과 물에 깃든 조선의 전설', 'tavern', ['gumiho', 'ds_530']);
})(window.G = window.G || {});
