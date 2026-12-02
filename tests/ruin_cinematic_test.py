#!/usr/bin/env python3
"""역사·종교 발견물 시네마틱 프롬프트와 16칸 합성 규격 검사."""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / "ruin_gifs"))
import build_cinematic as cinematic  # noqa: E402


def check_prompts() -> set[str]:
    raw = subprocess.check_output(
        ["node", "tools/ruin_gifs/cinematic_prompts.js"], cwd=ROOT, text=True,
        encoding="utf-8"
    )
    rows = json.loads(raw)
    ids = {row["id"] for row in rows}
    assert len(ids) == len(rows)
    assert {"bulguksa", "colosseum", "notredame", "sy_longmen", "sy_todaiji", "ds_558"} <= ids
    assert not {"brendan", "santamaria", "antikythera"} & ids
    for row in rows:
        prompt = row["prompt"]
        assert "나무 제도 테이블" in prompt
        assert "실제 역사 공간으로 전환" in prompt
        assert "내부" in prompt or "야외 현장 답사" in prompt
        assert "360도" in prompt
        assert "깊은 밤" in prompt
        assert "다시 밝은 낮" in prompt
        assert "허구의 방" in prompt
        assert "4608×2048" in prompt and "1152×512·9:4" in prompt

    by_id = {row["id"]: row["prompt"] for row in rows}
    open_air = {
        "colossus": "거상 발치",
        "haamonga": "거석문 사이",
        "nanmadol": "하늘이 열린다",
        "tula": "전사상 사이",
        "zimbabwe": "하늘이 보인다",
    }
    for did, route in open_air.items():
        prompt = by_id[did]
        assert route in prompt, did
        assert "야외 현장 답사" in prompt, did
        assert "실내나 출입문을 만들지 않는다" in prompt or "지붕 덮인 실내나 허구의 문을 만들지 않는다" in prompt
        assert "내부의 대표 공간을 넓게" not in prompt, did

    assert "실제 구조인 석조 관중 통로" in by_id["colosseum"]
    assert "역사적으로 실제 존재하는 나선 계단" in by_id["qutb"]
    assert "피라미드 몸체 속에 허구의 큰 방은 만들지 않는다" in by_id["templomayor"]
    assert "히라이즈미 주손지 금색당" in by_id["konjiki"]
    assert "자유의 여신상 모습" in by_id["colossus"]
    assert "계단식 피라미드" in by_id["nanmadol"]

    strips = json.loads(subprocess.check_output(
        ["node", "tools/ruin_gifs/cinematic_prompts.js", "--only", "notredame", "--strips"],
        cwd=ROOT, text=True, encoding="utf-8",
    ))[0]["prompt"]
    assert len(strips) == 4
    for index, strip in enumerate(strips):
        assert "9:16" in strip and "9:4·1152×512" in strip
        frames = range(1 + index * 4, 5 + index * 4)
        assert all(f"\n{frame}칸:" in strip for frame in frames)
        assert len([line for line in strip.splitlines() if line.partition('칸:')[0].isdigit()]) == 4
    return ids


def check_compositor() -> None:
    assert len(cinematic.DURATIONS) == 16
    assert sum(cinematic.DURATIONS) == 9820
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "sheet.png"
        image = Image.new("RGB", (1024, 768))
        for index in range(16):
            x, y = (index % 4) * 256, (index // 4) * 192
            color = ((index * 37) % 256, (index * 67) % 256, (index * 97) % 256)
            image.paste(color, (x, y, x + 256, y + 192))
        image.save(path)
        cells = cinematic.storyboard_cells(path)
        assert len(cells) == 16
        assert all(cell.size == (cinematic.W, cinematic.H) for cell in cells)


PUBLISHED_WIDE = {"notredame", "colosseum", "bulguksa", "stonehenge", "hagiasophia"}


def check_built_assets(prompt_ids: set[str], *, published: bool = False) -> None:
    """새 와이드 원화와 기존 정규판의 재생 계약을 점검한다."""
    if published:
        assert PUBLISHED_WIDE <= prompt_ids
        ready = sorted(PUBLISHED_WIDE)
    else:
        ready = [did for did in cinematic.requested_ids(None) if did in prompt_ids]
    assert ready, "V3 원화가 하나도 없음"
    wide_count = 0

    for did in ready:
        master = cinematic.master_path(did)
        gif_path = ROOT / "images" / "discoveries" / f"{did}.gif"
        end_path = ROOT / "images" / "discovery-ends" / f"{did}.jpg"
        sheet_path = ROOT / "images" / "discovery-sheets" / f"{did}.webp"
        assert gif_path.exists(), f"GIF 없음: {did}"
        assert end_path.exists(), f"마지막 장면 없음: {did}"
        assert sheet_path.exists(), f"재생 시트 없음: {did}"

        if published:
            wide = True
        else:
            with Image.open(master) as image:
                assert image.width >= 1024 and image.height >= 768, (did, image.size)
                wide = cinematic.wide_storyboard(image.size)
        wide_count += wide
        with Image.open(gif_path) as image:
            assert image.size == (cinematic.W, cinematic.H), (did, image.size)
            assert image.n_frames >= 2, (did, image.n_frames)
            if wide:
                assert image.n_frames == 16, (did, image.n_frames)
                durations = []
                for frame in range(image.n_frames):
                    image.seek(frame)
                    durations.append(image.info.get("duration", 0))
                assert durations == cinematic.DURATIONS, (did, durations)
        with Image.open(end_path) as image:
            assert image.width >= cinematic.W and image.width * cinematic.H == image.height * cinematic.W, (did, image.size)
            if wide:
                assert image.size == cinematic.END_SIZE, (did, image.size)
        with Image.open(sheet_path) as image:
            assert image.width == cinematic.W * 6 and image.height % cinematic.H == 0, (did, image.size)
            if wide:
                assert image.height == cinematic.H * 3, (did, image.size)

    print(f"OK: 준비된 V3 {len(ready)}개, 새 와이드 {wide_count}개 · GIF/마지막 장면/재생 시트")


if __name__ == "__main__":
    prompt_ids = check_prompts()
    check_compositor()
    check_built_assets(prompt_ids, published="--published" in sys.argv)
    print(f"OK: 건축·종교 유적 {len(prompt_ids)}개 프롬프트 · 와이드 16컷 · 9820ms")
