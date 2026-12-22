// (1.22) 보스 고유 패턴 · 2페이즈 상시 위협(회전 탄 · 낙하 장판) · 특수 적 탄(유도·지연·분열·패링 필수 큰 탄)
// 순수 로직(DOM 없음). core가 setX122로 rand·hurt·dmg를 넘겨줌. 에셋은 기존 보스 탄·장판을 크기·움직임만 바꿔 재활용
import {X122 as X,BOSS_DEFS,CFG,BOSS_COMBAT as BC,COMBAT_FEEL} from "./data.js";
let H={rand:()=>.5,hurt(){},dmg(){}};
export const setX122=h=>{H=h;};
const tune=s=>X.diff[s.diff]||X.diff.normal;
const aff=e=>BOSS_DEFS[e.kind]?.affinity||"fire";
const angDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
export const inWedge=(q,x,y)=>!q.arc||angDiff(Math.atan2(y-q.y,x-q.x),q.arc[0])<=q.arc[1];
const rest=s=>s.gm==="normal"?((BC[s.diff]||BC.normal).rest??COMBAT_FEEL.bossRecovery):.55;
function shot(s,e,a,speed,life,o={}){
  s.eshots.push({x:e.x,y:e.y-6,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life,r:4,dmg:1,shape:"bossBolt",bossCast:true,
    affinity:aff(e),provoked:true,owner:e.id,phase:H.rand(s)*4,x122:true,...o});
}
function pool(s,e,x,y,r,tele,life,o={}){
  s.epools.push({x,y,r,tele,max:tele,life,round:true,bossCast:true,affinity:aff(e),provoked:true,owner:e.id,at:s.t,
    glyph:"atk_"+(BC[aff(e)]?.glyph||"flare")+"_"+aff(e),...o});
}
const near=(s,t,around,i,n)=>{const a=H.rand(s)*Math.PI*2,r=(i===0?.15:.45+.55*H.rand(s))*around;return [t.x+Math.cos(a)*r,t.y+Math.sin(a)*r*.8];};
// ── 보스: 기존 공격 사이에 고유 패턴 끼워 넣기
export function xStart(s,e,tgt,d){
  const B=CFG.x122&&X.boss[e.kind];
  if(!B||e.chain113||e.followShots113>0)return false;
  const turn=e.n122=(e.n122??-1)+1;
  if(turn%(X.every+1))return false;   // 첫 공격부터 고유 패턴 → 기존 공격 → 고유 패턴…
  const id=B.moves[(e.k122=(e.k122??(e.id||0)%B.moves.length)+1)%B.moves.length],M=X[id],T=tune(s),tele=M.tele*T.tele;
  const a=Math.atan2(tgt.y-e.y,tgt.x-e.x),side=e.n122%2?1:-1,zones=[];
  e.x122={id,t:0,i:0,a,side,fired:0};
  if(id==="nova"){const n=Math.round(M.n*T.n);for(let i=0;i<n;i++){const q=a+i*Math.PI*2/n;zones.push({path:[e.x,e.y,Math.cos(q),Math.sin(q),58,3]});}}
  if(id==="orb")zones.push({path:[e.x,e.y,Math.cos(a),Math.sin(a),90,M.r*2]});
  if(id==="seeds")for(let i=0;i<M.n;i++){const q=a+(i-(M.n-1)/2)*.8;zones.push({path:[e.x,e.y,Math.cos(q),Math.sin(q),60,6]});}
  if(id==="sweep"){
    pool(s,e,e.x,e.y,M.r,tele,M.life,{arc:[a,M.half]});
    pool(s,e,e.x,e.y,M.r,tele+M.second*(T.gap||1),M.life,{arc:[a+Math.PI,M.half]});   // 곧이어 등 뒤도 휩씀
  }
  if(id==="meteor"){const n=Math.round(M.n*T.n);for(let i=0;i<n;i++){const [x,y]=near(s,tgt,M.around,i,n);pool(s,e,x,y,M.r,tele+M.fall+i*M.step,M.life,{drop:72});}}
  if(id==="thorns"){
    pool(s,e,e.x,e.y,M.outer[1],tele,M.life,{inner:M.outer[0]});
    pool(s,e,e.x,e.y,M.inner,tele+M.delay*(T.gap||1),M.life);
  }
  e.volley={id:"x122",mode:"x122",tele,zones,reach:0,width:0};
  e.castMotion=e.piPattern=["nova","spiral","orb","seeds"].includes(id)?1:0;
  e.dx=Math.cos(a);e.dy=Math.sin(a);e.tx=tgt.x;e.ty=tgt.y;e.st="tele";e.tm=tele;e.dodged=false;
  e.turn=(e.turn||0)+1;
  s.ev.push({type:"bossTele",affinity:aff(e),angle:a,ranged:!!zones.length,pat:id,x:e.x,y:e.y});
  return true;
}
export function xRun(s,e,tgt,dt){
  const X1=e.x122,M=X[X1.id],T=tune(s);
  if(e.st==="tele"){
    if(e.tm>0)return;
    e.st="lunge";
    e.tm=X1.id==="nova"?M.gap*(M.waves-1)+.2:X1.id==="spiral"?M.time:.34;
    X1.t=0;
    fire(s,e,tgt,X1,M,T,0);
    return;
  }
  const before=X1.t;X1.t+=dt;
  fire(s,e,tgt,X1,M,T,before);
  if(e.tm<=0){
    delete e.x122;delete e.volley;
    e.st="rest";e.tm=rest(s)+(T.rest||0);e.restStart=0;
    if(s.gm==="normal")s.ev.push({type:"opening",x:e.x,y:e.y});
  }
}
function fire(s,e,tgt,X1,M,T,before){
  const t=X1.t,sp=T.speed;
  if(X1.id==="nova"){
    const n=Math.round(M.n*T.n);
    while(X1.fired<M.waves&&t>=X1.fired*M.gap-1e-9){
      const off=X1.fired*Math.PI/n+(X1.fired%2?X1.side*.05:0);
      for(let i=0;i<n;i++)shot(s,e,X1.a+off+i*Math.PI*2/n,M.speed*sp,M.life);
      X1.fired++;s.ev.push({type:"eshoot",x:e.x,y:e.y});
    }
  }else if(X1.id==="spiral"){
    while(X1.fired*M.every<=t+1e-9&&X1.fired*M.every<M.time){
      const base=X1.a+X1.side*M.turn*X1.fired*M.every;
      for(let k=0;k<M.arms;k++)shot(s,e,base+k*Math.PI*2/M.arms,M.speed*sp,M.life,{r:3});
      if(X1.fired%4===0)s.ev.push({type:"eshoot",x:e.x,y:e.y});
      X1.fired++;
    }
  }else if(X1.id==="orb"&&!X1.fired){
    X1.fired=1;
    shot(s,e,Math.atan2(tgt.y-e.y,tgt.x-e.x),M.speed*sp,M.life,{orb:true,home:M.home,r:M.r,dmg:T.orb||M.dmg,big:2.2});
    s.ev.push({type:"orb122",x:e.x,y:e.y});
  }else if(X1.id==="seeds"&&!X1.fired){
    X1.fired=1;
    for(let i=0;i<M.n;i++)shot(s,e,X1.a+(i-(M.n-1)/2)*.8,M.speed*sp,M.life,{home:M.home,seed:M.pool,r:M.r,big:1.3});
    s.ev.push({type:"eshoot",x:e.x,y:e.y});
  }
}
// 2페이즈: 회전 탄 3개 + 보스가 안 때려도 떨어지는 탄·장판
export function xPassive(s,e,dt,tgt){
  const B=CFG.x122&&X.boss[e.kind];
  if(!B||e.st==="enter"||e.dead||s.mode!=="play")return;
  if(e.hp>e.max*.5)return;
  if(!e.orbit122){
    e.orbit122=true;
    const O=X.orbit;
    for(let i=0;i<O.n;i++)shot(s,e,0,0,1e9,{orbit:{a:i*Math.PI*2/O.n,t:0},r:O.r,big:1.15});
    s.ev.push({type:"phase122",x:e.x,y:e.y});
  }
  const T=tune(s),R=X.rain;
  e.rain122=(e.rain122??R.every*T.rain*.5)-dt;
  if(e.rain122>0)return;
  e.rain122=R.every*T.rain;
  const kind=B.rain,n=R.n+(kind==="geyser"?1:0)+(s.diff==="hard"?1:0);
  for(let i=0;i<n;i++){
    const [x,y]=near(s,tgt,R.around,i,n);
    pool(s,e,x,y,kind==="geyser"?R.r-2:R.r,R.fall+i*.12,R.life,kind==="geyser"?{}:{drop:kind==="seed"?54:80});
  }
}
// 특수 적 탄 처리(유도·지연·분열·씨앗·회전·패링 탄). true = 이번 프레임 처리 끝(일반 탄 처리 건너뜀)
export function xShot(s,b,dt,pr){
  const p=s.p;
  if(b.orbit){
    const e=s.en.find(q=>q.id===b.owner&&!q.dead);
    if(!e){b.life=0;return true;}
    const O=X.orbit,o=b.orbit;o.t+=dt;o.a+=O.spin*dt;
    const r=(O.rad[0]+O.rad[1])/2+(O.rad[1]-O.rad[0])/2*Math.sin(o.t*O.breathe);
    const nx=e.x+Math.cos(o.a)*r,ny=e.y-6+Math.sin(o.a)*r*.8;
    b.vx=(nx-b.x)/Math.max(dt,1e-3);b.vy=(ny-b.y)/Math.max(dt,1e-3);b.x=nx;b.y=ny;
    if(s.splitT<=0&&Math.hypot(p.x-b.x,p.y-b.y)<pr+b.r){if(p.dashT>0){if(!b.blockT||s.t>b.blockT){b.blockT=s.t+.4;s.ev.push({type:"block",x:b.x,y:b.y});}}else H.hurt(s,1);}
    return true;
  }
  if(b.wait>0){b.wait-=dt;return true;}
  if(b.home&&!b.back){
    const v=Math.hypot(b.vx,b.vy)||1,a=Math.atan2(b.vy,b.vx),ta=Math.atan2(p.y-b.y,p.x-b.x);
    const diff=Math.atan2(Math.sin(ta-a),Math.cos(ta-a)),k=Math.max(-b.home*dt,Math.min(b.home*dt,diff));
    b.vx=Math.cos(a+k)*v;b.vy=Math.sin(a+k)*v;
  }
  if(b.orb){
    const M=X.orb;
    b.life-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.back){
      const e=s.en.find(q=>q.id===b.owner&&!q.dead);
      if(!e){b.life=0;return true;}
      const a=Math.atan2(e.y-6-b.y,e.x-b.x);b.vx=Math.cos(a)*M.back;b.vy=Math.sin(a)*M.back;
      if(Math.hypot(e.x-b.x,e.y-6-b.y)<(e.r||10)+b.r+6){
        b.life=0;H.dmg(s,e,e.max*M.hurt,Math.cos(a)*40,Math.sin(a)*40,"parry");
        delete e.x122;delete e.volley;delete e.alt;e.st="rest";e.tm=M.stun;e.restStart=0;
        s.ev.push({type:"orbHit122",x:e.x,y:e.y,affinity:b.affinity});
      }
      return true;
    }
    if(s.splitT<=0&&Math.hypot(p.x-b.x,p.y-b.y)<pr+b.r){
      if(p.dashT>0){b.back=true;b.life=3;b.owner??=null;s.ev.push({type:"orbParry122",x:b.x,y:b.y});}
      else{H.hurt(s,b.dmg);b.life=0;}
    }
    return true;
  }
  if(b.split&&b.life<=dt){
    b.life=0;
    const {split,x122,home,...base}=b,v=Math.max(60,Math.hypot(b.vx,b.vy)*1.1);
    for(let i=0;i<split;i++){const a=i*Math.PI*2/split+.3;s.eshots.push({...base,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.85,r:Math.max(2,b.r-1)});}
    s.ev.push({type:"eshoot",x:b.x,y:b.y});
    return true;
  }
  if(b.seed&&b.life<=dt){
    b.life=0;
    s.epools.push({...BC.landing,r:b.seed,x:b.x,y:b.y,affinity:b.affinity,owner:b.owner,provoked:true,bossCast:true,at:s.t,max:BC.landing.tele,glyph:"atk_"+(BC[b.affinity]?.glyph||"bud")+"_"+b.affinity});
    return true;
  }
  return false;
}
// 일반 몬스터 추가 패턴(존 = 기존 예고·실행 그대로 사용). A = 그 몬스터 기본값 + 패턴 값
export function xMobZones(mode,{e,t,u,dx,dy,side,strong,A,ray,zones}){
  switch(mode){
    case "trail":for(let i=1;i<=(strong?5:4);i++){const f=i/4*1.1;zones.push({circ:[e.x+(t.x-e.x)*f,e.y+(t.y-e.y)*f,A.r],delay:i*.13});}return true;
    case "homing":for(const k of [-1,1])zones.push({path:[e.x,e.y,Math.cos(u+k*.75),Math.sin(u+k*.75),A.reach,5],x:{home:1.3}});if(strong)zones.push({path:[e.x,e.y,dx,dy,A.reach,5],x:{home:1.2}});return true;
    case "wave":for(const j of (strong?[-30,-18,-6,6,18,30]:[-24,-12,0,12,24]))ray(u,e.x-dy*j,e.y+dx*j);return true;
    case "burst":zones.push({path:[e.x,e.y,dx,dy,A.reach,7],x:{split:strong?8:6}});return true;
    case "snipe":zones.push({path:[e.x,e.y,dx,dy,A.reach,4],x:{wait:.28}});if(strong)for(const k of [-1,1])zones.push({path:[e.x,e.y,Math.cos(u+k*.2),Math.sin(u+k*.2),A.reach,4],x:{wait:.42}});return true;
    case "cage":for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]])zones.push({circ:[t.x+i*21,t.y+j*17,A.r]});zones.push({circ:[t.x,t.y,A.r+2],delay:.45});return true;
    case "rain":for(let i=0;i<(strong?4:3);i++){const v=u+side*i*2.1+.6,r=10+i*8;zones.push({circ:[t.x+Math.cos(v)*r,t.y+Math.sin(v)*r*.8,A.r],delay:.18+i*.17});}return true;
    case "xcross":for(let i=0;i<4;i++){const v=Math.PI/4+i*Math.PI/2+u;zones.push({path:[t.x+Math.cos(v)*34,t.y+Math.sin(v)*34,Math.cos(v+Math.PI),Math.sin(v+Math.PI),A.reach,5]});}return true;
  }
  return false;
}
