// (1.22) 이벤트 '고대진화'
import assert from 'node:assert/strict';
import {createGame,pickCard,step} from '../js/core.js';
import * as El from '../js/elements.js';
import {BOSS_FORM} from '../js/data.js';
["fire","water","grass"].forEach((id,i)=>{
 const base=createGame(9,{});const s=createGame(9,{mode:"boss"});
 assert.equal(s.event,"boss");assert.equal(s.gm,"normal");
 pickCard(s,s.offer.findIndex(c=>c.element===id));s.spawnT=s.eliteT=999;s.en=[];
 const T=(k=[])=>step(s,{mx:0,my:0,skill:k},1/120);T();T();
 assert.equal(s.p.max,Math.round(base.p.max*BOSS_FORM.hpMul));assert.equal(s.p.size,BOSS_FORM.size);assert.equal(s.bm.orbs.length,3);
 const names=El.cards(s).map(c=>c.name);assert(names.includes(BOSS_FORM.forms[id].ult.A[0])&&names.includes(BOSS_FORM.forms[id].shot.B[0]));
 for(const br of [null,"A","B"]){
  s.shots=[];s.en=[];s.cd.shot=0;s.branch.ult=br;s.lv.ult=br?1:0;T([false,true]);assert.equal(s.shots.length,3,id+" triple shot");
  s.shots=[];s.el.charge=100;const e={id:900,kind:"snail",x:s.p.x+45,y:s.p.y,col:"red",hp:9999,max:9999,st:"walk",anim:0,cd:99,tm:0,atkCd:99,tcd:0,burnT:0,acidT:0,slowT:0,slowK:1,hurtT:0,size:1,chain:0,dx:1,dy:0};
  s.en=[e];T([false,false,true]);let peak=0,ok=false;for(let k=0;k<240;k++){T();peak=Math.max(peak,s.shots.filter(b=>b.bm).length);ok||=e.rootT>0;}
  assert(id==="grass"?ok:peak>8,id+" boss ult "+br+" "+peak);assert(e.hp<9999);
 }
});
console.log("PASS boss mode: transform, triple shot, boss ultimates A/B, guardian orbs, cards");
