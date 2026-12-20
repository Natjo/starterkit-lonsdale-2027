<?php
/** @var array<int|string, mixed>|null $params */

$params = is_array($params ?? null) ? $params : [];
if (array_is_list($params)) return;

$to_string = static fn(mixed $value): string => is_scalar($value) || $value instanceof Stringable
    ? trim((string) $value)
    : '';
$to_bool = static fn(mixed $value, bool $default = false): bool => filter_var(
    $value,
    FILTER_VALIDATE_BOOL,
    FILTER_NULL_ON_FAILURE
) ?? $default;

$safe_url = static function (mixed $value) use ($to_string): string {
    $url = $to_string($value);

    if ($url === '' || preg_match('/[\x00-\x1F\x7F\\\\]/', $url)) {
        return '';
    }

    $parts = parse_url($url);

    if ($parts === false) {
        return '';
    }

    $scheme = strtolower((string) ($parts['scheme'] ?? ''));

    return $scheme === '' || in_array($scheme, ['http', 'https'], true) ? $url : '';
};

$src = $safe_url($params['src'] ?? '');
$mobile_src = $safe_url($params['mobile_src'] ?? '');

// Une seule source suffit : elle sert alors à toutes les largeurs.
if ($src === '') {
    $src = $mobile_src;
    $mobile_src = '';
}

if ($src === '' || $src === $mobile_src) {
    $mobile_src = '';
}

if ($src === '') {
    return;
}

$breakpoint = is_numeric($params['breakpoint'] ?? null) ? (int) $params['breakpoint'] : 768;
$breakpoint = $breakpoint > 0 ? $breakpoint : 768;

$autoplay = $to_bool($params['autoplay'] ?? false);
$loop = $to_bool($params['loop'] ?? false);
$progressive_load = $to_bool($params['progressive_load'] ?? true, true);
$subframe = $to_bool($params['subframe'] ?? false);
$renderer = $to_string($params['renderer'] ?? '') === 'canvas' ? 'canvas' : 'svg';
$respect_reduced_motion = $to_bool($params['respect_reduced_motion'] ?? true, true);
$autonomous = $to_bool($params['autonomous'] ?? true, true);
$label = $to_string($params['label'] ?? '');

$width = is_numeric($params['width'] ?? null) ? (float) $params['width'] : 0.0;
$height = is_numeric($params['height'] ?? null) ? (float) $params['height'] : 0.0;
$style = $width > 0 && $height > 0
    ? '--lottie-aspect-ratio: ' . (string) $width . ' / ' . (string) $height
    : null;

$generated_attributes = html_attributes([
    'class' => component_classes('lottie', $params['classes'] ?? ''),
    'style' => $style,
    'data-lottie-src' => $src,
    'data-lottie-src-mobile' => $mobile_src !== '' ? $mobile_src : null,
    'data-lottie-breakpoint' => $mobile_src !== '' ? (string) $breakpoint : null,
    'data-lottie-autoplay' => $autoplay ? 'true' : 'false',
    'data-lottie-loop' => $loop ? 'true' : 'false',
    'data-lottie-progressive-load' => $progressive_load ? 'true' : 'false',
    'data-lottie-subframe' => $subframe ? 'true' : 'false',
    'data-lottie-renderer' => $renderer,
    'data-lottie-reduced-motion' => $respect_reduced_motion ? 'true' : 'false',
    'data-module' => $autonomous ? 'components/lottie' : null,
    'data-context' => $autonomous ? '@visible true' : null,
    'role' => $label !== '' ? 'img' : null,
    'aria-label' => $label !== '' ? $label : null,
    'aria-hidden' => $label === '' ? 'true' : null,
]);
$attributes = component_attributes($params['attributes'] ?? [], [
    'class',
    'style',
    'data-lottie-src',
    'data-lottie-src-mobile',
    'data-lottie-breakpoint',
    'data-lottie-autoplay',
    'data-lottie-loop',
    'data-lottie-progressive-load',
    'data-lottie-subframe',
    'data-lottie-renderer',
    'data-lottie-reduced-motion',
    'data-module',
    'data-context',
    'role',
    'aria-label',
    'aria-hidden',
]);
?>
<div <?= $generated_attributes ?><?= $attributes ?>></div>
