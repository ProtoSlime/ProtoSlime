import assert from "node:assert/strict";
import {CFG,ELITE_ATTACKS,ELITE_SPAWN_KINDS,ELEMENTS,ENEMIES} from "../js/data.js";
import {ELITE_FRAMES} from "../js/eliteArt.js";
import {eliteAttack,eliteSprite,eliteStep} from "../js/elite.js";
import {createGame,step,recommendCard} from "../js/core.js";
const input={mx:0,my:0,skill:[]};
const dt=1/120;
assert.equal(Object.keys(ELITE_FRAMES).length,108);
for(const [kind,a] of Object.entries(ELITE_ATTACKS)) for(const [element,E] of Object.entries(ELEMENTS)) {
 const e={id:7,kind,col:E.col,st:"walk",tm:0,cd:0,anim:0,x:0,y:0,fieldScale:1.16,evolved:true};
 assert.equal(eliteAttack(e),a);
 assert(ELITE_FRAMES[eliteSprite(e)]);
 const s={p:{x:a.range*.65,y:0},eshots:[],ev:[]};
 let hits=0;const hurt=()=>hits++;
 eliteStep(s,e,a,s.p,s.p.x,0,dt,()=>true,hurt);
 assert.equal(e.st,"tele"); assert(ELITE_FRAMES[eliteSprite(e)]);
 e.tm=0;eliteStep(s,e,a,s.p,s.p.x,0,dt,()=>true,hurt);
 assert.equal(e.st,"lunge");assert(ELITE_FRAMES[eliteSprite(e)]);
 for(let i=0;i<Math.ceil(a.strike/dt)+2;i++){e.tm-=dt;eliteStep(s,e,a,s.p,Math.hypot(s.p.x-e.x,s.p.y-e.y)||1,0,dt,()=>false,hurt);}
 assert.equal(e.st,"rest");assert(ELITE_FRAMES[eliteSprite(e)]);
 if(a.mode==="spore") {assert.equal(s.eshots.length,3);assert.equal(hits,0);}
 else assert.equal(hits,1,kind+" hit");
}
for(const state of [{evolved:true},{eliteSpawn:true},{minion:true},{fieldScale:1.16}]) assert(eliteAttack({kind:"ant",...state}));
assert(!eliteAttack({kind:"boss1",fieldScale:1.16}));assert(!eliteAttack({kind:"chest",fieldScale:1.16}));
CFG.eliteMobs=false;assert(!eliteAttack({kind:"beetle"}));CFG.eliteMobs=true;
console.log("PASS 108 frames, elite eligibility, all six attacks + element variants, rollback");
const seen=new Set();
for(let seed=0;seed<120;seed++) {
 const s=createGame(seed);s.eliteT=0;s.spawnT=999;s.p.inv=999;step(s,input,dt);
 const e=s.en.find(e=>e.eliteSpawn);assert(e);assert(ELITE_SPAWN_KINDS.includes(e.kind));seen.add(e.kind);
}
assert.equal(seen.size,6);console.log("PASS all six periodic elite spawn types");
for(let seed=0;seed<30;seed++) {
 const s=createGame(seed);s.p.inv=999;s.spawnT=999;s.eliteT=999;
 s.en=[{id:55,kind:"chest",hp:1,max:30,x:s.p.x+10,y:s.p.y,st:"walk",tm:0,cd:2,anim:0,size:1,col:"wild",life:14,atkCd:8,slowT:0,slowK:1,acidT:0,tcd:0,hurtT:0,burnT:0}];
 s.p.fx=1;s.p.fy=0;s.cd.shot=0;
 for(let i=0;i<90&&s.en.length;i++) step(s,{...input,skill:[false,true,false]},dt);
 assert(s.ev.some(e=>e.type==="kill"&&e.kind==="chest"));assert.equal(s.drops.length+s.stones,4);
}
console.log("PASS treasure guaranteed 4 stones across 30 seeds");
const s=createGame(5),cards=[{rarity:"common"},{rarity:"rare"},{rarity:"epic"},{rarity:"legend"}];
assert.equal(recommendCard(s,cards),3);s.p.hp=1;cards[0].fx={heal:2};assert.equal(recommendCard(s,cards),0);
console.log("PASS card rarity and urgent healing");
for(const kind of ["ant","frog","thief","beetle","snail"]) {
 const a=ELITE_ATTACKS[kind],e={kind,id:1,col:"red",x:0,y:0,st:"walk",tm:0,cd:0,eliteSpawn:true};
 const s={p:{x:a.range*.7,y:0},eshots:[],ev:[]};
 let hits=0;const hurt=()=>hits++;
 eliteStep(s,e,a,s.p,s.p.x,0,dt,()=>true,hurt);
 s.p.y=100;e.tm=0;eliteStep(s,e,a,s.p,100,0,dt,()=>true,hurt);
 for(let i=0;i<Math.ceil(a.strike/dt)+2;i++){e.tm-=dt;eliteStep(s,e,a,s.p,100,0,dt,()=>false,hurt);}
 assert.equal(hits,0,kind+" dodge");
}
console.log("PASS locked windup direction and dodge for all direct elite attacks");
