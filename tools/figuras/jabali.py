# Heracles con el jabalí al hombro, para Progreso. Va en tinta y bronce sobre dorado.
import os,sys
from PIL import Image
AQUI=os.path.dirname(os.path.abspath(__file__))
im=Image.open(f'{AQUI}/siluetas/heracles-jabali.png')
im=im.resize((640,round(640*im.height/im.width)),Image.LANCZOS)
im.quantize(64,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(f'{sys.argv[1]}/heracles-jabali.png',optimize=True)
print(im.size)
