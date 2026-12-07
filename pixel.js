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
function spr(key,fn){if(SPR[key])return SPR[key];const c=fn();return SPR[key]=c.noOutline?c:outline(c)}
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
// hard-edged pixel disc (no anti-aliasing)
function pdisc(g,x,y,r,col){if(col)g.fillStyle=col;x=Math.round(x);y=Math.round(y);
  if(r<.9){g.fillRect(x,y,1,1);return}const R=Math.ceil(r);
  for(let j=-R;j<=R;j++){const q=r*r-j*j;if(q<0)continue;const h=Math.round(Math.sqrt(q)-.15);g.fillRect(x-h,y+j,h*2+1,1)}}
// hard-edged 1px line
function pline(g,x0,y0,x1,y1,col,w=1){if(col)g.fillStyle=col;const n=Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0)))||1;
  for(let i=0;i<=n;i++)g.fillRect(Math.round(x0+(x1-x0)*i/n-(w-1)/2),Math.round(y0+(y1-y0)*i/n-(w-1)/2),w,w)}
// ordered dithering
const BAYER4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function ditherTile(level,col='#000'){return spr('dt'+level+col,()=>{const c=mk(4,4),g=c.getContext('2d');g.fillStyle=col;
  for(let i=0;i<16;i++)if(BAYER4[i]<level)g.fillRect(i%4,i>>2,1,1);c.noOutline=1;return c})}
// quantise the alpha of a soft canvas into dithered hard steps
function ditherAlpha(c,steps=4){const g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height),a=d.data,w=c.width;
  for(let i=0;i<a.length;i+=4){const p=i>>2,x=p%w,y=(p/w)|0,v=a[i+3]/255*steps,b=Math.floor(v),th=BAYER4[(x&3)+(y&3)*4]/16;
    a[i+3]=Math.min(255,Math.round((v-b>th?b+1:b)/steps*255))}
  g.putImageData(d,0,0);return c}

// ---------- 3x5 bitmap font ----------
const FONT={};
(()=>{const src={0:'111101101101111',1:'010110010010111',2:'111001111100111',3:'111001111001111',4:'101101111001001',5:'111100111001111',
  6:'111100111101111',7:'111001010010010',8:'111101111101111',9:'111101111001111',A:'010101111101101',B:'110101110101110',C:'011100100100011',
  D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',
  K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'110101101101101',O:'010101101101010',P:'110101110100100',Q:'010101101110011',
  R:'110101110101101',S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',
  Y:'101101010010010',Z:'111001010100111','+':'000010111010000','-':'000000111000000','!':'010010010000010','.':'000000000000010',
  ':':'000010000010000',x:'000101010101000','v':'000111111010000','^':'000010111111000','/':'001001010100100',"'":'010010000000000','?':'111001010000010',
  ' ':'000000000000000',',':'000000000010100','·':'000000010000000','>':'100010001010100','<':'001010100010001'};
  for(const k in src)FONT[k]=src[k]})();
function textSprite(str,col,s=1){return spr('t'+str+'|'+col+s,()=>{
  const n=str.length,c=mk(Math.max(1,(n*4-1)*s)+2,5*s+2),g=c.getContext('2d');g.fillStyle=col;
  for(let i=0;i<n;i++){const f=FONT[str[i]]||FONT[str[i].toUpperCase()]||FONT['?'];
    for(let b=0;b<15;b++)if(f[b]==='1')g.fillRect(1+(i*4+b%3)*s,1+Math.floor(b/3)*s,s,s)}
  return c})}
function drawText(ctx,str,x,y,col,s=1,align='c'){const img=textSprite(String(str),col,s);
  ctx.drawImage(img,Math.round(align==='c'?x-img.width/2:align==='r'?x-img.width:x),Math.round(y))}

// ---------- characters (top-down, facing +x, 24x24, centre 12,12) ----------
const CHAR={
  player:{body:'#4a4650',bodyD:'#2a272f',head:'#16141a',skin:'#e0b08f',visor:'#8d96a3',pants:'#1c1b21'},
  thug:{body:'#e9e4ef',bodyD:'#9d97a8',head:'#2b1b12',skin:'#a8714b',pants:'#2c2c38'},
  ganger:{body:'#ffd23f',bodyD:'#a8821a',head:'#3a1d2f',hair:'#ff3cac',skin:'#d39a77',pants:'#2a1d3a'},
  merc:{body:'#5d6b80',bodyD:'#363f4e',head:'#2a313c',skin:'#b98763',visor:'#ff2340',pants:'#161a22',trim:'#ff2340'},
  dog:{body:'#8d95a3',bodyD:'#3a404c',head:'#5a606c',pants:'#1a1d24'},
  heavy:{body:'#4b5a44',bodyD:'#2b3427',head:'#1d231b',skin:'#a87a58',visor:'#ffe44d',pants:'#1a1d18',trim:'#ffe44d'},
  netrunner:{body:'#2b2f3a',bodyD:'#171a21',head:'#0f1116',skin:'#c99a7a',visor:'#05d9e8',pants:'#14161c'},
  informant:{body:'#3a3f5c',bodyD:'#22263a',head:'#1a1410',skin:'#d9a888',pants:'#15171f',trim:'#e8e0d0'},
  boss:{body:'#14161c',bodyD:'#08090c',head:'#1f222b',skin:'#1f222b',visor:'#ff2340',pants:'#0c0c10',trim:'#ff2340'},
  drone:{body:'#3a4150',bodyD:'#232833',head:'#2a2f3a',pants:'#111'},
  vex:{body:'#2a2232',bodyD:'#1b1622',head:'#141018',skin:'#c99273',visor:'#ff2a6d',pants:'#22202a',trim:'#ff2a6d'},
  ito:{body:'#d8dde4',bodyD:'#9aa4b0',head:'#3a2a20',skin:'#b98763',visor:'#7dff6a',pants:'#2a3a4a'},
  civ:{body:'#3a5a7a',bodyD:'#22384e',head:'#2a1a12',skin:'#d39a77',pants:'#1c1c24'},
  civ2:{body:'#7a3a5a',bodyD:'#4e2238',head:'#d8d0c0',skin:'#e0b08f',pants:'#24202a'},
  civ3:{body:'#5a5a3a',bodyD:'#383822',head:'#141018',skin:'#8a5a3a',pants:'#1a1a1a'},
};

// THE ANTAGONIST, top-down, facing +x (48x36, pivot 17,18): matte carbon hull with red seams, hydraulic spine,
// heat vents that glow once he's hurt, a rotary cannon built into the right shoulder, a long helmet with a visor slit.
// fr: '' idle · S cannon firing · D charging (leaning in) · L slam (both fists up)
function bossSprite(fr='',hot=0){return spr('boss2'+fr+hot,()=>{const c=mk(48,36),p=P(c);
  const K='#08090c',B='#14161c',B2='#1f222b',E='#3d4250',Rd=PAL.red,Rg='#ff8090',O=PAL.orange,ln=fr==='D'?2:0,up=fr==='L';
  for(let i=0;i<4;i++){p.rect(3+i*3-ln,16,2,4,K);p.rect(3+i*3-ln,17,2,2,E)}                          // hydraulic spine
  for(const y of[11,23]){p.rect(5-ln,y,4,2,K);p.rect(6-ln,y,2,2,hot?O:'#3a1a1e')}                    // heat vents
  p.ell(16-ln,18,8,12.5,K);p.ell(16-ln,17.5,7.4,11.8,'#4a5262');p.ell(16.7-ln,18.3,7,11.3,B);p.ell(17.5-ln,18,5,9,B2);                      // tapered hull
  p.line(10-ln,10,19-ln,13,Rd);p.line(10-ln,26,19-ln,23,Rd);p.line(21-ln,15,21-ln,21,Rd);              // seams
  p.dot(19-ln,13,Rg);p.dot(19-ln,23,Rg);
  // left shoulder + arm (+y side)
  p.ell(16,29,6,4.5,K);p.ell(15.6,28.6,5.4,4,'#4a5262');p.ell(16.2,29.2,5,3.6,B2);p.line(12,30,20,28,Rd);
  if(up){p.line(17,31,13,35,K,3);p.rect(10,32,5,4,K);p.rect(11,33,3,2,E)}
  else{p.line(19,29,27,28,K,3);p.line(20,29,26,28,E);p.rect(26,26,5,5,K);p.rect(27,27,3,3,E);p.dot(30,28,Rd)}
  // right shoulder: the rotary cannon (-y side), muzzle at (36,5)
  p.ell(16,7,6.5,5,K);p.ell(15.6,6.6,5.9,4.4,'#4a5262');p.ell(16.2,7.2,5.5,4,B2);p.line(12,6,20,8,Rd);
  if(up){p.line(17,5,13,1,K,3);p.rect(10,0,5,4,K);p.rect(11,1,3,2,E)}
  p.rect(18,3,14,5,K);p.rect(19,4,12,3,B);p.rect(19,4,12,1,E);for(let x=21;x<31;x+=3)p.dot(x,6,'#000');
  p.rect(31,3,4,5,K);p.rect(32,4,2,3,E);p.rect(35,4,1,3,hot?O:'#5a1a10');
  if(fr==='S'){p.rect(36,3,3,5,O);p.rect(39,4,2,3,PAL.yellow)}
  // helmet + visor slit
  p.ell(24+ln,18,5.5,4.2,K);p.ell(24+ln,17.6,4.9,3.7,'#5a6274');p.ell(24.6+ln,18.2,4.5,3.3,B2);p.line(20+ln,18,23+ln,18,E);
  p.rect(26+ln,15,2,7,'#000');p.rect(27+ln,16,1,5,Rd);p.dot(27+ln,18,Rg);
  return c})}

// fr (animation frame, unarmed poses): '' idle · L left jab · R right jab · G both arms forward (grab/shove) · U fists raised back
function charSprite(type,pose,fr=''){return spr('c'+type+pose+fr,()=>{
  const c=mk(32,24),p=P(c),C=CHAR[type];
  if(type==='drone'){
    for(const[x,y]of[[7,6],[7,18],[17,6],[17,18]]){p.line(12,12,x,y,C.bodyD,2);p.ell(x,y,3.4,3.4,'rgba(200,210,230,.35)');p.dot(x,y,PAL.steel[1])}
    p.ell(12,12,4.2,4.2,C.bodyD);p.ell(12,12,3.2,3.2,C.body);p.rect(15,11,6,2,PAL.steel[3]);p.dot(14,12,PAL.red);p.dot(11,10,PAL.cyan);return c}
  if(type==='dog'){ // chrome mech-hound: servo legs, armoured hull, sensor bar instead of eyes
    const k=fr==='S'?2:0,J='#1a1d24';
    for(const[hx,hy,fx,fy]of[[8,9,5-k,4],[8,15,5+k,20],[15,9,18+k,4],[15,15,18-k,20]]){const mx=(hx+fx)/2+(fx>hx?1:-1),my=(hy+fy)/2;
      p.line(hx,hy,mx,my,PAL.steel[3],2);p.line(mx,my,fx,fy,PAL.steel[2]);p.dot(mx,my,J);p.dot(fx,fy,PAL.steel[1])}
    p.line(5,12,1,11,J,1);p.dot(1,11,PAL.red);                                   // cable tail
    p.rect(6,8,11,8,J);p.rect(7,9,9,6,C.bodyD);p.rect(8,9,7,5,C.body);           // hull
    p.rect(8,11,7,1,'#2a2f3a');p.rect(9,9,1,5,'#2a2f3a');p.rect(13,9,1,5,'#2a2f3a');// plate seams
    p.rect(8,12,7,1,PAL.cyan);                                                   // glowing spine
    p.rect(16,10,3,4,J);                                                         // neck piston
    p.rect(18,9,5,6,C.head);p.rect(18,9,5,1,PAL.steel[1]);p.rect(22,10,2,4,'#2a2f3a'); // angular snout
    p.rect(20,10,1,4,PAL.red);p.dot(20,9,'#ff8090');                              // sensor bar
    p.rect(23,11,1,2,'#c8cdd4');                                                  // jaw blades
    return c}
  const arm=(x0,y0,x1,y1)=>p.line(x0,y0,x1,y1,C.bodyD,2);
  const hand=(x,y,r=1.4,col=C.skin)=>p.ell(x,y,r,r,col);
  p.ell(11,12,3.7,6.7,C.bodyD);p.ell(11.6,12,3,6,C.body);
  if(C.trim){p.rect(10,6,3,1,C.trim);p.rect(10,17,3,1,C.trim)}
  if(type==='netrunner'){p.line(8,10,4,8,PAL.cyan);p.line(8,14,4,17,PAL.violet)}
  switch(pose){
    case 'fist':case 'hfist':case 'blades':case 'wire':{
      let T=[15,8],B=[15,16];
      if(fr==='L'){T=[20,11];B=[13,17]}else if(fr==='R'){T=[13,7];B=[20,13]}else if(fr==='G'){T=[19,9];B=[19,15]}else if(fr==='U'){T=[10,4];B=[10,20]}
      arm(12,7,T[0],T[1]);arm(12,17,B[0],B[1]);
      for(const[h,s]of[[T,-1],[B,1]]){const hx=h[0]+1,hy=h[1];
        if(pose==='hfist'){p.ell(hx+.5,hy,2.1,2.1,PAL.steel[2]);p.dot(hx+1,hy,PAL.cyan);p.line(h[0]-2,hy+s,h[0],hy+s,PAL.steel[1])}
        else hand(hx,hy);
        if(pose==='wire'){p.dot(hx+1,hy,PAL.cyan);p.line(hx+1,hy,hx+3,hy+s*2,shade(PAL.cyan,-.2))}
        if(pose==='blades'){const fw=fr==='U'?-1:1;p.line(hx-1,hy+s,hx-1+8*fw,hy+3*s*(fr==='L'||fr==='R'?.3:1),PAL.pink);
          p.line(hx-1,hy,hx-1+7*fw,hy+s*(fr==='L'||fr==='R'?.3:1),shade(PAL.pink,.55))}}
      break}
    case 'melee':arm(12,7,14,9);arm(12,17,16,16);hand(15,10);hand(17,16);break;
    case 'gun':arm(12,7,16,11);arm(12,17,16,13);hand(17,12,1.6);break;
    case 'long':arm(12,7,15,11);arm(12,17,18,13);hand(15.5,11.5);hand(19,12.5);break;
  }
  if(type==='thug'){p.ell(12,12,3.3,3.3,C.skin);p.ell(11.3,12,2.5,3,shade(C.skin,-.25))}
  else p.ell(12,12,3.3,3.3,C.head);
  if(type==='netrunner'){p.ell(11.5,12,3.6,3.8,'#22262f')} // hood
  if(C.visor){p.rect(14,10,2,4,C.visor);if(type==='player')p.dot(15,11,'#c8cdd4')}
  if(type==='heavy'){p.rect(18,2,3,20,PAL.steel[3]);p.rect(18,2,1,20,PAL.steel[1]);p.rect(20,2,1,20,'#20242c');p.rect(19,9,1,6,PAL.yellow)}
  if(type==='ganger'){p.line(9,12,15,12,C.hair,2)}
  if(type==='player'&&C.mohawk){p.line(9,12,15,12,C.mohawk,2)}
  return c})}
const HOLD={melee:{x:5,y:4},gun:{x:5,y:0},long:{x:3,y:0}};

// ---------- corpses (40x28, centre 20,14, lying on the back, head towards +x) ----------
// variant: whole | headless | crushed | upper | lower     pose: 0/1 = dead sprawl, 2 = knocked down (alive)
const GUTS='#c45a6c',GUTS_D='#7e2638',BRAIN='#e89aa8',BONE='#efe4d2';
function corpseSprite(type,variant,pose=0){return spr('k'+type+variant+pose,()=>{
  const c=mk(40,28),p=P(c),C=CHAR[type],B=PAL.blood;
  if(type==='drone'){p.ell(20,14,5,4.5,C.bodyD);p.ell(20,14,3.6,3.2,C.body);p.dot(23,14,'#300');p.line(15,12,10,8,C.bodyD,2);p.ell(9,7,3,3,'rgba(200,210,230,.3)');
    p.line(25,17,29,22,C.bodyD,2);p.dot(30,23,PAL.steel[1]);p.dot(12,20,PAL.steel[2]);p.dot(27,9,PAL.steel[2]);p.rect(18,13,3,1,'#111');return c}
  const ragged=(x,dir)=>{for(let y=6;y<=22;y++){p.dot(x+((y*7)%3)*dir,y,B[(y%3)+2]);if(y%4===0)p.dot(x+3*dir,y,GUTS)}
    p.line(x+dir,12,x+5*dir,10,GUTS,2);p.line(x+5*dir,10,x+7*dir,13,GUTS_D);p.dot(x+2*dir,16,BONE)};
  if(type==='dog'){ // wrecked mech-hound: scattered servo legs, oil, cracked hull
    const J='#1a1d24',OIL='#0d0b10';p.ell(18,15,10,5,'rgba(13,11,16,.75)');
    for(const[a,b2,c2,d2]of[[13,17,9,23],[17,17,17,25],[22,17,24,24],[24,11,29,6]]){p.line(a,b2,c2,d2,PAL.steel[3],2);p.dot(c2,d2,PAL.steel[1])}
    p.rect(11,10,13,8,J);p.rect(12,11,11,6,C.bodyD);p.rect(13,11,9,4,C.body);p.line(14,11,19,16,OIL);p.rect(13,14,9,1,'#0a3a40');
    if(variant==='headless'){p.ell(26,14,2,2,OIL);p.dot(26,13,PAL.yellow);p.dot(27,15,PAL.cyan)}
    else if(variant==='crushed'){p.ell(28,14,4,3,'#2a2f3a');p.dot(27,13,PAL.steel[1]);p.dot(30,15,PAL.red);p.dot(29,12,PAL.yellow)}
    else{p.rect(25,11,5,6,C.head);p.rect(25,11,5,1,PAL.steel[1]);p.rect(27,12,1,4,'#401018')}
    if(variant==='upper'){p.g.clearRect(0,0,18,28);p.line(18,10,18,18,PAL.yellow);p.dot(17,13,PAL.cyan)}
    if(variant==='lower'){p.g.clearRect(19,0,21,28);p.line(18,10,18,18,PAL.yellow);p.dot(19,15,PAL.cyan)}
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
    if(variant==='beaten'||variant==='pulp'){ // face caved in by fists
      p.ell(hx-.5,hy,2.4,2.6,variant==='pulp'?B[2]:B[3]);p.dot(hx,hy-2,B[1]);p.dot(hx,hy+1,B[1]);p.dot(hx-3,hy,B[4]);p.dot(hx+2,hy+3,B[3]);
      if(variant==='pulp'){p.dot(hx-1,hy-1,BONE);p.dot(hx+1,hy+1,BRAIN);p.dot(hx-4,hy+1,B[2]);p.dot(hx+3,hy-3,B[2])}}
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
      if(C.visor)p.rect(6,3,1,3,C.visor);if(C.hair)p.line(2,4,7,4,C.hair);if(type==='dog'){p.rect(6,4,2,2,PAL.red)}break;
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
const WSPR={katana:{gx:2,gy:2},pipe:{gx:2,gy:1},pistol:{gx:1,gy:2},shotgun:{gx:4,gy:2},smg:{gx:3,gy:2},whisper:{gx:1,gy:2},knives:{gx:1,gy:2},knife1:{gx:1,gy:1},frag:{gx:1,gy:1},emp:{gx:1,gy:1},baton:{gx:2,gy:1},chainblade:{gx:2,gy:3},revolver:{gx:1,gy:3},rail:{gx:3,gy:3},bolt:{gx:3,gy:5},smartsmg:{gx:3,gy:2},boltammo:{gx:1,gy:1}};
function weaponSprite(id){return spr('w'+id,()=>{let c,p;
  switch(id){
    case 'katana':c=mk(23,5);p=P(c);p.rect(0,1,4,3,'#1c1a1f');p.dot(1,2,'#3b3740');p.dot(3,2,'#3b3740');p.rect(4,0,1,5,'#5d5864');
      p.line(5,2,21,2,PAL.steel[1]);p.line(5,3,20,3,PAL.steel[2]);p.dot(22,2,PAL.steel[0]);break;
    case 'pipe':c=mk(17,3);p=P(c);p.rect(0,0,17,3,PAL.steel[3]);p.rect(0,0,17,1,PAL.steel[2]);p.rect(0,0,3,3,'#4a3a2a');p.rect(15,0,2,3,PAL.steel[2]);break;
    case 'pistol':c=mk(10,5);p=P(c);p.rect(0,1,9,3,'#23232e');p.rect(2,1,8,1,PAL.steel[2]);p.dot(9,2,'#111');p.rect(3,3,4,1,PAL.cyan);break;
    case 'shotgun':c=mk(18,5);p=P(c);p.rect(0,1,5,3,'#6a4028');p.rect(5,1,5,3,'#24242e');p.rect(10,1,8,2,PAL.steel[2]);p.rect(11,3,5,1,'#7b4a2f');p.dot(7,2,PAL.pink);break;
    case 'whisper':c=mk(15,5);p=P(c);p.rect(0,1,8,3,'#23232e');p.rect(2,1,6,1,PAL.steel[2]);p.rect(8,1,7,3,'#3a3f4a');p.rect(8,1,7,1,'#555b68');p.dot(14,2,'#111');p.rect(3,3,3,1,PAL.violet);break;
    case 'knife1':c=mk(8,3);p=P(c);p.rect(0,1,3,1,'#2a2228');p.line(3,1,7,1,PAL.steel[0]);p.dot(3,0,PAL.steel[2]);p.dot(3,2,PAL.steel[2]);break;
    case 'knives':c=mk(9,5);p=P(c);for(let i=0;i<3;i++){p.rect(0,i*2,3,1,'#2a2228');p.line(3,i*2,8-i,i*2,PAL.steel[i?1:0])}break;
    case 'frag':c=mk(6,6);p=P(c);p.ell(3,3,2.6,2.6,'#3c5a2a');p.rect(1,2,4,1,'#2a4020');p.rect(2,0,2,1,PAL.steel[2]);p.dot(4,0,PAL.yellow);break;
    case 'emp':c=mk(6,6);p=P(c);p.ell(3,3,2.6,2.6,'#1d2a3c');p.rect(1,3,4,1,PAL.cyan);p.rect(2,0,2,1,PAL.steel[2]);p.dot(3,2,'#d8fbff');break;
    case 'baton':c=mk(15,4);p=P(c);p.rect(0,1,5,2,'#1c1a1f');p.rect(5,1,9,2,'#2a2f3a');p.rect(5,1,9,1,PAL.steel[2]);p.dot(14,1,PAL.cyan);p.dot(14,2,'#d8fbff');p.dot(9,2,PAL.cyan);break;
    case 'chainblade':c=mk(21,6);p=P(c);p.rect(0,2,4,2,'#1c1a1f');p.rect(4,1,3,4,'#3a2a20');p.rect(7,1,13,4,PAL.steel[3]);p.rect(8,2,11,2,PAL.steel[1]);
      for(let x=7;x<20;x+=2){p.dot(x,0,'#c8cdd4');p.dot(x+1,5,'#c8cdd4')}p.dot(5,2,PAL.orange);break;
    case 'revolver':c=mk(12,6);p=P(c);p.rect(0,2,3,3,'#5a3a24');p.ell(5,3,2.2,2.2,PAL.steel[2]);p.rect(6,2,6,2,PAL.steel[1]);p.rect(6,2,6,1,'#e0e4ea');p.dot(11,3,'#111');p.dot(5,3,PAL.steel[3]);break;
    case 'rail':c=mk(22,6);p=P(c);p.rect(0,2,5,3,'#1c1a1f');p.rect(5,1,8,4,'#2a2f3a');p.rect(13,2,9,1,PAL.steel[2]);p.rect(13,4,9,1,PAL.steel[2]);
      for(let x=7;x<13;x+=2)p.dot(x,2,PAL.cyan);p.dot(21,3,'#9fe8f2');break;
    case 'bolt':c=mk(16,10);p=P(c);p.rect(0,4,6,2,'#3a2a20');p.rect(6,4,8,2,'#2a2f3a');p.line(11,0,13,5,PAL.steel[2]);p.line(11,9,13,5,PAL.steel[2]);
      p.line(11,0,11,9,'#8d96a3');p.rect(8,4,8,1,'#c8cdd4');p.dot(15,4,PAL.red);break;
    case 'boltammo':c=mk(9,3);p=P(c);p.rect(0,1,7,1,'#c8cdd4');p.dot(8,1,PAL.red);p.dot(0,0,'#8d96a3');p.dot(0,2,'#8d96a3');break;
    case 'smartsmg':c=mk(14,6);p=P(c);p.rect(0,1,10,3,'#20262e');p.rect(5,4,2,2,'#1a1d24');p.rect(10,2,4,1,PAL.steel[2]);p.rect(2,1,6,1,PAL.lime);p.dot(9,2,PAL.lime);p.rect(0,1,2,3,'#3a4050');break;
    case 'smg':c=mk(14,6);p=P(c);p.rect(0,1,10,3,'#262b36');p.rect(5,4,2,2,'#1a1d24');p.rect(10,2,4,1,PAL.steel[2]);p.dot(3,2,PAL.red);p.rect(0,1,2,3,'#3a4050');break;
  }
  return c})}

// ---------- car (facing +x) ----------
function missileSprite(){return spr('missile',()=>{const c=mk(7,3),p=P(c);p.rect(0,0,6,3,'#8d95a3');p.rect(5,1,2,1,PAL.red);p.rect(0,0,1,3,PAL.orange);return c})}
// car models (facing +x, 46x24, centre 23,12) — model, paint and neon come from the garage
const CAR_MODELS={coupe:'COUPE',muscle:'MUSCLE',van:'VAN'};
function carSprite(model,paint,neon){const S=typeof STYLE!=='undefined'?STYLE:{};model=model||S.car||'coupe';paint=paint||S.paint||'#2d1150';neon=neon||S.neon||PAL.pink;
  return spr('car'+model+paint+neon,()=>{const c=mk(46,24),p=P(c),dk=shade(paint,-.4),lt=shade(paint,.25),gl='#0b3a4a',T='#0d0b12';
  const wheels=xs=>{for(const x of xs){p.rect(x,0,7,3,T);p.rect(x,21,7,3,T)}};
  if(model==='van'){wheels([5,33]);p.rect(1,2,44,20,dk);p.rect(2,3,42,18,paint);p.rect(4,4,30,16,lt);p.rect(4,4,30,1,shade(paint,.4));
    p.rect(35,4,5,16,gl);p.dot(37,6,'#7ff');p.rect(4,11,30,1,dk);p.rect(2,20,42,1,neon);p.rect(2,3,42,1,neon);
    p.rect(44,4,1,4,PAL.yellow);p.rect(44,16,1,4,PAL.yellow);p.rect(1,4,1,4,PAL.red);p.rect(1,16,1,4,PAL.red)}
  else if(model==='muscle'){wheels([4,33]);p.rect(1,2,44,20,dk);p.rect(2,3,42,18,paint);
    p.rect(8,5,13,14,lt);p.rect(19,5,5,14,gl);p.rect(6,6,3,12,gl);p.dot(21,7,'#7ff');
    p.rect(2,9,43,2,neon);p.rect(2,13,43,2,neon);p.rect(26,8,12,8,shade(paint,-.15));p.rect(30,10,4,4,T);
    p.rect(1,3,2,18,shade(paint,-.6));p.rect(44,4,1,4,PAL.yellow);p.rect(44,16,1,4,PAL.yellow);p.rect(1,5,1,3,PAL.red);p.rect(1,16,1,3,PAL.red)}
  else{wheels([5,32]);p.rect(2,2,42,20,dk);p.rect(3,3,40,18,paint);
    p.rect(12,4,18,16,lt);p.rect(27,4,5,16,gl);p.rect(9,5,4,14,gl);p.dot(29,6,'#7ff');p.dot(28,7,'#7ff');
    p.rect(3,11,40,1,neon);p.rect(3,3,40,1,shade(paint,.25));
    p.rect(43,4,1,4,PAL.yellow);p.rect(43,16,1,4,PAL.yellow);p.rect(2,4,1,3,PAL.red);p.rect(2,17,1,3,PAL.red)}
  return c})}

// ---------- implant icons 16x16 ----------
function implantIcon(id){if(IMPLANTS[id]&&IMPLANTS[id].slot==='deck')return spr('i'+id,()=>deckIcon(id));return spr('i'+id,()=>{const c=mk(16,16),p=P(c);
  switch(id){
    case 'chrono':p.rect(3,1,10,2,PAL.steel[2]);p.rect(3,13,10,2,PAL.steel[2]);
      for(let y=3;y<8;y++){p.rect(4+(y-3),y,8-2*(y-3),1,PAL.cyan)}for(let y=8;y<13;y++){p.rect(4+(12-y),y,8-2*(12-y),1,y>10?PAL.lime:'#0b3a4a')}
      p.dot(7,8,PAL.lime);p.dot(8,8,PAL.lime);break;
    case 'reflex':p.line(10,0,4,8,PAL.yellow,2);p.line(4,8,11,8,PAL.yellow,2);p.line(11,8,5,15,PAL.yellow,2);p.dot(10,1,'#fff');break;
    case 'scythe':p.line(2,14,6,9,PAL.steel[2],2);p.line(6,9,9,4,PAL.pink,2);p.line(9,4,14,2,PAL.pink);p.line(7,8,12,3,'#ffb3cc');p.dot(14,2,'#fff');break;
    case 'hydraulic':p.ell(8,8,5,5,PAL.steel[2]);p.ell(8,8,3.5,3.5,PAL.steel[1]);p.rect(3,6,10,1,PAL.steel[3]);p.rect(3,9,10,1,PAL.steel[3]);
      p.rect(1,12,4,3,PAL.cyan);p.rect(11,12,4,3,PAL.cyan);break;
    case 'monowire':p.rect(1,11,5,4,PAL.steel[2]);p.dot(5,12,PAL.cyan);for(let i=0;i<12;i++){const x=5+i,y=12-Math.round(Math.sin(i*.6)*4+i*.35);p.dot(x,y,i%3?PAL.cyan:'#d8fbff')}break;
    case 'ghost':p.ell(8,8,7,4,'#0b3a4a');p.ell(8,8,3.5,3.5,PAL.cyan);p.ell(8,8,1.5,1.5,'#000');p.dot(9,7,'#fff');p.line(0,8,1,8,PAL.cyan);p.line(14,8,15,8,PAL.cyan);break;
    case 'dermal':p.line(8,1,14,4,PAL.violet,2);p.line(14,4,14,11,PAL.violet,2);p.line(14,11,8,15,PAL.violet,2);p.line(8,15,2,11,PAL.violet,2);
      p.line(2,11,2,4,PAL.violet,2);p.line(2,4,8,1,PAL.violet,2);p.ell(8,8,3,3,shade(PAL.violet,-.4));p.dot(8,8,'#fff');break;
  }
  return c})}

// ---------- effect sprites ----------
// muzzle flash, origin at left-middle, pointing +x
function muzzleSprite(big,f){return spr('mz'+big+f,()=>{const w=big?17:12,h=big?11:9,c=mk(w,h),p=P(c),m=(h-1)/2;
  const L=f?w-3:w-1;
  p.line(0,m,L,m,PAL.yellow,1);p.line(1,m-1,L-3,m-1,PAL.orange);p.line(1,m+1,L-3,m+1,PAL.orange);
  p.line(2,m,4,m-(big?5:4),PAL.orange);p.line(2,m,4,m+(big?5:4),PAL.orange);
  if(big){p.line(5,m,9,m-4,PAL.yellow);p.line(5,m,9,m+4,PAL.yellow)}
  p.ell(2.5,m+.5,big?2.6:2,big?2.6:2,'#fff6c0');p.line(0,m,L-4,m,'#ffffff');c.noOutline=1;return c})}
// sight cone as a hard-edged pixel wedge (centre r,r, facing +x)
function coneSprite(r,half,col,edge){return spr('cone'+r+half+col,()=>{const c=mk(r*2+1,r*2+1),g=c.getContext('2d');
  for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){const d=Math.hypot(x,y);if(d>r||d<3)continue;const a=Math.abs(Math.atan2(y,x));if(a>half)continue;
    const rim=d>r-1.2||a>half-1.2/Math.max(d,1);if(!rim&&((x+y)&1))continue;g.fillStyle=rim?edge:col;g.fillRect(x+r,y+r,1,1)}
  c.noOutline=1;return c})}
function ringSprite(r,col){return spr('ring'+r+col,()=>{const c=mk(r*2+3,r*2+3),g=c.getContext('2d');g.fillStyle=col;
  for(let y=-r-1;y<=r+1;y++)for(let x=-r-1;x<=r+1;x++){const d=Math.hypot(x,y);if(Math.abs(d-r)<.5)g.fillRect(x+r+1,y+r+1,1,1)}c.noOutline=1;return c})}
function arrowSprite(col){return spr('arr'+col,()=>{const c=mk(8,9),p=P(c);for(let x=0;x<8;x++){const h=Math.round((7-x)/2);p.rect(x,4-h,1,h*2+1,col)}return c})}
function doorSprite(len){return spr('door'+len,()=>{const c=mk(len,3),p=P(c);p.rect(0,0,len,3,'#2b1d40');p.rect(0,0,len,1,PAL.violet);p.dot(len-3,1,PAL.yellow);p.rect(0,0,2,3,PAL.steel[3]);return c})}

// cyberdeck + quickhack icons 16x16
function deckIcon(id){const c=mk(16,16),p=P(c),col={paraline:PAL.cyan,overclock:PAL.yellow,blackice:PAL.violet,tempest:PAL.red}[id];
  if(id==='tempest'){p.rect(1,3,14,10,'#2a0a12');p.rect(2,4,12,6,'#14040a');p.line(9,4,6,7,PAL.red);p.line(6,7,9,7,PAL.red);p.line(9,7,6,10,PAL.red);
    p.rect(2,11,12,1,PAL.red);p.dot(13,4,'#fff');p.rect(1,2,14,1,PAL.red);return c}
  p.rect(1,3,14,10,'#14202a');p.rect(2,4,12,6,'#062028');p.rect(3,5,10,4,shade(col,-.55));
  for(let i=0;i<5;i++)p.rect(3+i*2,6+(i%2),1,2,col);p.rect(2,11,12,1,col);p.dot(13,4,PAL.red);
  if(id==='blackice'){p.rect(1,2,14,1,col);p.rect(1,13,14,1,col)}if(id==='overclock'){p.line(10,1,8,5,PAL.yellow);p.line(8,5,11,5,PAL.yellow)}
  return c}
function hackIcon(id){return spr('h'+id,()=>{const c=mk(16,16),p=P(c),C=PAL.cyan;
  switch(id){
    case 'short':p.line(9,1,5,8,C,2);p.line(5,8,11,8,C,2);p.line(11,8,6,15,C,2);p.dot(4,3,PAL.yellow);p.dot(12,12,PAL.yellow);break;
    case 'glitch':p.rect(2,6,10,3,C);p.rect(5,9,2,4,C);p.dot(13,7,PAL.yellow);p.dot(14,5,PAL.orange);p.dot(14,9,PAL.orange);p.dot(15,7,PAL.yellow);break;
    case 'reboot':p.ell(8,8,6,3.5,C);p.ell(8,8,2.4,2.4,'#062028');p.line(2,13,14,3,PAL.red,2);break;
    case 'berserk':p.ell(8,8,5,5,PAL.red);p.rect(5,6,2,2,'#000');p.rect(9,6,2,2,'#000');p.rect(5,10,6,1,'#000');p.dot(6,11,'#fff');p.dot(9,11,'#fff');break;
    case 'loop':for(let a=.4;a<5.9;a+=.3)p.dot(8+Math.cos(a)*5,8+Math.sin(a)*5,C);p.line(13,5,13,9,C);p.line(11,7,13,9,C);p.rect(6,6,4,4,PAL.red);break;
    case 'friendly':p.ell(8,8,5,5,PAL.lime);p.rect(5,7,6,2,'#062028');p.rect(10,5,5,2,PAL.steel[2]);break;
    case 'shutdown':p.line(8,1,8,7,C,2);for(let a=-.9;a<4.1;a+=.25)p.dot(8+Math.cos(a-1.57)*6,9+Math.sin(a-1.57)*6,C);break;
    case 'lockdown':p.rect(4,7,8,7,C);p.rect(5,3,1,4,C);p.rect(10,3,1,4,C);p.rect(5,2,6,1,C);p.rect(7,9,2,3,'#062028');break;
    case 'overload':p.ell(8,8,6,6,PAL.yellow);p.ell(8,8,3,3,'#fff');for(const[a,b]of[[0,-7],[7,0],[0,7],[-7,0]])p.dot(8+a,8+b,PAL.yellow);break;
    case 'detonate':p.ell(8,9,5,5,'#2a2a2a');p.line(11,4,14,1,PAL.orange);p.dot(14,1,PAL.yellow);p.dot(15,0,'#fff');p.dot(6,7,'#888');break;
    case 'storm':for(const[x0,y0,x1,y1]of[[8,0,5,6],[5,6,10,7],[10,7,6,15],[10,7,15,11],[5,6,1,10]])p.line(x0,y0,x1,y1,PAL.red,x0===8?2:1);p.dot(8,0,'#fff');p.dot(6,15,'#ffb0b0');break;
    case 'ping':p.ell(8,8,1.5,1.5,C);for(const r of[4,7])for(let a=0;a<6.28;a+=.35)p.dot(8+Math.cos(a)*r,8+Math.sin(a)*r,C);break;
  }
  return c})}

// scale a sprite up for HTML use
function spriteURL(c,s=4){const o=mk(c.width*s,c.height*s),g=o.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(c,0,0,o.width,o.height);return o.toDataURL()}
