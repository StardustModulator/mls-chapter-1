# The walk: one long move past the machines of the chapter, each doing the one thing it is known for.
import os
from kit import *
GAP=6.2; Y=['1949','1961','1969','1974','1978','1978','1981','1983']
FONT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'hyper.ttf')
def swing(t,s=1.0,p=0): return math.sin(t*s+p)
def pistol(p): cyl(.05,.34,'rubber',p,(0,0,-.1)); box((.09,.26,.1),'dark',p,(0,-.02,.1),b=.02)
def teleop(R):   # an upside-down U over a thick wall with a window
    for z,h in ((.55,1.1),(3.0,.45)): box((.62,2.5,h),'pale',R,(0,0,z),b=.02)
    for y in (-1.02,1.02): box((.62,.46,1.7),'pale',R,(0,y,1.95),b=.02)
    box((.5,1.58,1.68),'pane',R,(0,0,1.94),b=.01); box((.66,1.72,.06),'dark',R,(0,0,1.1),b=.01)
    cyl(.09,3.0,'steel',R,(0,0,3.45),'x'); A=[]
    for k in (-1,1):
        s=empty(R,(k*1.38,0,3.45)); drum(.19,.3,s,bolts=6); cyl(.085,1.15,'shell',s,(0,0,-.6)); u=empty(s); cyl(.055,1.1,'steel',u,(0,0,-1.35)); w=empty(u,(0,0,-1.95)); drum(.09,.16,w,bolts=0)
        if k<0: pistol(w)
        else:
            for q in (-1,1): j=empty(w); box((.05,.05,.3),'sand',j,(0,q*.075,-.22),b=.015)
        cyl(.05,.5,'dark',s,(0,.16,.18)); A.append((s,u,w))
    lathe([(0,0),(.09,0),(.1,.02),(.115,.3),(.1,.3),(.088,.03),(0,.03)],'glass',R,(1.62,0,.86)); box((.5,.7,.86),'dark',R,(1.7,0,.43),b=.03)
    def f(t):
        a=.2*swing(t,1.1); e=.1*swing(t,.8,1)
        for (s,u,w) in A: s.rotation_euler=(.13*swing(t,.9,.5),a*.6,0); u.location=(0,0,e*.8+.05); w.rotation_euler=(0,-a*.6,0)
    return f
def unimate(R):
    box((1.5,1.25,.85),'shell',R,(0,0,.46),b=.05); box((1.52,1.27,.08),'dark',R,(0,0,.06),b=.02); [box((.9,.02,.05),'dark',R,(0,-.635,.35+.12*i),b=.005) for i in range(4)]
    t0=empty(R,(0,0,.9)); cyl(.48,.16,'dark',t0,(0,0,.06)); torus(.48,.016,'sand',t0,(0,0,.15)); box((.62,.62,.5),'shell',t0,(0,0,.42),b=.08); b0=empty(t0,(0,0,.5)); drum(.2,.74,b0); box((1.5,.3,.28),'shell',b0,(.35,0,.02),b=.05); s=empty(b0); cyl(.075,1.5,'steel',s,(1.1,.08,0),'x'); cyl(.075,1.5,'steel',s,(1.1,-.08,0),'x'); w=empty(s,(1.88,0,0)); drum(.13,.3,w,bolts=6); ro=empty(w); cyl(.09,.2,'dark',ro,(.17,0,0),'x'); [box((.34,.05,.1),'sand',ro,(.42,k*.09,0),b=.02) for k in (-1,1)]
    def f(t): t0.rotation_euler=(0,0,.45*swing(t,.8)-.5); b0.rotation_euler=(0,.14*swing(t,.8,1.2)-.05,0); s.location=(.24*swing(t,1.2)-.2,0,0); w.rotation_euler=(0,.25*swing(t,1),0)
    return f
def walker(R):
    body=empty(R,(0,0,2.25)); box((2.3,.7,.14),'dark',body,b=.03); [box((2.2,.07,.1),'sand',body,(0,k*.36,.62),b=.02) for k in (-1,1)]; [cyl(.035,.6,'dark',body,(x,k*.36,.32)) for x in (-1.05,-.35,.35,1.05) for k in (-1,1)]; box((.5,.46,.12),'rubber',body,(.1,0,.18),b=.04); box((.12,.46,.5),'rubber',body,(-.16,0,.42),b=.04); box((.75,.6,.42),'shell',body,(-.72,0,.3),b=.06); L=[]
    for x in (-.95,.95):
        for k in (-1,1):
            h=empty(body,(x,k*.5,-.02)); drum(.17,.24,h,bolts=6); a=empty(h,(0,0,0),(0,math.pi/2,0)); link(1.05,.27,.16,'shell',a,.75); kn=empty(h,(0,0,-1.05)); drum(.135,.24,kn,bolts=6); c=empty(kn,(0,0,0),(0,math.pi/2,0)); link(1.05,.2,.13,'pale',c,.7); cyl(.035,.85,'steel',h,(.16,0,-.45)); cyl(.14,.07,'rubber',kn,(0,0,-1.08)); L.append((h,kn,0 if (x>0)==(k>0) else math.pi))
    def f(t):
        low=0
        for h,kn,p in L: s=swing(t,1.8,p); l=max(0,math.cos(t*1.8+p)); h.rotation_euler=(0,-.24*s-.34*l-.13,0); kn.rotation_euler=(0,.3+.62*l,0); A=-.24*s-.34*l-.13; low=max(low,1.05*math.cos(A)+1.12*math.cos(A+.3+.62*l))
        body.location=(0,0,low+.02)
    return f
def chain(R,h,l1,l2,w,base,hyd=False):
    cyl(base,.14,'dark',R,(0,0,.07)); cyl(base*.72,h-.35,'shell',R,(0,0,.1+(h-.35)/2),r2=base*.6,b=.04); ws=empty(R,(0,0,h-.25)); torus(base*.62,.018,'sand',ws); [box((base*.75,.12*w/.4,.5),'dark',ws,(0,k*w*.72,.2),b=.05) for k in (-1,1)]; sh=empty(ws,(0,0,.25)); drum(w*.62,w*1.75,sh); link(l1,w,w*.8,'shell',sh,.8,.05); el=empty(sh,(l1,0,0)); drum(w*.5,w*1.3,el); link(l2,w*.76,w*.62,'shell',el,.7,.04); wr=empty(el,(l2,0,0)); drum(w*.32,w*.85,wr); cyl(w*.22,w*.6,'dark',wr,(w*.45,0,0),'x'); ro=empty(wr,(w*.8,0,0)); cyl(w*.28,.05,'steel',ro,(0,0,0),'x')
    if hyd: cyl(.06,l1*.6,'steel',sh,(l1*.45,0,-w*.62),'x'); cyl(.085,l1*.4,'dark',sh,(l1*.3,0,-w*.62),'x'); [tube([(.05,k*.05+.2,w*.4),(l1*.5,k*.05+.22,w*.8),(l1,.2+k*.05,w*.55),(l1+.02,.2+k*.05,w*.3)],.022,'rubber',sh) for k in (0,1,2)]
    return ws,sh,el,wr,ro
def t3(R):
    ws,sh,el,wr,ro=chain(R,1.25,1.15,1.15,.42,.6,True); box((.14,.5,.3),'dark',ro,(.1,0,0)); box((.62,.5,.4),'sand',ro,(.45,0,0),b=.03)
    def f(t): u=.5+.5*swing(t,.9); ws.rotation_euler=(0,0,-.45+.3*swing(t,.7)); a=mix(1.0,1.35,u); b=mix(-1.75,-1.5,u); sh.rotation_euler=(0,-a,0); el.rotation_euler=(0,-b,0); wr.rotation_euler=(0,a+b,0)
    return f
def puma(R):
    cyl(.34,.08,'dark',R,(0,0,.04)); cyl(.17,1.25,'shell',R,(0,0,.68)); ws=empty(R,(0,0,1.45)); cyl(.21,.62,'shell',ws,(0,0,0),'y',b=.06); torus(.17,.012,'sand',ws,(0,-.312,0),'y'); sh=empty(ws,(0,-.42,0)); drum(.17,.18,sh); link(.92,.34,.15,'shell',sh,.72,.05); link(.28,.34,.15,'shell',sh,.7,.05).rotation_euler=(0,math.pi,0); el=empty(sh,(.92,.17,0)); drum(.12,.2,el); link(.86,.24,.15,'shell',el,.55,.04); wr=empty(el,(.86,0,0)); drum(.07,.17,wr,bolts=0); cyl(.045,.12,'dark',wr,(.08,0,0),'x'); [box((.17,.035,.06),'sand',wr,(.22,k*.045,0),b=.01) for k in (-1,1)]
    def f(t): u=.5+.5*swing(t,1.1); ws.rotation_euler=(0,0,.4*swing(t,.7)-.35); a=mix(.75,1.15,u); b=mix(-1.6,-1.35,u); sh.rotation_euler=(0,-a,0); el.rotation_euler=(0,-b,0); wr.rotation_euler=(0,a+b+1.2,0)
    return f
def scara(R):
    cyl(.4,.08,'dark',R,(0,0,.04)); cyl(.22,1.5,'shell',R,(0,0,.8),b=.04); a=empty(R,(0,0,1.66)); cyl(.25,.2,'dark',a); torus(.25,.014,'sand',a,(0,0,.1)); o=link(.95,.42,.2,'shell',a,.8,.04,(0,0,.18)); o.rotation_euler=(math.pi/2,0,0); b=empty(a,(.95,0,.36)); cyl(.17,.12,'dark',b); o=link(.8,.34,.2,'shell',b,.8,.04,(0,0,.14)); o.rotation_euler=(math.pi/2,0,0); q=empty(b,(.8,0,.1)); cyl(.045,1.1,'steel',q); cyl(.08,.1,'dark',q,(0,0,-.55)); cyl(.055,.22,'sand',q,(0,0,-.7)); box((.9,.9,.12),'dark',R,(1.42,-.3,.86),b=.03); cyl(.3,.8,'pale',R,(1.42,-.3,.4))
    def f(t): u=swing(t,1.0); a.rotation_euler=(0,0,-.55+.3*u); b.rotation_euler=(0,0,.75-.45*u); q.location=(.8,0,.1-.16*(.5+.5*swing(t,2.0)))
    return f
def direct(R):   # fat flat motors joined by short tubes
    cyl(.55,.1,'dark',R,(0,0,.05)); cyl(.3,.75,'shell',R,(0,0,.45)); ws=empty(R,(0,0,.95)); cyl(.46,.26,'dark',ws); torus(.46,.02,'sand',ws,(0,0,.08)); [box((.3,.12,.62),'shell',ws,(0,k*.3,.4),b=.05) for k in (-1,1)]; sh=empty(ws,(0,0,.6)); drum(.42,.44,sh,bolts=12); cyl(.13,.8,'shell',sh,(.55,0,0),'x'); cyl(.27,.2,'dark',sh,(.72,0,0),'x'); torus(.27,.014,'sand',sh,(.72,0,0),'x'); el=empty(sh,(1.15,0,0)); drum(.3,.34,el,bolts=10); cyl(.09,.7,'shell',el,(.45,0,0),'x'); cyl(.18,.14,'dark',el,(.55,0,0),'x'); wr=empty(el,(.88,0,0)); drum(.17,.22,wr); cyl(.05,.3,'steel',wr,(.2,0,0),'x')
    def f(t): u=.5+.5*swing(t,1.9); ws.rotation_euler=(0,0,.55*swing(t,1.3)-.4); a=mix(.7,1.15,u); b=mix(-1.5,-.95,u); sh.rotation_euler=(0,-a,0); el.rotation_euler=(0,-b,0); wr.rotation_euler=(0,a+b,0)
    return f
def odex(R):
    B=empty(R,(0,0,1.45)); [cyl(.5,.07,'shell',B,(0,0,z)) for z in (-.28,.28)]; cyl(.42,.05,'dark',B); cyl(.15,.6,'dark',B); ball(.34,'pane',B,(0,0,.33)); cyl(.18,.12,'dark',B,(0,0,.38)); L=[]
    for i in range(6):
        a=i*math.pi/3+math.pi/6; h=empty(B,(.5*math.cos(a),.5*math.sin(a),0),(0,0,a)); cyl(.07,.56,'dark',h); th=empty(h,(.05,0,.1)); drum(.075,.14,th,bolts=0); link(.62,.13,.09,'shell',th,.8,.02); t2=empty(h,(.05,0,-.08)); link(.6,.08,.05,'steel',t2,.9,.01); sn=empty(th,(.62,0,0)); drum(.06,.14,sn,bolts=0); link(1.75,.12,.08,'sand' if i==4 else 'shell',sn,.6,.02); cyl(.07,.06,'rubber',sn,(1.75,0,0),'x'); L.append((h,th,t2,sn,i%2*math.pi,a))
    def f(t):
        for h,th,t2,sn,p,a in L:
            l=max(0,swing(t,2.2,p)); u=.28+.42*l; h.rotation_euler=(0,0,a+.16*math.cos(t*2.2+p)); th.rotation_euler=(0,-u,0); t2.rotation_euler=(0,-u,0); z=1.45+.1+.62*math.sin(u)-.05-.35*l; sn.rotation_euler=(0,u+math.asin(min(.97,z/1.75)),0)
    return f
MACH=[teleop,unimate,walker,t3,puma,scara,direct,odex]
KEY=['teleop','unimate','walker','t3','puma','scara','direct','odex']; AIM=[1.9,1.0,1.5,1.3,1.15,1.15,1.5,1.1]; DIST=[14.2,8.6,12.2,10.6,9.4,9.4,11.6,9.4]
def setup(which,yr=True):
    cyc(9,90); F=[]; font=bpy.data.fonts.load(FONT) if os.path.exists(FONT) else None
    for i in which:
        x=i*GAP; R=empty(None,(x,0,0),(0,0,-.42 if i in (0,2) else -.32)); F.append((i,MACH[i](R))); (yr and text(Y[i],1.3,'sky',(x+2.75,2.3,.02),(math.pi/2,0,0),font=font,depth=.06))
        area((x-3.5,-6,8),(x,0,1.2),4.5,400,'#FFF3E2'); area((x+.6,1.6,10),(x+.6,1.5,0),5,190,'#F5FBFC')
    return F
def pos(j): return (j*GAP+1.9,-DIST[j],AIM[j]+.75)
def aim(j): return (j*GAP+.95,0,AIM[j])
def station(i): # one stop on the walk: glide in from the last machine, hold, glide out
    def make():
        F=setup([j for j in (i-1,i,i+1) if 0<=j<len(MACH)]); camera(50,5.6); T=6.0; E=1.1
        def f(t):
            g=i*T+t                       # one clock for the whole walk, so machines keep moving across the joins
            for j,m in F: m(g)
            v=lambda x:(x-3)*.16          # slow drift while holding
            p,a=pos(i),aim(i); d=v(t)
            if t<E and i>0: u=1-.5*(1-t/E)**3; p,a=mix(pos(i-1),p,u),mix(aim(i-1),a,u); d=v(E)*t/E+0*(1-t/E)
            elif t>T-E and i<7: q=(t-(T-E))/E; u=.5*q**3; p,a=mix(p,pos(i+1),u),mix(a,aim(i+1),u); d=v(T-E)*(1-q)
            shoot((p[0]+d,p[1],p[2]),(a[0]+d*.35,a[1],a[2]),48,focus=(a[0],0,a[2]))
        return f
    return make
def portrait(i):
    def make():
        F=setup([i],False); camera(60,8)
        def f(t): F[0][1](t+i*1.7); d=DIST[i]*1.25; shoot((i*GAP+2.4,-d,AIM[i]+.9),(i*GAP+(.45 if i else .1),0,AIM[i]+.02),58)
        return f
    return make
SHOTS={**{f'w{i+1}':dict(dur=6,make=station(i)) for i in range(8)},**{f'm-{KEY[i]}':dict(dur=6,make=portrait(i)) for i in range(8)}}
