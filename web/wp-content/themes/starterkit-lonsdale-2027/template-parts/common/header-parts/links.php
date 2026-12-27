        <?php if (has_nav_menu('menu-secondary')) wp_nav_menu([
            'theme_location' => 'menu-secondary', 'container' => 'nav',
            'container_class' => 'nav-secondary',
            'container_aria_label' => __('Navigation secondaire', 'theme'), 'depth' => 1,
            'menu_class' => 'menu-secondary menu',
            'items_wrap' => '<ul class="%2$s">%3$s</ul>',
            'walker' => new Theme_Header_Nav_Walker(), 'fallback_cb' => false,
        ]); ?>
