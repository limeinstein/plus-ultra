/* 발견한 자연 지형의 골짜기·능선·물가에서 보이는 바람과 물안개. */
(function (G) {
  'use strict';
  var air=G.NatureWeather={}, profiles=Object.create(null), textures=Object.create(null);
  var tau=Math.PI*2;
  Object.keys(G.LANDSCAPE_AIR).forEach(function(kind){
    G.LANDSCAPE_AIR[kind].split(' ').forEach(function(id){
      var seed=G.U.strHash(id)>>>0;
      profiles[id]={kind:kind,phase:seed/4294967296,wind:seed%3===0?-1:1};
    });
  });
  air.profile=function(d){return d&&profiles[d.id];};
  function fraction(n){return n-Math.floor(n);}
  function texture(kind,look){
    if(textures[kind])return textures[kind];
    var tile=document.createElement('canvas');tile.width=192;tile.height=64;
    var ctx=tile.getContext('2d'),img=ctx.createImageData(tile.width,tile.height);
    for(var y=0;y<tile.height;y++)for(var x=0;x<tile.width;x++){
      var u=x/(tile.width-1),v=y/(tile.height-1);
      var broad=G.Geo.vnoise(u*8+2,v*3),grain=G.Geo.vnoise(u*26,v*7+4);
      var ridge=v-.50-.17*Math.sin(u*7+broad*3);
      var fall=Math.max(0,1-ridge*ridge*5.2);
      var density=Math.pow(Math.sin(Math.PI*u)*Math.sin(Math.PI*v),1.15)*fall*
        G.U.smooth(.21,.78,broad*.68+grain*.32);
      var i=(y*tile.width+x)*4;
      img.data[i]=look.color[0];img.data[i+1]=look.color[1];img.data[i+2]=look.color[2];img.data[i+3]=255*density;
    }
    ctx.putImageData(img,0,0);textures[kind]=tile;return tile;
  }
  // 남반구와 북반구의 겨울을 여섯 달 어긋나게 잡고, 젖은 모래에서는 먼지가 일어나지 않는다.
  function weather(p,d,month,level,snowing){
    var kind=p.kind,weight=1;
    var winter=G.FX.natureAir.season[(month-1+(d.lat<0?6:0))%12];
    if(kind==='winterPeak'||kind==='winterLake'){
      weight=snowing?1:winter*(kind==='winterLake'?.56:1);
      kind=kind==='winterLake'?'lakeSnow':'snow';
    }else if(kind==='duneLagoon'||kind==='salt'){
      weight=kind==='salt'?(month<=3||month===12?.08:.67):(month<=5?.14:.70);
      kind='sand';
    }
    if(kind==='sand'&&level)weight=0;
    if(kind==='snow'||kind==='lakeSnow')weight*=snowing?1+level*.18:level?.46:1;
    if(kind==='mist'||kind==='lakeMist')weight*=1+Math.min(level,2)*.10;
    return {kind:kind,weight:weight};
  }
  function banks(ctx,kind,look,p,w,h,time,alpha){
    var cloud=texture(kind,look);
    var lifting=kind==='spray'||kind==='steam', sweep=kind==='sand'||kind==='snow'||kind==='lakeSnow';
    for(var i=0;i<3;i++){
      var t=fraction(time/look.seconds*(1+i*.17)+p.phase+i/3);
      var life=Math.sin(Math.PI*t),lane=i-1;
      var xx=w*(.5+lane*(sweep?.17:.21)+p.wind*(t-.5)*look.drift*(sweep?2.2:1));
      var yy=h*(look.level+lane*(sweep?.045:.09)-(lifting?t*look.height:.028*Math.sin(t*tau+lane)));
      if(kind==='tableCloud')yy+=h*.22*t*t;
      var wide=w*look.span*(lifting?.52+t*.36:.62+.19*life);
      var high=h*look.height*(lifting?.57+t*.92:.78+.37*life);
      ctx.globalAlpha=alpha*look.alpha*life*life;
      ctx.drawImage(cloud,xx-wide/2,yy-high/2,wide,high);
    }
  }
  function grains(ctx,kind,look,p,w,h,time,alpha){
    var fx=G.FX.natureAir,snow=kind!=='sand',count=fx.particles[kind];
    ctx.fillStyle=snow?'#eef7fc':'#e2bf81';
    // 낱알은 자취의 양 끝에서 투명해져 주기가 넘어가도 갑자기 나타나지 않는다.
    for(var i=0;i<count;i++){
      var seed=fraction(p.phase+i*.61803398875),row=fraction(i*.754877666+p.phase);
      var phase=fraction(time/look.seconds*(.66+seed*.7)+seed*13);
      var xx=w*(.5+p.wind*((phase-.5)*(.54+row*.49)+(seed-.5)*.22));
      var yy=h*(look.level+(row-.5)*(snow?.38:.19)+(snow?.12:.032)*Math.sin(phase*tau+seed*7));
      var radius=Math.min(1.6,Math.max(.38,w*(.0027+row*.002)));
      ctx.globalAlpha=alpha*(snow?fx.snowOpacity:fx.grainOpacity)*Math.sin(Math.PI*phase)*(.28+.64*seed);
      ctx.beginPath();ctx.ellipse(xx,yy,radius*(snow?1.4:1.78),radius*(snow?.72:.49),p.wind*(snow?-.25:-.08),0,tau);ctx.fill();
    }
  }
  air.draw=function(ctx,d,x,y,view,zoom,time){
    var p=air.profile(d),fx=G.FX.natureAir;
    if(!p||p.kind==='karstMist'||view.marker||view.hidden||zoom<=fx.minZoom)return;
    var m=view.metrics,fade=G.U.smooth(fx.fadeWidth[0],fx.fadeWidth[1],m.width)*G.U.smooth(fx.minZoom,fx.fullZoom,zoom);
    if(!fade)return;
    var s=G.Game.state,where=s&&s.loc&&s.loc.mode==='land'?'land':'sea',rain=G.Rain;
    var active=weather(p,d,s&&s.date?s.date.m:5,rain?rain.level(where):0,rain&&rain.snowing(where));
    var kind=active.kind,look=fx.bands[kind];
    if(!look||!active.weight)return;
    if(s&&s.date&&G.R){
      var dateKey=s.date.y*372+s.date.m*31+s.date.d;
      if(p.lastDate!==dateKey){
        var wind=G.R.wind(d.lon,d.lat,s.date,0);
        var speed=.78+wind.spd*.49;
        p.timeShift=(p.timeShift||0)+time*((p.speed||speed)-speed);
        p.lastDate=dateKey;p.wind=Math.cos(wind.dir);p.speed=speed;
      }
      time=time*p.speed+p.timeShift;
    }
    if((d.mirage50||d.alwaysMirage)&&G.Disc.mirageNow(d)&&G.Mirage)fade*=G.Mirage.mapAlpha(d);
    var alpha=ctx.globalAlpha*fade*active.weight;
    if(alpha<.01)return;
    ctx.save();ctx.translate(x+m.left,y+m.top);
    banks(ctx,kind,look,p,m.width,m.height,time,alpha);
    if(fx.particles[kind])grains(ctx,kind,look,p,m.width,m.height,time,Math.min(1,alpha));
    ctx.restore();
  };
})(window.G=window.G||{});
