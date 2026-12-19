/* 사료에서 고른 기·문장과 유물의 윤곽. 이름과 근거는 js/data/sailhistory.js에 둔다. */
(function(G){'use strict';
  G.SailArt.history=function(g,d,ink,motif,paint){
    var r=d.history,field=r[0],accent=r[1],mark=r[2],palette=G.SAIL_PERIOD_COLORS;
    var a=palette.a,b=palette.b,w=palette.w,k=palette.k,red=palette.r,green=palette.g;
    var tau=Math.PI*2;
    function rect(x,y,dx,dy,c){g.fillStyle=c;g.fillRect(x,y,dx,dy);}
    function disk(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,tau);g.fill();}
    function ring(x,y,r,c,t){g.strokeStyle=c;g.lineWidth=t;g.beginPath();g.arc(x,y,r,0,tau);g.stroke();}
    function path(s,c,t){var p=new Path2D(s);if(t){g.strokeStyle=c;g.lineWidth=t;g.stroke(p);}else{g.fillStyle=c;g.fill(p);}}
    function poly(points,c){
      g.beginPath();points.forEach(function(p,i){if(!i)g.moveTo(p[0],p[1]);else g.lineTo(p[0],p[1]);});
      g.closePath();g.fillStyle=c;g.fill();
    }
    function star(x,y,r,n,c,f){
      var pts=[];for(var j=0;j<2*n;j++){var u=tau*j/(2*n),v=r*(j%2?f||.44:1);pts.push([x+v*Math.sin(u),y-v*Math.cos(u)]);}poly(pts,c);
    }
    function spot(x,y,size,rot,fn){g.save();g.translate(x,y);g.rotate(rot);g.scale(size,size);fn();g.restore();}
    function turn(n,x,y,rad,fn){for(var i=0;i<n;i++)spot(x,y,1,tau*i/n,function(){g.translate(0,-rad);fn(i);});}
    function seal(id,c,x,y,size){spot(x,y,size,0,function(){motif(g,id,c,d);});}
    function letters(s,x,y,size,c,width){g.font='bold '+size+'px "Times New Roman","Malgun Gothic",serif';g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y,width||85);}
    function under(x,y,dx,dy,fn){g.save();g.translate(x,y);g.scale(dx/100,dy/100);g.beginPath();g.rect(0,0,100,100);g.clip();fn();g.restore();}
    function bars(colors,vertical){
      colors.forEach(function(c,i){if(!c)return;var h=100/colors.length;
        if(vertical)rect(i*h,0,h+.08,100,c);else rect(0,i*h,100,h+.08,c);
      });
    }
    function cross(c,t,x){rect(x-t/2,0,t,100,c);rect(0,50-t/2,100,t,c);}
    function slant(c,t){path('M-3 -3L103 103M-3 103L103 -3',c,t);}
    function uk(){G.SailArt.paint(g,{sailDesign:'nation_union_1801'},100,false);}
    function us(c,cloth){
      for(var j=0;j<13;j++)rect(0,j*100/13,100,100/13+.1,j%2?(cloth||w):c);
      rect(0,0,44,700/13,b);
      for(var j=0;j<6;j++)for(var i=0;i<8-j%2;i++)star((i+.5+j%2*.5)*5.5,(j+.5)*8.95,2.38,5,w);
    }
    function shield(x,y,c,base){
      spot(x,y,1,0,function(){
        path('M-14 -14H14V2Q14 13 0 19Q-14 13 -14 2Z',base||a);
        path('M-12 -12H12V2Q12 12 0 16Q-12 12 -12 2Z',c);
      });
    }
    function dual(c,cloth){
      bars([red,cloth||w,red]);rect(50,66.67,50,34,c);
      shield(26,49,red,a);rect(14,45,24,8,w);shield(74,49,red,a);
      for(var j=0;j<3;j++)rect(62,40+j*6,12,3,w);
      path('M79 39V58M75 45H84M75 50H84',w,2.7);
      seal('crown',a,26,27,15);seal('crown',a,74,27,15);
    }
    function moon(x,y,size,c,rot){
      spot(x,y,size,rot||0,function(){path('M.32 -.39A.51 .51 0 1 0 .32 .39A.42 .42 0 0 1 .32 -.39Z',c);});
    }
    function diamond(x,y,r,c){poly([[x,y-r],[x+r,y],[x,y+r],[x-r,y]],c);}
    function petal(col){path('M0 0Q-14 -15 0 -32Q14 -15 0 0',col);}
    function sail(x,y,h,c){
      spot(x,y,h/50,0,function(){path('M-39 0H39L27 11H-26ZM-13 -51L-14 -4H-40ZM-7 -56V-5H30Z',c);});
    }
    function halfMoonFlag(c){
      disk(50,50,22,red);g.fillStyle=b;g.beginPath();g.arc(50,50,22,0,Math.PI);g.fill();disk(39,50,11,b);disk(61,50,11,red);
      [[23,23,'111'],[77,23,'010'],[23,77,'101'],[77,77,'000']].forEach(function(o){
        spot(o[0],o[1],1,o[0]===o[1]?-tau/8:tau/8,function(){
          for(var j=0;j<3;j++){var y=j*6-8;if(o[2][j]==='1')rect(-12,y,24,4,c);
            else{rect(-12,y,10,4,c);rect(2,y,10,4,c);}}
        });
      });
    }
    g.save();g.scale(.01,.01);g.lineCap='round';g.lineJoin='round';
    // 바탕 천은 아래 층으로 비워 두고, 무늬와 다른 색 띠만 위에 그린다.
    var stripe=field.charAt(0),lettersOfField=field.slice(1).split('');
    var colors=lettersOfField.map(function(ch){return ch===r[3]?null:ch===accent&&mark==='-'?ink:palette[ch];});
    if(field.length>1){
      if(stripe==='q'){colors.forEach(function(c,i){if(c)rect(i%2*50,Math.floor(i/2)*50,50,50,c);});}
      else if(stripe==='t')bars([colors[0],colors[0],colors[1],colors[2]]);
      else bars(colors,stripe==='v');
    }
    function blocks(n,c){for(var i=0;i<n;i++)rect(15+i*70/n,27,36/n,9,c);}
    var symbol=mark.split(':')[0];
    switch(symbol){
    case 'none':case '-':break;
    case 'usa':us(ink,paint);break;
    case 'cross':cross(ink,19,50);break;
    case 'shortcross':rect(40,18,20,64,ink);rect(18,40,64,20,ink);break;
    case 'saltire':slant(ink,12);break;
    case 'nordic':cross(w,23,36);cross(ink,12,36);break;
    case 'crete':cross(ink,14,50);rect(0,0,43,43,red);star(21.5,21.5,14,5,w);break;
    case 'chile':rect(0,0,40,50,ink);star(20,25,15,5,w);break;
    case 'greek':rect(0,0,49,55.6,ink);under(0,0,49,55.6,function(){cross(w,20,50);});break;
    case 'eic':for(var i=0;i<9;i+=2)rect(0,i*100/9,100,100/9,ink);under(0,0,48,500/9,function(){rect(0,0,100,100,'#012169');uk();});break;
    case 'dual':dual(ink,paint);break;
    case 'confederate':rect(0,0,45,66.67,ink);turn(7,22,33,15,function(){star(0,0,4.5,5,w);});break;
    case 'salvador':rect(0,0,46,55.6,ink);
      [5,4,5].forEach(function(n,i){for(var j=0;j<n;j++)star(5+(5-n)*4.5+j*9,11+17*i,4.3,5,w);});break;
    case 'yucatan':rect(0,0,45,100,ink);
      [[11,21],[34,21],[22,50],[11,79],[34,79]].forEach(function(p){star(p[0],p[1],8,5,w);});break;
    case 'bremen':for(var j=0;j<8;j++)rect(10,12.5*j,12,12.6,j%2?ink:w);break;
    case 'wallachia':rect(0,0,50,50,ink);[15,35].forEach(function(x){star(x,14,8,8,w);});star(25,34,8,8,w);break;
    case 'frankCity':rect(0,0,47,50,w);seal('eagle',ink,24,25,30);break;
    case 'italy':case 'napoleon':diamond(50,50,50,w);rect(26,26,48,48,ink);if(symbol==='napoleon')seal('eagle',a,50,50,34);break;
    case 'savoy':shield(50,48,ink,b);rect(47,36,6,26,w);rect(38,44,24,6,w);break;
    case 'venice':rect(0,0,45,45,w);seal('winglion',ink,22,22,31);break;
    case 'milan':under(0,0,40,40,function(){rect(0,0,100,100,w);cross(ink,18,50);});break;
    // 단색기는 천 전체를 물들인다. 여러 겹의 테는 같은 색 순서로 위아래에만 남긴다.
    case 'center':rect(0,23,100,54,ink);break;
    case 'banner':g.globalAlpha*=G.FX.sailDecor.bannerOpacity;rect(0,0,100,100,ink);break;
    case 'fork':path('M6 14H96L62 50L96 86H6Z',ink);break;
    case 'frame':rect(0,8,100,84,k);rect(0,15,100,70,ink);break;
    case 'aragon':for(var j=0;j<4;j++)rect((1+2*j)*100/9,0,100/9,100,ink);break;
    case 'cartagena':var inset=d.id==='nation:카르타헤나 공화국'?13:9;
      rect(0,inset,100,100-2*inset,a);rect(0,inset*1.8,100,100-3.6*inset,ink);star(50,50,17,8,w);break;
    case 'star3':case 'star7':
      var n=symbol==='star3'?3:7;
      for(var j=0;j<n;j++)star(50+(j-(n-1)/2)*(n===3?24:11),50,n===3?9:5.7,5,ink);break;
    case 'star5':[[27,42],[73,42],[27,58],[73,58],[50,50]].forEach(function(p){star(p[0],p[1],6,5,ink);});break;
    case 'sealstar':ring(50,50,14,green,3);star(50,50,10,5,ink);break;
    case 'equator':disk(50,50,37,ink);turn(17,50,50,43,function(){star(0,0,3,5,ink);});
      rect(45,24,10,52,red);rect(24,45,52,10,red);break;
    case 'rainbow':for(var j=0;j<3;j++){g.strokeStyle=[red,a,green][j];g.lineWidth=4;g.beginPath();g.arc(50,50,31-4*j,Math.PI,tau);g.stroke();}
      star(50,39,10,12,a,.66);star(50,9,7,5,a);rect(47,58,6,34,ink);rect(38,66,24,6,ink);break;
    case 'tripleshield':[[50,32],[31,66],[69,66]].forEach(function(p,i){shield(p[0],p[1],[b,green,w][i],ink);});break;
    case 'egypt':[[50,23],[30,68],[70,68]].forEach(function(p){moon(p[0]-4,p[1],32,ink);star(p[0]+6,p[1],7,5,ink);});break;
    case 'aceh':moon(42,50,65,ink);star(67,50,17,6,ink,.58);break;
    case 'crescent':moon(49,50,66,ink);break;
    case 'crescentUp':moon(50,50,73,ink,-tau/4);break;
    case 'hyderabad':[11,74].forEach(function(y){[ink,w,ink,ink,w].forEach(function(c,j){rect(0,y+j*3,100,2.7,c);});});break;
    case 'taegukFlag':halfMoonFlag(ink);break;
    case 'voc':letters('V',50,51,36,ink);letters('O',37,53,19,ink);letters('C',63,53,19,ink);break;
    case 'libertas':letters('LIBERTAS',50,51,21,ink);break;
    case 'spqn':shield(50,53,red,ink);rect(21,45,58,17,ink);seal('crown',ink,50,27,21);letters('SPQN',50,54,13,red);break;
    case 'bend':shield(50,51,red,ink);path('M38 39L59 61',ink,5);break;
    case 'danzig':seal('crown',a,50,19,19);[43,72].forEach(function(y){rect(38,y-3,24,6,ink);rect(47,y-12,6,24,ink);});break;
    case 'burgundy':slant(ink,9);for(var i=1;i<=8;i++){
      var j=i*10;path('M'+j+' '+j+'l8 -1M'+j+' '+(100-j)+'l8 1',ink,4);
    }break;
    case 'saxon':path('M0 0L100 100',ink,13);for(var j=1;j<7;j++)disk(j*14+5,j*14-5,5,ink);break;
    case 'warsaw':under(0,0,50,100,function(){bars([a,k,a,k,a,k,a,k]);path('M0 0L100 100',green,12);});seal('eagle',ink,75,50,36);break;
    case 'prussia':seal('eagle',ink,50,52,65);seal('crown',a,50,37,12);letters('S',50,57,16,a);break;
    case 'livonia':cross(ink,15,50);star(21,13,7,6,red);path('M21 22V37M15 27H27',red,3);break;
    case 'pisa':cross(ink,11,50);turn(4,50,50,37,function(){poly([[-12,0],[0,-9],[12,0],[0,12]],ink);[-12,0,12].forEach(function(x){disk(x,x?0:-9,3,ink);});});break;
    case 'welser':under(0,0,50,100,function(){seal('lily',ink,50,50,53);});under(50,0,50,100,function(){seal('lily',w,50,50,53);});break;
    case 'ermine':for(var j=0;j<3;j++)for(var i=0;i<3;i++)spot(19+31*i,17+31*j,1,0,function(){
      path('M0 -4L-7 10L-2 8L0 13L3 8L7 10Z',ink);disk(0,-9,2,ink);disk(-5,-5,2,ink);disk(5,-5,2,ink);});break;
    case 'kongo':path('M0 0L100 100',ink,25);spot(50,50,1,tau/8,function(){rect(-10,-3,20,6,w);rect(-3,-10,6,20,w);});break;
    case 'tamga':path('M16 62V35H84V62M50 35V77M32 77H68',ink,8);break;
    case 'triskel':turn(3,50,50,0,function(){path('M0 0L-9 -24L12 -34L14 -41',ink,9);});disk(50,50,11,a);break;
    case 'belt':rect(0,48,100,5,ink);[14,31,69,86].forEach(function(x){rect(x-6,42,12,16,ink);});
      path('M50 25L38 55H47V70H53V55H62Z',ink);break;
    case 'rings':[[50,29],[32,61],[68,61]].forEach(function(p){ring(p[0],p[1],14,ink,5);});break;
    case 'seven':star(50,50,35,7,ink,.55);ring(50,50,41,ink,2);break;
    case 'sun':case 'sunfield':star(50,50,field.length>1?16:37,16,ink,.57);break;
    case 'rays':case 'zodiac':case 'lotus':
      var n=symbol==='rays'?8:12;turn(n,50,50,9,function(){petal(ink);});
      disk(50,50,17,palette[field]);if(symbol==='zodiac')path('M50 32L42 57H58ZM39 59H61V63H39Z',ink);
      else star(50,50,13,n,ink,.72);break;
    case 'lionSun':case 'persia':
      star(62,37,24,16,ink,.63);seal('lion',ink,46,57,49);break;
    case 'brazil':poly([[5,50],[50,10],[95,50],[50,90]],ink);shield(50,52,green,a);seal('crown',red,50,30,15);break;
    case 'peacock':turn(14,50,48,27,function(){disk(0,0,9,ink);disk(0,0,5,a);disk(0,0,3,b);});
      path('M47 76Q37 56 50 49Q63 44 48 30L58 29Q70 48 56 58L61 76Z',b);disk(51,29,6,b);break;
    case 'horns':[-1,1].forEach(function(sign){spot(50,54,1,0,function(){g.scale(sign,1);path('M0 16Q29 9 24 -13L12 -9Q15 6 0 16',ink);disk(17,-14,6,green);disk(24,-16,4,red);});});rect(47,31,6,34,k);break;
    case 'volcano':case 'andes':var y=symbol==='andes'?59:50;
      if(symbol==='volcano')path('M50 30L29 65H71Z',a,2.5);
      for(var j=-2;j<=2;j++)spot(50+j*6,y+8,1,0,function(){path('M-8 0L0 -13L8 0Z',ink);});disk(50,y-8,4,a);break;
    case 'quetzal':path('M42 44H59V64H42Z',a);path('M36 71Q63 62 45 47Q37 26 62 34L52 39Q63 67 36 71Z',ink);disk(53,37,5,ink);break;
    case 'haiti':rect(28,32,44,36,w);rect(48,42,4,19,ink);turn(6,50,43,0,function(){path('M0 0Q6 -13 12 -3Z',ink);});break;
    case 'checker':
      for(var j=0;j<8;j++)for(var i=0;i<8;i++)if((i+j)%2)rect(i*12.5,j*12.5,12.6,12.6,ink);
      path('M0 0H100V16H68L50 33L32 16H0Z',red);break;
    case 'malta':turn(4,50,50,0,function(){path('M0 0L-17 -36L0 -23L17 -36Z',ink);});break;
    case 'ivory':[-1,1].forEach(function(i){spot(50,50,1,0,function(){g.scale(i,1);path('M-4 -33Q-54 27 26 36Q-32 20 11 -24Z',ink);});});break;
    case 'triangleFlag':path('M9 10L94 50L9 90Z',ink);break;
    case 'sahel':path('M13 79V39L28 34V42H38L45 17H55L62 42H72V34L87 39V79ZM45 79V61Q50 52 55 61V79Z',ink);
      for(var j=0;j<5;j++)rect(32,35+j*7,36,2,ink);break;
    case 'cup':path('M17 25H83Q79 54 54 58V69H69V77H31V69H46V58Q21 54 17 25Z',ink);break;
    case 'junk':case 'dhow':sail(50,68,46,ink);
      if(symbol==='junk')for(var j=0;j<5;j++)rect(24,30+j*7,55,1.6,palette[field]);break;
    case 'tree':
      path('M37 84Q52 76 47 49L27 30L48 42L50 20L54 44L73 32L54 53Q52 79 66 84Z',ink);
      [[28,32],[48,21],[70,31],[24,49],[75,48]].forEach(function(p){disk(p[0],p[1],12,ink);ring(p[0],p[1],8,palette[field],1.7);});break;
    case 'quill':case 'tiles':case 'pottery':case 'chevron':
      for(var j=0;j<3;j++)for(var i=0;i<4;i++){
        var x=18+i*21,y=27+j*23;
        if(symbol==='quill'||symbol==='tiles'){star(x,y,12,symbol==='quill'?4:8,ink,.64);diamond(x,y,5,palette[field]);}
        else spot(x,y,1,0,function(){path('M-10 5L0 -6L10 5',ink,4);if(symbol==='pottery')rect(-9,9,18,2,ink);});
      }break;
    case 'coin':case 'coinStar':
      var lettersOfCoin=mark.split(':')[1];disk(50,50,37,ink);ring(50,50,33,palette[field],2);ring(50,50,30,palette[field],1);
      if(lettersOfCoin){
        rect(42,42,16,16,palette[field]);
        [[50,30],[50,70],[70,50],[30,50]].forEach(function(p,i){letters(lettersOfCoin[i],p[0],p[1],14,palette[field]);});
      }else if(symbol==='coinStar')star(50,50,25,8,palette[field],.6);
      else {turn(20,50,50,24,function(){disk(0,0,1.55,palette[field]);});ring(50,50,18,palette[field],2);}
      break;
    case 'octagon':case 'drum':case 'gorget':case 'frankfurt':case 'powhatan':
      var n={octagon:8,drum:14,gorget:4,frankfurt:6,powhatan:34}[symbol];
      if(symbol==='powhatan'){turn(34,50,50,36,function(){ring(0,0,2.4,ink,1.2);});
        disk(50,32,6,ink);path('M50 42V59M34 41L50 47L66 41M40 71L50 58L60 71',ink,5);break;}
      if(symbol==='octagon'){star(50,50,38,8,ink,.92);star(50,50,30,8,palette[field],.92);}
      else ring(50,50,35,ink,6);
      ring(50,50,12,ink,5);turn(n,50,50,23,function(){rect(-2,-12,4,23,ink);});break;
    case 'fort':case 'wall':case 'gate':case 'mudwall':case 'palace':case 'towers':case 'tower':case 'tier':case 'temple':case 'khmer':
      if(symbol==='towers'){
        seal('eagle',k,50,25,34);star(19,23,10,8,a);moon(81,23,17,w);
        for(var i=0;i<7;i++)rect(i<4?14+i*21:24+(i-4)*21,i<4?74:54,10,15,ink);
      }else if(symbol==='tower'||symbol==='tier'||symbol==='temple'||symbol==='palace'){
        var n=symbol==='palace'?5:symbol==='temple'?2:3;
        for(var j=0;j<n;j++)spot(50,76-j*57/n,1-j*.1,0,function(){
          rect(-20,-9,40,14,ink);rect(-6,-8,12,12,palette[field]);path('M-34 -14Q-14 -13 0 -26Q14 -13 34 -14L27 -8H-27Z',ink);
        });
      }else if(symbol==='khmer'){
        for(var j=-2;j<=2;j++)spot(50+j*16,76,1-Math.abs(j)*.16,0,function(){path('M-10 0V-25H-7V-42H-5L0 -65L5 -42H7V-25H10V0Z',ink);});
        rect(9,77,82,6,ink);
      }else{
        if(symbol==='mudwall')path('M12 81L27 47H32V36H41L46 15H54L59 36H68V47H73L88 81Z',ink);
        else{rect(15,35,70,42,ink);blocks(7,ink);rect(13,24,15,54,ink);rect(72,24,15,54,ink);
          if(symbol==='gate')path('M17 27L50 10L83 27Z',ink);
          if(symbol==='fort'){rect(38,15,24,42,ink);rect(34,13,32,8,ink);}}
        path('M40 79V58Q50 36 60 58V79Z',palette[field]);}
      break;
    case 'pyramid':case 'mound':
      for(var j=0;j<5;j++)rect(12+j*6,73-j*8,76-j*12,8,ink);rect(39,23,22,18,ink);
      if(symbol==='mound')path('M32 23L50 10L68 23Z',ink);else rect(46,38,8,43,palette[field]);break;
    case 'dome':case 'chapel':case 'pillar':case 'minaret':case 'stupa':
      if(symbol==='pillar'||symbol==='minaret'){
        path('M31 82L39 20H61L69 82Z',ink);rect(26,80,48,6,ink);rect(35,16,30,6,ink);
        if(symbol==='minaret')for(var j=0;j<5;j++)rect(39-j,31+9*j,22+j*2,3,palette[field]);
      }else if(symbol==='stupa'){path('M15 77H85V70H76V62H70Q56 55 55 31H45Q44 55 30 62H24V70H15ZM50 9L44 30H56Z',ink);}
      else{path('M26 44Q25 22 50 14Q75 22 74 44ZM20 48H80V80H20Z',ink);rect(47,7,6,13,ink);
        if(symbol==='chapel')rect(39,11,22,4,ink);else{rect(13,26,6,54,ink);rect(81,26,6,54,ink);}
        path('M40 81V62L50 54L60 62V81Z',palette[field]);}break;
    case 'bastion':path('M19 16L40 25H60L81 16L72 39V61L85 84L61 75H39L15 84L28 61V39Z',ink,6);rect(40,40,20,20,ink);break;
    case 'wetu':case 'longhouse':path('M10 78V57Q10 23 40 23H60Q90 23 90 57V78Z',ink);
      path('M41 78V52Q50 40 59 52V78Z',palette[field]);if(symbol==='longhouse')path('M20 78V43L34 25M80 78V43L66 25',palette[field],3);break;
    case 'irrigation':case 'four':case 'isthmus':case 'hills':case 'cistern':
      if(symbol==='isthmus')path('M0 22Q33 0 50 52Q66 77 100 36V68Q60 100 37 64Q29 31 0 46Z',ink);
      else if(symbol==='four'){ring(50,50,38,ink,5);turn(4,50,50,18,function(){rect(-3,-22,6,25,ink);rect(-10,-22,20,6,ink);});}
      else if(symbol==='hills')path('M8 79L33 24L48 58L64 14L92 79Z',ink);
      else if(symbol==='cistern')path('M7 20H22V34H37V48H53V62H68V76H95M15 84H88M18 60H36',ink,6);
      else path('M48 7Q24 37 51 52Q72 65 50 91M42 45L10 69M60 65L88 35',ink,7);break;
    case 'stone':path('M22 79L24 31L39 14L63 18L76 41L73 79Z',ink);for(var j=0;j<5;j++)rect(36,34+j*7,26,2,palette[field]);break;
    case 'whale':path('M8 47Q19 23 57 45Q79 58 75 34L63 24L79 27L95 16L88 37Q92 79 35 72Q6 73 8 47Z',ink);disk(23,49,3,palette[field]);break;
    case 'canoe':case 'raft':path('M7 47Q43 62 93 47L76 68H26Z',ink);for(var j=0;j<4;j++){var x=28+j*14;
      if(symbol==='raft'){disk(x,34,4,ink);rect(x-3,39,6,21,ink);}else spot(x,52,1,.55,function(){rect(-2,-24,4,43,ink);rect(-4,15,8,15,ink);});}break;
    case 'bison':case 'aurochs':case 'antelope':
      path('M24 38Q50 24 76 38L67 56L59 80H41L33 56Z',ink);
      if(symbol==='antelope')path('M34 47Q7 20 39 8M66 47Q93 20 61 8',ink,6);
      else path('M39 42Q11 43 10 18Q19 32 41 33ZM61 42Q89 43 90 18Q81 32 59 33Z',ink);
      disk(39,50,3,palette[field]);disk(61,50,3,palette[field]);
      if(symbol==='aurochs'){star(50,19,10,6,a);moon(82,70,18,a);seal('rose',a,18,70,13);}break;
    case 'boar':path('M17 56Q19 32 41 35L59 41L70 36L66 57L55 59L53 77H46L44 61H29L25 77H18Z',ink);
      path('M80 14L75 59H85ZM69 59H91V63H82V80H78V63H69Z',ink);star(26,21,10,12,ink);moon(53,21,19,ink);break;
    case 'owl':case 'mask':case 'head':
      path('M20 14L38 22H62L80 14L75 63L50 86L25 63Z',ink);
      [36,64].forEach(function(x){disk(x,44,12,palette[field]);disk(x,44,5,ink);});
      if(symbol==='head')for(var i=0;i<8;i++)rect(29+i*6,23,2,9,palette[field]);
      if(symbol==='mask')rect(40,64,20,4,palette[field]);else path('M45 54L55 54L50 65Z',palette[field]);break;
    case 'elephant':
      path('M15 53Q8 15 52 26Q77 14 81 38L87 61Q92 70 96 56Q95 82 79 72L73 52H65V78H53V59H33V78H22V56L15 69Z',ink);
      disk(72,35,2.5,palette[field]);path('M67 48Q80 51 86 45Q78 56 68 53Z',a);path('M60 32Q43 46 62 52',palette[field],2);break;
    case 'goose':path('M8 46Q22 52 48 49Q78 46 60 30Q46 13 70 14L92 26L71 25Q89 56 63 68Q28 85 8 46Z',ink);path('M22 55Q38 70 51 56',palette[field],3);break;
    case 'rider':path('M15 55L29 42L52 43L66 24L86 37L78 44L70 41L61 58L79 68M26 52L19 74M39 53L32 76M55 54L64 76M20 49L9 62',ink,7);
      disk(43,22,7,ink);rect(37,30,13,19,ink);path('M43 35L56 25L65 7',ink,4);break;
    case 'tiger':for(var j=0;j<5;j++)for(var t=0;t<2;t++)spot(50,15+17*j+5*t,1,0,function(){g.scale(t?-1:1,1);path('M-47 -5Q-33 8 3 -3Q-26 16 -47 5Z',ink);});break;
    case 'tails':rect(47,12,6,79,ink);rect(16,28,68,4,ink);star(50,17,10,5,ink);
      for(var j=0;j<9;j++)spot(18+j*8,32,1,0,function(){path('M0 0Q-6 16 1 42Q7 12 0 0',ink);});break;
    case 'fur':path('M32 12L50 22L68 12L86 28L70 39V61L86 72L68 88L50 78L32 88L14 72L30 61V39L14 28Z',ink);break;
    case 'lute':spot(51,52,1,.72,function(){disk(0,18,18,ink);rect(-3,-43,6,53,ink);disk(0,18,6,palette[field]);rect(-9,-40,18,4,ink);});break;
    case 'shield':path('M50 8Q92 39 63 85L50 94L37 85Q8 39 50 8Z',ink);path('M50 14V87M34 39L50 65L66 39',palette[field],3);break;
    case 'book':path('M12 22Q36 18 49 29V82Q33 72 12 77ZM88 22Q64 18 51 29V82Q67 72 88 77Z',ink);
      [31,69].forEach(function(x){star(x,48,13,8,palette[field],.72);});break;
    case 'lamp':case 'swords':case 'zulfiqar':
      if(symbol==='zulfiqar'){path('M47 19H53V49L68 77L50 59L32 77L47 49ZM32 29H68V34H32Z',ink);star(50,76,10,6,ink,.56);}
      else{[-1,1].forEach(function(i){spot(50,50,1,i*.77,function(){path('M-3 40V22H-12V17H-3V-32L0 -44L3 -32V17H12V22H3V40Z',ink);});});
        if(symbol==='lamp'){path('M37 28H63Q50 44 37 28M50 23Q41 16 52 8Q60 17 50 23',ink);}else{disk(50,50,16,ink);ring(50,50,11,palette[field],2);}}break;
    case 'cossack':disk(46,25,9,ink);path('M39 36H55L61 68H31ZM44 54L78 21L83 24L51 67ZM39 65L18 86L48 67Z',ink);rect(36,66,7,17,ink);rect(50,66,7,17,ink);break;
    case 'parasol':path('M16 38Q50 -7 84 38ZM47 39H53V63H47ZM16 64H84L65 78H35Z',ink);rect(11,60,78,5,ink);break;
    case 'flames':disk(50,28,16,ink);rect(14,71,72,9,ink);for(var j=0;j<5;j++)spot(23+j*14,72,1,0,function(){path('M-5 0Q-12 -12 2 -24Q0 -15 5 -8L5 0Z',ink);});break;
    case 'beads':case 'pearls':case 'nuggets':
      if(symbol==='nuggets'){[[28,60],[50,32],[72,60]].forEach(function(p){star(p[0],p[1],16,6,ink,.85);});}
      else turn(12,50,50,30,function(){disk(0,0,7,ink);disk(-1,-2,2,w);});break;
    case 'clove':case 'feather':
      for(var j=-2;j<=2;j++)spot(50,76,1,j*.31,function(){rect(-1.8,-45,3.6,50,ink);if(symbol==='clove')disk(0,-48,7,ink);else{g.translate(0,-30);petal(ink);}});break;
    case 'knot':spot(50,50,.85,tau/8,function(){path('M-30 -30H15V30H-15V-15H30V15H-30ZM-15 -15V-30M15 15V30',ink,6);});break;
    case 'cannon':path('M10 47L82 23L88 42L18 62Z',ink);ring(38,65,18,ink,5);turn(6,38,65,9,function(){rect(-1.4,-9,2.8,18,ink);});break;
    case 'dragon':case 'doubleeagle':case 'keys':case 'serpent':case 'eagle':case 'lion':case 'crown':case 'medici':case 'lily':case 'castle':
      seal(symbol,ink,50,50,field.length>1?48:62);break;
    default:throw new Error('돛 표장 미등록 '+symbol);
    }
    g.restore();
  };
})(window.G=window.G||{});
