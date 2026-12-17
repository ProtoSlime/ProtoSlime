"""FHD-size Canvas 2D workload benchmark. CPU/raster timing, not monitor refresh certification.
Usage: python tools/bench_frame.py [baseline index.html] [current index.html]
"""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
paths=[Path(x).resolve() for x in sys.argv[1:]] or [root/"index.html"]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"),args=["--disable-gpu"])
 for path in paths:
  p=b.new_page(viewport={"width":1920,"height":1080},device_scale_factor=1)
  p.route("https://**/*",lambda r:r.abort())
  p.goto(path.as_uri());p.wait_for_timeout(400)
  r=p.evaluate("""()=>{
   const M=__M, pad=M.data.CFG.camera.smooth?2:0,w=document.getElementById("cv").width-pad,h=document.getElementById("cv").height-pad;
   const cv=document.createElement("canvas");cv.width=w;cv.height=h;
   const ctx=cv.getContext("2d",{alpha:false});ctx.imageSmoothingEnabled=false;
   const R=M.render.createRenderer(ctx,M.atlas.buildAtlas());
   function make(){
    const s=M.core.createGame(1234);s.p.inv=999;s.spawnT=999;s.eliteT=999;s.stage=3;s.el.stage=3;s.el.field="rainforest";s.view={x:8,y:8,hw:w/2,hh:h/2};
    for(let i=0;i<160;i++){let a=i*2.39996,d=20+i*2.1,k=["bug","ant","frog","shroom","snail","thief"][i%6];s.en.push({id:1000+i,kind:k,x:8+Math.cos(a)*d,y:8+Math.sin(a)*d,st:"walk",tm:0,cd:2,anim:0,hp:500,max:500,size:1,col:["red","blue","yellow"][i%3],affinity:["fire","water","grass"][i%3],mark:i%2?{id:"water",until:999}:null,slowT:0,slowK:1,acidT:0,atkCd:4,tcd:0,hurtT:0,burnT:0,chain:0,fieldScale:i%3===0?1.16:1});}
    for(let i=0;i<150;i++)s.splats.push({x:Math.cos(i*2.4)*(50+i*2.6),y:Math.sin(i*2.4)*(50+i*2.6),t:0,seed:i,kind:"bug",col:"red"});
    for(let i=0;i<60;i++){const a=i*2.4,d=40+i*4;s.drops.push({x:Math.cos(a)*d,y:Math.sin(a)*d,vx:0,vy:0,v:1});s.mana.push({id:2000+i,x:Math.cos(a)*d,y:Math.sin(a)*d,vx:0,vy:0,z:2,vz:0,t:0});}
    return s;
   }
   let s=make(),dt=1/120, times=[],draw=[];
   for(let i=0;i<480;i++){
    if(i%120===0)s=make();
    const t=performance.now();M.core.step(s,{mx:0,my:0,skill:[]},dt);s.ev.length=0;
    const mid=performance.now(); R.draw(s,{},Math.floor(i/2),dt,w,h);ctx.getImageData(0,0,1,1);
    const end=performance.now();if(i>=60){times.push(end-t);draw.push(end-mid);}
   }
   const stats=a=>{a.sort((x,y)=>x-y);return {median:+a[Math.floor(a.length*.5)].toFixed(2),p95:+a[Math.floor(a.length*.95)].toFixed(2),over8ms:a.filter(t=>t>1000/120).length,n:a.length};};
   return {pixels:[w,h],total:stats(times),render:stats(draw),errors:__errLog};
  }""")
  print(path.name,path.parent.name,r)
  p.close()
 b.close()
