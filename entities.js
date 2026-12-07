'use strict';
// HOTLINE NC — player, enemies (AI), doors, bullets, thrown weapons, pickups
const PSPEED=108;
const ETYPES={
  thug:{speed:60,chase:118,weapon:'pipe',r:5.5,react:.32},
  ganger:{speed:52,chase:92,weapon:'pistol',r:5.5,react:.42},
  merc:{speed:48,chase:86,weapon:'smg',r:6,react:.45,armor:1},
  dog:{speed:72,chase:168,weapon:null,r:5,react:.18},
  drone:{speed:66,chase:110,weapon:'pistol',r:4.5,react:.35,fly:true,builtin:true},   // flies over furniture, dies to anything
  heavy:{speed:38,chase:64,weapon:'pistol',r:6.5,react:.5,shield:true},              // riot shield blocks everything from the front
  netrunner:{speed:44,chase:72,weapon:null,r:5.5,react:.4,runner:true},              // keeps distance and hacks you
  boss:{speed:58,chase:80,weapon:null,r:7.5,react:.1,boss:true},                    // THE ANTAGONIST: full-body borg, many attacks, 3 takedowns
  informant:{speed:62,chase:96,weapon:null,r:5.5,react:.2,informant:true},            // never fights, only runs: knock him down and make him talk
};
const KILL_PTS={rail:800,blast:700,turret:600,bisect:700,decap:700,shot:400,shred:500,blunt:500,smash:800,exec:900,bite:400,door:800,fry:800,berserk:700,stab:600,snap:900,zap:900};

function newPlayer(x,y,weapon){
  return{x,y,r:5,a:-Math.PI/2,ma:-Math.PI/2,walk:0,moving:false,alive:true,weapon,cd:0,swingT:0,swingDir:1,
    dashT:0,dashCd:0,dvx:0,dvy:0,leapHit:false,inv:0,plates:hasImp('dermal')?1:0,exec:null,energy:100,
    stepAcc:0,bloody:0,foot:1,anim:null,ram:deckDef()?deckDef().ram:0,ramT:0}}
function spawnEnemy(type,x,y){
  const T=ETYPES[type];
  return{type,x,y,vx:0,vy:0,r:T.r,a:rnd(Math.PI*2),ma:0,state:'idle',react:0,cd:0,aimT:0,burst:0,windup:0,atkCd:0,swingT:0,swingDir:1,
    downT:0,downA:0,stun:0,armor:T.armor||0,weapon:T.weapon?newWeapon(T.weapon):null,path:null,pkey:'',repath:0,
    wait:rnd(.5,2.5),patrol:type==='thug'||type==='dog'||type==='drone',home:{x,y},lx:x,ly:y,sx:x,sy:y,lookT:rnd(1,3),ta:undefined,
    walk:0,moving:false,dead:false,execd:false,_vx:0,_vy:0,fly:!!T.fly,builtin:!!T.builtin,hackCd:rnd(.7,1.3),recoil:0,fallT:0,getT:0,beat:0,blind:0,berserk:0,hp:T.boss?3:1,dashT:0,act:null,bullets:0,talked:false}}

// ---------- movement / collision ----------
function pushDoors(e,isPlayer,speed){
  for(const d of G.doors){
    const[ex,ey]=doorEnd(d),[cx,cy]=segClosest(d.hx,d.hy,ex,ey,e.x,e.y);
    let dx=e.x-cx,dy=e.y-cy,dist=Math.hypot(dx,dy);
    if(dist>=e.r+.5)continue;
    const px=e.x-d.hx,py=e.y-d.hy,perp=-Math.sin(d.a)*px+Math.cos(d.a)*py,side=perp>0?1:-1;
    if(d.locked){}else if(isPlayer){if(speed>20&&Math.abs(d.av)<7){if(Math.abs(d.av)<1){SFX.play('door');e.anim={k:'shove',t:.2,dur:.2}}d.av=-side*11;d.byP=.4}}
    else if(Math.abs(d.av)<3)d.av=-side*3.2;
    if(dist<1e-4){dx=-Math.sin(d.a)*side;dy=Math.cos(d.a)*side;dist=1;e.x=cx;e.y=cy;}
    e.x=cx+dx/dist*(e.r+.5);e.y=cy+dy/dist*(e.r+.5);
  }
}
function moveEnt(e,dt,vx,vy,isPlayer){
  const sp=Math.hypot(vx,vy),dist=sp*dt,n=Math.max(1,Math.ceil(dist/3));
  for(let i=0;i<n;i++){e.x+=vx*dt/n;e.y+=vy*dt/n;pushDoors(e,isPlayer,sp);collideTiles(G.L,e,e.r,e.fly)}
}
function slide(e,dt){const f=Math.pow(.004,dt);e.vx*=f;e.vy*=f;moveEnt(e,dt,e.vx,e.vy,false)}

// ---------- player ----------
function assistAim(p,a,maxDiff,range){
  let best=null,bd=maxDiff;
  for(const e of G.enemies){if(e.dead||e.state==='down')continue;const d=Math.hypot(e.x-p.x,e.y-p.y);if(d>range)continue;
    const ea=Math.atan2(e.y-p.y,e.x-p.x),df=angDiff(a,ea);if(df<bd&&los(G.L,G.doors,p.x,p.y,e.x,e.y)){bd=df;best=ea}}
  return best===null?a:best}
function updatePlayer(dt){
  const p=G.player;if(!p.alive)return;
  if(p.weapon&&p.weapon.id==='bolt'&&p.weapon.ammo<WEAPONS.bolt.ammo)for(let i=G.pickups.length-1;i>=0;i--){const k=G.pickups[i];
    if(k.bolt&&Math.hypot(k.x-p.x,k.y-p.y)<12){G.pickups.splice(i,1);p.weapon.ammo++;SFX.play('pickup');G.popups.push({x:p.x,y:p.y-12,text:'+1 BOLT',t:.6,col:PAL.cyan});break}}
  if(p.chargeT>0){p.chargeT-=dt;if(p.chargeT<=0){const W=curDef(p);if(W.charge&&p.weapon.ammo>0)fireGun(p,W,true)}}
  p.cd-=dt;p.swingT-=dt;p.inv-=dt;p.dashCd-=dt;p.energy=Math.min(100,p.energy+dt*3);
  if(p.anim){p.anim.t-=dt;if(p.anim.t<=0)p.anim=null}
  if(p.exec){updateExec(p,dt);return}
  if(G.walk&&G.walk.frozen){p.moving=false;for(const k of['atk','exe','thr','imp'])IN.take(k);return}
  const mv=IN.move(),ml=Math.hypot(mv.x,mv.y);
  if(IN.mode==='mouse'&&IN.mouse.moved){const w=screenToWorld(IN.mouse.x,IN.mouse.y);p.a=Math.atan2(w.y-p.y,w.x-p.x)}
  else if(IN.aim.active)p.a=assistAim(p,Math.atan2(IN.aim.y,IN.aim.x),.28,330);
  else if(ml>.2)p.a=turnTo(p.a,Math.atan2(mv.y,mv.x),16*dt);
  let vx,vy;
  if(p.dashT>0){
    p.dashT-=dt;vx=p.dvx;vy=p.dvy;if(!p.leapHit)dashHits(p);
    if(p.dashT<=0&&p.leapHit){p.leapHit=false;p.cd=0;meleeSwing(p,curDef(p))}
  }else{const sp=PSPEED*(p.carry?.72:p.shield?.75:1);vx=mv.x*sp;vy=mv.y*sp}
  const ox=p.x,oy=p.y;moveEnt(p,dt,vx,vy,true);
  const d=Math.hypot(p.x-ox,p.y-oy);p.walk+=d*.38;p.moving=d>.05;if(p.moving)p.ma=Math.atan2(p.y-oy,p.x-ox);
  footprints(p,d);
  if(G.scan||G.walk){IN.take('atk');IN.take('exe');IN.take('thr');if(G.walk)IN.take('imp');return}
  if(p.carry)holdCarry(p);
  if(IN.take('exe')&&!p.carry){const dn=findDowned(p);if(dn)startExec(p,dn)}
  if(IN.take('atk')||IN.held.atk&&!p.carry||IN.aim.fire)attack(p);
  if(IN.take('thr')){if(p.shield){throwShield(p)}else if(!tryShield(p)&&!tryCarry(p)&&!tryPickup(p))throwWeapon(p)}
  if(p.shield)holdShield(p);
  if(IN.take('imp'))useImplant(p);
  checkExits(p);
}
function footprints(p,d){
  if(d<=0)return;if(GORE.bloodAt(p.x,p.y))p.bloody=16;
  p.stepAcc+=d;if(p.stepAcc<7)return;p.stepAcc=0;
  if(p.bloody>0){p.bloody--;p.foot*=-1;const a=p.ma,ox=Math.cos(a+Math.PI/2)*2*p.foot,oy=Math.sin(a+Math.PI/2)*2*p.foot;GORE.footprint(p.x+ox,p.y+oy,a,p.bloody/16)}
}
function poseOf(p){
  if(!p.weapon){const u=unarmedDef();return u.pose}
  return WEAPONS[p.weapon.id].pose}
function enemyPose(e){if(e.type==='dog')return'dog';if(e.type==='boss')return'boss';if(e.type==='drone')return'drone';return e.weapon?WEAPONS[e.weapon.id].pose:'fist'}
function findDowned(p){let best=null,bd=17;for(const e of G.enemies){if(e.dead||e.state!=='down')continue;const d=Math.hypot(e.x-p.x,e.y-p.y);if(d<bd){bd=d;best=e}}return best}
function enemyInReach(p){for(const e of G.enemies){if(e.dead||e.state==='down')continue;const d=Math.hypot(e.x-p.x,e.y-p.y);
  if(d<28&&angDiff(p.a,Math.atan2(e.y-p.y,e.x-p.x))<.9)return true}return false}
function attack(p){
  if(p.cd>0||p.dashT>0)return;
  if(IN.mode==='touch'&&!IN.aim.active)p.a=assistAim(p,p.a,1.1,110);
  if(p.carry){throwCarry(p);return}
  if(p.shield&&!(p.weapon&&GUNS_1H.includes(p.weapon.id))){throwShield(p);return}
  const down=findDowned(p);
  if(down&&!enemyInReach(p)){startExec(p,down);return}
  const W=curDef(p);
  if(W.kind==='gun'){
    if(p.weapon2&&p.weapon2.ammo>0){const w=p.weapon;p.weapon=p.weapon2;p.weapon2=w}   // dual wield: guns take turns
    if(p.weapon.ammo>0){if(W.charge){p.chargeT=W.charge;p.cd=W.charge+.05;SFX.play('chrono');GORE.spark(p.x+Math.cos(p.a)*14,p.y+Math.sin(p.a)*14,6,PAL.cyan,40)}else fireGun(p,W)}
    else{SFX.play('empty');p.cd=.3;p.swingT=.16;p.swingDir*=-1;p.anim={k:'bash',t:.16,dur:.16};meleeHit(p,{range:16,arc:1.4,kill:'knock'})}
    return}
  if(W.kind==='throw'){throwProj(p,W);return}
  if(W.id==='blades'){const t=leapTarget(p);
    if(t){const dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy),dur=.1;
      p.a=Math.atan2(dy,dx);p.dashT=dur;p.dvx=dx/d*(d-9)/dur;p.dvy=dy/d*(d-9)/dur;p.leapHit=true;p.inv=Math.max(p.inv,.15);p.cd=W.rate;SFX.play('dash');return}}
  meleeSwing(p,W);
}
function leapTarget(p){let best=null,bd=92;
  for(const e of G.enemies){if(e.dead||e.state==='down')continue;const d=Math.hypot(e.x-p.x,e.y-p.y);
    if(d<30||d>bd)continue;if(angDiff(p.a,Math.atan2(e.y-p.y,e.x-p.x))>.4)continue;if(!los(G.L,G.doors,p.x,p.y,e.x,e.y))continue;bd=d;best=e}
  return best}
function meleeSwing(p,W){p.cd=W.rate;p.swingT=.16;p.swingDir*=-1;p.anim={k:W.pose==='melee'?'swing':'punch',t:.16,dur:.16};
  SFX.play(W.kill==='slice'?'slice':'swing');meleeHit(p,W)}
function meleeHit(p,W){
  const hits=[];
  for(const e of G.enemies){
    if(e.dead||e.held)continue;if(e.state==='down'&&W.kill==='knock')continue;
    const d=Math.hypot(e.x-p.x,e.y-p.y);if(d>W.range+e.r)continue;
    const ea=Math.atan2(e.y-p.y,e.x-p.x);if(angDiff(p.a,ea)>W.arc/2&&d>e.r+5)continue;
    if(!los(G.L,G.doors,p.x,p.y,e.x,e.y))continue;hits.push({e,d,ea})}
  hits.sort((a,b)=>a.d-b.d);
  const list=W.multi?hits:hits.slice(0,1);
  for(const h of list){const e=h.e,silent=e.state!=='alert'&&e.state!=='down'&&!e.fly&&angDiff(e.a,h.ea)<1.1;
    if(silent&&W.kill==='knock'&&!W.zap){ // bare hands from behind: neck snap
      p.anim={k:'snap',t:.3,dur:.3};p.cd=.35;SFX.play('snap');killEnemy(e,'snap',h.ea,{silent:true});continue}
    if(hasSkill('counter')&&e.windup>0&&e.state!=='down'){e.armor=0;e.windup=0;G.popups.push({x:e.x,y:e.y-14,text:'PARRY',t:.8,col:PAL.yellow});G.slow=Math.max(G.slow,.3);SFX.play('clank')}
    hitEnemy(e,W.kill,h.ea,{implant:!!W.implant,silent,zap:!!W.zap});
    if(e.dead&&hasSkill('bloodlust')){p.dashCd=Math.min(p.dashCd,0);p.energy=Math.min(100,p.energy+8)}}
  if(W.id==='chainblade'&&list.length){SFX.play('slice');for(const h of list)if(h.e.dead){GORE.blood(h.e.x,h.e.y,p.a,2.4,50,220);GORE.splat(h.e.x,h.e.y,p.a,1.3)}}
  if(list.length){G.hitstop=Math.max(G.hitstop,.045);G.shake+=2}
}
function fireGun(p,W,charged){
  W=curDef(p);p.weapon.ammo--;p.cd=W.rate*(p.weapon2?.6:1);const calm=hasSkill('deadeye')&&G.t-(p.lastShot||-9)>1;p.lastShot=G.t;if(charged){G.shake+=6;G.flash=.12;G.flashCol='#9fe8f2'}
  const ml=W.pose==='long'?16:12,mx=p.x+Math.cos(p.a)*ml,my=p.y+Math.sin(p.a)*ml;
  for(let i=0;i<W.pellets;i++){const a=p.a+(Math.random()-.5)*W.spread,s=W.speed*rnd(.85,1.1);
    G.bullets.push({x:mx,y:my,vx:Math.cos(a)*s,vy:Math.sin(a)*s,owner:'p',life:W.life*rnd(.85,1.1),kill:W.kill,
      homing:(W.homing||0)*(hasImp('ghost')?2.6:1)+(hasImp('ghost')?1.2:0),pierce:W.pierce||0,heavy:!!W.heavy||calm,ric:hasSkill('ricochet')&&GUNS_1H.includes(W.id)?1:0,wall:W.wall||0,pin:!!W.pin,kk:W.kk,rail:W.id==='rail',bolt:W.id==='bolt'})}
  if(W.silent){for(const b of G.bullets.slice(-W.pellets))b.silent=true;GORE.spark(mx,my,2,'#c8cdd4',50)}
  else{GORE.flash(mx,my,16,'rgba(255,230,140,.9)');GORE.muzzle(mx,my,p.a,W.id==='shotgun');GORE.spark(mx,my,4,PAL.yellow,90)}
  if(!W.pin&&!W.charge)GORE.casing(p.x+Math.cos(p.a)*4,p.y+Math.sin(p.a)*4,p.a,W.id==='shotgun');const big=W.id==='shotgun'||W.id==='revolver'||W.id==='rail';p.anim={k:'shoot',t:big?.16:.09,dur:big?.16:.09};
  makeNoise(p.x,p.y,W.noise);G.shake+=big?5:W.silent?.5:1.5;SFX.play(W.snd||(W.id==='revolver'||W.id==='rail'?'shotgun':W.silent?'whisper':WEAPONS[W.id]&&['pistol','shotgun','smg','whisper'].includes(W.id)?W.id:'pistol'));
  if(W.id==='revolver'||W.id==='rail')SFX.play('clank');
}
function throwWeapon(p){
  if(!p.weapon)return;const a=p.a;
  G.thrown.push({x:p.x+Math.cos(a)*6,y:p.y+Math.sin(a)*6,vx:Math.cos(a)*360,vy:Math.sin(a)*360,w:p.weapon,a,va:26,t:0,live:true});
  p.weapon=p.weapon2||null;p.weapon2=null;p.cd=.15;p.anim={k:'throw',t:.2,dur:.2};SFX.play('throw');
}
function throwProj(p,W){
  p.weapon.ammo--;p.cd=W.rate;p.anim={k:'throw',t:.2,dur:.2};SFX.play('throw');
  const a=p.a,x=p.x+Math.cos(a)*8,y=p.y+Math.sin(a)*8;
  if(W.proj==='knife')G.bullets.push({x,y,vx:Math.cos(a)*430,vy:Math.sin(a)*430,owner:'p',life:.55,kill:'stab',knife:true,silent:true,homing:.8});
  else G.grenades.push({x,y,vx:Math.cos(a)*260,vy:Math.sin(a)*260,z:4,vz:70,t:0,kind:W.proj,a:0});
  if(p.weapon.ammo<=0)p.weapon=null}
// HUMAN SHIELD (skill): grab someone who hasn't clocked you (or is stunned) and hold him between you and the guns
function tryShield(p){if(!hasSkill('shield')||p.carry||p.shield||(p.weapon&&!GUNS_1H.includes(p.weapon.id)))return false;
  let best=null,bd=17;for(const e of G.enemies){if(e.dead||e.held||e.state==='down'||e.fly||e.phantom||['dog','boss','heavy','informant'].includes(e.type))continue;
    const d=Math.hypot(e.x-p.x,e.y-p.y);if(d>bd)continue;const behind=angDiff(e.a,Math.atan2(e.y-p.y,e.x-p.x))<1.3;
    if(e.state==='alert'&&!(e.stun>0)&&!behind)continue;bd=d;best=e}
  if(!best)return false;best.held=true;best.state='held';best.vx=best.vy=0;best.windup=0;p.shield={e:best,hp:3};
  p.anim={k:'grab',t:.16,dur:.16};SFX.play('punch');G.popups.push({x:best.x,y:best.y-14,text:'SHIELD',t:.8,col:PAL.pink});return true}
function holdShield(p){const e=p.shield.e;if(e.dead){p.shield=null;return}e.x=p.x+Math.cos(p.a)*10;e.y=p.y+Math.sin(p.a)*10;e.a=p.a;e.vx=e.vy=0}
function shieldHit(p,ang){const S=p.shield,e=S.e;GORE.blood(e.x,e.y,ang,1,14,120);SFX.play('splat');G.shake+=2;
  if(--S.hp<=0){p.shield=null;e.held=false;killEnemy(e,'shot',ang,{})}}
function throwShield(p){const S=p.shield;if(!S)return;const e=S.e,a=p.a;p.shield=null;e.held=false;e.state='alert';knockdown(e,a);e.vx=Math.cos(a)*260;e.vy=Math.sin(a)*260;
  for(const o of G.enemies)if(o!==e&&!o.dead&&o.state!=='down'&&!o.fly&&Math.hypot(o.x-e.x-Math.cos(a)*14,o.y-e.y-Math.sin(a)*14)<16)knockdown(o,a);
  p.cd=.3;p.anim={k:'shove',t:.2,dur:.2};SFX.play('throw');G.shake+=3}
// Hydraulic Fists only: pick up a downed (alive) enemy or a corpse and hurl it
function tryCarry(p){
  if(p.carry){throwCarry(p);return true}
  if(p.weapon||!hasImp('hydraulic'))return false;
  const e=findDowned(p);
  if(e&&e.type==='boss')return false;
  if(e){e.execd=true;e.carried=true;p.carry={e};}
  else{let best=null,bd=16;for(const b of GORE.bodies){if(b.proj||b.img.width<30)continue;const d=Math.hypot(b.x-p.x,b.y-p.y);if(d<bd){bd=d;best=b}}
    if(!best)return false;p.carry={b:best};best.vx=best.vy=0}
  p.anim={k:'grab',t:.16,dur:.16};SFX.play('pickup');return true}
function holdCarry(p){const c=p.carry,x=p.x+Math.cos(p.a)*9,y=p.y+Math.sin(p.a)*9;
  if(c.e){if(c.e.dead){p.carry=null;return}c.e.x=x;c.e.y=y;c.e.vx=c.e.vy=0;c.e.downA=p.a+Math.PI/2}else{c.b.x=x;c.b.y=y;c.b.vx=c.b.vy=0;c.b.a=p.a+Math.PI/2}}
function dropCarry(p){const c=p.carry;if(!c)return;if(c.e&&!c.e.dead){c.e.execd=false;c.e.carried=false}p.carry=null}
function throwCarry(p){
  const c=p.carry,a=p.a;p.carry=null;let b=c.b;
  if(c.e){c.e.carried=false;if(c.e.dead)return;killEnemy(c.e,'smash',a,{implant:true});b=GORE.bodies[GORE.bodies.length-1]}
  if(!b)return;b.vx=Math.cos(a)*470;b.vy=Math.sin(a)*470;b.smash=true;b.proj=true;b.hit=new Set();b.pooled=true;
  p.cd=.3;p.anim={k:'throw',t:.22,dur:.22};SFX.play('throw');G.shake+=3}
// flying bodies: knock down whoever they hit, smash through glass
function updateFlyingBodies(dt){
  for(const b of GORE.bodies){if(!b.proj)continue;const sp=Math.hypot(b.vx,b.vy);if(sp<70){b.proj=false;continue}
    const nx=b.x+b.vx*dt*1.5,ny=b.y+b.vy*dt*1.5,tx=Math.floor(nx/TS),ty=Math.floor(ny/TS);
    if(tileAt(G.L,tx,ty)===2){breakGlass(tx,ty,b.vx,b.vy);b.vx*=.8;b.vy*=.8}
    for(const e of G.enemies){if(e.dead||e.state==='down'||b.hit.has(e))continue;if(Math.hypot(e.x-b.x,e.y-b.y)>e.r+8)continue;
      b.hit.add(e);const a=Math.atan2(b.vy,b.vx);if(e.fly||e.type==='dog')killEnemy(e,'smash',a,{implant:true});else{knockdown(e,a);G.shake+=4;SFX.play('doorhit')}
      b.vx*=.7;b.vy*=.7}}}
// grenades: bounce, then frag (boom) or EMP
function updateGrenades(dt){
  for(const g of G.grenades){if(g.kind==='missile'){updateMissile(g,dt);continue}
    g.t+=dt;g.vz-=260*dt;g.z+=g.vz*dt;if(g.z<0){g.z=0;g.vz*=-.4;g.vx*=.7;g.vy*=.7}
    const nx=g.x+g.vx*dt,ny=g.y+g.vy*dt,s=v=>v===1||v===2||v===3;
    if(s(tileAtW(G.L,nx,g.y))||hitDoor(G.doors,g.x,g.y,nx,g.y)){g.vx*=-.5;if(g.t>.05)SFX.play('clank')}else g.x=nx;
    if(s(tileAtW(G.L,g.x,ny))||hitDoor(G.doors,g.x,g.y,g.x,ny)){g.vy*=-.5}else g.y=ny;
    const f=Math.pow(.25,dt);g.vx*=f;g.vy*=f;g.a+=dt*Math.hypot(g.vx,g.vy)*.08;
    if(g.t>=1){g.done=1;if(g.kind==='frag')boom(g.x,g.y,34);else empBlast(g.x,g.y,80)}}
  G.grenades=G.grenades.filter(g=>!g.done)}
function updateMissile(g,dt){const p=G.player;g.t+=dt;
  const sp=Math.min(210,110+g.t*140),ta=Math.atan2(p.y-g.y,p.x-g.x);if(p.alive&&g.t>.25)g.a=turnTo(g.a,ta,2.4*dt);
  g.vx=Math.cos(g.a)*sp;g.vy=Math.sin(g.a)*sp;const nx=g.x+g.vx*dt,ny=g.y+g.vy*dt,v=tileAtW(G.L,nx,ny);
  if(Math.random()<.8)GORE.spark(g.x-Math.cos(g.a)*3,g.y-Math.sin(g.a)*3,1,Math.random()<.5?PAL.orange:'#888',30);
  if(v===1||v===2||v===3||hitDoor(G.doors,g.x,g.y,nx,ny)||p.alive&&Math.hypot(p.x-nx,p.y-ny)<p.r+3||g.t>3.2){g.done=1;boom(g.x,g.y,22);return}
  g.x=nx;g.y=ny}
function empBlast(x,y,r){
  GORE.flash(x,y,r,'rgba(5,217,232,.9)');GORE.spark(x,y,60,PAL.cyan,240);SFX.play('chronoEnd');SFX.play('glass');G.flash=.2;G.flashCol='#05d9e8';G.shake+=5;makeNoise(x,y,180);
  G.popups.push({x,y:y-10,text:'EMP',t:.9,col:PAL.cyan});
  for(const e of G.enemies){if(e.dead||Math.hypot(e.x-x,e.y-y)>r)continue;
    if(e.type==='drone'){killEnemy(e,'fry',Math.atan2(e.y-y,e.x-x),{});continue}
    if(e.type==='dog'){e.stun=1;continue}
    if(e.type==='netrunner'){e.blind=5;if(G.intrusion&&G.intrusion.src===e)G.intrusion=null}
    if(e.state!=='down'){e.armor=0;e.stun=Math.max(e.stun,e.type==='heavy'||e.type==='merc'?2.2:1.2);GORE.spark(e.x,e.y,10,PAL.cyan,90)}}
  for(const d of G.devices)if(!d.dead&&(d.dtype==='camera'||d.dtype==='turret')&&Math.hypot(d.x-x,d.y-y)<r){d.off=true;GORE.spark(d.x,d.y,14,PAL.cyan,100)}}
function tryPickup(p){
  let best=-1,bd=18;G.pickups.forEach((k,i)=>{if(k.bolt)return;const d=Math.hypot(k.x-p.x,k.y-p.y);if(d<bd){bd=d;best=i}});
  if(best<0)return false;
  if(hasSkill('dual')&&!p.weapon2&&p.weapon&&GUNS_1H.includes(p.weapon.id)&&GUNS_1H.includes(G.pickups[best].w.id)){p.weapon2=G.pickups.splice(best,1)[0].w;
    p.anim={k:'grab',t:.16,dur:.16};SFX.play('pickup');G.popups.push({x:p.x,y:p.y-14,text:'DUAL',t:.8,col:PAL.yellow});return true}
  const k=G.pickups.splice(best,1)[0],old=p.weapon;p.weapon=k.w;
  if(old)G.pickups.push({x:p.x+rnd(-3,3),y:p.y+rnd(-3,3),w:old,a:rnd(6.28)});
  p.anim={k:'grab',t:.16,dur:.16};SFX.play('pickup');return true}
function dashHits(p){
  for(const e of G.enemies){if(e.dead||e.state==='down')continue;
    if(Math.hypot(e.x-p.x,e.y-p.y)<p.r+e.r+3){const a=Math.atan2(p.dvy,p.dvx);
      if(e.type==='dog')killEnemy(e,'blunt',a,{implant:true});else{knockdown(e,a);G.shake+=3}}}}
// ---------- takedowns ----------
// The player mounts the downed enemy's chest. Bare fists: every tap is one punch until the face gives in.
// Everything else plays a short raise/strike sequence.
function execPlan(p,e){
  const W=curDef(p);
  if(W.kind==='gun'&&p.weapon.ammo>0)return{mode:'auto',style:'shoot',n:1,raise:.26,kill:'exec'};
  if(W.kind==='gun')return{mode:'auto',style:'bash',n:3,raise:.16,kill:'exec'};
  if(W.kind==='throw')return{mode:'auto',style:W.id==='knives'?'stab':'bash',n:2,raise:.18,kill:W.id==='knives'?'decap':'exec'};
  if(W.id==='katana')return{mode:'auto',style:'plunge',n:1,raise:.32,kill:'decap'};
  if(W.id==='baton')return{mode:'auto',style:'bash',n:1,raise:.22,kill:'zap'};
  if(W.id==='chainblade')return{mode:'auto',style:'stab',n:2,raise:.2,kill:'shred'};
  if(W.id==='pipe')return{mode:'auto',style:'bash',n:2,raise:.22,kill:'exec'};
  if(W.id==='blades'||W.id==='wire')return{mode:'auto',style:'stab',n:2,raise:.13,kill:'decap'};
  if(W.id==='hfists')return{mode:'auto',style:'slam',n:1,raise:.34,kill:'exec'};
  return{mode:'tap',style:'punch',n:e.type==='boss'?8:e.type==='merc'?7:5,raise:0,kill:'exec'};
}
function startExec(p,e){
  if(e.type==='informant'&&!e.talked){if(othersAlive()){if(!(G.noTalkT>G.t)){G.noTalkT=G.t+1.2;UI.msg('CLEAR THE FLOOR FIRST',1.2);SFX.play('deny')}return}interrogate(e);return}
  const plan=execPlan(p,e);if(hasSkill('irongrip')){plan.raise*=.6;if(plan.mode==='tap')plan.n=Math.max(2,plan.n-2)}
  p.exec=Object.assign({e,hits:0,phase:'mount',t:.12,fx:p.x,fy:p.y,fr:'',q:0,cool:0,strikeT:0},plan);
  e.execd=true;e.vx=0;e.vy=0;e.beat=0;p.a=Math.atan2(e.y-p.y,e.x-p.x);p.anim=null;SFX.play('swing');
}
function mountPos(e){return{x:e.x+Math.cos(e.downA)*2,y:e.y+Math.sin(e.downA)*2}}
function updateExec(p,dt){
  const x=p.exec,e=x.e;
  if(e.dead&&x.phase!=='end'){p.exec=null;return}
  x.t-=dt;x.strikeT-=dt;x.cool-=dt;
  if(x.mode==='tap'&&(IN.take('atk')|IN.take('exe')))x.q=Math.min(2,x.q+1);
  const M=mountPos(e);
  if(x.phase==='mount'){const k=1-Math.max(0,x.t)/.12;p.x=x.fx+(M.x-x.fx)*k;p.y=x.fy+(M.y-x.fy)*k;p.a=turnTo(p.a,e.downA,dt*22);
    if(x.t<=0){p.a=e.downA;if(x.mode==='tap'){x.phase='tap';x.q=Math.max(x.q,1)}else{x.phase='raise';x.t=x.raise}}return}
  if(x.phase!=='end'){p.x=M.x;p.y=M.y;p.a=e.downA}
  if(x.phase==='tap'){
    if(x.q>0&&x.cool<=0){x.q--;x.cool=.07;x.strikeT=.09;x.hits++;x.fr=x.fr==='L'?'R':'L';execHit(p,x)}
    return}
  if(x.phase==='raise'&&x.t<=0){x.phase='strike';x.t=.09;x.hits++;x.strikeT=.09;x.fr=x.fr==='L'?'R':'L';execHit(p,x)}
  else if(x.phase==='strike'&&x.t<=0){x.phase='raise';x.t=x.raise*.75}
  else if(x.phase==='end'&&x.t<=0){p.exec=null;collideTiles(G.L,p,p.r)}
}
function execHit(p,x){
  const e=x.e,final=x.hits>=x.n,hx=e.x+Math.cos(e.downA)*11,hy=e.y+Math.sin(e.downA)*11;e.beat=x.hits;
  switch(x.style){
    case 'punch':SFX.play(final?'crunch':'punch');GORE.blood(hx,hy,rnd(6.28),6.28,6+x.hits*4,70+x.hits*14);
      if(x.hits>=2)GORE.splat(hx+rnd(-2,2),hy+rnd(-2,2),rnd(6.28),.3+x.hits*.07);
      G.shake+=1.5+x.hits*.6;G.hitstop=Math.max(G.hitstop,.035);
      G.popups.push({x:hx+rnd(-4,4),y:hy-6,text:final?'!!':String(x.hits),t:.35,col:'#ffffff'});break;
    case 'shoot':{const W=curDef(p);SFX.play(W.silent?'whisper':p.weapon.id==='shotgun'?'shotgun':'pistol');p.weapon.ammo--;makeNoise(p.x,p.y,W.noise);
      const ml=W.pose==='long'?14:10;GORE.muzzle(p.x+Math.cos(p.a)*ml*.6,p.y+Math.sin(p.a)*ml*.6,p.a,W.id==='shotgun');GORE.casing(p.x,p.y,p.a,W.id==='shotgun');
      GORE.blood(hx,hy,p.a,1.6,40,170);GORE.splat(hx,hy,p.a,1.1);G.shake+=5;break}
    case 'plunge':case 'stab':SFX.play('slice');GORE.blood(hx,hy,rnd(6.28),6.28,24,140);GORE.splat(hx,hy,rnd(6.28),.8);G.shake+=3;break;
    case 'slam':SFX.play('crunch');SFX.play('splat');GORE.blood(hx,hy,0,6.28,70,190);GORE.splat(hx,hy,rnd(6.28),1.4);G.shake+=9;G.flash=.15;G.flashCol='#ff2340';break;
    default:SFX.play('crunch');GORE.blood(hx,hy,rnd(6.28),6.28,26,120);GORE.splat(hx,hy,rnd(6.28),.7);G.shake+=3.5;
  }
  G.hitstop=Math.max(G.hitstop,final?.07:.045);
  if(final&&e.type==='boss'&&e.hp>1){ // he gets back up
    e.hp--;e.execd=false;e.state='alert';e.stun=.7;e.getT=.3;e.dashCd=1;e.aimT=.3;x.phase='end';x.t=.16;p.cd=.25;
    e.vx=Math.cos(e.downA)*-60;e.vy=Math.sin(e.downA)*-60;SFX.play('clank');GORE.spark(e.x,e.y,30,PAL.red,160);G.shake+=7;
    UI.msg(e.hp===1?'ONE MORE TIME':'HE GETS BACK UP',1.4);G.popups.push({x:e.x,y:e.y-16,text:e.hp+' LEFT',t:1.2,col:PAL.red});
    for(let i=0;i<1;i++){const a=rnd(6.28),d=spawnEnemy('drone',e.x+Math.cos(a)*30,e.y+Math.sin(a)*30);collideTiles(G.L,d,d.r,true);d.state='alert';d.lx=p.x;d.ly=p.y;G.enemies.push(d)}
    if(G.ck)G.ck.bossHp=e.hp;   // boss checkpoint: dying now doesn't give him his takedowns back
    G.popups.push({x:e.x,y:e.y-26,text:'DRONE DEPLOYED',t:1.2,col:PAL.yellow});G.cleared=false;return}
  if(final){killEnemy(e,x.kill,e.downA,{implant:!!curDef(p).implant,bossFinal:true});x.phase='end';x.t=.16;p.cd=.25}
}
// pose / weapon angle of the player while executing
function execAnim(p,o){
  const x=p.exec,pose=poseOf(p),unarmed=!p.weapon,melee=pose==='melee';
  if(x.phase==='mount'){o.fr='G';return o}
  if(x.phase==='tap'||x.phase==='end'&&x.mode==='tap'){if(x.strikeT>0){o.fr=x.fr;o.off=1;o.twist=(x.fr==='L'?-1:1)*.12}else o.fr=x.cool>-.25?'':'U';return o}
  const k=x.phase==='raise'?1-Math.max(0,x.t)/x.raise:1;
  if(x.phase==='raise'){
    o.twist=-.22*k;
    if(unarmed)o.fr='U';
    else if(x.style==='shoot'){o.off=-.5*k;o.wa=-.05}
    else o.wa=(melee?-.5:0)-(melee?1.9:1.3)*k;
  }else{ // strike / end
    o.twist=.14;
    if(unarmed){o.fr=x.fr;o.off=1.5}
    else if(x.style==='shoot'){o.off=x.phase==='end'?0:-2.5}
    else if(x.style==='plunge'){o.wa=.05;o.wsx=.4;o.off=2}   // blade driven straight down: foreshortened
    else{o.wa=.25;o.wsx=.65;o.off=1}
  }
  return o}
function hurtPlayer(kind,ang){
  const p=G.player;if(!p.alive)return'miss';
  if(p.inv>0||p.dashT>0)return'inv';
  if(TEST.god){p.inv=.4;GORE.spark(p.x,p.y,16,PAL.yellow,120);G.popups.push({x:p.x,y:p.y-12,text:'GOD',t:.6,col:PAL.yellow});SFX.play('plate');return'inv'}
  if(ang!==undefined)G.hurt.push({a:ang+Math.PI,t:1});   // damage direction indicator
  if(p.plates>0){p.plates--;p.inv=.8;GORE.spark(p.x,p.y,28,PAL.cyan,170);SFX.play('plate');G.flash=.3;G.flashCol='#05d9e8';G.shake+=5;UI.msg('PLATING SHATTERED',1);return'plate'}
  killPlayer(kind,ang);return'dead'}
function killPlayer(kind,ang){
  const p=G.player;p.alive=false;if(p.exec&&!p.exec.e.dead)p.exec.e.execd=false;p.exec=null;dropCarry(p);
  if(navigator.vibrate)try{navigator.vibrate(120)}catch(_){}
  const k=kind==='shot'?(Math.random()<.4?'decap':'shot'):kind==='bite'?'bite':kind==='smash'?'smash':'blunt';
  corpseFX(p.x,p.y,k,ang,'player');
  if(p.weapon){G.pickups.push({x:p.x,y:p.y,w:p.weapon,a:rnd(6.28)});p.weapon=null}
  if(p.weapon2){G.pickups.push({x:p.x+4,y:p.y,w:p.weapon2,a:rnd(6.28)});p.weapon2=null}
  if(p.shield){const e=p.shield.e;p.shield=null;e.held=false;knockdown(e,ang)}
  G.hitstop=.1;G.shake+=9;G.flash=.45;G.flashCol='#ff2340';G.glitch=.3;SFX.play('death');
  G.state='dead';G.deadT=0;if(G.chrono>0){G.chrono=0;SFX.chrono(false)}
}

// ---------- enemies ----------
function alertEnemy(e){if(e.state!=='alert'){e.state='alert';e.aimT=.3;e.react=0;if(e.type==='dog')bark(e)}}
function bark(e){if(e.barkT>0)return;e.barkT=4;SFX.play('bark');G.popups.push({x:e.x,y:e.y-10,text:'WOOF',t:.7,col:PAL.yellow});
  for(const o of G.enemies){if(o===e||o.dead||o.state==='down'||o.state==='alert')continue;
    if(Math.hypot(o.x-e.x,o.y-e.y)<200){o.state='search';o.sx=e.lx;o.sy=e.ly;o.lookT=3;o.path=null}}}
function makeNoise(x,y,r){
  for(const e of G.enemies){if(e.dead||e.state==='down'||e.state==='alert')continue;
    if(Math.hypot(e.x-x,e.y-y)<r){e.state='search';e.sx=x;e.sy=y;e.lookT=2.5;e.path=null}}}
function knockdown(e,ang){
  if(e.dead)return;if(e.phantom){PSY.vanish(e);return}e.act=null;e.dashT=0;e.state='down';e.downT=e.type==='informant'&&!e.talked?99:2.8;e.fallT=.22;e.beat=0;e.downA=ang;e.vx=Math.cos(ang)*140;e.vy=Math.sin(ang)*140;e.windup=0;e.path=null;e.execd=false;
  SFX.play('punch');GORE.blood(e.x,e.y,ang,.8,6,60)}
function hitEnemy(e,kill,ang,o={}){
  if(e.dead)return;
  if(e.type==='drone'){killEnemy(e,kill==='knock'?'blunt':kill,ang,o);return}
  if(e.type==='boss'){if(e.state==='down')return;alertEnemy(e);
    if(kill==='shot'||kill==='stab'||kill==='shred'||e.dashT>0){ // bullets bounce off the chrome; enough of them stagger him
      GORE.spark(e.x-Math.cos(ang)*6,e.y-Math.sin(ang)*6,8,'#ffffff',150);SFX.play('clank');
      if(++e.bullets>=6&&e.dashT<=0){e.bullets=0;knockdown(e,ang);e.downT=2.4}return}
    knockdown(e,ang);e.downT=1.9;return}
  if(e.type==='informant'&&!e.talked){if(e.state!=='down')knockdown(e,ang);return}
  if(e.type==='heavy'&&o.heavy&&e.state!=='down'&&angDiff(e.a,ang+Math.PI)<1.15){GORE.spark(e.x+Math.cos(e.a)*7,e.y+Math.sin(e.a)*7,16,PAL.yellow,180);SFX.play('clank')}
  else if(e.type==='heavy'&&e.state!=='down'&&kill!=='smash'&&angDiff(e.a,ang+Math.PI)<1.15){ // hit the shield
    GORE.spark(e.x+Math.cos(e.a)*7,e.y+Math.sin(e.a)*7,10,PAL.yellow,130);SFX.play('clank');e.vx=Math.cos(ang)*50;e.vy=Math.sin(ang)*50;alertEnemy(e);return}
  if(kill==='knock'){
    if(e.type==='dog'){killEnemy(e,'blunt',ang,o);return}
    if(e.state==='down')return;
    if(o.zap){GORE.spark(e.x,e.y,12,PAL.cyan,110);SFX.play('zap');e.armor=0;knockdown(e,ang);return}
    if(e.armor>0){e.armor--;e.stun=.45;e.vx=Math.cos(ang)*90;e.vy=Math.sin(ang)*90;GORE.spark(e.x,e.y,10,PAL.yellow);SFX.play('clank');alertEnemy(e);return}
    knockdown(e,ang);return}
  if(o.silent){killEnemy(e,kill,ang,o);return}
  if(e.armor>0&&e.state!=='down'&&!o.heavy&&(kill==='shot'||kill==='blunt')){
    e.armor--;e.stun=.45;e.vx=Math.cos(ang)*90;e.vy=Math.sin(ang)*90;GORE.spark(e.x,e.y,14,PAL.yellow,140);SFX.play('clank');alertEnemy(e);return}
  killEnemy(e,kill,ang,o);
}
function killEnemy(e,kill,ang,o={}){
  if(e.dead)return;if(e.phantom){PSY.vanish(e);return}
  if(e.type==='boss'&&!o.bossFinal){if(e.state!=='down'){knockdown(e,ang);e.downT=2.4}return}
  if(e.type==='informant'&&!e.talked){if(e.state!=='down')knockdown(e,ang);return}
  if(e.type==='boss'){UI.msg('THE ANTAGONIST IS SCRAP',3);G.score+=3000;G.popups.push({x:e.x,y:e.y-20,text:'+3000',t:1.6,col:PAL.yellow});G.flash=.4;G.flashCol='#ffffff';
    GORE.spark(e.x,e.y,80,PAL.red,260);GORE.spark(e.x,e.y,40,'#ffffff',200);for(let i=0;i<10;i++)GORE.gib(e.x,e.y,rnd(6.28),rnd(80,220),'chip','drone');
    SFX.play('shotgun');G.shake+=12;if(PROG.unlockDeck())setTimeout(()=>UI.msg('RED TEMPEST DECK ACQUIRED',3),2600)}
  if(e.type==='dog'){GORE.spark(e.x,e.y,22,PAL.yellow,170);GORE.spark(e.x,e.y,10,PAL.cyan,110);for(let i=0;i<4;i++)GORE.gib(e.x,e.y,rnd(6.28),rnd(60,160),'chip','drone');SFX.play('clank')}
  e.dead=true;e.state='dead';e.carried=false;if(navigator.vibrate)try{navigator.vibrate(25)}catch(_){}
  let k=kill;if(k==='slice')k=Math.random()<.5?'bisect':'decap';if(k==='knock')k='blunt';
  corpseFX(e.x,e.y,e.type==='drone'?'wreck':k,ang,e.type);
  if(G.intrusion&&G.intrusion.src===e)G.intrusion=null;
  if(e.weapon&&!e.builtin){G.thrown.push({x:e.x,y:e.y,vx:Math.cos(ang)*70+rnd(-20,20),vy:Math.sin(ang)*70+rnd(-20,20),w:e.weapon,a:rnd(6.28),va:10,t:.5,live:false});e.weapon=null}
  addKill(e,o.door?'door':o.kk||(o.berserk?'berserk':k),o.berserk?{implant:true}:o);
}
// THE ANTAGONIST: every attack is telegraphed. Booster charge (red line) · arm-cannon burst (orange fan) ·
// micro-missiles (crosshair on you) · ground slam (red ring). Faster with every takedown, drones after each one.
function bossAI(e,p,d,ap,dt){
  const rage=e.hp<=1?1.35:e.hp===2?1.15:1;
  for(const k of['cdDash','cdGun','cdRkt','cdSlam'])e[k]=(e[k]??rnd(.6,1.6))-dt*rage;
  const A=e.act,still={vx:0,vy:0};
  if(A){A.t-=dt*(A.ph===0?rage*.9+.1:1);
    switch(A.k){
      case 'dash':
        if(A.ph===0){e.a=turnTo(e.a,ap,2.4*dt);if(A.t<=0){A.ph=1;A.t=.38;A.a=e.a;e.dashHit=false;SFX.play('dash')}return still}
        e.a=A.a;e.dashT=A.t;GORE.spark(e.x,e.y,3,PAL.red,40);
        if(!e.dashHit&&Math.hypot(p.x-e.x,p.y-e.y)<e.r+p.r+6){e.dashHit=true;SFX.play('crunch');hurtPlayer('smash',A.a)}
        for(const o of G.enemies)if(o!==e&&!o.dead&&o.state!=='down'&&!o.fly&&Math.hypot(o.x-e.x,o.y-e.y)<e.r+o.r+3)knockdown(o,A.a);
        if(A.t<=0){e.act=null;e.dashT=0;e.atkCd=.5}return{vx:Math.cos(A.a)*400,vy:Math.sin(A.a)*400};
      case 'gun':e.a=turnTo(e.a,ap,(A.ph?1.6:4)*dt);
        if(A.ph===0){if(A.t<=0){A.ph=1;A.t=1;A.n=0;A.cd=0}return still}
        A.cd-=dt;if(A.cd<=0&&A.n<7){A.cd=.11;A.n++;bossShoot(e)}if(A.t<=0)e.act=null;return still;
      case 'rkt':e.a=turnTo(e.a,ap,3*dt);if(A.t<=0){for(let i=0;i<2;i++){const a=e.a+(i-.5)*.9;
          G.grenades.push({x:e.x+Math.cos(a)*10,y:e.y+Math.sin(a)*10,vx:Math.cos(a)*85,vy:Math.sin(a)*85,z:0,vz:0,t:0,kind:'missile',a})}
        SFX.play('throw');SFX.play('dash');e.act=null}return still;
      case 'slam':if(A.t<=0){bossSlam(e);e.act=null;e.atkCd=.6}return still;
    }}
  if(d<40&&e.cdSlam<=0){e.act={k:'slam',t:.8,T:.8};e.cdSlam=rnd(4.5,6.5);SFX.play('alert');return still}
  if(d>55&&d<240){const o=[];if(e.cdDash<=0)o.push('dash');if(e.cdGun<=0)o.push('gun');if(e.cdRkt<=0&&d>90)o.push('rkt');
    if(o.length){const k=pick(o);SFX.play('alert');e.act={k,t:k==='rkt'?.9:k==='gun'?.8:.85,ph:0};
      e[{dash:'cdDash',gun:'cdGun',rkt:'cdRkt'}[k]]=k==='rkt'?rnd(8.5,11):k==='gun'?rnd(5.5,7.5):rnd(4.5,6.5);return still}}
  return null}
function bossMuzzle(e){const s=1.45,lx=13*s,ly=-9*s,c=Math.cos(e.a),n=Math.sin(e.a);return{x:e.x+lx*c-ly*n,y:e.y+lx*n+ly*c}}
function bossShoot(e){const m=bossMuzzle(e),p=G.player,a=Math.atan2(p.y-m.y,p.x-m.x)+rnd(-.28,.28);
  G.bullets.push({x:m.x,y:m.y,vx:Math.cos(a)*250,vy:Math.sin(a)*250,owner:'e',src:e,life:1.3,kill:'shot'});
  GORE.muzzle(m.x,m.y,a,true);GORE.casing(e.x,e.y,e.a,false);e.recoil=.1;SFX.play('smg');makeNoise(e.x,e.y,250)}
function bossSlam(e){const p=G.player,R=46;
  SFX.play('crunch');SFX.play('shotgun');G.shake+=12;G.flash=.2;G.flashCol='#ff2340';GORE.flash(e.x,e.y,R,'rgba(255,60,80,.8)');
  for(let i=0;i<40;i++){const a=i/40*6.28;GORE.spark(e.x+Math.cos(a)*R*.8,e.y+Math.sin(a)*R*.8,1,PAL.red,60)}
  pdisc(GORE.g,e.x,e.y,R*.5,'rgba(10,6,8,.35)');
  if(p.alive&&Math.hypot(p.x-e.x,p.y-e.y)<R)hurtPlayer('smash',Math.atan2(p.y-e.y,p.x-e.x));
  for(const o of G.enemies)if(o!==e&&!o.dead&&o.state!=='down'&&!o.fly&&Math.hypot(o.x-e.x,o.y-e.y)<R)knockdown(o,Math.atan2(o.y-e.y,o.x-e.x))}
function nearGun(e){let best=null,bd=90;for(const k of G.pickups){if(k.bolt||WEAPONS[k.w.id].kind!=='gun'||!(k.w.ammo>0))continue;
  const d=Math.hypot(k.x-e.x,k.y-e.y);if(d<bd&&los(G.L,G.doors,e.x,e.y,k.x,k.y)){bd=d;best=k}}return best}
function noticeBodies(e,dt){e.bodyT=(e.bodyT||0)-dt;if(e.bodyT>0)return;e.bodyT=.25;
  for(const b of GORE.bodies){if(b.noticed||b.proj||b.img.width<30)continue;const dx=b.x-e.x,dy=b.y-e.y,d=Math.hypot(dx,dy);
    if(d>150||angDiff(e.a,Math.atan2(dy,dx))>1.1||!los(G.L,G.doors,e.x,e.y,b.x,b.y))continue;
    b.noticed=true;e.state='search';e.sx=b.x;e.sy=b.y;e.lookT=3.5;e.path=null;SFX.play('alert');
    G.popups.push({x:e.x,y:e.y-12,text:'?!',t:.8,col:PAL.yellow});return}}
function canSee(e,p){
  if(e.blind>0)return false;
  const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy);if(d>300)return false;
  if(e.state!=='alert'&&d>45&&angDiff(e.a,Math.atan2(dy,dx))>1.25)return false;
  return los(G.L,G.doors,e.x,e.y,p.x,p.y)}
function followTo(e,tx,ty,speed,dt){
  e._vx=0;e._vy=0;
  if(Math.hypot(tx-e.x,ty-e.y)<6)return true;
  e.repath-=dt;const key=Math.floor(tx/TS)+','+Math.floor(ty/TS);
  if(!e.path||e.repath<=0||e.pkey!==key){e.path=findPath(G.L,e.x,e.y,tx,ty)||[];e.pkey=key;e.repath=.5;
    if(e.path.length)e.path[e.path.length-1]={x:tx,y:ty}}
  if(!e.path.length)return true;
  let n=e.path[0];if(Math.hypot(n.x-e.x,n.y-e.y)<4){e.path.shift();if(!e.path.length)return true;n=e.path[0]}
  const a=Math.atan2(n.y-e.y,n.x-e.x);e._vx=Math.cos(a)*speed;e._vy=Math.sin(a)*speed;e.a=turnTo(e.a,a,8*dt);return false}
function randomWaypoint(e){
  const L=G.L,hr=L.region[Math.floor(e.home.y/TS)*L.w+Math.floor(e.home.x/TS)];
  for(let i=0;i<12;i++){const tx=Math.floor(e.home.x/TS)+Math.floor(rnd(-4,5)),ty=Math.floor(e.home.y/TS)+Math.floor(rnd(-4,5));
    if(tileAt(L,tx,ty)!==0)continue;const ri=L.region[ty*L.w+tx];if(hr>=0&&ri!==hr)continue;return{x:tx*TS+8,y:ty*TS+8}}
  return{x:e.home.x,y:e.home.y}}
function enemyShoot(e,spread){
  const a=e.a+rnd(-spread,spread),mx=e.x+Math.cos(e.a)*13,my=e.y+Math.sin(e.a)*13;
  G.bullets.push({x:mx,y:my,vx:Math.cos(a)*350,vy:Math.sin(a)*350,owner:'e',life:1.3,kill:'shot',phantom:!!e.phantom});
  GORE.flash(mx,my,12,'rgba(255,180,120,.85)');GORE.muzzle(mx,my,e.a,false);GORE.casing(e.x,e.y,e.a,false);e.recoil=.1;SFX.play('eshot');if(!e.phantom)makeNoise(e.x,e.y,200)}
function updateEnemies(dt){
  const p=G.player;
  for(const e of G.enemies){
    if(e.dead||e.held)continue;
    if(e.recoil>0)e.recoil-=dt;if(e.getT>0)e.getT-=dt;if(e.barkT>0)e.barkT-=dt;
    if(e.state==='down'){slide(e,dt);if(e.fallT>0)e.fallT-=dt;if(!e.execd){e.downT-=dt;if(e.downT<=0){e.state='alert';e.aimT=.4;e.stun=.3;e.getT=.3}}continue}
    if(e.stun>0){e.stun-=dt;slide(e,dt);continue}
    if(e.blind>0){e.blind-=dt;if(e.blind<=0){e.state='search';e.lookT=1}}
    if(e.berserk>0){e.cd-=dt;e.atkCd-=dt;if(e.swingT>0)e.swingT-=dt;const v=updateBerserk(e,dt);
      const ox=e.x,oy=e.y;moveEnt(e,dt,v.vx,v.vy,false);const md=Math.hypot(e.x-ox,e.y-oy);e.walk+=md*.38;e.moving=md>.02;if(e.moving){e.ma=Math.atan2(e.y-oy,e.x-ox);e.a=turnTo(e.a,e.ma,8*dt)}continue}
    const T=ETYPES[e.type],see=p.alive&&canSee(e,p);
    e.cd-=dt;e.atkCd-=dt;if(e.swingT>0)e.swingT-=dt;
    if(see){e.lx=p.x;e.ly=p.y;
      if(e.state!=='alert'){e.react+=dt;e.a=turnTo(e.a,Math.atan2(p.y-e.y,p.x-e.x),5*dt);if(e.react>=T.react)alertEnemy(e)}}
    else if(e.state!=='alert')e.react=Math.max(0,e.react-dt);
    if(e.state!=='alert'&&!(e.blind>0))noticeBodies(e,dt);
    let vx=0,vy=0;
    const gun=!e.weapon&&!e.builtin&&!T.runner&&e.type!=='dog'&&e.state!=='idle'?nearGun(e):null;
    if(gun){ // unarmed: grab the closest gun lying around first
      if(Math.hypot(gun.x-e.x,gun.y-e.y)<8){G.pickups.splice(G.pickups.indexOf(gun),1);e.weapon=gun.w;e.aimT=.5;SFX.play('pickup');e.path=null}
      else{followTo(e,gun.x,gun.y,T.chase,dt);vx=e._vx;vy=e._vy}
    }else
    if(e.state==='alert'){
      if(!p.alive){e.state='search';e.sx=e.x;e.sy=e.y;e.lookT=3}
      else if(see){
        e.path=null;const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy),ap=Math.atan2(dy,dx);
        const ranged=e.weapon&&WEAPONS[e.weapon.id].kind==='gun';
        e.a=turnTo(e.a,ap,9*dt);
        const bm=T.boss?bossAI(e,p,d,ap,dt):null;
        if(bm){vx=bm.vx;vy=bm.vy}
        else if(T.informant){ // run away, beg
          if(!e.begged){e.begged=true;G.popups.push({x:e.x,y:e.y-12,text:"DON'T SHOOT!",t:1.2,col:'#ffffff'})}
          e.a=ap+Math.PI;vx=-Math.cos(ap)*T.chase;vy=-Math.sin(ap)*T.chase}
        else if(T.runner){ // hold distance, then upload an intrusion
          const want=d<105?-1:d>170?1:0;vx=Math.cos(ap)*T.chase*want;vy=Math.sin(ap)*T.chase*want;
          e.hackCd-=dt;if(e.hackCd<=0&&!G.intrusion&&!(G.offline>0)){G.intrusion={src:e,t:0,dur:2.2};SFX.play('alert')}
        }else if(ranged){
          if(d>120){vx=Math.cos(ap)*T.chase*.6;vy=Math.sin(ap)*T.chase*.6}
          else{e.strT=(e.strT||0)-dt;if(e.strT<=0){e.strT=rnd(.8,1.8);e.strD=Math.random()<.5?-1:1} // strafe sideways
            const sa=ap+Math.PI/2*e.strD;vx=Math.cos(sa)*T.chase*.45;vy=Math.sin(sa)*T.chase*.45}
          if(d<200){e.aimT-=dt;
            if(e.aimT<=0&&e.cd<=0&&angDiff(e.a,ap)<.25){
              if(e.weapon.id==='smg'||e.weapon.id==='smartsmg'){enemyShoot(e,.1);e.burst++;if(e.burst>=3){e.burst=0;e.cd=.95}else e.cd=.09}
              else{enemyShoot(e,.06);e.cd=.8}}}
        }else{
          const reach=e.r+p.r+(e.type==='dog'?5:8);
          if(e.windup>0){e.windup-=dt;
            if(e.windup<=0){e.swingT=.15;e.swingDir*=-1;e.atkCd=e.type==='boss'?1.2:.55;SFX.play(e.type==='dog'?'bite':'swing');
              if(d<reach+4&&angDiff(e.a,ap)<1.3){if(e.phantom){PSY.hit(ap);PSY.vanish(e,true)}else hurtPlayer(e.type==='dog'?'bite':'blunt',ap)}}}
          else if(d<reach&&e.atkCd<=0)e.windup=e.type==='dog'?.13:e.type==='boss'?.5:.24;
          else if(d>=reach-2){vx=Math.cos(ap)*T.chase;vy=Math.sin(ap)*T.chase}
        }
      }else{
        e.aimT=Math.max(e.aimT,.25);
        if(followTo(e,e.lx,e.ly,T.chase,dt)){e.state='search';e.sx=e.lx;e.sy=e.ly;e.lookT=2.5;e.path=null}
        vx=e._vx;vy=e._vy}
    }else if(e.blind>0){e.a+=dt*3*Math.sin(G.t*2+e.home.x);vx=Math.cos(e.a)*T.speed*.35;vy=Math.sin(e.a)*T.speed*.35;
    }else if(e.state==='search'){
      if(followTo(e,e.sx,e.sy,T.chase*.75,dt)){e.lookT-=dt;e.a+=dt*2.2*Math.sin(G.t*1.3+e.home.x);if(e.lookT<=0){e.state='idle';e.home={x:e.x,y:e.y}}}
      else{vx=e._vx;vy=e._vy}
    }else{
      if(e.patrol){
        if(!e.wp||followTo(e,e.wp.x,e.wp.y,T.speed,dt)){e.wait-=dt;if(e.wait<=0){e.wp=randomWaypoint(e);e.wait=rnd(1.5,3.5);e.path=null}}
        else{vx=e._vx;vy=e._vy}
      }else{e.lookT-=dt;if(e.lookT<=0){e.lookT=rnd(2,4.5);e.ta=e.a+rnd(-1.6,1.6)}if(e.ta!==undefined)e.a=turnTo(e.a,e.ta,1.6*dt)}
    }
    const ox=e.x,oy=e.y;moveEnt(e,dt,vx,vy,false);
    const md=Math.hypot(e.x-ox,e.y-oy);e.walk+=md*.38;e.moving=md>.02;if(e.moving)e.ma=Math.atan2(e.y-oy,e.x-ox);
  }
  // separation (enemies vs enemies and vs player)
  const live=G.enemies.filter(e=>!e.dead&&e.state!=='down');
  for(let i=0;i<live.length;i++){const a=live[i];
    for(let j=i+1;j<live.length;j++){const b=live[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),m=a.r+b.r;
      if(d>0&&d<m){const s=(m-d)/2/d;a.x-=dx*s;a.y-=dy*s;b.x+=dx*s;b.y+=dy*s}}
    if(p.alive){const dx=a.x-p.x,dy=a.y-p.y,d=Math.hypot(dx,dy),m=a.r+p.r-1;if(d>0&&d<m){a.x+=dx/d*(m-d);a.y+=dy/d*(m-d)}}
    collideTiles(G.L,a,a.r)}
}

// ---------- doors ----------
function updateDoors(dt){
  for(const d of G.doors){
    d.a+=d.av*dt;d.av*=Math.pow(.05,dt);d.byP-=dt;
    if(d.a>d.a0+1.6){d.a=d.a0+1.6;d.av*=-.3}if(d.a<d.a0-1.6){d.a=d.a0-1.6;d.av*=-.3}
    const[ex,ey]=doorEnd(d);
    for(const e of G.enemies){
      if(e.dead||e.state==='down')continue;
      const[cx,cy]=segClosest(d.hx,d.hy,ex,ey,e.x,e.y),dist=Math.hypot(e.x-cx,e.y-cy);if(dist>=e.r+1)continue;
      if(Math.abs(d.av)>3.5&&d.byP>0){const ang=Math.atan2(e.y-cy,e.x-cx);
        if(hasImp('hydraulic'))killEnemy(e,'smash',ang,{door:true,implant:true});
        else{knockdown(e,ang);SFX.play('doorhit');G.shake+=3}
        d.av*=-.35}
    }
  }
}

// ---------- bullets & thrown ----------
function updateBullets(dt){
  const L=G.L,p=G.player;
  for(const b of G.bullets){
    if(b.dead)continue;b.life-=dt;if(b.life<=0){b.dead=1;continue}
    if(b.homing){let best=null,bd=1.1;
      for(const e of G.enemies){if(e.dead)continue;const d=Math.hypot(e.x-b.x,e.y-b.y);if(d>220)continue;
        const df=angDiff(Math.atan2(b.vy,b.vx),Math.atan2(e.y-b.y,e.x-b.x));if(df<bd){bd=df;best=e}}
      if(best){const sp=Math.hypot(b.vx,b.vy),ca=Math.atan2(b.vy,b.vx),na=turnTo(ca,Math.atan2(best.y-b.y,best.x-b.x),b.homing*dt);b.vx=Math.cos(na)*sp;b.vy=Math.sin(na)*sp}}
    const sp=Math.hypot(b.vx,b.vy),n=Math.max(1,Math.ceil(sp*dt/3)),ang=Math.atan2(b.vy,b.vx);
    for(let i=0;i<n&&!b.dead;i++){
      const px=b.x,py=b.y;b.x+=b.vx*dt/n;b.y+=b.vy*dt/n;
      const tx=Math.floor(b.x/TS),ty=Math.floor(b.y/TS),v=tileAt(L,tx,ty);
      if(v===1){const k=tx+','+ty;if(b.passed&&b.passed.has(k)){}
        else if(b.ric>0){b.ric--;const hx=tileAt(L,Math.floor(b.x/TS),Math.floor(py/TS))===1;if(hx)b.vx=-b.vx;else b.vy=-b.vy;b.x=px;b.y=py;GORE.spark(px,py,6,'#ffd27a',80);SFX.play('clank');break}
        else if(b.wall>0){b.wall--;(b.passed=b.passed||new Set()).add(k);GORE.spark(px,py,10,PAL.cyan,120)}
        else{GORE.spark(px,py,5,'#ffd27a',80);if(b.bolt)dropBolt(px,py);b.dead=1;break}}
      if(v===2)breakGlass(tx,ty,b.vx,b.vy);
      if(!b.rail&&hitDoor(G.doors,px,py,b.x,b.y)){GORE.spark(px,py,4,'#ffd27a',60);if(b.bolt)dropBolt(px,py);b.dead=1;break}
      if(b.owner==='p'||b.owner==='b'){for(const e of G.enemies){if(e.dead||e===b.src||e.held||(b.hitSet&&b.hitSet.has(e)))continue;if(Math.hypot(e.x-b.x,e.y-b.y)<e.r+1.5){
        const nb=GORE.bodies.length;hitEnemy(e,b.kill,ang,b.owner==='b'?{berserk:true,kk:b.kk}:{silent:!!b.silent&&e.state!=='alert',heavy:b.heavy,kk:b.kk});
        if(b.pin&&e.dead)pinBody(nb,ang);
        if(b.pierce>0){b.pierce--;(b.hitSet=b.hitSet||new Set()).add(e);GORE.spark(b.x,b.y,6,'#ff2340',90);continue}
        if(b.bolt)dropBolt(b.x,b.y);b.dead=1;break}}}
      else if(p.shield&&!b.phantom&&Math.hypot(p.shield.e.x-b.x,p.shield.e.y-b.y)<p.shield.e.r+1.5){shieldHit(p,ang);b.dead=1;break}
      else if(p.alive&&Math.hypot(p.x-b.x,p.y-b.y)<p.r+1){if(b.phantom){PSY.hit(ang);b.dead=1;break}const r=hurtPlayer('shot',ang);if(r!=='inv')b.dead=1}
    }
  }
  G.bullets=G.bullets.filter(b=>!b.dead);
}
// bolt caster: corpses fly with the bolt until a wall stops them; spent bolts lie around to be picked back up
function pinBody(from,ang){for(let i=from;i<GORE.bodies.length;i++){const b=GORE.bodies[i];b.vx=Math.cos(ang)*420;b.vy=Math.sin(ang)*420;b.pin=true}}
function dropBolt(x,y){G.pickups.push({x:x+rnd(-2,2),y:y+rnd(-2,2),w:{id:'boltammo',ammo:1},a:rnd(6.28),bolt:true})}
function breakGlass(tx,ty,vx,vy){
  const L=G.L;L.grid[ty*L.w+tx]=0;GORE.glass(tx*TS+8,ty*TS+8,vx,vy);
  for(let i=0;i<10;i++)GORE.dot(tx*TS+rnd(16),ty*TS+rnd(16),1,pick(['#9fe8f2','#d8fbff']),false);
  SFX.play('glass');makeNoise(tx*TS+8,ty*TS+8,140)}
function updateThrown(dt){
  const L=G.L;
  for(const t of G.thrown){
    t.t+=dt;const sp=Math.hypot(t.vx,t.vy),n=Math.max(1,Math.ceil(sp*dt/3));
    for(let i=0;i<n;i++){
      const nx=t.x+t.vx*dt/n,ny=t.y+t.vy*dt/n,v=tileAtW(L,nx,ny);
      if(v===2&&t.live&&sp>150){breakGlass(Math.floor(nx/TS),Math.floor(ny/TS),t.vx,t.vy)}
      else if(v===1||v===2){const hv=tileAtW(L,nx,t.y);if(hv===1||hv===2)t.vx*=-.35;else t.vy*=-.35;if(t.live)SFX.play('clank');t.live=false;break}
      if(hitDoor(G.doors,t.x,t.y,nx,ny)){t.vx*=-.3;t.vy*=-.3;t.live=false;break}
      t.x=nx;t.y=ny;
      if(t.live&&sp>150)for(const e of G.enemies){if(e.dead||Math.hypot(e.x-t.x,e.y-t.y)>e.r+3)continue;
        const a=Math.atan2(t.vy,t.vx);
        if(t.w.id==='katana')killEnemy(e,'decap',a,{});else if(e.state!=='down')hitEnemy(e,'knock',a,{});
        t.live=false;t.vx*=-.2;t.vy*=-.2;G.shake+=2;break}
    }
    if(t.t>.3||!t.live){const f=Math.pow(.02,dt);t.vx*=f;t.vy*=f}
    t.a+=t.va*dt;t.va*=Math.pow(.1,dt);
    if(Math.hypot(t.vx,t.vy)<15&&t.t>.1){t.done=1;G.pickups.push({x:t.x,y:t.y,w:t.w,a:t.a})}
  }
  G.thrown=G.thrown.filter(t=>!t.done);
}

// ---------- drawing ----------
function drawFeet(ctx,e,col){
  if(!e.moving)return;const ph=Math.sin(e.walk),c=Math.cos(e.ma),s=Math.sin(e.ma);ctx.fillStyle=col;
  for(const[u,v]of[[ph*4,-3],[-ph*4,3]])ctx.fillRect(Math.round(e.x+u*c-v*s)-1,Math.round(e.y+u*s+v*c)-1,3,2)}
// o: fr (arm frame) · off (shift along facing) · twist (body turn) · wa (weapon angle) · wsx (weapon foreshortening) · sc (scale) · arc
function drawChar(ctx,e,type,pose,wid,o){
  if(type==='boss')return drawBoss(ctx,e,o);
  drawFeet(ctx,e,CHAR[type].pants);
  const ca=Math.cos(e.a),sa=Math.sin(e.a),off=o.off||0;
  ctx.save();ctx.translate(Math.round(e.x+ca*off),Math.round(e.y+sa*off));ctx.rotate(e.a+(o.twist||0));if(o.sc)ctx.scale(o.sc,o.sc);
  ctx.drawImage(charSprite(type,pose==='dog'?'dog':pose,o.fr||''),-12,-12);
  if(wid&&HOLD[pose]){const Hd=HOLD[pose],s=weaponSprite(wid),g=WSPR[wid];
    ctx.save();ctx.translate(Hd.x,Hd.y);ctx.rotate(o.wa||0);if(o.wsx)ctx.scale(o.wsx,1);ctx.drawImage(s,-g.gx,-g.gy);ctx.restore();
    if(e===G.player&&e.weapon2){const s2=weaponSprite(e.weapon2.id),g2=WSPR[e.weapon2.id];ctx.drawImage(s2,Hd.x-g2.gx-1,Hd.y-g2.gy-5)}}
  ctx.restore();
  if(o.arc){const A=o.arc;ctx.globalAlpha=.75;ctx.fillStyle=A.col;
    for(let t=A.a0;A.a1>A.a0?t<=A.a1:t>=A.a1;t+=A.a1>A.a0?.09:-.09){const k=Math.abs(t-A.a0)/Math.max(.01,Math.abs(A.a1-A.a0));
      for(let r=A.r-2;r<=A.r;r++){if(r===A.r-2&&k<.5)continue;ctx.fillRect(Math.round(e.x+Math.cos(e.a+t)*r),Math.round(e.y+Math.sin(e.a+t)*r),1,1)}}
    ctx.globalAlpha=1}
}
function playerAnim(p){
  const pose=poseOf(p),W=curDef(p),o={fr:p.carry?'G':'',wa:pose==='melee'?-.5:0};
  if(p.exec)return execAnim(p,o);
  const a=p.anim;if(!a)return o;const k=1-Math.max(0,a.t)/a.dur,s=Math.sin(k*Math.PI);
  switch(a.k){
    case 'punch':o.fr=p.swingDir>0?'L':'R';o.twist=(p.swingDir>0?-1:1)*.2*s;o.off=s*1.5;
      if(pose==='blades'||pose==='wire')o.arc={r:W.range*.8,a0:-p.swingDir*W.arc/2,a1:-p.swingDir*W.arc/2+p.swingDir*W.arc*k,col:pose==='wire'?PAL.cyan:PAL.pink};break;
    case 'swing':o.wa=p.swingDir*(-1.4+2.8*k);o.twist=p.swingDir*(-.3+.6*k);
      o.arc={r:W.range*.85,a0:-p.swingDir*W.arc/2,a1:-p.swingDir*W.arc/2+p.swingDir*W.arc*k,col:'#ffffff'};break;
    case 'bash':o.wa=p.swingDir*(-.9+1.8*k);o.twist=p.swingDir*.25*s;o.off=s*2;break;
    case 'shoot':o.off=-2.5*(1-k);o.wa=-.22*(1-k);o.twist=-.06*(1-k);break;
    case 'throw':o.fr='R';o.twist=.45*(1-k)-.1;o.off=s*2;break;
    case 'grab':o.fr='G';o.off=s*2;break;
    case 'shove':o.fr='G';o.off=s*2.5;o.twist=.1*s;break;
    case 'snap':o.fr='G';o.twist=Math.sin(k*Math.PI*2)*.35;o.off=2;break;
  }
  if(p.carry&&!a)o.fr='G';
  return o}
function enemyAnim(e,pose,W){
  const o={fr:'',wa:pose==='melee'?-.5:0};
  if(e.type==='dog'){if(e.moving&&Math.sin(e.walk*1.6)>0)o.fr='S';if(e.windup>0)o.off=-2;if(e.swingT>0)o.off=4*Math.sin((1-e.swingT/.15)*Math.PI);}
  else if(e.windup>0){o.wa=-1.9;o.twist=-.3;o.off=-1}
  else if(e.swingT>0){const k=1-e.swingT/.15;o.wa=e.swingDir*(-1.4+2.8*k);o.twist=e.swingDir*(-.3+.6*k);
    if(W&&W.kind==='melee')o.arc={r:W.range*.85,a0:-e.swingDir*W.arc/2,a1:-e.swingDir*W.arc/2+e.swingDir*W.arc*k,col:'#ffd0d0'}}
  if(e.recoil>0){o.off=-2*e.recoil/.1;o.wa=-.2*e.recoil/.1}
  if(e.type==='boss'){const A=e.act;if(A&&A.k==='gun'&&A.ph===1&&e.recoil>0)o.fr='S';if(e.dashT>0||(A&&A.k==='dash'))o.fr='D';if(A&&A.k==='slam'){o.fr='L';o.off=-2*Math.sin(G.t*30)}}
  if(e.getT>0){const k=1-e.getT/.3;o.sc=(o.sc||1)*(.8+.2*k);o.twist=(o.twist||0)+Math.sin(k*18)*.15*(1-k)}
  return o}
// the Antagonist: red glow on the floor, afterimages while he charges, visor scan, smoking vents when hurt
function drawBoss(ctx,e,o){const hot=e.hp<=2?1:0,ca=Math.cos(e.a),sa=Math.sin(e.a),off=o.off||0,x=e.x+ca*off,y=e.y+sa*off,sc=o.sc||1;
  drawFeet(ctx,e,CHAR.boss.pants);
  ctx.globalCompositeOperation='lighter';const gl=.05+.03*Math.sin(G.t*3)+(hot?.03:0);
  for(const r of[22,15,9])pdisc(ctx,x,y,r,`rgba(255,35,64,${gl})`);ctx.globalCompositeOperation='source-over';
  e.trail=e.trail||[];if(o.fr==='D'&&e.dashT>0)e.trail.push({x,y,a:e.a,t:.25});for(const q of e.trail)q.t-=1/60;e.trail=e.trail.filter(q=>q.t>0);
  const img=bossSprite(o.fr||'',hot);
  for(const q of e.trail){ctx.globalAlpha=q.t*2;ctx.save();ctx.translate(Math.round(q.x),Math.round(q.y));ctx.rotate(q.a);ctx.drawImage(tint(img,PAL.red),-17,-18);ctx.restore()}ctx.globalAlpha=1;
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(e.a+(o.twist||0));if(sc!==1)ctx.scale(sc,sc);ctx.drawImage(img,-17,-18);
  // the visor: a bright point sweeping up and down the slit
  const ln=o.fr==='D'?2:0;ctx.fillStyle='#ffe0e6';ctx.fillRect(10+ln,Math.round(Math.sin(G.t*5)*2),1,1);
  ctx.restore();
  if(hot&&Math.random()<.2){const bx=x-ca*12,by=y-sa*12,s2=Math.random()<.5?1:-1;GORE.spark(bx-sa*6*s2,by+ca*6*s2,1,'#5a5a60',25)}}
function drawDowned(ctx,e){
  let variant='whole';
  if(e.execd&&e.beat>0){const n=G.player.exec&&G.player.exec.e===e?G.player.exec.n:5;variant=e.beat>=n-1?'pulp':e.beat>=2?'beaten':'whole'}
  const img=corpseSprite(e.type,variant,2),x=G.player.exec&&G.player.exec.e===e&&G.player.exec.strikeT>0?Math.cos(e.downA)*1:0;
  const late=!e.execd&&e.downT<.7,wob=e.execd?0:Math.sin(G.t*(late?26:9)+e.home.x)*(late?.14:.06);
  ctx.save();ctx.translate(Math.round(e.x+x),Math.round(e.y));ctx.rotate(e.downA+wob);
  if(e.fallT>0){const k=1-e.fallT/.22;ctx.scale(.45+.55*k,1)} // toppling over
  ctx.drawImage(img,-20,-14);ctx.restore();
  if(!e.execd){const hx=e.x+Math.cos(e.downA)*11,hy=e.y+Math.sin(e.downA)*11;ctx.fillStyle=PAL.yellow;
    for(let i=0;i<3;i++){const a=G.t*5+i*2.1;ctx.fillRect(Math.round(hx+Math.cos(a)*6),Math.round(hy+Math.sin(a)*3)-2,1,1)}}}
function drawEntities(ctx){
  const p=G.player;
  if(p&&p.alive&&p.weapon&&curDef(p).laser&&!p.exec){ctx.globalAlpha=.35+Math.sin(G.t*9)*.1;pline(ctx,p.x+Math.cos(p.a)*12,p.y+Math.sin(p.a)*12,p.x+Math.cos(p.a)*140,p.y+Math.sin(p.a)*140,'#ff2340');ctx.globalAlpha=1}
  if(p&&p.chargeT>0){const k=1-p.chargeT/.35;ctx.globalAlpha=.3+k*.6;pline(ctx,p.x+Math.cos(p.a)*12,p.y+Math.sin(p.a)*12,p.x+Math.cos(p.a)*(12+260*k),p.y+Math.sin(p.a)*(12+260*k),PAL.cyan);ctx.globalAlpha=1}
  for(const k of G.pickups){const s=weaponSprite(k.w.id);drawRot(ctx,s,k.x,k.y,k.a,s.width/2,s.height/2);
    if(Math.sin(G.t*6)>.2)drawRot(ctx,tint(s,'#ffffff'),k.x,k.y,k.a,s.width/2,s.height/2)}
  for(const t of G.thrown){const s=weaponSprite(t.w.id);drawRot(ctx,s,t.x,t.y,t.a,s.width/2,s.height/2)}
  for(const e of G.enemies)if(!e.dead&&e.state==='down')drawDowned(ctx,e);
  for(const e of G.enemies){if(e.dead||e.state==='down')continue;
    const pose=enemyPose(e),W=e.weapon?WEAPONS[e.weapon.id]:null;
    if(e.fly){ctx.fillStyle='rgba(0,0,0,.35)';pdisc(ctx,e.x+3,e.y+6,4);const bob=Math.round(Math.sin(G.t*9+e.home.x));e.y+=bob;
      drawChar(ctx,e,e.type,pose,null,enemyAnim(e,pose,W));e.y-=bob;continue}
    // red ground marker under every living enemy: readable in a crowd
    if(e.type!=='boss'){const r=e.type==='dog'?5:6;ctx.drawImage(ringSprite(r,e.state==='alert'?'#ff2a50':'rgba(255,42,80,.6)'),Math.round(e.x)-r-1,Math.round(e.y)-r-1)}
    // a phantom's tell: every few seconds it tears into cyan scanlines for two frames
    if(e.phantom){e.flk=(e.flk??rnd(2,4))-1/60;if(e.flk<0){if(e.flk<-.07)e.flk=rnd(2,4);ctx.globalAlpha=.45;drawChar(ctx,e,e.type,pose,e.weapon&&e.weapon.id,enemyAnim(e,pose,W));ctx.globalAlpha=1;
      ctx.fillStyle='rgba(5,217,232,.7)';for(let y=-8;y<8;y+=2)ctx.fillRect(Math.round(e.x-8+rnd(-2,2)),Math.round(e.y+y),16,1);continue}}
    drawChar(ctx,e,e.type,pose,e.weapon&&e.weapon.id,enemyAnim(e,pose,W));
    if(e.stun>0&&e.armor===0){ctx.fillStyle=PAL.yellow;ctx.fillRect(Math.round(e.x)-1,Math.round(e.y)-10,2,2)}
    if(e.type==='boss'){drawBossHud(ctx,e);drawBossTele(ctx,e)}
    if(e.type==='informant'&&e.state==='alert'&&Math.sin(G.t*8)>0)drawText(ctx,'!',e.x,e.y-14,'#ffffff',1)}
  for(const e of G.enemies)if(!e.dead&&e.type==='informant'&&e.state==='down'&&!e.talked){const b=Math.round(Math.sin(G.t*6)*2);
    const busy=othersAlive();drawText(ctx,busy?'CLEAR FLOOR':'INTERROGATE',e.x,e.y-20+b,busy?'#8d96a3':PAL.yellow,1)}
  for(const e of G.enemies)if(!e.dead&&e.type==='boss'&&e.state==='down')drawBossHud(ctx,e);
  // chrono / dash afterimages: rainbow trail, additive glow
  ctx.globalCompositeOperation='lighter';
  for(const a of G.after){const k=Math.max(0,a.t/a.life);ctx.globalAlpha=k*.75;const img=tint(charSprite('player',a.pose,a.fr||''),a.col);drawRot(ctx,img,a.x,a.y,a.a,12,12)}
  ctx.globalCompositeOperation='source-over';
  for(const a of G.after){const k=Math.max(0,a.t/a.life);if(k<.6)continue;ctx.globalAlpha=(k-.6)*.9;drawRot(ctx,tint(charSprite('player',a.pose,a.fr||''),a.col),a.x,a.y,a.a,12,12)}
  ctx.globalAlpha=1;
  if(p.alive){
    // you: bright pulsing ring (violet while plating holds) + an arrow when it gets crowded
    const pr=Math.sin(G.t*5)>0?10:11;ctx.fillStyle='rgba(5,217,232,.16)';pdisc(ctx,p.x,p.y,pr-1);
    for(const[r,c]of[[pr,'#05d9e8'],[pr-1,'rgba(255,255,255,.8)']])ctx.drawImage(ringSprite(r,c),Math.round(p.x)-r-1,Math.round(p.y)-r-1);
    if(p.plates>0)ctx.drawImage(ringSprite(7,'rgba(200,120,255,.9)'),Math.round(p.x)-8,Math.round(p.y)-8);
    if(p.inv>0&&p.plates===0&&p.dashT<=0&&Math.sin(G.t*40)>0)ctx.globalAlpha=.5;
    drawChar(ctx,p,'player',poseOf(p),p.weapon&&p.weapon.id,playerAnim(p));
    ctx.globalAlpha=1;
    let crowd=0;for(const e of G.enemies)if(!e.dead&&Math.abs(e.x-p.x)<80&&Math.abs(e.y-p.y)<80)crowd++;
    if(crowd>=4&&!p.exec){const b=Math.round(Math.sin(G.t*8)*1.5),x=Math.round(p.x),y=Math.round(p.y)-17+b;ctx.fillStyle=PAL.cyan;
      ctx.fillRect(x-3,y,7,1);ctx.fillRect(x-2,y+1,5,1);ctx.fillRect(x-1,y+2,3,1);ctx.fillRect(x,y+3,1,1)}
    if(p.exec&&p.exec.mode==='tap'&&p.exec.phase!=='end'){const big=p.exec.strikeT>0||Math.sin(G.t*14)>0;
      drawText(ctx,'TAP!',p.x,p.y-24-(big?1:0),big?PAL.yellow:'#ffffff',big?2:1);
      const n=p.exec.n,w=n*3;for(let i=0;i<n;i++){ctx.fillStyle=i<p.exec.hits?PAL.red:'#3b2d5a';ctx.fillRect(Math.round(p.x-w/2+i*3),Math.round(p.y-13),2,2)}}}
  for(const b of G.bullets){if(b.knife){const s=weaponSprite('knife1');drawRot(ctx,s,b.x,b.y,Math.atan2(b.vy,b.vx),s.width/2,s.height/2);continue}
    if(b.bolt){const s=weaponSprite('boltammo');drawRot(ctx,s,b.x,b.y,Math.atan2(b.vy,b.vx),s.width/2,s.height/2);continue}
    if(b.rail){pline(ctx,b.x-b.vx*.03,b.y-b.vy*.03,b.x,b.y,'#9fe8f2');pline(ctx,b.x-b.vx*.012,b.y-b.vy*.012+1,b.x,b.y+1,'#ffffff');continue}
    pline(ctx,b.x-b.vx*.012,b.y-b.vy*.012,b.x,b.y,b.silent?'#c8cdd4':b.owner==='p'?'#fff7b0':'#ff9a5a')}
  for(const g of G.grenades){if(g.kind==='missile'){ctx.fillStyle=PAL.red;drawRot(ctx,missileSprite(),g.x,g.y,g.a,3,1);continue}
    ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(Math.round(g.x)-1,Math.round(g.y)+1,3,2);const s=weaponSprite(g.kind);
    drawRot(ctx,s,g.x,g.y-g.z,g.a,s.width/2,s.height/2);if(g.t>.6&&Math.sin(g.t*40)>0){ctx.fillStyle=g.kind==='emp'?PAL.cyan:PAL.red;ctx.fillRect(Math.round(g.x),Math.round(g.y-g.z)-1,1,1)}}
}
function drawBossHud(ctx,e){for(let i=0;i<3;i++){ctx.fillStyle=i<e.hp?PAL.red:'#3b2d5a';ctx.fillRect(Math.round(e.x)-7+i*5,Math.round(e.y)-22,4,3)}
  drawText(ctx,'ANTAGONIST',e.x,e.y-29,PAL.red,1)}
function drawBossTele(ctx,e){const A=e.act;if(!A||A.ph===1&&A.k!=='gun')return;const blink=Math.sin(G.t*40)>-.2,p=G.player;
  if(A.k==='dash'&&blink){ctx.fillStyle=PAL.red;for(let r=12;r<170;r+=4)ctx.fillRect(Math.round(e.x+Math.cos(e.a)*r),Math.round(e.y+Math.sin(e.a)*r),2,2)}
  if(A.k==='gun'&&A.ph===0&&blink){ctx.fillStyle=PAL.orange;const m=bossMuzzle(e);for(const s of[-.2,0,.2])for(let r=4;r<120;r+=5)ctx.fillRect(Math.round(m.x+Math.cos(e.a+s)*r),Math.round(m.y+Math.sin(e.a+s)*r),1,1)}
  if(A.k==='rkt'){ctx.fillStyle=blink?PAL.yellow:PAL.red;const r=10-Math.round((1-A.t/.75)*4);
    ctx.fillRect(Math.round(p.x)-r,Math.round(p.y),r*2+1,1);ctx.fillRect(Math.round(p.x),Math.round(p.y)-r,1,r*2+1)}
  if(A.k==='slam'){const k=1-Math.max(0,A.t)/A.T,R=54*k;ctx.fillStyle=blink?PAL.red:'#7a0a1a';
    for(let a=0;a<6.28;a+=.12)ctx.fillRect(Math.round(e.x+Math.cos(a)*R),Math.round(e.y+Math.sin(a)*R),2,2)}}
// boss bar along the bottom of the screen
function drawBossBar(c){const e=G.enemies.find(o=>o.type==='boss'&&!o.dead);if(!e)return;const w=Math.min(160,W-40),x=Math.round(W/2-w/2),y=H-14;
  drawText(c,'THE ANTAGONIST',W/2,y-8,PAL.red,1);c.fillStyle='#1a0710';c.fillRect(x-1,y-1,w+2,6);
  for(let i=0;i<3;i++){c.fillStyle=i<e.hp?PAL.red:'#3b2d5a';c.fillRect(x+Math.round(i*w/3)+1,y,Math.round(w/3)-2,4)}}
function drawDoors(ctx){for(const d of G.doors){const s=doorSprite(d.len);drawRot(ctx,d.locked>0?tint(s,Math.sin(G.t*10)>0?PAL.red:'#7a0a1a'):s,d.hx,d.hy,d.a,0,1)}}
function drawGlass(ctx){
  const L=G.L;
  for(const gl of L.glass){if(L.grid[gl.i]!==2)continue;const x=gl.x*TS,y=gl.y*TS;
    const vert=tileAt(L,gl.x,gl.y-1)!==0||tileAt(L,gl.x,gl.y+1)!==0;
    ctx.fillStyle='rgba(120,240,255,.28)';if(vert)ctx.fillRect(x+6,y,4,16);else ctx.fillRect(x,y+6,16,4);
    ctx.fillStyle='rgba(220,255,255,.7)';if(vert)ctx.fillRect(x+7,y+2,1,5);else ctx.fillRect(x+2,y+7,5,1)}}
function drawCones(ctx){
  for(const e of G.enemies){if(e.dead||e.state==='down')continue;
    const al=e.state==='alert',r=al?60:110,col=al?'rgba(255,35,64,.16)':e.state==='search'?'rgba(255,228,77,.12)':'rgba(5,217,232,.1)';
    drawRot(ctx,coneSprite(r,1.25,col,col.replace(/[\d.]+\)$/,'.35)')),e.x,e.y,e.a,r,r);
    if(e.state!=='idle'){ctx.fillStyle=al?PAL.red:PAL.yellow;ctx.fillRect(Math.round(e.x)-1,Math.round(e.y)-14,2,4);ctx.fillRect(Math.round(e.x)-1,Math.round(e.y)-9,2,1)}}}
