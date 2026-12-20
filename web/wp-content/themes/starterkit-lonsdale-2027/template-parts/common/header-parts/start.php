<?php
$site_name = get_bloginfo('name');
?>
<header id="<?= esc_attr($header_id) ?>" class="<?= component_classes('header-layout-' . $header_layout, 'header-navigation-' . ($header_navigation ?? 'simple'), $args['classes'] ?? '') ?>" role="banner" data-submenu-label="<?= esc_attr(__('Afficher le sous-menu', 'theme')) ?>">
