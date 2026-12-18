/* World-level time processing: history, rivals, wages, aging, contracts, family. */
(function (G) {
  'use strict';
  var U = G.U, R = G.R;
  var W = {};
  G.World = W;
  function S() { return G.Game.state; }

  /** 선원 급료 한 달 (G.BALANCE.crewWage.per × 선원 수) */
  W.crewWage = function (crew) { var s = S(), k = (G.BALANCE.crewWage || {}).per || 0; return s && s.fleet ? Math.round((crew == null ? s.fleet.crew || 0 : crew) * k) : 0; };

  W.daily = function () {
    var s = S(), out = [];
    if (s.player && (s.player.gold || 0) <= 0 && !s.player.innRelief) s.player.innRelief = 1;   // 소지금이 바닥났다 — 여관 허드렛일 궁핍 구제 (js/city/misc.js INN.relief)
    if (G.VoyagePlans) out = out.concat(G.VoyagePlans.daily());
    if (s.pendingNotice && s.pendingNotice.length) { s.pendingNotice.forEach(function (t) { out.push({ icon: 'coin', text: t }); }); delete s.pendingNotice; }   // 불러올 때 생긴 안내 (배값 차액 등 — R.refundShipOverprice)
    // history
    while (s.history < G.HISTORY.length) {
      var h = G.HISTORY[s.history];
      if (s.date.y > h.y || (s.date.y === h.y && (s.date.m > h.m || (s.date.m === h.m && s.date.d >= (h.d || 1))))) {   // h.d: 그달 며칠부터 (없으면 1일)
        s.history++;
        if (h.city) s.owners[h.city[0]] = h.city[1];
        if (h.superseded) continue;
        if (!h.quiet) out.push({ icon: h.img && G.Img && G.Img.has(h.img) ? { src: G.Img.src(h.img), icon: 'scroll' } : 'scroll', img: h.img, text: h.text, history: true, historyType: h.historyType || 'world' });   // quiet: 따로 창을 띄우는 사건(토르데시야스 조약 — js/systems/treaty.js)
        G.State.log(h.text, G.Journal ? G.Journal.historyGrade(h) : null);   // 일지 중요도 (js/systems/journal.js)
      } else break;
    }
    out = out.concat(G.Disc.rivals());
    if (G.Cargo) out = out.concat(G.Cargo.daily());   // 오래 묵은 먹을거리·향신료가 상한다
    if (G.Names) out = out.concat(G.Names.daily());
    if (G.TradeFleet) out = out.concat(G.TradeFleet.daily());   // 교역 항로의 상선대: 열림·늘어남 (js/systems/tradefleets.js)       // 아메리고 베스푸치의 보고와 대륙 이름
    if (G.Frontier) out = out.concat(G.Frontier.tick());
    if (G.Cabins) out = out.concat(G.Cabins.daily());
    if (G.Studio) out = out.concat(G.Studio.daily());
    if (G.Rel) out = out.concat(G.Rel.daily());          // 유럽 나라들 사이의 관계와 역사 사건 (js/systems/relations.js)
    if (G.Rel) G.Rel.portProgress();                    // 업적을 이룬 뒤에도 동맹항 최고 기록은 갱신한다
    if (G.Achieve) out = out.concat(G.Achieve.daily());   // 옛 저장: 이미 이룬 업적·이미 열린 사슬의 단서
    if (G.Leo) out = out.concat(G.Leo.daily());          // 레오나르도의 발명품 (js/systems/leonardo.js)
    if (G.Tudor) out = out.concat(G.Tudor.daily());
    if (G.Barb) out = out.concat(G.Barb.daily());        // 하이레딘 바르바로사의 습격 (js/systems/barbarossa.js)
    if (G.Dock) out = out.concat(G.Dock.daily());         // 도크: 모항이 아닌 항구에 2년 넘게 맡긴 배는 폐기 (js/systems/dock.js)
    if (G.Strand) out = out.concat(G.Strand.daily());     // 남겨 둔 함대: 남은 날 알림 · 기한이 지나면 폐기 (js/systems/strandfleet.js)
    if (G.Squads) out = out.concat(G.Squads.daily());     // 총독부·해적 본부의 상선대: 항구에 닿아 사고판다 (js/systems/squads.js)
    if (G.IncaFall) out = out.concat(G.IncaFall.daily());
    if (G.Medici) out = out.concat(G.Medici.daily());     // 메디치 은행의 위기 — 기한·로렌초의 죽음 (js/systems/medici.js)
    if (G.Macao) out = out.concat(G.Macao.daily());       // 마카오 — 상천도·관갑·마테오 리치 (js/systems/macao.js)
    if (G.Odawara) out = out.concat(G.Odawara.daily());   // 오다와라 정벌 — 에도성·마사무네·천하 통일 (js/systems/odawara.js)
    if (G.Sekigahara) out = out.concat(G.Sekigahara.daily());   // 세키가하라·에도 막부 소식 (js/systems/sekigahara.js)
    if (G.Houjin) out = out.concat(G.Houjin.daily());   // 후금·대청 소식 (js/systems/houjin.js)
    if (G.Horan) out = out.concat(G.Horan.daily());       // 정묘·병자호란 — 형제의 맹약·남한산성·삼전도 (js/systems/horan.js)
    if (G.Taiwan) out = out.concat(G.Taiwan.daily());       // 타이완 — 질란디아·국성야·팽호·대만부 (js/systems/taiwan.js)
    if (G.Nerchinsk) out = out.concat(G.Nerchinsk.daily());       // 네르친스크 조약 — 알바진·사절단·조약 (js/systems/nerchinsk.js)
    if (G.Safavid) out = out.concat(G.Safavid.daily());       // 사파비 왕조·찰디란 (js/systems/safavid.js)
    if (G.Mohacs) out = out.concat(G.Mohacs.daily());       // 모하치 전투 (js/systems/mohacs.js)
    if (G.Brothers) out = out.concat(G.Brothers.daily());       // 두 왕자 — 세자 책봉·교동도·반정·제주 (js/systems/brothers.js)
    if (G.Yeonsan) out = out.concat(G.Yeonsan.daily());       // 연산군과 장녹수 — 갑자사화·흥청·중종반정 (js/systems/yeonsan.js)
    if (G.Ricci) out = out.concat(G.Ricci.daily());       // 마테오 리치의 중국 내륙 선교 (1583) — 조경·산해여지도·북경의 두 사람 (js/systems/ricci.js)
    if (G.Yuegang) out = out.concat(G.Yuegang.daily());       // 융경개관 — 월항 (1567) — 도택민의 상소·월항·마닐라의 은 (js/systems/yuegang.js)
    if (G.Jiajing) out = out.concat(G.Jiajing.daily());       // 가정제의 궁궐 — 임인궁변·경술의 변·융경화의 (js/systems/jiajing.js)
    if (G.Wokou) out = out.concat(G.Wokou.daily());       // 왜구와 척계광 — 대왜구·왕직·태주·평해위 (js/systems/wokou.js)
    if (G.BeauxEA) out = out.concat(G.BeauxEA.daily());       // 미남 항해사 — 혼노지·모란정·마상재 (js/systems/beauxea.js)
    if (G.BeauxEU) out = out.concat(G.BeauxEU.daily());   // 미남 항해사 — 유럽: 거인·광장·다비드 (js/systems/beauxeu.js)
    if (G.BeauxIS) out = out.concat(G.BeauxIS.daily());       // 미남 항해사 — 루이스의 뗏목·예멘의 연대기 (js/systems/beauxis.js)
    if (G.Donglin) out = out.concat(G.Donglin.daily());       // 천계제의 궁궐과 동림당 — 홍환안·육군자·소주 민변 (js/systems/donglin.js)
    if (G.NingChong) out = out.concat(G.NingChong.daily());       // 영원성 이후 · 숭정제 즉위와 위충현 숙청 (js/systems/ningchong.js)
    if (G.SpiceMactan) out = out.concat(G.SpiceMactan.daily());       // 향료제도와 막탄 — 반다·세랑·막탄·세부의 잔치 (js/systems/spicemactan.js)
    if (G.MacDang) out = out.concat(G.MacDang.daily());       // 막 왕조의 성립 — 돼지 임금에서 진남관까지 (js/systems/macdang.js)
    if (G.SundaJohor) out = out.concat(G.SundaJohor.daily());       // 순다클라파와 자야카르타 · 조호르 — 파드랑에서 노바트까지 (js/systems/sundajohor.js)
    if (G.Magellan) out = out.concat(G.Magellan.daily());       // 마가야네스의 세계 일주 — 바야돌리드에서 빅토리아호까지 (js/systems/magellan.js)
    if (G.DrakeCirc) out = out.concat(G.DrakeCirc.daily());       // 드레이크의 세계 일주 — 플리머스에서 뎃퍼드까지 (js/systems/drakecirc.js)
    if (G.ColonVoy) out = out.concat(G.ColonVoy.daily());       // 콜론의 탐사 — 쿠바의 맹세에서 산루카르까지 (js/systems/colonvoy.js)
    if (G.Imjin) out = out.concat(G.Imjin.daily());       // 임진왜란 — 부산진에서 노량까지 (js/systems/imjin.js)
    if (G.Sakoku) out = out.concat(G.Sakoku.daily());      // 일본의 대외 통제·남만 교역 단절·데지마
    if (G.Globe) out = out.concat(G.Globe.daily());       // 셰익스피어와 글로브의 불 — 템페스트·장례·첫 전집 (js/systems/globe.js)
    if (G.GalPisa) out = out.concat(G.GalPisa.daily());     // 갈릴레오와 피사의 사탑 — 파도바·코레시오·비비아니 (js/systems/galpisa.js)
    if (G.RomeSack) out = out.concat(G.RomeSack.daily());   // 1527년 로마 약탈 — 교황의 항복·마키아벨리·탈출 (js/systems/romesack.js)
    if (G.Potosi) out = out.concat(G.Potosi.daily());     // 포토시 은광 — 황제의 마을 · 미타 · 수은 (js/systems/potosi.js)
    if (G.Nzinga) out = out.concat(G.Nzinga.daily());     // 은징가 여왕의 저항 — 은동고·마탐바의 소식 (js/systems/nzinga.js)
    if (G.GoaMal) out = out.concat(G.GoaMal.daily());     // 포르투갈의 고아·말라카 점령 — 소식·말라카의 향료 (js/systems/goamalacca.js)
    if (G.Mina) out = out.concat(G.Mina.daily());         // 엘미나 요새 건설 — 소식·미나의 금 (js/systems/elmina.js)
    if (G.MingFall) out = out.concat(G.MingFall.daily());   // 명의 북경 붕괴·청의 입관 — 소식 (js/systems/mingfall.js)
    if (G.Westphalia) out = out.concat(G.Westphalia.daily());   // 베스트팔렌 조약 — 소식·전쟁 뒤 독일 시장 (js/systems/westphalia.js)
    if (G.Aztec) out = out.concat(G.Aztec.daily());       // 아즈텍 제국의 멸망 — 소식·천연두·정복 전쟁의 값 (js/systems/aztec.js) // 잉카 제국의 멸망 — 소식·잉카의 황금 (js/systems/incafall.js)
      // 튜더 왕실의 일 (js/systems/tudor.js)      // 화실·조각실: 미술품·조각품을 싣고, 실존 화가·조각가는 명작을 완성한다 (js/systems/studio.js)      // 한배에서 지내며 서로의 말을 익힌다   // 새로 열린 개척 단계, 새로 나타난 항해사
    // contract deadline warnings
    if (s.contract && !s.contract.warned && U.dateNum(s.date) > s.contract.due) {
      s.contract.warned = true;
      out.push({ icon: 'hourglass', text: '후원자와 약속한 계약 기한이 지났습니다.' });
    }
    // birthday
    if (s.date.m === s.player.born.m && s.date.d === s.player.born.d) {
      var age = R.age(), aged = age >= 40 && !s.flags.aged40;
      if (aged) {
        // 마흔: 대화·수첩의 얼굴과 무릎상이 40대 모습(수염)으로 바뀐다 (G.Img.chain.heroPortrait·heroHalf가 나이를 본다)
        s.flags.aged40 = 1;
        var fk = G.Img && G.Img.pick(G.Img.chain.heroPortrait(s.player));
        out.push({ icon: fk ? { src: G.Img.src(fk), icon: 'star' } : 'star', text: '오늘은 ' + R.fullName() + '의 ' + age + '번째 생일이다. 거울 속 얼굴에 어느새 세월이 내려앉았다.', birthday: true, aged: true });
        G.State.log(R.fullName() + U.j(R.fullName(), '이/가').slice(R.fullName().length) + ' ' + age + '세가 되었다.');
      } else out.push({ icon: 'star', text: '오늘은 ' + R.fullName() + '의 ' + age + '번째 생일이다.', birthday: true });
    }
    // 수명(최대 80세)과 생일 선물 (js/systems/lifespan.js — 창은 main.js loop에서 G.Life.tick)
    if (G.Life) out = out.concat(G.Life.daily());
    // 계절풍이 바뀐 날 (계절풍 바다나 그 연안 항구에 있을 때)
    if (G.Monsoon) out = out.concat(G.Monsoon.daily());
    // in port: slow recovery
    if (s.loc.mode === 'city') {
      // 날짜만 흘러서는 피로가 줄지 않는다. 도시 업무와 숙박에서 회복량을 정한다.
      s.fleet.discipline = Math.min(100, s.fleet.discipline + 0.5);
      s.fleet.daysOut = 0; s.fleet.scurvy = Math.max(0, (s.fleet.scurvy || 0) * 0.75 - 2);   // 뭍의 신선한 먹을거리로 빨리 낫는다
    }
    // 가족: 임신 소식·출산 (family.js — 아이는 자택에 들러야 생긴다)
    if (G.Disaster) out = out.concat(G.Disaster.daily());   // 지진·화산·산사태·쓰나미·홍수 (js/systems/disaster.js)
    if (G.Era) out = out.concat(G.Era.daily());
    if (G.Econ) out = out.concat(G.Econ.daily());
    if (G.Treaty) out = out.concat(G.Treaty.daily());   // 토르데시야스·사라고사 조약의 날, 바다에서 경계선 넘기 (js/systems/treaty.js)   // 세상의 시장 사건: 가뭄·전쟁·풍작… (js/systems/economy.js)   // 유럽 시장의 소식·세상의 유행 (js/systems/era.js)
    if (G.Fad) out = out.concat(G.Fad.daily());             // 끝난 유행을 거둔다
    if (G.Family && G.Family.daily) out = out.concat(G.Family.daily());
    if (G.Mother) out = out.concat(G.Mother.daily());
    if (G.SeaNest) out = out.concat(G.SeaNest.daily());     // 배에서 자라는 아이: 아기의 밤울음 · 함대를 잃으면 집으로 (js/systems/seanest.js)       // 여성 제독의 임신·해산 — 창은 main.js loop에서 G.Mother.tick (js/systems/motherhood.js)
    if (G.KidCrew) out = out.concat(G.KidCrew.daily());     // 어른이 된 자식 항해사 — 배운 것 옮겨 적기 · 견습이 어른이 되면 정식 항해사 (js/systems/kidcrew.js)
    if (G.HomeLife) out = out.concat(G.HomeLife.daily());   // 먼 바다에서 추억의 물건을 꺼내 본다
    if (G.Escort) out = out.concat(G.Escort.daily());       // 상선 호위의 기한
    if (G.Court) out = out.concat(G.Court.daily());         // 국왕의 부름·왕명의 기한
    if (G.Romance) out = out.concat(G.Romance.daily());   // 부하들 사이의 썸 (js/systems/romance.js)
    if (G.Princess) out = out.concat(G.Princess.daily());
    if (G.Glory) out = out.concat(G.Glory.daily());         // 명예혁명과 권리장전 — 기한 · 소식 · 권리장전의 날(면세증·교역 증서) (js/systems/glory.js)
    if (G.Sky) out = out.concat(G.Sky.daily());             // 하늘을 재는 사람들 — 기한 · 코페르니쿠스의 첫 책 · 케플러·갈릴레이의 뒷이야기 (js/systems/skylore.js)
    if (G.Kongo) out = out.concat(G.Kongo.daily());         // 포르투갈과 콩고 — 두 편의 기한 · 2편의 부름 · 세례(1491.5.3)와 뒷이야기 (js/systems/kongo.js)
    if (G.Teppo) out = out.concat(G.Teppo.daily());         // 철포 삼백 자루 — 기한 · 나가시노·혼노지 같은 뒷이야기 (js/systems/teppo.js)
    if (G.Colony) out = out.concat(G.Colony.daily());       // 새 도시 개척 (명성 200,000 · 400,000) · 개척민의 청   // 사라진 에스파냐 왕녀 (명성 50,000 · 총각)
    // 후원자의 대(代) — 옛 저장이면 지금 자리에 있는 사람들을 기억해 둔다
    if (!s.spHolder && G.Succession) G.Succession.sync();
    if (G.CourtHistory && G.Succession) {
      var n = U.dateNum(s.date), changed = G.CourtHistory.changes[n], notice = G.CourtHistory.notices[n];
      if (notice && s.flags.courtDatedNotice !== n) {
        s.flags.courtDatedNotice = n;
        out.push({ icon: 'crown', text: notice, history: true });
      }
      var isBaseline = s.date.y === 1580 && s.date.m === 1 && s.date.d <= 2;
      if (isBaseline && !s.flags.court1580Synced) {
        out = out.concat(G.Succession.year(G.CourtHistory.changes[G.CourtHistory.baseline], true));
        s.flags.court1580Synced = true;
      } else if (changed) out = out.concat(G.Succession.year(changed));
    }
    if (G.Succession && G.Succession.daily) out = out.concat(G.Succession.daily());
    return out;
  };

  W.newMonth = function () {
    var s = S(), out = [];
    // 가족: 아이와의 사이(떨어져 지내면 서먹해진다)·견습 아이의 성장 (family.js)
    if (G.Family && G.Family.newMonth) out = out.concat(G.Family.newMonth());
    if (G.MateKnow) G.MateKnow.syncCrew();                                   // 함께 항해한 부하는 「인연이 있던 사람」 (js/systems/mateknow.js)
    if (G.MateLeave) out = out.concat(G.MateLeave.newMonth());               // 오래 함께한 부하와의 이별 (js/systems/mateleave.js)
    // wages for companions — 같은 부하가 두 줄이면 먼저 하나로 (두 번 치르지 않게, R.dedupeMates)
    if (R && R.dedupeMates) R.dedupeMates();
    var wage = 0, paid = true, unpaidCrew = false, laidUp = !!s.regency;   // 어린 맏아들을 기다리는 동안(js/systems/family.js F.regency): 함대는 닻을 내리고 급료·선실 충성은 멈춘다
    if (!laidUp) s.mates.forEach(function (m) { wage += R.mateWage(m.id); });
    if (G.Cabins && !laidUp) wage = G.Cabins.wages();        // 회계실이 있으면 조금 덜 든다
    if (wage > 0) {
      if (s.player.gold >= wage) { s.player.gold -= wage; }
      else {
        // unpaid: loyalty drops
        paid = false;
        s.mates.forEach(function (m) { R.setLoyal(m, (m.loyal == null ? 70 : m.loyal) - (G.Retainer ? G.Retainer.unpaidDrop(m) : 20)); });   // 가신은 덜 떨어지는 대신 서운함이 쌓인다 (js/systems/retainer.js)
        // 충성이 바닥난 사람은 곧 떠나겠다고 나선다 — 붙잡을 수 있다 (G.Cabins.monthly → farewell)
      }
    }
    // 선원 급료 (QA 2026-10-23): 한 사람에 한 달 G.BALANCE.crewWage.per닢 — 못 주면 규율이 떨어지고 피로가 쌓인다
    var cw = laidUp ? 0 : W.crewWage();
    if (cw > 0) {
      if (s.player.gold >= cw) s.player.gold -= cw;
      else {
        var CWB = G.BALANCE.crewWage || {};
        s.player.gold = 0;
        s.fleet.discipline = Math.max(0, (s.fleet.discipline || 0) - (CWB.unpaidDiscipline || 15));
        s.fleet.fatigue = Math.min(100, (s.fleet.fatigue || 0) + (CWB.unpaidFatigue || 8));
        unpaidCrew = true;
      }
    }
    // 급료를 못 치른 달: 알림은 한 번만 — 다시 다 치를 때까지 같은 말을 달마다 띄우지 않는다 (2026-11-23)
    if (!paid || unpaidCrew) {
      if (!s.flags.wageUnpaid) { s.flags.wageUnpaid = 1; out.push({ icon: 'coin', text: '소지금이 바닥나 급료를 치르지 못했다! 급료가 밀리는 동안 동료들의 충성이 달마다 떨어지고, 선원들 사이에 불평이 번진다.' }); }
    } else if (s.flags.wageUnpaid) delete s.flags.wageUnpaid;
    if (G.Retainer && !laidUp) out = out.concat(G.Retainer.newMonth(paid));   // 가문의 가신: 서운함 · 맹세 · 스승의 가르침 (js/systems/retainer.js)
    if (G.Cabins && !laidUp) out = out.concat(G.Cabins.monthly(paid));
    if (G.Squads) out = out.concat(G.Squads.newMonth());   // 상선대·해적단: 해적단의 한 달 · 임금 · 본부 금고 (js/systems/squads.js)
    // 항해사들이 이웃 도시로 옮기거나 머문다
    if (G.MateMove) G.MateMove.month();
    // bank interest
    var p = s.player, earned = Math.min(p.bank, p.bankInterest || 0);
    var interest = Math.floor((p.bank - earned) * G.BALANCE.bankMonthlyRate);
    if (interest > 0 || p.bankInterest != null) p.bankInterest = earned + interest;
    p.bank += interest;
    // maid affection slowly fades
    for (var k in s.maids) { if (s.maids[k].aff > 0 && s.player.wife !== k) s.maids[k].aff = Math.max(0, s.maids[k].aff - 1); }
    // 이 달에 주인이 바뀐 도시 (dominion.js)
    if (G.Dominion) out = out.concat(G.Dominion.monthly());
    return out;
  };

  W.newYear = function () {
    var s = S(), out = [];
    // 군주·후원자가 세상을 떠나거나 물러나면 다음 사람이 뒤를 잇는다 (신뢰 절반, 회상, 유산 — succession.js)
    if (G.Succession) out = out.concat(G.Succession.year(null, U.dateNum(s.date) === (G.CourtHistory && G.CourtHistory.baseline)));
    // 아이들이 자란다
    if (G.Family && G.Family.newYear) out = out.concat(G.Family.newYear());
    if (G.HomeLife) out = out.concat(G.HomeLife.newYear());
    if (G.Siblings) out = out.concat(G.Siblings.newYear());
    if (G.KidCrew) out = out.concat(G.KidCrew.newYear());   // 서른이 넘도록 집에 들르지 않으면 아들이 편지를 남기고 떠난다   // 동생들이 자란다 · 스무 살 · 스물두 살 (js/systems/siblings.js)
    if (G.Wander) out = out.concat(G.Wander.newYear());
    // 새로 간행된 책: 도서관을 다시 찾을 이유가 생긴다
    G.BOOKS.forEach(function (b) {
      if (b.y !== s.date.y || b.y <= 1480) return;
      var libs = b.libs.map(function (id) { return G.CITY_DATA[id].name; }).join('·');
      out.push({ icon: 'book', history: true, text: b.title + U.jx(b.title, '이/가') + ' 새로 나왔다. ' + libs + '의 도서관에 들어왔다고 한다.' });
    });
    // 늦게 나온 책의 필사본이 한꺼번에 돌기 시작하는 해 — 책마다 알리면 너무 많아 한 줄로 (js/data/clues.js G.bookEarlyList)
    var eb = G.bookEarlyList ? G.bookEarlyList() : [], ek = (G.BALANCE && G.BALANCE.bookEarly) || {};
    if (eb.length && s.date.y === ek.from) out.push({ icon: 'book', history: true, historyType: 'changed', text: '먼 땅의 옛 유적과 짐승을 적은 지은이 모를 초고 필사본 ' + eb.length + '권이 학자들 사이에 돌기 시작했다. 여러 도서관에 들어왔다고 한다.' });
    // 새로 세워진 도시·사라진 마을 (cities.js 의 founded / until): 개척 도시가 역사 연도에 맞춰 열린다
    var born = [], gone = [];
    G.CITY_DATA.forEach(function (c) {
      if (c.founded === s.date.y && c.founded > 1480) born.push(c);
      if (c.until === s.date.y) gone.push(c);
    });
    if (born.length) out.push({ icon: 'castle', history: true, text: born.map(function (c) { return c.nation + '의 ' + c.name; }).join(', ') +
      U.jx(born[born.length - 1].name, '이/가') + ' 세워졌다.' });
    gone.forEach(function (c) {   // 같은 자리에 새 도시가 섰으면 이름이 바뀐 것 (뉴암스테르담 → 뉴욕)
      var nw = born.filter(function (b) { return Math.abs(b.lat - c.lat) + Math.abs(b.lon - c.lon) < 0.5; })[0];
      out.push({ icon: 'castle', history: true, text: nw ? c.name + U.jx(c.name, '이/가') + ' ' + nw.nation + '의 ' + nw.name + U.jx(nw.name, '으로/로') + ' 바뀌었다.'
        : c.name + '의 옛 마을은 이제 남아 있지 않다고 한다.' });
    });
    var age = R.age();
    // aging effects
    if (age < 30) { s.player.st.str = Math.min(99, s.player.st.str + U.ri(0, 1)); }
    if (G.Story && G.Story.noHeirs(s)) return out;
    if (age >= 45) { s.player.st.str = Math.max(10, s.player.st.str - U.ri(1, 3)); s.player.st.mar = Math.max(10, s.player.st.mar - U.ri(0, 2)); }
    if (age >= 62 && U.chance((age - 60) * 0.04)) {
      out.push({ icon: 'skull', text: '나이가 들어 몸이 예전 같지 않다...', old: true });
      s.player.hp = Math.max(10, s.player.hp - 25);
    }
    return out;
  };
})(window.G = window.G || {});
