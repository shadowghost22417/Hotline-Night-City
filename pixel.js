'use strict';
// HOTLINE NC — pixel graphics: palette, drawing helpers and procedural sprites (everything drawn in code)

const PAL={bg:'#0a0612',pink:'#ff2a6d',cyan:'#05d9e8',violet:'#b14aed',yellow:'#ffe44d',orange:'#ff8a3d',red:'#ff2340',lime:'#7dff6a',
  blood:['#4a0009','#650010','#860016','#a70c20','#c8182c'],
  steel:['#eef1f6','#b9c0cc','#828b9b','#4e5566','#2b303c']};
const BLOODS=['#5c000e','#7a0014','#8f0a1a','#a8101f','#6b0011'];

function hex2rgb(h){const n=parseInt(h.slice(1),16);return[n>>16&255,n>>8&255,n&255]}
function rgb2hex(r,g,b){const c=v=>Math.max(0,Math.min(255,Math.round(v)));return'#'+((1<<24)|(c(r)<<16)|(c(g)<<8)|c(b)).toString(16).slice(1)}
function shade(h,f){const[r,g,b]=hex2rgb(h),t=f<0?0:255,a=Math.abs(f);return rgb2hex(r+(t-r)*a,g+(t-g)*a,b+(t-b)*a)}
// rainbow colour for the chrono trail, quantised to 24 hues so tinted sprites stay cached
function rainbow(t){const h=(Math.floor(t)%24)/24,f=n=>{const k=(n+h*12)%12;return 255*(.5-.5*Math.max(-1,Math.min(k-3,9-k,1)))};return rgb2hex(f(0),f(8),f(4))}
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

// ---------- corpses (40x28, centre 20,14, lying on the back, head towards +x) ----------
// variant: whole | headless | crushed | upper | lower     pose: 0/1 = dead sprawl, 2 = knocked down (alive)
const GUTS='#c45a6c',GUTS_D='#7e2638',BRAIN='#e89aa8',BONE='#efe4d2';
function corpseSprite(type,variant,pose=0){return spr('k'+type+variant+pose,()=>{
  const c=mk(40,28),p=P(c),C=CHAR[type],B=PAL.blood;
  const ragged=(x,dir)=>{for(let y=6;y<=22;y++){p.dot(x+((y*7)%3)*dir,y,B[(y%3)+2]);if(y%4===0)p.dot(x+3*dir,y,GUTS)}
    p.line(x+dir,12,x+5*dir,10,GUTS,2);p.line(x+5*dir,10,x+7*dir,13,GUTS_D);p.dot(x+2*dir,16,BONE)};
  if(type==='dog'){
    p.line(13,17,10,23,C.bodyD,2);p.line(17,17,16,24,C.bodyD,2);p.line(21,17,22,24,C.bodyD,2);p.line(24,16,28,21,C.bodyD,2);
    p.line(9,14,4,16,C.bodyD,2);p.ell(18,14,8,4.8,C.bodyD);p.ell(18,13,7,3.7,C.body);p.rect(15,11,6,1,PAL.steel[3]);
    if(variant==='headless'){p.ell(26,13,2,2.6,B[3]);p.dot(26,13,BONE)}
    else if(variant==='crushed'){p.ell(29,13,4.4,3.8,B[2]);p.ell(29.5,13,2.6,2.2,B[3]);p.dot(28,12,BRAIN);p.dot(31,14,BONE)}
    else{p.ell(28,13,3.6,3.1,C.head);p.rect(31,13,3,2,'#2a1a12');p.rect(30,15,2,1,'#c33');p.dot(28,11,PAL.yellow)}
    if(variant==='upper'){p.g.clearRect(0,0,18,28);ragged(18,1)}
    if(variant==='lower'){p.g.clearRect(19,0,21,28);ragged(18,-1)}
    return c}
  const skin=C.skin,hair=C.hair||(type==='thug'?shade(skin,-.35):C.head),sleeve=C.bodyD,shoe='#120e16',pants=C.pants;
  const limb=(pts,col,w)=>{for(let i=0;i<pts.length-1;i++)p.line(pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1],col,w)};
  // legs
  const L=pose===1?[[[16,11],[9,10],[3,11]],[[16,17],[11,23],[5,20]]]:pose===2?[[[16,11],[10,12],[4,10]],[[16,17],[10,16],[4,18]]]:[[[16,11],[9,8],[3,6]],[[16,17],[9,20],[3,22]]];
  for(const leg of L){limb(leg,shade(pants,-.25),3);limb(leg,pants,2);const f=leg[2];p.ell(f[0]-.5,f[1],1.9,1.6,shoe)}
  p.ell(15,14,2.8,4.6,pants);p.rect(14,9,2,10,'#1a1420');p.dot(14,14,PAL.steel[2]);
  // arms
  const A=pose===1?[[[25,9],[28,4],[33,2]],[[25,19],[21,24],[16,25]]]:pose===2?[[[25,9],[29,7],[33,10]],[[25,19],[29,21],[33,18]]]:[[[25,9],[23,4],[18,2]],[[25,19],[28,24],[33,26]]];
  for(const arm of A){p.line(arm[0][0],arm[0][1],arm[1][0],arm[1][1],sleeve,3);p.line(arm[1][0],arm[1][1],arm[2][0],arm[2][1],skin,2);
    p.ell(arm[2][0],arm[2][1],1.7,1.7,skin);p.dot(arm[2][0],arm[2][1],shade(skin,-.2))}
  // torso
  p.ell(20.5,14,6.2,6.4,C.bodyD);p.ell(21,14,5.4,5.6,C.body);
  p.line(19,10,19,18,shade(C.body,-.15));p.line(23,9,23,19,shade(C.body,.18));
  if(C.trim){p.rect(24,9,1,10,C.trim)}
  if(type==='thug'){p.rect(23,11,3,6,skin)} // tank top neckline
  p.rect(26,12,2,4,skin);
  // head (face up)
  const hx=31,hy=14;
  if(variant!=='headless'&&variant!=='crushed'&&variant!=='lower'){
    p.ell(hx+.6,hy,4.5,4.5,hair);
    if(C.visor){p.ell(hx-.2,hy,3.6,3.7,C.head);p.rect(hx,hy-3,1,7,C.visor);p.dot(hx,hy-2,'#fff')}
    else{p.ell(hx-.4,hy,3.5,3.6,skin);
      if(pose===2){p.dot(hx,hy-2,'#fff');p.dot(hx,hy+1,'#fff');p.dot(hx+1,hy-2,'#111');p.dot(hx+1,hy+1,'#111')}
      else{p.dot(hx,hy-2,'#2a0a0a');p.dot(hx,hy+1,'#2a0a0a');p.dot(hx-1,hy-1,'#3a0d10');p.dot(hx-1,hy+2,'#3a0d10')}
      p.dot(hx-1.5,hy-.5,shade(skin,-.3));p.line(hx-3,hy-1,hx-3,hy+1,'#7a1820')}
    if(type==='ganger'){p.line(hx+2,hy-.5,hx+5,hy-.5,C.hair,2)}
    if(pose!==2&&variant==='whole'){p.dot(hx-3,hy+2,B[3]);p.dot(hx-4,hy+2,B[2])}
  }
  if(variant==='headless'){p.ell(27.5,14,2.3,2.9,B[2]);p.ell(27.8,14,1.4,1.8,B[4]);p.dot(27,14,BONE);p.dot(28,13,BONE)}
  if(variant==='crushed'){
    p.ell(hx+1,hy,5.4,5.2,B[1]);p.ell(hx+.5,hy,4.2,4,B[2]);p.ell(hx+1,hy-1,2.4,2.2,B[3]);
    for(const[dx,dy,col]of[[-1,-3,BONE],[2,2,BONE],[3,-2,BRAIN],[0,1,BRAIN],[1,0,BRAIN],[-2,3,hair],[4,3,hair],[3,-4,B[4]],[-3,-1,B[4]]])p.dot(hx+dx,hy+dy,col);
    if(C.visor){p.dot(hx-2,hy-2,C.visor);p.dot(hx+3,hy+3,C.visor)}}
  if(variant==='upper'){p.g.clearRect(0,0,17,28);ragged(17,1)}
  if(variant==='lower'){p.g.clearRect(18,0,22,28);ragged(18,-1)}
  return c})}

// ---------- gibs ----------
function gibSprite(kind,type){return spr('g'+kind+type,()=>{
  const C=CHAR[type]||CHAR.thug,B=PAL.blood;let c,p;
  switch(kind){
    case 'head':c=mk(9,9);p=P(c);p.ell(4.5,4.5,3.3,3.3,type==='thug'?C.skin:C.head);p.rect(1,3,2,3,B[3]);
      if(C.visor)p.rect(6,3,1,3,C.visor);if(C.hair)p.line(2,4,7,4,C.hair);if(type==='dog'){p.rect(6,4,2,2,'#c33')}break;
    case 'arm':c=mk(9,4);p=P(c);p.line(0,2,6,2,C.bodyD,2);p.ell(7,2,1.4,1.4,C.skin||C.body);p.rect(0,1,1,2,B[3]);break;
    case 'leg':c=mk(10,4);p=P(c);p.line(0,2,8,2,C.pants||'#222',2);p.rect(8,1,2,3,'#111');p.rect(0,1,1,2,B[3]);break;
    case 'gut':c=mk(11,6);p=P(c);p.line(0,3,3,1,GUTS,2);p.line(3,1,6,4,GUTS,2);p.line(6,4,10,2,GUTS,2);p.dot(3,2,GUTS_D);p.dot(7,3,GUTS_D);p.dot(0,3,PAL.blood[3]);break;
    case 'brain':c=mk(5,4);p=P(c);p.ell(2.5,2,2.2,1.8,BRAIN);p.dot(2,1,shade(BRAIN,-.25));p.dot(1,3,PAL.blood[3]);break;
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
