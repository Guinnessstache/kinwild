import bpy,bmesh,math,sys,random
from mathutils import Vector,Matrix
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=16
# ---------- materials ----------
def mat(name,build):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n.get('Principled BSDF') or next(x for x in n if x.type=='BSDF_PRINCIPLED');build(n,l,b);return m
def noise(n,l,scale,detail=6,stretch=None,rough=.6):
    t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=scale;t.inputs['Detail'].default_value=detail;t.inputs['Roughness'].default_value=rough
    c=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');l.new(c.outputs['Object'],mp.inputs[0]);l.new(mp.outputs[0],t.inputs['Vector'])
    if stretch: mp.inputs['Scale'].default_value=stretch
    return t.outputs[0]
def ramp(n,l,src,stops):
    r=n.new('ShaderNodeValToRGB');e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for q,(p,c) in zip(e,stops): q.position=p;q.color=(*c,1) if len(c)==3 else c
    l.new(src,r.inputs[0]);return r.outputs[0]
def bump(n,l,b,h,s,d=.004):
    q=n.new('ShaderNodeBump');q.inputs['Strength'].default_value=s;q.inputs['Distance'].default_value=d;l.new(h,q.inputs['Height']);l.new(q.outputs[0],b.inputs['Normal'])
def edge(n,l,col,wear,amt=.9):   # worn bright edges, dark crevices
    g=n.new('ShaderNodeNewGeometry');r=ramp(n,l,g.outputs['Pointiness'],[(.512,(0,0,0)),(.575,(1,1,1))]);mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mu=n.new('ShaderNodeMath');mu.operation='MULTIPLY';mu.inputs[1].default_value=amt;l.new(r,mu.inputs[0]);l.new(mu.outputs[0],mx.inputs[0]);l.new(col,mx.inputs[6]);mx.inputs[7].default_value=(*wear,1)
    ao=n.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.03;ao.samples=8;m2=n.new('ShaderNodeMix');m2.data_type='RGBA';m2.blend_type='MULTIPLY';m2.inputs[0].default_value=.85;l.new(mx.outputs[2],m2.inputs[6]);l.new(ramp(n,l,ao.outputs['AO'],[(.2,(.18,.15,.12)),(.9,(1,1,1))]),m2.inputs[7]);return m2.outputs[2]
def wood(c0,c1,axis=2):
    def f(n,l,b):
        st=[26,26,26];st[axis]=1.6;g=noise(n,l,1.6,9,st,.7);c=ramp(n,l,g,[(.32,c0),(.5,tuple((x+y)/2 for x,y in zip(c0,c1))),(.68,c1)]);l.new(edge(n,l,c,tuple(min(1,x*1.7) for x in c1),.6),b.inputs['Base Color']);b.inputs['Roughness'].default_value=.78;bump(n,l,b,g,.55,.003)
    return f
def metal(c,rough=.36,wear=(.85,.86,.88),dent=.35):
    def f(n,l,b):
        a=noise(n,l,14,8);co=ramp(n,l,a,[(.3,tuple(x*.62 for x in c)),(.7,c)]);l.new(edge(n,l,co,wear),b.inputs['Base Color']);b.inputs['Metallic'].default_value=1
        r=n.new('ShaderNodeMapRange');r.inputs['To Min'].default_value=rough+.2;r.inputs['To Max'].default_value=rough-.08;l.new(noise(n,l,30,7),r.inputs[0]);l.new(r.outputs[0],b.inputs['Roughness']);bump(n,l,b,noise(n,l,9,3),dent,.006)
    return f
def paint(c,under,uw=(.6,.6,.62),scr=.60):
    def f(n,l,b):
        a=noise(n,l,7,10,None,.72);k=ramp(n,l,a,[(scr,(0,0,0)),(scr+.035,(1,1,1))]);mx=n.new('ShaderNodeMix');mx.data_type='RGBA';l.new(k,mx.inputs[0]);l.new(ramp(n,l,noise(n,l,20,8),[(.3,tuple(x*.6 for x in c)),(.7,c)]),mx.inputs[6]);mx.inputs[7].default_value=(*under,1);l.new(edge(n,l,mx.outputs[2],uw,.8),b.inputs['Base Color']);b.inputs['Roughness'].default_value=.55;bump(n,l,b,a,.25,.003)
    return f
def leather(c):
    def f(n,l,b):
        a=noise(n,l,60,8);l.new(edge(n,l,ramp(n,l,a,[(.3,tuple(x*.55 for x in c)),(.7,c)]),tuple(min(1,x*1.8) for x in c),.6),b.inputs['Base Color']);b.inputs['Roughness'].default_value=.7;bump(n,l,b,a,.4,.002)
    return f
M=dict(oak=mat('oak',wood((.10,.045,.018),(.36,.19,.085))),oak2=mat('oak2',wood((.07,.032,.014),(.27,.135,.06))),oak3=mat('oak3',wood((.13,.06,.024),(.44,.245,.115))),backw=mat('backw',wood((.09,.045,.02),(.26,.15,.075))),
 iron=mat('iron',metal((.30,.31,.33),.44)),steel=mat('steel',metal((.55,.57,.60),.27,(.95,.95,.96),.22)),brass=mat('brass',metal((.74,.47,.16),.30,(1,.82,.46),.2)),
 red=mat('red',paint((.30,.016,.012),(.22,.11,.05),(.5,.32,.18),.57)),cream=mat('cream',paint((.55,.44,.28),(.22,.12,.06),(.6,.45,.28),.585)),blue=mat('blue',paint((.010,.040,.16),(.36,.37,.40),(.8,.82,.85),.60)),strap=mat('strap',leather((.17,.075,.032))),pad=mat('pad',leather((.10,.05,.025))))
# ---------- helpers (front is -Y, up is +Z) ----------
def obj(name,bm,m,bev=0,seg=2,smooth=True):
    me=bpy.data.meshes.new(name);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);S.collection.objects.link(o)
    for q in (m if isinstance(m,list) else [m]): me.materials.append(M[q])
    if bev:
        d=o.modifiers.new('b','BEVEL');d.width=bev;d.segments=seg;d.limit_method='ANGLE';d.angle_limit=.6
    if smooth:
        for p in me.polygons: p.use_smooth=True
    d=o.modifiers.new('w','WEIGHTED_NORMAL');d.keep_sharp=True;return o
def plate(name,outline,depth,thick,m,bev=.003,inset=None,cells=26,sel=None,off=0):   # a curved plate: outline in x,z ; depth(x,z)= y of the front face
    bm=bmesh.new();xs=[p[0] for p in outline];zs=[p[1] for p in outline];vs=[bm.verts.new((x,0,z)) for x,z in outline];bm.faces.new(vs)
    w,h=max(xs)-min(xs),max(zs)-min(zs);n=cells
    for i in range(1,n):
        x=min(xs)+w*i/n;bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(x,0,0),plane_no=(1,0,0))
    for i in range(1,int(n*h/w)):
        z=min(zs)+h*i/int(n*h/w);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,z),plane_no=(0,0,1))
    r=bmesh.ops.extrude_face_region(bm,geom=bm.faces[:]);back=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)];bs=set(back)
    for v in bm.verts: v.co.y=depth(v.co.x,v.co.z)-off+(thick if v in bs else 0)
    o=obj(name,bm,m,bev,2);return o
def tube(name,pts,m,w,t,depth,closed=True,lift=.004,round_=False):    # a flat band following a line on the face
    bm=bmesh.new();n=len(pts);rings=[]
    for i in range(n):
        a=pts[(i-1)%n] if closed or i else pts[0];b=pts[(i+1)%n] if closed or i<n-1 else pts[-1];dx,dz=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dz) or 1;nx,nz=-dz/L,dx/L;x,z=pts[i];ring=[]
        prof=[(-w/2,t*.55),(-w/2,-lift*.6),(-w*.28,-lift-.001),(0,-lift*1.5),(w*.28,-lift-.001),(w/2,-lift*.6),(w/2,t*.55)]
        for q,y in prof: X,Z=x+nx*q,z+nz*q;ring.append(bm.verts.new((X,depth(x,z)+y,Z)))
        rings.append(ring)
    for i in range(n if closed else n-1):
        A,B=rings[i],rings[(i+1)%n]
        for k in range(len(A)): q=(k+1)%len(A);bm.faces.new((A[k],A[q],B[q],B[k]))
    if not closed: bm.faces.new(rings[0]);bm.faces.new(rings[-1])
    return obj(name,bm,m,.0015,1)
def dome(name,r,h,m,x=0,z=0,y=0,seg=32,rings=8,flat=0,pw=2):
    bm=bmesh.new();prev=None;top=bm.verts.new((x,y-h,z))
    for i in range(1,rings+1):
        a=i/rings;rr=r*math.sin(a*math.pi/2);yy=y-h*math.cos(a*math.pi/2);ring=[bm.verts.new((x+rr*math.cos(t*2*math.pi/seg),yy,z+rr*math.sin(t*2*math.pi/seg))) for t in range(seg)]
        for t in range(seg):
            if prev: bm.faces.new((prev[t],prev[(t+1)%seg],ring[(t+1)%seg],ring[t]))
            else: bm.faces.new((top,ring[(t+1)%seg],ring[t]))
        prev=ring
    return obj(name,bm,m)
def disc(name,r0,r1,t,m,y,x=0,z=0,seg=40):
    bm=bmesh.new();R=[]
    for rr,yy in [(r0,y),(r0+.004,y-t),(r1-.006,y-t),(r1,y-t*.35),(r1,y+.004)]: R.append([bm.verts.new((x+rr*math.cos(k*2*math.pi/seg),yy,z+rr*math.sin(k*2*math.pi/seg))) for k in range(seg)])
    for a,b in zip(R,R[1:]):
        for k in range(seg): bm.faces.new((a[k],a[(k+1)%seg],b[(k+1)%seg],b[k]))
    return obj(name,bm,m)
def rivets(name,pts,r,m,depth,off=.006): return [dome(f'{name}{i}',r,r*.75,m,x,z,depth(x,z)-off,10,3) for i,(x,z) in enumerate(pts)]
def strapbar(name,x0,x1,z,y,m,w=.045,t=.008,arch=.05):
    bm=bmesh.new();R=[];n=14
    for i in range(n+1):
        a=i/n;x=x0+(x1-x0)*a;yy=y+arch*math.sin(a*math.pi)**.7 if 0<a<1 else y;R.append([bm.verts.new((x,yy+dy,z+dz)) for dy,dz in ((0,-w/2),(0,w/2),(t,w/2),(t,-w/2))])
    for a,b in zip(R,R[1:]):
        for k in range(4): bm.faces.new((a[k],a[(k+1)%4],b[(k+1)%4],b[k]))
    bm.faces.new(R[0]);bm.faces.new(R[-1]);return obj(name,bm,m,.002,1)
def grip(name,y,z=0,w=.15,m='strap'):
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=12,radius1=.015,radius2=.015,depth=w,matrix=Matrix.Translation((0,y+.05,z))@Matrix.Rotation(math.pi/2,4,'Y'));a=obj(name,bm,m,.002,1);r=[]
    for s in (-1,1):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation((s*w/2,y+.028,z))@Matrix.Diagonal((.018,.06,.034,1)));r.append(obj(name+str(s),bm,'iron',.003,2))
    return [a]+r
def join(name,obs):
    dg=bpy.context.evaluated_depsgraph_get();out=[]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.convert(target='MESH');bpy.ops.object.join();o=bpy.context.object;o.name=name;return o
circ=lambda r,n=64,x=0,z=0:[(x+r*math.cos(i*2*math.pi/n),z+r*math.sin(i*2*math.pi/n)) for i in range(n)]
# ---------- 1. wooden round shield ----------
def round_():
    R=.325;D=lambda x,z:.34*(x*x+z*z);o=[]
    N=7;w=2*R/N
    for i in range(N):       # separate planks, each cut to the circle
        a=-R+w*i+.0007;b=a+w-.0014;up=[];lo=[]
        for k in range(9): x=a+(b-a)*k/8;h=math.sqrt(max(0,R*R-x*x));up.append((x,h+0));lo.append((x,-h))
        q=[p for p in lo+up[::-1]];q=[p for j,p in enumerate(q) if j==0 or (abs(p[0]-q[j-1][0])+abs(p[1]-q[j-1][1]))>1e-4]
        jig=random.uniform(-.0022,.0022);o.append(plate(f'pl{i}',q,lambda x,z:D(x,z)+jig,.017,['oak','oak3','oak2','oak','oak3','oak2','oak'][i],.0035,cells=5))
    for i,(sx,sz) in enumerate(((1,1),(-1,-1))):     # two painted quarters, laid just over the planks
        pts=[(0,0)]+[(sx*(R-.012)*math.cos(t*math.pi/2/16),sz*(R-.012)*math.sin(t*math.pi/2/16)) for t in range(17)];
        if sx*sz<0: pts=pts[::-1]
        for j in range(N):
            a=-R+w*j+.0016+.0035;b=a+w-.0032-.007;bm=bmesh.new();f=bm.faces.new([bm.verts.new((x,0,z)) for x,z in pts])
            for co,no in ((a,-1),(b,1)): bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(co,0,0),plane_no=(no,0,0),clear_outer=True)
            if not bm.faces: bm.free();continue
            for k in range(1,12): bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,-R+2*R*k/12),plane_no=(0,0,1))
            for v in bm.verts: v.co.y=D(v.co.x,v.co.z)-.0036
            o.append(obj(f'q{i}{j}',bm,'red'))
    o.append(tube('rim',circ(R-.004,72),'iron',.030,.022,lambda x,z:D(x,z)-.001,True,.005));o+=rivets('rv',circ(R-.004,16),.0075,'iron',D,.009)
    o.append(disc('bossr',.055,.112,.007,'iron',D(.1,0)-.004));o.append(dome('boss',.074,.068,'iron',0,0,D(0,0)-.006));o+=rivets('br',circ(.096,8),.0065,'iron',lambda x,z:D(.1,0),.012)
    for z in (.17,-.17):      # crossbars on the back
        bm=bmesh.new();W=math.sqrt(R*R-z*z)*1.8;bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation((0,.045,z))@Matrix.Diagonal((W,.016,.05,1)));o.append(obj('cb',bm,'backw',.003,2))
    o.append(strapbar('st',-.13,.09,.0,.03,'strap',.05,.008,.055)) if 0 else None
    o+=grip('gr',.018);return join('wood_shield',o)
# ---------- 2. iron kite shield ----------
def kite():
    W,T,Bt=.255,.36,-.53
    pts=[(W*math.cos(t*math.pi/20),T-W*.62+W*.62*math.sin(t*math.pi/20)) for t in range(21)]
    side=[(-W*(1-(k/14)**1.75),(T-W*.62)+(Bt-(T-W*.62))*(k/14)) for k in range(1,15)];pts+=side;pts+=[(-x,z) for x,z in side[:-1]][::-1]
    D=lambda x,z:1.25*x*x+.10*(z-.0)**2;o=[]
    o.append(plate('body',pts,D,.012,['blue'],.003,cells=26))
    cen=(0,-.02);sc=lambda k:[(x*k,cen[1]+(z-cen[1])*k) for x,z in pts]
    o.append(tube('rim',sc(.985),'iron',.032,.018,D,True,.006));o.append(tube('in',sc(.80),'iron',.010,.006,D,True,.0035))
    o.append(tube('v',[(0,T-.012-(T-Bt-.03)*k/40) for k in range(41)],'iron',.046,.006,D,False,.007));zc=.10
    o.append(tube('h',[(-W*.95+W*1.9*k/30,zc) for k in range(31)],'iron',.046,.006,D,False,.0072))
    o.append(disc('br',.045,.088,.007,'iron',D(.06,zc)-.006,0,zc));o.append(dome('boss',.060,.052,'steel',0,zc,D(0,zc)-.009))
    rp=[sc(.985)[i] for i in range(0,len(pts),3)];o+=rivets('r',rp,.0072,'steel',D,.010);o+=rivets('c',[(0,z) for z in (.31,.23,-.03,-.13,-.23,-.33,-.43)]+[(s*x,zc) for s in (-1,1) for x in (.13,.21)],.0075,'steel',D,.012)
    o+=[strapbar('s1',-.12,.12,.17,.025,'strap')]+grip('gr',.012,-.02)
    o.append(plate('pad',[(-.09,-.10),(.09,-.10),(.09,.06),(-.09,.06)],lambda x,z:D(x,z)+.012,.010,'pad',.004,cells=6));return join('iron_shield',o)
# ---------- 3. steel heater shield ----------
def heater():
    W,T,Bt=.285,.36,-.42;pts=[]
    for k in range(17): u=-1+2*k/16;pts.append((W*u,T+.030*(1-abs(u))**1.2-.012*math.sin(abs(u)*math.pi)))      # top edge, pointed in the middle
    side=[(W*(math.cos((k/18)**1.35*math.pi/2))**.80,T-(T-Bt)*(k/18)**.92) for k in range(1,19)];side[-1]=(0,Bt);pts+=side;pts+=[(-x,z) for x,z in side[:-1]][::-1]
    D=lambda x,z:1.1*x*x+.08*z*z-.030*max(0,1-abs(x)/.20)*max(0,1-abs(z)/.6);o=[]
    o.append(plate('body',pts,D,.010,'steel',.003,cells=30));cen=(0,.03);sc=lambda k:[(x*k,cen[1]+(z-cen[1])*k) for x,z in pts]
    o.append(plate('field',sc(.80),D,.006,'cream',.002,cells=24,off=.0035));
    red=[(x,z) for x,z in sc(.80)];
    for s in (1,-1):         # quartered field
        q=[p for p in red if p[0]*s>=-1e-6 and (p[1]-.08)*s>=0];q=[(0,.08)]+sorted(q,key=lambda p:math.atan2((p[1]-.08)*s,p[0]*s)) ;
        z=.08;xe=max((abs(p[0]) for p in red if abs(p[1]-z)<.03),default=.2);q.insert(1,(s*xe*.998,z));top=max(red,key=lambda p:p[1]*s if abs(p[0])<.02 else -9);q.append((0,top[1])) if abs(q[-1][0])>1e-3 else None
        o.append(plate('fr%d'%s,q,D,.004,'red',.0015,cells=14,off=.0055))
    o.append(tube('rim',sc(.985),'brass',.030,.017,D,True,.007));o.append(tube('in',sc(.80),'brass',.011,.006,D,True,.0065))
    o.append(tube('v',[(0,sc(.8)[8][1]-(sc(.8)[8][1]-Bt*.80)*k/40) for k in range(41)],'brass',.020,.006,D,False,.009));o.append(tube('h',[(-.225+.45*k/30,.08) for k in range(31)],'brass',.020,.006,D,False,.009))
    # rising sun crest
    o.append(disc('cr',.060,.082,.007,'brass',D(0,.08)-.006,0,.08));o.append(dome('sun',.058,.040,'steel',0,.08,D(0,.08)-.008))
    for i in range(12):
        a=i*math.pi/6;L=.135 if i%3 else .165;bm=bmesh.new();ca,sa=math.cos(a),math.sin(a);y=D(0,.08)-.010;f=lambda r,w,yy:bm.verts.new((ca*r-sa*w,D(ca*r,.08+sa*r)-yy,.08+sa*r+ca*w))
        A,B,C_,P,R1,R2=f(.078,.017,.006),f(.078,-.017,.006),f(.078,0,.016),f(L,0,.007),None,None
        for t in ((A,C_,P),(C_,B,P),(A,B,C_),(A,P,B)): bm.faces.new(t)
        o.append(obj(f'ray{i}',bm,'brass',0,smooth=False))
    o+=rivets('r',[sc(.90)[i] for i in range(0,len(pts),4)],.0070,'brass',D,.004)
    o+=[strapbar('s1',-.12,.12,.17,.020,'strap')]+grip('gr',.006,-.02);o.append(plate('pad',[(-.09,-.10),(.09,-.10),(.09,.06),(-.09,.06)],lambda x,z:D(x,z)+.010,.010,'pad',.004,cells=6));return join('steel_shield',o)
obs=[round_(),kite(),heater()]
for o in obs: print(o.name,len(o.data.polygons),'faces',[round(x,3) for x in o.dimensions])
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/shield/shields.blend')
