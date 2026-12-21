import {pickCard as firstPick} from "../js/core.js";
function chosenGame(seed,opt){const s=createGame(seed,opt);firstPick(s,2);return s;}
import assert from "node:assert/strict";
import {createGame,step,createLobby,stepLobby,peacefulCreature,restoreElements} from "../js/core.js";
import {CFG,ULTIMATE_CONFIG as U,REBOOT,FOREST_HUB,ENEMIES} from "../js/data.js";
import {FOREST_LOBBY_MAPS,FOREST_LOBBY_ART} from "../js/lobbyArt.js";
import * as El from "../js/elements.js";
const tick=(s,i={})=>step(s,{mx:0,my:0,skill:[],...i},1/120);
const mk=()=>{let s=chosenGame(7);s.spawnT=s.eliteT=999;s.en=[];s.el.field="abyss";s.p.inv=0;return s};
const enemy=(s,kind="bug",id=1,off=1)=>({id,kind,x:s.p.x+off,y:s.p.y,col:"yellow",affinity:"grass",hp:1000,max:1000,st:"tele",anim:0,cd:0,tm:0,atkCd:0,tcd:0,burnT:0,acidT:0,slowT:0,slowK:1,hurtT:0,size:1,chain:0,dx:1,dy:0});
CFG.playerElements=true;CFG.switchElements=true;CFG.peacefulElements=true;
for(const kind of ["bug","beetle","boss2"]){
 const s=mk();s.el.id="grass";const e=enemy(s,kind);s.en=[e];const hp=s.p.hp;
 for(let k=0;k<120;k++){e.x=s.p.x+1;e.y=s.p.y;tick(s)}
 assert.equal(s.p.hp,hp,kind);assert.equal(e.st,"walk");assert(peacefulCreature(s,e));
 tick(s,{element:"fire"});assert(!peacefulCreature(s,e));
 tick(s,{element:"grass"});assert(peacefulCreature(s,e));
 const c=El.cast(s,"shot");El.impact(s,c,e,(_s,o,n)=>o.hp-=n,()=>{});assert(e.provoked);assert(!peacefulCreature(s,e));
 const saved=JSON.parse(JSON.stringify(s));restoreElements(saved);assert(saved.en[0].provoked);assert(!peacefulCreature(saved,saved.en[0]));
}
const s=mk();s.el.id="grass";const neutral=enemy(s);s.en=[neutral];CFG.peacefulElements=false;assert(!peacefulCreature(s,neutral));CFG.peacefulElements=true;
console.log("PASS same-element normal/elite/boss neutral, switch, retaliation, saved state and rollback");
{
 const s=mk();s.el.id="water";s.el.charge=U.cost;s.branch.ult="A";
 const a=enemy(s,"bug",1,60),b=enemy(s,"bug",2,73);a.st=b.st="walk";s.en=[a,b];
 let count=0;const damage=(_s,e,n)=>{e.hp-=n;count++};
 El.tick(s,{skill:[false,false,true]},1/120,()=>a,damage,()=>{});
 assert.equal(REBOOT.burstRadius,72);assert(a.hp<1000);assert.equal(b.hp,1000);assert.equal(count,1);
 const fx=s.el.fx.find(f=>f.kind==="ultimate_area");assert.equal(fx.r,72);
 s.p.x+=17;s.p.y+=14;s.t+=.1;El.tick(s,{},.1,()=>a,damage,()=>{});assert.equal(fx.x,s.p.x);assert.equal(fx.y,s.p.y);assert.equal(count,1);
}
{
 const s=mk();s.el.id="fire";s.el.charge=U.cost;const a=enemy(s,"bug",1,30);a.st="walk";a.hp=1;s.en=[a];
 tick(s,{skill:[false,false,true]});assert(a.dead);assert(s.splats.some(q=>q.affinity==="grass"&&q.col==="yellow"));
}
console.log("PASS burst radius 72, follow effect without repeat impact, grass puddle affinity");
for(const portrait of [false,true]){
 const s=createLobby({portrait}),L=s.lobby;assert(!L.forest);
 assert(L.objs.every(o=>FOREST_LOBBY_ART["forest_"+o.id]));
 const [l,t,r,b]=L.walk||[8,10,L.w-8,L.h-6],solid=[...L.objs,...L.deco].filter(o=>!o.decorative);
 const can=(x,y)=>x>=l&&x<=r&&y>=t&&y<=b&&!solid.some(o=>x>o.x+o.box[0]-5&&x<o.x+o.box[2]+5&&y>o.y+o.box[1]-3&&y<o.y+o.box[3]+3);
 const todo=[[L.spawn.x,L.spawn.y]],seen=new Set(),near=new Set();
 for(let i=0;i<todo.length;i++){
  const [x,y]=todo[i],key=x+","+y;if(seen.has(key)||!can(x,y))continue;seen.add(key);
  const o=L.objs.find(o=>Math.hypot(x-o.x,y-o.y-6)<o.reach);if(o)near.add(o.id);
  for(const [dx,dy] of [[4,0],[-4,0],[0,4],[0,-4]])todo.push([x+dx,y+dy]);
 }
 assert.equal(near.size,6,[portrait,...near]);for(let i=0;i<420;i++)stepLobby(s,{mx:0,my:-1,skill:[]},1/120);assert(can(s.p.x,s.p.y));assert.equal(s.near,"gate");
}
CFG.forestLobby=true;assert.equal(createLobby().lobby.forest,"meadow");CFG.forestLobby=false;
console.log("PASS both forest layouts, all six facilities reachable, movement collision and lobby rollback");
