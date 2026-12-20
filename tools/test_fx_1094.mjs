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
const s=createGame(5);pickCard(s,1);s.en=[];s.ores=[];s.spawnT=s.eliteT=999;
const p=s.p;
let painted=false;
g.drawImage=(im,...args)=>{
 const key=im===a.canvas&&keys.get(args[0]+','+args[1]);
 if(key&&key.includes('_dash_')){
  const center=view.toScreen(p.x,p.y-4),m=g.getTransform();
  assert(Math.hypot(m.e-center.x,m.f-center.y)-args[2]/2>=16*p.size,key);
  painted=true;
 }
 if(key&&key.startsWith('slime')&&key.includes('@')&&p.dashT)assert(painted,key);
 if(key)seen.add(key);
 draw(im,...args);
};
for(let k=0;k<8;k++){
 painted=false;Object.assign(p,{dx:Math.cos(k*Math.PI/4),dy:Math.sin(k*Math.PI/4),dashT:.1,castDash:{element:'water'},size:k%2?1.4:1});
 view.draw(s,{},k,.016,352,216);g.getImageData(0,0,1,1);
 assert(painted);
}
console.log('PASS dash 8 directions, 2 scales, draw order and clearance');
p.dashT=0;p.size=1;
for(const id of ['fire','water','grass']){
 const x=p.x+42,y=p.y;
 const b={x,y,affinity:id,shape:'bossBolt',vx:88,vy:0,r:4};
 s.eshots=[b];s.epools=[{x,y:y+42,r:13,life:1,tele:0,bossCast:true,affinity:id}];
 const shots=new Set(),floors=new Set();
 for(let i=0;i<4;i++){
  s.t=i/13+.001;
  view.draw(s,{},0,.016,352,216);
  const pos=view.toScreen(x,y);
  for(const [set,dy] of [[shots,0],[floors,42]])set.add(Buffer.from(g.getImageData(pos.x-15,pos.y-16+dy,30,30).data).toString('base64'));
  assert(seen.has('bp_'+id+'_shot'+i));
 }
 assert.equal(shots.size,4);assert(floors.size>=3);
 console.log('PASS animated shots and ground',id,shots.size,floors.size);
}
