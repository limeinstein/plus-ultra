/* 실내 명령판의 접힌 요약과 짧은 상태 표시를 확인한다. */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }

(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_FILE|Failed to load|net::/.test(m.text())) errors.push(m.text()); });
  try {
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
    await page.waitForFunction(() => window.G && G.UI && G.UI.cmdMenu, null, { timeout: 90000 });
    const result = await page.evaluate(async () => {
      const long = '자녀 2 · 아기를 기다리는 중';
      const menu = G.UI.cmdMenu('자택', '', [
        { label: '가족', sub: long },
        { label: '보관함', sub: '저장 가능' },
        { label: '금고', sub: '12,623,387닢' },
        { label: '보급', sub: '20·20일 · 자재 10' },
        { label: '보관함', sub: '맡긴 물건 0점 · 소지품 2/40' },
        { label: '선원을 모은다', sub: '16명 / 8~36' },
        { label: '정보를 듣는다', sub: '계약한 일이 없다', dim: true }
      ]);
      const buttons = Array.from(menu.querySelectorAll('.cmd'));
      const heights = buttons.map(x => Math.round(x.getBoundingClientRect().height));
      const first = buttons[0], panel = menu.querySelector('details');
      const hover = el => el.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
      const note = () => panel.querySelector('.selection-description').textContent;
      hover(first);
      const quiet = !panel.open && !menu.querySelector('.cmd-tip, .tipdot');
      panel.querySelector('summary').click();
      await new Promise(r => setTimeout(r, 30));
      hover(buttons[6]); const dim = note();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', code: 'ArrowUp', bubbles: true }));
      return {
        quiet, dim, keyNote: note(),
        statusInline: buttons.slice(3, 6).map(b => b.querySelector('.sub') && b.querySelector('.sub').textContent),
        over: buttons.filter(b => b.scrollWidth > b.clientWidth + 1 || [...b.children].some(c => c.scrollWidth > c.clientWidth + 1 && c.clientWidth > 0)).map(b => b.textContent),
        heights,
        longTip: first.dataset.summaryText === long,
        longInline: !!first.querySelector('.sub'),
        aria: first.getAttribute('aria-label'),
        shortInline: buttons[1].querySelector('.sub')?.textContent,
        numberInline: buttons[2].querySelector('.sub')?.textContent,
      };
    });
    ok(new Set(result.heights).size === 1, '긴 설명이 있어도 메뉴 버튼 높이가 모두 같다 ' + JSON.stringify(result.heights));
    ok(result.longTip && !result.longInline, '긴 설명을 버튼 밖 도움말 데이터로 분리한다');
    ok(result.aria && result.aria.includes('아기를 기다리는 중'), '긴 설명을 키보드·보조기기 이름에도 남긴다');
    ok(result.shortInline === '저장 가능' && result.numberInline === '12,623,387닢', '짧은 상태와 긴 숫자는 버튼 안에 유지한다');
    ok(result.statusInline.join('|') === '20·20일 · 자재 10|맡긴 물건 0점 · 소지품 2/40|16명 / 8~36', '숫자가 든 짧은 상태도 버튼 안에 둔다 ' + JSON.stringify(result.statusInline));
    ok(!result.over.length, '버튼 글이 넘치지 않는다 ' + JSON.stringify(result.over));
    ok(result.quiet, '마우스를 올려도 요약은 닫혀 있다');
    ok(result.dim === '계약한 일이 없다', '사용할 수 없는 명령의 설명도 요약에서 읽는다');
    ok(result.keyNote.includes('아기를 기다리는 중'), '펼친 요약이 방향키로 고른 항목을 따른다');
    ok(!errors.length, '콘솔 오류 0');
    console.log('\n건물 메뉴 도움말 점검 통과');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
