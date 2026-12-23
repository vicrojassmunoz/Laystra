import re
from PIL import Image,ImageDraw
P={
'final':"M150 0 C200 0 235 10 232 47 C227 120 199 192 199 292 C199 350 205 398 211 436 C214 453 221 460 238 459 C334 455 430 436 503 396 C570 360 620 324 655 305 C688 288 714 300 714 329 C714 353 697 368 668 388 C597 438 528 484 427 523 C332 560 250 621 158 621 C100 621 66 590 56 530 C44 460 0 330 0 205 C0 150 14 100 36 58 C56 18 100 0 150 0 Z",
'calco':"M155 0 C195 0 229 14 229 44 C229 100 194 190 194 290 C194 350 203 400 208 440 C211 458 218 467 238 467 C330 467 430 450 500 410 C570 370 625 328 660 312 C690 298 712 308 710 330 C708 352 690 366 662 384 C590 432 520 480 420 515 C330 546 250 620 160 620 C100 620 64 590 54 530 C46 470 20 420 14 340 C8 290 0 260 0 205 C0 150 14 100 36 58 C56 18 105 0 155 0 Z",
'afinada':"M150 0 C202 0 238 10 235 48 C229 122 203 192 203 292 C203 350 208 396 214 430 C217 447 224 452 240 451 C340 446 430 424 505 384 C568 350 612 318 650 298 C686 280 718 296 718 328 C718 354 700 372 672 392 C600 444 530 492 430 532 C332 570 252 622 158 622 C100 622 66 590 56 530 C44 460 0 330 0 205 C0 150 14 100 36 58 C56 18 100 0 150 0 Z",
'recia':"M95 0 C150 0 170 40 185 100 C205 180 206 230 207 290 C208 330 208 350 214 370 C220 388 232 388 250 380 C300 358 345 308 410 308 C455 308 482 330 482 358 C482 395 440 420 390 465 C320 530 270 620 185 620 C120 620 96 570 90 500 C86 420 60 300 50 240 C36 170 0 130 0 70 C0 25 40 0 95 0 Z"}
def pts(d,n=40):
    v=list(map(float,re.findall(r'-?[\d.]+',d)));p=(v[0],v[1]);o=[p]
    for i in range(2,len(v),6):
        a,b,c=(v[i],v[i+1]),(v[i+2],v[i+3]),(v[i+4],v[i+5])
        o+=[tuple((1-t)**3*p[k]+3*(1-t)**2*t*a[k]+3*(1-t)*t*t*b[k]+t**3*c[k] for k in(0,1)) for t in(j/n for j in range(1,n+1))];p=c
    return o
def place(name,size,h,dx=0,dy=0):
    """letra con altura h (fracción), centrada a medias entre su caja y su masa"""
    q=pts(P[name]);x0,x1=min(p[0] for p in q),max(p[0] for p in q);y0,y1=min(p[1] for p in q),max(p[1] for p in q)
    A=cx=cy=0
    for (a,b),(c,d) in zip(q,q[1:]+q[:1]):
        k=a*d-c*b;A+=k;cx+=(a+c)*k;cy+=(b+d)*k
    cx/=3*A;cy/=3*A;mx=((x0+x1)/2*6+cx)/7;my=((y0+y1)/2*2+cy)/3;s=h*size/(y1-y0)
    return [((x-mx)*s+size*(.5+dx),(y-my)*s+size*(.5+dy)) for x,y in q]
def icon(name,h,fg,bg,size=1024,K=4,extra=None):
    im=Image.new('RGB',(size*K,)*2,bg);d=ImageDraw.Draw(im)
    if extra:extra(d,size*K)
    d.polygon(place(name,size*K,h),fill=fg);return im.resize((size,size),Image.LANCZOS)
G,I,V=(0xC9,0x97,0x3F),(0x11,0x0E,0x09),(0xF6,0xE8,0xCC)
def mask(s):
    m=Image.new('L',(s*4,)*2,0);ImageDraw.Draw(m).rounded_rectangle((0,0,s*4-1,s*4-1),int(s*.895),fill=255);return m.resize((s,s),Image.LANCZOS)
