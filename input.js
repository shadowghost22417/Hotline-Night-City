'use strict';
// HOTLINE NC — input: keyboard + mouse, and floating twin sticks + buttons for iPad / touch
const IN={
  mode:'mouse',keys:{},mouse:{x:0,y:0},held:{atk:false},pr:{},
  L:null,R:null,aim:{active:false,x:1,y:0,fire:false},RAD:60,
  take(k){const v=this.pr[k];this.pr[k]=0;return!!v},
  press(k){this.pr[k]=1},
  endFrame(){this.pr={}},
  move(){
    let x=0,y=0;const k=this.keys;
    if(k.KeyA||k.ArrowLeft)x--;if(k.KeyD||k.ArrowRight)x++;if(k.KeyW||k.ArrowUp)y--;if(k.KeyS||k.ArrowDown)y++;
    if(this.L){x+=this.L.vx;y+=this.L.vy}
    const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}return{x,y}},
  setTouch(){if(this.mode!=='touch'){this.mode='touch';document.body.classList.add('touch')}},
  reset(){this.L=null;this.R=null;this.aim.active=false;this.aim.fire=false;this.held.atk=false;this.updSticks()},
  updSticks(){
    const R=this.RAD,sl=document.getElementById('stickL'),sr=document.getElementById('stickR');
    const place=(el,s,isR)=>{
      if(!s){el.style.display='none';return}
      let dx=s.x-s.ox,dy=s.y-s.oy,l=Math.hypot(dx,dy);const n=Math.min(1,l/R);
      if(isR){this.aim.active=n>.22;if(this.aim.active){this.aim.x=dx/l;this.aim.y=dy/l}this.aim.fire=n>.82;el.classList.toggle('fire',this.aim.fire)}
      else{const m=n<.15?0:Math.min(1,(n-.15)/.5);s.vx=l?dx/l*m:0;s.vy=l?dy/l*m:0}
      el.style.display='block';el.style.left=s.ox+'px';el.style.top=s.oy+'px';
      const k=el.firstElementChild,kl=Math.min(l,R);k.style.transform=`translate(${l?dx/l*kl:0}px,${l?dy/l*kl:0}px)`};
    place(sl,this.L,false);place(sr,this.R,true);
    if(!this.R){this.aim.active=false;this.aim.fire=false}
  },
  init(){
    if(matchMedia('(pointer:coarse)').matches)this.setTouch();
    this.RAD=Math.max(48,Math.min(70,innerHeight*.085));
    const map={Space:'imp',KeyQ:'imp',KeyE:'exe',KeyR:'rst',Escape:'pause',KeyP:'pause',KeyF:'thr',Enter:'any',Tab:'hack',KeyH:'hack',
      Digit1:'qh0',Digit2:'qh1',Digit3:'qh2',Digit4:'qh3'};
    addEventListener('keydown',e=>{
      this.keys[e.code]=true;if(e.repeat)return;
      if(map[e.code])this.press(map[e.code]);this.press('any');
      if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault()});
    addEventListener('keyup',e=>{this.keys[e.code]=false});
    addEventListener('blur',()=>{this.keys={};this.reset()});
    addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){this.mouse.x=e.clientX;this.mouse.y=e.clientY;this.mouse.moved=true;
      if(this.mode!=='mouse'){this.mode='mouse';document.body.classList.remove('touch')}}});
    addEventListener('mouseup',e=>{if(e.button===0)this.held.atk=false});
    addEventListener('contextmenu',e=>e.preventDefault());
    const layer=document.getElementById('touch');
    layer.addEventListener('pointerdown',e=>{
      // scan mode: any tap / click picks a hack target instead of driving a stick
      if(typeof G!=='undefined'&&G.scan){e.preventDefault();if(e.pointerType!=='mouse'||e.button===0)this.scanTap={x:e.clientX,y:e.clientY};
        else if(e.button===1||e.button===2)this.press('hack');return}
      if(e.pointerType==='mouse'&&e.button===1){e.preventDefault();this.press('hack');return}
      if(e.pointerType==='mouse'){this.mouse.x=e.clientX;this.mouse.y=e.clientY;
        if(e.button===0){this.held.atk=true;this.press('atk')}if(e.button===2)this.press('thr');return}
      e.preventDefault();this.setTouch();
      const x=e.clientX,y=e.clientY;
      if(x<innerWidth*.45&&!this.L)this.L={id:e.pointerId,ox:x,oy:y,x,y,vx:0,vy:0};
      else if(x>=innerWidth*.45&&!this.R)this.R={id:e.pointerId,ox:x,oy:y,x,y,t0:performance.now(),moved:0};
      else return;
      try{layer.setPointerCapture(e.pointerId)}catch(_){}
      this.updSticks()});
    layer.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse')return;
      const s=this.L&&this.L.id===e.pointerId?this.L:this.R&&this.R.id===e.pointerId?this.R:null;if(!s)return;
      s.x=e.clientX;s.y=e.clientY;let dx=s.x-s.ox,dy=s.y-s.oy,l=Math.hypot(dx,dy);const R=this.RAD;
      if(s===this.R)s.moved=Math.max(s.moved,l);
      const lim=s===this.L?R:R*1.3;
      if(l>lim){s.ox=s.x-dx/l*lim;s.oy=s.y-dy/l*lim}
      this.updSticks()});
    const up=e=>{
      if(e.pointerType==='mouse'){if(e.button===0)this.held.atk=false;return}
      if(this.L&&this.L.id===e.pointerId)this.L=null;
      if(this.R&&this.R.id===e.pointerId){if(performance.now()-this.R.t0<230&&this.R.moved<14)this.press('atk');this.R=null}
      this.updSticks()};
    layer.addEventListener('pointerup',up);layer.addEventListener('pointercancel',up);
    const bind=(id,k,hold)=>{const b=document.getElementById(id);
      b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(e.pointerType!=='mouse')this.setTouch();
        SFX.init();this.press(k);if(hold)this.held.atk=true;b.classList.add('on')});
      const off=()=>{if(hold)this.held.atk=false;b.classList.remove('on')};
      b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off)};
    bind('tAttack','atk',true);bind('tHack','hack');bind('tThrow','thr');bind('tImplant','imp');bind('tRestart','rst');bind('tPause','pause');
    document.addEventListener('touchmove',e=>{if(!e.target.closest||!e.target.closest('.scroll'))e.preventDefault()},{passive:false});
    // keep the system from treating stick drags as page/window gestures
    for(const id of['touch','tbtns'])document.getElementById(id).addEventListener('touchstart',e=>{e.preventDefault();
      if(id==='touch'&&typeof G!=='undefined'&&G.scan&&e.changedTouches[0]){const t=e.changedTouches[0];this.scanTap={x:t.clientX,y:t.clientY}}},{passive:false});
    document.addEventListener('gesturestart',e=>e.preventDefault());
    document.addEventListener('dblclick',e=>e.preventDefault());
    addEventListener('resize',()=>{this.RAD=Math.max(48,Math.min(70,innerHeight*.085))});
  },
};
