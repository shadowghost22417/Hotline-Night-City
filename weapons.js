'use strict';
// HOTLINE NC — weapon data
// kill: slice (bisect/decap) · blunt · shot · shred · smash · knock (knockdown only)
const WEAPONS={
  katana:{id:'katana',name:'MONO-KATANA',kind:'melee',range:25,arc:2.1,rate:.3,kill:'slice',multi:true,exec:1,pose:'melee',
    stat:'Melee · instant kill · cuts through crowds',noise:0},
  pipe:{id:'pipe',name:'LEAD PIPE',kind:'melee',range:20,arc:1.6,rate:.36,kill:'blunt',exec:2,pose:'melee',noise:0},
  pistol:{id:'pistol',name:'VIPER SMART PISTOL',kind:'gun',ammo:12,rate:.2,pellets:1,spread:.03,speed:640,life:.8,noise:300,kill:'shot',homing:2.6,pose:'gun',
    stat:'12 rounds · light homing · loud'},
  shotgun:{id:'shotgun',name:'BREAKER SHOTGUN',kind:'gun',ammo:6,rate:.55,pellets:8,spread:.38,speed:560,life:.3,noise:360,kill:'shred',homing:0,pose:'long',
    stat:'6 shells · spread · shreds bodies · very loud'},
  whisper:{id:'whisper',name:'WHISPER PISTOL',kind:'gun',ammo:10,rate:.22,pellets:1,spread:.02,speed:640,life:.8,noise:40,kill:'shot',homing:0,pose:'gun',silent:true,
    stat:'10 rounds · silenced · only someone right next to them hears it'},
  knives:{id:'knives',name:'THROWING KNIVES',kind:'throw',ammo:3,rate:.25,proj:'knife',kill:'stab',pose:'melee',noise:0},
  frag:{id:'frag',name:'FRAG GRENADE',kind:'throw',ammo:2,rate:.5,proj:'frag',pose:'melee',noise:0},
  emp:{id:'emp',name:'EMP GRENADE',kind:'throw',ammo:2,rate:.5,proj:'emp',pose:'melee',noise:0},
  baton:{id:'baton',name:'STUN BATON',kind:'melee',range:20,arc:1.7,rate:.3,kill:'knock',zap:true,exec:1,pose:'melee',noise:0,
    stat:'Melee · silent · drops anyone, even armour · takedown fries them'},
  chainblade:{id:'chainblade',name:'CHAINBLADE',kind:'melee',range:23,arc:1.9,rate:.42,kill:'shred',multi:true,exec:1,pose:'melee',noise:120,
    stat:'Melee · saws through crowds · messy'},
  revolver:{id:'revolver',name:'HAMMER REVOLVER',kind:'gun',ammo:6,rate:.42,pellets:1,spread:.01,speed:780,life:.9,noise:400,kill:'shot',homing:0,pose:'gun',
    pierce:2,heavy:true,stat:'6 rounds · punches through 2 bodies and riot shields · very loud'},
  rail:{id:'rail',name:'RAIL RIFLE',kind:'gun',ammo:3,rate:.8,charge:.35,pellets:1,spread:0,speed:1500,life:.5,noise:340,kill:'bisect',homing:0,pose:'long',
    pierce:99,heavy:true,wall:1,kk:'rail',stat:'3 shots · charges, then goes through everything, even a wall'},
  bolt:{id:'bolt',name:'BOLT CASTER',kind:'gun',ammo:5,rate:.5,pellets:1,spread:.01,speed:540,life:.9,noise:30,kill:'stab',homing:0,pose:'long',silent:true,
    pin:true,stat:'5 bolts · silent · pins bodies to the wall · pick the bolts back up'},
  smartsmg:{id:'smartsmg',name:'SMART SMG',kind:'gun',ammo:24,rate:.09,pellets:1,spread:.16,speed:560,life:.85,noise:320,kill:'shot',homing:6,pose:'long',
    snd:'smg',stat:'24 rounds · bullets steer themselves into targets'},
  smg:{id:'smg',name:'KOBRA SMG',kind:'gun',ammo:30,rate:.075,pellets:1,spread:.13,speed:620,life:.8,noise:320,kill:'shot',homing:0,pose:'long'},
};
const UNARMED={
  fists:{id:'fists',name:'FISTS',kind:'melee',range:15,arc:1.4,rate:.28,kill:'knock',exec:3,pose:'fist'},
  blades:{id:'blades',name:'SCYTHE ARMS',kind:'melee',range:23,arc:2.3,rate:.24,kill:'slice',multi:true,exec:1,pose:'blades',implant:true},
  wire:{id:'wire',name:'MONOWIRE',kind:'melee',range:34,arc:2.6,rate:.32,kill:'slice',multi:true,exec:1,pose:'wire',implant:true},
  hfists:{id:'hfists',name:'HYDRAULIC FISTS',kind:'melee',range:17,arc:1.5,rate:.34,kill:'smash',exec:1,pose:'hfist',implant:true},
};
const START_WEAPONS=['katana','pistol','whisper','shotgun','revolver'];
function newWeapon(id){const W=typeof modded==='function'&&typeof PROG!=='undefined'&&PROG.mods?modded(id):WEAPONS[id];return{id,ammo:W.ammo??null}}
function unarmedDef(){const a=G.loadout.imp.arms;return a==='scythe'?UNARMED.blades:a==='hydraulic'?UNARMED.hfists:a==='monowire'?UNARMED.wire:UNARMED.fists}
function curDef(p){return p.weapon?modded(p.weapon.id):unarmedDef()}
