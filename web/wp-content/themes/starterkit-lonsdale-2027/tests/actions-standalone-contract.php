<?php
/** Portable btn/link render without theme_link(), theme_string() or action.php. */
declare(strict_types=1);
function esc_attr(mixed $value): string { return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function esc_html(mixed $value): string { return esc_attr($value); }
function esc_url_raw(string $value): string { return preg_match('/^(?:javascript|data):/i', $value) ? '' : $value; }
function esc_url(string $value): string { return esc_attr(esc_url_raw($value)); }
function sanitize_html_class(string $value): string { return preg_replace('/[^a-zA-Z0-9_-]/', '', $value); }
function component_args(mixed $value): ?array { return is_array($value) && !array_is_list($value) ? $value : null; }
function component_bool(mixed $value): bool { return filter_var($value, FILTER_VALIDATE_BOOL); }
function component_classes(mixed ...$values): string { return esc_attr(implode(' ', array_filter($values))); }
function component_attributes(array $attributes, array $reserved): string {
    $result = '';
    foreach ($attributes as $name => $value) {
        $name = strtolower((string) $name);
        if (in_array($name, $reserved, true) || str_starts_with($name, 'on') || !is_scalar($value) || $value === false) continue;
        $result .= ' ' . esc_attr($name) . ($value === true ? '' : '="' . esc_attr($value) . '"');
    }
    return $result;
}
function component(string $name, array $params): void { $GLOBALS['action_icon'] = $params; echo '<svg aria-hidden="true"></svg>'; }
function render_action(string $name, mixed $params): string {
    ob_start();
    include dirname(__DIR__) . '/template-parts/components/' . $name . '.php';
    return (string) ob_get_clean();
}
function check(bool $valid, string $message): void { if (!$valid) throw new RuntimeException($message); }
foreach (['btn', 'link'] as $name) {
    $source = file_get_contents(dirname(__DIR__) . '/template-parts/components/' . $name . '.php');
    check(!preg_match('/theme_(?:link|string)\s*\(|(?:require|include)\b/', $source), "$name must own its rendering");
    check(render_action($name, ['link' => ['url' => 'javascript:alert(1)', 'title' => 'Bad']]) === '', "$name rejects unsafe URL");
    check(render_action($name, ['link' => ['bad'], 'name' => 'Fallback']) === '', "$name rejects positional link");
    $html = render_action($name, ['link' => ['url' => '/demo/', 'title' => '<Demo>', 'target' => '_blank'], 'attributes' => ['REL' => 'nofollow noopener']]);
    check(str_contains($html, 'href="/demo/"') && str_contains($html, '&lt;Demo&gt;'), "$name escapes its link");
    check(str_contains($html, 'rel="nofollow noopener noreferrer"'), "$name protects external links");
    $html = render_action($name, ['link' => ['url' => '/demo/', 'title' => 'Demo'], 'attributes' => ['ARIA-DISABLED' => 'true']]);
    check(!str_contains($html, 'href='), "$name disables links");
    $html = render_action($name, ['name' => 'Demo', 'element' => 'span', 'attributes' => ['disabled' => true, 'form' => 'test']]);
    check(str_contains($html, '<span class="' . $name . '"') && !str_contains($html, ' disabled') && !str_contains($html, ' form='), "$name supports neutral spans");
    $html = render_action($name, ['icon' => ['name' => 'blank'], 'attributes' => ['aria-label' => 'Open']]);
    check(str_contains($html, 'aria-label="Open"') && !str_contains($html, '<span>'), "$name supports accessible icon-only actions");
    check(render_action($name, ['icon' => ['name' => 'blank']]) === '', "$name requires an accessible label");
    $html = render_action($name, ['icon' => ' shares ', 'attributes' => ['aria-label' => 'Partager']]);
    check(str_contains($html, '<svg') && !str_contains($html, '<span>'), "$name supports string icon-only actions");
    check($GLOBALS['action_icon'] === ['width' => 16, 'height' => 16, 'name' => 'shares'], "$name normalizes string icons with default dimensions");
    check(render_action($name, ['icon' => 'shares']) === '', "$name string icons require an accessible label");
    $html = render_action($name, ['name' => 'Partager', 'icon' => ['name' => 'shares', 'width' => 32, 'height' => 20]]);
    check($GLOBALS['action_icon']['width'] === 32 && $GLOBALS['action_icon']['height'] === 20, "$name preserves explicit icon dimensions");
    $html = render_action($name, ['name' => 'Texte', 'icon' => '  ']);
    check(!str_contains($html, '<svg') && !str_contains($html, '<span>'), "$name ignores empty string icons");

    $html = render_action($name, ['name' => new class implements Stringable { public function __toString(): string { return ' Demo '; } }, 'svg' => 'true', 'attributes' => ['type' => 'submit']]);
    check(str_contains($html, 'type="submit"') && str_contains($html, '<span>Demo</span>') && str_contains($html, $name . '-svg'), "$name normalizes Stringable and SVG");
}
check(!function_exists('theme_link') && !function_exists('theme_string'), 'No theme helpers were installed');
echo "Portable btn/link: independent rendering, safe links, spans, SVG and accessible icon-only actions verified.\n";
