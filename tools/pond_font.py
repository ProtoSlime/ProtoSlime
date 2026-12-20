"""Original Proto Pond Hangul geometry. Run from the project root with fontTools installed."""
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
 t=3 if h>=11 and w>=9 else 2
 u=3 if w>=9 and h>=8 else 2
 m=(w-u)//2
 def bar(y,k=t):box(0,y,w,k)
 def stem(x):box(x,0,u,h)
 if c in pairs:
  for n,ch in enumerate(pairs[c]):
   for j,b in enumerate(component(ch,(w-1)//2,h)):rows[j]|=b<<(n*((w+2)//2))
 elif c in "ㄱㄴㄷㅁㅋㅌㄹㅂㅍ":
  if c in "ㄹㅌㅂ" and h<8:t=1
  if c!="ㄴ" and c!="ㅂ":bar(0)
  if c not in "ㄱㅋ":bar(h-t)
  if c in "ㄷㄴㅁㅂㅌ":stem(0)
  if c in "ㄱㅋㅁㅂ":stem(w-u)
  if c in "ㅋㅌㅂㄹ":bar((h-t)//2)
  if c=="ㄹ":
   box(w-u,0,u,(h+t)//2);box(0,(h-t)//2,u,h)
  if c=="ㅍ":
   gap=max(1,w//5)
   for x in [gap,w-gap-u]:stem(x)
 elif c in "ㅇㅎ":
  y0=0
  if c=="ㅎ":
   a=max(1,min(t,h//5));box(w//4,0,w-w//4*2,a);bar(a,a);y0=2*a+int(h>=8)
  k=max(1,min(t,(h-y0-1)//2));r=min(2,(h-y0)//3,w//4)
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
   d=round(m*q);k=min(w, u+int(w>7))
   left=m-d;k=max(k,last-left+2);k=min(w-left,k);last=left
   box(left,j,k,1);box(w-left-k,j,k,1)
 elif c in "ㅗㅛㅜㅠㅡ":
  t=max(2,min(3,h//2))
  bar(h-t if c in "ㅗㅛ" else 0,t)
  if c in "ㅛㅠ":stem(w//3-u//2);stem(w-w//3-(u+1)//2)
  if c in "ㅗㅜ":stem(m)
 elif c in V:
  right=c in "ㅏㅑㅐㅒ";double=c in "ㅐㅒㅔㅖ"
  u=3 if w>=7 else 2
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
 rows=[0]*21
 def add(c,x,y,w,h):
  for i,r in enumerate(component(c,w,h)):rows[y+i]|=r<<x
 if ch in latin:
  for i,n in enumerate(bytes.fromhex(latin[ch])):
   for j in range(5):
    if n&(16>>j):
     for k in range(3):rows[i*3+k]|=7<<(3*j)
 elif ch in L+T+V:
  if ch in mixed:
   a,b=mixed[ch];add(a,0,9,11,7);add(b,13,1,8,19)
  elif ch in V:add(ch,6,2,9,17) if ch not in "ㅗㅛㅜㅠㅡ" else add(ch,1,6,19,9)
  else:add(ch,2,3,17,15)
 elif ch!=" ":
  n=ord(ch)-44032;l,v,t=L[n//588],V[(n//28)%21],T[n%28]
  bottom=t!=" ";H=13 if bottom else 21
  if bottom:add(t,1,14,19,7)
  if v in "ㅗㅛㅜㅠㅡ":
   h=H-(6 if bottom else 8)
   add(l,2,0,17,h);add(v,0,h+1,21,H-h-1)
  else:
   a,b=mixed.get(v,("",v))
   w=9 if b in "ㅐㅒㅔㅖ" else 3 if b=="ㅣ" else 7
   x=21-w
   if a:
    h=H-(6 if bottom else 8)
    add(l,0,0,x-2,h);add(a,0,h+1,x-1,H-h-1)
   else:add(l,0,1,x-2,H-2)
   add(b,x,0,w,H)
 pen=TTGlyphPen(None)
 for y,r in enumerate(rows):
  x=0
  while r:
   if r&1:
    a=x
    while r&1:r>>=1;x+=1
    x0,x1=(a+1)*40,(x+1)*40;top=(18-y)*40
    pen.moveTo((x0,top));pen.lineTo((x1,top));pen.lineTo((x1,top-40));pen.lineTo((x0,top-40));pen.closePath()
   else:r>>=1;x+=1
 return pen.glyph()
chars=sorted(set(L+T+V+''.join(latin)+''.join(chr(i) for i in range(44032,55204))))
cmap={ord(c):'uni%04X'%ord(c) for c in chars}
g={'.notdef':glyph(' ')}
for c in chars:g[cmap[ord(c)]]=glyph(c)
fb=FontBuilder(960,isTTF=True);fb.setupGlyphOrder(list(g));fb.setupCharacterMap(cmap);fb.setupGlyf(g)
fb.setupHorizontalMetrics({k:(400 if k=='uni0020' else 720 if k.startswith('uni00') else 960,getattr(v,'xMin',0)) for k,v in g.items()})
fb.setupHorizontalHeader(ascent=800,descent=-160)
fb.setupNameTable(dict(familyName="Proto Pond",styleName="Regular",uniqueFontIdentifier="ProtoPond-1.001",fullName="Proto Pond",psName="ProtoPond-Regular",version="Version 1.001"))
fb.setupOS2(sTypoAscender=800,sTypoDescender=-160,usWinAscent=800,usWinDescent=160,fsType=0)
fb.setupPost()
p='assets/font/ProtoPond';fb.save(p+'.ttf');f=TTFont(p+'.ttf');f.flavor='woff';f.save(p+'.woff')
