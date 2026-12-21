import {CFG,ORE_SPACE} from "./data.js";
export function grantStones(s,n){
  if(!Number.isFinite(n)||n<=0)return;
  if(s.el&&CFG.manualUpgrades)s.cardProgress=(s.cardProgress??s.stones??0)+n;
  s.stones=(s.stones||0)+n;
}
export function pullPickup(item,p,dt,speed,reach){
  const dx=p.x-item.x,dy=p.y-item.y,d=Math.hypot(dx,dy);
  if(d<=reach)return true;
  const f=Math.min(1,speed*dt/d);
  item.x+=dx*f;item.y+=dy*f;
  return d-speed*dt<=reach;
}

export function oreOverlap(o,x,y,half,height,below=0){
  const b=ORE_SPACE;
  return !o.dead && Math.abs(x-o.x)<b.half+b.gap+half &&
    y+below>o.y-b.above-b.gap && y-height<o.y+b.below+b.gap;
}
export function clearOfOre(ores,x,y,half,height,below=0){
  for(const o of ores)if(oreOverlap(o,x,y,half,height,below))return false;
  return true;
}
export function separatePlant(s,q){
  if(clearOfOre(s.ores,q.x,q.y,10,20,4))return;
  for(let ring=1;ring<=12;ring++){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=q.x+Math.cos(a)*ring*16,y=q.y+Math.sin(a)*ring*16;
      if(clearOfOre(s.ores,x,y,10,20,4)&&!s.forage.plants.some(v=>v!==q&&Math.hypot(v.x-x,v.y-y)<20)){
        q.x=x;q.y=y;return;
      }
    }
  }
}
