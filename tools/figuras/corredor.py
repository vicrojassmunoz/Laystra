# El corredor de las semanas de Análisis: el primero de la escena de los corredores,
# separado de los demás por las incisiones. Necesita escena-corredores.png en la salida.
import sys
from PIL import Image,ImageChops,ImageDraw
OUT=sys.argv[1]
FORMA=[(30,350),(30,318),(55,265),(95,193),(130,153),(195,133),(210,122),(255,83),(300,74),(342,84),(352,102),(330,130),(326,146),(310,158),(314,167),(368,169),(411,118),(408,82),(425,74),(455,58),(468,75),(440,115),(425,130),(418,147),(393,191),(378,215),(345,213),(300,205),(288,209),(256,250),(231,304),(255,310),(280,315),(291,327),(300,336),(296,343),(307,348),(312,365),(322,403),(328,418),(341,455),(353,507),(360,518),(385,541),(414,577),(443,588),(440,600),(410,587),(392,574),(378,564),(355,563),(346,553),(338,523),(318,480),(305,457),(287,440),(277,410),(276,378),(262,379),(235,397),(205,411),(188,410),(167,460),(137,522),(95,560),(65,590),(88,652),(76,662),(38,590),(48,545),(68,498),(100,494),(103,450),(108,420),(123,385),(120,350),(130,328),(163,298),(163,240),(170,190),(163,183),(140,197),(112,210),(62,298),(64,350)]
g=Image.open(f'{OUT}/escena-corredores.png').convert('L')
tinta=g.point(lambda v:max(0,min(255,round((148-v)*255/134)))) # del dorado (h. 158) a la tinta (14)
p=Image.new('L',g.size,0);ImageDraw.Draw(p).polygon(FORMA,fill=255)
m=ImageChops.multiply(tinta,p);m=m.crop(m.point(lambda v:255 if v>127 else 0).getbbox());m=m.resize((round(m.width*.5),round(m.height*.5)),Image.LANCZOS)
im=Image.new('LA',m.size,(255,0));im.putalpha(m);im.save(f'{OUT}/corredor.png',optimize=True);print(m.size)
