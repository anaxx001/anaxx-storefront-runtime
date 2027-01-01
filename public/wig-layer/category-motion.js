/* Desktop-only looping category rail. Mobile stays native. */
(function(){
  "use strict";
  var media=window.matchMedia("(min-width: 980px)");
  var reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  var records=[],raf=0,last=0,pauseUntil=0;
  function pause(ms){pauseUntil=performance.now()+ms;}
  function button(label,dir,viewport){
    var b=document.createElement("button");b.type="button";b.className="anaxx-category-control";b.setAttribute("aria-label",label);b.textContent=dir<0?"←":"→";
    b.addEventListener("click",function(){viewport.scrollBy({left:dir*Math.max(220,viewport.clientWidth*.58),behavior:reduced.matches?"auto":"smooth"});pause(6500);});
    return b;
  }
  function destroy(r){
    if(!r||!r.track)return;
    r.track.remove();r.controls.remove();
    while(r.group.firstChild)r.viewport.appendChild(r.group.firstChild);
    r.viewport.classList.remove("anaxx-category-rail","anaxx-category-overflow");
    r.viewport.removeAttribute("tabindex");r.viewport.removeAttribute("aria-label");delete r.viewport.dataset.anaxxCategoryReady;
  }
  function update(r){
    if(!r||!r.viewport)return;
    r.width=r.group.scrollWidth;
    var overflow=r.width>r.viewport.clientWidth+4;
    r.viewport.classList.toggle("anaxx-category-overflow",overflow);
    r.controls.hidden=!overflow;
    if(overflow){
      if(!r.clone.isConnected)r.track.appendChild(r.clone);
      r.track.style.width="max-content";
      r.group.style.flex="none";
      r.group.style.justifyContent="";
      r.group.style.paddingRight="";
    }else{
      r.clone.remove();
      r.track.style.width="100%";
      r.group.style.flex="1 1 auto";
      r.group.style.justifyContent="center";
      r.group.style.paddingRight="0";
      r.viewport.scrollLeft=0;
    }
  }
  function setup(section){
    var viewport=section.querySelector(".c-grid");
    if(!viewport||viewport.dataset.anaxxCategoryReady==="1")return;
    var cells=Array.prototype.slice.call(viewport.children).filter(function(n){return n.classList&&n.classList.contains("c-grid__cell");});
    if(cells.length<2)return;
    var group=document.createElement("div");group.className="anaxx-category-group";
    cells.forEach(function(n){group.appendChild(n);});
    var track=document.createElement("div");track.className="anaxx-category-track";track.appendChild(group);viewport.appendChild(track);
    viewport.classList.add("anaxx-category-rail");viewport.setAttribute("tabindex","0");
    viewport.setAttribute("aria-label","Browse store categories. Use left and right arrow keys to scroll.");
    viewport.dataset.anaxxCategoryReady="1";
    var clone=group.cloneNode(true);clone.setAttribute("aria-hidden","true");clone.setAttribute("inert","");
    clone.querySelectorAll("[id]").forEach(function(n){n.removeAttribute("id");});
    clone.querySelectorAll("a,button,[tabindex]").forEach(function(n){n.setAttribute("tabindex","-1");});
    var controls=document.createElement("div");controls.className="anaxx-category-controls";
    controls.appendChild(button("Scroll categories left",-1,viewport));controls.appendChild(button("Scroll categories right",1,viewport));section.appendChild(controls);
    var r={section:section,viewport:viewport,group:group,clone:clone,track:track,controls:controls,width:0,paused:false};records.push(r);
    viewport.addEventListener("mouseenter",function(){r.paused=true;});
    viewport.addEventListener("mouseleave",function(){r.paused=false;pause(900);});
    viewport.addEventListener("focusin",function(){r.paused=true;});
    viewport.addEventListener("focusout",function(e){if(!viewport.contains(e.relatedTarget)){r.paused=false;pause(1200);}});
    viewport.addEventListener("wheel",function(){pause(5000);},{passive:true});
    var drag=null;
    viewport.addEventListener("pointerdown",function(e){
      pause(6000);
      if(e.pointerType!=="mouse"||e.button!==0)return;
      drag={x:e.clientX,left:viewport.scrollLeft,moved:false};
      viewport.style.cursor="grabbing";
    });
    viewport.addEventListener("pointermove",function(e){
      if(!drag)return;
      var dx=e.clientX-drag.x;
      if(Math.abs(dx)>5)drag.moved=true;
      if(drag.moved){viewport.scrollLeft=drag.left-dx;e.preventDefault();}
    });
    function endDrag(){
      if(!drag)return;
      var moved=drag.moved;drag=null;viewport.style.cursor="";
      if(moved){
        var cancel=function(e){e.preventDefault();e.stopPropagation();viewport.removeEventListener("click",cancel,true);};
        viewport.addEventListener("click",cancel,true);
        window.setTimeout(function(){viewport.removeEventListener("click",cancel,true);},0);
      }
      pause(1800);
    }
    viewport.addEventListener("pointerup",endDrag);
    viewport.addEventListener("pointercancel",endDrag);
    viewport.addEventListener("pointerleave",endDrag);
    viewport.addEventListener("keydown",function(e){
      if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;e.preventDefault();
      viewport.scrollBy({left:(e.key==="ArrowRight"?1:-1)*220,behavior:reduced.matches?"auto":"smooth"});pause(6500);
    });
    update(r);
  }
  function tick(now){
    raf=0;if(!media.matches||reduced.matches||document.hidden)return;
    if(!last)last=now;var dt=Math.min(40,now-last);last=now;
    records.forEach(function(r){
      if(!r.viewport||!r.viewport.classList.contains("anaxx-category-overflow")||r.paused||now<pauseUntil)return;
      r.viewport.scrollLeft+=dt*.018;
      if(r.viewport.scrollLeft>=r.width)r.viewport.scrollLeft-=r.width;
    });
    raf=window.requestAnimationFrame(tick);
  }
  function stop(){
    if(raf)window.cancelAnimationFrame(raf);raf=0;last=0;
    records.forEach(destroy);records=[];
  }
  function start(){
    stop();if(!media.matches)return;
    document.querySelectorAll('[aria-labelledby="categories-title"]').forEach(setup);
    records.forEach(update);
    if(!reduced.matches)raf=window.requestAnimationFrame(tick);
  }
  function boot(){
    start();media.addEventListener("change",start);reduced.addEventListener("change",start);
    window.addEventListener("resize",function(){records.forEach(update);},{passive:true});
    document.addEventListener("visibilitychange",function(){
      if(document.hidden&&raf){window.cancelAnimationFrame(raf);raf=0;last=0;}
      else if(!document.hidden&&media.matches&&!reduced.matches&&!raf)raf=window.requestAnimationFrame(tick);
    });
    if("MutationObserver"in window){
      var root=document.getElementById("root")||document.body;
      new MutationObserver(function(){
        if(!media.matches)return;
        document.querySelectorAll('[aria-labelledby="categories-title"]').forEach(function(section){
          if(!section.querySelector(".anaxx-category-rail"))setup(section);
        });
      }).observe(root,{childList:true,subtree:true});
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();
