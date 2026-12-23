import bpy,json,struct,numpy as np,gzip,os
bpy.ops.wm.open_mainfile(filepath='/home/claude/shield/shields.blend');S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=24
N=['wood_shield','iron_shield','steel_shield'];SZ=2048
for i,n in enumerate(N): o=bpy.data.objects[n];o.location.x=i*3
bpy.ops.object.select_all(action='DESELECT')
for n in N: bpy.data.objects[n].select_set(True)
bpy.context.view_layer.objects.active=bpy.data.objects[N[0]]
bpy.ops.object.transform_apply(location=False);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.quads_convert_to_tris();bpy.ops.uv.smart_project(angle_limit=1.1,island_margin=.0012,area_weight=.3);bpy.ops.uv.pack_islands(margin=.0018,rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
# front pieces matter more than hidden backs; good enough with an even pack
imgs={}
def go(name,kind,col=False):
    im=bpy.data.images.new(name,SZ,SZ,alpha=False,float_buffer=False);im.colorspace_settings.name='sRGB' if col else 'Non-Color';undo=[]
    for m in {s.material for n in N for s in bpy.data.objects[n].material_slots}:
        nt=m.node_tree;t=nt.nodes.new('ShaderNodeTexImage');t.image=im;nt.nodes.active=t
        for q in nt.nodes: q.select=q==t
        if kind!='NORMAL':
            b=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED');out=next(x for x in nt.nodes if x.type=='OUTPUT_MATERIAL');e=nt.nodes.new('ShaderNodeEmission');i=b.inputs[kind]
            if i.is_linked: nt.links.new(i.links[0].from_socket,e.inputs[0])
            else: v=i.default_value;e.inputs[0].default_value=tuple(v) if hasattr(v,'__len__') else (v,v,v,1)
            nt.links.new(e.outputs[0],out.inputs[0]);undo.append((nt,b,out,e,t))
        else: undo.append((nt,None,None,None,t))
    S.cycles.samples=24 if col else 8
    first=True
    for n in N:
        bpy.ops.object.select_all(action='DESELECT');o=bpy.data.objects[n];o.select_set(True);bpy.context.view_layer.objects.active=o
        bpy.ops.object.bake(type='NORMAL' if kind=='NORMAL' else 'EMIT',margin=6,use_clear=first);first=False
    for nt,b,out,e,t in undo:
        if e: nt.links.new(b.outputs[0],out.inputs[0]);nt.nodes.remove(e)
        nt.nodes.remove(t)
    a=np.empty(SZ*SZ*4,np.float32);im.pixels.foreach_get(a);return (np.clip(a.reshape(SZ,SZ,4)[::-1,:,:3],0,1)*255+.5).astype(np.uint8)
from PIL import Image
c=go('c','Base Color',True);r=go('r','Roughness')[...,0];m=go('m','Metallic')[...,0];nm=go('n','NORMAL')
P='/home/claude/kinwild/public/hd/'
Image.fromarray(c).save(P+'shield.webp',quality=88,method=6);Image.fromarray(nm).resize((SZ,SZ)).save(P+'shield_n.webp',quality=86,method=6);Image.fromarray(np.dstack([np.full_like(r,255),r,m])).resize((1024,1024),Image.BOX).save(P+'shield_m.webp',quality=86,method=6)
# meshes: glTF axes (x, z, -y), front ends up facing +z ; tight binary
buf=b'';meta={}
for n in N:
    me=bpy.data.objects[n].data;L=len(me.loops);co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);li=np.empty(L,np.int32);me.loops.foreach_get('vertex_index',li);no=np.empty(L*3,np.float32);me.corner_normals.foreach_get('vector',no);uv=np.empty(L*2,np.float32);me.uv_layers.active.data.foreach_get('uv',uv)
    p=co[li];v=np.hstack([np.stack([p[:,0],p[:,2],-p[:,1]],1),np.stack([no.reshape(-1,3)[:,0],no.reshape(-1,3)[:,2],-no.reshape(-1,3)[:,1]],1),uv.reshape(-1,2)]).astype(np.float32)
    k=np.round(v*[1e4,1e4,1e4,60,60,60,8192,8192]).astype(np.int32);_,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);q=v[ix];inv=inv.reshape(-1)
    b=np.zeros((len(q),8),np.int16);b[:,:3]=np.round(q[:,:3]*32000);b[:,3:6]=np.round(q[:,3:6]*32000);b[:,6:]=np.round(q[:,6:]*32000);meta[n]=dict(o=len(buf),v=len(q),i=len(inv));buf+=b.tobytes()+inv.astype(np.uint16).tobytes()
    assert len(q)<65536; 
    if len(buf)%4: buf+=b'\0\0'
h=json.dumps(meta).encode();h+=b' '*(-len(h)%4);open(P+'shield.bin.gz','wb').write(gzip.compress(struct.pack('<I',len(h))+h+buf,9));print(meta,{f:os.path.getsize(P+f) for f in os.listdir(P) if f.startswith('shield')})
