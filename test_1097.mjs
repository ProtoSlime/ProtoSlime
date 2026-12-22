import assert from 'node:assert/strict';
import {createGame,pickCard,step} from '../js/core.js';
import {BOSS_DEFS,EXTRA_ATTACKS,SIGNATURES,CFG,ELEMENT_CONCEPT113} from '../js/data.js';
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
for(const hz of [30,60,120])for(const branch of ["A","B"])for(const mode of ["steady","late","leave","resume","rollback"]){
 const [s,e]=setup("snail");e.cd=999;e.rootT=10;s.el.charge=100;s.branch.ult=branch;
 const full=cast(s,'ult').damage*(ELEMENT_CONCEPT113[s.el.id]?.power||1);   // 1.13 원소 컨셉 배율
 CFG.live97.burst=mode!=="rollback";
 let t=null,hits=[],old=e.hp;
 for(let i=0;i<2.4*hz;i++){
   if(branch==="A"&&mode==="late")e.x=s.p.x+(i<Math.ceil(1.55*hz)?120:40);
   if(mode==="leave"&&i===hz/2)e.x=s.p.x+150;
   if(mode==="resume"&&i===hz/2)s.el.live97=JSON.parse(JSON.stringify(s.el.live97));
   step(s,{mx:0,my:0,skill:[false,false,i===0]},1/hz);
   if(s.el.live97.length&&t===null)t=s.el.live97[0].t;
   if(e.hp!==old){hits.push([i/hz,old-e.hp]);old=e.hp;}
 }
 const n=mode==="late"&&branch==="A"?0:mode==="rollback"?1:2;   // 1.13 원소폭발 2회
 assert.equal(hits.length,n,JSON.stringify({mode,hz,branch,hits}));
 if(n===2&&mode!=="leave")assert(Math.abs(1000-e.hp-3*full)<.5,String(1000-e.hp)+" "+full);
 assert(!s.el.live97.length);
 if(t!==null)assert(hits.every(([when])=>when-t<0.8));
 CFG.live97.burst=true;
}
console.log('PASS 30 burst cases, area, lock, entry, exit, serialization, rollback, 30/60/120');
for(const field of ['lava','abyss','rainforest']){
 const [s,e]=setup("snail");e.cd=100;e.x=s.p.x+28;s.el.field=field;s.cd.dash=1;
 s.splats=[1,2].map(seed=>({x:s.p.x,y:s.p.y,t:-1,kind:'bug',col:'blue',seed}));tick(s);
 assert.equal(s.stats.absorbed,2);
 if(field==='lava')assert.equal(s.el.zones.length,1);
 if(field==='abyss')assert(s.cd.dash>.5&&s.cd.dash<.6);
 if(field==='rainforest')assert(e.rootT>.7);
}
console.log('PASS 3 field bonuses, overlapping pools');
for(const key of ["cleave95","reflux95","mirror95","fan95","feast95","nova95"]){
 const [s,e]=setup("snail");e.rootT=10;e.cd=999;
 equip(s,key);s.bossKills=1;
 if(key==="mirror95"){
  e.x=s.p.x+30;e.y=s.p.y;const hp=e.hp;fire(s,0);for(let i=0;i<60;i++)tick(s);assert(e.hp<hp)   // 1.13 충격파
 }else if(key==="nova95"){
  s.el.charge=100;fire(s,2);assert.equal(s.shots.filter(b=>b.secondary==="nova").length,12)
 }else if(key==="fan95"){fire(s);fire(s);assert.equal(s.shots.length,4)}
 else if(key==="feast95"){s.p.fed=true;fire(s);assert.equal(s.shots[0].pierce,4)}
 else {fire(s);for(let i=0;i<30;i++)tick(s);
 if(key==="cleave95")assert.equal(s.shots.filter(b=>b.secondary==="shard").length,3);
 else {assert.equal(s.shots.length,0);const e2={...e,id:334,x:e.x+30,hp:1000};s.en.push(e2);fire(s);let h=null;for(let i=0;i<60&&!h;i++){tick(s);h=s.shots.find(b=>b.home);}assert(h&&h.pierce===4&&h.target===334);for(let i=0;i<60;i++)tick(s);assert(e2.hp<1000)}}
}
console.log("PASS 6 evolved card mechanics");
