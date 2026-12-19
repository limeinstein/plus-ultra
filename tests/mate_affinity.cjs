/* 선물·선실 장식과 실제 대화창에서 오르는 애정과 친분. 파일판 Chrome에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--allow-file-access-from-files',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());

    const checks = await page.evaluate(async () => {
      const results = [];
      function ok(v, msg) { if (!v) throw Error(msg); results.push(msg); }
      G.Scenes.title.exit();
      await G.Loader.hide();
      G.UI.clearScreen();
      G.State.newGame({ name: '동료 시험', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, mar: 60, int: 60, cha: 60 }, sk: { hist: 3 }, lg: G.LANGS.map(() => 3), diff: 'normal' });
      const s = G.Game.state, R = G.R, UI = G.UI, C = G.Scenes.city, port = G.CITY_DATA[0];
      s.settings.res = .35;
      s.loc = { mode: 'city', city: 0 };
      s.date = { y: 1500, m: 3, d: 7 };
      s.player.gold = 99999;
      s.player.items = [];
      s.player.equip = {};
      const man = { id: 'rocco', role: 'first', loyal: 50 }, woman = { id: 'scheherazade', role: 'purser', loyal: 50 };
      s.mates = [man, woman];
      const ids = ['rapier', 'leather', 'compass', 'gayageum', 'r_archaeopteryx', 'tr_tiger'];
      for (const m of s.mates) {
        ok(R.mateAffinity(m) === 0, '옛 일지의 빈 호감 ' + m.id);
        for (const id of ids) {
          R.addItem(id);
          const item = s.player.items.find(x => x.id === id), a = R.mateAffinity(m), l = m.loyal;
          const r = R.giveMateItem(m, item);
          ok(r && !r.consumed && m.items.some(x => x.id === id) && R.mateAffinity(m) > a && m.loyal > l, m.id + ' 보관·호감·충성 ' + id);
          ok(!R.giveMateItem(m, item) && R.mateAffinity(m) === a + r.affGain && m.loyal === l + r.loyalGain, '잘못된 재전달 차단 ' + id);
        }
      }
      ok(man.friendAff === 25 && !man.aff && woman.aff === 25 && !woman.friendAff, '남성 제독의 친분과 애정 분리');
      const copy = G.State.deserialize(G.State.serialize());
      ok(copy.mates[0].friendAff === 25 && copy.mates[1].aff === 25 && copy.mates[0].decorGifts.r_archaeopteryx, '저장 복원');
      const l0 = man.loyal;
      R.reclaimDecor(man, man.items.find(x => x.id === 'r_archaeopteryx'));
      R.giveMateItem(man, s.player.items.find(x => x.id === 'r_archaeopteryx'));
      ok(man.friendAff === 25 && man.loyal === l0, '회수·재전달 중복 방지');
      R.addItem('ring');
      ok(!R.giveMateItem(man, s.player.items[0]) && R.itemCount('ring') === 1, '약속 반지 보호');

      // 대사창을 실제로 띄우고 글이 보인 뒤 넘긴다. 그림 재생과 주점의 무작위 손님만 생략한다.
      const current = {};
      C.current = () => current;
      const menus = [], choices = [];
      const timer = setInterval(() => {
        const back = Array.from(document.querySelectorAll('.modal-back')).at(-1);
        if (!back || back.querySelector('[style*="visibility: hidden"]')) return;
        const buttons = Array.from(back.querySelectorAll('.askrow button'));
        if (buttons.length) {
          menus.push(buttons.map(b => b.textContent).join(' '));
          const want = choices.shift() || '그만둔다';
          (buttons.find(b => b.textContent.includes(want)) || buttons.at(-1)).click();
        } else if (back.querySelector('.dialog-speech')) back.click();
        else if (back.querySelector('.obook')) back.querySelector('.foot button')?.click();
        else if (back.querySelector('.choice')) {
          const items = Array.from(back.querySelectorAll('.choice'));
          items.find(el => /전달 · 암모나이트|나침반/.test(el.textContent))?.click();
        }
      }, 90);
      const read = () => s.mates.map(m => R.mateAffinity(m));
      async function verify(label, run, expected) {
        const before = read();
        let timeout;
        try {
          const data = await Promise.race([run(), new Promise((_, reject) => {
            timeout = setTimeout(() => reject(Error(label + ' 시간 초과 ' + document.querySelector('.modal-back')?.innerText?.slice(-180))), 16000);
          })]);
          const delta = read().map((x, i) => x - before[i]), target = typeof expected === 'function' ? expected(data) : expected;
          ok(delta.every((x, i) => x === target[i]), label + ' ' + delta + ' (기대 ' + target + ')');
        } finally { clearTimeout(timeout); }
      }
      try {
        const first = G.Scenes.mateSpeaker('first'), other = G.Scenes.mateSpeaker('purser');
        await verify('두 쪽 대사와 듣는 사람', () => UI.say('첫째 쪽\f둘째 쪽', { ...first, layout: 'duo', partner: other }), [1, 0]);
        await verify('선택지가 있는 질문', () => UI.ask('떠날까요?', ['예'], other), [0, 1]);
        await verify('같은 이름의 손님', () => UI.say('손님입니다.', { name: first.name }), [0, 0]);
        await verify('함대 밖 동료', () => UI.say('밖에서 만났다.', C.B.tavern.mateSpeaker(G.MATE.duarte)), [0, 0]);
        const lib = C.B.library;
        const b = G.BOOKS.find(x => !x.jv && x.discs?.length && lib.shelfState(x).kind === 'open' && lib.speakers(x).length);
        ok(b, '함께 읽을 수 있는 책');
        await verify('도서관 단서', () => lib.pick(port, b), () => {
          const ids = s.bookLog[b.id].w;
          if (!ids.length) throw Error('도서관 발언자 없음');
          return s.mates.map(m => +ids.includes(m.id));
        });
        const disc = G.DISC.carnac;
        const seen = [], say = UI.say;
        UI.say = async (t, who) => { if (who?.portrait?.mateId) seen.push(who.portrait.mateId); return say(t, who); };
        await verify('발견물 대사', () => G.Scenes.discoveryVoices(disc), () => {
          if (!seen.length) throw Error('발견 발언자 없음');
          return s.mates.map(m => seen.filter(id => id === m.id).length);
        });
        UI.say = say;
        G.Scenes.discoveryReplay = async () => true;
        await verify('후원자 보고', () => G.Pitch.run({ d: disc, sp: G.SPONSOR.pt_king, mode: 'contract' }), res => {
          if (!res.speakers.length) throw Error('보고 발언자 없음');
          return s.mates.map(m => +res.speakers.includes(m.id));
        });
        UI.confirm = async () => true;
        C.B.tavern.encounter = async () => {};
        await verify('술집 한턱', () => C.B.tavern.treat(port), [1, 0]);
        await verify('교역소 흥정', () => C.B.trade.haggle(port), [0, 1]);
        R.addItem('r_ammonite');
        await verify('선실 장식 전달', () => G.CabinView.manageDecor(woman), [0, 5]);
        R.addItem('compass');
        choices.push('선물한다');
        await verify('술집 전달과 감사 대사 중복 방지', () => G.MateTalk.talk(port, man), [2, 0]);
        choices.push('한잔 산다', '한잔 산다');
        await verify('한잔 보상과 같은 입항의 거절', () => G.MateTalk.talk(port, man), [3, 0]);
        man.chat = G.U.dateNum(s.date);
        choices.push('요즘 어떤가');
        await verify('하루 보상을 받은 뒤의 일반 대사', () => G.MateTalk.talk(port, man), [1, 0]);
        for (const [g, m] of [['m', man], ['f', woman]]) {
          s.player.g = g;
          const d = G.MATE[m.id];
          m.aff = 100;
          m.loyal = 99; m.friendAff = 99;
          R.addItem('violin');
          const gift = R.giveMateItem(m, s.player.items.find(x => x.id === 'violin'));
          ok(gift.affGain === 1 && gift.loyalGain === 1 && m.loyal === 100, '동성 악기 선물 상한 ' + g);
          ok(m.friendAff === 100 && !R.canLoveMate(d) && !G.FamEv.canMateDate(d) && !G.Husbands.chatLine(d, m), '동성 친분 100과 옛 애정 기록 ' + g);
          const love = G.Voice.of(d).love || {}, lines = (love.a50 || []).concat(love.a80 || []);
          ok(!lines.includes(G.Voice.chat(d, m)) && !lines.includes(G.Voice.greet(d, m)), '동성 애정 대사 차단 ' + g);
          await G.MateTalk.talk(port, m);
          ok(!/청혼|데이트|둘이서/.test(menus.at(-1)), '동성 청혼과 데이트 차단 ' + g);
          ok(!await G.Wives.proposeMate(d, m) && !await G.Husbands.propose(d, m) && !G.Husbands.wedGuest(m.id), '직접 혼인도 차단 ' + g);
          m.aff = 0;
        }
        s.player.g = 'm';
        ok(R.mateAffinity(woman) === 0, '제독의 성별이 바뀌어도 친분은 애정으로 넘어가지 않음');
        s.settings.diff = 'hell';
        await verify('헬 난이도', () => UI.say('확인합니다.', other), [0, 0.33]);
        s.settings.diff = 'normal';
        woman.aff = 89;
        await verify('일반 대사로 애정 90', () => UI.say('이야기할까요?', other), [0, 1]);
        await G.MateTalk.talk(port, woman);
        ok(/청혼/.test(menus.at(-1)), '이성 청혼 유지');
      } finally { clearInterval(timer); }
      G.Info.open('mates');
      return results;
    });
    console.log(checks.join('\n'));
    const row = page.locator('tr[data-mate="rocco"]');
    await row.waitFor();
    assert.equal(await row.locator('.mb-friend').innerText(), '친분 100');
    assert.equal(await row.locator('.mb-heart').count(), 0);
    await page.selectOption('.mb-sort', 'aff');
    assert.equal(await page.locator('.mb-table tbody tr').first().getAttribute('data-mate'), 'rocco');
    await row.locator('.mb-person').click();
    assert.equal(await page.locator('.mb-facts .mb-friend').innerText(), '100 / 100');
    await page.locator('.mb-nav-person[data-mate="scheherazade"]').click();
    assert.equal(await page.locator('.mb-facts .mb-hearts').getAttribute('aria-label'), '애정 90 / 100');
    await page.waitForFunction(() => !G.Img.busy());
    assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k])), []);
    assert.deepEqual(errors, []);
    console.log('동료 수첩의 친분·애정 표시 및 정렬, 그림 누락·페이지 오류·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
