'use strict';
// HOTLINE NC — all sound generated in code (Web Audio). Starts after the first tap (iOS unlock).
const SFX=(()=>{
  let ctx=null,master,fx,mus,musF,NB=null,muted=false,musOn=false,nextT=0,step=0,timer=null;
  function noiseBuf(sec){const b=ctx.createBuffer(1,Math.round(ctx.sampleRate*sec),ctx.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b}
  function init(){
    if(ctx){if(ctx.state!=='running')ctx.resume();return}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    ctx=new AC();master=ctx.createGain();master.gain.value=.8;master.connect(ctx.destination);
    fx=ctx.createGain();fx.gain.value=.9;fx.connect(master);
    musF=ctx.createBiquadFilter();musF.type='lowpass';musF.frequency.value=16000;
    mus=ctx.createGain();mus.gain.value=.3;mus.connect(musF);musF.connect(master);
    NB=noiseBuf(1.5);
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
  };
  function play(n){if(!ctx||muted||ctx.state!=='running')return;const f=S[n];if(f)try{f(ctx.currentTime)}catch(_){}}

  // ---------- procedural synthwave loop ----------
  const BPM=114,S16=60/BPM/4;
  const PROG=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]]; // Am F C G
  const mtof=m=>440*Math.pow(2,(m-69)/12);
  function playStep(s,t){
    const bar=Math.floor(s/16)%4,st=s%16,ch=PROG[bar];
    if(st%4===0)tone(t,150,.28,.9,'sine',40,mus);
    if(st===4||st===12){noise(t,.2,1800,.7,.45,'bandpass',mus);tone(t,210,.1,.18,'triangle',120,mus)}
    if(st%2===1)noise(t,.04,8000,1,.12,'highpass',mus);
    if(st%2===0)tone(t,mtof(ch[0]-24+(st%8===6?12:0)),S16*1.7,.34,'sawtooth',null,mus,520);
    const arp=ch[st%3]+(Math.floor(st/3)%2?24:12);
    tone(t,mtof(arp),S16*.9,.05,'square',null,mus,2600);
    if(st===0)ch.forEach(n=>tone(t,mtof(n),S16*16,.025,'sawtooth',null,mus,1400));
  }
  function sched(){if(!ctx)return;while(nextT<ctx.currentTime+.15){playStep(step,nextT);nextT+=S16;step=(step+1)%64}}
  function startMusic(){if(!ctx||musOn)return;musOn=true;nextT=ctx.currentTime+.08;timer=setInterval(sched,30);if(!muted)mus.gain.value=.3}
  function stopMusic(){musOn=false;clearInterval(timer)}
  function chrono(on){if(!ctx)return;musF.frequency.setTargetAtTime(on?520:16000,ctx.currentTime,.08)}
  function setMuted(m){muted=m;if(master)master.gain.value=m?0:.8}
  return{init,play,startMusic,stopMusic,chrono,setMuted,get muted(){return muted}};
})();
