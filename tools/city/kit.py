# Highspire city kit. Geometry is built corner by corner so texture scale, normals and materials are exact; Blender bakes the shading.
import numpy as np, math, random
LAY={n:i for i,n in enumerate(['ashlar','rubble','slate','plaster','oak','cobble','flag','marble','gold','glass','cloth','iron'])}
SCALE=dict(ashlar=3.0,rubble=2.5,slate=2.4,plaster=3.0,oak=1.5,cobble=2.6,flag=3.8,marble=4.0,gold=1.2,glass=1.0,cloth=1.0,iron=1.0)
V=lambda *a:np.array(a,float); W3=(1,1,1); pi=math.pi
def nrm(v): l=np.linalg.norm(v); return v/l if l>1e-9 else v
class G:
    def __init__(s,detail=1): s.D=detail; s.P=[];s.N=[];s.T=[];s.L=[];s.C=[];s.M=[np.eye(4)]; s.col=[]
    # transforms
    def at(s,x=0,y=0,z=0,r=0,sc=1):
        c,q=math.cos(r)*sc,math.sin(r)*sc; m=np.array([[c,-q,0,x],[q,c,0,y],[0,0,sc,z],[0,0,0,1]],float); s.M.append(s.M[-1]@m); return s
    def __enter__(s): return s
    def __exit__(s,*a): s.M.pop()
    def tri(s,p,n,t,l,c):
        m=s.M[-1]; 
        for q in p: s.P.append(m[:3,:3]@q+m[:3,3])
        for q in n: s.N.append(nrm(m[:3,:3]@q))
        s.T+=t; s.L+=[l]*3; s.C+=[c]*3
    def poly(s,pts,lay,tint=W3,ns=None,uvs=None,off=(0,0),mx=2.6,grain=None):
        pts=[np.asarray(p,float) for p in pts]; n=V(0,0,0)
        for i in range(len(pts)): n+=np.cross(pts[i],pts[(i+1)%len(pts)])
        n=nrm(n); sc=SCALE[lay]
        if uvs is None:
            if grain is not None: b=nrm(np.asarray(grain,float)); t=nrm(np.cross(b,n))
            elif abs(n[2])>.985: t,b=V(1,0,0),V(0,1,0)
            else: t=nrm(np.cross(V(0,0,1),n)); b=np.cross(n,t)
            uvs=[(p@t/sc+off[0],p@b/sc+off[1]) for p in pts]
        ns=ns or [n]*len(pts); li=LAY[lay]
        if len(pts)==4 and s.D:
            a=max(np.linalg.norm(pts[1]-pts[0]),np.linalg.norm(pts[2]-pts[3])); b=max(np.linalg.norm(pts[3]-pts[0]),np.linalg.norm(pts[2]-pts[1])); nu,nv=max(1,min(12,math.ceil(a/mx-.3))),max(1,min(12,math.ceil(b/mx-.3)))
            if nu*nv>1:
                f=lambda A,u,v:(np.asarray(A[0])*(1-u)+np.asarray(A[1])*u)*(1-v)+(np.asarray(A[3])*(1-u)+np.asarray(A[2])*u)*v
                for i in range(nu):
                    for j in range(nv):
                        q=[(i/nu,j/nv),((i+1)/nu,j/nv),((i+1)/nu,(j+1)/nv),(i/nu,(j+1)/nv)]; pp=[f(pts,*k) for k in q]; nn=[f(ns,*k) for k in q]; tt=[tuple(f(uvs,*k)) for k in q]
                        s.tri([pp[0],pp[1],pp[2]],[nn[0],nn[1],nn[2]],[tt[0],tt[1],tt[2]],li,tint); s.tri([pp[0],pp[2],pp[3]],[nn[0],nn[2],nn[3]],[tt[0],tt[2],tt[3]],li,tint)
                return
        for i in range(1,len(pts)-1): s.tri([pts[0],pts[i],pts[i+1]],[ns[0],ns[i],ns[i+1]],[uvs[0],uvs[i],uvs[i+1]],li,tint)
    def box(s,x,y,z,w,d,h,lay,tint=W3,ch=0,skip='',taper=1,off=None,grain=None):      # centre x,y ; bottom z ; skip faces: b t
        a,b=w/2,d/2; off=off or (random.random(),random.random()) if lay in('oak','cloth') else (0,0); ch=min(ch,w*.3,d*.3,h*.3) if s.D else 0; k=taper
        if grain is None and lay=='oak': grain=[(1,0,0),(0,1,0),(0,0,1)][int(np.argmax([w,d,h]))]
        def P(i,j,q,e=(0,0,0)): kk=k if q>0 else 1; return V(x+i*(a-e[0])*kk,y+j*(b-e[1])*kk,z+h/2+q*(h/2-e[2]))
        F=[((0,-1,0),[(-1,-1,-1),(1,-1,-1),(1,-1,1),(-1,-1,1)]),((1,0,0),[(1,-1,-1),(1,1,-1),(1,1,1),(1,-1,1)]),((0,1,0),[(1,1,-1),(-1,1,-1),(-1,1,1),(1,1,1)]),((-1,0,0),[(-1,1,-1),(-1,-1,-1),(-1,-1,1),(-1,1,1)]),((0,0,1),[(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]),((0,0,-1),[(-1,1,-1),(1,1,-1),(1,-1,-1),(-1,-1,-1)])]
        for n,q in F:
            if n[2]==1 and 't' in skip or n[2]==-1 and 'b' in skip or n[1]==1 and 'k' in skip: continue
            e=tuple(0 if n[i] else ch for i in range(3)); g=grain if grain is not None and abs(np.dot(grain,n))<.5 else ((1,0,0) if grain is not None and abs(n[0])<.5 else None); s.poly([P(*c,e) for c in q],lay,tint,off=off,grain=g)
        if ch:
            for ax in range(3):
                o1,o2=[(1,2),(2,0),(0,1)][ax]
                for p in (-1,1):
                    for q in (-1,1):
                        if 'b' in skip and ((o1==2 and p<0) or (o2==2 and q<0)): continue
                        c=[0,0,0]; c[o1]=p; c[o2]=q; e1=[ch]*3; e1[o1]=0; e2=[ch]*3; e2[o2]=0; e1[ax]=e2[ax]=ch; A=[]
                        for t in (-1,1): c[ax]=t; A.append((P(*c,e1),P(*c,e2)))
                        n1=V(0,0,0); n1[o1]=p; n2=V(0,0,0); n2[o2]=q; pts=[A[0][0],A[1][0],A[1][1],A[0][1]]; ns=[n1,n1,n2,n2]
                        if np.dot(np.cross(pts[1]-pts[0],pts[2]-pts[0]),n1+n2)<0: pts=pts[::-1]; ns=ns[::-1]
                        s.poly(pts,lay,tint,ns=ns,off=off,mx=1e9,grain=grain)
    def beam(s,p,q,w,d,lay='oak',tint=W3,up=(0,-1,0)):      # a timber from p to q, w wide, sticking d out along 'up'
        p,q=np.asarray(p,float),np.asarray(q,float); a=nrm(q-p); u=nrm(np.asarray(up,float)); t=nrm(np.cross(a,u)); u=np.cross(t,a); hw=t*w/2; O=u*d; off=(random.random(),random.random()); g=a
        c=[p-hw,p+hw,q+hw,q-hw]; ch=min(.025,w*.2) if s.D else 0; f=[c[0]+O,c[1]+O,c[2]+O,c[3]+O]
        fc=nrm(np.cross(f[1]-f[0],f[2]-f[0])); 
        if fc@u<0: f=f[::-1]; c=c[::-1]
        s.poly(f,lay,tint,off=off,grain=g,mx=1e9)
        for i in range(4): j=(i+1)%4; s.poly([c[i],c[j],f[j],f[i]],lay,tint,off=off,grain=g if abs(nrm(c[j]-c[i])@a)>.5 else u,mx=1e9)
    def lathe(s,prof,lay,tint=W3,seg=24,x=0,y=0,a0=0,smooth=True,flute=0,arc=2*pi,rref=None):   # prof [(r,z)] bottom to top, or per-band layers via (r,z,lay,tint)
        seg=max(6,int(seg*(1 if s.D else .5))); v=0
        for i in range(len(prof)-1):
            r0,z0=prof[i][:2]; r1,z1=prof[i+1][:2]; la=prof[i][2] if len(prof[i])>2 else lay; ti=prof[i][3] if len(prof[i])>3 else tint; dl=math.hypot(r1-r0,z1-z0)
            if dl<1e-6: continue
            sl=nrm(V(z1-z0,-(r1-r0))); rr=rref or max(r0,r1); sc=SCALE[la]; per=max(1,round(arc*rr/sc)); nd=max(1,min(8,math.ceil(dl/3.2))) if s.D else 1; v0=(z0 if abs(sl[0])>.6 else 0)/sc
            for k in range(nd):
                f0,f1=k/nd,(k+1)/nd; ra,rb=r0+(r1-r0)*f0,r0+(r1-r0)*f1; za,zb=z0+(z1-z0)*f0,z0+(z1-z0)*f1
                for j in range(seg):
                    t0,t1=a0+arc*j/seg,a0+arc*(j+1)/seg; c0,s0,c1,s1=math.cos(t0),math.sin(t0),math.cos(t1),math.sin(t1); n0=V(c0*sl[0],s0*sl[0],sl[1]); n1=V(c1*sl[0],s1*sl[0],sl[1])
                    if not smooth: n0=n1=nrm(n0+n1)
                    p=[V(x+c0*ra,y+s0*ra,za),V(x+c1*ra,y+s1*ra,za),V(x+c1*rb,y+s1*rb,zb),V(x+c0*rb,y+s0*rb,zb)]; u0,u1=per*j/seg,per*(j+1)/seg; vv0,vv1=v0+dl*f0/sc,v0+dl*f1/sc; uv=[(u0,vv0),(u1,vv0),(u1,vv1),(u0,vv1)]; li=LAY[la]
                    if ra>1e-4: s.tri([p[0],p[1],p[2]],[n0,n1,n1],[uv[0],uv[1],uv[2]],li,ti)
                    if rb>1e-4: s.tri([p[0],p[2],p[3]],[n0,n1,n0],[uv[0],uv[2],uv[3]],li,ti)
    def arch(s,w,h,d,aw,ah,lay,tint=W3,y=0,z=0,point=.0,inner=None,back=True):     # wall w x h, d deep (front at y-d/2) with an arched opening
        n=14 if s.D else 6; r=aw/2; sp=ah-r*(1+point); A=[(-r,0)]+[(-r*math.cos(pi*i/n),sp+r*(1+point)*math.sin(pi*i/n)**(1-.25*point)) for i in range(n+1)]+[(r,0)]; O=[(-w/2,0)]
        for i in range(n+1): 
            px,pz=A[i+1]; f=i/n; O.append((-w/2+w*min(1,max(0,(f-.2)/.6)),h) if .2<=f<=.8 else ((-w/2 if f<.5 else w/2),sp+(h-sp)*(f/.2 if f<.5 else (1-f)/.2)))
        O.append((w/2,0))
        for sy,flip in ((-d/2,0),(d/2,1)) if back else ((-d/2,0),):
            for i in range(len(A)-1):
                q=[V(O[i][0],y+sy,z+O[i][1]),V(A[i][0],y+sy,z+A[i][1]),V(A[i+1][0],y+sy,z+A[i+1][1]),V(O[i+1][0],y+sy,z+O[i+1][1])]
                if np.linalg.norm(q[0]-q[3])<1e-6: q=q[:3]
                nn=np.cross(q[1]-q[0],q[2]-q[0]); 
                if (nn[1]>0)!=bool(flip): q=q[::-1]
                s.poly(q,lay,tint,mx=1e9)
        for i in range(len(A)-1): s.poly([V(A[i][0],y-d/2,z+A[i][1]),V(A[i][0],y+d/2,z+A[i][1]),V(A[i+1][0],y+d/2,z+A[i+1][1]),V(A[i+1][0],y-d/2,z+A[i+1][1])][::-1],inner or lay,tint)
        return A
    def ring_stones(s,A,y,z,t,dep,lay,tint=W3,proud=.06):      # moulded stones round an arch
        m=(0,sum(a[1] for a in A)/len(A)); 
        for i in range(len(A)-1):
            a,b=np.array(A[i]),np.array(A[i+1]); tn=nrm(b-a); nn=np.array([-tn[1],tn[0]]); 
            if nn@((a+b)/2-np.array(m))<0: nn=-nn
            a=a+tn*.012; b=b-tn*.012; k=proud*(1.5 if i==len(A)//2-1+0 else 1); q=[V(a[0],y-k,z+a[1]),V(b[0],y-k,z+b[1]),V(*[ (b+nn*t)[0],y-k,z+(b+nn*t)[1]]),V((a+nn*t)[0],y-k,z+(a+nn*t)[1])]
            if np.cross(q[1]-q[0],q[2]-q[0])[1]>0: q=q[::-1]
            s.poly(q,lay,tint,mx=1e9); 
            for e in range(4): f=(e+1)%4; B=[q[e],q[f],q[f]+V(0,dep,0),q[e]+V(0,dep,0)]; s.poly(B[::-1],lay,tint,mx=1e9)
    # ---------- parts, all facing -y ----------
    def window(s,x,z,w,h,y=0,frame='oak',arched=False,shut=None,sill=True,box=0,tint=W3,lit=1.0,seed=0):
        u=(seed*37%7)/7; gl=(lit,lit,lit); hw=w/2; Y=y-.02
        if arched:
            n=8 if s.D else 4; A=[(-hw,0)]+[(-hw*math.cos(pi*i/n),h-hw+hw*1.25*math.sin(pi*i/n)) for i in range(n+1)]+[(hw,0)]; s.poly([V(x+a,Y,z+b) for a,b in A][::-1],'glass',gl,uvs=[(a/1.3+u,b/1.3) for a,b in A][::-1])
            if s.D: s.ring_at(x,z,A,Y,.13*max(1,w*.8),.10,frame,tint)
        else:
            s.poly([V(x-hw,Y,z),V(x+hw,Y,z),V(x+hw,Y,z+h),V(x-hw,Y,z+h)],'glass',gl,uvs=[(u,0),(u+w/1.3,0),(u+w/1.3,h/1.3),(u,h/1.3)],mx=1e9)
            if s.D:
                f=.09
                for q in (-1,1): s.box(x+q*(hw+f/2),y-.06,z-f,f,.12,h+2*f,frame,tint,.012)
                for q in (-f,h): s.box(x,y-.06,z+q,w,.12,f,frame,tint,.012)
                s.box(x,y-.045,z,.05,.06,h,frame,tint); s.box(x,y-.045,z+h*.56,w,.06,.05,frame,tint)
        if s.D and sill: s.box(x,y-.12,z-.20,w+.34,.26,.10,'ashlar' if frame!='oak' else 'oak',W3,.02)
        if s.D and shut:
            for q in (-1,1):
                sx=x+q*(hw+.09+w*.27); s.box(sx,y-.05,z-.03,w*.50,.05,h+.06,'oak',shut,.008,grain=(0,0,1))
                for zz in (.18,.76): s.box(sx,y-.085,z+h*zz,w*.44,.03,.08,'oak',shut)
        if s.D and box:
            s.box(x,y-.24,z-.36,w+.1,.26,.20,'oak',W3,.01); random.seed(seed)
            for i in range(9): 
                c=random.choice([(1,.25,.35),(1,.75,.25),(.85,.45,1),(1,1,1),(.35,.75,.25),(.30,.65,.22)]); s.box(x+random.uniform(-hw,hw),y-.24+random.uniform(-.08,.08),z-.17+random.uniform(0,.05),.13,.13,random.uniform(.10,.2),'cloth',c,.03)
    def ring_at(s,x,z,A,y,t,d,lay,tint):
        with s.at(x,0,z): s.ring_stones([(a,b) for a,b in A],y,0,t,d,lay,tint,.10)
    def door(s,x,w,h,y=0,tint=(.8,.75,.7),z=0):
        n=8 if s.D else 4; hw=w/2; A=[(-hw,0)]+[(-hw*math.cos(pi*i/n),h-hw*.8+hw*.8*math.sin(pi*i/n)) for i in range(n+1)]+[(hw,0)]
        s.poly([V(x+a,y-.03,z+b) for a,b in A][::-1],'oak',tint,uvs=[(a/1.1,b/1.5) for a,b in A][::-1])
        if s.D:
            s.ring_at(x,z,A,y-.02,.24,.16,'ashlar',W3); s.box(x,y-.45,z-.02,w+.9,.9,.16,'flag',W3,.03)
            for q in (.45,h*.72): s.box(x-hw*.25,y-.055,z+q,w*.7,.03,.07,'iron')
            s.lathe([(.05,0),(.05,.06),(0,.07)],'gold',seg=8,x=x+hw*.65,y=y-.05)
            s.lantern(x+hw+.55,y-.32,z+h*.80)
    def lantern(s,x,y,z):
        if not s.D: return
        s.beam((x,y+.32,z+.42),(x,y-.02,z+.42),.04,.04,'iron',up=(0,0,1)); s.box(x,y,z,.18,.18,.04,'iron'); s.box(x,y,z+.04,.14,.14,.26,'glass',(3.2,2.2,1.1)); s.box(x,y,z+.30,.22,.22,.06,'iron',taper=.4)
    def gable_roof(s,w,d,z,rise,over=.5,tint=W3,ridge='x',thick=.20,cast=.35,board=(1,1,1),x=0,y=0,ends=True):      # ridge along x (or y), bell-cast eaves
        if ridge=='y':
            with s.at(x,y,0,pi/2): return s.gable_roof(d,w,z,rise,over,tint,'x',thick,cast,board)
        L=w/2+over; H=d/2; m=rise/H; pts=[(0,z+rise),(H*.62,z+rise*(1-.62)-.0),(H,z),(H+over,z-over*m*.55)]
        for sgn in (-1,1):
            for i in range(3):
                (a,za),(b,zb)=pts[i],pts[i+1]; N=lambda k:nrm(V(0,sgn*(pts[min(k,2)][1]-pts[min(k,2)+1][1]),pts[min(k,2)+1][0]-pts[min(k,2)][0])); n0=nrm(N(max(0,i-1))+N(i)) if i else N(0); n1=nrm(N(i)+N(i+1)) if i<2 else N(2); v0=sum(math.hypot(pts[k+1][0]-pts[k][0],pts[k+1][1]-pts[k][1]) for k in range(i)); v1=v0+math.hypot(b-a,zb-za)
                for k in range(-(-int(2*L)//5) if s.D else 1):
                    nk=-(-int(2*L)//5) if s.D else 1; x0,x1=-L+2*L*k/nk,-L+2*L*(k+1)/nk; q=[V(x+x0,y+sgn*b,zb+thick),V(x+x1,y+sgn*b,zb+thick),V(x+x1,y+sgn*a,za+thick),V(x+x0,y+sgn*a,za+thick)]; uv=[(x0/2.4,-v1/2.4),(x1/2.4,-v1/2.4),(x1/2.4,-v0/2.4),(x0/2.4,-v0/2.4)]; ns=[n1,n1,n0,n0]
                    if sgn>0: q=q[::-1];uv=uv[::-1];ns=ns[::-1]
                    s.poly(q,'slate',tint,ns=ns,uvs=uv,mx=1e9)
                if s.D or i==2: q=[V(x-L,y+sgn*b,zb),V(x+L,y+sgn*b,zb),V(x+L,y+sgn*a,za),V(x-L,y+sgn*a,za)]; q=q if sgn>0 else q[::-1]; s.poly(q,'oak',(.7,.7,.7),grain=(1,0,0),mx=1e9)
                for e in (-1,1):   # barge boards
                    A,B=V(x+e*L,y+sgn*a,za-.10),V(x+e*L,y+sgn*b,zb-.10); q=[A,B,B+V(0,0,thick+.12),A+V(0,0,thick+.12)]
                    if np.cross(q[1]-q[0],q[2]-q[0])[0]*e<0: q=q[::-1]
                    s.poly(q,'oak',board,grain=B-A,mx=1e9)
            b,zb=pts[3]; q=[V(x-L,y+sgn*b,zb-.02),V(x+L,y+sgn*b,zb-.02),V(x+L,y+sgn*b,zb+thick),V(x-L,y+sgn*b,zb+thick)]; s.poly(q if sgn<0 else q[::-1],'oak',board,grain=(1,0,0),mx=1e9)
        if s.D:
            n=int(2*L/.42)
            for i in range(n): s.box(x-L+(i+.5)*2*L/n,y,z+rise+thick-.05,2*L/n-.015,.26,.13,'slate',tuple(t*.8 for t in tint),.03,skip='b')
            for e in (-1,1): s.lathe([(.05,0),(.11,.16),(.04,.3),(.09,.42),(0,.85)],'gold',seg=8,x=x+e*(L-.12),y=y); s.P[-1]=s.P[-1]
            # lift the finials onto the ridge
    def chimney(s,x,y,z,h,w=.8):
        s.box(x,y,z,w,w*.8,h,'rubble',W3,.03,skip='b'); s.box(x,y,z+h,w+.22,w*.8+.22,.16,'ashlar',W3,.03)
        if s.D:
            for q in (-.2,.2): s.lathe([(.13,z+h+.16),(.10,z+h+.55),(.13,z+h+.60),(.07,z+h+.60),(.07,z+h+.3)],'rubble',(1.0,.62,.45),8,x+q*w/.8,y)
    def awning(s,x,z,w,d,y,c1,c2,drop=.55):
        n=max(4,int(w/.55)); 
        for i in range(n):
            x0,x1=x-w/2+w*i/n,x-w/2+w*(i+1)/n; c=c1 if i%2 else c2; q=[V(x0,y-d,z-drop),V(x1,y-d,z-drop),V(x1,y,z),V(x0,y,z)]; s.poly(q,'cloth',c,mx=1.2); s.poly([p-V(0,0,.02) for p in q][::-1],'cloth',tuple(k*.7 for k in c),mx=1e9)
            m=(x0+x1)/2; s.poly([V(x0,y-d,z-drop-.22),V(m,y-d,z-drop-.32),V(x1,y-d,z-drop-.22),V(x1,y-d,z-drop),V(x0,y-d,z-drop)],'cloth',c)
        if s.D:
            for q in (-1,1): s.beam((x+q*w/2,y,z-1.0),(x+q*w/2,y-d,z-drop-.03),.05,.05,'iron',up=(0,0,1))
    def sign(s,x,z,y,kind,c):       # a hanging shop sign with a carved symbol
        s.beam((x,y,z+.75),(x,y-1.15,z+.75),.07,.07,'iron',up=(0,0,1)); s.box(x,y-.68,z-.12,.07,.86,.80,'oak',(.95,.9,.85),.02,grain=(0,0,1))
        for q in (-.35,.35): s.box(x,y-.68+q,z+.66,.02,.02,.12,'iron')
        S=dict(sword=[(0,.05,.05,.5),(0,-.13,.24,.06),(0,-.24,.05,.16)],shield=[(0,.05,.34,.30),(0,-.17,.20,.16)],potion=[(0,-.12,.30,.28),(0,.10,.10,.18),(0,.22,.15,.05)],bread=[(0,-.05,.42,.2),(0,.09,.28,.1)],scroll=[(0,0,.28,.40),(0,.22,.38,.07),(0,-.22,.38,.07)],hammer=[(0,-.08,.06,.42),(0,.17,.36,.17)],coin=[(0,0,.32,.32),(0,0,.42,.18),(0,0,.18,.42)])[kind]
        for e in (-1,1):
            for a,b,w,h in S: s.box(x+e*.05,y-.68+a,z+.28+b-h/2,.05,w,h,'gold',c,.012)
