# El atleta de Análisis: la silueta de las halteras cortada por músculos, y su pesa suelta.
# Cada pieza es una máscara blanca con el mismo lienzo: la app las apila y les da color.
import os,sys
from PIL import Image,ImageChops,ImageDraw,ImageFilter
AQUI=os.path.dirname(os.path.abspath(__file__))
OUT=sys.argv[1]
CAJA=(10,30,1306,1008)
CORTE=7 # grosor de los cortes que no coinciden con una incisión del pintor
a=Image.open(f'{AQUI}/siluetas/halteras2.png').getchannel('A')
# En orden: cada pieza se queda con lo que no tenga ya otra.
PIEZAS={
 'pesas':[[(1096,512),(1135,512),(1150,498),(1200,500),(1232,505),(1320,505),(1320,640),(1080,640)],
          [(800,690),(822,735),(890,812),(918,872),(938,772),(1000,790),(1000,920),(760,920),(760,730)]],
 'hombros':[[(724,166),(700,158),(672,158),(645,170),(624,192),(610,220),(604,252),(628,268),(650,300),(655,334),(675,344),(705,349),(735,343),(735,200)]],
 'espalda':[[(300,310),(333,288),(345,255),(364,225),(388,202),(415,185),(535,232),(598,250),(612,215),(735,200),(724,90),(480,90),(380,150),(300,280)]],
 'pecho':[[(535,232),(598,245),(640,265),(665,335),(648,345),(578,345)],[(733,226),(742,226),(815,240),(835,300),(806,334),(733,298)]],
 'core':[[(415,185),(535,232),(578,345),(456,352),(412,386),(345,345),(325,305),(300,250)]],
 'triceps':[[(640,336),(694,341),(712,410),(722,478),(690,492),(660,420)],[(733,298),(806,334),(860,372),(905,412),(885,440),(760,345),(733,345)]],
 'biceps':[[(694,341),(740,345),(775,480),(722,478),(712,410)],[(806,334),(835,300),(822,262),(925,384),(905,412),(860,372)]],
 'piernas':[[(230,310),(330,300),(345,345),(412,386),(456,352),(470,380),(660,690),(560,870),(500,1010),(400,1010),(400,800),(85,905),(60,860),(120,770),(190,690),(230,690)]],
}
libre=a.copy()
def guarda(nombre,m):
    im=Image.new('LA',m.size,(255,0));im.putalpha(m)
    im=im.crop(CAJA);im.resize((im.width*3//4,im.height*3//4),Image.LANCZOS).save(f'{OUT}/atleta-{nombre}.png',optimize=True)
for nombre,polis in PIEZAS.items():
    p=Image.new('L',a.size,0);d=ImageDraw.Draw(p)
    for q in polis:d.polygon(q,fill=255)
    guarda(nombre,ImageChops.multiply(libre,p))
    for q in polis:d.line(q+[q[0]],fill=255,width=CORTE)
    libre=ImageChops.multiply(libre,ImageChops.invert(p))
guarda('cuerpo',libre) # cabeza, antebrazos, manos y pie
# La pesa de delante, suelta: su contorno, completado donde lo tapan los dedos, y el
# hueco del agarre, alisado.
def envolvente(ps):
    ps=sorted(set(ps));giro=lambda o,p,q:(p[0]-o[0])*(q[1]-o[1])-(p[1]-o[1])*(q[0]-o[0])
    def media(ps):
        r=[]
        for q in ps:
            while len(r)>1 and giro(r[-2],r[-1],q)<=0:r.pop()
            r.append(q)
        return r[:-1]
    return media(ps)+media(ps[::-1])
F=4 # se dibuja a 4x y se reduce
x0,y0,x1,y1=1090,500,1312,634
piedra=a.crop((x0,y0,x1,y1));px=piedra.load()
borde=[(x,y) for x in range(piedra.width) for y in range(piedra.height) if px[x,y]>128 and (y>38 or 52<x<140) and y>6]
g=Image.new('L',(piedra.width*F,piedra.height*F),0);d=ImageDraw.Draw(g)
d.polygon([(x*F,y*F) for x,y in envolvente(borde)],fill=255)
hueco=[(44,36),(52,27),(62,30),(78,33),(104,33),(126,28),(138,28),(143,36),(138,48),(124,58),(104,65),(80,67),(60,63),(48,52)]
d.polygon([(x*F,y*F) for x,y in hueco],fill=0)
g=g.filter(ImageFilter.GaussianBlur(9)).point(lambda v:255 if v>127 else 0)
g=g.crop(g.getbbox());g=g.resize((300,round(300*g.height/g.width)),Image.LANCZOS)
im=Image.new('LA',g.size,(255,0));im.putalpha(g);im.save(f'{OUT}/haltera.png',optimize=True);print('haltera',g.size)
