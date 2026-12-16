/* People: sponsors (후원자), companions (동료), barmaids (여급), rival timeline, history. Historical names; original text. */
(function (G) {
  'use strict';
  // ------------------------------------------------------------------ sponsors
  // holders: [[fromYear, toYear, name], ...] ; bld: palace | mansion ; pw 1..5 ; taste: discovery categories 또는 관심사 myth·faith·art (js/data/interests.js)
  // 왕(type king)은 모두 보물·지리에 관심이 있다(앞의 둘) — 그 밖의 관심사는 나라마다.
  // 리스본(0)·세비야(7) 후원자는 여러 관심사를 갖되 첫 관심사는 서로 다르게, 두 사람이 둘 이상 겹치지 않게 (두 왕만 보물·지리를 함께)
  //   리스본: 국왕 보물·지리·교역품 · 피렌체 대상인 예술·교역품 · 우주지 학자 자연·지리 · 왕비 민족·종교 · 인도 상관장 생물·교역품
  //   세비야: 국왕 보물·지리·종교 · 인디아스 책임자 유적·민족 · 대주교 종교·예술 · 통상원 교역품·자연 · 메디나셀리 공작 전설·미신·보물
  G.SPONSORS = [
    { id: 'pt_king', title: '포르투갈 국왕', type: 'king', city: 0, bld: 'palace', pw: 5, wealth: 5, lang: 1, rel: 'C', nation: 'PT', taste: ['treasure', 'geo', 'trade'],
      holders: [[1480, 1495, '주앙 2세'], [1495, 1521, '마누엘 1세'], [1521, 1557, '주앙 3세'], [1557, 1578, '세바스티앙 1세'], [1578, 1600, '엔히크 추기경왕']] },
    { id: 'pt_marchionni', title: '피렌체 출신 대상인', type: 'merchant', city: 0, bld: 'mansion', pw: 3, wealth: 4, lang: 2, rel: 'C', nation: 'PT', taste: ['art', 'trade'],
      holders: [[1480, 1530, '바르톨로메우 마르키오니'], [1530, 1600, '마르키오니 가문 당주']] },
    { id: 'pt_behaim', title: '우주지 학자', type: 'scholar', city: 0, bld: 'mansion', pw: 1, wealth: 2, lang: 3, rel: 'C', nation: 'PT', taste: ['nature', 'geo'],
      holders: [[1480, 1507, '마르틴 베하임'], [1507, 1529, '리스본의 해도 제작 장인', 0, 'g'], [1529, 1578, '페드루 누네스', 2], [1578, 1701, '왕실 수학자', 0, 'g']] },
    { id: 'pt_queen', title: '포르투갈 왕비', type: 'noble', city: 0, bld: 'mansion', pw: 3, wealth: 4, lang: 1, rel: 'C', nation: 'PT', taste: ['people', 'faith'],
      holders: [[1480, 1525, '레오노르 왕비'], [1525, 1578, '카타리나 왕비'], [1578, 1600, '카타리나 공작부인']] },
    { id: 'pt_casaindia', title: '인도 상관장', type: 'official', city: 0, bld: 'mansion', pw: 3, wealth: 5, lang: 1, rel: 'C', nation: 'PT', taste: ['creature', 'trade'],
      holders: [[1480, 1503, '기니·미나 상관장'], [1503, 1560, '인도 상관장'], [1560, 1600, '인도 상관 총관']] },
    { id: 'pt_braganza', title: '브라간사 공작', type: 'noble', city: 1, bld: 'mansion', pw: 3, wealth: 3, lang: 1, rel: 'C', nation: 'PT', taste: ['treasure', 'ruin'],
      holders: [[1480, 1483, '페르난두 2세 공작'], [1497, 1532, '자이미 1세 공작'], [1532, 1563, '테오도지우 1세 공작'], [1563, 1600, '주앙 1세 공작']] },
    { id: 'es_crown', title: '카스티야 국왕', type: 'king', city: 7, bld: 'palace', pw: 5, wealth: 5, lang: 0, rel: 'C', nation: 'ES', taste: ['treasure', 'geo', 'faith'],
      holders: [[1480, 1504, '이사벨 1세'], [1504, 1516, '페르난도 섭정왕'], [1516, 1556, '카를로스 1세'], [1556, 1600, '펠리페 2세']] },
    { id: 'es_aragon', title: '아라곤 국왕', type: 'king', city: 5, bld: 'palace', pw: 4, wealth: 4, lang: 0, rel: 'C', nation: 'ES', taste: ['treasure', 'geo'],
      holders: [[1480, 1516, '페르난도 2세']] },
    { id: 'es_fonseca', title: '인디아스 문제 책임자', type: 'official', city: 7, bld: 'mansion', pw: 4, wealth: 3, lang: 0, rel: 'C', nation: 'ES', taste: ['ruin', 'people'],
      holders: [[1480, 1493, '후안 로드리게스 데 폰세카 부주교'], [1493, 1524, '후안 로드리게스 데 폰세카'], [1524, 1600, '인디아스 평의회 의장']] },
    { id: 'es_arch', title: '세비야 대주교', type: 'priest', city: 7, bld: 'mansion', pw: 3, wealth: 4, lang: 0, rel: 'C', nation: 'ES', taste: ['faith', 'art'],
      holders: [[1480, 1485, '페드로 곤살레스 데 멘도사'], [1485, 1502, '디에고 우르타도 데 멘도사'], [1502, 1523, '디에고 데 데사'], [1523, 1538, '알론소 만리케 데 라라'], [1538, 1546, '가르시아 데 로아이사'], [1546, 1571, '페르난도 데 발데스'], [1571, 1581, '크리스토발 데 로하스'], [1581, 1600, '로드리고 데 카스트로']] },
    { id: 'es_casa', title: '통상원 관리관', type: 'official', city: 7, bld: 'mansion', pw: 3, wealth: 4, lang: 0, rel: 'C', nation: 'ES', taste: ['trade', 'nature'],
      holders: [[1480, 1509, '프란시스코 피넬로'], [1509, 1512, '아메리고 베스푸치'], [1512, 1518, '후안 디아스 데 솔리스'], [1518, 1548, '세바스티안 카보토'], [1548, 1586, '알론소 데 차베스'], [1586, 1600, '로드리고 사모라노']] },
    { id: 'es_medinaceli', title: '메디나셀리 공작', type: 'noble', city: 7, bld: 'mansion', pw: 3, wealth: 4, lang: 0, rel: 'C', nation: 'ES', taste: ['myth', 'treasure'],
      holders: [[1480, 1501, '루이스 데 라 세르다'], [1501, 1544, '후안 데 라 세르다'], [1544, 1575, '후안 데 라 세르다 4세'], [1575, 1600, '후안 루이스 데 라 세르다']] },
    { id: 'es_santangel', title: '왕실 재무관', type: 'official', city: 11, bld: 'mansion', pw: 3, wealth: 4, lang: 0, rel: 'C', nation: 'ES', taste: ['treasure', 'trade'],
      holders: [[1480, 1498, '루이스 데 산탄헬']] },
    { id: 'es_nebrija', title: '인문학자', type: 'scholar', city: 4, bld: 'mansion', pw: 2, wealth: 2, lang: 0, rel: 'C', nation: 'ES', taste: ['ruin', 'people'],
      holders: [[1480, 1522, '안토니오 데 네브리하'], [1522, 1600, '톨레도 대학 학장']] },
    { id: 'es_medina', title: '메디나시도니아 공작', type: 'noble', city: 8, bld: 'mansion', pw: 3, wealth: 4, lang: 0, rel: 'C', nation: 'ES', taste: ['treasure', 'creature'],
      holders: [[1480, 1492, '엔리케 데 구스만'], [1492, 1507, '후안 알폰소 데 구스만'], [1507, 1600, '메디나시도니아 공작']] },
    { id: 'es_rabida', title: '라 라비다 수도원장', type: 'priest', city: 8, bld: 'mansion', pw: 1, wealth: 1, lang: 0, rel: 'C', nation: 'ES', taste: ['ruin', 'people'],
      holders: [[1480, 1500, '후안 페레스 수도사'], [1500, 1600, '라 라비다 수도원장']] },
    { id: 'it_pope', title: '로마 교황', type: 'pope', city: 33, bld: 'palace', pw: 5, wealth: 5, lang: 2, rel: 'C', taste: ['ruin', 'people', 'treasure'],
      holders: [[1480, 1484, '식스토 4세'], [1484, 1492, '인노첸시오 8세'], [1492, 1503, '알렉산데르 6세'], [1503, 1513, '율리오 2세'], [1513, 1521, '레오 10세'], [1522, 1534, '클레멘스 7세'], [1534, 1550, '바오로 3세'], [1550, 1600, '로마 교황']] },
    { id: 'it_medici', title: '메디치 가 당주', type: 'noble', city: 30, bld: 'palace', pw: 4, wealth: 5, lang: 2, rel: 'C', taste: ['treasure', 'ruin', 'nature'],
      holders: [[1480, 1492.3, '로렌초 데 메디치'], [1492.3, 1494, '피에로 데 메디치'], [1512, 1519, '로렌초 2세 데 메디치'], [1531, 1537, '알레산드로 데 메디치'], [1537, 1600, '코시모 1세 데 메디치']] },
    { id: 'it_toscanelli', title: '피렌체의 천문학자', type: 'scholar', city: 30, bld: 'mansion', pw: 2, wealth: 2, lang: 2, rel: 'C', taste: ['geo'],
      holders: [[1480, 1482, '파올로 토스카넬리'], [1482, 1600, '피렌체 학당장']] },
    { id: 'it_doge', title: '베네치아 도제', type: 'king', city: 29, bld: 'palace', pw: 4, wealth: 5, lang: 2, rel: 'C', taste: ['treasure', 'geo', 'trade'],
      holders: [[1480, 1485, '조반니 모체니고'], [1486, 1501, '아고스티노 바르바리고'], [1501, 1521, '레오나르도 로레단'], [1523, 1538, '안드레아 그리티'], [1538, 1600, '베네치아 도제']] },
    { id: 'it_spinola', title: '제노바 대상인', type: 'merchant', city: 28, bld: 'mansion', pw: 3, wealth: 4, lang: 2, rel: 'C', taste: ['trade', 'geo'],
      holders: [[1480, 1528, '스피놀라 가문의 상인 대표', 1, 'g'], [1528, 1701, '제노바의 스피놀라 가문 집사', 0, 'g']] },
    { id: 'it_moro', title: '밀라노 공작', type: 'noble', city: 26, bld: 'palace', pw: 4, wealth: 4, lang: 2, rel: 'C', taste: ['creature', 'nature', 'treasure'],
      holders: [[1480, 1499, '루도비코 일 모로'], [1521, 1535, '프란체스코 2세 스포르차']] },
    { id: 'it_leonardo', title: '만능의 천재', type: 'scholar', city: 26, bld: 'mansion', pw: 2, wealth: 2, lang: 2, rel: 'C', taste: ['creature', 'nature'],
      holders: [[1482, 1519, '레오나르도 다 빈치']] },
    { id: 'fr_king', title: '프랑스 국왕', type: 'king', city: 14, bld: 'palace', pw: 5, wealth: 5, lang: 2, rel: 'C', nation: 'FR', taste: ['treasure', 'geo', 'creature'],
      holders: [[1480, 1483, '루이 11세'], [1483, 1498, '샤를 8세'], [1498, 1515, '루이 12세'], [1515, 1547, '프랑수아 1세'], [1547, 1559, '앙리 2세'], [1559, 1600, '프랑스 국왕']] },
    { id: 'fr_ango', title: '디에프의 선주', type: 'merchant', city: 15, bld: 'mansion', pw: 3, wealth: 3, lang: 2, rel: 'C', nation: 'FR', taste: ['geo', 'trade'],
      holders: [[1500, 1551, '장 앙고']] },
    { id: 'en_king', title: '잉글랜드 국왕', type: 'king', city: 38, bld: 'palace', pw: 5, wealth: 4, lang: 3, rel: 'C', nation: 'EN', taste: ['treasure', 'geo', 'creature'],
      holders: [[1480, 1483, '에드워드 4세'], [1483, 1485, '리처드 3세'], [1485, 1509, '헨리 7세'], [1509, 1547, '헨리 8세'], [1547, 1558, '에드워드 6세'], [1558, 1600, '엘리자베스 1세']] },
    { id: 'en_bristol', title: '브리스틀 상인조합장', type: 'merchant', city: 40, bld: 'mansion', pw: 2, wealth: 3, lang: 3, rel: 'C', nation: 'EN', taste: ['geo', 'trade'],
      holders: [[1480, 1600, '브리스틀 상인조합장']] },
    { id: 'de_fugger', title: '푸거 상회 당주', type: 'merchant', city: 52, bld: 'mansion', pw: 4, wealth: 5, lang: 3, rel: 'C', taste: ['trade', 'treasure'],
      holders: [[1480, 1525, '야코프 푸거'], [1525, 1560, '안톤 푸거'], [1560, 1600, '푸거 상회 당주']] },
    { id: 'de_welser', title: '벨저 상회 당주', type: 'merchant', city: 52, bld: 'mansion', pw: 3, wealth: 4, lang: 3, rel: 'C', taste: ['trade', 'geo', 'people'],
      holders: [[1480, 1600, '바르톨로모이스 벨저']] },
    { id: 'de_emperor', title: '신성로마제국 황제', type: 'king', city: 54, bld: 'palace', pw: 5, wealth: 4, lang: 3, rel: 'C', taste: ['treasure', 'geo', 'people', 'ruin'],
      holders: [[1480, 1493, '프리드리히 3세'], [1493, 1519, '막시밀리안 1세'], [1519, 1556, '카를 5세'], [1556, 1600, '페르디난트 1세']] },
    { id: 'de_hansa', title: '한자 동맹 시장', type: 'official', city: 45, bld: 'palace', pw: 3, wealth: 4, lang: 3, rel: 'C', taste: ['trade', 'creature'],
      holders: [[1480, 1600, '뤼베크 시장']] },
    { id: 'de_waldsee', title: '지리학자', type: 'scholar', city: 49, bld: 'mansion', pw: 2, wealth: 1, lang: 3, rel: 'C', taste: ['geo'],
      holders: [[1500, 1520, '마르틴 발트제뮐러'], [1520, 1600, '스트라스부르크의 지리학자']] },
    { id: 'pl_copernicus', title: '천문학자', type: 'scholar', city: 56, bld: 'mansion', pw: 2, wealth: 1, lang: 4, rel: 'C', taste: ['geo', 'nature'],
      holders: [[1510, 1543, '니콜라우스 코페르니쿠스']] },
    { id: 'nl_erasmus', title: '인문학자', type: 'scholar', city: 23, bld: 'mansion', pw: 2, wealth: 2, lang: 3, rel: 'C', taste: ['ruin', 'people'],
      holders: [[1500, 1536, '데시데리우스 에라스뮈스']] },
    { id: 'de_luther', title: '종교 개혁가', type: 'priest', city: 50, bld: 'mansion', pw: 3, wealth: 1, lang: 3, rel: 'C', taste: ['people', 'ruin'],
      holders: [[1517, 1546, '마르틴 루터']] },
    { id: 'de_melanchthon', title: '인문주의 교육자', type: 'scholar', city: 51, bld: 'mansion', pw: 2, wealth: 1, lang: 3, rel: 'C', taste: ['people', 'geo'],
      holders: [[1526, 1560, '필리프 멜란히톤']] },
    { id: 'ch_zwingli', title: '개혁파 설교자', type: 'priest', city: 55, bld: 'mansion', pw: 2, wealth: 1, lang: 3, rel: 'C', taste: ['people', 'nature'],
      holders: [[1519, 1531, '울리히 츠빙글리']] },
    { id: 'fr_calvin', title: '개혁파 신학자', type: 'priest', city: 49, bld: 'mansion', pw: 3, wealth: 1, lang: 2, rel: 'C', taste: ['people', 'ruin'],
      holders: [[1536, 1564, '장 칼뱅']] },
    { id: 'sc_knox', title: '스코틀랜드의 설교자', type: 'priest', city: 42, bld: 'mansion', pw: 2, wealth: 1, lang: 3, rel: 'C', taste: ['people', 'ruin'],
      holders: [[1559, 1572, '존 녹스']] },
    { id: 'dk_king', title: '덴마크 국왕', type: 'king', city: 66, bld: 'palace', pw: 3, wealth: 3, lang: 3, rel: 'C', taste: ['treasure', 'geo', 'creature'],
      holders: [[1480, 1513, '한스 왕'], [1513, 1523, '크리스티안 2세'], [1523, 1533, '프레데리크 1세'], [1534, 1600, '크리스티안 3세']] },
    { id: 'pl_king', title: '폴란드 국왕', type: 'king', city: 62, bld: 'palace', pw: 3, wealth: 3, lang: 4, rel: 'C', taste: ['treasure', 'geo', 'people'],
      holders: [[1480, 1492, '카지미에시 4세'], [1492, 1501, '얀 1세 올브라흐트'], [1501, 1506, '알렉산데르'], [1506, 1548, '지그문트 1세'], [1548, 1600, '지그문트 2세']] },
    { id: 'ru_prince', title: '모스크바 대공', type: 'king', city: 60, bld: 'palace', pw: 4, wealth: 3, lang: 4, rel: 'O', taste: ['treasure', 'geo', 'creature', 'people'],
      holders: [[1480, 1505, '이반 3세'], [1505, 1533, '바실리 3세'], [1533, 1600, '이반 4세']] },
    { id: 'hu_king', title: '헝가리 국왕', type: 'king', city: 63, bld: 'palace', pw: 3, wealth: 3, lang: 3, rel: 'C', taste: ['treasure', 'geo', 'ruin'],
      holders: [[1480, 1490, '마차시 1세'], [1490, 1516, '울라슬로 2세'], [1516, 1526, '러요시 2세']] },
    { id: 'ot_sultan', title: '오스만 술탄', type: 'king', city: 112, bld: 'palace', pw: 5, wealth: 5, lang: 5, rel: 'I', taste: ['treasure', 'geo', 'ruin', 'trade'],
      holders: [[1480, 1481, '메흐메트 2세'], [1481, 1512, '바예지드 2세'], [1512, 1520, '셀림 1세'], [1520, 1566, '쉴레이만 1세'], [1566, 1600, '셀림 2세']] },
    { id: 'eg_sultan', title: '맘루크 술탄', type: 'king', city: 79, bld: 'palace', pw: 4, wealth: 4, lang: 5, rel: 'I', taste: ['treasure', 'geo', 'trade', 'ruin'],
      holders: [[1480, 1496, '카이트베이'], [1501, 1516, '알 가우리'], [1517, 1600, '이집트 총독', 0, 'g']] },
    { id: 'pe_shah', title: '페르시아의 샤', type: 'king', city: 131, bld: 'palace', pw: 4, wealth: 4, lang: 6, rel: 'I', taste: ['treasure', 'geo', 'ruin'],
      holders: [[1480, 1490, '야쿠브 베그'], [1501, 1524, '이스마일 1세'], [1524, 1576, '타흐마스프 1세'], [1576, 1600, '페르시아의 샤']] },
    { id: 'hr_baykara', title: '헤라트의 술탄', type: 'king', city: 135, bld: 'mansion', pw: 3, wealth: 3, lang: 6, rel: 'I', taste: ['treasure', 'geo', 'ruin', 'nature'],
      holders: [[1480, 1506, '후사인 바이카라']] },
    { id: 'in_delhi', title: '델리의 군주', type: 'king', city: 145, bld: 'palace', pw: 4, wealth: 5, lang: 8, rel: 'I', taste: ['treasure', 'geo', 'creature'],
      holders: [[1480, 1489, '바흘룰 로디'], [1489, 1517, '시칸다르 로디'], [1517, 1526, '이브라힘 로디'], [1526, 1530, '무굴 황제 바부르'], [1530, 1556, '후마윤'], [1556, 1600, '아크바르']] },
    { id: 'in_gujarat', title: '구자라트 술탄', type: 'king', city: 147, bld: 'palace', pw: 3, wealth: 4, lang: 8, rel: 'I', taste: ['treasure', 'geo', 'trade'],
      holders: [[1480, 1511, '마흐무드 베가다'], [1511, 1600, '구자라트 술탄']] },
    { id: 'in_vijaya', title: '비자야나가르 국왕', type: 'king', city: 153, bld: 'palace', pw: 4, wealth: 5, lang: 8, rel: 'H', taste: ['treasure', 'geo', 'creature'],
      holders: [[1480, 1509, '비자야나가르 국왕'], [1509, 1529, '크리슈나데바라야'], [1529, 1565, '아추타 데바라야']] },
    { id: 'in_zamorin', title: '캘리컷의 자모린', type: 'king', city: 152, bld: 'palace', pw: 3, wealth: 4, lang: 8, rel: 'H', taste: ['treasure', 'geo', 'trade'],
      holders: [[1480, 1600, '자모린']] },
    { id: 'pt_india', title: '포르투갈령 인도 총독', type: 'gov', city: 150, bld: 'palace', pw: 4, wealth: 4, lang: 1, rel: 'C', nation: 'PT', taste: ['geo', 'trade', 'treasure'],
      holders: [[1510, 1515, '아폰수 드 알부케르크'], [1515, 1600, '인도 총독']] },
    { id: 'my_malacca', title: '말라카 술탄', type: 'king', city: 160, bld: 'palace', pw: 3, wealth: 4, lang: 12, rel: 'I', taste: ['treasure', 'geo', 'trade'],
      holders: [[1480, 1488, '알라우딘 리아얏 샤'], [1488, 1511, '마흐무드 샤'], [1511, 1600, '말라카 사령관']] },
    { id: 'th_king', title: '아유타야 국왕', type: 'king', city: 162, bld: 'palace', pw: 3, wealth: 4, lang: 12, rel: 'B', taste: ['treasure', 'geo', 'creature'],
      holders: [[1480, 1488, '보롬마뜨라이록까낫'], [1491, 1529, '라마티보디 2세'], [1529, 1600, '아유타야 국왕']] },
    // place: 건물에 붙는 이름 (없으면 「왕궁」「○○ 저택」). 한양은 국왕의 경복궁과 세자의 창덕궁이 따로 선다.
    { id: 'kr_king', title: '조선 국왕', type: 'king', city: 190, bld: 'palace', place: '경복궁', honor: '전하', pw: 5, wealth: 3, lang: 14, rel: 'K', taste: ['treasure', 'geo', 'ruin', 'people'],
      holders: [[1480, 1494, '성종'], [1494, 1506, '연산군'], [1506, 1544, '중종'], [1545, 1567, '명종'], [1567, 1600, '선조']] },
    { id: 'kr_seja', title: '조선 세자', type: 'noble', city: 190, bld: 'palace', place: '창덕궁', honor: '저하', pw: 4, wealth: 2, lang: 14, rel: 'K', taste: ['people', 'nature'],
      holders: [[1483, 1494, '세자 이융'], [1502, 1506, '세자 이황'], [1520, 1544, '세자 이호'], [1557, 1563, '순회세자'], [1592, 1600, '세자 광해군']] },
    { id: 'kr_apgujeong', title: '훈구 대신', type: 'noble', city: 190, bld: 'mansion', place: '압구정', honor: '대감', pw: 3, wealth: 4, lang: 14, rel: 'K', taste: ['trade', 'people'],
      holders: [[1480, 1487, '상당부원군 한명회'], [1487, 1600, '청주 한씨 가문 당주']] },
    { id: 'kr_gyeongju', title: '경주 출신 대신', type: 'official', city: 227, bld: 'palace', place: '반월성', honor: '대감', pw: 2, wealth: 2, lang: 14, rel: 'K', taste: ['ruin', 'treasure'],
      holders: [[1480, 1489, '경주 부윤'], [1489, 1529, '우재 손중돈'], [1529, 1547, '회재 이언적'], [1547, 1600, '경주 부윤']] },
    { id: 'kr_hansan', title: '삼도수군통제사', type: 'official', city: 229, bld: 'mansion', place: '제승당', honor: '영감', pw: 3, wealth: 2, lang: 14, rel: 'K', taste: ['geo', 'creature'],
      holders: [[1593, 1599, '통제사 이순신']] },
    { id: 'jp_shogun', title: '무로마치 쇼군', eraTitles: [[1573, '천하의 실권자'], [1603, '도쿠가와 쇼군']], type: 'king', city: 193, bld: 'palace', pw: 5, wealth: 3, lang: 13, rel: 'J', taste: ['treasure', 'geo', 'trade'],
      holders: [[1480, 1600, '쇼군']] },
    { id: 'jp_sakai', title: '사카이 회합중', type: 'merchant', city: 192, bld: 'mansion', pw: 3, wealth: 4, lang: 13, rel: 'J', taste: ['trade'],
      holders: [[1480, 1600, '사카이 회합중 대표']] },
    { id: 'az_king', title: '아즈텍 황제', type: 'king', city: 200, bld: 'palace', pw: 4, wealth: 5, lang: 11, rel: 'N', taste: ['treasure', 'geo', 'nature', 'people'],
      holders: [[1480, 1486, '티소크'], [1486, 1502, '아우이소틀'], [1502, 1520.5, '목테수마 2세'], [1520.5, 1520.9, '쿠이틀라우아크'], [1520.9, 1521.62, '쿠아우테목']] },   // 해의 소수 = 달 (1520.5 = 1520년 7월, js/systems/sponsor.js SP.holder) — js/systems/aztec.js
    { id: 'in_inca', title: '잉카 황제', type: 'king', city: 223, bld: 'palace', pw: 4, wealth: 5, lang: 11, rel: 'N', taste: ['treasure', 'geo', 'nature'],
      holders: [[1480, 1493, '투팍 잉카 유팡키'], [1493, 1527, '와이나 카팍'], [1527, 1533, '아타우알파']] },
    { id: 'es_hispaniola', title: '에스파뇰라 총독', type: 'gov', city: 194, bld: 'palace', pw: 3, wealth: 3, lang: 0, rel: 'C', nation: 'ES', taste: ['geo', 'treasure'],
      holders: [[1502, 1509, '니콜라스 데 오반도'], [1509, 1526, '디에고 콜론'], [1526, 1600, '에스파뇰라 총독']] },
    { id: 'es_cuba', title: '쿠바 총독', type: 'gov', city: 195, bld: 'palace', pw: 3, wealth: 3, lang: 0, rel: 'C', nation: 'ES', taste: ['geo', 'people'],
      holders: [[1515, 1524, '디에고 벨라스케스'], [1524, 1600, '쿠바 총독']] },
    { id: 'es_newspain', title: '누에바 에스파냐 부왕', type: 'gov', city: 201, bld: 'palace', pw: 4, wealth: 4, lang: 0, rel: 'C', nation: 'ES', taste: ['geo', 'nature', 'people'],
      holders: [[1535, 1550, '안토니오 데 멘도사'], [1550, 1600, '누에바 에스파냐 부왕']] },
    { id: 'es_panama', title: '파나마 총독', type: 'gov', city: 210, bld: 'palace', pw: 3, wealth: 3, lang: 0, rel: 'C', nation: 'ES', taste: ['geo', 'treasure'],
      holders: [[1519, 1526, '페드라리아스 다빌라'], [1526, 1600, '파나마 총독']] },
    { id: 'es_peru', title: '페루 총독', type: 'gov', city: 222, bld: 'palace', pw: 4, wealth: 5, lang: 0, rel: 'C', nation: 'ES', taste: ['treasure', 'nature'],
      holders: [[1535, 1541, '프란시스코 피사로'], [1541, 1600, '페루 부왕']] }
  ];
  G.SPONSOR = {}; G.SPONSORS.forEach(function (s) { G.SPONSOR[s.id] = s; });
  G.SPONSOR_TYPE = { king: '국왕', pope: '교황', gov: '총독', noble: '귀족', priest: '성직자', official: '관리', scholar: '학자', merchant: '상인' };
  G.POWER_NAME = ['', 'E', 'D', 'C', 'B', 'A'];
  G.POWER_FAME = [0, 0, 500, 1800, 4400, 8600];   // 아직 찾지 못한 발견을 제안할 때 쓰는 난이도별 기준

  // ------------------------------------------------------------------ companions
  // sk: skills ; lg: languages ; fame: required fame ; wage: monthly ; y: [from,to] ; reg: regions where found ; g: gender
  // after: 이 발견물이 알려진 뒤에야 술집에 나타난다 (개척 단계에 맞춘 등장)
  G.MATES = [
    { id: 'rocco', name: '루카 카타네오', g: 'm', st: [62, 45, 60, 48], sk: { sword: 2, ops: 1 }, lg: { 2: 3, 1: 2, 0: 2 }, fame: 0, wage: 40, y: [1480, 1540], reg: [0], desc: '제노바 항구에서 잔뼈가 굵은 거친 뱃사람. 의리는 누구보다 두텁다.' },
    { id: 'duarte', name: '두아르테 파셰쿠 페레이라', g: 'm', st: [58, 72, 64, 50], sk: { survey: 3, nav: 2, sword: 1 }, lg: { 1: 3, 0: 2, 5: 1 }, fame: 600, wage: 120, y: [1480, 1530], reg: [0, 5], desc: '포르투갈의 뛰어난 항해가이자 지리학자.' },
    { id: 'lacosa', name: '후안 데 라 코사', g: 'm', st: [55, 70, 50, 52], sk: { survey: 3, nav: 2 }, lg: { 0: 3, 1: 1 }, fame: 300, wage: 100, y: [1480, 1510], reg: [0, 10], desc: '바스크 출신의 지도 제작자. 누구보다 정확한 해도를 그린다.' },
    { id: 'pinzon_m', name: '마르틴 알론소 핀손', g: 'm', st: [60, 60, 58, 62], sk: { nav: 3, ops: 2 }, lg: { 0: 3 }, fame: 400, wage: 110, y: [1480, 1493], reg: [0], desc: '팔로스의 노련한 선장. 선원들의 신망이 두텁다.' },
    { id: 'pinzon_v', name: '비센테 야녜스 핀손', g: 'm', st: [58, 58, 56, 55], sk: { nav: 2, ops: 2 }, lg: { 0: 3, 1: 1 }, fame: 250, wage: 80, y: [1480, 1514], reg: [0, 10], desc: '핀손 형제의 막내. 대담하고 끈기가 있다.' },
    { id: 'triana', name: '로드리고 데 트리아나', g: 'm', st: [56, 48, 54, 44], sk: { nav: 1, ops: 1 }, lg: { 0: 3 }, fame: 120, wage: 45, y: [1480, 1500], reg: [0, 10], desc: '핀타호의 망꾼. 1492년 10월 12일 새벽, 가장 먼저 육지를 외친 사내.' },
    { id: 'torres', name: '루이스 데 토레스', g: 'm', st: [42, 74, 32, 62], sk: { speech: 3, hist: 1 }, lg: { 0: 3, 5: 2, 3: 1 }, fame: 180, wage: 70, y: [1480, 1494], reg: [0, 10], desc: '히브리어와 아랍어를 아는 통역. 대칸에게 보낼 말을 준비해 두었다.' },
    { id: 'arana', name: '디에고 데 아라나', g: 'm', st: [66, 50, 68, 52], sk: { sword: 2, ops: 1 }, lg: { 0: 3 }, fame: 200, wage: 75, y: [1480, 1494], reg: [0, 10], desc: '선단의 치안을 맡은 집행관. 라 나비다드 요새에 남았다.' },
    { id: 'vespucci', name: '아메리고 베스푸치', g: 'm', st: [48, 78, 40, 66], sk: { survey: 3, acct: 2, hist: 1 }, lg: { 2: 3, 0: 3, 1: 2 }, fame: 800, wage: 140, y: [1490, 1512], after: ['westroute'], reg: [2, 0], desc: '피렌체의 상인이자 항해가. 신대륙이 새로운 대륙임을 간파했다.' },
    { id: 'dias', name: '바르톨로메우 디아스', g: 'm', st: [60, 62, 55, 50], sk: { nav: 3, ops: 2 }, lg: { 1: 3, 10: 1 }, fame: 1200, wage: 150, y: [1489, 1500], after: ['capegood'], reg: [0], desc: '아프리카 남단을 처음 돌아 나온 포르투갈의 항해가.' },
    { id: 'zacuto', name: '라비 아브라함 자쿠토', g: 'm', st: [40, 88, 25, 52], sk: { sci: 3, survey: 3, med: 2 }, lg: { 0: 3, 1: 3, 5: 2 }, fame: 500, wage: 130, y: [1480, 1510], reg: [0, 3], desc: '천문표를 만든 유대인 천문학자. 별로 바다 위의 위치를 잰다.' },
    { id: 'ibnmajid', name: '이븐 마지드', g: 'm', st: [50, 80, 42, 58], sk: { nav: 3, survey: 2 }, lg: { 5: 3, 6: 2, 8: 2, 10: 1 }, fame: 700, wage: 130, y: [1480, 1500], after: ['capegood'], reg: [3, 4], desc: '인도양 바닷길을 손바닥처럼 아는 아랍의 항해 명인.' },
    { id: 'hasan', name: '하산 분 무함마드', g: 'm', st: [55, 70, 48, 60], sk: { hist: 2, speech: 1 }, lg: { 5: 3, 6: 2, 2: 1, 10: 1 }, fame: 200, wage: 70, y: [1480, 1560], reg: [4, 2, 3], desc: '여러 나라를 떠돈 무어인 학자. 아랍어와 페르시아어에 능하다.' },
    { id: 'pigafetta', name: '안토니오 피가페타', g: 'm', st: [48, 74, 42, 60], sk: { hist: 3, speech: 1 }, lg: { 2: 3, 0: 2, 12: 1 }, fame: 900, wage: 110, y: [1510, 1535], reg: [2, 0], desc: '베네치아 출신의 기록가. 보고 들은 모든 것을 적는다.' },
    { id: 'elcano', name: '후안 세바스티안 엘카노', g: 'm', st: [64, 64, 58, 52], sk: { nav: 3, ops: 3 }, lg: { 0: 3, 1: 1 }, fame: 2500, wage: 200, y: [1510, 1526], after: ['newstrait'], reg: [0], desc: '바스크의 선장. 어떤 폭풍 속에서도 배를 지켜 낸다.' },
    { id: 'serrao', name: '프란시스코 세랑', g: 'm', st: [60, 58, 62, 55], sk: { sword: 2, nav: 2 }, lg: { 1: 3, 12: 2, 5: 1 }, fame: 1000, wage: 120, y: [1505, 1521], after: ['indiaroute'], reg: [5, 8], desc: '향료제도에 처음 닿은 포르투갈인. 동방의 섬 말을 한다.' },
    { id: 'correia', name: '가스파르 코헤아', g: 'm', st: [50, 68, 45, 55], sk: { hist: 2, survey: 1 }, lg: { 1: 3, 8: 2 }, fame: 400, wage: 80, y: [1510, 1560], after: ['indiaroute'], reg: [5], desc: '인도의 역사를 기록한 포르투갈 서기관.' },
    { id: 'aguilar', name: '헤로니모 데 아길라르', g: 'm', st: [50, 60, 40, 55], sk: { theo: 2 }, lg: { 0: 3, 11: 3 }, fame: 300, wage: 70, y: [1519, 1531], after: ['westroute'], reg: [10], desc: '유카탄에서 조난당해 마야어를 익힌 수도사.' },
    { id: 'marina', name: '말린체', g: 'f', st: [45, 76, 30, 82], sk: { speech: 3 }, lg: { 11: 3, 0: 3 }, fame: 800, wage: 90, y: [1519, 1529], after: ['aztec'], reg: [10], desc: '아즈텍과 마야의 말을 모두 아는 총명한 통역.' },
    { id: 'xavier', name: '프란시스코 사비에르', g: 'm', st: [52, 80, 30, 78], sk: { theo: 3, speech: 2, med: 1 }, lg: { 0: 3, 1: 3, 13: 2, 12: 1 }, fame: 2000, wage: 60, y: [1541, 1552], after: ['indiaroute'], reg: [5, 8, 9], desc: '동방에 복음을 전하러 온 예수회 신부. 동아시아의 말을 익혔다.' },
    { id: 'bokuden', name: '츠카하라 보쿠덴', g: 'm', st: [72, 60, 95, 55], sk: { sword: 3 }, lg: { 13: 3 }, fame: 1500, wage: 160, y: [1510, 1570], after: ['zipang'], reg: [9], desc: '동방 최고의 검객. 백 번 싸워 한 번도 지지 않았다.' },
    { id: 'nakoda', name: '나코다 이스마일', g: 'm', st: [58, 60, 52, 50], sk: { nav: 2, acct: 1 }, lg: { 12: 3, 5: 2, 7: 1 }, fame: 150, wage: 60, y: [1480, 1580], after: ['malacca'], reg: [8], desc: '말라카의 선주. 동남아 바다의 뱃길에 밝다.' },
    { id: 'leonardo', name: '레오나르도 다 빈치', g: 'm', st: [46, 95, 42, 74], sk: { sci: 3, survey: 2, ship: 2, med: 1, art: 3 }, lg: { 2: 3, 3: 1 }, fame: 2200, wage: 220, y: [1482, 1519], reg: [2, 1], desc: '만능의 천재. 물과 바람과 사람의 몸까지, 보이는 모든 것을 그려 두었다.' },
    { id: 'michelangelo', name: '미켈란젤로 부오나로티', g: 'm', st: [72, 84, 55, 48], sk: { ship: 2, hist: 2, ops: 1, art: 3, craft: 1 }, lg: { 2: 3 }, fame: 1800, wage: 190, y: [1500, 1564], reg: [2], desc: '돌에서 사람을 꺼내는 조각가. 피렌체의 성벽을 쌓아 올린 축성 감독이기도 하다.' },
    { id: 'raffaello', name: '라파엘로 산치오', g: 'm', st: [44, 82, 30, 86], sk: { hist: 3, speech: 2, art: 3 }, lg: { 2: 3 }, fame: 1600, wage: 170, y: [1508, 1520], reg: [2], desc: '로마의 옛 유적을 관리한 화가. 부서진 돌만 보고도 그 시절을 그려 낸다.' },
    { id: 'donatello', name: '도나텔로', g: 'm', st: [68, 78, 50, 52], sk: { hist: 2, ship: 2, craft: 3, art: 1 }, lg: { 2: 3 }, fame: 1400, wage: 150, y: [1480, 1500], reg: [2], desc: '청동을 다루는 노대가. 고대의 솜씨를 되살렸다는 말을 듣는다. 나이를 가늠할 수 없이 정정하다.' },
    { id: 'botticelli', name: '산드로 보티첼리', g: 'm', st: [42, 78, 28, 82], sk: { hist: 2, speech: 1, art: 3, craft: 1 }, lg: { 2: 3 }, fame: 1200, wage: 140, y: [1480, 1510], reg: [2], desc: '봄과 바다의 여신을 그린 피렌체의 화가. 아름다운 것을 알아보는 눈이 있다.' },
    { id: 'gutenberg', name: '요하네스 구텐베르크', g: 'm', st: [56, 84, 35, 50], sk: { ship: 3, acct: 1, sci: 1, craft: 2 }, lg: { 3: 3, 2: 1 }, fame: 1500, wage: 160, y: [1480, 1505], reg: [1], desc: '납활자로 글을 찍어 내는 장인. 손재주 하나로 세상을 바꾸었다. 백발이 성성한데도 손끝이 흔들리지 않는다.' },
    { id: 'verrocchio', name: '안드레아 델 베로키오', g: 'm', st: [62, 80, 45, 58], sk: { ship: 2, hist: 2, acct: 1, craft: 3, art: 2 }, lg: { 2: 3 }, fame: 1300, wage: 150, y: [1480, 1492], reg: [2], desc: '금세공에서 시작해 청동상까지 다루는 피렌체의 공방장. 레오나르도를 가르친 스승이다.' },
    { id: 'manutius', name: '알두스 마누티우스', g: 'm', st: [44, 86, 25, 62], sk: { hist: 3, acct: 1, ship: 1 }, lg: { 2: 3, 4: 2 }, fame: 1200, wage: 140, y: [1494, 1515], reg: [2], desc: '베네치아의 인쇄업자. 그리스 고전을 손바닥만 한 책으로 찍어 내 세상에 퍼뜨렸다.' },
    { id: 'regiomontanus', name: '레기오몬타누스', g: 'm', st: [44, 90, 28, 52], sk: { sci: 3, survey: 3 }, lg: { 3: 3, 2: 2 }, fame: 1400, wage: 160, y: [1480, 1492], reg: [1, 2], desc: '천문표를 다시 쓴 독일의 수학자. 별의 자리를 미리 적어 두면 바다에서 길을 잃지 않는다고 말한다.' },
    { id: 'tycho', name: '튀코 브라헤', g: 'm', st: [58, 92, 40, 58], sk: { sci: 3, survey: 3, acct: 1 }, lg: { 3: 3, 2: 2 }, fame: 2000, wage: 200, y: [1576, 1600], reg: [1], desc: '섬 하나를 통째로 천문대로 만든 덴마크 귀족. 코가 금속이라는 소문이 따라다닌다.' },
    { id: 'kepler', name: '요하네스 케플러', g: 'm', st: [40, 94, 25, 50], sk: { sci: 3, survey: 2 }, lg: { 3: 3, 2: 2 }, fame: 1900, wage: 190, y: [1594, 1600], reg: [1], desc: '행성이 그리는 길이 원이 아니라고 말하는 수학자. 계산으로 하늘을 따라잡는다.' },
    { id: 'galileo', name: '갈릴레오 갈릴레이', g: 'm', st: [50, 93, 35, 62], sk: { sci: 3, survey: 2, ship: 1 }, lg: { 2: 3, 3: 1 }, fame: 2300, wage: 210, y: [1589, 1600], reg: [2], desc: '통을 이어 붙여 먼 곳을 끌어당기는 기구를 만든 파도바의 학자. 목성에도 달이 있다고 한다.' },
    { id: 'ariosto', name: '루도비코 아리오스토', g: 'm', st: [44, 76, 32, 74], sk: { hist: 2, speech: 2 }, lg: { 2: 3 }, fame: 900, wage: 110, y: [1516, 1533], reg: [2], desc: '기사와 마법의 서사시를 쓴 페라라의 시인. 뱃사람의 무용담을 노래로 만들어 준다.' },
    { id: 'camoes', name: '루이스 드 카몽이스', g: 'm', st: [58, 78, 52, 70], sk: { hist: 3, speech: 2, sword: 1 }, lg: { 1: 3, 0: 2, 5: 1 }, fame: 1100, wage: 120, y: [1553, 1580], after: ['indiaroute'], reg: [0, 5], desc: '한쪽 눈을 잃고도 인도까지 다녀온 시인. 포르투갈의 항해를 서사시로 남겼다.' },
    { id: 'cervantes', name: '미겔 데 세르반테스', g: 'm', st: [56, 80, 54, 72], sk: { hist: 2, speech: 2, sword: 1 }, lg: { 0: 3, 2: 2, 5: 1 }, fame: 1000, wage: 115, y: [1571, 1600], reg: [0, 2], desc: '레판토에서 왼손을 잃고 알제에서 다섯 해를 갇혔던 사내. 그 이야기를 글로 되갚는다.' },
    { id: 'shakespeare', name: '윌리엄 셰익스피어', g: 'm', st: [46, 82, 30, 88], sk: { speech: 3, hist: 1 }, lg: { 3: 3, 2: 1 }, fame: 1300, wage: 130, y: [1590, 1600], reg: [1], desc: '런던 강변 극장의 극작가. 사람의 속을 꿰뚫어 보고 말로 흔든다.' },
    { id: 'drake', name: '프랜시스 드레이크', g: 'm', st: [72, 68, 78, 70], sk: { nav: 3, gun: 2, ops: 2 }, lg: { 3: 3, 0: 1 }, fame: 2600, wage: 240, y: [1572, 1596], reg: [1, 10], desc: '지구를 한 바퀴 돌고 온 잉글랜드의 사략선장. 에스파냐에서는 용이라 부른다.' },
    { id: 'shylock', name: '샤일록', g: 'm', st: [45, 72, 30, 40], sk: { acct: 3 }, lg: { 2: 3, 5: 1, 3: 1 }, fame: 100, wage: 90, y: [1480, 1600], reg: [2], desc: '베네치아의 금융업자. 돈 계산만큼은 누구에게도 지지 않는다.' },
    { id: 'piri', name: '피리 레이스', g: 'm', st: [60, 78, 66, 50], sk: { survey: 3, gun: 2, nav: 2, art: 1 }, lg: { 5: 3, 2: 1, 4: 1 }, fame: 2400, wage: 180, y: [1500, 1554], reg: [2, 4], desc: '오스만의 제독이자 지도 제작자. 수많은 옛 지도를 모았다.' },
    { id: 'barbarossa', name: '하이레딘 바르바로사', g: 'm', st: [78, 60, 90, 62], sk: { gun: 3, sword: 3, ops: 2 }, lg: { 5: 3, 4: 1, 2: 1 }, fame: 4000, wage: 300, y: [1510, 1546], reg: [2], desc: '지중해를 떨게 한 붉은 수염의 해적 제독.' },
    { id: 'cabot', name: '세바스티안 캐벗', g: 'm', st: [55, 70, 45, 55], sk: { survey: 2, nav: 2 }, lg: { 3: 3, 2: 2, 0: 1 }, fame: 900, wage: 120, y: [1500, 1557], reg: [1, 0], desc: '베네치아 태생의 잉글랜드 항해가. 북쪽 항로를 꿈꾼다.' },
    { id: 'verrazzano', name: '조반니 다 베라차노', g: 'm', st: [58, 66, 52, 60], sk: { nav: 3, survey: 1 }, lg: { 2: 3, 0: 1 }, fame: 1200, wage: 140, y: [1510, 1528], after: ['westroute'], reg: [1, 2], desc: '프랑스 왕을 위해 신대륙 북쪽 해안을 탐사한 피렌체인.' },
    { id: 'urdaneta', name: '안드레스 데 우르다네타', g: 'm', st: [54, 76, 45, 56], sk: { nav: 3, survey: 2, theo: 1 }, lg: { 0: 3, 12: 2 }, fame: 1800, wage: 150, y: [1525, 1568], after: ['newstrait'], reg: [0, 10, 8], desc: '태평양을 되돌아오는 바닷길을 찾아낸 수도사 항해가.' },
    { id: 'orellana', name: '프란시스코 데 오레야나', g: 'm', st: [70, 55, 72, 50], sk: { ops: 2, sword: 2 }, lg: { 0: 3, 11: 2 }, fame: 1400, wage: 130, y: [1530, 1546], after: ['inca'], reg: [10], desc: '아마존 강을 처음 내려간 탐험가.' },
    { id: 'coronado', name: '프란시스코 바스케스 데 코로나도', g: 'm', st: [66, 58, 70, 60], sk: { ops: 2, sword: 2 }, lg: { 0: 3, 11: 1 }, fame: 1300, wage: 130, y: [1535, 1554], after: ['aztec'], reg: [10], desc: '황금 도시를 찾아 북쪽 황야를 누빈 정복자.' },
    { id: 'cadamosto', name: '알비세 카다모스토', g: 'm', st: [52, 66, 45, 60], sk: { nav: 2, acct: 2 }, lg: { 2: 3, 1: 2, 10: 1 }, fame: 300, wage: 90, y: [1480, 1483], reg: [2, 0], desc: '아프리카 서해안을 누빈 베네치아 상인 항해가.' },
    { id: 'covilha', name: '페루 드 코빌랴', g: 'm', st: [60, 70, 58, 62], sk: { speech: 2, hist: 1 }, lg: { 1: 3, 5: 3, 10: 1 }, fame: 500, wage: 100, y: [1480, 1526], reg: [0, 4, 3], desc: '아랍 상인으로 변장해 인도와 에티오피아까지 다녀온 밀사.' },
    { id: 'leoafricanus', name: '레오 아프리카누스', g: 'm', st: [48, 82, 40, 64], sk: { hist: 3, survey: 1 }, lg: { 5: 3, 2: 2, 10: 2 }, fame: 700, wage: 110, y: [1510, 1554], reg: [2, 3], desc: '아프리카 곳곳을 여행한 그라나다 출신의 학자.' },
    { id: 'garcia', name: '가르시아 드 오르타', g: 'm', st: [45, 82, 25, 58], sk: { med: 3, sci: 2 }, lg: { 1: 3, 8: 2 }, fame: 600, wage: 120, y: [1534, 1568], after: ['indiaroute'], reg: [5], desc: '인도의 약초를 연구하는 포르투갈의 의사.' },
    { id: 'paracelsus', name: '파라켈수스', g: 'm', st: [50, 84, 30, 40], sk: { med: 3, sci: 3 }, lg: { 3: 3, 2: 1 }, fame: 1000, wage: 140, y: [1515, 1541], reg: [1], desc: '괴팍하지만 천재적인 스위스의 의사이자 연금술사.' },
    { id: 'mercator', name: '헤라르뒤스 메르카토르', g: 'm', st: [46, 86, 25, 52], sk: { survey: 3, sci: 2, art: 2, craft: 1 }, lg: { 3: 3, 2: 2 }, fame: 1400, wage: 150, y: [1535, 1594], reg: [1], desc: '둥근 지구를 평면에 옮기는 새로운 도법을 고안한 지리학자.' },
    { id: 'amina', name: '아미나', g: 'f', st: [45, 70, 35, 78], sk: { speech: 2, med: 1 }, lg: { 5: 3, 0: 2, 2: 1 }, fame: 100, wage: 60, y: [1480, 1600], reg: [0, 2], desc: '그라나다에서 온 총명한 여인. 여러 나라 말에 능하다.' },
    { id: 'isaac', name: '이사크 아브라바넬', g: 'm', st: [50, 78, 30, 62], sk: { acct: 2, hist: 2 }, lg: { 0: 3, 1: 2, 5: 2, 2: 1 }, fame: 350, wage: 90, y: [1480, 1520], reg: [0, 2], desc: '박식한 유대인 학자이자 재정가.' },
    { id: 'manuel', name: '마누엘 코스타', g: 'm', st: [70, 45, 70, 45], sk: { gun: 2, shoot: 2 }, lg: { 1: 3, 0: 1 }, fame: 150, wage: 70, y: [1480, 1560], reg: [0], desc: '포르투갈 해군 출신의 포수. 포연 속에서도 침착하다.' },
    { id: 'zara', name: '자라', g: 'f', st: [42, 74, 30, 70], sk: { survey: 2, sci: 1 }, lg: { 5: 3, 1: 2, 6: 1 }, fame: 250, wage: 80, y: [1480, 1600], reg: [4, 0], desc: '지도를 그리는 솜씨가 뛰어난 모로코 출신의 여인.' },
    { id: 'giorgio', name: '조르조 칸티노', g: 'm', st: [52, 64, 48, 58], sk: { acct: 2, survey: 1 }, lg: { 2: 3, 1: 2 }, fame: 200, wage: 80, y: [1490, 1530], reg: [2, 0], desc: '포르투갈의 비밀 해도를 빼돌렸다는 이탈리아 첩자.' },
    { id: 'ahmad', name: '아흐마드 이븐 샤밥', g: 'm', st: [60, 68, 60, 55], sk: { nav: 2, gun: 1 }, lg: { 5: 3, 6: 2, 8: 1 }, fame: 500, wage: 100, y: [1480, 1560], reg: [4, 5], desc: '호르무즈의 선장. 페르시아만 바닷길을 꿰뚫고 있다.' },
    { id: 'chen', name: '진조의', g: 'm', st: [55, 70, 52, 56], sk: { nav: 2, acct: 2 }, lg: { 7: 3, 12: 2, 13: 1, 14: 1 }, fame: 800, wage: 110, y: [1480, 1600], after: ['malacca'], reg: [6, 8], desc: '명의 해금을 피해 바다를 누비는 복건 출신의 상인.' },
    { id: 'kim', name: '김서진', g: 'm', style: 'kr', st: [58, 72, 55, 60], sk: { survey: 2, hist: 1 }, lg: { 14: 3, 7: 2, 13: 2 }, fame: 600, wage: 100, y: [1480, 1600], after: ['china'], reg: [6, 9], desc: '조선의 역관. 한문과 동방의 여러 말에 밝다.' },
    { id: 'tupac', name: '투팍', g: 'm', style: 'an', st: [65, 60, 66, 55], sk: { ops: 2, survey: 1 }, lg: { 11: 3 }, fame: 500, wage: 70, y: [1480, 1580], after: ['inca'], reg: [10], desc: '안데스의 길잡이. 험한 산길을 두려워하지 않는다.' },
    { id: 'kisk', name: '누징가 은쿠우', g: 'm', st: [66, 55, 64, 58], sk: { ops: 2, sword: 1 }, lg: { 10: 3, 1: 1 }, fame: 300, wage: 60, y: [1480, 1580], reg: [3], desc: '콩고 왕국의 귀족. 아프리카 오지의 길을 잘 안다.' }
  ];
  G.MATE = {}; G.MATES.forEach(function (m) { G.MATE[m.id] = m; });
  // 인물 설정에서 성직·수행을 맡은 항해사. 신학 능력이나 초상 복식은 성직을 뜻하지 않는다.
  G.CLERGY_IDS = new Set([
    'aguilar', 'xavier', 'urdaneta', 'anselmo', 'ds_tekle', 'elf_unna', 'xy_misu',
    'h_kimsiseup', 'h_hyujeong', 'h_samyeong', 'h_ikkyu', 'h_sesshu', 'h_juanaines',
    'h_kabir', 'h_nanak', 'h_chaitanya', 'h_kalijaga', 'h_gunungjati', 'h_hamzahfansuri', 'h_jami', 'h_shaarani'
  ]);
  // 요리·음악 (부가 기술) — 이야기에 맞는 동료에게: 시인·극작가는 노래를, 상인·약초 의사는 향신료와 끼니를 안다
  var CARE_SK = {
    ariosto: { music: 3 }, camoes: { music: 2 }, shakespeare: { music: 2 }, leonardo: { music: 1 }, galileo: { music: 1 }, kepler: { music: 1 },
    pigafetta: { music: 1 }, marina: { music: 1 }, tupac: { music: 1 }, kisk: { music: 2 },
    rocco: { cook: 1 }, garcia: { cook: 2 }, chen: { cook: 2 }, nakoda: { cook: 2 }, cadamosto: { cook: 1 }, covilha: { cook: 1 },
    serrao: { cook: 1 }, ahmad: { cook: 1 }, amina: { cook: 1, music: 1 }, hasan: { music: 1 }
  };
  Object.keys(CARE_SK).forEach(function (id) { var d = G.MATE[id]; if (!d) return; d.sk = d.sk || {}; for (var k in CARE_SK[id]) if (d.sk[k] == null) d.sk[k] = CARE_SK[id][k]; });

  // ------------------------------------------------------------------ barmaids
  // like: 당당한 강인한 의지가 강한 용감한 친절한 섬세한 견실한 통이 큰
  G.MAIDS = [
    { id: 'm_lis', city: 0, name: '이네스', like: 'brave' }, { id: 'm_sev', city: 7, name: '카르멘', like: 'bold' },
    { id: 'm_cad', city: 8, name: '루시아', like: 'kind' }, { id: 'm_bar', city: 12, name: '몬세라트', like: 'steady' },
    { id: 'm_mar', city: 21, name: '콜레트', like: 'delicate' }, { id: 'm_par', city: 14, name: '마르그리트', like: 'generous' },
    { id: 'm_lon', city: 38, name: '엘리너', like: 'strong' }, { id: 'm_ams', city: 24, name: '마르홋', like: 'steady' },
    { id: 'm_ham', city: 44, name: '겔트루데', like: 'willful' }, { id: 'm_ven', city: 29, name: '비앙카', like: 'generous' },
    { id: 'm_gen', city: 28, name: '줄리아', like: 'bold' }, { id: 'm_nap', city: 34, name: '로산나', like: 'kind' },
    { id: 'm_ist', city: 112, name: '레일라', like: 'delicate' }, { id: 'm_ale', city: 78, name: '야스민', like: 'willful' },
    { id: 'm_cph', city: 66, name: '잉에르', like: 'strong' }, { id: 'm_rig', city: 58, name: '안나', like: 'kind' },
    { id: 'm_gra', city: 10, name: '파티마', like: 'delicate' }, { id: 'm_tun', city: 82, name: '살마', like: 'brave' },
    { id: 'm_cal', city: 152, name: '락슈미', like: 'kind' }, { id: 'm_goa', city: 150, name: '카타리나', like: 'bold' },
    { id: 'm_mal', city: 160, name: '시티', like: 'generous' }, { id: 'm_mac', city: 173, name: '메이린', like: 'steady' },
    { id: 'm_nag', city: 191, name: '오하루', like: 'delicate' },
    { id: 'm_han', city: 190, name: '매향', like: 'delicate' }, { id: 'm_sdo', city: 194, name: '이사벨라', like: 'brave' },
    { id: 'm_hav', city: 196, name: '돌로레스', like: 'strong' }, { id: 'm_lim', city: 222, name: '로사', like: 'kind' },
    { id: 'm_ant', city: 23, name: '클라라', like: 'willful' }, { id: 'm_bri', city: 40, name: '모드', like: 'generous' },
    // 유럽 크기 2~3 도시의 여급 (2026-10-03). 그림 portraits/maids/<id>는 Codex 주문서(docs/art/maids_europe_order.md) — 오기 전에는 지역 그림 묶음(images.js MAID_FACE)
    { id: 'm_opo', city: 1, name: '베아트리스', like: 'steady' }, { id: 'm_bil', city: 3, name: '미렌', like: 'strong' },
    { id: 'm_tol', city: 4, name: '레오노르', like: 'delicate' }, { id: 'm_zar', city: 5, name: '블랑카', like: 'willful' },
    { id: 'm_cor', city: 6, name: '소라이다', like: 'brave' }, { id: 'm_val', city: 11, name: '비센타', like: 'generous' },
    { id: 'm_tls', city: 19, name: '에스클라르몽드', like: 'bold' }, { id: 'm_rou', city: 15, name: '잔', like: 'brave' },
    { id: 'm_trs', city: 16, name: '아녜스', like: 'delicate' }, { id: 'm_nan', city: 17, name: '이본', like: 'strong' },
    { id: 'm_bdx', city: 18, name: '이자보', like: 'generous' }, { id: 'm_lyo', city: 20, name: '루이즈', like: 'willful' },
    { id: 'm_brg', city: 22, name: '리스베트', like: 'steady' }, { id: 'm_bxl', city: 25, name: '마흐텔트', like: 'kind' },
    { id: 'm_sou', city: 39, name: '조운', like: 'bold' }, { id: 'm_edi', city: 42, name: '이소벨', like: 'strong' },
    { id: 'm_dub', city: 43, name: '쇼반', like: 'brave' }, { id: 'm_lub', city: 45, name: '메히틸트', like: 'steady' },
    { id: 'm_brm', city: 46, name: '아델하이트', like: 'generous' }, { id: 'm_kol', city: 47, name: '우르줄라', like: 'kind' },
    { id: 'm_ffm', city: 48, name: '엘스베트', like: 'willful' }, { id: 'm_sxb', city: 49, name: '오딜리아', like: 'delicate' },
    { id: 'm_nur', city: 51, name: '바르바라', like: 'steady' }, { id: 'm_aug', city: 52, name: '레기나', like: 'generous' },
    { id: 'm_pra', city: 53, name: '루드밀라', like: 'kind' }, { id: 'm_vie', city: 54, name: '마그달레나', like: 'bold' },
    { id: 'm_dan', city: 56, name: '크리스티나', like: 'strong' }, { id: 'm_kgb', city: 57, name: '도로테아', like: 'willful' },
    { id: 'm_war', city: 62, name: '야드비가', like: 'brave' }, { id: 'm_bud', city: 63, name: '일로나', like: 'bold' },
    { id: 'm_sto', city: 64, name: '브리타', like: 'steady' }, { id: 'm_bgo', city: 68, name: '시그리드', like: 'strong' },
    { id: 'm_mil', city: 26, name: '루크레치아', like: 'bold' }, { id: 'm_flo', city: 30, name: '시모네타', like: 'delicate' },
    { id: 'm_rom', city: 33, name: '피아메타', like: 'generous' }, { id: 'm_pal', city: 36, name: '로살리아', like: 'brave' },
    { id: 'm_rag', city: 71, name: '니콜레타', like: 'steady' }, { id: 'm_nov', city: 59, name: '마르파', like: 'willful' },
    { id: 'm_mos', city: 60, name: '아브도티야', like: 'kind' }, { id: 'm_kie', city: 61, name: '옥사나', like: 'brave' },
    { id: 'm_bel', city: 69, name: '밀리차', like: 'strong' }, { id: 'm_ath', city: 72, name: '엘레니', like: 'delicate' },
    { id: 'm_sal', city: 73, name: '레이나', like: 'steady' }, { id: 'm_can', city: 74, name: '아레투사', like: 'kind' },
    { id: 'm_fam', city: 75, name: '데스피나', like: 'generous' }, { id: 'm_kaf', city: 113, name: '아누시', like: 'bold' },
    // 이름 없던 술집 50곳의 여급 (2026-10-17). 앞 30명은 복원한 초창기 그림을 정확히 한 장씩 쓴다.
    { id: 'm_cai', city: 79, name: '자이나브', like: 'bold', pic: 'maid-styles/arabia/1' },
    { id: 'm_asw', city: 80, name: '사피야', like: 'steady', pic: 'maid-styles/arabia/2' },
    { id: 'm_tri', city: 81, name: '아이샤', like: 'brave', pic: 'maid-styles/arabia/3' },
    { id: 'm_alg', city: 83, name: '누라', like: 'willful', pic: 'maid-styles/arabia/4' },
    { id: 'm_cas', city: 85, name: '라일라', like: 'generous', pic: 'maid-styles/arabia/5' },
    { id: 'm_dam', city: 119, name: '리마', like: 'delicate', pic: 'maid-styles/arabia/6' },
    { id: 'm_sin', city: 115, name: '아이셰', like: 'kind', pic: 'maid-styles/ottoman/1' },
    { id: 'm_ank', city: 117, name: '귈바하르', like: 'strong', pic: 'maid-styles/ottoman/2' },
    { id: 'm_atk', city: 118, name: '데프네', like: 'willful', pic: 'maid-styles/ottoman/3' },
    { id: 'm_bei', city: 121, name: '마리암', like: 'steady', pic: 'maid-styles/ottoman/4' },
    { id: 'm_bag', city: 127, name: '두냐', like: 'bold', pic: 'maid-styles/ottoman/5' },
    { id: 'm_bas', city: 126, name: '자흐라', like: 'generous', pic: 'maid-styles/ottoman/6' },
    { id: 'm_shi', city: 129, name: '시린', like: 'delicate', pic: 'maid-styles/persia/1' },
    { id: 'm_isf', city: 130, name: '마힌', like: 'willful', pic: 'maid-styles/persia/2' },
    { id: 'm_sam', city: 132, name: '딜루바', like: 'brave', pic: 'maid-styles/persia/3' },
    { id: 'm_tab', city: 131, name: '파리사', like: 'strong', pic: 'maid-styles/persia/4' },
    { id: 'm_her', city: 135, name: '굴체흐라', like: 'kind', pic: 'maid-styles/persia/5' },
    { id: 'm_kab', city: 136, name: '랄레', like: 'steady', pic: 'maid-styles/persia/6' },
    { id: 'm_ava', city: 158, name: '티리', like: 'bold', pic: 'maid-styles/seasia/1' },
    { id: 'm_peg', city: 159, name: '흐닌에이', like: 'delicate', pic: 'maid-styles/seasia/2' },
    { id: 'm_ayu', city: 162, name: '말리', like: 'generous', pic: 'maid-styles/seasia/3' },
    { id: 'm_phn', city: 163, name: '소리야', like: 'kind', pic: 'maid-styles/seasia/4' },
    { id: 'm_ten', city: 200, name: '소치틀', like: 'brave', pic: 'maid-styles/seasia/5' },
    { id: 'm_ach', city: 166, name: '푸트리', like: 'willful', pic: 'maid-styles/seasia/6' },
    { id: 'm_plb', city: 167, name: '라트나', like: 'steady', pic: 'maid-styles/tropic/1' },
    { id: 'm_ban', city: 168, name: '세카르', like: 'bold', pic: 'maid-styles/tropic/2' },
    { id: 'm_sur', city: 169, name: '아유', like: 'kind', pic: 'maid-styles/tropic/3' },
    // 1600년부터 브루나이 술집에서 일하는 필리핀계 여급. 떰·마리아 사건용 원화와는 별도 인물로 쓴다.
    { id: 'm_bru', city: 170, name: '아미한', like: 'strong', pic: 'portraits/maids/m_bru', from: 1600 },
    { id: 'm_ter', city: 171, name: '누르바야', like: 'generous', pic: 'maid-styles/tropic/5' },
    { id: 'm_amb', city: 172, name: '멜라티', like: 'delicate', pic: 'maid-styles/tropic/6' },
    // 나머지 20명은 그 도시의 기존 고해상도 지역 묶음에서 안정적으로 고른다.
    { id: 'm_del', city: 145, name: '누르', like: 'willful' }, { id: 'm_lah', city: 146, name: '히라', like: 'bold' },
    { id: 'm_ahm', city: 147, name: '메흐르', like: 'generous' }, { id: 'm_vij', city: 153, name: '데바키', like: 'brave' },
    { id: 'm_col', city: 155, name: '아눌라', like: 'steady' }, { id: 'm_tmb', city: 93, name: '파투마타', like: 'strong' },
    { id: 'm_gao', city: 94, name: '하와', like: 'kind' }, { id: 'm_kil', city: 105, name: '므와나', like: 'bold' },
    { id: 'm_zan', city: 106, name: '펜도', like: 'delicate' }, { id: 'm_zim', city: 104, name: '냐샤', like: 'brave' },
    { id: 'm_gua', city: 174, name: '옥란', like: 'steady' }, { id: 'm_hgz', city: 177, name: '연화', like: 'delicate' },
    { id: 'm_bjg', city: 188, name: '매진', like: 'willful' }, { id: 'm_don', city: 226, name: '분이', like: 'kind' },
    { id: 'm_gye', city: 227, name: '단이', like: 'strong' }, { id: 'm_pyo', city: 228, name: '옥선', like: 'generous' },
    { id: 'm_sak', city: 192, name: '오츠루', like: 'bold' }, { id: 'm_kyo', city: 193, name: '오키쿠', like: 'steady' },
    { id: 'm_ver', city: 199, name: '카탈리나', like: 'brave', from: 1519 },
    { id: 'm_ctg', city: 272, name: '마리아나', like: 'delicate', from: 1533 },
    // 추가 50명(2026-10-17) — 유럽·중동·동북아 편중을 줄이고 아프리카·인도·동남아·아메리카에 배치한다.
    // 아프리카 18명. 초창기 원본 시트의 아프리카·열대 그림 12명은 캐릭터별로 고정한다.
    { id: 'm_ark', city: 89, name: '카디', like: 'steady', pic: 'maid-styles/africa/19' },
    { id: 'm_tgh', city: 92, name: '타사디트', like: 'strong', pic: 'maid-styles/africa/20' },
    { id: 'm_jen', city: 95, name: '아미나타', like: 'kind', pic: 'maid-styles/africa/21' },
    { id: 'm_kan', city: 96, name: '아이사투', like: 'bold', pic: 'maid-styles/africa/22' },
    { id: 'm_axu', city: 110, name: '메히레트', like: 'willful', pic: 'maid-styles/africa/23' },
    { id: 'm_kha', city: 111, name: '암나', like: 'delicate', pic: 'maid-styles/africa/24' },
    { id: 'm_oyo', city: 301, name: '아데툰', like: 'generous', pic: 'maid-styles/tropic/7' },
    { id: 'm_kat', city: 302, name: '라바바', like: 'brave', pic: 'maid-styles/tropic/8' },
    { id: 'm_fut', city: 303, name: '마리아마', like: 'steady', pic: 'maid-styles/tropic/9' },
    { id: 'm_aga', city: 306, name: '타클라', like: 'strong', pic: 'maid-styles/tropic/10' },
    { id: 'm_sof', city: 102, name: '니엘레티', like: 'kind', pic: 'maid-styles/tropic/11' },
    { id: 'm_moz', city: 103, name: '나쿠투', like: 'willful', pic: 'maid-styles/tropic/12' },
    { id: 'm_mom', city: 107, name: '므와나이디', like: 'generous' },
    { id: 'm_mli', city: 108, name: '아샤', like: 'bold' },
    { id: 'm_mog', city: 109, name: '파두모', like: 'delicate' },
    { id: 'm_sle', city: 91, name: '은예마', like: 'brave' },
    { id: 'm_ife', city: 98, name: '모레미', like: 'strong' },
    { id: 'm_rwa', city: 100, name: '니라베라', like: 'kind' },
    // 인도 6명 — 남아 있던 인도 항구를 모두 채우고 원본 캐릭터 6명을 그대로 연결한다.
    { id: 'm_diu', city: 148, name: '자린', like: 'bold', pic: 'maid-styles/india/19' },
    { id: 'm_bij', city: 149, name: '말리카', like: 'willful', pic: 'maid-styles/india/20' },
    { id: 'm_knr', city: 151, name: '데바야니', like: 'delicate', pic: 'maid-styles/india/21' },
    { id: 'm_coh', city: 154, name: '미낙시', like: 'kind', pic: 'maid-styles/india/22' },
    { id: 'm_gol', city: 156, name: '사비트리', like: 'steady', pic: 'maid-styles/india/23' },
    { id: 'm_clc', city: 157, name: '카말라', like: 'generous', pic: 'maid-styles/india/24' },
    // 동남아시아 2명 — 이름이 없던 후에와 리골의 여급이다.
    // 1600년부터 유에 술집에서 일하는 대월 여급. 떰과 이름·신분을 분리한다.
    { id: 'm_hue', city: 164, name: '응우옛', like: 'steady', pic: 'portraits/maids/m_hue', from: 1600 },
    { id: 'm_lig', city: 161, name: '사오', like: 'kind' },
    // 아메리카 24명: 메소아메리카 5, 안데스 7, 북아메리카 6, 초기 식민 항구 6.
    { id: 'm_tlx', city: 202, name: '시코흐텐카', like: 'brave', pic: 'maid-styles/native/13' },
    { id: 'm_trp', city: 203, name: '에렌디라', like: 'strong', pic: 'maid-styles/native/14' },
    { id: 'm_mit', city: 204, name: '나야엘리', like: 'delicate', pic: 'maid-styles/native/15' },
    { id: 'm_mrd', city: 206, name: '익첼', like: 'willful', pic: 'maid-styles/native/16' },
    { id: 'm_gtm', city: 207, name: '카크사', like: 'kind', pic: 'maid-styles/native/17' },
    { id: 'm_bog', city: 218, name: '구아타비타', like: 'steady', pic: 'maid-styles/native/18' },
    { id: 'm_qui', city: 219, name: '킬라고', like: 'bold', pic: 'maid-styles/inca/1' },
    { id: 'm_tum', city: 220, name: '추림피', like: 'generous', pic: 'maid-styles/inca/2' },
    { id: 'm_cha', city: 221, name: '찬키르구악', like: 'willful', pic: 'maid-styles/inca/3' },
    { id: 'm_cuz', city: 223, name: '쿠시림페', like: 'brave', pic: 'maid-styles/inca/4' },
    { id: 'm_naz', city: 224, name: '아나히', like: 'delicate', pic: 'maid-styles/inca/5' },
    { id: 'm_pot', city: 225, name: '칸타', like: 'strong', from: 1545 },
    { id: 'm_mdw', city: 230, name: '위노나', like: 'steady' },
    { id: 'm_kit', city: 231, name: '살랄리', like: 'kind' },
    { id: 'm_ono', city: 232, name: '지궁사세', like: 'willful' },
    { id: 'm_oso', city: 233, name: '아타헨식', like: 'generous' },
    { id: 'm_hoc', city: 234, name: '오논타', like: 'delicate' },
    { id: 'm_std', city: 235, name: '아스키', like: 'brave' },
    { id: 'm_snt', city: 195, name: '루이사', like: 'bold', pic: 'maid-styles/westeurope/8', from: 1515 },
    { id: 'm_jam', city: 197, name: '아나카일로나', like: 'strong', pic: 'maid-styles/westeurope/9', from: 1509 },
    { id: 'm_sju', city: 198, name: '이사벨', like: 'kind', pic: 'maid-styles/westeurope/10', from: 1521 },
    { id: 'm_mex', city: 201, name: '후아나', like: 'willful', pic: 'maid-styles/westeurope/11', from: 1522 },
    { id: 'm_pan', city: 210, name: '레오노라', like: 'steady', pic: 'maid-styles/westeurope/12', from: 1519 },
    { id: 'm_per', city: 214, name: '베아트리스', like: 'generous', pic: 'maid-styles/westeurope/13', from: 1535 },
    // 1550년 신규 여급 10명. 기존 이름 있는 여급이 없는 도시이며 모두 전용 얼굴상·무릎상을 쓴다.
    { id: 'm_1550_qz', city: 175, name: '심약란', like: 'steady', pic: 'portraits/maids/m_1550_qz', from: 1550 },
    { id: 'm_1550_hs', city: 229, name: '윤소월', like: 'kind', pic: 'portraits/maids/m_1550_hs', from: 1550 },
    { id: 'm_1550_edo', city: 297, name: '오미오', like: 'delicate', pic: 'portraits/maids/m_1550_edo', from: 1550 },
    { id: 'm_1550_cag', city: 35, name: '리비아 세라', like: 'kind', pic: 'portraits/maids/m_1550_cag', from: 1550 },
    { id: 'm_1550_vis', city: 65, name: '에바 린드', like: 'strong', pic: 'portraits/maids/m_1550_vis', from: 1550 },
    { id: 'm_1550_yor', city: 41, name: '세실리 에번턴', like: 'generous', pic: 'portraits/maids/m_1550_yor', from: 1550 },
    { id: 'm_1550_mag', city: 50, name: '마르타 켈러', like: 'steady', pic: 'portraits/maids/m_1550_mag', from: 1550 },
    { id: 'm_1550_hor', city: 128, name: '미라 데사이', like: 'bold', pic: 'portraits/maids/m_1550_hor', from: 1550 },
    { id: 'm_1550_ade', city: 124, name: '사미라 알하킴', like: 'brave', pic: 'portraits/maids/m_1550_ade', from: 1550 },
    { id: 'm_1550_mlg', city: 9, name: '이사벨 데루나', like: 'willful', pic: 'portraits/maids/m_1550_mlg', from: 1550 }
  ];
  G.MAID = {}; G.MAIDS.forEach(function (m) { G.MAID[m.id] = m; });
  /** 시대가 맞는 이름 있는 여급. from은 그해부터, to는 그해 직전까지만 등장한다. */
  G.maidAvailable = function (m, year) {
    if (!m) return false;
    if (year == null) year = G.Game && G.Game.state && G.Game.state.date ? G.Game.state.date.y : 9999;
    return (!m.from || year >= m.from) && (!m.to || year < m.to);
  };
  G.baseMaidAt = function (cityId, year) {
    return G.MAIDS.filter(function (m) { return m.city === cityId && G.maidAvailable(m, year); })[0] || null;
  };
  // 여급이 먼저 건네는 인사. {호칭}은 그 도시에서 부르는 작위가 있으면 그에 맞춘다.
  G.MAID_GREETINGS = {
    first: [
      '어머, 이렇게 늠름한 분이 다 오시고… 오늘은 술맛이 아주 달겠어요, {호칭}.',
      '먼 길 오시느라 어깨가 다 굳으셨겠어요. 달콤한데도 한 모금이면 속까지 뜨끈해지는 술이 있어요. 한 잔 드릴까요?',
      '아까부터 자꾸 눈이 마주치네요. 이리 오세요. 조용히 이야기 나눌 만한 자리가 하나 남았답니다.',
      '어서 오세요, 손님! 마침 새 술을 땄는데, 첫 잔은 손님께 드릴까요?'
    ],
    again: [
      '어머, 또 오셨네요! 지난번에 앉으셨던 자리, 아직 비어 있어요.',
      '어서 오세요, {호칭}. 지난번엔 보내 드리기 아쉬웠는데, 오늘은 좀 더 계실 거죠?',
      '저, 기억하시죠? 저는 문 열고 들어오실 때부터 알아봤는데.',
      '다시 뵈니 반가워요! 오늘은 어느 바다 이야기를 들려주실 건가요?'
    ],
    regular: [
      '이젠 문 여는 소리만 들어도 누군지 알겠어요. 어서 오세요, {호칭}!',
      '늘 앉으시는 자리에 잔 하나 놓아뒀어요. 오늘도 거기 앉으실 거죠?',
      '어서 오세요! 이젠 제가 뭘 따라 드릴지 먼저 맞혀 볼까요?',
      '단골손님 오셨네요! 마침 재미난 얘기를 들었는데, 이쪽으로 좀 와 보세요.'
    ],
    fond: [
      '어머나, 또 오셨네요? 핑계 대지 마세요, {호칭}. 제 얼굴 보러 오신 거 다 안답니다.',
      '정말 한잔하러 오신 거예요? 제 웃음소리가 듣고 싶으셨던 건 아니고요?',
      '자리가 다 찼다고 그냥 가시면 섭섭해요. 제 옆이라면 한 자리쯤 내 드릴 수 있는데…',
      '저기, {호칭}. 이번엔 제가 먼저 알아봤으니 웃어 주시는 건 그쪽 차례예요.'
    ],
    dear: [
      '오늘도 무사히 오셨네요! 문밖만 하도 내다봤더니 주인장이 아예 밖에 나가 서 있으래요.',
      '무사히 돌아오셨군요, {호칭}. 오늘만큼은 무거운 짐도 걱정도 다 내려놓고 제 곁에서 쉬세요.',
      '다른 손님들께는 비밀이에요. 제 옆자리, 누구 오면 앉히려고 여태 비워 뒀게요?',
      '돛이 보일 때마다 또 속으면 어쩌나 했는데… 이번엔 정말 당신이네요!'
    ],
    close: [
      '또 왔어? 나 보고 싶었구나! …응, 나도.',
      '어머, 또 왔네? 술이 고픈 거야, 아니면 내가 보고 싶었던 거야?',
      '에이, 다 티 나는데 뭘 숨겨. 오늘도 내 얼굴 보려고 일부러 먼 길 돌아왔지?',
      '드디어 왔구나! 다른 손님들하고는 영 재미가 없더라. 얼른 이리 와서 앉아!',
      '왜 이제 왔어? 기다리다 목 빠지는 줄 알았잖아. 벌로 오늘 술값은 두 배야! …농담이야, 이리 와.',
      '이번엔 내가 먼저 말할래. 보고 싶었어. 자, 이제 네 차례야.'
    ],
    // 아직 출항하지 않은 제독에게는 오랜 항해에서 돌아왔다는 말을 하지 않는다.
    againHere: [
      '아, 여기 계셨네요! 아까 하시려던 말씀이 더 있으세요?',
      '또 오셨네요. 잔을 치우려던 참인데, 조금 더 앉았다 가실래요?',
      '아직 안 가셨군요! 마침 한숨 돌리던 참이에요. 이리 오세요.'
    ],
    fondHere: [
      '어머, 벌써 다시 오셨어요? 저랑 눈이 마주치니 그냥 지나치기 어려우셨죠?',
      '아까 인사가 너무 짧았죠? 이번엔 제가 먼저 붙잡아도 돼요?',
      '가신 줄 알았는데… 잘됐네요. 제 옆에 좀 더 계세요.'
    ],
    closeHere: [
      '뭘 두고 갔어? …나? 아유, 말은 잘해!',
      '방금 보고도 또 보고 싶었구나? 나도 그랬어. 얼른 앉아!',
      '거봐, 다시 올 줄 알았다니까. 네 잔도 그대로 뒀어.'
    ],
    gift: [
      '저기, 주신 선물 말이에요. 자꾸만 꺼내 보게 돼요. 고맙다는 말 한 번 더 하고 싶었어요.',
      '어머, 마침 주신 선물을 자랑하던 참이었어요. 다들 누가 줬느냐고 어찌나 묻던지!',
      '주신 선물은 제가 제일 아끼는 상자에 넣어 뒀어요. 오늘은 제가 좋은 자리를 내 드릴게요.'
    ],
    closeGift: [
      '네가 준 선물, 보고 또 봐도 예쁘더라. 그래도 이렇게 얼굴 보는 게 더 좋네!',
      '다들 네가 준 선물을 부러워하더라. 어깨가 이만큼 올라갔잖아, 나!',
      '다음엔 선물 말고 네 얘길 더 듣고 싶어. 오늘은 시간 좀 있지?'
    ],
    // 여성 제독과는 소식을 나누는 사이. 성직자에게도 연애 말씨를 쓰지 않는다.
    welcome: [
      '어서 오세요, 제독님! 바다가 잘 보이는 창가에 앉으시겠어요?',
      '반가워요, 제독님. 먼 길 오셨을 텐데 여기 앉아 잠깐 쉬어 가세요.',
      '어서 오세요! 뱃사람들 이야기가 궁금하시면 잘 찾아오셨어요.'
    ],
    friend: [
      '제독님, 또 오셨군요! 지난번에 못다 한 얘기, 오늘 마저 들려주세요.',
      '어서 오세요, 제독님. 이쪽 자리가 조용해서 얘기 나누기 좋아요.',
      '반가워요, 제독님! 오늘은 제가 먼저 인사드렸네요.'
    ],
    confidante: [
      '제독님 오셨군요! 귀에 담아 둔 이야기가 있어요.',
      '제독님, 이쪽으로 와 보세요. 뱃사람들 수다에 귀를 기울이다가 제독님 생각이 났지 뭐예요.',
      '어서 오세요, 제독님! 오늘은 우리 둘이 조용히 이야기 좀 나눌까요?'
    ]
  };
  G.LIKES = {
    bold: { name: '당당한', stat: 'fame' }, strong: { name: '강인한', stat: 'str' }, willful: { name: '의지가 강한', stat: 'int' },
    brave: { name: '용감한', stat: 'mar' }, kind: { name: '친절한', stat: 'cha' }, delicate: { name: '섬세한', stat: 'int' },
    steady: { name: '견실한', stat: 'bank' }, generous: { name: '통이 큰', stat: 'gold' }
  };

  // ------------------------------------------------------------------ history (flavour + world changes)
  // {y, m, text, city?: [id, nation]} ; nation strings for display
  G.HISTORY = [
    { y: 1481, m: 5, superseded: true, text: '오스만 제국의 메흐메트 2세가 세상을 떠났다.' },
    { y: 1482, m: 1, d: 19, quiet: 1, text: '포르투갈이 황금 해안에 상 조르즈 다 미나 요새를 세웠다.' },   // 창은 js/systems/elmina.js 소식이 띄운다
    { y: 1484, m: 8, text: '오스만 제국이 몬카스트로를 점령했다.', city: [77, '오스만 제국'] },
    { y: 1485, m: 8, text: '잉글랜드에서 튜더 왕조가 시작되었다. 헨리 7세 즉위.' },
    { y: 1487, m: 8, text: '카스티야 군이 말라가를 함락했다.', city: [9, '카스티야'] },
    { y: 1488, m: 12, superseded: true, text: '바르톨로메우 디아스가 아프리카 남단을 돌아 리스본으로 귀환했다.' },
    { y: 1492, m: 1, text: '그라나다 왕국이 항복했다. 레콩키스타가 끝났다.', city: [10, '카스티야'] },
    { y: 1492, m: 10, text: '크리스토발 콜론이 대서양 서쪽에서 새로운 섬들에 닿았다고 한다.' },
    { y: 1494, m: 6, d: 7, quiet: 1, text: '토르데시야스 조약 체결. 에스파냐와 포르투갈이 세계를 둘로 나누었다.' },   // 조약 창은 js/systems/treaty.js
    { y: 1498, m: 5, text: '바스코 다 가마가 인도 캘리컷에 닿았다고 한다.' },
    { y: 1500, m: 4, text: '카브랄의 함대가 대서양 서쪽에서 새로운 땅을 보았다고 한다.' },
    { y: 1501, m: 7, text: '페르시아에서 사파비 왕조가 일어났다. 이스마일 1세 즉위.', city: [131, '사파비 왕조'] },
    { y: 1505, m: 3, text: '포르투갈이 인도 총독을 임명했다.' },
    { y: 1510, m: 11, d: 25, quiet: 1, text: '포르투갈이 고아를 점령했다.', city: [150, '포르투갈'] },   // 창은 js/systems/goamalacca.js 소식이 띄운다
    { y: 1511, m: 8, d: 24, quiet: 1, text: '포르투갈이 말라카를 점령했다.', city: [160, '포르투갈'] },   // 창은 js/systems/goamalacca.js 소식이 띄운다
    { y: 1515, m: 4, text: '포르투갈이 호르무즈를 점령했다.', city: [128, '포르투갈'] },
    { y: 1517, m: 1, text: '오스만 제국이 맘루크 왕조를 무너뜨리고 이집트를 차지했다.', city: [79, '오스만 제국'] },
    { y: 1517, m: 2, text: '오스만 제국이 알렉산드리아를 장악했다.', city: [78, '오스만 제국'] },
    { y: 1517, m: 10, superseded: true, text: '마르틴 루터가 95개조 반박문을 내걸었다.' },
    { y: 1519, m: 9, d: 20, text: '마가야네스의 함대가 산루카르 데 바라메다를 떠나 대서양으로 나섰다.' },
    { y: 1521, m: 8, d: 13, text: '테노치티틀란이 함락되고 아즈텍 제국이 무너졌다.', city: [200, '에스파냐'] },
    { y: 1521, m: 8, text: '오스만 제국이 베오그라드를 점령했다.', city: [69, '오스만 제국'] },
    { y: 1522, m: 9, text: '빅토리아호가 세계를 한 바퀴 돌아 귀환했다.' },
    { y: 1526, m: 4, text: '파니파트 전투. 바부르가 델리에 무굴 제국을 세웠다.', city: [145, '무굴 제국'] },
    { y: 1526, m: 8, text: '모하치 전투에서 헝가리가 오스만 제국에 패했다.' },
    { y: 1533, m: 11, text: '에스파냐가 쿠스코에 입성했다. 잉카 제국이 무너졌다.', city: [223, '에스파냐'] },
    { y: 1541, m: 8, text: '오스만 제국이 부다를 점령했다.', city: [63, '오스만 제국'] },
    { y: 1543, m: 9, text: '포르투갈 상인이 다네가시마에 표착해 일본에 총을 전했다.' },
    { y: 1545, m: 4, text: '포토시에서 거대한 은광이 발견되었다.' },
    { y: 1552, m: 10, text: '러시아 차르국의 이반 4세가 카잔을 정복했다.', city: [141, '러시아 차르국'] },
    { y: 1556, m: 8, text: '러시아 차르국이 아스트라한을 병합했다.', city: [140, '러시아 차르국'] },
    { y: 1557, m: 1, text: '포르투갈이 명으로부터 오문(마카오) 거주를 허락받았다.' },
    { y: 1565, m: 3, text: '포르투갈이 리우데자네이루를 세웠다.' },
    { y: 1571, m: 10, d: 7, quiet: true, text: '레판토 해전. 신성 동맹이 오스만 함대를 격파했다.' },   // 10월 1일에 먼저 알리던 것을 7일로 · 알림은 역사 사건(js/data/relevents.js cr_lepanto)이 한다
    { y: 1588, m: 8, text: '에스파냐의 무적함대가 잉글랜드 원정에 실패했다.' }
  ];
})(window.G = window.G || {});
