#!/usr/bin/env python3
"""세로로 네 장씩 쌓인 건축 원화 네 묶음을 4×4 와이드 원화로 정리한다."""
from pathlib import Path
import argparse

from PIL import Image, ImageOps

from build_cinematic import END_SIZE, H, W


def pack(strips: list[Path], destination: Path, *, allow_crop: bool = False) -> None:
    if len(strips) != 4:
        raise ValueError('세로 원화 묶음 네 개를 지정하세요.')
    width, height = END_SIZE
    master = Image.new('RGB', (width * 4, height * 4))
    for row, path in enumerate(strips):
        with Image.open(path) as source:
            frame_height = source.height / 4
            ratio_error = abs(source.width / frame_height / (width / height) - 1)
            if source.width < W or frame_height < H or (ratio_error > 0.01 and not allow_crop):
                raise ValueError(f'네 개의 9:4 장면으로 분리할 수 없습니다: {path} ({source.size})')
            for col in range(4):
                top, bottom = round(col * frame_height), round((col + 1) * frame_height)
                frame = source.crop((0, top, source.width, bottom)).convert('RGB')
                master.paste(ImageOps.fit(frame, END_SIZE, Image.Resampling.LANCZOS), (col * width, row * height))
    destination.parent.mkdir(parents=True, exist_ok=True)
    with destination.open('xb') as output:
        master.save(output, format='PNG')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('strips', type=Path, nargs=4, help='1~4컷, 5~8컷, 9~12컷, 13~16컷 순서')
    parser.add_argument('--out', type=Path, required=True, help='새 원화 PNG 경로')
    parser.add_argument('--allow-crop', action='store_true', help='주요 구조를 유지할 수 있는 묶음에서 가운데 자르기 허용')
    args = parser.parse_args()
    pack(args.strips, args.out, allow_crop=args.allow_crop)
