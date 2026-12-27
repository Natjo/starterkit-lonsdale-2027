        <?php if (has_nav_menu('menu-header')) wp_nav_menu([
            'theme_location' => 'menu-header', 'container' => 'nav',
            'container_class' => 'nav-main',
            'container_aria_label' => __('Navigation principale', 'theme'),
            'depth' => 1,
            'menu_class' => 'nav-menu menu',
            'items_wrap' => '<ul class="%2$s">%3$s</ul>',
            'walker' => new Theme_Header_Nav_Walker(), 'fallback_cb' => false,
        ]); ?>
