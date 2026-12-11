/* 조선의 두 모항에서 출발하는 항로. GIF 제작기와 게임의 항로 명성이 같은 경유점을 쓴다. */
(function (G) {
  'use strict';
  var J = G.JoseonRoutes = {};
  var eastChinaSea = [[126.3, 33.8], [125.6, 33], [123.4, 28.8]];
  var taiwanStrait = eastChinaSea.concat([[120.25, 25.3], [119, 23.3]]);
  var southChinaSea = taiwanStrait.concat([[116, 18], [110, 9], [105, 3], [104.4, 1.25], [103.6, 1.16]]);
  var malacca = southChinaSea.concat([[102.5, 1.85], [101.3, 2.6]]);
  var indianOcean = malacca.concat([[100.5, 3.4], [99.6, 4.5], [98.5, 5.35], [96, 6.4], [92, 6.5], [85, 5.3], [80, 5.5]]);
  var cape = indianOcean.concat([[71, 0], [57, -17], [50, -29], [33, -35], [22, -35.5], [19.5, -35.2]]);
  var pacific = [[128.5, 33.6], [128.4, 30.2], [130.4, 29.4], [139, 29]];
  var southPacific = pacific.concat([[162, 18], [-176, 1], [-144, -22], [-106, -43], [-77, -52]]);
  var magellan = [[-75, -52.7], [-74, -53.2], [-73.4, -53.1], [-72.4, -53.55], [-71.3, -53.9], [-70.6, -53.4]];
  var drake = southPacific.concat([[-74, -56.5], [-69.5, -57.5], [-66, -57]]);
  var spice = eastChinaSea.concat([[126, 23], [129, 16], [128, 9], [127, 4], [127.4, 0.95]]);
  var homeward = southPacific.slice().reverse();
  var southernAtlantic = [[-6, -37], [-35, -42], [-57, -49], [-66, -52.4], [-68.4, -52.6], [-69.4, -52.55], [-70.6, -53.4]];
  var courses = {
    zipang: [[128.5, 33.6], [129.2, 33.1], [129.3, 32.45], [129.8, 32.35], [130.139, 32.6414]],
    china: taiwanStrait.concat([[116, 22.4], [114.3893, 22.4]]),
    malacca: malacca, spiceis: spice,
    indiaroute: indianOcean.concat([[77.4, 6.9], [75.7, 9], [75.5, 11.2]]),
    capegood: cape.concat([[19.5, -34.6]]),
    westroute: cape.concat([[16, -35.8], [3, -24], [-18, -8], [-44, 9], [-60, 16], [-68, 17], [-70, 18.5]]),
    newstrait: southPacific.concat(magellan),
    endstrait: drake, antarctic: drake.concat([[-62, -61], [-60, -64.5]]),
    northstrait: pacific.concat([[151, 41], [162, 51], [174, 54], [-178, 55], [-172, 61], [-168.4, 65.6], [-169, 66]]),
    australia: spice.concat([[126.6, 0.5], [126.6, -1.6], [128, -4.5], [129, -8], [130.3432, -12.7713]]),
    kupe: pacific.concat([[158, 9], [173, -1], [-171, -7], [-160, -9]]),
    kumari: indianOcean.concat([[77.5, 3.5]]),
    lemuria: indianOcean.concat([[77.5, 3.5], [73, 0], [66, -8]]),
    circum: cape.concat(southernAtlantic, magellan.slice(0, -1).reverse(), homeward)
  };
  // 옛 일지도 이야기와 최초 국적으로 같은 모항을 고른다. 현재 정박지나 귀화한 국적은 쓰지 않는다.
  J.home = function (s) {
    if (!s || !s.player) return null;
    if (s.song) return G.SONG.home;
    if (!s.originNation && G.CITY_DATA[s.player.home]) {
      if (s.player.home === G.SONG.home) return G.SONG.home;
      return G.subRegion(G.CITY_DATA[s.player.home]) === '조선' ? G.NATIONS.KR.home : null;
    }
    if ((s.originNation || s.player.nation) === 'KR') return G.NATIONS.KR.home;
    return null;
  };
  J.has = function (id) { return Object.prototype.hasOwnProperty.call(courses, id); };
  J.points = function (home, id) {
    var dock = G.CITY_DATA[home].dock, start = [[dock[1], dock[0]]];
    var westCoast = home === G.NATIONS.KR.home;
    var south = westCoast ? [[125.8, 36.6], [125.5, 34.4], [126, 33.8]] : [[128.45, 34.4]];
    var path = start.concat(south, courses[id]);
    return id === 'circum' ? path.concat(south.slice().reverse(), start) : path;
  };

  J.hints = {
    zipang: '남해에서 쓰시마를 지나 규슈 북서쪽 포구로 건너간 배들이 은을 싣고 돌아온다고 한다.',
    china: '황해를 내려가 명나라 연안을 따라 남쪽으로 가면, 주강 어귀에서 광둥의 비단배를 만난다고 한다.',
    malacca: '남중국해를 내려가 말레이반도의 남쪽 끝을 돌아보자. 수마트라와 반도 사이로 인도 상선들이 드나든다.',
    spiceis: '류큐 남쪽에서 필리핀 동쪽 바다를 따라 내려가면, 적도 가까이 정향 향기가 풍기는 섬들이 있다고 한다.',
    indiaroute: '말라카에서 벵골만을 건너 실론 남쪽을 돌면 인도 서해안이다. 캘리컷 앞바다에서 후추를 실은 배들이 모인다고 한다.',
    capegood: '인도양을 남서쪽으로 건너 아프리카 동쪽 해안을 따라가면, 거센 바람 속에서 해안이 서쪽으로 꺾이는 큰 곶이 있다고 한다.',
    westroute: '아프리카 남단을 돌아 대서양으로 나가 보자. 북서쪽으로 대양을 건너면 따뜻한 카리브해의 섬들에 닿는다고 한다.',
    newstrait: '규슈 남쪽에서 태평양을 건너 남아메리카 서해안을 따라 남쪽으로 내려가면, 대서양으로 통하는 좁은 물목이 있다고 한다.',
    endstrait: '남아메리카 남단의 해협 바깥으로 돌아 나간 배가 더 남쪽의 거친 바다를 보았다고 한다.',
    northstrait: '일본 동쪽으로 나가 북태평양의 섬들을 따라 북상하면 두 대륙 사이에 얼음이 떠다니는 물목이 있다고 한다.',
    antarctic: '남아메리카 땅끝을 지나 남쪽으로 더 내려가면 수평선 가득 얼음 절벽이 솟아 있다고 한다.',
    australia: '향료제도에서 남쪽으로 섬들을 지나면 붉은 땅이 펼쳐진 긴 해안에 닿는다고 한다.',
    circum: '말라카와 아프리카 남단을 돌아 대서양을 건너고, 남아메리카 해협에서 태평양을 가로지르면 조선의 모항으로 돌아올 수 있다.'
  };
  // 앞 항로가 알려지면 조선 항구의 술집과 후원자가 다음 항로를 이야기한다.
  J.leads = [
    { disc: 'zipang', after: [], line: '쓰시마를 오가는 사공이 들려준 이야기일세.' },
    { disc: 'china', after: [], line: '명나라에 다녀온 역관이 남쪽 포구 이야기를 하더군.' },
    { disc: 'malacca', after: ['china'], line: '광둥 상인들이 남쪽 물길을 일러 주었네.' },
    { disc: 'spiceis', after: ['malacca'], line: '해협에서 만난 상인이 정향 가지를 보여 주더군.' },
    { disc: 'indiaroute', after: ['malacca'], line: '서쪽에서 들어온 후추 배의 고향을 아는가?' },
    { disc: 'capegood', after: ['indiaroute'], line: '인도 뱃사람들이 바다 건너 큰 곶 이야기를 한다네.' },
    { disc: 'westroute', after: ['capegood'], line: '그 곶에서 더 멀리 떠난 배의 소식이 왔네.' },
    { disc: 'northstrait', after: ['zipang'], line: '북쪽 섬을 떠도는 고깃배에서 들은 이야기일세.' },
    { disc: 'newstrait', after: ['zipang'], line: '규슈 앞바다에서 동쪽 큰 바다의 해도를 보았다네.' },
    { disc: 'endstrait', after: ['newstrait'], line: '해협 바깥 바람을 맞아 본 선원의 말일세.' },
    { disc: 'antarctic', after: ['endstrait'], line: '남쪽에서 돌아온 배의 돛줄에 얼음이 맺혔다더군.' },
    { disc: 'australia', after: ['spiceis'], line: '정향을 싣고 온 선장이 남쪽 땅을 보았다더군.' }
  ];

  // 개척 수첩에도 같은 순서로 싣는다. 나라별로 달라지는 것은 소문의 길이며 발견 실적은 직접 쌓는다.
  J.frontiers = function () {
    var order = [
      ['china', 'home', null], ['japan', 'home', null],
      ['pacific', 'east', 'zipang'], ['magellan', 'east', 'zipang'], ['peru', 'east', null],
      ['malacca', 'west', 'china'], ['spice', 'west', 'malacca'], ['austral', 'west', 'spiceis'],
      ['india', 'west', 'malacca'], ['inner', 'west', 'china'], ['levant', 'west', 'indiaroute'],
      ['eafrica', 'west', 'indiaroute'], ['cape', 'west', 'indiaroute'], ['guinea', 'west', 'capegood'],
      ['europe', 'west', 'capegood'], ['north', 'west', 'capegood'], ['west', 'west', 'capegood'],
      ['brazil', 'west', 'westroute'], ['mexico', 'west', 'westroute']
    ];
    var steps = order.map(function (row) {
      var f = Object.create(G.FRONTIER[row[0]]);
      f.road = row[1]; f.pre = row[2] ? [row[2]] : null;
      if (f.road === 'home') f.gate = null;
      return f;
    });
    return steps.concat(G.FRONTIERS.filter(function (f) { return !steps.some(function (s) { return s.id === f.id; }); }));
  };
})(window.G = window.G || {});
