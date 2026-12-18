"""제작할 때만 FlagCDN의 공개 국기 원판을 갱신한다. 게임에서 통신하지 않는다."""
from pathlib import Path
from urllib.request import Request, urlopen
import hashlib
import json
import struct

root = Path(__file__).resolve().parents[2] / "art_sources/fleet-20261218/flagcdn"
root.mkdir(exist_ok=True)
refs = {}
for code in ("eu", "jp", "dk", "se", "nl", "fr", "gb"):
    url = f"https://flagcdn.com/w640/{code}.png"
    with urlopen(Request(url, headers={"User-Agent": "Loop-of-Good-Hope-Flag-Art/1.0"}), timeout=20) as src:
        blob = src.read(2_000_000)
    if blob[:8] != b"\x89PNG\r\n\x1a\n" or len(blob) >= 2_000_000:
        raise ValueError(f"{code} 그림 형식 오류")
    width, height = struct.unpack(">II", blob[16:24])
    if width != 640 or not 200 <= height <= 640:
        raise ValueError(f"{code} 그림 크기 오류")
    refs[code] = dict(url=url, width=width, height=height, sha256=hashlib.sha256(blob).hexdigest())
    (root / f"{code}.png").write_bytes(blob)
    print(code, width, height)
(root / "sources.json").write_text(json.dumps({
    "provider": "Flagpedia.net / FlagCDN",
    "license": "Public domain",
    "terms": "https://flagpedia.net/download",
    "service": "https://flagcdn.com/",
    "images": refs
}, indent=2) + "\n", encoding="utf-8")
