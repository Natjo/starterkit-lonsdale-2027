<?php
get_header();
common("header-nav");
?>

<main>
    <?php if (have_posts()) : the_post(); ?>
        <?php hero('page'); ?>
        <?php dispatch_strates('strates'); ?>
    <?php endif; ?>
</main>

<?php get_footer();
