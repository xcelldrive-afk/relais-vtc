"""Plateau du film : quai mouillé au bord de la Loire, à l'aube. Voiture « Car Concept » (Unity Fan / Khronos, CC BY 4.0), retouchée. Tout est en images de synthèse."""
import bpy, math, random, sys
from mathutils import Vector
A="/home/claude/film/assets/"
FPS=24; V=13.0  # m/s
random.seed(7)

def lin(h): 
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)

class N:
    """petit assistant de nœuds"""
    def __init__(s,mat): s.t=mat.node_tree; s.t.nodes.clear()
    def __call__(s,k,**kw):
        n=s.t.nodes.new(k)
        for a,v in kw.items():
            if a.startswith('i_'): n.inputs[a[2:].replace('_',' ')].default_value=v
            else: setattr(n,a,v)
        return n
    def l(s,a,b): s.t.links.new(a,b)
    def math(s,op,a,b=None):
        n=s('ShaderNodeMath',operation=op)
        for i,x in enumerate((a,b)):
            if x is None: continue
            if isinstance(x,(int,float)): n.inputs[i].default_value=x
            else: s.l(x,n.inputs[i])
        return n.outputs[0]

FOG=lin('#6a6f78')
def finish(n,shader,fog=1.0):
    """brume : la couleur de l'air gagne avec la distance, aussi dans les reflets"""
    out=n('ShaderNodeOutputMaterial')
    if not fog: n.l(shader,out.inputs[0]); return
    lp=n('ShaderNodeLightPath'); d=n.math('MULTIPLY',lp.outputs['Ray Length'],-.0016*fog); k=n.math('SUBTRACT',1,n.math('EXPONENT',d))
    e=n('ShaderNodeEmission'); g=n('ShaderNodeNewGeometry')
    # plus chaude vers le soleil (‑Y)
    sep=n('ShaderNodeSeparateXYZ'); n.l(g.outputs['Incoming'],sep.inputs[0])
    r=n('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[0].color=lin('#26384a'); r.color_ramp.elements[1].position=1; r.color_ramp.elements[1].color=lin('#d99a62')
    n.l(sep.outputs['Y'],r.inputs[0]); n.l(r.outputs[0],e.inputs[0]); e.inputs[1].default_value=.55
    m=n('ShaderNodeMixShader'); n.l(k,m.inputs[0]); n.l(shader,m.inputs[1]); n.l(e.outputs[0],m.inputs[2]); n.l(m.outputs[0],out.inputs[0])

def mat(name): 
    m=bpy.data.materials.new(name)
    try: m.use_nodes=True
    except Exception: pass
    return m
def simple(name,color,rough=.5,metal=0,emit=None,strength=0,fog=1):
    m=mat(name); n=N(m); b=n('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value=lin(color); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=lin(emit); b.inputs['Emission Strength'].default_value=strength
    finish(n,b.outputs[0],fog); return m

def road():
    m=mat('route'); n=N(m); tc=n('ShaderNodeTexCoord'); P=tc.outputs['Object']
    big=n('ShaderNodeTexNoise',i_Scale=.33,i_Detail=4.0,i_Roughness=.55); n.l(P,big.inputs['Vector'])
    pud=n('ShaderNodeValToRGB'); pud.color_ramp.elements[0].position=.46; pud.color_ramp.elements[1].position=.56; n.l(big.outputs[0],pud.inputs[0])
    fine=n('ShaderNodeTexNoise',i_Scale=95.0,i_Detail=3.0); n.l(P,fine.inputs['Vector'])
    vor=n('ShaderNodeTexVoronoi',i_Scale=130.0); n.l(P,vor.inputs['Vector'])
    b=n('ShaderNodeBsdfPrincipled')
    ro=n('ShaderNodeMapRange'); n.l(pud.outputs[0],ro.inputs[0]); ro.inputs[3].default_value=.045; ro.inputs[4].default_value=.27; n.l(ro.outputs[0],b.inputs['Roughness'])
    # marquage usé
    s=n('ShaderNodeSeparateXYZ'); n.l(P,s.inputs[0])
    def band(x0,w): return n.math('LESS_THAN',n.math('ABSOLUTE',n.math('SUBTRACT',s.outputs[0],x0)),w)
    dash=n.math('LESS_THAN',n.math('PINGPONG',s.outputs[1],4.5),1.5)
    mk=n.math('MAXIMUM',n.math('MULTIPLY',band(1.9,.07),dash),n.math('MAXIMUM',band(5.3,.08),band(-1.9,.08)))
    wear=n.math('GREATER_THAN',fine.outputs[0],.42); mk=n.math('MULTIPLY',mk,wear)
    c=n('ShaderNodeMix',data_type='RGBA'); c.inputs[6].default_value=lin('#1b1d20'); c.inputs[7].default_value=lin('#a9a69c'); n.l(mk,c.inputs[0]); n.l(c.outputs[2],b.inputs['Base Color'])
    bp=n('ShaderNodeBump'); n.l(vor.outputs[0],bp.inputs['Height']); st=n.math('MULTIPLY',pud.outputs[0],.32); n.l(st,bp.inputs['Strength']); bp.inputs['Distance'].default_value=.008
    n.l(bp.outputs[0],b.inputs['Normal']); b.inputs['Specular IOR Level'].default_value=.6
    finish(n,b.outputs[0]); return m

def water():
    m=mat('loire'); n=N(m); tc=n('ShaderNodeTexCoord'); mp=n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,.45,1); n.l(tc.outputs['Object'],mp.inputs[0])
    w=n('ShaderNodeTexNoise',i_Scale=.55,i_Detail=6.0,i_Roughness=.6); n.l(mp.outputs[0],w.inputs['Vector'])
    b=n('ShaderNodeBsdfPrincipled',i_Roughness=.05); b.inputs['Base Color'].default_value=lin('#07161a')
    bp=n('ShaderNodeBump',i_Strength=.55,i_Distance=.35); n.l(w.outputs[0],bp.inputs['Height']); n.l(bp.outputs[0],b.inputs['Normal']); finish(n,b.outputs[0]); return m

def facade(name,wall,lit=.33,power=2.0):
    m=mat(name); n=N(m); g=n('ShaderNodeNewGeometry'); s=n('ShaderNodeSeparateXYZ'); n.l(g.outputs['Position'],s.inputs[0])
    nn=n('ShaderNodeSeparateXYZ'); n.l(g.outputs['Normal'],nn.inputs[0])
    side=n.math('GREATER_THAN',n.math('ABSOLUTE',nn.outputs[0]),.5)
    u=n.math('ADD',n.math('MULTIPLY',s.outputs[1],side),n.math('MULTIPLY',s.outputs[0],n.math('SUBTRACT',1,side)))
    uu=n.math('DIVIDE',u,2.6); vv=n.math('DIVIDE',s.outputs[2],3.3)
    cu=n.math('FLOOR',uu); cv=n.math('FLOOR',vv); fu=n.math('FRACT',uu); fv=n.math('FRACT',vv)
    win=n.math('MULTIPLY',n.math('MULTIPLY',n.math('GREATER_THAN',fu,.28),n.math('LESS_THAN',fu,.72)),n.math('MULTIPLY',n.math('GREATER_THAN',fv,.25),n.math('LESS_THAN',fv,.8)))
    win=n.math('MULTIPLY',win,n.math('LESS_THAN',n.math('ABSOLUTE',nn.outputs[2]),.5)); mull=n.math('MULTIPLY',n.math('GREATER_THAN',n.math('ABSOLUTE',n.math('SUBTRACT',fu,.5)),.014),n.math('GREATER_THAN',n.math('ABSOLUTE',n.math('SUBTRACT',fv,.62)),.012))
    dim=n.math('ADD',.25,n.math('MULTIPLY',fv,1.1)); win=n.math('MULTIPLY',win,mull)
    cx=n('ShaderNodeCombineXYZ'); n.l(cu,cx.inputs[0]); n.l(cv,cx.inputs[1]); oi=n('ShaderNodeObjectInfo'); n.l(oi.outputs['Random'],cx.inputs[2])
    wn=n('ShaderNodeTexWhiteNoise'); n.l(cx.outputs[0],wn.inputs[0])
    on=n.math('MULTIPLY',win,n.math('LESS_THAN',wn.outputs[0],lit))
    b=n('ShaderNodeBsdfPrincipled',i_Roughness=.7); mix=n('ShaderNodeMix',data_type='RGBA'); mix.inputs[6].default_value=lin(wall); mix.inputs[7].default_value=lin('#0b1116'); n.l(win,mix.inputs[0]); n.l(mix.outputs[2],b.inputs['Base Color'])
    ramp=n('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color=lin('#ff9d45'); ramp.color_ramp.elements[1].color=lin('#ffe0b0'); n.l(wn.outputs[1],ramp.inputs[0]); n.l(ramp.outputs[0],b.inputs['Emission Color'])
    vary=n('ShaderNodeSeparateColor'); n.l(wn.outputs[1],vary.inputs[0]); n.l(n.math('MULTIPLY',n.math('MULTIPLY',on,dim),n.math('MULTIPLY',n.math('ADD',.25,vary.outputs[1]),power)),b.inputs['Emission Strength']); finish(n,b.outputs[0]); return m

def cube(x,y,z,sx,sy,sz,m,name='b'):
    me=bpy.data.meshes.get('_cube')
    if not me:
        bpy.ops.mesh.primitive_cube_add(size=1); me=bpy.context.object.data; me.name='_cube'; bpy.data.objects.remove(bpy.context.object)
    o=bpy.data.objects.new(name,me.copy()); o.data.materials.append(m); o.location=(x,y,z+sz/2); o.scale=(sx,sy,sz); bpy.context.scene.collection.objects.link(o); return o
def plane(x0,x1,y0,y1,z,m):
    me=bpy.data.meshes.new('p'); me.from_pydata([(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)],[],[(0,1,2,3)]); me.materials.append(m); o=bpy.data.objects.new('p',me); bpy.context.scene.collection.objects.link(o); return o
def beam(a,b,r,m,parent=None):
    a,b=Vector(a),Vector(b); bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=r,depth=(b-a).length,location=(a+b)/2); o=bpy.context.object; o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler(); o.data.materials.append(m); o.parent=parent; return o

def world(sun=1.0):
    s=bpy.context.scene; w=bpy.data.worlds.new('ciel'); s.world=w
    try: w.use_nodes=True
    except Exception: pass
    n=N(w); tc=n('ShaderNodeTexCoord'); s3=n('ShaderNodeSeparateXYZ'); n.l(tc.outputs['Generated'],s3.inputs[0])
    # dégradé d'aube
    r=n('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=0; e[0].color=lin('#e8a262'); e[1].position=1; e[1].color=lin('#0a1a2e')
    for p,c in ((.055,'#d48a5c'),(.13,'#8f7072'),(.25,'#3f5064'),(.45,'#1c3148')): x=e.new(p); x.color=lin(c)
    n.l(s3.outputs[2],r.inputs[0])
    # côté opposé au soleil : bleu
    r2=n('ShaderNodeValToRGB'); e=r2.color_ramp.elements; e[0].color=lin('#50606e'); e[1].color=lin('#081424'); x=e.new(.2); x.color=lin('#2a3d50'); n.l(s3.outputs[2],r2.inputs[0])
    f=n('ShaderNodeMapRange'); n.l(s3.outputs[1],f.inputs[0]); f.inputs[1].default_value=.35; f.inputs[2].default_value=-.95
    mx=n('ShaderNodeMix',data_type='RGBA'); n.l(f.outputs[0],mx.inputs[0]); n.l(r2.outputs[0],mx.inputs[6]); n.l(r.outputs[0],mx.inputs[7])
    # nuages étirés
    mp=n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.3,1.3,9); n.l(tc.outputs['Generated'],mp.inputs[0])
    c=n('ShaderNodeTexNoise',i_Scale=2.2,i_Detail=9.0,i_Roughness=.6,i_Distortion=.35); n.l(mp.outputs[0],c.inputs['Vector'])
    cr=n('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.48; cr.color_ramp.elements[1].position=.74; n.l(c.outputs[0],cr.inputs[0])
    lit=n('ShaderNodeMix',data_type='RGBA'); lit.inputs[6].default_value=lin('#26364a'); lit.inputs[7].default_value=lin('#ffb27a'); n.l(f.outputs[0],lit.inputs[0])
    mc=n('ShaderNodeMix',data_type='RGBA'); n.l(n.math('MULTIPLY',cr.outputs[0],.55),mc.inputs[0]); n.l(mx.outputs[2],mc.inputs[6]); n.l(lit.outputs[2],mc.inputs[7])
    bg=n('ShaderNodeBackground'); n.l(mc.outputs[2],bg.inputs[0]); bg.inputs[1].default_value=.55*sun; o=n('ShaderNodeOutputWorld'); n.l(bg.outputs[0],o.inputs[0])

def lamp(y,x=6.1):
    met=bpy.data.materials.get('fonte') or simple('fonte','#1a2022',.35,.8); gl=bpy.data.materials.get('ampoule') or simple('ampoule','#000000',1,0,'#ffb866',42,0)
    beam((x,y,0),(x,y,6.4),.06,met); beam((x,y,6.4),(x-1.7,y,6.75),.045,met); cube(x-1.9,y,6.66,.62,.24,.07,met); cube(x-1.9,y,6.635,.5,.18,.02,gl)
    l=bpy.data.lights.new('l','SPOT'); l.energy=520; l.color=(1,.62,.3); l.spot_size=2.3; l.spot_blend=.7; l.shadow_soft_size=.15; o=bpy.data.objects.new('l',l); o.location=(x-1.9,y,6.55); o.visible_glossy=False; bpy.context.scene.collection.objects.link(o)

def city():
    fa=[facade('f1','#5d574e',.24),facade('f2','#3b4146',.18),facade('f3','#6b6153',.28)]; dark=simple('sombre','#1b2226',.6)
    plane(-13.5,5.9,-900,400,0,road()); 
    cube(6.4,-250,-.02,1.1,1300,.16,simple('bordure','#6b675f',.45)); cube(-14.6,-250,0,2.4,1300,.16,simple('trottoir','#4a4a48',.45))
    plane(7,900,-1500,500,-3.2,water()); cube(6.95,-250,-3.4,.3,1300,3.5,dark)
    rail=simple('garde-corps','#20282b',.3,.9)
    for z in (.55,1.02): beam((6.75,400,z),(6.75,-700,z),.022,rail)
    for y in range(60,-260,-2): beam((6.75,y,.1),(6.75,y,1.03),.02,rail)
    # rive proche : immeubles nantais, balcons et corniches
    y=70
    while y>-420:
        d=random.uniform(11,19); h=random.choice((13.2,16.5,16.5,19.8)); m=random.choice(fa); cube(-22,y-d/2,0,12,d-.15,h,m); cube(-21.8,y-d/2,h,12.6,d,.5,dark)
        for k in range(1,int(h/3.3)): cube(-15.85,y-d/2,3.3*k-.1,.5,d-1,.14,dark)
        cube(-22,y-d/2,h+.5,8,d-1.5,2.6,dark); y-=d
    # la ville derrière le quai
    for i in range(150):
        x=random.uniform(-330,-48); y=random.uniform(-900,60); cube(x,y,0,random.uniform(14,30),random.uniform(14,34),random.uniform(11,24),random.choice(fa))
    # rive opposée
    for i in range(130):
        y=random.uniform(-1150,260); x=random.uniform(235,420); cube(x,y,-1,random.uniform(14,34),random.uniform(14,36),random.uniform(12,34),random.choice(fa))
    plane(228,900,-1500,500,-.6,dark)
    # au bout du quai, dans l'axe du soleil
    for i in range(70):
        x=random.uniform(-190,200); y=random.uniform(-980,-620)
        if -4<x<58: continue
        cube(x,y,0,random.uniform(14,34),20,random.uniform(12,30)+max(0,(-y-800))*.05,random.choice(fa))
    cube(74,-800,0,30,18,118,fa[1],'tour')                                   # la grande tour
    for x in (-52,-30): cube(x,-760,0,12,14,58,dark); cube(x,-760,58,1,1,10,dark)  # la cathédrale
    cube(-41,-790,0,28,60,44,dark)
    # grue jaune du port
    ye=simple('jaune','#c98a1c',.45); red=simple('balise','#000000',1,0,'#ff2a18',90,0); G=(152,-420)
    for sx in (-8,8):
        for sy in (-8,8): beam((G[0]+sx,G[1]+sy,-2),(G[0]+sx*.5,G[1]+sy*.5,34),.7,ye)
    for z in (6,16,26):
        k=8-4*(z+2)/36
        for sy in (-1,1): beam((G[0]-k,G[1]+sy*k,z),(G[0]+k,G[1]+sy*k,z),.35,ye); beam((G[0]-k,G[1]+sy*k,z),(G[0]+k-1.1,G[1]+sy*(k-1.1),z+10),.25,ye)
    cube(G[0],G[1],34,13,10,5,ye); beam((G[0]-46,G[1],41),(G[0]+20,G[1],41),1.1,ye); beam((G[0]-46,G[1],46),(G[0]+20,G[1],46),.5,ye)
    for k in range(-44,20,6): beam((G[0]+k,G[1],41),(G[0]+k+3,G[1],46),.28,ye); beam((G[0]+k+3,G[1],46),(G[0]+k+6,G[1],41),.28,ye)
    beam((G[0],G[1],39),(G[0],G[1],58),.8,ye); beam((G[0],G[1],58),(G[0]-44,G[1],46),.16,ye); beam((G[0],G[1],58),(G[0]+18,G[1],46),.16,ye)
    for p in ((G[0],G[1],59),(G[0]-46,G[1],47)): cube(*p,.9,.9,.9,red)
    cube(74,-800,119,2.4,2.4,2.4,red)
    # pont : tablier, arcs, feux
    by=-300; cube(118,by,7,226,13,1.7,dark); wl=simple('feu-pont','#000000',1,0,'#ffc27a',60,0)
    for i in range(4):
        cube(30+i*58,by,-5,5,11,12.5,dark)
    for sy in (-6,6):
        pts=[(12+212*t/40,by+sy,8.7+30*math.sin(math.pi*t/40)) for t in range(41)]
        for a,b in zip(pts,pts[1:]): beam(a,b,.7,dark)
        for p in pts[2:-2:2]: beam((p[0],p[1],8.7),p,.12,dark)
    for i in range(18): cube(12+i*12.5,by+6.6,12.5,.5,.5,.35,wl); beam((12+i*12.5,by+6.6,8),(12+i*12.5,by+6.6,12.5),.08,dark)
    for y in range(66,-420,-24): lamp(y)

def paint():
    m=mat('laque'); n=N(m); b=n('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value=lin('#0c1518'); b.inputs['Metallic'].default_value=.55; b.inputs['Roughness'].default_value=.32
    b.inputs['Coat Weight'].default_value=1; b.inputs['Coat Roughness'].default_value=.025; b.inputs['Coat IOR'].default_value=1.6
    # gouttes de pluie
    tc=n('ShaderNodeTexCoord'); v=n('ShaderNodeTexVoronoi',i_Scale=55.0); n.l(tc.outputs['Object'],v.inputs['Vector']); r=n('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.08; r.color_ramp.elements[0].color=(1,1,1,1); r.color_ramp.elements[1].position=.26; r.color_ramp.elements[1].color=(0,0,0,1); n.l(v.outputs[0],r.inputs[0])
    bp=n('ShaderNodeBump',i_Strength=.35,i_Distance=.004); n.l(r.outputs[0],bp.inputs['Height']); n.l(bp.outputs[0],b.inputs['Coat Normal']); o=n('ShaderNodeOutputMaterial'); n.l(b.outputs[0],o.inputs[0]); return m

def car():
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=A+'car.glb'); new=[o for o in bpy.data.objects if o not in before]
    root=bpy.data.objects.new('voiture',None); bpy.context.scene.collection.objects.link(root); body=bpy.data.objects.new('caisse',None); bpy.context.scene.collection.objects.link(body); body.parent=root
    bpy.context.view_layer.update(); wheels={}; pl=paint(); trim=simple('noir','#07090a',.25,0,fog=0); chrome=simple('chrome','#9aa0a2',.12,1,fog=0); lea=simple('cuir','#2a211b',.5,fog=0)
    head=simple('phares','#000000',1,0,'#dff0ff',0,0); tail=simple('feux','#000000',1,0,'#ff1508',9,0)
    meshes=[o for o in new if o.type=='MESH']
    for o in meshes:
        mw=o.matrix_world.copy(); o.parent=None; o.matrix_world=mw
        if o.name.startswith('License') or 'Emblem' in o.name: bpy.data.objects.remove(o); continue
        for i,m in enumerate(o.data.materials):
            k=m.name
            if k.startswith('Paint 1'): o.data.materials[i]=pl
            elif k.startswith('Paint 2'): o.data.materials[i]=trim
            elif k=='Headlight': o.data.materials[i]=head
            elif k=='Brakelight': o.data.materials[i]=tail
            elif k in('Rim1','Brake'): o.data.materials[i]=chrome
            elif k.startswith('Interior 3') or k.startswith('Interior 2'): o.data.materials[i]=lea
    bpy.context.view_layer.update()
    for o in [x for x in bpy.data.objects if x in meshes or x.type=='MESH' and x in new]:
        n=o.name; wheel=n.startswith('Wheel') or n.startswith('Mesh_')
        if wheel:
            c=o.matrix_world.translation; key=(c.x>0,c.y<0)
            if key not in wheels:
                e=bpy.data.objects.new('roue',None); bpy.context.scene.collection.objects.link(e); e.location=(math.copysign(.975,c.x),-1.485*1.07 if c.y<0 else 1.31*1.07,.38); e.parent=root; e.rotation_mode='XYZ'; wheels[key]=e
            e=wheels[key]; mw=o.matrix_world.copy(); mw.translation=(mw.translation.x-math.copysign(.975,c.x),0,0); 
            o.parent=e if 'Pad' not in n else root
            o.matrix_local=mw
            if 'Pad' in n: o.location=(c.x,e.location.y,.38)
        else: 
            mw=o.matrix_world.copy(); o.parent=body; o.matrix_local=mw
    body.scale=(1,1.07,1.1)
    lights=[]
    for sx in (-.72,.72):
        l=bpy.data.lights.new('phare','SPOT'); l.energy=0; l.color=(.86,.94,1); l.spot_size=1.15; l.spot_blend=.8; l.shadow_soft_size=.05; o=bpy.data.objects.new('phare',l); o.location=(sx,-2.62,.62); o.rotation_euler=(math.radians(84),0,math.radians(180)); o.parent=root; o.visible_camera=False; o.visible_glossy=False; bpy.context.scene.collection.objects.link(o); lights.append(l)
        t=bpy.data.lights.new('feu','AREA'); t.energy=9; t.color=(1,.05,.02); t.size=.5; o=bpy.data.objects.new('feu',t); o.location=(sx,2.6,.75); o.rotation_euler=(math.radians(-80),0,0); o.parent=root; o.visible_camera=False; o.visible_glossy=False; bpy.context.scene.collection.objects.link(o)
    # lumières de studio : une grande boîte au-dessus, un liseré de chaque côté. Invisibles, elles dessinent la carrosserie.
    st=[]
    for name,loc,rot,size,e,col in (('dessus',(0,.6,4.6),(0,0,0),(1.5,6.5),150,(.62,.8,1)),('gauche',(-5.2,.5,2.1),(0,math.radians(-68),0),(.5,6),90,(1,.7,.42)),('droite',(5.2,.5,2.1),(0,math.radians(68),0),(.5,6),90,(.6,.8,1)),('arriere',(0,6.5,2.2),(math.radians(-70),0,0),(5,.6),90,(1,.62,.35))):
        l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size,l.size_y=size; l.energy=e; l.color=col; o=bpy.data.objects.new(name,l); o.location=loc; o.rotation_euler=rot; o.parent=root; o.visible_camera=False; bpy.context.scene.collection.objects.link(o); st.append((l,e))
    col=bpy.data.collections.new('car_only')
    for o in bpy.data.objects:
        p=o
        while p.parent: p=p.parent
        if p==root and o.type=='MESH': col.objects.link(o)
    for l,_ in st:
        for o in bpy.data.objects:
            if o.data==l: o.light_linking.receiver_collection=col   # elles n'éclairent que la voiture
    car.studio=st
    return root,wheels,head,lights

def emission(m): return next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength']

def setup(w=1280,h=720,spp=40):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.04; c.use_denoising=True
    try: c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'; c.denoising_prefilter='FAST'
    except Exception as e: print('denoise',e)
    c.max_bounces=5; c.glossy_bounces=4; c.diffuse_bounces=2; c.transmission_bounces=5; c.transparent_max_bounces=6; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4; c.use_light_tree=True
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.fps=FPS; s.render.use_motion_blur=True; s.render.motion_blur_shutter=.5; s.render.use_persistent_data=True
    s.view_settings.view_transform='Raw'; s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='16'; s.render.image_settings.exr_codec='ZIP'

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True); setup(); world(); city(); r=car()
    sun=bpy.data.lights.new('soleil','SUN'); sun.energy=.7; sun.color=(1,.55,.28); sun.angle=.012; o=bpy.data.objects.new('soleil',sun); o.rotation_euler=(math.radians(87),0,math.radians(1.5)); bpy.context.scene.collection.objects.link(o)
    d=simple('disque','#000000',1,0,'#ffb060',26,0); bpy.ops.mesh.primitive_uv_sphere_add(radius=17,location=(34,-1400,37)); bpy.context.object.data.materials.append(d); bpy.context.object.visible_diffuse=False
    cd=bpy.data.cameras.new('cam'); co=bpy.data.objects.new('cam',cd); bpy.context.scene.collection.objects.link(co); bpy.context.scene.camera=co; cd.sensor_width=36; cd.clip_end=3000; cd.dof.use_dof=True; cd.dof.aperture_blades=0; cd.dof.aperture_ratio=1.6
    return (*r,co)
