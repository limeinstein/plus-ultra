"""장성 주변의 산비탈 음영을 NOAA ETOPO 2022 60각초 고도로 만든다."""
import argparse
import json
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image, ImageDraw
from rasterio.windows import from_bounds
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

ROOT = Path(__file__).resolve().parents[2]
WEST, SOUTH, EAST, NORTH = 97.5, 35.5, 125.5, 43.5
SAMPLES = 60


def build(dem):
    with rasterio.open(dem) as src:
        area = from_bounds(WEST, SOUTH, EAST, NORTH, src.transform)
        h = src.read(1, window=area.round_offsets().round_lengths()).astype('float32')
    rows, cols = h.shape
    mask = Image.new('L', (cols, rows))
    pen = ImageDraw.Draw(mask)
    data = (ROOT / 'js/data/greatwall.js').read_text(encoding='utf-8')
    routes = json.loads(data.split('G.GREAT_WALL_ROUTES = ', 1)[1].split(';', 1)[0])
    for route in routes:
        pen.line([((x-WEST)*SAMPLES, (NORTH-y)*SAMPLES) for x, y in route], fill=255)
    distance = distance_transform_edt(np.asarray(mask) == 0)
    corridor = np.exp(-.5*(distance/(SAMPLES*.24))**2)

    # 북서쪽 햇빛을 받는 바위와 골짜기의 푸른 그늘. 완만한 벌판과 강물에서는 원래 지면이 보인다.
    south, east = np.gradient(gaussian_filter(h, .65))
    small = gaussian_filter(h, 2.5)
    large = gaussian_filter(h, 11)
    shade = np.tanh((east*1.18 + south*.83)/190 + (h-small)/190 + (small-large)/550)
    strength = np.clip(np.abs(shade)*.76, 0, .73) * corridor * np.clip(h/90, 0, 1)
    # 산의 표시는 게임의 완만한 높이 투영에 맞춰 북쪽으로 올린다.
    rise = np.clip((gaussian_filter(h, 10)-250)*.000025, 0, .075)
    yy, xx = np.indices(h.shape, dtype='float32')
    channels = [np.where(shade > 0, light, dark) for light, dark in
                [(223, 35), (209, 46), (172, 51)]] + [strength*255]
    warped = [map_coordinates(c.astype('float32'), [yy+rise*SAMPLES, xx], order=1, mode='nearest')
              for c in channels]
    image = Image.fromarray(np.stack(warped, axis=-1).astype('uint8'))
    image.save(ROOT/'images/terrain/greatwall-relief.webp', quality=84, method=6)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dem', type=Path, nargs='?',
                        default=ROOT/'artifacts/world-detail-20261125/sources/etopo2022-60s.tif')
    build(parser.parse_args().dem)
