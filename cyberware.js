'use strict';
// HOTLINE NC — cyberware: slots, system load, implant effects
const SLOTS=[{id:'nervous',name:'NERVOUS SYSTEM · active (SPACE / IMPLANT)'},{id:'arms',name:'ARMS'},{id:'optics',name:'OPTICS'},{id:'skin',name:'SKIN'},
  {id:'deck',name:'CYBERDECK · hacking (TAB / HACK)'}];
const SLOT_IDS=SLOTS.map(s=>s.id);
const LOAD_MAX=12;
const IMPLANTS={
  chrono:{slot:'nervous',name:'CHRONO CORE',cost:4,active:true,energy:50,
    desc:'ACTIVE · Time crawls to 20% for 3.5 s while you move at full speed. Costs 50 energy.'},
  reflex:{slot:'nervous',name:'REFLEX BOOSTER',cost:2,active:true,energy:15,
    desc:'ACTIVE · Lightning dash. Invulnerable while dashing, knocks down anyone in the way. Costs 15 energy.'},
  scythe:{slot:'arms',name:'SCYTHE ARMS',cost:3,
    desc:'Forearm blades replace your fists: unarmed attacks slice people apart and leap onto targets up to 90 px away.'},
  monowire:{slot:'arms',name:'MONOWIRE',cost:3,price:3000,
    desc:'A glowing filament whip in your wrist. Long reach, wide arc, cuts through several people at once.'},
  hydraulic:{slot:'arms',name:'HYDRAULIC FISTS',cost:3,price:2500,
    desc:'Punches launch bodies into walls. Door slams kill. One-hit executions. GRAB picks up bodies (alive or dead) to throw them.'},
  ghost:{slot:'optics',name:'GHOST OPTICS',cost:2,price:2000,
    desc:'Shows enemy sight cones and off-screen threats. Smart rounds home in much harder.'},
  dermal:{slot:'skin',name:'DERMAL PLATING',cost:2,
    desc:'Subdermal armor stops one lethal hit per floor, then shatters.'},
  // cyberdecks: RAM pool, upload speed, quickhack slots
  paraline:{slot:'deck',name:'PARALINE DECK',cost:2,ram:6,speed:1,slots:3,
    desc:'Balanced street deck. 6 RAM · normal upload speed · 3 quickhack slots.'},
  overclock:{slot:'deck',name:'OVERCLOCK DECK',cost:2,price:2000,ram:4,speed:1.6,slots:2,
    desc:'Tuned for speed. 4 RAM · uploads 60% faster · 2 quickhack slots.'},
  blackice:{slot:'deck',name:'BLACK ICE DECK',cost:3,price:3500,ram:9,speed:.75,slots:4,
    desc:'Military-grade memory. 9 RAM · slow uploads · 4 quickhack slots.'},
  tempest:{slot:'deck',name:'RED TEMPEST DECK',cost:3,ram:8,speed:1.25,slots:3,pre:'storm',locked:true,
    desc:"Torn out of the Antagonist's chassis. 8 RAM · fast uploads · 3 slots + RED STORM pre-installed: red lightning fries the target and everyone packed in close."},
};
// quickhacks: RAM cost, upload time (s), what they can target
const HACKS={
  short:{name:'SHORT CIRCUIT',ram:3,t:1,desc:'Overloads their cyberware. Heads pop. Strips armor first.'},
  glitch:{name:'WEAPON GLITCH',ram:2,t:.6,desc:'Their gun blows up in their hand. Melee weapons get dropped.'},
  reboot:{name:'OPTICS REBOOT',ram:1,t:.4,desc:'Blinds the target for 4 s.'},
  berserk:{name:'BERSERK',ram:4,t:1.4,desc:'Target turns on their friends for 6 s.'},
  ping:{name:'PING',ram:1,t:.2,desc:'Reveals everyone on the floor for 6 s.'},
  storm:{name:'RED STORM',ram:4,t:.8,pre:true,desc:'Red lightning jumps from the target to everyone standing close. They fry.'},
};
function deckDef(){const d=G.loadout.imp.deck;if(!d)return null;const D=IMPLANTS[d];return hasSkill('ram')?Object.assign({},D,{ram:D.ram+2}):D}
function implantLoad(imp){let s=0;for(const k in imp)if(imp[k])s+=IMPLANTS[imp[k]].cost;return s}
function hasImp(id){const i=G.loadout.imp;return i.nervous===id||i.arms===id||i.optics===id||i.skin===id}

function useImplant(p){
  const id=G.loadout.imp.nervous;
  if(!id){UI.msg('NO ACTIVE IMPLANT',.8);return}
  if(G.offline>0){UI.msg('IMPLANTS OFFLINE',.8);SFX.play('deny');return}
  const I=IMPLANTS[id];
  if(id==='chrono'){
    if(G.chrono>0)return;
    if(p.energy<I.energy){SFX.play('deny');UI.lowEnergy();return}
    p.energy-=I.energy;G.chrono=3.5;SFX.play('chrono');SFX.chrono(true);G.glitch=.25;
  }else if(id==='reflex'){
    if(p.dashCd>0||p.dashT>0)return;
    if(p.energy<I.energy){SFX.play('deny');UI.lowEnergy();return}
    const mv=IN.move();const a=Math.hypot(mv.x,mv.y)>.2?Math.atan2(mv.y,mv.x):p.a;
    p.dashT=.17;p.dvx=Math.cos(a)*440;p.dvy=Math.sin(a)*440;p.inv=Math.max(p.inv,.3);p.dashCd=.45;p.energy-=I.energy;p.leapHit=false;
    SFX.play('dash');
  }
}
