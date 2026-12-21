import assert from "node:assert/strict";
import {createGame,step,cardCost,pickCard,manualElementUpgrade,restoreElements} from "../js/core.js";
import {grantStones} from "../js/resources.js";
import {FIELD_DEFS,FIELD_REACTIONS,SKILL_COST} from "../js/data.js";
import * as E from "../js/elements.js";
const mk=()=>{let s=createGame(7);s.p.inv=999;s.spawnT=s.eliteT=999;s.en=[];return s};
const tick=s=>step(s,{mx:0,my:0,skill:[]},1/120);
let s=mk();grantStones(s,25);const n=cardCost(s);tick(s);assert(s.offer);assert.equal(s.stones,25);assert.equal(s.cardProgress,25-n);
let i=s.offer.findIndex(c=>c.kind!=="skill"||c.skill!=="shot");if(i<0)i=0;pickCard(s,i);
const before=s.cardProgress,cost=SKILL_COST[s.lv.shot],branch=s.branch.shot?null:"A";
assert(manualElementUpgrade(s,"shot",branch));assert.equal(s.stones,25-cost);assert.equal(s.cardProgress,before);assert(!manualElementUpgrade(s,"shot","B"));
const old=JSON.parse(JSON.stringify(s));delete old.cardProgress;restoreElements(old);assert.equal(old.cardProgress,old.stones);
console.log("PASS separate card progress, paid upgrade, opposite branch blocked and old save fallback");
s=mk();s.drops=[{x:s.p.x+39,y:s.p.y,vx:50,vy:0,v:1}];let t=0;while(s.drops.length&&t++<100)tick(s);assert(t<=16&&s.stones===1,t);
s.mana=[{id:99,x:s.p.x+24,y:s.p.y,vx:0,vy:0,z:9,vz:0,t:0.15}];t=0;while(s.mana.length&&t++<100)tick(s);assert(t<=12&&s.manaGot===1,t);
console.log("PASS fast pickup at 120 ticks/s, no duplicate grant");
for(const f of Object.keys(FIELD_DEFS))for(const id of ["fire","water","grass"]){
 s=mk();s.el.field=f;s.el.id=id;
 const e={id:1,kind:"bug",hp:1000,max:1000,x:12,y:8,st:"walk",affinity:"fire",slowT:0,slowK:1};s.en=[e];
 const c=E.cast(s,"shot"),hit=()=>E.impact(s,c,e,()=>{},()=>{});
 for(let k=0;k<15;k++)hit();
 const labels=s.ev.filter(v=>v.type==="reactionText");assert.equal(labels.length,1);assert.equal(labels[0].name,FIELD_REACTIONS[f][id].name);
}
console.log("PASS all 15 colored reaction labels, one label per ICD");
