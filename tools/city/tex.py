# Tileable building materials: every one starts as a height map; colour, wear, roughness and normals follow from it.
import numpy as np, cv2, os
from scipy.ndimage import distance_transform_edt as edt
S=1024; rs=np.random.RandomState(7); yy,xx=np.mgrid[0:S,0:S].astype(np.float32)/S
fx=np.fft.fftfreq(S)*S; FX,FY=np.meshgrid(fx,fx); FR=np.hypot(FX,FY)
def nz(lo,hi,p=1.0,ax=1,ay=1):          # periodic noise between two frequencies, 0..1
    f=np.hypot(FX*ax,FY*ay); a=np.where((f>=lo)&(f<=hi),1/np.maximum(f,1)**p,0); s=np.fft.ifft2(np.fft.fft2(rs.randn(S,S))*a).real; s=(s-s.mean())/s.std(); return np.clip(.5+s*.19,0,1).astype(np.float32)
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mix=lambda a,b,t:a+(b-a)*t
def C(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)],np.float32)
def blur(x,s):
    k=int(s*3)|1; p=k; y=cv2.copyMakeBorder(x.astype(np.float32),p,p,p,p,cv2.BORDER_WRAP); return cv2.GaussianBlur(y,(0,0),s)[p:-p,p:-p]
def warp(img,amt,lo=2,hi=9):
    dx=(nz(lo,hi)-.5)*amt*S; dy=(nz(lo,hi)-.5)*amt*S; mx=(xx*S+dx)%S; my=(yy*S+dy)%S; p=8; q=cv2.copyMakeBorder(img.astype(np.float32),p,p,p,p,cv2.BORDER_WRAP); return cv2.remap(q,(mx+p).astype(np.float32),(my+p).astype(np.float32),cv2.INTER_LINEAR if img.dtype!=np.int32 else cv2.INTER_NEAREST)
out={}
def finish(name,col,h,rough,nstr=1.0,ao=1.0,sharp=1):
    if col.ndim==2: col=np.repeat(col[...,None],3,2)
    cav=sum(np.clip(blur(h,s)-h,0,1) for s in (3,9,24)); a=np.clip(1-cav*ao*1.25,.42,1); col=np.clip(col*a[...,None],0,1)
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*S/2*.02*nstr; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*S/2*.02*nstr
    n=np.dstack([-gx,gy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
    out[name]=(np.clip(col,0,1),np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,np.clip(rough,0.04,1)]))
def blocks(rows,widths,gap,rnd=.0,jitter=.0,round_=.012):     # courses of blocks: id map + distance to the joint
    ids=np.zeros((S,S),np.int32); edge=np.ones((S,S),np.float32); y0=0; k=1
    for r,hh in enumerate(rows):
        y1=y0+hh; w=np.array(widths(r),float); w/=w.sum(); off=rs.rand(); x=off
        for q in w:
            a=x%1; dx=(xx-a)%1; m=(yy>=y0)&(yy<y1)&(dx<q); d=np.minimum(np.minimum(dx,q-dx),np.minimum(yy-y0,y1-yy)); 
            cxr=np.maximum(0,round_-dx)+np.maximum(0,round_-(q-dx)); cyr=np.maximum(0,round_-(yy-y0))+np.maximum(0,round_-(y1-yy)); cr=np.where((cxr>0)&(cyr>0),round_-np.hypot(cxr,cyr),d)
            ids[m]=k; edge[m]=np.minimum(d,cr)[m]; k+=1; x+=q
        y0=y1
    return ids,edge,k
def norm(l): l=np.array(l,float); return l/l.sum()
def per(ids,k,lo,hi): return rs.uniform(lo,hi,k+1).astype(np.float32)[ids]
fine=nz(60,400,.4); mid=nz(12,70,.8); big=nz(2,9,1); huge=nz(1,4,1); pit=nz(120,480,.1)

# 0 ashlar: dressed limestone of the walls and towers (3 m)
ids,e,k=blocks(norm(rs.uniform(.85,1.15,8)),lambda r:rs.uniform(.6,1.4,5 if r%2 else 4),.003); e2=e+(mid-.5)*.004+(fine-.5)*.002
b=sst(.0012,.0075,e2); chip=sst(.60,.74,mid*.6+fine*.4)*sst(.03,.005,e); h=b*.62*(1-.5*chip)+per(ids,k,-.05,.05)*b+fine*.05+mid*.10-sst(.70,.80,pit)*.10*b
t=per(ids,k,0,1); c=mix(C('#b9ad97'),C('#d6cbb4'),t[...,None]); c=mix(c,C('#a99a86'),(per(ids,k,0,1)>.82)[...,None]*.6); c=c*(.80+.40*mid[...,None]*.6+.16*fine[...,None]); c=mix(c,C('#8b8375'),(sst(.5,.75,big)*.35)[...,None]); c=mix(C('#8f8574')*.8,c,b[...,None]); finish('ashlar',c,h,.86-.12*b*t,1.5,1.1)
# 1 rubble: rough fieldstone for foundations (2.5 m)
n=95; P=rs.rand(n,2); 
for _ in range(6):     # relax
    q=(P[:,None]-P[None]+.5)%1-.5; d=np.hypot(q[...,0],q[...,1])+np.eye(n); P=(P+(q/d[...,None]**2*.00025).sum(1).clip(-.01,.01))%1
def vor(P,asp=1.45):
    d1=np.full((S,S),9.,np.float32); d2=d1.copy(); i1=np.zeros((S,S),np.int32)
    for i,(px,py) in enumerate(P):
        dx=np.abs(xx-px); dx=np.minimum(dx,1-dx); dy=np.abs(yy-py); dy=np.minimum(dy,1-dy)*asp; d=np.hypot(dx,dy); m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); i1=np.where(m,i,i1); d1=np.where(m,d,d1)
    return i1,d2-d1
ids,g=vor(P); g=g+(mid-.5)*.014; b=sst(.004,.034,g); dome=sst(0,.09,g); h=b*.42+dome*.40+per(ids,n,-.10,.10)*b+mid*.12+fine*.05
t=per(ids,n,0,1)[...,None]; c=mix(C('#7d776c'),C('#a89d8a'),t); c=mix(c,C('#8a7358'),(per(ids,n,0,1)>.78)[...,None]*.6); c=c*(.72+.5*mid+.2*fine)[...,None]; c=mix(C('#6b6252')*.8,c,b[...,None]); moss=sst(.58,.75,big*.5+mid*.5)*(1-dome*.7); c=mix(c,C('#5e6a38')*.8,(moss*.5)[...,None]); finish('rubble',c,h,np.full((S,S),.92),1.7,1.0)
# 2 slate roof (2 m, 10 courses)
R=10; h=np.zeros((S,S),np.float32); c=np.zeros((S,S,3),np.float32); rgh=np.zeros((S,S),np.float32)
for r in range(R-1,-1,-1):
    N=9; off=(r%2)*.5/N+rs.uniform(-.006,.006)
    for q in range(N):
        w=1/N; x0=(q/N+off)%1; dx=(xx-x0)%1; low=(r+1)/R+rs.uniform(-.008,.010); L=1.95/R; v=(low-yy)%1; half=dx-w/2; cut=.010*np.abs(half/(w/2))**3+ (fine-.5)*.004; m=(dx<w-.0022)&(dx>.0022)&(v>cut)&(v<L); 
        lift=(1-v/L); hh=.30+.55*lift+rs.uniform(-.05,.05)+half*rs.uniform(-1.2,1.2); up=m&(hh>h); h=np.where(up,hh,h); tn=rs.rand(); cc=mix(C('#3a4a63'),C('#63789a'),tn); cc=mix(cc,C('#4c5f63'),(rs.rand()>.8)*.7)
        c=np.where(up[...,None],cc,c); rgh=np.where(up,.42+.25*rs.rand(),rgh)
lam=nz(6,160,.8,.35,1.5); h=h+lam*.05; c=c*(.70+.55*lam+.1*fine)[...,None]; c=mix(c,C('#7c8470'),(sst(.66,.8,mid*.5+big*.5)*.4)[...,None]); finish('slate',c,h,rgh+(fine-.5)*.2,1.7,1.0)
# 3 plaster (3 m)
tr=nz(8,80,.9,1,.45); cr=np.abs(nz(3,22,1)-.5); crack=sst(.006,.001,cr)*sst(.62,.72,big); h=.5+tr*.09+fine*.02-crack*.2; fall=sst(.86,.92,big*.6+mid*.4)*.6; h=h-fall*.25
c=C('#d9cdb4')*(.90+.10*tr+.09*mid)[...,None]; c=mix(c,C('#b7a383'),(sst(.45,.8,huge)*.35)[...,None]); c=mix(c,C('#93806a'),fall[...,None]*.8); c=c*(1-crack*.45)[...,None]; finish('plaster',c,h,np.full((S,S),.93)-.05*tr,.9,.8)
# 4 oak beams and boards (1.5 m; grain runs along v)
N=6; x=xx*N; pid=np.floor(x).astype(np.int32); e=np.minimum(x%1,1-x%1)/N; sh=rs.rand(N+1)[pid]; g1=nz(3,360,.55,.9,14); knots=np.zeros((S,S),np.float32)
b=sst(.0008,.006,e); h=b*.6+g1*.34+per(pid,N,-.05,.05); gr=(g1-.5)*2; c=mix(C('#4b3322'),C('#86613e'),np.clip(.5+gr*.6+(sh-.5)*.6,0,1)[...,None]); c=c*(.8+.3*mid)[...,None]; crk=sst(.28,.20,g1); c=c*(1-.38*crk)[...,None]; h-=crk*.2; c=mix(C('#1c130c'),c,b[...,None]); finish('oak',c,h,.80-.12*g1,1.3,.8)
# 5 cobbles (2.4 m)
n=210; gx=[]; 
for r in range(15):
    m=14; 
    for q in range(m): gx.append([((q+(r%2)*.5+rs.uniform(-.13,.13))/m)%1,((r+.5+rs.uniform(-.10,.10))/15)%1])
P=np.array(gx); ids,g=vor(P,1.0); g=g+(mid-.5)*.006; b=sst(.003,.018,g); dome=np.sqrt(sst(0,.055,g)); h=dome*.62+per(ids,len(P),-.07,.07)*b+mid*.07+fine*.035
t=per(ids,len(P),0,1)[...,None]; c=mix(C('#716d67'),C('#a29a8c'),t); c=mix(c,C('#7b6a5b'),(per(ids,len(P),0,1)>.8)[...,None]*.6); c=c*(.76+.35*mid+.2*fine)[...,None]; dirt=C('#6b5d49')*(.6+.5*fine[...,None]); c=mix(dirt,c,b[...,None]); finish('cobble',c,h,.88-.26*dome,1.5,.95)
# 6 flagstones of the squares (3.6 m)
ids,e,k=blocks(norm([1.2,.8,1.0,1.3,.7,1]),lambda r:rs.uniform(.7,1.5,4+r%2),.003,round_=.016); e=e+(mid-.5)*.004; b=sst(.001,.008,e); wv=nz(2,14,1); h=b*.55+per(ids,k,-.06,.06)*b+wv*.14+fine*.04
t=per(ids,k,0,1)[...,None]; c=mix(C('#a59b89'),C('#cbbfa8'),t); c=mix(c,C('#8e8a86'),(per(ids,k,0,1)>.75)[...,None]*.6); c=c*(.80+.25*mid+.18*fine)[...,None]; crack=sst(.005,.001,np.abs(nz(3,20,1)-.5))*sst(.6,.7,big); c=c*(1-.4*crack)[...,None]; h-=crack*.15; c=mix(C('#5f5746')*.8,c,b[...,None]); finish('flag',c,h,.80-.22*wv,1.3,1.0)
# 7 white marble panels (4 m)
ids,e,k=blocks(norm([1,1]),lambda r:[1,1],.002,round_=.006); b=sst(.0006,.0035,e); v1=np.abs(warp(nz(2,14,1.1),.05)-.5); v2=np.abs(nz(5,40,1)-.5); vein=np.clip(sst(.045,.0,v1)*.75+sst(.02,.0,v2)*.35,0,1)*(.4+.6*big); c=mix(C('#efeae0'),C('#d8d4cc'),big[...,None]); c=mix(c,C('#8f97a6'),(vein*.62)[...,None]); c=mix(c,C('#cdb27c'),(sst(.02,0,v2)*sst(.55,.7,huge)*.5)[...,None]); c=mix(C('#8d8678'),c,b[...,None]); h=b*.5+(mid-.5)*.02; finish('marble',c,h,.30+.12*mid+.2*(1-b),.9,.5)
# 8 gold (1 m)
ham=nz(8,40,.7); scr=nz(100,480,.2,1,.15); c=mix(C('#b98a35'),C('#f0cb72'),ham[...,None]); c=mix(c,C('#6e4f22'),(sst(.62,.78,mid*.5+big*.5)*.55)[...,None]); finish('gold',c,ham*.30+scr*.03,.24+.22*mid+.25*sst(.6,.8,big),.8,.2)
# 9 leaded window, one pane field per tile, warm glass (used once per window)
D=6.0; a=(xx*D+yy*D*1.35)%1; q=(xx*D-yy*D*1.35)%1; l=np.minimum(np.minimum(a,1-a),np.minimum(q,1-q)); lead=sst(.085,.05,l); cell=(np.floor(xx*D+yy*D*1.35).astype(int)*7+np.floor(xx*D-yy*D*1.35).astype(int)*13)%31; tone=rs.rand(31).astype(np.float32)[cell]; c=mix(C('#5e7280'),C('#9fb3b4'),tone[...,None]); c=mix(c,C('#c9a864'),(tone>.78)[...,None]*.5); c=mix(c,C('#23211f'),lead[...,None]); h=.4+lead*.35+(tone-.5)*.10*xx+nz(3,16,1)*.10; finish('glass',c,h,.10+.5*lead+.05*mid,1.0,.3)
# 10 cloth, tinted per use (1 m)
w1=.5+.5*np.sin(xx*S*2*np.pi/8); w2=.5+.5*np.sin(yy*S*2*np.pi/8); chk=((xx*S//8+yy*S//8)%2); h=np.where(chk>0,w1,w2)*.10+nz(2,12,1)*.35; c=np.ones((S,S,3),np.float32)*(.74+.30*nz(2,40,.8)+.08*np.where(chk>0,w1,w2))[...,None]; finish('cloth',c,h,np.full((S,S),.95),1,.3)
# 11 dark iron (1 m)
c=mix(C('#33343a'),C('#5b5d63'),mid[...,None]); c=mix(c,C('#6b4630'),(sst(.62,.76,big*.5+fine*.5)*.5)[...,None]); finish('iron',c,ham*.35+fine*.05,.5+.25*mid,1,.3)
names=['ashlar','rubble','slate','plaster','oak','cobble','flag','marble','gold','glass','cloth','iron']
P='/home/claude/kinwild/public/hd/'; u8=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8)
cv2.imwrite(P+'city.webp',cv2.cvtColor(u8(np.vstack([out[n][0] for n in names])),cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,86]); cv2.imwrite(P+'city_n.webp',cv2.cvtColor(u8(np.vstack([out[n][1] for n in names])),cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,86])
for n in names: cv2.imwrite(f'/home/claude/city/{n}_c.png',cv2.cvtColor(u8(out[n][0]),cv2.COLOR_RGB2BGR)); cv2.imwrite(f'/home/claude/city/{n}_n.png',cv2.cvtColor(u8(np.dstack([out[n][1][...,:2],np.ones((S,S))])),cv2.COLOR_RGB2BGR)); cv2.imwrite(f'/home/claude/city/{n}_r.png',u8(out[n][1][...,2]))
# lit contact sheet
sh=[]
for n in names:
    c,m=out[n]; nx,ny=m[...,0]*2-1,m[...,1]*2-1; z=np.sqrt(np.clip(1-nx**2-ny**2,0,1)); d=np.clip(nx*-.5+ny*.55+z*.67,0,1); sh.append(cv2.resize(u8(np.clip(c*(.25+1.0*d)[...,None],0,1)),(480,480),interpolation=cv2.INTER_AREA))
cv2.imwrite('/tmp/tex.png',cv2.cvtColor(np.vstack([np.hstack(sh[i:i+4]) for i in (0,4,8)]),cv2.COLOR_RGB2BGR)); print({f:os.path.getsize(P+f) for f in ('city.webp','city_n.webp')})
