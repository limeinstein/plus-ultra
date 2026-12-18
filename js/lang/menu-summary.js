/* 선택 요약과 선박 비교, 메뉴 표시 설정에서 쓰는 이름. */
(function (G) {
  'use strict';
  var keys = ["선택 요약", "현재 설정", "선박 비교", "선박 상세", "최대 포문", "단축키 표시", "후방 치명타!", "적의 뒤를 잡고 쏘면 명중한 포탄이 치명타가 됩니다.", "바닷길을 찾는 중…", "바닷길을 다시 골라 주십시오.",
      "휠 확대·축소 잠금", "항해와 육상 탐험에서 휠만 잠급니다. ＋/－ 단추와 키, 두 손가락으로는 배율을 조절할 수 있습니다.", "지도 배율 · +/− 키로 조절"];
  var labels = {
    "en": ["Selection summary", "Current settings", "Compare ships", "Ship details", "Maximum gunports", "Show keyboard shortcuts", "Rear critical hit!", "Hits score critical damage when you fire from behind the enemy.", "Charting a sea route…", "Please choose the sea route again.",
      "Lock scroll wheel zoom", "Disables wheel zoom while sailing and exploring on land. You can still use the +/− buttons, keys or a two-finger pinch.", "Map zoom · +/− keys"],
    "de": ["Auswahlübersicht", "Aktuelle Einstellungen", "Schiffe vergleichen", "Schiffsdetails", "Maximale Stückpforten", "Tastenkürzel anzeigen", "Kritischer Treffer von hinten!", "Wer von hinten auf den Gegner feuert, erzielt bei jedem Treffer kritischen Schaden.", "Seeweg wird berechnet…", "Bitte wählen Sie den Seeweg erneut.",
      "Mausrad-Zoom sperren", "Sperrt auf See und an Land nur das Zoomen per Mausrad. Die Schaltflächen und Tasten +/− sowie die Zwei-Finger-Geste bleiben aktiv.", "Kartenzoom · Tasten +/−"],
    "pt": ["Resumo da seleção", "Configuração atual", "Comparar navios", "Detalhes do navio", "Máximo de portinholas", "Mostrar atalhos de teclado", "Acerto crítico por trás!", "Se disparar por trás do inimigo, cada acerto será crítico.", "A traçar a rota marítima…", "Escolha novamente a rota marítima.",
      "Bloquear zoom da roda", "Bloqueia o zoom com a roda do rato no mar e em terra. Pode usar os botões ou as teclas +/− ou juntar e afastar dois dedos.", "Zoom do mapa · teclas +/−"],
    "es": ["Resumen de selección", "Configuración actual", "Comparar barcos", "Detalles del barco", "Portas máximas", "Mostrar atajos de teclado", "¡Impacto crítico por detrás!", "Si disparas desde detrás del enemigo, cada impacto será crítico.", "Trazando la ruta marítima…", "Vuelve a elegir la ruta marítima.",
      "Bloquear zoom con rueda", "Desactiva el zoom con la rueda al navegar y explorar en tierra. Puedes usar los botones o las teclas +/−, o juntar y separar dos dedos.", "Zoom del mapa · teclas +/−"],
    "fr": ["Résumé de la sélection", "Réglages actuels", "Comparer les navires", "Détails du navire", "Sabords maximum", "Afficher les raccourcis clavier", "Coup critique par-derrière !", "Si vous tirez depuis l’arrière de l’ennemi, chaque coup au but est critique.", "Calcul de la route maritime…", "Veuillez choisir à nouveau la route maritime.",
      "Verrouiller le zoom à la molette", "En mer et à terre, seule la molette est désactivée. Les boutons et les touches +/− ainsi que le zoom à deux doigts restent actifs.", "Zoom de la carte · touches +/−"],
    "ja": ["選択内容", "現在の設定", "船を比較", "船の詳細", "最大砲門数", "ショートカットキーを表示", "背後からの会心の一撃！", "敵の背後から砲撃すると、命中した砲弾はすべて会心の一撃になります。", "航路を探しています…", "航路を選び直してください。",
      "ホイールズームをロック", "航海・陸上探検中のホイール操作による拡大・縮小だけを無効にします。＋/－ボタンやキー、2本指の操作は引き続き使えます。", "地図の倍率・＋/－キーで調節"],
    "vi": ["Tóm tắt lựa chọn", "Thiết lập hiện tại", "So sánh tàu", "Chi tiết tàu", "Số cửa pháo tối đa", "Hiện phím tắt", "Chí mạng từ phía sau!", "Khi bắn từ phía sau địch, mỗi phát trúng đều gây sát thương chí mạng.", "Đang tìm đường biển…", "Hãy chọn lại đường biển.",
      "Khóa thu phóng bằng con lăn", "Chỉ khóa con lăn khi đi biển và khám phá trên bộ. Bạn vẫn có thể dùng nút hoặc phím +/− hay chụm và mở hai ngón tay.", "Thu phóng bản đồ · phím +/−"],
    "zh-Hans": ["选择摘要", "当前设置", "船只比较", "船只详情", "最大炮门数", "显示快捷键", "背后暴击！", "从敌方后方开炮时，命中的炮弹必定暴击。", "正在寻找航线…", "请重新选择航线。",
      "锁定滚轮缩放", "航海和陆地探险时仅禁用鼠标滚轮缩放。仍可使用＋/－按钮、按键或双指手势缩放。", "地图缩放 · 用＋/－键调节"],
    "zh-Hant": ["選擇摘要", "目前設定", "船隻比較", "船隻詳情", "最大砲門數", "顯示快速鍵", "背後暴擊！", "從敵方後方開砲時，命中的砲彈必定暴擊。", "正在尋找航線…", "請重新選擇航線。",
      "鎖定滾輪縮放", "航海和陸地探險時僅停用滑鼠滾輪縮放。仍可使用＋/－按鈕、按鍵或雙指手勢縮放。", "地圖縮放 · 用＋/－鍵調節"]
  };
  // 수첩의 동료 초상과 서유기 뒷이야기의 장면 이름·거리 소문.
  var extraKeys = ["동료 성장 초상", "동해 — 용왕의 바다", "낚싯줄에 걸린 쇠기둥", "롱기누스의 창", "바다 밑의 물건", "여의봉", "동해 한가운데 물빛이 유난히 검푸른 데가 있대요. 밤이면 바다 밑에서 쇠가 우는 소리가 난다나요. 금테 쓴 아가씨가 지나가면 더 크게 운대요!", "동해 한가운데 물빛이 유난히 검푸른 데가 있다더군. 밤이면 바다 밑에서 쇠가 우는 소리가 난다지. 낚싯줄을 깊이 드리우면 묵직한 게 걸린다던가."];
  var extra = {
    "en": ["Companion portraits by age", "East Sea — Realm of the Dragon King", "An iron pillar on the line", "Spear of Longinus", "Object on the seabed", "Ruyi Jingu Bang", "They say there’s a midnight-blue patch in the middle of the East Sea. At night, iron rings in the depths. It rings louder when a girl in a golden circlet passes by!", "There’s a spot in the East Sea where the water runs dark. At night you can hear iron ringing below. Cast a line deep enough and you might hook something heavy."],
    "de": ["Gefährten im Lauf der Jahre", "Ostmeer — Reich des Drachenkönigs", "Eine Eisensäule an der Angel", "Lanze des Longinus", "Fund am Meeresgrund", "Goldreifstab", "Mitten im Ostmeer soll das Wasser fast schwarz sein. Nachts klingt Eisen aus der Tiefe. Wenn ein Mädchen mit goldenem Stirnreif vorbeikommt, wird es lauter!", "An einer Stelle im Ostmeer ist das Wasser tiefblau. Nachts hört man dort Eisen klingen. Wer die Leine tief genug senkt, könnte etwas Schweres an den Haken bekommen."],
    "pt": ["Retratos dos companheiros por idade", "Mar do Leste — Reino do Rei Dragão", "Um pilar de ferro no anzol", "Lança de Longino", "Objeto no fundo do mar", "Bastão de Aros Dourados", "Dizem que há uma mancha azul-escura no meio do Mar do Leste. À noite, ouve-se ferro a ressoar nas profundezas. O som aumenta quando passa uma jovem com um aro dourado na testa!", "Há um ponto do Mar do Leste onde a água é quase negra. À noite, ouve-se ferro a ressoar lá em baixo. Se baixar bem a linha, talvez pesque algo pesado."],
    "es": ["Retratos de los compañeros por edad", "Mar del Este — Reino del Rey Dragón", "Un pilar de hierro en el anzuelo", "Lanza de Longinos", "Objeto del fondo marino", "Bastón de los Aros Dorados", "Dicen que hay una mancha azul oscuro en medio del Mar del Este. De noche resuena el hierro en las profundidades. ¡Suena más fuerte cuando pasa una joven con una diadema dorada!", "Hay un lugar del Mar del Este donde el agua es casi negra. Por la noche se oye resonar el hierro en el fondo. Si largas bastante sedal, tal vez pesques algo pesado."],
    "fr": ["Portraits des compagnons au fil des ans", "Mer de l’Est — Domaine du Roi Dragon", "Un pilier de fer à l’hameçon", "Lance de Longin", "Objet au fond de la mer", "Bâton aux anneaux d’or", "On dit qu’au milieu de la mer de l’Est, l’eau est d’un bleu presque noir. La nuit, le fer résonne dans les profondeurs. Le son redouble quand passe une jeune fille au bandeau d’or !", "Il y a un endroit en mer de l’Est où l’eau est très sombre. La nuit, le fer résonne au fond. Si vous laissez filer la ligne assez bas, vous remonterez peut-être quelque chose de lourd."],
    "ja": ["仲間の成長の記録", "東海 — 竜王の海", "釣り糸にかかった鉄の柱", "ロンギヌスの槍", "海底の品", "如意棒", "東海の真ん中に、海の色がひときわ黒ずんだ藍色の場所があるんだって。夜になると海の底で鉄が鳴るんだとか。金の輪を頭につけた娘さんが通ると、もっと大きく鳴るんだって！", "東海の沖に、ひときわ深い藍色の海があるそうだ。夜になると深い所で鉄が鳴るという。釣り糸を深く垂らせば、何か重いものがかかるかもしれん。"],
    "vi": ["Chân dung đồng đội theo tuổi", "Biển Đông — Vùng biển của Long Vương", "Cột sắt mắc câu", "Ngọn giáo Longinus", "Vật dưới đáy biển", "Gậy Như Ý", "Nghe nói giữa Biển Đông có một vùng nước xanh thẫm. Đêm đến, tiếng sắt ngân lên từ dưới sâu. Khi cô gái đeo vòng vàng trên đầu đi qua, tiếng ngân còn vang hơn nữa!", "Giữa Biển Đông có một vùng nước xanh gần như đen. Ban đêm người ta nghe thấy tiếng sắt ngân dưới đáy. Nếu thả câu thật sâu, có khi sẽ mắc phải vật gì nặng lắm."],
    "zh-Hans": ["同伴成长画像", "东海 — 龙王之海", "钓线上的铁柱", "朗基努斯之枪", "海底之物", "如意金箍棒", "听说东海中央有一片海水蓝得发黑。夜里，海底深处会传出金铁鸣响。头戴金箍的姑娘经过时，响声还会更大呢！", "听说东海深处有一片海水格外幽暗。每到夜里，水底就有金铁鸣响。把钓线放深些，说不定能钓起什么沉甸甸的东西。"],
    "zh-Hant": ["同伴成長畫像", "東海 — 龍王之海", "釣線上的鐵柱", "朗基努斯之槍", "海底之物", "如意金箍棒", "聽說東海中央有一片海水藍得發黑。夜裡，海底深處會傳出金鐵鳴響。頭戴金箍的姑娘經過時，響聲還會更大呢！", "聽說東海深處有一片海水格外幽暗。每到夜裡，水底就有金鐵鳴響。把釣線放深些，說不定能釣起什麼沉甸甸的東西。"]
  };
  // 술집에서 고르는 두 갈래와 항구로 옮긴 난파선 소문.
  var cityKeys = ['술을 주문한다', '포커를 권한다', '7포커를 권한다', '5포커를 권한다', '난파선 소문'];
  var city = {
    en: ['Order Drinks', 'Offer a Game of Poker', 'Seven-Card Stud', 'Five-Card Draw', 'Wreck Rumors'],
    de: ['Getränke bestellen', 'Poker vorschlagen', 'Seven Card Stud', 'Five Card Draw', 'Wrackgerüchte'],
    pt: ['Pedir bebidas', 'Propor póquer', 'Stud de 7 cartas', 'Póquer de 5 cartas', 'Rumores de naufrágios'],
    es: ['Pedir bebidas', 'Proponer póquer', 'Stud de 7 cartas', 'Póquer de 5 cartas', 'Rumores de naufragios'],
    fr: ['Commander à boire', 'Proposer un poker', 'Stud à 7 cartes', 'Poker fermé à 5 cartes', 'Rumeurs d’épaves'],
    ja: ['酒を注文する', 'ポーカーに誘う', 'セブンカード・スタッド', 'ファイブカード・ドロー', '難破船の噂'],
    vi: ['Gọi đồ uống', 'Rủ chơi poker', 'Poker Stud 7 lá', 'Poker đổi 5 lá', 'Tin đồn tàu đắm'],
    'zh-Hans': ['点酒', '邀请玩扑克', '七张梭哈', '五张换牌扑克', '沉船传闻'],
    'zh-Hant': ['點酒', '邀請玩撲克', '七張梭哈', '五張換牌撲克', '沉船傳聞']
  };
  // 이야기 수첩에서 직접 만난 사람과 후대에 전해진 기록을 나눠 표시한다.
  var crossingKeys = ['항해 중의 만남', '후대에 전해진 기록', '안 읽음', '가족을 위한 사본', '몸값을 모은 서른한 집',
    '항해 일지', '돌섬의 쪽지', '마당섬의 노래', '지도에 적힌 장단', '카디스의 영수증', '리스본 부두', '카이로 나루', '사카이 부두'];
  var crossings = {
    en: ['Encounters at sea and ashore', 'Records passed down', 'Unread', 'A Copy for the Families', 'The Thirty-One Households That Raised the Ransom',
      'Voyage log', 'Note from the rocky isle', 'Madang Island song', 'Rhythm on the map', 'Receipt from Cádiz', 'Lisbon docks', 'Cairo landing', 'Sakai docks'],
    de: ['Begegnungen auf Reisen', 'Überlieferte Aufzeichnungen', 'Ungelesen', 'Eine Abschrift für die Familien', 'Die 31 Familien, die das Lösegeld aufbrachten',
      'Logbuch', 'Zettel von der Felseninsel', 'Lied der Insel Madang', 'Rhythmus auf der Karte', 'Quittung aus Cádiz', 'Kai von Lissabon', 'Anleger in Kairo', 'Kai von Sakai'],
    pt: ['Encontros na viagem', 'Registos passados de geração em geração', 'Por ler', 'Uma cópia para as famílias', 'As 31 famílias que juntaram o resgate',
      'Diário de bordo', 'Bilhete da ilha rochosa', 'Canção da ilha Madang', 'Ritmo no mapa', 'Recibo de Cádis', 'Cais de Lisboa', 'Cais do Cairo', 'Cais de Sakai'],
    es: ['Encuentros durante la travesía', 'Relatos y documentos heredados', 'Sin leer', 'Una copia para las familias', 'Las 31 familias que reunieron el rescate',
      'Diario de viaje', 'Nota del islote rocoso', 'Canción de la isla Madang', 'Ritmo en el mapa', 'Recibo de Cádiz', 'Muelle de Lisboa', 'Embarcadero de El Cairo', 'Muelle de Sakai'],
    fr: ['Rencontres en voyage', 'Récits et documents transmis', 'Non lu', 'Une copie pour les familles', 'Les 31 familles qui ont réuni la rançon',
      'Journal de bord', 'Billet de l’îlot rocheux', 'Chant de l’île Madang', 'Rythme noté sur la carte', 'Reçu de Cadix', 'Quai de Lisbonne', 'Embarcadère du Caire', 'Quai de Sakai'],
    ja: ['航海中の出会い', '後世に伝わった記録', '未読', '家族のための写し', '身代金を集めた三十一軒',
      '航海日誌', '岩島の書き置き', 'マダン島の歌', '地図に記した拍子', 'カディスの領収書', 'リスボンの埠頭', 'カイロの船着き場', '堺の埠頭'],
    vi: ['Gặp gỡ trên hành trình', 'Ghi chép truyền lại cho đời sau', 'Chưa đọc', 'Bản sao cho các gia đình', '31 gia đình góp tiền chuộc',
      'Nhật ký hải trình', 'Mảnh giấy trên đảo đá', 'Bài hát đảo Madang', 'Nhịp điệu trên bản đồ', 'Biên lai từ Cádiz', 'Bến tàu Lisbon', 'Bến đò Cairo', 'Bến tàu Sakai'],
    'zh-Hans': ['航行中的相遇', '流传后世的记录', '未读', '留给家人的副本', '凑齐赎金的三十一户人家',
      '航海日志', '岩岛的字条', '庭院岛之歌', '地图上记下的节拍', '加的斯的收据', '里斯本码头', '开罗渡口', '堺港码头'],
    'zh-Hant': ['航行中的相遇', '流傳後世的記錄', '未讀', '留給家人的副本', '湊齊贖金的三十一戶人家',
      '航海日誌', '巖島的字條', '庭院島之歌', '地圖上記下的節拍', '加的斯的收據', '里斯本碼頭', '開羅渡口', '堺港碼頭']
  };
  Object.keys(labels).forEach(function (lang) {
    var text = {};
    keys.forEach(function (key, i) { text[key] = labels[lang][i]; });
    if (extra[lang]) extraKeys.forEach(function (key, i) { text[key] = extra[lang][i]; });
    if (city[lang]) cityKeys.forEach(function (key, i) { text[key] = city[lang][i]; });
    if (crossings[lang]) crossingKeys.forEach(function (key, i) { text[key] = crossings[lang][i]; });
    G.I18N.add(lang, { text: text });
  });
})(window.G = window.G || {});
