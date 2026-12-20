<?php


$cdn = defined('LSD_CDN_ORIGIN') ? rtrim(LSD_CDN_ORIGIN, '/') : '';
$theme_slug = basename(get_template_directory());
if ($cdn && !is_admin()) {
    define('THEME_ASSETS', $cdn . '/wp-content/themes/' . rawurlencode($theme_slug) . '/assets/');
} else {
    define('THEME_ASSETS', get_template_directory_uri() . '/assets/');
}
// Filtre upload_dir (front uniquement)
add_filter('upload_dir', function ($dirs) use ($cdn) {
    if ($cdn && !is_admin()) {
        $dirs['baseurl'] = $cdn . '/wp-content/uploads';
        $dirs['url']     = $dirs['baseurl'] . $dirs['subdir'];
    }
    return $dirs;
});

defined('ENV_LOCAL') || define('ENV_LOCAL', false);
defined('ENV_PROD') || define('ENV_PROD', false);
if (!ENV_LOCAL) define('ACF_LITE', true);

define('THEME_DIR', get_template_directory() . '/');
define('THEME_URL', get_template_directory_uri() . '/');
define('UPLOADS_DIR', wp_upload_dir());
//define('THEME_UPLOADS', UPLOADS_DIR['baseurl']);
define('THEME_UPLOADS', $cdn && !is_admin()
    ? $cdn . '/wp-content/uploads'
    : UPLOADS_DIR['baseurl']
);
define('HOME_URL', get_home_url());
define('AJAX_URL', admin_url('admin-ajax.php'));

$site_options = __DIR__ . '/inc/config/site-options.php';
if (is_file($site_options)) {
    require_once $site_options;
}
defined('THEME_ENABLE_SEARCH') || define('THEME_ENABLE_SEARCH', true);
defined('THEME_ENABLE_NATIVE_POSTS') || define('THEME_ENABLE_NATIVE_POSTS', false);
defined('THEME_MULTILINGUAL') || define('THEME_MULTILINGUAL', false);
defined('THEME_LANGUAGES') || define('THEME_LANGUAGES', ['fr']);

require_once __DIR__ . '/inc/config/setup.php';
require_once __DIR__ . '/inc/config/image-sizes.php';
require_once __DIR__ . '/inc/config/cleanup.php';
require_once __DIR__ . '/inc/config/disable-comments.php';
require_once __DIR__ . '/inc/config/security.php';
require_once __DIR__ . '/inc/config/csp.php';
require_once __DIR__ . '/inc/config/acf.php';
if (THEME_ENABLE_SEARCH) {
    require_once __DIR__ . '/inc/config/search.php';
} else {
    add_action('template_redirect', static function (): void {
        if (is_search()) {
            wp_safe_redirect(home_url('/'));
            exit;
        }
    });
}
require_once __DIR__ . '/inc/config/seo.php';

require_once __DIR__ . '/inc/datatypes.php';
require_once __DIR__ . '/inc/methods.php';
require_once __DIR__ . '/inc/ajax-methods.php';

require_once __DIR__ . '/inc/admin/wysiwyg.php';
require_once __DIR__ . '/inc/admin/utilities.php';

require_once __DIR__ . '/inc/api/maintenance.php';

require_once __DIR__ . '/inc/front/components.php';
require_once __DIR__ . '/inc/front/methods.php';
require_once __DIR__ . '/inc/front/filters.php';
require_once __DIR__ . '/inc/front/contact-form.php';
require_once __DIR__ . '/inc/front/breadcrumb.php';

require_once __DIR__ . '/vendor/autoload.php';

add_action('template_redirect', function () {
    if (is_admin() || wp_doing_ajax() || wp_is_json_request()) {
        return;
    }

    ob_start(static fn (string $html): string => Theme_CSP::finalize(ThemeAssets::processBufferedHtml($html)), 0,
        Theme_CSP::enabled() ? PHP_OUTPUT_HANDLER_CLEANABLE | PHP_OUTPUT_HANDLER_REMOVABLE : PHP_OUTPUT_HANDLER_STDFLAGS);
}, 0);

add_filter('template_include', function (string $template): string {
    theme_queue_template_assets($template);

    return $template;
});

add_action('wp_enqueue_scripts', function () {
    $app_css = THEME_DIR . 'assets/css/app.css';
    $app_js = THEME_DIR . 'assets/js/app.js';

    wp_enqueue_style(
        'app-css',
        THEME_ASSETS . 'css/app.css',
        [],
        file_exists($app_css) ? filemtime($app_css) : null
    );

    wp_enqueue_script(
        'app-js',
        THEME_ASSETS . 'js/app.js',
        [],
        file_exists($app_js) ? filemtime($app_js) : null,
        ['strategy' => 'defer', 'in_footer' => false]
    );

    wp_localize_script('app-js', 'ParamsData', [
        'ajaxUrl'      => AJAX_URL,
        'nonce'        => wp_create_nonce('ajax'),
        /*'translations' => [
            'form' => [
                'default'   => __('Ce champ est obligatoire'),
                'passwords' => __('Les mots de passe doivent être identiques'),
                'format'    => __('Le format renseigné n\'est pas valide'),
                'emails'    => __('Les adresses e-mails doivent être identiques'),
                'error'     => __('Une erreur est survenue.'),
            ],
        ],*/
    ]);
});

add_action('wp_head', function () {
    if (is_admin()) {
        return;
    }

    $critical_css = THEME_DIR . 'assets/css/critical.css';

    if (!is_readable($critical_css) || filesize($critical_css) === 0) {
        return;
    }

    $css = file_get_contents($critical_css);

    if ($css === false || trim($css) === '') {
        return;
    }

    $mapped = ThemeAssets::usesInlineSourceMaps();
    $css = ThemeAssets::prepareInlineCss($critical_css, $css);
    if (!$mapped) $css .= ThemeAssets::getHeroCriticalCssForHead();

    Theme_CSP::registerInline('style', $css);
    printf(
        '<style id="critical-css">%s</style>' . "\n",
        $css
    );
    if ($mapped) echo ThemeAssets::getHeroCriticalStyleTagsForHead();
}, 20);

add_action('template_redirect', function () {
    if (is_admin() || wp_doing_ajax() || wp_is_json_request() || !is_singular()) {
        return;
    }

    $fields = theme_get_fields();
    theme_prescan_page_assets($fields);
}, 5);

add_action('wp_head', function () {
    if (is_admin()) {
        return;
    }

    ThemeAssets::renderSplitLinks();
}, 7);

add_action('wp_head', function () {
    if (!is_admin()) ThemeAssets::renderOnceStyles();
}, 21);

add_action('admin_print_styles', function () {
    $admin_path = THEME_DIR . 'assets/css/admin.css';
    $admin_url  = THEME_ASSETS . 'css/admin.css';
    $version    = is_readable($admin_path) ? filemtime($admin_path) : null;

    wp_enqueue_style('admin_css', $admin_url, [], $version);
});

if (ENV_LOCAL) {
    add_action('phpmailer_init', function ($phpmailer) {
        $phpmailer->Host = 'mailpit';
        $phpmailer->Port = 1025;
        $phpmailer->IsSMTP();
    });
}

// Development tooling is mounted/installed locally; never loaded in production.
if (ENV_LOCAL && is_file(ABSPATH . '.forge/design-system/bootstrap.php')) {
    require_once ABSPATH . '.forge/design-system/bootstrap.php';
}
