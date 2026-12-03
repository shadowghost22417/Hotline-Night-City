'use strict';
// HOTLINE NC — test floor map, collision, line of sight, path finding, baked floor + light
const TS=16;
// # wall  G glass  B street barrier  D door  . floor  , street  S start  X car/exit
// enemies: T thug  P ganger (pistol)  M merc (smg)  H cyber-dog      items: k katana  w pipe  s shotgun  p pistol  u smg
const MAP=[
  '########################################',
  '#...........#............#.............#',
  '#..T........#.....P......G......M......#',
  '#...........#............G.............#',
  '#.....k.....D............G.............#',
  '#...........#............#......w......#',
  '#...........#....T.......#.............#',
  '######D######............#####D#########',
  '#...........#######D######.............#',
  '#......................................#',
  '#...H..................................#',
  '#...........#####GGG######.............#',
  '######D######............#####D#########',
  '#...........#............#.............#',
  '#....P......D.....M......D......P......#',
  '#...........#............#.............#',
  '#.....s.....#............#......T......#',
  '#...........#............#.............#',
  '###################D####################',
  'B,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,B',
  'B,,,,,,,,,,,,,,,,,,S,,,,,,,,,,,,,,,,,,,B',
  'B,,,X,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,B',
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
];
const ENEMY_CH={T:'thug',P:'ganger',M:'merc',H:'dog'};
const ITEM_CH={k:'katana',w:'pipe',s:'shotgun',p:'pistol',u:'smg'};

function buildLevel(){
  const h=MAP.length,w=MAP[0].length,n=w*h;
  const L={w,h,grid:new Uint8Array(n),street:new Uint8Array(n),door:new Uint8Array(n),region:new Int16Array(n).fill(-1),
    doors:[],spawns:[],items:[],glass:[],start:{x:0,y:0},exit:{x:0,y:0},regions:0};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const ch=MAP[y][x]||'#',i=y*w+x,cx=x*TS+8,cy=y*TS+8;
    if(ch==='#')L.grid[i]=1;
    else if(ch==='G'){L.grid[i]=2;L.glass.push({x,y,i})}
    else if(ch==='B')L.grid[i]=3;
    else if(ch===','){L.street[i]=1}
    else if(ch==='S'){L.street[i]=1;L.start={x:cx,y:cy}}
    else if(ch==='X'){L.street[i]=1;L.exit={x:cx,y:cy}}
    else if(ch==='D'){L.door[i]=1}
    else if(ENEMY_CH[ch])L.spawns.push({type:ENEMY_CH[ch],x:cx,y:cy});
    else if(ITEM_CH[ch])L.items.push({id:ITEM_CH[ch],x:cx,y:cy});
  }
  const solidCh=(x,y)=>{const c=(MAP[y]||'')[x];return c==='#'||c==='G'||c==='B'||c===undefined};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(MAP[y][x]==='D'){
    if(solidCh(x-1,y)&&solidCh(x+1,y))L.doors.push({hx:x*TS,hy:y*TS+8,a0:0,a:0,av:0,len:15,byP:0,tx:x,ty:y});
    else L.doors.push({hx:x*TS+8,hy:y*TS,a0:Math.PI/2,a:Math.PI/2,av:0,len:15,byP:0,tx:x,ty:y});
  }
  // rooms = flood fill of interior floor (doors separate rooms)
  for(let i=0;i<n;i++){
    if(L.grid[i]!==0||L.street[i]||L.door[i]||L.region[i]>=0)continue;
    const id=L.regions++,st=[i];L.region[i]=id;
    while(st.length){const c=st.pop(),cx=c%w,cy=(c/w)|0;
      for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const ni=ny*w+nx;
        if(L.grid[ni]===0&&!L.street[ni]&&!L.door[ni]&&L.region[ni]<0){L.region[ni]=id;st.push(ni)}}}
  }
  return L;
}
function tileAt(L,tx,ty){if(tx<0||ty<0||tx>=L.w||ty>=L.h)return 1;return L.grid[ty*L.w+tx]}
function tileAtW(L,x,y){return tileAt(L,Math.floor(x/TS),Math.floor(y/TS))}

// ---------- geometry ----------
function doorEnd(d){return[d.hx+Math.cos(d.a)*d.len,d.hy+Math.sin(d.a)*d.len]}
function segClosest(ax,ay,bx,by,px,py){const vx=bx-ax,vy=by-ay;const t=clamp(((px-ax)*vx+(py-ay)*vy)/(vx*vx+vy*vy||1),0,1);return[ax+vx*t,ay+vy*t]}
function segInter(ax,ay,bx,by,cx,cy,dx,dy){
  const r1x=bx-ax,r1y=by-ay,r2x=dx-cx,r2y=dy-cy,den=r1x*r2y-r1y*r2x;if(Math.abs(den)<1e-9)return-1;
  const t=((cx-ax)*r2y-(cy-ay)*r2x)/den,u=((cx-ax)*r1y-(cy-ay)*r1x)/den;return(t>=0&&t<=1&&u>=0&&u<=1)?t:-1}
function hitDoor(doors,x0,y0,x1,y1){for(const d of doors){const[ex,ey]=doorEnd(d);if(segInter(x0,y0,x1,y1,d.hx,d.hy,ex,ey)>=0)return d}return null}

function collideTiles(L,e,r){
  let hit=false;
  for(let k=0;k<2;k++){
    const x0=Math.floor((e.x-r)/TS),x1=Math.floor((e.x+r)/TS),y0=Math.floor((e.y-r)/TS),y1=Math.floor((e.y+r)/TS);
    for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){
      if(tileAt(L,tx,ty)===0)continue;
      const cx=clamp(e.x,tx*TS,tx*TS+TS),cy=clamp(e.y,ty*TS,ty*TS+TS),dx=e.x-cx,dy=e.y-cy,d2=dx*dx+dy*dy;
      if(d2>=r*r)continue;hit=true;
      if(d2>1e-6){const d=Math.sqrt(d2);e.x+=dx/d*(r-d);e.y+=dy/d*(r-d)}
      else{const l=e.x-tx*TS,ri=tx*TS+TS-e.x,t=e.y-ty*TS,b=ty*TS+TS-e.y,m=Math.min(l,ri,t,b);
        if(m===l)e.x=tx*TS-r;else if(m===ri)e.x=tx*TS+TS+r;else if(m===t)e.y=ty*TS-r;else e.y=ty*TS+TS+r}
    }
  }
  return hit;
}
// line of sight: walls block, glass doesn't, doors do
function los(L,doors,x0,y0,x1,y1){
  const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy),n=Math.ceil(d/4);
  for(let i=1;i<n;i++){const t=i/n;if(tileAtW(L,x0+dx*t,y0+dy*t)===1)return false}
  return!hitDoor(doors,x0,y0,x1,y1);
}

// ---------- A* on the tile grid ----------
const DIRS8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
function findPath(L,sx,sy,gx,gy){
  const w=L.w,h=L.h,s=Math.floor(sy/TS)*w+Math.floor(sx/TS),t=Math.floor(gy/TS)*w+Math.floor(gx/TS);
  if(s===t)return[];if(t<0||t>=w*h||L.grid[t]!==0)return null;
  const g=new Float32Array(w*h).fill(1e9),f=new Float32Array(w*h).fill(1e9),from=new Int32Array(w*h).fill(-1),closed=new Uint8Array(w*h);
  const tx=t%w,ty=(t/w)|0,hf=i=>Math.hypot(i%w-tx,((i/w)|0)-ty);
  const open=[s];g[s]=0;f[s]=hf(s);let it=0;
  while(open.length&&it++<3000){
    let bi=0;for(let k=1;k<open.length;k++)if(f[open[k]]<f[open[bi]])bi=k;
    const cur=open[bi];open[bi]=open[open.length-1];open.pop();
    if(cur===t)break;if(closed[cur])continue;closed[cur]=1;
    const cx=cur%w,cy=(cur/w)|0;
    for(const[dx,dy]of DIRS8){const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const ni=ny*w+nx;
      if(L.grid[ni]!==0||closed[ni])continue;
      if(dx&&dy&&(L.grid[cy*w+nx]!==0||L.grid[ny*w+cx]!==0||L.door[ni]||L.door[cur]))continue;
      const ng=g[cur]+(dx&&dy?1.414:1);if(ng<g[ni]){g[ni]=ng;f[ni]=ng+hf(ni);from[ni]=cur;open.push(ni)}}
  }
  if(from[t]<0)return null;
  const path=[];let c=t;while(c!==s&&c>=0){path.push({x:(c%w)*TS+8,y:((c/w)|0)*TS+8});c=from[c]}
  return path.reverse();
}

// ---------- baking ----------
function hash2(x,y){let h=x*374761393+y*668265263;h=(h^(h>>13))*1274126177;return((h^(h>>16))>>>0)/4294967296}
function bakeLevel(L){
  const c=mk(L.w*TS,L.h*TS),p=P(c),g=p.g;
  const STY=[
    (x,y)=>{for(let j=0;j<2;j++)for(let i=0;i<2;i++)p.rect(x+i*8,y+j*8,8,8,((i+j)&1)?'#2c2142':'#191227')},
    (x,y)=>{p.rect(x,y,16,16,'#36102c');for(let j=0;j<16;j+=2)for(let i=(j/2)%2;i<16;i+=2)p.dot(x+i,y+j,'#43153a')},
    (x,y,tx,ty)=>{p.rect(x,y,16,16,'#2a1912');for(let j=0;j<16;j+=4){p.rect(x,y+j,16,1,'#1c100b');p.rect(x+((ty*7+j*5+tx*3)%16),y+j,1,4,'#1c100b')}},
    (x,y,tx,ty)=>{p.rect(x,y,16,16,'#0d262c');p.rect(x,y,16,1,'#06161a');p.rect(x,y,1,16,'#06161a');
      if(hash2(tx,ty)<.5)p.dot(x+5,y+7,'#15394a');p.dot(x+11,y+3,'#123540')},
  ];
  const streetTop=MAP.findIndex(r=>r.includes(','));
  const regAt=(tx,ty)=>{const i=ty*L.w+tx;if(L.region[i]>=0)return L.region[i];
    for(const[dx,dy]of[[0,-1],[-1,0],[0,1],[1,0]]){const nx=tx+dx,ny=ty+dy;if(nx>=0&&ny>=0&&nx<L.w&&ny<L.h&&L.region[ny*L.w+nx]>=0)return L.region[ny*L.w+nx]}return 0};
  for(let ty=0;ty<L.h;ty++)for(let tx=0;tx<L.w;tx++){
    const i=ty*L.w+tx,v=L.grid[i],x=tx*TS,y=ty*TS;
    if(L.street[i]||v===3){
      p.rect(x,y,16,16,'#16121c');
      for(let k=0;k<6;k++){const r=hash2(tx*7+k,ty*13+k);p.dot(x+Math.floor(r*16),y+Math.floor(hash2(tx+k,ty)*16),r<.5?'#1e1926':'#0f0c14')}
      if(ty===streetTop){p.rect(x,y,16,16,'#241f2e');p.rect(x+15,y,1,16,'#1a1622');p.rect(x,y+15,16,1,'#0e0b13')}
      if(ty===streetTop+2&&tx%3===0)p.rect(x+2,y-1,10,2,'#a8902a');
      if(v===3){p.rect(x,y+5,16,6,'#111');for(let k=0;k<16;k++)if(((k+tx*16)>>2)&1)p.rect(x+k,y+6,1,4,'#d4b200');}
    }else if(v===0||v===2){const st=regAt(tx,ty)%STY.length;STY[st](x,y,tx,ty)}
  }
  // drop shadows from walls
  g.fillStyle='rgba(0,0,0,.42)';
  for(let ty=0;ty<L.h;ty++)for(let tx=0;tx<L.w;tx++){
    if(tileAt(L,tx,ty)===1||L.grid[ty*L.w+tx]===3)continue;
    if(tileAt(L,tx,ty-1)===1)g.fillRect(tx*TS,ty*TS,TS,4);
    if(tileAt(L,tx-1,ty)===1)g.fillRect(tx*TS,ty*TS,4,TS);
  }
  // walls
  for(let ty=0;ty<L.h;ty++)for(let tx=0;tx<L.w;tx++){
    if(L.grid[ty*L.w+tx]!==1)continue;const x=tx*TS,y=ty*TS;
    p.rect(x,y,16,16,'#120b20');p.rect(x+1,y+1,14,14,'#1a1230');
    if(hash2(tx,ty)<.15)p.rect(x+4,y+6,6,1,'#22183e');
    const open=(dx,dy)=>{const v=tileAt(L,tx+dx,ty+dy);return v!==1};
    const outer=(dx,dy)=>{const nx=tx+dx,ny=ty+dy;return nx<0||ny<0||nx>=L.w||ny>=L.h||L.street[ny*L.w+nx]};
    const col=(dx,dy)=>outer(dx,dy)?PAL.pink:PAL.violet;
    if(open(0,-1)&&ty>0)p.rect(x,y,16,1,col(0,-1));
    if(open(0,1)&&ty<L.h-1)p.rect(x,y+15,16,1,col(0,1));
    if(open(-1,0)&&tx>0)p.rect(x,y,1,16,col(-1,0));
    if(open(1,0)&&tx<L.w-1)p.rect(x+15,y,1,16,col(1,0));
  }
  // neon sign above the entrance
  const sx=19*TS-8,sy=18*TS+3;p.rect(sx,sy,32,9,'#0b0612');
  g.fillStyle=PAL.cyan;g.font='bold 8px monospace';g.textBaseline='top';g.fillText('HOTEL',sx+3,sy+1);
  return c;
}
function bakeLight(L){
  const c=mk(L.w*TS,L.h*TS),g=c.getContext('2d');
  const cols=['255,42,109','5,217,232','177,74,237','255,138,61','125,255,106','255,42,109','5,217,232'];
  const sum=[];for(let i=0;i<L.w*L.h;i++){const r=L.region[i];if(r<0)continue;const s=sum[r]||(sum[r]={x:0,y:0,n:0});s.x+=i%L.w;s.y+=(i/L.w)|0;s.n++}
  sum.forEach((s,r)=>{if(!s)return;const cx=(s.x/s.n)*TS+8,cy=(s.y/s.n)*TS+8,rad=Math.max(50,Math.sqrt(s.n)*TS*.75);
    const gr=g.createRadialGradient(cx,cy,4,cx,cy,rad);gr.addColorStop(0,`rgba(${cols[r%cols.length]},.34)`);gr.addColorStop(1,`rgba(${cols[r%cols.length]},0)`);
    g.fillStyle=gr;g.fillRect(cx-rad,cy-rad,rad*2,rad*2)});
  const top=MAP.findIndex(r=>r.includes(','));
  for(let x=3;x<L.w;x+=7){const cx=x*TS,cy=top*TS+4,rad=48,col=x%2?'5,217,232':'255,42,109';
    const gr=g.createRadialGradient(cx,cy,2,cx,cy,rad);gr.addColorStop(0,`rgba(${col},.4)`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;g.fillRect(cx-rad,cy-rad,rad*2,rad*2)}
  return c;
}
