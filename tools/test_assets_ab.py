from pathlib import Path
from PIL import Image
import json
base=Path(__file__).resolve().parents[1]
root=base/'assets/reboot/ProtoSlime_1_Assets'
compiled=json.loads((base/'js/rebootArt.js').read_text().split('=',1)[1].rstrip().rstrip(';'))
count=0
for group,total in [('ui',45),('skills',29)]:
 data=json.loads((root/group/'atlas.json').read_text())
 atlas=Image.open(root/group/'atlas.png').convert('RGBA')
 assert len(data['sprites'])==total
 for meta in data['sprites']:
  f=root/group/meta['file'];im=Image.open(f).convert('RGBA')
  d=compiled['ab_'+f.stem]
  assert im.size==(d['w'],d['h'])==(meta['frameWidth'],meta['frameHeight'])
  assert set(im.getchannel('A').getdata())=={0,255}
  assert len(d['pal'])<=15
  pal=[(0,0,0,0)]+[tuple(bytes.fromhex(c[1:]))+(255,) for c in d['pal']]
  decoded=Image.new('RGBA',im.size);decoded.putdata([pal[int(c,16)] for c in d['px']])
  rect=meta['atlasRect'];crop=atlas.crop((rect['x'],rect['y'],rect['x']+rect['w'],rect['y']+rect['h']))
  def normalize(i):return [(r,g,b,a) if a else (0,0,0,0) for r,g,b,a in i.getdata()]
  assert normalize(im)==normalize(decoded)==normalize(crop),f.name
  count+=1
print(f'PASS {count} original PNGs, atlas rects, palette, alpha and exact rendered pixels')
