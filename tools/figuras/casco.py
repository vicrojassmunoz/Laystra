# Trazado del casco del icono. Lo usa icono.py.
import math
from PIL import Image,ImageDraw
NE,HU,AU=(17,14,9),(233,220,191),(201,151,63)
# Puntos sobre el calco; "c" = esquina. Catmull-Rom entre esquinas.
CREST=[(211,241,'c'),(280,180),(370,132),(480,109),(580,125),(655,185),(694,280),(686,390),(640,500),(592,600),(556,680),(524,776,'c'),(452,752,'c'),(484,676),(516,596),(527,535),(508,494,'c'),(540,440),(551,375),(535,315),(495,268),(440,246),(385,250),(330,278),(276,332,'c')]
DOME=[(466,618,'c'),(441,580),(437,540),(450,504,'c'),(483,496),(512,455),(524,395),(512,340),(474,298),(420,280),(355,288),(300,322),(262,375),(234,440),(214,515),(200,604,'c'),(236,604,'c'),(246,528,'c'),(290,500),(346,516,'c'),(318,546),(272,554,'c'),(256,610),(256,670),(274,738,'c'),(326,704),(360,655),(380,598,'c'),(424,602)]
def cr(P,n=24):
    P=[(*p[:2],len(p)>2 and p[2]=='c') for p in P];N=len(P);o=[]
    for i in range(N):
        a,b,c,d=P[i-1],P[i],P[(i+1)%N],P[(i+2)%N]
        t1=((c[0]-b[0]),(c[1]-b[1])) if b[2] else ((c[0]-a[0])/2,(c[1]-a[1])/2)
        t2=((c[0]-b[0]),(c[1]-b[1])) if c[2] else ((d[0]-b[0])/2,(d[1]-b[1])/2)
        if b[2] and not c[2]:t1=(2*(c[0]-b[0])-t2[0],2*(c[1]-b[1])-t2[1]);t1=(t1[0]*.75,t1[1]*.75)
        if c[2] and not b[2]:t2=(2*(c[0]-b[0])-t1[0],2*(c[1]-b[1])-t1[1]);t2=(t2[0]*.75,t2[1]*.75)
        for k in range(n):
            t=k/n;h=(2*t**3-3*t*t+1,t**3-2*t*t+t,-2*t**3+3*t*t,t**3-t*t)
            o.append(tuple(h[0]*b[j]+h[1]*t1[j]+h[2]*c[j]+h[3]*t2[j] for j in(0,1)))
    return o
crest,dome=cr(CREST),cr(DOME)
def beads(n=19,r=8):
    seg=cr(CREST)[16*24:24*24+1];L=[0]
    for a,b in zip(seg,seg[1:]):L.append(L[-1]+math.dist(a,b))
    o=[]
    for i in range(n):
        s=L[-1]*(i+.5)/n;k=min(range(len(L)),key=lambda q:abs(L[q]-s));o.append((*seg[k],r))
    return o
allp=crest+dome;x0,x1=min(p[0] for p in allp),max(p[0] for p in allp);y0,y1=min(p[1] for p in allp),max(p[1] for p in allp)
def place(size,h,dx=0):
    k=size*h/(y1-y0);ox=size/2-(x0+x1)/2*k+dx*size;oy=size/2-(y0+y1)/2*k
    return lambda x,y:(x*k+ox,y*k+oy),k
def alfa(size,h,dx=0,q=4,b=True):
    f,k=place(size*q,h,dx);m=Image.new('L',(size*q,)*2,0);d=ImageDraw.Draw(m)
    for P in(crest,dome):d.polygon([f(*p) for p in P],fill=255)
    if b:
        for x,y,r in beads():X,Y=f(x,y);d.ellipse([X-r*k,Y-r*k,X+r*k,Y+r*k],fill=255)
    return m.resize((size,size),Image.LANCZOS)
def icon(size,h,fg,bg,dx=0):
    im=Image.new('RGB',(size,size),bg);im.paste(fg,(0,0),alfa(size,h,dx));return im
def esq(s,r=.2237):
    k=Image.new('L',(s*4,s*4));ImageDraw.Draw(k).rounded_rectangle((0,0,s*4-1,s*4-1),s*4*r,fill=255);return k.resize((s,s),Image.LANCZOS)
