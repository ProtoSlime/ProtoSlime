import {pickCard as firstPick} from "../js/core.js";
function chosenGame(seed,opt){const s=createGame(seed,opt);firstPick(s,2);return s;}
import assert from "node:assert/strict";
import {createGame,step,restoreElements,createLobby,stepLobby} from "../js/core.js";
import {CFG,ELEMENTS} from "../js/data.js";
import {elementalDamage} from "../js/elements.js";
import {buildAtlas} from "../js/atlas.js";
const tick=s=>step(s,{mx:0,my:0,skill:[],element:"water"},1/120);
for(const element in ELEMENTS)for(const affinity in ELEMENTS){
 const s=chosenGame(6,{skin:element});s.el.id=element;s.branch.shot="A";restoreElements(s);tick(s);
 assert.equal(s.el.id,element);assert.equal(s.branch.shot,"A");
 let n; elementalDamage(s,{element},{affinity},20,(_,e,d)=>n=d);assert.equal(Math.round(n*100)/100,element==='fire'?27:element==='water'?17.6:20);   // 1.13 불 컨셉 +35%
}
console.log("PASS 9 neutral multipliers, save restoration, fixed element and skill branch");
for(const [kind,off] of Object.entries({bug:18,ant:70,frog:50,snail:70,shroom:16,thief:54})){
 const s=chosenGame(6);s.spawnT=s.eliteT=999;s.el.field="rainforest";s.p.inv=0;
 const e={id:1,kind,x:s.p.x+off,y:s.p.y,col:"red",affinity:"fire",hp:1000,max:1000,st:"walk",anim:0,cd:0,tm:0,atkCd:0,tcd:0,burnT:0,acidT:0,slowT:0,slowK:1,hurtT:0,size:1,chain:0,dx:1,dy:0,lunge:true};
 s.en=[e];let tele=false,hit=false;
 for(let i=0;i<270;i++){
  tick(s);tele||=e.st==="tele";
  hit||=({bug:s.p.vx< -100,ant:s.epools.some(q=>q.r===11),frog:s.epools.length===2,snail:s.epools.length===3,shroom:s.eshots.filter(q=>q.shape==="spore").length===5,thief:s.eshots.some(q=>q.shape==="star")})[kind];
 }
 assert(tele&&hit,kind);console.log("PASS",kind);
}
globalThis.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})};
const {rects}=buildAtlas();
for(const portrait of [false,true]){
 const s=createLobby({portrait});assert.equal(s.lobby.objs.length,6);
 for(const o of s.lobby.objs){
  for(let i=0;i<8;i++){const r=rects["forest_"+o.id+(i?"_anim"+i:"")];assert(r&&r.top<r.h);}
  s.p.x=o.x;s.p.y=o.y+10;stepLobby(s,{mx:0,my:0},1/60);assert.equal(s.near,o.id);
 }
}
assert(!CFG.overheadElements);console.log("PASS 48 facilities frames, interactions both layouts");
