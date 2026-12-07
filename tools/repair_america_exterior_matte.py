"""아메리카 거리 외관의 열린 틈에 남은 흰 바탕을 정리한다.

그림마다 검토한 틈의 범위만 검사한다. 크롭·크기·문턱과 기단은 건드리지 않는다.
미리보기는 --out에 쓰고, 원래 경로에 적용할 때만 --apply를 붙인다.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
STYLES = ROOT / "images" / "exterior-styles"

# 원래 규격과 열린 틈의 검사 상자. 흰 천, 석벽, 횃불, 모래 기단은 상자 밖에 둔다.
TROPIC = {
    "guild": (640, 311, 484),
    "harbor": (431, 112, 239),
    "inn": (631, 232, 485),
    "library": (460, 213, 407),
    "mansion": (566, 248, 497),
    "palace": (553, 304, 507),
    "shipyard": (647, 248, 487),
    "tavern": (571, 220, 448),
    "trade": (561, 374, 489),
}
AZTEC = {
    "guild": (545, [(106, 148, 151, 164), (397, 148, 444, 164)]),
    "inn": (583, [(22, 243, 149, 429), (437, 243, 572, 429)]),
    "library": (549, [(72, 182, 93, 278), (454, 182, 481, 278)]),
    "mansion": (616, [(76, 193, 110, 247), (501, 193, 542, 247)]),
    "palace": (576, [(163, 86, 202, 115), (372, 86, 413, 115)]),
    "shipyard": (598, [(70, 241, 254, 417), (354, 241, 554, 417)]),
    "tavern": (638, [(149, 114, 479, 195), (48, 310, 153, 425), (484, 310, 597, 425)]),
    "trade": (623, [(227, 90, 398, 151), (49, 348, 177, 432), (430, 348, 563, 432)]),
}


def targets():
    for name, (width, top, bottom) in TROPIC.items():
        yield Path("tropic", name + ".webp"), width, [(0, top, width, bottom)]
    for name, (width, regions) in AZTEC.items():
        yield Path("aztec", name + ".webp"), width, regions


def clear_matte(pixels, regions):
    roi = np.zeros(pixels.shape[:2], dtype=bool)
    for x0, y0, x1, y1 in regions:
        roi[y0:y1, x0:x1] = True
    rgb = pixels[..., :3]
    low, high = rgb.min(axis=2), rgb.max(axis=2)
    opaque = pixels[..., 3] >= 160
    seeds = roi & opaque & (low >= 216) & (high - low <= 20)
    _, labels, stats, centers = cv2.connectedComponentsWithStats(seeds.astype(np.uint8), connectivity=8)
    keep = stats[:, cv2.CC_STAT_AREA] >= 6
    keep[0] = False
    core = keep[labels]

    # 경계에 섞인 흰색은 1픽셀 범위만 걷고, 아래에서 원래 색을 복원한다.
    near = cv2.dilate(core.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
    edge = roi & near & ~core & opaque & (low >= 178) & (high - low <= 30)
    revised = pixels.copy()
    coverage = np.clip((255.0 - low[edge]) / 77.0, 0.12, 1.0)
    foreground = (rgb[edge] - 255.0 * (1.0 - coverage[:, None])) / coverage[:, None]
    revised[edge, :3] = np.clip(np.rint(foreground), 0, 255).astype(np.uint8)
    revised[edge, 3] = np.rint(pixels[edge, 3] * coverage).astype(np.uint8)
    revised[core, 3] = 0
    points = []
    for i in np.flatnonzero(keep):
        ys, xs = np.where(labels == i)
        cx, cy = centers[i]
        at = int(np.argmin((xs - cx) ** 2 + (ys - cy) ** 2))
        points.append([int(xs[at]), int(ys[at])])
    return revised, core, points


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def apply_reviewed(output):
    report = json.loads((output / "matte-check.json").read_text(encoding="utf-8"))
    allowed = {rel.as_posix() for rel, _, _ in targets()}
    pending = []
    for item in report:
        rel = item["file"]
        source, preview = STYLES / rel, output / rel
        if rel not in allowed or digest(preview) != item["after"]:
            raise SystemExit(f"검사한 그림과 일치하지 않습니다: {rel}")
        current = digest(source)
        if current == item["after"]:
            continue
        if current != item["before"]:
            raise SystemExit(f"검사한 그림과 일치하지 않습니다: {rel}")
        pending.append((source, preview))
    for source, preview in pending:
        staging = source.with_suffix(".matte-tmp")
        staging.write_bytes(preview.read_bytes())
        staging.replace(source)
    print(f"검사한 거리 외관 {len(pending)}개 반영 · 이미 반영된 외관 {len(report) - len(pending)}개")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path, help="미리보기와 검사 기록을 둘 폴더")
    parser.add_argument("--apply", action="store_true", help="검사 후 실제 자산 경로에 반영")
    args = parser.parse_args()
    if args.apply:
        apply_reviewed(args.out)
        return
    report = []
    for rel, width, regions in targets():
        source = STYLES / rel
        pixels = np.array(Image.open(source).convert("RGBA"))
        if pixels.shape != (520, width, 4):
            raise SystemExit(f"검토한 그림 규격과 다릅니다: {source}")
        revised, core, points = clear_matte(pixels, regions)
        if not points:
            continue
        assert np.count_nonzero(core) < pixels.shape[0] * pixels.shape[1] * 0.07, rel
        assert np.array_equal(revised[-12:], pixels[-12:]), rel
        assert np.all(revised[..., 3] <= pixels[..., 3]), rel
        output = args.out / rel
        output.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(revised).save(output, "WEBP", lossless=True, method=6, exact=True)
        assert np.array_equal(np.array(Image.open(output)), revised), rel
        report.append({"file": rel.as_posix(), "size": [width, 520], "seedPixels": int(core.sum()),
                       "checkPoints": points, "before": digest(source), "after": digest(output)})
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "matte-check.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"흰 바탕 {len(report)}개 정리 · 알파 0 픽셀 {sum(r['seedPixels'] for r in report):,}개")


if __name__ == "__main__":
    main()
