/* 발견 이야기의 배역 교정. 원고를 다시 뽑아도 적용되도록 생성 자료 뒤에서 읽는다.
   갈래의 key는 옛 항해 일지가 기억하는 값이므로 화자와 대사만 정리한다. */
(function (G) {
  'use strict';
  var stories = G.DISC_STORIES, names = G.DISC_STORY_ACTORS;
  // 고정 명부에서 설명만으로는 배역을 찾지 못한 짐꾼, 검객, 약방의 선의와 이야기꾼.
  G.DISC_CAST_ROLE = {
    cncrew_fan_yong: '헬창', xy_yukino: '여전사', jpcrew_shiori: '똑순이', w_gowdie: '엉뚱녀'
  };
  Object.assign(names, {
    가르시아데오르타: ['garcia'], 프란치스코사비에르: ['xavier'], 쓰카하라보쿠덴: ['bokuden'],
    나코다: ['nakoda'], 아길라르: ['aguilar'], 몬테이루: ['monteiro']
  });

  // 한 줄에 붙어 있던 문답은 말한 사람마다 한 줄로 나눈다. 옛 번역도 화자별로 나눈다.
  var en = {}, nakoda = '이 바다 사람들과 나는 같은 바람을 타오. 나라는 다르나 돛은 같소.';
  function speech(who, ko, translation) { en[ko] = translation; return [who, ko]; }
  function fix(id, key, lines) {
    var a = stories[id].related.find(function (r) { return r.key.indexOf(key) === 0; });
    a.lines = lines;
  }
  ['tiantan', 'taishan'].forEach(function (id) {
    var a = stories[id].related.find(function (r) { return r.key.indexOf(':inline:유비·') >= 0; });
    a.actors = a.actors[0].split('·');
    a.together = true;   // 군사와 주군, 형과 아우가 서로를 부르는 문답
  });
  ['maldives', 'folk_bajau'].forEach(function (id) {
    var a = stories[id].related.find(function (r) { return r.key.indexOf('table:나코다 이스마일') === 0; });
    a.lines[0] = speech('나코다 이스마일', nakoda, 'The people of these waters and I sail on the same wind. Our countries differ, but the sails are the same.');
  });
  ['moctezuma', 'sunstone', 'aztec'].forEach(function (id) {
    var a = stories[id].related.find(function (r) { return r.key.indexOf('table:헤로니모 데 아길라르') === 0; });
    a.lines[1] = speech('헤로니모 데 아길라르', '나는 마야 마을에 팔 년 갇혀 있었소. 그 말을 배운 덕에 살았지. 이 도시를 보며 그 마을 사람들 생각을 하오.',
      'I was held in a Maya village for eight years. I learned the language and it kept me alive. This city makes me think of the people of that village.');
  });
  fix('ds_675', '675:inline:헤로니모', [
    speech('헤로니모 데 아길라르', '여기서 대장이 배를 다 가라앉혔소. 돌아갈 길을 없앴지.', 'The captain sank all the ships here. He closed off the way home.'),
    speech('말린체', '나는 그날 그 해안에 서 있었어요. 배가 가라앉는 걸 봤죠. 그날부터 내 나라의 끝이 시작됐어요.',
      'I stood on that shore and watched the ships go down. That day was the beginning of the end for my people.')
  ]);
  fix('ds_462', '462:inline:튀코', [
    speech('튀코 브라헤', '나는 이 도시에서 죽었소. 이 시계 소리를 들으며.', 'I died in this city with that clock in my ears.'),
    speech('케플러', '스승님의 기록으로 행성이 타원으로 돈다는 걸 알아냈소. 이 시계는 원으로 돌지만, 용서해 줍시다.',
      'My teacher’s records showed me that the planets move in ellipses. This clock moves in circles, but let us forgive it.')
  ]);
  // 합창에서 이미 들었다면 기존 consumes 기록이 재방문 대사를 막는다.
  ['908', '909'].forEach(function (key) {
    var id = 'ds_' + key, ch = stories[id].scenarios[0].chorus;
    fix(id, 'jina:' + key, [['지나', ch.cast.find(function (c) { return c.actor === '지나'; }).text]]);
  });
  ['ds_608', 'ds_624'].forEach(function (id) {
    stories[id].related.forEach(function (a) { if (a.key.indexOf('table:') === 0) a.onReturn = true; });
  });
  if (G.I18N) {
    G.I18N.add('en', { text: en });
    function translate(lang, t) { var text = {}; text[nakoda] = t; G.I18N.add(lang, { text: text }); }
    translate('ja', 'この海の人々と私は同じ風に乗ります。国は違えど、帆は同じです。');
    translate('zh-Hans', '我和这片海上的人乘的是同一阵风。国度不同，帆却一样。');
    translate('zh-Hant', '我和這片海上的人乘的是同一陣風。國度不同，帆卻一樣。');
  }
})(window.G = window.G || {});
