'use strict';
// HOTLINE NC — cyberdeck: scan mode (slow motion), tap a target, pick a quickhack, upload, effect
const SCAN_RANGE=250,WALL_RANGE0=70;let WALL_RANGE=70;   // full range with line of sight, short range through walls
// can the player reach this target? (m = range multiplier, used for upload tolerance)
function hackReach(t,m=1){const p=G.player,d=Math.hypot(t.x-p.x,t.y-p.y);
  if(d<=WALL_RANGE*m)return true;return d<=SCAN_RANGE*m&&los(G.L,G.doors,p.x,p.y,t.x,t.y)}
function throughWall(t){const p=G.player;return!los(G.L,G.doors,p.x,p.y,t.x,t.y)}
function hackTargets(){
  const list=[];
  for(const e of G.enemies)if(!e.dead&&hackReach(e))list.push(e);
  for(const d of G.devices){if(d.dead||d.off&&d.dtype!=='turret')continue;if(hackReach(d))list.push(d)}
  return list}
function hackOptions(t){if(t&&t.kind==='dev')return DEV_ACTIONS[t.dtype];const D=deckDef();return(D&&D.pre?[D.pre]:[]).concat(G.loadout.hacks)}
function hackUsable(id,t){
  if(!t||t.dead)return false;
  if(t.kind==='dev'){if(!DEV_ACTIONS[t.dtype].includes(id))return false;if(id==='breach')return!t.breached;if(id==='friendly')return t.side!=='player'||t.off;return!t.off}
  if(HACKS[id].dev)return false;
  if(t.type==='boss'&&id!=='ping'&&id!=='storm')return false;   // full borg: military ICE
  if(t.type==='informant'&&!t.talked&&id!=='ping'&&id!=='reboot')return false;
  if(id==='glitch')return!!t.weapon&&!t.builtin;
  return true}

function toggleScan(){
  WALL_RANGE=hasSkill('reach')?110:WALL_RANGE0;const p=G.player,D=deckDef();
  if(G.scan){endScan();return}
  if(!p.alive||p.exec||G.fade)return;
  if(!D){UI.msg('NO CYBERDECK INSTALLED',.8);SFX.play('deny');return}
  if(G.offline>0){UI.msg('DECK OFFLINE',.8);SFX.play('deny');return}
  // pre-select the nearest hackable enemy so the quickhack bar is there right away; a tap switches targets
  const cand=hackTargets().filter(e=>e.kind!=='dev'),dist=e=>Math.hypot(e.x-p.x,e.y-p.y)+(throughWall(e)?1000:0); // prefer visible targets
  const near=cand.sort((a,b)=>dist(a)-dist(b))[0]||null;
  G.scan={target:near,t:0};IN.L=null;IN.R=null;IN.updSticks();IN.held.atk=false;
  SFX.play('chrono');G.glitch=Math.max(G.glitch,.12);UI.hackBar();
}
function endScan(){if(!G.scan)return;G.scan=null;IN.scanTap=null;SFX.play('chronoEnd');UI.hackBar()}

function startUpload(id){
  const s=G.scan,p=G.player,D=deckDef(),H=HACKS[id];if(!s||!s.target||!H)return;
  if(!hackUsable(id,s.target)){SFX.play('deny');return}
  if(p.ram<H.ram){SFX.play('deny');UI.msg('NOT ENOUGH RAM',.7);return}
  G.uploads=G.uploads.filter(u=>u.tg!==s.target);
  p.ram-=H.ram;G.uploads.push({tg:s.target,id,t:0,dur:H.t/D.speed*(hasSkill('fastup')?.7:1),lost:0});
  SFX.play('select');endScan();
}

function updateHacking(dt){
  const p=G.player,D=deckDef();
  if(D){p.ramT=(p.ramT||0)+dt;if(p.ramT>=3){p.ramT=0;p.ram=Math.min(D.ram,p.ram+1)}}
  if(G.ping>0)G.ping-=dt;
  if(G.offline>0){G.offline-=dt;if(G.offline<=0)UI.msg('SYSTEMS BACK ONLINE',.8)}
  // enemy netrunner uploading into you
  const I=G.intrusion;
  if(I){const e=I.src;
    if(e.dead||e.state==='down'||e.blind>0||e.stun>0||e.berserk>0||!p.alive||!los(G.L,G.doors,e.x,e.y,p.x,p.y)){G.intrusion=null;e.hackCd=3;if(p.alive)UI.msg('INTRUSION BLOCKED',.7)}
    else{I.t+=dt*G.ts;if(I.t>=I.dur){G.intrusion=null;e.hackCd=7;G.offline=5;G.glitch=.6;G.flash=.25;G.flashCol='#05d9e8';SFX.play('chronoEnd');
      if(G.chrono>0){G.chrono=0;SFX.chrono(false)}endScan();G.uploads=[];UI.msg('YOU GOT HACKED · IMPLANTS OFFLINE',1.6)}}}
  if(G.scan){
    const s=G.scan;s.t+=dt;
    if(!p.alive||p.exec){endScan();return}
    const tap=IN.scanTap;IN.scanTap=null;
    if(tap){const w=screenToWorld(tap.x,tap.y);let best=null,bd=28;   // generous radius: fingers are fat
      for(const e of hackTargets()){const d=Math.hypot(e.x-w.x,e.y-w.y);if(d<bd){bd=d;best=e}}
      if(best){if(best!==s.target){s.target=best;SFX.play('click');UI.hackBar()}}
      else{let any=null,ad=28;for(const e of G.enemies.concat(G.devices||[])){if(e.dead)continue;const d=Math.hypot(e.x-w.x,e.y-w.y);if(d<ad){ad=d;any=e}}
        SFX.play('empty');if(any)UI.msg(Math.hypot(any.x-p.x,any.y-p.y)>SCAN_RANGE?'OUT OF RANGE':'TOO FAR THROUGH WALL',.7)}}
    if(s.target&&(s.target.dead||!hackTargets().includes(s.target))){s.target=null;UI.hackBar()}
    const opts=hackOptions(s.target);for(let i=0;i<4;i++)if(IN.take('qh'+i)&&s.target&&opts[i])startUpload(opts[i]);
  }
  for(const u of G.uploads){
    const t=u.tg;if(t.dead){u.done=1;continue}
    if(!p.alive){u.done=1;continue}
    if(!hackReach(t,1.3)){u.lost+=dt;if(u.lost>.5){u.done=1;UI.msg('UPLOAD LOST',.7);SFX.play('deny');continue}}
    else u.lost=0;
    u.t+=dt;if(u.t>=u.dur){u.done=1;applyHack(u.id,t);if(hasSkill('chain')&&t.kind!=='dev'&&Math.random()<.5)chainHack(u.id,t)}
  }
  G.uploads=G.uploads.filter(u=>!u.done);
}

// daisy chain: the hack jumps to the nearest other enemy in sight
function chainHack(id,t){let best=null,bd=90;for(const e of G.enemies){if(e===t||e.dead||e.type==='boss')continue;const d=Math.hypot(e.x-t.x,e.y-t.y);
    if(d<bd&&los(G.L,G.doors,t.x,t.y,e.x,e.y)){bd=d;best=e}}
  if(!best||!hackUsable(id,best))return;G.bolts.push(bolt(t.x,t.y,best.x,best.y));G.popups.push({x:best.x,y:best.y-12,text:'CHAIN',t:.8,col:PAL.cyan});applyHack(id,best)}
function applyHack(id,e){
  if(e.kind==='dev'){applyDevHack(id,e);return}
  if(e.phantom){PSY.vanish(e);UI.msg('NO SIGNAL · NOBODY THERE',1.4);return}   // the one honest test
  const a=e.a+Math.PI;
  switch(id){
    case 'short':
      GORE.spark(e.x,e.y,26,PAL.cyan,150);SFX.play('plate');
      if(e.armor>0){e.armor=0;e.stun=.7;alertEnemy(e);UI.msg('ARMOR FRIED',.6);break}
      killEnemy(e,'fry',a,{implant:true});break;
    case 'glitch':{
      const w=e.weapon,W=WEAPONS[w.id];e.weapon=null;
      if(W.kind==='gun'){const hx=e.x+Math.cos(e.a)*7,hy=e.y+Math.sin(e.a)*7;SFX.play('shotgun');
        GORE.flash(hx,hy,18,'rgba(255,200,120,.9)');GORE.spark(hx,hy,18,PAL.yellow,160);GORE.blood(hx,hy,e.a,2.4,30,140);
        GORE.gib(hx,hy,e.a+rnd(-1,1),rnd(80,140),'arm',e.type);GORE.splat(hx,hy,e.a,.6);
        if(e.state!=='down')knockdown(e,a);G.shake+=4;G.popups.push({x:e.x,y:e.y-10,text:'GLITCH',t:.8,col:PAL.cyan})}
      else{G.thrown.push({x:e.x,y:e.y,vx:Math.cos(e.a)*60,vy:Math.sin(e.a)*60,w,a:rnd(6.28),va:8,t:.5,live:false});
        SFX.play('clank');e.stun=.5;alertEnemy(e)}
      break}
    case 'reboot':e.blind=4;e.state='search';e.path=null;e.sx=e.x;e.sy=e.y;e.lookT=4;e.windup=0;
      GORE.spark(e.x,e.y-4,10,PAL.cyan,60);SFX.play('click');G.popups.push({x:e.x,y:e.y-10,text:'BLIND',t:.8,col:PAL.cyan});break;
    case 'berserk':e.berserk=6;e.state='alert';e.windup=0;SFX.play('alert');
      G.popups.push({x:e.x,y:e.y-10,text:'BERSERK',t:.9,col:PAL.red});break;
    case 'ping':G.ping=6;SFX.play('alert');break;
    case 'storm':redStorm(e);break;
  }
}

// RED STORM: lightning arcs from you to the target, then jumps to everyone packed close (chain, max 8)
function redStorm(t){
  const hit=[t],q=[t];
  while(q.length&&hit.length<8){const s=q.shift();for(const o of G.enemies){if(o.dead||hit.includes(o)||hit.length>=8)continue;
    if(Math.hypot(o.x-s.x,o.y-s.y)<58&&los(G.L,G.doors,s.x,s.y,o.x,o.y)){hit.push(o);q.push(o);G.bolts.push(bolt(s.x,s.y,o.x,o.y))}}}
  const p=G.player;G.bolts.push(bolt(p.x,p.y,t.x,t.y));
  SFX.play('zap');G.flash=.25;G.flashCol='#ff2340';G.shake+=6;
  for(const e of hit){GORE.spark(e.x,e.y,24,PAL.red,170);killEnemy(e,'zap',rnd(6.28),{implant:true})}
  if(hit.length>2)G.popups.push({x:t.x,y:t.y-16,text:'CHAIN x'+hit.length,t:1.2,col:PAL.red})}
function bolt(x0,y0,x1,y1){const pts=[[x0,y0]],n=Math.max(3,Math.round(Math.hypot(x1-x0,y1-y0)/9)),nx=-(y1-y0),ny=x1-x0,l=Math.hypot(nx,ny)||1;
  for(let i=1;i<n;i++){const k=i/n,j=rnd(-6,6);pts.push([x0+(x1-x0)*k+nx/l*j,y0+(y1-y0)*k+ny/l*j])}pts.push([x1,y1]);return{pts,t:.45}}
function drawBolts(c){for(const b of G.bolts){const on=b.t>.3||Math.sin(b.t*60)>0;if(!on)continue;
  for(let i=1;i<b.pts.length;i++){pline(c,b.pts[i-1][0],b.pts[i-1][1],b.pts[i][0],b.pts[i][1],i%2?PAL.red:'#ff8a9a');
    pline(c,b.pts[i-1][0]+1,b.pts[i-1][1],b.pts[i][0]+1,b.pts[i][1],'rgba(255,35,64,.5)')}}}
// berserk AI: hunt the nearest other enemy; kills count as yours
function updateBerserk(e,dt){
  const T=ETYPES[e.type];e.berserk-=dt;
  if(e.berserk<=0){e.berserk=0;alertEnemy(e);return{vx:0,vy:0}}
  let t=null,bd=1e9;for(const o of G.enemies){if(o===e||o.dead)continue;const d=Math.hypot(o.x-e.x,o.y-e.y);if(d<bd){bd=d;t=o}}
  if(!t)return{vx:0,vy:0};
  const ap=Math.atan2(t.y-e.y,t.x-e.x),see=los(G.L,G.doors,e.x,e.y,t.x,t.y),W=e.weapon&&WEAPONS[e.weapon.id];
  if(see&&W&&W.kind==='gun'&&bd<220){e.a=turnTo(e.a,ap,10*dt);e.path=null;
    if(e.cd<=0&&angDiff(e.a,ap)<.2){const mx=e.x+Math.cos(e.a)*13,my=e.y+Math.sin(e.a)*13;
      G.bullets.push({x:mx,y:my,vx:Math.cos(e.a)*350,vy:Math.sin(e.a)*350,owner:'b',src:e,life:1.3,kill:'shot'});
      GORE.muzzle(mx,my,e.a,false);GORE.casing(e.x,e.y,e.a,false);e.recoil=.1;SFX.play('eshot');e.cd=.35}
    return{vx:0,vy:0}}
  const reach=e.r+t.r+8;
  if(see&&bd<reach+2){e.a=turnTo(e.a,ap,10*dt);
    if(e.atkCd<=0){e.swingT=.15;e.swingDir*=-1;e.atkCd=.5;SFX.play(e.type==='dog'?'bite':'swing');
      if(t.state==='down'||t.type==='dog'||!t.armor)killEnemy(t,e.type==='dog'?'bite':'blunt',ap,{berserk:true});else{t.armor=0;t.stun=.5}}
    return{vx:0,vy:0}}
  followTo(e,t.x,t.y,T.chase,dt);return{vx:e._vx,vy:e._vy}}

// ---------- drawing ----------
function drawBrackets(c,x,y,r,col){c.fillStyle=col;x=Math.round(x);y=Math.round(y);
  for(const[sx,sy]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const cx=x+sx*r,cy=y+sy*r;c.fillRect(sx<0?cx:cx-3,cy,4,1);c.fillRect(cx,sy<0?cy:cy-3,1,4)}}
function drawHackWorld(c){
  const p=G.player;
  if(G.ping>0||G.scan)for(const e of G.enemies){if(e.dead||e.phantom)continue; // see through walls
    if(G.ping>0&&Math.sin(G.t*10)>-.3){c.globalAlpha=.55;drawRot(c,tint(charSprite(e.type,enemyPose(e)),PAL.red),e.x,e.y,e.a,12,12);c.globalAlpha=1}}
  if(G.scan){const tg=hackTargets(),s=G.scan;
    for(const e of tg){const sel=e===s.target,wall=throughWall(e);
      if(wall&&!sel&&Math.sin(G.t*12+e.x)<-.2)continue; // through-wall targets: dim, flickering brackets
      drawBrackets(c,e.x,e.y,sel?10+(Math.sin(G.t*30)>0?1:0):9,sel?PAL.yellow:wall?'#2a8f99':PAL.cyan);
      if(sel){drawText(c,(e.dtype||e.type).toUpperCase(),e.x,e.y-19,PAL.yellow,1)}}
    // range ring
    c.globalAlpha=.5;c.drawImage(ringSprite(SCAN_RANGE,'rgba(5,217,232,.5)'),Math.round(p.x)-SCAN_RANGE-1,Math.round(p.y)-SCAN_RANGE-1);
    c.drawImage(ringSprite(WALL_RANGE,'rgba(5,217,232,.35)'),Math.round(p.x)-WALL_RANGE-1,Math.round(p.y)-WALL_RANGE-1);c.globalAlpha=1}
  for(const u of G.uploads){const t=u.tg,x=Math.round(t.x)-10,y=Math.round(t.y)-17,k=Math.min(1,u.t/u.dur);
    c.fillStyle='#000';c.fillRect(x-1,y-1,22,4);c.fillStyle='#0a3040';c.fillRect(x,y,20,2);c.fillStyle=u.lost>0?PAL.red:PAL.cyan;c.fillRect(x,y,Math.round(20*k),2);
    drawText(c,HACKS[u.id].name,t.x,y-8,u.lost>0?PAL.red:PAL.cyan,1)}
  const I=G.intrusion;
  if(I){const e=I.src,k=Math.min(1,I.t/I.dur),n=Math.floor(Math.hypot(p.x-e.x,p.y-e.y)/3);c.fillStyle=PAL.red;
    for(let i=0;i<n;i++)if((i+Math.floor(G.t*30))%3===0)c.fillRect(Math.round(e.x+(p.x-e.x)*i/n),Math.round(e.y+(p.y-e.y)*i/n),1,1);
    const x=Math.round(p.x)-10,y=Math.round(p.y)-17;c.fillStyle='#000';c.fillRect(x-1,y-1,22,4);c.fillStyle='#3a0010';c.fillRect(x,y,20,2);c.fillStyle=PAL.red;c.fillRect(x,y,Math.round(20*k),2);
    if(Math.sin(G.t*14)>0)drawText(c,'INTRUSION',p.x,y-8,PAL.red,1)}
  for(const e of G.enemies){if(e.dead)continue;
    if(e.blind>0){c.fillStyle=Math.sin(G.t*20)>0?PAL.cyan:'#ffffff';for(let i=0;i<3;i++){const a=G.t*4+i*2.1;c.fillRect(Math.round(e.x+Math.cos(a)*5),Math.round(e.y-9+Math.sin(a)*2),1,1)}}
    if(e.berserk>0&&Math.sin(G.t*16)>0)drawText(c,'!',e.x,e.y-20,PAL.red,1)}
}
function drawScanOverlay(ctx){
  if(!G.scan)return;
  ctx.fillStyle='rgba(5,217,232,.07)';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='rgba(5,217,232,.12)';const o=Math.floor(G.t*12)%8;
  for(let x=o;x<W;x+=8)ctx.fillRect(x,0,1,H);for(let y=o;y<H;y+=8)ctx.fillRect(0,y,W,1);
  const pat=ctx.createPattern(ditherTile(6,'#05d9e8'),'repeat');ctx.fillStyle=pat;ctx.globalAlpha=.5;
  ctx.fillRect(0,0,W,4);ctx.fillRect(0,H-4,W,4);ctx.fillRect(0,0,4,H);ctx.fillRect(W-4,0,4,H);ctx.globalAlpha=1;
  const ty=Math.round(H*.2),bl=Math.sin(G.t*8)>-.4;if(bl)drawText(ctx,G.scan.target?'PICK A QUICKHACK':'TAP A TARGET',W/2,ty,G.scan.target?PAL.yellow:PAL.cyan,1);
}
