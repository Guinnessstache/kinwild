import bpy,sys,pickle,json,math,numpy as np; from mathutils import Matrix,Vector
sys.path.insert(0,'.'); from kit import LAY
K=pickle.load(open('kit.pkl','rb')); L=json.load(open('layout.json')); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
names=list(LAY); mats=[]
for n in names+['glow']:
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
    if n=='glow': b.inputs['Emission Color'].default_value=(.25,.6,1,1); b.inputs['Emission Strength'].default_value=9; b.inputs['Base Color'].default_value=(.2,.5,1,1); mats.append(m); continue
    im=lambda s,c:(lambda t:(setattr(t,'image',bpy.data.images.load(f'/home/claude/city/{n}_{s}.png')),setattr(t.image.colorspace_settings,'name',c),t)[2])(nt.nodes.new('ShaderNodeTexImage'))
    c=im('c','sRGB'); a=nt.nodes.new('ShaderNodeAttribute'); a.attribute_name='Col'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; nt.links.new(c.outputs[0],mx.inputs[6]); nt.links.new(a.outputs[0],mx.inputs[7]); nt.links.new(mx.outputs[2],b.inputs['Base Color']); r=im('r','Non-Color'); nt.links.new(r.outputs[0],b.inputs['Roughness']); q=im('n','Non-Color'); nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(q.outputs[0],nm.inputs[1]); nt.links.new(nm.outputs[0],b.inputs['Normal'])
    if n in('gold','iron'): b.inputs['Metallic'].default_value=1
    if n=='glass': nt.links.new(mx.outputs[2],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.25
    mats.append(m)
def mesh(n,d,glow=False):
    k=K[n,d]; N=len(k['P']); me=bpy.data.meshes.new(n); me.vertices.add(N); me.vertices.foreach_set('co',k['P'].ravel()); me.loops.add(N); me.loops.foreach_set('vertex_index',np.arange(N,dtype=np.int32)); me.polygons.add(N//3); me.polygons.foreach_set('loop_start',np.arange(0,N,3,dtype=np.int32)); me.polygons.foreach_set('material_index',np.full(N//3,12,np.int32) if glow else k['L'][::3].astype(np.int32)); me.update(calc_edges=True)
    u=me.uv_layers.new(name='uv'); u.data.foreach_set('uv',k['T'].ravel()); c=me.color_attributes.new('Col','FLOAT_COLOR','CORNER'); c.data.foreach_set('color',np.hstack([k['C'],np.ones((N,1),np.float32)]).ravel()); me.normals_split_custom_set(k['N'].tolist()); [me.materials.append(m) for m in mats]; return me
det=int(sys.argv[2]) if len(sys.argv)>2 else 1; M={n:mesh(n,det) for n in {p[0] for p in L['pl']}}; only=sys.argv[3].split(',') if len(sys.argv)>3 and sys.argv[3] else None
if only:
    x=0
    for n in only: o=bpy.data.objects.new(n,M[n]); w=np.ptp(K[n,1]['P'][:,0]); o.location=(x+w/2,0,0); o.rotation_euler=(0,0,.0); x+=w+3; S.collection.objects.link(o)
else:
    for a,x,y,z,r,s,t in L['pl']: o=bpy.data.objects.new(a,M[a]); o.location=(x,y,z); o.rotation_euler=(0,0,r); o.scale=(s,)*3; S.collection.objects.link(o)
    cr,ri=mesh('crystal',1,True),mesh('ring',1,True)
    for f in L['fx']: o=bpy.data.objects.new('fx',cr if f[0]=='c' else ri); o.location=f[1:4]; o.scale=(f[4],)*3; o.rotation_euler=(f[6] if f[0]=='r' else 0,0,0); S.collection.objects.link(o)
def plane(sz,m,z,sc):
    me=bpy.data.meshes.new('p'); me.from_pydata([(-sz,-sz,z),(sz,-sz,z),(sz,sz,z),(-sz,sz,z)],[],[(0,1,2,3)]); u=me.uv_layers.new(); [setattr(u.data[i],'uv',c) for i,c in enumerate(((0,0),(2*sz/sc,0),(2*sz/sc,2*sz/sc),(0,2*sz/sc)))]; c=me.color_attributes.new('Col','FLOAT_COLOR','CORNER'); [setattr(x,'color',(1,1,1,1)) for x in c.data]; me.materials.append(m); o=bpy.data.objects.new('p',me); S.collection.objects.link(o)
if not only:
    gm=bpy.data.materials.new('g'); gm.use_nodes=True; next(x for x in gm.node_tree.nodes if x.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(.10,.16,.04,1); plane(900,gm,-.05,1)
plane(62 if not only else 200,mats[5],.0,2.6)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); sk=w.node_tree.nodes.new('ShaderNodeTexSky'); sk.sun_elevation=.62; sk.sun_rotation=2.5; sk.sun_disc=False; w.node_tree.links.new(sk.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.10
su=bpy.data.lights.new('s','SUN'); su.energy=3.4; su.angle=.01; su.color=(1,.92,.8); so=bpy.data.objects.new('s',su); so.rotation_euler=(.85,0,-.75); S.collection.objects.link(so)
cam=bpy.data.cameras.new('c'); cam.clip_end=3000; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; S.render.engine='CYCLES'; S.cycles.samples=24; S.cycles.use_denoising=True; S.cycles.max_bounces=4; S.view_settings.view_transform='AgX'; S.view_settings.exposure=.3
def shot(p,l,f,out,W=1500,H=844): co.location=p; co.rotation_euler=(Vector(l)-Vector(p)).to_track_quat('-Z','Y').to_euler(); cam.lens=f; S.render.resolution_x,S.render.resolution_y=W,H; S.render.filepath=out; bpy.ops.render.render(write_still=True)
job=sys.argv[1]
if job=='kit': cx=x/2; shot((cx-6,-x*.95,x*.22),(cx,0,5.5),36,'/tmp/k.png',1700,620)
if job=='city': shot((-95,-165,75),(0,0,18),32,'/tmp/c1.png'); shot((3,-78,2.6),(-2,-20,16),24,'/tmp/c2.png')
if job=='street': shot((-6,-66,2.2),(8,-40,5),24,'/tmp/c3.png'); shot((2,18,8),(0,52,9),24,'/tmp/c4.png')
