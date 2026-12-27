<?php
$args = get_template_args();

$link = theme_link($args['link'] ?? []);
$url = $link['url'];
$target = $link['target'];
$tag = $url !== '' ? 'a' : 'div';
$image = $args['image'] ?? null;
$has_image = is_int($image) ? $image > 0
    : ((is_scalar($image) || $image instanceof Stringable) && trim((string) $image) !== '' && trim((string) $image) !== '0');
$picture = [
    'image' => $has_image ? $image : rtrim(THEME_ASSETS, '/') . '/img/placeholder.svg',
    'size' => 'large',
    'cover' => true,
    'classes' => 'card-image',
];
if (!$has_image) $picture['alt'] = '';
?>

<article class="card-news">
    <<?= $tag ?> class="card-content" <?php if ($url !== '') : ?> href="<?= esc_url($url) ?>" <?php if ($target !== '') : ?> target="<?= esc_attr($target) ?>" <?= $target === '_blank' ? ' rel="noopener noreferrer"' : '' ?><?php endif; ?><?php endif; ?>>
        <?php component('picture', $picture); ?>

        <div class="card-header">
            <?php component('date', [
                'date' => $args['date'] ?? '',
                'datetime' => $args['datetime'] ?? '',
            ]); ?>
        </div>

        <?php component('title', [
            'title' => $args['title'] ?? '',
            'hx' => 3,
            'classes' => 'title-3',
        ]); ?>

        <?php component('text', ['text' => $args['text'] ?? '']); ?>
    </<?= $tag ?>>
</article>
