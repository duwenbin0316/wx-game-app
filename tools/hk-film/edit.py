"""Cut on the 100 bpm score, preserving the width of street and runway shots."""
import os
import shutil
import subprocess as sp
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

# Duration in frames, then one full portrait or two stacked landscape views.
# Each view is (Commons source key, source seconds, focus in horizontal crop, speed).
cuts = [
    (60, ('night', 31, .58, 2.3)),
    (30, ('city', 201.9, .5, 1)),
    (30, ('city', 189.4, .5, 1)),
    (60, ('city', 195.4, .50, .95)),
    (75, ('tram', .42, .49, .91), ('city', 151.25, .52, .93)),
    (30, ('city', 215.3, .5, 1.3)),
    (75, ('fire', 66.7, .48, 1)),
    (45, ('city', 168.5, .46, 1)),
    (75, ('cars', 3.85, .81, 1)),
    (60, ('street', 6, .52, 1.1)),
    (90, ('ferry', 11.8, .51, 1.36)),
    (30, ('city', 131, .54, 1)),
    (60, ('night', 5, .5, 2.15)),
    (45, ('city', 157.7, .55, 1)),
    (75, ('air', 13.9, .37, 1), ('city', 72.4, .55, 1.2)),
    (60, ('ferry', 22.6, .42, 1.45))
]
assert sum(row[0] for row in cuts) == 900
assert {60,180,360,540,720,840} <= {sum(r[0] for r in cuts[:n]) for n in range(len(cuts))}

def make(item):
    i, (frames, *views) = item
    height = 1280 // len(views)
    args, filters, labels = [], [], []
    for j, (src, start, focus, speed) in enumerate(views):
        # The partial WebM has no trailing cue table. Decode its first minute linearly.
        args.extend(['-threads','3'])
        trim = ''
        if src == 'fire':
            trim = f'trim=start={start},'
        else:
            args.extend(['-ss', str(start)])
        args.extend(['-i',src+'.vid'])
        filters.append(
            f'[{j}:v]{trim}setpts=(PTS-STARTPTS)/{speed},fps=25,'
            f'crop=trunc(ih*360/{height})*2:ih:(iw-ow)*{focus}:0,'
            f'scale=720:{height}:flags=lanczos,setsar=1,format=yuv420p[v{j}]')
        labels.append(f'[v{j}]')
    stack = 'vstack=inputs=2:shortest=1,' if len(views)==2 else ''
    filters.append(''.join(labels)+stack+'eq=contrast=1.025:saturation=1.05[out]')
    path = Path(f'shot{i}.yuv')
    sp.run(['ffmpeg','-v','error','-y',*args,'-an','-filter_complex_threads','2',
            '-filter_complex',';'.join(filters),'-map','[out]','-frames:v',str(frames),
            '-f','rawvideo','-threads','2',str(path)],check=True)
    assert path.stat().st_size == frames*720*1280*3//2, (i, views, path.stat().st_size)
    print('Shot', i, 'frames', frames, flush=True)
    return path

with ThreadPoolExecutor(2) as pool, open('film.yuv','wb') as dst:
    for path in pool.map(make,enumerate(cuts)):
        with path.open('rb') as reader:
            shutil.copyfileobj(reader,dst)
        os.remove(path)
