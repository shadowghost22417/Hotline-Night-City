'use strict';
// HOTLINE NC — gore: persistent blood decals, flying drops, gibs, corpses, fountains, sparks
const GORE={
  init(L){
    const w=L.w*TS,h=L.h*TS;this.L=L;this.c=mk(w,h);this.g=this.c.getContext('2d');
    this.gw=Math.ceil(w/4);this.gh=Math.ceil(h/4);this.grid=new Uint8Array(this.gw*this.gh);
    this.parts=[];this.gibs=[];this.bodies=[];this.emit=[];this.sparks=[];this.flashes=[];this.pools=[];
  },
  mark(x,y,r){const x0=Math.max(0,Math.floor((x-r)/4)),x1=Math.min(this.gw-1,Math.floor((x+r)/4)),y0=Math.max(0,Math.floor((y-r)/4)),y1=Math.min(this.gh-1,Math.floor((y+r)/4));
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++)this.grid[j*this.gw+i]=1},
  bloodAt(x,y){const i=Math.floor(x/4),j=Math.floor(y/4);if(i<0||j<0||i>=this.gw||j>=this.gh)return false;return this.grid[j*this.gw+i]===1},
  dot(x,y,s,col,mark=true){this.g.fillStyle=col;this.g.fillRect(Math.round(x-s/2),Math.round(y-s/2),s,s);if(mark)this.mark(x,y,s/2)},
  blob(x,y,r,col){const g=this.g;g.fillStyle=col;g.beginPath();g.arc(Math.round(x),Math.round(y),r,0,7);g.fill();this.mark(x,y,r*.8)},
  blood(x,y,ang,spread,n,speed){
    for(let i=0;i<n;i++){if(this.parts.length>1200)break;const a=ang+(Math.random()-.5)*spread,s=speed*(.25+Math.random()*.9);
      this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.1+Math.random()*.4,s:Math.random()<.28?2:1,col:pick(BLOODS)})}},
  glass(x,y,vx,vy){const a=Math.atan2(vy,vx);for(let i=0;i<16;i++){const b=a+rnd(-.9,.9),s=rnd(30,150);
    this.parts.push({x:x+rnd(-6,6),y:y+rnd(-6,6),vx:Math.cos(b)*s,vy:Math.sin(b)*s,life:rnd(.1,.35),s:1,col:pick(['#bff6ff','#7fe9f5','#e8ffff']),glass:1})}},
  wallSplat(x,y){for(let i=0;i<9;i++)this.blob(x+rnd(-7,7),y+rnd(-7,7),rnd(1,3.2),pick(BLOODS));
    for(let i=0;i<5;i++){const dx=x+rnd(-6,6),dy=y+rnd(-5,5),l=rnd(3,8);this.g.fillStyle=BLOODS[1];this.g.fillRect(Math.round(dx),Math.round(dy),1,Math.round(l))}},
  spark(x,y,n,col,speed=120){for(let i=0;i<n;i++){const a=rnd(Math.PI*2),s=speed*rnd(.3,1);this.sparks.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(.08,.3),col})}},
  flash(x,y,r,col){this.flashes.push({x,y,r,col,t:.06})},
  gib(x,y,ang,speed,kind,type){if(this.gibs.length>140)return;
    this.gibs.push({x,y,vx:Math.cos(ang)*speed,vy:Math.sin(ang)*speed,a:rnd(6.28),va:rnd(-22,22),img:gibSprite(kind,type),t:0,bleed:kind!=='bone'&&kind!=='chip'})},
  body(x,y,vx,vy,a,img,smash){const b={x,y,vx,vy,a,img,smash,t:0,pooled:false};this.bodies.push(b);return b},
  fountain(b,dur,local=5.5,dir=0){this.emit.push({b,t:dur,acc:0,local,dir})},
  pool(x,y,r){this.pools.push({x,y,r:1,max:r})},
  footprint(x,y,a,strength){const g=this.g;g.globalAlpha=.3+strength*.6;g.fillStyle='#5c000e';
    g.save();g.translate(Math.round(x),Math.round(y));g.rotate(a);g.fillRect(-1,-1,3,2);g.restore();g.globalAlpha=1},
  solid(x,y){const v=tileAtW(this.L,x,y);return v===1||v===2},
  update(dt){
    for(const p of this.parts){
      const nx=p.x+p.vx*dt,ny=p.y+p.vy*dt;
      if(tileAtW(this.L,nx,ny)===1){if(!p.glass)this.dot(nx,ny,p.s+1,p.col);p.dead=1;continue}
      p.x=nx;p.y=ny;const f=Math.pow(.08,dt);p.vx*=f;p.vy*=f;p.life-=dt;
      if(!p.glass&&Math.random()<.2)this.dot(p.x,p.y,1,p.col);
      if(p.life<=0){this.dot(p.x,p.y,p.s,p.col,!p.glass);p.dead=1}
    }
    this.parts=this.parts.filter(p=>!p.dead);
    for(const q of this.pools){q.r+=(q.max-q.r)*Math.min(1,dt*1.1)+dt*.4;
      this.g.fillStyle='#4e000b';this.g.beginPath();this.g.arc(q.x,q.y,q.r,0,7);this.g.fill();
      this.g.fillStyle='#62000f';this.g.beginPath();this.g.arc(q.x-q.r*.15,q.y-q.r*.15,q.r*.6,0,7);this.g.fill();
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
          b.vx*=-.12;b.vy*=-.12;
        }else{b.x=nx;b.y=ny}
        const f=Math.pow(.02,dt);b.vx*=f;b.vy*=f;
        if(Math.random()<.45)this.dot(b.x+rnd(-2,2),b.y+rnd(-2,2),1,pick(BLOODS));
      }else if(!b.pooled&&b.t>.15){b.pooled=true;if(!b.noPool)this.pool(b.x+Math.cos(b.a)*4,b.y+Math.sin(b.a)*4,rnd(7,12))}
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
  },
  drawBodies(ctx){for(const b of this.bodies)drawRot(ctx,b.img,b.x,b.y,b.a,16,12)},
  drawGibs(ctx){for(const g of this.gibs)drawRot(ctx,g.img,g.x,g.y,g.a,g.img.width/2,g.img.height/2)},
  drawParts(ctx){for(const p of this.parts){ctx.fillStyle=p.col;ctx.fillRect(Math.round(p.x),Math.round(p.y),p.s,p.s)}},
  drawGlow(ctx){
    for(const s of this.sparks){ctx.fillStyle=s.col;ctx.fillRect(Math.round(s.x),Math.round(s.y),1,1)}
    for(const f of this.flashes){const gr=ctx.createRadialGradient(f.x,f.y,0,f.x,f.y,f.r);gr.addColorStop(0,f.col);gr.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=gr;ctx.fillRect(f.x-f.r,f.y-f.r,f.r*2,f.r*2)}
  },
};

// death effects per kill type (shared by enemies and player)
function corpseFX(x,y,k,ang,type){
  const ca=Math.cos(ang),sa=Math.sin(ang);
  const body=(variant,sp,smash)=>GORE.body(x,y,ca*sp,sa*sp,ang,corpseSprite(type,variant),smash);
  const gibs=(n,kinds,sp=[120,240],spread=1.6)=>{for(let i=0;i<n;i++)GORE.gib(x,y,ang+rnd(-spread/2,spread/2),rnd(sp[0],sp[1]),pick(kinds),type)};
  switch(k){
    case 'shot':{const b=body(Math.random()<.45?'crushed':'whole',70);GORE.blood(x,y,ang,.6,34,180);GORE.blood(x,y,ang+Math.PI,.9,8,60);
      if(Math.random()<.4)GORE.fountain(b,.6);break}
    case 'shred':body('whole',200);GORE.blood(x,y,ang,1.3,90,240);gibs(6,['meat','meat','arm','bone','meat','chip']);break;
    case 'bisect':{const up=body('upper',120),lo=body('lower',35);lo.noPool=false;
      GORE.blood(x,y,ang+Math.PI/2,1,40,150);GORE.blood(x,y,ang-Math.PI/2,1,40,150);gibs(3,['meat','meat'],[60,140],3);
      GORE.fountain(up,1.1,-3,Math.PI);GORE.fountain(lo,.8,-3,0);break}
    case 'decap':{const b=body('headless',60);GORE.gib(x+ca*6,y+sa*6,ang+rnd(-.4,.4),rnd(170,250),'head',type);
      GORE.fountain(b,1.6);GORE.blood(x,y,ang,.6,26,160);break}
    case 'blunt':body('crushed',80);GORE.blood(x,y,ang,1,28,130);gibs(1,['meat']);break;
    case 'smash':body('crushed',320,true);GORE.blood(x,y,ang,.5,45,260);gibs(3,['bone','meat','arm']);break;
    case 'exec':{const b=body('crushed',0);GORE.blood(x+ca*8,y+sa*8,0,6.28,60,120);GORE.fountain(b,.7,8,0);gibs(2,['meat','bone'],[50,120],6.28);break}
    case 'bite':body('whole',40);GORE.blood(x,y,ang,1.4,40,120);gibs(2,['meat']);break;
    default:body('whole',60);GORE.blood(x,y,ang,1,30,140);
  }
}
