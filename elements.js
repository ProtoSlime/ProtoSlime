// Pure combat helpers. Only direct casts call impact. Secondary effects go straight to damage.
import { BOSS_FORM, EVOLUTION99 as E99, CFG, FIRST_ELEMENTS, ELEMENTS, ELEMENT_MATCHUPS, FIELD_DEFS, FIELD_REACTIONS, SKILL_DEFS, SKILL_BRANCHES, ULTIMATE_CONFIG as U, ENEMIES, CARDS, REBOOT, ELEMENT_CONCEPT113 } from "./data.js";
const keys = ["lava","abyss","rainforest"];
const colorMap = Object.fromEntries(Object.entries(ELEMENTS).map(([k,v])=>[v.col,k]));
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const valid = e => !e.dead && e.st !== "enter" && !e.air;
const boss = e => ENEMIES[e.kind].tier === "boss";
export const field = s => FIELD_DEFS[s.el?.field];
const neutral=Object.freeze({});
export const reaction = (s,id=s.el?.id) => CFG.playerElements ? FIELD_REACTIONS[s.el?.field]?.[id] || neutral : neutral;
export function enterField(s,rand) {
  const a=s.el;
  if (!a) return;
  if(!a.route || a.loop!==s.loop || a.route.length!==keys.length || a.route.some(k=>!keys.includes(k))){
    a.route=[...keys];a.loop=s.loop;
    for(let i=a.route.length-1;i>0;i--){const j=Math.floor(rand(s)*(i+1));[a.route[i],a.route[j]]=[a.route[j],a.route[i]];}
  }
  a.field=a.route[s.stage%a.route.length];
  a.stage=s.stage;
  for(const e of s.en) if(!e.dead && !boss(e)) {delete e.imbued; tuneEnemy(s,e,rand);}
  delete s.p.caught110;delete a.echo99;delete a.rapid99;a.live97=[];a.fieldReady97=0;a.seeds=[];s.p.surfUntil=0;s.p.heat96=0;a.zones=[]; a.fx=[]; a.orbs=[]; a.icd={}; a.labelAt={}; a.lastReaction=null;
  s.shots=s.shots.filter(b=>!b.cast);
  s.p.castDash=null;
}
export function init(s,rand,restore=false) {
  if (!CFG.elements || (restore && !s.el)) {
    if (s.el) {
      s.slots=[...(s.el.previous || ["dash",null,null])]; s.preset=[...s.slots];
      s.slotOpen=s.el.open || 1; s.branch={}; s.lv.dash=s.lv.shot=0;
      s.offer=null; s.shots=s.shots.filter(b=>!b.cast);
      for (const e of s.en) {e.size/=e.fieldScale||1; delete e.fieldScale; delete e.flame;}
      delete s.el;
    }
    return;
  }
  const color=null;
  s.el={id:color,charge:0,hitAt:0,icd:{},zones:[],fx:[],previous:[...s.slots],open:s.slotOpen,...s.el};
  s.el.icd??={}; s.el.labelAt??={}; s.el.zones??=[]; s.el.fx??=[]; s.el.orbs??=[];
  if(CFG.playerElements&&(!restore||s.el.pending||!ELEMENTS[s.el.id])){
    s.el.id=null;s.el.pending=true;
    s.offer=FIRST_ELEMENTS.map(o=>({...o,kind:"element",id:"start_"+o.element,name:ELEMENTS[o.element].name}));
  }else if(!CFG.playerElements){
    if(s.el.pending)s.offer=null;
    s.el.pending=false;s.el.id="grass";
  }
  if(!CFG.styles96||!CFG.playerElements){s.el.seeds=[];s.p.surfUntil=0;s.p.heat96=0;}
  if(!CFG.phase96)for(const e of s.en)delete e.awake96;
  if(restore&&!CFG.playerElements){
    s.el.zones=[];s.el.lastReaction=null;s.el.fx=[];
    for(const e of s.en){delete e.flame;delete e.mark;delete e.ice;}
  }
  if (s.el.stage!==s.stage || !field(s) || !s.el.route || s.el.route.length!==keys.length || s.el.route.some(k=>!keys.includes(k))) enterField(s,rand);
  s.slots=["dash","shot","ult"]; s.slotOpen=3; s.feat.goo=true;
  s.branch??={};
  for(const skill of s.slots) {s.lv[skill]??=0; s.cd[skill]??=0;}
  s.cd.ult=0;
  s.el.charge=Math.max(0,Math.min(U.max,s.el.charge || 0));
}
export function tuneEnemy(s,e,rand) {
  if (!s.el) return;
  const F=field(s);
  e.affinity=colorMap[e.col] || (e.kind!=="chest" ? ["fire","water","grass"][e.id%3] : null);
  if(F?.imbue && !boss(e) && e.imbued==null) e.imbued=rand(s)<F.imbue;
  if(F && (boss(e)||(F.imbue && e.imbued))) e.affinity=F.affinity;
  const scale=F && F.affinity===e.affinity ? F.size : 1;
  e.size=e.size/(e.fieldScale || 1)*scale;
  e.fieldScale=scale;
}
export function charge(s,n) {
  if (!s.el) return;
  const a=s.el,old=a.charge;
  a.charge=Math.min(U.max,a.charge+n*(reaction(s).gain||1));
  if (old<U.cost && a.charge>=U.cost) s.ev.push({type:"ultReady"});
}
export function cards(s) {
  const list=[];
  for (const id of ["shot","dash","ult"]) {
    const K=SKILL_DEFS[id],B=SKILL_BRANCHES[id],l=s.lv[id];
    const bf=s.event==="boss"&&BOSS_FORM.forms[s.el.id]?.[id];   // (1.22) 고대진화: 보스 기술 이름·분기
    if (l>=B.max) continue;
    const add=(b,name,desc)=> {
      const rarity=CARDS.skillRarity[l];
      list.push({id:"el:"+id+":"+(b||l),skill:id,kind:"skill",branch:b,icon:K.icon,rarity,name,desc,w:CARDS.rarity[rarity].w*1.6});
    };
    if (s.branch[id]) add(null,bf?bf.name:K.name,bf?bf.up:B.upgrade);
    else for (const b of ["A","B"]) add(b,bf?bf[b][0]:B[b].name,bf?bf[b][1]:B[b].desc);
  }
  return list;
}
export function cooldown(s,id) {
  return (SKILL_DEFS[id].cd || 1)/(1+SKILL_BRANCHES[id].haste*s.lv[id]);
}
export function cast(s,id) {
  const element=s.el.id, K=SKILL_DEFS[id], B=SKILL_BRANCHES[id], branch=s.branch[id],b=B[branch]||{}, R=reaction(s);
  const level=Math.max(0,s.lv[id]-1);
  return {id,element,branch,field:s.el.field,damage:K.dmg*(CFG.elementTuning.stagePower[s.stage]||1)*(b.power||1)*(1+level*B.per+(s.pow113?.[id]||0))*(R.power||1),
    radius:(b.radius??K.radius??0)*(R.area||1),turn:(CFG.playerElements?K[element].turn||0:0)+(R.turn||0)};
}
export function elementalDamage(s,c,e,n,damage,kx=0,ky=0,src="reaction",mark=false){
  if(!valid(e)||n<=0)return;
  if(n>0)e.provoked=true;
  if(CFG.overheadElements&&mark)e.mark={id:c.element,until:s.t+REBOOT.markTime};
  // (1.13) 원소 컨셉: 불 = 피해 증가 · 열기 축적 중첩 · 물 = 맞힌 적 둔화
  const EC=ELEMENT_CONCEPT113,cc=EC[c.element];
  if(cc?.power)n*=cc.power;
  if(s.cards?.fireHigh&&c.element==="fire"){const L=EC.lines.heat;n*=1+L.per*(s.heat113||0);s.heat113=Math.min(L.cap*s.cards.fireHigh,(s.t-(s.heatT113||0)<=L.gap?(s.heat113||0):0)+1);s.heatT113=s.t;}
  if(cc?.slow&&n>0){e.slowT=Math.max(e.slowT||0,cc.slowT);e.slowK=Math.min(e.slowK||1,cc.slow);}
  damage(s,e,n*(CFG.playerElements&&CFG.matchups?(ELEMENT_MATCHUPS[c.element]?.[e.affinity]??1):1),kx,ky,src);
}
export function effect(s,c,pos,r,kind="hit",to=null) {
  const a=s.el;
  if (a.fx.length>=24) a.fx.shift();
  a.fx.push({element:c.element,x:pos.x,y:pos.y,r,kind,tx:to?.x,ty:to?.y,t:s.t});
}

function start97(s,c,target=null){
  const k=CFG.live97;
  const f={element:c.element,x:s.p.x,y:s.p.y,r:c.radius,t:s.t,cast:{...c},
    kind:target?"lock97":"ultimate_area",targetId:target?.id,span:k.duration,seen:{}};
  (s.el.live97??=[]).push(f);
  return f;
}
function run97(s,damage){
  const a=s.el,k=CFG.live97;
  if(!a.live97)return;
  if(!k.burst){a.live97=[];return;}
  for(const f of a.live97){
    const age=s.t-f.t;
    if(f.cast.field!==a.field||age+1e-8>=f.span){f.done=true;continue;}
    const lock=f.kind==="lock97";
    const center=lock?s.en.find(o=>o.id===f.targetId&&valid(o)):s.p;
    if(!center){f.done=true;continue;}
    f.x=center.x;f.y=center.y;
    for(const o of lock?[center]:s.en){
      if(a.field!==f.cast.field||s.mode!=="play")return;
      if(!valid(o)||(!lock&&distance(center,o)>f.r))continue;
      const key="e"+o.id;
      if(age+1e-8<(f.seen[key]??0))continue;
      f.seen[key]=age+k.step;
      elementalDamage(s,f.cast,o,f.cast.damage*k.tick,damage,0,0,"ult",true);
    }
  }
  a.live97=a.live97.filter(f=>!f.done);
}
function land97(s,c,t,damage,knock,center){
  const k=CFG.live97,lock=c.branch==="B";
  if(!k.burst){
    if(!lock)effect(s,c,center,c.radius,"ultimate_area");
    if(t)impact(s,c,t,damage,knock,1,0,0,center);
    return;
  }
  const f=start97(s,c,lock?t:null);
  f.x=center.x;f.y=center.y;
  for(const o of lock?[t]:s.en)if(valid(o)&&(lock||distance(o,center)<=c.radius))f.seen["e"+o.id]=k.step;
  if(t)impact(s,c,t,damage,knock,k.first,0,0,center);
  if(!lock)for(const o of [...s.en])if(o!==t&&valid(o)&&distance(o,center)<=c.radius)elementalDamage(s,c,o,c.damage*k.tick,damage,0,0,"ult",true);   // (1.13) 원소폭발 = 착지 1회 + 0.4초 뒤 1회, 범위 전체
}

function status(e,k,t) {
  if(k.slow) {
    e.slowK=Math.min(e.slowT>0?e.slowK:1,k.slow);
    e.slowT=Math.max(e.slowT,t);
  }
  const root=(k.freeze||k.root||k.stun||0)*(boss(e)?0.32:1);
  if(root) e.rootT=Math.max(e.rootT||0,root);
  if(k.freeze) e.ice=root;
  if(k.dot) e.flame={element:k.dotElement||"fire",time:Math.max(e.flame?.time||0,t),dps:Math.max(e.flame?.dps||0,k.dot),tick:e.flame?.tick||0};
}
export function zone(s,c,pos,r,time,dps) {
  const z=s.el.zones;
  if (z.length>=10) z.shift();
  z.push({x:pos.x,y:pos.y,r,time,dps,element:c.element});
}
function trigger(s,c,R,e,damage,knock) {
  const a=s.el;
  if(R.trigger!=="hit" || (a.icd[c.element]||0)>s.t) return;
  a.icd[c.element]=s.t+R.icd;
  a.lastReaction=R.name;
  s.ev.push({type:"reactionText",name:R.name,element:c.element,id:e.id,x:e.x,y:e.y});
  if(R.shield) s.p.shieldT=Math.max(s.p.shieldT,R.shield);
  if(R.heal && s.p.hp<s.p.max) {
    s.p.hp=Math.min(s.p.hp+R.heal,s.p.max);
    s.ev.push({type:"heal",hp:s.p.hp,x:s.p.x,y:s.p.y});
  }
  if(R.zone) zone(s,c,e,R.r,R.time,R.zone*REBOOT.reactionScale);
  if(R.chain) {
    if(valid(e)){effect(s,c,e,0,"pulse");elementalDamage(s,c,e,R.dmg*REBOOT.reactionScale,damage,0,0,"reaction",true);}
    const used=new Set([e]); let prev=e;
    for(let i=0;i<R.chain;i++) {
      let next=null,d=R.r;
      for(const o of s.en) if(valid(o)&&!used.has(o)&&distance(o,prev)<d) {next=o;d=distance(o,prev);}
      if(!next) break;
      effect(s,c,prev,0,"arc",next); used.add(next); prev=next;
      elementalDamage(s,c,next,R.dmg*REBOOT.reactionScale,damage,0,0,"reaction",true);
    }
    return;
  }
  effect(s,c,e,R.r||12,"pulse");
  const targets=s.en.filter(o=>valid(o)&&(o===e || (R.r && distance(e,o)<=R.r)));
  for(const o of targets) {
    if(a.field!==c.field) break;
    status(o,R,R.time);
    if(R.push) {
      const origin=o===e?s.p:e,d=distance(o,origin)||1;
      knock(o,(o.x-origin.x)/d*R.push,(o.y-origin.y)/d*R.push,"dash");
    }
    let n=R.dmg;
    if(R.thaw && o.ice>0) {n+=R.thaw; o.rootT=0; o.ice=0; o.slowT=0; o.slowK=1;}
    if(n) elementalDamage(s,c,o,n*REBOOT.reactionScale,damage,0,0,"reaction",true);
  }
}
export function impact(s,c,e,damage,knock,mul=1,kx=0,ky=0,center=e) {
  if(!valid(e)||c.field!==s.el.field) return;
  const K=CFG.playerElements?SKILL_DEFS[c.id][c.element]:neutral,B=SKILL_BRANCHES[c.id][c.branch]||{},R=reaction(s,c.element);
  const duration=R.duration||1, area=R.area||1;
  const targets=c.radius ? s.en.filter(o=>valid(o)&&distance(center,o)<=c.radius) : [e];
  const single=c.id==="ult"&&c.branch==="B";
  if(K.zone&&!(c.branch==="B"&&c.id!=="dash")) zone(s,c,center,K.radius*area,K.time*duration,K.zone);
  if(c.id!=="ult") effect(s,c,e,c.radius||10,c.id);
  if(c.id!=="ult" && s.t>=s.el.hitAt) {
    s.el.hitAt=s.t+U.hitIcd;
    charge(s,boss(e)?U.bossHit:U.hit);
  }
  for(const o of targets) {
    if(c.field!==s.el.field || s.mode!=="play")break;
    if(!valid(o))continue;
    if(CFG.playerElements)status(o,{...K,dotElement:c.element},K.time*duration);
    status(o,B,(B.time||0)*duration);
    if(c.id==="dash"&&o!==e) continue;
    if((single||c.id==="shot"&&c.branch==="B") && K.zone) status(o,{dot:K.zone,dotElement:c.element},K.time*duration);
    const d=distance(o,s.p)||1,push=K.push||0;
    elementalDamage(s,c,o,c.damage*Math.min(mul,1.65),damage,kx+(o.x-s.p.x)/d*push,ky+(o.y-s.p.y)/d*push,c.id,true);
  }
  if(c.field===s.el.field && s.mode==="play"){
    if(R.trigger==="passive"&&R.name&&(s.el.labelAt[c.element]||0)<=s.t){
      s.el.labelAt[c.element]=s.t+2;
      s.ev.push({type:"reactionText",name:R.name,element:c.element,id:e.id,x:e.x,y:e.y});
    }
    trigger(s,c,R,e,damage,knock);
  }
}
export function tick(s,inp,dt,target,damage,knock) {
  run97(s,damage);
  if(s.mode!=="play")return;
  const a=s.el,p=s.p;
  if(CFG.playerElements && CFG.switchElements && ELEMENTS[inp.element] && inp.element!==a.id) {
    a.id=inp.element; effect(s,{element:a.id},p,12,"swap");
    s.ev.push({type:"element"});
  }
  a.fx=a.fx.filter(f=>s.t-f.t<(f.kind==="ultimate_area"?0.64:0.42));
  for(const f of a.fx)if(f.kind==="ultimate_area"||f.kind==="burstStart"){f.x=p.x;f.y=p.y;}
  for (const z of a.zones) z.time-=dt;
  a.zones=a.zones.filter(z=>z.time>0);
  for(const e of s.en) {
    if(!valid(e)) continue;
    if(e.ice>0) e.ice-=dt;
    if(e.flame) {
      const f=e.flame; f.time-=dt; f.tick+=dt;
      if(f.tick>=0.5){f.tick-=0.5;elementalDamage(s,f,e,f.dps*0.5,damage,0,0,"burn");}
      if(f.time<=0) delete e.flame;
    }
    if(e.dead||s.t<(e.zoneAt||0)) continue;
    let best=null;
    for(const z of a.zones) if((!best||z.dps>best.dps)&&distance(e,z)<=z.r) best=z;
    if(best){e.zoneAt=s.t+0.5;elementalDamage(s,best,e,best.dps*0.5,damage,0,0,"grove",true);}
  }
  const current=a.orbs;
  for(const orb of current){
    if(orb.dead)continue;
    orb.life-=dt;if(orb.life<=0){orb.dead=true;continue;}
    const t=s.en.find(e=>e.id===orb.target&&valid(e)) || target(s,orb.x,orb.y);
    if(!t||!valid(t))continue;
    orb.target=t.id;
    const d=distance(orb,t),step=REBOOT.orbSpeed*dt;
    if(d<=step+8){orb.dead=true;effect(s,orb.cast,t,10,"hit");land97(s,orb.cast,t,damage,knock,t);if(s.el.field!==orb.cast.field)break;}
    else {orb.x+=(t.x-orb.x)/d*step;orb.y+=(t.y-orb.y)/d*step;}
  }
  if(a.orbs===current)a.orbs=current.filter(o=>!o.dead);
  const echo=a.echo99&&s.t>=a.echo99.at;
  if((echo||inp.skill?.[2]&&a.charge>=U.cost)&&s.mode==="play"){
    const c=echo?a.echo99.cast:cast(s,"ult");
    if(echo)delete s.p.caught110;delete a.echo99;
    if(c.branch==="B"){
      const t=s.en.find(o=>valid(o)&&boss(o)) || target(s,p.x,p.y);
      if(!t||!valid(t))return;
      if(!echo)a.charge-=U.cost;
      c.radius=0;a.orbs.push({cast:c,target:t.id,x:p.x,y:p.y,life:REBOOT.orbLife});
      effect(s,c,p,12,"burstStart");
    } else {
      if(!echo)a.charge-=U.cost;
      c.radius=REBOOT.burstRadius;
      const t=s.en.find(o=>valid(o)&&distance(o,p)<=c.radius);
      land97(s,c,t,damage,knock,p);
    }
    if(echo)return;
    if(CFG.choice99&&CFG.buildCards&&CFG.live97.evolution&&s.bossKills>=1&&s.cards.nova95&&s.evo99?.nova95==="B")
      a.echo99={at:s.t+E99.delay,cast:{...c,damage:c.damage*E99.echo}};
    p.inv=Math.max(p.inv,U.inv);
    s.ev.push({type:"ultimate"});
  }
}
