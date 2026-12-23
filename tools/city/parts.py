from kit import *
SHUT=[(.42,.62,.80),(.55,.70,.50),(.85,.45,.38),(.80,.72,.55)]
def framing(g,w,h,z,y,n,seed,tint=(.92,.88,.84),brace=True):      # half-timbering on a front at depth y
    random.seed(seed); t=.17; f=.055
    for zz in (z+t/2,z+h-t/2): g.beam((-w/2,y,zz),(w/2,y,zz),t,f,tint=tint)
    xs=[-w/2+t/2+(w-t)*i/n for i in range(n+1)]
    for x in xs: g.beam((x,y,z+t),(x,y,z+h-t),t,f,tint=tint)
    return xs
def fill(g,xs,h,z,y,pat,wins,seed,shut,tint=(.92,.88,.84)):
    for i in range(len(xs)-1):
        a,b=xs[i]+.085,xs[i+1]-.085; m=(a+b)/2
        if i in wins: ww=min(b-a-.30,1.05); g.window(m,z+.85,ww,1.25,y,shut=None if not shut or b-a<2.0 else shut,box=(seed+i)%3==0,seed=seed+i,lit=[1,1,.0,1,.6][(seed*3+i)%5]); continue
        if not g.D: continue
        z0,z1=z+.17,z+h-.17
        if pat=='x': g.beam((a,y,z0),(b,y,z1),.13,.045,tint=tint); g.beam((a,y,z1),(b,y,z0),.13,.045,tint=tint)
        elif pat=='k': k=1 if i<len(xs)/2-.5 else -1; g.beam((a if k>0 else b,y,z0),(b if k>0 else a,y,z1),.13,.05,tint=tint)
        else: g.beam((a,y,z0+(z1-z0)*.5),(b,y,z0+(z1-z0)*.5),.13,.05,tint=tint); g.beam((a,y,z0),(m,y,z0+(z1-z0)*.5),.11,.045,tint=tint); g.beam((b,y,z0),(m,y,z0+(z1-z0)*.5),.11,.045,tint=tint)
def house(g,w,d,nf,seed=0,ridge='x',rise=3.4,pt=(1,1,1),rt=(1,1,1),base='ashlar',jet=.32,pat='k',dorm=0,shop=None,turret=False,ch=1):
    random.seed(seed); shut=SHUT[seed%4]; H0=3.3; g.box(0,0,-2.5,w+.34,d+.34,3.05,'rubble',W3,.05,skip='b'); g.box(0,0,.5,w,d,H0-.5,base,W3,0,skip='bt')
    if g.D:                                # quoins
        for sx in (-1,1):
            for sy in (-1,1):
                for i in range(6): a=.62 if i%2 else .40; g.box(sx*(w/2-a/2+.045),sy*(d/2-(1.02-a)/2+.045),.55+i*.455,a,1.02-a,.44,'ashlar',(1.08,1.06,1.02),.025)
    F=-d/2
    if shop:
        sw=w*.60; sx=-w*.14; k,c1,c2=shop
        g.box(sx,F-.06,.95,sw,.3,1.75,'oak',(.28,.24,.22)); g.box(sx,F-.34,.55,sw+.3,.75,.14+.30,'oak',(1,.95,.9),.03); g.box(sx,F-.40,.98,sw+.5,.95,.09,'oak',(1.25,1.15,1.05),.02)
        if g.D:
            for q in (-1,1): g.box(sx+q*(sw/2+.1),F-.12,.5,.24,.34,2.5,'oak',W3,.03)
            g.box(sx,F-.12,2.72,sw+.6,.36,.28,'oak',W3,.03); random.seed(seed+5)
            for i in range(int(sw/.42)): 
                X=sx-sw/2+.25+i*.42; cc=random.choice([(.9,.35,.2),(.95,.75,.3),(.4,.6,.85),(.55,.75,.35),(.85,.8,.7)]); t=random.random()
                if t<.5: g.lathe([(.10,1.07),(.13,1.17),(.10,1.32),(.05,1.36),(.06,1.42),(0,1.42)],'cloth',cc,8,X,F-.42)
                else: g.box(X,F-.44,1.07,.26,.34,.16,'oak',(1.2,1.1,1),.015); g.box(X,F-.44,1.20,.21,.28,.10,'cloth',cc,.04)
        g.awning(sx,3.15,sw+.9,1.9,F-.05,c1,c2); g.sign(w/2-.3,3.3,F,k,(1.1,1.1,1.1)); g.door(w*.33,1.15,2.35,F,z=.18)
    else:
        dx=[0,-w*.28,w*.28][seed%3]; g.door(dx,1.2,2.4,F,tint=[(.8,.75,.7),(.55,.75,.95),(.95,.55,.45)][seed%3],z=.18)
        for x in (-w*.34,0,w*.34):
            if abs(x-dx)>1.6: g.window(x,1.25,1.05,1.35,F,frame='ashlar',arched=True,seed=seed+3)
    # sides and back of the ground floor
    for r,l,dd in ((pi/2,d,w),(-pi/2,d,w),(pi,w,d)):
        with g.at(0,0,0,r):
            for x in ((-l*.25,l*.25) if l>5 else (0,)): g.window(x,1.35,.8,1.15,-dd/2,frame='ashlar',seed=seed+int(x*3),sill=True)
    z=H0; W,Dd=w,d
    for f in range(1,nf):
        W+=jet*2 if f==1 else jet*.8; Dd+=jet*2 if f==1 else jet*.8; h=2.85; g.box(0,0,z,W,Dd,h,'plaster',pt,0,skip='t')
        if g.D and f==1:
            for i in range(int(W/.62)): 
                for sy in (-1,1): g.box(-W/2+.3+i*.62,sy*(Dd/2-.10),z-.20,.17,.5,.20,'oak',(.8,.8,.8))
        for r,l,dd,front in ((0,W,Dd,1),(pi,W,Dd,0),(pi/2,Dd,W,0),(-pi/2,Dd,W,0)):
            with g.at(0,0,0,r):
                n=max(3,round(l/1.75)); 
                if g.D: xs=framing(g,l,h,z,-dd/2,n,seed+f)
                else: xs=[-l/2+.08+(l-.16)*i/n for i in range(n+1)]
                wins=[i for i in range(n) if (i%2==(1 if n%2 else 0) or (front and n<5 and i!=0))]; fill(g,xs,h,z,-dd/2,pat if front else 'k',wins,seed*7+f*3+int(r*5),shut if front else None)
        z+=h
    # roof
    gw=W if ridge=='x' else Dd; gd=Dd if ridge=='x' else W; g.gable_roof(W,Dd,z,rise,.55,rt,ridge,board=(.95,.9,.86))
    for e in (-1,1):             # gable ends
        with g.at(0,0,0,(pi/2 if ridge=='x' else 0)+(pi if e>0 else 0)):
            hw=gd/2; y=-gw/2; g.poly([V(-hw,y,z),V(hw,y,z),V(0,y,z+rise)],'plaster',pt)
            if g.D:
                for a in (-1,1): g.beam((a*hw*.98,y,z+.12),(0,y,z+rise-.05),.2,.06); g.beam((a*hw*.5,y,z),(a*hw*.5,y,z+rise*.48),.15,.05)
                g.beam((-hw,y,z+.1),(hw,y,z+.1),.2,.07); g.beam((-hw*.55,y,z+rise*.45),(hw*.55,y,z+rise*.45),.16,.06)
            g.window(0,z+.35,.75,1.05,y-.02,seed=seed+9,sill=False)
    if dorm and ridge=='x':
        for i in range(dorm):
            x=W*((i+.5)/dorm-.5)*.82; yy=-Dd*.27; zz=z+rise*(1-.54)-.15
            with g.at(x,yy,0): 
                g.box(0,.55,zz-.1,1.5,2.0,1.45,'plaster',pt,0,skip='bt'); g.window(0,zz+.28,.8,.95,-.45,seed=seed+i*3); g.gable_roof(1.5,2.3,zz+1.35,.95,.22,rt,'y',.12,x=0,y=.45); g.poly([V(-.75,-.452,zz+1.35),V(.75,-.452,zz+1.35),V(0,-.452,zz+2.3)],'plaster',pt)
                if g.D:
                    for q in (-1,1): g.beam((q*.68,-.45,zz-.1),(q*.68,-.45,zz+1.35),.14,.05)
    if ch: g.chimney(W*.30,Dd*.12 if ridge=='x' else Dd*.2,z+rise*.25,rise*.75+1.1)
    if ch>1: g.chimney(-W*.33,Dd*.15,z+rise*.25,rise*.75+.8,.7)
    if turret:
        with g.at(-w/2+.1,-d/2+.1): 
            R=1.65; top=z+.9; g.lathe([(.2,H0-1.3),(R*.7,H0-.55),(R+.08,H0-.05),(R+.08,H0+.15),(R,H0+.15)],'ashlar',W3,20); g.lathe([(R,H0+.15),(R,top)],'plaster',pt,20); g.lathe([(R+.10,top-.1),(R+.45,top-.12),(R*.72,top+1.4),(R*.35,top+3.2),(0,top+5.2)],'slate',rt,20); g.lathe([(.07,top+4.9),(.13,top+5.3),(.05,top+5.5),(0,top+6.3)],'gold',seg=8)
            for a in (-2.6,-1.57,-.5):
                with g.at(0,0,0,a+pi/2): g.window(0,H0+.95,.75,1.35,-R-.0,seed=seed+4); g.window(0,H0+3.7,.7,1.1,-R,seed=seed+2) if nf>2 else None
            if g.D:
                for i in range(10): a=i*pi/5+.3; g.beam((math.cos(a)*R,math.sin(a)*R,H0+.15),(math.cos(a)*R,math.sin(a)*R,top),.13,.05,up=(math.cos(a),math.sin(a),0))
    g.col.append(('b',0,0,w/2+.2,d/2+.2,0,z+rise))
def merlons(g,x0,x1,y,z,d=.55,w=1.0,gap=.75,h=1.15):
    n=max(1,round((x1-x0+gap)/(w+gap))); st=(x1-x0+gap)/n
    for i in range(n): X=x0+st*i+(st-gap)/2; g.box(X,y,z,st-gap,d,h,'ashlar',(1.04,1.02,1),.05,skip='b'); g.box(X,y,z+h,st-gap+.14,d+.14,.14,'ashlar',(1.1,1.08,1.05),.03)
def banner(g,x,y,z,w,h,c=(.16,.30,.75)):
    g.beam((x-w/2-.15,y-.12,z),(x+w/2+.15,y-.12,z),.07,.07,'gold'); n=6; f=lambda t:y-.16-.05*math.sin(t*9)*t
    for i in range(n):
        a,b=i/n,(i+1)/n; q=[V(x-w/2,f(b),z-h*b),V(x+w/2,f(b),z-h*b),V(x+w/2,f(a),z-h*a),V(x-w/2,f(a),z-h*a)]; g.poly(q,'cloth',c,mx=1e9)
        for sx in (-1,1): e=[V(x+sx*w/2-(.10 if sx>0 else 0),f(b)-.012,z-h*b),V(x+sx*w/2+(.10 if sx<0 else 0),f(b)-.012,z-h*b),V(x+sx*w/2+(.10 if sx<0 else 0),f(a)-.012,z-h*a),V(x+sx*w/2-(.10 if sx>0 else 0),f(a)-.012,z-h*a)]; g.poly(e,'cloth',(1.15,.80,.28),mx=1e9)
    g.poly([V(x-w/2,f(1),z-h),V(x,f(1),z-h-w*.45),V(x+w/2,f(1),z-h)],'cloth',c)
    # emblem: a spire under a star
    e=y-.215; zc=z-h*.42; k=w*.30; g.poly([V(x-k*.45,e,zc-k*1.1),V(x+k*.45,e,zc-k*1.1),V(x,e,zc+k*.9)],'cloth',(1.3,.95,.38)); 
    for i in range(4): a=i*pi/2; g.poly([V(x+math.cos(a+.5)*k*.22,e,zc+k*1.5+math.sin(a+.5)*k*.22),V(x+math.cos(a-.5+0)*k*.22,e,zc+k*1.5+math.sin(a-.5)*k*.22),V(x+math.cos(a)*k*.75,e,zc+k*1.5+math.sin(a)*k*.75)][::-1],'cloth',(1.3,.95,.38))
WH=8.6
def wall(g,L=15.6):       # outside is -y
    T=1.5; g.poly([V(-L/2,-T-.55,-3),V(L/2,-T-.55,-3),V(L/2,-T,2.2),V(-L/2,-T,2.2)],'rubble'); g.box(0,0,2.2,L,2*T,WH-2.2,'ashlar',W3,0,skip='bt'); g.box(0,.0,-3,L,2*T-.02,5.2,'rubble',W3,0,skip='bt')
    g.box(0,-T-.02,2.15,L,.22,.22,'ashlar',(1.1,1.08,1.04),.04); g.box(0,0,WH,L,2*T+.5,.3,'ashlar',(1.08,1.06,1.02),.05); g.poly([V(-L/2,-T,WH+.31),V(L/2,-T,WH+.31),V(L/2,T,WH+.31),V(-L/2,T,WH+.31)],'flag')
    for y in (-T-.02,T+.02): merlons(g,-L/2+.2,L/2-.2,y,WH+.3)
    if g.D:
        n=int(L/.9)
        for i in range(n):
            for y in (-T-.12,T+.12): g.box(-L/2+(i+.5)*L/n,y,WH-.42,.30,.36,.42,'ashlar',W3,.03)
    for x in (-L*.36,L*.36):
        for y,r in ((-T,0),(T,pi)):
            with g.at(0,0,0,r): g.box(x,-T-.22,-3,1.5,.7,WH+1.3,'ashlar',(1.03,1.02,1),.06,skip='b'); g.box(x,-T-.18,WH-1.7,1.3,.5,.9,'ashlar',W3,.05,taper=.8)
    for x in (-L*.18,0,L*.18): g.box(x,-T-.01,4.4,.16,.06,1.5,'iron',(.2,.2,.2))
    g.col.append(('b',0,0,L/2,T+.55,0,WH+1.6))
def cone(g,R,z,h,tint=W3,seg=24,fl=.55,fin=1): g.lathe([(R+fl,z-.18),(R+.12,z+h*.10),(R*.62,z+h*.36),(R*.30,z+h*.68),(.06,z+h)],'slate',tint,seg); g.lathe([(R-.2,z-.2),(R+fl,z-.20),(R+fl,z-.10)],'oak',(.7,.7,.7),seg); g.lathe([(.08*fin,z+h-.25),(.24*fin,z+h+.05*fin),(.08*fin,z+h+.3*fin),(.17*fin,z+h+.6*fin),(.05*fin,z+h+.85*fin),(0,z+h+2.0*fin)],'gold',seg=10)
def corbels(g,R,z,n,t=.35):
    if g.D:
        for i in range(n):
            a=2*pi*i/n
            with g.at(0,0,0,a): g.box(0,-R-t/2+.05,z,.34,t+.2,.5,'ashlar',W3,.04)
def ring_windows(g,R,z,n,w,h,a0=0,lit=1,frame='ashlar',seed=0):
    for i in range(n):
        with g.at(0,0,0,a0+2*pi*i/n): g.window(0,z,w,h,-R-.0,frame=frame,arched=True,sill=False,lit=lit,seed=seed+i)
def crenel(g,R,z,n):
    for i in range(n):
        with g.at(0,0,0,2*pi*i/n): g.box(0,-R+.25,z,2*pi*R/n*.58,.5,1.05,'ashlar',(1.04,1.02,1),.05,skip='b')
def wtower(g,H=13.5,R=4.3,roof=True):
    g.lathe([(R+.9,-3),(R+.75,.4),(R+.25,2.4)],'rubble',W3,28); g.lathe([(R+.38,2.4),(R+.38,2.7),(R,2.75),(R,H-1.6),(R+.55,H-.6),(R+.6,H),(R+.6,H+.32),(R-.4,H+.32)],'ashlar',W3,28); corbels(g,R,H-1.15,20,.55); crenel(g,R+.55,H+.3,14)
    ring_windows(g,R,5.2,4,.7,1.9,pi/4); ring_windows(g,R,9.2,8,.7,1.9,0,seed=3)
    if roof: g.lathe([(R-.5,H+.3),(R-.5,H+2.6)],'ashlar',W3,28); ring_windows(g,R-.5,H+.75,8,.6,1.35,pi/8,seed=5); cone(g,R-.35,H+2.7,8.2,fl=.75)
    else: g.lathe([(R-.4,H+.32),(0,H+.34)],'flag',W3,28)
    g.col.append(('c',0,0,R+.7,H+10))
def gate(g):              # outside is -y
    L=15.6; aw,ah=6.4,6.9; D=5.2; H=11.5; A=g.arch(9.4,H,D,aw,ah,'ashlar',point=.12,z=-0); g.ring_stones(A,-D/2,0,.75,.2,'marble',(1,.98,.95),.12)
    with g.at(0,0,0,pi): g.ring_stones(A,-D/2,0,.75,.2,'marble',(1,.98,.95),.12)
    g.box(0,0,H,9.8,D+.5,.32,'ashlar',(1.08,1.06,1.02),.05)
    for y in (-D/2,D/2): merlons(g,-3.0,3.0,y,H+.3,w=.9,gap=.65)
    if g.D:
        for i in range(9): g.box(-3.0+i*.75,-D/2+1.1,5.0,.09,.09,2.0,'iron')      # raised portcullis
        for z in (5.15,5.7,6.3): g.box(0,-D/2+1.1,z,6.0,.08,.09,'iron')
        for sx in (-1,1):
            with g.at(sx*3.1,D/2-1.0,0,sx*1.45): 
                g.box(-sx*1.45,0,.05,2.9,.16,5.2,'oak',(.9,.85,.8),.02,grain=(0,0,1))
                for z in (.8,2.6,4.4): g.box(-sx*1.45,0,z,2.7,.24,.14,'iron')
    for sx in (-1,1):
        with g.at(sx*6.1,-.3): 
            R=3.0; h=14.5; g.lathe([(R+.7,-3),(R+.55,.4),(R+.2,2.2)],'rubble',W3,24); g.lathe([(R+.3,2.2),(R+.3,2.5),(R,2.55),(R,h-1.4),(R+.5,h-.5),(R+.55,h),(R+.55,h+.3),(R-.3,h+.3)],'ashlar',W3,24); corbels(g,R,h-1.0,16,.5); crenel(g,R+.5,h+.3,11); g.lathe([(R-.35,h+.3),(R-.35,h+2.2)],'ashlar',W3,24); ring_windows(g,R-.35,h+.65,6,.6,1.2,seed=2); cone(g,R-.25,h+2.3,8.5,fl=.7)
            ring_windows(g,R,10.2,6,.65,1.8,0,seed=1)
            for r in (0,pi):
                with g.at(0,0,0,r): banner(g,0,-R-.05,9.4,1.7,4.6)
    # crest over the arch
    for r in (0,pi):
        with g.at(0,0,0,r):
            g.lathe([(1.15,0),(1.15,.18),(.95,.26),(0,.26)],'gold',seg=20) if 0 else None
            g.box(0,-D/2-.1,8.35,2.4,.25,2.4,'marble',W3,.08); g.poly([V(-.45,-D/2-.26,8.6),V(.45,-D/2-.26,8.6),V(0,-D/2-.26,10.1)],'gold'); 
            for i in range(8): a=i*pi/4; k=.42 if i%2==0 else .26; g.poly([V(math.cos(a-.35)*.12,-D/2-.27,10.25+math.sin(a-.35)*.12),V(math.cos(a)*k,-D/2-.27,10.25+math.sin(a)*k),V(math.cos(a+.35)*.12,-D/2-.27,10.25+math.sin(a+.35)*.12)],'gold')
    for sx in (-1,1): g.col+= [('c',sx*6.1,-.3,3.6,24),('b',sx*3.95,0,.75,D/2,0,H)]; g.col.append(('b',sx*7.4,0,.6,2,0,9))
GT=(1.0,1.0,1.0)
def fins(g,R0,R1,z0,z1,n,th=.35,a0=0,lay='ashlar'):      # tapering ribs up a tower
    for i in range(n):
        with g.at(0,0,0,a0+2*pi*i/n):
            q=[V(0,-R0-.9,z0),V(0,-R0+.3,z0),V(0,-R1+.3,z1),V(0,-R1-.12,z1)]
            for sx in (-1,1): p=[a+V(sx*th/2,0,0) for a in q]; g.poly(p if sx>0 else p[::-1],lay,W3)
            f=[V(-th/2,-R0-.9,z0),V(th/2,-R0-.9,z0),V(th/2,-R1-.12,z1),V(-th/2,-R1-.12,z1)]; g.poly(f,lay,W3)
def balcony(g,R,z,n,out=1.1):
    g.lathe([(R-.1,z-1.3),(R+out*.45,z-.55),(R+out,z-.18),(R+out,z+.12),(R-.2,z+.12)],'marble',W3,28); g.lathe([(R+out-.10,z+.95),(R+out+.06,z+.97),(R+out+.06,z+1.12),(R+out-.22,z+1.12),(R+out-.22,z+.95)],'marble',W3,28); g.lathe([(R+out+.02,z-.16),(R+out+.05,z-.12),(R+out+.05,z+.04),(R+out+.0,z+.08)],'gold',seg=28)
    if g.D:
        for i in range(n): a=2*pi*i/n; g.lathe([(.09,z+.12),(.06,z+.3),(.11,z+.5),(.05,z+.75),(.09,z+.95)],'marble',W3,6,math.cos(a)*(R+out-.08),math.sin(a)*(R+out-.08))
def goldband(g,R,z,h=.35): g.lathe([(R,z),(R+.12,z+.05),(R+.12,z+h-.05),(R,z+h)],'gold',seg=28)
def spire(g):
    # base hall with portals
    g.lathe([(10.6,-1),(10.6,.35),(10.0,.35),(10.0,.7),(9.4,.7),(9.4,1.05),(8,1.05)],'flag',W3,8,smooth=False,a0=pi/8)
    g.lathe([(8.0,1.0),(7.6,3.0),(7.0,14.0),(7.5,15.0),(7.7,15.4)],'ashlar',W3,32); 
    for i in range(4):
        with g.at(0,0,0,i*pi/2):
            with g.at(0,-7.5,1.05): 
                A=g.arch(5.2,8.6,2.6,2.9,6.2,'marble',W3,point=.35,back=False); g.ring_stones(A,-1.3,0,.5,.2,'gold',W3,.10); g.poly([V(-1.45,-.42,0),V(1.45,-.42,0),V(1.45,-.42,6.4),V(-1.45,-.42,6.4)],'glass',(1.6,1.9,2.6),uvs=[(0,0),(1.6,0),(1.6,3.4),(0,3.4)]); g.box(0,.0,8.6,5.6,3.0,.35,'marble',W3,.06); g.poly([V(-2.8,-1.5,8.95),V(2.8,-1.5,8.95),V(0,-1.5,11.6)],'marble'); 
                for sx in (-1,1): g.poly([V(sx*2.9,-1.6,8.9),V(sx*2.9,1.6,8.9),V(0,1.6,11.8),V(0,-1.6,11.8)][::sx],'slate'); g.lathe([(.34,0),(.34,.4),(.26,.5),(.24,5.6),(.36,5.9),(.36,6.2)],'marble',W3,12,sx*2.15,-1.65); g.lathe([(.38,5.6),(.42,5.75),(.42,6.0),(.36,6.2)],'gold',seg=12,x=sx*2.15,y=-1.65); g.box(sx*2.15,-1.5,6.2,.8,.7,2.4,'marble',W3,.05)
        with g.at(0,0,0,i*pi/2+pi/4):          # flying buttresses
            g.box(0,-11.2,-1,1.5,2.2,8.5,'ashlar',W3,.08,skip='b'); g.box(0,-11.2,7.5,1.8,2.5,.4,'marble',W3,.06); g.lathe([(.62,7.9),(.5,8.6),(.12,11.8),(0,12.6)],'slate',seg=8,y=-11.2,smooth=False); g.lathe([(.1,12.3),(.2,12.6),(0,13.4)],'gold',seg=8,y=-11.2)
            n=7 if g.D else 3; P=[(-10.4+ (10.4-6.6)*k/n, 6.4+6.6*math.sin(k/n*pi/2)) for k in range(n+1)]
            for k in range(n): a,b=P[k],P[k+1]; g.beam((0,a[0],a[1]),(0,b[0],b[1]),.8,.75,'ashlar',up=(0,-.4,1))
            g.window(0,3.2,1.3,4.2,-7.35,frame='marble',arched=True,sill=False,lit=1.3)
    balcony(g,7.2,15.6,40,1.3); goldband(g,7.0,13.0)
    # shaft
    g.lathe([(6.2,15.6),(5.6,28),(5.3,41),(5.8,42.2)],'ashlar',W3,32); fins(g,6.0,5.3,15.7,41,8,.5,pi/8,'marble'); 
    for z,h,w in ((18.2,6.2,1.25),(27.4,5.4,1.1),(35.2,4.4,1.0)): R=6.2-(z-15.6)*.042+.05; ring_windows(g,R+.02,z,8,w,h,0,1.5,'marble',seed=int(z))
    for z in (25.8,34.2): goldband(g,5.72-(z-26)*.03,z)
    balcony(g,5.5,42.6,34,1.5)
    for i in range(8):           # pinnacles round the crown
        a=i*pi/4+pi/8; x,y=math.cos(a)*6.6,math.sin(a)*6.6; g.lathe([(.55,41.8),(.55,46.2),(.72,46.5),(.42,47.2),(.08,50.6),(0,51.6)],'marble',W3,8,x,y,smooth=False); g.lathe([(.1,50.4),(.22,50.7),(0,51.9)],'gold',seg=6,x=x,y=y)
    g.lathe([(4.4,42.6),(3.6,52),(3.35,62),(4.0,63)],'marble',W3,28); fins(g,4.3,3.35,42.8,62,8,.34,0,'marble'); ring_windows(g,4.14,45.2,8,.85,5.0,pi/8,1.6,'gold',seed=2); ring_windows(g,3.56,54.4,8,.72,5.0,pi/8,1.6,'gold',seed=4); goldband(g,3.62,52.0); goldband(g,3.38,60.8)
    balcony(g,3.9,63.4,26,1.1); g.lathe([(3.2,63.4),(2.5,70),(3.1,71)],'marble',W3,24); ring_windows(g,3.02,65,6,.75,3.8,0,1.6,'gold',seed=1)
    # crown: eight curved horns hold the heart crystal
    g.lathe([(3.3,71),(3.7,71.5),(3.7,71.9),(0,72.1)],'gold',seg=24)
    for i in range(6):
        with g.at(0,0,0,i*pi/3):
            n=9 if g.D else 4; P=[]
            for k in range(n+1): t=k/n; P.append((-(3.2+1.9*math.sin(t*pi*.92)-2.6*t*t),71.6+13.5*t,.55*(1-t)**.8+.05))
            for k in range(n):
                (y0,z0,r0),(y1,z1,r1)=P[k],P[k+1]
                for q in range(4):
                    a0,a1=q*pi/2+pi/4,q*pi/2+3*pi/4; f=lambda y,z,r,a:V(math.cos(a)*r,y+math.sin(a)*r*1.3,z); g.poly([f(y0,z0,r0,a0),f(y0,z0,r0,a1),f(y1,z1,r1,a1),f(y1,z1,r1,a0)][::-1],'marble' if k%3 else 'gold',W3)
    g.col+=[('c',0,0,9.0,90)]+[('b',*[math.cos(i*pi/2-pi/4)*11.2,math.sin(i*pi/2-pi/4)*11.2],1.3,1.3,pi/4,9) for i in range(4)]
def mtower(g,kind=0):     # the four tower houses of the mages
    H=[34,40][kind]; R=4.4; g.lathe([(R+1.5,-2),(R+1.3,.6),(R+.4,2.6)],'rubble',W3,28); g.lathe([(R+.55,2.6),(R+.55,2.95),(R,3.0),(R*.86,12),(R*.80,H*.6),(R*.98,H*.6+1.4)],'ashlar',W3,28); 
    with g.at(0,-R-.05,.0): 
        A=g.arch(3.4,4.9,1.6,1.7,3.6,'ashlar',W3,point=.2,back=False); g.ring_stones(A,-.8,0,.34,.16,'marble',W3,.08); g.poly([V(-.85,.2,0),V(.85,.2,0),V(.85,.2,3.7),V(-.85,.2,3.7)],'oak',(.6,.7,1),grain=(0,0,1)); g.gable_roof(1.9,3.6,4.9,1.5,.2,W3,'y',.14,y=.3); g.poly([V(-1.8,-.82,4.9),V(1.8,-.82,4.9),V(0,-.82,6.4)],'ashlar')
    for k,(z,h) in enumerate(((7.5,2.6),(12.5,2.8),(H*.6-4.0,2.6))): ring_windows(g,R*(.92-.04*k),z,5,.85,h,.4+k*.6,1.3,seed=k*4)
    goldband(g,R*.845,H*.42); balcony(g,R*.9,H*.6+1.8,26,1.2); z=H*.6+1.8; g.lathe([(R*.72,z),(R*.62,H-1),(R*.80,H)],'marble',W3,24); ring_windows(g,R*.695,z+1.2,6,.8,4.0,0,1.5,'gold'); goldband(g,R*.64,H-2.2)
    # a small side turret
    with g.at(R*.92,.6): g.lathe([(.2,10),(1.2,12),(1.5,12.6),(1.5,18.5)],'ashlar',W3,16); ring_windows(g,1.5,15,5,.5,1.6,.3); cone(g,1.45,18.6,5.2,fl=.4,seg=16,fin=.6)
    if kind==0: g.lathe([(R*.86,H),(R*.86,H+.4)],'gold',seg=24); cone(g,R*.80,H+.5,14,fl=.9,seg=28,fin=1.2)
    else:
        g.lathe([(R*.88,H),(R*.95,H+.4),(0,H+.6)],'gold',seg=24)
        for i in range(4):
            with g.at(0,0,0,i*pi/2+pi/4):
                n=8 if g.D else 4; P=[(-(2.9+1.5*math.sin(t*pi*.95)-2.3*t*t),H+.3+8.5*t,.42*(1-t)**.8+.04) for t in [k/n for k in range(n+1)]]
                for k in range(n):
                    (y0,z0,r0),(y1,z1,r1)=P[k],P[k+1]
                    for q in range(4): a0,a1=q*pi/2+pi/4,q*pi/2+3*pi/4; f=lambda y,z,r,a:V(math.cos(a)*r,y+math.sin(a)*r*1.3,z); g.poly([f(y0,z0,r0,a0),f(y0,z0,r0,a1),f(y1,z1,r1,a1),f(y1,z1,r1,a0)][::-1],'marble',W3)
    g.col+=[('c',0,0,R+1.0,H+10),('b',0,-R-.5,1.8,.7,0,6)]
def column(g,x,y,z,r,h):
    g.box(x,y,z,r*2.9,r*2.9,.28,'marble',W3,.04); g.lathe([(r*1.32,z+.28),(r*1.32,z+.42),(r*1.1,z+.58),(r,z+.7),(r*.97,z+h*.4),(r*.86,z+h-.9)],'marble',W3,20,x,y); g.lathe([(r*.88,z+h-.95),(r*.95,z+h-.85),(r*.9,z+h-.75),(r*1.15,z+h-.45),(r*1.42,z+h-.2)],'gold',seg=16,x=x,y=y); g.box(x,y,z+h-.24,r*2.9,r*2.9,.24,'marble',W3,.04)
def steps(g,w,n,rise,run,y0,z0=0,lay='flag'):      # flight climbing toward +y, foot at y0
    for i in range(n): g.box(0,y0+run*i+ (n-i)*run/2,z0+rise*i-(.0),w,(n-i)*run,rise,lay,(1.05,1.03,1),.03,skip='b')
def hall(g):          # the auction hall, front toward -y ; 36 x 24
    P=1.2; g.box(0,0,-2,38,26,2+P,'ashlar',W3,.08,skip='b'); g.poly([V(-19,-13,P+.01),V(19,-13,P+.01),V(19,13,P+.01),V(-19,13,P+.01)],'flag'); 
    with g.at(0,0): steps(g,20,4,.3,.55,-13-4*.55)
    H=9.5; B=-7.0; g.box(0,2.6,P,35,19.0,H,'marble',(1,.985,.96),0,skip='bt'); 
    for x in [-15.4,-11.0,-6.6,-2.2,2.2,6.6,11.0,15.4]: column(g,x,-11.4,P,.62,H-.3)
    z=P+H-.3; g.box(0,-2.2+.6,z,36.5,22.4+1.5,1.0,'marble',W3,.08); g.box(0,-2.2+.6,z+1.0,37.3,23.2+1.5,.35,'marble',(1.03,1.02,1),.08); g.box(0,-2.2+.6,z+.32,36.62,24.05,.36,'gold',W3,.03); g.box(0,2.6,z,36.5,21.0,1.35,'marble',W3,0)
    zt=z+1.35
    # pediment
    a=11.0; hp=4.4; y=-13.4; g.poly([V(-a,y,zt),V(a,y,zt),V(0,y,zt+hp)],'marble',(.98,.97,.95)); 
    for q in (-1,1): g.beam((q*(a+.6),y,zt+.05),(0,y,zt+hp+.25),.55,.5,'marble'); 
    g.gable_roof(17,2*a+.2,zt,hp,.1,W3,'y',.25,board=(1.6,1.6,1.6),y=-4.8)
    for i in range(16): t=i*pi/8; k=1.35 if i%2==0 else .95; g.poly([V(math.cos(t-.2)*.55,y-.12,zt+1.65+math.sin(t-.2)*.55),V(math.cos(t)*k,y-.16,zt+1.65+math.sin(t)*k),V(math.cos(t+.2)*.55,y-.12,zt+1.65+math.sin(t+.2)*.55)],'gold')
    n=20; g.poly([V(math.cos(-2*pi*i/n)*.72,y-.2,zt+1.65+math.sin(-2*pi*i/n)*.72) for i in range(n)][::-1],'gold',(1.15,1.1,1))
    # wings: hipped slate roofs
    for q in (-1,1):
        x0,x1=q*9.5,q*18.6; ya,yb=-7.6,13.0; zr=zt+3.4; m=(ya+yb)/2; r=[V(x1,ya,zt),V(x1,yb,zt),V(x0,yb,zt),V(x0,ya,zt)]; c0,c1=V((x0+x1)/2,ya+4,zr),V((x0+x1)/2,yb-4,zr)
        for p in ([r[0],r[1],c1,c0],[r[2],r[3],c0,c1],[r[1],r[2],c1],[r[3],r[0],c0]): p=p if q>0 else p[::-1]; g.poly(p,'slate')
    # drum and dome
    zd=zt+.2; g.box(0,3.2,zt,17.5,17.5,1.6,'marble',W3,.1); 
    with g.at(0,3.2): 
        g.lathe([(7.6,zd+1.4),(7.6,zd+5.6),(8.1,zd+5.9),(8.1,zd+6.3),(7.4,zd+6.3)],'marble',W3,36); ring_windows(g,7.6,zd+2.1,12,1.1,2.8,0,1.4,'gold'); 
        for i in range(12): a=i*pi/6+pi/12; g.lathe([(.34,zd+1.4),(.30,zd+1.8),(.27,zd+5.2),(.4,zd+5.7)],'marble',W3,10,math.cos(a)*7.95,math.sin(a)*7.95)
        dm=[(7.45*math.cos(t),zd+6.3+7.2*math.sin(t)) for t in [k*pi/2/9*.93 for k in range(10)]]; g.lathe(dm,'slate',(1.0,1.08,1.15),36,rref=5.2)
        for i in range(12):
            a=i*pi/6; 
            for k in range(9): (r0,z0),(r1,z1)=dm[k],dm[k+1]; g.beam((math.cos(a)*r0,math.sin(a)*r0,z0),(math.cos(a)*r1,math.sin(a)*r1,z1),.26,.12,'gold',up=(math.cos(a),math.sin(a),.6))
        zz=dm[-1][1]; g.lathe([(1.5,zz-.2),(1.5,zz+.2),(1.1,zz+.25),(1.1,zz+2.2),(1.45,zz+2.4)],'marble',W3,16); ring_windows(g,1.1,zz+.4,6,.5,1.5,0,1.6,'gold'); cone(g,1.25,zz+2.45,4.2,fl=.3,seg=16,fin=.9)
    # front wall behind the columns: three great doors and tall windows, and the long counter
    for x,w,h in ((0,3.4,6.4),(-6.4,2.4,5.2),(6.4,2.4,5.2)):
        with g.at(x,-6.9,P): A=g.arch(w+1.6,h+1.4,.5,w,h,'marble',W3,point=.1,back=False); g.ring_stones(A,-.25,0,.4,.2,'gold',W3,.08); g.poly([V(-w/2,.05,0),V(w/2,.05,0),V(w/2,.05,h),V(-w/2,.05,h)],'glass' if x==0 else 'oak',(1.9,1.35,.75) if x==0 else (.75,.6,.5),uvs=[(0,0),(w/1.3,0),(w/1.3,h/1.3),(0,h/1.3)])
    for x in (-13,13): g.window(x,P+1.6,2.2,5.6,-6.92,frame='gold',arched=True,sill=False,lit=1.4)
    for r,l,dd,yy in ((pi/2,19,17.5,2.6),(-pi/2,19,17.5,2.6)):
        with g.at(0,yy,0,r):
            for x in (-6.5,-2.2,2.2,6.5): g.window(x,P+1.6,1.7,5.4,-dd,frame='gold',arched=True,sill=False,lit=1.2); 
            for x in (-8.7,-4.35,0,4.35,8.7): g.box(x,-dd-.2,P,.8,.6,H-.4,'marble',W3,.05)
    with g.at(0,12.1,0,pi):
        for x in (-13,-6.5,0,6.5,13): g.window(x,P+1.8,1.7,5.0,0,frame='ashlar',arched=True,sill=False)
    for x in (-13,-4.4,4.4,13): banner(g,x,-10.72,P+H-1.0,1.5,4.2,(.55,.10,.14) if abs(x)<5 else (.16,.30,.75))
    g.box(0,-9.0,P,7.2,.9,1.05,'oak',(1,.9,.8),.04); g.box(0,-9.0,P+1.05,7.6,1.2,.10,'marble',(.55,.65,.8),.03)
    if g.D:
        for x in (-2.4,0,2.4): g.box(x,-9.48,P+.2,1.9,.06,.7,'oak',(.7,.6,.5),.02); g.lathe([(.18,0),(.18,.03),(.1,.05),(0,.05)],'gold',seg=12,x=x,y=-9.5)
        g.lathe([(.16,P+1.15),(.2,P+1.2),(.06,P+1.3),(.06,P+1.55),(.13,P+1.6),(.13,P+1.75),(0,P+1.8)],'gold',seg=12,x=2.9,y=-9.0)
    g.col+=[('b',0,2.6,17.6,9.6,0,30),('b',0,-9.0,3.7,.55,0,2.3)]+[('c',x,-11.4,.95,12) for x in [-15.4,-11.0,-6.6,-2.2,2.2,6.6,11.0,15.4]]
    g.floor=[('box',0,0,19,13,P)]+[('ramp',0,-14.1,10,1.1,P)]
TR,TZ=25.0,2.4
def terrace(g):       # the raised heart of the city: octagon with four flights of steps
    R=TR/math.cos(pi/8); g.lathe([(R+.35,-2),(R+.35,.4),(R,.5),(R,TZ-.25),(R+.3,TZ-.2),(R+.3,TZ),(R-.7,TZ)],'ashlar',W3,8,smooth=False,a0=pi/8); n=10
    for k in range(8):
        a0,a1=pi/8+k*pi/4,pi/8+(k+1)*pi/4; A,B=V(math.cos(a0),math.sin(a0),0)*R,V(math.cos(a1),math.sin(a1),0)*R; z=V(0,0,TZ+.01)
        for r in range(n):
            f0,f1=r/n,(r+1)/n; q=[A*f0+z,A*f1+z,B*f1+z,B*f0+z]; g.poly(q if r else q[1:3]+[z],'flag',W3) if r else g.poly([z,A*f1+z,B*f1+z],'flag',W3)
        side=k%2==1; L=np.linalg.norm(B-A)       # even sides are the diagonals?
        ang=(a0+a1)/2
        with g.at(0,0,0,ang+pi/2):
            gaps=abs(math.cos(2*ang))>.9          # N,E,S,W: stairs
            hw=6.0; segs=[(-L/2,-hw),(hw,L/2)] if gaps else [(-L/2,L/2)]
            for x0,x1 in segs:
                g.box((x0+x1)/2,-TR+.05,TZ+.85,x1-x0,.36,.16,'marble',W3,.04); g.box((x0+x1)/2,-TR+.05,TZ,x1-x0,.40,.14,'marble',W3,.03)
                m=max(2,int((x1-x0)/.42)) if g.D else 0
                for i in range(m): g.lathe([(.11,TZ+.14),(.06,TZ+.28),(.12,TZ+.46),(.055,TZ+.7),(.1,TZ+.85)],'marble',W3,6,x0+(i+.5)*(x1-x0)/m,-TR+.05)
                for x in (x0,x1): g.box(x,-TR+.05,TZ,.62,.62,1.2,'marble',W3,.05); g.lathe([(.36,TZ+1.2),(.36,TZ+1.3),(.1,TZ+1.38),(.32,TZ+1.7),(.22,TZ+2.0),(0,TZ+2.1)],'marble',W3,12,x,-TR+.05)
            if gaps:
                steps(g,2*hw-.6,8,TZ/8,.55,-TR-8*.55)
                for sx in (-1,1): g.poly([V(sx*hw-.35,-TR-4.7,-1),V(sx*hw+.35,-TR-4.7,-1),V(sx*hw+.35,-TR-4.7,.7),V(sx*hw-.35,-TR-4.7,.7)],'ashlar'); 
                for sx in (-1,1):
                    x=sx*hw
                    for e in (-1,1): q=[V(x+e*.35,-TR-4.7,-1),V(x+e*.35,-TR,-1),V(x+e*.35,-TR,TZ+.5),V(x+e*.35,-TR-4.7,.7)]; g.poly(q if e>0 else q[::-1],'ashlar')
                    g.poly([V(x-.42,-TR-4.8,.7),V(x+.42,-TR-4.8,.7),V(x+.42,-TR,TZ+.5),V(x-.42,-TR,TZ+.5)],'marble'); g.box(x,-TR-5.1,-1,1.1,1.1,2.4,'marble',W3,.06,skip='b')
                    g.col.append(('b',*rot(x,-TR-2.5,ang+pi/2),.45,2.9,ang+pi/2,1.6))
                    g.floor=getattr(g,'floor',[])
            for x0,x1 in segs: g.col.append(('b',*rot((x0+x1)/2,-TR+.05,ang+pi/2),(x1-x0)/2,.3,ang+pi/2,TZ+1.2))
    g.floor=[('oct',0,0,TR,0,TZ)]+[('ramp4',0,-TR-2.2,5.6,2.2,TZ)]
def rot(x,y,a): return (x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a))
def fountain(g):
    g.lathe([(4.9,-.5),(4.9,.18),(4.55,.18),(4.55,.36),(4.2,.36),(4.2,.95),(4.35,1.0),(4.35,1.18),(3.75,1.18),(3.75,.25)],'marble',W3,8,smooth=False,a0=pi/8); g.lathe([(1.0,.2),(.75,.6),(.5,1.3),(.55,2.0),(2.1,2.45),(2.25,2.62),(2.0,2.62),(.5,2.3),(.36,2.4),(.32,3.4),(1.15,3.75),(1.22,3.88),(1.0,3.88),(.3,3.6),(.22,4.4),(.34,4.6)],'marble',W3,24); g.lathe([(2.24,2.48),(2.32,2.52),(2.32,2.60),(2.24,2.64)],'gold',seg=24); g.lathe([(1.2,3.78),(1.28,3.81),(1.28,3.88),(1.2,3.9)],'gold',seg=20); g.col.append(('c',0,0,4.75,4))
def stall(g,k=0):
    c=[((.75,.12,.12),(.95,.9,.8)),((.12,.32,.70),(.95,.9,.8)),((.15,.45,.22),(.95,.85,.55))][k]; w,d=3.2,2.0
    for x in (-w/2,w/2):
        for y,h in ((-d/2,2.35),(d/2,2.75)): g.box(x,y,0,.11,.11,h,'oak',W3,.012)
    g.box(0,-d/2+.25,.85,w,.95,.09,'oak',(1.1,1,.95),.015); g.box(0,-d/2-.18,.12,w,.05,.75,'oak',W3,.01); g.box(0,.55,.45,w*.9,.55,.07,'oak')
    n=8
    for i in range(n):
        x0,x1=-w/2-.3+(w+.6)*i/n,-w/2-.3+(w+.6)*(i+1)/n; cc=c[i%2]; q=[V(x0,-d/2-.55,2.18),V(x1,-d/2-.55,2.18),V(x1,d/2+.25,2.86),V(x0,d/2+.25,2.86)]; g.poly(q,'cloth',cc); g.poly([p-V(0,0,.02) for p in q][::-1],'cloth',tuple(t*.7 for t in cc)); m=(x0+x1)/2; g.poly([V(x0,-d/2-.55,1.98),V(m,-d/2-.55,1.88),V(x1,-d/2-.55,1.98),V(x1,-d/2-.55,2.18),V(x0,-d/2-.55,2.18)],'cloth',cc)
    if g.D:
        random.seed(k+20)
        for i in range(4):
            X=-w/2+.42+i*.79; g.box(X,-d/2+.2,.94,.68,.7,.14,'oak',(1.2,1.05,.95),.015); P=[[(.9,.25,.15),(.95,.6,.15),(.35,.6,.2),(.85,.75,.3)],[(.75,.55,.3),(.6,.4,.22),(.9,.8,.6),(.4,.25,.15)],[(.5,.3,.8),(.25,.6,.85),(.9,.4,.6),(.3,.75,.55)]][k][i]
            for j in range(11): r=.075; a,b=random.uniform(-.24,.24),random.uniform(-.25,.25); g.lathe([(0,-r+.0),(r*.8,-r*.5),(r,0),(r*.7,r*.7),(0,r)] if 0 else [(r*.7,1.05),(r,1.05+r),(r*.6,1.05+r*1.8),(0,1.05+r*2)],'cloth',tuple(min(1.2,p*random.uniform(.8,1.2)) for p in P),7,X+a,-d/2+.2+b)
    g.col.append(('b',0,-.1,w/2+.1,d/2+.1,0,2.4))
def barrel(g,x,y,s=1,z=0): 
    with g.at(x,y,z,random.random()*6,s): g.lathe([(.27,0),(.34,.25),(.36,.45),(.34,.65),(.27,.9)],'oak',W3,14); g.lathe([(.27,.88),(0,.88)],'oak',(.8,.8,.8),14); [g.lathe([(r,h),(r+.015,h+.01),(r+.015,h+.06),(r,h+.07)],'iron',seg=14) for r,h in ((.315,.14),(.36,.40),(.32,.70))]
def crate(g,x,y,s=.8,z=0,r=0):
    with g.at(x,y,z,r): g.box(0,0,0,s,s,s*.9,'oak',(1.15,1.05,.95),.015); [g.box(a*s*.47,b*s*.47,0,.08,.08,s*.92,'oak',(.8,.75,.7)) for a in (-1,1) for b in (-1,1)] if g.D else None; [g.box(0,b*s*.5,h*s,s*1.02,.05,.09,'oak',(.8,.75,.7)) for b in (-1,1) for h in (0,.8)] if g.D else None
def goods(g,k=0):
    random.seed(40+k); barrel(g,-.6,.2); barrel(g,.15,.45,.95); crate(g,.75,-.1,.85,0,.3); crate(g,.7,-.05,.6,.77,.7) if k else crate(g,-.2,-.5,.6,0,.9)
    for i in range(3): x,y=-.9+i*.55,-.55-.1*(i%2); g.lathe([(.22,0),(.30,.14),(.26,.38),(.12,.50),(.16,.58),(0,.56)],'cloth',(.72,.60,.42),10,x,y) if i!=1 or k else None
    g.col.append(('c',0,0,.95,1.2))
def cart(g):
    g.box(0,0,.72,1.5,2.6,.09,'oak',W3,.01,grain=(0,1,0)); [g.box(x,0,.8,.06,2.6,.42,'oak',W3,.01,grain=(0,1,0)) for x in (-.75,.75)]; [g.box(0,y,.8,1.5,.06,.42,'oak') for y in (-1.3,1.3)]; [g.beam((x,-1.2,.72),(x*.8,-3.1,.55),.08,.08,'oak',up=(0,0,1)) for x in (-.55,.55)]
    for sx in (-1,1):
        for i in range(14):
            a,b=i*pi/7,(i+1)*pi/7; g.beam((sx*.92,.2+math.cos(a)*.6,.6+math.sin(a)*.6),(sx*.92,.2+math.cos(b)*.6,.6+math.sin(b)*.6),.1,.1,'oak',up=(sx,0,0)); 
            if i%2==0: g.beam((sx*.95,.2,.6),(sx*.95,.2+math.cos(a)*.56,.6+math.sin(a)*.56),.06,.05,'oak',up=(sx,0,0))
        g.lathe([(.1,0),(.1,.1)],'iron',seg=8)
    random.seed(3); [g.lathe([(.2,.8),(.3,.95),(.27,1.2),(.1,1.32),(0,1.32)],'cloth',(.75,.62,.42),9,random.uniform(-.4,.4),random.uniform(-.9,.9)) for i in range(6)]; g.col.append(('b',0,0,1.05,1.45,0,1.4))
def lamp(g):
    g.lathe([(.34,-.3),(.34,.12),(.24,.2),(.24,.42),(.12,.6),(.08,.9),(.065,3.1),(.12,3.2),(.05,3.3)],'iron',W3,10); g.lathe([(.25,.42),(.27,.46),(.25,.52)],'gold',seg=10); g.lathe([(.09,3.18),(.13,3.22),(.09,3.28)],'gold',seg=10)
    for i in range(4): a=i*pi/2+pi/4; g.beam((math.cos(a)*.10,math.sin(a)*.10,3.28),(math.cos(a)*.27,math.sin(a)*.27,3.52),.035,.03,'iron',up=(math.cos(a),math.sin(a),.3)); g.beam((math.cos(a)*.27,math.sin(a)*.27,3.52),(math.cos(a)*.22,math.sin(a)*.22,4.15),.03,.03,'iron',up=(math.cos(a),math.sin(a),0))
    g.lathe([(.36,4.12),(.22,4.3),(.08,4.45),(.11,4.52),(0,4.8)],'iron',W3,10); g.col.append(('c',0,0,.36,4))
def bench(g): 
    [g.box(x,0,0,.22,.5,.44,'marble',W3,.03) for x in (-.75,.75)]; g.box(0,0,.44,2.0,.58,.10,'marble',W3,.03); g.col.append(('b',0,0,1.0,.3,0,.6))
def planter(g):
    g.box(0,0,0,2.4,2.4,.62,'ashlar',W3,.06); g.box(0,0,.62,2.6,2.6,.12,'marble',W3,.04); g.box(0,0,.70,2.1,2.1,.08,'rubble',(.5,.38,.26)); random.seed(8)
    for i in range(46): 
        c=random.choice([(.24,.42,.12),(.30,.50,.15),(.20,.36,.11),(.95,.55,.7),(.75,.6,1),(1,.9,.5)]); s=random.uniform(.13,.24); g.box(random.uniform(-.9,.9),random.uniform(-.9,.9),.74,s,s,random.uniform(.14,.34),'cloth',c,.05,taper=.55)
    g.col.append(('b',0,0,1.35,1.35,0,1.1))
def obelisk(g): 
    g.box(0,0,-.5,4.4,4.4,.85,'flag',W3,.06,skip='b'); g.box(0,0,.35,3.2,3.2,.4,'flag',W3,.05); g.box(0,0,.75,1.9,1.9,1.5,'marble',W3,.06); g.box(0,0,2.25,2.2,2.2,.22,'gold',W3,.04); g.box(0,0,2.47,1.4,1.4,7.0,'marble',W3,.04,taper=.62); 
    for i in range(4):
        with g.at(0,0,0,i*pi/2): g.poly([V(-.3,-.965,1.1),V(.3,-.965,1.1),V(0,-.965,2.0)],'gold')
    g.col.append(('b',0,0,2.0,2.0,0,8))
def board(g): 
    [g.box(x,0,0,.14,.14,2.4,'oak',W3,.02) for x in (-1.1,1.1)]; g.box(0,0,.9,2.1,.08,1.2,'oak',(1.1,1,.9),.01); g.gable_roof(2.4,.5,2.35,.4,.15,W3,'x',.08); random.seed(5)
    [g.box(random.uniform(-.8,.8),-.06,random.uniform(1.0,1.6),.3,.02,.38,'cloth',(1.1,1.0,.78)) for i in range(7)]; g.col.append(('b',0,0,1.2,.2,0,2.4))
def crystal(g,h=1.0):      # used by the glow material; unit height
    random.seed(2); P=[(.16,0),(.30,.28),(.26,.62),(0,1.0)]; n=6
    for j in range(n):
        a,b=2*pi*j/n,2*pi*(j+1)/n; f=lambda r,z,t:V(math.cos(t)*r*(1+.12*math.sin(t*3)),math.sin(t)*r,z*h)
        g.poly([V(0,0,-.12*h),f(.16,0,b),f(.16,0,a)],'marble')
        for (r0,z0),(r1,z1) in zip(P,P[1:]): g.poly([f(r0,z0,a),f(r0,z0,b),f(r1,z1,b),f(r1,z1,a)] if r1 else [f(r0,z0,a),f(r0,z0,b),V(0,0,z1*h)],'marble',mx=1e9)
def ring(g): 
    n=64; prof=[(1.0,-.05),(1.05,0),(1.0,.05),(.955,.03),(.955,-.03)]
    for j in range(n):
        a,b=2*pi*j/n,2*pi*(j+1)/n; wob=lambda t:1
        for k in range(5): (r0,z0),(r1,z1)=prof[k],prof[(k+1)%5]; f=lambda r,z,t:V(math.cos(t)*r,math.sin(t)*r,z); g.poly([f(r0,z0,a),f(r0,z0,b),f(r1,z1,b),f(r1,z1,a)],'gold',(1,1,1) if k!=3 else (0,0,0),mx=1e9)
P1,P2,P3,P4=(1,1,1),(1.02,.93,.82),(.92,.97,1.02),(1.05,1.0,.86)
R1,R2,R3=(1,1,1),(.86,1.0,1.02),(1.05,.96,1.12)
ASSETS=dict(
 houseA=lambda g:house(g,8.4,7.4,2,1,'x',3.6,P1,R1,'ashlar',.32,'k',2,ch=1), houseB=lambda g:house(g,7.2,8.2,3,2,'y',4.0,P2,R2,'rubble',.30,'x',ch=1), houseC=lambda g:house(g,11.4,8.0,2,3,'x',3.9,P4,R1,'ashlar',.34,'n',3,ch=2),
 houseD=lambda g:house(g,6.2,7.2,3,4,'y',3.8,P3,R3,'ashlar',.26,'k',ch=1), houseE=lambda g:house(g,9.2,8.4,2,5,'x',3.8,P2,R3,'rubble',.32,'x',1,turret=True), houseF=lambda g:house(g,12.6,9.0,3,6,'x',4.4,P1,R2,'ashlar',.34,'n',3,turret=True,ch=2),
 shopA=lambda g:house(g,8.8,7.4,2,7,'x',3.6,P4,R1,'ashlar',.32,'x',2,shop=('hammer',(.70,.13,.10),(.95,.9,.8))), shopB=lambda g:house(g,8.0,7.8,2,8,'y',4.0,P1,R3,'rubble',.32,'k',shop=('potion',(.36,.16,.62),(.95,.9,.8))), shopC=lambda g:house(g,8.4,7.4,3,9,'y',4.0,P2,R1,'ashlar',.28,'n',shop=('bread',(.12,.42,.24),(.98,.9,.6))),
 shopD=lambda g:house(g,8.8,7.6,2,10,'x',3.7,P3,R2,'ashlar',.32,'x',2,shop=('sword',(.10,.26,.62),(.95,.9,.8))), shopE=lambda g:house(g,7.6,7.6,3,11,'y',4.0,P4,R3,'rubble',.28,'k',shop=('scroll',(.62,.42,.10),(.95,.9,.8)),turret=True),
 wall=wall,gate=gate,wtower=wtower,spire=spire,mtowerA=lambda g:mtower(g,0),mtowerB=lambda g:mtower(g,1),hall=hall,terrace=terrace,fountain=fountain,stallA=lambda g:stall(g,0),stallB=lambda g:stall(g,1),stallC=lambda g:stall(g,2),goodsA=lambda g:goods(g,0),goodsB=lambda g:goods(g,1),cart=cart,lamp=lamp,bench=bench,planter=planter,obelisk=obelisk,board=board,crystal=crystal,ring=ring)
