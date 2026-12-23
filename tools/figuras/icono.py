# Icono de la app (iOS, Android, web) y casco.svg. Al cambiarlo: build nuevo.
import sys;from casco import *
A=sys.argv[1]
sz=lambda f:Image.open(f'{A}/{f}.png').width
def capa(n,h,c):
    o=Image.new('RGBA',(n,n),c+(0,));o.putalpha(alfa(n,h));return o
icon(1024,.70,NE,HU).save(f'{A}/icon.png',optimize=True)
icon(1024,.70,(255,)*3,(0,)*3).save(f'{A}/icon-tinted.png',optimize=True)
capa(sz('android-icon-foreground'),.44,NE).save(f'{A}/android-icon-foreground.png',optimize=True)
n=sz('android-icon-background');Image.new('RGB',(n,n),HU).save(f'{A}/android-icon-background.png',optimize=True)
capa(sz('android-icon-monochrome'),.44,(255,)*3).save(f'{A}/android-icon-monochrome.png',optimize=True)
im=Image.new('RGB',(48,48),HU);im.paste(NE,(0,0),alfa(48,.84,b=False));im.save(f'{A}/favicon.png',optimize=True)
f,k=place(1024,.70);P=lambda q:'M'+' '.join('%.1f,%.1f'%f(*p) for p in q)+'Z'
c=''.join('\n    <circle cx="%.1f" cy="%.1f" r="%.1f"/>'%(*f(x,y),r*k) for x,y,r in beads())
open(f'{A}/casco.svg','w',encoding='utf8',newline='\n').write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <!-- Casco del guerrero, crátera del pintor de Cleofrades (Met 08.258.58). Origen en figuras/CREDITOS.md -->
  <rect width="1024" height="1024" fill="#E9DCBF"/>
  <g fill="#110E09">
    <path d="{P(crest)}"/>
    <path d="{P(dome)}"/>{c}
  </g>
</svg>
''')
