/* 술집에서 전해 듣고 깊은 바다에서 낚싯줄로 찾는 선체. 좌표는 게임에서 인양할 수 있는 물가다.
   소문이 도는 때 (2026-12-13 사용자 요청):
   · 게임에 나오는 실제 인물의 배(kind 'hist')는 그 배가 가라앉은 해(from)부터 술집에 소문이 돈다.
     앤 여왕의 복수호는 실제로는 1718년이지만, 이 게임의 티치는 1685~1699년에 나오므로 그 끝 무렵인 1697년으로 정했다.
   · 게임 연표(1700년까지)에 나오지 않는 사람의 배·옛 난파선·전설의 배는 첫 난파선 소문을 들은 뒤 5년마다 하나씩 소문이 돈다
     (js/systems/shipwrecks.js W.refresh — kind 'ancient' 옛 난파선 · 'legend' 전설 · 'future' 1700년 뒤 해적의 신기루). */
(function (G) {
  'use strict';
  var ships = G.SHIPWRECKS = {};
  function wreck(id, name, type, lat, lon, reg, waters, desc, from, witness) {
    ships[id] = { id: id, name: name, type: type, lat: lat, lon: lon, reg: reg, waters: waters,
      desc: desc, from: from || 0, witness: witness };
  }
  wreck('santamaria', '산타 마리아호', 'carrack', 19.80, -72.20, 10, '이스파니올라 북쪽', '산호초에 부딪힌 기함에서 떼어 낸 판자로 라 나비다드 요새를 지었다. 물 아래에는 배 밑바닥이 남아 있다.', 1493, 'colon');
  wreck('flordelamar', '플로르 데 라 마르호', 'carrack', 4.6, 98.6, 8, '말라카 해협 서쪽 수마트라 앞바다', '말라카에서 돌아오던 포르투갈 기함이 여울에 걸렸다. 진흙 속 늑골 사이에 금그릇 하나가 끼어 있다.', 1512, 'albuquerque');
  wreck('antikythera', '안티키테라 난파선', 'galley', 35.89, 23.308, 2, '크레타 북서쪽 안티키테라섬 앞', '조각상과 청동 톱니바퀴를 실어 나르던 고대 상선의 선체가 절벽 아래 누워 있다.');
  wreck('wreck_mayflower', '메이플라워호', 'fluyt', 51.49, 1.45, 1, '템스강 하구 바깥', '대서양을 건넌 이주선의 마지막 행방은 알려지지 않았다. 이 항해담에서는 런던으로 돌아온 배의 늑골을 템스강 하구에서 건진다.', 1624, 'jones');
  wreck('wreck_sperwer', '스페르베르호', 'eastindiaman', 33.15, 126.13, 6, '제주 남서쪽 바다', '제주에서 폭풍에 부서진 네덜란드 배. 표류한 서기 하멜은 생존자들이 어디로 끌려갔는지 글로 남겼다.', 1653, 'hamel');
  wreck('wreck_esmeralda', '에스메랄다호', 'carrack', 17.55, 55.91, 4, '오만 남쪽 할라니야섬 앞', '다 가마 함대에 속했던 비센테 소드레의 배. 아라비아해의 거센 바람에 닻이 밀려 섬 앞에서 깨어졌다.', 1503, 'gama');
  wreck('wreck_santiago', '산티아고호', 'caravel', -50.16, -68.30, 10, '파타고니아 산타크루스강 하구', '마가야네스 함대가 남쪽 물길을 살피도록 먼저 보낸 작은 배. 부서진 배에서 살아나온 선원들이 육로로 소식을 전했다.', 1520, 'santiago');
  wreck('wreck_concepcion', '콘셉시온호', 'carrack', 9.52, 123.72, 8, '필리핀 보홀섬 남서쪽', '선원을 잃은 원정대가 배 세 척을 몰 수 없어 불태운 범선이다. 그을린 용골에 남은 불자국이 배를 알아보게 한다.', 1521, 'concepcion');
  wreck('wreck_queenanne', '앤 여왕의 복수호', 'frigate', 34.60, -76.65, 10, '캐롤라이나 보퍼트 앞 모래톱', '검은 수염의 기함. 썰물에 물이 빠지자 모래톱 위에 누운 선체의 검은 포문이 차례로 드러난다.', 1697, 'teach');
  wreck('wreck_adventure', '어드벤처 갤리호', 'galley', -17.00, 49.75, 3, '마다가스카르 동쪽 생트마리섬', '윌리엄 키드가 돛과 노를 함께 쓰던 배. 물이 새어 버려진 뒤에도 노를 끼우던 자리는 남았다.', 1698, 'kidd');
  wreck('wreck_royalfortune', '로열 포춘호', 'frigate', -0.62, 8.47, 3, '서아프리카 로페스곶 앞', '바솔로뮤 로버츠가 여러 기함에 물려준 이름이다. 이 항해담에서는 로페스곶 앞에서 그 이름을 새긴 선미를 찾는다.', 0, 'roberts');
  wreck('wreck_fancy', '팬시호', 'frigate', 25.12, -77.28, 10, '바하마 뉴프로비던스섬 앞', '헨리 에브리의 빠른 기함. 바하마에서 사라진 배의 넓은 선미를 보았다는 뱃사람의 이야기가 전한다.', 1696, 'every');
  wreck('wreck_whydah', '위다 갤리호', 'frigate', 41.89, -69.92, 10, '케이프코드 동쪽 모래톱', '새뮤얼 벨러미의 기함은 폭풍을 만나 모래톱에서 부서졌다. 파도에 모래가 걷히면 배 이름을 새긴 종이 보인다.', 0, 'bellamy');
  wreck('wreck_delivery', '해피 딜리버리호', 'galleon', 13.39, -16.85, 3, '서아프리카 감비아강 하구', '조지 로더의 선원들이 새 이름을 붙인 배. 이 항해담에서는 그들이 떠났던 강어귀에 선체가 돌아온다.', 0, 'lowther');
  wreck('wreck_redflag', '홍기방 기함', 'junk', 21.95, 113.72, 6, '주강 하구 남쪽', '홍기방(紅旗幫)은 붉은 깃발 아래 모인 선단이다. 안개 속에서 한때 선단을 지휘하던 정크선의 붉은 기폭이 떠오른다.', 0, 'redflag');
  wreck('wreck_wufeng', '오봉 선단 기함', 'junk', 29.87, 122.29, 6, '닝보 동쪽 저우산 군도', '오봉(五峯) 선주라 불리던 왕직의 선단에서 지휘선으로 쓰던 배. 늑골 사이에 다섯 봉우리를 그린 깃대 받침이 남았다.', 1559, 'wang');
  wreck('ark', '노아의 방주', 'carrack', 36.47, 35.80, 4, '킬리키아 이스켄데룬만 입구', '산 위에 머물렀다는 방주의 전설이 바다까지 전해졌다. 이곳 어부들의 이야기에서는 역청을 바른 선체가 잔잔한 만에 떠오른다.');
  wreck('wreck_utnapishtim', '우트나피쉬팀의 방주', 'carrack', 29.62, 48.85, 4, '페르시아만 북쪽 두 강의 하구', '길가메시에게 홍수를 이야기한 뱃사람의 방주. 갈대와 역청이 층층이 붙은 뱃전을 강물이 바다로 밀어냈다.');
  wreck('wreck_argo', '아르고호', 'galley', 39.22, 23.31, 2, '그리스 파가사이만 입구', '황금 양털을 찾아 떠났던 영웅들의 노 젓는 배. 물속에서 끌어낸 뱃머리의 참나무가 바람에 낮게 운다.');
  wreck('wreck_naglfar', '나글파르', 'carrack', 65.93, -12.98, 1, '아이슬란드 북동쪽 바다', '라그나로크에 닻을 푼다는 배. 너울이 뒤집힐 때마다 겹겹이 맞춘 희끗한 선체가 얼음 밑에 나타난다.');
  wreck('wreck_skidbladnir', '스키드블라드니르', 'galley', 60.20, 4.75, 1, '노르웨이 베르겐 서쪽', '프레이르의 배는 접으면 주머니에 들어간다고 한다. 건져 올린 나뭇조각을 펴자 노를 걸 자리가 하나씩 벌어진다.');
  wreck('wreck_mandjet', '만제트', 'galley', 31.63, 30.28, 2, '나일강 서쪽 하구 앞', '이집트 태양신이 낮 하늘을 건너던 배. 물 아래로 비낀 햇살이 뱃머리에서 선미까지 금빛 선을 긋는다.');
  wreck('wreck_mesektet', '메세크테트', 'galley', 31.67, 31.90, 2, '나일강 동쪽 하구 앞', '태양신이 밤 동안 저승을 건넌다는 배. 물이 잠잠해지면 어둠 속에 나란히 놓인 노가 모습을 드러낸다.');
  wreck('wreck_khufu', '쿠푸왕의 태양의 배', 'galley', 31.27, 29.82, 2, '알렉산드리아 북쪽 나일 삼각주 앞', '쿠푸왕의 피라미드 곁에 묻힌 삼나무 배가 전설의 물길을 따라 바다에 나타난다. 선체에는 널빤지를 밧줄로 묶던 구멍이 남았다.');
  wreck('wreck_uluburun', '울루부룬 난파선', 'carrack', 36.07, 29.68, 2, '아나톨리아 남쪽 울루부룬곶', '청동기 시대의 상선. 구리와 주석을 실었던 자리에 짐을 받치던 나뭇가지가 눌려 있다.');
  wreck('wreck_dutchman', '플라잉 더치맨', 'galleon', -35.07, 18.38, 3, '희망봉 남쪽 바다', '희망봉을 돌며 영원히 항해한다는 배. 안개가 걷히는 순간, 물속 선미에 쓰인 배 이름을 읽을 수 있다.');
  ships.wreck_sperwer.picture = 'legend-events/rv_sperwer';   // 제주 앞에서 선체가 부서진 사건 그림
  var KIND = { antikythera: 'ancient', wreck_uluburun: 'ancient', wreck_khufu: 'legend', ark: 'legend', wreck_utnapishtim: 'legend', wreck_argo: 'legend',
    wreck_naglfar: 'legend', wreck_skidbladnir: 'legend', wreck_mandjet: 'legend', wreck_mesektet: 'legend', wreck_dutchman: 'legend',
    wreck_royalfortune: 'future', wreck_whydah: 'future', wreck_delivery: 'future', wreck_redflag: 'future' };
  Object.keys(ships).forEach(function (id) { var w = ships[id]; w.kind = w.from ? 'hist' : (KIND[id] || 'legend'); });
})(window.G = window.G || {});
