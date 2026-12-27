#!/usr/bin/env python3
"""Validate the real starter catalogue without WordPress, Docker or Git access."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
THEME = ROOT / 'web/wp-content/themes/starterkit-lonsdale-2027'
FAMILIES = {'components': 'component', 'cards': 'card', 'strates': 'strate',
            'heros': 'hero', 'common': 'common', 'modules': 'module', 'pages': 'page'}
DEPENDENCIES = {**FAMILIES, 'heroes': 'hero'}
errors, entries = [], {}
for family, kind in FAMILIES.items():
    for folder in (ROOT / 'assets' / family).iterdir():
        if not folder.is_dir() or not any(folder.iterdir()):
            continue
        manifest = folder / (folder.name + '.json')
        if not manifest.is_file():
            errors.append(f'Manifeste absent : {folder.relative_to(ROOT)}')
            continue
        try:
            data = json.loads(manifest.read_text())
        except (ValueError, OSError) as exc:
            errors.append(f'{manifest}: {exc}')
            continue
        if data.get('schemaVersion') != 1 or data.get('type') != kind or not data.get('slug'):
            errors.append(f'Identité invalide : {manifest.relative_to(ROOT)}')
        identity = (kind, data.get('slug'))
        if identity in entries:
            errors.append(f'Identité dupliquée : {identity}')
        entries[identity] = (manifest, data)
        readme = folder / 'README.md'
        if not readme.is_file():
            errors.append(f'README absent : {folder.relative_to(ROOT)}')
        else:
            for link in re.findall(r'\]\(([^)\s]+)\)', readme.read_text()):
                if '://' in link or link.startswith('#'):
                    continue
                if not (folder / link.split('#')[0]).exists():
                    errors.append(f'Lien absent : {readme.relative_to(ROOT)} → {link}')
        for asset, extension in [('css', '.scss'), ('js', '.js')]:
            if data.get('assets', {}).get(asset) and not (folder / (folder.name + extension)).is_file():
                errors.append(f'Source {asset} absente : {manifest.relative_to(ROOT)}')
        php = THEME / data.get('file', '') if kind == 'page' else THEME / 'template-parts' / family / (folder.name + '.php')
        if kind != 'module' and not php.is_file():
            errors.append(f'Template absent : {php.relative_to(ROOT)}')
        if php.is_file():
            source = re.sub(r'/\*.*?\*/|^\s*//[^\n]*', '', php.read_text(), flags=re.S | re.M)
            for renderer, name in re.findall(r'''\b(component|card|strate|hero|common)\s*\(\s*['"]([\w-]+)['"]''', source):
                key = {'component': 'components', 'card': 'cards', 'strate': 'strates', 'hero': 'heroes', 'common': 'common'}[renderer]
                if name not in data.get('dependencies', {}).get(key, []):
                    errors.append(f'Dépendance PHP non déclarée : {manifest.relative_to(ROOT)} → {key}/{name}')
custom = set()
for file in (THEME / 'acf-json').glob('*.json'):
    title = json.loads(file.read_text()).get('title', '')
    if title.startswith('Field -'):
        custom.add(re.sub('[^a-z0-9]+', '-', title[7:].strip().lower()).strip('-'))
for identity, (manifest, data) in entries.items():
    for family, values in data.get('dependencies', {}).items():
        for name in values:
            valid = ((DEPENDENCIES[family], name) in entries) if family in DEPENDENCIES else True
            if family == 'vendors':
                valid = (ROOT / 'assets/vendors' / name).is_dir()
            if family == 'customFields':
                valid = name in custom
            if not valid:
                errors.append(f'Dépendance absente : {identity} → {family}/{name}')
# News has the same editorial contract in Forge's manifest and WordPress ACF.
news = entries[('card', 'news')][1]['fields']
news_acf = json.loads((THEME / 'acf-json/group_card_news.json').read_text())['fields'][0]['sub_fields']
expected = ['date', 'title', 'text', 'image', 'link']
if [field['name'] for field in news] != expected or [field['name'] for field in news_acf] != expected:
    errors.append('Card News : les cinq champs Forge et ACF ne correspondent pas.')
if [field['type'] for field in news] != [field['type'] for field in news_acf]:
    errors.append('Card News : les types Forge et ACF ne correspondent pas.')
if news_acf[0].get('return_format') != 'Y-m-d' or news_acf[3].get('return_format') != 'id':
    errors.append('Card News : formats date/image invalides.')
page_fields = entries[('card', 'page')][1]['fields']
page_acf = json.loads((THEME / 'acf-json/group_card_page.json').read_text())['fields'][0]['sub_fields']
if [field['name'] for field in page_fields] != ['suptitle', 'title', 'text', 'link'] or [(f['name'], f['type']) for f in page_fields] != [(f['name'], f['type']) for f in page_acf]:
    errors.append('Card Page : champs Forge et ACF incohérents.')
if errors:
    raise SystemExit('\n'.join(errors))
print(f'Catalogue : {len(entries)} manifestes, templates, sources déclarées, dépendances et liens README validés.')
