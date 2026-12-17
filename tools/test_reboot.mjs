import assert from "node:assert/strict";
import {createGame,step,stageDur,cardList,pickCard,restoreElements} from "../js/core.js";
import {REBOOT,BOSS_DEFS,FIELD_DEFS,FIELD_REACTIONS,ELEMENT_MATCHUPS,ULTIMATE_CONFIG as UATCH,ENEMIES,SANCTUARY} from "../js/data.js";
import {REBOOT_FRAMES} from "../js/rebootArt.js";
import * as El from "../js/elements.js";
import {bossStep,bossPaths,bossFrame} from "../js/bosses.js";
const tick=(s,input={})=>step(s,{mx:0,my:0,skill:[],...input},1/60);
const enemy=(id,x,y,affinity="fire")=>({id,x,y,kind:"bug",col:"red",affinity,hp:1000,max:1000,st:"walk",anim:0,cd:100,tm:0,atkCd:100,tcd:0,burnT:0,acidT:0,slowT:0,slowK:1,hurtT:0,size:1,chain:0});
function setup(){const s=createGame(123);s.spawnT=s.eliteT=999;s.p.inv=999;s.el.field="abyss";s.en=[];return s;}
const damage=(s,e,n)=>e.hp-=n;
const no=()=>{};
for(let seed=1;seed<=30;seed++){
 const s=createGame(seed);assert.equal(new Set(s.el.route).size,5);
 for(let i=0;i<5;i++){s.stage=i;El.enterField(s,()=>0.5);assert.equal(s.el.field,s.el.route[i]);}
 const copy=JSON.parse(JSON.stringify(s));restoreElements(copy);assert.deepEqual(copy.el.route,s.el.route);
}
console.log("PASS 30 seeded routes, five distinct fields and save restore");
for(const id of ["fire","water","grass"])for(const affinity of ["fire","water","grass","electric","ice"]){
 const s=setup();s.el.id=id;const e=enemy(42,12,8,affinity);s.en=[e];const c=El.cast(s,"shot");
 s.el.icd[id]=999;El.impact(s,c,e,damage,no);
 assert(Math.abs(1000-e.hp-c.damage*ELEMENT_MATCHUPS[id][affinity])<1e-6);assert.equal(e.mark.id,id);
}
console.log("PASS 15 affinity multipliers, attachment, source snapshot");
for(const f of Object.keys(FIELD_DEFS))for(const id of ["fire","water","grass"]){
 const s=setup();s.el.field=f;s.el.id=id;const e=enemy(42,12,8),o=enemy(43,18,8);s.en=[e,o];
 const c=El.cast(s,"shot");El.impact(s,c,e,damage,no);const r=FIELD_REACTIONS[f][id];
 if(r.trigger==="hit"){assert.equal(s.el.lastReaction,r.name);const icd=s.el.icd[id];El.impact(s,c,e,damage,no);assert.equal(s.el.icd[id],icd);}
 else assert(c.damage>0);
}
console.log("PASS 15 field combinations and hit ICD");
{
 const s=setup();s.el.field="abyss";s.el.id="water";s.el.charge=UATCH.cost;s.branch.ult="A";
 const a=enemy(1,38,8),b=enemy(2,70,8);s.en=[a,b];El.tick(s,{skill:[false,false,true]},1/60,()=>a,damage,no);
 assert(a.hp<1000);assert.equal(b.hp,1000);assert.equal(s.el.charge,0);assert(s.el.fx.some(f=>f.kind==="ultimate_area"&&f.x===s.p.x));
 const t=setup();t.branch.ult="B";t.el.charge=UATCH.cost;t.el.id="water";const e=enemy(3,80,8),o=enemy(4,82,8);t.en=[e,o];
 El.tick(t,{skill:[false,false,true]},1/60,()=>e,damage,no);assert.equal(e.hp,1000);assert.equal(t.el.orbs.length,1);
 t.el.id="grass";
 for(let i=0;i<70;i++){t.t+=1/60;El.tick(t,{},1/60,()=>e,damage,no);}
 assert(e.hp<1000);assert.equal(e.mark.id,"water");assert.equal(o.hp,1000);assert.equal(t.el.orbs.length,0);
}
console.log("PASS burst area centered, delayed homing orb, single target, snapshot");
for(const [id,B] of Object.entries(BOSS_DEFS)){
 const s=setup();s.el.field=Object.keys(FIELD_DEFS).find(k=>FIELD_DEFS[k].boss===id);
 s.stageT=stageDur(s);tick(s);
 const e=s.en.find(e=>e.id===s.boss);assert.equal(e.kind,id);assert.equal(e.max,REBOOT.bossHp[0]);
 for(let j=0;j<2;j++){
  const p=B.patterns[j];e.st="tele";e.piPattern=j;e.tm=p.tele;e.anim=0;e.dx=1;e.dy=0;e.tx=e.x+10;e.ty=e.y;
  assert(REBOOT_FRAMES[bossFrame(e)]);assert(bossPaths(e).length);
  e.tm=0;s.p.x=e.x+6;s.p.y=e.y;let hits=0;
  bossStep(s,e,ENEMIES[id],s.p,6,10,1/60,()=>hits++);
  assert.equal(e.st,"lunge");assert(REBOOT_FRAMES[bossFrame(e)]);
  for(let k=0;k<25;k++){e.tm-=1/60;bossStep(s,e,ENEMIES[id],s.p,6,10,1/60,()=>hits++);}
  assert.equal(hits,1);
 }
}
console.log("PASS five bosses, ten unique attack animations/hit checks");
for(const skill of ["shot","dash","ult"]){const s=setup();let cards=cardList(s).filter(c=>c.skill===skill);s.offer=cards;assert(pickCard(s,0));const br=s.branch[skill];tick(s,{element:"grass"});assert.equal(s.branch[skill],br);assert(!cardList(s).some(c=>c.skill===skill&&c.branch));}
assert.deepEqual(createGame().branch,{});
assert(SANCTUARY.objs.every(o=>REBOOT_FRAMES["sanct_"+o.id]));
console.log("PASS 3 branch locks, switch, reset, six lobby sprites");
