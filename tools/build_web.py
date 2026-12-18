#!/usr/bin/env python3
"""웹 서버에 올릴 배포판을 dist/web 폴더에 만듭니다. (GitHub Pages, Netlify, itch.io 등)

사용법 (WebGame 폴더에서):
    python tools/build_web.py              # dist/web + dist/Loop_of_Good_Hope_web.zip
    python tools/build_web.py --no-minify  # 코드를 줄이지 않고 그대로 묶기
    python tools/build_web.py --channel beta --out dist/web-beta --zip dist/Loop_of_Good_Hope_web_beta.zip

esbuild가 설치되어 있으면(npm i -g esbuild) 자바스크립트와 CSS를 줄여서 더 작게 만듭니다.
"""
import os, re, time, shutil, subprocess, sys, zipfile, json
from urllib.parse import urlsplit

sys.dont_write_bytecode = True  # tools 폴더에 __pycache__ 를 만들지 않음
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import images as imgtool  # noqa: E402
import pages  # noqa: E402


def option(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def output_path(value):
    return value if os.path.isabs(value) else os.path.join(pages.ROOT, value)


OUT = output_path(option('--out', os.path.join('dist', 'web')))
ZIP = output_path(option('--zip', os.path.join('dist', 'Loop_of_Good_Hope_web.zip')))
CHANNEL = option('--channel', 'stable')
NO_ZIP = '--no-zip' in sys.argv
IMAGE_BASE = option('--image-base', '').strip()
if IMAGE_BASE:
    image_url = urlsplit(IMAGE_BASE)
    if image_url.scheme not in ('http', 'https') or not image_url.netloc or image_url.query or image_url.fragment or image_url.username or image_url.password:
        raise SystemExit('--image-base에는 인증 정보·질의문이 없는 http(s) 폴더 주소를 넣으십시오.')
    IMAGE_BASE = IMAGE_BASE.rstrip('/') + '/'
DESC = '탐험과 발견의 시대(1480~1860)를 무대로 한 모험·교역·해전 브라우저 게임. 후원자의 의뢰를 받아 세계의 발견물을 찾아 떠나세요.'
TELEMETRY_ENDPOINT = 'https://plus-ultra-telemetry.luminary121284.chatgpt.site/api/event'


def bundle_scene_image(key):
    """외부 그림 주소를 쓰는 웹판에도 거리 기본 그림과 코드가 직접 읽는 지형 그림을 싣는다."""
    return key == 'backgrounds/190' or key.startswith((
        'exteriors/', 'exterior-styles/', 'bg-styles/', 'street-ground/', 'street-light/', 'terrain/',
    ))


def find_esbuild():
    exe = shutil.which('esbuild')
    if exe:
        return [exe]
    npx = shutil.which('npx')
    if npx:
        try:
            subprocess.run([npx, '--no-install', 'esbuild', '--version'], check=True, capture_output=True, timeout=60)
            return [npx, '--no-install', 'esbuild']
        except Exception:
            pass
    return None


def minify(code, loader, esbuild):
    if not esbuild:
        return code
    r = subprocess.run(esbuild + ['--minify', '--loader=' + loader, '--charset=utf8', '--legal-comments=none'],
                       input=code.encode('utf-8'), capture_output=True, timeout=300)
    if r.returncode != 0:
        print('esbuild 실패, 줄이지 않고 씁니다:', r.stderr.decode('utf-8', 'replace')[:400])
        return code
    return r.stdout.decode('utf-8')


def emit(rel, text):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = text.encode('utf-8') if isinstance(text, str) else text
    with open(path, 'wb') as f:
        f.write(data)
    return len(data)


def asset(name, ext, text):
    h = pages.short_hash(text)
    rel = 'assets/%s.%s.%s' % (name, h, ext)
    emit(rel, text)
    return rel


def head(title, desc, css_rel, fonts, extra=''):
    return ('<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
            '<title>' + title + '</title>\n'
            '<meta name="description" content="' + desc + '">\n'
            '<meta name="theme-color" content="#1f150e">\n'
            '<meta property="og:type" content="website">\n'
            '<meta property="og:title" content="' + title + '">\n'
            '<meta property="og:description" content="' + desc + '">\n'
            '<link rel="icon" href="favicon.svg" type="image/svg+xml">\n' + '\n'.join(fonts) + '\n'
            '<link rel="stylesheet" href="' + css_rel + '">\n' + extra + '</head>\n')


LANG_RELS = []      # 언어마다 따로 낸 파일 (설치판 build_desktop.py 도 지우지 않게 이 목록을 본다)
_lang_urls = None


def lang_assets(esbuild):
    """언어 파일을 언어마다 따로 낸다 — 고른 언어만 읽는다 (js/lang/lazy.js, 성능 점검 8번). 원래 경로 → 낸 파일 주소"""
    global _lang_urls
    if _lang_urls is None:
        _lang_urls = {}
        for files in pages.lang_files().values():
            for src in files:
                if src in _lang_urls:
                    continue
                rel = asset('lang/' + os.path.splitext(os.path.basename(src))[0], 'js', minify(pages.read(src), 'js', esbuild))
                _lang_urls[src] = rel
                LANG_RELS.append(rel)
    return _lang_urls


def build_page(page, name, out_html, title, desc, esbuild, manifest_rel):
    p = pages.parse(page, langs='lazy')
    langs = '<script>window.PU_LANG_URLS=' + json.dumps(lang_assets(esbuild), ensure_ascii=False) + ';</script>\n'
    css = pages.bundle_css(p['css'])
    css_rel = asset(name, 'css', minify(css, 'css', esbuild))
    js = ';\n'.join('/* %s */\n%s' % (s, pages.read(s)) for s in p['scripts'] if s != 'images/manifest.js')
    js = '(function(){\n' + js + '\n})();'
    js_rel = asset(name, 'js', minify(js, 'js', esbuild))
    channel = ('<meta name="pu-channel" content="beta">\n'
               '<script>window.PU_WEB_CHANNEL="beta";window.PU_TELEMETRY_ENDPOINT="' + TELEMETRY_ENDPOINT + '";</script>\n') if CHANNEL == 'beta' else ''
    html = (head(title, desc, css_rel, p['fonts'], channel + langs) + '<body>\n<noscript><p style="padding:24px;color:#efe5cf;background:#1f150e">이 페이지는 자바스크립트가 필요합니다.</p></noscript>\n' +
            p['markup'] + '\n<script src="' + manifest_rel + '"></script>\n<script src="' + js_rel + '"></script>\n</body>\n</html>\n')
    emit(out_html, html)
    return js_rel, css_rel


def beta_image_base(image_base, out, repo):
    """두 커밋의 images 트리가 같으면 정식판이 이미 쓰는 고정 그림 주소를 공유한다."""
    stable_manifest = os.path.join(os.path.dirname(os.path.abspath(out)), 'images', 'manifest.js')
    current = re.fullmatch(r'(https?://.+/)([0-9a-f]{40})/images/', image_base)
    if not current or not os.path.isfile(stable_manifest):
        return image_base
    with open(stable_manifest, encoding='utf-8') as f:
        previous = re.search(r'^G\.IMAGE_BASE = ("[^"\n]+");$', f.read(), re.M)
    if not previous:
        return image_base
    stable = json.loads(previous.group(1))
    match = re.fullmatch(re.escape(current[1]) + r'([0-9a-f]{40})/images/', stable)
    if not match or stable == image_base:
        return image_base
    # 얕은 체크아웃에서도 두 커밋의 디렉터리 해시로 모든 파일의 이름과 내용을 대조할 수 있다.
    try:
        trees = subprocess.run(['git', 'rev-parse', current[2] + ':images', match[1] + ':images'],
                               cwd=repo, capture_output=True, text=True, check=True).stdout.splitlines()
    except (OSError, subprocess.CalledProcessError):
        return image_base
    return stable if len(trees) == 2 and trees[0] == trees[1] else image_base


def build_beta_center():
    """공개 시험판 안내와 GitHub Issues 피드백 게시판을 /beta/center/에 넣는다."""
    html = pages.read(os.path.join('web', 'beta-center', 'index.html'))
    css = pages.read(os.path.join('web', 'beta-center', 'styles.css'))
    js = pages.read(os.path.join('web', 'beta-center', 'feedback.js'))
    telemetry = pages.read(os.path.join('web', 'beta-center', 'telemetry.js'))
    voyage_stats = pages.read(os.path.join('web', 'beta-center', 'voyage-stats.js'))
    recruits = pages.read(os.path.join('web', 'beta-center', 'recruits.js'))
    map_path = os.path.join(pages.ROOT, 'web', 'beta-center', 'world-map-medieval.png')
    with open(map_path, 'rb') as f:
        world_map = f.read()
    title_js = pages.read(os.path.join('js', 'scenes', 'title.js'))
    match = re.search(r"T\.version\s*=\s*'([0-9]+\.[0-9]{3})'", title_js)
    if not match:
        raise SystemExit('베타 센터에 쓸 게임 버전을 찾지 못했습니다.')
    stamp = pages.short_hash('\n'.join([css, js, telemetry, voyage_stats, recruits]).encode('utf-8') + world_map)
    html = html.replace('{{VERSION}}', match.group(1)).replace('{{ASSET_HASH}}', stamp)
    telemetry = telemetry.replace('{{VERSION}}', match.group(1))
    files = {
        'center/index.html': html,
        'center/styles.css': css,
        'center/feedback.js': js,
        'center/telemetry.js': telemetry,
        'center/voyage-stats.js': voyage_stats,
        'center/recruits.js': recruits,
        'center/world-map-medieval.png': world_map,
    }
    for rel, content in files.items():
        emit(rel, content)
    return list(files)


def same(src, dst):
    """이미 같은 파일이 있으면 다시 복사하지 않는다 (크기·수정 시각이 같으면 같다고 본다)"""
    try:
        a, b = os.stat(src), os.stat(dst)
    except OSError:
        return False
    return a.st_size == b.st_size and int(a.st_mtime) == int(b.st_mtime)


def copy_if_changed(src, dst):
    if same(src, dst):
        return False
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)
    return True


class OutOfTime(Exception):
    pass


def main():
    try:
        sys.stdout.reconfigure(errors='replace')  # 콘솔 인코딩에 없는 글자는 ? 로
    except Exception:
        pass
    if CHANNEL not in ('stable', 'beta'):
        raise SystemExit('--channel은 stable 또는 beta여야 합니다.')
    # --budget 초: 그 시간이 지나면 하던 데까지 남기고 멈춘다(종료 코드 3). 다시 실행하면 이어서 한다.
    #   (한 번에 오래 못 도는 셸에서 쓰려고. GitHub Actions처럼 그냥 실행하면 끝까지 한다)
    budget = float(sys.argv[sys.argv.index('--budget') + 1]) if '--budget' in sys.argv else None
    t0 = time.time()

    def tick():
        if budget is not None and time.time() - t0 > budget:
            raise OutOfTime()

    esbuild = None if '--no-minify' in sys.argv else find_esbuild()
    found, dups = imgtool.scan()
    imgtool.write_manifest(found)
    os.makedirs(OUT, exist_ok=True)
    keep = set()
    try:
        # images: 바뀐 것만 복사 (예전에는 dist/web을 지우고 1GB를 통째로 다시 복사했다)
        n_copied = 0
        bundled_images = set()
        for k, rel in sorted(found.items()):
            # 시작 그림과 거리 기본 그림은 외부 서버가 느려도 웹판 자체에서 읽는다.
            if IMAGE_BASE:
                if rel != 'effects/loading-world.anim.webp' and not bundle_scene_image(k):
                    continue
                bundled_images.add(rel)
            dst = os.path.join(OUT, 'images', rel)
            keep.add(os.path.normpath(dst))
            if copy_if_changed(os.path.join(pages.ROOT, 'images', rel), dst):
                n_copied += 1
                if n_copied % 25 == 0:
                    tick()
        mjs, _ = pages.manifest_js(found, embed=False)
        if IMAGE_BASE:
            base = beta_image_base(IMAGE_BASE, OUT, pages.ROOT) if CHANNEL == 'beta' else IMAGE_BASE
            mjs += 'G.IMAGE_BASE = ' + json.dumps(base) + ';\n'
            mjs += 'G.IMAGE_LOCAL = ' + json.dumps(sorted(bundled_images), ensure_ascii=False) + ';\n'
        keep.add(os.path.normpath(os.path.join(OUT, 'images/manifest.js')))
        emit('images/manifest.js', mjs)
        manifest_rel = 'images/manifest.js?v=' + pages.short_hash(mjs)
        keep.add(os.path.normpath(os.path.join(OUT, 'favicon.svg')))
        copy_if_changed(os.path.join(pages.ROOT, 'favicon.svg'), os.path.join(OUT, 'favicon.svg'))
        # 출처·라이선스 (2026-11-04 저작권 QA): THIRD_PARTY_NOTICES.md · licenses/ · music/CREDITS.md
        for rel in ['THIRD_PARTY_NOTICES.md', 'music/CREDITS.md', 'images/CLASSICAL-CREDITS.md', 'images/TREASURE-CREDITS.md'] + (['licenses/' + fn for fn in sorted(os.listdir(os.path.join(pages.ROOT, 'licenses')))] if os.path.isdir(os.path.join(pages.ROOT, 'licenses')) else []):
            if os.path.isfile(os.path.join(pages.ROOT, rel)):
                keep.add(os.path.normpath(os.path.join(OUT, rel)))
                copy_if_changed(os.path.join(pages.ROOT, rel), os.path.join(OUT, rel))
        # 배경 음악 (music/*.mp3) — 그대로 복사
        mdir = os.path.join(pages.ROOT, 'music')
        if os.path.isdir(mdir):
            for fn in sorted(os.listdir(mdir)):
                if fn.lower().endswith(('.txt', '.md')) or not os.path.isfile(os.path.join(mdir, fn)):
                    continue
                dst = os.path.join(OUT, 'music', fn)
                keep.add(os.path.normpath(dst))
                copy_if_changed(os.path.join(mdir, fn), dst)
        # 녹음 효과음 (sounds/<묶음>/*.ogg — js/data/sfxfiles.js) — 그대로 복사 (안내문 License.txt도 함께)
        #   sounds/<묶음>.pack.js 가 있는 묶음(Mixkit·Pixabay — tools/sfx_pack.py)은 낱개 소리 파일을 싣지 않고 묶음만 싣는다 (2026-11-04 저작권 QA)
        sdir = os.path.join(pages.ROOT, 'sounds')
        if os.path.isdir(sdir):
            packed = set(fn[:-len('.pack.js')] for fn in os.listdir(sdir) if fn.endswith('.pack.js'))
            for dirpath, _, files in os.walk(sdir):
                for fn in sorted(files):
                    if not fn.lower().endswith(('.ogg', '.mp3', '.m4a', '.wav', '.txt', '.pack.js')):
                        continue
                    if os.path.basename(dirpath) in packed and not fn.lower().endswith('.txt'):
                        continue
                    rel = os.path.relpath(os.path.join(dirpath, fn), pages.ROOT)
                    dst = os.path.join(OUT, rel)
                    keep.add(os.path.normpath(dst))
                    copy_if_changed(os.path.join(dirpath, fn), dst)
        tick()
        game = build_page('index.html', 'game', 'index.html', 'Loop of Good Hope — 더 먼 바다로', DESC, esbuild, manifest_rel)
        cat = build_page('catalog.html', 'catalog', 'catalog.html', 'Loop of Good Hope 도감', '인물·이벤트·업적·발견물·음식·악기·무기를 그림과 설명으로 찾아보는 도감.', esbuild, manifest_rel)
        center = build_beta_center() if CHANNEL == 'beta' else []
        emit('closed.html', pages.read('web/legacy-closed.html'))
        emit('.nojekyll', '')
        for rel in list(game) + list(cat) + center + LANG_RELS + ['index.html', 'catalog.html', 'closed.html', '.nojekyll']:
            keep.add(os.path.normpath(os.path.join(OUT, rel)))
        # 이번 판에 없는 옛 파일(옛 해시 assets, 빠진 그림)은 지운다
        for dirpath, _, files in os.walk(OUT):
            for fn in files:
                full = os.path.normpath(os.path.join(dirpath, fn))
                if full not in keep:
                    os.remove(full)
        if not NO_ZIP:
            # zip for itch.io / Netlify drop — 그림·음악은 이미 압축된 형식이라 그대로 담고(빠름), 글자 파일만 줄인다.
            # 만드는 동안은 .part 에 쓰고, 끝나면 바꿔 단다. 멈췄다 다시 실행하면 .part 에 없는 것만 더 담는다.
            part = ZIP + '.part'
            want = []
            for dirpath, _, files in os.walk(OUT):
                for fn in sorted(files):
                    full = os.path.join(dirpath, fn)
                    want.append((full, os.path.relpath(full, OUT).replace(os.sep, '/')))
            have = {}
            if os.path.exists(part):
                try:
                    with zipfile.ZipFile(part) as z:
                        have = {i.filename: i for i in z.infolist()}
                except Exception:
                    have = None
            wmap = {arc: full for full, arc in want}
            if have is None or any(arc not in wmap or info.file_size != os.path.getsize(wmap[arc]) for arc, info in have.items()):
                if os.path.exists(part):
                    os.remove(part)    # 그 사이 바뀐 파일이 있으면 처음부터
                have = {}
            stored = ('.webp', '.jpg', '.jpeg', '.png', '.gif', '.mp3', '.ogg', '.m4a', '.zip')
            with zipfile.ZipFile(part, 'a' if have else 'w') as z:
                for i, (full, arc) in enumerate(want):
                    if arc in have:
                        continue
                    if arc.lower().endswith(stored):
                        z.write(full, arc, compress_type=zipfile.ZIP_STORED)
                    else:
                        z.write(full, arc, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
                    if i % 20 == 0:
                        tick()
            os.replace(part, ZIP)
    except OutOfTime:
        print('시간이 다 되어 멈췄습니다 (%.0f초). 다시 실행하면 이어서 합니다.' % (time.time() - t0))
        sys.exit(3)
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs)
    how = ', 코드 압축' if esbuild else ', 압축 안 함' if '--no-minify' in sys.argv else ', 압축 안 함 — esbuild가 없음'
    print('웹 배포판: %s [%s] (%s%s)' % (os.path.relpath(OUT, pages.ROOT), CHANNEL, pages.human(total), how))
    for rel in game + cat:
        print('  ' + rel, pages.human(os.path.getsize(os.path.join(OUT, rel))))
    print('  언어 파일 %d개 (고를 때 읽음) %s' % (len(LANG_RELS), pages.human(sum(os.path.getsize(os.path.join(OUT, r)) for r in LANG_RELS))))
    print('  images/ 교체 그림 %d장' % len(found))
    if not NO_ZIP:
        print('업로드용 압축 파일: %s (%s)' % (os.path.relpath(ZIP, pages.ROOT), pages.human(os.path.getsize(ZIP))))


if __name__ == '__main__':
    main()
