'use strict';
// HOTLINE NC — cyberpsychosis. Too much chrome, not enough you. The higher G.psy (0..1), the less you can trust your eyes:
// phantom enemies that look exactly like the real thing, bodies that stand back up, hits that never happened,
// calls from people who aren't on the line. Hacking a phantom finds no signal — the only honest test you have.
const WHISPERS=["THEY'RE NOT REAL","WAKE UP","WHO'S THERE?","YOU DID THIS","KEEP GOING","IT'S JUST STATIC","THEY GET BACK UP",
  "COUNT THE BODIES","NOBODY'S THERE","STOP SMILING","IS THIS REAL?","YOU'RE STILL ON THE COUCH"];
const PSY={
  ep:null,next:12,
  // call at every floor entry: phantoms slip in among the real ones
  floor(){if(!(G.psy>0)||TEST.noPhantoms)return;const F=G.floors&&G.floors[G.fi];if(F){if(F.psyDone)return;F.psyDone=true}const L=G.L,p=G.player;
    const real=G.enemies.filter(e=>!e.phantom&&!e.dead&&ETYPES[e.type]&&!ETYPES[e.type].boss&&!ETYPES[e.type].informant&&!e.fly);
    const n=G.psy>=.5?1:Math.random()<.3?1:0;   // at most one per floor: unsettling, not a choreif(!real.length)return;
    for(let k=0,tries=0;k<n&&tries<300;tries++){const tx=1+Math.floor(Math.random()*(L.w-2)),ty=1+Math.floor(Math.random()*(L.h-2)),i=ty*L.w+tx;
      if(L.grid[i]!==0||L.street[i]||L.door[i])continue;const x=tx*TS+8,y=ty*TS+8;
      if(p&&Math.hypot(x-p.x,y-p.y)<140)continue;
      const e=spawnEnemy(pick(real).type,x,y);e.phantom=true;G.enemies.push(e);k++}},
  // a phantom "dies": no body, no blood, no points — just static
  vanish(e,quiet){if(e.dead)return;e.dead=true;e.state='dead';e.weapon=null;
    GORE.spark(e.x,e.y,26,'#c8cdd4',120);GORE.spark(e.x,e.y,12,PAL.cyan,90);if(!quiet){SFX.play('chronoEnd');G.glitch=Math.max(G.glitch,.35)}
    G.popups.push({x:e.x,y:e.y-10,text:pick(['...','?','NOTHING']),t:.9,col:'#8d96a3'})},
  // a phantom hit you: it hurts in your head only
  // no flash, no shake, no fake damage: just static in your head and a word that isn't yours
  hit(ang){const p=G.player;if(!p.alive||this.hitCd>G.t)return;this.hitCd=G.t+1.5;G.glitch=Math.max(G.glitch,.35);
    SFX.play('whisper');SFX.musGlitch();this.whisper(pick(WHISPERS),1.4)},
  whisper(t,dur){this.wh={t,dur,life:dur,x:rnd(.2,.8),y:rnd(.25,.75)};if(G.state==='play'&&Math.random()<.5)SFX.musGlitch()},
  update(dt){if(!(G.psy>0)||G.state!=='play')return;const p=G.player;
    // once the floor is really clear, leftover phantoms fade out one by one
    if(G.cleared)for(const e of G.enemies)if(e.phantom&&!e.dead&&Math.random()<dt*.8)this.vanish(e,true);
    // phantoms you walk right into were never there
    for(const e of G.enemies)if(e.phantom&&!e.dead&&e.state!=='alert'&&Math.hypot(e.x-p.x,e.y-p.y)<14)this.vanish(e);
    if(this.wh){this.wh.life-=dt;if(this.wh.life<=0)this.wh=null}
    if(this.ep){this.ep.t-=dt;if(this.ep.t<=0)this.ep=null}
    this.next-=dt*G.psy;if(this.next>0)return;this.next=rnd(9,20);
    const kinds=['whisper','rise','fakehit','hud','double'];if(G.psy>.4)kinds.push('call','rise','whisper');
    const k=pick(kinds);
    if(k==='whisper'){this.whisper(pick(WHISPERS),2);G.glitch=.3;SFX.play('beep')}
    else if(k==='rise'){const b=GORE.bodies.filter(b=>!b.proj&&Math.hypot(b.x-p.x,b.y-p.y)<160);if(b.length){const s=pick(b);
      this.ep={k,t:.55,x:s.x,y:s.y,a:Math.atan2(p.y-s.y,p.x-s.x),type:pick(['thug','ganger','merc'])};SFX.play('swing')}}
    else if(k==='fakehit'){G.flash=.3;G.flashCol='#05d9e8';G.shake+=5;GORE.spark(p.x,p.y,20,PAL.cyan,150);SFX.play('plate');UI.msg('PLATING SHATTERED',1)}
    else if(k==='hud'){this.ep={k,t:1.2}}
    else if(k==='double'){const a=rnd(6.28);this.ep={k,t:1.1,x:p.x+Math.cos(a)*60,y:p.y+Math.sin(a)*60,a:a+Math.PI}}
    else if(k==='call'&&!CALL.cur){CALL.start([[pick([PROG.walks.vexbar?'ghost':'vex','you']),pick(["You're not here.","Did you check the bodies?","Who are you talking to?","Wake up. Wake up. Wake up.","I can see you from here."])]])}},
  // world-space hallucinations (drawn into the world canvas)
  drawWorld(c){const E=this.ep;if(!E)return;
    if(E.k==='rise'&&Math.sin(G.t*40)>-.5){c.globalAlpha=.85;drawRot(c,charSprite(E.type,'fist'),E.x,E.y,E.a,12,12);c.globalAlpha=1}
    if(E.k==='double'){c.globalAlpha=.7;drawRot(c,charSprite('player',poseOf(G.player)),E.x,E.y,E.a,12,12);c.globalAlpha=1}},
  // screen-space: chromatic split, vignette pulse, whispered words
  drawScreen(ctx){if(!(G.psy>0))return;
    const pulse=(Math.sin(G.t*1.7)+1)/2*G.psy;
    if(pulse>.25){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=pulse*.18;ctx.drawImage(cv,Math.round(pulse*3),0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
    const v=Math.round(6+pulse*10);ctx.fillStyle=`rgba(60,0,20,${.15+pulse*.3})`;ctx.fillRect(0,0,W,v);ctx.fillRect(0,H-v,W,v);ctx.fillRect(0,0,v,H);ctx.fillRect(W-v,0,v,H);
    const w=this.wh;if(w){const a=Math.min(1,w.life*2,(w.dur-w.life)*4);ctx.globalAlpha=a*.85;
      drawText(ctx,w.t,Math.round(W*w.x+rnd(-1,1)),Math.round(H*w.y+rnd(-1,1)),Math.random()<.1?PAL.cyan:'#ff2340',2);ctx.globalAlpha=1}},
  // the HUD lies for a moment
  hudLie(){return this.ep&&this.ep.k==='hud'}};
