import {BOSS_DEFS,ELEMENTS,PALETTE} from '../js/data.js';
import assert from 'node:assert/strict';
import {createGame,pickCard,step,stageDur,biomeOf,obstAt} from '../js/core.js';
import {buildAtlas} from '../js/atlas.js';
import {createRenderer} from '../js/render.js';
import {createRequire} from 'node:module';
import {cast} from '../js/elements.js';
import {clearOfOre,oreOverlap} from '../js/resources.js';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
globalThis.document={createElement:()=>createCanvas(1,1)};
const a=buildAtlas(),cv=createCanvas(400,300),g=cv.getContext('2d');
const keys=new Map(Object.entries(a.rects).map(([k,v])=>[v.x+','+v.y,k])),draw=g.drawImage.bind(g);
const view=createRenderer(g,a),tick=s=>step(s,{mx:0,my:0,skill:[]},1/60);
let plants=[];
g.drawImage=(im,...p)=>{
 const key=im===a.canvas&&keys.get(p[0]+','+p[1]);
 if(key&&/^(lava|abyss|rainforest)_/.test(key))plants.push([p[4]+(p[6]>>1),p[5]+a.rects[key].h]);
 draw(im,...p);
};
for(const field of ['lava','abyss','rainforest']){
 const s=createGame(5);pickCard(s,1);s.el.field=field;s.spawnT=s.eliteT=999;s.ores=[];
 plants=[];view.draw(s,{},0,1/60,400,300);
 const origin=view.toScreen(0,0);
 const pos=plants.find(([x,y])=>x>20&&x<380&&y>24&&y<272);assert(pos,field);
 const x=pos[0]-origin.x,y=pos[1]-origin.y;
 s.ores=[{id:800,x,y,n:5,cd:0}];
 plants=[];view.draw(s,{},0,1/60,400,300);
 assert(!plants.some(([u,v])=>Math.abs(u-pos[0])<3&&v===pos[1]));
 s.forage.plants=[{x,y,kind:'fruit',t:1,state:'idle',id:4}];
 tick(s);const q=s.forage.plants[0];assert(clearOfOre(s.ores,q.x,q.y,10,20,4));
 console.log('PASS foliage '+field);
 s.stageT=stageDur(s);tick(s);
 const e=s.en.find(k=>k.id===s.boss);
 Object.assign(e,{x:s.p.x+74,y:s.p.y,st:'walk',hp:1});
 s.shots.push({cast:cast(s,'shot'),x:e.x,y:e.y,vx:0,vy:0,life:1,r:4,pierce:0,hits:0,hitIds:[]});tick(s);
 assert.equal(s.splats.filter(q=>q.bossPool).length,7);
 assert.equal(s.splats.filter(q=>q.bossPool&&q.col==='wild').length>=6,true);
 const element=BOSS_DEFS[e.kind].affinity;
 assert(s.splats.filter(q=>q.bossPool).every(q=>q.affinity===element));
 const rgb=PALETTE[ELEMENTS[element].pal[2]].slice(1).match(/../g).map(x=>parseInt(x,16));
 s.el.field=element==="fire"?"abyss":"lava";
 view.draw(s,{},1,1/60,400,300);
 const data=g.getImageData(0,0,400,300).data;
 let count=0;
 for(let i=0;i<data.length;i+=4)if(data[i]===rgb[0]&&data[i+1]===rgb[1]&&data[i+2]===rgb[2])count++;
 assert(count>40,count);console.log('PASS boss',e.kind,element,'pixels',count);
}
const B=biomeOf(2);let total=0;
for(let i=-8;i<9;i++)for(let j=-8;j<9;j++){
 const q=obstAt(B,i,j);if(!q)continue;
 const s=createGame(4);pickCard(s,1);s.el.field='rainforest';s.ores=[{id:500,x:q.x,y:q.y,n:4,cd:0}];tick(s);
 assert(!oreOverlap(s.ores[0],q.x,q.y,9,15,4));total++;
}
assert(total>0);console.log('PASS stumps',total);
