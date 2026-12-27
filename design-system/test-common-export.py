"""Static Common preview matrix matches the parameters sent by its controls."""
from common_export import configurations, export_previews

configs = list(configurations())
assert sum(region == 'header' for region, _ in configs) == 32
assert sum(region == 'footer' for region, _ in configs) == 72
assert all(not any(key in params for key in ('footer_text', 'footer_search', 'footer_newsletter'))
           for region, params in configs if region == 'footer' and params['footer_type'] == 'simple')

def fetch(params):
    if params['common_fragment'] == 'footer':
        return '<div data-common-footer-slot></div>'
    actions = '<div class="header-actions">Action</div>' if params.get('header_buttons') else ''
    links = '<ul class="menu-secondary"><li>Contact</li></ul>' if params.get('header_links') else ''
    return '<header id="header-nav">' + actions + links + '</header>'

previews = export_previews(fetch)
assert len(previews['header']) == 32 and len(previews['footer']) == 72
assert 'header_navigation=dropdown&header_search=1' in previews['header']
assert 'footer_config=1&footer_copyright=1&footer_type=simple&forge_footer=footer' in previews['footer']
try:
    export_previews(lambda _: '<p>Invalid fragment</p>')
except RuntimeError:
    pass
else:
    raise AssertionError('An incomplete preview must fail the export')
print('Static Common: 32 header and 72 footer previews, stable query keys, invalid fragments rejected.')
