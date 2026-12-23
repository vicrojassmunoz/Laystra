# Las semanas de Análisis: el ánfora panatenaica, en contorno y con su interior aparte
# para llenarlo hasta el nivel que toque. Máscaras blancas: la app les da color.
import os,sys
from PIL import Image,ImageChops,ImageFilter
AQUI=os.path.dirname(os.path.abspath(__file__))
OUT=sys.argv[1]
ALTO=480;TRAZO=13;AIRE=11;ASA=41
def crece(m,n):return m.filter(ImageFilter.MaxFilter(n))
def mengua(m,n):return m.filter(ImageFilter.MinFilter(n))
a=Image.open(f'{AQUI}/siluetas/anfora.png').getchannel('A')
a=a.resize((round(a.width*ALTO/a.height),ALTO),Image.LANCZOS)
lienzo=Image.new('L',(a.width+8,a.height+8),0);lienzo.paste(a,(4,4))
dentro=mengua(lienzo,TRAZO)
contorno=ImageChops.subtract(lienzo,dentro)
# El interior no entra en las asas: abrir la forma borra lo más fino que ASA.
cuerpo=crece(mengua(dentro,ASA),ASA)
interior=mengua(ImageChops.darker(dentro,cuerpo),AIRE)
for n,m in (('contorno',contorno),('interior',interior)):
    m=m.filter(ImageFilter.GaussianBlur(1))
    im=Image.new('LA',m.size,(255,0));im.putalpha(m);im.save(f'{OUT}/anfora-{n}.png',optimize=True)
    print(n,m.size,m.point(lambda v:255 if v>127 else 0).getbbox())
