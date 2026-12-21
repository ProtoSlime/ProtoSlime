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
const equip=(s,id)=>{s.offer=[{...BUILD_CARDS.find(c=>c.id===id),kind:'build',fx:{}}];return pickCard(s,0)};
const fire=(s,i=1)=>{s.cd.shot=s.cd.dash=0;const skill=[];skill[i]=true;step(s,{mx:0,my:0,skill},1/120)};
import {cast} from '../js/elements.js';
function wait(s,n){while(n--)tick(s)}
import {restoreElements} from '../js/core.js';
function evo(id,branch){
 const [s,e]=setup("snail");e.rootT=60;e.cd=99;s.bossKills=1;
 assert(equip(s,id));assert.equal(s.offer.length,2);
 const n=s.picks;restoreElements(s);assert.equal(s.offer[0].kind,"evolve");
 assert(pickCard(s,branch==="A"?0:1));assert.equal(s.evo99[id],branch);
 assert(!s.offer);assert.equal(n,s.picks);return [s,e];
}
for(const branch of ["A","B"]){
 const a=branch==="A";
 {
  const [s,e]=evo("cleave95",branch);fire(s);wait(s,27);
  const shards=s.shots.filter(b=>b.secondary==="shard");
  assert.equal(shards.length,a?5:2);
  if(!a){
   const q=shards[0];s.en.push({...e,id:445,x:q.x,y:q.y});tick(s);
   assert.equal(s.shots.filter(b=>b.secondary==="chip").length,2);
   wait(s,160);assert(!s.shots.length);
  }
 }
 {
  const [s,e]=evo("reflux95",branch);s.p.hp=s.p.max-1;
  for(let i=0;i<8;i++){
   fire(s);const b=s.shots.at(-1);b.home=true;b.pierce=5;b.x=e.x;b.y=e.y;
   tick(s);if(a)assert(s.el.fx.some(f=>f.kind==="pulse"));s.shots=[];
  }
  assert.equal(s.p.hp,s.p.max-(a?1:0));
 }
 {
  const [s,e]=evo("mirror95",branch);e.x=s.p.x+30;e.y=s.p.y;fire(s,0);let hits=0,old=e.hp;   // 1.13: A 넓은 충격파 · B 여진(두 번)
  for(let i=0;i<120;i++){tick(s);if(e.hp!==old){hits++;old=e.hp;}}
  assert(hits>=(a?1:2));
 }
 {
  const [s,e]=evo("fan95",branch);e.x+=60;fire(s);fire(s);wait(s,33);
  assert.equal(s.shots.filter(b=>b.secondary==="fan").length,a?4:3);
 }
 {
  const [s,e]=evo("feast95",branch);s.p.fed=true;fire(s);
  if(!a)assert(s.shots[0].pierce>1000);
  wait(s,30);assert.equal(s.el.fx.some(f=>f.kind==="pulse"),a);
 }
 {
  const [s,e]=evo("nova95",branch);s.el.charge=100;fire(s,2);
  const stars=s.shots.filter(b=>b.secondary==="nova");assert.equal(stars.length,12);
  assert.equal(stars.every(b=>b.cast.turn>0),a);
  wait(s,205);assert.equal(s.el.live97.length,a?0:1);
  assert(s.el.charge>=0&&s.el.charge<100);wait(s,210);assert(!s.el.live97.length);
 }
 console.log("PASS six branches",branch)
}
{
 const [s,e]=setup("snail");equip(s,"fan95");equip(s,"nova95");
 s.bossKills=1;s.bossOffer=true;tick(s);assert(s.offer.boss);
 pickCard(s,0);assert.equal(s.offer[0].base,"fan95");
 pickCard(s,1);restoreElements(s);assert.equal(s.offer[0].base,"nova95");
 pickCard(s,0);assert.equal(s.evo99.fan95,"B");assert.equal(s.evo99.nova95,"A");
 assert(!createGame(22).evo99);assert(!s.offer);
 CFG.choice99=false;const [o]=setup("snail");o.bossKills=1;equip(o,"nova95");tick(o);assert(!o.offer);
 CFG.choice99=true;
}
console.log("PASS boss reward, ordering, reset, rollback");
