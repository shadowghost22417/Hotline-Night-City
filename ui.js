'use strict';
// HOTLINE NC — menus, loadout clinic, HUD, results
const $=id=>document.getElementById(id);
const UI={
  screens:['title','loadout','dead','pause','results'],
  show(id){for(const s of this.screens)$(s).classList.toggle('hidden',s!==id)},
  hud(on){$('hud').classList.toggle('hidden',!on);if(!on){$('hackBar').classList.add('hidden')}$('tbtns').classList.toggle('hidden',!on);document.body.classList.toggle('playing',on);if(!on)IN.reset()},
  init(){
    const touch=IN.mode==='touch';
    $('titleHint').innerHTML=touch
      ?'LEFT THUMB: MOVE &middot; RIGHT THUMB: AIM &mdash; PUSH TO THE EDGE TO ATTACK, TAP TO STRIKE<br>STAND OVER A DOWNED ENEMY + ATTACK = TAKEDOWN &middot; BARE FISTS: KEEP TAPPING<br>HACK: SLOW-MO SCAN &mdash; TAP AN ENEMY, THEN A QUICKHACK'
      :'WASD MOVE &middot; MOUSE AIM &middot; LMB ATTACK &middot; RMB GRAB / THROW<br>SPACE IMPLANT &middot; E TAKEDOWN (FISTS: KEEP CLICKING) &middot; R RETRY FLOOR &middot; ESC PAUSE<br>TAB HACK: CLICK AN ENEMY, THEN 1-4 FOR A QUICKHACK';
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
        b.innerHTML=`<img alt="" src="${spriteURL(implantIcon(id),3)}"><span><span class="cn">${I.name}</span><span class="cs">${I.slot==='deck'?I.ram+' RAM · '+I.slots+' slots':I.active?'active':'passive'}</span></span><span class="cc">${I.cost}</span>`;
        b.addEventListener('click',()=>{SFX.init();const imp=G.loadout.imp;
          if(imp[s.id]===id){imp[s.id]=null;SFX.play('click')}
          else{const old=imp[s.id];imp[s.id]=id;if(implantLoad(imp)>LOAD_MAX){imp[s.id]=old;SFX.play('deny');b.classList.remove('deny');void b.offsetWidth;b.classList.add('deny');
              this.info('SYSTEM OVERLOAD','Not enough system capacity &mdash; remove another implant first.');return}
            SFX.play('select')}
          if(s.id==='deck'){const D=deckDef();G.loadout.hacks=D?G.loadout.hacks.slice(0,D.slots):[]}
          this.info(I.name,I.desc);this.refreshLoadout()});
        row.appendChild(b)}
      il.appendChild(box)}
    // quickhacks slotted into the deck
    const qb=document.createElement('div');qb.className='slot';qb.innerHTML='<div class="sl">QUICKHACKS <b id="qhCount"></b></div><div class="row3"></div>';
    const qr=qb.lastElementChild;
    for(const id in HACKS){const H=HACKS[id],b=document.createElement('button');b.className='card imp';b.dataset.h=id;
      b.innerHTML=`<img alt="" src="${spriteURL(hackIcon(id),3)}"><span><span class="cn">${H.name}</span><span class="cs">${H.ram} RAM · ${H.t}s</span></span>`;
      b.addEventListener('click',()=>{SFX.init();const D=deckDef(),hs=G.loadout.hacks;
        if(!D){SFX.play('deny');this.info('NO CYBERDECK','Install a cyberdeck first, then slot quickhacks into it.');return}
        const i=hs.indexOf(id);if(i>=0){hs.splice(i,1);SFX.play('click')}
        else if(hs.length>=D.slots){SFX.play('deny');b.classList.remove('deny');void b.offsetWidth;b.classList.add('deny');this.info('DECK FULL',`${D.name} holds ${D.slots} quickhacks. Remove one first.`);return}
        else{hs.push(id);SFX.play('select')}
        this.info(H.name,H.desc+` · ${H.ram} RAM`);this.refreshLoadout()});
      qr.appendChild(b)}
    il.appendChild(qb);
  },
  refreshLoadout(){
    document.querySelectorAll('#loWeapons .card').forEach(b=>b.classList.toggle('sel',b.dataset.w===G.loadout.weapon));
    const imp=G.loadout.imp;document.querySelectorAll('#loImplants .card').forEach(b=>b.classList.toggle('sel',Object.values(imp).includes(b.dataset.i)));
    document.querySelectorAll('#loImplants .card[data-h]').forEach(b=>b.classList.toggle('sel',G.loadout.hacks.includes(b.dataset.h)));
    const D=deckDef();$('qhCount').textContent=D?`${G.loadout.hacks.length}/${D.slots}`:'(no deck)';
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
    this.set('wAmmo',W.kind==='gun'?`${p.weapon.ammo} / ${W.ammo}`:W.kind==='throw'?'x '+p.weapon.ammo:p.weapon?'MELEE':'—');
    const nid=G.loadout.imp.nervous;this.set('impName',nid?IMPLANTS[nid].name+(G.chrono>0?' ▶':''):'NO ACTIVE IMPLANT');
    const en=$('energy');en.style.width=Math.round(p.energy)+'%';en.classList.toggle('low',!!nid&&p.energy<IMPLANTS[nid].energy);
    const pas=[];const i=G.loadout.imp;if(i.arms)pas.push(IMPLANTS[i.arms].name);if(i.optics)pas.push(IMPLANTS[i.optics].name);if(i.skin)pas.push('PLATING '+(p.plates?'●':'○'));
    this.set('impPassive',pas.join(' · '));
    $('tImplant').classList.toggle('hidden',!nid);
    $('hudImplant').classList.toggle('offline',G.offline>0);
    const D=deckDef();$('tHack').classList.toggle('hidden',!D);$('tHack').classList.toggle('act',!!G.scan);$('ramBox').classList.toggle('hidden',!D);
    if(D){this.set('ramName',D.name.replace(' DECK','')+' RAM');const k=D.ram+'|'+p.ram+'|'+(G.scan&&G.scan.target?1:0);
      if(this._c.ram!==k){this._c.ram=k;$('ram').innerHTML=Array.from({length:D.ram},(_,i)=>`<i class="${i<p.ram?'on':''}"></i>`).join('')}}
    $('tImplant').classList.toggle('off',!!nid&&p.energy<IMPLANTS[nid].energy);
    const tapping=!!(p.exec&&p.exec.mode==='tap'&&p.exec.phase!=='end'),ex=!tapping&&p.alive&&!p.exec&&!p.carry&&!!findDowned(p)&&!enemyInReach(p),ta=$('tAttack');
    const lab=tapping?'TAP!':p.carry?'THROW':ex?'EXECUTE':'ATTACK';
    if(this._c.tA!==lab){this._c.tA=lab;ta.textContent=lab;ta.classList.toggle('exec',ex);ta.classList.toggle('tap',tapping)}
    if(this._c.fl!==G.fi){this._c.fl=G.fi;this.set('floorTag','FLOOR '+(G.fi+1)+'/'+MAPS.length)}
    if(this.msgT>0){this.msgT-=dt;if(this.msgT<=0)$('msg').classList.remove('on')}
  },
  // quickhack buttons while a target is selected in scan mode
  hackBar(){const bar=$('hackBar'),s=G.scan;
    if(!s||!s.target){bar.classList.add('hidden');bar.innerHTML='';return}
    const p=G.player;bar.innerHTML='';
    hackOptions(s.target).forEach((id,i)=>{const H=HACKS[id],b=document.createElement('button');
      b.className=(p.ram<H.ram||!hackUsable(id,s.target))?'off':'';
      b.innerHTML=`<img alt="" src="${spriteURL(hackIcon(id),3)}"><span>${H.name}</span><span class="r">${H.ram} RAM</span>${IN.mode==='mouse'?`<span class="key">[${i+1}]</span>`:''}`;
      b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();SFX.init();startUpload(id)});
      bar.appendChild(b)});
    bar.classList.remove('hidden')},
  msgT:0,
  msg(t,dur=1.5){const m=$('msg');m.textContent=t;m.classList.add('on');this.msgT=dur},
  lowEnergy(){this.msg('LOW ENERGY',.7)},
  showDead(){$('deadSub').textContent=IN.mode==='touch'?'TAP TO RETRY THIS FLOOR':'PRESS R OR CLICK TO RETRY THIS FLOOR';this.show('dead')},
  showResults(r){
    $('resTable').innerHTML=r.rows.map(([a,b])=>`<div><span>${a}</span><span>${b}</span></div>`).join('')+`<div class="tot"><span>TOTAL</span><span>${r.total.toLocaleString('en-US')}</span></div>`;
    $('resGrade').textContent=r.grade;this.hud(false);this.show('results')},
};
