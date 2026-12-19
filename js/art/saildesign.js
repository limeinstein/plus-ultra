/* 힉스필드 문양은 천과 따로 칠한다. 원판이 없으면 코드 도안을 쓴다. */
(function(G){'use strict';
  var A=G.Art,PI=Math.PI,SA=G.SailArt={};
  var cuts={},fibers=[],tileBytes,inkPad,sampleInk;
  function square(n){var cv=document.createElement('canvas');cv.width=cv.height=n;return cv;}
  // 무늬의 윤곽만 한 번 풀고 문양색은 도안마다 다시 입힌다.
  function stamp(g,name,ink,scale){
    var data=G.SailPrints;if(!data||!data.marks[name])return false;
    var n=data.n,mask=cuts[name];
    if(!mask){
      mask=cuts[name]=square(n);var c=mask.getContext('2d'),p=c.createImageData(n,n),s=atob(data.marks[name]);
      for(var j=0,i=0;j<s.length;j++){
        var v=s.charCodeAt(j),end=i+(v&63)+1;
        for(;i<end;i++)p.data[4*i+3]=(v>>6)*85;
      }
      c.putImageData(p,0,0);
    }
    if(!inkPad)inkPad=square(n);
    var pad=inkPad.getContext('2d');
    pad.globalCompositeOperation='copy';pad.drawImage(mask,0,0);
    pad.globalCompositeOperation='source-in';pad.fillStyle=ink;pad.fillRect(0,0,n,n);
    var r=scale/2;g.drawImage(inkPad,-r,-r,scale,scale);return true;
  }
  SA.texture=function(g,n,channel){
    var data=G.SailPrints;if(!data)return;
    var tile=fibers[channel],c=G.FX.sailDecor,k=data.n;
    if(!tile){
      tile=fibers[channel]=square(k);
      var t=tile.getContext('2d'),p=t.createImageData(k,k);
      tileBytes=tileBytes||atob(data.grain);
      for(var i=0;i<k*k;i++){
        var shade=tileBytes.charCodeAt(3*i+channel);
        p.data[4*i]=p.data[4*i+1]=p.data[4*i+2]=shade;p.data[4*i+3]=255;
      }
      t.putImageData(p,0,0);
    }
    g.save();g.scale(n/(k*3),n/(k*3));g.globalCompositeOperation='overlay';
    g.globalAlpha=[c.grain,c.linen,c.woven][channel];
    g.fillStyle=g.createPattern(tile,'repeat');g.fillRect(0,0,k*3,k*3);g.restore();
  };
  SA.field=function(spec,base){
    var d=G.SailDesign.design(spec.sailDesign);
    if(d.pattern==='tricolor')return spec.sailColor||'#e7dec8';
    return spec.sailColor||(!['shield','roundel'].includes(d.pattern)&&d.field)||base;
  };
  SA.sample=function(g,spec,n,base){
    var c=G.FX.sailDecor;
    g.save();g.fillStyle=SA.field(spec,base);g.fillRect(0,0,n,n);
    // 초승달의 파낸 부분도 뒤의 천 색을 그대로 보여 준다.
    if(!sampleInk)sampleInk=square(c.textureSize);
    SA.paint(sampleInk.getContext('2d'),spec,sampleInk.width,true);
    g.drawImage(sampleInk,0,0,n,n);SA.texture(g,n,1);
    var shade=g.createLinearGradient(0,0,n,0);
    for(var j=0;j<6;j++){
      shade.addColorStop(j/6,'rgba(55,27,9,'+c.clothShade+')');
      shade.addColorStop((j+.22)/6,'rgba(255,237,189,.09)');
      shade.addColorStop((j+.97)/6,'rgba(55,27,9,.035)');
    }
    g.fillStyle=shade;g.fillRect(0,0,n,n);
    g.restore();
  };
  function rgb(h){h=(h||'#ffffff').slice(1);return [0,2,4].map(function(i){return parseInt(h.slice(i,i+2),16);});}
  function path(g,p,fill,stroke,w){g.beginPath();p.forEach(function(v,i){if(i)g.lineTo(v[0],v[1]);else g.moveTo(v[0],v[1]);});g.closePath();if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=w||.025;g.stroke();}}
  function disk(g,x,y,r,col){g.beginPath();g.arc(x,y,r,0,PI*2);g.fillStyle=col;g.fill();}
  function line(g,p,col,w){g.beginPath();p.forEach(function(v,i){if(i)g.lineTo(v[0],v[1]);else g.moveTo(v[0],v[1]);});g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.stroke();}
  function star(g,x,y,r,col,n){var p=[];for(var k=0;k<(n||5)*2;k++){var a=-PI/2+k*PI/(n||5),d=k%2?r*.42:r;p.push([x+Math.cos(a)*d,y+Math.sin(a)*d]);}path(g,p,col);}
  function lily(g,col){
    if(stamp(g,'lily',col,1.13))return;
    path(g,[[0,.43],[-.10,.19],[-.055,-.06],[-.18,-.16],[-.28,-.08],[-.31,.08],[-.43,-.06],[-.40,-.25],[-.24,-.31],[-.08,-.21],[-.13,-.45],[0,-.64],[.13,-.45],[.08,-.21],[.24,-.31],[.4,-.25],[.43,-.06],[.31,.08],[.28,-.08],[.18,-.16],[.055,-.06],[.1,.19]],col);
    g.fillStyle=col;g.fillRect(-.24,.04,.48,.10);path(g,[[-.2,.29],[0,.17],[.2,.29],[.15,.44],[0,.37],[-.15,.44]],col);
  }
  function at(g,x,y,s,fn){g.save();g.translate(x,y);g.scale(s,s);fn();g.restore();}
  function crown(g,col){if(stamp(g,'crown',col,1.12))return;path(g,[[-.5,-.08],[-.43,.35],[.43,.35],[.5,-.08],[.23,.08],[0,-.3],[-.23,.08]],col);g.fillStyle=col;g.fillRect(-.43,.40,.86,.13);[-.5,0,.5].forEach(function(x){disk(g,x,x?-.08:-.3,.075,col);});}
  function eagle(g,col,double){
    [-1,1].forEach(function(side){g.save();g.scale(side,1);path(g,[[.04,-.12],[.2,-.31],[.42,-.57],[.65,-.61],[.54,-.32],[.7,-.48],[.67,-.2],[.46,.02],[.68,-.05],[.55,.18],[.28,.13],[.16,.29]],col);line(g,[[.08,.3],[.34,.54],[.5,.5]],col,.055);g.restore();});
    path(g,[[-.14,-.23],[.14,-.23],[.2,.3],[.36,.62],[0,.5],[-.36,.62],[-.2,.3]],col);
    (double?[-1,1]:[1]).forEach(function(side){g.save();g.scale(side,1);path(g,[[0,-.11],[-.03,-.47],[.17,-.56],[.38,-.49],[.26,-.39],[.13,-.4],[.14,-.18]],col);g.restore();});
  }
  function lion(g,col,wing){
    if(wing){[-1,1].forEach(function(s){path(g,[[0,0],[s*.5,-.5],[s*.73,-.44],[s*.49,.1],[s*.18,.2]],col);});}
    path(g,[[-.08,-.31],[.15,-.31],[.28,.03],[.06,.28],[-.19,.14]],col);disk(g,.09,-.4,.18,col);path(g,[[.14,-.49],[.35,-.48],[.34,-.37],[.13,-.31]],col);
    line(g,[[.12,-.03],[.42,-.21],[.52,-.14]],col,.10);line(g,[[.01,.2],[.36,.43],[.48,.43]],col,.11);line(g,[[-.08,.13],[-.31,.42],[-.48,.42]],col,.11);
    line(g,[[-.15,.09],[-.45,-.03],[-.47,-.35],[-.3,-.48]],col,.07);star(g,-.29,-.49,.09,col,4);
  }
  function skull(g,col,sabers){
    [[[-.48,.53],[.48,-.06]],[[-.48,-.06],[.48,.53]]].forEach(function(p){line(g,p,col,sabers?.055:.09);if(!sabers)p.forEach(function(v){disk(g,v[0],v[1],.075,col);});});
    g.beginPath();g.ellipse(0,-.24,.30,.32,0,0,PI*2);g.fillStyle=col;g.fill();g.fillRect(-.17,-.07,.34,.24);
    g.save();g.globalCompositeOperation='destination-out';disk(g,-.11,-.27,.073,'#000000');disk(g,.11,-.27,.073,'#000000');path(g,[[-.04,-.11],[0,-.18],[.04,-.11]],'#000000');for(var k=-1;k<=1;k++)g.fillRect(k*.075-.013,.045,.026,.12);g.restore();
  }
  function motif(g,id,col,d){
    if(stamp(g,id,col,d.pattern==='roundel'?1.16:1.20))return;
    if(id==='lilies'||id==='sixlilies'){var pts=id==='lilies'?[[-.28,-.23],[.28,-.23],[0,.36]]:[[-.32,-.4],[.32,-.4],[-.32,0],[.32,0],[-.32,.4],[.32,.4]];pts.forEach(function(p){at(g,p[0],p[1],id==='lilies'?.5:.33,function(){lily(g,col);});});}
    else if(id==='eagle'||id==='doubleeagle')eagle(g,col,id==='doubleeagle');
    else if(id==='lion'||id==='winglion')lion(g,col,id==='winglion');
    else if(id==='skull'||id==='sabers')skull(g,col,id==='sabers');
    else if(id==='christ'){path(g,[[-.13,-.6],[.13,-.6],[.11,-.2],[.48,-.23],[.48,.04],[.11,.01],[.14,.55],[-.14,.55],[-.11,.01],[-.48,.04],[-.48,-.23],[-.11,-.2]],col);g.fillStyle='#e9dfc6';g.fillRect(-.035,-.47,.07,.88);g.fillRect(-.34,-.13,.68,.07);}
    else if(id==='castle'){g.fillStyle=col;g.fillRect(-.43,-.18,.86,.64);[-.4,0,.4].forEach(function(x){g.fillRect(x-.1,-.4,.2,.4);for(var k=-1;k<=1;k++)g.fillRect(x+k*.075-.024,-.49,.048,.13);});g.save();g.globalCompositeOperation='destination-out';g.fillStyle='#000000';g.fillRect(-.09,.18,.18,.3);g.restore();}
    else if(id==='portugal'){g.fillStyle=col;g.fillRect(-.42,-.5,.84,1);[[0,-.27],[-.24,0],[0,0],[.24,0],[0,.27]].forEach(function(p){g.fillStyle='#33568b';g.fillRect(p[0]-.09,p[1]-.11,.18,.22);disk(g,p[0],p[1],.023,'#eee6cf');});}
    else if(id==='medici'){[[-.29,-.3],[.29,-.3],[-.3,.15],[.3,.15],[0,.47]].forEach(function(p){disk(g,p[0],p[1],.13,col);});disk(g,0,-.5,.15,'#33568b');at(g,0,-.48,.16,function(){lily(g,'#daba5a');});}
    else if(id==='taeguk'){disk(g,0,0,.49,col);g.fillStyle='#335a88';g.beginPath();g.arc(0,0,.49,0,PI);g.fill();disk(g,-.245,0,.245,'#335a88');disk(g,.245,0,.245,col);}
    else if(id==='sun'||id==='sunmoon'){star(g,id==='sunmoon'?-.22:0,id==='sunmoon'?-.12:0,id==='sunmoon'?.38:.62,col,16);disk(g,id==='sunmoon'?-.22:0,id==='sunmoon'?-.12:0,id==='sunmoon'?.24:.4,col);if(id==='sunmoon'){disk(g,.28,.18,.28,'#e9ddbd');disk(g,.39,.10,.23,d.field||'#a33434');}}
    else if(id==='crescent'){disk(g,-.1,0,.53,col);g.save();g.globalCompositeOperation='destination-out';disk(g,.12,-.1,.45,'#000000');g.restore();}
    else if(id==='chrysanthemum'||id==='rose'||id==='mokko'){var n=id==='chrysanthemum'?16:id==='rose'?10:5;for(var i=0;i<n;i++){g.save();g.rotate(i*PI*2/n);g.beginPath();g.ellipse(0,-.30,.10,id==='chrysanthemum'?.30:.22,0,0,PI*2);g.fillStyle=col;g.fill();g.restore();}disk(g,0,0,.16,id==='rose'?'#a93636':col);}
    else if(id==='aoi'){disk(g,0,0,.62,col);disk(g,0,0,.54,d.field||'#303b36');for(var i=0;i<3;i++){g.save();g.rotate(i*PI*2/3);path(g,[[0,0],[-.3,-.32],[-.12,-.54],[.12,-.54],[.3,-.32]],col);line(g,[[0,-.06],[0,-.45]],d.field||'#303b36',.025);g.restore();}}
    else if(id==='takeda'){[[0,-.35],[-.32,0],[.32,0],[0,.35]].forEach(function(p){path(g,[[p[0],p[1]-.26],[p[0]+.25,p[1]],[p[0],p[1]+.26],[p[0]-.25,p[1]]],col);});}
    else if(id==='circlecross'){g.strokeStyle=col;g.lineWidth=.065;g.beginPath();g.arc(0,0,.57,0,PI*2);g.stroke();line(g,[[-.56,0],[.56,0]],col,.08);line(g,[[0,-.56],[0,.56]],col,.08);}
    else if(id==='mori'){line(g,[[-.54,-.35],[.54,-.35]],col,.08);[[-.28,.22],[.28,.22],[0,-.05]].forEach(function(p){disk(g,p[0],p[1],.17,col);});}
    else if(id==='dragon'||id==='serpent'){line(g,[[.1,-.48],[-.28,-.4],[-.40,-.08],[.29,.05],[.36,.35],[0,.49],[-.29,.32]],col,.16);path(g,[[.02,-.52],[.4,-.6],[.51,-.43],[.29,-.26],[.07,-.34]],col);line(g,[[.22,-.51],[.13,-.68]],col,.05);line(g,[[.36,-.52],[.46,-.7]],col,.05);if(id==='dragon'){[-1,1].forEach(function(s){line(g,[[s*.20,.02],[s*.5,-.1],[s*.54,-.25]],col,.07);line(g,[[s*.18,.28],[s*.50,.40],[s*.55,.29]],col,.07);});disk(g,.54,.1,.095,col);}}
    else if(id==='keys'){[-1,1].forEach(function(s){line(g,[[-s*.4,.5],[s*.24,-.3]],col,.09);g.strokeStyle=col;g.lineWidth=.07;g.beginPath();g.arc(s*.31,-.4,.15,0,PI*2);g.stroke();line(g,[[-s*.3,.35],[-s*.12,.48]],col,.07);});}
    else if(id==='twobars'){g.fillStyle=col;g.fillRect(-.55,-.3,1.1,.2);g.fillRect(-.55,.15,1.1,.2);}
    else if(id==='sheaf'){for(var i=-3;i<=3;i++)line(g,[[i*.035,.53],[i*.1,-.48]],col,.055);g.fillStyle=col;g.fillRect(-.17,-.03,.34,.13);}
    else if(id==='douglas'){g.fillStyle='#33578b';g.fillRect(-.6,-.65,1.2,.38);[-.4,0,.4].forEach(function(x){star(g,x,-.46,.105,'#eee2c5');});path(g,[[0,.49],[-.38,.1],[-.35,-.08],[-.18,-.15],[0,-.02],[.18,-.15],[.35,-.08],[.38,.1]],col);}
    else if(id==='quartered'){g.fillStyle='#33558b';g.fillRect(0,-.65,.65,.65);g.fillRect(-.65,0,.65,.65);at(g,-.3,-.3,.42,function(){lion(g,col);});at(g,.3,.3,.42,function(){lion(g,col);});at(g,.3,-.25,.44,function(){lily(g,col);});at(g,-.3,.35,.44,function(){lily(g,col);});}
    else if(id==='paulownia'){for(var i=-1;i<=1;i++){g.save();g.rotate(i*.5);g.beginPath();g.ellipse(0,.05,.18,.4,0,0,PI*2);g.fillStyle=col;g.fill();g.restore();for(var j=0;j<5;j++)disk(g,i*.32,(j%2?-.42:-.55),.065,col);}}
    else if(id==='calligraphy'){for(var i=0;i<3;i++)line(g,[[i*.14-.12,.38],[i*.14-.12,-.59]],col,.055);for(var i=0;i<3;i++){g.strokeStyle=col;g.lineWidth=.045;g.beginPath();g.ellipse(-.05,.22,i*.1+.22,.17,0,0,PI*2);g.stroke();}line(g,[[-.35,.46],[.55,-.18]],col,.065);}
  }
  // 제공된 글·그림 표에서 가져온 색판을 천 위에 찍는다. 비늘, 발톱, 왕관은 각자의 색을 유지한다.
  var plates={};
  function reference(g,d,ink){
    var key=d.plate;
    if(key==='allies'){
      g.fillStyle=ink;
      for(var bar=0;bar<4;bar++)g.fillRect(.15+bar*.2,.3,.1,.4);
      return;
    }
    if(key==='christ'){
      g.save();g.translate(.5,.5);g.fillStyle=ink;
      for(var j=0;j<4;j++){g.rotate(PI/2);path(g,[[-.069,.01],[.069,.01],[.069,-.256],[.137,-.352],[-.137,-.352],[-.069,-.256]],ink);}
      g.fillStyle='#fffdf6';g.fillRect(-.031,-.291,.062,.582);g.fillRect(-.291,-.031,.582,.062);g.restore();return;
    }
    if(key==='france'){
      [[.31,.315],[.69,.315],[.5,.685]].forEach(function(p){at(g,p[0],p[1],.314,function(){lily(g,ink);});});return;
    }
    if(key==='ming'||key==='cie'){
      var company=key==='cie',y=company?.54:.5;
      if(company)disk(g,.5,y,.288,'#143c7c');
      g.strokeStyle=ink;g.lineWidth=.012;g.beginPath();g.arc(.5,y,company?.29:.378,0,2*PI);g.stroke();
      at(g,.5,y,company?.37:.525,function(){if(company)lily(g,ink);else motif(g,'dragon',ink,d);});
      if(company)at(g,.5,.144,.132,function(){lily(g,ink);});
      [-1,1].forEach(function(sign){
        g.save();g.translate(.5,y);g.scale(sign,1);g.strokeStyle=ink;g.fillStyle=ink;
        g.lineWidth=.01;g.beginPath();g.arc(0,0,.349,-1.36,1.67);g.stroke();
        for(var j=0;j<13;j++){g.save();g.rotate(1.42-j*.215);
          for(var k=-1;k<2;k+=2){g.beginPath();g.ellipse(.349+k*.028,0,.012,sign===1?.041:.052,k*.55,0,2*PI);g.fill();}
          g.restore();}
        g.restore();
      });return;
    }
    if(key==='aragon'){g.fillStyle=ink;for(var j=1;j<9;j+=2)g.fillRect(j/9,0,1/9,1);return;}
    if(key==='george'||key==='andrew'||key==='union1606'){
      var uk=key==='union1606';
      if(key!=='george'){
        g.strokeStyle=uk?'#fcfbf5':ink;g.lineWidth=uk?.152:.16;g.beginPath();g.moveTo(0,0);g.lineTo(1,1);g.moveTo(0,1);g.lineTo(1,0);g.stroke();
      }
      if(key!=='andrew'){
        if(uk){g.fillStyle='#fffdf7';g.fillRect(.34,0,.32,1);g.fillRect(0,.34,1,.32);}
        g.fillStyle=ink;g.fillRect(.4,0,.2,1);g.fillRect(0,.4,1,.2);
      }
      return;
    }
    if(key==='poland'){
      at(g,.5,.55,.54,function(){motif(g,'eagle',ink,d);});at(g,.53,.235,.14,function(){crown(g,'#f8c74a');});return;
    }
    if(key==='gwc'){
      g.fillStyle='#af2034';g.fillRect(0,0,1,1/3);g.fillStyle='#224c88';g.fillRect(0,2/3,1,1/3);
      g.save();g.scale(.001,.001);g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
      g.font='bold 305px "Times New Roman",serif';g.fillText('W',500,532);g.font='bold 158px "Times New Roman",serif';g.fillText('G',352,525);g.fillText('C',650,525);g.restore();return;
    }
    if(key==='suja'){
      g.save();g.scale(.001,.001);g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
      g.font='bold 720px "궁서","Gungsuh","Batang","Noto Serif CJK KR",serif';g.fillText('帥',500,521,774);g.restore();return;
    }
    if(key==='hilal'||key==='selim'){
      var plain=key==='hilal';disk(g,plain?.39:.4,.5,.29,ink);
      g.save();g.globalCompositeOperation='destination-out';disk(g,plain?.48:.478,.5,.239,'#000000');g.restore();
      if(!plain)star(g,.699,.5,.128,ink,8);return;
    }
    if(key==='navalSpain'){
      g.fillStyle=ink;g.fillRect(0,0,1,.25);g.fillRect(0,.75,1,.25);
      g.save();g.translate(.337,.529);g.scale(.001,.001);
      g.beginPath();g.ellipse(0,0,119,145,0,0,PI*2);g.fillStyle='#fcf6e7';g.fill();g.strokeStyle='#a4621b';g.lineWidth=11;g.stroke();g.clip();
      g.fillStyle=ink;g.fillRect(-120,-145,120,290);
      at(g,-56,0,78,function(){motif(g,'castle','#ffce3c',d);});
      at(g,54,0,90,function(){motif(g,'lion','#89285c',d);});g.restore();
      at(g,.337,.352,.179,function(){crown(g,'#743318');});at(g,.337,.352,.155,function(){crown(g,'#ab651c');});return;
    }
    if(key==='quinas'){
      g.save();g.translate(.5,.53);g.scale(.001,.001);
      var shield=new Path2D('M-270 -262H270V24A270 270 0 0 1 -270 24Z');
      g.fillStyle=ink;g.fill(shield);g.strokeStyle='#9d661c';g.lineWidth=7;g.stroke(shield);
      g.save();g.scale(.63,.63);g.fillStyle='#fffcf2';g.fill(shield);g.restore();
      [[-211,-214],[0,-214],[211,-214],[219,-18],[-219,-18],[149,178],[-149,178]].forEach(function(p){
        at(g,p[0],p[1],63,function(){motif(g,'castle','#ffcf42',d);});
      });
      [[0,-99],[-98,0],[0,0],[98,0],[0,102]].forEach(function(p){
        g.save();g.translate(p[0],p[1]);g.fillStyle='#154784';g.fill(new Path2D('M-39 -43H39V9A39 39 0 0 1 -39 9Z'));
        [[0,0],[-21,-24],[21,-24],[-21,20],[21,20]].forEach(function(q){disk(g,q[0],q[1],7,'#fffdf3');});g.restore();
      });
      g.restore();at(g,.5,.189,.218,function(){crown(g,'#c68e22');});return;
    }
    if(key==='joseon'){
      // 조선 팔괘의 선은 바깥쪽부터 세는 대신 아래의 회전 전 좌표에서 위부터 읽는다.
      g.save();g.translate(.5,.5);g.scale(.97/574,.97/574);g.translate(-287,-189);
      [[287,48,0,'010'],[287,328,0,'101'],[107,188,90,'011'],[467,188,90,'100'],
       [163,78,-30,'111'],[411,78,30,'001'],[163,298,30,'000'],[411,298,-30,'110']].forEach(function(b){
        g.save();g.translate(b[0],b[1]);g.rotate(b[2]*PI/180);g.fillStyle=ink;
        for(var j=0;j<3;j++){
          var y=(j-1)*20-5.5;
          if(b[3][j]==='1')g.fillRect(-45.5,y,91,11);
          else{g.fillRect(-45.5,y,39.5,11);g.fillRect(6,y,39.5,11);}
        }
        g.restore();
      });
      for(var side=0;side<2;side++){
        g.save();g.beginPath();g.rect(side*287,0,287,378);g.clip();
        [80.5,58.5,37.5,18.5].forEach(function(r,i){disk(g,287.5,188,r,(i+side)%2?'#ffffff':ink);});
        g.restore();
      }
      g.restore();return;
    }
    var f=G.SailPrints.flags[key],part=plates[key];
    if(!part||part.ink!==ink){
      var cv=part?part.cv:document.createElement('canvas');cv.width=f.w;cv.height=f.h;
      var ctx=cv.getContext('2d'),pic=ctx.createImageData(f.w,f.h),bytes=atob(f.rows);
      var colors=[[0,0,0],rgb(ink)].concat(f.colors.map(function(c){return rgb('#'+c);}));
      var lookup=f.inks.map(function(pair){
        var a=pair[0],b=pair[1],t=pair[2]/8,v=a?1-t:0,w=b?t:0,alpha=v+w;
        return colors[a].map(function(x,j){return alpha?Math.round((x*v+colors[b][j]*w)/alpha):0;}).concat(Math.round(alpha*255));
      });
      for(var i=0,offset=0;i<bytes.length;i++){
        var code=bytes.charCodeAt(i),count=(code&7)+1,rgba=lookup[code>>3];
        if(count===8)count+=bytes.charCodeAt(++i);
        while(count--){pic.data.set(rgba,offset);offset+=4;}
      }
      ctx.putImageData(pic,0,0);part=plates[key]={cv:cv,ink:ink};
    }
    var w=key==='papal'?.61:key==='tokugawa'||key==='toyotomi'?.75:key.indexOf('kiri')===0?.93:1;
    var h=['spain','nl','fr','gb','dk','se'].includes(key)?1:w*f.h/f.w;
    g.drawImage(part.cv,(1-w)/2,(1-h)/2,w,h);
  }
  SA.paint=function(g,opt,size,clear){
    var d=G.SailDesign.design(opt.sailDesign),ink=A.validSailColor(opt.sailInk)?opt.sailInk:d.ink;
    g.save();if(clear)g.clearRect(0,0,size,size);g.scale(size,size);
    if(d.plate&&G.SailPrints&&G.SailPrints.flags){reference(g,d,ink);g.restore();return;}
    if(d.history){SA.history(g,d,ink,motif,SA.field(opt,d.field));g.restore();return;}
    if(d.pattern==='stripes'||d.pattern==='bands'||d.pattern==='fourbars'){g.fillStyle=ink;for(var i=0;i<8;i+=2){if(d.pattern==='bands')g.fillRect(0,i/8,1,1/8);else g.fillRect(i/8,0,1/8,1);}}
    if(d.pattern==='diamonds')for(var i=0;i<5;i++)path(g,[[.5,i*.2],[.65,i*.2+.1],[.5,i*.2+.2],[.35,i*.2+.1]],ink);
    if(d.pattern==='cross'){
      var arm=d.id==='nation_genoa'?.105:.15;
      g.fillStyle=ink;g.fillRect(.5-arm/2,0,arm,1);g.fillRect(0,.5-arm/2,1,arm);
    }
    if(d.pattern==='saltire'){line(g,[[.08,.08],[.92,.92]],ink,.10);line(g,[[.08,.92],[.92,.08]],ink,.10);if(d.motif==='ragged')for(var i=1;i<9;i++)for(var s of [-1,1])line(g,[[i*.1,s>0?i*.1:1-i*.1],[i*.1-.055,s>0?i*.1+.04:1-i*.1-.04]],ink,.035);}
    if(d.pattern==='tricolor'){g.fillStyle='#cc8545';g.fillRect(0,0,1,1/3);g.fillStyle=opt.sailColor||'#e7dec8';g.fillRect(0,1/3,1,1/3);g.fillStyle='#345985';g.fillRect(0,2/3,1,1/3);}
    if(d.pattern==='shield'||d.pattern==='roundel'){var round=d.pattern==='roundel';
      if(round){disk(g,.5,.5,.34,d.field);g.strokeStyle='#c9ab65';g.lineWidth=.018;g.beginPath();g.arc(.5,.5,.34,0,PI*2);g.stroke();}
      else path(g,[[.23,.23],[.77,.23],[.74,.65],[.65,.79],[.5,.88],[.35,.79],[.26,.65]],d.field,'#c9ab65',.018);
      g.save();g.beginPath();if(round)g.arc(.5,.5,.32,0,PI*2);else g.rect(.25,.25,.5,.55);g.clip();at(g,.5,round?.5:.52,round?.46:.38,function(){motif(g,d.motif,ink,d);});g.restore();if(d.crown)at(g,.5,.126,.222,function(){crown(g,'#d7b65c');});}
    else if(d.motif&&d.motif!=='ragged')at(g,.5,.49,.55,function(){motif(g,d.motif,d.emblemInk||ink,d);});
    g.restore();
  };
  // 삼각돛의 원래 UV는 활대에서 한 점으로 모인다. 솔기와 주름에만 쓰고
  // 그림에는 돛을 평평하게 펼쳤을 때의 실제 가로·세로 거리를 쓴다.
  function printStyle(d){
    if(['nl','fr','aragon'].includes(d.plate))return 'bands';
    if(['gb','union1606','andrew','spain'].includes(d.plate))return 'diagonal';
    if(['gwc','navalSpain'].includes(d.plate))return 'flag';
    var h=d.history;
    if(h&&!d.plate){
      if(['banner','frame','center','hyderabad','aragon','checker'].includes(h[2])||
         (h[2]==='-'&&/^[hvt]/.test(h[0])))return 'bands';
      if(h[0].length>1||['usa','crete','wallachia','cartagena','cross','nordic'].includes(h[2]))return 'flag';
    }
    if(d.pattern==='bands'||d.pattern==='fourbars'||d.pattern==='tricolor'||
       (d.pattern==='stripes'&&!d.motif))return 'bands';
    if(d.pattern==='stripes')return 'flag';
    return 'mark';
  }
  // 문양이 차지하는 범위만 잰다. 왕관이 달린 방패처럼 위아래 여백이 달라도 중심에 놓인다.
  var inkBounds={};
  function printBounds(canvas,d){
    if(inkBounds[d.id])return inkBounds[d.id];
    var n=canvas.width,style=printStyle(d),g=canvas.getContext('2d');
    var box={x:0,y:0,w:1,h:1,bands:style==='bands',extend:style==='flag',diagonal:style==='diagonal'};
    if(style==='mark'){
      var data=g.getImageData(0,0,n,n).data,l=n,r=0,t=n,b=0;
      for(var j=0;j<n;j++)for(var i=0;i<n;i++)if(data[(j*n+i)*4+3]){
        if(i<l)l=i;if(i>r)r=i;if(j<t)t=j;if(j>b)b=j;
      }
      if(r>l&&b>t){box.x=l/n;box.y=t/n;box.w=(r+1-l)/n;box.h=(b+1-t)/n;}
    }
    return inkBounds[d.id]=box;
  }
  // 삼각형에 들어가는 가장 큰 가로세로 비례 사각형. 대변에 대한 가중치로 중심을 구한다.
  function panel(a,b,c,box){
    var l=Math.min(a[0],b[0],c[0]),t=Math.min(a[1],b[1],c[1]);
    if(box.bands)return {x:l,y:t,w:Math.max(a[0],b[0],c[0])-l,h:Math.max(a[1],b[1],c[1])-t};
    if(box.diagonal){
      // 사선 십자는 교차점을 돛의 무게중심에 두고 세 꼭짓점까지 한 번에 펼쳐야 끝이 꺾이지 않는다.
      var x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3;
      var rx=Math.max(x-l,Math.max(a[0],b[0],c[0])-x),ry=Math.max(y-t,Math.max(a[1],b[1],c[1])-y);
      return {x:x-rx,y:y-ry,w:2*rx,h:2*ry};
    }
    function weight(p,q){return Math.abs(p[1]-q[1])*box.w+Math.abs(p[0]-q[0])*box.h;}
    var u=weight(b,c),v=weight(c,a),w=weight(a,b),sum=u+v+w;
    var area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]));
    var span=2*area/sum*(1-G.FX.sailDecor.triangleMargin);
    return {x:(a[0]*u+b[0]*v+c[0]*w)/sum-span*(box.x+box.w/2),
            y:(a[1]*u+b[1]*v+c[1]*w)/sum-span*(box.y+box.h/2),w:span,h:span};
  }
  function triangleCoords(T,s,box){
    if(s.printBox===box)return;
    var geom=s.mesh.geometry,uv=geom.attributes.uv,out=geom.attributes.sailPrintUV;
    if(!out){out=new T.BufferAttribute(new Float32Array(uv.count*2),2);geom.setAttribute('sailPrintUV',out);}
    var a=[s.A[0],-s.A[1]],b=[s.B[0],-s.B[1]],c=[s.C[0],-s.C[1]],p=panel(a,b,c,box);
    for(var i=0;i<uv.count;i++){
      var u=uv.getX(i),v=uv.getY(i),aa=(1-u)*(1-v),bb=u*(1-v);
      out.setXY(i,(aa*a[0]+bb*b[0]+v*c[0]-p.x)/p.w,(aa*a[1]+bb*b[1]+v*c[1]-p.y)/p.h);
    }
    out.needsUpdate=true;s.printBox=box;
  }
  // 사각돛과 살돛의 실제 폭과 높이를 따로 잰다. 원형 표장과 글자가 긴 돛에서 늘어나지 않는다.
  function quadCoords(T,s,box,d){
    if(s.printBox===box)return;
    var geom=s.mesh.geometry,uv=geom.attributes.uv,out=geom.attributes.sailPrintUV;
    if(!out){out=new T.BufferAttribute(new Float32Array(uv.count*2),2);geom.setAttribute('sailPrintUV',out);}
    var corners=s.corners||[[-s.spT,s.yT],[s.spT,s.yT],[-s.spB,s.yB],[s.spB,s.yB]];
    var center=[0,0],order=[0,1,3,2],radius=Infinity;
    corners.forEach(function(p){center[0]+=p[0]/4;center[1]+=p[1]/4;});
    for(var j=0;j<4;j++){
      var p=corners[order[j]],q=corners[order[(j+1)%4]],dx=q[0]-p[0],dy=q[1]-p[1];
      var area=Math.abs(dx*(center[1]-p[1])-dy*(center[0]-p[0]));
      radius=Math.min(radius,area/(Math.abs(dx)*box.h+Math.abs(dy)*box.w));
    }
    var span=2*radius*G.FX.sailDecor.markSize;
    var bleed=box.bands||box.extend||box.diagonal||['se','dk','george'].includes(d.plate)||
      d.pattern==='cross'||d.pattern==='saltire';
    for(var i=0;i<uv.count;i++){
      var u=uv.getX(i),v=uv.getY(i);
      if(bleed){out.setXY(i,u,s.kind==='batten'?1-v:v);continue;}
      var x=0,y=0;
      for(var j=0;j<4;j++){
        var f=(j%2?u:1-u)*(j>1?v:1-v);
        x+=corners[j][0]*f;y+=corners[j][1]*f;
      }
      out.setXY(i,box.x+box.w/2+(x-center[0])/span,box.y+box.h/2+(center[1]-y)/span);
    }
    out.needsUpdate=true;s.printBox=box;
  }
  // 뒷면은 그림 자체의 중심을 기준으로만 뒤집는다. 천의 결·명암·범장 좌표는 그대로 둔다.
  function printShader(m,T,base){
    m.sailUniforms={
      naturalCloth:{value:new T.Color(base).convertSRGBToLinear()},
      dyedCloth:{value:new T.Color()},printAxis:{value:1},extendFlag:{value:false}
    };
    m.customProgramCacheKey=function(){return m.map===m.sailBaseMap?'sail-plain':'sail-print';};
    m.onBeforeCompile=function(shader){
      if(m.map===m.sailBaseMap)return;
      Object.assign(shader.uniforms,m.sailUniforms);
      shader.vertexShader='attribute vec2 sailPrintUV;\nvarying vec2 vPrint;\n'+
        shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvPrint=sailPrintUV;');
      shader.fragmentShader='varying vec2 vPrint;\nuniform vec3 naturalCloth,dyedCloth;\nuniform float printAxis;\nuniform bool extendFlag;\n'+
        shader.fragmentShader.replace('#include <map_fragment>',[
          'vec2 pInk=vPrint, dxInk=dFdx(vPrint), dyInk=dFdy(vPrint);',
          'if(dxInk.x*dyInk.y-dxInk.y*dyInk.x > 0.0) pInk.x=printAxis-pInk.x;',
          'vec3 pigment=texture2D(map,clamp(pInk,0.0,1.0)).rgb;',
          'vec3 linen=texture2D(bumpMap,vUv).rgb/max(naturalCloth,vec3(0.001));',
          // 삼각돛에 국기 한 장을 덧대지 않고 가운데 문양을 살린 채 바깥 띠를 돛 끝까지 잇는다.
          'if(!extendFlag && (any(lessThan(pInk,vec2(0.0)))||any(greaterThan(pInk,vec2(1.0)))))pigment=dyedCloth;',
          'diffuseColor.rgb*=pigment*linen;'
        ].join('\n'));
    };
  }
  function decorateSail(m,opt,base,T,s,d,key){
    var n=G.FX.sailDecor.textureSize;
    if(!m.sailDecorCanvas){
      m.sailDecorCanvas=square(n);var tex=m.sailDecorMap=new T.CanvasTexture(m.sailDecorCanvas);
      tex.flipY=false;tex.encoding=T.sRGBEncoding;tex.anisotropy=m.sailBaseMap.anisotropy;
    }
    if(m.userData.sailDecorKey!==key){
      var cv=m.sailDecorCanvas,g=cv.getContext('2d'),field=SA.field(opt,base);
      SA.paint(g,opt,n,true);
      var box=printBounds(cv,d);
      g.save();g.globalCompositeOperation='destination-over';g.fillStyle=field;g.fillRect(0,0,n,n);g.restore();
      m.sailUniforms.dyedCloth.value.set(field).convertSRGBToLinear();
      m.sailUniforms.printAxis.value=2*box.x+box.w;
      m.sailUniforms.extendFlag.value=box.extend;
      if(m.map===m.sailBaseMap)m.needsUpdate=true;
      m.map=m.sailDecorMap;m.map.needsUpdate=true;m.userData.sailDecorKey=key;
    }
    // 같은 재질을 공유해도 돛마다 꼭짓점이 다르다.
    if(s.kind==='triangle')triangleCoords(T,s,inkBounds[d.id]);
    else quadCoords(T,s,inkBounds[d.id],d);
  }
  SA.decorate=function(material,opt,baseColor,T,sail){
    var sailKind=sail.kind;
    var d=G.SailDesign.design(opt.sailDesign),active=d.id!=='plain',key=[d.id,opt.sailInk,opt.sailColor,sailKind].join('|');
    if(!material.sailBaseMap){
      material.sailBaseMap=material.map;
      printShader(material,T,baseColor);
    }
    if(!active){
      if(material.map!==material.sailBaseMap){material.map=material.sailBaseMap;material.needsUpdate=true;}
      material.userData.sailDecorKey=null;return;
    }
    decorateSail(material,opt,baseColor,T,sail,d,key);
  };
  var decalCanvas=document.createElement('canvas'),decalKey='';decalCanvas.width=decalCanvas.height=G.FX.sailDecor.textureSize;
  A.sailTriangle=function(ctx,spec,a,b,c){A.sailDecal(ctx,spec,0,0,0,0,[a,b,c]);};
  A.sailDecal=function(ctx,spec,x,y,w,h,tri){
    if(!spec||!spec.sailDesign||spec.sailDesign==='plain')return;
    var key=[spec.sailDesign,spec.sailInk,spec.sailColor,!!tri].join('|'),d=G.SailDesign.design(spec.sailDesign);
    if(key!==decalKey){
      SA.paint(decalCanvas.getContext('2d'),spec,decalCanvas.width,true);
      if(tri)printBounds(decalCanvas,d);
      decalKey=key;
    }
    ctx.save();ctx.clip();
    if(tri){
      var box=inkBounds[d.id],p=panel(tri[0],tri[1],tri[2],box),m=ctx.getTransform();
      if(m.a*m.d-m.b*m.c<0){ctx.translate(2*p.x+p.w*(box.x*2+box.w),0);ctx.scale(-1,1);}
      if(box.extend){
        // 3D의 clamp와 같이 가장자리 한 줄을 늘린다. 실제 삼각돛 바깥은 위의 clip이 자른다.
        // 소수점 위치에서 잘라 붙인 조각 사이로 천이 비치지 않게 화면 한 픽셀씩 겹친다.
        var n=decalCanvas.width,pad=Math.min(p.w/2,1/Math.max(Math.hypot(m.a,m.b),.001));
        var edge=Math.max.apply(null,tri.map(function(v){return Math.max(Math.abs(v[0]-p.x),Math.abs(v[1]-p.y));}));
        var src=[0,n-1,0],size=[1,1,n],dst=[-edge,p.w-pad,0],span=[edge+pad,edge+pad,p.w];
        ctx.translate(p.x,p.y);
        for(var i=0;i<3;i++)for(var j=0;j<3;j++)
          ctx.drawImage(decalCanvas,src[i],src[j],size[i],size[j],dst[i],dst[j],span[i],span[j]);
      }else ctx.drawImage(decalCanvas,p.x,p.y,p.w,p.h);
    }else ctx.drawImage(decalCanvas,x,y,w,h);
    ctx.restore();
  };
})(window.G=window.G||{});
