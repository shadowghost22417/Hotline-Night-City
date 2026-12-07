'use strict';
// HOTLINE NC — main loop, camera, rendering, score, floor flow
const cv=document.getElementById('view'),ctx=cv.getContext('2d');
let W=352,H=264;
const G={state:'title',t:0,ts:1,chrono:0,hitstop:0,shake:0,flash:0,flashCol:'#fff',glitch:0,
  cam:{x:0,y:0,a:0},L:null,levelC:null,lightC:null,player:null,enemies:[],doors:[],bullets:[],thrown:[],grenades:[],pickups:[],popups:[],after:[],
  score:0,combo:0,comboT:0,maxCombo:0,kills:0,killTypes:new Set(),implantKills:0,time:0,cleared:false,deadT:0,deadShown:false,
  loadout:{weapon:'katana',imp:{nervous:'chrono',arms:'scythe',optics:null,skin:'dermal',deck:'paraline'},hacks:['short','reboot','ping']},
  scan:null,uploads:[],ping:0,mi:0,called:{},bolts:[],hurt:[],slow:0,trails:[],killMarks:[]};
function curMission(){return MISSIONS[G.mi]||MISSIONS[0]}

// zoom: screen pixels per world pixel (bigger = closer camera, bigger characters)
const ZOOMS=[{id:'NORMAL',k:3},{id:'CLOSE',k:3.5},{id:'CLOSER',k:4}];
let ZOOM=1;try{const z=localStorage.getItem('hnc_zoom');if(z!==null&&ZOOMS[+z])ZOOM=+z}catch(_){}
function setZoom(z){ZOOM=(z+ZOOMS.length)%ZOOMS.length;try{localStorage.setItem('hnc_zoom',ZOOM)}catch(_){}resize()}
function resize(){
  H=Math.max(180,Math.min(290,Math.round(innerHeight/ZOOMS[ZOOM].k)));W=Math.round(H*innerWidth/innerHeight);
  cv.width=W;cv.height=H;ctx.imageSmoothingEnabled=false;skyC=null}
function saveLoadout(){try{localStorage.setItem('hnc_loadout',JSON.stringify(G.loadout))}catch(_){}}
function loadLoadout(){try{const s=JSON.parse(localStorage.getItem('hnc_loadout'));
  if(s&&WEAPONS[s.weapon]&&s.imp){for(const k of SLOT_IDS)if(!s.imp[k]||!IMPLANTS[s.imp[k]]||IMPLANTS[s.imp[k]].slot!==k)s.imp[k]=null;
    for(const k of SLOT_IDS)if(s.imp[k]&&!PROG.owns(s.imp[k]))s.imp[k]=null;   // only parts you own
    s.hacks=(s.hacks||[]).filter(h=>HACKS[h]&&!HACKS[h].pre&&!HACKS[h].dev);const d=s.imp.deck&&IMPLANTS[s.imp.deck];s.hacks=d?s.hacks.slice(0,d.slots):[];
    if(implantLoad(s.imp)<=LOAD_MAX)G.loadout=s}}catch(_){}}

// ---------- camera ----------
function worldToScreen(x,y){const c=G.cam,dx=x-c.x,dy=y-c.y,ca=Math.cos(c.a),sa=Math.sin(c.a);return{x:W/2+dx*ca-dy*sa,y:H/2+dx*sa+dy*ca}}
function screenToWorld(cx,cy){const c=G.cam,r=cv.getBoundingClientRect(),sx=(cx-r.left)*W/r.width-W/2,sy=(cy-r.top)*H/r.height-H/2,ca=Math.cos(-c.a),sa=Math.sin(-c.a);
  return{x:c.x+sx*ca-sy*sa,y:c.y+sx*sa+sy*ca}}
function updateCamera(dt){
  const p=G.player,c=G.cam;let lx=0,ly=0;
  if(p.alive){
    const zk=H/270; // look-ahead shrinks with zoom so the player stays well on screen
    if(IN.mode==='mouse'&&IN.mouse.moved){const w=screenToWorld(IN.mouse.x,IN.mouse.y);lx=clamp((w.x-p.x)*.32,-70*zk,70*zk);ly=clamp((w.y-p.y)*.32,-55*zk,55*zk)}
    else{lx=Math.cos(p.a)*(IN.aim.active?55:30)*zk;ly=Math.sin(p.a)*(IN.aim.active?45:25)*zk}}
  const k=Math.min(1,dt*6);c.x+=(p.x+lx-c.x)*k;c.y+=(p.y+ly-c.y)*k;
  c.a=Math.sin(G.t*.55)*.035+Math.sin(G.t*.23)*.02;
}

// ---------- floors ----------
// Every floor keeps its own state (blood, bodies, doors, pickups) while you are on another one, Hotline-style.
// Dying restarts only the floor you are on, from the moment you entered it.
const FKEYS=['L','levelC','lightC','enemies','doors','pickups','bullets','thrown','grenades','cleared','devices','secOff'];
function makeFloor(i){
  const M=curMission(),L=buildLevel(M.floors[i],M);GORE.init(L);
  const F={L,levelC:bakeLevel(L),lightC:bakeLight(L),gore:GORE.snapshot(),doors:L.doors,
    enemies:L.spawns.map(s=>spawnEnemy(s.type,s.x,s.y)),pickups:L.items.map(it=>({x:it.x,y:it.y,w:newWeapon(it.id),a:rnd(6.28)})),
    bullets:[],thrown:[],grenades:[],cleared:false,secOff:false,devices:makeDevices(L)};
  placeLoot(M,i,L,F);if(M.id==='lab')for(const e of F.enemies)if(e.type==='merc'&&Math.random()<.4)e.weapon=newWeapon('smartsmg');
  return F}
// extra weapons scattered per floor: same spots every run (seeded), open floor, away from the entrance and other things
function placeLoot(M,i,L,F){const ids=(M.loot||[])[i];if(!ids)return;let seed=[...(M.id+i)].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)>>>0;
  const rnd2=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296,taken=[L.start,...L.spawns,...L.items,...L.stairs];
  for(const id of ids)for(let t=0;t<400;t++){const tx=1+Math.floor(rnd2()*(L.w-2)),ty=1+Math.floor(rnd2()*(L.h-2)),k=ty*L.w+tx;
    if(L.grid[k]||L.street[k]||L.door[k]||[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>L.grid[k+dx+dy*L.w]))continue;
    const x=tx*TS+8,y=ty*TS+8;if(taken.some(o=>o&&Math.hypot(o.x-x,o.y-y)<40))continue;taken.push({x,y});
    F.pickups.push({x,y,w:newWeapon(id),a:rnd(6.28)});break}}
function useFloor(i){G.fi=i;const F=G.floors[i];for(const k of FKEYS)G[k]=F[k];GORE.restore(F.gore)}
function stashFloor(){const F=G.floors[G.fi];for(const k of FKEYS)F[k]=G[k];F.gore=GORE.snapshot()}
// living fighters on this floor (the informant doesn't fight, phantoms aren't there)
function othersAlive(){return G.enemies.some(e=>!e.dead&&!e.phantom&&e.type!=='informant')}
function allCleared(){return G.floors.every(F=>F===G.floors[G.fi]?G.cleared:F.cleared)}
function checkpoint(){const p=G.player;
  G.ck={loW:G.loadout.weapon,fi:G.fi,x:p.x,y:p.y,a:p.a,weapon:p.weapon?{...p.weapon}:null,weapon2:p.weapon2?{...p.weapon2}:null,plates:p.plates,energy:p.energy,ram:p.ram,keep:G.cleared,
    score:G.score,kills:G.kills,killTypes:new Set(G.killTypes),implantKills:G.implantKills,maxCombo:G.maxCombo}}
function resetFx(){G.scan=null;G.uploads=[];G.bolts=[];G.ping=0;G.intrusion=null;G.offline=0;Object.assign(G,{combo:0,comboT:0,chrono:0,ts:1,hitstop:0,shake:0,flash:0,glitch:0,deadT:0,deadShown:false,state:'play',stairLock:true});
  G.popups=[];G.after=[];G.hurt=[];G.slow=0;SFX.chrono(false)}
function floorMsg(){const n=G.floors.length;
  if(allCleared())UI.msg(G.fi===0?'GET TO THE CAR':'ALL CLEAR · HEAD BACK DOWN',2);
  else UI.msg('FLOOR '+(G.fi+1)+' · '+(G.fi===n-1&&n>1?'TOP FLOOR':'KILL THEM ALL'),2)}
function newRun(){
  if(G.walk)WALK.stop();
  modCache={};WALL_RANGE=hasSkill('reach')?110:WALL_RANGE0;
  G.floors=curMission().floors.map((_,i)=>makeFloor(i));useFloor(0);G.called={};CALL.cur=null;
  G.player=newPlayer(G.L.start.x,G.L.start.y,newWeapon(G.loadout.weapon));
  const SM=STORY[curMission().id]||{};G.psy=SM.psy||0;PSY.ep=null;PSY.wh=null;PSY.next=rnd(6,12);PSY.floor();
  Object.assign(G,{score:0,kills:0,killTypes:new Set(),implantKills:0,maxCombo:0,time:0});resetFx();G.stairLock=false;
  G.trails=G.floors.map(()=>[]);G.killMarks=G.floors.map(()=>[]);G.trailT=0;
  checkpoint();G.cam.x=G.player.x;G.cam.y=G.player.y-30;G.fade={t:.35,mid:true};
  SFX.init();SFX.startMusic();UI.show(null);UI.hud(true);floorMsg();
}
function restartFloor(){
  if(G.walk)return;
  if(!G.floors||!G.ck)return newRun();
  const ck=G.ck;if(ck.keep)stashFloor();else G.floors[ck.fi]=makeFloor(ck.fi);
  useFloor(ck.fi);PSY.floor();if(ck.bossHp){const b=G.enemies.find(e=>e.type==='boss');if(b)b.hp=ck.bossHp}G.bullets=[];G.thrown=[];G.grenades=[];if(G.trails[ck.fi]&&!ck.keep){G.trails[ck.fi]=[];G.killMarks[ck.fi]=[]}
  const p=G.player=newPlayer(ck.x,ck.y,ck.weapon?{...ck.weapon}:null);p.a=ck.a;p.weapon2=ck.weapon2?{...ck.weapon2}:null;p.plates=ck.plates;p.energy=ck.energy;p.ram=ck.ram;
  Object.assign(G,{score:ck.score,kills:ck.kills,killTypes:new Set(ck.killTypes),implantKills:ck.implantKills,maxCombo:ck.maxCombo});
  resetFx();G.cam.x=p.x;G.cam.y=p.y;G.fade={t:.35,mid:true};UI.show(null);UI.hud(true);floorMsg();
}
// loadout changed mid-job (death screen / pause): keep every floor, retry this one with the new gear
function continueWithLoadout(){const ck=G.ck;
  if(ck.loW!==G.loadout.weapon){ck.weapon=newWeapon(G.loadout.weapon);ck.loW=G.loadout.weapon}
  const D=deckDef();ck.ram=D?D.ram:0;ck.plates=hasImp('dermal')?1:0;ck.energy=100;
  restartFloor()}
// U leads up once this floor is clear and the next one isn't; V leads down once everything above is clear
function stairActive(s){if(!G.cleared)return false;const n=G.floors.length;
  if(s.up)return G.fi+1<n&&!G.floors[G.fi+1].cleared;
  for(let k=G.fi+1;k<n;k++)if(!G.floors[k].cleared)return false;return G.fi>0}
function stairsActive(){return G.L.stairs.some(stairActive)}
function goFloor(to){
  if(G.fade)return;SFX.play('door');const from=G.fi;
  G.fade={t:0,mid:false,fn:()=>{
    const p=G.player;dropCarry(p);if(p.shield){p.shield.e.held=false;p.shield.e.state='alert';p.shield=null}stashFloor();useFloor(to);G.bullets=[];G.thrown=[];G.grenades=[];
    const st=G.L.stairs.find(s=>s.up===(to<from))||G.L.stairs[0];
    p.x=st.arrive.x;p.y=st.arrive.y;p.a=Math.atan2(p.y-st.y,p.x-st.x);p.exec=null;p.anim=null;p.dashT=0;
    p.plates=hasImp('dermal')?1:0;   // fresh plating each floor
    G.after=[];G.popups=[];G.uploads=[];G.scan=null;G.intrusion=null;G.stairLock=true;G.cam.x=p.x;G.cam.y=p.y;PSY.floor();checkpoint();floorMsg();storyCall('enter',to)}};
}
function checkExits(p){
  if(G.fade)return;const L=G.L;
  if(G.stairLock){if(L.stairs.every(s=>Math.hypot(p.x-s.x,p.y-s.y)>24))G.stairLock=false}
  else for(const s of L.stairs)if(stairActive(s)&&Math.hypot(p.x-s.x,p.y-s.y)<13){goFloor(G.fi+(s.up?1:-1));return}
  if(L.exit&&allCleared()&&Math.hypot(p.x-L.exit.x,p.y-L.exit.y)<24)finishRun();
}
function addKill(e,kind,o={}){
  G.kills++;G.combo++;G.comboT=3.2;G.maxCombo=Math.max(G.maxCombo,G.combo);
  if(G.killMarks[G.fi])G.killMarks[G.fi].push([e.x,e.y]);
  const pts=(KILL_PTS[kind]||400)+(G.combo-1)*250+(o.silent?300:0);G.score+=pts;G.killTypes.add(kind);
  if(o.silent)G.popups.push({x:e.x,y:e.y-16,text:'SILENT',t:1.1,col:PAL.cyan});
  if(o.implant||G.chrono>0)G.implantKills++;
  G.popups.push({x:e.x,y:e.y-8,text:'+'+pts,t:1.1,col:G.combo>1?PAL.yellow:'#ffffff'});
  G.player.energy=Math.min(100,G.player.energy+18);
  G.hitstop=Math.max(G.hitstop,.06);G.shake+=4;G.glitch=.16;SFX.play('splat');if(G.combo>1)SFX.play('combo');
}
const GRADES=[['A+',30000],['A',24000],['B',18000],['C',13000],['D',8500],['F',0]];
function finishRun(){
  if(G.state!=='play')return;G.state='results';if(G.chrono>0){G.chrono=0;SFX.chrono(false)}
  const t=G.time,timeB=Math.max(0,Math.round((240-t)*40)),flex=G.killTypes.size*300,comboB=G.maxCombo*300,impB=G.implantKills*200;
  const total=G.score+timeB+flex+comboB+impB;
  const grade=GRADES.find(g=>total>=g[1])[0];
  SFX.play('clear');PROG.record(G.mi,total,grade);CALL.cur=null;
  const pay=Math.round(total/10/50)*50;PROG.eddies+=pay;PROG.save();
  const res={total,grade,best:PROG.best[curMission().id],rows:[['KILLS',G.kills],['KILL POINTS',G.score.toLocaleString('en-US')],
    ['TIME '+Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'),'+'+timeB],['MAX COMBO x'+G.maxCombo,'+'+comboB],
    ['FLEXIBILITY ('+G.killTypes.size+' styles)','+'+flex],['CYBERWARE KILLS ('+G.implantKills+')','+'+impB],['PAYMENT','€$ '+pay.toLocaleString('en-US')]]};
  const S=STORY[curMission().id];if(G.noStory||!S)UI.showResults(res);else SCENE.play('car',S.post,()=>UI.showResults(res));
}
function pause(){if(G.state!=='play')return;endScan();G.state='paused';UI.show('pause');IN.reset()}
function resume(){G.state='play';UI.show(null);UI.hud(true)}

// ---------- test mode (settings): god mode, floor skip, no phantoms, sound test ----------
const TEST={god:false,noPhantoms:false,
  load(){try{Object.assign(this,JSON.parse(localStorage.getItem('hnc_test'))||{})}catch(_){}},
  save(){try{localStorage.setItem('hnc_test',JSON.stringify({god:this.god,noPhantoms:this.noPhantoms}))}catch(_){}}};
TEST.load();
// skip the floor you're on: everyone drops (no points), then the next floor up, or the car once all are done
function skipFloor(){if(!G.floors||G.walk||G.fade)return;
  for(const e of G.enemies)if(!e.dead){e.dead=true;e.state='dead';e.held=false}
  G.cleared=true;G.secOff=true;const n=G.floors.length,p=G.player;
  if(!p.alive){p.alive=true;p.inv=1}
  resume();
  const up=G.floors.findIndex((F,i)=>i!==G.fi&&!F.cleared);
  if(up>=0)goFloor(up);else{G.state='play';finishRun()}}
// ---------- music director: which track fits right now ----------
function musicDirector(){const s=G.state,inJob=!G.walk&&G.enemies&&(s==='play'||s==='dead'||s==='paused'||s==='breach'||s==='talk');
  let tr='menu',psy=0,muf=16000;
  if(inJob){tr=G.enemies.some(e=>e.type==='boss'&&!e.dead)?'boss':G.cleared?'clear':'fight';psy=G.psy||0}
  else if(G.walk&&(s==='play'||s==='talk'))psy=(G.psy||0)*.6;
  if(s==='dead')muf=700;else if(s==='paused')muf=1100;else if(s==='talk'&&!G.walk)muf=1800;
  SFX.music(tr);SFX.psy(psy);SFX.muffle(muf)}

// ---------- update ----------
function update(dt){
  G.t+=dt;musicDirector();
  if(G.state==='play'||G.state==='dead'){
    if(IN.take('pause')&&G.state==='play'){if(G.scan){endScan();return}pause();return}
    if(G.walk){IN.take('hack');IN.take('rst')}
    if(IN.take('hack')&&G.state==='play')toggleScan();
    if(IN.take('rst')){restartFloor();return}
    if(G.state==='dead'&&G.deadShown&&IN.mode==='mouse'&&IN.take('atk')){restartFloor();return}
    if(G.fade){const f=G.fade;f.t+=dt;if(!f.mid&&f.t>=.35){f.mid=true;if(f.fn)f.fn()}if(f.t>=.7)G.fade=null;
      if(f.t<.7&&!f.mid){updateCamera(dt);UI.updateHud(dt);return}}
    if(G.hitstop>0){G.hitstop-=dt;G.shake*=Math.pow(.02,dt);UI.updateHud(dt);return}
    if(G.chrono>0){G.chrono-=dt;if(G.chrono<=0){SFX.chrono(false);SFX.play('chronoEnd')}}
    if(G.slow>0)G.slow-=dt;
    const target=G.state==='dead'?.35:G.scan?.12:G.chrono>0?.2:G.slow>0?.22:1;G.ts+=(target-G.ts)*Math.min(1,dt*10);
    const wdt=dt*G.ts;
    updatePlayer(G.scan?dt*.35:dt);updateHacking(dt);PSY.update(dt);WALK.update(dt);
    updateDoors(wdt);updateDevices(wdt);updateEnemies(wdt);updateBullets(wdt);updateThrown(wdt);updateGrenades(wdt);updateFlyingBodies(wdt);GORE.update(wdt);
    // rainbow trail: a ghost every 22 ms while time is dilated (or while dashing / leaping)
    const pl=G.player;G.afterAcc=(G.afterAcc||0)+dt;
    if(pl.alive&&(G.chrono>0||pl.dashT>0)&&G.afterAcc>.03){G.afterAcc=0;
      const last=G.after[G.after.length-1];
      if(!last||Math.hypot(last.x-pl.x,last.y-pl.y)>.8||Math.abs(last.a-pl.a)>.15||pl.swingT>0){G.rainbowH=((G.rainbowH||0)+1)%24;
        const o=playerAnim(pl);G.after.push({x:pl.x,y:pl.y,a:pl.a+(o.twist||0),pose:poseOf(pl),fr:o.fr,t:.55,life:.55,col:rainbow(G.rainbowH)})}}
    for(const a of G.after)a.t-=dt;G.after=G.after.filter(a=>a.t>0);
    for(const b of G.bolts)b.t-=dt;G.bolts=G.bolts.filter(b=>b.t>0);
    for(const q of G.popups){q.t-=dt;q.y-=dt*14}G.popups=G.popups.filter(q=>q.t>0);
    if(G.combo>0){G.comboT-=wdt;if(G.comboT<=0)G.combo=0}
    // every fighter down: the building's security gives up (turrets + cameras power off)
    if(!G.secOff&&!othersAlive()){G.secOff=true;let n=0;for(const d of G.devices)if(!d.dead&&!d.off&&d.side!=='player'&&(d.dtype==='turret'||d.dtype==='camera')){d.off=true;n++;
      GORE.spark(d.x,d.y,14,PAL.cyan,90);G.popups.push({x:d.x,y:d.y-10,text:'OFFLINE',t:1,col:PAL.cyan})}if(n)SFX.play('chronoEnd')}
    if(!G.cleared&&G.enemies.every(e=>e.dead||e.phantom)){G.cleared=true;SFX.play('clear');G.slow=.9;G.flash=.15;G.flashCol='#ffffff';
      const up=G.fi+1<G.floors.length&&!G.floors[G.fi+1].cleared;
      UI.msg(allCleared()?(G.fi===0?'BUILDING CLEARED · GET TO THE CAR':'BUILDING CLEARED · HEAD BACK DOWN'):up?'FLOOR CLEARED · GO UPSTAIRS':'FLOOR CLEARED · HEAD DOWN',3);
      storyCall('clear',G.fi)}
    if(G.state==='play'){G.time+=dt;G.trailT+=dt;const tr=G.trails[G.fi];if(tr&&G.trailT>.2&&pl.alive){G.trailT=0;tr.push([Math.round(pl.x),Math.round(pl.y)])}}
    for(const h of G.hurt)h.t-=dt;G.hurt=G.hurt.filter(h=>h.t>0);
    if(G.state==='dead'){G.deadT+=dt;if(G.deadT>.9&&!G.deadShown){G.deadShown=true;UI.showDead()}}
    if(G.player.alive||G.state==='dead')updateCamera(dt);
    G.shake=Math.min(14,G.shake*Math.pow(.004,dt));G.flash=Math.max(0,G.flash-dt*1.6);G.glitch=Math.max(0,G.glitch-dt);
    UI.updateHud(dt);
    CALL.update(dt);
  }else if(G.state==='scene')SCENE.update(dt);
  else if(G.state==='talk'){CALL.update(dt);if(IN.take('imp')||IN.take('exe')||IN.take('atk'))CALL.tap();updateCamera(dt)}
  else if(G.state==='breach')BREACH.update(dt);
  else if(G.state==='paused'){if(IN.take('pause'))resume()}
}

// ---------- render ----------
// The world is drawn unrotated into an offscreen canvas, then blitted with nearest-neighbour rotation:
// the camera tilt keeps every pixel hard.
const wc=document.createElement('canvas'),wctx=wc.getContext('2d');
function drawBackdrop(){
  const t=G.t;ctx.fillStyle='#10051d';ctx.fillRect(0,0,W,H);
  const s=22,off=Math.floor((t*16)%(s*2));
  for(let i=-Math.ceil(H/s)-2;i*s<W+s*2;i+=2){const l=Math.round(10+Math.sin(t*.9+i*.4)*3),h=Math.round(290+Math.sin(t*.35+i*.25)*30);
    ctx.fillStyle=`hsl(${h},70%,${l}%)`;for(let y=0;y<H;y+=2)ctx.fillRect(i*s+off+(y>>1),y,s,2)}
}
let skyC=null;
function skyline(){if(skyC)return skyC;const h=Math.round(H*.34);skyC=mk(W,h);const g=skyC.getContext('2d');
  let x=0;while(x<W){const bw=8+Math.floor(Math.random()*22),bh=Math.round(h*.25+Math.random()*h*.75);g.fillStyle=Math.random()<.5?'#12061f':'#0d0418';g.fillRect(x,h-bh,bw,bh);
    for(let wy=h-bh+3;wy<h-2;wy+=4)for(let wx=x+2;wx<x+bw-2;wx+=3)if(Math.random()<.22){g.fillStyle=pick(['#ff2a6d','#05d9e8','#ffe44d','#b14aed']);g.globalAlpha=.7;g.fillRect(wx,wy,1,1);g.globalAlpha=1}
    if(Math.random()<.25){g.fillStyle=pick([PAL.pink,PAL.cyan]);g.fillRect(x+2,h-bh-1,bw-4,1)}
    x+=bw+Math.floor(Math.random()*3)}
  return skyC}
const SKY_BANDS=['#090318','#0f041f','#170627','#210830','#2c0a39','#35093f','#4a0c49','#5e0f4f','#7a1355'];
const SUN_BANDS=['#ffe44d','#ffc94a','#ffad47','#ff8a3d','#ff6a4a','#ff4a5a','#ff2a6d'];
function drawTitleBg(){
  const t=G.t,hz=Math.round(H*.62),bh=Math.ceil(hz/SKY_BANDS.length);
  SKY_BANDS.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(0,i*bh,W,bh)});
  ctx.fillStyle='#08030f';ctx.fillRect(0,hz,W,H-hz);
  // sun: stepped colour bands, scrolling cut lines
  const sr=Math.round(H*.24),sx=Math.round(W/2);
  for(let y=-sr;y<0;y++){const w=Math.round(Math.sqrt(sr*sr-y*y)),band=Math.min(SUN_BANDS.length-1,Math.floor((y+sr)/sr*SUN_BANDS.length));
    const cut=y>-sr*.55&&((y+sr+Math.floor(t*5))%7)<1+Math.floor((y+sr*.55)/sr*5);if(cut)continue;
    ctx.fillStyle=SUN_BANDS[band];ctx.fillRect(sx-w,hz+y,w*2,1)}
  const sk=skyline();ctx.drawImage(sk,0,hz-sk.height+1);
  ctx.fillStyle='rgba(255,42,109,.6)';
  for(let i=-24;i<=24;i++){const x0=sx+i*5,x1=sx+i*70;let px=x0;
    for(let y=hz;y<H;y++){const x=Math.round(x0+(x1-x0)*(y-hz)/(H-hz));ctx.fillRect(Math.min(px,x),y,Math.abs(x-px)+1,1);px=x}}
  for(let k=0;k<12;k++){const z=(k+(t*.7)%1)/12,y=hz+Math.round((H-hz)*z*z);ctx.globalAlpha=z;ctx.fillRect(0,y,W,1)}
  ctx.globalAlpha=1;
  ctx.fillStyle='rgba(180,200,255,.25)';for(let i=0;i<60;i++){const x=(i*53.7+t*30)%W,y=(i*97.3+t*260)%H;ctx.fillRect(Math.round(x),Math.round(y),1,4)}
}
function drawCar(c){const e=G.L.exit;if(!e)return;const s=carSprite();drawRot(c,s,e.x+6,e.y,Math.PI,23,12);
  if(allCleared()){const b=Math.round(Math.sin(G.t*6)*2);drawText(c,'v CAR v',e.x+6,e.y-22+b,PAL.yellow,1)}}
function drawStairsLabel(c){for(const s of G.L.stairs){const on=stairActive(s),b=on?Math.round(Math.sin(G.t*6)*2):0;
  drawText(c,s.up?'^ UP':'v DOWN',s.x-4,s.y-20+b,on?PAL.yellow:'#6b5a8a',1)}}
// club dance floor: tiles light up to the beat
function drawDance(c){const L=G.L;if(!L.dance.length)return;const beat=Math.floor(G.t*2.2),cols=[PAL.pink,PAL.cyan,PAL.violet,PAL.yellow];
  c.globalCompositeOperation='lighter';
  for(const d of L.dance){const h=hash2(d.x+beat*7,d.y+beat*3);if(h<.45)continue;c.globalAlpha=h>.85?.5:.25;c.fillStyle=cols[(d.x+d.y+beat)%4];c.fillRect(d.x*TS+2,d.y*TS+2,12,12)}
  c.globalAlpha=1;c.globalCompositeOperation='source-over'}
function drawPopups(c){for(const q of G.popups){c.globalAlpha=Math.min(1,q.t*3);drawText(c,q.text,q.x,q.y,q.col,1)}c.globalAlpha=1}
function drawIndicators(){
  const ghost=hasImp('ghost'),list=[];
  if(ghost||G.ping>0)for(const e of G.enemies)if(!e.dead&&!e.phantom)list.push({x:e.x,y:e.y,col:e.state==='alert'?PAL.red:PAL.pink});
  for(const s of G.L.stairs)if(stairActive(s))list.push({x:s.x,y:s.y,col:PAL.yellow});
  if(G.L.exit&&allCleared())list.push({x:G.L.exit.x,y:G.L.exit.y,col:PAL.yellow});
  const wa=WALK.arrow();if(wa)list.push({x:wa.x,y:wa.y,col:PAL.yellow});
  for(const o of list){const s=worldToScreen(o.x,o.y);if(s.x>6&&s.y>6&&s.x<W-6&&s.y<H-6)continue;
    const a=Math.atan2(s.y-H/2,s.x-W/2),m=10;drawRot(ctx,arrowSprite(o.col),clamp(s.x,m,W-m),clamp(s.y,m,H-m),a,4,4)}
}
// red chevrons around you, pointing at whoever just hit you
function drawHurt(){const p=G.player;if(!p||!G.hurt.length)return;const s=worldToScreen(p.x,p.y),R=Math.min(W,H)*.22;
  for(const h of G.hurt){const a=h.a+G.cam.a,k=Math.min(1,h.t*1.6);ctx.globalAlpha=k;ctx.fillStyle=PAL.red;
    for(let i=0;i<3;i++){const r=R+i*5,cx=s.x+Math.cos(a)*r,cy=s.y+Math.sin(a)*r,nx=-Math.sin(a),ny=Math.cos(a),w=9-i*2;
      for(let j=-w;j<=w;j++){const bx=cx+nx*j-Math.cos(a)*Math.abs(j)*.6,by=cy+ny*j-Math.sin(a)*Math.abs(j)*.6;ctx.fillRect(Math.round(bx),Math.round(by),2,2)}}}
  ctx.globalAlpha=1}
function drawFade(){if(!G.fade)return;const t=G.fade.t,k=t<.35?t/.35:1-(t-.35)/.35,lv=Math.round(clamp(k,0,1)*16);if(lv<=0)return;
  if(lv>=16){ctx.fillStyle='#05020a';ctx.fillRect(0,0,W,H);return}
  ctx.fillStyle=ctx.createPattern(ditherTile(lv,'#05020a'),'repeat');ctx.fillRect(0,0,W,H)}
function renderWorld(){
  drawBackdrop();
  const c=G.cam,D=Math.ceil(Math.hypot(W,H))+8;
  if(wc.width!==D){wc.width=D;wc.height=D;wctx.imageSmoothingEnabled=false}
  const g=wctx;g.clearRect(0,0,D,D);
  g.save();g.translate(Math.round(D/2-c.x),Math.round(D/2-c.y));
  g.drawImage(G.levelC,0,0);drawDance(g);g.drawImage(GORE.c,0,0);
  drawGlass(g);drawDevices(g);drawCar(g);g.globalAlpha=.78;GORE.drawBodies(g);g.globalAlpha=1;GORE.drawGibs(g);
  if(hasImp('ghost'))drawCones(g);
  drawEntities(g);WALK.draw(g);PSY.drawWorld(g);drawDoors(g);GORE.drawParts(g);
  g.globalCompositeOperation='lighter';
  g.globalAlpha=.4+(Math.random()<.02?.2:0);g.drawImage(G.lightC,0,0);g.globalAlpha=1;GORE.drawGlow(g);
  g.globalCompositeOperation='source-over';
  drawHackWorld(g);drawBolts(g);drawStairsLabel(g);drawPopups(g);
  g.restore();
  const sx=Math.round((Math.random()-.5)*G.shake),sy=Math.round((Math.random()-.5)*G.shake);
  ctx.save();ctx.translate(Math.round(W/2)+sx,Math.round(H/2)+sy);ctx.rotate(c.a);ctx.drawImage(wc,-D/2,-D/2);ctx.restore();
  if(G.ts<.97){ctx.globalCompositeOperation='screen';ctx.fillStyle=`rgba(40,255,190,${(1-G.ts)*.14})`;ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='source-over';
    if(G.chrono>0){ctx.fillStyle=`rgba(125,255,106,${.3+.2*(Math.sin(G.t*20)>0?1:0)})`;ctx.fillRect(0,0,W,2);ctx.fillRect(0,H-2,W,2);ctx.fillRect(0,0,2,H);ctx.fillRect(W-2,0,2,H)}}
  if(G.glitch>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(.35,G.glitch*1.6);const o=Math.ceil(G.glitch*14);
    ctx.drawImage(cv,o,0);ctx.drawImage(cv,-o,Math.round(rnd(-1,1)));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  if(G.flash>0){ctx.globalAlpha=Math.min(.6,G.flash);ctx.fillStyle=G.flashCol;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}
  PSY.drawScreen(ctx);WALK.drawScreen(ctx);
  drawHurt();drawScanOverlay(ctx);drawIndicators();drawBossBar(ctx);CALL.draw(ctx,4,Math.round(H*.13));SCARE.draw(ctx);drawFade();
}
function render(){
  if(G.state==='play'||G.state==='dead'||G.state==='paused'||G.state==='talk'||G.state==='breach')renderWorld();
  else if(G.state==='scene')SCENE.draw();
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
resize();PROG.load();STYLE.load();loadLoadout();IN.init();UI.init();UI.show('title');
requestAnimationFrame(frame);
// debug/test hook
window.HNC={G,newRun,restartFloor,continueWithLoadout,finishRun,goFloor,IN,startFloor:newRun,CALL,SCENE,PROG};
