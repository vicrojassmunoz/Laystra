# Los pasos: la bota alada de Hermes, en contorno y con su interior aparte, como el ánfora.
import os,sys
from PIL import Image,ImageChops,ImageDraw,ImageFilter
AQUI=os.path.dirname(os.path.abspath(__file__))
ANCHO=420;TRAZO=11;AIRE=7;M=40
a=Image.open(f'{AQUI}/siluetas/bota.png').getchannel('A')
a=a.resize((ANCHO,round(a.height*ANCHO/a.width)),Image.LANCZOS)
piel=Image.new('L',(a.width+2*M,a.height+2*M),0);piel.paste(a,(M,M))
# La silueta entera, sin plumas ni motas: se cierran las incisiones y se rellena lo de dentro.
C=17
lleno=piel.filter(ImageFilter.MaxFilter(C)).filter(ImageFilter.MinFilter(C)).point(lambda v:255 if v>127 else 0)
fuera=lleno.copy();ImageDraw.floodfill(fuera,(0,0),128)
lleno=fuera.point(lambda v:0 if v==128 else 255).filter(ImageFilter.GaussianBlur(4)).point(lambda v:255 if v>127 else 0)
dentro=lleno.filter(ImageFilter.MinFilter(TRAZO))
contorno=ImageChops.subtract(lleno,dentro)
# Las plumas y la correa van en el contorno, para que vacía también se lea; las motas, no.
lineas=ImageChops.multiply(ImageChops.invert(piel),dentro).point(lambda v:255 if v>127 else 0)
for y in range(lineas.height):
    for x in range(lineas.width):
        if lineas.getpixel((x,y))==255:
            antes=lineas.copy();ImageDraw.floodfill(lineas,(x,y),128)
            if ImageChops.difference(antes,lineas).histogram()[127]<260:ImageDraw.floodfill(lineas,(x,y),0)
lineas=lineas.point(lambda v:255 if v==128 else 0)
contorno=ImageChops.lighter(contorno,lineas)
interior=ImageChops.multiply(piel,dentro.filter(ImageFilter.MinFilter(AIRE)))
# En oscuro, contorno y relleno son dorados: sin este aire las plumas se perderían.
interior=ImageChops.multiply(interior,ImageChops.invert(lineas.filter(ImageFilter.MaxFilter(9))))
for n,m in (('contorno',contorno),('interior',interior)):
    m=m.filter(ImageFilter.GaussianBlur(.8));m=m.crop((M-6,M-6,m.width-M+6,m.height-M+6));im=Image.new('LA',m.size,(255,0));im.putalpha(m)
    im.save(f'{sys.argv[1]}/bota-{n}.png',optimize=True);print(n,m.size,m.point(lambda v:255 if v>127 else 0).getbbox())
