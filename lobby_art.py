import sys
from pathlib import Path
from PIL import Image
import json
root=Path('assets/lobby_forest')
out={}
def add(name,im,size=None,threshold=160):
    im=im.convert('RGBA')
    if size: im=im.resize(size,Image.Resampling.NEAREST)
    a=im.getchannel('A').point(lambda x:255 if x>=threshold else 0)
    im.putalpha(a)
    # Quantize only visible pixels; preserve binary transparency.
    pixels=list(im.getdata())
    opaque=[p[:3] for p in pixels if p[3]]
    sample=Image.new('RGB',(len(opaque),1));sample.putdata(opaque)
    quant=sample.quantize(colors=15,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE)
    pal=quant.getpalette();n=iter(quant.getdata())
    data=''.join(format(next(n)+1,'x') if p[3] else '0' for p in pixels)
    used=max(int(c,16) for c in data)
    colors=['#%02x%02x%02x'%tuple(pal[3*i:3*i+3]) for i in range(used)]
    out[name]={'w':im.width,'h':im.height,'pal':colors,'px':data}
    if "--export-png" in sys.argv:
        img=Image.new('RGBA',im.size);img.putdata([(0,0,0,0) if c=='0' else tuple(bytes.fromhex(colors[int(c,16)-1][1:]))+(255,) for c in data]);img.save(root/(name+'.png'))
def sprite(name,img,box,width):
    im=img.crop(box)
    a=im.getchannel('A').point(lambda x:255 if x>=160 else 0)
    im=im.crop(a.getbbox())
    add(name,im,(width,round(im.height*width/im.width)))
# Native tile pixels from the latest island pack. Do not import its objects.
tiles={}
for t in json.loads((root/'tiles/tileset.json').read_text())['tiles']:
    name=t['name']; im=Image.open(root/'tiles'/(name+'.png')).convert('RGBA')
    colors=list(dict.fromkeys(p[:3] for p in im.getdata() if p[3]))
    if len(colors)>15:
        raise ValueError((name,len(colors)))
    lut={c:format(i+1,'x') for i,c in enumerate(colors)}
    out['isle_'+name]={'w':32,'h':32,'pal':['#%02x%02x%02x'%c for c in colors],'px':''.join(lut[p[:3]] if p[3] else '0' for p in im.getdata())}
def tilemap(w,h):
    # Rounded rectangular island, full grass plateau with sandy perimeter.
    def land(x,y):
        return 1<=x<=w-1 and 1<=y<=h-1 and not (x in (1,w-1) and y in (1,h-1))
    def grass(x,y):
        return 2<=x<=w-2 and 2<=y<=h-2 and not (x in (2,w-2) and y in (2,h-2))
    layers=[]
    for y in range(h):
        for x in range(w):
            ids=['isle_ocean_%02d'%((x*3+y*5)%6)]
            for kind,fn in [('sand',land),('grass',grass)]:
                mask=sum(b for b,(dx,dy) in zip([1,2,4,8],[(0,0),(1,0),(1,1),(0,1)]) if fn(x+dx,y+dy))
                if mask: ids.append('isle_%s_m%02d_v%d'%(kind,mask,(x*7+y*3)%(4 if mask==15 else 2)))
            layers.append(ids)
    return {'w':w,'h':h,'tiles':layers}
maps={'land':tilemap(14,11),'port':tilemap(10,15)}
f=Image.open(root/'facilities.webp')
for name,box,w in [('gate',(50,0,475,382),68),('pond',(540,25,970,380),66),('hall',(1030,0,1475,382),68),('hatch',(60,490,460,861),62),('altar',(535,490,962,862),66),('cart',(1030,495,1450,862),64)]:
 sprite('forest_'+name,f,box,w)
n=Image.open(root/'nature.webp')
for name,box,w in [('tree',(0,32,248,304),42),('pink',(248,44,485,302),40),('pine',(0,310,194,525),31),('flower',(795,370,916,486),20),('pinkflower',(916,370,1042,486),20),('rock',(8,534,195,674),24),('grass',(140,728,234,818),14),('mushroom',(911,706,1019,817),14),('banner',(1310,822,1417,1010),12),('lantern',(709,828,821,1004),15)]:
 sprite('forest_'+name,n,box,w)
Path('js/lobbyArt.js').write_text('export const FOREST_LOBBY_ART = '+json.dumps(out,separators=(',',':'))+';\nexport const FOREST_LOBBY_MAPS = '+json.dumps(maps,separators=(',',':'))+';\n')
print([(k,v['w'],v['h']) for k,v in out.items()])
