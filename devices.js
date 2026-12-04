'use strict';
// HOTLINE NC — hackable devices: cameras, turrets, terminals, vending machines + explosions
// device actions are built into the target (no quickhack slot needed), they only cost RAM
const DEV_ACTIONS={
  camera:['loop'],
  turret:['friendly','shutdown'],
  terminal:['breach','lockdown','overload'],
  vending:['detonate'],
};
Object.assign(HACKS,{
  loop:{name:'LOOP FEED',ram:1,t:.5,dev:true,desc:'Camera shows a loop. Off for good.'},
  friendly:{name:'FRIENDLY FIRE',ram:2,t:.9,dev:true,desc:'Turret switches sides.'},
  shutdown:{name:'SHUT DOWN',ram:1,t:.5,dev:true,desc:'Turret goes dark.'},
  breach:{name:'BREACH',ram:1,t:.4,dev:true,desc:'Jack into the network: solve the code matrix for big bonuses.'},
  lockdown:{name:'LOCKDOWN',ram:1,t:.4,dev:true,desc:'Seals the nearest door for 8 s.'},
  overload:{name:'OVERLOAD',ram:1,t:.4,dev:true,desc:'Loud flash. Everyone nearby comes to look.'},
  detonate:{name:'DETONATE',ram:2,t:.7,dev:true,desc:'Blows the machine up. Anyone close dies.'},
});
const DEV_CH={Y:'camera',Z:'turret',Q:'terminal',A:'vending'};

function makeDevices(L){
  return L.devs.map(d=>{
    const o={kind:'dev',dtype:d.type,x:d.x*TS+8,y:d.y*TS+8,tx:d.x,ty:d.y,a:0,a0:0,off:false,dead:false,side:'enemy',cd:0,burst:0,alarmT:0,t:rnd(6)};
    if(d.type==='camera'||d.type==='turret'){ // wall-mounted: face the open side, eye on the wall edge
      for(const[dx,dy]of[[0,1],[1,0],[-1,0],[0,-1]])if(tileAt(L,d.x+dx,d.y+dy)===0){o.a0=Math.atan2(dy,dx);break}
      o.a=o.a0;o.x+=Math.cos(o.a0)*9;o.y+=Math.sin(o.a0)*9}
    return o})}

function boom(x,y,r,o={}){
  const p=G.player;
  GORE.flash(x,y,r*1.6,'rgba(255,200,110,.95)');GORE.spark(x,y,50,PAL.yellow,220);GORE.spark(x,y,30,PAL.orange,160);
  pdisc(GORE.g,x,y,r*.6,'rgba(10,6,8,.55)');for(let i=0;i<14;i++)GORE.dot(x+rnd(-r,r),y+rnd(-r,r),2,'#1a0c08',false);
  SFX.play('shotgun');SFX.play('crunch');G.shake+=11;G.flash=.25;G.flashCol='#ffb060';makeNoise(x,y,320);
  for(const e of G.enemies){if(e.dead)continue;const d=Math.hypot(e.x-x,e.y-y);if(d<r+e.r)killEnemy(e,'blast',Math.atan2(e.y-y,e.x-x),{implant:!!o.implant});
    else if(d<r*2&&e.state!=='down'&&e.type!=='drone')knockdown(e,Math.atan2(e.y-y,e.x-x))}
  if(p.alive&&Math.hypot(p.x-x,p.y-y)<r+p.r)hurtPlayer('smash',Math.atan2(p.y-y,p.x-x));
  const L=G.L;for(let ty=Math.floor((y-r)/TS);ty<=Math.floor((y+r)/TS);ty++)for(let tx=Math.floor((x-r)/TS);tx<=Math.floor((x+r)/TS);tx++)
    if(tileAt(L,tx,ty)===2)breakGlass(tx,ty,tx*TS+8-x,ty*TS+8-y);
}

function applyDevHack(id,d){
  switch(id){
    case 'breach':BREACH.start(d);break;
    case 'loop':d.off=true;SFX.play('click');G.popups.push({x:d.x,y:d.y-10,text:'LOOPED',t:.8,col:PAL.cyan});break;
    case 'shutdown':d.off=true;SFX.play('chronoEnd');GORE.spark(d.x,d.y,12,PAL.cyan,80);break;
    case 'friendly':d.side='player';d.off=false;SFX.play('select');G.popups.push({x:d.x,y:d.y-10,text:'FRIENDLY',t:.9,col:PAL.lime});break;
    case 'lockdown':{let best=null,bd=110;for(const dr of G.doors){const dd=Math.hypot(dr.hx-d.x,dr.hy-d.y);if(dd<bd){bd=dd;best=dr}}
      if(!best){SFX.play('deny');break}best.a=best.a0;best.av=0;best.locked=8;G.L.grid[best.ty*G.L.w+best.tx]=1;
      for(const e of G.enemies)e.path=null;SFX.play('door');SFX.play('clank');G.popups.push({x:best.hx,y:best.hy-8,text:'LOCKED',t:1,col:PAL.red});break}
    case 'overload':GORE.flash(d.x,d.y,40,'rgba(5,217,232,.9)');GORE.spark(d.x,d.y,30,PAL.cyan,160);SFX.play('glass');makeNoise(d.x,d.y,300);
      for(const e of G.enemies){if(e.dead||e.state==='down'||e.state==='alert')continue;if(Math.hypot(e.x-d.x,e.y-d.y)<300){e.state='search';e.sx=d.x;e.sy=d.y;e.lookT=3;e.path=null}}break;
    case 'detonate':d.dead=true;G.L.grid[d.ty*G.L.w+d.tx]=0;boom(d.x,d.y,30,{implant:true});
      for(let i=0;i<10;i++)GORE.gib(d.x,d.y,rnd(6.28),rnd(80,200),pick(['chip','bone']),'thug');GORE.glass(d.x,d.y,1,0);break;
  }
}

function updateDevices(dt){
  const p=G.player;
  for(const dr of G.doors)if(dr.locked>0){dr.locked-=dt;dr.a=dr.a0;dr.av=0;if(dr.locked<=0){dr.locked=0;G.L.grid[dr.ty*G.L.w+dr.tx]=0}}
  for(const d of G.devices){
    if(d.dead||d.off)continue;d.t+=dt;d.cd-=dt;
    if(d.dtype==='camera'){
      d.a=d.a0+Math.sin(d.t*.55)*.9;d.alarmT-=dt;
      if(p.alive&&d.alarmT<=0){const dx=p.x-d.x,dy=p.y-d.y,dist=Math.hypot(dx,dy);
        if(dist<120&&angDiff(d.a,Math.atan2(dy,dx))<.5&&los(G.L,G.doors,d.x,d.y,p.x,p.y)){
          d.alarmT=3;SFX.play('alert');UI.msg('CAMERA ALARM',1);G.popups.push({x:d.x,y:d.y-10,text:'!!',t:.8,col:PAL.red});
          for(const e of G.enemies){if(e.dead||e.state==='down')continue;e.lx=p.x;e.ly=p.y;e.state='alert';e.aimT=.4;e.react=0}}}
    }else if(d.dtype==='turret'){
      let tx=null,ty=null;
      if(d.side==='enemy'){if(p.alive&&Math.hypot(p.x-d.x,p.y-d.y)<210&&angDiff(d.a0,Math.atan2(p.y-d.y,p.x-d.x))<1.3&&los(G.L,G.doors,d.x,d.y,p.x,p.y)){tx=p.x;ty=p.y}}
      else{let bd=230;for(const e of G.enemies){if(e.dead)continue;const dd=Math.hypot(e.x-d.x,e.y-d.y);
        if(dd<bd&&angDiff(d.a0,Math.atan2(e.y-d.y,e.x-d.x))<1.4&&los(G.L,G.doors,d.x,d.y,e.x,e.y)){bd=dd;tx=e.x;ty=e.y}}}
      if(tx===null){d.a=turnTo(d.a,d.a0+Math.sin(d.t*.8)*.8,2*dt);d.burst=0;continue}
      const ap=Math.atan2(ty-d.y,tx-d.x);d.a=turnTo(d.a,ap,4*dt);
      if(d.cd<=0&&angDiff(d.a,ap)<.15){const mx=d.x+Math.cos(d.a)*8,my=d.y+Math.sin(d.a)*8,a=d.a+rnd(-.05,.05);
        G.bullets.push({x:mx,y:my,vx:Math.cos(a)*380,vy:Math.sin(a)*380,owner:d.side==='enemy'?'e':'b',src:d,kk:'turret',life:1,kill:'shot'});
        GORE.muzzle(mx,my,d.a,false);GORE.casing(d.x,d.y,d.a,false);SFX.play('smg');makeNoise(d.x,d.y,200);
        d.burst++;if(d.burst>=4){d.burst=0;d.cd=1.1}else d.cd=.1}
    }
  }
}

// ---------- drawing ----------
function devSprite(type,state){return spr('dev'+type+state,()=>{let c,p;
  switch(type){
    case 'camera':c=mk(12,8);p=P(c);p.rect(0,1,3,6,PAL.steel[3]);p.rect(3,1,7,6,'#2a2f3a');p.rect(3,1,7,1,PAL.steel[2]);p.rect(10,2,2,4,'#111');
      p.dot(11,3,state==='off'?'#333':PAL.red);break;
    case 'turret':c=mk(16,12);p=P(c);p.ell(5,6,5,5,'#2a2f3a');p.ell(5,6,3.5,3.5,PAL.steel[3]);p.rect(8,4,8,2,PAL.steel[2]);p.rect(8,7,7,2,PAL.steel[2]);
      p.dot(5,6,state==='off'?'#333':state==='player'?PAL.lime:PAL.red);break;
    case 'terminal':c=mk(16,16);p=P(c);p.rect(1,2,14,12,'#1b2230');p.rect(2,3,12,7,'#062028');for(let i=0;i<3;i++)p.rect(3,4+i*2,4+((i*5)%7),1,state==='off'?'#244':PAL.cyan);
      p.rect(3,11,10,2,'#2a3344');p.dot(13,11,PAL.lime);break;
    case 'vending':c=mk(16,16);p=P(c);p.rect(1,1,14,14,'#3a0d2a');p.rect(2,2,8,11,'#0a3040');
      for(let y=0;y<3;y++)for(let x=0;x<3;x++)p.rect(3+x*2.5,3+y*3.5,2,2,[PAL.pink,PAL.yellow,PAL.cyan,PAL.lime][(x+y)%4]);
      p.rect(11,3,3,2,PAL.yellow);p.rect(11,7,3,5,'#111');p.rect(1,14,14,1,PAL.pink);break;
  }
  return c})}
function drawDevices(c){
  for(const d of G.devices){
    if(d.dtype==='vending'){if(d.dead){c.fillStyle='#1a0c10';c.fillRect(d.tx*TS+2,d.ty*TS+2,12,12)}else c.drawImage(devSprite('vending',''),d.tx*TS,d.ty*TS);continue}
    if(d.dtype==='terminal'){c.drawImage(devSprite('terminal',d.off?'off':''),d.tx*TS,d.ty*TS);continue}
    if(d.dtype==='camera'){
      if(!d.off&&!d.dead){const col=d.alarmT>0?'rgba(255,35,64,.2)':'rgba(255,228,77,.12)';drawRot(c,coneSprite(120,.5,col,col.replace(/[\d.]+\)$/,'.4)')),d.x,d.y,d.a,120,120)}
      drawRot(c,devSprite('camera',d.off?'off':''),d.x,d.y,d.a,2,4)}
    if(d.dtype==='turret'){
      if(d.side==='player'&&!d.off&&!d.dead){ // hacked: green ring + laser sight so you can see it's on your side
        c.strokeStyle='rgba(125,255,106,.55)';c.lineWidth=1;c.beginPath();c.arc(d.x,d.y,9+Math.sin(G.t*5),0,6.283);c.stroke();
        c.strokeStyle='rgba(125,255,106,.35)';c.beginPath();c.moveTo(d.x+Math.cos(d.a)*8,d.y+Math.sin(d.a)*8);c.lineTo(d.x+Math.cos(d.a)*90,d.y+Math.sin(d.a)*90);c.stroke()}
      drawRot(c,devSprite('turret',d.off?'off':d.side),d.x,d.y,d.a,5,6)}
  }
}
