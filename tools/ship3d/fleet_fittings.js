/* 블렌더에서 만든 공용 부품을 선종별 갑판·외판에 맞춘다. 고정물은 선체와 함께 재질별로 묶는다. */
(function(root){'use strict';
  function geometry(T,data){
    var g=new T.BufferGeometry(),p=data[0],uv=[];
    for(var i=0;i<p.length;i+=3)uv.push(.5+p[i]/16,.5+(p[i+2]+p[i+1]*.35)/12);
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(data[1]);g.computeVertexNormals();
    return g;
  }
  root.FleetFittings={
    blade:function(T){return geometry(T,root.Fittings.blade.sweep);},
    prepare:function(ship,T,p,c){
      var s=ship.s,h=ship.h,M=ship.M,C=ship.C,build=ship.buildHull,entry=c.byType[s.id],cache={};
      if(!entry)throw new Error('선박 부품 배치 누락 '+s.id);
      var materials={dark:M.dark,wood:M.mid,pine:M.deckc,cord:C.rope,metal:C.iron,brass:C.brass,
        glass:C.glass,paint:ship.bandPaint,straw:C.thatch,light:C.brassHi||C.brass};
      var size=Math.min(1.32,Math.max(.58,s.W/40)),items=ship.fittingParts=[];
      function tint(m,rgb){m.color.multiply(new T.Color().fromArray(rgb));}
      tint(M.hull,c.timber);tint(M.deck,c.floor);tint(M.inner,c.timber);
      function add(g,geo,mat,x,y,z){
        var part=new T.Mesh(geo,mat);part.position.set(x,y,z);part.castShadow=part.receiveShadow=true;g.add(part);return part;
      }
      function place(g,name,x,y,z,sx,sy,sz,angle){
        var parts=root.Fittings[name];
        items.push(name);
        Object.keys(parts).forEach(function(role){
          var key=name+'.'+role,geo=cache[key]||(cache[key]=geometry(T,parts[role]));
          var part=add(g,geo,materials[role],x,y,z);
          part.scale.set(sx,sy||sx,sz||sx);part.rotation.y=angle||0;part.userData.craftRole=name;
        });
      }
      function bar(g,a,b,r,material){
        var d=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a));
        var rod=add(g,cache.rod||(cache.rod=new T.CylinderGeometry(1,1,1,6)),material,
          (a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
        rod.scale.set(r,d.length(),r);rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
      }
      function edge(u,v,side,pad){
        var y=h.sheer(u)*v;
        return [h.X(u,y),y,side*(h.half(u,y)+pad)];
      }
      function trim(g,side){
        // 선체에서 떠 보이지 않게 흘수와 뱃전의 굽은 정도를 양쪽에서 따로 잰다.
        var r=c.seamSize*size;
        [.17,.43,.76,.967].forEach(function(v,k){
          var last=edge(.026,v,side,r*.3),material=k===3?M.deckc:k===2?ship.bandPaint:M.dark;
          for(var i=1;i<=32;i++){
            var b=edge(.026+.948*i/32,v,side,r*.3);
            bar(g,last,b,k===2?r*1.9:k===3?r*1.35:r,material);last=b;
          }
        });
        var count=Math.ceil(s.L/9);
        for(var j=1;j<count;j++){
          var u=.04+j/count*.92,a=edge(u,.76,side,r*1.74),b=edge(u,.76,side,r*2.35);
          if(p.family==='dhow')a=edge(u-.008,.68,side,r*1.4);
          bar(g,a,b,c.pinSize*size,p.family==='dhow'?C.rope:C.brass);
        }
        if(p.family==='junk'||p.family==='japanese'&&s.id!=='bezaisen'){
          var shield=p.family==='japanese',n=shield?3:5;
          for(var i=0;i<n;i++){
            var u=.5+(i-(n-1)/2)*.061,a=edge(u,.79,side,r*2),b=edge(u+.005,.79,side,r*2);
            place(g,shield?'shield':'inlay',a[0],a[1],a[2],s.L*.053/7,h.H*.18/5,size*.82,-Math.atan2(b[2]-a[2],b[0]-a[0]));
          }
        }
      }
      function deck(x){return ship.fittingDeck(h.U(x,h.H));}
      function load(g){
        var name=entry[0],u=entry[1],x=h.X(u,h.H),z=entry[2]*h.half(u,h.H),y=deck(x);
        if(s.id==='jounseon'){
          // 두 선창과 선미 초가의 누름줄·창살.
          var mid=deck(0)+2.78,cx=-s.L*.32,cy=deck(cx),hh=h.H*.45,w=s.W*.24;
          [-1,1].forEach(function(side){
            var xx=s.L*.102*side;
            place(g,name,xx,mid,0,s.L*.192/16,1.36,s.W*.60/12);
            for(var j=-2;j<=2;j++){
              var bx=cx+s.L*j*.038;
              bar(g,[bx,cy+hh+Math.min(w*.5,2.2+hh*.55)+.35,0],[bx,cy+hh-.88,side*(w+2.65)],.25,C.rope);
            }
            for(var k=-3;k<=3;k++){
              var px=cx+k*1.75;bar(g,[px,cy+.8,side*(w+.28)],[px,cy+hh-.3,side*(w+.28)],.23,M.dark);
            }
            for(var i=-1;i<=1;i++){
              var zz=side*s.W*.308,bx=xx+i*s.L*.09;
              bar(g,[bx,mid+2.15,zz],[bx,deck(bx),zz*1.055],.24,C.rope);
            }
          });
          ship.rigObstacles.push({x0:-s.L*.21,x1:s.L*.21,top:mid+5.7});
        }else if(s.hull==='raft'){
          place(g,name,-s.L*.035,ship.raftDeck,-s.W*.29,size*.78);
          place(g,'coil',s.L*.26,ship.raftDeck,s.W*.29,size);
        }else if(name!=='bind'){
          var scale=size*(name==='reed'||name==='grain'?.84:1);
          place(g,name,x,y-.09,z,scale);
          if(ship.rigObstacles){
            var heights={wind:5.2,bitts:3.6,crate:4.7,reed:4.2,grain:4.2,hatch:1.9,coil:.7};
            ship.rigObstacles.push({x0:x-8*scale,x1:x+8*scale,top:y+heights[name]*scale});
          }
        }
        if(p.family==='west'&&['gallery','castle','galleon'].indexOf(p.kit)>=0){
          var xx=h.X(.089,h.H);
          [-1,1].forEach(function(side){place(g,'lamp',xx,deck(xx)-.2,side*h.half(.089,h.H)*.68,size*.92);});
        }
      }
      ship.buildHull=function(){
        var g=build.apply(this,arguments);
        if(s.hull!=='raft'){trim(g,-1);trim(g,1);}
        load(g);
        s.masts.forEach(function(mx,i){
          var tripod=s.hull==='raft'||s.hull==='outrigger',r=Math.max(.65,s.W*.024)*(s.sails[i]==='lat'?.75:1);
          if(tripod)place(g,'bind',mx,s.H+s.heights[i]-2,0,.75);
          else place(g,'bind',mx,ship.turtleRoofTop||deck(mx),0,r*1.1,1.08*size,r*1.1);
        });
        return g;
      };
    }
  };
})(window);
