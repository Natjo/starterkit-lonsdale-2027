<?php
/** @var array<int|string, mixed>|null $params */

$params = component_args($params ?? null);
if ($params === null) return;

$label = component_string($params['label'] ?? '');
$label_open = component_string($params['label_open'] ?? '');
$content = component_string($params['content'] ?? '');
$close_label = component_string($params['close_label'] ?? '');

if ($label === '' || $label_open === '' || $content === '') return;

$classes = component_classes('disclosure', $params['classes'] ?? '');
$attributes = component_attributes($params['attributes'] ?? [], [
    'class',
    'data-module',
    'data-context',
    'data-label',
    'data-label-open',
]);
$uid = component_id('', 'disclosure-');
$button_id = $uid . '-trigger';
$panel_id = $uid . '-panel';
$btn = component_args($params['btn'] ?? null) ?? [];
?>
<div class="<?= $classes ?>"<?= $attributes ?> data-module="components/disclosure" data-context="@visible true" data-label="<?= esc_attr($label) ?>" data-label-open="<?= esc_attr($label_open) ?>">
    <?php component('btn', [
        'name' => $label,
        'classes' => ['disclosure__trigger', $btn['classes'] ?? ''],
        'icon' => $btn['icon'] ?? null,
        'attributes' => [
            'id' => $button_id,
            'aria-expanded' => 'false',
            'aria-controls' => $panel_id,
        ],
    ]); ?>
    <div id="<?= esc_attr($panel_id) ?>" class="disclosure__panel" hidden>
        <?php component('text', ['text' => $content, 'classes' => 'rte']); ?>
        <?php component('btn-close', [
            'name' => $close_label,
            'classes' => 'disclosure__close btn-close--up',
            'attributes' => [
                'data-disclosure-close' => true,
                'aria-controls' => $panel_id,
            ],
        ]); ?>
    </div>
</div>
