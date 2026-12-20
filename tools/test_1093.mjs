import assert from 'node:assert/strict';
import {createGame,pickCard,step,restoreElements} from '../js/core.js';
import {SKINS,MODES,FIRST_ELEMENTS,BOSS_DEFS} from '../js/data.js';
import {skinOpen} from '../js/meta.js';
import {cast} from '../js/elements.js';
import {bossStep} from '../js/bosses.js';
import {buildAtlas} from '../js/atlas.js';
import {createRenderer} from '../js/render.js';
import {createRequire} from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
globalThis.document={createElement:()=>createCanvas(1,1)};
const a=buildAtlas(),cv=createCanvas(352,216),g=cv.getContext("2d");
g.imageSmoothingEnabled=false;
const keys=new Map(Object.entries(a.rects).map(([k,v])=>[v.x+','+v.y,k])),draw=g.drawImage.bind(g),seen=new Set();
g.drawImage=(im,...p)=>{if(im===a.canvas)seen.add(keys.get(p[0]+','+p[1]));draw(im,...p)};
const view=createRenderer(g,a);
import {EXTRA_ATTACKS,ELITE_SPAWN_KINDS,CFG} from '../js/data.js';
const tick=s=>step(s,{mx:0,my:0,skill:[]},1/120);
const masks=Object.entries(a.rects).filter(([key])=>key.startsWith('atk_'));
assert.equal(masks.length,30);
for(const [key,r] of masks){
 assert.equal(r.w,16);assert.equal(r.h,16);
 const data=a.canvas.getContext('2d').getImageData(r.x,r.y,16,16).data;
 const colors=new Set(new Uint32Array(data.buffer));
 assert(colors.size<=16&&colors.size>=4,key);
}
function setup(kind,eliteSpawn=false){
 const s=createGame(12);pickCard(s,1);s.spawnT=s.eliteT=999;s.ores=[];s.p.inv=999;
 const e={id:333,kind,x:s.p.x+40,y:s.p.y,col:"red",affinity:BOSS_DEFS[kind]?.affinity||"grass",hp:1000,max:1000,st:"walk",anim:0,cd:0,tm:0,atkCd:0,tcd:0,burnT:0,acidT:0,slowT:0,slowK:1,hurtT:0,size:1,chain:0,dx:1,dy:0,lunge:true,specialNext:true,eliteSpawn};
 s.en=[e];if(BOSS_DEFS[kind])s.boss=e.id;
 return [s,e];
}
import {execFileSync} from "node:child_process";
CFG.combat1094=false;
const cases=[...Object.keys(EXTRA_ATTACKS),...ELITE_SPAWN_KINDS];
if(!process.argv[2]){
 for(let i=0;i<cases.length;i+=4)execFileSync(process.execPath,[process.argv[1],String(i)],{stdio:"inherit"});
 process.exit(0);
}
const start=Number(process.argv[2]);
const tested=new Set(cases.slice(0,start));
for(const kind of cases.slice(start,start+4)){
 const [s,e]=setup(kind,tested.has(kind));tested.add(kind);
 tick(s);assert(e.alt,kind);const {zones,glyph}=e.alt;
 for(let i=0;i<30;i++)tick(s);
 assert(!s.eshots.length&&!s.epools.length);
 view.draw(s,{},1,1/60,352,216);
 s.p.y+=24;
 for(let i=0;i<150&&e.alt;i++)tick(s);
 assert(!e.alt);
 assert.equal([...s.eshots,...s.epools].filter(b=>b.glyph===glyph).length,zones.length,kind);
 seen.clear();view.draw(s,{},1,1/60,352,216);
 assert(seen.has(glyph),kind);
 if(kind==='thief'){
   const b=s.eshots[0],v=b.vx;
   for(let i=0;i<120;i++)tick(s);
   assert(b.vx*v<0);
 }
 console.log('PASS',kind,e.eliteSpawn?'elite':'base',zones.length);
}
if(start>0)process.exit(0);
for(const kind of ['boss1','boss2','bossThief']){
 const [s,e]=setup(kind);e.specialNext=false;
 const history=[];
 for(let i=0;i<1800&&history.length<4;i++){
  const st=e.st;tick(s);
  if(st!=='tele'&&e.st==='tele')history.push(e.alt?'extra':e.piPattern);
 }
 assert.deepEqual(history,[0,'extra',1,'extra']);
}
CFG.attackVariety=false;
const [s,e]=setup('ant');tick(s);assert(!e.alt);
console.log('PASS atlas, warnings, boss rotation and rollback');
