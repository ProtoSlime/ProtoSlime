"""Original Proto Pond Bold Hangul geometry. Run from the project root with fontTools installed."""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from pathlib import Path
from functools import lru_cache
L="ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
V="ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"
T=" ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"
pairs=dict(zip("ㄲㄸㅃㅆㅉㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ","ㄱㄱ ㄷㄷ ㅂㅂ ㅅㅅ ㅈㅈ ㄱㅅ ㄴㅈ ㄴㅎ ㄹㄱ ㄹㅁ ㄹㅂ ㄹㅅ ㄹㅌ ㄹㅍ ㄹㅎ ㅂㅅ".split()))
mixed=dict(zip("ㅘㅙㅚㅝㅞㅟㅢ","ㅗㅏ ㅗㅐ ㅗㅣ ㅜㅓ ㅜㅔ ㅜㅣ ㅡㅣ".split()))
@lru_cache(None)
def component(c,w,h):
 rows=[0]*h
 def box(x,y,a,b):
  for j in range(max(0,y),min(h,y+b)):rows[j]|=((1<<min(a,w-x))-1)<<x
 t=4 if h>=15 else 3 if h>=9 else 2
 u=4 if w>=12 else 3 if w>=8 else 2 if w>=6 else 1
 m=(w-u)//2
 def bar(y,k=None):box(0,y,w,k or t)
 def stem(x):box(x,0,u,h)
 if c in pairs:
  for n,ch in enumerate(pairs[c]):
   for j,b in enumerate(component(ch,(w-1)//2,h)):rows[j]|=b<<(n*((w+2)//2))
 elif c in "ㄱㄴㄷㅁㅋㅌㄹㅂㅍ":
  if c in "ㄹㅌㅂㅋ":t=min(t,max(1,(h-2)//3))   # (1.18) ㅋ 가운데 획이 위 획과 붙어 ㄱ처럼 보이던 것
  if c!="ㄴ" and c!="ㅂ":bar(0)
  if c not in "ㄱㅋ":bar(h-t)
  if c in "ㄷㄴㅁㅂㅌ":stem(0)
  if c in "ㄱㅋㅁㅂ":stem(w-u)
  if c in "ㅋㅌㅂㄹ":bar(min(h-t,max(t+2,(h-t)//2)) if c=="ㅋ" else (h-t)//2)   # (1.18) ㅋ 가운데 획은 위 획과 한 칸 띄움(작은 크기에서 ㄱ처럼 보이던 것)
  if c=="ㄹ":
   box(w-u,0,u,(h+t)//2);box(0,(h-t)//2,u,h)
  if c=="ㅍ":
   gap=max(1,w//6);u=min(u,max(1,(w-gap*2-1)//2))
   for x in [gap,w-gap-u]:stem(x)
 elif c in "ㅇㅎ":
  y0=0
  if c=="ㅎ":
   a=max(1,min(t,h//5));box(w//4,0,w-w//4*2,a);bar(a,a);y0=2*a+int(h>=8)
  k=max(1,min(t,(h-y0-1)//2));r=min(4,(h-y0)//3,w//3)
  for j in range(y0,h):
   edge=min(j-y0,h-1-j);x=max(0,r-edge)
   if edge<k:box(x,j,w-2*x,1)
   else:box(0,j,u,1);box(w-u,j,u,1)
 elif c in "ㅅㅈㅊ":
  start=0
  if c=="ㅊ":
   a=max(1,h//6);box(w//4,0,w//2,a);start=a
  if c!="ㅅ":
   k=max(1,min(t,h//4));bar(start,k);start+=k
  last=m
  for j in range(start,h):
   q=max(0,(j-start)/(h-start-1)-.18)/.82
   d=round(m*q);k=min(w,u+int(w>8))
   left=m-d;k=max(k,last-left+2);k=min(w-left,k);last=left
   box(left,j,k,1);box(w-left-k,j,k,1)
 elif c in "ㅗㅛㅜㅠㅡ":
  t=max(2,min(4,h//2))
  bar(h-t if c in "ㅗㅛ" else 0,t)
  if c in "ㅛㅠ":stem(w//3-u//2);stem(w-w//3-(u+1)//2)
  if c in "ㅗㅜ":stem(m)
 elif c in V:
  right=c in "ㅏㅑㅐㅒ";double=c in "ㅐㅒㅔㅖ"
  u=4 if w>=9 and not double else 3 if w>=7 else min(w,4)
  if double:stem(w-u)
  x=0 if right or c=="ㅣ" else w-u-(u+2 if double else 0)
  stem(x)
  if c!="ㅣ":
   for y in ([(h-t)//2] if c in "ㅏㅓㅐㅔ" else [h//3-t//2,h-h//3-(t+1)//2]):
    box(0,y,w if right else x+u,t)
 return rows
letters="""0e11111f111111 1e11111e11111e 0f10101010100f 1e11111111111e 1f10101e10101f 1f10101e101010 0f10101311110f 1111111f111111 0e04040404040e 0702020212120c 11121418141211 1010101010101f 111b1515111111 11191513111111 0e11111111110e 1e11111e101010 0e11111115120d 1e11111e141211 0f10100e01011e 1f040404040404 1111111111110e 111111110a0a04 11111115151b11 11110a040a1111 11110a04040404 1f01020408101f
00000e011f110f 10101e1111111e 00000f1010100f 01010f1111110f 00000e111f100f 0609081e080808 00000f110f010e 10101e11111111 04000c0404040e 0200060202120c 10101214181412 0c04040404040e 00001a15151515 00001e11111111 00000e1111110e 00001e111e1010 00000f110f0101 00001619101010 00000f100e011e 08081e08080906 0000111111110f 00001111110a04 0000111115150a 0000110a040a11 000011110f010e 00001f0204081f
0e11131519110e 040c040404040e 0e11010204081f 1e01010e01011e 02060a121f0202 1f10101e01011e 0e10101e11110e 1f010204080808 0e11110e11110e 0e11110f01010e"""
latin=dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',letters.split()))
def glyph(ch):
 rows=[0]*28
 def add(c,x,y,w,h):
  for i,r in enumerate(component(c,w,h)):rows[y+i]|=r<<x
 if ch in latin:
  for i,n in enumerate(bytes.fromhex(latin[ch])):
   for j in range(5):
    if n&(16>>j):
     for k in range(4):rows[i*4+k]|=15<<(4*j)
 elif ch in L+T+V:
  if ch in mixed:
   a,b=mixed[ch];add(a,0,14,14,9);add(b,16,2,12,24)
  elif ch in V:add(ch,8,3,12,22) if ch not in "ㅗㅛㅜㅠㅡ" else add(ch,1,8,26,12)
  else:add(ch,3,4,22,20)
 elif ch!=" ":
  n=ord(ch)-44032;l,v,t=L[n//588],V[(n//28)%21],T[n%28]
  bottom=t!=" ";H=17 if bottom else 28
  if bottom:add(t,1,19,26,9)
  if v in "ㅗㅛㅜㅠㅡ":
   h=H-(8 if bottom else 11)
   add(l,2,0,24,h);add(v,0,h+2,28,H-h-2)
  else:
   a,b=mixed.get(v,("",v))
   w=12 if b in "ㅐㅒㅔㅖ" else 4 if b=="ㅣ" else 9
   x=28-w
   if a:
    h=H-(8 if bottom else 11)
    add(l,0,0,x-2,h);add(a,0,h+2,x-1,H-h-2)
   else:add(l,0,1,x-2,H-2)
   add(b,x,0,w,H)
 pen=TTGlyphPen(None)
 # Merge equal runs vertically to remove internal grid seams.
 active={}
 for y,r in enumerate(rows+[0]):
  spans=set()
  x=0
  while r:
   if r&1:
    start=x
    while r&1:r>>=1;x+=1
    spans.add((start,x))
   else:r>>=1;x+=1
  for span in sorted(set(active)-spans):
   a,b=span;top=(25-active.pop(span))*32;bottom=(25-y)*32
   left,right=(a+2)*32,(b+2)*32
   pen.moveTo((left,top));pen.lineTo((right,top));pen.lineTo((right,bottom));pen.lineTo((left,bottom));pen.closePath()
  for span in spans:active.setdefault(span,y)
 return pen.glyph()
chars=sorted(set(L+T+V+''.join(latin)+''.join(chr(i) for i in range(44032,55204))))
cmap={ord(c):'uni%04X'%ord(c) for c in chars}
g={'.notdef':glyph(' ')}
for c in chars:g[cmap[ord(c)]]=glyph(c)
assert len({tuple(g[cmap[i]].coordinates) for i in range(44032,55204)})==11172
Path("assets/font").mkdir(exist_ok=True,parents=True)
fb=FontBuilder(1024,isTTF=True);fb.setupGlyphOrder(list(g));fb.setupCharacterMap(cmap);fb.setupGlyf(g)
fb.setupHorizontalMetrics({k:(448 if k=='uni0020' else 768 if k.startswith('uni00') else 1024,getattr(v,'xMin',0)) for k,v in g.items()})
fb.setupHorizontalHeader(ascent=864,descent=-160)
fb.setupNameTable(dict(familyName="Proto Pond Bold",styleName="Regular",uniqueFontIdentifier="ProtoPondBold-1.000",fullName="Proto Pond Bold",psName="ProtoPondBold-Regular",version="Version 1.000"))
fb.setupOS2(usWeightClass=700,sTypoAscender=864,sTypoDescender=-160,usWinAscent=864,usWinDescent=160,fsType=0)
fb.setupPost()
p='assets/font/ProtoPondBold';fb.save(p+'.ttf');f=TTFont(p+'.ttf');f.flavor='woff';f.save(p+'.woff')
