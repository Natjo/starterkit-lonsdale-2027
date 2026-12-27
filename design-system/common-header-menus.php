<?php
/** Temporary data for header previews; never creates or updates WordPress menus. */
function forge_ds_header_demo_menus(): Closure
{
    $locations = get_nav_menu_locations();
    $action_items = !empty($locations['menu-header-cta']) ? wp_get_nav_menu_items($locations['menu-header-cta']) : [];
    $action_items = is_array($action_items) ? array_filter($action_items, static fn ($item) => (int) $item->menu_item_parent === 0) : [];
    $secondary_items = !empty($locations['menu-secondary']) ? wp_get_nav_menu_items($locations['menu-secondary']) : [];
    $demo_actions = $action_items === [];
    $demo_secondary = !is_array($secondary_items) || $secondary_items === [];
    $demo_id = -987654321;

    $location_filter = static function ($value) use ($demo_actions, $demo_id) {
        $value = is_array($value) ? $value : [];
        if ($demo_actions) $value['menu-header-cta'] = $demo_id;
        return $value;
    };
    $object_filter = static function ($object, $menu) use ($demo_actions, $demo_id) {
        if (!$demo_actions || $menu !== $demo_id) return $object;
        return new WP_Term((object) [
            'term_id' => $demo_id, 'term_taxonomy_id' => $demo_id,
            'name' => 'DS Actions', 'slug' => 'ds-header-actions', 'taxonomy' => 'nav_menu', 'count' => 0,
        ]);
    };
    $items_filter = static function ($items, $menu) use ($demo_actions, $demo_id) {
        if (!$demo_actions || (int) $menu->term_id !== $demo_id) return $items;
        return [(object) ['menu_item_parent' => 0, 'url' => '#demonstration', 'title' => 'Nous contacter', 'target' => '']];
    };
    $has_menu_filter = static function ($has_menu, $location) use ($demo_secondary) {
        return $demo_secondary && $location === 'menu-secondary' ? true : $has_menu;
    };
    $render_filter = static function ($output, $args) use ($demo_secondary) {
        if ($output !== null || !$demo_secondary || $args->theme_location !== 'menu-secondary') return $output;
        $list = '<ul class="' . esc_attr($args->menu_class) . '"><li><a href="#demonstration">À propos</a></li><li><a href="#demonstration">Contact</a></li></ul>';
        if ($args->container !== 'nav') return $list;
        return '<nav class="' . esc_attr($args->container_class) . '" aria-label="' . esc_attr($args->container_aria_label) . '">' . $list . '</nav>';
    };
    add_filter('theme_mod_nav_menu_locations', $location_filter);
    add_filter('wp_get_nav_menu_object', $object_filter, 10, 2);
    add_filter('wp_get_nav_menu_items', $items_filter, 10, 2);
    add_filter('has_nav_menu', $has_menu_filter, 10, 2);
    add_filter('pre_wp_nav_menu', $render_filter, 10, 2);

    return static function () use ($location_filter, $object_filter, $items_filter, $has_menu_filter, $render_filter): void {
        remove_filter('theme_mod_nav_menu_locations', $location_filter);
        remove_filter('wp_get_nav_menu_object', $object_filter);
        remove_filter('wp_get_nav_menu_items', $items_filter);
        remove_filter('has_nav_menu', $has_menu_filter);
        remove_filter('pre_wp_nav_menu', $render_filter);
    };
}
