# La letra: arranque, avatar sin foto y marca.svg.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import letra,math;from letra import *
A=sys.argv[1];b=letra.pts;c,s=math.cos(math.radians(9)),math.sin(math.radians(9))
letra.pts=lambda d,n=60:[(x*c-y*s,x*s+y*c) for x,y in b(d,n)]
def capa(h,size,col):  # letra sobre transparente
    m=Image.new('L',(size*4,)*2,0);ImageDraw.Draw(m).polygon(place('final',size*4,h),fill=255);o=Image.new('RGBA',(size,)*2,col+(0,));o.putalpha(m.resize((size,)*2,Image.LANCZOS));return o
capa(.56,1024,G).save(f'{A}/splash-icon.png',optimize=True)
capa(.74,240,(0,0,0)).save(f'{A}/figuras/letra.png',optimize=True)
open(f'{A}/marca.svg','w',encoding='utf8',newline='\n').write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <!-- Lambda ática de ΑΘΛΟΝ, ánfora panatenaica Met 14.130.12. Origen en figuras/CREDITOS.md -->
  <rect width="1024" height="1024" fill="#110E09"/>
  <path fill="#C9973F" transform="translate(TX TY) scale(SC) rotate(9)" d="{P['final']}"/>
</svg>
''')
q=letra.pts(P['final']);r=place('final',1024,.55);k=(r[50][0]-r[0][0])/(q[50][0]-q[0][0]);t=open(f'{A}/marca.svg',encoding='utf8').read()
t=t.replace('TX',f'{r[0][0]-q[0][0]*k:.1f}').replace('TY',f'{r[0][1]-q[0][1]*k:.1f}').replace('SC',f'{k:.4f}');open(f'{A}/marca.svg','w',encoding='utf8',newline='\n').write(t)
