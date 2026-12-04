'use strict';
// HOTLINE NC — story walks between the jobs. No fighting: you are dropped somewhere, you walk in, a conversation starts.
// Map legend on top of the normal one:  * where the conversation starts  1 the person you came to see (Ito)
//   2 passer-by  3 Vex  4 where the Antagonist comes from
const WALKS={
  market:{name:'KABUKI NIGHT MARKET',sign:'ITO PARTS',theme:0,psy:.3,who:'ito',
    obj:"GO TO ITO'S SHOP",
    map:[
    '########################################',
    '#......#%..1..%#........#.......#......#',
    '#..CC..#.=====.#..JJJJ..#..KK...#..OO..#',
    '#......#...*...#........#.......#......#',
    '#......#.......#........#.......#......#',
    '###GG####GGDGG####GG#######GG######GG###',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    ',,2,,,,,,,,,,,,,,,,,2,,,,,,,,,,,,,2,,,,,',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    ',S,,,,,,,,,,,2,,,,,,,,,,,,,,,,,,,2,,,,,,',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'],
    talk:[['ito','Look who crawled in. You look like hell.'],
      ['you',"Vex said you sell parts. I've got eddies."],
      ['ito','I sell parts. I also see the way your eyes keep moving. You count people who are not in the room.'],
      ['you',"I'm fine."],
      ['ito','Everybody with too much chrome says that. Right up until they put a blade in their own reflection.'],
      ['ito','Here. Immunoblockers. One a day. They keep the static down. Do not skip a dose.'],
      ['you','...Thanks.'],
      ['ito',"Don't thank me. Buy something."]],
    then:'shop'},
  vexbar:{name:'THE STATIC LOUNGE',sign:'STATIC',theme:1,psy:.35,who:'vex',
    obj:'MEET VEX IN THE BACK ROOM',
    map:[
    '########################################',
    '#%.....3....#%.......====......JJ......#',
    '#...........#..........................#',
    '#..CC..*....D....O.....2......O.....%..#',
    '#...........#..........................#',
    '#%..........#....O..........2...O......#',
    '##############GGG#####D#####GGG#########',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,,,,4,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,S,,',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'],
    talk:[['vex','There you are. Sit. You look like you have not slept since the hotel.'],
      ['you',"The pills help. Mostly. Sometimes the bodies still get up."],
      ['vex',"...Okay. That's not a thing you say to your fixer, but okay."],
      ['vex','Listen. Kessler Biotech. Somebody inside wants to talk to you. A doctor. Hale.'],
      ['vex',"If this goes right, it's the last job. We get out. Both of us."],
      ['vex',"...Why is it so quiet out front?"]],
    then:'murder'},
  home:{name:'HOME',sign:'HOME',theme:0,psy:1,who:'vex',
    obj:'GO HOME',
    map:[
    '########################################',
    '#%.........#............#.............%#',
    '#....*.....#..CC....CC..#....KK........#',
    '#..........D............D..............#',
    '#..........#............#..............#',
    '#########D##############################',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,2,,,,,,,,,,,,,,2,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,S,',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'],
    talk:[['ghost','Hey, sleepyhead. Where have you been?'],
      ['you','...Vex? No. No, I saw him. I saw what he did to you.'],
      ['ghost',"Saw what? You've been on that couch for three days. You didn't answer. I got worried."],
      ['you',"The lab. Kessler. The Antagonist. I tore the deck out of his chest. It's right here."],
      ['ghost',"Look at your hands. There's nothing in them."],
      ['you','...'],
      ['ghost',"Take your pills. I'm coming up."],
      ['you',"Vex. Which one of us is real?"],
      ['ghost','Open the door and find out.']],
    then:'ending'},
};

const WALK={
  start(id,done){const W=WALKS[id];if(!W){done&&done();return}
    const L=buildLevel(W.map,{theme:W.theme,sign:W.sign});GORE.init(L);
    G.floors=[{L,levelC:bakeLevel(L),lightC:bakeLight(L),gore:GORE.snapshot(),doors:L.doors,enemies:[],pickups:[],bullets:[],thrown:[],grenades:[],cleared:true,devices:[],psyDone:true}];
    useFloor(0);G.called={};CALL.cur=null;G.trails=[[]];G.killMarks=[[]];
    G.player=newPlayer(L.start.x,L.start.y,null);G.player.plates=0;
    Object.assign(G,{score:0,kills:0,killTypes:new Set(),implantKills:0,maxCombo:0,time:0});resetFx();
    G.walk={id,W,done,phase:'walk',t:0,frozen:false};G.psy=W.psy;PSY.ep=null;PSY.wh=null;PSY.next=rnd(4,8);
    this.npcs=L.npcs.map(n=>({type:n.kind==='3'?'vex':n.kind==='1'?'ito':pick(['civ','civ2','civ3']),kind:n.kind,x:n.x,y:n.y,r:5,a:Math.PI/2,walk:0,moving:false,
      tx:n.x,ty:n.y,wait:rnd(0,2),glitch:0}));
    this.boss=null;G.cam.x=G.player.x;G.cam.y=G.player.y;G.fade={t:.35,mid:true};
    SFX.init();UI.show(null);UI.hud(true);document.body.classList.add('walk');UI.msg(W.obj,2.5)},
  stop(){G.walk=null;this.boss=null;this.npcs=[];document.body.classList.remove('walk')},
  // runs inside the normal play update (player movement, doors, gore, psychosis)
  update(dt){const w=G.walk;if(!w)return;w.t+=dt;const p=G.player,L=G.L;
    for(const n of this.npcs){if(n.dead||n.held)continue;
      if(n.kind==='2'){ // passers-by drift along the street
        n.wait-=dt;if(n.wait<=0&&Math.hypot(n.tx-n.x,n.ty-n.y)<4){n.tx=clamp(n.x+rnd(-120,120),20,L.w*TS-20);n.ty=n.y+rnd(-16,16);n.wait=rnd(1,4)}
        const d=Math.hypot(n.tx-n.x,n.ty-n.y);if(d>3){const a=Math.atan2(n.ty-n.y,n.tx-n.x),ox=n.x,oy=n.y;n.a=turnTo(n.a,a,dt*6);moveEnt(n,dt,Math.cos(a)*34,Math.sin(a)*34,false);
          const m=Math.hypot(n.x-ox,n.y-oy);n.walk+=m*.38;n.moving=m>.05;if(m<.01)n.tx=n.x}else n.moving=false;
        if(G.psy>0&&Math.random()<dt*.05*G.psy)n.glitch=.35}  // for a moment they are someone else
      else n.a=turnTo(n.a,Math.atan2(p.y-n.y,p.x-n.x),dt*4);
      if(n.glitch>0)n.glitch-=dt}
    if(w.phase==='walk'&&L.goal&&Math.hypot(p.x-L.goal.x,p.y-L.goal.y)<16){w.phase='talk';this.talk()}
    if(w.phase==='leave'&&Math.hypot(p.x-L.start.x,p.y-L.start.y)<22){w.phase='done';this.finish()}
    if(w.phase==='murder')this.murder(dt)},
  talk(){const w=G.walk;endScan();IN.reset();G.state='talk';UI.hud(false);UI.show('scene');
    CALL.start(w.W.talk,{block:true,noRing:true,onEnd:()=>{UI.show(null);UI.hud(true);G.state='play';this.after()}})},
  after(){const w=G.walk,then=w.W.then;
    if(then==='shop'){PROG.blockers=true;PROG.save();UI.msg('IMMUNOBLOCKERS ACQUIRED',2);setTimeout(()=>{if(G.walk===w)UI.openShop(()=>this.leave())},900)}
    else if(then==='murder'){w.phase='murder';w.mt=0;w.step=0}
    else if(then==='ending')this.ending();
    else this.leave()},
  leave(){const w=G.walk;if(!w)return;G.state='play';UI.show(null);UI.hud(true);document.body.classList.add('walk');w.phase='leave';UI.msg('HEAD BACK OUT',2)},
  finish(){const w=G.walk;if(!w)return;G.fade={t:0,mid:false,fn:()=>{const f=w.done;this.stop();PROG.walks[w.id]=1;PROG.save();G.state='missions';if(f)f()}}},

  // ---------- the Antagonist comes for Vex. You can only watch. ----------
  murder(dt){const w=G.walk,p=G.player,L=G.L,vex=this.npcs.find(n=>n.kind==='3');w.mt+=dt;
    const say=(lines,block)=>CALL.start(lines,{noRing:true,block:!!block});
    if(w.step===0){ // glass explodes out front, your optics get hijacked
      w.step=1;w.frozen=true;const e=L.bossIn||{x:L.w*TS/2,y:L.h*TS-40};
      this.boss={type:'boss',x:e.x,y:e.y,r:7.5,a:-Math.PI/2,walk:0,moving:false,path:null};
      for(const gl of L.glass)if(Math.hypot(gl.x*TS-e.x,gl.y*TS-e.y)<200)breakGlass(gl.x,gl.y,0,-200);
      SFX.play('glass');SFX.play('shotgun');G.shake+=14;G.flash=.5;G.flashCol='#ff2340';G.glitch=1;
      UI.msg('OPTICS HIJACKED · MOTOR CONTROL LOCKED',3);
      for(const n of this.npcs)if(n.kind==='2'){n.tx=n.x+(n.x<e.x?-300:300);n.ty=n.y}}
    const B=this.boss;if(!B)return;
    G.glitch=Math.max(G.glitch,.08);if(Math.random()<dt*2)G.shake+=2;
    const walkTo=(tx,ty,sp)=>{if(!B.path||B.goal!==tx+','+ty){B.path=findPath(L,B.x,B.y,tx,ty)||[];B.goal=tx+','+ty}
      const nx=B.path[0]||{x:tx,y:ty},a=Math.atan2(nx.y-B.y,nx.x-B.x),ox=B.x,oy=B.y;B.a=turnTo(B.a,a,dt*8);
      moveEnt(B,dt,Math.cos(a)*sp,Math.sin(a)*sp,false);if(Math.hypot(nx.x-B.x,nx.y-B.y)<6)B.path.shift();
      const m=Math.hypot(B.x-ox,B.y-oy);B.walk+=m*.3;B.moving=m>.05;return Math.hypot(tx-B.x,ty-B.y)};
    if(w.step===1){if(w.mt>1.2){w.step=2;say([['antagonist','Kessler Biotech thanks you for your service.']])}}
    else if(w.step===2){ // he walks straight past you to her
      const d=walkTo(vex.x+14,vex.y,70);if(d<10){w.step=3;w.mt=0;B.moving=false;vex.held=true;SFX.play('punch');
        say([['vex',"No... no, wait, I can pay, I can-"],['antagonist','You already did.']],false)}}
    else if(w.step===3){ // lifted off the floor by the throat
      B.a=Math.atan2(vex.y-B.y,vex.x-B.x);const k=Math.min(1,w.mt/.6);vex.lift=k;vex.x=B.x+Math.cos(B.a)*12;vex.y=B.y+Math.sin(B.a)*12;
      vex.a=B.a+Math.PI+Math.sin(w.mt*30)*.3*k;if(Math.random()<dt*6)GORE.blood(vex.x,vex.y,rnd(6.28),.6,2,40);
      if(w.mt>3.2){w.step=4;w.mt=0;
        // crushed in one hand, then thrown into the wall
        vex.dead=true;SFX.play('crunch');SFX.play('splat');SFX.play('death');G.flash=.6;G.flashCol='#ff2340';G.shake+=16;G.hitstop=.15;
        corpseFX(vex.x,vex.y,'smash',B.a,'vex');GORE.blood(vex.x,vex.y,B.a,1.4,40,200);GORE.splat(vex.x,vex.y,B.a,1.6);
        for(let i=0;i<8;i++)GORE.gib(vex.x,vex.y,B.a+rnd(-1,1),rnd(80,240),pick(['meat','bone','gut']),'vex');
        PSY.whisper('VEX',2.5)}}
    else if(w.step===4){if(w.mt>1.6){w.step=5;w.mt=0;say([['antagonist',"You're the one from the hotel."],['antagonist',"Not today. I want you to feel it coming."]],false)}}
    else if(w.step===5){const d=walkTo(p.x,p.y+18,55);B.a=Math.atan2(p.y-B.y,p.x-B.x);if(d<20&&w.mt>2.5){w.step=6;w.mt=0}}
    else if(w.step===6){B.a=Math.atan2(p.y-B.y,p.x-B.x);if(w.mt>3.5&&!CALL.cur){w.step=7;w.mt=0}}
    else if(w.step===7){const e=L.bossIn||L.start,d=walkTo(e.x,e.y,80);if(d<12||w.mt>8){this.boss=null;w.step=8;w.mt=0;w.frozen=false;
      UI.msg('...',1.5);setTimeout(()=>{if(G.walk===w){PSY.whisper("YOU COULDN'T MOVE",2.5);w.phase='leave';UI.msg('GET OUT',2)}},1600)}}},

  // after the lab: the door, and whatever is behind it
  ending(){const w=G.walk;w.frozen=true;G.flash=.8;G.flashCol='#ffffff';G.glitch=1;SFX.play('chronoEnd');
    G.fade={t:0,mid:false,fn:()=>{const f=w.done;this.stop();PROG.walks[w.id]=1;PROG.save();
      SCENE.play('apartment',[['you','...'],['ghost','Morning, sleepyhead.'],['you',"Morning, Vex."],
        ['ghost',"Got a delivery for you. Hotel Paradiso, east side."],['you',"...Haven't we done this before?"],['ghost',"Every night, choom. Every single night."]],
        ()=>{UI.ending(f)})}}},

  draw(c){if(!G.walk)return;
    for(const n of this.npcs){if(n.dead)continue;const t=n.glitch>0&&Math.sin(G.t*50)>-.3?'merc':n.type;
      if(n.held){c.save();c.translate(Math.round(n.x),Math.round(n.y));c.rotate(n.a);const s=1+.15*(n.lift||0);c.scale(s,s);c.drawImage(charSprite(n.type,'fist','G'),-12,-12);c.restore();continue}
      drawChar(c,n,t,'fist',null,{})}
    const B=this.boss;if(B)drawChar(c,B,'boss','boss',null,{sc:1.45});
    const L=G.L,w=G.walk;if(w.phase==='walk'&&L.goal){const b=Math.round(Math.sin(G.t*5)*2);drawText(c,'v',L.goal.x,L.goal.y-16+b,PAL.yellow,1)}
    if(w.phase==='leave'){const b=Math.round(Math.sin(G.t*5)*2);drawText(c,'EXIT',L.start.x,L.start.y-14+b,PAL.yellow,1)}},
  drawScreen(ctx){const w=G.walk;if(!w)return;
    drawText(ctx,w.W.name,6,6,PAL.pink,1,'l');drawText(ctx,w.phase==='leave'?'HEAD BACK OUT':w.phase==='walk'?w.W.obj:'',6,14,'#ffffff',1,'l');
    if(w.frozen&&Math.sin(G.t*6)>0){ctx.fillStyle='rgba(255,35,64,.12)';ctx.fillRect(0,0,W,H);drawText(ctx,"YOU CAN'T MOVE",W/2,H-30,PAL.red,1)}},
  arrow(){const w=G.walk;if(!w)return null;const L=G.L;return w.phase==='walk'&&L.goal?L.goal:w.phase==='leave'?L.start:null}};
