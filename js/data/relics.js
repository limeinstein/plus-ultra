/* 발견 유물 (발견한 자리에서 손에 넣는 물건). 글은 이 게임을 위해 새로 썼다.
   - 발견의 증거로 후원자에게 제출하면 서적은 항상 돌려받는다. 다음 탐험으로 이어지는 다른 물건도 돌려받을 수 있다.
     항구에서 스스로 발표하면 제독의 것이 되어 시장에 팔거나 쓸 수 있다.
   - 모든 발견에 유물이 있지는 않다. 지리 발견은 해도·지도(증거품)가 따로 있다.
   add(발견 id, 이름, 종류, 값 비율(발견 가치에 곱함), 설명, 덧붙일 값)
   종류: treasure 보물 · gift 장신구(gv 호감) · weapon 무기(atk) · armor 방어구(def) · book 서적(lead: 이어지는 발견)
         fig 선수상(선수상 덕: spd storm morale battle hp luck monster) · animal 동식물 */
(function (G) {
  'use strict';
  G.RELIC_KIND = { treasure: '보물', gift: '장신구', weapon: '무기', armor: '방어구', book: '서적', fig: '선수상', animal: '동식물', medicine: '약재', tool: '항해 도구' };
  // 보고 처리와 증거 미리보기, 도감이 같은 기준으로 판정한다.
  G.relicAlwaysReturned = function (r) { return !!(r && (r.kind === 'book' || r.ward || r.keepAfterReport)); };
  var LIST = [];
  function add(disc, name, kind, v, desc, extra) { LIST.push({ disc: disc, name: name, kind: kind, v: v, desc: desc, extra: extra || {} }); }

  // ------------------------------------------------------------------ 자연
  add('pamukkale', '흰 석회 결정', 'treasure', 0.2, '온천물이 층층이 쌓아 올린 눈처럼 흰 돌. 속이 비칠 만큼 맑아 학자들이 탐낸다.');
  add('canyon', '규화목 조각', 'treasure', 0.18, '나무가 오랜 세월에 걸쳐 돌로 변한 것. 나이테가 무지갯빛 마노처럼 남아 있다.');
  // ------------------------------------------------------------------ 유적
  add('carnac', '비취 간돌도끼', 'treasure', 0.3, '거석 아래 무덤에서 나온 푸른 돌도끼. 쓴 흔적이 전혀 없어 제사에 바친 것으로 보인다.');
  add('stonehenge', '금 마름모 가슴장식', 'gift', 0.3, '거석 제단 곁의 무덤에서 나온 얇은 금판. 머리카락보다 가는 선이 빈틈없이 새겨져 있다.', { gv: 16 });
  add('mycenae', '비둘기 장식 황금 잔', 'treasure', 0.35, '손잡이 위에 작은 비둘기 두 마리가 앉은 황금 잔. 옛 시인이 노래한 늙은 영웅의 잔을 닮았다.');
  add('parthenon', '대리석 부조 조각', 'treasure', 0.3, '신전 벽을 두르던 행렬 부조의 한 조각. 말 탄 젊은이의 옷자락이 바람에 날리는 듯하다.');
  add('delphi', '청동 삼발이 솥', 'treasure', 0.25, '신탁을 들으러 온 이들이 바친 청동 솥. 무녀가 앉던 삼발이 의자를 본떴다고 한다.');
  add('knossos', '황소 머리 제사 잔', 'treasure', 0.35, '검은 돌을 깎아 만든 황소 머리 모양의 잔. 눈에는 수정이, 뿔에는 금이 박혀 있다.');
  add('pyramid', '청록 유약 타일', 'treasure', 0.25, '지하 회랑의 벽을 덮던 청록색 유약 타일. 갈대 돗자리를 본뜬 무늬가 나 있다.');
  add('giza', '스핑크스 수염 조각', 'treasure', 0.3, '거대한 석상에서 떨어져 모래에 묻혀 있던 돌 수염 조각. 붉은 칠이 아직 조금 남아 있다.');
  add('kings', '우샤브티 인형', 'treasure', 0.22, '저승에서 주인 대신 일해 줄 작은 일꾼 인형. 몸에 주문이 빽빽이 새겨져 있다.');
  add('thebes', '신전 기둥 탁본', 'book', 0.1, '신전 기둥의 글자를 종이에 떠낸 것. 남쪽 누비아의 바위산에도 같은 왕의 거대한 신전이 있다고 적혀 있다.', { lead: ['abusimbel'] });
  add('abusimbel', '왕의 이름 명판', 'treasure', 0.25, '타원 테두리 안에 왕의 이름을 새긴 돌 명판. 태양신의 아들이라는 칭호가 붙어 있다.');
  add('troy', '황금 바구니 귀걸이', 'gift', 0.3, '성벽 아래 보물 더미에서 나온 귀걸이. 가는 금 사슬 수십 가닥이 바구니 모양 고리에 달려 있다.', { gv: 22 });
  add('ishtar', '유약 벽돌 사자 부조', 'treasure', 0.3, '푸른 유약 벽돌 위를 황금빛 사자가 걷는다. 행렬 길의 벽을 장식하던 것이다.');
  add('babel', '왕의 이름 찍힌 벽돌', 'book', 0.1, '왕의 이름과 공적을 찍은 구운 벽돌. 탑을 고친 왕이 남쪽의 옛 도시 우르의 신전도 고쳤다고 적혀 있다.', { lead: ['ur'] });
  add('persepolis', '날개 사자 황금 뿔잔', 'treasure', 0.35, '날개 달린 사자가 앞발을 든 모양의 황금 잔. 왕의 연회에서 쓰던 것이다.');
  add('mohenjo', '일각수 인장', 'treasure', 0.25, '뿔 하나 달린 짐승과 알 수 없는 글자를 새긴 작은 돌 도장. 아무도 그 글자를 읽지 못한다.');
  add('angkor', '압사라 부조 조각', 'treasure', 0.25, '춤추는 천상의 무희를 새긴 사암 조각. 머리 장식의 구슬 하나하나까지 섬세하다.');
  add('yungang', '사암 불두', 'treasure', 0.25, '석굴 벽에서 떨어져 나온 부처의 머리. 옅은 미소가 그대로 남아 있다.');
  add('qinshi', '진나라 청동 장검', 'weapon', 0.25, '무덤을 지키는 흙 병사 곁에서 나온 긴 청동 검. 오랜 세월에도 녹슬지 않고 날이 서 있다.', { atk: 40 });
  add('qianling', '삼채 도자기 말', 'treasure', 0.3, '초록·갈색·흰색 유약을 흘려 입힌 도자기 말. 딸린 무덤을 지키던 것이다.');
  add('muryeong', '금제 관 꾸미개', 'gift', 0.3, '불꽃처럼 피어오르는 덩굴무늬를 오려 낸 금판. 왕의 관을 꾸미던 것이다.', { gv: 24 });
  add('bulguksa', '석탑의 다라니경', 'book', 0.15, '석탑 안 사리함에서 나온 두루마리 경전. 나무판에 새겨 찍은 것으로, 세상에서 가장 오래된 인쇄물 가운데 하나다.');
  add('fertile', '청동 방울 종', 'treasure', 0.22, '논두렁 진흙 속에서 나온 커다란 청동 종. 옆면에 사슴과 절구 찧는 사람이 새겨져 있다.');
  add('borobudur', '청동 불좌상', 'treasure', 0.25, '화산재 아래 묻혀 있던 작은 청동 부처. 손끝으로 땅을 가리키고 있다.');
  add('tula', '흑요석 거울', 'treasure', 0.2, '검게 반짝이는 흑요석을 갈아 만든 거울. 사제가 앞날을 비춰 보았다고 한다.');
  add('nazca', '벌새 채색 토기', 'treasure', 0.2, '벌새와 범고래를 여러 빛깔로 그린 토기. 땅 위의 거대한 그림과 같은 짐승들이다.');
  add('tiwanaku', '태양문 금 장식판', 'treasure', 0.3, '태양의 문에 새겨진 신의 얼굴을 두드려 낸 얇은 금판.');
  add('poitiers', '성가 필사본', 'book', 0.12, '네모난 음표로 적은 성가집. 여백에 작은 짐승과 수도사가 익살스럽게 그려져 있다.');
  add('montstmichel', '기사 이야기 채색 필사본', 'book', 0.12, '수도사들이 베껴 쓴 기사 이야기. 잃어버린 성스러운 잔을 찾아 떠난 원탁의 기사들의 이야기가 이어진다.', { lead: ['grail'] });
  add('stave', '용머리 선수상', 'fig', 0.25, '교회 지붕 끝의 용머리를 본떠 깎은 선수상. 옛 북쪽 바다 사람들의 배처럼 파도를 노려본다. 해전에서 기세를 올리고 선원의 사기를 돋운다.', { battle: 0.06, morale: 0.04 });
  add('rusch', '금박 이콘', 'treasure', 0.3, '성모와 아기를 그린 목판 성화. 금박 바탕이 촛불에 은은히 빛난다.');
  add('hagiasophia', '황금 모자이크 조각', 'treasure', 0.25, '돔을 덮던 금 유리 조각 한 줌. 이것만으로도 방 안이 환해진다.');
  add('prester', '프레스터 존의 편지', 'book', 0.12, '동방의 그리스도교 왕이 보냈다는 편지의 사본. 코끼리를 채 가는 거대한 새가 사는 남쪽 섬 이야기가 있다.', { lead: ['roc'] });
  add('cappadocia', '동굴 교회 벽화 화첩', 'book', 0.1, '바위 속 교회의 벽화를 옮겨 그린 화첩. 빛바랜 성인들의 얼굴이 담겨 있다.');
  add('sepulchre', '자개 순례 십자가', 'gift', 0.2, '올리브 나무에 자개를 박아 만든 순례자의 십자가. 성지의 수도사가 건네주었다.', { gv: 14 });
  add('petra', '달걀 껍질 토기', 'treasure', 0.2, '달걀 껍데기처럼 얇게 빚은 붉은 토기. 검은 잎 무늬가 그려져 있다.');
  add('ur', '쐐기문자 점토판', 'book', 0.12, '구운 점토판에 새긴 기록. 북쪽 아카드에서 일어나 온 땅을 처음 하나로 다스린 왕의 이야기가 적혀 있다.', { lead: ['sargon'] });
  add('brendan', '성 브렌던 항해기', 'book', 0.12, '약속의 섬을 찾아 떠난 수도사들의 항해 기록. 서쪽 바다 끝의 넓은 땅과 그곳 사람들의 이야기가 있다.', { lead: ['skraeling'] });
  add('cibola', '청록석 목걸이', 'gift', 0.25, '하늘빛 돌을 꿰어 만든 목걸이. 황금 도시 대신 손에 넣은 유일한 보물이다.', { gv: 20 });
  add('ark', '역청 바른 목재 조각', 'treasure', 0.2, '산꼭대기 만년설 속에서 나온 검은 나뭇조각. 순례자들이 성물로 여긴다.');
  add('djenne', '사헬의 학자 필사본', 'book', 0.12, '별과 약초와 먼 나라를 적은 아랍 글 필사본. 동쪽 고원에 있다는 그리스도교 왕국 이야기가 있다.', { lead: ['prester'] });
  add('zimbabwe', '활석 새 조각상', 'treasure', 0.3, '돌기둥 위에 앉은 새를 활석으로 깎은 상. 왕의 혼을 지킨다고 한다.');
  add('delhimosque', '금박 경전 필사본', 'book', 0.15, '금박과 청금석 물감으로 꾸민 경전. 한 장 한 장이 그림 같다.');
  add('tajmahal', '보석 상감 대리석함', 'gift', 0.28, '흰 대리석에 붉고 푸른 보석을 박아 넣어 꽃을 새긴 작은 함.', { gv: 26 });
  add('qutb', '쇠기둥 명문 탁본', 'book', 0.1, '천 년 넘게 비를 맞고도 녹슬지 않았다는 쇠기둥의 글을 떠낸 것. 옛 왕을 기리는 찬가다.');
  add('madurai', '여러 겹 청동 등잔', 'treasure', 0.2, '여신에게 불을 바치는 여러 겹의 청동 등잔. 층마다 심지가 꽂혀 있다.');
  add('shwedagon', '비둘기피 루비', 'gift', 0.3, '불탑 꼭대기 장식과 같은 빛깔의 붉은 루비. 북쪽 산속 광산에서 났다고 한다.', { gv: 28 });
  add('ayubuddha', '금박 청동 불상 손', 'treasure', 0.22, '무너진 불상에서 떨어진 청동 손. 금박이 반쯤 남아 있다.');
  add('potala', '금니 대장경 필사본', 'book', 0.12, '금가루 먹으로 쓴 경전. 눈 덮인 고개에서 털북숭이 거인을 보았다는 순례자의 이야기가 끼워져 있다.', { lead: ['yeti'] });
  add('konjiki', '금동 봉황 선수상', 'fig', 0.25, '지붕 위의 봉황을 본떠 금동으로 만든 뱃머리 장식. 행운이 따르고 선원이 힘을 낸다.', { luck: 0.06, morale: 0.05 });
  add('pueblo', '흑백 번개무늬 항아리', 'treasure', 0.2, '흰 바탕에 검은 번개 무늬를 그린 항아리.');
  add('machupicchu', '태양의 금 원반', 'treasure', 0.35, '태양신의 얼굴을 두드려 낸 커다란 금 원반.');
  add('sacsay', '별 모양 청동 곤봉', 'weapon', 0.2, '머리가 별처럼 뾰족한 청동 곤봉. 잉카 전사들이 쓰던 것이다.', { atk: 12 });
  add('moai', '거인상의 산호 눈', 'treasure', 0.12, '흰 산호를 깎아 흰자위로, 검은 흑요석을 박아 눈동자로 삼은 거인상의 눈. 눈을 끼우면 석상이 마을을 지키는 힘을 얻는다고 섬사람들은 믿었다.');
  add('mu', '가라앉은 대륙의 석판', 'treasure', 0.12, '태양 무늬와 알 수 없는 기호가 새겨진 석판. 산호가 들러붙어 있다.');
  add('mu', '해저 여신상', 'fig', 0.1, '바다 밑 신전에서 건진 여신상. 뱃머리에 달면 폭풍이 비켜 가고 행운이 따른다고 한다.', { luck: 0.1, storm: 0.15, morale: 0.1 });
  add('isfahanmosque', '일곱 빛깔 타일', 'treasure', 0.2, '일곱 빛깔 유약으로 꽃과 덩굴을 그린 타일.');
  add('alhambra', '나스르 왕조 장식검', 'weapon', 0.3, '칼자루를 에나멜과 상아로 꾸민 그라나다의 검. 날도 잘 선다.', { atk: 44 });
  add('ananda', '긁은무늬 칠기 합', 'treasure', 0.2, '옻을 여러 겹 칠하고 긁어 무늬를 낸 둥근 합.');
  // ------------------------------------------------------------------ 보물 (찾은 그 보물이 곧 유물이다)
  add('beowulf', '황금 멧돼지 투구', 'armor', 0.45, '꼭대기에 멧돼지 장식을 단 북방 전사의 투구. 쓰는 이를 지켜 준다고 한다.', { def: 9 });
  add('kingjohn', '잃어버린 왕관 보석', 'treasure', 0.45, '밀물에 휩쓸려 사라졌다는 왕실 보물 가운데 하나. 개펄 속에서 찾아냈다.');
  add('agamemnon', '아가멤논의 황금 가면', 'treasure', 0.5, '수염 난 왕의 얼굴을 두드려 낸 황금 가면.');
  add('tutankh', '운철 단검', 'weapon', 0.25, '하늘에서 떨어진 쇠로 벼렸다는 단검. 금 칼집에 넣어 소년왕과 함께 묻혔다.', { atk: 48 });
  add('tutankh', '날개 풍뎅이 가슴장식', 'gift', 0.3, '날개 달린 풍뎅이가 태양을 받드는 가슴장식. 사막에서 난 노란 유리 돌이 박혀 있다.', { gv: 30 });
  add('rosetta', '세 글자 비문 탁본', 'book', 0.2, '같은 포고문을 세 가지 글자로 새긴 비석을 떠낸 것. 상형문자를 풀 열쇠이며, 나일 상류 테베의 신전 이야기가 나온다.', { lead: ['thebes'] });
  add('sargon', '사르곤 왕의 청동 두상', 'treasure', 0.45, '곱슬 수염을 가지런히 땋은 왕의 청동 두상. 눈에 박았던 보석은 사라졌다.');
  add('urcrown', '금잎 머리장식', 'gift', 0.4, '금잎과 청금석 구슬을 엮은 왕비의 머리장식.', { gv: 30 });
  add('goldplate', '금은 기초판', 'treasure', 0.45, '왕궁 주춧돌 아래 묻은 금판과 은판. 왕의 이름이 세 가지 말로 새겨져 있다.');
  add('ewer', '사산 왕조 은 주전자', 'treasure', 0.45, '몸통에 춤추는 여인들을 두드려 새긴 은 주전자.');
  add('shiva', '춤추는 시바 청동상', 'treasure', 0.45, '불꽃 고리 안에서 한 발을 들고 춤추는 신의 청동상.');
  add('goldelephant', '황금 코끼리', 'treasure', 0.45, '보석 안장을 얹은 신성한 흰 코끼리를 본뜬 황금 세공품.');
  add('jadesuit', '금루옥의', 'treasure', 0.42, '옥 조각 이천여 장을 금실로 꿰맨 왕의 수의. 몸을 썩지 않게 한다고 믿었다.');
  add('bronze', '짐승 얼굴 청동 술잔', 'treasure', 0.45, '눈을 부릅뜬 짐승 얼굴 무늬가 새겨진 제사용 세발 술잔.');
  add('cloisonne', '칠보 향합', 'gift', 0.35, '구리 선으로 칸을 나누고 푸른 유약을 채워 구운 향합.', { gv: 22 });
  add('seismo', '후풍지동의', 'treasure', 0.45, '여덟 마리 용이 구슬을 문 청동 항아리. 지진이 난 쪽의 용이 구슬을 떨어뜨린다.');
  add('glassbowl', '깎은무늬 흰 유리그릇', 'treasure', 0.45, '둥근 무늬를 빙 둘러 깎아 낸 투명한 유리 사발. 서쪽 먼 나라에서 건너왔다.');
  add('goldseal', '뱀 손잡이 금도장', 'treasure', 0.45, '뱀 모양 손잡이가 달린 작은 금도장. 옛 황제가 바다 건너 왕에게 내린 것이다.');
  add('tutankh', '소년왕의 황금 가면', 'treasure', 0.5, '미라의 얼굴을 덮던 순금 가면. 이마에는 코브라와 독수리가, 눈가에는 청금석이 박혀 있다. 무게가 사람 머리보다 무겁다.');
  add('sillacrown', '굵은고리 금귀걸이', 'gift', 0.3, '작은 금 알갱이를 땜질해 붙인 신라 귀걸이. 굵은 고리에 나뭇잎 모양 드리개가 달려 있다.', { gv: 24 });
  add('cheonmado', '천마 말다래', 'treasure', 0.4, '흰 말이 하늘을 달리는 그림이 그려진 말다래 한 쌍. 자작나무 껍질이 천 년을 견뎠다.');
  add('baekjecenser', '봉황 꼭지 장식', 'treasure', 0.3, '향로 꼭대기에 앉아 있던 봉황과 같은 솜씨로 만든 금동 장식. 날개깃 하나하나가 살아 있는 듯하다.');
  add('hanseal', '전국옥새', 'treasure', 0.5, '하늘의 명을 새긴 황제의 옥새. 가진 이는 천하의 주인을 자처할 수 있다 — 그래서 늘 피를 불렀다.');
  add('guanyublade', '청룡언월도', 'weapon', 0.3, '푸른 용이 서린 반달 칼. 무겁지만 한번 휘두르면 막을 자가 없다.', { atk: 58 });
  add('libai', '이태백 시고', 'treasure', 0.35, '시인이 취해 적은 시 원고. 끝장에 사천 땅 높은 산길이 하늘 오르기보다 어렵다는 노래가 적혀 있다.');
  add('kohinoor', '빛의 산', 'treasure', 0.5, '달걀만 한 금강석. 빛을 받으면 방 안이 온통 무지갯빛으로 물든다.');
  add('genghis', '대칸의 황금 안장', 'treasure', 0.35, '말 위에서 세상을 얻은 대칸의 황금 안장. 앞가리개에 사슴 두 마리가 돋을새김되어 있다.');
  // keepAfterReport: 보고해도 제독에게 돌아온다 — 여의봉과 합쳐 롱기누스의 창을 만든다 (2026-12-15 · js/systems/xiyou.js 「뒷이야기」)
  add('holylance', '성창의 금 덮개', 'treasure', 0.3, '성스러운 창날을 감싸던 금 덮개. 「주님의 창과 못」이라는 글이 새겨져 있다.', { keepAfterReport: true });
  add('crystalskull', '수정 해골', 'treasure', 0.45, '맑은 수정 한 덩이를 통째로 깎은 해골. 빛을 받으면 눈구멍이 빛난다.');
  add('eldorado', '황금 뗏목상', 'treasure', 0.45, '금가루를 바른 왕이 호수 한가운데로 나아가는 의식을 본뜬 황금 뗏목.');
  add('jademask', '비취 가면', 'treasure', 0.45, '비취 조각을 맞춰 붙인 왕의 가면. 눈은 조개껍데기와 흑요석이다.');
  add('grail', '아서 왕의 성배', 'treasure', 0.4, '소박한 나무 잔처럼 보이지만, 손에 들면 따뜻한 빛이 번진다.');
  // 성검 엑스칼리버는 성배가 아니라 「엑스칼리버 — 호수의 검」(js/data/chaindisc.js · 아발론 사슬)을 찾으면 나온다 (2026-11-07 사용자 요청)
  add('excalibur', null, 'weapon', 0, null, { use: 'excalibur', price: 250000 });
  add('stcrown', '성 이슈트반의 왕관', 'treasure', 0.45, '꼭대기 십자가가 비스듬히 기운 왕관. 에나멜 성인상이 둘러 있다.');
  add('reliquary', '동방박사의 유물함', 'treasure', 0.4, '금과 보석과 에나멜로 지은 작은 성당 모양의 유물함.');
  add('ifehead', '이페의 두상', 'treasure', 0.45, '가는 줄무늬가 얼굴을 덮은 사실적인 왕의 두상.');
  // ------------------------------------------------------------------ 생물
  add('rubber', '튀는 고무공', 'treasure', 0.15, '나무 수액을 굳혀 만든 공. 땅에 던지면 사람 키보다 높이 튀어 오른다.');
  add('sequoia', '거목의 솔방울', 'animal', 0.12, '달걀만 한 솔방울과 작은 씨앗. 이것이 탑보다 높은 나무가 된다.');
  add('breadfruit', '빵나무 묘목', 'animal', 0.2, '구우면 빵 맛이 나는 열매가 열리는 나무의 모종. 옮겨 심으면 굶주림을 덜 수 있다.');
  add('lotus', '큰 연꽃 씨앗', 'animal', 0.15, '잎 위에 아이가 앉을 수 있는 연꽃의 씨앗. 옮겨 심을 연못을 찾는 귀족이 많다.');
  add('papyrus', '파피루스 두루마리', 'book', 0.15, '갈대로 만든 종이에 적힌 두루마리. 사막 가장자리에 선 세 거대한 무덤의 이야기가 있다.', { lead: ['giza'] });
  add('tarantula', '새잡이거미 표본', 'animal', 0.2, '손바닥보다 큰 털북숭이 거미를 말린 것.');
  add('llama', '라마 한 쌍', 'animal', 0.25, '짐을 지고 높은 산길을 오르는 순한 짐승. 화가 나면 침을 뱉는다.');
  add('moose', '주걱사슴 뿔', 'animal', 0.2, '손바닥처럼 넓적하게 펼쳐진 거대한 뿔.');
  add('frigatebird', '군함조 선수상', 'fig', 0.2, '날개 한 번 치지 않고 바람을 타는 새를 본떠 선원들이 깎은 선수상. 배가 조금 빨라진다.', { spd: 0.04, storm: 0.02 });
  add('tortoise', '갈라파고스땅거북 등딱지', 'animal', 0.2, '어른 둘이 들어갈 만큼 커다란 등딱지.');
  add('albatross', '알바트로스 선수상', 'fig', 0.25, '폭풍 속에서도 배를 따라오던 큰 새를 본뜬 선수상. 뱃사람들은 이 새를 해치지 않는다. 폭풍을 비켜 간다.', { storm: 0.08, luck: 0.03 });
  add('kangaroo', '캥거루 가죽', 'animal', 0.18, '뒷다리로 뛰는 짐승의 가죽. 배에 새끼를 넣는 주머니가 달려 있다.');
  add('paradise', '극락조 깃털 장식', 'gift', 0.3, '발 없이 평생 하늘을 난다는 새의 깃털. 귀부인들이 앞다투어 탐낸다.', { gv: 26 });
  add('sable', '검은담비 목도리', 'gift', 0.3, '윤기 흐르는 검은 털로 지은 목도리. 왕후도 탐내는 모피다.', { gv: 24 });
  add('tiger', '호랑이 가죽 망토', 'armor', 0.2, '줄무늬가 선명한 호랑이 가죽으로 지은 망토. 걸치기만 해도 상대가 움찔한다.', { def: 4 });
  add('coelacanth', '실러캔스 박제', 'animal', 0.25, '다리 같은 지느러미가 달린 푸른 물고기. 옛 돌에 새겨진 물고기와 꼭 닮았다.', { cabinDecor: 'mount' });
  add('komodo', '괴수 가죽 갑옷', 'armor', 0.2, '작은 뼈가 비늘처럼 박힌 두꺼운 가죽으로 지은 갑옷.', { def: 7 });
  add('penguin', '아프리카펭귄 박제', 'animal', 0.2, '날개로 물속을 나는 검고 흰 새.', { cabinDecor: 'mount' });
  add('ostrich', '타조 깃털 부채', 'gift', 0.25, '사람 키만 한 새의 부드러운 깃털로 만든 부채.', { gv: 18 });
  add('hippo', '하마 엄니 조각품', 'treasure', 0.25, '상아보다 단단한 엄니에 새긴 조각. 오래 두어도 누렇게 변하지 않는다.');
  add('crocodile', '악어가죽 갑옷', 'armor', 0.2, '칼날도 미끄러지는 두꺼운 등가죽으로 지은 갑옷.', { def: 6 });
  add('polarbear', '북극곰 가죽 외투', 'armor', 0.25, '얼음 바다의 바람도 막아 주는 두툼한 흰 모피 외투.', { def: 5 });
  add('yeti', '붉은 털 뭉치', 'animal', 0.2, '눈밭의 바위에 걸려 있던 길고 붉은 털. 사람의 것도 곰의 것도 아니다.');
  add('roc', '로크의 깃털', 'treasure', 0.25, '돛대만큼 길다는 큰 새의 깃털. 누군가는 커다란 야자잎일 뿐이라고 한다.');
  add('mokele', '수룡 선수상', 'fig', 0.2, '호숫가 사람들이 물속 괴물을 달래려고 깎아 둔 목상. 뱃머리에 달면 괴물이 가까이 오지 않는다.', { monster: 0.35, battle: 0.03 });
  add('minotaur', '양날 도끼 라브리스', 'weapon', 0.25, '미궁의 벽마다 새겨진 양날 도끼. 괴물의 우리 앞에 걸려 있었다.', { atk: 17 });
  add('troll', '떡갈나무 곤봉', 'weapon', 0.2, '거인이 휘두르던 옹이투성이 곤봉. 무겁지만 한 방이 세다.', { atk: 11 });
  add('nessie', '물속 괴물의 비늘', 'animal', 0.2, '호숫가 자갈밭에서 주운 손바닥만 한 비늘. 물고기의 것치고는 너무 크다.');
  // ------------------------------------------------------------------ 민족
  add('khoikhoi', '그림 새긴 타조알 물통', 'treasure', 0.2, '구멍을 뚫어 물을 담는 타조알. 표면에 짐승 그림이 새겨져 있다.');
  add('padaung', '놋쇠 목고리', 'gift', 0.2, '목을 길게 늘이는 데 쓰는 놋쇠 고리. 햇빛에 금처럼 빛난다.', { gv: 16 });
  add('aborigine', '부메랑', 'weapon', 0.2, '던지면 빙 돌아 제자리로 오는 굽은 나무 막대.', { atk: 7 });
  add('inuit', '뼈 작살', 'weapon', 0.2, '바다짐승의 뼈를 깎아 만든 작살. 촉이 몸속에서 옆으로 돌아 빠지지 않는다.', { atk: 9 });
  add('patagon', '과나코 가죽 망토', 'armor', 0.2, '거인이라 불린 사람들이 두르던 부드러운 가죽 망토.', { def: 5 });
  add('nestorian', '경교비 탁본', 'book', 0.12, '빛나는 가르침이 큰 나라에 들어왔다는 비석을 떠낸 것. 옛 황제와 여제를 함께 모신 능 이야기가 있다.', { lead: ['qianling'] });
  add('aztec', '깃털 방패', 'armor', 0.2, '초록 깃털로 짐승을 수놓은 둥근 방패. 가볍지만 튼튼하다.', { def: 8 });
  add('aztec', '케찰 깃털 머리장식', 'gift', 0.3, '신성한 새의 긴 초록 깃털 수백 개를 금판에 꽂은 머리장식.', { gv: 30 });
  add('inca', '황금 옥수수', 'treasure', 0.35, '금으로 빚은 옥수수 이삭. 태양 신전의 정원에 심겨 있었다고 한다.');

  // ------------------------------------------------------------------ 수호 유물 — 지니고 있으면 특정 공격을 막는다 (2026-11-11 사용자 요청 「이지스의 방패 같은 아이템을 발견물의 증거로」)
  //   ward: 막는 공격 (G.Ward.NAME) — gun 일기토 비밀무기(권총·던진 단검) · deathblow 일기토 일격필살 · roar 일기토 호통 · fire 해전의 불길(용머리 불·불 뿜는 괴물) · ram 바다 괴물의 들이받기
  //   일기토는 제독이 직접 싸울 때, 해전은 우리 함대 모든 배. 발견의 증거이지만 후원자에게 보고해도 「그대가 지녀야 할 물건」이라며 돌려받는다 (js/systems/sponsor.js SP.submitProof)
  //   막는 자리: js/games/duel.js (secret·deathblow·roar) · js/scenes/battle.js updateBalls (fire) · js/systems/seamonsters.js 돌진 (ram)
  add('parthenon', '아이기스', 'armor', 0.45, '파르테논의 아테나 여신상이 들던 방패를 본떠 신전에 바친 청동 방패. 가운데에서 메두사의 머리가 노려본다. 제우스의 벼락도 튕겨 냈다는 방패라, 지니고 있으면 일기토에서 상대가 품에서 꺼낸 권총 탄환이나 던진 단검(비밀무기)이 튕겨 나간다.', { rid: 'r_parthenon_aegis', def: 12, ward: 'gun' });
  add('troy', '아이아스의 방패', 'armor', 0.45, '일곱 겹 소가죽 위에 청동 한 겹을 씌운 탑 같은 방패. 트로이 성벽 아래에서 헥토르의 창이 여섯 겹을 뚫고 일곱 번째 가죽에서 멈췄다고 한다. 지니고 있으면 일기토에서 상대의 일격필살이 방패에 걸려 들어오지 않는다.', { rid: 'r_troy_ajax', def: 14, ward: 'deathblow' });
  add('munmu', '만파식적', 'treasure', 0.4, '바다의 용이 된 문무왕이 보낸 대나무로 깎았다는 피리. 불면 적병이 물러가고 성난 파도가 잔다고 했다. 대왕암 앞 감은사 터 금당 밑, 용이 드나들었다는 구멍 곁에서 나왔다. 지니고 있으면 일기토에서 상대의 호통에 흔들리지 않는다.', { rid: 'r_munmu_manpa', ward: 'roar' });
  add('cappadocia', '성 게오르기우스의 방패', 'armor', 0.4, '흰 바탕에 붉은 십자가를 그린 기사의 방패. 카파도키아에서 났다는 성인이 용을 찌를 때 들었던 바로 그 방패라고 바위 교회의 수도사들이 말한다. 용의 불길이 이 방패 앞에서 갈라졌다 — 지니고 있으면 해전에서 우리 함대에 불이 붙지 않는다(용머리 배의 불길·불 뿜는 바다 괴물).', { rid: 'r_cappadocia_george', def: 11, ward: 'fire' });
  add('brendan', '성 브렌던의 종', 'treasure', 0.4, '수도사 브렌던이 가죽배 이물에 달고 다녔다는 손바닥만 한 쇠 종. 일행이 섬인 줄 알고 큰 고래 등에 올라 미사를 올렸을 때도 고래는 이 종소리를 듣고 가만히 있었다고 한다. 지니고 있으면 해전에서 바다 괴물이 우리 배를 들이받지 못하고 비켜 간다.', { rid: 'r_brendan_bell', ward: 'ram' });

  // 건물 불가사의의 유물 (js/data/wonders.js)
  if (G.WONDERS) G.WONDERS.relics.forEach(function (a) { add.apply(null, a); });
  // 동물의 새끼 · 전설 생물의 물건 · 종교 발견물의 성물 (js/data/discrelics.js — 2026-11-07). 유물 id 를 표에 적어 둔다
  if (G.DISC_RELICS) G.DISC_RELICS.forEach(function (a) { var ex = { rid: a[1] }; if (a[6]) for (var k in a[6]) ex[k] = a[6][k]; add(a[0], a[2], a[3], a[4], a[5], ex); });
  // 식물 발견물의 증거 아이템 — 보석·표본·지팡이·선수상·장신구·약재·화관·종자 (js/data/plantrelics.js — 2026-11-19)
  if (G.PLANT_RELICS) G.PLANT_RELICS.forEach(function (a) { var ex = { rid: a[1] }; if (a[6]) for (var k in a[6]) ex[k] = a[6][k]; add(a[0], a[2], a[3], a[4], a[5], ex); });
  // 괴물과 거대한 짐승의 새끼·알·유물 (js/data/creatures.js — 2026-11-17)
  if (G.CREATURE_RELICS) G.CREATURE_RELICS.forEach(function (a) { var ex = { rid: a[1] }; if (a[6]) for (var k in a[6]) ex[k] = a[6][k]; add(a[0], a[2], a[3], a[4], a[5], ex); });

  // ------------------------------------------------------------------ 등록
  G.RELICS = {};      // 발견 id → [유물]
  G.RELIC = {};       // 유물 id → 유물
  var count = {};
  function register(x) {
    var d = G.DISC && G.DISC[x.disc]; if (!d) return;
    if (x.extra.rid && G.RELIC[x.extra.rid]) return G.RELIC[x.extra.rid];
    var r;
    if (x.extra.use) {
      // 이미 있는 물건을 유물로 쓴다 (예: 엑스칼리버)
      var base = G.ITEM && G.ITEM[x.extra.use];
      r = base || { id: x.extra.use, name: x.extra.use, kind: x.kind, desc: '' };
      r.price = x.extra.price || r.price; r.rare = true; r.relic = x.disc; r.reg = r.reg || [];
      if (!base && G.ITEMS) { G.ITEMS.push(r); G.ITEM[r.id] = r; }
    } else {
      if (!x.extra.rid) count[x.disc] = (count[x.disc] || 0) + 1;
      var id = x.extra.rid || ('r_' + x.disc + (count[x.disc] > 1 ? count[x.disc] : ''));   // rid: 표에 적어 둔 유물 id (js/data/discrelics.js)
      r = { id: id, name: x.name, kind: x.kind, desc: x.desc, relic: x.disc, rare: true, reg: [],
        price: Math.max(300, Math.round(d.val * x.v / 50) * 50) };
      for (var k in x.extra) if (k !== 'rid') r[k] = x.extra[k];
      if (r.kind === 'gift' && r.gv == null) r.gv = G.giftValueByPrice(r.price);
      // 실존 소장품·출토품으로 바꾼 이름과 설명 (tools/heritage → js/data/heritage.js)
      var RH = G.HERITAGE && G.HERITAGE.relic[id];
      if (RH) { r.real = RH; if (RH.name) { r.name0 = r.name; r.name = RH.name; } if (RH.desc) { r.desc0 = r.desc; r.desc = RH.desc; } }
      if (x.kind === 'fig' && G.FIGUREHEADS) {
        var f = { id: id, name: r.name, price: r.price, rare: true, relic: x.disc, desc: r.desc };
        ['spd', 'hp', 'luck', 'storm', 'monster', 'morale', 'battle', 'supply'].forEach(function (b) { if (x.extra[b]) f[b] = x.extra[b]; });
        G.FIGUREHEADS.push(f); G.FIGUREHEAD[id] = f;
      }
      if (G.ITEMS) { G.ITEMS.push(r); G.ITEM[id] = r; }
    }
    (G.RELICS[x.disc] = G.RELICS[x.disc] || []).push(r);
    G.RELIC[r.id] = r;
    return r;
  }
  G.registerDiscoveryRelic = function (disc, name, kind, v, desc, extra) {
    return register({ disc: disc, name: name, kind: kind, v: v, desc: desc, extra: extra || {} });
  };
  LIST.forEach(register);
  if (G.ITEM_KIND) { G.ITEM_KIND.book = '서적'; G.ITEM_KIND.fig = '선수상'; G.ITEM_KIND.animal = '동식물'; }

  // ------------------------------------------------------------------ 수호 유물 (ward): 제독이 지닌 물건 가운데 그 공격을 막는 것
  var W = G.Ward = {};
  W.NAME = { gun: '권총·던진 단검', deathblow: '일격필살', roar: '호통', fire: '불길', ram: '바다 괴물의 들이받기' };
  /** 막는 물건 (없으면 null) — kind: gun · deathblow · roar · fire · ram */
  W.item = function (kind) {
    var s = G.Game && G.Game.state; if (!s || !s.player || !s.player.items) return null;
    for (var i = 0; i < s.player.items.length; i++) { var d = G.ITEM[s.player.items[i].id]; if (d && d.ward === kind) return d; }
    return null;
  };
  /** 물건 설명 줄에 덧붙일 말: 「막음: 일격필살」 */
  W.text = function (id) { var d = G.ITEM && G.ITEM[id]; return d && d.ward ? '막음: ' + W.NAME[d.ward] : ''; };
})(window.G = window.G || {});
