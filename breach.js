'use strict';
// HOTLINE NC — breach protocol: a code-matrix minigame at terminals.
// Pick codes alternating along the active row / column; matching a daemon's sequence in your buffer runs it.
const BREACH={
  CODES:['1C','55','BD','E9','7A'],N:5,BUF:6,TIME:20,
  cur:null,
  start(dev){
    const N=this.N;let path=null;
    for(let tries=0;tries<200&&!path;tries++){path=[];const used=new Set();let r=0,c=Math.floor(Math.random()*N);
      path.push([r,c]);used.add(r*N+c);
      for(let i=1;i<this.BUF;i++){const opts=[];
        for(let k=0;k<N;k++){const rr=i%2?k:r,cc=i%2?c:k;if(!used.has(rr*N+cc))opts.push([rr,cc])}
        if(!opts.length){path=null;break}const pk=pick(opts);r=pk[0];c=pk[1];used.add(r*N+c);path.push(pk)}}
    const grid=Array.from({length:N*N},()=>pick(this.CODES));
    const seq=path.map(()=>pick(this.CODES));path.forEach(([r,c],i)=>grid[r*N+c]=seq[i]);
    this.cur={dev,grid,used:new Set(),buf:[],mode:'row',idx:0,t:this.TIME,
      daemons:[{seq:seq.slice(0,3),name:'DAEMON 1 · CAMERAS + TURRETS OFFLINE',done:false},
               {seq:seq.slice(2,6),name:'DAEMON 2 · PING ALL + FULL RAM',done:false}]};
    G.state='breach';UI.hud(false);UI.show('breach');SFX.play('chrono');this.render()},
  pickCell(i){const B=this.cur;if(!B||B.over)return;const N=this.N,r=Math.floor(i/N),c=i%N;
    if(B.used.has(i)||(B.mode==='row'?r!==B.idx:c!==B.idx)){SFX.play('deny');return}
    B.used.add(i);B.buf.push(B.grid[i]);SFX.play('click');
    if(B.mode==='row'){B.mode='col';B.idx=c}else{B.mode='row';B.idx=r}
    const s=B.buf.join(' ');for(const d of B.daemons)if(!d.done&&s.includes(d.seq.join(' '))){d.done=true;SFX.play('select')}
    if(B.daemons.every(d=>d.done)||B.buf.length>=this.BUF)this.finish();else this.render()},
  update(dt){const B=this.cur;if(!B||B.over)return;B.t-=dt;
    const el=$('brTime');if(el)el.style.width=Math.max(0,B.t/this.TIME*100)+'%';if(B.t<=0)this.finish()},
  finish(){const B=this.cur;if(!B||B.over)return;B.over=true;this.render();
    const ok=B.daemons.filter(d=>d.done);
    $('brMsg').textContent=ok.length===2?'FULL BREACH':ok.length?'PARTIAL BREACH':'BREACH FAILED · ALARM TRIPPED';
    setTimeout(()=>this.close(),900)},
  close(){const B=this.cur;if(!B)return;this.cur=null;B.dev.breached=true;
    const p=G.player,[d1,d2]=B.daemons;
    G.state='play';UI.show(null);UI.hud(true);
    if(d1.done)for(const d of G.devices)if(!d.dead&&(d.dtype==='camera'||d.dtype==='turret')&&d.side!=='player'){d.off=true;GORE.spark(d.x,d.y,10,PAL.cyan,80)}
    if(d2.done){G.ping=10;const D=deckDef();if(D)p.ram=D.ram}
    if(!d1.done&&!d2.done){for(const e of G.enemies)if(!e.dead&&e.state!=='down')alertEnemy(e);makeNoise(B.dev.x,B.dev.y,400);SFX.play('deny');UI.msg('ALARM',1.2)}
    else UI.msg(d1.done&&d2.done?'FULL BREACH · SYSTEMS OWNED':d1.done?'SECURITY OFFLINE':'NETWORK PINGED · RAM FULL',1.6);
    SFX.play('chronoEnd')},
  render(){const B=this.cur;if(!B)return;const N=this.N;
    const g=$('brGrid');g.innerHTML='';
    B.grid.forEach((code,i)=>{const r=Math.floor(i/N),c=i%N,b=document.createElement('button');
      const act=!B.over&&(B.mode==='row'?r===B.idx:c===B.idx);b.className='brC'+(B.used.has(i)?' used':'')+(act?' act':'');
      b.textContent=B.used.has(i)?'[ ]':code;b.addEventListener('pointerdown',e=>{e.preventDefault();SFX.init();this.pickCell(i)});g.appendChild(b)});
    $('brBuf').innerHTML=Array.from({length:this.BUF},(_,i)=>`<span>${B.buf[i]||''}</span>`).join('');
    $('brDae').innerHTML=B.daemons.map(d=>`<div class="${d.done?'ok':''}"><b>${d.seq.join(' ')}</b><span>${d.done?'✓ ':''}${d.name}</span></div>`).join('');
    $('brMsg').textContent=B.over?$('brMsg').textContent:'PICK FROM THE LIT '+(B.mode==='row'?'ROW':'COLUMN')}};
