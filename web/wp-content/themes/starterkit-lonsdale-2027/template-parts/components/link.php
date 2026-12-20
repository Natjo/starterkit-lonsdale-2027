<?php
/** @var array<int|string, mixed>|null $params */

$params = is_array($params ?? null) ? $params : [];
if (array_is_list($params)) return;

$to_string = static fn(mixed $value): string =>
    is_scalar($value) || $value instanceof Stringable ? trim((string) $value) : '';

$is_link = array_key_exists('link', $params);
$is_span = strtolower($to_string($params['element'] ?? '')) === 'span';
$element = $is_span ? 'span' : ($is_link ? 'a' : 'button');
$attributes_input = is_array($params['attributes'] ?? null) ? $params['attributes'] : [];
$href = $target = $rel = $type = '';
$svg = component_bool($params['svg'] ?? false);
$icon_input = $params['icon'] ?? null;
if (is_string($icon_input)) {
    $icon_name = trim($icon_input);
    $icon_input = $icon_name !== '' ? ['name' => $icon_name] : null;
}
$icon = component_args($icon_input);
if ($icon !== null) {
    $icon = array_replace(['width' => 16, 'height' => 16], $icon);
}

if ($is_link) {
    $link = is_array($params['link']) && !array_is_list($params['link']) ? $params['link'] : [];
    $url = esc_url_raw($to_string($link['url'] ?? ''));
    if ($url === '') return;

    $label = $to_string($link['title'] ?? '');
    $link_target = strtolower($to_string($link['target'] ?? ''));
    $link_target = in_array($link_target, ['_self', '_blank', '_parent', '_top'], true) ? $link_target : '';
    $link_rel = '';
    $disabled = false;
    foreach (array_keys($attributes_input) as $attribute_name) {
        $normalized_name = strtolower((string) $attribute_name);
        if ($normalized_name === 'rel') {
            $link_rel = $to_string($attributes_input[$attribute_name]);
            unset($attributes_input[$attribute_name]);
        } elseif ($normalized_name === 'aria-disabled') {
            $disabled = filter_var($attributes_input[$attribute_name], FILTER_VALIDATE_BOOL);
        } elseif (in_array($normalized_name, ['class', 'href', 'target', 'type'], true)) {
            unset($attributes_input[$attribute_name]);
        }
    }
    $rel_tokens = preg_split('/\s+/', strtolower($link_rel), -1, PREG_SPLIT_NO_EMPTY) ?: [];
    $rel_tokens = array_filter($rel_tokens, static fn(string $token): bool => preg_match('/^[a-z0-9_-]+$/', $token) === 1);
    if ($link_target === '_blank') {
        $rel_tokens[] = 'noopener';
        $rel_tokens[] = 'noreferrer';
    }
    $link_rel = implode(' ', array_unique($rel_tokens));
    if ($element === 'a') {
        $href = !$disabled ? ' href="' . esc_url($url) . '"' : '';
        $target = !$disabled && $link_target !== '' ? ' target="' . esc_attr($link_target) . '"' : '';
        $rel = $link_rel !== '' ? ' rel="' . esc_attr($link_rel) . '"' : '';
    }
} else {
    $label = $to_string($params['name'] ?? '');

    if ($element === 'button') {
        $button_type = 'button';
        foreach ($attributes_input as $attribute_name => $value) {
            if (strtolower((string) $attribute_name) !== 'type') continue;
            $candidate = strtolower($to_string($value));
            $button_type = in_array($candidate, ['button', 'submit', 'reset'], true) ? $candidate : 'button';
        }
        $type = ' type="' . esc_attr($button_type) . '"';
    }
}

// An icon-only action needs its own accessible name on the root element.
if ($label === '') {
    $aria_label = '';
    foreach ($attributes_input as $attribute_name => $value) {
        if (strtolower((string) $attribute_name) !== 'aria-label') continue;
        $aria_label = $to_string($value);
        unset($attributes_input[$attribute_name]);
    }
    $icon_name = sanitize_html_class($to_string($icon['name'] ?? ''));
    if ($aria_label === '' || (!$svg && $icon_name === '')) return;
    $attributes_input['aria-label'] = $aria_label;
}

$reserved_attributes = ['class', 'href', 'target', 'rel', 'type'];
if ($is_span) {
    $reserved_attributes = array_merge($reserved_attributes, [
        'disabled', 'form', 'formaction', 'formenctype', 'formmethod',
        'formnovalidate', 'formtarget', 'name', 'value',
    ]);
}
$attributes = component_attributes($attributes_input, $reserved_attributes);
$classes = component_classes('link', $params['classes'] ?? '');
?>
<<?= $element ?><?= $type . $href ?> class="<?= $classes ?>"<?= $attributes . $target . $rel ?>>
    <?php if ($label !== '' && !$svg && $icon === null) : ?>
        <?= esc_html($label) ?>
    <?php elseif ($label !== '') : ?>
        <span><?= esc_html($label) ?></span>
    <?php endif; ?>
    <?php if ($svg) : ?>
        <svg class="link-svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
            <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
    <?php elseif ($icon !== null) : ?>
        <?php component('icon', $icon); ?>
    <?php endif; ?>
</<?= $element ?>>
