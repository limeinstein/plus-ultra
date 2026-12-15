/* 항해 선박 36종의 실시간 3D. 한 그래픽 장치에서 보이는 선종을 재사용한다. */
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
    root.traverse(function(o){if(!o.isMesh)return;originals.add(o.geometry);
      var n=o.isInstancedMesh?o.count:1;
      for(var i=0;i<n;i++){
        // 같은 꼭짓점을 쓰는 삼각형은 번호만 잇는다. 위치·법선·무늬 좌표를 삼각형마다 복제하지 않는다.
        var g=o.geometry.clone();
        if(o.isInstancedMesh){o.getMatrixAt(i,im);world.multiplyMatrices(o.matrixWorld,im);}else world.copy(o.matrixWorld);
        g.applyMatrix4(world);var key=o.material.uuid,b=bins[key]||(bins[key]={mat:o.material,parts:[],n:0,indices:0});
        b.parts.push(g);b.n+=g.attributes.position.count;b.indices+=g.index?g.index.count:g.attributes.position.count;
      }
    });
    Object.keys(bins).forEach(function(key){var b=bins[key],g=new T.BufferGeometry();
      ['position','normal','uv'].forEach(function(name){var size=name==='uv'?2:3,arr=new Float32Array(b.n*size),off=0;
        b.parts.forEach(function(p){var a=p.attributes[name];if(a)arr.set(a.array,off);off+=p.attributes.position.count*size;});g.setAttribute(name,new T.BufferAttribute(arr,size));
      });
      if(b.parts.some(function(p){return p.index;})){
        var Index=b.n>65535?Uint32Array:Uint16Array,indices=new Index(b.indices),base=0,at=0;
        b.parts.forEach(function(p){
          var n=p.attributes.position.count,idx=p.index&&p.index.array;
          for(var j=0;j<(idx?idx.length:n);j++)indices[at++]=base+(idx?idx[j]:j);
          base+=n;
        });
        g.setIndex(new T.BufferAttribute(indices,1));
      }
      g.computeBoundingSphere();var m=new T.Mesh(g,b.mat);m.castShadow=m.receiveShadow=true;result.add(m);b.parts.forEach(function(p){p.dispose();});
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
  function select(r,id,opt){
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
      var started=performance.now(),ship=G.ShipModels.create(T,id,opt),hull=ship.buildHull(),rig=G.ShipModels.makeRig(ship,T,batch,c);
      r.body.add(batch(hull,T));r.body.add(rig.root);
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
      r.ship=ship;r.rig=rig;r.flag=flag;r.surfaces=surfaceMaterials(r.body,T);r.type=id;r.switches++;r.builds++;r.buildMs=performance.now()-started;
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
    // 같은 선종의 해적선과 아군을 번갈아 그려도 돛 색이 서로 묻지 않는다.
    r.tint.set(spec.sailTint||'#ffffff').convertSRGBToLinear();
    if(G.Art.validSailColor(spec.sailColor)){
      // 염색은 천 바탕색을 치환한다. 솔기·직조·때는 원래 지도를 그대로 쓴다.
      var p=r.ship.artProfile,base=r.ship.dyeBase||(r.ship.dyeBase=new G.Three.Color(p.sail||G.FX.shipArt.families[p.family].sail).convertSRGBToLinear());
      r.tint.set(spec.sailColor).convertSRGBToLinear();r.tint.r/=Math.max(.001,base.r);r.tint.g/=Math.max(.001,base.g);r.tint.b/=Math.max(.001,base.b);
    }
    r.rig.sails.forEach(function(a){var m=a.mesh.material;if(!m.userData.shipBaseColor)m.userData.shipBaseColor=m.color.clone();
      var active=G.SailDesign&&G.SailDesign.design(spec.sailDesign).id!=='plain',p=r.ship.artProfile,base=p.sail||G.FX.shipArt.families[p.family].sail;
      if(G.SailArt)G.SailArt.decorate(m,spec,base,G.Three,a.kind);
      m.color.copy(m.userData.shipBaseColor);if(!active)m.color.multiply(r.tint);
    });
    var pose=spec.pose||{};r.body.rotation.set(clamp(pose.roll||0,-.3,.3),0,clamp(pose.pitch||0,-.16,.16));r.body.position.y=clamp(pose.heave||0,-.1,.1)*c.heave;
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
  var warmQ=[],warmT=null,firstPictures=new Map();
  function warmPicture(job) {
    if (G.Game.scene !== job.scene || G.Game.state !== job.state || job.scene.runtime() !== job.runtime) return;
    var r=setup(),spec=job.spec,rig=G.SailDesign?G.SailDesign.rigKey(spec.type,spec):'';
    if (!r || r.lost || failedTypes[spec.type]) return;
    // 모형을 지은 뒤 실제 조명·그림자로 첫 그림을 한 장 준비한다. 보이지 않을 재질 조합은 건너뛴다.
    if (!r.models[spec.type+(rig?'@'+rig:'')]) {
      if (select(r,spec.type,spec)) {
        firstPictures.set(String(spec.sid),job);
      }
      return;
    }
    if (!warmTarget) { warmTarget=document.createElement('canvas'); warmTarget.width=warmTarget.height=1; }
    var ctx=warmTarget.getContext('2d');
    ctx.setTransform(job.density,0,0,job.density,0,0);
    P.draw(ctx,0,0,job.angle,job.len,job.spec,job.time,true);
  }
  function warmStep(){
    warmT=null;var c=cfg();if(!c||!c.enabled){warmQ=[];firstPictures.clear();return;}
    var game=G.Game;
    if((rt&&rt.inFrame)||(game&&(game.passingDays||(game.sceneName==='sea'&&G.Scenes.sea.planningRoute())))){
      warmT=setTimeout(warmStep,60);return;
    }
    // 같은 배의 최신 자세만 한 장씩 그린다. 다음 배는 다음 화면을 표시한 뒤 준비한다.
    if(firstPictures.size){
      var key=firstPictures.keys().next().value,job=firstPictures.get(key);
      firstPictures.delete(key);
      try{warmPicture(job);}finally{if(firstPictures.size||warmQ.length)schedule();}
      return;
    }
    var id=warmQ.shift();if(!id)return;
    var r=setup();if(!r||r.lost){warmQ=[];return;}
    if(!r.models[id]&&!failedTypes[id]&&P.supports(id)){
      try{select(r,id,{});}catch(e){console.warn('[3D 배 미리 짓기]',id,e);}
    }
    if(warmQ.length)schedule();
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
  P.beginFrame=function(){
    var c=cfg();if(!c||!c.enabled)return false;
    var r=setup();if(!r||r.lost)return false;
    r.renderer.shadowMap.enabled=c.shadows;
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
  function flushJobs(r){
    var jobs=r.jobs;if(!jobs||!jobs.length)return;
    // 확대·고밀도 화면에서는 깊이·다중 표본 버퍼까지 함께 커진다. 판 하나만 확보하고 돌려 쓴다.
    var c=cfg(),limit=Math.max(c.maxBuffer,c.atlasMax),x=0,y=0,row=0,W=0,H=0;
    var group=[],groups=[group];
    jobs.slice().sort(function(a,b){return b.pixels-a.pixels;}).forEach(function(j){
      if(x+j.pixels>limit){y+=row;x=0;row=0;}
      if(y+j.pixels>limit){group=[];groups.push(group);x=y=row=0;}
      group.push(j);j.sx=x;j.sy=y;x+=j.pixels;row=Math.max(row,j.pixels);
      W=Math.max(W,x);H=Math.max(H,y+row);
    });
    ensureBuffer(r,W,H,false);r.atlasW=W;r.atlasH=H;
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
    var needW=Math.max(rt.neededPixels||0,rt.atlasW||0),needH=Math.max(rt.neededPixels||0,rt.atlasH||0);rt.atlasW=rt.atlasH=0;
    rt.smallFrames=needW>0&&needW*needH<(rt.bufW||rt.buffer)*(rt.bufH||rt.buffer)*c.bufferShrinkRatio*c.bufferShrinkRatio?(rt.smallFrames||0)+1:0;
    if(rt.smallFrames>=c.bufferShrinkFrames){ensureBuffer(rt,Math.max(c.minBuffer,needW),Math.max(c.minBuffer,needH),true);rt.smallFrames=0;}
    var now=performance.now();
    if(now>=(rt.nextSweep||0)){
      rt.nextSweep=now+c.reuseHoldMs;
      Object.keys(reuse).forEach(function(id){
        if(now-reuse[id].seen>c.reuseHoldMs){reuse[id].cv.width=0;delete reuse[id];}
      });
    }
    trimModels(rt,Math.max(0,c.idleModels||0));rt.inFrame=false;
  };
  // 항구의 같은 함선과 같은 조명으로 먼저 그린다. 항해를 시작한 뒤 첫 돛·그림자 셰이더를 기다리지 않는다.
  P.prewarmVoyage=function(ship,index,oneStep){
    if(!P.canRender(ship.type)||!P.beginFrame())return true;
    var r=rt;
    try{
      var spec=G.Art.shipLook(ship.type,{sails:ship.sails,sailColor:ship.sailColor,sailShape:ship.sailShape,
        sailDesign:ship.sailDesign,sailInk:ship.sailInk,flag:'#1d3f7a'});
      var builds=r.builds;
      if(!select(r,ship.type,spec))return true;
      if(oneStep&&r.builds!==builds)return false;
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
        var len=index?G.FX.ship.followSize:G.Scenes.sea.shipPx();
        P.draw(ctx,0,0,0,c.shadows?Math.max(c.shadowMinLen,len):len,spec,0,true);
      }
      return true;
    }finally{P.endFrame();}
  };
  // 상세 감상 화면도 항해와 같은 생성·묶음·자원 해제 경로를 사용한다.
  P.buildInspection=function(id){
    if(!P.supports(id))throw new Error('지원하지 않는 선박');
    var T=G.Three,ship=G.ShipModels.create(T,id),hull=ship.buildHull(),tops=[],features={};
    function record(group){group.updateMatrixWorld(true);group.traverse(function(o){
      if(o.userData.rigTop)tops.push(new T.Box3().setFromObject(o));
      var role=o.userData.turtleRole||o.userData.craftRole;
      if(role&&['dragon','command-platform','baghlah-gallery','stern-working-stage','yagura-balcony','mast-step','beam-lashing','steering-board'].indexOf(role)>=0){var b=new T.Box3().setFromObject(o);if(features[role])features[role].union(b);else features[role]=b;}
    });}
    record(hull);var hullBox=new T.Box3().setFromObject(hull),rig=G.ShipModels.makeRig(ship,T,function(o){record(o);return batch(o,T);},cfg()),body=new T.Group();
    body.add(batch(hull,T),rig.root);body.updateMatrixWorld(true);
    return{root:body,ship:ship,rig:rig,hullBox:hullBox,tops:tops,features:features,dispose:function(){release(body);body.clear();}};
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
    // 장면 안: 먼저 그린 그림이 있으면 이번에는 그것을 쓰고, 새 그림은 endFrame에서 모아 그린다 (선종·크기가 크게 바뀌었으면 바로 그린다)
    if(key&&k&&k.ready&&r.inFrame&&c.batch!==false&&k.type===spec.type&&k.rig===(G.SailDesign?G.SailDesign.rigKey(spec.type,spec):'')&&Math.abs(len-k.len)<=len*.25){
      if(!r.jobKeys[key]){r.jobKeys[key]=1;r.jobs.push({key:key,spec:spec,angle:angle,len:len,t:t||0,pixels:pixels,at:start,projected:projected,overcast:overcast,selfShadow:selfShadow});r.renders=(r.renders||0)+1;}
      r.neededPixels=Math.max(r.neededPixels||0,pixels);
      contactShadow(ctx,x,y,angle,len,spec,r.ship.s,c,projected);
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(k.cv,x+k.left*scale,y-k.anchor*scale,k.span*scale,k.span*scale);ctx.restore();
      k.seen=start;r.deferred=(r.deferred||0)+1;r.drawn++;return true;
    }
    // 큰 배에 맞춰 확보한 버퍼를 재사용한다. 배마다 캔버스를 줄였다 늘리면 GPU가 앞선 그림을 기다리며 멈칫한다.
    // 작은 배는 필요한 영역에 같은 해상도로 그려 잘라 옮긴다(돛·망루의 픽셀 밀도는 그대로).
    if (r.inFrame || preparing) {
      var capacity = Math.min(c.maxBuffer, Math.ceil(pixels / c.bufferReserve) * c.bufferReserve);
      ensureBuffer(r, capacity, capacity, false);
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
  P.stats=function(){return rt?Object.assign({},rt.stats,{ready:!!rt.type,lost:rt.lost,failures:Object.assign({},failedTypes),builds:rt.builds,cachedTypes:Object.keys(rt.models),drawn:rt.drawn,geometries:rt.renderer.info.memory.geometries,textures:rt.renderer.info.memory.textures}):{ready:false,failure:failure,failures:Object.assign({},failedTypes)};};
  P.debug=function(){return rt?{batched:rt.batched||0,deferred:rt.deferred||0,reused:rt.reused||0,frames:rt.frames,buf:[rt.bufW,rt.bufH],models:Object.keys(rt.models).length,builds:rt.builds}:null;};
  // 입항·상륙 뒤에는 완성된 모형은 남기고, 지난 항해의 자세별 그림과 확대용 버퍼만 비운다.
  P.leaveWater=function(){
    warmQ=[];firstPictures.clear();
    Object.keys(reuse).forEach(function(id){reuse[id].cv.width=0;});
    reuse={};
    if(rt&&!rt.lost){
      Object.keys(rt.models).forEach(function(id){rt.models[id].voyageReady=0;});
      ensureBuffer(rt,cfg().minBuffer,cfg().minBuffer,true);
      rt.smallFrames=0;
    }
  };
  P.dispose=function(){reuse={};warmQ=[];firstPictures.clear();if(rt){Object.keys(rt.models).forEach(function(id){dropModel(rt,id);});release(rt.scene);if(rt.sun.shadow.map)rt.sun.shadow.map.dispose();if(rt.sun.shadow.mapPass)rt.sun.shadow.mapPass.dispose();rt.renderer.dispose();rt.renderer.forceContextLoss();rt=null;}failure=null;failedTypes={};};
  window.addEventListener('pagehide',P.dispose);
  // 초기 갤리온 시제품의 공개 이름은 범위를 유지한 채 호환한다.
  G.Galleon3D={draw:function(ctx,x,y,a,len,spec,t){return spec&&spec.type==='galleon'?P.draw(ctx,x,y,a,len,spec,t):false;},stats:P.stats,dispose:P.dispose};
})(window.G=window.G||{});
