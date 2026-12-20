<?php

component('breadcrumb', [
    'items' => theme_get_breadcrumb_items(),
    'classes' => $args['classes'] ?? '',
]);
