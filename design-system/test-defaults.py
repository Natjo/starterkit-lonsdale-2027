"""Compare rendered DS payloads with the actual starter manifests, without WordPress."""
import json
import pathlib
import shutil
import subprocess
import tempfile

source = pathlib.Path(__file__).resolve().parent
root = source.parent
theme = root / 'web/wp-content/themes/starterkit-lonsdale-2027'
with tempfile.TemporaryDirectory() as temporary:
    runtime = pathlib.Path(temporary)
    subprocess.run(['node', str(source / 'render-docs.mjs'), str(root), str(runtime / 'docs')], check=True)
    metadata = json.loads((runtime / 'docs/catalogue.json').read_text())
    assert metadata['strates']['text-image']['designSystem']['controls'] == {
        'reverse': {'class': 'reverse'}, 'center': {'class': 'center'}
    }
    for name in ['catalogue-project.php', 'catalogue.php', 'card-examples.php']:
        shutil.copyfile(source / name, runtime / name)
    script = '''<?php
    define('THEME_ASSETS', 'https://test.code/theme/assets/');
    function get_template_directory() { return THEME_PATH; }
    function get_posts($args) { return []; }
    function get_post_types($args, $output) { return []; }
    function post_type_exists($type) { return true; }
    $image_desktop = $image_mobile = 'https://old.invalid/legacy.jpg';
    $catalogue = require RUNTIME . '/catalogue.php';
    require RUNTIME . '/catalogue-project.php';
    foreach ($catalogue['cards'] as $name => $payload) {
        $examples = require RUNTIME . '/card-examples.php';
        if ($examples[0] !== $payload) throw new Exception('First card changed: ' . $name);
        foreach ($examples as $example) foreach (['image','images'] as $key) {
            if (isset($payload[$key]) && ($example[$key] ?? null) !== $payload[$key]) throw new Exception('Image changed: ' . $name);
        }
    }
    if (theme_design_system_merge_defaults(['rows'=>[1,2,3]], ['rows'=>[4]])['rows'] !== [4]) throw new Exception('Lists must replace');
    if (theme_design_system_project_urls(['__forgeStarterMediaPath'=>'assets/img/../secret']) !== '') throw new Exception('Unsafe path');
    echo json_encode($catalogue, JSON_THROW_ON_ERROR);
    '''
    script = script.replace("    define('THEME_ASSETS'", '    define("THEME_PATH", ' + json.dumps(str(theme)) + ');\n    define("RUNTIME", ' + json.dumps(str(runtime)) + ');\n    define(\'THEME_ASSETS\'')
    result = subprocess.run(['php'], input=script, text=True, capture_output=True, check=True)
    catalogue = json.loads(result.stdout)

    def resolved(value):
        if isinstance(value, dict):
            if '__forgeStarterMediaPath' in value:
                return 'https://test.code/theme/assets/' + value['__forgeStarterMediaPath'].removeprefix('assets/')
            return {key: resolved(item) for key, item in value.items()}
        if isinstance(value, list):
            return [resolved(item) for item in value]
        return value

    def contains(actual, expected):
        if isinstance(expected, dict):
            for key, value in expected.items():
                assert key in actual, key
                contains(actual[key], value)
        else:
            assert actual == expected, (actual, expected)

    checked = 0
    for family, prefix in [('strates', 'strate-'), ('heros', 'hero-'), ('cards', 'card-')]:
        for path in (root / 'assets' / family).glob('*/*.json'):
            manifest = json.loads(path.read_text())
            slug = path.stem.removeprefix(prefix)
            if slug not in catalogue[family]:
                continue
            expected = resolved(manifest.get('defaults', {}))
            # Automatic listings intentionally query the available published contents.
            if slug in ['pushes', 'pushes-auto', 'pushes-more', 'pushes-slider']:
                expected.pop('post_type', None)
                expected.pop('items', None)
            contains(catalogue[family][slug], expected)
            checked += 1
    assert catalogue['heros']['homepage']['images']['desktop'].endswith('/hero-homepage-desktop.jpg')
    assert catalogue['strates']['media']['image'].endswith('/strate-media.jpg')
    assert catalogue['cards']['team']['image'].endswith('/card-team-1.png')
    assert 'old.invalid' not in json.dumps(catalogue['heros'])
    assert 'old.invalid' not in json.dumps(catalogue['strates'])
print(f'DS defaults: {checked} manifests, media references, full list replacement and card samples verified.')
