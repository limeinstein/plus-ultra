"""지도용 12컷을 각각 4열 투명 WebP로 묶고 원화 검수판을 남긴다."""
from pathlib import Path
import json
from collections import deque
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art_sources/myth-20261220'
OUT = ROOT / 'images/animal-tracking/myth'
OUT.mkdir(parents=True, exist_ok=True)


def decode(f, name):
    # 두 GIF의 흰색 바탕도 투명 키로 읽는다. 안쪽의 흰 갈기와 비늘은 보존한다.
    im = f.convert('RGBA')
    if name not in ('unicorn', 'zaratan'):
        return im
    w, h = im.size
    a = im.load()
    stack = deque([(w//2,0)])
    seen = bytearray(w*h)
    cutoff = 205 if name=='unicorn' else 180
    while stack:
        x,y = stack.pop()
        if x<0 or y<0 or x>=w or y>=h or seen[y*w+x]:
            continue
        seen[y*w+x] = 1
        r,g,b,alpha = a[x,y]
        if min(x,y,w-1-x,h-1-y)<4:
            alpha = 0
        if alpha and b < cutoff:
            continue
        a[x,y] = (r,g,b,round(alpha * max(0, 1-(b-cutoff)/18)))
        stack.extend(((x-1,y),(x+1,y),(x,y-1),(x,y+1)))
    return im


def pack(name, frames, w, h):
    assert len(frames) == len({f.tobytes() for f in frames}) == 12, name
    atlas = Image.new('RGBA', (4*w, 3*h))
    for j, f in enumerate(frames):
        assert f.width*h == f.height*w and f.getbbox() and f.getextrema()[3][0] == 0, name
        atlas.paste(f.resize((w,h), Image.Resampling.LANCZOS), (j%4*w, j//4*h))
    out = OUT / (name+'.webp')
    atlas.save(out, quality=89, method=5)
    with Image.open(out) as im:
        assert im.size == atlas.size and im.mode == 'RGBA'


def main():
    ids = set()
    jobs = [j for j in json.loads((SRC/'jobs.json').read_text('utf-8')) if j['status']=='completed']
    for n, job in enumerate(jobs):
        key = job['id']
        assert key not in ids
        ids.add(key)
        with Image.open(SRC / job['file_name']) as im:
            assert im.n_frames == 12
            frames = []
            for i in range(12):
                im.seek(i)
                frames.append(decode(im,key))
        if n % 10 == 0:
            review = Image.new('RGB', (12*120, min(10,len(jobs)-n)*135), '#5e6b63')
        for i, f in enumerate(frames):
            x, y = i*120, n%10*135
            pic = f.copy()
            pic.thumbnail((120,120))
            review.paste(pic, (x,y), pic)
            ImageDraw.Draw(review).text((x,y+119), key if i==0 else str(i))
        if n%10 == 9 or n==len(jobs)-1:
            review.save(SRC / f'poses-{n//10}.jpg',quality=93)
        pack(key, frames, *((320,240) if key=='reddragon' else (256,256)))
    for name in ('flame','mist'):
        pack(name, [Image.open(p).convert('RGBA') for p in sorted((SRC/'volume').glob(name+'-*.png'))], 256,128)
    print(len(ids), '종과 불길, 안개')


if __name__ == '__main__':
    main()
