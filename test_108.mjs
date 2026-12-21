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
const ids=['fire','water','grass'];
for(const id of ids)assert(skinOpen({skins:[]},id));
if(!process.argv[2])for(const [mode,m] of Object.entries(MODES)){
 assert(!m.need);
 for(let i=0;i<3;i++){
  let check=null;
  for(const skin of Object.keys(SKINS)){
   const s=createGame(37,{mode,skin});
   assert.equal(s.gm,mode);assert.deepEqual(s.offer.map(c=>c.element),ids);
   const before=[s.stones,s.picks,s.cardProgress,s.t];
   step(s,{skill:[],mx:0,my:0},.02);assert.equal(s.t,0);
   const copy=JSON.parse(JSON.stringify(s));restoreElements(copy);assert.deepEqual(copy.offer,s.offer);
   assert(pickCard(s,i));assert(!pickCard(s,1));assert.deepEqual([s.stones,s.picks,s.cardProgress,s.t],before);
   assert.equal(s.el.id,ids[i]);assert.equal(s.skin,skin);
   const combo=s.slots.map(id=>cast(s,id));check??=combo;assert.deepEqual(combo,check);
   restoreElements(s);assert(!s.offer);assert.equal(s.el.id,ids[i]);
   step(s,{skill:[],mx:0,my:0,element:ids[(i+1)%3]},.02);assert.equal(s.el.id,ids[i]);
   if(mode==='normal'&&i===0){
    seen.clear();view.draw(s,{},0,.016,352,216);g.getImageData(0,0,1,1);
    assert([...seen].some(k=>/^slime[URL]?@/.test(k)&&k.endsWith('@'+skin)),skin);
   }
  }
 }
}
if(!process.argv[2])console.log("PASS 4 modes x 3 choices x",Object.keys(SKINS).length,"skins, save, startup, combat appearance");
for(const kind of process.argv.slice(2)){
 const s=createGame(7);pickCard(s,2);const B=BOSS_DEFS[kind];
 const e={kind,id:7,piPattern:1,x:s.p.x-55,y:s.p.y,dx:1,dy:0,anim:0,tm:0,st:'tele',affinity:B.affinity,col:'wild',size:1,hp:500,max:500};
 s.en=[e];s.boss=e.id;seen.clear();view.draw(s,{},1,.016,352,216);
 bossStep(s,e,{},s.p,55,10,1/60,()=>{});
 assert.equal(s.eshots.length,B.patterns[1].count);
 for(const ev of s.ev)view.onEvent(ev,s);
 for(let i=0;i<4;i++){s.t=(i+.1)/10;view.draw(s,{},i,.016,352,216);g.getImageData(0,0,1,1)}
 view.onEvent({type:'bossTele',x:e.x,y:e.y,affinity:e.affinity},s);view.draw(s,{},6,.016,352,216);
 for(const k of ['charge','impact','slash','shot0','shot1','shot2','shot3'])assert(seen.has('bp_'+e.affinity+'_'+k),k);
 assert(a.rects['bp_'+e.affinity+'_portrait']);console.log("PASS",kind,s.eshots.length,"projectiles + FX");
}
