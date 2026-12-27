<?php
$args = get_template_args();
?>

<header class="hero hero-page">
    <div class="hero-content">
        <?php component('title', [
            'title' => $args['title'] ?? '',
            'attributes' => $args['attributes'] ?? [],
            'hx' => 1,
            'classes' => 'title-1 hero-title',
        ]); ?>

        <?php component('text', [
            'text' => $args['text'] ?? '',
            'classes' => 'hero-text',
        ]); ?>
    </div>
</header>
