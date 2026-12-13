/* 통계 서버의 app/recruit-names.json에 넣을 한국어 동료 이름표를 만든다. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('./procedural_art/node_modules/playwright-core');

(async function () {
  if (!process.argv[2]) throw new Error('이름표를 쓸 JSON 경로가 필요합니다.');
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => { localStorage.setItem('pu.lang', 'ko'); });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, {waitUntil: 'domcontentloaded'});
    const names = await page.evaluate(() => G.recruitPollNames());
    if (!names.leonardo || !names.wander_nav || names.rocco) throw new Error('동료 이름표 점검 실패');
    fs.writeFileSync(process.argv[2], JSON.stringify(names, Object.keys(names).sort(), 2) + '\n');
    console.log('고정 이름과 철새 직종 ' + Object.keys(names).length + '개');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
