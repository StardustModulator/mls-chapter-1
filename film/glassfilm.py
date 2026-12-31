# Two short films about one glass: the arm breaks it (prologue), the hand holds it (finale).
from kit import *
G=(2.75,0,0); R=.36
def table():
    cyc(9); area((-4,-6,7.5),(2,0,.6),4,820,'#FFF3E2'); area((7,-3,5),(2.4,0,.8),3,260,'#EAF4F8'); area((3,6,6.5),(2.4,0,.8),6,360,'#FFFFFF',2)
def close(x): return ss(x)
def macro():      # the glass alone
    table(); camera(100,2.0); glass(R,1.05,None,G); a=Arm()
    def f(t): a.pose(1.9,3.1,-.5,.9); u=t/6; shoot((2.75-1.6+.5*u,-7.6+1.5*u,1.05),(2.75-.35*(1-u),0,.56),78)
    return f
def wake():       # joints start to move
    table(); camera(90,2.8); a=Arm(); glass(R,1.05,None,G)
    def f(t): u=ss(t,.9,3.8); a.open(.95); a.pose(mix(1.35,1.75,u),mix(1.7,2.45,u),mix(-1.2,-.5,u),mix(1.1,.75,u)); shoot((mix(2.3,2.7,t/4),-7.4,2.2),(.75,0,2.05),55)
    return f
def reachit():    # the arm swings to the glass
    table(); camera(60,4); a=Arm(); glass(R,1.05,None,G)
    def f(t): u=ss(t,.3,3.6); v=ss(t,3.2,6); a.open(1.0); x=mix(1.8,1.72,u)+(G[0]-1.72)*v; a.pose(x,mix(2.4,.62,u),mix(-.5,0,u),mix(.8,0,u)); shoot((mix(3.2,3.8,t/6.5),-9.2+.6*t/6.5,2.3),(1.6,0,1.05),52)
    return f
def touch():      # the jaws close, and do not know when to stop
    table(); camera(100,2.8); a=Arm(); glass(R,1.05,None,G)
    def f(t): u=ss(t,.4,3.0); a.open(mix(1.0,2*R*.9,u)); a.pose(G[0],.62,0,0); shoot((4.5-.3*t/3.6,-4.4,1.9),(2.72,0,.62),85)
    return f
def smash():
    table(); camera(100,2.8); a=Arm(); S=shards(R)
    def f(t):
        T=max(0,t-.12)*.42 if t<2.6 else (2.48*.42)+(t-2.6)*.8; a.open(mix(2*R*.9,.12,ss(t,.05,1.4))); a.pose(G[0],.62,0,0)
        for s in S: p,r=shard_state(s,T); s['o'].location=p+Vector(G); s['o'].rotation_euler=r
        shoot((4.2+.25*t/5,-4.4-.8*t/5,1.9),(2.72,0,mix(.62,.5,t/5)),85)
    return f
def alone():      # it lifts empty jaws
    table(); camera(60,5); a=Arm(); S=shards(R)
    for s in S: p,r=shard_state(s,9); s['o'].location=p+Vector(G); s['o'].rotation_euler=r
    def f(t): u=ss(t,.4,3); a.open(.12); a.pose(mix(G[0],2.55,u),mix(.62,1.7,u),mix(0,-.25,u),0); shoot((3.4-.2*t/5,-9.4-.8*t/5,2.5),(1.7,0,1.2),52)
    return f
TOP=1.05
def rig(water=.0): table(); camera(90,2.8); a=Arm(tool='hand',l1=2.2,l2=1.9,h=1.5); a.tip=0; h=Hand(a.tool); g=glass(R,1.05,None,G,water=.62); return a,h,g
HX=1.18            # hand axis distance from its mount to the fingertips
def above(a,h,g,z,rad,yaw=0,roll=0,x=None): a.pose(G[0] if x is None else x,z+HX,-math.pi/2,yaw,roll); h.set(rad,HX)
def f_shape():    # fingers shape themselves before the touch
    a,h,g=rig()
    def f(t): u=ss(t,.3,3.4); above(a,h,g,mix(1.75,.72,u),mix(.34,.62,ss(t,.2,2.2))); shoot((4.9-.5*t/5,-6.4,1.75),(2.7,0,mix(1.75,1.0,u)),60)
    return f
def f_touch():    # each fingertip lands, softly
    a,h,g=rig(); r=R*.96+.08
    def f(t): d=[mix(.62,r,ss(t,.4+.45*i,1.7+.45*i)) for i in (0,1,2,3)]; above(a,h,g,.72,d); shoot((4.6-.4*t/4.6,-4.1,1.0),(2.75,0,.78),95)
    return f
def f_lift():
    a,h,g=rig(); r=R*.96+.08
    def f(t): u=ss(t,.4,4); z=.95*u; g.location=(G[0],0,z); above(a,h,g,.72+z,r); shoot((5.2-.6*t/5,-7.4,1.6),(2.35,0,1.25+.75*u),50)
    return f
def f_turn():     # it turns the glass within the grip
    a,h,g=rig(); r=R*.96+.08
    def f(t): w=ss(t,.3,3.8)*.9; tilt=.0; g.location=(G[0],0,.95); g.rotation_euler=(0,0,w); above(a,h,g,1.67,r,0,w); shoot((4.4,-4.6+.5*t/4.4,1.85),(2.75,0,1.6),90)
    return f
def f_end():      # and sets it down unharmed
    a,h,g=rig(); r=R*.96+.08
    def f(t): u=ss(t,.2,3); v=ss(t,3.3,4.6); q=ss(t,4.2,7); z=.95*(1-u); g.location=(G[0],0,z); g.rotation_euler=(0,0,.9); above(a,h,g,.72+z+1.1*q,mix(r,.66,v),0,.9*(1-q)); shoot((3.6,-9-1.6*t/8,2.3+.2*t/8),(1.75,0,1.35),52)
    return f
def hero():       # the picture on the home page: room for words on the left
    a,h,g=rig()
    def f(t): above(a,h,g,.98,.55); shoot((5.4,-8.2,1.75),(4.02,0,1.16),50,focus=(2.75,-.3,.9))
    return f
SHOTS={'hero':dict(dur=1,make=hero),'p1':dict(dur=5,make=macro),'p2':dict(dur=4,make=wake),'p3':dict(dur=6.5,make=reachit),'p4':dict(dur=3.4,make=touch),'p5':dict(dur=5,make=smash),'p6':dict(dur=5.5,make=alone),
 'f1':dict(dur=4.6,make=f_shape),'f2':dict(dur=4.4,make=f_touch),'f3':dict(dur=5,make=f_lift),'f4':dict(dur=4.4,make=f_turn),'f5':dict(dur=8,make=f_end)}
