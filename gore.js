'use strict';
// HOTLINE NC — gore: persistent blood decals, flying drops, gibs, corpses, fountains, sparks
const GORE={
  init(L){
    const w=L.w*TS,h=L.h*TS;this.L=L;this.c=mk(w,h);this.g=this.c.getContext('2d');this.g.imageSmoothingEnabled=false;
    this.gw=Math.ceil(w/4);this.gh=Math.ceil(h/4);this.grid=new Uint8Array(this.gw*this.gh);
    this.parts=[];this.gibs=[];this.bodies=[];this.emit=[];this.sparks=[];this.flashes=[];this.pools=[];this.casings=[];this.muzzles=[];
  },
  // per-floor state: every floor keeps its own blood, bodies and casings
  KEYS:['L','c','g','gw','gh','grid','parts','gibs','bodies','emit','sparks','flashes','pools','casings','muzzles'],
  snapshot(){const o={};for(const k of this.KEYS)o[k]=this[k];return o},
  restore(o){for(const k of this.KEYS)this[k]=o[k]},
  mark(x,y,r){const x0=Math.max(0,Math.floor((x-r)/4)),x1=Math.min(this.gw-1,Math.floor((x+r)/4)),y0=Math.max(0,Math.floor((y-r)/4)),y1=Math.min(this.gh-1,Math.floor((y+r)/4));
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++)this.grid[j*this.gw+i]=1},
  bloodAt(x,y){const i=Math.floor(x/4),j=Math.floor(y/4);if(i<0||j<0||i>=this.gw||j>=this.gh)return false;return this.grid[j*this.gw+i]===1},
  dot(x,y,s,col,mark=true){this.g.fillStyle=col;this.g.fillRect(Math.round(x-s/2),Math.round(y-s/2),s,s);if(mark)this.mark(x,y,s/2)},
  blob(x,y,r,col){pdisc(this.g,x,y,r,col);this.mark(x,y,r*.8)},
  blood(x,y,ang,spread,n,speed){
    for(let i=0;i<n;i++){if(this.parts.length>1800)break;const a=ang+(Math.random()-.5)*spread,s=speed*(.25+Math.random()*.9);
      this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.1+Math.random()*.4,s:Math.random()<.28?2:1,col:pick(BLOODS)})}},
  glass(x,y,vx,vy){const a=Math.atan2(vy,vx);for(let i=0;i<16;i++){const b=a+rnd(-.9,.9),s=rnd(30,150);
    this.parts.push({x:x+rnd(-6,6),y:y+rnd(-6,6),vx:Math.cos(b)*s,vy:Math.sin(b)*s,life:rnd(.1,.35),s:1,col:pick(['#bff6ff','#7fe9f5','#e8ffff']),glass:1})}},
  wallSplat(x,y){this.splat(x,y,rnd(6.28),1.3);for(let i=0;i<9;i++)this.blob(x+rnd(-7,7),y+rnd(-7,7),rnd(1,3.2),pick(BLOODS));
    for(let i=0;i<5;i++){const dx=x+rnd(-6,6),dy=y+rnd(-5,5),l=rnd(3,8);this.g.fillStyle=BLOODS[1];this.g.fillRect(Math.round(dx),Math.round(dy),1,Math.round(l))}},
  spark(x,y,n,col,speed=120){for(let i=0;i<n;i++){const a=rnd(Math.PI*2),s=speed*rnd(.3,1);this.sparks.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(.08,.3),col})}},
  flash(x,y,r,col){this.flashes.push({x,y,r,col,t:.06})},
  muzzle(x,y,a,big){this.muzzles.push({x,y,a,big,t:.06,f:Math.random()<.5})},
  casing(x,y,a,shell){if(this.casings.length>80)return;const b=a+Math.PI/2+rnd(-.4,.4),s=rnd(50,90);
    this.casings.push({x,y,vx:Math.cos(b)*s,vy:Math.sin(b)*s,z:4,vz:rnd(40,70),a:rnd(6.28),col:shell?'#c8182c':'#e8c04a',shell})},
  gib(x,y,ang,speed,kind,type){if(this.gibs.length>140)return;
    this.gibs.push({x,y,vx:Math.cos(ang)*speed,vy:Math.sin(ang)*speed,a:rnd(6.28),va:rnd(-22,22),img:gibSprite(kind,type),t:0,bleed:kind!=='bone'&&kind!=='chip'})},
  body(x,y,vx,vy,a,img,smash){const b={x,y,vx,vy,a,img,smash,t:0,pooled:false};this.bodies.push(b);return b},
  fountain(b,dur,local=5.5,dir=0){this.emit.push({b,t:dur,acc:0,local,dir})},
  pool(x,y,r){const lobes=[];for(let i=0;i<4;i++){const a=rnd(6.28),d=rnd(.3,.7);lobes.push([Math.cos(a)*d,Math.sin(a)*d,rnd(.45,.75)])}
    this.pools.push({x,y,r:1,max:r,lobes})},
  // Hotline-style directional splat stamped straight onto the floor: core blob, long streaks, satellite drops
  splat(x,y,ang,power=1){
    const g=this.g;
    this.blob(x,y,2.5*power+rnd(1),BLOODS[1]);
    const n=Math.round(6+power*6);
    for(let i=0;i<n;i++){
      const a=ang+rnd(-.55,.55)*(i%3===0?1.8:1),len=rnd(8,30)*power;let w=rnd(1.4,2.6)*Math.sqrt(power);
      const col=pick(BLOODS);
      for(let s=0;s<len;s+=1.2){const px=x+Math.cos(a)*s,py=y+Math.sin(a)*s;if(tileAtW(this.L,px,py)===1){this.blob(px,py,w+1.2,col);break}
        pdisc(g,px,py,Math.max(.5,w*(1-s/len*.8)),col)}
      const ex=x+Math.cos(a)*len,ey=y+Math.sin(a)*len;this.mark((x+ex)/2,(y+ey)/2,4);
      if(Math.random()<.7)this.blob(ex+rnd(-2,2),ey+rnd(-2,2),rnd(.8,2)*power,col);
    }
    for(let i=0;i<10*power;i++){const a=ang+rnd(-1,1),d=rnd(10,42)*power;this.dot(x+Math.cos(a)*d,y+Math.sin(a)*d,Math.random()<.3?2:1,pick(BLOODS))}
  },
  footprint(x,y,a,strength){const g=this.g;g.globalAlpha=.3+strength*.6;g.fillStyle='#5c000e';
    const c=Math.cos(a),s=Math.sin(a);for(const[u,v]of[[-1,0],[0,0],[1,0],[0,1]])g.fillRect(Math.round(x+u*c-v*s),Math.round(y+u*s+v*c),1,1);g.globalAlpha=1},
  solid(x,y){const v=tileAtW(this.L,x,y);return v===1||v===2||v===4},
  update(dt){
    for(const p of this.parts){
      const nx=p.x+p.vx*dt,ny=p.y+p.vy*dt;
      if(tileAtW(this.L,nx,ny)===1){if(!p.glass)this.dot(nx,ny,p.s+1,p.col);p.dead=1;continue}
      p.x=nx;p.y=ny;const f=Math.pow(.08,dt);p.vx*=f;p.vy*=f;p.life-=dt;
      if(!p.glass&&Math.random()<.2)this.dot(p.x,p.y,1,p.col);
      if(p.life<=0){this.dot(p.x,p.y,p.s,p.col,!p.glass);p.dead=1}
    }
    this.parts=this.parts.filter(p=>!p.dead);
    for(const q of this.pools){q.r+=(q.max-q.r)*Math.min(1,dt*.9)+dt*.4;const g=this.g;
      pdisc(g,q.x,q.y,q.r,'#4e000b');
      for(const[lx,ly,lr]of q.lobes)pdisc(g,q.x+lx*q.r,q.y+ly*q.r,q.r*lr);
      pdisc(g,q.x-q.r*.15,q.y-q.r*.15,q.r*.55,'#64000f');
      g.fillStyle='rgba(255,120,130,.18)';g.fillRect(Math.round(q.x-q.r*.35),Math.round(q.y-q.r*.4),2,1);
      this.mark(q.x,q.y,q.r*.8);if(q.r>=q.max-.2)q.done=1}
    this.pools=this.pools.filter(q=>!q.done);
    for(const m of this.emit){m.t-=dt;m.acc+=dt*80*Math.min(1,m.t+.2);const b=m.b,a=b.a+m.dir;
      const nx=b.x+Math.cos(b.a)*m.local,ny=b.y+Math.sin(b.a)*m.local;
      while(m.acc>1){m.acc--;this.blood(nx,ny,a+Math.sin(G.t*25)*.35,.6,1,170*Math.min(1,m.t+.25))}}
    this.emit=this.emit.filter(m=>m.t>0);
    for(const b of this.bodies){b.t+=dt;const sp=Math.hypot(b.vx,b.vy);
      if(sp>1){const nx=b.x+b.vx*dt,ny=b.y+b.vy*dt;
        if(this.solid(nx,ny)){
          if(b.smash&&sp>90){this.blood(b.x,b.y,Math.atan2(b.vy,b.vx),2.4,50,170);this.wallSplat(nx,ny);G.shake+=4;SFX.play('splat');
            for(let i=0;i<3;i++)this.gib(b.x,b.y,Math.atan2(-b.vy,-b.vx)+rnd(-1,1),rnd(60,140),pick(['bone','meat','meat']),'thug')}
          if(b.pin){b.vx=b.vy=0;b.pin=false;this.wallSplat(nx,ny);this.blood(b.x,b.y,Math.atan2(b.vy,b.vx),1.2,20,80);SFX.play('clank')}else{b.vx*=-.12;b.vy*=-.12}
        }else{
          // drag smear behind a sliding body
          if(sp>25){const g=this.g,r=sp>120?2:1.5,n=Math.ceil(Math.hypot(nx-b.x,ny-b.y));g.fillStyle=BLOODS[1];
            for(let i=0;i<=n;i++)pdisc(g,b.x+(nx-b.x)*i/(n||1),b.y+(ny-b.y)*i/(n||1),r);this.mark(nx,ny,2)}
          b.x=nx;b.y=ny}
        const f=Math.pow(.02,dt);b.vx*=f;b.vy*=f;
        if(Math.random()<.6)this.dot(b.x+rnd(-3,3),b.y+rnd(-3,3),Math.random()<.3?2:1,pick(BLOODS));
      }else if(!b.pooled&&b.t>.15){b.pooled=true;if(!b.noPool)this.pool(b.x+Math.cos(b.a)*6,b.y+Math.sin(b.a)*6,b.poolR||rnd(10,16))}
    }
    for(const g of this.gibs){g.t+=dt;const nx=g.x+g.vx*dt,ny=g.y+g.vy*dt;
      if(this.solid(nx,g.y))g.vx*=-.4;else g.x=nx;
      if(this.solid(g.x,ny))g.vy*=-.4;else g.y=ny;
      const f=Math.pow(.03,dt);g.vx*=f;g.vy*=f;g.a+=g.va*dt;g.va*=Math.pow(.05,dt);
      if(g.bleed&&Math.random()<.5)this.dot(g.x,g.y,1,pick(BLOODS));
      if(Math.hypot(g.vx,g.vy)<4&&g.t>.5){const cx=this.g;cx.save();cx.translate(Math.round(g.x),Math.round(g.y));cx.rotate(g.a);cx.drawImage(g.img,-g.img.width/2,-g.img.height/2);cx.restore();g.done=1}}
    this.gibs=this.gibs.filter(g=>!g.done);
    for(const s of this.sparks){s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt}
    this.sparks=this.sparks.filter(s=>s.life>0);
    for(const f of this.flashes)f.t-=dt;this.flashes=this.flashes.filter(f=>f.t>0);
    for(const m of this.muzzles)m.t-=dt;this.muzzles=this.muzzles.filter(m=>m.t>0);
    for(const c of this.casings){c.vz-=300*dt;c.z+=c.vz*dt;
      if(c.z<=0){c.z=0;if(Math.abs(c.vz)>25){c.vz*=-.35;c.vx*=.6;c.vy*=.6}else{c.vz=0;const f=Math.pow(.001,dt);c.vx*=f;c.vy*=f}}
      const nx=c.x+c.vx*dt,ny=c.y+c.vy*dt;if(this.solid(nx,c.y))c.vx*=-.5;else c.x=nx;if(this.solid(c.x,ny))c.vy*=-.5;else c.y=ny;
      c.a+=dt*Math.hypot(c.vx,c.vy)*.3;
      if(c.z===0&&Math.hypot(c.vx,c.vy)<3){const g=this.g,h=Math.abs(Math.cos(c.a))>.7;g.fillStyle=c.col;g.fillRect(Math.round(c.x),Math.round(c.y),h?2:1,h?1:2);
        g.fillStyle=shade(c.col,-.4);g.fillRect(Math.round(c.x),Math.round(c.y),1,1);c.done=1}}
    this.casings=this.casings.filter(c=>!c.done);
  },
  drawBodies(ctx){for(const b of this.bodies)drawRot(ctx,b.img,b.x,b.y,b.a,b.img.width/2,b.img.height/2)},
  drawGibs(ctx){for(const g of this.gibs)drawRot(ctx,g.img,g.x,g.y,g.a,g.img.width/2,g.img.height/2)},
  drawParts(ctx){for(const p of this.parts){ctx.fillStyle=p.col;ctx.fillRect(Math.round(p.x),Math.round(p.y),p.s,p.s)}
    for(const c of this.casings){const h=Math.abs(Math.cos(c.a))>.7;ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillRect(Math.round(c.x),Math.round(c.y)+1,h?2:1,h?1:2);
      ctx.fillStyle=c.col;ctx.fillRect(Math.round(c.x),Math.round(c.y-c.z),h?2:1,h?1:2)}},
  drawGlow(ctx){
    for(const s of this.sparks){ctx.fillStyle=s.col;ctx.fillRect(Math.round(s.x),Math.round(s.y),1,1)}
    for(const f of this.flashes){ctx.globalAlpha=.3;pdisc(ctx,f.x,f.y,f.r*.7,f.col);ctx.globalAlpha=.55;pdisc(ctx,f.x,f.y,f.r*.38);ctx.globalAlpha=1}
    for(const m of this.muzzles){const s=muzzleSprite(m.big,m.f);drawRot(ctx,s,m.x,m.y,m.a,0,(s.height-1)/2)}
  },
};

// death effects per kill type (shared by enemies and player)
function corpseFX(x,y,k,ang,type){
  const ca=Math.cos(ang),sa=Math.sin(ang);
  const pose=Math.random()<.5?0:1;
  const body=(variant,sp,smash)=>GORE.body(x,y,ca*sp,sa*sp,ang,corpseSprite(type,variant,pose),smash);
  const gibs=(n,kinds,sp=[120,240],spread=1.6)=>{for(let i=0;i<n;i++)GORE.gib(x,y,ang+rnd(-spread/2,spread/2),rnd(sp[0],sp[1]),pick(kinds),type)};
  const hx=x+ca*11,hy=y+sa*11; // where the head ends up
  switch(k){
    case 'shot':{const head=Math.random()<.5,b=body(head?'crushed':'whole',75);
      GORE.splat(x+ca*6,y+sa*6,ang,head?1.2:.9);GORE.blood(x,y,ang,.6,45,190);GORE.blood(x,y,ang+Math.PI,.9,10,60);
      if(head){gibs(2,['brain','bone','meat'],[80,160],.8);GORE.fountain(b,.8,11,0)}break}
    case 'shred':{const b=body(Math.random()<.5?'crushed':'whole',210);b.poolR=rnd(15,20);
      GORE.splat(x,y,ang,1.8);GORE.splat(x+ca*20,y+sa*20,ang+rnd(-.3,.3),1.2);GORE.blood(x,y,ang,1.3,120,250);
      gibs(8,['meat','meat','gut','arm','bone','meat','chip','brain']);break}
    case 'bisect':{const up=body('upper',120),lo=body('lower',35);up.poolR=rnd(12,16);
      GORE.splat(x,y,ang+Math.PI/2,1.1);GORE.splat(x,y,ang-Math.PI/2,1.1);
      GORE.blood(x,y,ang+Math.PI/2,1,50,160);GORE.blood(x,y,ang-Math.PI/2,1,50,160);gibs(4,['gut','gut','meat','meat'],[50,130],3);
      GORE.fountain(up,1.4,-2,Math.PI);GORE.fountain(lo,1,-2,0);break}
    case 'decap':{const b=body('headless',60);GORE.gib(hx,hy,ang+rnd(-.4,.4),rnd(170,250),'head',type);
      GORE.fountain(b,2,7);GORE.splat(hx,hy,ang,1.1);GORE.blood(x,y,ang,.6,34,170);break}
    case 'blunt':body('crushed',80);GORE.splat(hx,hy,ang,1);GORE.blood(x,y,ang,1,34,140);gibs(2,['meat','brain'],[60,140]);break;
    case 'smash':{const b=body('crushed',320,true);b.poolR=rnd(14,18);GORE.splat(x,y,ang,1.4);GORE.blood(x,y,ang,.5,60,270);gibs(4,['bone','meat','arm','gut']);break}
    case 'exec':{const b=body('crushed',0);b.poolR=rnd(14,19);GORE.splat(hx,hy,rnd(6.28),1.3);GORE.splat(hx,hy,rnd(6.28),1);
      GORE.blood(hx,hy,0,6.28,80,130);GORE.fountain(b,.9,11,0);gibs(3,['brain','bone','meat'],[50,120],6.28);break}
    case 'fry':{const b=body('crushed',50);b.poolR=rnd(10,14);GORE.spark(hx,hy,40,PAL.cyan,200);GORE.spark(x,y,16,PAL.yellow,120);
      GORE.splat(hx,hy,ang,1);GORE.blood(hx,hy,0,6.28,40,130);gibs(4,['chip','chip','brain','bone'],[60,150],6.28);GORE.fountain(b,.7,11,0);break}
    case 'zap':{const b=body('crushed',40);b.poolR=rnd(8,12);GORE.spark(hx,hy,40,PAL.red,220);GORE.spark(x,y,20,'#ffffff',140);
      pdisc(GORE.g,x,y,9,'rgba(20,8,10,.6)');GORE.blood(hx,hy,0,6.28,30,120);gibs(3,['chip','brain','bone'],[60,150],6.28);break}
    case 'wreck':{const b=GORE.body(x,y,ca*90,sa*90,ang,corpseSprite('drone','whole',0),false);b.noPool=true;
      GORE.spark(x,y,40,PAL.yellow,200);GORE.spark(x,y,20,PAL.cyan,140);GORE.flash(x,y,20,'rgba(255,200,120,.9)');SFX.play('clank');
      for(let i=0;i<5;i++)GORE.gib(x,y,rnd(6.28),rnd(60,170),'chip','drone');break}
    case 'blast':{const b=body(Math.random()<.5?'crushed':'upper',260);b.poolR=rnd(14,18);GORE.splat(x,y,ang,1.6);GORE.blood(x,y,ang,2,90,240);
      gibs(7,['meat','arm','leg','gut','bone','meat','head'],[120,260],2.6);break}
    case 'stab':{const b=body('whole',50);b.poolR=rnd(9,13);GORE.splat(hx,hy,ang,.8);GORE.blood(hx,hy,ang,.9,30,150);break}
    case 'snap':body('whole',15);GORE.blood(hx,hy,ang,.5,4,40);break;
    case 'bite':body('whole',40);GORE.splat(x,y,ang,1);GORE.blood(x,y,ang,1.4,50,130);gibs(2,['meat','gut']);break;
    default:body('whole',60);GORE.splat(x,y,ang,1);GORE.blood(x,y,ang,1,40,150);
  }
}
