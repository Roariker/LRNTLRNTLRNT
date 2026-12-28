import bpy,math,sys,os
from mathutils import Matrix,Vector,Quaternion
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/user/b3d/dl/package/dist/profiles/generic-hand/right.glb')
S=bpy.context.scene
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; mesh=bpy.data.objects['r_handMeshNode']
bpy.data.objects.remove(bpy.data.objects['Icosphere'])
AW=arm.matrix_world.copy()
CH=[[f+'-metacarpal' ,f+'-phalanx-proximal',f+'-phalanx-intermediate',f+'-phalanx-distal',f+'-tip'] for f in ('index-finger','middle-finger','ring-finger','pinky-finger')]+[['thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip']]
for b in arm.pose.bones: b.rotation_mode='QUATERNION'
POS={}; CC={}
def pose(P):
    IA=AW.inverted()
    for ch in CH:
        C=Matrix.Identity(4)
        for n in ch:
            b=arm.pose.bones[n]; rest=AW@b.bone.matrix_local; h=rest.translation; fl,sp,tw=P.get(n,(0,0,0))
            R=Matrix.Rotation(math.radians(fl),4,'Y')@Matrix.Rotation(math.radians(sp),4,'X')@Matrix.Rotation(math.radians(tw),4,'Z')
            C=C@Matrix.Translation(h)@R@Matrix.Translation(-h)
            POS[n]=C@h; CC[n.rsplit('-tip')[0]]=C.copy()
            b.matrix_basis=b.bone.matrix_local.inverted()@IA@C@AW@b.bone.matrix_local
    bpy.context.view_layer.update()
def wpos(n): return POS[n].copy()
def mat(name): 
    m=bpy.data.materials.new(name); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links,m.node_tree.nodes['Principled BSDF']
def skin():
    m,n,l,p=mat('skin')
    tc=n.new('ShaderNodeTexCoord')
    n1=n.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=38; n1.inputs['Detail'].default_value=6; l.new(tc.outputs['Object'],n1.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[0].color=(.60,.27,.18,1); r.color_ramp.elements[1].position=.7; r.color_ramp.elements[1].color=(.72,.42,.29,1)
    l.new(n1.outputs[0],r.inputs[0]); l.new(r.outputs[0],p.inputs['Base Color'])
    p.inputs['Subsurface Weight'].default_value=.25; p.inputs['Subsurface Radius'].default_value=(1,.3,.15); p.inputs['Subsurface Scale'].default_value=.004
    p.inputs['Roughness'].default_value=.48
    v=n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=900; l.new(tc.outputs['Object'],v.inputs['Vector'])
    n2=n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=160; n2.inputs['Detail'].default_value=8; l.new(tc.outputs['Object'],n2.inputs['Vector'])
    b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.12; b.inputs['Distance'].default_value=.0006; l.new(v.outputs[0],b.inputs['Height'])
    b2=n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=.35; b2.inputs['Distance'].default_value=.0012; l.new(n2.outputs[0],b2.inputs['Height']); l.new(b.outputs[0],b2.inputs['Normal']); l.new(b2.outputs[0],p.inputs['Normal'])
    return m
mesh.data.materials.clear(); mesh.data.materials.append(skin())
sub=mesh.modifiers.new('s','SUBSURF'); sub.levels=sub.render_levels=2
for f in mesh.data.polygons: f.use_smooth=True
PINCH={'index-finger-phalanx-proximal':(48,0,0),'index-finger-phalanx-intermediate':(38,0,0),'index-finger-phalanx-distal':(12,0,0),
 'middle-finger-phalanx-proximal':(54,0,0),'middle-finger-phalanx-intermediate':(44,0,0),'middle-finger-phalanx-distal':(18,0,0),
 'ring-finger-phalanx-proximal':(60,0,0),'ring-finger-phalanx-intermediate':(50,0,0),'ring-finger-phalanx-distal':(24,0,0),
 'pinky-finger-phalanx-proximal':(62,0,0),'pinky-finger-phalanx-intermediate':(52,0,0),'pinky-finger-phalanx-distal':(26,0,0),
 'thumb-metacarpal':(22,18,0),'thumb-phalanx-proximal':(8,14,0),'thumb-phalanx-distal':(0,16,0)}
root=bpy.data.objects.new('root',None); S.collection.objects.link(root); arm.parent=root
def orient(roll,az=32):
    F=Vector((-math.cos(math.radians(az)),math.sin(math.radians(az)),0)); up=Vector((0,0,1)); side=F.cross(up) # dorsal at roll 0 is away from the viewer
    T=up*math.cos(roll)+(-side.cross(F)*0)+0*up; 
    D0=Vector((-F.y,F.x,0)); D0=D0 if D0.y>0 else -D0
    T=up*math.cos(roll)-D0*math.sin(roll); D=D0*math.cos(roll)+up*math.sin(roll)
    M=Matrix((D,T,-F)).transposed()   # columns: images of x,y,z
    return M.to_4x4()
def setup(res=500,samples=24,width=.34):
    S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=samples; S.cycles.use_denoising=True; S.render.film_transparent=True
    S.render.resolution_x=S.render.resolution_y=res; S.view_settings.view_transform='Standard'
    S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree
    e=nt.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(bpy.utils.resource_path('LOCAL')+'/datafiles/studiolights/world/interior.exr'); nt.links.new(e.outputs[0],nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value=.42
    s=bpy.data.lights.new('sun','SUN'); s.energy=1.9; s.angle=.12; s.color=(1,.86,.68); so=bpy.data.objects.new('sun',s); S.collection.objects.link(so); so.rotation_euler=Vector((.75,-.55,-1)).to_track_quat('-Z','Y').to_euler()
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=width; co=bpy.data.objects.new('c',c); S.collection.objects.link(co); co.location=(width*.5-.08,-width*.5+.11,2); S.camera=co
    return co
