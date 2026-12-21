import assert from "node:assert/strict";
import {CFG,FIELD_DEFS,FIELD_REACTIONS,ELEMENTS,ULTIMATE_CONFIG as U,SKILL_DEFS,SKILL_BRANCHES,STAGES,UPDATE} from "../js/data.js";
import {createGame,step,cardList,pickCard,restoreElements,stageDur} from "../js/core.js";
import * as El from "../js/elements.js";
import {MOB_FRAMES,MOB_ANIM} from "../js/elementArt.js";
import {setLang,tr} from "../js/i18n.js";
const tick=(s,input={})=>step(s,{mx:0,my:0,skill:[],...input},1/60);
function target(id,x,y) {
  return {id,x,y,kind:"bug",col:"red",hp:1000,max:1000,st:"walk",anim:0,cd:4,tm:0,atkCd:5,tcd:0,burnT:0,acidT:0,slowT:0,slowK:1,hurtT:0,size:1,chain:0};
}
function setup(field=null,id="fire") {
  const s=createGame(101);
  if(field) s.stage=1;
  Object.assign(s.el,{field,id,stage:s.stage});
  s.en=[target(101,32,8),target(102,45,8),target(103,58,8),target(104,73,8),target(105,90,8)];
  s.spawnT=100; s.p.inv=100;
  return s;
}
const pass=label=>console.log("PASS",label);
for(const skill of Object.keys(SKILL_DEFS)) for(const br of ["A","B"]) {
  const s=setup();
  const choices=cardList(s).filter(c=>c.skill===skill);
  assert.equal(choices.length,2);
  s.offer=choices; assert(pickCard(s,choices.findIndex(c=>c.branch===br)));
  for(const element of Object.keys(ELEMENTS)) {
    tick(s,{element}); assert.equal(s.el.id,element);assert.equal(s.branch[skill],br);
    assert(!cardList(s).some(c=>c.skill===skill&&c.branch));
  }
  s.offer=[choices.find(c=>c.branch!==br)];assert(!pickCard(s,0));
  while(s.lv[skill]<SKILL_BRANCHES[skill].max) {
    s.offer=cardList(s).filter(c=>c.skill===skill);
    assert.equal(s.offer.length,1); assert(pickCard(s,0));
  }
  assert(!cardList(s).some(c=>c.skill===skill));
  assert.deepEqual(createGame().branch,{});
  s.el.id="fire";
  const result=[];
  El.impact(s,El.cast(s,skill),s.en[0],(s,e,n)=>result.push(e.id),()=>{});
  if(skill!=="dash") assert(br==="B"?result.length===1:result.length>1);
  else assert(br==="A"?s.en[0].rootT>0:s.en[1].slowT>0);
}
pass("6 branches, exclusion, leveling, element switch and new run");
{
  const s=setup();
  const pool={col:"wild",kind:"bug",t:0,x:8,y:8};
  s.splats.push(pool,pool);tick(s);tick(s);assert.equal(s.el.charge,U.pool);assert.equal(s.stats.absorbed,1);
  El.charge(s,1000); assert.equal(s.el.charge,U.max);
  tick(s,{element:"water",skill:[false,false,true]});
  assert.equal(s.el.charge,U.max-U.cost);assert(s.en[0].slowT>0);
  const n=s.en[0].hp;tick(s,{skill:[false,false,true]});assert.equal(s.en[0].hp,n);
  s.cd.shot=0;tick(s,{element:"fire",skill:[false,true]});
  tick(s,{element:"water"});assert.equal(s.shots[0].cast.element,"fire");
  const restored=JSON.parse(JSON.stringify(s));
  restoreElements(restored); assert.equal(restored.el.id,"water");
  delete restored.el.charge;delete restored.el.zones;restoreElements(restored);
  assert.equal(restored.el.charge,0);assert.deepEqual(restored.el.zones,[]);
}
pass("single pool charge, cost, cap, cast snapshot and save defaults");
{
  const s=setup();s.en=[target(201,14,8),target(202,15,9)];s.cd.dash=0;
  for(const e of s.en) {e.st="tele";e.tm=0.35;}
  tick(s,{skill:[true,false,false]});
  assert.equal(s.el.charge,U.counter+U.hit);
  assert(s.el.counterAt>s.t && s.en.every(e=>e.hp<1000));
  tick(s);assert.equal(s.el.charge,U.counter+U.hit);
}
pass("counter charge ICD and dash hit deduplication");
const observed=new Set();
for(let seed=1;seed<=40;seed++){
  const s=createGame(seed);
  assert(FIELD_DEFS[s.el.field]);
  s.stageT=stageDur(s);tick(s);
  assert.equal(s.en.find(e=>e.id===s.boss).kind,FIELD_DEFS[s.el.field].boss);
  const e=s.en.find(o=>o.id===s.boss);
  e.hp=1; e.st="walk"; e.x=s.p.x+10;e.y=s.p.y; s.el.charge=U.cost; tick(s,{skill:[false,false,true]});
  assert.equal(s.stage,1); const id=s.el.field; assert(FIELD_DEFS[id]);observed.add(id);
  for(let i=0;i<20;i++) tick(s,{element:"grass"});
  restoreElements(s);assert.equal(s.el.field,id);
  s.stageT=stageDur(s);tick(s);
  const b=s.en.find(o=>o.id===s.boss);assert.equal(b.kind,FIELD_DEFS[id].boss);
  assert.equal(b.hp,380);
  const m=target(199,0,0);m.col=ELEMENTS[FIELD_DEFS[id].affinity]?.col||"red";
  for(let i=0;i<4;i++) El.tuneEnemy(s,m,()=>0);
  assert.equal(m.size,FIELD_DEFS[id].size);
  const other=target(200,0,0);other.col=m.col==="red"?"blue":"red";El.tuneEnemy(s,other,()=>1);
  assert.equal(other.size,1);
}
assert.equal(observed.size,5);
assert.equal(new Set(Object.values(FIELD_DEFS).map(f=>f.boss)).size,5);
pass("40 seeds, 5 unique starting fields, stable fields, bosses and size");
let checked=0;
for(const key in FIELD_DEFS) for(const id in ELEMENTS) {
  const s=setup(key,id),[e,b]=s.en,R=El.reaction(s);
  const c=El.cast(s,"shot"),hits=[];
  const damage=(s,o,n,x,y,src)=>hits.push({id:o.id,n,src});
  const knock=o=>{o.pushed=true;};
  const impact=()=>El.impact(s,c,e,damage,knock);
  s.p.hp=1;
  if(R.thaw){e.ice=1;e.rootT=1;}
  impact();
  const extra=()=>hits.filter(h=>h.src==="reaction");
  switch(key+"/"+id) {
    case "lava/fire":assert(c.damage>El.cast(setup(),"shot").damage*1.25);break;
    case "lava/water":assert(extra().length>=2&&Math.abs(extra()[0].n-13*1.05)<1e-8);break;
    case "lava/grass":assert(b.flame?.time>0);break;
    case "abyss/fire":assert(e.pushed&&R.move>1&&R.evade>0);break;
    case "abyss/water":assert(c.turn>3&&R.speed>1&&R.move>1);break;
    case "abyss/grass":assert(s.p.hp>1&&s.el.zones.some(z=>z.r>30));break;
    case "rainforest/fire":assert(s.el.zones.some(z=>z.dps>2.4));break;
    case "rainforest/water":assert(s.el.zones.length&&R.rate>1&&s.p.hp>1);break;
    case "rainforest/grass":assert(s.el.zones[0].r>20&&s.el.zones[0].time>2&&R.magnet>1);break;
    case "thunder/fire":assert(b.pushed&&b.rootT>0&&extra().length>=2);break;
    case "thunder/water":assert.equal(new Set(extra().map(h=>h.id)).size,4);assert.equal(extra().length,4);break;
    case "thunder/grass":assert(s.el.zones[0].time>2&&s.el.zones[0].r>18&&s.el.charge>U.hit);break;
    case "frost/fire":assert(e.ice===0&&e.rootT===0&&Math.abs(extra()[0].n-26*1.05)<1e-8);break;
    case "frost/water":assert(b.rootT>0&&b.slowK<0.3);break;
    case "frost/grass":assert(s.p.shieldT>0&&s.p.hp>1&&s.el.zones.some(z=>z.time>=5));break;
    default:assert.fail(key+"/"+id);
  }
  const count=extra().length;
  for(let i=0;i<35;i++) impact();
  assert.equal(extra().length,count);assert(s.el.fx.length<=24&&s.el.zones.length<=10);
  if(count) {s.t+=R.icd+0.01;impact();assert.equal(extra().length,count*2);}
  checked++;
}
assert.equal(checked,15);
pass("15 field reactions, ICD, damage recipients and caps");
{
  const s=setup("rainforest","fire");s.cd.shot=0;
  tick(s,{skill:[false,true]});
  for(let i=0;i<85;i++) tick(s);
  assert(s.en[1].hp<1000);assert(s.ev.some(e=>e.src==="grove"));
  const old=createGame(55,{elements:false,unlocked:["shot"]});
  old.lv.shot=3;restoreElements(old);assert(!old.el&&old.lv.shot===3);
  CFG.elements=false;
  const classic=createGame(11,{unlocked:["dash"]});
  assert(!classic.el&&classic.slotOpen===1);
  classic.splats.push({x:8,y:8,t:0,kind:"bug",col:"red"});tick(classic);assert(classic.goo.red>0);
  restoreElements(s);tick(s);assert(!s.el&&!s.slots.includes("ult"));
  CFG.elements=true;
}
pass("zone tick, legacy save, rollback and old pool");
for(const f of Object.values(MOB_FRAMES)) assert(f.pal.length<=15&&f.px.length===f.w*f.w);
assert.equal(Object.keys(MOB_ANIM).length,18);
for(const a of Object.values(MOB_ANIM)) assert(a.length===4&&new Set(a).size===3&&a.every(n=>MOB_FRAMES[n]));
pass("18 animations, 54 frames");
globalThis.document={documentElement:{},body:{nodeType:0}};
const strings=[UPDATE.notes[0]];
function collect(o) {for(const v of Object.values(o)) if(typeof v==="string"&&/[가-힣]/.test(v)) strings.push(v);else if(v&&typeof v==="object") collect(v);}
for(const o of [ELEMENTS,FIELD_DEFS,FIELD_REACTIONS,SKILL_DEFS,SKILL_BRANCHES]) collect(o);
for(const lang of ["en","ja","ko"]) {
  setLang(lang);
  for(const v of strings) assert(lang==="ko"?tr(v)===v:!/[가-힣]/.test(tr(v)),v);
}
pass("translations for "+strings.length+" data strings");
