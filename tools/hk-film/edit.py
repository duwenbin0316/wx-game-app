import subprocess as sp, os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

# One bar = 60 frames at 25 fps. (source, start, bars, horizontal focus, speed)
parts=[
 ('night',30,1,.58,1.65),
 ('city',201.8,1,.49,.74), ('city',195.1,1,.5,.77),
 ('tram',.45,1,.48,.64), ('city',145.6,1,.45,.82),
 ('fireworks.jpg',0,1,.55,1),
 ('city',168.35,1,.48,.77), ('disneyland.jpg',0,2,.51,1),
 ('ferry',13.6,2,.5,1.12), ('night',7.8,1,.51,1.6),
 ('city',72,1,.50,1.3), ('city',157,1,.52,.7),
 ('city',3,1,.48,1.4)
]
def make(pair):
    idx,(src,start,bars,focus,speed)=pair
    count=60*bars
    crop=f"crop=trunc(ih*9/32)*2:ih:(iw-ow)*{focus}:0"
    if src.endswith('.jpg'):
        inputs=['-i','miniprogram/pkg-hk-trip/images/'+src]
        filt=f"{crop},scale=1620:2880:flags=lanczos,zoompan=z='1+0.062*on/{count}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)*0.35':d={count}:s=540x960:fps=25"
    else:
        inputs=['-ss',str(start),'-i',src+'.vid']
        filt=f"{crop},scale=540:960:flags=lanczos,setpts=(PTS-STARTPTS)/{speed},fps=25,tpad=stop_mode=clone:stop_duration=1"
    filt+=',setsar=1,eq=contrast=1.035:saturation=1.08,format=yuv420p'
    sp.run(['ffmpeg','-y','-loglevel','error','-threads','3',*inputs,'-an','-vf',filt,'-frames:v',str(count),'-f','rawvideo','-threads','2',f'shot{idx}.yuv'],check=True)
    assert Path(f'shot{idx}.yuv').stat().st_size == count * 540 * 960 * 3 // 2, idx
    print('ready',idx,src,flush=True)
with ThreadPoolExecutor(2) as pool: list(pool.map(make,enumerate(parts)))
with open('film.yuv','wb') as dst:
    import shutil
    for i in range(len(parts)):
        with open(f'shot{i}.yuv','rb') as fp: shutil.copyfileobj(fp,dst)
        os.remove(f'shot{i}.yuv')
