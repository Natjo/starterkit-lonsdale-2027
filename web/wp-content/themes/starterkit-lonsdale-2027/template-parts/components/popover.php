<?php
/** @var array<int|string, mixed>|null $params */

$params = is_array($params ?? null) ? $params : [];
if (array_is_list($params)) {
    return;
}

$args = normalize_args($params, [
    'label' => '',
    'content' => '',
    'id' => '',
    'placement' => 'top',
    'align' => 'center',
    'close_label' => '',
    'trigger_classes' => '',
    'classes' => '',
    'attributes' => [],
]);

$label = component_string($args['label']);
$content = wp_kses_post(component_string($args['content']));

if ($label === '' || $content === '') {
    return;
}

$id = sanitize_html_class(component_string($args['id']));
$id = $id !== ''
    ? $id
    : (function_exists('wp_unique_id') ? wp_unique_id('popover-') : uniqid('popover-'));
$anchor = '--' . $id;
$placement = component_string($args['placement']) === 'bottom' ? 'bottom' : 'top';
$align = component_string($args['align']);
$align = in_array($align, ['left', 'right'], true) ? $align : 'center';
$close_label = component_string($args['close_label']);

$classes = component_classes('popover', [
    'popover-' . $placement,
    'popover-align-' . $align,
    $args['classes'],
]);
$attributes = component_attributes($args['attributes'], [
    'class',
    'data-module',
    'data-popover',
]);
?>

<div class="<?= $classes ?>" data-popover data-module="components/popover"<?= $attributes ?>>
    <?php component('btn', [
        'name' => $label,
        'classes' => component_classes('popover-trigger', $args['trigger_classes']),
        'attributes' => [
            'popovertarget' => $id,
            'aria-controls' => $id,
            'style' => 'anchor-name: ' . $anchor,
        ],
    ]); ?>

    <div
        id="<?= esc_attr($id) ?>"
        class="popover-content"
        popover
        data-lenis-prevent
        style="position-anchor: <?= esc_attr($anchor) ?>">
        <div class="popover-body rte">
            <?= $content ?>
        </div>

        <?php if ($close_label !== '') : ?>
            <button
                type="button"
                class="popover-close"
                popovertarget="<?= esc_attr($id) ?>"
                popovertargetaction="hide">
                <span class="sr-only"><?= esc_html($close_label) ?></span>
            </button>
        <?php endif; ?>
    </div>
</div>
