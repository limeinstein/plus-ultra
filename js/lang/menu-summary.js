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
  Object.keys(labels).forEach(function (lang) {
    var text = {};
    keys.forEach(function (key, i) { text[key] = labels[lang][i]; });
    G.I18N.add(lang, { text: text });
  });
})(window.G = window.G || {});
