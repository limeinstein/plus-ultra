/* 동인도 회사의 탄생 (G.EIndia) — 2026-11-04 사용자 요청 「동인도 회사(영국·네덜란드 따로) 설립 · 미인·미남이 동료가 되는 위기의 절정」
   사람·조정값: js/data/eastindia.js (G.BALANCE.eindia). 역사는 바뀌지 않는다 — 제독이 그 자리에 있었고, 한 사람을 건져 왔을 뿐이다.
   ■ 설립
     ① 잉글랜드 (1600.9.22~1601.2.13, 런던): 토머스 스마이스가 출자 명부를 돌린다 · 12월 31일 엘리자베스 여왕의 특허장.
        출자(opts 가운데 하나) → 잉글랜드 동인도 회사 주식 (G.Company.subscribe — 청약 기간 안이면 액면, 그 뒤 추가 출자는 그날 시세)
        1604년 봄, 랭커스터의 첫 항해가 후추를 싣고 돌아와 이익(액면의 ret−1)을 1주마다 나눈다 — 그때 주식을 쥔 사람 모두 (2026-11-06 주식 하나로)
     ② 네덜란드 (1602.3.20~8.31, 암스테르담): 연합 동인도 회사(VOC) — 누구나 살 수 있는 세상의 첫 주식. 이삭 르메르.
        청약 → VOC 주식 (G.Company와 같은 주식 — 거래소·VOC 본부에서 사고판다) · 1610년 첫 배당(1주에 액면의 div — 메이스로 받아 팔아 금화)
   ■ 위기의 절정 — 동료가 되는 네 사람
     ③ 1612 수왈리 해전 (10~12월, 디우): 베스트의 레드 드래건호와 포르투갈 함대가 맞붙은 혼란 속, 바람이 멎은 아르메니아 배를 말라바르 해적이 덮친다.
        갑판의 싸움(육상전)에 이기면 마리암 하코비안 · 지면 다음에(again일)
     ④ 1619 자야카르타의 불 (1618.12~1619.5.30, 반탐): 쿤이 자야카르타를 불태운다. 왕가의 아가씨 칸차나가 백성들을 반텐으로 피신시킨다.
        (가) 피란민의 길을 막는 VOC 병사들과 싸운다 (나) VOC 대위에게 금화 bribe를 쥐여 준다 (다) 떠난다 → (가)(나) 동료
     ⑤ 1621 반다의 비극 (2~12월, 암보이나 → 남쪽 반다): 오랑 카야들이 처형되던 날, 육두구 묘목을 안고 달아나는 이드리스.
        해안의 VOC 병사들과 싸워 그를 배에 태운다 → 동료 (육두구 묘목)
     ⑥ 1623 암보이나 사건 (2.15~3.8, 암보이나): 반역 누명을 쓴 잉글랜드 상관 사람들 — 젊은 서기 에드먼드 헤일.
        (가) 판스페울트 앞에서 그를 변호한다 (웅변 speech 이상 — 역사에서도 두 사람은 사면받았다) (나) 처형 전날 밤 감옥을 깬다(육상전) (다) 떠난다
        2026-12-08 넓힘 「민간 회사끼리의 유혈 충돌이 나라 사이 외교 문제로 — 잉글랜드는 향료 제도에서 물러나 인도로」:
        · 감옥에는 잉글랜드 상관 사람들(상관장 가브리엘 타워슨)과 함께 일본인 용병들이 있다 — 시작은 성벽을 물은 용병 시치조.
          에드먼드를 데리고 나올 때 시치조가 어머니에게 보낼 마지막 편지를 건넨다(받을지 고른다).
        ⑦ 시치조의 편지 (나가사키, 기한 없음): 히라도 뱃사람들의 골목에서 어머니에게 전한다 → 히라도의 부적 · 사교 명성
        ⑧ 런던이 들끓는다 (1624.6~1625.12, 런던, 에드먼드가 배에 있을 때): 총재 모리스 애벗이 살아 있는 증인의 장부로 소책자를 찍으려 한다.
           (가) 본 것만 적게 한다 → 적은 사례금·명성·충성 (나) 회사가 바라는 대로 부풀린다 → 큰 사례금, 에드먼드의 충성이 깎인다 (다) 장부를 넘기지 않는다
        · 1623.3.9부터 네덜란드 동인도 회사가 가진 향료 제도 항구(암보이나·테르나테)는 잉글랜드 제독을 들이지 않는다 — 교섭·잠입은 다른 입항 금지와 같다
   ■ 소식 (누구나): 동인도 회사 특허장 · VOC(네덜란드 독립 전쟁에서 이미 들은 사람은 빼고) · 수왈리 해전 · 바타비아 · 반다 · 암보이나
     · 런던이 들끓는다(1624.6.1) · 웨스트민스터 조약의 암보이나 배상(1654.8.30)
   ■ 물러서거나 막히면 again일 뒤 다시(기한 안에서). 장면 그림: images/legend-events/ei_* — EASTINDIA_PROMPT.md
   ■ 저장: s.eindia = { told: {}, eic: 낸 돈, eicPaid, voc: 낸 돈(액면), vocDiv, vocSold(옛 저장 — 예전 따로 팔던 VOC 몫), swally, jakatra, banda, amboyna, <열쇠>How, <열쇠>Cool }
     주식 자체는 s.company.shares (js/systems/company.js)
     암보이나의 뒷이야기: letter('carry' 편지를 지님 · 'done' 전함) · london('truth'|'inflate'|'keep') · londonCool */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var EI = G.EIndia = {};
  function K() { return G.BALANCE.eindia; }
  function S() { return G.Game && G.Game.state; }
  function today() { return U.dateNum(S().date); }
  var NEWS = ['eic', 'voc', 'swally', 'batavia', 'banda', 'amboyna', 'london', 'westminster'];
  var NEWS_AT = { eic: 16001231, voc: 16020320, swally: 16121130, batavia: 16190530, banda: 16210508, amboyna: 16230309, london: 16240601, westminster: 16540830 };
  EI.NEWS_AT = NEWS_AT;
  function st() {
    var s = S(); if (!s) return null;
    if (!s.eindia) { s.eindia = { told: {} }; NEWS.forEach(function (k) { if (U.dateNum(s.date) > NEWS_AT[k]) s.eindia.told[k] = 1; }); }
    s.eindia.told = s.eindia.told || {};
    // 옛 저장 (암보이나 뒷이야기 전): 이미 지난 새 소식은 늦게 띄우지 않는다
    if (!s.eindia.v2) { s.eindia.v2 = 1; ['london', 'westminster'].forEach(function (k) { if (U.dateNum(s.date) > NEWS_AT[k]) s.eindia.told[k] = 1; }); }
    return s.eindia;
  }
  EI.state = st;
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function row(id) { return (S().mates || []).filter(function (x) { return x.id === id; })[0] || null; }
  function gone(id) { var s = S(); return !!(s.flags && s.flags['gone_' + id]); }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  var ALIAS = { mariam: '아르메니아 아가씨', kancana: '금 장식의 아가씨', idris: '묘목을 안은 사내', edmund: '사슬에 묶인 젊은이' };
  var known = {};
  function mate(id) { var sp = G.Legend && G.Legend.speaker ? G.Legend.speaker(id) : { name: G.MATE[id].name, portrait: G.Scenes.mateSpec(id), lang: 3 }; return known[id] ? sp : Object.assign({}, sp, { name: ALIAS[id] || sp.name }); }
  function who(k) {
    if (k === 'P') return me();
    if (k === 'first') return G.Scenes.mateSpeaker ? G.Scenes.mateSpeaker('first') : {};
    if (G.MATE[k] && ALIAS[k]) return mate(k);
    return G.Hist ? G.Hist.speaker('ei_' + k) : { name: k, lang: 3 };
  }
  async function play(lines) { for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; if (l[2] === 'name') known[l[0]] = true; await UI.say(l[1], who(l[0])); } }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : null; }
  async function withPic(key, title, fn) { var pc = pic(key, title); try { return await fn(); } finally { if (pc) await pc.stop(); } }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function fame(k, n) { return G.Fame ? G.Fame.add(k, n) : 0; }
  function log(t) { G.State.log(t); }
  function skill(id) { var b = R.skillBest ? R.skillBest(id) : { lv: R.skill(id), who: null }; return { lv: (b && b.lv) || 0, who: (b && b.who) || '제독' }; }
  function item(id) { return R.addItem ? R.addItem(id) !== false : false; }
  /** 출자를 회사 주식으로 — 역사의 청약 기간(k.to) 안이면 설립 출자 */
  function subscribe(coId, paid, k) { return G.Company && G.Company.subscribe ? G.Company.subscribe(coId, paid, today() <= k.to) : 0; }
  function shares(coId) { var b = G.Company && G.Company.state ? G.Company.state() : null; return b ? b.shares[coId] || 0 : 0; }
  function num(n) { return U.num(Math.round(n)); }
  function join(id, cityId) {
    var s = S(), c = G.CITY_DATA[cityId];
    var nm = G.Legend && G.Legend.join ? G.Legend.join(id, c) : null;
    if (!nm) { nm = { id: id, role: 'none', joined: today(), loyal: K().loyal }; G.State.recruitMate(s, nm, 'event'); }
    nm.loyal = Math.max(nm.loyal || 0, K().loyal || 80);
    known[id] = true;
    if (G.Achieve && G.Achieve.afterHire) { try { G.Achieve.afterHire(id); } catch (e) { console.error(e); } }
    return nm;
  }
  function free(id) { return !!(G.MATE[id] && !row(id) && !gone(id)); }
  function later(key, how) { var b = st(); b[key] = null; b[key + 'How'] = how; b[key + 'Cool'] = S().day + (K().again || 180); }
  function cooled(key) { var b = st(); return !(b[key + 'Cool'] > S().day); }
  function open(key, mateId) { var b = st(), k = K()[key], t = today(); return !!(b && !b[key] && cooled(key) && (!mateId || free(mateId)) && cityNow() === k.city && t >= k.from && t <= k.to); }
  async function fight(name, n, o) {
    var s = S(), L = G.Scenes && G.Scenes.land; if (!L || !L.landBattle) return 'win';
    var keep = s.loc.party; s.loc.party = Math.max(1, s.fleet.crew);
    try { return await L.landBattle(name, Math.max(10, Math.round(n)), false, Object.assign({ kind: 'garrison' }, o || {})); }
    finally { if (keep != null) s.loc.party = keep; else delete s.loc.party; }
  }
  /** 출자·청약 고르기 — 소지금 안에서 */
  async function invest(opts, title, sp) {
    var g = S().player.gold;
    var v = await UI.ask(title + ' — 소지금 ' + num(g) + '닢', opts.map(function (n) { return { label: '금화 ' + num(n) + '닢을 낸다', value: n, dis: g < n }; }).concat([{ label: '준비한 뒤 다시 결정한다', value: -1 }, { label: '참여하지 않는다', value: 0 }]), sp);
    if (v == null || v === -1) return null;
    v = +v || 0;
    if (v > 0 && g >= v) { S().player.gold -= v; return v; }
    return 0;
  }

  // ================================================================ ① 잉글랜드 동인도 회사 (1600)
  EI.eic = async function () {
    var b = st(), k = K().eic; b.eicMet = 1;
    if (G.VoyagePlans) await G.VoyagePlans.subscriptionIntro(k);
    await withPic('ei_eic_founders', '런던 상인들의 출자 (1600)', function () { return play([
      [null, '런던, 레든홀 거리의 한 저택. 털옷을 입은 상인들이 긴 탁자에 둘러앉아 서로의 이름을 명부에 적고 있다. 지난해 네덜란드 배들이 향료 제도에서 후추를 가득 싣고 돌아와 값을 세 배로 올렸다는 소식이 런던을 뒤흔들었다.'],
      ['smythe', '바다에서 오신 분이로군. 나는 토머스 스마이스, 이 모임의 총재를 맡았소. 우리 잉글랜드 상인들도 희망봉 너머로 직접 배를 보내려 하오. 네덜란드 놈들 손에 후추 값을 맡길 수는 없지.'],
      ['smythe', '여왕 폐하께서 특허장을 내려 주시면, 희망봉에서 마젤란 해협까지 — 동쪽 바다의 장사는 열다섯 해 동안 우리 회사만 할 수 있소. 첫 함대는 랭커스터 선장이 이끌고 내년 봄에 떠나오.'],
      ['lancaster', '배 네 척, 사람 사백. 지난번 항해에서 선원 절반을 괴혈병으로 잃었소. 이번엔 레몬 즙을 싣고 가겠소. …돌아오는 데는 두 해, 운이 나쁘면 세 해가 걸리오.'],
      ['smythe', '어떻소, 그대도 한 몫 넣겠소? 배가 돌아오면 원금과 이익을 나누오. 돌아오지 못하면 — 바다의 일이지.']
    ]); });
    var paid = await invest(k.opts, '잉글랜드 동인도 회사에 출자할까?', who('smythe'));
    if (paid == null) { b.eicCool = S().day + G.BALANCE.voyagePlans.deferDays; log('출자 결정을 미루었다 — 참여 기한 안에 다시 방문할 수 있다.'); return false; }
    if (paid) {
      var n = subscribe('eic', paid, k); b.eic = paid; item('eic_charter');
      await play([['smythe', '좋소! 명부에 그대 이름을 적겠소. 랭커스터의 레드 드래건호가 후추를 싣고 돌아오는 날, 그대 몫의 이익을 셈해 보내리다.']]);
      log('런던에서 잉글랜드 동인도 회사에 금화 ' + num(paid) + '닢을 출자했다 — 주식 ' + n + '주. 랭커스터의 첫 항해가 돌아오면 이익을 나눈다.');
      UI.toast('동인도 회사에 출자했다 — 금화 ' + num(paid) + '닢 · 주식 ' + n + '주 (첫 항해가 돌아오면 이익 배당)', 'coin', 5200);
    } else {
      b.eic = -1;
      await play([['smythe', '하하, 신중한 분이로군. 바다의 장사는 원래 그런 거요.']]);
    }
    refresh(); return true;
  };

  // ================================================================ ② 네덜란드 연합 동인도 회사 (1602)
  /** VOC 주가 — 액면의 몇 배 (G.Company의 VOC 주가 하나뿐) */
  EI.vocPrice = function () { var co = G.COMPANY && G.COMPANY.voc; return co && G.Company ? G.Company.px(co) / co.face : 1; };
  EI.voc = async function () {
    var b = st(), k = K().voc; b.vocMet = 1;
    if (G.VoyagePlans) await G.VoyagePlans.subscriptionIntro(k);
    await withPic('ei_voc_house', '연합 동인도 회사 (1602)', function () { return play([
      [null, '암스테르담. 운하 옆 회사 사무소 앞에 줄이 늘어섰다. 상인, 목수, 하녀, 목사 — 누구든 몫을 살 수 있다는 소문에 도시가 들썩인다. 여섯 도시의 작은 회사들이 서로 값을 깎아 먹다 못해 하나로 묶였다. 「연합 동인도 회사」다.'],
      ['lemaire', '나는 이삭 르메르. 이 회사에 가장 많이 넣은 사람 가운데 하나지. 잘 보시오 — 이건 배 한 번에 몫을 거는 장사가 아니오. 회사가 스물한 해 동안 계속 배를 보내고, 몫을 가진 자는 그 몫을 남에게 팔 수도 있소. 세상에 처음 생긴 물건이지.'],
      ['lemaire', '「주식」이라고들 부르더군. 몫을 쥔 사람은 배가 돌아올 때마다 이익을 나누어 받고, 급하면 거래소에서 팔면 그만이오. …물론 값은 오르기도 하고 내리기도 하지. 하하.']
    ]); });
    var paid = await invest(k.opts, '네덜란드 동인도 회사 주식을 청약할까?', who('lemaire'));
    if (paid == null) { b.vocCool = S().day + G.BALANCE.voyagePlans.deferDays; log('출자 결정을 미루었다 — 참여 기한 안에 다시 방문할 수 있다.'); return false; }
    if (paid) {
      var n = subscribe('voc', paid, k); b.voc = paid; item('voc_share');
      await play([['lemaire', '좋소! 그대 이름이 장부에 올랐소. 몇 해 기다리시오. 그동안 몫이 필요 없어지면 암스테르담 거래소에서 사겠다는 사람을 찾을 수 있을 거요.']]);
      log('암스테르담에서 연합 동인도 회사 주식을 금화 ' + num(paid) + '닢어치 청약했다 — ' + n + '주.');
      UI.toast('네덜란드 동인도 회사 주식 청약 — ' + n + '주 (금화 ' + num(paid) + '닢 · 1610년 첫 배당 · 거래소에서 사고판다)', 'coin', 5200);
    } else {
      b.voc = -1;
      await play([['lemaire', '아쉽구려. 언젠가 이 종이 한 장이 배 한 척보다 비싸지는 날이 올 거요.']]);
    }
    refresh(); return true;
  };
  // 예전의 따로 팔던 VOC 몫(EI.vocSell)은 2026-11-06 회사 주식으로 합쳤다 — 거래소·VOC 본부의 주식 창구에서 판다

  // ================================================================ ③ 1612 수왈리 해전 — 마리암 하코비안
  EI.swally = async function () {
    var b = st(), k = K().swally; b.swally = 'met';
    await withPic('ei_swally', '수왈리 앞바다 (1612)', function () { return play([
      [null, '디우에서 북동쪽, 수라트 앞 수왈리의 얕은 물목. 잉글랜드 동인도 회사의 레드 드래건호와 호시앤더호가 포르투갈 갤리온들과 포연 속에 맞붙었다. 해안에서는 무굴 사람들이 구경하듯 지켜본다 — 이긴 쪽이 수라트의 장사를 얻는다.'],
      ['best', '(멀리서 확성 나팔로) 물러서지 마라! 무굴 황제가 보고 있다! 오늘 이기면 수라트에 잉글랜드 상관이 선다!'],
      [null, '— 그때 포연 너머, 바람이 멎은 작은 상선 한 척에 말라바르 해적의 쾌속선들이 달라붙는 것이 보였다. 큰 배들의 싸움에 아무도 눈길을 주지 않는다. 상선 뱃전에서 한 여인이 칼을 든 채 소리친다.'],
      ['mariam', '(페르시아어로, 이어 포르투갈어로) 거기 큰 배! 아무나 좋아요, 도와주세요! 이 배에는 아버지와 사람들이 있어요!']
    ]); });
    var v = await UI.ask('바람이 멎은 아르메니아 상선이 해적에게 붙잡혔다', [{ label: '해적의 배에 뛰어든다', value: 'help' }, { label: '큰 배들의 싸움에 휘말리지 않게 물러선다', value: 'no' }], me());
    if (v !== 'help') { later('swally', 'leave'); await play([[null, '제독의 배는 포연을 피해 물러났다. 뒤에서 그 여인의 외침이 오래 들렸다.']]); log('1612년 수왈리 앞바다에서 해적에게 붙잡힌 상선을 두고 물러섰다.'); refresh(); return true; }
    await play([[null, '쾌속선 사이로 배를 들이밀어 상선 뱃전에 갈고리를 걸었다. 갑판 위는 이미 칼과 칼이 부딪는 아수라장이다.']]);
    var r = await fight('말라바르 해적', k.pirates, { guns: true, leader: '해적 두목', noSpecial: true });
    if (r !== 'win') { later('swally', 'lost'); await play([[null, '해적에게 밀려 제 배로 물러났다. 상선은 쾌속선들에 끌려 남쪽으로 사라졌다.']]); log('1612년 수왈리 앞바다에서 해적과 싸웠지만 밀려났다.'); refresh(); return true; }
    b.swally = 'won';
    await withPic('ei_swally_mariam', '수왈리의 밤', function () { return play([
      [null, '해적들이 물러가고, 수왈리의 포성도 멎었다. 잉글랜드의 두 배가 포르투갈 갤리온들을 몰아냈다는 함성이 해안에서 들려온다. 상선 갑판에서 칼을 내려놓은 여인이 길게 숨을 내쉬었다.'],
      ['mariam', '저는 마리암, 마리암 하코비안이에요. 아르메니아 사람이고, 수라트에 살아요. 아버지는 이스파한에서 수라트까지 비단과 석류석을 사고팔죠. …오늘 아버지가 살아 계신 건 제독님 덕분이에요.', 'name'],
      ['mariam', '이 바다는 이제 누구 것이 될까요? 포르투갈일까요, 잉글랜드일까요, 네덜란드일까요. 우리 아르메니아 사람들은 늘 그 사이를 오가며 살아왔어요. 어느 깃발도 아닌 배 — 제독님 배 같은 배를 타고 그 바다들을 다 보고 싶어요.'],
      [null, '노인이 다가와 딸의 손에 석류석 반지를 쥐여 주고, 그 손을 제독에게 내밀었다. 「길 위의 형제에게 맡깁니다.」']
    ]); });
    join('mariam', k.city); item('armenian_ring');
    var so = fame('so', 120), bt = fame('bt', 80);
    log('1612년 수왈리 해전의 혼란 속에서 해적에게 붙잡힌 아르메니아 상선을 구했다. 상인의 딸 마리암 하코비안이 동료가 되었다. (사교 명성 +' + so + ' · 전투 명성 +' + bt + ')');
    UI.toast('마리암 하코비안이 동료가 되었다 — 웅변 3 · 회계·세공 2', 'heart', 5200);
    refresh(); return true;
  };

  // ================================================================ ④ 1619 자야카르타의 불 — 라덴 아유 칸차나
  EI.jakatra = async function () {
    var b = st(), k = K().jakatra, s = S(); b.jakatra = 'met';
    await withPic('ei_jakatra_fire', '자야카르타의 불 (1619)', function () { return play([
      [null, '반탐에서 하루 뱃길 동쪽, 칠리웅 강 어귀의 자야카르타. 강 건너 네덜란드 요새를 잉글랜드 함대와 반텐 군사가 몇 달째 에워쌌지만, 요새는 버텼다. 그리고 지금 — 암보이나에서 함대를 끌고 돌아온 쿤이 도시에 불을 놓고 있다.'],
      ['coen', '이 땅 위에 회사의 도시를 세운다. 바타비아 — 조상의 이름을 붙이겠다. 이 바다의 장사는 우리가 정한다. 저 잉글랜드 놈들도, 반텐의 술탄도 아니다.'],
      [null, '불길 사이 좁은 길로 사람들이 밀려 나온다. 그 맨 앞에서, 금 장식을 머리에 꽂은 젊은 여인이 아이들의 손을 잡고 노인들을 이끈다. 길 끝을 네덜란드 동인도 회사 병사들이 창으로 막아섰다.'],
      ['kancana', '(자바 말로, 이어 포르투갈어로) 비켜 주세요! 이 사람들은 군사가 아니에요. 반텐으로 가는 길을 열어 주세요!']
    ]); });
    var v = await UI.ask('피란민의 길을 네덜란드 동인도 회사 병사들이 막았다', [
      { label: '병사들을 밀어내고 길을 연다', value: 'fight' },
      { label: '네덜란드 동인도 회사 대위에게 금화 ' + num(k.bribe) + '닢을 쥐여 준다', value: 'bribe', dis: s.player.gold < k.bribe },
      { label: '떠난다', value: 'leave' }], who('kancana'));
    if (v === 'leave') { later('jakatra', 'leave'); await play([[null, '제독의 배는 연기를 등지고 반탐으로 돌아갔다.']]); log('1619년 불타는 자야카르타를 두고 떠났다.'); refresh(); return true; }
    if (v === 'bribe' && s.player.gold >= k.bribe) {
      s.player.gold -= k.bribe;
      await play([[null, '네덜란드 동인도 회사 대위가 금화 자루의 무게를 손으로 가늠하더니, 병사들에게 턱짓했다. 「밤이 되기 전에 다 지나가게 해라. 우리는 아무것도 보지 못했다.」']]);
    } else {
      var r = await fight('자야카르타의 네덜란드 동인도 회사 병사들', k.soldiers, { guns: true, leader: '네덜란드 동인도 회사 대위', noSpecial: true });
      if (r !== 'win') { later('jakatra', 'lost'); await play([[null, '병사들에게 밀려났다. 여인은 사람들을 이끌고 강가의 다른 길을 찾아 연기 속으로 사라졌다.']]); log('1619년 자야카르타에서 네덜란드 동인도 회사 병사들과 싸웠지만 밀려났다.'); refresh(); return true; }
    }
    b.jakatra = v === 'bribe' ? 'bribe' : 'won';
    await withPic('ei_jakatra_kancana', '반텐 가는 길', function () { return play([
      [null, '밤새 걸어 피란민의 행렬이 반텐 땅에 닿았다. 동이 틀 무렵, 여인이 그을린 징 하나를 품에서 꺼내 가볍게 쳤다. 낮고 긴 소리가 새벽 들판에 오래 남는다.'],
      ['kancana', '저는 라덴 아유 칸차나. 자야카르타 왕가의 사람이에요. 이 징은 우리 가믈란 악단에서 건진 단 하나예요. 도시는 불탔고, 저 사람들은 그 위에 새 이름을 붙이겠지요.', 'name'],
      ['kancana', '하지만 노래는 옛 이름을 기억해요. 저는 이 노래를 들고 바다로 가고 싶어요 — 자야카르타가 어떤 도시였는지, 어디서든 연주할 수 있게. 제독님 배에 악사 자리 하나 있나요?']
    ]); });
    join('kancana', k.city); item('gamelan_gong');
    var so = fame('so', 140);
    log('1619년 쿤이 자야카르타를 불태우던 날, 자야카르타 왕가의 아가씨 라덴 아유 칸차나와 피란민들을 반텐까지 데려갔다. 칸차나가 동료가 되었다. (사교 명성 +' + so + ')');
    UI.toast('라덴 아유 칸차나가 동료가 되었다 — 음악 3 · 그림·웅변 2', 'heart', 5200);
    refresh(); return true;
  };

  // ================================================================ ⑤ 1621 반다의 비극 — 이드리스
  EI.banda = async function () {
    var b = st(), k = K().banda; b.banda = 'met';
    await withPic('ei_banda', '반다의 비극 (1621)', function () { return play([
      [null, '암보이나에서 남쪽으로 사흘 뱃길, 화산이 솟은 작은 반다 제도. 세상의 육두구는 모두 이 몇 개의 섬에서만 자란다. 그리고 지금 — 쿤의 함대가 섬들을 에워쌌다. 반다 사람들이 잉글랜드와도 육두구를 거래했다는 까닭이다.'],
      ['coen', '이 섬들의 오랑 카야들은 약속을 어겼다. 육두구는 회사에만 판다고 하지 않았던가. 본보기를 보여야 한다.'],
      [null, '— 해 질 녘, 반다네이라 섬의 요새 앞에서 원로들이 끌려 나갔다. 숲 쪽 해안에서 한 사내가 젖은 자루를 품에 안고 바다로 뛰어든다. 네덜란드 동인도 회사 병사들이 해안을 따라 쫓는다.'],
      ['idris', '(헤엄쳐 제독의 거룻배에 매달리며) 부탁이오, 이 자루만은 — 이 나무들만은 지켜야 하오!']
    ]); });
    var v = await UI.ask('묘목을 안은 사내가 거룻배에 매달렸다. 해안에서 네덜란드 동인도 회사 병사들이 다가온다', [{ label: '그를 끌어올리고 병사들을 막는다', value: 'save' }, { label: '못 본 척 노를 돌린다', value: 'no' }], me());
    if (v !== 'save') { later('banda', 'leave'); await play([[null, '거룻배를 돌렸다. 손이 미끄러져 사내는 물속으로 가라앉았다가, 멀리 바위 쪽으로 헤엄쳐 갔다.']]); log('1621년 반다에서 묘목을 안고 달아나던 사내를 못 본 척했다.'); refresh(); return true; }
    var r = await fight('반다 해안의 네덜란드 동인도 회사 병사들', k.soldiers, { guns: true, leader: '네덜란드 동인도 회사 하사관', noSpecial: true });
    if (r !== 'win') { later('banda', 'lost'); await play([[null, '해안의 병사들에게 밀렸다. 사내는 자루를 안은 채 숲속으로 몸을 숨겼다.']]); log('1621년 반다 해안에서 네덜란드 동인도 회사 병사들에게 밀려났다.'); refresh(); return true; }
    b.banda = 'won';
    await withPic('ei_banda_idris', '육두구 묘목', function () { return play([
      [null, '배가 반다를 멀리 벗어났을 때, 사내는 젖은 자루를 풀었다. 흙을 감싼 잎 속에서 어린 육두구 묘목 여섯 그루가 나왔다. 그는 그제야 무릎을 꿇고 오래 울었다.'],
      ['idris', '나는 이드리스. 반다 오랑 카야의 아들이오. 오늘 아버지가 저 요새 앞에서… (말을 잇지 못한다) 이 나무가 이 섬들에만 자라니, 저들은 섬을 통째로 가지려 하오. 이 나무가 세상 곳곳에 자란다면 아무도 한 섬의 사람들을 죽이지 않겠지.', 'name'],
      ['idris', '나는 바다를 아오. 별과 바람으로 길을 찾고, 쪽배로 화산섬 사이를 누볐소. 그대의 배에서 이 바다를 함께 읽겠소. 그리고 언젠가 이 묘목을 심을 땅을 찾겠소.']
    ]); });
    join('idris', k.city); item('nutmeg_seedling');
    var bt = fame('bt', 120);
    log('1621년 쿤의 함대가 반다를 짓밟던 날, 육두구 묘목을 안고 달아난 반다 오랑 카야의 아들 이드리스를 구했다. 이드리스가 동료가 되었다. (전투 명성 +' + bt + ')');
    UI.toast('이드리스가 동료가 되었다 — 항해술 3 · 조선기술·측량 2 · 육두구 묘목', 'heart', 5200);
    refresh(); return true;
  };

  // ================================================================ ⑥ 1623 암보이나 사건 — 에드먼드 헤일
  EI.amboyna = async function () {
    var b = st(), k = K().amboyna; b.amboyna = 'met';
    var en = S().player.nation === 'EN';
    await withPic('ei_amboyna', '암보이나 (1623)', function () { return play([
      [null, '암보이나의 빅토리아 요새. 네덜란드 동인도 회사 총독 판스페울트가 잉글랜드 상관 사람들을 반역 혐의로 붙잡았다 — 회사가 부리던 일본인 용병 시치조가 보초에게 성벽과 보초 교대를 묻고 다녔다는 것이 시작이었다. 물고문 끝에 그가 「잉글랜드 사람들과 요새를 빼앗기로 했다」고 말한 날, 상관장 가브리엘 타워슨과 상관 사람들, 일본인 용병들이 모두 사슬에 묶였다.'],
      [null, '두 나라는 전쟁을 하고 있지 않다. 네 해 전 런던에서 맺은 약정대로, 두 회사는 이 섬의 정향을 셋에 하나는 잉글랜드가, 나머지는 네덜란드가 사들이는 동업자였다. 왕도 군대도 아닌 두 회사의 일 — 그런데 감옥에서는 밤마다 물고문의 비명이 새어 나온다.'],
      ['speult', '저들이 요새를 빼앗으려 했다. 자백도 받았다. 사흘 뒤 처형한다. …그대는 이 일에 끼어들 까닭이 없을 텐데.'],
      en ? ['speult', '(제독의 깃발을 보고 눈을 가늘게 뜬다) 잉글랜드 깃발이로군. 조심하시오 — 지금 이 섬에서 잉글랜드 말을 하는 자는 모두 의심을 받소.'] : null,
      ['towerson', '(사슬을 끌며 창살에 다가와) 나는 가브리엘 타워슨, 이 섬 잉글랜드 상관의 장이오. 우리는 상관에 칼 몇 자루, 사람 스무 명뿐이오. 저 요새에는 병사가 이백이오. 이것이 반역이라면 세상에 이보다 어리석은 반역은 없을 거요.'],
      ['shichizo', '(옆 감방에서, 부러진 손가락을 감싸 쥐고 일본 말로) 성벽을 물은 건 나요. 보초 서는 날이 언제 끝나나 궁금했을 뿐이오. 그 한마디가… 이렇게 많은 사람을 묶을 줄은 몰랐소.'],
      [null, '— 감옥 창살 너머, 사슬에 묶인 금발의 젊은이가 피 묻은 장부를 끌어안고 있다. 물에 젖은 얼굴이 창백하지만 눈빛은 꺾이지 않았다.'],
      ['edmund', '그들이 원하는 말을 하면 물을 멈춘다고 했소. 다른 사람들은 그렇게 했지. 나는 하지 않았소. 장부에는 거짓을 적지 않는다 — 그것이 내가 아는 단 하나의 맹세요.'],
      ['edmund', '나는 에드먼드 헤일, 회사의 서기요. 스물넷. 집안 빚을 갚으러 동방에 왔다가 남의 나라 요새를 빼앗을 반역자가 되었구려. 하하… 어머니가 들으면 웃으시겠소.', 'name']
    ]); });
    var sp = skill('speech');
    var v = await UI.ask('에드먼드 헤일을 어떻게 할까?', [
      { label: '판스페울트 앞에서 그를 변호한다' + (sp.lv >= k.speech ? ' (웅변 ' + sp.lv + ' — ' + sp.who + ')' : ' — 웅변 ' + k.speech + '이 있어야 한다'), value: 'plead', dis: sp.lv < k.speech },
      { label: '처형 전날 밤 감옥을 깬다', value: 'break' },
      { label: '떠난다', value: 'leave' }], who('edmund'));
    if (v === 'leave') { later('amboyna', 'leave'); await play([['edmund', '…그렇소. 남의 나라 일이지. 가시오. 그래도 오늘 누군가 내 이름을 물어 주어 고마웠소.']]); log('1623년 암보이나에서 반역 누명을 쓴 잉글랜드 서기를 두고 떠났다.'); refresh(); return true; }
    if (v === 'plead' && sp.lv >= k.speech) {
      await play([
        ['P', '총독, 이 젊은이는 물고문에도 자백하지 않았소. 자백하지 않은 자를 자백했다고 적는 것은 회사의 장부를 더럽히는 일이오. 게다가 그는 장부를 적는 서기일 뿐 — 요새를 빼앗을 칼 한 자루 없소.'],
        ['speult', '(오래 침묵하더니) …두 사람은 살려 두라는 말이 이미 있었소. 그중 하나로 이 서기를 넣지. 다만 이 섬에서 데려가시오. 다시는 이 바다의 회사 장부에 이름이 오르지 않게.']
      ]);
      b.amboyna = 'plead';
    } else {
      await play([[null, '처형 전날 밤. 제독의 사람들이 요새 뒤쪽 바위를 타고 감옥 담에 닿았다. 쇠창살을 끊는 소리에 보초들이 횃불을 들고 달려온다.']]);
      var r = await fight('빅토리아 요새의 보초들', k.guards, { guns: true, leader: '보초장', noSpecial: true });
      if (r !== 'win') { later('amboyna', 'lost'); await play([[null, '보초들에게 막혀 물러났다. 감옥 창살 너머에서 젊은이가 고개를 저었다 — 오지 말라는 듯이.']]); log('1623년 암보이나에서 감옥을 깨려다 보초들에게 막혔다.'); refresh(); return true; }
      b.amboyna = 'break';
    }
    // 시치조의 마지막 편지 — 역사는 바뀌지 않는다: 그는 살 수 없다
    await play([
      [null, '감옥을 나서는 길, 옆 감방 창살 사이로 손 하나가 뻗어 나왔다. 일본인 용병 시치조다. 손가락 셋이 붕대에 감겨 있다.'],
      ['shichizo', '나는 살 수 없소. 잉글랜드 사람들 이름은 저 서기가 적어 가겠지. 그런데 우리 일본 사람들 이름은 누가 기억하겠소. 쇼군은 두 해 전에 바다 밖에서 남의 칼이 되는 일을 막았소. 그 뒤로도 남은 우리는… 이제 어느 나라 백성도 아니오.'],
      ['shichizo', '나가사키 포구, 히라도에서 건너온 뱃사람들의 골목에 어머니가 계시오. 이걸… 전해 주시겠소?']
    ]);
    var lv = await UI.ask('시치조가 접은 종이를 내밀었다', [{ label: '편지를 받는다 (나가사키의 어머니에게)', value: 'take' }, { label: '받지 않는다', value: 'no' }], who('shichizo'));
    if (lv === 'take' && item('shichizo_letter')) {
      b.letter = 'carry';
      await play([['shichizo', '고맙소. …어머니께, 시치조는 칼을 바다에 버리고 갔다고 전해 주시오.']]);
      log('암보이나 감옥에서 일본인 용병 시치조의 마지막 편지를 받았다 — 나가사키 포구의 어머니에게 전해야 한다.');
    } else if (lv === 'take') await play([[null, '소지품이 가득해 편지를 넣을 곳이 없었다. 시치조는 말없이 손을 거두었다.']]);
    else await play([['shichizo', '…그렇소. 남의 나라 사람이 들고 갈 짐은 아니지.']]);
    await withPic('ei_amboyna_edmund', '살아남은 서기', function () { return play([
      [null, '배가 암보이나를 벗어났다. 에드먼드는 갑판에 앉아 젖은 장부를 한 장 한 장 말렸다. 섬 쪽에서 북소리가 울렸다 — 남은 사람들의 처형을 알리는 소리였다. 그는 고개를 들지 않았다.'],
      ['edmund', '…잉글랜드 사람 열, 일본 사람 아홉, 포르투갈 사람 하나. 스무 사람이 죽었소. 그들 이름을 이 장부에 적어 두겠소. 거짓 없이. 런던 사람들이 이 일을 잊지 않도록.'],
      ['edmund', '두고 보시오. 이 일은 회사의 장부로 끝나지 않을 거요. 런던이 알면 왕이 알고, 왕이 알면 헤이그가 대답해야 하오. 상인들의 다툼이 두 나라의 다툼이 되는 거요.'],
      ['edmund', '그대의 배에 장부를 볼 사람이 필요하다면 — 나는 숫자 하나 틀리지 않소. 목숨을 빚졌으니, 이 빚은 장부에 적지 않고 평생 갚겠소.']
    ]); });
    join('edmund', k.city); item('hale_ledger');
    var so = fame('so', b.amboyna === 'plead' ? 160 : 80);
    log('1623년 암보이나 사건 — 반역 누명을 쓴 잉글랜드 동인도 회사의 서기 에드먼드 헤일을 ' + (b.amboyna === 'plead' ? '판스페울트 앞에서 변호해 살려 냈다' : '처형 전날 밤 감옥에서 빼냈다') + '. 에드먼드가 동료가 되었다. (사교 명성 +' + so + ')');
    UI.toast('에드먼드 헤일이 동료가 되었다 — 회계 3 · 역사학·웅변 2', 'heart', 5200);
    refresh(); return true;
  };

  // ================================================================ ⑦ 시치조의 편지 — 나가사키 (암보이나의 뒷이야기)
  EI.letter = async function () {
    var b = st(), ed = !!row('edmund');
    b.letter = 'done';
    R.removeItem('shichizo_letter');
    await withPic('ei_amboyna_letter', '나가사키의 편지', function () { return play([
      [null, '나가사키 포구 뒤 비탈, 히라도에서 건너온 뱃사람들이 모여 사는 골목. 작은 집 문간에서 흰 머리의 여인이 그물을 깁고 있다. 「시치조」라는 이름을 듣자 그물 바늘이 멈췄다.'],
      ['otane', '그 아이가 히라도에서 네덜란드 배를 탄 지 여섯 해요. 바다 건너 남의 나라 칼이 되어 은을 벌어 오겠다더니…. (편지를 펼쳐 오래 들여다본다)'],
      ['otane', '관아에서는 아무 말도 해 주지 않았소. 쇼군의 금령을 어기고 바다 밖에 남은 자는 이 나라 사람이 아니라고. 잉글랜드 왕은 죽은 백성들을 위해 화를 낸다지요. 우리 아이들을 위해서는 누가 화를 내 주나요.'],
      ed ? ['edmund', '(모자를 벗고 장부를 펼친다) 부인, 그날 함께 죽은 일본 사람 아홉의 이름을 아십니까? 이 장부에는 잉글랜드 사람들 이름만 있습니다. …그래서는 안 됩니다.'] : null,
      ed ? ['otane', '(한참 동안 손가락으로 땅에 이름을 쓴다) 시치조, 그리고 히라도 골목의 아이들…. 적어 주시오. 어느 나라 장부에라도.'] : null,
      ['otane', '(목에 걸었던 작은 부적을 풀어 제독의 손에 쥐여 준다) 바다 신사의 부적이오. 그 아이에게 주려고 했지. 바다 밖에서 죽은 이도 바다가 데려온다오. 그대 배를 지켜 줄 거요.']
    ]); });
    item('shichizo_charm');
    var so = fame('so', ed ? 90 : 60);
    log('나가사키에서 암보이나에서 처형된 일본인 용병 시치조의 마지막 편지를 그 어머니에게 전했다' + (ed ? ' — 에드먼드가 일본 사람 아홉의 이름을 장부에 적었다' : '') + '. 히라도의 부적을 받았다. (사교 명성 +' + so + ')');
    UI.toast('시치조의 편지를 전했다 — 히라도의 부적', 'scroll', 4800);
    refresh(); return true;
  };

  // ================================================================ ⑧ 런던이 들끓는다 (1624~25) — 살아 있는 증인 에드먼드
  EI.london = async function () {
    var b = st(), k = K().amboyna.london, ed = row('edmund');
    b.london = 'met';
    await withPic('ei_amboyna_london', '런던이 들끓는다 (1624)', function () { return play([
      [null, '런던, 레든홀 거리의 동인도 회사. 암보이나 소식이 닿은 뒤로 도시가 들끓는다. 거리마다 「암보이나의 참된 이야기」라는 소책자가 팔리고, 술집에서는 네덜란드 사람을 향한 욕설이 오간다. 제임스 왕은 헤이그의 의회에 범인들을 벌하라는 편지를 거듭 보냈다.'],
      ['abbot', '에드먼드 헤일! 그 섬에서 살아 돌아온 사람이 있었군. 나는 모리스 애벗, 올해 회사의 총재가 되었소. 그대의 장부가 필요하오. 다음 판 소책자에 그대의 증언을 싣겠소.'],
      ['abbot', '그리고 — 그림쟁이 그린버리에게 큰 그림도 맡겼소. 물을 붓고 불로 지지는 네덜란드 놈들. 런던 사람들이 더 크게 분노해야 왕께서 움직이시고, 헤이그가 배상하오. 그대가 본 것에 몇 줄만 보태 주면 되오.'],
      ['edmund', '(장부를 끌어안는다) 물고문은 있었습니다. 내 몸이 증거입니다. 그러나 내가 보지 않은 것까지 적을 수는 없습니다.'],
      ['abbot', '회사의 일이오, 서기. 저들은 우리 몫의 정향을 빼앗고 우리 사람들을 죽였소. 몇 줄 보탠다고 누가 다치겠소? …제독, 그대는 이 젊은이의 주인이니 말해 보시오.']
    ]); });
    var v = await UI.ask('에드먼드의 장부를 어떻게 할까?', [
      { label: '본 것만 적게 한다', value: 'truth' },
      { label: '회사가 바라는 대로 보태게 한다 (사례금 ' + num(k.pay) + '닢)', value: 'inflate' },
      { label: '장부를 회사에 넘기지 않는다', value: 'keep' }], who('abbot'));
    v = v === 'inflate' || v === 'keep' ? v : 'truth';
    b.london = v;
    var so = 0;
    if (v === 'truth') {
      await play([
        ['P', '총재, 이 사람은 물고문에도 거짓을 말하지 않았소. 회사의 소책자에서 거짓을 말하게 할 수는 없소. 본 것만으로도 런던은 충분히 분노할 거요.'],
        ['abbot', '(혀를 찬다) …고집 센 증인이로군. 좋소, 본 것만 싣지. 수고비는 받아 두시오.'],
        ['edmund', '(배로 돌아오는 길에) …고맙소, 제독. 숫자 하나 틀리지 않은 장부는 언젠가 쓰일 날이 있을 거요. 두 나라가 이 일을 셈하는 날이 오면.']
      ]);
      S().player.gold += k.truth; ed.loyal = Math.min(100, (ed.loyal || 0) + 10); item('true_relation');
      so = fame('so', 100);
    } else if (v === 'inflate') {
      await play([
        ['edmund', '(오래 제독을 바라보다가) …제독이 그리 말한다면 입은 다물겠소. 그러나 내 손으로는 한 줄도 적지 않겠소. 회사 사람이 대신 적겠지.'],
        ['abbot', '하하! 그거면 됐소. 런던이 불타오를 거요.']
      ]);
      S().player.gold += k.pay; ed.loyal = Math.max(0, (ed.loyal || 0) - k.loyal); item('true_relation');
      so = fame('so', 40);
    } else {
      await play([
        ['P', '이 장부는 에드먼드의 것이오. 그가 원하지 않는 곳에 쓰이게 하지 않겠소.'],
        ['abbot', '(얼굴이 붉어진다) 회사의 은혜를 모르는구려. 나가시오!'],
        ['edmund', '…장부는 내 손에 남았소. 언젠가 이걸 펼칠 자리가 오겠지.']
      ]);
    }
    await play([[null, '그해 겨울, 추밀원은 런던 사람들이 네덜란드 사람들을 덮칠까 봐 회사의 큰 그림을 내걸지 못하게 했다. 헤이그는 판관들을 불러 재판을 하겠다고 했지만 해가 바뀌어도 누구도 벌을 받지 않았다. 그사이 잉글랜드 회사는 향료 제도의 상관들을 거두고, 배를 수라트와 인도의 해안으로 돌렸다.']]);
    log('1624년 런던 — 암보이나의 살아 있는 증인 에드먼드 헤일과 함께 회사 총재 모리스 애벗을 만났다. ' + { truth: '본 것만 적게 했다. 금화 ' + num(k.truth) + '닢', inflate: '회사가 바라는 대로 보태게 했다. 금화 ' + num(k.pay) + '닢 — 에드먼드가 실망했다', keep: '장부를 넘기지 않았다' }[v] + (so ? ' (사교 명성 +' + so + ')' : '') + '.');
    UI.toast({ truth: '본 것만 적은 증언 — 에드먼드의 충성이 올랐다', inflate: '부풀린 소책자 — 에드먼드의 충성이 떨어졌다', keep: '장부는 에드먼드의 손에 남았다' }[v], v === 'inflate' ? 'skull' : 'scroll', 5200);
    refresh(); return true;
  };

  // ================================================================ 향료 제도의 문이 닫힌다 — js/scenes/city.js C.entryCheck
  /** 암보이나 사건 뒤 네덜란드 동인도 회사의 향료 제도 항구가 잉글랜드 제독을 막는가 */
  EI.spiceBan = function (c) {
    var s = S(), k = K().amboyna.ban; if (!s || !c || !k) return false;
    if (s.player.nation !== k.nation || k.cities.indexOf(c.id) < 0 || today() < k.from) return false;
    return R.cityOwner(c) === k.owner;
  };
  (function wrapEntry() {
    var C = G.Scenes && G.Scenes.city; if (!C || !C.entryCheck || C._eindiaWrap) return; C._eindiaWrap = true;
    var ec = C.entryCheck;
    C.entryCheck = function (c) {
      var r = ec.apply(this, arguments); if (r) return r;
      if (!EI.spiceBan(c) || (G.Sneak && G.Sneak.hasPass && G.Sneak.hasPass(c))) return null;
      var k = K().amboyna.ban;
      return { reason: 'spiceban', text: '잉글랜드 깃발이다! 암보이나의 일 뒤로 바타비아의 명령이 내려왔다 — 잉글랜드 배는 이 섬에 들이지 않는다. 정향 한 줌도 잉글랜드 손에 넘기지 마라!', bribe: k.bribe[0] + (c.size || 1) * k.bribe[1] };
    };
  })();

  // ================================================================ 날마다 — 소식 · 정산
  EI.daily = function () {
    var b = st(), out = [], s = S(); if (!b) return out;
    var t = today(), told = b.told;
    function news(key, icon, text, ok) { if (!told[key] && t >= NEWS_AT[key] && ok !== false) { told[key] = 1; out.push({ icon: icon, history: true, text: text }); } }
    news('eic', 'scroll', '【동인도 회사 특허장】 12월 31일, 엘리자베스 여왕이 「동인도 무역 런던 상인 회사」에 특허장을 내렸다. 희망봉에서 마젤란 해협까지 동쪽 바다의 장사를 열다섯 해 동안 이 회사만 한다. 첫 함대는 제임스 랭커스터가 이끈다.' + (b.eic > 0 ? ' 그대의 이름도 출자 명부에 있다.' : ''));
    var heard = s.dutchwar && s.dutchwar.told && s.dutchwar.told.voc;
    if (heard && !told.voc) told.voc = 1;   // 네덜란드 독립 전쟁 소식으로 이미 들었다
    news('voc', 'ship', '【연합 동인도 회사】 3월 20일, 네덜란드의 여섯 도시 회사가 하나로 묶여 「연합 동인도 회사」가 섰다. 스물한 해의 특허 — 누구든 몫(주식)을 사서 배와 장사에 걸 수 있고, 그 몫을 남에게 팔 수도 있다. 세상의 첫 주식회사다.');
    news('swally', 'cannon', '【수왈리 해전】 수라트 앞 수왈리에서 잉글랜드 동인도 회사의 두 배가 포르투갈 갤리온들을 물리쳤다. 이를 지켜본 무굴 황제 자한기르가 잉글랜드에 수라트 상관을 허락한다.');
    news('batavia', 'skull', '【바타비아】 네덜란드 동인도 회사의 쿤이 자야카르타를 불태우고 그 자리에 회사의 도시를 세웠다. 이름은 바타비아. 동쪽 바다 네덜란드 동인도 회사의 머리가 된다.');
    news('banda', 'skull', '【반다의 비극】 쿤의 함대가 반다 제도를 정복했다. 오랑 카야들이 처형되고 섬사람 대부분이 죽거나 끌려가거나 달아났다. 육두구 숲은 회사가 들여온 노예들이 일구게 된다.');
    news('amboyna', 'skull', '【암보이나 사건】 암보이나의 네덜란드 동인도 회사 총독이 잉글랜드 상관 사람들과 일본인 용병들을 반역 혐의로 고문하고, 잉글랜드 사람 열·일본 사람 아홉·포르투갈 사람 하나를 처형했다. 두 나라는 전쟁 중이 아니다 — 두 회사 사이의 피다. 잉글랜드 동인도 회사는 향료 제도에서 물러나 인도로 눈을 돌린다.' + (s.player.nation === 'EN' ? ' 이제 네덜란드 회사의 향료 제도 항구는 잉글랜드 배를 들이지 않는다.' : ''));
    news('london', 'scroll', '【런던이 들끓는다】 암보이나 소식이 런던에 닿았다. 잉글랜드 동인도 회사가 찍은 소책자 「암보이나의 참된 이야기」가 거리마다 팔리고, 제임스 왕은 헤이그의 의회에 범인들을 벌하라고 거듭 요구한다. 전쟁도 아닌 두 회사의 다툼이 두 나라 사이의 일이 되었다.');
    news('westminster', 'scroll', '【웨스트민스터 조약 — 암보이나의 배상】 첫 영국·네덜란드 전쟁을 끝낸 조약에 따라 두 나라 중재 위원들이 셈을 마쳤다. 서른한 해 전 암보이나에서 죽은 잉글랜드 사람들의 유족에게 네덜란드 동인도 회사가 3,615파운드를 물어 준다. 함께 죽은 일본 사람 아홉의 이름은 어느 조약에도 없다.'
      + (b.london === 'truth' && row('edmund') ? ' 중재 위원들 앞에 놓인 증거 가운데 에드먼드 헤일의 장부도 있었다.' : ''));
    // 정산: 잉글랜드 첫 항해의 귀환 · VOC 첫 배당 (메이스로 받아 팔아) — 그날 회사 주식을 쥔 만큼 (G.Company.special)
    var CO = G.Company, ce = G.COMPANY && G.COMPANY.eic, cv = G.COMPANY && G.COMPANY.voc;
    if (CO && ce && !b.eicPaid && t >= K().eic.payAt) {
      var r1 = CO.special(ce, ce.face * (K().eic.ret - 1)); b.eicPaid = r1.gold || -1;
      if (r1.gold) out.push({ icon: 'coin', history: true, text: '【동인도 회사의 정산】 랭커스터의 첫 함대가 후추를 가득 싣고 돌아왔다. 주주들에게 이익을 나눈다 — 1주에 금화 ' + num(ce.face * (K().eic.ret - 1)) + '닢, 그대의 ' + r1.n + '주에 금화 ' + num(r1.gold) + '닢. 주식은 그대로 쥐고 있다.' });
    }
    if (CO && cv && !b.vocDiv && t >= K().voc.divAt) {
      var r2 = CO.special(cv, cv.face * K().voc.div); b.vocDiv = r2.gold || -1;
      if (r2.gold) out.push({ icon: 'coin', history: true, text: '【네덜란드 동인도 회사의 첫 배당】 연합 동인도 회사가 처음으로 배당을 냈다 — 액면의 75%를 돈이 아니라 메이스(육두구 껍질)로! 그대의 ' + r2.n + '주 몫을 상인에게 넘겨 금화 ' + num(r2.gold) + '닢을 받았다.' });
    }
    return out;
  };

  // ================================================================ 도시에 들어설 때 · 수첩
  function eicOpen() { var b = st(), k = K().eic, t = today(), win = G.VoyagePlans ? G.VoyagePlans.window(k, true) : k; return !!(b && !b.eic && cooled('eic') && cityNow() === k.city && t >= win.from && t <= win.to); }
  function vocOpen() { var b = st(), k = K().voc, t = today(), win = G.VoyagePlans ? G.VoyagePlans.window(k, true) : k; return !!(b && !b.voc && cooled('voc') && cityNow() === k.city && t >= win.from && t <= win.to); }
  /** 시치조의 편지를 지니고 나가사키에 들어섰다 */
  function letterOpen() { var b = st(); return !!(b && b.letter === 'carry' && R.hasItem('shichizo_letter') && cityNow() === K().amboyna.letter); }
  /** 1624~25 런던 — 암보이나에서 건진 에드먼드가 배에 있다 */
  function londonOpen() {
    var b = st(), k = K().amboyna.london, t = today();
    return !!(b && !b.london && (b.amboyna === 'plead' || b.amboyna === 'break') && row('edmund') && cityNow() === k.city && t >= k.from && t <= k.to);
  }
  EI.pending = function () {
    var s = S(); if (!s || !s.loc || s.loc.mode !== 'city') return false;
    return eicOpen() || vocOpen() || open('swally', 'mariam') || open('jakatra', 'kancana') || open('amboyna', 'edmund') || open('banda', 'idris') || letterOpen() || londonOpen();
  };
  EI.check = async function () {
    if (EI._busy) return false; EI._busy = true;
    try {
      if (eicOpen()) await EI.eic();
      else if (vocOpen()) await EI.voc();
      else if (open('swally', 'mariam')) await EI.swally();
      else if (open('jakatra', 'kancana')) await EI.jakatra();
      else if (open('amboyna', 'edmund')) await EI.amboyna();
      else if (open('banda', 'idris')) await EI.banda();
      else if (letterOpen()) await EI.letter();
      else if (londonOpen()) await EI.london();
    } catch (e) { console.error(e); }
    EI._busy = false;
    return true;
  };
  EI.html = function () {
    var s = S(), b = s && s.eindia; if (!b) return '';
    var li = [];
    if (b.eic > 0 && !b.eicPaid && shares('eic')) li.push('잉글랜드 동인도 회사 출자 금화 ' + num(b.eic) + '닢 · 주식 ' + shares('eic') + '주 — 랭커스터의 첫 함대가 돌아오면 이익 배당');
    if (b.letter === 'carry' && R.hasItem('shichizo_letter')) li.push('시치조의 마지막 편지 — 나가사키 포구, 히라도 뱃사람들의 골목에 사는 어머니에게 전한다');
    var lk = K().amboyna.london, t = today();
    if (!b.london && (b.amboyna === 'plead' || b.amboyna === 'break') && row('edmund') && t >= lk.from && t <= lk.to) li.push('암보이나 소식에 런던이 들끓는다 — 살아 있는 증인 에드먼드와 함께 런던의 동인도 회사에 가 본다 (' + Math.floor(lk.to / 10000) + '년 끝까지)');
    if (b.voc > 0 && !b.vocDiv && shares('voc')) li.push('네덜란드 동인도 회사 주식 ' + shares('voc') + '주 (청약 금화 ' + num(b.voc) + '닢) — 1610년 첫 배당을 기다린다');
    if (!li.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">동인도 회사</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._eindiaHtml) { G.Court._eindiaHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + EI.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._eindia) return;
    W._eindia = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(EI.daily()); } catch (e) { console.error(e); } return out; };
  })();
})(window.G = window.G || {});
