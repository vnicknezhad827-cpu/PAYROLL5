/* Minimal ModalPositionManager: grid, z-index, responsive, a11y */
(function(){
  const MPM = {
    defaults:{
      type:'custom',
      priority:'info',
      position:{position:'center',alignment:'center',offset:{x:0,y:0},responsive:true},
      size:{mode:'medium',maxWidth:1200,maxHeight:'calc(100vh - 32px)'},
      behavior:{closeOnEsc:true,closeOnBackdropClick:true,lockBodyScroll:true,queue:true},
      animation:{enter:{dur:200,ease:'cubic-bezier(0.4,0,0.2,1)',from:.95,to:1},exit:{dur:150,ease:'cubic-bezier(0.4,0,1,1)',from:1,to:.95}},
      accessibility:{role:'dialog',labelledBy:null,describedBy:null}
    },
    modals:new Map(), stack:[], queue:[], listeners:{},
    setDefaults(d){this.defaults=deepMerge(this.defaults,d)},
    registerModal(cfg){const c=normalizeCfg(cfg);const el=byId(c.id);if(!el) return warn('Modal element not found',c.id);
      this.modals.set(c.id,c);applyA11y(el,c);setBaseStyles(el);},
    open(id){const c=this.modals.get(id)||null;const el=byId(id);if(!c||!el) return;
      if(this.stack.length>=3 && c.priority!=='critical' && c.behavior.queue){this.queue.push(id);return}
      const z=calcZIndex(c,this.stack.length);const back=ensureBackdrop(id,z-1);
      el.style.zIndex=z; back.style.zIndex=z-1; back.classList.add('mpm-backdrop');
      el.classList.add('mpm-open'); setSize(el,c); place(el,c);
      animate(el,'enter',c); lockBody(c.behavior.lockBodyScroll);
      const t=document.activeElement; el.__mpmTrigger=t; trapFocus(el);
      back.onclick=()=>{if(c.behavior.closeOnBackdropClick) this.close(id)};
      keyHandler(true,c.behavior.closeOnEsc,()=>this.close(id));
      this.stack.push(id); emit(this,'open',{id});
      observeResize(el,()=>place(el,c)); observeMut(el,()=>place(el,c));
    },
    close(id){const idx=this.stack.indexOf(id);if(idx===-1) return; const el=byId(id);
      animate(el,'exit',this.modals.get(id));
      setTimeout(()=>{el.classList.remove('mpm-open'); removeBackdrop(id);
        this.stack.splice(idx,1); if(this.stack.length===0) lockBody(false);
        keyHandler(false,true,()=>{}); restoreFocus(el); emit(this,'close',{id});
        if(this.queue.length){const next=this.queue.shift(); this.open(next)}
      }, (this.modals.get(id)||this.defaults).animation.exit.dur);
    },
    update(id,partial){const c=this.modals.get(id); if(!c) return; this.modals.set(id,deepMerge(c,partial)); const el=byId(id); if(el&&el.classList.contains('mpm-open')){setSize(el,this.modals.get(id)); place(el,this.modals.get(id))}},
    on(ev,fn){(this.listeners[ev]=this.listeners[ev]||[]).push(fn)},
  };
  function emit(m,ev,data){(m.listeners[ev]||[]).forEach(fn=>{try{fn(data)}catch{}})}
  function byId(id){return document.getElementById(id)}
  function warn(msg,id){console.warn('[MPM]',msg,id)}
  function deepMerge(a,b){if(!b) return a; const o=JSON.parse(JSON.stringify(a)); for(const k in b){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])) o[k]=deepMerge(o[k]||{},b[k]); else o[k]=b[k]} return o}
  function normalizeCfg(cfg){const c=deepMerge(MPM.defaults,cfg); c.id=cfg.id; return c}
  function applyA11y(el,c){el.setAttribute('role',c.accessibility.role||'dialog'); el.setAttribute('aria-modal','true'); if(c.accessibility.labelledBy) el.setAttribute('aria-labelledby',c.accessibility.labelledBy); if(c.accessibility.describedBy) el.setAttribute('aria-describedby',c.accessibility.describedBy)}
  function setBaseStyles(el){el.style.position='fixed'; el.style.top='50%'; el.style.left='50%'; el.style.transform='translate(-50%,-50%)'; el.style.willChange='transform,opacity'; el.style.maxHeight=MPM.defaults.size.maxHeight; el.style.overscrollBehavior='contain'}
  function ensureBackdrop(id,z){let b=document.querySelector(`[data-mpm-backdrop="${id}"]`); if(!b){b=document.createElement('div'); b.dataset.mpmBackdrop=id; b.className='mpm-backdrop'; document.body.appendChild(b)} b.style.zIndex=z; return b}
  function removeBackdrop(id){const b=document.querySelector(`[data-mpm-backdrop="${id}"]`); if(b) b.remove()}
  function calcZIndex(c,count){if(c.priority==='critical') return 1500; const base=1050; return base + count*50}
  function lockBody(on){document.body.style.overflow=on?'hidden':'auto'; document.body.style.touchAction=on?'none':'auto'}
  function setSize(el,c){const w=window.innerWidth; let mw=c.size.maxWidth||1200; let mode=c.size.mode||'medium'; if(c.position.position!=='custom'){el.style.maxHeight=c.size.maxHeight||'calc(100vh - 32px)'}
    if(w<640){ if(mode==='fullscreen'||c.position.position==='bottom') {el.style.width='100vw'; el.style.height='100vh'; el.classList.add('mpm-full');} else {el.style.width='96vw'; el.style.height='auto';}}
    else if(w<1024){ el.style.width='90vw'; el.style.maxWidth=mw+'px'; }
    else if(w<1920){ el.style.width='60vw'; el.style.maxWidth=mw+'px'; }
    else { el.style.width=Math.min(1200, mw)+'px'; }
  }
  function place(el,c){const m=16, safeTop=getSafe('top'), safeBot=getSafe('bottom'); const rect=el.getBoundingClientRect(); const vw=window.innerWidth, vh=window.innerHeight;
    let top=vh/2, left=vw/2, tr='translate(-50%,-50%)';
    if(c.position.position==='top'){ top=m+safeTop+rect.height/2; left=alignX(vw,c); tr='translate(-50%,-50%)'; }
    else if(c.position.position==='bottom'){ top=vh - (m+safeBot+rect.height/2); left=alignX(vw,c); tr='translate(-50%,-50%)'; }
    else if(c.position.position==='custom'){ left=alignX(vw,c)+c.position.offset.x; top=(vh/2)+c.position.offset.y; tr='translate(-50%,-50%)'; }
    else { left=alignX(vw,c); top=vh/2; tr='translate(-50%,-50%)'; }
    el.style.left=left+'px'; el.style.top=top+'px'; el.style.transform=`${tr}`;
  }
  function alignX(vw,c){ if(c.position.alignment==='left'){return Math.round(vw/12*3)} if(c.position.alignment==='right'){return Math.round(vw - vw/12*3)} return Math.round(vw/2) }
  function getSafe(edge){const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`env(safe-area-inset-${edge})`)||0); return isNaN(v)?0:v}
  function animate(el,which,c){const a=(c||MPM.defaults).animation[which]; if(which==='enter'){ el.style.opacity='0'; el.style.transform+=' scale('+a.from+')'; requestAnimationFrame(()=>{el.style.transition=`transform ${a.dur}ms ${a.ease}, opacity ${a.dur}ms ${a.ease}`; el.style.opacity='1'; el.style.transform=el.style.transform.replace(/scale\([^)]*\)/,'scale('+a.to+')')}) } else { el.style.transition=`transform ${a.dur}ms ${a.ease}, opacity ${a.dur}ms ${a.ease}`; el.style.opacity='0'; el.style.transform=el.style.transform.replace(/scale\([^)]*\)/,'scale('+a.to+')') } }
  function trapFocus(el){const sel='a[href],button,textarea,input,select,[tabindex]:not([tabindex="-1"])'; const f=Array.from(el.querySelectorAll(sel)).filter(x=>!x.disabled); if(!f.length)return; let first=f[0],last=f[f.length-1]; setTimeout(()=>first.focus(),0);
    el.__mpmKeyHandler=(e)=>{if(e.key==='Tab'){ if(e.shiftKey&&document.activeElement===first){e.preventDefault(); last.focus()} else if(!e.shiftKey&&document.activeElement===last){e.preventDefault(); first.focus()} }}; el.addEventListener('keydown',el.__mpmKeyHandler);
  }
  function restoreFocus(el){ if(el.__mpmKeyHandler) el.removeEventListener('keydown',el.__mpmKeyHandler); const t=el.__mpmTrigger; if(t && typeof t.focus==='function') setTimeout(()=>t.focus(),0) }
  function keyHandler(on,esc,cb){const h=(e)=>{if(e.key==='Escape'&&esc) cb()}; if(on){document.addEventListener('keydown',h); document.__mpmH=h}else{const hh=document.__mpmH; if(hh) document.removeEventListener('keydown',hh)} }
  let rId=0; function debounce(fn,ms){let t; return (...a)=>{clearTimeout(t); t=setTimeout(()=>fn(...a),ms)}}
  function observeResize(el,cb){const d=debounce(()=>requestAnimationFrame(cb),150); window.addEventListener('resize',d)}
  function observeMut(el,cb){const mo=new MutationObserver(()=>requestAnimationFrame(cb)); mo.observe(el,{childList:true,subtree:true}); el.__mpmMO=mo}
  window.ModalPositionManager=MPM;
})();