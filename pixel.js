'use strict';
// HOTLINE NC — pixel graphics: palette, drawing helpers and procedural sprites (everything drawn in code)

const PAL={bg:'#0a0612',pink:'#ff2a6d',cyan:'#05d9e8',violet:'#b14aed',yellow:'#ffe44d',orange:'#ff8a3d',red:'#ff2340',lime:'#7dff6a',
  blood:['#4a0009','#650010','#860016','#a70c20','#c8182c'],
  steel:['#eef1f6','#b9c0cc','#828b9b','#4e5566','#2b303c']};
const BLOODS=['#5c000e','#7a0014','#8f0a1a','#a8101f','#6b0011'];

function hex2rgb(h){const n=parseInt(h.slice(1),16);return[n>>16&255,n>>8&255,n&255]}
function rgb2hex(r,g,b){const c=v=>Math.max(0,Math.min(255,Math.round(v)));return'#'+((1<<24)|(c(r)<<16)|(c(g)<<8)|c(b)).toString(16).slice(1)}
function shade(h,f){const[r,g,b]=hex2rgb(h),t=f<0?0:255,a=Math.abs(f);return rgb2hex(r+(t-r)*a,g+(t-g)*a,b+(t-b)*a)}
function rnd(a=1,b){return b===undefined?Math.random()*a:a+Math.random()*(b-a)}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function angDiff(a,b){let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return Math.abs(d)}
function turnTo(a,t,max){let d=(t-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return a+clamp(d,-max,max)}

function mk(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function P(c){
  const g=c.getContext('2d');
  const o={g,
    dot(x,y,col){g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),1,1)},
    rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))},
    // filled ellipse, pixel-centre test -> crisp pixels
    ell(cx,cy,rx,ry,col){g.fillStyle=col;
      for(let y=Math.floor(cy-ry);y<=Math.ceil(cy+ry);y++)for(let x=Math.floor(cx-rx);x<=Math.ceil(cx+rx);x++){
        const u=(x+.5-cx)/rx,v=(y+.5-cy)/ry;if(u*u+v*v<=1)g.fillRect(x,y,1,1)}},
    line(x0,y0,x1,y1,col,w=1){g.fillStyle=col;const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))||1;
      for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;g.fillRect(Math.round(x-(w-1)/2),Math.round(y-(w-1)/2),w,w)}},
  };
  return o;
}
const SPR={};
function spr(key,fn){return SPR[key]||(SPR[key]=outline(fn()))}
// 1px dark outline around every sprite so bodies read on any floor
function outline(c){
  const o=mk(c.width,c.height),g=o.getContext('2d'),sil=mk(c.width,c.height),sg=sil.getContext('2d');
  sg.drawImage(c,0,0);sg.globalCompositeOperation='source-in';sg.fillStyle='#05020a';sg.fillRect(0,0,c.width,c.height);
  for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])g.drawImage(sil,dx,dy);
  g.drawImage(c,0,0);return o}
function tint(c,col){c._t=c._t||{};if(c._t[col])return c._t[col];
  const t=mk(c.width,c.height),g=t.getContext('2d');g.drawImage(c,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=col;g.fillRect(0,0,t.width,t.height);
  return c._t[col]=t}
function drawRot(ctx,img,x,y,a,cx,cy){ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(a);ctx.drawImage(img,-cx,-cy);ctx.restore()}

// ---------- characters (top-down, facing +x, 24x24, centre 12,12) ----------
const CHAR={
  player:{body:'#ff2a6d',bodyD:'#9c0f3f',head:'#15121c',skin:'#e9b896',visor:'#05d9e8',pants:'#1b1430',trim:'#05d9e8'},
  thug:{body:'#e9e4ef',bodyD:'#9d97a8',head:'#2b1b12',skin:'#a8714b',pants:'#2c2c38'},
  ganger:{body:'#ffd23f',bodyD:'#a8821a',head:'#3a1d2f',hair:'#ff3cac',skin:'#d39a77',pants:'#2a1d3a'},
  merc:{body:'#5d6b80',bodyD:'#363f4e',head:'#2a313c',skin:'#b98763',visor:'#ff2340',pants:'#161a22',trim:'#ff2340'},
  dog:{body:'#6a5442',bodyD:'#3f3126',head:'#56443a',pants:'#2a2018'},
};

function charSprite(type,pose){return spr('c'+type+pose,()=>{
  const c=mk(24,24),p=P(c),C=CHAR[type];
  if(type==='dog'){
    p.line(5,12,1,10,C.bodyD,2);
    p.ell(11,12,6.5,3.6,C.bodyD);p.ell(11.5,11.6,5.8,2.9,C.body);
    p.rect(9,9,6,1,PAL.steel[3]);p.dot(12,9,PAL.cyan); // cyber spine
    p.ell(18.5,12,3.2,2.8,C.head);p.rect(20,11,3,2,'#1a120c');p.dot(22,11,'#000');
    p.rect(17,8,2,1,C.bodyD);p.rect(17,15,2,1,C.bodyD);
    p.dot(19,10,PAL.yellow);p.dot(19,13,PAL.yellow);
    return c}
  const arm=(x0,y0,x1,y1)=>p.line(x0,y0,x1,y1,C.bodyD,2);
  const hand=(x,y,r=1.4,col=C.skin)=>p.ell(x,y,r,r,col);
  p.ell(11,12,3.7,6.7,C.bodyD);p.ell(11.6,12,3,6,C.body);
  if(C.trim){p.rect(10,6,3,1,C.trim);p.rect(10,17,3,1,C.trim)}
  switch(pose){
    case 'fist':arm(12,7,15,8);arm(12,17,15,16);hand(16,8);hand(16,16);break;
    case 'hfist':arm(12,7,15,8);arm(12,17,15,16);p.ell(16.5,8,2.1,2.1,PAL.steel[2]);p.ell(16.5,16,2.1,2.1,PAL.steel[2]);
      p.dot(17,8,PAL.cyan);p.dot(17,16,PAL.cyan);p.line(13,7,15,7,PAL.steel[1]);p.line(13,17,15,17,PAL.steel[1]);break;
    case 'blades':arm(12,7,15,8);arm(12,17,15,16);hand(16,8);hand(16,16);
      p.line(15,7,23,5,PAL.pink);p.line(15,8,22,7,shade(PAL.pink,.55));p.line(15,17,23,19,PAL.pink);p.line(15,16,22,17,shade(PAL.pink,.55));break;
    case 'melee':arm(12,7,14,9);arm(12,17,16,16);hand(15,10);hand(17,16);break;
    case 'gun':arm(12,7,16,11);arm(12,17,16,13);hand(17,12,1.6);break;
    case 'long':arm(12,7,15,11);arm(12,17,18,13);hand(15.5,11.5);hand(19,12.5);break;
  }
  if(type==='thug'){p.ell(12,12,3.3,3.3,C.skin);p.ell(11.3,12,2.5,3,shade(C.skin,-.25))}
  else p.ell(12,12,3.3,3.3,C.head);
  if(type==='player'){p.rect(14,10,2,4,PAL.cyan);p.dot(15,11,'#fff')}
  if(type==='merc'){p.rect(14,10,2,4,PAL.red)}
  if(type==='ganger'){p.line(9,12,15,12,C.hair,2)}
  return c})}
const HOLD={melee:{x:5,y:4},gun:{x:5,y:0},long:{x:3,y:0}};

// ---------- corpses (32x24, centre 16,12, head towards +x) ----------
function corpseSprite(type,variant){return spr('k'+type+variant,()=>{
  const c=mk(32,24),p=P(c),C=CHAR[type],B=PAL.blood;
  if(type==='dog'){
    p.line(9,15,7,20,C.bodyD,2);p.line(13,15,12,21,C.bodyD,2);p.line(17,15,18,21,C.bodyD,2);p.line(20,14,23,19,C.bodyD,2);
    p.line(6,12,2,13,C.bodyD,2);p.ell(14,12,8,4.5,C.bodyD);p.ell(14,11,7,3.5,C.body);
    if(variant==='headless'){p.ell(22,11,2,2.5,B[3])}
    else if(variant==='crushed'){p.ell(25,11,4,3.4,B[2]);p.dot(24,10,B[4]);p.dot(26,12,'#ddd')}
    else{p.ell(24,11,3.4,3,C.head);p.rect(26,12,2,2,'#c33');p.dot(24,10,PAL.yellow)}
    if(variant==='upper'){p.g.clearRect(0,0,14,24);for(let y=7;y<=16;y++)p.dot(14+(y%2),y,B[y%3+2])}
    if(variant==='lower'){p.g.clearRect(15,0,17,24);for(let y=7;y<=16;y++)p.dot(14-(y%2),y,B[y%3+2])}
    return c}
  p.line(4,8,12,10,C.pants,2);p.line(4,16,12,14,C.pants,2);p.rect(2,7,2,3,'#111');p.rect(2,15,2,3,'#111');
  p.line(17,8,20,3,C.bodyD,2);p.line(17,16,21,21,C.bodyD,2);p.ell(20.5,2.5,1.4,1.4,C.skin);p.ell(21.5,21.5,1.4,1.4,C.skin);
  p.ell(16,12,5,5.4,C.bodyD);p.ell(16.4,12,4.3,4.7,C.body);
  if(C.trim)p.rect(18,8,1,8,C.trim);
  const hx=24,hy=12;
  if(variant==='whole'||variant==='upper'||variant==='lower'){
    p.ell(hx,hy,3.3,3.3,type==='thug'?C.skin:C.head);
    if(C.visor)p.rect(26,10,1,4,C.visor);
    if(type==='ganger')p.line(21,12,27,12,C.hair,2);
  }
  if(variant==='headless'){p.ell(21.5,12,1.9,2.3,B[3]);p.dot(21,12,'#e8d0d0');p.dot(22,11,B[4])}
  if(variant==='crushed'){p.ell(hx,hy,4.3,3.9,B[2]);p.ell(hx+.5,hy,2.7,2.4,B[3]);p.dot(hx-1,hy-1,'#ddd');p.dot(hx+2,hy+1,'#ddd');
    p.dot(hx+3,hy-3,B[4]);p.dot(hx-2,hy+3,B[1]);if(C.visor)p.dot(hx+1,hy-2,C.visor)}
  if(variant==='upper'){p.g.clearRect(0,0,13,24);for(let y=6;y<=18;y++)p.dot(13+(y%2),y,B[y%3+2])}
  if(variant==='lower'){p.g.clearRect(14,0,18,24);for(let y=6;y<=18;y++)p.dot(13-(y%2),y,B[y%3+2])}
  return c})}

// ---------- gibs ----------
function gibSprite(kind,type){return spr('g'+kind+type,()=>{
  const C=CHAR[type]||CHAR.thug,B=PAL.blood;let c,p;
  switch(kind){
    case 'head':c=mk(9,9);p=P(c);p.ell(4.5,4.5,3.3,3.3,type==='thug'?C.skin:C.head);p.rect(1,3,2,3,B[3]);
      if(C.visor)p.rect(6,3,1,3,C.visor);if(C.hair)p.line(2,4,7,4,C.hair);if(type==='dog'){p.rect(6,4,2,2,'#c33')}break;
    case 'arm':c=mk(9,4);p=P(c);p.line(0,2,6,2,C.bodyD,2);p.ell(7,2,1.4,1.4,C.skin||C.body);p.rect(0,1,1,2,B[3]);break;
    case 'leg':c=mk(10,4);p=P(c);p.line(0,2,8,2,C.pants||'#222',2);p.rect(8,1,2,3,'#111');p.rect(0,1,1,2,B[3]);break;
    case 'meat':c=mk(5,5);p=P(c);p.ell(2.5,2.5,2.2,1.9,B[2]);p.dot(2,2,B[4]);p.dot(3,3,B[1]);break;
    case 'bone':c=mk(6,3);p=P(c);p.rect(1,1,4,1,'#e8e0d0');p.dot(0,0,'#e8e0d0');p.dot(0,2,'#e8e0d0');p.dot(5,0,'#e8e0d0');p.dot(5,2,'#e8e0d0');break;
    case 'chip':c=mk(5,4);p=P(c);p.rect(0,0,5,4,PAL.steel[3]);p.dot(2,1,PAL.cyan);p.dot(1,2,PAL.pink);break;
    default:c=mk(4,4);P(c).ell(2,2,1.8,1.8,B[2]);
  }
  return c})}

// ---------- weapons (facing +x) ----------
const WSPR={katana:{gx:2,gy:2},pipe:{gx:2,gy:1},pistol:{gx:1,gy:2},shotgun:{gx:4,gy:2},smg:{gx:3,gy:2}};
function weaponSprite(id){return spr('w'+id,()=>{let c,p;
  switch(id){
    case 'katana':c=mk(23,5);p=P(c);p.rect(0,1,4,3,'#2a1838');p.dot(1,2,PAL.violet);p.dot(3,2,PAL.violet);p.rect(4,0,1,5,PAL.yellow);
      p.line(5,2,21,2,PAL.steel[1]);p.line(5,3,20,3,PAL.cyan);p.dot(22,2,PAL.steel[0]);break;
    case 'pipe':c=mk(17,3);p=P(c);p.rect(0,0,17,3,PAL.steel[3]);p.rect(0,0,17,1,PAL.steel[2]);p.rect(0,0,3,3,'#4a3a2a');p.rect(15,0,2,3,PAL.steel[2]);break;
    case 'pistol':c=mk(10,5);p=P(c);p.rect(0,1,9,3,'#23232e');p.rect(2,1,8,1,PAL.steel[2]);p.dot(9,2,'#111');p.rect(3,3,4,1,PAL.cyan);break;
    case 'shotgun':c=mk(18,5);p=P(c);p.rect(0,1,5,3,'#6a4028');p.rect(5,1,5,3,'#24242e');p.rect(10,1,8,2,PAL.steel[2]);p.rect(11,3,5,1,'#7b4a2f');p.dot(7,2,PAL.pink);break;
    case 'smg':c=mk(14,6);p=P(c);p.rect(0,1,10,3,'#262b36');p.rect(5,4,2,2,'#1a1d24');p.rect(10,2,4,1,PAL.steel[2]);p.dot(3,2,PAL.red);p.rect(0,1,2,3,'#3a4050');break;
  }
  return c})}

// ---------- car (facing +x) ----------
function carSprite(){return spr('car',()=>{const c=mk(46,24),p=P(c);
  p.rect(5,0,7,3,'#0d0b12');p.rect(32,0,7,3,'#0d0b12');p.rect(5,21,7,3,'#0d0b12');p.rect(32,21,7,3,'#0d0b12');
  p.rect(2,2,42,20,'#1c0b30');p.rect(3,3,40,18,'#2d1150');
  p.rect(12,4,18,16,'#3b1a66');p.rect(27,4,5,16,'#0b3a4a');p.rect(9,5,4,14,'#0b3a4a');p.dot(29,6,'#7ff');p.dot(28,7,'#7ff');
  p.rect(3,11,40,1,PAL.pink);p.rect(3,3,40,1,shade('#2d1150',.25));
  p.rect(43,4,1,4,PAL.yellow);p.rect(43,16,1,4,PAL.yellow);p.rect(2,4,1,3,PAL.red);p.rect(2,17,1,3,PAL.red);
  return c})}

// ---------- implant icons 16x16 ----------
function implantIcon(id){return spr('i'+id,()=>{const c=mk(16,16),p=P(c);
  switch(id){
    case 'chrono':p.rect(3,1,10,2,PAL.steel[2]);p.rect(3,13,10,2,PAL.steel[2]);
      for(let y=3;y<8;y++){p.rect(4+(y-3),y,8-2*(y-3),1,PAL.cyan)}for(let y=8;y<13;y++){p.rect(4+(12-y),y,8-2*(12-y),1,y>10?PAL.lime:'#0b3a4a')}
      p.dot(7,8,PAL.lime);p.dot(8,8,PAL.lime);break;
    case 'reflex':p.line(10,0,4,8,PAL.yellow,2);p.line(4,8,11,8,PAL.yellow,2);p.line(11,8,5,15,PAL.yellow,2);p.dot(10,1,'#fff');break;
    case 'scythe':p.line(2,14,6,9,PAL.steel[2],2);p.line(6,9,9,4,PAL.pink,2);p.line(9,4,14,2,PAL.pink);p.line(7,8,12,3,'#ffb3cc');p.dot(14,2,'#fff');break;
    case 'hydraulic':p.ell(8,8,5,5,PAL.steel[2]);p.ell(8,8,3.5,3.5,PAL.steel[1]);p.rect(3,6,10,1,PAL.steel[3]);p.rect(3,9,10,1,PAL.steel[3]);
      p.rect(1,12,4,3,PAL.cyan);p.rect(11,12,4,3,PAL.cyan);break;
    case 'ghost':p.ell(8,8,7,4,'#0b3a4a');p.ell(8,8,3.5,3.5,PAL.cyan);p.ell(8,8,1.5,1.5,'#000');p.dot(9,7,'#fff');p.line(0,8,1,8,PAL.cyan);p.line(14,8,15,8,PAL.cyan);break;
    case 'dermal':p.line(8,1,14,4,PAL.violet,2);p.line(14,4,14,11,PAL.violet,2);p.line(14,11,8,15,PAL.violet,2);p.line(8,15,2,11,PAL.violet,2);
      p.line(2,11,2,4,PAL.violet,2);p.line(2,4,8,1,PAL.violet,2);p.ell(8,8,3,3,shade(PAL.violet,-.4));p.dot(8,8,'#fff');break;
  }
  return c})}

// scale a sprite up for HTML use
function spriteURL(c,s=4){const o=mk(c.width*s,c.height*s),g=o.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(c,0,0,o.width,o.height);return o.toDataURL()}
