import assert from 'node:assert/strict';
import {createGame,pickCard,step,restoreElements,stageDur} from '../js/core.js';
import {CFG,EXPLORE as X} from '../js/data.js';
import {enterField} from '../js/elements.js';
const tick=(s,i={})=>step(s,{mx:0,my:0,skill:[],...i},1/60);
function game(seed=1){
 const s=createGame(seed);pickCard(s,seed%3);
 s.en=[];s.p.inv=999;s.stageT=3;s.eliteT=s.spawnT=999;
 tick(s);s.cd.dash=s.cd.shot=0;return s;
}
const site=(s,k)=>s.ores.find(o=>o.site===k);
function near(s,o,dx=0){
 Object.assign(s.p,{x:o.x+dx,y:o.y,vx:0,vy:0,fx:1,fy:0});tick(s);
}
for(let i=0;i<100;i++){
 const s=game(i);assert.equal(s.ores.filter(o=>o.site).length,5);
 for(const a of s.ores.filter(o=>o.site)){
  assert(!s.ores.some(b=>b!==a&&Math.hypot(a.x-b.x,a.y-b.y)<26));
 }
}
console.log('PASS 100 layouts');
{
 const s=game();s.picks=50;const a=site(s,'altar');   // 1.13: 강화석 즉시 카드로 쓰이지 않게
near(s,a);const before=s.stones;
 s.p.hp=1;tick(s,{interact:true});assert.equal(s.p.hp,1);assert(site(s,'altar'));
 s.p.hp=3;tick(s,{interact:true});tick(s,{interact:true});
 assert.equal(s.p.hp,2);assert.equal(s.stones,before+X.stones);assert(!site(s,'altar'));
 const saved=structuredClone(s);restoreElements(saved);tick(saved);assert(!site(saved,'altar'));
}
{
 const s=game();s.p.hp=1;s.el.charge=0;near(s,site(s,'pool'));tick(s);
 assert.equal(s.p.hp,2);assert.equal(s.stats.absorbed,1);assert(s.el.charge>=27);
}
{
 const s=game();near(s,site(s,"hunt"));tick(s,{siteTap:"hunt"});tick(s,{siteTap:"hunt"});
 const list=s.en.filter(e=>e.bounty111);assert.equal(list.length,1);
 const e=list[0];assert(e.eliteSpawn);e.hp=.1;e.cd=999;e.rootT=10;
 const jelly=s.forage.jelly;tick(s,{skill:[false,true]});
 for(let i=0;i<40;i++)tick(s);
 assert(!s.explore.target);assert.equal(s.forage.jelly,jelly+X.jelly);
}
for(const dash of [true,false]){
 const s=game();near(s,site(s,"crystal"),-28);
 for(let i=0;i<100;i++)tick(s,{skill:[dash,!dash],ax:1,ay:0});
 assert(!site(s,'crystal'));assert(!site(s,'cache'));
 const q=s.forage.chests.find(c=>c.cache111);assert.equal(q.rar,'legend');
 near(s,q);tick(s);assert.equal(s.forage.opened,1);
}
{
 const s=game();near(s,site(s,'hunt'));tick(s,{interact:true});
 s.stageT=stageDur(s)-.01;tick(s);tick(s);
 assert(!s.explore.target);assert.equal(s.forage.jelly,0);
 s.stage++;s.boss=null;s.stageT=3;enterField(s,()=>.3);tick(s);
 assert(site(s,"hunt"));assert.equal(s.ores.filter(o=>o.site).length,5);
 CFG.explore111=false;tick(s);assert(!s.explore&&!s.ores.some(o=>o.site));
}
console.log('PASS altar cost, replay, pool, bounty, timed end, dash and shot, hidden chest, reset, rollback');
