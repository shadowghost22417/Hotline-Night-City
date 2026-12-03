'use strict';
// HOTLINE NC — main loop, camera, rendering, score, floor flow
const cv=document.getElementById('view'),ctx=cv.getContext('2d');
let W=352,H=264;
const G={state:'title',t:0,ts:1,chrono:0,hitstop:0,shake:0,flash:0,flashCol:'#fff',glitch:0,
  cam:{x:0,y:0,a:0},L:null,levelC:null,lightC:null,player:null,enemies:[],doors:[],bullets:[],thrown:[],pickups:[],popups:[],after:[],
  score:0,combo:0,comboT:0,maxCombo:0,kills:0,killTypes:new Set(),implantKills:0,time:0,cleared:false,deadT:0,deadShown:false,
  loadout:{weapon:'katana',imp:{nervous:'chrono',arms:'scythe',optics:null,skin:'dermal'}}};

function resize(){
  H=Math.max(220,Math.min(290,Math.round(innerHeight/3)));W=Math.round(H*innerWidth/innerHeight);
  cv.width=W;cv.height=H;ctx.imageSmoothingEnabled=false;skyC=null}
function saveLoadout(){try{localStorage.setItem('hnc_loadout',JSON.stringify(G.loadout))}catch(_){}}
function loadLoadout(){try{const s=JSON.parse(localStorage.getItem('hnc_loadout'));
  if(s&&WEAPONS[s.weapon]&&s.imp){for(const k of['nervous','arms','optics','skin'])if(s.imp[k]&&!IMPLANTS[s.imp[k]])s.imp[k]=null;
    if(implantLoad(s.imp)<=LOAD_MAX)G.loadout=s}}catch(_){}}

// ---------- camera ----------
function worldToScreen(x,y){const c=G.cam,dx=x-c.x,dy=y-c.y,ca=Math.cos(c.a),sa=Math.sin(c.a);return{x:W/2+dx*ca-dy*sa,y:H/2+dx*sa+dy*ca}}
function screenToWorld(cx,cy){const c=G.cam,sx=cx*W/innerWidth-W/2,sy=cy*H/innerHeight-H/2,ca=Math.cos(-c.a),sa=Math.sin(-c.a);
  return{x:c.x+sx*ca-sy*sa,y:c.y+sx*sa+sy*ca}}
function updateCamera(dt){
  const p=G.player,c=G.cam;let lx=0,ly=0;
  if(p.alive){
    if(IN.mode==='mouse'&&IN.mouse.moved){const w=screenToWorld(IN.mouse.x,IN.mouse.y);lx=clamp((w.x-p.x)*.32,-70,70);ly=clamp((w.y-p.y)*.32,-55,55)}
    else{lx=Math.cos(p.a)*(IN.aim.active?55:30);ly=Math.sin(p.a)*(IN.aim.active?45:25)}}
  const k=Math.min(1,dt*6);c.x+=(p.x+lx-c.x)*k;c.y+=(p.y+ly-c.y)*k;
  c.a=Math.sin(G.t*.55)*.035+Math.sin(G.t*.23)*.02;
}

// ---------- floor flow ----------
function startFloor(){
  const L=buildLevel();G.L=L;
  if(!G.levelC){G.levelC=bakeLevel(L);G.lightC=bakeLight(L)}
  GORE.init(L);
  G.doors=L.doors;G.enemies=L.spawns.map(s=>spawnEnemy(s.type,s.x,s.y));
  G.pickups=L.items.map(it=>({x:it.x,y:it.y,w:newWeapon(it.id),a:rnd(6.28)}));
  G.bullets=[];G.thrown=[];G.popups=[];G.after=[];
  G.player=newPlayer(L.start.x,L.start.y,newWeapon(G.loadout.weapon));
  Object.assign(G,{score:0,combo:0,comboT:0,maxCombo:0,kills:0,killTypes:new Set(),implantKills:0,time:0,cleared:false,
    chrono:0,ts:1,hitstop:0,shake:0,flash:0,glitch:0,deadT:0,deadShown:false,state:'play'});
  G.cam.x=G.player.x;G.cam.y=G.player.y-30;
  SFX.init();SFX.chrono(false);SFX.startMusic();
  UI.show(null);UI.hud(true);UI.msg('TEST FLOOR · KILL THEM ALL',2);
}
function addKill(e,kind,o={}){
  G.kills++;G.combo++;G.comboT=3.2;G.maxCombo=Math.max(G.maxCombo,G.combo);
  const pts=(KILL_PTS[kind]||400)+(G.combo-1)*250;G.score+=pts;G.killTypes.add(kind);
  if(o.implant||G.chrono>0)G.implantKills++;
  G.popups.push({x:e.x,y:e.y-8,text:'+'+pts,t:1.1,col:G.combo>1?PAL.yellow:'#ffffff'});
  G.player.energy=Math.min(100,G.player.energy+18);
  G.hitstop=Math.max(G.hitstop,.06);G.shake+=4;G.glitch=.16;SFX.play('splat');if(G.combo>1)SFX.play('combo');
}
function finishFloor(){
  if(G.state!=='play')return;G.state='results';if(G.chrono>0){G.chrono=0;SFX.chrono(false)}
  const t=G.time,timeB=Math.max(0,Math.round((120-t)*40)),flex=G.killTypes.size*300,comboB=G.maxCombo*300,impB=G.implantKills*200;
  const total=G.score+timeB+flex+comboB+impB;
  const grade=total>=16000?'A+':total>=12500?'A':total>=9500?'B':total>=7000?'C':total>=4500?'D':'F';
  SFX.play('clear');
  UI.showResults({total,grade,rows:[['KILLS',G.kills],['KILL POINTS',G.score.toLocaleString('en-US')],
    ['TIME '+Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'),'+'+timeB],['MAX COMBO x'+G.maxCombo,'+'+comboB],
    ['FLEXIBILITY ('+G.killTypes.size+' styles)','+'+flex],['CYBERWARE KILLS ('+G.implantKills+')','+'+impB]]});
}
function pause(){if(G.state!=='play')return;G.state='paused';UI.show('pause');IN.reset()}
function resume(){G.state='play';UI.show(null);UI.hud(true)}

// ---------- update ----------
function update(dt){
  G.t+=dt;
  if(G.state==='play'||G.state==='dead'){
    if(IN.take('pause')&&G.state==='play'){pause();return}
    if(IN.take('rst')){startFloor();return}
    if(G.state==='dead'&&G.deadShown&&IN.mode==='mouse'&&IN.take('atk')){startFloor();return}
    if(G.hitstop>0){G.hitstop-=dt;G.shake*=Math.pow(.02,dt);UI.updateHud(dt);return}
    if(G.chrono>0){G.chrono-=dt;if(G.chrono<=0){SFX.chrono(false);SFX.play('chronoEnd')}}
    const target=G.state==='dead'?.35:G.chrono>0?.2:1;G.ts+=(target-G.ts)*Math.min(1,dt*10);
    const wdt=dt*G.ts;
    updatePlayer(dt);
    updateDoors(wdt);updateEnemies(wdt);updateBullets(wdt);updateThrown(wdt);GORE.update(wdt);
    // rainbow trail: a ghost every 22 ms while time is dilated (or while dashing / leaping)
    const pl=G.player;G.afterAcc=(G.afterAcc||0)+dt;
    if(pl.alive&&(G.chrono>0||pl.dashT>0)&&G.afterAcc>.03){G.afterAcc=0;
      const last=G.after[G.after.length-1];
      if(!last||Math.hypot(last.x-pl.x,last.y-pl.y)>.8||Math.abs(last.a-pl.a)>.15||pl.swingT>0){G.rainbowH=((G.rainbowH||0)+1)%24;
        G.after.push({x:pl.x,y:pl.y,a:pl.a,pose:poseOf(pl),t:.55,life:.55,col:rainbow(G.rainbowH)})}}
    for(const a of G.after)a.t-=dt;G.after=G.after.filter(a=>a.t>0);
    for(const q of G.popups){q.t-=dt;q.y-=dt*14}G.popups=G.popups.filter(q=>q.t>0);
    if(G.combo>0){G.comboT-=wdt;if(G.comboT<=0)G.combo=0}
    if(!G.cleared&&G.enemies.every(e=>e.dead)){G.cleared=true;SFX.play('clear');UI.msg('FLOOR CLEARED · GET TO THE CAR',3)}
    if(G.state==='play')G.time+=dt;
    if(G.state==='dead'){G.deadT+=dt;if(G.deadT>.9&&!G.deadShown){G.deadShown=true;UI.showDead()}}
    if(G.player.alive||G.state==='dead')updateCamera(dt);
    G.shake=Math.min(14,G.shake*Math.pow(.004,dt));G.flash=Math.max(0,G.flash-dt*1.6);G.glitch=Math.max(0,G.glitch-dt);
    UI.updateHud(dt);
  }else if(G.state==='paused'){if(IN.take('pause'))resume()}
}

// ---------- render ----------
function drawBackdrop(){
  const t=G.t;ctx.fillStyle='#10051d';ctx.fillRect(0,0,W,H);
  ctx.save();ctx.translate(W/2,H/2);ctx.rotate(.55+Math.sin(t*.12)*.25);
  const s=22,off=(t*16)%(s*2),R=Math.hypot(W,H);
  for(let i=-Math.ceil(R/s)-2;i<Math.ceil(R/s)+2;i++){if(i&1)continue;
    const h=290+Math.sin(t*.35+i*.25)*30,l=11+Math.sin(t*.9+i*.4)*4;ctx.fillStyle=`hsl(${h},70%,${l}%)`;ctx.fillRect(i*s+off,-R,s,R*2)}
  ctx.restore();
}
let skyC=null;
function skyline(){if(skyC)return skyC;const h=Math.round(H*.34);skyC=mk(W,h);const g=skyC.getContext('2d');
  let x=0;while(x<W){const bw=8+Math.floor(Math.random()*22),bh=h*.25+Math.random()*h*.75;g.fillStyle=Math.random()<.5?'#12061f':'#0d0418';g.fillRect(x,h-bh,bw,bh);
    for(let wy=h-bh+3;wy<h-2;wy+=4)for(let wx=x+2;wx<x+bw-2;wx+=3)if(Math.random()<.22){g.fillStyle=pick(['#ff2a6d','#05d9e8','#ffe44d','#b14aed']);g.globalAlpha=.7;g.fillRect(wx,wy,1,1);g.globalAlpha=1}
    if(Math.random()<.25){g.fillStyle=pick([PAL.pink,PAL.cyan]);g.fillRect(x+2,h-bh-1,bw-4,1)}
    x+=bw+Math.floor(Math.random()*3)}
  return skyC}
function drawTitleBg(){
  const t=G.t,hz=Math.round(H*.62);
  const gr=ctx.createLinearGradient(0,0,0,hz);gr.addColorStop(0,'#090318');gr.addColorStop(.7,'#35093f');gr.addColorStop(1,'#7a1355');
  ctx.fillStyle=gr;ctx.fillRect(0,0,W,hz);ctx.fillStyle='#08030f';ctx.fillRect(0,hz,W,H-hz);
  const sr=H*.24,sx=W/2;ctx.save();ctx.beginPath();ctx.arc(sx,hz,sr,Math.PI,0);ctx.clip();
  const sg=ctx.createLinearGradient(0,hz-sr,0,hz);sg.addColorStop(0,'#ffe44d');sg.addColorStop(1,'#ff2a6d');ctx.fillStyle=sg;ctx.fillRect(sx-sr,hz-sr,sr*2,sr);
  ctx.fillStyle='#35093f';for(let i=0;i<7;i++){const y=hz-sr*.55+i*sr*.09+((t*5)%(sr*.09));ctx.fillRect(sx-sr,Math.round(y),sr*2,1+Math.floor(i*.6))}
  ctx.restore();
  const sk=skyline();ctx.drawImage(sk,0,hz-sk.height+1);
  ctx.strokeStyle='rgba(255,42,109,.55)';ctx.lineWidth=1;
  for(let i=-24;i<=24;i++){ctx.beginPath();ctx.moveTo(sx+i*5,hz);ctx.lineTo(sx+i*70,H);ctx.stroke()}
  for(let k=0;k<12;k++){const z=(k+(t*.7)%1)/12,y=hz+(H-hz)*z*z;ctx.globalAlpha=z;ctx.beginPath();ctx.moveTo(0,Math.round(y)+.5);ctx.lineTo(W,Math.round(y)+.5);ctx.stroke()}
  ctx.globalAlpha=1;
  // rain
  ctx.fillStyle='rgba(180,200,255,.25)';for(let i=0;i<60;i++){const x=(i*53.7+t*30)%W,y=(i*97.3+t*260)%H;ctx.fillRect(Math.round(x),Math.round(y),1,4)}
}
function drawCar(){const e=G.L.exit,s=carSprite();drawRot(ctx,s,e.x+6,e.y,Math.PI,23,12);
  if(G.cleared){const b=Math.sin(G.t*6)*3;ctx.fillStyle=PAL.yellow;ctx.font='bold 9px monospace';ctx.textAlign='center';
    ctx.fillText('▼ CAR ▼',e.x+6,e.y-18+b);ctx.textAlign='left'}}
function drawPopups(){ctx.font='bold 10px "VT323", monospace';ctx.textAlign='center';
  for(const q of G.popups){ctx.globalAlpha=Math.min(1,q.t*2);ctx.fillStyle='#000';ctx.fillText(q.text,Math.round(q.x)+1,Math.round(q.y)+1);ctx.fillStyle=q.col;ctx.fillText(q.text,Math.round(q.x),Math.round(q.y))}
  ctx.globalAlpha=1;ctx.textAlign='left'}
function drawIndicators(){
  const ghost=hasImp('ghost'),list=[];
  if(ghost)for(const e of G.enemies)if(!e.dead)list.push({x:e.x,y:e.y,col:e.state==='alert'?PAL.red:PAL.pink});
  if(G.cleared)list.push({x:G.L.exit.x,y:G.L.exit.y,col:PAL.yellow});
  for(const o of list){const s=worldToScreen(o.x,o.y);if(s.x>6&&s.y>6&&s.x<W-6&&s.y<H-6)continue;
    const a=Math.atan2(s.y-H/2,s.x-W/2),m=10,cx=clamp(s.x,m,W-m),cy=clamp(s.y,m,H-m);
    ctx.save();ctx.translate(cx,cy);ctx.rotate(a);ctx.fillStyle=o.col;ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(-3,-4);ctx.lineTo(-3,4);ctx.closePath();ctx.fill();ctx.restore()}
}
function renderWorld(){
  drawBackdrop();
  const c=G.cam,sx=(Math.random()-.5)*G.shake,sy=(Math.random()-.5)*G.shake;
  ctx.save();ctx.translate(Math.round(W/2+sx),Math.round(H/2+sy));ctx.rotate(c.a);ctx.translate(-Math.round(c.x),-Math.round(c.y));
  ctx.drawImage(G.levelC,0,0);ctx.drawImage(GORE.c,0,0);
  drawGlass(ctx);drawCar();GORE.drawBodies(ctx);GORE.drawGibs(ctx);
  if(hasImp('ghost'))drawCones(ctx);
  drawEntities(ctx);drawDoors(ctx);GORE.drawParts(ctx);
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=.4+(Math.random()<.02?.2:0);ctx.drawImage(G.lightC,0,0);ctx.globalAlpha=1;GORE.drawGlow(ctx);
  ctx.globalCompositeOperation='source-over';
  drawPopups();
  ctx.restore();
  if(G.ts<.97){ctx.globalCompositeOperation='screen';ctx.fillStyle=`rgba(40,255,190,${(1-G.ts)*.14})`;ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='source-over';
    if(G.chrono>0){ctx.strokeStyle=`rgba(125,255,106,${.25+.15*Math.sin(G.t*20)})`;ctx.lineWidth=3;ctx.strokeRect(1,1,W-2,H-2)}}
  if(G.glitch>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(.35,G.glitch*1.6);const o=Math.ceil(G.glitch*14);
    ctx.drawImage(cv,o,0);ctx.drawImage(cv,-o,Math.round(rnd(-1,1)));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  if(G.flash>0){ctx.globalAlpha=Math.min(.6,G.flash);ctx.fillStyle=G.flashCol;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}
  drawIndicators();
}
function render(){
  if(G.state==='play'||G.state==='dead'||G.state==='paused')renderWorld();
  else drawTitleBg();
}

// ---------- loop ----------
let last=performance.now();
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  try{update(dt);render()}catch(err){console.error(err)}
  IN.endFrame();requestAnimationFrame(frame);
}
addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
resize();loadLoadout();IN.init();UI.init();UI.show('title');
requestAnimationFrame(frame);
// debug/test hook
window.HNC={G,startFloor,finishFloor,IN};
