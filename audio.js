'use strict';
// HOTLINE NC — all sound generated in code (Web Audio). Starts after the first tap (iOS unlock).
// Music: four procedural darksynth tracks (menu · fight · clear · boss) picked by the director in game.js,
// switched on the beat with a short dip. Cyberpsychosis bends the music: detune wobble, tape stops, stutters.
const SFX=(()=>{
  let ctx=null,master,fx,mus,musG,musF,bassB,echoIn,dly,NB=null,muted=false,musOn=false,nextT=0,step=0,timer=null;
  let cur='menu',want='menu',forced=null,psyL=0,glitchT=0,stut=0,bend=null,chronoOn=false,muff=16000,lpNow=16000,cutT=0;
  const MUS_GAIN=.34;
  const R=(a,b)=>a+Math.random()*(b-a);
  function noiseBuf(sec){const b=ctx.createBuffer(1,Math.round(ctx.sampleRate*sec),ctx.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b}
  function distCurve(k){const n=1024,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=(1+k)*x/(1+k*Math.abs(x))}return c}
  // the whole graph, built on any context (the live one, or an offline one for rendering a track to a file)
  function graph(c){ctx=c;
    master=c.createGain();master.gain.value=muted?0:.8;master.connect(c.destination);
    fx=c.createGain();fx.gain.value=.9;fx.connect(master);
    musF=c.createBiquadFilter();musF.type='lowpass';musF.frequency.value=16000;musF.connect(master);
    musG=c.createBiquadFilter();musG.type='lowpass';musG.frequency.value=16000;musG.Q.value=4;musG.connect(musF);
    mus=c.createGain();mus.gain.value=MUS_GAIN;mus.connect(musG);
    bassB=c.createWaveShaper();bassB.curve=distCurve(7);bassB.oversample='2x';const bg=c.createGain();bg.gain.value=.5;bassB.connect(bg);bg.connect(mus);
    echoIn=c.createGain();echoIn.connect(mus);dly=c.createDelay(1.5);dly.delayTime.value=.33;
    const fb=c.createGain(),ef=c.createBiquadFilter();fb.gain.value=.42;ef.type='lowpass';ef.frequency.value=2400;
    echoIn.connect(dly);dly.connect(ef);ef.connect(fb);fb.connect(dly);ef.connect(mus);
    NB=noiseBuf(1.5)}
  function init(){
    if(ctx){if(ctx.state!=='running')ctx.resume();return}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    graph(new AC());
    const s=ctx.createBufferSource();s.buffer=ctx.createBuffer(1,1,22050);s.connect(master);s.start(0);
    if(ctx.state!=='running')ctx.resume();
  }
  const env=(g,t,peak,dur)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur)};
  function noise(t,dur,freq,q,peak,type='bandpass',bus){
    const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
    s.buffer=NB;f.type=type;f.frequency.value=freq;f.Q.value=q;env(g,t,peak,dur);
    s.connect(f);f.connect(g);g.connect(bus||fx);s.start(t,Math.random()*.5);s.stop(t+dur+.05)}
  function tone(t,freq,dur,peak,type='sine',to,bus,cut){
    const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);
    if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);env(g,t,peak,dur);
    if(cut){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=cut;o.connect(f);f.connect(g)}else o.connect(g);
    g.connect(bus||fx);o.start(t);o.stop(t+dur+.05)}
  const S={
    swing:t=>noise(t,.12,1600,1.1,.28),
    slice:t=>{noise(t,.16,4200,.9,.35,'highpass');tone(t,1500,.1,.06,'triangle',500)},
    punch:t=>{tone(t,130,.12,.7,'sine',50);noise(t,.07,700,1,.5,'lowpass')},
    crunch:t=>{noise(t,.22,380,1,.9,'lowpass');tone(t,85,.16,.6,'square',38);noise(t+.03,.1,1500,2,.35)},
    splat:t=>{noise(t,.28,520,.8,.55,'lowpass');noise(t+.02,.18,180,1,.6,'lowpass')},
    pistol:t=>{noise(t,.12,2600,.6,.7);tone(t,190,.12,.55,'square',60);noise(t,.3,500,.5,.3,'lowpass')},
    shotgun:t=>{noise(t,.45,900,.4,1,'lowpass');tone(t,90,.32,.8,'sawtooth',32);noise(t,.08,3500,.5,.6)},
    smg:t=>{noise(t,.07,2200,.7,.45);tone(t,160,.07,.35,'square',70)},
    eshot:t=>{noise(t,.12,1900,.6,.5);tone(t,150,.12,.4,'square',55)},
    door:t=>{tone(t,140,.18,.35,'square',70);noise(t,.14,700,1.5,.35)},
    doorhit:t=>{tone(t,90,.25,.8,'square',40);noise(t,.2,500,1,.7,'lowpass')},
    glass:t=>{for(let i=0;i<7;i++)tone(t+i*.02,2000+Math.random()*3500,.16,.07,'triangle');noise(t,.35,6000,.7,.45,'highpass')},
    pickup:t=>{tone(t,660,.06,.15,'square');tone(t+.05,990,.08,.12,'square')},
    throw:t=>noise(t,.16,1200,1,.25),
    empty:t=>{noise(t,.03,3000,4,.3);tone(t,1800,.02,.08,'square')},
    chrono:t=>{tone(t,900,.7,.3,'sawtooth',90,null,3000);noise(t,.5,1200,.5,.3);tone(t,60,.8,.5,'sine',30)},
    chronoEnd:t=>tone(t,110,.35,.22,'sawtooth',700,null,2500),
    dash:t=>{noise(t,.2,2600,.7,.4,'highpass');tone(t,300,.15,.2,'sine',900)},
    plate:t=>{tone(t,2400,.3,.22,'triangle',1700);noise(t,.08,5000,2,.45)},
    clank:t=>{tone(t,1500,.15,.25,'square',1100);noise(t,.05,4000,3,.4)},
    death:t=>{tone(t,220,.9,.5,'sawtooth',38,null,1800);noise(t,.6,300,.5,.6,'lowpass')},
    bite:t=>{noise(t,.1,1500,2,.45);tone(t,300,.12,.25,'sawtooth',140)},
    combo:t=>tone(t,1250,.08,.1,'square',1600),
    clear:t=>{[523,659,784,1047].forEach((f,i)=>tone(t+i*.09,f,.25,.15,'square',null,null,4000))},
    click:t=>tone(t,1000,.04,.1,'square'),
    select:t=>{tone(t,660,.05,.12,'square');tone(t+.05,1320,.07,.1,'square')},
    deny:t=>tone(t,180,.18,.18,'square',120),
    alert:t=>tone(t,880,.08,.08,'square',1200),
    whisper:t=>{noise(t,.09,1800,.8,.35,'lowpass');tone(t,220,.05,.12,'sine',90)},
    snap:t=>{noise(t,.05,2500,3,.5);tone(t,240,.06,.3,'square',90)},
    bark:t=>{tone(t,420,.09,.35,'sawtooth',260,null,2200);tone(t+.13,450,.09,.32,'sawtooth',280,null,2200)},
    zap:t=>{noise(t,.35,3000,1.5,.5);tone(t,90,.35,.3,'sawtooth',40,null,1800);tone(t+.05,1800,.12,.12,'square',400)},
    beep:t=>tone(t,1400+Math.random()*300,.025,.05,'square'),
    ring:t=>{for(let i=0;i<6;i++)tone(t+i*.06,i%2?1300:1050,.05,.12,'square')},
    // horror: a burst of static over a detuned cluster · a heartbeat · a low drone that swells
    scare:t=>{noise(t,.7,2400,.3,1,'bandpass');noise(t,.5,7000,.5,.6,'highpass');for(const f of[311,329,349,370,392])tone(t,f,.8,.12,'sawtooth',f*.7,null,5000);tone(t,55,1,.7,'sine',30)},
    heartbeat:t=>{tone(t,70,.14,.8,'sine',40);tone(t+.22,62,.16,.6,'sine',36)},
    drone:t=>{for(const f of[41,43.6,61.7]){const o=ctx.createOscillator(),g=ctx.createGain(),q=ctx.createBiquadFilter();o.type='sawtooth';o.frequency.value=f;q.type='lowpass';q.frequency.value=300;
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.18,t+1.2);g.gain.exponentialRampToValueAtTime(.0001,t+2.6);o.connect(q);q.connect(g);g.connect(fx);o.start(t);o.stop(t+2.7)}},
  };
  function play(n){if(!ctx||muted||ctx.state!=='running')return;const f=S[n];if(f)try{f(ctx.currentTime)}catch(_){}}

  // ---------- music voices ----------
  const mtof=m=>440*Math.pow(2,(m-69)/12);
  // a musical note: psychosis wobbles its pitch; a tape stop drags everything in the window down an octave
  function nt(t,f,dur,peak,type,cut,bus,att=.004,to,q=0){
    const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
    if(psyL>0){const w=psyL*45;o.detune.setValueAtTime(R(-w,w),t);if(psyL>.25)o.detune.linearRampToValueAtTime(R(-w,w)*2.2,t+dur)}
    if(bend&&t>=bend.t0&&t<bend.t1){const L=bend.t1-bend.t0,k=(t-bend.t0)/L,k2=Math.min(1,k+dur/L);o.detune.setValueAtTime(-1200*k*k,t);o.detune.linearRampToValueAtTime(-1200*k2*k2,t+dur)}
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+att);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    if(cut){const fl=ctx.createBiquadFilter();fl.type='lowpass';fl.frequency.value=cut;fl.Q.value=q;o.connect(fl);fl.connect(g)}else o.connect(g);
    g.connect(bus||mus);o.start(t);o.stop(t+dur+.05)}
  const kick=(t,p=1)=>{tone(t,155,.3,.95*p,'sine',42,mus);noise(t,.014,3500,1,.22*p,'highpass',mus)};
  const snare=(t,p=1)=>{noise(t,.2,1900,.6,.5*p,'bandpass',mus);tone(t,205,.1,.22*p,'triangle',130,mus);noise(t,.11,6500,.8,.26*p,'highpass',mus)};
  const hat=(t,p=1,open)=>{if(psyL>.3&&Math.random()<psyL*.6){noise(t,.05,R(400,1600),6,.12*p,'bandpass',mus);return}noise(t,open?.2:.035,9000,1,.1*p,'highpass',mus)};
  const bass=(t,m,dur,p=1,cut=650)=>nt(t,mtof(m),dur,.3*p,'sawtooth',cut,bassB,.004,null,3);
  const chord=(r,q)=>q==='M'?[r,r+4,r+7]:[r,r+3,r+7];
  function pad(t,r,q,dur,p,cut,att){for(const n of chord(r,q)){nt(t,mtof(n),dur,p,'sawtooth',cut,mus,att);nt(t,mtof(n)*1.004,dur,p*.7,'sawtooth',cut,mus,att)}}
  const _=null;
  // ---------- tracks ----------
  // fight: F# phrygian, 126 BPM, rolling distorted 16ths, four on the floor, call-and-response saw lead
  const F_ROOTS=[42,42,43,42,38,37,42,43],F_Q=['m','m','M','m','M','M','m','M'];
  const F_LEAD=[0,_,_,3,_,_,7,_,8,_,7,_,3,_,1,_, 0,_,_,_,_,_,_,_,-2,_,0,_,1,_,_,_];
  const F_BASS=[0,0,12,0,0,0,12,0,0,0,12,0,0,12,0,12];
  // boss: E locrian, 140 BPM, double kicks, semitone bass, alarm stabs, a siren that never stops
  const B_ROOTS=[40,41,40,46],B_BASS=[0,0,12,0,0,0,1,0,0,0,12,0,6,0,1,0];
  // menu: A minor, 92 BPM, slow pads, sub, an arpeggio in the echo
  const M_ROOTS=[45,41,38,40],M_Q=['m','M','m','M'],M_ARP=[0,1,2,1,0,2,1,2];
  function leadNotes(seq,s,base){const st=s%32,n=seq[st];if(n===null)return null;let len=1;while(st+len<32&&seq[st+len]===null&&len<6)len++;return{m:base+n,len}}
  const TRACKS={
    fight:{bpm:126,bars:8,vol:1,step(s,t,S16){const bar=Math.floor(s/16),st=s%16,r=F_ROOTS[bar];
      if(st%4===0)kick(t);
      if(st===4||st===12)snare(t);
      if(bar===7&&st>=12)snare(t,.45+(st-12)*.15);
      hat(t,st%2?.6:1,st===14);
      bass(t,r+F_BASS[st],S16*.85,st%4===0?.45:1,520+(st%4)*160);
      if(st===0)pad(t,r+24,F_Q[bar],S16*16,.012,1300,.25);
      if(bar%4>=2){const L=leadNotes(F_LEAD,s,66+(bar>=6?12:0));
        if(L){const d=S16*L.len*.95;nt(t,mtof(L.m),d,.06,'sawtooth',3200,echoIn);nt(t,mtof(L.m)*1.007,d,.04,'square',2200,mus)}}}},
    boss:{bpm:140,bars:4,vol:.9,step(s,t,S16){const bar=Math.floor(s/16),st=s%16,r=B_ROOTS[bar];
      if(st%4===0||st===3||st===11)kick(t,st%4?.65:1);
      if(st===4||st===12)snare(t,1.1);
      if(bar===3&&st>=8)snare(t,.3+(st-8)*.1);
      hat(t,st%2?.5:.9,st%4===2);
      bass(t,r+B_BASS[st],S16*.8,st%4===0?.5:1.05,700);
      if(st===0||st===10){nt(t,mtof(r+24),S16*1.5,.05,'square',3000);nt(t,mtof(r+30),S16*1.5,.045,'square',3000)}
      if(st===0)nt(t,mtof(r+38),S16*16,.022,'sawtooth',2500,mus,.05,mtof(r+33))}},
    clear:{bpm:126,bars:8,vol:1.7,step(s,t,S16){const bar=Math.floor(s/16),st=s%16,r=F_ROOTS[bar];
      if(st===0||st===3)tone(t,70,.18,st?.3:.4,'sine',40,mus);
      if(st===0){nt(t,mtof(r),S16*16,.18,'sine',300);bass(t,r,S16*15,.25,240);pad(t,r+24,F_Q[bar],S16*17,.016,800,.8)}
      if(bar%2===0&&(st===0||st===3||st===6||st===10)){const c=chord(r+36,F_Q[bar]);nt(t,mtof(c[[0,2,1,2][[0,3,6,10].indexOf(st)]]),S16*2,.04,'triangle',3000,echoIn)}
      if(st===8)hat(t,.35)}},
    menu:{bpm:92,bars:4,vol:2.2,step(s,t,S16){const bar=Math.floor(s/16),st=s%16,r=M_ROOTS[bar],q=M_Q[bar];
      if(st===0){pad(t,r+12,q,S16*17,.018,900,.6);tone(t,90,.25,.3,'sine',40,mus)}
      if(st===0||st===8)nt(t,mtof(r-12),S16*7,.24,'sine',_,mus,.03);
      if(st%2===0){const c=chord(r+24,q);nt(t,mtof(c[M_ARP[(st>>1)%8]]+(st>=8&&bar%2?12:0)),S16*1.6,.032,'triangle',2600,echoIn)}
      if(bar%2&&st===12)noise(t,.03,3000,3,.08,'bandpass',mus)}},
  };
  const s16=n=>60/TRACKS[n].bpm/4,vol=()=>MUS_GAIN*TRACKS[cur].vol;
  function playStep(s,t){try{TRACKS[cur].step(s,t,s16(cur))}catch(_){}}
  // switch on the beat: dip, new track from step 0, back up
  function sched(){if(!ctx)return;
    while(nextT<ctx.currentTime+.15){
      const T=TRACKS[cur],len=T.bars*16,tgt=forced||want;
      if(tgt!==cur&&step%4===0){cur=tgt;step=0;dly.delayTime.setValueAtTime(s16(cur)*3,nextT);
        mus.gain.cancelScheduledValues(nextT);mus.gain.setValueAtTime(.05,nextT);mus.gain.linearRampToValueAtTime(cutT>nextT?0:vol(),nextT+.25);continue}
      // psychosis: maybe a tape stop over the last beat of the bar, maybe a stutter
      if(psyL>0&&step%16===12&&Math.random()<psyL*.18){bend={t0:nextT,t1:nextT+s16(cur)*4}}
      if(bend&&nextT>=bend.t1)bend=null;
      playStep(step,nextT);nextT+=s16(cur);
      if(stut>0){stut--;continue}
      if((glitchT>ctx.currentTime&&Math.random()<.35)||(psyL>0&&step%4===0&&Math.random()<psyL*.07)){stut=3;continue}
      step=(step+1)%len}}
  function startMusic(){if(!ctx||musOn)return;musOn=true;nextT=ctx.currentTime+.08;step=0;timer=setInterval(sched,30);mus.gain.value=vol()}
  function stopMusic(){musOn=false;clearInterval(timer)}
  function music(n){if(TRACKS[n])want=n}
  function force(n){forced=n&&TRACKS[n]?n:null}
  let fpsy=null;
  function psy(v){psyL=fpsy!==null?fpsy:Math.max(0,Math.min(1,v||0))}
  function forcePsy(v){fpsy=v===null||v===undefined?null:+v;if(fpsy!==null)psyL=fpsy}
  function lp(){if(!ctx)return;const f=chronoOn?520:muff;if(f!==lpNow){lpNow=f;musF.frequency.setTargetAtTime(f,ctx.currentTime,.08)}}
  function chrono(on){chronoOn=!!on;lp()}
  function muffle(f){muff=f||16000;lp()}
  // a burst of corruption: filter sweep + stutters for about a bar
  function musGlitch(){if(!ctx)return;const t=ctx.currentTime;glitchT=t+1.4;musG.frequency.cancelScheduledValues(t);
    musG.frequency.setValueAtTime(16000,t);musG.frequency.exponentialRampToValueAtTime(380,t+.35);musG.frequency.exponentialRampToValueAtTime(900,t+.9);musG.frequency.exponentialRampToValueAtTime(16000,t+1.5)}
  // the music drops out (for a moment of dread), then comes back
  function musCut(sec){if(!ctx)return;const t=ctx.currentTime;cutT=t+sec;mus.gain.cancelScheduledValues(t);mus.gain.setValueAtTime(mus.gain.value,t);
    mus.gain.linearRampToValueAtTime(0,t+.15);mus.gain.setValueAtTime(0,t+sec);mus.gain.linearRampToValueAtTime(vol(),t+sec+1.2)}
  function setMuted(m){muted=m;if(master)master.gain.value=m?0:.8}
  // render a track to a PCM buffer offline (used by tests / to export a preview)
  async function render(name,sec,psyV=0){const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    const save={ctx,master,fx,mus,musG,musF,bassB,echoIn,dly,NB,cur,psyL,bend,stut,glitchT};
    const oc=new OC(2,Math.round(44100*sec),44100);graph(oc);cur=name;mus.gain.value=vol();psyL=psyV;bend=null;stut=0;glitchT=0;
    let t=.05,s=0;const len=TRACKS[name].bars*16;
    while(t<sec){if(psyL>0&&s%16===12&&Math.random()<psyL*.18)bend={t0:t,t1:t+s16(name)*4};if(bend&&t>=bend.t1)bend=null;
      playStep(s,t);t+=s16(name);if(stut>0){stut--;continue}if(psyL>0&&s%4===0&&Math.random()<psyL*.07){stut=3;continue}s=(s+1)%len}
    const buf=await oc.startRendering();({ctx,master,fx,mus,musG,musF,bassB,echoIn,dly,NB,cur,psyL,bend,stut,glitchT}=save);return buf}
  return{init,play,startMusic,stopMusic,music,force,psy,forcePsy,chrono,muffle,musGlitch,musCut,setMuted,render,
    _dbg:()=>({cur,want,forced,psy:psyL,step,on:musOn}),get muted(){return muted},TRACKS:Object.keys(TRACKS)};
})();
