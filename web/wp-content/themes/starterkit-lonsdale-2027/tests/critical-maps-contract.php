<?php
/** Inspect inline CSS maps without changing compiled assets. */
declare(strict_types=1);
define('ENV_LOCAL', true);
define('THEME_DIR', dirname(__DIR__) . '/');
define('THEME_ASSETS', 'https://example.test/assets/');
function esc_attr(mixed $value): string { return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function check(bool $valid, string $message): void { if (!$valid) throw new RuntimeException($message); }
require THEME_DIR . 'inc/helpers/theme-assets.php';
check(ThemeAssets::usesInlineSourceMaps(), 'Compile development assets before this map test');
$path = THEME_DIR . 'assets/css/critical.css';
$css = ThemeAssets::prepareInlineCss($path, file_get_contents($path));
check(substr_count($css, 'sourceMappingURL=') === 1, 'Only one map per block');
check(str_contains($css, 'sourceURL=https://example.test/assets/css/critical.css'), 'Base CSS needs a named DevTools source');
check(str_contains($css, 'sourceMappingURL=https://example.test/assets/css/critical.css.map?ver='), 'Map URL must be absolute and versioned');
ThemeAssets::queueHeroCritical('homepage');
$tags = ThemeAssets::getHeroCriticalStyleTagsForHead();
check(str_contains($tags, 'critical-heros-hero-homepage-hero-homepage'), 'Hero CSS needs its own block');
check(str_contains($tags, 'sourceMappingURL=https://example.test/assets/css/heros/hero-homepage/hero-homepage.css.map?ver='), 'Hero map must use its own file');
check(ThemeAssets::getHeroCriticalStyleTagsForHead() === '', 'Hero maps must remain deduplicated');
$html = '<head><style id="critical-css">' . $css . '</style>' . $tags . '</head>';
ThemeAssets::queueHeroCritical('page');
$html = ThemeAssets::processBufferedHtml($html);
check(str_contains($html, 'critical-heros-hero-page-hero-page'), 'Late heroes retain independent maps');
check(substr_count($html, 'sourceMappingURL=') === 3, 'Base and both heroes must each retain a map');
foreach (['critical', 'heros/hero-homepage/hero-homepage', 'heros/hero-page/hero-page'] as $name) {
    $map = json_decode(file_get_contents(THEME_DIR . 'assets/css/' . $name . '.css.map'), true, 512, JSON_THROW_ON_ERROR);
    check(!empty($map['sources']) && !empty($map['sourcesContent']), 'Map must contain original SCSS sources');
}
if (in_array('--html', $argv, true)) echo '<!doctype html><html>' . $html . '<body><h1>Mapped CSS</h1></body></html>';
else echo "Inline CSS maps: absolute URLs, base/heroes/late heroes, original sources and deduplication verified.\n";
