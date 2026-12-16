/* 암시장·소지품·도감의 설명과 해전에서 쓰는 문구를 함께 관리한다. */
(function (G) {
  'use strict';
  var keys = [
    '속사포', '잠수 폭탄', '예약 취소', G.ITEM.rapidgun.desc, G.ITEM.divebomb.desc,
    '잠수 폭탄은 적선에만 쓸 수 있습니다.', '재개하면 잠수 폭탄을 씁니다.',
    '적선 한 척을 고르세요. 최대 내구의 {pct}%만큼 피해를 줍니다. 해전마다 한 번 쓸 수 있습니다.'
  ];
  var labels = {
    en: ['Rapid-Fire Cannon', 'Diving Bomb', 'Cancel order',
      'While the admiral carries this, the flagship automatically fires twice at the same target per reload.',
      'Once per battle, select Diving Bomb (D) to damage one enemy ship. It is ready again next battle.',
      'The Diving Bomb only works on enemy ships.', 'The Diving Bomb will activate when you resume.',
      'Choose an enemy ship. It will take damage equal to {pct}% of its maximum durability. Once per battle.'],
    ja: ['速射砲', '潜水爆弾', '予約取消',
      '提督が持っていると、旗艦は一度の装填で同じ相手に自動で二度砲撃する。',
      '海戦ごとに一度、潜水爆弾（D）で敵船一隻の耐久を減らす。次の海戦でまた使える。',
      '潜水爆弾は敵船にのみ使えます。', '再開すると潜水爆弾を使います。',
      '敵船を一隻選んでください。最大耐久の{pct}%分のダメージを与えます。海戦ごとに一度使えます。'],
    'zh-Hans': ['速射炮', '潜水炸弹', '取消指令',
      '提督持有时，旗舰每次装填后会自动对同一目标炮击两次。',
      '每场海战可按潜水炸弹（D）降低一艘敌船的耐久。下一场海战可再次使用。',
      '潜水炸弹只能对敌船使用。', '继续战斗时将使用潜水炸弹。',
      '选择一艘敌船，造成其最大耐久{pct}%的伤害。每场海战限用一次。'],
    'zh-Hant': ['速射炮', '潛水炸彈', '取消指令',
      '提督持有時，旗艦每次裝填後會自動對同一目標砲擊兩次。',
      '每場海戰可按潛水炸彈（D）降低一艘敵船的耐久。下一場海戰可再次使用。',
      '潛水炸彈只能對敵船使用。', '繼續戰鬥時將使用潛水炸彈。',
      '選擇一艘敵船，造成其最大耐久{pct}%的傷害。每場海戰限用一次。'],
    vi: ['Pháo bắn nhanh', 'Bom lặn', 'Hủy lệnh',
      'Khi đô đốc mang theo, soái hạm tự động bắn hai lần vào cùng mục tiêu sau mỗi lần nạp.',
      'Mỗi trận hải chiến, chọn Bom lặn (D) một lần để giảm độ bền của một tàu địch. Trận sau có thể dùng lại.',
      'Bom lặn chỉ dùng được với tàu địch.', 'Bom lặn sẽ được dùng khi tiếp tục trận đấu.',
      'Chọn một tàu địch để gây sát thương bằng {pct}% độ bền tối đa của tàu đó. Mỗi trận dùng một lần.'],
    es: ['Cañón de tiro rápido', 'Bomba de inmersión', 'Cancelar orden',
      'Si el almirante lo lleva, la nave insignia dispara dos veces al mismo objetivo con cada recarga.',
      'Elige Bomba de inmersión (D) para dañar un barco enemigo una vez por batalla. Se puede usar de nuevo en la siguiente.',
      'Solo se puede usar contra barcos enemigos.', 'La bomba se activará al reanudar la batalla.',
      'Elige un barco enemigo. Sufrirá daños equivalentes al {pct}% de su resistencia máxima. Un uso por batalla.'],
    pt: ['Canhão de tiro rápido', 'Bomba submersa', 'Cancelar ordem',
      'Se o almirante o tiver, a nau capitânia dispara duas vezes contra o mesmo alvo a cada recarga.',
      'Escolhe Bomba submersa (D) para danificar um navio inimigo uma vez por batalha. Podes voltar a usá-la na batalha seguinte.',
      'Só pode ser usada contra navios inimigos.', 'A bomba será ativada ao retomar a batalha.',
      'Escolhe um navio inimigo. Sofrerá danos iguais a {pct}% da sua resistência máxima. Uma vez por batalha.'],
    de: ['Schnellfeuerkanone', 'Tauchbombe', 'Auftrag abbrechen',
      'Trägt der Admiral sie bei sich, feuert das Flaggschiff pro Ladung automatisch zweimal auf dasselbe Ziel.',
      'Wähle einmal pro Seeschlacht die Tauchbombe (D), um ein feindliches Schiff zu beschädigen. In der nächsten Schlacht ist sie wieder bereit.',
      'Nur gegen feindliche Schiffe einsetzbar.', 'Beim Fortsetzen wird die Tauchbombe eingesetzt.',
      'Wähle ein feindliches Schiff. Es erleidet Schaden in Höhe von {pct}% seiner maximalen Haltbarkeit. Einmal pro Seeschlacht.'],
    fr: ['Canon à tir rapide', 'Bombe sous-marine', 'Annuler l’ordre',
      'Si l’amiral le possède, le navire amiral tire automatiquement deux fois sur la même cible par rechargement.',
      'Une fois par bataille, choisissez Bombe sous-marine (D) pour endommager un navire ennemi. Elle sera de nouveau disponible à la prochaine bataille.',
      'Uniquement contre les navires ennemis.', 'La bombe sera activée à la reprise du combat.',
      'Choisissez un navire ennemi. Il subira des dégâts égaux à {pct}% de sa résistance maximale. Une fois par bataille.']
  };
  Object.keys(labels).forEach(function (lang) {
    var text = {};
    keys.forEach(function (key, i) { text[key] = labels[lang][i]; });
    G.I18N.add(lang, { text: text });
  });
})(window.G = window.G || {});
