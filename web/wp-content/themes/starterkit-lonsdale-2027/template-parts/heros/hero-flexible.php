<?php
$args = get_template_args();
?>

<header class="hero hero-flexible">
    <div class="hero-inner">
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

        <?php component('picture', [
            'images' => $args['images'] ?? null,
            'classes' => "hero-image",
            'cover' => true,
            'preload' => true,
        ]); ?>
    </div>
</header>