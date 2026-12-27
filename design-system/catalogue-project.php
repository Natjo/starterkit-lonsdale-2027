<?php
/** Shared starter/project examples from the same ACF and manifest defaults as Forge. */
$project_catalogue = json_decode((string) file_get_contents(__DIR__ . '/docs/catalogue.json'), true);
$project_catalogue = is_array($project_catalogue) ? $project_catalogue : [];
/** Same initial values as Forge: configured defaults and nested groups only. */
function theme_design_system_project_defaults(array $fields, string $image = '', int $depth = 0): array
{
    if ($depth > 12) return [];
    $values = [];
    foreach ($fields as $field) {
        $name = $field['name'] ?? '';
        if (!is_string($name) || $name === '' || in_array($field['type'] ?? '', ['tab', 'message', 'accordion'], true)) continue;
        $default = $field['default_value'] ?? $field['default'] ?? null;
        if ($default !== null && $default !== '') {
            $values[$name] = $default;
        } elseif (($field['type'] ?? '') === 'group') {
            $children = theme_design_system_project_defaults($field['sub_fields'] ?? $field['children'] ?? [], '', $depth + 1);
            if ($children !== []) $values[$name] = $children;
        }
    }
    return $values;
}
/** Overlay maps, but replace complete repeater/gallery lists (including empty ones). */
function theme_design_system_merge_defaults(array $base, array $values): array
{
    foreach ($values as $key => $value) {
        $base[$key] = is_array($value) && !array_is_list($value) && is_array($base[$key] ?? null)
            ? theme_design_system_merge_defaults($base[$key], $value)
            : $value;
    }
    return $base;
}
function theme_design_system_project_acf(string $family, string $slug, string $image): array
{
    static $groups = null;
    if ($groups === null) {
        $groups = [];
        foreach (glob(get_template_directory() . '/acf-json/*.json') ?: [] as $path) {
            $group = json_decode((string) file_get_contents($path), true);
            if (is_array($group)) $groups[] = $group;
        }
    }
    foreach ($groups as $group) {
        $key = str_replace('_', '-', (string) ($group['key'] ?? ''));
        if (($family === 'cards' && $key === 'group-card-' . $slug) || ($family === 'heros' && (($group['fields'][0]['name'] ?? '') === 'hero-' . $slug || $key === 'group-hero-' . $slug))) {
            $fields = $group['fields'][0]['sub_fields'] ?? $group['fields'] ?? [];
            return theme_design_system_project_defaults($fields, $image);
        }
        if ($family === 'strates' && ($group['key'] ?? '') === 'group_forge_strate_definition_' . $slug) {
            return theme_design_system_project_defaults($group['fields'] ?? []);
        }
        if ($family === 'strates') {
            foreach ($group['fields'] ?? [] as $field) {
                foreach ($field['layouts'] ?? [] as $layout) {
                    if (($layout['name'] ?? '') === $slug) return theme_design_system_project_defaults($layout['sub_fields'] ?? [], $image);
                }
            }
        }
    }
    return [];
}
function theme_design_system_project_urls(mixed $value): mixed
{
    if (is_array($value) && array_key_exists('__forgeStarterMediaPath', $value)) {
        $path = $value['__forgeStarterMediaPath'];
        if (!is_string($path) || !str_starts_with($path, 'assets/img/') || str_contains($path, '..') || str_contains($path, '\\') || preg_match('/[\x00-\x1f\x7f?#]/', $path)) return '';
        return rtrim(THEME_ASSETS, '/') . '/' . substr($path, strlen('assets/'));
    }
    if (is_array($value)) return array_map('theme_design_system_project_urls', $value);
    if (is_string($value) && str_starts_with($value, 'img/')) return THEME_ASSETS . $value;
    return $value;
}
$project_examples = [];
foreach (['components', 'cards', 'strates', 'heros'] as $family_name) {
    $project_examples[$family_name] = [];
    foreach ($project_catalogue[$family_name] ?? [] as $slug => $definition) {
        if (!preg_match('/^[a-z0-9_-]+$/i', $slug)) continue;
        $prefix = match ($family_name) { 'cards' => 'card-', 'strates' => 'strate-', 'heros' => 'hero-', default => '' };
        if (!is_file(get_template_directory() . '/template-parts/' . $family_name . '/' . $prefix . $slug . '.php')) continue;
        $defaults = is_array($definition['defaults'] ?? null) ? $definition['defaults'] : [];
        $values = theme_design_system_merge_defaults(
            theme_design_system_project_acf($family_name, $slug, $image_desktop),
            theme_design_system_project_defaults($definition['fields'] ?? [])
        );
        $values = theme_design_system_merge_defaults($values, $defaults);
        if ($family_name === 'cards' && $slug === 'news') $values = array_intersect_key($values, array_flip(['date', 'title', 'text', 'image', 'link']));
        $project_examples[$family_name][$slug] = theme_design_system_project_urls($family_name === 'components' ? array_replace($base, $values) : $values);
    }
}
$catalogue = array_replace($catalogue, $project_examples);

// Use an enabled project content type for automatic listing demonstrations.
$types = array_values(array_diff(get_post_types(['public' => true], 'names'), ['attachment', 'page', 'post']));
$sample_type = in_array('news', $types, true) ? 'news' : ($types[0] ?? (post_type_exists('post') ? 'post' : 'page'));
$sample_ids = get_posts(['post_type' => $sample_type, 'post_status' => 'publish', 'posts_per_page' => 6, 'fields' => 'ids']);
foreach (['pushes', 'pushes-auto', 'pushes-more', 'pushes-slider'] as $listing) {
    if (!isset($catalogue['strates'][$listing])) continue;
    $catalogue['strates'][$listing]['post_type'] = $sample_type;
    if ($listing === 'pushes') $catalogue['strates'][$listing]['items'] = $sample_ids;
}
