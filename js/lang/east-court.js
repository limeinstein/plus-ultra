/* 궁정의 승급 안내와 수첩, 도감에서 쓰는 이름. 위소 백호(百戶)는 동물 백호(白虎)와 구별한다. */
(function (G) {
  'use strict';
  var keys = ['위소 백호', '위소 천호', '위소 지휘사', '기도위', '경거도위',
    '종오위하', '정오위하', '종사위하', '청나라', '대월 황제', '탕롱 왕궁', '명·청',
    '명나라', '남작', '자작', '백작', '후작'];
  var labels = {
    en: ['Garrison Centurion', 'Garrison Chiliarch', 'Garrison Commander', 'Cavalry Commandant', 'Light Chariot Commandant',
      'Junior Fifth Rank, Lower Grade', 'Senior Fifth Rank, Lower Grade', 'Junior Fourth Rank, Lower Grade', 'Qing China', 'Emperor of Đại Việt', 'Thăng Long Palace', 'Ming and Qing',
      'Ming China', 'Baron', 'Viscount', 'Count', 'Marquis'],
    ja: ['衛所の百戸', '衛所の千戸', '衛所の指揮使', '騎都尉', '軽車都尉',
      '従五位下', '正五位下', '従四位下', '清', '大越皇帝', '昇龍王宮', '明・清', '明', '男爵', '子爵', '伯爵', '侯爵'],
    'zh-Hans': ['卫所百户', '卫所千户', '卫所指挥使', '骑都尉', '轻车都尉',
      '从五位下', '正五位下', '从四位下', '清朝', '大越皇帝', '升龙王宫', '明清', '明朝', '男爵', '子爵', '伯爵', '侯爵'],
    'zh-Hant': ['衛所百戶', '衛所千戶', '衛所指揮使', '騎都尉', '輕車都尉',
      '從五位下', '正五位下', '從四位下', '清朝', '大越皇帝', '昇龍王宮', '明清', '明朝', '男爵', '子爵', '伯爵', '侯爵'],
    vi: ['Bách hộ', 'Thiên hộ', 'Chỉ huy sứ', 'Kỵ đô úy', 'Khinh xa đô úy',
      'Tòng ngũ vị hạ', 'Chính ngũ vị hạ', 'Tòng tứ vị hạ', 'Nhà Thanh', 'Hoàng đế Đại Việt', 'Hoàng cung Thăng Long', 'Minh và Thanh',
      'Nhà Minh', 'Nam tước', 'Tử tước', 'Bá tước', 'Hầu tước'],
    es: ['Centurión de guarnición', 'Quiliarca de guarnición', 'Comandante de guarnición', 'Comandante de caballería', 'Comandante de carros ligeros',
      'Quinto rango menor inferior', 'Quinto rango mayor inferior', 'Cuarto rango menor inferior', 'China Qing', 'Emperador de Đại Việt', 'Palacio de Thăng Long', 'Ming y Qing',
      'China Ming', 'Barón', 'Vizconde', 'Conde', 'Marqués'],
    pt: ['Centurião da guarnição', 'Quiliarca da guarnição', 'Comandante da guarnição', 'Comandante de cavalaria', 'Comandante de carros leves',
      'Quinto grau júnior inferior', 'Quinto grau sênior inferior', 'Quarto grau júnior inferior', 'China Qing', 'Imperador de Đại Việt', 'Palácio de Thăng Long', 'Ming e Qing',
      'China Ming', 'Barão', 'Visconde', 'Conde', 'Marquês'],
    de: ['Hundertschaftsführer', 'Tausendschaftsführer', 'Garnisonskommandant', 'Reiterkommandant', 'Kommandant der leichten Wagen',
      'Unterer 5. Nebenrang', 'Unterer 5. Hauptrang', 'Unterer 4. Nebenrang', 'Qing-China', 'Kaiser von Đại Việt', 'Palast von Thăng Long', 'Ming und Qing',
      'Ming-China', 'Baron', 'Vizegraf', 'Graf', 'Marquis'],
    fr: ['Centurion de garnison', 'Chiliarque de garnison', 'Commandant de garnison', 'Commandant de cavalerie', 'Commandant des chars légers',
      'Cinquième rang junior inférieur', 'Cinquième rang senior inférieur', 'Quatrième rang junior inférieur', 'Chine des Qing', 'Empereur du Đại Việt', 'Palais de Thăng Long', 'Ming et Qing',
      'Chine des Ming', 'Baron', 'Vicomte', 'Comte', 'Marquis']
  };
  Object.keys(labels).forEach(function (lang) {
    var names = {};
    keys.forEach(function (key, i) { names[key] = labels[lang][i]; });
    G.I18N.add(lang, { name: names, text: names });
  });
})(window.G = window.G || {});
