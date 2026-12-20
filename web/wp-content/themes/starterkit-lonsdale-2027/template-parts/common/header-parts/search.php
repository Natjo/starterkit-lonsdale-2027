        <?php component('search', [
            'value' => get_search_query(), 'action' => home_url('/'),
            'label' => __('Rechercher sur le site', 'theme'),
            'placeholder' => __('Rechercher', 'theme'), 'submit_label' => __('Rechercher', 'theme'),
            'classes' => 'header-search',
        ]); ?>
