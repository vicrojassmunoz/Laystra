# Medallones y escenas de Aquiles, Áyax, Nike y Hermes.
import os;AQUI=os.path.dirname(os.path.abspath(__file__))
import sys
from PIL import Image,ImageDraw
OUT=sys.argv[1]
AU,NE,AR=(201,151,63),(17,14,9),(233,220,191)
L=lambda n:Image.open(f'{AQUI}/siluetas/{n}.png').getchannel('A')
def put(im,n,w,x,y,c):
    a=L(n);a=a.resize((round(w),round(a.height*w/a.width)),Image.LANCZOS);im.paste(c,(round(x),round(y)),a)
def octo(s):
    k=s*.293;return [(k,0),(s-k,0),(s,k),(s,s-k),(s-k,s),(k,s),(0,s-k),(0,k)]
def mask(s,inset,q=4):
    m=Image.new('L',(s*q,s*q));t=(s-2*inset)*q;ImageDraw.Draw(m).polygon([(x+inset*q,y+inset*q) for x,y in octo(t)],fill=255);return m.resize((s,s),Image.LANCZOS)
MED={'aquiles':(AU,1.6,.585,.41),'ayax':(AU,1.55,.31,.52),'nike':(NE,1.62,.52,.17),'hermes':(NE,1.75,.50,.14)}
ESC={'aquiles':(1190,-40,40),'ayax':(900,270,-215),'nike':(1010,95,36),'hermes':(1010,95,36)}
P=Image.new('RGB',(1640,2*600+240),(120,)*3)
for i,(n,(bg,z,fx,fy)) in enumerate(MED.items()):
    c=NE if bg==AU else AU
    for k,(mode,(ring,gap)) in enumerate({'oscuro':(AU,NE),'claro':(NE,AR)}.items()):
        s=360;e,g=10,8;a=L(n);w=(s-2*(e+g))*z;h=w*a.height/a.width
        art=Image.new('RGB',(s,s),bg);put(art,n,w,s/2-fx*w,s/2-fy*h,c)
        im=Image.new('RGB',(s,s),ring);im.paste(gap,(0,0),mask(s,e));im.paste(art,(0,0),mask(s,e+g));im=im.convert('RGBA');im.putalpha(mask(s,0))
        im.quantize(96,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(f'{OUT}/medallon-{n}-{mode}.png',optimize=True)
        t=im.resize((190,190),Image.LANCZOS);x=i*410+k*200;ImageDraw.Draw(P).rectangle((x,0,x+199,230),fill=gap);P.paste(t,(x+5,5),t);t=im.resize((46,46),Image.LANCZOS);P.paste(t,(x+5,190),t)
    W,x,y=ESC[n];im=Image.new('RGB',(1200,860),bg);put(im,n,W,x,y,c);im.quantize(32,dither=Image.Dither.NONE).save(f'{OUT}/escena-{n}.png',optimize=True);P.paste(im.resize((810,580)),(i%2*820,240+i//2*600))
