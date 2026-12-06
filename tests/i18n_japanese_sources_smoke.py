"""일본어 원본의 치환 값·범위, 가이드북 구조와 재생성 일치를 검사한다."""
from pathlib import Path
import importlib.util
import json
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools/i18n'))
from tsv_tools import compile_row

source = ROOT / 'tools/i18n/ja'
keys, names, people, rows = set(), set(), set(), 0
def variables(text):
    return set(re.findall(r'\{([A-Za-z][A-Za-z0-9_]*)[^}]*\}', text))

discovery_variables = {}
for reference in (ROOT / 'tools/i18n/en').glob('discovery_stories_*_20261206.tsv'):
    for line in reference.read_text(encoding='utf-8').splitlines():
        if '\t' in line and not line.startswith('#\t'):
            key, value = line.split('\t', 1)
            discovery_variables[key] = variables(value)

for file in sorted(source.glob('*.tsv')):
    for number, line in enumerate(file.read_text(encoding='utf-8').splitlines(), 1):
        if not line.strip() or line.startswith('#\t'):
            continue
        parts = line.split('\t')
        label = f'{file.name}:{number}'
        assert len(parts) == (3 if file.name.startswith('person_') else 2), label
        value = parts[-1]
        assert value and not re.search('[가-힣\ufffd]', value), label
        rows += 1
        if file.name.startswith('names_'):
            names.add(parts[0])
            continue
        if file.name.startswith('person_'):
            name_key = tuple(parts[:2])
            assert name_key not in people, (label, name_key)
            people.add(name_key)
            continue
        if file.name.startswith('_'):
            continue
        kind, key, replacement = compile_row(parts[0], value.replace('\\n', '\n'))
        keys.add((kind, key))
        if kind == 'pat':
            count = re.compile(key).groups
            refs = {int(n) for n in re.findall(r'\$(\d+)', replacement)}
            assert refs <= set(range(1, count + 1)), (label, count, refs)
            if not (parts[0].startswith('/') and parts[0].endswith('/')):
                assert refs == set(range(1, count + 1)), (label, count, refs)
        else:
            original, translated = variables(key), variables(replacement)
            if file.name.startswith('discovery_stories_') and key in discovery_variables:
                original = discovery_variables[key]
            if key == '{y}년 {m}월 {d}일':
                translated = {'m' if v == 'mon' else v for v in translated}
            assert original == translated, (label, original, translated)

coverage = {}
person_reference = ROOT / 'tools/i18n/en/person_names.tsv'
required_people = {
    tuple(line.split('\t')[:2]) for line in person_reference.read_text(encoding='utf-8').splitlines()
    if line.strip() and not line.startswith('#\t')
}
assert required_people <= people, sorted(required_people - people)[:3]
coverage['person_names'] = len(required_people - people)
regions = ['north', 'west_europe', 'mediterranean', 'eurasia', 'africa',
           'americas', 'east_asia', 'indian_ocean', 'pacific']
regional_sources = [f'{kind}discoveries_{region}_20261206'
                    for region in regions for kind in ('', 'names_')]
discovery_stories = [file.stem for file in sorted(source.glob('discovery_stories_*_20261206.tsv'))]
for name in ['tutorial', 'names_disc1', 'names_disc2', 'names_disc3', 'catalog_bios',
             'discoveries_20261205', 'names_discoveries_20261205',
             'runtime_general_20261205', 'events_20261205', 'names_events_20261205',
             *regional_sources, *discovery_stories, 'dischint_wrap',
             'firm_book_20261206', 'firm_events_20261206', 'firm_flow_20261206',
             'firm_records_20261206', 'names_firm_directors_20261206',
             'santa_20261206', 'names_santa_20261206',
             'achievements_20261206', 'names_achievements_20261206',
             'achievement_notebook_20261206', 'achievement_scenes_20261206',
             'xiyou_sakai_hangzhou_20261206', 'xiyou_cave_malacca_20261206', 'xiyou_strait_india_20261206',
             'xiyou_catalog_20261206', 'xiyou_crew_20261206', 'xiyou_figures_20261206',
             'xiyou_items_20261206', 'xiyou_rumors_20261206',
             'names_xiyou_figures_20261206', 'names_xiyou_items_20261206',
             'olympian_trials_20261206', 'olympian_uninvited_story_20261206',
             'olympian_uninvited_ui_20261206', 'olympian_rumors_fellowships_20261206',
             'olympian_hera_demeter_hestia_20261206', 'olympian_aphrodite_artemis_athena_20261206',
             'olympian_zeus_poseidon_apollo_20261206', 'olympian_ares_hephaestus_hermes_20261206',
             'names_olympian_gods_20261206', 'crew_olympus_20261206', 'names_crew_olympus_20261206',
             'crew_africa_20261206', 'crew_atlantic_20261206', 'crew_china_japan_20261206',
             'crew_joseon_20261206', 'crew_monsoon_20261206', 'crew_steppe_20261206', 'crew_elf_sisters_20261206',
             'names_story_20261122', 'names_song_20261122', 'runtime_20261122',
             'story_jhook_ui_20261122', 'story_song_ui_20261122', 'story_jhook_opening_20261122',
             'story_jhook_rest_20261122', 'story_song_20261122']:
    pending = []
    for line in (ROOT / f'tools/i18n/en/{name}.tsv').read_text(encoding='utf-8').splitlines():
        if '\t' not in line or line.startswith('#\t'):
            continue
        ko, reference = line.split('\t', 1)
        kind, key, _ = compile_row(ko, reference)
        covered = ko in names if name.startswith('names_') else (kind, key) in keys
        if not covered:
            pending.append(ko)
    coverage[name] = len(pending)
    assert not pending, (name, pending[:3])

for name in ['photo_story_20261122', 'photo_heir_20261122', 'photo_runtime_20261122', 'names_photo_20261122', 'names_photo_runtime_20261122']:
    pending = []
    for line in (ROOT / f'tools/i18n/pt/{name}.tsv').read_text(encoding='utf-8').splitlines():
        if '\t' not in line or line.startswith('#\t'):
            continue
        ko, reference = line.split('\t', 1)
        kind, key, _ = compile_row(ko, reference)
        if not (ko in names if name.startswith('names_') else (kind, key) in keys):
            pending.append(ko)
    coverage[name] = len(pending)
    assert not pending, (name, pending[:3])

spec = importlib.util.spec_from_file_location('guidebook_build', ROOT / 'tools/guidebook/build.py')
guide = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guide)
ko, images_ko = guide.build(ROOT / 'docs/guidebook.md')
ja, images_ja = guide.build(ROOT / 'docs/guidebook.ja.md')
assert len(ja) == 12 and sum(len(c['secs']) for c in ja) == 74
assert [len(c['secs']) for c in ja] == [len(c['secs']) for c in ko]
assert [c['id'] for c in ja] == [c['id'] for c in ko]
assert ja[-1]['title'] == '提督の貿易会社'
assert images_ja == images_ko and len(images_ja) == 38
for original, translated in zip(ko, ja):
    assert re.findall(r'data-gk="([^"]+)"', original['html']) == re.findall(r'data-gk="([^"]+)"', translated['html'])
    visible = json.dumps(translated, ensure_ascii=False).replace('{{명성_칭호}}', '')
    assert not re.search('[가-힣\ufffd]', visible), translated['id']

with tempfile.TemporaryDirectory(prefix='good-hope-japanese-') as scratch:
    built = Path(scratch) / 'ja.js'
    result = subprocess.run([sys.executable, 'tools/i18n/build_lang.py', 'ja', str(built)], cwd=ROOT, capture_output=True, text=True, encoding='utf-8')
    assert result.returncode == 0, result.stderr
    assert built.read_bytes() == (ROOT / 'js/lang/ja.js').read_bytes(), '원본 재생성 불일치'

print(json.dumps({'sourceRows': rows, 'missing': coverage, 'guidebookChapters': len(ja), 'guidebookPages': sum(len(c['secs']) for c in ja), 'guidebookImages': len(images_ja), 'regeneration': True}, ensure_ascii=False))
