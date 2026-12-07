'use strict';
// HOTLINE NC — menus, loadout clinic, HUD, results
const $=id=>document.getElementById(id);
const UI={
  screens:['title','missions','style','scene','loadout','dead','pause','results','breach','shop','ending','skills','test'],
  show(id){for(const s of this.screens)$(s).classList.toggle('hidden',s!==id)},
  hud(on){$('hud').classList.toggle('hidden',!on);if(!on){$('hackBar').classList.add('hidden')}$('tbtns').classList.toggle('hidden',!on);document.body.classList.toggle('playing',on);if(!on)IN.reset()},
  init(){
    const touch=IN.mode==='touch';
    $('titleHint').innerHTML=touch
      ?'LEFT THUMB: MOVE &middot; RIGHT THUMB: AIM &mdash; PUSH TO THE EDGE TO ATTACK, TAP TO STRIKE<br>STAND OVER A DOWNED ENEMY + ATTACK = TAKEDOWN &middot; BARE FISTS: KEEP TAPPING<br>HACK: SLOW-MO SCAN &mdash; TAP AN ENEMY, THEN A QUICKHACK'
      :'WASD MOVE &middot; MOUSE AIM &middot; LMB ATTACK &middot; RMB GRAB / THROW<br>SPACE IMPLANT &middot; E TAKEDOWN (FISTS: KEEP CLICKING) &middot; R RETRY FLOOR &middot; ESC PAUSE<br>TAB HACK: CLICK AN ENEMY, THEN 1-4 FOR A QUICKHACK';
    const tap=(id,fn)=>$(id).addEventListener('click',e=>{e.preventDefault();SFX.init();SFX.play('click');fn()});
    // iPad/iPhone: Safari's element fullscreen has a swipe-to-dismiss gesture and an "exit full screen?" prompt that fire
    // while you use the sticks, so never request it there. The home-screen app is real fullscreen without those.
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
    const standalone=navigator.standalone||matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
    if(ios&&!standalone)$('iosHint').innerHTML='FULLSCREEN: SHARE &#8599; &rarr; ADD TO HOME SCREEN, THEN START FROM THE ICON';
    tap('bStart',()=>{SFX.startMusic();try{const d=document.documentElement;if(!ios&&IN.mode==='touch'&&d.requestFullscreen)d.requestFullscreen().catch(()=>{})}catch(_){}this.openMissions()});
    tap('bMsBack',()=>{G.state='title';this.show('title')});
    tap('bStyle',()=>this.openStyle());
    tap('bStBack',()=>{STYLE.save();this.openMissions()});
    this.buildStyle();
    tap('bSkip',()=>CALL.skip());
    $('scene').addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();SFX.init();CALL.tap()});
    $('sceneHint').textContent=touch?'TAP TO CONTINUE':'CLICK OR SPACE TO CONTINUE';
    tap('bGo',()=>{saveLoadout();if(this._mid&&G.floors&&G.ck){this._mid=false;continueWithLoadout()}else newRun()});
    // on the death screen the loadout button needs a second tap: an accidental tap used to throw the whole job away
    tap('bDeadLoadout',()=>{const b=$('bDeadLoadout');if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='TAP AGAIN';return}this.openLoadout('mid')});
    $('dead').addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();SFX.init();restartFloor()});
    tap('bResume',()=>resume());
    tap('bPRestart',()=>restartFloor());
    tap('bPLoadout',()=>this.openLoadout('mid'));
    const zl=()=>$('bZoom').textContent='ZOOM: '+ZOOMS[ZOOM].id;zl();tap('bZoom',()=>{setZoom(ZOOM+1);zl()});
    tap('bSound',()=>{SFX.setMuted(!SFX.muted);$('bSound').textContent='SOUND: '+(SFX.muted?'OFF':'ON')});
    tap('bPTitle',()=>{if(G.walk)WALK.stop();G.state='title';this.hud(false);this.show('title')});
    tap('bRetry',()=>newRun());
    tap('bResLoadout',()=>this.openLoadout());
    tap('bResTitle',()=>{const S=STORY[curMission().id];if(!G.noStory&&S&&S.after&&!PROG.walks[S.after])WALK.start(S.after,()=>this.openMissions());else this.openMissions()});
    tap('bMsTest',()=>this.openTest('missions'));tap('bPTest',()=>this.openTest('pause'));
    tap('tsGod',()=>{TEST.god=!TEST.god;TEST.save();this.testLabels()});
    tap('tsPh',()=>{TEST.noPhantoms=!TEST.noPhantoms;TEST.save();this.testLabels()});
    tap('tsSkip',()=>{if(this._tsFrom!=='pause')return;this.closeTest(true);skipFloor()});
    tap('tsUnlock',()=>{PROG.unlocked=MISSIONS.length;PROG.save();$('tsNote').textContent='ALL JOBS UNLOCKED'});
    tap('tsGlitch',()=>SFX.musGlitch());tap('tsScare',()=>SFX.play('scare'));
    const sel=n=>{SFX.force(n);document.querySelectorAll('#tsTracks button').forEach(b=>b.classList.toggle('on',b.dataset.t===n))};
    for(const n of['menu','fight','clear','boss']){const b=document.createElement('button');b.className='small';b.dataset.t=n;b.textContent=n.toUpperCase();
      b.addEventListener('click',e=>{e.preventDefault();SFX.init();SFX.startMusic();SFX.play('click');sel(n)});$('tsTracks').appendChild(b)}
    $('tsPsyR').addEventListener('input',e=>{const v=e.target.value/100;$('tsPsyV').textContent=v.toFixed(2);SFX.forcePsy(v)});
    tap('bTsBack',()=>this.closeTest());
    this.testLabels();
    tap('bSkills',()=>this.openSkills());tap('bSkBack',()=>this.openMissions());
    document.querySelectorAll('#shTabs button').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();SFX.init();SFX.play('click');this._shTab=b.dataset.t;$('shInfo').innerHTML='';this.buildShop()}));
    tap('bShop',()=>this.openShop(()=>this.openMissions()));tap('bShopLeave',()=>{const f=this._shopClose;this._shopClose=null;if(f)f()});
    this.buildLoadout();
  },
  openMissions(){G.state='missions';this.hud(false);this.show('missions');$('bShop').classList.toggle('hidden',!PROG.walks.market);const sp=spFree();$('bSkills').textContent=sp>0?`SKILLS (${sp})`:'SKILLS';$('bSkills').classList.toggle('glow',sp>0);const list=$('msList');list.innerHTML='';
    MISSIONS.forEach((M,i)=>{const locked=i>=PROG.unlocked,b=document.createElement('button');b.className='ms'+(locked?' locked':'');
      const best=PROG.best[M.id];
      b.innerHTML=`<span class="msN">${i+1}</span><span class="msB"><span class="msT">${locked?'LOCKED':M.name}</span><span class="msD">${locked?'Finish the previous job first.':M.blurb}</span>
        <span class="msF">${M.floors.length} FLOORS${best?` &middot; BEST ${best.toLocaleString('en-US')} &middot; ${PROG.grade[M.id]}`:''}</span></span>`;
      b.addEventListener('click',e=>{e.preventDefault();SFX.init();if(locked){SFX.play('deny');return}SFX.play('select');this.startMission(i)});
      list.appendChild(b)})},
  openStyle(){G.state='style';this.show('style');this.drawStyle();
    // live call portrait: blinks and talks while you pick
    const loop=t=>{if(G.state!=='style')return;const c=$('stFace').getContext('2d');c.imageSmoothingEnabled=false;
      c.drawImage(portrait('you',[0,1,2,1][Math.floor(t/90)%4]*(Math.floor(t/1800)%2),(t%3100)<120?1:0),0,0);requestAnimationFrame(loop)};requestAnimationFrame(loop)},
  buildStyle(){
    const row=(box,label,key,vals,isModel)=>{const lab=isModel===true?CAR_MODELS:isModel;const r=document.createElement('div');r.className='stRow';r.innerHTML=`<span class="stL">${label}</span>`;
      for(const v of vals){const b=document.createElement('button');b.className=isModel?'stM':'stSw';b.dataset.k=key;b.dataset.v=v;
        if(isModel)b.textContent=lab[v];else b.style.background=v;
        b.addEventListener('click',e=>{e.preventDefault();SFX.init();SFX.play('select');STYLE[key]=v;STYLE.apply();this.drawStyle()});r.appendChild(b)}
      $(box).appendChild(r)};
    row('stCharOpts','JACKET','jacket',STYLE_OPTS.jacket);row('stCharOpts','PANTS','pants',STYLE_OPTS.pants);
    row('stCharOpts','HAIR COLOUR','hair',STYLE_OPTS.hair);row('stCharOpts','OPTICS COLOUR','visor',STYLE_OPTS.visor);
    row('stFaceOpts','SKIN','skin',STYLE_OPTS.skin);for(const[k,l]of[['hairstyle','HAIR'],['eyes','EYES'],['chrome','CHROME'],['ink','INK']])row('stFaceOpts',l,k,STYLE_OPTS[k],STYLE_LABELS);
    row('stCarOpts','MODEL','car',Object.keys(CAR_MODELS),true);row('stCarOpts','PAINT','paint',STYLE_OPTS.paint);row('stCarOpts','NEON','neon',STYLE_OPTS.neon)},
  drawStyle(){
    document.querySelectorAll('#style [data-k]').forEach(b=>b.classList.toggle('sel',STYLE[b.dataset.k]===b.dataset.v));
    const c1=$('stChar').getContext('2d');c1.imageSmoothingEnabled=false;c1.clearRect(0,0,72,72);c1.save();c1.translate(36,36);c1.rotate(-Math.PI/2);c1.scale(2.5,2.5);
    c1.drawImage(charSprite('player','fist',''),-12,-12);c1.restore();
    const c2=$('stCar').getContext('2d');c2.imageSmoothingEnabled=false;c2.clearRect(0,0,56,34);c2.drawImage(carSprite(),5,5)},
  startMission(i){const prev=i>0&&STORY[MISSIONS[i-1].id];
    if(prev&&prev.after&&!PROG.walks[prev.after]){WALK.start(prev.after,()=>this.startMission(i));return}   // the story walk you skipped comes first
    G.mi=i;G.noStory=false;const S=STORY[MISSIONS[i].id];SCENE.play('apartment',S&&S.pre,()=>this.openLoadout())},
  // Ito's shop: implants and decks for eddies
  openShop(onClose){this._shopClose=onClose;G.state='shop';this.hud(false);this.show('shop');this.buildShop()},
  buildShop(){$('shEd').textContent='EDDIES  €$ '+PROG.eddies.toLocaleString('en-US');const L=$('shList');L.innerHTML='';
    const tab=this._shTab||'imp';document.querySelectorAll('#shTabs button').forEach(b=>b.classList.toggle('sel',b.dataset.t===tab));
    if(tab==='mod'){for(const id in MODS){const M=MODS[id],own=hasMod(id),b=document.createElement('button');
        b.className='card imp'+(own?' sel':'')+(!own&&PROG.eddies<M.price?' locked':'');
        b.innerHTML=`<img alt="" src="${spriteURL(weaponSprite(M.icon),3)}"><span><span class="cn">${M.name}</span><span class="cs">${own?'FITTED':'€$ '+M.price.toLocaleString('en-US')}</span></span>`;
        b.addEventListener('click',()=>{SFX.init();$('shInfo').innerHTML=`<b>${M.name}</b><br>${M.desc}`;if(own)return;
          if(buyMod(id)){SFX.play('select');this.buildShop();$('shInfo').innerHTML=`<b>${M.name}</b> fitted. Works on every matching weapon you pick up.`}
          else{SFX.play('deny');b.classList.remove('deny');void b.offsetWidth;b.classList.add('deny')}});
        L.appendChild(b)}
      if(!$('shInfo').innerHTML)$('shInfo').innerHTML='<b>ITO</b><br>"Mods fit anything you pick up. Don\'t ask how."';return}
    for(const id in IMPLANTS){const I=IMPLANTS[id];if(I.locked||!I.price)continue;const own=PROG.owns(id),b=document.createElement('button');
      b.className='card imp'+(own?' sel':'')+(!own&&PROG.eddies<I.price?' locked':'');
      b.innerHTML=`<img alt="" src="${spriteURL(implantIcon(id),3)}"><span><span class="cn">${I.name}</span><span class="cs">${own?'OWNED':'€$ '+I.price.toLocaleString('en-US')}</span></span>`;
      b.addEventListener('click',()=>{SFX.init();$('shInfo').innerHTML=`<b>${I.name}</b><br>${I.desc}`;if(own)return;
        if(PROG.buy(id)){SFX.play('select');this.buildShop();$('shInfo').innerHTML=`<b>${I.name}</b> installed at the clinic. Pick it in your loadout.`}
        else{SFX.play('deny');b.classList.remove('deny');void b.offsetWidth;b.classList.add('deny')}});
      L.appendChild(b)}
    if(!$('shInfo').innerHTML)$('shInfo').innerHTML='<b>ITO</b><br>"Cash first. Questions never."'},
  // test mode: cheats + a sound test where every track can be forced (psychosis slider bends it)
  openTest(from){this._tsFrom=from;this._tsState=G.state;G.state='test';this.hud(false);this.show('test');SFX.init();SFX.startMusic();
    $('tsSkip').disabled=from!=='pause'||!!G.walk;$('tsNote').textContent=from==='pause'?(G.walk?'NO FLOOR SKIP ON A STORY WALK':''):'SKIP FLOOR WORKS FROM THE PAUSE MENU IN A JOB';
    $('tsPsyR').value=0;$('tsPsyV').textContent='0';this.testLabels()},
  closeTest(silent){SFX.force(null);SFX.forcePsy(null);document.querySelectorAll('#tsTracks button').forEach(b=>b.classList.remove('on'));
    if(this._tsFrom==='pause'){G.state='paused';if(!silent)this.show('pause')}else this.openMissions()},
  testLabels(){$('tsGod').textContent='GOD MODE: '+(TEST.god?'ON':'OFF');$('tsGod').classList.toggle('on',TEST.god);
    $('tsPh').textContent='PHANTOMS: '+(TEST.noPhantoms?'OFF':'ON');$('tsPh').classList.toggle('on',TEST.noPhantoms);
    document.body.classList.toggle('testmode',TEST.god||TEST.noPhantoms)},
  openSkills(){G.state='skills';this.hud(false);this.show('skills');$('skInfo').innerHTML='<b>SKILL POINTS</b><br>Earned from job grades (F/D 1 · C/B 2 · A 3 · A+ 4) and story walks. Unlock each branch top to bottom.';this.buildSkills()},
  buildSkills(){const T=$('skTree');T.innerHTML='';$('skPts').textContent=`POINTS ${spFree()} / ${spTotal()}`;
    for(const br of SKILL_TREE){const col=document.createElement('div');col.className='skCol';col.style.setProperty('--c',br.col);col.innerHTML=`<h3 style="color:${br.col}">${br.name}</h3>`;
      for(const n of br.nodes){const b=document.createElement('button'),own=hasSkill(n.id),can=canLearn(n.id);b.className='skN'+(own?' own':can?' can':' lock');b.textContent=n.name;
        b.addEventListener('click',e=>{e.preventDefault();SFX.init();$('skInfo').innerHTML=`<b>${n.name}</b><br>${n.desc}`;if(own)return;
          if(learn(n.id)){SFX.play('select');this.buildSkills();$('skInfo').innerHTML=`<b>${n.name}</b> learned.<br>${n.desc}`}else SFX.play('deny')});
        col.appendChild(b)}
      T.appendChild(col)}},
  ending(f){G.state='ending';this.hud(false);this.show('ending');const b=$('bEnd');b.onclick=e=>{e.preventDefault();SFX.init();SFX.play('select');this.openMissions();if(f&&f!==this.openMissions)f()}},
  openLoadout(mid){this._mid=mid==='mid'&&!!(G.floors&&G.ck);G.state='loadout';this.hud(false);this.show('loadout');
    $('bGo').innerHTML=this._mid?'CONTINUE FLOOR '+(G.ck.fi+1)+' &#9654;':'HIT THE FLOOR &#9654;';this.refreshLoadout()},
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
          if(I.locked&&!PROG.deck){SFX.play('deny');this.info('LOCKED','Defeat the Antagonist to tear this deck out of his chassis.');return}
          if(!PROG.owns(id)){SFX.play('deny');this.info(I.name,`Not installed yet. Buy it at Ito's shop in the night market · €$ ${I.price.toLocaleString('en-US')}`);return}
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
    for(const id in HACKS){const H=HACKS[id];if(H.dev||H.pre)continue;const b=document.createElement('button');b.className='card imp';b.dataset.h=id;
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
    document.querySelectorAll('#loImplants .card[data-i]').forEach(b=>{const I=IMPLANTS[b.dataset.i];
      if(!I.locked){const own=PROG.owns(b.dataset.i);b.classList.toggle('locked',!own);
        b.querySelector('.cs').textContent=own?(I.slot==='deck'?I.ram+' RAM · '+I.slots+' slots':I.active?'active':'passive'):'€$ '+I.price.toLocaleString('en-US')+' · ITO';return}
      b.classList.toggle('locked',!PROG.deck);b.querySelector('.cs').textContent=PROG.deck?`${I.ram} RAM · ${I.slots}+1 slots`:'LOCKED · BEAT THE BOSS'});
    document.querySelectorAll('#loImplants .card[data-h]').forEach(b=>b.classList.toggle('sel',G.loadout.hacks.includes(b.dataset.h)));
    const D=deckDef();$('qhCount').textContent=D?`${G.loadout.hacks.length}/${D.slots}`:'(no deck)';
    const l=implantLoad(imp);$('loLoad').textContent=`SYSTEM LOAD ${l}/${LOAD_MAX}`;$('loLoadBar').style.width=(l/LOAD_MAX*100)+'%';
    if(!$('loInfo').innerHTML)this.info('PICK YOUR TOOLS','One weapon to start with. Install cyberware up to the system load limit.');
  },
  _c:{},
  set(id,v){if(this._c[id]!==v){this._c[id]=v;$(id).textContent=v}},
  updateHud(dt){
    const p=G.player;if(!p)return;
    this.set('score',PSY.hudLie()?String(Math.floor(Math.random()*1e6)).padStart(6,'0'):G.score.toLocaleString('en-US'));
    const cb=G.combo>1?G.combo+'x COMBO':'';if(cb!==this._c.combo){this.set('combo',cb);if(cb){const c=$('combo');c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop')}}
    const W=curDef(p);this.set('wName',W.name);
    this.set('wAmmo',W.kind==='gun'?(p.weapon2?`${p.weapon.ammo} + ${p.weapon2.ammo}`:`${p.weapon.ammo} / ${W.ammo}`):W.kind==='throw'?'x '+p.weapon.ammo:p.weapon?'MELEE':'—');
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
    if(this._c.fl!==G.fi){this._c.fl=G.fi;this.set('floorTag','FLOOR '+(G.fi+1)+'/'+G.floors.length)}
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
  showDead(){const b=$('bDeadLoadout');b.classList.remove('arm');b.textContent='CHANGE LOADOUT';$('deadSub').textContent=IN.mode==='touch'?'TAP TO RETRY THIS FLOOR':'PRESS R OR CLICK TO RETRY THIS FLOOR';this.show('dead')},
  showResults(r){
    $('resTable').innerHTML=r.rows.map(([a,b])=>`<div><span>${a}</span><span>${b}</span></div>`).join('')+`<div class="tot"><span>TOTAL</span><span>${r.total.toLocaleString('en-US')}</span></div>`;
    G.state='results';$('resGrade').textContent=r.grade;$('resBest').textContent=curMission().name+' · BEST '+(r.best||r.total).toLocaleString('en-US')+
      (G.mi+1<MISSIONS.length&&PROG.unlocked>G.mi+1?' · NEXT JOB UNLOCKED':'');this.hud(false);this.show('results');
    // grade ladder + what the next grade needs
    const gi=GRADES.findIndex(g=>g[0]===r.grade),nx=GRADES[gi-1];
    $('resLadder').innerHTML=GRADES.slice().reverse().map(g=>`<span class="${g[0]===r.grade?'hit':nx&&g[0]===nx[0]?'next':''}">${g[0]}</span>`).join('');
    $('resNext').textContent=nx?`NEXT GRADE ${nx[0]} AT ${nx[1].toLocaleString('en-US')} · ${(nx[1]-r.total).toLocaleString('en-US')} TO GO · FASTER, LONGER COMBOS, MORE KILL STYLES`:'PERFECT RUN';
    this.replay()},
  // route replay: your path on each floor drawn fast-forward, kills marked
  replay(){const cv=$('resMap'),c=cv.getContext('2d'),fl=G.floors||[];if(!fl.length)return;c.imageSmoothingEnabled=false;
    const id=this._rp=(this._rp||0)+1,t0=performance.now(),per=3.2;
    const step=now=>{if(this._rp!==id||G.state!=='results')return;const t=(now-t0)/1000,fi=Math.floor(t/per)%fl.length,k=Math.min(1,(t%per)/(per*.8));
      const F=fl[fi],lc=F.levelC,s=Math.min(300/lc.width,200/lc.height),ox=(300-lc.width*s)/2,oy=(200-lc.height*s)/2;
      c.fillStyle='#07040d';c.fillRect(0,0,300,200);c.globalAlpha=.55;c.drawImage(lc,ox,oy,lc.width*s,lc.height*s);c.globalAlpha=1;
      const tr=G.trails[fi]||[],n=Math.floor(tr.length*k);c.strokeStyle='#05d9e8';c.lineWidth=2;c.beginPath();
      for(let i=0;i<n;i++){const x=ox+tr[i][0]*s,y=oy+tr[i][1]*s;i?c.lineTo(x,y):c.moveTo(x,y)}c.stroke();
      if(n){const h=tr[n-1];c.fillStyle='#ffffff';c.fillRect(ox+h[0]*s-2,oy+h[1]*s-2,4,4)}
      const km=G.killMarks[fi]||[],kn=Math.ceil(km.length*k);c.fillStyle='#ff2a50';
      for(let i=0;i<kn;i++){const x=Math.round(ox+km[i][0]*s),y=Math.round(oy+km[i][1]*s);c.fillRect(x-2,y-2,1,1);c.fillRect(x-1,y-1,3,3);c.fillRect(x+2,y+2,1,1);c.fillRect(x+2,y-2,1,1);c.fillRect(x-2,y+2,1,1)}
      $('resMapL').textContent=`FLOOR ${fi+1}/${fl.length} · ROUTE + ${km.length} KILLS`;requestAnimationFrame(step)};
    requestAnimationFrame(step)},
};
