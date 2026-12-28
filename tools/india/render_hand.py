exec(open('hand_rig.py').read())
import json,random
RES=int(sys.argv[1]); SPP=int(sys.argv[2]); FR=[int(x) for x in sys.argv[3].split(',')]; NF=14; W=.32
P=json.load(open('/home/user/b3d/pinch.json')); pose(P); setup(RES,SPP,W)
S.camera.location=(W/2-.075,-W/2+.095,2)          # the grip sits 75 mm from the left edge and 95 mm from the top
# nails
nm,n,l,p=mat('nail'); p.inputs['Base Color'].default_value=(.80,.50,.40,1); p.inputs['Roughness'].default_value=.25; p.inputs['Coat Weight'].default_value=.3; p.inputs['Subsurface Weight'].default_value=.2; p.inputs['Subsurface Scale'].default_value=.002
from mathutils.bvhtree import BVHTree
NAILS={}; CC0={f:c.copy() for f,c in CC.items()}
dg=bpy.context.evaluated_depsgraph_get(); bvh=BVHTree.FromObject(mesh,dg)
for f in ['index-finger','middle-finger','ring-finger','pinky-finger','thumb']:
    tip=wpos(f+'-tip'); dis=wpos(f+'-phalanx-distal'); ax=(tip-dis).normalized()
    if f=='thumb': d=(tip-wpos('index-finger-tip'))
    else: d=wpos(f+'-phalanx-proximal')-dis; d=-( (wpos(f+'-phalanx-proximal')-wpos(f+'-phalanx-intermediate')).cross(Vector((0,1,0)))) ; d=d if d.dot(Vector((1,0,-.6)))>0 else -d
    d=(d-ax*d.dot(ax)).normalized(); c=tip-ax*(.001 if f=='thumb' else .000)
    hit,no,_,_=bvh.ray_cast(c+d*.03,-d)
    if hit is None: print('nohit',f); continue
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20); o=bpy.context.object; o.data.materials.append(nm)
    for q in o.data.polygons: q.use_smooth=True
    w={'thumb':.0082,'pinky-finger':.0050}.get(f,.0062); y=no.normalized(); x=(ax-y*ax.dot(y)).normalized(); z=x.cross(y)
    M=Matrix((x*w*1.18,y*w*.42,z*w)).transposed().to_4x4(); M.translation=hit-y*w*.22; o.matrix_world=M; NAILS[o]=(f,M.copy())
# shirt sleeve
cm,n,l,p=mat('cloth'); p.inputs['Base Color'].default_value=(.30,.36,.42,1); p.inputs['Roughness'].default_value=.9; p.inputs['Sheen Weight'].default_value=.3
tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); l.new(tc.outputs['UV'],mp.inputs[0]); mp.inputs['Scale'].default_value=(260,700,1)
ch=n.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value=1; l.new(mp.outputs[0],ch.inputs['Vector']); no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=300; l.new(tc.outputs['Object'],no.inputs['Vector'])
b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.25; b.inputs['Distance'].default_value=.0004; l.new(ch.outputs[1],b.inputs['Height']); l.new(b.outputs[0],p.inputs['Normal'])
from mathutils import noise
cx,cy=.0405,-.0085; nu,nv=160,170; vs=[];fs=[];uv=[]
def prof(v):   # distance along the arm -> radius
    if v<.055: return .0375+.0012*math.sin(v*900)*0
    return .0365+.020*min(1,(v-.055)/.25)
for j in range(nv+1):
    v=.45*j/nv
    for i in range(nu):
        a=2*math.pi*i/nu; r=prof(v)
        cuff=v<.052
        nn=noise.noise(Vector((math.cos(a)*1.3,math.sin(a)*1.3,v*26)))*.0048+noise.noise(Vector((math.cos(a)*2.6+5,math.sin(a)*2.6,v*60+a*.7)))*.0026
        r+= nn*(.22 if cuff else min(1,(v-.045)/.03))
        if .050<v<.0535: r-=.0016
        if v<.003: r-=.0012*(1-v/.003)
        vs.append((cx+r*1.02*math.cos(a)+.004*math.sin(v*14),cy+r*1.14*math.sin(a),.069+v))
for j in range(nv):
    for i in range(nu): fs.append((j*nu+i,j*nu+(i+1)%nu,(j+1)*nu+(i+1)%nu,(j+1)*nu+i))
me=bpy.data.meshes.new('sl'); me.from_pydata(vs,[],fs); ul=me.uv_layers.new()
for lp in me.loops: k=lp.vertex_index; ul.data[lp.index].uv=((k%nu)/nu,(k//nu)/nv)
sl=bpy.data.objects.new('sl',me); S.collection.objects.link(sl); me.materials.append(cm); so=sl.modifiers.new('t','SOLIDIFY'); so.thickness=.0016; sl.parent=arm
for q in me.polygons: q.use_smooth=True
bpy.ops.mesh.primitive_uv_sphere_add(radius=.0058); bt=bpy.context.object; bt.scale=(.35,1,1); bt.location=(cx+.0365,cy+.012,.069+.026); bt.parent=arm; bm,_,_,bp=mat('bt'); bp.inputs['Base Color'].default_value=(.85,.82,.74,1); bp.inputs['Roughness'].default_value=.25; bt.data.materials.append(bm)
# the page, as a holdout: hides whatever is under it left of the edge
bpy.ops.mesh.primitive_plane_add(size=1); pg=bpy.context.object; hm=bpy.data.materials.new('h'); hm.use_nodes=True; hn=hm.node_tree; ho=hn.nodes.new('ShaderNodeHoldout'); hn.links.new(ho.outputs[0],hn.nodes['Material Output'].inputs[0]); pg.data.materials.append(hm); pg.visible_shadow=False; pg.visible_diffuse=False; pg.visible_glossy=False
for i in FR:
    t=i/(NF-1); roll=8+80*(t*t*(3-2*t)); az=50+5*math.sin(t*math.pi)
    k=max(0,(t-.5)/.5); k=k*k*(3-2*k); pose({a:([q*(1-.5*k) for q in v] if 'thumb' not in a else v) for a,v in P.items()})
    root.matrix_world=orient(math.radians(roll),az); bpy.context.view_layer.update()
    g=root.matrix_world@AW@POS['index-finger-tip']; th=root.matrix_world@AW@POS['thumb-tip']; m=(g*.5+th*.5)
    root.matrix_world=Matrix.Translation(-m)@root.matrix_world
    bpy.context.view_layer.update()
    for o,(f,M0) in NAILS.items():             # nails follow their fingertip
        o.matrix_world=root.matrix_world@AW@CC[f]@CC0[f].inverted()@AW.inverted()@M0
    pg.location=(.008-.5,0,0); pg.hide_render=t>=.5
    S.render.filepath=f'/home/user/b3d/hand_{i:02d}.png'; bpy.ops.render.render(write_still=True)
