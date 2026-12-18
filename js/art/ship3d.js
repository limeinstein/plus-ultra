/* 항해 선박의 실시간 3D. 한 그래픽 장치에서 보이는 선종을 재사용한다. */
(function(G){
  'use strict';
  var P=G.Ship3D={},rt=null,failure=null,failedTypes={},warmTarget=null;
  function cfg(){return G.FX.ship3d;}
  function clamp(x,a,b){return Math.max(a,Math.min(b,x));}
  function release(root,keptTextures){
    var gs=new Set(),ms=new Set(),ts=new Set();
    root.traverse(function(o){if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);});
    ms.forEach(function(m){Object.keys(m).forEach(function(k){if(m[k]&&m[k].isTexture)ts.add(m[k]);});});
    gs.forEach(function(g){g.dispose();});ts.forEach(function(t){if(!keptTextures||!keptTextures.has(t))t.dispose();});ms.forEach(function(m){m.dispose();});
  }
  function batch(root,T){
    root.updateMatrixWorld(true);var bins={},result=new T.Group(),im=new T.Matrix4(),world=new T.Matrix4(),originals=new Set();
    // 여러 번 쓰는 난간·밧줄 조각까지 복제하지 않고 합칠 크기를 먼저 센다.
    root.traverse(function(o){
      if(!o.isMesh)return;
      var g=o.geometry,n=o.isInstancedMesh?o.count:1;
      originals.add(g);if(!n)return;
      var key=o.material.uuid,b=bins[key]||(bins[key]={mat:o.material,parts:[],n:0,indices:0,indexed:false});
      b.parts.push(o);b.n+=g.attributes.position.count*n;
      b.indices+=(g.index?g.index.count:g.attributes.position.count)*n;
      if(g.index)b.indexed=true;
    });
    var point=new T.Vector3(),normalMatrix=new T.Matrix3();
    Object.keys(bins).forEach(function(key){
      var b=bins[key],g=new T.BufferGeometry(),base=0,at=0;
      var pos=new Float32Array(b.n*3),norm=new Float32Array(b.n*3),uv=new Float32Array(b.n*2);
      var Index=b.n>65535?Uint32Array:Uint16Array,indices=b.indexed?new Index(b.indices):null;
      b.parts.forEach(function(o){
        var p=o.geometry,a=p.attributes,n=a.position.count,idx=p.index&&p.index.array;
        var count=o.isInstancedMesh?o.count:1;
        for(var i=0;i<count;i++){
          if(o.isInstancedMesh){o.getMatrixAt(i,im);world.multiplyMatrices(o.matrixWorld,im);}else world.copy(o.matrixWorld);
          // BufferGeometry.applyMatrix4와 같은 좌표·법선 변환을 최종 배열에 바로 쓴다.
          if(a.normal)normalMatrix.getNormalMatrix(world);
          for(var j=0;j<n;j++){
            point.fromBufferAttribute(a.position,j).applyMatrix4(world).toArray(pos,(base+j)*3);
            if(a.normal)point.fromBufferAttribute(a.normal,j).applyNormalMatrix(normalMatrix).toArray(norm,(base+j)*3);
          }
          if(a.uv)uv.set(a.uv.array,base*2);
          if(indices)for(var k=0;k<(idx?idx.length:n);k++)indices[at++]=base+(idx?idx[k]:k);
          base+=n;
        }
      });
      g.setAttribute('position',new T.BufferAttribute(pos,3));
      g.setAttribute('normal',new T.BufferAttribute(norm,3));
      g.setAttribute('uv',new T.BufferAttribute(uv,2));
      if(indices)g.setIndex(new T.BufferAttribute(indices,1));
      g.computeBoundingSphere();var m=new T.Mesh(g,b.mat);m.castShadow=m.receiveShadow=true;result.add(m);
    });originals.forEach(function(g){g.dispose();});return result;
  }
  function setup(){
    if(rt)return rt;if(failure||!G.Three||!G.ShipModels)return null;
    var T=G.Three,c=cfg(),seaLight=G.FX.voyageLighting,renderer;
    try{
      var canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
      if(!gl){failure='WebGL2를 사용할 수 없습니다';return null;}
      renderer=new T.WebGLRenderer({canvas:canvas,context:gl,alpha:true,antialias:true});renderer.setPixelRatio(1);renderer.setSize(c.minBuffer,c.minBuffer,false);
      renderer.setClearColor(0,0);if(c.checkShaderErrors===false)renderer.debug.checkShaderErrors=false;renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=c.exposure;
      renderer.shadowMap.enabled=c.shadows;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
      var scene=new T.Scene(),theta=Math.asin(c.elevation),camera=new T.OrthographicCamera(-128,128,164,-92,1,4000);
      camera.position.set(0,Math.sin(theta)*1000,Math.cos(theta)*1000);camera.lookAt(0,0,0);
      var hemi=new T.HemisphereLight(0xddeaff,0x594532,c.skyLight);scene.add(hemi);
      var sun=new T.DirectionalLight(0xffecd1,c.sunLight);sun.position.set(-180,300,220);sun.castShadow=c.shadows;
      sun.shadow.mapSize.set(c.shadowSize,c.shadowSize);Object.assign(sun.shadow.camera,{left:-220,right:220,top:220,bottom:-180,near:10,far:800});sun.shadow.bias=-.0005;sun.shadow.normalBias=.25;scene.add(sun);scene.add(sun.target);
      var rim=new T.DirectionalLight(0xb7d8ff,c.rimLight);rim.position.set(220,100,-180);scene.add(rim);
      // 투명한 수면에 그림자만 남겨, 바다 셰이더의 물결 위에 배와 함께 합성한다.
      var waterShadow=new T.Mesh(new T.PlaneGeometry(seaLight.shadowPlaneSize,seaLight.shadowPlaneSize),
        new T.ShadowMaterial({color:'rgb('+seaLight.contactColor+')',depthWrite:false,toneMapped:false}));
      waterShadow.material.color.convertSRGBToLinear();
      waterShadow.rotation.x=-Math.PI/2;waterShadow.position.y=-c.waterline;
      waterShadow.receiveShadow=true;waterShadow.renderOrder=-1;waterShadow.visible=false;scene.add(waterShadow);
      var yaw=new T.Group(),body=new T.Group();yaw.scale.y=.92/Math.cos(theta);yaw.add(body);scene.add(yaw);
      var state=rt={renderer:renderer,scene:scene,camera:camera,yaw:yaw,body:body,sun:sun,hemi:hemi,rim:rim,waterShadow:waterShadow,type:null,
        lost:false,buffer:c.minBuffer,frames:0,switches:0,builds:0,models:{},frame:0,inFrame:false,drawn:0,tint:new T.Color(),stats:{}};
      canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();state.lost=true;});
      canvas.addEventListener('webglcontextrestored',function(){state.lost=false;});return rt;
    }catch(e){failure=e.message;if(renderer)renderer.dispose();return null;}
  }
  function dropModel(r,id){
    var m=r.models[id];if(!m)return;
    // 정크·일본선 등의 지붕 지도는 다른 선종도 쓴다. 남아 있는 모형의 지도를 해제하지 않는다.
    var kept=new Set();Object.keys(r.models).forEach(function(other){if(other===id)return;r.models[other].body.traverse(function(o){if(o.material)Object.keys(o.material).forEach(function(k){var t=o.material[k];if(t&&t.isTexture)kept.add(t);});});});
    r.yaw.remove(m.body);release(m.body,kept);m.body.clear();delete r.models[id];
    if(r.modelKey===id){r.type=null;r.modelKey=null;r.ship=r.rig=r.flag=null;}
  }
  function trimModels(r,keep){
    var idle=Object.keys(r.models).filter(function(id){return id!==r.modelKey&&r.models[id].seen!==r.frame;});
    idle.sort(function(a,b){return r.models[b].seen-r.models[a].seen;});
    if(idle.length>keep){idle.slice(keep).forEach(function(id){dropModel(r,id);});r.renderer.renderLists.dispose();}
  }
  // 기존 목재 지도·요철을 유지한 채 도장과 벗겨진 칠을 입힌다. 새 지도나 모형은 만들지 않는다.
  function surfaceMaterials(body,T){
    var out=[],seen=new Set();
    body.traverse(function(o){var m=o.material,role=m&&m.userData.shipArtRole;if(!role||seen.has(m))return;seen.add(m);
      var u={shipCoat:{value:0},shipWear:{value:0},shipColor:{value:new T.Color()},shipExposed:{value:new T.Color()},
        shipPattern:{value:new T.Vector4()},shipGrain:{value:new T.Vector3()}},entry={m:m,role:role,u:u,active:null,
        roughness:m.roughness,shininess:m.shininess,emissive:m.emissive&&m.emissive.clone(),specular:m.specular&&m.specular.clone()};
      m.onBeforeCompile=function(shader){
        Object.keys(u).forEach(function(k){shader.uniforms[k]=u[k];});
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vShipArtPosition;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\nvShipArtPosition=transformed;');
        var code=[
          'varying vec3 vShipArtPosition; uniform float shipCoat,shipWear; uniform vec3 shipColor,shipExposed,shipGrain; uniform vec4 shipPattern;',
          'float shipHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
          'float shipNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(shipHash(i),shipHash(i+vec2(1,0)),f.x),mix(shipHash(i+vec2(0,1)),shipHash(i+vec2(1,1)),f.x),f.y);}'
        ].join('\n');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+code)
          .replace('#include <map_fragment>','#include <map_fragment>\n'+[
            'if(shipCoat>0.5){',
            'vec2 sp=vShipArtPosition.xy*shipPattern.xy;',
            'float shipPatch=smoothstep(shipPattern.z,shipPattern.w,shipNoise(sp));',
            'float scratch=(1.0-smoothstep(.03,.12,abs(sin(sp.y*shipGrain.z+shipNoise(vec2(sp.x*.2,floor(sp.y)))*3.0))))*smoothstep(.5,.8,shipNoise(sp*vec2(.9,2.0)));',
            'float wear=clamp(max(shipPatch,scratch)*shipWear,0.0,1.0);',
            'float grain=clamp(dot(diffuseColor.rgb,vec3(.299,.587,.114))*shipGrain.x+shipGrain.y,.25,1.45);',
            'diffuseColor.rgb=mix(shipColor,shipExposed,wear)*grain;}'
          ].join('\n'));
      };
      m.customProgramCacheKey=function(){return 'ship-surface-v1';};out.push(entry);
    });return out;
  }
  function finishSurfaces(r,spec){
    var style=spec.pirateLivery||null,all=G.FX.pirateShips,finish=style&&all[style]&&all[style].finish,pattern=all.wearPattern;
    r.surfaces.forEach(function(e){if(e.active===style)return;var m=e.m,u=e.u,col=finish&&finish.colors[e.role];e.active=style;
      u.shipCoat.value=col?1:0;
      if(col){
        u.shipColor.value.set(col).convertSRGBToLinear();
        u.shipExposed.value.set(e.role==='trim'?finish.colors.iron:finish.exposed).convertSRGBToLinear();
        u.shipWear.value=finish.wear;u.shipPattern.value.set(pattern.scale[0],pattern.scale[1],pattern.threshold[0],pattern.threshold[1]);
        u.shipGrain.value.set(pattern.grain,pattern.baseLight,pattern.scratchScale);
      }
      if(e.roughness!=null)m.roughness=col?finish.roughness:e.roughness;
      if(e.shininess!=null)m.shininess=col?finish.shine:e.shininess;
      if(e.emissive)m.emissive.copy(e.emissive).multiplyScalar(col?finish.emissive:1);
      if(e.specular){m.specular.copy(e.specular);if(col)m.specular.set(finish.specular).convertSRGBToLinear();}
    });
  }
  // 돛대가 높으면 수면 그림자가 선체보다 더 멀리 닿는다. 모형의 배율은 두고 그쪽에 여백을 둔다.
  function waterView(base,rad,height,c){
    var sun=G.FX.water.surface.sun,pad=c.boundsPadding+Math.max(rad,height)*G.FX.voyageLighting.shadowPoseMargin;
    var dx=-sun[0]*height/sun[2],dy=-sun[1]*height*c.elevation/sun[2];
    var left=Math.min(base.left,-rad+Math.min(0,dx)-pad),right=Math.max(base.left+base.span,rad+Math.max(0,dx)+pad);
    var top=Math.max(base.anchor,rad*c.elevation+Math.max(0,dy)+pad);
    var bottom=Math.min(base.anchor-base.span,-rad*c.elevation+Math.min(0,dy)-pad);
    return {left:left,anchor:top,span:Math.max(right-left,top-bottom)};
  }
  // 보관 중인 모형 밖에는 원본을 붙들어 두지 않는다. 감상용 모형은 따로 만들어 따로 해제한다.
  function findSurface(key){
    if(!rt)return;
    for(var id in rt.models){
      var maps=rt.models[id].ship.artMaps;
      if(maps&&maps.has(key))return maps.get(key);
    }
  }
  // 모형이 완성되기 전에는 화면에 쓰는 선체·돛·카메라를 바꾸지 않는다.
  function* buildParts(id,opt){
    var T=G.Three,ship=G.ShipModels.create(T,id,opt,findSurface);
    yield;
    var hull=ship.buildHull();
    yield;
    var rig=G.ShipModels.makeRig(ship,T,batch,cfg());
    yield;
    return {ship:ship,hull:batch(hull,T),rig:rig};
  }
  function select(r,id,opt,prepared){
    var variant=G.SailDesign?G.SailDesign.rigKey(id,opt):'',modelKey=id+(variant?'@'+variant:'');
    if(r.modelKey===modelKey){r.models[modelKey].seen=r.frame;return true;}if(failedTypes[id])return false;
    var T=G.Three,c=cfg();
    r.yaw.remove(r.body);r.type=null;r.modelKey=null;r.ship=r.rig=r.flag=null;
    var cached=r.models[modelKey];
    if(cached){
      r.body=cached.body;r.yaw.add(r.body);r.ship=cached.ship;r.rig=cached.rig;r.flag=cached.flag;r.surfaces=cached.surfaces;r.buildMs=cached.buildMs;r.type=id;r.modelKey=modelKey;r.switches++;cached.seen=r.frame;
      if(!r.inFrame)trimModels(r,Math.max(0,c.idleModels||0));return true;
    }
    r.body=new T.Group();r.yaw.add(r.body);
    try{
      var started=performance.now(),parts=prepared&&prepared.parts;
      if(!parts){
        var steps=buildParts(id,opt),step;
        do{step=steps.next();}while(!step.done);
        parts=step.value;
      }
      var ship=parts.ship,rig=parts.rig;
      r.body.add(parts.hull);r.body.add(rig.root);
      var i=Math.min(1,ship.s.masts.length-1),flag=new T.Mesh(new T.PlaneGeometry(1,1,12,2),new T.MeshStandardMaterial({color:'#315c99',side:T.DoubleSide,roughness:.8}));
      flag.position.set(ship.s.masts[i],ship.s.H+ship.s.heights[i]+.4,0);flag.geometry.attributes.position.setUsage(T.DynamicDrawUsage);flag.frustumCulled=false;flag.castShadow=true;r.body.add(flag);
      var plane=new T.Plane(new T.Vector3(0,1,0),c.waterline);
      r.body.traverse(function(o){if(o.isMesh){o.material.clippingPlanes=[plane];o.material.clipShadows=true;}});
      // 선회 때 넓은 노·부판과 높은 돛이 잘리지 않도록 여백만 늘린다. 선체 크기는 유지한다.
      r.body.rotation.set(0,0,0);r.body.position.set(0,0,0);r.yaw.rotation.y=0;r.scene.updateMatrixWorld(true);
      var bb=new T.Box3().setFromObject(r.body),rad=Math.hypot(Math.max(Math.abs(bb.min.x),Math.abs(bb.max.x)),Math.max(Math.abs(bb.min.z),Math.abs(bb.max.z)));
      if(rig.oars)rad=Math.max(rad,Math.hypot(ship.s.L*.44,ship.s.W*1.6+ship.s.H*.7));
      var anchor=Math.max(c.anchorY,bb.max.y*Math.sqrt(1-c.elevation*c.elevation)+rad*c.elevation+c.boundsPadding);
      var span=Math.max(c.span,rad*2+c.boundsPadding*2,anchor+rad*c.elevation+c.boundsPadding);
      var view={span:span,anchor:anchor,left:-span/2};
      r.ship=ship;r.rig=rig;r.flag=flag;r.surfaces=surfaceMaterials(r.body,T);r.type=id;r.switches++;r.builds++;r.buildMs=performance.now()-started+(prepared?prepared.ms:0);
      r.modelKey=modelKey;r.models[modelKey]={body:r.body,ship:ship,rig:rig,flag:flag,surfaces:r.surfaces,view:view,
        waterView:waterView(view,rad,bb.max.y+c.waterline,c),buildMs:r.buildMs,seen:r.frame,variant:variant};
      if(!r.inFrame)trimModels(r,Math.max(0,c.idleModels||0));return true;
    }catch(e){failedTypes[id]=e.message;release(r.body);r.body.clear();r.ship=r.rig=r.flag=null;return false;}
  }
  function animate(r,spec,t){
    var c=cfg(),rig=spec.rig||{};r.rig.update(spec,t);
    finishSurfaces(r,spec);
    var fp=r.flag.geometry.attributes.position,uv=r.flag.geometry.attributes.uv,strength=clamp(rig.aws==null?.6:rig.aws,.05,2);
    var flagScale=clamp(r.ship.s.L/156,.65,1.15);r.flag.rotation.y=-(rig.wind||0);
    for(var i=0;i<fp.count;i++){var a=uv.getX(i),b=uv.getY(i);fp.setXYZ(i,a*c.flagLength*flagScale,((b-1)*c.flagHeight-a/(1+strength)*1.5)*flagScale,Math.sin(a*8-t*c.flagRate)*a*c.flagWave*strength);}
    fp.needsUpdate=true;r.flag.geometry.computeVertexNormals();r.flag.visible=spec.flag!==null;r.flag.material.color.set(spec.flag||'#315c99').convertSRGBToLinear();
    dressSails(r,spec);
    var pose=spec.pose||{};r.body.rotation.set(clamp(pose.roll||0,-.3,.3),0,clamp(pose.pitch||0,-.16,.16));r.body.position.y=clamp(pose.heave||0,-.1,.1)*c.heave;
    illuminate(r,spec);
  }
  // 선실과 항해에서 같은 천·염료·문양을 쓴다. 선종이 같아도 다른 배의 색이 묻지 않게 한다.
  function dressSails(r,spec){
    r.tint.set(spec.sailTint||'#ffffff').convertSRGBToLinear();
    if(G.Art.validSailColor(spec.sailColor)){
      // 염색은 천 바탕색을 치환한다. 솔기·직조·때는 원래 지도를 그대로 쓴다.
      var p=r.ship.artProfile,base=r.ship.dyeBase||(r.ship.dyeBase=new G.Three.Color(p.sail||G.FX.shipArt.families[p.family].sail).convertSRGBToLinear());
      r.tint.set(spec.sailColor).convertSRGBToLinear();r.tint.r/=Math.max(.001,base.r);r.tint.g/=Math.max(.001,base.g);r.tint.b/=Math.max(.001,base.b);
    }
    r.rig.sails.forEach(function(a){var m=a.mesh.material;if(!m.userData.shipBaseColor)m.userData.shipBaseColor=m.color.clone();
      var active=G.SailDesign&&G.SailDesign.design(spec.sailDesign).id!=='plain',p=r.ship.artProfile,base=p.sail||G.FX.shipArt.families[p.family].sail;
      if(G.SailArt)G.SailArt.decorate(m,spec,base,G.Three,a);
      m.color.copy(m.userData.shipBaseColor);if(!active)m.color.multiply(r.tint);
    });
  }
  function illuminate(r,spec){
    var c=cfg();
    var voyage=spec.voyageLight,light=voyage||spec.light||{};
    var cloud=voyage?G.Art.voyageOvercast(light):clamp(light.cloud||0,0,1),dusk=clamp(light.dusk||0,0,1);
    r.sun.intensity=c.sunLight*(1-cloud*.65)*(1-dusk*.7);r.hemi.intensity=c.skyLight*(1-dusk*.45);r.rim.intensity=c.rimLight*(1-cloud*.5);r.sun.color.set(dusk>.25?0xffb77b:0xffecd1);
    if(voyage){
      var sea=G.FX.voyageLighting;
      r.sun.intensity*=1+(sea.sunBoost-1)*(1-cloud);
      r.hemi.intensity*=sea.skyFill+(sea.cloudFill-sea.skyFill)*cloud;r.rim.intensity*=sea.rimFill;
      r.waterShadow.material.opacity=sea.shadowOpacity*(1-sea.shadowCloudLoss*cloud);
    }
    if(G.WaterLight||voyage){
      var wl=G.WaterLight?G.WaterLight(light):{sun:G.FX.water.surface.sun,warmth:dusk},sun=wl.sun,warm=wl.warmth;
      // 수면의 북쪽(+y)은 선박 모형의 -z. 같은 방향에서 돛·갑판을 비춘다.
      r.sun.position.set(sun[0]*420,sun[2]*420,-sun[1]*420);
      r.sun.color.setRGB(1,.925-.20*warm,.82-.37*warm);
    }
  }
  /* 미리 짓기 (2026-12-13 성능 점검 3번): 곧 보일 선종의 3D 모형을 장면 사이 쉬는 틈에 한 종씩 지어 둔다.
     처음 보이는 선종을 그리는 장면에서 모형 짓기(40~135ms)와 셰이더 준비로 화면이 멈칫하던 것. */
  var warmQ=[],warmT=null,firstPictures=new Map(),building=null,shrinkTimer=null;
  function current(job){
    return G.Game.scene===job.scene && G.Game.state===job.state && job.scene.runtime()===job.runtime;
  }
  // 선종 하나를 통째로 짓던 일을 나눈다. 한 번에 한 척만 준비하고 끝난 뒤 첫 그림을 그린다.
  function startBuild(r,id,opt,job){
    var rig=G.SailDesign?G.SailDesign.rigKey(id,opt):'';
    building={id:id,key:id+(rig?'@'+rig:''),opt:opt,job:job,steps:buildParts(id,opt),ms:0};
    advanceBuild(r);
  }
  function advanceBuild(r){
    var b=building;
    if(!r||r.lost||r.models[b.key]||failedTypes[b.id]||(b.job&&!current(b.job))){building=null;return;}
    var start=performance.now(),part;
    try{
      do {part=b.steps.next();} while(!part.done&&performance.now()-start<G.FX.loop.workBudgetMs);
      b.ms+=performance.now()-start;
      if(!part.done)return;
      building=null;b.parts=part.value;
      select(r,b.id,b.opt,b);
    }catch(e){building=null;failedTypes[b.id]=e.message;console.warn('[3D 배 미리 짓기]',b.id,e);}
  }
  function warmPicture(job) {
    if (!current(job)) return;
    var r=setup(),spec=job.spec,rig=G.SailDesign?G.SailDesign.rigKey(spec.type,spec):'';
    if (!r || r.lost || failedTypes[spec.type]) return;
    // 모형을 지은 뒤 실제 조명·그림자로 첫 그림을 한 장 준비한다. 보이지 않을 재질 조합은 건너뛴다.
    if (!r.models[spec.type+(rig?'@'+rig:'')]) {
      startBuild(r,spec.type,spec,job);
      firstPictures.set(String(spec.sid),job);
      return;
    }
    if (!warmTarget) { warmTarget=document.createElement('canvas'); warmTarget.width=warmTarget.height=1; }
    var ctx=warmTarget.getContext('2d');
    ctx.setTransform(job.density,0,0,job.density,0,0);
    P.draw(ctx,0,0,job.angle,job.len,job.spec,job.time,true);
  }
  function warmStep(){
    warmT=null;var c=cfg();if(!c||!c.enabled){warmQ=[];firstPictures.clear();building=null;return;}
    var game=G.Game;
    if((rt&&rt.inFrame)||(game&&(game.passingDays||(game.sceneName==='sea'&&G.Scenes.sea.planningRoute())))){
      warmT=setTimeout(warmStep,60);return;
    }
    try{
      if(building){advanceBuild(rt);return;}
      // 같은 배의 최신 자세만 한 장씩 그린다.
      if(firstPictures.size){
        var key=firstPictures.keys().next().value,job=firstPictures.get(key);
        firstPictures.delete(key);warmPicture(job);return;
      }
      var id=warmQ.shift();if(!id)return;
      var r=setup();if(!r||r.lost){warmQ=[];return;}
      if(!r.models[id]&&!failedTypes[id]&&P.supports(id))startBuild(r,id,{});
    }finally{if(building||firstPictures.size||warmQ.length)schedule();}
  }
  function schedule(){if(warmT)return;warmT=window.requestIdleCallback?window.requestIdleCallback(warmStep,{timeout:600}):setTimeout(warmStep,60);}
  P.warm=function(ids){
    var c=cfg();if(!c||!c.enabled||failure||!ids)return;
    if(G.Game && (G.Game.sceneName==='title'||G.Game.sceneName==='create'))return;
    for(var i=0;i<ids.length;i++){var id=ids[i];if(!id||warmQ.indexOf(id)>=0||failedTypes[id]||!P.supports(id))continue;if(rt&&rt.models[id])continue;warmQ.push(id);}
    if(warmQ.length&&warmQ.length>Math.max(2,c.idleModels||0))warmQ.length=Math.max(2,c.idleModels||0);   // 보관 수보다 많이 지어 두지 않는다
    if(warmQ.length)schedule();
  };
  P.supports=function(id){return !!(G.ShipModels&&G.ShipModels.has(id));};
  // 미리 읽을 대체 시트 판정용. 실제 생성·그리기 실패는 draw의 반환값으로 처리한다.
  P.canRender=function(id){var c=cfg();return !!(c&&c.enabled&&P.supports(id)&&!failure&&!failedTypes[id]&&(!rt||(!rt.lost&&!rt.renderer.getContext().isContextLost())));};
  P.beginFrame=function(voyage){
    var c=cfg();if(!c||!c.enabled)return false;
    var r=setup();if(!r||r.lost)return false;
    if(shrinkTimer!==null){clearTimeout(shrinkTimer);shrinkTimer=null;}
    r.renderer.shadowMap.enabled=c.shadows;
    // 효과가 밀리는 항해와 가벼운 설정에서만 직전 모형을 조금 더 쓴다. 출항 준비와 해전은 별도로 처리한다.
    r.voyageBusy = voyage && (G.Game.sceneryBusy || G.Game.fxLite || G.Game.softwareWarned) ? ((G.Perf && G.Perf.fps() && c.voyageSlow) || c.voyageBusy) : null;   // 초당 30번으로 맞춘 느린 기기는 모형 그림을 더 오래 쓴다
    r.frame++;r.inFrame=true;r.drawn=0;r.neededPixels=0;r.renders=0;r.jobs=[];r.jobKeys={};return true;
  };
  /* 모아 그리기 (2026-12-13 성능 점검 1번): 장면 안에서 새로 그려야 하는 배는 먼저 그린 그림을 이번 장면에 그대로 쓰고,
     endFrame에서 한 판에 들어가는 만큼 모아 3D로 그린 뒤 한꺼번에 옮겨 담는다.
     WebGL → 2D 복사는 그래픽 장치가 일을 마칠 때까지 기다리므로 한 묶음씩 복사한다. */
  function ensureBuffer(r,w,h,exact){
    var W=exact?w:Math.max(w,r.bufW||r.buffer),H=exact?h:Math.max(h,r.bufH||r.buffer);
    if(W!==(r.bufW||r.buffer)||H!==(r.bufH||r.buffer)){r.renderer.setSize(W,H,false);r.bufW=W;r.bufH=H;r.buffer=Math.max(W,H);}
    if(r.bufW==null){r.bufW=r.bufH=r.buffer;}
  }
  function bufferSide(pixels,c){
    return Math.min(c.maxBuffer,Math.ceil((pixels+c.bufferReserve/2)/c.bufferReserve)*c.bufferReserve);
  }
  function fleetWidth(side,count,c){
    // 한 번에 갱신할 기함과 동행선만큼 준비한다. 큰 배는 한 척씩 그린다.
    var slots=Math.min(count,c.reuseBudget+1,Math.floor(c.atlasMax/side));
    return side*Math.max(1,slots);
  }
  function flushJobs(r){
    var jobs=r.jobs;if(!jobs||!jobs.length)return;
    // 배가 합류할 때마다 WebGL 판의 크기를 바꾸면 앞서 맡긴 GPU 작업을 기다린다.
    // 가장 큰 배 한 척이 들어가면 판을 그대로 두고, 넘친 배는 다음 묶음으로 옮긴다.
    var c=cfg(),x=0,y=0,row=0,W=0,H=0;
    if(c.fair){
      // 기함을 먼저 두고, 나머지는 마지막으로 그린 시각 순서로 돌린다.
      // 오래 멈춘 뒤에도 한꺼번에 전 함대를 그리지 않는다.
      jobs.sort(function(a,b){return b.lead-a.lead||a.previous-b.previous;});
      var lead=jobs[0].lead, now=performance.now();
      // 빠른 장면은 기함도 기본 몫에 포함한다. 기다린 배가 있으면 한 척씩 더 갱신한다.
      var count=Math.max(c.reuseBudget,lead+c.reuseFloor);
      if (r.voyageBusy) {
        // 한동안 밀렸다고 모든 배를 한꺼번에 그리지 않는다. 급선회 중에도 가장 오래 기다린 동행선에 차례를 준다.
        count = r.voyageBusy.budget;
        if (jobs[lead] && now-jobs[lead].previous >= c.reuseHard) count = Math.max(count,lead+1);
      }
      else if(jobs[lead]&&now-jobs[lead].previous>=c.reuseHard)count=c.reuseCap;
      else while(count<Math.min(c.reuseCap,jobs.length) && now-jobs[count].previous>=c.reuseMax)count++;
      var direct=r.renders-jobs.length;
      jobs.length=Math.min(jobs.length,count,Math.max(0,c.reuseCap-direct));
      r.renders=direct+jobs.length;
      if(!jobs.length)return;
    }
    jobs.sort(function(a,b){return b.pixels-a.pixels;});
    var side=bufferSide(jobs[0].pixels,c);
    ensureBuffer(r,side,side,false);
    var group=[],groups=[group];
    jobs.forEach(function(j){
      if(x+j.pixels>r.bufW){y+=row;x=0;row=0;}
      if(y+j.pixels>r.bufH){group=[];groups.push(group);x=y=row=0;}
      group.push(j);j.sx=x;j.sy=y;x+=j.pixels;row=Math.max(row,j.pixels);
      W=Math.max(W,x);H=Math.max(H,y+row);
    });
    r.atlasW=W;r.atlasH=H;
    r.renderer.setScissorTest(true);
    groups.forEach(function(batch){drawBatch(r,batch);});
    r.jobs=[];r.jobKeys={};
  }
  function drawBatch(r,jobs){
    var done=[];
    jobs.forEach(function(j){
      if(!select(r,j.spec.type,j.spec))return;
      var model=r.models[r.modelKey],view=j.projected?model.waterView:model.view;
      r.renderer.setViewport(j.sx,j.sy,j.pixels,j.pixels);r.renderer.setScissor(j.sx,j.sy,j.pixels,j.pixels);
      if(r.view!==view){Object.assign(r.camera,{left:view.left,right:view.left+view.span,top:view.anchor,bottom:view.anchor-view.span});r.camera.updateProjectionMatrix();r.view=view;}
      r.sun.castShadow=j.selfShadow;r.waterShadow.visible=j.projected;
      animate(r,j.spec,j.t);r.yaw.rotation.y=j.angle;r.renderer.render(r.scene,r.camera);
      j.view=view;done.push(j);r.frames++;
    });
    var src=r.renderer.domElement,H=r.bufH;
    done.forEach(function(j){   // 첫 복사에서 한 번 기다리고, 나머지는 같은 그림에서 잘라 온다
      var k=reuse[j.key];if(!k)return;
      if(k.cv.width!==j.pixels){k.cv.width=j.pixels;k.cv.height=j.pixels;}
      var kc=k.cv.getContext('2d');kc.clearRect(0,0,j.pixels,j.pixels);kc.drawImage(src,j.sx,H-j.sy-j.pixels,j.pixels,j.pixels,0,0,j.pixels,j.pixels);
      stamp(k,j.spec,j.pixels,j.at,j.angle,j.len,j.projected,j.overcast,j.view);
    });
    r.batched=(r.batched||0)+done.length;
  }
  function stamp(k,spec,pixels,at,angle,len,projected,overcast,view){
    var light=spec.voyageLight;
    k.type=spec.type;k.pixels=pixels;k.at=k.seen=at;k.angle=angle;k.len=len;k.furl=spec.furl||0;k.flag=spec.flag||null;k.tint=spec.sailTint||null;k.livery=spec.pirateLivery||null;
    k.color=spec.sailColor||null;k.design=spec.sailDesign||'plain';k.ink=spec.sailInk||null;k.rig=G.SailDesign?G.SailDesign.rigKey(spec.type,spec):'';
    k.voyage=!!light;k.projected=projected;k.overcast=overcast;k.dusk=light&&light.dusk||0;k.span=view.span;k.anchor=view.anchor;k.left=view.left;k.ready=true;
  }
  P.endFrame=function(){
    if(!rt||!rt.inFrame)return;
    var c=cfg();
    try{flushJobs(rt);}catch(e){console.error(e);rt.jobs=[];rt.jobKeys={};}
    // 확대를 줄인 뒤에는 화면 전체의 최대 크기가 안정됐을 때 한 번만 줄인다.
    var side=rt.neededPixels?bufferSide(rt.neededPixels,c):0;
    // 직전 그림을 다시 쓴 배도 세어, 함대 크기가 같은 동안 판이 줄었다 커지지 않게 한다.
    var needW=Math.max(side?fleetWidth(side,rt.drawn,c):0,rt.atlasW||0),needH=Math.max(side,rt.atlasH||0);rt.atlasW=rt.atlasH=0;
    // 전장 진입 때 멀리 보이는 함대에 맞춰 줄이면 시야가 다가오며 같은 판을 여러 번 늘리게 된다.
    // 평소 판은 입항할 때까지 유지하고, 큰 확대에 쓴 판만 이동 중에 회수한다.
    var large=(rt.bufH||rt.buffer)>c.bufferKeepHeight;
    rt.smallFrames=large&&needW>0&&needW*needH<(rt.bufW||rt.buffer)*(rt.bufH||rt.buffer)*c.bufferShrinkRatio*c.bufferShrinkRatio?(rt.smallFrames||0)+1:0;
    if(rt.smallFrames>=c.bufferShrinkFrames){ensureBuffer(rt,Math.min(rt.bufW,Math.max(c.minBuffer,needW)),Math.min(rt.bufH,Math.max(c.bufferKeepHeight,needH)),true);rt.smallFrames=0;}
    var now=performance.now();
    if(now>=(rt.nextSweep||0)){
      rt.nextSweep=now+c.reuseHoldMs;
      Object.keys(reuse).forEach(function(id){
        if(now-reuse[id].seen>c.reuseHoldMs){reuse[id].cv.width=0;delete reuse[id];}
      });
    }
    trimModels(rt,Math.max(0,c.idleModels||0));rt.inFrame=false;
  };
  // 모형과 그림자 두 가지가 이미 준비된 선종은 다음 화면을 기다릴 필요가 없다.
  P.voyageReady=function(ship){
    if(!rt||rt.lost||!P.supports(ship.type))return false;
    var rig=G.SailDesign?G.SailDesign.rigKey(ship.type,ship):'';
    var model=rt.models[ship.type+(rig?'@'+rig:'')],mask=cfg().shadows?3:1;
    return !!model&&(model.voyageReady&mask)===mask;
  };
  // 항구의 같은 함선과 같은 조명으로 먼저 그린다. 항해를 시작한 뒤 첫 돛·그림자 셰이더를 기다리지 않는다.
  P.prewarmVoyage=function(ship,index,oneStep){
    if(!P.canRender(ship.type)||!P.beginFrame())return true;
    var r=rt;
    try{
      var spec=G.Art.shipLook(ship.type,{sails:ship.sails,sailColor:ship.sailColor,sailShape:ship.sailShape,
        sailDesign:ship.sailDesign,sailInk:ship.sailInk,flag:'#1d3f7a'});
      var variant=G.SailDesign?G.SailDesign.rigKey(ship.type,spec):'';
      var key=ship.type+(variant?'@'+variant:'');
      if(oneStep&&!r.models[key]){
        // 항구에서도 선체·돛·묶기 단계 사이에서 쉬고, 출항 준비가 같은 작업을 이어받는다.
        if(building&&building.key===key)advanceBuild(r);
        else startBuild(r,ship.type,spec);
        return !!failedTypes[ship.type];
      }
      if(!select(r,ship.type,spec))return true;
      var model=r.models[r.modelKey],c=cfg();
      var small=c.shadows&&!(model.voyageReady&1), normal=!(model.voyageReady&(c.shadows?2:1));
      if(!small&&!normal)return true;
      spec.voyageLight={cloud:.3};spec.noWake=true;
      if(!warmTarget){warmTarget=document.createElement('canvas');warmTarget.width=warmTarget.height=1;}
      var ctx=warmTarget.getContext('2d'),scale=G.Game.overlayScale||1;
      ctx.setTransform(scale,0,0,scale,0,0);
      // 작은 주변 선박은 그림자 없는 셰이더를 쓴다. 첫 조우에도 같은 재질 프로그램을 바로 쓴다.
      if(small){
        P.draw(ctx,0,0,0,c.shadowMinLen-1,spec,0,true);
        if(oneStep&&normal)return false;
      }
      if(normal){
        spec.sid='f'+index;
        var len=G.Scenes.sea.departureShipPx(index);
        P.draw(ctx,0,0,0,c.shadows?Math.max(c.shadowMinLen,len):len,spec,0,true);
      }
      return true;
    }finally{P.endFrame();}
  };
  // 상세 감상 화면도 항해와 같은 생성·묶음·자원 해제 경로를 사용한다.
  P.buildInspection=function(id,spec){
    if(!P.supports(id))throw new Error('지원하지 않는 선박');
    var T=G.Three,ship=G.ShipModels.create(T,id,spec),hull=ship.buildHull(),tops=[],features={};
    function record(group){group.updateMatrixWorld(true);group.traverse(function(o){
      if(o.userData.rigTop)tops.push(new T.Box3().setFromObject(o));
      var role=o.userData.turtleRole||o.userData.craftRole;
      if(role&&['dragon','command-platform','baghlah-gallery','stern-working-stage','yagura-balcony','mast-step','beam-lashing','steering-board'].indexOf(role)>=0){var b=new T.Box3().setFromObject(o);if(features[role])features[role].union(b);else features[role]=b;}
    });}
    record(hull);var hullBox=new T.Box3().setFromObject(hull),rig=G.ShipModels.makeRig(ship,T,function(o){record(o);return batch(o,T);},cfg()),body=new T.Group();
    body.add(batch(hull,T),rig.root);body.updateMatrixWorld(true);
    var preview={ship:ship,rig:rig,tint:new T.Color()};
    function repaint(next){dressSails(preview,next);}
    if(spec)repaint(spec);
    return{root:body,ship:ship,rig:rig,hullBox:hullBox,tops:tops,features:features,repaint:repaint,dispose:function(){release(body);body.clear();}};
  };
  /* 다시 쓰는 그림 (2026-11-01 항해 버벅임): 항해 화면은 배마다(spec.sid) 3D로 그린 그림을 잠깐(reuseMs) 담아 두고 그 사이 프레임에는 자리만 옮겨 다시 쓴다.
     144Hz 화면이면 배 한 척을 1초에 144번 3D로 그리던 것. 한 프레임에 새로 그리는 배는 기함 말고 reuseBudget척까지 — 나머지는 reuseMax ms까지 먼저 그린 그림으로,
     다음 프레임에 차례가 온다. 선종·크기·깃발·돛 빛깔이 바뀌거나 뱃머리가 돌면 바로 새로 그린다. sid가 없는 그림(해전·감상)은 예전처럼 매번 그린다. */
  var reuse={};
  function reusable(k,spec,angle,len,pixels,c,now,r,projected,overcast){
    if(!k||k.type!==spec.type||k.color!==(spec.sailColor||null)||k.design!==(spec.sailDesign||'plain')||k.ink!==(spec.sailInk||null)||k.rig!==(G.SailDesign?G.SailDesign.rigKey(spec.type,spec):'')||k.pixels!==pixels||Math.abs(len-k.len)>len*.01||(spec.flag||null)!==k.flag||(spec.sailTint||null)!==k.tint||(spec.pirateLivery||null)!==k.livery)return false;
    var light=spec.voyageLight,threshold=G.FX.voyageLighting.weatherStep;
    if(k.voyage!==!!light||k.projected!==projected||light&&(Math.abs(k.overcast-overcast)>=threshold||Math.abs(k.dusk-(light.dusk||0))>=threshold))return false;
    var da=Math.abs(angle-k.angle)%PI2;if(da>Math.PI)da=PI2-da;
    var age=now-k.at,fu=Math.abs((spec.furl||0)-k.furl);
    if(c.fair&&r.inFrame&&c.batch!==false){
      if (r.voyageBusy) {
        var busy=r.voyageBusy, lead=spec.sid==='f0'||spec.lead;
        return age < (lead ? busy.leadMs : busy.otherMs) && da < (lead ? c.reuseTurn : busy.maxTurn) && fu < .04;
      }
      if(spec.sid==='f0'||spec.lead)return false;
      return age<c.reuseMs&&da<(c.reuseTurn||.02)&&fu<.04;
    }
    if(age<c.reuseMs&&da<(c.reuseTurn||.02)&&fu<.04)return true;                       // 방금 그린 그림
    return r.inFrame&&r.renders>=(c.reuseBudget||2)&&spec.sid!=='f0'&&age<(c.reuseMax||120)&&da<.08&&fu<.1;   // 이 프레임 몫을 다 썼으면 조금 묵은 그림으로
  }
  function contactShadow(ctx,x,y,angle,len,spec,s,c,projected){
    if(spec.voyageLight){
      G.Art.shipWaterShadow(ctx,x,y,angle,len*s.L/c.baseLen,len*s.W/c.baseLen,spec.voyageLight,projected);
      return;
    }
    ctx.save();ctx.translate(x,y);ctx.rotate(-Math.atan2(Math.sin(angle)*c.elevation,Math.cos(angle)));ctx.fillStyle='rgba(0,14,28,.24)';ctx.beginPath();
    ctx.ellipse(0,len*.035,len*(s.L/c.baseLen)*.47,len*(s.W/48)*.13,0,0,PI2);ctx.fill();ctx.restore();
  }
  P.draw=function(ctx,x,y,angle,len,spec,t,preparing){
    var c=cfg();if(!c||!c.enabled||!spec||failedTypes[spec.type]||!P.supports(spec.type))return false;
    var r=setup();if(!r||r.lost||r.renderer.getContext().isContextLost())return false;
    var start=performance.now(),tx=ctx.getTransform(),dev=Math.hypot(tx.a,tx.b),scale=len/c.baseLen;
    // 바로 앞에 그린 다른 선종이 아니라 이 배의 모형과 그림자 폭으로 버퍼 크기를 정한다.
    // 선종을 번갈아 그릴 때 같은 배의 해상도가 바뀌어 캔버스를 다시 할당하던 것을 막는다.
    var key=c.reuseMs>0&&spec.sid!=null?String(spec.sid):null,k=key?reuse[key]:null;
    var scene=G.Game&&G.Game.scene,rig=G.SailDesign?G.SailDesign.rigKey(spec.type,spec):'';
    var visibleModel=r.models[spec.type+(rig?'@'+rig:'')];
    if(visibleModel&&r.inFrame)visibleModel.seen=r.frame;
    if(!preparing&&r.inFrame&&key&&scene&&scene.runtime&&G.ShipSprite&&
       (!k||!k.ready||k.type!==spec.type||k.rig!==rig||!visibleModel)){
      firstPictures.set(key,{scene:scene,state:G.Game.state,runtime:scene.runtime(),density:dev,
        angle:angle,len:len,spec:spec,time:t});
      schedule();
      G.ShipSprite.drawPreview(ctx,x,y,angle,len,spec,t);
      return true;
    }
    if(!select(r,spec.type,spec))return false;
    var light=spec.voyageLight,overcast=light?G.Art.voyageOvercast(light):0;
    var selfShadow=c.shadows&&len>=c.shadowMinLen,projected=!!light&&selfShadow;
    var model=r.models[r.modelKey],view=projected?model.waterView:model.view;
    var naturalPixels=clamp(Math.ceil(view.span*scale*dev*c.supersample/32)*32,c.minBuffer,c.maxBuffer);
    var pixels=naturalPixels;
    // 파도에 따른 길이 변화가 32px 경계를 오갈 때 캐시 캔버스를 매번 다시 만들지 않는다. 처음·실제 배율 변경 때 한 단계 여유를 두며 해상도는 낮추지 않는다.
    if(key){if(!k||naturalPixels>k.pixels||naturalPixels<k.pixels-64)pixels=clamp(naturalPixels+32,c.minBuffer,c.maxBuffer);else pixels=k.pixels;}
    if(key&&reusable(k,spec,angle,len,pixels,c,start,r,projected,overcast)){
      r.neededPixels=Math.max(r.neededPixels||0,pixels);
      contactShadow(ctx,x,y,angle,len,spec,r.ship.s,c,projected);
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(k.cv,x+k.left*scale,y-k.anchor*scale,k.span*scale,k.span*scale);ctx.restore();
      k.seen=start;r.reused=(r.reused||0)+1;r.drawn++;return true;
    }
    // 장면 안: 먼저 그린 그림이 있으면 이번에는 그것을 쓰고, 새 그림은 endFrame에서 모아 그린다 (크기가 달라진 동안은 지금 배율에 맞춰 그린다)
    if(key&&k&&k.ready&&r.inFrame&&c.batch!==false&&k.type===spec.type&&k.rig===(G.SailDesign?G.SailDesign.rigKey(spec.type,spec):'')&&(c.fair||Math.abs(len-k.len)<=len*.25)){
      if(!r.jobKeys[key]){r.jobKeys[key]=1;r.jobs.push({key:key,previous:k.at,lead:Number(spec.sid==='f0'||!!spec.lead),spec:spec,angle:angle,len:len,t:t||0,pixels:pixels,at:start,projected:projected,overcast:overcast,selfShadow:selfShadow});r.renders=(r.renders||0)+1;}
      r.neededPixels=Math.max(r.neededPixels||0,pixels);
      contactShadow(ctx,x,y,angle,len,spec,r.ship.s,c,projected);
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(k.cv,x+k.left*scale,y-k.anchor*scale,k.span*scale,k.span*scale);ctx.restore();
      k.seen=start;r.deferred=(r.deferred||0)+1;r.drawn++;return true;
    }
    // 큰 배에 맞춰 확보한 버퍼를 재사용한다. 배마다 캔버스를 줄였다 늘리면 GPU가 앞선 그림을 기다리며 멈칫한다.
    // 작은 배는 필요한 영역에 같은 해상도로 그려 잘라 옮긴다(돛·망루의 픽셀 밀도는 그대로).
    if (r.inFrame || preparing) {
      var capacity=bufferSide(pixels,c),width=capacity;
      if(preparing&&spec.sid==='f0'&&G.Game&&G.Game.state&&G.Game.state.fleet){
        width=fleetWidth(capacity,G.Game.state.fleet.ships.length,c);
      }
      ensureBuffer(r,width,capacity,false);
    } else {
      ensureBuffer(r, pixels, pixels, true);
    }
    r.neededPixels=Math.max(r.neededPixels||0,pixels);
    r.renderer.setViewport(0,0,pixels,pixels);r.renderer.setScissor(0,0,pixels,pixels);r.renderer.setScissorTest(true);
    if(r.view!==view){
      Object.assign(r.camera,{left:view.left,right:view.left+view.span,top:view.anchor,bottom:view.anchor-view.span});
      r.camera.updateProjectionMatrix();r.view=view;
    }
    r.sun.castShadow=selfShadow;r.waterShadow.visible=projected;
    animate(r,spec,t||0);r.yaw.rotation.y=angle;r.renderer.render(r.scene,r.camera);
    if(light)model.voyageReady=(model.voyageReady||0)|(projected?2:1);
    contactShadow(ctx,x,y,angle,len,spec,r.ship.s,c,projected);
    if(key){
      if(!k)k=reuse[key]={cv:document.createElement('canvas')};
      if(k.cv.width!==pixels){k.cv.width=pixels;k.cv.height=pixels;}
      var kc=k.cv.getContext('2d');kc.clearRect(0,0,pixels,pixels);kc.drawImage(r.renderer.domElement,0,r.bufH-pixels,pixels,pixels,0,0,pixels,pixels);
      stamp(k,spec,pixels,start,angle,len,projected,overcast,view);
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(k.cv,x+view.left*scale,y-view.anchor*scale,view.span*scale,view.span*scale);ctx.restore();
    }else{ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(r.renderer.domElement,0,r.bufH-pixels,pixels,pixels,x+view.left*scale,y-view.anchor*scale,view.span*scale,view.span*scale);ctx.restore();}
    r.renders=(r.renders||0)+1;r.frames++;r.drawn++;r.stats={type:r.type,frames:r.frames,switches:r.switches,calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles,
      geometries:r.renderer.info.memory.geometries,textures:r.renderer.info.memory.textures,programs:r.renderer.info.programs.length,buffer:r.buffer,renderPixels:pixels,span:view.span,
      cpuMs:performance.now()-start,buildMs:r.buildMs,heading:angle,furl:spec.furl||0,sails:r.rig.sails.length,oars:r.rig.oars};return true;
  };
  var PI2=Math.PI*2;
  // 묶어서 그린 배도 실시간 누계에 들어간다. 개별 그림을 마지막으로 그린 시점의 수치로 덮지 않는다.
  P.stats=function(){return rt?Object.assign({},rt.stats,{frames:rt.frames,ready:!!rt.type,lost:rt.lost,failures:Object.assign({},failedTypes),builds:rt.builds,cachedTypes:Object.keys(rt.models),drawn:rt.drawn,geometries:rt.renderer.info.memory.geometries,textures:rt.renderer.info.memory.textures}):{ready:false,failure:failure,failures:Object.assign({},failedTypes)};};
  P.debug=function(){return rt?{batched:rt.batched||0,deferred:rt.deferred||0,reused:rt.reused||0,frames:rt.frames,buf:[rt.bufW,rt.bufH],models:Object.keys(rt.models).length,builds:rt.builds}:null;};
  // 입항 때는 즉시 줄이고, 짧은 상륙 때는 재할당을 피한다. 자세별 그림은 바로 비운다.
  P.leaveWater=function(next){
    if(shrinkTimer!==null){clearTimeout(shrinkTimer);shrinkTimer=null;}
    warmQ=[];firstPictures.clear();building=null;
    Object.keys(reuse).forEach(function(id){reuse[id].cv.width=0;});
    reuse={};
    if(rt&&!rt.lost){
      Object.keys(rt.models).forEach(function(id){rt.models[id].voyageReady=0;});
      var old=rt;
      function shrink(){
        shrinkTimer=null;
        if(rt===old&&!rt.lost&&!rt.inFrame)ensureBuffer(rt,cfg().minBuffer,cfg().minBuffer,true);
      }
      if(next==='land')shrinkTimer=setTimeout(shrink,cfg().shoreHoldMs);
      else shrink();
      rt.smallFrames=0;
    }
  };
  P.dispose=function(){if(shrinkTimer!==null){clearTimeout(shrinkTimer);shrinkTimer=null;}reuse={};warmQ=[];firstPictures.clear();building=null;if(rt){Object.keys(rt.models).forEach(function(id){dropModel(rt,id);});release(rt.scene);if(rt.sun.shadow.map)rt.sun.shadow.map.dispose();if(rt.sun.shadow.mapPass)rt.sun.shadow.mapPass.dispose();rt.renderer.dispose();rt.renderer.forceContextLoss();rt=null;}failure=null;failedTypes={};};
  window.addEventListener('pagehide',P.dispose);
  // 초기 갤리온 시제품의 공개 이름은 범위를 유지한 채 호환한다.
  G.Galleon3D={draw:function(ctx,x,y,a,len,spec,t){return spec&&spec.type==='galleon'?P.draw(ctx,x,y,a,len,spec,t):false;},stats:P.stats,dispose:P.dispose};
})(window.G=window.G||{});
