/* 선택 요약과 선박 비교, 메뉴 표시 설정에서 쓰는 이름. */
(function (G) {
  'use strict';
  var keys = ["선택 요약", "현재 설정", "선박 비교", "선박 상세", "최대 포문", "단축키 표시"];
  var labels = {
    "en": ["Selection summary", "Current settings", "Compare ships", "Ship details", "Maximum gunports", "Show keyboard shortcuts"],
    "de": ["Auswahlübersicht", "Aktuelle Einstellungen", "Schiffe vergleichen", "Schiffsdetails", "Maximale Stückpforten", "Tastenkürzel anzeigen"],
    "pt": ["Resumo da seleção", "Configuração atual", "Comparar navios", "Detalhes do navio", "Máximo de portinholas", "Mostrar atalhos de teclado"],
    "es": ["Resumen de selección", "Configuración actual", "Comparar barcos", "Detalles del barco", "Portas máximas", "Mostrar atajos de teclado"],
    "fr": ["Résumé de la sélection", "Réglages actuels", "Comparer les navires", "Détails du navire", "Sabords maximum", "Afficher les raccourcis clavier"],
    "ja": ["選択内容", "現在の設定", "船を比較", "船の詳細", "最大砲門数", "ショートカットキーを表示"],
    "vi": ["Tóm tắt lựa chọn", "Thiết lập hiện tại", "So sánh tàu", "Chi tiết tàu", "Số cửa pháo tối đa", "Hiện phím tắt"],
    "zh-Hans": ["选择摘要", "当前设置", "船只比较", "船只详情", "最大炮门数", "显示快捷键"],
    "zh-Hant": ["選擇摘要", "目前設定", "船隻比較", "船隻詳情", "最大砲門數", "顯示快速鍵"]
  };
  Object.keys(labels).forEach(function (lang) {
    var text = {};
    keys.forEach(function (key, i) { text[key] = labels[lang][i]; });
    G.I18N.add(lang, { text: text });
  });
})(window.G = window.G || {});
