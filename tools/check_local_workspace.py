#!/usr/bin/env python3
"""게임 폴더가 이동한 뒤 HTML, CSS, 등록된 이미지와 음원 경로를 확인합니다."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import argparse
import json
import os
import re


class PageReferences(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'link' and attrs.get('rel') in {'stylesheet', 'icon', 'preload'} and attrs.get('href'):
            self.paths.add(attrs['href'])
        if tag in {'script', 'img', 'audio', 'video', 'source'} and attrs.get('src'):
            self.paths.add(attrs['src'])


def local_path(value, parent):
    url = urlsplit(value)
    path = unquote(url.path)
    if url.scheme or url.netloc or not path or path.startswith('#'):
        return None
    return os.path.normpath(parent / path).replace('\\', '/')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--root', type=Path, default=Path(__file__).resolve().parent.parent)
    cli.add_argument('--expect-version')
    args = cli.parse_args()
    root = args.root.resolve()
    paths = set()
    for folder in ('.', 'css', 'js', 'images', 'music', 'sounds'):
        directory = root / folder
        if folder == '.':
            paths.update(p.name for p in directory.iterdir() if p.is_file())
            continue
        for here, dirs, files in os.walk(directory):
            if folder == 'images':
                dirs[:] = [d for d in dirs if d not in {'_extra', 'npc-walk'}]
            parent = Path(here).relative_to(root)
            paths.update((parent / name).as_posix() for name in files)

    expected = {'index.html', 'catalog.html', 'images/manifest.js', 'js/scenes/title.js',
                'js/data/songrecordings.js', 'js/data/music.js', 'js/data/sfxfiles.js', 'sounds/nature.pack.js'}
    for name in ('index.html', 'catalog.html'):
        parser = PageReferences()
        if name in paths:
            parser.feed((root / name).read_text(encoding='utf-8'))
            expected.update(path for ref in parser.paths if (path := local_path(ref, Path('.'))))

    css_paths = sorted(p for p in expected & paths if p.endswith('.css'))
    for name in css_paths:
        content = (root / name).read_text(encoding='utf-8')
        for ref in re.findall(r'''url\(\s*["']?([^\s"')]+)''', content):
            if path := local_path(ref, Path(name).parent):
                expected.add(path)

    manifest = {}
    if 'images/manifest.js' in paths:
        content = (root / 'images/manifest.js').read_text(encoding='utf-8')
        manifest, _ = json.JSONDecoder().raw_decode(content.split('G.IMAGE_FILES = ', 1)[1])
        expected.update('images/' + value for value in manifest.values() if not urlsplit(value).scheme)

    for name in ('js/data/songrecordings.js', 'js/data/music.js'):
        if name in paths:
            content = (root / name).read_text(encoding='utf-8')
            for value in re.findall(r'''["']([^"'\r\n]+\.mp3)["']''', content):
                expected.add(value if value.startswith('music/') else 'music/' + value)

    version = None
    if 'js/scenes/title.js' in paths:
        content = (root / 'js/scenes/title.js').read_text(encoding='utf-8')
        match = re.search(r"T\.version\s*=\s*'([^']+)'", content)
        version = match.group(1) if match else None

    missing = sorted(expected - paths)
    print(f'버전 {version or "확인 불가"}, 이미지 키 {len(manifest):,}개, 고유 이미지 경로 {len(set(manifest.values())):,}개')
    print(f'확인한 로컬 경로 {len(expected):,}개, 누락 {len(missing):,}개')
    for file in missing:
        print(f'  누락: {file}')
    if args.expect_version and version != args.expect_version:
        print(f'  기대한 버전: {args.expect_version}')
        return 1
    return int(bool(missing))


if __name__ == '__main__':
    raise SystemExit(main())
