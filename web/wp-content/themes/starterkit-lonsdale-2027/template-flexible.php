<?php
/**
 * Template Name: Flexible
 * Template Post Type: page
 */

get_header();
common("header-nav");
?>

<main>
    <?php hero('flexible'); ?>
    
    <?php dispatch_strates('strates'); ?>
</main>

<?php get_footer();
