import {xStart,xRun,xPassive} from "./x122.js";
import {RUSH113,SALVO112,PHASE96,BOSS_COMBAT as BC,BOSS_DEFS,CFG,COMBAT_FEEL} from "./data.js";
export const bossRest=s=>(BC[s.diff]||BC.normal).rest??COMBAT_FEEL.bossRecovery;   // (1.13) 난이도별 공격 뒤 쉬는 시간
export function bossPattern(e) {return e.volley||BOSS_DEFS[e.kind]?.patterns[e.piPattern||0];}
export function bossFrame(e) {
 const b=BOSS_DEFS[e.kind];if(!b)return null;
 const attack=e.alt?.motion??e.castMotion??e.piPattern??0;
 const active=e.st==="tele"||e.st==="lunge"||e.st==="rest";
 const impact=e.st==="lunge"&&(e.tm>.13||bossPattern(e).mode==="charge")||e.st==="rest"&&e.restStart>0&&e.tm>e.restStart-.16;
 const frame=e.st==="tele"?0:impact?1:2;
 return "boss_"+b.art+"_"+(active?b.patterns[attack].id:"move")+"_"+(active?frame:Math.floor(e.anim*6)%3);
}
export function bossChoice(s,e,d){
 if(!CFG.combat1094||!BC[BOSS_DEFS[e.kind]?.affinity])return null;
 if(e.chain113)return e.chain113;
 if(e.followShots113>0)return "volley";   // (1.13) 돌진 뒤 연속 탄막   // (1.13) 장판 연계(시전 시작 때 지움)
 if(d<=BC.slam.range&&s.t>=(e.slamReady||0)&&e.lastCast!=="slam")return "slam";
 const cycle=(CFG.phase96&&e.awake96&&PHASE96[BOSS_DEFS[e.kind].affinity])||BC.cycle;
 return cycle[(e.turn||0)%cycle.length];
}
export function bossOrigin(e){
 const style=BC[BOSS_DEFS[e.kind]?.affinity];
 if(!style||!e.volley)return [e.x,e.y];
 const [x,y]=style.muzzle;
 return [e.x+(e.dx>=0?x:-x),e.y+y];
}
export function bossPaths(e){
 const [x,y]=bossOrigin(e);
 const P=bossPattern(e), a=e.volley?Math.atan2(e.ty-y,e.tx-x):Math.atan2(e.dy,e.dx), path=(q)=>[x,y,Math.cos(q),Math.sin(q),P.reach,P.width];
 if(P.mode==="x122")return P.zones||[];   // (1.22) 고유 패턴 예고선
 if(P.mode==="area")return [{circ:[e.x,e.y,P.reach]}];
 if(P.mode==="target")return [{circ:[e.tx,e.ty,P.reach]}];
 if(P.mode==="cross")return [0,1,2,3].map(i=>({path:path(a+i*Math.PI/2)}));
 if(P.mode==="projectile")return Array.from({length:P.count},(_,i)=>({path:path(a+(P.offset112||0)+(i-(P.count-1)/2)*(P.spread||.20))}));
 if(P.mode==="fan")return [-0.3,0,0.3].map(i=>({path:path(a+i)}));
 return [{path:path(a)}];
}
function hits(p,z){
 if(z.circ){const [x,y,r]=z.circ;return Math.hypot(x-p.x,y-p.y)<=r+4;}
 const [x,y,dx,dy,len,w]=z.path, ax=p.x-x,ay=p.y-y,d=ax*dx+ay*dy;
 return d>=-4&&d<=len+4&&Math.abs(ax*dy-ay*dx)<=w/2+4;
}
export function bossStep(s,e,K,tgt,d,sp,dt,hurt) {
 const B=BOSS_DEFS[e.kind];
 if(e.st==="enter"){if(e.tm<=0){e.st="walk";s.ev.push({type:"bossLand",affinity:B.affinity,x:e.x,y:e.y,name:B.name});}return;}
 xPassive(s,e,dt,tgt);   // (1.22) 2페이즈 회전 탄 · 낙하 장판
 if(e.x122){if(e.st==="tele"||e.st==="lunge"){xRun(s,e,tgt,dt);return;}delete e.x122;}
 if(e.st==="tele"){
  if(e.tm<=0){const P=bossPattern(e), zones=bossPaths(e);e.st="lunge";e.tm=0.34;e.bossHit=false;
   if(P.mode==="projectile"){for(const [i,z] of zones.entries()){const [x,y,dx,dy]=z.path;s.eshots.push({x,y,vx:dx*P.speed,vy:dy*P.speed,shape:"bossBolt",land:P.land112!==false&&!!e.volley&&Math.abs(i-(P.count-1)/2)%(s.diff==="hard"?3:2)===0,phase:i*.93,r:4,life:P.reach/P.speed,dmg:1,col:({fire:"red",water:"blue",grass:"yellow"})[B.affinity],affinity:B.affinity,provoked:true,owner:e.id});}}
   if(P.mode!=="charge"&&P.mode!=="projectile"&&zones.some(z=>hits(s.p,z))){hurt(s,1);e.bossHit=true;}
   const [x,y]=bossOrigin(e);
   s.ev.push({type:"bossTele",affinity:B.affinity,angle:Math.atan2(e.dy,e.dx),ranged:P.mode==="projectile",pat:P.id,x,y});}
  return;
 }
 if(e.st==="lunge"){const P=bossPattern(e);
  if(P.mode==="charge"){e.x+=e.dx*P.reach/0.34*dt;e.y+=e.dy*P.reach/0.34*dt;if(!e.bossHit&&Math.hypot(e.x-s.p.x,e.y-s.p.y)<P.width+5){hurt(s,1);e.bossHit=true;}}
  if(e.tm<=0){
    if(CFG.patterns112&&P.follow112){
      const {follow112,...base}=P;
      if(P.track112){
        e.tx=tgt.x;e.ty=tgt.y;
        const len=Math.hypot(e.tx-e.x,e.ty-e.y)||1;
        e.dx=(e.tx-e.x)/len;e.dy=(e.ty-e.y)/len;
      }
      e.volley={...base,count:P.count-2,offset112:P.shift112,tele:follow112,land112:false};
      e.st="tele";e.tm=follow112;e.dodged=false;
      return;
    }
    if(P.id==="rush113"){e.followShots113=RUSH113.follow;e.st="walk";e.cd=0;return;}   // 돌진 직후 쉬지 않고 탄막
    if(e.followShots113>0&&P.mode==="projectile"){e.st="walk";e.cd=.05;return;}
    e.st="rest";
    e.tm=CFG.combat109&&s.gm==="normal"?bossRest(s):0.55;
    e.restStart=0;
    if(CFG.combat109&&s.gm==="normal")s.ev.push({type:"opening",x:e.x,y:e.y});
  }return;
 }
 if(e.st==="rest"){if(e.tm<=0){e.st="walk";e.cd=CFG.combat1094?(BC[s.diff]||BC.normal).gap*(e.hp<e.max*.5?.72:1):e.hp<e.max*.5?1.05:1.55;}return;}
 e.x+=(tgt.x-e.x)/Math.max(d,0.01)*sp*dt;e.y+=(tgt.y-e.y)/Math.max(d,0.01)*sp*dt;
 // (1.13) 멀리서 견제만 하면: 투사체 + 장거리 돌진으로 거리를 좁힘
 if(CFG.chain113&&s.gm==="normal"&&s.el){
  const off=s.view&&(Math.abs(e.x-s.view.x)>s.view.hw||Math.abs(e.y-s.view.y)>s.view.hh);
  e.farT=d>RUSH113.far||off?(e.farT||0)+dt:0;
  if(e.farT>RUSH113.wait&&s.t>=(e.rushAt||0)){
   e.farT=0;e.rushAt=s.t+RUSH113.cd;
   const a=Math.atan2(tgt.y-e.y,tgt.x-e.x),col=({fire:"red",water:"blue",grass:"yellow"})[B.affinity];
   for(let i=0;i<RUSH113.shots;i++){const q=a+(i-(RUSH113.shots-1)/2)*RUSH113.spread;s.eshots.push({x:e.x,y:e.y,vx:Math.cos(q)*RUSH113.speed,vy:Math.sin(q)*RUSH113.speed,shape:"bossBolt",phase:i*.93,r:4,life:1.6,dmg:1,col,affinity:B.affinity,provoked:true,owner:e.id});}
   const ci=B.patterns.findIndex(p=>p.mode==="charge");
   e.castMotion=ci<0?0:ci;e.piPattern=e.castMotion;
   e.volley={id:"rush113",mode:"charge",reach:Math.min(RUSH113.reach,Math.max(40,d-6)),width:16,tele:RUSH113.tele};
   e.dx=(tgt.x-e.x)/Math.max(d,.01);e.dy=(tgt.y-e.y)/Math.max(d,.01);e.tx=tgt.x;e.ty=tgt.y;e.st="tele";e.tm=RUSH113.tele;e.dodged=false;
   s.ev.push({type:"eshoot",x:e.x,y:e.y},{type:"rush113",x:e.x,y:e.y});
   return;
  }
 }
 if(e.cd<=0&&d<(CFG.combat1094?132:115)){
  if(s.gm==="normal"&&xStart(s,e,tgt,d))return;   // (1.22) 보스 고유 패턴
  const choice=bossChoice(s,e,d);
  if(e.followShots113>0)e.followShots113--;
  if(choice&&choice!=="slam")e.turn=(e.turn||0)+1;
  e.lastCast=choice;
  e.piPattern=choice?(choice==="native"?0:1):(e.pi||0)%B.patterns.length;
  e.castMotion=e.piPattern;
  e.pi=(e.pi||0)+1;
  delete e.volley;
  const base=B.patterns[e.piPattern];
  if(choice&&base.mode==="projectile"){
    const tune=BC[s.diff]||BC.normal,style=BC[B.affinity];
    e.volley={...base,reach:style.reach,spread:style.spread,count:base.count+tune.extra+(e.hp<=e.max*.5?2:0),speed:base.speed*tune.speed,tele:base.tele*(s.diff==="hard"?.88:.79),width:8};
    const plan=CFG.patterns112&&s.gm==="normal"&&SALVO112[s.diff];
    if(plan){
      const v=e.volley;
      v.tele=base.tele*plan.tele;
      v.spread*=plan.spread;
      v.count=Math.max(3,v.count-plan.trim);
      v.land112=plan.land;
      if(plan.follow){
        v.follow112=plan.follow;v.track112=plan.track;
        v.shift112=plan.shift*v.spread*((e.turn||0)%2?1:-1);
      }
    }
  }
  const P=bossPattern(e);
  e.dx=(tgt.x-e.x)/Math.max(d,0.01);e.dy=(tgt.y-e.y)/Math.max(d,0.01);e.tx=tgt.x;e.ty=tgt.y;e.st="tele";e.tm=P.tele;e.dodged=false;}
}
