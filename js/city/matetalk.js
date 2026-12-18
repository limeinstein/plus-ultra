/* 부하와 이야기 — 술집·여관의 「부하와 이야기」 (G.MateTalk)
   · 데리고 다니는 부하 한 사람과 마주 앉는다: 요즘 이야기(하루 한 번 충성↑), 살아온 이야기(실존 인물은 인물 이야기, 철새는 제 이야기),
     한잔 사기(하루 한 번), 물건 전달(호감용 선물은 소비·그 밖의 물건은 동료가 보관), 여성 부하에게는 청혼, 마녀에게는 점괘.
   · 여성 부하의 호감: s.mates[i].aff (0~100). 호감이 BALANCE.mateTalk.wedAff 이상이고 약속 반지가 있으면 청혼할 수 있다.
     결혼하면 부하에서 물러나 고향 자택에서 기다린다 (s.player.wife = 그 항해사 ID — family.js가 여급과 똑같이 다룬다). */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, C = G.Scenes.city;
  var MT = {};
  G.MateTalk = MT;
  function S() { return G.Game.state; }
  function cfg() { return (G.BALANCE && G.BALANCE.mateTalk) || {}; }
  function T() { return C.B.tavern; }
  function heart(a) { var n = Math.round((a || 0) / 20); return '♥♥♥♥♥'.slice(0, n) + '♡♡♡♡♡'.slice(0, 5 - n); }
  MT.heart = heart;
  /** 이 부하와 애정선(호감·청혼)이 있나 — 남성 제독은 여성 부하, 여성 제독은 남성 부하 (js/systems/husbands.js).
      아이·동생·이미 짝이 있는 부하(d.minor · d.sib · d.wed)는 누구에게도 없다. 여성 제독과 여성 부하 사이에도 없다 (2026-11-23) */
  MT.loveable = function (d) {
    if (!d) return false;
    return G.R.heroFemale() ? !!(G.Husbands && G.Husbands.loveable(d)) : d.g === 'f' && !d.sib && !d.minor && !d.wed;
  };

  /** 술집·여관 메뉴 한 줄 */
  MT.menuItem = function (c) {
    var n = S().mates.length;
    return { label: '부하와 이야기', manual: true, work: 'chat', icon: 'people', sub: n ? n + '명' : '없다', dim: !n, onClick: function () { return MT.open(c); } };
  };

  MT.open = function (c) {
    return G.MateBook.open(c);
  };

  function lines(d, m) {
    var lo = m.loyal || 70, f = d.g === 'f', aff = m.aff || 0;
    if (f && aff >= 80 && MT.loveable(d)) return ['제독… 요즘은 바다보다 당신 얼굴을 더 자주 보게 되네요.', '다음 항구에 닿으면, 잠깐 둘이서 걸어요.', '당신 배에 오르길 정말 잘했어요.'];
    if (f && aff >= 50 && MT.loveable(d)) return ['제독과 이야기하는 시간이 제일 좋아요.', '오늘은 파도가 잔잔해서 기분이 좋아요. 당신 덕분인가 봐요.'];
    if (f) return lo >= 80 ? ['제독과 함께라면 세상 끝이라도 갈 거예요.', '요즘 배 위가 즐거워요. 다음 바다는 어디예요?'] : lo >= 50 ? ['그럭저럭 지낼 만해요.', '다음 항구에서는 좀 쉬었으면 좋겠어요.', '선원들이 저를 조금씩 믿어 주는 것 같아요.'] : ['솔직히 요즘 마음이 좀 떠 있어요…', '급료가 조금만 더 오르면 좋겠어요.'];
    if (lo >= 80) return ['제독과 함께라면 세상 끝이라도 가겠소.', '요즘 배 위가 즐겁소. 다음 바다는 어디요?', '선원들도 제독을 믿고 있소. 나도 그렇고.'];
    if (lo >= 50) return ['그럭저럭 지낼 만하오.', '선원들 사이에 별 탈은 없소. 식량만 넉넉하면 되오.', '다음 항구에서는 좀 쉬었으면 좋겠군.'];
    return ['솔직히 요즘 마음이 좀 떠 있소…', '급료가 조금만 더 오르면 좋겠소.', '이 항해가 언제 끝날지 모르겠군.'];
  }
  // 요령 한마디 [남자 말씨, 여자 말씨]
  /** 말투 (js/systems/voice.js) — 없으면 예전 말 */
  function VO() { return G.Voice; }
  function tipOf(d) { return (VO() && VO().tip(d)) || tip(d); }
  function tip(d) {
    var sk = d.sk || {}, f = d.g === 'f', t;
    if (sk.nav >= 2) t = ['긴 항해 전에는 물을 넉넉히 싣게. 바람이 멎으면 물이 먼저 바닥나는 법이지.', '긴 항해 전에는 물을 넉넉히 실어요. 바람이 멎으면 물이 먼저 바닥나거든요.'];
    else if (sk.med >= 2) t = ['괴혈병은 신 과일과 싱싱한 채소로 막을 수 있소. 항구에 닿으면 꼭 챙기시오.', '괴혈병은 신 과일과 싱싱한 채소로 막을 수 있어요. 항구에 닿으면 꼭 챙기세요.'];
    else if (sk.acct >= 2) t = ['멀리 갈수록 값이 오르지만, 상하는 물건은 오래 싣지 마시오.', '멀리 갈수록 값이 오르지만, 상하는 물건은 오래 싣지 마세요.'];
    else if (sk.sword >= 2) t = ['일기토에서는 상대의 첫 수를 흘려 보내는 게 좋소. 급한 놈은 제풀에 무너지지.', '일기토에서는 상대의 첫 수를 흘려 보내는 게 좋아요. 급한 사람은 제풀에 무너지거든요.'];
    else if (sk.gun >= 2) t = ['바람을 등지고 쏘면 포연이 눈을 가리지 않소.', '바람을 등지고 쏘면 포연이 눈을 가리지 않아요.'];
    else if (sk.theo >= 2) t = ['낯선 땅의 사람들에게도 그들의 신이 있소. 존중하면 길이 열리지.', '낯선 땅의 사람들에게도 그들의 신이 있어요. 존중하면 길이 열려요.'];
    else if (sk.survey >= 2) t = ['곶마다 방위를 적어 두면 돌아올 때 길을 잃지 않소.', '곶마다 방위를 적어 두면 돌아올 때 길을 잃지 않아요.'];
    else if (sk.ship >= 2) t = ['자재를 넉넉히 실어 두시오. 바다 위에서 배를 고칠 수 있으니.', '자재를 넉넉히 실어 두세요. 바다 위에서도 배를 고칠 수 있어요.'];
    else if (sk.speech >= 2) t = ['처음 가는 항구에서는 먼저 웃고, 나중에 흥정하시오.', '처음 가는 항구에서는 먼저 웃고, 흥정은 나중에 해요.'];
    else t = ['바다는 늘 한 걸음 앞을 보는 사람 편이지.', '바다는 늘 한 걸음 앞을 보는 사람 편이에요.'];
    return t[f ? 1 : 0];
  }
  /** 마주 앉았을 때 부하가 먼저 건네는 말 — 충성·호감 수치는 고르는 목록에 이미 있으니 말로만 (QA 2026-10-11) */
  function greet(d, m, f) {
    var lo = m.loyal || 70, a = m.aff || 0, L;
    if (f && a >= 70 && MT.loveable(d)) L = ['오셨어요, 제독? 마침 이야기 상대가 필요했어요.', '제독이 먼저 불러 주시니 기분이 좋네요.', '무슨 일이세요? 얼굴 보니 좋은 일인가 봐요.'];
    else if (lo < 45) L = f ? ['…무슨 일이세요?', '부르셨어요? 할 말이 있으면 빨리 해 주세요.'] : ['…무슨 일이오?', '부르셨소? 용건부터 들읍시다.'];
    else if (lo >= 85) L = f ? ['부르셨어요, 제독? 언제든 말씀하세요.', '제독, 한숨 돌리시는 거예요? 저도 같이 쉴게요.'] : ['부르셨습니까, 제독? 언제든 말씀하십시오.', '제독, 잠깐 쉬어 가시는 겁니까? 저도 한숨 돌리지요.'];
    else L = f ? ['부르셨어요, 제독?', '무슨 일이세요, 제독?', '네, 제독. 듣고 있어요.'] : ['부르셨소, 제독?', '무슨 일이오, 제독?', '예, 제독. 말씀하시오.'];
    return U.pickFresh ? U.pickFresh('mt:greet:' + d.id, L) : U.pick(L);
  }
  function speaker(d, emotion, asking) {
    var who = T().mateSpeaker(d), o = {}, k; for (k in who) o[k] = who[k];
    o.layout = 'duo'; o.side = 'right'; o.partner = T().playerSpeaker(); o.emotion = emotion || 'warm';
    // 데리고 다니는 부하는 이미 제독과 말이 통한다 — 낯선 말 흉내·통역 없이 그대로 (QA 2026-10-11)
    o.lang = 3; o.li = null;
    if (asking) o.choiceSide = 'left';
    return o;
  }

  /* 호감용 선물은 기존 남녀 분류대로 소비한다. 무기·도구·악기 등은 남녀 모두 소지품으로 받는다. */
  MT.giftValue = function (d) {
    if (d.kind === 'weapon' || d.kind === 'armor') return d.rare && !d.price ? 30 : Math.min(30, Math.max(4, Math.round((d.price || 0) / 250)));   // 검·방어구: 값 250닢마다 1 (4~30)
    return d.gv || 0;
  };
  MT.giftsFor = function (md) {
    var s = S(), eq = s.player.equip || {}, keep = {}, m = s.mates.filter(function (x) { return x.id === md.id; })[0];
    if (eq.weapon) keep[eq.weapon] = 1; if (eq.armor) keep[eq.armor] = 1;
    return s.player.items.filter(function (it) {
      if (keep[it.id]) { keep[it.id] = 0; if (R.itemQty(it) <= 1) return false; }
      return R.canGiveMateItem(m, it);
    });
  };
  /** 수첩과 술집이 함께 쓰는 물건 전달 창. 제독 소지품의 한 개만 넘긴다. */
  MT.give = async function (m) {
    var d = m && G.MATE[m.id]; if (!d || S().mates.indexOf(m) < 0) return null;
    var gifts = MT.giftsFor(d), cf = cfg(), room = G.Cabins.roomOf(m);
    if (!gifts.length) { UI.toast('줄 수 있는 물건이 없습니다. 착용 중인 마지막 장비와 장식으로 쓸 수 없는 증거품, 청혼 반지는 제독이 보관합니다.', 'info', 4200); return null; }
    var gi = await UI.choose(d.name + '에게 물건을 준다', gifts.map(function (it, i) {
      var gd = G.ITEM[it.id], qty = R.itemQty(it), kind = R.decorKind(it);
      var use = kind ? (room ? G.Cabins.decorLabel(room, kind) : '선실 장식') : R.affinityGift(it) ? '선물로 소모' : '동료가 보관';
      return { label: U.esc(R.itemName(it)) + (qty > 1 ? ' <small>보유 ' + qty + '개</small>' : '') + ' <small class="muted">' + U.esc(G.ITEM_KIND[gd.kind] || gd.kind) + '</small>', right: use, value: i, icon: R.affinityGift(it) ? 'heart' : 'chest', thumb: G.Img.itemSrc(it) };
    }), { width: 620 });
    if (gi == null) return null;
    var it = gifts[gi], result = R.giveMateItem(m, it); if (!result) return null;
    var gd = G.ITEM[it.id], gv = MT.giftValue(gd), f = d.g === 'f', opp = f !== G.R.heroFemale(), lo0 = m.loyal == null ? 70 : m.loyal, af0 = m.aff || 0;
    // 무기·갑옷은 예전처럼 충성만, 호감은 소모한 호감용 선물에서만 오른다.
    if (gv > 0 && (result.consumed || gd.kind === 'weapon' || gd.kind === 'armor')) {
      R.setLoyal(m, lo0 + (opp || !f ? Math.max(cf.giftLoyalMin || 3, Math.round(gv * (cf.giftLoyal == null ? 0.6 : cf.giftLoyal))) : 2));
      if (result.consumed && MT.loveable(d)) m.aff = Math.min(100, af0 + (G.Hell ? G.Hell.aff(gv + R.skill('craft')) : gv + R.skill('craft')));   // 호감은 애정선이 있는 부하에게만 (여성 제독은 남성 부하의 남자 선물로)
    }
    var note = result.consumed ? '선물로 사용했다' : '소지품으로 보관한다';
    if (room && R.decorKind(result.item)) note = G.CABIN[room].name + '에 전시한다';
    if (m.loyal > lo0) note += ' · 충성 +' + (m.loyal - lo0);
    if ((m.aff || 0) > af0) note += ' · 호감 +' + (m.aff - af0);
    UI.toast(d.name + ' — ' + R.itemName(result.item) + ' 1개 · ' + note, result.consumed ? 'heart' : 'chest', 4200);
    G.State.log(d.name + '에게 ' + R.itemName(result.item) + ' 1개를 주었다 — ' + note + '.');
    if (G.Game.refreshHud) G.Game.refreshHud();
    return result;
  };
  var MEN_THANKS = {
    weapon: ['이건… 좋은 칼이군. 제독의 이름에 먹칠하지 않게 쓰겠소.', '손에 착 감기는구려. 다음 싸움에서는 이걸로 제독 곁을 지키겠소.'],
    armor: ['이런 갑옷을 내게? 이제 칼끝 따위는 무섭지 않소.', '제 몸 아끼라는 뜻으로 알겠소. 고맙소, 제독.'],
    drink: ['오, 이 술은! 오늘 밤 제독의 건강을 위해 한잔하겠소.', '크으, 냄새만 맡아도 취하는군. 아껴 마시겠소… 아마도.'],
    game: ['이걸로 선원들 주머니를 좀 털어 볼까. 고맙소, 제독!', '심심하던 참이었소. 다음에 한 판 붙읍시다, 제독.'],
    toy: ['허, 이런 걸 다… 어릴 적 생각이 나는군. 고맙소.', '뭘 이런 걸 다. …그래도 눈을 못 떼겠구려.']
  };

  /** 한 사람과 마주 앉는다 */
  MT.talk = async function (c, m) {
    var s = S(), d = G.MATE[m.id], cf = cfg(); if (!d) return;
    var f = d.g === 'f', today = U.dateNum(s.date);
    // 아이(d.minor: 게르다·심청)는 동생처럼 호감·청혼이 없다 — 옛 저장에 쌓인 호감은 조용히 비운다 (QA 2026-10-23)
    var noLove = !!(d.sib || d.minor || d.wed);   // d.wed: 이미 짝이 있는 부하 (셰익스피어와 앤 — js/data/globe.js)
    if (d.minor && m.aff) m.aff = 0;
    function say(t, e) { return UI.say(t, speaker(d, e, false)); }
    function ask(t, ch) { return UI.ask(t, ch, speaker(d, 'warm', true)); }
    var turn = 0;
    var love = MT.loveable(d), wedH = !!(G.Husbands && G.Husbands.is(d.id));   // 애정선이 있는 부하 · 이미 남편인 부하
    function gainAff(n) { if (love) m.aff = Math.min(100, (m.aff || 0) + (G.Hell ? G.Hell.aff(n) : n)); }
    for (;;) {
      if (turn && G.CityWork.tired()) return;
      var bio = G.Bio && G.Bio.find(d.name);
      var opts = [{ label: '요즘 어떤가', value: 'chat' }, { label: '살아온 이야기', value: 'life' }];
      // 이벤트로 얻은 부하는 저만의 옛이야기를 하나씩 들려준다 (js/systems/voice.js · js/data/voices_a·b·c.js)
      if (VO() && VO().hasStories(d)) opts.push({ label: '옛이야기를 청한다', value: 'tale' });
      opts.push({ label: '한잔 산다', value: 'drink' });
      if (G.FamEv && G.FamEv.canMateDate(d)) opts.push({ label: wedH ? '둘이서 시간을 보낸다' : '데이트를 청한다', value: 'familyDate' });
      if (d.witch) opts.push({ label: '점괘를 본다', value: 'fortune' });
      var w2 = G.Wives && G.Wives.of(d.id);     // 둘째 부인으로 함께 다니는 사람 (js/systems/wives.js)
      opts.push({ label: '선물한다', value: 'gift' });   // 수첩의 물건 전달과 같은 창
      // 여성 제독은 여성 부하에게 청혼하지 않는다 (2026-11-23). 옛 저장에서 이미 둘째 부인인 사람의 「집으로 보낸다」는 남긴다
      if (!f && love && !wedH && G.R.heroFemale() && !R.isClergy(d)) opts.push({ label: '청혼한다', value: 'wed', dis: !((m.aff || 0) >= (cf.wedAff || 90)) });
      if (f && !noLove && (w2 || (!G.R.heroFemale() && !R.isClergy(d)))) opts.push(w2 ? { label: '집으로 보낸다', value: 'w2home' } : { label: '청혼한다', value: 'wed', dis: !((m.aff || 0) >= (cf.wedAff || 90)) });
      opts.push({ label: '그만둔다', value: null });
      var v = await ask(turn++ ? ((VO() && VO().again(d)) || U.pick(f ? ['또 무슨 이야기를 할까요?', '더 하실 말씀 있으세요?', '다른 건요, 제독?'] : ['또 무슨 이야기를 할까?', '더 할 말이 있소?', '다른 용건은 없소, 제독?'])) : ((VO() && VO().greet(d, m)) || greet(d, m, f)), opts);
      if (!v) return;
      if (v === 'familyDate') { await G.FamEv.mateDate(c, d); continue; }
      if (v === 'chat') {
        G.CityWork.spend('chat');
        var hl = !f && love && G.Husbands && G.R.heroFemale() ? G.Husbands.chatLine(d, m) : null;   // 여성 제독에게 마음이 있는 남성 부하·남편의 말
        await say(hl || (VO() && VO().chat(d, m)) || U.pick(lines(d, m)), love && (m.aff || 0) >= 50 ? 'happy' : 'warm');
        if (m.chat !== today) {
          m.chat = today; m.loyal = Math.min(100, (m.loyal || 70) + (cf.chatLoyal || 1)); gainAff(cf.chatAff || 2);
          if (U.chance(0.35)) {
            var dd = T().rumour(c);
            if (dd && G.Disc.addHint(dd.id, 'mate:' + d.id)) { await say((f ? '그러고 보니 이런 이야기를 들었어요. ' : '그러고 보니 이런 이야기를 들었소. ') + G.Disc.hintText(dd), 'warm'); UI.toast('단서를 얻었다: 「' + dd.name + '」', 'scroll'); }
            else await say(tipOf(d), 'warm');
          } else await say(tipOf(d), 'warm');
        }
      } else if (v === 'life') {
        G.CityWork.spend('visitFriend');
        if (bio) { await say((VO() && VO().lifeIntro(d)) || (f ? U.pick(['제 이야기요? 길어질 텐데 괜찮겠어요?', '그 이야기를 하려면 한 잔 더 있어야겠네요.']) : d.wd ? '내 이야기? 별로 대단할 건 없소만…' : U.pick(['내 지난 이야기라… 길어질 텐데 괜찮겠소?', '그 이야기를 하려면 술이 한 잔 더 필요하겠군.'])), 'warm'); await G.Bio.show(d.name, { portrait: G.Scenes.mateSpec(d.id) }); }
        else { var li = VO() && VO().unique(d) && VO().lifeIntro(d); if (li) await say(li, 'warm'); await say(d.story || d.desc, 'warm'); }
      } else if (v === 'tale') {
        // 옛이야기: 차례대로 한 편씩. 처음 듣는 이야기면 충성 +1 (한 편에 한 번)
        var tl = VO().nextStory(d, m);
        if (tl) {
          G.CityWork.spend('visitFriend');
          await say(['<b>「' + tl.t + '」</b> <small>' + tl.n + '/' + tl.of + '</small>\n' + tl.l[0]].concat(tl.l.slice(1)).join('\f'), 'warm');
          m.taleHeard = m.taleHeard || {};
          if (!m.taleHeard[tl.n]) { m.taleHeard[tl.n] = 1; m.loyal = Math.min(100, (m.loyal || 70) + 1); gainAff(1); }
          if (tl.last) await say(tl.end, 'happy');
        }
      } else if (v === 'drink') {
        var pr = (cf.drinkCost || 8) * (2 + (c.size || 1));
        // 같은 날·같은 입항이면 한 번 — 건물을 드나들면 하루가 흘러 다시 마실 수 있던 것 (QA 2026-10-23). 바다·뭍에서는 날짜만
        if (m.drink === today || (m.drinkPv && G.R.stayNo && m.drinkPv === G.R.stayNo() && s.loc && s.loc.mode === 'city')) { await say((VO() && VO().drinkDone(d)) || (f ? '오늘은 이미 충분히 마셨어요. 내일 또 한잔해요.' : '오늘은 이미 충분히 마셨소. 내일 또 한잔합시다.'), 'warm'); continue; }
        if (s.player.gold < pr) { UI.toast('소지금이 모자랍니다. (금화 ' + pr + '닢)', 'coin'); continue; }
        s.player.gold -= pr; m.drink = today; if (G.R.stayNo) m.drinkPv = G.R.stayNo();
        G.CityWork.spend('drink');
        m.loyal = Math.min(100, (m.loyal || 70) + (cf.drinkLoyal || 2)); gainAff(cf.drinkAff || 3);
        await say((VO() && VO().drink(d)) || U.pick(f ? ['고마워요, 제독. 건배!', '당신이랑 마시니까 더 맛있네요.', '오늘은 제가 노래 한 곡 불러 드릴게요.'] : ['제독이 사는 술이라면 사양 않겠소!', '바다와 제독을 위하여!', '크으, 이 맛에 뱃일을 하지.']), 'happy');
      } else if (v === 'fortune') {
        var fd = cf.fortuneDays || 30;
        if (m.fortune != null && s.day - m.fortune < fd) { await say('수정 구슬도 쉬어야 해요. ' + (fd - (s.day - m.fortune)) + '일쯤 뒤에 다시 물어보세요.', 'warm'); continue; }
        m.fortune = s.day;
        G.CityWork.spend('info');
        var d2 = U.chance(0.65) ? T().rumour(c) : null;
        if (d2 && G.Disc.addHint(d2.id, 'witch:' + d.id)) { await say('…연기 속에 보이네요. ' + d2.hint, 'warm'); UI.toast('단서를 얻었다: 「' + d2.name + '」', 'scroll'); }
        else {
          s.player.luck = Math.min(99, (s.player.luck || 50) + 3);
          await say(U.pick(['이번 달은 바람이 당신 편이에요. 행운이 조금 늘었어요.', '물가에서 흰 새를 보거든 그 뒤를 따라가요. 좋은 일이 생길 거예요.']), 'happy');
          UI.toast('행운이 조금 올랐다.', 'star');
        }
      } else if (v === 'gift') {
        var result = await MT.give(m);
        if (result) {
          G.CityWork.spend('business');
          var gd = G.ITEM[result.item.id];
          await say(U.pick(f ? ['고마워요. 잘 받을게요.', '저에게 주시는 거예요? 고마워요, 제독.'] : MEN_THANKS[gd.kind === 'weapon' || gd.kind === 'armor' ? gd.kind : gd.mg] || ['고맙소, 제독. 잘 간직하겠소.']), 'happy');
        }
      } else if (v === 'w2home') {
        var wv = G.Wives.of(d.id), here = s.loc.mode === 'city' && s.loc.city === wv.city;
        var okH = await UI.confirm(d.name + U.jx(d.name, '을/를') + ' ' + G.CITY_DATA[wv.city].name + '의 집으로 보낼까요?<br><small class="muted">' + (here ? '여기서 배에서 내려 그 집에서 삽니다.' : '혼자 먼저 가서 그 집에서 기다립니다.') + ' 그 집에서 다시 배에 태울 수 있습니다.</small>', '보낸다', '그만둔다');
        if (!okH) continue;
        await say(here ? '집에서 기다릴게요. 자주 들러요.' : '먼저 가 있을게요. 꼭 들러요, 당신.', 'warm');
        G.Wives.settle(wv, !here);
        return;
      } else if (v === 'wed') {
        if (R.isClergy(d)) continue;
        if (G.R.heroFemale()) { if (!f && love && G.Husbands && await G.Husbands.propose(d, m, say)) return; continue; }   // 여성 제독: 남성 부하를 남편으로 (부하로 남는다)
        var taken = G.Romance ? G.Romance.blocksWed(d.id) : '';   // 다른 부하와 연인·부부인 사람 (js/systems/romance.js)
        if (taken) { await say(taken, 'shy'); continue; }
        if (!R.hasItem('ring')) { UI.toast('청혼하려면 약속 반지가 필요합니다.', 'ring'); continue; }
        if (s.player.wife) { if (G.Wives) { if (await G.Wives.proposeMate(d, m, say)) return; continue; } UI.toast('이미 결혼했습니다.', 'ring'); continue; }   // 본처가 있으면 둘째 부인으로
        var ok = await UI.confirm(d.name + '에게 청혼하겠습니까?<br><small>결혼하면 부하에서 물러나 고향 ' + G.CITY_DATA[s.player.home].name + '의 자택에서 기다리게 됩니다.</small>', '청혼한다', '그만둔다');
        if (!ok) continue;
        R.removeItem('ring');
        if (G.Outcome) await G.Outcome.show('propose', { sub: d.name + U.jx(d.name, '이/가') + ' 반지를 받아 주었다' });   // 결과 연출 (js/ui/outcome.js)
        await say(d.witch ? '…마녀에게 청혼하는 사람은 처음 봐요. 좋아요, 당신의 운명은 제가 지켜 줄게요.' : '…정말요? 바다에서 만난 사람과 이렇게 될 줄은 몰랐어요. 네, 기꺼이요!', 'shy');
        s.player.wife = d.id;
        if (G.Growth) G.Growth.once('wed', 'cha', 1, '혼인 — 한 집안의 가장이 되었다');   // 첫 혼인: 매력 +1 (js/systems/growth.js)
        s.mates = s.mates.filter(function (x) { return x !== m; });
        s.flags['gone_' + d.id] = 1;       // 이제 술집에 나타나지 않는다
        s.flags['wed_' + d.id] = 1;
        R.tidyCaptains();
        G.State.log(d.name + U.jx(d.name, '과/와') + ' 결혼했다.');
        if (G.FamEv) { try { await G.FamEv.wedding({ id: d.id }); } catch (e) { console.error(e); } }   // 갑판 위의 혼례 (familyevent.js)
        if (G.Achieve && G.Achieve.afterWed) { try { await G.Achieve.afterWed(d.id); } catch (e2) { console.error(e2); } }
        await UI.alert(d.name + U.jx(d.name, '과/와') + ' 결혼했다! 배에서 내려 고향 ' + G.CITY_DATA[s.player.home].name + '의 자택에서 기다리고 있을 것이다.', '결혼');
        return;
      }
    }
  };
})(window.G = window.G || {});
