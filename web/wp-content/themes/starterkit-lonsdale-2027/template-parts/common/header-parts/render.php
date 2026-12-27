<?php
/** Catalogue preview only. Generated sites receive the flattened selected parts. */
$config = $GLOBALS['theme_header_preview'] ?? [];
$navigation = in_array($config['navigation'] ?? '', ['simple', 'dropdown', 'mega', 'mega-columns'], true) ? $config['navigation'] : 'simple';
$header_layout = 'default';
$header_id = match ($navigation) { 'mega', 'mega-columns' => 'header-nav-mega', 'dropdown' => 'header-nav-dropdown', default => 'header-nav' };
// The preview can render a different navigation than the canonical common.
theme_queue_module_assets("common/{$header_id}/{$header_id}");
require_once get_template_directory() . '/inc/front/header-nav-walker.php';
if (in_array($navigation, ['mega', 'mega-columns'], true)) require_once get_template_directory() . '/inc/front/header-mega-nav-walker.php';
$header_navigation = $navigation;
require __DIR__ . '/start.php';
require __DIR__ . '/logo.php';
require __DIR__ . '/navigation-' . $navigation . '.php';
foreach (['search', 'buttons', 'links'] as $option) {
    if (($config[$option] ?? false) === true) require __DIR__ . '/' . $option . '.php';
}
require __DIR__ . '/end.php';
