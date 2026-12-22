// (1.22) 이벤트 '고대진화': 플레이어가 원소 보스로 변신. 순수 로직(DOM 없음) · core가 setBossMode로 dmg를 넘겨줌
import {BOSS_FORM as F,SKILL_DEFS} from "./data.js";
import * as El from "./elements.js";
let H={dmg(){}};
export const setBossMode=h=>{H=h;};
export const bossForm=s=>!!(s.event==="boss"&&s.el&&!s.el.pending&&F.forms[s.el.id]);
export const formOf=s=>bossForm(s)?F.forms[s.el.id]:null;
function init(s){
  const p=s.p;
  s.bm={orbs:[],hit:{},spin:0,waves:[],spiral:null};
  p.max=Math.round(p.max*F.hpMul);p.hp=p.max;
  s.ev.push({type:"bossForm",x:p.x,y:p.y,name:F.forms[s.el.id].name});
}
function pshot(s,c,a,speed,life,r=3){
  s.shots.push({cast:c,bm:true,x:s.p.x,y:s.p.y-4,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life,r,pierce:0,hits:0,hitIds:[]});
}
const aim=(s)=>{let b=null,bd=1e9;for(const e of s.en){if(e.dead||e.st==="enter")continue;const d=Math.hypot(e.x-s.p.x,e.y-s.p.y);if(d<bd){bd=d;b=e;}}return b?Math.atan2(b.y-s.p.y,b.x-s.p.x):Math.atan2(s.p.fy,s.p.fx);};
// 탄을 쏠 때마다: 양옆 2갈래 추가
export function bmShot(s,a,speed,c){
  if(!s.bm)return;
  const K=SKILL_DEFS.shot;
  for(const d of [-1,1]){const k={...c,damage:c.damage*F.fan.power};pshot(s,k,a+d*F.fan.spread,speed,K.life*.85,K.r);}
}
// 매 프레임(끝): 변신 · 대시 끝 충격파 · 보스 전용 원소폭발 · 수호 구체
export function bmStep(s,dt,ev0){
  if(s.event!=="boss"||!s.el||s.el.pending)return;
  if(!s.bm)init(s);
  const p=s.p,B=s.bm;
  for(let i=ev0;i<s.ev.length;i++){
    const t=s.ev[i].type;
    if(t==="dashEnd"){
      const c=El.cast(s,"dash"),S=F.shock;
      for(const e of s.en)if(!e.dead&&Math.hypot(e.x-p.x,e.y-p.y)<S.r)H.dmg(s,e,c.damage*S.power,(e.x-p.x)*2,(e.y-p.y)*2,"dash");
      El.effect(s,c,p,S.r,"pulse");s.ev.push({type:"shock113",x:p.x,y:p.y});
    }
    if(t==="ultimate")ult(s);
  }
  // 보스 전용 원소폭발: 진행 중인 탄막
  const c=()=>El.cast(s,"ult");
  for(const w of B.waves){w.t-=dt;if(w.t<=0&&!w.done){w.done=true;const N=F.nova,k={...c(),damage:c().damage*N.power*(w.pow||1)};for(let j=0;j<N.n;j++)pshot(s,{...k},w.a+j*Math.PI*2/N.n,N.speed,N.life,4);s.ev.push({type:"shoot",dx:1,dy:0,big:true});}}
  B.waves=B.waves.filter(w=>!w.done);
  if(B.spiral){
    const S=F.spiral,q=B.spiral;q.t+=dt;
    while(q.n*S.every<=q.t&&q.n*S.every<q.time){const base=q.a+S.turn*q.n*S.every,k={...c(),damage:c().damage*S.power};for(let j=0;j<S.arms;j++)pshot(s,{...k},base+j*Math.PI*2/S.arms,S.speed,S.life,3);q.n++;}
    if(q.t>=q.time)B.spiral=null;
  }
  // 수호 구체: 몸 주위를 돌며 닿은 적에게 피해
  const O=F.orbit,n=O.n+Math.floor((s.lv.ult||0)/O.per),rad=O.rad*p.size;
  B.spin+=O.spin*dt;
  B.orbs.length=n;
  const dmg=El.cast(s,"shot").damage*O.power;
  for(let i=0;i<n;i++){
    const a=B.spin+i*Math.PI*2/n,x=p.x+Math.cos(a)*rad,y=p.y-5+Math.sin(a)*rad*.8;
    B.orbs[i]={x,y,a,i};
    for(const e of s.en){
      if(e.dead||e.st==="enter")continue;
      if(Math.hypot(e.x-x,e.y-y)>O.hit+(e.r||4))continue;
      const key=e.id+":"+i;if((B.hit[key]||0)>s.t)continue;
      B.hit[key]=s.t+O.cd;H.dmg(s,e,dmg,Math.cos(a)*30,Math.sin(a)*30,"shot");
    }
  }
  if(s.t%5<dt)for(const k in B.hit)if(B.hit[k]<s.t)delete B.hit[k];
}
function big(s,c,a){pshot(s,{...c,damage:c.damage*.9,turn:3.2},a,95,2.4,9);s.shots[s.shots.length-1].big=true;}   // 추적하는 큰 탄
function ult(s){
  const B=s.bm,a=aim(s),br=s.branch.ult,id=s.el.id,c=El.cast(s,"ult");
  if(id==="fire"){
    const N=F.nova,waves=N.waves+(br==="A"?2:0);
    for(let i=0;i<waves;i++)B.waves.push({t:i*N.gap,a:a+i*Math.PI/N.n,pow:br==="B"?.8:1});
    if(br==="B")big(s,c,a);
  }else if(id==="water"){
    B.spiral={t:0,n:0,a,time:F.spiral.time*(br==="A"?1.6:1)};
    if(br==="B")big(s,c,a);
  }else{
    const G=F.grove,r=G.r*(br==="A"?1.25:1);
    El.zone(s,c,s.p,r,G.time,c.damage*G.power/G.time);
    for(const e of s.en)if(!e.dead&&Math.hypot(e.x-s.p.x,e.y-s.p.y)<r)e.rootT=Math.max(e.rootT||0,G.root*(br==="B"?2:1));
    if(br==="A")B.waves.push({t:.15,a,pow:.7});
  }
  s.ev.push({type:"bossUlt",x:s.p.x,y:s.p.y,element:id});
}
