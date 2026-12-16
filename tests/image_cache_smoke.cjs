/* 원본 크기를 바꾸지 않는 그림 보관·퇴출·재읽기·목록 초기화 검사. */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..'), sizes = {}, reads = {};
class TestImage {
  set src(value) {
    this.url = value;
    if (!value) return;
    reads[value] = (reads[value] || 0) + 1;
    queueMicrotask(() => {
      const size = sizes[value];
      if (size) {
        this.naturalWidth = this.width = size[0]; this.naturalHeight = this.height = size[1];
        if (this.onload) this.onload();
      } else if (this.onerror) this.onerror();
    });
  }
  get src() { return this.url; }
}
const G = { FX: { img: { keep: 900, keepBytes: 768, tries: 1, listKeep: 2 } }, IMAGE_FILES: {} };
for (const key of ['a', 'b', 'c', 'd']) { G.IMAGE_FILES[key] = key + '.webp'; sizes['images/' + key + '.webp'] = [8, 8]; }
const sandbox = { window: { G }, Image: TestImage, document: { hidden: true },
  setTimeout, clearTimeout, URL, console: { warn() {}, error: console.error } };
vm.createContext(sandbox);
for (const file of ['js/core/images.js', 'js/art/reel.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox);
(async () => {
  const I = G.Img, R = G.Reel;
  const first = R.load('a'); assert.strictEqual(R.load('a'), first, '같은 판을 동시에 두 번 받지 않는다');
  const active = await first;
  await R.load('b'); await R.load('c'); I.get('a'); await R.load('d');
  assert.equal(I.status('a'), 'ok'); assert.equal(I.status('d'), 'ok');
  assert.equal(I.status('b'), 'idle'); assert.equal(I.status('c'), 'idle');
  assert.equal(R.now('b'), null, '재생기가 퇴출된 원본을 별도로 붙잡지 않는다');
  assert.equal(active.img.naturalWidth, 8, '기존 재생 원본은 손대지 않는다');
  const reloaded = await R.load('b'); assert.equal(reloaded.img.naturalWidth, 8);
  assert.equal(reads['images/b.webp'], 2, '다시 찾으면 원본을 다시 읽는다');
  assert(I.cacheStats().bytes <= 768); assert.equal(I.cacheStats().count, 3);
  const list = I.list(''); list.length = 0; assert.equal(I.count(), 4); assert.equal(I.list('').length, 4);
  I.reset(); assert.equal(I.cacheStats().bytes, 0); assert.equal(I.cacheStats().count, 0); assert.equal(R.now('a'), null);
  G.IMAGE_FILES.e = 'e.webp'; sizes['images/e.webp'] = [20, 20]; I.reset();
  assert.equal(I.count(), 5); assert.equal(I.list('e')[0], 'e', '초기화 뒤 목록도 갱신한다');
  const large = await I.load('e'); assert.equal(large.naturalWidth, 20);
  assert.equal(I.cacheStats().count, 1, '예산보다 큰 한 장은 읽기 반복 없이 유지한다');
  assert.strictEqual(await I.load('e'), large); assert.equal(reads['images/e.webp'], 1);
  assert.equal(await R.load('missing'), null); assert.equal(await R.load('missing'), null);
  I.reset(); G.FX.img.keep = 2; G.FX.img.keepBytes = 4096;
  await I.load('a'); await I.load('b'); await I.load('c');
  assert.equal(I.cacheStats().count, 1, '작은 그림도 장수 한도를 지킨다');
  assert.equal(I.status('c'), 'ok');
  // 끝난 그림을 기다린 시간이 남아 있어도 참조와 안내 표시를 바로 놓는다.
  const timers = new Set();
  sandbox.setTimeout = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  };
  sandbox.clearTimeout = id => { timers.delete(id); clearTimeout(id); };
  sandbox.document.hidden = false;
  TestImage.prototype.decode = () => Promise.resolve();
  const opening = I.preload([['a'], ['b']]);
  assert(I.busy());
  assert.equal((await opening).length, 2);
  assert(!I.busy());
  assert.equal(timers.size, 0, '풀기·미리 읽기·안내 대기 모두 취소');
  await assert.rejects(I.wait(Promise.reject(Error('시험용 오류'))), /시험용 오류/);
  assert(!I.busy());
  assert.equal(timers.size, 0);
  G.FX.img.waitMs = 5;
  assert.equal(await I.wait(new Promise(() => {})), null, '응답이 늦으면 기존 시간 제한을 적용한다');
  assert(!I.busy());
  assert.equal(timers.size, 0);
  I.reset();Object.assign(G.FX.img,{decodeSlots:2,keep:10,decodeMs:2000});
  const pool=[];
  TestImage.prototype.decode=function(){return new Promise(r=>pool.push(r));};
  const many=['a','b','c','d'].map(I.load);
  await new Promise(r=>setImmediate(r));
  assert.equal(pool.length,2,'동시에 푸는 그림 수를 제한한다');
  pool.shift()();
  await new Promise(r=>setImmediate(r));
  assert.equal(pool.length,2,'끝난 한 자리만 다시 쓴다');
  I.reset();
  assert.deepEqual(await Promise.all(many),[null,null,null,null]);
  const again=I.load('a');
  pool.splice(0).forEach(fn=>fn());
  await new Promise(r=>setImmediate(r));
  assert.equal(pool.length,1,'이전 작업은 같은 키의 새 요청을 건드리지 않는다');
  assert.equal(I.status('a'),'loading');
  pool.shift()();assert.ok(await again);
  assert.equal(timers.size,0);
  G.FX.img.decodeMs=5;
  TestImage.prototype.decode=()=>new Promise(()=>{});
  assert.ok((await Promise.all(['b','c','d'].map(I.load))).every(Boolean),'미리 풀기가 멈춰도 다음 그림으로 넘어간다');
  assert.equal(timers.size,0);
  sandbox.document.hidden=true;
  Object.assign(G.IMAGE_FILES,{copy:'a.webp',omit:'a.webp',gif:'anim.gif',gif2:'anim.gif',err:'lost.png',retry:'lost.png'});
  G.PORTRAIT_REJECTED_HALVES={omit:true};
  sizes['images/anim.gif']=[8,8];
  I.reset();
  const n=reads['images/a.webp'];
  const [a,b]=await Promise.all([I.load('copy'),I.load('a')]);
  assert.strictEqual(a,b); assert.strictEqual(I.get('copy'),a);
  assert.equal(reads['images/a.webp'],n+1); assert.equal(I.cacheStats().bytes,256);
  assert.equal(I.status('copy'),'ok'); assert(!I.has('omit')); assert(!I.get('omit')); assert(!await I.load('omit'));
  assert.notStrictEqual(await I.load('gif'),await I.load('gif2'));
  assert(!await I.load('err')); assert(!I.has('retry')); G.FX.img.failHold=0;
  sizes['images/lost.png']=[8,8]; assert(await I.load('retry')); assert.strictEqual(I.get('retry'),I.get('err'));
  I.reset(); G.FX.img.keep=1;
  assert.equal(I.prefetchKeys(['copy','a','omit','b','d']),3);
  I.cancelPrefetch(); await new Promise(r=>setImmediate(r));
  assert.equal(I.status('d'),'idle'); assert.equal(I.status('copy'),'idle');
  assert.strictEqual(await I.load('a'),I.get('copy'));
  assert.equal(I.cacheStats().count,1);
  console.log('그림 보관 한도·읽기 공유·원본 복원·시간 제한·대기 정리 통과');
})().catch(e => { console.error(e); process.exitCode = 1; });
