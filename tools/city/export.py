# bake soft shading per corner in Blender, weld, quantise, write one file
import bpy,sys,pickle,json,gzip,struct,os,numpy as np
sys.path.insert(0,'.'); K=pickle.load(open('kit.pkl','rb')); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=48; S.world=bpy.data.worlds.new('w'); S.world.light_settings.distance=3.2
gm=bpy.data.meshes.new('g'); gm.from_pydata([(-80,-80,0),(80,-80,0),(80,80,0),(-80,80,0)],[],[(0,1,2,3)]); go=bpy.data.objects.new('g',gm); S.collection.objects.link(go)
meta={}; buf=b''; tv=0
for (n,d),k in K.items():
    N=len(k['P']); 
    if n in('crystal','ring'): ao=np.ones(N)
    else:
        me=bpy.data.meshes.new(n); me.vertices.add(N); me.vertices.foreach_set('co',k['P'].ravel()); me.loops.add(N); me.loops.foreach_set('vertex_index',np.arange(N,dtype=np.int32)); me.polygons.add(N//3); me.polygons.foreach_set('loop_start',np.arange(0,N,3,dtype=np.int32)); me.update(calc_edges=True); me.normals_split_custom_set(k['N'].tolist())
        c=me.color_attributes.new('AO','FLOAT_COLOR','CORNER'); me.color_attributes.active_color=c; o=bpy.data.objects.new(n,me); S.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; m=bpy.data.materials.new('m'); me.materials.append(m)
        bpy.ops.object.bake(type='AO',target='VERTEX_COLORS'); a=np.empty(N*4,np.float32); me.color_attributes['AO'].data.foreach_get('color',a); ao=np.clip(a.reshape(-1,4)[:,0],0,1); bpy.data.objects.remove(o); ao[k['P'][:,2]<-.05]=.3
    P=k['P'][:,[0,2,1]]*[1,1,-1]; Nn=k['N'][:,[0,2,1]]*[1,1,-1]; sc=float(np.abs(P).max())/32000; T=k['T']; tri=T.reshape(-1,3,2); T=(tri-np.floor(tri.min(1,keepdims=True)/4)*4).reshape(-1,2) if n not in('x',) else T
    V=np.zeros(N,dtype=[('p','<i2',3),('l','u1'),('a','u1'),('n','i1',3),('_','u1'),('t','<i2',2),('c','u1',3),('_2','u1')]); V['p']=np.round(P/sc); V['l']=k['L']; V['a']=np.round(ao*63)*4; V['n']=np.round(Nn*127); V['t']=np.clip(np.round(T*1000),-32767,32767); V['c']=np.clip(np.round(k['C']*110),0,255)
    u,inv=np.unique(V.view('V20').ravel(),return_inverse=True); order=np.full(len(u),-1); seq=[]; 
    first=np.full(len(u),len(inv)); np.minimum.at(first,inv,np.arange(len(inv))); rk=np.argsort(first); pos=np.empty(len(u),int); pos[rk]=np.arange(len(u)); ix=pos[inv]; u=u[rk]; w=4 if len(u)>65535 else 2
    while len(buf)%4: buf+=b'\0'
    meta.setdefault(n,[None,None])[1-d]=dict(o=len(buf),v=len(u),i=len(ix),w=w,s=sc); buf+=u.tobytes()+ix.astype('<u%d'%w).tobytes(); tv+=len(u); print(n,d,len(u),'ao',round(float(ao.mean()),2),flush=True)
h=json.dumps(meta,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); f='/home/claude/kinwild/public/hd/city.bin.gz'; open(f,'wb').write(gzip.compress(struct.pack('<I',len(h))+h+buf,9)); print('verts',tv,'raw',len(buf),'gz',os.path.getsize(f))
m2={};b2=b''
for n,(a,b) in meta.items():
    e=dict(b); vb=e['v']*20; 
    while len(b2)%4: b2+=b'\0'
    raw=buf[e['o']:e['o']+vb+e['i']*e['w']]; e['o']=len(b2); m2[n]=[e]; b2+=raw
h=json.dumps(m2,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); f=f.replace('city.bin','city_lo.bin'); open(f,'wb').write(gzip.compress(struct.pack('<I',len(h))+h+b2,9)); print('light',os.path.getsize(f))
