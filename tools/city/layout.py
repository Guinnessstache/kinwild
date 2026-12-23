# Where everything stands. Kit coordinates: x east, y north, front of a piece looks toward -y; the main gate is south (-y).
import math,random,json,pickle; from math import pi,cos,sin
from kit import V
random.seed(11); K=pickle.load(open('kit.pkl','rb')); PL=[]; TREES=[]; FX=[]; TINT=[(1,1,1),(1.0,.96,.9),(.95,.98,1.03),(1.04,.99,.93),(.97,.93,.92)]
def put(a,x,y,r=0,z=0,s=1,t=None): PL.append([a,round(x,2),round(y,2),round(z,2),round(r%(2*pi),4),round(s,3),t or 0]); return PL[-1]
pol=lambda a,r:(cos(a)*r,sin(a)*r); inward=lambda a:a-pi/2 ; outward=lambda a:a+pi/2       # front (-y) toward the centre / away from it
AP=87.0
for k in range(12):
    th=k*pi/6; n=(cos(th),sin(th)); t=(-n[1],n[0]); g=k in(0,6,9); r=th+pi/2
    for o in (-15.55,0,15.55): put('gate' if g and o==0 else 'wall',n[0]*AP+t[0]*o,n[1]*AP+t[1]*o,r)
    a=th+pi/12; put('wtower',*pol(a,90.1),a+pi/2)
put('terrace',0,0); put('spire',0,0,0,2.4); put('hall',0,52)
for a,k in ((45,'A'),(135,'B'),(225,'A'),(315,'B')): a=math.radians(a); put('mtower'+k,*pol(a,60.5),inward(a))
SHOPS=[('shopD',-22.4,-58.5,pi/2),('shopA',-22.4,-47.2,pi/2),('shopB',22.4,-47.2,-pi/2),('shopC',22.4,-58.5,-pi/2),('shopE',14.6,-71.5,-pi/2)]
for a,x,y,r in SHOPS: put(a,x,y,r)
put('houseD',-14.6,-71.5,pi/2)
H=['houseA','houseB','houseC','houseD','houseE','houseF']; wd=dict(houseA=9.6,houseB=8.3,houseC=12.6,houseD=7.2,houseE=10.6,houseF=13.9)
def rowfill(a0,a1,R,face,seq,gap=.9):
    a=a0; i=0
    while True:
        h=seq[i%len(seq)]; w=(wd[h]+gap)/R
        if a+w>a1+.02: break
        put(h,*pol(a+w/2,R+random.uniform(-.5,.5)),face(a+w/2)+random.uniform(-.03,.03),t=random.randrange(5)); a+=w; i+=1
d=math.radians
rowfill(d(-90+17),d(-9),76.3,inward,['houseA','houseB','houseC','houseD','houseE','houseB','houseF'])
rowfill(d(9),d(90),76.3,inward,['houseE','houseD','houseF','houseB','houseA','houseC','houseD','houseB','houseE'])
rowfill(d(90),d(171),76.3,inward,['houseB','houseF','houseA','houseD','houseC','houseB','houseE','houseD'])
rowfill(d(189),d(270-17),76.3,inward,['houseC','houseB','houseA','houseE','houseD','houseF','houseB'])
for q in range(4):
    c=pi/4+q*pi/2; north=q in(0,1)
    for e,h,h2 in ((-1,'houseA','houseE'),(1,'houseB','houseC')):
        m=1 if q%2==0 else -1; aa=c+e*d(13.2); x,y=pol(aa,57.5)
        if abs(y)<abs(x): put([h,'houseD'][q%2] if e>0 else h,*pol(aa,57.5),outward(aa),t=random.randrange(5))
        ab=c+e*d(11.5 if not north else 11.5); 
        if north or abs(pol(ab,43.6)[0])<abs(pol(ab,43.6)[1])*0 or abs(pol(ab,43.6)[1])<abs(pol(ab,43.6)[0]): put(h2 if (q+e)%3 else 'houseB',*pol(ab,43.6),inward(ab),t=random.randrange(5))
put('fountain',0,-52)
for i,(a,s) in enumerate(((20,'A'),(65,'B'),(115,'C'),(160,'A'),(205,'C'),(335,'B'))): a=d(a); put('stall'+s,*(lambda p:(p[0],p[1]-52))(pol(a,11.6)),inward(a)+pi*0)
put('board',7.6,-74.6,-pi/2); put('board',12.5,33.6,0)
put('obelisk',59,0); 
for x,y in ((52,-8),(52,8),(66,-8),(66,8)): put('planter',x,y); TREES.append((x,y,.72))
for x,y in ((-52,-7.5),(-52,7.5),(-60,-10),(-60,10),(-67,-7),(-67,7)): put('planter',x,y); TREES.append((x,y,.85))
put('fountain',-60,0)
for x,y,r in ((-55,0,pi/2),(-60,-6.2,0),(-60,6.2,pi),(55,-5,0),(55,5,pi),(63,-5,0),(63,5,pi),(-7,-44.6,0),(7,-44.6,0)): put('bench',x,y,r)
for a in (45,135,225,315): x,y=pol(d(a),19.2); put('planter',x,y,d(a),2.4); TREES.append((x,y,.8,2.4))
for x,y,r,k in ((-18.0,-53,0,'goodsA'),(18,-52.8,1,'goodsB'),(-9.5,-64,2,'goodsB'),(9.7,-65,.5,'goodsA'),(24,30,0,'goodsA'),(-24,31,1,'goodsB'),(36,-24,2,'goodsA'),(-37,22,0,'goodsB'),(-68,28,1,'goodsA'),(67,30,2,'goodsB'),(70,-18,1,'goodsA')): put(k,x,y,r)
for x,y,r in ((-8.2,-77,.2),(66,22,2.2),(-34,-29,1.1)): put('cart',x,y,r)
L=[]
for y in (-80,-70.5,-36.5): L+=[(-5.6,y),(5.6,y)]
for x in (80,72,46,38): L+=[(x,-5.6),(x,5.6),(-x,-5.6),(-x,5.6)]
for a in range(8,360,16): 
    x,y=pol(d(a),67.2)
    if abs(x)>8 and abs(y)>8 and not(abs(x)<21 and y<0) and not(abs(x)<20 and y>0 and y<67): L.append((x,y))
for a in (20,65,115,160,200,340): x,y=pol(d(a),15.8); L.append((x,y-52)) 
for x in (-15,-8,8,15): L.append((x,34.0))
for a in range(8): x,y=pol(d(22.5+45*a),21.5); L.append((x,y,2.4))
for l in L: put('lamp',l[0],l[1],random.random()*6,l[2] if len(l)>2 else 0); FX.append(['c',round(l[0],2),round(l[1],2),round((l[2] if len(l)>2 else 0)+3.62,2),.46,0,0])
FX+=[['c',0,0,2.4+73.6,10.5,1,0],['r',0,0,2.4+52.5,9.4,.10,.16],['r',0,0,2.4+55.5,7.6,-.16,-.22],['r',0,0,2.4+79,6.4,.35,.3],['c',0,-52,4.72,1.15,.4,0],['c',-60,0,4.72,1.15,.4,0],['c',59,0,10.0,1.9,.5,0]]
for i in range(6): a=i*pi/3; FX.append(['c',round(cos(a)*11,2),round(sin(a)*11,2),2.4+63+3*(i%2)*2,2.2,.6,11.0])
for a in (135,315): x,y=pol(d(a),60.5); FX+=[['c',round(x,2),round(y,2),41.6,6.2,.8,0],['r',round(x,2),round(y,2),44.5,4.6,.3,.25]]
for a in (45,225): x,y=pol(d(a),60.5); FX.append(['r',round(x,2),round(y,2),29.5,6.3,.18,-.2]); FX+=[['c',round(x+cos(b)*7.2,2),round(y+sin(b)*7.2,2),36.5,1.7,.7,7.2] for b in (0,2.1,4.2)]
# collision and floors in city coordinates
COL=[];FLOOR=[]
for a,x,y,z,r,s,t in PL:
    c,q=cos(r),sin(r)
    for o in K[a,1]['col']:
        X,Y=x+o[1]*c-o[2]*q,y+o[1]*q+o[2]*c
        if o[0]=='c': COL.append(['c',round(X,2),round(Y,2),round(o[3],2),0,0,round(z+o[4],1)])
        else: COL.append(['b',round(X,2),round(Y,2),round(o[3],2),round(o[4],2),round((r+o[5])%(2*pi),4),round(z+o[6],1)])
json.dump(dict(pl=PL,trees=TREES,fx=FX,col=COL),open('layout.json','w')); print(len(PL),'pieces',len(COL),'colliders',sum(p[0].startswith(('house','shop')) for p in PL),'houses',len(L),'lamps'); 
tri=lambda dd:sum(len(K[p[0],dd]['P'])//3 for p in PL); print('all near',tri(1),'all far',tri(0))
# overlap check between houses
import itertools; hs=[p for p in PL if p[0].startswith(('house','shop','mtower','hall'))]
def corners(p): b=[o for o in K[p[0],1]['col']][0]; w,h=(b[3],b[4]) if b[0]=='b' else (b[3]*.8,b[3]*.8); c,q=cos(p[4]),sin(p[4]); return [(p[1]+(b[1]+i*w)*c-(b[2]+j*h)*q,p[2]+(b[1]+i*w)*q+(b[2]+j*h)*c) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
def sat(A,B):
    for P in (A,B):
        for i in range(4):
            ex,ey=P[(i+1)%4][0]-P[i][0],P[(i+1)%4][1]-P[i][1]; f=lambda Q:[-ey*x+ex*y for x,y in Q]; a,b=f(A),f(B)
            if max(a)<min(b)+.01 or max(b)<min(a)+.01: return False
    return True
for p,q in itertools.combinations(hs,2):
    if sat(corners(p),corners(q)): print('OVERLAP',p[:3],q[:3])
