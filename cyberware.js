'use strict';
// HOTLINE NC — cyberware: slots, system load, implant effects
const SLOTS=[{id:'nervous',name:'NERVOUS SYSTEM · active (SPACE / IMPLANT)'},{id:'arms',name:'ARMS'},{id:'optics',name:'OPTICS'},{id:'skin',name:'SKIN'}];
const LOAD_MAX=9;
const IMPLANTS={
  chrono:{slot:'nervous',name:'CHRONO CORE',cost:4,active:true,energy:50,
    desc:'ACTIVE · Time crawls to 20% for 3.5 s while you move at full speed. Costs 50 energy.'},
  reflex:{slot:'nervous',name:'REFLEX BOOSTER',cost:2,active:true,energy:15,
    desc:'ACTIVE · Lightning dash. Invulnerable while dashing, knocks down anyone in the way. Costs 15 energy.'},
  scythe:{slot:'arms',name:'SCYTHE ARMS',cost:3,
    desc:'Forearm blades replace your fists: unarmed attacks slice people apart and leap onto targets up to 90 px away.'},
  hydraulic:{slot:'arms',name:'HYDRAULIC FISTS',cost:3,
    desc:'Punches launch bodies into walls. Door slams kill. One-hit executions.'},
  ghost:{slot:'optics',name:'GHOST OPTICS',cost:2,
    desc:'Shows enemy sight cones and off-screen threats. Smart rounds home in much harder.'},
  dermal:{slot:'skin',name:'DERMAL PLATING',cost:2,
    desc:'Subdermal armor stops one lethal hit per floor, then shatters.'},
};
function implantLoad(imp){let s=0;for(const k in imp)if(imp[k])s+=IMPLANTS[imp[k]].cost;return s}
function hasImp(id){const i=G.loadout.imp;return i.nervous===id||i.arms===id||i.optics===id||i.skin===id}

function useImplant(p){
  const id=G.loadout.imp.nervous;
  if(!id){UI.msg('NO ACTIVE IMPLANT',.8);return}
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
