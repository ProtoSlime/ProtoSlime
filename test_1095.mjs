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
import {BUILD_CARDS,CLEAR_PRIZES} from '../js/data.js';
import {loadMeta} from '../js/meta.js';
import {restoreElements} from '../js/core.js';
const choices=new Set();
for(let i=0;i<100;i++){
 const s=createGame(i);pickCard(s,i%3);s.cardProgress=4;s.stones=4;tick(s);
 assert.equal(s.offer.length,3);assert.equal(s.offer[2].kind,'build');choices.add(s.offer[2].id);
 assert(pickCard(s,2));
}
assert.equal(choices.size,6);
console.log('PASS first offer 100 seeds, 6 cards');
const equip=(s,id)=>{s.offer=[{...BUILD_CARDS.find(c=>c.id===id),kind:'build',fx:{}}];return pickCard(s,0)};
const fire=(s,i=1)=>{s.cd.shot=s.cd.dash=0;const skill=[];skill[i]=true;step(s,{mx:0,my:0,skill},1/120)};
{
 const [s,e]=setup('snail');e.cd=999;e.rootT=9;s.en.push({...e,id:e.id+1,y:e.y+30,hp:1e4,max:1e4});   // 1.13 튕김탄: 튕길 다른 적
 equip(s,'cleave95');equip(s,'reflux95');fire(s);
 let home=false,shardHome=false,shards=0;const seen=()=>{home||=s.shots.some(b=>b.home&&b.primary);shardHome||=s.shots.some(b=>b.secondary==='shard'&&b.home);shards=Math.max(shards,s.shots.filter(b=>b.secondary==='shard').length);};
 for(let i=0;i<132;i++){tick(s);seen();}
 assert(home);assert.equal(shards,2);   // 1.13: 파편은 사거리 끝 근처에 적이 있을 때만 튕김
 for(let i=0;i<220;i++)tick(s);
 assert(!s.shots.length);restoreElements(s);assert.equal(s.cards.cleave95,1);
 assert(equip(s,'feast95'));assert(!equip(s,'mirror95'));
 assert(!createGame(5).cards.cleave95);
}
{
 const [s,e]=setup('snail');e.cd=999;e.rootT=9;e.x+=52;
 equip(s,'fan95');equip(s,'mirror95');
 for(let i=0;i<3;i++)fire(s);
 assert.equal(s.shots.length,5);
 s.shots=[];fire(s,0);   // 1.13: 점액 충격파 + 세 갈래 → 대시 끝에 4방향 탄
 let n=0;
 for(let i=0;i<60;i++){tick(s);n=Math.max(n,s.shots.filter(b=>b.secondary==="fan").length);}
 assert.equal(n,4);assert(!s.el.clone);
}
{
 const [s,e]=setup('snail');equip(s,'feast95');equip(s,'nova95');
 s.splats=[{x:s.p.x,y:s.p.y,t:-1,kind:'bug',col:'blue',seed:3}];tick(s);
 assert(s.p.fed);fire(s);assert(s.shots[0].fed&&s.shots[0].pierce===2&&!s.p.fed);
 s.el.charge=100;fire(s,2);assert.equal(s.shots.filter(b=>b.secondary==='nova'&&b.pierce===2).length,8);
}
console.log('PASS combinations, cap, save restoration and reset');
const m=newMeta();
for(const diff of ['easy','normal','hard','normal'])for(let i=0;i<3;i++){
 const r={diff,clear:true,mode:'normal',minutes:6,t:360,absorbed:0,kills:0,bossKills:3};
 settle(m,r);
}
assert(CLEAR_PRIZES.every(h=>m.hats.filter(k=>k===h.id).length===1));
const prior=loadMeta(JSON.stringify({...m,hats:[]}));assert.equal(prior.hats.length,4);
assert.deepEqual(loadMeta(JSON.stringify(prior)).hats,prior.hats);
console.log("PASS cosmetics, migration, no duplicates");
