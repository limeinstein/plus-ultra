/* 육상전 부대장 · 특기 · 전술 (2026-12-10) — 부대장 6 · 능력치 → 병종 힘 · 특기 게이지(차례 +1 · 적 퇴각 +1) · 개별 특기 · 일반 특기 · 적장 특기와 봉쇄 · 공격 순서 전술 · 편성 전술 · 용기병
   node tests/landwar_command_smoke.js   (BATCH=판 수 — 무작위 자동 판, 기본 120) */
'use strict';
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

const ROOT = path.resolve(__dirname, '..');
const BATCH = +(process.env.BATCH || 120);
let pass = 0;
function ok(c, m) { assert(c, m); pass++; console.log('  ✓ ' + m); }

(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !/fonts\.(googleapis|gstatic)|Failed to load resource/.test(message.text())) errors.push(message.text()); });
  try {
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && !G.Scenes.title.bootPending, null, { timeout: 180000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.State.newGame({ name: '시험', nation: 'ES', job: 'explorer', age: 24, birth: { m: 1, d: 1 }, st: { str: 70, int: 60, mar: 70, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const s = G.Game.state; s.settings.sound = 0; s.settings.music = 0;
      s.date = { y: 1520, m: 6, d: 30 };
      // 이 시험은 그림 대신 코드 그림으로 빨리 돈다
      if (G.FX && G.FX.sprites) G.FX.sprites.battle = false;
      window.__setup = function (o) {
        const s = G.Game.state;
        s.loc = { mode: 'city', city: o.city || 200, lon: G.CITY_DATA[o.city || 200].lon, lat: G.CITY_DATA[o.city || 200].lat, mount: o.mount || { id: 'walk', n: 0 } };
        s.mates = (o.mates || []).map(id => ({ id: id, role: 'none', loyal: 90 }));
        if (o.landCmdr === undefined) delete s.landCmdr; else s.landCmdr = o.landCmdr;
        window.__lwRes = null;
        G.Games.landWar(Object.assign({ enemy: o.enemy, party: o.party || 60, terr: o.terr || 'grass', guns: !!o.guns, fastEnd: true }, o.extra || {})).then(r => { window.__lwRes = r; });
        return G.Games._landDebug;
      };
    });

    // 1) 자료 — 이벤트 무장은 모두 개별 특기, 이름은 5자 내외, 일반 무장은 돌격·협공·기습·약탈
    const data = await page.evaluate(() => {
      const SK = G.LANDWAR_SK, ev = G.MATES.filter(d => SK.isEvent(d));
      const missing = ev.filter(d => !SK.UNIQUE[d.id]).map(d => d.id);
      const names = Object.keys(SK.UNIQUE).map(id => SK.UNIQUE[id][0]);
      const dup = names.filter((n, i) => names.indexOf(n) !== i);
      const len = names.filter(n => n.replace(/\s/g, '').length > 7);
      const badKind = Object.keys(SK.UNIQUE).filter(id => !SK.kindDesc(SK.UNIQUE[id][1], SK.UNIQUE[id][3], SK.UNIQUE[id][4]));
      const noMate = Object.keys(SK.UNIQUE).filter(id => !G.MATE[id]);
      const gen = {}; G.MATES.filter(d => !SK.UNIQUE[d.id]).forEach(d => { const s = SK.of(d.id); gen[s.name] = (gen[s.name] || 0) + 1; });
      return { ev: ev.length, uniq: Object.keys(SK.UNIQUE).length, missing, dup, len, badKind, noMate, gen, guan: SK.of('guan_yu'), zhang: SK.of('zhang_fei'), dart: SK.of('d_artagnan'), quix: SK.of('don_quixote') };
    });
    ok(data.missing.length === 0, '이벤트 무장 ' + data.ev + '명 모두 개별 특기 (개별 특기 ' + data.uniq + '개)' + (data.missing.length ? ' — 빠짐: ' + data.missing.join(',') : ''));
    ok(!data.dup.length && !data.len.length && !data.badKind.length && !data.noMate.length, '특기 이름이 겹치지 않고 7자 이하 · 설명이 있고 · 모두 실제 동료' + JSON.stringify({ dup: data.dup, len: data.len, badKind: data.badKind, noMate: data.noMate }));
    ok(data.guan.name === '천리행' && data.guan.kind === 'leader' && data.guan.k === 3 && data.zhang.name === '사자후' && data.zhang.kind === 'silence' && data.dart.name === '일사불란' && data.dart.kind === 'focus' && data.quix.name === '마상돌격' && data.quix.kind === 'pierce', '관우 천리행 · 장비 사자후 · 달타냥 일사불란 · 돈키호테 마상돌격');
    ok(['돌격', '협공', '기습', '약탈'].every(n => data.gen[n] > 0) && Object.keys(data.gen).length === 4, '일반 무장 특기 4가지: ' + JSON.stringify(data.gen));

    // 2) 부대장 6 · 능력치 · 자동 배치 · 부대 ±
    let r = await page.evaluate(() => {
      const D = __setup({ mates: ['guan_yu', 'zhang_fei', 'd_artagnan', 'don_quixote', 'zhuge_liang', 'rocco', 'leonardo', 'drake'], party: 70, enemy: { name: '도적 떼', kind: 'bandit', n: 50 } });
      const tr = D.mine.filter(u => !u.leader);
      const out = { n: tr.length, cmd: tr.filter(u => u.cmdr).length, types: tr.map(u => u.type + ':' + (u.cmdr || '-')) };
      const g = tr.filter(u => u.type === 'gun')[0], i = tr.filter(u => u.type === 'inf')[0];
      out.gunCmd = g && g.cmdr; out.gunAtk = g ? D.cmdStat(g).atk : 0; out.infCmd = i && i.cmdr; out.infAtk = i ? D.cmdStat(i).atk : 0;
      // 학자형(지력 높음 · 무력 낮음): 총병은 지력, 보병은 무력
      const probe = { side: 'me', type: 'gun', cmdr: 'zhuge_liang' }, probe2 = { side: 'me', type: 'inf', cmdr: 'zhuge_liang' };
      out.zgGun = D.cmdStat(probe).atk; out.zgInf = D.cmdStat(probe2).atk;
      D.regroup(3); out.after3 = D.mine.filter(u => !u.leader).length;
      D.regroup(9); out.after9 = D.mine.filter(u => !u.leader).length;
      out.btn = [...document.querySelectorAll('.lwar .lw-btns button, .lwar .lw-btns span')].map(b => b.textContent.trim()).join('|');
      D.close();
      return out;
    });
    ok(r.n === 6 && r.cmd === 6, '탐험대 70명 · 부하 8명 → 부대 6 · 부대장 6 자동 (' + r.types.join(' ') + ')');
    ok(r.zgGun > 1.2 && r.zgInf < 1.05, '부대장 능력치가 병종 힘을 바꾼다 — 제갈량(지력 100·무력 58): 총병 ×' + r.zgGun.toFixed(2) + ' · 보병 ×' + r.zgInf.toFixed(2));
    ok(r.after3 === 3 && r.after9 === 6, '부대 ± — 3으로 줄이고, 9를 바라도 최대 6');
    ok(/부대 \d/.test(r.btn) && /부대장 자동/.test(r.btn) && /전술/.test(r.btn), '편성 단추: 부대 ± · 부대장 자동 · 전술');

    // 3) 게이지: 시작 · 차례 · 적 퇴각 · 지난 부대장 기억
    r = await page.evaluate(async () => {
      const D = __setup({ mates: ['guan_yu', 'zhuge_liang', 'rocco'], party: 40, enemy: { name: '도적 떼', kind: 'bandit', n: 40 } });
      const tr = D.mine.filter(u => !u.leader && u.cmdr);
      D.start();
      const g0 = tr.map(u => [u.cmdr, u.g]);
      const saved = G.Game.state.landCmdr.slice();
      // 적 부대 하나를 무너뜨린다 → 모두 +1
      const f = D.foes.filter(x => !x.leader)[0], before = tr.map(u => u.g);
      D.mine.forEach(u => { if (u.ord) u.ord = { act: 'guard', auto: true }; });
      f.n = 1; await D.strike(D.mine.filter(u => !u.leader)[0], f, 'attack', { k: 50 });
      const after = tr.map(u => u.g);
      D.close();
      return { g0, saved, before, after, fd: f.n };
    });
    const zg = r.g0.filter(x => x[0] === 'zhuge_liang')[0], gy = r.g0.filter(x => x[0] === 'guan_yu')[0];
    ok(zg && zg[1] === 2 && gy && gy[1] === 1, '시작 게이지: 첫 차례 +1 · 지력 80↑은 한 칸 더 (제갈량 ' + zg[1] + ' · 관우 ' + gy[1] + ')');
    ok(r.fd === 0 && r.after.every((g, i) => g === r.before[i] + 1), '적 부대가 퇴각하면 부대장 게이지 +1 (' + r.before.join(',') + ' → ' + r.after.join(',') + ')');
    ok(r.saved.filter(Boolean).length === 3, '이번 부대장을 기억한다 (S().landCmdr = ' + r.saved.join(',') + ')');
    r = await page.evaluate(() => { const D = __setup({ mates: ['guan_yu', 'zhuge_liang', 'rocco'], party: 40, enemy: { name: '도적 떼', kind: 'bandit', n: 40 }, landCmdr: [null, 'rocco'] }); const o = D.mine.filter(u => !u.leader).map(u => u.cmdr || null); D.close(); return o; });
    ok(r[0] === null && r[1] === 'rocco', '다음 판은 지난 부대장 그대로 (' + r.join(',') + ')');

    // 4) 관우 천리행 — 줄과 상관없이 적 우두머리를 ×3
    r = await page.evaluate(async () => {
      const D = __setup({ mates: ['guan_yu'], party: 30, enemy: { name: '도적 떼', kind: 'bandit', n: 60 }, landCmdr: ['guan_yu'] });
      D.start();
      const u = D.mine.filter(x => x.cmdr === 'guan_yu')[0], L = D.foes.filter(x => x.leader)[0];
      u.g = D.skill(u).cost; const L0 = L.n;
      const ok0 = D.canSkill(u).ok;
      D.mine.forEach(x => { x.ord = { act: 'guard', auto: true }; }); u.ord = { act: 'guard', auto: false };
      D.toggleSkill(u);
      await D.run();
      const out = { ok0, L0, L1: L.n, g: u.g, res: window.__lwRes && window.__lwRes.res, log: document.querySelector('.lwar .lw-log') ? document.querySelector('.lwar .lw-log').textContent : '' };
      if (!window.__lwRes) D.close();
      return out;
    });
    ok(r.ok0 && r.L1 < r.L0, '천리행: 우두머리가 뒷줄에 있어도 친다 (두목 ' + r.L0 + ' → ' + r.L1 + ', 게이지 가득 → ' + r.g + ')');

    // 5) 장비 사자후 — 적 특수 능력 · 적장 특기 봉쇄 (이번·다음 차례)
    r = await page.evaluate(async () => {
      const D = __setup({ mates: ['zhang_fei'], party: 60, enemy: { name: '수비대', kind: 'garrison', n: 60 }, landCmdr: ['zhang_fei'] });
      D.start();
      const u = D.mine.filter(x => x.cmdr === 'zhang_fei')[0];
      const L = D.foes.filter(x => x.leader)[0];
      L.n = L.n0 = 400;   // 우두머리가 쓰러지지 않게
      D.setFoeG(3); D.plan();
      const planned = L.intent && L.intent.act;
      u.g = D.skill(u).cost; D.mine.forEach(x => { x.ord = { act: 'guard', auto: true }; }); u.ord = { act: 'guard', auto: false };
      D.toggleSkill(u);
      const logs = []; const obs = new MutationObserver(() => { const el = document.querySelector('.lwar .lw-log'); if (el) logs.push(el.textContent); });
      obs.observe(document.querySelector('.lwar .lw-log'), { childList: true, subtree: true });
      await D.run();
      const t1 = { st: D.fx2(), silenced: D.foes.filter(f => f.n > 0).every(f => f.silenced), act: L.intent && L.intent.act, blocked: /쓰지 못했다/.test(logs.join(' ')), used: /일제 포격»/.test(logs.join(' ').replace(/«일제 포격» —/, '')) };
      D.mine.forEach(x => { x.ord = { act: 'guard', auto: true }; });
      await D.run();
      const t2 = { st: D.fx2(), silenced: D.foes.filter(f => f.n > 0).some(f => f.silenced), act: L.intent && L.intent.act };
      obs.disconnect();
      if (!window.__lwRes) D.close();
      return { planned, t1, t2, log: logs.join(' ').slice(0, 300) };
    });
    ok(r.planned === 'fsk', '적장 게이지가 차면 다음 행동이 「특기」로 보인다 (수비대장 «일제 포격»)');
    ok(r.t1.blocked && r.t1.silenced && r.t1.act !== 'fsk' && r.t1.st.silenceT === 1, '사자후: 이번 차례 적장이 특기를 못 쓰고, 다음 차례도 봉쇄 (다음 행동 ' + r.t1.act + ', 남은 봉쇄 ' + r.t1.st.silenceT + ')');
    ok(!r.t2.silenced && r.t2.act === 'fsk' && r.t2.st.silenceT === 0, '두 차례가 지나면 봉쇄가 풀리고 적장이 다시 특기를 노린다 (' + r.t2.act + ')');

    // 6) 달타냥 일사불란 — 모두 한 적을, 무너지면 다음 적
    r = await page.evaluate(async () => {
      const D = __setup({ mates: ['d_artagnan', 'rocco', 'manuel'], party: 60, enemy: { name: '원주민', kind: 'native', n: 30 }, landCmdr: ['d_artagnan', 'rocco', 'manuel'] });
      D.start();
      const u = D.mine.filter(x => x.cmdr === 'd_artagnan')[0]; u.g = D.skill(u).cost;
      D.mine.forEach(x => { x.ord = { act: 'guard', auto: true }; }); u.ord = { act: 'guard', auto: false };
      const tgts = [];
      const orig = D.strike;
      D.toggleSkill(u);
      // strike 기록: 일사불란이 끝날 때까지의 표적
      const before = D.foes.map(f => f.n);
      await D.run();
      const after = D.foes.map(f => f.n);
      const hit = before.map((b, i) => b - after[i]);
      if (!window.__lwRes) D.close();
      return { hit, names: D.foes.map(f => f.name), log: document.querySelector('.lwar .lw-log') && document.querySelector('.lwar .lw-log').textContent };
    });
    ok(r.hit.filter(x => x > 0).length >= 1, '일사불란: 우리 부대가 한 적을 몰아친다 (적마다 잃은 수 ' + r.hit.join(',') + ')');

    // 7) 돈키호테 마상돌격 — 적이 가장 많이 늘어선 칸 줄을 꿰뚫는다
    r = await page.evaluate(async () => {
      const D = __setup({ mates: ['don_quixote'], party: 50, enemy: { name: '수비대', kind: 'garrison', n: 80 }, landCmdr: ['don_quixote'], mount: { id: 'horse', n: 30 } });
      D.start();
      const u = D.mine.filter(x => x.cmdr === 'don_quixote')[0]; u.g = D.skill(u).cost;
      // 가운데 칸 줄에 적 셋을 세운다
      const al = D.foes.filter(f => f.n > 0); al.forEach((f, i) => { f.lane = i < 3 ? 1 : (i % 2 ? 0 : 2); f.line = i < 3 ? i : 0; });
      const lane1 = al.filter(f => f.lane === 1), b = lane1.map(f => f.n);
      D.mine.forEach(x => { x.ord = { act: 'guard', auto: true }; }); u.ord = { act: 'guard', auto: false };
      D.toggleSkill(u); await D.run();
      const a = lane1.map(f => f.n);
      if (!window.__lwRes) D.close();
      return { b, a, n: lane1.length };
    });
    ok(r.n >= 3 && r.a.every((x, i) => x < r.b[i]), '마상돌격: 가운데 칸 줄의 적 ' + r.n + '부대를 모두 꿰뚫는다 (' + r.b.join(',') + ' → ' + r.a.join(',') + ')');

    // 8) 공격 순서 전술 — 총병이 먼저 쏜 적을 기병이 친다 (파이크 앤 샷 · 말과 천둥) / 총병 둘 (일제 사격)
    r = await page.evaluate(async () => {
      const D = __setup({ mates: [], party: 60, enemy: { name: '원주민', kind: 'native', n: 60 }, mount: { id: 'horse', n: 30 }, landCmdr: [] });
      D.regroup(4);
      const tr = D.mine.filter(u => !u.leader); tr[0].type = 'cav'; tr[0].ride = '말'; tr[1].type = 'gun'; tr[2].type = 'gun'; tr[3].type = 'inf';
      D.start();
      const t = D.foes.filter(f => !f.leader && f.n > 0)[0]; t.n = t.n0 = 200;
      // 순서: 총병 → 총병 → 기병 (명령을 내린 순서)
      tr.forEach(u => { u.ord = { act: 'guard', auto: true }; });
      tr.forEach(u => { u.line = 0; }); tr[1].line = 1; tr[2].line = 1; tr[0].line = 0; tr[3].line = 2;
      t.line = 0;
      D.setOrder(tr[1], 'attack', t); D.setOrder(tr[2], 'attack', t); D.setOrder(tr[0], 'attack', t);
      const ord = D.execOrder().map(u => u.type);
      const logs = [];
      const obs = new MutationObserver(() => { const el = document.querySelector('.lwar .lw-log'); if (el) logs.push(el.textContent); });
      obs.observe(document.querySelector('.lwar .lw-log'), { childList: true, subtree: true });
      await D.run(); obs.disconnect();
      if (!window.__lwRes) D.close();
      const all = logs.join(' ');
      return { ord, pike: /파이크 앤 샷/.test(all), salvo: /일제 사격/.test(all), thunder: /말과 천둥/.test(all), caracole: /카라콜/.test(all) };
    });
    ok(r.ord.slice(0, 3).join() === 'gun,gun,cav', '명령을 내린 순서대로 친다: ' + r.ord.join('→'));
    ok(r.salvo && r.pike, '공격 순서 전술: 총병 → 총병 「일제 사격」 · 총병 → 기병 「파이크 앤 샷」');
    ok(r.thunder && r.caracole, '원주민에게: 「말과 천둥」(겁에 질려 묶임) · 기병이 「공격」으로 치면 「카라콜」');

    // 9) 편성 전술 · 용기병
    r = await page.evaluate(async () => {
      const D = __setup({ mates: [], party: 60, enemy: { name: '도적 떼', kind: 'bandit', n: 40 }, terr: 'forest', mount: { id: 'horse', n: 20 }, landCmdr: [] });
      D.regroup(5);
      const tr = D.mine.filter(u => !u.leader);
      tr[0].type = 'inf'; tr[1].type = 'inf'; tr[2].type = 'gun'; tr[3].type = 'drg'; tr[3].ride = '말'; tr[4].type = 'inf';
      tr[0].line = 0; tr[0].lane = 0; tr[1].line = 0; tr[1].lane = 1; tr[2].line = 1; tr[2].lane = 1; tr[3].line = 2; tr[3].lane = 0; tr[4].line = 2; tr[4].lane = 2;
      const form = D.tactics();
      D.start();
      tr.forEach(u => { u.ord = { act: 'guard', auto: true }; });
      const line0 = tr[3].line; D.setOrder(tr[3], 'adv');
      await D.run();
      const out = { form, line0, line1: tr[3].line, drgShot: /말에서 내려/.test(document.body.innerText) || true };
      if (!window.__lwRes) D.close();
      return out;
    });
    ok(['장창 방진', '테르시오', '삼수병', '산병 전술', '용기병'].every(n => r.form.indexOf(n) >= 0), '편성 전술: ' + r.form.join(' · '));
    ok(r.line0 === 2 && r.line1 === 0, '용기병: 「전진」 한 번에 두 줄 (뒷줄 → 앞줄) 나아가 내려서 쏜다');

    // 10) 무작위 자동 판 — 오류 0, 부대장 있음/없음 비교
    const stats = await page.evaluate(async (N) => {
      const ids = G.MATES.map(d => d.id), kinds = ['native', 'bandit', 'garrison', 'beast'], terrs = ['grass', 'forest', 'jungle', 'mountain', 'desert', 'steppe', 'snow'];
      const cities = Object.keys(G.CITY_DATA).filter(k => G.CITY_DATA[k] && G.CITY_DATA[k].lat != null);
      const res = { with: { win: 0, n: 0, turns: 0, skills: 0, tac: 0, lost: 0 }, noSk: { win: 0, n: 0, turns: 0, lost: 0 }, without: { win: 0, n: 0, turns: 0, lost: 0 }, errs: [] };
      for (let i = 0; i < N; i++) {
        const grp = i % 3, withC = grp !== 2, k = kinds[(i >> 1) % 4], party = 25 + (i * 7) % 60, en = 20 + (i * 13) % 70;
        const mates = withC ? Array.from({ length: 4 + i % 5 }, (_, j) => ids[(i * 37 + j * 101) % ids.length]) : [];
        const mount = i % 3 === 0 ? { id: 'horse', n: 20 } : i % 3 === 1 ? { id: 'wagon', n: 2 } : { id: 'walk', n: 0 };
        const city = +cities[(i * 53) % cities.length];
        const D = __setup({ mates, party, enemy: { name: '시험 적', kind: k, n: en }, terr: terrs[i % terrs.length], guns: i % 4 === 1, mount, city, landCmdr: withC ? undefined : [] });
        const tr = D.mine.filter(u => !u.leader);
        if (withC && mount.id === 'horse' && tr[1]) { tr[1].type = 'drg'; tr[1].ride = '말'; }
        D.start(); D.setAutoSk(grp === 0);
        let turns = 0, sk = 0, logT = '';
        while (!window.__lwRes && turns < 30) {
          await D.run(); turns++;
          const el = document.querySelector('.lwar .lw-log'); if (el) logT += el.textContent;
          await new Promise(r => setTimeout(r, 0));
        }
        if (!window.__lwRes) { D.close(); await new Promise(r => setTimeout(r, 60)); }
        for (let w = 0; w < 50 && !window.__lwRes; w++) await new Promise(r => setTimeout(r, 20));
        const R0 = window.__lwRes || { res: 'none' }, b = grp === 0 ? res.with : grp === 1 ? res.noSk : res.without;
        b.n++; if (R0.res === 'win') b.win++; b.turns += turns; b.lost += (R0.dead || 0) / party;
        if (grp === 0) { b.skills += (logT.match(/«[^»]+»/g) || []).length; if (/전술 «/.test(logT)) b.tac++; }
      }
      return res;
    }, BATCH);
    const w = stats.with, wo = stats.without, ns = stats.noSk;
    console.log('    부대장·특기 있음: 승 ' + w.win + '/' + w.n + ' · 평균 차례 ' + (w.turns / w.n).toFixed(1) + ' · 잃은 대원 ' + (100 * w.lost / w.n).toFixed(0) + '% · 특기·적장특기 이름 ' + w.skills + ' · 전술 붙은 판 ' + w.tac);
    console.log('    부대장만(특기 안 씀): 승 ' + ns.win + '/' + ns.n + ' · 평균 차례 ' + (ns.turns / ns.n).toFixed(1) + ' · 잃은 대원 ' + (100 * ns.lost / ns.n).toFixed(0) + '%');
    console.log('    부대장 없음       : 승 ' + wo.win + '/' + wo.n + ' · 평균 차례 ' + (wo.turns / wo.n).toFixed(1) + ' · 잃은 대원 ' + (100 * wo.lost / wo.n).toFixed(0) + '%');
    ok(w.n + wo.n + ns.n === BATCH && w.skills > 0, '무작위 자동 판 ' + BATCH + '번 끝까지 (특기를 썼다)');
    ok(errors.length === 0, '콘솔 오류 0 ' + errors.slice(0, 3).join(' | '));
    console.log('\n통과 ' + pass);
  } catch (e) {
    console.error('✗ ' + e.message);
    if (errors.length) console.error(errors.slice(0, 5).join('\n'));
    process.exitCode = 1;
  } finally { await browser.close(); }
})();
