/* 원본의 투명한 칸 사이를 찾아 4×3 그림판의 발 위치를 맞춘다. 원본 파일은 건드리지 않는다.
   node tools/pack_landwar_grid.cjs 원본.png 이름  (결과는 images/sprites/lw_squad_이름.webp) */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('./procedural_art/node_modules/playwright-core');
const src = process.argv[2], name = process.argv[3];
if (!src || !/^[a-z_]+$/.test(name)) throw Error('원본 PNG 경로와 그림 이름이 필요합니다.');
(async () => {
  const browser = await chromium.launch({executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage();
    const result = await page.evaluate(async source => {
      const im = new Image(); im.src = source; await im.decode();
      const w = im.width, h = im.height, c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d', {willReadFrequently:true});
      ctx.drawImage(im,0,0);
      const a = ctx.getImageData(0,0,w,h).data;
      const seen = new Uint8Array(w*h), stack = new Int32Array(w*h), parts = [];
      for (let i=0; i<w*h; i++) {
        if (seen[i] || a[i*4+3]<40) continue;
        let l=w,r=0,t=h,b=0,n=0,m=0;
        stack[m++]=i; seen[i]=1;
        while (m) {
          const j=stack[--m], x=j%w, y=Math.floor(j/w);
          l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y); n++;
          for (const k of [j-w,j-1,j+1,j+w]) {
            if (k>=0 && k<w*h && !seen[k] && a[k*4+3]>=40) { seen[k]=1; stack[m++]=k; }
          }
        }
        if (n>w*h/1000) parts.push({l,r,t,b,n});
      }
      parts.sort((a,b)=>b.n-a.n);
      const main = parts.slice(0,12).sort((a,b)=>(a.t+a.b)-(b.t+b.b)), cells=[];
      for (let row=0;row<3;row++) cells.push(...main.slice(row*4,row*4+4).sort((a,b)=>a.l-b.l));
      const side=320, out=document.createElement('canvas'); out.width=side*4; out.height=side*3;
      const pen=out.getContext('2d'); pen.imageSmoothingQuality='high';
      cells.forEach(({l,r,t,b},i)=>{
        const width=r-l+5,height=b-t+5,k=Math.min(280/height,304/width);
        pen.drawImage(c,l-2,t-2,width,height,(i%4+.5)*side-width*k/2,Math.floor(i/4)*side+306-height*k,width*k,height*k);
      });
      const preview=document.createElement('canvas');preview.width=720;preview.height=540;
      const g=preview.getContext('2d');g.fillStyle='#978c7b';g.fillRect(0,0,720,540);g.drawImage(out,0,0,720,540);
      return {w,h,parts,cells,sheet:out.toDataURL('image/webp',.95),preview:preview.toDataURL()};
    }, 'data:image/png;base64,'+fs.readFileSync(src).toString('base64'));
    console.log(name, result.w,result.h,result.parts.length,result.cells.map(c=>[c.l,c.t,c.r,c.b]));
    const save=(file,data)=>fs.writeFileSync(file,Buffer.from(data.split(',')[1],'base64'));
    save(path.join(path.dirname(src), name+'-check.png'),result.preview);
    if (result.cells.length!==12) throw Error('칸 수를 확인하세요.');
    save(path.join(__dirname,'../images/sprites/lw_squad_'+name+'.webp'),result.sheet);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
