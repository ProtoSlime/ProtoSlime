const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('fs');
const root='assets/boss/',frames={},sheet=createCanvas(4*24,3*16),fx=createCanvas(4*32,3*32);
const colors=['281736 fff8dd fff032 ffab12 ff7025 ff4946 b42a36 77315a 511c3e f79b57 ab534b','241638 f5ffff 7ffaff 37dbe6 00d0be 03a5ea 1362dc 24359e 285183 162571 2179a8','251835 fff8df ffea36 aff008 87bf0c 438a25 06b460 137a49 735045 b67c51 513434'];
(async()=>{
for(const type of ['shots','fx']){
 const img=await loadImage(root+type+'-source.png'),src=createCanvas(img.width,img.height),ctx=src.getContext('2d');ctx.drawImage(img,0,0);
 for(let i=0;i<3;i++)for(let j=0;j<4;j++){
 const shot=type==='shots', w=shot?24:32,h=shot?16:32,scale=shot?16:11;
 const x=shot?[253,600,945,1294][j]:[198,535,881,1235][j],y=shot?[219,543,872][i]:[215,540,870][i];
 const pal=colors[i].split(' ').map(c=>'#'+c),lookup=pal.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
 const id='bp_'+['fire','water','grass'][i]+'_'+(shot?'shot'+j:['portrait','charge','slash','impact'][j]);
 const g=(shot?sheet:fx).getContext('2d'),icon=createCanvas(w,h),ic=icon.getContext('2d');
 let px='';
 for(let v=0;v<h;v++)for(let u=0;u<w;u++){
 const X=x+(u-(shot?16:16)+.5)*scale,Y=y+(v-h/2+.5)*scale;
 const [r,b,c,a]=ctx.getImageData(X,Y,1,1).data;
 if(a<150||X<j*356||X>=(j+1)*356||Y<i*355||Y>=(i+1)*355){px+='0';continue}
 const d=lookup.map(([R,B,C])=>(R-r)**2+(B-b)**2+(C-c)**2),k=d.indexOf(Math.min(...d));
 ic.fillStyle=pal[k];ic.fillRect(u,v,1,1);px+=(k+1).toString(16);
 }
 g.drawImage(icon,j*w,i*h);frames[id]={w,h,pal,px};if(process.argv.includes("--export-png"))fs.writeFileSync(root+id+'.png',icon.toBuffer('image/png'));
 }}
fs.writeFileSync(root+'shots.png',sheet.toBuffer('image/png'));fs.writeFileSync(root+'fx.png',fx.toBuffer('image/png'));
fs.writeFileSync('js/bossArt.js','export const BOSS_ART='+JSON.stringify(frames)+';\n');
})();
