# Las piezas con las que se componen Historial y Progreso: laurel, escudo y cenefas.
# Máscaras blancas que la app tiñe. El número es la escala desde la silueta, a 3x.
import os,sys
from PIL import Image
AQUI=os.path.dirname(os.path.abspath(__file__))
for nombre,escala,espejo in (
    ('hoja-arriba',.54,True),('hoja-abajo',.54,True),('baya',.54,True), # la rama crece hacia la derecha
    ('palmeta',.19,False),('greca',.36,False),('rayo',.28,False),
    ('escudo-campo',.5,False),('escudo-aro',.5,False)):
    im=Image.open(f'{AQUI}/siluetas/{nombre}.png').getchannel('A')
    if espejo:im=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    im=im.resize((round(im.width*escala),round(im.height*escala)),Image.LANCZOS)
    o=Image.new('LA',im.size,(255,0));o.putalpha(im);o.save(f'{sys.argv[1]}/{nombre}.png',optimize=True);print(nombre,im.size)
