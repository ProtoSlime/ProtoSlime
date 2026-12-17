from PIL import Image,ImageDraw
from pathlib import Path
import json
out={}
root=Path('assets/reboot')
def add(name,im,size):
 im=im.convert('RGBA').resize(size,Image.Resampling.NEAREST)
 a=im.getchannel('A'); q=im.convert('RGB').quantize(colors=15,method=Image.Quantize.MEDIANCUT)
 pal=q.getpalette(); used={}; p=[]; px=[]
 for idx,alpha in zip(q.getdata(),a.getdata()):
  if alpha<128: px.append('0');continue
  if idx not in used: used[idx]=len(p)+1;p.append('#%02x%02x%02x'%tuple(pal[3*idx:3*idx+3]))
  px.append(format(used[idx],'x'))
 out[name]={'w':size[0],'h':size[1],'pal':p,'px':''.join(px)}
for f in sorted(root.glob('ProtoSlime_Bosses_V2/frames/*/*.png')):
 add('boss_'+f.parent.name+'_'+f.stem,Image.open(f),(56,56))
for f in sorted(root.glob('ProtoSlime_ElementFX/frames/*/*/*.png')):
 kind=f.parent.name; sz={'hit':(24,24),'projectile':(16,16),'dash':(40,20),'ultimate_single':(42,42),'ultimate_area':(96,96)}[kind]
 add('fx_'+f.parent.parent.name+'_'+kind+'_'+f.stem,Image.open(f),sz)
for f in sorted(root.glob('ProtoSlime_ElementFX/icons/32/*.png')):
 add('affinity_'+f.stem,Image.open(f),(12,12))
 add('element_'+f.stem,Image.open(f),(24,24))
# New prototype icons and lobby facilities, deliberately pixel-grid native.
edge='#394361'; ivory='#fff4da'; blue='#6ccbd5'; teal='#378b99'; gold='#f2bc66'; rose='#ed8f92'; lavender='#bba6ed'
def icon(key,shape,color=blue):
 im=Image.new('RGBA',(20,20));d=ImageDraw.Draw(im)
 d.rounded_rectangle((1,1,18,18),radius=3,fill=edge)
 d.rounded_rectangle((2,2,17,17),radius=2,fill='#536582')
 if shape=='bolt':d.polygon([(10,3),(5,11),(9,11),(7,17),(15,8),(11,8),(13,3)],fill=color)
 elif shape=='arrow':d.polygon([(3,8),(10,8),(10,4),(17,10),(10,16),(10,12),(3,12)],fill=color)
 elif shape=='burst':
  d.polygon([(10,3),(12,7),(16,5),(14,9),(17,12),(12,12),(10,17),(8,12),(3,13),(6,9),(4,5),(8,7)],fill=color);d.rectangle((8,8,11,11),fill=ivory)
 elif shape=='cross':
  d.line((6,6,14,14),fill=color,width=3);d.line((14,6,6,14),fill=color,width=3)
 elif shape=='heart':d.polygon([(3,6),(7,4),(10,7),(13,4),(17,6),(17,10),(10,16),(3,10)],fill=color)
 elif shape=='gear':
  d.rectangle((5,5,14,14),fill=color);d.rectangle((8,3,11,16),fill=color);d.rectangle((3,8,16,11),fill=color);d.rectangle((8,8,11,11),fill=edge)
 elif shape=='pause':d.rectangle((6,4,8,15),fill=color);d.rectangle((12,4,14,15),fill=color)
 elif shape=='ice':
  for p in [(4,10,16,10),(7,4,13,16),(13,4,7,16)]:d.line(p,fill=color,width=2)
 else:d.polygon([(10,3),(16,9),(10,16),(4,9)],fill=color);d.line((10,4,6,9,10,12),fill=ivory,width=1)
 add(key,im,(20,20))
for k,s,c in [('icoShot','bolt',blue),('icoDash','arrow',gold),('icoGlob','burst',rose),('uiClose','cross',ivory),('uiGear','gear',ivory),('uiPause','pause',ivory),('uiArrow','arrow',blue),('icoAtk','bolt',rose),('icoCd','gear',lavender),('icoSpd','arrow',blue),('stone','gem',gold),('mana','gem',lavender),('jelly','gem',rose),('uiSound','burst',ivory),('uiMute','cross',ivory),('uiKey','gem',ivory),('uiPhone','gem',ivory),('uiGlobe','gem',blue),('forkShop','gem',gold),('forkEvent','burst',lavender),('forkHunt','bolt',rose)]:
 icon(k,s,c)
for el,c in [('fire',rose),('water',blue),('grass','#a5d88e')]:
 for sk,shape in [('shot','bolt'),('dash','arrow'),('ult','burst')]:icon('action_'+sk+'@'+el,shape,c)
for k,shape,c in [('slimeUp','arrow','#a5d88e'),('icoTrail','arrow',lavender),('phoneV','gem',blue),('phoneH','gem',blue)]:icon(k,shape,c)
for k,s,c in [('electric','bolt',gold),('ice','ice',blue)]:icon('affinity_'+k,s,c);out['affinity_'+k]['w']=20
for name,c,title in [('gate',lavender,0),('hall',gold,1),('altar',rose,2),('cart',gold,3),('pond',blue,4),('hatch','#a5d88e',5)]:
 im=Image.new('RGBA',(48,48));d=ImageDraw.Draw(im)
 d.ellipse((3,38,44,46),fill='#7586a0')
 d.polygon([(6,37),(11,32),(36,32),(43,37),(43,41),(6,41)],fill=edge)
 d.polygon([(7,36),(12,33),(35,33),(42,36),(38,39),(10,39)],fill=ivory)
 if title==0:
  d.polygon([(9,34),(9,13),(16,5),(31,5),(39,13),(39,34),(30,34),(30,17),(26,13),(21,13),(17,17),(17,34)],fill=edge)
  d.line([(12,32),(12,14),(18,8),(30,8),(36,14),(36,32)],fill=c,width=4)
  d.polygon([(18,30),(18,19),(24,15),(29,19),(29,30)],fill='#728bd9')
  d.rectangle((23,20,24,29),fill=ivory)
 elif title==1:
  d.rectangle((12,14,36,35),fill=edge);d.rectangle((14,16,34,33),fill='#647d9a')
  d.polygon([(8,14),(24,4),(40,14)],fill=edge);d.polygon([(13,13),(24,7),(35,13)],fill=c)
  for x in [16,24,32]:d.rectangle((x-2,19,x+1,31),fill=ivory)
 elif title==2:
  d.rectangle((16,23,31,34),fill=edge);d.rectangle((19,24,28,34),fill='#8799b1')
  d.polygon([(24,4),(35,16),(24,28),(13,16)],fill=edge);d.polygon([(24,6),(32,16),(24,25),(16,16)],fill=c);d.line((24,7,18,16,24,20),fill=ivory,width=2)
 elif title==3:
  d.rectangle((11,15,36,35),fill=edge);d.rectangle((13,19,34,33),fill='#b58b72');d.rectangle((15,23,32,28),fill=ivory)
  d.polygon([(9,18),(13,7),(34,7),(39,18)],fill=edge)
  for x in range(12,37,7):d.rectangle((x,9,min(x+3,36),16),fill=c)
 elif title==4:
  d.ellipse((7,18,41,36),fill=edge);d.ellipse((9,19,39,32),fill=blue);d.ellipse((13,21,35,30),fill=teal)
  d.rectangle((20,10,27,26),fill=edge);d.rectangle((22,8,25,25),fill=c);d.rectangle((17,14,30,15),fill=ivory)
 else:
  d.polygon([(10,34),(10,20),(16,10),(32,10),(38,20),(38,34)],fill=edge);d.polygon([(13,32),(13,20),(18,12),(30,12),(35,20),(35,32)],fill=c)
  d.ellipse((19,18,29,30),fill=ivory);d.rectangle((22,24,25,26),fill=teal)
 add('sanct_'+name,im,(48,48))
# Released order A/B icons: keep exact native RGBA and palette, without quantization.
def add_native(name, path):
 im=Image.open(path).convert('RGBA')
 colors={}; pal=[]; pixels=[]
 for r,g,b,a in im.getdata():
  if a not in (0,255): raise ValueError(f"Non-binary alpha: {path}")
  if not a: pixels.append("0"); continue
  rgb=(r,g,b)
  if rgb not in colors:
   colors[rgb]=len(pal)+1;pal.append("#%02x%02x%02x"%rgb)
  pixels.append(format(colors[rgb],"x"))
 if len(pal)>15:raise ValueError(f"Palette overflow: {path}")
 out[name]={"w":im.width,"h":im.height,"pal":pal,"px":"".join(pixels)}
batch=root/'ProtoSlime_1_Assets'
for group in ['ui','skills']:
 for f in sorted((batch/group).glob('*.png')):
  if f.stem not in ('atlas','preview'):add_native('ab_'+f.stem,f)
Path('js/rebootArt.js').write_text('export const REBOOT_FRAMES='+json.dumps(out,separators=(',',':'))+';\n')
# New standalone PWA mark
im=Image.new('RGBA',(64,64),'#293b59');d=ImageDraw.Draw(im)
d.rounded_rectangle((5,5,58,58),radius=9,fill='#e4f2ed')
d.polygon([(11,43),(11,32),(18,20),(31,15),(44,20),(53,33),(53,43),(47,48),(17,48)],fill=edge)
d.polygon([(14,42),(14,33),(21,23),(31,19),(43,23),(50,34),(50,42),(45,45),(19,45)],fill=blue)
for x,c in [(21,rose),(31,blue),(41,'#a5d88e')]:d.rectangle((x-3,32,x+3,38),fill=c);d.rectangle((x-2,33,x-1,34),fill=ivory)
for name,size in [('favicon-32',32),('apple-touch-icon',180),('icon-192',192),('icon-512',512)]:im.resize((size,size),Image.Resampling.NEAREST).save(name+'.png')
