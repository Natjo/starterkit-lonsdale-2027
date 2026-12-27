"""Pre-render independent Common regions for the static design system."""
from concurrent.futures import ThreadPoolExecutor
from itertools import product
from urllib.parse import urlencode


def configurations():
    for navigation, search, buttons, links in product(
            ('simple', 'dropdown', 'mega', 'mega-columns'), (False, True), (False, True), (False, True)):
        params = {'header_navigation': navigation}
        params.update({f'header_{key}': '1' for key, enabled in
                       [('search', search), ('buttons', buttons), ('links', links)] if enabled})
        yield 'header', params
    for kind in ('simple', 'columns'):
        fields = ['socials', 'secondaryMenu', 'copyright']
        if kind == 'columns':
            fields += ['text', 'newsletter', 'search']
        for flags in product((False, True), repeat=len(fields)):
            params = {'forge_footer': 'footer', 'footer_config': '1', 'footer_type': kind}
            params.update({f'footer_{field}': '1' for field, enabled in zip(fields, flags) if enabled})
            yield 'footer', params

    for variant in ('', 'prefooter', 'prefooter-newsletter'):
        yield 'prefooter', {'forge_prefooter': variant}
    for visible in (False, True):
        params = {'breadcrumb_config': '1'}
        if visible:
            params['breadcrumb_visible'] = '1'
        yield 'breadcrumb', params


def export_previews(fetch):
    def render(configuration):
        region, params = configuration
        key = urlencode(sorted(params.items()))
        html = fetch({**params, 'common_fragment': region})
        marker = '<header' if region == 'header' else f'data-common-{region}-slot'
        if marker not in html:
            raise RuntimeError(f'Aperçu Common incomplet : {region} / {key}')
        if region == 'header':
            for option, marker in [('buttons', 'class="header-actions"'), ('links', 'menu-secondary')]:
                if params.get('header_' + option) == '1' and marker not in html:
                    raise RuntimeError(f'Option du header absente : {option} / {key}')
        if region == 'prefooter' and params['forge_prefooter']:
            if 'aria-label="Pré-pied de page"' not in html:
                raise RuntimeError('Aperçu de prefooter vide : ' + key)
            if params['forge_prefooter'] == 'prefooter-newsletter' and 'newsletter-form' not in html:
                raise RuntimeError('Formulaire newsletter absent : ' + key)
        if region == 'breadcrumb' and params.get('breadcrumb_visible') == '1' and 'breadcrumb-list' not in html:
            raise RuntimeError('Fil d’Ariane absent : ' + key)
        return region, key, html

    previews = {region: {} for region in ('header', 'footer', 'prefooter', 'breadcrumb')}
    with ThreadPoolExecutor(max_workers=4) as executor:
        for region, key, html in executor.map(render, configurations()):
            previews[region][key] = html
    return previews
