'use strict';
// HOTLINE NC — holo-calls (a small live-video box in the corner + typewriter subtitles), story scenes, progress
const CALLERS={
  vex:{name:'VEX',col:'#ff2a6d'},
  ghost:{name:'VEX?',col:'#ff2a6d',pt:'vex',ghost:true},
  hale:{name:'DR. HALE',col:'#05d9e8'},
  you:{name:'YOU',col:'#ffe44d'},
  clerk:{name:'BOOKKEEPER',col:'#ff8a3d'},
  marlo:{name:'MARLO',col:'#b14aed'},
  ito:{name:'ITO',col:'#7dff6a'},
  antagonist:{name:'ANTAGONIST',col:'#ff2340'},
  vexdead:{name:'VEX',col:'#ff2a6d',pt:'vexdead',ghost:true},   // hallucination: Vex as she will look
  itoglitch:{name:'ITO',col:'#7dff6a',pt:'antagonist',ghost:true}, // hallucination: Ito wearing his face
};
// pre: apartment before the job · clear[floor]: call when that floor is cleared · enter[floor]: call when you reach it
// post: in the car afterwards · after: the story walk that follows (once) · psy: how bad the cyberpsychosis is on this job
const STORY={
  hotel:{psy:.25,after:'market',
    pre:[['vex',"Morning, sleepyhead. It's Vex. Got a delivery for you."],
      ['vex','Hotel Paradiso, east side. The Saito boys moved in on two floors. Just clean house.'],
      ['vex','Their bookkeeper is up in the penthouse. Knock him down and make him talk before you leave.'],
      ['you','Vex. Did you call me an hour ago too?'],
      ['vex',"...No? You okay? You sound like you're talking through static."],
      ['you',"I'm fine. Car's downstairs."]],
    talk:[['clerk',"Okay! Okay! Don't kill me, I just do the numbers!"],
      ['you','Who pays the Saito boys?'],
      ['clerk','Kessler money. All of it. But you do NOT want Kessler.'],
      ['clerk','Kessler means the Antagonist. Their security chief.'],
      ['you','Never heard of him.'],
      ['clerk','Nobody knows his real name. They say he walked out of a firefight with forty rounds in him and finished his coffee.'],
      ['clerk',"If he hears about tonight, you're already dead. You just don't know it yet."]],
    clear:{0:[['vex',"Lobby's quiet. Penthouse is next. They'll be waiting up there."]]},
    post:[['vex',"Saw the news feed. Paradiso's closed for renovation. Nice work."],
      ['you','There were more of them than you said. Some of them got back up.'],
      ['vex',"...Nobody gets back up from what you do, choom."],
      ['vex',"Go see Ito at the night market. She sells parts. And get your head checked while you're there."]]},
  club:{psy:.15,after:'vexbar',
    pre:[['vex',"Vex again. You taking Ito's pills?"],
      ['you','Every day. The room stays still now.'],
      ['vex','Good. Club Neon Vein. Their drones have been filming things they should not.'],
      ['vex','The owner, Marlo, keeps a VIP lounge upstairs. He owes Kessler. Make him talk.']],
    talk:[['marlo',"Wait wait wait! The drones were Kessler's idea, not mine!"],
      ['you','Tell me about the Antagonist.'],
      ['marlo',"...Don't say that name in here. Last guy who did, they found him in three different districts."],
      ['marlo','He was a soldier once. Then he kept swapping parts. Arms. Spine. Lungs. Heart.'],
      ['marlo','Corps rent him out like a tank. Whole gangs just vanish the night he shows up.'],
      ['marlo',"He doesn't sleep. He doesn't stop. He just... arrives."]],
    clear:{0:[['vex',"Dance floor's empty. VIP lounge is on the second floor."]]},
    post:[['vex','Somebody from Kessler Biotech called me today. They know your name now.'],
      ['vex',"Come to the Static Lounge. Back room. We need to talk, face to face."]]},
  lab:{psy:.9,after:'home',
    pre:[['hale',"You don't know me. Dr. Hale, Kessler Biotech. I was supposed to meet Vex."],
      ['hale',"I know what happened. I'm sorry. The board sent him. The Antagonist."],
      ['you',"I couldn't move. He hijacked my optics and made me watch."],
      ['you',"And I'm out of pills. They were in her bag."],
      ['hale','...Then listen carefully. Not everything you see in there will be real. Hack what you doubt.'],
      ['hale','Three floors. He will be at the top. End it.']],
    clear:{0:[['ghost',"Upstairs, sleepyhead. Don't keep the guests waiting."]],
      1:[['hale','Top floor. Whoever you just heard on this line, it was not me.']]},
    enter:{2:[['hale',"That's him. The Antagonist."],['hale','He went full borg. No organics left. Not one living cell.'],
      ['hale','Bullets bounce off that chrome. Get close, knock him down and finish him. Three times.'],
      ['ghost','Do it for me.']]},
    post:[['hale',"It's over. Kessler stock just dropped forty percent. Funny how that works."],
      ['ghost','That red deck you tore out of him? Keep it. Looks good on you.'],
      ['you','...Vex?'],
      ['hale',"Who are you talking to? There is nobody on this line but me."],
      ['hale','Go home. Sleep. Please.']]},
};

// ---------- progress ----------
const START_OWNED=['chrono','reflex','scythe','dermal','paraline'];
const PROG={unlocked:1,best:{},grade:{},deck:false,eddies:0,owned:START_OWNED.slice(),walks:{},blockers:false,mods:[],skills:[],
  load(){try{const s=JSON.parse(localStorage.getItem('hnc_progress'));if(s){this.unlocked=Math.max(1,Math.min(MISSIONS.length,s.unlocked|0));this.best=s.best||{};this.grade=s.grade||{};this.deck=!!s.deck;
    this.eddies=s.eddies|0;this.walks=s.walks||{};this.blockers=!!s.blockers;this.mods=Array.isArray(s.mods)?s.mods:[];this.skills=Array.isArray(s.skills)?s.skills:[];
    // saves from before the shop existed keep everything they already had
    this.owned=Array.isArray(s.owned)?s.owned:this.unlocked>1?Object.keys(IMPLANTS).filter(k=>!IMPLANTS[k].locked):START_OWNED.slice()}}catch(_){}},
  save(){try{localStorage.setItem('hnc_progress',JSON.stringify({unlocked:this.unlocked,best:this.best,grade:this.grade,deck:this.deck,eddies:this.eddies,owned:this.owned,walks:this.walks,blockers:this.blockers,mods:this.mods,skills:this.skills}))}catch(_){}},
  owns(id){const I=IMPLANTS[id];return I.locked?this.deck:this.owned.includes(id)},
  buy(id){const I=IMPLANTS[id];if(this.owns(id)||this.eddies<I.price)return false;this.eddies-=I.price;this.owned.push(id);this.save();return true},
  unlockDeck(){if(this.deck)return false;this.deck=true;this.save();return true},
  record(mi,total,grade){const id=MISSIONS[mi].id,R='FDCBAA+'.split('');
    if(total>(this.best[id]||0))this.best[id]=total;
    const old=this.grade[id],rk=g=>g==='A+'?6:'FDCBA'.indexOf(g);if(!old||rk(grade)>rk(old))this.grade[id]=grade;
    this.unlocked=Math.max(this.unlocked,Math.min(MISSIONS.length,mi+2));this.save()}};

// ---------- portraits (56x52, facing the camera) ----------
function portrait(who,mouth,blink){who=(CALLERS[who]&&CALLERS[who].pt)||who;const key='pt'+who+mouth+blink+(who==='you'?STYLE.jacket+STYLE.hair+STYLE.visor+STYLE.skin+STYLE.hairstyle+STYLE.eyes+STYLE.chrome+STYLE.ink:'');
  return spr(key,()=>{const c=mk(56,52),p=P(c);c.noOutline=true;
  const bg={vexscare:['#000000','#1a0204'],vexdead:['#1a0708','#230a0c'],ito:['#071a0c','#0c2412'],antagonist:['#14050a','#1e080e'],vex:['#1a0716','#230a1e'],hale:['#06161c','#0a2028'],you:['#0e0c14','#16121e'],clerk:['#141008','#1e180c'],marlo:['#160a1e','#22102c']}[who];
  p.rect(0,0,56,52,bg[0]);for(let y=0;y<52;y+=4)p.rect(0,y,56,1,bg[1]);
  if(who==='vex'||who==='vexdead'||who==='vexscare'){const dead=who!=='vex',scare=who==='vexscare',sk=scare?'#d8d0cc':dead?'#a8a0a4':'#c99273';
    p.ell(28,52,22,14,'#1b1622');p.ell(28,52,18,11,'#2a2232');p.rect(24,34,8,8,sk);if(dead){p.rect(24,36,8,2,'#5a0a14');p.dot(26,38,'#8a1020');p.dot(30,37,'#8a1020')}
    p.ell(28,24,13,15,'#141018');p.ell(28,25,9.5,11,sk);
    p.rect(19,18,19,6,'#0b0810');p.rect(20,20,17,2,dead?'#2a1018':blink?'#5a1030':PAL.pink);if(!dead)p.dot(23,20,'#ffd0e0');
    if(dead){p.line(22,24,20,30,'#7a0a18');p.line(34,22,36,29,'#7a0a18');p.dot(28,17,'#7a0a18')}
    p.rect(20,28,17,9,'#22202a');p.rect(20,28,17,1,'#3a3644');
    const bars=[[1,1,1],[1,3,1],[2,4,2]][mouth];for(let i=0;i<5;i++){const h=bars[i%3];p.rect(22+i*3,32-h,2,h*2,PAL.pink)}
    p.rect(15,30,3,6,PAL.steel[3]);p.dot(16,31,PAL.cyan);
    if(scare){ // the visor is gone: empty sockets, the mask torn open, a mouth that is too wide
      p.rect(19,17,19,8,sk);p.ell(23,21,3.6,3,'#000');p.ell(33,21,3.6,3,'#000');p.dot(23,21,'#ff2340');p.dot(33,21,'#ff2340');
      p.line(22,24,21,36,'#7a0a18');p.line(34,24,35,34,'#7a0a18');p.line(23,24,23,30,'#a01020');
      p.rect(20,28,17,10,sk);p.ell(28,34,7,6,'#000');p.ell(28,35,5,4,'#2a0006');for(let i=0;i<5;i++)p.dot(23+i*2+1,29,'#e8e0d8');
      p.line(17,12,24,17,'#000');p.line(39,12,32,17,'#000')}
  }else if(who==='hale'){
    p.ell(28,52,22,14,'#d8dde4');p.ell(28,52,10,12,'#2a3a4a');p.line(28,40,28,52,'#9aa4b0');p.rect(24,34,8,8,'#d9a888');
    p.ell(28,24,10.5,12.5,'#d9a888');p.ell(28,15,11.5,7,'#8e939c');p.rect(17,15,4,10,'#8e939c');p.rect(35,15,4,8,'#8e939c');
    for(const x of[22,34]){p.rect(x-4,21,8,5,'#0b2a33');p.rect(x-4,21,8,1,PAL.cyan);if(!blink)p.dot(x,23,'#e8ffff')}
    p.line(25,23,31,23,PAL.cyan);p.rect(25,31,7,1,'#7a4a3a');if(mouth)p.rect(26,32,5,mouth,'#3a1a1a');p.dot(38,30,PAL.lime);
  }else if(who==='you'){
    const S=STYLE,sk=S.skin,hr=S.hair,hs=S.hairstyle,V=blink?shade(S.visor,-.5):S.visor;
    p.ell(28,52,22,14,shade(S.jacket,-.3));p.ell(28,52,18,11,S.jacket);p.rect(24,34,8,8,shade(sk,-.12));
    if(hs==='hood'){p.ell(28,23,13,15,hr)}
    if(hs==='long'){p.rect(16,16,6,22,hr);p.rect(34,16,6,22,hr)}
    p.ell(28,26,9,10,sk);
    if(hs==='hood')p.rect(18,12,20,8,hr);
    else if(hs==='buzz'){p.ell(28,18,9.5,5,hr);p.rect(19,18,18,2,shade(hr,.1))}
    else if(hs==='mohawk'){p.rect(25,5,6,14,hr);p.rect(26,3,4,3,shade(hr,.25));p.dot(21,19,shade(sk,-.2));p.dot(35,19,shade(sk,-.2))}
    else if(hs==='long'){p.ell(28,17,11,6,hr);p.rect(18,17,4,6,hr)}
    else if(hs==='undercut'){p.ell(31,15,10,6,hr);p.rect(33,15,6,8,hr);for(let y=18;y<24;y+=2)p.dot(19,y,shade(sk,-.25))}
    else if(hs==='bald'){p.dot(24,17,shade(sk,.3));p.dot(25,17,shade(sk,.3))}
    if(S.eyes==='visor'){p.rect(18,21,20,5,'#0b0810');p.rect(19,22,18,2,V);p.dot(22,22,'#ffffff')}
    else if(S.eyes==='optics'){for(const x of[23,33]){p.ell(x,23,3,2.4,'#0b0810');p.ell(x,23,1.6,1.3,V);if(!blink)p.dot(x,22,'#ffffff')}}
    else if(S.eyes==='monocle'){p.ell(23,23,2,blink?.5:1.4,'#1a1210');p.ell(33,23,4,4,'#2a2f3a');p.ell(33,23,2.4,2.4,V);p.dot(34,22,'#ffffff');p.line(37,25,40,31,PAL.steel[2])}
    else if(S.eyes==='shades'){p.rect(18,21,9,4,'#050505');p.rect(29,21,9,4,'#050505');p.line(27,22,29,22,'#333');p.dot(20,22,V);p.dot(31,22,V)}
    if(S.chrome==='jaw'){p.rect(21,30,14,5,PAL.steel[2]);p.rect(21,30,14,1,PAL.steel[1]);p.dot(22,32,'#1a1d24');p.dot(33,32,'#1a1d24')}
    else if(S.chrome==='cheek'){p.line(18,26,22,30,PAL.steel[1]);p.line(38,26,34,30,PAL.steel[1]);p.dot(20,28,PAL.cyan);p.dot(36,28,PAL.cyan)}
    else if(S.chrome==='port'){p.rect(25,13,6,3,PAL.steel[3]);p.rect(26,14,4,1,'#111');p.dot(30,13,PAL.cyan)}
    if(S.ink==='barcode'){for(let i=0;i<7;i++)if(i%3!==1)p.rect(25+i,36,1,4,'#1a1a22')}
    else if(S.ink==='neon'){p.line(19,26,21,32,PAL.pink);p.line(37,26,35,32,PAL.cyan);p.dot(28,37,PAL.pink)}
    p.rect(25,31,7,1,S.chrome==='jaw'?'#1a1d24':'#7a4a3a');if(mouth)p.rect(26,32,5,mouth,S.chrome==='jaw'?'#0b0810':'#3a1a1a');
  }else if(who==='clerk'){ // Saito bookkeeper: slick hair, round glasses, sweating
    p.ell(28,52,22,14,'#1d2438');p.rect(24,40,8,12,'#e8e0d0');p.line(28,41,28,52,PAL.red,2);p.rect(24,34,8,8,'#d8b090');
    p.ell(28,25,10,12,'#d8b090');p.ell(28,15,11,6,'#0e0c10');p.rect(18,14,3,8,'#0e0c10');
    for(const x of[23,33]){p.ell(x,23,3.5,3,'#1a1a1a');p.ell(x,23,2.5,2,blink?'#8a7060':'#e8f0ff');if(!blink)p.dot(x,23,'#111')}p.line(26,23,30,23,'#1a1a1a');
    p.rect(24,31,9,1,'#6a3a2a');if(mouth)p.rect(25,32,7,mouth+1,'#2a0a0a');
    const sw=Math.floor(Date.now()/400)%2;p.dot(38,18+sw,'#bfe8ff');p.dot(17,24-sw,'#bfe8ff');
  }else if(who==='ito'){ // ripperdoc: lab coat, shaved side, green optic over one eye
    p.ell(28,52,22,14,'#d8dde4');p.ell(28,52,8,11,'#2a3a4a');p.rect(24,34,8,8,'#b98763');
    p.ell(28,25,10,12,'#b98763');p.ell(30,14,10,6,'#3a2a20');p.rect(18,13,5,6,'#5a4a40');
    p.ell(22,23,3,2.5,blink?'#6a4a3a':'#1a1210');p.rect(31,20,8,6,'#0a2a12');p.rect(31,20,8,1,PAL.lime||'#7dff6a');if(!blink)p.dot(35,23,'#7dff6a');
    p.rect(24,31,9,1,'#6a3a2a');if(mouth)p.rect(25,32,7,mouth,'#2a0a0a');p.line(36,30,42,40,'#9aa4b0');
  }else if(who==='antagonist'){ // full borg: matte carbon helmet, red seams, a visor slit, a grille that glows when he speaks
    const K='#08090c',B='#14161c',B2='#1f222b',E='#3d4250',Rd=PAL.red;
    p.ell(28,52,27,16,K);p.ell(28,52,24,13,B);p.line(6,46,18,40,Rd);p.line(50,46,38,40,Rd);p.rect(10,44,6,2,E);p.rect(40,44,6,2,E);
    for(const x of[22,26,30,34]){p.rect(x-1,33,3,9,K);p.rect(x,34,1,7,E)}
    p.ell(28,22,11,16,K);p.ell(28,22,10,15,B);p.ell(28,24,8,12,B2);
    p.line(28,7,28,17,Rd);p.dot(28,7,'#ff8090');p.line(20,26,23,34,Rd);p.line(36,26,33,34,Rd);
    p.rect(17,19,22,5,'#000');p.rect(18,21,20,1,blink?'#5a0a14':Rd);if(!blink){p.dot(24,21,'#ff8090');p.dot(32,21,'#ff8090')}
    p.rect(22,28,12,5,mouth?['#2a0a10','#7a0a18','#c01028'][mouth]:'#0b0b10');for(let x=22;x<34;x+=2)p.rect(x,28,1,5,K);
    p.dot(14,16,E);p.dot(42,16,E);p.line(15,12,19,15,E);p.line(41,12,37,15,E);
  }else if(who==='marlo'){ // club owner: pink mohawk, shades, gold chain
    p.ell(28,52,22,14,'#3a1450');p.ell(28,52,9,12,'#1a1020');p.rect(24,34,8,8,'#b07a58');
    p.ell(28,25,10,12,'#b07a58');p.rect(25,6,6,12,PAL.pink);p.rect(26,4,4,3,'#ff8ac0');
    p.rect(18,20,20,5,'#0a0a0a');p.rect(18,20,20,1,PAL.pink);if(!blink){p.dot(21,22,'#444');p.dot(33,22,'#444')}
    p.rect(24,31,9,1,'#5a2a1a');if(mouth)p.rect(25,32,7,mouth,'#2a0a0a');
    for(let i=0;i<9;i++)p.dot(22+i,43+Math.round(Math.sin(i*.5)*2),PAL.yellow);
  }
  return c})}

// ---------- the call box ----------
const CALL={cur:null,
  start(lines,o={}){this.cur={lines,i:0,ch:0,t:0,lt:0,open:0,hold:0,close:0,block:!!o.block,onEnd:o.onEnd,ringT:o.noRing?0:o.block?.9:.6};if(!o.noRing)SFX.play('ring');this.lineFx()},
  // a line can carry effects: {dread:1} red frame, heartbeat, the music drops out · {zoom:1} slow push-in on the face
  // · {scare:s} after s seconds a jump frame, then everything is wrong
  lineFx(){const c=this.cur,o=c&&c.lines[c.i][2];c.lt=0;c.zoomT=undefined;c.pend=null;if(!o)return;
    if(o.dread){c.red=true;c.hb=.3;SFX.musCut(8);SFX.play('drone')}if(o.zoom)c.zoomT=0;if(o.scare)c.pend=o.scare},
  doScare(){const c=this.cur;c.pend=null;SCARE.go('vexscare');c.wrong=true;c.red=true;c.zoomT=undefined},
  update(dt){const c=this.cur;if(!c)return;c.t+=dt;c.lt+=dt;if(c.zoomT!==undefined)c.zoomT+=dt;
    if(c.pend&&c.lt>=c.pend)this.doScare();if(c.red){c.hb-=dt;if(c.hb<=0){c.hb=.95;SFX.play('heartbeat')}}
    if(c.ringT>0){c.ringT-=dt;return}
    c.open=Math.min(1,c.open+dt*5);
    if(c.close>0){c.close-=dt;if(c.close<=0){const f=c.onEnd;this.cur=null;if(f)f()}return}
    const txt=c.lines[c.i][1];
    if(c.ch<txt.length){const a=Math.floor(c.ch);c.ch=Math.min(txt.length,c.ch+dt*40);const b=Math.floor(c.ch);
      if(b!==a&&b%2===0&&txt[b-1]!==' ')SFX.play('beep')}
    else{c.hold+=dt;if(!c.block&&c.hold>1.4+txt.length*.025)this.next()}},
  tap(){const c=this.cur;if(!c||c.ringT>0||c.close>0)return;if(c.ch<c.lines[c.i][1].length){c.ch=1e9;return}SFX.play('click');this.next()},
  next(){const c=this.cur;if(c.i+1>=c.lines.length){c.close=.25;return}c.i++;c.ch=0;c.hold=0;this.lineFx()},
  skip(){const c=this.cur;if(!c)return;c.ringT=0;c.ch=1e9;c.i=c.lines.length-1;c.close=.2},
  draw(ctx,x,y){const c=this.cur;if(!c)return;
    if(c.ringT>0){const on=Math.sin(c.t*18)>0;ctx.fillStyle='rgba(7,4,13,.9)';ctx.fillRect(x,y,64,13);
      ctx.fillStyle=on?PAL.yellow:'#6b5a8a';ctx.fillRect(x,y,64,1);ctx.fillRect(x,y+12,64,1);
      drawText(ctx,'INCOMING',x+32,y+4,on?PAL.yellow:'#ffffff',1);return}
    const [who,txt]=c.lines[c.i],C=CALLERS[who],col=c.red?PAL.red:C.col,k=c.close>0?c.close/.25:c.open,h=Math.max(2,Math.round(72*k)),cy=y+Math.round((72-h)/2);
    const speaking=c.ch<txt.length,mouth=speaking?[0,1,2,1][Math.floor(c.t*12)%4]:0,blink=(c.t%3.1)<.12?1:0;
    // frame with stepped corners
    ctx.fillStyle='rgba(7,4,13,.92)';ctx.fillRect(x+1,cy,62,h);ctx.fillRect(x,cy+1,64,h-2);
    // after the scare Vex is wrong: her eyes stay shut while she talks, and for a frame now and then she is the other one
    const pw=c.wrong&&who==='vex'&&(c.t%2.3)<.09?'vexdead':who,bl=c.wrong&&who==='vex'?1:blink;
    if(h>20){const img=portrait(pw,mouth,bl),gl=k<1||Math.random()<(C.ghost||c.wrong?.45:.03);
      if(c.zoomT!==undefined){const s=1+Math.min(.8,c.zoomT*.14),dw=56*s,dh=52*s;ctx.save();ctx.beginPath();ctx.rect(x+4,y+4,56,52);ctx.clip();
        ctx.drawImage(img,Math.round(x+32-dw/2+(gl?rnd(-2,2):0)),Math.round(y+4+22-dh*22/52),Math.round(dw),Math.round(dh));ctx.restore()}
      else for(let r=0;r<52;r+=4){const off=gl?Math.round(rnd(-4,4)):0;ctx.drawImage(img,0,r,56,4,x+4+off,y+4+r,56,4)}
      if(c.red){ctx.fillStyle='rgba(255,20,40,.14)';ctx.fillRect(x+4,y+4,56,52)}
      if(((C.pt||who)==='antagonist')&&!blink){const sx=Math.round(19+(Math.sin(c.t*3)+1)/2*17);ctx.fillStyle='#ffe0e6';ctx.fillRect(x+4+sx,y+4+21,2,1)}
      ctx.fillStyle='rgba(0,0,0,.22)';for(let r=0;r<52;r+=2)ctx.fillRect(x+4,y+4+r,56,1);
      ctx.fillStyle=C.col;ctx.globalAlpha=.08;ctx.fillRect(x+4,y+4,56,52);ctx.globalAlpha=1;
      drawText(ctx,C.name,x+4,y+60,col,1,'l');
      ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(x+39,y+5,20,7);if(Math.sin(c.t*6)>-.3){ctx.fillStyle=PAL.red;ctx.fillRect(x+40,y+7,3,3)}drawText(ctx,'LIVE',x+45,y+6,'#ffffff',1,'l')}
    ctx.fillStyle=col;ctx.fillRect(x+2,cy,60,1);ctx.fillRect(x+2,cy+h-1,60,1);ctx.fillRect(x,cy+2,1,h-4);ctx.fillRect(x+63,cy+2,1,h-4);
    ctx.fillRect(x+1,cy+1,1,1);ctx.fillRect(x+62,cy+1,1,1);ctx.fillRect(x+1,cy+h-2,1,1);ctx.fillRect(x+62,cy+h-2,1,1);
    if(k<1)return;
    // subtitles
    const sx=x+68,sw=Math.min(W-sx-4,200),maxc=Math.floor((sw-8)/4),lines=wrapText(txt.toUpperCase(),maxc);
    const bh=lines.length*7+9;ctx.fillStyle='rgba(7,4,13,.88)';ctx.fillRect(sx,y,sw,bh);ctx.fillStyle=col;ctx.fillRect(sx,y,2,bh);
    let left=Math.floor(Math.min(c.ch,txt.length));
    lines.forEach((ln,i)=>{if(left<=0)return;let tx=ln.slice(0,left);if(c.wrong)tx=tx.replace(/[A-Z]/g,ch=>Math.random()<.05?pick(['#','%','?','/','X']):ch);
      drawText(ctx,tx,sx+6,y+5+i*7,c.wrong&&Math.random()<.1?PAL.red:'#ffffff',1,'l');left-=ln.length+1});
    if(!speaking&&c.block&&Math.sin(c.t*8)>0)drawText(ctx,'>',sx+sw-6,y+bh-7,PAL.yellow,1)}};
// a jump frame: her face, full screen, torn into scanlines, for a quarter of a second
const SCARE={t:0,who:'vexscare',
  go(who,dur=.3){this.t=dur;this.who=who||'vexscare';SFX.play('scare');SFX.musGlitch();G.flash=.5;G.flashCol='#ffffff';G.shake+=10;G.glitch=.9;
    if(navigator.vibrate)try{navigator.vibrate([60,40,140])}catch(_){}},
  draw(ctx){if(this.t<=0)return;this.t-=1/60;const img=portrait(this.who,2,0),s=Math.ceil(H/52*1.2),w=56*s,h=52*s;
    ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
    for(let r=0;r<52;r+=2){const off=Math.round(rnd(-12,12));ctx.drawImage(img,0,r,56,2,Math.round(W/2-w/2+off),Math.round(H/2-h/2+r*s),w,2*s)}
    ctx.globalCompositeOperation='multiply';ctx.fillStyle='#ff5060';ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='rgba(0,0,0,.4)';for(let y=0;y<H;y+=3)ctx.fillRect(0,y,W,1)}};
function wrapText(t,n){const out=[];let cur='';for(const w of t.split(' ')){if(cur&&(cur+' '+w).length>n){out.push(cur);cur=w}else cur=cur?cur+' '+w:w}if(cur)out.push(cur);return out}

// ---------- scenes: apartment before, car after ----------
const SCENE={kind:null,t:0,
  play(kind,lines,onEnd){this.kind=kind;this.t=0;G.state='scene';UI.hud(false);UI.show('scene');
    if(!lines||!lines.length){this.end(onEnd);return}
    CALL.start(lines,{block:true,onEnd:()=>this.end(onEnd)})},
  end(fn){this.kind=null;CALL.cur=null;if(fn)fn()},
  update(dt){this.t+=dt;CALL.update(dt);if(IN.take('imp')||IN.take('exe'))CALL.tap()},
  draw(){if(this.kind==='car')drawCarScene(this.t);else drawApartment(this.t);
    CALL.draw(ctx,6,6);SCARE.draw(ctx);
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
// ---------- interrogation: knock the informant down, then EXECUTE/ATTACK on him starts the talk ----------
function interrogate(e){const S=STORY[curMission().id],lines=S&&S.talk||[['you','Talk.']],p=G.player;
  p.a=Math.atan2(e.y-p.y,e.x-p.x);e.execd=true;endScan();IN.reset();G.state='talk';UI.hud(false);UI.show('scene');SFX.play('punch');
  CALL.start(lines,{block:true,noRing:true,onEnd:()=>{
    e.talked=true;e.dead=true;e.state='dead';const b=GORE.body(e.x,e.y,0,0,e.downA,corpseSprite('informant','whole',2),false);b.noPool=true;b.noticed=true;
    G.state='play';UI.show(null);UI.hud(true);UI.msg('HE PASSED OUT · INTEL GAINED',1.6);G.score+=1000;
    G.popups.push({x:e.x,y:e.y-14,text:'INTEL +1000',t:1.4,col:PAL.yellow})}})}

// ---------- character & car style (garage) ----------
const STYLE_OPTS={jacket:['#4a4650','#7a1a2a','#1d3a5a','#2a4a2a','#d8d0c0','#5a2a6a'],pants:['#1c1b21','#2a2a3a','#3a2418','#4a1030'],
  hair:['#16141a','#d8d0c0','#ff2a6d','#05d9e8','#6a3a1a'],visor:['#8d96a3','#ff2340','#05d9e8','#ffe44d','#7dff6a'],
  skin:['#e0b08f','#c8946f','#a8714b','#7a4a2e','#4e2f1e','#d8c8c0'],
  hairstyle:['hood','buzz','mohawk','long','undercut','bald'],eyes:['visor','optics','monocle','shades'],chrome:['none','jaw','cheek','port'],ink:['none','barcode','neon'],
  paint:['#2d1150','#7a0a1a','#0b3a4a','#1a1a1a','#c8cdd4','#a8820a'],neon:['#ff2a6d','#05d9e8','#7dff6a','#ffe44d','#b14aed']};
const STYLE_LABELS={hood:'HOOD',buzz:'BUZZ',mohawk:'MOHAWK',long:'LONG',undercut:'UNDERCUT',bald:'BALD',visor:'VISOR',optics:'OPTICS',monocle:'MONOCLE',shades:'SHADES',
  none:'NONE',jaw:'JAW PLATE',cheek:'CHEEK LINES',port:'NEURAL PORT',barcode:'BARCODE',neon:'NEON INK'};
const STYLE={jacket:'#4a4650',pants:'#1c1b21',hair:'#16141a',visor:'#8d96a3',skin:'#e0b08f',hairstyle:'hood',eyes:'visor',chrome:'none',ink:'none',car:'coupe',paint:'#2d1150',neon:'#ff2a6d',
  load(){try{const s=JSON.parse(localStorage.getItem('hnc_style'));if(s){for(const k in STYLE_OPTS)if(STYLE_OPTS[k].includes(s[k]))this[k]=s[k];if(CAR_MODELS[s.car])this.car=s.car}}catch(_){}this.apply()},
  save(){const o={car:this.car};for(const k in STYLE_OPTS)o[k]=this[k];try{localStorage.setItem('hnc_style',JSON.stringify(o))}catch(_){}},
  apply(){const C=CHAR.player;C.body=this.jacket;C.bodyD=shade(this.jacket,-.4);C.pants=this.pants;C.skin=this.skin;C.visor=this.visor;
    const bare=this.hairstyle==='bald'||this.hairstyle==='mohawk';C.head=bare?this.skin:this.hair;C.mohawk=this.hairstyle==='mohawk'?this.hair:null;
    for(const k in SPR)if(/^(cplayer|kplayer)/.test(k))delete SPR[k]}};

// in-game call triggers
function storyCall(kind,fi){const S=STORY[curMission().id];if(!S||G.noStory)return;const L=S[kind]&&S[kind][fi];if(L&&!G.called[kind+fi]){G.called[kind+fi]=true;CALL.start(L)}}
