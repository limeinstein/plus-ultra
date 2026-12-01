/* 1480~1700년 유라시아 궁정. 범위의 마지막 날짜는 포함하지 않는다. */
(function (G) {
  'use strict';
  var names = G.REGIONAL_PALACE_NAMES;
  names.eu_bukh = "부하라 아르크 성";
  names.eu_bukh_house = "부하라 칸국 · 후견인의 집무처";
  names.eu_bukh_trade = "부하라 칸국 · 교역소";
  names.eu_yark = "야르칸드 칸의 궁정";
  names.eu_yark_house = "야르칸드 칸국 · 후견인의 집무처";
  names.eu_yark_trade = "야르칸드 칸국 · 교역소";
  names.eu_kazakh = "튀르키스탄 칸의 접견처";
  names.eu_kazakh_house = "카자흐 칸국 · 후견인의 집무처";
  names.eu_kazakh_trade = "카자흐 칸국 · 교역소";
  names.eu_chahar = "차하르 대칸의 올도";
  names.eu_chahar_house = "차하르 몽골 · 후견인의 집무처";
  names.eu_chahar_trade = "차하르 몽골 · 교역소";
  names.eu_tumed = "귀화성 칸의 접견전";
  names.eu_tumed_house = "투메드 몽골 · 후견인의 집무처";
  names.eu_tumed_trade = "투메드 몽골 · 교역소";
  names.eu_khalkha = "오르혼강의 할하 접견 게르";
  names.eu_khalkha_house = "할하 몽골 · 후견인의 집무처";
  names.eu_khalkha_trade = "할하 몽골 · 교역소";
  names.eu_dzungar = "에밀강의 오이라트 본영";
  names.eu_dzungar_house = "준가르 칸국 · 후견인의 집무처";
  names.eu_dzungar_trade = "준가르 칸국 · 교역소";
  names.eu_sibir = "이스케르 목책 궁정";
  names.eu_sibir_house = "시비르 칸국 · 후견인의 집무처";
  names.eu_sibir_trade = "시비르 칸국 · 교역소";
  names.eu_koda = "코다 영주의 목조 접견소";
  names.eu_koda_house = "코다 공국 · 후견인의 집무처";
  names.eu_koda_trade = "코다 공국 · 교역소";
  names.eu_tibet = "드레풍 간덴 포드랑";
  names.eu_tibet_house = "티베트 · 후견인의 집무처";
  names.eu_tibet_trade = "티베트 · 교역소";
  names.eu_kazan = "카잔 칸의 궁성";
  names.eu_kazan_house = "카잔 칸국 · 후견인의 집무처";
  names.eu_kazan_trade = "카잔 칸국 · 교역소";
  names.eu_tibet_white = "포탈라 백궁";
  names.eu_tibet_red = "포탈라궁 백궁·홍궁";
  names.eu_dzungar_ili = "일리강의 준가르 본영";
  G.REGIONAL_EVENT_ART.eu_tumed_altan = 'history/jj_altan_late';
  G.REGIONAL_EVENT_ART.eu_tumed_court5 = 'history/jj_sanniang';
  G.EURASIAN_COURTS = {
    eu_bukh: {
      title:"부하라 칸", nation:"부하라 칸국", honor:"칸이시여", localVenues:['eu_bukh_house','eu_bukh_trade'],
      locations:[[1561,349,"eu_bukh"]],
      talk:["장터의 환전상은 은화를 달아 값을 정하오. 그대의 항구에서는 무게를 어떻게 재오?","우리 관개 수로는 오아시스의 밭을 먹여 살리오. 긴 뱃길에서도 물을 아껴야 하겠소."],
      advisers:[
        ["official","궁정 문서관","문서 접수처","m"],
        ["noble","자수 공방의 여성 후원자","가문 접견처","f"],
        ["merchant","대상 숙소 상인","상인의 교역처","m"],
        ["scholar","천문학자","서재","m"]
      ],
      reigns:[
        [1561,1583,"iskandar","이스칸다르 칸"],
        [1583,159802,"abdullah","압둘라 칸 2세"],
        [159802,159808,"mumin","압둘 무민 칸"],
        [159808,1599,"pir","피르 무함마드 2세"],
        [1599,1605,"baqi","바키 무함마드"],
        [1605,1611,"wali","왈리 무함마드"],
        [1611,1642,"imam","이맘 쿨리 칸"],
        [1642,1645,"nadr","나드르 무함마드"],
        [1645,1681,"aziz","압둘 아지즈 칸"],
        [1681,1701,"subhan","수브한 쿨리 칸"]
      ]
    },
    eu_yark: {
      title:"야르칸드 칸", nation:"야르칸드 칸국", honor:"칸이시여", localVenues:['eu_yark_house','eu_yark_trade'],
      locations:[[1514,350,"eu_yark"]],
      talk:["눈 녹은 물이 수로를 따라야 과수원이 살아나오. 먼 곳에도 이런 정원이 있소?","남북의 대상이 여기서 짐을 갈아 싣소. 그대는 어느 고개를 넘었소?"],
      advisers:[
        ["official","오아시스 수로 관리","문서 접수처","m"],
        ["merchant","비단 상인","상인의 교역처","f"],
        ["noble","왕실 귀부인","가문 접견처","f"],
        ["scholar","차가타이 서예가","서재","m"]
      ],
      reigns:[
        [1514,153307,"said","술탄 사이드 칸"],
        [153307,1560,"rashid","압두라시드 칸"],
        [1560,1591,"karim","압둘 카림 칸"],
        [1591,1609,"muhammad","무함마드 칸"],
        [1609,1619,"shuja","슈자 앗딘 아흐마드 칸"],
        [1619,1631,"latif","압둘 라티프 칸"],
        [1631,1636,"pulat","풀라트 아흐마드 칸"],
        [1638,1668,"abdallah","압둘라 칸"],
        [1668,1670,"yulbars","율바르스 칸"],
        [1670,1680,"ismail","이스마일 칸"]
      ]
    },
    eu_kazakh: {
      title:"카자흐 칸", nation:"카자흐 칸국", honor:"칸이시여", localVenues:['eu_kazakh_house','eu_kazakh_trade'],
      locations:[[1598,351,"eu_kazakh"]],
      talk:["목초가 먼저 자라는 두둑을 알면 봄 이동이 수월하오. 뱃사람은 계절을 무엇으로 읽소?","두 집안의 다툼은 비이가 양쪽 말을 듣고 풀어 주오."],
      advisers:[
        ["official","관습법 재판관","문서 접수처","m"],
        ["noble","유목 귀부인","가문 접견처","f"],
        ["merchant","말 상인","상인의 교역처","m"],
        ["scholar","구전 시인","서재","f"]
      ],
      reigns:[
        [1598,1628,"esim","에심 칸"],
        [1643,1652,"jangir","살캄 잔기르 칸"],
        [1680,1701,"tauke","타우케 칸"]
      ]
    },
    eu_chahar: {
      title:"몽골 대칸", nation:"몽골", honor:"칸이시여", localVenues:['eu_chahar_house','eu_chahar_trade'],
      locations:[[1480,310,"eu_chahar"]],
      talk:["여기는 천막을 걷어도 올도요. 물과 풀을 따라 조정도 자리를 옮기지.","말을 바꿔 타고 온 전령이 서쪽 목장의 소식을 가져왔소."],
      advisers:[
        ["official","올도 전령","문서 접수처","m"],
        ["noble","왕실 귀부인","가문 접견처","f"],
        ["merchant","안장 상인","상인의 교역처","f"],
        ["scholar","몽골문 서기","서재","m"]
      ],
      reigns:[
        [1480,1517,"dayan","다얀 칸"],
        [1517,1519,"bars","바르스 볼로드 지농"],
        [1519,1547,"bodi","보디 알락 칸"],
        [1547,1557,"darai","다라이숭 고뎅 칸"],
        [1558,1592,"tumen","투멘 자사그트 칸"],
        [1592,1604,"buyan","부얀 세첸 칸"],
        [1604,1634,"ligdan","릭단 칸"],
        [1634,1635,"ejei","에제이"]
      ]
    },
    eu_tumed: {
      title:"투메드 칸", nation:"투메드 몽골", honor:"칸이시여", localVenues:['eu_tumed_house','eu_tumed_trade'],
      locations:[[1572,296,"eu_tumed"]],
      talk:["호시에 나온 말은 이빨부터 살피오. 그대 항구에도 먼 곳의 말을 사러 오는 사람이 있소?","성문 밖 대상이 찻짐을 풀었소. 갓 끓인 차를 한 잔 받으시오."],
      advisers:[
        ["official","국경 호시 통역관","문서 접수처","m"],
        ["merchant","차 상인","상인의 교역처","f"],
        ["noble","귀족 가문의 안주인","가문 접견처","f"],
        ["scholar","경전 번역승","서재","m"],
        ["noble","삼랑자 (죙겐 카툰)","카툰의 접견처","f",[[1572,1582],[1583,1607],[1608,1612]]]
      ],
      reigns:[
        [1572,1582,"altan","알탄 칸"],
        [1583,1586,"dureng","셍게 뒤렝 칸"],
        [1586,1607,"namudai","나무다이 세첸 칸"],
        [1608,1627,"boshugtu","보쇼그투 타이지"]
      ]
    },
    eu_khalkha: {
      title:"할하 투시예투 칸", nation:"할하 몽골", honor:"칸이시여", localVenues:['eu_khalkha_house','eu_khalkha_trade'],
      locations:[[1586,144,"eu_khalkha"]],
      talk:["오르혼 강가에는 옛 도성의 돌이 남아 있소. 먼 세월 뒤에도 길잡이가 될 돌이지.","서리 내리기 전 겨울 풀밭을 정해야 하오. 올해는 어느 골짜기에 물이 많았소?"],
      advisers:[
        ["scholar","사원 필경승","서재","m"],
        ["merchant","펠트 공방의 안주인","상인의 교역처","f"],
        ["noble","귀족 목장주","가문 접견처","f"],
        ["official","역마 관리","문서 접수처","m"]
      ],
      reigns:[
        [1586,1588,"abtai","아브타이 사인 칸"],
        [1635,1655,"gombo","곰보도르지"],
        [1655,1688,"chakhun","차훈도르지"]
      ]
    },
    eu_dzungar: {
      title:"준가르의 통치자", nation:"준가르 칸국", honor:"각하", localVenues:['eu_dzungar_house','eu_dzungar_trade'],
      locations:[[1634,352,"eu_dzungar"],[1697,311,"eu_dzungar_ili"]],
      talk:["알타이 산길의 눈이 풀리면 짐승 떼가 먼저 길을 나오.","사절의 말에게 먼저 물을 먹이시오. 긴 길을 온 이에게는 그게 첫 인사요."],
      advisers:[
        ["scholar","오이라트 서기","서재","m"],
        ["merchant","대상 숙영지 상인","상인의 교역처","f"],
        ["noble","귀족 목축가","가문 접견처","f"],
        ["official","칸의 사절","문서 접수처","m"]
      ],
      reigns:[
        [1634,1653,"batur","에르데니 바투르"],
        [1653,1670,"sengge","셍게"],
        [1671,1697,"galdan","갈단 보슉투"],
        [1697,1701,"tsewang","체왕 랍탄"]
      ]
    },
    eu_sibir: {
      title:"시비르의 통치자", nation:"시비르 칸국", honor:"칸이시여", localVenues:['eu_sibir_house','eu_sibir_trade'],
      locations:[[1555,142,"eu_sibir"]],
      talk:["강이 얼기 전과 뒤에는 짐을 나르는 길이 완전히 달라지오.","모피를 물에 적시면 먼 시장에 닿기 전에 상하오. 강배에도 짐을 놓는 순서가 있지."],
      advisers:[
        ["official","이르티시강 통역관","문서 접수처","m"],
        ["merchant","모피 중개상","상인의 교역처","f"],
        ["noble","타타르 귀부인","가문 접견처","f"],
        ["scholar","이슬람 법학자","서재","m"]
      ],
      reigns:[
        [1555,1563,"yadigar","예디게르"],
        [1563,158210,"kuchum","쿠춤 칸"],
        [1585,1588,"seidiak","세이댝"]
      ]
    },
    eu_koda: {
      title:"코다의 영주", nation:"코다 공국", honor:"영주님", localVenues:['eu_koda_house','eu_koda_trade'],
      locations:[[1596,353,"eu_koda"]],
      talk:["오비강의 물이 불면 숲 가장자리까지 고기를 잡으러 갈 수 있소.","겨울 썰매 길은 여름 나룻길과 다르오. 돌아갈 때는 길잡이 말을 들으시오."],
      advisers:[
        ["official","오비강 길잡이","문서 접수처","m"],
        ["merchant","모피 교환상","상인의 교역처","f"],
        ["noble","씨족의 여성 어른","가문 접견처","f"],
        ["scholar","구전 전승자","서재","m"]
      ],
      reigns:[
        [1596,1600,"igichei","이기체이"],
        [1604,1609,"anna","안나 (섭정)","f"],
        [1616,1632,"mikhail","미하일 알라체프"],
        [1632,1643,"dmitri","드미트리 알라체프"]
      ]
    },
    eu_tibet: {
      title:"간덴 포드랑의 접견자", nation:"티베트", honor:"어르신", localVenues:['eu_tibet_house','eu_tibet_trade'],
      locations:[[1642,139,"eu_tibet"],[1649,139,"eu_tibet_white"],[1694,139,"eu_tibet_red"]],
      talk:["종이는 한 장씩 세어 목판 사이에 두오. 고개 너머로 가져갈 때도 글자가 상하지 않게 말이오.","고원 길은 한낮의 햇볕과 밤 추위가 다르오. 짐승에게 물을 먹이고 가시오."],
      advisers:[
        ["official","문서 담당 승관","문서 접수처","m"],
        ["merchant","고원 대상 상인","상인의 교역처","f"],
        ["noble","귀족 가문 후원자","가문 접견처","f"],
        ["scholar","목판 인쇄승","서재","m"]
      ],
      reigns:[
        [1642,1682,"fifth","달라이 라마 5세 응아왕 롭상 갸초"],
        [1682,1697,"sangye","데시 상게 갸초 (섭정)"],
        [1697,1701,"sixth","달라이 라마 6세 창양 갸초"]
      ]
    },
    eu_kazan: {
      title:"카잔의 통치자", nation:"카잔 칸국", honor:"칸이시여", localVenues:['eu_kazan_house','eu_kazan_trade'],
      locations:[[1480,141,"eu_kazan"]],
      talk:["볼가강이 얼기 전에는 꿀과 가죽을 실은 배들이 나루에 줄을 서오.","우리 장터로 들어오는 천은 물길을 몇 번이나 갈아타고 온 것이오."],
      advisers:[
        ["official","볼가강 세관원","문서 접수처","m"],
        ["merchant","가죽 상인","상인의 교역처","f"],
        ["noble","후원 귀부인","가문 접견처","f"],
        ["scholar","필사본 장서가","서재","m"]
      ],
      reigns:[
        [1480,1487,"ilham","일함 칸"],
        [1487,1496,"amin","무함마드 아민"],
        [1496,1497,"mamuk","마무크 칸"],
        [1497,1502,"latif","압둘 라티프"],
        [1502,1518,"amin","무함마드 아민"],
        [1519,1521,"shahali","샤 알리"],
        [1521,1524,"sahib","사히프 기레이"],
        [1524,1531,"safa","사파 기레이"],
        [1532,1535,"janali","잔 알리"],
        [1535,1546,"safa","사파 기레이"],
        [154606,154607,"shahali","샤 알리"],
        [154607,1549,"safa","사파 기레이"],
        [1549,155108,"soyem","쇠옘비케 (섭정)","f"],
        [155108,155203,"shahali","샤 알리"],
        [155204,15521002,"yadegar","야데가르 무함마드"]
      ]
    }
  };
  Object.assign(G.REGIONAL_COURTS,G.EURASIAN_COURTS);
})(window.G = window.G || {});
