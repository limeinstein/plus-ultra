/* 일기토에서 쓰는 지역별 검술. 무기 장기와 상성은 공통으로 두고 수의 이름과 받아칠 방향을 고른다. */
(function (G) {
  'use strict';
  var schools = {}, bySprite = {};
  function school(id, name, moves, guard, counter, reply, first, specials, tactics, sprites) {
    schools[id] = {
      id: id, name: name, guard: guard, reply: reply,
      moves: { slash: moves[0], thrust: moves[1], bash: moves[2] },
      special: { slash: specials[0], thrust: specials[1], bash: specials[2] },
      tech: { first: first, flank: counter, persuade: tactics[0], lure: tactics[1], feint: tactics[2], secret: tactics[3] }
    };
    sprites.split(' ').forEach(function (k) { bySprite[k] = id; });
  }
  school('eu', '서양 검술', ['컷','런지','폼멜 치기'], '가드', '패링', 'thrust', '스톱 히트',
    ['물리네','플레슈','크러싱 블로'], ['설득','유인','거짓퇴각','비밀무기'],
    'd_artagnan athos aramis cortes columbus spanish_soldier castilla_f eng_log lisboa_pilot voc_pilot');
  school('kr', '조선 검법', ['엇베기','바로찌르기','내려치기'], '올려막기', '흘려베기', 'slash', '선제베기',
    ['연환삼세','일자관통','산을 가르는 칼'], ['항복 권유','틈 보이기','거짓퇴각','숨긴 무기'],
    'joseon_swordsman joseon_courier ganghui soyoung pr_hongryeon');
  school('jp', '일본 도술', ['케사기리','츠키','멘우치'], '우케', '스리아게', 'bash', '데바나',
    ['삼단베기','일점 찌르기','정면 일도'], ['납도 권유','틈 열기','물러서기','암기'],
    'samurai pr_murakami');
  school('cn', '중국 검술', ['횡소','직자','벽검'], '격검', '발검 반격', 'thrust', '선수검',
    ['연환삼검','관일검','벽산검'], ['권항','유적','거짓 패주','암기'],
    'guan_yu zhang_fei pr_yangyandi pr_chenshang pr_wangzhi pr_limahong pr_chingshih pr_xiaojiao');
  school('is', '서아시아 곡도술', ['호월베기','파고들기','칼등치기'], '날 세우기', '돌려베기', 'slash', '초승달베기',
    ['세 갈래 달','매의 부리','곡도 강타'], ['휴전 교섭','간격 열기','위장 후퇴','숨긴 무기'],
    'barbary_corsair arslan ar_firuze ar_gulizar ar_aylin scheherazade ottoman_pilot djerba_f pr_hayreddin pr_turgut pr_oruc pr_hurra pr_fatima');
  school('in', '인도 도술', ['원호베기','엇찌르기','자루치기'], '감아막기', '감아치기', 'bash', '선회베기',
    ['회전 삼연격','송곳 돌진','철퇴 내려치기'], ['투항 권유','헛디딤 유도','뒷걸음질','비밀무기'],
    'indian_warrior pr_angre');
  school('se', '동남아 도술', ['올려긋기','역수찌르기','밀어치기'], '비껴막기', '걷어베기', 'slash', '맞베기',
    ['파도 세 겹','뱀의 송곳니','폭포 치기'], ['설득','허점 유인','위장 후퇴','숨긴 무기'],
    'vietnamese_woman pr_galesong pr_dewi pr_praphai');
  school('af', '아프리카 전법', ['휘어베기','디뎌찌르기','후려치기'], '받쳐막기', '쳐내기', 'thrust', '선제 돌입',
    ['바람 세 갈래','뿔 찌르기','땅울림'], ['휴전 제의','발 묶기','거짓퇴각','비밀무기'],
    'african_warrior pr_amina pr_rahima');
  school('am', '아메리카 전법', ['가로베기','뻗어찌르기','찍어치기'], '가로막기', '밀어치기', 'bash', '뛰어치기',
    ['회오리베기','매의 급강하','바위 쪼개기'], ['투항 권유','덫 유인','거짓 패주','숨긴 무기'],
    'mesoamerican_warrior native_chief');
  // 각 지역의 세 가지 싸움새. 역사상의 문파 이름 대신 전투 화면에서 알아볼 수 있는 특징을 쓴다.
  var ways = {
    eu:['정면 겨눔','짧은 런지','큰 원 베기'], kr:['중단 겨눔','잔걸음','큰 엇베기'],
    jp:['중단세','파고들기','상단세'], cn:['중단 검세','비껴딛기','넓은 횡소'],
    is:['곡도 겨눔','감아 흘리기','큰 돌려베기'], in:['원호 겨눔','교차 디딤','큰 선회'],
    se:['낮은 겨눔','빠른 역수','깊은 디딤'], af:['받쳐 막기','엇딛기','큰 후려치기'],
    am:['가로 겨눔','치고 빠지기','큰 찍기']
  };
  var preferred = {};
  function assign(key, ids) { ids.split(' ').forEach(function (id) { preferred[id] = key; }); }
  assign('even', 'main_admiral jessica joseon_swordsman soyoung samurai guan_yu arslan indian_warrior vietnamese_woman african_warrior mesoamerican_warrior athos ar_aylin');
  assign('quick', 'joseon_courier pr_hongryeon pr_murakami pr_chingshih pr_xiaojiao ar_firuze pr_hurra pr_angre pr_dewi pr_amina native_chief d_artagnan castilla_f redhair_pirate pr_bonny pr_rackham pr_omalley');
  assign('heavy', 'ganghui zhang_fei pr_wangzhi ar_gulizar pr_hayreddin pr_galesong pr_rahima aramis cortes soldier_f blonde_pirate pr_read pr_teach pr_morgan');
  function method(f, player) {
    var weapon = f.weaponId || (f.admiral && player.equip && player.equip.weapon);
    if (['katar','kris','estoc'].indexOf(weapon)>=0) return 'quick';
    if (['twohand','broadsword','flamberge','guandao','macuahuitl'].indexOf(weapon)>=0) return 'heavy';
    var id = f.spriteId, sp = f.portrait || {};
    var named = f.sprite || f.admiral || /^pr_|^ar_/.test(id) || G.DUEL_ART.byName[f.name] === id;
    if (named && preferred[id]) return preferred[id];
    // 공용 그림을 쓰는 동료는 저장 ID, 일반 상대는 초상의 씨앗을 쓴다. 판정 난수는 소비하지 않는다.
    var key = String((f.m && f.m.id) || f.id || f.hist || (named && id) || sp.seed || f.name || id);
    var h = 0;
    for (var i=0;i<key.length;i++) h = (Math.imul(31,h)+key.charCodeAt(i)) >>> 0;
    return ['even','quick','heavy'][h%3];
  }
  function description(f) {
    return f.school.name+' · '+ways[f.school.id][f.method==='heavy'?2:f.method==='quick'?1:0];
  }
  var styles = { ib:'eu', ne:'eu', it:'eu', gr:'eu', ru:'eu', co:'eu', pe:'is', sw:'is', st:'is',
    tr:'af', az:'am', an:'am', na:'am' };
  var nation = { KR:'kr', OT:'is', JP:'jp', CN:'cn', PT:'eu', ES:'eu', EN:'eu', NL:'eu', FR:'eu' };
  function region(k) {
    return Object.prototype.hasOwnProperty.call(schools, k) ? k : styles[k] || nation[k];
  }
  function pick(f, here, player) {
    var sp = f.portrait || {}, id = f.spriteId;
    var weapon = f.weaponId || (f.admiral && player.equip && player.equip.weapon);
    var origin = region(f.origin) || region(sp.style) || region(f.m && G.MATE[f.m.id] && G.MATE[f.m.id].style);
    // 실제 소지한 지역 무기, 고유 인물, 출신, 현지 순. 공용 대역 그림은 원래 인물의 양식을 우선한다.
    var blade = { katana:'jp', guandao:'cn', shamshir:'is', katar:'in', firangi:'in', kris:'se', macuahuitl:'am', shotel:'af' };
    var known = f.sprite || f.admiral || /^pr_|^ar_/.test(id) || G.DUEL_ART.byName[f.name] === id;
    return schools[blade[weapon] || (known && bySprite[id]) || origin || (f.admiral && nation[player.nation]) ||
      region(here) || bySprite[id] || 'eu'] || schools.eu;
  }
  // 공용 전투원으로 대신 그릴 때도 실제 제독·동료의 보법을 따른다.
  var women = ('soyoung jessica ar_firuze ar_gulizar ar_aylin cinderella snow_white sleeping_beauty ' +
    'little_mermaid elizaveta scheherazade redhair_pirate blonde_pirate east_asian_attendant vietnamese_woman chief_sea_2').split(' ');
  function female(f, player) {
    var id = f.spriteId, mate = f.m && G.MATE[f.m.id];
    if (G.FX.duel.stature.giants[id]) return false;
    if (f.admiral && !f.sprite) return G.R.heroFemale(player);
    var sex = f.g || (mate && mate.g) || (f.m && f.m.g);
    if (sex) return sex === 'f';
    var pirate = (G.SEA_PIRATES || []).find(function (p) { return p.id === id; });
    if (pirate && pirate.g) return pirate.g === 'f';
    if (/_f$/.test(id) || women.indexOf(id) >= 0) return true;
    return !f.sprite && !!(f.portrait && f.portrait.g === 'f');
  }
  G.DuelSchools = { all: schools, pick: pick, female: female, method: method, description: description };
})(window.G = window.G || {});
