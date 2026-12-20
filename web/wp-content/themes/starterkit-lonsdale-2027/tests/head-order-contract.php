<?php
/** Render the real header and asset hooks without starting WordPress or Docker. */
declare(strict_types=1);
define('THEME_DIR', dirname(__DIR__) . '/');
define('THEME_ASSETS', 'https://example.test/assets/');
define('AJAX_URL', 'https://example.test/wp-admin/admin-ajax.php');
$hooks = $styles = $scripts = $localized = [];
function add_action(string $hook, mixed $callback, int $priority = 10, mixed ...$rest): void { $GLOBALS['hooks'][$hook][$priority][] = $callback; }
function add_filter(mixed ...$args): void {}
function run_hooks(string $hook): void {
    $callbacks = $GLOBALS['hooks'][$hook] ?? [];
    ksort($callbacks);
    foreach ($callbacks as $group) foreach ($group as $callback) $callback();
}
function esc_attr(mixed $value): string { return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function esc_url(mixed $value): string { return esc_attr($value); }
function esc_url_raw(mixed $value): string { return (string) $value; }
function is_admin(): bool { return false; }
function wp_create_nonce(string $name): string { return 'nonce'; }
function wp_enqueue_style(string $name, string $url, mixed ...$rest): void { $GLOBALS['styles'][$name] = $url; }
function wp_enqueue_script(string $name, string $url, mixed $deps, mixed $version, mixed $options): void { $GLOBALS['scripts'][$name] = compact('url', 'options'); }
function wp_localize_script(string $name, string $object, array $data): void { $GLOBALS['localized'][$name] = [$object, $data]; }
function language_attributes(): void { echo 'lang="fr"'; }
function bloginfo(string $field): void { echo 'UTF-8'; }
function body_class(): void {}
function wp_body_open(): void {}
function wp_head(): void { run_hooks('wp_head'); }
final class Theme_CSP { public static function registerInline(string $type, string $value): void {} }
function check(bool $valid, string $message): void { if (!$valid) throw new RuntimeException($message); }
require THEME_DIR . 'inc/helpers/theme-assets.php';
require THEME_DIR . 'inc/helpers/assets.php';
$source = file_get_contents(THEME_DIR . 'functions.php');
$start = strpos($source, "add_action('wp_enqueue_scripts', function () {");
$end = strpos($source, "add_action('admin_print_styles'", $start);
check($start !== false && $end !== false, 'Asset hooks not found');
eval(substr($source, $start, $end - $start));
add_action('wp_head', static fn() => run_hooks('wp_enqueue_scripts'), 1);
add_action('wp_head', static function (): void {
    foreach ($GLOBALS['styles'] as $name => $url) echo '<link rel="stylesheet" href="' . esc_url($url) . '">';
}, 8);
add_action('wp_head', static function (): void {
    foreach ($GLOBALS['scripts'] as $name => $script) {
        check($script['options'] === ['strategy' => 'defer', 'in_footer' => false], 'App JS must be deferred in head');
        echo '<script id="app-config">var ParamsData={};</script><script defer src="' . esc_url($script['url']) . '"></script>';
    }
}, 9);
ob_start();
include THEME_DIR . 'header.php';
$header = (string) ob_get_clean();
check(!str_contains(ThemeAssets::processBufferedHtml($header), '<!--theme-preload-images-->'), 'Empty slot must disappear');
// LCP is deliberately discovered after the header has already rendered.
starter_enqueue_preload_image(['href' => 'https://example.test/lcp-$1.webp', 'imagesrcset' => 'https://example.test/lcp-small.webp 300w, https://example.test/lcp-$1.webp 900w', 'imagesizes' => '100vw']);
$html = ThemeAssets::processBufferedHtml($header);
$order = ['charset=', 'as="image"', 'as="font"', 'css/app.css', 'js/app.js', 'id="critical-css"', 'favicon/favicon.svg', 'favicon/favicon-96x96.png', 'favicon/favicon.ico', 'favicon/apple-touch-icon.png'];
$previous = -1;
foreach ($order as $needle) {
    $position = strpos($html, $needle);
    check($position !== false && $position > $previous, 'Wrong head order: ' . $needle);
    $previous = $position;
}
check($previous < strpos($html, '</head>'), 'Priority assets and favicons must remain in head');
check(str_contains($html, 'fetchpriority="high"') && str_contains($html, 'imagesrcset=') && str_contains($html, 'imagesizes='), 'Responsive LCP attributes lost');
check(str_contains($html, 'lcp-$1.webp'), 'URL must not be interpreted as a regex backreference');
check(strpos($html, 'id="app-config"') < strpos($html, 'js/app.js'), 'Script configuration must precede app JS');
$fallback = ThemeAssets::processBufferedHtml('<html><HEAD><meta charset="UTF-8"><link rel="stylesheet" href="app.css"></HEAD><body></body></html>');
check(strpos($fallback, 'charset=') < strpos($fallback, 'as="image"') && strpos($fallback, 'as="image"') < strpos($fallback, 'rel="stylesheet"'), 'Custom header fallback must preserve charset and LCP ordering');
echo "Head order: late LCP, fonts, external CSS, deferred app JS and critical CSS verified.\n";
