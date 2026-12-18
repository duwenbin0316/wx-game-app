import numpy as np, wave
rate=44100
beat=.6
length=36
mix=np.zeros(rate*length)
rng=np.random.default_rng(71)
pi=np.pi
def add(start,x,g):
    i=round(start*rate)
    if i>=len(mix): return
    mix[i:i+len(x)] += g*x[:len(mix)-i]
def note(at,midi,vol,life=1,kind=0):
    f=440*2**((midi-69)/12)
    t=np.arange(int(rate*(life+.42)))/rate
    p=t*f*2*pi
    if kind==1:
        y=np.sin(p+.28*np.sin(2*p)*np.exp(-14*t))+.29*np.sin(2*p)+.11*np.sin(3*p)
        y*=(1-np.exp(-90*t))*np.exp(-2.0*t)*np.exp(-22*np.maximum(t-life,0))
    elif kind==2:
        y=np.sin(p+.4*np.sin(p*3.0)*np.exp(-9*t))+.27*np.sin(p*2.003)+.12*np.sin(p*4.01)*np.exp(-4*t)
        y*=(1-np.exp(-180*t))*np.exp(-3.3*t)*np.exp(-9*np.maximum(t-life,0))
    else:
        y=(np.sin(p+1.35*np.sin(p)*np.exp(-6*t))+.95*np.sin(p*1.0015)+.14*np.sin(p*3.993)*np.exp(-5*t))*.54
        y*=(1-np.exp(-130*t))*np.exp(-1.45*t)*np.exp(-10*np.maximum(t-life,0))
    add(at*beat,y,vol)
    if kind!=1:
        add(at*beat+.45,y,vol*.18)
        add(at*beat+.91,y,vol*.075)
# Major ninths and a descending bass line
changes=[(38,[54,57,61,64]),(35,[50,54,57,61]),(31,[47,54,57,62]),(33,[49,55,59,64]),
         (38,[54,57,61,64]),(37,[52,56,59,64]),(35,[50,54,57,61]),(31,[50,54,57,59]),
         (40,[55,59,62,66]),(33,[55,59,61,64]),(38,[54,57,61,64]),(35,[54,57,61,62]),
         (31,[50,54,57,59]),(33,[52,55,59,61]),(38,[50,54,57,61,64,69])]
for i,(bass,keys) in enumerate(changes):
    b=4*i
    for pos,g,life in ([(0,.085,1.65),(2.54,.052,.46)] if i!=14 else [(0,.1,2.2)]):
        for j,n in enumerate(keys): note(b+pos+.018*j,n,g,life)
    note(b,bass,.21,1.25,1)
    if 0<i<14:
        note(b+1.77,bass+12,.097,.27,1)
        note(b+2.51,bass+7,.15,.52,1)
    if i in (0,6,14): continue
    for pos in [0,2.53]:
        t=np.arange(int(.37*rate))/rate
        add((b+pos)*beat,np.sin(2*pi*(51*t+2.5*(1-np.exp(-37*t))))*np.exp(-13*t),.25)
    for pos in [1.03,3.02]:
        t=np.arange(int(.16*rate))/rate
        n=rng.normal(0,1,len(t))
        add((b+pos)*beat,(.32*(n+np.roll(n,1))+.36*np.sin(2*pi*t*188))*np.exp(-33*t),.11)
    for j in range(8):
        t=np.arange(int(.09*rate))/rate
        n=np.diff(rng.normal(0,1,len(t)+1))
        add((b+j*.5+.04*(j%2))*beat,n*np.exp(-56*t),.016 if j%2 else .008)
for at,n in [(0,76),(.53,78),(1.54,81),(3,73),(5,69),(5.55,73),(7.5,76),(9,74),(10,71),(11.55,69),
             (12,76),(12.51,81),(15,79),(16,78),(17.55,76),(19,73),(21,71),(22.5,68),(23,69),
             (24,78),(24.54,81),(25,85),(26.56,81),(28,79),(29,78),(31,74),(32,71),(33.55,74),(35,78),
             (36,76),(36.54,78),(37.56,81),(39,73),(41,78),(42.55,76),(43.08,74),(45,73),(46,69),
             (48,71),(49.55,74),(51,78),(52,76),(53,73),(54.53,69),(55.5,73),(56,74),(57,81)]:
    note(at,n,.091 if at%4==0 else .068,1.1,2)
# Two resonant tram chimes
for k in [7.34,7.78]:
    t=np.arange(rate)/rate
    add(k,(np.sin(2*pi*1174.66*t)+.47*np.sin(2*pi*2382*t)+.2*np.sin(2*pi*3511*t))*np.exp(-6*t)*(1-np.exp(-1000*t)),.052)
# A distant double report at the harbour, the ferry whistle and its wake.
for start in (12.04, 12.89, 13.28):
    t=np.arange(rate)/rate
    noise=np.convolve(rng.normal(size=len(t)),np.ones(34)/6,mode='same')
    pop=(noise*.5+np.sin(2*pi*(57*t+2.6*(1-np.exp(-25*t)))))*np.exp(-5*t)
    add(start,pop,.115)
    add(start+.23,pop,.026)
for start in (21.59,33.48):
    t=np.arange(rate*2)/rate
    whistle=sum(np.sin(2*pi*t*f) for f in [146.83,220,293.85])
    add(start,whistle*np.sin(pi*np.minimum(t/.98,1))**2,.033)
    water=np.convolve(rng.normal(size=len(t)),np.ones(11)/3.3,mode='same')
    add(start,water*np.sin(pi*t/2)**2,.022)
t=np.arange(len(mix))/rate
mix=np.tanh(mix*1.7)*np.minimum(1,t/.05)*np.minimum(1,(length-t)/1.1)
with wave.open('score.wav','wb') as w:
    w.setparams((2,2,rate,0,'NONE','not compressed'))
    echo=np.pad(mix[:-1641],(1641,0))*.09
    stereo=np.column_stack([mix+echo,mix-echo])
    w.writeframes((stereo*28500).astype('<i2').tobytes())
