'use strict';
// HOTLINE NC — weapon mods (bought at Ito's) and the skill tree (points from grades and story walks)
const GUNS_1H=['pistol','whisper','revolver'],GUNS=['pistol','whisper','revolver','smg','smartsmg','shotgun','rail','bolt'],BLADES=['katana','pipe','baton','chainblade'];
const MODS={
  silencer:{name:'SILENCER',price:1500,icon:'whisper',for:['pistol','revolver','smg','smartsmg'],desc:'Pistols, revolver and SMGs go quiet: only someone right next to the target hears it.'},
  extmag:{name:'EXTENDED MAG',price:1500,icon:'smg',for:GUNS,desc:'+50% ammo in every gun you pick up.'},
  laser:{name:'LASER SIGHT',price:1200,icon:'pistol',for:GUNS,desc:'A red aim line and half the spread.'},
  smartlink:{name:'SMART-LINK CHIP',price:2500,icon:'smartsmg',for:GUNS,desc:'Every bullet you fire steers itself a little.'},
  monoedge:{name:'MONO EDGE',price:1800,icon:'katana',for:BLADES,desc:'+30% reach for melee weapons.'},
  grip:{name:'BALANCED GRIP',price:1500,icon:'pipe',for:BLADES,desc:'Melee weapons swing 30% faster.'},
};
const SKILL_TREE=[
  {id:'gun',name:'GUNSLINGER',col:'#ffe44d',nodes:[
    {id:'quickdraw',name:'QUICKDRAW',desc:'Guns fire 20% faster.'},
    {id:'dual',name:'DUAL WIELD',desc:'Holding a pistol or revolver? GRAB another one to wield both. They fire alternately.'},
    {id:'ricochet',name:'RICOCHET',desc:'Pistol and revolver bullets bounce off a wall once.'},
    {id:'deadeye',name:'DEADEYE',desc:'Your first shot after a second of calm goes through armour and riot shields.'}]},
  {id:'brawl',name:'BRAWLER',col:'#ff2a6d',nodes:[
    {id:'irongrip',name:'IRON GRIP',desc:'Takedowns are faster. Bare fists need fewer hits.'},
    {id:'shield',name:'HUMAN SHIELD',desc:'GRAB an enemy who hasn\'t seen you (or is stunned): he takes the bullets for you. One-handed guns still fire. GRAB again throws him.'},
    {id:'counter',name:'COUNTER',desc:'Hit an enemy while he winds up an attack: armour is ignored, PARRY.'},
    {id:'bloodlust',name:'BLOODLUST',desc:'Every melee kill recharges your dash and some implant energy.'}]},
  {id:'net',name:'NETRUNNER',col:'#05d9e8',nodes:[
    {id:'ram',name:'EXTRA RAM',desc:'+2 RAM on any cyberdeck.'},
    {id:'reach',name:'WALL REACH',desc:'Hack through walls from further away (70 → 110).'},
    {id:'fastup',name:'FAST UPLOAD',desc:'Uploads take 30% less time.'},
    {id:'chain',name:'DAISY CHAIN',desc:'Quickhacks jump to a second enemy nearby half the time.'}]},
];
const SKILL_BY={};for(const b of SKILL_TREE)b.nodes.forEach((n,i)=>SKILL_BY[n.id]={...n,branch:b,i});
function hasSkill(id){return PROG.skills.includes(id)}
function hasMod(id){return PROG.mods.includes(id)}
// points: every finished job by its best grade (F/D 1 · C/B 2 · A 3 · A+ 4) + 1 per story walk
function gradePts(g){return !g?0:g==='A+'?4:g==='A'?3:g==='B'||g==='C'?2:1}
function spTotal(){let n=0;for(const M of MISSIONS)n+=gradePts(PROG.grade[M.id]);return n+Object.keys(PROG.walks).length}
function spFree(){return spTotal()-PROG.skills.length}
function canLearn(id){const S=SKILL_BY[id];if(hasSkill(id)||spFree()<1)return false;return S.i===0||hasSkill(S.branch.nodes[S.i-1].id)}
function learn(id){if(!canLearn(id))return false;PROG.skills.push(id);PROG.save();modCache={};return true}
function buyMod(id){const M=MODS[id];if(hasMod(id)||PROG.eddies<M.price)return false;PROG.eddies-=M.price;PROG.mods.push(id);PROG.save();modCache={};return true}
// the player's weapon stats with mods + skills applied (enemies use the plain WEAPONS table)
let modCache={};
function modded(id){const W=WEAPONS[id];if(!W)return W;if(modCache[id])return modCache[id];
  const o=Object.assign({},W),on=m=>hasMod(m)&&MODS[m].for.includes(id);
  if(on('silencer')){o.silent=true;o.noise=40}
  if(on('extmag')&&o.ammo)o.ammo=Math.ceil(o.ammo*1.5);
  if(on('laser')){o.spread=(o.spread||0)*.5;o.laser=true}
  if(on('smartlink'))o.homing=(o.homing||0)+2;
  if(on('monoedge'))o.range=o.range*1.3;
  if(on('grip'))o.rate=o.rate*.7;
  if(o.kind==='gun'&&hasSkill('quickdraw'))o.rate*=.8;
  return modCache[id]=o}
