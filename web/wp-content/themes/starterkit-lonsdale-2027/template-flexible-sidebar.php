<?php

/**
 * Template Name: Flexible sidebar
 * Template Post Type: page
 */

get_header();
common('header-nav');
?>

<main class="template-flexible-sidebar">
    <?php hero('page'); ?>

    <div class="main-layout">
        <aside class="main-sidebar"></aside>

        <div class="main-content">
            <?php dispatch_strates('strates'); ?>
        </div>
    </div>
</main>

<?php get_footer();
