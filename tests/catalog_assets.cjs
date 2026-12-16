/* 도감의 현행 이름 검사와 별칭 두 개를 읽을 때의 보관 항목을 파일판에서 확인한다. */
'use strict';
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({channel:'chrome',
    args:['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader']});
  const errors = [], otherSites = [];
  try {
    const p = await browser.newPage({viewport:{width:960,height:540}});
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.route(/^https?:/, route => {
      const host = new URL(route.request().url()).hostname;
      if (host === 'fonts.googleapis.com') return route.fulfill({contentType:'text/css',body:''});
      otherSites.push(host);
      return route.abort();
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,'../catalog.html')).href);
    await p.waitForFunction(() => window.G?.Img && !G.Img.busy());
    const report = await p.evaluate(async () => {
      const I = G.Img;
      const started = performance.now();
      document.querySelector('#helpBtn').click();
      const check = document.querySelector('#manifestCheck');
      const height = check.offsetHeight;
      const elapsedMs = Math.round(performance.now() - started);
      const warnings = check.querySelectorAll('li').length;
      const first = check.querySelector("li").textContent;
      check.querySelector("[data-next]").click();
      const second = check.querySelector("li").textContent;
      check.querySelector("[data-prev]").click();
      const previous = check.querySelector("li").textContent;
      const keys = ['items/violin', 'items/einstein_violin'];
      const src = keys.map(k => I.file(k));
      const states = keys.map(k => I.status(k));
      const before = I.cacheStats();
      const [a,b,c] = await Promise.all([I.load(keys[0]), I.load(keys[1]), I.load(keys[0])]);
      const after = I.cacheStats();
      return {changed:second!==first, restored:first===previous, keys: I.count(), warnings, elapsedMs, height, binding:keys, src, states,
        sameKeySameObject:a===c, aliasSameObject:a===b, size:[a.naturalWidth,a.naturalHeight],
        before, after, missing:I.list('').filter(k => !I.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).length};
    });
    console.log(JSON.stringify({report,errors,otherSites},null,2));
    assert.equal(report.src[0],report.src[1]);
    assert.equal(report.sameKeySameObject,true);
    assert.equal(report.aliasSameObject,true);
    assert.equal(report.after.count-report.before.count,1);
    assert(report.changed && report.restored && report.warnings>0 && report.warnings<=50);
    assert.equal(report.missing,0);
    const files = await p.evaluate(()=>G.IMAGE_FILES);
    await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.G?.Img && G.Game?.sceneName==='title' && !G.Img.busy());
    assert.deepEqual(await p.evaluate(()=>G.IMAGE_FILES),files);
    assert.deepEqual(errors,[]);
    assert.deepEqual(otherSites,[]);

  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
