/* 건물 왼쪽의 주민. 사서와 수녀는 대화를 나눈 제독을 기억한다. */
(function (G) {
  'use strict';
  var U = G.U, C = G.Scenes.city, H = G.Residents = {};
  function player() { return G.Game.state.player; }
  function record(who) { return (player().residentTalks || {})[who.rigId]; }

  H.identify = function (who, id, c, local) {
    if (id === 'priest') who.clergy = true;
    if (id === 'priest' && who.name === '수녀') who.courtshipSex = 'f';
    if (id === 'librarian' && (!local || /사서$/.test(local.title))) {
      // 유럽 공통 사서는 남성, 조선의 궁녀·의녀 사서는 여성이다.
      var face = G.Img.pick(G.Art.portraitKeys(who.portrait));
      who.courtshipSex = local ? 'f' : G.Img.npcGender(id, c) ||
        (face === 'portraits/npc/librarian_europe' ? 'm' : who.portrait.g);
    }
    if (!who.courtshipSex) return;
    var st = record(who);
    if (st && st.name) who.name += ' ' + st.name;
  };

  /** 술집 여급과 건물 담당자는 같은 자리에 선다. 무릎상이 없는 사람은 자기 얼굴상으로 표시한다. */
  H.panel = function (who, label, talk, maid) {
    var face = G.Art.portraitKeys(who.portrait), faceKey = G.Img.pick(face);
    var half = who.half || G.Img.chain.halfFor(face);
    var tall = !(G.PORTRAIT_REJECTED_HALVES || {})[faceKey + '_half'] && G.Img.pick(half);
    var button = U.el('button', 'building-person' + (maid ? ' tavern-maid' : ''));
    button.type = 'button'; button.title = who.name + '에게 말을 건다';
    var fig = U.el('span', 'fig' + (tall ? '' : ' bust')); button.appendChild(fig);
    G.PortraitRig.mount(fig, { chain: tall ? half : face, portrait: who.portrait, profile: tall ? 'half' : 'bust', side: 'right', state: 'idle', alt: who.name });
    var tag = U.el('span', 'tag'); tag.textContent = label; button.appendChild(tag);
    button.onclick = function () { return C.run(talk, { work: 'chat' }); };
    return button;
  };
  H.talkCommand = function (c, who) {
    return { label: who.name + '에게 말을 건다', icon: 'people', onClick: function () { return C.run(function () { return H.talk(c, who); }, { work: 'chat' }); } };
  };
  function sharesNews(who) {
    if (who.courtshipSex) return who.courtshipSex === 'f';
    return who.rigId && who.portrait && who.portrait.g === 'f' && who.portrait.age === 'young';
  }
  function closeFriend(st) { return st && (st.name || st.talks >= G.BALANCE.residentFriend.talks); }
  // 같은 날 다시 묻거나 일지를 불러와도 그날의 치료비는 같다. 무료 치료를 받으면 기회를 쓴다.
  H.healOffer = function (who) {
    if (!who.clergy || who.courtshipSex !== 'f') return null;
    var st = record(who), day = G.Game.state.day;
    if (!closeFriend(st)) return null;
    if (st.healDay !== day) {
      st.healDay = day;
      st.freeHeal = U.chance(G.BALANCE.residentFriend.healChance);
    }
    return st.freeHeal ? st : null;
  };
  function friendNews(c, who, st) {
    var day = G.Game.state.day;
    if (!sharesNews(who) || !closeFriend(st) || st.newsDay === day) return null;
    st.newsDay = day;
    if (!U.chance(G.BALANCE.residentFriend.newsChance)) return null;
    var event = G.Econ.rumors(c, 1)[0];
    var src = 'resident:' + who.rigId.slice(4).replace(':', '/') + ':' + who.name;
    var pool = G.TavernRumor.candidates(c, src);
    if (pool.length && (!event || event.known || U.pick([true, false]))) {
      var d = U.weighted(pool, function (x) { return G.TavernRumor.weight(c, x, src); });
      var clue = G.Disc.hintText(d);
      if (G.Disc.noteHint(d, src, { record: 'evidence', title: d.name + ' 단서', body: clue, source: c.name + ' · ' + who.name })) {
        return (who.clergy ? '며칠 전 이곳에 묵은 순례자가 들려준 이야기예요. ' : '제독님이라면 이 이야기를 반기실 것 같았어요. ') + clue;
      }
    }
    if (event && !event.known) {
      G.Econ.learn(event);
      return '항구에서 막 들어온 소식이에요. 상인들이 이렇게 말하더군요.\n“' + G.Econ.say(event, c) + '”';
    }
    return null;
  }
  function smallTalk(c, who, st) {
    var news = friendNews(c, who, st);
    if (news) return C.say(who, news);
    var lines = who.courtshipSex ? (who.clergy ?
      ['오늘은 바다가 잔잔했나요? 멀리 떠난 분들을 위해 초를 켜 두었어요.', '아침 종을 칠 때마다 항구를 봐요. 돛이 하나둘 돌아오는 게 보이거든요.'] :
      ['어제는 낡은 항해기에서 말린 꽃을 찾았어요. 누가 어느 항구에서 꽂아 두었을까요?', '다음에 오실 때는 바다 이야기를 하나 들려주세요. 책으로만 읽은 곳이 참 많거든요.']) :
      ['먼 길 오셨군요. 무엇을 도와드릴까요?', '어서 오십시오. 오늘은 어떤 일로 들르셨나요?'];
    // 얼굴의 성격형 한담 — 사서·수녀의 제 이야기는 그대로 두고 섞는다 (js/systems/persona.js)
    var own = G.Persona && G.Persona.npc(who);
    if (own) lines = who.courtshipSex ? lines.concat(own) : own;
    // 그 고장 이야기 — 성격형의 말씨로 바꿔 섞는다 (js/data/regiontalk.js · js/systems/regiontalk.js)
    var local = G.RegionTalk && G.RegionTalk.lines(c, who);
    if (local && local.length) lines = lines.concat(local);
    return C.say(who, U.pickFresh('npc:' + who.rigId, lines));
  }
  H.talk = async function (c, who) {
    var courtship = who.courtshipSex && who.courtshipSex !== G.R.heroSex();
    if (!courtship && !sharesNews(who)) return smallTalk(c, who);
    var p = player(), records = p.residentTalks || (p.residentTalks = {});
    var st = records[who.rigId] || (records[who.rigId] = { talks: 0 });
    var threshold = G.BALANCE.residentCourtshipTalks;
    st.talks = Math.min(threshold, (st.talks || 0) + 1);
    if (!courtship) return smallTalk(c, who, st);
    if (st.name) {
      var v = await C.ask(who, '오늘은 조금 더 머물다 가실래요?', [
        { label: '이야기를 나눈다', value: 'chat' }, { label: '데이트를 청한다', value: 'date' }, { label: '다음에 만난다', value: null }]);
      if (v === 'chat') return smallTalk(c, who, st);
      if (v !== 'date') return false;
      var s = G.Game.state, gap = G.BALANCE.famEv.dateGap;
      if (st.lastDate != null && s.day - st.lastDate < gap) return C.say(who, '지난번 참 즐거웠어요. ' + (gap - (s.day - st.lastDate)) + '일 뒤에 다시 만나요.');
      var love = { kind: 'lover', id: who.rigId, name: st.name, speaker: who, male: who.courtshipSex === 'm', resident: st };
      await C.say(who, '좋아요. 오늘 저녁엔 둘이서 항구에 내려가요.');
      if (await G.FamEv.run('tavern', G.FamEv.cast({ city: c.id, love: love }))) st.lastDate = s.day;
      return;
    }
    if (st.talks < threshold) return smallTalk(c, who, st);
    if (st.declined) {
      var again = await C.ask(who, '오늘은 무슨 이야기를 들려주실 건가요?', [
        { label: '안부를 묻는다', value: 'chat' }, { label: '내 마음을 전한다', value: 'confess' }]);
      if (again !== 'confess') return again === 'chat' ? smallTalk(c, who, st) : undefined;
    }
    var yes = await C.ask(who, '처음엔 우연히 마주치는 줄 알았어요. 이렇게 자주 찾아오시는 건… 혹시 저에게 관심 있으세요?', [
      { label: '네, 당신을 더 알고 싶어요.', value: true }, { label: '좋은 벗으로 지내고 싶어요.', value: false }]);
    if (yes == null) return;
    if (!yes) { st.declined = true; return C.say(who, '그럼 좋은 벗으로 지내요. 다음에 또 들러 주세요.'); }
    st.name = G.RegionFolk.residentName(c, who.courtshipSex);
    who.name += ' ' + st.name;
    G.State.log(c.name + '의 ' + U.j(who.name, '과/와') + ' 서로의 마음을 확인했다.');
    return C.say(who, '저도 기다리고 있었어요. 제 이름은 ' + st.name + '입니다. ' +
      (who.clergy ? '저는 서원을 지켜 혼인할 수는 없어요. 그래도 당신과 함께 걷고 싶어요.' : '다음에는 단둘이 만나요.'));
  };
})(window.G = window.G || {});
