/* 한국어 동아시아 첫 발견과 이야기의 선택 장면. node tests/elf_east_story_smoke.cjs */
'use strict';
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const frame = window.requestAnimationFrame;
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : frame.call(window, cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 120000 });
    console.log(await page.evaluate(() => {
      const s = G.Game.state = G.State.newGame({ name: '발견', nation: 'PT', job: 'explorer', age: 26,
        birth: {m: 1, d: 1}, st: {str: 60, int: 60, mar: 60, cha: 60}, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.settings.res = 0.35;
      s.date = { y: 1480, m: 1, d: 1 };
      const ds = G.DiscStories, dv = G.DiscVoice, check = (v, msg) => { if (!v) throw Error(msg); };
      const east = G.DISCOVERIES.filter(d => G.EAST_ASIA.includes(d.reg));
      const elves = Object.values(G.MATE).filter(m => m.elfSister || m.elf);
      const first = {id: 'jh_smith', role: 'first'}, elf = {id: 'elf_galadriel', role: 'nav'};
      s.mates = [first, elf];
      let scenes = 0, regular = 0;
      for (const d of east) {
        const plan = ds.plan(d);
        if (plan) {
          scenes++;
          check(plan.lines.some(l => l.id === elf.id && l.text), d.id + ' 전용 장면');
          if (plan.kind === 'chorus') check(plan.participants.includes(elf.id) &&
            plan.participants.length <= G.BALANCE.discStory.chorusMax, d.id + ' 합창');
        } else {
          regular++;
          const rows = dv.reveal(d, 1);
          check(rows.length === 1 && rows[0].m.id === elf.id && rows[0].text, d.id + ' 일반 대사');
        }
        for (const md of elves) {
          elf.id = md.id;
          const line = dv.eastElf(d);
          check(line?.m === elf && line.text && !/undefined|\{.*?\}/.test(line.text), d.id + ' ' + md.id);
        }
        elf.id = 'elf_galadriel';
      }
      check(scenes && regular && elves.some(m => m.elfSister) && elves.some(m => m.elf), '현행·옛 엘프와 두 발견 경로');
      const wall = G.DISC.greatwall, word = dv.eastElf(wall).text;
      check(!dv.eastElf(G.DISC.stonehenge), '다른 지역');
      s.settings.banter = false;
      check(!dv.eastElf(wall) && !ds.plan(wall), '수다 끄기');
      s.settings.banter = true;
      for (const role of ['captain', 'crew', 'none']) {
        elf.role = role;
        check(!dv.eastElf(wall), '기함 보직 밖 ' + role);
      }
      elf.role = 'nav';
      const cap = G.BALANCE.discStory.chorusMax;
      G.BALANCE.discStory.chorusMax = 2;
      try {
        const members = ds.plan(G.DISC.ds_415).participants;
        check(members.length === 2 && members.includes(first.id) && members.includes(elf.id), '합창의 부관과 엘프');
      } finally { G.BALANCE.discStory.chorusMax = cap; }
      s.mates.push({id: 'h_xuxiake', role: 'surveyor'});
      const kin = dv.reveal(G.DISC.huangshan, 2);
      check(kin[0]?.kin && kin[0].m.id === 'h_xuxiake' && kin[1]?.m.id === elf.id, '인연 대사가 먼저');
      s.mates.pop();
      const p = ds.plan(G.DISC.sy_longmen);
      ds.commit(p);
      check(!ds.plan(G.DISC.sy_longmen).lines.some(l => l.text === dv.eastElf(G.DISC.sy_longmen).text), '재방문 중복');
      s.mates = [elf, {id: 'elf_arwen', role: 'first'}];
      const multi = ds.plan(wall).lines;
      check(multi.some(l => l.id === 'elf_arwen' || l.id === elf.id) && !multi.some(l => l.text === word), '이미 말한 엘프');
      s.mates = [first, elf];
      return { scenes, regular, elves: elves.length, pairs: Object.keys(G.ELF_EAST_LINES).length };
    }));
    // 장면 자료만 보지 않고 실제 대화창에서 이름과 문장을 함께 확인한다.
    for (const id of ['china', 'greatwall']) {
      await page.evaluate(id => {
        const d = G.DISC[id], row = G.DiscVoice.eastElf(d);
        window.testTalk = { text: row.text, name: row.d.name, done: false };
        G.Scenes.discoveryVoices(d).then(() => { window.testTalk.done = true; });
      }, id);
      let seen = false, done = false;
      for (let i = 0; i < 100 && !done; i++) {
        await page.waitForTimeout(70);
        const line = await page.evaluate(() => {
          const t = window.testTalk, body = document.body.textContent;
          return { done: t.done, seen: body.includes(t.name) && body.includes(t.text), open: !!document.querySelector('.dlg') };
        });
        seen ||= line.seen;
        done = line.done;
        if (line.open && !done) await page.keyboard.press('Enter');
      }
      assert.ok(done && seen, id + ' 엘프 대화창');
    }
    await page.evaluate(async () => {
      const say = G.UI.say, log = [], s = G.Game.state;
      G.UI.say = async t => { log.push(t); };
      const take = () => log.splice(0).join(' ');
      try {
        s.jhook = {beats: {}};
        const scene = G.JHOOK.beats.find(b => b.id === 'a5_chenlei');
        for (const on of [false, true]) {
          if (on) s.mates.push({id: 'jh_lucia', role: 'nav'});
          await G.JHook.play(scene.lines);
          const lines = take();
          if (lines.includes('부목') !== on || !lines.includes('수로')) throw Error('루시아 영입 순서');
        }
        delete s.jhook;
        const t = s.song = {beats: {}, prologue: 1, flags: {}, rep: [], marks: {}};
        const farewell = G.SONG.beats.find(b => b.id === 'a11_farewell');
        for (const confess of [false, true]) {
          if (confess) t.beats.r7_confess = 0;
          await G.SongStory.play(G.SONG.ending.meet);
          await G.SongStory.play(farewell.lines);
          const lines = take();
          if (lines.includes('같지는 않았어요') !== confess || lines.includes('아직 조금 좋아해요') !== confess ||
              lines.includes('돛부터 세어') === confess || lines.includes('비뚤비뚤') === confess) throw Error('소영 고백 분기');
        }
        // 같은 항구에서 회복 전후로 선택 장면이 열리는지 본다.
        G.FX.song = { ...G.FX.song, noWait: true };
        for (const b of G.SONG.beats) t.beats[b.id] = 0;
        delete t.beats.r7_confess;
        t.act = 10;
        t.voice = {ok: false};
        const port = G.CITY_DATA.find(c => c && c.port && c.region === 0);
        if (await G.SongStory.cityBeat(port, {})) throw Error('목소리를 잃은 동안 고백');
        t.voice.ok = true;
        if (!await G.SongStory.cityBeat(port, {}) || !G.SongStory.done('r7_confess')) throw Error('회복 뒤 고백');
      } finally { G.UI.say = say; }
    });
    assert.deepEqual(errors, []);
    console.log('통과 · 두 발견 대화창 · 루시아 합류 · 고백과 회복 전후 · 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
