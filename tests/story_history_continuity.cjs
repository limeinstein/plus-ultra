/* 이야기 수명·후계, 역사 인물의 마지막 장면과 옛 항해일지 복원 검사. */
'use strict';
const fs=require('fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async function () {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' || String(cb).includes('.frameDue(') && String(cb).includes('.scene.update(') ? 0 : raf(cb);
    });
    await page.goto((process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : (process.env.WEB_BASE ? new URL('index.html',process.env.WEB_BASE).href : pathToFileURL(path.resolve(__dirname, '../index.html')).href)), { waitUntil: 'domcontentloaded', timeout: 120000 });
    try {
      await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { polling: 100, timeout: 120000 });
    } catch (error) {
      console.error('게임 시작 오류', errors);
      throw error;
    }
    const results = await page.evaluate(async () => {
      // 날짜를 넘기면 무작위 재해의 발생 지점을 찾으므로 먼저 지형을 준비한다.
      await G.Game.ensureGeo();
      const checks = [], said = [];
      function check(condition, label) {
        if (!condition) throw new Error(label);
        checks.push(label);
      }
      function fresh(y, m, d) {
        const s = G.State.newGame({ name: '시험 제독', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 },
          st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
        G.Game.state = s;
        s.date = { y, m, d };
        s.flags.prologue = true;
        s.settings.autosave = false;
        s.player.gold = 250000;
        return s;
      }
      function city(s, id) {
        const c = G.CITY_DATA[id];
        s.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat };
        return c;
      }
      function reload() { return G.Game.state = G.State.deserialize(G.State.serialize()); }
      let answer = 'yes';
      G.UI.say = async (line, who) => said.push({ line, name: who && who.name });
      G.UI.ask = async (line, opts) => (opts.find(opt => opt.value === answer) || opts[0]).value;
      G.UI.alert = async line => said.push({ line });
      G.UI.confirm = async () => false;
      G.UI.toast = () => {};
      G.UI.fade = async callback => callback && callback();
      G.UI.window = () => ({ result: Promise.resolve('ok') });
      G.FamEv.showPic = () => ({ stop: async () => {} });
      G.Game.refreshHud = () => {};
      G.StoryArt.line = async () => {};
      G.StoryArt.end = async () => {};

      G.Game.sceneName = 'city';
      for (const mode of ['story', 'jhook', 'gold', 'arslan', 'song']) {
        let s = fresh(1680, 12, 31);
        s[mode] = mode === 'arslan' ? { v: 2, beats: {}, flags: {}, fleet: {}, wed: {} } : {};
        s.player.born = { y: 1550, m: 1, d: 1 };
        s.life = { end: 130 };
        const before = { str: s.player.st.str, mar: s.player.st.mar, hp: s.player.hp };
        s = reload();
        const msgs = G.Game.passDays(2);
        check(s.date.y === 1681 && s.date.d === 2 && !s.life.end && !msgs.some(msg => msg.lifeWarn || msg.old) &&
          G.Life.maxAge() === Infinity && s.player.st.str === before.str && s.player.st.mar === before.mar && s.player.hp === before.hp,
        mode + ' 옛 수명 표시를 지우고 130세 이후에도 항해');
        said.length = 0;
        await G.Family.retire(false);
        check(said.some(entry => /엔딩/.test(entry.line)) && (await G.Family.succeed(null)) === false &&
          (await G.Family.regency(null)) === false && (await G.HeirPlan.arrange(null)) === false, mode + ' 후계 설정 경로 차단');
        if (mode === 'song') {
          s.song.end = 'done';
          s.date = { y: 1700, m: 12, d: 31 };
          s.life.end = 150;
          s.eraEnd = { at: 17010101 };
          s = reload();
          G.Game.passDays(2);
          check(G.U.dateNum(s.date) === 17010102 && !s.life.end && !s.eraEnd && !G.EraEnd.over(s) && G.Life.maxAge() === Infinity,
            '바닷길 노래 아틀란티스 직후 일지를 불러오면 종료 표시가 지워지고 귀향까지 항해');
        }
        if (mode === 'story') s[mode].end = 'done';
        else s[mode].finale = s.day;
        check(!G.Story.noHeirs(s) && G.Life.maxAge() === G.BALANCE.life.maxAge, mode + ' 종막 뒤 수명·후계 규칙 복귀');
        if (mode === 'song') check(G.EraEnd.over(s), '바닷길 노래 종막 뒤 시대 종료일 적용');
      }

      let s = fresh(1705, 1, 1);
      s.song = { prologue: 1, beats: { a4_after: 1 }, flags: {} };
      const songSponsor = G.SPONSOR.sy_imsato;
      check(G.Sponsor.present(songSponsor) && G.MateLeave.weight({ id: 'sy_hwanggyu', joined: 14800101 }) === 0,
        '오래 지난 이야기의 계약 상대와 동료를 유지');
      s.song.noSponsor = 1;
      check(!G.Sponsor.present(songSponsor), '이야기 속 계약 상대가 퇴장한 뒤에는 접견 종료');
      const ming = G.CITY_DATA.find(c => c.port && G.R.cityExists(c) && G.R.cityOwner(c) === '청' && G.Story.cityOf(c, '명'));
      check(!!ming && await G.SongStory.arrive(city(s, ming.id), {}) && G.SongStory.done('a5_contract'), '정권이 바뀐 항구에서 금봉호 장면 진행');

      s = fresh(1700, 12, 31);
      s.gold = {};
      s.newton = { met: 1, told: {} };
      G.Game.passDays(2);
      check(s.date.y === 1701 && s.date.d === 2 && !G.EraEnd.over(s), '기존 시대 종료일을 지나도 이야기 계속');
      s.gold.finale = s.day;
      s.date = { y: 1705, m: 4, d: 15 };
      s.player.born = { y: 1660, m: 1, d: 1 };
      s.eraEnd = { at: 17010101 };
      s = reload();
      check(!s.eraEnd, '남아 있던 옛 시대 종료 표시 해제');
      G.Game.newDay();
      check(s.date.d === 16 && s.newton.told.knight && G.EraEnd.over(s) && s.eraEnd.at === 17050416,
        '엔딩 이후에도 앤 여왕의 서임 소식 기록 뒤 시대 종료');
      check(G.Records.items().some(item => /앤 여왕이 케임브리지/.test(item.text) && item.date === 17050416), '앤 여왕의 소식이 항해일지에 보관됨');

      s = fresh(1533, 12, 31);
      s.arslan = { v: 2, beats: {}, flags: {}, fleet: {}, wed: {} };
      const king = G.SPONSOR.en_king, pope = G.SPONSOR.it_pope;
      delete s.spHolder;
      G.Succession.sync();
      Object.assign(G.Sponsor.rel(king.id), { met: 1, trust: 60 });
      city(s, king.city);
      await G.Court.onEnter(king);
      check(s.tudor.div.stage === 1, '런던에서 친분 조건을 채워 헨리의 의뢰를 받음');
      s.date = { y: 1534, m: 9, d: 24 };
      G.Game.newDay();
      check(!G.Sponsor.present(pope), '클레멘스 7세 사후 교황 공위');
      s.date = { y: 1534, m: 10, d: 12 };
      G.Game.newDay();
      check(G.Sponsor.holder(pope) === '바오로 3세' && Object.values(s.spDepartures || {}).some(d => d.id === pope.id), '교황 교체 뒤에도 클레멘스의 부고 보류');
      s = reload();
      const rome = city(s, pope.city);
      check(await G.Scenes.city.B.palace.enter(rome, pope.id), '로마의 역사 사건 접견 진입');
      const petition = G.Scenes.city.B.palace.menu(rome, pope.id).find(item => /특사/.test(item.label));
      check(!!petition, '교황 교체 뒤에도 특사 메뉴 표시');
      await petition.onClick();
      check(s.tudor.div.stage === 2 && said.some(entry => entry.name === '클레멘스 7세'), '클레멘스가 직접 답변');
      s.date = { y: 1547, m: 1, d: 27 };
      G.Game.newDay();
      check(G.Sponsor.holder(king) === '에드워드 6세' && Object.values(s.spDepartures || {}).some(d => d.id === king.id), '후임 국왕 즉위 뒤에도 헨리의 부고 보류');
      s = reload();
      const london = city(s, king.city);
      const gold = s.player.gold;
      check(await G.Scenes.city.B.palace.enter(london, king.id), '런던에서 헨리의 별도 접견 진입');
      check(s.tudor.div.stage === 3 && s.player.gold === gold + 6000 && said.some(entry => entry.name === '헨리 8세' && /거절했다고/.test(entry.line)),
        '헨리의 이름과 사례금으로 마지막 단계 완료');
      const notice = G.Succession.daily();
      check(notice.some(msg => /헨리 8세.*떠났다/.test(msg.text)) && !G.Succession.daily().length, '완료 뒤 보류한 부고 한 번 발행');

      s = fresh(1492, 5, 1);
      s.story = {};
      s.medici = { stage: 3, start: 14920401, due: 14920408, got: {}, visit: {} };
      s = reload();
      const medici = G.SPONSOR.it_medici;
      const fl = city(s, medici.city);
      check(!G.Medici.daily().length && s.medici.due > 14920408 && G.Sponsor.holder(medici) === '로렌초 데 메디치',
        '옛 저장의 로렌초 사망일 기한을 의뢰 기간으로 복구');
      const deliver = G.Scenes.city.B.palace.menu(fl, medici.id).find(item => /사례 3만/.test(item.sub));
      check(!!deliver, '피렌체 왕궁에서 은행 정산 가능');
      await deliver.onClick();
      check(s.medici.end === 'done' && G.Sponsor.holder(medici) !== '로렌초 데 메디치', '정산 뒤 메디치 가 당주 교체');

      s = fresh(1547, 1, 2);
      s.jhook = {};
      s.barb = { stage: 'call', met: 1 };
      city(s, 28);
      check(G.Barb.pending() && !G.Barb.daily().some(msg => /하이레딘 파샤의 죽음/.test(msg.text)), '바르바로사 부고보다 제노바 협상 진행');
      answer = 'watch';
      await G.Barb.check();
      check(s.barb.stage === 'done' && G.Barb.daily().some(msg => /하이레딘 파샤의 죽음/.test(msg.text)), '제노바 협상 뒤 바르바로사 부고');

      s = fresh(1610, 5, 12); // 부고가 아직 소식 기한 안에 있을 때 책을 받는다.
      s.gold = {};
      s.ricci = { zq: 'boat', beijing: 1, owe: 1, told: {} };
      city(s, 188);
      check(G.Ricci.pending() && !G.Ricci.daily().some(msg => /리치의 죽음/.test(msg.text)), '북경에서 약속한 책을 받을 때까지 리치 보존');
      await G.Ricci.check();
      check(!s.ricci.owe && !!G.R.hasItem('rc_euclid') && G.Ricci.daily().some(msg => /리치의 죽음/.test(msg.text)), '책을 전한 뒤 리치 부고');

      s = fresh(1642, 1, 2);
      s.song = {};
      s.brothers = { swap: 'help', faces: 1, leave: 'yes', kyodong: 1, imhae: 'sea', told: {} };
      city(s, 190);
      check(G.Brothers.pending() && !G.Brothers.daily().some(msg => /【제주】/.test(msg.text)), '두 왕자의 마지막 선택까지 제주 소식 보류');
      answer = 'swap';
      await G.Brothers.check();
      check(!!s.brothers.last && G.Brothers.daily().some(msg => /【제주】/.test(msg.text)), '마지막 선택이 반영된 제주 소식');

      s = fresh(1720, 1, 1);
      s.arslan = { v: 2, prologue: true, beats: { f_rome: 20 }, flags: {}, fleet: {}, wed: {}, startDay: 0 };
      s.loc = { mode: 'sea', lon: 12.2, lat: 41.7 };
      s = reload();
      check(G.Arslan.seaPending() && !G.EraEnd.over(s), '로마 공연 직후에 끊긴 옛 항해에서 종막 재개');
      await G.Arslan.atSea();
      check(G.Arslan.done('f_bed') && G.Arslan.done('f_soup') && G.Arslan.done('f_roster') && s.arslan.finale != null &&
        said.some(entry => entry.name === '젬' && /갈 수 있었다/.test(entry.line)) && !G.Arslan.seaPending(), '젬이 생존해 합류 장면 뒤 종막 완료');

      s = fresh(1700, 12, 31);
      s.player.born = { y: 1650, m: 1, d: 1 };
      s.newton = { met: 1, told: {} };
      G.Game.passDays(2);
      check(s.date.y === 1701 && s.date.d === 1 && G.EraEnd.over(s), '일반 항해의 시대 종료일');
      s = fresh(1560, 12, 31);
      s.player.born = { y: 1481, m: 1, d: 1 };
      G.Game.passDays(2);
      check(s.life.end === 80 && s.date.d === 1, '일반 항해의 80세 수명');
      return checks;
    });
    const output=process.env.OUT||path.join(__dirname,'../artifacts/story-history');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'browser-checks.json'),JSON.stringify({...await page.evaluate(()=>({version:G.Scenes.title.version,channel:window.PU_WEB_CHANNEL||'stable'})),checks:results,errors},null,2));
    {const output=process.env.OUT||path.join(__dirname,'../artifacts/story-history');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'browser-checks.json'),JSON.stringify({...await page.evaluate(()=>({version:G.Scenes.title.version,channel:window.PU_WEB_CHANNEL||'stable'})),checks:results,errors},null,2));}
    assert.deepEqual(errors, []);
    results.forEach(result => console.log('✓ ' + result));
    console.log('콘솔 오류 0');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
