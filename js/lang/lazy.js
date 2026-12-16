/* 언어 파일 목록 — 고른 언어만 읽는다 (성능 점검 8번, 2026-12-13)
   예전에는 한국어로 놀아도 9개 언어 파일(약 63MB)을 모두 읽어 시작이 1초 늦고 메모리를 130MB 더 썼다.
   · js/core/i18n.js 가 이 목록으로 고른 언어의 파일만 붙여 읽는다 (G.I18N.load). 읽는 중(페이지를 여는 중)이면 그 자리에서 바로 읽는다.
   · tools/pages.py 는 한 파일짜리 판(아티팩트·PLUS_ULTRA.html)에 이 목록의 파일을 예전처럼 모두 넣고,
     tools/build_web.py 는 웹판·설치판에 언어마다 따로 된 파일로 싣는다.
   · 언어를 더하면: 여기 files 에 파일을, 번역이 갖춰졌으면(언어 파일의 ready: true) ready 에 id를 넣는다.
   · js/lang/story-legacy.js 는 모든 언어가 함께 읽는다 — 새 이야기 대본이 번역될 때까지 쓰는 옛 대본 (2026-12-17)
   아래 두 줄은 tools 가 JSON으로 읽는다 — 한 줄로 둘 것. */
window.G = window.G || {};
G.I18N_FILES = {"en": ["js/lang/en.js", "js/lang/en_names.js", "js/lang/story-legacy.js"], "zh-Hans": ["js/lang/zh-Hans.js", "js/lang/story-legacy.js"], "zh-Hant": ["js/lang/zh-Hant.js", "js/lang/story-legacy.js"], "ja": ["js/lang/ja.js", "js/lang/story-legacy.js"], "vi": ["js/lang/vi.js", "js/lang/story-legacy.js"], "es": ["js/lang/es.js", "js/lang/story-legacy.js"], "pt": ["js/lang/pt.js", "js/lang/story-legacy.js"], "de": ["js/lang/de.js", "js/lang/story-legacy.js"], "fr": ["js/lang/fr.js", "js/lang/story-legacy.js"]};
G.I18N_READY = ["en", "zh-Hans", "zh-Hant", "ja", "vi", "es", "pt", "de", "fr"];
