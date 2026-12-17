import {BOSS_DEFS} from "./data.js";
export function bossPattern(e) {return BOSS_DEFS[e.kind]?.patterns[e.piPattern||0];}
export function bossFrame(e) {
 const b=BOSS_DEFS[e.kind];if(!b)return null;
 const a=bossPattern(e),state=e.st;
 const motion=state==="tele"||state==="lunge"||state==="rest";
 const i=state==="tele"?Math.min(1,Math.floor((1-Math.max(0,e.tm)/a.tele)*2)):state==="lunge"?2:state==="rest"?1:Math.floor(e.anim*6)%3;
 return "boss_"+b.art+"_"+(motion?a.id:"move")+"_"+i;
}
export function bossPaths(e){
 const P=bossPattern(e), a=Math.atan2(e.dy,e.dx), path=(q)=>[e.x,e.y,Math.cos(q),Math.sin(q),P.reach,P.width];
 if(P.mode==="area")return [{circ:[e.x,e.y,P.reach]}];
 if(P.mode==="target")return [{circ:[e.tx,e.ty,P.reach]}];
 if(P.mode==="cross")return [0,1,2,3].map(i=>({path:path(a+i*Math.PI/2)}));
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
 if(e.st==="enter"){if(e.tm<=0){e.st="walk";s.ev.push({type:"bossLand",x:e.x,y:e.y,name:B.name});}return;}
 if(e.st==="tele"){
  if(e.tm<=0){const P=bossPattern(e), zones=bossPaths(e);e.st="lunge";e.tm=0.34;e.bossHit=false;
   if(P.mode!=="charge"&&zones.some(z=>hits(s.p,z))){hurt(s,1);e.bossHit=true;}
   s.ev.push({type:"bossTele",pat:P.id,x:e.x,y:e.y});}
  return;
 }
 if(e.st==="lunge"){const P=bossPattern(e);
  if(P.mode==="charge"){e.x+=e.dx*P.reach/0.34*dt;e.y+=e.dy*P.reach/0.34*dt;if(!e.bossHit&&Math.hypot(e.x-s.p.x,e.y-s.p.y)<P.width+5){hurt(s,1);e.bossHit=true;}}
  if(e.tm<=0){e.st="rest";e.tm=0.55;}return;
 }
 if(e.st==="rest"){if(e.tm<=0){e.st="walk";e.cd=e.hp<e.max*.5?1.05:1.55;}return;}
 e.x+=(tgt.x-e.x)/d*sp*dt;e.y+=(tgt.y-e.y)/d*sp*dt;
 if(e.cd<=0&&d<115){e.piPattern=(e.pi||0)%B.patterns.length;e.pi=(e.pi||0)+1; const P=bossPattern(e);
  e.dx=(tgt.x-e.x)/d;e.dy=(tgt.y-e.y)/d;e.tx=tgt.x;e.ty=tgt.y;e.st="tele";e.tm=P.tele;e.dodged=false;}
}
