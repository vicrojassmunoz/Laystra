# Día vacío: el cero de los papiros griegos.
import sys
from PIL import Image,ImageDraw
OUT=sys.argv[1]
AU,NE,AR=(201,151,63),(17,14,9),(233,220,191)
def octo(s):
    k=s*.293;return [(k,0),(s-k,0),(s,k),(s,s-k),(s-k,s),(k,s),(0,s-k),(0,k)]
def mask(s,ins,q=4):
    m=Image.new('L',(s*q,s*q));t=(s-2*ins)*q;ImageDraw.Draw(m).polygon([(x+ins*q,y+ins*q) for x,y in octo(t)],fill=255);return m.resize((s,s),Image.LANCZOS)
def signo(s,q=4):
    # Cero de los papiros: anillo pequeño con una barra larga encima
    m=Image.new('L',(s*q,s*q));d=ImageDraw.Draw(m);u=s*q/360
    def anillo(x,y,r,w):d.ellipse([(x-r)*u,(y-r)*u,(x+r)*u,(y+r)*u],fill=255);d.ellipse([(x-r+w)*u,(y-r+w)*u,(x+r-w)*u,(y+r-w)*u],fill=0)
    # trazo de pincel: algo más ancho en los extremos
    d.polygon([(88*u,112*u),(180*u,120*u),(272*u,112*u),(272*u,146*u),(180*u,142*u),(88*u,146*u)],fill=255)
    anillo(180,215,52,24)
    return m.resize((s,s),Image.LANCZOS)
for mode,ring,gap,bg,c in(('claro',NE,AR,NE,AU),('oscuro',AU,NE,NE,AU)):
    s=360;im=Image.new('RGB',(s,s),ring);im.paste(gap,(0,0),mask(s,10));im.paste(bg,(0,0),mask(s,18));im.paste(c,(0,0),signo(s))
    im=im.convert('RGBA');im.putalpha(mask(s,0));im.quantize(64,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(f'{OUT}/medallon-vacio-{mode}.png',optimize=True)
