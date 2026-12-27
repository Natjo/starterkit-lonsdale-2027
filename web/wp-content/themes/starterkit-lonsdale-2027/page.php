<?php
get_header();
common("header-nav");
?>

<main>
    <?php hero('page'); ?>
    
    <?php dispatch_strates('strates'); ?>
</main>

<?php get_footer();
