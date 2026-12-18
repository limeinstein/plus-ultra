"""일기토 효과음 제작. 음원 출처·가공 내역은 THIRD_PARTY_NOTICES.md와 제작 기록에 있다."""
import subprocess
import sys
from pathlib import Path
import numpy as np
import imageio_ffmpeg

base = Path(__file__).resolve().parents[2]
out = base/'sounds/duel'
out.mkdir(exist_ok=True)
ff = imageio_ffmpeg.get_ffmpeg_exe()
rate = 44100
rng = np.random.default_rng(76)


def read(path):
    return np.frombuffer(subprocess.check_output([ff,'-v','error','-i',str(path),'-ac','1','-ar',str(rate),'-f','f32le','-']),'<f4')


def save(name, a, peak=.88, loop=False):
    if not loop:
        a[:130] *= np.linspace(0,1,130)
        a[-880:] *= np.linspace(1,0,880)
    a *= peak/np.max(abs(a))
    subprocess.run([ff,'-v','error','-y','-f','f32le','-ar',str(rate),'-ac','1','-i','-','-c:a','libvorbis','-q:a','6',str(out/(name+'.ogg'))],input=a.astype('<f4').tobytes(),check=True)


def resample(a, speed):
    return np.interp(np.arange(0,len(a),speed),np.arange(len(a)),a)


def smooth(a, width):
    return np.convolve(a,np.ones(width)/width,'same')


def layer(a,b,start=0,gain=1):
    k = int(start*rate)
    n = min(len(b),len(a)-k)
    a[k:k+n] += gain*b[:n]


def air(n, width):
    a = smooth(rng.normal(size=n),width)*width**.5
    return a-smooth(a,width*3)


def voices(folder):
    calls = read(folder/'calls.mp3')
    for i,(start,end) in enumerate([(2.04,2.35),(7.43,7.76),(1,1.53)]):
        save('f'+str(i),resample(calls[round(start*rate):round(end*rate)],.94))
    ha = read(base/'sounds/landwar/effort.ogg')
    grunt = read(base/'sounds/landwar/grunt.ogg')
    for i,(src,seconds,k) in enumerate([(ha,.28,1.06),(grunt,.27,.94),(ha,.45,.89)]):
        a = resample(src[:int(seconds*rate)],k)
        a *= np.clip(np.arange(len(a))[::-1]/(rate*.116),0,1)
        save('m'+str(i),a)
    # 가까운 식기 소리를 누르고 목소리를 여러 겹 겹친 뒤 끝과 처음을 잇는다.
    murmur = read(folder/'murmur.mp3')
    a = np.zeros(rate*14)
    for start,speed in [(0,.89),(1.5,.98),(2.8,1.02)]:
        b = resample(murmur[int(start*rate):],speed)[:len(a)]
        a += smooth(np.tanh(b*3.3),17)
    a -= smooth(a,300)
    a[:rate] = np.linspace(1,0,rate)*a[-rate:]+np.linspace(0,1,rate)*a[:rate]
    save('crowd',a[:-rate],.77,True)
    cheering = read(base/'sounds/landwar/rally.ogg')
    a = cheering[:int(rate*.98)].copy()
    a *= np.minimum(1,np.arange(len(a))/(rate*.10))*np.linspace(1,0,len(a))**1.45
    save('rise',a)


def blades():
    for i,(length,pitch,width) in enumerate([(.26,1360,9),(.17,2300,6),(.36,920,14)]):
        t = np.arange(int(rate*length))/rate
        p = t/length
        body = air(len(t),width)*.32+air(len(t),32)*.21
        body += .12*np.sin(2*np.pi*(pitch*t-pitch*.34*p*t))
        a = body*np.sin(np.pi*p**.68)**3
        layer(a,read(base/('sounds/rpg/knifeSlice'+('2' if i!=2 else '')+'.ogg')),0,.4)
        save('sweep'+str(i),np.tanh(1.8*a))
    for i,tones in enumerate([[634,1090],[430,861],[907,1678,2992,4124],[1351,2309,3526,5414],[1102,1837,2751,4083]]):
        t = np.arange(int(rate*(.74 if i>1 else .4)))/rate
        a = .23*air(len(t),6)*np.exp(-t*64)+.29*air(len(t),38)*np.exp(-t*46)
        a += .46*np.sin(2*np.pi*(52*t+1.42*(1-np.exp(-t*15))))*np.exp(-t*19)
        for j,hz in enumerate(tones):
            a += (.14 if i>1 else .072)*np.cos(2*np.pi*hz*t)*np.exp(-t*((7 if i>1 else 33)+3*j))
        if i in (3,4):
            layer(a,read(base/'sounds/landwar/clash.ogg'),0,.28)
            layer(a,air(rate,3)*np.exp(-np.arange(rate)/rate*24),.035,.075)
        if i==1:
            layer(a,read(base/'sounds/rpg/dropLeather.ogg'),0,.29)
        save('strike'+str(i),np.tanh(2*a))


if __name__=='__main__':
    voices(Path(sys.argv[1]))
    blades()
