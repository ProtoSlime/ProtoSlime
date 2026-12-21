import {CFG, ELITE_ATTACKS, ELEMENTS, ENEMIES} from "./data.js";
const colors={red:"fire",blue:"water",yellow:"grass"};
const types=Object.keys(ELEMENTS);
const fieldAttacks=Object.fromEntries(Object.entries(ELITE_ATTACKS).map(([k,a])=>[k,{...a,tele:a.tele*1.2,cd:a.cd*1.35,rest:a.rest*1.2}]));
export function elitePaths(e,a) {
  if(a.mode!=="spore") return [[e.x,e.y,e.dx,e.dy,a.reach,a.width*2]];
  const angle=Math.atan2(e.dy,e.dx);
  return [-1,0,1].map(i=>[e.x,e.y,Math.cos(angle+i*a.spread),Math.sin(angle+i*a.spread),a.reach,a.width*2]);
}
export function eliteAttack(e) {
  if (!CFG.eliteMobs || !(e.evolved || e.eliteSpawn || e.minion || e.fieldScale>1 || ENEMIES[e.kind]?.tier==="elite")) return null;
  return (e.fieldScale>1 && !e.eliteSpawn && !e.evolved && !e.minion && ENEMIES[e.kind]?.tier!=="elite" ? fieldAttacks : ELITE_ATTACKS)[e.kind] || null;
}
export function eliteElement(e) {
  return ELEMENTS[e.affinity] ? e.affinity : colors[e.col] || types[(e.id||0)%types.length];
}
export function eliteSprite(e) {
  const a=eliteAttack(e);
  if(!a) return null;
  const phase=e.eliteActive && e.st==="tele" ? "attack_0" : e.eliteActive && e.st==="lunge" ? "attack_1" : e.eliteActive && e.st==="rest" ? "attack_2" : "move_"+[0,1,0,2][Math.floor((e.anim||0)*8)%4];
  return "elite_"+eliteElement(e)+"_"+a.art+"_"+phase;
}
// Attack is locked to its windup direction. The caller runs this only when not stunned.
export function eliteStep(s,e,a,tgt,d,sp,dt,canAttack,hurt) {
  if(!e.eliteActive) {
    e.eliteActive=true; e.st="walk"; e.tm=0; e.air=false; e.prey=null;
  }
  if(e.st==="walk") {
    if(d>a.range*0.7) {
      e.x+=(tgt.x-e.x)/d*sp*dt;
      e.y+=(tgt.y-e.y)/d*sp*dt;
    }
    if(d<=a.range && e.cd<=0 && canAttack(s,e)) {
      const dx=tgt.x-e.x,dy=tgt.y-e.y,l=Math.hypot(dx,dy)||1;
      e.dx=dx/l; e.dy=dy/l; e.st="tele"; e.tm=a.tele; e.dodged=false;
    }
  } else if(e.st==="tele" && e.tm<=0) {
    e.st="lunge"; e.tm=a.strike; e.eliteHit=false;
    if(a.mode==="spore") {
      for(let i=-1;i<=1;i++) {
        const ang=Math.atan2(e.dy,e.dx)+i*a.spread;
        s.eshots.push({x:e.x,y:e.y,vx:Math.cos(ang)*a.speed,vy:Math.sin(ang)*a.speed,r:a.width,life:a.reach/a.speed,dmg:1,col:ELEMENTS[eliteElement(e)].col,affinity:e.affinity,provoked:!!e.provoked,owner:e.id});
      }
      s.ev.push({type:"eshoot",x:e.x,y:e.y});
    } else if(a.mode!=="charge") {
      const p=s.p,dx=p.x-e.x,dy=p.y-e.y,along=dx*e.dx+dy*e.dy,side=Math.abs(dx*e.dy-dy*e.dx);
      if(along>=-CFG.player.r && along<=a.reach+CFG.player.r && side<=a.width+CFG.player.r) hurt(s,1);
      e.eliteHit=true;
    }
  } else if(e.st==="lunge") {
    if(a.mode==="charge") {
      const move=a.reach/a.strike*Math.max(0,Math.min(dt,e.tm+dt));
      e.x+=e.dx*move; e.y+=e.dy*move;
      if(!e.eliteHit && Math.hypot(e.x-s.p.x,e.y-s.p.y)<=a.width+CFG.player.r) {
        hurt(s,1); e.eliteHit=true;
      }
    }
    if(e.tm<=0) {e.st="rest";e.tm=a.rest;}
  } else if(e.st==="rest" && e.tm<=0) {e.st="walk";e.cd=a.cd;}
}
