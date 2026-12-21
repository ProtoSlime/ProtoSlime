import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {buildAtlas} from '../js/atlas.js';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
globalThis.document={createElement:()=>createCanvas(1,1)};
const atlas=buildAtlas();
mkdirSync('assets/attacks',{recursive:true});
for(const [name,r] of Object.entries(atlas.rects)){
 if(!name.startsWith('atk_'))continue;
 const c=createCanvas(16,16);
 c.getContext('2d').drawImage(atlas.canvas,r.x,r.y,16,16,0,0,16,16);
 writeFileSync('assets/attacks/'+name+'.png',c.toBuffer('image/png'));
}
