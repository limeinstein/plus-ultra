/* 다 빈치의 발명품 설명. 수치는 소지품과 도감 모두 G.Leo.effectText에서 채운다. */
(function (G) {
  'use strict';
  var fx = G.Leo.effects;
  var keys = [
    fx.leo_ornithopter, fx.leo_parachute, fx.leo_diving, fx.leo_odometer,
    fx.leo_anemometer, fx.leo_hygrometer, fx.leo_screw, fx.leo_tank, fx.leo_organ,
    fx.leo_spit, fx.leo_waterwalk, fx.leo_notebook, '제독이 지니면',
    '물 위를 걷는 신발 덕분에 늪에 빠진 대원을 구했다.'
  ];
  var labels = {
    en: [
      'Land exploration and scouting · mapping and detection range for cities and discoveries +{sight}%',
      'Marching fatigue in mountains −{mountain}%', 'Flagship hull damage from regular cannon fire −{hull}%',
      'Land expedition costs −{cost}% · Sell goods unavailable locally for {sell}% more',
      'Storm damage to fleet hulls −{storm}%', 'Shelf life of perishable goods +{keep}%', 'Charting radius at sea +{chart}%',
      'Land battle · Admiral’s unit attack +{power}%', 'Land battle · Musketeer attack +{power}%',
      'Daily fatigue −{fatigue} · Always on land, and at sea on days with enough food and water',
      'Speed loss at river crossings −{river}% · Rescue party members trapped in jungle swamps',
      'Intelligence +{int} · Only the highest book bonus applies.', 'When carried by the admiral',
      'The water-walking shoes helped rescue a party member from the swamp.'
    ],
    ja: [
      '陸上探検と偵察で地図を広げ、都市や発見物を探す範囲 +{sight}%',
      '山岳での行軍疲労 −{mountain}%', '海戦で通常砲撃による旗艦の耐久低下 −{hull}%',
      '陸上探検の費用 −{cost}% · 現地で扱わない交易品の売却価格 +{sell}%',
      '嵐による艦隊の耐久低下 −{storm}%', '傷みやすい交易品の鮮度保持期間 +{keep}%', '航海中の海図作成半径 +{chart}%',
      '陸戦で提督隊の攻撃力 +{power}%', '陸戦で銃兵の攻撃力 +{power}%',
      '一日の疲労 −{fatigue} · 陸上探検中は毎日、航海中は食料と水が足りる日',
      '渡河時の速度低下 −{river}% · 密林の沼にはまった隊員を救出',
      '知力 +{int} · 本の効果は最も高い一冊のみ適用。', '提督が所持すると',
      '水上歩行の靴のおかげで沼にはまった隊員を救い出した。'
    ],
    'zh-Hans': [
      '陆地探险和侦察时，绘制地图、寻找城市和发现物的范围 +{sight}%',
      '山地行军疲劳 −{mountain}%', '海战中旗舰受普通炮击损失的耐久 −{hull}%',
      '陆地探险费用 −{cost}% · 当地不出售的贸易品卖价 +{sell}%',
      '暴风雨造成的舰队耐久损失 −{storm}%', '易腐贸易品保鲜期 +{keep}%', '航海时绘制海图的半径 +{chart}%',
      '陆战中提督队攻击力 +{power}%', '陆战中火枪兵攻击力 +{power}%',
      '每日疲劳 −{fatigue} · 陆地探险时每天生效，航海时仅在食物和水充足时生效',
      '渡河时的速度损失 −{river}% · 救出陷入丛林沼泽的队员',
      '智力 +{int} · 多本书中仅智力加成最高的一本生效。', '提督携带时',
      '多亏了水上行走鞋，救出了陷入沼泽的队员。'
    ],
    'zh-Hant': [
      '陸地探險和偵察時，繪製地圖、尋找城市和發現物的範圍 +{sight}%',
      '山地行軍疲勞 −{mountain}%', '海戰中旗艦受普通砲擊損失的耐久 −{hull}%',
      '陸地探險費用 −{cost}% · 當地不販售的貿易品賣價 +{sell}%',
      '暴風雨造成的艦隊耐久損失 −{storm}%', '易腐貿易品保鮮期 +{keep}%', '航海時繪製海圖的半徑 +{chart}%',
      '陸戰中提督隊攻擊力 +{power}%', '陸戰中火槍兵攻擊力 +{power}%',
      '每日疲勞 −{fatigue} · 陸地探險時每天生效，航海時僅在食物和水充足時生效',
      '渡河時的速度損失 −{river}% · 救出陷入叢林沼澤的隊員',
      '智力 +{int} · 多本書中僅智力加成最高的一本生效。', '提督攜帶時',
      '多虧了水上行走鞋，救出了陷入沼澤的隊員。'
    ],
    vi: [
      'Bán kính lập bản đồ và tìm thành phố, phát hiện khi thám hiểm và trinh sát trên bộ +{sight}%',
      'Mệt mỏi khi hành quân ở vùng núi −{mountain}%', 'Thiệt hại thân soái hạm do pháo kích thông thường −{hull}%',
      'Chi phí thám hiểm trên bộ −{cost}% · Giá bán hàng không có ở địa phương +{sell}%',
      'Thiệt hại thân tàu của hạm đội do bão −{storm}%', 'Thời gian giữ tươi hàng dễ hỏng +{keep}%', 'Bán kính lập hải đồ khi đi biển +{chart}%',
      'Lục chiến · Sức tấn công của đội đô đốc +{power}%', 'Lục chiến · Sức tấn công của lính súng +{power}%',
      'Mệt mỏi mỗi ngày −{fatigue} khi thám hiểm trên bộ và vào những ngày đủ thức ăn và nước trên biển',
      'Mức giảm tốc khi qua sông −{river}% · Cứu thành viên bị sa lầy trong rừng rậm',
      'Trí tuệ +{int} · Chỉ tính cuốn sách tăng trí tuệ nhiều nhất.', 'Khi đô đốc mang theo',
      'Nhờ đôi giày đi trên nước, đoàn đã cứu được người bị sa lầy.'
    ],
    es: [
      'Al explorar o reconocer por tierra, radio de cartografía y detección de ciudades y hallazgos +{sight}%',
      'Fatiga al marchar por montañas −{mountain}%', 'Daño al casco del buque insignia por cañonazos normales −{hull}%',
      'Coste de expediciones por tierra −{cost}% · Precio de venta de bienes que no se venden en la zona +{sell}%',
      'Daño a los cascos de la flota por tormentas −{storm}%', 'Frescura de bienes perecederos +{keep}% de duración', 'Radio de cartografía en el mar +{chart}%',
      'Combate terrestre · Ataque de la unidad del almirante +{power}%', 'Combate terrestre · Ataque de los mosqueteros +{power}%',
      'Fatiga diaria −{fatigue} en tierra y en los días con suficiente comida y agua en el mar',
      'Pérdida de velocidad al cruzar ríos −{river}% · Rescata a quien caiga en un pantano de la selva',
      'Inteligencia +{int} · Solo cuenta el libro con la mayor bonificación.', 'Si lo lleva el almirante',
      'Los zapatos para caminar sobre el agua permitieron rescatar a un miembro de la expedición del pantano.'
    ],
    pt: [
      'Na exploração e no reconhecimento em terra, raio de mapeamento e detecção de cidades e descobertas +{sight}%',
      'Fadiga de marcha nas montanhas −{mountain}%', 'Dano ao casco da nau capitânia por disparos comuns de canhão −{hull}%',
      'Custo de expedições terrestres −{cost}% · Preço de venda de bens indisponíveis no local +{sell}%',
      'Dano aos cascos da frota por tempestades −{storm}%', 'Prazo de conservação de bens perecíveis +{keep}%', 'Raio de mapeamento no mar +{chart}%',
      'Batalha terrestre · Ataque da unidade do almirante +{power}%', 'Batalha terrestre · Ataque dos mosqueteiros +{power}%',
      'Fadiga diária −{fatigue} em terra e nos dias com comida e água suficientes no mar',
      'Perda de velocidade ao cruzar rios −{river}% · Resgata quem cair em um pântano na selva',
      'Inteligência +{int} · Só vale o maior bônus dos livros.', 'Quando o almirante leva o item',
      'Com os sapatos para andar sobre a água, foi possível resgatar um membro da expedição do pântano.'
    ],
    de: [
      'Bei Erkundung und Aufklärung an Land +{sight}% Reichweite für Karten, Städte und Entdeckungen',
      'Marschermüdung im Gebirge −{mountain}%', 'Rumpfschaden am Flaggschiff durch normalen Kanonenbeschuss −{hull}%',
      'Kosten für Landexpeditionen −{cost}% · Verkaufspreis für vor Ort nicht erhältliche Waren +{sell}%',
      'Sturmschaden an den Rümpfen der Flotte −{storm}%', 'Haltbarkeit verderblicher Waren +{keep}%', 'Kartierungsradius auf See +{chart}%',
      'Landschlacht · Angriff der Admiralseinheit +{power}%', 'Landschlacht · Angriff der Musketiere +{power}%',
      'Tägliche Ermüdung −{fatigue} · An Land immer, auf See bei ausreichend Nahrung und Wasser',
      'Tempoverlust an Flussübergängen −{river}% · Rettet im Dschungelsumpf feststeckende Gefährten',
      'Intelligenz +{int} · Nur der höchste Buchbonus zählt.', 'Im Gepäck des Admirals',
      'Mit den Wasserlaufschuhen gelang es, ein Expeditionsmitglied aus dem Sumpf zu retten.'
    ],
    fr: [
      'Exploration et reconnaissance terrestres · Rayon de cartographie et de détection des villes et découvertes +{sight} %',
      'Fatigue de marche en montagne −{mountain} %', 'Dégâts à la coque du navire amiral dus aux tirs de canon ordinaires −{hull} %',
      'Frais des expéditions terrestres −{cost} % · Prix de revente des biens introuvables sur place +{sell} %',
      'Dégâts des tempêtes aux coques de la flotte −{storm} %', 'Durée de conservation des denrées périssables +{keep} %', 'Rayon de cartographie en mer +{chart} %',
      'Combat terrestre · Attaque de l’unité de l’amiral +{power} %', 'Combat terrestre · Attaque des mousquetaires +{power} %',
      'Fatigue quotidienne −{fatigue} à terre et les jours où les vivres et l’eau suffisent en mer',
      'Perte de vitesse en traversant les rivières −{river} % · Secourt les équipiers enlisés dans les marais de la jungle',
      'Intelligence +{int} · Seul le meilleur bonus des livres compte.', 'Dans les bagages de l’amiral',
      'Les chaussures de marche sur l’eau ont permis de sauver un membre de l’expédition enlisé dans le marais.'
    ]
  };
  Object.keys(labels).forEach(function (lang) {
    var text = {};
    keys.forEach(function (key, i) { text[key] = labels[lang][i]; });
    G.I18N.add(lang, { text: text });
  });
})(window.G = window.G || {});
