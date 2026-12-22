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
for(const [diff,mul] of Object.entries({easy:1,normal:1.5,hard:2})){
 const run={diff,kills:0,absorbed:0,bossKills:0,minutes:0,bonus:20,mana:10,clear:false,t:400,mode:'normal'},m=newMeta(),paid={};
 assert.deepEqual(settlePart(m,run,paid),{jelly:20*mul,mana:10*mul});
 assert.deepEqual(settlePart(m,run,paid),{jelly:0,mana:0});
 const result=settle(m,{...run,clear:true,paid});
 assert.equal(result.earned,60*mul);assert.equal(result.mana,0);assert.equal(result.honor.diff,diff);
 assert.equal(m.best.byDifficulty[diff].best,400);
}
console.log("PASS payouts x3, partial, duplicate prevention, honors and records");
const [c]=setup('bug');
c.forage.chests=['common','rare','legend'].map((rar,i)=>({x:c.p.x+19,y:c.p.y+4,rar,state:['spawn','idle','shake'][i],t:0,id:i,prog:.4}));
forageStep(c,{},.01);assert(!c.forage.opened);c.p.x+=2;c.p.dashT=.1;
for(let i=0;i<20;i++)forageStep(c,{mx:1},.01);
assert.equal(c.forage.opened,3);assert.equal(c.chestNear,null);
console.log("PASS auto open x3 while dashing");
for(const [kind,mode] of Object.entries(SIGNATURES)){
 const [s,e]=setup(kind);e.style=1;tick(s);assert.equal(e.alt.mode,mode);const n=e.alt.zones.length;
 for(let i=0;i<130&&e.alt;i++)tick(s);
 assert(!e.alt);assert.equal(s.eshots.length+s.epools.length,n,kind);
}
console.log('PASS 10 new signatures');
CFG.patterns112=false;
for(const kind of ['boss1','bossThief','boss2']){
 const id=BOSS_DEFS[kind].affinity;
 for(const diff of ['easy','normal','hard']){
  const [s,e]=setup(kind);s.diff=diff;tick(s);
  const zones=bossPaths(e),origin=bossOrigin(e);
  assert.equal(e.lastCast,'volley');assert(bossFrame(e).endsWith('_0'));
  assert.equal(zones.length,BOSS_DEFS[kind].patterns[1].count+({easy:0,normal:2,hard:4})[diff]);
  s.p.y+=60;
  while(e.st==='tele')tick(s);
  assert(bossFrame(e).endsWith('_1'));assert.equal(s.eshots.length,zones.length);
  for(const [i,b] of s.eshots.entries()){
   assert(Math.abs(b.x-b.vx/120-origin[0])<.01);
   assert(Math.abs(b.y-b.vy/120-origin[1])<.01);
   assert(Math.abs(zones[i].path[2]*b.vy-zones[i].path[3]*b.vx)<.001);
  }
  for(let i=0;i<220&&!s.epools.length;i++)tick(s);
  assert(s.epools.length&&s.epools.every(q=>q.affinity===id&&q.bossCast));
 }
 for(const distance of [24,55,66,100,118]){   // 1.13: 고리 안쪽 60
  const [s,e]=setup(kind);e.turn=5;e.x=s.p.x+distance;tick(s);
  assert.equal(e.alt.mode,distance===24?'slam':'ring');
  s.p.inv=0;
  const hp=s.p.hp;
  for(let i=0;i<180&&e.alt;i++)tick(s);
  assert.equal(s.epools[0].affinity,id);
  assert.equal(hp-s.p.hp,[24,66,100].includes(distance)?1:0,kind+distance);
 }
 console.log('PASS',kind,'muzzle, frames, counts, colored landing, slam and annulus');
}
