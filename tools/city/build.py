import sys,time,pickle; from parts import *
R={}; tot=0
for n,f in ASSETS.items():
    for d in (1,0):
        t=time.time(); random.seed(1); g=G(d); f(g); R[n,d]=dict(P=np.array(g.P,np.float32),N=np.array(g.N,np.float32),T=np.array(g.T,np.float32),L=np.array(g.L,np.uint8),C=np.array(g.C,np.float32),col=g.col,floor=getattr(g,'floor',[]))
    a,b=len(R[n,1]['P'])//3,len(R[n,0]['P'])//3; tot+=a; print(f'{n:9s} {a:6d} {b:5d}  h {R[n,1]["P"][:,2].max():.1f}')
print('unique tris',tot); pickle.dump(R,open('kit.pkl','wb'))
