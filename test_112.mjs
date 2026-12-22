import {CFG as CFG_X} from "../js/data.js"; CFG_X.x122=false;   // 기존(1.21까지) 패턴 검증 · 새 패턴은 test_122
import assert from 'node:assert/strict';
import {createGame,pickCard,step} from '../js/core.js';
import {BOSS_DEFS,EXTRA_ATTACKS,SIGNATURES,CFG} from '../js/data.js';
import {settle,settlePart,newMeta} from '../js/meta.js';
import {bossPaths,bossFrame,bossOrigin} from '../js/bosses.js';
import {forageStep} from '../js/forage.js';
const tick=s=>step(s,{mx:0,my:0,skill:[]},1/120);
function setup(kind,eliteSpawn=false){
 const s=createGame(12);pickCard(s,1);s.spawnT=s.eliteT=999;s.ores=[];s.p.inv=999;
 const e={id:333,kind,x:s.p.x+40,y:s.p.y,col:"red",affinity:BOSS_DEFS[kind]?.affinity||"grass",hp:1000,max:1000,st:"walk",anim:0,cd:0,tm:0,atkCd:0,tcd:0,burnT:0,acidT:0,slowT:0,slowK:1,hurtT:0,size:1,chain:0,dx:1,dy:0,lunge:true,specialNext:true,eliteSpawn};
 s.en=[e];if(BOSS_DEFS[kind])s.boss=e.id;
 return [s,e];
}
import {STAMPS112} from '../js/data.js';
import {loadMeta} from '../js/meta.js';
for(const kind of ['boss1','bossThief','boss2']){
 for(const diff of ['easy','normal','hard']){
  const [s,e]=setup(kind);s.diff=diff;tick(s);
  const zones=bossPaths(e),base=BOSS_DEFS[kind].patterns[1];
  assert.equal(zones.length,Math.max(3,base.count+({easy:-2,normal:2,hard:4})[diff]));
  while(e.st==='tele')tick(s);
  assert.equal(s.eshots.length,zones.length);
  assert.equal(s.eshots.some(b=>b.land),diff!=='easy');
  s.p.y+=40;
  while(e.st==='lunge')tick(s);
  if(diff!=='hard'){assert.equal(e.st,'rest');continue;}
  assert.equal(e.st,'tele');assert.equal(e.ty,s.p.y);
  const second=bossPaths(e);assert.equal(second.length,zones.length-2);
  s.p.y-=50;
  while(e.st==='tele')tick(s);
  const bullets=s.eshots.slice(-second.length);
  for(const [i,b] of bullets.entries()){
    assert(!b.land);assert(Math.abs(second[i].path[2]*b.vy-second[i].path[3]*b.vx)<.001);
  }
  while(e.st==='lunge')tick(s);
  assert.equal(e.st,'rest');
 }
}
console.log("PASS 9 boss and difficulty combinations, locked follow-up paths, no third volley");
const m=loadMeta('{"mana":130,"hats":["chef","straw"]}');   // 1.13: 예전 치장(straw)은 정리, 요리사 모자는 유지
const r={kills:0,absorbed:0,bossKills:3,minutes:5,bonus:0,mana:0,clear:true,t:300,mode:'normal',diff:'easy',element:'fire'};
assert.equal(m.mana,130);
for(const opt of [{fled:true},{clear:false},{mode:'rush'},{element:undefined}])settle(m,{...r,...opt});
assert.equal(m.stamps112.length,0);
for(const element of ['fire','water','grass']){
 for(const diff of ['easy','normal','hard']){
  assert(settle(m,{...r,element,diff}).stamp);
  assert(!settle(m,{...r,element,diff}).stamp);
 }
 assert(m.hats.includes(STAMPS112.find(h=>h.element===element).id));
}
const restored=loadMeta(JSON.stringify(m));
assert.equal(restored.stamps112.length,9);
assert(restored.hats.includes('chef'));assert(!restored.hats.includes('straw'));
for(const h of STAMPS112)assert.equal(restored.hats.filter(k=>k===h.id).length,1);
CFG.stamps112=false;assert(!settle(newMeta(),r).stamp);
console.log("PASS old save, stamps, repeat clears, eligibility, 4 unique rewards and rollback");
