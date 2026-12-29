# Los medallones de músculo del buscador de Progreso: un detalle del atleta (atleta.py) con
# su músculo encendido. Cardio, que no está en el cuerpo, es el corredor (corredor.py).
# Lee las piezas de la misma carpeta donde escribe.
import sys
from PIL import Image,ImageDraw
OUT=sys.argv[1]
ORO,TINTA,MARFIL,BRONCE='#C9973F','#110E09','#F6E8CC','#7A381C'
LADO,MARCO,X=216,7,4 # 72 pt a 3x; se dibuja a 4x y se reduce
# Centro y lado del recorte, en el lienzo del atleta.
RECORTES={'pecho':(512,190,330),'espalda':(392,150,390),'hombros':(497,160,290),'biceps':(610,262,330),
          'triceps':(570,282,330),'piernas':(255,470,590),'core':(335,195,340)}
PARTES=['cuerpo','pesas',*RECORTES]
def mascara(nombre):return Image.open(f'{OUT}/{nombre}.png').convert('LA').getchannel('A')
def octogono(margen):
    n=LADO*X;m=Image.new('L',(n,n),0);a,b=margen*X,n-1-margen*X;c=(b-a)*.2929
    ImageDraw.Draw(m).polygon([(a+c,a),(b-c,a),(b,a+c),(b,b-c),(b-c,b),(a+c,b),(a,b-c),(a,a+c)],fill=255)
    return m
def medallon(nombre,capas,fondo):
    n=LADO*X;dentro=Image.new('RGB',(n,n),fondo)
    for m,color in capas:dentro.paste(color,(0,0),m)
    im=Image.new('RGB',(n,n),ORO);im.paste(dentro,(0,0),octogono(MARCO));im.putalpha(octogono(0))
    im.resize((LADO,LADO),Image.LANCZOS).save(f'{OUT}/musculo-{nombre}.png',optimize=True)
def recorte(m,cx,cy,l):
    return m.crop((cx-l//2,cy-l//2,cx-l//2+l,cy-l//2+l)).resize((LADO*X,LADO*X),Image.LANCZOS)
atleta={p:mascara(f'atleta-{p}') for p in PARTES}
for musculo,caja in RECORTES.items():
    for sufijo,fondo,cuerpo,encendido in (('',TINTA,BRONCE,ORO),('-elegido',ORO,TINTA,MARFIL)):
        medallon(musculo+sufijo,[(recorte(m,*caja),encendido if p==musculo else cuerpo) for p,m in atleta.items()],fondo)
c=mascara('corredor');l=round(c.height*1.35)
for sufijo,fondo,figura in (('',TINTA,ORO),('-elegido',ORO,TINTA)):
    medallon('cardio'+sufijo,[(recorte(c,c.width//2,c.height//2,l),figura)],fondo)
