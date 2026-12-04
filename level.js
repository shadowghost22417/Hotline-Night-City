'use strict';
// HOTLINE NC — test floor map, collision, line of sight, path finding, baked floor + light
const TS=16;
// # wall  G glass  B street barrier  D door  . floor  , street  S start  X car/exit  U stairs up  V stairs down
// furniture (blocks movement, not sight or bullets): % plant  C couch  J arcade cabinet  K desk  O table  = bar counter
// hackable devices: Y wall camera  Z wall turret  Q terminal  A vending machine
// items: h silenced pistol  n throwing knives  g frag grenade  m EMP grenade
// _ dance floor (lit tiles)
// enemies: I informant (interrogate him)  R boss (security chief)  T thug  P ganger (pistol)  M merc (smg)  H cyber-dog  F drone  E heavy (riot shield)  N netrunner      items: k katana  w pipe  s shotgun  p pistol  u smg
// missions: every floor is a 40-wide ASCII map. U leads to the next floor, V to the previous one.
const MISSIONS=[
  {id:'hotel',loot:[['revolver','baton'],['bolt']],name:'HOTEL PARADISO',sign:'HOTEL',theme:0,blurb:'Two floors of Saito muscle in a dying hotel.',
   floors:[[
    '########################################',
    '#%.....CCC..#..........%.#.....JJJ.....#',
    '#..T........#.....P......G......M......#',
    '#...........#..======....G.............#',
    '#.....k.....D............G.............#',
    '#.KK........#..O....O....#......w......#',
    '#...........#....T.......#............%#',
    '###Y##D######............#####D#########',
    '#...........#######D######.............#',
    '#%........A..............F............U#',
    '#...H.................................U#',
    '#...........#####GGG######.............#',
    '######D######............#####D#########',
    '#%..........#..CCCC......#............%#',
    '#....P......D.....M......D......P......#',
    '#..n........#............#...g.........#',
    '#.....s..O..#..O......O..#......T......#',
    '#CC.........#............#.....KKK.....#',
    '###################D####################',
    'B,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,B',
    'B,,,,,,,,,,,,,,,,,,S,,,,,,,,,,,,,,,,,,,B',
    'B,,,X,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,B',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  ],[
    '########################################',
    '#%..........#............#............%#',
    '#..KK.h.T...#....OO......#...JJJJ......#',
    '#...........#....OO..P...G.............#',
    '#..KKI......D............G.......N.....#',
    '#.....u.....#...C....C...G.............#',
    '#...........#....T.......#Q............#',
    '#####D####Y########D###########D########',
    '#.A.........F..........................#',
    '#.....%............H.............%....V#',
    '#.....................................V#',
    '#######D########GGGG#######D#####Z######',
    '#.............#..........#....m........#',
    '#..====....P..#....M.....#.....CCC.....#',
    '#.............D....O.....D......O....E.#',
    '#..O...T......#..........#.............#',
    '#.........p...#....O.....#..P..........#',
    '#%............#..........#............%#',
    '#.............#..........#.............#',
    '########################################',
  ]]},
  {id:'club',loot:[['chainblade','smartsmg'],['baton','rail']],name:'CLUB NEON VEIN',sign:'NEON VEIN',theme:1,blurb:'Dance floor, drones, dogs. VIP lounge upstairs.',
   floors:[[
    '########################################',
    '#JJJ.....#................#....====....#',
    '#........#..P.........F...#........M...#',
    '#..T.....D..._______......G............#',
    '#........#..._______......G..O.....O...#',
    '#..g.....#..._______..T...G............#',
    '#....%...#..._______......#...P.....%..#',
    '####D#####................#####D########',
    '#.........#Y####D######D###............#',
    '#..H......#...........#.....H......n...#',
    '#.........D.....T.....#...............U#',
    '#..%..A...#...........#...............U#',
    '#.........#..........C#................#',
    '######D############D########D###########',
    '#....%.....#..........#................#',
    '#..P.......D....M.....D....P....=====..#',
    '#.......s..#..........#.........T......#',
    '#..CC......#..O..O....#................#',
    '###################D####################',
    'B,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,B',
    'B,,,,,,,,,,,,,,,,,,S,,,,,,,,,,,,,,,,,,,B',
    'B,,,X,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,B',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  ],[
    '########################################',
    '#%.......#..........#........JJJJ......#',
    '#..E.....#....P.....G..................#',
    '#........D..........G.....N.......F....#',
    '#..====..#....O.....G..................#',
    '#........#..........#.........h........#',
    '###D######Y####D#####Z#####D############',
    '#......................................#',
    '#..F........________.........H........V#',
    '#...........________..................V#',
    '#..m........________.....T.............#',
    '######D########GGGG########D############',
    '#.........#.............#..............#',
    '#..P......D......M......D.....P....%...#',
    '#....u....#.............#..............#',
    '#..CCC....#...O....O....#.....====.....#',
    '#%..I.....#.............#..........E...#',
    '#.........#.....Q.......#..............#',
    '#.........#.............#..............#',
    '########################################',
  ]]},
  {id:'lab',loot:[['rail','bolt'],['smartsmg','chainblade'],['revolver']],name:'KESSLER BIOTECH',sign:'KESSLER',theme:2,blurb:'Cameras, turrets, netrunners. Their security chief waits on top.',
   floors:[[
    '########################################',
    '#%......#..............#...............#',
    '#..KK...D....P.........G....K.K....M...#',
    '#.......#..............G...............#',
    '#..KK...#.....OO.......G....K.K........#',
    '#...Q...#..............#...........%...#',
    '###Y#D######D######Y#####D##############',
    '#......................................#',
    '#..H.........F....................T...U#',
    '#.....................................U#',
    '#..%...........A.......................#',
    '#####D#########GGGGGG##########D########',
    '#.........#..................#.........#',
    '#..T......D.....M............D...P.....#',
    '#.........#.........=====....#.........#',
    '#..CC.....#.........T........#....n....#',
    '#.....p...#..................#..CC.....#',
    '###################D####################',
    'B,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,B',
    'B,,,,,,,,,,,,,,,,,,S,,,,,,,,,,,,,,,,,,,B',
    'B,,,X,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,B',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  ],[
    '########################################',
    '#......#.........#.........#..........%#',
    '#..N...D....M....G....P....D....E......#',
    '#......#.........G.........#...........#',
    '#..KK..#...Q.....G....OO...#..KK...g...#',
    '#......#.........#.........#...........#',
    '####D########D#########Z#######D########',
    '#......................................#',
    '#V.......F.....................H......U#',
    '#V....................................U#',
    '#.....................................m#',
    '######D###########D###########D#########',
    '#.........#...........#................#',
    '#..P......D....T......D.....M..........#',
    '#.........#...........#................#',
    '#....%....#....A......#.....N.....%....#',
    '#.........#...........#................#',
    '########################################',
  ],[
    '########################################',
    '#....#.................................#',
    '#.T..D.................................#',
    '#....#.....%...................%.......#',
    '######.................................#',
    '#....#..............R..................#',
    '#.N..D.................................#',
    '#....#..........E.........E............#',
    '######.................................#',
    '#V...D.....%...................%.......#',
    '#V...#.................................#',
    '########################################',
  ]]},
];
const ENEMY_CH={T:'thug',P:'ganger',M:'merc',H:'dog',F:'drone',E:'heavy',N:'netrunner',R:'boss',I:'informant'};
const ITEM_CH={k:'katana',w:'pipe',s:'shotgun',p:'pistol',u:'smg',h:'whisper',n:'knives',g:'frag',m:'emp'};
const FURN_CH='%CJKO=';

function buildLevel(MAP,M={}){
  const h=MAP.length,w=MAP[0].length,n=w*h;
  const L={w,h,grid:new Uint8Array(n),street:new Uint8Array(n),door:new Uint8Array(n),region:new Int16Array(n).fill(-1),
    doors:[],spawns:[],items:[],glass:[],furn:[],devs:[],stairTiles:[],stairs:[],dance:[],npcs:[],goal:null,bossIn:null,start:{x:0,y:0},exit:null,regions:0,map:MAP,
    theme:M.theme||0,sign:M.sign||'HOTEL'};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const ch=MAP[y][x]||'#',i=y*w+x,cx=x*TS+8,cy=y*TS+8;
    if(ch==='#')L.grid[i]=1;
    else if(ch==='G'){L.grid[i]=2;L.glass.push({x,y,i})}
    else if(ch==='B')L.grid[i]=3;
    else if(ch===','){L.street[i]=1}
    else if(ch==='S'){L.street[i]=1;L.start={x:cx,y:cy}}
    else if(ch==='X'){L.street[i]=1;L.exit={x:cx,y:cy}}
    else if(ch==='D'){L.door[i]=1}
    else if(FURN_CH.includes(ch)){L.grid[i]=4;L.furn.push({ch,x,y})}
    else if(ch==='Y'||ch==='Z'){L.grid[i]=1;L.devs.push({type:ch==='Y'?'camera':'turret',x,y})}
    else if(ch==='Q'||ch==='A'){L.grid[i]=4;L.devs.push({type:ch==='Q'?'terminal':'vending',x,y})}
    else if(ch==='U'||ch==='V'){L.stairTiles.push({x,y,up:ch==='U'})}
    else if(ch==='_'){L.dance.push({x,y})}
    else if(ch==='*'){L.goal={x:cx,y:cy}}
    else if(ch==='1'||ch==='3'){L.npcs.push({kind:ch,x:cx,y:cy})}
    else if(ch==='2'){L.street[i]=1;L.npcs.push({kind:ch,x:cx,y:cy})}
    else if(ch==='4'){L.street[i]=1;L.bossIn={x:cx,y:cy}}
    else if(ENEMY_CH[ch])L.spawns.push({type:ENEMY_CH[ch],x:cx,y:cy});
    else if(ITEM_CH[ch])L.items.push({id:ITEM_CH[ch],x:cx,y:cy});
  }
  const solidCh=(x,y)=>{const c=(MAP[y]||'')[x];return c==='#'||c==='G'||c==='B'||c==='Y'||c==='Z'||c===undefined};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(MAP[y][x]==='D'){
    if(solidCh(x-1,y)&&solidCh(x+1,y))L.doors.push({hx:x*TS,hy:y*TS+8,a0:0,a:0,av:0,len:15,byP:0,tx:x,ty:y});
    else L.doors.push({hx:x*TS+8,hy:y*TS,a0:Math.PI/2,a:Math.PI/2,av:0,len:15,byP:0,tx:x,ty:y});
  }
  for(const up of[true,false]){const ts=L.stairTiles.filter(t=>t.up===up);if(!ts.length)continue;
    let sx=0,sy=0;for(const t of ts){sx+=t.x*TS+8;sy+=t.y*TS+8}const st={up,x:sx/ts.length,y:sy/ts.length};
    const t0=ts[0],free=(x,y)=>MAP[y]&&MAP[y][x]==='.';
    st.arrive=free(t0.x-2,t0.y)?{x:st.x-30,y:st.y}:free(t0.x+2,t0.y)?{x:st.x+30,y:st.y}:{x:st.x,y:st.y+30};L.stairs.push(st)}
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

function collideTiles(L,e,r,fly){
  let hit=false;
  for(let k=0;k<2;k++){
    const x0=Math.floor((e.x-r)/TS),x1=Math.floor((e.x+r)/TS),y0=Math.floor((e.y-r)/TS),y1=Math.floor((e.y+r)/TS);
    for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){
      const tv=tileAt(L,tx,ty);if(tv===0||(fly&&tv===4))continue;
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
  // floor palettes per mission theme: hotel · club · lab
  const T=[{ck:['#2c2142','#191227'],cp:['#36102c','#43153a'],wd:['#2a1912','#1c100b'],tl:['#0d262c','#06161a','#15394a']},
    {ck:['#1d1236','#0c0818'],cp:['#3a0a22','#501236'],wd:['#1a1422','#100c16'],tl:['#101a2c','#081020','#1a2a4a']},
    {ck:['#3a414c','#2d323b'],cp:['#22303c','#2a3a48'],wd:['#30363d','#262b31'],tl:['#38434e','#283038','#4a5865']}][L.theme]||null;
  const STY=[
    (x,y)=>{for(let j=0;j<2;j++)for(let i=0;i<2;i++)p.rect(x+i*8,y+j*8,8,8,((i+j)&1)?T.ck[0]:T.ck[1])},
    (x,y)=>{p.rect(x,y,16,16,T.cp[0]);for(let j=0;j<16;j+=2)for(let i=(j/2)%2;i<16;i+=2)p.dot(x+i,y+j,T.cp[1])},
    (x,y,tx,ty)=>{p.rect(x,y,16,16,T.wd[0]);for(let j=0;j<16;j+=4){p.rect(x,y+j,16,1,T.wd[1]);p.rect(x+((ty*7+j*5+tx*3)%16),y+j,1,4,T.wd[1])}},
    (x,y,tx,ty)=>{p.rect(x,y,16,16,T.tl[0]);p.rect(x,y,16,1,T.tl[1]);p.rect(x,y,1,16,T.tl[1]);
      if(hash2(tx,ty)<.5)p.dot(x+5,y+7,T.tl[2]);p.dot(x+11,y+3,T.tl[2])},
  ];
  const MAP=L.map,streetTop=MAP.findIndex(r=>r.includes(','));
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
    }else if(v===0||v===2||v===4){const st=regAt(tx,ty)%STY.length;STY[st](x,y,tx,ty)}
  }
  // drop shadows from walls
  g.fillStyle='rgba(0,0,0,.42)';
  for(let ty=0;ty<L.h;ty++)for(let tx=0;tx<L.w;tx++){
    if(tileAt(L,tx,ty)===1||L.grid[ty*L.w+tx]>=3)continue;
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
  // dance floor: glass tiles (lit at runtime)
  for(const d of L.dance){const x=d.x*TS,y=d.y*TS;p.rect(x,y,16,16,'#0a0612');p.rect(x+1,y+1,14,14,'#1a1030');p.rect(x+2,y+2,12,1,'#2a1a48')}
  // stairs: steps rise towards the wall
  for(const t of L.stairTiles){const x=t.x*TS,y=t.y*TS;
    for(let i=0;i<16;i+=3){const k=t.up?i/16:1-i/16;p.rect(x+i,y,3,16,shade('#2c2142',k*.35-.1));p.rect(x+i,y,1,16,'#120b20')}}
  // furniture
  for(const f of L.furn)drawFurn(p,L,f);
  // neon sign above the entrance
  if(streetTop>0){const ex=MAP[streetTop-1].indexOf('D'),sw=L.sign.length*4+5,sx=ex*TS+20,sy=(streetTop-1)*TS+3;p.rect(sx,sy,sw,10,'#0b0612');
    p.rect(sx,sy,sw,1,PAL.pink);p.rect(sx,sy+9,sw,1,PAL.pink);drawText(g,L.sign,sx+sw/2,sy+2,PAL.cyan,1)}
  return c;
}
// furniture is baked into the floor; neighbours of the same kind join up
function drawFurn(p,L,f){
  const x=f.x*TS,y=f.y*TS,same=(dx,dy)=>{const r=L.map[f.y+dy];return!!r&&r[f.x+dx]===f.ch},g=p.g;
  g.fillStyle='rgba(0,0,0,.45)';
  switch(f.ch){
    case '%':pdisc(g,x+9,y+10,6);p.ell(x+8,y+8,4.5,4.5,'#3a2418');p.ell(x+8,y+8,3.5,3.5,'#24160f');
      for(const[a,b]of[[-4,-3],[3,-4],[4,3],[-3,4],[0,-6],[6,0],[-6,1],[1,6]])p.line(x+8,y+8,x+8+a,y+8+b,'#1f6b3a',2);
      for(const[a,b]of[[-4,-3],[3,-4],[4,3],[-3,4],[0,-6],[6,0]])p.dot(x+8+a,y+8+b,'#3fbf5f');p.dot(x+8,y+8,'#2a8c48');break;
    case 'C':{const l=!same(-1,0),r=!same(1,0);g.fillRect(x+1,y+4,16,12);
      p.rect(x,y+2,16,12,'#4a1640');p.rect(x,y+2,16,4,'#2e0d28');p.rect(x,y+6,16,1,'#62215a');p.rect(x+8,y+7,1,6,'#3a1033');
      if(l)p.rect(x,y+2,3,12,'#2e0d28');if(r)p.rect(x+13,y+2,3,12,'#2e0d28');break}
    case 'J':g.fillRect(x+3,y+3,13,13);p.rect(x+2,y+1,12,13,'#1b1430');p.rect(x+3,y+2,10,6,'#0a3040');
      p.rect(x+4,y+3,8,4,(f.x*7+f.y)%2?'#ff2a6d':'#05d9e8');p.dot(x+5,y+4,'#fff');p.rect(x+3,y+10,3,2,PAL.yellow);p.rect(x+8,y+10,2,2,PAL.pink);p.rect(x+11,y+10,2,2,PAL.cyan);
      p.rect(x+2,y+14,12,1,PAL.violet);break;
    case 'K':{const l=!same(-1,0),r=!same(1,0);g.fillRect(x+1,y+5,16,10);p.rect(x,y+3,16,10,'#3b2a20');p.rect(x,y+3,16,1,'#5a4232');
      if(l)p.rect(x,y+3,1,10,'#2a1c14');if(r)p.rect(x+15,y+3,1,10,'#2a1c14');
      if((f.x+f.y)%2===0){p.rect(x+4,y+4,7,5,'#111');p.rect(x+5,y+5,5,3,PAL.cyan);p.dot(x+6,y+6,'#bff');p.rect(x+4,y+10,8,2,'#222')}
      else{p.rect(x+3,y+6,5,4,'#d8d0c0');p.rect(x+10,y+5,3,3,'#2a2a2a');p.dot(x+11,y+6,PAL.red)}break}
    case 'O':pdisc(g,x+9,y+10,6);pdisc(g,x+8,y+8,6,'#241a33');pdisc(g,x+8,y+8,5,'#3a2c52');p.rect(x+5,y+5,3,1,'#55457a');
      p.rect(x+9,y+9,2,2,'#e8e0d0');p.dot(x+5,y+9,PAL.pink);break;
    case '=':{const l=!same(-1,0),r=!same(1,0);g.fillRect(x+1,y+5,16,10);
      p.rect(x,y+3,16,10,'#2a1430');p.rect(x,y+3,16,2,'#4d2a55');p.rect(x,y+12,16,1,PAL.pink);
      if(l)p.rect(x,y+3,2,10,'#1c0d22');if(r)p.rect(x+14,y+3,2,10,'#1c0d22');
      const b=(f.x*5)%4;p.rect(x+3+b,y+6,2,4,'#2f7a4a');p.dot(x+3+b,y+5,'#9fe8b0');p.rect(x+9,y+7,2,3,'#a8582a');p.dot(x+12,y+8,'#e8e0d0');break}
  }
}
function bakeLight(L){
  const c=mk(L.w*TS,L.h*TS),g=c.getContext('2d');
  const cols=['255,42,109','5,217,232','177,74,237','255,138,61','125,255,106','255,42,109','5,217,232'];
  const sum=[];for(let i=0;i<L.w*L.h;i++){const r=L.region[i];if(r<0)continue;const s=sum[r]||(sum[r]={x:0,y:0,n:0});s.x+=i%L.w;s.y+=(i/L.w)|0;s.n++}
  sum.forEach((s,r)=>{if(!s)return;const cx=(s.x/s.n)*TS+8,cy=(s.y/s.n)*TS+8,rad=Math.max(50,Math.sqrt(s.n)*TS*.75);
    const gr=g.createRadialGradient(cx,cy,4,cx,cy,rad);gr.addColorStop(0,`rgba(${cols[r%cols.length]},.34)`);gr.addColorStop(1,`rgba(${cols[r%cols.length]},0)`);
    g.fillStyle=gr;g.fillRect(cx-rad,cy-rad,rad*2,rad*2)});
  const top=L.map.findIndex(r=>r.includes(','));
  for(const s of L.stairs){const gr=g.createRadialGradient(s.x,s.y,2,s.x,s.y,40);gr.addColorStop(0,'rgba(255,228,77,.35)');gr.addColorStop(1,'rgba(255,228,77,0)');g.fillStyle=gr;g.fillRect(s.x-40,s.y-40,80,80)}
  if(top>=0)for(let x=3;x<L.w;x+=7){const cx=x*TS,cy=top*TS+4,rad=48,col=x%2?'5,217,232':'255,42,109';
    const gr=g.createRadialGradient(cx,cy,2,cx,cy,rad);gr.addColorStop(0,`rgba(${col},.4)`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;g.fillRect(cx-rad,cy-rad,rad*2,rad*2)}
  return ditherAlpha(c,5); // hard pixel light bands instead of soft gradients
}
