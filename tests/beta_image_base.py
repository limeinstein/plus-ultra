"""같은 그림을 쓰는 베타 전용 갱신은 정식판 그림과 같은 주소 목록을 만든다."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build_web import beta_image_base


def check(root):
    def git(*args):
        return subprocess.check_output(['git', '-C', str(root), *args], text=True).strip()

    def commit(message):
        git('add', 'game.js', 'images')
        git('-c', 'user.name=시험', '-c', 'user.email=qa@example.invalid', 'commit', '-qm', message)
        return git('rev-parse', 'HEAD')

    def url(sha):
        return 'https://example.test/game/' + sha + '/images/'

    git('init', '-q')
    (root / 'images').mkdir()
    picture = root / 'images' / 'map'
    picture.write_bytes(b'A')
    (root / 'game.js').write_text('1')
    stable = url(commit('첫 판'))
    (root / 'game.js').write_text('2')
    beta = url(commit('게임만 변경'))
    picture.write_bytes(b'B')
    changed = url(commit('그림 변경'))
    site = root / 'site'
    out = site / 'beta'
    assert beta_image_base(beta, out, root) == beta
    (site / 'images').mkdir(parents=True)
    (site / 'images/manifest.js').write_text('G.IMAGE_BASE = ' + json.dumps(stable) + ';\n')
    assert beta_image_base(beta, out, root) == stable
    assert beta_image_base(changed, out, root) == changed
    other = beta.replace('example.test', 'other.test')
    assert beta_image_base(other, out, root) == other


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        check(Path(folder))
    print('베타 그림 주소 공유·변경된 그림 보존 확인')
