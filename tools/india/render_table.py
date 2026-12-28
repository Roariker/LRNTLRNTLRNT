import bpy,math,sys,random
from mathutils import Vector
WHAT=sys.argv[1]; K=float(sys.argv[2]); SPP=int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine='CYCLES'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.view_settings.view_transform='Standard'
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree
e=nt.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(bpy.utils.resource_path('LOCAL')+'/datafiles/studiolights/world/interior.exr'); nt.links.new(e.outputs[0],nt.nodes['Background'].inputs[0]); BG=nt.nodes['Background'].inputs[1]; BG.default_value=.5
def sun(d,en,ang=.1,col=(1,.86,.68)):
    s=bpy.data.lights.new('sun','SUN'); s.energy=en; s.angle=ang; s.color=col; o=bpy.data.objects.new('sun',s); S.collection.objects.link(o); o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler()
def cam(x,y,w,h,px,z=20,eye=None):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); S.camera=o
    S.render.resolution_x=int(px*K); S.render.resolution_y=int(px*h/w*K)
    if eye: # looks straight down from the reader's eye, shifted so the frame covers the asked-for patch of table
        c.lens=36*eye[2]/w; c.shift_x=(x-eye[0])/w; c.shift_y=(y-eye[1])/w; o.location=eye
    else: c.type='ORTHO'; c.ortho_scale=w; o.location=(x,y,z)
    c.sensor_fit='HORIZONTAL'; c.clip_end=200; return o
class M:
    def __init__(s,name,**k):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.n=s.m.node_tree.nodes; s.l=s.m.node_tree.links; s.p=s.n['Principled BSDF']; s.tc=s.n.new('ShaderNodeTexCoord')
        for a,v in k.items(): s.p.inputs[a.replace('_',' ')].default_value=v
    def noise(s,scale,detail=6,vec=None,st=None,dist=0,rough=.55):
        q=s.n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=scale; q.inputs['Detail'].default_value=detail; q.inputs['Distortion'].default_value=dist; q.inputs['Roughness'].default_value=rough
        v=vec or s.tc.outputs['Object']
        if st: mp=s.n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=st; s.l.new(v,mp.inputs[0]); v=mp.outputs[0]
        s.l.new(v,q.inputs['Vector']); return q.outputs[0]
    def ramp(s,f,*st):
        r=s.n.new('ShaderNodeValToRGB'); el=r.color_ramp.elements
        while len(el)<len(st): el.new(.5)
        for a,(p,c) in zip(el,st): a.position=p; a.color=(*c,1) if len(c)==3 else c
        s.l.new(f,r.inputs[0]); return r.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        q=s.n.new('ShaderNodeMix'); q.data_type='RGBA'; q.blend_type=mode
        if isinstance(f,(int,float)): q.inputs[0].default_value=f
        else: s.l.new(f,q.inputs[0])
        for i,v in ((6,a),(7,b)):
            if isinstance(v,tuple): q.inputs[i].default_value=(*v,1)
            else: s.l.new(v,q.inputs[i])
        return q.outputs[2]
    def bump(s,h,st,d,prev=None):
        b=s.n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=st; b.inputs['Distance'].default_value=d; s.l.new(h,b.inputs['Height'])
        if prev: s.l.new(prev,b.inputs['Normal'])
        s.l.new(b.outputs[0],s.p.inputs['Normal']); return b.outputs[0]
    def to(s,o,name): s.l.new(o,s.p.inputs[name])
def lathe(pts,mat,seg=128,wob=0):
    vs=[];fs=[]
    for j,(r,z) in enumerate(pts):
        for i in range(seg):
            a=2*math.pi*i/seg; q=r*(1+wob*math.sin(3*a+1)+wob*.6*math.sin(5*a+z*3)); vs.append((q*math.cos(a),q*math.sin(a),z))
    for j in range(len(pts)-1):
        for i in range(seg): fs.append((j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i))
    me=bpy.data.meshes.new('l'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('l',me); S.collection.objects.link(o); me.materials.append(mat)
    for f in me.polygons: f.use_smooth=True
    return o
def plane(w,h,mat,z=0):
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,0,z)); o=bpy.context.object; o.scale=(w,h,1); bpy.ops.object.transform_apply(scale=True); 
    if mat: o.data.materials.append(mat)
    return o
def catcher():
    o=plane(60,60,None); o.is_shadow_catcher=True; S.render.film_transparent=True

if WHAT=='desk':
    m=M('wood',Roughness=.42,Coat_Weight=.35,Coat_Roughness=.28)
    # growth rings: a slow noise, pulled out along the board, then banded
    warp=m.noise(.42,2.2,st=(.045,1,1),dist=.25,rough=.42)
    w1=m.n.new('ShaderNodeMath'); w1.operation='MULTIPLY'; m.l.new(warp,w1.inputs[0]); w1.inputs[1].default_value=21
    w2=m.n.new('ShaderNodeMath'); w2.operation='PINGPONG'; m.l.new(w1.outputs[0],w2.inputs[0]); w2.inputs[1].default_value=.5
    w3=m.n.new('ShaderNodeMath'); w3.operation='MULTIPLY'; m.l.new(w2.outputs[0],w3.inputs[0]); w3.inputs[1].default_value=2
    ring=m.ramp(w3.outputs[0],(0,(.050,.019,.009)),(.22,(.092,.036,.016)),(1,(.128,.054,.024)))
    fib=m.noise(5,9,st=(.10,14,1),rough=.72); col=m.mix(.75,ring,m.ramp(fib,(.3,(.45,.42,.40)),(.7,(1.4,1.35,1.3))),'MULTIPLY')
    pore=m.noise(13,4,st=(.12,8,1),rough=.6); col=m.mix(1,col,m.ramp(pore,(.33,(.25,.2,.17)),(.44,(1,1,1))),'MULTIPLY')
    big=m.noise(.35,4); col=m.mix(.8,col,m.ramp(big,(.3,(.62,.58,.55)),(.7,(1.2,1.16,1.1))),'MULTIPLY')
    # varnish worn through to dry wood, and grime
    worn=m.noise(.55,10,dist=.8,rough=.68); wm=m.ramp(worn,(.60,(0,0,0)),(.78,(1,1,1))); col=m.mix(wm,col,m.mix(.35,col,(.20,.125,.07)))
    m.to(col,'Base Color'); sm=m.noise(1.1,8,rough=.7); m.to(m.ramp(sm,(.3,(.30,.30,.30)),(.7,(.62,.62,.62))),'Roughness')
    n1=m.bump(fib,.22,.012); n2=m.bump(pore,.30,.010,n1); n3=m.bump(worn,.12,.03,n2)
    plane(24,15,m.m)
    random.seed(5)   # scratches and dents
    sc=M('scr',Roughness=.7); sc.p.inputs['Base Color'].default_value=(.19,.105,.055,1); dk=M('scr2',Roughness=.9); dk.p.inputs['Base Color'].default_value=(.03,.014,.007,1)
    for i in range(130):
        cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; sp=cu.splines.new('NURBS'); sp.points.add(3); x,y=random.uniform(-12,12),random.uniform(-7.5,7.5); a=random.gauss(0,.7)+(.3 if i%3 else 1.4); L=random.expovariate(1/.7)
        for q,pt in enumerate(sp.points): t=q/3-.5; pt.co=(x+math.cos(a)*L*t+random.gauss(0,.02),y+math.sin(a)*L*t+random.gauss(0,.02),0,1); pt.radius=.3+(1-abs(t)*2)
        cu.bevel_depth=random.uniform(.0012,.0045); o=bpy.data.objects.new('s',cu); S.collection.objects.link(o); cu.materials.append((dk if i%4==0 else sc).m)
    dust=M('dust',Roughness=1); dust.p.inputs['Base Color'].default_value=(.34,.28,.22,1)
    for i in range(420):
        bpy.data.meshes
        r=random.uniform(.003,.011); me=bpy.data.meshes.new('d'); me.from_pydata([(r*math.cos(k*1.05)*random.uniform(.6,1.3),r*math.sin(k*1.05),.004) for k in range(6)],[],[tuple(range(6))]); o=bpy.data.objects.new('d',me); o.location=(random.uniform(-12,12),random.uniform(-7.5,7.5),0); S.collection.objects.link(o); me.materials.append(dust.m)
    # an old cup ring
    rg=M('ring',Roughness=.35,Alpha=.35); rg.p.inputs['Base Color'].default_value=(.02,.008,.003,1); q=rg.noise(1.6,6); rg.to(rg.ramp(q,(.4,(0,0,0)),(.62,(.55,.55,.55))),'Alpha')
    for x,y,r in((-7.6,-2.2,.78),(8.4,-4.6,.8)):
        o=lathe([(r,.003),(r+.05,.0035),(r+.075,.003)],rg.m,wob=.004); o.location=(x,y,0)
    BG.default_value=.62; sun((.9,-.45,-.55),1.7,.08); cam(0,0,24,15,2400) if len(sys.argv)<5 else cam(-5,2,9,6,900)
if WHAT=='cup':
    c=M('clay',Roughness=.82); a=c.noise(2.2,8,rough=.65); col=c.ramp(a,(.3,(.30,.105,.045)),(.55,(.44,.175,.08)),(.75,(.56,.27,.14)))
    ln=c.noise(9,3,st=(.02,.02,2.6)); col=c.mix(.5,col,c.ramp(ln,(.35,(.62,.58,.55)),(.65,(1.12,1.1,1.08))),'MULTIPLY'); sp=c.noise(26,3); col=c.mix(1,col,c.ramp(sp,(.30,(.35,.3,.28)),(.37,(1,1,1))),'MULTIPLY'); c.to(col,'Base Color')
    b=c.bump(ln,.5,.02); c.bump(sp,.25,.01,b)
    R=.86;H=1.75
    out=[(.0,.0),(.50,.0),(.55,.03),(.57,.10),(.60,.4),(.655,.8),(.72,1.15),(.79,1.45),(R-.015,1.66),(R+.01,H-.05),(R+.005,H-.01),(R-.03,H+.012),(R-.07,H),(R-.09,H-.05),(R-.115,H-.2),(R-.17,1.3),(R-.25,.9)]
    lathe(out,c.m,wob=.006)
    t=M('tea',Roughness=.09,Coat_Weight=.3); t.p.inputs['IOR'].default_value=1.33
    n=t.noise(2.6,6,dist=1.2); tc=t.ramp(n,(.3,(.36,.155,.055)),(.7,(.50,.25,.105)))
    g=t.n.new('ShaderNodeTexGradient'); g.gradient_type='SPHERICAL'; mp=t.n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.28,1.28,1.28); t.l.new(t.tc.outputs['Object'],mp.inputs[0]); t.l.new(mp.outputs[0],g.inputs[0])
    edge=t.ramp(g.outputs[1],(.0,(1,1,1)),(.10,(.75,.75,.75)),(.26,(0,0,0))); t.to(t.mix(edge,tc,(.20,.075,.025)),'Base Color'); t.bump(t.noise(5,3),.05,.02)
    tea=lathe([(0,0),(.35,.0),(.60,.0),(.70,.008),(.735,.03)],t.m); tea.location.z=1.46
    fo=M('foam',Roughness=.25,Coat_Weight=.5,Alpha=.75); fo.p.inputs['Base Color'].default_value=(.66,.42,.23,1); random.seed(3)
    for i in range(170):
        a=random.gauss(2.2,1.1); r=.71-abs(random.gauss(0,.055)); q=random.uniform(.006,.026)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=q,location=(r*math.cos(a),r*math.sin(a),1.468)); o=bpy.context.object; o.scale.z=.55; o.data.materials.append(fo.m)
        for f in o.data.polygons: f.use_smooth=True
    catcher(); e.image=bpy.data.images.load(bpy.utils.resource_path('LOCAL')+'/datafiles/studiolights/world/courtyard.exr'); BG.default_value=.42; sun((.8,-.5,-.95),2.1,.12); cam(.55,-.45,5.6,4.6,1120,eye=(-6.4,-3.6,15))
if WHAT=='pen':
    bl=M('blk',Roughness=.18,Coat_Weight=1); bl.p.inputs['Base Color'].default_value=(.012,.02,.05,1); sm=bl.noise(3,8); bl.to(bl.ramp(sm,(.35,(.10,.10,.10)),(.7,(.34,.34,.34))),'Roughness')
    st=M('steel',Metallic=1,Roughness=.22); st.p.inputs['Base Color'].default_value=(.75,.72,.66,1)
    r=.105
    parts=[([(0,0),(.018,.0),(.022,.05),(.05,.16),(.085,.34)],st),([(.085,.34),(.098,.42),(r,.7),(r+.004,1.9),(r,2.5)],bl),([(r,2.5),(r+.014,2.51),(r+.014,2.6),(r,2.61)],st),([(r,2.61),(r+.006,2.7),(r+.002,3.6),(.09,3.95),(.075,4.0)],bl),([(.075,4.0),(.05,4.01),(.045,4.22),(.03,4.25),(0,4.25)],st)]
    root=bpy.data.objects.new('r',None); S.collection.objects.link(root)
    for p,mm in parts: o=lathe(p,mm.m,64); o.parent=root
    bpy.ops.mesh.primitive_cube_add(size=1); cl=bpy.context.object; cl.scale=(.035,.02,1.15); cl.location=(.02,-.145,3.35); cl.data.materials.append(st.m); bv=cl.modifiers.new('b','BEVEL'); bv.width=.01; bv.segments=3; cl.parent=root
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.035,location=(.02,-.135,2.8)); bpy.context.object.data.materials.append(st.m); bpy.context.object.parent=root
    root.rotation_euler=(math.radians(-90),0,0); root.location=(0,-2.1,.12)
    piv=bpy.data.objects.new('v',None); S.collection.objects.link(piv); root.parent=piv; piv.rotation_euler=(0,0,math.radians(28))
    catcher(); BG.default_value=.6; sun((.8,-.5,-.95),2.3,.10); cam(0,0,3.4,5,480)
if WHAT in('wall','frame'):
    if WHAT=='wall':
        p=M('paint',Roughness=.38,Coat_Weight=.2); a=p.noise(.5,8,rough=.65); col=p.ramp(a,(.3,(.125,.205,.185)),(.7,(.17,.265,.24)))
        gr=p.noise(1.1,10,st=(1.3,.7,1),rough=.62); col=p.mix(1,col,p.ramp(gr,(.30,(.74,.70,.62)),(.52,(1,1,1))),'MULTIPLY')
        ch=p.noise(2.3,12,rough=.78,dist=.5); cm=p.ramp(ch,(.635,(0,0,0)),(.645,(1,1,1))); col=p.mix(cm,col,(.16,.085,.05)); p.to(col,'Base Color')
        b=p.bump(p.noise(16,4),.06,.02); b2=p.bump(p.noise(.7,2),.35,.12,b); p.bump(cm,.4,-.01,b2)
        for i in range(-2,3):          # panels, with a gap and a cover strip between them
            bpy.ops.mesh.primitive_cube_add(size=1,location=(i*6.2,0,-.05)); o=bpy.context.object; o.scale=(6.16,12,.1); bpy.ops.object.transform_apply(location=True,scale=True); o.data.materials.append(p.m); bv=o.modifiers.new('b','BEVEL'); bv.width=.03; bv.segments=3
            for q in range(-9,10):
                for dx in(-2.92,2.92):
                    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=10,radius=.07,location=(i*6.2+dx,q*.62,.0)); r=bpy.context.object; r.scale.z=.45; r.data.materials.append(p.m)
                    for f in r.data.polygons: f.use_smooth=True
        dk=M('dk'); dk.p.inputs['Base Color'].default_value=(.02,.03,.03,1); plane(60,30,dk.m,-.12)
        BG.default_value=.5; sun((.75,-.35,-.6),1.6,.15); cam(0,0,21.6,9.2,2000)
    else:
        s=M('steel',Metallic=1,Roughness=.24); s.p.inputs['Base Color'].default_value=(.62,.62,.60,1); br=s.noise(30,4,st=(1,.03,1)); s.bump(br,.05,.01); d=s.noise(1.5,9,rough=.7); s.to(s.ramp(d,(.35,(.16,.16,.16)),(.7,(.45,.45,.45))),'Roughness')
        # rounded frame: a bevelled curve swept around the glass
        W,H,rr=5.0,6.0,.32; cu=bpy.data.curves.new('f','CURVE'); cu.dimensions='3D'; sp=cu.splines.new('POLY'); pts=[]
        for cx,cy,a0 in((W/2-rr,H/2-rr,0),(-W/2+rr,H/2-rr,90),(-W/2+rr,-H/2+rr,180),(W/2-rr,-H/2+rr,270)):
            for k in range(13): a=math.radians(a0+k*7.5); pts.append((cx+rr*math.cos(a),cy+rr*math.sin(a),.06))
        sp.points.add(len(pts)-1); sp.use_cyclic_u=True
        for q,c in zip(sp.points,pts): q.co=(*c,1)
        pc=bpy.data.curves.new('p','CURVE'); ps=pc.splines.new('POLY'); prof=[(-.15,-.06),(-.15,.05),(-.12,.10),(-.03,.13),(.05,.11),(.10,.04),(.15,.0),(.15,-.06)]; ps.points.add(7); ps.use_cyclic_u=True
        for q,c in zip(ps.points,prof): q.co=(c[0],c[1],0,1)
        po=bpy.data.objects.new('p',pc); S.collection.objects.link(po); cu.bevel_mode='OBJECT'; cu.bevel_object=po; o=bpy.data.objects.new('f',cu); S.collection.objects.link(o); cu.materials.append(s.m)
        for x in(-W/2,W/2):
            for y in(-H*.3,H*.3):
                bpy.ops.mesh.primitive_cylinder_add(radius=.07,depth=.06,location=(x,y,.19)); o=bpy.context.object; o.data.materials.append(s.m); bv=o.modifiers.new('b','BEVEL'); bv.width=.02; bv.segments=3
                bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,.222)); o=bpy.context.object; o.scale=(.1,.016,.012); o.rotation_euler.z=.7*x+y; k=M('k'); k.p.inputs['Base Color'].default_value=(.01,.01,.01,1); o.data.materials.append(k.m)
        catcher(); BG.default_value=.8; sun((.75,-.35,-.6),2,.15); cam(0,0,6,7,840)
S.render.filepath=f'/home/user/b3d/a_{WHAT}.png'; bpy.ops.render.render(write_still=True)
