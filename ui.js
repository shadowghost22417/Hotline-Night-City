'use strict';
// HOTLINE NC — menus, loadout clinic, HUD, results
const $=id=>document.getElementById(id);
const UI={
  screens:['title','loadout','dead','pause','results'],
  show(id){for(const s of this.screens)$(s).classList.toggle('hidden',s!==id)},
  hud(on){$('hud').classList.toggle('hidden',!on);$('tbtns').classList.toggle('hidden',!on);document.body.classList.toggle('playing',on);if(!on)IN.reset()},
  init(){
    const touch=IN.mode==='touch';
    $('titleHint').innerHTML=touch
      ?'LEFT THUMB: MOVE &middot; RIGHT THUMB: AIM &mdash; PUSH TO THE EDGE TO ATTACK, TAP TO STRIKE<br>STAND OVER A DOWNED ENEMY + ATTACK = TAKEDOWN &middot; BARE FISTS: KEEP TAPPING'
      :'WASD MOVE &middot; MOUSE AIM &middot; LMB ATTACK &middot; RMB GRAB / THROW<br>SPACE IMPLANT &middot; E TAKEDOWN (FISTS: KEEP CLICKING) &middot; R RETRY FLOOR &middot; ESC PAUSE';
    const tap=(id,fn)=>$(id).addEventListener('click',e=>{e.preventDefault();SFX.init();SFX.play('click');fn()});
    tap('bStart',()=>{SFX.startMusic();try{const d=document.documentElement;if(IN.mode==='touch'&&d.requestFullscreen)d.requestFullscreen().catch(()=>{})}catch(_){}this.openLoadout()});
    tap('bGo',()=>{saveLoadout();newRun()});
    tap('bDeadLoadout',()=>this.openLoadout());
    $('dead').addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();SFX.init();restartFloor()});
    tap('bResume',()=>resume());
    tap('bPRestart',()=>restartFloor());
    tap('bPLoadout',()=>this.openLoadout());
    tap('bSound',()=>{SFX.setMuted(!SFX.muted);$('bSound').textContent='SOUND: '+(SFX.muted?'OFF':'ON')});
    tap('bPTitle',()=>{G.state='title';this.hud(false);this.show('title')});
    tap('bRetry',()=>newRun());
    tap('bResLoadout',()=>this.openLoadout());
    tap('bResTitle',()=>{G.state='title';this.hud(false);this.show('title')});
    this.buildLoadout();
  },
  openLoadout(){G.state='loadout';this.hud(false);this.show('loadout');this.refreshLoadout()},
  info(name,txt){$('loInfo').innerHTML=`<b>${name}</b><br>${txt}`},
  buildLoadout(){
    const wl=$('loWeapons');wl.innerHTML='';
    for(const id of START_WEAPONS){const W=WEAPONS[id],b=document.createElement('button');b.className='card';b.dataset.w=id;
      b.innerHTML=`<img alt="" src="${spriteURL(weaponSprite(id),4)}"><span><span class="cn">${W.name}</span><span class="cs">${W.stat}</span></span>`;
      b.addEventListener('click',()=>{SFX.init();SFX.play('select');G.loadout.weapon=id;this.info(W.name,W.stat);this.refreshLoadout()});
      wl.appendChild(b)}
    const il=$('loImplants');il.innerHTML='';
    for(const s of SLOTS){const box=document.createElement('div');box.className='slot';
      box.innerHTML=`<div class="sl">${s.name}</div><div class="row2"></div>`;const row=box.lastElementChild;
      for(const id in IMPLANTS){const I=IMPLANTS[id];if(I.slot!==s.id)continue;
        const b=document.createElement('button');b.className='card imp';b.dataset.i=id;
        b.innerHTML=`<img alt="" src="${spriteURL(implantIcon(id),3)}"><span><span class="cn">${I.name}</span><span class="cs">${I.active?'active':'passive'}</span></span><span class="cc">${I.cost}</span>`;
        b.addEventListener('click',()=>{SFX.init();const imp=G.loadout.imp;
          if(imp[s.id]===id){imp[s.id]=null;SFX.play('click')}
          else{const old=imp[s.id];imp[s.id]=id;if(implantLoad(imp)>LOAD_MAX){imp[s.id]=old;SFX.play('deny');b.classList.remove('deny');void b.offsetWidth;b.classList.add('deny');
              this.info('SYSTEM OVERLOAD','Not enough system capacity &mdash; remove another implant first.');return}
            SFX.play('select')}
          this.info(I.name,I.desc);this.refreshLoadout()});
        row.appendChild(b)}
      il.appendChild(box)}
  },
  refreshLoadout(){
    document.querySelectorAll('#loWeapons .card').forEach(b=>b.classList.toggle('sel',b.dataset.w===G.loadout.weapon));
    const imp=G.loadout.imp;document.querySelectorAll('#loImplants .card').forEach(b=>b.classList.toggle('sel',Object.values(imp).includes(b.dataset.i)));
    const l=implantLoad(imp);$('loLoad').textContent=`SYSTEM LOAD ${l}/${LOAD_MAX}`;$('loLoadBar').style.width=(l/LOAD_MAX*100)+'%';
    if(!$('loInfo').innerHTML)this.info('PICK YOUR TOOLS','One weapon to start with. Install cyberware up to the system load limit.');
  },
  _c:{},
  set(id,v){if(this._c[id]!==v){this._c[id]=v;$(id).textContent=v}},
  updateHud(dt){
    const p=G.player;if(!p)return;
    this.set('score',G.score.toLocaleString('en-US'));
    const cb=G.combo>1?G.combo+'x COMBO':'';if(cb!==this._c.combo){this.set('combo',cb);if(cb){const c=$('combo');c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop')}}
    const W=curDef(p);this.set('wName',W.name);
    this.set('wAmmo',W.kind==='gun'?`${p.weapon.ammo} / ${W.ammo}`:p.weapon?'MELEE':'—');
    const nid=G.loadout.imp.nervous;this.set('impName',nid?IMPLANTS[nid].name+(G.chrono>0?' ▶':''):'NO ACTIVE IMPLANT');
    const en=$('energy');en.style.width=Math.round(p.energy)+'%';en.classList.toggle('low',!!nid&&p.energy<IMPLANTS[nid].energy);
    const pas=[];const i=G.loadout.imp;if(i.arms)pas.push(IMPLANTS[i.arms].name);if(i.optics)pas.push(IMPLANTS[i.optics].name);if(i.skin)pas.push('PLATING '+(p.plates?'●':'○'));
    this.set('impPassive',pas.join(' · '));
    $('tImplant').classList.toggle('hidden',!nid);
    $('tImplant').classList.toggle('off',!!nid&&p.energy<IMPLANTS[nid].energy);
    const tapping=!!(p.exec&&p.exec.mode==='tap'&&p.exec.phase!=='end'),ex=!tapping&&p.alive&&!p.exec&&!!findDowned(p)&&!enemyInReach(p),ta=$('tAttack');
    const lab=tapping?'TAP!':ex?'EXECUTE':'ATTACK';
    if(this._c.tA!==lab){this._c.tA=lab;ta.textContent=lab;ta.classList.toggle('exec',ex);ta.classList.toggle('tap',tapping)}
    if(this._c.fl!==G.fi){this._c.fl=G.fi;this.set('floorTag','FLOOR '+(G.fi+1)+'/'+MAPS.length)}
    if(this.msgT>0){this.msgT-=dt;if(this.msgT<=0)$('msg').classList.remove('on')}
  },
  msgT:0,
  msg(t,dur=1.5){const m=$('msg');m.textContent=t;m.classList.add('on');this.msgT=dur},
  lowEnergy(){this.msg('LOW ENERGY',.7)},
  showDead(){$('deadSub').textContent=IN.mode==='touch'?'TAP TO RETRY THIS FLOOR':'PRESS R OR CLICK TO RETRY THIS FLOOR';this.show('dead')},
  showResults(r){
    $('resTable').innerHTML=r.rows.map(([a,b])=>`<div><span>${a}</span><span>${b}</span></div>`).join('')+`<div class="tot"><span>TOTAL</span><span>${r.total.toLocaleString('en-US')}</span></div>`;
    $('resGrade').textContent=r.grade;this.hud(false);this.show('results')},
};
