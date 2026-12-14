/* 선택 요약과 선박 비교, 메뉴 표시 설정에서 쓰는 이름. */
(function (G) {
  'use strict';
  var keys = ["선택 요약", "현재 설정", "선박 비교", "선박 상세", "최대 포문", "단축키 표시", "후방 치명타!", "적의 뒤를 잡고 쏘면 명중한 포탄이 치명타가 됩니다.", "바닷길을 찾는 중…", "바닷길을 다시 골라 주십시오."];
  var labels = {
    "en": ["Selection summary", "Current settings", "Compare ships", "Ship details", "Maximum gunports", "Show keyboard shortcuts", "Rear critical hit!", "Hits score critical damage when you fire from behind the enemy.", "Charting a sea route…", "Please choose the sea route again."],
    "de": ["Auswahlübersicht", "Aktuelle Einstellungen", "Schiffe vergleichen", "Schiffsdetails", "Maximale Stückpforten", "Tastenkürzel anzeigen", "Kritischer Treffer von hinten!", "Wer von hinten auf den Gegner feuert, erzielt bei jedem Treffer kritischen Schaden.", "Seeweg wird berechnet…", "Bitte wählen Sie den Seeweg erneut."],
    "pt": ["Resumo da seleção", "Configuração atual", "Comparar navios", "Detalhes do navio", "Máximo de portinholas", "Mostrar atalhos de teclado", "Acerto crítico por trás!", "Se disparar por trás do inimigo, cada acerto será crítico.", "A traçar a rota marítima…", "Escolha novamente a rota marítima."],
    "es": ["Resumen de selección", "Configuración actual", "Comparar barcos", "Detalles del barco", "Portas máximas", "Mostrar atajos de teclado", "¡Impacto crítico por detrás!", "Si disparas desde detrás del enemigo, cada impacto será crítico.", "Trazando la ruta marítima…", "Vuelve a elegir la ruta marítima."],
    "fr": ["Résumé de la sélection", "Réglages actuels", "Comparer les navires", "Détails du navire", "Sabords maximum", "Afficher les raccourcis clavier", "Coup critique par-derrière !", "Si vous tirez depuis l’arrière de l’ennemi, chaque coup au but est critique.", "Calcul de la route maritime…", "Veuillez choisir à nouveau la route maritime."],
    "ja": ["選択内容", "現在の設定", "船を比較", "船の詳細", "最大砲門数", "ショートカットキーを表示", "背後からの会心の一撃！", "敵の背後から砲撃すると、命中した砲弾はすべて会心の一撃になります。", "航路を探しています…", "航路を選び直してください。"],
    "vi": ["Tóm tắt lựa chọn", "Thiết lập hiện tại", "So sánh tàu", "Chi tiết tàu", "Số cửa pháo tối đa", "Hiện phím tắt", "Chí mạng từ phía sau!", "Khi bắn từ phía sau địch, mỗi phát trúng đều gây sát thương chí mạng.", "Đang tìm đường biển…", "Hãy chọn lại đường biển."],
    "zh-Hans": ["选择摘要", "当前设置", "船只比较", "船只详情", "最大炮门数", "显示快捷键", "背后暴击！", "从敌方后方开炮时，命中的炮弹必定暴击。", "正在寻找航线…", "请重新选择航线。"],
    "zh-Hant": ["選擇摘要", "目前設定", "船隻比較", "船隻詳情", "最大砲門數", "顯示快速鍵", "背後暴擊！", "從敵方後方開砲時，命中的砲彈必定暴擊。", "正在尋找航線…", "請重新選擇航線。"]
  };
  Object.keys(labels).forEach(function (lang) {
    var text = {};
    keys.forEach(function (key, i) { text[key] = labels[lang][i]; });
    G.I18N.add(lang, { text: text });
  });
})(window.G = window.G || {});
