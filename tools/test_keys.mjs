import {pickCard as firstPick} from "../js/core.js";
function chosenGame(seed,opt){const s=createGame(seed,opt);firstPick(s,2);return s;}
// Runs real input adapter and main router against a small event/DOM harness.
// This tests routing and state, not browser rendering or native event delivery.
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {createInput,keyCode,editableKeyTarget} from "../js/input.js";
import {createGame,step} from "../js/core.js";
const document = Object.assign(new EventTarget(), {hidden:false,body:{classList:{contains:()=>true}},activeElement:{blur(){}}});
const win=new EventTarget();
globalThis.document=document;
globalThis.addEventListener=(...a)=>win.addEventListener(...a);
const stage=new EventTarget();
const input=createInput(stage,()=>{});
const nodes=new Map();
const root={_sel:-1,querySelectorAll:()=>[0,1,2].map(i=>({querySelector:()=>({dispatchEvent:()=>picked.push(i)})}))};
const $=id=>id==="cards"||id==="forkCards"?root:(nodes.get(id)||nodes.set(id,{hidden:true}).get(id));
let picked=[], starts=0, toggles=0, newRuns=0;
const context=vm.createContext({input,keyCode,editableKeyTarget,document,$,Event,open:[],scene:"game",ov:{hidden:true},busy:false,devUnlocked:true,sfx:{unlock(){},play(){}},juice:{toggleKey(){toggles++;return "ok"}},toast(){},kick(){},selectSlot:(r,i)=>r._sel=i,newGame:()=>newRuns++,lobbyStart:()=>starts++,goAction:()=>starts++,setTimeout:f=>f()});
context.openDim=id=>{context.open.push(id);$(id).hidden=false;input.pause(true);input.clear()};
context.closeDim=()=>{const id=context.open.pop();$(id).hidden=true;input.pause(context.open.length>0);input.clear()};
const src=readFileSync(new URL("../js/main.js",import.meta.url),"utf8");
const fn=src.slice(src.indexOf("function routeKey(e)"),src.indexOf('addEventListener("keydown", routeKey, true);'));
vm.runInContext(fn,context);
const key=(code,props={})=>{let consumed=false;const e={code,key:code,repeat:false,target:{closest:()=>null},preventDefault(){consumed=true},stopPropagation(){},...props};context.routeKey(e);return consumed};
const up=code=>{const e=new Event("keyup");e.code=code;win.dispatchEvent(e)};
const top=()=>context.open.at(-1);
const focused={closest:q=>q==="button"?{}:null};
for(let stage=1;stage<=5;stage++){
 for(let i=0;i<4;i++){assert(key("Escape"));assert.equal(top(),"setDim");assert(key("Escape",{repeat:true}));assert.equal(top(),"setDim");key("Escape");assert.equal(top(),undefined);key("KeyR");assert.equal(top(),"slimeDim");key("KeyR");assert.equal(top(),undefined)}
}
key("KeyW");key("KeyD");assert.deepEqual([input.read().mx,input.read().my].map(x=>Math.round(x*100)),[71,-71]);
key("Escape");assert.equal(input.read().mx,0);key("KeyD",{repeat:true});key("Escape");key("KeyD",{repeat:true});assert.equal(input.read().mx,0);up("KeyD");key("KeyD");assert.equal(input.read().mx,1);up("KeyD");
for(const [code,i] of [["Space",0],["KeyE",1],["Enter",1],["NumpadEnter",1],["ShiftLeft",2],["ShiftRight",2]]){
 assert(key(code,{target:focused}));
 assert.equal(input.read().skill[i],true);up(code);assert.equal(input.read().skill[i],false);
}
for(const [code,id] of [["KeyZ","fire"],["KeyX","water"],["KeyC","grass"]]){
 key(code,{target:focused});assert.equal(input.read().element,null);up(code);
}
key("",{key:"z"});assert.equal(input.read().element,null);up("KeyZ");
key("KeyF");assert(input.read().interact);assert(input.read().hold);up("KeyF");
key("KeyW");input.ui.mouse=true;input.ui.skillBtn[0]=true;win.dispatchEvent(new Event("blur"));assert.equal(input.read().mx,0);assert(!input.read().skill.some(Boolean));
context.openDim("cardDim");key("Digit2");assert.equal(root._sel,1);key("Escape");assert.equal(top(),"setDim");assert.equal(root._sel,1);key("Escape");assert.equal(top(),"cardDim");key("Enter",{target:focused});assert.deepEqual(picked,[1]);key("Digit2",{repeat:true});assert.deepEqual(picked,[1]);key("Digit2");assert.deepEqual(picked,[1,1]);context.closeDim();
context.openDim("setDim");context.openDim("guideDim");key("Escape");assert.equal(top(),"setDim");key("Escape");assert.equal(top(),undefined);
context.openDim("codeDim");const edit={closest:()=>({})};assert(!key("KeyR",{target:edit}));assert(!key("Enter",{target:edit}));key("Escape",{target:edit});assert.equal(top(),undefined);
assert(!key("KeyR",{ctrlKey:true}));assert(!key("KeyZ",{isComposing:true}));assert.equal(input.read().element,null);key("Digit3");assert.equal(toggles,1);
context.scene="lobby";key("Enter");assert.equal(starts,1);key("KeyG");assert.equal(newRuns,1);context.openDim("shopDim");key("KeyF");assert.equal(top(),undefined);
context.scene="title";context.ov.hidden=false;key("",{key:"Escape"});assert.equal(top(),"setDim");key("Escape");key("Space");assert.equal(starts,2);
context.scene="game";context.ov.hidden=true;
const s=chosenGame(1);s.spawnT=s.eliteT=999;s.p.inv=999;
for(const [code,id] of [["KeyZ","fire"],["KeyX","water"],["KeyC","grass"]]){key(code);step(s,input.read(),1/60);up(code);assert.equal(s.el.id,"grass")}
key("KeyD");const x=s.p.x;for(let i=0;i<30;i++)step(s,input.read(),1/60);up("KeyD");assert(s.p.x>x);
console.log("PASS Escape and R toggles, nested/card panels, number/Enter selection, focused HUD skills, WASD/ZXC/F/G, key fallback, repeat, blur, IME/modifier guard and real core movement with switching disabled");
