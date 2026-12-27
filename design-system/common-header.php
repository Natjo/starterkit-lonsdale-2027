<?php
/** The only fragment replaced when a header setting changes. */
require_once __DIR__ . '/common-header-menus.php';
$remove_demo_menus = forge_ds_header_demo_menus();
if ($configurable) $GLOBALS['theme_header_preview'] = $header_config;
try {
    if (isset($items[$header])) common($header);
} finally {
    unset($GLOBALS['theme_header_preview']);
    $remove_demo_menus();
}
