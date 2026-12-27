<?php
/** The DS route has no page hierarchy: supply an explicit example for this render. */
$demo_breadcrumb = static fn () => [
    ['name' => 'Accueil', 'url' => home_url('/')],
    ['name' => 'Design system', 'url' => forge_ds_page('components')],
    ['name' => 'Common'],
];
?>
<div class="forge-common-breadcrumb" id="common-breadcrumb" data-common-breadcrumb-slot<?= !$breadcrumb_visible ? ' hidden' : '' ?>>
<?php
if ($breadcrumb_visible) {
    add_filter('theme_breadcrumb_items', $demo_breadcrumb);
    try { common('breadcrumb'); }
    finally { remove_filter('theme_breadcrumb_items', $demo_breadcrumb); }
}
?>
</div>
