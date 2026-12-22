// (1.22) 보스 고유 패턴 · 2페이즈 · 패링 탄 · 일반 몬스터 추가 패턴
import assert from 'node:assert/strict';
import {createGame,pickCard,step} from '../js/core.js';
import {BOSS_DEFS,X122,CFG} from '../js/data.js';
const tick=(s,inp={mx:0,my:0,skill:[]})=>step(s,inp,1/120);
function setup(kind){
 const s=createGame(7);pickCard(s,1);s.spawnT=s.eliteT=999;s.ores=[];s.p.inv=0;s.p.hp=s.p.max=99;
 const e={id:333,kind,x:s.p.x+60,y:s.p.y,col:"red",affinity:BOSS_DEFS[kind]?.affinity||"grass",hp:1000,max:1000,st:"walk",anim:0,cd:0,tm:0,atkCd:0,tcd:0,burnT:0,acidT:0,slowT:0,slowK:1,hurtT:0,size:1,chain:0,dx:1,dy:0,lunge:true,specialNext:true};
 s.en=[e];if(BOSS_DEFS[kind])s.boss=e.id;return [s,e];
}
assert(CFG.x122);
for(const kind of Object.keys(X122.boss)){
 const [s,e]=setup(kind),seen=new Set();
 for(let i=0;i<120*60&&seen.size<X122.boss[kind].moves.length;i++){tick(s);if(e.x122)seen.add(e.x122.id);s.p.hp=99;e.hp=Math.max(e.hp,600);}
 assert.equal(seen.size,X122.boss[kind].moves.length,kind+" moves "+[...seen]);
 e.hp=400;for(let i=0;i<240;i++){tick(s);s.p.hp=99;}
 assert.equal(s.eshots.filter(b=>b.orbit).length,3,kind+" orbit");
 let rain=0;for(let i=0;i<120*4;i++){const n=s.epools.length;tick(s);s.p.hp=99;if(s.epools.length>n&&!e.x122&&e.st!=="tele")rain++;}
 assert(rain>0,kind+" rain");
 console.log("PASS boss",kind,[...seen].join(","));
}
{ // 큰 유도탄: 맞으면 2 피해 · 돌진으로 닿으면 되돌아가 보스 큰 피해 + 기절
 const [s,e]=setup("boss1");e.cd=999;
 s.eshots.push({x:s.p.x+20,y:s.p.y,vx:-60,vy:0,life:5,r:10,dmg:2,shape:"bossBolt",bossCast:true,affinity:"fire",owner:e.id,x122:true,orb:true,home:1.5});
 const hp=s.p.hp;for(let i=0;i<60;i++)tick(s);assert.equal(s.p.hp,hp-2);
 s.p.inv=0;s.eshots.push({x:s.p.x+16,y:s.p.y,vx:-60,vy:0,life:5,r:10,dmg:2,shape:"bossBolt",bossCast:true,affinity:"fire",owner:e.id,x122:true,orb:true,home:1.5});
 s.cd.dash=0;const before=e.hp;let parried=false;
 for(let i=0;i<240;i++){const skill=[];skill[0]=i<2;step(s,{mx:1,my:0,skill},1/120);if(s.eshots.some(b=>b.back))parried=true;}
 assert(parried,"parry");assert(e.hp<before-40,"boss hurt "+(before-e.hp));
 console.log("PASS parry orb");
}
{ // 일반 몬스터: 4개 패턴 순환
 for(const kind of Object.keys(X122.mobs).filter(k=>k!=="chest")){   // 도망 상자는 달아나서 제외
  const [s,e]=setup(kind);e.x=s.p.x+40;e.hp=e.max=9999;const modes=new Set();
  for(let i=0;i<120*40&&modes.size<4;i++){e.specialNext=true;e.life=99;tick(s);if(e.alt)modes.add(e.alt.mode);s.p.hp=99;if(e.dead)break;}
  for(const m of X122.mobs[kind])assert(modes.has(m),kind+" "+m+" "+[...modes]);
 }
 console.log("PASS mob extra patterns");
}
