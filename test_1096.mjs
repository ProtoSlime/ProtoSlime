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
import {BUILD_CARDS,CLEAR_PRIZES} from '../js/data.js';
const equip=(s,id)=>{s.offer=[{...BUILD_CARDS.find(c=>c.id===id),kind:'build',fx:{}}];return pickCard(s,0)};
const fire=(s,i=1)=>{s.cd.shot=s.cd.dash=0;const skill=[];skill[i]=true;step(s,{mx:0,my:0,skill},1/120)};
function wait(s,n){while(n--)tick(s)}
function trial(id){
 const [s,e]=setup("snail");s.el.id=id;e.rootT=10;e.cd=999;
 return [s,e];
}
{
 const [s,e]=trial("fire");
 for(let i=1;i<=3;i++){fire(s);wait(s,65);assert.equal(s.p.heat96,i%3)}
 assert(s.el.fx.some(f=>f.kind==="pulse"));fire(s,0);wait(s,24);
 assert.equal(s.el.zones.filter(z=>z.r===10).length,4);
}
{
 const [s,e]=trial("water");s.en.push({...e,id:345,y:e.y+40});fire(s);wait(s,30);
 assert.equal(s.shots.filter(b=>b.secondary==="bounce").length,1);
 wait(s,35);assert(s.en[1].hp<1000);
 const dash=()=>step(s,{mx:1,my:0,skill:[true]},1/120);
 dash();wait(s,26);assert(s.p.surfUntil>s.t);dash();assert(s.p.dashT>0);wait(s,17);dash();assert(s.p.dashT<=0);
}
{
 const [s,e]=trial("grass");fire(s);wait(s,32);assert.equal(s.el.seeds.length,1);
 e.rootT=0;fire(s,0);tick(s);assert(e.rootT>0);assert.equal(s.el.seeds.length,0);
 wait(s,30);fire(s);wait(s,150);assert(!s.el.seeds.length);
}
console.log("PASS fire detonation/trail, bounce + double dash limit, grass dash bloom");
{
 const [s,e]=trial("water");equip(s,"mirror95");equip(s,"nova95");e.x=s.p.x+20;e.y=s.p.y;const hp=e.hp;s.el.charge=100;fire(s,2);
 assert(e.hp<hp);   // 1.13: 원소폭발 + 충격파 조합
}
{
 const [s,e]=trial("water");equip(s,"reflux95");equip(s,"feast95");s.en=[{...e,hp:1e4,max:1e4,rootT:99,cd:999},{...e,id:e.id+1,y:e.y+30,hp:1e4,max:1e4,rootT:99,cd:999}];s.p.fed=true;fire(s);const b=s.shots.find(b=>b.fed);assert(b);const t2=s.en[1];b.home=true;b.target=t2.id;b.hitIds=[];b.hits=0;b.x=t2.x;b.y=t2.y;const q=s.el.charge;tick(s);
 assert(s.el.charge>=q+8);
}
{
 const [s,e]=trial("water");equip(s,"fan95");equip(s,"cleave95");e.x=s.p.x+14;s.p.fanIndex=2;fire(s);wait(s,14);
 assert.equal(s.shots.filter(b=>b.secondary==="shard").length,6);
}
console.log("PASS three additional pair effects");
for(const [kind,n] of Object.entries({boss1:9,bossThief:8,boss2:8})){
 const [s,e]=setup(kind);e.hp=500;e.x+=30;tick(s);
 assert(e.awake96);assert.equal(e.alt.zones.length,n);
 wait(s,Math.ceil(e.alt.tele*120)+2);
 assert.equal(kind==="bossThief"?s.eshots.filter(b=>!b.orbit).length:s.epools.filter(q=>!q.drop).length,n);
 console.log("PASS phase II preview and launch",kind,n)
}
{
 const [s,e]=trial("grass");
 CFG.styles96=CFG.combos96=CFG.phase96=false;
 fire(s);wait(s,45);assert.equal(s.el.seeds.length,0);
 const [h,b]=setup("boss1");b.hp=400;tick(h);assert(!b.awake96);
 equip(s,"mirror95");equip(s,"nova95");fire(s,0);s.el.charge=100;fire(s,2);
 assert(!s.shots.some(b=>b.secondary==="echo"));
 CFG.styles96=CFG.combos96=CFG.phase96=true;
 console.log("PASS independent release switches off");
}
