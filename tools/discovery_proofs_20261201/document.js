/* 이미 있는 게임 양피지·발견 원화·실제 세계 해안 자료로 증거 기록물 PNG를 조판한다.
   증거품은 장소의 사진을 아이템으로 자른 것이 아니라 제목·해도·관찰을 갖춘 기록물이다. */
(function () {
  'use strict';
  var paper, world;
  function load(src) { return new Promise(function (resolve, reject) {
    var im = new Image(); im.onload = function () { resolve(im); }; im.onerror = function () { reject(Error('그림 읽기 실패: ' + src)); }; im.src = src;
  }); }
  window.prepareProofDocuments = async function (paperSrc, worldSrc) {
    paper = await load(paperSrc);
    var im = await load(worldSrc), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    var x = cv.getContext('2d'); x.drawImage(im, 0, 0);
    world = {width:im.width, height:im.height, pixels:x.getImageData(0, 0, im.width, im.height).data};
    await document.fonts.ready;
  };
  function wrap(x, text, width) {
    var out = [], line = '';
    Array.from(text).forEach(function (c) { if (x.measureText(line+c).width > width && line) { out.push(line); line=c; } else line+=c; });
    if (line) out.push(line); return out;
  }
  function coord(v, a, b) { var n=Math.abs(v), deg=Math.floor(n), min=Math.round((n-deg)*60); return deg+'°'+String(min).padStart(2,'0')+'′ '+(v>=0?a:b); }
  function map(x, row, bx, by, bw, bh, span) {
    var lon=row.lon||0, lat=row.lat||0, sy=span*bh/bw, data=x.createImageData(bw,bh);
    for (var y=0;y<bh;y++) for (var k=0;k<bw;k++) {
      var lo=((lon-span/2+k/bw*span+540)%360)-180, la=Math.max(-89.9,Math.min(89.9,lat+sy/2-y/bh*sy));
      var gx=Math.min(world.width-1,Math.floor((lo+180)/360*world.width)), gy=Math.min(world.height-1,Math.floor((90-la)/180*world.height));
      var land=world.pixels[(gy*world.width+gx)*4]>127, off=(y*bw+k)*4;
      data.data[off]=land?186:207;data.data[off+1]=land?170:210;data.data[off+2]=land?125:188;data.data[off+3]=255;
    }
    var cv=document.createElement('canvas');cv.width=bw;cv.height=bh;cv.getContext('2d').putImageData(data,0,0);
    x.save();x.globalAlpha=.82;x.drawImage(cv,bx,by);x.restore();
    x.strokeStyle='rgba(78,70,41,.32)';x.lineWidth=.6;
    for (var a=1;a<6;a++) {x.beginPath();x.moveTo(bx+bw*a/6,by);x.lineTo(bx+bw*a/6,by+bh);x.stroke();}
    for (a=1;a<4;a++) {x.beginPath();x.moveTo(bx,by+bh*a/4);x.lineTo(bx+bw,by+bh*a/4);x.stroke();}
    x.strokeStyle='#726144';x.strokeRect(bx+.5,by+.5,bw-1,bh-1);
    var cx=bx+bw/2,cy=by+bh/2;x.strokeStyle='#8f372b';x.lineWidth=1.5;x.beginPath();x.arc(cx,cy,6,0,Math.PI*2);x.stroke();
    x.beginPath();x.moveTo(cx-13,cy);x.lineTo(cx+13,cy);x.moveTo(cx,cy-13);x.lineTo(cx,cy+13);x.stroke();
    x.fillStyle='#6d5b35';x.font='11px Georgia';x.fillText('N',bx+bw-14,by+15);
    x.beginPath();x.moveTo(bx+bw-12,by+22);x.lineTo(bx+bw-12,by+42);x.moveTo(bx+bw-16,by+27);x.lineTo(bx+bw-12,by+22);x.lineTo(bx+bw-8,by+27);x.stroke();
  }
  window.renderProofDocument = async function (row, sceneSrc) {
    var scene=await load(sceneSrc), cv=document.createElement('canvas');cv.width=cv.height=512;
    var x=cv.getContext('2d');x.imageSmoothingQuality='high';
    // 게임에서 이미 쓰는 손으로 그린 종이 장식을 그대로 사용한다.
    x.drawImage(paper,13,6,486,500);
    x.fillStyle='#443827';x.textAlign='center';x.font='bold 21px "Malgun Gothic", serif';
    var title=wrap(x,row.name,398).slice(0,2);title.forEach(function(t,i){x.fillText(t,256,52+i*27);});
    x.strokeStyle='#9a7b44';x.lineWidth=1;x.beginPath();x.moveTo(53,101);x.lineTo(459,101);x.stroke();
    if(row.cat==='geo') {
      map(x,row,55,115,402,200,90);
      x.drawImage(scene,55,327,181,81);
      x.fillStyle='#645237';x.font='14px "Malgun Gothic"';x.textAlign='left';
      wrap(x,row.discoveryName,192).slice(0,2).forEach(function(t,i){x.fillText(t,251,346+i*21);});
      x.font='12px Georgia';x.fillText(coord(row.lat,'N','S'),251,390);x.fillText(coord(row.lon,'E','W'),251,408);
    } else {
      x.save();x.shadowColor='rgba(54,32,12,.25)';x.shadowBlur=5;x.fillStyle='#a38b61';x.fillRect(53,112,406,183);x.restore();
      x.drawImage(scene,56,115,400,177);
      map(x,row,55,310,190,112,78);
      x.fillStyle='#645237';x.textAlign='left';x.font='13px "Malgun Gothic"';
      var note=row.future?'신기루를 본 뒤 남긴 관찰 기록. 실물을 가져온 것은 아니다.':row.observation;
      wrap(x,note,186).slice(0,4).forEach(function(t,i){x.fillText(t,263,326+i*19);});
      x.font='11px Georgia';x.fillText(coord(row.lat,'N','S')+' / '+coord(row.lon,'E','W'),263,417);
    }
    x.textAlign='left';x.fillStyle='#796244';x.font='13px "Malgun Gothic"';x.fillText(row.region+' · 현장 대조 기록',55,451);
    x.strokeStyle='#9a7b44';x.lineWidth=.7;x.beginPath();x.moveTo(55,459);x.lineTo(393,459);x.stroke();
    // 작은 밀랍 봉인과 실로 묶은 기록물의 끝. 게임 화면 글은 아이템 설명에서 읽는다.
    x.fillStyle='#93442f';x.beginPath();x.arc(432,451,18,0,7);x.fill();x.strokeStyle='#c58555';x.lineWidth=1.5;x.beginPath();x.arc(432,451,12,0,7);x.stroke();
    x.beginPath();x.moveTo(424,451);x.lineTo(440,451);x.moveTo(432,443);x.lineTo(432,459);x.stroke();
    return cv.toDataURL('image/png').split(',')[1];
  };
})();
