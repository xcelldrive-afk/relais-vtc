import sys; sys.path.insert(0,'/home/claude/film')
import bpy,math,time,os; from scene import *; from mathutils import noise
root,wheels,head,lights,cam=build(); s=bpy.context.scene; s.render.resolution_x,s.render.resolution_y=(int(x) for x in os.environ.get('RES','960x540').split('x')); s.cycles.samples=int(os.environ.get('SPP',22))
LEN={'a':52,'b':64,'c':84,'d':50,'e':1}
ease=lambda k:k*k*(3-2*k)
mix=lambda a,b,k:Vector(a).lerp(Vector(b),k)
def look(p,t,lens,f,fst,shake,fr):
    p=Vector(p); t=Vector(t); w=Vector((noise.noise((fr*.045,1.3,0)),noise.noise((fr*.045,5.1,0)),noise.noise((fr*.05,9.7,0))))*shake
    cam.location=p+w; cam.rotation_euler=(t+w*.4-p-w).to_track_quat('-Z','Y').to_euler(); cam.data.lens=lens; cam.data.dof.focus_distance=f or (t-p).length; cam.data.dof.aperture_fstop=fst
def pose(k,f):
    n=LEN[k]; u=f/max(1,n-1); y=0; H=8; ST=1
    if k=='a':
        flick=[0]*14+[9,1,0,6,14]; H=flick[f] if f<len(flick) else 12+4*math.exp(-(f-18)/9); ST=.22+.78*ease(min(1,max(0,(f-8)/34)))
        p,t=mix((2.85,-4.15,.70),(2.3,-4.95,.84),ease(u)),mix((.72,-2.2,.70),(.5,-2.3,.72),u); arg=(p,t,60,(p-Vector((.72,-2.42,.72))).length,1.8,.006)
    if k=='b':
        y=6-V*f/FPS; o=mix((4.0,-7.0,.62),(5.4,.9,.9),ease(u)); t=mix((.1,-1.0,.72),(-.1,-.35,.7),u); arg=(o,t,31+4*u,None,2.2,.035); ST=1.5
    if k=='c':
        y=52-V*f/FPS; e=ease(u); o=mix((-1.5,8.2,1.0),(1.6,17.5,6.2),e); t=mix((.6,-14,1.1),(5.2,-40,.2),e); arg=(o,t,31,mix((8,0,0),(17,0,0),e).x,3.2,.04); ST=.25*(1-e)
    if k=='d':
        o=mix((.75,-12.2,.52),(.35,-8.7,.60),ease(u)); t=mix((.1,0,.98),(.05,0,.92),u); arg=(o,t,75,(o-Vector((0,-2.4,.7))).length,2.0,.012); H=9+70*max(0,(u-.78)/.22)**2
    if k=='e': arg=((46,96,26),(34,-300,10),32,300,8,0); ST=0; y=-30
    root.location=(0,y,0); a=-y/.385
    for w in wheels.values(): w.rotation_euler=(a,0,0)
    root.children[0].location.z=.008*noise.noise((f*.12,0,0)) if k in 'bc' else 0
    p,t,l,fo,fs,sh=arg; look(Vector(p)+Vector((0,y if k in 'bc' else 0,0)),Vector(t)+Vector((0,y if k in 'bc' else 0,0)),l,fo,fs,sh,f+ord(k)*50)
    emission(head).default_value=H
    for x in lights: x.energy=26*H
    for l_,e in car.studio: l_.energy=e*ST
def keys(k):
    for ob in (root,cam,root.children[0],*wheels.values()): ob.animation_data_clear()
    for f in range(-1,LEN[k]+1):
        pose(k,min(max(f,0),LEN[k]-1) if k not in 'bc' else f)
        for ob in (root,cam,*wheels.values()):
            ob.keyframe_insert('location',frame=f); ob.keyframe_insert('rotation_euler',frame=f)
def render(k,frames):
    keys(k); os.makedirs(f'/home/claude/film/ex{os.environ.get("T","")}/{k}',exist_ok=True)
    for f in frames:
        out=f'/home/claude/film/ex{os.environ.get("T","")}/{k}/{f:03d}.exr'
        if os.path.exists(out): continue
        s.frame_set(f); pose_static(k,f); s.cycles.seed=f; s.render.filepath=out[:-4]+'.tmp.exr'; a=time.time(); bpy.ops.render.render(write_still=True); os.rename(out[:-4]+'.tmp.exr',out); print(k,f,round(time.time()-a,1),flush=True)
def pose_static(k,f):
    # valeurs non animées par clés : phares, lumières, optique
    loc=[(o,o.location.copy(),o.rotation_euler.copy()) for o in (root,cam)]; pose(k,f); s.frame_set(f)
if __name__=='__main__':
    for a in sys.argv[1:]:
        k,_,r=a.partition(':'); fr=eval(r) if r else range(LEN[k]); render(k,fr)
