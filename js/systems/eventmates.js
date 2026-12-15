/* 사건 동료 솜씨 올리기 (G.EventMates) — 2026-12-11 사용자 요청
   「이벤트 항해사들은 기본적으로 베테랑 항해사 수준의 특기를 가지게 해줘. 현재 가지고 있는 능력에 베테랑 항해사 특기를 가지게 해.
     미형 여성들은 매력과 체력을, 군인이나 검객들은 무력이나 체력을, 다빈치·에디슨·구텐베르크·제갈량 같은 천재형은 지력을 높여줘.
     제갈량은 요리·미술·음악·검술을 빼고 모든 특기를 3으로.」
   「셰헤라자드, 어린 왕자의 언어 능력은 그대로 두고 특기는 베테랑 수준으로 보강해줘.」
   「스토리 모드 동료 항해사들도 특기와 능력치를 상향해줘. 그리고 역사 속 위인들도 상향해줘.」(같은 날 — 스토리 동료는 술집의 「이야기 속 동료」 G.STORY_CREW로 사용자가 골랐다.
     이야기 모드(아버지의 사진·아르슬란·황금·후크·노래)의 동료는 tale·eventOnly라 처음부터 사건 동료로 들어 있다)
   ■ 누가: 사건으로만 만나는 동료 — 옛이야기·전설 동료(tale), 술집에 나오지 않는 사건 동료(eventOnly — 사건이 끝나면 술집에 나오는 사람도),
     견우·직녀(quest), 발견물 길잡이(discRole), 그리고 extra(사건으로 배에 오르는 레오나르도·구텐베르크·루크레치아).
     js/systems/mateleave.js 의 MLV.eventMate 와 같은 기준(자료에 붙은 표시). 철새·마녀·고장 사람·자녀처럼 게임 중에 만드는 동료는 아니다.
     더해서 이야기 속 동료(storyCrew — js/data/storycrew.js G.STORY_CREW 46명)와 역사 속 위인(지명도 G.renownOf가 greatTier(3 명사·4 전설) 이상인 실존 인물 —
     people.js·고장 사람 regionfolk.js 등). 같은 규칙을 쓴다. d.boostKind = 'event' | 'story' | 'great'.
   ■ 무엇 (조정값: G.BALANCE.eventMates — js/data/base.js)
     · 특기: 베테랑 = 특기가 적어도 vet.min(5)가지 (2026-12-11 사용자 정정 — 「항해술 3·운용술 3·측량 2가 아니라 특기가 5개 이상」).
       가진 특기는 그대로 두고, 모자라는 만큼 잘하는 특기와 가까운 특기(G.MateSkills.NEAR — 높은 특기부터, 앞쪽부터)를 vet.lv(2)단계로 새로 익힌다.
       가까운 특기로도 모자라면 G.SKILLS 순서대로. 이미 5가지 넘게 가진 사람(셰헤라자드 등)은 특기가 그대로다.
     · 능력치(st = [체력, 지력, 무력, 매력]): 미형 여성(성인 여성) 매력·체력 / 군인·검객(군인, 검술·포술·사격술 3, 검술 2 이상 선장, 소개글에 장군·제독·무사 등) 무력·체력 / 천재형 지력 — 갈래가 겹치면 같은 능력치는 큰 쪽 한 번만. 100까지.
       천재형 = tone genius · geniusIds · 지력 geniusInt(88) 이상. 아이(minor)와 늙은 사람(old)은 능력치를 올리지 않는다(특기는 올린다).
     · 말(lg)은 건드리지 않는다 — 셰헤라자드·별에서 온 소년의 말 솜씨 그대로.
     · 따로 정한 사람(only): 제갈량 — 요리·그림·음악·검술을 뺀 모든 특기 3.
       유비 — 부관 자리에서 발휘되는 특기(G.ROLE_SKILLS.first: 검술·포술·사격술·의학·조선기술·과학·회계·웅변·신학·역사학·세공) 모두와 항해술·운용술 3
       (2026-12-15 사용자 요청 「유비의 특기는 부관이 능력을 보여줄 수 있는 모든 특기 LV3 — 웅변·검술·회계·항해·운용 등」. only.role + only.plus)
     · 갈래를 사람마다 정하기(kinds): 이순신은 천재형만 (사용자 요청 — 군인·검객이 아니라 천재형으로).
     · 능력치를 사람마다 못박기(set — 올린 뒤에 그 값으로): 정약용·갈릴레오 지력 91 (사용자 요청).
   ■ 언제: 이 파일을 읽을 때 한 번 (동료를 올리거나 바꾸는 data·systems 파일들 — story·medici·pocahontas·mingfall 등 — 다음, index.html 맨 끝).
     자료(G.MATE)를 고치므로 옛 저장의 부하에도 그대로 미친다(저장에는 특기·능력치를 따로 적지 않는다 — R.mateSkill·R.mateStats). d.vetBoost = 1. */
(function (G) {
  'use strict';
  var EM = G.EventMates = {};
  var ST = { str: 0, int: 1, mar: 2, cha: 3 };
  function K() {
    return (G.BALANCE && G.BALANCE.eventMates) || {
      vet: { min: 5, lv: 2 }, extra: ['leonardo', 'gutenberg', 'lucrezia_medici'], cap: 100,
      beauty: { cha: 10, str: 10 }, warrior: { mar: 10, str: 10 }, genius: { int: 10 }, geniusIds: ['leonardo', 'gutenberg', 'edison', 'zhuge_liang', 'newton'],
      storyCrew: true, greatTier: 3, geniusInt: 88, warriorWords: '장군|제독|장수|무장|무사|검객|검사|병사|군인|기사단|해적',
      only: { zhuge_liang: { all: 3, except: ['cook', 'art', 'music', 'sword'] }, liu_bei: { all: 3, role: 'first', plus: ['nav', 'ops'] } },
      kinds: { h_yisunsin: ['genius'] }, set: { h_jeongyagyong: { int: 91 }, galileo: { int: 91 } }
    };
  }
  /** 사건 동료인가 (자료 기준) */
  EM.is = function (d) {
    if (!d || d.wd || d.kin) return false;
    return !!(d.tale || ('eventOnly' in d) || d.quest || d.discRole || (K().extra || []).indexOf(d.id) >= 0);
  };
  /** 올려 줄 동료의 갈래: 'event' 사건 동료 · 'story' 이야기 속 동료 · 'great' 역사 속 위인 · null */
  EM.kindOf = function (d) {
    if (!d || d.wd || d.kin || d.witch) return null;
    var c = K();
    if (EM.is(d)) return 'event';
    if (c.storyCrew !== false && (G.STORY_CREW || []).indexOf(d.id) >= 0) return 'story';
    if (c.greatTier && G.renownOf && G.renownOf(d) >= c.greatTier) return 'great';
    return null;
  };
  function young(d) { return !!(d.minor || d.age === 'child'); }
  function old(d) { return !!(d.old || d.age === 'old'); }
  /** 능력치를 올릴 갈래 [beauty, warrior, genius] */
  EM.kinds = function (d) {
    var c = K(), sk = d.sk || {}, out = [];
    if (young(d) || old(d)) return out;
    if (c.kinds && c.kinds[d.id]) return c.kinds[d.id].slice();
    if (d.g === 'f') out.push('beauty');
    if (d.role === 'soldier' || (sk.sword || 0) >= 3 || (sk.gun || 0) >= 3 || (sk.shoot || 0) >= 3 || (d.role === 'captain' && (sk.sword || 0) >= 2)
      || (c.warriorWords && new RegExp(c.warriorWords).test(d.desc || ''))) out.push('warrior');
    if (d.tone === 'genius' || (c.geniusIds || []).indexOf(d.id) >= 0 || (c.geniusInt && d.st && d.st[1] >= c.geniusInt)) out.push('genius');
    return out;
  };
  var ORDER = {}; (G.SKILLS || []).forEach(function (s, i) { ORDER[s.id] = i; });
  function has(sk) { return Object.keys(sk).filter(function (k) { return sk[k] > 0; }); }
  /** 특기가 vet.min가지가 될 때까지 가까운 특기를 vet.lv단계로 새로 익힌다 */
  EM.fill = function (sk, vet) {
    var min = vet.min || 5, lv = vet.lv || 2, near = (G.MateSkills && G.MateSkills.NEAR) || {}, guard = 0;
    while (has(sk).length < min && guard++ < 20) {
      var ids = has(sk).sort(function (a, b) { return sk[b] - sk[a] || ORDER[a] - ORDER[b]; }), pick = null;
      for (var i = 0; i < ids.length && !pick; i++) (near[ids[i]] || []).some(function (x) { if (!sk[x]) { pick = x; return true; } return false; });
      if (!pick) (G.SKILLS || []).some(function (s) { if (!sk[s.id]) { pick = s.id; return true; } return false; });
      if (!pick) break;
      sk[pick] = lv;
    }
    return sk;
  };
  EM.boost = function (d) {
    var kind = d && !d.vetBoost && EM.kindOf(d); if (!kind) return false;
    var c = K(), cap = c.cap || 100, k, sk = d.sk = d.sk || {};
    var kinds = EM.kinds(d);              // 원래 특기(검술)로 가른다 — 특기를 올리기 전에
    EM.fill(sk, c.vet || {});
    var only = (c.only || {})[d.id];
    if (only) {
      // role: 그 자리(부관 등)에서 발휘되는 특기(G.ROLE_SKILLS)와 plus에 적은 특기만 — 없으면 except를 뺀 모든 특기
      var pool = only.role ? [].concat((G.ROLE_SKILLS && Array.isArray(G.ROLE_SKILLS[only.role]) && G.ROLE_SKILLS[only.role]) || [], only.plus || []) : null;
      (G.SKILLS || []).forEach(function (s) { if ((!pool || pool.indexOf(s.id) >= 0) && (only.except || []).indexOf(s.id) < 0 && (sk[s.id] || 0) < only.all) sk[s.id] = only.all; });
    }
    if (d.st && kinds.length) {
      var add = {};
      kinds.forEach(function (g) { var b = c[g] || {}; for (var s in b) add[s] = Math.max(add[s] || 0, b[s]); });
      d.st = d.st.slice();
      for (k in add) { var i = ST[k]; if (i != null && d.st[i] != null) d.st[i] = Math.min(cap, d.st[i] + add[k]); }
    }
    var fix = (c.set || {})[d.id];
    if (fix && d.st) { d.st = d.st.slice(); for (k in fix) if (ST[k] != null) d.st[ST[k]] = fix[k]; }
    d.vetBoost = 1; d.boostKind = kind;
    return true;
  };
  EM.applyAll = function () {
    var by = { event: 0, story: 0, great: 0 };
    (G.MATES || []).forEach(function (d) { if (EM.boost(d)) by[d.boostKind]++; });
    EM.by = by; EM.count = by.event + by.story + by.great; return EM.count;
  };
  EM.applyAll();
})(window.G = window.G || {});
