# El medallón de los días sin entreno: Heracles recostado en el banquete.
import os,sys
from PIL import Image,ImageDraw
AQUI=os.path.dirname(os.path.abspath(__file__))
OUT=sys.argv[1]
# En bronce, como lo no entrenado en Análisis: los días de entreno son los que brillan.
AU,NE,AR,BR=(201,151,63),(17,14,9),(233,220,191),(122,56,28)
def octo(s):
    k=s*.293;return [(k,0),(s-k,0),(s,k),(s,s-k),(s-k,s),(k,s),(0,s-k),(0,k)]
def mask(s,ins,q=4):
    m=Image.new('L',(s*q,s*q));t=(s-2*ins)*q;ImageDraw.Draw(m).polygon([(x+ins*q,y+ins*q) for x,y in octo(t)],fill=255);return m.resize((s,s),Image.LANCZOS)
a=Image.open(f'{AQUI}/siluetas/heracles-descanso.png').getchannel('A')
s=360;ANCHO=350;X,Y=-14,84 # tumbado de lado a lado; el lecho sigue hasta el marco
a=a.resize((ANCHO,round(a.height*ANCHO/a.width)),Image.LANCZOS)
for mode,ring,gap in(('claro',NE,AR),('oscuro',AU,NE)):
    art=Image.new('RGB',(s,s),NE);art.paste(BR,(X,Y),a)
    im=Image.new('RGB',(s,s),ring);im.paste(gap,(0,0),mask(s,10));im.paste(art,(0,0),mask(s,18))
    im=im.convert('RGBA');im.putalpha(mask(s,0));im.quantize(64,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(f'{OUT}/medallon-descanso-{mode}.png',optimize=True)
