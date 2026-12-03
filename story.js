'use strict';
// HOTLINE NC — holo-calls (a small live-video box in the corner + typewriter subtitles), story scenes, progress
const CALLERS={
  vex:{name:'VEX',col:'#ff2a6d'},
  hale:{name:'DR. HALE',col:'#05d9e8'},
};
// pre: apartment before the job · clear[floor]: call when that floor is cleared · enter[floor]: call when you reach it
// post: in the car afterwards
const STORY={
  hotel:{
    pre:[['vex',"Morning, sleepyhead. It's Vex. Got a delivery for you."],
      ['vex','Hotel Paradiso, east side. Room service ordered something loud.'],
      ['vex','The Saito boys moved in on two floors. Nobody wants questions. Just clean house.'],
      ['vex',"Car's downstairs. Don't keep the guests waiting."]],
    clear:{0:[['vex',"Lobby's quiet. Penthouse is next. They'll be waiting up there."]]},
    post:[['vex',"Saw the news feed. Paradiso's closed for renovation. Nice work."],
      ['vex',"Get some sleep. I'll call when there's more."]]},
  club:{
    pre:[['vex','Vex again. You like music? Too bad.'],
      ['vex','Club Neon Vein. Their drones have been filming things they should not.'],
      ['vex','The owner keeps a VIP lounge upstairs. Make him regret the guest list.']],
    clear:{0:[['vex',"Dance floor's empty. VIP lounge is on the second floor."]]},
    post:[['vex','Somebody from Kessler Biotech called me today. They know your name now.'],
      ['vex',"That's either very good or very bad."]]},
  lab:{
    pre:[['hale',"You don't know me. I work at Kessler Biotech."],
      ['hale','The people who hire Vex work for us. You have been cleaning up our competition.'],
      ['hale','Now the board wants you gone too. Their security chief is already on it.'],
      ['hale','Come to the lab. Three floors. End it where it started.']],
    clear:{0:[['hale','Labs are upstairs. Cameras everywhere. Loop them if you can.']],
      1:[['hale','Top floor. Be careful.']]},
    enter:{2:[['hale',"That's him. Chrome legs, fast as a bullet."],['hale','Knock him down and finish him. Three times. He keeps getting up.']]},
    post:[['vex',"...You're still breathing. Didn't think that was in the script."],
      ['vex',"Kessler stock just dropped forty percent. Funny how that works."],
      ['hale','Thank you. Now forget my name.']]},
};

// ---------- progress ----------
const PROG={unlocked:1,best:{},grade:{},
  load(){try{const s=JSON.parse(localStorage.getItem('hnc_progress'));if(s){this.unlocked=Math.max(1,Math.min(MISSIONS.length,s.unlocked|0));this.best=s.best||{};this.grade=s.grade||{}}}catch(_){}},
  save(){try{localStorage.setItem('hnc_progress',JSON.stringify({unlocked:this.unlocked,best:this.best,grade:this.grade}))}catch(_){}},
  record(mi,total,grade){const id=MISSIONS[mi].id,R='FDCBAA+'.split('');
    if(total>(this.best[id]||0))this.best[id]=total;
    const old=this.grade[id],rk=g=>g==='A+'?6:'FDCBA'.indexOf(g);if(!old||rk(grade)>rk(old))this.grade[id]=grade;
    this.unlocked=Math.max(this.unlocked,Math.min(MISSIONS.length,mi+2));this.save()}};

// ---------- portraits (56x52, facing the camera) ----------
function portrait(who,mouth,blink){return spr('pt'+who+mouth+blink,()=>{const c=mk(56,52),p=P(c);c.noOutline=true;
  p.rect(0,0,56,52,who==='vex'?'#1a0716':'#06161c');                    // backdrop
  for(let y=0;y<52;y+=4)p.rect(0,y,56,1,who==='vex'?'#230a1e':'#0a2028');
  if(who==='vex'){
    p.ell(28,52,22,14,'#1b1622');p.ell(28,52,18,11,'#2a2232');           // shoulders, jacket
    p.rect(24,34,8,8,'#c99273');                                          // neck
    p.ell(28,24,13,15,'#141018');                                         // hood
    p.ell(28,25,9.5,11,'#c99273');                                        // face
    p.rect(19,18,19,6,'#0b0810');p.rect(20,20,17,2,blink?'#5a1030':PAL.pink);p.dot(23,20,'#ffd0e0'); // visor slit
    p.rect(20,28,17,9,'#22202a');p.rect(20,28,17,1,'#3a3644');           // mouth mask
    const bars=[[1,1,1],[1,3,1],[2,4,2]][mouth];for(let i=0;i<5;i++){const h=bars[i%3];p.rect(22+i*3,32-h,2,h*2,PAL.pink)}
    p.rect(15,30,3,6,PAL.steel[3]);p.dot(16,31,PAL.cyan);                // jack
  }else{
    p.ell(28,52,22,14,'#d8dde4');p.ell(28,52,10,12,'#2a3a4a');p.line(28,40,28,52,'#9aa4b0');  // lab coat, shirt
    p.rect(24,34,8,8,'#d9a888');
    p.ell(28,24,10.5,12.5,'#d9a888');                                     // face
    p.ell(28,15,11.5,7,'#8e939c');p.rect(17,15,4,10,'#8e939c');p.rect(35,15,4,8,'#8e939c'); // grey hair
    for(const x of[22,34]){p.rect(x-4,21,8,5,'#0b2a33');p.rect(x-4,21,8,1,PAL.cyan);if(!blink)p.dot(x,23,'#e8ffff')} // glasses
    p.line(25,23,31,23,PAL.cyan);
    p.rect(25,31,7,1,'#7a4a3a');if(mouth)p.rect(26,32,5,mouth,'#3a1a1a');
    p.dot(38,30,PAL.lime);                                                // implant LED
  }
  return c})}

// ---------- the call box ----------
const CALL={cur:null,
  start(lines,o={}){this.cur={lines,i:0,ch:0,t:0,open:0,hold:0,close:0,block:!!o.block,onEnd:o.onEnd,ringT:o.block?.9:.6};SFX.play('ring')},
  active(){return!!this.cur},
  update(dt){const c=this.cur;if(!c)return;c.t+=dt;
    if(c.ringT>0){c.ringT-=dt;return}
    c.open=Math.min(1,c.open+dt*5);
    if(c.close>0){c.close-=dt;if(c.close<=0){const f=c.onEnd;this.cur=null;if(f)f()}return}
    const txt=c.lines[c.i][1];
    if(c.ch<txt.length){const a=Math.floor(c.ch);c.ch=Math.min(txt.length,c.ch+dt*40);const b=Math.floor(c.ch);
      if(b!==a&&b%2===0&&txt[b-1]!==' ')SFX.play('beep')}
    else{c.hold+=dt;if(!c.block&&c.hold>1.4+txt.length*.025)this.next()}},
  tap(){const c=this.cur;if(!c||c.ringT>0||c.close>0)return;if(c.ch<c.lines[c.i][1].length){c.ch=1e9;return}SFX.play('click');this.next()},
  next(){const c=this.cur;if(c.i+1>=c.lines.length){c.close=.25;return}c.i++;c.ch=0;c.hold=0},
  skip(){const c=this.cur;if(!c)return;c.ringT=0;c.ch=1e9;c.i=c.lines.length-1;c.close=.2},
  draw(ctx,x,y){const c=this.cur;if(!c)return;
    if(c.ringT>0){const on=Math.sin(c.t*18)>0;ctx.fillStyle='rgba(7,4,13,.9)';ctx.fillRect(x,y,64,13);
      ctx.fillStyle=on?PAL.yellow:'#6b5a8a';ctx.fillRect(x,y,64,1);ctx.fillRect(x,y+12,64,1);
      drawText(ctx,'INCOMING',x+32,y+4,on?PAL.yellow:'#ffffff',1);return}
    const [who,txt]=c.lines[c.i],C=CALLERS[who],k=c.close>0?c.close/.25:c.open,h=Math.max(2,Math.round(72*k)),cy=y+Math.round((72-h)/2);
    const speaking=c.ch<txt.length,mouth=speaking?[0,1,2,1][Math.floor(c.t*12)%4]:0,blink=(c.t%3.1)<.12?1:0;
    // frame with stepped corners
    ctx.fillStyle='rgba(7,4,13,.92)';ctx.fillRect(x+1,cy,62,h);ctx.fillRect(x,cy+1,64,h-2);
    if(h>20){const img=portrait(who,mouth,blink),gl=k<1||Math.random()<.03;
      for(let r=0;r<52;r+=4){const off=gl?Math.round(rnd(-4,4)):0;ctx.drawImage(img,0,r,56,4,x+4+off,y+4+r,56,4)}
      ctx.fillStyle='rgba(0,0,0,.22)';for(let r=0;r<52;r+=2)ctx.fillRect(x+4,y+4+r,56,1);
      ctx.fillStyle=C.col;ctx.globalAlpha=.08;ctx.fillRect(x+4,y+4,56,52);ctx.globalAlpha=1;
      drawText(ctx,C.name,x+4,y+60,C.col,1,'l');
      if(Math.sin(c.t*6)>-.3){ctx.fillStyle=PAL.red;ctx.fillRect(x+38,y+61,3,3)}drawText(ctx,'LIVE',x+43,y+60,'#ffffff',1,'l')}
    ctx.fillStyle=C.col;ctx.fillRect(x+2,cy,60,1);ctx.fillRect(x+2,cy+h-1,60,1);ctx.fillRect(x,cy+2,1,h-4);ctx.fillRect(x+63,cy+2,1,h-4);
    ctx.fillRect(x+1,cy+1,1,1);ctx.fillRect(x+62,cy+1,1,1);ctx.fillRect(x+1,cy+h-2,1,1);ctx.fillRect(x+62,cy+h-2,1,1);
    if(k<1)return;
    // subtitles
    const sx=x+68,sw=Math.min(W-sx-4,200),maxc=Math.floor((sw-8)/4),lines=wrapText(txt.toUpperCase(),maxc);
    const bh=lines.length*7+9;ctx.fillStyle='rgba(7,4,13,.88)';ctx.fillRect(sx,y,sw,bh);ctx.fillStyle=C.col;ctx.fillRect(sx,y,2,bh);
    let left=Math.floor(Math.min(c.ch,txt.length));
    lines.forEach((ln,i)=>{if(left<=0)return;drawText(ctx,ln.slice(0,left),sx+6,y+5+i*7,'#ffffff',1,'l');left-=ln.length+1});
    if(!speaking&&c.block&&Math.sin(c.t*8)>0)drawText(ctx,'>',sx+sw-6,y+bh-7,PAL.yellow,1)}};
function wrapText(t,n){const out=[];let cur='';for(const w of t.split(' ')){if(cur&&(cur+' '+w).length>n){out.push(cur);cur=w}else cur=cur?cur+' '+w:w}if(cur)out.push(cur);return out}

// ---------- scenes: apartment before, car after ----------
const SCENE={kind:null,t:0,
  play(kind,lines,onEnd){this.kind=kind;this.t=0;G.state='scene';UI.hud(false);UI.show('scene');
    if(!lines||!lines.length){this.end(onEnd);return}
    CALL.start(lines,{block:true,onEnd:()=>this.end(onEnd)})},
  end(fn){this.kind=null;CALL.cur=null;if(fn)fn()},
  update(dt){this.t+=dt;CALL.update(dt);if(IN.take('imp')||IN.take('exe'))CALL.tap()},
  draw(){if(this.kind==='car')drawCarScene(this.t);else drawApartment(this.t);
    CALL.draw(ctx,6,6);
    const M=curMission();drawText(ctx,M.name,W-6,H-12,PAL.pink,1,'r');drawText(ctx,this.kind==='car'?'AFTER THE JOB':'BEFORE THE JOB',W-6,H-20,'#6b5a8a',1,'r')}};

function drawRain(t,n,len){ctx.fillStyle='rgba(170,190,255,.28)';for(let i=0;i<n;i++){const x=(i*53.7+t*40)%W,y=(i*97.3+t*300)%H;ctx.fillRect(Math.round(x),Math.round(y),1,len)}}
function drawApartment(t){
  ctx.fillStyle='#140a1f';ctx.fillRect(0,0,W,H);
  const wx=Math.round(W*.32),ww=Math.round(W*.6),wy=Math.round(H*.12),wh=Math.round(H*.46);
  // window: night sky, skyline, rain
  const bh=Math.ceil(wh/SKY_BANDS.length);SKY_BANDS.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(wx,wy+i*bh,ww,Math.min(bh,wy+wh-(wy+i*bh)))});
  ctx.save();ctx.beginPath();ctx.rect(wx,wy,ww,wh);ctx.clip();const sk=skyline();ctx.drawImage(sk,wx-Math.round(t*3)%40,wy+wh-sk.height+6);
  ctx.fillStyle='rgba(170,190,255,.3)';for(let i=0;i<40;i++){const x=wx+(i*37.3+t*20)%ww,y=wy+(i*71.9+t*200)%wh;ctx.fillRect(Math.round(x),Math.round(y),1,3)}
  // flying car crossing
  const fx=wx+((t*30)%(ww+40))-20;ctx.fillStyle=PAL.red;ctx.fillRect(Math.round(fx),wy+Math.round(wh*.3),3,1);ctx.fillStyle=PAL.yellow;ctx.fillRect(Math.round(fx)+4,wy+Math.round(wh*.3),1,1);
  ctx.restore();
  ctx.fillStyle='#2a1a3a';ctx.fillRect(wx-3,wy-3,ww+6,3);ctx.fillRect(wx-3,wy+wh,ww+6,4);ctx.fillRect(wx-3,wy,3,wh);ctx.fillRect(wx+ww,wy,3,wh);
  for(let i=1;i<3;i++)ctx.fillRect(wx+Math.round(ww*i/3)-1,wy,2,wh);
  // neon sign light spilling in
  const fl=Math.sin(t*9)>-.8?1:.4;ctx.globalAlpha=.12*fl;ctx.fillStyle=PAL.pink;ctx.fillRect(wx-20,wy+wh,ww+40,H-wy-wh);ctx.globalAlpha=1;
  // floor + rug
  const fy=wy+wh+4;ctx.fillStyle='#0d0716';ctx.fillRect(0,fy+18,W,H-fy-18);
  ctx.fillStyle='#2a0f24';ctx.fillRect(Math.round(W*.4),fy+28,Math.round(W*.36),20);ctx.fillStyle='#3a1532';for(let x=Math.round(W*.4);x<W*.76;x+=4)ctx.fillRect(x,fy+30,2,16);
  // couch facing the window, player slumped on it (seen from behind)
  const cx=Math.round(W*.5),cy=fy+6;
  ctx.fillStyle='#2e0d28';ctx.fillRect(cx-40,cy,80,22);ctx.fillStyle='#4a1640';ctx.fillRect(cx-40,cy,80,6);ctx.fillStyle='#62215a';ctx.fillRect(cx-36,cy+7,72,1);
  ctx.save();ctx.translate(cx-8,cy+6);ctx.rotate(-Math.PI/2);ctx.scale(2,2);ctx.drawImage(charSprite('player','fist',''),-12,-12);ctx.restore();
  // side table + phone
  const tx=cx+50;ctx.fillStyle='#24162e';ctx.fillRect(tx,cy+4,16,16);ctx.fillStyle='#3a2848';ctx.fillRect(tx,cy+4,16,2);
  const ring=CALL.cur&&CALL.cur.ringT>0,on=ring?Math.sin(t*30)>0:CALL.cur?1:0;ctx.fillStyle='#111';ctx.fillRect(tx+4,cy+7,8,4);
  ctx.fillStyle=on?PAL.cyan:'#123';ctx.fillRect(tx+5,cy+8,6,2);if(ring){ctx.fillStyle=PAL.cyan;ctx.fillRect(tx+2,cy+2,1,2);ctx.fillRect(tx+13,cy+2,1,2)}
  // lamp
  ctx.fillStyle='#3a2848';ctx.fillRect(16,fy-30,2,48);ctx.fillStyle=PAL.yellow;ctx.fillRect(10,fy-36,14,6);ctx.globalAlpha=.07;ctx.fillRect(0,fy-36,40,H);ctx.globalAlpha=1;
}
function drawCarScene(t){
  ctx.fillStyle='#0b0614';ctx.fillRect(0,0,W,H);
  const hz=Math.round(H*.38),bh=Math.ceil(hz/SKY_BANDS.length);SKY_BANDS.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(0,i*bh,W,bh)});
  const sk=skyline();ctx.drawImage(sk,-Math.round(t*12)%40,hz-sk.height+2);ctx.drawImage(sk,W-Math.round(t*12)%40,hz-sk.height+2);
  // road
  ctx.fillStyle='#16121c';ctx.fillRect(0,hz,W,H-hz);ctx.fillStyle='#241f2e';ctx.fillRect(0,hz,W,4);
  const ry=Math.round(H*.66);ctx.fillStyle='#a8902a';for(let x=-((t*220)%40);x<W;x+=40)ctx.fillRect(Math.round(x),ry,20,2);
  // street lamps passing, light pools
  for(let x=W-((t*220)%160);x>-160;x-=160){const lx=Math.round(x);ctx.fillStyle='#2a2238';ctx.fillRect(lx,hz-30,2,34);ctx.fillStyle=PAL.pink;ctx.fillRect(lx-4,hz-31,10,2);
    ctx.globalAlpha=.1;ctx.fillStyle=PAL.pink;ctx.beginPath();ctx.moveTo(lx-4,hz-29);ctx.lineTo(lx+6,hz-29);ctx.lineTo(lx+30,H);ctx.lineTo(lx-28,H);ctx.fill();ctx.globalAlpha=1}
  // the car
  const cx=Math.round(W*.42),cy=ry+20+Math.round(Math.sin(t*14));ctx.save();ctx.translate(cx,cy);ctx.scale(2,2);ctx.drawImage(carSprite(),-23,-12);ctx.restore();
  ctx.globalAlpha=.25;ctx.fillStyle=PAL.yellow;ctx.beginPath();ctx.moveTo(cx+46,cy-12);ctx.lineTo(cx+46,cy+12);ctx.lineTo(W,cy+40);ctx.lineTo(W,cy-40);ctx.fill();ctx.globalAlpha=1;
  drawRain(t,70,4);
}
// in-game call triggers
function storyCall(kind,fi){const S=STORY[curMission().id];if(!S||G.noStory)return;const L=S[kind]&&S[kind][fi];if(L&&!G.called[kind+fi]){G.called[kind+fi]=true;CALL.start(L)}}
