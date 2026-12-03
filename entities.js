'use strict';
// HOTLINE NC — player, enemies (AI), doors, bullets, thrown weapons, pickups
const PSPEED=108;
const ETYPES={
  thug:{speed:60,chase:118,weapon:'pipe',r:5.5,react:.32},
  ganger:{speed:52,chase:92,weapon:'pistol',r:5.5,react:.42},
  merc:{speed:48,chase:86,weapon:'smg',r:6,react:.45,armor:1},
  dog:{speed:72,chase:168,weapon:null,r:5,react:.18},
};
const KILL_PTS={bisect:700,decap:700,shot:400,shred:500,blunt:500,smash:800,exec:900,bite:400,door:800};

function newPlayer(x,y,weapon){
  return{x,y,r:5,a:-Math.PI/2,ma:-Math.PI/2,walk:0,moving:false,alive:true,weapon,cd:0,swingT:0,swingDir:1,
    dashT:0,dashCd:0,dvx:0,dvy:0,leapHit:false,inv:0,plates:hasImp('dermal')?1:0,exec:null,energy:100,
    stepAcc:0,bloody:0,foot:1}}
function spawnEnemy(type,x,y){
  const T=ETYPES[type];
  return{type,x,y,vx:0,vy:0,r:T.r,a:rnd(Math.PI*2),ma:0,state:'idle',react:0,cd:0,aimT:0,burst:0,windup:0,atkCd:0,swingT:0,swingDir:1,
    downT:0,downA:0,stun:0,armor:T.armor||0,weapon:T.weapon?newWeapon(T.weapon):null,path:null,pkey:'',repath:0,
    wait:rnd(.5,2.5),patrol:type==='thug'||type==='dog',home:{x,y},lx:x,ly:y,sx:x,sy:y,lookT:rnd(1,3),ta:undefined,
    walk:0,moving:false,dead:false,execd:false,_vx:0,_vy:0}}

// ---------- movement / collision ----------
function pushDoors(e,isPlayer,speed){
  for(const d of G.doors){
    const[ex,ey]=doorEnd(d),[cx,cy]=segClosest(d.hx,d.hy,ex,ey,e.x,e.y);
    let dx=e.x-cx,dy=e.y-cy,dist=Math.hypot(dx,dy);
    if(dist>=e.r+.5)continue;
    const px=e.x-d.hx,py=e.y-d.hy,perp=-Math.sin(d.a)*px+Math.cos(d.a)*py,side=perp>0?1:-1;
    if(isPlayer){if(speed>20&&Math.abs(d.av)<7){if(Math.abs(d.av)<1)SFX.play('door');d.av=-side*11;d.byP=.4}}
    else if(Math.abs(d.av)<3)d.av=-side*3.2;
    if(dist<1e-4){dx=-Math.sin(d.a)*side;dy=Math.cos(d.a)*side;dist=1;e.x=cx;e.y=cy;}
    e.x=cx+dx/dist*(e.r+.5);e.y=cy+dy/dist*(e.r+.5);
  }
}
function moveEnt(e,dt,vx,vy,isPlayer){
  const sp=Math.hypot(vx,vy),dist=sp*dt,n=Math.max(1,Math.ceil(dist/3));
  for(let i=0;i<n;i++){e.x+=vx*dt/n;e.y+=vy*dt/n;pushDoors(e,isPlayer,sp);collideTiles(G.L,e,e.r)}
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
  p.cd-=dt;p.swingT-=dt;p.inv-=dt;p.dashCd-=dt;p.energy=Math.min(100,p.energy+dt*3);
  if(p.exec){updateExec(p,dt);return}
  const mv=IN.move(),ml=Math.hypot(mv.x,mv.y);
  if(IN.mode==='mouse'&&IN.mouse.moved){const w=screenToWorld(IN.mouse.x,IN.mouse.y);p.a=Math.atan2(w.y-p.y,w.x-p.x)}
  else if(IN.aim.active)p.a=assistAim(p,Math.atan2(IN.aim.y,IN.aim.x),.28,330);
  else if(ml>.2)p.a=turnTo(p.a,Math.atan2(mv.y,mv.x),16*dt);
  let vx,vy;
  if(p.dashT>0){
    p.dashT-=dt;vx=p.dvx;vy=p.dvy;if(!p.leapHit)dashHits(p);
    if(p.dashT<=0&&p.leapHit){p.leapHit=false;p.cd=0;meleeSwing(p,curDef(p))}
  }else{vx=mv.x*PSPEED;vy=mv.y*PSPEED}
  const ox=p.x,oy=p.y;moveEnt(p,dt,vx,vy,true);
  const d=Math.hypot(p.x-ox,p.y-oy);p.walk+=d*.38;p.moving=d>.05;if(p.moving)p.ma=Math.atan2(p.y-oy,p.x-ox);
  footprints(p,d);
  if(IN.take('exe')){const dn=findDowned(p);if(dn)startExec(p,dn)}
  if(IN.take('atk')||IN.held.atk||IN.aim.fire)attack(p);
  if(IN.take('thr')){if(!tryPickup(p))throwWeapon(p)}
  if(IN.take('imp'))useImplant(p);
  if(G.cleared&&Math.hypot(p.x-G.L.exit.x,p.y-G.L.exit.y)<24)finishFloor();
}
function footprints(p,d){
  if(d<=0)return;if(GORE.bloodAt(p.x,p.y))p.bloody=16;
  p.stepAcc+=d;if(p.stepAcc<7)return;p.stepAcc=0;
  if(p.bloody>0){p.bloody--;p.foot*=-1;const a=p.ma,ox=Math.cos(a+Math.PI/2)*2*p.foot,oy=Math.sin(a+Math.PI/2)*2*p.foot;GORE.footprint(p.x+ox,p.y+oy,a,p.bloody/16)}
}
function poseOf(p){
  if(!p.weapon){const u=unarmedDef();return u.pose}
  return WEAPONS[p.weapon.id].pose}
function enemyPose(e){if(e.type==='dog')return'dog';return e.weapon?WEAPONS[e.weapon.id].pose:'fist'}
function findDowned(p){let best=null,bd=17;for(const e of G.enemies){if(e.dead||e.state!=='down')continue;const d=Math.hypot(e.x-p.x,e.y-p.y);if(d<bd){bd=d;best=e}}return best}
function enemyInReach(p){for(const e of G.enemies){if(e.dead||e.state==='down')continue;const d=Math.hypot(e.x-p.x,e.y-p.y);
  if(d<28&&angDiff(p.a,Math.atan2(e.y-p.y,e.x-p.x))<.9)return true}return false}
function attack(p){
  if(p.cd>0||p.dashT>0)return;
  if(IN.mode==='touch'&&!IN.aim.active)p.a=assistAim(p,p.a,1.1,110);
  const down=findDowned(p);
  if(down&&!enemyInReach(p)){startExec(p,down);return}
  const W=curDef(p);
  if(W.kind==='gun'){
    if(p.weapon.ammo>0)fireGun(p,W);
    else{SFX.play('empty');p.cd=.3;p.swingT=.16;p.swingDir*=-1;meleeHit(p,{range:16,arc:1.4,kill:'knock'})}
    return}
  if(W.id==='blades'){const t=leapTarget(p);
    if(t){const dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy),dur=.1;
      p.a=Math.atan2(dy,dx);p.dashT=dur;p.dvx=dx/d*(d-9)/dur;p.dvy=dy/d*(d-9)/dur;p.leapHit=true;p.inv=Math.max(p.inv,.15);p.cd=W.rate;SFX.play('dash');return}}
  meleeSwing(p,W);
}
function leapTarget(p){let best=null,bd=92;
  for(const e of G.enemies){if(e.dead||e.state==='down')continue;const d=Math.hypot(e.x-p.x,e.y-p.y);
    if(d<30||d>bd)continue;if(angDiff(p.a,Math.atan2(e.y-p.y,e.x-p.x))>.4)continue;if(!los(G.L,G.doors,p.x,p.y,e.x,e.y))continue;bd=d;best=e}
  return best}
function meleeSwing(p,W){p.cd=W.rate;p.swingT=.16;p.swingDir*=-1;SFX.play(W.kill==='slice'?'slice':'swing');meleeHit(p,W)}
function meleeHit(p,W){
  const hits=[];
  for(const e of G.enemies){
    if(e.dead)continue;if(e.state==='down'&&W.kill==='knock')continue;
    const d=Math.hypot(e.x-p.x,e.y-p.y);if(d>W.range+e.r)continue;
    const ea=Math.atan2(e.y-p.y,e.x-p.x);if(angDiff(p.a,ea)>W.arc/2&&d>e.r+5)continue;
    if(!los(G.L,G.doors,p.x,p.y,e.x,e.y))continue;hits.push({e,d,ea})}
  hits.sort((a,b)=>a.d-b.d);
  const list=W.multi?hits:hits.slice(0,1);
  for(const h of list)hitEnemy(h.e,W.kill,h.ea,{implant:!!W.implant});
  if(list.length){G.hitstop=Math.max(G.hitstop,.045);G.shake+=2}
}
function fireGun(p,W){
  p.weapon.ammo--;p.cd=W.rate;
  const mx=p.x+Math.cos(p.a)*9,my=p.y+Math.sin(p.a)*9;
  for(let i=0;i<W.pellets;i++){const a=p.a+(Math.random()-.5)*W.spread,s=W.speed*rnd(.85,1.1);
    G.bullets.push({x:mx,y:my,vx:Math.cos(a)*s,vy:Math.sin(a)*s,owner:'p',life:W.life*rnd(.85,1.1),kill:W.kill,
      homing:(W.homing||0)*(hasImp('ghost')?2.6:1)+(hasImp('ghost')?1.2:0)})}
  GORE.flash(mx,my,18,'rgba(255,230,140,.9)');GORE.spark(mx,my,4,PAL.yellow,90);
  makeNoise(p.x,p.y,W.noise);G.shake+=W.id==='shotgun'?5:1.5;SFX.play(W.id);
}
function throwWeapon(p){
  if(!p.weapon)return;const a=p.a;
  G.thrown.push({x:p.x+Math.cos(a)*6,y:p.y+Math.sin(a)*6,vx:Math.cos(a)*360,vy:Math.sin(a)*360,w:p.weapon,a,va:26,t:0,live:true});
  p.weapon=null;p.cd=.15;SFX.play('throw');
}
function tryPickup(p){
  let best=-1,bd=18;G.pickups.forEach((k,i)=>{const d=Math.hypot(k.x-p.x,k.y-p.y);if(d<bd){bd=d;best=i}});
  if(best<0)return false;const k=G.pickups.splice(best,1)[0],old=p.weapon;p.weapon=k.w;
  if(old)G.pickups.push({x:p.x+rnd(-3,3),y:p.y+rnd(-3,3),w:old,a:rnd(6.28)});
  SFX.play('pickup');return true}
function dashHits(p){
  for(const e of G.enemies){if(e.dead||e.state==='down')continue;
    if(Math.hypot(e.x-p.x,e.y-p.y)<p.r+e.r+3){const a=Math.atan2(p.dvy,p.dvx);
      if(e.type==='dog')killEnemy(e,'blunt',a,{implant:true});else{knockdown(e,a);G.shake+=3}}}}
function startExec(p,e){
  const W=curDef(p);const gun=W.kind==='gun'&&p.weapon.ammo>0;
  p.exec={e,hits:gun?1:(W.kind==='gun'?3:W.exec||3),t:.1,gun,W};
  e.execd=true;p.a=Math.atan2(e.y-p.y,e.x-p.x);
  const d=Math.hypot(e.x-p.x,e.y-p.y);if(d>8){p.x+=(e.x-p.x)*(1-8/d);p.y+=(e.y-p.y)*(1-8/d)}
}
function updateExec(p,dt){
  const x=p.exec,e=x.e;x.t-=dt;p.a=Math.atan2(e.y-p.y,e.x-p.x);
  p.swingT=x.t>.05?0:.12;
  if(x.t>0)return;
  x.hits--;
  const hx=e.x+Math.cos(e.downA)*11,hy=e.y+Math.sin(e.downA)*11;
  GORE.blood(hx,hy,rnd(6.28),6.28,26,110);GORE.splat(hx,hy,rnd(6.28),.7);G.shake+=3.5;G.hitstop=Math.max(G.hitstop,.05);
  if(x.gun){SFX.play(p.weapon.id==='shotgun'?'shotgun':'pistol');p.weapon.ammo--;makeNoise(p.x,p.y,x.W.noise);GORE.flash(hx,hy,16,'rgba(255,230,140,.9)')}
  else SFX.play('crunch');
  if(x.hits<=0){p.exec=null;p.cd=.2;killEnemy(e,x.W.kill==='slice'?'decap':'exec',e.downA,{implant:!!x.W.implant})}
  else x.t=.22;
}
function hurtPlayer(kind,ang){
  const p=G.player;if(!p.alive)return'miss';
  if(p.inv>0||p.dashT>0)return'inv';
  if(p.plates>0){p.plates--;p.inv=.8;GORE.spark(p.x,p.y,28,PAL.cyan,170);SFX.play('plate');G.flash=.3;G.flashCol='#05d9e8';G.shake+=5;UI.msg('PLATING SHATTERED',1);return'plate'}
  killPlayer(kind,ang);return'dead'}
function killPlayer(kind,ang){
  const p=G.player;p.alive=false;p.exec=null;
  const k=kind==='shot'?(Math.random()<.4?'decap':'shot'):kind==='bite'?'bite':kind==='smash'?'smash':'blunt';
  corpseFX(p.x,p.y,k,ang,'player');
  if(p.weapon){G.pickups.push({x:p.x,y:p.y,w:p.weapon,a:rnd(6.28)});p.weapon=null}
  G.hitstop=.1;G.shake+=9;G.flash=.45;G.flashCol='#ff2340';G.glitch=.3;SFX.play('death');
  G.state='dead';G.deadT=0;if(G.chrono>0){G.chrono=0;SFX.chrono(false)}
}

// ---------- enemies ----------
function alertEnemy(e){if(e.state!=='alert'){e.state='alert';e.aimT=.3;e.react=0}}
function makeNoise(x,y,r){
  for(const e of G.enemies){if(e.dead||e.state==='down'||e.state==='alert')continue;
    if(Math.hypot(e.x-x,e.y-y)<r){e.state='search';e.sx=x;e.sy=y;e.lookT=2.5;e.path=null}}}
function knockdown(e,ang){
  if(e.dead)return;e.state='down';e.downT=2.8;e.downA=ang;e.vx=Math.cos(ang)*140;e.vy=Math.sin(ang)*140;e.windup=0;e.path=null;e.execd=false;
  SFX.play('punch');GORE.blood(e.x,e.y,ang,.8,6,60)}
function hitEnemy(e,kill,ang,o={}){
  if(e.dead)return;
  if(kill==='knock'){
    if(e.type==='dog'){killEnemy(e,'blunt',ang,o);return}
    if(e.state==='down')return;
    if(e.armor>0){e.armor--;e.stun=.45;e.vx=Math.cos(ang)*90;e.vy=Math.sin(ang)*90;GORE.spark(e.x,e.y,10,PAL.yellow);SFX.play('clank');alertEnemy(e);return}
    knockdown(e,ang);return}
  if(e.armor>0&&e.state!=='down'&&(kill==='shot'||kill==='blunt')){
    e.armor--;e.stun=.45;e.vx=Math.cos(ang)*90;e.vy=Math.sin(ang)*90;GORE.spark(e.x,e.y,14,PAL.yellow,140);SFX.play('clank');alertEnemy(e);return}
  killEnemy(e,kill,ang,o);
}
function killEnemy(e,kill,ang,o={}){
  if(e.dead)return;e.dead=true;e.state='dead';
  let k=kill;if(k==='slice')k=Math.random()<.5?'bisect':'decap';if(k==='knock')k='blunt';
  corpseFX(e.x,e.y,k,ang,e.type);
  if(e.weapon){G.thrown.push({x:e.x,y:e.y,vx:Math.cos(ang)*70+rnd(-20,20),vy:Math.sin(ang)*70+rnd(-20,20),w:e.weapon,a:rnd(6.28),va:10,t:.5,live:false});e.weapon=null}
  addKill(e,o.door?'door':k,o);
}
function canSee(e,p){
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
  const a=e.a+rnd(-spread,spread),mx=e.x+Math.cos(e.a)*9,my=e.y+Math.sin(e.a)*9;
  G.bullets.push({x:mx,y:my,vx:Math.cos(a)*350,vy:Math.sin(a)*350,owner:'e',life:1.3,kill:'shot'});
  GORE.flash(mx,my,14,'rgba(255,180,120,.85)');SFX.play('eshot');makeNoise(e.x,e.y,200)}
function updateEnemies(dt){
  const p=G.player;
  for(const e of G.enemies){
    if(e.dead)continue;
    if(e.state==='down'){slide(e,dt);if(!e.execd){e.downT-=dt;if(e.downT<=0){e.state='alert';e.aimT=.4;e.stun=.25}}continue}
    if(e.stun>0){e.stun-=dt;slide(e,dt);continue}
    const T=ETYPES[e.type],see=p.alive&&canSee(e,p);
    e.cd-=dt;e.atkCd-=dt;if(e.swingT>0)e.swingT-=dt;
    if(see){e.lx=p.x;e.ly=p.y;
      if(e.state!=='alert'){e.react+=dt;e.a=turnTo(e.a,Math.atan2(p.y-e.y,p.x-e.x),5*dt);if(e.react>=T.react)alertEnemy(e)}}
    else if(e.state!=='alert')e.react=Math.max(0,e.react-dt);
    let vx=0,vy=0;
    if(e.state==='alert'){
      if(!p.alive){e.state='search';e.sx=e.x;e.sy=e.y;e.lookT=3}
      else if(see){
        e.path=null;const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy),ap=Math.atan2(dy,dx);
        const ranged=e.weapon&&WEAPONS[e.weapon.id].kind==='gun';
        e.a=turnTo(e.a,ap,9*dt);
        if(ranged){
          if(d>120){vx=Math.cos(ap)*T.chase*.6;vy=Math.sin(ap)*T.chase*.6}
          if(d<200){e.aimT-=dt;
            if(e.aimT<=0&&e.cd<=0&&angDiff(e.a,ap)<.25){
              if(e.weapon.id==='smg'){enemyShoot(e,.1);e.burst++;if(e.burst>=3){e.burst=0;e.cd=.95}else e.cd=.09}
              else{enemyShoot(e,.06);e.cd=.8}}}
        }else{
          const reach=e.r+p.r+(e.type==='dog'?5:8);
          if(e.windup>0){e.windup-=dt;
            if(e.windup<=0){e.swingT=.15;e.swingDir*=-1;e.atkCd=.55;SFX.play(e.type==='dog'?'bite':'swing');
              if(d<reach+4&&angDiff(e.a,ap)<1.3)hurtPlayer(e.type==='dog'?'bite':'blunt',ap)}}
          else if(d<reach&&e.atkCd<=0)e.windup=e.type==='dog'?.13:.24;
          else if(d>=reach-2){vx=Math.cos(ap)*T.chase;vy=Math.sin(ap)*T.chase}
        }
      }else{
        e.aimT=Math.max(e.aimT,.25);
        if(followTo(e,e.lx,e.ly,T.chase,dt)){e.state='search';e.sx=e.lx;e.sy=e.ly;e.lookT=2.5;e.path=null}
        vx=e._vx;vy=e._vy}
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
      if(v===1){GORE.spark(px,py,5,'#ffd27a',80);b.dead=1;break}
      if(v===2)breakGlass(tx,ty,b.vx,b.vy);
      if(hitDoor(G.doors,px,py,b.x,b.y)){GORE.spark(px,py,4,'#ffd27a',60);b.dead=1;break}
      if(b.owner==='p'){for(const e of G.enemies){if(e.dead)continue;if(Math.hypot(e.x-b.x,e.y-b.y)<e.r+1.5){hitEnemy(e,b.kill,ang,{});b.dead=1;break}}}
      else if(p.alive&&Math.hypot(p.x-b.x,p.y-b.y)<p.r+1){const r=hurtPlayer('shot',ang);if(r!=='inv')b.dead=1}
    }
  }
  G.bullets=G.bullets.filter(b=>!b.dead);
}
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
      else if(v!==0&&v!==3){if(tileAtW(L,nx,t.y)!==0)t.vx*=-.35;else t.vy*=-.35;if(t.live)SFX.play('clank');t.live=false;break}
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
  if(!e.moving)return;const ph=Math.sin(e.walk);
  ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y));ctx.rotate(e.ma);ctx.fillStyle=col;
  ctx.fillRect(Math.round(ph*4)-1,-4,3,2);ctx.fillRect(Math.round(-ph*4)-1,2,3,2);ctx.restore()}
function drawChar(ctx,e,type,pose,wid,swingT,swingDir,windup,range,arc){
  drawFeet(ctx,e,CHAR[type].pants);
  ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y));ctx.rotate(e.a);
  ctx.drawImage(charSprite(type,pose==='dog'?'dog':pose),-12,-12);
  if(wid&&HOLD[pose]){const H=HOLD[pose],s=weaponSprite(wid),g=WSPR[wid];
    ctx.save();ctx.translate(H.x,H.y);let wa=0;
    if(pose==='melee'){wa=-.5;if(swingT>0){const k=1-swingT/.16;wa=swingDir*(-1.4+2.8*k)}if(windup>0)wa=-1.9}
    ctx.rotate(wa);ctx.drawImage(s,-g.gx,-g.gy);ctx.restore()}
  if(swingT>0&&range){ctx.globalCompositeOperation='lighter';ctx.strokeStyle=pose==='blades'?'rgba(255,42,109,.7)':'rgba(255,255,255,.5)';
    ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,range*.85,-arc/2,arc/2);ctx.stroke();ctx.globalCompositeOperation='source-over'}
  ctx.restore();
}
function drawEntities(ctx){
  const p=G.player;
  for(const k of G.pickups){const s=weaponSprite(k.w.id);drawRot(ctx,s,k.x,k.y,k.a,s.width/2,s.height/2);
    ctx.globalAlpha=.25+.25*Math.sin(G.t*6);drawRot(ctx,tint(s,'#ffffff'),k.x,k.y,k.a,s.width/2,s.height/2);ctx.globalAlpha=1}
  for(const t of G.thrown){const s=weaponSprite(t.w.id);drawRot(ctx,s,t.x,t.y,t.a,s.width/2,s.height/2)}
  for(const e of G.enemies){if(e.dead||e.state!=='down')continue;const wob=e.execd?0:Math.sin(G.t*9+e.home.x)*.06;drawRot(ctx,corpseSprite(e.type,'whole',2),e.x,e.y,e.downA+wob,20,14);
    if(!e.execd){const hx=e.x+Math.cos(e.downA)*11,hy=e.y+Math.sin(e.downA)*11;ctx.fillStyle=PAL.yellow;
      for(let i=0;i<3;i++){const a=G.t*5+i*2.1;ctx.fillRect(Math.round(hx+Math.cos(a)*6),Math.round(hy+Math.sin(a)*3)-2,1,1)}}}
  for(const e of G.enemies){if(e.dead||e.state==='down')continue;
    const pose=enemyPose(e),W=e.weapon?WEAPONS[e.weapon.id]:null;
    drawChar(ctx,e,e.type,pose,e.weapon&&e.weapon.id,e.swingT,e.swingDir,e.windup,W&&W.kind==='melee'?W.range:16,W?W.arc||1.4:1.4);
    if(e.stun>0&&e.armor===0){ctx.fillStyle=PAL.yellow;ctx.fillRect(Math.round(e.x)-1,Math.round(e.y)-10,2,2)}}
  // chrono / dash afterimages: rainbow trail, additive glow
  ctx.globalCompositeOperation='lighter';
  for(const a of G.after){const k=Math.max(0,a.t/a.life);ctx.globalAlpha=k*.75;const img=tint(charSprite('player',a.pose),a.col);drawRot(ctx,img,a.x,a.y,a.a,12,12)}
  ctx.globalCompositeOperation='source-over';
  for(const a of G.after){const k=Math.max(0,a.t/a.life);if(k<.6)continue;ctx.globalAlpha=(k-.6)*.9;drawRot(ctx,tint(charSprite('player',a.pose),a.col),a.x,a.y,a.a,12,12)}
  ctx.globalAlpha=1;
  if(p.alive){const W=curDef(p);
    if(p.inv>0&&p.plates===0&&p.dashT<=0&&Math.sin(G.t*40)>0)ctx.globalAlpha=.5;
    drawChar(ctx,p,'player',poseOf(p),p.weapon&&p.weapon.id,p.swingT,p.swingDir,0,W.kind==='melee'?W.range:0,W.arc||1.4);
    ctx.globalAlpha=1;
    if(G.chrono>0){ // chrono: the body itself shimmers through the rainbow
      const h=G.t*40,img=charSprite('player',poseOf(p));
      ctx.globalAlpha=.75;drawRot(ctx,tint(img,rainbow(h)),p.x,p.y,p.a,12,12);
      ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55;
      for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])drawRot(ctx,tint(img,rainbow(h+6)),p.x+dx,p.y+dy,p.a,12,12);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1}
    if(p.plates>0){ctx.strokeStyle='rgba(177,74,237,.55)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(Math.round(p.x),Math.round(p.y),8,0,7);ctx.stroke()}}
  ctx.lineWidth=1;
  for(const b of G.bullets){ctx.strokeStyle=b.owner==='p'?'#fff7b0':'#ff9a5a';ctx.beginPath();ctx.moveTo(b.x-b.vx*.012,b.y-b.vy*.012);ctx.lineTo(b.x,b.y);ctx.stroke()}
}
function drawDoors(ctx){
  for(const d of G.doors){ctx.save();ctx.translate(d.hx,d.hy);ctx.rotate(d.a);
    ctx.fillStyle='#2b1d40';ctx.fillRect(0,-1.5,d.len,3);ctx.fillStyle=PAL.violet;ctx.fillRect(0,-1.5,d.len,1);ctx.fillStyle=PAL.yellow;ctx.fillRect(d.len-3,0,1,1);
    ctx.restore()}}
function drawGlass(ctx){
  const L=G.L;
  for(const gl of L.glass){if(L.grid[gl.i]!==2)continue;const x=gl.x*TS,y=gl.y*TS;
    const vert=tileAt(L,gl.x,gl.y-1)!==0||tileAt(L,gl.x,gl.y+1)!==0;
    ctx.fillStyle='rgba(120,240,255,.28)';if(vert)ctx.fillRect(x+6,y,4,16);else ctx.fillRect(x,y+6,16,4);
    ctx.fillStyle='rgba(220,255,255,.7)';if(vert)ctx.fillRect(x+7,y+2,1,5);else ctx.fillRect(x+2,y+7,5,1)}}
function drawCones(ctx){
  for(const e of G.enemies){if(e.dead||e.state==='down')continue;
    ctx.fillStyle=e.state==='alert'?'rgba(255,35,64,.13)':e.state==='search'?'rgba(255,228,77,.1)':'rgba(5,217,232,.08)';
    ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.arc(e.x,e.y,e.state==='alert'?60:110,e.a-1.25,e.a+1.25);ctx.closePath();ctx.fill();
    if(e.state!=='idle'){ctx.fillStyle=e.state==='alert'?PAL.red:PAL.yellow;ctx.fillRect(Math.round(e.x)-1,Math.round(e.y)-14,2,4);ctx.fillRect(Math.round(e.x)-1,Math.round(e.y)-9,2,1)}}}
