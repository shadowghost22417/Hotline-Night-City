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
  smg:{id:'smg',name:'KOBRA SMG',kind:'gun',ammo:30,rate:.075,pellets:1,spread:.13,speed:620,life:.8,noise:320,kill:'shot',homing:0,pose:'long'},
};
const UNARMED={
  fists:{id:'fists',name:'FISTS',kind:'melee',range:15,arc:1.4,rate:.28,kill:'knock',exec:3,pose:'fist'},
  blades:{id:'blades',name:'SCYTHE ARMS',kind:'melee',range:23,arc:2.3,rate:.24,kill:'slice',multi:true,exec:1,pose:'blades',implant:true},
  hfists:{id:'hfists',name:'HYDRAULIC FISTS',kind:'melee',range:17,arc:1.5,rate:.34,kill:'smash',exec:1,pose:'hfist',implant:true},
};
const START_WEAPONS=['katana','pistol','shotgun'];
function newWeapon(id){return{id,ammo:WEAPONS[id].ammo??null}}
function unarmedDef(){const a=G.loadout.imp.arms;return a==='scythe'?UNARMED.blades:a==='hydraulic'?UNARMED.hfists:UNARMED.fists}
function curDef(p){return p.weapon?WEAPONS[p.weapon.id]:unarmedDef()}
