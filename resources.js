import {CFG} from "./data.js";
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
