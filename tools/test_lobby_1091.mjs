import {CFG} from "../js/data.js";globalThis.CFG=CFG;
import {createRequire} from 'node:module';
import fs from 'node:fs';
import {buildAtlas} from '../js/atlas.js';
import {createRenderer} from '../js/render.js';
import {createLobby,stepLobby} from '../js/core.js';
import assert from 'node:assert/strict';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
globalThis.document={createElement:()=>createCanvas(1,1)};
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL("..",import.meta.url)));
assert.strictEqual(createLobby({portrait:true}).lobby,createLobby({portrait:false}).lobby);
import {execFileSync} from "node:child_process";
if(!process.argv[2]){
 for(const w of [320,390,768,844,1920])execFileSync(process.execPath,[process.argv[1],String(w)],{stdio:"inherit"});
 process.exit(0);
}
const a=buildAtlas(),rects=Object.entries(a.rects).filter(([k])=>k.startsWith('forest_'));
console.log('frames',rects.length);
for(const [W,H] of [[320,740],[1920,1080],[390,844],[844,390],[768,1024]]){
 if(W!==Number(process.argv[2]))continue;
 const s=createLobby({portrait:H>W}), L=s.lobby;
 const scale=Function('L','W','H','let scale;'+fs.readFileSync('js/main.js','utf8').split('const L = lobbyRoom(H > W, lobbyHide());')[1].split('\n  }')[0]+';return scale')(L,W,H);
 const w=Math.ceil(W/scale),h=Math.ceil(H/scale),cv=createCanvas(w,h),ctx=cv.getContext('2d'),render=createRenderer(ctx,a);
 const seen=new Set(),draw=ctx.drawImage.bind(ctx);
 ctx.drawImage=(img,...p)=>{if(img===a.canvas){let k=rects.find(([k,r])=>r.x===p[0]&&r.y===p[1]);if(k){seen.add(k[0]);assert(p[4]>=0&&p[5]>=0&&p[4]+p[6]<=w&&p[5]+p[7]<=h,k[0]);}}draw(img,...p)};
 for(let i=0;i<16;i++){s.t=(i%8+.1)/(i<8?6:8);render.draw(s,{},i,1/60,w,h);ctx.getImageData(0,0,1,1);}
 console.log(W,H,w,h,seen.size);
 if(rects.length)assert.equal(seen.size,48);
 for(const o of L.objs){s.p.x=o.x;s.p.y=o.y+10;stepLobby(s,{mx:0,my:0},1/60);assert.equal(s.near,o.id)}
}
