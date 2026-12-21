import assert from "node:assert/strict";
import {createGame,step,stageDur,restoreElements,devElementUpgrade} from "../js/core.js";
import {CFG,TACTICAL_WAVES as T,REBOOT,ENEMIES,FIELD_REACTIONS} from "../js/data.js";
import * as El from "../js/elements.js";
const tick=s=>step(s,{mx:0,my:0,skill:[]},1/60);
for(let stage=0;stage<5;stage++)for(let seed=1;seed<=6;seed++){
 const s=createGame(seed,{diff:"normal"});s.stage=stage;El.enterField(s,()=>0.5);
 s.p.inv=999;s.stageT=0;s.spawnT=0;s.eliteT=999;
 for(let i=0;i<3600;i++){tick(s);s.ev.length=0;assert(s.en.filter(e=>e.kind!=="chest").length<=T.cap[stage]);assert(!s.en.some(e=>e.kind==="gslime"));}
 assert(s.en.length>0);
}
console.log("PASS 30 seeded stage runs: sparse waves, caps and disabled golden slime");
const s=createGame(1);s.spawnT=0;s.eliteT=999;tick(s);
const e=s.en[0];assert(e.max>=Math.round(ENEMIES[e.kind].hp*2.35));
s.en.push({...e,id:99999,kind:"gslime"});restoreElements(s);assert(!s.en.some(e=>e.kind==="gslime"));
s.freeStones=true;const before=s.lv.shot;assert(devElementUpgrade(s,"shot","A"));assert.equal(s.lv.shot,before+1);
assert(!devElementUpgrade(s,"shot","B"));assert(devElementUpgrade(s,"shot"));
console.log("PASS HP, loaded golden slime removed, developer free upgrade branch lock");
