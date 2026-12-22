// 1.13 전투 기술 동작 점검: 탄·대시·원소폭발 6분기, 튕김탄, 등급 공유 카드, 원소 외형, 장판 연계
import assert from 'node:assert/strict';
import {createGame,pickCard,step,tierCard,recommendCards} from '../js/core.js';
import {CFG,BUILD_CARDS,SKILL_BRANCHES} from '../js/data.js';
const tick=(s,skill=[])=>step(s,{mx:0,my:0,skill},1/120);
const mk=(s,id,dx,dy=0,hp=5000)=>({id,kind:"snail",x:s.p.x+dx,y:s.p.y+dy,col:"red",affinity:"grass",hp,max:hp,st:"walk",anim:0,cd:999,tm:0,atkCd:0,tcd:0,burnT:0,acidT:0,slowT:0,slowK:1,hurtT:0,size:1,chain:0,dx:1,dy:0,lunge:true,rootT:0});
function game(el=0){const s=createGame(21);pickCard(s,el);s.spawnT=s.eliteT=999;s.ores=[];s.p.inv=999;s.en=[];return s;}
const run=(s,n)=>{for(let i=0;i<n;i++)tick(s);};
const fire=(s,i)=>{s.cd.shot=s.cd.dash=0;const k=[];k[i]=true;tick(s,k);};
// element pick sets look
for(const [i,id] of ["fire","water","grass"].entries()){const s=createGame(3);pickCard(s,i);assert.equal(s.el.id,id);assert.equal(s.skin,id);}
// shot A splash / B focus
{const s=game();s.lv.shot=1;s.branch.shot="A";const a=mk(s,1,40),b=mk(s,2,52,8);s.en=[a,b];fire(s,1);run(s,60);assert(a.hp<5000&&b.hp<5000,"shot A splash");}
{const sA=game(),sB=game();for(const [s,br] of [[sA,"A"],[sB,"B"]]){s.lv.shot=1;s.branch.shot=br;s.en=[mk(s,1,40)];fire(s,1);run(s,60);}
 assert(5000-sB.en[0].hp>5000-sA.en[0].hp,"shot B stronger single target");}
// dash A root / B slow
{const s=game();s.lv.dash=1;s.branch.dash="A";const e=mk(s,1,20);s.en=[e];s.p.fx=1;s.p.fy=0;fire(s,0);run(s,40);assert(e.rootT>0||e.hp<5000,"dash A");assert(e.rootT>0,"dash A root");}
{const s=game();s.lv.dash=1;s.branch.dash="B";const e=mk(s,1,20);s.en=[e];s.p.fx=1;s.p.fy=0;fire(s,0);run(s,40);assert(e.slowT>0,"dash B slow");}
// burst A two hits area / B orb
{const s=game(1);s.lv.ult=1;s.branch.ult="A";const a=mk(s,1,30),b=mk(s,2,-40,20);s.en=[a,b];s.el.charge=100;let hits=0,old=b.hp;fire(s,2);for(let i=0;i<120;i++){tick(s);if(b.hp!==old){hits++;old=b.hp;}}assert.equal(hits,2,"burst A two hits on side foe");}
{const s=game();s.lv.ult=1;s.branch.ult="B";const a=mk(s,1,60);s.en=[a];s.el.charge=100;fire(s,2);run(s,240);assert(a.hp<5000,"burst B orb hits");}
// skill card tier bonus reaches cast power
{const s=game();const c=tierCard(s,{id:"el:shot:A",skill:"shot",kind:"skill",branch:"A",rarity:"common",name:"x",desc:"d"},"epic");assert(c.pow113>0);s.offer=[c];assert(pickCard(s,0));assert(Math.abs(s.pow113.shot-c.pow113)<1e-9);}
// passive tier scaling and recommendation
{const s=game();const base={id:"atk",kind:"passive",rarity:"rare",max:4,fx:{atk:.1},desc:""};
 const lo=tierCard(s,base,"common"),hi=tierCard(s,base,"legend");assert(hi.fx.atk>lo.fx.atk&&hi.desc.includes("%"));
 const r=recommendCards(s,[lo,hi,tierCard(s,{id:"spd",kind:"passive",rarity:"common",max:3,fx:{spd:.08},desc:""},"common")]);assert.equal(r[0],1);}
// ricochet never heads to player
{const s=game();s.offer=[{...BUILD_CARDS.find(c=>c.id==="reflux95"),kind:"build",fx:{}}];pickCard(s,0);s.en=[mk(s,1,40)];fire(s,1);
 for(let i=0;i<200;i++){tick(s);for(const b of s.shots)if(b.home)assert.fail("no ricochet target but shot homed");}}
// tutorial monsters: weak, harmless, boss clock frozen; burst step fills gauge and brings 4 elites that two hits finish
{const s=createGame(5);pickCard(s,1);s.p.inv=0;s.en=[];s.tut113="kill";const t0=s.stageT,hp=s.p.hp;
 for(let i=0;i<120*20;i++)tick(s);
 assert.equal(s.stageT,t0,"boss clock frozen");assert(s.en.length>=3&&s.en.every(e=>e.tut113),"tutorial dummies");assert.equal(s.p.hp,hp,"dummies harmless");
 s.tut113="ult";tick(s);s.el.charge=0;s.splats=[];tick(s);assert(s.splats.some(q=>q.tutFill),"puddle respawns");const pud=s.splats.find(q=>q.tutFill);assert(pud,"tutorial puddle");s.p.x=pud.x;s.p.y=pud.y-2;tick(s);assert(s.el.charge>=100,"puddle fills burst");const el=s.en.filter(e=>e.tut113&&e.eliteSpawn);assert.equal(el.length,4);
 s.lv.ult=0;s.branch.ult="A";const k=[];k[2]=true;tick(s,k);run(s,80);assert(el.every(e=>e.dead||e.hp<=0),"burst clears elites");
 s.tut113=null;run(s,10);assert(s.stageT>t0);}
// boss rush: staying far makes the boss shoot and charge in
{const s=createGame(12);pickCard(s,1);s.spawnT=s.eliteT=999;s.ores=[];s.p.inv=999;
 const e={...mk(s,333,200),kind:"boss2",affinity:"grass",cd:9};s.en=[e];s.boss=e.id;let rush=false,shot=false;
 for(let i=0;i<300;i++){s.p.x-=0.9;tick(s);rush||=e.volley?.id==="rush113";shot||=s.eshots.length>=3;}
 assert(rush&&shot,"boss rush, element lines");}
// element lines: veil blocks one hit, photosynthesis heals, aura burns, heat stacks
{const s=game(1);s.cards.waterLow=1;run(s,2);assert(s.p.veil113,"veil up");s.p.inv=0;const hp=s.p.hp;s.en=[{...mk(s,1,0),cd:0}];
 for(let i=0;i<240&&s.p.veil113;i++)tick(s);assert(!s.p.veil113&&s.p.hp===hp,"veil blocked");}
{const s=game(2);s.cards.grassLow=3;s.p.hp=1;for(let i=0;i<120*16;i++)tick(s);assert(s.p.hp>1,"photosynthesis");}
{const s=game(0);s.cards.fireLow=1;const e=mk(s,1,10);s.en=[e];run(s,150);assert(e.hp<5000,"aura");}
{const s=game(0);s.cards.fireHigh=1;s.en=[mk(s,1,40)];for(let i=0;i<4;i++){fire(s,1);run(s,30);}assert(s.heat113>=2,"heat stacks");}
console.log("PASS 1.13 combat: shot A/B, dash A/B, burst A/B, tier cards, ricochet, tutorial spawns, boss rush, element lines");
