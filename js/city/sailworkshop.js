/* 조선소의 돛 모양·문양 작업실. 미리보기는 복사한 설정을 쓰고 적용할 때만 배를 바꾼다. */
(function(G){'use strict';
  var Y=G.Scenes.city.B.shipyard,U=G.U,UI=G.UI,A=G.Art,D=G.SailDesign;
  Y.sailWorkshop=async function(c,sh){
    var s=G.Game.state;if(sh.loan||s.fleet.ships.concat(G.Scenes.city.B.harbor.moored(c)).indexOf(sh)<0)return;
    var draft={sailShape:sh.sailShape||'native',sailDesign:D.design(sh.sailDesign).id,sailInk:sh.sailInk||null,sailColor:sh.sailColor||null},group=D.design(draft.sailDesign).group;
    var viewer,profile=G.FX.shipArt.profiles[sh.type],natural=profile.sail||G.FX.shipArt.families[profile.family].sail;
    function opts(list,fn){return list.map(function(x){return '<option value="'+U.esc(x.id)+'">'+U.esc(fn(x))+'</option>';}).join('');}
    var html='<style>.sail-workshop .work-top{display:grid;grid-template-columns:minmax(260px,1fr) minmax(260px,1fr);gap:16px}.sail-workshop canvas{display:block;max-width:100%;height:auto}.sail-workshop label{display:block;margin:8px 0}.sail-workshop select,.sail-workshop input[type=search]{width:100%;font:inherit}.sail-workshop .work-tabs{display:flex;flex-wrap:wrap;gap:5px;margin:10px 0}.sail-workshop .work-note{min-height:44px;font-size:14px}.sail-workshop .work-cost{padding:10px 0;border-top:1px solid currentColor}.sail-workshop .work-cost b{font-size:22px}.sail-workshop .work-list{height:170px}.sail-workshop .sail-work-preview{width:100%;touch-action:none;cursor:grab;border:1px solid #7d6446;box-sizing:border-box}.sail-workshop .sail-work-preview:active{cursor:grabbing}.sail-workshop .work-rotation{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:6px 0}.sail-workshop .work-cloth{width:106px;border:1px solid #816544;box-shadow:1px 2px 3px #351f1726}.sail-workshop .work-dyes{display:grid;grid-template-columns:108px 1fr;align-items:center;gap:12px;margin:10px 0}.sail-workshop .work-colors{display:flex;flex-wrap:wrap;gap:7px;align-items:center}.sail-workshop .work-colors label{display:inline-flex;gap:6px;align-items:center}@media(max-width:700px){.sail-workshop .work-top{grid-template-columns:1fr}.sail-workshop .work-list{height:120px}}</style>'+
      '<div class="scroll sail-workshop" style="max-height:660px"><div class="work-top"><div><canvas class="sail-work-preview" width="520" height="330" aria-label="돛 모양과 문양 미리보기"></canvas>'+
      '<div class="work-rotation"><button type="button" class="btn small work-whole">배 전체</button><button type="button" class="btn small work-zoom">돛 확대</button><span class="muted small">배를 끌어 돌려 보세요</span></div>'+
      '<div class="work-dyes"><canvas class="work-cloth" width="320" height="320" aria-label="선택한 돛감과 문양"></canvas><div class="work-colors"><label>바탕 <input type="color" class="work-base" value="'+(draft.sailColor||natural)+'"></label><button class="btn work-natural" type="button">원래 천</button><label>문양색 <input type="color" class="work-ink" value="'+(draft.sailInk||D.design(draft.sailDesign).ink)+'"></label><button class="btn work-original-ink" type="button">도안 원색</button></div></div><div class="work-cost"></div></div><div>'+
      '<label>돛 모양<select class="work-shape">'+opts(G.SAIL_SHAPES,function(x){return x.name+(D.canShape(sh.type,x.id)?'':' (이 배에서 사용 불가)');})+'</select></label><button type="button" class="btn work-reset-shape">원래 범장 복원</button><div class="work-shape-note muted small"></div>'+
      '<div class="work-tabs">'+Object.keys(G.SAIL_DESIGN_GROUPS).map(function(k){return '<button class="btn" type="button" data-sail-group="'+k+'">'+G.SAIL_DESIGN_GROUPS[k]+'</button>';}).join('')+'</div>'+
      '<label>문양 찾기<input type="search" class="work-search" placeholder="나라·왕가·가문 이름"></label><select class="work-list" size="6" aria-label="돛 문양 목록"></select>'+
      '<div class="work-grade" aria-live="polite"></div><div class="work-note muted"></div>'+
      '<p class="muted small">깃발 등급에 따라 이 배의 항해·해전 속력이 오릅니다. 돛이 여러 장이어도 한 번만 적용되며 소속은 그대로입니다. 유물·문화, 지역, 재구성은 자료에서 착안한 장식입니다.</p></div></div></div>';
    return UI.window({title:sh.name+'호 — 돛 모양·문양',icon:'sail',width:1000,html:html,onClose:function(){if(viewer)viewer.dispose();},
      buttons:[{label:'개조한다',value:'apply',cls:'primary',onClick:function(){var result=D.apply(c,sh,draft);if(!result.ok){UI.toast(result.reason,'coin');return false;}UI.toast(result.cost?'돛 개조 완료 · '+U.num(result.cost)+'닢':'이미 같은 돛입니다.','sail');}},{label:'그만둔다',value:null,cls:'navy'}],
      onBuild:function(el){
        var cv=el.querySelector('canvas'),swatch=el.querySelector('.work-cloth'),drag=null,select=el.querySelector('.work-list'),shape=el.querySelector('.work-shape'),find=el.querySelector('.work-search'),base=el.querySelector('.work-base'),ink=el.querySelector('.work-ink');shape.value=draft.sailShape;
        Array.prototype.forEach.call(shape.options,function(o){o.disabled=!D.canShape(sh.type,o.value);});
        viewer=A.shipExterior(cv,function(live){el.querySelector('.work-rotation').style.display=live?'':'none';});
        cv.onpointerdown=function(e){if(e.isPrimary&&e.button===0){cv.setPointerCapture(e.pointerId);drag=e;}};
        cv.onpointermove=function(e){
          if(!drag||drag.pointerId!==e.pointerId)return;
          var box=cv.getBoundingClientRect();
          viewer.turn((e.clientX-drag.clientX)/box.width,(e.clientY-drag.clientY)/box.height);drag=e;
        };
        cv.onlostpointercapture=function(){drag=null;};
        el.querySelector('.work-whole').onclick=function(){viewer.focus('whole');};
        el.querySelector('.work-zoom').onclick=function(){viewer.focus('sail');};
        function preview(){
          var spec=A.shipLook(sh.type,Object.assign({},sh,draft));
          var form=D.shape(draft.sailShape);if(form.kind)spec.sails=sh.sails.map(function(){return form.kind;});else if(draft.sailShape==='native'&&(sh.sailShape||draft.sailReset))spec.sails=G.SHIP[sh.type].sails.slice();
          viewer.select(spec,true);
          G.SailArt.sample(swatch.getContext('2d'),spec,swatch.width,natural);
          base.value=G.SailArt.field(spec,natural);
          var q=D.quote(c,sh,draft),d=D.design(draft.sailDesign);ink.disabled=d.id==='plain'||d.pattern==='tricolor';el.querySelector('.work-cost').innerHTML=q.blocked?'<span class="warn-text">'+U.esc(q.blocked)+'</span>':q.lines.map(function(l){return '<div>'+l.name+' <span style="float:right">'+U.num(l.cost)+'닢</span></div>';}).join('')+'<div style="margin-top:5px">총 비용 <b>'+U.num(q.total)+'닢</b> · 소지금 '+U.num(s.player.gold)+'닢</div>';
          var current=D.gradeLabel(sh.sailDesign),next=D.gradeLabel(d.id);
          el.querySelector('.work-grade').innerHTML=(current===next?'깃발 ':'현재 '+current+' → ')+'<b>'+next+'</b>';
          el.querySelector('.work-note').textContent=d.name+' — '+d.note;el.querySelector('.work-shape-note').textContent=form.desc;
          U.$$('[data-sail-group]',el).forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.sailGroup===group));b.style.outline=b.dataset.sailGroup===group?'2px solid currentColor':'';});
        }
        function list(){
          var text=find.value.replace(/\s/g,'').toLowerCase();
          var rows=G.SAIL_DESIGNS.filter(function(d){
            return (!d.unavailable||d.id===sh.sailDesign)&&d.group===group&&
              (!text||(d.name+d.note).replace(/\s/g,'').toLowerCase().indexOf(text)>=0);
          });
          // 국적에 맞는 도안을 현재 갈래 맨 위에 모으되, 선택이나 비용은 바꾸지 않는다.
          var home=G.SAIL_HOME[s.player.nation]||[],local=home.map(function(id){
            return rows.find(function(d){return d.id===id;});
          }).filter(Boolean);
          function choice(d){var grade=D.grade(d.id);return (grade?grade+'등급':'기본')+' · '+d.name;}
          select.innerHTML=(local.length?'<optgroup label="출신국 · '+U.esc(G.NATIONS[s.player.nation].name)+'">'+opts(local,choice)+'</optgroup>':'')+
            opts(rows.filter(function(d){return home.indexOf(d.id)<0;}),choice);
          select.value=draft.sailDesign;preview();
        }
        U.$$('[data-sail-group]',el).forEach(function(b){b.onclick=function(){group=b.dataset.sailGroup;find.value='';list();};});
        select.onchange=function(){draft.sailDesign=select.value;draft.sailInk=null;ink.value=D.design(draft.sailDesign).ink;preview();};
        shape.onchange=function(){if(!D.canShape(sh.type,shape.value)){shape.value=draft.sailShape;return;}draft.sailShape=shape.value;draft.sailReset=shape.value==='native';preview();};el.querySelector('.work-reset-shape').onclick=function(){draft.sailShape='native';draft.sailReset=true;shape.value='native';preview();};find.oninput=list;
        base.oninput=function(){draft.sailColor=base.value;preview();};ink.oninput=function(){draft.sailInk=ink.value;preview();};
        el.querySelector('.work-natural').onclick=function(){draft.sailColor=null;preview();};el.querySelector('.work-original-ink').onclick=function(){draft.sailInk=null;ink.value=D.design(draft.sailDesign).ink;preview();};list();
      }}).result;
  };
})(window.G=window.G||{});
