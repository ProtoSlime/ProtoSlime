import sys
from PIL import Image
from pathlib import Path
import json, math, colorsys, base64, io, re
root=Path('assets/lobby_forest')
bg=Image.open(root/'meadow.webp').convert('RGB').resize((480,320),Image.Resampling.NEAREST)
buf=io.BytesIO();bg.save(buf,format='PNG');uri='data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()
p=Path('js/lobbyArt.js');src=p.read_text();src=src.split('\nexport const MEADOW_BG')[0];art=json.loads(src.split('export const FOREST_LOBBY_ART = ',1)[1].split(';\n',1)[0]);
for id in ['gate','pond','hall','hatch','altar','cart']:
 key='forest_'+id; d=art[key]; w,h=d['w'],d['h']; pal=d['pal']; rgb=[(0,0,0)]+[tuple(bytes.fromhex(c[1:])) for c in pal]; a=[int(c,16) for c in d['px']];
 def blue(v):
  r,g,b=rgb[v];return v and b>r*1.35 and b>g*1.05 and b>80
 def flame(v):
  r,g,b=rgb[v];return v and r>150 and r>g*1.15 and g>b*1.2
 def nearest(c, candidates):return min(candidates,key=lambda v:sum((x-y)**2 for x,y in zip(c,rgb[v])))
 for f in range(1,8):
  b=a.copy();phase=f*math.tau/8
  for y in range(h):
   for x in range(w):
    i=y*w+x;v=a[i];r,g,bl=rgb[v]; q=v
    if id=='gate' and blue(v) and ((x-34)/13)**2+((y-35)/19)**2<1:
     ang=.18*math.sin(phase);dx=x-34;dy=y-35;sx=round(34+dx*math.cos(ang)-dy*math.sin(ang));sy=round(35+dx*math.sin(ang)+dy*math.cos(ang));z=a[sy*w+sx];q=z if blue(z) else v
    elif id=='pond' and blue(v) and 27<=x<=38 and 12<=y<=31:
     sy=y-(f%4);z=a[sy*w+x];q=z if blue(z) else v
    elif id=='pond' and blue(v) and y>=33 and 13<x<54:
     k=1+.13*math.sin(phase+y*.8);q=nearest((r*k,g*k,bl*k),[j for j in range(1,len(rgb)) if blue(j)])
    elif id in ('hall','gate','cart','altar','hatch') and flame(v) and ((id=='hall' and (x<16 or x>52) and (y<20 or 38<y<52)) or (id=='gate' and x<13 and y<24) or (id=='cart' and 12<x<54 and 27<y<38) or (id=='altar' and x<23 and y<30) or (id=='hatch' and 23<x<40 and y>43)):
     k=1+.22*math.sin(phase+x*.7+y*.8);q=nearest((r*k,g*k,bl*k),[j for j in range(1,len(rgb)) if flame(j)])
    elif id=='altar' and 19<x<48 and 31<y<48 and v and max(r,g,bl)-min(r,g,bl)>65:
     k=1+.12*math.sin(phase+math.atan2(y-40,x-33)*2);q=nearest((r*k,g*k,bl*k),[j for j in range(1,len(rgb)) if max(rgb[j])-min(rgb[j])>65])
    elif id=='hatch' and 17<x<43 and 20<y<37 and v and g>r*1.15 and g>bl*1.15:
     k=1+.12*math.sin(phase);q=nearest((r*k,g*k,bl*k),[j for j in range(1,len(rgb)) if rgb[j][1]>rgb[j][0]*1.15 and rgb[j][1]>rgb[j][2]*1.15])
    b[i]=q
  art[key+'_anim'+str(f)]={**d,'px':''.join(format(v,'x') for v in b)}
  if "--export-png" in sys.argv:
    im=Image.new('RGBA',(w,h));im.putdata([(*rgb[v],255 if v else 0) for v in b]);im.save(root/(key+'_anim'+str(f)+'.png'))
src=re.sub(r'export const FOREST_LOBBY_ART = .*?;\n',lambda m:'export const FOREST_LOBBY_ART = '+json.dumps(art,separators=(',',':'))+';\n',src,count=1)
p.write_text(src+'\nexport const MEADOW_BG = '+json.dumps(uri)+';\n')
