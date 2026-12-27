<?php
get_header();
common("header-nav");
?>

<main>
    <?php hero('post'); ?>

    <?php while (have_posts()) : the_post(); ?>
        <article <?php post_class('news-content'); ?>>
            <?php dispatch_strates('strates'); ?>
        </article>
    <?php endwhile; ?>
    
    <?php common('related'); ?>
</main>

<?php get_footer();
