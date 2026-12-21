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
CFG.absorb110=false;
for(const hz of [60,120]){
 const s=make();assert.equal(stageDur(s),83);
 bolt(s);bolt(s);tick(s,[true],hz);
 assert.equal(s.stats.reflect,1);assert.equal(s.shots.length,1);assert.equal(s.eshots.length,0);
 assert(s.shots[0].returned&&s.shots[0].vx>0);assert.equal(s.p.hp,s.p.max);
 const next=structuredClone(s);restoreElements(next);
 tick(next,[false,true],hz);
 assert.equal(next.shots.at(-1).cast.damage,cast(next,'shot').damage*C.focusPower);
 assert.equal(next.p.focusEnd,0);
 next.cd.shot=0;tick(next,[false,true],hz);assert(!next.shots.at(-1).big);
 assert.equal(next.stats.powerShots,1);
 const late=make();tick(late,[true],hz);
 for(let i=1;i<Math.ceil(.12*hz);i++)tick(late,[],hz);
 bolt(late);tick(late,[],hz);assert(!late.stats.reflect);assert(!late.eshots.length);
 const exp=make();bolt(exp);tick(exp,[true],hz);
 for(let i=0;i<hz*2.5;i++)tick(exp,[],hz);
 tick(exp,[false,true],hz);assert(!exp.shots.at(-1).big);
 const turn=make();turn.p.vx=66;tick(turn,[],hz,-1);assert(turn.ev.some(e=>e.type==="turn"));
 const dash=make();dash.spawnT=0;tick(dash,[],hz);
 const e=dash.en[0];Object.assign(e,{kind:'bug',st:'tele',tm:.15,x:dash.p.x+8,y:dash.p.y,hp:100,max:100});
 tick(dash,[true],hz);assert.equal(dash.stats.counterHit,1);
 const near=make();near.spawnT=0;tick(near,[],hz);
 Object.assign(near.en[0],{kind:'bug',st:'lunge',tm:.16,dx:-1,dy:0,x:near.p.x+8,y:near.p.y,hp:100,max:100});
 tick(near,[true],hz);assert.equal(near.stats.perfectDodge,1);assert.equal(near.cd.dash,0);
 console.log('PASS',hz,'Hz simulation: reflection limit, timeout, save, power, turn, counter, dodge');
}
CFG.combat109=false;
const old=make();bolt(old);tick(old,[true]);assert(!old.shots.length&&!old.p.focusEnd);assert.equal(stageDur(old),STAGES[0].dur);
console.log('PASS rollback');
