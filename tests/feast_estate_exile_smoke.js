/* 조선 잔치 · 작위 저택 · 망명 · 동아시아 배 이름 (tests/feast_estate_exile_smoke.js) — node tests/feast_estate_exile_smoke.js
   · 조선 자택: 「무도회를 연다」 메뉴 없음 → 품계가 오르면 자택에 들어설 때 청지기가 잔치를 권한다(사건) · 양반 자제 손님 · 도깨비 · 매파의 혼담
   · 아내가 있으면 양반 댁 혼담이 오지 않음 · 계례 · 회갑연 · 바다 건너 손님은 고장이 열렸을 때만 · 여성 제독: 도령 데릴사위
   · 유럽 작위 → 왕도 저택(유럽에 집이 없을 때만) → 저택에서 무도회(유럽 손님)
   · 망명: 고를 수 있는 나라 군주에게만 · 조건 · 나라·모항·작위·외교·배신자 쫓김 · 명예 작위 → 귀족 작위
   · 배 이름: 조선 제독 · 일본·명 조선소 · 잉글랜드 · 천자문 순번 · 콘솔 오류 0 */
const path = require('path'); const { pathToFileURL } = require('url'); const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--disable-quic', '--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  try {
    const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = []; page.on('pageerror', e => errs.push('PAGEERR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Ball && G.Feast && G.TitleHome && G.Exile && G.ShipNames && G.Scenes && G.Scenes.city, null, { timeout: 90000, polling: 200 });
    const out = await page.evaluate(async () => {
      const R = []; const ok = (c, m) => R.push((c ? '✓ ' : '✗ ') + m); const sleep = ms => new Promise(r => setTimeout(r, ms));
      await G.Game.ensureGeo(); G.Nav.init();
      const UI = G.UI, BL = G.Ball, FE = G.Feast;
      const said = [], Q = [], asked = [];
      UI.say = async (t, w) => { said.push(((w && w.name) || '') + ': ' + t); };
      UI.ask = async (t, ch) => { asked.push(t + ' ⇒ ' + ch.map(c => c.label).join(' | ')); const a = Q.shift(); const v = typeof a === 'function' ? a(ch) : a; const hit = ch.find(c => c.value === v); return hit ? hit.value : ch[0].value; };
      UI.confirm = async () => true; UI.alert = async (t) => { said.push('[알림] ' + t); }; UI.choose = async (t, o) => o[0].value; UI.fade = async fn => { fn(); }; UI.toast = (t) => { said.push('[토스트] ' + t); };
      const newGame = (nation, g) => { G.State.newGame({ name: '해진 정', nation, job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 62, mar: 58, cha: 70 }, sk: {}, lg: [], diff: 'normal', g: g || 'm', byNation: true }); const s = G.Game.state; s.player.gold = 500000; return s; };

      // ───────────── 조선 잔치
      let s = newGame('KR');
      const home = G.CITY_DATA[s.player.home], HM = G.Scenes.city.B.home;
      ok(home.id === 190 && BL.mode(home).id === 'feast', '조선 자택(한양)은 잔치 갈래');
      G.Court.state().titles.KR = 3;
      ok(!HM.menu(home).filter(Boolean).some(x => /무도회|잔치를 연다|데뷔탕트|계례/.test(x.label)), '자택 메뉴에 무도회·잔치 단추가 없다 (잔치는 사건)');
      ok(BL.feastOccasion(home) && BL.feastOccasion(home).kind === 'promo', '품계가 오른 뒤 처음 → 「경사」 잔치 거리');
      FE.forceGoblin = 'none'; const realPick = BL.pickGuests; BL.pickGuests = n => ['fk_seo', 'fk_han', 'fk_kwon'].map(id => G.FEAST_GUEST[id]).slice(0, n);
      BL.rec('fk_seo').aff = 5; BL.rec('fk_seo').tgt = 'p';
      const U_ch = G.U.chance; G.U.chance = p => p >= 0.69 && p <= 0.71 ? true : U_ch(p);
      Q.push('yes', 'poem'); said.length = 0; asked.length = 0;
      const gold0 = s.player.gold, day0 = s.day;
      await BL.homeHint(home); G.U.chance = U_ch;
      ok(said.some(x => /^청지기:.*수군 우후|^청지기:.*오르신 일로/.test(x)), '청지기가 경사 잔치를 권한다');
      ok(asked.some(x => /잔치를 열까/.test(x)), '열지 말지 고른다');
      ok(s.player.gold < gold0 && s.day > day0, '잔치 비용 · 하루 지남 (' + (gold0 - s.player.gold) + '닢)');
      ok(said.some(x => /안채로 드시옵니다/.test(x)) && said.some(x => /차일/.test(x)), '규수가 어머님을 모시고 안채로 · 차일 친 마당');
      ok(asked.some(x => /몸종을 통해/.test(x) && /시를 지어 화답한다/.test(x) && !/춤을 청한다/.test(x)), '몸종이 나르는 쪽지 · 다가감은 시·바다·경서·거문고 (춤 없음)');
      ok(BL.rec('fk_seo').aff > 20, '서 규수가 좋아하는 「시」 → 호감 ' + BL.rec('fk_seo').aff);
      ok(BL.rec('fk_han').envy === 1 && said.some(x => /^한초련:.*희원 아씨는 글 한 줄로/.test(x)), '맞수 한 규수가 시샘 ({fav} 자리에 아낀 규수 이름)');
      ok(!said.some(x => /왕녀|공주/.test(x)), '잔치에는 왕녀가 오지 않음');
      ok(G.Game.state.log.some(l => /품계가 올라.*잔치를 열었다/.test(l.t || l.text || l)), '일지: 품계가 올라 잔치');
      ok(!BL.feastOccasion(home), '곧바로는 다시 권하지 않음 (간격)');
      // 도깨비
      FE.forceGoblin = 'win'; Q.push('feed'); said.length = 0; const g1 = s.player.gold;
      await FE.goblin(home, { guests: [], out: [], debut: null }, BL._h);
      ok(s.player.gold > g1 && said.some(x => /금 나와라, 뚝딱/.test(x)) && said.some(x => /^도깨비:/.test(x)), '도깨비를 메밀묵으로 대접 → 엽전 꾸러미 +' + (s.player.gold - g1));
      FE.forceGoblin = 'lose'; Q.push('guard'); const f1 = s.player.fame;
      await FE.goblin(home, { guests: [], out: [], debut: null }, BL._h);
      ok(s.player.fame < f1 && FE.goblinState().fails === 1, '하인으로 쫓으면 도깨비가 잔치를 망침');
      FE.forceGoblin = 'none';
      // 매파의 혼담 → 본처
      BL.rec('fk_seo').aff = 100; BL.rec('fk_seo').tgt = 'p'; BL.autoWed = true; said.length = 0;
      await BL._t.proposal({ guests: [G.FEAST_GUEST.fk_seo], out: [] });
      ok(s.player.wife === 'fk_seo' && said.some(x => /^매파 \(달성 서씨 판서 댁\):.*사주단자/.test(x)), '매파가 혼담 → 서희원과 혼인');
      const ws = G.Family.wifeSpeaker();
      ok(ws && ws.name === '서희원', '아내로 말한다: ' + (ws && ws.name));
      // 아내가 있으면 혼담 없음
      BL.rec('fk_han').aff = 100; BL.rec('fk_han').tgt = 'p'; const nw = (s.player.wives || []).length;
      await BL._t.proposal({ guests: [G.FEAST_GUEST.fk_han], out: [] });
      ok(BL.rec('fk_han').wed == null && (s.player.wives || []).length === nw, '아내가 있으면 양반 댁은 딸을 보내지 않는다 (둘째 부인 없음)');
      BL.autoWed = null;
      // 바다 건너 손님
      BL.pickGuests = realPick;
      ok(!BL.mode(home).ladies.some(l => l.far), '일본·명·대월·인도 손님은 열리기 전엔 없다');
      FE.forceOpen = { JP: true }; const md = BL.mode(home);
      ok(md.ladies.some(l => l.cul === 'JP') && !md.ladies.some(l => l.cul === 'CN'), '일본이 열리면 일본 규수가 손님 후보');
      FE.forceOpen = null;
      G.Court.state().titles.VJ = 1;
      ok(BL.mode(home).ladies.some(l => l.cul === 'IN'), '비자야나가르 작위를 받으면 인도 손님도 열린다');
      delete G.Court.state().titles.VJ;
      FE.forceOpen = { JP: true, CN: true, VN: true };
      BL.useMode(home); G.U.chance = () => true; let farMax = 0;
      for (let i = 0; i < 20; i++) farMax = Math.max(farMax, BL.pickGuests(4).filter(l => l.far).length);
      G.U.chance = U_ch; FE.forceOpen = null;
      ok(farMax === 1, '바다 건너 손님은 한 잔치에 한 사람까지');
      // 계례
      s.player.kids = s.player.kids || [];
      s.player.kids.push({ name: '서연', given: '서연', sex: 'f', born: { y: s.date.y - 15, m: 1, d: 1 }, st: { cha: 80 }, sk: {} });
      G.Ball.state().feastLast = s.day; Q.push(2); said.length = 0; asked.length = 0;
      await BL.homeHint(home);
      const kid = s.player.kids[s.player.kids.length - 1];
      ok(said.some(x => /머리를 올릴 나이/.test(x)) && asked.some(x => /비녀/.test(x)), '열다섯 딸 → 아내가 계례를 귀띔 · 비녀와 옷을 고른다 (잔치 간격 중이어도)');
      ok(kid.debut && said.some(x => /쪽을 찌고 비녀를 꽂아/.test(x)), '계례를 치렀다 (점수 ' + (kid.debut && kid.debut.score) + ')');
      // 회갑연
      s.player.born.y = s.date.y - 61; G.Ball.state().feastLast = s.day - 400; Q.push('yes'); said.length = 0;
      ok(BL.feastOccasion(home).kind === 'hwangap', '예순이 넘으면 회갑연 거리');
      await BL.homeHint(home);
      ok(G.Ball.state().hwangap && said.some(x => /큰상/.test(x)), '회갑연을 열었다 (한 번)');
      // 물리치면 한동안 다시 권하지 않음
      G.Court.state().titles.KR = 4; G.Ball.state().feastLast = s.day - 400; Q.push('no');
      await BL.homeHint(home);
      ok(BL.feastOccasion(home)?.kind !== 'promo', '「사양한다」면 같은 경사로는 한동안 권하지 않음');

      // ───────────── 여성 제독 — 도령 데릴사위
      s = newGame('KR', 'f'); G.Court.state().titles.KR = 2;
      BL.useMode(G.CITY_DATA[s.player.home]);
      ok(BL.mode(G.CITY_DATA[s.player.home]).gents.every(l => l.g === 'm') && BL.pickGuests(3).every(l => l.g === 'm'), '여성 제독의 잔치에는 도령들');
      BL.rec('fg_jo').aff = 100; BL.rec('fg_jo').tgt = 'p'; BL.autoWed = true; said.length = 0;
      await BL._t.proposal({ guests: [G.FEAST_GUEST.fg_jo], out: [] });
      ok(G.Husbands.is('fg_jo') && s.mates.some(m => m.id === 'fg_jo') && said.some(x => /데릴사위/.test(x)), '조무현이 데릴사위로 → 남편이 되어 부하로 배에 오름');
      BL.autoWed = null;

      // ───────────── 유럽 작위 저택
      s = newGame('KR');
      const HRE = G.COURT.realms.HRE, cap = G.TitleHome.capital(HRE);
      ok(G.TitleHome.eligible(HRE), '조선 제독(유럽에 집이 없음) → 신성로마제국 작위로 저택을 받을 수 있다');
      G.Court.state().titles.HRE = 1; said.length = 0;
      await G.TitleHome.onTitle(G.SPONSOR[HRE.sponsors[0]], HRE);
      ok(G.State.deserialize(G.State.serialize()).estates[cap.id]?.realm === HRE.id, '저택을 기록한 일지가 복원된다');
      ok(G.TitleHome.at(cap.id) && said.some(x => /저택 한 채를 내리겠소/.test(x)), cap.name + '에 저택을 받았다');
      ok(!G.TitleHome.eligible(G.COURT.realms.FR), '유럽에 집이 생긴 뒤에는 더 받지 않는다');
      const bl = G.Scenes.city.buildings(cap);
      ok(bl.some(x => x.kind === 'estate' && x.name === '자택'), cap.name + ' 거리에 「자택」');
      const em = G.TitleHome.B.menu(cap).filter(Boolean);
      ok(em.some(x => x.label === '무도회를 연다') && BL.mode(cap).id === 'ball', '저택 메뉴에 「무도회를 연다」 (유럽 갈래)');
      G.Ball.state().last = null; BL.forceWitch = 'none'; Q.push('dance'); said.length = 0;
      await BL.host(cap); BL.forceWitch = null;
      ok(said.some(x => /^집사:.*드십니다/.test(x)) && G.Game.state.log.some(l => new RegExp(cap.name + ' 저택에서 무도회').test(l.t || l.text || l)), '저택에서 유럽 무도회 — 집사가 귀한 손님을 알린다');
      ok(BL.mode(G.CITY_DATA[s.player.home]).id === 'feast', '한양 자택은 여전히 잔치');
      // 옛 저장: 왕도에 들르면
      s = newGame('KR'); G.Court.state().titles.EN = 1;
      const lon = G.TitleHome.capital(G.COURT.realms.EN); await G.TitleHome.arrive(lon);
      ok(G.TitleHome.at(lon.id), '이미 유럽 작위가 있으면 그 왕도(' + lon.name + ')에 들를 때 저택');
      s = newGame('PT'); ok(!G.TitleHome.eligible(HRE), '포르투갈 제독(리스본에 집)은 받지 않는다');

      // ───────────── 망명
      s = newGame('KR'); G.Court.state().titles.KR = 3;
      const pt = G.SPONSOR.pt_king, fr = G.SPONSOR.fr_king, kr = G.SPONSOR.kr_king;
      ok(!G.Exile.palaceItem(kr), '제 나라 군주에게는 「망명을 청한다」 없음');
      ok(G.Exile.palaceItem(fr) && G.Exile.target(fr) === 'FR', '고를 수 있는 나라(프랑스)의 군주에게도 망명할 수 있다');
      G.Sponsor.rel('pt_king').trust = 10; s.player.fame = 1000;
      const it0 = G.Exile.palaceItem(pt);
      ok(it0 && it0.dim && /신뢰/.test(it0.sub), '신뢰가 모자라면 흐리게 (' + it0.sub + ')');
      said.length = 0; await G.Exile.ask(pt);
      ok(s.player.nation === 'KR' && said.some(x => /아직 모르겠소/.test(x)), '조건이 안 되면 군주가 거절');
      G.Sponsor.rel('pt_king').trust = 40; G.Exile.autoYes = true;
      s.moored = { 190: [G.R.newShip(s.fleet.ships[0].type, '시험')] };
      const krTrust0 = G.Sponsor.rel('kr_king').trust;
      await G.Exile.ask(pt);
      ok(s.player.nation === 'PT' && s.player.home === 0, '포르투갈로 망명 → 나라 PT · 모항 리스본');
      ok(!G.Court.state().titles.KR, '조선 작위 몰수');
      ok(G.Rel.mine() === 'PT' && G.R.heroFaith() === 'C', '외교·믿음이 포르투갈의 것');
      ok(G.Sponsor.rel('kr_king').trust < krTrust0, '조선 임금의 신뢰 −');
      ok(G.Exile.traitorCity(G.CITY_DATA[190]) === 'KR' && G.Exile.traitorCity(G.CITY_DATA[0]) == null, '조선 땅은 배신자를 쫓는다');
      const tm = G.Scenes.city.B.trade.menu(G.CITY_DATA[190]).filter(Boolean);
      ok(tm.some(x => x.label === '구입' && x.dim && /배신자/.test(x.sub)), '한양 교역소가 거래 거부');
      const nv = { kind: 'navy', nation: '조선', n: 3 }; G.SeaFolk.decorate(nv);
      const resumed = G.State.deserialize(G.State.serialize());
      ok(resumed.exile?.hist[0]?.from === 'KR' && resumed.exile?.hist[0]?.to === 'PT' && resumed.exile.betrayed.KR > resumed.day,
        '옮긴 모항과 망명 기록·추격 기한이 일지에 남는다');
      ok(nv.hostile && nv.traitor === 'KR' && /배신자를 잡아라/.test(G.Rel.encounterText(nv)) && G.Court.lawful(nv), '조선 수군이 덤빈다 · 쳐도 악명 없음');
      ok(s.moored[190][0].dockDay === s.day, '옛 모항 도크의 배에 기한이 붙음');
      ok(BL.mode(G.CITY_DATA[0]).id === 'ball', '새 자택(리스본)은 무도회');
      const it1 = G.Exile.palaceItem(G.SPONSOR.es_crown);
      ok(it1 && it1.dim && /달 뒤/.test(it1.sub), '5년 안에는 다시 망명 못 함');
      ok(G.Exile.palaceItem(kr) && /배신한 나라/.test(G.Exile.palaceItem(kr).sub), '버린 나라로는 돌아갈 수 없다');
      // 명예 작위 → 귀족 작위
      s = newGame('ES'); G.Court.state().titles.EN = 2; G.Sponsor.rel('en_king').trust = 50;
      const r = G.Exile.execute('EN', G.SPONSOR.en_king);
      ok(s.player.nation === 'EN' && G.Court.state().titles.EN === 3 && G.Court.title(G.COURT.realms.EN).ko === '남작', '잉글랜드 명예 남작 → 잉글랜드 귀족 「남작」 (' + (r.conv && r.conv.to) + ')');
      G.Exile.autoYes = null;

      // ───────────── 배 이름
      s = newGame('KR'); const SN = G.ShipNames;
      const krn = []; for (let i = 0; i < 30; i++) krn.push(SN.suggest(G.CITY_DATA[190]));
      const westish = krn.filter(n => G.SHIP_NAMES.indexOf(n) >= 0);
      ok(!westish.length, '조선 조선소: 유럽 이름 없음 — 예: ' + krn.slice(0, 8).join(' · '));
      const lis = []; for (let i = 0; i < 10; i++) lis.push(SN.suggest(G.CITY_DATA[0]));
      ok(!lis.some(n => G.SHIP_NAMES.indexOf(n) >= 0), '조선 제독은 리스본에서 사도 조선 이름 — ' + lis.slice(0, 4).join(' · '));
      s.fleet.ships[0].name = '천자';
      G.U.rand = (o => () => 0.35)(G.U.rand);
      ok(SN.eastName('KR', G.CITY_DATA[190]) === '지자', '천자문 순번: 천자호가 있으면 다음은 지자호');
      s = newGame('PT'); G.U.rand = Math.random;
      const nag = SN.suggest(G.CITY_DATA[191]), can = SN.suggest(G.CITY_DATA[174]), lisP = SN.suggest(G.CITY_DATA[0]);
      ok(/마루$/.test(nag), '나가사키 조선소: ' + nag);
      ok(G.SHIP_NAMES.indexOf(can) < 0, '광주 조선소: ' + can);
      ok(G.SHIP_NAMES.indexOf(lisP) >= 0, '포르투갈 제독 · 리스본: 예전 이름 ' + lisP);
      s = newGame('EN'); const lo = SN.suggest(G.CITY_DATA[38]);
      ok(G.SHIP_NAME_SETS.EN.indexOf(lo) >= 0, '잉글랜드 제독 · 런던: ' + lo);
      return R;
    });
    out.forEach(x => console.log(x));
    console.log(errs.length ? '콘솔 오류 ' + errs.length + '\n' + errs.slice(0, 8).join('\n') : '콘솔 오류 0');
    if (out.some(x => x.startsWith('✗')) || errs.length) process.exitCode = 1;
  } finally { await b.close(); }
})();
