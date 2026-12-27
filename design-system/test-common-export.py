"""Static Common preview matrix matches the parameters sent by its controls."""
from common_export import configurations, export_previews

configs = list(configurations())
assert sum(region == 'header' for region, _ in configs) == 32
assert sum(region == 'footer' for region, _ in configs) == 72
assert sum(region == 'prefooter' for region, _ in configs) == 3
assert sum(region == 'breadcrumb' for region, _ in configs) == 2
assert all(not any(key in params for key in ('footer_text', 'footer_search', 'footer_newsletter'))
           for region, params in configs if region == 'footer' and params['footer_type'] == 'simple')

def fetch(params):
    if params['common_fragment'] == 'prefooter':
        content = ''
        if params['forge_prefooter']:
            form = '<form class="newsletter-form"></form>' if params['forge_prefooter'] == 'prefooter-newsletter' else ''
            content = '<section aria-label="Pré-pied de page">' + form + '</section>'
        return '<div data-common-prefooter-slot>' + content + '</div>'
    if params['common_fragment'] == 'breadcrumb':
        content = '<ol class="breadcrumb-list"></ol>' if params.get('breadcrumb_visible') else ''
        return '<div data-common-breadcrumb-slot>' + content + '</div>'
    if params['common_fragment'] == 'footer':
        return '<div data-common-footer-slot></div>'
    actions = '<div class="header-actions">Action</div>' if params.get('header_buttons') else ''
    links = '<ul class="menu-secondary"><li>Contact</li></ul>' if params.get('header_links') else ''
    return '<header id="header-nav">' + actions + links + '</header>'

previews = export_previews(fetch)
assert {region: len(values) for region, values in previews.items()} == {'header': 32, 'footer': 72, 'prefooter': 3, 'breadcrumb': 2}
assert 'forge_prefooter=prefooter-newsletter' in previews['prefooter']
assert 'breadcrumb_config=1&breadcrumb_visible=1' in previews['breadcrumb']
assert 'header_navigation=dropdown&header_search=1' in previews['header']
assert 'footer_config=1&footer_copyright=1&footer_type=simple&forge_footer=footer' in previews['footer']
try:
    export_previews(lambda _: '<p>Invalid fragment</p>')
except RuntimeError:
    pass
else:
    raise AssertionError('An incomplete preview must fail the export')
print('Static Common: 109 previews across header, footer, prefooter and breadcrumb; stable keys and valid content.')
