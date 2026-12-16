/* 올림포스 열두 신의 사도 (G.OlympianApostles) — 2026-11-15 Codex 작성 · 2026-11-16 다른 사건과 같은 꼴로 정비. 사람·대사: js/data/olympianapostles.js
   ■ 흐름: 성소 발견(afterFind) → 성소에서 가장 가까운 현존 도시의 성문 밖 뭍(nearCity 안)에서 사건 아이콘을 열어 사도를 만난다
           → intro(처음 한 번) · greet · dare → 「시험에 도전한다 / 다음에」 → 일기토 · 모의 육상전 · 연습선 해전(startNaval → finishNaval) · 미니게임
           → win → 「동료로 맞는다 / 다음에」(join / wait) · lose(retryDays 뒤) · 통과한 뒤 다시 오면 again → 고용
   ■ 대사: 각 마디는 [말하는 이, 대사] 묶음 — null 해설 · 'A' 그 사도 · 'P' 제독 · 'first' 부관 · 'apostle_…' 배에 탄 다른 사도(없으면 건너뜀). 옛 꼴(문자열 하나)도 그대로 읽는다.
   ■ 소문: 성소를 찾고 아직 동료가 아니면 성소 둘레에서 (G.OLYMPIAN_APOSTLE_RUMORS → G.EVENT_RUMORS)
   ■ 저장: s.olympianApostles[id] = { unlocked, city, met, passed, hired, hiredDay, next } · s.olympianNaval(연습 해전 중) · s.olympianFellowships
   옛 저장은 발견·동료 기록으로 복구한다. 시험 승리와 고용을 따로 저장해 고용을 미뤄도 재시험하지 않는다. */
(function (G) {
  'use strict';
  var OP = G.OlympianApostles = {}, UI = G.UI, U = G.U, busy = false;
  function S() { return G.Game.state; }
  function K() { return G.BALANCE.olympianApostles; }
  function list() { return G.OLYMPIAN_APOSTLES || []; }
  function spec(id) { return list().filter(function (a) { return a.id === id; })[0]; }
  function states() { var s = S(); return s.olympianApostles || (s.olympianApostles = {}); }
  function row(a) { var st = states(); return st[a.id] || (st[a.id] = {}); }
  function member(id) { return (S().mates || []).some(function (m) { return m.id === id; }); }
  function found(a) { return !!(G.Disc && G.Disc.foundByMe(a.discovery)); }
  function event(a) { return G.OLYMPIAN_APOSTLE_EVENTS[a.slug]; }
  function who(a) { return {name:G.MATE[a.id].name, portrait:G.Art.mateSpec(a.id), half:G.Img.chain.mateHalf(a.id), lang:4}; }
  /** 대사 한 줄의 말하는 이 — 'A' 그 사도 · 'P' 제독 · 'first' 부관 · 'apostle_…' 배에 탄 사도 · null 해설. 없는 사람이면 null(건너뜀) */
  function voice(a, k) {
    if (k == null) return {};
    if (k === 'A') return who(a);
    if (k === 'P') { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
    if (k === 'first') return G.Scenes && G.Scenes.mateSpeaker ? G.Scenes.mateSpeaker('first') : null;
    if (G.MATE[k] && member(k)) return { name: G.MATE[k].name, portrait: G.Art.mateSpec(k), half: G.Img.chain.mateHalf(k), lang: 4 };
    return null;
  }
  /** 대사 묶음을 차례로 — 옛 꼴(문자열)이면 그 사도의 말 한 줄 */
  async function say(a, lines) {
    if (!lines) return;
    if (typeof lines === 'string') { await UI.say(lines, who(a)); return; }
    for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; var w = voice(a, l[0]); if (w) await UI.say(l[1], w); }
  }
  OP.say = say;
  function picture(a) { return G.FamEv.showPic({img:'olympian-events/meet_'+a.slug,title:a.name+' · '+a.god+'의 사도',noStand:true,objectPosition:G.FX.olympianApostles.shotPosition}); }
  OP.kindName = function (a) { return {duel:'일기토',land:'육상전투',naval:'해상전투'}[a.kind] || '미니게임'; };
  /** 발견물과 같은 도시 또는 지리상 가장 가까운 현존 도시. 선택한 도시는 저장해 장소가 흔들리지 않는다. */
  OP.city = function (a) {
    var b = row(a), d = G.DISC[a.discovery], c = b.city != null && G.CITY_DATA[b.city];
    if (c && G.R.cityExists(c)) return c;
    if (!d) return null;
    c = d.city != null && G.CITY_DATA[d.city];
    if (!c || !G.R.cityExists(c)) {
      var best = Infinity; c = null;
      G.CITY_DATA.forEach(function (x) { if (!G.R.cityExists(x)) return; var n = G.Geo.dist(d.lon,d.lat,x.lon,x.lat); if (n < best) { best=n; c=x; } });
    }
    if (c) b.city = c.id;
    return c;
  };
  OP.sync = function () {
    list().forEach(function (a) {
      var b = row(a);
      if (found(a)) { b.unlocked = true; OP.city(a); }
      if (member(a.id) || (S().crewEver || {})[a.id]) { b.hired = true; b.passed = true; }
    });
  };
  OP.afterFind = function (d) {
    list().forEach(function (a) {
      if (a.discovery !== d.id || !found(a)) return;
      var b = row(a), fresh = !b.unlocked; b.unlocked = true;
      var c = OP.city(a);
      if (fresh && c) { var msg = a.god+'의 시련 · '+c.name+' 성문 밖에서 길이 열렸다.'; UI.toast(msg,'people',6500); G.State.log(msg); }
    });
  };
  OP.near = function () {
    OP.sync(); var l = S().loc;
    if (!l || l.mode !== 'land') return [];
    return list().filter(function (a) {
      if (G.Arslan && G.Arslan.refuses(a.id) && row(a).passed) return false;
      var b=row(a), c=b.unlocked && !b.hired && OP.city(a);
      return c && !member(a.id) && G.Geo.dist(l.lon,l.lat,c.lon,c.lat) <= K().nearCity;
    });
  };
  function ready(a) { return (row(a).next || 0) <= S().day; }
  OP.canOpen = function () {
    var l = S().loc;
    return !!(l && l.mode === 'land' && (OP.near().some(ready) || (G.UninvitedApostles && G.UninvitedApostles.hasPendingRewards())));
  };
  OP.open = async function () {
    if (G.UninvitedApostles) G.UninvitedApostles.claimRewards();
    var near=OP.near(), opts=list().map(function (a) {
      var b=row(a), c=b.unlocked && OP.city(a), available=near.indexOf(a)>=0 && ready(a);
      var status=b.hired?'고용 완료':!b.unlocked?'성소 미발견':b.passed?(G.Arslan && G.Arslan.refuses(a.id)?'시련 통과':'고용 대기'):(b.next||0)>S().day?'하루 뒤 재도전':'';
      return {label:a.god+'의 시련 · '+(c?c.name+' 성문 밖':'「'+G.DISC[a.discovery].name+'」 발견 후')+(status?' · '+status:''),value:a.id,dis:!available};
    });
    opts.push({label:'돌아간다',value:'back'});
    var id=await UI.ask('12신의 시련 — 발견한 성소에서 가장 가까운 도시 밖에서 만난다',opts);
    if (spec(id)) return OP.meet(id);
    return false;
  };
  async function recruit(a) {
    if (G.Arslan && await G.Arslan.refuseOffer(a.id)) return;
    var b=row(a);
    var v=await UI.ask(a.name+'의 이름을 선원 명부에 올릴까? 월급 '+U.num(G.R.mateWage(a.id))+'닢.',[
      {label:a.name+U.jx(a.name,'을/를')+' 동료로 맞는다',value:'hire'},{label:'다음에 맞는다',value:'later'}],who(a));
    if (v !== 'hire') { b.next=S().day+K().retryDays; await say(a,event(a).wait); return; }
    if (b.hired || member(a.id)) return;
    var m=G.Legend.join(a.id,OP.city(a));
    if (!m) return;
    m.loyal=K().loyal; b.hired=true; b.hiredDay=S().day;
    await say(a,event(a).join);
    G.State.log(a.god+'의 사도 '+a.name+U.jx(a.name,'이/가')+' 동료가 되었다.'); UI.toast(a.god+'의 사도 '+a.name+' — 동료가 되었다','heart',5600);
    var ev=S().crewEver || (S().crewEver={}); ev[a.id]=ev[a.id] || U.dateNum(S().date);
    await OP.playFellowships();
    if (G.Achieve) await G.Achieve.afterHire(a.id);
  }
  async function complete(a, win) {
    var b=row(a), e=event(a), pc=picture(a);
    try {
      if (!win) { b.next=S().day+K().retryDays; await say(a,e.lose); G.State.log(a.name+'의 시험 「'+a.title+'」에서 물러났다. '+K().retryDays+'일 뒤 다시 도전할 수 있다.'); return; }
      b.passed=true; delete b.next;
      G.State.log(a.name+'의 시험 「'+a.title+'」을 통과했다.');
      await say(a,e.win);
      await recruit(a);
    } finally { if(pc)await pc.stop(); }
  }
  /** 남녀 각 여섯 명의 고용 기록을 채우면 전용 사건을 한 번씩. 반대 성별 동료의 유무는 관계없다. */
  OP.fellowshipScene = async function (e) {
    var pc=G.FamEv.showPic({img:e.pic,title:e.title,noStand:true,objectPosition:G.FX.olympianApostles.shotPosition});
    try {
      for(var i=0;i<e.n.length;i++)await UI.say(e.n[i],{});
      for(var j=0;j<e.cast.length;j++){var a=spec(e.cast[j][0]);if(a && member(a.id))await UI.say(e.cast[j][1],who(a));}
      await UI.say(e.end,{});
    } finally {if(pc)await pc.stop();}
  };
  OP.playFellowships = async function () {
    var s=S(), seen=s.olympianFellowships || (s.olympianFellowships={}), ever=s.crewEver || {}, events=G.OLYMPIAN_FELLOWSHIP_EVENTS;
    for(var i=0;i<events.length;i++){
      var e=events[i], group=list().filter(function(a){return G.MATE[a.id].g===e.gender;});
      if(seen[e.id] || group.length!==6 || !group.every(function(a){return !!ever[a.id] || member(a.id);}))continue;
      seen[e.id]=U.dateNum(s.date); await OP.fellowshipScene(e);
    }
  };
  /** 리라의 음표 기억: 길이가 다른 네 가락을 듣고 하나씩 답한다. */
  OP.melody = function () {
    var k = K().melody, names = G.T('도·레·미·솔·라').split('·'), round = 0;
    var start = k.lengths[0], end = k.lengths[k.lengths.length - 1];
    var mistakes = 0, seq = [], input = [], timer = null, accepting = false;
    return new Promise(function (resolve) {
      var win = UI.window({ title: '아폴론의 리라 — 태양의 선율', icon: 'music', width: 720, closable: false, clickAny: false,
        html: '<p>' + U.esc(G.T('가락을 듣고 같은 순서로 답하십시오. {start}음부터 {end}음까지 {rounds}문제입니다. 실수 {mistakes}번까지 허용합니다.',
          { start: start, end: end, rounds: k.lengths.length, mistakes: k.mistakes })) + '</p>' +
          '<div class="olympian-score" role="status"></div><div class="olympian-notes"></div><p class="olympian-progress center"></p>',
        buttons: [{ label: '물러난다', value: 0, onClick: function () { finish(false); } }],
        onKey: function (e) {
          if (!/^[1-5]$/.test(e.key) || e.ctrlKey || e.altKey || e.metaKey) return false;
          if (!e.repeat) play(+e.key - 1);
          return true;
        } });
      var score = win.content.querySelector('.olympian-score'), box = win.content.querySelector('.olympian-notes');
      var progress = win.content.querySelector('.olympian-progress'), done = false;
      var buttons = names.map(function (name, index) {
        var btn = U.el('button', 'btn', name);
        UI.keyHint(btn, 'Digit' + (index + 1));
        btn.type = 'button';
        btn.onclick = function () { play(index); };
        box.appendChild(btn);
        return btn;
      });
      function finish(ok) { if (done) return; done = true; clearTimeout(timer); win.close(ok); resolve(ok); }
      function listen(index) { if (G.Audio && G.Audio.lyreNote) G.Audio.lyreNote(index); }
      function write(notes) {
        score.replaceChildren();
        notes.forEach(function (n, i) {
          if (i) score.appendChild(document.createTextNode(' · '));
          score.appendChild(U.el('span', '', names[n]));
        });
      }
      function show() {
        var length = k.lengths[round];
        accepting = false; input = [];
        seq = Array.from({ length: length }, function () { return U.ri(0, k.notes - 1); });
        write(seq);
        progress.textContent = G.T('문제 {round} / {rounds} · {length}음 · 실수 {mistakes} / {limit}',
          { round: round + 1, rounds: k.lengths.length, length: length, mistakes: mistakes, limit: k.mistakes });
        buttons.forEach(function (btn) { btn.disabled = true; });
        var noteMs = (k.showMs + (length - start) * k.extraNoteMs) / length;
        function sound(i) {
          if (done || !win.el.isConnected) return;
          if (i < length) {
            score.children[i].classList.add('sounding');
            if (i) score.children[i - 1].classList.remove('sounding');
            listen(seq[i]);
            timer = setTimeout(function () { sound(i + 1); }, noteMs);
          } else {
            score.textContent = '기억한 순서대로 연주';
            accepting = true;
            buttons.forEach(function (btn) { btn.disabled = false; });
          }
        }
        sound(0);
      }
      function play(i) {
        if (!accepting || done) return;
        listen(i);
        input.push(i);
        write(input);
        if (i !== seq[input.length - 1]) {
          mistakes++;
          if (mistakes > k.mistakes) finish(false);
          else show();
        } else if (input.length === seq.length) {
          round++;
          if (round === k.lengths.length) finish(true);
          else show();
        }
      }
      show();
    });
  };
  OP.startNaval = function (a) {
    var s=S(), k=K().naval, c=OP.city(a);
    // 연습선으로 싸우므로 실제 함대·선원·탐험 위치를 손대지 않고 돌려놓는다. 저장 뒤 이어가기도 가능하다.
    s.olympianNaval={id:a.id,loc:JSON.parse(JSON.stringify(s.loc)),crew:s.fleet.crew};
    s.fleet.crew=k.crew;
    G.Game.go('battle',{npc:{kind:'navy',n:1,ships:[k.type],names:[a.god+'의 연습선'],gun:k.gun,crewK:k.crewK,gunK:k.gunK,
      olympianTrial:a.id,K:k.power,center:{lon:c.lon,lat:c.lat},myFleet:[{type:k.type,name:'사도의 연습선',gun:k.gun}]}});
  };
  OP.finishNaval = async function (npc,res) {
    var s=S(), saved=s.olympianNaval, a=spec(npc.olympianTrial);
    if (!saved || !a || saved.id!==a.id) return;
    s.fleet.crew=saved.crew; s.loc=saved.loc; delete s.olympianNaval; delete s.battle;
    // 장면을 먼저 되돌려 시험 뒤 대사와 고용을 육상에서 진행한다.
    busy=true;
    try { await G.Game.go('land',{}); await complete(a,res==='win'); }
    finally { busy=false; }
  };
  OP.meet = async function (id) {
    var a=spec(id);
    if (busy || !a || OP.near().indexOf(a)<0 || !ready(a)) return false;
    busy=true;
    try {
      var b=row(a), e=event(a), pc=picture(a), v;
      try {
        if (b.passed) { await say(a,e.again); await recruit(a); return true; }
        if (!b.met) { await say(a,e.intro || (e.n||[]).map(function(x){return [null,x];})); b.met=true; G.State.log(OP.city(a).name+' 성문 밖에서 '+a.god+'의 사도 '+a.name+U.jx(a.name,'을/를')+' 만났다 — 시험 「'+a.title+'」('+OP.kindName(a)+').'); }
        await say(a,e.greet); await say(a,e.dare);
        v=await UI.ask(a.god+'의 시련 — 「'+a.title+'」',[
          {label:'「'+a.title+'」에 도전한다 ('+OP.kindName(a)+')',value:'try'},{label:'다음에 도전한다',value:'later'}],who(a));
        if (v!=='try') { b.next=S().day+K().retryDays; await say(a,e.wait); return true; }
      } finally { if(pc)await pc.stop(); }
      if(a.kind==='naval') { OP.startNaval(a); return true; }
      var win=false, m=G.MATE[a.id], k=K();
      if(a.kind==='duel') {
        win=(await G.Games.duel({name:m.name,portrait:G.Art.mateSpec(a.id),look:'rival',str:m.st[0],mar:m.st[2],int:m.st[1],cha:m.st[3],atk:k.duel.atk,def:k.duel.def,skill:k.duel.skill,style:a.slug==='ares'?'thrust':'slash'},{place:'explore'}))==='win';
      } else if(a.kind==='land') {
        // 동수에 가까운 모의전: 실제 탐험대 인원·전리품과 분리한다.
        var l=S().loc, terr=G.Geo.terrain(l.lon,l.lat);
        var r=await G.Games.landWar({enemy:{name:a.title,kind:'garrison',n:k.land.n,leader:m.name,portrait:G.Art.mateSpec(a.id),noSpecial:true},party:k.land.party,terr:terr==='sea'?'grass':terr,guns:a.slug==='hephaestus',flee:true,noHurt:true,practice:true});
        win=r.res==='win';
      } else if(a.kind==='melody')win=await OP.melody();
      else win=await G.Games.pz[a.kind]({name:a.title,pzText:a.dare},k.puzzleLevel);
      await complete(a,win);
      return true;
    } finally { busy=false; }
  };
  // ---------------------------------------------------------------- 거리 소문 (성소를 찾았고 아직 동료가 아닐 때, 성소 둘레에서)
  (function rumors() {
    var R0 = G.EVENT_RUMORS, T = G.OLYMPIAN_APOSTLE_RUMORS || {}; if (!R0) return;
    list().forEach(function (a) {
      var d = G.DISC && G.DISC[a.discovery], tx = T[a.slug], rid = 'ol_' + a.slug;
      if (!d || !tx || R0.some(function (x) { return x.id === rid; })) return;
      R0.push({ id: rid, near: [[d.lon, d.lat]], r: 5, d: [14800101, 16991231],
        live: function (s) { var b = s && s.olympianApostles && s.olympianApostles[a.id]; return !!(b && b.unlocked && !b.hired) && !(s.mates || []).some(function (m) { return m.id === a.id; }); },
        text: [{ y: tx[0], o: tx[1] }] });
    });
  })();
})(window.G = window.G || {});
