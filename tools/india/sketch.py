import math,random
R=random.Random(7)
class Sk:
    def __init__(s,w,h): s.w,s.h=w,h; s.o=[]
    def path(s,pts,w=1.5,j=.7,passes=2,op=1,fill=None,close=False):
        for k in range(passes):
            q=[]; a,b=R.random()*9,R.random()*9
            for i,(x,y) in enumerate(pts): q.append((x+j*(math.sin(i*.9+a)*.6+R.uniform(-.5,.5)),y+j*(math.cos(i*.8+b)*.6+R.uniform(-.5,.5))))
            d='M%.1f %.1f'%q[0]
            if len(q)==2: d+='L%.1f %.1f'%q[1]
            else:
                for i in range(1,len(q)-1): d+='Q%.1f %.1f %.1f %.1f'%(*q[i],(q[i][0]+q[i+1][0])/2,(q[i][1]+q[i+1][1])/2)
                d+='L%.1f %.1f'%q[-1]
            if close: d+='z'
            s.o.append('<path d="%s"%s stroke-width="%.1f"%s/>'%(d,' style="fill:%s"'%fill if fill and k==0 else '',w if k==0 else w*.6,'' if op*(1 if k==0 else .6)==1 else ' opacity="%.2f"'%(op*(1 if k==0 else .6))))
    def line(s,x1,y1,x2,y2,n=5,**k):
        s.path([(x1+(x2-x1)*i/n,y1+(y2-y1)*i/n) for i in range(n+1)],**k)
    def ell(s,x,y,rx,ry,a0=0,a1=370,n=16,**k):
        s.path([(x+rx*math.cos(math.radians(a0+(a1-a0)*i/n)),y+ry*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)],**k)
    def bez(s,p,n=10,**k):     # chain of cubic points
        out=[]
        for q in range(0,len(p)-1,3):
            a,b,c,d=p[q:q+4]
            for i in range(n+1):
                t=i/n;u=1-t; out.append(tuple(u**3*a[z]+3*u*u*t*b[z]+3*u*t*t*c[z]+t**3*d[z] for z in(0,1)))
        s.path(out,**k)
    def hatch(s,test,x0,y0,x1,y1,gap=4,ang=60,w=.8,op=.7,j=.6):
        ca,sa=math.cos(math.radians(ang)),math.sin(math.radians(ang)); L=math.hypot(x1-x0,y1-y0); cx,cy=(x0+x1)/2,(y0+y1)/2; d=''
        k=-L/2
        while k<L/2:
            run=None; t=-L/2
            while t<=L/2:
                x,y=cx+t*ca-k*sa,cy+t*sa+k*ca; ok=x0<=x<=x1 and y0<=y<=y1 and test(x,y)
                if ok and run is None: run=(x,y)
                if not ok and run:
                    if math.hypot(x-run[0],y-run[1])>3: d+='M%.1f %.1fL%.1f %.1f'%(run[0]+R.uniform(-j,j),run[1]+R.uniform(-j,j),x+R.uniform(-j,j),y+R.uniform(-j,j))
                    run=None
                t+=1.5
            k+=gap*R.uniform(.75,1.25)
        if d: s.o.append('<path d="%s" stroke-width="%.1f" opacity="%.2f"/>'%(d,w,op))
    def text(s,x,y,t,sz=15,rot=0): s.o.append('<text x="%d" y="%d" font-size="%d" transform="rotate(%d %d %d)">%s</text>'%(x,y,sz,rot,x,y,t))
    def svg(s): return '<svg viewBox="0 0 %d %d" aria-hidden="true">%s</svg>'%(s.w,s.h,''.join(s.o))

def tree():
    s=Sk(320,230); blobs=[(160,52,58,36),(98,72,48,30),(222,72,48,30),(58,102,40,24),(262,102,40,24),(128,98,42,24),(192,98,42,24)]
    inside=lambda x,y:any(((x-a)/c)**2+((y-b)/d)**2<1 for a,b,c,d in blobs)
    # leafy outline: little scallops where the clusters meet the sky
    for a,b,c,d in blobs:
        n=int(c/2.6); run=[]
        for i in range(n*6+1):
            t=2*math.pi*i/(n*6); r=1+.075*abs(math.sin(i*math.pi/6)); x,y=a+c*r*math.cos(t),b+d*r*math.sin(t)
            hid=any(((x-e)/g)**2+((y-f)/h)**2<.93 for e,f,g,h in blobs if (e,f)!=(a,b))
            if not hid: run.append((x,y))
            if (hid or i==n*6) and run:
                if len(run)>3: s.path(run,w=1.4,j=.8)
                run=[]
    for _ in range(150):       # heart shaped peepal leaves
        x,y=R.uniform(20,300),R.uniform(18,122)
        if not inside(x,y): continue
        q=R.uniform(2.6,4.4); a=R.uniform(-.6,.6)
        P=[(0,-.6),(.6,-1.1),(1.1,-.5),(.7,.4),(0,1.7),(-.7,.4),(-1.1,-.5),(-.6,-1.1),(0,-.6)]
        s.path([(x+q*(u*math.cos(a)-v*math.sin(a)),y+q*(u*math.sin(a)+v*math.cos(a))) for u,v in P],w=.9,j=.3,passes=1,op=.8)
    s.hatch(lambda x,y:inside(x,y) and y>78+12*math.sin(x/24),16,60,304,128,gap=3.4,ang=62,op=.55)
    s.bez([(142,120),(148,140),(146,160),(128,184),(118,192),(104,194),(94,198)],w=1.8); s.bez([(180,120),(172,142),(176,160),(192,182),(202,191),(216,194),(228,198)],w=1.8)
    for x0,x1 in((150,142),(156,154),(163,164),(169,174),(174,186)): s.bez([(x0,122),(x0+2,142),(x1-2,160),(x1,188)],w=.9,passes=1,op=.8)
    s.bez([(144,126),(128,118),(112,116),(92,112)],w=1.5); s.bez([(178,126),(194,118),(210,116),(232,112)],w=1.5)
    s.hatch(lambda x,y:x>163+(y-120)*.12 and x<176+max(0,y-150)*.35,150,122,204,190,gap=2.8,ang=100,op=.7)
    # the Buddha underneath
    s.ell(160,155,5.6,6.6,w=1.5,fill='#efe0bd'); s.ell(160,147.5,2.6,2.4,w=1.2,fill='currentColor')
    s.path([(152,166),(149,172),(150,180),(153,186)],w=1.4); s.path([(168,166),(171,172),(170,180),(167,186)],w=1.4); s.path([(152,166),(156,163),(164,163),(168,166)],w=1.4)
    s.path([(153,165),(160,173),(167,180)],w=1); s.path([(140,190),(146,184),(160,187),(174,184),(180,190),(170,194),(150,194),(140,190)],w=1.5,fill='#efe0bd'); s.ell(160,155,12,13,180,360,w=.8,passes=1)
    s.path([(112,198),(160,196),(208,198)],w=1.4); s.path([(108,208),(160,206),(212,208)],w=1.4); s.line(112,198,108,208,w=1.2); s.line(208,198,212,208,w=1.2)
    for x in range(122,205,13): s.line(x,198,x-1,207,n=2,w=.8,passes=1)
    s.bez([(24,212),(70,205),(90,210),(108,209)],w=1.1); s.bez([(212,209),(240,206),(270,212),(298,209)],w=1.1)
    for x in(40,62,248,274): 
        for d in(-3,0,3): s.line(x+d,210,x+d*1.8,203,n=2,w=.8,passes=1)
    s.text(206,226,'Bodh Gaya',16,-3); return s

def taj():
    s=Sk(320,200)
    def dome(x,y,r,h,w=1.6):   # onion dome sitting on y
        s.bez([(x-r*.86,y),(x-r*1.22,y-h*.34),(x-r*.92,y-h*.62),(x-r*.30,y-h*.84),(x-r*.12,y-h*.92),(x-r*.04,y-h*.97),(x,y-h*1.06)],w=w); s.bez([(x+r*.86,y),(x+r*1.22,y-h*.34),(x+r*.92,y-h*.62),(x+r*.30,y-h*.84),(x+r*.12,y-h*.92),(x+r*.04,y-h*.97),(x,y-h*1.06)],w=w)
        s.line(x,y-h*1.04,x,y-h*1.28,n=2,w=1.2); s.ell(x,y-h*1.14,r*.07+.6,r*.07+.6,n=6,w=1)
    def arch(x,y,w,h,k=1.3): s.path([(x-w/2,y),(x-w/2,y-h*.35),(x-w/2,y-h*.6),(x-w*.36,y-h*.82),(x,y-h),(x+w*.36,y-h*.82),(x+w/2,y-h*.6),(x+w/2,y-h*.35),(x+w/2,y)],w=k,j=.5)
    B=134
    dome(160,72,25,46); s.path([(138,72),(138,80)],w=1.3); s.path([(182,72),(182,80)],w=1.3); s.line(136,73,184,73,w=1.2)
    s.hatch(lambda x,y:x>166 and ((x-160)/27)**2+((y-56)/25)**2<1,160,30,190,72,gap=3,ang=74,op=.6)
    for x in(122,198): dome(x,82,9.5,17,1.3); s.line(x-9,82,x-9,88,n=2,w=1); s.line(x+9,82,x+9,88,n=2,w=1)
    s.path([(138,80),(138,B)],w=1.5); s.path([(182,80),(182,B)],w=1.5); s.line(137,80,183,80,w=1.5); arch(160,B,27,42,1.6); arch(160,B,17,28,1.1)
    s.hatch(lambda x,y:abs(x-160)<8 and y>112,150,108,170,B,gap=2,ang=80,op=.9); s.line(141,84,141,B,w=.8,passes=1); s.line(179,84,179,B,w=.8,passes=1)
    for a,b in((98,138),(182,222)):
        s.line(a,89,b,89,w=1.4)
        for c in((a+b)/2-(9 if a<160 else -9)+ (4 if a<160 else -4),): 
            for y,h in((B,20),(110,17)): arch(c,y,14,h,1.1); s.hatch(lambda x,yy,c=c,y=y,h=h:abs(x-c)<5 and yy>y-h*.7,c-7,y-h,c+7,y,gap=2,ang=78,op=.8)
    s.path([(98,89),(98,B)],w=1.5); s.path([(222,89),(222,B)],w=1.5); s.path([(98,89),(88,94),(88,B)],w=1.3); s.path([(222,89),(232,94),(232,B)],w=1.3)
    s.hatch(lambda x,y:x>223,223,94,232,B,gap=2.6,ang=70,op=.7)
    s.line(20,B,300,B,n=8,w=1.6); s.line(20,B+7,300,B+7,n=8,w=1.3)
    for x,t in((44,40),(276,40),(70,56),(250,56)):
        k=.8 if t>50 else 1; s.line(x-4*k,B,x-2.8*k,t+12,w=1.3); s.line(x+4*k,B,x+2.8*k,t+12,w=1.3)
        for y in(t+16,t+42,t+66): 
            if y<B-8: s.line(x-5.5*k,y,x+5.5*k,y,n=2,w=1.1); s.line(x-5*k,y+2.4,x+5*k,y+2.4,n=2,w=.8,passes=1)
        dome(x,t+12,4*k,8,1.1); s.hatch(lambda a,b,x=x:a>x+.6,x,t+14,x+3.6*k,B,gap=2.4,ang=60,op=.6)
    s.path([(146,B+7),(118,196)],w=1.3); s.path([(174,B+7),(202,196)],w=1.3); s.path([(140,B+7),(104,196)],w=.9,passes=1); s.path([(180,B+7),(216,196)],w=.9,passes=1)
    for y in range(148,194,6): r=(y-141)*.42; s.line(160-r*.6-R.uniform(0,5),y,160+r*.5+R.uniform(0,6),y+R.uniform(-.6,.6),n=4,w=.8,passes=1,op=.7)
    for sd in(-1,1):
        for i,y in enumerate((150,158,169,183)):
            x=160+sd*(34+i*13); h=11+i*4.5; s.path([(x-2-i*.7,y),(x-3-i*.8,y-h*.5),(x,y-h),(x+3+i*.8,y-h*.5),(x+2+i*.7,y),(x-2-i*.7,y)],w=1.1,fill='#e9dab5'); s.hatch(lambda a,b,x=x:a>x-1,x-3-i,y-h*.8,x+3+i,y,gap=1.9,ang=75,op=.8)
    s.bez([(236,24),(244,17),(250,22),(254,25)],w=1,passes=1); s.bez([(254,25),(259,18),(266,18),(271,24)],w=1,passes=1); s.bez([(212,14),(217,10),(221,13),(223,15)],w=.9,passes=1); s.bez([(223,15),(227,10),(231,11),(235,14)],w=.9,passes=1)
    return s

def beatles():
    s=Sk(360,176); paper='#efe0bd'
    def head(x,y,who):
        # shoulders and kurta first, then neck, face, hair
        s.path([(x-40,y+82),(x-37,y+58),(x-24,y+46),(x-9,y+40),(x-7,y+28)],w=1.6); s.path([(x+40,y+82),(x+37,y+58),(x+24,y+46),(x+9,y+40),(x+7,y+28)],w=1.6)
        s.path([(x-8,y+41),(x,y+60),(x+8,y+41)],w=1.2); s.line(x,y+60,x,y+80,n=3,w=.9,passes=1)
        # marigold garland
        for i in range(17):
            t=math.pi*(i/16); gx,gy=x+17*math.cos(t),y+44+30*math.sin(t); s.ell(gx,gy,3.1,3.1,n=7,w=1,passes=1,fill='#d98a2b' if i%2 else '#c9662a',j=.9)
        long={'John':1.15,'George':1.3,'Paul':.85,'Ringo':.7}[who]
        if who in('John','George'):   # long hair behind the face
            s.path([(x-19,y-8),(x-23,y+10),(x-22,y+18+10*long),(x-14,y+26+8*long),(x-10,y+22)],w=1.5); s.path([(x+19,y-8),(x+23,y+10),(x+22,y+18+10*long),(x+14,y+26+8*long),(x+10,y+22)],w=1.5)
            for sd in(-1,1): s.hatch(lambda a,b,sd=sd:14<sd*(a-x)<(22 if who=='John' else 25),min(x+sd*14,x+sd*26),y-6,max(x+sd*14,x+sd*26),y+22+9*long,gap=1.7,ang=84,op=.85,w=.9)
        wd={'John':15,'Paul':16,'George':14.5,'Ringo':15.5}[who]; ln={'John':27,'Paul':25,'George':27,'Ringo':26}[who]
        s.path([(x-wd,y-8),(x-wd-.4,y+6),(x-wd*.8,y+17),(x-wd*.38,y+ln),(x+wd*.38,y+ln),(x+wd*.8,y+17),(x+wd+.4,y+6),(x+wd,y-8)],w=1.5,fill=paper)
        # hair on top
        if who=='John': H=[(-20,8),(-23,-10),(-16,-25),(0,-31),(16,-25),(23,-10),(20,8),(16,-4),(9,-15),(1,-21),(-8,-15),(-16,-4),(-20,8)]
        elif who=='George': H=[(-19,10),(-24,-8),(-18,-26),(-2,-31),(15,-28),(24,-10),(19,10),(16,-3),(8,-11),(-3,-17),(-13,-9),(-16,0),(-19,10)]
        elif who=='Paul': H=[(-19,9),(-24,-6),(-19,-24),(-3,-32),(15,-28),(24,-9),(19,9),(17,-5),(10,-9),(0,-8),(-8,-12),(-15,-5),(-19,9)]
        else: H=[(-19,13),(-24,-6),(-18,-24),(0,-31),(18,-24),(24,-6),(19,13),(16,-2),(8,-7),(0,-6),(-8,-7),(-16,-2),(-19,13)]
        poly=[(x+a,y+b) for a,b in H]; s.path(poly,w=1.6,j=.9)
        def ins(a,b):
            c=False; k=len(poly)-1
            for i in range(len(poly)):
                (xi,yi),(xk,yk)=poly[i],poly[k]
                if (yi>b)!=(yk>b) and a<(xk-xi)*(b-yi)/(yk-yi)+xi: c=not c
                k=i
            return c
        s.hatch(ins,x-25,y-33,x,y+14,gap=1.7,ang=112,op=.9,w=1); s.hatch(ins,x,y-33,x+25,y+14,gap=1.7,ang=68,op=.9,w=1)
        bw={'George':2.3,'Paul':1.5}.get(who,1.7); dy=-1 if who=='Paul' else 0
        for sd in(-1,1):
            s.path([(x+sd*3.5,y-1+dy),(x+sd*7,y-3.2+dy),(x+sd*11,y-1+dy)],w=bw,passes=1); ex=x+sd*7
            s.ell(ex,y+4,1.5,1.7,n=7,w=1.6,passes=1,fill='currentColor'); s.path([(ex-3.4,y+3.4),(ex,y+1.2),(ex+3.4,y+3.6)],w=1.1,passes=1)
            if who=='Paul': s.path([(ex-3,y+6.6),(ex,y+7.4),(ex+3,y+6.4)],w=.8,passes=1)
            if who=='Ringo': s.path([(ex-3,y+8),(ex,y+9),(ex+3,y+7.6)],w=.8,passes=1)
        if who=='John':
            for sd in(-1,1): s.ell(x+sd*7,y+4,5.6,5.4,w=1.5)
            s.path([(x-1.6,y+3),(x,y+2),(x+1.6,y+3)],w=1.3,passes=1); s.line(x-12.6,y+3,x-15,y+2,n=2,w=1.1,passes=1); s.line(x+12.6,y+3,x+15,y+2,n=2,w=1.1,passes=1)
        nw={'Ringo':4.4,'John':2.6}.get(who,2.6); s.path([(x+1,y+3),(x+nw*.8,y+10),(x+nw,y+12.5),(x,y+14),(x-nw,y+12.6)],w=1.3 if who!='Ringo' else 1.6,passes=1)
        if who in('Ringo','George'):
            for q in range(9): a=-7+q*1.75; s.line(x+a,y+15.4+abs(a)*.12,x+a*1.12,y+18.6+abs(a)*.32,n=2,w=1.3,passes=1)
        s.path([(x-5,y+20),(x,y+(21.6 if who!='John' else 20.6)),(x+5,y+19.6)],w=1.3,passes=1)
        s.text(x-14,y+101,who,16,-3)
    for i,n in enumerate(('John','Paul','George','Ringo')): head(48+i*88,60+(3 if i%2 else 0),n)
    return s

def hole():
    s=Sk(320,190)
    # steel squat pan seen from above, with footrests; the hole shows the track going by
    s.path([(104,30),(98,60),(98,130),(106,164),(130,176),(190,176),(214,164),(222,130),(222,60),(216,30),(190,16),(130,16),(104,30)],w=2)
    s.path([(114,36),(109,62),(109,128),(116,156),(134,166),(186,166),(204,156),(211,128),(211,62),(206,36),(186,26),(134,26),(114,36)],w=1.1,op=.8)
    s.path([(140,44),(136,70),(136,112),(144,138),(160,146),(176,138),(184,112),(184,70),(180,44),(160,36),(140,44)],w=1.7)
    for x in(112,188):
        s.path([(x,58),(x,122),(x+20,122),(x+20,58),(x,58)],w=1.5)
        for y in range(64,121,6): s.line(x+2,y,x+18,y-2,n=2,w=1,passes=1)
    cx,cy,rx,ry=160,94,19,37; s.ell(cx,cy,rx,ry,w=2.1); s.ell(cx,cy,rx+3,ry+3,w=1)
    ins=lambda x,y:((x-cx)/(rx-1))**2+((y-cy)/(ry-1))**2<1
    def clipseg(x1,y1,x2,y2,**k):
        pts=[(x1+(x2-x1)*i/40,y1+(y2-y1)*i/40) for i in range(41)]; pts=[p for p in pts if ins(*p)]
        if len(pts)>4: s.path(pts[::4]+[pts[-1]],**k)
    for y in(66,82,98,114): clipseg(135,y,190,y-3,w=2.6,passes=1); clipseg(135,y+5,190,y+2,w=1.2,passes=1)
    for x in(152,155,167,170): clipseg(x,50,x+1,136,w=1.6,passes=1)
    s.hatch(lambda x,y:ins(x,y) and (x<150 or x>172),138,56,182,132,gap=2.4,ang=88,op=.8)
    s.path([(236,62),(262,56),(282,60)],w=1.2,passes=1); s.path([(236,72),(258,67),(270,69)],w=1.2,passes=1)
    s.path([(248,112),(226,108),(204,102),(184,98)],w=1.3); s.path([(191,94),(183,98),(191,104)],w=1.3)
    s.text(250,113,'the tracks',14,-4); s.text(252,130,'(moving)',13,-4)
    s.path([(76,40),(66,70),(66,120),(76,150)],w=1.1,passes=1); s.text(12,88,'hold on',17,-8); s.path([(30,96),(44,112),(62,116)],w=1.1,passes=1); s.path([(56,110),(63,116),(55,121)],w=1.1,passes=1)
    return s
import json
D={k:f().svg() for k,f in dict(tree=tree,taj=taj,beatles=beatles,hole=hole).items()}
json.dump(D,open('doodles.json','w')); print({k:len(v) for k,v in D.items()})
open('t.html','w').write('<link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Over+the+Rainbow&display=block"><style>body{background:#f0e2c0;color:#1f2c4d;margin:10px;display:grid;grid-template-columns:1fr 1fr;gap:10px}svg{width:640px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round}text{fill:currentColor;stroke:none;font-family:"Over the Rainbow"}</style>'+''.join(D.values()))
