/* 큰 해전·역사 사건에 나오는 실제 인물들 (G.HIST_FIG · G.Hist) — 2026-10-18
   칼레 해전(1588, js/systems/tudor.js) · 레판토 해전(1571, js/data/relevents.js cr_league1571) · 하이레딘 바르바로사의 툴롱 겨울과 제노바(1543~1544, js/systems/barbarossa.js)

   ■ 얼굴 그림 (Codex) — 있으면 그것을, 없으면 아래 차례로 찾는다
     1) images/portraits/history/<id>.webp (384×384 얼굴) · <id>_half.webp (1024×1536 투명 무릎상)
     2) images/portraits/rivals/<이름>.webp · _half  (경쟁 탐험가 그림과 같은 규격 — images/portraits/rivals/PROMPT.md)
     3) mate: 동료 그림(portraits/mates/<id>) · face: 이미 있는 후원자 그림(portraits/sponsors/…)
     4) 역할(role)·양식(st)으로 그린 얼굴 (그림이 없어도 대화는 된다)
   ■ 필드: name 대화창 이름 · full 본명 · title 직함 · st 초상 양식(ne 북유럽·잉글랜드, ib 이베리아, it 이탈리아, is 이슬람·오스만) · role · born · look(그림 주문용 생김새) */
(function (G) {
  'use strict';
  var F = G.HIST_FIG = {
    // ── 칼레 해전 (1588) — 잉글랜드·네덜란드
    howard: { name: '찰스 하워드 (에핑엄 남작)', full: 'Charles Howard, 2nd Baron Howard of Effingham', title: '잉글랜드 해군 총사령관', st: 'ne', role: 'noble', born: 1536, look: '50대 초, 단정한 회색 수염, 검은 벨벳 옷에 흰 러프와 가터 훈장 목걸이, 지휘봉' },
    drake: { name: '프랜시스 드레이크', title: '잉글랜드 해군 부사령관', st: 'ne', role: 'captain', mate: 'drake', born: 1540, look: '40대 후반, 붉은 기 도는 짧은 수염, 가죽 조끼와 칼' },
    hawkins: { name: '존 호킨스', title: '잉글랜드 해군 재무관 · 빅토리호 함장', st: 'ne', role: 'captain', born: 1532, look: '50대 중반, 마른 얼굴과 회색 수염, 짙은 녹색 선장 외투, 장부와 칼' },
    winter: { name: '윌리엄 윈터', title: '잉글랜드 해군 감독관 · 화선을 제안한 노장', st: 'ne', role: 'captain', born: 1525, look: '60대, 흰 수염, 낡은 흉갑 위 선장 외투, 노련하고 무뚝뚝함' },
    nassau: { name: '유스티누스 반 나사우', title: '젤란트 제독 · 플랑드르 해안 봉쇄', st: 'ne', role: 'captain', born: 1559, look: '20대 후반, 짧은 갈색 수염, 오라녜 가문의 주황 띠와 네덜란드식 흉갑' },
    // ── 칼레 해전 (1588) — 에스파냐 무적함대
    medina: { name: '메디나 시도니아 공작', full: '알론소 데 구스만 이 소토마요르', portraitName: '알론소 데 구즈만 이 소토마요르', title: '무적함대 총사령관', st: 'ib', role: 'noble', born: 1550, look: '30대 후반, 창백하고 근심 어린 얼굴, 짧은 검은 수염, 검은 비단 옷에 황금 양털 훈장, 뱃멀미를 참는 귀족' },
    recalde: { name: '후안 마르티네스 데 레칼데', title: '무적함대 부사령관 · 산 후안호', st: 'ib', role: 'captain', born: 1540, look: '40대 후반, 바스크 노장, 짙은 수염과 흉터, 낡은 흉갑' },
    oquendo: { name: '미겔 데 오켄도', title: '기푸스코아 함대 사령관 · 산타 아나호', st: 'ib', role: 'captain', born: 1524, look: '60대, 흰 수염, 바스크 베레모와 흉갑, 성마른 눈빛' },
    medrano: { name: '디에고 페르난데스 데 메드라노', title: '무적함대 갤리선대 사령관', st: 'ib', role: 'captain', born: 1540, look: '40대, 검은 수염, 갤리선 장교의 붉은 외투' },
    valdes: { name: '페드로 데 발데스', title: '안달루시아 함대 사령관 · 로사리오호', st: 'ib', role: 'captain', born: 1544, look: '40대, 날카로운 콧수염, 검은 귀족 옷과 칼, 오만함' },
    parma: { name: '파르마 공작 알레산드로 파르네세', portraitName: '알레산드로 파르네세', title: '네덜란드 총독 · 플랑드르 원정군 사령관', st: 'it', role: 'noble', born: 1545, look: '40대, 짧은 수염, 반짝이는 장식 갑옷과 지휘봉, 냉정한 명장' },
    // ── 레판토 해전 (1571) — 신성 동맹
    donjuan: { name: '돈 후안 데 아우스트리아', title: '신성 동맹 함대 총사령관 · 레알호', st: 'ib', role: 'noble', born: 1547, look: '20대 중반, 금빛 머리와 가는 콧수염, 화려한 장식 갑옷, 십자가 깃발' },
    colonna: { name: '마르칸토니오 콜론나', title: '교황 함대 사령관', st: 'it', role: 'noble', born: 1535, look: '30대 후반, 검은 수염, 교황청 붉은 외투 아래 흉갑' },
    venier: { name: '세바스티아노 베니에르', title: '베네치아 함대 사령관', st: 'it', role: 'noble', born: 1496, look: '70대, 길고 흰 수염, 베네치아 귀족 붉은 겉옷 위에 흉갑, 석궁을 든 고집 센 노인' },
    gadoria: { name: '조반니 안드레아 도리아', title: '신성 동맹 오른쪽 날개 · 제노바', st: 'it', role: 'captain', born: 1539, look: '30대, 짧은 수염, 제노바식 검은 갑옷, 계산적인 눈빛' },
    barbarigo: { name: '아고스티노 바르바리고', title: '신성 동맹 왼쪽 날개 · 베네치아', st: 'it', role: 'captain', born: 1516, look: '50대, 회색 수염, 베네치아 장교 갑옷, 투구를 벗고 지휘하는 용장' },
    bazan: { name: '알바로 데 바산 이 구스만', portraitName: '알바로 데 바산 이 구즈만', title: '산타 크루스 후작 · 예비 함대', st: 'ib', role: 'captain', born: 1526, look: '40대 중반, 뾰족한 수염, 에스파냐 장교 흉갑과 붉은 띠' },
    // ── 레판토 해전 (1571) — 오스만 제국
    alipasha: { name: '뮈에진자데 알리 파샤', title: '오스만 대제독 (카푸단 파샤) · 술타나호', st: 'is', role: 'noble', born: 1520, look: '50대, 검은 수염, 큰 흰 터번과 비단 카프탄, 활과 언월도' },
    uluch: { name: '울루츠 알리 레이스', title: '알제의 베이레르베이 · 오스만 왼쪽 날개', st: 'is', role: 'captain', born: 1519, look: '50대, 칼라브리아 출신 개종자, 거친 붉은 수염, 해적 두목의 터번과 가죽 조끼' },
    suluk: { name: '슐루크 메흐메트 파샤', title: '알렉산드리아의 베이 · 오스만 오른쪽 날개', st: 'is', role: 'captain', born: 1525, look: '40대, 수척한 얼굴, 녹색 터번과 오스만 장교 갑옷' },
    turgut: { name: '투르구트 레이스', title: '바르바로사의 오른팔 · 트리폴리의 베이', st: 'is', role: 'captain', mate: 'h_turgut', born: 1485, look: '50대(1544) · 짙은 수염, 해적 선장 터번, 사슬 자국이 남은 손목' },
    pertev: { name: '페르테브 파샤', title: '오스만 육군 사령관', st: 'is', role: 'noble', born: 1520, look: '50대, 흰 수염, 고관의 높은 터번과 모피 카프탄' },
    karahoca: { name: '카라 호자', title: '발로나의 해적 선장', st: 'is', role: 'captain', born: 1530, look: '40대, 검게 그을린 얼굴, 검은 터번, 칼을 문 듯 거친 인상' },
    hasan: { name: '하산 레이스', title: '하이레딘 바르바로사의 아들 · 알제', st: 'is', role: 'captain', born: 1517, look: '50대, 붉은 기 도는 수염(아버지를 닮음), 알제 해적 선장의 흰 터번' },
    mehmedbey: { name: '메흐메트 베이', title: '오스만 갤리선 선장', st: 'is', role: 'captain', born: 1535, look: '30대, 짧은 수염, 붉은 터번과 쇠사슬 갑옷' },
    // ── 하이레딘 바르바로사의 습격 (1543~1544)
    hayreddin: { name: '하이레딘 파샤 (바르바로사)', portraitName: '하이레딘 바르바로사', title: '오스만 대제독 · 「붉은 수염」', st: 'is', role: 'noble', mate: 'barbarossa', born: 1478, look: '60대 중반, 붉었던 수염이 희끗희끗, 대제독의 흰 터번과 모피 카프탄' },
    oruc: { name: '오루츠 레이스', title: '하이레딘의 형 · 알제의 해적왕 「바바 오루츠」', st: 'is', role: 'captain', born: 1474, look: '40대(1518), 붉은 수염, 한쪽 팔에 은 의수, 해적 선장 터번' },
    sokollu: { name: '소콜루 메메드', portraitName: '소콜루 메흐메드 파샤', title: '바르바로사 휘하의 젊은 장교 (뒷날 대재상)', st: 'is', role: 'official', born: 1506, look: '30대 후반, 보스니아 출신, 긴 얼굴과 짙은 수염, 단정한 궁정 터번' },
    sinan: { name: '시난 파샤', title: '바르바로사의 부장 (「유대인 시난」)', st: 'is', role: 'captain', born: 1480, look: '60대, 흰 수염, 해적 선장의 터번과 망원 없이 해도를 든 손' },
    piyale: { name: '피얄레 파샤', portraitName: '퓌알레 파샤', title: '바르바로사 함대의 젊은 선장 (뒷날 대제독)', st: 'is', role: 'captain', born: 1515, look: '20대 후반, 크로아티아 출신, 가는 수염, 오스만 장교 차림' },
    mimar: { name: '미마르 시난', title: '술탄의 궁정 건축가', st: 'is', role: 'scholar', mate: 'h_sinan', born: 1490, look: '50대, 흰 수염, 건축가의 펠트 모자와 컴퍼스·설계도' },
    charles: { name: '카를 5세', title: '신성 로마 황제 · 에스파냐 국왕', st: 'ib', role: 'king', face: 'portraits/sponsors/de_emperor_3', born: 1500, look: '40대, 합스부르크 턱과 짧은 수염, 황금 양털 훈장과 검은 옷' },
    adoria: { name: '안드레아 도리아', title: '제노바의 제독 · 황제의 함대 사령관', st: 'it', role: 'noble', face: 'portraits/sponsors/it_doria', born: 1466, look: '70대 후반, 길고 흰 수염, 검은 옷에 황금 양털 훈장, 꼿꼿함' },
    gardiner: { name: '스티븐 가디너 (국왕의 특사)', title: '헨리 8세의 혼인 무효 청원 특사', st: 'ne', role: 'priest', look: '긴 얼굴의 중년 성직자, 검은 사각 모자와 모피를 댄 검은 법의, 봉인한 청원서와 문서 가방' },
    tudor_tower_guard: { name: '탑의 위병', title: '런던 탑 위병', st: 'ne', role: 'soldier', fiction: true, look: '넓은 턱과 검은 수염, 붉은 튜더 근위복, 할버드와 열쇠 꾸러미' },
    papal_legate: { name: '교황의 사절', title: '교황청 외교 사절', st: 'it', role: 'priest', fiction: true, look: '수염 없는 긴 얼굴과 굽은 코, 벗겨진 머리, 자주색 망토와 봉인한 교서' },
    // ── 새 역사 사건의 이름 없는 화자: 인물화가 있는 창작 역할 인물
    rs_landsknecht: { name: '란츠크네히트', title: '로마로 진군하는 황제군 용병', st: 'ne', role: 'soldier', fiction: true },
    rs_roman: { name: '로마 사람', title: '약탈을 겪은 로마 시민', st: 'it', role: 'merchant', fiction: true },
    rs_spanish_officer: { name: '에스파냐 장교', title: '로마의 황제군 장교', st: 'ib', role: 'captain', fiction: true },
    wp_pastor: { name: '페르덴의 루터파 목사', title: '교회 소유권을 다투는 목사', st: 'ne', role: 'priest', fiction: true },
    wp_abbess: { name: '수녀원장', title: '페르덴의 교회 소유권을 다투는 수녀원장', st: 'ne', role: 'noble', g: 'f', fiction: true },
    wp_councillor: { name: '브레멘 시참사', title: '브레멘의 자치와 조약을 설명하는 시참사', st: 'ne', role: 'official', fiction: true },
    wp_crier: { name: '암스테르담의 포고관', title: '네덜란드 독립을 알리는 포고관', st: 'ne', role: 'official', fiction: true },
    hg_messenger: { name: '국왕의 전령', title: '라로셸 진영으로 총사를 부르는 전령', st: 'ne', role: 'soldier', fiction: true },
    hg_pastor: { name: '라로셸의 목사', title: '봉쇄된 라로셸의 위그노 목사', st: 'ne', role: 'priest', fiction: true },
    hg_marshal: { name: '국왕의 원수', title: '라로셸을 에워싼 왕군 지휘관', st: 'ne', role: 'captain', fiction: true },
    // 암보이나 사건의 뒷이야기 (2026-12-08)
    ei_towerson: { name: '가브리엘 타워슨', title: '잉글랜드 동인도 회사 암보이나 상관장', st: 'ne', role: 'merchant', born: 1576,
      look: '40대 후반, 희끗한 짧은 수염, 해진 검은 더블릿, 손목의 쇠사슬, 꼿꼿한 등' },
    ei_shichizo: { name: '시치조', title: '네덜란드 동인도 회사의 일본인 용병', st: 'jp', role: 'soldier', born: 1596,
      look: '20대 후반, 짧게 자른 상투 머리, 해진 소매 없는 겉옷, 붕대 감은 손가락, 맨발' },
    ei_abbot: { name: '모리스 애벗', title: '잉글랜드 동인도 회사 총재', st: 'ne', role: 'merchant', born: 1565,
      look: '50대 후반, 둥근 얼굴에 흰 수염, 검은 비단 옷과 큰 주름 깃, 손에 갓 찍은 소책자' },
    ei_otane: { name: '시치조의 어머니', title: '나가사키의 그물 깁는 여인', st: 'jp', role: 'maid', g: 'f', fiction: true,
      look: '50대, 흰 머리를 뒤로 묶음, 빛바랜 남색 고소데, 그물 바늘을 쥔 굵은 손' }
  };
  Object.keys(F).forEach(function (id) { F[id].id = id; });

  var H = G.Hist = {};
  // 역사상의 시작일은 지키고, 이미 인연을 맺은 사건의 후속 장면은 이야기 모드에서 이어 간다.
  H.inWindow = function (today, from, to, engaged) {
    return today >= from && (today <= to || !!(engaged && G.Story && G.Story.isCampaign()));
  };
  /** 그 사람의 얼굴 그림 이름들 (있는 것부터) */
  H.faceKeys = function (id) {
    var f = F[id]; if (!f) return [];
    var short = f.name.replace(/\s*\(.*\)\s*$/, '');
    var out = ['portraits/history/' + id];
    // 청소년 시절 사건은 해당 시기의 얼굴·무릎상을 함께 고른다.
    var date = G.Game && G.Game.state && G.Game.state.date;
    if (date && f.periodFaces) {
      var period = f.periodFaces.filter(function (p) { return date.y >= p.from; }).slice(-1)[0];
      if (period) out.unshift(period.face);
    }
    if (f.youngFace && date && date.y <= f.youngUntil) out.unshift(f.youngFace);
    if (f.portraitName) out.push('portraits/rivals/' + f.portraitName);
    out.push('portraits/rivals/' + f.name, 'portraits/rivals/' + short);
    if (f.mate) out.push('portraits/mates/' + f.mate);
    if (f.face) out.push(f.face);
    return out;
  };
  /** 대화에 세울 사람 {name, portrait, half, lang: 3} — 이 사건들의 말은 늘 알아듣게 (통역이 옮겨 준 셈) */
  H.speaker = function (id) {
    var f = F[id];
    // 없는 사람: 「ei_null」처럼 코드 열쇠가 이름표에 찍히지 않게 — 이름 없는 내레이션으로 (2026-11-06 사용자 QA)
    if (!f) return id == null || /^[\x00-\x7f]*$/.test(String(id)) ? { lang: 3 } : { name: id, lang: 3 };
    var keys = H.faceKeys(id), sp = { name: f.name, lang: 3, rigId: 'hist:' + id };
    try {
      var A = G.Art, spec = A.npcSpec('hist_' + id, f.role || 'captain', f.st || 'ib', f.g || 'm'), base = A.portraitKeys ? A.portraitKeys(spec) || [] : [];
      var chain = keys.concat(base);
      sp.portrait = A.withImg(spec, chain);
      // 실제로 고른 얼굴과 짝인 무릎상만 쓴다. 전용 얼굴의 무릎상이 없거나
      // 검수에서 제외되었다고 다른 역할 사람의 몸으로 바꾸지 않는다.
      var face = G.Img && G.Img.pick ? G.Img.pick(chain) : null;
      sp.half = face ? [face + '_half'] : [];
    } catch (e) { /* 그림이 없어도 말은 한다 */ }
    return sp;
  };
  /** 그림이 실제로 있는가 (시험·도감) */
  H.hasFace = function (id) { return !!(G.Img && G.Img.has && H.faceKeys(id).some(function (k) { return G.Img.has(k); })); };
  /** 역사 장면을 준비한 뒤 대사를 진행하고, 선택·오류·장면 전환 뒤에도 액자를 정리한다. */
  H.withScene = async function (key, title, run) {
    var pc = null, img = key && 'legend-events/' + key;
    if (img && G.Img && G.Img.has(img) && G.FamEv && G.FamEv.showPic) {
      await G.Img.load(img);
      pc = G.FamEv.showPic({ img: img, title: title });
    }
    try { return await run(); }
    finally { if (pc) await pc.stop(); }
  };
  /** 대사 묶음을 차례로: [[인물 id 또는 null(내레이션), 말], …] */
  H.play = async function (lines) {
    for (var i = 0; i < (lines || []).length; i++) {
      var l = lines[i]; if (!l) continue;
      await G.UI.say(l[1], l[0] ? H.speaker(l[0]) : {});
    }
  };
})(window.G = window.G || {});
