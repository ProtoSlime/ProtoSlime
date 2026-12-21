import assert from 'node:assert/strict';
import {createGame,pickCard,step,restoreElements,stageDur} from '../js/core.js';
import {CFG,COMBAT_FEEL as C,STAGES} from '../js/data.js';
import {cast} from '../js/elements.js';
const make=()=>{
 const s=createGame(97,{mode:"normal"});
 pickCard(s,0);s.en=[];s.spawnT=s.eliteT=999;s.ores=[];s.cd.dash=s.cd.shot=0;
 return s;
};
function bolt(s,v=-90){
 s.eshots.push({x:s.p.x+8,y:s.p.y,vx:v,vy:0,r:4,life:2,dmg:1,shape:"bossBolt",affinity:"fire"});
}
function tick(s,skill=[],hz=60,mx=1,my=0){
 s.ev.length=0;
 step(s,{mx,my,ax:1,ay:0,skill},1/hz);
}
import {enterField} from '../js/elements.js';
for(const hz of [30,60,120]){
 const s=make();
 bolt(s);Object.assign(s.eshots[0],{affinity:"grass",owner:321,land:true});bolt(s);
 tick(s,[true],hz);
 assert.equal(s.stats.caught110,1);
 assert.equal(s.p.caught110.element,"grass");assert.equal(s.p.max,s.p.hp);
 assert(!s.shots.length&&!s.eshots.length&&!s.epools.length);
 assert.equal(s.ev.filter(e=>e.type==="capture110").length,1);
 const save=structuredClone(s);restoreElements(save);
 assert.equal(save.p.caught110.owner,321);
 tick(save,[false,true],hz);
 assert(!save.p.caught110);assert.equal(save.stats.released110,1);
 const b=save.shots.find(q=>q.captured);
 assert(b.returned&&b.vx>0&&b.captured==="grass");
 assert.equal(b.cast.damage,cast(save,"shot").damage*C.capturePower);
 assert.equal(save.shots.find(q=>q.primary).cast.damage,cast(save,"shot").damage*C.focusPower);
 save.cd.shot=0;tick(save,[false,true],hz);assert.equal(save.stats.released110,1);
 const timeout=structuredClone(s);
 for(let i=0;i<hz*2.5;i++)tick(timeout,[],hz,0);
 tick(timeout,[false,true],hz);assert(!timeout.p.caught110&&!timeout.stats.released110);
 const away=make();bolt(away,10);tick(away,[true],hz);assert(!away.p.caught110);
 const late=make();tick(late,[true],hz);
 for(let i=1;i<Math.ceil(.12*hz);i++)tick(late,[],hz);
 bolt(late);tick(late,[],hz);assert(!late.p.caught110);
 const changed=structuredClone(s);changed.stage++;enterField(changed,()=>.3);assert(!changed.p.caught110);
 const t=structuredClone(s);
 const enemy={id:321,kind:'snail',x:t.p.x-44,y:t.p.y,hp:1000,max:1000,st:'walk',rootT:10,cd:999,tm:0,slowT:0,slowK:1,hurtT:0,anim:0,atkCd:0,tcd:0,dx:1,dy:0};
 t.en=[enemy,{...enemy,id:322,x:t.p.x+28}];
 tick(t,[false,true],hz);assert(t.shots.find(q=>q.captured).vx<0);assert(t.shots.find(q=>q.primary).vx>0);
 for(let i=0;i<hz*.4;i++)tick(t,[],hz,0);
 assert.equal(t.stats.counterHits110,1);assert(enemy.hp<1000);
 console.log("PASS",hz,"Hz capture, limit, save, power, timeout, angle, stage, owner targeting and fallback");
}
