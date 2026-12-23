# Los cuatro cuadros del friso de Home. Necesita escena-atenea.png en la carpeta de salida.
import os;AQUI=os.path.dirname(os.path.abspath(__file__))
import sys
from PIL import Image
OUT=sys.argv[1]
AU,NE=(201,151,63),(17,14,9)
W,H=700,460
def lienzo(bg,cosas,fg):
    im=Image.new('RGB',(W,H),bg)
    for n,w,x,y in cosas:
        a=Image.open(f'{AQUI}/siluetas/{n}.png').getchannel('A');a=a.resize((round(w),round(a.height*w/a.width)),Image.LANCZOS);im.paste(fg,(round(x),round(y)),a)
    return im
T={'rutinas':lienzo(NE,[('casco2',760,-90,30)],AU),'progreso':lienzo(NE,[('halteras2',920,-312,6)],AU)}
# los dos héroes en su sitio original de la vasija
bx=eval(open(f'{AQUI}/siluetas/heroes-posicion.txt').read());(ax0,ay0,ax1,_),(bx0,by0,bx1,_)=bx
x0,x1=min(330+ax0,2300+bx0),max(330+ax1,2300+bx1);k=(W+40)/(x1-x0)
T['historial']=lienzo(AU,[('aquiles',(ax1-ax0)*k,(330+ax0-x0)*k-20,56),('ayax',(bx1-bx0)*k,(2300+bx0-x0)*k-20,56+((150+by0)-(220+ay0))*k)],NE)
e=Image.open(f'{OUT}/escena-atenea.png').convert('RGB')
T['analisis']=e.crop((150,20,1130,664)).resize((W,H),Image.LANCZOS)
for n,m in T.items():m.quantize(32,dither=0).save(f'{OUT}/friso-{n}.png',optimize=True)
