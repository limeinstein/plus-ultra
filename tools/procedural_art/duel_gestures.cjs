/* 일기토 기술 효과 원본. node duel_gestures.cjs 로 8칸 SVG를 만든 뒤
   각 파일을 sharp -i 이름.svg -o 이름.png 로 변환한다. 게임에서는 PNG만 읽는다. */
'use strict';
const fs = require('node:fs');
const W = 256, H = 192, N = 8;
function stroke(path, color, width, opacity, dash = '') {
  return '<path d="' + path + '" fill="none" stroke="' + color + '" stroke-width="' + width +
    '" stroke-linecap="round" opacity="' + opacity + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>';
}
function glint(x, y, r, color) {
  return '<path transform="translate(' + x + ' ' + y + ') scale(' + r + ')" d="M0 -1 Q.1 -.12 .8 0 Q.1 .12 0 1 Q-.1 .12 -.8 0 Q-.1 -.12 0 -1" fill="' + color + '"/>';
}
const paint = {
  // 양쪽에서 돌아와 조여드는 두 줄의 꼬임. 마지막 칸은 손을 놓을 때까지 유지.
  seize(t) {
    let s = '';
    for (const side of [1, -1]) {
      let path = '';
      for (let j = 0; j <= 52; j++) {
        const a = Math.PI * (j / 52 * Math.min(1, t * 1.55 + .15));
        const x = side * (102 - 30 * t) * Math.cos(a);
        const y = (19 - 8 * t) * Math.sin(a) + side * (x * .16 + 6) - (1-t)*23;
        path += (j ? ' L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
      }
      s += stroke(path, '#361d10', 8, .95) + stroke(path, '#c58139', 5.6, 1) + stroke(path, '#ffe09b', 3.9, 1, '2 6');
    }
    if (t > .55) s += glint(-34, 9, 17*Math.sin(Math.PI*t), '#fff5c2');
    return s;
  },
  // 설득할 때 부드럽게 건너가는 물결과 빛가루
  parley(t) {
    let s = '';
    for (let j = 0; j < 3; j++) {
      const q = t * 1.25 - j * .15, x = -88 + q * 167, r = 21 + q * 39;
      if (q < 0 || q > 1) continue;
      const path = 'M'+x+' '+(-r)+' q'+r+' '+r+' 0 '+(2*r);
      s += stroke(path, '#46c6be', 9, .24) + stroke(path, '#ffedb5', 3, .9);
      s += glint(x + .5*r, 0, 7, '#fffafa');
    }
    return s;
  },
  // 몸을 빼는 방향 반대편에 짧게 남는 옷자락 바람
  sidestep(t) {
    let s = '';
    for (let j = 0; j < 5; j++) {
      const x = 35 + 60*t - 12*(j%3), y = 29*j-56, len = (130 + 10*(j%2)) * (1-.68*t);
      const path = 'M'+x+' '+y+' q'+(-len*.54)+' '+(11-j*4)+' '+(-len)+' '+(j*4-11);
      s += stroke(path, '#a5dcff', 6, .2) + stroke(path, '#fff6cf', j%2 ? 1.5 : 3, .8);
    }
    return s;
  }
};
for (const [name, frame] of Object.entries(paint)) {
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+W*N+'" height="'+H+'">';
  for (let i=0; i<N; i++) {
    const t=i/(N-1), alpha=name==='seize'?1:Math.min(1, (1-t)*1.55+.06);
    svg += '<g transform="translate('+(W*i+W/2)+' '+H/2+')" opacity="'+alpha+'">'+frame(t)+'</g>';
  }
  fs.writeFileSync(name+'.svg', svg+'</svg>');
}
