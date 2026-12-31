# film/score.py <outdir>: the soundtrack of each film (music and sound effects), made from scratch with numpy.
import numpy as np, sys, os, soundfile as sf
SR=48000; rng=np.random.default_rng(5); out=sys.argv[1]; os.makedirs(out,exist_ok=True)
def note(m): return 440*2**((m-69)/12)
def lp(x,f):
    X=np.fft.rfft(x); w=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X/(1+(w/f)**4)**.5,len(x))
def bp(x,a,b):
    X=np.fft.rfft(x); w=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X*np.exp(-((np.log(np.maximum(w,1)/np.sqrt(a*b)))/(np.log(b/a)/2))**2),len(x))
class T:
    def __init__(s,d): s.n=int(d*SR); s.b=np.zeros((s.n+SR*6,2)); s.dry=np.zeros_like(s.b)
    def put(s,x,t,g=1,pan=0,dry=False):
        i=int(t*SR); j=min(len(s.b),i+len(x)); x=x[:j-i]*g; B=s.dry if dry else s.b; B[i:j,0]+=x*np.cos((pan+1)*np.pi/4); B[i:j,1]+=x*np.sin((pan+1)*np.pi/4)
    def felt(s,m,t,g=.2,pan=0,d=4.5):   # a soft hammered string
        n=int(d*SR); x=np.arange(n)/SR; f=note(m); y=sum(a*np.sin(2*np.pi*f*k*(1+.00025*k*k)*x+rng.random()*6)*np.exp(-x*(0.7+.55*k)*(f/260)**.4) for k,a in ((1,1),(2,.42),(3,.16),(4,.09),(5,.04))); y*=np.minimum(1,x/.007); h=lp(rng.standard_normal(n)*np.exp(-x*70),900)*.25; s.put(lp(y+h,3200),t,g,pan)
    def pad(s,ms,t,d,g=.05):
        n=int((d+3)*SR); x=np.arange(n)/SR; e=np.clip(x/2.2,0,1)*np.clip((d+3-x)/3,0,1); e=e*e*(3-2*e)
        for i,m in enumerate(ms):
            for c in (-1,1): f=note(m)*(1+c*.0013); s.put((np.sin(2*np.pi*f*x+c)+.3*np.sin(4*np.pi*f*x))*e*(1+.12*np.sin(2*np.pi*(.09+.03*i)*x)),t,g,c*.6)
    def servo(s,t,d,f=170,g=.05,pan=0):  # a motor turning: speed rises, holds, falls
        n=int(d*SR); x=np.arange(n)/SR; u=np.clip(np.minimum(x,d-x)/(d*.38),0,1); u=u*u*(3-2*u); ph=2*np.pi*np.cumsum(f*(.45+.75*u))/SR; y=(np.sin(ph)+.5*np.sin(2*ph+.4)+.28*np.sin(5*ph)+.16*np.sin(11*ph))*u**.7; y+=bp(rng.standard_normal(n),900,3200)*.5*u; s.put(lp(y,3800),t,g,pan,True)
    def click(s,t,g=.2,f=1400,pan=0): n=int(.09*SR); x=np.arange(n)/SR; s.put((np.sin(2*np.pi*f*x)*np.exp(-x*75)+.6*bp(rng.standard_normal(n),1500,5000)*np.exp(-x*120)),t,g,pan)
    def thud(s,t,g=.4): n=int(.5*SR); x=np.arange(n)/SR; s.put(np.sin(2*np.pi*(48*x+34*(1-np.exp(-x*16))/16))*np.exp(-x*9)+lp(rng.standard_normal(n),320)*np.exp(-x*30)*.8,t,g)
    def ting(s,t,g=.1,f=2350,pan=0,d=1.2): n=int(d*SR); x=np.arange(n)/SR; s.put(sum(a*np.sin(2*np.pi*f*r*x)*np.exp(-x*k) for r,a,k in ((1,1,5),(2.32,.5,8),(4.25,.3,13),(6.6,.15,20))),t,g,pan)
    def smash(s,t):
        n=int(1.4*SR); x=np.arange(n)/SR; s.put(bp(rng.standard_normal(n),2600,11000)*(np.exp(-x*16)+.18*np.exp(-x*3.4)),t,.95); s.thud(t,.3)
        for i in range(85): u=rng.random()**2.0*4.0; s.ting(t+.01+u,.055*(1-u/5)*rng.random(),1700+rng.random()*5200,rng.random()*1.6-.8,.35)
    def end(s,name,fade=1.2):
        L=int(2.6*SR); ir=np.stack([lp(rng.standard_normal(L),5200)*np.exp(-np.arange(L)/SR*2.3) for _ in (0,1)],1); ir/=np.sqrt((ir**2).sum(0)); m=len(s.b)+L; w=np.stack([np.fft.irfft(np.fft.rfft(s.b[:,c],m)*np.fft.rfft(ir[:,c],m),m)[:len(s.b)] for c in (0,1)],1); y=(s.b+s.dry+.32*w+0*s.dry)[:s.n]; k=int(fade*SR); y[-k:]*=np.linspace(1,0,k)[:,None]**1.5; y/=max(1,np.abs(y).max()/.82); sf.write(f'{out}/{name}.wav',y,SR,subtype='PCM_16'); print(name,round(s.n/SR,1),'s peak',round(float(np.abs(y).max()),2))
# The tune: D, A, B, F sharp. The question ends open. The answer comes home.
a=T(29.4); a.pad([50,57,62],0,14,.03)
for t,m in ((.6,74),(1.9,81),(3.2,78),(5.2,71),(6.6,78),(8,76),(10,74),(11.4,69),(12.8,73),(14.6,71)): a.felt(m,t,.13,rng.random()*.6-.3)
for t,m in ((.6,50),(5.2,47),(10,43),(14.6,45)): a.felt(m,t,.15)
a.servo(5.9,2.9,150,.05,-.4); a.servo(9.3,3.4,175,.06,-.5); a.servo(12.3,2.6,140,.05,.1); a.servo(15.9,2.7,235,.045,.2); a.ting(18.3,.09,2350,.2); a.click(18.86,.35,2100); a.smash(18.98); a.servo(24.3,2.6,150,.04,-.2); a.felt(62,25,.13); a.felt(69,25.02,.11); a.felt(73,26.2,.11); a.felt(76,27.2,.11); a.pad([50,57,61],24.6,4,.03); a.end('prologue')
w=T(48); C=[(50,57,62,66),(47,54,62,66),(43,50,59,62),(45,52,57,64),(50,57,62,66),(47,54,62,69),(43,55,59,66),(45,57,61,64)]
for i,c in enumerate(C):
    t=i*6; w.pad(c[:3],t,5.5,.022); w.felt(c[0]-0,t+.05,.15)
    for j in range(12): w.felt((c[1]+12,c[2]+12,c[3]+12,c[2]+12)[j%4],t+j*.5,.055+.03*(j%4==0),.35*(-1)**j,2.6)
    w.servo(t+1.2,1.7,[130,165,95,90,190,205,120,170][i],.028,-.2); w.servo(t+3.3,1.7,[140,150,100,85,200,190,150,160][i],.028,.2)
for k in range(5): w.thud(12.9+k*.87,.1); 
for k in range(6): w.click(42.8+k*.72,.05,700,.2*(-1)**k)
w.felt(74,46.2,.12); w.felt(66,46.2,.09); w.end('walk',1.8)
f=T(26.4); f.pad([50,57,62],0,9,.028); f.pad([43,50,59],9,5,.028); f.pad([45,52,57],14,4.5,.028); f.pad([50,57,62,66],18.4,6,.034)
for t,m in ((.5,74),(1.8,81),(3.1,78),(9.2,71),(10.4,78),(11.6,83),(12.8,81),(14.4,76),(15.6,81),(16.8,85),(18.5,86),(20,81),(21.5,78),(23,74)): f.felt(m,t,.13,rng.random()*.6-.3)
for t,m in ((.5,50),(9.2,43),(14.4,45),(18.5,50),(23,38)): f.felt(m,t,.15)
f.servo(.6,2.9,165,.035,-.2)
for i in range(4): f.servo(5.0+.45*i,1.3,260+18*i,.018,.3); f.ting(6.3+.45*i,.05,2350+i*120,.2,.5)
f.servo(9.4,3.6,140,.045,-.3); f.servo(14.3,3.4,190,.03,.1); f.servo(18.6,2.8,140,.04,-.3); f.ting(21.42,.12,2100,.1); f.thud(21.42,.07); f.servo(22.6,2.4,180,.028,0); f.end('finale',2)
